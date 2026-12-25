import { createRoot } from "solid-js";
import { expect, onTestFinished, test } from "vitest";
import { challenges } from "../src/economy/campaign";
import { accounts } from "../src/economy/circulation";
import { cycleMs } from "../src/economy/district";
import { createGame } from "../src/routes/game/createGame";

const goal = challenges.commons;

function govern(seed: number, publicJobs: number) {
  const { actor, settings, economy, district } = createRoot((dispose) => {
    onTestFinished(dispose);
    return createGame();
  });
  const { state, council } = district;
  const { inventory, account } = actor;
  settings.setSeed(seed);
  district.found("commons", "June");

  function advance(cycles: number) {
    for (let i = 0; i < cycles; i++) {
      for (let dt = 0; dt < cycleMs; dt += 2000) economy.tick(2000, () => {});
      const { held, issued } = accounts(
        inventory.circulation.state(),
        state(),
        inventory.resources().Money,
        account.portfolio().Money,
      );
      expect(held).toBeCloseTo(issued, 6);
      expect(actor.needs.dead()).toBe(false);
    }
  }

  for (const term of [1, 2] as const) {
    council.stand("labor");
    if (term === 2) council.setPublicJobs(publicJobs);
    council.move("wages", term);
    advance(3);
    const tax = state().council.code.tax === 0 ? 1 : 2;
    if (council.preview("tax", tax).price <= state().council.favor) council.move("tax", tax);
    else council.move("forum", 0);
    advance(3);
    council.move("forum", 0);
    advance(3);
    council.election();
    expect(state().council.wins).toBe(term);
  }
  expect(state().cycle).toBe(18);
  expect(state().campaign.finish).toBe(0);
  while (state().cycle < goal.cycles && !state().campaign.finish) advance(1);
  const average = district.prosperity();
  advance(2);
  return { average, finish: state().campaign.finish, awards: state().ledger.filter((entry) => entry.kind === "award") };
}

test.each([17, 42, 1729])(
  "People's Charter %i rewards public works after two elections",
  (seed) => {
    const funded = govern(seed, 3);
    expect(funded.finish).toBe(40);
    expect(funded.average).toBeGreaterThanOrEqual(goal.prosperity);
    expect(funded.awards).toEqual([{ amount: goal.prize, cycle: funded.finish, kind: "award" }]);
    const passive = govern(seed, 0);
    expect(passive.average).toBeLessThan(goal.prosperity);
    expect(passive.finish).toBe(0);
    expect(passive.awards).toHaveLength(0);
  },
  30000,
);
