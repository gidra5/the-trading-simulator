import { createSignal } from "solid-js";
import { recipes, type Item, type Ingredients, type trades } from "../../economy/fabrication";
import { canProduce } from "../../progression/actions";
import { actor, district } from "../../routes/game/state";

const { fabrication } = district;
export const knownProduct = (item: Item) => canProduce(item, actor.progression.isComplete) && fabrication.known(item);

type Line = { item: Item; batches: number; initial: number };
export type Project = "order" | { item: Item; units: number } | Line[];
export const batchLimit = 10;
export const batchCount = (lines: Line[]) => lines.reduce((n, line) => n + line.batches, 0);

// Keep a stock target fixed as the player makes intermediate ingredients.
// The planner itself can then use surplus from one product in another.
export function addBatch(lines: Line[], item: Item): Line[] {
  return lines.some((line) => line.item === item)
    ? lines.map((line) => (line.item === item ? { ...line, batches: line.batches + 1 } : line))
    : [...lines, { item, batches: 1, initial: fabrication.lot(item).units }];
}

export function projectTargets(project: Project): Ingredients {
  if (project === "order") return fabrication.request();
  if (!Array.isArray(project)) return { [project.item]: project.units };
  return Object.fromEntries(
    project.map(({ item, batches, initial }) => [item, initial + batches * recipes[item].yield]),
  );
}

// A draft belongs to this play session. Visiting the garden or the market
// keeps it, but a different city or multiplayer seat starts with a clean desk.
export function createWorkshop() {
  const view = createSignal<"hand" | "bench">("hand");
  const station = createSignal<"materials" | (typeof trades)[number]>("bakery");
  const project = createSignal<Project | null>(null);
  const reset = () => {
    view[1]("hand");
    station[1]("bakery");
    project[1](null);
  };
  return { view, station, project, reset };
}
