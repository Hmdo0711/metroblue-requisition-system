import Link from "next/link";
import { logoutAction } from "@/app/actions/auth";
import { requireUser } from "@/lib/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-6">
            <Link href="/requisitions" className="font-semibold text-blue-800">MetroBlue Requisitions</Link>
            <nav className="flex gap-4 text-sm">
              <Link href="/requisitions" className="text-slate-700 hover:text-blue-700">
                {user.role === "ADMIN" ? "All requisitions" : "My requisitions"}
              </Link>
              <Link href="/requisitions/new" className="text-slate-700 hover:text-blue-700">New requisition</Link>
            </nav>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="text-slate-600">
              {user.name} <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-700">{user.role === "ADMIN" ? "Admin" : "Staff"}</span>
            </span>
            <form action={logoutAction}>
              <button className="btn-secondary py-1">Sign out</button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
    </div>
  );
}
