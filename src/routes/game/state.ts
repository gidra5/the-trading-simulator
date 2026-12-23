import { wireOnline } from "../../partners/online";
import { createRoot } from "solid-js";
import { createGame } from "./createGame";
export type { GameSnapshot } from "./createGame";

export const game = createRoot(() => createGame());
wireOnline(game);
export const {
  actor,
  district,
  market,
  resetProgress,
  restore,
  saveSnapshot,
  settings,
  simulation,
  snapshot,
  time,
  economy,
} = game;
