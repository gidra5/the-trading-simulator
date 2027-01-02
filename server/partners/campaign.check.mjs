import { test } from "node:test";
import assert from "node:assert/strict";
import { trainSeat } from "./fixtures.mjs";
import { openWorld, joinWorld, simulateWorld, viewWorld, seats } from "../../.partners-build/engine.mjs";

const command = (group, method, ...args) => ({ group, method, args });
const district = (method, ...args) => command("district", method, ...args);
const study = (skill) => command("progression", "advanceFrontier", skill);
const shift = (job) => command("office", "shift", job);
const sum = (record) => Object.values(record).reduce((a, b) => a + b, 0);

for (const seed of [17, 1729])
  test("four founders complete every public work, three fairs and all four landmarks on seed " + seed, (t) => {
    assert.equal(seats.length, 4);
    let city = openWorld(null, "Morgan", seed);
    assert.ok(city);
    for (const seat of seats.slice(1))
      assert.ok(joinWorld(city, seat, { blue: "Nora", gold: "Lou", green: "Jo" }[seat]));
    const view = (seat) => viewWorld(city, seat);
    const player = (seat) => view(seat).player;
    const state = () => player("red").district;
    const stock = (seat = "red") => player(seat).actor.inventory.resources;
    const cash = () => stock().Money;
    const holds = (cargo, seat = "red") => Object.entries(cargo).every(([g, n]) => stock(seat)[g] >= n);
    const wallet = (seat) => stock(seat).Money + Math.max(0, player(seat).actor.account.portfolio.Money);
    const held = () => {
      const ledger = player("red").actor.inventory.circulation;
      const { neighbors, council } = state();
      const others = seats.slice(1).reduce((n, seat) => n + wallet(seat), 0);
      assert.equal(view("red").otherMoney, others);
      return (
        wallet("red") +
        others +
        sum(ledger.balances) +
        ledger.residents.reduce((n, h) => n + h.cash, 0) +
        council.treasury +
        (neighbors.invoice?.held ?? 0) +
        Object.values(neighbors.firms).reduce((n, f) => n + f.cash, 0)
      );
    };
    const issued = held();
    let commands = 0;
    let freightTarget = 12;
    const act = (seat, ...instructions) => {
      const action = { kind: "commands", commands: instructions };
      assert.ok(
        simulateWorld(city, 0, seat, action, seats),
        "Rejected at cycle " + state().cycle + " " + JSON.stringify({ seat, instructions, stock: stock(seat) }),
      );
      commands += instructions.length;
    };
    const build = (seat, lot, kind) => {
      act(seat, district("build", lot, kind));
      assert.equal(player(seat).district.plots[lot].kind, kind);
    };
    const ready = (seat) => {
      const { trucks, cycle, contracts } = player(seat).district;
      return contracts.filter((c) => trucks[c.town] <= cycle && holds(c.cargo, seat)).sort((a, b) => a.due - b.due);
    };
    const deliver = (seat) => {
      const { town, due } = ready(seat)[0];
      const ties = player(seat).district.relationships[town];
      act(seat, district("dispatch", town + ":" + due + ":" + ties));
      assert.equal(player(seat).district.relationships[town], ties + 1);
    };
    const asleep = (seat) => player(seat).actor.sleep.wakeAt > player(seat).time.time;
    const next = () => {
      for (const seat of seats) {
        if (asleep(seat)) continue;
        const { Food, Sleep, Stress } = player(seat).actor.needs.needs;
        if (Food < 55 && stock(seat).Food >= 1) act(seat, command("economy", "eatFood"));
        if (Math.min(Sleep, Stress) < 48 && !(seat === "red" && state().league.deadline)) {
          assert.ok(simulateWorld(city, 0, seat, { kind: "sleep" }, seats));
          commands++;
        }
      }
      const cycle = state().cycle;
      simulateWorld(city, 6000, "red", null, seats);
      assert.equal(state().cycle, cycle + 1);
      const ledger = player("red").actor.inventory.circulation;
      assert.ok(Math.abs(held() - issued - ledger.printed) < 1e-5, "Cash audit at " + state().cycle);
      for (const seat of seats) {
        assert.ok(player(seat).actor.needs.needs.Health > 0);
        assert.equal(player(seat).time.time, 6000 * state().cycle);
        assert.ok(Object.values(stock(seat)).every((n) => Number.isFinite(n) && n >= 0));
        if (asleep(seat)) continue;
        if (seat === "red" ? state().deliveries < freightTarget : !player(seat).district.deliveries)
          if (ready(seat).length) deliver(seat);
      }
    };
    const progress = (goal, ready) => {
      const deadline = state().cycle + 400;
      while (asleep("red") || !ready()) {
        assert.ok(
          state().cycle < deadline,
          "Stalled on " +
            goal +
            " " +
            JSON.stringify({
              stock: stock(),
              cycle: state().cycle,
              contracts: state().contracts,
              levels: state().metro.levels,
              sites: state().metro.sites,
              fairs: state().league,
              production: state().metro.production,
            }),
        );
        next();
      }
    };
    // Each founder chooses paid work and earns the starting cash in this city.
    // Seed the qualifications used by the full campaign.
    for (const seat of seats) {
      assert.equal(stock(seat).Money, 0);
      act(seat, study("Handwork"));
      assert.deepEqual(player(seat).actor.progression.completed, ["Handwork"]);
      act(seat, ...Array(10).fill(shift("papers")));
      const before = stock(seat).Money;
      assert.ok(before > 0);
      trainSeat(player(seat), "Entrepreneur");
      assert.equal(stock(seat).Money, before);
      act(seat, ...Array(24).fill(shift("papers")));
      trainSeat(player(seat), "Hardworking", "Library");
      act(seat, ...Array(32).fill(shift("library")), command("office", "clock", "library"));
    }
    trainSeat(
      player("red"),
      "Clinics",
      "Factories",
      "Power",
      "Rail",
      "Automation",
      "Charters",
      "Campus",
      "Projects",
      "Fairs",
    );
    build("blue", 298, "farm");
    build("gold", 299, "farm");
    build("green", 300, "farm");
    trainSeat(player("blue"), "Hiring", "Retail");
    act("blue", district("register", "Lake & Oak"));
    act("blue", command("residents", "post", "Food", 1));
    act("blue", district("hire", "dispatcher"));
    act("blue", command("crew", "assign", "dispatcher"));
    trainSeat(player("gold"), "Trading");
    act("gold", command("account", "addMoney", 20));
    trainSeat(player("green"), "Publishing", "Engineering");
    act("green", ...Array(36).fill(shift("library")));
    act("green", ...Array(36).fill(shift("library")));
    act("red", ...Array(36).fill(shift("papers")));
    // The starting station in each district borders the same buildable block.
    const block = 24 * 24;
    const plan = (area, lots) => {
      for (const [lot, kind, cost] of lots) {
        progress("build " + kind, () => cash() >= cost + 20);
        build("red", area * block + lot, kind);
      }
    };
    const routes = (reserves) => {
      Object.entries(reserves).forEach(([good, reserve]) =>
        act("red", district("setRoute", good, { reserve, floor: 0 })),
      );
    };
    const hire = (role) => act("red", district("hire", role));
    const develop = (seat, tech) => {
      const school = () => player(seat).district.academy;
      progress("develop " + tech, () => {
        if (asleep(seat) || stock(seat).Money < 6 || school().deskUntil > state().cycle) return false;
        act(seat, district("calculate", tech), district("learn", tech));
        return school().tech.includes(tech);
      });
    };
    const invest = (money, cargo) => {
      progress("Riverside " + state().stage, () => cash() >= money + 100 && holds(cargo));
      act("red", district("invest"));
    };
    const annex = (area, price) => {
      progress("development rights " + area, () => cash() >= price + 100);
      act("red", district("annex", area));
      assert.ok(state().metro.open.includes(area));
    };
    const contract = (project, cargo) => {
      progress(project, () => holds(cargo) && cash() >= 600);
      act("red", district("bidFor", project));
      act("red", district("supply"));
      assert.equal(state().company.wins[project], 1);
    };
    const finish = (area, spend) => {
      for (const [level, price] of spend.entries()) {
        progress(area + " stage " + level, () => cash() >= price + 100);
        act("red", district("fund", area));
        while (state().metro.sites[area]) {
          const before = state().cycle;
          progress(
            area + " cargo",
            () => state().cycle >= before + 4 && Object.keys(state().metro.sites[area]).some((g) => stock()[g] >= 1),
          );
          act("red", district("fund", area));
        }
        assert.equal(state().metro.levels[area], level + 1);
      }
      t.diagnostic(area + " complete at cycle " + state().cycle);
    };

    plan(0, [
      [274, "farm", 32],
      [250, "mill", 36],
      [249, "farm", 32],
      [225, "mill", 36],
    ]);
    act("red", command("logistics", "recruit"));
    progress("two yard deliveries", () => state().deliveries >= 2);
    act("red", district("choose", "maker"));
    act("blue", district("hire", "dispatcher"));
    act("gold", command("account", "placeMarketOrder", "buy", 1));
    develop("green", "apprentices");
    develop("green", "library");
    act("green", district("publish", "library"));
    plan(0, [
      [275, "clinic", 80],
      [251, "forge", 125],
    ]);
    progress("depot license", () => state().deliveries >= 3);
    plan(0, [[273, "depot", 165]]);
    routes({ Food: 40, Commodities: 40, Medicine: 24, Tools: 24 });
    progress("company registration", () => state().deliveries >= 4);
    act("red", district("register", "Union Company"));
    assert.equal(state().company.name, "Union Company");
    hire("engineer");
    progress("institute license", () => state().deliveries >= 5);
    develop("red", "coldStorage");
    develop("red", "machining");
    plan(0, [
      [226, "forge", 125],
      [276, "clinic", 80],
      [227, "turbine", 270],
    ]);
    invest(140, { Food: 12, Commodities: 20 });
    progress("assembly license", () => state().deliveries >= 7);
    plan(0, [
      [252, "works", 480],
      [228, "works", 480],
    ]);
    routes({ Engines: 24 });
    invest(480, { Tools: 16, Medicine: 12 });
    progress("tower license", () => state().deliveries >= 12);
    invest(1400, { Engines: 16, Medicine: 24, Food: 40 });
    const towerAt = state().cycle;
    assert.equal(state().stage, 3);
    t.diagnostic("Exchange Tower complete at cycle " + state().cycle);
    routes({ Food: 100, Commodities: 100, Medicine: 100, Tools: 100, Engines: 60 });
    contract("metro", { Tools: 18, Commodities: 30 });
    contract("hospital", { Food: 50, Medicine: 25 });
    contract("bridge", { Engines: 12, Tools: 24, Commodities: 42 });
    assert.equal(state().company.failed, 0);
    // A real persistence boundary midway through, with contracts and crews intact.
    city = JSON.parse(JSON.stringify(city));

    annex("foundry", 350);
    plan(1, [
      [225, "mill", 36],
      [226, "forge", 125],
      [227, "works", 480],
      [228, "depot", 165],
      [249, "forge", 125],
      [250, "mill", 36],
      [251, "forge", 125],
      [252, "works", 480],
      [273, "farm", 32],
      [274, "clinic", 80],
      [275, "turbine", 270],
      [276, "mill", 36],
    ]);
    annex("uptown", 1800);
    plan(2, [
      [225, "homes", 210],
      [226, "homes", 210],
      [227, "clinic", 80],
      [228, "farm", 32],
      [249, "homes", 210],
      [250, "park", 135],
      [251, "homes", 210],
      [252, "college", 640],
      [273, "mill", 36],
      [274, "homes", 210],
      [275, "college", 640],
      [276, "farm", 32],
    ]);
    develop("red", "apprentices");
    progress("local ironworks", () => state().metro.production.foundry >= 220 && state().metro.exported >= 350);
    finish("foundry", [1800, 5200, 11500]);
    progress("a thriving Uptown", () => state().metro.population.uptown >= 65);
    finish("uptown", [2400, 6400, 16500]);

    for (let round = 1; round <= 3; round++) {
      progress("fair stock", () => holds({ Food: 65, Commodities: 65, Medicine: 45, Tools: 40, Engines: 12 }));
      freightTarget = state().deliveries + 3 + round;
      act("red", district("startFair"));
      progress("fair " + round, () => state().league.round === round || !state().league.deadline);
      assert.equal(state().league.round, round, JSON.stringify(state().league));
    }
    freightTarget = 45;
    progress("45 deliveries", () => state().deliveries >= 45);
    annex("heights", 9000);
    plan(3, [
      [225, "mill", 36],
      [226, "forge", 125],
      [227, "works", 480],
      [228, "depot", 165],
      [249, "office", 1350],
      [250, "turbine", 270],
      [251, "works", 480],
      [252, "forge", 125],
      [273, "farm", 32],
      [274, "clinic", 80],
      [275, "works", 480],
      [276, "mill", 36],
    ]);
    // Connect a pharmacy and a tool shop, then automate the motor works.
    const motor = 3 * block + 275;
    act("red", command("logistics", "connect", motor - 2, motor - 1));
    act("red", command("logistics", "connect", motor - 1, motor));
    act("red", command("logistics", "connect", motor - 23, motor));
    progress("install machinery", () => cash() >= 150 && stock().Engines >= 2);
    act("red", command("logistics", "automate", motor));
    const batches = state().network.shops[motor].batches;
    progress("Crown Heights industry", () => state().metro.production.heights >= 5200);
    assert.equal(state().network.shops[motor].shift, "machine");
    assert.ok(state().network.shops[motor].batches > batches);
    finish("heights", [18500, 32000, 65000]);
    assert.equal(state().stage, 3);
    assert.deepEqual(state().metro.levels, { foundry: 3, uptown: 3, heights: 3 });
    assert.equal(state().league.misses, 0);
    assert.equal(state().league.round, 3);
    assert.equal(state().deliveries, 45);
    assert.deepEqual(state().company.wins, { metro: 1, hospital: 1, bridge: 1 });
    assert.equal(state().company.strikes, 0);
    assert.ok(state().cycle > towerAt);
    assert.equal(Object.keys(state().plots).length, 48);
    for (const seat of seats) {
      const { district: d, actor } = player(seat);
      assert.ok(d.work.income > 0 && d.work.shifts.library > 32 && d.deliveries && d.produced);
      assert.deepEqual(actor.inventory.circulation.balances, player("red").actor.inventory.circulation.balances);
      assert.ok(view(seat).peers.every((p) => p.actor === undefined && Object.keys(p.plots).length));
    }
    assert.equal(player("blue").district.company.crew.completed.dispatcher, 1);
    const { sales, revenue } = player("blue").actor.inventory.circulation.stand;
    assert.ok(sales > 0);
    assert.equal(revenue, sales);
    assert.equal(player("gold").actor.account.netDeposits, 20);
    assert.ok(player("gold").actor.account.fees > 0);
    assert.equal(player("gold").actor.account.portfolio.Stock, 1);
    assert.deepEqual(player("green").district.academy.books, ["library"]);
    assert.ok(state().network.hauled > 0 && state().network.wages > 0);
    const bytes = Buffer.byteLength(JSON.stringify(city));
    assert.ok(bytes < 420000, "Shared city save: " + bytes + " bytes");
    t.diagnostic(
      "All " +
        state().cycle +
        " cycles reconciled for four founders, " +
        sales +
        " retail sales, " +
        bytes +
        " bytes persisted.",
    );
    t.diagnostic(commands + " actions, " + state().deliveries + " deliveries, " + state().produced + " units produced");
  });
