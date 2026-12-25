import type { OrderSide } from "../../market";
import { digits } from "./format";

// Keep a copied ask marketable when the book has more precision than the ticket.
export const quotedPrice = (value: number, side: OrderSide) => {
  const scale = 10 ** digits;
  const round = side === "buy" ? Math.ceil : Math.floor;
  return (round(value * scale) / scale).toFixed(digits);
};

// Move focus to the section, without opening a phone keyboard or changing the draft.
export function revealExchange(section: "chart" | "transfer" | "order") {
  const target = document.getElementById(`exchange-${section}`)!;
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: "start" });
}
