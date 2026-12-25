import type { OrderSide } from "../../market";
import { digits } from "./format";

// Keep a copied ask marketable when the book has more precision than the ticket.
export const quotedPrice = (value: number, side: OrderSide) => {
  const scale = 10 ** digits;
  const round = side === "buy" ? Math.ceil : Math.floor;
  return (round(value * scale) / scale).toFixed(digits);
};
