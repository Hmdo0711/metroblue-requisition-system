import Link from "next/link";
import { notFound } from "next/navigation";
import { seriesAction } from "@/app/actions/requisitions";
import { PriorityText, SeriesStatusBadge, StatusBadge } from "@/components/Badges";
import { SeriesControls } from "@/components/SeriesControls";
import { occurrenceDate } from "@/lib/dates";
import { AppError } from "@/lib/errors";
import { formatAmount, formatDate, formatDateTime, FREQUENCY_LABELS } from "@/lib/labels";
import { requireUser } from "@/lib/session";
import { getSeriesForUser, isBeyondEnd } from "@/lib/services/recurring";

export default async function SeriesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const { series: s, owner, requisitions } = await getSeriesForUser(user, id).catch((e) => {
    if (e instanceof AppError && e.code === "NOT_FOUND") notFound();
    throw e;
  });
  const original = requisitions.find((r) => r.occurrenceNumber === 0);
  const willRun = s.status === "ACTIVE" && !isBeyondEnd(s, s.nextOccurrence);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/requisitions" className="text-sm text-blue-700 hover:underline">← Back to list</Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold">Series: {original?.title ?? "Recurring requisition"}</h1>
          <SeriesStatusBadge status={s.status} />
        </div>
        <p className="mt-1 text-sm text-slate-500">Owned by {owner.name} · started {formatDate(s.anchorDate)}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card overflow-x-auto lg:col-span-2">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-slate-600">
              <tr>
                <th className="px-4 py-3 font-medium">#</th>
                <th className="px-4 py-3 font-medium">Due date</th>
                <th className="px-4 py-3 font-medium">Title</th>
                <th className="px-4 py-3 text-right font-medium">Amount</th>
                <th className="px-4 py-3 font-medium">Priority</th>
                <th className="px-4 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {requisitions.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 text-slate-500">{r.occurrenceNumber === 0 ? "Original" : r.occurrenceNumber}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{r.scheduledFor ? formatDate(r.scheduledFor) : "—"}</td>
                  <td className="px-4 py-3"><Link href={`/requisitions/${r.id}`} className="text-blue-800 hover:underline">{r.title}</Link></td>
                  <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums">{formatAmount(r.amount, r.currency)}</td>
                  <td className="px-4 py-3"><PriorityText priority={r.priority} /></td>
                  <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                </tr>
              ))}
              {requisitions.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500">All requisitions in this series were deleted.</td></tr>
              )}
            </tbody>
          </table>
        </section>

        <aside className="card space-y-4 p-6">
          <h2 className="text-lg font-semibold">Schedule</h2>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-slate-500">Repeats</dt><dd>{FREQUENCY_LABELS[s.frequency]}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Ends</dt><dd>{s.endDate ? `On ${formatDate(s.endDate)}` : `After ${s.maxRepeats} repeat${s.maxRepeats === 1 ? "" : "s"}`}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Copies created</dt><dd>{s.generatedCount}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Next due</dt><dd>{willRun ? formatDate(occurrenceDate(s.anchorDate, s.frequency, s.nextOccurrence)) : "—"}</dd></div>
            {s.pausedAt && <div className="flex justify-between"><dt className="text-slate-500">Paused</dt><dd>{formatDateTime(s.pausedAt)}</dd></div>}
            {s.stoppedAt && <div className="flex justify-between"><dt className="text-slate-500">Stopped</dt><dd>{formatDateTime(s.stoppedAt)}</dd></div>}
          </dl>
          <SeriesControls action={seriesAction.bind(null, s.id)} status={s.status} />
        </aside>
      </div>
    </div>
  );
}
