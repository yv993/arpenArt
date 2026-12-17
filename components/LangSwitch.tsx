"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LANG_CODES, LANG_NAMES, LANGS, langOf, versionsOf } from "@/lib/langs";

const ALL = ["en", ...LANGS] as const;

// THE LANGUAGE SWITCH IN THE BAR (owner, 2026-12-17: «add button for
// language»). Each language links to THIS page in that language, or to that
// language's home page when the page has no twin (lib/langs.ts).
//
// Desktop: a globe and the current language's code; a press opens the list
// under it. Escape, a press outside, or focus leaving closes it, as the shop
// list does (Chrome.tsx). Phone drawer: the button goes and the three names
// stand in a row of their own (shop.css). Without scripts the list opens on
// hover and on focus, and the links are plain links either way.
export default function LangSwitch() {
  const path = usePathname() ?? "/";
  const lang = langOf(path);
  const to = versionsOf(path);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement | null>(null);
  const btn = useRef<HTMLButtonElement | null>(null);

  useEffect(() => setOpen(false), [path]);

  useEffect(() => {
    if (!open) return;
    const el = box.current;
    const phone = window.matchMedia("(max-width: 860px)");
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || document.querySelector('[aria-modal="true"]')) return;
      setOpen(false);
      btn.current?.focus();
    };
    const onDown = (e: PointerEvent) => {
      if (e.target instanceof Node && el?.contains(e.target)) return;
      setOpen(false);
    };
    // null = focus left the document (another app, the address bar): stay open
    const onFocusOut = (e: FocusEvent) => {
      const next = e.relatedTarget;
      if (!(next instanceof Node) || el?.contains(next)) return;
      setOpen(false);
    };
    // the phone drawer shows the list by itself; the button is gone there
    const onNarrow = () => {
      if (phone.matches) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    el?.addEventListener("focusout", onFocusOut);
    phone.addEventListener("change", onNarrow);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
      el?.removeEventListener("focusout", onFocusOut);
      phone.removeEventListener("change", onNarrow);
    };
  }, [open]);

  return (
    <div className="ap-nav__lang" ref={box} data-open={open || undefined}>
      <button
        ref={btn}
        type="button"
        className="ap-nav__langbtn"
        aria-expanded={open}
        aria-controls="ap-langs"
        title="Language · Լեզու · Язык"
        onClick={() => setOpen((v) => !v)}
      >
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <circle cx="12" cy="12" r="9.2" />
          <path d="M2.8 12h18.4M12 2.8c2.5 2.6 3.8 5.7 3.8 9.2s-1.3 6.6-3.8 9.2c-2.5-2.6-3.8-5.7-3.8-9.2S9.5 5.4 12 2.8z" />
        </svg>
        <span className="ap-sr">Language: </span>
        <span lang={lang}>{LANG_CODES[lang]}</span>
      </button>
      <ul className="ap-nav__langs" id="ap-langs" aria-label="Language">
        {ALL.map((l) => (
          <li key={l}>
            <Link
              href={to[l]}
              hrefLang={l}
              lang={l}
              aria-current={l === lang ? "true" : undefined}
              onClick={() => setOpen(false)}
            >
              {LANG_NAMES[l]}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
