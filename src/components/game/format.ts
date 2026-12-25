import { createMemo, createRoot } from "solid-js";
import { locale } from "../../i18n/game";

export const digits = 6;

const currency = (maximumFractionDigits: number) =>
  new Intl.NumberFormat(locale(), {
    style: "currency",
    currency: "USD",
    currencyDisplay: "narrowSymbol",
    maximumFractionDigits,
  });

// Reuse the same formatters throughout the live market until the language changes.
const formats = createRoot(() =>
  createMemo(() => ({
    money: currency(2),
    fractional: currency(4),
    quote: currency(digits),
    amount: new Intl.NumberFormat(locale(), { maximumFractionDigits: 4 }),
    change: new Intl.NumberFormat(locale(), {
      style: "percent",
      maximumFractionDigits: 1,
      minimumFractionDigits: 1,
      signDisplay: "exceptZero",
    }),
  })),
);

export const formatMoney = (value: number) => formats().money.format(value);
export const formatAmount = (value: number) => formats().amount.format(value);
export const formatPriceChange = (value: number) => formats().change.format(value);

// Fractional orders can move the balance by much less than a cent.
export const exchangeMoney = (value: number) => {
  const size = Math.abs(value);
  if (size >= 1) return formatMoney(value);
  return (size < 0.01 ? formats().quote : formats().fractional).format(value);
};

export const signedPercent = (ratio: number) => {
  const percent = Math.round(ratio * 100);
  return (percent > 0 ? "+" : "") + percent;
};

export const lessonTimer = (seconds: number) => Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
