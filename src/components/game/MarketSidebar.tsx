import { batch, createEffect, createMemo, createSignal, For, on, Show, type Component } from "solid-js";
import { ArrowUp, Bell, CalendarClock, Landmark, Ticket, Wallet, X } from "lucide-solid";
import { Hint } from "../../ui-kit/Hint";
import { t } from "../../i18n/game";
import { limitModes } from "../../economy/account";
import type { OrderSide } from "../../market";
import { Button } from "../../ui-kit/Button";
import { Checkbox } from "../../ui-kit/Checkbox";
import { Collapse } from "../../ui-kit/Collapse";
import { Field } from "../../ui-kit/Field";
import { Panel } from "../../ui-kit/Panel";
import { Radio } from "../../ui-kit/Radio";
import { TextInput } from "../../ui-kit/TextInput";
import { formatNumber, parseDecimal } from "../../utils";
import { digits, formatAmount, formatMoney, exchangeMoney } from "./format";
import { quotedPrice, revealExchange } from "./exchange";
import { orderKindValues, orderSideValues, type OrderKind } from "./types";
import { openOffers, quantity as validBrokerQuantity } from "../../partners/exchange";
import { online } from "../../partners/online";
import { alertDirections, maxPriceAlerts, validAlertPrice, type AlertDirection } from "../../settings/settings";
import { actor, market, settings, simulation, time } from "../../routes/game/state";
import { ProgressionNode } from "../../progression/data";
import { ChallengeProgress } from "./ChallengeProgress";
import "./exchange.css";

type TicketKind = OrderKind | "recurring" | "ladder";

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

function PriceAlerts() {
  const triggeredCount = createMemo(() => settings.priceAlerts().filter((alert) => alert.triggered).length);
  const [direction, setDirection] = createSignal<AlertDirection>("above");
  const [price, setPrice] = createSignal("");
  const quote = () => setPrice(formatNumber(market.midPrice() * (direction() === "above" ? 1.02 : 0.98), digits));
  const canAdd = () => settings.priceAlerts().length < maxPriceAlerts && validAlertPrice(parseDecimal(price()));
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    if (!canAdd()) return;
    settings.addPriceAlert(direction(), parseDecimal(price()));
    setPrice("");
  };
  return (
    <Collapse
      class="broker-permit"
      badge={triggeredCount() ? { tone: "notice", count: triggeredCount() } : null}
      description={triggeredCount() ? t("nav.priceAlert") : undefined}
      title={
        <>
          <Bell size={15} aria-hidden="true" />
          {t("exchange.alert.title")}
          <span class="text-text-secondary">
            {settings.priceAlerts().length}/{maxPriceAlerts}
          </span>
        </>
      }
    >
      <div class="grid gap-2">
        <form class="grid gap-2" onSubmit={submit}>
          <Radio
            class="broker-ticket"
            value={direction()}
            options={alertDirections.map((value) => ({ value, label: t(`exchange.alert.direction.${value}`) }))}
            onChange={setDirection}
          />
          <div class="flex flex-wrap items-end gap-2">
            <Field label={t("exchange.alert.price")} class="min-w-0 flex-1 basis-24">
              <TextInput inputMode="decimal" value={price()} onInput={(e) => setPrice(e.currentTarget.value)} />
            </Field>
            <div class="flex items-center gap-1">
              <Button type="button" size="sm" class="h-9" onClick={quote}>
                {t("exchange.alert.quote")}
              </Button>
              <Hint label={t("exchange.alert.quote")}>{t(`exchange.alert.quoteHint.${direction()}`)}</Hint>
            </div>
          </div>
          <Button type="submit" size="sm" disabled={!canAdd()}>
            {t("exchange.alert.add")}
          </Button>
        </form>
        <For each={settings.priceAlerts()}>
          {(alert) => {
            const name = () => t(`exchange.alert.direction.${alert.direction}`);
            const value = formatNumber(alert.price, digits);
            const status = alert.triggered ? "triggered" : "armed";
            const remove = () => t("exchange.alert.remove", { direction: name(), price: value });
            return (
              <div class="flex items-center gap-2">
                <span class="min-w-0 flex-1 break-words">
                  {name()} <b class="font-mono-primary-xs-rg">{value}</b>
                </span>
                <span class={alert.triggered ? "text-warning" : "text-success"}>
                  {t(`exchange.alert.status.${status}`)}
                </span>
                <Button
                  size="sm"
                  variant="icon"
                  aria-label={remove()}
                  title={remove()}
                  onClick={() => settings.removePriceAlert(alert.id)}
                >
                  <X size={15} aria-hidden="true" />
                </Button>
              </div>
            );
          }}
        </For>
        <Show when={settings.priceAlerts().some((alert) => alert.triggered)}>
          <Button size="sm" onClick={settings.clearTriggeredAlerts}>
            {t("exchange.alert.clear")}
          </Button>
        </Show>
      </div>
    </Collapse>
  );
}

function Schedule(props: { depositFirst: boolean; quiet: boolean }) {
  const { account } = actor;
  const previous = account.recurring();
  const [side, setSide] = createSignal<OrderSide>(previous?.side ?? "buy");
  const [lot, setLot] = createSignal(String(previous?.lot ?? buySizes(account.withdrawable()).starter));
  const [budget, setBudget] = createSignal(String(previous?.budget ?? suggestedCash(account.withdrawable())));
  const [price, setPrice] = createSignal(
    previous ? String(previous.limit) : quotedPrice(market.marketPriceSpread().buy, "buy"),
  );
  const useQuote = () => setPrice(quotedPrice(market.marketPriceSpread()[side()], side()));
  const options = () => ({
    side: side(),
    limit: parseDecimal(price()),
    budget: parseDecimal(budget()),
    lot: parseDecimal(lot()),
  });
  const issue = () => account.recurringIssue(options());
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    if (!issue()) account.startRecurring(options());
  };
  const remaining = createMemo(() => Math.max(0, Math.ceil(((account.recurring()?.nextAt ?? 0) - time.time()) / 1000)));
  return (
    <div class="broker-auto">
      <strong>
        <CalendarClock size={17} aria-hidden="true" />
        {t("exchange.auto.title")}
        <Hint label={t("exchange.auto.title")}>
          <p>{t(`exchange.auto.explain.${side()}`, { interval: account.recurringInterval / 1000 })}</p>
          <p>{t("exchange.auto.conflict")}</p>
        </Hint>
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
              {t(`exchange.auto.terms.${plan().side}`, {
                size: formatAmount(plan().lot),
                price: formatNumber(plan().limit, digits),
              })}
            </p>
            <progress
              aria-label={t(`exchange.auto.budget.${plan().side}`)}
              value={Math.min(plan().budget, plan().side === "buy" ? plan().spent : plan().shares)}
              max={plan().budget}
            />
            <div class="line flex-wrap">
              <b>
                {t(`exchange.auto.spent.${plan().side}`, {
                  spent: exchangeMoney(plan().spent),
                  budget: plan().side === "buy" ? exchangeMoney(plan().budget) : formatAmount(plan().budget),
                })}
              </b>
              <span>{t("exchange.auto.summary", { shares: formatAmount(plan().shares), checks: plan().checks })}</span>
            </div>
            <Show when={plan().shares > 0}>
              <p>
                {t(`exchange.auto.average.${plan().side}`, {
                  price: formatNumber(plan().spent / plan().shares, digits),
                })}
              </p>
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
        <form class="grid" onSubmit={submit}>
          <Radio
            class="broker-ticket"
            value={side()}
            options={orderSideValues.map((value) => ({ value, label: t(`exchange.auto.side.${value}`) }))}
            onChange={(value) => {
              if (value === side()) return;
              setSide(value);
              useQuote();
              const buying = value === "buy";
              const available = buying ? account.withdrawable() : account.portfolio().Stock;
              const starter = (buying ? buySizes(available) : shareSizes(available)).starter;
              setLot(String(starter));
              setBudget(String(buying ? suggestedCash(available) : available > 0 ? available : starter));
            }}
          />
          <div class="flex items-end gap-2">
            <Field label={t(`exchange.auto.limit.${side()}`)} class="min-w-0 flex-1">
              <TextInput inputMode="decimal" value={price()} onInput={(e) => setPrice(e.currentTarget.value)} />
            </Field>
            <Button type="button" size="sm" class="h-9" onClick={useQuote}>
              {t("exchange.atQuote")}
            </Button>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <Field label={t("exchange.auto.lot")}>
              <TextInput inputMode="decimal" value={lot()} onInput={(e) => setLot(e.currentTarget.value)} />
            </Field>
            <Field label={t(`exchange.auto.budget.${side()}`)}>
              <TextInput inputMode="decimal" value={budget()} onInput={(e) => setBudget(e.currentTarget.value)} />
            </Field>
          </div>
          <Show when={issue()}>{(reason) => <p class="text-warning">{t(`exchange.auto.issue.${reason()}`)}</p>}</Show>
          <Button
            type="submit"
            variant={!props.depositFirst && !props.quiet && !issue() ? "primary" : "secondary"}
            disabled={!!issue()}
          >
            {t(`exchange.auto.start.${side()}`)}
          </Button>
        </form>
      </Show>
    </div>
  );
}

export const MarketSidebar: Component<{ quiet: boolean }> = (props) => {
  const { inventory, account, progression } = actor;
  const limits = () => progression.isComplete(ProgressionNode.LimitOrders);
  const advanced = () => progression.isComplete(ProgressionNode.TradingAdvanced);
  const [side, changeSide] = createSignal<OrderSide>("buy");
  const [kind, changeKind] = createSignal<TicketKind>(account.recurringActive() ? "recurring" : "market");
  const [price, setPrice] = createSignal("");
  const [high, setHigh] = createSignal("");
  const [steps, setSteps] = createSignal("2");
  const [mode, setMode] = createSignal<(typeof limitModes)[number]>("gtc");
  const [exitMode, setExitMode] = createSignal<"fixed" | "trailing">("fixed");
  const cash = () => inventory.resources().Money;
  const depositFirst = createMemo(
    () => cash() > 0 && account.portfolio().Money === 0 && account.portfolio().Stock === 0,
  );
  const funds = () => account.withdrawable() || cash();
  const [size, setSize] = createSignal(String(buySizes(funds()).starter));
  const presets = () =>
    side() === "sell" && account.portfolio().Stock > 0
      ? shareSizes(account.portfolio().Stock).presets
      : buySizes(funds()).presets;
  const [borrow, setBorrow] = createSignal(false);
  const [receipt, setReceipt] = createSignal("");
  const [amount, setAmount] = createSignal(String(suggestedCash(cash() || account.withdrawable())));
  let edited = false;
  const useAmount = (value: number) => {
    edited = false;
    setAmount(String(value));
  };
  const sideTabs = createMemo(() => orderSideValues.map((value) => ({ value, label: t(`order.side.${value}`) })));
  const kindTabs = createMemo(() =>
    ([...orderKindValues, "ladder", "recurring"] as const)
      .filter((value) => value !== "ladder" || advanced())
      .filter((value) => value !== "recurring" || progression.isComplete(ProgressionNode.RecurringOrders))
      .map((value) => ({
        value,
        label: t(`exchange.ticket.${value}`),
      })),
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
  const ladder = () =>
    [side(), parseDecimal(price()), parseDecimal(high()), parseDecimal(size()), Number(steps())] as const;
  const order = createMemo(() =>
    kind() === "ladder"
      ? account.quoteLadder(...ladder())
      : account.quote(
          side(),
          parseDecimal(size()),
          kind() === "limit" ? parseDecimal(price()) : null,
          kind() === "limit" ? mode() : "gtc",
        ),
  );
  const canTransfer = (available: number) => {
    const value = parseDecimal(amount());
    return validBrokerQuantity(value) && value <= available;
  };
  createEffect(
    on(
      [depositFirst, cash],
      ([first, available]) => {
        if (first && !edited && !canTransfer(available)) useAmount(suggestedCash(available));
      },
      { defer: true },
    ),
  );
  const depositPrimary = () => !props.quiet && depositFirst() && canTransfer(cash());
  const transfer = (action: "deposit" | "withdraw") =>
    batch(() => {
      const deposit = action === "deposit";
      if (!canTransfer(deposit ? cash() : account.withdrawable())) return;
      const value = parseDecimal(amount()) * (deposit ? 1 : -1);
      if (!account.addMoney(value)) return;
      edited = false;
      setReceipt(t(`exchange.receipt.${action}`, { amount: exchangeMoney(Math.abs(value)) }));
    });
  const closePosition = () => {
    changeKind("market");
    changeSide(account.portfolio().Stock > 0 ? "sell" : "buy");
    setSize(String(Math.abs(account.portfolio().Stock)));
  };
  const canPlace = () => !order().issue && order().size > 0 && (!order().borrowing || borrow());
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    if (!canPlace()) return;
    if (kind() === "ladder") {
      const orders = account.placeLadderOrder(...ladder());
      if (orders) setReceipt(t("exchange.ladder.placed", { steps: orders.length, size: size() }));
      return;
    }
    const result =
      kind() === "market"
        ? account.placeMarketOrder(side(), parseDecimal(size()))
        : account.placeLimitOrder(side(), parseDecimal(price()), parseDecimal(size()), mode());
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
    const canceled =
      kind() === "limit" && mode() === "ioc" && result.fulfilled < parseDecimal(size())
        ? t("exchange.iocCanceled")
        : "";
    setReceipt([filled, resting, canceled].join(" ").trim());
    setBorrow(false);
  };
  createEffect(() => {
    if (!limits() || !kindTabs().some(({ value }) => value === kind())) changeKind("market");
    if (!advanced()) setMode("gtc");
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
      <ChallengeProgress />
      <Panel
        title={
          <span id="exchange-transfer" class="broker-heading" tabindex="-1">
            <Wallet size={16} aria-hidden="true" />
            {t("market.transfer.title")}
          </span>
        }
        actions={
          <Hint label={t("market.transfer.title")}>
            <p>{t("exchange.start")}</p>
            <p>{t("exchange.transferHint")}</p>
          </Hint>
        }
      >
        <div class="grid gap-2">
          <div class="grid grid-cols-2 gap-2">
            <Button class="flex-col gap-0! px-1!" size="sm" disabled={cash() <= 0} onClick={() => useAmount(cash())}>
              <span class="text-text-secondary">
                {t("exchange.cash")} · {t("exchange.max")}
              </span>
              <span class="font-mono-primary-sm-rg">{exchangeMoney(cash())}</span>
            </Button>
            <Button
              class="flex-col gap-0! px-1!"
              size="sm"
              disabled={account.withdrawable() <= 0}
              onClick={() => useAmount(account.withdrawable())}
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
              onInput={(e) => {
                edited = true;
                setAmount(e.currentTarget.value);
              }}
            />
            <Button
              size="sm"
              class="px-2!"
              variant={depositPrimary() ? "primary" : "secondary"}
              attention={depositPrimary() ? "ready" : undefined}
              disabled={!canTransfer(cash())}
              onClick={() => transfer("deposit")}
            >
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
          <span id="exchange-order" class="broker-heading" tabindex="-1">
            <Ticket size={16} aria-hidden="true" />
            {t("market.order.placement")}
          </span>
        }
        actions={
          <>
            <Show when={account.portfolio().Stock}>
              <span class="font-mono-primary-xs-rg">
                {t("exchange.position")} {formatAmount(account.portfolio().Stock)}
              </span>
            </Show>
            <Button
              class="exchange-jump"
              size="sm"
              aria-controls="exchange-chart"
              onClick={() => revealExchange("chart")}
            >
              <ArrowUp size={16} aria-hidden="true" />
              {t("exchange.jump.chart")}
            </Button>
          </>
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
                if (value === "ladder") {
                  const mark = market.midPrice();
                  setPrice(quotedPrice(mark * (side() === "buy" ? 0.94 : 1.02), side()));
                  setHigh(quotedPrice(mark * (side() === "buy" ? 0.98 : 1.06), side()));
                }
                setReceipt("");
                changeKind(value);
              }}
            />
          </Show>
          <Show when={kind() !== "recurring"} fallback={<Schedule depositFirst={depositFirst()} quiet={props.quiet} />}>
            <form class="grid gap-2" onSubmit={submit}>
              <div class="flex items-center justify-between gap-1">
                <Radio class="broker-direction" options={sideTabs()} value={side()} onChange={changeSide} />
                <Show when={account.portfolio().Stock !== 0}>
                  <Button type="button" class="px-1!" size="sm" variant="ghost" onClick={closePosition}>
                    {t("exchange.close")}
                  </Button>
                </Show>
              </div>
              <Show when={kind() === "ladder"}>
                <div class="flex items-end gap-1">
                  <div class="grid grid-cols-3 gap-1 min-w-0 flex-1">
                    <Field label={t("exchange.ladder.low")}>
                      <TextInput inputMode="decimal" value={price()} onInput={(e) => setPrice(e.currentTarget.value)} />
                    </Field>
                    <Field label={t("exchange.ladder.high")}>
                      <TextInput inputMode="decimal" value={high()} onInput={(e) => setHigh(e.currentTarget.value)} />
                    </Field>
                    <Field label={t("exchange.ladder.steps")}>
                      <TextInput inputMode="numeric" value={steps()} onInput={(e) => setSteps(e.currentTarget.value)} />
                    </Field>
                  </div>
                  <Hint label={t("exchange.ticket.ladder")}>{t("exchange.ladder.hint")}</Hint>
                </div>
              </Show>
              <Show when={kind() === "limit"}>
                <Show when={advanced()}>
                  <Radio
                    class="broker-ticket"
                    value={mode()}
                    onChange={setMode}
                    options={limitModes.map((value) => ({ value, label: t(`exchange.mode.${value}`) }))}
                  />
                </Show>
                <div class="flex items-end gap-2">
                  <Field class="min-w-0 flex-1" label={t("market.order.limitPrice")}>
                    <TextInput inputMode="decimal" value={price()} onInput={(e) => setPrice(e.currentTarget.value)} />
                  </Field>
                  <Button type="button" class="h-9" size="sm" onClick={useQuote}>
                    {t("exchange.atQuote")}
                  </Button>
                  <Hint label={t(`exchange.mode.${mode()}`)}>{t(`exchange.limit.${mode()}`)}</Hint>
                </div>
              </Show>
              <div class="flex items-end gap-2">
                <Field label={t("market.order.size")} class="min-w-0 flex-1">
                  <TextInput inputMode="decimal" value={size()} onInput={(e) => setSize(e.currentTarget.value)} />
                </Field>
                <For each={presets()}>
                  {(value) => (
                    <Button
                      type="button"
                      size="sm"
                      class="px-2! h-9"
                      active={parseDecimal(size()) === value}
                      onClick={() => setSize(String(value))}
                    >
                      {formatAmount(value)}
                    </Button>
                  )}
                </For>
              </div>
              <Show when={kind() === "limit" && mode() === "ioc" && !order().issue && !order().size}>
                <p class="font-body-primary-xs-rg text-warning">{t("exchange.iocEmpty")}</p>
              </Show>
              <Show when={order().size > 0}>
                <div class="flex flex-wrap items-baseline justify-between gap-x-1 font-body-primary-sm-rg">
                  <span>{t(`exchange.total.${side()}`)}</span>
                  <span class="font-mono-primary-sm-rg">{exchangeMoney(order().total)}</span>
                  <span class="font-body-primary-xs-rg text-text-secondary">
                    {t("exchange.fee", { fee: exchangeMoney(order().fee) })}
                  </span>
                </div>
                <Show when={order().size < parseDecimal(size())}>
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
                    {(issue() === "cash" || issue() === "margin") &&
                    !account.portfolio().Money &&
                    !account.portfolio().Stock &&
                    cash() > 0
                      ? t("exchange.depositFirst")
                      : issue() === "shares" && !account.portfolio().Stock
                        ? t("exchange.flat")
                        : issue() === "capacity" && online.seat() && account.capacity() === openOffers
                          ? t("exchange.shared.full")
                          : t(`exchange.issue.${issue()}`)}
                  </p>
                )}
              </Show>
              <Button
                type="submit"
                variant={!depositFirst() && !props.quiet && canPlace() ? "primary" : "secondary"}
                disabled={!canPlace()}
              >
                {t("market.order.place")}
              </Button>
              <Show when={account.liquidationPrice() !== null}>
                <p class="font-body-primary-xs-semi text-danger">
                  {t("exchange.liquidation", { price: formatNumber(account.liquidationPrice()!, digits) })}
                </p>
              </Show>
              <Show when={account.recurringActive()}>
                <Button type="button" class="broker-running" size="sm" onClick={() => changeKind("recurring")}>
                  <CalendarClock size={15} aria-hidden="true" />
                  {t(`exchange.auto.status.${account.recurring()!.status}`)}
                </Button>
                <Show when={side() === "sell"}>
                  <small class="text-warning">{t("exchange.auto.conflict")}</small>
                </Show>
              </Show>
            </form>
          </Show>
          <p role="status" class="font-body-primary-xs-rg text-success">
            {receipt()}
          </p>
        </div>
      </Panel>
      <Show when={progression.isComplete(ProgressionNode.PriceAlerts)}>
        <PriceAlerts />
      </Show>
      <Show when={(kind() === "limit" || kind() === "ladder") && account.offer(false)}>
        <Collapse
          class="broker-permit"
          title={
            <>
              <Landmark size={15} aria-hidden="true" />
              {occupancy()} · {t("exchange.permit")}
            </>
          }
        >
          <div class="flex gap-2">
            <Hint label={t("exchange.permit")}>
              {online.seat() ? t("exchange.shared.permit", { count: openOffers }) : t("exchange.permitText")}
            </Hint>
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
      <Show when={advanced() && account.portfolio().Stock !== 0 && !account.activeOrders().length}>
        <Panel
          title={t("exchange.plan")}
          actions={
            <Show when={!account.exitPlan()}>
              <Hint label={t("exchange.plan")}>{t(`exchange.planHint.${exitMode()}`)}</Hint>
            </Show>
          }
        >
          <div class="grid gap-2 font-body-primary-xs-rg">
            <Show
              when={account.exitPlan()}
              fallback={
                <>
                  <Radio
                    class="broker-ticket"
                    value={exitMode()}
                    onChange={setExitMode}
                    options={(["fixed", "trailing"] as const).map((value) => ({
                      value,
                      label: t(`exchange.exitMode.${value}`),
                    }))}
                  />
                  <Show when={account.recurringActive()}>
                    <p class="text-warning">{t("exchange.auto.conflict")}</p>
                  </Show>
                  <div class="grid grid-cols-3 gap-1">
                    <For each={[2, 5, 10]}>
                      {(percent) => (
                        <Button size="sm" onClick={() => account.watchPosition(percent, exitMode() === "trailing")}>
                          {exitMode() === "fixed" && "±"}
                          {percent}%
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
                    {plan().trail === null
                      ? formatNumber(plan().low, digits) + " – " + formatNumber(plan().high, digits)
                      : t("exchange.trailing", {
                          percent: plan().trail!,
                          price: formatNumber(account.portfolio().Stock > 0 ? plan().low : plan().high, digits),
                        })}
                  </span>
                  <p class="text-text-secondary">
                    {plan().triggered
                      ? t("exchange.closing")
                      : t(plan().trail === null ? "exchange.armed" : "exchange.tracking")}
                  </p>
                  <Button size="sm" onClick={() => account.watchPosition(null, false)}>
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
              <span class="inline-flex items-center gap-1">
                {t("exchange.reserves.cash")}
                <Hint label={t("exchange.reserves")}>
                  {t(online.seat() ? "exchange.shared.hint" : "exchange.reserves.hint")}
                </Hint>
              </span>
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
          </div>
        </Collapse>
      </Show>
    </div>
  );
};
