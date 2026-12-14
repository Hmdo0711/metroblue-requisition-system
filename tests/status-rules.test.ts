import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { changeStatus, updateRequisition } from "@/lib/services/requisitions";
import { baseInput, makeUsers, newRequisition, resetDb } from "./helpers";

let u: Awaited<ReturnType<typeof makeUsers>>;
beforeEach(async () => {
  await resetDb();
  u = await makeUsers();
});

describe("status rules", () => {
  it("a new requisition starts as Pending with a CREATED event", async () => {
    const r = await newRequisition(u.staffA);
    expect(r.status).toBe("PENDING");
    const logs = await prisma.activityLog.findMany({ where: { requisitionId: r.id } });
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ action: "CREATED", actorId: u.staffA.id });
  });

  it("allowed transitions succeed and record who, when, from, to and the note", async () => {
    const r = await newRequisition(u.staffA);
    await changeStatus(u.admin, r.id, { toStatus: "UNDER_REVIEW", note: "Checking budget" });
    const approved = await changeStatus(u.admin, r.id, { toStatus: "APPROVED", note: "Within budget" });
    expect(approved.status).toBe("APPROVED");

    const logs = await prisma.activityLog.findMany({
      where: { requisitionId: r.id, action: "STATUS_CHANGED" },
      orderBy: { createdAt: "asc" },
    });
    expect(logs.map((l) => [l.fromStatus, l.toStatus, l.note, l.actorId])).toEqual([
      ["PENDING", "UNDER_REVIEW", "Checking budget", u.admin.id],
      ["UNDER_REVIEW", "APPROVED", "Within budget", u.admin.id],
    ]);
    expect(logs.every((l) => l.createdAt instanceof Date)).toBe(true);
  });

  it("Pending can be approved directly (demo check 1) and a note is required", async () => {
    const r = await newRequisition(u.staffA);
    await expect(changeStatus(u.admin, r.id, { toStatus: "APPROVED", note: "  " })).rejects.toThrow(/fix/);
    const done = await changeStatus(u.admin, r.id, { toStatus: "APPROVED", note: "OK" });
    expect(done.status).toBe("APPROVED");
  });

  it("Approved and Rejected are final: no further status changes and no edits", async () => {
    const a = await newRequisition(u.staffA);
    await changeStatus(u.admin, a.id, { toStatus: "APPROVED", note: "ok" });
    await expect(changeStatus(u.admin, a.id, { toStatus: "REJECTED", note: "changed mind" })).rejects.toThrow(/final/);
    await expect(updateRequisition(u.staffA, a.id, { ...baseInput, title: "New title" })).rejects.toThrow(/no longer be edited/);

    const r = await newRequisition(u.staffA);
    await changeStatus(u.admin, r.id, { toStatus: "REJECTED", note: "no budget" });
    await expect(changeStatus(u.admin, r.id, { toStatus: "UNDER_REVIEW", note: "again" })).rejects.toThrow(/final/);
    await expect(updateRequisition(u.staffA, r.id, { ...baseInput, amount: "1" })).rejects.toThrow(/no longer be edited/);
  });

  it("Under Review cannot go back to Pending", async () => {
    const r = await newRequisition(u.staffA);
    await changeStatus(u.admin, r.id, { toStatus: "UNDER_REVIEW", note: "looking" });
    await expect(changeStatus(u.admin, r.id, { toStatus: "PENDING", note: "back" })).rejects.toThrow(/Cannot move/);
  });

  it("owners can edit while Pending or Under Review, and edits are logged with old and new values", async () => {
    const r = await newRequisition(u.staffA);
    await updateRequisition(u.staffA, r.id, { ...baseInput, amount: "30000" });
    await changeStatus(u.admin, r.id, { toStatus: "UNDER_REVIEW", note: "looking" });
    const edited = await updateRequisition(u.staffA, r.id, { ...baseInput, amount: "30000", priority: "HIGH" });
    expect(edited.priority).toBe("HIGH");
    const edits = await prisma.activityLog.findMany({ where: { requisitionId: r.id, action: "EDITED" }, orderBy: { createdAt: "asc" } });
    expect(edits.map((e) => JSON.parse(e.changes!))).toEqual([
      [{ field: "amount", from: "25000.00", to: "30000.00" }],
      [{ field: "priority", from: "Medium", to: "High" }],
    ]);
  });
});
