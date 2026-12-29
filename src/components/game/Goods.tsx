import { ProgressionNode as N } from "../../progression/data";
import { Residents } from "./Residents";
import { createMemo, createSignal, For, onCleanup, onMount, Show, type Signal } from "solid-js";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChartLine,
  Gavel,
  Store,
  UsersRound,
  ChevronDown,
  Flame,
  Snowflake,
  Truck,
} from "lucide-solid";
import { cycleMs, goods, type Good } from "../../economy/district";
import { items, type Item } from "../../economy/fabrication";
import { Resource } from "../../economy/inventory";
import { t } from "../../i18n/game";
import { actor, district, time } from "../../routes/game/state";
import { Button } from "../../ui-kit/Button";
import { Hint } from "../../ui-kit/Hint";
import { TextInput } from "../../ui-kit/TextInput";
import { Field } from "../../ui-kit/Field";
import { Radio } from "../../ui-kit/Radio";
import { DispatchOffice } from "./Workplace";
import { MarketHall } from "./MarketHall";
import { subviewAttention } from "./attention";
import { TradeDesk } from "./TradeDesk";
import { goodIcons } from "./EconomyBody";
import { knownProduct } from "./workshop";
import { Panel } from "../../ui-kit/Panel";
import { formatMoney, formatPriceChange } from "./format";
import "./operations.css";

const trained = actor.progression.isComplete;
const { resources, circulation } = actor.inventory;
const routeSize = () => district.depots() * district.exportRate();
type RouteProps = { good: Good; editingRoute: Signal<Good | null>; quiet: boolean };
function Route(props: RouteProps) {
  const g = props.good;
  const rule = () => district.state().routes[g];
  const [editingRoute, setEditingRoute] = props.editingRoute;
  onCleanup(() => {
    if (editingRoute() === g) setEditingRoute(null);
  });
  const [reserve, setReserve] = createSignal(12);
  const [floor, setFloor] = createSignal(0);
  const edit = () => {
    setReserve(rule()?.reserve ?? 12);
    setFloor(rule()?.floor ?? 0);
    setEditingRoute(g);
  };
  const projection = createMemo(() => {
    const current = rule();
    if (!current) return "";
    const count = Math.min(routeSize(), Math.floor(resources()[g] - current.reserve));
    if (count <= 0) return t("ops.reserved");
    const quote = district.quoteTrade(g, count, "route");
    return quote.units
      ? t("ops.projected", { units: quote.units, price: formatMoney(quote.price) })
      : t("ops.priceLow");
  });
  const valid = () => Number.isInteger(reserve()) && reserve() >= 0 && floor() >= 0;
  const apply = () => {
    district.setRoute(g, { reserve: reserve(), floor: floor() });
    setEditingRoute(null);
  };
  return (
    <div class="freight-rule" classList={{ shipping: !!rule() }}>
      <Truck size={18} aria-hidden="true" />
      <Show
        when={editingRoute() === g}
        fallback={
          <>
            <Show when={rule()}>
              {(current) => (
                <small>
                  {t("city.reserve")} {current().reserve} · {t("city.floor")} {formatMoney(current().floor)}
                  <span>{projection()}</span>
                </small>
              )}
            </Show>
            <div class="freight-direct">
              <Button size="sm" variant="ghost" onClick={edit}>
                {t(rule() ? "city.edit" : "city.auto")}
              </Button>
              <Show when={rule()}>
                <Button size="sm" onClick={() => district.setRoute(g, null)}>
                  {t("city.stop")}
                </Button>
              </Show>
            </div>
          </>
        }
      >
        <Field label={t("city.reserve")}>
          <TextInput
            type="number"
            min={0}
            step={1}
            value={reserve()}
            onInput={(e) => setReserve(e.currentTarget.valueAsNumber)}
          />
        </Field>
        <Field label={t("city.floor")}>
          <TextInput
            type="number"
            min={0}
            step={0.01}
            value={floor()}
            onInput={(e) => setFloor(e.currentTarget.valueAsNumber)}
          />
        </Field>
        <div class="freight-direct">
          <Button
            size="sm"
            variant={valid() && !props.quiet ? "primary" : "secondary"}
            disabled={!valid()}
            onClick={apply}
          >
            {t("ops.apply")}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setEditingRoute(null)}>
            {t("city.cancel")}
          </Button>
        </div>
      </Show>
    </div>
  );
}

function createReceipt() {
  const [receipt, setReceipt] = createSignal("");
  let timeout: number;
  onCleanup(() => window.clearTimeout(timeout));
  const announce = (message: string) => {
    setReceipt(message);
    window.clearTimeout(timeout);
    timeout = window.setTimeout(() => setReceipt(""), 2600);
  };
  return { receipt, announce };
}

function Commodity(props: RouteProps & { lot: number; inspectBid: (good: Good) => void }) {
  const g = props.good;
  const [editingRoute] = props.editingRoute;
  const Icon = goodIcons[g];
  const stock = () => Math.floor(resources()[g]);
  const hot = () => district.event().good === g;
  const bid = createMemo(() =>
    trained(N.Barter) && district.state().auction.book.samples.length >= 2
      ? district.auction.desk.tape({ give: g, take: Resource.Money })
      : null,
  );
  const inbound = createMemo(() => {
    const d = district.state();
    return d.network.trips.reduce(
      (n, trip) =>
        trip.good === g && (trip.destination === null || d.plots[trip.destination]?.kind === "depot")
          ? n + trip.units
          : n,
      0,
    );
  });
  const sellCount = () => (stock() > 0 ? Math.min(props.lot, stock()) : props.lot);
  const buySpace = () => Math.floor(district.capacity() - resources()[g]);
  const maxBuy = () => Math.min(circulation.available(g), buySpace());
  const buyCount = () => (maxBuy() > 0 ? Math.min(props.lot, maxBuy()) : props.lot);
  const blocked = () => Math.max(0, inbound() - buySpace());
  const loss = createMemo(() => district.spoilage(g));
  const { receipt, announce } = createReceipt();
  const sellOrBuy = (kind: "sale" | "purchase", count: number) => {
    const before = resources()[g];
    const price = district.quoteTrade(g, count, kind).price;
    district.trade(g, count, kind);
    if (resources()[g] !== before) announce(t(`ops.traded.${kind}`, { count, price: formatMoney(price) }));
  };
  return (
    <Panel class="commodity price-row" bodyClass="commodity-body">
      <div class="commodity-row" classList={{ "in-demand": hot() }}>
        <div class="commodity-name">
          <output class="trade-receipt">{receipt()}</output>
          <div class="commodity-medallion">
            <Icon strokeWidth={1.8} size={24} aria-hidden="true" />
          </div>
          <div class="commodity-count">
            <h2>
              {t(`resource.${g}`)}
              <Show when={hot()}>
                <span class="market-surge">
                  <Flame size={13} aria-hidden="true" /> +65%
                </span>
              </Show>
            </h2>
            <strong classList={{ "commodity-full": stock() >= district.capacity() }}>
              {stock()} / {district.capacity()}
            </strong>
            <small class="yard-depth">{t("people.source", { count: circulation.available(g) })}</small>
          </div>
          <Show when={bid()}>
            {(quote) => (
              <Button
                class="commodity-tape"
                size="sm"
                variant="ghost"
                data-fell={quote().change < 0}
                aria-label={t("desk.inspectBid", { item: t(`resource.${g}`), move: formatPriceChange(quote().change) })}
                title={t("desk.inspectBid", { item: t(`resource.${g}`), move: formatPriceChange(quote().change) })}
                onClick={() => props.inspectBid(g)}
              >
                <ChartLine size={15} aria-hidden="true" />
                {formatPriceChange(quote().change)}
              </Button>
            )}
          </Show>
        </div>
        <div class="commodity-quotes">
          <For each={["sale", "purchase"] as const}>
            {(kind) => {
              const selling = kind === "sale";
              const Direction = selling ? ArrowUpRight : ArrowDownLeft;
              const count = selling ? sellCount : buyCount;
              const price = createMemo(() => district.quoteTrade(g, count(), kind).price);
              const disabled = () =>
                selling
                  ? !stock() || circulation.balance("wholesale") < price()
                  : maxBuy() <= 0 || resources().Money < price();
              const featured = () => selling && hot() && !disabled() && editingRoute() === null && !props.quiet;
              return (
                <Button
                  class={kind}
                  size="sm"
                  variant={featured() ? "primary" : "secondary"}
                  attention={featured() ? "ready" : undefined}
                  disabled={disabled()}
                  onClick={() => sellOrBuy(kind, count())}
                >
                  <Direction size={15} aria-hidden="true" />
                  {t(selling ? "city.sell" : "city.buy", { count: count(), price: formatMoney(price()) })}
                </Button>
              );
            }}
          </For>
        </div>
      </div>
      <Show when={inbound()}>
        <small class="commodity-arrival" data-blocked={blocked() > 0}>
          <Truck size={14} aria-hidden="true" />
          {t("desk.arrival", { count: inbound() })}
          <Show when={blocked()}>{t("desk.delay", { count: blocked() })}</Show>
        </small>
      </Show>
      <Show when={loss()?.units}>
        <small class="spoilage">
          <Snowflake size={14} aria-hidden="true" />
          {t("ops.spoilage", {
            count: loss()!.units,
            seconds: Math.max(0, Math.ceil((loss()!.cycle * cycleMs - time.time()) / 1000)),
          })}
        </small>
      </Show>
      <Show when={trained(N.Exports) && district.depots()}>
        <Route good={g} editingRoute={props.editingRoute} quiet={props.quiet} />
      </Show>
    </Panel>
  );
}

function WorkshopMarket(props: { lot: number }) {
  const { fabrication: f } = district;
  const stock = createMemo(() => items.filter((i) => f.lot(i).units && knownProduct(i)));
  const { receipt, announce } = createReceipt();
  const sell = (item: Item, count: number) => {
    const before = f.lot(item).units;
    const amount = formatMoney(f.price(item) * count);
    f.sell(item, count);
    if (f.lot(item).units < before) announce(t("bench.sold", { name: t(`bench.${item}`), count, amount }));
  };
  return (
    <Show when={stock().length || receipt()}>
      <section class="workshop-market">
        <div class="article-title">
          <h2>{t("ops.workshopGoods")}</h2>
          <output class="met">{receipt()}</output>
        </div>
        <Show when={stock().length}>
          <div class="price-board">
            <For each={stock()}>
              {(item) => {
                const lot = () => f.lot(item);
                const quantities = () => {
                  const count = lot().units;
                  return count === 1 ? [1] : props.lot > 1 && props.lot < count ? [1, props.lot, count] : [1, count];
                };
                const hot = () => f.demand() === item;
                return (
                  <Panel class="price-row" bodyClass="commodity-body">
                    <div class="commodity-row" classList={{ "in-demand": hot() }} data-product={item}>
                      <div class="commodity-name">
                        <div class="commodity-count">
                          <h2>
                            {t("bench.batch", { name: t(`bench.${item}`), count: lot().units })}
                            <Show when={hot()}>
                              <span class="market-surge">{t("bench.deal")}</span>
                            </Show>
                          </h2>
                          <strong>{t("bench.grade", { percent: lot().grade })}</strong>
                        </div>
                      </div>
                      <div class="commodity-quotes">
                        <For each={quantities()}>
                          {(count) => (
                            <Button
                              class="sale"
                              size="sm"
                              data-quantity={count}
                              disabled={!f.canSell(item, count)}
                              onClick={() => sell(item, count)}
                            >
                              <ArrowUpRight size={15} aria-hidden="true" />
                              {t(count > 1 && count === lot().units ? "ops.sellAll" : "city.sell", {
                                count,
                                price: formatMoney(f.price(item) * count),
                              })}
                            </Button>
                          )}
                        </For>
                      </div>
                    </div>
                  </Panel>
                );
              }}
            </For>
          </div>
        </Show>
      </section>
    </Show>
  );
}

function Wholesale(props: { inspectBid: (good: Good) => void; quiet: boolean }) {
  const [batch, setBatch] = createSignal(5);
  const [expanded, setExpanded] = createSignal(false);
  const editingRoute = createSignal<Good | null>(null);
  let lot!: HTMLInputElement;
  const seconds = createMemo(() => Math.max(0, Math.ceil((district.untilTide() * cycleMs - time.time()) / 1000)));
  onMount(() => {
    const key = (event: KeyboardEvent) => {
      if (
        event.key !== "l" ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.repeat ||
        document.querySelector("[role=dialog]")
      )
        return;
      if ((event.target as Element).closest("input,textarea,select,[contenteditable]")) return;
      event.preventDefault();
      lot.focus();
      lot.select();
    };
    window.addEventListener("keydown", key);
    onCleanup(() => window.removeEventListener("keydown", key));
  });
  return (
    <>
      <div class="trading-post">
        <b>
          <Flame size={16} aria-hidden="true" />
          {t("city.premium", { item: t(`resource.${district.event().good}`), seconds: seconds() })}
          <Hint label={t("city.goods")}>
            <strong>{t(`city.news.${district.event().name}`)}</strong>
            <p>{t("city.demand")}</p>
            <Show when={trained(N.Exports) && district.depots()}>
              <p>{t("ops.route", { count: routeSize() })}</p>
            </Show>
          </Hint>
        </b>
        <div class="lot-controls">
          <Field label={t("ops.lot")} class="wholesale-lot">
            <TextInput
              ref={lot}
              type="number"
              min={1}
              max={district.capacity()}
              step={1}
              value={batch()}
              aria-keyshortcuts="L"
              onInput={(e) => {
                const amount = e.currentTarget.valueAsNumber;
                if (Number.isInteger(amount) && amount >= 1 && amount <= district.capacity()) setBatch(amount);
              }}
              onBlur={(e) => (e.currentTarget.value = String(batch()))}
            />
          </Field>
          <For each={[1, 5, 10]}>
            {(amount) => (
              <Button
                size="sm"
                active={batch() === amount}
                aria-pressed={batch() === amount}
                onClick={() => setBatch(amount)}
              >
                ×{amount}
              </Button>
            )}
          </For>
        </div>
      </div>

      <div class="price-board">
        <For each={goods}>
          {(g) => (
            <Show when={district.unlocked(g)}>
              <Commodity
                good={g}
                lot={batch()}
                inspectBid={props.inspectBid}
                editingRoute={editingRoute}
                quiet={props.quiet}
              />
            </Show>
          )}
        </For>
      </div>
      <Show when={trained(N.Engineering)}>
        <WorkshopMarket lot={batch()} />
      </Show>
      <Show when={district.state().ledger.length}>
        <div class="market-journal">
          <div class="article-title">
            <h2>{t("city.activity")}</h2>
            <Show when={district.state().ledger.length > 5}>
              <Button size="sm" variant="ghost" aria-expanded={expanded()} onClick={() => setExpanded(!expanded())}>
                {t(expanded() ? "ops.recent" : "ops.older")} <ChevronDown size={16} aria-hidden="true" />
              </Button>
            </Show>
          </div>
          <For each={district.state().ledger.slice(0, expanded() ? 30 : 5)}>
            {(entry) => (
              <div class="entry">
                <small>#{entry.cycle}</small>
                <span>{t(`city.ledger.${entry.kind}`)}</span>
                <b classList={{ met: entry.amount > 0 }}>{formatMoney(entry.amount)}</b>
              </div>
            )}
          </For>
        </div>
      </Show>
    </>
  );
}
const viewIcons = { wholesale: Store, people: UsersRound, desk: ChartLine, network: Truck, hall: Gavel };
export type GoodsView = keyof typeof viewIcons;
export function Goods(props: { inspect: (i: number) => void; view: Signal<GoodsView>; quiet: boolean }) {
  const dispatch = () => trained(N.Entrepreneur) && Object.keys(district.state().network.shops).length >= 2;
  const hasHall = () => trained(N.Auctions);
  const hasDesk = () => trained(N.Barter);
  const [view, setView] = props.view;
  const options = createMemo(() =>
    (["wholesale", "people", "desk", "network", "hall"] as const)
      .filter(
        (v) =>
          v === "wholesale" ||
          (v === "people" ? trained(N.Retail) : v === "network" ? dispatch() : v === "desk" ? hasDesk() : hasHall()),
      )
      .map((value) => {
        const Icon = viewIcons[value];
        return {
          value,
          get badge() {
            return value === "hall" ? subviewAttention.hall() : null;
          },
          get description() {
            return this.badge?.reason;
          },
          label: (
            <>
              <span class="goods-name">{t(`hall.view.${value}`)}</span>
              <span class="goods-short" aria-hidden="true">
                <Icon size={16} />
                {t(`hall.short.${value}`)}
              </span>
            </>
          ),
        };
      }),
  );
  const [selected, setSelected] = createSignal<Good | null>(null);
  let page!: HTMLDivElement;
  const open = (next: GoodsView) => {
    setSelected(null);
    setView(next);
    // The phone's workspace scrolls, while on desktop only its main panel does.
    page.scrollIntoView({ block: "start" });
  };
  const inspectBid = (good: Good) => {
    setSelected(good);
    setView("desk");
  };
  const people = () => view() === "people" && trained(N.Retail);
  const network = () => view() === "network" && dispatch();
  const freight = createMemo(() =>
    district.state().network.trips.reduce((total, t) => (t.good ? total + t.units : total), 0),
  );
  const vacancies = createMemo(
    () =>
      Object.entries(district.state().network.shops).filter(
        ([i, s]) => s.shift === "vacant" && !s.partner?.hire && !district.state().plots[+i]?.paused,
      ).length,
  );
  const [strikeOnPeople, setStrikeOnPeople] = createSignal(false);
  const hall = () => hasHall() && view() === "hall";
  const liveAuction = () => hasHall() && !hall() && district.state().auction.live;
  const liveAuctionPrimary = () => !!liveAuction() && district.auction.canClose() && !props.quiet && !strikeOnPeople();
  const childQuiet = () => props.quiet || liveAuctionPrimary();
  const desk = () => hasDesk() && view() === "desk";
  const outstanding = () => district.state().auction.book.orders.length;
  return (
    <div ref={page} class="city-page operations wholesale">
      <Show when={options().length > 1}>
        <div class="course-picker">
          <Radio
            class="goods-views"
            options={options()}
            value={options().some((option) => option.value === view()) ? view() : "wholesale"}
            onChange={open}
          />
          <div class="goods-notices">
            <Show when={dispatch() && !network() && (freight() || vacancies())}>
              <Button class="commodity-fleet" size="sm" variant="ghost" onClick={() => open("network")}>
                <Truck size={15} aria-hidden="true" />
                {t("desk.fleet", { units: freight(), jobs: vacancies() })}
              </Button>
            </Show>
            <Show when={trained(N.TradeDesk) && outstanding() && !desk()}>
              <Button size="sm" variant="ghost" onClick={() => open("desk")}>
                {t("desk.summary", { count: outstanding() })}
              </Button>
            </Show>
            <Show when={liveAuction()}>
              {(live) => (
                <Button
                  size="sm"
                  variant={liveAuctionPrimary() ? "primary" : "secondary"}
                  attention={liveAuctionPrimary() ? "ready" : undefined}
                  onClick={() => open("hall")}
                >
                  <Gavel size={15} aria-hidden="true" />
                  {t("hall.live", {
                    price: formatMoney(live().bids.at(-1)!.amount),
                    seconds: Math.max(0, Math.ceil((live().closes * cycleMs - time.time()) / 1000)),
                  })}
                </Button>
              )}
            </Show>
          </div>
        </div>
      </Show>
      <Show
        when={hall()}
        fallback={
          <Show
            when={network()}
            fallback={
              <Show
                when={desk()}
                fallback={
                  <Show when={people()} fallback={<Wholesale inspectBid={inspectBid} quiet={childQuiet()} />}>
                    <Residents inspect={props.inspect} quiet={props.quiet} onPrimary={setStrikeOnPeople} />
                  </Show>
                }
              >
                <TradeDesk sell={selected()} quiet={childQuiet()} />
              </Show>
            }
          >
            <DispatchOffice inspect={props.inspect} />
          </Show>
        }
      >
        <MarketHall quiet={childQuiet()} />
      </Show>
    </div>
  );
}
