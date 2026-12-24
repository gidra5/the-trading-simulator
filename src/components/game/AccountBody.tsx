import { Building2, ChartCandlestick, Landmark } from "lucide-solid";
import { themeColors } from "../../ui-kit/theme";
import { createMemo, For, Show } from "solid-js";
import { t } from "../../i18n/game";
import { ProgressionNode } from "../../progression/data";
import { actor, district } from "../../routes/game/state";
import { CityBanner } from "../../ui-kit/CityBanner";
import { Metric } from "../../ui-kit/Metric";
import { Panel } from "../../ui-kit/Panel";
import { formatNumber } from "../../utils";
import { formatAmount, formatMoney, digits } from "./format";
import { exchangeMoney } from "./exchange";
import "./exchange.css";

export const AccountBody = () => {
  const { account, inventory, progression } = actor;
  const trading = () => progression.isComplete(ProgressionNode.Trading);
  const fills = createMemo(() =>
    account
      .orderHistory()
      .filter((e) => e.kind !== "submitted" && e.kind !== "canceled")
      .reverse(),
  );
  const curve = createMemo(() => {
    const values = [...fills().map((e) => e.pnl), account.realized() + account.unrealized()];
    const high = Math.max(0, ...values);
    const low = Math.min(0, ...values);
    const y = (v: number) => (high === low ? 32 : 4 + (56 * (high - v)) / (high - low));
    return {
      zero: y(0),
      points: values.map((v, i) => [(i * 400) / Math.max(1, values.length - 1), y(v)].join(",")).join(" "),
    };
  });
  const cash = () => inventory.resources().Money;
  const city = district.state;
  const finance = () => city().finance;
  const stakes = () => city().metro.open.filter((b) => finance().holdings[b] > 0);
  return (
    <div class="account-folio">
      <CityBanner
        scene="office"
        eyebrow={t("exchange.snapshot")}
        title={t("account.footer.netWorth", { value: formatMoney(district.bank.netWorth() + account.netWorth()) })}
        description={trading() || district.investor() || city().company.name ? t("exchange.net") : t("exchange.next")}
      />
      <Panel
        class="account-statement"
        title={
          <>
            <Building2 size={19} aria-hidden="true" />
            {t("exchange.cityBooks")}
          </>
        }
      >
        <div class="account-figures">
          <Metric label={t("exchange.cash")} value={exchangeMoney(cash())} tone="accent" />
          <Metric label={t("work.paid")} value={formatMoney(city().work.income)} />
          <Show when={city().deliveries || city().earned}>
            <Metric label={t("exchange.earned")} value={formatMoney(city().earned)} />
            <Metric label={t("exchange.delivery")} value={formatAmount(city().deliveries)} />
          </Show>
          <Show when={trading()}>
            <Metric label={t("exchange.equity")} value={exchangeMoney(account.netWorth())} />
          </Show>
        </div>
      </Panel>
      <Show when={trading()}>
        <Panel
          class="account-statement"
          title={
            <>
              <ChartCandlestick size={19} aria-hidden="true" />
              {t("exchange.tradeLicense")}
            </>
          }
          actions={<span class="account-seal">{t("exchange.symbol")}</span>}
        >
          <div class="account-figures">
            <Metric
              label={t("exchange.profit")}
              tone={account.profit() < 0 ? "danger" : "success"}
              value={exchangeMoney(account.profit())}
            />
            <Metric label={t("account.metrics.balance")} value={exchangeMoney(account.portfolio().Money)} />
            <Metric label={t("exchange.position")} value={formatAmount(account.portfolio().Stock)} />
            <Metric label={t("exchange.value")} value={exchangeMoney(account.netWorth() - account.portfolio().Money)} />
            <Metric label={t("exchange.deposits")} value={exchangeMoney(account.netDeposits())} />

            <Metric label={t("exchange.fills")} value={formatAmount(progression.metrics().Trades)} />
            <Show when={progression.isComplete(ProgressionNode.TradingAdvanced)}>
              <Metric
                label={t("account.metrics.activeOrders")}
                value={
                  account.activeOrders().length +
                  " / " +
                  (account.capacity() === Infinity ? "∞" : formatAmount(account.capacity()))
                }
              />
            </Show>
            <Show when={progression.isComplete(ProgressionNode.TradingLeverage)}>
              <Metric
                label={t("exchange.exposure")}
                tone={account.leverage() > 1 ? "warning" : "neutral"}
                value={account.leverage().toFixed(2) + "×"}
              />
              <Metric
                label={t("account.metrics.liquidationPrice")}
                value={
                  account.liquidationPrice() === null
                    ? t("common.none")
                    : formatNumber(account.liquidationPrice()!, digits)
                }
              />
            </Show>
          </div>
          <p class="account-legend">
            {progression.metrics().Trades ? t("exchange.profitHint") : t("exchange.noTrades")}
          </p>
        </Panel>
      </Show>
      <Show when={trading()}>
        <Panel class="account-statement" title={t("exchange.analytics")}>
          <div class="account-figures">
            <Metric label={t("exchange.realized")} value={exchangeMoney(account.realized())} />
            <Metric label={t("exchange.unrealized")} value={exchangeMoney(account.unrealized())} />
            <Metric label={t("exchange.fees")} value={"$" + formatNumber(account.fees(), digits)} />
            <Metric label={t("exchange.winCount")} value={formatAmount(account.profitablePositions())} />
            <Show when={progression.isComplete(ProgressionNode.Journaling)}>
              <Metric
                label={t("exchange.filledOrders")}
                value={formatAmount(new Set(fills().map((e) => e.orderId)).size)}
              />
            </Show>
          </div>
          <Show when={fills().length}>
            <svg
              role="img"
              aria-label={t("exchange.curve")}
              width="100%"
              height="64"
              viewBox="0 0 400 64"
              preserveAspectRatio="none"
            >
              <line x2="400" y1={curve().zero} y2={curve().zero} stroke={themeColors.border} stroke-dasharray="3 3" />
              <polyline
                points={curve().points}
                fill="none"
                stroke-width="2"
                vector-effect="non-scaling-stroke"
                stroke-linejoin="round"
                stroke={account.realized() + account.unrealized() < 0 ? themeColors.danger : themeColors.success}
              />
            </svg>
            <small class="account-legend">
              {t("exchange.curve")} · {t("exchange.activity")}
            </small>
          </Show>
        </Panel>
      </Show>
      <Show when={city().company.name || district.investor()}>
        <Panel
          class="account-statement"
          title={
            <>
              <Landmark size={19} aria-hidden="true" />
              {t("exchange.companyBooks")}
            </>
          }
        >
          <div class="account-figures">
            <Metric label={t("exchange.companyShares")} value={formatMoney(district.bank.stockValue())} />
            <Metric
              label={t("exchange.dividend")}
              value={formatMoney(finance().income)}
              tone={finance().income < 0 ? "danger" : "success"}
            />
            <Metric label={t("exchange.bond")} value={formatMoney(district.bank.invested())} />
            <Metric
              label={t("exchange.debt")}
              value={formatMoney(finance().debt)}
              tone={finance().debt ? "warning" : "neutral"}
            />
          </div>
          <For each={stakes()}>
            {(b) => (
              <div class="line account-legend">
                <strong>{t(`neighbor.${b}.firm`)}</strong>
                <span>
                  {t("exchange.stake", {
                    shares: finance().holdings[b],
                    price: formatMoney(district.bank.stockPrice(b).bid),
                  })}
                </span>
              </div>
            )}
          </For>
          <For each={finance().futures}>
            {(position) => (
              <div class="line account-legend">
                <strong>
                  {t(`neighbor.${position.borough}.firm`)} · {t(`bank.side.${position.side}`)}
                </strong>
                <span>
                  {t("exchange.future", {
                    amount: formatMoney(district.bank.futureValue(position).payout),
                    cycles: position.due - city().cycle,
                  })}
                </span>
              </div>
            )}
          </For>
        </Panel>
      </Show>
    </div>
  );
};
