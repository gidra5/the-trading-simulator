import { createRoot } from "solid-js";
import { createGame } from "../../src/routes/game/createGame";
import { ProgressionNode } from "../../src/progression/data";
import { readFileSync, existsSync } from "node:fs";
import { saveFormat, validSave } from "../../src/routes/game/saveFormat";
import { validOpeningBook } from "../../src/partners/exchange";
import assert from "node:assert/strict";

const bytes = (x) => Buffer.byteLength(JSON.stringify(x));
createRoot((dispose) => {
  const game = createGame();
  const shape = game.snapshot();
  game.settings.setSeed(42);
  game.district.found("classic", "Test");
  for (let i = 0; i < 10; i++) game.economy.office.shift("papers");
  for (let i = 0; i < 1500; i++) game.economy.tick(200, () => {});
  for (const unlocked of [false, true]) {
    if (unlocked) game.actor.progression.advanceFrontier(ProgressionNode.Trading);
    assert.equal(game.actor.progression.isComplete(ProgressionNode.Trading), unlocked);
    const save = { ...game.snapshot(), format: saveFormat };
    console.log({
      unlocked,
      bytes: bytes(save),
      history: bytes(save.market.orderBook.history),
      valid: validSave(save, shape),
      opening: validOpeningBook(game),
    });
  }
  if (existsSync("release/Riverside.json")) {
    const save = JSON.parse(readFileSync("release/Riverside.json", "utf8"));
    game.restore(save);
    console.log(
      "Riverside trading",
      game.actor.progression.isComplete(ProgressionNode.Trading),
      bytes(save),
      bytes(save.market.orderBook.history),
    );
    const next = { ...save, market: game.snapshot().market };
    console.log(
      "Riverside re-export",
      bytes(next),
      bytes(next.market.orderBook.history),
      validSave(next, shape),
      validOpeningBook(game),
    );
    console.log("Pretty Riverside bytes", Buffer.byteLength(JSON.stringify(next, null, 2)));
  }
  dispose();
});

createRoot((dispose) => {
  const { market } = createGame();
  const ids = Array.from(
    { length: 1000 },
    (_, i) => market.makeOrder("buy", { price: 1 + i / 1000, size: 1 }).order.id,
  );
  const snapshot = market.snapshot();
  const lookups = [];
  const cancels = [];
  // Two warmups, then eleven timed runs. The coprime stride cancels each ID once.
  for (let run = 0; run < 13; run++) {
    market.restore(snapshot);
    let hits = 0;
    let start = performance.now();
    for (let i = 0; i < 100000; i++) hits += Number(market.hasOrder(ids[i % 1000]));
    const lookupUs = ((performance.now() - start) * 1e3) / 100000;
    assert.equal(hits, 100000);
    start = performance.now();
    for (let i = 0; i < 1000; i++) assert(market.cancelOrder(ids[(i * 791) % 1000]));
    const cancelUs = ((performance.now() - start) * 1000) / ids.length;
    if (run >= 2) {
      lookups.push(lookupUs);
      cancels.push(cancelUs);
    }
  }
  console.log(
    "Median µs per hasOrder, cancelOrder",
    lookups.sort((a, b) => a - b)[5],
    cancels.sort((a, b) => a - b)[5],
  );
  dispose();
});
