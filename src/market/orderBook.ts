import { Accessor, batch, createMemo, createSignal, untrack } from "solid-js";
import { assert, binarySearchIndex } from "../utils";
import { cloneOrder, compareOrders, type OrderSide, type RestingOrder } from "./order";
import type { PriceScaleKind } from "./priceScale";

export type OrderBook = {
  // sorted by price and then id
  // since id is unique and sequential, it is also a queue order
  buy: RestingOrder[];
  sell: RestingOrder[];
};

type OrderBookAddChange = {
  kind: "add";
  side: OrderSide;
  order: RestingOrder;
};

type OrderBookRemoveChange = {
  kind: "remove";
  side: OrderSide;
  order: RestingOrder;
};

type OrderBookPartialFillChange = {
  kind: "partial-fill";
  side: OrderSide;
  prevSize: number;
  order: RestingOrder;
};

export type OrderBookChange = OrderBookAddChange | OrderBookRemoveChange | OrderBookPartialFillChange;
type OrderBookChangeset = OrderBookChange[];
type OrderBookChangesetMap = Map<number, OrderBookChange>;

type OrderBookSnapshotEntry = {
  kind: "snapshot";
  revision: number;
  timestamp: number;
  orderBook: OrderBook;
};

export type OrderBookHistoryEntry = {
  kind: "delta";
  revision: number;
  timestamp: number;
  changes: OrderBookChangeset;
};

type OrderBookDeltaSnapshotEntry = {
  kind: "delta-snapshot";
  level: number;
  revision: number;
  timestamp: number;
  changes: OrderBookChangeset;
  compactedChanges: OrderBookChangesetMap;
};

type OrderBookMapEntry = OrderBookSnapshotEntry | OrderBookDeltaSnapshotEntry;
type OrderBookHistory = OrderBookHistoryEntry[];
type OrderBookMap = OrderBookMapEntry[];

export type OrderBookSnapshot = {
  checkpoint: OrderBookSnapshotEntry;
  history: OrderBookHistoryEntry[];
};

type AcceleratedOrderBookMapState = {
  entries: OrderBookMap;
  orderBook: OrderBook;
  pendingChangesByLevel: Array<OrderBookChangesetMap>;
  processedEntries: number;
  sourceEntries: OrderBookHistory;
  deltaSnapshotInterval: number;
  fanout: number;
  levels: number;
};

type PriceHistoryMemoState = {
  active: Map<number, { side: OrderSide; order: RestingOrder }>;
  entries: PriceHistoryEntry[];
  orderBook: OrderBook;
  processedEntries: number;
  sourceEntries: OrderBookHistory;
};

export type PriceSpread = {
  buy: number;
  sell: number;
};
type PriceHistoryEntry = {
  revision: number;
  timestamp: number;
  spread: PriceSpread;
};

export type OrderBookHeatmapEntry = {
  x: number;
  y: number;
  size: number;
};

export type OrderBookHistogramEntry = {
  kind: OrderSide;
  y: number;
  size: number;
};

export type OrderBookHeatmapRegion = {
  timestamp: [start: number, end: number];
  price: [min: number, max: number];
  priceScale: PriceScaleKind;
  resolution: [time: number, price: number];
};

export type OrderBookHistogramRegion = {
  price: [min: number, max: number];
  priceScale: PriceScaleKind;
  resolution: number;
};

export type OrderBookHistogramSeries = {
  cellHeight: number;
  sizes: number[];
};

const cloneOrderBookFrom = (source: OrderBook): OrderBook => {
  return {
    buy: source.buy.map(cloneOrder),
    sell: source.sell.map(cloneOrder),
  };
};

const applyChange = (target: OrderBook, change: OrderBookChange): void => {
  const orders = target[change.side];
  const index = binarySearchIndex(orders, (candidate) => compareOrders(candidate, change.side, change.order));
  if (change.kind === "add") orders.splice(index, 0, change.order);

  assert(
    orders[index]?.id === change.order.id,
    `expected order to match: ${change.kind} ${change.side}#${change.order.id} at ${index}, found ${
      orders[index]?.id ?? "none"
    }`,
  );
  if (change.kind === "remove") orders.splice(index, 1);
  if (change.kind === "partial-fill") orders[index] = change.order;
};

const applyChangeset = (target: OrderBook, changes: OrderBookChangeset): void => {
  for (const change of changes) applyChange(target, change);
};

const applyChangesetMap = (target: OrderBook, changes: OrderBookChangesetMap): void => {
  for (const change of changes.values()) applyChange(target, change);
};

const cloneOrderBookChange = (change: OrderBookChange): OrderBookChange => {
  return { ...change, order: cloneOrder(change.order) };
};

const cloneOrderBookHistoryEntry = (entry: OrderBookHistoryEntry): OrderBookHistoryEntry => ({
  ...entry,
  changes: entry.changes.map(cloneOrderBookChange),
});

const cloneOrderBookHistory = (history: OrderBookHistory): OrderBookHistory => history.map(cloneOrderBookHistoryEntry);

const mergeIntoChangesetMap = (prev: OrderBookChangesetMap, nextChanges: OrderBookChangeset): OrderBookChangesetMap => {
  for (const change of nextChanges) {
    const key = change.order.id;
    const prevChange = prev.get(key);

    if (!prevChange) prev.set(key, cloneOrderBookChange(change));
    else if (prevChange.kind !== "add") prev.set(key, change);
    else if (change.kind === "partial-fill") prevChange.order.size = change.order.size;
    else prev.delete(key);
  }

  return prev;
};

type OrderBookOptions = {
  notify: (changes: OrderBookChangeset) => void;
  deltaSnapshotInterval: Accessor<number>;
  fanout: Accessor<number>;
  levels: Accessor<number>;
  time: Accessor<number>;
};

// Fold older deltas into a complete starting book, retaining enough depth for the live chart.
const checkpointStride = 4096;

export const createOrderBook = ({ deltaSnapshotInterval, fanout, levels, time, notify }: OrderBookOptions) => {
  const snapshotInterval = () => deltaSnapshotInterval() * fanout() ** levels();

  let checkpoint: OrderBookSnapshotEntry = {
    kind: "snapshot",
    orderBook: { buy: [], sell: [] },
    revision: 0,
    timestamp: time(),
  };
  const emptyOrderBookChange: OrderBookHistoryEntry = {
    kind: "delta",
    revision: 0,
    timestamp: time(),
    changes: [],
  };
  const [orderBookHistory, setOrderBookHistory] = createSignal<OrderBookHistory>([], { equals: false });
  const latestOrderBookChange = () => {
    const entries = orderBookHistory();
    return entries[entries.length - 1] ?? emptyOrderBookChange;
  };
  const revision = () => latestOrderBookChange().revision;
  const createOrderBookDelta = (timestamp: number, changes: OrderBookChangeset) =>
    setOrderBookHistory((entries) => {
      entries.push({ kind: "delta", revision: revision() + 1, timestamp, changes });
      if (entries.length < 2 * checkpointStride) return entries;

      for (let index = 0; index < checkpointStride; index++) {
        applyChangeset(checkpoint.orderBook, entries[index].changes);
      }
      const last = entries[checkpointStride - 1];
      checkpoint.revision = last.revision;
      checkpoint.timestamp = last.timestamp;
      cursor = null;
      historyIndex = null;
      return entries.slice(checkpointStride);
    });

  const priceSpreadFrom = (source: OrderBook): PriceSpread => {
    const ask = source.sell.at(-1)?.price;
    const bid = source.buy.at(-1)?.price;
    // Indicative quotes keep candles and new maker orders finite when liquidity dries up.
    return {
      buy: ask ?? (bid === undefined ? 1.01 : bid * 1.01),
      sell: bid ?? (ask === undefined ? 0.99 : ask / 1.01),
    };
  };

  const appendPriceHistoryEntry = (
    entries: PriceHistoryEntry[],
    revision: number,
    timestamp: number,
    spread: PriceSpread,
  ): void => {
    const latest = entries[entries.length - 1];
    if (latest && latest.spread.buy === spread.buy && latest.spread.sell === spread.sell) return;

    entries.push({ revision, timestamp, spread });
  };

  const fromCheckpoint = (sourceEntries: OrderBookHistory): PriceHistoryMemoState => {
    const orderBook = cloneOrderBookFrom(checkpoint.orderBook);
    const active: PriceHistoryMemoState["active"] = new Map();
    for (const side of ["buy", "sell"] as const)
      for (const order of orderBook[side]) active.set(order.id, { side, order });
    return { entries: [], orderBook, active, processedEntries: 0, sourceEntries };
  };

  const priceHistoryState = createMemo<PriceHistoryMemoState>(
    (previousState) => {
      const sourceEntries = orderBookHistory();
      const canAppend =
        previousState.sourceEntries === sourceEntries && previousState.processedEntries <= sourceEntries.length;
      const nextState = canAppend ? previousState : fromCheckpoint(sourceEntries);

      if (nextState.entries.length === 0) {
        appendPriceHistoryEntry(
          nextState.entries,
          checkpoint.revision,
          checkpoint.timestamp,
          priceSpreadFrom(nextState.orderBook),
        );
      }

      for (let index = nextState.processedEntries; index < sourceEntries.length; index += 1) {
        const entry = sourceEntries[index]!;
        for (const change of entry.changes) {
          applyChange(nextState.orderBook, change);
          const { order, side } = change;
          if (change.kind === "remove") nextState.active.delete(order.id);
          else nextState.active.set(order.id, { side, order });
        }
        appendPriceHistoryEntry(
          nextState.entries,
          entry.revision,
          entry.timestamp,
          priceSpreadFrom(nextState.orderBook),
        );
      }

      nextState.processedEntries = sourceEntries.length;
      return nextState;
    },
    fromCheckpoint(orderBookHistory()),
    { equals: false },
  );
  const orderBook = () => priceHistoryState().orderBook;
  const priceHistory = () => priceHistoryState().entries;
  const findOrder = (id: number, side: OrderSide | undefined) => {
    const found = priceHistoryState().active.get(id);
    return side === undefined || found?.side === side ? found : undefined;
  };

  const marketPriceSpread = () => {
    const history = priceHistory();
    const entry = history[history.length - 1];
    return entry.spread;
  };

  const midPrice = () => {
    const spread = marketPriceSpread();
    return (spread.buy + spread.sell) / 2;
  };

  // todo: incremental
  const revisionDeltaLevel = (revision: number): number => {
    const interval = deltaSnapshotInterval();

    if (revision % interval !== 0) return 0;

    let ratio = (revision % snapshotInterval()) / interval;
    if (ratio === 0) return levels();

    let level = 1;
    while (level < levels() && ratio % fanout() === 0) {
      ratio /= fanout();
      level += 1;
    }

    return level;
  };

  // Most players never open a history inspector. Index revisions only when queried.
  let historyIndex: AcceleratedOrderBookMapState | null = null;
  const orderBookMap = () => {
    const previousState = historyIndex;
    const sourceEntries = orderBookHistory();
    const interval = deltaSnapshotInterval();
    const fanoutValue = fanout();
    const levelCount = levels();

    const canAppend =
      previousState !== null &&
      previousState.sourceEntries === sourceEntries &&
      previousState.deltaSnapshotInterval === interval &&
      previousState.fanout === fanoutValue &&
      previousState.levels === levelCount &&
      previousState.processedEntries <= sourceEntries.length;

    const nextState: AcceleratedOrderBookMapState = canAppend
      ? previousState
      : {
          entries: [],
          orderBook: cloneOrderBookFrom(checkpoint.orderBook),
          pendingChangesByLevel: [],
          processedEntries: 0,
          sourceEntries,
          deltaSnapshotInterval: interval,
          fanout: fanoutValue,
          levels: levelCount,
        };

    for (let index = nextState.processedEntries; index < sourceEntries.length; index += 1) {
      const entry = sourceEntries[index]!;
      applyChangeset(nextState.orderBook, entry.changes);

      if (entry.revision % snapshotInterval() === 0) {
        nextState.entries.push({
          kind: "snapshot",
          revision: entry.revision,
          timestamp: entry.timestamp,
          orderBook: cloneOrderBookFrom(nextState.orderBook),
        });
        nextState.pendingChangesByLevel = [];
        continue;
      }

      const deltaSnapshotLevel = revisionDeltaLevel(entry.revision);
      const prevChanged = nextState.pendingChangesByLevel[deltaSnapshotLevel - 1] ?? new Map();

      nextState.entries.push({
        kind: "delta-snapshot",
        level: deltaSnapshotLevel,
        revision: entry.revision,
        timestamp: entry.timestamp,
        changes: entry.changes,
        compactedChanges: deltaSnapshotLevel > 0 ? mergeIntoChangesetMap(prevChanged, entry.changes) : new Map(),
      });

      for (let level = 1; level <= levelCount; level += 1) {
        if (level <= deltaSnapshotLevel) {
          nextState.pendingChangesByLevel[level - 1] = new Map();
        } else {
          const pendingChanges = nextState.pendingChangesByLevel[level - 1] ?? new Map();
          nextState.pendingChangesByLevel[level - 1] = mergeIntoChangesetMap(pendingChanges, entry.changes);
        }
      }
    }

    nextState.processedEntries = sourceEntries.length;
    historyIndex = nextState;
    return nextState.entries;
  };

  const appendChange = (changes: OrderBookChangeset): void => {
    if (changes.length === 0) return;

    // Notify owners for every fill, even when one UI action batches several orders.
    batch(() => {
      createOrderBookDelta(time(), changes);
      untrack(() => notify(changes));
    });
  };

  const compactSnapshot = (): OrderBookSnapshot => ({
    checkpoint: {
      kind: "snapshot",
      revision: revision(),
      timestamp: time(),
      orderBook: cloneOrderBookFrom(orderBook()),
    },
    history: [],
  });

  const snapshot = (): OrderBookSnapshot => ({
    checkpoint: { ...checkpoint, orderBook: cloneOrderBookFrom(checkpoint.orderBook) },
    history: cloneOrderBookHistory(orderBookHistory()),
  });

  const restore = (snapshot: OrderBookSnapshot): void => {
    cursor = null;
    historyIndex = null;
    checkpoint = { ...snapshot.checkpoint, orderBook: cloneOrderBookFrom(snapshot.checkpoint.orderBook) };
    // A compact checkpoint can contain the most recent revision without
    // retaining any earlier deltas (for example after a large sweep).
    emptyOrderBookChange.revision = checkpoint.revision;
    emptyOrderBookChange.timestamp = checkpoint.timestamp;
    setOrderBookHistory(cloneOrderBookHistory(snapshot.history));
  };

  const applyPendingChanges = (target: OrderBook, entries: OrderBookMap, pendingChanges: number[]): void => {
    for (let pendingIndex = pendingChanges.length - 1; pendingIndex >= 0; pendingIndex -= 1) {
      const changeset = entries[pendingChanges[pendingIndex]!];
      assert(changeset?.kind === "delta-snapshot");

      if (changeset.level > 0) {
        applyChangesetMap(target, changeset.compactedChanges);
      } else applyChangeset(target, changeset.changes);
    }
  };

  const reconstructAt = (targetIndex: number): OrderBook => {
    const entries = orderBookMap();
    const pendingChanges: Array<number> = [];
    let coveredUntilCheckpointLevel = 0;
    const startIndex = Math.min(targetIndex, entries.length - 1);

    for (let index = startIndex; index >= 0; index -= 1) {
      const entry = entries[index];

      if (!entry) continue;

      if (entry.kind === "snapshot") {
        const reconstructedOrderBook = cloneOrderBookFrom(entry.orderBook);
        applyPendingChanges(reconstructedOrderBook, entries, pendingChanges);
        return reconstructedOrderBook;
      }

      if (coveredUntilCheckpointLevel > 0) {
        if (entry.level >= coveredUntilCheckpointLevel) {
          pendingChanges.push(index);
          coveredUntilCheckpointLevel = entry.level;
        }
      } else if (entry.level === 0) {
        pendingChanges.push(index);
      } else {
        pendingChanges.push(index);
        coveredUntilCheckpointLevel = entry.level;
      }
    }

    const reconstructedOrderBook = cloneOrderBookFrom(checkpoint.orderBook);
    applyPendingChanges(reconstructedOrderBook, entries, pendingChanges);
    return reconstructedOrderBook;
  };

  const reconstruct = (revision: number): OrderBook | null => {
    if (revision < checkpoint.revision) return null;
    if (revision === checkpoint.revision) return cloneOrderBookFrom(checkpoint.orderBook);

    const entries = orderBookMap();
    const targetIndex = binarySearchIndex(entries, (entry) => entry.revision - revision);

    if (targetIndex >= entries.length) return null;
    return reconstructAt(targetIndex);
  };

  // Keep a single inspection cursor. Moving across adjacent timestamps
  // only replays the deltas crossed, including in reverse while dragging.
  let cursor: {
    source: OrderBookHistory;
    index: number;
    buy: Map<number, RestingOrder>;
    sell: Map<number, RestingOrder>;
  } | null = null;
  const depthAt = (at: number | null) => {
    const source = orderBookHistory();
    if (at === null || !source.length || at >= source[source.length - 1].timestamp) return orderBook();
    const end = binarySearchIndex(source, (e) => (e.timestamp <= at ? -1 : 1));
    if (!cursor || cursor.source !== source) {
      cursor = { source, index: 0, buy: new Map(), sell: new Map() };
      for (const side of ["buy", "sell"] as const)
        for (const order of checkpoint.orderBook[side]) cursor[side].set(order.id, order);
    }
    while (cursor.index < end) {
      for (const { kind, side, order } of source[cursor.index++].changes) {
        if (kind === "remove") cursor[side].delete(order.id);
        else cursor[side].set(order.id, order);
      }
    }
    while (cursor.index > end) {
      const changes = source[--cursor.index].changes;
      for (let i = changes.length - 1; i >= 0; i--) {
        const change = changes[i];
        const { side, order } = change;
        if (change.kind === "add") cursor[side].delete(order.id);
        else cursor[side].set(order.id, change.kind === "remove" ? order : { ...order, size: change.prevSize });
      }
    }
    return cursor;
  };

  const regionHistory = (start: number, end: number) => {
    const entries = orderBookHistory();
    const first = binarySearchIndex(entries, (entry) => (entry.timestamp <= start ? -1 : 1));
    const last = binarySearchIndex(entries, (entry) => (entry.timestamp <= end ? -1 : 1));
    const initial = cloneOrderBookFrom(checkpoint.orderBook);
    for (let i = 0; i < first; i++) applyChangeset(initial, entries[i].changes);
    return {
      start: Math.max(start, checkpoint.timestamp),
      end: Math.min(end, time()),
      initial,
      deltas: entries.slice(first, last),
    };
  };

  return {
    snapshotInterval,
    orderBookMap,
    revision,

    latestOrderBookChange,
    orderBook,
    findOrder,
    compactSnapshot,
    appendChange,
    restore,
    reconstruct,
    depthAt,
    regionHistory,
    snapshot,

    priceHistory,
    marketPriceSpread,
    midPrice,
  };
};
