import { type Accessor } from "solid-js";
import { createHistogramState } from "./histogram";
import {
  cloneOrder,
  createOrderSubscriptionState,
  oppositeSide,
  type MakeOrderResult,
  type Order,
  type OrderSide,
  type RestingOrder,
} from "./order";
import {
  createOrderBook,
  type OrderBookChange,
  type OrderBookHeatmapEntry,
  type OrderBookHeatmapRegion,
  type OrderBookSnapshot,
  type OrderBookHistogramEntry,
  type OrderBookHistogramRegion,
  type PriceSpread,
} from "./orderBook";
import { assert, binarySearchIndex } from "../utils";
import { priceScalePosition } from "./priceScale";

export type { MakeOrderResult, OrderSide } from "./order";
export { priceScaleKinds, type PriceScaleKind } from "./priceScale";
export type {
  OrderBookHeatmapEntry,
  OrderBookHeatmapRegion,
  OrderBookHistogramEntry,
  OrderBookHistogramRegion,
  OrderBookHistogramSeries,
} from "./orderBook";

export type PriceCandle = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
};

export type QuotePriceKind = OrderSide | "mid";
export const quotePriceKinds = ["buy", "mid", "sell"] as const satisfies readonly QuotePriceKind[];

export type MarketSnapshot = {
  nextOrderId: number;
  orderBook: OrderBookSnapshot;
};

type MarketStateOptions = {
  time: Accessor<number>;
  deltaSnapshotInterval: Accessor<number>;
  orderBookFanout: Accessor<number>;
  orderBookLevels: Accessor<number>;
  histogramPriceReference: Accessor<number>;
  histogramFanout: Accessor<number>;
};

const getQuotePrice = (side: QuotePriceKind, spread: PriceSpread): number => {
  if (side === "mid") return (spread.buy + spread.sell) / 2;
  return spread[side];
};

export const createMarketState = (options: MarketStateOptions) => {
  let nextOrderId = 0;
  const orderSubscriptions = createOrderSubscriptionState();
  const orderBookState = createOrderBook({
    notify: orderSubscriptions.notify,
    time: options.time,
    deltaSnapshotInterval: options.deltaSnapshotInterval,
    fanout: options.orderBookFanout,
    levels: options.orderBookLevels,
  });

  const { getOrderBookHistogramSeries, querySideVolumeInPriceRange } = createHistogramState({
    orderBook: orderBookState.orderBook,
    latestOrderBookChange: orderBookState.latestOrderBookChange,
    priceReference: options.histogramPriceReference,
    fanout: options.histogramFanout,
  });

  const getOrderBookHistogram = (region: OrderBookHistogramRegion, at: number | null) => {
    const { price, priceScale, resolution } = region;
    const histogram: OrderBookHistogramEntry[] = [];
    if (!resolution) return histogram;
    for (let y = 0; y < resolution; y++) histogram.push({ kind: "buy", y, size: 0 }, { kind: "sell", y, size: 0 });
    const depth = orderBookState.depthAt(at);
    for (const side of ["buy", "sell"] as const) {
      const offset = side === "buy" ? 0 : 1;
      for (const order of depth[side].values()) {
        const fraction = priceScalePosition(price, order.price, priceScale);
        if (fraction < 0 || fraction > 1) continue;
        const row = Math.min(resolution - 1, Math.floor(fraction * resolution));
        histogram[row * 2 + offset].size += order.size;
      }
    }
    return histogram;
  };

  const getOrderBookHistoryStats = (): {
    entries: number;
    snapshots: number;
    deltaSnapshots: number;
    deltaSnapshotLevels: number[];
    deltas: number;
    changes: number;
    revision: number;
    snapshotInterval: number;
    deltaSnapshotInterval: number;
    deltaSnapshotFanout: number;
    deltaSnapshotLevelCount: number;
  } => {
    let snapshots = 0;
    let deltaSnapshots = 0;
    const deltaSnapshotLevels: number[] = [];
    let deltas = 0;
    let changes = 0;

    const entries = orderBookState.orderBookMap();

    for (const entry of entries) {
      if (entry.kind === "snapshot") {
        snapshots += 1;
      } else if (entry.kind === "delta-snapshot") {
        deltaSnapshots += 1;
        deltaSnapshotLevels[entry.level] = (deltaSnapshotLevels[entry.level] ?? 0) + 1;

        if (entry.level === 0) {
          deltas += 1;
          changes += Array.isArray(entry.changes) ? entry.changes.length : 1;
        }
      }
    }

    for (let level = 0; level <= options.orderBookLevels(); level += 1) {
      deltaSnapshotLevels[level] ??= 0;
    }

    return {
      entries: entries.length,
      snapshots,
      deltaSnapshots,
      deltaSnapshotLevels,
      deltas,
      changes,
      revision: orderBookState.revision(),
      snapshotInterval: orderBookState.snapshotInterval(),
      deltaSnapshotInterval: options.deltaSnapshotInterval(),
      deltaSnapshotFanout: options.orderBookFanout(),
      deltaSnapshotLevelCount: options.orderBookLevels(),
    };
  };

  const getOrderBookRegion = (region: OrderBookHeatmapRegion): OrderBookHeatmapEntry[] => {
    // The texture stretches over the chart. Bound samples independently of device pixel density.
    const columns = Math.min(384, region.resolution[0]);
    const rows = Math.min(216, region.resolution[1]);
    const [start, end] = region.timestamp;
    const columnWidth = (end - start) / columns;
    const history = orderBookState.regionHistory(start, end);
    // The chart infers texture dimensions from the maximum coordinates.
    const cells: OrderBookHeatmapEntry[] = [{ x: columns - 1, y: rows - 1, size: 0 }];

    // Keep an aggregate for each price row. Each column samples the book at its right edge.
    const depth = new Map<number, number>();
    const update = (order: RestingOrder, change: number) => {
      const y = Math.floor(priceScalePosition(region.price, order.price, region.priceScale) * rows);
      if (y < 0 || y >= rows) return;
      const size = (depth.get(y) ?? 0) + change;
      if (size > 1e-10) depth.set(y, size);
      else depth.delete(y);
    };

    for (const order of history.initial.buy) update(order, order.size);
    for (const order of history.initial.sell) update(order, order.size);
    let next = 0;
    for (let x = Math.floor((history.start - start) / columnWidth); x < columns; x++) {
      if (start + x * columnWidth > history.end) break;
      const until = start + (x + 1) * columnWidth;
      while (next < history.deltas.length && history.deltas[next].timestamp <= until) {
        for (const change of history.deltas[next++].changes) {
          const { order } = change;
          if (change.kind === "add") update(order, order.size);
          else if (change.kind === "remove") update(order, -order.size);
          else update(order, order.size - change.prevSize);
        }
      }
      for (const [y, size] of depth) cells.push({ x, y, size });
    }
    return cells;
  };

  // todo: candle acceleration structure
  // create a hierarchy of candles in powers of two
  // each level is a list of candles
  // to compute a candle of arbitrary interval, look at the binary of the integer
  // and combine the candles at the corresponding levels
  const priceHistoryCandle = (start: number, end: number, quote: QuotePriceKind): PriceCandle => {
    const history = orderBookState.priceHistory();
    const firstIndex = binarySearchIndex(history, (entry) => (entry.timestamp <= start ? -1 : 1));
    const endIndex = binarySearchIndex(history, (entry) => (entry.timestamp <= end ? -1 : 1));
    const openEntry = history[Math.max(0, firstIndex - 1)];
    const open = getQuotePrice(quote, openEntry.spread);
    let close = open;
    let high = open;
    let low = open;

    for (let index = firstIndex; index < endIndex; index += 1) {
      assert(history[index]);
      const price = getQuotePrice(quote, history[index].spread);

      close = price;
      high = Math.max(high, price);
      low = Math.min(low, price);
    }

    return { time: start, open, high, low, close };
  };

  const hasOrder = (id: number, side?: OrderSide): boolean => !!orderBookState.findOrder(id, side);

  const makeOrder = (side: OrderSide, order: Order): MakeOrderResult => {
    const id = nextOrderId++;
    const result = takeOrder(side, order.size, order.price);
    const resting: RestingOrder = { ...order, id, size: order.size - result.fulfilled };

    if (resting.size === 0) {
      return { fulfilled: result.fulfilled, cost: result.cost, order: resting };
    }

    orderBookState.appendChange([{ kind: "add", side, order: resting }]);

    return { fulfilled: result.fulfilled, cost: result.cost, order: resting };
  };

  const takeOrder = (
    side: OrderSide,
    size: number,
    price?: number,
  ): { id: number; fulfilled: number; cost: number } => {
    let fulfilled = 0;
    let cost = 0;
    const id = nextOrderId++;
    const bookSide = oppositeSide(side);
    const orders = orderBookState.orderBook()[bookSide];
    let orderIndex = orders.length - 1;
    const changes: OrderBookChange[] = [];

    while (fulfilled < size) {
      const order = orders[orderIndex];
      if (!order) {
        if (fulfilled > 0) {
          orderBookState.appendChange(changes);
        }
        return { id, fulfilled, cost };
      }

      if (price !== undefined && side === "buy" && order.price > price) {
        if (fulfilled > 0) {
          orderBookState.appendChange(changes);
        }
        return { id, fulfilled, cost };
      }

      if (price !== undefined && side === "sell" && order.price < price) {
        if (fulfilled > 0) {
          orderBookState.appendChange(changes);
        }
        return { id, fulfilled, cost };
      }

      if (fulfilled + order.size > size) {
        const sizeToFulfill = size - fulfilled;
        const nextSize = order.size - sizeToFulfill;
        fulfilled += sizeToFulfill;
        cost += order.price * sizeToFulfill;
        changes.push({
          kind: "partial-fill",
          side: bookSide,
          prevSize: order.size,
          order: { ...order, size: nextSize },
        });
        orderBookState.appendChange(changes);

        return { id, fulfilled, cost };
      }

      fulfilled += order.size;
      cost += order.price * order.size;
      changes.push({ kind: "remove", side: bookSide, order: cloneOrder(order) });
      orderIndex -= 1;
    }

    orderBookState.appendChange(changes);
    return { id, fulfilled, cost };
  };

  const cancelOrder = (id: number, side?: OrderSide): RestingOrder | null => {
    const found = orderBookState.findOrder(id, side);
    if (!found) return null;
    orderBookState.appendChange([{ kind: "remove", side: found.side, order: cloneOrder(found.order) }]);
    return found.order;
  };

  const compactSnapshot = (): MarketSnapshot => ({ nextOrderId, orderBook: orderBookState.compactSnapshot() });

  const snapshot = (): MarketSnapshot => ({
    nextOrderId,
    orderBook: orderBookState.snapshot(),
  });

  const restore = (snapshot: MarketSnapshot): void => {
    orderSubscriptions.clearOrderSubscriptions();
    nextOrderId = snapshot.nextOrderId;
    orderBookState.restore(snapshot.orderBook);
  };

  return {
    orderBook: orderBookState.orderBook,
    revision: orderBookState.revision,
    latestOrderBookChange: orderBookState.latestOrderBookChange,
    reconstruct: orderBookState.reconstruct,
    priceHistory: orderBookState.priceHistory,
    marketPriceSpread: orderBookState.marketPriceSpread,
    midPrice: orderBookState.midPrice,
    cancelOrder,
    compactSnapshot,
    getOrderBookHistogram,
    getOrderBookHistogramSeries,
    getOrderBookHistoryStats,
    getOrderBookRegion,
    hasOrder,
    makeOrder,
    priceHistoryCandle,
    querySideVolumeInPriceRange,
    restore,
    snapshot,
    subscribeToOrder: orderSubscriptions.subscribeToOrder,
    takeOrder,
  };
};

export type MarketState = ReturnType<typeof createMarketState>;
