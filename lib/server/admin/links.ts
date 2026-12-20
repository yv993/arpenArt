import { cleanName, createInvite, maskEmail } from "@/lib/server/admin/invites";
import type { Role } from "@/lib/server/admin/rules";
import { resendOn, sendMail } from "@/lib/server/mail";
import { db, linkBase, logEvent } from "@/lib/server/admin/session";

// ============================================================================
// EMAILING A LINK TO CHOOSE A PASSWORD: from /admin/setup (the first time, or
// a forgotten password) and from the sign-in page's email step (the first
// time only). Owning the inbox is the proof, so no owner has to invite anyone.
//
//  · THE CALLER has checked that the email is in ADMIN_EMAILS, and answers
//    the same for every email whatever happened here, so no form tells a
//    stranger which emails may use the panel. This file says nothing back.
//  · A NEW ACCOUNT IS AN OWNER: the people in ADMIN_EMAILS run the shop
//    together. An existing account keeps its role and name.
//  · THE LINK WORKS ONCE, FOR 1 HOUR, and replaces any older one. A turned-off
//    account gets none. One link per email per minute.
//  · The password is not changed until the link is used, so a link asked for
//    by someone else changes nothing.
//
// Not a "use server" file on purpose: every export of one is an action anyone
// can call, and this one must only run after the caller's checks.
// ============================================================================

export const LINK_HOURS = 1;

/** Emails `email` a one-time link to choose a password. `firstTimeOnly`:
 *  only when the account has no password yet (the sign-in page's email step,
 *  which runs for every sign-in and must not mail a link each time). */
export async function emailSetupLink(email: string, firstTimeOnly = false): Promise<void> {
  const made = await db(async (c) => {
    const a = await c.query<{ id: number; name: string; role: Role; off: boolean; has_password: boolean }>(
      `SELECT id, name, role, disabled_at IS NOT NULL AS off, password_hash IS NOT NULL AS has_password
         FROM admins WHERE email = $1`,
      [email],
    );
    const account = a.rows[0];
    if (account?.off) return null;
    if (firstTimeOnly && account?.has_password) return null;
    const recent = await c.query(
      "SELECT 1 FROM admin_invites WHERE email = $1 AND created_at > now() - interval '1 minute'",
      [email],
    );
    if (recent.rows.length) return null;
    const path = await createInvite(c, {
      email,
      name: account?.name ?? (cleanName(email.split("@")[0]) || "Admin"),
      role: account?.role ?? "owner",
      createdById: null,
      hours: LINK_HOURS,
    });
    await logEvent(
      c,
      account?.id ?? null,
      "invite",
      account ? "asked for a new-password link" : `asked for a setup link: ${maskEmail(email)}`,
    );
    return { path, reset: !!account?.has_password };
  });
  if (!made) return;

  const link = (await linkBase()) + made.path;
  // a developer's computer without Resend: the link goes to the server's log
  if (!resendOn() && process.env.NODE_ENV !== "production") {
    console.info(`[admin] setup link for ${email}: ${link}`);
    return;
  }
  const sent = await sendMail(
    {
      to: email,
      subject: made.reset ? "Choose a new password for the ArpenArt admin" : "Set up your ArpenArt admin account",
      text: [
        made.reset ? "Open this link to choose a new password:" : "Open this link to choose your password for the ArpenArt admin:",
        link,
        "",
        `It works once, for ${LINK_HOURS} hour.${made.reset ? " Your old password keeps working until you use it." : ""}`,
        "",
        "If you did not ask for this, you can ignore this email.",
      ].join("\n"),
    },
    `admin-link-${crypto.randomUUID()}`,
    Date.now() + 15_000,
  );
  // the callers answer the same either way; the log says what happened
  if (!sent) console.warn(`[admin] setup link email not sent to ${maskEmail(email)}`);
}
