"use client";

import { useCallback, useEffect, useRef } from "react";
import { loopTab } from "@/lib/tabLoop";

// ============================================================================
// THE READING PANEL — a long text read on its own (look review, 2026-11-21).
//
// On desktop /stories the full interview (19 paragraphs, in Armenian) opened
// INSIDE its sheet as a scrolling well capped at 30svh, so each sheet stayed
// one screen: 270px holding 2,055px of text at 1440×900, 216px holding 1,852px
// at 1280×720, in 14–15.75px type. A text that long needs a page of its own.
// This is that page: one column of ~66ch at 17px in ink, its own scroll,
// above the stack. It is the house's dialog in every behaviour (PhotoLightbox):
// focus goes to Close on open and back to the opener on close, Escape and a
// press on the bare ground close it, Tab stays inside (lib/tabLoop.ts), and
// the page behind does not scroll. Phones never see it: the stack does not
// run there, and the interview opens in the flowing column as before.
// ============================================================================

export default function ReadingPanel({
  title,
  label,
  lang,
  paragraphs,
  credit,
  opener,
  onClose,
}: {
  /** the story's title, the panel's heading */
  title: string;
  /** what the opener says («Read the full interview (in Armenian)») */
  label: string;
  lang: string;
  paragraphs: string[];
  credit: string;
  /** what had focus before this opened — it gets it back */
  opener?: HTMLElement | null;
  onClose: () => void;
}) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  /** whether the press in flight BEGAN on the bare ground */
  const groundPress = useRef(false);

  const close = useCallback(() => {
    onClose();
    // only while the opener is still in the page: focusing a detached one
    // drops focus onto <body>
    if (opener?.isConnected) opener.focus();
  }, [onClose, opener]);

  // open-once work, apart from the key wiring (PhotoLightbox's note)
  useEffect(() => {
    closeRef.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      loopTab(e, rootRef.current);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);

  return (
    <div
      ref={rootRef}
      className="ap-read"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ap-read-title"
      onPointerDown={(e) => {
        groundPress.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (groundPress.current && e.target === e.currentTarget) close();
        groundPress.current = false;
      }}
    >
      <article className="ap-read__sheet">
        <header className="ap-read__head">
          <div>
            <p className="ap-read__label">{label}</p>
            <h2 className="ap-read__title" id="ap-read-title">
              {title}
            </h2>
          </div>
          <button ref={closeRef} type="button" className="ap-read__x" onClick={close} aria-label="Close">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 18L18 6M6 6l12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </header>
        {/* the scrolling text is a stop of its own, so a keyboard can scroll it */}
        <div className="ap-read__body" lang={lang} tabIndex={0} aria-label={title}>
          {paragraphs.map((p) => (
            <p key={p.slice(0, 40)}>{p}</p>
          ))}
          <p className="ap-read__credit">{credit}</p>
        </div>
      </article>
    </div>
  );
}
