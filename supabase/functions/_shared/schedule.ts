// When a recurring rule is due. Pure date arithmetic on 'YYYY-MM-DD' strings,
// with no imports, so the same file runs in the app (Vite) and in the Edge
// Function (Deno), and both always agree.

export type Frequency = "day" | "week" | "month" | "year";

export type Schedule = {
  frequency: Frequency;
  /** every N days / weeks / months / years */
  interval_n: number;
  start_date: string;
  end_date: string | null;
};

function parts(date: string): [number, number, number] {
  const [y, m, d] = date.split("-").map(Number);
  return [y!, m!, d!];
}

function iso(y: number, m: number, d: number): string {
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export function addDays(date: string, days: number): string {
  const [y, m, d] = parts(date);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

function daysBetween(from: string, to: string): number {
  const [y1, m1, d1] = parts(from);
  const [y2, m2, d2] = parts(to);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000);
}

function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/**
 * `months` after `start`, keeping the start's day of the month where it
 * exists and using the month's last day where it doesn't: 31 Jan + 1 month is
 * 28 Feb, and + 2 months is 31 Mar (it never drifts to the 28th).
 */
export function addMonthsClamped(start: string, months: number): string {
  const [y, m, d] = parts(start);
  const index = y * 12 + (m - 1) + months;
  const ny = Math.floor(index / 12);
  const nm = (index % 12) + 1;
  return iso(ny, nm, Math.min(d, daysInMonth(ny, nm)));
}

/** The k-th occurrence (k = 0 is the start date). */
export function occurrence(s: Schedule, k: number): string {
  const n = s.interval_n;
  switch (s.frequency) {
    case "day":
      return addDays(s.start_date, k * n);
    case "week":
      return addDays(s.start_date, k * n * 7);
    case "month":
      return addMonthsClamped(s.start_date, k * n);
    case "year":
      return addMonthsClamped(s.start_date, k * n * 12);
  }
}

/**
 * The first occurrence on or after `date`, ignoring the end date. Always
 * exists. Used for next_run_date: once it passes end_date the rule is finished.
 */
export function firstOnOrAfter(s: Schedule, date: string): string {
  if (date <= s.start_date) return s.start_date;
  let k: number;
  if (s.frequency === "day" || s.frequency === "week") {
    const step = s.interval_n * (s.frequency === "week" ? 7 : 1);
    k = Math.ceil(daysBetween(s.start_date, date) / step);
  } else {
    const [sy, sm] = parts(s.start_date);
    const [dy, dm] = parts(date);
    const step = s.interval_n * (s.frequency === "year" ? 12 : 1);
    k = Math.max(0, Math.floor((dy * 12 + dm - (sy * 12 + sm)) / step) - 1);
    while (occurrence(s, k) < date) k++;
  }
  return occurrence(s, k);
}

/** The first occurrence strictly after `date`, ignoring the end date. */
export function firstAfter(s: Schedule, date: string): string {
  return firstOnOrAfter(s, addDays(date, 1));
}

export function isFinished(s: Schedule, nextRunDate: string): boolean {
  return s.end_date !== null && nextRunDate > s.end_date;
}

/**
 * Every occurrence from `nextRunDate` up to and including `today` (and not
 * past the end date), oldest first, plus the next_run_date to store after
 * posting them. Capped so a rule that's very far behind can't post thousands
 * of expenses in one go.
 */
export function dueOccurrences(
  s: Schedule,
  nextRunDate: string,
  today: string,
  max = 400,
): { dates: string[]; next: string } {
  const dates: string[] = [];
  let next = firstOnOrAfter(s, nextRunDate);
  while (next <= today && !isFinished(s, next) && dates.length < max) {
    dates.push(next);
    next = firstAfter(s, next);
  }
  return { dates, next };
}

/** "Every month", "Every 2 weeks", "Every year". */
export function describeSchedule(s: Pick<Schedule, "frequency" | "interval_n">): string {
  const unit = { day: "day", week: "week", month: "month", year: "year" }[s.frequency];
  return s.interval_n === 1 ? `Every ${unit}` : `Every ${s.interval_n} ${unit}s`;
}

/** Today's date in Singapore, whatever the server's or device's timezone. */
export function todayIn(timeZone = "Asia/Singapore", now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone }).format(now);
}
