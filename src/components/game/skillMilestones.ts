import { t } from "../../i18n/game";
import { lunchOrderSize, ProgressionMetric as M, ProgressionNode as N, seedKitPrice } from "../../progression/data";
import { actor, economy } from "../../routes/game/state";

const { progression } = actor;

// Both starting trades have a direct food sale. Use the player's first trade
// for that shortcut, even before the Goods tab opens.
const destinations: Record<M, N | null> = {
  Handwork: N.Handwork,
  FreightShifts: N.Handwork,
  Letters: N.Handwork,
  LibraryShifts: N.Handwork,
  SeedKits: N.Handwork,
  LunchOrders: N.Crafting,
  Crafts: N.Crafting,
  Timber: N.Crafting,
  Stone: N.Crafting,
  Iron: N.Crafting,
  Copper: N.Crafting,
  Tools: N.Smithing,
  Medicine: N.Apothecary,
  Meals: N.PersonalDevelopment,
  Walks: N.PersonalDevelopment,
  Readings: N.PersonalDevelopment,
  FoodSales: null,
  Sales: N.Wholesale,
  Turnover: N.Wholesale,
  Builds: N.Entrepreneur,
  Construction: N.Entrepreneur,
  Shipments: N.Entrepreneur,
  Studies: N.Science,
  Books: N.Science,
  Batches: N.Engineering,
  Assignments: N.Management,
  Banking: N.Investment,
  StockDeals: N.Investment,
  Council: N.Government,
  Trades: N.Trading,
  LeveragedTime: N.Trading,
};

export function milestones(node: N) {
  const { milestones } = progression.graph[node];
  return (Object.keys(milestones) as M[]).map((metric) => {
    const target = () => progression.target(node, metric);
    const kit = metric === M.SeedKits;
    const lunch = metric === M.LunchOrders;
    const exposure = metric === M.LeveragedTime;
    const scale = exposure ? 1000 : 1;
    const total = () => (kit ? seedKitPrice : lunch ? lunchOrderSize : target() / scale);
    const met = () => progression.metrics()[metric] >= target();
    // The second trade requires an explicit payment. Show the resources on
    // hand until the player pays, then retain the completed amount.
    const value = () => {
      if (met()) return total();
      const resources = actor.inventory.resources;
      const current = kit ? resources().Money : lunch ? resources().Food : progression.metrics()[metric] / scale;
      return Math.min(total(), Math.floor(current));
    };
    const count = () => {
      if (exposure) return t("planner.exposure", { value: value(), total: total() });
      if (kit || metric === M.Turnover || metric === M.Construction)
        return t("planner.dollars", { value: value(), total: total() });
      return value() + "/" + total();
    };
    const payment = kit || lunch;
    const destination = () =>
      payment && economy.canApprentice() ? null : (destinations[metric] ?? progression.origin());
    return {
      metric,
      value,
      get total() {
        return total();
      },
      count,
      met,
      payment,
      destination,
      task: () => t(`planner.task.${metric}`),
    };
  });
}

export const nextMilestone = (node: N) => milestones(node).find((goal) => !goal.met());
