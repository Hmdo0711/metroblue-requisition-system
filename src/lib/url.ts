import type { Filters } from "./services/query";

const DEFAULTS: Partial<Filters> = { q: "", status: "", from: "", to: "", sort: "createdAt", dir: "desc", page: 1, size: 10 };

/** Build a query string from filters, leaving out defaults so URLs stay short. */
export function filtersToQuery(f: Filters, overrides: Partial<Filters> = {}, omit: (keyof Filters)[] = []): string {
  const merged = { ...f, ...overrides };
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(merged) as [keyof Filters, string | number][]) {
    if (omit.includes(k) || v === "" || v === DEFAULTS[k]) continue;
    p.set(k, String(v));
  }
  const s = p.toString();
  return s ? `?${s}` : "";
}
