import { batch } from "solid-js";
import { ProgressionMetric, ProgressionNode } from "../progression/data";
import type { createActor } from "./actor";
import type { createDistrict } from "./district";
import { Need } from "./needs";

export const routines = ["walk", "read"] as const;
type Routine = (typeof routines)[number];

export function createRoutines(actor: ReturnType<typeof createActor>, district: ReturnType<typeof createDistrict>) {
  const { needs, consumeNeed, fulfillNeed } = actor.needs;
  const available = (id: Routine) => {
    const { Food, Sleep, Stress } = needs();
    return (
      actor.progression.isComplete(id === "read" ? ProgressionNode.Reading : ProgressionNode.PersonalDevelopment) &&
      Sleep >= 4 &&
      (id === "read" ? Stress >= 8 : Food >= 8)
    );
  };
  const run = (id: Routine) =>
    batch(() => {
      if (!available(id)) return;
      actor.progression.addMetric(id === "read" ? ProgressionMetric.Readings : ProgressionMetric.Walks, 1);
      consumeNeed(Need.Sleep, 4);
      if (id === "read") {
        consumeNeed(Need.Stress, 8);
        district.study(8);
      } else {
        consumeNeed(Need.Food, 8);
        fulfillNeed(Need.Health, 15);
        fulfillNeed(Need.Stress, 15);
      }
    });
  return { available, run };
}
