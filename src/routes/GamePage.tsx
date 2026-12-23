import { FindActions } from "../components/game/FindActions";
import { ActionReceipt } from "../components/game/ActionReceipt";
import { Work, TimeCard } from "../components/game/Work";
import { Government } from "../components/game/Government";
import { Finance } from "../components/game/Finance";
import { createJobs } from "../economy/jobs";
import { Title } from "../components/game/Title";
import { Postcard, Successor } from "../components/game/Family";
import type { Mode } from "../economy/campaign";
import { metropolisComplete } from "../economy/metropolis";
import { Neighbors } from "../components/game/Neighbors";
import { createRngSeed } from "../rng";
import { useCitySound } from "./game/sound";
import { CityNews } from "../components/game/CityNews";
import { Company } from "../components/game/Company";
import {
  batch,
  createEffect,
  createMemo,
  createSignal,
  Match,
  on,
  onCleanup,
  onMount,
  Switch,
  Show,
  type Accessor,
} from "solid-js";
import { LoaderCircle } from "lucide-solid";
import type { MarketState, PriceCandle } from "../market/index";
import { actor, market, district, settings, simulation, time } from "./game/state";
import type { ChartViewport } from "../components/Chart";
import { AccountBody } from "../components/game/AccountBody";
import { AccountSidebar } from "../components/game/AccountSidebar";
import { EconomyBody } from "../components/game/EconomyBody";
import { EconomySidebar } from "../components/game/EconomySidebar";
import { Footer } from "../components/game/Footer";
import { Header, type Tab } from "../components/game/Header";
import { MarketBody } from "../components/game/MarketBody";
import { MarketSidebar } from "../components/game/MarketSidebar";
import { SettingsBody } from "../components/game/SettingsBody";
import { SettingsSidebar } from "../components/game/SettingsSidebar";
import { Resource } from "../economy/inventory";
import { Need } from "../economy/needs";
import { t } from "../i18n/game";
import { type CareerPath, ProgressionMetric, ProgressionNode } from "../progression/data";
import { stages, handRecipes, goods, type Good } from "../economy/district";
import { useGameSaves } from "./game/saves";
import { Goods } from "../components/game/Goods";
import { Career, Crafting, Life } from "../components/game/Career";
import { StockBar } from "../components/game/EconomyBody";
import { formatMoney } from "../components/game/format";
import "./game/city.css";
import { Button } from "../ui-kit/Button";
import { Dialog } from "../ui-kit/Dialog";
import { assert, createThrottledMemo, promiseYield } from "../utils";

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

  const histogram = createThrottledMemo(() => {
    if (!options.active() || !settings.isHistogramEnabled()) return null;

    return options.market.getOrderBookHistogram({
      price: viewport().price,
      priceScale: settings.priceScale(),
      resolution: viewport().resolution[1],
    });
  }, pollingInterval);

  return {
    candles,
    heatmap,
    histogram,

    setViewport,
    viewport,
  };
};

const createEconomyGameState = (remember: () => void) => {
  const skill = actor.progression.isComplete;
  const wellness = () => skill(ProgressionNode.PersonalDevelopment);
  const pay = createMemo(() => {
    const weakest = Math.min(...Object.values(actor.needs.needs()));
    return weakest < 35 ? 50 : weakest < 70 ? 80 : weakest < 90 ? 100 : 110;
  });
  const clickValue = createMemo(
    () =>
      (((skill(ProgressionNode.Handwork) ? 1 : 0.5) * (skill(ProgressionNode.HandworkProficiency) ? 2 : 1) +
        Number(skill(ProgressionNode.Hardworking))) *
        pay() *
        (wellness() ? 1.2 : 1)) /
      100,
  );
  const office = createJobs(actor, district, clickValue);
  const makeResource = (resource: Good) =>
    batch(() => {
      const { circulation, resources, removeResource, addResource } = actor.inventory;
      const inputs = handRecipes[resource];
      const raw = resource === Resource.Food || resource === Resource.Commodities;
      const room = district.capacity() - resources()[resource];
      if (
        room <= 0 ||
        !district.has(inputs) ||
        (raw && !circulation.state().plots[resource]) ||
        actor.needs.needs().Stress < (wellness() ? 2 : 3)
      )
        return;
      district.study(district.learned("apprentices") ? 2 : 1);
      const quality =
        (pay() / 100) *
        (district.state().work.deals.Engineering === "partner" ? 1.5 : 1) *
        actor.crafting.craftResource(resource) *
        (skill(ProgressionNode.HandworkProficiency) ? 1.5 : 1);
      const units = Math.min(room, Math.max(0, quality), raw ? circulation.state().plots[resource] : Infinity);
      if (raw) circulation.harvest(resource, units, "wallet");
      else {
        for (const g of goods)
          if (inputs[g]) {
            removeResource(g, inputs[g]!);
            circulation.note("wallet", "workbench", g, inputs[g]!);
          }
        circulation.note("workbench", "wallet", resource, units);
      }
      actor.needs.consumeNeed(Need.Stress, wellness() ? 2 : 3);
      addResource(resource, units);
    });
  const eatFood = (): void => {
    const amount = 1;
    assert(actor.inventory.resources().Food >= amount);

    batch(() => {
      actor.inventory.removeResource(Resource.Food, 1);
      actor.needs.fulfillNeed(Need.Food, wellness() ? 40 : 25);
      actor.needs.fulfillNeed(Need.Health, wellness() ? 3 : 1);
      actor.needs.fulfillNeed(Need.Stress, wellness() ? 6 : 2);
    });
  };
  const useMedicine = (): void => {
    const amount = 1;
    assert(actor.inventory.resources().Medicine >= amount);

    batch(() => {
      actor.inventory.removeResource(Resource.Medicine, amount);
      actor.needs.fulfillNeed(Need.Health, 35);
      actor.needs.fulfillNeed(Need.Stress, 4);
    });
  };

  const tick = (dt: number) => {
    const previous = district.state().cycle;
    const awake = !actor.sleep.sleeping();
    simulation.tick(dt);
    district.advance(time.time());
    const cycles = district.state().cycle - previous;
    if (awake && cycles > 0) office.tick();
    if (awake && cycles > 0 && skill(ProgressionNode.Habits)) office.shift("papers");
    if (cycles > 0) office.story.tick();
    if (awake && cycles > 0 && district.state().cycle % 10 === 0) remember();
  };
  return { office, wellness, clickValue, pay, eatFood, useMedicine, makeResource, tick };
};

export default function GamePage() {
  let selectedSite: number | null = null;
  const [activeTab, setActiveTab] = createSignal<Tab>("work");
  const inspectSite = (i: number) => {
    selectedSite = i;
    setActiveTab("economy");
  };
  const [isTimeSkipRunning, setIsTimeSkipRunning] = createSignal(false);
  let resetNextAnimationFrameElapsed = false;
  let timeSkipRunId = 0;
  const gates = {
    market: () => actor.progression.isComplete(ProgressionNode.Trading),
    city: () => actor.progression.isComplete(ProgressionNode.Entrepreneur),
    skills: () => actor.progression.metrics().Handwork >= 10,
  };
  const saves = useGameSaves();
  useCitySound();
  const home = () => (gates.city() ? "economy" : "work");
  createEffect(
    on(saves.ready, (ready) => {
      if (ready) setActiveTab(home());
    }),
  );
  const chooseCareer = () => setActiveTab("skills");
  const onLearn = (key: ProgressionNode) => {
    const destinations: Partial<Record<ProgressionNode, Tab>> = {
      Entrepreneur: "economy",
      Government: "government",
      Trading: "market",
      Management: "company",
      Investment: "invest",
      Engineering: "crafting",
      PersonalDevelopment: "life",
      Handwork: "work",
    };
    const next = destinations[key];
    if (next) setActiveTab(next);
  };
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
  const [succession, showSuccession] = createSignal(false);
  const title = () => menu() || !district.state().campaign.started;
  const legacy = () => {
    if (!district.builder()) economy.office.award(ProgressionNode.Entrepreneur);
    showSuccession(true);
  };
  const start = (seed: number, initialize: () => void) =>
    batch(() => {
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
  const train = (path: CareerPath) => {
    actor.progression.addMetric(ProgressionMetric.Handwork, 10);
    actor.inventory.addResource(Resource.Money, actor.progression.price(path).Money!);
    actor.progression.advanceFrontier(path);
  };
  const found = (mode: Mode, seed: number, name: string) => {
    const initialize = () => {
      district.found(mode, name);
      if (mode === "builder") train(ProgressionNode.Entrepreneur);
    };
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
  const mainTabs = createMemo(
    () => {
      const tabs: Tab[] = ["work", "crafting", "life"];
      if (gates.skills()) tabs.push("skills");
      if (gates.city()) tabs.push("economy");
      if (
        district.state().contracts.length ||
        district.engineer() ||
        district.management() ||
        gates.market() ||
        district.government() ||
        (actor.progression.isComplete(ProgressionNode.Handwork) && economy.office.progress() >= 30)
      )
        tabs.push("goods");
      if (gates.market()) tabs.push("market");
      if (district.government()) tabs.push("government");
      if (district.investor()) tabs.push("invest");
      if (district.permits() >= 4 || district.management()) tabs.push("company");
      if (district.permits() >= 3 || district.investor() || district.management()) tabs.push("neighbors");
      return tabs;
    },
    [] as Tab[],
    { equals: (a, b) => a.join() === b.join() },
  );
  let workspace!: HTMLDivElement;
  createEffect(() => {
    activeTab();
    if (workspace) {
      workspace.scrollTop = 0;
      workspace.querySelector("main")!.scrollTop = 0;
      workspace.querySelector("aside")!.scrollTop = 0;
    }
  });
  const accountState = createAccountGameState();
  const marketState = createMarketGameState({ market, time: time.time, active: () => activeTab() === "market" });
  const economy = createEconomyGameState(saves.remember);

  const timeSkip = (durationMs: number, rest: "none" | "break" | "comfort" = "none"): void => {
    if (isTimeSkipRunning()) return;
    const runId = timeSkipRunId + 1;
    timeSkipRunId = runId;

    void (async () => {
      setIsTimeSkipRunning(true);

      try {
        await promiseYield();
        let elapsed = 0;
        while (!actor.needs.dead() && elapsed < durationMs && runId === timeSkipRunId) {
          const dt = Math.min(timeSkipChunkMs, durationMs - elapsed);
          economy.tick(dt);
          if (rest !== "none") {
            const ratio = ((elapsed + dt) ** 2 - elapsed ** 2) / durationMs ** 2;
            actor.needs.fulfillNeed(
              Need.Stress,
              ratio * ((rest === "comfort" ? 55 : 30) + (economy.wellness() ? 15 : 0)),
            );
            if (rest === "comfort") actor.needs.fulfillNeed(Need.Health, ratio * 5);
          }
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
  const sleep = (durationMs: number): void => {
    actor.sleep.start(durationMs);
  };
  const interruptSleep = (): void => {
    batch(() => {
      actor.sleep.interrupt();
      cancelTimeSkip();
    });
  };

  createEffect(() => {
    if (![...mainTabs(), "settings", ...(gates.market() ? ["account"] : [])].includes(activeTab()))
      setActiveTab(home());
  });
  createEffect(() => {
    if (saves.ready() && actor.sleep.sleeping() && !actor.needs.dead() && !isTimeSkipRunning())
      timeSkip(actor.sleep.wakeAt() - time.time());
  });
  const [search, find] = createSignal(false);
  const blocked = () =>
    search() ||
    feedback() ||
    !saves.ready() ||
    saves.away() > 0 ||
    title() ||
    succession() ||
    won() ||
    actor.needs.dead();
  onMount(() => {
    const keys = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || blocked() || isTimeSkipRunning()) return;
      if ((event.target as Element).closest("input,textarea,select,[contenteditable],[role=dialog]")) return;
      if (event.key === "/" || event.key === "?") {
        event.preventDefault();
        find(true);
        return;
      }
      if (event.code === "Space" && !(event.target as Element).closest("button,[role=button]")) {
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
        !blocked() &&
        !document.hidden &&
        !district.waiting() &&
        !settings.isSimulationPaused() &&
        !isTimeSkipRunning()
      ) {
        economy.tick(Math.min(250, elapsed) * settings.simulationSpeed());
      }

      animationFrameId = requestAnimationFrame(tick);
    };

    animationFrameId = requestAnimationFrame(tick);

    onCleanup(() => {
      cancelAnimationFrame(animationFrameId);
    });
  });

  const recover = () =>
    batch(() => {
      actor.sleep.interrupt();
      actor.inventory.removeResource(Resource.Money, actor.inventory.resources().Money * 0.1);
      actor.needs.restore({ needs: { Food: 90, Stress: 90, Sleep: 90, Health: 100 } });
    });
  return (
    <Show when={saves.ready()} fallback={<div class="game-shell">{t("saves.opening")}</div>}>
      <div class="game-shell" inert={blocked() || isTimeSkipRunning() || actor.sleep.sleeping()}>
        <Header
          menu={() => openMenu(true)}
          search={() => find(true)}
          activeTab={activeTab()}
          isTimeSkipRunning={isTimeSkipRunning()}
          tabs={mainTabs()}
          onTabChange={setActiveTab}
          onTimeSkip={timeSkip}
        />

        <ActionReceipt />
        <StockBar />
        <CityNews pay={economy.pay()} office={economy.office} />
        <Show when={saves.warning()}>
          <div role="alert" class="text-warning px-3">
            {saves.warning()}
          </div>
        </Show>
        <div ref={workspace} class="workspace" data-view={activeTab()}>
          <main>
            <Switch>
              <Match when={activeTab() === "market"}>
                <MarketBody
                  histogram={marketState.histogram()}
                  orderBookHeatmap={marketState.heatmap()}
                  priceCandles={marketState.candles()}
                  viewport={marketState.viewport()}
                  onViewportChange={marketState.setViewport}
                />
              </Match>
              <Match when={activeTab() === "account"}>
                <AccountBody />
              </Match>
              <Match when={activeTab() === "work"}>
                <Work office={economy.office} career={chooseCareer} />
              </Match>
              <Match when={activeTab() === "government"}>
                <Government />
              </Match>
              <Match when={activeTab() === "invest"}>
                <div class="city-page operations">
                  <Finance />
                </div>
              </Match>
              <Match when={activeTab() === "economy" && gates.city()}>
                <Show keyed when={settings.seed() + 1}>
                  {(_legacy) => {
                    const initial = selectedSite;
                    selectedSite = null;
                    return <EconomyBody initial={initial} />;
                  }}
                </Show>
              </Match>
              <Match when={activeTab() === "neighbors"}>
                <Neighbors inspect={inspectSite} />
              </Match>
              <Match when={activeTab() === "company"}>
                <Company />
              </Match>
              <Match when={activeTab() === "goods"}>
                <Goods inspect={inspectSite} />
              </Match>
              <Match when={activeTab() === "skills"}>
                <Career onLearn={onLearn} />
              </Match>
              <Match when={activeTab() === "crafting"}>
                <Crafting make={economy.makeResource} afterHours={() => setActiveTab("life")} />
              </Match>
              <Match when={activeTab() === "life"}>
                <Life
                  sleep={() => sleep(60_000)}
                  rest={(timber: boolean) => {
                    if (timber) actor.inventory.removeResource(Resource.Commodities, 1);
                    timeSkip(12000, timber ? "comfort" : "break");
                  }}
                  pay={economy.pay()}
                  eat={economy.eatFood}
                  heal={economy.useMedicine}
                  crafting={() => setActiveTab("crafting")}
                />
              </Match>
              <Match when={activeTab() === "settings"}>
                <SettingsBody />
              </Match>
            </Switch>
          </main>
          <aside>
            <Switch>
              <Match when={activeTab() === "market"}>
                <MarketSidebar />
              </Match>
              <Match when={activeTab() === "account"}>
                <AccountSidebar liquidations={accountState.liquidations()} orderHistory={accountState.orderHistory()} />
              </Match>
              <Match
                when={
                  activeTab() === "work" ||
                  activeTab() === "government" ||
                  (activeTab() !== "settings" && !gates.city())
                }
              >
                <TimeCard
                  office={economy.office}
                  career={chooseCareer}
                  inCareer={activeTab() === "skills"}
                  succeed={legacy}
                />
              </Match>
              <Match
                when={["economy", "goods", "crafting", "life", "skills", "company", "neighbors", "invest"].includes(
                  activeTab(),
                )}
              >
                <EconomySidebar
                  onNeighbors={() => setActiveTab("neighbors")}
                  wage={economy.office.pay("papers")}
                  onWork={() => economy.office.shift("papers")}
                  onLegacy={legacy}
                />
              </Match>
              <Match when={activeTab() === "settings"}>
                <SettingsSidebar />
              </Match>
            </Switch>
          </aside>
        </div>

        <Footer
          onFeedback={showFeedback}
          onLife={() => setActiveTab("life")}
          onSettings={() => setActiveTab("settings")}
        />
      </div>
      <Dialog class="w-96" open={saves.away() > 0} onOpenChange={saves.dismissAway}>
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
        <FindActions tabs={mainTabs()} workspace={workspace} close={() => find(false)} go={setActiveTab} />
      </Show>
      <Show when={title()}>
        <Title resume={() => openMenu(false)} start={found} />
      </Show>
      <Show when={succession()}>
        <Successor
          close={() => showSuccession(false)}
          start={(handoff, path) =>
            start(createRngSeed(), () => {
              handoff();
              if (path) train(path);
            })
          }
        />
      </Show>
      <Dialog open={won() && !succession()} onOpenChange={setWon} class="w-96">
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
          <Show when={!district.builder()}>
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
        open={(isTimeSkipRunning() || actor.sleep.sleeping()) && !actor.needs.dead()}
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
                {t(actor.sleep.sleeping() ? "economy.sleep.modal.description" : "timeSkip.modal.description")}
              </span>
            </div>
          </div>
          <Button type="button" onClick={interruptSleep}>
            {t(actor.sleep.sleeping() ? "economy.sleep.interrupt" : "city.cancel")}
          </Button>
        </div>
      </Dialog>
    </Show>
  );
}
