// Money is handled in whole cents so sums never pick up floating-point errors.

export const MAX_AMOUNT_CENTS = 99_999_999_999_99; // numeric(14,2) limit

export function toCents(amount: number | string): number {
  return Math.round(Number(amount) * 100);
}

export function fromCents(cents: number): number {
  return cents / 100;
}

export function sumAmounts(amounts: Array<number | string>): number {
  return fromCents(amounts.reduce<number>((total, a) => total + toCents(a), 0));
}

// Reads what someone typed in the amount box ("12", "12.5", "$1,234.50",
// "12,50" on some keyboards) and returns cents, or null if it isn't a valid
// positive amount with at most 2 decimals.
export function parseAmountInput(input: string): number | null {
  let text = input.trim().replace(/^S?\$/i, "").replace(/\s/g, "");
  if (!text) return null;
  // A single comma followed by 1-2 digits at the end is a decimal comma.
  if (/^\d+,\d{1,2}$/.test(text)) text = text.replace(",", ".");
  else text = text.replace(/,(?=\d{3}(\D|$))/g, "");
  if (!/^\d*(\.\d{0,2})?$/.test(text) || text === ".") return null;
  const [whole = "0", fraction = ""] = text.split(".");
  const cents = Number(whole || "0") * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(cents) || cents <= 0 || cents > MAX_AMOUNT_CENTS) return null;
  return cents;
}
