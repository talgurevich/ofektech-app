"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ACCESS_COOKIE, accessToken, checkPasscode } from "@/lib/candidates-filtering";

export async function unlock(
  _prev: { error?: string } | undefined,
  formData: FormData
): Promise<{ error?: string }> {
  const code = String(formData.get("passcode") ?? "");
  const next = String(formData.get("next") ?? "/candidates-filtering");

  if (!checkPasscode(code)) {
    return { error: "קוד גישה שגוי" };
  }

  const store = await cookies();
  store.set(ACCESS_COOKIE, accessToken(code.trim()), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/candidates-filtering",
    maxAge: 60 * 60 * 24 * 30,
  });

  redirect(next.startsWith("/candidates-filtering") ? next : "/candidates-filtering");
}
