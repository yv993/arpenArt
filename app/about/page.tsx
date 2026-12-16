import type { Metadata } from "next";
import Chrome from "@/components/Chrome";
import AboutView, { type AboutShot } from "@/components/AboutView";
import PictureWithin, { type WithinPic } from "@/components/PictureWithin";
import { about, brand, pictureWithin } from "@/lib/content";
import products from "@/lib/products.json";
import artworks from "@/lib/artworks.json";
import TextFX from "@/components/TextFX";
import { pageMeta, personLd } from "@/lib/seo";
import { catalogue } from "@/lib/server/catalogue";

export const metadata: Metadata = pageMeta({ title: "About", description: about.lead, path: "/about" });

// her portrait, read here on the server and handed to the view with only the
// fields it draws — so /about's scripts carry no products.json (review O7,
// L7-regressions#2: the client view imported the whole file for this one row)
const portrait = (products as unknown as { about?: AboutShot[] }).about?.[0];
const shot: AboutShot | undefined = portrait && {
  src: portrait.src,
  thumb: portrait.thumb,
  w: portrait.w,
  h: portrait.h,
  ...(portrait.thumbW ? { thumbW: portrait.thumbW } : {}),
};

// the two illustrations of «A picture inside a picture», read here on the
// server with only the fields the piece draws: the whole series (57 pictures
// and her words about each) stays out of /about's scripts, as products.json
// does for her portrait above
const withinPic = (id: string): WithinPic | undefined => {
  const a = (artworks as { id: string; src: string; w: number; h: number; text?: string }[]).find((x) => x.id === id);
  return a && a.text ? { id: a.id, src: a.src, w: a.w, h: a.h, text: a.text } : undefined;
};
const SHOW_WITHIN = false as boolean;
const outer = withinPic(pictureWithin.outer);
const inner = withinPic(pictureWithin.inner);

export default async function Page() {
  // the shop as the admin panel left it (lib/server/catalogue.ts)
  await catalogue();
  return (
    <>
      <Chrome />
      <AboutView shot={shot} />
      {/* «A picture inside a picture» is OFF /about (client, change 6.pdf
          p27, 2026-12-14: «սա ընկել է about բաժին, հանենք էստեղից, բայց միտքը
          հավեսա» — it landed in About, take it out of here, but the idea is
          nice). The piece is kept whole for another page: set SHOW_WITHIN to
          true, or move this line there. */}
      {SHOW_WITHIN && outer && inner && <PictureWithin outer={outer} inner={inner} />}
      {/* The artist, stated once more for machines — nothing invented: the
          locality is the footer's own line («Yerevan, Armenia») and the
          photograph's alt; `sameAs` is her akneye.com artist page, which
          this page no longer PRINTS since the client took the fact list and
          the «Artist page» link under it off it (change 3.pdf p10,
          2026-10-01 — «Հանենք էս սաղ»; her red ellipse includes the link).
          It stays here for machines only, because her note was about what
          the page shows; whether the markup should drop it too — here and
          in the home page's Person — is hers to answer. */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "AboutPage",
            name: `About ${brand.artist}`,
            description: about.lead,
            // the same Person, same @id, as the home page's graph (lib/seo.ts)
            mainEntity: personLd(),
          }),
        }}
      />
      {/* splits and reveals the [data-tfx] headings — page-mounted so it
          cannot run before this page hydrates */}
      <TextFX />
    </>
  );
}
