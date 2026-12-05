"use client";

import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { ContextGuard, rendererOr } from "./canvasGuards";

// ============================================================================
// A SCARF PRINT ANSWERS THE CURSOR AS CLOTH — /shop/scarves, each of the three
// designs (Vardan, 2026-12-01: «go and do all 3»; on 2026-12-02 «make
// movement with cursor not with scroll»). Its own chunk: everything here
// needs three.js, and ScarfDesigns loads it with next/dynamic on the desktop
// moved layer only, in idle time, after the print itself has painted.
//
// The print is the same file the page already shows, and at rest it lies
// flat, as it always did. A cursor moving over it lifts the cloth where it
// is, as a hand under silk would, sends soft rings out from that place, and
// leans the whole square a little toward it. Scrolling does nothing to it.
//
// IT ONLY MOVES WHILE THE CURSOR DOES. A moment after the cursor rests or
// leaves, the cloth settles flat by itself, so what a buyer stops to look at
// is always the print as she drew it. Flat is the resting state, and flat is
// NOT drawn here: below a hair of lift the canvas steps aside and the page's
// own <img> is what the buyer looks at, in its own frame, exactly as before.
//
// HER DESIGN IS NOT REDRAWN. The cloth is her print as a texture on a bending
// sheet. The lift is broad and low, so a face under the cursor swells a
// little and is never creased; the light only darkens or lifts a slope
// (0.64..1.14 of the file's own colour), and there is no shine. No
// photograph is replaced: the three photographs of the real scarf stay
// beside it.
//
// It follows the 3D rules the other scenes follow (canvasGuards.tsx): draws
// only while the cloth is moving, shows the page's own picture the moment the
// browser takes the context away, and gives up for good (`onGone`) if the
// context is refused or not returned. A finger never starts it: the gate
// asks for a pointer that can hover, and touch events are ignored.
// ============================================================================

/** How far the canvas reaches past the print on every side, as a part of the
 *  print's width, so a fold has room. depth.css `.ap-cloth` keeps the same
 *  number (inset: -18%). */
const BLEED = 0.18;
const FOV = 30;
/** the print's frame has 14px corners (shop.css `.ap-sd__art`) */
const CORNER = 14;
/** below this much fold the page's own picture is shown instead */
const FLAT = 0.004;
/** how long the cursor must rest before the cloth starts to settle, ms: long
 *  enough that the small pauses of a moving hand do not make it flicker */
const STILL = 420;
/** how fast the cloth comes up under a moving cursor, and how gently it settles, per second */
const RISE = 9;
const FALL = 3.6;
/** how closely the lifted place keeps up with the cursor, per second */
const FOLLOW = 10;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

function Cloth({ fig, img }: { fig: HTMLElement; img: HTMLImageElement }) {
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  const mesh = useRef<THREE.Mesh>(null);
  /** where the cursor is on the print, -1..1 each way with 1 at the right and
   *  at the top, and the place the lift has reached on its way there */
  const aim = useRef({ x: 0, y: 0 });
  const at = useRef({ x: 0, y: 0 });
  /** when the cursor last moved over the print (0: it is not on it), how far
   *  the cloth is lifted now, and the rings' own clock, which only runs while
   *  the cloth is up */
  const moved = useRef(0);
  const fold = useRef(0);
  const clock = useRef(0);
  const last = useRef(0);
  const drawn = useRef({ a: -1, t: -1, x: 0, y: 0 });
  const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);

  const tex = useMemo(() => {
    const t = new THREE.Texture(img);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = gl.capabilities.getMaxAnisotropy();
    t.needsUpdate = true;
    return t;
  }, [img, gl]);
  const geo = useMemo(() => new THREE.PlaneGeometry(2, 2 / aspect, 96, 96), [aspect]);
  const rest = useMemo(() => Float32Array.from(geo.attributes.position.array as Float32Array), [geo]);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        transparent: true,
        uniforms: { map: { value: tex }, uR: { value: 0.02 }, uAspect: { value: aspect } },
        vertexShader: /* glsl */ `
          varying vec2 vUv; varying vec3 vN;
          void main() { vUv = uv; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `
          uniform sampler2D map; uniform float uR; uniform float uAspect;
          varying vec2 vUv; varying vec3 vN;
          void main() {
            // the frame's rounded corners, so the cloth and the page's own picture change over without a step
            vec2 s = vec2(1.0, 1.0 / uAspect);
            vec2 q = abs((vUv - 0.5) * s) - (0.5 * s - uR);
            float d = length(max(q, 0.0)) - uR;
            float edge = max(fwidth(d), 1e-5);
            float alpha = 1.0 - smoothstep(-edge, 0.0, d);
            if (alpha <= 0.0) discard;
            vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
            vec3 l = normalize(vec3(-0.55, 0.65, 0.75));
            // the light only leans on her colours: flat, shade is exactly 1
            float shade = clamp(1.0 + 0.8 * (dot(n, l) - l.z), 0.64, 1.14);
            gl_FragColor = vec4(texture2D(map, vUv).rgb * shade, alpha);
            #include <colorspace_fragment>
          }`,
      }),
    [tex, aspect],
  );
  useEffect(
    () => () => {
      tex.dispose();
      geo.dispose();
      mat.dispose();
    },
    [tex, geo, mat],
  );

  // the print fills exactly its own frame inside the wider canvas
  useEffect(() => {
    const view = size.width / Math.max(1, size.height);
    camera.position.z = (1 + 2 * BLEED) / view / Math.tan((FOV * Math.PI) / 360);
    camera.updateProjectionMatrix();
    mat.uniforms.uR.value = CORNER / Math.max(1, size.width / (1 + 2 * BLEED));
    drawn.current.a = -1;
    invalidate();
  }, [size, camera, mat, invalidate]);

  // The cursor is read from the frame itself, which stays in place and stays
  // hit-testable while its picture is swapped for the cloth (the canvas takes
  // no pointer events at all: depth.css).
  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const r = fig.getBoundingClientRect();
      if (!r.width || !r.height) return;
      aim.current = {
        x: clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1),
        y: clamp(1 - ((e.clientY - r.top) / r.height) * 2, -1, 1),
      };
      // a cloth lying flat rises where the cursor IS, not where it last was
      if (!fold.current) at.current = { ...aim.current };
      moved.current = performance.now();
      invalidate();
    };
    const leave = () => {
      moved.current = 0;
      invalidate();
    };
    fig.addEventListener("pointermove", move);
    fig.addEventListener("pointerleave", leave);
    return () => {
      fig.removeEventListener("pointermove", move);
      fig.removeEventListener("pointerleave", leave);
    };
  }, [fig, invalidate]);

  // The moment the browser takes the context, the page's own picture is back;
  // a returned context draws again and the cloth takes over as before.
  useEffect(() => {
    const el = gl.domElement;
    const lost = () => delete fig.dataset.cloth;
    const back = () => {
      drawn.current.a = -1;
      invalidate();
    };
    el.addEventListener("webglcontextlost", lost);
    el.addEventListener("webglcontextrestored", back);
    return () => {
      el.removeEventListener("webglcontextlost", lost);
      el.removeEventListener("webglcontextrestored", back);
    };
  }, [gl, fig, invalidate]);

  useFrame(() => {
    const m = mesh.current;
    if (!m) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - (last.current || now)) / 1000));
    last.current = now;
    // up while the cursor is moving over the print; once it has rested for
    // STILL, or left, the lift it should have is none
    const moving = moved.current > 0 && now - moved.current < STILL;
    const want = moving ? 1 : 0;
    fold.current += (want - fold.current) * (1 - Math.exp(-dt * (want > fold.current ? RISE : FALL)));
    if (Math.abs(want - fold.current) < 0.0015) fold.current = want;
    const k = 1 - Math.exp(-dt * FOLLOW);
    at.current.x += (aim.current.x - at.current.x) * k;
    at.current.y += (aim.current.y - at.current.y) * k;
    if (fold.current > 0) clock.current += dt;
    // asked for inside a frame, this books exactly one more: the loop runs
    // while the cloth is coming up, following or settling, and sleeps when it lies flat
    if (moving || fold.current !== want) invalidate();
    const a = fold.current;
    const t = clock.current;
    const px = at.current.x;
    const py = at.current.y;
    const d = drawn.current;
    if (a === d.a && t === d.t && px === d.x && py === d.y) return;
    drawn.current = { a, t, x: px, y: py };

    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const u = rest[i * 3];
      const v = rest[i * 3 + 1] * aspect; // -1 at the foot .. 1 at the top
      const dx = u - px;
      const dy = v - py;
      const r2 = dx * dx + dy * dy;
      const r = Math.sqrt(r2);
      // a broad lift under the cursor, and rings running out from it that die
      // away toward the far edge (measured by eye: half these numbers could
      // not be told from the flat print)
      const z = a * (0.33 * Math.exp(-r2 / 0.3) + 0.085 * Math.sin(7.4 * r - 5.2 * t) * Math.exp(-r / 0.95));
      // the cloth gathers a little toward the lifted place
      const g = a * 0.075 * Math.exp(-r2 / 0.5);
      pos.setXYZ(i, u - dx * g, (v - dy * g) / aspect, z);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    // the square leans a little toward the cursor: that side comes forward
    m.rotation.set(0.17 * a * py, -0.23 * a * px, 0);

    // flat is the page's own picture; anything else is the cloth
    if (a > FLAT && !gl.getContext().isContextLost()) fig.dataset.cloth = "on";
    else delete fig.dataset.cloth;
  });

  return <mesh ref={mesh} geometry={geo} material={mat} />;
}

export default function ScarfCloth({ fig, img, onGone }: { fig: HTMLElement; img: HTMLImageElement; onGone: () => void }) {
  // whatever happens to the scene, the page's own picture is never left hidden
  useEffect(() => () => void delete fig.dataset.cloth, [fig]);
  return (
    <div className="ap-cloth" aria-hidden="true">
      {/* pointer-events: fiber's Canvas sets `auto` inline on its own wrapper,
          which would beat .ap-cloth's `none`: the 18% bleed then swallowed
          clicks on the Style chips, the thumbnails and Add to cart while the
          print was folded. Nothing in this scene is pressed, so it is off. */}
      <Canvas
        frameloop="demand"
        resize={{ scroll: false }}
        dpr={[1, 1.5]}
        style={{ pointerEvents: "none" }}
        camera={{ fov: FOV, near: 0.1, far: 40, position: [0, 0, 6] }}
        gl={rendererOr(onGone)}
      >
        <ContextGuard onGone={onGone} />
        <Cloth fig={fig} img={img} />
      </Canvas>
    </div>
  );
}
