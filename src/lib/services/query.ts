import type { Prisma, Status } from "@prisma/client";
import { addDaysUTC, parseDay } from "../dates";
import { STATUSES } from "../labels";
import type { Actor } from "../permissions";
import { prisma } from "../db";
import { visibleWhere } from "./requisitions";

export const SORT_FIELDS = ["createdAt", "title", "amount", "category", "priority", "status", "requester"] as const;
export type SortField = (typeof SORT_FIELDS)[number];
export const PAGE_SIZES = [10, 25, 50, 100] as const;

export type Filters = {
  q: string;
  status: Status | "";
  from: string;
  to: string;
  sort: SortField;
  dir: "asc" | "desc";
  page: number;
  size: number;
};

type Params = Record<string, string | string[] | undefined> | URLSearchParams;

function get(p: Params, key: string): string {
  const v = p instanceof URLSearchParams ? p.get(key) : p[key];
  return (Array.isArray(v) ? v[0] : v ?? "").trim();
}

/** Turn URL query parameters into safe, defaulted filters. Unknown values fall back to defaults. */
export function parseFilters(p: Params): Filters {
  const status = get(p, "status");
  const sort = get(p, "sort");
  const size = Number(get(p, "size"));
  const page = Number(get(p, "page"));
  return {
    q: get(p, "q").slice(0, 100),
    status: (STATUSES as string[]).includes(status) ? (status as Status) : "",
    from: parseDay(get(p, "from")) ? get(p, "from") : "",
    to: parseDay(get(p, "to")) ? get(p, "to") : "",
    sort: (SORT_FIELDS as readonly string[]).includes(sort) ? (sort as SortField) : "createdAt",
    dir: get(p, "dir") === "asc" ? "asc" : "desc",
    page: Number.isInteger(page) && page > 0 ? page : 1,
    size: (PAGE_SIZES as readonly number[]).includes(size) ? size : 10,
  };
}

/**
 * The one query builder shared by the list page and the CSV export, so both return the same
 * rows in the same order. The list adds skip/take; the export does not.
 */
export function buildRequisitionQuery(f: Filters, user: Actor) {
  const and: Prisma.RequisitionWhereInput[] = [visibleWhere(user)];
  if (f.q) and.push({ OR: [{ title: { contains: f.q } }, { description: { contains: f.q } }] });
  if (f.status) and.push({ status: f.status });
  const from = parseDay(f.from);
  const to = parseDay(f.to);
  if (from) and.push({ createdAt: { gte: from } });
  if (to) and.push({ createdAt: { lt: addDaysUTC(to, 1) } }); // "to" is inclusive of the whole day

  const primary: Prisma.RequisitionOrderByWithRelationInput =
    f.sort === "priority"
      ? { priorityRank: f.dir }
      : f.sort === "requester"
        ? { createdBy: { name: f.dir } }
        : { [f.sort]: f.dir };
  // Tie-breakers make the order fully deterministic, so page N and the CSV always agree.
  const orderBy: Prisma.RequisitionOrderByWithRelationInput[] = [primary, { createdAt: "desc" }, { id: "asc" }];

  return { where: { AND: and } satisfies Prisma.RequisitionWhereInput, orderBy };
}

const listInclude = { createdBy: { select: { name: true } } } satisfies Prisma.RequisitionInclude;

export async function listRequisitions(user: Actor, f: Filters) {
  const { where, orderBy } = buildRequisitionQuery(f, user);
  const total = await prisma.requisition.count({ where });
  const pages = Math.max(1, Math.ceil(total / f.size));
  const page = Math.min(f.page, pages);
  const rows = await prisma.requisition.findMany({
    where,
    orderBy,
    include: listInclude,
    skip: (page - 1) * f.size,
    take: f.size,
  });
  return { rows, total, page, pages };
}

export async function exportRequisitions(user: Actor, f: Filters) {
  const { where, orderBy } = buildRequisitionQuery(f, user);
  return prisma.requisition.findMany({ where, orderBy, include: listInclude });
}

/** Overall totals for the summary cards, scoped to what the user may see. */
export async function summaryCounts(user: Actor) {
  const groups = await prisma.requisition.groupBy({ by: ["status"], where: visibleWhere(user), _count: true });
  const by = Object.fromEntries(groups.map((g) => [g.status, g._count])) as Partial<Record<Status, number>>;
  return {
    total: groups.reduce((s, g) => s + g._count, 0),
    pending: by.PENDING ?? 0,
    underReview: by.UNDER_REVIEW ?? 0,
    approved: by.APPROVED ?? 0,
    rejected: by.REJECTED ?? 0,
  };
}
