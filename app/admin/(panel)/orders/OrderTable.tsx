import Link from "next/link";
import type { OrderRow } from "@/lib/server/admin/orders";
import { STATUS_WORDS } from "@/lib/server/admin/rules";
import { dram, when } from "../../format";

export function StatusBadge({ status }: { status: keyof typeof STATUS_WORDS }) {
  return <span className={`adm-badge adm-badge--${status}`}>{STATUS_WORDS[status]}</span>;
}

/** the total an admin should read: hers once confirmed, else the site's,
 *  marked when some lines still wait for a price */
export const totalOf = (r: Pick<OrderRow, "confirmed_total" | "site_total" | "unpriced_lines">) =>
  r.confirmed_total !== null ? dram(r.confirmed_total) : `${dram(r.site_total)}${r.unpriced_lines ? " + ?" : ""}`;

export default function OrderTable({ rows, compact }: { rows: OrderRow[]; compact?: boolean }) {
  if (!rows.length) return <p className="adm-hint">No orders here.</p>;
  return (
    <div className="adm-table-wrap">
      <table className={compact ? "adm-table adm-table--compact" : "adm-table"}>
        <thead>
          <tr>
            <th>Order</th>
            <th>Status</th>
            <th>Buyer</th>
            {compact ? null : <th>Items</th>}
            <th>Total</th>
            {compact ? null : <th>Delivery</th>}
            <th>Date</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.ref}>
              <td data-label="Order">
                <Link href={`/admin/orders/${r.ref}`}>{r.ref}</Link>
              </td>
              <td data-label="Status">
                <StatusBadge status={r.status} />
              </td>
              <td data-label="Buyer">{r.anonymised ? <em>anonymised</em> : r.name}</td>
              {compact ? null : <td data-label="Items">{r.items}</td>}
              <td data-label="Total">{totalOf(r)}</td>
              {compact ? null : <td data-label="Delivery">{r.delivery_label}</td>}
              <td data-label="Date">{when(r.created_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
