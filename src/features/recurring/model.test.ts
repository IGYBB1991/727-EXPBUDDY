import { freshNextRun, fromFrequency, ruleState, toFrequency, type RecurringRule } from "./model";

const monthly = { frequency: "month" as const, interval_n: 1, start_date: "2026-01-31", end_date: null };

describe("freshNextRun", () => {
  it("doesn't backfill a past start date", () => {
    expect(freshNextRun(monthly, "2026-12-05", null)).toBe("2026-12-31");
  });

  it("includes today when today is a due date", () => {
    expect(freshNextRun({ ...monthly, start_date: "2026-06-05" }, "2026-12-05", null)).toBe("2026-12-05");
  });

  it("never repeats a date already posted", () => {
    expect(freshNextRun({ ...monthly, start_date: "2026-06-05" }, "2026-12-05", "2026-12-05")).toBe(
      "2027-01-05",
    );
    // An older post doesn't hold anything back.
    expect(freshNextRun({ ...monthly, start_date: "2026-06-05" }, "2026-12-05", "2026-11-05")).toBe(
      "2026-12-05",
    );
  });

  it("starts at a future start date", () => {
    expect(freshNextRun({ ...monthly, start_date: "2027-02-01" }, "2026-12-05", null)).toBe("2027-02-01");
  });
});

describe("ruleState", () => {
  const base = {
    frequency: "month",
    interval_n: 1,
    start_date: "2026-01-08",
    end_date: null,
    next_run_date: "2026-12-08",
    paused: false,
  } as RecurringRule;

  it("tells upcoming, due, paused and ended apart", () => {
    expect(ruleState(base, "2026-12-05")).toBe("upcoming");
    expect(ruleState(base, "2026-12-08")).toBe("due");
    expect(ruleState({ ...base, paused: true }, "2026-12-05")).toBe("paused");
    expect(ruleState({ ...base, end_date: "2026-12-01" }, "2026-12-05")).toBe("ended");
  });
});

describe("repeat picker", () => {
  it("round-trips the choices", () => {
    expect(toFrequency("month", 1, "day")).toEqual({ frequency: "month", interval_n: 1 });
    expect(toFrequency("custom", 10, "day")).toEqual({ frequency: "day", interval_n: 10 });
    expect(fromFrequency("month", 1)).toEqual({ repeat: "month", n: 1, unit: "month" });
    expect(fromFrequency("month", 3)).toEqual({ repeat: "custom", n: 3, unit: "month" });
    expect(fromFrequency("week", 2)).toEqual({ repeat: "custom", n: 14, unit: "day" });
  });
});
