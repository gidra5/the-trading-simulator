import { batch, createMemo, createSignal, For, Match, Show, Switch } from "solid-js";
import { ArrowLeftRight, Clock3, Gavel, Newspaper, Star } from "lucide-solid";
import { products, catalog, auctionCycles, type Product } from "../../economy/auction";
import { cycleMs, goods, type Good } from "../../economy/district";
import { Resource } from "../../economy/inventory";
import { ProgressionNode } from "../../progression/data";
import { actor, district, time } from "../../routes/game/state";
import { t } from "../../i18n/game";
import { Button } from "../../ui-kit/Button";
import { Hint } from "../../ui-kit/Hint";
import { Checkbox } from "../../ui-kit/Checkbox";
import { Field } from "../../ui-kit/Field";
import { Select } from "../../ui-kit/Select";
import { TextInput } from "../../ui-kit/TextInput";
import { Stock } from "./EconomyBody";
import { formatMoney } from "./format";
import "./market-hall.css";

const { auction, state } = district;
const record = () => state().auction;
const saleDuration = (auctionCycles * cycleMs) / 1000;
const remaining = (cycle: number) => Math.max(0, Math.ceil((cycle * cycleMs - time.time()) / 1000));

function LotPoster(props: { product: Product }) {
  return (
    <svg class="lot-poster" viewBox="0 0 240 110" data-product={props.product} aria-hidden="true">
      <g fill="#f3d09a" opacity=".14">
        <path d="M118 90 14 0h41ZM118 90 80 0h22ZM116 90 126 0h27ZM116 90 179 0h43ZM116 90 240 21v26ZM116 90 0 53V26Z" />
      </g>
      <circle cx="120" cy="59" r="44" fill="#f6c373" />
      <path d="M17 90h206M34 95h172M80 100h80" fill="none" stroke="#ffe0a2" opacity=".65" />
      <ellipse cx="120" cy="90" rx="62" ry="6" fill="#132a35" opacity=".34" />
      <Switch>
        <Match when={props.product === "radio"}>
          <path d="M81 91V52C81 3 158 3 158 52V91Z" fill="#482c2a" />
          <path d="M86 89V53C86 8 153 8 153 53V89Z" fill="#ad5738" />
          <path d="M94 61V51C94 20 145 20 145 51V61Z" fill="#2c3440" stroke="#e5954d" stroke-width="3" />
          <g fill="none" stroke="#df9450" stroke-width="3">
            <path d="M120 32V62M110 33V62M100 39V62M130 33V62M140 39V62" />
            <path d="M91 46Q118 53 148 46" />
          </g>
          <rect x="106" y="67" width="28" height="13" rx="3" fill="#412b31" />
          <rect x="110" y="70" width="20" height="7" fill="#ffe696" />
          <path d="M121 71v5M80 87H160" stroke="#ffba59" stroke-width="2" />
          <path d="M98 73h1m42 0h1" fill="none" stroke="#f3b25d" stroke-width="10" stroke-linecap="round" />
          <path
            d="M69 30q-9 7 0 15m-6-21q-17 14 0 27m108-21q9 7 0 15m6-21q17 14 0 27"
            fill="none"
            stroke="#ffe3a2"
            stroke-width="2"
          />
        </Match>
        <Match when={props.product === "tonic"}>
          <path d="M110 21H129V37Q141 40 141 49V86Q141 92 134 92H103Q96 92 96 86V49Q96 42 110 37Z" fill="#16383e" />
          <path d="M113 20H125V38Q137 43 137 50V86H100V49Q100 43 113 38Z" fill="#426653" />
          <path d="M116 22V39L106 48V84" stroke="#92b579" stroke-width="4" fill="none" />
          <path d="M107 13h24v10h-24z" fill="#703b27" />
          <path d="M109 13h19v7h-19z" fill="#bb7644" />
          <path d="M98 50H139V78L119 83 98 77Z" fill="#f9e3b2" />
          <path d="M118 56q-17 3-7 15 9 10 17-2 5-12-10-13" fill="#be5443" />
          <path d="M118 58q-3-7-10-4 3 6 10 4m1 0q1-8 9-5-3 6-9 5" fill="#517148" />
          <path d="M89 82q-27 4-24-21 25-2 24 21m60-9q-1-26 24-27 1 24-24 27" fill="#263e3f" />
          <circle cx="155" cy="80" r="14" fill="#ed8730" />
          <circle cx="156" cy="80" r="11" fill="#ffefb5" />
          <path d="M158 72q8 1 6 9l-7-1Zm-9 6q0-5 7-6v8Zm0 3 6 1-4 5Zm8 1 7 1-6 5-4-1Z" fill="#e99f44" />
        </Match>
        <Match when={props.product === "chronometer"}>
          <path
            fill="#392f42"
            stroke="#f4ba65"
            stroke-width="2"
            d="M66 89h108v6H66zM77 81h86v8H77zM83 80V43l9-10h56l9 10v37Z"
          />
          <path fill="none" stroke="#ffe2a2" stroke-width="2" d="M70 52h100M66 58h108M73 64h94M79 70h82" />
          <circle cx="120" cy="50" r="37" fill="#222c40" stroke="#ac613d" stroke-width="4" />
          <circle cx="120" cy="50" r="31" fill="#fff0bd" stroke="#eeaa54" stroke-width="3" />
          <circle cx="120" cy="50" r="27" fill="none" stroke="#936437" stroke-dasharray="1 1.827" stroke-width="2" />
          <path
            d="M120 24v6m0 40v6M94 50h6m40 0h6M107 27l2 4M97 37l4 2m38 22 4 2m-10 10-2-4m-24 4 2-4m-12-6 4-2m38-22 4-2m-10-10-2 4"
            stroke="#25354a"
            stroke-width="2.5"
          />
          <path d="m107 39 13 11 17-13" fill="none" stroke="#25354a" stroke-width="3" />
          <path d="m120 50 7 19" stroke="#b53f29" stroke-width="1.5" />
          <circle cx="120" cy="50" r="3" fill="#c16a2d" />
        </Match>
        <Match when={props.product === "pullman"}>
          <path d="M17 89h206M25 92h190" stroke="#f4ca83" stroke-width="2" />
          <path d="M27 81V45Q27 34 40 34h161q12 0 12 11v36Z" fill="#142d34" />
          <path d="M47 34l9-7h128l9 7M32 40h176" fill="#254749" stroke="#e9b568" stroke-width="2" />
          <path fill="#326350" d="M30 43h180v34H30z" />
          <path d="M34 46h13v30H34zm159 0h13v30h-13zM52 45h136v19H52z" fill="#132d35" stroke="#d7a455" />
          <path d="M56 54h128" stroke="#ffdc8d" stroke-width="13" stroke-dasharray="12 7" />
          <path d="M56 50h128" stroke="#fff1bc" stroke-width="4" stroke-dasharray="12 7" />
          <path d="M37 50h7v10h-7zm159 0h7v10h-7zM120 65l9 5-9 5-9-5Z" fill="#ffdb8c" />
          <path d="M51 69h55m28 0h55M56 72h47m34 0h47" stroke="#efbc66" stroke-width="1.5" />
          <path d="M48 82h1m17 0h1m106 0h1m17 0h1" stroke="#142631" stroke-width="13" stroke-linecap="round" />
          <path d="M48 82h19m106 0h19" stroke="#99b8ae" stroke-width="3" />
        </Match>
        <Match when={props.product === "express"}>
          <path
            d="M98 39Q89 33 82 35 71 37 66 30 55 31 53 24 38 25 29 19 42 21 55 16 77 17 81 25 91 23 95 30 101 32Z"
            fill="#ffebbf"
            opacity=".8"
          />
          <path d="M31 49H102V31H119V49H152Q163 49 181 62L206 84H31Z" fill="#1c2f40" />
          <path d="M31 46h122q21 0 42 28H31Z" fill="#c4492e" />
          <path d="M31 43h121q21 0 37 22H31Z" fill="#efe9cb" />
          <path d="M36 50h53M102 50h55" stroke="#1b374a" stroke-dasharray="11 4" stroke-width="8" />
          <path d="M163 48l6 2 11 10h-12Z" fill="#1f3842" />
          <path d="M31 68h161M31 73h164" fill="none" stroke="#ffcb68" stroke-width="2" />
          <path
            d="M45 83h1m17 0h1m27 0h1m17 0h1m28 0h1m17 0h1m17 0h1"
            fill="none"
            stroke="#142e3f"
            stroke-linecap="round"
            stroke-width="13"
          />
          <path d="M42 83h25m21 0h24m23 0h44" fill="none" stroke="#96b9bf" stroke-width="3" />
          <path d="M122 59h40M32 38h61M44 31h30" fill="none" stroke="#efb15c" stroke-width="2" />
          <path d="M185 59l29-10v18l-28-3Z" fill="#fff2b1" opacity=".64" />
          <circle cx="185" cy="61" r="4" fill="#fff6ae" />
        </Match>
      </Switch>
    </svg>
  );
}

type HallProps = { quiet: boolean };
function Catalog(props: HallProps) {
  const [promoted, advertise] = createSignal(false);
  const [reserve, setReserve] = createSignal(false);
  const adCost = () => formatMoney(auction.paperRate());
  return (
    <>
      <div class="article-title">
        <h2>
          {t("hall.next")}
          <Hint label={t("hall.next")}>
            <p>{t("hall.terms", { seconds: saleDuration })}</p>
            <p>
              <strong>{t("hall.ad", { price: adCost() })}</strong> {t("hall.adHint")}
            </p>
            <p>
              <strong>{t("hall.reserve")}</strong> {t("hall.reserveHint")}
            </p>
          </Hint>
        </h2>
        <small>{t("hall.featuredTime", { seconds: remaining(auction.nextShow()) })}</small>
      </div>
      <label class="listing-option paper-ad" classList={{ advertised: promoted() }}>
        <Checkbox checked={promoted()} onChange={(e) => advertise(e.currentTarget.checked)} />
        <span>{t("hall.ad", { price: adCost() })}</span>
        <Show when={promoted() && actor.inventory.resources().Money < auction.paperRate()}>
          <small class="text-warning">
            {t("ops.shortfall", { amount: formatMoney(auction.paperRate() - actor.inventory.resources().Money) })}
          </small>
        </Show>
      </label>
      <label class="listing-option" classList={{ advertised: reserve() }}>
        <Checkbox checked={reserve()} onChange={(e) => setReserve(e.currentTarget.checked)} />
        <span>{t("hall.reserve")}</span>
      </label>
      <div class="auction-lots">
        <For each={products}>
          {(id) => {
            const limited = auction.limited(id);
            const left = () => auction.editions() - record().sold[id];
            const featured = () => auction.featured() === id;
            const canList = () => auction.canList(id, promoted());
            return (
              <article class="auction-lot" classList={{ featured: featured() }}>
                <LotPoster product={id} />
                <div class="lot-copy">
                  <h3>{t(`hall.product.${id}`)}</h3>
                  <div class="catalog-prelude">
                    <Show when={featured()}>
                      <small class="reward">
                        <Star size={13} aria-hidden="true" />
                        {t("hall.feature")}
                      </small>
                    </Show>
                    <Show when={limited}>
                      <small>{t("hall.limit", { left: left(), total: auction.editions() })}</small>
                    </Show>
                  </div>
                  <Stock cargo={catalog[id].cargo} />
                  <div class="auction-price">
                    <small>{t("hall.open")}</small>
                    <b>{formatMoney(auction.opening(id))}</b>
                  </div>
                  <Button
                    size="sm"
                    variant={featured() && canList() && !props.quiet ? "primary" : "secondary"}
                    disabled={!canList()}
                    aria-label={
                      limited && !left()
                        ? t("hall.exhausted")
                        : t("hall.consignmentA11y", { name: t(`hall.product.${id}`) })
                    }
                    onClick={() => auction.list(id, promoted(), reserve())}
                  >
                    <Gavel size={15} aria-hidden="true" />
                    {limited && !left() ? t("hall.exhausted") : t("hall.consignment")}
                  </Button>
                </div>
              </article>
            );
          }}
        </For>
      </div>
    </>
  );
}

function Bidding(props: HallProps) {
  const live = () => record().live!;
  const leader = () => live().bids.at(-1)!;
  return (
    <div class="bidding-floor">
      <div class="live-poster">
        <LotPoster product={live().product} />
        <h3>{t(`hall.product.${live().product}`)}</h3>
        <Show when={live().promoted}>
          <small>
            <Newspaper size={14} aria-hidden="true" />
            {t("hall.adLive")}
          </small>
        </Show>
      </div>
      <div class="current-offer">
        <div class="auction-price">
          <b>{t("hall.leading")}</b>
          <span>
            <Clock3 size={15} aria-hidden="true" />
            {t("hall.time", { seconds: remaining(live().closes) })}
          </span>
        </div>
        <div class="bidding-clock">
          <i style={{ width: Math.min(100, (remaining(live().closes) * 100) / saleDuration) + "%" }} />
        </div>
        <Show when={live().reserve > 0}>
          <strong class={leader().amount >= live().reserve ? "met" : "text-warning"}>
            {t("hall.minimum", { amount: formatMoney(live().reserve) })}
          </strong>
        </Show>
        <div class="offer-calls" aria-live="polite">
          <For each={live().bids.slice(-4).reverse()}>
            {(bid) => (
              <div>
                <span>{t(`hall.bidder.${bid.bidder}`)}</span>
                <b>{formatMoney(bid.amount)}</b>
              </div>
            )}
          </For>
        </div>
        <Show
          when={auction.canClose()}
          fallback={
            <small>
              {leader().amount < live().reserve
                ? t("hall.below")
                : t("hall.wait", { seconds: remaining(live().closes - auctionCycles / 2) })}
            </small>
          }
        >
          <Button
            size="sm"
            variant={props.quiet ? "secondary" : "primary"}
            attention={props.quiet ? undefined : "ready"}
            onClick={auction.close}
          >
            <Gavel size={17} aria-hidden="true" />
            {t("hall.accept", { price: formatMoney(leader().amount) })}
          </Button>
        </Show>
      </div>
    </div>
  );
}

function Barter(props: HallProps) {
  const [give, setGive] = createSignal<Good>(Resource.Food);
  const [take, setTake] = createSignal<Good>(Resource.Tools);
  const [units, setUnits] = createSignal(1);
  const [receipt, setReceipt] = createSignal("");
  const names = createMemo(() => goods.map((value) => ({ value, label: t(`resource.${value}`) })));
  const terms = createMemo(() => auction.quote(give(), take(), units()));
  const barterPrimary = () =>
    !props.quiet && !record().live && terms().status === "ready" && !auction.canList(auction.featured(), false);
  const summary = () =>
    t("hall.swapSummary", {
      count: terms().cost,
      give: t(`resource.${give()}`),
      units: units(),
      take: t(`resource.${take()}`),
    });
  const switchPair = () =>
    batch(() => {
      const held = give();
      setGive(take());
      setTake(held);
    });
  const swap = () => {
    if (terms().status !== "ready") return;
    const before = record().swaps;
    const trade = summary();
    auction.desk.spot({ give: give(), take: take(), units: units() });
    if (record().swaps > before) setReceipt(t("hall.swapped", { trade }));
  };
  return (
    <div class="barter-counter">
      <div class="article-title">
        <h2>
          {t("hall.exchange")}{" "}
          <Hint label={t("hall.exchange")}>
            {t("hall.exchangeHelp", { seconds: (auction.swapCycles() * cycleMs) / 1000 })}
          </Hint>
        </h2>
      </div>

      <div class="barter-goods">
        <Field label={t("hall.give")}>
          <Select options={names()} value={give()} onChange={(e) => setGive(e.currentTarget.value as Good)} />
        </Field>
        <Button variant="icon" aria-label={t("hall.flip")} title={t("hall.flip")} onClick={switchPair}>
          <ArrowLeftRight size={17} aria-hidden="true" />
        </Button>
        <Field label={t("hall.take")}>
          <Select options={names()} value={take()} onChange={(e) => setTake(e.currentTarget.value as Good)} />
        </Field>
        <Field label={t("hall.units")}>
          <TextInput
            type="number"
            step={1}
            min={1}
            max={10}
            value={units() || ""}
            onInput={(e) => setUnits(e.currentTarget.valueAsNumber)}
          />
        </Field>
        <Button
          variant={barterPrimary() ? "primary" : "secondary"}
          disabled={terms().status !== "ready"}
          onClick={swap}
        >
          {t("hall.swap")}
        </Button>
      </div>
      <output class="barter-result">
        <Show when={terms().status === "closed" && receipt()}>
          <span class="met">{receipt()}</span>
        </Show>
        <Show when={!["invalid", "same", "closed"].includes(terms().status)}>
          <b>{summary()}</b>
        </Show>
        <Show when={terms().status !== "ready"}>
          <small>
            {t(`hall.status.${terms().status}`, {
              item: t(`resource.${give()}`),
              seconds: remaining(record().nextSwap),
            })}
          </small>
        </Show>
      </output>
    </div>
  );
}

export function MarketHall(props: HallProps) {
  return (
    <div class="market-hall">
      <Show when={state().charter}>{(charter) => <small class="met">{t(`hall.${charter()}`)}</small>}</Show>
      <div class="auction-price patronage">
        <strong>
          {t("hall.patronage")} · {t("hall.progress", { count: auction.patronage(), total: products.length })}
        </strong>
        <Show
          when={auction.patronage() === products.length}
          fallback={<Hint label={t("hall.patronage")}>{t("hall.goal")}</Hint>}
        >
          <small class="met">{t("hall.bonus")}</small>
        </Show>
      </div>
      <Show when={record().live} fallback={<Catalog {...props} />}>
        <Bidding {...props} />
      </Show>
      <Show when={record().recent.length}>
        <div class="recent-sales">
          <h3>{t("hall.collection")}</h3>
          <For each={record().recent}>
            {(sale) => (
              <div class="auction-price">
                <span>
                  {t("hall.last", { bidder: t(`hall.bidder.${sale.bidder}`), item: t(`hall.product.${sale.product}`) })}
                </span>
                <b class="met">{formatMoney(sale.amount)}</b>
              </div>
            )}
          </For>
        </div>
      </Show>
      <Show when={actor.progression.isComplete(ProgressionNode.Barter)}>
        <Barter {...props} />
      </Show>
    </div>
  );
}
