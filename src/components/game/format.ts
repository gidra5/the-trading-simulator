export const digits = 6;

export const formatMoney = (value: number): string =>
  value.toLocaleString(undefined, {
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
    style: "currency",
    currency: "USD",
  });

export const formatAmount = (value: number): string => value.toLocaleString(undefined, { maximumFractionDigits: 4 });

export const signedPercent = (ratio: number) => {
  const percent = Math.round(ratio * 100);
  return (percent > 0 ? "+" : "") + percent;
};

export const formatPriceChange = new Intl.NumberFormat(undefined, {
  style: "percent",
  maximumFractionDigits: 1,
  minimumFractionDigits: 1,
  signDisplay: "exceptZero",
}).format;
