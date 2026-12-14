"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import gsap from "gsap";
import type { PuzzleSet } from "@/lib/puzzles";
import { cutPuzzle, piecePath, type CutArt } from "@/lib/puzzleCut";
import { loopTab } from "@/lib/tabLoop";
import { REACH, layout, type Kind, type Lay, type Rect, type Slot } from "@/lib/puzzleLayout";
import { scriptFocus } from "@/lib/modality";

// ============================================================================
// PUZZLE — a picture from the cloud, played as a jigsaw (Vardan, 2026-10-29:
// «when image opened it can provide puzzle, use provided images, puzzles can
// move like in first image provided moved and user can drag and construct
// puzzle» — his first image was the cloud itself, the cards drifting).
//
// The pieces are HIS files and the board is what they make (lib/puzzles.ts).
// What this adds is the room they lie in:
//
//   · the BOARD sits in the middle with the whole picture as a faint guide;
//     the pieces lie scattered round it and DRIFT the way the cloud's cards
//     do — a slow Lissajous wander and a little bank, every number seeded
//     per piece — so the puzzle is the same moving room, not a new screen;
//   · a piece is TAKEN where its paint is, not its box: the hit test reads
//     each piece's own alpha (a mask built from the loaded image), so a
//     press on the empty corner of one piece's box takes the piece whose
//     paint is under the hand;
//   · it LIFTS on the press (<100ms, scale + a deeper shadow) and follows the
//     hand exactly; released within a third of a cell of its place it
//     SNAPS in (220ms ease-out) and locks, otherwise it settles where it
//     was left and slowly picks its drift back up — never a jump: the drift
//     is folded into the piece's resting place the moment it is taken;
//   · when the last one goes in, the board fades to the finished picture
//     (the cut lines and the play in the cut disappear), a light passes over
//     it once, and the bar says how long it took.
//
// Dragging is not the only way in (WCAG 2.2, 2.5.7 dragging movements, and
// 2.1.1 keyboard): a TAP picks a piece up and a second tap on the picture
// sets it down there; every piece is a button — Enter picks it up, the
// arrow keys walk it cell by cell across the board, Enter sets it down
// (into its place if that is its cell), Escape puts it back. Every result is
// said in a status line. Tab order is the scatter's, never the answer's.
//
// Two forms, one component:
//   · "inline" — the desktop moved layer: the cloud's own 100svh frame is the
//     room (Cloud hides its cards and its panel while the puzzle is out);
//   · "sheet"  — everything else (phones, reduced motion): a full-screen
//     window with the board on top and the pieces below it, no drift under
//     reduced motion and no flights — pieces simply are where they are.
// Leaving and coming back keeps the game: the state is handed to `memory`
// on the way out and read back on the way in.
// ============================================================================

export type PuzzleCopy = {
  cta: string;
  keysShort: string;
  title: string;
  hint: string;
  again: string;
  replay: string;
  back: string;
  done: string;
  keys: string;
  picked: string;
  at: string;
  placed: string;
  miss: string;
  putBack: string;
  /** the picture would not load: said in the bar, with the way back */
  failed: string;
  piece: string;
  inPlace: string;
  complete: string;
  /** roving pieces (in place): the arrows walk between them — added to the
   *  screen reader's account of the keys */
  keysWalk: string;
  /** in place: the bar's way on to the cloud of the whole series */
  series: string;
  /** the picture strip (Cloud, PicStrip): its name, each picture's, its ‹ › */
  choose?: string;
  pick?: string;
  earlier?: string;
  later?: string;
  /** a finished game's way on: «Next picture», with three of them */
  next?: string;
};

export type PuzzleSaved = {
  /** loose pieces as fractions of the room, so a resize between visits
   *  cannot strand one outside it */
  pieces: { u: number; v: number; tilt: number; placed: boolean }[];
  z: number[];
  ms: number;
  done: boolean;
  /** the room's aspect when it was left — a different shape deals anew */
  ar?: number;
  // THE ROOM IT WAS LEFT IN (review, change 5): the aspect alone let a game
  // come back over the board — a 5:4 room puts the board on top, a slightly
  // wider one in the middle, well inside the 25% the aspect allows, and the
  // loose pieces kept their fractions right across the new board.
  /** the layout's kind when it was left */
  kind?: Kind;
  /** the board, as fractions of the room [x, y, w, h] — a loose piece the
   *  visitor laid on the board comes back on the same spot of the picture */
  board?: [number, number, number, number];
  /** the room's size, CSS px — the same room is the same layout, and a game
   *  left in it comes back exactly as it was */
  room?: [number, number];
};

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const shuffle = <T,>(a: T[]) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const fmt = (ms: number) => {
  const s = Math.max(1, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** a piece within this fraction of a cell of its place (each axis) goes in */
const SNAP = 0.34;

// ---- the room --------------------------------------------------------------
// REACH, the slots, the no-go boxes, gen() and layout() live in
// lib/puzzleLayout.ts (review, change 5): the cloud lays No. 05's still where
// this board will be before this file has arrived, with the same layout.
export type { Kind, Rect };
/** the room a game was laid out in, as far as it is known: its layout's
 *  kind, its aspect, its board (fractions of the room [x, y, w, h]), its
 *  size (CSS px) and its no-go boxes (room px) */
type Was = { kind?: Kind; ar?: number; board?: [number, number, number, number]; room?: [number, number]; no?: Rect[] };

/** N of the slots, spread round the board (by angle from its centre), with
 *  a random start so a second scatter is not the first */
function spread(lay: Lay, N: number, cols: number, rows: number) {
  const { slots } = lay;
  if (slots.length <= N) return shuffle([...slots]);
  const cx = lay.bx + (cols * lay.cw) / 2;
  const cy = lay.by + (rows * lay.ch) / 2;
  const s = [...slots].sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));
  const step = s.length / N;
  const off = Math.random() * step;
  const out: Slot[] = [];
  for (let k = 0; k < N; k++) out.push(s[Math.floor(k * step + off) % s.length]);
  return shuffle(out);
}

// ---- one piece's moving state (mutable; the ticker reads it) ---------------
type P = {
  i: number;
  /** the centre of its BODY cell, room px — its resting place */
  x: number;
  y: number;
  tilt: number;
  lift: number;
  /** the drift's weight, 0..1 (0 while held, placed, or still) */
  w: number;
  placed: boolean;
  z: number;
  ax: number;
  ay: number;
  fx: number;
  fy: number;
  ph: number;
  ar: number;
  fr: number;
  /** what was last drawn — the hit test reads these */
  rx: number;
  ry: number;
  rr: number;
  rs: number;
};

const makeP = (i: number): P => {
  const r = () => Math.random();
  return {
    i,
    x: 0,
    y: 0,
    tilt: 0,
    lift: 0,
    w: 0,
    placed: false,
    z: 10 + i,
    ax: 11 + r() * 13,
    ay: 9 + r() * 11,
    fx: 0.24 + r() * 0.24,
    fy: 0.2 + r() * 0.22,
    ph: r() * Math.PI * 2,
    ar: 1 + r() * 1.4,
    fr: 0.14 + r() * 0.14,
    rx: 0,
    ry: 0,
    rr: 0,
    rs: 1,
  };
};

export default function Puzzle({
  set: given,
  art,
  mode,
  label,
  copy,
  memory,
  onExit,
  placement = "panel",
  dealWhen = "mount",
  autoFocus = true,
  escapeExits = true,
  avoid,
  roving = false,
  persist,
  onFail,
  onReady,
  next,
  onNext,
}: {
  /** his pieces (No. 05); without them the picture is cut here */
  set?: PuzzleSet;
  /** the picture itself — what a cut puzzle is drawn from */
  art: CutArt;
  mode: "inline" | "sheet";
  /** what the picture is called on this site — "No. 05" */
  label: string;
  copy: PuzzleCopy;
  memory: React.MutableRefObject<Record<string, PuzzleSaved | undefined>>;
  onExit: () => void;
  // ---- PLAYED IN PLACE (change 5.pdf p1, 2026-11-04: the cloud section
  // opens on this puzzle). Every default below is the behaviour the puzzle
  // had before, so the panel's «Play the puzzle» is unchanged.
  /** "section": the room is the cloud section itself, beside its title and
   *  clear of the sun's lane on the right (puzzle.css) */
  placement?: "panel" | "section";
  /** "visible": the picture lies whole until the room is half on screen
   *  the first time, and only then breaks into pieces */
  dealWhen?: "mount" | "visible";
  /** where focus goes when the game is ready: the first loose piece (true),
   *  the bar's way out ("exit"), or nowhere — a page that is only loading
   *  must never have its focus or its scroll taken */
  autoFocus?: boolean | "exit";
  /** Escape leaves the puzzle; false: it only puts a piece down */
  escapeExits?: boolean;
  /** elements no piece may rest on (their box + 16px), read on every
   *  measure of the room */
  avoid?: () => (Element | null)[];
  /** ONE tab stop for all the pieces; the arrow keys walk between loose
   *  pieces (and still move a piece that is held) */
  roving?: boolean;
  /** sessionStorage key: the game outlives a reload (and a visit to the
   *  series) — read at the start, written after each move and on the way out */
  persist?: string;
  /** the pictures would not come, even on a second try: the caller puts its
   *  own stand-in up (in place: the still and «Play the puzzle», as for a
   *  file of code that failed). Without it the bar says `copy.failed`. */
  onFail?: () => void;
  /** in place: the pieces are shown — the caller's still (and its bar,
   *  which stands in for this one until then) can go */
  onReady?: () => void;
  /** THE NEXT PICTURE (Vardan's pick, 2026-11-20): a finished game offers
   *  these in its bar — one press plays that one (the caller swaps the game) */
  next?: { id: string; src: string; label: string }[];
  onNext?: (id: string) => void;
}) {
  // ONE SET FOR THE LIFE OF THE GAME: his pieces when the picture has them,
  // else this picture cut with his knob (lib/puzzleCut.ts, deterministic).
  // A cut set may be cut ONCE more, into fewer pieces, before the game
  // starts — when the first layout finds the room too small (see the room's
  // size, below); never after.
  const [set, setSet] = useState<PuzzleSet>(() => given ?? cutPuzzle(art));
  const cut = set.kind === "cut";
  const N = set.pieces.length;
  const host = useRef<HTMLDivElement | null>(null);
  /** a cut picture's pieces are canvases, drawn once the picture is in */
  const cvs = useRef<(HTMLCanvasElement | null)[]>([]);
  /** every piece has its paint: a cut picture's canvases are drawn, or his
   *  eighteen files have all loaded (and been read for their hit masks) */
  const [drawn, setDrawn] = useState(false);
  /** his pieces: which files are in, and which have been asked for again */
  const got = useRef<boolean[]>([]);
  const [redo, setRedo] = useState<number[]>([]);
  const redoAt = useRef<number[]>([]);
  /** the picture would not load, even on a second try */
  const [failed, setFailed] = useState(false);
  const onFailRef = useRef(onFail);
  onFailRef.current = onFail;
  // IN PLACE, THE CLOUD HOLDS No. 05's STILL OVER THIS ROOM, AND ITS OWN BAR
  // OVER THIS ONE, UNTIL THE PIECES ARE SHOWN (review, change 5): it is told
  // when they are (cloud.css hides this bar meanwhile)
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;
  // IN PLACE, A PICTURE THAT WILL NOT COME IS A STILL, NOT AN EMPTY ROOM
  // (review, change 5): played in place the puzzle mounts on every desktop
  // visit, and its pieces failing (offline, or a 404) left the section an
  // empty dark room with «go back and try again» and nowhere to go back to.
  // The caller is told at once — in the same press or load that failed — so
  // the room's own failure line never shows under its stand-in.
  const failedRef = useRef(false);
  const fail = () => {
    // eighteen files fail one by one: the room gives up once
    if (failedRef.current) return;
    failedRef.current = true;
    setFailed(true);
    onFailRef.current?.();
  };
  /** the set whose hit masks are built from outlines (cut sets only) */
  const masked = useRef<PuzzleSet | null>(null);
  /** the game has been dealt (or restored): from here the set is fixed */
  const inited = useRef(false);
  const sheet = useRef<HTMLDivElement | null>(null);
  const bar = useRef<HTMLDivElement | null>(null);
  const els = useRef<(HTMLButtonElement | null)[]>([]);
  const masks = useRef<({ w: number; h: number; a: Uint8Array } | null)[]>([]);
  const ps = useRef<P[]>([]);
  const lay = useRef<Lay | null>(null);
  const dirty = useRef(true);
  const visible = useRef(true);
  /** reduced motion: no drift, no flights, no lift tween */
  const still = useRef(false);
  const top = useRef(40);
  /** the "picture first" beat's delayed deal; null once it has dealt */
  const intro = useRef<gsap.core.Tween | null>(null);
  /** dealWhen "visible": the picture lies whole, waiting for the room to
   *  be half on screen — the beat has not even started */
  const holding = useRef(false);
  /** the room has been half on screen at least once */
  const seenHalf = useRef(false);
  const introPending = () => holding.current || (!!intro.current && intro.current.progress() < 1);
  /** IN PLACE ON A TOUCH SCREEN, A SWIPE SCROLLS (change 5.pdf p1): the
   *  pieces lie across the section, and a page that will not scroll past a
   *  puzzle is a trap. So the pieces start at `pan-y` — a vertical swipe
   *  that begins on one moves the page, a tap picks it up — and only after
   *  the first piece is picked or placed do they take the whole gesture
   *  (`data-engaged`, puzzle.css), until the room leaves the screen. */
  const [engaged, setEngagedState] = useState(false);
  const engagedRef = useRef(false);
  const engage = (on: boolean) => {
    if (placement !== "section" || engagedRef.current === on) return;
    engagedRef.current = on;
    setEngagedState(on);
  };
  /** a solved game brought back: it is shown finished, not finished again
   *  (no fade, no light passing) */
  const [instant, setInstant] = useState(false);
  /** the roving tab stop: the piece last focused */
  const [rove, setRove] = useState<number | null>(null);
  const avoidRef = useRef(avoid);
  avoidRef.current = avoid;
  const titleId = useId();
  const keysId = useId();

  // Tab order and the pieces' spoken numbers follow a shuffle made once per
  // visit, never the board's order (which would read out the answer)
  const [order, setOrder] = useState(() => shuffle([...Array(N).keys()]));
  const rank = useRef<number[]>([]);
  if (rank.current.length !== order.length) {
    rank.current = [];
    order.forEach((i, k) => (rank.current[i] = k + 1));
  }

  const [L, setL] = useState<Lay | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (ready && drawn) onReadyRef.current?.();
  }, [ready, drawn]);
  const [placed, setPlaced] = useState<boolean[]>(() => Array(N).fill(false));
  const [held, setHeldState] = useState<number | null>(null);
  const [sel, setSelState] = useState<number | null>(null);
  const [done, setDoneState] = useState(false);
  const [say, setSayRaw] = useState("");
  /** a status line said twice in a row ("Not its place") must be heard
   *  twice: the text alternates a trailing no-break space, so it changes */
  const flip = useRef(false);
  const setSay = (t: string) => {
    flip.current = !flip.current;
    setSayRaw(t ? t + (flip.current ? "\u00a0" : "") : "");
  };
  const [time, setTime] = useState("");
  const heldRef = useRef<number | null>(null);
  const selRef = useRef<number | null>(null);
  const doneRef = useRef(false);
  const setHeld = (i: number | null) => {
    heldRef.current = i;
    setHeldState(i);
  };
  const setSel = (i: number | null) => {
    selRef.current = i;
    setSelState(i);
  };
  const setDone = (v: boolean) => {
    doneRef.current = v;
    setDoneState(v);
  };
  const exit = useRef(onExit);
  exit.current = onExit;

  // ---- the clock: from the first piece taken to the last one in ----------
  const clock = useRef({ at: 0, ms: 0 });
  const clockMs = () => clock.current.ms + (clock.current.at ? performance.now() - clock.current.at : 0);
  const startClock = () => {
    if (!clock.current.at && !doneRef.current) clock.current.at = performance.now();
  };
  const stopClock = () => {
    clock.current.ms = clockMs();
    clock.current.at = 0;
  };

  // ---- geometry helpers ----------------------------------------------------
  const home = (l: Lay, i: number) => {
    const pc = set.pieces[i];
    return { x: l.bx + (pc.c + 0.5) * l.cw, y: l.by + (pc.r + 0.5) * l.ch };
  };
  /** the body's centre inside the piece's own box, CSS px at scale s */
  const origin = (i: number, s: number) => {
    const pc = set.pieces[i];
    return { x: (pc.c * set.cw - pc.x + set.cw / 2) * s, y: (pc.r * set.ch - pc.y + set.ch / 2) * s };
  };
  const mark = () => {
    dirty.current = true;
  };
  const amp = () => ((lay.current?.c ?? 110) / 110) * (mode === "sheet" ? 0.5 : 1);
  /** fold the drift into the resting place, so stopping it moves nothing */
  const absorb = (p: P) => {
    if (!still.current && p.w) {
      const t = gsap.ticker.time;
      const a = amp();
      p.x += Math.sin(t * p.fx + p.ph) * p.ax * a * p.w;
      p.y += Math.cos(t * p.fy + p.ph * 1.7) * p.ay * a * p.w;
      p.tilt += Math.sin(t * p.fr + p.ph) * p.ar * p.w;
    }
    p.w = 0;
  };
  const take = (p: P) => {
    gsap.killTweensOf(p);
    absorb(p);
  };
  const raise = (i: number) => {
    const p = ps.current[i];
    p.z = ++top.current;
    const el = els.current[i];
    if (el) el.style.zIndex = String(p.z);
  };
  const dur = (s: number) => (still.current ? 0 : s);
  /** let go: down from the lift, and the drift slowly back */
  const settle = (i: number) => {
    const p = ps.current[i];
    gsap.to(p, { lift: 0, duration: dur(0.18), ease: "power2.out", onUpdate: mark });
    if (!still.current) gsap.to(p, { w: 1, duration: 1.6, delay: 0.15, ease: "sine.inOut", onUpdate: mark });
  };

  /** a slot, jittered a little, with the whole piece kept inside the room:
   *  a body is ±0.5 cell, a tab 0.3 more, and the tilt a hair beyond — so
   *  no tab is cut by the room's edge (measured: 0.6c let a left tab run
   *  off a 390px phone) */
  const settleIn = (l: Lay, s: Slot): [number, number] => {
    const e = (0.86 + REACH) * l.c;
    return [
      clamp(s.x + (Math.random() - 0.5) * 0.2 * l.c, e, Math.max(e, l.W - e)),
      clamp(s.y + (Math.random() - 0.5) * 0.2 * l.c, e, Math.max(e, l.H - e)),
    ];
  };
  /** THE LOOSE PIECES GET NEW PLACES when the room changes shape (a phone
   *  turned on its side, a window made much narrower): kept as fractions of
   *  a portrait room they piled into two columns of a landscape one, two of
   *  them over the board (measured 390×844 → 844×390). Placed pieces stay
   *  in; a piece in the hand is left in the hand. `which`: the pieces to
   *  deal (see refit) */
  const redeal = (l: Lay, which: P[]) => {
    const loose = which.filter((p) => !p.placed && heldRef.current !== p.i);
    if (!loose.length) return;
    const slots = spread(l, loose.length, set.cols, set.rows);
    loose.forEach((p, k) => restAt(l, p, slots[k % slots.length]));
    putDownSel(loose);
  };
  /** a loose piece to a new resting place (a slot, jittered), drifting */
  const restAt = (l: Lay, p: P, s: Slot) => {
    take(p);
    const [x, y] = settleIn(l, s);
    p.x = x;
    p.y = y;
    p.tilt = (Math.random() - 0.5) * 10;
    p.w = still.current ? 0 : 1;
  };
  /** a piece picked up by a tap that has just been given a new place is
   *  put down (its lift goes, nothing is picked) */
  const putDownSel = (moved: P[]) => {
    const s = selRef.current;
    if (s !== null && moved.some((p) => p.i === s)) {
      ps.current[s].lift = 0;
      setSel(null);
    }
  };
  /** A FEW LOOSE PIECES TO THE FREEST PLACES round the board — each to the
   *  place farthest from every other loose piece; the rest stay where they
   *  lie (review, change 5: see refit) */
  const moveFree = (l: Lay, which: P[]) => {
    const others = ps.current.filter((p) => !p.placed && !which.includes(p)).map((p) => [p.x, p.y]);
    for (const p of which) {
      let best = l.slots[0];
      let far = -1;
      for (const s of l.slots) {
        let d = Infinity;
        for (const [x, y] of others) d = Math.min(d, Math.hypot(x - s.x, y - s.y));
        if (d > far) {
          far = d;
          best = s;
        }
      }
      restAt(l, p, best);
      others.push([p.x, p.y]);
    }
    putDownSel(which);
  };
  /** a change of shape worth a new deal: the aspect moved by over ~25% */
  const reshaped = (a: number, b: number) => Math.abs(Math.log(a / b)) > 0.22;
  /** the board as fractions of its room [x, y, w, h] */
  const boardOf = (l: Lay): [number, number, number, number] => [l.bx / l.W, l.by / l.H, (set.cols * l.cw) / l.W, (set.rows * l.ch) / l.H];
  /** a piece's box, its tabs too, with its body's centre at (x, y), at s CSS
   *  px per source px */
  const boxAt = (i: number, x: number, y: number, s: number): Rect => {
    const pc = set.pieces[i];
    const o = origin(i, s);
    return { l: x - o.x, t: y - o.y, r: x - o.x + pc.w * s, b: y - o.y + pc.h * s };
  };
  const meets = (a: Rect, b: Rect) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
  /** THE LOOSE PIECES INTO A ROOM LAID OUT ANEW (review, change 5) — after a
   *  resize, or a game brought back into a room unlike the one it was left
   *  in. They came back at their fractions of the room, re-dealt only when
   *  its aspect moved over 25%; but a room just over 5:4 lays the board in
   *  the middle where one just under lays it on top, so a game dealt at
   *  1280×1024 came back at 1366×1000 with five loose pieces on the board.
   *  Now:
   *   · a loose piece the visitor laid ON the board (its centre on it) stays
   *     on the same spot of the picture — her move, never the deal's;
   *   · a new KIND of layout, or a new shape (the aspect moved over 25%):
   *     the old places mean nothing here, and every other loose piece is
   *     dealt a new place round the board;
   *   · otherwise they keep their fractions of the room, and only a piece
   *     the new layout put over the board or a no-go box (the title) moves,
   *     to the freest place — one that lay over the old board (or old box)
   *     already lay there by the visitor's hand (no deal leaves one there:
   *     at least 0.17 of a cell clear) and stays. A whole re-deal here
   *     threw away her own arrangement at a 1440×900 → 1400×880 resize.
   *  Placed pieces are re-seated by the caller. `was`: the room they were
   *  in; `at`: a piece's place there, as fractions of it; `same`: the very
   *  same room and board, where every piece is already where she left it. */
  const refit = (l: Lay, was: Was, at: (p: P) => [number, number], same = false) => {
    const b = was.board;
    const bw = set.cols * l.cw;
    const bh = set.rows * l.ch;
    const off: { p: P; u: number; v: number }[] = [];
    for (const p of ps.current) {
      if (p.placed) continue;
      const [u, v] = at(p);
      if (b && u > b[0] && u < b[0] + b[2] && v > b[1] && v < b[1] + b[3]) {
        p.x = l.bx + ((u - b[0]) / b[2]) * bw;
        p.y = l.by + ((v - b[1]) / b[3]) * bh;
      } else {
        p.x = u * l.W;
        p.y = v * l.H;
        off.push({ p, u, v });
      }
    }
    if (same || !off.length) return;
    if ((was.ar !== undefined && reshaped(l.W / l.H, was.ar)) || (was.kind !== undefined && was.kind !== l.kind)) {
      redeal(l, off.map((o) => o.p));
      return;
    }
    // a packed room (too small for every piece apart) deals onto the board
    // itself: nothing there is out of its place
    if (l.kind === "packed") return;
    const now: Rect[] = [{ l: l.bx, t: l.by, r: l.bx + bw, b: l.by + bh }, ...noGo.current.rects];
    // the old room, where it is known (a save from before these were kept
    // has no room or board: then every piece in the way moves)
    const R = was.room;
    const old =
      b && R
        ? {
            W: R[0],
            H: R[1],
            s: (b[2] * R[0]) / (set.cols * set.cw),
            way: [{ l: b[0] * R[0], t: b[1] * R[1], r: (b[0] + b[2]) * R[0], b: (b[1] + b[3]) * R[1] }, ...(was.no ?? [])],
          }
        : null;
    const move = off
      .filter(({ p, u, v }) => {
        if (p.i === heldRef.current) return false;
        const box = boxAt(p.i, p.x, p.y, l.s);
        if (!now.some((r) => meets(box, r))) return false;
        if (!old) return true;
        const was0 = boxAt(p.i, u * old.W, v * old.H, old.s);
        return !old.way.some((r) => meets(was0, r));
      })
      .map((o) => o.p);
    if (move.length) moveFree(l, move);
  };

  // ---- scatter: every piece to a place of its own off the board ----------
  const scatter = useCallback(
    (fly: boolean) => {
      const l = lay.current;
      // nothing to deal before the game is (a cut picture still drawing)
      if (!l || !ps.current.length) return;
      // ONE DEAL AT A TIME, AND NOTHING LEFT IN A HAND (review, 2026-10-29):
      // «Scatter again» in the opening beat was dealt twice (its own, then
      // the beat's at 0.85s), and a deal under a held piece tweened it out of
      // the hand while the hand kept writing to it
      intro.current?.kill();
      intro.current = null;
      holding.current = false;
      if (drag.current) {
        try {
          host.current?.releasePointerCapture(drag.current.id);
        } catch {
          /* already released */
        }
      }
      drag.current = null;
      tap.current = null;
      early.current = null;
      kbd.current = null;
      const slots = spread(l, N, set.cols, set.rows);
      const sequence = shuffle([...Array(N).keys()]);
      setDone(false);
      setSel(null);
      setHeld(null);
      setTime("");
      clock.current = { at: 0, ms: 0 };
      sequence.forEach((i, k) => {
        const p = ps.current[i];
        take(p);
        p.placed = false;
        p.lift = 0;
        p.z = 10 + k;
        const el = els.current[i];
        if (el) el.style.zIndex = String(p.z);
        const [tx, ty] = settleIn(l, slots[k]);
        const tt = (Math.random() - 0.5) * 10;
        if (fly && !still.current) {
          gsap.to(p, {
            x: tx,
            y: ty,
            tilt: tt,
            duration: 0.9,
            delay: k * 0.028,
            ease: "power3.inOut",
            onUpdate: mark,
            onComplete: () => {
              gsap.to(p, { w: 1, duration: 1.4, ease: "sine.inOut", onUpdate: mark });
            },
          });
        } else {
          p.x = tx;
          p.y = ty;
          p.tilt = tt;
          p.w = still.current ? 0 : 1;
        }
      });
      top.current = 10 + N;
      setPlaced(Array(N).fill(false));
      setInstant(false);
      mark();
      // a new deal is a new game: kept as it will lie (the flights' ends)
      save();
    },
    // `set` and N are fixed for the life of the component
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [N, set],
  );

  // ---- the room's size: measured, and re-measured on every resize --------
  /** the no-go boxes in room px, and their signature for "nothing moved" */
  const noGo = useRef<{ rects: Rect[]; sig: string }>({ rects: [], sig: "" });
  useLayoutEffect(() => {
    const el = host.current;
    if (!el) return;
    const readAvoid = () => {
      const list = (avoidRef.current?.() ?? []).filter((e): e is Element => !!e);
      if (!list.length) return { rects: [] as Rect[], sig: "" };
      const h = el.getBoundingClientRect();
      const rects = list
        .map((e) => {
          const r = e.getBoundingClientRect();
          return { l: r.left - h.left - 16, t: r.top - h.top - 16, r: r.right - h.left + 16, b: r.bottom - h.top + 16 };
        })
        .filter((r) => r.r > r.l && r.b > r.t);
      return { rects, sig: rects.map((r) => [r.l, r.t, r.r, r.b].map(Math.round).join(",")).join("|") };
    };
    const run = () => {
      const W = el.clientWidth;
      const H = el.clientHeight;
      if (W < 40 || H < 40) return;
      const prev = lay.current;
      const no = readAvoid();
      if (prev && Math.abs(prev.W - W) < 0.5 && Math.abs(prev.H - H) < 0.5 && no.sig === noGo.current.sig) return;
      // the old boxes, for the pieces that already lay over one (see refit)
      const was = noGo.current.rects;
      noGo.current = no;
      // a flight, a snap or a keyboard step still running writes targets of
      // the OLD board: finish them there, then the rescale below carries
      // their end points over (review: a resize mid-flight left 4 pieces off
      // screen, one mid-snap left a placed piece 0.6 cell off its cell)
      if (prev) gsap.getTweensOf(ps.current).forEach((t) => t.progress(1));
      // the home section's game (the room with no-go boxes) centres its
      // board on the PAGE, not on its room, which stops short of the sun's
      // lane (change 6.pdf p2) — Cloud.tsx lays its still the same way
      const mid = no.rects.length ? document.documentElement.clientWidth / 2 - el.getBoundingClientRect().left : W / 2;
      const next = layout(W, H, set, no.rects, mid);
      // A SMALL ROOM GETS FEWER, BIGGER PIECES (review, 2026-10-30): on a
      // 360×640 phone the 4×5 cut came out 38×43 px — under the 44 px a
      // fingertip needs, where his No. 05 stays at 46. Before the game
      // starts, a cut picture whose cells would be under 44 px is cut again
      // into about twelve (3×4: 49×52 there). The layout runs again for it,
      // with this effect, as the set changes.
      if (!prev && !inited.current && cut && !given && Math.min(next.cw, next.ch) < 44) {
        const few = cutPuzzle(art, "few");
        if (few.pieces.length < N) {
          setSet(few);
          setOrder(shuffle([...Array(few.pieces.length).keys()]));
          setPlaced(Array(few.pieces.length).fill(false));
          return;
        }
      }
      lay.current = next;
      // a placed piece re-seats on the new board; a loose one keeps its place
      // as a fraction of the room, or of the board when it lies on it —
      // unless that no longer fits the new layout (see refit)
      for (const p of ps.current) {
        if (!p.placed) continue;
        const h = home(next, p.i);
        p.x = h.x;
        p.y = h.y;
      }
      if (prev && ps.current.length)
        refit(next, { kind: prev.kind, ar: prev.W / prev.H, board: boardOf(prev), room: [prev.W, prev.H], no: was }, (p) => [p.x / prev.W, p.y / prev.H]);
      setL(next);
      mark();
    };
    run();
    const ro = new ResizeObserver(run);
    ro.observe(el);
    // the title can change size without the room changing (its font
    // arriving, a window crossing a clamp): its box is watched too
    for (const a of avoidRef.current?.() ?? []) if (a) ro.observe(a);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [set]);

  // reduced motion, read live: a change mid-game stops (or restarts) the drift
  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    still.current = m.matches;
    const on = () => {
      still.current = m.matches;
      for (const p of ps.current) {
        if (m.matches) take(p);
        else if (!p.placed && heldRef.current !== p.i && selRef.current !== p.i) p.w = 1;
      }
      mark();
    };
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);

  /** the picture-first beat, then the deal */
  const beat = () => {
    holding.current = false;
    if (still.current) scatter(false);
    else intro.current = gsap.delayedCall(0.85, () => scatter(true));
  };
  const beatRef = useRef(beat);
  beatRef.current = beat;

  // ---- the game kept: in `memory` for this page, in sessionStorage too ---
  /** the last visit's game, if it fits this set */
  const readSaved = (): PuzzleSaved | undefined => {
    const ok = (s: unknown): s is PuzzleSaved => {
      const g = s as PuzzleSaved | null;
      return (
        !!g &&
        Array.isArray(g.pieces) &&
        g.pieces.length === N &&
        Array.isArray(g.z) &&
        g.z.length === N &&
        g.z.every((z) => Number.isFinite(z)) &&
        Number.isFinite(g.ms) &&
        typeof g.done === "boolean" &&
        g.pieces.every(
          (q) => typeof q.placed === "boolean" && Number.isFinite(q.u) && Number.isFinite(q.v) && Number.isFinite(q.tilt) && Math.abs(q.u - 0.5) < 1 && Math.abs(q.v - 0.5) < 1,
        )
      );
    };
    /** the room it was left in, read only where it is well formed (a save
     *  from before these were kept has none: every check below then runs) */
    const clean = (g: PuzzleSaved): PuzzleSaved => {
      const nums = (a: unknown, n: number): a is number[] => Array.isArray(a) && a.length === n && a.every((x) => Number.isFinite(x) && x > -1 && x < 1e5);
      const kinds: Kind[] = ["centre", "side", "top", "packed"];
      return {
        pieces: g.pieces,
        z: g.z,
        ms: g.ms,
        done: g.done,
        ar: typeof g.ar === "number" && Number.isFinite(g.ar) && g.ar > 0 ? g.ar : undefined,
        kind: kinds.includes(g.kind as Kind) ? g.kind : undefined,
        board: nums(g.board, 4) && g.board[2] > 0 && g.board[3] > 0 ? g.board : undefined,
        room: nums(g.room, 2) && g.room[0] > 0 && g.room[1] > 0 ? g.room : undefined,
      };
    };
    if (persist) {
      try {
        const raw = sessionStorage.getItem(persist);
        if (raw) {
          const s: unknown = JSON.parse(raw);
          if (ok(s)) return clean(s);
        }
      } catch {
        /* no storage, or not ours: the page's memory below */
      }
    }
    const m = memory.current[set.art];
    return ok(m) ? clean(m) : undefined;
  };
  /** where a piece will lie once its running tween ends — a save made mid-
   *  flight keeps the piece where it was going, without ending the flight */
  const ends = (p: P) => {
    let x = p.x;
    let y = p.y;
    let tilt = p.tilt;
    for (const t of gsap.getTweensOf(p)) {
      const v = t.vars as { x?: unknown; y?: unknown; tilt?: unknown };
      if (typeof v.x === "number") x = v.x;
      if (typeof v.y === "number") y = v.y;
      if (typeof v.tilt === "number") tilt = v.tilt;
    }
    return { x, y, tilt };
  };
  /** keep the game (never one that has not been dealt yet) */
  const save = () => {
    const l = lay.current;
    if (!l || !ps.current.length || introPending()) return;
    const kept: PuzzleSaved = {
      pieces: ps.current.map((p) => {
        const e = ends(p);
        return { u: e.x / l.W, v: e.y / l.H, tilt: e.tilt, placed: p.placed };
      }),
      z: ps.current.map((p) => p.z),
      ms: clockMs(),
      done: doneRef.current,
      ar: l.W / l.H,
      kind: l.kind,
      board: boardOf(l),
      room: [l.W, l.H],
    };
    memory.current[set.art] = kept;
    if (!persist) return;
    try {
      sessionStorage.setItem(persist, JSON.stringify(kept));
    } catch {
      /* storage full or refused: the page's memory still has it */
    }
  };

  // ---- the first layout: restore the last visit, or deal a new game ------
  // A CUT PICTURE WAITS FOR ITS PAINT (review, 2026-10-30): dealt on the
  // layout alone, the 0.85 s "picture first" beat ran while its pieces were
  // still being drawn — on a picture not yet in the cache it was over before
  // they showed, and an invisible piece could be picked up. Now nothing is
  // dealt (and nothing can be taken) until the pieces have their paint — his
  // eighteen files too, since change 5's review (see onImg): in place, the
  // picture is shown whole only once all of it is there, and the beat waits
  // for that AND for the room to be half on screen.
  useEffect(() => {
    if (!L || !drawn || inited.current) return;
    inited.current = true;
    ps.current = set.pieces.map((_, i) => makeP(i));
    const saved = readSaved();
    if (saved) {
      saved.pieces.forEach((s, i) => {
        const p = ps.current[i];
        p.placed = s.placed;
        p.z = saved.z[i] ?? p.z;
        top.current = Math.max(top.current, p.z);
        if (s.placed) {
          const h = home(L, i);
          p.x = h.x;
          p.y = h.y;
        } else {
          p.tilt = s.tilt;
          p.w = still.current ? 0 : 1;
        }
        const el = els.current[i];
        if (el) el.style.zIndex = String(p.z);
      });
      // left in a room unlike this one (the window form on a phone that has
      // since turned, the desktop room after the sheet, a window resized
      // between visits — or across the 5:4 line where the board moves from
      // the top to the middle): the loose pieces are fitted to this layout —
      // dealt anew for a new kind or shape, and any the new layout would put
      // on the board or the title moved off it (see refit). The very same
      // room brings the game back as it was left: the same size and the
      // same board, to the pixel (a title grown since, its font in, can move
      // the board in a room of the same size).
      const sr = saved.room;
      const sb = saved.board;
      const px = (f: number, k: number) => f * (k % 2 ? L.H : L.W);
      const same =
        !!sr &&
        !!sb &&
        saved.kind === L.kind &&
        Math.abs(sr[0] - L.W) < 1 &&
        Math.abs(sr[1] - L.H) < 1 &&
        boardOf(L).every((f, k) => Math.abs(px(f, k) - px(sb[k], k)) < 1);
      refit(L, saved, (p) => [saved.pieces[p.i].u, saved.pieces[p.i].v], same);
      clock.current = { at: 0, ms: saved.ms };
      setPlaced(saved.pieces.map((s) => s.placed));
      setDone(saved.done);
      if (saved.done) {
        setTime(fmt(saved.ms));
        setInstant(true);
      }
    } else {
      // THE PICTURE FIRST: all eighteen lie in their places for a beat, so
      // the visitor sees what they are about to make, then the pieces fly
      // out to their places round the board
      ps.current.forEach((p) => {
        const h = home(L, p.i);
        p.x = h.x;
        p.y = h.y;
        const el = els.current[p.i];
        if (el) el.style.zIndex = String(p.z);
      });
      // in place, the picture waits WHOLE until the room is half on screen
      // (the observer below starts the beat then)
      if (dealWhen === "visible" && !seenHalf.current) holding.current = true;
      else beat();
    }
    // THE CHECK HARNESS'S WINDOW (imgss/puzzle-2026-10-29/check): the moving
    // state, read from outside on the dev server. The build replaces
    // NODE_ENV, so production carries none of it.
    if (process.env.NODE_ENV !== "production") (window as unknown as { __pz: unknown }).__pz = { ps, lay, still, set };
    mark();
    // shown after the first frame has put every piece where it belongs
    requestAnimationFrame(() => {
      setReady(true);
      if (!autoFocus) return;
      // focus lands inside — on the first loose piece, in the scatter's
      // order — so a keyboard starts where the game is (or on the way out,
      // when that is the button the visitor just came through)
      const first = order.find((i) => !ps.current[i]?.placed);
      const target =
        autoFocus === "exit"
          ? bar.current?.querySelector<HTMLButtonElement>(".ap-pz__exit")
          : first !== undefined
            ? els.current[first]
            : bar.current?.querySelector("button");
      target?.focus(scriptFocus());
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [L, drawn]);

  // ---- the frame loop ------------------------------------------------------
  useEffect(() => {
    if (!L) return;
    const tick = () => {
      const l = lay.current;
      if (!l || !visible.current) return;
      const moving = !still.current;
      if (!moving && !dirty.current) return;
      dirty.current = false;
      const t = gsap.ticker.time;
      const a = amp();
      for (const p of ps.current) {
        const el = els.current[p.i];
        if (!el) continue;
        const w = moving ? p.w : 0;
        const dx = w ? Math.sin(t * p.fx + p.ph) * p.ax * a * w : 0;
        const dy = w ? Math.cos(t * p.fy + p.ph * 1.7) * p.ay * a * w : 0;
        const dr = w ? Math.sin(t * p.fr + p.ph) * p.ar * w : 0;
        const o = origin(p.i, l.s);
        p.rx = p.x + dx;
        p.ry = p.y + dy;
        p.rr = p.tilt + dr;
        p.rs = 1 + 0.05 * p.lift;
        el.style.transform = `translate3d(${(p.rx - o.x).toFixed(2)}px, ${(p.ry - o.y).toFixed(2)}px, 0) rotate(${p.rr.toFixed(3)}deg) scale(${p.rs.toFixed(4)})`;
      }
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [L, mode]);

  // the loop rests while the room is off screen (the cloud scrolls away) —
  // and in place, the pieces give the swipe back to the page once it has
  // (see `engaged`), and the picture breaks up the first time the room is
  // half on screen (dealWhen "visible")
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        visible.current = e.isIntersecting;
        if (e.isIntersecting) mark();
        else engage(false);
        if (!seenHalf.current && e.intersectionRatio >= 0.5) {
          seenHalf.current = true;
          // dealt and still waiting: the beat starts now
          if (holding.current && inited.current) beatRef.current();
        }
      },
      { threshold: [0, 0.5] },
    );
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // on the way out: kill every tween, and hand the game to `memory`
  useEffect(
    () => () => {
      // LEFT IN THE OPENING BEAT, the game was never dealt: keep nothing, so
      // the next visit deals fresh (review: it came back as a jumbled picture
      // that never scattered). Otherwise every running tween is finished
      // first, so a piece is kept where it was going, not where it was.
      const pending = introPending();
      intro.current?.kill();
      if (!pending) gsap.getTweensOf(ps.current).forEach((t) => t.progress(1));
      gsap.killTweensOf(ps.current);
      if (pending) return;
      save();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  // A RELOAD UNMOUNTS NOTHING: the page is simply gone. The game is kept on
  // the way out of the page too (and when the tab is hidden, the last moment
  // a phone browser promises to run anything).
  useEffect(() => {
    if (!persist) return;
    const keep = () => save();
    const hide = () => {
      if (document.visibilityState === "hidden") save();
    };
    window.addEventListener("pagehide", keep);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("pagehide", keep);
      document.removeEventListener("visibilitychange", hide);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [persist]);

  // ---- the alpha masks, one per piece, built as its image arrives --------
  // HIS PIECES ARE WAITED FOR TOO (review, change 5): they were `drawn` from
  // the start, so on a slow link the «picture first» beat and the deal ran on
  // files still downloading — an empty board, the bar already asking for a
  // drag, pieces popping in one by one already scattered, and a press on a
  // blank spot took a piece whose paint was not there (no mask yet, so its
  // whole box counted). Now a piece is in when its file has loaded and its
  // mask is read, and the game is dealt (and anything can be taken) only
  // when all of them are — trap 3 of the cut pictures, for his files.
  const onImg = (i: number, img: HTMLImageElement | HTMLCanvasElement) => {
    const nw = img instanceof HTMLCanvasElement ? img.width : img.naturalWidth;
    const nh = img instanceof HTMLCanvasElement ? img.height : img.naturalHeight;
    if (got.current[i] || !nw) return;
    const w = Math.max(8, Math.round(nw / 4));
    const h = Math.max(8, Math.round(nh / 4));
    const a = new Uint8Array(w * h);
    try {
      const cv = document.createElement("canvas");
      cv.width = w;
      cv.height = h;
      const g = cv.getContext("2d", { willReadFrequently: true });
      if (!g) throw new Error("no 2d context");
      g.drawImage(img, 0, 0, w, h);
      const d = g.getImageData(0, 0, w, h).data;
      for (let k = 0; k < w * h; k++) a[k] = d[k * 4 + 3];
    } catch {
      // the paint is in but its alpha cannot be read: the box is the piece
      a.fill(255);
    }
    masks.current[i] = { w, h, a };
    got.current[i] = true;
    if (!cut && set.pieces.every((_, k) => got.current[k])) setDrawn(true);
  };
  /** a file of his that would not load is asked for once more, 1.2 s later
   *  (a new element, the same address), then the room says so — the cut
   *  picture's way: never a board waiting for ever on a piece */
  const badEl = useRef<(HTMLImageElement | null)[]>([]);
  const onBad = (i: number, el: HTMLImageElement) => {
    // once per element: the ref below also sees a file that broke before
    // its listener was there, and it runs on every render
    if (got.current[i] || failedRef.current || badEl.current[i] === el) return;
    badEl.current[i] = el;
    if (redoAt.current[i]) {
      fail();
      return;
    }
    redoAt.current[i] = window.setTimeout(
      () =>
        setRedo((r) => {
          const n = [...r];
          n[i] = 1;
          return n;
        }),
      1200,
    );
  };
  useEffect(() => () => redoAt.current.forEach((t) => window.clearTimeout(t)), []);

  // A CUT PICTURE'S HIT MASKS come from the outlines alone, filled on one
  // small canvas the CPU keeps (review, 2026-10-30): read back from the
  // drawn pieces they were one 85–240 ms task at «Play», nearly all of it
  // the GPU read-back; filled from piecePath they take a few ms, and they
  // agree with the read-back to 0.6% of a piece's pixels.
  const outlineMasks = () => {
    if (masked.current === set) return;
    const cv = document.createElement("canvas");
    const g = cv.getContext("2d", { willReadFrequently: true });
    if (!g) return;
    masks.current = [];
    set.pieces.forEach((pc, i) => {
      const w = Math.max(8, Math.round(pc.w / 4));
      const h = Math.max(8, Math.round(pc.h / 4));
      cv.width = w; // a new size clears it and resets its transform
      cv.height = h;
      g.setTransform(w / pc.w, 0, 0, h / pc.h, 0, 0);
      g.fill(piecePath(set, i));
      const d = g.getImageData(0, 0, w, h).data;
      const a = new Uint8Array(w * h);
      for (let k = 0; k < w * h; k++) a[k] = d[k * 4 + 3];
      masks.current[i] = { w, h, a };
    });
    masked.current = set;
  };

  // A CUT PICTURE'S PIECES are canvases: when the picture has decoded, each
  // piece is the picture clipped to its own outline (his knob on every
  // joint), at the picture's own pixels. The game is dealt only once they
  // are drawn (the first-layout effect waits for `drawn`). A picture that
  // will not load is asked for once more, then the room says so and offers
  // the way back (review: it used to sit as an empty board of invisible,
  // live pieces).
  useEffect(() => {
    if (!cut || !L || drawn || failed) return;
    let gone = false;
    let retry = 0;
    outlineMasks();
    const draw = (img: HTMLImageElement) => {
      // the picture's own size may differ from the numbers we were given
      const kx = img.naturalWidth / set.w;
      const ky = img.naturalHeight / set.h;
      set.pieces.forEach((pc, i) => {
        const cv = cvs.current[i];
        const g = cv?.getContext("2d");
        if (!cv || !g) return;
        g.clearRect(0, 0, cv.width, cv.height);
        g.save();
        g.scale(cv.width / pc.w, cv.height / pc.h);
        g.clip(piecePath(set, i));
        g.drawImage(img, pc.x * kx, pc.y * ky, pc.w * kx, pc.h * ky, 0, 0, pc.w, pc.h);
        g.restore();
      });
      setDrawn(true);
    };
    const load = (n: number) => {
      const img = new Image();
      img.decoding = "async";
      img.src = set.full.src;
      const bad = () => {
        if (gone) return;
        if (n === 0) retry = window.setTimeout(() => load(1), 1200);
        else fail();
      };
      const ok = () => {
        if (gone) return;
        if (img.naturalWidth) draw(img);
        else bad();
      };
      img.decode().then(ok, () => {
        if (gone) return;
        if (img.complete) ok();
        else {
          img.addEventListener("load", ok, { once: true });
          img.addEventListener("error", bad, { once: true });
        }
      });
    };
    load(0);
    return () => {
      gone = true;
      window.clearTimeout(retry);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cut, L, drawn, failed]);

  // when the picture has failed, focus goes to the way back (it was on the
  // «Play» button, which is gone while the puzzle is out)
  useEffect(() => {
    if (!failed || !autoFocus) return;
    const way =
      mode === "sheet"
        ? sheet.current?.querySelector<HTMLButtonElement>(".ap-pz-sheet__x")
        : bar.current?.querySelector<HTMLButtonElement>("button");
    way?.focus(scriptFocus());
  }, [failed, mode]);

  /** the loose piece whose PAINT is under (x, y), topmost first; -1 if none */
  const hit = (x: number, y: number) => {
    const l = lay.current;
    if (!l) return -1;
    let best = -1;
    let bz = -Infinity;
    for (const p of ps.current) {
      if (p.placed || p.z <= bz) continue;
      const pc = set.pieces[p.i];
      const o = origin(p.i, l.s);
      const a = (-p.rr * Math.PI) / 180;
      const vx = (x - p.rx) / p.rs;
      const vy = (y - p.ry) / p.rs;
      const lx = o.x + vx * Math.cos(a) - vy * Math.sin(a);
      const ly = o.y + vx * Math.sin(a) + vy * Math.cos(a);
      const W = pc.w * l.s;
      const H = pc.h * l.s;
      if (lx < 0 || ly < 0 || lx >= W || ly >= H) continue;
      // no mask, no paint yet: nothing there to take (it used to count the
      // whole box — review, change 5: a press on a blank spot took a piece)
      const m = masks.current[p.i];
      if (!m || m.a[Math.floor((ly / H) * m.h) * m.w + Math.floor((lx / W) * m.w)] < 96) continue;
      best = p.i;
      bz = p.z;
    }
    return best;
  };

  // ---- putting a piece in ------------------------------------------------
  const complete = () => {
    stopClock();
    const t = fmt(clock.current.ms);
    setTime(t);
    setDone(true);
    setSay(fill(copy.complete, { total: N, time: t }));
  };
  const place = (i: number) => {
    const l = lay.current;
    if (!l) return;
    const p = ps.current[i];
    take(p);
    p.placed = true;
    p.z = 2;
    const el = els.current[i];
    if (el) el.style.zIndex = "2";
    const h = home(l, i);
    gsap.to(p, { x: h.x, y: h.y, tilt: 0, lift: 0, duration: dur(0.22), ease: "power3.out", onUpdate: mark });
    // its button is about to be disabled: focus moves on before it is, or
    // it falls to <body> (review: a mouse placement of the focused piece)
    if (document.activeElement === el) focusNext(i);
    setPlaced((prev) => {
      const next = [...prev];
      next[i] = true;
      return next;
    });
    const n = ps.current.filter((q) => q.placed).length;
    if (n === N) complete();
    else setSay(fill(copy.placed, { n, total: N }));
    engage(true);
    save();
  };
  // A PIECE LET GO ON THE TITLE OR IN THE SUN'S LANE DOES NOT STAY THERE
  // (review, change 5: one dropped on the title lay over «JOURNEY THROUGH» —
  // and came back there after a reload — and one let go past the room's
  // right edge lay 33–47 px into the sun's lane). The deal keeps both clear;
  // now a drop does too. The hand is never fought: while a piece is held it
  // goes wherever the hand takes it (the clamp is the old one), and only
  // once it is let go does it slide, smoothly, to the nearest place where
  // its body, its tabs and its drift stay off every no-go box (`avoid`: the
  // title + 16 px) and, in place, inside the room's right edge (0.84 of the
  // width — the sun's lane is the rest). A spot on the board is a place like
  // any other for a piece the visitor put there; one the slide chooses keeps
  // off the board when it can.
  /** the nearest place to (x, y) a loose piece may rest, room px */
  const clearSpot = (l: Lay, x: number, y: number): [number, number] => {
    const no = noGo.current.rects;
    const lane = placement === "section";
    if (!no.length && !lane) return [x, y];
    const board: Rect = { l: l.bx, t: l.by, r: l.bx + set.cols * l.cw, b: l.by + set.rows * l.ch };
    // laid on the board, it is where pieces go: never moved (its own cell
    // can lie closer to the title or the room's edge than a loose piece's
    // reach — a board on top of a squarish room starts right under the title)
    if (x >= board.l && x <= board.r && y >= board.t && y <= board.b) return [x, y];
    // as the deal counts it (gen): body 0.5c + tab 0.3c + the drift's reach
    const m = (0.8 + REACH) * l.c;
    const lo = { x: 0.4 * l.c, y: 0.4 * l.c };
    const hi = { x: Math.max(lo.x, lane ? l.W - m : l.W - 0.4 * l.c), y: l.H - 0.4 * l.c };
    const meetsAny = (px: number, py: number, rs: Rect[]) => rs.some((r) => px + m > r.l && px - m < r.r && py + m > r.t && py - m < r.b);
    const x0 = clamp(x, lo.x, hi.x);
    const y0 = clamp(y, lo.y, hi.y);
    if (!meetsAny(x0, y0, no)) return [x0, y0];
    // a spot the slide chooses keeps the whole piece in the room, as a
    // dealt one does (the hand's own clamp lets half of it hang out)
    const ix = [Math.min(m, l.W / 2), Math.max(Math.min(hi.x, l.W - m), l.W / 2)];
    const iy = [Math.min(m, l.H / 2), Math.max(l.H - m, l.H / 2)];
    /** the nearest spot clear of `rs`: each box's edges (one piece's reach
     *  out) crossed with the drop point and each other, kept in the room */
    const nearest = (rs: Rect[]) => {
      const xs = [x0, ...ix, ...rs.flatMap((r) => [r.l - m, r.r + m])];
      const ys = [y0, ...iy, ...rs.flatMap((r) => [r.t - m, r.b + m])];
      let best: [number, number] | null = null;
      let d = Infinity;
      for (const cx of xs)
        for (const cy of ys) {
          const px = clamp(cx, ix[0], ix[1]);
          const py = clamp(cy, iy[0], iy[1]);
          if (meetsAny(px, py, rs)) continue;
          const dd = Math.hypot(px - x, py - y);
          if (dd < d) {
            d = dd;
            best = [px, py];
          }
        }
      return best;
    };
    return nearest([...no, board]) ?? nearest(no) ?? [x0, y0];
  };
  /** set down: into its place if it is close enough, else where it lies —
   *  or, let go over the title or in the sun's lane, the nearest place
   *  clear of them (see clearSpot) */
  const drop = (i: number) => {
    const l = lay.current;
    if (!l) return;
    const p = ps.current[i];
    const h = home(l, i);
    if (Math.abs(p.x - h.x) < SNAP * l.cw && Math.abs(p.y - h.y) < SNAP * l.ch) place(i);
    else {
      const [x, y] = clearSpot(l, p.x, p.y);
      if (Math.abs(x - p.x) > 0.5 || Math.abs(y - p.y) > 0.5) gsap.to(p, { x, y, duration: dur(0.38), ease: "power2.out", onUpdate: mark });
      settle(i);
      // kept where it is going (save reads the slide's end)
      save();
    }
  };

  // ---- the hand ------------------------------------------------------------
  /** `soft`: a finger on a piece before the room is engaged — nothing is
   *  lifted until it moves sideways (an up-or-down swipe is the page's: the
   *  browser scrolls and cancels it), and a tap picks it up */
  const drag = useRef<{ id: number; i: number; ox: number; oy: number; sx: number; sy: number; moved: boolean; soft: boolean } | null>(null);
  /** a press on the empty room: a tap there sets the picked piece down */
  const tap = useRef<{ id: number; x: number; y: number } | null>(null);
  /** in place, a FINGER on the whole picture before the deal: the page's
   *  gesture until it ends as a tap (see onPointerDown) */
  const early = useRef<{ id: number; x: number; y: number } | null>(null);
  const kbd = useRef<{ i: number; from: { x: number; y: number; tilt: number }; r: number; c: number } | null>(null);
  const local = (e: { clientX: number; clientY: number }) => {
    const r = host.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  /** the keyboard's hold ends first, whatever takes over */
  const dropKbd = (check: boolean, quiet = false) => {
    const k = kbd.current;
    if (!k) return;
    kbd.current = null;
    setHeld(null);
    const pc = set.pieces[k.i];
    if (check && k.r === pc.r && k.c === pc.c) place(k.i);
    else {
      settle(k.i);
      if (check && !quiet) setSay(copy.miss);
    }
  };

  const onPointerDown = (e: React.PointerEvent) => {
    // nothing to take before the game is dealt (a cut picture still drawing)
    if (!lay.current || drag.current || !ps.current.length) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if ((e.target as HTMLElement).closest(".ap-pz__bar")) return;
    // IN THE OPENING BEAT every piece lies in its place, and the deal is a
    // moment away: a press there deals now rather than lifting a piece the
    // deal would pull out of the hand (review, 2026-10-29)
    if (introPending()) {
      // …BUT IN PLACE, A FINGER MAY ONLY BE SCROLLING PAST (review, change
      // 5): a swipe through the section while the picture still lay whole
      // dealt it at once — under 50% on screen, with no beat, even while
      // the page carried it away. A touch takes nothing here (no capture:
      // the browser keeps the gesture and cancels it if it scrolls); if it
      // ends as a TAP — up, never cancelled, barely moved — that is the
      // visitor asking to play, and the deal comes then. A mouse or pen
      // press, and Enter or Space, deal at once as before.
      if (placement === "section" && e.pointerType === "touch") {
        const pt = local(e);
        early.current = { id: e.pointerId, x: pt.x, y: pt.y };
        return;
      }
      e.preventDefault();
      scatter(true);
      return;
    }
    // a keyboard hold ends when a hand takes over — and a piece it left on
    // its own cell goes in (review: it lay exactly on its home, not placed).
    // Before the hit test, so a piece that just went in cannot be taken.
    if (kbd.current) dropKbd(true, true);
    const pt = local(e);
    const i = hit(pt.x, pt.y);
    if (i < 0) {
      // a press on the empty room keeps focus where it is: it used to fall
      // to <body> here, so the tap that set a picked piece into its place
      // lost focus before the piece went in (review re-run, 2026-10-29)
      e.preventDefault();
      tap.current = { id: e.pointerId, x: pt.x, y: pt.y };
      return;
    }
    e.preventDefault();
    // THE CAPTURE STAYS HERE, IN THE PRESS (pointer-capture trap, 2026-10-13):
    // a finger is implicitly captured by the piece it lands on; taken over
    // by the room before that capture is active, no lostpointercapture ever
    // bubbles up from the piece to end the drag one step in
    try {
      host.current?.setPointerCapture(e.pointerId);
    } catch {
      /* a pointer already gone — the press still counts */
    }
    if (selRef.current !== null && selRef.current !== i) {
      settle(selRef.current);
      setSel(null);
    }
    const p = ps.current[i];
    if (placement === "section" && e.pointerType === "touch" && !engagedRef.current) {
      drag.current = { id: e.pointerId, i, ox: 0, oy: 0, sx: pt.x, sy: pt.y, moved: false, soft: true };
      return;
    }
    lift(i);
    drag.current = { id: e.pointerId, i, ox: pt.x - p.x, oy: pt.y - p.y, sx: pt.x, sy: pt.y, moved: false, soft: false };
  };
  /** in the hand: the drift folded in, on top, up off the table */
  const lift = (i: number) => {
    const p = ps.current[i];
    take(p);
    raise(i);
    gsap.to(p, { lift: 1, tilt: 0, duration: dur(0.12), ease: "power2.out", onUpdate: mark });
    setHeld(i);
    startClock();
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    const l = lay.current;
    if (!d || !l || e.pointerId !== d.id) return;
    const pt = local(e);
    if (!d.moved) {
      // a soft press lifts only for a clearly SIDEWAYS move: an up-or-down
      // one is the page's (the browser scrolls and cancels it, a few px
      // later than this would have lifted — measured: a 19px flicker)
      if (d.soft) {
        const dx = Math.abs(pt.x - d.sx);
        if (dx < 10 || dx < Math.abs(pt.y - d.sy)) return;
      } else if (Math.hypot(pt.x - d.sx, pt.y - d.sy) < 4) return;
      d.moved = true;
      if (d.soft) {
        // the browser kept it: a sideways drag, so it is the piece's after all
        lift(d.i);
        const p = ps.current[d.i];
        d.ox = d.sx - p.x;
        d.oy = d.sy - p.y;
        d.soft = false;
      }
    }
    const p = ps.current[d.i];
    // never so far out that it lies under the window's head or bar (their
    // presses would land on the piece) — half its body stays in the room
    p.x = clamp(pt.x - d.ox, 0.4 * l.c, l.W - 0.4 * l.c);
    p.y = clamp(pt.y - d.oy, 0.4 * l.c, l.H - 0.4 * l.c);
    mark();
  };

  const moveSelTo = (pt: { x: number; y: number }) => {
    const i = selRef.current;
    const l = lay.current;
    if (i === null || !l) return;
    setSel(null);
    const p = ps.current[i];
    take(p);
    // tapped onto the title or into the sun's lane: it flies straight to the
    // nearest place clear of them (see clearSpot), not there and then away
    const [x, y] = clearSpot(l, clamp(pt.x, 0.4 * l.c, l.W - 0.4 * l.c), clamp(pt.y, 0.4 * l.c, l.H - 0.4 * l.c));
    gsap.to(p, {
      x,
      y,
      tilt: 0,
      duration: dur(0.3),
      ease: "power3.out",
      onUpdate: mark,
      onComplete: () => drop(i),
    });
  };

  const onPointerEnd = (e: React.PointerEvent) => {
    const w = early.current;
    if (w && w.id === e.pointerId) {
      early.current = null;
      // cancelled (the page scrolled) or a swipe: the page's, nothing dealt;
      // a tap still in the beat deals now (the beat may have dealt already)
      if (e.type === "pointerup" && introPending()) {
        const pt = local(e);
        if (Math.hypot(pt.x - w.x, pt.y - w.y) <= 10) scatter(true);
      }
      return;
    }
    const t = tap.current;
    if (t && t.id === e.pointerId) {
      tap.current = null;
      if (e.type === "pointerup" && selRef.current !== null) {
        const pt = local(e);
        if (Math.hypot(pt.x - t.x, pt.y - t.y) < 8) moveSelTo(pt);
      }
      return;
    }
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    drag.current = null;
    try {
      if (host.current?.hasPointerCapture(e.pointerId)) host.current.releasePointerCapture(e.pointerId);
    } catch {
      /* already released */
    }
    // a soft press the page took for a scroll: nothing was lifted, nothing
    // is put down — nor when it travelled up or down without the page
    // taking it (at the page's end): a swipe is not a tap
    if (d.soft) {
      if (e.type !== "pointerup") return;
      const pt = local(e);
      if (Math.hypot(pt.x - d.sx, pt.y - d.sy) > 10) return;
    }
    setHeld(null);
    if (!d.moved && e.type === "pointerup") {
      // A TAP ON A PIECE picks it up (and a second tap on it puts it back
      // down) — the single-pointer way, for a hand that cannot drag
      if (selRef.current === d.i) {
        setSel(null);
        settle(d.i);
      } else {
        // a soft tap: up off the table now, as a press would have done
        if (d.soft) {
          lift(d.i);
          setHeld(null);
        }
        setSel(d.i);
        engage(true);
      }
      return;
    }
    if (selRef.current === d.i) setSel(null);
    if (e.type === "pointerup") engage(true);
    drop(d.i);
  };

  // ---- the keyboard --------------------------------------------------------
  const toCell = () => {
    const k = kbd.current;
    const l = lay.current;
    if (!k || !l) return;
    const p = ps.current[k.i];
    gsap.to(p, { x: l.bx + (k.c + 0.5) * l.cw, y: l.by + (k.r + 0.5) * l.ch, tilt: 0, duration: dur(0.16), ease: "power2.out", onUpdate: mark });
  };
  const focusNext = (from: number) => {
    const at = order.indexOf(from);
    for (let s = 1; s <= N; s++) {
      const i = order[(at + s) % N];
      if (!ps.current[i].placed) {
        if (roving) setRove(i);
        els.current[i]?.focus(scriptFocus());
        return;
      }
    }
    bar.current?.querySelector<HTMLButtonElement>("button")?.focus(scriptFocus());
  };
  /** THE ARROWS WALK THE TABLE (roving): from a loose piece to the nearest
   *  loose piece that way — along the arrow, with a sideways offset counted
   *  double, so → goes to the piece most nearly to the right. Nothing that
   *  way: focus stays. */
  const walk = (from: number, key: string) => {
    const dir: Record<string, [number, number]> = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] };
    const v = dir[key];
    const a = ps.current[from];
    if (!v || !a) return;
    let best = -1;
    let score = Infinity;
    for (const p of ps.current) {
      if (p.i === from || p.placed) continue;
      const dx = p.rx - a.rx;
      const dy = p.ry - a.ry;
      const along = dx * v[0] + dy * v[1];
      if (along <= 1) continue;
      const s = along + 2 * Math.abs(dx * v[1] - dy * v[0]);
      if (s < score) {
        score = s;
        best = p.i;
      }
    }
    if (best < 0) return;
    setRove(best);
    els.current[best]?.focus(scriptFocus());
  };
  const onKey = (i: number) => (e: React.KeyboardEvent) => {
    const l = lay.current;
    // not dealt yet (a cut picture still drawing): no piece to move
    if (!l || !ps.current[i] || ps.current[i].placed) return;
    const k = kbd.current;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      e.stopPropagation();
      // a held key repeats: one pick-up per press, not nine set-downs and
      // pick-ups a second (review)
      if (e.repeat) return;
      // in the opening beat the piece lies in its place — picking it up
      // would read out its answer; the deal comes now instead
      if (introPending()) {
        scatter(true);
        return;
      }
      if (k && k.i === i) {
        // place() moves focus on when this one goes in
        dropKbd(true);
        return;
      }
      if (k) dropKbd(false);
      if (selRef.current !== null) {
        settle(selRef.current);
        setSel(null);
      }
      const p = ps.current[i];
      take(p);
      raise(i);
      const c = clamp(Math.floor((p.x - l.bx) / l.cw), 0, set.cols - 1);
      const r = clamp(Math.floor((p.y - l.by) / l.ch), 0, set.rows - 1);
      kbd.current = { i, from: { x: p.x, y: p.y, tilt: p.tilt }, r, c };
      gsap.to(p, { lift: 1, duration: dur(0.12), onUpdate: mark });
      toCell();
      setHeld(i);
      startClock();
      setSay(fill(copy.picked, { k: rank.current[i], r: r + 1, c: c + 1 }));
      return;
    }
    const step: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    if (roving && !k && step[e.key]) {
      // nothing held: the arrows move FOCUS, one tab stop for the lot
      e.preventDefault();
      e.stopPropagation();
      walk(i, e.key);
      return;
    }
    if (!k || k.i !== i) return;
    const s = step[e.key];
    if (s) {
      e.preventDefault();
      e.stopPropagation();
      k.r = clamp(k.r + s[0], 0, set.rows - 1);
      k.c = clamp(k.c + s[1], 0, set.cols - 1);
      toCell();
      setSay(fill(copy.at, { r: k.r + 1, c: k.c + 1 }));
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      kbd.current = null;
      setHeld(null);
      const p = ps.current[i];
      take(p);
      gsap.to(p, { x: k.from.x, y: k.from.y, tilt: k.from.tilt, duration: dur(0.2), ease: "power2.out", onUpdate: mark });
      settle(i);
      setSay(copy.putBack);
    }
  };

  // Escape leaves the puzzle (a held piece takes it first, above); in the
  // window form Tab stays inside, and the page under it does not scroll
  useEffect(() => {
    const onWin = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !kbd.current) {
        // ANOTHER WINDOW'S ESCAPE IS ITS OWN (review, 2026-10-29): the nav's
        // drawer or a photo window open over the page closed this puzzle too
        // and sent focus to «Play the puzzle» screens away. Inline, the key
        // is the puzzle's only when focus is in it, or nowhere with the room
        // on screen (a press on the room leaves focus on <body>).
        const modal = document.querySelector('[aria-modal="true"]');
        if (modal && modal !== sheet.current) return;
        if (mode === "inline") {
          const a = document.activeElement;
          const inside = !!a && (!!host.current?.contains(a) || !!bar.current?.contains(a));
          if (!inside && !(a === document.body && visible.current)) return;
        }
        // a piece picked up by a tap is put down first, as a held one is
        if (selRef.current !== null) {
          e.preventDefault();
          settle(selRef.current);
          setSel(null);
          setSay(copy.putBack);
          return;
        }
        // in place there is nothing to leave: the puzzle IS the section
        if (!escapeExits) return;
        e.preventDefault();
        exit.current();
        return;
      }
      if (mode === "sheet") loopTab(e, sheet.current);
    };
    window.addEventListener("keydown", onWin);
    let prev = "";
    if (mode === "sheet") {
      prev = document.body.style.overflow;
      document.body.style.overflow = "hidden";
    }
    return () => {
      window.removeEventListener("keydown", onWin);
      if (mode === "sheet") document.body.style.overflow = prev;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, escapeExits]);

  const again = () => {
    drag.current = null;
    tap.current = null;
    kbd.current = null;
    scatter(true);
    setSay("");
  };

  const count = placed.filter(Boolean).length;
  /** the roving tab stop: the piece last focused while it is still loose,
   *  else the first loose one in the scatter's order */
  const tabStop = roving ? (rove !== null && !placed[rove] ? rove : order.find((i) => !placed[i])) : undefined;
  // a cut picture is the cloud's own file: asked for by its own address, so
  // it comes from the same cache (no ?v= — that would be a second download)
  const v = set.v ? `?v=${set.v}` : "";
  const board = L ? { left: L.bx, top: L.by, width: L.cw * set.cols, height: L.ch * set.rows } : undefined;
  // WHERE THE NEXT PICTURES LIE IN THE WINDOW (review, 2026-11-20): over the
  // room, never in the bar's flow (that took height from the room and the
  // finished picture shrank) — under the board when the band there holds
  // them (a phone held upright), else in a column beside it (held sideways,
  // a short window: the band under the board is too thin and they covered
  // the picture), else in the bar after all
  const nextAt: "under" | "side" | "bar" =
    mode !== "sheet" || !L || !board ? "bar" : L.H - (board.top + board.height) >= 86 ? "under" : L.W - (board.left + board.width) >= 64 ? "side" : "bar";
  // the bar starts where the room ends (the window's column: head, room,
  // bar), so a place in the room is `top − room height` from the bar's top;
  // the column (3 × 62px + gaps) stays whole inside the room
  const nextSide =
    nextAt === "side" && L && board
      ? { left: board.left + board.width + (L.W - board.left - board.width - 44) / 2, top: Math.max(8, Math.min(board.top, L.H - 210)) - L.H }
      : undefined;

  const room = (
    <>
      <div
        className="ap-pz"
        data-mode={mode}
        data-place={placement}
        data-ready={(ready && drawn) || undefined}
        data-done={done || undefined}
        data-instant={instant || undefined}
        data-engaged={engaged || undefined}
        ref={host}
        role="group"
        aria-label={`${copy.title} — ${label}`}
        aria-describedby={keysId}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onLostPointerCapture={(e) => {
          // only the ROOM's own capture ending ends a drag — one bubbled up
          // from a piece is the hand-over to the room (pointer-capture trap)
          if (e.target === e.currentTarget && drag.current?.id === e.pointerId) onPointerEnd(e);
        }}
        onDragStart={(e) => e.preventDefault()}
      >
        <p className="ap-sr" id={keysId}>
          {copy.keys}
          {roving && copy.keysWalk ? ` ${copy.keysWalk}` : ""}
        </p>
        {board && !failed && (
          <div className="ap-pz__board" style={board} aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element -- the guide: his eighteen, assembled */}
            <img className="ap-pz__ghost" src={set.full.src + v} alt="" width={set.full.w} height={set.full.h} draggable={false} />
          </div>
        )}
        {L &&
          order.map((i, k) => {
            const pc = set.pieces[i];
            const o = origin(i, L.s);
            const isIn = placed[i];
            return (
              <button
                key={pc.n}
                ref={(el) => {
                  els.current[i] = el;
                }}
                type="button"
                className="ap-pz__piece"
                style={
                  {
                    width: pc.w * L.s,
                    height: pc.h * L.s,
                    transformOrigin: `${o.x}px ${o.y}px`,
                    "--d": `${k * 14}ms`,
                  } as React.CSSProperties
                }
                data-held={held === i || undefined}
                data-sel={sel === i || undefined}
                data-placed={isIn || undefined}
                disabled={isIn}
                // roving: one piece is the tab stop, the rest are reached by
                // the arrows (a page's Tab order does not grow by eighteen).
                // No stop at all while the pieces are not shown yet (their
                // files still coming, or failed): an unseen button that
                // does nothing is not a place for Tab to land
                tabIndex={!(ready && drawn) ? -1 : roving && !isIn ? (i === tabStop ? 0 : -1) : undefined}
                aria-pressed={!isIn ? held === i || sel === i : undefined}
                aria-label={isIn ? fill(copy.inPlace, { k: k + 1 }) : fill(copy.piece, { k: k + 1, total: N })}
                onKeyDown={onKey(i)}
                onFocus={roving ? () => setRove(i) : undefined}
                onBlur={() => {
                  if (kbd.current?.i === i) dropKbd(true);
                }}
              >
                {cut ? (
                  // the picture clipped to this piece's outline (drawn above)
                  <canvas
                    ref={(el) => {
                      cvs.current[i] = el;
                    }}
                    width={Math.max(1, Math.round(pc.w))}
                    height={Math.max(1, Math.round(pc.h))}
                  />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element -- his piece, moved by transform
                  <img
                    // asked for again (a new element) once, after an error
                    key={redo[i] ?? 0}
                    src={pc.src + v}
                    alt=""
                    width={pc.w}
                    height={pc.h}
                    draggable={false}
                    ref={(img) => {
                      if (img?.complete) {
                        if (img.naturalWidth) onImg(i, img);
                        else onBad(i, img);
                      }
                    }}
                    onLoad={(e) => onImg(i, e.currentTarget)}
                    onError={(e) => onBad(i, e.currentTarget)}
                  />
                )}
              </button>
            );
          })}
        {board && !failed && (
          <div className="ap-pz__whole" style={board} aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element -- the finished picture */}
            <img src={set.full.src + v} alt="" width={set.full.w} height={set.full.h} draggable={false} />
            <span className="ap-pz__shine" />
          </div>
        )}
        <p className="ap-sr" role="status">
          {say}
        </p>
      </div>
      {/* A PRESS ON THE BAR LEAVES FOCUS WHERE IT IS (review, 2026-10-30):
          a mouse press on «Back» took focus off a keyboard-focused piece, so
          the keys line went, the pill shrank 125 px under the pointer and
          the release missed the button. Keyboard focus is unaffected. */}
      <div
        className="ap-pz__bar"
        data-mode={mode}
        ref={bar}
        onMouseDown={(e) => {
          if ((e.target as HTMLElement).closest("button")) e.preventDefault();
        }}
      >
        {failed ? (
          <p className="ap-pz__msg" role="alert">
            {copy.failed}
          </p>
        ) : (
          <>
            <p className="ap-pz__count" aria-hidden="true">
              <strong>{count}</strong> / {N}
            </p>
            {done ? (
              <p className="ap-pz__msg">{fill(copy.done, { time })}</p>
            ) : (
              !count && <p className="ap-pz__msg is-hint">{copy.hint}</p>
            )}
            {/* THE NEXT PICTURE: three more, one press each (the caller
                swaps the game and the new one takes focus) */}
            {done && onNext && next && next.length > 0 && copy.next && (
              <div
                className="ap-pz__next"
                role="group"
                aria-label={copy.next}
                data-at={mode === "sheet" ? nextAt : undefined}
                style={nextSide ? { left: nextSide.left, top: nextSide.top } : undefined}
              >
                <span className="ap-pz__next-l" aria-hidden="true">
                  {copy.next}
                </span>
                {next.map((n) => (
                  <button key={n.id} type="button" className="ap-pz__nx" aria-label={`${copy.next}: ${n.label}`} onClick={() => onNext(n.id)}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- a 240px file for a small tile */}
                    <img src={n.src} alt="" width={240} height={339} loading="lazy" decoding="async" draggable={false} />
                  </button>
                ))}
              </div>
            )}
            {/* the keyboard's way, in sight while a piece has keyboard focus
                (puzzle.css shows it on :focus-visible) — not only in the
                screen-reader text */}
            {!done && <p className="ap-pz__msg is-keys">{copy.keysShort}</p>}
            <button type="button" className="ap-pz__btn" onClick={again}>
              {done ? copy.replay : copy.again}
            </button>
          </>
        )}
        {mode === "inline" && (
          <button type="button" className="ap-pz__btn ap-pz__exit" onClick={onExit}>
            {/* in place the way out goes ON (to the series), not back */}
            {placement !== "section" && <span aria-hidden="true">←</span>} {copy.back}
          </button>
        )}
      </div>
    </>
  );

  if (mode === "inline") return room;
  return createPortal(
    <div className="ap-pz-sheet ap-dark" ref={sheet} role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <div className="ap-pz-sheet__head">
        <p className="ap-pz-sheet__title" id={titleId}>
          {label} <span>{copy.title}</span>
        </p>
        <button type="button" className="ap-pz-sheet__x" onClick={onExit} aria-label={copy.back}>
          ✕
        </button>
      </div>
      {room}
    </div>,
    document.body,
  );
}
