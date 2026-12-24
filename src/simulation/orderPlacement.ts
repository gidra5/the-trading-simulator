import type { Accessor } from "solid-js";
import type { Distributions } from "../distributions";
import { type MarketState, type OrderSide } from "../market/index";
import { assert, clamp } from "../utils";
import type { SimulationCapitalState } from "./capital";
import { type SimulationTimeState } from "./time";
import { type RestingOrder } from "./types";

export type SimulationOrderPlacementOptions = {
  market: MarketState;
  time: SimulationTimeState;
  capital: Pick<SimulationCapitalState, "freeFraction" | "limitOrderSize">;
  distributions: Pick<Distributions, "sampleBernoulli" | "sampleTruncatedExponential">;
  sampleOrderDistance: () => number;
  sampleOrderSize: () => number;
  inSpread: {
    max: Accessor<number>; // max fraction of orders to place in spread when its large
    halfRateSize: Accessor<number>; // spread size at which half of max fraction are placed in spread
    mean: Accessor<number>; // mean distance from best offer at large spread
  };
};

export const createOrderPlacementState = (options: SimulationOrderPlacementOptions) => {
  const sampleOrderPrice = (side: OrderSide, recentReturn: number): number => {
    const spread = options.market.marketPriceSpread();

    // Three trend followers per two contrarians. Assign by revision to
    // preserve the seeded stream without sampling an extra random variable.
    const cohort = options.market.revision() % 5 < 3 ? 1 : -1;
    const tilt = cohort * (side === "buy" ? 1 : -1) * clamp(recentReturn * 8, -0.2, 0.2);

    // in spread sample
    const spreadSize = spread.buy - spread.sell;
    const ramp = Math.LN2 / options.inSpread.halfRateSize();
    const max = options.inSpread.max();
    if (options.distributions.sampleBernoulli(max * (1 - Math.exp(-ramp * spreadSize)))) {
      const mean = options.inSpread.mean() * (1 + tilt);
      const distance = options.distributions.sampleTruncatedExponential(mean, spreadSize);

      if (side === "buy") return spread.sell + distance;
      return spread.buy - distance;
    }

    const distance = 1 + options.sampleOrderDistance() * (1 - tilt);
    return side === "buy" ? spread.sell / distance : spread.buy * distance;
  };

  const simulateLimitOrderEvent = (side: OrderSide, recentReturn: number): RestingOrder | null => {
    if (!options.distributions.sampleBernoulli(options.capital.freeFraction(side))) return null;

    const price = sampleOrderPrice(side, recentReturn);
    const size = options.capital.limitOrderSize(side, price, options.sampleOrderSize());
    if (size <= 0) return null;

    const result = options.market.makeOrder(side, { price, size });

    assert(result.order.size === size, "simulated limit orders should not fill immediately");

    return { id: result.order.id, side, price, size: result.order.size, createdAt: options.time.time() };
  };

  return {
    simulateLimitOrderEvent,
  };
};
