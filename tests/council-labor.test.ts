import { expect, test } from "vitest";
import { createCouncil, newCouncil, validCouncil } from "../src/economy/council";
import { createCirculation } from "../src/economy/circulation";
import { district } from "../src/routes/game/state";

function chamber(seed = 1729) {
  const d = structuredClone(district.state());
  d.council = newCouncil();
  const circulation = createCirculation();
  const council = createCouncil(
    () => d,
    (c) => (d.council = c),
    () => seed,
    () => true,
    circulation,
    () => 0,
  );
  const close = () => {
    expect(d.council.due).toBe(d.cycle + 3);
    const before = d.council.treasury - council.unpaid();
    const { balance } = council.budget(d.council.code);
    d.cycle += 3;
    council.tick();
    expect(d.council.treasury).toBeGreaterThanOrEqual(0);
    expect(d.council.treasury - council.unpaid()).toBe(before + balance);
  };
  const act = (...args: Parameters<typeof council.move>) => {
    const forecast = council.preview(...args);
    council.move(...args);
    close();
    expect(council.forecast().votes).toEqual(forecast.votes);
  };
  const win = () => {
    council.stand("labor");
    act("wages", 1);
    act("services", 1);
    act("forum", 0);
    council.election();
    expect(d.council.wins).toBe(1);
  };
  const labor = () => council.budget(d.council.code).labor;
  return { d, council, act, win, close, labor, circulation };
}

test("the labor board waits for a win and matching funds, then signs once before the first bill", () => {
  const { d, council, win, close, labor } = chamber();
  council.sign("labor");
  expect(labor()).toBeNull();
  win();
  expect(labor()).toMatchObject({ workers: 12, employed: 10, relief: 2, fees: 3, specialists: 2 });
  council.sign("labor");
  expect(d.council.laborMarket!.pact).toBeNull();
  council.stand("industry");
  d.council.treasury = 11;
  council.sign("labor");
  expect(council.offer("labor").reason).toBe("funds");
  expect(d.council.laborMarket!.pact).toBeNull();
  council.bond();
  council.sign("labor");
  council.sign("industry");
  expect(d.council.treasury).toBe(29);
  expect(d.council.laborMarket!.pact).toBe("labor");
  expect(council.preview("immigration", 1).allies).toEqual(["labor", "mainStreet", "industry"]);
  expect(council.forecast().pact).toBe(5);
  expect(council.preview("wages", 0).pact).toBe(-12);
  council.move("immigration", 1);
  d.council = JSON.parse(JSON.stringify(d.council));
  expect(validCouncil(d.council)).toBe(true);
  close();
  expect(labor()).toMatchObject({ workers: 14, relief: 4 });
  expect(council.offer("labor").terms.every((t) => t.met)).toBe(true);
});

test("graduates can become independent employers, take second shifts and staff expanding mills", () => {
  const { d, council, win, act, labor } = chamber();
  win();
  council.stand("labor");
  council.bond();
  council.sign("labor");
  act("wages", 2);
  act("tax", 1);
  act("forum", 0);
  expect(council.wageFactor()).toBe(1.4);
  council.election();
  council.election();
  expect(council.wageFactor()).toBe(1.45);
  expect(labor()).toMatchObject({ specialists: 4, employed: 10, fees: 5 });
  expect(council.turnout().labor).toBe(48);
  expect(council.offer("labor").cost).toBe(16);
  expect(council.offer("labor").terms.map((t) => t.met)).toEqual([true, false]);
  council.stand("labor");
  council.sign("mainStreet");
  d.company.staff.push("agent");
  act("forum", 0);
  act("services", 0);
  act("forum", 0);
  council.election();
  expect(council.arrivals()).toBe(1);
  expect(labor()).toMatchObject({ shops: 2, workers: 11, employed: 11, relief: 0, specialists: 3 });
  d.company.staff.push("engineer");
  expect(labor()).toMatchObject({ filled: 9, mills: 9, extra: 2, fees: 7 });
  council.stand("industry");
  expect(council.offer("industry").reason).toBeNull();
  council.sign("industry");
  act("immigration", 1);
  act("forum", 0);
  act("exchange", 1);
  council.election();
  expect(council.tradeFactor(true)).toBe(1.1);
  expect(council.tradeFactor(false)).toBe(1.11);
  expect(labor()).toMatchObject({ filled: 11, mills: 11, extra: 2 });
  expect(d.council.laborMarket!.projects).toEqual({ labor: 1, industry: 1, mainStreet: 1 });
  expect(validCouncil(d.council)).toBe(true);
});

test.each(["labor", "mainStreet", "industry"] as const)(
  "breaking a %s pact triggers one term of collective action",
  (b) => {
    const { d, council, win, act, labor } = chamber();
    win();
    council.stand("labor");
    council.bond();
    if (b === "mainStreet") d.council.code.tax = 1;
    council.sign(b);
    if (b === "labor") act("wages", 0);
    else act("forum", 0);
    if (b === "mainStreet") act("tax", 2);
    else act("forum", 0);
    act("forum", 0);
    expect(council.forecast().pact).toBe(-12);
    council.election();
    expect(council.protest()).toBe(b);
    expect(council.offer(b).reason).toBe("strike");
    expect(d.council.laborMarket!.projects[b]).toBe(0);
    expect(labor()).toMatchObject({
      pickets: b === "labor" ? 3 : 0,
      mills: b === "industry" ? 6 : 9,
      shops: b === "mainStreet" ? 0 : 1,
    });
    council.stand("labor");
    council.sign(b);
    expect(d.council.laborMarket!.pact).toBeNull();
    expect(council.preview(b === "labor" ? "wages" : "immigration", 1).allies).not.toContain(b);
    council.move("forum", 0);
    council.sign("industry");
    expect(d.council.laborMarket!.pact).toBeNull();
    d.cycle += 3;
    council.tick();
    council.sign("mainStreet");
    expect(d.council.laborMarket!.pact).toBeNull();
    act("forum", 0);
    act("forum", 0);
    council.election();
    expect(council.protest()).toBeNull();
    expect(labor()).toMatchObject({ pickets: 0, mills: 9, shops: 1 });
  },
);

test("specialist shortages, impossible demands and project limits block new agreements", () => {
  const { d, council, win } = chamber();
  win();
  council.stand("industry");
  council.bond();
  const market = d.council.laborMarket!;
  market.projects = { labor: 0, mainStreet: 2, industry: 1 };
  expect(council.offer("mainStreet").reason).toBe("train");
  expect(council.offer("industry").reason).toBe("delay");
  d.academy.books = ["machining"];
  expect(council.offer("mainStreet").reason).toBeNull();
  market.projects.mainStreet = 3;
  expect(council.offer("mainStreet").reason).toBe("built");
  expect(validCouncil(d.council)).toBe(true);
  market.pact = "mainStreet";
  expect(validCouncil(d.council)).toBe(false);
  market.pact = null;
  market.projects.mainStreet = -1;
  expect(validCouncil(d.council)).toBe(false);
  market.projects.mainStreet = 4;
  expect(validCouncil(d.council)).toBe(false);
});

test.each([0, 1, 2])(
  "a funded mill survives insolvency and a trade school restores the mandate (opposition %i)",
  (seed) => {
    const { d, council, win, act, labor } = chamber(seed);
    council.stand("labor");
    for (let i = 0; i < 3; i++) act("forum", 0);
    council.election();
    expect(d.council.laborMarket).toBeNull();
    win();
    d.work.deals.Government = "partner";
    council.stand("industry");
    council.bond();
    council.sign("industry");
    council.fund("mainStreet");
    act("immigration", 1);
    act("tax", 1);
    act("exchange", 1);
    council.election();
    expect(d.council.wins).toBe(2);
    expect(labor()).toMatchObject({ mills: 11, workers: 14 });
    council.stand("labor");
    act("wages", 2);
    act("tax", 2);
    act("forum", 0);
    expect(council.forecast().deficit).toBe(9);
    council.election();
    expect(council.canRestructure()).toBe(true);
    council.restructure();
    expect(labor()).toMatchObject({ mills: 11, workers: 12, employed: 12 });
    expect(council.tradeFactor(false)).toBe(1.03);
    council.stand("labor");
    council.sign("labor");
    act("wages", 1);
    act("services", 1);
    act("forum", 0);
    council.election();
    expect(d.council).toMatchObject({ wins: 3, defeats: 2, bond: 0 });
    expect(council.wageFactor()).toBe(1.25);
    expect(validCouncil(d.council)).toBe(true);
  },
);

test("the bank must actually buy a bond and transfer each available dollar of taxes once", () => {
  const { council, d, act, circulation: c } = chamber();
  council.stand("labor");
  d.finance.taxes = 17.75;
  c.transfer("bank", "freight", c.balance("bank") - 3);
  const total = () => Object.values(c.state().balances).reduce((a, b) => a + b, 0) + d.council.treasury;
  const before = total();
  expect(council.canBond()).toBe(false);
  council.bond();
  expect(d.council.bond).toBe(0);
  act("forum", 0);
  expect(d.council.collected).toBe(3);
  expect(c.balance("bank")).toBe(0);
  c.transfer("freight", "bank", 80);
  council.bond();
  expect(c.balance("bank")).toBe(50);
  act("forum", 0);
  expect(d.council.collected).toBe(17);
  expect(c.balance("bank")).toBe(38);
  council.bond();
  expect(c.balance("bank")).toBe(71);
  act("forum", 0);
  expect(c.balance("bank")).toBe(71);
  expect(d.council.collected).toBe(17);
  expect(c.printed()).toBe(0);
  expect(total()).toBe(before);
});

test("dried-up tax sources pause clinics and create arrears instead of negative cash or automatic issuance", () => {
  const { council, d, act, circulation: c } = chamber();
  c.transfer("households", "freight", c.balance("households"));
  const total = () => Object.values(c.state().balances).reduce((a, b) => a + b, 0) + d.council.treasury;
  const before = total();
  council.stand("industry");
  d.council.code.services = 2;
  act("forum", 0);
  act("forum", 0);
  act("forum", 0);
  expect(d.council.treasury).toBe(0);
  expect(council.unpaid()).toBeGreaterThan(0);
  expect(council.clinicsFunded()).toBe(false);
  expect(council.legitimacy("labor")).toBeLessThan(50);
  expect(council.forecast().deficit).toBeGreaterThan(0);
  council.election();
  const payable = council.settlement();
  const industry = c.balance("industry");
  c.transfer("industry", "freight", industry);
  council.restructure();
  expect(council.unpaid()).toBeGreaterThan(0);
  c.transfer("freight", "industry", industry);
  council.restructure();
  expect(c.balance("industry")).toBe(industry - payable);
  expect(council.unpaid()).toBe(0);
  expect(d.council.treasury).toBe(12);
  expect(c.printed()).toBe(0);
  expect(total()).toBe(before);
  expect(validCouncil({ ...d.council, treasury: -1 })).toBe(false);
});

test.each([40, 120] as const)("only an incumbent can explicitly print $%d, once a term", (amount) => {
  const { council, d, win, circulation: c } = chamber();
  council.print(amount);
  expect(c.printed()).toBe(0);
  win();
  council.stand("labor");
  const prior = structuredClone(d.council);
  const poll = council.forecast().votes;
  const price = c.factor("Food");
  council.print(amount);
  council.print(amount);
  expect(c.printed()).toBe(amount);
  expect(c.factor("Food")).toBeCloseTo(price * (1 + amount / 4000));
  expect(d.council.treasury).toBe(prior.treasury + amount);
  expect(council.forecast().votes).toBeLessThan(poll);
  expect(d.council.support.labor).toBe(prior.support.labor - council.oppositionCost(amount));
  expect(c.state().history[0]).toMatchObject({ from: "mint", to: "treasury", amount });
  expect(council.canPrint()).toBe(false);
  expect(validCouncil(d.council)).toBe(true);
});

test("grants, pacts and service appointments pay providers, with two places and one commission per term", () => {
  const { council, d, win, circulation: c } = chamber();
  council.commission("education");
  expect(council.seats("education")).toBe(0);
  win();
  council.stand("labor");
  council.bond();
  const original = d.council.treasury;
  const { households, industry, employers } = c.state().balances;
  council.sign("industry");
  council.fund("labor");
  expect(c.balance("households")).toBe(households + 12);
  expect(c.balance("industry")).toBe(industry + 12);
  council.commission("education");
  council.commission("education");
  expect(c.balance("employers")).toBe(employers + 8);
  expect(d.council.treasury).toBe(original - 32);
  const prior = council.legitimacy("mainStreet");
  expect(council.enroll("education", "mainStreet")).toBe(true);
  expect(council.enroll("education", "mainStreet")).toBe(false);
  expect(council.legitimacy("mainStreet")).toBe(prior + 6);
  expect(council.enroll("education", "self")).toBe(true);
  expect(council.legitimacy("mainStreet")).toBe(prior + 4);
  expect(council.enroll("education", "industry")).toBe(false);
  expect(council.served("mainStreet", "education")).toBe(true);
  d.cycle += 12;
  expect(council.served("mainStreet", "education")).toBe(false);
  expect(validCouncil(d.council)).toBe(true);
  council.commission("education");
  expect(council.seats("education")).toBe(0);
});

test("class confidence survives elections and moves the next vote in proportion to turnout", () => {
  const { council, d, win } = chamber();
  win();
  council.stand("industry");
  const neutral = council.forecast().votes;
  council.relate("labor", -75);
  const low = council.forecast().votes;
  expect(low).toBeLessThan(neutral);
  council.relate("labor", 140);
  expect(council.legitimacy("labor")).toBe(100);
  expect(council.forecast().votes).toBeGreaterThan(neutral);
  expect(validCouncil(d.council)).toBe(true);
});

test("the top wage law ends an outstanding walkout when the bill passes", () => {
  const { d, council, circulation } = chamber();
  d.council.code.wages = 1;
  council.stand("labor");
  circulation.update({ strike: 275 });
  council.move("wages", 2);
  expect(d.council.code.wages).toBe(2);
  expect(circulation.strike()).toBeNull();
});
