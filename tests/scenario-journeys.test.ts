import { createRoot } from "solid-js";
import { expect, onTestFinished, test } from "vitest";
import { challenges } from "../src/economy/campaign";
import { accounts } from "../src/economy/circulation";
import { cycleMs, goods, plans, stages } from "../src/economy/district";
import { ProgressionNode } from "../src/progression/data";
import { createGame } from "../src/routes/game/createGame";

// A compact block west of Riverside station, with each workshop next to a supplier.
const mill = 278;
const works = 303;
const block = [
  [254, "farm"],
  [mill, "mill"],
  [255, "clinic"],
  [279, "forge"],
  [253, "farm"],
  [302, "mill"],
  [works, "works"],
] as const;
const license = ProgressionNode.Entrepreneur;

function play(mode: "rush" | "winter" | "freeport", seed: number) {
  const {
    actor,
    settings,
    economy,
    district: d,
  } = createRoot((dispose) => {
    onTestFinished(dispose);
    return createGame();
  });
  const { inventory, progression, account } = actor;
  const { state } = d;
  const { office } = economy;
  const goal = challenges[mode];
  settings.setSeed(seed);
  d.found(mode, "June");
  expect(progression.isComplete(license)).toBe(true);
  expect(progression.isComplete(ProgressionNode.LocalHiring)).toBe(true);
  expect(progression.isComplete(ProgressionNode.Staffing)).toBe(true);
  if (mode === "rush") expect(progression.isComplete(ProgressionNode.Factories)).toBe(true);

  function checkBalance() {
    const { held, issued } = accounts(
      inventory.circulation.state(),
      state(),
      inventory.resources().Money,
      account.portfolio().Money,
    );
    expect(held).toBeCloseTo(issued, 6);
    expect(actor.needs.dead()).toBe(false);
  }

  function step() {
    // Use the time-skip chunks from GamePage, including the exchange and personal needs.
    for (let elapsed = 0; elapsed < cycleMs; elapsed += 2000) economy.tick(2000, () => {});
    checkBalance();
  }

  let sales = 0;
  function nextAction() {
    const s = state();
    const stock = inventory.resources();
    // Rush funds one shop. Earn a payroll buffer before expanding.
    if (mode === "rush" && s.work.shifts.papers < 10) return () => office.shift("papers");
    if (mode === "freeport" && !account.portfolio().Money) return () => account.addMoney(50);
    if (!s.network.recruiting && s.plots[mill]) return d.logistics.recruit;
    if (s.deliveries >= 2 && !s.charter) return () => d.choose(mode === "freeport" ? "merchant" : "maker");
    if (mode === "winter" && office.invited(license)) return () => office.reply(license, "cash");

    // Save tower materials once the delivery requirement is met. In Rush, cap Engines
    // so the motor works leaves enough Tools and Medicine for other orders.
    const stage = stages[s.stage];
    const saving = mode === "winter" && s.deliveries >= stage.deliveries;
    if (saving && d.has(stage.cargo) && stock.Money >= stage.cash) return d.invest;
    if (s.plots[works]?.cap === null) return () => d.setCap(works, 20);
    const load = s.contracts.find(d.canDispatch);
    if (load && !saving) return () => d.dispatch(load);

    for (const [i, kind] of block) {
      if (s.plots[i] || (kind === "works" && mode !== "rush")) continue;
      if (plans[kind].unlock <= d.permits() && stock.Money >= d.cost(kind, "riverside") + 3 * d.payroll())
        return () => d.build(i, kind);
    }

    // Wholesale finances construction. Once the works opens, save full loads for freight.
    const extra = goods.find((g) => stock[g] >= (mode === "freeport" ? 15 : 30));
    if (extra && !s.plots[works])
      return () => {
        d.trade(extra, 10, "sale");
        expect(inventory.resources()[extra]).toBe(stock[extra] - 10);
        sales++;
      };
  }

  // At most one player decision per six seconds, including the opening paper shifts.
  let actions = 0;
  checkBalance();
  for (let cycle = 0; cycle <= goal.cycles; cycle++) {
    if (cycle) step();
    if (state().campaign.finish) break;
    const act = nextAction();
    if (!act) continue;
    act();
    actions++;
    checkBalance();
    if (state().campaign.finish) break;
  }

  const { campaign, deliveries, stage, expired, charter, work } = state();
  const finish = campaign.finish;
  const worth = d.netWorth() - (finish ? goal.prize : 0);
  const report = JSON.stringify({
    mode,
    seed,
    finish,
    actions,
    sales,
    deliveries,
    stage,
    expired,
    worth: Math.round(worth),
  });
  if (import.meta.env.SCENARIO_REPORT) console.log(report);
  expect(finish, report).toBeGreaterThan(0);
  expect(finish).toBeLessThanOrEqual(goal.cycles);
  expect(charter).toBe(mode === "freeport" ? "merchant" : "maker");
  if (mode === "rush") {
    expect(work.shifts.papers).toBe(10);
    expect(deliveries).toBe(goal.target);
  } else if (mode === "winter") {
    expect(stage).toBe(goal.target);
    expect(deliveries).toBeGreaterThanOrEqual(stages[stage - 1].deliveries);
  } else {
    expect(account.portfolio().Money).toBe(50);
    expect(sales).toBeGreaterThan(0);
    expect(worth).toBeGreaterThanOrEqual(goal.target);
  }

  step();
  step();
  expect(state().campaign.finish).toBe(finish);
  expect(state().ledger.filter((e) => e.kind === "award")).toEqual([
    { kind: "award", cycle: finish, amount: goal.prize },
  ]);
}

for (const mode of ["rush", "winter", "freeport"] as const) {
  test.each([17, 42, 1729])(`${mode} from founding to victory, seed %i`, (seed) => play(mode, seed), 30000);
}
