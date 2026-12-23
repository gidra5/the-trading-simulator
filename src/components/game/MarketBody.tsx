import { createEffect, createMemo, createSignal, For, Show, untrack, type Component } from "solid-js";
import { ChartCandlestick, Radio } from "lucide-solid";
import { t } from "../../i18n/game";
import { Button } from "../../ui-kit/Button";
import { formatNumber } from "../../utils";
import { digits, formatAmount, formatMoney, signedPercent } from "./format";
import type { OrderBookHeatmapEntry, OrderBookHistogramEntry, PriceCandle } from "../../market";
import { Panel } from "../../ui-kit/Panel";
import { Chart, type ChartViewport } from "../Chart";
import { actor, district, market, settings } from "../../routes/game/state";

type MarketBodyProps = {
  histogram: OrderBookHistogramEntry[] | null;
  onViewportChange: (viewport: ChartViewport) => void;
  orderBookHeatmap: OrderBookHeatmapEntry[] | null;
  priceCandles: PriceCandle[];
  viewport: ChartViewport;
};

export const MarketBody: Component<MarketBodyProps> = (props) => {
  const [following, setFollowing] = createSignal(true);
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
  const guide = () =>
    actor.account.portfolio().Stock
      ? t("exchange.hold")
      : actor.account.netWorth() > 0
        ? t("exchange.watch")
        : t("exchange.start");
  const chartHistogram = createMemo(() => {
    if (!props.histogram) return null;

    return {
      cumulative: settings.isHistogramCumulative(),
      data: props.histogram,
      normalization: settings.histogramNormalization(),
      windowFraction: settings.histogramWindowFraction(),
    };
  });

  return (
    <div class="flex h-full min-h-[360px] flex-col gap-3 p-3">
      <div class="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-surface-primary p-3">
        <div class="flex items-center gap-3">
          <ChartCandlestick size={26} class="text-accent-primary" aria-hidden="true" />
          <div>
            <h2 class="font-body-primary-base-semi">{t("exchange.name")}</h2>
            <span class="font-mono-primary-xs-rg text-text-secondary">{t("exchange.symbol")}</span>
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
                  ? formatNumber(market.marketPriceSpread()[side], digits)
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
            {formatMoney(actor.account.profit())}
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
      </div>
      <div class="flex flex-1 min-h-0">
        <Panel bodyClass="min-h-0 flex-1 p-0" class="min-w-0 flex-1">
          <Chart
            candleInterval={settings.candleInterval()}
            class="h-full w-full bg-surface-primary"
            controls={{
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
      <div class="font-body-primary-sm-rg text-text-secondary">
        <Show when={district.state().deliveries}>
          <div class="mb-1" title={t("city.influence")}>
            <strong class={district.state().sentiment < 0 ? "text-warning" : "text-success"}>
              {t("city.sentiment", { value: signedPercent(district.state().sentiment) })}
            </strong>
          </div>
        </Show>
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
          when={actor.progression.metrics().Trades < 3}
          fallback={
            <Show when={district.state().charter === "broker"} fallback={t("exchange.followHint")}>
              {t("exchange.broker")}
            </Show>
          }
        >
          <strong class="text-accent-primary">{t("exchange.guide")}</strong> · {guide()}
        </Show>
      </div>
    </div>
  );
};
