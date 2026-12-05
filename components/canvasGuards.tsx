"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useFrame, useThree, type CanvasProps } from "@react-three/fiber";
import * as THREE from "three";

// ============================================================================
// WHAT EVERY 3D SCENE ON THIS SITE NEEDS AROUND IT.
//
// This file imports three, so only a scene's own lazy chunk may import it
// (FloatShopCanvas, GlobeCanvas, ArmeniaMap, KeychainStage), never a
// component that ships with a page.
// ============================================================================

/** Draws on every frame while the canvas is on screen, or within 200px of it,
 *  and not at all otherwise. For a Canvas with frameloop="demand" and
 *  resize={{ scroll: false }}: by default fiber measures its place again each
 *  time scrolling stops, and every measure draws a frame, seen or not.
 *
 *  Not by switching `frameloop` between "always" and "never": every switch
 *  sets fiber's clock back to 0. On "demand" the clock runs on through the
 *  pause instead, so motion that must not jump when drawing resumes keeps its
 *  own time, a sum of clamped deltas, and never reads clock.elapsedTime. */
export function RunWhileVisible() {
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  const near = useRef(false);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") {
      near.current = true;
      invalidate();
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        // several can arrive at once; the last one is the newest
        near.current = entries[entries.length - 1].isIntersecting;
        if (near.current) invalidate();
      },
      { rootMargin: "200px 0px" },
    );
    io.observe(gl.domElement);
    return () => io.disconnect();
  }, [gl, invalidate]);

  // asked for inside a frame, this books exactly one more
  useFrame(() => {
    if (near.current) invalidate();
  });
  return null;
}

/** How long a lost context may take to come back before the page stops
 *  waiting for it. After a real crash of the browser's graphics process it
 *  took 1.1 seconds on the laptop this was measured on. */
const WAIT = 3000;

/** Calls `onGone` when the browser has taken this canvas's WebGL context and
 *  not given it back. three keeps the context restorable and rebuilds itself
 *  when it returns, but nothing redraws an idle canvas then, and nothing at
 *  all happens when it never returns: the canvas just stays empty.
 *
 *  The wait runs only while the tab is visible, because a browser may hold a
 *  hidden tab's context back until the visitor returns. fiber drops a context
 *  on purpose when a Canvas unmounts; these listeners are gone by then. */
export function ContextGuard({ onGone }: { onGone: () => void }) {
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  const gone = useRef(onGone);
  useLayoutEffect(() => {
    gone.current = onGone;
  });

  useEffect(() => {
    const el = gl.domElement;
    const lost = () => gl.getContext().isContextLost();
    let timer = 0;
    const wait = () => {
      window.clearTimeout(timer);
      if (document.hidden || !lost()) return;
      timer = window.setTimeout(() => {
        if (lost()) gone.current();
      }, WAIT);
    };
    const back = () => {
      window.clearTimeout(timer);
      invalidate();
    };
    el.addEventListener("webglcontextlost", wait);
    el.addEventListener("webglcontextrestored", back);
    document.addEventListener("visibilitychange", wait);
    wait(); // it may have gone before this effect ran
    return () => {
      window.clearTimeout(timer);
      el.removeEventListener("webglcontextlost", wait);
      el.removeEventListener("webglcontextrestored", back);
      document.removeEventListener("visibilitychange", wait);
    };
  }, [gl, invalidate]);

  return null;
}

/** Goes up by one each time the browser gives this canvas's context back.
 *  Use it as the `key` of anything that paints its own textures on 2D
 *  canvases. A graphics crash wipes those too, so after one the dots and her
 *  seven words came back blank; a remount paints them again. Pictures loaded
 *  from files need nothing. (WEBGL_lose_context takes only the WebGL context,
 *  so it cannot show this: test with CDP's Browser.crashGpuProcess.) */
export function useContextLife() {
  const gl = useThree((s) => s.gl);
  const [life, setLife] = useState(0);
  useEffect(() => {
    const el = gl.domElement;
    const back = () => setLife((n) => n + 1);
    el.addEventListener("webglcontextrestored", back);
    return () => el.removeEventListener("webglcontextrestored", back);
  }, [gl]);
  return life;
}

/** The Canvas's `gl`, for a browser that refuses to make the context at all.
 *  three throws then, and fiber 9.1 makes its renderer inside a promise that
 *  nothing catches, so no error boundary would ever hear of it. Returning a
 *  promise that never settles stops the Canvas there; `onGone` unmounts it. */
export function rendererOr(onGone: () => void): CanvasProps["gl"] {
  return async (defaults) => {
    try {
      return new THREE.WebGLRenderer({ ...defaults, antialias: true, alpha: true });
    } catch {
      onGone();
      return new Promise<never>(() => {});
    }
  };
}

/** Puts the page's cursor back if a scene goes away while the pointer is on
 *  one of its pieces: the pointer-out that would do it never comes. */
export function useCursorReset(over: React.RefObject<boolean>) {
  useEffect(
    () => () => {
      if (over.current) document.body.style.cursor = "";
    },
    [over],
  );
}
