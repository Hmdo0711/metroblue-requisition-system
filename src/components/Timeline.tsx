import type { ActivityAction, Status } from "@prisma/client";
import { formatDateTime, STATUS_LABELS } from "@/lib/labels";

type Entry = {
  id: string;
  action: ActivityAction;
  fromStatus: Status | null;
  toStatus: Status | null;
  note: string | null;
  changes: string | null;
  createdAt: Date;
  actor: { name: string } | null;
};

const FIELD_LABELS: Record<string, string> = {
  title: "Title",
  description: "Description",
  amount: "Amount",
  currency: "Currency",
  category: "Category",
  priority: "Priority",
};

function describe(e: Entry): string {
  switch (e.action) {
    case "CREATED":
      return "created the requisition";
    case "EDITED":
      return "edited the requisition";
    case "STATUS_CHANGED":
      return `changed status from ${e.fromStatus ? STATUS_LABELS[e.fromStatus] : "?"} to ${e.toStatus ? STATUS_LABELS[e.toStatus] : "?"}`;
    case "SERIES_PAUSED":
      return "paused the recurring series";
    case "SERIES_RESUMED":
      return "resumed the recurring series";
    case "SERIES_STOPPED":
      return "stopped the recurring series";
  }
}

const dot: Record<ActivityAction, string> = {
  CREATED: "bg-blue-600",
  EDITED: "bg-slate-500",
  STATUS_CHANGED: "bg-green-600",
  SERIES_PAUSED: "bg-amber-500",
  SERIES_RESUMED: "bg-violet-600",
  SERIES_STOPPED: "bg-red-600",
};

export function Timeline({ entries }: { entries: Entry[] }) {
  return (
    <ol className="relative ml-2 border-l border-slate-200">
      {entries.map((e) => {
        const changes: { field: string; from: string; to: string }[] = e.changes ? JSON.parse(e.changes) : [];
        return (
          <li key={e.id} className="mb-5 ml-5">
            <span className={`absolute -left-1.5 mt-1.5 h-3 w-3 rounded-full ring-4 ring-white ${dot[e.action]}`} />
            <p className="text-sm">
              <span className="font-medium">{e.actor?.name ?? "System (recurring schedule)"}</span>{" "}
              <span className="text-slate-700">{describe(e)}</span>
            </p>
            <time className="text-xs text-slate-500">{formatDateTime(e.createdAt)}</time>
            {e.note && <p className="mt-1 rounded bg-slate-50 px-2 py-1 text-sm text-slate-700">“{e.note}”</p>}
            {changes.length > 0 && (
              <ul className="mt-1 space-y-0.5 text-xs text-slate-600">
                {changes.map((c) => (
                  <li key={c.field}>
                    {FIELD_LABELS[c.field] ?? c.field}: <span className="line-through">{c.from}</span> → {c.to}
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ol>
  );
}
