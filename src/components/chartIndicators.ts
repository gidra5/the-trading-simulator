import type { AccountSnapshot } from "../economy/account";
import type { PriceCandle } from "../market";

export type ChartPriceLevel = {
  id: string;
  price: number;
  label: string;
  tone: "entry" | "buy" | "sell" | "stop" | "target" | "alert";
  dashed: boolean;
};

type Point = { time: number; value: number };

export function computeSma(candles: PriceCandle[], period = 20) {
  const points: Point[] = [];
  let sum = 0;
  for (let i = 0; i < candles.length; i++) {
    sum += candles[i].close;
    if (i >= period) sum -= candles[i - period].close;
    if (i >= period - 1) points.push({ time: candles[i].time, value: sum / period });
  }
  return points;
}

export function computeEma(candles: PriceCandle[], period = 12) {
  if (candles.length < period) return [];
  // Seed the EMA with the first full window's arithmetic mean.
  let value = candles.slice(0, period).reduce((sum, candle) => sum + candle.close, 0) / period;
  const points = [{ time: candles[period - 1].time, value }];
  const alpha = 2 / (period + 1);
  for (let i = period; i < candles.length; i++) {
    value += alpha * (candles[i].close - value);
    points.push({ time: candles[i].time, value });
  }
  return points;
}

export function computeBollinger(candles: PriceCandle[], period = 20, multiplier = 2) {
  return computeSma(candles, period).map(({ time, value: middle }, start) => {
    let squared = 0;
    for (let i = start; i < start + period; i++) squared += (candles[i].close - middle) ** 2;
    const spread = multiplier * Math.sqrt(squared / period);
    return { time, middle, upper: middle + spread, lower: middle - spread };
  });
}

export function selectChartLevels(
  stock: number,
  plan: AccountSnapshot["exitPlan"],
  orders: AccountSnapshot["activeOrders"],
  mid: number,
) {
  const active = stock !== 0 && plan && !plan.triggered;
  return {
    stop: active ? (stock > 0 ? plan.low : plan.high) : null,
    target: active && plan.trail === null ? (stock > 0 ? plan.high : plan.low) : null,
    orders:
      orders.length <= 12
        ? orders
        : [...orders].sort((a, b) => Math.abs(a.price - mid) - Math.abs(b.price - mid)).slice(0, 12),
  };
}
