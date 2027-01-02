import { blocs } from "../../economy/council";
import { goods } from "../../economy/district";
import { items } from "../../economy/fabrication";
import { boroughs } from "../../economy/metropolis";
import { Need } from "../../economy/needs";
import { t } from "../../i18n/game";
import { actor, district } from "../../routes/game/state";
import { exchangeMoney, formatAmount, formatMoney } from "./format";

export function receiptValues() {
  const { academy, council, fabrication, finance, neighbors, work } = district.state();
  return {
    stock: actor.inventory.resources(),
    lots: fabrication.lots,
    points: academy.points,
    engineering: academy.engineering,
    needs: actor.needs.needs(),
    portfolio: actor.account.portfolio(),
    trust: boroughs.reduce((sum, b) => sum + neighbors.firms[b].trust, 0),
    water: work.household.water,
    savings: finance.savings,
    shares: boroughs.reduce((sum, b) => sum + finance.holdings[b], 0),
    treasury: council.treasury,
    influence: actor.inventory.circulation.state().influence,
    ticket: council.ticket,
    support: blocs.reduce((sum, b) => sum + council.support[b], 0),
  };
}

type Values = ReturnType<typeof receiptValues>;
const percent = (value: number) => formatAmount(value) + "%";

export function receiptChanges(before: Values, after: Values) {
  const entries: { label: string; positive: boolean }[] = [];
  function add(diff: number, label: string, format = formatAmount, scale = 100) {
    const delta = Math.round(diff * scale) / scale;
    if (!delta) return;
    const value = (delta > 0 ? "+" : "−") + format(Math.abs(delta));
    entries.push({ label: label ? value + " " + label : value, positive: delta > 0 });
  }
  add(after.stock.Money - before.stock.Money, "", formatMoney);
  if (before.lots !== after.lots)
    for (const i of items) add((after.lots[i]?.units ?? 0) - (before.lots[i]?.units ?? 0), t(`bench.${i}`));
  for (const g of goods) add(after.stock[g] - before.stock[g], t(`resource.${g}`));
  add(after.portfolio.Money - before.portfolio.Money, t("receipt.brokerage"), exchangeMoney, 1_000_000);
  add(after.portfolio.Stock - before.portfolio.Stock, t("receipt.shares"), formatAmount, 10_000);
  add(after.trust - before.trust, t("receipt.trust"));
  add(after.water - before.water, t("receipt.water"));
  add(after.savings - before.savings, t("receipt.savings"), formatMoney);
  add(after.shares - before.shares, t("receipt.share"));
  add(after.treasury - before.treasury, t("receipt.treasury"), formatMoney);
  add(after.influence - before.influence, t("receipt.influence"));
  if (before.ticket === after.ticket) add(after.support - before.support, t("receipt.support"), percent);
  add(after.engineering - before.engineering, t("school.tree.engineering"));
  add(after.points - before.points, t("work.studyBrief"));
  for (const n of Object.values(Need)) add(after.needs[n] - before.needs[n], t(`needs.need.${n}`), percent);
  return entries;
}
