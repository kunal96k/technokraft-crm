const roundCurrency = (amount: number): number =>
  Math.round(((Number(amount) || 0) + Number.EPSILON) * 100) / 100;

const formatIndianAmountString = (amount: number): string => {
  const numericAmount = isNaN(amount) || amount === null || amount === undefined ? 0 : amount;
  const rounded = roundCurrency(numericAmount);
  const hasFraction = Math.abs(rounded - Math.trunc(rounded)) > 1e-6;
  return rounded.toLocaleString(
    'en-IN',
    hasFraction ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumFractionDigits: 0 }
  );
};

/**
 * Formats an amount into Indian Rupee currency string representation (en-IN).
 * Preserves up to 2 decimal places (paise) when non-integer, and supports custom prefixes
 * (e.g. '₹' for HTML/browser or 'INR' for jsPDF standard fonts).
 */
export function formatCurrencyINR(
  amount: number,
  options?: { showSymbol?: boolean; prefix?: string }
): string {
  const formatted = formatIndianAmountString(amount);

  if (options?.prefix !== undefined) {
    return options.prefix ? `${options.prefix} ${formatted}` : formatted;
  }
  if (options?.showSymbol === false) {
    return formatted;
  }
  return `₹${formatted}`;
}

export function formatNumberINR(amount: number): string {
  return formatIndianAmountString(amount);
}

export const formatLakhsINR = (amount: number): string => {
  if (amount >= 10000000) {
    const cr = amount / 10000000;
    return `₹${cr.toFixed(cr % 1 === 0 ? 0 : 1)} Cr`;
  }
  if (amount >= 100000) {
    const l = amount / 100000;
    return `₹${l.toFixed(l % 1 === 0 ? 0 : 1)} L`;
  }
  return formatCurrencyINR(amount);
};
