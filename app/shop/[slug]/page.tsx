import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { indexable, origin } from "@/lib/site";
import Chrome from "@/components/Chrome";
import Link from "next/link";
import CategoryView, { OrderingSteps } from "@/components/CategoryView";
import OtherLines from "@/components/OtherLines";
// One route serves eight product pages, so GSAP + ScrollTrigger ride along on
// all of them even though only the photographed ones render a lookbook —
// /shop/[slug] went from 110 kB to 159 kB First Load. next/dynamic was tried
// and measured: both /shop/postcards and /shop/totes still fetched a
// byte-identical set of 16 scripts, because the App Router preloads a route's
// whole client manifest either way. Left as a plain import rather than keep an
// optimisation that does not optimise. It also matters less than it looks:
// the home page loads GSAP already, so it is warm for anyone arriving there
// first, and the remaining categories get lookbooks as their photography lands.
import Lookbook from "@/components/Lookbook";
import Overture from "@/components/Overture";
import MorphHero from "@/components/MorphHero";
import StickerFolders from "@/components/StickerFolders";
import StickerSurfer from "@/components/StickerSurfer";
import ToteGallery, { type ToteShot } from "@/components/ToteGallery";
import ScarfDesigns from "@/components/ScarfDesigns";
import PaperTheatre from "@/components/PaperTheatre";
import KeychainSection from "@/components/keychains/KeychainSection";
import MagnetFridge from "@/components/MagnetFridge";
import BookmarkShelf, { type BookmarkShot } from "@/components/BookmarkShelf";
import PosterGallery, { type PosterShot } from "@/components/PosterGallery";
import type { Keychain } from "@/types/keychain";
import {
  brand,
  categories,
  hrefOf,
  isCollection,
  itemWords,
  keychainWall,
  lookbooks,
  morphs,
  overtures,
  paperTheatre,
  soon,
  withheldArt,
} from "@/lib/content";
import products from "@/lib/products.json";
import artworks from "@/lib/artworks.json";
import TextFX from "@/components/TextFX";
import { pageMeta } from "@/lib/seo";
import { catalogue } from "@/lib/server/catalogue";

type Art = { id: string; src: string; thumb: string; w: number; h: number; avg: string };
const ART = artworks as Art[];

type Shot = { id: string; src: string; thumb: string; w: number; h: number; alpha: boolean; avg: string };
const P = products as Record<string, Shot[]>;

// The rest angles repeat on a cycle rather than being random: this array is
// built on the server and again in the browser, and Math.random() would give
// the two runs different numbers and hydrate a mismatch. Eight values are
// enough that twenty-four keychains do not visibly repeat, and being derived
// from the index they are identical on both sides every time.
const LEANS = [-2.4, 1.6, -1.1, 2.8, -3.2, 0.9, 2.1, -1.8];
/** built for each page, not once: the admin panel changes the roll */
const keychainItems = (): Keychain[] => (P.keychain ?? []).map((s, i) => ({
  id: s.id,
  // NUMBERED, not named — the same rule the 57 illustrations follow. See the
  // note in types/keychain.ts: place names were tried and could not be
  // verified for 22 of the 24, and a wrong story on her product is worse
  // than no story.
  title: itemWords("keychains", s.id),
  src: s.src,
  thumb: s.thumb,
  w: s.w,
  h: s.h,
  avg: s.avg,
  lean: LEANS[i % LEANS.length],
}));

export const dynamicParams = false; // unknown slugs are a real 404, not a soft one

// (structured data below wants absolute URLs: `origin` comes from lib/site.ts)

// THE "AVAILABLE SOON" LINES HAVE A PAGE AT THEIR ADDRESS (2026-10-05). Their
// tiles open the small Available Soon window and never navigate (client,
// change.pdf p8), but the address still exists for anyone who has it — a
// shared or typed /shop/hoodies — and it answered "NOT HERE" under the home
// page's title, about a line the site itself announces. So the soon lines are built too, and say what the window
// says: her notice, the line's name, the way to the shop. Not indexed, and
// no Product markup: there is nothing to buy there yet.
// A COLLECTION (a category with its own `href`, outside /shop) gets no page
// here: its address is that href, and /shop/<its slug> is a 404 unless
// next.config.mjs RETIRED sends it on.
export function generateStaticParams() {
  return categories.filter((c) => !isCollection(c)).map((c) => ({ slug: c.slug }));
}

/** the line a /shop/<slug> address serves — never a collection */
const lineOf = (slug: string) => categories.find((c) => c.slug === slug && !isCollection(c));

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  await catalogue();
  const cat = lineOf(slug);
  if (!cat) return {};
  if (cat.status !== "open") {
    // never indexed; links followed exactly as the layout says (a robots
    // object replaces the layout's whole, so `follow` is restated)
    return { title: `${cat.name} — ${soon.tile}`, description: soon.copy, robots: { index: false, follow: indexable } };
  }
  // her blurb, and its own social card (lib/seo.ts) — a shared /shop/scarves
  // link used to preview as the home page
  return pageMeta({ title: cat.name, description: cat.blurb, path: hrefOf(cat) });
}

export default async function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  // the shop as the admin panel left it (lib/server/catalogue.ts)
  await catalogue();
  const cat = lineOf(slug);
  if (!cat) notFound();
  if (cat.status !== "open") {
    return (
      <>
        <Chrome />
        <div className="ap-sec ap-shop">
          <div className="ap-sec__head">
            {/* the same three lines the Available Soon window prints */}
            <p className="ap-kicker">({cat.name})</p>
            <h1 className="ap-h2">{soon.title}</h1>
            <p className="ap-lede">{soon.copy}</p>
          </div>
          <Link className="ap-btn" href="/shop">
            Go to the shop
          </Link>
        </div>
      </>
    );
  }

  // A lookbook only appears where the photography exists and content.ts names
  // a reading order for it. Any id in that order which is not in the manifest
  // drops out rather than rendering a hole.
  const book = lookbooks[cat.slug];
  const shots = book
    ? book.order.map((id) => P[cat.media]?.find((s) => s.id === id)).filter((s): s is Shot => !!s)
    : [];

  // The overture opens the page instead of the buy panel. Six is the floor:
  // below that the three columns cannot fill a screen without repeating.
  const ovt = overtures[cat.slug];
  const ovtShots = P[cat.media] ?? [];
  const opens = !!ovt && ovtShots.length >= 6;

  // the one illustration the paper theatre at the page's foot opens, with her
  // own words about it; left out if the line stops selling that picture
  const theatreSrc = (artworks as (Art & { text?: string })[]).find((a) => a.id === paperTheatre.art);
  const theatreArt =
    theatreSrc?.text && !withheldArt[cat.slug]?.includes(theatreSrc.id)
      ? { id: theatreSrc.id, src: theatreSrc.src, w: theatreSrc.w, h: theatreSrc.h, text: theatreSrc.text }
      : undefined;

  // The morph hero draws on the ARTWORK, not product photography — 20 cards
  // sampled evenly across the whole series, not the first twenty. (A stride of
  // 3 across 57 gives 19, and a 19-card ring built for 20 has a gap in it.)
  // …of the series THIS LINE SELLS: the deck is the page's shop window, and its
  // card backs read "No. 25", so a card the client took out of the postcard
  // catalogue (change 3.pdf p2, 2026-10-01 — `withheldArt`) must not be dealt
  // into it. Before this, the even stride landed on no. 25 itself.
  const morph = morphs[cat.slug];
  const morphPool = ART.filter((a) => !withheldArt[cat.slug]?.includes(a.id));
  const morphDeck = morph
    ? Array.from({ length: 20 }, (_, i) => morphPool[Math.round((i * (morphPool.length - 1)) / 19)])
    : [];

  // THE PRODUCT MARKUP CLAIMS ONLY A PRICE THE PAGE SHOWS (2026-11-01). It
  // used to carry `cat.from` on every open line, but only some pages print
  // it: the bespoke views below (sticker sheets, 3D stickers, magnets,
  // scarves, keychains, totes, and since change 5 the bookmarks) each show
  // `cat.from` ֏, and so does the
  // Overture's "from" line — while CategoryView names no figure at all since
  // prices left the catalogue (client, change.pdf p5 + p8, 2026-09-15). So
  // /shop/postcards claimed 1000 AMD and InStock with no ֏ anywhere on it
  // (measured on :4000, imgss/readiness-2026-10-31/fix2-server/
  // shop-prices.mjs). Where no price is shown, the Product entity is left out
  // entirely rather than kept without an offer: Google reads a Product with
  // no offers, review or rating as an invalid item. The breadcrumb stays.
  // Availability can be a plain InStock where it is claimed: this route
  // shows no Product for a line that is not open, and a sold-out piece
  // (content.ts `soldOut`) is one item of a line that still sells.
  // If a view starts or stops printing the price, change PRICED_VIEWS.
  // A NULL PRICE (change 5) is no price shown — the view prints «Price
  // confirmed by Arpine» — so such a line gets no Product either.
  const PRICED_VIEWS = ["stickers", "3d-stickers", "magnets", "scarves", "keychains", "totes", "bookmarks"];
  const price = cat.from;
  const showsPrice = price !== null && (opens || PRICED_VIEWS.includes(cat.slug));
  // The first product shot doubles as the Product image.
  const firstShot = P[cat.media]?.[0];
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: `${cat.name} — ${brand.name}`,
    description: cat.blurb,
    brand: { "@type": "Brand", name: brand.name },
    creator: { "@type": "Person", name: brand.artist },
    ...(firstShot ? { image: origin + firstShot.src } : {}),
    offers: {
      "@type": "Offer",
      price,
      priceCurrency: "AMD",
      availability: "https://schema.org/InStock",
    },
  };

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: origin + "/" },
      { "@type": "ListItem", position: 2, name: "Shop", item: origin + "/shop" },
      { "@type": "ListItem", position: 3, name: cat.name, item: origin + hrefOf(cat) },
    ],
  };

  return (
    <>
      <Chrome />
      {opens && (
        <Overture
          shots={ovtShots}
          name={cat.name}
          kicker={ovt.kicker}
          from={price}
        />
      )}
      {morph && (
        <MorphHero items={morphDeck} intro={morph.intro} cue={morph.cue} title={morph.title} copy={morph.copy} />
      )}
      {/* STICKERS DO NOT USE THE CATEGORY VIEW ANY MORE (client 2026-08-19:
          "remove this part, only … 3 sticker in folder must stay, also add
          price and user must can buy them"). That view is built to sell ONE
          object with any one of the 57 illustrations printed on it, and this
          line is now six fixed sheets — so its big hero, its shot strip and
          its 57-illustration picker were all asking a question that no longer
          has an answer here. The folders are the product; the buying moved
          into them. What is deliberately KEPT is the scaffolding that is not
          about choosing: the breadcrumb, the heading, the price floor and how
          ordering works. (The spec rows that used to follow the steps left
          every shop page on 2026-10-12 — see the foot below.) */}
      {cat.slug === "stickers" ? (
        <>
          <div className="ap-cv">
            <nav className="ap-crumb" aria-label="Breadcrumb">
              <Link href="/shop">Shop</Link>
              <span aria-hidden>/</span>
              <span aria-current="page">{cat.name}</span>
            </nav>
          </div>

          {/* THE FOLDERS CARRY THE PAGE'S H1. An earlier cut put "Stickers"
              above them and left "Six sheets of twenty" as an h2 underneath —
              two headings, twenty pixels apart, saying the same thing, and
              the blurb repeating the section copy under both. The category is
              already named by the breadcrumb, the tab title and the JSON-LD,
              so the page says it once, in the words that carry the most. */}
          <StickerFolders shots={P.stickers ?? []} slug={cat.slug} price={cat.from} heading="h1" />

          <div className="ap-cv">
            {/* HOW ORDERING WORKS, ALONE (2026-10-12). The MADE BY … PRICES
                panel (CategorySpec) stood under these steps on every bespoke
                line, and under the buy button on the postcards, until the
                client circled it on each page — change 4.pdf p3–p11, «սա էլ
                հանենք». Nothing holds its place: the steps sit where they
                sat and the page ends after them. Same on the five feet
                below. */}
            <div className="ap-sheets__foot">
              <OrderingSteps />
            </div>
          </div>
        </>
      ) : cat.slug === "3d-stickers" ? (
        /* Same shape as the sheets: the lane IS the product presentation, so
           CategoryView's hero and picker would only ask the question the lane
           already answers. The scaffolding that is not about choosing stays. */
        <>
          <div className="ap-cv">
            <nav className="ap-crumb" aria-label="Breadcrumb">
              <Link href="/shop">Shop</Link>
              <span aria-hidden>/</span>
              <span aria-current="page">{cat.name}</span>
            </nav>
          </div>

          <StickerSurfer shots={P.sticker3d ?? []} slug={cat.slug} price={cat.from} heading="h1" />

          <div className="ap-cv">
            <div className="ap-sheets__foot">
              <OrderingSteps />
            </div>
          </div>
        </>
      ) : cat.slug === "magnets" ? (
        /* The fourth bespoke line: thirty-five fixed magnets in one arranged
           grid, every one opening big in the shared lightbox. The fridge
           render that staged them above the grid is gone (client, change
           4.pdf p8–p9, 2026-10-12 — MagnetFridge.tsx says what left with it).
           Same scaffolding as the sheets, the lane and the wall. */
        <>
          <div className="ap-cv">
            <nav className="ap-crumb" aria-label="Breadcrumb">
              <Link href="/shop">Shop</Link>
              <span aria-hidden>/</span>
              <span aria-current="page">{cat.name}</span>
            </nav>
          </div>

          <MagnetFridge shots={P.magnet ?? []} slug={cat.slug} price={cat.from} heading="h1" />

          <div className="ap-cv">
            <div className="ap-sheets__foot">
              <OrderingSteps />
            </div>
          </div>
        </>
      ) : cat.slug === "bookmarks" ? (
        /* TWENTY-SEVEN FIXED BOOKMARKS (client, change 5.pdf p4, 2026-11-04),
           the magnets' scaffolding: breadcrumb, the shelf carrying the h1 —
           her heading and paragraph, the price, the shared back once, every
           design turning over to it — then how ordering works. */
        <>
          <div className="ap-cv">
            <nav className="ap-crumb" aria-label="Breadcrumb">
              <Link href="/shop">Shop</Link>
              <span aria-hidden>/</span>
              <span aria-current="page">{cat.name}</span>
            </nav>
          </div>

          <BookmarkShelf
            shots={(products as unknown as { bookmark?: BookmarkShot[] }).bookmark ?? []}
            back={(products as unknown as { bookmarkBack?: BookmarkShot[] }).bookmarkBack?.[0]}
            slug={cat.slug}
            price={cat.from}
            heading="h1"
          />

          <div className="ap-cv">
            <div className="ap-sheets__foot ap-sheets__foot--wide">
              <OrderingSteps />
              <OtherLines except={cat.slug} />
            </div>
          </div>
        </>
      ) : cat.slug === "posters" ? (
        /* FOUR FIXED POSTERS (client, change 5.pdf p5, 2026-11-04), the
           totes' scaffolding: the crumb on the gallery's own clearance, the
           gallery carrying the h1 — her heading and paragraph, the four, each
           opening its window on her wall — then how ordering works. NOT in
           PRICED_VIEWS: no price is shown (`from: null`, «Price confirmed by
           Arpine»), so the page carries the breadcrumb and no Product. */
        <>
          <div className="ap-pg__top">
            <nav className="ap-crumb" aria-label="Breadcrumb">
              <Link href="/shop">Shop</Link>
              <span aria-hidden>/</span>
              <span aria-current="page">{cat.name}</span>
            </nav>
          </div>

          <PosterGallery
            shots={(products as unknown as { poster?: PosterShot[] }).poster ?? []}
            slug={cat.slug}
            name={cat.name}
            price={cat.from}
            heading="h1"
          />

          <div className="ap-pg__foot">
            <OrderingSteps />
          </div>
        </>
      ) : cat.slug === "scarves" ? (
        /* THREE FIXED DESIGNS since the client's 2026-09-15 drop (change.pdf
           p10): the print, its photographs and her words per design, each with
           its own buy button. Same scaffolding as the sheets and the wall —
           breadcrumb, the section carrying the h1, then how ordering works.
           The generic view's roll and 57-picker asked a question this line
           no longer has. */
        <>
          {/* the crumb rides on the section's own clearance, as on /shop/totes
              — `.ap-sd__top` in shop.css for why */}
          <div className="ap-sd__top">
            <nav className="ap-crumb" aria-label="Breadcrumb">
              <Link href="/shop">Shop</Link>
              <span aria-hidden>/</span>
              <span aria-current="page">{cat.name}</span>
            </nav>
          </div>

          <ScarfDesigns cat={cat} heading="h1" />

          <div className="ap-cv">
            <div className="ap-sheets__foot">
              <OrderingSteps />
            </div>
          </div>
        </>
      ) : cat.slug === "keychains" ? (
        /* The third line whose presentation IS the product: twenty-four fixed
           objects, each a finished thing, so there is nothing for the 57-
           illustration picker to ask. Same scaffolding as the sheets and the
           lane — breadcrumb, then the wall carrying the h1, then how ordering
           works. */
        <>
          <div className="ap-cv">
            <nav className="ap-crumb" aria-label="Breadcrumb">
              <Link href="/shop">Shop</Link>
              <span aria-hidden>/</span>
              <span aria-current="page">{cat.name}</span>
            </nav>
          </div>

          <KeychainSection items={keychainItems()} wall={keychainWall} heading="h1" />

          <div className="ap-cv">
            <div className="ap-sheets__foot">
              <OrderingSteps />
            </div>
          </div>
        </>
      ) : cat.slug === "hoodies" || cat.slug === "puzzles" ? (
        /* T-SHIRTS AND PUZZLES (client, change 6.pdf p14, 2026-12-14: «նոր էջ
           ունենք, մայկաներ» and «փազլներ … 80 հատանոց են», each with her Drive
           folder). The totes' gallery and scaffolding, in their own words
           (content.ts tshirtWords / puzzleWords): each card opens its
           window, and the window is where it is bought. No price of hers
           yet on either line — both read «Price confirmed by Arpine». */
        <>
          <div className="ap-tg__top">
            <nav className="ap-crumb" aria-label="Breadcrumb">
              <Link href="/shop">Shop</Link>
              <span aria-hidden>/</span>
              <span aria-current="page">{cat.name}</span>
            </nav>
          </div>

          <ToteGallery
            shots={(products as unknown as Record<string, ToteShot[]>)[cat.slug === "hoodies" ? "tshirts" : "puzzles"] ?? []}
            slug={cat.slug}
            price={cat.from}
            heading="h1"
            line={cat.slug === "hoodies" ? "tshirts" : "puzzles"}
          />

          <div className="ap-tg__foot">
            <OrderingSteps />
          </div>
        </>
      ) : cat.slug === "totes" ? (
        /* THE TOTES ARE FOUR FIXED BAGS NOW, AND THE GALLERY IS THE PAGE
           (client, change 3.pdf p5, 2026-10-01, circling the whole buy panel
           under the cards — "Tote bags / Carry your favorite Armenian
           stories. / Choose an illustration" and its 57-picture grid: «էս
           մասը մենակ պետք չի, վերևում … դրանք հերիք են» — this part is not
           needed, the ones above are enough). So this line stopped rendering
           CategoryView, exactly as the sheets, the lane, the wall, the fridge
           and the scarves did before it: each card opens that bag's window,
           and the window is where it is bought (p4).
           KEPT, because none of it was about choosing an illustration: the
           breadcrumb and how ordering works (the spec rows that stood beside
           the steps went with every other page's on 2026-10-12 — change
           4.pdf p10). The crumb and the foot use the gallery's own wrappers
           rather than `.ap-cv` — see `.ap-tg__top` in shop.css for why. */
        <>
          <div className="ap-tg__top">
            <nav className="ap-crumb" aria-label="Breadcrumb">
              <Link href="/shop">Shop</Link>
              <span aria-hidden>/</span>
              <span aria-current="page">{cat.name}</span>
            </nav>
          </div>

          <ToteGallery
            shots={(products as unknown as { toteBags?: ToteShot[] }).toteBags ?? []}
            slug={cat.slug}
            price={cat.from}
            heading="h1"
          />

          <div className="ap-tg__foot">
            <OrderingSteps />
          </div>
        </>
      ) : (
        <CategoryView cat={cat} demoted={opens || !!morph} />
      )}
      {/* ONE POSTCARD, IN LAYERS (2026-12-01): after the buy panel and the
          ordering steps, never between a buyer and the offer. Only where the
          picture is one this line sells, and only with her words about it. */}
      {cat.slug === "postcards" && theatreArt && <PaperTheatre art={theatreArt} pick />}
      {/* THE TOTES' LOOKBOOK IS OFF the page (client, change 6.pdf p23,
          2026-12-14, under «THE WHOLE SERIES, OVER ONE SHOULDER» and its
          photo band: «էս տակի հատվածները էս էջի պետք չեն» — these lower
          parts are not needed on this page). The totes are the only line
          with a lookbook, so the data stays in content.ts for later. */}
      {book && cat.slug !== "totes" && shots.length >= 7 && (
        <Lookbook
          shots={shots}
          title={book.title}
          copy={book.copy}
          caption={book.caption}
          alt={book.alt}
        />
      )}
      {/* one tag, two entities — JSON-LD accepts a top-level array */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(showsPrice ? [jsonLd, breadcrumbLd] : [breadcrumbLd]) }}
      />
      {/* splits and reveals the [data-tfx] headings — page-mounted so it
          cannot run before this page hydrates */}
      <TextFX />
    </>
  );
}
