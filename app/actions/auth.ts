"use server";

import { signIn, signOut } from "@/auth";

export async function signOutAction() {
  await signOut({ redirectTo: "/login" });
}

export async function signInAction(_prev: unknown, formData: FormData) {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  try {
    await signIn("credentials", { email, password, redirectTo: "/office" });
  } catch (err) {
    // NEXT_REDIRECT is thrown on success by signIn — rethrow it
    if (err instanceof Error && err.message.includes("NEXT_REDIRECT")) throw err;
    return { error: "Invalid email or password." };
  }
  return { error: null };
}
