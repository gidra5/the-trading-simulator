import { expect, test } from "vitest";
import { expertise, tagOf } from "../src/economy/expertise";
import { branches, techs, theories, type Subject, type Technology, type Theory } from "../src/economy/knowledge";
import { ProgressionNode as N } from "../src/progression/data";

const electrical = { tree: "engineering", id: "electrics" } as const;
const dynamics = { tree: "science", id: "dynamics" } as const;
const medicine = { tree: "science", id: "medicine" } as const;
const circuit: Technology[] = ["machining", "electrics", "powerGrid"];
const physics: Theory[] = ["physics", "dynamics", "electromagnetism"];
const all: Subject[] = [
  ...Object.values(N).map((id) => ({ tree: "skill" as const, id })),
  ...techs.map((id) => ({ tree: "engineering" as const, id })),
  ...theories.map((id) => ({ tree: "science" as const, id })),
];

test("all subjects share a family and a field across the three trees", () => {
  for (const subject of all)
    expect(tagOf(subject)).toMatchObject({ family: expect.any(String), field: expect.any(String) });
  expect(tagOf(electrical)).toEqual(tagOf({ tree: "science", id: "electromagnetism" }));
  expect(tagOf(electrical)).toEqual(tagOf({ tree: "skill", id: N.Power }));
  expect(tagOf(dynamics)).toEqual({ family: "physics", field: "dynamics" });
});

test("beginners and broad generalists have no modifiers, even with both midgame skills", () => {
  for (const profile of [
    expertise(new Set([N.Crafting, N.Handwork]), [], []),
    expertise(new Set([N.Adaptability, N.DeliberatePractice]), branches, ["physics", "mathematics", "biology"]),
    expertise(new Set(), [], ["physics", "dynamics", "biology", "medicine", "mathematics", "statistics"]),
    expertise(new Set(Object.values(N)), techs, theories),
  ]) {
    expect(profile.lead).toBeNull();
    expect(profile.combo).toBeNull();
    for (const row of profile.breakdown())
      expect(row.effects).toEqual({ learning: 0, quality: 0, speed: 0, stamina: 0 });
  }
});

test("practicing a narrower field favors it over a sibling and deepens the cost elsewhere", () => {
  const engineer = expertise(new Set(), circuit, []);
  expect(engineer.lead).toBe("physics");
  expect(engineer.specialty).toBe("electrical");
  expect(engineer.effects(electrical).quality).toBeGreaterThan(engineer.effects(dynamics).quality);
  expect(engineer.effects(dynamics).quality).toBeGreaterThan(0);
  expect(engineer.effects(medicine).speed).toBeLessThan(0);
  const focused = expertise(new Set(), [...circuit, "metallurgy", "precision"], []);
  expect(focused.effects(electrical).quality).toBeGreaterThan(engineer.effects(electrical).quality);
  expect(focused.effects(medicine).speed).toBeLessThan(engineer.effects(medicine).speed);
});

test("the same field yields different work and learning effects depending on which tree leads", () => {
  const engineer = expertise(new Set(), circuit, []);
  const scientist = expertise(new Set(), [], physics);
  const skilled = expertise(
    new Set([
      N.Crafting,
      N.Forestry,
      N.Quarrying,
      N.Prospecting,
      N.CopperMining,
      N.Smithing,
      N.Engineering,
      N.Machining,
      N.Metalwork,
      N.Railshop,
    ]),
    [],
    [],
  );
  expect(skilled.effects(dynamics).stamina).toBeGreaterThan(skilled.effects(dynamics).speed);
  expect(skilled.effects(dynamics).speed).toBeGreaterThan(0);
  expect(engineer.effects(electrical).quality).toBeGreaterThan(engineer.effects(electrical).learning);
  expect(scientist.effects(electrical).learning).toBeGreaterThan(scientist.effects(electrical).quality);
  expect(scientist.effects(medicine).learning).toBeLessThan(scientist.effects(medicine).quality);
});

test("a second strong domain unlocks a distinct shared bonus without stacking three pairs", () => {
  const paired = expertise(new Set(), [], [...physics, "biology", "medicine"]);
  expect(paired.combo).toMatchObject({ name: "biomedical", bonus: "quality" });
  expect(paired.combo!.amount).toBeGreaterThan(0);
  for (const tag of [electrical, medicine]) {
    const { quality, speed } = paired.effects(tag);
    expect(quality - speed).toBeCloseTo(paired.combo!.amount);
  }
  expect(expertise(new Set(), [], [...physics, "mathematics", "statistics"]).combo).toMatchObject({
    name: "computational",
    bonus: "learning",
  });
});

test("mitigation and amplification affect only their intended sign and never exceed the caps", () => {
  const plain = expertise(new Set(), circuit, physics);
  const mitigated = expertise(new Set([N.Adaptability]), circuit, physics);
  const boosted = expertise(new Set([N.DeliberatePractice]), circuit, physics);
  expect(mitigated.effects(electrical)).toEqual(plain.effects(electrical));
  expect(mitigated.effects(medicine).learning).toBeCloseTo(plain.effects(medicine).learning / 2);
  expect(boosted.effects(medicine)).toEqual(plain.effects(medicine));
  expect(boosted.effects(electrical).speed).toBeCloseTo(plain.effects(electrical).speed * 1.2);
  const specialized = expertise(
    new Set([
      ...Object.values(N).filter((id) => tagOf({ tree: "skill", id }).family === "physics"),
      N.DeliberatePractice,
    ]),
    techs.filter((id) => tagOf({ tree: "engineering", id }).family === "physics"),
    theories.filter((id) => tagOf({ tree: "science", id }).family === "physics"),
  );
  for (const row of specialized.breakdown())
    for (const effect of Object.values(row.effects)) expect(Math.abs(effect)).toBeLessThan(0.3);
});
