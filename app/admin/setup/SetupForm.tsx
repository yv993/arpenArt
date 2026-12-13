"use client";

import Link from "next/link";
import { useActionState, type ReactNode } from "react";
import { RecoveryCodes, Submit, submitWith, type FormState } from "../ui";
import { finishSetup } from "./actions";

export default function SetupForm({
  token,
  sealedKey,
  name,
  existing,
  children,
}: {
  token: string;
  sealedKey: string;
  name: string;
  existing: boolean;
  children: ReactNode;
}) {
  const [state, run, pending] = useActionState(finishSetup, {} as FormState);
  if (state.codes) {
    return (
      <div>
        <p className="adm-msg adm-msg--good">{state.ok}</p>
        <RecoveryCodes codes={state.codes} />
        <p className="adm-hint">
          Now sign in with your email, your new password and the next code from the app (codes change every 30
          seconds; the one you just typed is spent).
        </p>
        <p>
          <Link className="adm-btn" href="/admin/login">
            I saved them. Sign in
          </Link>
        </p>
      </div>
    );
  }
  return (
    <form action={run} onSubmit={submitWith(run)} className="adm-form">
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="key" value={sealedKey} />
      {existing ? null : (
        <label className="adm-field">
          <span>Your name (shown in order history)</span>
          <input name="name" defaultValue={name} maxLength={40} required />
        </label>
      )}
      <label className="adm-field">
        <span>Password (at least 12 characters)</span>
        <input name="password" type="password" autoComplete="new-password" minLength={12} maxLength={200} required />
      </label>
      <label className="adm-field">
        <span>The same password again</span>
        <input name="repeat" type="password" autoComplete="new-password" minLength={12} maxLength={200} required />
      </label>
      {children}
      <label className="adm-field">
        <span>Code from the app</span>
        <input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={8} required placeholder="123456" />
      </label>
      <div className="adm-form__end">
        <Submit pending={pending}>Finish setup</Submit>
        {state.error ? (
          <p className="adm-msg adm-msg--bad" role="alert">
            {state.error}
          </p>
        ) : null}
      </div>
    </form>
  );
}
