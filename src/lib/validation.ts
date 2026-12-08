import { z } from "zod";
import { CATEGORIES, CURRENCIES, FREQUENCIES, PRIORITIES, STATUSES } from "./labels";

const amount = z
  .string()
  .trim()
  .regex(/^\d{1,12}(\.\d{1,2})?$/, "Enter an amount with at most 2 decimal places.")
  .refine((v) => Number(v) > 0, "Amount must be greater than 0.");

export const requisitionFields = z.object({
  title: z.string().trim().min(1, "Title is required.").max(120, "Title must be 120 characters or fewer."),
  description: z
    .string()
    .trim()
    .min(1, "Description is required.")
    .max(2000, "Description must be 2000 characters or fewer."),
  amount,
  currency: z.enum(CURRENCIES as [string, ...string[]], { message: "Choose a currency." }),
  category: z.enum(CATEGORIES as [string, ...string[]], { message: "Choose a category." }),
  priority: z.enum(PRIORITIES as [string, ...string[]], { message: "Choose a priority." }),
});

export const repeatFields = z
  .object({
    repeat: z.enum(["NONE", ...FREQUENCIES] as [string, ...string[]]).default("NONE"),
    endType: z.enum(["DATE", "COUNT"]).optional(),
    endDate: z.string().optional(),
    repeatCount: z.string().optional(),
  })
  .superRefine((v, ctx) => {
    if (v.repeat === "NONE") return;
    if (v.endType === "DATE") {
      if (!v.endDate || !/^\d{4}-\d{2}-\d{2}$/.test(v.endDate))
        ctx.addIssue({ code: "custom", path: ["endDate"], message: "Pick an end date." });
    } else if (v.endType === "COUNT") {
      const n = Number(v.repeatCount);
      if (!Number.isInteger(n) || n < 1 || n > 520)
        ctx.addIssue({ code: "custom", path: ["repeatCount"], message: "Enter a number of repeats from 1 to 520." });
    } else {
      ctx.addIssue({ code: "custom", path: ["endType"], message: "Choose an end date or a number of repeats." });
    }
  });

export const createRequisitionSchema = requisitionFields.and(repeatFields);

export const statusChangeSchema = z.object({
  toStatus: z.enum(STATUSES as [string, ...string[]], { message: "Choose a status." }),
  note: z.string().trim().min(1, "A note is required.").max(1000, "Note must be 1000 characters or fewer."),
});

export type RequisitionInput = z.input<typeof requisitionFields>;
export type CreateRequisitionInput = z.input<typeof createRequisitionSchema>;

export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
