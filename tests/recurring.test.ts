import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { occurrenceDate } from "@/lib/dates";
import { changeStatus } from "@/lib/services/requisitions";
import { generateRecurring, pauseSeries, resumeSeries, stopSeries } from "@/lib/services/recurring";
import { day, makeUsers, newRequisition, resetDb } from "./helpers";

let u: Awaited<ReturnType<typeof makeUsers>>;
beforeEach(async () => {
  await resetDb();
  u = await makeUsers();
});

const monthly = (extra: object = {}) => ({ repeat: "MONTHLY", endType: "COUNT" as const, repeatCount: "12", ...extra });

describe("recurring requisitions", () => {
  it("creates the next requisition on its due date, as Pending, linked to the original", async () => {
    const original = await newRequisition(u.staffA, monthly(), day("2026-12-07"));
    expect(original.occurrenceNumber).toBe(0);

    expect((await generateRecurring(day("2027-01-06"))).created).toHaveLength(0); // not due yet

    const run = await generateRecurring(day("2027-01-07"));
    expect(run.created).toHaveLength(1);
    const copy = await prisma.requisition.findUniqueOrThrow({ where: { id: run.created[0].id } });
    expect(copy).toMatchObject({
      status: "PENDING",
      seriesId: original.seriesId,
      occurrenceNumber: 1,
      createdById: u.staffA.id,
      title: original.title,
      category: original.category,
    });
    expect(copy.scheduledFor?.toISOString()).toBe("2027-01-07T00:00:00.000Z");
    const log = await prisma.activityLog.findFirstOrThrow({ where: { requisitionId: copy.id } });
    expect(log).toMatchObject({ action: "CREATED", actorId: null });
  });

  it("running the command twice on the same day creates no duplicates", async () => {
    await newRequisition(u.staffA, monthly(), day("2026-12-07"));
    const first = await generateRecurring(day("2027-01-07"));
    const second = await generateRecurring(day("2027-01-07"));
    // Even two overlapping runs cannot double up.
    const [third, fourth] = await Promise.all([generateRecurring(day("2027-01-07")), generateRecurring(day("2027-01-07"))]);
    expect(first.created).toHaveLength(1);
    expect(second.created).toHaveLength(0);
    expect(third.created.length + fourth.created.length).toBe(0);
    expect(await prisma.requisition.count()).toBe(2);
  });

  it("stopping a series creates nothing more and leaves existing requisitions unchanged", async () => {
    const original = await newRequisition(u.staffA, monthly(), day("2026-12-07"));
    await generateRecurring(day("2027-01-07"));
    const copy = await prisma.requisition.findFirstOrThrow({ where: { occurrenceNumber: 1 } });
    await changeStatus(u.admin, copy.id, { toStatus: "APPROVED", note: "ok" });
    const before = await prisma.requisition.findMany({ orderBy: { id: "asc" } });

    await stopSeries(u.staffA, original.seriesId!);
    const later = await generateRecurring(day("2027-06-30"));
    expect(later.created).toHaveLength(0);

    const after = await prisma.requisition.findMany({ orderBy: { id: "asc" } });
    expect(after).toEqual(before);
    await expect(resumeSeries(u.staffA, original.seriesId!)).rejects.toThrow(/paused/);
  });

  it("a paused series creates nothing; resuming skips the dates missed while paused", async () => {
    const original = await newRequisition(u.staffA, { repeat: "WEEKLY", endType: "COUNT", repeatCount: "10" }, day("2027-01-01"));
    await pauseSeries(u.staffA, original.seriesId!);
    expect((await generateRecurring(day("2027-02-01"))).created).toHaveLength(0);

    await resumeSeries(u.staffA, original.seriesId!, day("2027-01-20"));
    const run = await generateRecurring(day("2027-01-22"));
    // Weekly from 1 Jan: 8 Jan and 15 Jan were missed while paused; 22 Jan is the first one after resuming.
    expect(run.created.map((c) => c.dueDate)).toEqual(["2027-01-22"]);
    expect(run.created[0].occurrence).toBe(3);
  });

  it("other staff cannot pause or stop someone else's series", async () => {
    const original = await newRequisition(u.staffA, monthly(), day("2026-12-07"));
    await expect(stopSeries(u.staffB, original.seriesId!)).rejects.toThrow(/not found/);
    await expect(pauseSeries(u.staffB, original.seriesId!)).rejects.toThrow(/not found/);
    await stopSeries(u.admin, original.seriesId!); // admins can manage every series
  });

  it("a series ends after its number of repeats, or after its end date", async () => {
    const byCount = await newRequisition(u.staffA, { repeat: "WEEKLY", endType: "COUNT", repeatCount: "2" }, day("2027-01-01"));
    const byDate = await newRequisition(u.staffB, { repeat: "QUARTERLY", endType: "DATE", endDate: "2027-08-01" }, day("2027-01-01"));

    const run = await generateRecurring(day("2028-01-01")); // catches up everything due
    const countCopies = run.created.filter((c) => c.seriesId === byCount.seriesId).map((c) => c.dueDate);
    const dateCopies = run.created.filter((c) => c.seriesId === byDate.seriesId).map((c) => c.dueDate);
    expect(countCopies).toEqual(["2027-01-08", "2027-01-15"]);
    expect(dateCopies).toEqual(["2027-04-01", "2027-07-01"]);

    const statuses = await prisma.recurringSeries.findMany({ select: { status: true } });
    expect(statuses.every((s) => s.status === "COMPLETED")).toBe(true);
    expect((await generateRecurring(day("2029-01-01"))).created).toHaveLength(0);
  });

  it("monthly dates are worked out from the anchor and clamp to month end", () => {
    const anchor = day("2027-01-31");
    const dates = [1, 2, 3, 13].map((k) => occurrenceDate(anchor, "MONTHLY", k).toISOString().slice(0, 10));
    expect(dates).toEqual(["2027-02-28", "2027-03-31", "2027-04-30", "2028-02-29"]);
    expect(occurrenceDate(day("2027-11-30"), "QUARTERLY", 1).toISOString().slice(0, 10)).toBe("2028-02-29");
  });

  it("rejects a recurring requisition without a valid end", async () => {
    await expect(newRequisition(u.staffA, { repeat: "MONTHLY" })).rejects.toThrow(/fix/);
    await expect(newRequisition(u.staffA, { repeat: "MONTHLY", endType: "COUNT", repeatCount: "0" })).rejects.toThrow(/fix/);
    await expect(
      newRequisition(u.staffA, { repeat: "MONTHLY", endType: "DATE", endDate: "2026-01-01" }, day("2026-12-07")),
    ).rejects.toThrow(/fix/);
  });
});
