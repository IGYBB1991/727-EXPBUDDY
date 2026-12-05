// Display formats from the spec: S$1,234.50 and DD MMM YYYY, in Singapore time.
export const TIME_ZONE = "Asia/Singapore";

const money = new Intl.NumberFormat("en-SG", {
  style: "currency",
  currency: "SGD",
  currencyDisplay: "narrowSymbol",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatMoney(amount: number | string): string {
  const value = typeof amount === "string" ? Number(amount) : amount;
  const text = money.format(Math.abs(value)).replace(/^\$/, "S$");
  return value < 0 ? `-${text}` : text;
}

// Takes a 'YYYY-MM-DD' date (as stored in Postgres) and returns '05 Dec 2026'.
export function formatDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const month = new Intl.DateTimeFormat("en-SG", { month: "short", timeZone: "UTC" }).format(
    new Date(Date.UTC(y!, m! - 1, d!)),
  );
  return `${String(d).padStart(2, "0")} ${month} ${y}`;
}

// Today's date in Singapore as 'YYYY-MM-DD', whatever the device's timezone.
export function todayInSingapore(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(now);
}
