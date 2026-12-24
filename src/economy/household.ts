import { batch } from "solid-js";
import type { createActor } from "./actor";
import type { createDistrict } from "./district";
import { Resource } from "./inventory";
import { Need } from "./needs";
import { careerPaths } from "../progression/data";

export const houses = ["room", "flat", "cottage", "townhouse"] as const;
export const clothes = ["coat", "vest", "boots"] as const;
export const improvements = ["well", "garden", "study", "solar", "workbench"] as const;
type House = (typeof houses)[number];
type Outfit = (typeof clothes)[number];
type Improvement = (typeof improvements)[number];
const costs: Record<House, [Resource, number][]> = {
  room: [[Resource.Money, 7]],
  flat: [[Resource.Money, 36]],
  cottage: [
    [Resource.Commodities, 10],
    [Resource.Tools, 2],
  ],
  townhouse: [
    [Resource.Commodities, 16],
    [Resource.Tools, 4],
    [Resource.Engines, 1],
    [Resource.Money, 60],
  ],
};
const tanks = { room: 8, flat: 16, cottage: 24, townhouse: 32 };
export const projectGoal = 24;
export const newHousehold = () => ({
  house: null as House | null,
  outfit: "coat" as Outfit,
  water: 0,
  wear: 0,
  shifts: 0,
  enabled: false,
  improvement: null as Improvement | null,
});
type Household = ReturnType<typeof newHousehold>;
const count = (n: number) => Number.isSafeInteger(n) && n >= 0;
export const validHousehold = (h: Household) =>
  (h.house === null
    ? !h.enabled && h.water === 0 && h.wear === 0 && h.shifts === 0
    : houses.includes(h.house) && h.water <= tanks[h.house]) &&
  clothes.includes(h.outfit) &&
  count(h.shifts) &&
  count(h.water) &&
  count(h.wear) &&
  h.wear <= 32 &&
  (h.improvement === null || (improvements.includes(h.improvement) && h.shifts >= projectGoal));

export const equipped = (h: Household) => (h.house && h.enabled && h.wear && h.water ? h.outfit : null);

// The clock never drains the household. Supplies cover paid shifts, including
// shifts on automatic duty. Running out only suspends the optional bonuses.
export function createHousehold(actor: ReturnType<typeof createActor>, district: ReturnType<typeof createDistrict>) {
  const read = () => district.state().work.household;
  const write = (changes: Partial<Household>) => {
    const work = district.state().work;
    district.setWork({ ...work, household: { ...work.household, ...changes } });
  };
  const visible = () =>
    !district.settling() &&
    actor.progression.metrics().Handwork >= 30 &&
    careerPaths.some(actor.progression.isComplete);
  const { resources, removeResource, addResource } = actor.inventory;
  const fullWear = () => (district.learned("textiles") ? 32 : 16);
  const capacity = () => tanks[read().house ?? "room"];
  const active = () => equipped(read());
  const remaining = () => {
    const h = read();
    return Math.min(h.wear, h.improvement === "well" ? Math.max(0, 2 * h.water - Number(h.shifts % 2 === 1)) : h.water);
  };
  const canMove = (house: House) => {
    const current = read().house;
    if (!visible() || (current && houses.indexOf(house) <= houses.indexOf(current))) return false;
    return costs[house].every(([good, amount]) => resources()[good] >= amount);
  };
  const move = (house: House) =>
    batch(() => {
      if (!canMove(house)) return;
      for (const [good, amount] of costs[house]) removeResource(good, amount);
      write({ house, water: tanks[house], wear: fullWear(), enabled: true });
    });
  const enable = (enabled: boolean) => {
    if (read().house) write({ enabled });
  };
  const delivery = () => (district.learned("sanitation") ? capacity() : 8);
  const refill = (fuel: boolean) =>
    batch(() => {
      const input = fuel ? Resource.Commodities : Resource.Money;
      if (!read().house || read().water >= capacity() || resources()[input] < 1) return;
      removeResource(input, 1);
      write({ water: Math.min(capacity(), read().water + (fuel ? capacity() : delivery())) });
    });
  const drink = () =>
    batch(() => {
      if (!read().water || (actor.needs.needs().Stress >= 100 && actor.needs.needs().Health >= 100)) return;
      write({ water: read().water - 1 });
      actor.needs.fulfillNeed(Need.Stress, 6);
      actor.needs.fulfillNeed(Need.Health, 2);
    });
  const tailor = (outfit: Outfit) =>
    batch(() => {
      const repair = read().outfit === outfit;
      const cost = repair ? 2 : 4;
      if (!read().house || resources().Money < cost || (repair && read().wear >= fullWear())) return;
      removeResource(Resource.Money, cost);
      write({ outfit, wear: fullWear() });
    });
  const improve = (improvement: Improvement) => {
    if (read().shifts >= projectGoal && !read().improvement) write({ improvement });
  };
  const afterShift = () => {
    const outfit = active();
    if (!outfit) return;
    const h = read();
    const shifts = h.shifts + 1;
    const water = h.water - Number(h.improvement !== "well" || shifts % 2 === 0);
    if (h.house !== "room") actor.needs.fulfillNeed(Need.Stress, 1);
    if (h.house === "cottage" || h.house === "townhouse") actor.needs.fulfillNeed(Need.Sleep, 1);
    if (h.house === "townhouse") {
      actor.needs.fulfillNeed(Need.Health, 1);
      district.study(1);
    }
    if (h.improvement === "study" && shifts % 4 === 0) district.study(3);
    if (h.improvement === "solar") {
      actor.needs.fulfillNeed(Need.Food, 1);
      actor.needs.fulfillNeed(Need.Sleep, 1);
      actor.needs.fulfillNeed(Need.Stress, 1);
    }
    if (outfit === "boots") actor.needs.fulfillNeed(Need.Health, 2);
    if (h.improvement === "garden" && shifts % 4 === 0) {
      const amount = Math.max(0, Math.min(1, district.capacity() - resources().Food));
      if (amount && actor.inventory.circulation.harvest(Resource.Food, amount, "garden")) {
        actor.inventory.circulation.note("garden", "wallet", Resource.Food, amount);
        addResource(Resource.Food, amount);
      }
    }
    write({ shifts, water, wear: h.wear - 1 });
  };
  return {
    read,
    visible,
    active,
    remaining,
    capacity,
    fullWear,
    delivery,
    canMove,
    move,
    enable,
    refill,
    drink,
    tailor,
    improve,
    afterShift,
  };
}
