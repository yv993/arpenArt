"use client";

import { useEffect, useLayoutEffect, useRef } from "react";

// ============================================================================
// THE LIQUID PILL OF THE DESKTOP BAR (2026-12-09)
//
// A port of React Bits' GooeyNav (source kept, unchanged, in
// imgss/gooeynav-2026-12-09/source): the pill on the open section breaks into
// drops, the drops fly to the next section and melt into a new pill. The
// physics, the shader and the traced clip path are theirs. What changed, and
// why:
//
// · IT IS A LAYER, NOT A NAV. Chrome.tsx keeps its own links, its SHOP list,
//   its phone drawer and its Tab order. This only draws under and over the
//   links that carry `data-goo`, so the drawer below 861px is untouched: the
//   engine does not even start there, and no WebGL context is made.
// · THE PLAIN PILL IS CSS (goo.css), on the link that carries `data-goo-on`.
//   The server sends it, so there is a pill before any script runs, without
//   scripts, without WebGL2 and after the browser drops the context. The
//   liquid one takes over only while `data-goo-live` is on the nav; the
//   original kept the on-pill label colour with no pill behind it when the
//   context went.
// · THE BAR UNMOUNTS ON EVERY PAGE CHANGE (each page renders its own Chrome),
//   so an engine that lived in the component would never show a flight. The
//   drops, the pills and the target are handed from the old bar to the new
//   one (`carry`), and the clock is shifted by the gap between them.
// · ONE CANVAS FOR THE WHOLE VISIT (`glass`). A canvas per mount would make a
//   new WebGL context on every navigation, next to the 3D scenes, and the
//   browser frees old ones only when it collects them.
// · THE LINK'S OWN WORD IS CUT OUT WHERE THE LIQUID IS. The original leaves
//   it under the on-pill twin, which only works when the two colours are
//   close: at night her cream word showed round every navy letter on the
//   pill (measured from pixels, 2026-12-09: 75 to 165 lighter-than-pill
//   pixels a label). Each link's `.ap-goo__base` is clipped to the OUTSIDE
//   of the same shape the twins are clipped to the inside of, so every
//   pixel of a letter is one colour or the other, at rest and in flight.
// · NO SECTION OPEN IS A STATE (the home, the cart): index -1. The pill
//   shrinks away, and grows back in place on the next section.
// · HER BAR, NOT A GEL BUTTON: the colours are read from the page's own
//   tokens in both themes, the highlight is turned down (`gloss`), and the
//   drops keep inside the bar (`flat`) instead of flying over her pictures.
// ============================================================================

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

const MAX_DROPS = 32;
const MAX_PILLS = 4;
/** how far past the nav's own box the canvas reaches, for drops and shadow */
const MARGIN = 48;
/** a link is 44px tall for a finger; the painted pill is this much shorter
 *  at the top and at the bottom */
const INSET = 4;

const TUNE = {
  animationTime: 600,
  particleCount: 14,
  timeVariance: 300,
  /** how far the drops scatter, px */
  spread: 30,
  /** the scatter's height against its width: 1 is the original's round burst */
  flat: 0.5,
  gooeyness: 0.5,
  wobble: 0.5,
  /** the bright rim along the pill's top: 1 is the original's */
  gloss: 0.3,
  shadow: 0.06,
  /** the soft pill behind a hovered link, as a share of the label's ink */
  hover: 0.08,
};

const VERTEX = `#version 300 es
in vec2 aPosition;
void main() {
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

const FRAGMENT = `#version 300 es
precision highp float;

uniform vec2 uSize;
uniform float uRatio;
uniform vec4 uPills[${MAX_PILLS}];
uniform vec4 uHover;
uniform vec4 uDrops[${MAX_DROPS}];
uniform vec2 uTails[${MAX_DROPS}];
uniform int uCount;
uniform float uSmooth;
uniform vec3 uPill;
uniform vec4 uHoverColor;
uniform float uShadow;
uniform float uGloss;

out vec4 outColor;

float sdPill(vec2 p, vec4 box) {
  vec2 extent = max(box.zw, vec2(0.0));
  float r = min(extent.x, extent.y);
  vec2 q = abs(p - box.xy) - extent + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float sdCapsule(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
  return length(pa - ba * h) - r;
}

float blend(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float field(vec2 p) {
  float shape = 1e5;
  for (int i = 0; i < ${MAX_PILLS}; i++) {
    vec4 pill = uPills[i];
    if (pill.z <= 0.0) continue;
    shape = blend(shape, sdPill(p, pill), uSmooth);
  }
  for (int i = 0; i < ${MAX_DROPS}; i++) {
    if (i >= uCount) break;
    vec4 drop = uDrops[i];
    if (drop.z <= 0.0) continue;
    float d = sdCapsule(p, drop.xy, drop.xy - uTails[i], drop.z);
    if (d > shape + uSmooth) continue;
    shape = blend(shape, d, uSmooth);
  }
  return shape;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uSize.y * uRatio - gl_FragCoord.y) / uRatio;
  float d = field(p);
  float aa = max(fwidth(d), 0.35);
  float body = clamp(0.5 - d / aa, 0.0, 1.0);

  vec2 grad = vec2(dFdx(d), -dFdy(d));
  vec2 n = length(grad) > 0.0001 ? normalize(grad) : vec2(0.0, 1.0);
  float rim = (1.0 - smoothstep(0.0, 1.6, -d)) * max(0.0, -n.y) * 0.3 * uGloss;
  vec3 fill = mix(uPill, vec3(1.0), rim) * (1.0 - 0.06 * uGloss * max(0.0, n.y) * (1.0 - smoothstep(0.0, 6.0, -d)));

  float lifted = field(p - vec2(0.0, 3.0));
  float shadow = (1.0 - smoothstep(-3.0, 9.0, lifted)) * uShadow * (1.0 - body);

  float hover = clamp(0.5 - sdPill(p, uHover) / aa, 0.0, 1.0) * uHoverColor.a;

  vec4 color = vec4(0.0, 0.0, 0.0, shadow);
  color = vec4(uHoverColor.rgb * hover, hover) + color * (1.0 - hover);
  color = vec4(fill * body, body) + color * (1.0 - body);
  outColor = color;
}
`;

const UNIFORMS = [
  "uSize",
  "uRatio",
  "uPills",
  "uHover",
  "uDrops",
  "uTails",
  "uCount",
  "uSmooth",
  "uPill",
  "uHoverColor",
  "uShadow",
  "uGloss",
] as const;

type Rect = { x: number; y: number; w: number; h: number };
type PillState = { mass: number; scale: number; velocity: number; outgoing: number };
type Drop = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  mass: number;
  size: number;
  given: number;
  source: number;
  index: number;
  leave: number;
  emerged: number;
  absorbed: number;
  state: "waiting" | "flying" | "absorbing";
  start: number;
  duration: number;
  path: number[];
};
type Box = { cx: number; cy: number; hw: number; hh: number };
type Blob = { x: number; y: number; r: number; tx: number; ty: number };
/** one row of the liquid: from x `a` to x `b` at height `y` */
type Run = { y: number; a: number; b: number };
type Pipe = {
  program: WebGLProgram;
  uniforms: Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;
  buffer: WebGLBuffer;
  position: number;
};
type Glass = { canvas: HTMLCanvasElement; gl: WebGL2RenderingContext; pipe: Pipe | null };

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

const travelEase = (t: number) => {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
};

const bezier = (a: number, b: number, c: number, d: number, t: number) => {
  const u = 1 - t;
  return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
};

const pillPath = (x: number, y: number, w: number, h: number) => {
  if (w <= 0.5 || h <= 0.5) return "";
  const r = Math.min(w, h) / 2;
  return `M${x + r},${y}H${x + w - r}A${r},${r} 0 0 1 ${x + w},${y + r}V${y + h - r}A${r},${r} 0 0 1 ${x + w - r},${y + h}H${x + r}A${r},${r} 0 0 1 ${x},${y + h - r}V${y + r}A${r},${r} 0 0 1 ${x + r},${y}Z`;
};

/** a computed colour, `rgb(55, 72, 151)` or `color(srgb 0.2 0.3 0.6)`, as 0..1 */
const rgb = (value: string): [number, number, number] => {
  const n = value.match(/-?\d*\.?\d+(?:e-?\d+)?/g)?.map(Number) ?? [];
  if (n.length < 3) return [0.216, 0.282, 0.592];
  return value.trim().startsWith("color(") ? [n[0], n[1], n[2]] : [n[0] / 255, n[1] / 255, n[2] / 255];
};

const build = (gl: WebGL2RenderingContext): Pipe | null => {
  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  };
  const program = gl.createProgram();
  const vertex = compile(gl.VERTEX_SHADER, VERTEX);
  const fragment = compile(gl.FRAGMENT_SHADER, FRAGMENT);
  const buffer = gl.createBuffer();
  if (!program || !vertex || !fragment || !buffer) return null;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    gl.deleteBuffer(buffer);
    return null;
  }
  const uniforms = Object.fromEntries(UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)])) as Pipe["uniforms"];
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  return { program, uniforms, buffer, position: gl.getAttribLocation(program, "aPosition") };
};

// ---- what outlives one mounted bar -----------------------------------------

/** undefined: not tried yet. null: this browser gives no WebGL2. */
let shared: Glass | null | undefined;
const glass = (): Glass | null => {
  if (shared !== undefined) return shared;
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
  shared = gl ? { canvas, gl, pipe: build(gl) } : null;
  return shared;
};

/** the liquid as the last bar left it, for the bar of the next page */
let carry: { pills: Map<number, PillState>; drops: Drop[]; target: number; at: number } | null = null;

let engine: { go: (index: number) => void } | null = null;

/** Start the flight now, from a press on a link, before the next page is in.
 *  Does nothing on the phone layout, where no engine runs. */
export const gooGo = (index: number) => engine?.go(index);

/** Which section a path belongs to: its own page or any page under it
 *  (/shop/postcards is in SHOP). -1 when it is none of them. */
export const gooIndex = (path: string, hrefs: readonly string[]) =>
  hrefs.findIndex((href) => path === href || path.startsWith(`${href}/`));

// ---- the engine --------------------------------------------------------------

function run(nav: HTMLElement, holder: HTMLElement, over: HTMLElement, wanted: { current: number }) {
  const g = glass();
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const dark = window.matchMedia("(prefers-color-scheme: dark)");
  const labels = Array.from(over.children) as HTMLElement[];
  /** each link's own word, and where its box is in the nav */
  let bases: { el: HTMLElement; x: number; y: number; w: number; h: number; cut: boolean }[] = [];

  const view = { width: 0, height: 0 };
  let rects: Rect[] = [];
  let target = -1;
  let pills = new Map<number, PillState>();
  let drops: Drop[] = [];
  const hover = { x: 0, y: 0, w: 0, h: 0, alpha: 0, index: -1 };
  const look = { pill: [0, 0, 0] as [number, number, number], ink: [0, 0, 0] as [number, number, number] };
  const pillData = new Float32Array(MAX_PILLS * 4);
  const dropData = new Float32Array(MAX_DROPS * 4);
  const tailData = new Float32Array(MAX_DROPS * 2);
  let raf = 0;
  let last = 0;
  let disposed = false;
  let live = false;

  // `data-goo-live` is what hands the pill from CSS to the canvas and back
  const setLive = (on: boolean) => {
    live = on;
    if (on) nav.setAttribute("data-goo-live", "");
    else {
      nav.removeAttribute("data-goo-live");
      uncut();
    }
  };
  /** the plain pill is under whole words: give every link its word back */
  const uncut = () => {
    for (const base of bases) {
      if (base.cut) base.el.style.clipPath = "";
      base.cut = false;
    }
  };

  /** the page's own colours, as they are in this theme right now */
  const paint = () => {
    look.pill = rgb(getComputedStyle(holder).color);
    look.ink = rgb(getComputedStyle(nav).color);
  };

  const measure = () => {
    const box = nav.getBoundingClientRect();
    view.width = box.width;
    view.height = box.height;
    if (g) {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const outerWidth = box.width + MARGIN * 2;
      const outerHeight = box.height + MARGIN * 2;
      Object.assign(g.canvas.style, {
        left: `${-MARGIN}px`,
        top: `${-MARGIN}px`,
        width: `${outerWidth}px`,
        height: `${outerHeight}px`,
      });
      const width = Math.max(1, Math.round(outerWidth * ratio));
      const height = Math.max(1, Math.round(outerHeight * ratio));
      if (g.canvas.width !== width || g.canvas.height !== height) {
        g.canvas.width = width;
        g.canvas.height = height;
      }
    }
    const links = Array.from(nav.querySelectorAll<HTMLElement>("[data-goo]"));
    const was = bases;
    bases = [];
    for (const item of links) {
      const el = item.querySelector<HTMLElement>(".ap-goo__base");
      if (!el) continue;
      const r = el.getBoundingClientRect();
      bases.push({ el, x: r.left - box.left, y: r.top - box.top, w: r.width, h: r.height, cut: was.some((b) => b.el === el && b.cut) });
    }
    rects = links.map((item, i) => {
      const rect = item.getBoundingClientRect();
      const x = rect.left - box.left;
      const y = rect.top - box.top;
      // the on-pill twin of this label sits exactly over it
      const twin = labels[i];
      if (twin) {
        twin.style.left = `${x}px`;
        twin.style.top = `${y}px`;
        twin.style.width = `${rect.width}px`;
        twin.style.height = `${rect.height}px`;
      }
      return { x, y: y + INSET, w: rect.width, h: Math.max(0, rect.height - INSET * 2) };
    });
  };

  const trace = (boxes: Box[], blobs: Blob[], smooth: number) => {
    const field = (x: number, y: number) => {
      let d = 1e5;
      const merge = (value: number) => {
        const h = clamp01(0.5 + (0.5 * (value - d)) / smooth);
        d = value + (d - value) * h - smooth * h * (1 - h);
      };
      for (const box of boxes) {
        const r = Math.min(box.hw, box.hh);
        const qx = Math.abs(x - box.cx) - box.hw + r;
        const qy = Math.abs(y - box.cy) - box.hh + r;
        merge(Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r);
      }
      for (const blob of blobs) {
        const px = x - blob.x;
        const py = y - blob.y;
        const bx = -blob.tx;
        const by = -blob.ty;
        const span = bx * bx + by * by;
        const h = span > 0.0001 ? clamp01((px * bx + py * by) / span) : 0;
        const value = Math.hypot(px - bx * h, py - by * h) - blob.r;
        if (value > d + smooth) continue;
        merge(value);
      }
      return d;
    };
    const step = 2;
    const runs: Run[] = [];
    for (let y = 0; y < view.height; y += 1) {
      const cy = y + 0.5;
      let previous = field(0, cy);
      let start: number | null = previous < 0 ? 0 : null;
      for (let x = step; x <= view.width + step; x += step) {
        const value = field(Math.min(x, view.width), cy);
        if (previous < 0 !== value < 0) {
          const cross = x - step + (step * previous) / (previous - value);
          if (value < 0) start = cross;
          else if (start !== null) {
            runs.push({ y, a: start, b: cross });
            start = null;
          }
        }
        previous = value;
      }
      if (start !== null) runs.push({ y, a: start, b: view.width });
    }
    return runs;
  };

  /** the runs as one path, seen from a box whose corner is at (ox, oy) */
  const rows = (runs: Run[], ox = 0, oy = 0) => {
    let d = "";
    for (const run of runs) {
      const a = (run.a - ox).toFixed(1);
      d += `M${a},${run.y - oy}H${(run.b - ox).toFixed(1)}V${run.y - oy + 1}H${a}Z`;
    }
    return d;
  };

  /** Clip each link's own word to everything BUT the liquid. `whole` is the
   *  resting pill, `runs` the liquid in flight. `evenodd` turns the shape
   *  inside the big box into a hole. A word the liquid does not reach keeps
   *  no clip at all. */
  const cutBases = (whole: Box | null, runs: Run[]) => {
    for (const base of bases) {
      const m = 12;
      let hole = "";
      if (whole) {
        const hit =
          whole.cx + whole.hw > base.x && whole.cx - whole.hw < base.x + base.w && whole.cy + whole.hh > base.y && whole.cy - whole.hh < base.y + base.h;
        if (hit) hole = pillPath(whole.cx - whole.hw - base.x, whole.cy - whole.hh - base.y, whole.hw * 2, whole.hh * 2);
      } else {
        const near = runs.filter((r) => r.y + 1 > base.y && r.y < base.y + base.h && r.b > base.x && r.a < base.x + base.w);
        if (near.length) hole = rows(near, base.x, base.y);
      }
      if (hole) {
        base.el.style.clipPath = `path(evenodd, 'M${-m},${-m}H${(base.w + m).toFixed(1)}V${(base.h + m).toFixed(1)}H${-m}Z${hole}')`;
        base.cut = true;
      } else if (base.cut) {
        base.el.style.clipPath = "";
        base.cut = false;
      }
    }
  };

  const pill = (index: number) => {
    let state = pills.get(index);
    if (!state) {
      state = { mass: 0, scale: 0, velocity: 0, outgoing: 0 };
      pills.set(index, state);
    }
    return state;
  };

  const shape = (index: number, amount: number): Rect | null => {
    const rect = rects[index];
    if (!rect || amount <= 0.002) return null;
    const h = rect.h * Math.min(1.08, 0.42 + 0.58 * Math.sqrt(Math.max(0, amount)));
    const w = Math.max(h, rect.w * Math.max(0, amount) ** 0.75);
    return { x: rect.x + rect.w / 2 - w / 2, y: rect.y + rect.h / 2 - h / 2, w, h };
  };

  const plan = (drop: Drop, index: number, now: number, fresh: boolean) => {
    const rect = rects[index];
    if (!rect) return;
    const reach = Math.max(0, TUNE.spread);
    const ex = rect.x + rect.w / 2 + (Math.random() - 0.5) * rect.w * 0.45;
    const ey = rect.y + rect.h / 2 + (Math.random() - 0.5) * rect.h * 0.2;
    const base = Math.max(0.15, TUNE.animationTime / 1000);
    const variance = (Math.random() - 0.5) * (Math.max(0, TUNE.timeVariance) / 1000);
    const duration = Math.max(0.15, base * (0.62 + Math.random() * 0.32) + variance * 0.6);
    const out = Math.random() * Math.PI * 2;
    const into = Math.random() * Math.PI * 2;
    const burst = reach * (0.7 + Math.random() * 0.6);
    const swing = reach * (0.55 + Math.random() * 0.55);
    const carried = Math.min(duration / 3, 0.12);
    drop.index = index;
    drop.start = now;
    drop.duration = duration;
    drop.path = [
      drop.x,
      drop.y,
      fresh ? drop.x + Math.cos(out) * burst * 1.6 : drop.x + drop.vx * carried,
      fresh ? drop.y + Math.sin(out) * burst * 1.6 * TUNE.flat : drop.y + drop.vy * carried,
      ex + Math.cos(into) * swing * 1.5,
      ey + Math.sin(into) * swing * 1.5 * TUNE.flat,
      ex,
      ey,
    ];
  };

  const emit = (from: number, to: number, now: number) => {
    const source = pills.get(from);
    const rect = rects[from];
    if (!source || !rect || !rects[to]) return;
    const available = source.mass - source.outgoing;
    if (available <= 0.002) return;
    const room = MAX_DROPS - drops.length;
    const count = Math.min(room, Math.max(1, Math.round(Math.max(1, TUNE.particleCount) * available)));
    if (count <= 0) return;
    const spell = Math.max(0.15, TUNE.animationTime / 1000) * 0.16;
    for (let i = 0; i < count; i++) {
      const mass = available / count;
      source.outgoing += mass;
      drops.push({
        x: rect.x + rect.w / 2 + (Math.random() - 0.5) * rect.w * 0.6,
        y: rect.y + rect.h / 2 + (Math.random() - 0.5) * rect.h * 0.3,
        vx: 0,
        vy: 0,
        mass,
        size: 0.8 + Math.random() * 0.4,
        given: 0,
        source: from,
        index: to,
        leave: now + Math.random() * spell * 1000,
        emerged: 0,
        absorbed: 0,
        state: "waiting",
        start: now,
        duration: 0,
        path: [],
      });
    }
  };

  const render = () => {
    if (!live || !g || !g.pipe) return;
    const height = rects[target]?.h ?? rects[0]?.h ?? 36;
    const smooth = height * (0.18 + 0.5 * clamp01(TUNE.gooeyness));
    const boxes: Box[] = [];
    const blobs: Blob[] = [];
    for (const [index, state] of pills) {
      const box = shape(index, state.scale);
      if (box) boxes.push({ cx: box.x + box.w / 2, cy: box.y + box.h / 2, hw: box.w / 2, hh: box.h / 2 });
    }
    for (const drop of drops) {
      if (drop.state === "waiting") continue;
      const radius = 0.26 * height * drop.size * Math.min(drop.emerged, 1 - drop.absorbed);
      if (radius <= 0.05) continue;
      const speed = Math.hypot(drop.vx, drop.vy);
      const length = Math.min(radius * 1.1, speed * 0.018);
      blobs.push({
        x: drop.x,
        y: drop.y,
        r: radius,
        tx: speed > 0.01 ? (drop.vx / speed) * length : 0,
        ty: speed > 0.01 ? (drop.vy / speed) * length : 0,
      });
    }

    // the on-pill labels show only where the liquid is, and the links' own
    // words only where it is not
    if (boxes.length === 1 && !blobs.length) {
      const box = boxes[0];
      over.style.clipPath = `path('${pillPath(box.cx - box.hw, box.cy - box.hh, box.hw * 2, box.hh * 2) || "M0,0Z"}')`;
      cutBases(box, []);
    } else {
      const runs = trace(boxes, blobs, smooth);
      over.style.clipPath = `path('${rows(runs) || "M0,0Z"}')`;
      cutBases(null, runs);
    }

    let slot = 0;
    for (const box of boxes) {
      if (slot >= MAX_PILLS) break;
      pillData[slot * 4] = box.cx + MARGIN;
      pillData[slot * 4 + 1] = box.cy + MARGIN;
      pillData[slot * 4 + 2] = box.hw;
      pillData[slot * 4 + 3] = box.hh;
      slot += 1;
    }
    pillData.fill(0, slot * 4);
    let count = 0;
    for (const blob of blobs) {
      if (count >= MAX_DROPS) break;
      dropData[count * 4] = blob.x + MARGIN;
      dropData[count * 4 + 1] = blob.y + MARGIN;
      dropData[count * 4 + 2] = blob.r;
      dropData[count * 4 + 3] = 0;
      tailData[count * 2] = blob.tx;
      tailData[count * 2 + 1] = blob.ty;
      count += 1;
    }

    const { gl, canvas } = g;
    const { program, uniforms, buffer, position } = g.pipe;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    gl.uniform2f(uniforms.uSize, view.width + MARGIN * 2, view.height + MARGIN * 2);
    gl.uniform1f(uniforms.uRatio, canvas.width / Math.max(1, view.width + MARGIN * 2));
    gl.uniform4fv(uniforms.uPills, pillData);
    gl.uniform4f(uniforms.uHover, hover.x + MARGIN, hover.y + MARGIN, hover.w / 2, hover.h / 2);
    gl.uniform4fv(uniforms.uDrops, dropData);
    gl.uniform2fv(uniforms.uTails, tailData);
    gl.uniform1i(uniforms.uCount, count);
    gl.uniform1f(uniforms.uSmooth, smooth);
    gl.uniform3f(uniforms.uPill, look.pill[0], look.pill[1], look.pill[2]);
    gl.uniform4f(uniforms.uHoverColor, look.ink[0], look.ink[1], look.ink[2], TUNE.hover * hover.alpha);
    gl.uniform1f(uniforms.uShadow, TUNE.shadow);
    gl.uniform1f(uniforms.uGloss, TUNE.gloss);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  const frame = (now: number) => {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    const emergeTime = 0.09;
    const absorbTime = 0.12;

    for (let i = drops.length - 1; i >= 0; i--) {
      const drop = drops[i];
      if (drop.state === "waiting") {
        if (now < drop.leave) continue;
        drop.state = "flying";
        plan(drop, drop.index, now, true);
      }
      if (drop.state === "flying") {
        drop.emerged = Math.min(1, drop.emerged + dt / emergeTime);
        const source = pills.get(drop.source);
        if (source && drop.given < drop.mass) {
          const step = Math.min(drop.mass * (dt / emergeTime), drop.mass - drop.given);
          source.mass = Math.max(0, source.mass - step);
          source.outgoing = Math.max(0, source.outgoing - step);
          drop.given += step;
        }
        const t = drop.duration > 0 ? clamp01((now - drop.start) / 1000 / drop.duration) : 1;
        const eased = travelEase(t);
        const [x0, y0, x1, y1, x2, y2, x3, y3] = drop.path;
        if (drop.path.length === 8) {
          const x = bezier(x0, x1, x2, x3, eased);
          const y = bezier(y0, y1, y2, y3, eased);
          if (dt > 0) {
            drop.vx = (x - drop.x) / dt;
            drop.vy = (y - drop.y) / dt;
          }
          drop.x = x;
          drop.y = y;
        }
        if (t >= 1) {
          // A LATE FRAME CAN LAND A DROP BEFORE IT HAS TAKEN ITS WHOLE SHARE
          // (a page change holds the browser for a moment: the flight's
          // clock runs on, the emerging is capped per frame). The original
          // left the rest in the old pill for good: a dot of it stayed on
          // the section just left, and the frames never stopped (measured:
          // 1.3% of a pill, 2 runs in 3). It takes the rest as it lands.
          const owed = drop.mass - drop.given;
          if (owed > 0 && source) {
            source.mass = Math.max(0, source.mass - owed);
            source.outgoing = Math.max(0, source.outgoing - owed);
          }
          drop.given = drop.mass;
          drop.state = "absorbing";
        }
      }
      if (drop.state === "absorbing") {
        const step = Math.min(1 - drop.absorbed, dt / absorbTime);
        drop.absorbed += step;
        drop.vx *= 0.8;
        drop.vy *= 0.8;
        const host = pill(drop.index);
        host.mass = Math.min(1, host.mass + drop.mass * step);
        if (drop.absorbed >= 1) drops.splice(i, 1);
      }
    }

    // …and with nothing left in the air, nothing is owed to anyone: every
    // pill but the open section's drains, and that one is whole
    if (!drops.length) {
      for (const [index, state] of pills) {
        state.outgoing = 0;
        state.mass = index === target ? 1 : 0;
      }
    }

    const zeta = 1 - 0.72 * clamp01(TUNE.wobble);
    const omega = 26;
    const steps = Math.max(1, Math.ceil(dt / (1 / 240)));
    const h = dt / steps;
    for (const [index, state] of pills) {
      for (let n = 0; n < steps; n++) {
        state.velocity += (omega * omega * (state.mass - state.scale) - 2 * zeta * omega * state.velocity) * h;
        state.scale += state.velocity * h;
      }
      // a pill that has given everything away is gone the first time it
      // reaches nothing; the spring would bring a dot of it back otherwise
      if (index !== target && state.mass <= 0.002 && state.outgoing <= 0.002 && state.scale < 0.004) {
        pills.delete(index);
      }
    }

    const hoverRect = rects[hover.index];
    if (hover.index >= 0 && hoverRect) {
      const k = 1 - Math.exp(-dt / 0.06);
      hover.x += (hoverRect.x + hoverRect.w / 2 - hover.x) * k;
      hover.y += (hoverRect.y + hoverRect.h / 2 - hover.y) * k;
      hover.w += (hoverRect.w - hover.w) * k;
      hover.h += (hoverRect.h - hover.h) * k;
    }
    const hoverGoal = hover.index >= 0 && hover.index !== target ? 1 : 0;
    hover.alpha += (hoverGoal - hover.alpha) * (1 - Math.exp(-dt / 0.08));

    render();

    const host = pills.get(target);
    const resting =
      drops.length === 0 &&
      (target < 0
        ? pills.size === 0
        : pills.size === 1 && !!host && Math.abs(host.mass - host.scale) < 0.0008 && Math.abs(host.velocity) < 0.004);
    const hovering =
      Math.abs(hoverGoal - hover.alpha) > 0.003 ||
      (!!hoverRect && Math.abs(hoverRect.x + hoverRect.w / 2 - hover.x) + Math.abs(hoverRect.w - hover.w) > 0.1);
    if (!resting || hovering) raf = requestAnimationFrame(frame);
    else {
      if (host) {
        host.mass = 1;
        host.scale = 1;
        host.velocity = 0;
      }
      hover.alpha = hoverGoal;
      render();
    }
  };

  const wake = () => {
    if (raf || disposed || !live) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };

  const settle = (index: number) => {
    pills.clear();
    drops.length = 0;
    target = index;
    if (index >= 0) {
      const state = pill(index);
      state.mass = 1;
      state.scale = 1;
      state.velocity = 0;
    }
    render();
  };

  const go = (index: number) => {
    if (index === target) return;
    if (!live || reduce.matches || (index >= 0 && !rects[index])) {
      settle(index);
      return;
    }
    const now = performance.now();
    const from = target;
    target = index;
    if (index < 0) {
      // no section is open on the next page: the liquid just drains away
      drops.length = 0;
      for (const state of pills.values()) {
        state.mass = 0;
        state.outgoing = 0;
      }
      wake();
      return;
    }
    const host = pill(index);
    for (const drop of drops) {
      drop.index = index;
      if (drop.state === "flying") plan(drop, index, now, false);
      if (drop.state === "absorbing") {
        drop.state = "flying";
        drop.mass *= 1 - drop.absorbed;
        drop.absorbed = 0;
        plan(drop, index, now, false);
      }
    }
    for (const key of [...pills.keys()]) {
      if (key !== index) emit(key, index, now);
    }
    // nothing to fly in from (the home, the cart): it wells up in place
    if (from < 0 && !drops.length) host.mass = 1;
    wake();
  };

  const onOver = (event: PointerEvent) => {
    if (event.pointerType === "touch") return;
    const item = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-goo]") : null;
    const index = item && nav.contains(item) ? Number(item.dataset.goo) : -1;
    const rect = rects[index];
    if (!rect) {
      if (hover.index !== -1) {
        hover.index = -1;
        wake();
      }
      return;
    }
    if (hover.alpha < 0.01) {
      hover.x = rect.x + rect.w / 2;
      hover.y = rect.y + rect.h / 2;
      hover.w = rect.w;
      hover.h = rect.h;
    }
    hover.index = index;
    wake();
  };

  const onLeave = () => {
    hover.index = -1;
    wake();
  };

  // THE BROWSER TOOK THE CONTEXT. preventDefault asks for it back; until it
  // comes, the CSS pill stands on the open section, so its label never sits
  // in the on-pill colour over nothing. Program and buffer died with the
  // context and are built again when it returns.
  const onLost = (event: Event) => {
    event.preventDefault();
    if (g) g.pipe = null;
    cancelAnimationFrame(raf);
    raf = 0;
    setLive(false);
    settle(wanted.current);
  };
  const onBack = () => {
    if (!g || disposed) return;
    g.pipe = build(g.gl);
    if (!g.pipe) return;
    setLive(true);
    measure();
    settle(wanted.current);
  };

  /** the layout moved under a resting pill, or under one in flight */
  const refit = () => {
    measure();
    if (!raf) settle(target);
    else render();
  };
  const resizeObserver = new ResizeObserver(refit);
  resizeObserver.observe(nav);

  const repaint = () => {
    paint();
    render();
  };
  const themeObserver = new MutationObserver(repaint);
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  dark.addEventListener("change", repaint);

  nav.addEventListener("pointerover", onOver);
  nav.addEventListener("pointerleave", onLeave);
  if (g) {
    holder.appendChild(g.canvas);
    g.canvas.addEventListener("webglcontextlost", onLost);
    g.canvas.addEventListener("webglcontextrestored", onBack);
    // it may have come back while no bar was listening
    if (!g.pipe && !g.gl.isContextLost()) g.pipe = build(g.gl);
  }
  setLive(!!g && !!g.pipe && !g.gl.isContextLost());

  paint();
  measure();
  if (carry && live) {
    // the bar of the page before this one: take its liquid as it was, and
    // move its clock on by however long no bar was mounted
    const gap = performance.now() - carry.at;
    pills = carry.pills;
    drops = carry.drops;
    target = carry.target;
    for (const drop of drops) {
      drop.leave += gap;
      drop.start += gap;
    }
    carry = null;
    render();
    if (wanted.current !== target) go(wanted.current);
    else wake();
  } else {
    carry = null;
    settle(wanted.current);
  }
  document.fonts?.ready.then(() => {
    if (!disposed) refit();
  });

  engine = { go };

  return () => {
    disposed = true;
    cancelAnimationFrame(raf);
    resizeObserver.disconnect();
    themeObserver.disconnect();
    dark.removeEventListener("change", repaint);
    nav.removeEventListener("pointerover", onOver);
    nav.removeEventListener("pointerleave", onLeave);
    if (g) {
      g.canvas.removeEventListener("webglcontextlost", onLost);
      g.canvas.removeEventListener("webglcontextrestored", onBack);
      if (g.canvas.parentNode === holder) holder.removeChild(g.canvas);
    }
    nav.removeAttribute("data-goo-live");
    uncut();
    carry = { pills, drops, target, at: performance.now() };
    engine = null;
  };
}

export type GooItem = { label: string; caret?: boolean };

/** Rendered LAST inside the nav it draws for: that nav is its parent, and
 *  holds the links marked `data-goo="0…n"` in the order of `items`. `index`
 *  is the open one, or -1. (The parent is read from the DOM, not passed as a
 *  ref: a parent's ref is still empty when a child's layout effect runs.) */
export default function GooeyNav({ index, items }: { index: number; items: readonly GooItem[] }) {
  const holder = useRef<HTMLSpanElement | null>(null);
  const over = useRef<HTMLSpanElement | null>(null);
  const wanted = useRef(index);
  wanted.current = index;

  useIsoLayoutEffect(() => {
    const hold = holder.current;
    const top = over.current;
    const bar = hold?.parentElement;
    if (!bar || !hold || !top) return;
    // the bar is a row only from 861px; below it the links are the drawer
    const wide = window.matchMedia("(min-width: 861px)");
    let stop: (() => void) | null = null;
    const sync = () => {
      if (wide.matches && !stop) stop = run(bar, hold, top, wanted);
      else if (!wide.matches && stop) {
        stop();
        stop = null;
        carry = null;
      }
    };
    sync();
    wide.addEventListener("change", sync);
    return () => {
      wide.removeEventListener("change", sync);
      stop?.();
    };
  }, [items.length]);

  useEffect(() => {
    engine?.go(index);
  }, [index]);

  return (
    <>
      {/* the shared canvas is put in here by hand; React keeps no children in it */}
      <span ref={holder} className="ap-goo__canvas" aria-hidden="true" />
      {/* the same words in the on-pill colour, shown only where the liquid is */}
      <span ref={over} className="ap-goo__over" aria-hidden="true">
        {items.map((item) => (
          <span key={item.label} className="ap-goo__twin">
            {item.label}
            {item.caret && (
              <svg className="ap-nav__caret" viewBox="0 0 10 10" aria-hidden="true">
                <path d="M1 3l4 4 4-4z" />
              </svg>
            )}
          </span>
        ))}
      </span>
    </>
  );
}
