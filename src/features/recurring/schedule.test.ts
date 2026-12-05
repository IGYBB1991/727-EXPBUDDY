import {
  addDays,
  addMonthsClamped,
  describeSchedule,
  dueOccurrences,
  firstOnOrAfter,
  isFinished,
  occurrence,
  todayIn,
  type Schedule,
} from "../../../supabase/functions/_shared/schedule";

const rule = (
  frequency: Schedule["frequency"],
  start_date: string,
  interval_n = 1,
  end_date: string | null = null,
) => ({
  frequency,
  interval_n,
  start_date,
  end_date,
});

describe("month ends", () => {
  it("clamps to the last day without drifting", () => {
    const r = rule("month", "2026-01-31");
    expect([0, 1, 2, 3, 4].map((k) => occurrence(r, k))).toEqual([
      "2026-01-31",
      "2026-02-28",
      "2026-03-31",
      "2026-04-30",
      "2026-05-31",
    ]);
  });

  it("handles leap years", () => {
    expect(addMonthsClamped("2027-01-31", 1)).toBe("2027-02-28");
    expect(addMonthsClamped("2028-01-31", 1)).toBe("2028-02-29");
    const yearly = rule("year", "2028-02-29");
    expect([0, 1, 4].map((k) => occurrence(yearly, k))).toEqual(["2028-02-29", "2029-02-28", "2032-02-29"]);
  });

  it("works across the new year and with every N months", () => {
    const r = rule("month", "2026-11-30", 3);
    expect([0, 1, 2].map((k) => occurrence(r, k))).toEqual(["2026-11-30", "2027-02-28", "2027-05-30"]);
  });
});

describe("firstOnOrAfter", () => {
  it("finds the next date for each frequency", () => {
    expect(firstOnOrAfter(rule("day", "2026-12-01", 3), "2026-12-05")).toBe("2026-12-07");
    expect(firstOnOrAfter(rule("week", "2026-12-01"), "2026-12-08")).toBe("2026-12-08");
    expect(firstOnOrAfter(rule("week", "2026-12-01", 2), "2026-12-09")).toBe("2026-12-15");
    expect(firstOnOrAfter(rule("month", "2026-01-31"), "2026-03-01")).toBe("2026-03-31");
    expect(firstOnOrAfter(rule("month", "2026-01-31"), "2026-02-28")).toBe("2026-02-28");
    expect(firstOnOrAfter(rule("year", "2025-03-15"), "2026-03-16")).toBe("2027-03-15");
  });

  it("never goes before the start date", () => {
    expect(firstOnOrAfter(rule("month", "2027-01-10"), "2026-12-05")).toBe("2027-01-10");
  });

  it("agrees with checking every occurrence one by one", () => {
    for (const freq of ["day", "week", "month", "year"] as const) {
      for (const n of [1, 2, 5]) {
        const r = rule(freq, "2024-01-31", n);
        for (let i = 0; i < 1200; i += 7) {
          const date = addDays("2023-12-01", i);
          let k = 0;
          while (occurrence(r, k) < date) k++;
          expect(firstOnOrAfter(r, date)).toBe(occurrence(r, k));
        }
      }
    }
  });
});

describe("dueOccurrences", () => {
  const monthly = rule("month", "2026-10-31");

  it("posts exactly once per period, however often it runs", () => {
    // Day by day through three months, as the daily job would.
    let next = "2026-10-31";
    const posted: string[] = [];
    for (let day = "2026-10-01"; day <= "2027-01-31"; day = addDays(day, 1)) {
      // Run twice a day to show it's safe to repeat.
      for (let run = 0; run < 2; run++) {
        const due = dueOccurrences(monthly, next, day);
        posted.push(...due.dates);
        next = due.next;
      }
    }
    expect(posted).toEqual(["2026-10-31", "2026-11-30", "2026-12-31", "2027-01-31"]);
  });

  it("catches up on missed days", () => {
    expect(dueOccurrences(rule("week", "2026-11-01"), "2026-11-15", "2026-12-05")).toEqual({
      dates: ["2026-11-15", "2026-11-22", "2026-11-29"],
      next: "2026-12-06",
    });
  });

  it("stops at the end date", () => {
    const r = rule("month", "2026-09-05", 1, "2026-11-30");
    const due = dueOccurrences(r, "2026-09-05", "2026-12-31");
    expect(due.dates).toEqual(["2026-09-05", "2026-10-05", "2026-11-05"]);
    expect(isFinished(r, due.next)).toBe(true);
  });

  it("does nothing before the next run date", () => {
    expect(dueOccurrences(monthly, "2026-12-31", "2026-12-05")).toEqual({ dates: [], next: "2026-12-31" });
  });

  it("caps how many it posts at once", () => {
    expect(dueOccurrences(rule("day", "2020-01-01"), "2020-01-01", "2026-12-05", 10).dates).toHaveLength(10);
  });
});

describe("describeSchedule and todayIn", () => {
  it("describes the schedule", () => {
    expect(describeSchedule({ frequency: "month", interval_n: 1 })).toBe("Every month");
    expect(describeSchedule({ frequency: "week", interval_n: 2 })).toBe("Every 2 weeks");
  });

  it("uses Singapore's date", () => {
    expect(todayIn("Asia/Singapore", new Date("2026-12-05T16:30:00Z"))).toBe("2026-12-06");
  });
});
