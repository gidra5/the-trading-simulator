import type { Game } from "../src/routes/game/createGame";

const mean = (x: number[]) => x.reduce((sum, n) => sum + n, 0) / x.length;
const variance = (x: number[]) => {
  const m = mean(x);
  return mean(x.map((n) => (n - m) ** 2));
};
const cv = (x: number[]) => Math.sqrt(variance(x)) / mean(x);
function correlation(x: number[], lag: number) {
  const a = x.slice(lag),
    b = x.slice(0, -lag);
  const ma = mean(a),
    mb = mean(b);
  return mean(a.map((n, i) => (n - ma) * (b[i] - mb))) / Math.sqrt(variance(a) * variance(b));
}
export function percentile(x: number[], p: number) {
  return quantile(
    x.toSorted((a, b) => a - b),
    p,
  );
}
function quantile(sorted: number[], p: number) {
  const i = (sorted.length - 1) * p;
  return sorted[Math.floor(i)] + (i % 1) * (sorted[Math.ceil(i)] - sorted[Math.floor(i)]);
}

export function tape() {
  const prices: number[] = [],
    spreads: number[] = [],
    distances: number[] = [];
  const signs: number[] = [],
    sizes: number[] = [],
    times: number[] = [];
  let cancels = 0;
  return {
    quote(bid: number, ask: number) {
      const mid = (ask + bid) / 2;
      spreads.push((10000 * (ask - bid)) / mid);
      prices.push(mid);
    },
    trade(time: number, sign: number, size: number) {
      times.push(time);
      signs.push(sign);
      sizes.push(size);
    },
    depth(price: number, touch: number, size: number) {
      if (size === 0) cancels++;
      else distances.push(10000 * Math.abs(price / touch - 1));
    },
    stats() {
      const fields: Record<string, number> = {};
      for (const step of [1, 5, 15, 60]) {
        const closes = prices.filter((_, i) => i % step === 0);
        const r = closes.slice(1).map((price, i) => 10000 * Math.log(price / closes[i]));
        const m = mean(r),
          v = variance(r);
        fields[step + "s σ (bp)"] = Math.sqrt(v);
        fields[step + "s excess kurtosis"] = mean(r.map((n) => (n - m) ** 4)) / v ** 2 - 3;
        fields[step + "s AC1"] = correlation(r, 1);
        if (step === 1) {
          const vol = [];
          for (let i = 0; i + 300 <= r.length; i += 300)
            vol.push(Math.sqrt(r.slice(i, i + 300).reduce((sum, x) => sum + x * x, 0)));
          fields["5m Vol p90/p10"] = percentile(vol, 0.9) / percentile(vol, 0.1);
          fields["Max swing (bp)"] = 10000 * Math.log(Math.max(...prices) / Math.min(...prices));
        }
        const absolute = r.map(Math.abs);
        for (const lag of [1, 3, 5, 10]) {
          if (r.length > lag + 1) fields[step + "s abs AC" + lag] = correlation(absolute, lag);
        }
        if (step > 1) fields["VR(" + step + ")"] = v / (step * fields["1s σ (bp)"] ** 2);
      }
      distances.sort((a, b) => a - b);
      for (const p of [50, 90, 99]) {
        fields["Spread p" + p + " (bp)"] = percentile(spreads, p / 100);
        fields["Depth p" + p + " (bp)"] = quantile(distances, p / 100);
      }
      fields["Cancel/add"] = cancels / distances.length;
      fields["Gap CV"] = cv(times.slice(1).map((n, i) => n - times[i]));
      for (const lag of [1, 5, 15]) fields["Sign AC" + lag] = correlation(signs, lag);
      fields["Size CV"] = cv(sizes);
      fields["Size p99/p50"] = percentile(sizes, 0.99) / percentile(sizes, 0.5);
      return fields;
    },
  };
}

// Read executions at the matching engine boundary. A sweep prints once per resting order.
function observe(game: Game) {
  const data = tape();
  const { market } = game;
  const { takeOrder, makeOrder, cancelOrder } = market;
  market.takeOrder = (...args) => {
    const result = takeOrder(...args);
    if (result.fulfilled) {
      const { timestamp, changes } = market.latestOrderBookChange();
      for (const change of changes)
        data.trade(
          timestamp,
          args[0] === "buy" ? 1 : -1,
          change.kind === "partial-fill" ? change.prevSize - change.order.size : change.order.size,
        );
    }
    return result;
  };
  market.makeOrder = (side, order) => {
    const { buy, sell } = market.marketPriceSpread();
    data.depth(order.price, side === "buy" ? sell : buy, order.size);
    return makeOrder(side, order);
  };
  market.cancelOrder = (...args) => {
    const result = cancelOrder(...args);
    if (result) data.depth(result.price, result.price, 0);
    return result;
  };
  return data;
}

export function sampleMarket(game: Game, ticks: number, tickMs: number) {
  const { market, simulation } = game;
  const data = observe(game);
  const quote = () => {
    const { sell, buy } = market.marketPriceSpread();
    data.quote(sell, buy);
  };
  quote();
  let low = Infinity,
    high = 0,
    minDepth = Infinity,
    maxDepth = 0;
  for (let i = 1; i <= ticks; i++) {
    simulation.tick(tickMs);
    if ((i * tickMs) % 1000 === 0) quote();
    const { buy, sell } = market.orderBook();
    low = Math.min(low, market.midPrice());
    high = Math.max(high, market.midPrice());
    minDepth = Math.min(minDepth, buy.length, sell.length);
    maxDepth = Math.max(maxDepth, buy.length, sell.length);
  }
  return { fields: data.stats(), low, high, minDepth, maxDepth };
}
