import { cookies } from "next/headers";
import { cleanEmail, emailOk } from "@/lib/server/admin/invites";

// THE EMAIL TYPED ON THE SIGN-IN PAGE'S FIRST STEP, kept for its second step
// (the password). Only this browser's own words: it opens nothing, and the
// password step checks everything again. HttpOnly, and in production Secure
// with the __Host- prefix, like the session cookie. 1 hour, like the setup
// link: long enough to open the email, choose a password and come back.

const NAME = process.env.NODE_ENV === "production" ? "__Host-ap_admin_email" : "ap_admin_email";
const MAX_AGE = 60 * 60;

export async function loginEmail(): Promise<string | null> {
  const v = cleanEmail((await cookies()).get(NAME)?.value);
  return emailOk(v) ? v : null;
}

export async function setLoginEmail(email: string | null) {
  (await cookies()).set({
    name: NAME,
    value: email ?? "",
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: email ? MAX_AGE : 0,
  });
}
