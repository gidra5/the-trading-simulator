import { createRoot } from "solid-js";
import { afterEach, expect, test } from "vitest";
import { accounts, comfortGoods, validCirculation } from "../src/economy/circulation";
import { cycleMs, shopGear } from "../src/economy/district";
import { recipes } from "../src/economy/fabrication";
import { Resource } from "../src/economy/inventory";
import { lifestyleTier } from "../src/economy/residents";
import { applyCommand } from "../src/partners/commands";
import { joinWorld, openWorld, simulateWorld, viewWorld } from "../src/partners/world";
import { ProgressionNode } from "../src/progression/data";
import { createGame } from "../src/routes/game/createGame";
import { saveFormat, validSave, type SaveFile } from "../src/routes/game/saveFormat";

const roots: VoidFunction[] = [];
afterEach(() => roots.splice(0).forEach((dispose) => dispose()));

function setup(mode: "builder" | "classic") {
  const game = createRoot((dispose) => {
    roots.push(dispose);
    return createGame();
  });
  const {
    district: d,
    actor: { inventory: inv, progression },
  } = game;
  const shape = game.snapshot();
  game.settings.setSeed(17);
  d.found(mode, "June");
  const step = (cycles: number) => {
    const time = (d.state().cycle + cycles) * cycleMs;
    game.time.restore({ time });
    d.advance(time);
  };
  const stock = (item: keyof typeof recipes, units: number, grade = 115) => {
    const fabrication = d.state().fabrication;
    d.restore({
      ...d.state(),
      fabrication: {
        ...fabrication,
        lots: {
          ...fabrication.lots,
          [item]: { units, grade, made: 1 },
        },
      },
    });
  };
  const command = (method: string, ...args: unknown[]) => applyCommand(game, { group: "district", method, args });
  const save = (): SaveFile => ({ ...structuredClone(game.snapshot()), format: saveFormat });
  const valid = (file: SaveFile) => validSave(file, shape);
  const check = () => {
    const args = [
      inv.circulation.state(),
      d.state(),
      inv.resources().Money,
      game.actor.account.portfolio().Money,
    ] as const;
    const { issued, held } = accounts(...args);
    expect(held).toBe(issued);
    expect(validCirculation(...args)).toBe(true);
  };
  return { d, inv, c: inv.circulation, progression, step, stock, command, save, valid, check };
}

test("equipment follows the workshop, swaps atomically and returns on removal", () => {
  const { d, stock, command, save, valid } = setup("builder");
  d.build(274, "farm");
  d.build(275, "depot");
  const amount = d.production(274)!.amount;
  stock("belt", 2);
  expect(command("equip", 275, "belt")).toBe(false);
  expect(command("equip", 274, "gear")).toBe(false);
  expect(command("equip", 274, "belt")).toBe(true);
  expect(d.fabrication.lot("belt").units).toBe(1);
  expect(d.production(274)!.amount).toBe(amount + 1);
  expect(command("equip", 274, "robot")).toBe(false);
  expect(d.state().plots[274].gear).toBe("belt");
  expect(valid(save())).toBe(true);
  for (const [i, gear] of [
    [274, "gear"],
    [274, undefined],
    [275, "belt"],
  ] as const) {
    const file = save();
    Object.assign(file.district.plots[i], { gear });
    expect(valid(file)).toBe(false);
  }
  stock("dynamo", 1);
  expect(d.production(274)!.power).toBe(false);
  d.equip(274, "dynamo");
  expect(d.production(274)).toMatchObject({ power: true, amount: amount + 1 });
  expect(d.fabrication.lot("belt")).toMatchObject({ units: 2, grade: 115 });
  expect(command("equip", 274, null)).toBe(true);
  expect(d.fabrication.lot("dynamo")).toMatchObject({ units: 1, grade: 100 });
  expect(d.production(274)!.amount).toBe(amount);
  d.equip(274, "belt");
  expect(d.move(274, 276)).toBeNull();
  expect(d.state().plots[276].gear).toBe("belt");
  d.manage(276, "remove");
  expect(d.fabrication.lot("belt").units).toBe(2);
});

test.each(["forge", "works", "farm", "mill", "clinic"] as const)("a lathe boosts %s batches", (kind) => {
  const { d, stock } = setup("builder");
  d.build(274, kind);
  const base = d.production(274)!.amount;
  stock("lathe", 1);
  d.equip(274, "lathe");
  expect(d.production(274)!.amount - base).toBe(kind === "forge" || kind === "works" ? 2 : 1);
});

test("meters halve wear at both levels and robots repair and enable only the equipped shop", () => {
  const { d, inv, step, stock } = setup("builder");
  d.build(274, "mill");
  d.build(275, "farm");
  d.manage(274, "upgrade");
  for (const item of shopGear) stock(item, 1);
  d.equip(274, "meter");
  step(1);
  expect(d.state().plots[274].wear).toBe(1);
  d.manage(274, "upgrade");
  step(1);
  expect(d.state().plots[274].wear).toBe(3);
  d.equip(274, "robot");
  expect(d.state().plots[274].wear).toBe(0);
  expect(d.logistics.canAutomate(274)).toBe(true);
  expect(d.logistics.canAutomate(275)).toBe(false);
  expect(d.fabrication.canAutomate()).toBe(false);
  inv.addResource(Resource.Engines, 2);
  d.logistics.automate(275);
  d.logistics.automate(274);
  expect(d.logistics.shop(274).shift).toBe("machine");
  step(2);
  expect(d.logistics.shop(274).batches).toBeGreaterThan(2);
  expect(d.state().plots[274].wear).toBe(0);
  d.equip(274, null);
  expect(d.logistics.canAutomate(274)).toBe(false);
  expect(d.logistics.shop(274)).toMatchObject({ shift: "vacant", until: 0 });
});

test("replacing a robot keeps a machine shift only with global automation", () => {
  const { d, inv, stock, command } = setup("builder");
  d.build(274, "mill");
  stock("robot", 1);
  stock("belt", 1);
  inv.addResource(Resource.Engines, 4);
  for (const global of [false, true]) {
    d.equip(274, "robot");
    d.logistics.automate(274);
    expect(d.logistics.shop(274).shift).toBe("machine");
    if (global) {
      d.study(500);
      d.practice(1500);
      d.learn("machining");
      d.analyze("mathematics");
      d.analyze("physics");
      d.analyze("dynamics");
      d.planResearch("automation");
    }
    expect(command("equip", 274, global ? null : "belt")).toBe(true);
    expect(d.logistics.shop(274)).toMatchObject({ shift: global ? "machine" : "vacant", until: 0 });
    expect(d.fabrication.lot("robot").units).toBe(1);
  }
});

test("lifestyle thresholds open cumulative catalogs", () => {
  expect([0, 54, 55, 79, 80, 100].map(lifestyleTier)).toEqual([
    "essentials",
    "essentials",
    "comfortable",
    "comfortable",
    "affluent",
    "affluent",
  ]);
  expect(comfortGoods).toHaveLength(12);
});

function market(prosperity: number) {
  const city = setup("builder");
  const { d, c } = city;
  d.residents.craftRetail(true);
  const residents = c.state().residents.map((h) => ({ ...h, cash: h.cash + 600, prosperity, food: 3, medicine: 1 }));
  c.update({
    residents,
    balances: { ...c.state().balances, households: c.balance("households") - 600 * residents.length },
  });
  return city;
}

test.each(comfortGoods)("families buy %s only at the right tier, paying for quality and leaving one", (item) => {
  const tier = ["bread", "soap", "blanket"].includes(item)
    ? 0
    : ["radio", "camera", "photobook", "atlas"].includes(item)
      ? 80
      : 55;
  for (const prosperity of [45, 60, 80]) {
    const { d, inv, c, step, stock, check } = market(prosperity);
    stock(item, 2, 125);
    const before = inv.resources().Money;
    step(4);
    const sold = prosperity >= tier;
    const cost = sold ? Math.round(recipes[item].price * 1.25) : 0;
    expect(d.fabrication.lot(item).units).toBe(sold ? 1 : 2);
    expect(c.state().stand).toMatchObject({ crafted: Number(sold), revenue: cost });
    expect(inv.resources().Money).toBe(before + cost);
    expect(c.state().residents[1].prosperity).toBe(prosperity + 1 + (sold ? (tier === 80 ? 8 : 5) : 0));
    expect(d.council.legitimacy("labor")).toBe(50 + Number(sold));
    check();
  }
});

test("winter markets prioritize blankets", () => {
  const { d, stock, step, check } = market(80);
  d.restore({ ...d.state(), cycle: 143 });
  stock("blanket", 7);
  stock("bread", 7);
  step(1);
  expect(d.fabrication.lot("blanket").units).toBe(1);
  expect(d.fabrication.lot("bread").units).toBe(7);
  check();
});

test("licensed firms pay for one extra unit every fourth cycle, with trust only once", () => {
  const { d, inv, c, step, command, save, valid, check } = setup("builder");
  d.study(500);
  d.practice(200);
  d.planResearch("library");
  d.publish("library");
  expect(command("licensePatent", "riverside", "library")).toBe(false);
  step(1);
  const firm = () => d.state().neighbors.firms.riverside;
  expect(command("licensePatent", "riverside", "apprentices")).toBe(false);
  expect(command("licensePatent", "riverside", "library")).toBe(true);
  d.publish("apprentices");
  expect(command("licensePatent", "riverside", "apprentices")).toBe(true);
  expect(firm().trust).toBe(1);
  expect(d.academy().licenses).toEqual({ riverside: "apprentices" });
  step(2);
  expect(d.state().ledger.some((e) => e.kind === "patent")).toBe(false);
  const wallet = inv.resources().Money;
  const bank = c.balance("bank");
  const control = setup("builder");
  const before = save();
  control.d.restore({ ...before.district, academy: { ...before.district.academy, licenses: {} } });
  control.inv.restore(before.actor.inventory);
  control.step(1);
  step(1);
  const baseline = control.d.state().neighbors.firms.riverside;
  expect(firm()).toMatchObject({ cash: baseline.cash - 6, stock: baseline.stock + 1, made: baseline.made + 1 });
  expect(inv.resources().Money).toBe(wallet + 2 * d.royaltyRate() + 6);
  expect(c.balance("bank")).toBe(bank);
  expect(c.state().balances).toEqual(control.c.state().balances);
  expect(d.state().ledger[0]).toEqual({ kind: "patent", amount: 6, cycle: 4 });
  expect(c.state().history).toContainEqual({ cycle: 4, from: "neighbors", to: "wallet", item: "Money", amount: 6 });
  check();
  expect(valid(save())).toBe(true);
  for (const licenses of [{ bogus: "library" }, { riverside: "machining" }, { riverside: "bogus" }, null, []]) {
    const file = save();
    Object.assign(file.district.academy, { licenses });
    expect(valid(file)).toBe(false);
  }
  step(4);
  expect(d.state().ledger.filter((e) => e.kind === "patent")).toHaveLength(2);
  check();
});

test("book and patent royalties both pay corporate tax and public shareholders", () => {
  const { d, inv, step, check } = setup("builder");
  d.study(500);
  d.practice(200);
  d.planResearch("library");
  d.publish("library");
  step(1);
  d.licensePatent("riverside", "library");
  const s = structuredClone(d.state());
  s.finance.listed = true;
  s.council.code.tax = 1;
  d.restore(s);
  const wallet = inv.resources().Money;
  step(3);
  // $14 for the book and $6 for the license, less 3% tax and a 12% shareholder payout.
  expect(d.state().finance.taxes).toBeCloseTo(0.6);
  expect(d.state().finance.shareholderPayments).toBeCloseTo(2.4);
  expect(inv.resources().Money).toBe(wallet + 17);
  check();
});

test("royalties reach the private license holder once even when another founder runs the public shift", () => {
  const { progression, save } = setup("classic");
  progression.grant(ProgressionNode.Patents);
  const world = openWorld(save(), "June", 17)!;
  joinWorld(world, "blue", "May");
  const host = world.players.red!;
  host.district.deliveries = 5;
  host.district.academy.tech = ["library"];
  host.district.academy.books = ["library"];
  host.district.neighbors.firms.riverside.active = true;
  expect(
    simulateWorld(
      world,
      0,
      "red",
      { kind: "commands", commands: [{ group: "district", method: "licensePatent", args: ["riverside", "library"] }] },
      ["red", "blue"],
    ),
  ).toBe(true);
  for (let i = 0; i < 8; i++) simulateWorld(world, cycleMs, "red", null, ["red", "blue"]);
  for (const seat of ["red", "blue"] as const) {
    const { player, otherMoney } = viewWorld(world, seat);
    expect(player.district.ledger.filter((e) => e.kind === "patent")).toHaveLength(seat === "red" ? 2 : 0);
    const { inventory, account } = player.actor;
    const args = [
      inventory.circulation,
      player.district,
      inventory.resources.Money + otherMoney,
      account.portfolio.Money,
    ] as const;
    expect(validCirculation(...args)).toBe(true);
    const { held, issued } = accounts(...args);
    expect(held).toBe(issued);
  }
});

test.each([
  ["coldStorage", "solvent", 1, "glass", "bread", "herbs", "paper"],
  ["apprentices", "paper", 2, "ink", "blanket", "weekly", "coil"],
  ["machining", "gear", 1, "coil", "ingot", "plate", "bread"],
] as const)(
  "%s trials consume the kit and improve both trades for stocked goods",
  (branch, a, units, b, first, second, unrelated) => {
    const { d, stock, step, command, valid, save } = setup("builder");
    stock(first, 3, 148);
    stock(second, 2);
    stock(unrelated, 1);
    stock(a, units * 2);
    expect(command("fieldTrial", branch)).toBe(false);
    stock(b, 2);
    expect(command("fieldTrial", "library")).toBe(false);
    expect(command("fieldTrial", branch)).toBe(true);
    expect(d.academy()).toMatchObject({ points: 60, trialUntil: 8 });
    expect(d.fabrication.lot(first).grade).toBe(150);
    expect(d.fabrication.lot(second).grade).toBe(120);
    expect(d.fabrication.lot(unrelated).grade).toBe(115);
    expect(d.fabrication.lot(a).units).toBe(units);
    expect(d.fabrication.lot(b).units).toBe(1);
    expect(valid(save())).toBe(true);
    for (const trialUntil of [-1, 0.5, 9, undefined]) {
      const file = save();
      Object.assign(file.district.academy, { trialUntil });
      expect(valid(file)).toBe(false);
    }
    step(7);
    expect(command("fieldTrial", branch)).toBe(false);
    step(1);
    expect(command("fieldTrial", branch)).toBe(true);
    expect(d.academy()).toMatchObject({ points: 120, trialUntil: 16 });
    expect(d.fabrication.lot(a).units).toBe(0);
    expect(d.fabrication.lot(b).units).toBe(0);
  },
);

test("royalties stop when the firm runs out of cash and leave its outstanding invitation payable", () => {
  const { d, c, step, save, valid, check } = setup("builder");
  d.study(500);
  d.practice(200);
  d.planResearch("library");
  d.publish("library");
  const s = structuredClone(d.state());
  // Keep the firm out of the regular wholesale shifts so it cannot resell its bonus unit.
  s.campaign.mode = "classic";
  const firm = s.neighbors.firms.riverside;
  firm.active = true;
  c.external("industry", "neighbors", firm.cash - 6);
  firm.cash = 6;
  s.neighbors.offer = { borough: "riverside", closes: 18, units: 1, bid: 6, requested: 1 };
  d.restore(s);
  d.licensePatent("riverside", "library");
  step(4);
  expect(d.state().neighbors.firms.riverside.cash).toBe(0);
  expect(d.state().neighbors.offer?.bid).toBe(0);
  expect(valid(save())).toBe(true);
  check();
  step(4);
  expect(d.state().ledger.filter((e) => e.kind === "patent")).toHaveLength(1);
  check();
});

test("trials require both disciplines and share the cooldown across branches", () => {
  const { d, stock, command, progression } = setup("classic");
  for (const item of ["solvent", "glass", "coil", "gear"] as const) stock(item, 1);
  d.restore({ ...d.state(), deliveries: 5 });
  progression.grant(ProgressionNode.Science);
  expect(d.science()).toBe(true);
  expect(d.fabrication.unlocked()).toBe(false);
  expect(command("fieldTrial", "coldStorage")).toBe(false);
  progression.grant(ProgressionNode.Engineering);
  expect(d.fabrication.unlocked()).toBe(true);
  expect(command("fieldTrial", "coldStorage")).toBe(false);
  progression.grant(ProgressionNode.Trials);
  expect(command("fieldTrial", "coldStorage")).toBe(true);
  expect(command("fieldTrial", "machining")).toBe(false);
  expect(d.fabrication.lot("coil").units).toBe(1);
});
