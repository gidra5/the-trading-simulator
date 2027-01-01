import { ArrowDownUp, ArrowRight, ArrowUpToLine, ChevronDown, ClipboardList, Clock3, ScrollText } from "lucide-solid";
import { batch, createMemo, createSignal, For, onMount, Show } from "solid-js";
import { swapCycles } from "../../economy/auction";
import { cycleMs, goods, type Good } from "../../economy/district";
import { Resource } from "../../economy/inventory";
import { type Instruction, orderLimit, signals } from "../../economy/tradeDesk";
import { t } from "../../i18n/game";
import { online } from "../../partners/online";
import { ProgressionNode } from "../../progression/data";
import { actor, district } from "../../routes/game/state";
import { Button } from "../../ui-kit/Button";
import { Hint } from "../../ui-kit/Hint";
import { Field } from "../../ui-kit/Field";
import { PriceTrace } from "../../ui-kit/PriceTrace";
import { Radio } from "../../ui-kit/Radio";
import { Select } from "../../ui-kit/Select";
import { TextInput } from "../../ui-kit/TextInput";
import { formatAmount, formatMoney, formatPriceChange } from "./format";
import "./trade-desk.css";

const { Money, Food, Commodities } = Resource;
const presets = ["dipBuyer", "shortageScalper", "surplusClear", "goodsSwap"] as const;
const { desk } = district.auction;
const book = () => district.state().auction.book;
type Order = ReturnType<typeof book>["orders"][number];
const asset = (g: Resource) => (g === Money ? t("desk.cash") : t(`resource.${g}`));
const quantities = (g: Resource, n: number) =>
  g === Money ? formatMoney(n) : t("home.need", { units: formatAmount(n), item: asset(g) });
const limitAsset = (r: Instruction) => (r.take === Money ? Money : r.give);
const triggerPrice = (r: Instruction, n: number) =>
  r.signal === "bid" || r.signal === "ask" ? formatMoney(n) : formatAmount(n);
const trigger = (r: Instruction) =>
  t(`desk.read.${r.signal}`, { item: asset(r.watch), value: triggerPrice(r, r.threshold) });
const summary = (r: Instruction) =>
  t(r.take === Money ? "desk.sell" : "desk.buy", {
    give: quantities(r.give, r.take === Money ? r.units : r.limit),
    take: quantities(r.take, r.take === Money ? r.limit : r.units),
  });
const status = (r: Instruction, code: ReturnType<typeof desk.state>) =>
  t(`desk.status.${code}`, {
    item: asset(r.give),
    seconds: Math.max(0, ((district.state().auction.nextSwap - district.state().cycle) * cycleMs) / 1000),
  });
const initial = (sell: Good | null): Instruction => {
  const pair = { give: sell ?? Money, take: sell ? Money : Food, units: 1 };
  const offer = desk.quote(pair);
  return {
    ...pair,
    limit: sell ? offer.received : offer.paid,
    reserve: 0,
    signal: "always",
    watch: sell ?? Food,
    threshold: 0,
    repeats: 1,
    interval: 1,
    lifetime: 20,
  };
};

function PairMarket(props: { rule: Instruction; useLot: (units: number) => void }) {
  const market = createMemo(() => desk.tape(props.rule));
  const [expanded, setExpanded] = createSignal(false);
  const selling = () => props.rule.take === Money;
  const unit = () => (selling() ? props.rule.give : props.rule.take);
  const price = (value: number) => quantities(limitAsset(props.rule), value);
  const title = () =>
    t(selling() ? "desk.bid" : props.rule.give === Money ? "desk.ask" : "desk.swap", { item: asset(unit()) });
  const direction = () => market().change;
  const points = () => market().points;
  return (
    <section class="desk-market" aria-label={title()}>
      <div class="line">
        <b>{title()}</b>
        <span class="desk-rate">
          <strong>{price(market().current)}</strong>
          <Show when={points().length > 1}>
            <span classList={{ "desk-fell": direction() < 0 }}>{formatPriceChange(direction())}</span>
          </Show>
        </span>
      </div>
      <Show when={points().length > 1}>
        <PriceTrace
          label={t("desk.trace", { name: title() })}
          points={points()}
          describe={({ cycle, value }) => t("desk.observation", { cycle, price: price(value) })}
        />
      </Show>
      <div class="desk-indicator">
        <span>{t(`desk.trend.${market().trend}`)}</span>
        <Button size="sm" variant="ghost" aria-expanded={expanded()} onClick={() => setExpanded(!expanded())}>
          {t(expanded() ? "desk.hide" : "desk.depth")}
          <ChevronDown size={16} aria-hidden="true" />
        </Button>
      </div>
      <Show when={expanded()}>
        <div class="desk-depth">
          <div>
            <span>{asset(unit())}</span>
            <span>{t("desk.average")}</span>
            <span>{t(selling() ? "desk.gross" : "desk.total")}</span>
          </div>
          <For each={[1, 3, 5, 10]}>
            {(size) => {
              const quote = createMemo(() => desk.quote({ ...props.rule, units: size }));
              const total = () => (selling() ? quote().received : quote().paid);
              return (
                <Button
                  active={props.rule.units === size}
                  size="sm"
                  aria-label={t("desk.loadSize", { count: size, item: asset(unit()), total: price(total()) })}
                  onClick={() => props.useLot(size)}
                >
                  <span>{size}</span>
                  <span>{price(total() / size)}</span>
                  <b>{price(total())}</b>
                </Button>
              );
            }}
          </For>
        </div>
      </Show>
    </section>
  );
}

function OrderQueue(props: { edit: (o: Order) => void; sample: () => void }) {
  return (
    <section class="desk-column">
      <div class="article-title">
        <h2>
          <ClipboardList size={19} />
          {t("desk.queue")}
          <Hint label={t("desk.queue")}>{t("desk.help")}</Hint>
        </h2>
        <b>
          {book().orders.length} / {orderLimit}
        </b>
      </div>
      <Show
        when={book().orders.length}
        fallback={
          <div class="desk-empty">
            <Button size="sm" onClick={props.sample}>
              {t("desk.sample")}
            </Button>
          </div>
        }
      >
        <For each={book().orders}>
          {(r, index) => {
            const state = createMemo(() => desk.state(r));
            return (
              <article class="desk-order" data-order={r.id} classList={{ "desk-paused": !r.active }}>
                <div class="line">
                  <strong>#{r.id}</strong>
                  <b classList={{ met: state() === "ready" }}>{status(r, state())}</b>
                </div>
                <strong>{summary(r)}</strong>
                <span>{trigger(r)}</span>
                <small>{t("desk.after", { reserve: quantities(r.give, r.reserve), left: r.left })}</small>
                <small>
                  {t("desk.duration", {
                    interval: (r.interval * cycleMs) / 1000,
                    left: Math.max(0, ((r.expires - district.state().cycle) * cycleMs) / 1000),
                  })}
                </small>
                <div class="desk-actions">
                  <Show when={index() > 0}>
                    <Button
                      variant="icon"
                      aria-label={t("desk.first")}
                      title={t("desk.first")}
                      onClick={() => desk.first(r.id)}
                    >
                      <ArrowUpToLine size={17} />
                    </Button>
                  </Show>
                  <Button size="sm" onClick={() => desk.toggle(r.id)}>
                    {t(r.active ? "desk.pause" : "desk.resume")}
                  </Button>
                  <Button size="sm" onClick={() => props.edit(r)}>
                    {t("desk.edit")}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => desk.cancel(r.id)}>
                    {t("desk.cancel")}
                  </Button>
                </div>
              </article>
            );
          }}
        </For>
      </Show>
    </section>
  );
}

function TradeHistory() {
  return (
    <Show when={book().history.length}>
      <section class="desk-column">
        <div class="article-title">
          <h2>
            <ScrollText size={19} />
            {t("desk.history")}
          </h2>
        </div>
        <ol class="desk-journal">
          <For each={book().history}>
            {(h) => (
              <li>
                <div class="line">
                  <strong>{t(`desk.event.${h.event}`, { id: h.id })}</strong>
                  <small>{t("desk.cycle", { n: h.cycle })}</small>
                </div>
                <div>
                  {h.paid ? quantities(h.give, h.paid) : asset(h.give)} <ArrowRight size={14} />{" "}
                  {h.paid ? quantities(h.take, h.received) : asset(h.take)}
                </div>
              </li>
            )}
          </For>
        </ol>
      </section>
    </Show>
  );
}

export function TradeDesk(props: { sell: Good | null; quiet: boolean }) {
  const [mode, setMode] = createSignal<"spot" | "rule">("spot");
  const [rule, setRule] = createSignal(initial(props.sell));
  const [editing, setEditing] = createSignal<number | null>(null);
  const [note, setNote] = createSignal("");
  const names = createMemo(() => [Money, ...goods].map((value) => ({ value, label: asset(value) })));
  const watches = createMemo(() => names().slice(1));
  const options = createMemo(() => signals.map((value) => ({ value, label: t(`desk.signal.${value}`) })));
  const canSchedule = () => actor.progression.isComplete(ProgressionNode.TradeDesk);
  const standing = () => canSchedule() && mode() === "rule";
  const quote = createMemo(() => desk.quote(rule()));
  const limit = () => (rule().take === Money ? quote().received : quote().paid);
  const selling = () => rule().take === Money;
  const barter = () => rule().give !== Money && !selling();
  const shown = () => (standing() ? desk.status(rule()) : quote().status);
  const stale = () => standing() && editing() !== null && !book().orders.some((r) => r.id === editing());
  const full = () => editing() === null && book().orders.length >= orderLimit;
  const canSubmit = () => (standing() ? !full() && !stale() && shown() !== "invalid" : shown() === "ready");
  let ticket!: HTMLFormElement;
  let prices!: HTMLDivElement;
  onMount(() => {
    // Following a sale quote should land on its history, even below a stacked ticket.
    if (props.sell) prices.scrollIntoView({ block: "start" });
  });
  const change = (patch: Partial<Instruction>) => {
    setNote("");
    setRule((prev) => ({ ...prev, ...patch }));
  };
  const pair = (give: Resource, take: Resource) =>
    batch(() => {
      change({ give, take, reserve: 0 });
      change({ limit: limit() });
    });
  const flip = () => pair(rule().take, rule().give);
  const useLot = (units: number) =>
    batch(() => {
      change({ units });
      change({ limit: limit() });
      const field = ticket.querySelector<HTMLInputElement>("input[name=units]")!;
      field.focus({ preventScroll: true });
      field.scrollIntoView({ block: "nearest" });
    });
  const selectSignal = (signal: Instruction["signal"]) =>
    batch(() => {
      change({ signal });
      change({ threshold: desk.measure(rule()) });
    });
  const edit = (r: Order) =>
    batch(() => {
      setMode("rule");
      setNote("");
      setEditing(r.id);
      setRule({ ...r, repeats: r.left, lifetime: Math.max(1, r.expires - district.state().cycle) });
      ticket.scrollIntoView({ block: "start" });
      ticket.querySelector("select")?.focus({ preventScroll: true });
    });
  const start = () =>
    batch(() => {
      setEditing(null);
      setNote("");
      setRule(initial(null));
    });
  const preset = (id: (typeof presets)[number]) =>
    batch(() => {
      const demand = district.event().good;
      const strategies = {
        dipBuyer: {
          give: Money,
          take: Commodities,
          watch: Commodities,
          signal: "ask",
          units: 1,
          reserve: 25,
          threshold: 0,
          repeats: 6,
          interval: 4,
          lifetime: 60,
        },
        shortageScalper: {
          give: demand,
          take: Money,
          watch: demand,
          signal: "demand",
          units: 1,
          reserve: 6,
          threshold: 0,
          repeats: 5,
          interval: 2,
          lifetime: 48,
        },
        surplusClear: {
          give: Food,
          take: Money,
          watch: Food,
          signal: "above",
          units: 5,
          reserve: 24,
          threshold: 36,
          repeats: 8,
          interval: 3,
          lifetime: 72,
        },
        goodsSwap: {
          give: Food,
          take: Commodities,
          watch: Food,
          signal: "above",
          units: 2,
          reserve: 18,
          threshold: 28,
          repeats: 5,
          interval: 4,
          lifetime: 60,
        },
      } as const;
      const draft = strategies[id];
      const offer = desk.quote(draft);
      const limit = draft.take === Money ? offer.received : offer.paid;
      setNote("");
      if (id === "dipBuyer") {
        const threshold = Math.max(1, Math.floor(Math.round(limit * 100) * 0.95)) / 100;
        setRule({ ...draft, threshold, limit: threshold });
      } else setRule({ ...draft, limit });
    });
  const sample = () =>
    batch(() => {
      start();
      setMode("rule");
      change({ units: 2, signal: "below", threshold: 3, reserve: 2, repeats: 5, interval: 2, lifetime: 40 });
      change({ limit: limit() });
      ticket.scrollIntoView({ block: "start" });
    });
  const instructionKeys: readonly (keyof Instruction)[] = [
    "give",
    "take",
    "units",
    "limit",
    "reserve",
    "signal",
    "watch",
    "threshold",
    "repeats",
    "interval",
    "lifetime",
  ];
  const sameEdit = () => {
    const current = editing() !== null ? book().orders.find((o) => o.id === editing()) : null;
    if (!current || !current.active) return false;
    const r = rule();
    const cycle = district.state().cycle;
    return (
      current.due === cycle + 1 &&
      current.expires === cycle + r.lifetime &&
      current.left === r.repeats &&
      instructionKeys.every((key) => r[key] === current[key])
    );
  };
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    if (!canSubmit()) return;
    if (standing()) {
      if (sameEdit()) {
        setEditing(null);
        return;
      }
      const id = editing() ?? book().serial + 1;
      if (!desk.place(rule(), editing())) return;
      setEditing(null);
      setNote(t("desk.placed", { id }));
    } else if (desk.spot(rule())) {
      const h = book().history[0];
      setNote(t("desk.traded", { give: quantities(h.give, h.paid), take: quantities(h.take, h.received) }));
    }
  };
  const numeric = (
    key: "units" | "reserve" | "limit" | "threshold" | "interval" | "lifetime" | "repeats",
    label: string,
    min: number,
    max: number,
    step: number,
  ) => (
    <Field label={label}>
      <TextInput
        name={key}
        type="number"
        step={step}
        min={min}
        max={max}
        required
        value={Number.isNaN(rule()[key]) ? "" : rule()[key]}
        onInput={(e) =>
          batch(() => {
            change({ [key]: e.currentTarget.valueAsNumber });
            if (key === "units" && quote().status !== "invalid") change({ limit: limit() });
          })
        }
      />
    </Field>
  );
  const stock = (g: Resource) => actor.inventory.resources()[g];
  const watchAsset = () => ["below", "above", "bid", "ask", "demand"].includes(rule().signal);
  const checkLevel = () => ["below", "above", "bid", "ask", "indexLow", "indexHigh"].includes(rule().signal);
  return (
    <div class="trade-desk">
      <form class="desk-column" ref={ticket} onSubmit={submit}>
        <div class="article-title">
          <h2>
            {editing() === null ? t("desk.new") : t("desk.editing", { id: editing()! })}
            <Hint label={t("hall.view.desk")}>
              <Show when={canSchedule()}>
                <p>{t(online.seat() ? "desk.shared" : "desk.hint")}</p>
                <p>{t("desk.load")}</p>
              </Show>
              <Show when={book().samples.length < 2}>
                <p>{t("desk.noHistory")}</p>
              </Show>
              <p>
                {t(barter() ? "desk.barter" : selling() ? "desk.sale" : "desk.purchase", {
                  seconds: (swapCycles * cycleMs) / 1000,
                })}
              </p>
              <Show when={standing() && (rule().signal === "freshLow" || rule().signal === "freshHigh")}>
                <p>{t("desk.breakout")}</p>
              </Show>
            </Hint>
          </h2>
          <Show when={canSchedule()}>
            <Show
              when={editing() === null}
              fallback={
                <Button type="button" size="sm" onClick={start}>
                  {t("desk.back")}
                </Button>
              }
            >
              <Radio<"spot" | "rule">
                options={(["spot", "rule"] as const).map((value) => ({ value, label: t(`desk.mode.${value}`) }))}
                value={mode()}
                onChange={(v) => {
                  setNote("");
                  setMode(v);
                }}
              />
            </Show>
          </Show>
        </div>
        <Show when={standing()}>
          <div class="desk-presets" role="group" aria-label={t("desk.presets")}>
            <For each={presets}>
              {(id) => (
                <Button type="button" size="sm" onClick={() => preset(id)}>
                  {t(`desk.preset.${id}`)}
                </Button>
              )}
            </For>
          </div>
        </Show>
        <div class="desk-pair">
          <div>
            <Field label={t("desk.give")}>
              <Select
                value={rule().give}
                options={names()}
                onChange={(e) => {
                  const give = e.currentTarget.value as Resource;
                  pair(give, give === rule().take ? rule().give : rule().take);
                }}
              />
            </Field>
            <small>
              {t("desk.held", {
                amount: rule().give === Money ? formatMoney(stock(Money)) : formatAmount(stock(rule().give)),
              })}
            </small>
          </div>
          <Button type="button" variant="icon" aria-label={t("hall.flip")} title={t("hall.flip")} onClick={flip}>
            <ArrowDownUp size={18} />
          </Button>
          <div>
            <Field label={t("desk.take")}>
              <Select
                value={rule().take}
                options={names()}
                onChange={(e) => {
                  const take = e.currentTarget.value as Resource;
                  pair(take === rule().give ? rule().take : rule().give, take);
                }}
              />
            </Field>
            <small>
              {selling()
                ? t("desk.held", { amount: formatMoney(stock(Money)) })
                : t("desk.room", { count: Math.max(0, Math.floor(district.capacity() - stock(rule().take))) })}
            </small>
          </div>
        </div>
        <div class="desk-quote">
          {numeric("units", t("desk.units", { item: asset(selling() ? rule().give : rule().take) }), 1, 10, 1)}
          <strong>
            {quantities(rule().give, quote().paid)} <ArrowRight size={17} /> {quantities(rule().take, quote().received)}
          </strong>
        </div>

        <Show when={standing()}>
          <div class="desk-pair-settings">
            {numeric(
              "limit",
              selling() ? t("desk.floor") : t("desk.limit", { item: asset(limitAsset(rule())) }),
              barter() ? 1 : 0.01,
              1000000,
              barter() ? 1 : 0.01,
            )}
            {numeric(
              "reserve",
              t("desk.reserve", { item: asset(rule().give) }),
              0,
              1000000,
              rule().give === Money ? 0.01 : 1,
            )}
            <Button
              size="sm"
              variant="ghost"
              type="button"
              disabled={!limit()}
              onClick={() => change({ limit: limit() })}
            >
              {t("desk.use")}
            </Button>
          </div>
          <div class="desk-conditions">
            <Field label={t("desk.when")}>
              <Select
                options={options()}
                value={rule().signal}
                onChange={(e) => selectSignal(e.currentTarget.value as Instruction["signal"])}
              />
            </Field>
            <Show when={watchAsset()}>
              <Field label={t("desk.watch")}>
                <Select
                  value={rule().watch}
                  options={watches()}
                  onChange={(e) => change({ watch: e.currentTarget.value as Good })}
                />
              </Field>
            </Show>
            <Show when={checkLevel()}>
              {numeric("threshold", t("desk.threshold"), 0, 1000000, 0.0001)}
              <small class="met">{t("desk.live", { value: triggerPrice(rule(), desk.measure(rule())) })}</small>
            </Show>
            <Show when={rule().signal === "demand"}>
              <small class="met">{t("desk.premium", { item: asset(district.event().good) })}</small>
            </Show>
          </div>
          <div class="desk-time">
            {numeric("repeats", t("desk.repeats"), 1, 50, 1)}
            <Show when={rule().repeats > 1}>{numeric("interval", t("desk.interval"), 1, 60, 1)}</Show>
            {numeric("lifetime", t("desk.lifetime"), 1, 600, 1)}
          </div>
          <Show when={rule().lifetime > 0 && rule().lifetime <= 600}>
            <small>
              <Clock3 size={15} />
              {t("desk.goodUntil", { seconds: (rule().lifetime * cycleMs) / 1000 })}
            </small>
          </Show>
        </Show>
        <div class="desk-place">
          <Show when={standing() || shown() !== "ready"}>
            <span classList={{ met: shown() === "ready" }}>
              {standing() && full()
                ? t("desk.limitReached", { count: orderLimit })
                : stale()
                  ? t("desk.editingEnded")
                  : status(rule(), shown())}
            </span>
          </Show>
          <Button variant={canSubmit() && !props.quiet ? "primary" : "secondary"} type="submit" disabled={!canSubmit()}>
            {t(!standing() ? "desk.manual" : editing() === null ? "desk.place" : "desk.replace")}
          </Button>
        </div>
        <Show when={note()}>
          <output role="status" class="met">
            {note()}
          </output>
        </Show>
      </form>
      <div class="desk-column" ref={prices}>
        <PairMarket rule={rule()} useLot={useLot} />
        <Show when={canSchedule()}>
          <OrderQueue edit={edit} sample={sample} />
        </Show>
        <TradeHistory />
      </div>
    </div>
  );
}
