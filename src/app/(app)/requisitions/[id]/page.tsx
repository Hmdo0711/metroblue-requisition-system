import Link from "next/link";
import { notFound } from "next/navigation";
import { changeStatusAction, deleteRequisitionAction } from "@/app/actions/requisitions";
import { PriorityText, RecurringBadge, SeriesStatusBadge, StatusBadge } from "@/components/Badges";
import { DeleteButton } from "@/components/DeleteButton";
import { StatusForm } from "@/components/StatusForm";
import { Timeline } from "@/components/Timeline";
import { AppError } from "@/lib/errors";
import { CATEGORY_LABELS, formatAmount, formatDate, formatDateTime, FREQUENCY_LABELS } from "@/lib/labels";
import { allowedTransitions, canDelete, canEdit, FINAL_STATUSES, isAdmin } from "@/lib/permissions";
import { requireUser } from "@/lib/session";
import { getRequisitionForUser } from "@/lib/services/requisitions";

export default async function RequisitionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const r = await getRequisitionForUser(user, id).catch((e) => {
    if (e instanceof AppError && e.code === "NOT_FOUND") notFound();
    throw e;
  });
  const transitions = allowedTransitions(user, r);
  const own = r.createdById === user.id;
  const final = FINAL_STATUSES.includes(r.status);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/requisitions" className="text-sm text-blue-700 hover:underline">← Back to list</Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold">{r.title}</h1>
          <StatusBadge status={r.status} />
          {r.seriesId && <RecurringBadge />}
        </div>
        <p className="mt-1 text-sm text-slate-500">
          Requested by {r.createdBy.name} on {formatDateTime(r.createdAt)} · ID {r.id}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="card p-6">
            <dl className="grid gap-4 sm:grid-cols-4">
              <div><dt className="text-xs text-slate-500 uppercase">Amount</dt><dd className="mt-1 font-semibold">{formatAmount(r.amount, r.currency)} <span className="text-sm font-normal text-slate-500">{r.currency}</span></dd></div>
              <div><dt className="text-xs text-slate-500 uppercase">Category</dt><dd className="mt-1">{CATEGORY_LABELS[r.category]}</dd></div>
              <div><dt className="text-xs text-slate-500 uppercase">Priority</dt><dd className="mt-1"><PriorityText priority={r.priority} /></dd></div>
              <div><dt className="text-xs text-slate-500 uppercase">Last updated</dt><dd className="mt-1 text-sm">{formatDateTime(r.updatedAt)}</dd></div>
            </dl>
            <h2 className="mt-6 text-xs text-slate-500 uppercase">Description</h2>
            <p className="mt-1 whitespace-pre-wrap">{r.description}</p>
            {canEdit(user, r) && (
              <Link href={`/requisitions/${r.id}/edit`} className="btn-secondary mt-6">Edit</Link>
            )}
            {own && final && <p className="mt-6 text-sm text-slate-500">This requisition is {r.status === "APPROVED" ? "approved" : "rejected"} and can no longer be edited.</p>}
          </section>

          <section className="card p-6">
            <h2 className="mb-4 text-lg font-semibold">Activity</h2>
            <Timeline entries={r.activities} />
          </section>
        </div>

        <aside className="space-y-6">
          {r.series && (
            <section className="card space-y-2 p-6">
              <h2 className="text-lg font-semibold">Recurring series</h2>
              <p className="text-sm text-slate-700">
                {FREQUENCY_LABELS[r.series.frequency]} · <SeriesStatusBadge status={r.series.status} />
              </p>
              <p className="text-sm text-slate-600">
                {r.occurrenceNumber === 0 ? "This is the original requisition." : `Occurrence ${r.occurrenceNumber}, due ${r.scheduledFor ? formatDate(r.scheduledFor) : "?"}.`}
              </p>
              <Link href={`/series/${r.series.id}`} className="btn-secondary w-full">View series</Link>
            </section>
          )}

          {isAdmin(user) && (
            <section className="card space-y-4 p-6">
              <h2 className="text-lg font-semibold">Admin actions</h2>
              {transitions.length > 0 ? (
                <StatusForm action={changeStatusAction.bind(null, r.id)} options={transitions} />
              ) : own ? (
                <p className="text-sm text-slate-600">You cannot review, approve or reject your own requisition. Another admin must do it.</p>
              ) : (
                <p className="text-sm text-slate-600">This requisition is final. Its status can no longer change.</p>
              )}
              {canDelete(user) && <DeleteButton action={deleteRequisitionAction.bind(null, r.id)} />}
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
