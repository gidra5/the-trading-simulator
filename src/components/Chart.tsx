import {
  createEffect,
  createMemo,
  createSignal,
  createUniqueId,
  For,
  onCleanup,
  onMount,
  Show,
  type Component,
  type JSX,
} from "solid-js";
import type { OrderBookHeatmapEntry, MarketState, PriceCandle } from "../market/index";
import clsx from "clsx";
import { ChartNoAxesColumn, ChevronLeft, ChevronRight } from "lucide-solid";
import {
  normalizeScaleValue,
  priceAtScalePosition,
  priceScalePosition,
  scaledPriceRange,
  unscalePrice,
  type PriceScaleKind,
} from "../market/priceScale";
import {
  drawFrame,
  getCanvasResolution,
  initializeRenderer,
  type RendererState,
  writeCandleInstances,
  writeChartUniforms,
  writeHeatmapTexture,
} from "./chartUtils";
import { computeEma, computeSma, computeBollinger, type ChartPriceLevel } from "./chartIndicators";
import { createChartControls } from "./chartControls";
import { createThrottledMemo, formatNumber } from "../utils";
import { t } from "../i18n/game";
import { themeColors } from "../ui-kit/theme";
import { Button } from "../ui-kit/Button";
import { ChartControlsOverlay, type ChartOverlayControls } from "./ChartControlsOverlay";
import type { HistogramNormalization } from "../settings/settings";
import { OrderBookHistogram } from "./OrderBookHistogram";

export type ChartViewport = {
  time: [from: number, to: number];
  price: [min: number, max: number];
  resolution: [time: number, price: number];
};

type ChartHistogram = {
  cumulative: boolean;
  query: MarketState["getOrderBookHistogram"];
  now: () => number;
  normalization: HistogramNormalization;
  windowFraction: number;
};

type ChartProps = {
  priceCandles: PriceCandle[];
  priceLevels: ChartPriceLevel[];
  orderBookHeatmap: OrderBookHeatmapEntry[] | null;
  orderBookHistogram: ChartHistogram | null;
  controls: ChartOverlayControls;
  isOrderBookHistogramVisible: boolean;
  onOrderBookHistogramCumulativeChange: (cumulative: boolean) => void;
  onOrderBookHistogramNormalizationChange: (normalization: HistogramNormalization) => void;
  onOrderBookHistogramVisibilityChange: (visible: boolean) => void;
  viewport: ChartViewport;
  candleInterval: number;
  onViewportChange: (viewport: ChartViewport) => void;
  class?: string;
  style?: JSX.CSSProperties;
};

const indicatorColors = { ema: "#ffce72", sma: "#e0aaff", bollinger: "#93baff" };
const levelColors = {
  entry: "#e2e8f0",
  buy: "#6ee7b7",
  sell: "#fda4af",
  stop: "#ff806b",
  target: "#4ade80",
  alert: "#fbbf24",
};

const viewportMatches = (left: ChartViewport, right: ChartViewport): boolean =>
  left.time[0] === right.time[0] &&
  left.time[1] === right.time[1] &&
  left.price[0] === right.price[0] &&
  left.price[1] === right.price[1] &&
  left.resolution[0] === right.resolution[0] &&
  left.resolution[1] === right.resolution[1];

// TODO: fixed candle interval relative to viewport
// TODO: micro and macro candles to smoothly transition between scales
// todo: drawing tools?
// todo: smooth transition between scales
// todo: move constants into settings
// todo: review slop
type ChartMark = {
  label: string;
  position: number;
};

type PointerPosition = {
  x: number;
  y: number;
};

type ChartSize = {
  width: number;
  height: number;
};

type ActiveMarkLabelProps = {
  backgroundClass: string;
  backgroundY: number;
  dominantBaseline?: "middle";
  dy: string;
  label: string;
  textAnchor: "end" | "middle";
  textClass: string;
  x: number;
  y: number;
};

// todo: review slop
const maxMarkGapPx = 160;
const markLabelPaddingPx = 8;
const markLabelCornerFadeStartPx = -4;
const priceMarkLabelFadePx = 20;
const timeMarkLabelFadePx = 16;
const priceMarkLabelBandWidthPx = 72;

const timeMarkLabelBandHeightPx = 28;
const timeMarkLabelOverflowPx = 56;
const activeMarkLabelBackgroundHeightPx = 16;
const activeMarkLabelBackgroundHorizontalPaddingPx = 4;
const activeMarkLabelBackgroundRadiusPx = 3;
const markLabelBackgroundColor = themeColors.surface.body;
const priceMarkBaseInterval = 0.25;
const timeMarkBaseInterval = 25_000;

const getDivisibleIntervalAtOrBelow = (maximumInterval: number, baseInterval: number): number => {
  if (maximumInterval <= 0) return baseInterval;

  return baseInterval * 2 ** Math.floor(Math.log2(maximumInterval / baseInterval));
};

const getFixedMarkInterval = (range: [number, number], pixelSpan: number, baseInterval: number): number => {
  const span = range[1] - range[0];
  if (span <= 0 || pixelSpan <= 0) return baseInterval;

  return getDivisibleIntervalAtOrBelow((span * maxMarkGapPx) / pixelSpan, baseInterval);
};

const normalizeMarkValue = (value: number, interval: number): number =>
  Math.abs(value) < interval / 1_000 ? 0 : value;

const ActiveMarkLabel: Component<ActiveMarkLabelProps> = (props) => {
  let text: SVGTextElement | undefined;
  const [textWidth, setTextWidth] = createSignal(0);
  const backgroundWidth = () => textWidth() + activeMarkLabelBackgroundHorizontalPaddingPx * 2;
  const backgroundX = () =>
    props.textAnchor === "middle"
      ? props.x - backgroundWidth() / 2
      : props.x - textWidth() - activeMarkLabelBackgroundHorizontalPaddingPx;

  createEffect(() => {
    props.label;
    if (!text) return;

    setTextWidth(text.getComputedTextLength());
  });

  return (
    <g>
      <rect
        x={backgroundX()}
        y={props.backgroundY}
        width={backgroundWidth()}
        height={activeMarkLabelBackgroundHeightPx}
        rx={activeMarkLabelBackgroundRadiusPx}
        class={props.backgroundClass}
      />
      <text
        ref={text}
        x={props.x}
        y={props.y}
        dy={props.dy}
        dominant-baseline={props.dominantBaseline}
        text-anchor={props.textAnchor}
        class={props.textClass}
      >
        {props.label}
      </text>
    </g>
  );
};

const buildFixedMarks = (
  range: [number, number],
  interval: number,
  positionRange: [number, number],
  formatLabel: (value: number, interval: number) => string,
): ChartMark[] => {
  const span = range[1] - range[0];
  if (span <= 0 || interval <= 0) return [];

  const firstValue = range[0] + span * positionRange[0];
  const lastValue = range[0] + span * positionRange[1];
  const firstIndex = Math.ceil(firstValue / interval);
  const lastIndex = Math.floor(lastValue / interval);
  const marks: ChartMark[] = [];

  for (let index = firstIndex; index <= lastIndex; index += 1) {
    const value = normalizeMarkValue(index * interval, interval);

    marks.push({
      label: formatLabel(value, interval),
      position: (value - range[0]) / span,
    });
  }

  return marks;
};

const trimFixed = (value: string): string => (value.includes(".") ? value.replace(/\.?0+$/, "") : value);

const getDecimalPlaces = (value: number): number => {
  let digits = 0;
  let scaledValue = value;

  while (digits < 8 && Math.abs(Math.round(scaledValue) - scaledValue) > 0.000_000_01) {
    scaledValue *= 10;
    digits += 1;
  }

  return digits;
};

const formatPriceMark = (value: number, interval: number): string => {
  const magnitude = Math.abs(value);
  const magnitudeDigits = magnitude >= 100 ? 2 : magnitude >= 10 ? 3 : 4;
  const digits = Math.max(magnitudeDigits, getDecimalPlaces(interval));
  return formatNumber(value, digits);
};

const formatScaledPriceMark = (value: number, interval: number, priceScale: PriceScaleKind): string => {
  const price = unscalePrice(value, priceScale);
  const priceInterval = priceScale === "linear" ? interval : price * (2 ** interval - 1);

  return formatPriceMark(price, priceInterval);
};

const formatDuration = (milliseconds: number, interval: number): string => {
  const sign = milliseconds < 0 ? "-" : "";
  const absoluteMilliseconds = Math.abs(milliseconds);

  if (interval < 60_000) {
    const digits = getDecimalPlaces(interval / 1_000);
    return `${sign}${trimFixed((absoluteMilliseconds / 1_000).toFixed(digits))}s`;
  }

  const totalSeconds = Math.floor(absoluteMilliseconds / 1_000);
  const seconds = totalSeconds % 60;
  const totalMinutes = Math.floor(totalSeconds / 60);
  const minutes = totalMinutes % 60;
  const hours = Math.floor(totalMinutes / 60);

  if (hours > 0) {
    return `${sign}${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }

  return `${sign}${minutes}:${String(seconds).padStart(2, "0")}`;
};

const formatCursorDuration = (milliseconds: number, interval: number): string => {
  const sign = milliseconds < 0 ? "-" : "";
  const absoluteMilliseconds = Math.abs(milliseconds);

  if (interval < 60_000) {
    const digits = getDecimalPlaces(interval / 1_000);
    return `${sign}${(absoluteMilliseconds / 1_000).toFixed(digits)}s`;
  }

  return formatDuration(milliseconds, interval);
};

const paintCanvas = (context: CanvasRenderingContext2D, props: ChartProps) => {
  const { width, height } = context.canvas;
  const { viewport, orderBookHeatmap, priceCandles, candleInterval, controls } = props;
  context.fillStyle = themeColors.surface.body;
  context.fillRect(0, 0, width, height);
  if (orderBookHeatmap) {
    const max = orderBookHeatmap.reduce((peak, cell) => Math.max(peak, cell.size), 0);
    for (const cell of orderBookHeatmap) {
      const amount = normalizeScaleValue(cell.size, max, controls.heatmapNormalization);
      context.fillStyle = amount > 0.75 ? themeColors.warning : themeColors.accent.secondary;
      context.globalAlpha = amount;
      context.fillRect(cell.x, height - 1 - cell.y, 2, 2);
    }
    context.globalAlpha = 1;
  }
  const [start, end] = viewport.time;
  const scale = width / (end - start);
  const barWidth = Math.max(1, Math.floor(scale * candleInterval * 0.72));
  const y = (price: number) =>
    Math.round(height * (1 - priceScalePosition(viewport.price, price, controls.priceScale)));
  for (const bar of priceCandles) {
    if (bar.time + candleInterval < start || bar.time > end) continue;
    const x = Math.round((bar.time - start + candleInterval / 2) * scale);
    const open = y(bar.open);
    const close = y(bar.close);
    context.fillStyle = bar.close >= bar.open ? themeColors.success : themeColors.danger;
    context.fillRect(x, y(bar.high), 1, Math.max(1, y(bar.low) - y(bar.high)));
    context.fillRect(
      x - Math.floor(barWidth / 2),
      Math.min(open, close),
      barWidth,
      Math.max(1, Math.abs(open - close)),
    );
  }
};

export const Chart: Component<ChartProps> = (props) => {
  let container: HTMLDivElement | undefined;
  let canvas: HTMLCanvasElement | undefined;
  let renderer: RendererState | undefined;
  const [canvasContext, setCanvasContext] = createSignal<CanvasRenderingContext2D | null>(null);
  let animationFrame = 0;
  let configuredWidth = 0;
  let configuredHeight = 0;
  let lastReportedViewport: ChartViewport | undefined;
  let lastWrittenHeatmap: OrderBookHeatmapEntry[] | undefined;
  let lastWrittenHeatmapNormalization: PriceScaleKind | undefined;
  let frameRateWindowStart = 0;
  let frameCount = 0;

  const [status, setStatus] = createSignal<string | null>(null);
  const [isDragging, setIsDragging] = createSignal(false);
  const [frameRate, setFrameRate] = createSignal<number | null>(null);
  const [pointerPosition, setPointerPosition] = createSignal<PointerPosition | null>(null);
  const [plotSize, setPlotSize] = createSignal<ChartSize>({ width: 1, height: 1 });
  const [surfaceSize, setSurfaceSize] = createSignal<ChartSize>({ width: 1, height: 1 });
  const [renderedOrderBookHistogram, setRenderedOrderBookHistogram] = createSignal<ChartHistogram | null>(
    props.orderBookHistogram,
  );
  const timeMarkPositionOverflow = (): number => timeMarkLabelOverflowPx / plotSize().width;
  const timeMarkPositionRange = (): [number, number] => [-timeMarkPositionOverflow(), 1 + timeMarkPositionOverflow()];
  const overlayId = createUniqueId();
  const priceLabelClipId = `${overlayId}-price-label-clip`;
  const timeLabelClipId = `${overlayId}-time-label-clip`;
  const priceLabelGradientId = `${overlayId}-price-label-gradient`;
  const timeLabelGradientId = `${overlayId}-time-label-gradient`;
  const priceLabelMaskId = `${overlayId}-price-label-mask`;
  const timeLabelMaskId = `${overlayId}-time-label-mask`;
  const priceLabelMaskGradientId = `${overlayId}-price-label-mask-gradient`;
  const timeLabelMaskGradientId = `${overlayId}-time-label-mask-gradient`;
  const scaledViewportPrice = createMemo(() => scaledPriceRange(props.viewport.price, props.controls.priceScale));
  const priceMarkInterval = createMemo(() =>
    getFixedMarkInterval(scaledViewportPrice(), props.viewport.resolution[1], priceMarkBaseInterval),
  );
  const timeMarkInterval = createMemo(() =>
    getFixedMarkInterval(props.viewport.time, props.viewport.resolution[0], timeMarkBaseInterval),
  );
  const priceMarks = createMemo(() =>
    buildFixedMarks(scaledViewportPrice(), priceMarkInterval(), [0, 1], (value, interval) =>
      formatScaledPriceMark(value, interval, props.controls.priceScale),
    ),
  );
  const timeMarks = createMemo(() =>
    buildFixedMarks(props.viewport.time, timeMarkInterval(), timeMarkPositionRange(), formatDuration),
  );
  const latestPriceMark = createMemo(() => {
    const latestCandle = props.priceCandles[props.priceCandles.length - 1];
    if (!latestCandle) return null;

    const priceRange = scaledViewportPrice();
    const priceSpan = priceRange[1] - priceRange[0];
    if (priceSpan <= 0) return null;

    const position = priceScalePosition(props.viewport.price, latestCandle.close, props.controls.priceScale);
    if (position < 0 || position > 1) return null;

    return {
      label: formatPriceMark(latestCandle.close, priceMarkInterval()),
      position,
    };
  });
  const pointerPriceMark = createMemo(() => {
    const pointer = pointerPosition();
    if (!pointer) return null;

    const price = priceAtScalePosition(props.viewport.price, 1 - pointer.y, props.controls.priceScale);

    return {
      price,
      label: formatPriceMark(price, priceMarkInterval()),
      position: 1 - pointer.y,
    };
  });
  const pointerTimeMark = createMemo(() => {
    const pointer = pointerPosition();
    if (!pointer) return null;

    const timeSpan = props.viewport.time[1] - props.viewport.time[0];
    const time = props.viewport.time[0] + timeSpan * pointer.x;

    return {
      time,
      label: formatCursorDuration(time, timeMarkInterval()),
      position: pointer.x,
    };
  });

  const inspectedAt = createMemo(() => {
    const histogram = props.orderBookHistogram;
    if (!histogram) return null;
    const at = pointerTimeMark()?.time ?? props.viewport.time[1];
    return at < histogram.now() ? at : null;
  });
  const depth = createThrottledMemo(() => {
    const histogram = props.orderBookHistogram;
    const at = inspectedAt();
    if (!histogram) return { at, data: [] };
    return {
      at,
      data: histogram.query(
        {
          price: props.viewport.price,
          resolution: props.viewport.resolution[1],
          priceScale: props.controls.priceScale,
        },
        at,
      ),
    };
  }, 40);

  const reportViewport = (viewport: Pick<ChartViewport, "time" | "price">) => {
    if (!canvas) {
      return;
    }

    const nextViewport: ChartViewport = {
      time: viewport.time,
      price: viewport.price,
      resolution: getCanvasResolution(canvas),
    };

    if (lastReportedViewport && viewportMatches(lastReportedViewport, nextViewport)) {
      return;
    }

    lastReportedViewport = nextViewport;
    props.onViewportChange(nextViewport);
  };

  const updateViewport = (viewport: Pick<ChartViewport, "time" | "price">): void => {
    reportViewport(viewport);
  };

  const syncChartSize = (): void => {
    if (!canvas || !container) return;

    const plotWidth = Math.max(1, canvas.clientWidth);
    const plotHeight = Math.max(1, canvas.clientHeight);
    const surfaceWidth = Math.max(1, container.clientWidth);
    const surfaceHeight = Math.max(1, container.clientHeight);

    setPlotSize((current) => {
      if (current.width === plotWidth && current.height === plotHeight) return current;
      return { width: plotWidth, height: plotHeight };
    });
    setSurfaceSize((current) => {
      if (current.width === surfaceWidth && current.height === surfaceHeight) return current;
      return { width: surfaceWidth, height: surfaceHeight };
    });
  };

  const markX = (position: number): number => position * plotSize().width;
  const markY = (position: number): number => (1 - position) * plotSize().height;
  const toggles = props.controls.toggles;
  const ema = createMemo(() => (toggles.isEmaEnabled() ? computeEma(props.priceCandles) : []));
  const sma = createMemo(() => (toggles.isSmaEnabled() ? computeSma(props.priceCandles) : []));
  const bands = createMemo(() => (toggles.isBollingerEnabled() ? computeBollinger(props.priceCandles) : []));
  const position = (price: number) => priceScalePosition(props.viewport.price, price, props.controls.priceScale);
  const points = <T extends { time: number }>(series: T[], price: (point: T) => number) => {
    const [start, end] = props.viewport.time;
    const interval = props.candleInterval;
    return series
      .filter(({ time }) => time >= start - 2 * interval && time <= end + interval)
      .map((point) => {
        const x = markX((point.time - start + interval / 2) / (end - start));
        // A lower band can extend below zero, outside the logarithmic domain.
        const value = price(point);
        const y =
          props.controls.priceScale === "logarithmic" && value <= 0 ? plotSize().height + 1 : markY(position(value));
        return `${x},${y}`;
      });
  };
  const rails = createMemo(() => {
    const upper = points(bands(), (p) => p.upper);
    const lower = points(bands(), (p) => p.lower);
    return { upper: upper.join(" "), lower: lower.join(" "), area: upper.concat(lower.reverse()).join(" ") };
  });
  const visibleLevels = createMemo(() => {
    const levels = props.priceLevels
      .map((level) => ({ ...level, position: position(level.price) }))
      .filter((level) => level.position >= 0 && level.position <= 1)
      .sort((a, b) => b.position - a.position);
    // Keep the lines at their exact prices and stagger only the badges.
    const bottom = plotSize().height - timeMarkLabelBandHeightPx - 9;
    const count = Math.min(levels.length, Math.floor((bottom + 9) / 18));
    let next = 9;
    return levels.map((level, index) => {
      const y = markY(level.position);
      const badge = Math.min(Math.max(next, y), bottom - (count - index - 1) * 18);
      next = badge + 18;
      return { ...level, y, badge: index < count ? badge : null };
    });
  });
  const priceLabelBandWidth = (): number => Math.min(priceMarkLabelBandWidthPx, surfaceSize().width);
  const timeLabelBandHeight = (): number => Math.min(timeMarkLabelBandHeightPx, surfaceSize().height);
  const priceLabelBandX = (): number => surfaceSize().width - priceLabelBandWidth();
  const priceLabelBandHeight = (): number => surfaceSize().height - timeLabelBandHeight();
  const timeLabelBandY = (): number => surfaceSize().height - timeLabelBandHeight();
  const hasOrderBookHistogram = (): boolean => renderedOrderBookHistogram() !== null;
  const isOrderBookHistogramOpen = (): boolean =>
    props.isOrderBookHistogramVisible && renderedOrderBookHistogram() !== null;
  const timeLabelBandWidth = (): number =>
    hasOrderBookHistogram() ? plotSize().width : surfaceSize().width - priceLabelBandWidth();
  const timeLabelBackgroundWidth = (): number => (hasOrderBookHistogram() ? plotSize().width : surfaceSize().width);
  const priceLabelX = (): number => surfaceSize().width - markLabelPaddingPx;
  const timeLabelY = (): number => surfaceSize().height - markLabelPaddingPx;
  const labelFadeStartAfterBand = (): number => -markLabelCornerFadeStartPx;
  const priceLabelClipHeight = (): number =>
    Math.min(surfaceSize().height, priceLabelBandHeight() + labelFadeStartAfterBand() + priceMarkLabelFadePx);
  const timeLabelClipWidth = (): number =>
    hasOrderBookHistogram()
      ? timeLabelBandWidth()
      : Math.min(surfaceSize().width, timeLabelBandWidth() + labelFadeStartAfterBand() + timeMarkLabelFadePx);
  const histogramToggleLabel = (): string =>
    t(props.isOrderBookHistogramVisible ? "chart.hideHistogram" : "chart.showHistogram");
  const histogramWidth = () => Math.min(220, Math.round(surfaceSize().width * 0.48));
  const histogramToggleRight = (): string => (isOrderBookHistogramOpen() ? `${histogramWidth() - 1}px` : "0");
  const histogramPanelWidth = (): string => (isOrderBookHistogramOpen() ? `${histogramWidth()}px` : "0");
  const histogramPanelStyle = (): JSX.CSSProperties => ({
    opacity: isOrderBookHistogramOpen() ? 1 : 0,
    width: histogramPanelWidth(),
  });
  const histogramToggleStyle = (): JSX.CSSProperties => ({
    right: histogramToggleRight(),
    transition: "right 180ms ease, background-color 160ms ease, border-color 160ms ease, color 160ms ease",
  });
  const labelFadeOffset = (position: number, span: number): string =>
    `${Math.min(100, Math.max(0, (position / Math.max(span, 1)) * 100))}%`;
  const priceLabelFadeOffset = (): string => labelFadeOffset(priceMarkLabelFadePx, priceLabelClipHeight());
  const timeLabelFadeOffset = (): string => labelFadeOffset(timeMarkLabelFadePx, timeLabelClipWidth());
  const priceLabelFadeEndOffset = (): string =>
    labelFadeOffset(
      priceLabelBandHeight() + labelFadeStartAfterBand() + priceMarkLabelFadePx - 8,
      priceLabelClipHeight(),
    );
  const timeLabelFadeEndOffset = (): string =>
    labelFadeOffset(
      hasOrderBookHistogram()
        ? timeLabelBandWidth()
        : timeLabelBandWidth() + labelFadeStartAfterBand() + timeMarkLabelFadePx,
      timeLabelClipWidth(),
    );
  const priceLabelFadeStartOffset = (): string =>
    labelFadeOffset(priceLabelBandHeight() + labelFadeStartAfterBand() - 8, priceLabelClipHeight());
  const timeLabelFadeStartOffset = (): string =>
    labelFadeOffset(
      hasOrderBookHistogram()
        ? timeLabelBandWidth() - timeMarkLabelFadePx
        : timeLabelBandWidth() + labelFadeStartAfterBand(),
      timeLabelClipWidth(),
    );

  const controls = createChartControls({
    getCanvas: () => canvas,
    getPriceScale: () => props.controls.priceScale,
    getViewport: () => props.viewport,
    setDragging: setIsDragging,
    updateViewport,
  });

  createEffect(() => {
    const histogram = props.orderBookHistogram;
    if (histogram) setRenderedOrderBookHistogram(histogram);
  });

  const readPointerPosition = (event: PointerEvent | WheelEvent): PointerPosition | null => {
    if (!canvas) return null;

    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    if (x < 0 || y < 0 || x > rect.width || y > rect.height) return null;

    return {
      x: rect.width === 0 ? 0 : x / rect.width,
      y: rect.height === 0 ? 0 : y / rect.height,
    };
  };

  const updatePointerPosition = (event: PointerEvent | WheelEvent): void => {
    setPointerPosition(readPointerPosition(event));
  };

  const handlePointerDown = (event: PointerEvent): void => {
    updatePointerPosition(event);
    controls.handlePointerDown(event);
  };

  const handlePointerMove = (event: PointerEvent): void => {
    updatePointerPosition(event);
    controls.handlePointerMove(event);
  };

  const handlePointerUp = (event: PointerEvent): void => {
    updatePointerPosition(event);
    controls.handlePointerUp(event);
  };

  const handlePointerCancel = (event: PointerEvent): void => {
    setPointerPosition(null);
    controls.handlePointerCancel(event);
  };

  const clearPointerPosition = (): void => {
    setPointerPosition(null);
  };

  const handleWheel = (event: WheelEvent): void => {
    updatePointerPosition(event);
    controls.handleWheel(event);
  };

  const syncCanvasSize = () => {
    if (!canvas) return false;

    syncChartSize();
    const [width, height] = getCanvasResolution(canvas);

    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }

    if (renderer && (configuredWidth !== width || configuredHeight !== height)) {
      renderer.context.configure({
        device: renderer.device,
        format: renderer.format,
        alphaMode: "opaque",
      });
      configuredWidth = width;
      configuredHeight = height;
    }

    reportViewport(props.viewport);
    return true;
  };

  createEffect(() => {
    const context = canvasContext();
    if (context) paintCanvas(context, props);
  });

  const draw = () => {
    if (!syncCanvasSize() || !renderer) return;

    writeChartUniforms(renderer, props.viewport, props.candleInterval, props.controls.priceScale);
    if (
      props.orderBookHeatmap &&
      (props.orderBookHeatmap !== lastWrittenHeatmap ||
        props.controls.heatmapNormalization !== lastWrittenHeatmapNormalization)
    ) {
      writeHeatmapTexture(renderer, props.orderBookHeatmap, props.controls.heatmapNormalization);
      lastWrittenHeatmap = props.orderBookHeatmap;
      lastWrittenHeatmapNormalization = props.controls.heatmapNormalization;
    } else if (!props.orderBookHeatmap) {
      lastWrittenHeatmap = undefined;
      lastWrittenHeatmapNormalization = undefined;
    }
    const candleInstanceCount = writeCandleInstances(
      renderer,
      props.viewport,
      props.priceCandles,
      props.candleInterval,
      props.controls.priceScale,
    );
    drawFrame(renderer, candleInstanceCount, props.orderBookHeatmap !== null);
  };

  onMount(() => {
    syncChartSize();
    reportViewport(props.viewport);

    let disposed = false;
    void (async () => {
      if (!canvas) return;
      try {
        renderer = await initializeRenderer(canvas);
        if (disposed) {
          renderer.device.destroy();
          return;
        }
      } catch {
        if (disposed) return;
        syncCanvasSize();
        const context = canvas.getContext("2d");
        if (!context) {
          setStatus(t("exchange.chartUnavailable"));
          return;
        }
        setCanvasContext(context);
      }

      const renderFrame = (timestamp: number) => {
        if (frameRateWindowStart === 0) {
          frameRateWindowStart = timestamp;
        }

        draw();
        frameCount += 1;

        const elapsed = timestamp - frameRateWindowStart;
        if (elapsed >= 500) {
          setFrameRate((frameCount * 1000) / elapsed);
          frameCount = 0;
          frameRateWindowStart = timestamp;
        }

        animationFrame = window.requestAnimationFrame(renderFrame);
      };

      animationFrame = window.requestAnimationFrame(renderFrame);
    })();

    onCleanup(() => {
      disposed = true;
      renderer?.device.destroy();
      if (animationFrame !== 0) {
        window.cancelAnimationFrame(animationFrame);
        animationFrame = 0;
      }
      renderer = undefined;
      configuredWidth = 0;
      configuredHeight = 0;
      lastReportedViewport = undefined;
      lastWrittenHeatmap = undefined;
      lastWrittenHeatmapNormalization = undefined;
      frameRateWindowStart = 0;
      frameCount = 0;
      setFrameRate(null);
    });
  });

  return (
    <div ref={container} class={clsx("relative flex overflow-hidden", props.class ?? "")} style={props.style}>
      <div class="group relative h-full min-w-0 flex-1">
        <canvas
          ref={canvas}
          class={clsx(
            "block h-full w-full touch-none",
            isDragging() && "cursor-grabbing",
            !isDragging() && "cursor-grab",
          )}
          onPointerDown={handlePointerDown}
          onPointerEnter={handlePointerMove}
          onPointerMove={handlePointerMove}
          onPointerLeave={() => setPointerPosition(null)}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
          onWheel={handleWheel}
        />
        <div class="pointer-events-none absolute left-2 top-2 z-1 flex flex-wrap gap-2 rounded bg-surface-body/90 px-2 py-1 font-mono text-[10px] empty:hidden sm:text-xs">
          <Show when={toggles.isEmaEnabled()}>
            <span style={{ color: indicatorColors.ema }}>{t("chart.controls.ema")}</span>
          </Show>
          <Show when={toggles.isSmaEnabled()}>
            <span style={{ color: indicatorColors.sma }}>{t("chart.controls.sma")}</span>
          </Show>
          <Show when={toggles.isBollingerEnabled()}>
            <span style={{ color: indicatorColors.bollinger }}>
              {t(plotSize().width < 480 ? "chart.controls.bollingerShort" : "chart.controls.bollinger")}
            </span>
          </Show>
        </div>
        <div
          class="pointer-events-none absolute right-3 top-3 z-20 opacity-0 transition-opacity duration-150 group-focus-within:pointer-events-auto group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:opacity-100"
          style={plotSize().width < 400 ? { left: "6px", width: surfaceSize().width - 12 + "px" } : {}}
          onPointerEnter={clearPointerPosition}
          onPointerMove={clearPointerPosition}
        >
          <ChartControlsOverlay
            controls={props.controls}
            frameRate={frameRate()}
            viewport={props.viewport}
            onViewportChange={props.onViewportChange}
          />
        </div>
      </div>
      <Show when={renderedOrderBookHistogram()}>
        {(histogram) => (
          <div
            class="h-full shrink-0 overflow-hidden transition-[width,opacity] duration-200 ease-out"
            aria-hidden={!isOrderBookHistogramOpen()}
            inert={!isOrderBookHistogramOpen()}
            style={histogramPanelStyle()}
          >
            <OrderBookHistogram
              class={clsx(
                "block h-full pr-16 transition-transform duration-200 ease-out",
                isOrderBookHistogramOpen() ? "translate-x-0" : "translate-x-full",
              )}
              cumulative={histogram().cumulative}
              data={depth().data}
              hoveredPrice={pointerPriceMark()?.price ?? null}
              price={props.viewport.price}
              priceScale={props.controls.priceScale}
              at={depth().at}
              normalization={histogram().normalization}
              onCumulativeChange={props.onOrderBookHistogramCumulativeChange}
              onNormalizationChange={props.onOrderBookHistogramNormalizationChange}
              style={{ width: `${histogramWidth()}px` }}
              windowFraction={histogram().windowFraction}
            />
          </div>
        )}
      </Show>
      <Button
        aria-label={histogramToggleLabel()}
        aria-pressed={props.isOrderBookHistogramVisible}
        class="absolute top-1/2 z-10 h-12! min-h-12! w-8! min-w-8! -translate-y-1/2 rounded-l-md! rounded-r-none! border-border! border-r-0! bg-surface-secondary/95! text-text-secondary shadow-lg backdrop-blur hover:border-accent-secondary! hover:bg-surface-primary! hover:text-text-primary"
        size="md"
        style={histogramToggleStyle()}
        title={histogramToggleLabel()}
        type="button"
        variant="icon"
        onClick={() => props.onOrderBookHistogramVisibilityChange(!props.isOrderBookHistogramVisible)}
        onPointerEnter={clearPointerPosition}
        onPointerMove={clearPointerPosition}
      >
        <span class="flex flex-col items-center gap-0.5">
          <ChartNoAxesColumn aria-hidden="true" class="h-4 w-4" strokeWidth={1.8} />
          <Show
            fallback={<ChevronLeft aria-hidden="true" class="h-3 w-3" strokeWidth={2.2} />}
            when={props.isOrderBookHistogramVisible}
          >
            <ChevronRight aria-hidden="true" class="h-3 w-3" strokeWidth={2.2} />
          </Show>
        </span>
      </Button>
      <svg class="pointer-events-none absolute inset-0 h-full w-full overflow-hidden" aria-hidden="true">
        <defs>
          <linearGradient
            id={priceLabelGradientId}
            gradientUnits="userSpaceOnUse"
            x1={priceLabelBandX()}
            x2={surfaceSize().width}
            y1="0"
            y2="0"
          >
            <stop offset="0%" stop-color={markLabelBackgroundColor} stop-opacity="0" />
            <stop offset="55%" stop-color={markLabelBackgroundColor} stop-opacity="0.72" />
            <stop offset="100%" stop-color={markLabelBackgroundColor} stop-opacity="0.96" />
          </linearGradient>
          <linearGradient
            id={timeLabelGradientId}
            gradientUnits="userSpaceOnUse"
            x1="0"
            x2="0"
            y1={timeLabelBandY()}
            y2={surfaceSize().height}
          >
            <stop offset="0%" stop-color={markLabelBackgroundColor} stop-opacity="0" />
            <stop offset="55%" stop-color={markLabelBackgroundColor} stop-opacity="0.72" />
            <stop offset="100%" stop-color={markLabelBackgroundColor} stop-opacity="0.96" />
          </linearGradient>
          <linearGradient id={priceLabelMaskGradientId} x1="0%" x2="0%" y1="0%" y2="100%">
            <stop offset="0%" stop-color="black" />
            <stop offset={priceLabelFadeOffset()} stop-color="white" />
            <stop offset={priceLabelFadeStartOffset()} stop-color="white" />
            <stop offset={priceLabelFadeEndOffset()} stop-color="black" />
            <stop offset="100%" stop-color="black" />
          </linearGradient>
          <linearGradient id={timeLabelMaskGradientId} x1="0%" x2="100%" y1="0%" y2="0%">
            <stop offset="0%" stop-color="black" />
            <stop offset={timeLabelFadeOffset()} stop-color="white" />
            <stop offset={timeLabelFadeStartOffset()} stop-color="white" />
            <stop offset={timeLabelFadeEndOffset()} stop-color="black" />
            <stop offset="100%" stop-color="black" />
          </linearGradient>
          <clipPath id={priceLabelClipId} clipPathUnits="userSpaceOnUse">
            <rect x={priceLabelBandX()} y="0" width={priceLabelBandWidth()} height={priceLabelClipHeight()} />
          </clipPath>
          <clipPath id={timeLabelClipId} clipPathUnits="userSpaceOnUse">
            <rect x="0" y={timeLabelBandY()} width={timeLabelClipWidth()} height={timeLabelBandHeight()} />
          </clipPath>
          <mask
            id={priceLabelMaskId}
            maskUnits="userSpaceOnUse"
            x={priceLabelBandX()}
            y="0"
            width={priceLabelBandWidth()}
            height={priceLabelClipHeight()}
          >
            <rect
              x={priceLabelBandX()}
              y="0"
              width={priceLabelBandWidth()}
              height={priceLabelClipHeight()}
              fill={`url(#${priceLabelMaskGradientId})`}
            />
          </mask>
          <mask
            id={timeLabelMaskId}
            maskUnits="userSpaceOnUse"
            x="0"
            y={timeLabelBandY()}
            width={timeLabelClipWidth()}
            height={timeLabelBandHeight()}
          >
            <rect
              x="0"
              y={timeLabelBandY()}
              width={timeLabelClipWidth()}
              height={timeLabelBandHeight()}
              fill={`url(#${timeLabelMaskGradientId})`}
            />
          </mask>
        </defs>
        <For each={priceMarks()}>
          {(mark) => {
            const y = () => markY(mark.position);

            return <line x1="0" x2={surfaceSize().width} y1={y()} y2={y()} stroke="rgba(148, 163, 184, 0.16)" />;
          }}
        </For>
        <For each={timeMarks()}>
          {(mark) => {
            const x = () => markX(mark.position);

            return <line x1={x()} x2={x()} y1="0" y2={surfaceSize().height} stroke="rgba(148, 163, 184, 0.12)" />;
          }}
        </For>
        <Show when={latestPriceMark()}>
          {(mark) => {
            const y = () => markY(mark().position);

            return <line x1="0" x2={surfaceSize().width} y1={y()} y2={y()} stroke="rgba(34, 211, 238, 0.58)" />;
          }}
        </Show>
        <svg width={plotSize().width} height={plotSize().height} overflow="hidden" fill="none">
          <Show when={bands().length}>
            <polygon points={rails().area} fill={indicatorColors.bollinger} fill-opacity="0.13" />
            <g stroke={indicatorColors.bollinger} stroke-width="1.25">
              <polyline points={rails().upper} />
              <polyline points={rails().lower} />
            </g>
          </Show>
          <Show when={ema().length}>
            <polyline points={points(ema(), (p) => p.value).join(" ")} stroke={indicatorColors.ema} stroke-width="2" />
          </Show>
          <Show when={sma().length}>
            <polyline points={points(sma(), (p) => p.value).join(" ")} stroke={indicatorColors.sma} stroke-width="2" />
          </Show>
          <For each={visibleLevels()}>
            {(level) => (
              <line
                x1="0"
                x2="100%"
                y1={level.y}
                y2={level.y}
                stroke={levelColors[level.tone]}
                stroke-dasharray={level.dashed ? "5 4" : undefined}
                stroke-opacity="0.85"
              />
            )}
          </For>
          <For each={visibleLevels()}>
            {(level) => {
              const color = levelColors[level.tone];
              const width = level.label.length * 6.2 + 14;
              const right = () => plotSize().width - (hasOrderBookHistogram() ? 36 : priceMarkLabelBandWidthPx + 4);
              return (
                <Show when={level.badge !== null}>
                  <g transform={`translate(${right()},${level.badge})`} data-level={level.id}>
                    <rect
                      x={-width}
                      y="-8"
                      width={width}
                      height="16"
                      rx="6"
                      fill={markLabelBackgroundColor}
                      stroke={color}
                    />
                    <text
                      x="-7"
                      y="0"
                      dominant-baseline="central"
                      text-anchor="end"
                      fill={color}
                      class="font-mono text-[10px]"
                    >
                      {level.label}
                    </text>
                  </g>
                </Show>
              );
            }}
          </For>
        </svg>
        <Show when={pointerPriceMark()}>
          {(mark) => {
            const y = () => markY(mark().position);

            return <line x1="0" x2={surfaceSize().width} y1={y()} y2={y()} stroke="rgba(251, 191, 36, 0.58)" />;
          }}
        </Show>
        <Show when={pointerTimeMark()}>
          {(mark) => {
            const x = () => markX(mark().position);

            return <line x1={x()} x2={x()} y1="0" y2={surfaceSize().height} stroke="rgba(251, 191, 36, 0.52)" />;
          }}
        </Show>
        <rect
          x={priceLabelBandX()}
          y="0"
          width={priceLabelBandWidth()}
          height={surfaceSize().height}
          fill={`url(#${priceLabelGradientId})`}
        />
        <rect
          x="0"
          y={timeLabelBandY()}
          width={timeLabelBackgroundWidth()}
          height={timeLabelBandHeight()}
          fill={`url(#${timeLabelGradientId})`}
        />
        <g clip-path={`url(#${priceLabelClipId})`} mask={`url(#${priceLabelMaskId})`}>
          <For each={priceMarks()}>
            {(mark) => (
              <text
                x={priceLabelX()}
                y={markY(mark.position)}
                dy="-4"
                text-anchor="end"
                class="fill-slate-400 font-mono text-[10px]"
              >
                {mark.label}
              </text>
            )}
          </For>
        </g>
        <g clip-path={`url(#${timeLabelClipId})`} mask={`url(#${timeLabelMaskId})`}>
          <For each={timeMarks()}>
            {(mark) => (
              <text
                x={markX(mark.position)}
                y={timeLabelY()}
                text-anchor="middle"
                class="fill-slate-500 font-mono text-[10px]"
              >
                {mark.label}
              </text>
            )}
          </For>
        </g>
        <Show when={latestPriceMark()}>
          {(mark) => {
            const y = () => markY(mark().position);
            const backgroundY = () => y() - activeMarkLabelBackgroundHeightPx / 2;

            return (
              <ActiveMarkLabel
                backgroundClass="fill-cyan-300 transition-none"
                backgroundY={backgroundY()}
                dominantBaseline="middle"
                dy="0"
                label={mark().label}
                textAnchor="end"
                textClass="fill-surface-body font-mono text-[10px]"
                x={priceLabelX()}
                y={y()}
              />
            );
          }}
        </Show>
        <Show when={pointerPriceMark()}>
          {(mark) => {
            const y = () => markY(mark().position);
            const backgroundY = () => y() - activeMarkLabelBackgroundHeightPx / 2;

            return (
              <ActiveMarkLabel
                backgroundClass="fill-amber-300 transition-none"
                backgroundY={backgroundY()}
                dominantBaseline="middle"
                dy="0"
                label={mark().label}
                textAnchor="end"
                textClass="fill-surface-body font-mono text-[10px]"
                x={priceLabelX()}
                y={y()}
              />
            );
          }}
        </Show>
        <Show when={pointerTimeMark()}>
          {(mark) => {
            const x = () => markX(mark().position);

            return (
              <ActiveMarkLabel
                backgroundClass="fill-amber-300 transition-none"
                backgroundY={timeLabelY() - 12}
                dy="0"
                label={mark().label}
                textAnchor="middle"
                textClass="fill-surface-body font-mono text-[10px]"
                x={x()}
                y={timeLabelY()}
              />
            );
          }}
        </Show>
      </svg>
      <Show when={status()}>
        {(message) => (
          <div class="pointer-events-none absolute inset-x-4 bottom-4 rounded border border-amber-300/30 bg-black/40 px-3 py-2 font-mono text-xs text-amber-100 backdrop-blur">
            {message()}
          </div>
        )}
      </Show>
    </div>
  );
};
