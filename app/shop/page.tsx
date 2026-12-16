import type { Metadata } from "next";
import Link from "next/link";
import Chrome from "@/components/Chrome";
import CatFig, { soloSoon } from "@/components/CatFig";
import ShopStrip, { type StripCat } from "@/components/ShopStrip";
import { categories, covers, hrefOf, soon, stockists, towns } from "@/lib/content";
import { lineCount } from "@/lib/lineCounts";
import { SoonLink } from "@/components/Soon";
import products from "@/lib/products.json";
import artworks from "@/lib/artworks.json";
import TextFX from "@/components/TextFX";
import { pageMeta, shopDescription } from "@/lib/seo";
import { catalogue } from "@/lib/server/catalogue";

type Shot = { id: string; src: string; thumb: string; w: number; h: number; alpha: boolean; avg: string };
type Art = { id: string; src: string; thumb: string; w: number; h: number; avg: string };
const P = products as Record<string, Shot[]>;
const ART = artworks as Art[];

// BUILT FROM THE CATALOGUE, not typed: a hand-written list here sat at eight
// lines while the grid below rendered eleven — every category added after it
// was silently missing from the shop's own search snippet. And only the OPEN
// lines since 2026-10-31 (lib/seo.ts): the snippet listed t-shirts, cups,
// plates and puzzles, which nobody could buy (the last three left the shop
// on 2026-11-04).
export const metadata: Metadata = pageMeta({ title: "Shop", description: shopDescription, path: "/shop" });

export default async function ShopPage() {
  // the shop as the admin panel left it (lib/server/catalogue.ts)
  await catalogue();
  // «Yerevan, Dilijan and Garni», from the towns that have shops
  const names = towns.map((t) => t.town);
  const townList = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names.join("");

  // One panel per category. A line still waiting on its shoot has no
  // photograph, so it borrows the first artwork of its swatch — the same
  // substitution CatFig makes, so the two layers never disagree.
  const strip: StripCat[] = categories.map((c) => {
    const shots = P[c.media] ?? [];
    const swatch = c.swatch?.length ? ART.find((a) => a.id === c.swatch![0]) : undefined;
    const first = shots[0] ?? swatch;
    // the client's own tile cover first (content.ts `covers`, 2026-09-15),
    // then the line's first photograph, then the swatch
    const cover = covers[c.slug];
    return {
      slug: c.slug,
      name: c.name,
      href: hrefOf(c),
      from: c.from,
      status: c.status,
      blurb: c.blurb,
      photo: cover
        ? { src: cover.src, w: cover.w, h: cover.h, avg: cover.avg }
        : first
          ? { src: first.src, w: first.w, h: first.h, avg: first.avg }
          : { src: "/hero/hero.webp", w: 1427, h: 1102, avg: "#d8b06a" },
      shots: shots.map((s) => ({ src: s.src, w: s.w, h: s.h, avg: s.avg })),
    };
  });

  return (
    <>
      <Chrome />
      <div className="ap-sec ap-shop">
        <div className="ap-sec__head">
          <p className="ap-kicker">(Shop)</p>
          {/* HER WORDS (client, change.pdf p8, 2026-09-15) — verbatim — on
              HER TWO LINES (change.pdf p4, 2026-09-21: «write it in 2 lines,
              TAKE IT WITH YOU up to the line»). One span per line, each
              revealed by the runner on its own; CSS keeps the first from
              wrapping wherever the screen is wide enough to hold it. */}
          <h1 className="ap-h2 ap-shop__title">
            <span data-tfx="focus">ONE ILLUSTRATION. MANY WAYS TO</span>
            <span data-tfx="focus" data-tfx-delay="0.16">
              TAKE IT WITH YOU
            </span>
          </h1>
          <p className="ap-lede">
            Your favorite Arpen Art illustrations appear across a growing collection of objects — made to
            wear, use, collect, gift and keep.
          </p>
        </div>
        {/* the moved layer: hover one panel and it takes the room. The grid
            below is the same categories and stays the whole page on phones,
            under reduced motion and without JS. */}
        <ShopStrip cats={strip} />

        <ul className="ap-cats">
          {categories.map((c, i) => (
            <li
              className="ap-cat"
              key={c.slug}
              data-soon={c.status === "soon" || undefined}
              data-solo={soloSoon(categories, i) || undefined}
            >
              {/* no price under the name (change.pdf p8); a closed line opens
                  the Available Soon window, not a page */}
              {c.status === "open" ? (
                <Link href={hrefOf(c)} aria-label={lineCount(c.slug) ? `${c.name}, ${lineCount(c.slug)}` : c.name}>
                  {/* the first card is this page's LCP on a phone (2026-10-05
                      package) — see CatFig */}
                  <CatFig cat={c} eager={i === 0} />
                  <div className="ap-cat__row">
                    <h2>{c.name}</h2>
                    {lineCount(c.slug) && <span className="ap-cat__count">{lineCount(c.slug)}</span>}
                  </div>
                  <p className="ap-cat__blurb">{c.blurb}</p>
                </Link>
              ) : (
                <SoonLink name={c.name} aria-label={`${c.name} — ${soon.tile}`}>
                  <CatFig cat={c} solo={soloSoon(categories, i)} />
                  <div className="ap-cat__row">
                    <h2>{c.name}</h2>
                    <span className="ap-cat__from is-soon">{soon.tile}</span>
                  </div>
                  <p className="ap-cat__blurb">{c.blurb}</p>
                </SoonLink>
              )}
            </li>
          ))}
        </ul>

        {/* where else her work is sold, read from the Find in store list; on
            the plain layer only, closing the grid it follows */}
        <p className="ap-shop__stock">
          Also in {stockists.length} shops in {townList}.{" "}
          <Link href="/find-in-store">
            Find a shop <span aria-hidden="true">→</span>
          </Link>
        </p>
      </div>
      {/* splits and reveals the [data-tfx] headings — page-mounted so it
          cannot run before this page hydrates */}
      <TextFX />
    </>
  );
}
