import Link from "next/link";
import { requireAdmin } from "@/lib/server/admin/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Download orders" };

const ymd = (d: Date) => d.toISOString().slice(0, 10);

export default async function Export() {
  await requireAdmin("owner");
  const now = new Date();
  const first = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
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
              <input type="date" name="from" defaultValue={ymd(first)} required />
            </label>
            <label className="adm-field">
              <span>To (including)</span>
              <input type="date" name="to" defaultValue={ymd(now)} required />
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
