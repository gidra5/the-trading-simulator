import { createEffect, createMemo, createSignal, For, Show, untrack, type Component } from "solid-js";
import { ArrowDown, Landmark, Radio } from "lucide-solid";
import { t } from "../../i18n/game";
import { Changes } from "../../ui-kit/Changes";
import { Popover } from "../../ui-kit/Popover";
import { Button } from "../../ui-kit/Button";
import { formatNumber } from "../../utils";
import { digits, formatAmount, formatMoney, signedPercent, exchangeMoney } from "./format";
import { quotedPrice, revealExchange } from "./exchange";
import { ProgressionNode } from "../../progression/data";
import type { OrderBookHeatmapEntry, PriceCandle } from "../../market";
import { Panel } from "../../ui-kit/Panel";
import { selectChartLevels, type ChartPriceLevel } from "../chartIndicators";
import { Chart, type ChartViewport } from "../Chart";
import { actor, district, economy, market, settings, time } from "../../routes/game/state";
import { tradingTarget } from "../../economy/account";
import "./exchange.css";

type MarketBodyProps = {
  onViewportChange: (viewport: ChartViewport) => void;
  orderBookHeatmap: OrderBookHeatmapEntry[] | null;
  priceCandles: PriceCandle[];
  viewport: ChartViewport;
};

const MarketBody: Component<MarketBodyProps> = (props) => {
  const [regimeHelp, setRegimeHelp] = createSignal(false);
  const [following, setFollowing] = createSignal(true);
  const bid = () => market.orderBook().buy.at(-1);
  const ask = () => market.orderBook().sell.at(-1);
  const bidShare = () => (bid()?.size ?? 0) / ((bid()?.size ?? 0) + (ask()?.size ?? 0) || 1);
  const move = (next: ChartViewport) => {
    const { time, price } = props.viewport;
    if (
      next.time[0] !== time[0] ||
      next.time[1] !== time[1] ||
      next.price[0] !== price[0] ||
      next.price[1] !== price[1]
    )
      setFollowing(false);
    props.onViewportChange(next);
  };
  createEffect(() => {
    if (!following() || !props.priceCandles.length) return;
    const interval = settings.candleInterval();
    const window = props.priceCandles.slice(-60);
    const low = Math.min(...window.map((c) => c.low));
    const high = Math.max(...window.map((c) => c.high));
    const padding = Math.max((high - low) * 0.18, high * 0.002);
    const start = window[0].time;
    const count = Math.max(12, window.length);
    props.onViewportChange({
      resolution: untrack(() => props.viewport.resolution),
      time: [start, start + interval * count * 1.15],
      price: [Math.max(0, low - padding), high + padding],
    });
  });
  const { progression, account } = actor;
  const priceLevels = createMemo<ChartPriceLevel[]>(() => {
    if (!settings.showChartLevels()) return [];
    const levels: ChartPriceLevel[] = [];
    const entry = account.exitEstimate();
    const plan = account.exitPlan();
    const { stop, target, orders } = selectChartLevels(
      account.portfolio().Stock,
      plan,
      account.activeOrders(),
      market.midPrice(),
    );
    if (entry)
      levels.push({
        id: "entry",
        tone: "entry",
        price: entry.breakEven,
        label: t("exchange.level.entry", { price: formatNumber(entry.breakEven, 4) }),
        dashed: false,
      });
    if (stop !== null)
      levels.push({
        id: "stop",
        tone: "stop",
        price: stop,
        label: t(plan?.trail === null ? "exchange.level.stop" : "exchange.level.trailing"),
        dashed: true,
      });
    if (target !== null)
      levels.push({ id: "target", tone: "target", price: target, label: t("exchange.level.target"), dashed: true });
    for (const { id, side, price, size } of orders) {
      levels.push({
        id: `order-${id}`,
        tone: side,
        price,
        label: t(`exchange.level.${side}`, { size: formatAmount(size) }),
        dashed: true,
      });
    }
    for (const { id, direction, price, triggered } of settings.priceAlerts()) {
      if (!triggered)
        levels.push({
          id: `alert-${id}`,
          tone: "alert",
          price,
          label: t(`exchange.level.${direction}`, { price: formatNumber(price, 4) }),
          dashed: true,
        });
    }
    return levels;
  });
  const nextCourse = () =>
    [ProgressionNode.Journaling, ProgressionNode.TradingAdvanced].find((course) => !progression.isComplete(course));
  const destination = () => (!account.portfolio().Stock && account.netWorth() <= 0 ? "transfer" : "order");
  const guide = () => {
    if (account.portfolio().Stock) return t("exchange.hold");
    if (destination() === "transfer") return t("exchange.start");
    return t("exchange.watch");
  };
  const chartHistogram = createMemo(() => {
    if (!settings.isHistogramEnabled()) return null;

    return {
      cumulative: settings.isHistogramCumulative(),
      query: market.getOrderBookHistogram,
      now: time.time,
      normalization: settings.histogramNormalization(),
      windowFraction: settings.histogramWindowFraction(),
    };
  });

  return (
    <div class="exchange-floor flex h-full flex-col">
      <header class="exchange-board">
        <div class="exchange-mast">
          <span aria-hidden="true">
            <Landmark size={26} />
          </span>
          <div>
            <small>
              {t("exchange.board")} · {t("exchange.symbol")}
            </small>
            <h2>{t("exchange.name")}</h2>
          </div>
        </div>
        <For each={["sell", "buy"] as const}>
          {(side) => (
            <div>
              <div class="font-body-primary-xs-rg text-text-secondary">{t(`exchange.price.${side}`)}</div>
              <span
                class={
                  side === "sell" ? "font-mono-primary-base-rg text-success" : "font-mono-primary-base-rg text-danger"
                }
              >
                {market.orderBook()[side === "sell" ? "buy" : "sell"].length
                  ? quotedPrice(market.marketPriceSpread()[side], side)
                  : "—"}
              </span>
            </div>
          )}
        </For>
        <div title={t("exchange.profitHint")}>
          <div class="font-body-primary-xs-rg text-text-secondary">{t("exchange.profit")}</div>
          <span
            class={
              actor.account.profit() < 0
                ? "font-mono-primary-base-rg text-danger"
                : "font-mono-primary-base-rg text-success"
            }
          >
            {exchangeMoney(account.profit())}
          </span>
        </div>
        <Button
          size="sm"
          active={following()}
          aria-pressed={following()}
          title={t("exchange.followHint")}
          onClick={() => setFollowing(!following())}
        >
          <Radio size={14} aria-hidden="true" />
          {following() ? t("exchange.following") : t("exchange.live")}
        </Button>
        <Button
          class="exchange-jump"
          size="sm"
          aria-controls={`exchange-${destination()}`}
          onClick={() => revealExchange(destination())}
        >
          <ArrowDown size={16} aria-hidden="true" />
          {t(`exchange.jump.${destination()}`)}
        </Button>
      </header>
      <div
        id="exchange-chart"
        role="region"
        aria-label={t("exchange.jump.chart")}
        tabindex="-1"
        class="flex flex-1 min-h-0"
      >
        <Panel bodyClass="min-h-0 flex-1 p-0" class="min-w-0 flex-1">
          <Chart
            candleInterval={settings.candleInterval()}
            class="h-full w-full bg-surface-primary"
            priceLevels={priceLevels()}
            controls={{
              toggles: settings,
              candleInterval: settings.candleInterval(),
              heatmapNormalization: settings.heatmapNormalization(),
              isFrameRateVisible: settings.showFrameRate(),
              isHeatmapEnabled: settings.isHeatmapEnabled(),
              priceScale: settings.priceScale(),
              quotePriceKind: settings.quotePriceKind(),
              onCandleIntervalChange: settings.setCandleInterval,
              onFrameRateVisibilityChange: settings.setShowFrameRate,
              onHeatmapEnabledChange: settings.setIsHeatmapEnabled,
              onHeatmapNormalizationChange: settings.setHeatmapNormalization,
              onPriceScaleChange: settings.setPriceScale,
              onQuotePriceKindChange: settings.setQuotePriceKind,
            }}
            isOrderBookHistogramVisible={settings.isHistogramEnabled()}
            orderBookHeatmap={props.orderBookHeatmap}
            orderBookHistogram={chartHistogram()}
            priceCandles={props.priceCandles}
            viewport={props.viewport}
            onViewportChange={move}
            onOrderBookHistogramCumulativeChange={settings.setIsHistogramCumulative}
            onOrderBookHistogramNormalizationChange={settings.setHistogramNormalization}
            onOrderBookHistogramVisibilityChange={settings.setIsHistogramEnabled}
          />
        </Panel>
      </div>
      <div class="exchange-depth">
        <span>{t("exchange.buyDepth", { size: formatAmount(bid()?.size ?? 0) })}</span>
        <strong>
          {t("exchange.spread")} {bid() && ask() ? formatNumber(ask()!.price - bid()!.price, digits) : "—"}
        </strong>
        <span>{t("exchange.sellDepth", { size: formatAmount(ask()?.size ?? 0) })}</span>
        <div aria-hidden="true" hidden={!bid() && !ask()}>
          <i style={{ width: bidShare() * 100 + "%" }} />
        </div>
      </div>
      <div class="exchange-guide font-body-primary-sm-rg text-text-secondary">
        <Show when={progression.metrics().Trades > 0}>
          <div class="exchange-course mb-1">
            <strong>{t("exchange.wins", { count: account.profitablePositions(), goal: tradingTarget })}</strong>
            <Show when={account.exitEstimate()}>
              {(exit) => (
                <>
                  <span>
                    {t(`exchange.breakEven.${exit().side}`, { price: formatNumber(exit().breakEven, digits) })}
                  </span>
                  <Show when={exit().profit !== null} fallback={<span>{t("exchange.exitUnavailable")}</span>}>
                    <b class={exit().profit! > 0 ? "text-success" : "text-danger"}>
                      {t("exchange.exitValue", { profit: exchangeMoney(exit().profit!) })}
                    </b>
                  </Show>
                </>
              )}
            </Show>
          </div>
        </Show>
        <div class="exchange-macro">
          <Popover
            open={regimeHelp()}
            onOpenChange={setRegimeHelp}
            align="start"
            placement="top"
            openOnHover
            trigger={
              <Button
                size="sm"
                class="exchange-regime"
                data-regime={economy.regime()}
                aria-expanded={regimeHelp()}
                aria-description={t(`exchange.regime.help.${economy.regime()}`)}
                onClick={() => setRegimeHelp(true)}
              >
                {t(`exchange.regime.${economy.regime()}`)}
              </Button>
            }
          >
            {t(`exchange.regime.help.${economy.regime()}`)}
          </Popover>
          <strong title={t("exchange.macro.help")}>
            {t("exchange.macro", { value: signedPercent(economy.macroDrivers().bias) })}
          </strong>
          <For each={economy.macroDrivers().drivers} fallback={<span>{t("exchange.macro.neutral")}</span>}>
            {({ id, value }) => (
              <span title={t(`exchange.macro.help.${id}`)}>
                <Changes
                  entries={[
                    { label: t(`exchange.macro.${id}`) + " " + signedPercent(value) + "%", positive: value > 0 },
                  ]}
                />
              </span>
            )}
          </For>
        </div>
        <Show when={actor.account.lastExit()}>
          {(exit) => (
            <p role="status" class="mb-1 text-warning">
              {t(`exchange.exit.${exit().kind}`, {
                amount: formatAmount(exit().size),
                price: formatNumber(exit().price, digits),
              })}
            </p>
          )}
        </Show>
        <Show
          when={progression.metrics().Trades < 3}
          fallback={
            <Show
              when={district.state().charter === "broker"}
              fallback={nextCourse() && !district.state().work.duty ? t("exchange.work") : t("exchange.followHint")}
            >
              {t("exchange.broker")}
            </Show>
          }
        >
          <strong class="text-accent-primary">{t("exchange.guide")}</strong> · {guide()}
        </Show>
        <Show keyed when={progression.metrics().Trades > 0 && nextCourse()}>
          {(course) => {
            const goal = progression.graph[course].milestones.Trades!;
            const price = progression.price(course).Money!;
            return (
              <p class="exchange-course">
                <strong>{t(`progression.node.title.${course}`)}</strong>
                <span>
                  {t("progression.metric.Trades", { value: Math.min(progression.metrics().Trades, goal), total: goal })}
                </span>
                <span>{t("exchange.training", { cost: formatMoney(price) })}</span>
              </p>
            );
          }}
        </Show>
      </div>
    </div>
  );
};

export default MarketBody;
