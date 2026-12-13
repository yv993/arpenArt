import { db, requireAdmin } from "@/lib/server/admin/session";
import { when } from "../../format";
import { ActionForm } from "../../ui";
import { changePassword, newCodes, signOutOthers } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "My account" };

type Session = { id: number; device: string | null; created_at: Date; last_seen_at: Date };
type Ev = { kind: string; detail: string | null; created_at: Date };

const KIND_WORDS: Record<string, string> = {
  login: "Signed in",
  login_failed: "Wrong password or code",
  locked: "Locked after too many tries",
  logout: "Signed out",
  setup: "Account set up",
  password: "Password changed",
  recovery_used: "Recovery code used",
  recovery_new: "New recovery codes",
};

export default async function Account() {
  const me = await requireAdmin();
  const { sessions, events, codesLeft } = await db(async (c) => ({
    sessions: (
      await c.query<Session>(
        `SELECT id, device, created_at, last_seen_at FROM admin_sessions
          WHERE admin_id = $1 AND "full" AND expires_at > now() ORDER BY last_seen_at DESC`,
        [me.id],
      )
    ).rows,
    events: (
      await c.query<Ev>(
        `SELECT kind, detail, created_at FROM admin_events
          WHERE admin_id = $1 AND kind = ANY($2) ORDER BY created_at DESC LIMIT 15`,
        [me.id, Object.keys(KIND_WORDS)],
      )
    ).rows,
    codesLeft: (
      await c.query<{ n: number }>(
        "SELECT count(*)::int AS n FROM admin_recovery_codes WHERE admin_id = $1 AND used_at IS NULL",
        [me.id],
      )
    ).rows[0].n,
  }));

  return (
    <>
      <h1>My account</h1>
      <p className="adm-hint">
        {me.name} · {me.email} · {me.role}
      </p>
      <div className="adm-two">
        <section className="adm-card">
          <h2>Change password</h2>
          <ActionForm action={changePassword} submit="Change password" reset>
            <label className="adm-field">
              <span>Current password</span>
              <input name="current" type="password" autoComplete="current-password" required maxLength={200} />
            </label>
            <label className="adm-field">
              <span>New password (at least 12 characters)</span>
              <input name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={200} />
            </label>
            <label className="adm-field">
              <span>New password again</span>
              <input name="repeat" type="password" autoComplete="new-password" required minLength={12} maxLength={200} />
            </label>
          </ActionForm>
        </section>
        <section className="adm-card">
          <h2>Recovery codes</h2>
          <p className={codesLeft < 3 ? "adm-msg adm-msg--bad" : "adm-hint"}>{codesLeft} of 10 left.</p>
          <ActionForm action={newCodes} submit="Make new codes" confirm="Your old recovery codes will stop working. Continue?">
            <label className="adm-field">
              <span>Current password</span>
              <input name="current" type="password" autoComplete="current-password" required maxLength={200} />
            </label>
          </ActionForm>
        </section>
      </div>
      <div className="adm-two">
        <section className="adm-card">
          <h2>Signed-in devices</h2>
          <ul className="adm-history">
            {sessions.map((s) => (
              <li key={s.id}>
                {s.device ?? "Browser"} · since {when(s.created_at)} · last used {when(s.last_seen_at)}
                {s.id === me.sessionId ? <strong> (this one)</strong> : null}
              </li>
            ))}
          </ul>
          {sessions.length > 1 ? (
            <ActionForm action={signOutOthers} submit="Sign out all other devices" />
          ) : null}
        </section>
        <section className="adm-card">
          <h2>Recent sign-in activity</h2>
          <ul className="adm-history">
            {events.map((e, i) => (
              <li key={i}>
                <span className="adm-hint">{when(e.created_at)}</span> {KIND_WORDS[e.kind] ?? e.kind}
                {e.detail ? <span className="adm-hint"> ({e.detail})</span> : null}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
