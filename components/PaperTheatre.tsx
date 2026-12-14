"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { paperTheatre } from "@/lib/content";
import { PICK_ART } from "@/lib/pickArt";
import { PIN_MEDIA, ease, fallBack, lerp, pinned, scrollDriven, span, withMovedLayer } from "@/lib/scrollStage";

/** The one illustration this opens, as the server page reads it from
 *  lib/artworks.json (only the fields drawn here). */
export type TheatrePic = { id: string; src: string; w: number; h: number; text: string };

// ============================================================================
// A CLOSER LOOK AT ONE ILLUSTRATION — the foot of /shop/postcards (Vardan, 2026-12-01:
// «go and do all 3»). It stands AFTER the buy panel and the ordering steps, so
// it never comes between a buyer and the offer.
//
// Illustration no. 05 was cut into seven sheets: sky (with its clouds), Ararat,
// the balloon, the grey mountains, the hills with their firs, the green slope
// and the girl. On the moved layer the section is a tall track with a sticky
// stage, and the scroll opens the sheets apart like a paper theatre, turns the
// whole thing 24 degrees to one side and then the other, and closes it into
// her flat file again. Each sheet throws a soft shadow on a sheet behind it,
// cut to that sheet's own shape.
//
// CSS 3D transforms only: no canvas and no three.js. The seven sheets are
// added by the effect below, so a phone never asks for them.
//
// WHAT IS HERS AND WHAT IS NOT. Closed, the stage shows her file and nothing
// else (the sheets are under it and the whole picture is on top). Open, the
// sheets show what was hidden behind the balloon, the mountains and the girl,
// and her file never held that: a script filled it from the paint around it,
// with the grain of a plain piece of her own sky (imgss/scroll3d-2026-12-01/
// cut.mjs). Those fills are stand-ins. If she supplies no. 05 in layers, or
// paints the hidden parts, her sheets replace public/art/depth/05-*.webp and
// nothing else changes.
//
// THE PLAIN LAYER (a phone, reduced motion, no scripts) is her picture, her
// own words about it and the button. `data-off` returns the section to it if
// the sheets cannot be loaded, and a visitor already in the track keeps their
// place (scrollStage.ts fallBack). A window under 600px tall keeps the plain
// layer too (PIN_MEDIA). The button is a real link to the picker, so it still
// goes there without scripts.
// ============================================================================

/** the sheets, back to front, and how far each stands from the picture's own
 *  plane when open (px on a 560px-wide stage). The four behind the girl are
 *  close together, so less of the filled paint shows when the stage turns. */
const SHEETS = [
  ["sky", -160],
  ["ararat", -85],
  ["balloon", -62],
  ["back", 5],
  ["mid", 45],
  ["front", 85],
  ["girl", 97],
] as const;
type Sheet = (typeof SHEETS)[number][0];
/** which sheet each one's shadow falls on */
const ON: Partial<Record<Sheet, Sheet>> = { ararat: "sky", balloon: "sky", back: "ararat", mid: "back", front: "mid", girl: "back" };
const Z = Object.fromEntries(SHEETS) as Record<Sheet, number>;
/** the stage's `perspective`, in px (depth.css keeps the same number) */
const PERSP = 1500;
/** how far it turns each way, in degrees */
const TURN = 24;
/** A sheet's size when open: most of the way from «every sheet the same size»
 *  (which steps the picture's outline like a cake from the front) to «every
 *  sheet scaled to line up from the front» (which reads as one bent print). */
const fit = (z: number) => 1 + 0.7 * ((PERSP - z) / PERSP - 1);

const words = (text: string) => text.split("\n").filter(Boolean);

export default function PaperTheatre({ art, pick = false }: { art: TheatrePic; /** true where a CategoryView on the same page can take the choice */ pick?: boolean }) {
  const root = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = root.current;
    const track = el?.querySelector<HTMLElement>(".ap-pt__track");
    const pin = el?.querySelector<HTMLElement>(".ap-pt__pin");
    const rig = el?.querySelector<HTMLElement>(".ap-pt__rig");
    const whole = rig?.querySelector<HTMLImageElement>("img");
    if (!el || !track || !pin || !rig || !whole) return;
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
      // html[data-footfx] is the layout's pre-paint mark for the moved layer;
      // the stylesheet's tall track answers to it, so the script does too
      if (!mq.matches || !document.documentElement.hasAttribute("data-footfx") || el.hasAttribute("data-off")) return;
      let gone = false;
      let stage: ReturnType<typeof scrollDriven> | null = null;
      const made: HTMLElement[] = [];
      const url = (n: Sheet) => `/art/depth/${art.id}-${n}.webp`;

      const build = () => {
        const ready: Promise<unknown>[] = [];
        const parts = SHEETS.map(([n, z]) => {
          let sh: HTMLElement | null = null;
          let ink: HTMLElement | null = null;
          const on = ON[n];
          if (on) {
            // The shadow is this sheet's own outline, blacked and blurred
            // (`ink`), shown only where the sheet behind it has paper (the
            // mask on its holder). The outline is moved with a transform
            // inside the still mask, so a scroll frame repaints nothing.
            sh = document.createElement("div");
            sh.className = "ap-pt__sh";
            sh.style.setProperty("-webkit-mask-image", `url(${url(on)})`);
            sh.style.setProperty("mask-image", `url(${url(on)})`);
            ink = document.createElement("div");
            ink.style.backgroundImage = `url(${url(n)})`;
            sh.append(ink);
            rig.insertBefore(sh, whole);
            made.push(sh);
          }
          const im = new Image();
          im.alt = "";
          im.decoding = "async";
          im.className = "ap-pt__sheet";
          im.src = url(n);
          ready.push(im.decode());
          rig.insertBefore(im, whole);
          made.push(im);
          return { z, on: on ? Z[on] : 0, sh, ink, im };
        });

        Promise.all(ready)
          .then(() => {
            if (gone) return;
            const draw = (p: number) => {
              const open = ease(span(p, 0.08, 0.34)) * (1 - ease(span(p, 0.72, 0.95)));
              const turn = -TURN * ease(span(p, 0.08, 0.34)) + 2 * TURN * ease(span(p, 0.38, 0.7)) - TURN * ease(span(p, 0.72, 0.95));
              const k = rig.clientWidth / 560;
              rig.style.transform = `scale(${(1 - 0.07 * open).toFixed(4)}) rotateX(${(-5 * open).toFixed(3)}deg) rotateY(${turn.toFixed(3)}deg)`;
              for (const s of parts) {
                const z = s.z * k * open;
                s.im.style.transform = `translate3d(0, 0, ${z.toFixed(2)}px) scale(${fit(z).toFixed(5)})`;
                if (!s.sh || !s.ink) continue;
                const far = (s.z - s.on) / 100; // the further the sheet behind, the further the shadow falls
                const zOn = (s.on + 3) * k * open;
                s.sh.style.transform = `translate3d(0, 0, ${zOn.toFixed(2)}px) scale(${fit(zOn).toFixed(5)})`;
                s.ink.style.transform = `translate(${(9 * far * k * open).toFixed(2)}px, ${(13 * far * k * open).toFixed(2)}px)`;
                s.sh.style.opacity = (0.4 * open).toFixed(3);
              }
              // closed, it is her own file again, on top of everything
              whole.style.opacity = open === 0 ? "" : (1 - span(open, 0, 0.02)).toFixed(3);
              whole.style.transform = `translate3d(0, 0, ${(lerp(0, 98, open) * k).toFixed(2)}px)`;
            };
            el.setAttribute("data-live", "");
            stage = scrollDriven(pinned(track, pin), draw);
          })
          .catch(() => {
            if (!gone) giveUp();
          });
      };

      // the seven sheets are asked for only when the section is coming up
      const io = new IntersectionObserver(
        (entries) => {
          if (!entries.some((x) => x.isIntersecting)) return;
          io.disconnect();
          build();
        },
        { rootMargin: "150% 0px" },
      );
      io.observe(el);

      stop = () => {
        gone = true;
        io.disconnect();
        stage?.stop();
        made.forEach((n) => n.remove());
        rig.style.transform = "";
        whole.style.opacity = "";
        whole.style.transform = "";
      };
    };

    const unwatch = withMovedLayer(arm);
    mq.addEventListener("change", arm);
    return () => {
      unwatch();
      mq.removeEventListener("change", arm);
      stop();
    };
  }, [art.id]);

  return (
    // FLAT, NO LAYERS (client, change 6.pdf p13, 2026-12-14: «…նկարը մի հատ
    // զուտ… պետք չի սենց շերտերով անել, թեչե կմտածեն, որ բացիկները, տենց 3դ
    // են սարքած ու վաճառվում» — just the one picture; no layers, or people
    // will think the postcards are made and sold in 3D). `data-off` is this
    // component's own switch to its plain layer — the script never builds the
    // sheets and depth.css never pins the track — and `ap-pt--flat` puts her
    // words UNDER the picture (change6.css). Remove both to bring the layered
    // version back.
    <section className="ap-pt ap-pt--flat" data-off="" aria-labelledby="ap-pt-title" ref={root}>
      <div className="ap-pt__track">
        <div className="ap-pt__pin">
          <div className="ap-pt__stage">
            <div className="ap-pt__rig">
              <img
                src={art.src}
                // the series' own alt (CategoryView's wording): what the
                // picture shows is said in HER words, beside it
                alt={`Illustration no. ${art.id} by Arpine Baroyan`}
                width={art.w}
                height={art.h}
                loading="lazy"
                decoding="async"
              />
            </div>
          </div>
          <div className="ap-pt__say">
            <p className="ap-kicker">(Illustration no. {art.id})</p>
            <h2 className="ap-h2 ap-pt__title" id="ap-pt-title">
              {paperTheatre.title}
            </h2>
            {/* her own words about this picture, verbatim (artworks.json) */}
            {words(art.text).map((t) => (
              <p className="ap-pt__words" key={t.slice(0, 24)}>
                {t}
              </p>
            ))}
            {pick ? (
              // a real link to the picker (it works without scripts); with
              // them, the picture is chosen too and the picker takes the focus
              <a
                className="ap-btn is-line ap-pt__cta"
                href="#ap-pick-lab"
                onClick={(e) => {
                  e.preventDefault();
                  window.dispatchEvent(new CustomEvent<string>(PICK_ART, { detail: art.id }));
                }}
              >
                {paperTheatre.cta}
              </a>
            ) : (
              <Link className="ap-btn is-line ap-pt__cta" href="/shop/postcards">
                {paperTheatre.cta}
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
