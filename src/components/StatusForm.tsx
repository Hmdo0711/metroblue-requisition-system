"use client";

import type { Status } from "@prisma/client";
import { useActionState } from "react";
import type { FormState } from "@/app/actions/requisitions";
import { STATUS_LABELS } from "@/lib/labels";

export function StatusForm({
  action,
  options,
}: {
  action: (prev: FormState, form: FormData) => Promise<FormState>;
  options: Status[];
}) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(action, {});
  return (
    <form action={formAction} className="space-y-3" key={options.join()}>
      <div>
        <label htmlFor="toStatus" className="label">New status</label>
        <select id="toStatus" name="toStatus" defaultValue={state.values?.toStatus ?? options[0]} className="input">
          {options.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="note" className="label">Note</label>
        <textarea id="note" name="note" rows={3} required maxLength={1000} defaultValue={state.values?.note} className="input" placeholder="Why are you making this change?" />
        {state.fields?.note && <p className="field-error">{state.fields.note}</p>}
      </div>
      {state.error && !state.fields?.note && <p role="alert" className="field-error">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn-primary w-full">
        {pending ? "Saving…" : "Update status"}
      </button>
    </form>
  );
}
