import { batch, createEffect, createMemo, createSignal, For, Show, type Component } from "solid-js";
import { Resource } from "../../economy/inventory";
import { t } from "../../i18n/game";
import type { OrderSide } from "../../market";
import { Button } from "../../ui-kit/Button";
import { Checkbox } from "../../ui-kit/Checkbox";
import { Field } from "../../ui-kit/Field";
import { Panel } from "../../ui-kit/Panel";
import { Radio } from "../../ui-kit/Radio";
import { TextInput } from "../../ui-kit/TextInput";
import { formatNumber } from "../../utils";
import { digits, formatAmount, formatMoney } from "./format";
import { orderKindValues, orderSideValues, type OrderKind } from "./types";
import { actor, market } from "../../routes/game/state";
import { ProgressionNode } from "../../progression/data";

export const MarketSidebar: Component = () => {
  const { inventory, account, progression } = actor;
  const limits = () => progression.isComplete(ProgressionNode.TradingAdvanced);
  const [side, changeSide] = createSignal<OrderSide>("buy");
  const [kind, changeKind] = createSignal<OrderKind>("market");
  const [price, setPrice] = createSignal("");
  const [size, setSize] = createSignal("1");
  const [borrow, setBorrow] = createSignal(false);
  const [receipt, setReceipt] = createSignal("");
  const cash = () => inventory.resources().Money;
  const [amount, setAmount] = createSignal(String(Math.min(cash() || 10, 10)));
  const sideTabs = createMemo(() => orderSideValues.map((value) => ({ value, label: t(`order.side.${value}`) })));
  const kindTabs = createMemo(() => orderKindValues.map((value) => ({ value, label: t(`order.kind.${value}`) })));
  const useQuote = () => setPrice(formatNumber(market.marketPriceSpread()[side()], digits));
  const order = createMemo(() => account.quote(side(), Number(size()), kind() === "limit" ? Number(price()) : null));
  const canTransfer = (available: number) => Number(amount()) > 0 && Number(amount()) <= available;
  const transfer = (action: "deposit" | "withdraw") =>
    batch(() => {
      const deposit = action === "deposit";
      if (!canTransfer(deposit ? cash() : account.withdrawable())) return;
      const value = Number(amount()) * (deposit ? 1 : -1);
      if (!account.addMoney(value)) return;
      inventory.removeResource(Resource.Money, value);
      setReceipt(t(`exchange.receipt.${action}`, { amount: formatMoney(Math.abs(value)) }));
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
    <div class="grid gap-3 p-3">
      <Panel title={t("market.transfer.title")}>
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
              <span class="font-mono-primary-sm-rg">{formatMoney(cash())}</span>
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
              <span class="font-mono-primary-sm-rg">{formatMoney(account.withdrawable())}</span>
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
        </div>
      </Panel>
      <Panel
        title={t("market.order.placement")}
        actions={
          <span class="font-mono-primary-xs-rg">
            {t("exchange.position")} {formatAmount(account.portfolio().Stock)}
          </span>
        }
      >
        <div class="grid gap-2">
          <div class="flex items-center justify-between gap-1">
            <Radio options={sideTabs()} value={side()} onChange={changeSide} />
            <Show when={account.portfolio().Stock !== 0}>
              <Button class="px-1!" size="sm" variant="ghost" onClick={closePosition}>
                {t("exchange.close")}
              </Button>
            </Show>
          </div>
          <Show when={limits()}>
            <Radio
              options={kindTabs()}
              value={kind()}
              onChange={(value) => {
                if (value === "limit") useQuote();
                changeKind(value);
              }}
            />
          </Show>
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
            <For each={[1, 10, 100]}>
              {(value) => (
                <Button size="sm" class="px-2! h-9" onClick={() => setSize(String(value))}>
                  {value}
                </Button>
              )}
            </For>
          </div>
          <Show when={order().size > 0}>
            <div class="flex justify-between font-body-primary-sm-rg">
              <span>{t(`exchange.total.${side()}`)}</span>
              <span class="font-mono-primary-sm-rg">{formatMoney(order().total)}</span>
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
            {(issue) => <p class="font-body-primary-xs-rg text-warning">{t(`exchange.issue.${issue()}`)}</p>}
          </Show>
          <Button variant="primary" disabled={!!order().issue || (order().borrowing && !borrow())} onClick={submit}>
            {t("market.order.place")}
          </Button>
          <Show when={account.liquidationPrice() !== null}>
            <p class="font-body-primary-xs-semi text-danger">
              {t("exchange.liquidation", { price: formatNumber(account.liquidationPrice()!, digits) })}
            </p>
          </Show>
          <p role="status" class="font-body-primary-xs-rg text-success">
            {receipt()}
          </p>
        </div>
      </Panel>
      <Show when={limits() && account.portfolio().Stock !== 0 && !account.activeOrders().length}>
        <Panel title={t("exchange.plan")}>
          <div class="grid gap-2 font-body-primary-xs-rg">
            <Show
              when={account.exitPlan()}
              fallback={
                <>
                  <p class="text-text-secondary">{t("exchange.planHint")}</p>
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
        <Panel title={t("market.order.activeOrders")}>
          <div class="grid gap-2">
            <For each={account.activeOrders()}>
              {(o) => (
                <div class="flex items-center justify-between gap-2">
                  <span class="font-mono-primary-xs-rg">
                    {t(`order.side.${o.side}`)}{" "}
                    {t("market.activeOrder.amountAtPrice", {
                      amount: formatAmount(o.size),
                      price: formatNumber(o.price, digits),
                    })}
                  </span>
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
    </div>
  );
};
