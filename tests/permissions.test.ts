import { beforeEach, describe, expect, it } from "vitest";
import { changeStatus, deleteRequisition, getRequisitionForUser, updateRequisition } from "@/lib/services/requisitions";
import { listRequisitions, parseFilters, summaryCounts } from "@/lib/services/query";
import { baseInput, makeUsers, newRequisition, resetDb } from "./helpers";

let u: Awaited<ReturnType<typeof makeUsers>>;
beforeEach(async () => {
  await resetDb();
  u = await makeUsers();
});

describe("permissions", () => {
  it("staff cannot change any status, not even on their own requisition", async () => {
    const own = await newRequisition(u.staffA);
    const other = await newRequisition(u.staffB);
    await expect(changeStatus(u.staffA, own.id, { toStatus: "APPROVED", note: "me" })).rejects.toThrow(/Only admins/);
    // Another staff member's requisition is invisible, so it reads as not found.
    await expect(changeStatus(u.staffA, other.id, { toStatus: "APPROVED", note: "me" })).rejects.toThrow(/not found/);
  });

  it("an admin cannot approve, reject or review their own requisition", async () => {
    const r = await newRequisition(u.admin);
    for (const toStatus of ["APPROVED", "REJECTED", "UNDER_REVIEW"])
      await expect(changeStatus(u.admin, r.id, { toStatus, note: "self" })).rejects.toThrow(/your own/);
    const ok = await changeStatus(u.admin2, r.id, { toStatus: "APPROVED", note: "second admin" });
    expect(ok.status).toBe("APPROVED");
  });

  it("staff see only their own requisitions in the list, the cards and the detail page", async () => {
    await newRequisition(u.staffA, { title: "A1" });
    await newRequisition(u.staffA, { title: "A2" });
    const b = await newRequisition(u.staffB, { title: "B1" });

    const listA = await listRequisitions(u.staffA, parseFilters({}));
    expect(listA.rows.map((r) => r.title).sort()).toEqual(["A1", "A2"]);
    expect((await summaryCounts(u.staffA)).total).toBe(2);
    await expect(getRequisitionForUser(u.staffA, b.id)).rejects.toThrow(/not found/);

    const listAdmin = await listRequisitions(u.admin, parseFilters({}));
    expect(listAdmin.total).toBe(3);
  });

  it("staff cannot edit someone else's requisition, admins cannot edit others', only admins delete", async () => {
    const b = await newRequisition(u.staffB);
    await expect(updateRequisition(u.staffA, b.id, baseInput)).rejects.toThrow(/not found/);
    await expect(updateRequisition(u.admin, b.id, baseInput)).rejects.toThrow(/your own/);
    await expect(deleteRequisition(u.staffB, b.id)).rejects.toThrow(/Only admins/);
    await deleteRequisition(u.admin, b.id);
    await expect(getRequisitionForUser(u.admin, b.id)).rejects.toThrow(/not found/);
  });
});
