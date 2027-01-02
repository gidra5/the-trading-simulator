import { ProgressionNode as N, progressionGraph } from "../progression/data";
import { interpolate } from "../utils";
import { research, techs, theories, theory, type Subject, type Technology, type Theory } from "./knowledge";

// Subjects from different trees share a field. Each field also benefits from
// related work in its family, even if its own branch hasn't been opened yet.
const family = {
  dynamics: "physics",
  electrical: "physics",
  thermal: "physics",
  materials: "physics",
  automation: "physics",
  construction: "physics",
  ecology: "life",
  nutrition: "life",
  medicine: "life",
  health: "life",
  markets: "commerce",
  finance: "commerce",
  logistics: "commerce",
  management: "commerce",
  government: "commerce",
  mathematics: "methods",
  statistics: "methods",
  education: "methods",
  publishing: "methods",
} as const;
type Field = keyof typeof family;
type Family = (typeof family)[Field];
const families = [...new Set(Object.values(family))];
const fields = Object.keys(family) as Field[];

const field: Record<Subject["id"], Field> = {
  Handwork: "logistics",
  Freight: "logistics",
  Duty: "management",
  Library: "education",
  HandworkProficiency: "logistics",
  Hardworking: "logistics",
  Habits: "health",
  Story: "publishing",
  Negotiation: "management",
  Honors: "management",
  Crafting: "nutrition",
  Forestry: "ecology",
  Quarrying: "materials",
  Prospecting: "materials",
  CopperMining: "materials",
  Apothecary: "medicine",
  BatchCraft: "automation",
  Smithing: "materials",
  Machining: "dynamics",
  Stewardship: "ecology",
  PersonalDevelopment: "health",
  Reading: "education",
  Adaptability: "education",
  DeliberatePractice: "education",
  Hearth: "health",
  Housing: "construction",
  Tailoring: "materials",
  Renovation: "construction",
  Wholesale: "markets",
  Entrepreneur: "management",
  LocalHiring: "management",
  Housebuilding: "construction",
  Roads: "construction",
  Blueprints: "construction",
  Clinics: "medicine",
  Foundries: "materials",
  Factories: "automation",
  Warehousing: "logistics",
  Renovations: "construction",
  Rail: "logistics",
  Power: "electrical",
  CityPlanning: "construction",
  Campus: "education",
  Charters: "government",
  Wonders: "construction",
  Exports: "logistics",
  Fairs: "markets",
  Retail: "markets",
  Neighbors: "markets",
  Engineering: "dynamics",
  RecipePlanning: "mathematics",
  BatchPlanning: "automation",
  Laboratory: "medicine",
  Textiles: "materials",
  Metalwork: "materials",
  Printing: "publishing",
  Railshop: "dynamics",
  Tooling: "dynamics",
  Artisan: "materials",
  Editions: "publishing",
  Auctions: "markets",
  Science: "mathematics",
  ResearchPlan: "mathematics",
  Publishing: "publishing",
  Patents: "publishing",
  Trials: "statistics",
  Teaching: "education",
  Scholarships: "education",
  Management: "management",
  Hiring: "management",
  Benefits: "health",
  Projects: "management",
  Staffing: "management",
  Automation: "automation",
  Apprentices: "education",
  Investment: "finance",
  Credit: "finance",
  Equity: "finance",
  Venture: "finance",
  Listing: "finance",
  Directors: "management",
  Options: "finance",
  Futures: "finance",
  Prediction: "statistics",
  Trading: "markets",
  Journaling: "statistics",
  LimitOrders: "markets",
  PriceAlerts: "statistics",
  TradingAdvanced: "markets",
  TradingLeverage: "finance",
  LiquidationJournaling: "statistics",
  RecurringOrders: "markets",
  Barter: "markets",
  TradeDesk: "markets",
  Government: "government",
  Outreach: "government",
  Legislation: "government",
  Ordinances: "government",
  Treasury: "finance",
  Services: "government",
  Labor: "management",
  Crisis: "government",

  coldStorage: "thermal",
  apprentices: "education",
  machining: "dynamics",
  library: "publishing",
  switchyard: "logistics",
  assembly: "dynamics",
  sanitation: "health",
  dividends: "finance",
  trucking: "logistics",
  automation: "automation",
  chemistry: "medicine",
  electrics: "electrical",
  textiles: "materials",
  metallurgy: "materials",
  glassworks: "thermal",
  precision: "dynamics",
  printing: "publishing",
  powerGrid: "electrical",
  agronomy: "ecology",
  dietary: "nutrition",
  antibiotics: "medicine",
  forestry: "ecology",
  containers: "logistics",
  zoning: "government",
  correspondence: "education",
  syndication: "publishing",
  robotics: "automation",

  mathematics: "mathematics",
  statistics: "statistics",
  economics: "markets",
  information: "publishing",
  physics: "dynamics",
  dynamics: "dynamics",
  electromagnetism: "electrical",
  thermodynamics: "thermal",
  biology: "health",
  ecology: "ecology",
  medicine: "medicine",
  materials: "materials",
};

export const tagOf = (subject: Subject) => ({ family: family[field[subject.id]], field: field[subject.id] });

function skillDepth(id: N): number {
  return 1 + Math.max(0, ...progressionGraph[id].requirements.map(skillDepth));
}
function techDepth(id: Technology): number {
  const prior = research[id].prior;
  return prior ? 1 + techDepth(prior) : 1;
}
function scienceDepth(id: Theory): number {
  const prior = theory[id].prior;
  return prior ? 1 + scienceDepth(prior) : 1;
}

// Compare both the furthest frontier and the share mastered. Normalize each
// family against its own tree so a large catalogue gives no inherent advantage.
function catalogue<T extends Subject["id"]>(ids: readonly T[], depth: (id: T) => number) {
  // Roots are common starting points shared by several branches.
  const nodes = ids.map((id) => ({ id, depth: depth(id) - 1 })).filter((node) => node.depth > 0);
  return families.map((name) => {
    const members = nodes.filter(({ id }) => family[field[id]] === name);
    return { name, members, height: Math.max(...members.map((n) => n.depth)) };
  });
}
const skills = catalogue(
  Object.values(N).filter((n) => n !== N.Adaptability && n !== N.DeliberatePractice),
  skillDepth,
);
const engineering = catalogue(techs, techDepth);
const science = catalogue(theories, scienceDepth);

function shape<T extends Subject["id"]>(
  tree: ReturnType<typeof catalogue<T>>,
  known: ReadonlySet<T>,
  maturity: number,
) {
  const depthByField = new Map<Field, number>();
  const levels = tree.map(({ members, height }) => {
    const earned = members.filter(({ id }) => known.has(id));
    const depth = Math.max(0, ...earned.map((n) => n.depth));
    // The deepest field gets the full benefit. Nearby fields receive at
    // least 65%, rising with their own progress toward the same frontier.
    for (const node of earned) {
      const tag = field[node.id];
      depthByField.set(tag, Math.max(depthByField.get(tag) ?? 0, node.depth / depth));
    }
    return (depth / height + earned.length / members.length) / 2;
  });
  const min = Math.min(...levels);
  const max = Math.max(...levels);
  const mean = levels.reduce((a, b) => a + b) / levels.length;
  // A gap of at least 20 percentage points must distinguish one or two
  // leading families. Three equally strong families count as broad study.
  const third = [...levels].sort((a, b) => b - a)[2];
  const intensity = maturity * interpolate(max - third, 0.2, 1);
  const scores = new Map(
    tree.map(({ name }, i) => {
      const difference = levels[i] - mean;
      const range = difference > 0 ? max - mean : mean - min;
      return [name, intensity ? (intensity * difference) / range : 0];
    }),
  );
  return {
    lead: intensity ? tree[levels.indexOf(max)].name : null,
    score: (name: Family) => scores.get(name)!,
    focus(tag: Field) {
      const score = scores.get(family[tag])!;
      return score > 0 ? score * (0.65 + 0.35 * (depthByField.get(tag) ?? 0)) : score;
    },
  };
}

const combinations = [
  { a: "physics", b: "life", name: "biomedical", bonus: "quality" },
  { a: "physics", b: "commerce", name: "industrial", bonus: "speed" },
  { a: "physics", b: "methods", name: "computational", bonus: "learning" },
  { a: "life", b: "commerce", name: "agricultural", bonus: "stamina" },
  { a: "life", b: "methods", name: "biostatistics", bonus: "speed" },
  { a: "commerce", b: "methods", name: "econometrics", bonus: "quality" },
] as const;

export function expertise(completed: ReadonlySet<N>, tech: readonly Technology[], known: readonly Theory[]) {
  // Early foundations and the two modifier skills don't commit a player.
  const count = completed.size - Number(completed.has(N.Adaptability)) - Number(completed.has(N.DeliberatePractice));
  const skill = shape(skills, completed, interpolate(count, 7, 14));
  const applied = shape(engineering, new Set(tech), interpolate(tech.length, 1, 3));
  const scientific = shape(science, new Set(known), interpolate(known.length, 1, 3));
  const strength = (name: Family) => Math.max(0, skill.score(name), applied.score(name), scientific.score(name));
  const [first, second, third] = [...families].sort((a, b) => strength(b) - strength(a));
  // A pair pays out only to the extent that both stand out from the rest.
  const overlap = strength(second) - strength(third);
  const pair = combinations.find(({ a, b }) => (a === first && b === second) || (a === second && b === first));
  const combo = pair && overlap > 0 ? { ...pair, amount: 0.02 * overlap } : null;
  const focus = (tag: Field) => skill.focus(tag) + applied.focus(tag) + scientific.focus(tag);
  const [top, next] = fields.filter((tag) => family[tag] === first).sort((a, b) => focus(b) - focus(a));
  const bonus = completed.has(N.DeliberatePractice) ? 1.2 : 1;
  const penalty = completed.has(N.Adaptability) ? 0.25 : 0.5;
  function modifiers(tag: Field) {
    const s = skill.focus(tag);
    const e = applied.focus(tag);
    const r = scientific.focus(tag);
    const pairBonus = combo && (family[tag] === combo.a || family[tag] === combo.b) ? combo : null;
    const adjust = (key: "learning" | "stamina" | "speed" | "quality", base: number) => {
      const value = base + (pairBonus?.bonus === key ? pairBonus.amount : 0);
      return value * (value > 0 ? bonus : penalty);
    };
    return {
      learning: adjust("learning", 0.05 * s + 0.05 * e + 0.12 * r),
      stamina: adjust("stamina", 0.12 * s + 0.04 * e + 0.03 * r),
      quality: adjust("quality", 0.02 * s + 0.1 * e + 0.03 * r),
      speed: adjust("speed", 0.06 * s + 0.09 * e + 0.03 * r),
    };
  }
  return {
    lead: strength(first) ? first : null,
    specialty: focus(top) > focus(next) ? top : null,
    leads: { skill: skill.lead, engineering: applied.lead, science: scientific.lead },
    combo,
    effects: (subject: Subject) => modifiers(field[subject.id]),
    breakdown: () => fields.map((tag) => ({ tag, family: family[tag], effects: modifiers(tag) })),
  };
}
