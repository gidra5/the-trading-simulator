import { fundedOpening } from "./circulation";
import { newCouncil } from "./council";
import type { DistrictSnapshot } from "./district";

// The public preview and hosted rooms had owners before the clearing accounts opened.
// Bring their assets onto the existing bank's books once, at the opening balance.
export function openBooks(d: DistrictSnapshot, wallet: number, broker: number) {
  const c = d.council;
  const { legitimacy, publicServices, arrears } = newCouncil();
  c.legitimacy ??= legitimacy;
  c.publicServices ??= publicServices;
  c.printedTerm ??= 0;
  c.arrears ??= arrears;
  if (c.treasury < 0) {
    c.arrears.households -= c.treasury;
    c.treasury = 0;
  }
  d.network.sources ??= {};
  for (const shop of Object.values(d.network.shops)) shop.wageBand ??= 0;
  return fundedOpening(d, wallet, broker);
}
