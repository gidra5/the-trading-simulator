import { batch } from "solid-js";
import { createDisclosures, validBulletin, type Bulletin } from "./disclosures";
import { boroughs, type Borough } from "./metropolis";
import { neighborsByBorough } from "./neighbors";
import type { DistrictSnapshot } from "./district";

export const policies = ["standard", "housing", "freight"] as const;
type Policy = (typeof policies)[number];
export type FinanceEntry = "loan" | "repayment" | "bond" | "maturity" | "dividend" | "equity" | "listing" | "tax";
const emptyHoldings = () => ({ riverside: 0, foundry: 0, uptown: 0, heights: 0 });
type Venture = {
  borough: Borough;
  due: number;
  stake: number;
  target: number;
  baseline: number;
  sold: number | null;
};
export const optionCycles = 2;
export const optionKinds = ["call", "put"] as const;
type OptionKind = (typeof optionKinds)[number];
type Option = {
  borough: Borough;
  kind: OptionKind;
  strike: number;
  premium: number;
  due: number;
  close: number | null;
};
export const futures = { sides: ["long", "short"], margin: 10, cycles: 12 } as const;
type Future = {
  borough: Borough;
  side: (typeof futures.sides)[number];
  entry: number;
  due: number;
  close: number | null;
};
export const principals = [0.5, 5, 25, 50] as const;
export const investmentTarget = 100;
type Principal = (typeof principals)[number];
export const newFinance = () => ({
  debt: 0,
  bulletin: null as Bulletin | null,
  bondDue: 0,
  bondPayout: 0,
  savingsDue: 0,
  savings: 0,
  renewSavings: false,
  listed: false,
  shareholderPayments: 0,
  taxes: 0,
  income: 0,
  shareCost: emptyHoldings(),
  venture: null as Venture | null,
  option: null as Option | null,
  future: null as Future | null,
  policy: "standard" as Policy,
  nextBallot: 0,
  holdings: emptyHoldings(),
  sales: emptyHoldings(),
});
type Balance = ReturnType<typeof newFinance>;
const count = (n: number) => Number.isSafeInteger(n) && n >= 0;
const validPrice = (price: number) => count(price) && price >= 100 && price <= 540;
export const validInvestment = ({
  bulletin,
  savings,
  savingsDue,
  renewSavings,
  venture,
  option,
  future,
  bondDue,
  bondPayout,
  holdings,
  shareCost,
}: Balance) =>
  validBulletin(bulletin) &&
  (bondDue ? [560, 580, 600].includes(bondPayout) : bondPayout === 0) &&
  boroughs.every((b) => (holdings[b] ? shareCost[b] > 0 && shareCost[b] <= holdings[b] * 543 : shareCost[b] === 0)) &&
  typeof renewSavings === "boolean" &&
  (!renewSavings || savings > 0) &&
  count(savings * 2) &&
  savings <= 50 &&
  count(savingsDue) &&
  (savings === 0) === (savingsDue === 0) &&
  (future === null ||
    (!!future &&
      boroughs.includes(future.borough) &&
      futures.sides.includes(future.side) &&
      validPrice(future.entry) &&
      count(future.due) &&
      future.due > 0 &&
      (future.close === null || validPrice(future.close)))) &&
  (option === null ||
    (!!option &&
      boroughs.includes(option.borough) &&
      optionKinds.includes(option.kind) &&
      validPrice(option.strike) &&
      count(option.premium * 2) &&
      option.premium >= 0.5 &&
      option.premium <= 2.5 &&
      count(option.due) &&
      option.due > 0 &&
      (option.close === null || validPrice(option.close)))) &&
  (venture === null ||
    (!!venture &&
      boroughs.includes(venture.borough) &&
      principals.some((n) => n === venture.stake) &&
      count(venture.due) &&
      count(venture.baseline) &&
      count(venture.target) &&
      venture.target > 0 &&
      (venture.sold === null || count(venture.sold))));
export function createFinance(
  state: () => DistrictSnapshot,
  update: (change: Partial<Balance>) => void,
  cash: () => number,
  log: (kind: FinanceEntry, amount: number) => boolean,
  investor: () => boolean,
  seed: () => number,
) {
  const balance = () => state().finance;
  const firm = () => !!state().company.name;
  const apply = (kind: FinanceEntry, amount: number, change: Partial<Balance>) =>
    batch(() => {
      if ((!firm() && !investor()) || cash() + amount < 0) return;
      if (log(kind, amount)) update(change);
    });
  const disclosures = createDisclosures(
    state,
    seed,
    () => firm() || investor(),
    cash,
    (b) => {
      const rival = state().neighbors.firms[b];
      return 75 + 25 * rival.level + Math.floor(Math.min(6000, rival.cash) / 20) + rival.trust * 10;
    },
    (bulletin, amount, net) => {
      const change = { bulletin, income: incomeAfter(net) };
      if (amount) apply(amount < 0 ? "equity" : "maturity", amount, change);
      else update(change);
    },
  );
  const loanTotal = () => 1700 + 75 * state().council.code.credit;
  const bondTerms = () => 560 + 20 * state().council.code.credit;
  const borrow = () => {
    if (firm() && balance().debt === 0) apply("loan", 1500, { debt: loanTotal() });
  };
  const savingsRate = () =>
    (state().work.deals.Investment === "partner" ? 30 : 20) +
    (state().academy.mastery.Investment === "specialist" ? 10 : 0);
  const redemption = (amount: number) => (amount * (100 + savingsRate())) / 100;
  const save = (amount: Principal) => {
    if (investor() && principals.includes(amount) && balance().savings + amount <= 50)
      apply("bond", -amount, { savingsDue: state().cycle + 12, savings: balance().savings + amount });
  };
  const renew = (enabled: boolean) => {
    if (investor() && balance().savings) update({ renewSavings: enabled });
  };
  // A sales note pays out against real units sold by the selected rival.
  // Lock the target and starting count now, including across a firm's expansion.
  const salesTarget = (b: Borough) => 2 * state().neighbors.firms[b].level * neighborsByBorough[b].yield;
  const proceeds = (amount: number, hit: boolean) => Math.round(amount * (hit ? 160 : 70)) / 100;
  const back = (borough: Borough, stake: Principal) => {
    const rival = state().neighbors.firms[borough];
    if (
      !investor() ||
      disclosures.blocked(borough) ||
      !rival.active ||
      !principals.includes(stake) ||
      balance().venture?.sold === null
    )
      return;
    apply("equity", -stake, {
      venture: {
        borough,
        due: state().cycle + 6,
        stake,
        target: salesTarget(borough),
        baseline: rival.sold,
        sold: null,
      },
    });
  };
  const buyBond = () => {
    if (!balance().bondDue) apply("bond", -500, { bondDue: state().cycle + 40, bondPayout: bondTerms() });
  };
  const offering = () => Math.min(25000, Math.floor(state().earned * 0.25));
  const list = () => {
    if (firm() && !balance().listed && state().stage === 3 && !balance().debt)
      apply("listing", offering(), { listed: true });
  };
  const vote = (policy: Policy) => {
    if (firm() && state().cycle >= balance().nextBallot && policy !== balance().policy)
      update({ policy, nextBallot: state().cycle + 48 });
  };
  const stockPrice = (b: Borough) => {
    const price = disclosures.mark(b);
    return { ask: price + 3, bid: price - 3, mark: price };
  };
  // Each prepaid contract covers a single local share. Both sides use the
  // midpoint, so the bid/ask spread cannot create a payout.
  const optionTerms = (borough: Borough) => ({
    strike: stockPrice(borough).mark,
    premium: state().neighbors.firms[borough].level / 2,
    due: state().cycle + optionCycles,
  });
  const buyOption = (borough: Borough, kind: OptionKind) => {
    if (
      !investor() ||
      disclosures.blocked(borough) ||
      !state().neighbors.firms[borough].active ||
      balance().option?.close === null
    )
      return;
    const option = { ...optionTerms(borough), borough, kind, close: null };
    apply("equity", -option.premium, { option });
  };
  const optionValue = (option: Option) => {
    const price = option.close ?? stockPrice(option.borough).mark;
    const movement = price - option.strike;
    const payout = Math.max(0, option.kind === "call" ? movement : -movement);
    return { price, payout, net: payout - option.premium };
  };
  const openValue = () => {
    const option = balance().option;
    return option?.close === null ? optionValue(option) : null;
  };
  // A single-share future can hedge an existing holding. The clearing house
  // closes the contract when collateral runs out, including across price gaps.
  const openFuture = (borough: Borough, side: Future["side"]) => {
    if (
      !investor() ||
      disclosures.blocked(borough) ||
      !state().neighbors.firms[borough].active ||
      balance().future?.close === null
    )
      return;
    const future = { borough, side, entry: stockPrice(borough).mark, due: state().cycle + futures.cycles, close: null };
    apply("equity", -futures.margin, { future });
  };
  const futureValue = (future: Future) => {
    const price = future.close ?? stockPrice(future.borough).mark;
    const move = (price - future.entry) * (future.side === "long" ? 1 : -1);
    const payout = Math.max(0, futures.margin + move);
    return { price, payout, net: payout - futures.margin };
  };
  const closeFuture = () => {
    const future = balance().future;
    if (!future || future.close !== null) return;
    const { price, payout, net } = futureValue(future);
    apply("maturity", payout, { future: { ...future, close: price, due: state().cycle }, income: incomeAfter(net) });
  };
  const futureGain = () => {
    const future = balance().future;
    return future?.close === null ? futureValue(future).net : 0;
  };
  const averageCost = (b: Borough) => balance().shareCost[b] / balance().holdings[b];
  const shares = (b: Borough, action: "buy" | "sell") => {
    const current = balance().holdings[b];
    const buy = action === "buy";
    if ((buy && disclosures.blocked(b)) || !state().neighbors.firms[b].active || (buy ? current >= 10 : current === 0))
      return;
    const { bid, ask } = stockPrice(b);
    const amount = buy ? -ask : bid;
    // Allocate the average purchase price to each sale. Rounding the remaining
    // basis to cents makes the last share absorb any fractional cents.
    const cost = balance().shareCost[b];
    const remaining = buy ? cost + ask : Math.round((cost - averageCost(b)) * 100) / 100;
    const change: Partial<Balance> = {
      holdings: { ...balance().holdings, [b]: current + (buy ? 1 : -1) },
      shareCost: { ...balance().shareCost, [b]: remaining },
    };
    if (!buy) change.income = incomeAfter(bid - (cost - remaining));
    if (buy && !current) change.sales = { ...balance().sales, [b]: state().neighbors.firms[b].sold };
    apply("equity", amount, change);
  };
  const stockValue = () => boroughs.reduce((sum, b) => sum + balance().holdings[b] * stockPrice(b).bid, 0);
  const invested = () => {
    const { savings, bondDue, venture, future } = balance();
    return (
      savings +
      disclosures.held() +
      (bondDue ? 500 : 0) +
      (venture?.sold === null ? venture.stake : 0) +
      (future?.close === null ? futures.margin : 0)
    );
  };
  const netWorth = () =>
    cash() + invested() + stockValue() + (openValue()?.payout ?? 0) + futureGain() - balance().debt;
  const profit = () =>
    balance().income +
    stockValue() -
    boroughs.reduce((sum, b) => sum + balance().shareCost[b], 0) +
    (openValue()?.net ?? 0) +
    futureGain();
  const rate = () =>
    0.03 * state().council.code.tax +
    (balance().policy === "housing" ? 0.06 : balance().policy === "freight" ? 0.04 : 0);
  const settle = (revenue: number) => {
    const tax = Math.round(revenue * rate() * 100) / 100;
    const payout = balance().listed ? Math.round(revenue * 12) / 100 : 0;
    if (tax + payout) {
      log("tax", -tax - payout);
      update({ taxes: balance().taxes + tax, shareholderPayments: balance().shareholderPayments + payout });
    }
  };
  // Career milestones use whole dollars. Keep small payouts from adding up
  // to e.g. $0.999... instead of the earned dollar.
  const incomeAfter = (net: number) => Math.round((balance().income + net) * 100) / 100;
  const tick = () => {
    if (!firm() && !investor()) return;
    disclosures.tick();
    const cycle = state().cycle;
    const future = balance().future;
    if (future?.close === null && (cycle >= future.due || !futureValue(future).payout)) closeFuture();
    const option = balance().option;
    if (option?.close === null && cycle >= option.due) {
      const { price, payout, net } = optionValue(option);
      apply("maturity", payout, { option: { ...option, close: price }, income: incomeAfter(net) });
    }
    const note = balance().venture;
    if (note?.sold === null && cycle >= note.due) {
      const sold = state().neighbors.firms[note.borough].sold - note.baseline;
      const payout = proceeds(note.stake, sold >= note.target);
      apply("maturity", payout, { venture: { ...note, sold }, income: incomeAfter(payout - note.stake) });
    }
    if (balance().savingsDue && cycle >= balance().savingsDue) {
      const { savings, renewSavings } = balance();
      const interest = Math.round((redemption(savings) - savings) * 100) / 100;
      apply("maturity", renewSavings ? interest : redemption(savings), {
        savingsDue: renewSavings ? cycle + 12 : 0,
        savings: renewSavings ? savings : 0,
        income: incomeAfter(interest),
      });
    }
    if (balance().debt > 0) {
      const due = Math.min(balance().debt, 85, Math.floor(cash()));
      if (due > 0) apply("repayment", -due, { debt: balance().debt - due });
    }
    if (balance().bondDue && balance().bondDue <= cycle)
      apply("maturity", balance().bondPayout, {
        bondDue: 0,
        bondPayout: 0,
        income: incomeAfter(balance().bondPayout - 500),
      });
    if (cycle % 12 !== 0) return;
    const sales = emptyHoldings();
    let dividends = 0;
    for (const b of boroughs) {
      sales[b] = state().neighbors.firms[b].sold;
      dividends += Math.min(12, Math.floor((sales[b] - balance().sales[b]) / 2)) * balance().holdings[b];
    }
    if (state().academy.tech.includes("dividends")) dividends = Math.floor(dividends * 1.5);
    if (state().academy.mastery.Investment === "mentor") dividends = Math.floor(dividends * 1.5);
    if (dividends > 0 && !log("dividend", dividends)) return;
    update({ sales, income: balance().income + dividends });
  };
  return {
    disclosures,
    save,
    renew,
    averageCost,
    savingsRate,
    redemption,
    back,
    salesTarget,
    proceeds,
    loanTotal,
    bondTerms,
    borrow,
    buyBond,
    offering,
    list,
    vote,
    shares,
    optionTerms,
    buyOption,
    optionValue,
    openFuture,
    closeFuture,
    futureValue,
    stockPrice,
    stockValue,
    invested,
    netWorth,
    profit,
    rate,
    settle,
    tick,
  };
}
