import { batch } from "solid-js";
import { boroughs, type Borough } from "./metropolis";
import type { DistrictSnapshot } from "./district";

export const policies = ["standard", "housing", "freight"] as const;
type Policy = (typeof policies)[number];
export type FinanceEntry = "loan" | "repayment" | "bond" | "maturity" | "dividend" | "equity" | "listing" | "tax";
const emptyHoldings = () => ({ riverside: 0, foundry: 0, uptown: 0, heights: 0 });
export const newFinance = () => ({
  debt: 0,
  bondDue: 0,
  savingsDue: 0,
  savings: 0,
  listed: false,
  shareholderPayments: 0,
  taxes: 0,
  income: 0,
  policy: "standard" as Policy,
  nextBallot: 0,
  holdings: emptyHoldings(),
  sales: emptyHoldings(),
});
type Balance = ReturnType<typeof newFinance>;
export function createFinance(
  state: () => DistrictSnapshot,
  update: (change: Partial<Balance>) => void,
  cash: () => number,
  log: (kind: FinanceEntry, amount: number) => void,
  investor: () => boolean,
) {
  const balance = () => state().finance;
  const firm = () => !!state().company.name;
  const apply = (kind: FinanceEntry, amount: number, change: Partial<Balance>) =>
    batch(() => {
      if ((!firm() && !investor()) || cash() + amount < 0) return;
      log(kind, amount);
      update(change);
    });
  const borrow = () => {
    if (firm() && balance().debt === 0) apply("loan", 1500, { debt: 1700 });
  };
  const save = () => {
    if (investor() && balance().savings < 50)
      apply("bond", -5, { savingsDue: balance().savingsDue || state().cycle + 12, savings: balance().savings + 5 });
  };
  const buyBond = () => {
    if (!balance().bondDue) apply("bond", -500, { bondDue: state().cycle + 40 });
  };
  const offering = () => Math.min(25000, Math.floor(state().earned * 0.25));
  const list = () => {
    if (!balance().listed && state().stage === 3 && !balance().debt) apply("listing", offering(), { listed: true });
  };
  const vote = (policy: Policy) => {
    if (firm() && state().cycle >= balance().nextBallot && policy !== balance().policy)
      update({ policy, nextBallot: state().cycle + 48 });
  };
  const stockPrice = (b: Borough) => {
    const rival = state().neighbors.firms[b];
    const price = 75 + 25 * rival.level + Math.floor(Math.min(6000, rival.cash) / 20) + rival.trust * 10;
    return { ask: price + 3, bid: price - 3 };
  };
  const shares = (b: Borough, action: "buy" | "sell") => {
    const current = balance().holdings[b];
    const buy = action === "buy";
    if (!state().neighbors.firms[b].active || (buy ? current >= 10 : current === 0)) return;
    const { bid, ask } = stockPrice(b);
    const change: Partial<Balance> = { holdings: { ...balance().holdings, [b]: current + (buy ? 1 : -1) } };
    if (buy && !current) change.sales = { ...balance().sales, [b]: state().neighbors.firms[b].sold };
    apply("equity", buy ? -ask : bid, change);
  };
  const rate = () => (balance().policy === "housing" ? 0.06 : balance().policy === "freight" ? 0.04 : 0);
  const settle = (revenue: number) => {
    const tax = Math.round(revenue * rate() * 100) / 100;
    const payout = balance().listed ? Math.round(revenue * 12) / 100 : 0;
    if (tax + payout) {
      log("tax", -tax - payout);
      update({ taxes: balance().taxes + tax, shareholderPayments: balance().shareholderPayments + payout });
    }
  };
  const tick = () => {
    if (!firm() && !investor()) return;
    const cycle = state().cycle;
    if (balance().savingsDue && cycle >= balance().savingsDue) {
      const interest = balance().savings / 5;
      apply("maturity", balance().savings + interest, {
        savingsDue: 0,
        savings: 0,
        income: balance().income + interest,
      });
    }
    if (balance().debt > 0) {
      const due = Math.min(balance().debt, 85, Math.floor(cash()));
      if (due > 0) apply("repayment", -due, { debt: balance().debt - due });
    }
    if (balance().bondDue && balance().bondDue <= cycle) apply("maturity", 560, { bondDue: 0 });
    if (cycle % 12 !== 0) return;
    const sales = emptyHoldings();
    let dividends = 0;
    for (const b of boroughs) {
      sales[b] = state().neighbors.firms[b].sold;
      dividends += Math.min(12, Math.floor((sales[b] - balance().sales[b]) / 2)) * balance().holdings[b];
    }
    if (state().academy.tech.includes("dividends")) dividends = Math.floor(dividends * 1.5);
    if (dividends > 0) log("dividend", dividends);
    update({ sales, income: balance().income + dividends });
  };
  return { save, borrow, buyBond, offering, list, vote, shares, stockPrice, rate, settle, tick };
}
