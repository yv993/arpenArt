import Link from "next/link";
import { itemsOf } from "@/lib/catalogue";
import { categories, covers, priceTbc } from "@/lib/content";
import products from "@/lib/products.json";
import { catalogue } from "@/lib/server/catalogue";
import { requireAdmin } from "@/lib/server/admin/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Products" };

const P = products as unknown as Record<string, { thumb: string }[]>;
const dram = (n: number) => `${n.toLocaleString("en-US")} ֏`;

export default async function Products() {
  await requireAdmin();
  await catalogue();
  return (
    <>
      <h1>Products</h1>
      <p className="adm-hint">
        Change a line&apos;s name, text, price and pictures, or its single items. Visitors see a change within a
        minute. Every change can be put back to the original.
      </p>
      <div className="adm-table-wrap">
        <table className="adm-table">
          <thead>
            <tr>
              <th />
              <th>Line</th>
              <th>Price</th>
              <th>Items</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {categories.map((c) => {
              const thumb = covers[c.slug]?.thumb ?? P[c.media]?.[0]?.thumb;
              const items = itemsOf(c.slug);
              return (
                <tr key={c.slug}>
                  <td>{thumb ? <img className="adm-thumb" src={thumb} alt="" loading="lazy" /> : null}</td>
                  <td data-label="Line">
                    <Link href={`/admin/products/${c.slug}`}>{c.name}</Link>
                  </td>
                  <td data-label="Price">{c.from === null ? priceTbc : dram(c.from)}</td>
                  <td data-label="Items">{items.length || "—"}</td>
                  <td data-label="Status">{c.status === "open" ? "On sale" : "Available soon"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
