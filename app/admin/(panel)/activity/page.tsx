import Link from "next/link";
import { db, requireAdmin } from "@/lib/server/admin/session";
import { when } from "../../format";

export const dynamic = "force-dynamic";
export const metadata = { title: "Activity" };

const PAGE = 50;

const WORDS: Record<string, string> = {
  login: "Signed in",
  login_failed: "Failed sign-in",
  locked: "Account locked",
  logout: "Signed out",
  setup: "Set up account",
  password: "Changed password",
  code_sent: "Sign-in code emailed",
  // from before the emailed code (kept so old lines still read)
  recovery_used: "Used a recovery code",
  recovery_new: "Made new recovery codes",
  invite: "Invitation",
  role: "Changed a role",
  disable: "Turned off an account",
  enable: "Turned on an account",
  anonymise: "Removed personal details",
  export: "Downloaded orders",
};

type Row = { id: number; kind: string; detail: string | null; created_at: Date; name: string | null };

export default async function Activity({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await requireAdmin("owner");
  const page = Math.max(1, Math.min(1000, Number((await searchParams).page) || 1));
  const rows = await db(
    async (c) =>
      (
        await c.query<Row>(
          `SELECT e.id, e.kind, e.detail, e.created_at, a.name
             FROM admin_events e LEFT JOIN admins a ON a.id = e.admin_id
            ORDER BY e.created_at DESC, e.id DESC LIMIT ${PAGE + 1} OFFSET ${(page - 1) * PAGE}`,
        )
      ).rows,
  );
  const more = rows.length > PAGE;
  return (
    <>
      <h1>Activity</h1>
      <p className="adm-hint">Sign-ins and team changes. Order changes are in each order&apos;s history.</p>
      <div className="adm-table-wrap">
        <table className="adm-table">
          <thead>
            <tr>
              <th>When</th>
              <th>Who</th>
              <th>What</th>
              <th>Detail</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, PAGE).map((r) => (
              <tr key={r.id} className={r.kind === "login_failed" || r.kind === "locked" ? "adm-warn" : undefined}>
                <td data-label="When">{when(r.created_at)}</td>
                <td data-label="Who">{r.name ?? "unknown"}</td>
                <td data-label="What">{WORDS[r.kind] ?? r.kind}</td>
                <td data-label="Detail">{r.detail ?? ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <nav className="adm-pages" aria-label="Pages">
        {page > 1 ? <Link href={`/admin/activity?page=${page - 1}`}>← Newer</Link> : <span />}
        <span>Page {page}</span>
        {more ? <Link href={`/admin/activity?page=${page + 1}`}>Older →</Link> : <span />}
      </nav>
    </>
  );
}
