import { Prisma, type Category, type Currency, type Frequency, type Priority, type Status } from "@prisma/client";
import { prisma } from "../db";
import { AppError, notFound } from "../errors";
import { occurrenceDate, parseDay, utcDay } from "../dates";
import { CATEGORY_LABELS, PRIORITY_LABELS, PRIORITY_RANK } from "../labels";
import { canDelete, canEdit, canView, FINAL_STATUSES, isAdmin, TRANSITIONS, type Actor } from "../permissions";
import {
  createRequisitionSchema,
  fieldErrors,
  requisitionFields,
  statusChangeSchema,
  type CreateRequisitionInput,
  type RequisitionInput,
} from "../validation";

/** Rows a user may see: staff see only their own; nobody sees deleted rows. */
export function visibleWhere(user: Actor): Prisma.RequisitionWhereInput {
  return isAdmin(user) ? { deletedAt: null } : { deletedAt: null, createdById: user.id };
}

/** Load a requisition the user may see, or throw "not found" (so its existence is not leaked). */
export async function getRequisitionForUser(user: Actor, id: string) {
  const r = await prisma.requisition.findFirst({
    where: { id, ...visibleWhere(user) },
    include: {
      createdBy: { select: { id: true, name: true, email: true } },
      series: true,
      activities: { orderBy: [{ createdAt: "asc" }, { id: "asc" }], include: { actor: { select: { name: true } } } },
    },
  });
  if (!r || !canView(user, r)) throw notFound();
  return r;
}

export async function createRequisition(user: Actor, input: CreateRequisitionInput, today: Date = new Date()) {
  const parsed = createRequisitionSchema.safeParse(input);
  if (!parsed.success) throw new AppError("Please fix the highlighted fields.", "INVALID", fieldErrors(parsed.error));
  const v = parsed.data;
  const anchor = utcDay(today);

  let seriesData: Prisma.RecurringSeriesCreateWithoutRequisitionsInput | null = null;
  if (v.repeat !== "NONE") {
    const frequency = v.repeat as Frequency;
    const endDate = v.endType === "DATE" ? parseDay(v.endDate) : null;
    if (v.endType === "DATE" && (!endDate || endDate <= anchor))
      throw new AppError("Please fix the highlighted fields.", "INVALID", { endDate: "End date must be after today." });
    seriesData = {
      owner: { connect: { id: user.id } },
      frequency,
      anchorDate: anchor,
      endDate,
      maxRepeats: v.endType === "COUNT" ? Number(v.repeatCount) : null,
      nextOccurrence: 1,
      nextRunDate: occurrenceDate(anchor, frequency, 1),
    };
  }

  return prisma.$transaction(async (tx) => {
    const series = seriesData ? await tx.recurringSeries.create({ data: seriesData }) : null;
    const created = await tx.requisition.create({
      data: {
        title: v.title,
        description: v.description,
        amount: new Prisma.Decimal(v.amount),
        currency: v.currency as Currency,
        category: v.category as Category,
        priority: v.priority as Priority,
        priorityRank: PRIORITY_RANK[v.priority as Priority],
        status: "PENDING",
        createdById: user.id,
        seriesId: series?.id ?? null,
        occurrenceNumber: series ? 0 : null,
        scheduledFor: series ? anchor : null,
      },
    });
    await tx.activityLog.create({
      data: {
        requisitionId: created.id,
        actorId: user.id,
        action: "CREATED",
        toStatus: "PENDING",
        note: series ? `Created with repeat: ${series.frequency.toLowerCase()}` : null,
      },
    });
    return created;
  });
}

const EDITABLE_FIELDS = ["title", "description", "amount", "currency", "category", "priority"] as const;

function display(field: (typeof EDITABLE_FIELDS)[number], value: unknown): string {
  if (field === "category") return CATEGORY_LABELS[value as Category];
  if (field === "priority") return PRIORITY_LABELS[value as Priority];
  if (field === "amount") return new Prisma.Decimal(String(value)).toFixed(2);
  return String(value);
}

export async function updateRequisition(user: Actor, id: string, input: RequisitionInput) {
  const parsed = requisitionFields.safeParse(input);
  if (!parsed.success) throw new AppError("Please fix the highlighted fields.", "INVALID", fieldErrors(parsed.error));
  const v = parsed.data;

  return prisma.$transaction(async (tx) => {
    const r = await tx.requisition.findFirst({ where: { id, ...visibleWhere(user) } });
    if (!r) throw notFound();
    if (FINAL_STATUSES.includes(r.status))
      throw new AppError("Approved and rejected requisitions can no longer be edited.", "FORBIDDEN");
    if (!canEdit(user, r)) throw new AppError("You can only edit your own requisitions.", "FORBIDDEN");

    const changes: { field: string; from: string; to: string }[] = [];
    for (const f of EDITABLE_FIELDS) {
      const before = display(f, f === "amount" ? r.amount : r[f]);
      const after = display(f, v[f]);
      if (before !== after) changes.push({ field: f, from: before, to: after });
    }
    if (changes.length === 0) return r;

    // Guard against a status change that landed between the read and the write.
    const res = await tx.requisition.updateMany({
      where: { id, status: { in: ["PENDING", "UNDER_REVIEW"] } },
      data: {
        title: v.title,
        description: v.description,
        amount: new Prisma.Decimal(v.amount),
        currency: v.currency as Currency,
        category: v.category as Category,
        priority: v.priority as Priority,
        priorityRank: PRIORITY_RANK[v.priority as Priority],
      },
    });
    if (res.count !== 1) throw new AppError("This requisition was just finalised and can no longer be edited.", "CONFLICT");
    await tx.activityLog.create({
      data: { requisitionId: id, actorId: user.id, action: "EDITED", changes: JSON.stringify(changes) },
    });
    return tx.requisition.findUniqueOrThrow({ where: { id } });
  });
}

/** The single gate every status change goes through. */
export async function changeStatus(user: Actor, id: string, input: { toStatus: string; note: string }) {
  const parsed = statusChangeSchema.safeParse(input);
  if (!parsed.success) throw new AppError("Please fix the highlighted fields.", "INVALID", fieldErrors(parsed.error));
  const toStatus = parsed.data.toStatus as Status;

  return prisma.$transaction(async (tx) => {
    const r = await tx.requisition.findFirst({ where: { id, ...visibleWhere(user) } });
    if (!r) throw notFound();
    if (!isAdmin(user)) throw new AppError("Only admins can change a requisition's status.", "FORBIDDEN");
    if (r.createdById === user.id)
      throw new AppError("You cannot review, approve or reject your own requisition.", "FORBIDDEN");
    if (FINAL_STATUSES.includes(r.status))
      throw new AppError("Approved and rejected requisitions are final.", "FORBIDDEN");
    if (!TRANSITIONS[r.status].includes(toStatus))
      throw new AppError(`Cannot move a requisition from ${r.status} to ${toStatus}.`, "INVALID");

    const res = await tx.requisition.updateMany({ where: { id, status: r.status }, data: { status: toStatus } });
    if (res.count !== 1) throw new AppError("Someone else changed this requisition. Reload and try again.", "CONFLICT");
    await tx.activityLog.create({
      data: {
        requisitionId: id,
        actorId: user.id,
        action: "STATUS_CHANGED",
        fromStatus: r.status,
        toStatus,
        note: parsed.data.note,
      },
    });
    return tx.requisition.findUniqueOrThrow({ where: { id } });
  });
}

/** Admin delete. Soft delete, so timelines and series history stay intact. */
export async function deleteRequisition(user: Actor, id: string) {
  if (!canDelete(user)) throw new AppError("Only admins can delete requisitions.", "FORBIDDEN");
  const res = await prisma.requisition.updateMany({ where: { id, deletedAt: null }, data: { deletedAt: new Date() } });
  if (res.count !== 1) throw notFound();
}
