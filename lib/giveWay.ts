// For a 3D scene that gives way to its plain layer while someone is on the
// page. Both are called BEFORE the swap and hand back what to do after it.

/** Keeps what a visitor is reading where it is while a section above it
 *  changes height. Call what this returns as soon as the new layout is in the
 *  DOM (a layout effect), so the page never paints in the wrong place.
 *
 *  It acts only when the section after this one already starts in the upper
 *  half of the window, or above it: the visitor is reading what follows.
 *  Lower than that they are still with the section itself, whose top has not
 *  moved. */
export function holdPlace(section: Element | null | undefined) {
  const next = section?.nextElementSibling;
  const before = next ? next.getBoundingClientRect().top : Infinity;
  return () => {
    if (!next || before > window.innerHeight / 2) return;
    const moved = next.getBoundingClientRect().top - before;
    if (Math.abs(moved) >= 1) window.scrollBy({ top: moved, behavior: "instant" });
  };
}

/** Keeps a keyboard reader's place when what holds their focus is about to go.
 *  Null when it is not in there; otherwise call it, after the swap, with what
 *  should take the focus. The page scrolls to that only if the old focus was
 *  on screen: someone who pressed a button there and then scrolled on is not
 *  pulled back to it. */
export function holdFocus(going: Element | null | undefined) {
  const at = document.activeElement;
  if (!at || !going?.contains(at)) return null;
  const r = at.getBoundingClientRect();
  const seen = r.bottom > 0 && r.top < window.innerHeight;
  return (to: HTMLElement | null | undefined) => to?.focus({ preventScroll: !seen });
}
