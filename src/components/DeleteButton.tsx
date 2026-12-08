"use client";

import { useState, useTransition } from "react";

export function DeleteButton({ action }: { action: () => Promise<{ error?: string } | void> }) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  if (!confirming)
    return (
      <button type="button" className="btn-secondary w-full text-red-700" onClick={() => setConfirming(true)}>
        Delete requisition
      </button>
    );
  return (
    <div className="space-y-2 rounded-md border border-red-200 bg-red-50 p-3">
      <p className="text-sm text-red-800">Delete this requisition? It will be hidden from every list.</p>
      <div className="flex gap-2">
        <button
          type="button"
          className="btn-danger flex-1"
          disabled={pending}
          onClick={() => start(async () => setError((await action())?.error))}
        >
          {pending ? "Deleting…" : "Yes, delete"}
        </button>
        <button type="button" className="btn-secondary flex-1" onClick={() => setConfirming(false)}>Cancel</button>
      </div>
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}
