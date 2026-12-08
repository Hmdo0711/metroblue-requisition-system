import Link from "next/link";
import { AutoSubmitSelect } from "@/components/AutoSubmitSelect";
import { PriorityText, RecurringBadge, StatusBadge } from "@/components/Badges";
import { CATEGORY_LABELS, formatAmount, formatDate, STATUS_LABELS, STATUSES } from "@/lib/labels";
import { isAdmin } from "@/lib/permissions";
import { requireUser } from "@/lib/session";
import { listRequisitions, PAGE_SIZES, parseFilters, summaryCounts, type Filters, type SortField } from "@/lib/services/query";
import { filtersToQuery } from "@/lib/url";

export default async function RequisitionsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const sp = await searchParams;
  const f = parseFilters(sp);
  const [{ rows, total, page, pages }, counts] = await Promise.all([listRequisitions(user, f), summaryCounts(user)]);
  const admin = isAdmin(user);
  const hasFilters = Boolean(f.q || f.status || f.from || f.to);
  const firstRow = total === 0 ? 0 : (page - 1) * f.size + 1;
  const lastRow = Math.min(page * f.size, total);

  const cards = [
    { label: "Total", value: counts.total, status: "", tone: "text-slate-900" },
    { label: "Pending", value: counts.pending, status: "PENDING", tone: "text-amber-700" },
    { label: "Under Review", value: counts.underReview, status: "UNDER_REVIEW", tone: "text-sky-700" },
    { label: "Approved", value: counts.approved, status: "APPROVED", tone: "text-green-700" },
    { label: "Rejected", value: counts.rejected, status: "REJECTED", tone: "text-red-700" },
  ] as const;

  const columns: { key: SortField; label: string; className?: string }[] = [
    { key: "title", label: "Title" },
    ...(admin ? [{ key: "requester" as const, label: "Requested by" }] : []),
    { key: "amount", label: "Amount", className: "text-right" },
    { key: "category", label: "Category" },
    { key: "priority", label: "Priority" },
    { key: "status", label: "Status" },
    { key: "createdAt", label: "Created" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">{admin ? "All requisitions" : "My requisitions"}</h1>
        <div className="flex gap-2">
          <a href={`/api/requisitions/export${filtersToQuery(f, {}, ["page", "size"])}`} className="btn-secondary" download>
            Export CSV
          </a>
          <Link href="/requisitions/new" className="btn-primary">New requisition</Link>
        </div>
      </div>

      {sp.deleted && <p role="status" className="rounded-md bg-green-50 p-3 text-sm text-green-800">The requisition was deleted.</p>}

      <section aria-label="Summary" className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {cards.map((c) => (
          <Link
            key={c.label}
            href={`/requisitions${filtersToQuery(f, { status: c.status as Filters["status"], page: 1 })}`}
            className={`card p-4 hover:border-blue-300 ${f.status === c.status ? "ring-2 ring-blue-600" : ""}`}
          >
            <p className="text-xs font-medium text-slate-500 uppercase">{c.label}</p>
            <p className={`mt-1 text-2xl font-semibold ${c.tone}`}>{c.value}</p>
          </Link>
        ))}
      </section>

      <form method="get" className="card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6 lg:items-end">
        <input type="hidden" name="sort" value={f.sort} />
        <input type="hidden" name="dir" value={f.dir} />
        <input type="hidden" name="size" value={f.size} />
        <div className="lg:col-span-2">
          <label htmlFor="q" className="label">Search</label>
          <input id="q" name="q" type="search" defaultValue={f.q} placeholder="Title or description" className="input" />
        </div>
        <div>
          <label htmlFor="status" className="label">Status</label>
          <select id="status" name="status" defaultValue={f.status} className="input">
            <option value="">All statuses</option>
            {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="from" className="label">Created from</label>
          <input id="from" name="from" type="date" defaultValue={f.from} className="input" />
        </div>
        <div>
          <label htmlFor="to" className="label">Created to</label>
          <input id="to" name="to" type="date" defaultValue={f.to} className="input" />
        </div>
        <div className="flex gap-2">
          <button type="submit" className="btn-primary flex-1">Apply</button>
          {hasFilters && <Link href={`/requisitions${filtersToQuery(f, { q: "", status: "", from: "", to: "", page: 1 })}`} className="btn-secondary">Clear</Link>}
        </div>
      </form>

      <div className="card overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50">
            <tr>
              {columns.map((c) => {
                const active = f.sort === c.key;
                const nextDir = active && f.dir === "asc" ? "desc" : "asc";
                return (
                  <th key={c.key} scope="col" className={`px-4 py-3 text-left font-medium text-slate-600 ${c.className ?? ""}`} aria-sort={active ? (f.dir === "asc" ? "ascending" : "descending") : "none"}>
                    <Link href={`/requisitions${filtersToQuery(f, { sort: c.key, dir: nextDir, page: 1 })}`} className="inline-flex items-center gap-1 hover:text-blue-700">
                      {c.label}
                      <span aria-hidden className={active ? "text-blue-700" : "text-slate-300"}>{active ? (f.dir === "asc" ? "▲" : "▼") : "↕"}</span>
                    </Link>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 && (
              <tr>
                <td colSpan={columns.length} className="px-4 py-12 text-center text-slate-500">
                  {hasFilters ? "No requisitions match these filters." : "No requisitions yet. Create the first one."}
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-slate-50">
                <td className="px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/requisitions/${r.id}`} className="font-medium text-blue-800 hover:underline">{r.title}</Link>
                    {r.seriesId && (
                      <Link href={`/series/${r.seriesId}`} aria-label="View series"><RecurringBadge /></Link>
                    )}
                  </div>
                </td>
                {admin && <td className="px-4 py-3 whitespace-nowrap">{r.createdBy.name}</td>}
                <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums">{formatAmount(r.amount, r.currency)} <span className="text-xs text-slate-500">{r.currency}</span></td>
                <td className="px-4 py-3">{CATEGORY_LABELS[r.category]}</td>
                <td className="px-4 py-3"><PriorityText priority={r.priority} /></td>
                <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                <td className="px-4 py-3 whitespace-nowrap">{formatDate(r.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <form method="get" className="flex items-center gap-2">
          {(["q", "status", "from", "to", "sort", "dir"] as const).map((k) =>
            f[k] ? <input key={k} type="hidden" name={k} value={f[k]} /> : null,
          )}
          <label htmlFor="size" className="text-slate-600">Entries per page</label>
          <AutoSubmitSelect id="size" name="size" defaultValue={String(f.size)} className="input w-20 py-1">
            {PAGE_SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
          </AutoSubmitSelect>
          <noscript><button className="btn-secondary py-1">Go</button></noscript>
        </form>
        <p className="text-slate-600">
          Showing {firstRow}–{lastRow} of {total}
        </p>
        <nav aria-label="Pagination" className="flex items-center gap-1">
          <PageLink f={f} page={1} disabled={page <= 1} label="«" />
          <PageLink f={f} page={page - 1} disabled={page <= 1} label="‹ Prev" />
          <span className="px-2 text-slate-700">Page {page} of {pages}</span>
          <PageLink f={f} page={page + 1} disabled={page >= pages} label="Next ›" />
          <PageLink f={f} page={pages} disabled={page >= pages} label="»" />
        </nav>
      </div>
    </div>
  );
}

function PageLink({ f, page, disabled, label }: { f: Filters; page: number; disabled: boolean; label: string }) {
  if (disabled) return <span className="btn-secondary py-1 opacity-40">{label}</span>;
  return <Link href={`/requisitions${filtersToQuery(f, { page })}`} className="btn-secondary py-1">{label}</Link>;
}
