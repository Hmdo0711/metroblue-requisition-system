"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { AppError } from "@/lib/errors";
import { requireUser } from "@/lib/session";
import {
  changeStatus,
  createRequisition,
  deleteRequisition,
  updateRequisition,
} from "@/lib/services/requisitions";
import { pauseSeries, resumeSeries, stopSeries } from "@/lib/services/recurring";

export type FormState = { error?: string; fields?: Record<string, string>; values?: Record<string, string> };

const str = (f: FormData, k: string) => String(f.get(k) ?? "");

function values(form: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  form.forEach((v, k) => {
    if (typeof v === "string" && !k.startsWith("$")) out[k] = v;
  });
  return out;
}

function fail(e: unknown, form: FormData): FormState {
  if (e instanceof AppError) return { error: e.message, fields: e.fields, values: values(form) };
  console.error(e);
  return { error: "Something went wrong. Please try again.", values: values(form) };
}

const fields = (f: FormData) => ({
  title: str(f, "title"),
  description: str(f, "description"),
  amount: str(f, "amount"),
  currency: str(f, "currency"),
  category: str(f, "category"),
  priority: str(f, "priority"),
});

export async function createRequisitionAction(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  let id: string;
  try {
    const r = await createRequisition(user, {
      ...fields(form),
      repeat: str(form, "repeat") || "NONE",
      endType: (str(form, "endType") || undefined) as "DATE" | "COUNT" | undefined,
      endDate: str(form, "endDate") || undefined,
      repeatCount: str(form, "repeatCount") || undefined,
    });
    id = r.id;
  } catch (e) {
    return fail(e, form);
  }
  revalidatePath("/requisitions");
  redirect(`/requisitions/${id}`);
}

export async function updateRequisitionAction(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  try {
    await updateRequisition(user, id, fields(form));
  } catch (e) {
    return fail(e, form);
  }
  revalidatePath("/requisitions");
  redirect(`/requisitions/${id}`);
}

export async function changeStatusAction(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  try {
    await changeStatus(user, id, { toStatus: str(form, "toStatus"), note: str(form, "note") });
  } catch (e) {
    return fail(e, form);
  }
  revalidatePath(`/requisitions/${id}`);
  revalidatePath("/requisitions");
  return {};
}

export async function deleteRequisitionAction(id: string): Promise<FormState> {
  const user = await requireUser();
  try {
    await deleteRequisition(user, id);
  } catch (e) {
    return fail(e, new FormData());
  }
  revalidatePath("/requisitions");
  redirect("/requisitions?deleted=1");
}

export async function seriesAction(seriesId: string, _prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  try {
    const op = str(form, "op");
    if (op === "pause") await pauseSeries(user, seriesId);
    else if (op === "resume") await resumeSeries(user, seriesId);
    else if (op === "stop") await stopSeries(user, seriesId);
    else return { error: "Unknown action." };
  } catch (e) {
    return fail(e, form);
  }
  revalidatePath(`/series/${seriesId}`);
  revalidatePath("/requisitions");
  return {};
}
