import { createRoot } from "solid-js";
import { expect, test } from "vitest";
import { accounts } from "../src/economy/circulation";
import { validOpeningBook } from "../src/partners/exchange";
import { ProgressionNode } from "../src/progression/data";
import { createGame } from "../src/routes/game/createGame";
import { saveFormat, validSave, type SaveFile } from "../src/routes/game/saveFormat";

test("a pre-Trading save folds the tape without changing orders, owners or funding", { timeout: 30_000 }, () => {
  const { game, dispose } = createRoot((dispose) => ({ game: createGame(), dispose }));
  try {
    const { market, actor, economy, district } = game;
    const shape = game.snapshot();
    game.settings.setSeed(42);
    district.found("classic", "Morgan");
    actor.progression.advanceFrontier(ProgressionNode.Handwork);
    for (let n = 0; n < 10; n++) economy.office.shift("papers");
    for (let n = 0; n < 1500; n++) economy.tick(200, () => {});

    const full = market.snapshot();
    const orders = structuredClone(market.orderBook());
    const simulation = game.simulation.snapshot();
    const revision = market.revision();
    const saved = JSON.stringify({ ...game.snapshot(), format: saveFormat });
    const data: SaveFile = JSON.parse(saved);
    expect(validSave(data, shape)).toBe(true);
    expect(Buffer.byteLength(saved)).toBeLessThan(Buffer.byteLength(JSON.stringify({ ...data, market: full })) / 3);
    expect(data.market.orderBook.history).toEqual([]);
    expect(data.market.orderBook.checkpoint).toEqual({
      kind: "snapshot",
      orderBook: orders,
      timestamp: game.time.time(),
      revision,
    });
    expect(market.snapshot().orderBook.history).toHaveLength(full.orderBook.history.length);
    game.resetProgress();
    game.restore(data);
    expect(market.orderBook()).toEqual(orders);
    expect(market.snapshot().nextOrderId).toBe(full.nextOrderId);
    expect(game.simulation.snapshot().ownedOrders).toEqual(simulation.ownedOrders);
    expect(game.simulation.snapshot().capital).toEqual(simulation.capital);
    expect(validOpeningBook(game)).toBe(true);
    const { issued, held } = accounts(
      actor.inventory.circulation.state(),
      district.state(),
      actor.inventory.resources().Money,
      actor.account.portfolio().Money,
    );
    expect(held).toBeCloseTo(issued, 6);
    actor.progression.grant(ProgressionNode.Trading);
    economy.tick(1000, () => {});
    const next = game.snapshot();
    expect(next.market.orderBook.history[0].revision).toBe(revision + 1);
    expect(next.market).toEqual(market.snapshot());
    expect(validOpeningBook(game)).toBe(true);
  } finally {
    dispose();
  }
});
