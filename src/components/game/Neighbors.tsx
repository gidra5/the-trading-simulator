import { Contracts, Gazette, type ContractFilter } from "../../partners/Contracts";
import { online } from "../../partners/online";
import {
  ArrowRight,
  ArrowRightLeft,
  ChevronRight,
  Clock3,
  Factory,
  HandHeart,
  Mail,
  MapPin,
  Sparkles,
  ReceiptText,
  Repeat2,
  PackageCheck,
  Scale,
  Star,
} from "lucide-solid";
import { createEffect, createMemo, createSignal, For, on, Show } from "solid-js";
import { cycleMs, type Good } from "../../economy/district";
import { boroughs, type Borough } from "../../economy/metropolis";
import { intakeRoom, neighborPrice, neighborsByBorough, partnerSides, residents } from "../../economy/neighbors";
import { ProgressionNode } from "../../progression/data";
import { t } from "../../i18n/game";
import { actor, district, time } from "../../routes/game/state";
import { Select } from "../../ui-kit/Select";
import { Button } from "../../ui-kit/Button";
import { Hint } from "../../ui-kit/Hint";
import { formatAmount, formatMoney, signedPercent } from "./format";
import { NeighborPortrait } from "./NeighborPortrait";
import { BoardSeat } from "./BoardSeat";
import { actionableInvoice, localContact } from "./attention";
import "./neighbors.css";

const neighborhood = () => district.state().neighbors;
const activeInvoice = () => {
  const bill = neighborhood().invoice;
  return bill && bill.phase !== "closed" && bill;
};
const activeTender = () => actor.progression.isComplete(ProgressionNode.Fairs) && neighborhood().tender;
const firm = (id: Borough) => neighborhood().firms[id];
const name = (id: Borough) => t(`neighbor.${id}.name`);
const rival = (id: Borough) => t(`neighbor.${id}.firm`);
const chapter = (id: Borough) => ([0, 1, 2, 3, 4] as const)[firm(id).trust];
const item = (g: Good) => t(`resource.${g}`);
const stock = (g: Good) => Math.floor(actor.inventory.resources()[g]);
const canSend = () => {
  const tender = activeTender();
  return !!tender && stock(tender.good) >= 1;
};
const canGive = () => {
  const offer = neighborhood().offer;
  return !!offer && stock(neighborsByBorough[offer.borough].request) >= offer.requested;
};
const canSupply = () => {
  const offer = neighborhood().offer;
  return !!offer?.bid && stock(neighborsByBorough[offer.borough].input) >= offer.units;
};
const deadline = (cycle: number) =>
  t("city.time", { seconds: Math.max(0, Math.ceil((cycle * cycleMs - time.time()) / 1000)) });

export function NeighborhoodGallery() {
  return (
    <div class="neighbor-gallery">
      <For each={boroughs}>
        {(id) => (
          <figure>
            <NeighborPortrait borough={id} />
            <figcaption>{name(id)}</figcaption>
          </figure>
        )}
      </For>
    </div>
  );
}

function Trust(props: { borough: Borough }) {
  return (
    <span class="neighbor-trust" role="img" aria-label={t("neighbor.trust", { trust: firm(props.borough).trust })}>
      <For each={[1, 2, 3, 4]}>
        {(n) => <Star aria-hidden="true" size={14} fill={firm(props.borough).trust >= n ? "currentColor" : "none"} />}
      </For>
    </span>
  );
}

export function NeighborNote(props: { onOpen: () => void }) {
  const attention = () => {
    const bill = neighborhood().invoice;
    return bill && (bill.phase === "default" || bill.phase === "cleared") && bill;
  };
  return (
    <Show
      when={attention()}
      fallback={
        <Show when={neighborhood().offer ?? activeTender()} keyed>
          {(offer) => (
            <Button
              class="neighbor-note"
              variant="ghost"
              onClick={props.onOpen}
              title={t("target" in offer ? "neighbor.tender" : "neighbor.invite")}
            >
              <NeighborPortrait borough={offer.borough} />
              <span>
                <b>{"target" in offer ? t("neighbor.tender") : t("neighbor.mail", { name: name(offer.borough) })}</b>
                <small>
                  {"target" in offer
                    ? rival(offer.borough)
                    : t(`neighbor.${offer.borough}.story.${chapter(offer.borough)}`)}{" "}
                  · {deadline(offer.closes)}
                </small>
              </span>
              <ChevronRight size={17} aria-hidden="true" />
            </Button>
          )}
        </Show>
      }
    >
      {(bill) => (
        <Button class="neighbor-note" variant="ghost" onClick={props.onOpen}>
          <ReceiptText size={22} />
          <span>
            <b>{t(`neighbor.invoice.${bill().phase}`)}</b>
            <small>
              {rival(bill().borough)} · {formatMoney(bill().face)}
            </small>
          </span>
          <ChevronRight size={17} aria-hidden="true" />
        </Button>
      )}
    </Show>
  );
}

function Invoice(props: { primary: boolean }) {
  const otherCreditor = () => {
    const seat = online.creditor();
    return online.seat() && seat !== online.seat() ? seat : null;
  };
  return (
    <Show when={activeInvoice()}>
      {(bill) => {
        const action = () => bill().phase === "default" || bill().phase === "hearing";
        return (
          <section class="neighbor-invoice">
            <div class="line flex-wrap">
              <h2>
                <ReceiptText size={20} />
                {t(`neighbor.invoice.${bill().phase}`)}
              </h2>
              <strong>{formatMoney(bill().face)}</strong>
            </div>
            <b>
              {rival(bill().borough)} · {item(neighborsByBorough[bill().borough].input)} × {bill().units}
            </b>
            <p>
              {t(`neighbor.invoice.${bill().phase}.detail`, {
                count: bill().wait,
                held: formatMoney(bill().held),
                risk: bill().risk,
              })}
            </p>
            <Show when={bill().phase === "hearing" && !bill().wait}>
              <small>{t("neighbor.invoice.recovery")}</small>
            </Show>
            <Show when={otherCreditor()} keyed>
              {(seat) => (
                <small>
                  {t("neighbor.invoice.owner", {
                    name: online.peers().find((p) => p.seat === seat)?.name ?? t(`partners.seat.${seat}`),
                  })}
                </small>
              )}
            </Show>
            <Show when={!otherCreditor() && action()}>
              <div class="neighbor-reply-row">
                <Button size="sm" onClick={() => district.resolveInvoice(bill(), "cash")}>
                  {t("neighbor.invoice.compromise", { amount: formatMoney(bill().held) })}
                </Button>
                <Show when={bill().phase === "default"}>
                  <Button
                    size="sm"
                    variant={props.primary ? "primary" : "secondary"}
                    attention={props.primary ? "urgent" : undefined}
                    onClick={() => district.resolveInvoice(bill(), "petition")}
                  >
                    <Scale size={16} />
                    {t("neighbor.invoice.hearingRequest")}
                  </Button>
                </Show>
              </div>
            </Show>
            <Show when={!otherCreditor() && bill().phase === "cleared"}>
              <Button
                size="sm"
                variant={props.primary ? "primary" : "secondary"}
                attention={props.primary ? "ready" : undefined}
                onClick={() => district.resolveInvoice(bill(), "cash")}
              >
                {t("neighbor.invoice.cash", { amount: formatMoney(bill().held) })}
              </Button>
            </Show>
          </section>
        );
      }}
    </Show>
  );
}

function SupplyTender(props: { primary: boolean }) {
  return (
    <Show when={activeTender()}>
      {(tender) => {
        const good = () => tender().good;
        const progress = () =>
          t("neighbor.progress", {
            item: item(good()),
            delivered: tender().delivered,
            target: tender().target,
          });
        return (
          <section class="neighbor-invoice supply-tender">
            <div class="line flex-wrap">
              <h2>
                <PackageCheck size={21} />
                {t("neighbor.tender")}
              </h2>
              <strong>
                <Clock3 size={16} /> {deadline(tender().closes)}
              </strong>
            </div>
            <div class="line flex-wrap tender-progress">
              <b>{rival(tender().borough)}</b>
              <b>{progress()}</b>
            </div>
            <progress aria-label={progress()} value={tender().delivered} max={tender().target} />
            <p>{t("neighbor.prize", { reward: formatMoney(tender().reward), bonus: formatMoney(tender().bonus) })}</p>
            <div class="neighbor-reply-row">
              <Button
                size="sm"
                variant={props.primary ? "primary" : "secondary"}
                attention={props.primary ? "ready" : undefined}
                disabled={!canSend()}
                onClick={district.deliverTender}
              >
                {t("neighbor.send")}
              </Button>
              <small>{t("neighbor.stock", { count: stock(good()) })}</small>
            </div>
          </section>
        );
      }}
    </Show>
  );
}

function Letter(props: { primary: boolean }) {
  const wait = () => neighborhood().cooldown;
  return (
    <Show
      when={neighborhood().offer}
      keyed
      fallback={
        <div class="neighbor-reply" role="status">
          <Show
            when={neighborhood().last?.decision === "give" && neighborhood().last?.borough}
            fallback={<Mail size={24} aria-hidden="true" />}
          >
            {(id) => <NeighborPortrait borough={id()} />}
          </Show>
          <div>
            <Show when={neighborhood().last} fallback={<b>{t("neighbor.empty")}</b>}>
              {(last) => (
                <>
                  <b>
                    {t(`neighbor.result.${last().decision}`, {
                      name: name(last().borough),
                      firm: rival(last().borough),
                      price: formatMoney(last().amount),
                      item: item(neighborsByBorough[last().borough].request),
                    })}
                  </b>
                  <Show when={last().decision === "give"}>
                    <blockquote>“{t(`neighbor.${last().borough}.reply.${chapter(last().borough)}`)}”</blockquote>
                  </Show>
                  <p>{t("neighbor.days", { count: wait() + 1 })}</p>
                </>
              )}
            </Show>
          </div>
        </div>
      }
    >
      {(offer) => {
        const id = offer.borough;
        const { request, input } = neighborsByBorough[id];
        const givePrimary = () => props.primary && canGive();
        const supplyPrimary = () => props.primary && !canGive();
        const support = () =>
          chapter(id) < 3
            ? t("neighbor.project", { item: item(request) })
            : t(chapter(id) === 3 ? "neighbor.launch" : "neighbor.repeat", { item: item(request) });
        return (
          <article class="neighbor-letter">
            <div class="neighbor-paper">
              <div class="neighbor-photo">
                <NeighborPortrait borough={id} />
              </div>
              <div class="neighbor-letter-body">
                <header>
                  <span>
                    <MapPin size={14} />
                    {t(`borough.${id}`)}
                  </span>
                  <span>
                    <Clock3 size={14} />
                    {deadline(offer.closes)}
                  </span>
                </header>
                <h1>{t(`neighbor.${id}.story.${chapter(id)}`)}</h1>
                <blockquote>“{t(`neighbor.${id}.line.${chapter(id)}`)}”</blockquote>
                <div class="neighbor-byline">
                  <b>{name(id)}</b> · {t(`neighbor.${id}.role`)} <Trust borough={id} />
                </div>
              </div>
            </div>
            <div class="neighbor-options">
              <div>
                <h2>
                  <HandHeart size={20} />
                  {t("neighbor.local")}
                </h2>
                <p>{support()}</p>
                <div class="neighbor-reply-row">
                  <Button
                    size="sm"
                    variant={givePrimary() ? "primary" : "secondary"}
                    attention={givePrimary() ? "ready" : undefined}
                    disabled={!canGive()}
                    onClick={() => district.respond(offer, "give")}
                  >
                    {t("neighbor.give", { amount: offer.requested, item: item(request) })}
                  </Button>
                  <small>{t("neighbor.stock", { count: stock(request) })}</small>
                </div>
              </div>
              <div>
                <h2>
                  <ArrowRightLeft size={18} />
                  {t("neighbor.sell")}
                </h2>
                <p>{t("neighbor.trade", { firm: rival(id), price: formatMoney(offer.bid) })}</p>
                <div class="neighbor-reply-row">
                  <Button
                    size="sm"
                    variant={supplyPrimary() ? "primary" : "secondary"}
                    attention={supplyPrimary() ? "ready" : undefined}
                    disabled={!canSupply()}
                    onClick={() => district.respond(offer, "supply")}
                  >
                    {t("neighbor.deliver", { amount: offer.units, item: item(input) })}
                  </Button>
                  <small>{t("neighbor.stock", { count: stock(input) })}</small>
                </div>
                <Show when={district.creditTerms(offer)}>
                  {(terms) => (
                    <div class="neighbor-credit">
                      <Button
                        size="sm"
                        disabled={stock(input) < offer.units}
                        onClick={() => district.respond(offer, "credit")}
                      >
                        <ReceiptText size={15} />
                        {t("neighbor.invoice.extend", { amount: formatMoney(terms().face) })}
                      </Button>
                      <small>
                        {t("neighbor.invoice.terms", {
                          count: terms().wait,
                          held: formatMoney(terms().held),
                          risk: terms().risk,
                        })}
                      </small>
                    </div>
                  )}
                </Show>
              </div>
            </div>
            <Button class="neighbor-pass" variant="ghost" size="sm" onClick={() => district.respond(offer, "pass")}>
              {t("neighbor.pass")}
            </Button>
          </article>
        );
      }}
    </Show>
  );
}

function PartnerExchange(props: { borough: Borough; quiet: boolean }) {
  const standing = () => district.state().partnerOrders[props.borough];
  const quotes = createMemo(() => ({
    buy: district.partnerQuote(props.borough, "buy"),
    sell: district.partnerQuote(props.borough, "sell"),
  }));
  const primary = () => {
    if (props.quiet || online.seat() || neighborhood().offer || activeInvoice() || activeTender()) return null;
    return partnerSides.find((side) => quotes()[side].maxUnits > 0);
  };
  return (
    <section class="neighbor-exchange">
      <header>
        <h4>{t("neighbor.exchange")}</h4>
        <Hint label={t("neighbor.exchange")}>{t("neighbor.exchange.hint")}</Hint>
      </header>
      <For each={partnerSides}>
        {(side) => {
          const quote = () => quotes()[side];
          const quantity = () => Math.min(5, quote().maxUnits) || 1;
          const automatic = () => standing() === side;
          const available = () => (side === "buy" ? firm(props.borough).stock : intakeRoom(firm(props.borough)));
          return (
            <article>
              <h5>{t(`neighbor.exchange.title.${side}`, { item: item(quote().good), firm: rival(props.borough) })}</h5>
              <p>
                <strong>{formatMoney(quote().unitPrice)}</strong>{" "}
                {t("neighbor.exchange.wholesale", { price: formatMoney(quote().wholesale) })}
              </p>
              <small>{t(`neighbor.exchange.available.${side}`, { count: available() })}</small>
              <div class="neighbor-reply-row">
                <Button
                  size="sm"
                  variant={primary() === side ? "primary" : "secondary"}
                  disabled={!quote().maxUnits}
                  onClick={() => district.partnerTrade(props.borough, side, quantity())}
                >
                  {t(`neighbor.exchange.trade.${side}`, {
                    count: quantity(),
                    price: formatMoney(quantity() * quote().unitPrice),
                  })}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-pressed={automatic()}
                  onClick={() => district.setPartnerOrder(props.borough, automatic() ? null : side)}
                >
                  <Repeat2 size={16} aria-hidden="true" />
                  {t(`neighbor.exchange.auto.${side}`)}
                </Button>
              </div>
            </article>
          );
        }}
      </For>
    </section>
  );
}

type Visit = { inspect: (i: number) => void; quiet: boolean };
function Directory(props: Visit) {
  const [picked, pick] = createSignal<Borough>("riverside");
  const invitation = createMemo(() => neighborhood().offer?.borough);
  createEffect(
    on(invitation, (id) => {
      if (id) pick(id);
    }),
  );
  const stateSite = () => district.state().network.sites.find((s) => s.firm === picked());
  const selected = () => firm(picked());
  const license = () => district.academy().licenses[picked()];
  const plan = () => neighborsByBorough[picked()];
  const impact = (good: () => Good) => (
    <Show when={neighborPrice(neighborhood(), good()) - 1}>
      {(change) => (
        <b classList={{ discount: change() < 0 }}>{t("neighbor.impact", { change: signedPercent(change()) })}</b>
      )}
    </Show>
  );
  const localAreas = () => district.state().metro.open;
  return (
    <section class="neighbor-directory">
      <header>
        <h2>{t("neighbor.directory")}</h2>
        <Hint label={t("neighbor.directory")}>
          <Show when={localAreas().length === 1}>
            <p>{t("neighbor.meet")}</p>
          </Show>
          <p>{t("neighbor.scale")}</p>
          <p>
            {t("neighbor.reaction")}{" "}
            <Show when={district.state().charter}>{(charter) => t(`neighbor.reaction.${charter()}`)}</Show>
          </p>
        </Hint>
      </header>
      <div class="neighbor-picker">
        <For each={localAreas()}>
          {(id) => (
            <Button variant="ghost" size="sm" aria-pressed={id === picked()} onClick={() => pick(id)}>
              <NeighborPortrait borough={id} />
              <span>
                <b>{name(id)}</b>
                <small>{t(`borough.${id}`)}</small>
                <span class="neighbor-status">
                  <Trust borough={id} />
                  <Show when={district.state().partnerOrders[id]}>
                    {(side) => <Repeat2 size={15} role="img" aria-label={t(`neighbor.exchange.auto.${side()}`)} />}
                  </Show>
                </span>
              </span>
            </Button>
          )}
        </For>
      </div>
      <div class="neighbor-stats">
        <Show when={residents(neighborhood(), picked())}>
          {(count) => <span>{t("neighbor.regulars", { count: count() })}</span>}
        </Show>
        <Show when={selected().gifts}>{(count) => <span>{t("neighbor.requests", { count: count() })}</span>}</Show>
        <Show when={selected().trust}>
          <b>{t("neighbor.premium", { percent: selected().trust * 3, item: item(plan().request) })}</b>
        </Show>
        <Show when={selected().festival}>
          <b>
            <Sparkles size={14} />
            {t("neighbor.festival", { count: selected().festival })}
          </b>
        </Show>
      </div>
      <BoardSeat borough={picked()} />
      <div class="neighbor-business">
        <div>
          <h3>
            {rival(picked())} · {t("neighbor.level", { level: selected().level })}
          </h3>
          <Show when={actor.progression.isComplete(ProgressionNode.Entrepreneur) && stateSite()}>
            {(s) => (
              <Button
                size="sm"
                onClick={() => {
                  district.visit(picked());
                  props.inspect(s().i);
                }}
              >
                <MapPin size={14} />
                {t("industry.find")}
              </Button>
            )}
          </Show>
          <Show when={selected().action !== "waiting"}>
            <p>
              {t(`neighbor.action.${selected().action}`, {
                amount: selected().quantity,
                input: item(plan().input),
                output: item(plan().output),
              })}
            </p>
          </Show>
          <small>
            {t("neighbor.funds", { amount: formatMoney(selected().cash) })}
            <Show when={selected().sold}> · {t("neighbor.sold", { count: formatAmount(selected().sold) })}</Show>
            <Show when={selected().deals}> · {t("neighbor.deals", { count: selected().deals })}</Show>
          </small>
          <Show when={neighborhood().invoice}>
            {(bill) => {
              const rating = () => bill().standing[picked()];
              return (
                <small class="block">
                  {t("neighbor.invoice.rating", { score: rating() > 0 ? "+" + rating() : String(rating()) })}
                </small>
              );
            }}
          </Show>
        </div>
        <div class="neighbor-flow">
          <div>
            <small>{t("neighbor.incoming")}</small>
            <strong>{item(plan().input)}</strong>
            <span>{t("neighbor.stored", { amount: selected().raw })}</span>
            {impact(() => plan().input)}
          </div>
          <ArrowRight size={15} />
          <Factory size={26} />
          <ArrowRight size={15} />
          <div>
            <small>{t("neighbor.outgoing")}</small>
            <strong>{item(plan().output)}</strong>
            <span>{t("neighbor.stored", { amount: selected().stock })}</span>
            {impact(() => plan().output)}
          </div>
        </div>
      </div>
      <Show when={selected().active}>
        <PartnerExchange borough={picked()} quiet={props.quiet} />
      </Show>
      <Show
        when={
          actor.progression.isComplete(ProgressionNode.Patents) && selected().active && district.academy().books.length
        }
      >
        <div class="line flex-wrap patent-license">
          <div>
            <strong>
              {t("neighbor.patent")} <Hint label={t("neighbor.patent")}>{t("neighbor.terms")}</Hint>
            </strong>
          </div>
          <Select
            aria-label={t("neighbor.patent")}
            value={license() ?? ""}
            options={[
              ...(license() ? [] : [{ value: "", label: t("neighbor.chooseBook") }]),
              ...district.academy().books.map((value) => ({ value, label: t(`school.tech.${value}`) })),
            ]}
            onChange={(event) => {
              const tech = district.academy().books.find((book) => book === event.currentTarget.value);
              if (tech) district.licensePatent(picked(), tech);
            }}
          />
        </div>
      </Show>
    </section>
  );
}

export function Neighbors(props: Visit & { filter: ContractFilter | null; clear: () => void }) {
  const [composing, setComposing] = createSignal(false);
  const localPrimary = createMemo(() => {
    if (props.quiet || composing() || !localContact()) return;
    if (actionableInvoice()) return "invoice";
    if (canSend()) return "tender";
    if (canGive() || canSupply()) return "letter";
  });
  return (
    <div class="neighbors-page">
      <Show when={online.seat()}>
        <Contracts {...props} quiet={props.quiet || !!localPrimary()} onComposing={setComposing} />
        <Gazette />
      </Show>
      <Show when={localContact()}>
        <Invoice primary={localPrimary() === "invoice"} />
        <SupplyTender primary={localPrimary() === "tender"} />
        <Letter primary={localPrimary() === "letter"} />
      </Show>
      <Directory inspect={props.inspect} quiet={props.quiet} />
    </div>
  );
}
