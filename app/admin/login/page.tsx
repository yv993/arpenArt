import Link from "next/link";
import { redirect } from "next/navigation";
import { maskEmail } from "@/lib/server/admin/invites";
import { adminOn, currentAdmin } from "@/lib/server/admin/session";
import { turnstileOn } from "@/lib/server/intake";
import { ActionForm, Flash, ReadyButton } from "../ui";
import { codeStep, passwordStep, resendCode, startOver } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sign in" };

export default async function Login() {
  if (!(await adminOn())) {
    return (
      <div className="adm-card adm-card--narrow">
        <h1>Admin</h1>
        <p>The admin panel is not set up on this server yet. docs/ADMIN.md says how.</p>
      </div>
    );
  }
  const me = await currentAdmin();
  if (me?.full) redirect("/admin");

  if (me) {
    return (
      <div className="adm-card adm-card--narrow">
        <h1>Check your email</h1>
        <Flash />
        <p>
          We sent a 6-digit code to <strong>{maskEmail(me.email)}</strong>. It works for 10 minutes. Not there? Look in
          the spam folder.
        </p>
        <ActionForm action={codeStep} submit="Sign in">
          <label className="adm-field">
            <span>Code</span>
            <input
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              required
              maxLength={12}
              placeholder="123456"
            />
          </label>
        </ActionForm>
        <ActionForm action={resendCode} submit="Send a new code" className="adm-form adm-again" />
        <form action={startOver}>
          <ReadyButton>Start again with another account</ReadyButton>
        </form>
      </div>
    );
  }

  return (
    <div className="adm-card adm-card--narrow">
      <h1>Admin sign in</h1>
      <ActionForm action={passwordStep} submit="Continue" turnstile={turnstileOn() ? "admin_login" : undefined}>
        <label className="adm-field">
          <span>Email</span>
          <input name="email" type="email" autoComplete="username" autoFocus required maxLength={200} />
        </label>
        <label className="adm-field">
          <span>Password</span>
          <input name="password" type="password" autoComplete="current-password" required maxLength={200} />
        </label>
      </ActionForm>
      <p className="adm-hint">
        First time here, or forgot your password? <Link href="/admin/setup">Get a link to set it</Link>.
      </p>
    </div>
  );
}
