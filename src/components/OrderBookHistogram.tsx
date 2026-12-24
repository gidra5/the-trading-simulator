import clsx from "clsx";
import { ChartNoAxesColumn, ChartNoAxesCombined, ChartSpline } from "lucide-solid";
import { createEffect, createMemo, createSignal, Show, onCleanup, onMount, type Component, type JSX } from "solid-js";
import { normalizeScaleValue, priceScalePosition, type PriceScaleKind } from "../market/priceScale";
import { themeColors } from "../ui-kit/theme";
import { formatAmount } from "./game/format";
import type { OrderBookHistogramEntry } from "../market/index";
import { t } from "../i18n/game";
import { Button } from "../ui-kit/Button";
import { HistogramNormalization } from "../settings/settings";

type HistogramMode = "cumulative" | "regular";

type OrderBookHistogramProps = {
  data: OrderBookHistogramEntry[];
  price: [number, number];
  priceScale: PriceScaleKind;
  hoveredPrice: number | null;
  at: number | null;
  class?: string;
  style?: JSX.CSSProperties;
  cumulative: boolean;
  normalization: HistogramNormalization;
  onCumulativeChange: (cumulative: boolean) => void;
  onNormalizationChange: (normalization: HistogramNormalization) => void;
  windowFraction: number;
};

type CanvasSize = {
  width: number;
  height: number;
};

const resizeCanvas = (canvas: HTMLCanvasElement, width: number, height: number): CanvasRenderingContext2D | null => {
  const dpr = window.devicePixelRatio || 1;
  const nextWidth = Math.floor(width * dpr) + 2;
  const nextHeight = Math.floor(height * dpr) + 2;

  if (canvas.width !== nextWidth || canvas.height !== nextHeight) {
    canvas.width = nextWidth;
    canvas.height = nextHeight;
  }

  const context = canvas.getContext("2d");
  if (!context) {
    return null;
  }

  context.setTransform(dpr, 0, 0, dpr, 0, 0);
  context.clearRect(0, 0, nextWidth, nextHeight);
  context.imageSmoothingEnabled = false;
  context.lineCap = "round";
  context.lineJoin = "round";
  return context;
};

const oppositeNormalization = (normalization: HistogramNormalization): HistogramNormalization =>
  normalization === HistogramNormalization.Linear ? HistogramNormalization.Logarithmic : HistogramNormalization.Linear;

const histogramMode = (cumulative: boolean): HistogramMode => (cumulative ? "cumulative" : "regular");

const normalizationLabel = (normalization: HistogramNormalization): string =>
  t(`settings.normalization.${normalization}` as const);

const histogramModeLabel = (mode: HistogramMode): string => t(`settings.histogramMode.${mode}` as const);

const getAveragingWindowSize = (rowCount: number, windowFraction: number): number => {
  if (rowCount <= 1) {
    return 1;
  }

  const baseWindowSize = Math.round(rowCount * windowFraction);
  const cappedWindowSize = Math.min(rowCount, baseWindowSize);
  return cappedWindowSize;
};

const averageSeriesOverWindow = (series: number[], windowSize: number, direction: boolean): number[] => {
  if (series.length <= 1 || windowSize <= 1) {
    return [...series];
  }

  const prefixSums = new Array<number>(series.length + 1).fill(0);
  for (let index = 0; index < series.length; index += 1) {
    prefixSums[index + 1] = prefixSums[index] + (series[index] ?? 0);
  }

  return series.map((_, index) => {
    const start = direction ? Math.max(0, index - windowSize) : index;
    const end = direction ? index : Math.min(series.length - 1, index + windowSize);
    const size = end - start + 1;
    return size > 0 ? (prefixSums[end + 1] - prefixSums[start]) / size : 0;
  });
};

const getMaxSeriesValue = (series: number[]): number => {
  return series.reduce((maxValue, value) => Math.max(maxValue, value), 0);
};

const buildCumulativeSeries = (data: OrderBookHistogramEntry[]) => {
  const rowCount = data.reduce((current, entry) => Math.max(current, entry.y), -1) + 1;
  const buySizes = new Array<number>(Math.max(rowCount, 0)).fill(0);
  const sellSizes = new Array<number>(Math.max(rowCount, 0)).fill(0);
  let maxSize = 0;

  for (const entry of data) {
    if (entry.kind !== "buy") {
      sellSizes[entry.y] = (sellSizes[entry.y - 1] ?? 0) + entry.size;
      maxSize = Math.max(maxSize, sellSizes[entry.y]);
    }
  }

  for (let index = data.length - 1; index >= 0; index -= 1) {
    const entry = data[index];
    if (!entry) continue;

    if (entry.kind === "buy") {
      buySizes[entry.y] = (buySizes[entry.y + 1] ?? 0) + entry.size;
      maxSize = Math.max(maxSize, buySizes[entry.y]);
    }
  }

  return { buySizes, sellSizes, maxSize, rowCount };
};

const buildSeries = (data: OrderBookHistogramEntry[], windowFraction: number) => {
  const rowCount = data.reduce((current, entry) => Math.max(current, entry.y), -1) + 1;
  const buySizes = new Array<number>(Math.max(rowCount, 0)).fill(0);
  const sellSizes = new Array<number>(Math.max(rowCount, 0)).fill(0);

  for (const entry of data) {
    if (entry.kind === "buy") {
      buySizes[entry.y] = entry.size;
    } else {
      sellSizes[entry.y] = entry.size;
    }
  }
  const windowSize = getAveragingWindowSize(rowCount, windowFraction);
  const averagedBuy = averageSeriesOverWindow(buySizes, windowSize, false);
  const averagedSell = averageSeriesOverWindow(sellSizes, windowSize, true);
  const maxSize = Math.max(getMaxSeriesValue(averagedBuy), getMaxSeriesValue(averagedSell));

  return { buySizes: averagedBuy, sellSizes: averagedSell, maxSize, rowCount };
};

const drawArea = (
  context: CanvasRenderingContext2D,
  series: number[],
  options: {
    baselineX: number;
    connectEndToBaseline: boolean;
    connectStartToBaseline: boolean;
    fill: string;
    graphWidth: number;
    height: number;
    maxSize: number;
    normalization: HistogramNormalization;
    rowCount: number;
    stroke: string;
  },
): void => {
  if (options.maxSize <= 0 || options.rowCount <= 0) {
    return;
  }

  const rowHeight = options.height / options.rowCount;
  const segments: Array<
    Array<{
      x: number;
      y: number;
      row: number;
    }>
  > = [];
  let currentSegment: Array<{ x: number; y: number; row: number }> = [];

  for (let y = 0; y < options.rowCount; y += 1) {
    const pointWidth = normalizeScaleValue(series[y] ?? 0, options.maxSize, options.normalization) * options.graphWidth;

    if (pointWidth <= 0) {
      if (currentSegment.length > 0) {
        segments.push(currentSegment);
        currentSegment = [];
      }
      continue;
    }

    const pointY = options.height - (y + 0.5) * rowHeight;
    currentSegment.push({
      x: options.baselineX + pointWidth,
      y: pointY,
      row: y,
    });
  }

  if (currentSegment.length > 0) {
    segments.push(currentSegment);
  }

  context.fillStyle = options.fill;
  context.strokeStyle = options.stroke;
  context.lineWidth = 2;

  for (const segment of segments) {
    const firstPoint = segment[0];
    const lastPoint = segment[segment.length - 1];
    if (!firstPoint || !lastPoint) continue;

    const startY = options.height - firstPoint.row * rowHeight;
    const endY = options.height - (lastPoint.row + 1) * rowHeight;

    context.beginPath();
    context.moveTo(options.baselineX, startY);
    context.lineTo(firstPoint.x, firstPoint.y);
    for (let index = 1; index < segment.length; index += 1) {
      const point = segment[index];
      if (!point) continue;

      context.lineTo(point.x, point.y);
    }
    context.lineTo(options.baselineX, endY);
    context.closePath();
    context.fill();

    context.beginPath();
    if (options.connectStartToBaseline) {
      context.moveTo(options.baselineX, startY);
      context.lineTo(firstPoint.x, firstPoint.y);
    } else {
      context.moveTo(firstPoint.x, firstPoint.y);
    }

    for (let index = 1; index < segment.length; index += 1) {
      const point = segment[index];
      if (!point) continue;

      context.lineTo(point.x, point.y);
    }

    if (options.connectEndToBaseline) {
      context.lineTo(options.baselineX, endY);
    }

    context.stroke();
  }
};

export const OrderBookHistogram: Component<OrderBookHistogramProps> = (props) => {
  let canvas: HTMLCanvasElement | undefined;
  const [size, setSize] = createSignal<CanvasSize>({ width: 0, height: 0 });

  const series = createMemo(() =>
    props.cumulative ? buildCumulativeSeries(props.data) : buildSeries(props.data, props.windowFraction),
  );
  const hover = createMemo(() => {
    if (props.hoveredPrice === null || !series().rowCount) return null;
    const position = priceScalePosition(props.price, props.hoveredPrice, props.priceScale);
    const { rowCount, buySizes, sellSizes } = series();
    const index = Math.min(rowCount - 1, Math.floor(position * rowCount));
    // The regular chart smooths its line, but the readout uses raw volume.
    const buy = props.cumulative ? buySizes[index] : props.data[2 * index].size;
    const sell = props.cumulative ? sellSizes[index] : props.data[2 * index + 1].size;
    return { top: (1 - position) * size().height, buy, sell };
  });
  onMount(() => {
    if (!canvas) return;

    const updateSize = () => {
      if (!canvas) return;

      setSize({ width: canvas.clientWidth, height: canvas.clientHeight });
    };

    updateSize();

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) {
        updateSize();
        return;
      }

      setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });

    observer.observe(canvas);

    onCleanup(() => {
      observer.disconnect();
    });
  });

  createEffect(() => {
    if (!canvas) return;

    const { width, height } = size();
    const context = resizeCanvas(canvas, width, height);
    if (!context) return;

    const { buySizes, sellSizes, maxSize, rowCount } = series();
    const baselineX = 0;
    const graphWidth = width;

    drawArea(context, buySizes, {
      baselineX,
      connectEndToBaseline: true,
      connectStartToBaseline: !props.cumulative,
      fill: "rgba(34, 197, 94, 0.2)",
      graphWidth,
      height,
      maxSize,
      normalization: props.normalization,
      rowCount,
      stroke: "rgba(74, 222, 128, 0.82)",
    });
    drawArea(context, sellSizes, {
      baselineX,
      connectEndToBaseline: !props.cumulative,
      connectStartToBaseline: true,
      fill: "rgba(248, 113, 113, 0.2)",
      graphWidth,
      height,
      maxSize,
      normalization: props.normalization,
      rowCount,
      stroke: "rgba(251, 146, 60, 0.82)",
    });
    if (!maxSize) return;
    context.font = "11px monospace";
    context.fillStyle = themeColors.text.secondary;
    context.strokeStyle = themeColors.border;
    context.lineWidth = 1;
    const ticks = width < 130 ? 1 : 2;
    for (let i = 0; i <= ticks; i++) {
      const fraction = i / ticks;
      const volume =
        props.normalization === HistogramNormalization.Linear
          ? maxSize * fraction
          : Math.expm1(Math.log1p(maxSize) * fraction);
      const x = Math.round(fraction * (width - 1)) + 0.5;
      context.beginPath();
      context.moveTo(x, height - 19);
      context.lineTo(x, height - 25);
      context.stroke();
      context.textAlign = i === 0 ? "left" : i === ticks ? "right" : "center";
      context.fillText(String(Number(volume.toPrecision(3))), x, height - 5, width / (ticks + 1));
    }
  });

  const normalizationTitle = (): string =>
    t("chart.controls.histogramNormalization", { mode: normalizationLabel(props.normalization) });
  const modeTitle = (): string =>
    t("chart.controls.histogramMode", { mode: histogramModeLabel(histogramMode(props.cumulative)) });

  return (
    <div class={clsx("group relative", props.class)} style={props.style}>
      <canvas ref={canvas} class="pointer-events-none block h-full w-full" />
      <Show when={hover()}>
        {(mark) => (
          <div
            class="pointer-events-none absolute left-0 z-10 border-t border-accent-primary"
            style={{ top: mark().top + "px", width: size().width + "px" }}
          >
            <output
              class="absolute left-3 rounded bg-surface-body p-1 font-mono-primary-xs-rg"
              data-at={props.at}
              style={mark().top > 54 ? { bottom: "4px" } : { top: "4px" }}
            >
              <div class="text-success">
                {t("exchange.price.sell")} {formatAmount(mark().buy)}
              </div>
              <div class="text-danger">
                {t("exchange.price.buy")} {formatAmount(mark().sell)}
              </div>
            </output>
          </div>
        )}
      </Show>
      <div class="pointer-events-none absolute right-2 top-2 flex items-center gap-1 rounded border border-border bg-surface-body/88 p-1 opacity-0 shadow-lg backdrop-blur transition-opacity duration-150 group-focus-within:pointer-events-auto group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:opacity-100">
        <Button
          active={props.cumulative}
          aria-label={modeTitle()}
          aria-pressed={props.cumulative}
          size="sm"
          title={modeTitle()}
          type="button"
          variant="icon"
          onClick={() => props.onCumulativeChange(!props.cumulative)}
        >
          {props.cumulative ? (
            <ChartNoAxesCombined aria-hidden="true" class="h-3.5 w-3.5" strokeWidth={1.8} />
          ) : (
            <ChartNoAxesColumn aria-hidden="true" class="h-3.5 w-3.5" strokeWidth={1.8} />
          )}
        </Button>
        <Button
          active={props.normalization === HistogramNormalization.Logarithmic}
          aria-label={normalizationTitle()}
          aria-pressed={props.normalization === HistogramNormalization.Logarithmic}
          size="sm"
          title={normalizationTitle()}
          type="button"
          variant="icon"
          onClick={() => props.onNormalizationChange(oppositeNormalization(props.normalization))}
        >
          {props.normalization === HistogramNormalization.Linear ? (
            <ChartNoAxesColumn aria-hidden="true" class="h-3.5 w-3.5" strokeWidth={1.8} />
          ) : (
            <ChartSpline aria-hidden="true" class="h-3.5 w-3.5" strokeWidth={1.8} />
          )}
        </Button>
      </div>
    </div>
  );
};
