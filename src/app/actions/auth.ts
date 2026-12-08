"use server";

import { redirect } from "next/navigation";
import { verifyCredentials } from "@/lib/services/auth";
import { createSession, destroySession } from "@/lib/session";

export type LoginState = { error?: string; email?: string };

export async function loginAction(_prev: LoginState, form: FormData): Promise<LoginState> {
  const email = String(form.get("email") ?? "");
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password.", email };
  const user = await verifyCredentials(email, password);
  if (!user) return { error: "Incorrect email or password.", email };
  await createSession(user.id);
  redirect("/requisitions");
}

export async function logoutAction() {
  await destroySession();
  redirect("/login");
}
