import { ProgressionNode as N } from "../progression/data";
import type { items, trades } from "./fabrication";
import type { Borough } from "./metropolis";
import { createRng } from "../rng";
export const branches = ["coldStorage", "apprentices", "machining"] as const;
export const techs = [
  ...branches,
  "library",
  "switchyard",
  "assembly",
  "sanitation",
  "dividends",
  "trucking",
  "automation",
  "chemistry",
  "electrics",
  "textiles",
  "metallurgy",
  "glassworks",
  "precision",
  "printing",
  "powerGrid",
  "agronomy",
  "dietary",
  "antibiotics",
  "forestry",
  "containers",
  "zoning",
  "correspondence",
  "syndication",
  "robotics",
] as const;
export type Technology = (typeof techs)[number];
type Trial = {
  kit: [item: (typeof items)[number], units: number][];
  trades: (typeof trades)[number][];
};
export const trials: Record<(typeof branches)[number], Trial> = {
  coldStorage: {
    kit: [
      ["solvent", 1],
      ["glass", 1],
    ],
    trades: ["bakery", "laboratory"],
  },
  apprentices: {
    kit: [
      ["paper", 2],
      ["ink", 1],
    ],
    trades: ["mill", "printingHouse"],
  },
  machining: {
    kit: [
      ["gear", 1],
      ["coil", 1],
    ],
    trades: ["foundry", "railshop"],
  },
};
export const research: Record<Technology, { points: number; prior: Technology | null }> = {
  coldStorage: { points: 28, prior: null },
  apprentices: { points: 36, prior: null },
  machining: { points: 48, prior: null },
  library: { points: 80, prior: "apprentices" },
  switchyard: { points: 140, prior: "machining" },
  assembly: { points: 240, prior: "switchyard" },
  sanitation: { points: 110, prior: "coldStorage" },
  dividends: { points: 180, prior: "library" },
  trucking: { points: 100, prior: "machining" },
  automation: { points: 320, prior: "assembly" },
  chemistry: { points: 120, prior: "coldStorage" },
  electrics: { points: 160, prior: "machining" },
  textiles: { points: 72, prior: "apprentices" },
  metallurgy: { points: 132, prior: "machining" },
  glassworks: { points: 165, prior: "chemistry" },
  precision: { points: 180, prior: "metallurgy" },
  printing: { points: 150, prior: "library" },
  powerGrid: { points: 200, prior: "electrics" },
  agronomy: { points: 84, prior: "coldStorage" },
  dietary: { points: 150, prior: "agronomy" },
  antibiotics: { points: 160, prior: "chemistry" },
  forestry: { points: 105, prior: "apprentices" },
  containers: { points: 192, prior: "trucking" },
  zoning: { points: 167, prior: "sanitation" },
  correspondence: { points: 140, prior: "library" },
  syndication: { points: 210, prior: "printing" },
  robotics: { points: 480, prior: "automation" },
};
export const theories = [
  "mathematics",
  "statistics",
  "economics",
  "information",
  "physics",
  "dynamics",
  "electromagnetism",
  "thermodynamics",
  "biology",
  "ecology",
  "medicine",
  "materials",
] as const;
export type Theory = (typeof theories)[number];

// Applied examples anchor advanced papers. The introductory subjects have
// no lab requirement, so a researcher and a maker can start independently.
export const theory: Record<Theory, { points: number; prior: Theory | null; tech: Technology | null }> = {
  mathematics: { points: 24, prior: null, tech: null },
  statistics: { points: 56, prior: "mathematics", tech: null },
  economics: { points: 90, prior: "statistics", tech: "apprentices" },
  information: { points: 110, prior: "mathematics", tech: "library" },
  physics: { points: 32, prior: null, tech: null },
  dynamics: { points: 80, prior: "physics", tech: "machining" },
  electromagnetism: { points: 110, prior: "physics", tech: "electrics" },
  thermodynamics: { points: 72, prior: "physics", tech: "coldStorage" },
  biology: { points: 28, prior: null, tech: null },
  ecology: { points: 68, prior: "biology", tech: "agronomy" },
  medicine: { points: 104, prior: "biology", tech: "sanitation" },
  materials: { points: 96, prior: "physics", tech: "metallurgy" },
};

export const foundations: Partial<Record<Technology, Theory>> = {
  assembly: "dynamics",
  automation: "mathematics",
  robotics: "electromagnetism",
  powerGrid: "electromagnetism",
  precision: "materials",
  glassworks: "thermodynamics",
  containers: "dynamics",
  electrics: "physics",
  chemistry: "biology",
  dividends: "economics",
  correspondence: "information",
  syndication: "information",
  zoning: "statistics",
  forestry: "ecology",
  dietary: "ecology",
  antibiotics: "medicine",
};

export type Subject =
  | { tree: "skill"; id: N }
  | { tree: "engineering"; id: Technology }
  | { tree: "science"; id: Theory };

export const skillStudies: Partial<Record<N, Subject>> = {
  [N.Railshop]: { tree: "engineering", id: "machining" },
  [N.Tooling]: { tree: "engineering", id: "metallurgy" },
  [N.Prediction]: { tree: "science", id: "statistics" },
  [N.Adaptability]: { tree: "science", id: "mathematics" },
  [N.DeliberatePractice]: { tree: "engineering", id: "apprentices" },
};

// Manuals cover jobs the reader can actually perform at a workbench or
// study desk. They cannot confer citizenship, permits or a starting trade.
const manualSkills = [
  N.Forestry,
  N.Quarrying,
  N.Prospecting,
  N.CopperMining,
  N.Apothecary,
  N.Smithing,
  N.Machining,
  N.Engineering,
  N.Laboratory,
  N.Textiles,
  N.Metalwork,
  N.Printing,
  N.Railshop,
  N.Science,
];
export const materialSkill = (id: N) => manualSkills.includes(id);
export const subjects: Subject[] = [
  ...manualSkills.map((id) => ({ tree: "skill" as const, id })),
  ...techs.map((id) => ({ tree: "engineering" as const, id })),
  ...theories.map((id) => ({ tree: "science" as const, id })),
];
export const teachingSubjects: Subject[] = [
  ...subjects,
  ...Object.values(N)
    .filter((id) => !materialSkill(id) && id !== N.Handwork && id !== N.Crafting)
    .map((id) => ({ tree: "skill" as const, id })),
];
export function validTeachingSubject(x: unknown): x is Subject {
  if (!x || typeof x !== "object" || !Object.hasOwn(x, "tree") || !Object.hasOwn(x, "id")) return false;
  const { tree, id } = x as Subject;
  return teachingSubjects.some((s) => s.tree === tree && s.id === id);
}
export function validSubject(x: unknown): x is Subject {
  return validTeachingSubject(x) && (x.tree !== "skill" || materialSkill(x.id));
}

const emptyMaterials = () => ({ skill: [] as N[], engineering: [] as Technology[], science: [] as Theory[] });
export type Materials = ReturnType<typeof emptyMaterials>;
export const hasSubject = (collection: Materials, { tree, id }: Subject) =>
  collection[tree].some((held) => held === id);
export const addSubject = (collection: Materials, { tree, id }: Subject): Materials => ({
  ...collection,
  [tree]: [...collection[tree], id],
});

export const referencePrice = (s: Subject) =>
  s.tree === "skill" ? 120 : s.tree === "engineering" ? research[s.id].points : theory[s.id].points;

export const fieldGuides = {
  riverside: { offer: "agronomy", take: "antibiotics" },
  foundry: { offer: "forestry", take: "precision" },
  uptown: { offer: "sanitation", take: "correspondence" },
  heights: { offer: "assembly", take: "powerGrid" },
} as const satisfies Record<Borough, { offer: Technology; take: Technology }>;
export const bookCost = 40;

// Build only the engineering path. The plan pauses for any missing outside inputs.
export function program(tech: Technology, known: Technology[]) {
  const subjects: Technology[] = [];
  let next: Technology | null = tech;
  while (next && !known.includes(next)) {
    subjects.unshift(next);
    next = research[next].prior;
  }
  return subjects;
}
export const opportunities = [
  "patent",
  "union",
  "press",
  "survey",
  "harvest",
  "nightSchool",
  "freight",
  "endowment",
] as const;
export type Perk = (typeof opportunities)[number];
export const thresholds = [250, 2000, 12500, 60000];
export const newAcademy = () => ({
  points: 0,
  engineering: 0,
  theories: [] as Theory[],
  manuals: [] as N[],
  papers: [] as Theory[],
  references: emptyMaterials(),
  lessons: emptyMaterials(),
  deskUntil: 0,
  plan: [] as Technology[],
  tech: [] as Technology[],
  books: [] as Technology[],
  perks: [] as Perk[],
  tutorUntil: 0,
  licenses: {} as Partial<Record<Borough, Technology>>,
  trialUntil: 0,
});
export const hasTechnology = (a: ReturnType<typeof newAcademy>, tech: Technology) =>
  a.tech.includes(tech) || a.references.engineering.includes(tech);

export const drawPerks = (seed: number, chosen: Perk[]) => {
  const available = opportunities.filter((p) => !chosen.includes(p));
  const random = createRng(seed + 397 * chosen.length);
  const draw = () => available.splice(Math.floor(random.sample() * available.length), 1)[0];
  return [draw(), draw(), draw()];
};
