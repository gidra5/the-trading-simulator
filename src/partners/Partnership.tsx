import { wageBands } from "../economy/logistics";
import { batch, createRenderEffect, createSignal, For, Match, onCleanup, onMount, Show, Switch } from "solid-js";
import {
  ArrowLeft,
  Check,
  Factory,
  Flag,
  Landmark,
  MapPin,
  Move,
  Route,
  Truck,
  UsersRound,
  Wallet,
  X,
} from "lucide-solid";
import { buildings, cycleMs, goods, plans, stages, charters, type Plan, type Cargo } from "../economy/district";
import { roles, wages, progressBid, projects } from "../economy/company";
import { boroughOf, boroughs, canAnnex, concessions, levelOf, offsetOf } from "../economy/metropolis";
import { techs, research } from "../economy/knowledge";
import { worldId, worldPosition } from "../economy/world";
import { residents } from "../economy/neighbors";
import { formatMoney as money } from "../components/game/format";
import { lotNumber } from "../components/game/location";
import { Feedback } from "../components/game/Feedback";
import { Button } from "../ui-kit/Button";
import { TextInput } from "../ui-kit/TextInput";
import { Field } from "../ui-kit/Field";
import { Select } from "../ui-kit/Select";
import { Radio } from "../ui-kit/Radio";
import { CityMap } from "../ui-kit/CityMap";
import { Workshop } from "../ui-kit/Workshop";
import { t } from "../i18n/game";
import type { connectCity } from "./session";
import { createOffice, jobs, signals, maxRoads, maxSites, type Action } from "./simulation";

const tabs = ["orders", "market", "works", "team"] as const;
const label = (p: Plan) => (p === "road" ? t("map.road") : t(`building.${p}`));
const key = (i: number) => t("industry.lot", { number: lotNumber(i) });
const emptyPlan = new Map<number, Plan>();
const amount = (n: number) => (n ? money(n) : t("city.freeCost"));

export function Partnership(props: { session: ReturnType<typeof connectCity> }) {
  const session = props.session,
    room = () => session.room()!,
    city = () => session.city()!;
  const { d, inv } = createOffice(city().seed);
  const s = d.state,
    r = inv.resources,
    net = d.logistics;
  const me = () => room().seat;
  const host = () => me() === "red";
  const turn = () => city().team[me()].lastShift === s().cycle;
  const [tab, open] = createSignal<(typeof tabs)[number]>("orders");
  const [focus, pan] = createSignal({ i: 276 });
  const [center, centered] = createSignal(276);
  const [selected, select] = createSignal<number | null>(null);
  const [tool, choose] = createSignal<Plan | null>(null);
  const [mode, setMode] = createSignal<"connect" | "move" | null>(null);
  const [confirmed, confirmRemove] = createSignal(false);
  const [copied, mark] = createSignal(false);
  const [where, locate] = createSignal(false);
  const [count, quantity] = createSignal(5);
  const [progress, setProgress] = createSignal(0);
  const [reply, announce] = createSignal("");
  const [signal, signaling] = createSignal(false);
  let start = 0;
  let timeout = 0;
  createRenderEffect(() => {
    const c = session.city();
    if (c)
      batch(() => {
        d.restore(c.district);
        inv.restore({ resources: c.stock, circulation: c.circulation });
      });
  });
  createRenderEffect(() => {
    const info = session.room();
    if (info) {
      start = performance.now();
      setProgress(info.elapsed / cycleMs);
    }
  });
  const clear = () => {
    select(null);
    choose(null);
    setMode(null);
    confirmRemove(false);
    signaling(false);
  };
  const jump = (i: number) => {
    clear();
    pan({ i });
    select(i);
    locate(false);
  };
  const position = () => worldPosition(center());
  const area = () => boroughOf(center());
  const clock = () => city().speed;
  const preview = () => tool() ?? (mode() === "move" ? (s().plots[selected()!]?.kind ?? null) : null);
  onMount(() => {
    const tick = setInterval(() => {
      if (clock()) setProgress(Math.min(1, (room().elapsed + (performance.now() - start) * clock()) / cycleMs));
    }, 100);
    const esc = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !document.querySelector("dialog[open]")) {
        clear();
        locate(false);
      }
    };
    window.addEventListener("keydown", esc);
    onCleanup(() => {
      clearInterval(tick);
      clearTimeout(timeout);
      window.removeEventListener("keydown", esc);
    });
  });
  const act = async (a: Action) => {
    if (!(await session.act(a))) return false;
    announce(t(`partners.action.${a.kind}`));
    clearTimeout(timeout);
    timeout = window.setTimeout(() => announce(""), 2200);
    return true;
  };
  const place = async (i: number) => {
    if (session.busy()) return;
    const at = selected(),
      plan = tool();
    if (mode() && at !== null) {
      if (await act({ kind: mode()!, at, to: i })) {
        clear();
        select(i);
      }
    } else if (plan) {
      if (await act({ kind: "build", plan, at: i })) {
        if (plan !== "road") {
          clear();
          select(i);
        }
      }
    } else {
      clear();
      select(at === i ? null : i);
    }
  };
  const stock = (cargo: Cargo) => (
    <div class="union-cargo">
      <For each={goods}>
        {(g) => (
          <Show when={cargo[g]}>
            <small classList={{ met: r()[g] >= cargo[g]! }}>
              {t(`resource.${g}`)} {r()[g]}/{cargo[g]}
            </small>
          </Show>
        )}
      </For>
    </div>
  );
  const next = () =>
    buildings.filter((k) => plans[k].unlock > d.permits()).sort((a, b) => plans[a].unlock - plans[b].unlock)[0];
  const canBuild = (p: Plan) =>
    p === "road"
      ? s().roads.length < maxRoads && r().Money >= d.roadCost()
      : Object.keys(s().plots).length < maxSites && r().Money >= d.cost(p);
  const available = () => [...buildings.filter((k) => plans[k].unlock <= d.permits()), "road" as const];
  const active = () =>
    selected() === null
      ? null
      : s().plots[selected()!] || net.site(selected()!) || s().roads.includes(selected()!)
        ? selected()
        : null;
  const title = () => s().plots[selected()!]?.kind ?? net.site(selected()!)?.kind ?? "road";
  const blueprint = (p: Plan) => {
    const at = selected();
    if (at !== null && d.isOpen(at) && !s().plots[at]) {
      choose(p);
      void place(at);
      return;
    }
    clear();
    choose(p);
  };
  const picture = (p: Plan) =>
    p === "road" ? (
      <Route size={32} />
    ) : (
      <svg viewBox="-110 -130 220 205" width="48" height="46" aria-hidden="true">
        <Workshop kind={p} level={1} active={false} />
      </svg>
    );
  const controls = () => {
    const at = () => active()!;
    const shop = () => net.shop(at()),
      plot = () => s().plots[at()],
      run = () => d.production(at());
    return (
      <>
        <div class="line">
          <strong>
            {label(title())} · {key(at())}
          </strong>
          <Show when={net.site(at())}>{(site) => <b>{t(`neighbor.${site().firm}.firm`)}</b>}</Show>
          <Show when={shop()}>
            {(worker) => (
              <span>
                {t(`industry.${worker().shift}`)} · {t(`industry.${run()!.reason}`)}
              </span>
            )}
          </Show>
          <Show when={run()}>
            {(recipe) => (
              <b>
                +{recipe().amount} {t(`resource.${recipe().output}`)}
              </b>
            )}
          </Show>
          <Button variant="icon" aria-label={t("city.cancel")} onClick={clear}>
            <X size={17} />
          </Button>
        </div>
        <div class="union-actions">
          <Show when={shop() && shop().shift !== "owner" && shop().shift !== "machine"}>
            <Button
              size="sm"
              onClick={() => act({ kind: "employ", at: at() })}
              disabled={shop().shift === "vacant" && !net.available(boroughOf(at()))}
            >
              {shop().shift === "vacant"
                ? t("industry.hire", { amount: money(d.council.wageFactor()) })
                : t("industry.release")}
            </Button>
          </Show>
          <Show when={shop() && !["owner", "vacant", "machine"].includes(shop().shift)}>
            <For each={wageBands}>
              {(band) => (
                <Button
                  size="sm"
                  disabled={shop().wageBand === band}
                  onClick={() => act({ kind: "pay", at: at(), band })}
                >
                  {t(`land.offer.${band}`, { amount: money(net.wage(band)) })}
                </Button>
              )}
            </For>
          </Show>
          <Show when={net.source(at())}>
            {(field) => (
              <>
                <span>
                  {t(`land.stock.${field().kind}`)} {field().stock}/{field().capacity}
                </span>
                <Button
                  size="sm"
                  disabled={
                    !!field().tended || field().stock === field().capacity || r().Food < 2 || r().Commodities < 1
                  }
                  onClick={() => act({ kind: "tend", at: at() })}
                >
                  {t("land.tend")}
                </Button>
              </>
            )}
          </Show>
          <Show when={shop() || net.site(at())}>
            <Button size="sm" onClick={() => setMode("connect")}>
              <Route size={15} />
              {t("industry.link")}
            </Button>
            <Show when={net.line(at())}>
              {(line) => (
                <>
                  <Button size="sm" variant="ghost" onClick={() => jump(line().to)}>
                    → {key(line().to)}
                  </Button>
                  <Button size="sm" onClick={() => act({ kind: "connect", at: at(), to: null })}>
                    {t("industry.unlink")}
                  </Button>
                </>
              )}
            </Show>
          </Show>
          <Show when={plot()}>
            {(p) => (
              <>
                <Show when={shop() && p().level < 3}>
                  <Button
                    size="sm"
                    disabled={r().Money < d.upgradeCost(p())}
                    onClick={() => act({ kind: "upgrade", at: at() })}
                  >
                    {t("city.upgrade", { price: money(d.upgradeCost(p())) })}
                  </Button>
                </Show>
                <Show when={shop() && shop().shift !== "machine" && net.canAutomate()}>
                  <Button
                    size="sm"
                    disabled={r().Engines < 2 || r().Money < 150}
                    onClick={() => act({ kind: "automate", at: at() })}
                  >
                    {t("industry.auto")}
                  </Button>
                </Show>
                <Button size="sm" onClick={() => act({ kind: "pause", at: at() })}>
                  {t(p().paused ? "city.resume" : "city.pause")}
                </Button>
                <Button size="sm" onClick={() => setMode("move")}>
                  <Move size={14} />
                  {t("city.move")}
                </Button>
              </>
            )}
          </Show>
          <Show when={!net.site(at())}>
            <Button
              size="sm"
              variant={confirmed() ? "danger" : "ghost"}
              onClick={async () => {
                if (!confirmed()) confirmRemove(true);
                else if (await act({ kind: "remove", at: at() })) clear();
              }}
            >
              {confirmed()
                ? t("city.confirm")
                : t("city.remove", { price: money(Math.floor((plot()?.paid ?? 0) * 0.65)) })}
            </Button>
          </Show>
        </div>
        <Show when={shop() && run()}>
          {(recipe) => (
            <div class="union-cargo">
              <For each={goods}>
                {(g) => (
                  <Show when={recipe().cargo[g]}>
                    <small>
                      {t(`resource.${g}`)} {shop().input[g] ?? 0}/{recipe().cargo[g]}
                    </small>
                  </Show>
                )}
              </For>
              <small>
                {t(`resource.${recipe().output}`)} · {shop().output}
              </small>
            </div>
          )}
        </Show>
      </>
    );
  };
  const orders = () => (
    <>
      <div class="line">
        <strong>{t("city.orders")}</strong>
        <small>{t("city.delivered", { count: s().deliveries })}</small>
      </div>
      <Show when={s().deliveries < 2}>
        <p>{t(s().contracts.length ? "partners.next" : "partners.begin")}</p>
      </Show>
      <For each={s().contracts}>
        {(order, index) => (
          <section class="union-card" classList={{ ready: d.canDispatch(order) }}>
            <div class="line">
              <strong>{t(`city.town.${order.town}`)}</strong>
              <b>{money(order.reward)}</b>
            </div>
            {stock(order.cargo)}
            <div class="line">
              <small>{order.due ? t("partners.until", { count: order.due - s().cycle }) : t("partners.noLimit")}</small>
              <Button
                size="sm"
                variant="primary"
                disabled={!d.canDispatch(order)}
                onClick={() => act({ kind: "dispatch", order: index(), due: order.due, reward: order.reward })}
              >
                {t("partners.send")}
              </Button>
            </div>
          </section>
        )}
      </For>
      <Show when={next()}>
        {(k) => (
          <p>
            {t(plans[k()].unlock === 1 ? "partners.firstDelivery" : "partners.nextGoal", {
              count: plans[k()].unlock,
              name: label(k()),
            })}
          </p>
        )}
      </Show>
      <Show when={Object.keys(s().network.shops).length > 1}>
        <Button size="sm" onClick={() => act({ kind: "recruit" })}>
          {t(s().network.recruiting ? "industry.manual" : "industry.recruit")}
        </Button>
        <small>{t("industry.pool", { count: net.available(area()) })}</small>
      </Show>
      <Show when={d.permits() >= 2 && !s().charter}>
        <strong>{t("city.charter")}</strong>
        <For each={charters}>
          {(charter) => (
            <Button class="union-choice" onClick={() => act({ kind: "charter", charter })}>
              <strong>{t(`city.${charter}`)}</strong>
              <small>{t(`city.perk.${charter}`)}</small>
            </Button>
          )}
        </For>
      </Show>
      <For each={d.offered()}>
        {(perk) => (
          <Button class="union-choice" onClick={() => act({ kind: "perk", perk })}>
            <strong>{t(`school.perk.${perk}`)}</strong>
            <small>{t(`school.effect.${perk}`)}</small>
          </Button>
        )}
      </For>
    </>
  );
  const market = () => (
    <>
      <div class="line">
        <strong>{t("partners.quantity")}</strong>
        <Select
          aria-label={t("partners.quantity")}
          value={String(count())}
          onChange={(e) => quantity(Number(e.currentTarget.value))}
          options={[1, 5, 10, 20].map((v) => ({ label: String(v), value: String(v) }))}
        />
      </div>
      <small>{t("partners.capacity", { count: d.capacity() })}</small>
      <For each={goods}>
        {(good) => {
          const buy = () => d.quoteTrade(good, count(), "purchase").price;
          const sale = () => d.quoteTrade(good, count(), "sale").price;
          return (
            <Show when={d.unlocked(good)}>
              <section class="union-card">
                <div class="line">
                  <strong>{t(`resource.${good}`)}</strong>
                  <small>{t("people.source", { count: inv.circulation.available(good) })}</small>
                  <b>{r()[good]}</b>
                </div>
                <div class="union-market">
                  <Button
                    size="sm"
                    disabled={
                      inv.circulation.available(good) < count() ||
                      buy() > r().Money ||
                      r()[good] + count() > d.capacity()
                    }
                    onClick={() => act({ kind: "purchase", units: count(), good, price: buy() })}
                  >
                    {t("partners.purchase", { price: money(buy()) })}
                  </Button>
                  <Button
                    size="sm"
                    disabled={r()[good] < count() || inv.circulation.balance("wholesale") < sale()}
                    onClick={() => act({ kind: "sale", units: count(), good, price: sale() })}
                  >
                    {t("partners.sale", { price: money(sale()) })}
                  </Button>
                </div>
                <Show when={d.depots()}>
                  <div class="line">
                    <small>{t("partners.auto")}</small>
                    <Select
                      aria-label={t("partners.auto") + " " + t(`resource.${good}`)}
                      value={String(s().routes[good]?.reserve ?? "off")}
                      onChange={(e) =>
                        act({
                          kind: "export",
                          good,
                          reserve: e.currentTarget.value === "off" ? null : Number(e.currentTarget.value),
                        })
                      }
                      options={[
                        { label: t("partners.off"), value: "off" },
                        ...[0, 10, 16, 24, 40, 60, 100, 150, 250]
                          .filter((n) => n <= d.capacity())
                          .map((units) => ({ value: String(units), label: t("partners.reserve", { units }) })),
                      ]}
                    />
                  </div>
                </Show>
              </section>
            </Show>
          );
        }}
      </For>
      <Show when={s().network.trips.some((tr) => tr.good)}>
        <strong>
          {t("partners.train", { count: s().network.trips.reduce((a, tr) => a + (tr.good ? tr.units : 0), 0) })}
        </strong>
        <For
          each={s()
            .network.trips.filter((tr) => tr.good)
            .slice(0, 12)}
        >
          {(tr) => (
            <Button size="sm" onClick={() => jump(tr.destination ?? tr.path.at(-1)!)}>
              <Truck size={15} />
              {t(`map.trip.${tr.kind}`)} · {tr.units} {t(`resource.${tr.good!}`)} · {tr.due - s().cycle}
            </Button>
          )}
        </For>
      </Show>
    </>
  );
  const works = () => (
    <>
      <strong class="line">
        <Landmark size={17} />
        {t("borough.progress", { done: boroughs.filter((b) => levelOf(s(), b) === 3).length })}
      </strong>
      <Show when={city().finishedAt !== null} fallback={<p>{t("partners.firstGoal")}</p>}>
        <strong class="met">{t("partners.end", { cycle: city().finishedAt! })}</strong>
      </Show>
      <For each={boroughs}>
        {(b) => (
          <section class="union-card">
            <div class="line">
              <strong>{t(`borough.landmark.${b}`)}</strong>
              <b>{levelOf(s(), b)}/3</b>
            </div>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                jump(offsetOf(b) + 276);
                select(null);
              }}
            >
              <MapPin size={14} />
              {t(`borough.${b}`)}
            </Button>
            {b === "riverside" ? (
              <Show
                when={stages[s().stage]}
                fallback={<span class="met">{t("partners.towerAt", { cycle: city().towerAt! })}</span>}
              >
                {(stage) => (
                  <>
                    <small>{t("partners.deliveries", { count: s().deliveries, total: stage().deliveries })}</small>
                    {stock(stage().cargo)}
                    <Button
                      variant="primary"
                      disabled={
                        s().deliveries < stage().deliveries || !d.has(stage().cargo) || r().Money < stage().cash
                      }
                      onClick={() => act({ kind: "invest" })}
                    >
                      {t("city.invest", { price: money(stage().cash) })}
                    </Button>
                  </>
                )}
              </Show>
            ) : (
              <Show
                when={s().metro.open.includes(b)}
                fallback={
                  <>
                    <small>
                      {t("partners.deliveries", { count: s().deliveries, total: concessions[b].deliveries })}
                    </small>
                    <Show when={b === "heights" && !canAnnex(s(), b)}>
                      <small>{t("partners.heights")}</small>
                    </Show>
                    <Button
                      disabled={!canAnnex(s(), b) || r().Money < concessions[b].price}
                      onClick={() => act({ kind: "annex", area: b })}
                    >
                      {t("borough.next")} · {money(concessions[b].price)}
                    </Button>
                  </>
                }
              >
                <Show when={d.site(b)} fallback={<span class="met">{t("borough.complete")}</span>}>
                  {(site) => (
                    <>
                      <small>
                        {t(`borough.goal.${site().plan.source}`)} · {site().value}/{site().plan.amount}
                      </small>
                      <Show when={!site().localBuilt}>
                        <small>{t("partners.need", { name: label(site().plan.local) })}</small>
                      </Show>
                      {stock(site().remaining ?? site().plan.cargo)}
                      <Button variant="primary" disabled={!site().ready} onClick={() => act({ kind: "fund", area: b })}>
                        {site().remaining
                          ? t("borough.supply")
                          : t("borough.permit", { amount: money(site().plan.cash) })}
                      </Button>
                    </>
                  )}
                </Show>
              </Show>
            )}
          </section>
        )}
      </For>
      <Show when={s().stage === 3}>
        <section class="union-card">
          <strong>{t("fair.title", { round: s().league.round + 1 })}</strong>
          <small>{t("fair.record", { wins: s().league.round, losses: s().league.misses })}</small>
          <For each={["delivered", "produced", "exports"] as const}>
            {(k) => (
              <small>
                {t(`fair.${k}`)} · {s().league[k]}/{d.fairTargets()[k]}
              </small>
            )}
          </For>
          <Show
            when={s().league.deadline}
            fallback={
              <>
                <small>{t("fair.depot")}</small>
                <Button disabled={!d.depots() || !Object.keys(s().routes).length} onClick={() => act({ kind: "fair" })}>
                  {t("fair.join")}
                </Button>
              </>
            }
          >
            <b>{t("partners.until", { count: s().league.deadline - s().cycle })}</b>
          </Show>
        </section>
      </Show>
      <Show when={d.company().name}>
        <strong>{t("partners.assembly")}</strong>
        <Show
          when={d.company().project}
          fallback={
            <For each={projects}>
              {(project) => {
                const bid = () => progressBid(project, d.company().wins[project]);
                return (
                  <section class="union-card">
                    <div class="line">
                      <strong>{t(`firm.job.${project}`)}</strong>
                      <b>{money(bid().payment)}</b>
                    </div>
                    {stock(bid().cargo)}
                    <Button
                      size="sm"
                      disabled={r().Money < bid().deposit || (project === "bridge" && !d.unlocked(goods[4]))}
                      onClick={() => act({ kind: "bid", project })}
                    >
                      {t("partners.bid", { price: money(bid().deposit) })} · {bid().cycles}
                    </Button>
                  </section>
                );
              }}
            </For>
          }
        >
          {(p) => (
            <section class="union-card">
              <strong>{t(`firm.job.${p()}`)}</strong>
              {stock(d.company().remaining)}
              <small>{t("partners.until", { count: d.company().deadline - s().cycle })}</small>
              <Button onClick={() => act({ kind: "supply" })}>{t("partners.send")}</Button>
            </section>
          )}
        </Show>
      </Show>
      <Show when={d.science()}>
        <strong>{t("partners.research", { points: d.academy().points })}</strong>
        <For each={techs}>
          {(tech) => {
            const plan = research[tech];
            return (
              <Show when={!d.learned(tech) && (!plan.prior || d.learned(plan.prior))}>
                <Button
                  class="union-choice"
                  disabled={d.academy().points < plan.points}
                  onClick={() => act({ kind: "learn", tech })}
                >
                  <strong>
                    {t(`school.tech.${tech}`)} · {plan.points}
                  </strong>
                  <small>{t(`school.benefit.${tech}`)}</small>
                </Button>
              </Show>
            );
          }}
        </For>
      </Show>
    </>
  );
  const invite = () => room().code?.match(/.{4}/g)?.join("-") ?? "";
  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(invite());
      mark(true);
      setTimeout(() => mark(false), 2200);
    } catch {
      document.querySelector<HTMLInputElement>(".union-code input")?.select();
    }
  };
  const team = () => (
    <>
      <Show when={host()}>
        <section class="union-card union-code">
          <strong>{t("partners.invite")}</strong>
          <TextInput
            value={invite()}
            readonly
            aria-label={t("partners.code")}
            onClick={(e) => e.currentTarget.select()}
          />
          <div class="union-actions">
            <Button size="sm" onClick={copyCode}>
              {t(copied() ? "partners.copied" : "partners.copy")}
            </Button>
            <Button size="sm" onClick={() => session.send({ op: "lock" })}>
              {t(room().locked ? "partners.unlock" : "partners.lock")}
            </Button>
            <Button size="sm" onClick={() => session.send({ op: "rotate" })}>
              {t("partners.rotate")}
            </Button>
          </div>
          <small>{t("partners.help")}</small>
        </section>
      </Show>
      <For each={room().members}>
        {(m) => (
          <section class="union-card">
            <div class="line">
              <strong>
                <i data-seat={m.seat} /> {t(`partners.seat.${m.seat}`)}{" "}
                {m.seat === me() ? "· " + t("partners.you") : ""}
              </strong>
              <small>{t(m.online ? "partners.online" : "partners.away")}</small>
              <Show when={host() && m.seat !== me()}>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={t("partners.kick", { name: t(`partners.seat.${m.seat}`) })}
                  onClick={() => {
                    if (confirm(t("partners.kickPrompt", { name: t(`partners.seat.${m.seat}`) })))
                      void session.send({ op: "kick", seat: m.seat });
                  }}
                >
                  <X size={15} />
                </Button>
              </Show>
            </div>
            <small>{t("partners.shiftCount", city().team[m.seat])}</small>
          </section>
        )}
      </For>
      <Show when={d.company().name}>
        <strong>{t("partners.crew")}</strong>
        <For each={roles}>
          {(role) => (
            <section class="union-card">
              <strong>{t(`firm.role.${role}`)}</strong>
              <small>{t(`firm.task.${role}`)}</small>
              <div class="line">
                <span>{t("partners.wage", { amount: money(wages[role]) })}</span>
                <Button size="sm" onClick={() => act({ kind: "hire", role })}>
                  {t(d.hired(role) ? "partners.fire" : "partners.staff")}
                </Button>
              </div>
            </section>
          )}
        </For>
      </Show>
      <strong>{t("partners.log")}</strong>
      <For each={city().log}>
        {(item) => (
          <Button
            class="union-entry"
            size="sm"
            variant="ghost"
            disabled={item.at === null}
            onClick={() => jump(item.at!)}
          >
            <i data-seat={item.seat} />
            <span>{item.signal ? t(`partners.signal.${item.signal}`) : t(`partners.action.${item.kind}`)}</span>
            <Show when={item.at !== null}>
              <MapPin size={14} />
            </Show>
            <small>#{item.cycle}</small>
          </Button>
        )}
      </For>
      <Button
        variant="danger"
        disabled={session.busy()}
        onClick={() => {
          if (confirm(t(host() ? "partners.deletePrompt" : "partners.leavePrompt"))) void session.send({ op: "leave" });
        }}
      >
        {t(host() ? "partners.delete" : "partners.leave")}
      </Button>
    </>
  );
  const route = () => city().log.find((log) => log.seat !== me() && log.signal && s().cycle - log.cycle < 8);
  const step = () => (clock() ? clock() + "×" : t("partners.paused"));
  const coords = (e: SubmitEvent & { currentTarget: HTMLFormElement }) => {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    const id = worldId(Number(fields.get("x")), Number(fields.get("y")));
    if (id >= 0) jump(id);
    else session.warn("invalid");
  };
  const names = tabs.map((value) => ({ value, label: t(`partners.tab.${value}`) }));
  return (
    <div class="union-screen">
      <header>
        <Button
          size="sm"
          variant="ghost"
          aria-label={t("partners.switch")}
          disabled={session.busy()}
          onClick={session.lobby}
        >
          <ArrowLeft size={18} />
        </Button>
        <h1>{t("partners.title")}</h1>
        <strong class="union-money">
          <Wallet size={16} /> {money(r().Money)}
        </strong>
        <Button class="union-invite" size="sm" onClick={() => open("team")}>
          <UsersRound size={17} />
          <i data-seat={me()} />
          {room().members.filter((m) => m.online).length}/4
          <Show when={host()}>
            <span>{t("partners.invite")}</span>
          </Show>
        </Button>
        <Show when={host()} fallback={<span>{step()}</span>}>
          <Select
            aria-label={t("partners.clock")}
            value={String(clock())}
            onChange={(e) => act({ kind: "speed", speed: Number(e.currentTarget.value) })}
            options={[0, 1, 2, 4, 8].map((n) => ({ label: n ? n + "×" : t("partners.paused"), value: String(n) }))}
          />
        </Show>
      </header>
      <div class="union-stock">
        <For each={goods}>
          {(g) => (
            <Show when={d.unlocked(g) || r()[g]}>
              <span>
                {t(`resource.${g}`)} <b>{r()[g]}</b>
              </span>
            </Show>
          )}
        </For>
        <small>{t("partners.cycle", { number: s().cycle })}</small>
        <progress max={1} value={progress()} aria-label={t("partners.clock")} />
      </div>
      <main class="union-main">
        <div class="union-yard">
          <div class="map-frame">
            <CityMap
              network={s().network}
              focus={focus()}
              onCenter={centered}
              progress={progress()}
              publicWorks={s().company.wins}
              seed={city().seed}
              roads={s().roads}
              blueprint={emptyPlan}
              borough={area()}
              cycle={s().cycle}
              residents={s().metro.population[area()] + residents(s().neighbors, area())}
              plots={s().plots}
              stages={{ riverside: s().stage, ...s().metro.levels }}
              open={s().metro.open}
              deliveries={s().deliveries}
              preview={preview()}
              paused={!clock()}
              isOpen={d.isOpen}
              status={(i) => d.production(i)?.status ?? "running"}
              onSelect={place}
              selected={selected()}
            />
            <div class="union-locator">
              <Button size="sm" onClick={() => locate(!where())}>
                <MapPin size={14} />
                {t(`borough.${area()}`)} · {position().x}, {position().y}
              </Button>
              <Show when={where()}>
                <form class="union-card" onSubmit={coords}>
                  <For each={s().metro.open}>
                    {(b) => (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => {
                          jump(offsetOf(b) + 276);
                          select(null);
                        }}
                      >
                        {t(`borough.${b}`)}
                      </Button>
                    )}
                  </For>
                  <div class="line">
                    <Field label="X">
                      <TextInput type="number" name="x" required value={position().x} />
                    </Field>
                    <Field label="Y">
                      <TextInput type="number" name="y" required value={position().y} />
                    </Field>
                  </div>
                  <Button type="submit">{t("partners.map")}</Button>
                </form>
              </Show>
            </div>
            <Show when={route()}>
              {(pin) => (
                <Button class="union-ping" size="sm" onClick={() => jump(pin().at!)}>
                  <i data-seat={pin().seat} />
                  <Flag size={14} />
                  {t(`partners.signal.${pin().signal!}`)}
                </Button>
              )}
            </Show>
            <Show
              when={session.error()}
              fallback={
                <Show when={reply()}>
                  <div role="status" class="union-toast">
                    <Check size={16} />
                    {reply()}
                  </div>
                </Show>
              }
            >
              {(err) => (
                <div role="alert" class="union-toast">
                  <span>{t(`partners.error.${err()}`)}</span>
                  <Button variant="icon" aria-label={t("city.cancel")} onClick={() => session.warn(null)}>
                    <X size={17} />
                  </Button>
                </div>
              )}
            </Show>
          </div>
          <div class="union-tools">
            <Show
              when={mode() || tool()}
              fallback={
                <Show
                  when={active() !== null}
                  fallback={
                    <>
                      <div class="line">
                        <strong>
                          <Factory size={16} /> {t("city.build")}
                        </strong>
                        <small>
                          {selected() === null
                            ? t("partners.roomLimit", { sites: Object.keys(s().plots).length, roads: s().roads.length })
                            : key(selected()!)}
                        </small>
                      </div>
                      <div class="union-plans">
                        <For each={available()}>
                          {(p) => (
                            <Button
                              class="union-plan"
                              title={p === "road" ? t("map.road") : t(`plan.${p}`)}
                              disabled={!canBuild(p)}
                              onClick={() => blueprint(p)}
                            >
                              {picture(p)}
                              <span>
                                {label(p)}
                                <b>{amount(p === "road" ? d.roadCost() : d.cost(p))}</b>
                              </span>
                            </Button>
                          )}
                        </For>
                      </div>
                    </>
                  }
                >
                  {controls()}
                </Show>
              }
            >
              <div class="line">
                <Show when={tool()} fallback={<Route size={21} />}>
                  {(k) => picture(k())}
                </Show>
                <strong>
                  {tool()
                    ? t("partners.place", { name: label(tool()!) })
                    : t(mode() === "move" ? "city.swap" : "partners.route")}
                </strong>
                <Button size="sm" onClick={clear}>
                  <X size={15} />
                  {t("city.cancel")}
                </Button>
              </div>
              <Show when={mode() === "connect"}>
                <div class="union-actions">
                  <For each={net.targets(selected()!)}>
                    {(to) => (
                      <Button size="sm" onClick={() => place(to)}>
                        {label(s().plots[to]?.kind ?? net.site(to)!.kind)} · {key(to)}
                      </Button>
                    )}
                  </For>
                </div>
              </Show>
            </Show>
            <Show when={selected() !== null && !mode() && !tool()}>
              <div class="union-actions">
                <Button variant="ghost" size="sm" title={t("partners.ping")} onClick={() => signaling(!signal())}>
                  <Flag size={14} />
                  {t("partners.post")}
                </Button>
                <Show when={signal()}>
                  <For each={signals}>
                    {(message) => (
                      <Button
                        size="sm"
                        onClick={() => {
                          void act({ kind: "signal", signal: message, at: selected()! });
                          signaling(false);
                        }}
                      >
                        {t(`partners.signal.${message}`)}
                      </Button>
                    )}
                  </For>
                </Show>
                <Show when={active() === null}>
                  <Button variant="ghost" size="sm" onClick={clear}>
                    {t("city.cancel")}
                  </Button>
                </Show>
              </div>
            </Show>
          </div>
        </div>
        <aside class="union-desk">
          <Radio class="union-tabs" value={tab()} onChange={open} options={names} />
          <div
            class="union-body"
            ref={(el) =>
              createRenderEffect(() => {
                tab();
                el.scrollTop = 0;
              })
            }
          >
            <Switch>
              <Match when={tab() === "orders"}>{orders()}</Match>
              <Match when={tab() === "market"}>{market()}</Match>
              <Match when={tab() === "works"}>{works()}</Match>
              <Match when={tab() === "team"}>{team()}</Match>
            </Switch>
          </div>
          <div class="union-shift">
            <div class="line">
              <strong>{t(turn() ? "partners.shiftDone" : "partners.shift")}</strong>
              <small title={t("partners.studyHint")}>{t("partners.study", { count: d.academy().points })}</small>
            </div>
            <div class="union-market">
              <For each={jobs}>
                {(job) => (
                  <Button
                    size="sm"
                    disabled={turn() || session.busy() || (job === "yard" && r().Commodities + 2 > d.capacity())}
                    title={job === "library" ? t("partners.studyHint") : undefined}
                    onClick={() => act({ kind: "shift", job })}
                  >
                    {t(`partners.job.${job}`)}
                  </Button>
                )}
              </For>
            </div>
          </div>
        </aside>
      </main>
      <footer>
        <span>
          <i data-seat={me()} /> {t(`partners.seat.${me()}`)} · {host() ? t("partners.host") : t("partners.you")}
        </span>
        <small>{t("partners.city", { seed: city().seed })}</small>
        <Feedback onOpenChange={() => {}} />
      </footer>
    </div>
  );
}
