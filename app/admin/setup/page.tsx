import Link from "next/link";
import { emailAllowed, findInvite } from "@/lib/server/admin/invites";
import { adminOn, db } from "@/lib/server/admin/session";
import { turnstileOn } from "@/lib/server/intake";
import { ActionForm, Flash } from "../ui";
import { requestLink } from "./actions";
import SetupForm from "./SetupForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Set up your account" };

export default async function Setup({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  if (!(await adminOn())) {
    return (
      <div className="adm-card adm-card--narrow">
        <h1>Admin</h1>
        <p>The admin panel is not set up on this server yet.</p>
      </div>
    );
  }
  const token = String((await searchParams).token ?? "");
  // no link: ask for one by email (the first time, or a forgotten password)
  if (!token) {
    return (
      <div className="adm-card adm-card--narrow">
        <h1>Set up or reset your password</h1>
        <Flash />
        <p className="adm-hint">
          The first time, or if you forgot your password: write your email. If it may use the admin, we send it a link
          to choose your password.
        </p>
        <ActionForm action={requestLink} submit="Send me a link" turnstile={turnstileOn() ? "admin_link" : undefined}>
          <label className="adm-field">
            <span>Email</span>
            <input name="email" type="email" autoComplete="username" autoFocus required maxLength={200} />
          </label>
        </ActionForm>
        <p className="adm-hint">
          <Link href="/admin/login">Back to sign in</Link>
        </p>
      </div>
    );
  }
  const invite = await db((c) => findInvite(c, token));
  // a link for an email outside ADMIN_EMAILS looks like any dead link
  if (!invite || !emailAllowed(invite.email)) {
    return (
      <div className="adm-card adm-card--narrow">
        <h1>This link does not work</h1>
        <p>It has expired or it was already used.</p>
        <p>
          <Link href="/admin/setup">Get a new link</Link> · <Link href="/admin/login">Go to sign in</Link>
        </p>
      </div>
    );
  }

  return (
    <div className="adm-card adm-card--narrow">
      <h1>{invite.existing ? "Choose a new password" : `Welcome, ${invite.name}`}</h1>
      <p className="adm-hint">
        Account: <strong>{invite.email}</strong> ({invite.role === "owner" ? "owner" : "helper"})
      </p>
      <SetupForm token={token} name={invite.name} existing={invite.existing} />
    </div>
  );
}
