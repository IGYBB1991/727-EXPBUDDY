// Builds the CSV export. Pure, so it's tested without a database.
import type { Category, PaymentMethod } from "@/features/categories/api";
import type { Transaction } from "@/features/transactions/model";

export const CSV_HEADER = ["Date", "Amount (SGD)", "Category", "Payment method", "Note", "Recurring"];

/** Quotes a value when it needs it, and stops spreadsheets running it as a formula. */
export function csvCell(value: string): string {
  let text = value;
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(
  rows: Transaction[],
  categories: Pick<Category, "id" | "name">[],
  methods: Pick<PaymentMethod, "id" | "name">[],
): string {
  const categoryName = new Map(categories.map((c) => [c.id, c.name]));
  const methodName = new Map(methods.map((m) => [m.id, m.name]));
  const lines = [CSV_HEADER.join(",")];
  for (const t of rows) {
    lines.push(
      [
        t.txn_date,
        Number(t.amount).toFixed(2),
        categoryName.get(t.category_id) ?? "",
        t.payment_method_id ? (methodName.get(t.payment_method_id) ?? "") : "",
        t.note ?? "",
        t.recurring_rule_id ? "Yes" : "",
      ]
        .map(csvCell)
        .join(","),
    );
  }
  // The byte-order mark makes Excel read it as UTF-8 (emoji, accents); CRLF line ends.
  return "﻿" + lines.join("\r\n") + "\r\n";
}

export function exportFileName(today: string, from: string, to: string) {
  if (from || to) return `expbuddy-${from || "start"}-to-${to || today}.csv`;
  return `expbuddy-all-${today}.csv`;
}
