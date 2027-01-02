import {
  Newspaper,
  Mail,
  ArrowRight,
  BookOpen,
  BriefcaseBusiness,
  ClipboardList,
  Factory,
  HandCoins,
  MapPin,
  Plus,
  TrainFront,
  Truck,
  UsersRound,
  X,
} from "lucide-solid";
import { createEffect, createMemo, createSignal, For, on, onCleanup, Show } from "solid-js";
import { formatMoney } from "../components/game/format";
import { lotNumber } from "../components/game/location";
import { subjectName } from "../components/game/subjectName";
import { basePrice, goods, plans, type Good } from "../economy/district";
import { hasSubject, subjects, teachingSubjects, type Subject } from "../economy/knowledge";
import { t } from "../i18n/game";
import { ProgressionNode } from "../progression/data";
import { actor, district } from "../routes/game/state";
import { Button } from "../ui-kit/Button";
import { Field } from "../ui-kit/Field";
import { Hint } from "../ui-kit/Hint";
import { Radio } from "../ui-kit/Radio";
import { Select } from "../ui-kit/Select";
import { TextInput } from "../ui-kit/TextInput";
import { founderStats } from "./common";
import {
  pledges,
  targets,
  ventureKinds,
  type VentureKind,
  arrival,
  centsOK,
  connection,
  eligibleEndpoint,
  exchangeFee,
  isEmployed,
  sides,
  unitsOK,
  type ContractsState,
} from "./contracts";
import { online } from "./online";
import { seats, type Seat } from "./seats";
import "./contracts.css";

type Contract = ContractsState["offers"][number];
type Side = Contract["side"];
type Inspect = { inspect: (i: number) => void };
const trained = actor.progression.isComplete;
const views = ["open", "live", "history"] as const;
const stock = () => actor.inventory.resources();
const mine = () => online.seat()!;
const book = () => online.contracts();
const peer = (seat: Seat) => online.peers().find((p) => p.seat === seat);
const name = (seat: Seat) =>
  seat === mine() ? t("deals.you") : peer(seat)?.company || peer(seat)?.name || t(`deals.seat.${seat}`);
const place = (seat: Seat, at: number | null) => {
  if (at === null) return t("deals.storage");
  const plot = seat === mine() ? district.state().plots[at] : peer(seat)?.plots[at];
  const number = lotNumber(at);
  return plot ? t("deals.site", { name: t(`building.${plot.kind}`), number }) : t("deals.lot", { number });
};
const product = (g: Good) => t(`resource.${g}`);
// New room snapshots arrive while a player may be picking a workshop or
// navigating the board by keyboard. Keep unchanged options mounted.
type Option = { value: string; label: string };
const sameOptions = (a: Option[], b: Option[]) =>
  a.length === b.length && a.every((o, i) => o.value === b[i].value && o.label === b[i].label);
const points = (side: Side, good: Good) => {
  const d = district.state();
  const list = Object.keys(d.network.shops)
    .map(Number)
    .filter((at) => eligibleEndpoint(d, side, at, good, 0))
    .map((at) => ({ value: String(at), label: place(mine(), at) }));
  if (side !== "hire") list.unshift({ value: "", label: t("deals.warehouse") });
  return list;
};
const lot = (value: string) => (value === "" ? null : Number(value));
const cost = (cents: number) => formatMoney(cents / 100);
const total = (o: Pick<Contract, "side" | "units" | "good" | "cents">) =>
  o.side === "hire"
    ? t(o.units === 1 ? "deals.oneBatch" : "deals.jobTotal", { quantity: o.units, amount: cost(o.cents) })
    : t("deals.orderTotal", { quantity: o.units, amount: cost(o.cents), item: product(o.good) });
const status = (o: Pick<Contract, "sent" | "paid">, units: number) =>
  t("deals.progress", { done: o.sent, total: units, amount: cost(o.paid) });
const price = (s: string) => {
  const dollars = Number(s);
  const cents = Math.round(dollars * 100);
  return cents / 100 === dollars ? cents : 0;
};
const minimum = () => t("deals.minimum", { amount: formatMoney(district.council.wageFactor()) });
const priceError = (cents: number, hire: boolean) => {
  if (!centsOK(cents)) return t("deals.badPrice");
  if (hire && cents < Math.round(district.council.wageFactor() * 100)) return minimum();
  return "";
};
const options = (view: (typeof views)[number]) => t(`deals.${view}`);

function Posting(props: { quiet: boolean; finish: () => void }) {
  const [side, change] = createSignal<Side>("sale");
  const [good, choose] = createSignal<Good>(goods[0]);
  const [source, pick] = createSignal("");
  const [amount, quantity] = createSignal("6");
  const [value, ask] = createSignal(String(basePrice[goods[0]]));
  const hire = () => side() === "hire";
  const locations = createMemo(() => points(side(), good()), [], { equals: sameOptions });
  const chosen = () => locations().find((l) => l.value === source())?.value ?? locations()[0]?.value ?? "";
  const at = () => lot(chosen());
  const terms = createMemo(() => {
    const cell = at();
    const item = hire() && cell !== null ? plans[district.state().plots[cell].kind].output! : good();
    return { side: side(), at: cell, good: item, units: Number(amount()), cents: price(value()) };
  });
  const invalid = createMemo(() => (unitsOK(terms().units) ? priceError(terms().cents, hire()) : t("deals.badUnits")));
  const reset = (s: Side, item: Good) => {
    change(s);
    choose(item);
    pick("");
    quantity(s === "hire" ? "8" : "6");
    ask(String(s === "hire" ? Math.max(1.5, district.council.wageFactor()) : basePrice[item]));
  };
  const gate = () => {
    const o = terms(),
      mineOffers = book().offers.filter((a) => a.author === mine() || a.other === mine());
    if (mineOffers.length >= 8) return t("deals.limit");
    if (hire() && o.at === null) return t("deals.jobHelp");
    if (invalid()) return invalid();
    if (
      mineOffers.some((a) => a.author === mine() && !a.other && a.side === o.side && a.at === o.at && a.good === o.good)
    )
      return t("deals.duplicate");
    if (o.side === "sale" && o.at === null && stock()[o.good] < o.units) return t("deals.lowStock");
    if (o.side !== "sale" && stock().Money * 100 + 1e-7 < o.cents) return t("deals.lowFunds");
    return "";
  };
  return (
    <form
      class="contract-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (gate()) return;
        online.deal({ kind: "post", ...terms() });
        props.finish();
      }}
    >
      <Radio
        value={side()}
        options={sides
          .filter((side) => side !== "hire" || trained(ProgressionNode.Staffing))
          .map((value) => ({ value, label: t(`deals.side.${value}`) }))}
        onChange={(s) => reset(s, good())}
      />
      <div class="contract-grid">
        <Show when={!hire()}>
          <Field label={t("deals.goods")}>
            <Select
              value={good()}
              options={goods.map((value) => ({ value, label: product(value) }))}
              onChange={(e) => reset(side(), e.currentTarget.value as Good)}
            />
          </Field>
        </Show>
        <Field label={t(hire() ? "deals.vacancy" : side() === "sale" ? "deals.from" : "deals.to")}>
          <Select
            value={chosen()}
            options={locations()}
            disabled={!locations().length}
            onChange={(e) => pick(e.currentTarget.value)}
          />
        </Field>
        <Field label={t(hire() ? "deals.jobs" : "deals.units")}>
          <TextInput
            type="number"
            inputmode="numeric"
            min="1"
            max="240"
            required
            value={amount()}
            onInput={(e) => quantity(e.currentTarget.value)}
          />
        </Field>
        <Field label={t(hire() ? "deals.perBatch" : "deals.perUnit")}>
          <TextInput
            type="number"
            inputmode="decimal"
            min={hire() ? district.council.wageFactor() : 0.01}
            max="10000"
            step="0.01"
            required
            value={value()}
            onInput={(e) => ask(e.currentTarget.value)}
          />
        </Field>
      </div>
      <div class="contract-meta">
        <b>{t("deals.quote", { amount: cost(invalid() ? 0 : terms().cents * terms().units) })}</b>
        <small>
          {side() === "sale"
            ? t("deals.onHand", {
                quantity: at() === null ? Math.floor(stock()[good()]) : district.logistics.shop(at()!).output,
              })
            : t("deals.balance", { amount: formatMoney(stock().Money) })}
        </small>
      </div>
      <Show when={!hire() || !invalid()}>
        <small>{hire() ? minimum() : t(at() === null ? "deals.direct" : "deals.transport")}</small>
      </Show>
      <Show when={!hire() && locations().length === 1}>
        <small>{t("deals.noFactory")}</small>
      </Show>
      <div class="contract-row">
        <Button type="submit" size="sm" variant={!props.quiet && !gate() ? "primary" : "secondary"} disabled={!!gate()}>
          {t(`deals.submit.${side()}`)}
        </Button>
        <small classList={{ "text-warning": !!gate() }}>{gate() || t("deals.expires")}</small>
      </div>
    </form>
  );
}

const canReply = (o: Contract) => o.side !== "hire" || trained(ProgressionNode.Handwork);
const replyRail = (o: Contract, at: number | null) => {
  const author = peer(o.author);
  if (!author || o.side === "hire" || (at === null && o.at === null)) return null;
  return connection(author.plots, o.at, district.state().plots, at, district.state().metro.wonders.transcontinental)
    .rail;
};
const replyGate = (o: Contract, at: number | null, cents: number, rail = replyRail(o, at)) => {
  const hire = o.side === "hire",
    buying = o.side === "sale",
    direct = !hire && at === null && o.at === null;
  const error = priceError(cents, hire);
  if (error) return error;
  if (hire && isEmployed(book(), mine())) return t("deals.employed");
  if (rail && !district.logistics.railway() && !peer(o.author)?.railway) return t("deals.railNeeded");
  if (buying) {
    if (stock().Money * 100 + 1e-7 < cents * (direct ? o.units : 1)) return t("deals.lowFunds");
    if (direct && stock()[o.good] + o.units > district.capacity()) return t("deals.lowSpace");
  } else if (direct && stock()[o.good] < o.units) return t("deals.lowStock");
  return "";
};

type NoticeProps = { offer: Contract; featured: boolean; counter: boolean; setCounter: (open: boolean) => void };
function Reply(props: NoticeProps) {
  const o = () => props.offer;
  const hire = () => o().side === "hire",
    buying = () => o().side === "sale";
  const [endpoint, pick] = createSignal("");
  onCleanup(() => {
    if (props.counter) props.setCounter(false);
  });
  const [value, ask] = createSignal((o().cents / 100).toFixed(2));
  const choices = createMemo(() => points(buying() ? "buy" : "sale", o().good), [], { equals: sameOptions });
  const at = () => (hire() || !choices().some((p) => p.value === endpoint()) ? null : lot(endpoint()));
  const direct = () => !hire() && at() === null && o().at === null;
  const bid = () => o().bids.find((b) => b.seat === mine());
  const rail = createMemo(() => replyRail(o(), at()));
  const gate = () => {
    const cents = props.counter ? price(value()) : o().cents;
    const current = bid();
    if (props.counter && current?.at === at() && current.cents === cents) return t("deals.sameBid");
    return replyGate(o(), at(), cents, rail());
  };
  return (
    <form
      class="contract-reply"
      onSubmit={(e) => {
        e.preventDefault();
        if (gate()) return;
        if (props.counter) online.deal({ kind: "bid", id: o().id, at: at(), cents: price(value()) });
        else online.deal({ kind: "accept", id: o().id, at: at() });
        if (props.counter) props.setCounter(false);
      }}
    >
      <div class="contract-row">
        <Show when={!hire()}>
          <Field label={t(buying() ? "deals.to" : "deals.from")}>
            <Select value={String(at() ?? "")} options={choices()} onChange={(e) => pick(e.currentTarget.value)} />
          </Field>
        </Show>
        <Show when={props.counter}>
          <Field label={t(hire() ? "deals.perBatch" : "deals.perUnit")}>
            <TextInput
              type="number"
              inputmode="decimal"
              min={hire() ? district.council.wageFactor() : 0.01}
              max="10000"
              step=".01"
              required
              value={value()}
              onInput={(e) => ask(e.currentTarget.value)}
            />
          </Field>
        </Show>
        <Button
          type="submit"
          variant={!gate() && props.featured ? "primary" : "secondary"}
          size="sm"
          disabled={!!gate()}
        >
          {t(props.counter ? "deals.sendBid" : hire() || direct() ? `deals.accept.${o().side}` : "deals.connect")}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => props.setCounter(!props.counter)}>
          {t(props.counter ? "city.cancel" : "deals.counter")}
        </Button>
      </div>
      <small classList={{ "text-warning": !!gate() }}>
        {gate() ||
          (rail()
            ? t("deals.rail", { count: rail()!.cycles })
            : t(hire() ? "deals.takeHelp" : direct() ? "deals.direct" : "deals.transport"))}
      </small>
      <Show when={bid()}>
        {(b) => (
          <div class="contract-row">
            <b>{t("deals.bid", { name: name(mine()), amount: cost(b().cents) })}</b>
            <Button type="button" size="sm" onClick={() => online.deal({ kind: "withdraw", id: o().id })}>
              {t("deals.withdraw")}
            </Button>
          </div>
        )}
      </Show>
    </form>
  );
}

function Notice(props: Inspect & NoticeProps) {
  const o = () => props.offer,
    own = () => o().author === mine(),
    involved = () => own() || o().other === mine();
  const Icon = props.offer.side === "hire" ? BriefcaseBusiness : props.offer.side === "sale" ? Factory : HandCoins;
  const deadline = () => {
    const count = Math.max(0, o().until - book().cycle);
    if (count === 1) return t(o().other ? "deals.stallOne" : "deals.untilOne");
    return t(o().other ? "deals.stall" : "deals.until", { count });
  };
  const route = (seat: Seat, at: number | null) => (
    <Show
      when={at !== null && trained(ProgressionNode.Entrepreneur)}
      fallback={
        <span>
          {name(seat)} · {place(seat, at)}
        </span>
      }
    >
      <Button type="button" size="sm" variant="ghost" onClick={() => props.inspect(at!)}>
        <MapPin size={14} />
        {name(seat)} · {place(seat, at)}
      </Button>
    </Show>
  );
  return (
    <article class="contract-note" data-deal={o().id}>
      <header>
        <div>
          <span class="contract-badge" data-seat={o().author}>
            <Icon size={20} />
          </span>
          <b>
            {name(o().author)} · {t(`deals.kind.${o().side}`)}
          </b>
        </div>
        <small>{deadline()}</small>
      </header>
      <div class="contract-meta">
        <strong>{total(o())}</strong>
        <b>{t("deals.quote", { amount: cost(o().units * o().cents) })}</b>
      </div>
      <div class="contract-route">
        <Show when={o().side === "buy" && o().other}>
          {(other) => (
            <>
              {route(other(), o().there)}
              <ArrowRight size={14} />
            </>
          )}
        </Show>
        {route(o().author, o().at)}
        <Show when={o().side === "sale" && o().other}>
          {(other) => (
            <>
              <ArrowRight size={14} />
              {route(other(), o().there)}
            </>
          )}
        </Show>
        <Show when={o().side === "hire" && o().other}>
          {(other) => (
            <span>
              <UsersRound size={15} />
              {name(other())}
            </span>
          )}
        </Show>
      </div>
      <Show when={o().other}>
        <div class="contract-meta">
          <strong>{status(o(), o().units)}</strong>
          <small>{t(`deals.cause.${o().cause}`)}</small>
        </div>
        <progress max={o().units} value={o().sent} aria-label={status(o(), o().units)} />
      </Show>
      <Show when={own()}>
        <For each={o().bids}>
          {(bid, index) => (
            <div class="contract-row">
              <strong>{t("deals.bid", { name: name(bid.seat), amount: cost(bid.cents) })}</strong>
              <Show when={o().side !== "hire"}>
                <small>{place(bid.seat, bid.at)}</small>
              </Show>
              <Button
                size="sm"
                variant={props.featured && index() === 0 ? "primary" : "secondary"}
                attention={props.featured && index() === 0 ? "ready" : undefined}
                onClick={() => online.deal({ kind: "award", id: o().id, bid: bid.id })}
              >
                {t("deals.award")}
              </Button>
            </div>
          )}
        </For>
      </Show>
      <Show
        when={involved()}
        fallback={
          <Show when={!o().other && canReply(o())}>
            <Reply {...props} />
          </Show>
        }
      >
        <div class="contract-row">
          <Button size="sm" onClick={() => online.deal({ kind: "cancel", id: o().id })}>
            {t(o().other ? "deals.end" : "deals.cancel")}
          </Button>
          <Show when={o().other && o().side !== "hire"}>
            <small>{t("deals.routeHelp")}</small>
          </Show>
        </div>
      </Show>
    </article>
  );
}

export function ContractShift() {
  return (
    <Show when={online.seat() && book().offers.find((o) => o.side === "hire" && o.other === online.seat())}>
      {(o) => (
        <section class="work-invite contract-shift">
          <h3>
            <BriefcaseBusiness size={19} />
            {t("deals.activeJob", { name: name(o().author) })}
          </h3>
          <p>
            {place(o().author, o().at)} · {total(o())}
          </p>
          <b>
            {status(o(), o().units)} · {t(`deals.cause.${o().cause}`)}
          </b>
          <small>{t("deals.onDuty")}</small>
          <div>
            <Button size="sm" onClick={() => online.deal({ kind: "cancel", id: o().id })}>
              {t("deals.end")}
            </Button>
          </div>
        </section>
      )}
    </Show>
  );
}

const exchangeTypes = ["reference", "lesson"] as const;
const exchangeTitle = (kind: (typeof exchangeTypes)[number], subject: Subject) =>
  t(`deals.${kind}.${subject.tree}`) + " · " + subjectName(subject);

function KnowledgeExchange() {
  const school = district.academy;
  const courses = () => (trained(ProgressionNode.Teaching) ? teachingSubjects.filter(district.knows).length : 0);
  return (
    <details class="contract-trucks contract-library">
      <summary>
        <BookOpen size={16} /> {t("deals.exchange")}
      </summary>
      <div>
        <strong>
          {t("deals.listings", { publications: founderStats(district.state()).publications, lessons: courses() })}
        </strong>
        <small class="block">{t("deals.sellerHelp")}</small>
      </div>
      <For each={exchangeTypes}>
        {(kind) => {
          const [picked, pick] = createSignal("");
          const options = kind === "lesson" ? teachingSubjects : subjects;
          const missing = createMemo(() => options.filter((subject) => !district.knows(subject)));
          const catalog = createMemo(
            () => {
              const owned = kind === "lesson" ? school().lessons : school().references;
              return online.peers().flatMap((p) => {
                const offered = p.catalog[kind];
                if (!offered || (kind === "lesson" && !p.online)) return [];
                return missing()
                  .filter((subject) => hasSubject(offered, subject) && !hasSubject(owned, subject))
                  .map((subject) => ({
                    author: p.seat,
                    subject,
                    value: [p.seat, subject.tree, subject.id].join("/"),
                    label: exchangeTitle(kind, subject) + " · " + name(p.seat),
                  }));
              });
            },
            [],
            { equals: sameOptions },
          );
          const current = () => catalog().find((row) => row.value === picked()) ?? catalog()[0];
          return (
            <Show when={current()} fallback={<small>{t(`deals.none.${kind}`)}</small>}>
              {(offer) => {
                const fee = () => exchangeFee(kind, offer().subject);
                const blocked = () => stock().Money < fee();
                return (
                  <>
                    <div class="contract-row">
                      <Field label={t(`deals.catalog.${kind}`)}>
                        <Select
                          options={catalog()}
                          value={offer().value}
                          onChange={(e) => pick(e.currentTarget.value)}
                        />
                      </Field>
                      <Button
                        size="sm"
                        disabled={blocked() || online.busy()}
                        onClick={() => online.deal({ kind, author: offer().author, subject: offer().subject })}
                      >
                        {t(`deals.buy.${kind}`, { amount: formatMoney(fee()) })}
                      </Button>
                    </div>
                    <small>{t(`deals.help.${kind}`, { name: name(offer().author) })}</small>
                    <Show when={blocked()}>
                      <small class="text-warning">{t("deals.lowFunds")}</small>
                    </Show>
                  </>
                );
              }}
            </Show>
          );
        }}
      </For>
    </details>
  );
}

export function Gazette() {
  const [project, select] = createSignal<VentureKind>("canal");
  const [note, write] = createSignal("");
  const venture = () => book().venture;
  const kind = () => venture()?.project ?? project();
  const remaining = () => targets[kind()] - (venture()?.funded ?? 0);
  const charge = (amount: number) => Math.min(amount, remaining());
  const founders = createMemo(() =>
    [
      ...online.peers(),
      {
        seat: mine(),
        name: actor.meta.name(),
        online: true,
        isChair: online.chair() === mine(),
        ...founderStats(district.state()),
      },
    ].sort(
      (a, b) => b.earned - a.earned || b.deliveries - a.deliveries || seats.indexOf(a.seat) - seats.indexOf(b.seat),
    ),
  );
  const owed = () => founders().reduce((sum, f) => sum + (venture()?.pledges[f.seat] ?? 0), 0);
  const submit = () => {
    if (!note().trim()) return;
    online.deal({ kind: "note", text: note() });
    write("");
  };
  return (
    <section class="gazette">
      <header class="contract-meta">
        <h2>
          <Newspaper size={23} />
          {t("gazette.title")}
        </h2>
        <small>{t("gazette.cycle", { cycle: book().cycle })}</small>
      </header>
      <table>
        <thead>
          <tr>
            <For each={["founder", "earned", "deliveries", "plots", "publications"] as const}>
              {(column) => <th scope="col">{t(`gazette.${column}`)}</th>}
            </For>
          </tr>
        </thead>
        <tbody>
          <For each={founders()}>
            {(f) => (
              <tr>
                <th scope="row">
                  <span class="contract-badge" data-seat={f.seat}>
                    {f.name}
                  </span>
                  <small class="block">
                    {t(f.online ? "partners.online" : "partners.away")}
                    {f.isChair && " · " + t("gazette.chair")}
                  </small>
                </th>
                <td>{formatMoney(f.earned)}</td>
                <td>{f.deliveries}</td>
                <td>{f.plotsCount}</td>
                <td>{f.publications}</td>
              </tr>
            )}
          </For>
        </tbody>
      </table>
      <div class="gazette-columns">
        <Show when={trained(ProgressionNode.Venture) || venture()}>
          <section class="contract-note">
            <h3>
              <HandCoins size={18} />
              {t("venture.title")}
            </h3>
            <Show
              when={venture()}
              fallback={
                <Select
                  aria-label={t("venture.project")}
                  value={project()}
                  onChange={(e) => select(e.currentTarget.value as VentureKind)}
                  options={ventureKinds.map((value) => ({
                    value,
                    label: t(`venture.${value}`) + " · " + formatMoney(targets[value]),
                  }))}
                />
              }
            >
              {(v) => (
                <>
                  <div class="contract-meta">
                    <b>{t(`venture.${v().project}`)}</b>
                    <strong>
                      {formatMoney(v().funded)} / {formatMoney(targets[kind()])}
                    </strong>
                  </div>
                  <progress aria-label={t("venture.title")} value={v().funded} max={targets[kind()]} />
                  <small>{t("venture.by", { name: name(v().author) })}</small>
                  <div class="contract-row">
                    <For each={seats}>
                      {(seat) => (
                        <Show when={v().pledges[seat]}>
                          {(amount) => (
                            <small class="contract-badge" data-seat={seat}>
                              {name(seat)} · {formatMoney(amount())}
                            </small>
                          )}
                        </Show>
                      )}
                    </For>
                  </div>
                </>
              )}
            </Show>
            <small>{t(`venture.${kind()}.reward`)}</small>
            <Show
              when={venture()?.until}
              fallback={
                <Show when={trained(ProgressionNode.Venture)}>
                  <div class="contract-row">
                    <For each={pledges.filter((amount, i) => amount <= remaining() || (i === 0 && remaining() > 0))}>
                      {(amount) => (
                        <Button
                          size="sm"
                          disabled={stock().Money < charge(amount)}
                          onClick={() =>
                            online.deal(
                              venture()
                                ? { kind: "pledge", amount }
                                : { kind: "venture", project: project(), pledge: amount },
                            )
                          }
                        >
                          {t(venture() ? "venture.add" : "venture.open", { amount: "$" + charge(amount) })}
                        </Button>
                      )}
                    </For>
                    <Show when={venture()?.author === mine()}>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={actor.inventory.circulation.balance("industry") < owed()}
                        onClick={() => online.deal({ kind: "cancelVenture" })}
                      >
                        {t("venture.cancel")}
                      </Button>
                    </Show>
                  </div>
                </Show>
              }
            >
              {(until) => (
                <strong class="text-success">
                  {t("venture.active", { cycles: Math.max(0, until() - book().cycle) })}
                </strong>
              )}
            </Show>
          </section>
        </Show>
        <section class="contract-note">
          <h3>
            <Mail size={18} />
            {t("gazette.notes")}
          </h3>
          <form
            class="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <TextInput
              class="min-w-0"
              aria-label={t("gazette.notes")}
              maxlength={120}
              value={note()}
              placeholder={t("gazette.placeholder")}
              onInput={(e) => write(e.currentTarget.value)}
            />
            <Button type="submit" class="shrink-0" size="sm" disabled={!note().trim()}>
              {t("gazette.send")}
            </Button>
          </form>
          <ol class="m-0 grid max-h-45 list-none gap-3 overflow-y-auto p-0">
            <For each={book().notes}>
              {(n) => (
                <li>
                  <div class="contract-meta">
                    <b class="contract-badge" data-seat={n.seat}>
                      {name(n.seat)}
                    </b>
                    <small>#{n.cycle}</small>
                  </div>
                  {n.text}
                </li>
              )}
            </For>
          </ol>
        </section>
      </div>
    </section>
  );
}

export type ContractFilter = { seat: Seat; at: number };
export function Contracts(
  props: Inspect & {
    filter: ContractFilter | null;
    clear: () => void;
    quiet: boolean;
    onComposing: (active: boolean) => void;
  },
) {
  const matches = (o: Contract | ContractsState["history"][number]) => {
    const f = props.filter;
    return !f || ("at" in o && ((o.author === f.seat && o.at === f.at) || (o.other === f.seat && o.there === f.at)));
  };
  const history = createMemo(() => book().history.filter(matches));
  const loads = createMemo(() =>
    book().loads.filter(
      (load) =>
        !props.filter ||
        book().offers.some((o) => o.id === load.deal && matches(o)) ||
        history().some((o) => o.id === load.deal),
    ),
  );
  let board!: HTMLElement;
  const [view, setView] = createSignal<(typeof views)[number]>("open");
  const [form, setForm] = createSignal<"post" | number | null>(null);
  const editing = () => form() === "post";
  const idle = () => form() === null && !props.quiet;
  createEffect(() => props.onComposing(form() !== null));
  onCleanup(() => props.onComposing(false));
  const open = createMemo(() => book().offers.filter((o) => !o.other && matches(o)));
  const live = createMemo(() => book().offers.filter((o) => o.other && matches(o)));
  const counts = createMemo(() => ({ open: open().length, live: live().length, history: history().length }));
  const panes = createMemo(
    () =>
      views.map((value) => ({
        value,
        label: options(value) + " · " + counts()[value],
      })),
    [],
    { equals: sameOptions },
  );
  const rows = createMemo(() => (view() === "open" ? open() : live()).map((o) => o.id));
  const featuredId = createMemo(() => {
    if (!idle() || view() !== "open") return;
    return open().find((o) => (o.author === mine() ? o.bids.length > 0 : canReply(o) && !replyGate(o, null, o.cents)))
      ?.id;
  });
  createEffect(
    on(
      () => props.filter,
      (filter) => {
        if (!filter) return;
        setView(views.find((v) => counts()[v]) ?? "open");
        board.scrollIntoView({ block: "start" });
      },
    ),
  );
  const latest = () => {
    const r = book().history[0];
    return r && "subject" in r && (r.author === mine() || r.other === mine()) ? r : null;
  };
  return (
    <section class="contract-board" ref={board}>
      <header>
        <div>
          <h2>
            <ClipboardList size={23} />
            {t("deals.title")}
            <Hint label={t("deals.title")}>{t("deals.subtitle")}</Hint>
          </h2>
        </div>
        <Button
          size="sm"
          variant={editing() ? "ghost" : idle() && !featuredId() ? "primary" : "secondary"}
          onClick={() => setForm(editing() ? null : "post")}
        >
          <Show when={editing()} fallback={<Plus size={16} />}>
            <X size={16} />
          </Show>
          {t(editing() ? "deals.discard" : "deals.post")}
        </Button>
      </header>
      <Show when={props.filter}>
        {(f) => (
          <div class="contract-row">
            <b>
              {name(f().seat)} · {place(f().seat, f().at)}
            </b>
            <Button size="sm" onClick={props.clear}>
              {t("deals.showAll")}
            </Button>
          </div>
        )}
      </Show>
      <Show when={editing()}>
        <Posting
          quiet={props.quiet}
          finish={() => {
            setForm(null);
            props.clear();
            setView("open");
          }}
        />
      </Show>
      <Radio value={view()} onChange={setView} options={panes()} />
      <Show when={view() === "open" && !editing() && !props.filter}>
        <KnowledgeExchange />
        <Show when={latest()}>
          {(r) => (
            <small role="status">
              {t("deals.exchangePaid", {
                buyer: name(r().other!),
                title: exchangeTitle(r().side, r().subject),
                author: name(r().author),
                amount: cost(r().paid),
              })}
            </small>
          )}
        </Show>
      </Show>
      <Show
        when={view() === "history"}
        fallback={
          <Show when={rows().length} fallback={<p class="contracts-empty">{t(`deals.empty.${view()}`)}</p>}>
            <For each={rows()}>
              {(id) => (
                <Show when={book().offers.find((o) => o.id === id)}>
                  {(o) => (
                    <Notice
                      offer={o()}
                      featured={id === featuredId() || (!props.quiet && form() === id)}
                      counter={form() === id}
                      setCounter={(open) => setForm(open ? id : null)}
                      inspect={props.inspect}
                    />
                  )}
                </Show>
              )}
            </For>
          </Show>
        }
      >
        <Show when={history().length} fallback={<p class="contracts-empty">{t("deals.empty.history")}</p>}>
          <For each={history()}>
            {(record) => (
              <div class="contract-receipt">
                <div>
                  <b>
                    {name(record.author)}
                    {record.other && " · " + name(record.other)}
                  </b>
                  <small>
                    {record.side === "venture" ? (
                      t(`venture.${record.project}`)
                    ) : "subject" in record ? (
                      exchangeTitle(record.side, record.subject)
                    ) : (
                      <>
                        {t(`deals.kind.${record.side}`)} · {record.sent}{" "}
                        {record.side === "hire" ? t("deals.jobs") : product(record.good)}
                      </>
                    )}
                  </small>
                </div>
                <small>{t(`deals.outcome.${record.outcome}`)}</small>
                <strong>{cost(record.paid)}</strong>
              </div>
            )}
          </For>
        </Show>
      </Show>
      <Show when={loads().length}>
        <details class="contract-trucks">
          <summary>
            {loads().some((l) => l.trip.kind === "rail") ? <TrainFront size={17} /> : <Truck size={17} />}
            {t("deals.shipments")} · {loads().length}
          </summary>
          <For each={loads()}>
            {(load) => {
              const { buyer, at, trip } = load;
              const left = () => arrival(load) - book().cycle;
              return (
                <div class="contract-meta">
                  <b>
                    {t("deals.cargo", {
                      units: trip.units,
                      name: product(trip.good!),
                      buyer: name(buyer) + " · " + place(buyer, at),
                    })}
                  </b>
                  <small>
                    {t(`deals.leg.${trip.kind}`)} ·{" "}
                    {left() <= 0
                      ? t("deals.hold")
                      : left() === 1
                        ? t("deals.etaOne")
                        : t("deals.eta", { count: left() })}
                  </small>
                </div>
              );
            }}
          </For>
        </details>
      </Show>
    </section>
  );
}
