import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { toCsv } from "@/lib/csv";
import { changeStatus } from "@/lib/services/requisitions";
import { exportRequisitions, listRequisitions, parseFilters } from "@/lib/services/query";
import { makeUsers, newRequisition, resetDb } from "./helpers";

let u: Awaited<ReturnType<typeof makeUsers>>;
beforeEach(async () => {
  await resetDb();
  u = await makeUsers();
});

function parseCsv(csv: string): string[][] {
  return csv.replace(/^﻿/, "").trim().split("\r\n").map((line) => {
    const out: string[] = [];
    let cur = "", quoted = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (quoted) {
        if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; }
        else if (c === '"') quoted = false;
        else cur += c;
      } else if (c === '"') quoted = true;
      else if (c === ",") { out.push(cur); cur = ""; }
      else cur += c;
    }
    out.push(cur);
    return out;
  });
}

describe("list filters and CSV export", () => {
  it("CSV export has every filtered row (not just one page), in the same order as the list, with readable labels", async () => {
    for (let i = 1; i <= 23; i++)
      await newRequisition(u.staffA, {
        title: i % 2 ? `Laptop ${i}` : `Training ${i}`,
        amount: String(1000 + ((i * 37) % 11) * 100),
        priority: (["LOW", "MEDIUM", "HIGH", "URGENT"] as const)[i % 4],
        category: i % 3 ? "PROCUREMENT" : "TRAINING",
      });
    const first = await prisma.requisition.findFirstOrThrow({ where: { title: "Laptop 1" } });
    await changeStatus(u.admin, first.id, { toStatus: "UNDER_REVIEW", note: "check" });

    const params = { q: "laptop", sort: "amount", dir: "desc", size: "10" };
    const f = parseFilters(params);
    const page1 = await listRequisitions(u.admin, f);
    const page2 = await listRequisitions(u.admin, { ...f, page: 2 });
    expect(page1.total).toBe(12);
    expect(page1.rows).toHaveLength(10);

    const rows = parseCsv(toCsv(await exportRequisitions(u.admin, f)));
    expect(rows[0].slice(0, 4)).toEqual(["ID", "Title", "Description", "Amount"]);
    const csvIds = rows.slice(1).map((r) => r[0]);
    expect(csvIds).toEqual([...page1.rows, ...page2.rows].map((r) => r.id)); // same rows, same order, all pages

    const amounts = rows.slice(1).map((r) => Number(r[3]));
    expect(amounts).toEqual([...amounts].sort((a, b) => b - a));

    const laptop1 = rows.find((r) => r[1] === "Laptop 1")!;
    expect(laptop1[7]).toBe("Under Review");
    expect(["Procurement", "Training"]).toContain(laptop1[5]);
    expect(["Low", "Medium", "High", "Urgent"]).toContain(laptop1[6]);
  });

  it("status and date filters apply to the list and the export alike; priority sorts by urgency", async () => {
    const a = await newRequisition(u.staffA, { title: "Old", priority: "URGENT" });
    const b = await newRequisition(u.staffA, { title: "New", priority: "LOW" });
    await prisma.requisition.update({ where: { id: a.id }, data: { createdAt: new Date("2026-11-10T12:00:00Z") } });
    await prisma.requisition.update({ where: { id: b.id }, data: { createdAt: new Date("2026-11-20T23:30:00Z") } });
    await changeStatus(u.admin, b.id, { toStatus: "REJECTED", note: "no" });

    const byDate = parseFilters({ from: "2026-11-15", to: "2026-11-20" });
    expect((await listRequisitions(u.admin, byDate)).rows.map((r) => r.title)).toEqual(["New"]);
    expect((await exportRequisitions(u.admin, byDate)).map((r) => r.title)).toEqual(["New"]);

    const byStatus = parseFilters({ status: "PENDING" });
    expect((await exportRequisitions(u.admin, byStatus)).map((r) => r.title)).toEqual(["Old"]);

    const byPriority = parseFilters({ sort: "priority", dir: "asc" });
    expect((await listRequisitions(u.admin, byPriority)).rows.map((r) => r.priority)).toEqual(["LOW", "URGENT"]);
  });

  it("CSV cells are escaped and protected against spreadsheet formulas", async () => {
    await newRequisition(u.staffA, { title: '=HYPERLINK("x")', description: 'Line one, "quoted"\nline two' });
    const csv = toCsv(await exportRequisitions(u.admin, parseFilters({})));
    const row = parseCsv(csv.replace(/\n(?!$)/g, (m, i) => (csv[i - 1] === "\r" ? m : " ")))[1];
    expect(row[1]).toBe(`'=HYPERLINK("x")`);
    expect(row[2]).toBe('Line one, "quoted" line two');
  });
});
