import { Prisma, type RecurringSeries } from "@prisma/client";
import { prisma } from "../db";
import { AppError, notFound } from "../errors";
import { formatDate } from "../labels";
import { occurrenceDate, utcDay } from "../dates";
import { canManageSeries, type Actor } from "../permissions";

type SeriesLimits = Pick<RecurringSeries, "anchorDate" | "frequency" | "endDate" | "maxRepeats">;

/** True when occurrence k falls outside the series' end date or repeat count. */
export function isBeyondEnd(s: SeriesLimits, k: number): boolean {
  if (s.maxRepeats != null && k > s.maxRepeats) return true;
  if (s.endDate && occurrenceDate(s.anchorDate, s.frequency, k) > utcDay(s.endDate)) return true;
  return false;
}

export type GenerateResult = {
  runDate: string;
  created: { id: string; seriesId: string; occurrence: number; dueDate: string; title: string }[];
  completed: string[];
  skipped: number;
};

class AlreadyClaimed extends Error {}

/**
 * Create every requisition that is due on or before the run date.
 *
 * Safe to run any number of times: each occurrence is claimed by moving the series' nextOccurrence
 * forward in the same transaction that inserts the copy, and the database's unique
 * (seriesId, occurrenceNumber) constraint refuses a second copy even if two runs overlap.
 */
export async function generateRecurring(runDateInput: Date = new Date()): Promise<GenerateResult> {
  const runDate = utcDay(runDateInput);
  const result: GenerateResult = { runDate: formatDate(runDate), created: [], completed: [], skipped: 0 };

  const due = await prisma.recurringSeries.findMany({
    where: { status: "ACTIVE", nextRunDate: { lte: runDate } },
    orderBy: { nextRunDate: "asc" },
  });

  for (const s of due) {
    const original = await prisma.requisition.findFirst({ where: { seriesId: s.id, occurrenceNumber: 0 } });
    if (!original) continue;

    let k = s.nextOccurrence;
    // Catch up on every missed occurrence up to the run date.
    while (true) {
      if (isBeyondEnd(s, k)) {
        const done = await prisma.recurringSeries.updateMany({
          where: { id: s.id, status: "ACTIVE" },
          data: { status: "COMPLETED" },
        });
        if (done.count) result.completed.push(s.id);
        break;
      }
      const dueDate = occurrenceDate(s.anchorDate, s.frequency, k);
      if (dueDate > runDate) break;

      try {
        const created = await prisma.$transaction(async (tx) => {
          const claim = await tx.recurringSeries.updateMany({
            where: { id: s.id, status: "ACTIVE", nextOccurrence: k },
            data: {
              nextOccurrence: k + 1,
              nextRunDate: occurrenceDate(s.anchorDate, s.frequency, k + 1),
              generatedCount: { increment: 1 },
            },
          });
          if (claim.count !== 1) throw new AlreadyClaimed();
          const copy = await tx.requisition.create({
            data: {
              title: original.title,
              description: original.description,
              amount: original.amount,
              currency: original.currency,
              category: original.category,
              priority: original.priority,
              priorityRank: original.priorityRank,
              status: "PENDING",
              createdById: s.ownerId,
              seriesId: s.id,
              occurrenceNumber: k,
              scheduledFor: dueDate,
            },
          });
          await tx.activityLog.create({
            data: {
              requisitionId: copy.id,
              actorId: null,
              action: "CREATED",
              toStatus: "PENDING",
              note: `Generated from series (occurrence ${k}, due ${formatDate(dueDate)})`,
            },
          });
          return copy;
        });
        result.created.push({
          id: created.id,
          seriesId: s.id,
          occurrence: k,
          dueDate: formatDate(dueDate),
          title: created.title,
        });
        k += 1;
      } catch (e) {
        const duplicate = e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
        if (!(e instanceof AlreadyClaimed) && !duplicate) throw e;
        // Another run got there first, or the series was paused/stopped meanwhile: re-read and carry on.
        result.skipped += 1;
        const fresh = await prisma.recurringSeries.findUnique({ where: { id: s.id } });
        if (!fresh || fresh.status !== "ACTIVE" || fresh.nextOccurrence <= k) break;
        k = fresh.nextOccurrence;
      }
    }
  }
  return result;
}

async function loadSeriesForUser(user: Actor, seriesId: string) {
  const s = await prisma.recurringSeries.findUnique({ where: { id: seriesId } });
  if (!s || !canManageSeries(user, s)) throw notFound("Series");
  const original = await prisma.requisition.findFirst({ where: { seriesId, occurrenceNumber: 0 } });
  if (!original) throw notFound("Series");
  return { s, original };
}

export async function getSeriesForUser(user: Actor, seriesId: string) {
  const { s } = await loadSeriesForUser(user, seriesId);
  const requisitions = await prisma.requisition.findMany({
    where: { seriesId, deletedAt: null },
    orderBy: { occurrenceNumber: "asc" },
    include: { createdBy: { select: { name: true } } },
  });
  const owner = await prisma.user.findUniqueOrThrow({ where: { id: s.ownerId }, select: { name: true } });
  return { series: s, owner, requisitions };
}

/** Pausing, resuming and stopping change only the series row; existing requisitions are untouched. */
export async function pauseSeries(user: Actor, seriesId: string) {
  const { s, original } = await loadSeriesForUser(user, seriesId);
  if (s.status !== "ACTIVE") throw new AppError("Only an active series can be paused.");
  await prisma.$transaction([
    prisma.recurringSeries.update({ where: { id: s.id }, data: { status: "PAUSED", pausedAt: new Date() } }),
    prisma.activityLog.create({ data: { requisitionId: original.id, actorId: user.id, action: "SERIES_PAUSED" } }),
  ]);
}

/** Resuming skips the dates missed while paused: the next copy is the first one due on or after today. */
export async function resumeSeries(user: Actor, seriesId: string, today: Date = new Date()) {
  const { s, original } = await loadSeriesForUser(user, seriesId);
  if (s.status !== "PAUSED") throw new AppError("Only a paused series can be resumed.");
  const day = utcDay(today);
  let k = s.nextOccurrence;
  while (occurrenceDate(s.anchorDate, s.frequency, k) < day) k += 1;
  const finished = isBeyondEnd(s, k);
  await prisma.$transaction([
    prisma.recurringSeries.update({
      where: { id: s.id },
      data: {
        status: finished ? "COMPLETED" : "ACTIVE",
        pausedAt: null,
        nextOccurrence: k,
        nextRunDate: occurrenceDate(s.anchorDate, s.frequency, k),
      },
    }),
    prisma.activityLog.create({
      data: {
        requisitionId: original.id,
        actorId: user.id,
        action: "SERIES_RESUMED",
        note: finished ? "Series had already reached its end, so it is now completed." : null,
      },
    }),
  ]);
}

export async function stopSeries(user: Actor, seriesId: string) {
  const { s, original } = await loadSeriesForUser(user, seriesId);
  if (s.status !== "ACTIVE" && s.status !== "PAUSED")
    throw new AppError("This series has already ended.");
  await prisma.$transaction([
    prisma.recurringSeries.update({ where: { id: s.id }, data: { status: "STOPPED", stoppedAt: new Date() } }),
    prisma.activityLog.create({ data: { requisitionId: original.id, actorId: user.id, action: "SERIES_STOPPED" } }),
  ]);
}
