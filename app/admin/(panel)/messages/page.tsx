import Link from "next/link";
import { db, requireAdmin } from "@/lib/server/admin/session";
import { when } from "../../format";
import { ActionForm } from "../../ui";
import { anonymiseMessage, markMessage } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Messages" };

const TABS = [
  { key: "new", label: "New" },
  { key: "replied", label: "Replied" },
  { key: "archived", label: "Archived" },
] as const;

type Row = { id: number; name: string | null; email: string | null; message: string | null; status: string; created_at: Date; gone: boolean };

export default async function Messages({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const me = await requireAdmin();
  const want = (await searchParams).status;
  const status = TABS.some((t) => t.key === want) ? want! : "new";
  const { rows, counts } = await db(async (c) => {
    const r = await c.query<Row>(
      `SELECT id, name, email, message, status, created_at, anonymised_at IS NOT NULL AS gone
         FROM contact_messages WHERE status = $1 ORDER BY created_at DESC LIMIT 100`,
      [status],
    );
    const n = await c.query<{ status: string; n: number }>("SELECT status, count(*)::int AS n FROM contact_messages GROUP BY status");
    return { rows: r.rows, counts: Object.fromEntries(n.rows.map((x) => [x.status, x.n])) as Record<string, number> };
  });

  return (
    <>
      <h1>Messages</h1>
      <nav className="adm-tabs" aria-label="Messages">
        {TABS.map((t) => (
          <Link key={t.key} href={`/admin/messages?status=${t.key}`} aria-current={status === t.key ? "page" : undefined}>
            {t.label} <span>{counts[t.key] ?? 0}</span>
          </Link>
        ))}
      </nav>
      {rows.length ? null : <p className="adm-hint">No messages here.</p>}
      {rows.map((m) => (
        <article key={m.id} className="adm-card adm-msgcard">
          <header>
            <strong>{m.gone ? <em>deleted</em> : m.name}</strong>
            {m.email ? <span> · {m.email}</span> : null}
            <span className="adm-hint"> · {when(m.created_at)}</span>
          </header>
          {m.message ? <p className="adm-pre">{m.message}</p> : null}
          <div className="adm-row">
            {m.email ? (
              <a
                className="adm-btn"
                href={`mailto:${m.email}?subject=${encodeURIComponent("Your message to ArpenArt")}`}
              >
                Reply by email
              </a>
            ) : null}
            {TABS.filter((t) => t.key !== m.status).map((t) => (
              <ActionForm key={t.key} action={markMessage} submit={`Mark ${t.label.toLowerCase()}`} className="adm-form adm-form--inline">
                <input type="hidden" name="id" value={m.id} />
                <input type="hidden" name="to" value={t.key} />
              </ActionForm>
            ))}
            {me.role === "owner" && !m.gone ? (
              <ActionForm
                action={anonymiseMessage}
                submit="Delete details"
                danger
                confirm="Delete this sender's name, email and message for good?"
                className="adm-form adm-form--inline"
              >
                <input type="hidden" name="id" value={m.id} />
              </ActionForm>
            ) : null}
          </div>
        </article>
      ))}
    </>
  );
}
