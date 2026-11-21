"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Drift from "./Drift";

type Shot = { id: string; src: string; thumb: string; w: number; h: number; alpha: boolean; avg: string };

// ============================================================================
// LOOKBOOK — the photographs of a finished thing, out in the world.
//
// Two movements, both ported from the collection in feturesss21/best/scroll
// onto the GSAP ScrollTrigger this project already ships. Neither original
// could be dropped in as a file: zoom-parallax and parallax-gallery are
// framer-motion + lenis + Tailwind, and adding three packages to a 3-package
// project to buy two effects is a bad trade. The geometry below is transcribed
// from them; the driver is ours.
//
//   ZOOM   one photograph fills the frame while six satellites fly outward
//          past the edges. Tile positions and per-tile zoom rates are
//          verbatim from best/scroll/zoom-parallax.tsx.
//   DRIFT  three columns crossing the frame at different speeds. The idea is
//          best/scroll/parallax-gallery.tsx (Skiper30); the maths is not —
//          see the note above the drift block for why its transform can open
//          a gap and this one provably cannot.
//
// Everything is gated on `(scripting: enabled)`, a real pointer width and no
// reduced-motion request. Outside that gate the same markup is an ordinary
// grid of photographs, which is what the markup is for.
// ============================================================================

/** Tile geometry + zoom rate, verbatim from best/scroll/zoom-parallax.tsx.
 *  Index 0 is the centre plate; 1–6 are its satellites. `top`/`left` offset
 *  each tile from the centre of the frame; `scale` is where it ends up. */
const TILES = [
  // zeros carry a unit: lookbook.css multiplies each by the layer's scale,
  // and calc(0 * 4) is a bare number, not a length
  { top: "0vh", left: "0vw", h: "25vh", w: "25vw", scale: 4 },
  { top: "-30vh", left: "5vw", h: "30vh", w: "35vw", scale: 5 },
  { top: "-10vh", left: "-25vw", h: "45vh", w: "20vw", scale: 6 },
  { top: "0vh", left: "27.5vw", h: "25vh", w: "25vw", scale: 5 },
  { top: "27.5vh", left: "5vw", h: "25vh", w: "20vw", scale: 6 },
  { top: "27.5vh", left: "-22.5vw", h: "25vh", w: "30vw", scale: 8 },
  { top: "22.5vh", left: "25vw", h: "15vh", w: "15vw", scale: 9 },
];

export default function Lookbook({
  shots,
  title,
  copy,
  caption,
  alt,
}: {
  shots: Shot[];
  title: string;
  copy: string;
  /** one short line, shown over the dark ground midway through the zoom */
  caption: string;
  /** describes one photograph — the drift band carries it (it holds every
   *  photograph, on every layer); the zoom repeats seven and is decorative */
  alt: string;
}) {
  const root = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia();

    mm.add("(min-width: 861px) and (prefers-reduced-motion: no-preference)", () => {
      // ---- ZOOM ------------------------------------------------------------
      // Each layer is a full-frame box scaled about the centre of the screen,
      // so the centre plate grows toward you while its neighbours leave past
      // the edges. Scaling the layer rather than the photograph is what keeps
      // every tile travelling outward from one shared vanishing point.
      const zoom = el.querySelector<HTMLElement>(".ap-lb-zoom");
      if (zoom) {
        const track = {
          trigger: zoom,
          start: "top top",
          end: "bottom bottom",
          scrub: true,
          invalidateOnRefresh: true,
        } as const;

        // SHRUNK, NOT STRETCHED (look review, 2026-11-21). Each layer used to
        // be laid out at its START size and scaled up 4–9×; with will-change
        // the browser keeps the raster it made at the start, so the centre
        // plate — a 360px snapshot of her stamp print — was stretched to
        // ~1,000–1,200px, the softest picture on the site (edge detail 4.23
        // against 6.07 unstretched). Now lookbook.css lays each layer out at
        // its END size (--s) and the scrub runs scale 1/s → 1: the same path
        // on screen, drawn from a raster that is already full size.
        // THE CENTRE PLATE ONLY. Laid out at their end sizes, all seven layers
        // came to ~17 screens of picture rastered at once the moment the zoom
        // began (≈350 MB at 2x) — and a headless run caught the centre as a
        // flat tile under that load. The six satellites are only ever seen
        // small, on their way out of the frame by the halfway mark, so they
        // keep the old way (start size, scaled up); the plate that fills the
        // screen is the one that has to be sharp, and it costs one screen.
        const layers = gsap.utils.toArray<HTMLElement>(".ap-lb-zoom__lyr", zoom);
        layers.forEach((layer, i) => {
          const s = TILES[i % TILES.length].scale;
          gsap.fromTo(layer, { scale: i === 0 ? 1 / s : 1 }, { scale: i === 0 ? 1 : s, ease: "none", scrollTrigger: track });
        });

        // The satellites have all left the frame by roughly the halfway mark,
        // and the rest of the run is one photograph growing quietly toward
        // full bleed. The caption fills that stretch and then clears out
        // before the picture covers the screen — so it never has to sit on
        // the photograph, where nothing here would pass 4.5:1.
        const cap = zoom.querySelector<HTMLElement>(".ap-lb-zoom__cap");
        if (cap) {
          gsap
            .timeline({ scrollTrigger: track })
            .set(cap, { autoAlpha: 0, y: 18 })
            .to(cap, { autoAlpha: 1, y: 0, ease: "power2.out", duration: 0.16 }, 0.44)
            .to(cap, { autoAlpha: 0, y: -14, ease: "power2.in", duration: 0.12 }, 0.85);
        }
      }

      // the drifting columns are <Drift> — it runs its own trigger
    });

    return () => mm.revert();
  }, []);

  // seven for the zoom, all of them for the drift; the centre plate is the
  // first shot, so pass the strongest photograph first
  const zoomShots = shots.slice(0, TILES.length);

  return (
    <div className="ap-lb" ref={root}>
      <div className="ap-lb__head">
        {/* no kicker since 2026-10-12 (client, change 4.pdf p11: «(CARRIED)»
            circled, «հանենք սա») — the title opens the head; the space above
            it is lookbook.css's `.ap-lb` margin, tightened on the same note */}
        <h2 className="ap-h2">{title}</h2>
        <p className="ap-lede">{copy}</p>
      </div>

      {/* ═══ ZOOM ═══════════════════════════════════════════════════════════
          THE MOVED LAYER'S ONLY (look review, 2026-11-21). On a phone both
          bands fell back to plain stacks, and the zoom's seven photographs
          all came round again in the drift's nine: 16 full-width pictures,
          9 different, 5,925px of an 8,241px page. lookbook.css now shows the
          zoom only where it moves; the drift, which holds every photograph,
          is the described set everywhere, and this band is decoration. */}
      <section className="ap-lb-zoom" aria-hidden="true">
        <div className="ap-lb-zoom__stage">
          {zoomShots.map((s, i) => {
            const t = TILES[i];
            return (
              <div className="ap-lb-zoom__lyr" key={s.id} style={i === 0 ? ({ "--s": t.scale } as React.CSSProperties) : undefined}>
                <figure
                  className="ap-lb-zoom__box"
                  // Carried as custom properties, NOT as inline top/left/width/
                  // height. Inline geometry beats every stylesheet rule, so on
                  // a phone — where the moved layer is switched off and this is
                  // meant to be a plain grid — the tiles kept their 20vw × 45vh
                  // scatter and tore the page open. Only the moved layer reads
                  // these; everywhere else they are inert.
                  style={
                    {
                      "--t": t.top,
                      "--l": t.left,
                      "--h": t.h,
                      "--w": t.w,
                      background: s.avg,
                    } as React.CSSProperties
                  }
                >
                  {/* lazy, the centre plate too: hidden on the plain layer, an
                      eager one was still fetched there for nothing */}
                  <img src={s.src} alt="" width={s.w} height={s.h} loading="lazy" decoding="async" />
                </figure>
              </div>
            );
          })}
          <p className="ap-lb-zoom__cap">{caption}</p>
        </div>
      </section>

      {/* ═══ DRIFT ══════════════════════════════════════════════════════════ */}
      <Drift shots={shots} placement="lookbook" alt={alt} />
    </div>
  );
}
