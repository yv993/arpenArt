"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { armeniaEternal as T, ETERNAL, eternalKinds, honestLine, isSoldOut, priceTbc, type EternalKind } from "@/lib/content";
import { add, dram, priceText, unitOf } from "@/lib/cart";
import { flyToCart } from "@/lib/fly";
import { FX_MEDIA } from "@/lib/textfx";
import { useReveal } from "@/lib/reveal";
import FlipCard from "./FlipCard";
import PhotoLightbox from "./PhotoLightbox";

// ============================================================================
// ARMENIA ETERNAL — /armenia-eternal (client, change 5.pdf p9 + p10,
// 2026-11-04: «շատ կարևոր ա, որ էս բաժինը սիրուն սարքենք» — it is very
// important to make this section beautiful; «դու կարաս ազատ
// ստեղծագործես, ոնց լինի, կարևորը նույն ֆոնտեր, գույների մեջ լինի» — create
// freely, what matters is that it stays in the same fonts and colours).
//
// A PAGE LIKE A MANUSCRIPT LEAF, in the site's own type and colour: her
// title large in the display face beside her A6 card no. 01 (which carries
// her own «Armenia Eternal» lettering), her bird — cut from her runner — as
// the ornament between the parts, her two paragraphs in a centred column
// opening on a painted initial, then her pieces, grouped the way her Drive
// folders group them, and her closing line at the foot like a colophon.
// Every sentence on the page is hers (content.ts `armeniaEternal`); group
// names, numbers and buttons are the interface's.
//
// THE GROUPS. Square and A6 postcards are double-sided, so each card turns
// over to its own back (FlipCard: a resting mouse previews, a click, tap or
// key keeps it turned). The scarves stand beside her photograph of one worn,
// each print opening large in the shared lightbox. The runners are 1:5.5, so
// each card shows the top of its strip and opens the whole length in a
// window (the totes' window shell). Rows on a desktop; on a phone each group
// is a rail that swipes sideways, snapping card by card (eternal.css).
//
// THE CART. One own-item line, `armenia-eternal`: `art` is the piece id
// (sq03), `variant` its kind (Square postcard), both set here — the buyer
// never chooses the kind. Every kind is unpriced today («Price confirmed by
// Arpine», content.ts `priceTbc`), so the line stays out of every total; the
// price shown per group is read the cart's way (lib/cart.ts unitOf), so when
// she prices a kind the page, the cart and /api/order follow together.
//
// MOTION. The h1 rises through the shared TextFX runner (the page mounts it
// last). The paragraphs marked data-rise lift in as they come into view, on
// the moved layer only (FX_MEDIA: desktop, full motion) — the same gate as
// the title, so the plain layer, phones and reduced motion read a page that
// simply stands.
//
// THE ENTRANCES. Every picture below the title appears the first time it
// comes into view, one after another along a row — phones too, as a rail's
// card swipes in. Each group has its own look (Vardan's picks, 2026-11-20,
// from live demos; until then all of them opened through the 2026-11-17
// circle, which the bird ornaments keep):
//   postcards (square, A6)   TURNED OVER  each arrives on its own printed back
//                                         and turns to its front
//   scarves                  UNFURL       falls open from the top, like silk
//   table runners            ROLLED OUT   unrolls from the top down
//   her two photographs      DEVELOP      pale and warm first, then full colour
// The rules (full motion only, nothing on screen is hidden, the attribute
// goes once open) are the shop's shared ones: lib/reveal.ts; the looks are
// app/reveal.css. Each look is its own hook call, so the clean-up waits for
// that look's own length. The A6 card beside the title is not part of this:
// it is the page's largest paint on phones (LCP) and has THE SPREAD.
//
// THE SPREAD (Vardan's pick, 2026-11-20). The two cards beside the title open
// as one card that parts in two, both moving — transform only, so neither
// card is ever hidden and no paint waits on it. The look and its numbers are
// eternal.css («THE SPREAD»); the effect below decides WHEN they part: once
// both pictures are decoded and the box is on a visible screen.
// ============================================================================

/** the least time one card is on screen before it parts, so the eye reads it */
const SPREAD_HOLD_MIN = 300;
/** after this long the pictures count as lost: the cards are laid at rest at
 *  once, never sent sliding as two blank colour blocks */
const SPREAD_WAIT_MAX = 6000;
/** how much of the box must be on screen for the cards to part — reachable
 *  even where the box (at most 400px) is taller than a landscape phone */
const SPREAD_SEEN = 0.4;

/** each look's pictures (app/reveal.css has the looks, keyed the same way) */
const TURNED = ".ap-ae__rail > li > .ap-flip";
const UNFURL = '.ap-ae__group[data-kind="sc"] .ap-ae__rail > li > :first-child';
const ROLLED = '.ap-ae__group[data-kind="ru"] .ap-ae__rail > li > :first-child';
const DEVELOP = ".ap-ae__scene";
const IRIS = ".ap-ae__orn img";

export type EternalFace = { src: string; thumb: string; w: number; h: number; thumbW?: number; avg: string };
export type EternalPiece = EternalFace & {
  id: string;
  kind: EternalKind;
  back?: EternalFace;
  strip?: { src: string; sm: string; w: number; h: number; smW: number };
};
export type EternalExtra = { id: string; src: string; thumb?: string; w: number; h: number; thumbW?: number; avg?: string };

const KINDS: EternalKind[] = ["sq", "a6", "sc", "ru"];
/** the printed piece's ratio — the faces are cut to it */
const RATIO: Record<"sq" | "a6", string> = { sq: "1 / 1", a6: "621 / 875" };
/** a card's width: four across the desktop column, most of the phone's width
 *  in a rail — the -sm (320 / 360 px) at 1x, the master at 2x */
const SIZES: Record<EternalKind, string> = {
  sq: "(max-width: 860px) 66vw, 260px",
  a6: "(max-width: 860px) 60vw, 260px",
  sc: "(max-width: 860px) 70vw, 300px",
  ru: "(max-width: 860px) 40vw, 240px",
};
const STRIP_SIZES = "(max-width: 600px) 72vw, 360px";

const set = (f: { src: string; thumb: string; w: number; thumbW?: number }) =>
  f.thumbW ? `${f.thumb} ${f.thumbW}w, ${f.src} ${f.w}w` : undefined;
const nameOf = (p: Pick<EternalPiece, "kind" | "id">) => `${eternalKinds[p.kind].one} no. ${p.id.slice(2)}`;

export default function EternalView({
  pieces,
  extra,
}: {
  pieces: EternalPiece[];
  extra: EternalExtra[];
}) {
  const root = useRef<HTMLElement | null>(null);
  const [added, setAdded] = useState<string | null>(null);
  const addedTimer = useRef(0);
  /** the scarf print open large (an index into the scarves), or none */
  const [big, setBig] = useState<number | null>(null);
  const bigOpener = useRef<HTMLElement | null>(null);
  /** the runner open whole, or none */
  const [strip, setStrip] = useState<EternalPiece | null>(null);
  const stripOpener = useRef<HTMLElement | null>(null);
  const stripBox = useRef<HTMLDivElement | null>(null);
  const stripClose = useRef<HTMLButtonElement | null>(null);
  /** whether the press in flight BEGAN on the veil (the totes' rule) */
  const veilPress = useRef(false);

  const bird = extra.find((e) => e.id === "bird");
  const worn = extra.find((e) => e.id === "worn");
  const table = extra.find((e) => e.id === "table");
  const of = (k: EternalKind) => pieces.filter((p) => p.kind === k);
  const scarves = of("sc");
  const hero = pieces.find((p) => p.id === "a601");
  const heroBack = pieces.find((p) => p.id === "sq01");

  useEffect(() => () => window.clearTimeout(addedTimer.current), []);

  // ---- the paragraphs lift in (the moved layer only) --------------------------
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia();
    mm.add(FX_MEDIA, () => {
      el.querySelectorAll<HTMLElement>("[data-rise]").forEach((n, i) => {
        // a paragraph already on screen when this runs stays where it is:
        // hiding it now to lift it in would take away words being read (at
        // 1440x900 her first paragraph's top line shows under the bird).
        // The subtitle is the exception — it rises with the title, whose
        // letters the TextFX runner hides at this same moment.
        if (!n.classList.contains("ap-ae__sub") && n.getBoundingClientRect().top < window.innerHeight) return;
        gsap.from(n, {
          y: 26,
          autoAlpha: 0,
          duration: 0.9,
          // the subtitle follows the title's own rise by a beat
          delay: n.classList.contains("ap-ae__sub") ? 0.35 : i % 2 ? 0.08 : 0,
          ease: "power3.out",
          scrollTrigger: { trigger: n, start: "top 90%", toggleActions: "play none none none" },
        });
      });
    });
    return () => mm.revert();
  }, []);

  // ---- the hero's two cards follow the mouse a little (change 6.pdf p17,
  // 2026-12-14: «մուկը վրեն պահելուց թող թեթև շարժվի») ---------------------
  // Mouse only, motion gate only. Writes two numbers (-1..1) as CSS custom
  // properties on the figure; eternal's cards read them through the
  // individual `translate` property (change6.css), so the spread's own
  // transform animation is never touched. One write per frame.
  useEffect(() => {
    const box = fig.current;
    const head = box?.closest<HTMLElement>(".ap-ae__hero");
    if (!box || !head) return;
    const mq = window.matchMedia(`${FX_MEDIA} and (hover: hover) and (pointer: fine)`);
    let raf = 0;
    let x = 0;
    let y = 0;
    const paint = () => {
      raf = 0;
      box.style.setProperty("--ae-mx", x.toFixed(3));
      box.style.setProperty("--ae-my", y.toFixed(3));
    };
    const ask = () => {
      if (!raf) raf = requestAnimationFrame(paint);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || !mq.matches) return;
      const r = head.getBoundingClientRect();
      x = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
      y = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
      ask();
    };
    const leave = () => {
      x = 0;
      y = 0;
      ask();
    };
    head.addEventListener("pointermove", move);
    head.addEventListener("pointerleave", leave);
    return () => {
      head.removeEventListener("pointermove", move);
      head.removeEventListener("pointerleave", leave);
      cancelAnimationFrame(raf);
    };
  }, []);

  // ---- every picture appears as it comes into view, each group its own way ---
  useReveal(root, TURNED, { duration: 1 });
  useReveal(root, UNFURL, { duration: 1 });
  useReveal(root, ROLLED, { duration: 1.2 });
  useReveal(root, DEVELOP, { duration: 1.6 });
  useReveal(root, IRIS, { duration: 1 });

  // ---- the hero's two cards part when there is something to see --------------
  // html[data-spread] (set before the first paint by layout.tsx's inline
  // script) holds both CSS entrances on their first frame — one card. This
  // takes that hold over ("boot" -> "hold", so the inline failsafe leaves it
  // alone) and lifts it only when all of these are true:
  //   1. both pictures are decoded — on slow links a clock sent two blank
  //      colour blocks sliding (Slow 4G and 3G, review 2026-11-20);
  //   2. at least SPREAD_SEEN of the box is on screen — a phone held sideways
  //      has the box below the fold (the iris's rule, lib/reveal.ts);
  //   3. the tab is visible — a page left in the background used to part
  //      unseen and greet the visitor with cards already at rest;
  //   4. the painted card has shown for SPREAD_HOLD_MIN, so the eye reads one
  //      card before it becomes two.
  // Both entrances move forward by the same amount, so the square keeps its
  // beat after the A6. A broken picture, or none after SPREAD_WAIT_MAX, lays
  // the cards at rest at once (finish): blank blocks never travel. An entrance
  // that is over — or that reduced motion cancelled — marks the box
  // data-spread-done, which takes the animation away for good. Reduced motion
  // and the no-JS page have no entrance, so nothing is found.
  const fig = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const box = fig.current;
    if (!box || typeof box.getAnimations !== "function") return;
    const html = document.documentElement;
    const done = () => box.setAttribute("data-spread-done", "");
    // asked fresh every time: a CSS animation that reduced motion (switched
    // on mid-hold) has cancelled must not be moved again from an old handle
    const spreads = () =>
      box
        .getAnimations({ subtree: true })
        .filter((a) => (a as CSSAnimation).animationName?.startsWith("ae-spread") && a.playState !== "idle");
    const timeOf = (a: Animation) => (typeof a.currentTime === "number" ? a.currentTime : null);
    const delayOf = (a: Animation) => Number(a.effect?.getTiming().delay ?? 0);
    const leadOf = (runs: Animation[]) => runs.reduce((a, b) => (delayOf(b) < delayOf(a) ? b : a));
    const whenOver = (runs: Animation[]) => Promise.all(runs.map((a) => a.finished)).then(done, done);

    const first = spreads();
    if (!first.length) {
      delete html.dataset.spread;
      done();
      return;
    }
    const startedAt = timeOf(leadOf(first));
    // already parting on --ae-hold (nothing held it): let it finish
    if (startedAt === null || startedAt >= delayOf(leadOf(first))) {
      delete html.dataset.spread;
      whenOver(first);
      return;
    }
    html.dataset.spread = "hold";
    /** when the one card first showed (its CSS entrance began with it) */
    const shownFrom = performance.now() - startedAt;

    let holding = true;
    let ready: boolean | null = null; // true: both decoded · false: lost
    let decodedAt = 0;
    let inView = false;
    let seenSince: number | null = null;
    let firstLook = true;
    let wait = 0;
    const visible = () => document.visibilityState === "visible";
    /** asked of the layout itself at the moment of parting: the observer's
     *  word can be a frame stale after a resize (a phone turned mid-load) */
    const onScreen = () => {
      const r = box.getBoundingClientRect();
      const w = Math.min(r.right, window.innerWidth) - Math.max(r.left, 0);
      const h = Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0);
      return w > 0 && h > 0 && (w * h) / (r.width * r.height) >= SPREAD_SEEN - 0.01;
    };
    const go = () => {
      if (!holding || ready === null) return;
      if (!ready) {
        holding = false;
        delete html.dataset.spread;
        spreads().forEach((a) => a.finish());
        done();
        return;
      }
      if (seenSince === null || !visible()) return;
      const left = SPREAD_HOLD_MIN - (performance.now() - Math.max(seenSince, decodedAt));
      if (left > 0) {
        window.clearTimeout(wait);
        wait = window.setTimeout(go, left);
        return;
      }
      // the observer reports the change and calls back here when it is seen
      if (!onScreen()) {
        seenSince = null;
        return;
      }
      holding = false;
      const runs = spreads();
      delete html.dataset.spread;
      if (!runs.length) {
        done();
        return;
      }
      const lead = leadOf(runs);
      const t = timeOf(lead);
      const skip = t === null ? 0 : Math.max(0, delayOf(lead) - t);
      runs.forEach((a) => {
        const at = timeOf(a);
        if (at !== null) a.currentTime = at + skip;
      });
      whenOver(runs);
    };

    const look = (seen: boolean, fresh: boolean) => {
      if (!seen || !visible()) {
        seenSince = null;
        window.clearTimeout(wait);
      } else if (seenSince === null) seenSince = fresh ? shownFrom : performance.now();
      go();
    };
    let io: IntersectionObserver | null = null;
    if (typeof IntersectionObserver === "undefined") {
      inView = true;
      look(true, true);
    } else {
      io = new IntersectionObserver(
        (entries) => {
          const e = entries[entries.length - 1];
          inView = e.isIntersecting && e.intersectionRatio >= SPREAD_SEEN - 0.01;
          // on screen from the start: it has been one card since it showed
          look(inView, firstLook);
          firstLook = false;
        },
        { threshold: [0, SPREAD_SEEN] },
      );
      io.observe(box);
    }
    const onVis = () => look(inView, false);
    document.addEventListener("visibilitychange", onVis);

    // a srcset swap mid-load (a phone turned, the page zoomed) rejects the
    // pending decode though the picture is fine: only a finished request with
    // no pixels counts as broken
    const decoded = (c: HTMLImageElement, tries = 3): Promise<boolean> =>
      c.decode().then(
        () => true,
        () => (tries > 0 && !(c.complete && c.naturalWidth === 0) ? decoded(c, tries - 1) : false),
      );
    const cards = Array.from(box.querySelectorAll("img"));
    Promise.all(cards.map((c) => decoded(c))).then((ok) => {
      if (ready !== null) return;
      ready = ok.every(Boolean);
      decodedAt = performance.now();
      go();
    });
    const lost = window.setTimeout(() => {
      if (ready !== null) return;
      ready = false;
      go();
    }, SPREAD_WAIT_MAX);

    return () => {
      io?.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      window.clearTimeout(wait);
      window.clearTimeout(lost);
      // a hold this effect never ended goes back to the CSS clock (React's dev
      // double effect takes it again at once)
      if (holding) {
        holding = false;
        delete html.dataset.spread;
      }
    };
  }, []);

  // ---- her two paragraphs show once the fonts are in (eternal.css: the
  // painted initial re-wraps three lines when its face arrives) -------------
  useEffect(() => {
    const folio = root.current?.querySelector<HTMLElement>(".ap-ae__folio");
    if (!folio) return;
    let live = true;
    const show = () => {
      if (live) folio.dataset.set = "";
    };
    (document.fonts?.ready ?? Promise.resolve()).then(show, show);
    return () => {
      live = false;
    };
  }, []);

  // ---- a rail brings the piece the keyboard reaches into view ------------------
  // Measured at 390: Tab onto the next piece of a rail, whose edge already
  // showed, did not scroll it in — the browser counts a partly visible
  // element as seen, so the piece and its focus ring sat 70% off the screen.
  // Keyboard focus only (:focus-visible): a tap on the peeking piece turns
  // it and leaves the rail where the finger put it.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const onFocus = (e: FocusEvent) => {
      const t = e.target as HTMLElement;
      const rail = t.closest<HTMLElement>(".ap-ae__rail");
      const li = t.closest<HTMLElement>(".ap-ae__rail > li");
      if (!rail || !li || rail.scrollWidth <= rail.clientWidth + 1) return;
      // an engine that does not know :focus-visible throws on the selector;
      // there every focus counts as the keyboard's
      let keyboard = true;
      try {
        keyboard = t.matches(":focus-visible");
      } catch {}
      if (!keyboard) return;
      const r = rail.getBoundingClientRect();
      const l = li.getBoundingClientRect();
      const pad = parseFloat(getComputedStyle(rail).scrollPaddingLeft) || 0;
      if (l.left >= r.left + pad - 1 && l.right <= r.right + 1) return;
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      rail.scrollTo({ left: rail.scrollLeft + (l.left - r.left - pad), behavior: calm ? "auto" : "smooth" });
    };
    el.addEventListener("focusin", onFocus);
    return () => el.removeEventListener("focusin", onFocus);
  }, []);

  const buy = (p: EternalPiece, from?: HTMLElement | null) => {
    // add() refuses a sold-out piece (lib/cart.ts) — no flight, no "Added"
    if (!add(ETERNAL, p.id, 1, eternalKinds[p.kind].one)) return;
    flyToCart(from ?? null);
    setAdded(p.id);
    // supersede, never stack (the magnets' rule)
    window.clearTimeout(addedTimer.current);
    addedTimer.current = window.setTimeout(() => setAdded((a) => (a === p.id ? null : a)), 2600);
  };
  /** the picture of this piece that is on screen, for the flight */
  const faceOf = (btn: HTMLElement) => {
    const li = btn.closest("li");
    const flip = li?.querySelector<HTMLElement>(".ap-flip");
    if (flip) return flip.querySelector<HTMLImageElement>(flip.hasAttribute("data-back") ? ".ap-flip__face--back" : ".ap-flip__face--front");
    return li?.querySelector<HTMLImageElement>("img") ?? null;
  };

  // ---- the runner's window: the totes' open-once work -------------------------
  const closeStrip = useCallback(() => {
    setStrip(null);
    stripOpener.current?.focus?.();
  }, []);
  useEffect(() => {
    if (!strip) return;
    stripClose.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeStrip();
        return;
      }
      if (e.key !== "Tab" || !stripBox.current) return;
      const stops = Array.from(
        stripBox.current.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'),
      );
      if (!stops.length) return;
      const first = stops[0];
      const last = stops[stops.length - 1];
      const at = document.activeElement;
      const outside = !stripBox.current.contains(at);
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
  }, [strip, closeStrip]);

  /** the price a group says once for all its pieces: today «Price confirmed
   *  by Arpine» for every kind */
  const priceLine = (k: EternalKind) => {
    const n = unitOf({ cat: ETERNAL, variant: eternalKinds[k].one });
    return n === null ? (
      priceTbc
    ) : (
      <>
        <strong>{dram(n)}</strong> {T.each}
      </>
    );
  };

  /** a piece's number and its button, under its picture */
  const buyRow = (p: EternalPiece) => {
    const sold = isSoldOut(ETERNAL, p.id, eternalKinds[p.kind].one);
    const name = nameOf(p);
    return (
      <div className="ap-ae__buy">
        <p className="ap-ae__no">{T.item(p.id.slice(2))}</p>
        {/* the piece rides in the button's NAME after the visible words, as on
            the magnets and bookmarks: seventeen «Add to cart» in a screen
            reader's list of buttons must be told apart */}
        <button
          type="button"
          className="ap-btn is-line ap-ae__add"
          onClick={(e) => buy(p, faceOf(e.currentTarget))}
          disabled={sold}
          data-sold={sold || undefined}
        >
          {sold ? "Sold out" : T.add}
          <span className="ap-sr">: {name}</span>
        </button>
        <p className="ap-ae__added" role="status">
          {added === p.id ? T.added : ""}
        </p>
      </div>
    );
  };

  const ornament = (cls = "") =>
    bird ? (
      <div className={`ap-ae__orn${cls}`} aria-hidden="true">
        <span />
        <img src={bird.src} alt="" width={bird.w} height={bird.h} loading="lazy" decoding="async" />
        <span />
      </div>
    ) : null;

  return (
    <article className="ap-ae" ref={root} aria-labelledby="ap-ae-title">
      {/* ---- the title, and her card beside it ------------------------------ */}
      <header className="ap-ae__hero">
        <div className="ap-ae__say">
          <h1 className="ap-ae__title" id="ap-ae-title" data-tfx="rise">
            {T.title}
          </h1>
          <p className="ap-ae__sub" data-rise>
            {T.sub}
          </p>
        </div>
        {hero && (
          <figure className="ap-ae__fig" ref={fig}>
            {/* her square card no. 01 behind, her A6 card no. 01 in front:
                the two forms of the postcards, laid down like a still life.
                The A6 card's alt names it; the square is decoration here —
                both are in their groups below with their own names */}
            {heroBack && (
              <img
                className="ap-ae__card ap-ae__card--sq"
                src={heroBack.thumb}
                srcSet={set(heroBack)}
                sizes="(max-width: 860px) 40vw, 220px"
                alt=""
                width={heroBack.w}
                height={heroBack.h}
                decoding="async"
                style={{ background: heroBack.avg }}
              />
            )}
            <img
              className="ap-ae__card ap-ae__card--a6"
              src={hero.thumb}
              srcSet={set(hero)}
              sizes="(max-width: 860px) 52vw, 290px"
              alt={`${nameOf(hero)} from Armenia Eternal, by Arpine Baroyan`}
              width={hero.w}
              height={hero.h}
              fetchPriority="high"
              decoding="async"
              style={{ background: hero.avg }}
            />
          </figure>
        )}
      </header>

      {ornament()}

      {/* ---- her two paragraphs, a manuscript column ----------------------- */}
      <div className="ap-ae__folio">
        {T.body.map((p) => (
          <p key={p.slice(0, 24)} data-rise>
            {p}
          </p>
        ))}
      </div>

      {/* her sentence on the forms, which the groups below answer */}
      <p className="ap-ae__forms" data-rise>
        {T.forms}
      </p>
      {/* the site's one promise about money, once for every group below —
          each group's own line says where its price comes from */}
      <p className="ap-honest ap-ae__honest" data-rise>
        {honestLine}
      </p>

      {/* ---- the pieces, by her folders ----------------------------------------- */}
      {KINDS.map((k) => {
        const list = of(k);
        if (!list.length) return null;
        const scene = k === "sc" ? worn : k === "ru" ? table : undefined;
        const sceneAlt = k === "sc" ? T.alt.worn : T.alt.table;
        return (
          <section className="ap-ae__group" data-kind={k} key={k} aria-labelledby={`ap-ae-g-${k}`}>
            <div className="ap-ae__ghead">
              <h2 className="ap-ae__gtitle" id={`ap-ae-g-${k}`}>
                {eternalKinds[k].many}
              </h2>
              <p className="ap-ae__gprice">{priceLine(k)}</p>
            </div>

            <div className="ap-ae__gbody">
              {scene && (
                <figure className={`ap-ae__scene ap-ae__scene--${k}`} style={{ background: scene.avg }}>
                  <img
                    src={scene.thumb ?? scene.src}
                    srcSet={scene.thumb && scene.thumbW ? `${scene.thumb} ${scene.thumbW}w, ${scene.src} ${scene.w}w` : undefined}
                    sizes={k === "sc" ? "(max-width: 860px) 88vw, 420px" : "(max-width: 860px) 88vw, 560px"}
                    alt={sceneAlt}
                    width={scene.w}
                    height={scene.h}
                    loading="lazy"
                    decoding="async"
                  />
                </figure>
              )}

              <ul className="ap-ae__rail">
                {list.map((p, i) => {
                  const name = nameOf(p);
                  if ((k === "sq" || k === "a6") && p.back) {
                    return (
                      <li key={p.id}>
                        <FlipCard
                          front={{ src: p.thumb, srcSet: set(p), w: p.w, h: p.h, alt: `${name}, the front` }}
                          back={{ src: p.back.thumb, srcSet: set(p.back), w: p.back.w, h: p.back.h, alt: `${name}, the back` }}
                          ratio={RATIO[k]}
                          sizes={SIZES[k]}
                          avg={p.avg}
                          name={`${name}: ${T.turn}`}
                          className="ap-ae__flip"
                        />
                        {buyRow(p)}
                      </li>
                    );
                  }
                  if (k === "sc") {
                    return (
                      <li key={p.id}>
                        <button
                          type="button"
                          className="ap-ae__open ap-ae__open--sc"
                          aria-haspopup="dialog"
                          aria-label={`${name} — ${T.larger}`}
                          onClick={(e) => {
                            bigOpener.current = e.currentTarget;
                            setBig(i);
                          }}
                          style={{ background: p.avg }}
                        >
                          <img
                            src={p.thumb}
                            srcSet={set(p)}
                            sizes={SIZES.sc}
                            alt={`${name} from Armenia Eternal, by Arpine Baroyan`}
                            width={p.w}
                            height={p.h}
                            loading="lazy"
                            decoding="async"
                          />
                        </button>
                        {buyRow(p)}
                      </li>
                    );
                  }
                  return (
                    <li key={p.id}>
                      <button
                        type="button"
                        className="ap-ae__open ap-ae__open--ru"
                        aria-haspopup="dialog"
                        aria-label={`${name} — ${T.whole.toLowerCase()}`}
                        onClick={(e) => {
                          stripOpener.current = e.currentTarget;
                          setAdded(null);
                          setStrip(p);
                        }}
                        style={{ background: p.avg }}
                      >
                        <img
                          src={p.thumb}
                          srcSet={set(p)}
                          sizes={SIZES.ru}
                          alt={`${name} from Armenia Eternal, by Arpine Baroyan: the top of the runner`}
                          width={p.w}
                          height={p.h}
                          loading="lazy"
                          decoding="async"
                        />
                        <span className="ap-ae__whole" aria-hidden="true">
                          <svg viewBox="0 0 24 24">
                            <path d="M12 3v18M7 8l5-5 5 5M7 16l5 5 5-5" />
                          </svg>
                          {T.whole}
                        </span>
                      </button>
                      {buyRow(p)}
                    </li>
                  );
                })}
              </ul>
            </div>
          </section>
        );
      })}

      {ornament(" ap-ae__orn--end")}
      <p className="ap-ae__close" data-rise>
        {T.close}
      </p>

      {/* ---- a scarf's print, large: the shared lightbox ------------------------ */}
      {big !== null && scarves[big] && (
        <PhotoLightbox
          shots={scarves.map((s) => ({ id: s.id, src: s.src, w: s.w, h: s.h }))}
          i={big}
          onIndex={(n) => setBig(n)}
          onClose={() => setBig(null)}
          opener={bigOpener.current}
          label={`${nameOf(scarves[big])} — ${T.title}`}
          alt={(n) => `${nameOf(scarves[n])} from Armenia Eternal, by Arpine Baroyan`}
          footer={(() => {
            const p = scarves[big];
            const sold = isSoldOut(ETERNAL, p.id, eternalKinds.sc.one);
            return (
              <button
                type="button"
                className="ap-btn"
                onClick={() => {
                  if (!sold) buy(p, document.querySelector<HTMLImageElement>(".ap-xg__stage img"));
                }}
                data-sold={sold || undefined}
                aria-disabled={sold || undefined}
              >
                {sold ? "Sold out" : added === p.id ? T.added : `${T.add} — ${priceText(unitOf({ cat: ETERNAL, art: p.id, variant: eternalKinds.sc.one }))}`}
                <span className="ap-sr">: {nameOf(p)}</span>
              </button>
            );
          })()}
        />
      )}

      {/* ---- a runner, whole: the totes' window shell ---------------------------- */}
      {strip?.strip && (
        // THE VEIL CLOSES IT — on a press that both began AND ended on the
        // veil (ToteGallery.tsx: a drag that started inside the box and was
        // let go on the veil must not take the window away)
        <div
          className="ap-tgq ap-aeq"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ap-aeq-title"
          onPointerDown={(e) => {
            veilPress.current = e.target === e.currentTarget;
          }}
          onClick={(e) => {
            if (veilPress.current && e.target === e.currentTarget) closeStrip();
            veilPress.current = false;
          }}
        >
          <div className="ap-tgq__box ap-aeq__box" ref={stripBox}>
            <div className="ap-tgq__top">
              <div>
                <p className="ap-kicker">{T.title}</p>
                <h2 className="ap-tgq__title" id="ap-aeq-title">
                  {nameOf(strip)}
                </h2>
              </div>
              <button ref={stripClose} type="button" className="ap-tgq__x" onClick={closeStrip} aria-label={T.closeWindow}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M6 18L18 6M6 6l12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </button>
            </div>

            {/* THE WHOLE STRIP at its own 1:5.5, end to end: the box scrolls
                down it with the head and the buy row held (eternal.css).
                width/height reserve its length before the file lands */}
            <div className="ap-aeq__strip" style={{ background: strip.avg }}>
              <img
                src={strip.strip.sm}
                srcSet={`${strip.strip.sm} ${strip.strip.smW}w, ${strip.strip.src} ${strip.strip.w}w`}
                sizes={STRIP_SIZES}
                alt={`${nameOf(strip)} from Armenia Eternal, by Arpine Baroyan: the whole runner, end to end`}
                width={strip.strip.w}
                height={strip.strip.h}
                decoding="async"
              />
            </div>

            <div className="ap-tgq__buy">
              <div className="ap-tgq__facts">
                <p className="ap-tgq__price">{priceText(unitOf({ cat: ETERNAL, art: strip.id, variant: eternalKinds.ru.one }))}</p>
              </div>
              <div className="ap-tgq__act">
                <p className="ap-tgq__added" role="status">
                  {added === strip.id ? T.added : ""}
                </p>
                {(() => {
                  const sold = isSoldOut(ETERNAL, strip.id, eternalKinds.ru.one);
                  return (
                    <button
                      type="button"
                      className="ap-btn"
                      // the flight throws the runner's card — its crop, behind
                      // the veil — not the whole strip, which is a metre long
                      onClick={() => buy(strip, stripOpener.current?.querySelector("img"))}
                      disabled={sold}
                      data-sold={sold || undefined}
                    >
                      {sold ? "Sold out" : T.add}
                      <span className="ap-sr">: {nameOf(strip)}</span>
                    </button>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
