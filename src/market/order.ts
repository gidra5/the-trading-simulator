import type { OrderBookChange } from "./orderBook";

export type Order = {
  price: number;
  size: number;
};

export type RestingOrder = Order & { id: number };

export type MakeOrderResult = {
  fulfilled: number;
  cost: number;
  order: RestingOrder;
};

export type OrderSide = "buy" | "sell";
type OrderUpdateCallback = (change: OrderBookChange) => void;
export const compareOrders = (candidate: RestingOrder, side: OrderSide, target: RestingOrder): number => {
  if (candidate.price !== target.price) {
    if (side === "sell") return target.price - candidate.price;
    return candidate.price - target.price;
  }

  // The best offer is taken from the end of the array, oldest first.
  return target.id - candidate.id;
};

export const cloneOrder = (order: RestingOrder): RestingOrder => ({ ...order });

export const oppositeSide = (side: OrderSide): OrderSide => (side === "buy" ? "sell" : "buy");

export const createOrderSubscriptionState = () => {
  const orderSubscriptions = new Map<number, Set<OrderUpdateCallback>>();

  const notify = (changes: OrderBookChange[]) => {
    for (const change of changes) {
      const subscribers = orderSubscriptions.get(change.order.id);
      if (!subscribers) continue;
      if (change.kind === "remove") orderSubscriptions.delete(change.order.id);
      for (const callback of [...subscribers]) callback(change);
    }
  };

  const subscribeToOrder = (id: number, callback: OrderUpdateCallback) => {
    const subscribers = orderSubscriptions.get(id) ?? new Set<OrderUpdateCallback>();
    subscribers.add(callback);
    orderSubscriptions.set(id, subscribers);

    return () => {
      subscribers.delete(callback);
      if (subscribers.size === 0 && orderSubscriptions.get(id) === subscribers) orderSubscriptions.delete(id);
    };
  };

  return { clearOrderSubscriptions: () => orderSubscriptions.clear(), subscribeToOrder, notify };
};
