import Link from "next/link";
import { notFound } from "next/navigation";
import { ADDABLE, itemsOf, originalLine } from "@/lib/catalogue";
import { categories, covers, priceTbc } from "@/lib/content";
import products from "@/lib/products.json";
import { catalogue } from "@/lib/server/catalogue";
import { db, requireAdmin } from "@/lib/server/admin/session";
import { when } from "../../../format";
import { ActionForm } from "../../../ui";
import PictureForm from "../PictureForm";
import { removeAdded, resetItem, resetLineField, saveItem, saveLine, saveOptions } from "../actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Products" };

const P = products as unknown as Record<string, { src: string; thumb: string }[]>;
const dram = (n: number) => `${n.toLocaleString("en-US")} ֏`;
const priceWords = (p: number | null | undefined) => (p === undefined ? "the line's price" : p === null ? priceTbc : dram(p));

type Edit = { scope: string; key: string; field: string; value: unknown; changed_by: string; changed_at: Date };
type Change = { entity_key: string; field: string; old_value: string | null; new_value: string | null; actor: string; created_at: Date };

/** the Changes list's words for the stored field names */
const FIELD_WORDS: Record<string, string> = { blurb: "text", soldOut: "sold out", cover: "cover picture" };

export default async function Line({ params }: { params: Promise<{ slug: string }> }) {
  await requireAdmin();
  await catalogue();
  const { slug } = await params;
  const cat = categories.find((c) => c.slug === slug);
  const base = originalLine(slug);
  if (!cat || !base) notFound();

  const { edits, changes } = await db(async (c) => ({
    edits: (
      await c.query<Edit>(
        `SELECT scope, key, field, value, changed_by, changed_at FROM catalogue_edits
          WHERE (scope = 'line' AND key = $1) OR (scope <> 'line' AND key LIKE $2)`,
        [slug, `${slug}/%`],
      )
    ).rows,
    changes: (
      await c.query<Change>(
        `SELECT entity_key, field, old_value, new_value, actor, created_at FROM catalogue_changes
          WHERE entity_key = $1 OR entity_key LIKE $2 ORDER BY created_at DESC LIMIT 30`,
        [slug, `${slug}/%`],
      )
    ).rows,
  }));
  const lineEdit = (field: string) => edits.find((e) => e.scope === "line" && e.field === field);
  const optionEdit = (option: string) => edits.find((e) => e.scope === "option" && e.key === `${slug}/${option}`);
  const itemEdits = (id: string) =>
    Object.fromEntries(edits.filter((e) => e.scope === "item" && e.key === `${slug}/${id}`).map((e) => [e.field, e.value]));

  const items = itemsOf(slug);
  const cover = covers[slug] ?? P[cat.media]?.[0];
  const original: Record<string, string> = {
    name: base.name,
    blurb: base.blurb,
    price: base.from === null ? priceTbc : dram(base.from),
    status: base.status === "open" ? "On sale" : "Available soon",
    cover: "the original picture",
  };
  const changed = ["name", "blurb", "price", "status", "cover"].filter((f) => lineEdit(f));

  return (
    <>
      <p>
        <Link className="adm-back" href="/admin/products">
          ← All products
        </Link>
      </p>
      <h1>{cat.name}</h1>
      <p className="adm-hint">
        {cat.status === "open" ? "On sale" : "Available soon"} ·{" "}
        <a href={cat.href ?? `/shop/${slug}`} target="_blank" rel="noreferrer">
          see it on the site
        </a>
      </p>

      <div className="adm-two">
        <section className="adm-card">
          <h2>The line</h2>
          <ActionForm action={saveLine} submit="Save">
            <input type="hidden" name="slug" value={slug} />
            <label className="adm-field">
              <span>Name</span>
              <input name="name" defaultValue={cat.name} maxLength={60} required />
            </label>
            <label className="adm-field">
              <span>Short text under the name</span>
              <textarea name="blurb" defaultValue={cat.blurb} maxLength={400} rows={3} required />
            </label>
            <label className="adm-field">
              <span>Price in dram (each)</span>
              <input name="price" inputMode="numeric" defaultValue={cat.from ?? ""} placeholder="1500" />
            </label>
            <label className="adm-check">
              <input type="checkbox" name="reply" defaultChecked={cat.from === null} /> Price in Arpine&apos;s reply (no
              price on the site)
            </label>
            {base.status === "open" ? (
              <label className="adm-field">
                <span>Status</span>
                <select name="status" defaultValue={cat.status}>
                  <option value="open">On sale</option>
                  <option value="soon">Available soon (paused: nobody can order it)</option>
                </select>
              </label>
            ) : (
              <p className="adm-hint">This line is “Available soon” in the code: it has no page to open yet.</p>
            )}
          </ActionForm>
          {changed.length ? (
            <div className="adm-changed">
              <p className="adm-hint">Changed here:</p>
              {changed.map((field) => (
                <ActionForm key={field} action={resetLineField} submit="Back to original" className="adm-form adm-form--inline adm-again">
                  <input type="hidden" name="slug" value={slug} />
                  <input type="hidden" name="field" value={field} />
                  <span>
                    <strong>{field === "blurb" ? "text" : field}</strong> (original: {original[field]})
                  </span>
                </ActionForm>
              ))}
            </div>
          ) : null}
        </section>

        <section className="adm-card">
          <h2>Cover picture</h2>
          <p className="adm-hint">The picture on the line&apos;s tile in the shop.</p>
          {cover ? <img className="adm-pic__current" src={cover.thumb} alt="" /> : null}
          <PictureForm fields={{ target: "cover", slug }} submit="Upload new cover" />
        </section>
      </div>

      {cat.variants?.options.length ? (
        <section className="adm-card">
          <h2>{cat.variants.label} prices</h2>
          <p className="adm-hint">Empty = the line&apos;s price ({priceWords(cat.from)}).</p>
          <ActionForm action={saveOptions} submit="Save prices">
            <input type="hidden" name="slug" value={slug} />
            {cat.variants.options.map((o, i) => {
              const own = cat.variants?.prices && Object.prototype.hasOwnProperty.call(cat.variants.prices, o);
              const p = own ? cat.variants!.prices![o] : undefined;
              return (
                <div key={o} className="adm-option">
                  <label className="adm-field">
                    <span>
                      {o}
                      {optionEdit(o) ? " (changed here)" : ""}
                    </span>
                    <input name={`price${i}`} inputMode="numeric" defaultValue={typeof p === "number" ? p : ""} />
                  </label>
                  <label className="adm-check">
                    <input type="checkbox" name={`reply${i}`} defaultChecked={p === null} /> Price in Arpine&apos;s reply
                  </label>
                </div>
              );
            })}
          </ActionForm>
        </section>
      ) : null}

      {items.length ? (
        <section className="adm-card">
          <h2>Items ({items.length})</h2>
          <p className="adm-hint">
            Open an item to change it. A hidden item is not shown in the shop and cannot be ordered; a sold-out one is
            shown but cannot be ordered.
          </p>
          <div className="adm-items">
            {items.map((it) => {
              const e = itemEdits(it.id);
              const own = Object.prototype.hasOwnProperty.call(e, "price");
              const badges = [
                e.hidden || it.hidden ? "hidden" : "",
                e.soldOut ? "sold out" : "",
                own ? priceWords(e.price as number | null) : "",
                it.added ? "added here" : "",
              ].filter(Boolean);
              return (
                <details key={it.id} className="adm-item">
                  <summary>
                    {it.picture ? <img src={it.picture.thumb} alt="" loading="lazy" /> : null}
                    <span>
                      <strong>{it.label}</strong>
                      {badges.length ? <em> · {badges.join(" · ")}</em> : null}
                    </span>
                  </summary>
                  <ActionForm action={saveItem} submit="Save">
                    <input type="hidden" name="slug" value={slug} />
                    <input type="hidden" name="id" value={it.id} />
                    {it.nameEditable ? (
                      <label className="adm-field">
                        <span>Name</span>
                        <input name="name" defaultValue={it.label} maxLength={60} />
                      </label>
                    ) : null}
                    <label className="adm-field">
                      <span>Own price in dram (empty = the line&apos;s)</span>
                      <input name="price" inputMode="numeric" defaultValue={typeof e.price === "number" ? e.price : ""} />
                    </label>
                    <label className="adm-check">
                      <input type="checkbox" name="reply" defaultChecked={own && e.price === null} /> Price in Arpine&apos;s reply
                    </label>
                    <label className="adm-check">
                      <input type="checkbox" name="soldOut" defaultChecked={e.soldOut === true} /> Sold out
                    </label>
                    <label className="adm-check">
                      <input type="checkbox" name="hidden" defaultChecked={e.hidden === true} /> Hidden from the shop
                    </label>
                  </ActionForm>
                  {it.pictureEditable ? (
                    <PictureForm fields={{ target: "item", slug, id: it.id }} submit="Upload new picture" />
                  ) : null}
                  {Object.keys(e).length ? (
                    <ActionForm action={resetItem} submit="Back to original" className="adm-form adm-again">
                      <input type="hidden" name="slug" value={slug} />
                      <input type="hidden" name="id" value={it.id} />
                    </ActionForm>
                  ) : null}
                  {it.added ? (
                    <ActionForm action={removeAdded} submit="Remove this item" danger confirm={`Remove ${it.label} from the shop?`}>
                      <input type="hidden" name="slug" value={slug} />
                      <input type="hidden" name="id" value={it.id} />
                    </ActionForm>
                  ) : null}
                </details>
              );
            })}
          </div>
        </section>
      ) : null}

      {ADDABLE.has(slug) ? (
        <section className="adm-card">
          <h2>Add a new item</h2>
          <p className="adm-hint">It gets the next number, and the line&apos;s price unless you give it its own.</p>
          <PictureForm fields={{ target: "add", slug }} submit="Add to the shop">
            <label className="adm-field">
              <span>Name (empty = “no. …”)</span>
              <input name="name" maxLength={60} />
            </label>
          </PictureForm>
        </section>
      ) : null}

      <section className="adm-card">
        <h2>Changes</h2>
        {changes.length ? (
          <ul className="adm-history">
            {changes.map((h, i) => (
              <li key={i}>
                {when(h.created_at)} · <strong>{h.actor}</strong> · {h.entity_key === slug ? "" : `${h.entity_key.split("/").slice(1).join("/")} · `}
                {FIELD_WORDS[h.field] ?? h.field}: {h.old_value ?? "—"} → {h.new_value ?? "original"}
              </li>
            ))}
          </ul>
        ) : (
          <p className="adm-hint">No changes yet.</p>
        )}
      </section>
    </>
  );
}
