import type { Frequency } from "@prisma/client";

/** Midnight UTC of the given instant's UTC day. All schedule maths works on whole UTC days. */
export function utcDay(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

/** Parse YYYY-MM-DD as midnight UTC. Returns null if invalid. */
export function parseDay(s: string | undefined | null): Date | null {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(`${s}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s) return null;
  return d;
}

/** Add months in UTC, clamping to the last day of the month (31 Jan + 1 month = 28/29 Feb). */
export function addMonthsUTC(d: Date, months: number): Date {
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(d.getUTCDate(), lastDay)));
}

export function addDaysUTC(d: Date, days: number): Date {
  return new Date(d.getTime() + days * 86_400_000);
}

/**
 * Due date of occurrence k of a series. Always worked out from the anchor, never from the
 * previous copy, so month-end anchors stay on month end (31 Jan, 28 Feb, 31 Mar).
 */
export function occurrenceDate(anchor: Date, frequency: Frequency, k: number): Date {
  const a = utcDay(anchor);
  switch (frequency) {
    case "WEEKLY":
      return addDaysUTC(a, 7 * k);
    case "MONTHLY":
      return addMonthsUTC(a, k);
    case "QUARTERLY":
      return addMonthsUTC(a, 3 * k);
  }
}
