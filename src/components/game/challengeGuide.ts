import { challenges } from "../../economy/campaign";
import { families } from "../../economy/circulation";
import { pledges } from "../../economy/council";
import { goods, stages, type Cargo, type DistrictSnapshot } from "../../economy/district";
import type { Inventory } from "../../economy/inventory";
import { t } from "../../i18n/game";
import { ProgressionNode, progressionGraph } from "../../progression/data";
import type { Game } from "../../routes/game/createGame";
import { formatMoney } from "./format";

const shortfall = (stock: Inventory, cargo: Cargo) =>
  goods.flatMap((good) => {
    const units = Math.ceil((cargo[good] ?? 0) - stock[good]);
    return units > 0 ? [t("home.need", { units, item: t(`resource.${good}`) })] : [];
  });

// Returning on the challenge deadline counts, returning on an order's expiry does not.
const serviceable =
  (trucks: DistrictSnapshot["trucks"], deadline: number) =>
  ({ town, due }: DistrictSnapshot["contracts"][number]) =>
    trucks[town] <= deadline && (!due || trucks[town] < due);

function freight(game: Game) {
  const { district, actor } = game;
  const { progression, inventory } = actor;
  const { contracts, trucks, cycle, campaign, plots, deliveries } = district.state();
  const deadline = challenges[campaign.mode]!.cycles;
  if (campaign.mode !== "freeport") {
    // Each town can send immediately on return, then once every three cycles.
    const returns = Object.values(trucks);
    const first = Math.min(...returns);
    if (first > deadline) return t("home.lateTruck", { first });
    const slots = returns.reduce(
      (sum, back) => sum + Math.max(0, 1 + Math.floor((deadline - Math.max(cycle, back)) / 3)),
      0,
    );
    const target = campaign.mode === "rush" ? challenges.rush.target : stages[challenges.winter.target - 1].deliveries;
    if (deliveries + slots < target) return t("home.lateFreight");
  }
  const license = ProgressionNode.Entrepreneur;
  if (!progression.isComplete(license)) {
    const done = progression.metrics().Handwork;
    const total = progressionGraph[license].milestones.Handwork!;
    if (done < total) return t("home.shifts", { done, total });
    const fee = progression.price(license).Money!;
    const gap = fee - inventory.resources().Money;
    return gap > 0 ? t("home.fee", { gap: formatMoney(gap) }) : t("home.license", { fee: formatMoney(fee) });
  }

  if (!contracts.length) return t("home.firstShop");
  // An untimed order can wait. Prefer a load we can send immediately, then
  // a truck that can return before its order is replaced.
  const sorted = [...contracts].sort((a, b) => (a.due || Infinity) - (b.due || Infinity));
  const ready = sorted.find(district.canDispatch);
  if (ready) return t("home.dispatch", { town: t(`city.town.${ready.town}`) });
  const eligible = sorted.filter(serviceable(trucks, deadline));
  const next = eligible.find((c) => trucks[c.town] <= cycle) ?? eligible[0];
  if (!next) return t(sorted.some((c) => c.due && c.due <= deadline) ? "home.waitOrder" : "home.lateFreight");
  const town = t(`city.town.${next.town}`);
  const stock = inventory.resources();
  const missing = shortfall(stock, next.cargo);
  if (missing.length) {
    if (cycle === deadline) return t("home.cargoNow", { town, missing: missing.join(", ") });
    const saveInputs =
      campaign.mode === "rush" &&
      ((next.cargo.Tools ?? 0) > stock.Tools || (next.cargo.Medicine ?? 0) > stock.Medicine) &&
      Object.entries(plots).some(
        ([i, p]) => p.kind === "works" && !p.paused && p.cap !== 20 && !district.logistics.line(+i),
      );
    return t(saveInputs ? "home.cap" : "home.cargo", { town, missing: missing.join(", ") });
  }
  if (trucks[next.town] > cycle) return t("home.truck", { town, cycle: trucks[next.town] });
  return t("home.freightFunds", { town });
}

function winter(game: Game) {
  const { stage, deliveries, cycle } = game.district.state();
  const next = stages[stage];
  if (deliveries < next.deliveries)
    return t("home.towerOrders", { deliveries, total: next.deliveries, step: freight(game) });
  const stock = game.actor.inventory.resources();
  const missing = shortfall(stock, next.cargo);
  const cash = next.cash - stock.Money;
  if (cash > 0) missing.push(formatMoney(cash));
  if (!missing.length) return t("home.towerReady", { price: formatMoney(next.cash) });
  if (cycle === challenges.winter.cycles) return t("home.towerNow", { missing: missing.join(", ") });
  const snow = cycle < challenges.winter.snow && stock.Medicine < (next.cargo.Medicine ?? 0);
  return t(snow ? "home.towerSnow" : "home.towerStock", { stage: stage + 1, missing: missing.join(", ") });
}

function freeport(game: Game, gap: number) {
  const { actor, district } = game;
  const { inventory } = actor;
  const amount = formatMoney(Math.max(0.01, gap));
  const { contracts, trucks, cycle } = district.state();
  const deadline = challenges.freeport.cycles;
  const ready = contracts.find(district.canDispatch);
  if (ready) return t("home.earnDelivery", { amount, town: t(`city.town.${ready.town}`) });
  const stock = inventory.resources();
  const eligible = contracts.filter(serviceable(trucks, deadline));
  for (const good of goods) {
    const reserved = eligible.reduce((sum, order) => sum + (order.cargo[good] ?? 0), 0);
    const spare = Math.floor(stock[good] - reserved);
    if (
      stock[good] < 1 ||
      (cycle < deadline && spare <= 0) ||
      !district.unlocked(good) ||
      district.quoteTrade(good, 1, "sale").price > inventory.circulation.balance("wholesale")
    )
      continue;
    const item = t(`resource.${good}`);
    if (cycle === deadline) return t("home.sellNow", { amount, item });
    return t("home.sell", { amount, spare, item });
  }
  if (cycle === deadline || (contracts.length && !eligible.length))
    return t(game.economy.office.canWork("papers") ? "home.earnNow" : "home.brokerage", { amount });
  if (contracts.length) return t("home.earn", { amount, step: freight(game) });
  const { Stock, Money } = actor.account.portfolio();
  if (Stock || Money) return t("home.brokerage", { amount });
  return t("home.earn", { amount, step: freight(game) });
}

function commons({ district, actor }: Game) {
  const { cycle, council: c } = district.state();
  const { council } = district;
  const { inventory } = actor;
  const goal = challenges.commons;
  if (c.wins >= goal.target) {
    const { relief, residents } = inventory.circulation.state();
    const market = cycle + 4 - (cycle % 4);
    if (market > goal.cycles) {
      const afterSharing = residents.reduce((sum, r) => sum + Math.min(100, r.prosperity + 4), 0);
      if (cycle < relief || afterSharing < goal.prosperity * residents.length) return t("home.lateRelief");
    }
    if (cycle < relief) return t(relief <= goal.cycles ? "home.pantry" : "home.market", { relief, market });
    const gap = Math.ceil(families.length - inventory.resources().Food);
    return gap > 0 ? t("home.collectFood", { gap }) : t("home.share");
  }
  // A term takes three hearings of three cycles each. A current hearing
  // already has a fixed close, and counting the vote takes no city time.
  const remaining = (goal.target - c.wins) * 3 - c.hearing;
  const earliest = c.due ? c.due + 3 * (remaining - 1) : cycle + 3 * remaining;
  if (earliest > goal.cycles) return t("home.latePoll", { earliest });
  if (!c.ticket) return t(council.canRestructure() ? "home.restructure" : "home.pledge");
  if (c.due) return t("home.hearing", { hearing: c.hearing + 1, cycle: c.due });
  if (c.hearing === 3) {
    const { votes } = council.forecast();
    if (votes > 50) return t("home.count", { votes });
    return t(inventory.circulation.state().influence >= 2 ? "home.lobby" : "home.poll", { votes });
  }

  const pledge = pledges[c.ticket];
  if (!council.promiseKept(c.code) && council.choices().some((law) => law === pledge)) {
    const { price } = council.preview(pledge, c.promised);
    if (price > c.favor) return t("home.favor", { price, favor: c.favor });
    return t("home.bill", { law: t(`council.bill.${pledge}`) });
  }
  if (c.wins && c.publicJobs < 3 && district.prosperity() < goal.prosperity) return t("home.jobs");
  if (c.hearing === 1 && c.code.tax < 2) {
    const { price, votes } = council.preview("tax", c.code.tax === 0 ? 1 : 2);
    if (price <= c.favor) return t("home.tax", { votes });
  }
  return t("home.meeting", { votes: council.preview("forum", 0).votes });
}

export function challengeGuide(game: Game) {
  const { district } = game;
  const { campaign, deliveries, stage, cycle, council } = district.state();
  const { mode, finish } = campaign;
  if (mode === "classic" || mode === "builder") return;
  const goal = challenges[mode];
  const left = goal.cycles - cycle;
  const outcome = finish ? "won" : left < 0 ? "lost" : null;
  const worth = mode === "freeport" ? district.netWorth() : 0;
  const average = mode === "commons" ? Math.floor(district.prosperity()) : 0;
  const progress = t(`home.progress.${mode}`, {
    target: goal.target,
    sent: deliveries,
    stage,
    wins: council.wins,
    average,
    goal: mode === "commons" ? challenges.commons.prosperity : formatMoney(goal.target),
    worth: formatMoney(worth),
  });
  const reached = {
    rush: deliveries >= goal.target,
    winter: stage >= goal.target,
    freeport: worth >= goal.target,
    commons: council.wins >= goal.target && average >= challenges.commons.prosperity,
  }[mode];
  const step = () => {
    if (outcome === "won") return t("home.continue");
    if (outcome === "lost") return t(reached ? "home.late" : "home.tryAgain");
    if (reached) return t(cycle ? "home.prizeFunds" : "home.firstCycle");
    if (mode === "rush") return freight(game);
    if (mode === "winter") return winter(game);
    if (mode === "freeport") return freeport(game, goal.target - worth);
    return commons(game);
  };
  const status = outcome ?? (left === 0 ? "final" : left === 1 ? "oneLeft" : "remaining");
  return {
    mode,
    cycle,
    deadline: goal.cycles,
    outcome,
    urgent: !outcome && left <= 5,
    progress,
    step: step(),
    status: t(`home.${status}`, { cycles: finish || left, deadline: goal.cycles, prize: formatMoney(goal.prize) }),
  };
}
