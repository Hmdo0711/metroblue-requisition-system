import type { Priority, SeriesStatus, Status } from "@prisma/client";
import { PRIORITY_LABELS, SERIES_STATUS_LABELS, STATUS_LABELS } from "@/lib/labels";

const statusStyles: Record<Status, string> = {
  PENDING: "bg-amber-100 text-amber-800",
  UNDER_REVIEW: "bg-sky-100 text-sky-800",
  APPROVED: "bg-green-100 text-green-800",
  REJECTED: "bg-red-100 text-red-800",
};

const priorityStyles: Record<Priority, string> = {
  LOW: "text-slate-600",
  MEDIUM: "text-slate-800",
  HIGH: "text-orange-700 font-medium",
  URGENT: "text-red-700 font-semibold",
};

const seriesStyles: Record<SeriesStatus, string> = {
  ACTIVE: "bg-green-100 text-green-800",
  PAUSED: "bg-amber-100 text-amber-800",
  STOPPED: "bg-slate-200 text-slate-700",
  COMPLETED: "bg-blue-100 text-blue-800",
};

const pill = "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap";

export const StatusBadge = ({ status }: { status: Status }) => (
  <span className={`${pill} ${statusStyles[status]}`}>{STATUS_LABELS[status]}</span>
);

export const PriorityText = ({ priority }: { priority: Priority }) => (
  <span className={priorityStyles[priority]}>{PRIORITY_LABELS[priority]}</span>
);

export const RecurringBadge = () => (
  <span className={`${pill} bg-violet-100 text-violet-800`} title="Part of a recurring series">↻ Recurring</span>
);

export const SeriesStatusBadge = ({ status }: { status: SeriesStatus }) => (
  <span className={`${pill} ${seriesStyles[status]}`}>{SERIES_STATUS_LABELS[status]}</span>
);
