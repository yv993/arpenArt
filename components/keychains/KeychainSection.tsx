"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import KeychainCard, { keychainPrice } from "./KeychainCard";
import { add, dram, priceText } from "@/lib/cart";
import { flyToCart } from "@/lib/fly";
import { honestLine, isSoldOut, priceTbc } from "@/lib/content";
import type { Keychain, KeychainWall } from "@/types/keychain";

// ============================================================================
// THE KEYCHAIN SHOWROOM — the whole line on one endless wall, on paper.
//
// Fifth pass (client, change.pdf p6, 2026-09-21, with a screenshot of the
// hooked keychains from the 1 September site: «these previous hangers looked
// better, neutral — can't we bring them back, but plain, with a light
// background? this colour», pointing at the page's cream). So this is the
// third pass again — the carousel of 2026-08-31 — restored from this file's
// own history, and the walnut board that replaced it on 2026-09-01 is gone
// (HangingKeychainDisplay.tsx deleted with its wood photographs). What
// changed since that carousel last shipped is only the ground: the dark room
// became the page's paper on 2026-09-15 (keychains.css), and the hooks, the
// arrows and the pill are re-coloured for it.
//
// THE WRAP is the standard doubled-track marquee: the track renders the line
// TWICE, total width W = half the track's scrollWidth, and the offset lives
// in ((off % W) + W) % W — translate by −off and the second copy always
// covers the seam. The copies are `ghost` cards: identical pixels,
// aria-hidden with untabbable buttons, because a screen reader must meet
// each keychain once.
//
// TWO GESTURES SHARE THE WALL, split by TARGET, not by axis: a drag that
// starts ON a keychain turns that keychain (KeychainCard owns it, and its
// pointer-capture keeps it); a drag that starts on the wall between them
// slides the row, with velocity carrying it after release. The arrows do the
// same slide for anyone who does not find the drag — and they are real
// buttons, so the carousel works from a keyboard.
//
// live=false (phone, reduced motion, no JS): no transform, no arrows — the
// track is an ordinary overflow-x rail the thumb scrolls natively, ghosts
// display:none, and the rack below remains the comfortable surface.
//
// THE PRICE IS READ, NOT TYPED: keychainPrice() comes from `categories` in
// lib/content.ts (1,500 ֏ on her 2026-09-21 list), the same number the cart
// and /api/order use.
// ============================================================================

const GATE = "(min-width: 861px) and (hover: hover) and (prefers-reduced-motion: no-preference)";

export default function KeychainSection({
  items,
  wall,
  heading = "h2",
}: {
  items: Keychain[];
  wall: KeychainWall;
  /** the page decides whether this block carries its h1 */
  heading?: "h1" | "h2";
}) {
  const [live, setLive] = useState(false);
  const [added, setAdded] = useState<string | null>(null);
  const addedTimer = useRef(0);

  const track = useRef<HTMLUListElement>(null);
  const half = useRef(1); // width of ONE copy of the line
  const off = useRef(0); // current scroll of the circle, px
  const vel = useRef(0); // px/ms, smoothed, for the throw
  const lastX = useRef(0);
  const lastT = useRef(0);
  const sliding = useRef(false);

  useEffect(() => {
    // no `(scripting: enabled)` here — inside a running effect it is a
    // tautology, and on browsers that predate the `scripting` media feature
    // (Safari <17, Chrome <120) the unknown query parses to `not all` and
    // would switch the live layer off for exactly the users it was meant to
    // serve. The feature's real home is CSS, where a no-JS visitor needs the
    // fallback. (This note lived in MagnetFridge.tsx until its own gate left
    // with the fridge on 2026-10-12.)
    if (typeof window === "undefined") return;
    if (!window.matchMedia(GATE).matches) return;
    setLive(true);
  }, []);

  useEffect(() => () => window.clearTimeout(addedTimer.current), []);

  const paint = useCallback(() => {
    const el = track.current;
    if (!el) return;
    const W = half.current;
    off.current = ((off.current % W) + W) % W;
    el.style.transform = `translate3d(${-off.current}px, 0, 0)`;
  }, []);

  // measure one copy's width — after mount and again on resize. The images
  // carry width/height attributes, so layout is right before they decode.
  useEffect(() => {
    if (!live) return;
    const el = track.current;
    if (!el) return;
    const measure = () => {
      half.current = Math.max(1, el.scrollWidth / 2);
      paint();
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [live, paint]);

  /** one keychain's slot: a copy's width over the number of keychains */
  const step = () => half.current / Math.max(1, items.length);

  const glide = (delta: number) => {
    const p = { v: off.current };
    gsap.killTweensOf(track.current!, "x"); // never two glides at once
    gsap.to(p, {
      v: off.current + delta,
      duration: 0.55,
      ease: "power3.out",
      onUpdate: () => {
        off.current = p.v;
        paint();
      },
    });
  };

  // ---- sliding the wall (background drag) ---------------------------------
  const wallDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!live) return;
    // a press on a keychain belongs to that keychain's own turn; a press on
    // a button belongs to the button
    if ((e.target as HTMLElement).closest(".ap-kc__hang, button, a")) return;
    sliding.current = true;
    lastX.current = e.clientX;
    lastT.current = e.timeStamp;
    vel.current = 0;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const wallMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!sliding.current) return;
    const dx = e.clientX - lastX.current;
    const dt = Math.max(1, e.timeStamp - lastT.current);
    // the wall follows the hand: content moves WITH the pointer
    off.current -= dx;
    vel.current = vel.current * 0.7 + (-dx / dt) * 0.3;
    lastX.current = e.clientX;
    lastT.current = e.timeStamp;
    paint();
  };
  const wallUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!sliding.current) return;
    sliding.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    // the throw: carry the release velocity out over ~0.9s
    glide(vel.current * 420);
  };

  const H = heading;

  const rackBuy = (id: string, from: HTMLElement) => {
    // add() refuses a sold-out piece (lib/cart.ts) — no flight, no "Added"
    if (!add("keychains", id, 1)) return;
    flyToCart(from.closest("li")?.querySelector("img"));
    setAdded(id);
    window.clearTimeout(addedTimer.current);
    addedTimer.current = window.setTimeout(() => setAdded((p) => (p === id ? null : p)), 2600);
  };

  return (
    <section className="ap-kc" data-live={live || undefined} aria-labelledby="ap-kc-title">
      {/* the room — the page's own paper now. Purely decorative, so it is
          drawn in CSS and announced to nobody. */}
      <div className="ap-kc__room" aria-hidden />

      <div className="ap-kc__head">
        {/* no kicker since 2026-10-12 (client, change 4.pdf p7: «(ON YOUR
            KEYS)» circled, «հանենք սա») — the title opens the head */}
        <H className="ap-h2 ap-kc__title" id="ap-kc-title" data-tfx="rise">
          {wall.title}
        </H>
        {wall.copy.map((t) => (
          <p className="ap-lede" key={t}>
            {t}
          </p>
        ))}
        <p className="ap-kc__from">
          {keychainPrice() === null ? (
            priceTbc
          ) : (
            <>
              <strong>{dram(keychainPrice() as number)}</strong> each
            </>
          )}
        </p>
        <p className="ap-honest">{honestLine}</p>
      </div>

      {/* ---- the endless wall --------------------------------------------- */}
      <div
        className="ap-kc__rail"
        onPointerDown={wallDown}
        onPointerMove={wallMove}
        onPointerUp={wallUp}
        onPointerCancel={wallUp}
      >
        <ul className="ap-kc__track" ref={track}>
          {/* `idx`: only the first three — the cards in view on arrival —
              ask for high fetch priority (KeychainCard.tsx, 2026-10-05) */}
          {items.map((k, i) => (
            <KeychainCard key={k.id} item={k} wall={wall} live={live} idx={i} />
          ))}
          {/* the wrap copy — the circle's other half, pixels only */}
          {items.map((k, i) => (
            <KeychainCard key={`g-${k.id}`} item={k} wall={wall} live={live} ghost idx={items.length + i} />
          ))}
        </ul>
        {live && (
          <>
            <button
              type="button"
              className="ap-kc__arrow ap-kc__arrow--prev"
              aria-label="Slide the keychains back — the circle turns right"
              onClick={() => glide(-step() * 2)}
            >
              ‹
            </button>
            <button
              type="button"
              className="ap-kc__arrow ap-kc__arrow--next"
              aria-label="Slide to the next keychains — they come in from the right"
              onClick={() => glide(step() * 2)}
            >
              ›
            </button>
          </>
        )}
      </div>
      {live && <p className="ap-kc__hint">{wall.grab}</p>}

      {/* ---- the rack: the line again as light cards, the plain surface --- */}
      <ul className="ap-kc__rack">
        {items.map((k) => {
          // SOLD OUT (readiness #25, 2026-11-01) — the same rule as the
          // wall's own button (KeychainCard): «Sold out», disabled
          const sold = isSoldOut("keychains", k.id);
          return (
            <li key={k.id} className="ap-kc__rackcell">
              <img src={k.thumb} alt={`${k.title} — acrylic keychain by Arpine Baroyan`} width={k.w} height={k.h} loading="lazy" decoding="async" />
              {/* the keychain in the name, after the visible words, as on the
                  wall's own buttons (2026-10-05).
                  AND ITS PRICE, read off the line under it (2026-10-05 repair,
                  MICROCOPY, screen readers only). The wall and the rack are the
                  same 24 keychains, so a screen reader's list of buttons held
                  every «Add to cart: Keychain no. 01» twice — 48 names, 24
                  distinct, at 390 and at 1440 — with nothing to say which was
                  which. The rack's button now carries the price its own card
                  prints («Keychain no. 01 · 1,500 ֏»), so each of the 48 names
                  is unique and the visible label still begins the name. No new
                  words: only what the page already shows. (The card's own
                  caption no longer repeats the price — look review,
                  2026-11-21: it is said once in the head and under every
                  card on the wall, and the rack printed it a third time.) */}
              <button
                type="button"
                className="ap-kc__rackadd"
                onClick={(e) => rackBuy(k.id, e.currentTarget)}
                disabled={sold}
                data-sold={sold || undefined}
              >
                {sold ? "Sold out" : wall.add}
                <span className="ap-sr">
                  : {k.title}, {priceText(keychainPrice(k.id))}
                </span>
              </button>
              <p className="ap-kc__rackname">{k.title}</p>
              <p className="ap-kc__added" role="status">
                {added === k.id ? wall.added : ""}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
