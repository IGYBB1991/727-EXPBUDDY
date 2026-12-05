import { formatDate, formatMoney, todayInSingapore } from "./format";

describe("formatMoney", () => {
  it("shows S$ with thousands and two decimals", () => {
    expect(formatMoney(1234.5)).toBe("S$1,234.50");
    expect(formatMoney("0")).toBe("S$0.00");
    expect(formatMoney(-12)).toBe("-S$12.00");
  });
});

describe("formatDate", () => {
  it("uses DD MMM YYYY", () => {
    expect(formatDate("2026-12-05")).toBe("05 Dec 2026");
    expect(formatDate("2027-01-31")).toBe("31 Jan 2027");
  });
});

describe("todayInSingapore", () => {
  it("uses Singapore time, not the device's", () => {
    // 4:30pm UTC on 31 Dec is already 1 Jan in Singapore.
    expect(todayInSingapore(new Date("2026-12-31T16:30:00Z"))).toBe("2027-01-01");
    expect(todayInSingapore(new Date("2026-12-31T15:59:00Z"))).toBe("2026-12-31");
  });
});
