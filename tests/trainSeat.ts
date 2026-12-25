import { createRoot } from "solid-js";
import { progressionGraph, type ProgressionNode } from "../src/progression/data";
import { createProgression } from "../src/progression/interface";
import type { GameSnapshot } from "../src/routes/game/createGame";

// Seed only a seat's education. Wages, inventory and matching still run on
// the authoritative room clock through the same commands as the client.
export function trainSeat(player: GameSnapshot, ...courses: ProgressionNode[]) {
  createRoot((dispose) => {
    const progression = createProgression(progressionGraph);
    progression.restore(player.actor.progression);
    courses.forEach(progression.grant);
    player.actor.progression = progression.snapshot();
    dispose();
  });
}
