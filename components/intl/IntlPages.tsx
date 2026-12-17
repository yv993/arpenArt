// THE ARMENIAN AND RUSSIAN PAGES (lib/intl.ts says why they exist). One
// file draws all five kinds — home, shop, a line, about, the shops — for
// both languages; app/hy/** and app/ru/** only name the language.
//
// Plain pages on purpose: a heading, her words translated, the pictures and
// the way to the English page where the order is placed. The English pages'
// scenes (the globe, the lane, the fridge) stay English-only.
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Chrome from "@/components/Chrome";
import TextFX from "@/components/TextFX";
import { brand, categories, covers, hrefOf } from "@/lib/content";
import { itemsOf } from "@/lib/catalogue";
import { catalogue } from "@/lib/server/catalogue";
import { origin } from "@/lib/site";
import { orgLd, personLd, socialImage } from "@/lib/seo";
import {
  amount,
  deliveryIn,
  intlLines,
  LANG_NAMES,
  languagesOf,
  LANGS,
  linePath,
  townsIn,
  twinOf,
  GUIDE_PATH,
  WORDS,
  type Lang,
} from "@/lib/intl";
import products from "@/lib/products.json";
import "@/app/intl.css";

// ---- metadata ---------------------------------------------------------------

const LOCALES = { en: "en_US", hy: "hy_AM", ru: "ru_RU" } as const;

/** One page's title, description, canonical, hreflang and social card.
 *  `title` is written out whole: the layout's template would add the
 *  English brand. */
function meta(lang: Lang, enPath: string | null, title: string, description: string, own?: string): Metadata {
  const w = WORDS[lang];
  const path = own ?? (enPath && twinOf(enPath, lang)) ?? `/${lang}`;
  // a page with no English twin (the guide) names no other languages
  const languages = enPath ? languagesOf(enPath) : undefined;
  const full = title.includes(w.brand) ? title : `${title} | ${w.brand}`;
  return {
    title: { absolute: full },
    description,
    alternates: { canonical: path, ...(languages ? { languages } : {}) },
    openGraph: {
      type: "website",
      siteName: w.brand,
      locale: w.locale,
      ...(languages
        ? { alternateLocale: (["en", ...LANGS] as const).filter((l) => l !== lang).map((l) => LOCALES[l]) }
        : {}),
      images: [socialImage],
      title: full,
      description,
      url: path,
    },
    twitter: { card: "summary_large_image", title: full, description },
  };
}

export const homeMeta = (lang: Lang) => meta(lang, "/", WORDS[lang].home.title, WORDS[lang].home.description);
export const shopMeta = (lang: Lang) => meta(lang, "/shop", WORDS[lang].shop.title, WORDS[lang].shop.description);
export const aboutMeta = (lang: Lang) => meta(lang, "/about", WORDS[lang].about.title, WORDS[lang].about.description);
export const storesMeta = (lang: Lang) =>
  meta(lang, "/find-in-store", WORDS[lang].stores.title, WORDS[lang].stores.description);

export const guideMeta = (lang: Lang) => {
  const g = WORDS[lang].guide;
  return g ? meta(lang, null, g.title, g.description, GUIDE_PATH) : {};
};

export async function lineMeta(lang: Lang, slug: string): Promise<Metadata> {
  await catalogue();
  const cat = categories.find((c) => c.slug === slug);
  const lw = WORDS[lang].lines[slug];
  if (!cat || !lw) return {};
  const m = meta(lang, hrefOf(cat), lw.title, lw.description, linePath(lang, slug));
  // a line taken off sale: the page says so, and is not indexed
  return cat.status === "open" ? m : { ...m, robots: { index: false, follow: true } };
}

// ---- shared pieces ----------------------------------------------------------

/** the three languages, each linking to this page's version (a page with
 *  no twin — the guide — links to the other languages' home pages) */
function Langs({ lang, enPath }: { lang: Lang; enPath: string | null }) {
  const twin = (l: Lang) => (enPath ? (twinOf(enPath, l) ?? `/${l}`) : l === lang ? GUIDE_PATH : `/${l}`);
  const here = { en: enPath ?? "/", hy: twin("hy"), ru: twin("ru") };
  return (
    <nav className="ap-intl__langs" aria-label={WORDS[lang].ui.languages}>
      {(["en", ...LANGS] as const).map((l) => (
        <Link key={l} href={here[l]} hrefLang={l} lang={l} aria-current={l === lang ? "true" : undefined}>
          {LANG_NAMES[l]}
        </Link>
      ))}
    </nav>
  );
}

type Pic = { src: string; thumb?: string; w: number; h: number; avg?: string };

/** a line's picture for its tile: her cover, else its first item */
function coverOf(slug: string): Pic | null {
  const c = covers[slug];
  if (c) return c;
  return itemsOf(slug).find((i) => !i.hidden && i.picture)?.picture ?? null;
}

const priceText = (lang: Lang, from: number | null) =>
  from === null ? WORDS[lang].ui.priceTbc : WORDS[lang].ui.from(amount(from));

/** the lines as tiles — the English shop's grid and its classes */
function Tiles({ lang, except, level = 2 }: { lang: Lang; except?: string; level?: 2 | 3 }) {
  const H = level === 2 ? "h2" : "h3";
  return (
    <ul className="ap-cats">
      {intlLines()
        .filter((c) => c.slug !== except)
        .map((c, i) => {
          const lw = WORDS[lang].lines[c.slug];
          const pic = coverOf(c.slug);
          return (
            <li className="ap-cat" key={c.slug}>
              <Link href={linePath(lang, c.slug)}>
                {pic && (
                  <div className="ap-cat__fig" style={{ background: pic.avg }}>
                    <img
                      src={pic.thumb ?? pic.src}
                      width={pic.w}
                      height={pic.h}
                      alt={`${lw.name} — ${WORDS[lang].artist}`}
                      loading={i < 2 ? "eager" : "lazy"}
                      decoding="async"
                    />
                  </div>
                )}
                <div className="ap-cat__row">
                  <H>{lw.name}</H>
                </div>
                <p className="ap-cat__blurb">{priceText(lang, c.from)}</p>
              </Link>
            </li>
          );
        })}
    </ul>
  );
}

function Delivery({ lang }: { lang: Lang }) {
  const w = WORDS[lang];
  return (
    <>
      <h2 className="ap-intl__h">{w.ui.deliveryHeading}</h2>
      <ul className="ap-intl__list">
        {deliveryIn(lang).map((d) => (
          <li key={d.id}>
            <strong>{d.label}</strong> — {d.price ? `${amount(d.price)} ֏` : w.ui.free}. {d.eta}
          </li>
        ))}
      </ul>
      <p className="ap-honest">{w.ui.honest}</p>
    </>
  );
}

/** the way to the Armenian guide, where the language has one */
function GuideLink({ lang }: { lang: Lang }) {
  const g = WORDS[lang].guide;
  if (!g) return null;
  return (
    <p className="ap-intl__guide">
      <Link href={GUIDE_PATH}>{g.link} →</Link>
    </p>
  );
}

const Ld = ({ data }: { data: unknown }) => (
  <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />
);

function breadcrumb(lang: Lang, rest: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [{ name: WORDS[lang].ui.home, path: `/${lang}` }, ...rest].map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.name,
      item: origin + c.path,
    })),
  };
}

/** the page's frame: the bar, the language switch, the section, the runner
 *  the footer's heading needs (TextFX is mounted per page — app/layout.tsx) */
function Frame({ lang, enPath, children }: { lang: Lang; enPath: string | null; children: React.ReactNode }) {
  return (
    <>
      <Chrome />
      <div className="ap-sec ap-intl" lang={lang}>
        <Langs lang={lang} enPath={enPath} />
        {children}
      </div>
      <TextFX />
    </>
  );
}

// ---- the pages --------------------------------------------------------------

export async function IntlHome({ lang }: { lang: Lang }) {
  await catalogue();
  const w = WORDS[lang];
  const towns = townsIn(lang).map((t) => t.town);
  return (
    <Frame lang={lang} enPath="/">
      <div className="ap-sec__head">
        <p className="ap-kicker">{w.home.kicker}</p>
        <h1 className="ap-h2">{w.home.h1}</h1>
        <p className="ap-lede">{w.home.lede}</p>
      </div>
      <div className="ap-intl__text">
        {w.home.text.map((t) => (
          <p key={t}>{t}</p>
        ))}
      </div>
      <p className="ap-intl__cta">
        <Link className="ap-btn" href={`/${lang}/shop`}>
          {w.ui.shop}
        </Link>
      </p>
      <GuideLink lang={lang} />

      <h2 className="ap-intl__h">{w.home.linesHeading}</h2>
      <Tiles lang={lang} level={3} />

      <h2 className="ap-intl__h">{w.home.artistHeading}</h2>
      <div className="ap-intl__text">
        <p>{w.home.artistText}</p>
        <p>
          <Link href={`/${lang}/about`}>{w.home.artistLink} →</Link>
        </p>
      </div>

      <h2 className="ap-intl__h">{w.home.storesHeading}</h2>
      <div className="ap-intl__text">
        <p>
          {w.home.storesText} ({towns.join(", ")})
        </p>
        <p>
          <Link href={`/${lang}/find-in-store`}>{w.home.storesLink} →</Link>
        </p>
      </div>

      <h2 className="ap-intl__h">{w.home.orderHeading}</h2>
      <div className="ap-intl__text">
        <p>{w.home.orderText}</p>
      </div>
      <Delivery lang={lang} />

      <Ld
        data={{
          "@context": "https://schema.org",
          "@graph": [
            personLd(),
            orgLd(),
            {
              "@type": "WebPage",
              "@id": `${origin}/${lang}#page`,
              url: `${origin}/${lang}`,
              name: w.home.title,
              description: w.home.description,
              inLanguage: lang,
              isPartOf: { "@id": origin + "/#site" },
              about: { "@id": origin + "/#org" },
            },
          ],
        }}
      />
    </Frame>
  );
}

export async function IntlShop({ lang }: { lang: Lang }) {
  await catalogue();
  const w = WORDS[lang];
  return (
    <Frame lang={lang} enPath="/shop">
      <div className="ap-sec__head">
        <p className="ap-kicker">({w.ui.shop})</p>
        <h1 className="ap-h2">{w.shop.h1}</h1>
        <p className="ap-lede">{w.shop.lede}</p>
      </div>
      <GuideLink lang={lang} />
      <Tiles lang={lang} />
      <Delivery lang={lang} />
      <Ld data={breadcrumb(lang, [{ name: w.ui.shop, path: `/${lang}/shop` }])} />
    </Frame>
  );
}

export async function IntlLine({ lang, slug }: { lang: Lang; slug: string }) {
  await catalogue();
  const w = WORDS[lang];
  const lw = w.lines[slug];
  const cat = categories.find((c) => c.slug === slug);
  if (!cat || !lw) notFound();
  const enPath = hrefOf(cat);

  const crumbs = (
    <nav className="ap-crumb" aria-label="Breadcrumb">
      <Link href={`/${lang}/shop`}>{w.ui.shop}</Link>
      <span aria-hidden>/</span>
      <span aria-current="page">{lw.name}</span>
    </nav>
  );

  if (cat.status !== "open") {
    return (
      <Frame lang={lang} enPath={enPath}>
        {crumbs}
        <div className="ap-sec__head">
          <p className="ap-kicker">({lw.name})</p>
          <h1 className="ap-h2">{w.ui.soonTitle}</h1>
          <p className="ap-lede">{w.ui.soonText}</p>
        </div>
        <Link className="ap-btn" href={`/${lang}/shop`}>
          {w.ui.shop}
        </Link>
      </Frame>
    );
  }

  // the pictures the English page shows, hidden ones left out
  const items = itemsOf(slug)
    .filter((i) => !i.hidden && i.picture)
    .slice(0, 24);
  const label = (id: string, name: string) => (/no\. \S+$/.test(name) ? `${lw.item} № ${id}` : `${lw.item} «${name}»`);
  const pic = coverOf(slug);

  const product =
    cat.from !== null
      ? {
          "@context": "https://schema.org",
          "@type": "Product",
          name: `${lw.name} — ${w.brand}`,
          description: lw.description,
          brand: { "@type": "Brand", name: brand.name },
          creator: { "@id": origin + "/#artist" },
          ...(pic ? { image: origin + pic.src } : {}),
          offers: {
            "@type": "Offer",
            price: cat.from,
            priceCurrency: "AMD",
            availability: "https://schema.org/InStock",
            url: origin + linePath(lang, slug),
          },
        }
      : null;
  const crumbLd = breadcrumb(lang, [
    { name: w.ui.shop, path: `/${lang}/shop` },
    { name: lw.name, path: linePath(lang, slug) },
  ]);

  return (
    <Frame lang={lang} enPath={enPath}>
      {crumbs}
      <div className="ap-sec__head">
        <h1 className="ap-h2">{lw.h1}</h1>
        <p className="ap-intl__price">{priceText(lang, cat.from)}</p>
      </div>
      <div className="ap-intl__text">
        {lw.text.map((t) => (
          <p key={t}>{t}</p>
        ))}
        {lw.more && <p>{lw.more}</p>}
      </div>
      <div className="ap-intl__cta">
        <Link className="ap-btn" href={enPath} hrefLang="en">
          {w.ui.order}
        </Link>
        <span className="ap-intl__note">{w.ui.orderNote}</span>
      </div>

      {items.length > 0 && (
        <>
          <h2 className="ap-intl__h">{w.ui.designs}</h2>
          <ul className="ap-intl__gal">
            {items.map((it) => (
              <li key={it.id}>
                <figure>
                  <img
                    src={it.picture!.thumb}
                    width={it.picture!.w}
                    height={it.picture!.h}
                    alt={`${label(it.id, it.label)} — ${w.artist}`}
                    loading="lazy"
                    decoding="async"
                    style={{ background: it.picture!.avg }}
                  />
                  <figcaption>{label(it.id, it.label)}</figcaption>
                </figure>
              </li>
            ))}
          </ul>
        </>
      )}

      <Delivery lang={lang} />
      <GuideLink lang={lang} />

      <h2 className="ap-intl__h">{w.ui.otherLines}</h2>
      <Tiles lang={lang} except={slug} level={3} />

      <Ld data={product ? [product, crumbLd] : [crumbLd]} />
    </Frame>
  );
}

type Shot = { src: string; w: number; h: number; avg: string };
const portrait = (products as unknown as Record<string, Shot[]>).about?.[0];

export async function IntlAbout({ lang }: { lang: Lang }) {
  await catalogue();
  const w = WORDS[lang];
  return (
    <Frame lang={lang} enPath="/about">
      <div className="ap-sec__head">
        <p className="ap-kicker">({w.ui.about})</p>
        <h1 className="ap-h2">{w.about.h1}</h1>
      </div>
      <div className="ap-intl__about">
        {portrait && (
          <img
            src={portrait.src}
            width={portrait.w}
            height={portrait.h}
            alt={w.artist}
            decoding="async"
            style={{ background: portrait.avg }}
          />
        )}
        <div className="ap-intl__text">
          {w.about.text.map((t) => (
            <p key={t}>{t}</p>
          ))}
          <p>
            <Link href={`/${lang}/shop`}>{w.ui.shop} →</Link>
          </p>
        </div>
      </div>
      <Ld data={{ "@context": "https://schema.org", ...personLd() }} />
    </Frame>
  );
}

export async function IntlStores({ lang }: { lang: Lang }) {
  await catalogue();
  const w = WORDS[lang];
  return (
    <Frame lang={lang} enPath="/find-in-store">
      <div className="ap-sec__head">
        <p className="ap-kicker">({w.ui.stores})</p>
        <h1 className="ap-h2">{w.stores.h1}</h1>
        <p className="ap-lede">{w.stores.lede}</p>
      </div>
      {townsIn(lang).map((t) => (
        <section key={t.id}>
          <h2 className="ap-intl__h">
            {t.town} {t.region !== t.town && <span className="ap-intl__note">({t.region})</span>}
          </h2>
          <ul className="ap-intl__shops">
            {t.shops.map((s) => (
              <li key={s.id}>
                <strong>{s.shop}</strong>
                <span>{lang === "hy" ? s.addressAm : s.address}</span>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${s.addressLat},${s.addressLng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {w.stores.map} ↗
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <Ld data={breadcrumb(lang, [{ name: w.ui.stores, path: `/${lang}/find-in-store` }])} />
    </Frame>
  );
}

/** /hy/hushanverner — the guide to the plain word (lib/intl.ts `guide`).
 *  Every fact on it — lines, prices, shops, delivery — is read from the
 *  catalogue, so it changes with the shop. */
export async function IntlGuide({ lang }: { lang: Lang }) {
  await catalogue();
  const w = WORDS[lang];
  const g = w.guide;
  if (!g) notFound();
  const lines = intlLines();
  const open = new Set(lines.map((c) => c.slug));
  const prices = lines.map((c) => c.from).filter((p): p is number => p !== null);
  const world = deliveryIn(lang).find((d) => d.id === "world");
  const faq = g.faq({
    min: amount(Math.min(...prices)),
    max: amount(Math.max(...prices)),
    tbc: lines.some((c) => c.from === null),
    shops: townsIn(lang)
      .flatMap((t) => t.shops.map((s) => `${s.shop} (${t.town})`))
      .join(", "),
    worldEta: world?.eta ?? "",
    worldPrice: world ? amount(world.price) : "",
  });
  const name = (slug: string) => w.lines[slug]?.name ?? slug;

  return (
    <Frame lang={lang} enPath={null}>
      <nav className="ap-crumb" aria-label="Breadcrumb">
        <Link href={`/${lang}`}>{w.ui.home}</Link>
        <span aria-hidden>/</span>
        <span aria-current="page">{g.kicker.replace(/[()]/g, "")}</span>
      </nav>
      <div className="ap-sec__head">
        <p className="ap-kicker">{g.kicker}</p>
        <h1 className="ap-h2">{g.h1}</h1>
      </div>
      <div className="ap-intl__text">
        {g.intro.map((t) => (
          <p key={t}>{t}</p>
        ))}
      </div>

      <h2 className="ap-intl__h">{g.linesHeading}</h2>
      <div className="ap-intl__blocks">
        {lines.map((c, i) => {
          const pitch = g.pitch[c.slug];
          if (!pitch) return null;
          const pic = coverOf(c.slug);
          return (
            <section className="ap-intl__block" key={c.slug}>
              {pic && (
                <Link href={linePath(lang, c.slug)} tabIndex={-1} aria-hidden>
                  <img
                    src={pic.thumb ?? pic.src}
                    width={pic.w}
                    height={pic.h}
                    alt=""
                    loading={i < 2 ? "eager" : "lazy"}
                    decoding="async"
                    style={{ background: pic.avg }}
                  />
                </Link>
              )}
              <div>
                <h3>
                  <Link href={linePath(lang, c.slug)}>{pitch.h}</Link>
                </h3>
                <p>{pitch.text}</p>
                <p className="ap-intl__price">{priceText(lang, c.from)}</p>
              </div>
            </section>
          );
        })}
      </div>

      <h2 className="ap-intl__h">{g.occasionsHeading}</h2>
      <div className="ap-intl__text">
        {g.occasions.map((o) => {
          const fits = o.lines.filter((s) => open.has(s));
          return (
            <div key={o.h}>
              <h3 className="ap-intl__h3">{o.h}</h3>
              <p>{o.text}</p>
              {fits.length > 0 && (
                <p className="ap-intl__fits">
                  {fits.map((s, i) => (
                    <span key={s}>
                      {i > 0 && " · "}
                      <Link href={linePath(lang, s)}>{name(s)}</Link>
                    </span>
                  ))}
                </p>
              )}
            </div>
          );
        })}
      </div>

      <h2 className="ap-intl__h">{g.storesHeading}</h2>
      <p className="ap-intl__text">{g.storesText}</p>
      <ul className="ap-intl__shops">
        {townsIn(lang).flatMap((t) =>
          t.shops.map((s) => (
            <li key={s.id}>
              <strong>{s.shop}</strong>
              <span>
                {t.town}, {lang === "hy" ? s.addressAm : s.address}
              </span>
            </li>
          )),
        )}
      </ul>
      <p className="ap-intl__guide">
        <Link href={`/${lang}/find-in-store`}>{w.home.storesLink} →</Link>
      </p>

      <h2 className="ap-intl__h">{g.faqHeading}</h2>
      <div className="ap-intl__faq">
        {faq.map((f) => (
          <details key={f.q} open>
            <summary>{f.q}</summary>
            <p>{f.a}</p>
          </details>
        ))}
      </div>

      <p className="ap-intl__cta">
        <Link className="ap-btn" href={`/${lang}/shop`}>
          {w.ui.shop}
        </Link>
      </p>

      <Ld
        data={[
          breadcrumb(lang, [{ name: g.kicker.replace(/[()]/g, ""), path: GUIDE_PATH }]),
          {
            "@context": "https://schema.org",
            "@type": "ItemList",
            name: g.linesHeading,
            itemListElement: lines
              .filter((c) => g.pitch[c.slug])
              .map((c, i) => ({
                "@type": "ListItem",
                position: i + 1,
                name: g.pitch[c.slug].h,
                url: origin + linePath(lang, c.slug),
              })),
          },
          {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            inLanguage: lang,
            mainEntity: faq.map((f) => ({
              "@type": "Question",
              name: f.q,
              acceptedAnswer: { "@type": "Answer", text: f.a },
            })),
          },
        ]}
      />
    </Frame>
  );
}
