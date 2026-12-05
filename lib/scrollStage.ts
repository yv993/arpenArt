// ============================================================================
// SCROLL-DRIVEN STAGES, WITHOUT SCROLLTRIGGER (2026-12-01).
//
// The three «pictures in depth» pieces (PictureWithin on /about, PaperTheatre
// on /shop/postcards, ScarfCloth on /shop/scarves) each turn a scroll position
// into one number, 0..1, and draw from it. They need no timeline, no pin
// spacer and no refresh: the pinning is plain `position: sticky` laid out by
// the stylesheet from the first paint, so the document never changes height
// under FootReveal's measurements, and nothing here can start GSAP's
// scroll-to-top-and-restore dance.
//
// One loop per stage. It sleeps as soon as the number has settled, does
// nothing while the stage is far off screen, and never plays catch-up after a
// late start (the first frame lands on the scroll position as it is).
// ============================================================================

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/** The gate of the two PINNED pieces: the site's desktop + motion gate
 *  (textfx.ts FX_MEDIA) and a window tall enough for a sticky box that holds
 *  a heading, her paragraph about the picture and a button beside the stage
 *  (it was measured to fit at 1366 x 600). depth.css states the same query for
 *  the layout; change the two together. */
export const PIN_MEDIA = "(min-width: 861px) and (min-height: 600px) and (prefers-reduced-motion: no-preference)";

/** Runs `arm` now and again whenever html[data-footfx] is put on or taken
 *  off. The pinned pieces' layout answers to that mark, and under StrictMode
 *  FootReveal takes it off and puts it back around a piece's own effect, so a
 *  piece that only looked once could find it missing and never start. */
export function withMovedLayer(arm: () => void): () => void {
  arm();
  const mo = new MutationObserver(arm);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-footfx"] });
  return () => mo.disconnect();
}

/** Puts a pinned piece back on its plain layer (`data-off`) without moving
 *  the page under a visitor who is already in it or past it: the tall track
 *  collapses to an ordinary section, several screens shorter. Someone reading
 *  what follows keeps it where it was; someone who was inside the track is
 *  left at the top of the plain section. Above it, nothing they see moves. */
export function fallBack(section: HTMLElement, track: HTMLElement) {
  const before = track.getBoundingClientRect();
  section.setAttribute("data-off", "");
  const after = track.getBoundingClientRect();
  if (before.bottom <= window.innerHeight / 2) window.scrollBy({ top: after.bottom - before.bottom, behavior: "instant" });
  else if (before.top < 0) window.scrollBy({ top: after.top - 84, behavior: "instant" });
}

export type Reading = {
  /** where the scroll says the stage should be, 0..1 */
  goal: number;
  /** false while the stage is too far off screen to be worth drawing */
  near: boolean;
};

export type Stage = {
  /** draw again with the current number (after a resize, a theme change, a
   *  picture arriving) */
  redraw(): void;
  stop(): void;
};

/** Calls `draw(p)` whenever the reading moves, eased so a wheel's steps do
 *  not show. `smooth` is the easing rate per second; 0 follows the reading
 *  exactly. */
export function scrollDriven(read: () => Reading, draw: (p: number) => void, smooth = 11): Stage {
  let raf = 0;
  let last = 0;
  let p: number | null = null;
  let dirty = true;
  let alive = true;

  const tick = (now: number) => {
    raf = 0;
    if (!alive) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    const { goal, near } = read();
    let busy = false;
    if (p === null || !near || !smooth || Math.abs(goal - p) <= 0.0004) {
      if (p !== goal) {
        p = goal;
        dirty = true;
      }
    } else {
      p += (goal - p) * (1 - Math.exp(-dt * smooth));
      busy = true;
      dirty = true;
    }
    if (dirty && near) {
      dirty = false;
      draw(p);
    }
    if (busy) raf = requestAnimationFrame(tick);
  };
  const wake = () => {
    if (raf || !alive) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  };
  const redraw = () => {
    dirty = true;
    wake();
  };

  window.addEventListener("scroll", wake, { passive: true });
  window.addEventListener("resize", redraw);
  wake();

  return {
    redraw,
    stop() {
      alive = false;
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", wake);
      window.removeEventListener("resize", redraw);
    },
  };
}

/** The reading of a tall track with a sticky box inside it: 0 when the box
 *  first sticks, 1 when the track's end releases it. */
export function pinned(track: HTMLElement, pin: HTMLElement): () => Reading {
  return () => {
    const r = track.getBoundingClientRect();
    return {
      goal: clamp(-r.top / Math.max(1, r.height - pin.offsetHeight)),
      near: r.bottom > -200 && r.top < window.innerHeight + 200,
    };
  };
}

/** The reading of a box crossing the screen: 0 while its top is at `from` of
 *  the window's height or lower, 1 once it has risen to `to`. */
export function crossing(box: HTMLElement, from = 0.96, to = 0.24): () => Reading {
  return () => {
    const r = box.getBoundingClientRect();
    const h = window.innerHeight;
    return {
      goal: clamp((from * h - r.top) / Math.max(1, (from - to) * h)),
      near: r.bottom > -200 && r.top < h + 200,
    };
  };
}

export const ease = (t: number) => t * t * (3 - 2 * t);
export const span = (p: number, a: number, b: number) => clamp((p - a) / (b - a));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
