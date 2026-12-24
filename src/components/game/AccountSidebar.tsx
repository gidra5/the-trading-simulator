import { For, Show, type Component } from "solid-js";
import { CalendarClock, NotebookText, ShieldAlert } from "lucide-solid";
import { t } from "../../i18n/game";
import { ProgressionNode } from "../../progression/data";
import { actor, district } from "../../routes/game/state";
import { Button } from "../../ui-kit/Button";
import { Panel } from "../../ui-kit/Panel";
import { formatNumber } from "../../utils";
import { digits, formatAmount } from "./format";
import { exchangeMoney } from "./exchange";
import type { OrderHistoryEntry } from "./types";
import { ChallengeProgress } from "./ChallengeProgress";
import "./exchange.css";

type AccountSidebarProps = {
  liquidations: OrderHistoryEntry[];
  orderHistory: OrderHistoryEntry[];
};

export const AccountSidebar: Component<AccountSidebarProps> = (props) => {
  const gates = {
    liquidations: () => actor.progression.isComplete(ProgressionNode.LiquidationJournaling),
    orderHistory: () => actor.progression.isComplete(ProgressionNode.Journaling),
  };
  const { account } = actor;

  return (
    <div class="broker-desk broker-journal grid gap-3 p-3">
      <Show when={district.state().campaign.mode === "freeport"}>
        <ChallengeProgress />
      </Show>
      <Show when={account.recurring()}>
        {(plan) => (
          <Panel
            title={
              <>
                <CalendarClock size={16} aria-hidden="true" />
                {t("exchange.auto.title")}
              </>
            }
          >
            <div class="broker-auto">
              <strong>{t(`exchange.auto.status.${plan().status}`)}</strong>
              <div class="line flex-wrap">
                <span>
                  {t(`exchange.auto.spent.${plan().side}`, {
                    spent: exchangeMoney(plan().spent),
                    budget: plan().side === "buy" ? exchangeMoney(plan().budget) : formatAmount(plan().budget),
                  })}
                </span>
                <span>
                  {t("exchange.auto.summary", { shares: formatAmount(plan().shares), checks: plan().checks })}
                </span>
              </div>
              <Show when={plan().shares}>
                <p>
                  {t(`exchange.auto.average.${plan().side}`, {
                    price: formatNumber(plan().spent / plan().shares, digits),
                  })}
                </p>
              </Show>
              <Show when={account.recurringActive()}>
                <Button size="sm" onClick={account.cancelRecurring}>
                  {t("exchange.auto.stop")}
                </Button>
              </Show>
            </div>
          </Panel>
        )}
      </Show>
      <Show
        when={gates.orderHistory()}
        fallback={
          <Panel
            title={
              <>
                <NotebookText size={16} aria-hidden="true" />
                {t("account.sidebar.ordersHistory")}
              </>
            }
          >
            <p class="font-body-primary-sm-rg text-text-secondary">
              {actor.progression.isComplete(ProgressionNode.Trading) ? t("exchange.journal") : t("exchange.next")}
            </p>
          </Panel>
        }
      >
        <Panel
          bodyClass="p-0"
          title={
            <>
              <NotebookText size={16} aria-hidden="true" />
              {t("account.sidebar.ordersHistory")}
            </>
          }
          actions={<small class="text-text-secondary">{t("exchange.activity")}</small>}
        >
          <HistoryList entries={props.orderHistory} />
        </Panel>
      </Show>
      <Show when={gates.liquidations()}>
        <Panel
          bodyClass="p-0"
          title={
            <>
              <ShieldAlert size={16} aria-hidden="true" />
              {t("account.sidebar.liquidations")}
            </>
          }
        >
          <HistoryList entries={props.liquidations} />
        </Panel>
      </Show>
    </div>
  );
};

const HistoryList: Component<{ entries: OrderHistoryEntry[] }> = (props) => {
  return (
    <Show
      fallback={<p class="font-body-secondary-sm-rg p-3 text-text-secondary">{t("exchange.empty")}</p>}
      when={props.entries.length > 0}
    >
      <div class="broker-history grid">
        <For each={props.entries}>
          {(entry) => (
            <div class="broker-entry grid gap-1 border-b border-border px-3 py-2 last:border-b-0">
              <div class="flex items-center justify-between gap-2">
                <strong class={entry.side === "buy" ? "text-success" : "text-danger"}>
                  {t(`order.side.${entry.side}`)} {formatAmount(entry.size)}
                </strong>
                <span>{t(`order.history.kind.${entry.kind}`)}</span>
              </div>
              <div class="flex items-center justify-between gap-2 text-text-secondary">
                <span>
                  {t("account.history.orderId", { id: entry.orderId })} ·{" "}
                  {t("exchange.time", { seconds: Math.floor(entry.timestamp / 1000) })}
                </span>
                <Show when={entry.price !== null}>
                  <span>{t("account.history.price", { price: formatNumber(entry.price!, digits) })}</span>
                </Show>
              </div>
              <Show when={entry.cost > 0}>
                <span class="text-text-secondary">{t("exchange.notional", { amount: exchangeMoney(entry.cost) })}</span>
              </Show>
            </div>
          )}
        </For>
      </div>
    </Show>
  );
};
