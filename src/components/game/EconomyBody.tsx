import { landStock } from "../../economy/sources";
import { FirmSite, HiringHall, LandReserve, SupplyLine, WorkshopStaff, zoneLabel } from "./Workplace";
import { Directory } from "./Directory";
import { sharedMapView, sharedStatus, type MapFounder } from "./sharedMap";
import { online } from "../../partners/online";
import { boroughOf, type Borough } from "../../economy/metropolis";
import { lotNumber } from "./location";
import { residents } from "../../economy/neighbors";
import {
  createEffect,
  createMemo,
  createSignal,
  For,
  lazy,
  on,
  onCleanup,
  Show,
  Suspense,
  type Signal,
} from "solid-js";
import { resourceValues } from "../../economy/inventory";
import {
  ChevronDown,
  Route,
  Flag,
  Handshake,
  LocateFixed,
  Undo2,
  PencilRuler,
  Hammer,
  X,
  Clock3,
  Move,
  ArrowUp,
  ArrowRight,
  TreePine,
  Wheat,
  Pill,
  Wrench,
  Cog,
  Mountain,
  Pickaxe,
  Gem,
  Wallet,
  TrendingUp,
} from "lucide-solid";
import { basePrice, baseValue, buildings, plans, goods, cycleMs, type Plan, type Cargo } from "../../economy/district";
import { t } from "../../i18n/game";
import { buildingSkills } from "../../progression/actions";
import { milestones } from "./skillMilestones";
import { ProgressionNode as N } from "../../progression/data";
import { actor, district, settings, time } from "../../routes/game/state";
import { Popover } from "../../ui-kit/Popover";
import { Button } from "../../ui-kit/Button";
import { Hint } from "../../ui-kit/Hint";
import { Workshop } from "../../ui-kit/Workshop";
import { formatMoney } from "./format";
import "./sharedMap.css";

const CityMap = lazy(() => import("../../ui-kit/CityMap").then(({ CityMap }) => ({ default: CityMap })));

const planGroups = ["all", "production", "civic"] as const;
type PlanGroup = (typeof planGroups)[number];
const trained = actor.progression.isComplete;
const { state, production } = district;
const { resources } = actor.inventory;
export const goodIcons = {
  Food: Wheat,
  Commodities: TreePine,
  Medicine: Pill,
  Tools: Wrench,
  Engines: Cog,
  Stone: Mountain,
  Iron: Pickaxe,
  Copper: Gem,
};
export function Stock(props: { cargo: Cargo }) {
  return (
    <div class="stock">
      <For each={goods}>
        {(g) => {
          const Icon = goodIcons[g];
          return (
            <Show when={props.cargo[g]}>
              <span title={t(`resource.${g}`)} classList={{ met: resources()[g] >= props.cargo[g]! }}>
                <Icon size={16} /> {t(`resource.${g}`)}{" "}
                <b>
                  {Math.floor(resources()[g])}/{props.cargo[g]}
                </b>
              </span>
            </Show>
          );
        }}
      </For>
    </div>
  );
}

export function StockBar(props: { mobile: boolean }) {
  let bar!: HTMLDivElement;
  const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
  createEffect(
    on(resources, (after, before) => {
      if (!before || !motion.matches) return;
      for (const key of resourceValues) {
        if (after[key] <= before[key]) continue;
        for (const el of bar.querySelectorAll(`[data-stock="${key}"]`)) {
          el.classList.add("stock-rise");
          for (const pulse of el.getAnimations()) pulse.currentTime = 0;
        }
      }
    }),
  );
  const market = () => state().contracts.length || district.engineer() || district.management();
  const remaining = createMemo(() => Math.max(0, Math.ceil((district.untilTide() * cycleMs - time.time()) / 1000)));
  const [open, setOpen] = createSignal(false);
  // A partner can deliver goods before the founder can trade them locally.
  const items = createMemo(() => goods.filter((g) => resources()[g] > 0 || (market() && district.unlocked(g))));
  const summary = createMemo(() => items().slice(0, 5));
  const extra = () => items().length - summary().length;
  const stock = (list: typeof items) => (
    <For each={list()}>
      {(g) => {
        const Icon = goodIcons[g];
        return (
          <span
            class="stock-item"
            data-stock={g}
            classList={{
              "in-demand": !!market() && district.event().good === g,
              "at-capacity": resources()[g] >= district.capacity(),
            }}
            title={t(`resource.${g}`) + " · " + t("city.storage", { count: district.capacity() })}
          >
            <Icon size={16} aria-hidden="true" />
            <span>{t(`resource.${g}`)}</span>
            <b>{Math.floor(resources()[g])}</b>
          </span>
        );
      }}
    </For>
  );
  const ticker = () => (
    <Show when={market()}>
      <span class="stock-ticker" title={t(`city.news.${district.event().name}`)}>
        <TrendingUp size={17} aria-hidden="true" />
        {t("city.premium", { item: t(`resource.${district.event().good}`), seconds: remaining() })}
      </span>
    </Show>
  );
  return (
    <div
      ref={bar}
      class="stock stockbar"
      onAnimationEnd={(event) => event.target.classList.remove("stock-rise")}
      classList={{ "stock-compact": props.mobile, "stock-many": !props.mobile && extra() > 0 }}
    >
      <span class="money" data-stock="Money">
        <Wallet size={18} />
        {formatMoney(resources().Money)}
      </span>
      <Show
        when={props.mobile && items().length}
        fallback={
          <>
            {stock(items)}
            {ticker()}
          </>
        }
      >
        <Popover
          open={open()}
          onOpenChange={setOpen}
          class="stock-summary"
          contentClass="stock-details"
          trigger={
            <Button
              variant="ghost"
              aria-expanded={open()}
              aria-label={t("market.transfer.inventory")}
              onClick={() => setOpen(!open())}
            >
              {stock(summary)}
              <Show when={extra()}>+{extra()}</Show>
              <ChevronDown size={16} aria-hidden="true" />
            </Button>
          }
        >
          <strong>{t("market.transfer.inventory")}</strong>
          {stock(items)}
          <small>{t("city.storage", { count: district.capacity() })}</small>
          {ticker()}
        </Popover>
      </Show>
    </div>
  );
}

function PartnerSite(props: {
  i: number;
  owner: MapFounder;
  primary: boolean;
  inspect: (i: number) => void;
  close: () => void;
}) {
  const plot = () => props.owner.plots[props.i];
  const shop = () => props.owner.shops[props.i];
  const title = () =>
    props.owner.company
      ? t("sharedMap.identity", { company: props.owner.company, name: props.owner.name })
      : props.owner.name;
  const next = () => {
    const sites = props.owner.sites;
    props.inspect(sites[(sites.indexOf(props.i) + 1) % sites.length]);
  };
  const offers = () =>
    online.contracts().offers.filter((o) => o.author === props.owner.seat && o.at === props.i && !o.other);
  const deals = () =>
    window.dispatchEvent(new CustomEvent("open-neighbors", { detail: { seat: props.owner.seat, at: props.i } }));
  return (
    <>
      <div class="line partner-site-title">
        <strong>
          <Flag size={17} color={props.owner.color} fill={props.owner.color} />
          {title()}
        </strong>
        <small classList={{ met: props.owner.online }}>
          {t(props.owner.online ? "partners.online" : "partners.away")}
        </small>
        <Button size="sm" variant="icon" aria-label={t("city.close")} onClick={props.close}>
          <X size={18} />
        </Button>
      </div>
      <div class="workplace-meta partner-site-info">
        <b>{plot() ? t(`building.${plot().kind}`) : t("sharedMap.road")}</b>
        <span>{t("industry.lot", { number: lotNumber(props.i) })}</span>
        <Show when={plot()}>{(p) => <span>{t("city.level", { level: p().level })}</span>}</Show>
        <Show when={plot()?.paused}>
          <b class="text-warning">{t("city.paused")}</b>
        </Show>
        <Show when={shop()}>
          {(s) => (
            <>
              <b>{t(`industry.${s().shift}`)}</b>
              <span>{s().batches === 1 ? t("industry.oneBatch") : t("industry.batches", { count: s().batches })}</span>
            </>
          )}
        </Show>
      </div>
      <Show when={shop() && plot()}>
        {(p) => {
          const plan = () => plans[p().kind];
          return (
            <div class="workplace-meta">
              <For each={goods.filter((g) => plan().inputs[g])}>
                {(g) => (
                  <span>
                    {t("sharedMap.input", {
                      good: t(`resource.${g}`),
                      count: shop().input[g] ?? 0,
                      needed: plan().inputs[g]! * p().level,
                    })}
                  </span>
                )}
              </For>
              <Show when={Object.keys(plan().inputs).length}>
                <ArrowRight size={14} />
              </Show>
              <Show when={plan().output}>
                {(good) => (
                  <b classList={{ met: shop().output > 0 }}>
                    {t("sharedMap.output", { count: shop().output, good: t(`resource.${good()}`) })}
                  </b>
                )}
              </Show>
            </div>
          );
        }}
      </Show>
      <Show when={trained(N.Blueprints) && district.draft().some(({ i }) => i === props.i)}>
        <div class="workplace-meta">
          <small class="text-warning">{t("sharedMap.conflict")}</small>
          <Button
            size="sm"
            onClick={() => {
              district.unplan(props.i);
              props.close();
            }}
          >
            <Undo2 size={15} />
            {t("sharedMap.unplan")}
          </Button>
        </div>
      </Show>
      <div class="workplace-meta">
        <Show when={trained(N.Neighbors) && plot()}>
          <Button size="sm" variant={props.primary ? "primary" : "secondary"} onClick={deals}>
            <Handshake size={15} />
            {t("sharedMap.deals")}
          </Button>
        </Show>
        <Show when={props.owner.sites.length > 1 || props.owner.sites[0] !== props.i}>
          <Button size="sm" variant="ghost" onClick={next}>
            <LocateFixed size={15} />
            {t("sharedMap.next")}
          </Button>
        </Show>
        <Show when={!plot() || trained(N.Neighbors)}>
          <For each={offers()} fallback={<small>{t(plot() ? "sharedMap.intro" : "sharedMap.route")}</small>}>
            {(offer) => (
              <b class="reward">
                {t(
                  offer.side === "hire" && offer.units === 1 ? "sharedMap.singleHire" : `sharedMap.offer.${offer.side}`,
                  {
                    count: offer.units,
                    good: t(`resource.${offer.good}`),
                    price: formatMoney(offer.cents / 100),
                  },
                )}
              </b>
            )}
          </For>
        </Show>
      </div>
    </>
  );
}

export function HousingStatus(props: { area: Borough }) {
  const tenants = createMemo(() => district.nextTenants(props.area));
  return (
    <>
      <strong>{t("borough.tenants", { count: tenants().current, capacity: tenants().capacity })}</strong>
      <small classList={{ "text-warning": resources().Food < tenants().needed }}>
        {t("borough.homes", { amount: tenants().needed, cycles: 4 - (state().cycle % 4) })}
      </small>
    </>
  );
}

export function EconomyBody(props: {
  inspection: Signal<number | null>;
  selected: Signal<number | null>;
  openSkill: (node: N) => void;
  quiet: boolean;
  onPrimary: (active: boolean) => void;
}) {
  const area = () => state().metro.current;
  const [housingGoal] = milestones(N.Housebuilding);
  const [focus, setFocus] = createSignal({ i: state().metro.center });
  let cameraCenter = focus().i;
  const onCenter = (i: number) => {
    cameraCenter = i;
    district.center(i);
  };
  const jump = (i: number) => {
    onCenter(i);
    setFocus({ i });
  };

  const [selected, select] = props.selected;
  onCleanup(() => select(null));
  const view = createMemo(() => sharedMapView(state(), online.peers(), online.contracts()));
  const owner = () => view().owners.get(selected()!);
  const isOpen = (i: number) => !view().owners.has(i) && district.isOpen(i);
  const firm = () => district.logistics.site(selected()!);
  const [selectingRoute, setPicking] = createSignal(false);
  const picking = () => selectingRoute() && trained(N.Rail);
  const [invalid, setInvalid] = createSignal(false);
  const [relocating, move] = createSignal(false);
  const moving = () => relocating() && trained(N.Roads);
  const [moveIssue, setMoveIssue] = createSignal<ReturnType<typeof district.move>>(null);
  const moveHint = () => {
    const issue = moveIssue();
    if (!issue) {
      const cargo = state().network.trips.some((t) => t.good && t.destination === selected());
      return cargo ? t("industry.move.forwarding") : t("city.swap");
    }
    return issue.reason === "workers"
      ? t(`industry.move.${issue.reason}`, { name: t(`borough.${issue.area}`) })
      : t(`industry.move.${issue.reason}`);
  };
  const pick = (value: boolean) => {
    setPicking(value);
    setInvalid(false);
    setMoveIssue(null);
    if (value) move(false);
  };
  const [selectedPlan, setPreview] = createSignal<Plan | null>(null);
  const preview = createMemo(() => {
    const kind = selectedPlan();
    return kind && trained(buildingSkills[kind]) ? kind : null;
  });
  const [planning, setPlanning] = createSignal(false);
  const draft = () => (trained(N.Blueprints) ? district.draft() : []);
  const canCommit = () => resources().Money >= district.pricePlan();
  const editing = () => trained(N.Blueprints) && (planning() || draft().length > 0);
  const conflict = createMemo(() => draft().find(({ i }) => view().owners.has(i)));
  const blueprint = createMemo(
    () =>
      new Map(
        draft()
          .filter(({ i }) => !view().owners.has(i))
          .map(({ i, kind }) => [i, kind] as const),
      ),
  );
  const road = () => selected() !== null && state().roads.includes(selected()!);
  const [confirm, setConfirm] = createSignal(false);
  const plot = () => state().plots[selected()!];
  const run = () => production(selected()!);
  const [staffPrimary, setStaffPrimary] = createSignal(false);
  const planTrained = () => draft().every(({ kind }) => trained(buildingSkills[kind]));
  const commitPrimary = () =>
    !props.quiet &&
    !owner() &&
    !firm() &&
    !plot() &&
    editing() &&
    draft().length > 0 &&
    !conflict() &&
    planTrained() &&
    canCommit();
  const partnerPrimary = () => !props.quiet && !!owner()?.plots[selected()!] && trained(N.Neighbors);
  createEffect(() => props.onPrimary(commitPrimary() || staffPrimary() || partnerPrimary()));
  onCleanup(() => props.onPrimary(false));
  const clear = () => {
    pick(false);
    select(null);
    setPreview(null);
    move(false);
    setConfirm(false);
  };
  const inspect = (i: number) => {
    clear();
    jump(i);
    select(i);
  };
  const [inspection, setInspection] = props.inspection;
  createEffect(
    on(inspection, (i) => {
      if (i === null) return;
      inspect(i);
      setInspection(null);
    }),
  );
  const locate = (i: number) => {
    if (!moving() && !picking()) select(null);
    jump(i);
  };
  // Follow visits from the sidebar without snapping the camera during a pan.
  createEffect(
    on(
      createMemo(() => state().metro.center),
      (i) => {
        if (i !== cameraCenter) locate(i);
      },
      { defer: true },
    ),
  );
  const finish = (build: boolean) => {
    if (build) district.construct();
    else district.discard();
    setPlanning(false);
    clear();
  };
  const apply = (i: number, kind: Plan) => {
    if (editing()) {
      district.sketch(i, kind);
      setPlanning(true);
      select(null);
      return;
    }
    if (kind === "road") district.pave(i);
    else district.build(i, kind);
    clear();
  };
  const place = (i: number) => {
    if (view().owners.has(i)) {
      clear();
      select(i);
      return;
    }
    if (picking()) {
      if (district.logistics.line(selected()!)?.to === i || district.logistics.connect(selected()!, i)) pick(false);
      else setInvalid(true);
      return;
    }
    if (moving()) {
      const issue = district.move(selected()!, i);
      if (issue) {
        setMoveIssue(issue);
        return;
      }
      clear();
      select(i);
      return;
    }
    if (preview() && isOpen(i) && !state().plots[i]) {
      apply(i, preview()!);
      return;
    }
    if (blueprint().has(i)) {
      district.unplan(i);
      setPlanning(true);
      return;
    }
    clear();
    select(i);
  };
  const priceLabel = (kind: Plan) => {
    const price = planPrice(kind);
    return price ? formatMoney(price) : t("city.freeCost");
  };
  const choose = (kind: Plan) => {
    if (selected() !== null && isOpen(selected()!) && !plot()) {
      apply(selected()!, kind);
      return;
    }
    const previous = preview();
    clear();
    setPreview(previous === kind ? null : kind);
  };
  const constructionLabel = () => {
    const kind = preview();
    if (kind) return kind === "road" ? t("map.road") : t(`building.${kind}`);
    const i = selected();
    if (i !== null)
      return t("city.lot", {
        number: lotNumber(i),
        name: road() ? t("map.road") : t(`map.${district.land(i)}`),
      });
    return t(editing() ? "plan.title" : "city.build");
  };
  const constructionHelp = () => {
    const kind = preview();
    if (kind) return t(`plan.${kind}`) + " " + t(editing() ? "plan.tap" : "plan.pick");
    const i = selected();
    if (i !== null) {
      if (road()) return t(district.links().has(i) ? "plan.connected" : "plan.road");
      return t(`plan.land.${district.land(i)}`);
    }
    if (editing()) return t("plan.edit");
    return t(district.permits() ? "plan.local" : "plan.first");
  };
  const siteStatus = () => {
    const kind = preview();
    const i = selected();
    if (i !== null && !state().metro.open.includes(boroughOf(i)))
      return t("borough.locked", { name: t(`borough.${boroughOf(i)}`) });
    if (kind) {
      if (kind === "road") return;
      const { inputs, output, units } = plans[kind];
      if (!output) return;
      const cost = baseValue(inputs);
      const amount = formatMoney(units * basePrice[output] - cost);
      const value = t(cost ? "plan.net" : "plan.base", { amount });
      if (editing()) return value;
      const shift = district.logistics.openingShift(area());
      return value + " · " + t(`industry.${shift}`);
    }
    if (i === null || road()) return;
    const land = district.land(i);
    if (!district.isOpen(i)) return t(`plan.land.${land}`);
    const reserves = (["farm", "mill", "forge"] as const).map((kind) => {
      const field = landStock(
        state().network.sources,
        settings.seed(),
        i,
        land,
        kind,
        state().cycle,
        state().campaign.mode,
      );
      return t(`land.stock.${kind}`) + " " + field.stock + "/" + field.capacity;
    });
    return (
      <>
        {zoneLabel(i)} · <span style={{ display: "inline-block" }}>{reserves.join(" · ")}</span>
      </>
    );
  };
  const planPrice = (kind: Plan) => {
    if (kind === "road") return district.roadCost();
    const borough = selected() === null ? area() : boroughOf(selected()!);
    return district.cost(kind, borough);
  };
  const [group, setGroup] = createSignal<PlanGroup>("all");
  const unlocked = createMemo(() =>
    buildings.filter((kind) => trained(buildingSkills[kind]) && plans[kind].unlock <= district.permits()),
  );
  const grouped = () => unlocked().length + Number(trained(N.Roads)) > 6;
  const visiblePlans = createMemo(() => {
    if (!grouped() || group() === "all") return unlocked();
    return unlocked().filter((kind) => {
      const production = !!plans[kind].output || kind === "turbine" || kind === "substation";
      return production === (group() === "production");
    });
  });
  const next = createMemo(
    () =>
      buildings
        .filter((k) => trained(buildingSkills[k]) && plans[k].unlock > district.permits())
        .sort((a, b) => plans[a].unlock - plans[b].unlock)[0],
  );
  const remaining = createMemo(() => Math.ceil((cycleMs - (time.time() % cycleMs)) / 1000));
  return (
    <div class="map-body">
      <div class="map-frame">
        <Suspense>
          <CityMap
            network={view().network}
            owners={view().owners}
            focus={focus()}
            onCenter={onCenter}
            progress={(time.time() % cycleMs) / cycleMs}
            publicWorks={district.company().wins}
            seed={settings.seed()}
            roads={view().roads}
            blueprint={blueprint()}
            borough={area()}
            ordinances={state().metro.ordinances}
            cycle={state().cycle}
            mode={state().campaign.mode}
            residents={state().metro.population[area()] + residents(state().neighbors, area())}
            plots={view().plots}
            stages={{ riverside: state().stage, ...state().metro.levels }}
            open={state().metro.open}
            deliveries={state().deliveries}
            preview={preview()}
            paused={settings.isSimulationPaused()}
            isOpen={isOpen}
            status={(i) => {
              const peer = view().owners.get(i);
              if (peer) return sharedStatus(peer, i);
              const run = production(i);
              return run?.reason === "capped" ? "paused" : (run?.status ?? "running");
            }}
            onSelect={place}
            selected={selected()}
          />
        </Suspense>
        <HiringHall area={area()} inspect={inspect} />
        <Directory founders={view().founders} inspect={inspect} jump={locate} />
        <Show when={state().contracts.length}>
          <div class="map-clock">
            <Clock3 size={15} />
            {t("city.rate", { seconds: remaining() })}
          </div>
        </Show>
      </div>
      <div class="construction-bar">
        <Show
          when={!owner() && !firm()}
          fallback={
            <Show when={owner()} fallback={<FirmSite i={selected()!} close={clear} />}>
              {(peer) => (
                <PartnerSite
                  i={selected()!}
                  owner={peer()}
                  primary={partnerPrimary()}
                  inspect={inspect}
                  close={clear}
                />
              )}
            </Show>
          }
        >
          <Show
            when={plot()}
            fallback={
              <>
                <div class="line layout-line">
                  <strong>
                    <Hammer size={17} />
                    {constructionLabel()}
                    <Show when={district.builder()}> · {t("city.freeCost")}</Show>
                    <Hint label={constructionLabel()}>{constructionHelp()}</Hint>
                  </strong>
                  <Show when={grouped()}>
                    <div class="plan-groups" role="group" aria-label={t("plan.title")}>
                      <For each={planGroups}>
                        {(value) => (
                          <Button
                            size="sm"
                            active={group() === value}
                            aria-pressed={group() === value}
                            onClick={() => {
                              setGroup(value);
                              setPreview(null);
                            }}
                          >
                            {t(`plan.group.${value}`)}
                          </Button>
                        )}
                      </For>
                    </div>
                  </Show>
                  <div class="layout-options">
                    <Show
                      when={
                        trained(N.Roads) &&
                        trained(N.Quarrying) &&
                        !district.builder() &&
                        !editing() &&
                        selected() !== null &&
                        isOpen(selected()!) &&
                        !road()
                      }
                    >
                      <Button
                        size="sm"
                        disabled={resources().Stone < 1}
                        onClick={() => {
                          district.paveStone(selected()!);
                          clear();
                        }}
                      >
                        {t("plan.paveStone")}
                      </Button>
                    </Show>
                    <Show when={trained(N.Roads) && road()}>
                      <Button
                        size="sm"
                        onClick={() => {
                          district.pave(selected()!);
                          clear();
                        }}
                      >
                        {t("plan.lift")}
                      </Button>
                    </Show>
                    <Show
                      when={editing()}
                      fallback={
                        <>
                          <Show
                            when={!preview() && !trained(N.Housebuilding) && Object.keys(state().network.shops).length}
                          >
                            <Button
                              size="sm"
                              variant={housingGoal.met() ? "secondary" : "ghost"}
                              onClick={() =>
                                housingGoal.met()
                                  ? actor.progression.advanceFrontier(N.Housebuilding)
                                  : props.openSkill(N.Housebuilding)
                              }
                            >
                              {housingGoal.met()
                                ? t("ops.enroll", { title: t("progression.node.title.Housebuilding") })
                                : t("city.housingProgress", { progress: housingGoal.count() })}
                            </Button>
                          </Show>
                          <Show when={!preview() && selected() === null && next()}>
                            {(k) => (
                              <small>{t("city.next", { name: t(`building.${k()}`), count: plans[k()].unlock })}</small>
                            )}
                          </Show>
                          <Show when={trained(N.Blueprints)}>
                            <Button
                              size="sm"
                              onClick={() => {
                                clear();
                                setPlanning(true);
                              }}
                            >
                              <PencilRuler size={15} />
                              {t("plan.draw")}
                            </Button>
                          </Show>
                        </>
                      }
                    >
                      <Show when={draft().length}>
                        <Button
                          size="sm"
                          title={t("plan.undo")}
                          aria-label={t("plan.undo")}
                          onClick={() => {
                            district.unplan(draft().at(-1)!.i);
                            setPlanning(true);
                          }}
                        >
                          <Undo2 size={16} />
                        </Button>
                        <Show
                          when={conflict()}
                          fallback={
                            <Show when={planTrained()}>
                              <Button
                                variant={commitPrimary() ? "primary" : "secondary"}
                                attention={commitPrimary() ? "ready" : undefined}
                                size="sm"
                                disabled={!canCommit()}
                                onClick={() => finish(true)}
                              >
                                {t("plan.commit", { count: draft().length, price: formatMoney(district.pricePlan()) })}
                              </Button>
                            </Show>
                          }
                        >
                          {(site) => (
                            <Button size="sm" onClick={() => inspect(site().i)}>
                              <LocateFixed size={15} />
                              {t("sharedMap.blocked", { number: lotNumber(site().i) })}
                            </Button>
                          )}
                        </Show>
                      </Show>
                      <Button size="sm" variant="ghost" onClick={() => finish(false)}>
                        {t("plan.discard")}
                      </Button>
                    </Show>
                    <Show when={!editing() && (selected() !== null || preview())}>
                      <Button size="sm" variant="ghost" onClick={clear}>
                        <X size={15} />
                        {t("city.cancel")}
                      </Button>
                    </Show>
                  </div>
                </div>
                <div class="blueprints">
                  <For each={visiblePlans()}>
                    {(kind) => (
                      <Button
                        class="plan"
                        title={t(`plan.${kind}`)}
                        disabled={!editing() && resources().Money < planPrice(kind)}
                        active={preview() === kind}
                        onClick={() => choose(kind)}
                      >
                        <svg viewBox="-88 -116 176 164" aria-hidden="true">
                          <Workshop level={1} kind={kind} active={false} />
                        </svg>
                        <span>
                          {t(`building.${kind}`)}
                          <Show when={!district.builder()}>
                            <b>{priceLabel(kind)}</b>
                          </Show>
                        </span>
                      </Button>
                    )}
                  </For>
                  <Show when={trained(N.Roads) && (!grouped() || group() !== "production")}>
                    <Button
                      class="plan plan-road"
                      title={t("plan.road")}
                      active={preview() === "road"}
                      disabled={!editing() && resources().Money < district.roadCost()}
                      onClick={() => choose("road")}
                    >
                      <Route size={26} />
                      <span>
                        {t("map.road")}
                        <Show when={!district.builder()}>
                          <b>{priceLabel("road")}</b>
                        </Show>
                      </span>
                    </Button>
                  </Show>
                </div>
                <Show when={siteStatus()}>{(status) => <small aria-live="polite">{status()}</small>}</Show>
              </>
            }
          >
            {(p) => (
              <>
                <div class="line">
                  <strong>
                    {t(`building.${p().kind}`)} · {t("city.level", { level: p().level })}
                    <Hint label={t(`building.${p().kind}`)}>{t(`plan.${p().kind}`)}</Hint>
                  </strong>
                  <Button size="sm" variant="icon" aria-label={t("city.close")} onClick={clear}>
                    <X size={18} />
                  </Button>
                </div>
                <div class="stock">
                  <Show when={p().kind === "homes" && !p().paused}>
                    <HousingStatus area={boroughOf(selected()!)} />
                    <small>{t("industry.pool", { count: district.logistics.available(boroughOf(selected()!)) })}</small>
                  </Show>
                  <Show when={run()}>
                    {(r) => (
                      <>
                        <b class={r().status === "running" ? "met" : "text-warning"}>
                          {r().status === "waiting"
                            ? t("industry.stopped")
                            : r().status === "full" && r().reason === "capped"
                              ? t("industry.capped")
                              : t(`city.${r().status}`)}
                        </b>
                        <For each={goods.filter((g) => r().cargo[g])}>
                          {(g) => (
                            <span>
                              {t(`resource.${g}`)} {district.logistics.shop(selected()!).input[g] ?? 0}/{r().cargo[g]}
                            </span>
                          )}
                        </For>
                        <span>→ {t("city.recipe", { amount: r().amount, item: t(`resource.${r().output}`) })}</span>
                        <Show when={p().gear}>
                          {(gear) => (
                            <b class="met" data-gear={gear()}>
                              {t(`bench.${gear()}`)} · {t(`industry.gear.${gear()}`, { amount: r().gearBonus })}
                            </b>
                          )}
                        </Show>
                        <Show when={r().connected}>
                          <b class="met">+1 {t("city.connected")}</b>
                        </Show>
                        <Show when={r().regional}>
                          <b class="met">+1 {t("borough.local")}</b>
                        </Show>
                        <Show when={r().natural}>
                          <b class="met">+1 {t("plan.landBonus")}</b>
                        </Show>
                        <Show when={r().freight}>
                          <b class="met">+1 {t("map.road")}</b>
                        </Show>
                        <Show when={r().weather}>
                          <b class="met">+1 {t("weather.forecast")}</b>
                        </Show>
                        <Show when={r().power}>
                          <b class="met">+1 {t("zone.power")}</b>
                        </Show>
                        <Show when={r().gridBonus}>
                          <b class="met">
                            +{r().gridBonus} {t("building.substation")}
                          </b>
                        </Show>
                        <Show when={r().coldChain}>
                          <b class="met">+1 {t("building.vault")}</b>
                        </Show>
                      </>
                    )}
                  </Show>
                  <small classList={{ "text-warning": district.zone(selected()!).status === "conflict" }}>
                    {zoneLabel(selected()!)}
                  </small>
                </div>
                <Show when={run()}>
                  <WorkshopStaff i={selected()!} quiet={props.quiet} onPrimary={setStaffPrimary} />
                  <LandReserve i={selected()!} />
                </Show>
                <div class="actions">
                  <Show when={trained(N.Renovations) && p().level < 3 && run()}>
                    <Button
                      size="sm"
                      disabled={resources().Money < district.upgradeCost(p(), selected()!)}
                      onClick={() => district.manage(selected()!, "upgrade")}
                    >
                      <ArrowUp size={15} />
                      {t("city.upgrade", { price: formatMoney(district.upgradeCost(p(), selected()!)) })}
                    </Button>
                  </Show>
                  <Button size="sm" onClick={() => district.manage(selected()!, "pause")}>
                    {t(p().paused ? "city.resume" : "city.pause")}
                  </Button>
                  <Show when={trained(N.Roads)}>
                    <Button
                      size="sm"
                      active={moving()}
                      onClick={() => {
                        pick(false);
                        move(!moving());
                      }}
                    >
                      <Move size={14} />
                      {t("city.move")}
                    </Button>
                  </Show>
                  <Button
                    size="sm"
                    variant={confirm() ? "danger" : "ghost"}
                    onClick={() => {
                      if (!confirm()) return setConfirm(true);
                      district.manage(selected()!, "remove");
                      clear();
                    }}
                  >
                    {confirm()
                      ? t("city.confirm")
                      : t("city.remove", {
                          price: formatMoney(
                            Math.min(
                              Math.floor(p().paid * 0.65),
                              Math.floor(actor.inventory.circulation.balance("industry")),
                            ),
                          ),
                        })}
                  </Button>
                </div>
                <Show when={moving()}>
                  <small aria-live="polite" classList={{ "text-warning": !!moveIssue() }}>
                    {moveHint()}
                  </small>
                </Show>
              </>
            )}
          </Show>
        </Show>
        <Show
          when={
            trained(N.Rail) &&
            !owner() &&
            (firm() || (run() && (district.permits() > 0 || state().network.lines.length)))
          }
        >
          <SupplyLine i={selected()!} picking={picking()} invalid={invalid()} pick={pick} place={place} />
        </Show>
      </div>
    </div>
  );
}
