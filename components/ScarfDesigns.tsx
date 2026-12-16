"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import PhotoLightbox from "./PhotoLightbox";
import { add, dram, priceText } from "@/lib/cart";
import { flyToCart } from "@/lib/fly";
import { honestLine, isSoldOut, priceFor, priceTbc, scarfDesigns, type Category } from "@/lib/content";
import products from "@/lib/products.json";

/** `md`: the 1,080px-wide middle rung, on the three prints only (2026-10-05) —
 *  see the print's srcSet below */
type Shot = { id: string; src: string; thumb: string; md?: string; w: number; h: number; alpha: boolean; avg: string };
const P = products as Record<string, Shot[]>;

// ============================================================================
// SCARF DESIGNS — /shop/scarves, since the client's 2026-09-15 drop.
//
// Three fixed designs, each delivered as the flat print plus three
// photographs (on a wall, on a rail, folded or worn), with a title and a
// paragraph in her own words (content.ts `scarfDesigns`). The old view for
// this line was the generic one — a roll of fifteen photographs and a Style
// picker — and it could not say which scarf was which. Now the print is the
// hero of each block, the photographs open in the shared lightbox, and the
// buy button sits with its design, the way the sticker sheets and the
// keychains already work.
//
// The cart line's `art` is the DESIGN number (ownItemWord: "Scarf"), never
// one of the 57 illustrations; the Style choice (silk square / bandana)
// rides along as the variant, one choice for the page.
//
// EVERY PRINT ANSWERS THE CURSOR AS CLOTH (2026-12-02, Vardan: all three, and
// «make movement with cursor not with scroll»; ScarfCloth.tsx): on the
// desktop moved layer a cursor moving over a print lifts the cloth under it,
// and it lies flat again once the cursor rests or leaves. The three.js for it
// is its own chunk, asked for in idle time; everywhere else, and whenever the
// 3D is not to be had, the print is the plain <img> it always was.
// ============================================================================

/** the cloth's chunk: three.js, so it never rides in this page's own scripts */
const ScarfCloth = dynamic(() => import("./ScarfCloth"), { ssr: false });
/** the site's gate for pointer-and-motion pieces (the keychains, the folders) */
const CLOTH_GATE = "(min-width: 861px) and (hover: hover) and (prefers-reduced-motion: no-preference)";
/** set when the browser refused the 3D or took it away for good: a visit back
 *  to this page must not try again (the same rule as FloatShop's `roomGone`) */
let clothGone = false;

export default function ScarfDesigns({ cat, heading = "h2" }: { cat: Category; heading?: "h1" | "h2" }) {
  const roll = P[cat.media] ?? [];
  const byId = (id: string) => roll.find((s) => s.id === id);
  const [variant, setVariant] = useState<string | undefined>(cat.variants?.options[0]);
  const [added, setAdded] = useState<string | null>(null);
  const [addedStyle, setAddedStyle] = useState<string | undefined>(undefined);
  const timer = useRef(0);
  const [lb, setLb] = useState<{ d: number; i: number } | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const H = heading;
  const D = heading === "h1" ? "h2" : "h3";

  /** Every design's frame, and the cloth scene of each print that is near the
   *  screen (ScarfCloth.tsx). A scene is made when its print comes within
   *  reach of the window and dropped when it is well past, so a print far off
   *  screen holds no 3D context; a scene that is there but not moving draws
   *  nothing at all. */
  const arts = useRef<(HTMLElement | null)[]>([]);
  const [cloths, setCloths] = useState<Record<number, { fig: HTMLElement; img: HTMLImageElement }>>({});
  useEffect(() => {
    const mq = window.matchMedia(CLOTH_GATE);
    const idle = window.requestIdleCallback as typeof window.requestIdleCallback | undefined;
    let alive = true;
    /** which prints are near the window, the idle wait of each, and the file each cloth was made from */
    const near = new Set<number>();
    const waits = new Map<number, number>();
    const shown = new Map<number, string>();
    const cancel = (i: number) => {
      const w = waits.get(i);
      if (w !== undefined) (idle ? window.cancelIdleCallback : window.clearTimeout)(w);
      waits.delete(i);
    };
    const drop = (i: number) =>
      setCloths((c) => {
        if (!(i in c)) return c;
        const n = { ...c };
        delete n[i];
        return n;
      });
    const arm = (i: number) => {
      cancel(i);
      const fig = arts.current[i];
      const img = fig?.querySelector("img");
      if (!fig || !img || !near.has(i) || !mq.matches || clothGone || !window.matchMedia("(scripting: enabled)").matches) {
        drop(i);
        return;
      }
      // In idle time, and only once the print itself is decoded: the first is
      // this page's largest paint. The cloth takes the SAME file the page
      // chose from the srcSet (so nothing new is downloaded), but as its own
      // Image: a picture laid out in the page reports its on-screen size as
      // `width`, three sizes the texture from that and then uploads the
      // file's real pixels, and the upload is refused (GL_INVALID_VALUE, a
      // black cloth).
      const go = () =>
        img
          .decode()
          .catch(() => {})
          .then(() => {
            const copy = new Image();
            shown.set(i, img.currentSrc);
            copy.src = img.currentSrc || img.src;
            return copy.decode().then(() => copy);
          })
          .then((copy) => {
            if (alive && near.has(i) && mq.matches && !clothGone && copy.naturalWidth) setCloths((c) => ({ ...c, [i]: { fig, img: copy } }));
          })
          .catch(() => {});
      waits.set(i, idle ? idle(go, { timeout: 3000 }) : window.setTimeout(go, 1200));
    };
    const armAll = () => arts.current.forEach((_, i) => arm(i));
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const i = arts.current.indexOf(e.target as HTMLElement);
          if (i < 0) continue;
          if (e.isIntersecting) {
            if (!near.has(i)) {
              near.add(i);
              arm(i);
            }
          } else if (near.delete(i)) {
            cancel(i);
            drop(i);
          }
        }
      },
      { rootMargin: "60% 0px" },
    );
    const figs = arts.current.filter((f): f is HTMLElement => !!f);
    figs.forEach((f) => io.observe(f));
    mq.addEventListener("change", armAll);
    // a wider window or a zoom makes the page take a bigger file from the
    // srcSet; that print's cloth then takes it too, or it would hang in folds
    // softer than the picture it hands over to
    const swapped = (e: Event) => {
      const img = e.currentTarget as HTMLImageElement;
      const i = arts.current.findIndex((f) => !!f && f.contains(img));
      if (i >= 0 && shown.has(i) && img.currentSrc !== shown.get(i)) arm(i);
    };
    const imgs = figs.map((f) => f.querySelector("img")).filter((x): x is HTMLImageElement => !!x);
    imgs.forEach((x) => x.addEventListener("load", swapped));
    return () => {
      alive = false;
      io.disconnect();
      [...waits.keys()].forEach(cancel);
      mq.removeEventListener("change", armAll);
      imgs.forEach((x) => x.removeEventListener("load", swapped));
    };
  }, []);

  const buy = (id: string, from: HTMLElement) => {
    // add() refuses a sold-out scarf (lib/cart.ts) — no flight, no "Added"
    if (!add(cat.slug, id, 1, variant)) return;
    flyToCart(from.closest("li")?.querySelector("img") ?? null);
    setAddedStyle(variant);
    setAdded(id);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setAdded((p) => (p === id ? null : p)), 2600);
  };

  // the confirmation names the cut that WENT IN (content.ts `added`) — the
  // one chosen at the press, not whatever the chips say a second later
  const addedLine = addedStyle
    ? scarfDesigns.added.replace("{style}", addedStyle)
    : scarfDesigns.added.replace(" — {style}", "");

  const lbDesign = lb ? scarfDesigns.designs[lb.d] : null;
  const lbShots = lbDesign ? lbDesign.shots.map(byId).filter((s): s is Shot => !!s) : [];

  return (
    <section className="ap-sd" aria-labelledby="ap-sd-title">
      {/* THE LEAD SITS BESIDE THE TITLE (client, change 3.pdf p7, 2026-10-01,
          circling the paragraph under the title: «էս էլ բերել հիմնական
          տեքստի կողքը» — bring this one, too, beside the main text). The
          title and her paragraph, in that order, so a phone, a reader and a
          crawler meet them exactly as before; the two columns are the
          stylesheet's (`.ap-sd__head`). THE KICKER «(On silk)» that opened
          the head is gone (change 4.pdf p3, 2026-10-12: «հանենք սա») and the
          title took its row — nothing stands between the crumb and it. */}
      <div className="ap-sec__head ap-sd__head">
        <H className="ap-h2 ap-sd__title" id="ap-sd-title" data-tfx="rise">
          {scarfDesigns.title}
        </H>
        <p className="ap-lede ap-sd__lead">{scarfDesigns.copy}</p>
      </div>

      {/* THE ORDER ROW: the one Style choice and the one price. The Style is
          a property of the order, not of a design, and the three blocks
          below all add with it — and so is the PRICE (change 3.pdf p7:
          «ինչ-որ մի տեղ գինն էլ ավելացնենք՝ 8000 դրամ» — let's add the price
          somewhere too, 8000 dram). It is ONE figure for every design and
          either cut, so it is said once, on the row where the buyer settles
          what they are ordering, before the first design — not three times
          beside three buttons. Read from `cat.from`, the same field the cart
          and /api/order price the line from, so the page can never show a
          number the order does not use. */}
      <div className="ap-sd__bar">
        {cat.variants && (
          <div className="ap-var ap-sd__var" role="group" aria-labelledby="ap-sd-var">
            <p className="ap-pick__lab" id="ap-sd-var">
              {cat.variants.label}
              {variant ? ` — ${variant}` : ""}
            </p>
            <div className="ap-var__row">
              {cat.variants.options.map((o) => (
                <button key={o} type="button" aria-pressed={variant === o} className={variant === o ? "on" : ""} onClick={() => setVariant(o)}>
                  {o}
                </button>
              ))}
            </div>
          </div>
        )}
        <p className="ap-cv__price ap-sd__price">
          {cat.from === null ? (
            priceTbc
          ) : (
            <>
              <strong>{dram(cat.from)}</strong> {scarfDesigns.each}
            </>
          )}
        </p>
        <p className="ap-honest ap-sd__honest">{honestLine}</p>
      </div>

      <ol className="ap-sd__list">
        {scarfDesigns.designs.map((d, di) => {
          const shots = d.shots.map(byId).filter((s): s is Shot => !!s);
          const [print, ...rest] = shots;
          if (!print) return null;
          // SOLD OUT (readiness #25, 2026-11-01): this design in the Style
          // chosen above — the design's number or the cut itself listed in
          // content.ts `soldOut`. It follows the chips: switch the cut and
          // the button comes back if that one is still there.
          const sold = isSoldOut(cat.slug, d.id, variant);
          return (
            <li className="ap-sd__item" key={d.id}>
              {/* THE PRINT IS THE HERO — the square as she drew it, edge to
                  edge, with the photographs as its witnesses beside it */}
              <figure
                className="ap-sd__art"
                style={{ background: print.avg }}
                ref={(el) => {
                  arts.current[di] = el;
                }}
              >
                <img
                  src={print.src}
                  // THE MIDDLE RUNG (2026-10-05): from 700w the ladder went
                  // straight to the 1,600 master, which every phone took —
                  // 92vw is 359px at 390, so DPR 2 needs 718 and DPR 3
                  // 1,076; scarf-01 at 387 KB was the live LCP. The 1,080
                  // file (201 KB) is a smaller copy of the same print: made
                  // with sharp from the original the master came from, 1,080
                  // wide, webp q82 — pair()'s policy in
                  // scratchpad/redesign-assets.cjs. Only a shot with `md`
                  // offers the rung, and `md` is always 1,080 wide.
                  srcSet={`${print.thumb} 700w, ${print.md ? `${print.md} 1080w, ` : ""}${print.src} ${print.w}w`}
                  sizes="(max-width: 860px) 92vw, 48vw"
                  alt={`${d.name} — the printed square, by Arpine Baroyan`}
                  width={print.w}
                  height={print.h}
                  loading={di === 0 ? undefined : "lazy"}
                  decoding="async"
                />
                {cloths[di] && (
                  <ScarfCloth
                    fig={cloths[di].fig}
                    img={cloths[di].img}
                    onGone={() => {
                      // one refused or lost context is the browser's answer for all three
                      clothGone = true;
                      setCloths({});
                    }}
                  />
                )}
              </figure>

              <div className="ap-sd__say">
                {/* THE TITLE IS THE NUMBER ALONE (client, change 6.pdf p12
                    and p15, 2026-12-14: «վերնագիրը թվերով զուտ»; Vardan:
                    "03", not "No. 03"). Her earlier names stay in
                    content.ts for the alt text; a reader hears "Scarf no. 03". */}
                <D className="ap-sd__name">
                  <span className="ap-sr">Scarf no. </span>
                  {d.id}
                </D>
                <p className="ap-sd__copy">{d.copy}</p>

                {rest.length > 0 && (
                  <ul className="ap-sd__shots">
                    {rest.map((s, i) => (
                      <li key={s.id}>
                        <button
                          type="button"
                          aria-label={`${d.name} — photograph ${i + 2} of ${shots.length}`}
                          style={{ background: s.avg }}
                          onClick={(e) => {
                            opener.current = e.currentTarget;
                            setLb({ d: di, i: i + 1 });
                          }}
                        >
                          <img src={s.thumb} alt="" width={s.w} height={s.h} loading="lazy" decoding="async" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="ap-sd__act">
                  {/* WHAT THIS BUTTON ADDS, BESIDE IT (2026-10-05, mobile
                      pass). On a phone the page's one Style choice is a
                      screen or three above the second and third designs —
                      2,127px above the third's Add at 390x664 — so the cut
                      and the price are repeated here from the values the
                      bar already holds, no new words (UX laws M4). Phone
                      layout only (shop.css); it also describes the button,
                      for a reader on any screen. */}
                  <button
                    type="button"
                    className="ap-btn"
                    aria-describedby={variant ? `sd-style-${d.id}` : undefined}
                    onClick={(e) => buy(d.id, e.currentTarget)}
                    disabled={sold}
                    data-sold={sold || undefined}
                  >
                    {sold ? "Sold out" : scarfDesigns.add}
                  </button>
                  {variant && (
                    <p className="ap-sd__style" id={`sd-style-${d.id}`}>
                      {variant} · {priceText(priceFor(cat.slug, d.id, variant))}
                    </p>
                  )}
                  <p className="ap-sd__added" role="status">
                    {added === d.id ? addedLine : ""}
                  </p>
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      {lb && lbDesign && (
        <PhotoLightbox
          shots={lbShots.map((s) => ({ src: s.src, w: s.w, h: s.h, avg: s.avg }))}
          i={lb.i}
          onIndex={(i) => setLb({ d: lb.d, i })}
          onClose={() => setLb(null)}
          opener={opener.current}
          label={`Photographs of ${lbDesign.name}`}
          alt={(n) => `${lbDesign.name}, photograph ${n + 1} of ${lbShots.length}`}
        />
      )}
    </section>
  );
}
