"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import type { FormState } from "@/app/actions/requisitions";
import { CATEGORIES, CATEGORY_LABELS, CURRENCIES, FREQUENCIES, FREQUENCY_LABELS, PRIORITIES, PRIORITY_LABELS } from "@/lib/labels";

type Values = Partial<Record<"title" | "description" | "amount" | "currency" | "category" | "priority", string>>;

export function RequisitionForm({
  action,
  initial = {},
  mode,
  cancelHref,
  minEndDate,
}: {
  action: (prev: FormState, form: FormData) => Promise<FormState>;
  initial?: Values;
  mode: "create" | "edit";
  cancelHref: string;
  minEndDate?: string;
}) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(action, {});
  const v = { ...initial, ...state.values } as Record<string, string | undefined>;
  const err = state.fields ?? {};
  const [repeat, setRepeat] = useState(v.repeat ?? "NONE");
  const [endType, setEndType] = useState(v.endType ?? "COUNT");

  return (
    <form action={formAction} className="card space-y-5 p-6" noValidate>
      {state.error && (
        <div role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-800">{state.error}</div>
      )}

      <div>
        <label htmlFor="title" className="label">Title</label>
        <input id="title" name="title" maxLength={120} required defaultValue={v.title} className="input" />
        {err.title && <p className="field-error">{err.title}</p>}
      </div>

      <div>
        <label htmlFor="description" className="label">Description</label>
        <textarea id="description" name="description" rows={4} maxLength={2000} required defaultValue={v.description} className="input" />
        {err.description && <p className="field-error">{err.description}</p>}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="amount" className="label">Amount</label>
          <input id="amount" name="amount" inputMode="decimal" placeholder="0.00" required defaultValue={v.amount} className="input" />
          {err.amount && <p className="field-error">{err.amount}</p>}
        </div>
        <div>
          <label htmlFor="currency" className="label">Currency</label>
          <select id="currency" name="currency" defaultValue={v.currency ?? "NGN"} className="input">
            {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          {err.currency && <p className="field-error">{err.currency}</p>}
        </div>
        <div>
          <label htmlFor="category" className="label">Category</label>
          <select id="category" name="category" defaultValue={v.category ?? ""} className="input">
            <option value="" disabled>Choose…</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}
          </select>
          {err.category && <p className="field-error">{err.category}</p>}
        </div>
        <div>
          <label htmlFor="priority" className="label">Priority</label>
          <select id="priority" name="priority" defaultValue={v.priority ?? "MEDIUM"} className="input">
            {PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>)}
          </select>
          {err.priority && <p className="field-error">{err.priority}</p>}
        </div>
      </div>

      {mode === "create" && (
        <fieldset className="rounded-md border border-slate-200 p-4">
          <legend className="px-1 text-sm font-medium text-slate-700">Repeat</legend>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="repeat" className="label">Repeat</label>
              <select id="repeat" name="repeat" value={repeat} onChange={(e) => setRepeat(e.target.value)} className="input">
                <option value="NONE">None</option>
                {FREQUENCIES.map((f) => <option key={f} value={f}>{FREQUENCY_LABELS[f]}</option>)}
              </select>
            </div>
            {repeat !== "NONE" && (
              <>
                <div>
                  <span className="label">Ends</span>
                  <div className="flex gap-4 pt-2 text-sm">
                    <label className="flex items-center gap-1">
                      <input type="radio" name="endType" value="COUNT" checked={endType === "COUNT"} onChange={() => setEndType("COUNT")} />
                      After a number of repeats
                    </label>
                    <label className="flex items-center gap-1">
                      <input type="radio" name="endType" value="DATE" checked={endType === "DATE"} onChange={() => setEndType("DATE")} />
                      On a date
                    </label>
                  </div>
                  {err.endType && <p className="field-error">{err.endType}</p>}
                </div>
                <div>
                  {endType === "COUNT" ? (
                    <>
                      <label htmlFor="repeatCount" className="label">Number of repeats</label>
                      <input id="repeatCount" name="repeatCount" type="number" min={1} max={520} defaultValue={v.repeatCount ?? "3"} className="input" />
                      {err.repeatCount && <p className="field-error">{err.repeatCount}</p>}
                    </>
                  ) : (
                    <>
                      <label htmlFor="endDate" className="label">End date</label>
                      <input id="endDate" name="endDate" type="date" min={minEndDate} defaultValue={v.endDate} className="input" />
                      {err.endDate && <p className="field-error">{err.endDate}</p>}
                    </>
                  )}
                </div>
              </>
            )}
          </div>
          {repeat !== "NONE" && (
            <p className="mt-3 text-xs text-slate-500">
              This requisition is the original. Each copy is created as a new Pending requisition on schedule
              {endType === "COUNT" ? ", and the number of repeats does not count the original." : ", up to and including the end date."}
            </p>
          )}
        </fieldset>
      )}

      <div className="flex justify-end gap-2">
        <Link href={cancelHref} className="btn-secondary">Cancel</Link>
        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? "Saving…" : mode === "create" ? "Create requisition" : "Save changes"}
        </button>
      </div>
    </form>
  );
}
