import { createRequisitionAction } from "@/app/actions/requisitions";
import { RequisitionForm } from "@/components/RequisitionForm";
import { addDaysUTC, utcDay } from "@/lib/dates";
import { formatDate } from "@/lib/labels";

export default function NewRequisitionPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-4 text-2xl font-semibold">New requisition</h1>
      <RequisitionForm
        mode="create"
        action={createRequisitionAction}
        cancelHref="/requisitions"
        minEndDate={formatDate(addDaysUTC(utcDay(new Date()), 1))}
      />
    </div>
  );
}
