import { test } from "node:test";
import assert from "node:assert/strict";
import { seats, simulate, startCity } from "../../.partners-build/engine.mjs";

for (const seed of [17, 1729])
  test("four partners complete every public work, three fairs and all four landmarks on seed " + seed, (t) => {
    // Only the shared engine can advance time, change stock or place buildings.
    // Read order identity straight from the active manifest, as the clients do.
    let city = startCity(seed);
    const state = () => city.district;
    const cash = () => city.stock.Money;
    const holds = (cargo) => Object.entries(cargo).every(([g, n]) => city.stock[g] >= n);
    let commands = 0;
    let nextSeat = 0;
    let freightTarget = 12;
    const act = (seat, action) => {
      const ok = simulate(city, 0, seat, action);
      assert.ok(ok, "Rejected at cycle " + state().cycle + " " + JSON.stringify({ seat, action, stock: city.stock }));
      commands++;
    };
    const crew = (action) => act(seats[nextSeat++ % seats.length], action);
    const dispatch = () => {
      for (let i = 0; i < state().contracts.length && state().deliveries < freightTarget; i++) {
        const { town, due, reward, cargo } = state().contracts[i];
        if (state().trucks[town] <= state().cycle && holds(cargo)) {
          act(seats[state().deliveries % seats.length], { kind: "dispatch", order: i, due, reward });
        }
      }
    };
    const progress = (goal, ready) => {
      const deadline = state().cycle + 400;
      while (!ready()) {
        assert.ok(
          state().cycle < deadline,
          "Stalled on " +
            goal +
            " " +
            JSON.stringify({
              stock: city.stock,
              cycle: state().cycle,
              contracts: state().contracts,
              levels: state().metro.levels,
              sites: state().metro.sites,
              fairs: state().league,
              production: state().metro.production,
            }),
        );
        if (state().cycle < 16) {
          for (const seat of seats) act(seat, { kind: "shift", job: seat === "green" ? "library" : "papers" });
        }
        simulate(city, 1, "red", null);
        dispatch();
      }
    };
    // The starting station in each district borders the same buildable block.
    const block = 24 * 24;
    const plan = (area, lots) => {
      for (const [lot, kind, cost] of lots) {
        progress("build " + kind, () => cash() >= cost + 20);
        crew({ kind: "build", plan: kind, at: area * block + lot });
      }
    };
    const routes = (reserves) => {
      Object.entries(reserves).forEach(([good, reserve]) => crew({ kind: "export", good, reserve }));
    };
    const hire = (role) => crew({ kind: "hire", role });
    const study = (tech, points) => {
      progress("research " + tech, () => state().academy.points >= points);
      crew({ kind: "learn", tech });
    };
    const invest = (money, cargo) => {
      progress("Riverside " + state().stage, () => cash() >= money + 100 && holds(cargo));
      crew({ kind: "invest" });
    };
    const annex = (area, price) => {
      progress("development rights " + area, () => cash() >= price + 100);
      crew({ kind: "annex", area });
      assert.ok(state().metro.open.includes(area));
    };
    const contract = (project, cargo) => {
      progress(project, () => holds(cargo) && cash() >= 600);
      crew({ kind: "bid", project });
      crew({ kind: "supply" });
      assert.equal(state().company.wins[project], 1);
    };
    const finish = (area, spend) => {
      for (const [level, price] of spend.entries()) {
        progress(area + " stage " + level, () => cash() >= price + 100);
        crew({ kind: "fund", area });
        while (state().metro.sites[area]) {
          const before = state().cycle;
          progress(
            area + " cargo",
            () => state().cycle >= before + 4 && Object.keys(state().metro.sites[area]).some((g) => city.stock[g] >= 1),
          );
          crew({ kind: "fund", area });
        }
        assert.equal(state().metro.levels[area], level + 1);
      }
      t.diagnostic(area + " complete at cycle " + state().cycle);
    };

    act("red", { kind: "speed", speed: 8 });
    plan(0, [
      [274, "farm", 0],
      [250, "mill", 36],
      [249, "farm", 32],
      [225, "mill", 36],
    ]);
    crew({ kind: "recruit" });
    progress("two yard deliveries", () => state().deliveries >= 2);
    crew({ kind: "charter", charter: "maker" });
    plan(0, [
      [275, "clinic", 80],
      [251, "forge", 125],
    ]);
    progress("depot license", () => state().deliveries >= 3);
    plan(0, [[273, "depot", 165]]);
    routes({ Food: 40, Commodities: 40, Medicine: 24, Tools: 24 });
    progress("company registration", () => state().deliveries >= 4);
    assert.equal(state().company.name, "Union Company");
    hire("engineer");
    progress("institute license", () => state().deliveries >= 5);
    study("coldStorage", 28);
    study("machining", 48);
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
    assert.equal(city.towerAt, state().cycle);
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
    study("apprentices", 36);
    progress("local ironworks", () => state().metro.production.foundry >= 220 && state().metro.exported >= 350);
    finish("foundry", [1800, 5200, 11500]);
    progress("a thriving Uptown", () => state().metro.population.uptown >= 65);
    finish("uptown", [2400, 6400, 16500]);

    for (let round = 1; round <= 3; round++) {
      progress("fair stock", () => holds({ Food: 65, Commodities: 65, Medicine: 45, Tools: 40, Engines: 12 }));
      freightTarget = state().deliveries + 3 + round;
      crew({ kind: "fair" });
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
    // One crew links a pharmacy and a tool shop to the motor works.
    // Another pays the engineer to automate assembly with two city-made engines.
    const motor = 3 * block + 275;
    act("red", { kind: "connect", at: motor - 2, to: motor - 1 });
    act("blue", { kind: "connect", at: motor - 1, to: motor });
    act("gold", { kind: "connect", at: motor - 23, to: motor });
    progress("install machinery", () => cash() >= 150 && city.stock.Engines >= 2);
    act("green", { kind: "automate", at: motor });
    const batches = state().network.shops[motor].batches;
    progress("Crown Heights industry", () => state().metro.production.heights >= 5200);
    assert.equal(state().network.shops[motor].shift, "machine");
    assert.ok(state().network.shops[motor].batches > batches);
    finish("heights", [18500, 32000, 65000]);
    assert.equal(state().stage, 3);
    assert.deepEqual(state().metro.levels, { foundry: 3, uptown: 3, heights: 3 });
    assert.equal(state().league.misses, 0);
    assert.equal(city.finishedAt, state().cycle);
    assert.ok(city.finishedAt > city.towerAt);
    for (const stats of Object.values(city.team)) assert.ok(stats.builds && stats.shifts && stats.deliveries);
    assert.ok(state().network.hauled > 0 && state().network.wages > 0);
    assert.ok(JSON.stringify(city).length < 420000);
    t.diagnostic(
      commands + " accepted commands, " + state().deliveries + " deliveries, " + state().produced + " units produced",
    );
  });
