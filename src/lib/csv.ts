import type { Category, Currency, Priority, Status } from "@prisma/client";
import { CATEGORY_LABELS, PRIORITY_LABELS, STATUS_LABELS } from "./labels";

type Row = {
  id: string;
  title: string;
  description: string;
  amount: { toFixed(n: number): string };
  currency: Currency;
  category: Category;
  priority: Priority;
  status: Status;
  seriesId: string | null;
  createdAt: Date;
  createdBy: { name: string };
};

export const CSV_HEADERS = [
  "ID",
  "Title",
  "Description",
  "Amount",
  "Currency",
  "Category",
  "Priority",
  "Status",
  "Requested By",
  "Created At (UTC)",
  "Recurring",
];

export function csvCell(v: string): string {
  // Neutralise spreadsheet formulas, then quote if needed.
  const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function toCsv(rows: Row[]): string {
  const lines = [CSV_HEADERS.join(",")];
  for (const r of rows) {
    lines.push(
      [
        r.id,
        r.title,
        r.description,
        r.amount.toFixed(2),
        r.currency,
        CATEGORY_LABELS[r.category],
        PRIORITY_LABELS[r.priority],
        STATUS_LABELS[r.status],
        r.createdBy.name,
        r.createdAt.toISOString().slice(0, 16).replace("T", " "),
        r.seriesId ? "Yes" : "No",
      ]
        .map(csvCell)
        .join(","),
    );
  }
  return "﻿" + lines.join("\r\n") + "\r\n";
}
