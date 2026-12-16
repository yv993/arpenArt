"use client";

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { add, dram, priceText } from "@/lib/cart";
import { flyToCart } from "@/lib/fly";
import { honestLine, isSoldOut, priceFor, priceTbc, puzzleWords, toteBags, tshirtWords } from "@/lib/content";

// ============================================================================
// TOTE GALLERY — the four designs in a row; the one you point at opens and the
// others give way. Since 2026-10-01 it is also WHERE A BAG IS BOUGHT.
//
// The anatomy is shadcnblocks' "gallery1", which the client sent (2026-08-24):
// a static row of cards, the active one expanding to about 60% while the rest
// shrink, rounded corners, a dark plate with a gradient fade at the foot
// carrying badges and a title, and a stack on small screens with the
// expand/shrink dropped.
//
// THE EXPANSION IS STILL TWO CSS RULES — the ROW being hovered shrinks every
// card, the card being hovered grows — and it still reveals the second
// photograph: collapsed, a card shows the bag held up against the mountains,
// where the printed grid can be read; opened, it cross-fades to the same bag
// carried. None of that needs JavaScript and none of it changed.
//
// WHAT CHANGED (client, change 3.pdf p4 + p5 + p6, 2026-10-01):
//
// 1. A CARD OPENS A WINDOW. «երբ որ քլիք եմ անում նկարի վրա, ոչ մի բան չի
//    բացվում, թող բացվի պատուհանիկ ու բերի իմ ուղարկած 2 նկարը ամեն տեսակի, ու
//    կարանք գին գրենք՝ 8000 դրամ» — the cards were buttons that did nothing on
//    a press. Each one now opens a small window with HER TWO photographs of
//    that bag, whole (the cards crop them), its number, the price, and Add to
//    cart. That is what made this a client component.
//
// 2. THE WINDOW IS THE ONLY PLACE TO BUY. The choose-an-illustration panel
//    that sat under this gallery is gone from the page (p5: «էս մասը մենակ
//    պետք չի, վերևում … դրանք հերիք են»), so without a buy button here the
//    line would sell nothing. The cart line is `totes` + the BAG number
//    (content.ts `ownItemWord.totes`), priced by /api/order from the
//    category's own `from` exactly as every other line is — the price shown
//    here is that same number, passed in, never typed.
//
// 3. THE HEAD IS TWO COLUMNS: her title on her two lines at the left, the
//    paragraph beside it at the right (p6), stacked again on a phone.
// ============================================================================

export type ToteShot = {
  id: string;
  src: string;
  thumb: string;
  /** the second photograph; absent on a line with one picture (puzzles) */
  worn?: string;
  wornThumb?: string;
  w: number;
  h: number;
  avg: string;
};

export default function ToteGallery({
  shots,
  slug,
  price,
  heading = "h2",
  line,
}: {
  shots: ToteShot[];
  /** the category the cart line is filed under — the server re-prices by it */
  slug: string;
  /** the category's `from`, in dram — null = Arpine confirms it (content.ts
   *  `priceTbc`) */
  price: number | null;
  heading?: "h1" | "h2";
  /** whose words (change 6: T-shirts and puzzles use this gallery). A NAME,
   *  not the words object: the words carry small functions (alt texts), and
   *  a server page cannot hand a function to this client component. */
  line?: "tshirts" | "puzzles";
}) {
  const W = line === "tshirts" ? tshirtWords : line === "puzzles" ? puzzleWords : toteBags;
  const noun = W.noun ?? "Tote bag";
  // the gallery opens /shop/totes, so there it carries the page's h1
  const H = heading;

  /** which bag's window is open — an index into `shots`, or nothing */
  const [open, setOpen] = useState<number | null>(null);
  const [added, setAdded] = useState(false);
  const opener = useRef<HTMLElement | null>(null);
  const box = useRef<HTMLDivElement | null>(null);
  const closeBtn = useRef<HTMLButtonElement | null>(null);
  const firstShot = useRef<HTMLImageElement | null>(null);
  const addTimer = useRef(0);
  /** whether the press in flight BEGAN on the veil — see the veil's onClick */
  const veilPress = useRef(false);

  const show = (i: number, from: HTMLElement) => {
    opener.current = from;
    setAdded(false);
    setOpen(i);
  };

  const close = useCallback(() => {
    setOpen(null);
    // focus goes back to the card it came from, or closing strands the
    // keyboard at the top of the document
    opener.current?.focus?.();
  }, []);

  // OPEN-ONCE work, keyed on `open` alone: focus moves in, the page behind
  // stops scrolling, Escape closes and Tab cannot leave. The same contract
  // PhotoLightbox and the Available Soon window keep — plus the Tab loop,
  // because this window holds a buy button and a keyboard that tabbed out of
  // it would be operating a page it cannot see.
  useEffect(() => {
    if (open === null) return;
    closeBtn.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
        return;
      }
      if (e.key !== "Tab" || !box.current) return;
      const stops = Array.from(
        box.current.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'),
      );
      if (!stops.length) return;
      const first = stops[0];
      const last = stops[stops.length - 1];
      const at = document.activeElement;
      const outside = !box.current.contains(at);
      if (e.shiftKey ? at === first || outside : at === last || outside) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, close]);

  useEffect(() => () => window.clearTimeout(addTimer.current), []);

  const buy = (s: ToteShot) => {
    // `art` carries the BAG number — see ownItemWord in content.ts. The cart
    // and the order mail both read "Tote bag no. 02" from it, and the server
    // prices the line from the category table, never from this page.
    // add() refuses a sold-out bag (lib/cart.ts) — no flight, no "Added"
    if (!add(slug, s.id, 1)) return;
    // the flight throws the photograph the buyer is looking at
    flyToCart(firstShot.current);
    setAdded(true);
    // supersede, never stack: a second press starts its 2.6s over
    window.clearTimeout(addTimer.current);
    addTimer.current = window.setTimeout(() => setAdded(false), 2600);
  };

  if (!shots.length) return null;
  const bag = open !== null ? shots[open] : undefined;
  /** SOLD OUT (readiness #25, 2026-11-01): the open bag's number is listed in
   *  content.ts `soldOut`. The card still opens its window — her photographs
   *  and the price stay — and the window's button reads «Sold out»,
   *  disabled (the Tab loop above already skips a disabled button). */
  const bagSold = !!bag && isSoldOut(slug, bag.id);

  return (
    <section className="ap-tg" aria-labelledby="ap-tg-title" data-frame={W.frame}>
      <div className="ap-tg__head">
        {/* no kicker since 2026-10-12 (client, change 4.pdf p10: «(TOTE
            BAGS)» circled, «սա հանենք») — the title and her paragraph are
            the head's one row, straight under the crumb */}
        {/* ONE SPAN PER LINE, each revealed by the text-FX runner on its own
            and the second a beat behind — the same model as the shop and
            series titles. The stylesheet makes them blocks with a DIRECT-CHILD
            selector: the runner nests a span per letter inside each line. */}
        <H className="ap-h2 ap-tg__title" id="ap-tg-title">
          {W.title.map((line, i) => (
            <Fragment key={line}>
              {/* A REAL SPACE BETWEEN THE LINES. Two block spans draw as two
                  lines with or without it, but the heading's TEXT did not:
                  it read "ARMENIA,WHEREVER" to anything that takes the string
                  rather than the layout — this section's own accessible name
                  (aria-labelledby), a crawler, a copy-paste. Between blocks
                  the space collapses to nothing on screen. */}
              {i > 0 && " "}
              <span data-tfx="rise" data-tfx-delay={i ? "0.16" : undefined}>
                {line}
              </span>
            </Fragment>
          ))}
        </H>
        <div className="ap-tg__copy">
          {W.copy.map((t) => (
            <p className="ap-lede" key={t}>
              {t}
            </p>
          ))}
          {/* THE PRICE, ON THE PAGE ITSELF (change 3.pdf p4: «կարանք գին
              գրենք՝ 8000 դրամ»). With the buy panel gone this line and the
              window are the only places the figure can be read before the
              cart, so it is said here once for all four bags — they cost the
              same — rather than only behind a click. */}
          <p className="ap-tg__price">
            {price === null ? (
              priceTbc
            ) : (
              <>
                <strong>{dram(price)}</strong> {W.open.each}
              </>
            )}
          </p>
          <p className="ap-honest">{honestLine}</p>
        </div>
      </div>

      <ul className="ap-tg__row">
        {shots.map((s, i) => (
          <li className="ap-tg__card" key={s.id} style={{ background: s.avg }}>
            {/* A card is a real control: the keyboard reaches it, focus opens
                it exactly as hover does, and a press opens that bag's window.
                aria-haspopup says so before the press. */}
            <button
              type="button"
              aria-haspopup="dialog"
              aria-label={`${noun} no. ${s.id}, ${priceText(priceFor(slug, s.id))} — open`}
              onClick={(e) => show(i, e.currentTarget)}
            >
              <span className="ap-tg__shots">
                <img
                  className="ap-tg__hold"
                  src={s.thumb}
                  srcSet={`${s.thumb} 700w, ${s.src} 1400w`}
                  sizes="(max-width: 860px) 100vw, 60vw"
                  alt={W.alt ? W.alt.card(s.id) : `Tote bag no. ${s.id}, printed with Arpine Baroyan's Armenia stamp grid`}
                  width={s.w}
                  height={s.h}
                  loading={i < 2 ? undefined : "lazy"}
                  decoding="async"
                />
                {/* the reveal. alt="" on purpose: it is the SAME bag, and a
                    screen reader gains nothing from hearing it described twice */}
                {s.worn && s.wornThumb && (
                <img
                  className="ap-tg__worn"
                  src={s.wornThumb}
                  srcSet={`${s.wornThumb} 700w, ${s.worn} 1400w`}
                  sizes="(max-width: 860px) 100vw, 60vw"
                  alt=""
                  width={s.w}
                  height={s.h}
                  loading="lazy"
                  decoding="async"
                  aria-hidden="true"
                />
                )}
              </span>

              <span className="ap-tg__say">
                {W.badges.length > 0 && (
                  <span className="ap-tg__badges">
                    {W.badges.map((b) => (
                      <span key={b}>{b}</span>
                    ))}
                  </span>
                )}
                <strong>No. {s.id}</strong>
                {W.series && <em>{W.series}</em>}
              </span>
            </button>
          </li>
        ))}
      </ul>

      {/* aria-hidden: each card's own name already says it opens */}
      <p className="ap-tg__cue" aria-hidden>
        <span className="ap-tg__cue-hover">{W.cue}</span>
        <span className="ap-tg__cue-touch">{W.cueTouch}</span>
      </p>

      {/* ---- the bag's window ------------------------------------------- */}
      {bag && (
        // THE VEIL CLOSES IT — on a press that both began AND ended on the
        // veil (reviewer, 2026-10-01). A click fires on the nearest common
        // ancestor of where the button went down and where it came up, so a
        // drag that started INSIDE the box — selecting the price, a finger
        // slipping off a photograph — and was let go on the veil arrived here
        // as a click on the veil and took the window away under the buyer.
        // Only pointerdown knows where a press began, hence the ref; and with
        // the target test on the click itself, the box no longer needs to
        // stop clicks on their way up.
        <div
          className="ap-tgq"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ap-tgq-title"
          onPointerDown={(e) => {
            veilPress.current = e.target === e.currentTarget;
          }}
          onClick={(e) => {
            if (veilPress.current && e.target === e.currentTarget) close();
            veilPress.current = false;
          }}
        >
          <div className="ap-tgq__box" ref={box}>
            <div className="ap-tgq__top">
              <div>
                {W.series && <p className="ap-kicker">{W.series}</p>}
                {/* The cards say "No. 01" and so does this — no invented
                    name. The noun rides along for a screen reader only: the
                    dialog is NAMED by this heading, and "No. 01" alone does
                    not say what it is a number of. */}
                <h2 className="ap-tgq__title" id="ap-tgq-title">
                  <span className="ap-sr">{noun} </span>No. {bag.id}
                </h2>
              </div>
              <button ref={closeBtn} type="button" className="ap-tgq__x" onClick={close} aria-label={W.open.close}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M6 18L18 6M6 6l12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </button>
            </div>

            {/* HER TWO PHOTOGRAPHS, WHOLE. The cards crop both to a tall
                column; here each keeps its own 3:2, side by side where there
                is room and stacked on a phone. width/height reserve the box,
                and the picture's average colour holds it while the file
                arrives, so nothing in the window moves when they land. */}
            <ul className="ap-tgq__shots">
              <li style={{ background: bag.avg }}>
                <img
                  ref={firstShot}
                  src={bag.thumb}
                  srcSet={`${bag.thumb} 700w, ${bag.src} 1400w`}
                  sizes="(max-width: 760px) 92vw, 46vw"
                  alt={W.alt ? W.alt.first(bag.id) : `Tote bag no. ${bag.id} held up, printed with Arpine Baroyan's Armenia stamp grid`}
                  width={bag.w}
                  height={bag.h}
                  loading="lazy"
                  decoding="async"
                />
              </li>
              {bag.worn && bag.wornThumb && (
              <li style={{ background: bag.avg }}>
                <img
                  src={bag.wornThumb}
                  srcSet={`${bag.wornThumb} 700w, ${bag.worn} 1400w`}
                  sizes="(max-width: 760px) 92vw, 46vw"
                  alt={W.alt ? W.alt.worn(bag.id) : `Tote bag no. ${bag.id} carried over the shoulder`}
                  width={bag.w}
                  height={bag.h}
                  loading="lazy"
                  decoding="async"
                />
              </li>
              )}
            </ul>

            <div className="ap-tgq__buy">
              <div className="ap-tgq__facts">
                <p className="ap-tgq__price">{priceText(priceFor(slug, bag.id))}</p>
                {/* the two facts the cards' badges already carry — the
                    lookbook caption's own words; nothing new is claimed here */}
                {W.badges.length > 0 && <p className="ap-tgq__spec">{W.badges.join(" · ")}</p>}
                {W.note && <p className="ap-tgq__spec">{W.note}</p>}
              </div>
              <div className="ap-tgq__act">
                {/* reserves its line whether or not it has spoken, so the
                    button beside it never jumps */}
                <p className="ap-tgq__added" role="status">
                  {added ? W.open.added : ""}
                </p>
                <button type="button" className="ap-btn" onClick={() => buy(bag)} disabled={bagSold} data-sold={bagSold || undefined}>
                  {bagSold ? "Sold out" : W.open.add}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
