import Link from "next/link";
import { requireAdmin, db } from "@/lib/server/admin/session";
import { dashboard } from "@/lib/server/admin/stats";
import { dram } from "../format";
import OrderTable from "./orders/OrderTable";

export const dynamic = "force-dynamic";
export const metadata = { title: "Dashboard" };

function Card({ label, value, note, href, hot }: { label: string; value: string | number; note?: string; href?: string; hot?: boolean }) {
  const body = (
    <>
      <span className="adm-stat__label">{label}</span>
      <span className="adm-stat__value">{value}</span>
      {note ? <span className="adm-stat__note">{note}</span> : null}
    </>
  );
  const cls = hot ? "adm-stat adm-stat--hot" : "adm-stat";
  return href ? (
    <Link className={cls} href={href}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export default async function Dashboard() {
  await requireAdmin();
  const s = await db(dashboard);
  const peak = Math.max(1, ...s.perDay.map((d) => d.orders));
  const sum30 = s.perDay.reduce((a, d) => a + d.orders, 0);
  return (
    <>
      <h1>Dashboard</h1>
      <section className="adm-stats" aria-label="To do">
        <Card label="New orders waiting" value={s.waiting} href="/admin/orders?status=received" hot={s.waiting > 0} />
        <Card label="Confirmed, not paid" value={s.confirmed} href="/admin/orders?status=confirmed" />
        <Card label="Paid, to send" value={s.toSend} href="/admin/orders?status=paid" hot={s.toSend > 0} />
        <Card label="New messages" value={s.newMessages} href="/admin/messages" hot={s.newMessages > 0} />
        {s.failedEmails > 0 ? (
          <Card label="Emails that failed (30 days)" value={s.failedEmails} note="Open the orders to see which" hot />
        ) : null}
      </section>
      <section className="adm-stats" aria-label="Figures">
        <Card label="Orders this month" value={s.ordersThisMonth} note={`Last month: ${s.ordersLastMonth}`} />
        <Card label="Income this month" value={dram(s.incomeThisMonth)} note={`Last month: ${dram(s.incomeLastMonth)}`} />
        <Card label="Income, all time" value={dram(s.incomeAll)} note="Paid, sent, collected and done orders" />
      </section>

      <section className="adm-card">
        <h2>Orders per day, last 30 days ({sum30})</h2>
        <svg className="adm-chart" viewBox="0 0 300 100" role="img" aria-label={`Orders per day: ${sum30} in 30 days`} preserveAspectRatio="none">
          {s.perDay.map((d, i) => {
            const h = (d.orders / peak) * 90;
            return (
              <rect key={d.day} x={i * 10 + 1} y={100 - h} width={8} height={Math.max(h, d.orders ? 2 : 0.5)}>
                <title>{`${d.day}: ${d.orders}`}</title>
              </rect>
            );
          })}
        </svg>
        <div className="adm-chart__axis">
          <span>{s.perDay[0]?.day}</span>
          <span>most in a day: {peak === 1 && sum30 === 0 ? 0 : peak}</span>
          <span>today</span>
        </div>
      </section>

      <div className="adm-two">
        <section className="adm-card">
          <h2>Most ordered, last 90 days</h2>
          {s.top.length ? (
            <ol className="adm-top5">
              {s.top.map((t) => (
                <li key={t.name}>
                  <span>{t.name}</span>
                  <strong>{t.qty}</strong>
                </li>
              ))}
            </ol>
          ) : (
            <p className="adm-hint">No orders yet.</p>
          )}
        </section>
        <section className="adm-card">
          <h2>Latest orders</h2>
          <OrderTable rows={s.latest} compact />
          <p>
            <Link href="/admin/orders">All orders →</Link>
          </p>
        </section>
      </div>
    </>
  );
}
