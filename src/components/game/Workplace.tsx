import { ArrowRight, TrainFront, Truck, UsersRound, X } from "lucide-solid";
import { For, Show, createEffect, createMemo, createSignal, onCleanup } from "solid-js";
import { expressCost, wageBands } from "../../economy/logistics";
import { goods, plans, shopGear, stockCaps } from "../../economy/district";
import { lotNumber as lot } from "./location";
import { boroughOf, type Borough } from "../../economy/metropolis";
import { neighborsByBorough } from "../../economy/neighbors";
import { t } from "../../i18n/game";
import { online } from "../../partners/online";
import { ProgressionNode as N } from "../../progression/data";
import { actor, district } from "../../routes/game/state";
import { Button } from "../../ui-kit/Button";
import { Hint } from "../../ui-kit/Hint";
import { Field } from "../../ui-kit/Field";
import { Select } from "../../ui-kit/Select";
import { formatMoney } from "./format";
import "./workplace.css";

const trained = actor.progression.isComplete;
const { logistics: ops, state } = district;
const network = () => state().network;
const label = (i: number) => {
  const neighbor = ops.site(i);
  return neighbor ? t(`neighbor.${neighbor.firm}.firm`) : t(`building.${state().plots[i]!.kind}`);
};
const transit = (from: number, to: number) => {
  const { rail, cycles } = ops.transit(from, to);
  if (rail) return t("industry.railTime", { cycles });
  return cycles === 1 ? t("industry.cartOne") : t("industry.cartTime", { cycles });
};
const destination = (i: number) => t("industry.send", { name: label(i), number: lot(i) });

export function zoneLabel(i: number) {
  const zone = district.zone(i);
  const label = [t(`map.key.${zone.status}`), t("zone.value", { value: zone.value })];
  if (!state().plots[i] || state().plots[i].kind === "homes")
    label.push(t("zone.livability", { points: zone.livability }));
  if (zone.buffered) label.push(t("zone.buffer"));
  return label.join(" · ");
}

export function HiringHall(props: { area: Borough; inspect: (i: number) => void }) {
  const vacancies = createMemo(() =>
    Object.entries(network().shops)
      .filter(
        ([i, s]) =>
          boroughOf(+i) === props.area && s.shift === "vacant" && !s.partner?.hire && !state().plots[+i]?.paused,
      )
      .map(([i]) => +i),
  );
  return (
    <Show when={vacancies().length || network().recruiting}>
      <div class="hiring-hall">
        <Show when={vacancies().length}>
          <Button size="sm" variant="ghost" title={t("industry.help")} onClick={() => props.inspect(vacancies()[0])}>
            <UsersRound size={16} />
            {vacancies().length === 1 && !trained(N.Staffing)
              ? label(vacancies()[0]) + " · " + t("industry.vacant")
              : t("industry.needs", { count: vacancies().length })}
          </Button>
        </Show>
        <Show when={trained(N.Staffing)}>
          <Button size="sm" onClick={ops.recruit}>
            {t(network().recruiting ? "industry.manual" : "industry.recruit")}
          </Button>
        </Show>
      </div>
    </Show>
  );
}

export function SupplyLine(props: {
  i: number;
  picking: boolean;
  invalid: boolean;
  pick: (p: boolean) => void;
  place: (i: number) => void;
}) {
  const origin = () => props.i;
  const firm = () => ops.site(origin());
  const output = () =>
    firm() ? neighborsByBorough[firm()!.firm].output : plans[state().plots[origin()]!.kind].output!;
  const route = () => ops.line(origin());
  const belt = () => district.fabrication.lot("belt").units > 0;
  const targets = createMemo(() => ops.targets(origin()));
  return (
    <div class="supply-line">
      <Show
        when={!props.picking}
        fallback={
          <>
            <Button size="sm" onClick={() => props.pick(false)}>
              <X size={14} />
              {t("city.cancel")}
            </Button>
            <Show
              when={targets().length}
              fallback={
                <small>
                  {t(ops.railway() ? "industry.railWait" : "industry.wait", { item: t(`resource.${output()}`) })}
                </small>
              }
            >
              <small aria-live="polite">
                {t(props.invalid ? "industry.invalid" : ops.railway() ? "industry.railRoute" : "industry.route")}
              </small>
              <div class="route-targets">
                <For each={targets()}>
                  {(to) => (
                    <Button size="sm" onClick={() => props.place(to)}>
                      {destination(to)} · {t(`borough.${boroughOf(to)}`)} · {transit(origin(), to)}
                    </Button>
                  )}
                </For>
              </div>
            </Show>
          </>
        }
      >
        <Show
          when={route()}
          fallback={
            <Show when={!firm() && !ops.shop(origin())?.partner?.outbound}>
              <small>
                <Truck size={15} />
                {t("industry.storage")}
              </small>
            </Show>
          }
        >
          {(l) => (
            <>
              <b>
                <ArrowRight size={15} />
                {destination(l().to)}
              </b>
              <small>
                {t(`borough.${boroughOf(l().to)}`)} · {transit(origin(), l().to)}
              </small>
              <Show when={trained(N.Automation)}>
                <Show when={!l().express} fallback={<strong class="met">{t("industry.express")}</strong>}>
                  <Button
                    size="sm"
                    disabled={!belt() && actor.inventory.resources().Money < expressCost}
                    onClick={() => ops.upgradeLine(origin())}
                  >
                    {t("industry.upgradeLine", { cost: belt() ? t("industry.oneBelt") : formatMoney(expressCost) })}
                  </Button>
                </Show>
              </Show>
              <Button variant="ghost" size="sm" onClick={() => ops.connect(origin(), null)}>
                {t("industry.unlink")}
              </Button>
            </>
          )}
        </Show>
        <Show
          when={!ops.shop(origin())?.partner?.outbound}
          fallback={
            <b>
              <Truck size={15} />
              {t("deals.reserved")}
            </b>
          }
        >
          <Button size="sm" onClick={() => props.pick(true)}>
            {t(firm() ? "industry.sign" : "industry.link")}
          </Button>
          <Hint label={t(firm() ? "industry.sign" : "industry.link")}>
            <p>{t("industry.store")}</p>
            <p>{t(ops.railway() ? "industry.railRoute" : "industry.route")}</p>
            <Show when={trained(N.Automation)}>
              <p>{t("industry.expressHint")}</p>
            </Show>
          </Hint>
        </Show>
      </Show>
    </div>
  );
}

export function FirmSite(props: { i: number; close: () => void }) {
  const id = () => ops.site(props.i)!.firm;
  const firm = () => state().neighbors.firms[id()];
  const plan = () => neighborsByBorough[id()];
  return (
    <>
      <div class="line">
        <strong>
          {label(props.i)} · {t("industry.lot", { number: lot(props.i) })}
          <Show when={trained(N.Rail)}>
            <Hint label={label(props.i)}>{t("industry.sales")}</Hint>
          </Show>
        </strong>
        <Button size="sm" variant="icon" aria-label={t("city.close")} onClick={props.close}>
          <X size={18} />
        </Button>
      </div>
      <div class="workplace-meta">
        <b>{t("industry.ready", { amount: firm().stock, item: t(`resource.${plan().output}`) })}</b>
        <span>
          {t("industry.terms", {
            input: t(`resource.${plan().input}`),
            output: t(`resource.${plan().output}`),
            bid: formatMoney(ops.price(id(), false)),
            ask: formatMoney(ops.price(id(), true)),
          })}
        </span>
      </div>
    </>
  );
}

export function LandReserve(props: { i: number }) {
  return (
    <Show when={ops.source(props.i)}>
      {(field) => (
        <div class="workplace-meta land-reserve">
          <strong classList={{ "text-warning": field().stock * 4 < field().capacity }}>
            {t(`land.stock.${field().kind}`)} {field().stock}/{field().capacity}
            <progress aria-label={t(`land.stock.${field().kind}`)} max={field().capacity} value={field().stock} />
          </strong>
          <small>
            {t("land.growth", { amount: field().renewal * (field().tended ? 2 : 1), period: field().interval })} ·{" "}
            {t("land.next", { count: field().next })}
          </small>
          <Show
            when={field().tended}
            fallback={
              <Show when={trained(N.Automation) && field().stock < field().capacity}>
                <Button size="sm" disabled={!ops.tending(field().kind).available} onClick={() => ops.tend(props.i)}>
                  {t(`land.tend.${field().kind}`)}
                </Button>
                <Hint label={t(`land.stock.${field().kind}`)}>{t("land.help")}</Hint>
              </Show>
            }
          >
            <strong class="met">{t("land.active", { count: field().tended })}</strong>
          </Show>
        </div>
      )}
    </Show>
  );
}

export function WorkshopStaff(props: { i: number; quiet: boolean; onPrimary: (active: boolean) => void }) {
  const shop = () => ops.shop(props.i);
  const reason = () => district.production(props.i)!.reason;
  const plot = () => state().plots[props.i];
  const wear = () => plot().wear;
  const routed = () => !!ops.line(props.i) || !!shop().partner?.outbound;
  const availableGear = createMemo(() =>
    shopGear.filter((item) => item !== plot().gear && district.fabrication.lot(item).units > 0),
  );
  const tool = () => actor.inventory.resources().Tools >= 1;
  const available = () => ops.available(boroughOf(props.i));
  const idle = () => shop().shift === "vacant";
  const strike = () => trained(N.Labor) && actor.inventory.circulation.strike() === props.i;
  const canSettle = () => strike() && actor.inventory.resources().Money >= district.residents.settlement();
  const broken = () => plot().level > 1 && wear() >= 100;
  const canMaintain = () => broken() && (tool() || actor.inventory.resources().Money >= 8);
  const localCrew = () => !shop().partner?.hire && shop().shift !== "owner" && shop().shift !== "machine";
  const learnHire = () => actor.progression.getStatus(N.LocalHiring) === "available";
  const settlePrimary = () => !props.quiet && canSettle();
  const maintenancePrimary = () => !props.quiet && !canSettle() && canMaintain();
  const hiringPrimary = () => !props.quiet && !canSettle() && !canMaintain() && localCrew() && !plot().paused;
  const learnHirePrimary = () => hiringPrimary() && learnHire();
  const hirePrimary = () => hiringPrimary() && trained(N.LocalHiring) && idle() && available() > 0;
  createEffect(() => props.onPrimary(settlePrimary() || maintenancePrimary() || learnHirePrimary() || hirePrimary()));
  onCleanup(() => props.onPrimary(false));
  const floor = () => state().council.code.wages;
  const offers = createMemo(() =>
    wageBands
      .filter((b) => b >= floor())
      .map((value) => ({
        value: String(value),
        label: t(`land.offer.${value}`, { amount: formatMoney(ops.wage(value)) }),
      })),
  );
  const inbound = () =>
    network()
      .trips.filter((t) => t.destination === props.i && t.good)
      .reduce((a, t) => a + t.units, 0) +
    online
      .contracts()
      .loads.reduce((n, l) => n + (l.buyer === online.seat() && l.at === props.i ? l.trip.units : 0), 0);
  return (
    <div class="workplace-meta">
      <strong>
        <UsersRound size={16} /> {t(`industry.${shop().shift}`)}
      </strong>
      <Show when={localCrew()}>
        <Show when={learnHire()}>
          <Button
            size="sm"
            variant={learnHirePrimary() ? "primary" : "secondary"}
            onClick={() => actor.progression.advanceFrontier(N.LocalHiring)}
          >
            {t("ops.enroll", { title: t("progression.node.title.LocalHiring") })}
          </Button>
        </Show>
        <Show when={trained(N.LocalHiring)}>
          <Button
            size="sm"
            variant={hirePrimary() ? "primary" : "ghost"}
            attention={hirePrimary() ? "ready" : undefined}
            disabled={idle() && !available()}
            onClick={() => ops.employ(props.i)}
          >
            {idle() ? t("industry.hire", { amount: formatMoney(ops.wage(shop().wageBand)) }) : t("industry.release")}
          </Button>
        </Show>
        <Show when={!idle() && trained(N.Staffing)}>
          <Select
            aria-label={t("land.pay")}
            value={String(Math.max(shop().wageBand, floor()))}
            options={offers()}
            onChange={(e) => ops.setWage(props.i, Number(e.currentTarget.value) as (typeof wageBands)[number])}
          />
          <small>{t(shop().wageBand > floor() || floor() === 2 ? "land.protected" : "land.minimum")}</small>
        </Show>
        <Show when={idle()}>
          <small>{t("industry.pool", { count: available() })}</small>
          <Show when={!available()}>
            <small class="text-warning">{t("industry.moreWorkers")}</small>
          </Show>
        </Show>
      </Show>
      <Show when={shop().batches}>
        <small>
          {shop().batches === 1 ? t("industry.oneBatch") : t("industry.batches", { count: shop().batches })}
        </small>
      </Show>
      <Show when={reason() === "full"}>
        <small class="text-warning">
          {t("industry.makeRoom", { item: t(`resource.${plans[plot().kind].output!}`) })}
        </small>
      </Show>
      <Show when={trained(N.Warehousing)}>
        <Field label={t("industry.cap")}>
          <Select
            disabled={routed()}
            value={String(plot().cap ?? "")}
            options={[
              { value: "", label: t("industry.unlimited") },
              ...stockCaps.map((n) => ({ value: String(n), label: t("industry.stopAt", { count: n }) })),
            ]}
            onChange={(e) =>
              district.setCap(props.i, stockCaps.find((n) => String(n) === e.currentTarget.value) ?? null)
            }
          />
        </Field>
        <Show when={routed()}>
          <small>{t("industry.capRouted")}</small>
        </Show>
      </Show>
      <Show when={trained(N.Tooling)}>
        <Show when={plot().gear}>
          <Button size="sm" onClick={() => district.equip(props.i, null)}>
            {t("industry.unsocket")}
          </Button>
        </Show>
        <For each={availableGear()}>
          {(item) => (
            <Button size="sm" onClick={() => district.equip(props.i, item)}>
              {t("industry.socket", { item: t(`bench.${item}`), count: district.fabrication.lot(item).units })}
            </Button>
          )}
        </For>
      </Show>
      <Show when={plot().level > 1}>
        <small classList={{ "text-warning": wear() >= 70 }}>
          {t("industry.wear", { wear: wear() })}
          <Show when={wear() >= 70}> · {t(wear() >= 100 ? "industry.maintenance" : "industry.worn")}</Show>
        </small>
        <Button
          size="sm"
          variant={maintenancePrimary() ? "primary" : "secondary"}
          attention={maintenancePrimary() ? "urgent" : undefined}
          disabled={!wear() || (!tool() && actor.inventory.resources().Money < 8)}
          onClick={() => district.maintain(props.i)}
        >
          {t(tool() ? "industry.maintainTool" : "industry.maintainCash")}
        </Button>
      </Show>
      <Show when={shop().until > state().cycle}>
        <small>
          {shop().until - state().cycle === 1
            ? t("industry.oneCycle")
            : t("industry.clock", { count: shop().until - state().cycle })}
        </small>
      </Show>
      <Show when={shop().partner?.hire}>
        <b>{idle() ? t("deals.listed") : t("deals.liveCrew", { amount: formatMoney(ops.rate(props.i)) })}</b>
      </Show>
      <Show when={Object.keys(shop().partner?.imports ?? {}).length}>
        <small>{t("deals.reserved")}</small>
      </Show>
      <Show when={trained(N.Neighbors) && online.seat() && (idle() || shop().partner)}>
        <Button size="sm" onClick={() => window.dispatchEvent(new Event("open-neighbors"))}>
          {t("deals.title")}
        </Button>
      </Show>
      <Show when={strike()}>
        <Button
          size="sm"
          variant={settlePrimary() ? "primary" : "secondary"}
          attention={settlePrimary() ? "urgent" : undefined}
          disabled={!canSettle()}
          onClick={district.residents.settleStrike}
        >
          {t("people.settle", { cost: district.residents.settlement() })}
        </Button>
      </Show>
      <Show when={trained(N.Automation) && shop().shift !== "machine" && ops.canAutomate(props.i)}>
        <Button
          size="sm"
          disabled={actor.inventory.resources().Engines < 2 || actor.inventory.resources().Money < 150}
          onClick={() => ops.automate(props.i)}
        >
          {t("industry.auto")}
        </Button>
      </Show>
      <Show when={["wages", "inputs", "blocked", "regrowing", "depleted", "strike"].includes(reason())}>
        <small class="text-warning">{t(`industry.${reason()}`)}</small>
      </Show>
      <For each={goods}>
        {(g) => (
          <Show when={shop().input[g]}>
            <small>{t("industry.onhand", { amount: shop().input[g]!, item: t(`resource.${g}`) })}</small>
          </Show>
        )}
      </For>
      <Show when={inbound()}>
        <small>{t("industry.arriving", { amount: inbound() })}</small>
      </Show>
      <Show when={shop().output}>
        <small>{t("industry.stock", { amount: shop().output })}</small>
      </Show>
    </div>
  );
}

export function DispatchOffice(props: { inspect: (i: number) => void }) {
  const indices = createMemo(() => Object.keys(network().shops).map(Number));
  const open = (i: number) => {
    district.center(i);
    props.inspect(i);
  };
  const endpoints = createMemo(() => [...indices(), ...network().sites.map((s) => s.i)]);
  const trains = createMemo(() => network().trips.filter((t) => t.kind === "rail"));
  const freight = createMemo(() => network().trips.filter((t) => t.good !== null));
  const options = ["all", "attention", "routes"] as const;
  type Filter = (typeof options)[number];
  const [filter, setFilter] = createSignal<Filter>("all");
  const groups = createMemo(() => {
    const linked = new Set(network().lines.flatMap(({ from, to }) => [from, to]));
    const attention = indices().filter((i) => {
      const run = district.production(i);
      if (!run || run.status === "paused" || run.reason === "capped") return false;
      if (run.reason === "inputs")
        return goods.some((g) => {
          const needed = (run.cargo[g] ?? 0) - (ops.shop(i).input[g] ?? 0);
          return (
            needed > 0 &&
            freight().reduce((n, t) => (t.destination === i && t.good === g ? n + t.units : n), 0) < needed
          );
        });
      return (
        run.status === "full" ||
        ["wages", "vacant", "strike", "regrowing", "depleted", "maintenance"].includes(run.reason)
      );
    });
    return { all: endpoints(), attention, routes: endpoints().filter((i) => linked.has(i)) };
  });
  const selected = () => groups()[filter()];
  return (
    <div class="dispatch-office">
      <div class="article-title">
        <h2>
          <Truck size={20} />
          {t("industry.all")}
          <Show when={trained(N.Staffing) || trained(N.Rail) || trained(N.Warehousing)}>
            <Hint label={t("industry.all")}>
              <Show when={trained(N.Staffing)}>
                <p>{t("industry.help")}</p>
              </Show>
              <Show when={trained(N.Rail)}>
                <p>{t("industry.store")}</p>
              </Show>
              <Show when={trained(N.Warehousing)}>
                <p>{t("industry.capRouted")}</p>
              </Show>
              <Show when={trained(N.Automation) && !district.fabrication.canAutomate()}>
                <p>{t("industry.automation")}</p>
              </Show>
            </Hint>
          </Show>
        </h2>
        <Show when={trained(N.Staffing)}>
          <Button size="sm" onClick={ops.recruit}>
            {t(network().recruiting ? "industry.manual" : "industry.recruit")}
          </Button>
        </Show>
      </div>
      <div class="dispatch-totals">
        <span>{t("industry.schedule", { count: indices().length, pay: formatMoney(network().wages) })}</span>
        <span>{t("industry.fleet", { orders: network().trips.length, units: network().hauled })}</span>
        <Show when={trains().length}>
          <span>
            <TrainFront size={15} />{" "}
            {t("industry.railNow", { units: trains().reduce((s, t) => s + t.units, 0), count: trains().length })}
          </span>
        </Show>
      </div>
      <div class="dispatch-stock">
        <For each={goods}>
          {(g) => {
            const local = () =>
              indices().reduce(
                (total, i) =>
                  total + (ops.shop(i).input[g] ?? 0) + (district.production(i)?.output === g ? ops.shop(i).output : 0),
                0,
              );
            const travel = () =>
              freight()
                .filter((t) => t.good === g)
                .reduce((total, t) => total + t.units, 0);
            return (
              <Show when={district.unlocked(g) || local() || travel()}>
                <article>
                  <b>{t(`resource.${g}`)}</b>
                  <strong>
                    {Math.floor(actor.inventory.resources()[g])} / {district.capacity()}
                  </strong>
                  <small>{t("industry.buffers", { local: local(), units: travel() })}</small>
                </article>
              </Show>
            );
          }}
        </For>
      </div>
      <div class="dispatch-filter">
        <Field label={t("industry.filter")}>
          <Select
            value={filter()}
            options={options
              .filter((value) => value !== "routes" || trained(N.Rail))
              .map((value) => ({
                value,
                label: t(`industry.filter.${value}`, { count: groups()[value].length }),
              }))}
            onChange={(event) => setFilter(event.currentTarget.value as Filter)}
          />
        </Field>
      </div>
      <Show when={!selected().length}>
        <small>{t(filter() === "attention" ? "industry.clear" : "industry.emptyRoutes")}</small>
      </Show>
      <For each={state().metro.open}>
        {(area) => {
          const sites = createMemo(() => selected().filter((i) => boroughOf(i) === area));
          return (
            <Show when={sites().length}>
              <h3>
                {t(`borough.${area}`)} <small>{t("industry.pool", { count: ops.available(area) })}</small>
              </h3>
              <div class="dispatch-ledger">
                <For each={sites()}>
                  {(i) => {
                    const run = () => district.production(i);
                    const stop = () => state().plots[i]?.paused;
                    const source = () => ops.site(i);
                    const route = () => ops.line(i);
                    const inbound = () =>
                      freight()
                        .filter((t) => t.destination === i)
                        .reduce((a, t) => a + t.units, 0);
                    return (
                      <article>
                        <div>
                          <b>{label(i)}</b>
                          <small>
                            {t("industry.lot", { number: lot(i) })} ·{" "}
                            {source() ? t("industry.independent") : t(`industry.${ops.shop(i).shift}`)}
                          </small>
                        </div>
                        <div>
                          <Show
                            when={run()}
                            fallback={
                              <span>
                                {t(`neighbor.action.${state().neighbors.firms[area].action}`, {
                                  amount: state().neighbors.firms[area].quantity,
                                  input: t(`resource.${neighborsByBorough[area].input}`),
                                  output: t(`resource.${neighborsByBorough[area].output}`),
                                })}
                              </span>
                            }
                          >
                            {(r) => (
                              <span
                                classList={{
                                  met: r().status === "running",
                                  "text-warning": r().status !== "running" && r().reason !== "capped",
                                }}
                              >
                                {stop() ? t("city.paused") : t(`industry.${r().reason}`)}
                              </span>
                            )}
                          </Show>
                          <Show when={ops.source(i)}>
                            {(field) => (
                              <small>
                                {t(`land.stock.${field().kind}`)} {field().stock}/{field().capacity} ·{" "}
                                {t("land.next", { count: field().next })}
                              </small>
                            )}
                          </Show>
                          <Show when={!source() && ops.rate(i)}>
                            <small>
                              {t("land.pay")} · {formatMoney(ops.rate(i))}
                            </small>
                          </Show>
                          <Show when={inbound()}>
                            <small>{t("industry.arriving", { amount: inbound() })}</small>
                          </Show>
                        </div>
                        <div>
                          <Show
                            when={route()}
                            fallback={
                              <small>
                                {t(
                                  source()
                                    ? "industry.market"
                                    : ops.shop(i)?.partner?.outbound
                                      ? "deals.reserved"
                                      : "industry.storage",
                                )}
                              </small>
                            }
                          >
                            {(l) => <small>{destination(l().to)}</small>}
                          </Show>
                        </div>
                        <Button size="sm" onClick={() => open(i)}>
                          {t("industry.find")}
                        </Button>
                      </article>
                    );
                  }}
                </For>
              </div>
            </Show>
          );
        }}
      </For>
    </div>
  );
}
