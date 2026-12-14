import Link from "next/link";
import { getCurrentUser } from "@/lib/session";
import { LoginForm } from "@/components/LoginForm";

export default async function LoginPage() {
  // Always show the form, so switching between accounts is explicit. Signing in replaces the current session.
  const current = await getCurrentUser();
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="card w-full max-w-sm p-8">
        <p className="text-sm font-semibold tracking-wide text-blue-700 uppercase">MetroBlue</p>
        <h1 className="mt-1 mb-6 text-2xl font-semibold">Sign in to Requisitions</h1>
        {current && (
          <p role="status" className="mb-4 rounded-md bg-amber-50 p-3 text-sm text-amber-900">
            You are already signed in as <strong>{current.name}</strong> ({current.role === "ADMIN" ? "Admin" : "Staff"}).
            Signing in below switches to another account, or{" "}
            <Link href="/requisitions" className="underline">continue as {current.name}</Link>.
          </p>
        )}
        <LoginForm />
      </div>
    </main>
  );
}