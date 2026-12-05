import { addDays, dayLabel, monthStart } from "./dates";

describe("dates", () => {
  it("adds days across month and year ends", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2024-03-01", -1)).toBe("2024-02-29");
  });
  it("finds the first of the month", () => {
    expect(monthStart("2026-12-05")).toBe("2026-12-01");
  });
  it("labels days", () => {
    expect(dayLabel("2026-12-05", "2026-12-05")).toBe("Today");
    expect(dayLabel("2026-12-04", "2026-12-05")).toBe("Yesterday");
    expect(dayLabel("2026-12-02", "2026-12-05")).toBe("Wed, 02 Dec 2026");
  });
});
