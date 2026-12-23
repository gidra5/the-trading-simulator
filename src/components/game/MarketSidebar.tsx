import { batch, createEffect, createMemo, createSignal, For, Show, type Component } from "solid-js";
import { CalendarClock, Landmark, Ticket, Wallet } from "lucide-solid";
import { t } from "../../i18n/game";
import type { OrderSide } from "../../market";
import { Button } from "../../ui-kit/Button";
import { Checkbox } from "../../ui-kit/Checkbox";
import { Collapse } from "../../ui-kit/Collapse";
import { Field } from "../../ui-kit/Field";
import { Panel } from "../../ui-kit/Panel";
import { Radio } from "../../ui-kit/Radio";
import { TextInput } from "../../ui-kit/TextInput";
import { formatNumber } from "../../utils";
import { digits, formatAmount, formatMoney } from "./format";
import { exchangeMoney, quotedPrice } from "./exchange";
import { orderKindValues, orderSideValues, type OrderKind } from "./types";
import { openOffers } from "../../partners/exchange";
import { online } from "../../partners/online";
import { actor, market, simulation, time } from "../../routes/game/state";
import { ProgressionNode } from "../../progression/data";
import "./exchange.css";

type TicketKind = OrderKind | "recurring";

// Keep the initial ticket useful on a first paycheck. Live quotes must never
// rewrite a share count the player has already entered.
const lots = [
  { starter: 0.01, presets: [0.001, 0.01, 0.05] },
  { starter: 0.1, presets: [0.01, 0.1, 0.25] },
  { starter: 1, presets: [1, 10, 100] },
];
const shareSizes = (capacity: number) => lots[capacity < 0.1 ? 0 : capacity < 1 ? 1 : 2];
const buySizes = (funds: number) => shareSizes(funds / (market.marketPriceSpread().buy * 1.01));
const suggestedCash = (cash: number) => Math.min(10, Math.floor(cash * 10_000) / 10_000 || cash || 10);

function RecurringBuys() {
  const { account } = actor;
  const previous = account.recurring();
  const [lot, setLot] = createSignal(String(previous?.lot ?? buySizes(account.withdrawable()).starter));
  const [budget, setBudget] = createSignal(String(previous?.budget ?? suggestedCash(account.withdrawable())));
  const [price, setPrice] = createSignal(
    previous ? String(previous.limit) : quotedPrice(market.marketPriceSpread().buy, "buy"),
  );
  const options = () => ({ limit: Number(price()), budget: Number(budget()), lot: Number(lot()) });
  const issue = () => account.recurringIssue(options());
  const remaining = createMemo(() => Math.max(0, Math.ceil(((account.recurring()?.nextAt ?? 0) - time.time()) / 1000)));
  return (
    <div class="broker-auto">
      <strong>
        <CalendarClock size={17} aria-hidden="true" />
        {t("exchange.auto.title")}
      </strong>
      <Show when={account.recurring()}>
        {(plan) => (
          <div class="broker-receipt">
            <div class="line" role="status">
              <b>{t(`exchange.auto.status.${plan().status}`)}</b>
              <Show when={account.recurringActive()}>
                <span>{t("exchange.auto.next", { seconds: remaining() })}</span>
              </Show>
            </div>
            <p>
              {t("exchange.auto.terms", { size: formatAmount(plan().lot), price: formatNumber(plan().limit, digits) })}
            </p>
            <progress aria-label={t("exchange.auto.budget")} value={plan().spent} max={plan().budget} />
            <div class="line flex-wrap">
              <b>
                {t("exchange.auto.spent", { spent: exchangeMoney(plan().spent), budget: exchangeMoney(plan().budget) })}
              </b>
              <span>{t("exchange.auto.summary", { shares: formatAmount(plan().shares), checks: plan().checks })}</span>
            </div>
            <Show when={plan().shares > 0}>
              <p>{t("exchange.auto.average", { price: formatNumber(plan().spent / plan().shares, digits) })}</p>
            </Show>
          </div>
        )}
      </Show>
      <Show
        when={!account.recurringActive()}
        fallback={
          <Button size="sm" onClick={account.cancelRecurring}>
            {t("exchange.auto.stop")}
          </Button>
        }
      >
        <p>{t("exchange.auto.explain", { interval: account.recurringInterval / 1000 })}</p>
        <div class="flex items-end gap-2">
          <Field label={t("exchange.auto.limit")} class="min-w-0 flex-1">
            <TextInput inputMode="decimal" value={price()} onInput={(e) => setPrice(e.currentTarget.value)} />
          </Field>
          <Button size="sm" class="h-9" onClick={() => setPrice(quotedPrice(market.marketPriceSpread().buy, "buy"))}>
            {t("exchange.atQuote")}
          </Button>
        </div>
        <div class="grid grid-cols-2 gap-2">
          <Field label={t("exchange.auto.lot")}>
            <TextInput inputMode="decimal" value={lot()} onInput={(e) => setLot(e.currentTarget.value)} />
          </Field>
          <Field label={t("exchange.auto.budget")}>
            <TextInput inputMode="decimal" value={budget()} onInput={(e) => setBudget(e.currentTarget.value)} />
          </Field>
        </div>
        <Show when={issue()}>{(reason) => <p class="text-warning">{t(`exchange.auto.issue.${reason()}`)}</p>}</Show>
        <Button variant="primary" disabled={!!issue()} onClick={() => account.startRecurring(options())}>
          {t("exchange.auto.start")}
        </Button>
      </Show>
      <p>{t("exchange.auto.conflict")}</p>
    </div>
  );
}

export const MarketSidebar: Component = () => {
  const { inventory, account, progression } = actor;
  const limits = () => progression.isComplete(ProgressionNode.TradingAdvanced);
  const [side, changeSide] = createSignal<OrderSide>("buy");
  const [kind, changeKind] = createSignal<TicketKind>(account.recurringActive() ? "recurring" : "market");
  const [price, setPrice] = createSignal("");
  const cash = () => inventory.resources().Money;
  const funds = () => account.withdrawable() || cash();
  const [size, setSize] = createSignal(String(buySizes(funds()).starter));
  const presets = () =>
    side() === "sell" && account.portfolio().Stock > 0
      ? shareSizes(account.portfolio().Stock).presets
      : buySizes(funds()).presets;
  const [borrow, setBorrow] = createSignal(false);
  const [receipt, setReceipt] = createSignal("");
  const [amount, setAmount] = createSignal(String(suggestedCash(cash() || account.withdrawable())));
  const sideTabs = createMemo(() => orderSideValues.map((value) => ({ value, label: t(`order.side.${value}`) })));
  const kindTabs = createMemo(() =>
    ([...orderKindValues, "recurring"] as const).map((value) => ({ value, label: t(`exchange.ticket.${value}`) })),
  );
  const capacity = () => (account.capacity() === Infinity ? "∞" : formatAmount(account.capacity()));
  const peerOrders = createMemo(() => {
    if (!online.seat()) return null;
    const book = market.orderBook();
    const dealers = simulation.snapshot().ownedOrders.orders;
    const count = (side: OrderSide) =>
      book[side].length - dealers[side].length - account.activeOrders().filter((o) => o.side === side).length;
    return { bids: count("buy"), asks: count("sell") };
  });
  const occupancy = () => t("exchange.slots", { used: account.activeOrders().length, max: capacity() });
  const permit = (bundle: boolean) => {
    const offer = account.offer(bundle);
    if (!offer || !account.buySlots(bundle)) return;
    setReceipt(t("exchange.permitReceipt", { slots: capacity(), price: formatMoney(offer.cost) }));
  };
  const useQuote = () => setPrice(quotedPrice(market.marketPriceSpread()[side()], side()));
  const order = createMemo(() => account.quote(side(), Number(size()), kind() === "limit" ? Number(price()) : null));
  const canTransfer = (available: number) => Number(amount()) > 0 && Number(amount()) <= available;
  const transfer = (action: "deposit" | "withdraw") =>
    batch(() => {
      const deposit = action === "deposit";
      if (!canTransfer(deposit ? cash() : account.withdrawable())) return;
      const value = Number(amount()) * (deposit ? 1 : -1);
      if (!account.addMoney(value)) return;
      setReceipt(t(`exchange.receipt.${action}`, { amount: exchangeMoney(Math.abs(value)) }));
    });
  const closePosition = () => {
    changeKind("market");
    changeSide(account.portfolio().Stock > 0 ? "sell" : "buy");
    setSize(String(Math.abs(account.portfolio().Stock)));
  };
  const submit = () => {
    if (order().issue || (order().borrowing && !borrow())) return;
    const result =
      kind() === "market"
        ? account.placeMarketOrder(side(), Number(size()))
        : account.placeLimitOrder(side(), Number(price()), Number(size()));
    if (!result) return;
    const filled = result.fulfilled
      ? t(`exchange.filled.${side()}`, {
          amount: formatAmount(result.fulfilled),
          price: formatNumber(result.cost / result.fulfilled, digits),
        })
      : "";
    const resting =
      "order" in result && result.order.size > 0
        ? t("exchange.placed", { amount: formatAmount(result.order.size), price: price() })
        : "";
    setReceipt([filled, resting].join(" ").trim());
    setBorrow(false);
  };
  createEffect(() => {
    if (!limits()) changeKind("market");
  });
  createEffect(() => {
    side();
    kind();
    size();
    price();
    setBorrow(false);
  });
  return (
    <div class="broker-desk grid gap-3 p-3">
      <Panel
        title={
          <>
            <Wallet size={16} aria-hidden="true" />
            {t("market.transfer.title")}
          </>
        }
      >
        <div class="grid gap-2">
          <div class="grid grid-cols-2 gap-2" title={t("exchange.transferHint")}>
            <Button
              class="flex-col gap-0! px-1!"
              size="sm"
              disabled={cash() <= 0}
              onClick={() => setAmount(String(cash()))}
            >
              <span class="text-text-secondary">
                {t("exchange.cash")} · {t("exchange.max")}
              </span>
              <span class="font-mono-primary-sm-rg">{exchangeMoney(cash())}</span>
            </Button>
            <Button
              class="flex-col gap-0! px-1!"
              size="sm"
              disabled={account.withdrawable() <= 0}
              onClick={() => setAmount(String(account.withdrawable()))}
            >
              <span class="text-text-secondary">
                {t("exchange.power")} · {t("exchange.max")}
              </span>
              <span class="font-mono-primary-sm-rg">{exchangeMoney(account.withdrawable())}</span>
            </Button>
          </div>
          <div class="flex items-center gap-1">
            <TextInput
              class="min-w-0 flex-1"
              aria-label={t("market.transfer.amount")}
              inputMode="decimal"
              value={amount()}
              onInput={(e) => setAmount(e.currentTarget.value)}
            />
            <Button size="sm" class="px-2!" disabled={!canTransfer(cash())} onClick={() => transfer("deposit")}>
              {t("market.transfer.deposit")}
            </Button>
            <Button
              size="sm"
              class="px-2!"
              disabled={!canTransfer(account.withdrawable())}
              onClick={() => transfer("withdraw")}
            >
              {t("market.transfer.withdraw")}
            </Button>
          </div>
          <Show when={account.portfolio().Stock < 0}>
            <p class="font-body-primary-xs-rg text-warning">{t("exchange.lockedCash")}</p>
          </Show>
          <Show when={account.portfolio().Money < 0}>
            <p class="font-body-primary-xs-rg text-warning">
              {t("exchange.repay", { amount: exchangeMoney(-account.portfolio().Money) })}
            </p>
          </Show>
        </div>
      </Panel>
      <Panel
        title={
          <>
            <Ticket size={16} aria-hidden="true" />
            {t("market.order.placement")}
          </>
        }
        actions={
          <span class="font-mono-primary-xs-rg">
            {t("exchange.position")} {formatAmount(account.portfolio().Stock)}
          </span>
        }
      >
        <div class="grid gap-2">
          <Show when={peerOrders()}>
            {(orders) => (
              <p class="font-body-primary-xs-rg text-text-secondary">{t("exchange.shared.orders", orders())}</p>
            )}
          </Show>
          <Show when={limits()}>
            <Radio
              class="broker-ticket"
              options={kindTabs()}
              value={kind()}
              onChange={(value) => {
                if (value === "limit") useQuote();
                setReceipt("");
                changeKind(value);
              }}
            />
          </Show>
          <Show when={kind() !== "recurring"} fallback={<RecurringBuys />}>
            <div class="flex items-center justify-between gap-1">
              <Radio class="broker-direction" options={sideTabs()} value={side()} onChange={changeSide} />
              <Show when={account.portfolio().Stock !== 0}>
                <Button class="px-1!" size="sm" variant="ghost" onClick={closePosition}>
                  {t("exchange.close")}
                </Button>
              </Show>
            </div>
            <Show when={kind() === "limit"}>
              <p class="font-body-primary-xs-rg text-text-secondary">{t("exchange.limit")}</p>
              <div class="flex items-end gap-2">
                <Field class="min-w-0 flex-1" label={t("market.order.limitPrice")}>
                  <TextInput inputMode="decimal" value={price()} onInput={(e) => setPrice(e.currentTarget.value)} />
                </Field>
                <Button class="h-9" size="sm" onClick={useQuote}>
                  {t("exchange.atQuote")}
                </Button>
              </div>
            </Show>
            <div class="flex items-end gap-2">
              <Field label={t("market.order.size")} class="min-w-0 flex-1">
                <TextInput inputMode="decimal" value={size()} onInput={(e) => setSize(e.currentTarget.value)} />
              </Field>
              <For each={presets()}>
                {(value) => (
                  <Button
                    size="sm"
                    class="px-2! h-9"
                    active={Number(size()) === value}
                    onClick={() => setSize(String(value))}
                  >
                    {value}
                  </Button>
                )}
              </For>
            </div>
            <Show when={order().size > 0}>
              <div class="flex justify-between font-body-primary-sm-rg">
                <span>{t(`exchange.total.${side()}`)}</span>
                <span class="font-mono-primary-sm-rg">{exchangeMoney(order().total)}</span>
              </div>
              <div class="font-body-primary-xs-rg text-text-secondary">
                {t("exchange.fee", { fee: "$" + formatNumber(order().fee, digits) })}
              </div>
              <Show when={order().size < Number(size())}>
                <p class="font-body-primary-xs-rg text-warning">
                  {t("exchange.partial", { amount: formatAmount(order().size) })}
                </p>
              </Show>
            </Show>
            <Show
              when={order().issue}
              fallback={
                <Show when={order().borrowing}>
                  <p class="font-body-primary-xs-rg text-warning">{t("exchange.risk")}</p>
                  <label class="flex items-center gap-2 font-body-primary-sm-rg">
                    <Checkbox checked={borrow()} onChange={(e) => setBorrow(e.currentTarget.checked)} />
                    {t("exchange.borrow")}
                  </label>
                </Show>
              }
            >
              {(issue) => (
                <p class="font-body-primary-xs-rg text-warning">
                  {issue() === "cash" && !account.withdrawable() && cash() > 0
                    ? t("exchange.depositFirst")
                    : issue() === "shares" && !account.portfolio().Stock
                      ? t("exchange.flat")
                      : issue() === "capacity" && online.seat() && account.capacity() === openOffers
                        ? t("exchange.shared.full")
                        : t(`exchange.issue.${issue()}`)}
                </p>
              )}
            </Show>
            <Button variant="primary" disabled={!!order().issue || (order().borrowing && !borrow())} onClick={submit}>
              {t("market.order.place")}
            </Button>
            <Show when={account.liquidationPrice() !== null}>
              <p class="font-body-primary-xs-semi text-danger">
                {t("exchange.liquidation", { price: formatNumber(account.liquidationPrice()!, digits) })}
              </p>
            </Show>
            <Show when={account.recurringActive()}>
              <Button class="broker-running" size="sm" onClick={() => changeKind("recurring")}>
                <CalendarClock size={15} aria-hidden="true" />
                {t(`exchange.auto.status.${account.recurring()!.status}`)}
              </Button>
              <Show when={side() === "sell"}>
                <small class="text-warning">{t("exchange.auto.conflict")}</small>
              </Show>
            </Show>
          </Show>
          <p role="status" class="font-body-primary-xs-rg text-success">
            {receipt()}
          </p>
        </div>
      </Panel>
      <Show when={kind() === "limit" && account.offer(false)}>
        <Collapse
          class="broker-permit"
          title={
            <>
              <Landmark size={15} aria-hidden="true" />
              {occupancy()} · {t("exchange.permit")}
            </>
          }
        >
          <p>{online.seat() ? t("exchange.shared.permit", { count: openOffers }) : t("exchange.permitText")}</p>
          <div class="flex gap-2">
            <For each={[false, true]}>
              {(bundle) => (
                <Show when={account.offer(bundle)}>
                  {(offer) => (
                    <Show when={!bundle || offer().count > 1}>
                      <Button
                        size="sm"
                        class="flex-1 px-2!"
                        disabled={account.withdrawable() < offer().cost}
                        onClick={() => permit(bundle)}
                      >
                        {offer().slots === Infinity
                          ? t("exchange.permitAll", { cost: formatMoney(offer().cost) })
                          : t("exchange.permitOne", { count: offer().slots, cost: formatMoney(offer().cost) })}
                      </Button>
                    </Show>
                  )}
                </Show>
              )}
            </For>
          </div>
        </Collapse>
      </Show>
      <Show when={limits() && account.portfolio().Stock !== 0 && !account.activeOrders().length}>
        <Panel title={t("exchange.plan")}>
          <div class="grid gap-2 font-body-primary-xs-rg">
            <Show
              when={account.exitPlan()}
              fallback={
                <>
                  <p class="text-text-secondary">{t("exchange.planHint")}</p>
                  <Show when={account.recurringActive()}>
                    <p class="text-warning">{t("exchange.auto.conflict")}</p>
                  </Show>
                  <div class="grid grid-cols-3 gap-1">
                    <For each={[2, 5, 10]}>
                      {(percent) => (
                        <Button size="sm" onClick={() => account.watchPosition(percent)}>
                          ±{percent}%
                        </Button>
                      )}
                    </For>
                  </div>
                </>
              }
            >
              {(plan) => (
                <>
                  <span class="font-mono-primary-sm-rg">
                    {formatNumber(plan().low, digits)} – {formatNumber(plan().high, digits)}
                  </span>
                  <p class="text-text-secondary">{plan().triggered ? t("exchange.closing") : t("exchange.armed")}</p>
                  <Button size="sm" onClick={() => account.watchPosition(null)}>
                    {t("exchange.disarm")}
                  </Button>
                </>
              )}
            </Show>
          </div>
        </Panel>
      </Show>
      <Show when={account.activeOrders().length}>
        <Panel title={occupancy()}>
          <div class="broker-orders grid gap-2">
            <For each={account.activeOrders()}>
              {(o) => (
                <div class="flex items-center justify-between gap-2">
                  <div class="font-mono-primary-xs-rg">
                    {t(`order.side.${o.side}`)}{" "}
                    {t("market.activeOrder.amountAtPrice", {
                      amount: formatAmount(o.size),
                      price: formatNumber(o.price, digits),
                    })}
                    <Show when={o.size < o.initialSize}>
                      <p class="text-text-secondary">
                        {t("exchange.remaining", {
                          remaining: formatAmount(o.size),
                          size: formatAmount(o.initialSize),
                        })}
                      </p>
                    </Show>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => {
                      account.cancelActiveOrder(o);
                      setReceipt(t("exchange.canceled"));
                    }}
                  >
                    {t("market.order.cancel")}
                  </Button>
                </div>
              )}
            </For>
          </div>
        </Panel>
      </Show>
      <Show when={limits()}>
        <Collapse class="broker-permit" title={t("exchange.reserves")}>
          <div class="grid gap-2 font-body-primary-xs-rg">
            <div class="flex justify-between gap-2">
              <span>{t("exchange.reserves.cash")}</span>
              <b class="font-mono-primary-xs-rg">{exchangeMoney(account.exchangeBalances().Money)}</b>
            </div>
            <div class="flex justify-between gap-2">
              <span>{t(online.seat() ? "exchange.shared.listed" : "exchange.reserves.stock")}</span>
              <b class="font-mono-primary-xs-rg">
                {formatAmount(
                  online.seat()
                    ? market.orderBook().sell.reduce((sum, o) => sum + o.size, 0)
                    : account.exchangeBalances().Stock,
                )}
              </b>
            </div>
            <p class="text-text-secondary">{t(online.seat() ? "exchange.shared.hint" : "exchange.reserves.hint")}</p>
          </div>
        </Collapse>
      </Show>
    </div>
  );
};
