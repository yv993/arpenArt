"use client";

import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import Turnstile, { turnstileToken } from "@/components/Turnstile";

/** What every admin form action answers: a sentence to show, good or bad.
 *  `codes` carries recovery codes, shown once. `link` a setup link, shown
 *  once to the owner who made it. */
export type FormState = { ok?: string; error?: string; codes?: string[]; link?: string; at?: number };

/** true once the page's script runs. A form sent before that would go to the
 *  server as a plain post, which OpenNext on Workers answers with an error
 *  page; so every admin button waits until then (a split second). A
 *  disabled default button also stops Enter from sending the form. */
function useReady() {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return ready;
}

export function Submit({ children, danger, pending }: { children: ReactNode; danger?: boolean; pending: boolean }) {
  const ready = useReady();
  return (
    <button type="submit" className={danger ? "adm-btn adm-btn--danger" : "adm-btn"} disabled={!ready || pending}>
      {pending ? "Working…" : children}
    </button>
  );
}

/** a plain submit button (sign out, start again) that also waits for the script */
export function ReadyButton({ children, className }: { children: ReactNode; className?: string }) {
  const ready = useReady();
  return (
    <button type="submit" className={className ?? "adm-link"} disabled={!ready}>
      {children}
    </button>
  );
}

/** Sends a form to `run` without React's automatic reset: after a refusal
 *  the person must find what they typed still there, not an empty form.
 *  The form ALSO keeps `action={run}`: before the page's script has loaded
 *  this handler is not attached, and a form with no action would be sent as
 *  a GET — the password in the address bar and the server log. With the
 *  action it is a POST that the server runs as usual. Once loaded, this
 *  handler's preventDefault stops React's own submit, so it runs once. */
export function submitWith(run: (f: FormData) => void, confirm?: string) {
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (confirm && !window.confirm(confirm)) return;
    const data = new FormData(e.currentTarget);
    startTransition(() => run(data));
  };
}

/** A form bound to a server action, with its answer under the button.
 *  `confirm` asks first (for cancelling, turning an account off, …).
 *  `turnstile` adds the bot check, when the site has it switched on. */
export function ActionForm({
  action,
  children,
  submit,
  confirm,
  danger,
  className,
  turnstile,
  reset,
}: {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  children?: ReactNode;
  submit: ReactNode;
  confirm?: string;
  danger?: boolean;
  className?: string;
  turnstile?: string;
  /** clear the fields after a success */
  reset?: boolean;
}) {
  const [state, run, pending] = useActionState(action, {} as FormState);
  const ref = useRef<HTMLFormElement>(null);
  // answers received: each one asks the bot check for a fresh token, since
  // the server has spent the one it was sent
  const [answers, setAnswers] = useState(0);
  // waiting for the bot check before sending
  const [checking, setChecking] = useState(false);
  const send = submitWith(run, confirm);
  useEffect(() => {
    if (state.ok || state.error) setAnswers((n) => n + 1);
  }, [state]);
  useEffect(() => {
    if (!state.ok) return;
    if (reset) ref.current?.reset();
    // a setup link or recovery codes are shown once: never reload them away
    if (state.link || state.codes) return;
    // Load the page again so it shows what is now true, and carry the
    // sentence over to <Flash>. A full load, not revalidatePath or
    // router.refresh(): on Workers/OpenNext both sometimes left the page
    // unchanged although the change was saved.
    try {
      sessionStorage.setItem(FLASH, state.ok);
    } catch {
      // storage off: the page still reloads, without the sentence
    }
    window.location.reload();
  }, [state, reset]);
  return (
    <form
      ref={ref}
      action={run}
      className={className ?? "adm-form"}
      onSubmit={async (e) => {
        if (!turnstile) return send(e);
        e.preventDefault();
        if (checking || pending) return;
        const form = e.currentTarget;
        if (confirm && !window.confirm(confirm)) return;
        // read through turnstileToken: it waits for a check still running,
        // and marks the token as sent, so the next answer replaces it
        setChecking(true);
        const ts = await turnstileToken(form);
        setChecking(false);
        const data = new FormData(form);
        if (ts !== undefined) data.set("turnstile", ts);
        startTransition(() => run(data));
      }}
    >
      {children}
      {turnstile ? <Turnstile action={turnstile} reset={answers} /> : null}
      <div className="adm-form__end">
        <Submit danger={danger} pending={pending || checking}>
          {submit}
        </Submit>
        {state.error ? (
          <p className="adm-msg adm-msg--bad" role="alert">
            {state.error}
          </p>
        ) : null}
        {state.ok ? (
          <p className="adm-msg adm-msg--good" role="status">
            {state.ok}
          </p>
        ) : null}
      </div>
      {state.link ? (
        <div className="adm-once">
          <p>Copy this link now and send it to them yourself. It works once, for 48 hours, and it is not shown again.</p>
          <input readOnly value={state.link} onFocus={(e) => e.currentTarget.select()} aria-label="Setup link" />
        </div>
      ) : null}
      {state.codes ? <RecoveryCodes codes={state.codes} /> : null}
    </form>
  );
}

const FLASH = "adm-flash";

/** The sentence of the last saved change, shown once after the reload. */
export function Flash() {
  const [text, setText] = useState("");
  useEffect(() => {
    try {
      const t = sessionStorage.getItem(FLASH);
      if (t) {
        sessionStorage.removeItem(FLASH);
        setText(t.slice(0, 200));
      }
    } catch {
      // storage off: nothing to show
    }
  }, []);
  return text ? (
    <p className="adm-msg adm-msg--good adm-flash" role="status">
      {text}
    </p>
  ) : null;
}

export function RecoveryCodes({ codes }: { codes: string[] }) {
  return (
    <div className="adm-once">
      <p>
        <strong>Your recovery codes.</strong> Each one opens the panel once if you lose your phone. Write them on paper
        or save them in a password manager now: they are not shown again.
      </p>
      <ol className="adm-codes">
        {codes.map((c) => (
          <li key={c}>
            <code>{c}</code>
          </li>
        ))}
      </ol>
    </div>
  );
}
