import type { Transaction } from "@/features/transactions/model";
import { csvCell, exportFileName, toCsv } from "./csv";

const txn = (over: Partial<Transaction>): Transaction =>
  ({
    id: "t",
    user_id: "u",
    category_id: "food",
    payment_method_id: null,
    txn_date: "2026-12-05",
    amount: 12.5,
    note: null,
    recurring_rule_id: null,
    created_at: "",
    updated_at: "",
    ...over,
  }) as Transaction;

describe("csvCell", () => {
  it("quotes commas, quotes and new lines", () => {
    expect(csvCell("plain")).toBe("plain");
    expect(csvCell("a, b")).toBe('"a, b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell("two\nlines")).toBe('"two\nlines"');
  });

  it("stops a note being run as a spreadsheet formula", () => {
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell("-5 refund")).toBe("'-5 refund");
  });
});

describe("toCsv", () => {
  it("writes one line per expense with names, two decimals and a recurring flag", () => {
    const csv = toCsv(
      [
        txn({ note: "Kopi, kaya toast", payment_method_id: "cash" }),
        txn({ txn_date: "2026-12-01", amount: 2500, category_id: "rent", recurring_rule_id: "r" }),
      ],
      [
        { id: "food", name: "Food & Dining" },
        { id: "rent", name: "Housing" },
      ],
      [{ id: "cash", name: "Cash" }],
    );
    expect(csv.startsWith("﻿")).toBe(true);
    expect(csv.slice(1).split("\r\n")).toEqual([
      "Date,Amount (SGD),Category,Payment method,Note,Recurring",
      '2026-12-05,12.50,Food & Dining,Cash,"Kopi, kaya toast",',
      "2026-12-01,2500.00,Housing,,,Yes",
      "",
    ]);
  });
});

describe("exportFileName", () => {
  it("names the file after the range", () => {
    expect(exportFileName("2026-12-05", "", "")).toBe("expbuddy-all-2026-12-05.csv");
    expect(exportFileName("2026-12-05", "2026-11-01", "2026-11-30")).toBe(
      "expbuddy-2026-11-01-to-2026-11-30.csv",
    );
    expect(exportFileName("2026-12-05", "2026-11-01", "")).toBe("expbuddy-2026-11-01-to-2026-12-05.csv");
  });
});
