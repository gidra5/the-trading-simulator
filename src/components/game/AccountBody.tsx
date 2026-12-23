import { Building2, ChartCandlestick, Landmark } from "lucide-solid";
import { For, Show } from "solid-js";
import { t } from "../../i18n/game";
import { ProgressionNode } from "../../progression/data";
import { actor, district } from "../../routes/game/state";
import { CityBanner } from "../../ui-kit/CityBanner";
import { Metric } from "../../ui-kit/Metric";
import { Panel } from "../../ui-kit/Panel";
import { formatNumber } from "../../utils";
import { formatAmount, formatMoney, digits } from "./format";
import "./exchange.css";

// A one-share round trip often costs less than a cent.
export const tradingProfit = () => {
  const value = actor.account.profit();
  return value && Math.abs(value) < 0.01
    ? value.toLocaleString(undefined, { style: "currency", currency: "USD", maximumFractionDigits: digits })
    : formatMoney(value);
};

export const AccountBody = () => {
  const { account, inventory, progression } = actor;
  const trading = () => progression.isComplete(ProgressionNode.Trading);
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
          <Metric label={t("exchange.cash")} value={formatMoney(cash())} tone="accent" />
          <Metric label={t("exchange.earned")} value={formatMoney(city().earned)} />
          <Metric label={t("exchange.delivery")} value={formatAmount(city().deliveries)} />
          <Show when={trading()}>
            <Metric label={t("exchange.equity")} value={formatMoney(account.netWorth())} />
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
              value={tradingProfit()}
            />
            <Metric label={t("account.metrics.balance")} value={formatMoney(account.portfolio().Money)} />
            <Metric label={t("exchange.position")} value={formatAmount(account.portfolio().Stock)} />
            <Metric label={t("exchange.value")} value={formatMoney(account.netWorth() - account.portfolio().Money)} />
            <Metric label={t("exchange.deposits")} value={formatMoney(account.netDeposits())} />
            <Metric label={t("exchange.fees")} value={"$" + formatNumber(account.fees(), digits)} />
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
        </Panel>
      </Show>
    </div>
  );
};
