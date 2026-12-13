import Link from "next/link";
import { listOrders, PAGE_SIZE } from "@/lib/server/admin/orders";
import { STATUSES, STATUS_WORDS } from "@/lib/server/admin/rules";
import { db, requireAdmin } from "@/lib/server/admin/session";
import OrderTable from "./OrderTable";

export const dynamic = "force-dynamic";
export const metadata = { title: "Orders" };

type Search = { status?: string; q?: string; page?: string };

const hrefWith = (s: Search, change: Partial<Search>) => {
  const p = new URLSearchParams();
  const next = { ...s, ...change };
  for (const [k, v] of Object.entries(next)) if (v) p.set(k, v);
  const q = p.toString();
  return q ? `/admin/orders?${q}` : "/admin/orders";
};

/** a parameter given twice (?q=a&q=b) arrives as a list: the first one counts */
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function Orders({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const me = await requireAdmin();
  const raw = await searchParams;
  const s: Search = { status: one(raw.status), q: one(raw.q), page: one(raw.page) };
  const page = Math.max(1, Number(s.page) || 1);
  const { rows, total, counts } = await db((c) => listOrders(c, { status: s.status, q: s.q, page }));
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const all = Object.values(counts).reduce((a, n) => a + n, 0);
  return (
    <>
      <div className="adm-head">
        <h1>Orders</h1>
        {me.role === "owner" ? (
          <Link className="adm-btn adm-btn--quiet" href="/admin/orders/export">
            Download CSV
          </Link>
        ) : null}
      </div>
      <nav className="adm-tabs" aria-label="Status">
        <Link href={hrefWith(s, { status: undefined, page: undefined })} aria-current={!s.status ? "page" : undefined}>
          All <span>{all}</span>
        </Link>
        {STATUSES.map((st) => (
          <Link key={st} href={hrefWith(s, { status: st, page: undefined })} aria-current={s.status === st ? "page" : undefined}>
            {STATUS_WORDS[st]} <span>{counts[st] ?? 0}</span>
          </Link>
        ))}
      </nav>
      <form className="adm-search" action="/admin/orders">
        {s.status ? <input type="hidden" name="status" value={s.status} /> : null}
        <input name="q" defaultValue={s.q} placeholder="Order number, name, email or phone" aria-label="Search orders" maxLength={100} />
        <button type="submit" className="adm-btn">
          Search
        </button>
        {s.q ? <Link href={hrefWith(s, { q: undefined, page: undefined })}>Clear</Link> : null}
      </form>
      <OrderTable rows={rows} />
      {pages > 1 ? (
        <nav className="adm-pages" aria-label="Pages">
          {page > 1 ? <Link href={hrefWith(s, { page: String(page - 1) })}>← Newer</Link> : <span />}
          <span>
            Page {page} of {pages}
          </span>
          {page < pages ? <Link href={hrefWith(s, { page: String(page + 1) })}>Older →</Link> : <span />}
        </nav>
      ) : null}
    </>
  );
}
