import { Show } from "solid-js";
import { t } from "../../i18n/game";
import { ProgressionNode } from "../../progression/data";
import { actor, district } from "../../routes/game/state";
import { Metric } from "../../ui-kit/Metric";
import { Panel } from "../../ui-kit/Panel";
import { formatNumber } from "../../utils";
import { formatAmount, formatMoney, digits } from "./format";

export const AccountBody = () => {
  const { account, inventory, progression } = actor;
  const trading = () => progression.isComplete(ProgressionNode.Trading);
  const cash = () => inventory.resources().Money;
  return (
    <div class="h-full overflow-auto p-4">
      <div class="grid gap-4">
        <Panel title={t("exchange.snapshot")}>
          <div class="grid grid-cols-2 gap-3">
            <Metric label={t("exchange.cash")} value={formatMoney(cash())} />
            <Metric
              label={t("account.metrics.netWorth")}
              tone="success"
              value={formatMoney(cash() + account.netWorth())}
            />
            <Metric label={t("exchange.earned")} value={formatMoney(district.state().earned)} />
            <Metric label={t("exchange.delivery")} value={formatAmount(district.state().deliveries)} />
          </div>
        </Panel>
        <Show when={trading()}>
          <Panel title={t("exchange.tradeLicense")}>
            <div class="grid grid-cols-2 gap-3">
              <Metric label={t("account.metrics.balance")} value={formatMoney(account.portfolio().Money)} />
              <Metric label={t("exchange.position")} value={formatAmount(account.portfolio().Stock)} />
              <Metric label={t("exchange.deposits")} value={formatMoney(account.netDeposits())} />
              <Metric
                label={t("exchange.profit")}
                tone={account.profit() < 0 ? "danger" : "success"}
                value={formatMoney(account.profit())}
              />
              <Metric label={t("exchange.fees")} value={"$" + formatNumber(account.fees(), digits)} />
              <Metric label={t("exchange.fills")} value={formatAmount(progression.metrics().Trades)} />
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
            <p class="font-body-primary-xs-rg mt-3 text-text-secondary">{t("exchange.profitHint")}</p>
          </Panel>
        </Show>
      </div>
    </div>
  );
};
