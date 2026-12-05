"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { pictureWithin } from "@/lib/content";
import { PIN_MEDIA, ease, fallBack, lerp, pinned, scrollDriven, span, withMovedLayer } from "@/lib/scrollStage";

/** One of her illustrations as the server page reads it from
 *  lib/artworks.json: only the fields drawn here, so the page's scripts do not
 *  carry the whole series (the rule /about already follows for her portrait). */
export type WithinPic = { id: string; src: string; w: number; h: number; text: string };

// ============================================================================
// A PICTURE INSIDE A PICTURE — /about, under her biography (Vardan,
// 2026-12-01: «go and do all 3», after choosing from three live demos).
//
// In illustration no. 06, the café, Arpine painted two of her own pictures on
// the wall. The upper one is no. 08, the train window. On the moved layer the
// section is a tall track with a sticky stage, and the scroll does this:
//
//   1  the café, her file untouched
//   2  the small train picture lifts off the wall as a card and comes to the
//      middle, growing; its gold frame is left empty, so no. 08 is never on
//      screen twice, and the café fades out to the paper sheet behind it
//      before the card reaches her lettering or the girl's face
//   3  the card is the whole of no. 08, exactly her file
//   4  the view outside the train window slides by, the nearest part furthest,
//      while the carriage and the girl stay where she painted them
//
// Her own sentences about each picture (artworks.json `text`) stand beside
// the stage and change over with it. The section's title, lead and button are
// the interface's (content.ts `pictureWithin`).
//
// WHAT IS HERS AND WHAT IS NOT. Steps 1 and 3 are her two files and nothing
// else. Step 2 draws her two files plus three things that are not hers: a flat
// patch of the wall's own dark green over the little picture in the gold frame
// (WALL, measured from her file beside the frame), a soft shadow under the
// card, and the plain paper the café fades out to (the stage's ground). Step 4
// draws five sheets cut from no. 08 (public/art/depth/08-*.webp). They were
// cut by a script along lines chosen by eye, and where the sliding view
// uncovers a strip her file never held (past the window's edge, behind the
// girl's head) the script continued her own paint there. That strip is a
// stand-in: if she supplies no. 08 in layers, her sheets replace these and
// nothing else changes. The cutting script, its checks and the demo page are
// in imgss/scroll3d-2026-12-01/ (cut.mjs).
//
// THE PLAIN LAYER (a phone, reduced motion, no scripts) is the two pictures
// side by side with her words under the title: nothing is pinned and nothing
// moves. The tall track is laid out by the stylesheet under html[data-footfx]
// (the layout's pre-paint mark for desktop + motion), so the page is its final
// height from the first paint. If the pictures cannot be loaded or the canvas
// cannot be made, `data-off` puts the section back on the plain layer, and a
// visitor already in the track keeps their place (scrollStage.ts fallBack).
// A window under 600px tall keeps the plain layer too: the sticky box could
// not hold her paragraph and the button (PIN_MEDIA).
//
// 2D canvas, no three.js: nothing here needs a 3D engine.
// ============================================================================

/** Where no. 08 hangs inside no. 06: x' = a·x + tx, y' = k·x + d·y + ty, fitted
 *  by least squares to eight points found in both files (largest miss 2.4 px
 *  of no. 06). `k` is the tilt she gave the little frame. */
const N = { a: 0.1444, tx: -15.69, k: 0.0515, d: 0.1609, ty: 82.11 };
/** her files are 621 × 878; all the numbers below are in those pixels */
const W = 621;
const H = 878;
const MX = W / 2;
const MY = H / 2;
const FROM = [N.a * MX + N.tx, N.k * MX + N.d * MY + N.ty];
/** the part of no. 08 that shows inside the gold frame on the café wall */
const SEEN = { x0: 100, y0: 322, x1: 533, y1: 822 };
/** the café wall's own dark green, measured beside the frame */
const WALL = "rgb(21, 50, 56)";
/** how far each sheet of the view has slid by the end; the nearest goes furthest */
const DRIFT = { sky: -18, mtn: -34, fld: -62 } as const;
/** the view sheets are wider than the picture: they start this far outside it */
const VIEW_AT = [17, 9];
const SHEETS = ["sky", "mtn", "fld", "wall", "fg"] as const;
/** how much of the lift is done when the café has gone and the train picture
 *  has the stage to itself; her words change over there */
const ALONE = 0.3;

const load = (src: string) =>
  new Promise<HTMLImageElement>((ok, no) => {
    const i = new Image();
    i.decoding = "async";
    i.onload = () => ok(i);
    i.onerror = no;
    i.src = src;
  });

const words = (text: string) => text.split("\n").filter(Boolean);

export default function PictureWithin({ outer, inner }: { outer: WithinPic; inner: WithinPic }) {
  const root = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = root.current;
    const track = el?.querySelector<HTMLElement>(".ap-pw__track");
    const pin = el?.querySelector<HTMLElement>(".ap-pw__pin");
    const cv = el?.querySelector<HTMLCanvasElement>("canvas");
    if (!el || !track || !pin || !cv) return;
    const mq = window.matchMedia(PIN_MEDIA);
    let stop = () => {};
    /** back to the plain layer, for good, without moving the page under the visitor */
    const giveUp = () => {
      fallBack(el, track);
      arm();
    };

    const arm = () => {
      stop();
      el.removeAttribute("data-live");
      el.removeAttribute("data-at");
      // html[data-footfx] is the layout's pre-paint mark for the moved layer;
      // the stylesheet's tall track answers to it, so the script does too
      if (!mq.matches || !document.documentElement.hasAttribute("data-footfx") || el.hasAttribute("data-off")) return;
      const c = cv.getContext("2d");
      if (!c) return el.setAttribute("data-off", "");
      let gone = false;
      let stage: ReturnType<typeof scrollDriven> | null = null;
      let unlisten = () => {};

      const start = ([p06, p08, sky, mtn, fld, wall, fg]: HTMLImageElement[]) => {
        if (gone) return;
        const view = { sky, mtn, fld };
        let at = "";
        // The café with its gold frame emptied, made once, off screen. Drawn as
        // ONE picture when the café fades: fading the café and the patch one
        // after the other let her little picture show through between them.
        const emptied = document.createElement("canvas");
        emptied.width = W;
        emptied.height = H;
        const ec = emptied.getContext("2d");
        if (!ec) return giveUp();
        ec.drawImage(p06, 0, 0, W, H);
        ec.setTransform(N.a, N.k, 0, N.d, N.tx, N.ty);
        ec.fillStyle = WALL;
        ec.fillRect(SEEN.x0, SEEN.y0, SEEN.x1 - SEEN.x0, SEEN.y1 - SEEN.y0);
        const draw = (p: number) => {
          // the canvas follows its box and the screen's pixel density
          const k = Math.min(2, window.devicePixelRatio || 1);
          const cw = Math.round(cv.clientWidth * k);
          const ch = Math.round(cv.clientHeight * k);
          if (!cw || !ch) return;
          if (cv.width !== cw || cv.height !== ch) {
            cv.width = cw;
            cv.height = ch;
          }
          const S = cw / W;
          c.setTransform(1, 0, 0, 1, 0, 0);
          c.clearRect(0, 0, cw, ch);
          c.imageSmoothingQuality = "high";
          const e = ease(span(p, 0.04, 0.56));
          const v = ease(span(p, 0.64, 0.98));
          const now = e >= ALONE ? "inner" : "outer";
          if (now !== at) el.setAttribute("data-at", (at = now));

          if (v === 0 && e < 1) {
            // ---- the café, and the card leaving its wall --------------------
            const show = span(e, 0, 0.06);
            c.setTransform(S, 0, 0, S, 0, 0);
            // The café fades OUT to the sheet of paper under it (the stage's
            // ground, the same cream in both themes): never dimmed to a darker
            // colour, and gone before the card reaches her lettering or the
            // girl's face, so neither is ever seen half covered.
            const cafe = 1 - ease(span(e, 0.06, ALONE));
            if (show < 1) {
              // the first instants: her file, with the frame emptying under the card
              c.globalAlpha = cafe;
              c.drawImage(p06, 0, 0, W, H);
              c.globalAlpha = cafe * show;
              c.drawImage(emptied, 0, 0, W, H);
            } else if (cafe > 0) {
              c.globalAlpha = cafe;
              c.drawImage(emptied, 0, 0, W, H);
            }
            c.globalAlpha = 1;
            if (e === 0) return;
            // the card: it makes for the middle a little before it has grown,
            // and the frame's tilt straightens on the way
            const a = N.a ** (1 - e);
            const d = N.d ** (1 - e);
            const tilt = N.k * (1 - e) ** 2;
            const m = ease(Math.min(1, e * 1.45));
            const cx = lerp(FROM[0], MX, m);
            const cy = lerp(FROM[1], MY, m);
            // on the wall only SEEN shows; it opens to the whole picture
            const o = ease(span(e, 0.03, 0.42));
            const x0 = lerp(SEEN.x0, 0, o);
            const y0 = lerp(SEEN.y0, 0, o);
            const x1 = lerp(SEEN.x1, W, o);
            const y1 = lerp(SEEN.y1, H, o);
            const lift = Math.sin(Math.PI * e) ** 0.7;
            c.save();
            c.globalAlpha = show;
            c.setTransform(S * a, S * tilt, 0, S * d, S * (cx - a * MX), S * (cy - tilt * MX - d * MY));
            c.shadowColor = `rgba(30, 32, 44, ${0.5 * lift})`;
            c.shadowBlur = 44 * S * lift;
            c.shadowOffsetX = 5 * S * lift;
            c.shadowOffsetY = 20 * S * lift;
            c.fillStyle = "#282827"; // only there to throw the shadow; her picture covers it
            c.fillRect(x0, y0, x1 - x0, y1 - y0);
            c.shadowColor = "transparent";
            c.beginPath();
            c.rect(x0, y0, x1 - x0, y1 - y0);
            c.clip();
            c.drawImage(p08, 0, 0, W, H);
            c.restore();
            return;
          }
          c.setTransform(S, 0, 0, S, 0, 0);
          if (v === 0) {
            c.drawImage(p08, 0, 0, W, H); // her file, whole
            return;
          }
          // ---- the view slides; the carriage and the girl stay put ----------
          for (const n of ["sky", "mtn", "fld"] as const) {
            c.drawImage(view[n], VIEW_AT[0] + DRIFT[n] * v, VIEW_AT[1], view[n].naturalWidth, view[n].naturalHeight);
          }
          c.drawImage(wall, 0, 0, W, H);
          c.drawImage(fg, 0, 0, W, H);
          // the first instant is still her flat file, so nothing steps
          const flat = 1 - span(v, 0, 0.012);
          if (flat > 0) {
            c.globalAlpha = flat;
            c.drawImage(p08, 0, 0, W, H);
            c.globalAlpha = 1;
          }
        };
        el.setAttribute("data-live", "");
        const driven = scrollDriven(pinned(track, pin), (p) => {
          try {
            draw(p);
          } catch {
            // a drawing that throws must not leave a pinned, empty stage
            giveUp();
          }
        });
        stage = driven;
        // a canvas the browser cleared (a returned context, a tab brought back)
        // is drawn again where it stands, not at the next scroll
        cv.addEventListener("contextrestored", driven.redraw);
        document.addEventListener("visibilitychange", driven.redraw);
        unlisten = () => {
          cv.removeEventListener("contextrestored", driven.redraw);
          document.removeEventListener("visibilitychange", driven.redraw);
        };
      };

      // The seven files are asked for only when the section is coming up, not
      // on every visit to the page's first screen.
      const io = new IntersectionObserver(
        (entries) => {
          if (!entries.some((x) => x.isIntersecting)) return;
          io.disconnect();
          Promise.all([load(outer.src), load(inner.src), ...SHEETS.map((n) => load(`/art/depth/${inner.id}-${n}.webp`))])
            .then(start)
            .catch(() => {
              if (!gone) giveUp();
            });
        },
        { rootMargin: "150% 0px" },
      );
      io.observe(el);

      stop = () => {
        gone = true;
        io.disconnect();
        stage?.stop();
        unlisten();
      };
    };

    const unwatch = withMovedLayer(arm);
    mq.addEventListener("change", arm);
    return () => {
      unwatch();
      mq.removeEventListener("change", arm);
      stop();
    };
  }, [outer.src, inner.src, inner.id]);

  const pics = [
    { key: "outer", pic: outer },
    { key: "inner", pic: inner },
  ];

  return (
    <section className="ap-pw" aria-labelledby="ap-pw-title" ref={root}>
      <div className="ap-pw__track">
        <div className="ap-pw__pin">
          <div className="ap-pw__say">
            <p className="ap-kicker">{pictureWithin.kicker}</p>
            <h2 className="ap-h2 ap-pw__title" id="ap-pw-title">
              {pictureWithin.title}
            </h2>
            <p className="ap-pw__lead">{pictureWithin.lead}</p>
            {/* her own words about each picture, verbatim (artworks.json).
                Both are in the page for every reader; on the moved layer the
                one whose picture is on the stage is the one shown. */}
            <div className="ap-pw__words">
              {pics.map(({ key, pic }) => (
                <div className="ap-pw__word" data-pic={key} key={key}>
                  <p className="ap-pw__no">Illustration no. {pic.id}</p>
                  {words(pic.text).map((t) => (
                    <p key={t.slice(0, 24)}>{t}</p>
                  ))}
                </div>
              ))}
            </div>
            <Link className="ap-btn is-line ap-pw__cta" href="/shop/postcards">
              {pictureWithin.cta}
            </Link>
          </div>
          <div className="ap-pw__stage">
            {pics.map(({ key, pic }) => (
              <img
                key={key}
                data-pic={key}
                src={pic.src}
                // the series' own alt (CategoryView's wording): what each
                // picture shows is said in HER words, beside it
                alt={`Illustration no. ${pic.id} by Arpine Baroyan`}
                width={pic.w}
                height={pic.h}
                loading="lazy"
                decoding="async"
              />
            ))}
            <canvas aria-hidden="true" />
          </div>
        </div>
      </div>
    </section>
  );
}
