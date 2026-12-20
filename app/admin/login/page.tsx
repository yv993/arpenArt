import Link from "next/link";
import { redirect } from "next/navigation";
import { maskEmail } from "@/lib/server/admin/invites";
import { loginEmail } from "@/lib/server/admin/loginEmail";
import { adminOn, currentAdmin } from "@/lib/server/admin/session";
import { turnstileOn } from "@/lib/server/intake";
import { ActionForm, Flash, ReadyButton } from "../ui";
import { codeStep, emailStep, otherEmail, passwordStep, resendCode, startOver } from "./actions";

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

  // STEP 1: the email only. The first time, that email gets a link to choose
  // a password (actions.ts, emailStep).
  const email = await loginEmail();
  if (!email) {
    return (
      <div className="adm-card adm-card--narrow">
        <h1>Admin sign in</h1>
        <ActionForm action={emailStep} submit="Continue" turnstile={turnstileOn() ? "admin_link" : undefined}>
          <label className="adm-field">
            <span>Email</span>
            <input name="email" type="email" autoComplete="username" autoFocus required maxLength={200} />
          </label>
        </ActionForm>
      </div>
    );
  }

  // STEP 2: the password. The same page for every email, so it cannot say
  // whether this one already has a password; it tells a first-timer what to do.
  return (
    <div className="adm-card adm-card--narrow">
      <h1>Admin sign in</h1>
      <ActionForm action={passwordStep} submit="Continue" turnstile={turnstileOn() ? "admin_login" : undefined}>
        <label className="adm-field">
          <span>Email</span>
          <input name="email" type="email" autoComplete="username" readOnly value={email} />
        </label>
        <label className="adm-field">
          <span>Password</span>
          <input name="password" type="password" autoComplete="current-password" autoFocus required maxLength={200} />
        </label>
      </ActionForm>
      <p className="adm-hint">
        <strong>First time here?</strong> Then you have no password yet. If this email may use the admin, we have sent
        it a link to choose one. Open it, choose your password, then come back to this page. Not there in a few
        minutes? Look in the spam folder.
      </p>
      <p className="adm-hint">
        Forgot your password? <Link href="/admin/setup">Get a link to choose a new one</Link>.
      </p>
      <form action={otherEmail}>
        <ReadyButton>Use another email</ReadyButton>
      </form>
    </div>
  );
}
