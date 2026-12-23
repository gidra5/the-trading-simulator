import type { OrderSide } from "../../market";
import { digits, formatMoney } from "./format";

// Fractional orders can move the balance by much less than a cent.
export const exchangeMoney = (value: number) =>
  Math.abs(value) < 1
    ? value.toLocaleString(undefined, {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: Math.abs(value) < 0.01 ? digits : 4,
      })
    : formatMoney(value);

// Keep a copied ask marketable when the book has more precision than the ticket.
export const quotedPrice = (value: number, side: OrderSide) => {
  const scale = 10 ** digits;
  const round = side === "buy" ? Math.ceil : Math.floor;
  return (round(value * scale) / scale).toFixed(digits);
};
