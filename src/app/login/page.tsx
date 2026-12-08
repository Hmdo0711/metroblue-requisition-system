import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { LoginForm } from "@/components/LoginForm";

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/requisitions");
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="card w-full max-w-sm p-8">
        <p className="text-sm font-semibold tracking-wide text-blue-700 uppercase">MetroBlue</p>
        <h1 className="mt-1 mb-6 text-2xl font-semibold">Sign in to Requisitions</h1>
        <LoginForm />
      </div>
    </main>
  );
}
