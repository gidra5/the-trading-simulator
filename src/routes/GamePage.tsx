import { HintHost, hintOpen } from "../ui-kit/Hint";
import type { ContractFilter } from "../partners/Contracts";
import { online } from "../partners/online";
import { WorldSettings } from "../partners/WorldSettings";
import { FindActions } from "../components/game/FindActions";
import { ActionReceipt } from "../components/game/ActionReceipt";
import { createAttention } from "../components/game/attention";
import { createCareerJourney, skillTabs } from "../components/game/careerJourney";
import { createFocus, FocusCard } from "../components/game/FocusCard";
import type { CityDesk } from "../components/game/nextGoal";
import { LearningProgress } from "../components/game/SkillRequirements";
import { createWorkRecord, FirstTrade, Work, TimeCard } from "../components/game/Work";
import { Title } from "../components/game/Title";
import { FamilyAlbum, Postcard, Successor } from "../components/game/Family";
import { ChallengeProgress } from "../components/game/ChallengeProgress";
import { recordFinish } from "../components/game/challengeRecords";
import { challenges, type Mode } from "../economy/campaign";
import { metropolisComplete } from "../economy/metropolis";
import { createRngSeed } from "../rng";
import { useCitySound } from "./game/sound";
import { CityNews } from "../components/game/CityNews";
import {
  batch,
  createEffect,
  createMemo,
  createSignal,
  lazy,
  Match,
  Suspense,
  on,
  onCleanup,
  onMount,
  Switch,
  Show,
  type Accessor,
} from "solid-js";
import { LoaderCircle } from "lucide-solid";
import type { MarketState, PriceCandle } from "../market/index";
import { actor, market, district, settings, economy, time } from "./game/state";
import type { ChartViewport } from "../components/Chart";
import { AccountBody } from "../components/game/AccountBody";
import { AccountSidebar } from "../components/game/AccountSidebar";
import { EconomyBody } from "../components/game/EconomyBody";
import { EconomySidebar } from "../components/game/EconomySidebar";
import { Footer } from "../components/game/Footer";
import { Header, type Tab } from "../components/game/Header";
import { MobileTabs } from "../components/game/MobileTabs";
import { MarketSidebar } from "../components/game/MarketSidebar";
import { SettingsBody } from "../components/game/SettingsBody";
import { SettingsSidebar } from "../components/game/SettingsSidebar";
import { Resource } from "../economy/inventory";
import { t } from "../i18n/game";
import { ProgressionNode } from "../progression/data";
import { stages } from "../economy/district";
import { jobs } from "../economy/jobs";
import { gameSaves, useGameSaves } from "./game/saves";
import type { CompanyDesk } from "../components/game/Company";
import type { GoodsView } from "../components/game/Goods";
import { createWorkshop } from "../components/game/workshop";
import { Career, Crafting, Life } from "../components/game/Career";
import { StockBar } from "../components/game/EconomyBody";
import { formatMoney } from "../components/game/format";
import "./game/city.css";
import { Button } from "../ui-kit/Button";
import { confirmAction } from "../ui-kit/confirmAction";
import { ConfirmHost } from "../ui-kit/ConfirmDialog";
import { Dialog } from "../ui-kit/Dialog";
import { createThrottledMemo, promiseYield } from "../utils";

const Government = lazy(() =>
  import("../components/game/Government").then(({ Government }) => ({ default: Government })),
);
const Finance = lazy(() => import("../components/game/Finance").then(({ Finance }) => ({ default: Finance })));
const Neighbors = lazy(() => import("../components/game/Neighbors").then(({ Neighbors }) => ({ default: Neighbors })));
const Company = lazy(() => import("../components/game/Company").then(({ Company }) => ({ default: Company })));
const Goods = lazy(() => import("../components/game/Goods").then(({ Goods }) => ({ default: Goods })));
const MarketBody = lazy(() => import("../components/game/MarketBody"));

const pollingInterval = 200;
const timeSkipChunkMs = 2_000;

const createAccountGameState = () => {
  const orderHistory = createMemo(() => actor.account.orderHistory().filter((entry) => entry.kind !== "liquidation"));
  const liquidations = createMemo(() => actor.account.orderHistory().filter((entry) => entry.kind === "liquidation"));

  return {
    orderHistory,
    liquidations,
  };
};

const createMarketGameState = (options: { market: MarketState; time: Accessor<number>; active: Accessor<boolean> }) => {
  const startTime = options.time();

  const [viewport, setViewport] = createSignal<ChartViewport>(
    {
      time: [startTime, startTime + 1 * 60 * 1000],
      price: [0, 1.3],
      resolution: [1, 1],
    },
    {
      equals: (prev, next) =>
        prev.resolution[0] === next.resolution[0] &&
        prev.resolution[1] === next.resolution[1] &&
        prev.time[0] === next.time[0] &&
        prev.time[1] === next.time[1] &&
        prev.price[0] === next.price[0] &&
        prev.price[1] === next.price[1],
    },
  );
  const candles = createThrottledMemo<PriceCandle[]>(() => {
    if (!options.active()) return [];
    const interval = settings.candleInterval();
    const now = options.time();
    const start = Math.max(options.market.priceHistory()[0].timestamp, now - interval * 240);
    const list: PriceCandle[] = [];
    for (let from = Math.floor(start / interval) * interval; from <= now; from += interval) {
      list.push(options.market.priceHistoryCandle(from, Math.min(now, from + interval), settings.quotePriceKind()));
    }
    return list;
  }, pollingInterval);

  const heatmap = createThrottledMemo(() => {
    if (!options.active() || !settings.isHeatmapEnabled()) return null;

    return options.market.getOrderBookRegion({
      timestamp: viewport().time,
      price: viewport().price,
      priceScale: settings.priceScale(),
      resolution: viewport().resolution,
    });
  }, pollingInterval);

  return {
    candles,
    heatmap,

    setViewport,
    viewport,
  };
};

export default function GamePage() {
  const inspection = createSignal<number | null>(null);
  const selectedSite = createSignal<number | null>(null);
  const [cityBarPrimary, setCityBarPrimary] = createSignal(false);
  const [activeTab, setActiveTab] = createSignal<Tab>("work");
  const phone = window.matchMedia(
    "(max-width: 800px), (pointer: coarse) and (max-width: 960px) and (max-height: 480px)",
  );
  const [mobile, setMobile] = createSignal(phone.matches);
  const [switching, setSwitching] = createSignal(false);
  const resize = () => setMobile(phone.matches);
  phone.addEventListener("change", resize);
  onCleanup(() => phone.removeEventListener("change", resize));
  const goodsView = createSignal<GoodsView>("wholesale");
  const companyView = createSignal<CompanyDesk>("crew");
  const desk = createSignal<CityDesk>("freight");
  const workshop = createWorkshop();
  const journey = createCareerJourney(activeTab, setActiveTab);
  const inspectSite = (i: number) =>
    batch(() => {
      inspection[1](i);
      setActiveTab("economy");
    });
  const [isTimeSkipRunning, setIsTimeSkipRunning] = createSignal(false);
  let resetNextAnimationFrameElapsed = false;
  let timeSkipRunId = 0;
  const trained = actor.progression.isComplete;
  const gates = {
    market: () => trained(ProgressionNode.Trading),
    city: () => trained(ProgressionNode.Entrepreneur),
    skills: () => actor.progression.origin() !== null,
  };
  const saves = useGameSaves();
  useCitySound();
  const home = (): Tab => {
    if (gates.city()) return "economy";
    if (district.state().campaign.mode === "commons") return "government";
    return actor.progression.origin() === ProgressionNode.Crafting ? "crafting" : "work";
  };
  const choosing = () => !gates.skills() && activeTab() !== "settings";
  const chooseTrade = (node: ProgressionNode.Handwork | ProgressionNode.Crafting) =>
    batch(() => {
      actor.progression.advanceFrontier(node);
      setActiveTab(home());
    });
  createEffect(
    on(saves.ready, (ready) => {
      if (ready) setActiveTab(home());
    }),
  );
  const visit = (key: ProgressionNode) => {
    const path = journey.licenses().find((license) => license === key);
    if (path) journey.pick(path);
    if (key === ProgressionNode.Science) journey.open("school");
    const next = skillTabs[key];
    if (next) setActiveTab(next);
    if (next === "crafting") {
      const materials = [ProgressionNode.Smithing, ProgressionNode.Apothecary, ProgressionNode.Machining].includes(key);
      const bench = materials || actor.progression.graph[key].branch === ProgressionNode.Engineering;
      workshop.view[1](bench ? "bench" : "hand");
      if (bench) workshop.station[1](materials ? "materials" : "bakery");
    }
    if (key === ProgressionNode.Wholesale) goodsView[1]("wholesale");
  };
  const onLearn = (key: ProgressionNode) =>
    batch(() => {
      actor.progression.advanceFrontier(key);
      visit(key);
    });
  const { office } = economy;
  const bestJob = createMemo(() =>
    jobs
      .filter(office.canWork)
      .sort((a, b) => office.pay(b) - office.pay(a))
      .at(0),
  );
  const quickJob = () => bestJob() ?? "papers";
  const [won, setWon] = createSignal(false);
  let previousStage = 0;
  let previousComplete = false;
  createEffect(() => {
    const stage = district.state().stage;
    if (stage === stages.length && previousStage === stage - 1) setWon(true);
    if (!previousComplete && metropolisComplete(district.state()) && previousStage === stages.length) setWon(true);
    previousComplete = metropolisComplete(district.state());
    previousStage = stage;
  });
  const [feedback, showFeedback] = createSignal(false);
  const [menu, openMenu] = createSignal(false);
  const [gateway, showWorlds] = createSignal(location.pathname === "/partners");
  createEffect(
    on(online.seat, (current, prior) => {
      if (current === (prior ?? null)) return;
      if (current) {
        showWorlds(false);
        openMenu(false);
        saves.dismissAway();
        if (location.pathname === "/partners") history.replaceState(null, "", "/game");
      }
      setWon(false);
      setActiveTab(current === "red" ? "settings" : home());
      resetNextAnimationFrameElapsed = true;
    }),
  );
  const [contractFilter, filterContracts] = createSignal<ContractFilter | null>(null);
  createEffect(() => {
    if (activeTab() !== "neighbors") filterContracts(null);
  });
  onMount(() => {
    const board = (event: Event) => {
      if (!trained(ProgressionNode.Neighbors)) return;
      filterContracts(event instanceof CustomEvent ? event.detail : null);
      setActiveTab("neighbors");
    };
    window.addEventListener("open-neighbors", board);
    onCleanup(() => window.removeEventListener("open-neighbors", board));
  });
  const [succession, showSuccession] = createSignal(false);
  const title = () => !online.seat() && (gateway() || menu() || !district.state().campaign.started);
  const legacy = () => {
    if (!trained(ProgressionNode.Honors)) return;
    if (!district.builder()) economy.office.award(ProgressionNode.Entrepreneur);
    showSuccession(true);
  };
  const [run, setRun] = createSignal(0);
  const start = (seed: number, initialize: () => void) =>
    batch(() => {
      setRun((id) => id + 1);
      settings.setSeed(seed);
      settings.setIsSimulationPaused(false);
      settings.setSimulationSpeed(1);
      setWon(false);
      showSuccession(false);
      openMenu(false);
      resetNextAnimationFrameElapsed = true;
      void saves.reset(() => {
        initialize();
        actor.meta.setName(district.state().campaign.name);
      });
      setActiveTab(home());
    });
  const found = (mode: Mode, seed: number, name: string) => {
    const initialize = () => district.found(mode, name);
    if (saves.warning() && !district.state().campaign.started) {
      batch(() => {
        settings.setSeed(seed);
        initialize();
        actor.meta.setName(name);
        setActiveTab(home());
      });
      return;
    }
    start(seed, initialize);
  };
  createEffect(
    on([createMemo(() => district.state().campaign), settings.seed, online.seat], ([campaign, seed, seat]) => {
      if (!seat && campaign.finish) recordFinish(campaign.mode, seed, campaign.finish);
    }),
  );
  onMount(() => {
    const retry = async () => {
      const { campaign, cycle } = district.state();
      const goal = challenges[campaign.mode];
      if (!goal || (!campaign.finish && cycle <= goal.cycles) || online.seat() || gameSaves.busy()) return;
      if (await confirmAction(t("home.retryConfirm"), true)) found(campaign.mode, settings.seed(), campaign.name);
    };
    window.addEventListener("retry-challenge", retry);
    onCleanup(() => window.removeEventListener("retry-challenge", retry));
  });
  const mainTabs = createMemo(
    () => {
      const tabs: Tab[] = [];
      if (!gates.skills()) return tabs;
      if (trained(ProgressionNode.Handwork)) tabs.push("work");
      if (trained(ProgressionNode.Crafting)) tabs.push("crafting");
      tabs.push("life", "skills");
      if (gates.city()) tabs.push("economy");
      if (trained(ProgressionNode.Wholesale)) tabs.push("goods");
      if (gates.market()) tabs.push("market");
      if (district.government()) tabs.push("government");
      if (district.investor()) tabs.push("invest");
      if (district.management()) tabs.push("company");
      if (trained(ProgressionNode.Neighbors)) tabs.push("neighbors");
      return tabs;
    },
    [] as Tab[],
    { equals: (a, b) => a.join() === b.join() },
  );
  const attention = createAttention(mainTabs, journey);
  let workspace!: HTMLDivElement;
  const scrollPositions = new Map<Tab, { page: number; main: number; aside: number }>();
  let main!: HTMLElement;
  let aside!: HTMLElement;
  const city = createMemo(() => {
    const room = online.room();
    return room ? `${room.id}/${room.seat}` : district.state().campaign.ancestors;
  });
  createEffect(
    on(city, () => {
      scrollPositions.clear();
      goodsView[1]("wholesale");
      companyView[1]("crew");
      desk[1](district.state().metro.current === "riverside" ? "freight" : "works");
      workshop.reset();
    }),
  );
  createEffect(() => {
    if (!mobile()) scrollPositions.clear();
  });
  const restorePosition = (tab: Tab) => {
    const saved = scrollPositions.get(tab);
    workspace.scrollTop = saved?.page ?? 0;
    main.scrollTop = saved?.main ?? 0;
    aside.scrollTop = saved?.aside ?? 0;
  };
  const mobileTab = (next: Tab) => {
    if (activeTab() === next) {
      scrollPositions.delete(next);
      restorePosition(next);
      return;
    }
    if (activeTab() !== "skills")
      scrollPositions.set(activeTab(), { page: workspace.scrollTop, main: main.scrollTop, aside: aside.scrollTop });
    setActiveTab(next);
    queueMicrotask(() => restorePosition(next));
  };
  const navigate = (next: Tab) => (mobile() ? mobileTab(next) : setActiveTab(next));
  createEffect(() => {
    activeTab();
    if (workspace) {
      workspace.scrollTop = 0;
      main.scrollTop = 0;
      aside.scrollTop = 0;
    }
  });
  const accountState = createAccountGameState();
  const marketState = createMarketGameState({ market, time: time.time, active: () => activeTab() === "market" });

  // The deadline itself is playable. Stop only on entry so an explicit resume can move past it.
  const advanceCity = (dt: number) => {
    const previous = district.state().cycle;
    economy.tick(dt, saves.remember);
    const { cycle, campaign } = district.state();
    if (previous === cycle || campaign.finish || cycle !== challenges[campaign.mode]?.cycles) return false;
    settings.setIsSimulationPaused(true);
    return true;
  };

  const timeSkip = (durationMs: number, rest: "none" | "break" | "comfort" = "none"): void => {
    if (online.seat() || isTimeSkipRunning()) return;
    const runId = timeSkipRunId + 1;
    timeSkipRunId = runId;

    void (async () => {
      setIsTimeSkipRunning(true);

      try {
        await promiseYield();
        let elapsed = 0;
        while (!actor.needs.dead() && elapsed < durationMs && runId === timeSkipRunId) {
          const dt = Math.min(timeSkipChunkMs, durationMs - elapsed);
          const lastChance = advanceCity(dt);
          if (rest !== "none") economy.rest(elapsed, dt, rest === "comfort");
          if (lastChance) break;
          elapsed += dt;
          await promiseYield();
        }
      } finally {
        if (runId === timeSkipRunId) {
          // Market event substeps can leave a fractional millisecond before wake-up.
          if (actor.sleep.sleeping()) actor.sleep.interrupt();
          resetNextAnimationFrameElapsed = true;
          setIsTimeSkipRunning(false);
        }
      }
    })();
  };
  const cancelTimeSkip = (): void => {
    timeSkipRunId += 1;
    resetNextAnimationFrameElapsed = true;
    setIsTimeSkipRunning(false);
  };
  const rest = (timber: boolean) => {
    if (online.seat()) return online.personal(timber ? "comfort" : "break");
    if (timber) actor.inventory.removeResource(Resource.Commodities, 1);
    timeSkip(economy.breakMs, timber ? "comfort" : "break");
  };
  const engineeringBench = () =>
    workshop.view[0]() === "bench" && district.engineer() && workshop.station[0]() !== "materials";
  const focus = createFocus({
    journey,
    desk,
    goodsView,
    companyView,
    selectedSite: selectedSite[0],
    onInspect: inspectSite,
    workshopView: workshop.view[0],
    engineeringBench,
    onLearn,
    onRest: () => rest(false),
    onCraft: (target?: ProgressionNode) => visit(target ?? ProgressionNode.Crafting),
  });
  const record = createWorkRecord(focus);
  const urgentFocus = () => focus.goal()?.tone === "urgent" && focus.direct();
  const quietCrafting = () => (gates.city() || record.started()) && focus.direct();
  const sleep = (durationMs: number): void => {
    if (online.seat()) return online.personal("sleep");
    actor.sleep.start(durationMs);
  };
  const interruptSleep = (): void => {
    if (online.seat()) return online.personal("interrupt");
    batch(() => {
      actor.sleep.interrupt();
      cancelTimeSkip();
    });
  };

  createEffect(() => {
    if (!choosing() && ![...mainTabs(), "settings", ...(gates.market() ? ["account"] : [])].includes(activeTab()))
      setActiveTab(home());
  });
  createEffect(() => {
    if (!online.seat() && saves.ready() && actor.sleep.sleeping() && !actor.needs.dead() && !isTimeSkipRunning())
      timeSkip(actor.sleep.wakeAt() - time.time());
  });
  const [search, find] = createSignal(false);
  const blocked = () =>
    switching() ||
    search() ||
    feedback() ||
    !saves.ready() ||
    saves.away() > 0 ||
    title() ||
    succession() ||
    (!online.seat() && won()) ||
    actor.needs.dead();
  onMount(() => {
    const keys = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || blocked() || isTimeSkipRunning()) return;
      if ((event.target as Element).closest("input,textarea,select,[contenteditable],[role=dialog]")) return;
      if (!gates.skills()) {
        if (event.key === "Escape") setActiveTab(home());
        return;
      }
      if (event.key === "/" || event.key === "?") {
        event.preventDefault();
        find(true);
        return;
      }
      if (!online.seat() && event.code === "Space" && !(event.target as Element).closest("button,[role=button]")) {
        event.preventDefault();
        settings.setIsSimulationPaused(!settings.isSimulationPaused());
      }
      if (event.key === "Escape") setActiveTab(home());
      const tab = mainTabs()[event.key === "0" ? 9 : Number(event.key) - 1];
      if (tab) setActiveTab(tab);
    };
    window.addEventListener("keydown", keys);
    onCleanup(() => {
      window.removeEventListener("keydown", keys);
      cancelTimeSkip();
    });
  });
  onMount(() => {
    let previousTimestamp = performance.now();
    let animationFrameId = 0;

    const tick = (timestamp: number): void => {
      const elapsed = timestamp - previousTimestamp;
      previousTimestamp = timestamp;

      if (resetNextAnimationFrameElapsed) {
        resetNextAnimationFrameElapsed = false;
      } else if (
        elapsed > 0 &&
        !online.seat() &&
        !online.starting() &&
        !blocked() &&
        !hintOpen() &&
        !document.hidden &&
        gates.skills() &&
        !district.waiting() &&
        !settings.isSimulationPaused() &&
        !isTimeSkipRunning()
      ) {
        advanceCity(Math.min(250, elapsed) * settings.simulationSpeed());
      }

      animationFrameId = requestAnimationFrame(tick);
    };

    animationFrameId = requestAnimationFrame(tick);

    onCleanup(() => {
      cancelAnimationFrame(animationFrameId);
    });
  });

  const recover = () =>
    online.seat()
      ? online.personal("recover")
      : batch(() => {
          actor.sleep.interrupt();
          actor.inventory.removeResource(Resource.Money, actor.inventory.resources().Money * 0.1);
          actor.needs.restore({ needs: { Food: 90, Stress: 90, Sleep: 90, Health: 100 } });
        });
  return (
    <Show when={saves.ready()} fallback={<div class="game-shell">{t("saves.opening")}</div>}>
      <div
        class="game-shell"
        inert={blocked() || isTimeSkipRunning() || online.breakUntil() > 0 || actor.sleep.sleeping()}
      >
        <Header
          mobile={mobile()}
          menu={() => (online.seat() ? setActiveTab("settings") : openMenu(true))}
          search={() => find(true)}
          activeTab={activeTab()}
          isTimeSkipRunning={isTimeSkipRunning()}
          tabs={mainTabs()}
          attention={attention}
          onTabChange={navigate}
          onTimeSkip={timeSkip}
        />

        <ActionReceipt />
        <Show when={gates.skills()}>
          <StockBar mobile={mobile()} />
        </Show>
        <CityNews pay={economy.pay()} office={economy.office} />
        <Show when={saves.warning()}>
          <div role="alert" class="text-warning px-3">
            {saves.warning()}
          </div>
        </Show>
        <div ref={workspace} class="workspace" data-view={choosing() ? "opening" : activeTab()}>
          <main ref={main}>
            <Switch>
              <Match when={choosing()}>
                <FirstTrade choose={chooseTrade} />
              </Match>
              <Match when={activeTab() === "market"}>
                <Suspense>
                  <MarketBody
                    orderBookHeatmap={marketState.heatmap()}
                    priceCandles={marketState.candles()}
                    viewport={marketState.viewport()}
                    onViewportChange={marketState.setViewport}
                  />
                </Suspense>
              </Match>
              <Match when={activeTab() === "account"}>
                <AccountBody onOpen={navigate} />
              </Match>
              <Match when={activeTab() === "work"}>
                <Work record={record} bestJob={bestJob()} onLearn={onLearn} />
              </Match>
              <Match when={activeTab() === "government"}>
                <Suspense>
                  <Government />
                </Suspense>
              </Match>
              <Match when={activeTab() === "invest"}>
                <div class="city-page operations">
                  <Suspense>
                    <Finance quiet={focus.direct()} />
                  </Suspense>
                </div>
              </Match>
              <Match when={activeTab() === "economy" && gates.city()}>
                <Show keyed when={`${settings.seed()}-${run()}`}>
                  {(_legacy) => (
                    <EconomyBody
                      inspection={inspection}
                      selected={selectedSite}
                      openSkill={journey.openSkill}
                      quiet={focus.direct()}
                      onPrimary={setCityBarPrimary}
                    />
                  )}
                </Show>
              </Match>
              <Match when={activeTab() === "neighbors"}>
                <Suspense>
                  <Neighbors
                    quiet={focus.direct()}
                    inspect={inspectSite}
                    filter={contractFilter()}
                    clear={() => filterContracts(null)}
                  />
                </Suspense>
              </Match>
              <Match when={activeTab() === "company"}>
                <Suspense>
                  <Company view={companyView} quiet={focus.direct()} />
                </Suspense>
              </Match>
              <Match when={activeTab() === "goods"}>
                <Suspense>
                  <Goods view={goodsView} inspect={inspectSite} quiet={focus.direct()} />
                </Suspense>
              </Match>
              <Match when={activeTab() === "skills"}>
                <Career quiet={record.started() && focus.direct()} journey={journey} onLearn={onLearn} visit={visit} />
              </Match>
              <Match when={activeTab() === "crafting"}>
                <LearningProgress
                  journey={journey}
                  quiet={gates.city() || record.started() || actor.needs.needs().Stress < 35}
                  onLearn={onLearn}
                  branch={engineeringBench() ? ProgressionNode.Engineering : ProgressionNode.Crafting}
                />
                <Crafting
                  workshop={workshop}
                  quiet={quietCrafting()}
                  make={economy.makeResource}
                  afterHours={() => setActiveTab("life")}
                  rest={() => rest(false)}
                />
              </Match>
              <Match when={activeTab() === "life"}>
                <Life
                  quiet={focus.direct()}
                  sleep={() => sleep(60_000)}
                  rest={rest}
                  pay={economy.pay()}
                  eat={economy.eatFood}
                  heal={economy.useMedicine}
                  getFood={() => {
                    workshop.view[1]("hand");
                    setActiveTab(trained(ProgressionNode.Crafting) ? "crafting" : "work");
                  }}
                />
              </Match>
              <Match when={activeTab() === "settings"}>
                <SettingsBody quiet={urgentFocus()} worlds={() => showWorlds(true)} />
              </Match>
            </Switch>
          </main>
          <aside ref={aside}>
            <Show when={!choosing()}>
              <Show when={["market", "account", "settings"].includes(activeTab()) && focus.goal()?.tone === "urgent"}>
                <FocusCard focus={focus} />
              </Show>
              <Show when={activeTab() === "skills" && !online.seat() && district.state().campaign.ancestors.length}>
                <div class="p-3">
                  <FamilyAlbum />
                </div>
              </Show>
              <Switch>
                <Match when={activeTab() === "market"}>
                  <MarketSidebar quiet={urgentFocus()} />
                </Match>
                <Match when={activeTab() === "account"}>
                  <AccountSidebar
                    liquidations={accountState.liquidations()}
                    orderHistory={accountState.orderHistory()}
                  />
                </Match>
                <Match
                  when={
                    activeTab() === "work" ||
                    activeTab() === "skills" ||
                    activeTab() === "government" ||
                    (activeTab() !== "settings" && !gates.city())
                  }
                >
                  <Show when={activeTab() !== "government" && challenges[district.state().campaign.mode]}>
                    <div class="p-3 pb-0">
                      <ChallengeProgress />
                    </div>
                  </Show>
                  <TimeCard record={record} succeed={legacy} />
                </Match>
                <Match
                  when={["economy", "goods", "crafting", "life", "company", "neighbors", "invest"].includes(
                    activeTab(),
                  )}
                >
                  <EconomySidebar
                    full={activeTab() === "economy"}
                    quiet={activeTab() === "economy" && cityBarPrimary()}
                    focus={focus}
                    onNeighbors={() => setActiveTab("neighbors")}
                    wage={office.pay(quickJob())}
                    onWork={bestJob() && (() => office.shift(quickJob()))}
                    onLegacy={legacy}
                  />
                </Match>
                <Match when={activeTab() === "settings"}>
                  <SettingsSidebar />
                </Match>
              </Switch>
            </Show>
          </aside>
        </div>

        <Show when={gates.skills()}>
          <Footer
            onFeedback={showFeedback}
            onLife={() => navigate("life")}
            onWorth={() => navigate(gates.market() ? "account" : "invest")}
            onSettings={() => navigate("settings")}
          />
          <Show when={mobile()}>
            <MobileTabs
              active={activeTab()}
              tabs={mainTabs()}
              attention={attention}
              go={mobileTab}
              onOpenChange={setSwitching}
            />
          </Show>
        </Show>
      </div>
      <Dialog class="w-96" open={!gateway() && saves.away() > 0} onOpenChange={saves.dismissAway}>
        <h2>{t("time.welcome")}</h2>
        <p>{t("time.choice", { seconds: saves.away() / 1000 })}</p>
        <div class="grid gap-3">
          <Button variant="primary" onClick={saves.dismissAway}>
            {t("time.stay")}
          </Button>
          <Button
            onClick={() => {
              const elapsed = saves.away();
              saves.dismissAway();
              timeSkip(elapsed);
            }}
          >
            {t("time.simulate", { seconds: saves.away() / 1000 })}
          </Button>
        </div>
      </Dialog>
      <Show when={search()}>
        <FindActions tabs={mainTabs()} workspace={workspace} close={() => find(false)} go={navigate} />
      </Show>
      <Show when={title()}>
        <Title resume={() => openMenu(false)} start={found} worlds={() => showWorlds(true)} />
        <Dialog open={gateway()} onOpenChange={showWorlds} class="world-sheet">
          <WorldSettings quiet={false} />
          <Button variant="ghost" onClick={() => showWorlds(false)}>
            {t("city.cancel")}
          </Button>
        </Dialog>
      </Show>
      <Show when={succession()}>
        <Successor
          close={() => showSuccession(false)}
          start={(handoff, path) =>
            start(createRngSeed(), () => {
              handoff();
              if (path) economy.train(path);
            })
          }
        />
      </Show>
      <Dialog open={!online.seat() && won() && !succession()} onOpenChange={setWon} class="w-96">
        <Show
          when={metropolisComplete(district.state())}
          fallback={
            <>
              <h2>{t("city.won")}</h2>
              <p>{t("borough.towerText")}</p>
            </>
          }
        >
          <h2>{t("borough.win")}</h2>
          <p>
            {t("borough.ending", {
              residents: Object.values(district.state().metro.population).reduce((a, b) => a + b, 0),
              shipments: district.state().deliveries,
              fairs: district.state().league.round,
            })}
          </p>
        </Show>
        <div class="grid gap-3">
          <Button variant="primary" onClick={() => setWon(false)}>
            {t("city.continue")}
          </Button>
          <Postcard />
          <Show when={!district.builder() && trained(ProgressionNode.Honors)}>
            <Button onClick={legacy}>{t("city.legacy", { price: formatMoney(50 * district.nextLegacy()) })}</Button>
          </Show>
        </div>
      </Dialog>
      <Dialog open={actor.needs.dead()} onOpenChange={() => {}} class="w-96">
        <h2>{t("city.exhausted")}</h2>
        <p>{t("city.recovery")}</p>
        <Button onClick={recover}>{t("city.recover")}</Button>
      </Dialog>
      <Dialog
        class="w-80"
        open={(isTimeSkipRunning() || online.breakUntil() > 0 || actor.sleep.sleeping()) && !actor.needs.dead()}
        onOpenChange={() => {}}
      >
        <div class="grid gap-4">
          <div class="flex items-center gap-3">
            <LoaderCircle
              aria-hidden="true"
              class="h-6 w-6 shrink-0 animate-spin text-accent-primary"
              strokeWidth={1.8}
            />
            <div class="flex flex-col gap-1">
              <span class="font-body-primary-sm-semi text-text-primary">
                {t(actor.sleep.sleeping() ? "economy.sleep.modal.title" : "timeSkip.modal.title")}
              </span>
              <span class="font-body-primary-xs-rg text-text-secondary">
                {online.seat()
                  ? t("partners.timer", {
                      count: Math.ceil((Math.max(online.breakUntil(), actor.sleep.wakeAt()) - time.time()) / 1000),
                    })
                  : t(actor.sleep.sleeping() ? "economy.sleep.modal.description" : "timeSkip.modal.description")}
              </span>
            </div>
          </div>
          <Button type="button" onClick={interruptSleep}>
            {t(actor.sleep.sleeping() ? "economy.sleep.interrupt" : "city.cancel")}
          </Button>
        </div>
      </Dialog>
      <Dialog
        class="w-80"
        open={online.transport() === "p2p" && online.error() === "offline" && !online.isHost()}
        onOpenChange={online.disconnect}
      >
        <p>{t("partners.lost")}</p>
        <Button onClick={online.disconnect}>{t("partners.solo")}</Button>
      </Dialog>
      <HintHost />
      <ConfirmHost />
    </Show>
  );
}
