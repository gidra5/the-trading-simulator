import type { DistrictSnapshot } from "./district";
import { createRng } from "../rng";
import { adjoining } from "./terrain";

const seasons = ["spring", "summer", "fall", "winter"] as const;
const skies = {
  spring: ["clear", "showers", "wind", "showers"],
  summer: ["heat", "showers", "heat", "clear"],
  fall: ["wind", "clear", "wind", "showers"],
  winter: ["snow", "clear", "snow", "wind"],
} as const;
const period = 12;
export const seasonAt = (cycle: number) => seasons[Math.floor(cycle / (period * 4)) % seasons.length];

// A shared forecast means every borough sees the same storm. Draw once per
// season from its own stream so checking the forecast never moves the market.
const front = (seed: number, index: number) => {
  const block = Math.floor(index / 4);
  const season = seasonAt(index * period);
  const offset = block === 0 ? 0 : Math.floor(createRng(seed + block * 7919).sample() * 4);
  return { season, sky: skies[season][(index + offset) % 4] };
};

export function forecast(seed: number, cycle: number) {
  const index = Math.floor(cycle / period);
  return { ...front(seed, index), next: front(seed, index + 1).sky, remaining: period - (cycle % period) };
}

export function weatherOutput(city: Pick<DistrictSnapshot, "cycle" | "plots" | "academy">, seed: number, i: number) {
  const plot = city.plots[i];
  if (!plot || plot.paused) return 0;
  const sky = front(seed, Math.floor(city.cycle / period)).sky;
  if (sky === "clear") return 0;
  if (sky === "showers") return Number(plot.kind === "farm");
  if (sky === "snow") return Number(plot.kind === "clinic");
  const near = (kind: "park" | "turbine" | "vault") =>
    adjoining(i).some((j) => city.plots[j]?.kind === kind && !city.plots[j]!.paused);
  if (sky === "heat")
    return Number(plot.kind === "farm" && (city.academy.tech.includes("coldStorage") || near("park") || near("vault")));
  return Number(["farm", "mill", "forge", "works", "clinic"].includes(plot.kind) && near("turbine"));
}
