import Link from "next/link";
import { requireAdmin } from "@/lib/server/admin/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Download orders" };

/** today in Yerevan as YYYY-MM-DD: the CSV counts days in Yerevan time */
const yerevanDay = (d: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Yerevan", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);

export default async function Export() {
  await requireAdmin("owner");
  const today = yerevanDay(new Date());
  const first = `${today.slice(0, 7)}-01`;
  return (
    <>
      <p className="adm-back">
        <Link href="/admin/orders">← Orders</Link>
      </p>
      <h1>Download orders (CSV)</h1>
      <section className="adm-card adm-card--narrow">
        <p className="adm-hint">
          A spreadsheet file for your accounts (Excel, Numbers, Google Sheets). It holds buyers&apos; personal details:
          keep it private and delete it when you no longer need it.
        </p>
        <form className="adm-form" action="/admin/orders/csv" method="get">
          <div className="adm-grid">
            <label className="adm-field">
              <span>From</span>
              <input type="date" name="from" defaultValue={first} required />
            </label>
            <label className="adm-field">
              <span>To (including)</span>
              <input type="date" name="to" defaultValue={today} required />
            </label>
          </div>
          <div className="adm-form__end">
            <button type="submit" className="adm-btn">
              Download
            </button>
          </div>
        </form>
      </section>
    </>
  );
}
