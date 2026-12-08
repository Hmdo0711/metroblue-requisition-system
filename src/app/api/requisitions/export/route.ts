import { NextResponse, type NextRequest } from "next/server";
import { toCsv } from "@/lib/csv";
import { formatDate } from "@/lib/labels";
import { getCurrentUser } from "@/lib/session";
import { exportRequisitions, parseFilters } from "@/lib/services/query";

/** Every row the current filters show, in the current sort order, ignoring pagination. */
export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const rows = await exportRequisitions(user, parseFilters(req.nextUrl.searchParams));
  return new NextResponse(toCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="requisitions-${formatDate(new Date())}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
