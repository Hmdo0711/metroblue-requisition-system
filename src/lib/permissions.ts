import type { Role, Status } from "@prisma/client";

export type Actor = { id: string; role: Role; name: string };

export const FINAL_STATUSES: Status[] = ["APPROVED", "REJECTED"];

/** Allowed admin status moves. Approved and Rejected are final. */
export const TRANSITIONS: Record<Status, Status[]> = {
  PENDING: ["UNDER_REVIEW", "APPROVED", "REJECTED"],
  UNDER_REVIEW: ["APPROVED", "REJECTED"],
  APPROVED: [],
  REJECTED: [],
};

export const isAdmin = (u: Actor) => u.role === "ADMIN";

export function canView(u: Actor, r: { createdById: string }) {
  return isAdmin(u) || r.createdById === u.id;
}

/** Owners edit their own while Pending or Under Review. Nobody edits a final requisition. */
export function canEdit(u: Actor, r: { createdById: string; status: Status }) {
  return r.createdById === u.id && !FINAL_STATUSES.includes(r.status);
}

/** Admins change status, but never on their own requisition. */
export function canChangeStatus(u: Actor, r: { createdById: string; status: Status }) {
  return isAdmin(u) && r.createdById !== u.id && TRANSITIONS[r.status].length > 0;
}

export function allowedTransitions(u: Actor, r: { createdById: string; status: Status }): Status[] {
  return canChangeStatus(u, r) ? TRANSITIONS[r.status] : [];
}

export const canDelete = (u: Actor) => isAdmin(u);

export function canManageSeries(u: Actor, s: { ownerId: string }) {
  return isAdmin(u) || s.ownerId === u.id;
}
