"use client";

import type { SeriesStatus } from "@prisma/client";
import { useActionState, useState } from "react";
import type { FormState } from "@/app/actions/requisitions";

export function SeriesControls({
  action,
  status,
}: {
  action: (prev: FormState, form: FormData) => Promise<FormState>;
  status: SeriesStatus;
}) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(action, {});
  const [confirmStop, setConfirmStop] = useState(false);
  if (status === "STOPPED" || status === "COMPLETED")
    return <p className="text-sm text-slate-600">This series has ended. No more requisitions will be created.</p>;

  return (
    <form action={formAction} className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {status === "ACTIVE" && <button name="op" value="pause" disabled={pending} className="btn-secondary">Pause</button>}
        {status === "PAUSED" && <button name="op" value="resume" disabled={pending} className="btn-primary">Resume</button>}
        {!confirmStop && (
          <button type="button" onClick={() => setConfirmStop(true)} className="btn-secondary text-red-700">Stop series</button>
        )}
      </div>
      {confirmStop && (
        <div className="space-y-2 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <p>Stop this series for good? No new requisitions will be created. Requisitions that already exist will not change.</p>
          <div className="flex gap-2">
            <button name="op" value="stop" disabled={pending} className="btn-danger">Yes, stop series</button>
            <button type="button" onClick={() => setConfirmStop(false)} className="btn-secondary">Cancel</button>
          </div>
        </div>
      )}
      {state.error && <p role="alert" className="field-error">{state.error}</p>}
    </form>
  );
}
