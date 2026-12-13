import Link from "next/link";
import { notFound } from "next/navigation";
import { getOrder } from "@/lib/server/admin/orders";
import { MOVE_WORDS, nextStatuses, STATUS_WORDS } from "@/lib/server/admin/rules";
import { db, requireAdmin } from "@/lib/server/admin/session";
import { dram, safeUrl, when } from "../../../format";
import { ActionForm } from "../../../ui";
import { anonymiseOrder, moveStatus, saveDetails } from "../actions";
import { StatusBadge, totalOf } from "../OrderTable";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ ref: string }> }) {
  return { title: `Order ${(await params).ref}` };
}

const EVENT_WORDS: Record<string, string> = {
  created: "Order placed on the site",
  note: "Private note changed",
  resend: "Email sent again",
};

const CHANNEL_WORDS: Record<string, string> = {
  owner_email: "Email to the shop",
  buyer_email: "Copy to the buyer",
  webhook: "Webhook",
};

export default async function Order({ params }: { params: Promise<{ ref: string }> }) {
  const me = await requireAdmin();
  const ref = (await params).ref;
  const data = await db((c) => getOrder(c, ref));
  if (!data) notFound();
  const { order: o, lines, events, notifications } = data;
  const gone = o.anonymised_at !== null;
  const moves = gone ? [] : nextStatuses(o.status, me.role);

  return (
    <>
      <p className="adm-back">
        <Link href="/admin/orders">← Orders</Link>
      </p>
      <div className="adm-head">
        <h1>
          Order {o.ref} <StatusBadge status={o.status} />
        </h1>
        <span className="adm-hint">Placed {when(o.created_at)}</span>
      </div>

      {moves.length ? (
        <section className="adm-card adm-moves" aria-label="Next step">
          <h2>Next step</h2>
          {moves.map((to) => (
            <ActionForm
              key={to}
              action={moveStatus}
              submit={MOVE_WORDS[to]}
              danger={to === "cancelled"}
              confirm={to === "cancelled" ? `Cancel order ${o.ref}?` : undefined}
              className="adm-form adm-form--inline"
            >
              <input type="hidden" name="ref" value={o.ref} />
              <input type="hidden" name="from" value={o.status} />
              <input type="hidden" name="to" value={to} />
              {to === "confirmed" ? (
                <label className="adm-field adm-field--inline">
                  <span>Final total (AMD)</span>
                  <input
                    name="total"
                    inputMode="numeric"
                    required
                    defaultValue={o.confirmed_total ?? (o.unpriced_lines ? "" : o.site_total)}
                    placeholder={String(o.site_total)}
                  />
                </label>
              ) : null}
            </ActionForm>
          ))}
          {o.status === "received" && o.unpriced_lines ? (
            <p className="adm-hint">
              {o.unpriced_lines} line(s) have no price on the site. Add their price to the site total before confirming.
            </p>
          ) : null}
        </section>
      ) : null}

      <div className="adm-two">
        <section className="adm-card">
          <h2>Buyer</h2>
          {gone ? (
            <p>
              <em>The buyer&apos;s details were removed on {when(o.anonymised_at)}.</em>
            </p>
          ) : (
            <dl className="adm-dl">
              <dt>Name</dt>
              <dd>{o.name}</dd>
              <dt>Email</dt>
              <dd>
                <a href={`mailto:${o.email}?subject=${encodeURIComponent(`Your ArpenArt order ${o.ref}`)}`}>{o.email}</a>
              </dd>
              <dt>Phone</dt>
              <dd>
                <a href={`tel:${(o.phone ?? "").replace(/[^\d+]/g, "")}`}>{o.phone}</a>
              </dd>
              {o.note ? (
                <>
                  <dt>Their note</dt>
                  <dd className="adm-pre">{o.note}</dd>
                </>
              ) : null}
              <dt>Agreed to privacy terms</dt>
              <dd>{o.consent_at ? when(o.consent_at) : "Box not ticked"}</dd>
            </dl>
          )}
        </section>
        <section className="adm-card">
          <h2>Delivery</h2>
          <dl className="adm-dl">
            <dt>Service</dt>
            <dd>
              {o.delivery_label} ({o.delivery_eta}), {dram(o.delivery_price)}
            </dd>
            {o.delivery_needs_address && !gone ? (
              <>
                <dt>Address</dt>
                <dd className="adm-pre">
                  {[o.address, [o.postcode, o.city].filter(Boolean).join(" "), o.country].filter(Boolean).join("\n")}
                </dd>
              </>
            ) : null}
            {o.sent_at ? (
              <>
                <dt>{o.status === "collected" ? "Collected" : "Sent"}</dt>
                <dd>{when(o.sent_at)}</dd>
              </>
            ) : null}
          </dl>
        </section>
      </div>

      <section className="adm-card">
        <h2>What they ordered</h2>
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th />
                <th>Item</th>
                <th>Qty</th>
                <th>Price each</th>
                <th>Line total</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((l) => (
                <tr key={l.position}>
                  <td data-label="">
                    {safeUrl(l.picture_url) ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img className="adm-thumb" src={safeUrl(l.picture_url)!} alt="" loading="lazy" />
                    ) : null}
                  </td>
                  <td data-label="Item">
                    {safeUrl(l.page_url) ? (
                      <a href={safeUrl(l.page_url)!} target="_blank" rel="noreferrer">
                        {l.label}
                      </a>
                    ) : (
                      l.label
                    )}
                    {l.source_file ? <span className="adm-hint"> · Arpine&apos;s file {l.source_file}</span> : null}
                  </td>
                  <td data-label="Qty">{l.qty}</td>
                  <td data-label="Price each">{l.unit_price === null ? "Price in reply" : dram(l.unit_price)}</td>
                  <td data-label="Line total">{dram(l.line_total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <dl className="adm-dl adm-dl--totals">
          <dt>Goods on the site</dt>
          <dd>
            {dram(o.goods_total)}
            {o.unpriced_lines ? ` + ${o.unpriced_lines} line(s) without a price` : ""}
          </dd>
          <dt>Delivery</dt>
          <dd>{dram(o.delivery_price)}</dd>
          <dt>Total the site showed</dt>
          <dd>{dram(o.site_total)}</dd>
          <dt>Final total (confirmed)</dt>
          <dd>
            <strong>{totalOf(o)}</strong>
          </dd>
        </dl>
      </section>

      {gone ? null : (
        <section className="adm-card">
          <h2>Payment, tracking and private note</h2>
          <ActionForm action={saveDetails} submit="Save">
            <input type="hidden" name="ref" value={o.ref} />
            <input type="hidden" name="version" value={o.version} />
            <div className="adm-grid">
              <label className="adm-field">
                <span>Final total (AMD)</span>
                <input name="total" inputMode="numeric" defaultValue={o.confirmed_total ?? ""} placeholder="not set" />
              </label>
              <label className="adm-field">
                <span>Payment method</span>
                <input name="payment" defaultValue={o.payment_method ?? ""} maxLength={60} placeholder="cash, card, bank transfer…" list="adm-pay" />
                <datalist id="adm-pay">
                  <option value="Cash" />
                  <option value="Card" />
                  <option value="Bank transfer" />
                  <option value="Idram" />
                </datalist>
              </label>
              <label className="adm-field">
                <span>Tracking number</span>
                <input name="tracking" defaultValue={o.tracking_number ?? ""} maxLength={80} />
              </label>
            </div>
            <label className="adm-field">
              <span>Private note (only admins see it)</span>
              <textarea name="note" rows={3} defaultValue={o.admin_note ?? ""} maxLength={2000} />
            </label>
          </ActionForm>
        </section>
      )}

      <div className="adm-two">
        <section className="adm-card">
          <h2>History</h2>
          <ol className="adm-history">
            {events.map((e, i) => (
              <li key={i}>
                <span className="adm-hint">{when(e.created_at)}</span>{" "}
                {e.kind === "status" && e.to_status
                  ? `${e.from_status ? STATUS_WORDS[e.from_status] : "?"} → ${STATUS_WORDS[e.to_status]}`
                  : e.kind === "price"
                    ? `Final total set to ${dram(e.amount)}`
                    : (EVENT_WORDS[e.kind] ?? e.kind)}{" "}
                <span className="adm-who">by {e.actor}</span>
              </li>
            ))}
          </ol>
        </section>
        <section className="adm-card">
          <h2>Emails</h2>
          {notifications.length ? (
            <ul className="adm-history">
              {notifications.map((n, i) => (
                <li key={i}>
                  {CHANNEL_WORDS[n.channel] ?? n.channel}:{" "}
                  <span className={`adm-badge adm-badge--n-${n.status}`}>{n.status}</span>
                  {n.status === "sent" ? ` ${when(n.sent_at)}` : ""}
                  {n.last_error_code ? <span className="adm-hint"> ({n.last_error_code})</span> : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="adm-hint">No emails recorded for this order.</p>
          )}
        </section>
      </div>

      {me.role === "owner" && !gone ? (
        <section className="adm-card adm-card--danger">
          <h2>Remove the buyer&apos;s details</h2>
          <p className="adm-hint">
            For a privacy request: name, email, phone, address, notes and tracking are deleted for good. The order, its
            items and totals stay for the accounts. This cannot be undone.
          </p>
          <ActionForm action={anonymiseOrder} submit="Remove details" danger confirm="Delete this buyer's details for good?">
            <input type="hidden" name="ref" value={o.ref} />
            <label className="adm-field adm-field--inline">
              <span>Type {o.ref} to confirm</span>
              <input name="typed" autoComplete="off" required maxLength={40} />
            </label>
          </ActionForm>
        </section>
      ) : null}
    </>
  );
}
