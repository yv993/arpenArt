import { redirect } from "next/navigation";
import { adminOn, currentAdmin } from "@/lib/server/admin/session";
import { turnstileOn } from "@/lib/server/intake";
import { ActionForm, ReadyButton } from "../ui";
import { codeStep, passwordStep, startOver } from "./actions";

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
        <h1>One more step</h1>
        <p>Open your authenticator app and write the 6-digit code for ArpenArt.</p>
        <ActionForm action={codeStep} submit="Sign in">
          <label className="adm-field">
            <span>Code</span>
            <input
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              required
              maxLength={20}
              placeholder="123456"
            />
          </label>
          <p className="adm-hint">Lost your phone? Write one of your recovery codes instead (like k7m2p-x9q4r).</p>
        </ActionForm>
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
      <p className="adm-hint">Forgot your password? Ask the owner for a new setup link.</p>
    </div>
  );
}
