import type { Category, Currency, Frequency, Priority, SeriesStatus, Status } from "@prisma/client";

export const STATUS_LABELS: Record<Status, string> = {
  PENDING: "Pending",
  UNDER_REVIEW: "Under Review",
  APPROVED: "Approved",
  REJECTED: "Rejected",
};

export const CATEGORY_LABELS: Record<Category, string> = {
  PROCUREMENT: "Procurement",
  OPERATIONS: "Operations",
  MARKETING: "Marketing",
  TRAINING: "Training",
  OTHER: "Other",
};

export const PRIORITY_LABELS: Record<Priority, string> = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
  URGENT: "Urgent",
};

export const PRIORITY_RANK: Record<Priority, number> = { LOW: 1, MEDIUM: 2, HIGH: 3, URGENT: 4 };

export const CURRENCIES: Currency[] = ["NGN", "USD", "GBP"];

export const FREQUENCY_LABELS: Record<Frequency, string> = {
  WEEKLY: "Weekly",
  MONTHLY: "Monthly",
  QUARTERLY: "Quarterly",
};

export const SERIES_STATUS_LABELS: Record<SeriesStatus, string> = {
  ACTIVE: "Active",
  PAUSED: "Paused",
  STOPPED: "Stopped",
  COMPLETED: "Completed",
};

export const STATUSES = Object.keys(STATUS_LABELS) as Status[];
export const CATEGORIES = Object.keys(CATEGORY_LABELS) as Category[];
export const PRIORITIES = Object.keys(PRIORITY_LABELS) as Priority[];
export const FREQUENCIES = Object.keys(FREQUENCY_LABELS) as Frequency[];

const CURRENCY_SYMBOLS: Record<Currency, string> = { NGN: "₦", USD: "$", GBP: "£" };

export function formatAmount(amount: { toString(): string } | number | string, currency: Currency): string {
  const n = Number(amount.toString());
  return `${CURRENCY_SYMBOLS[currency]}${n.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function formatDateTime(d: Date): string {
  return d.toISOString().slice(0, 16).replace("T", " ") + " UTC";
}
