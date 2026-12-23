import { projects, roles } from "../../economy/company";
import { cycleMs, buildings, charters, goods, stages } from "../../economy/district";
import { priceScaleKinds, quotePriceKinds } from "../../market";
import { encodings } from "../../storage/interface";
import { progressionGraph } from "../../progression/data";
import type { Store } from "../../storage/interface";
import type { GameSnapshot } from "./state";

// A save is a data file from outside the game. Check its structure before touching
// the live simulation, including values used to drive loops and index recipes.
const format = "capital-city/1";
export type SaveFile = GameSnapshot & { format: typeof format };

const matchesShape = (value: unknown, example: unknown): boolean => {
  if (example === null) return value !== undefined;
  if (typeof example === "number") return Number.isFinite(value);
  if (Array.isArray(example)) return Array.isArray(value);
  if (typeof example !== "object") return typeof example === typeof value;
  return (
    !!value &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.entries(example).every(([key, child]) => matchesShape((value as Record<string, unknown>)[key], child))
  );
};

export const validSave = (data: SaveFile, shape: GameSnapshot): boolean => {
  if (data?.format !== format || !matchesShape(data, shape)) return false;
  const { actor, district, settings, time } = data;
  if (
    !encodings.includes(settings.autosaveEncoding) ||
    !priceScaleKinds.includes(settings.priceScale) ||
    !quotePriceKinds.includes(settings.quotePriceKind) ||
    settings.simulationSpeed <= 0 ||
    settings.simulationSpeed > 8 ||
    settings.orderBookFanout < 2 ||
    settings.orderBookLevels < 1 ||
    settings.orderBookLevels > 12 ||
    settings.deltaSnapshotInterval < 1 ||
    settings.candleInterval < 1 ||
    settings.histogramFanout < 2 ||
    settings.autosaveIntervalMinutes <= 0 ||
    settings.seed < 0 ||
    !Number.isInteger(settings.seed) ||
    time.time < 0 ||
    time.time > Number.MAX_SAFE_INTEGER ||
    !Number.isInteger(district.cycle) ||
    !Number.isInteger(district.stage) ||
    district.cycle < 0 ||
    Math.abs(district.cycle - Math.floor(time.time / cycleMs)) > 1 ||
    district.stage < 0 ||
    district.stage > stages.length
  )
    return false;

  const knownNode = (node: string) => Object.hasOwn(progressionGraph, node);
  return (
    data.market.orderBook.checkpoint.kind === "snapshot" &&
    data.market.orderBook.history.every((delta) => delta?.kind === "delta" && Array.isArray(delta.changes)) &&
    actor.progression.frontier.every(knownNode) &&
    actor.progression.scheduler.nodes.every(knownNode) &&
    district.company.staff.every((role) => roles.includes(role)) &&
    (district.company.project === null || projects.includes(district.company.project)) &&
    district.plots.length === shape.district.plots.length &&
    district.plots.every((p) => p === null || (buildings.includes(p?.kind) && p.level >= 1 && p.level <= 3)) &&
    (district.charter === null || charters.includes(district.charter)) &&
    district.contracts.every(
      (c) =>
        c?.cargo &&
        Object.hasOwn(district.relationships, c.town) &&
        Object.keys(c.cargo).every((g) => goods.some((good) => good === g)),
    )
  );
};

export const versionedStore = (store: Store<SaveFile>): Store<GameSnapshot> => ({
  save: (data) => store.save({ ...data, format }),
  load: store.load,
});
