import { afterEach, expect, test } from "vitest";
import { validCouncil } from "../src/economy/council";
import { cycleMs } from "../src/economy/district";
import { createJobs } from "../src/economy/jobs";
import { Resource } from "../src/economy/inventory";
import { Need } from "../src/economy/needs";
import { ProgressionNode } from "../src/progression/data";
import { actor, district, resetProgress, restore, snapshot, time } from "../src/routes/game/state";
import { saveFormat, validSave, versionedStore, type SaveFile } from "../src/routes/game/saveFormat";

const { Government, Management, Investment } = ProgressionNode;
const { council, bank } = district;
const office = createJobs(actor, district, () => 0.55);
const current = () => district.state().council;
const advance = (cycles: number) => {
  for (let i = 0; i < cycles; i++) {
    time.advance(cycleMs);
    district.advance(time.time());
    office.tick();
  }
};
const hearing = (...args: Parameters<typeof council.move>) => {
  const prior = current().hearing;
  council.move(...args);
  expect(current().due).toBe(district.state().cycle + 3);
  advance(3);
  expect(current().hearing).toBe(prior + 1);
};
const qualify = () => {
  district.found("classic", "Jo");
  [
    ProgressionNode.Library,
    ProgressionNode.Honors,
    ProgressionNode.Services,
    ProgressionNode.Treasury,
    ProgressionNode.Credit,
  ].forEach(actor.progression.grant);
  for (let i = 0; i < 10; i++) office.shift("papers");
  actor.progression.grant(Government);
};
afterEach(resetProgress);

test("City Hall waits for a license and then for each hearing. No automatic votes or double bookings", () => {
  council.stand("labor");
  council.move("wages", 1);
  council.bond();
  expect(current()).toMatchObject({ ticket: null, due: 0, bond: 0 });
  qualify();
  council.stand("labor");
  council.stand("industry");
  council.move("services", 1);
  council.move("wages", 2);
  council.election();
  advance(40);
  expect(current()).toMatchObject({ ticket: "labor", due: 0, hearing: 0, votes: 0 });
  council.move("wages", 1);
  council.move("immigration", 1);
  council.bond();
  advance(40);
  expect(current()).toMatchObject({ hearing: 1, bills: 1, bond: 0, code: { wages: 1, immigration: 0 } });
  expect(office.pay("papers")).toBe(0.66);
  expect(actor.inventory.resources().Money).toBe(9.5);
  actor.needs.consumeNeed(Need.Stress, 10);
  actor.needs.consumeNeed(Need.Health, 10);
  const calm = actor.needs.needs().Stress;
  hearing("services", 1);
  expect(actor.needs.needs().Stress).toBeGreaterThan(calm);
  expect(actor.needs.needs().Health).toBeCloseTo(91.5);
});

test("electoral defeat is recoverable, three mandates unlock a partnership and a family apprenticeship", () => {
  qualify();
  council.stand("labor");
  for (let i = 0; i < 3; i++) hearing("forum", 0);
  council.election();
  expect(current()).toMatchObject({ wins: 0, defeats: 1 });
  expect(office.invited(Government)).toBe(false);
  council.stand("labor");
  hearing("wages", 1);
  hearing("services", 1);
  hearing("forum", 0);
  council.election();
  expect(office.invited(Government)).toBe(true);
  office.reply(Government, "partner");
  council.stand("industry");
  expect(current().favor).toBe(3);
  council.bond();
  hearing("immigration", 1);
  hearing("tax", 1);
  hearing("exchange", 1);
  expect(council.arrivals()).toBe(2);
  expect(council.tradeFactor(true)).toBe(1.1);
  expect(council.tradeFactor(false)).toBe(1.08);
  expect(bank.rate()).toBe(0.03);
  council.election();
  expect(current()).toMatchObject({ wins: 2, defeats: 1 });
  office.award(Government);
  expect(district.state().work.honors).toEqual([]);
  council.stand("labor");
  hearing("wages", 2);
  hearing("tax", 2);
  hearing("forum", 0);
  council.election();
  council.election();
  expect(current().wins).toBe(3);
  office.award(Government);
  expect(district.nextLegacy()).toBe(1);
  expect(Object.values(district.state().plots).some(Boolean)).toBe(false);
  const transfer = district.succession("Mira", null);
  resetProgress();
  transfer();
  expect(district.state().campaign.ancestors[0]).toMatchObject({ honors: [Government] });
  expect(actor.inventory.resources().Money).toBe(50);
  expect(current().wins).toBe(0);
});

test("public debt is separate from the wallet, loan and investment terms lock when issued", () => {
  qualify();
  actor.inventory.addResource(Resource.Money, 1500);
  actor.progression.grant(Investment);
  actor.progression.grant(Management);
  district.register("Cascade");
  const cash = actor.inventory.resources().Money;
  council.stand("labor");
  council.bond();
  expect(current()).toMatchObject({ bond: 33, treasury: 54 });
  expect(actor.inventory.resources().Money).toBe(cash);
  bank.buyBond();
  bank.borrow();
  expect(district.state().finance).toMatchObject({ bondPayout: 560, debt: 1700 });
  hearing("forum", 0);
  hearing("tax", 1);
  bank.settle(100);
  expect(district.state().finance.taxes).toBe(3);
  hearing("credit", 1);
  expect(current().collected).toBe(3);
  expect(bank.bondTerms()).toBe(580);
  expect(bank.loanTotal()).toBe(1775);
  expect(district.state().finance.bondPayout).toBe(560);
  expect(current().bond).toBe(33);
  advance(31);
  expect(district.state().finance).toMatchObject({ bondPayout: 0, income: 60, debt: 0 });
  council.election();
  council.stand("mainStreet");
  const prior = current().treasury;
  council.bond();
  expect(current()).toMatchObject({ treasury: prior - 33, bond: 0 });
});

test("a save made during a hearing preserves the bill, projected result and remaining payroll", async () => {
  const shape = snapshot();
  qualify();
  council.stand("mainStreet");
  council.move("immigration", 1);
  advance(1);
  let file!: SaveFile;
  await versionedStore({
    save: async (data) => {
      file = JSON.parse(JSON.stringify(data));
    },
    load: async () => file,
  }).save(snapshot());
  expect(validSave(file, shape)).toBe(true);
  expect(validCouncil({ ...current(), favor: -1 })).toBe(false);
  expect(validCouncil({ ...current(), hearing: 9 })).toBe(false);
  advance(2);
  const expected = current();
  const money = actor.inventory.resources().Money;
  resetProgress();
  restore(file);
  advance(2);
  expect(current()).toEqual(expected);
  expect(actor.inventory.resources().Money).toBe(money);
});

test.each(["labor", "mainStreet", "industry"] as const)(
  "a %s grant uses the city purse once and expires in 12 cycles",
  (group) => {
    qualify();
    council.stand("mainStreet");
    council.fund(group);
    expect(current().grant).toBeNull();
    hearing("forum", 0);
    hearing("services", 1);
    hearing("forum", 0);
    council.election();
    council.stand("mainStreet");
    const prior = current();
    const wallet = actor.inventory.resources().Money;
    council.fund(group);
    council.fund("industry");
    expect(current().treasury).toBe(prior.treasury - 12);
    expect(actor.inventory.resources().Money).toBe(wallet);
    expect(council.program()).toBe(group);
    expect(current().support[group]).toBe(prior.support[group] + 10);
    expect(validCouncil(current())).toBe(true);
    const study = district.academy().points;
    office.shift("library");
    expect(district.academy().points - study).toBe(group === "mainStreet" ? 6 : 4);
    expect(council.tradeFactor(false)).toBe(group === "industry" ? 1.05 : 1);
    actor.needs.consumeNeed(Need.Food, 8);
    const hunger = actor.needs.needs().Food;
    advance(1);
    expect(actor.needs.needs().Food - hunger).toBeCloseTo(group === "labor" ? 1 : 0);
    advance(10);
    actor.needs.consumeNeed(Need.Food, 10);
    time.advance(cycleMs);
    district.advance(time.time());
    const beforeLunch = actor.needs.needs().Food;
    office.tick();
    expect(actor.needs.needs().Food - beforeLunch).toBeCloseTo(group === "labor" ? 1 : 0);
    expect(council.program()).toBeNull();
    expect(council.canFund()).toBe(false);
  },
);

test("a defeated ward can trade its policies for state relief without touching personal accounts", () => {
  qualify();
  council.stand("industry");
  council.bond();
  hearing("wages", 1);
  hearing("services", 1);
  hearing("forum", 0);
  district.restore({
    ...district.state(),
    council: { ...current(), treasury: 0, arrears: { ...current().arrears, households: 100 } },
  });
  council.restructure();
  expect(current().treasury).toBe(0);
  expect(council.unpaid()).toBe(100);
  council.election();
  expect(council.canRestructure()).toBe(true);
  const money = actor.inventory.resources().Money;
  council.restructure();
  expect(current()).toMatchObject({ treasury: 12, bond: 0, code: { wages: 0, services: 0, tax: 1 } });
  expect(actor.inventory.resources().Money).toBe(money);
  expect(council.canRestructure()).toBe(false);
});

test("funded public appointments train shopkeepers and give workers care without another purchase", () => {
  qualify();
  council.stand("labor");
  hearing("wages", 1);
  hearing("services", 1);
  hearing("forum", 0);
  council.election();
  council.stand("mainStreet");
  const { circulation } = actor.inventory;
  const before = circulation.state();
  const wallet = actor.inventory.resources().Money;
  council.print(40);
  council.commission("education");
  council.commission("health");
  expect(council.enroll("health", "labor")).toBe(true);
  expect(council.enroll("education", "mainStreet")).toBe(true);
  expect(actor.inventory.resources().Money).toBe(wallet);
  advance(3);
  const served = circulation.state();
  expect(served.residents.filter((h) => h.skilled)).toHaveLength(2);
  expect(served.residents[2].visits).toBe(before.residents[2].visits + 1);
  expect(served.consumed.Medicine).toBe(before.consumed.Medicine);
  expect(served.printed).toBe(40);
  const save = structuredClone(snapshot());
  expect(validSave({ ...save, format: saveFormat }, snapshot())).toBe(true);
  advance(10);
  expect(council.served("labor", "health")).toBe(false);
  restore(save);
  expect(council.served("labor", "health")).toBe(true);
  expect(council.seats("education")).toBe(1);
  expect(council.canPrint()).toBe(false);
});
