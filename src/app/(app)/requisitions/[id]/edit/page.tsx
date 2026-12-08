import { notFound, redirect } from "next/navigation";
import { updateRequisitionAction } from "@/app/actions/requisitions";
import { RequisitionForm } from "@/components/RequisitionForm";
import { AppError } from "@/lib/errors";
import { canEdit } from "@/lib/permissions";
import { requireUser } from "@/lib/session";
import { getRequisitionForUser } from "@/lib/services/requisitions";

export default async function EditRequisitionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const r = await getRequisitionForUser(user, id).catch((e) => {
    if (e instanceof AppError && e.code === "NOT_FOUND") notFound();
    throw e;
  });
  if (!canEdit(user, r)) redirect(`/requisitions/${id}`);
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-4 text-2xl font-semibold">Edit requisition</h1>
      <RequisitionForm
        mode="edit"
        action={updateRequisitionAction.bind(null, id)}
        cancelHref={`/requisitions/${id}`}
        initial={{
          title: r.title,
          description: r.description,
          amount: r.amount.toFixed(2),
          currency: r.currency,
          category: r.category,
          priority: r.priority,
        }}
      />
    </div>
  );
}
