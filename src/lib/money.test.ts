import { parseAmountInput, sumAmounts, toCents } from "./money";

describe("parseAmountInput", () => {
  it.each([
    ["12", 1200],
    ["12.5", 1250],
    ["12.50", 1250],
    [".5", 50],
    ["0.01", 1],
    ["1,234.50", 123450],
    ["S$1,234.50", 123450],
    ["$8", 800],
    ["12,5", 1250],
    [" 7.20 ", 720],
  ])("reads %j as %i cents", (input, cents) => {
    expect(parseAmountInput(input)).toBe(cents);
  });

  it.each(["", "0", "0.00", "-5", "abc", "1.234", "1.2.3", ".", "1e3", "99999999999999"])(
    "rejects %j",
    (input) => {
      expect(parseAmountInput(input)).toBeNull();
    },
  );
});

describe("sums", () => {
  it("adds money without floating-point drift", () => {
    expect(sumAmounts([0.1, 0.2])).toBe(0.3);
    expect(sumAmounts(["10.10", 20.2, 0.05])).toBe(30.35);
    expect(toCents("19.99")).toBe(1999);
  });
});
