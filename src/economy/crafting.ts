import { createSignal } from "solid-js";
import { type Resource, resourceValues } from "./inventory";

type ResourceQualities = Record<Resource, { mean: number; stddev: number }>;
export type CraftingSnapshot = {
  skills: ResourceQualities;
};

const createDefaultResourceQualities = () =>
  Object.fromEntries(resourceValues.map((g) => [g, { mean: 1, stddev: 0.1 }])) as ResourceQualities;

type CraftingOptions = {
  sampleQuality: (mean: number, standardDeviation: number) => number;
};

export const createCrafting = (options: CraftingOptions) => {
  const [skills, setSkills] = createSignal<ResourceQualities>(createDefaultResourceQualities());

  const craftResource = (resource: Resource): number => {
    const skill = skills()[resource];
    return options.sampleQuality(skill.mean, skill.stddev);
  };

  const snapshot = (): CraftingSnapshot => ({
    skills: skills(),
  });

  const restore = (snapshot: CraftingSnapshot): void => {
    setSkills(snapshot.skills);
  };

  return {
    craftResource,
    skills,
    restore,
    snapshot,
  };
};
