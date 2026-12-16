"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Submit, submitWith, type FormState } from "../ui";
import { finishSetup } from "./actions";

export default function SetupForm({ token, name, existing }: { token: string; name: string; existing: boolean }) {
  const [state, run, pending] = useActionState(finishSetup, {} as FormState);
  if (state.ok) {
    return (
      <div>
        <p className="adm-msg adm-msg--good">{state.ok}</p>
        <p className="adm-hint">
          Now sign in with your email and your new password. A 6-digit code will be sent to your email.
        </p>
        <p>
          <Link className="adm-btn" href="/admin/login">
            Sign in
          </Link>
        </p>
      </div>
    );
  }
  return (
    <form action={run} onSubmit={submitWith(run)} className="adm-form">
      <input type="hidden" name="token" value={token} />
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
