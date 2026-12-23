import { expect, test } from "vitest";
import { createCouncil, newCouncil, validCouncil } from "../src/economy/council";
import { district } from "../src/routes/game/state";

function chamber(seed = 1729) {
  const d = structuredClone(district.state());
  d.council = newCouncil();
  const council = createCouncil(
    () => d,
    (c) => (d.council = c),
    () => seed,
    () => true,
  );
  const close = () => {
    expect(d.council.due).toBe(d.cycle + 3);
    const before = d.council.treasury;
    const { balance } = council.budget(d.council.code);
    d.cycle += 3;
    council.tick();
    expect(d.council.treasury).toBe(before + balance);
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
  return { d, council, act, win, close, labor };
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
