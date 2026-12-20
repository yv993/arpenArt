import { redirect } from "next/navigation";
import { maskEmail } from "@/lib/server/admin/invites";
import { hasPassword, LINK_HOURS } from "@/lib/server/admin/links";
import { loginEmail } from "@/lib/server/admin/loginEmail";
import { adminOn, currentAdmin } from "@/lib/server/admin/session";
import { turnstileOn } from "@/lib/server/intake";
import { ActionForm, Flash, ReadyButton } from "../ui";
import {
  codeStep,
  emailStep,
  otherEmail,
  passwordStep,
  resendCode,
  resendInvite,
  resetLink,
  startOver,
} from "./actions";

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
        <Flash key="code" />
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

  // STEP 1: the email only (actions.ts, emailStep)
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

  const otherEmailButton = (
    <form action={otherEmail}>
      <ReadyButton>Use another email</ReadyButton>
    </form>
  );

  // STEP 2a: no password yet (or not an admin email): the invitation page
  if (!(await hasPassword(email))) {
    return (
      <div className="adm-card adm-card--narrow">
        <h1>Check your email</h1>
        {/* own keys: a sentence shown here must not move on to the next step */}
        <Flash key="invite" />
        <p>
          We sent an invitation to <strong>{maskEmail(email)}</strong>. Open the link in it, choose your password, then
          come back here to sign in.
        </p>
        <p className="adm-hint">
          The link works once, for {LINK_HOURS} hour. Not there in a few minutes? Look in the spam folder. Only emails
          that may use the admin get an invitation.
        </p>
        <ActionForm action={resendInvite} submit="Send the invitation again" className="adm-form adm-again" />
        {otherEmailButton}
      </div>
    );
  }

  // STEP 2b: the password, with a reset link for a forgotten one
  return (
    <div className="adm-card adm-card--narrow">
      <h1>Admin sign in</h1>
      <Flash key="password" />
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
      <p className="adm-hint">Forgot your password? We email you a link to choose a new one.</p>
      <ActionForm action={resetLink} submit="Send me a reset link" className="adm-form adm-again" />
      {otherEmailButton}
    </div>
  );
}
