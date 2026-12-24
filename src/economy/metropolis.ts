import { side, worldPosition } from "./world";
import type { Building, Cargo, DistrictSnapshot } from "./district";

export const boroughs = ["riverside", "foundry", "uptown", "heights"] as const;
export type Borough = (typeof boroughs)[number];
export const ordinances = ["industry", "commerce", "garden", "campus"] as const;
export type Ordinance = (typeof ordinances)[number];
export const wonders = ["transcontinental", "reserve", "observatory"] as const;
export type Wonder = (typeof wonders)[number];
export const wonderStages: Record<Wonder, { cash: number; cargo: Cargo }[]> = {
  transcontinental: [
    { cash: 1200, cargo: { Commodities: 40, Tools: 20, Engines: 8 } },
    { cash: 4500, cargo: { Commodities: 100, Tools: 60, Engines: 24 } },
  ],
  reserve: [
    { cash: 1500, cargo: { Medicine: 30, Tools: 25, Engines: 10 } },
    { cash: 5000, cargo: { Medicine: 80, Tools: 70, Engines: 30 } },
  ],
  observatory: [
    { cash: 1000, cargo: { Food: 40, Medicine: 30, Tools: 12 } },
    { cash: 3800, cargo: { Food: 80, Medicine: 60, Tools: 30, Engines: 15 } },
  ],
};
export type Expansion = Exclude<Borough, "riverside">;
export const plotsPerBorough = side * side;
export const boroughOf = (index: number) => {
  const { x, y } = worldPosition(index);
  return boroughs[Number(x >= side) + 2 * Number(y >= side)];
};
export const offsetOf = (borough: Borough) => boroughs.indexOf(borough) * plotsPerBorough;
export const concessions = {
  foundry: { deliveries: 4, price: 350 },
  uptown: { deliveries: 9, price: 1800 },
  heights: { deliveries: 22, price: 9000 },
};
export const newMetropolis = () => ({
  current: "riverside" as Borough,
  center: 276,
  bookmarks: [] as { i: number; name: string }[],
  open: ["riverside"] as Borough[],
  ordinances: { riverside: null, foundry: null, uptown: null, heights: null } as Record<Borough, Ordinance | null>,
  wonders: { transcontinental: 0, reserve: 0, observatory: 0 } as Record<Wonder, number>,
  production: { riverside: 0, foundry: 0, uptown: 0, heights: 0 },
  population: { riverside: 0, foundry: 0, uptown: 0, heights: 0 },
  levels: { foundry: 0, uptown: 0, heights: 0 },
  sites: { foundry: null, uptown: null, heights: null } as Record<Expansion, Cargo | null>,
  exported: 0,
  spoilage: 0,
});
type Milestone = {
  cash: number;
  cargo: Cargo;
  source: "production" | "population" | "deliveries" | "exports" | "awards" | "fairs" | "research";
  amount: number;
  local: Building;
};
export const landmarks: Record<Expansion, Milestone[]> = {
  foundry: [
    { cash: 1800, cargo: { Commodities: 120, Tools: 48 }, source: "production", amount: 220, local: "forge" },
    { cash: 5200, cargo: { Tools: 125, Engines: 40 }, source: "exports", amount: 350, local: "depot" },
    { cash: 11500, cargo: { Commodities: 280, Tools: 220, Engines: 100 }, source: "awards", amount: 3, local: "works" },
  ],
  uptown: [
    { cash: 2400, cargo: { Food: 160, Commodities: 150 }, source: "population", amount: 20, local: "park" },
    { cash: 6400, cargo: { Medicine: 120, Tools: 160 }, source: "research", amount: 3, local: "college" },
    { cash: 16500, cargo: { Food: 450, Medicine: 260, Engines: 70 }, source: "population", amount: 65, local: "homes" },
  ],
  heights: [
    { cash: 18500, cargo: { Engines: 180, Tools: 260 }, source: "deliveries", amount: 45, local: "office" },
    {
      cash: 32000,
      cargo: { Engines: 350, Medicine: 320, Commodities: 400 },
      source: "production",
      amount: 5200,
      local: "turbine",
    },
    {
      cash: 65000,
      cargo: { Engines: 640, Tools: 700, Food: 900, Medicine: 500 },
      source: "fairs",
      amount: 3,
      local: "depot",
    },
  ],
};
export const localPlots = (s: DistrictSnapshot, area: Borough) =>
  Object.entries(s.plots)
    .filter(([i]) => boroughOf(+i) === area)
    .map(([, p]) => p);
export const levelOf = (s: DistrictSnapshot, b: Borough) => (b === "riverside" ? s.stage : s.metro.levels[b]);
export const completedLandmarks = (s: DistrictSnapshot) => boroughs.filter((b) => levelOf(s, b) === 3).length;
export const canAnnex = (s: DistrictSnapshot, b: Expansion) =>
  s.deliveries >= concessions[b].deliveries &&
  (b !== "heights" || (s.stage === 3 && s.metro.levels.foundry === 3 && s.metro.levels.uptown === 3));
export const metropolisComplete = (s: DistrictSnapshot) => boroughs.every((b) => levelOf(s, b) === 3);
