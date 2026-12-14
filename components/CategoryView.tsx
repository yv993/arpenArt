"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { add } from "@/lib/cart";
import { flyToCart } from "@/lib/fly";
import { PICK_ART } from "@/lib/pickArt";
import { isSoldOut, ordering, withheldArt, type Category } from "@/lib/content";
import artworks from "@/lib/artworks.json";
import products from "@/lib/products.json";
import CardPrint, { type Quad } from "./CardPrint";
import { artThumbSet, artXs } from "@/lib/thumbs";

type Art = {
  id: string;
  src: string;
  thumb: string;
  w: number;
  h: number;
  avg: string;
  /** the A6 print scans and the photograph of the printed card. 54 of the 57
   *  have them — 23, 25 and 34 came with no folder in her delivery — so every
   *  consumer has to treat them as optional rather than assume the set. */
  back?: string;
  mock?: string;
  mockW?: number;
  mockH?: number;
  /** her published words about the picture, where she wrote some */
  text?: string;
};
type Shot = { id: string; src: string; thumb: string; w: number; h: number; alpha: boolean; avg: string };
const ART = artworks as Art[];
const P = products as Record<string, Shot[]>;

/** EVERY PHOTOGRAPH THAT CAN CARRY THE PRINT, not just one.
 *
 *  The postcards are a whole roll of styled scenes, and the buyer expects the
 *  picture they chose to appear in WHICHEVER of them they are looking at
 *  (client 2026-08-12), with the photograph staying put. So the print is
 *  described per shot — and by four corners rather than a rectangle, because
 *  a card may be square on, rotated on a table, or receding with real
 *  perspective.
 *  (The mug, the plate and the puzzle had a blank photograph and one print
 *  box each, the mug's cylinder projection among them. They left with their
 *  lines — change 5.pdf p3, 2026-11-04 — and so did that machinery.) */
type CardMock = {
  kind: "card";
  photo: [number, number];
  cards: CardShot[];
};

type CardShot = {
  /** index into the category's product photographs */
  at: number;
  /** EVERY card in the photograph, BACK TO FRONT, each as four corners in
   *  PHOTO pixels clockwise from the artwork's top-left — measured on the
   *  photograph, outer edge, never guessed.
   *
   *  Back to front matters: five of these scenes were styled with a second
   *  card beside or behind the first, and where they overlap the nearer
   *  card's print has to land last or it would be painted over. */
  quads: Quad[];
  /** the photograph's own pixel size, which the quads are expressed in */
  photo: [number, number];
  /** an RGBA cut-out of whatever lies in FRONT of the cards in that
   *  photograph — a petal, a leaf, the lip of a pocket — laid back over the
   *  print so the scene keeps its depth */
  front?: string;
};

/** Every postcard photograph the print can be laid into, with the card's four
 *  corners measured on that photograph. Filled from a per-photo measuring
 *  pass — each quad was confirmed by painting it over the photo and looking
 *  at it, never by arithmetic alone. */
const CARD_SHOTS: CardShot[] = [
  // 0 — upright against the wall, a torn-edge ceramic vessel leaning over the
  // card's lower-left corner. Quad's own ratio came out 1.415 against A6's
  // 1.414, which is a good sign the corners are honest.
  {
    at: 0,
    quads: [
      [
        [533.5, 814.6],
        [914.8, 817],
        [914.8, 1355],
        [532, 1355],
      ],
    ],
    photo: [1280, 1600],
    front: "/products/postcards-01-front.webp",
  },
  // 1 — on the white podium, very slight keystone. The card's right side is
  // bordered by its own cast shadow: the quad stops short of it deliberately.
  {
    at: 1,
    quads: [
      [
        [431.5, 536],
        [764, 540],
        [757, 1032],
        [428.5, 1028],
      ],
    ],
    photo: [1280, 1600],
  },
  // 2 — the stone and tulip scene, ~0.5deg of in-plane rotation. A red petal
  // rides over the bottom-right corner and is cut out to stay in front.
  {
    at: 2,
    quads: [
      [
        [681.7, 940.1],
        [964.1, 942.7],
        [960.9, 1367.4],
        [676.3, 1365],
      ],
    ],
    photo: [1280, 1600],
    front: "/products/postcards-03-front.webp",
  },
  // 3 — lying flat and rotated, scattered petals. Real perspective.
  {
    at: 3,
    quads: [
      [
        [477.5, 362.8],
        [933.4, 467.6],
        [786.9, 1109.8],
        [332.5, 1009.2],
      ],
    ],
    photo: [1280, 1600],
  },
  // 4 — TWO cards on grass, tilted away from the camera. The right one is
  // listed first because it lies BEHIND: its left edge runs under the front
  // card, so the front card's print has to land after it.
  {
    at: 4,
    quads: [
      [
        [763.6, 240.6],
        [1256.1, 181],
        [1333, 865],
        [861.2, 920.8],
      ],
      [
        [361.3, 140.8],
        [849.2, 211.9],
        [746.6, 899.6],
        [258.2, 828.5],
      ],
    ],
    photo: [1600, 1067],
  },
  // 5 — leaning on the cloth, the strongest perspective in the roll, with a
  // smaller card propped against the bowl beside it
  {
    at: 5,
    quads: [
      [
        [675.1, 928.4],
        [944.4, 991.8],
        [851.4, 1351.7],
        [558.7, 1279.6],
      ],
      [
        [326, 506],
        [763, 594],
        [577, 1149],
        [83, 1030],
      ],
    ],
    photo: [1067, 1600],
  },
  // 6 — beside the kraft envelope, rotated ~7deg. THE CARD IS PHYSICALLY
  // BOWED: its right edge curves inward ~12px at mid-height and its left
  // bulges ~10px, so no straight-edged quad can trace it. The quad below is
  // therefore the smallest one that CONTAINS the card (original artwork
  // exposed nowhere), and the front plate clips the overhang back to the real
  // silhouette — the plate is load-bearing here, not decoration.
  {
    at: 6,
    quads: [
      [
        [349.5, 226],
        [885, 159.75],
        [1013, 899.25],
        [458, 982.75],
      ],
    ],
    photo: [1600, 1067],
    front: "/products/postcards-07-front.webp",
  },
  // 7 — angled on the blue ground beside the envelope. THE CARD LIES
  // LANDSCAPE here and the illustrations are portrait, so this is one of the
  // two scenes where the print is a centred crop rather than the whole
  // picture — see CardPrint on why stretching it instead was wrong.
  // TWO EXTRAS in this scene (client 2026-08-13): the photographed card
  // wears an ornamental frame the client wants KEPT — the front plate is
  // that frame cut from the photo, laid back over the print so the chosen
  // picture sits INSIDE it — and the little illustrated STAMP on the
  // envelope card is a print surface of its own, so the stamp changes with
  // the choice too.
  {
    at: 7,
    quads: [
      [
        [768.1, 564],
        [1247.4, 722.7],
        [1133.4, 1048.1],
        [638.8, 876.3],
      ],
      [
        [790, 358],
        [851, 381],
        [823, 455],
        [762, 432],
      ],
    ],
    photo: [1600, 1275],
    front: "/products/postcards-08-front.webp",
  },
  // 8 — tucked into the dungaree pocket: the pocket lip and the denim in
  // front of it are cut out, and the hidden corners are extrapolated from the
  // visible edges so the artwork sits INSIDE the pocket rather than over it
  // The card is a rotated rectangle (~30deg, no real perspective); its lower
  // half is inside the pocket, so the hidden corners are carried down from
  // the measured sides at A6's own ratio rather than invented.
  {
    at: 8,
    quads: [
      [
        [953.1, 238.6],
        [1403.2, 499.2],
        [1038.9, 1137.9],
        [588.7, 877.3],
      ],
    ],
    photo: [1600, 1067],
    front: "/products/postcards-09-front.webp",
  },
  // 9 — the painting scene; the brush and paint pot cross the card, and a
  // second card lies behind it to the right. That one's bottom-left corner is
  // hidden under the front card, so it is carried down from the two edges
  // that ARE visible rather than invented.
  {
    at: 9,
    quads: [
      [
        [769, 87],
        [1236.8, 104.2],
        [1214.3, 744.1],
        [746.5, 727],
      ],
      [
        [362.4, 313.1],
        [832.5, 305.1],
        [842, 964.9],
        [376, 971.9],
      ],
    ],
    photo: [1600, 1067],
    front: "/products/postcards-10-front.webp",
  },
  // 10 — the pair: an addressed card back and, over it, a card lying
  // LANDSCAPE. The back carries no illustration, so there is one print here.
  {
    at: 10,
    quads: [
      [
        [865.1, 258.7],
        [1413.7, 452.6],
        [1283.5, 845.8],
        [729.8, 653.9],
      ],
    ],
    photo: [1600, 1067],
  },
];

const MOCKUPS: Record<string, CardMock> = {
  postcards: {
    // NO BLANK EXISTS, and none is needed: each card is covered edge to edge,
    // and the photograph on screen is whichever shot the buyer is already
    // looking at.
    photo: [1280, 1600],
    kind: "card",
    // OUTER corners, and outer is the word that matters: the first cut took
    // the gradient PEAK on each side, but a peak sits in the MIDDLE of a soft
    // transition, so two pixels of the photographed card stayed visible and
    // read as a dirty border. Every quad below is walked out to the
    // neighbouring material instead, then confirmed by painting it over the
    // photograph and looking at it.
    cards: CARD_SHOTS,
  },
};

/** Categories where the buyer picks which illustration goes on the thing. */
// STICKERS LEFT THIS SET on 2026-08-19. The line stopped being "any one of
// the 57, die-cut" and became six fixed SHEETS, so there is no illustration
// left to choose — /shop/stickers renders StickerFolders instead of this view
// and each folder carries its own buy button.
// TOTES LEFT IT on 2026-10-01 (client, change 3.pdf p5: the choose-an-
// illustration panel under the four bags — «էս մասը մենակ պետք չի, վերևում …
// դրանք հերիք են»). The bags are four fixed items now, each bought from the
// gallery's own window, so /shop/totes renders ToteGallery and this view
// never sees that slug any more.
// CUPS, PLATES AND PUZZLES LEFT IT on 2026-11-04 with their lines (change
// 5.pdf p3), which leaves the postcards.
const CHOOSES_DESIGN = new Set(["postcards"]);


/** THE SPEC ROWS ARE GONE (client, change 4.pdf p3–p11, 2026-10-12). A
 *  `CategorySpec` <dl> — MADE BY / ARTWORK / the category's own rows (paper,
 *  size, material, finish) / PRODUCTION / SHIPPING / RETURNS / PRICES — was
 *  exported from here and rendered under the buy button below and under
 *  every bespoke line's ordering steps, until she circled it on each of the
 *  seven shop pages, the postcards' included (p4: «փոստքարտերի էջից սա
 *  հանենք»). It went with its `.ap-cv__spec` rules and, in content.ts, the
 *  `Category.spec` field, the shared `processSpec` rows and every line's own
 *  rows; the returns wording it carried still stands where it binds, on
 *  /terms, and the ordering flow is OrderingSteps, kept. */

/** The "how ordering works" strip. It lives here but renders on the cart page
 *  too — one component, so the two tellings of the flow can never drift. */
export function OrderingSteps() {
  return (
    <section className="ap-how">
      <h2 className="ap-how__title">{ordering.title}</h2>
      <ol className="ap-how__steps">
        {ordering.steps.map((s) => (
          <li key={s.k}>
            <strong>{s.k}</strong>
            <span>{s.v}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export default function CategoryView({
  cat,
  demoted = false,
}: {
  cat: Category;
  /** true when an <Overture> above already carries the page's h1 — two h1s on
   *  one page is legal HTML and a bad outline */
  demoted?: boolean;
}) {
  const shots = useMemo(() => P[cat.media] ?? [], [cat.media]);
  const [shot, setShot] = useState(0);
  const [art, setArt] = useState<string | null>(null);
  // default to the first option so a variant category can never be added
  // without one — the buyer changes it, they never have to find it
  const [variant, setVariant] = useState<string | undefined>(cat.variants?.options[0]);
  const [added, setAdded] = useState(false);
  /** which face of the CHOSEN illustration is showing — the same three the
   *  cloud viewer offers, so a buyer sees exactly what the home page showed
   *  them (client 2026-08-24). Reset per illustration below, because "Back"
   *  left selected while the picture changes underneath is a face nobody
   *  asked for. */
  const [face, setFace] = useState<"front" | "back" | "mock">("front");
  /** set when Add was pressed before an illustration was chosen */
  const [need, setNeed] = useState(false);

  const picks = CHOOSES_DESIGN.has(cat.slug);
  /** A LIVE MOCKUP. Where the photographs carry measured card corners,
   *  choosing an illustration prints it into the scene rather than only
   *  ticking a box — which is the question a buyer is actually asking. */
  const mock = MOCKUPS[cat.slug];
  /** WHAT THIS LINE ACTUALLY OFFERS. The series is one list for the whole
   *  site, but a line may not sell every picture in it: the client took two
   *  cards out of the postcard catalogue (change 3.pdf p2, 2026-10-01 — see
   *  `withheldArt` in content.ts) while the pictures themselves stay in the
   *  series. Everything below that offers or counts illustrations reads THIS,
   *  never ART directly, so the picker, the default face and the "one of the
   *  N" hint cannot disagree. A line with no entry keeps all of them. */
  const pool = useMemo(() => {
    const out = withheldArt[cat.slug];
    return out ? ART.filter((a) => !out.includes(a.id)) : ART;
  }, [cat.slug]);
  const chosenArt = art ? pool.find((a) => a.id === art) : undefined;

  /** THE OPENED CARD ON A PHONE (Vardan's pick, 2026-11-18): its number, its
   *  neighbours in what this line sells (so 22 steps to 24, past her withdrawn
   *  23) and her words about it. `clipped` says whether the words need «more»:
   *  measured, because how many lines they take depends on the phone. */
  const chosenAt = chosenArt ? pool.indexOf(chosenArt) : -1;
  const prevArt = chosenAt < 0 ? undefined : pool[(chosenAt - 1 + pool.length) % pool.length];
  const nextArt = chosenAt < 0 ? undefined : pool[(chosenAt + 1) % pool.length];
  const [moreOpen, setMoreOpen] = useState(false);
  const [clipped, setClipped] = useState(false);
  const wordsRef = useRef<HTMLParagraphElement | null>(null);
  useEffect(() => {
    const el = wordsRef.current;
    if (!el || moreOpen) return;
    const measure = () => setClipped(el.scrollHeight > el.clientHeight + 1);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [art, moreOpen]);
  const stepTo = (a: Art | undefined) => {
    if (!a) return;
    setArt(a.id);
    setFace("front");
    setMoreOpen(false);
  };
  // A PICTURE CHOSEN FROM ELSEWHERE ON THE PAGE (2026-12-01). PaperTheatre, at
  // the foot of /shop/postcards, sends PICK_ART with its illustration's id.
  // It becomes the buyer's choice exactly as a press in the picker would, and
  // the picker comes back onto the screen with the focus on that picture's
  // button. A picture this line does not sell (`pool`) is ignored.
  // THE SCROLL WAITS FOR THE PANEL (`summoned`, below). Choosing a picture
  // changes this panel's height (27px at 1440, her words arriving). On the
  // moved layer FootReveal answers any change over 24px with
  // ScrollTrigger.refresh(), GSAP's scroll-to-top-and-restore, and that
  // restore swallows a scroll already under way. Measured: asked for in the
  // handler, the page moved 27px and stopped 1,660px short. So the scroll is
  // asked for two frames after the panel has been laid out, and checked once
  // more when a smooth scroll would be over.
  const [summoned, setSummoned] = useState<{ id: string; n: number } | null>(null);
  useEffect(() => {
    if (!picks) return;
    const on = (e: Event) => {
      const a = pool.find((x) => x.id === (e as CustomEvent<string>).detail);
      if (!a) return;
      setArt(a.id);
      setFace("front");
      setMoreOpen(false);
      setNeed(false);
      setSummoned((s) => ({ id: a.id, n: (s?.n ?? 0) + 1 }));
    };
    window.addEventListener(PICK_ART, on);
    return () => window.removeEventListener(PICK_ART, on);
  }, [picks, pool]);
  useEffect(() => {
    if (!summoned) return;
    const box = pickBox.current;
    if (!box) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const seen = () => {
      const r = box.getBoundingClientRect();
      return r.top >= 0 && r.top < window.innerHeight * 0.7;
    };
    let late = 0;
    let f2 = 0;
    const f1 = requestAnimationFrame(() => {
      f2 = requestAnimationFrame(() => {
        // A picker taller than most of the window (a phone's) is shown from
        // its label down. Otherwise the whole panel is, from its breadcrumb:
        // the chosen card, the picker and Add are then on one screen, with
        // nothing of the page above showing under the nav. (depth.css gives
        // both the margin that clears the nav.)
        const tall = box.offsetHeight > window.innerHeight * 0.7;
        const to = (!tall && box.closest<HTMLElement>(".ap-cv")) || box;
        to.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
        const tile = box.querySelector<HTMLButtonElement>(`button[aria-label="Illustration number ${summoned.id}"]`);
        tile?.focus({ preventScroll: true });
        // on a desktop the grid is its own scroll box: bring the tile into it
        // (by the grid's own offset, which does not interrupt the page's scroll)
        const grid = tile?.closest<HTMLElement>(".ap-pick__grid");
        if (tile && grid) grid.scrollTop += tile.getBoundingClientRect().top - grid.getBoundingClientRect().top - 8;
        // a late re-measure (a picture arriving) can still stop it short…
        late = window.setTimeout(() => {
          release();
          if (!seen()) to.scrollIntoView({ behavior: "auto", block: "start" });
        }, 1600);
        HANDS.forEach((n) => window.addEventListener(n, release, { passive: true }));
      });
    });
    // …but never against the visitor: the moment they scroll, tap or press a
    // key themselves, the page is theirs and the late check is dropped
    const HANDS = ["wheel", "touchstart", "keydown", "pointerdown"] as const;
    const release = () => {
      window.clearTimeout(late);
      HANDS.forEach((n) => window.removeEventListener(n, release));
    };
    return () => {
      cancelAnimationFrame(f1);
      cancelAnimationFrame(f2);
      release();
    };
  }, [summoned]);

  /** The chosen card's faces, in the order a buyer wants them: the picture
   *  first, then what is on the back, then the thing itself printed. Built
   *  from what EXISTS — 23, 25 and 34 came with no print folder — so the row
   *  never offers a face that would open nothing. Postcards only: these scans
   *  are postcards, and "Back" under any other line would be a postcard's
   *  reverse shown as if it were that object's. */
  const hero = shots[shot];
  /** THE FRAME IS ALWAYS A POSTCARD (client 2026-08-24: "it must start with
   *  postcard and 3 possible images in below"). The styled scene — the card
   *  propped against a wall with a plant and a stone — is gone from this page
   *  entirely: not the default, not a fourth thumbnail. What a buyer looks at
   *  here is the card itself, three ways.
   *
   *  BEFORE ANYTHING IS PICKED it previews the first illustration, so the page
   *  opens on a postcard rather than on a room. That is a display default and
   *  nothing more — the picker still shows nothing as pressed and Add to cart
   *  still asks for a real choice, which is the rule that has always applied
   *  here: the artwork IS the product, so it is never chosen silently. */
  const faceArt = cat.slug === "postcards" ? (chosenArt ?? pool[0]) : undefined;
  const faceShots = faceArt
    ? ([
        { key: "front" as const, src: faceArt.src, label: `Illustration no. ${faceArt.id}` },
        ...(faceArt.back
          ? [{ key: "back" as const, src: faceArt.back, label: "The back of the card" }]
          : []),
        ...(faceArt.mock
          ? [{ key: "mock" as const, src: faceArt.mock, label: "The card printed, with its envelope" }]
          : []),
      ])
    : [];
  const shownFace = faceShots.find((f) => f.key === face) ?? faceShots[0];
  /** The photograph on screen, when it is one the print can be laid into.
   *  Looked up per shot rather than pinned to one, so the buyer's choice
   *  follows them through the whole roll instead of yanking them to a fixed
   *  photograph (client 2026-08-12: "it must stay"). */
  const cardShot = mock?.cards.find((c) => c.at === shot);
  const onMock = !!cardShot;
  // Every product shot's `thumb` is its -sm.webp sibling, resized to fit a
  // 700px box (verified against all 61 files in the manifest), so the width
  // descriptor below is derived from real pixels, not guessed.
  const heroSmW = hero ? Math.floor((hero.w / Math.max(hero.w, hero.h)) * 700) : 0;

  // the photograph the flight throws — the one the buyer is looking at
  const heroImg = useRef<HTMLImageElement | null>(null);
  const pickBox = useRef<HTMLDivElement | null>(null);

  /** SOLD OUT (readiness #25, 2026-11-01): what the button would add RIGHT
   *  NOW — the illustration picked and the format picked — is listed in
   *  content.ts `soldOut`. It follows the choice: pick another picture or
   *  format and the button comes back. Before a picture is picked only the
   *  format can be sold out. */
  const sold = cat.status === "open" && isSoldOut(cat.slug, art ?? undefined, variant);

  // THE CHOSEN CARD AND ITS ADD, KEPT ON A PHONE'S SCREEN (look review,
  // 2026-11-21). At 390x844 the 55 tiles run from y 1,111 to 2,239 and Add to
  // cart sits at 2,356, so after a tap on a lower row the preview was ~1,076px
  // above the screen and the button ~93px below it — the choice and the
  // action never on screen together (UX laws D1, M4). Postcards only, below
  // 861px (shop.css): once a card is chosen, a bar slides up with its
  // picture, its number and this same Add — and only while the real Add row
  // is BELOW the screen, so two Adds never show at once and the bar never
  // sits over the steps and the footer after it. No price: she took prices
  // out of the postcard catalogue (change.pdf p5/p8).
  const actRef = useRef<HTMLDivElement | null>(null);
  const barImg = useRef<HTMLImageElement | null>(null);
  const [actBelow, setActBelow] = useState(false);
  const bars = cat.slug === "postcards" && cat.status === "open";
  useEffect(() => {
    const el = actRef.current;
    if (!bars || !el || typeof IntersectionObserver === "undefined") return;
    // the row counts as on screen only once it is clear of the bar's own
    // band (~90px): with its top 10px into the screen it was "visible" and
    // the bar stayed down while the button could not be pressed (measured)
    const io = new IntersectionObserver(([e]) => setActBelow(!e.isIntersecting && e.boundingClientRect.top > 0), {
      rootMargin: "0px 0px -90px 0px",
    });
    io.observe(el);
    return () => io.disconnect();
  }, [bars]);
  const barOn = bars && !!chosenArt && actBelow;

  const onAdd = (from?: HTMLElement | null) => {
    if (cat.status !== "open" || sold) return;
    // The button used to be DISABLED until an illustration was chosen, which
    // read as "add to cart is broken" on all six categories that carry the
    // picker. It is live now: pressing it with nothing chosen takes you to
    // the choice and says so, instead of doing nothing at all. No default
    // selection either — the artwork IS the product, so choosing one for
    // the buyer silently would be worse than asking.
    if (picks && !art) {
      setNeed(true);
      const box = pickBox.current;
      box?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        block: "center",
      });
      box?.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
      window.setTimeout(() => setNeed(false), 3000);
      return;
    }
    // add() has the last word on a sold-out piece (lib/cart.ts): when it
    // refuses, nothing flies and nothing says "Added"
    if (!add(cat.slug, art ?? undefined, 1, variant)) return;
    // from the picture the press was made beside: the phone bar's own card,
    // or the photograph on the page
    flyToCart(from ?? heroImg.current);
    setAdded(true);
    window.setTimeout(() => setAdded(false), 2600);
  };

  return (
    <div className="ap-cv">
      <nav className="ap-crumb" aria-label="Breadcrumb">
        <Link href="/shop">Shop</Link>
        <span aria-hidden>/</span>
        <span aria-current="page">{cat.name}</span>
      </nav>

      <div className="ap-cv__grid">
        {/* ---- media ---- */}
        <div className="ap-cv__media">
          {hero ? (
            <>
              {/* THE BIG FRAME SHOWS THE CHOSEN FACE. Until a card is picked
                  it is the styled photograph with the illustration printed
                  into it; once one is, the frame becomes that card and the
                  three thumbnails below turn it over. */}
              {shownFace && faceArt ? (
                // NO AVERAGE-COLOUR GROUND HERE (client, change 3.pdf p3,
                // 2026-10-01: «կարա՞ն էս գույները չլինեն նկարների հետևի՝ լինի
                // սովորական նույն բաց գույնի ֆոնը»). A portrait card contained
                // in the square frame leaves a block either side, and painted
                // in the picture's average those blocks came out grey-brown.
                // The ground is the page's own paper now — set in shop.css on
                // `.ap-cv__hero--face`, a token rather than an inline colour so
                // it follows the theme.
                <figure className="ap-cv__hero ap-cv__hero--face">
                  {/* the flight's source too (2026-10-05 repair): once a card
                      is picked this is the picture in the frame, and with the
                      ref only on the photograph below, «Add to cart» threw
                      nothing — 0 flight frames at 390 and at 1440 */}
                  {/* HIGH PRIORITY (2026-10-31, readiness #18): on /shop/
                      postcards this face is the phone's LCP picture, and
                      React preloaded it at the browser's default Low, last of
                      seven image preloads — 10–11 s on a slow 4G link. */}
                  <img
                    ref={heroImg}
                    key={shownFace.key}
                    src={shownFace.src}
                    alt={`${shownFace.label} by Arpine Baroyan`}
                    decoding="async"
                    fetchPriority="high"
                  />
                </figure>
              ) : (
              <figure
                className="ap-cv__hero"
                style={
                  {
                    background: hero.avg,
                    // PER SHOT, not per category: this roll mixes portrait
                    // 1280x1600 scenes with landscape 1600x1067 ones, and a
                    // single ratio letterboxes the odd ones — which silently
                    // moves every measured corner, so the prints came out
                    // oversized and mis-angled until this was per shot.
                    ...(cardShot ? { "--mock-ar": `${cardShot.photo[0]} / ${cardShot.photo[1]}` } : null),
                  } as React.CSSProperties
                }
                data-mock={onMock ? "" : undefined}
              >
                {/* srcSet lets a phone take the 700px -sm file instead of the
                    full master; sizes mirrors the real layout — one column
                    under 860px, a bit over half the viewport above it */}
                <img
                  ref={heroImg}
                  // THE CARD KIND KEEPS THE PHOTOGRAPH IT IS LOOKING AT: a
                  // postcard scene IS the photograph, and the print goes into
                  // it. (The mug, plate and puzzle swapped their first shot for
                  // a blank one; they left on 2026-11-04.)
                  src={hero.src}
                  srcSet={`${hero.thumb} ${heroSmW}w, ${hero.src} ${hero.w}w`}
                  sizes="(max-width: 860px) 92vw, 50vw"
                  alt={
                    onMock && chosenArt
                      ? `${cat.name} — illustration no. ${chosenArt.id} by Arpine Baroyan`
                      : `${cat.name} by ${"Arpine Baroyan"}`
                  }
                  width={hero.w}
                  height={hero.h}
                  decoding="async"
                />
                {/* THE CHOSEN ILLUSTRATION, PRINTED — onto the card's four
                    measured corners, not a rectangle: in this roll a card may
                    stand square on, lie rotated on a table, or recede with
                    real perspective, and CardPrint maps the artwork onto
                    whichever it is. Anything nearer the camera than the card
                    — a petal across a corner — is laid back on top so the
                    scene keeps its depth. */}
                {cardShot && chosenArt && (
                  <CardPrint
                    src={chosenArt.src}
                    quads={cardShot.quads}
                    photo={cardShot.photo}
                    art={[chosenArt.w, chosenArt.h]}
                    occluder={cardShot.front}
                  />
                )}
              </figure>
              )}
              {/* THE THREE FACES ARE THE POSTCARD'S CHOOSER (client
                  2026-08-24: this frame "must be available to choose 3 images
                  that i mention"). The eleven-scene strip came out the day
                  before, which left the big frame with nothing to switch it —
                  so the strip's place now holds the three faces of the card
                  the buyer has actually chosen, and pressing one changes the
                  BIG picture rather than a second small one lower down.

                  Before an illustration is picked there is no card to show a
                  face of, so the frame keeps the styled photograph and no
                  chooser appears. */}
              {faceShots.length > 1 && (
                <ul className="ap-cv__thumbs">
                  {faceShots.map((f) => (
                    <li key={f.key}>
                      <button
                        type="button"
                        aria-label={f.label}
                        aria-pressed={face === f.key}
                        className={face === f.key ? "on" : ""}
                        onClick={() => setFace(f.key)}
                        style={{ background: faceArt?.avg }}
                      >
                        <img src={f.src} alt="" loading="lazy" decoding="async" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {chosenArt && cat.slug === "postcards" && (
                <div className="ap-cv__plate">
                  <div className="ap-cv__plateRow">
                    <p className="ap-cv__no" aria-live="polite">
                      No. {chosenArt.id}
                    </p>
                    <div className="ap-cv__steps">
                      <button type="button" aria-label={`Previous postcard, no. ${prevArt?.id}`} onClick={() => stepTo(prevArt)}>
                        <span aria-hidden="true">←</span>
                      </button>
                      <button type="button" aria-label={`Next postcard, no. ${nextArt?.id}`} onClick={() => stepTo(nextArt)}>
                        <span aria-hidden="true">→</span>
                      </button>
                    </div>
                  </div>
                  {chosenArt.text && (
                    <>
                      <p className="ap-cv__words" ref={wordsRef} data-open={moreOpen || undefined}>
                        {chosenArt.text}
                      </p>
                      {(clipped || moreOpen) && (
                        <button type="button" className="ap-cv__more" aria-expanded={moreOpen} onClick={() => setMoreOpen((o) => !o)}>
                          {moreOpen ? "less" : "more"}
                        </button>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* Only postcards lose the scene strip. Every other category
                  still gets it, because none of them has anything else to
                  switch between. */}
              {shots.length > 1 && cat.slug !== "postcards" && (
                <ul className="ap-cv__thumbs">
                  {/* THE STRIP STAYS THE PHOTOGRAPHS (client 2026-08-12:
                      "it must change only central big one"). Printing the
                      chosen illustration into all eleven thumbnails as well
                      was tried and rejected: it made the row read as eleven
                      copies of one picture rather than eleven scenes to pick
                      between, and the point of the strip is choosing the
                      SCENE. The choice belongs in the big frame. */}
                  {shots.map((s, i) => (
                    <li key={s.id}>
                      <button
                        type="button"
                        aria-label={`View ${i + 1} of ${shots.length}`}
                        aria-pressed={i === shot}
                        className={i === shot ? "on" : ""}
                        onClick={() => setShot(i)}
                        style={{ background: s.avg }}
                      >
                        <img src={s.thumb} alt="" width={s.w} height={s.h} loading="lazy" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <div className="ap-cv__await">
              <p>Photographs of this line are being shot now.</p>
            </div>
          )}
        </div>

        {/* ---- buy ---- */}
        <div className="ap-cv__say">
          {demoted ? (
            <h2 className="ap-h2" data-tfx="rise">
              {cat.name}
            </h2>
          ) : (
            <h1 className="ap-h2" data-tfx="rise">
              {cat.name}
            </h1>
          )}
          <p className="ap-lede">{cat.blurb}</p>

          {/* THE "from …" LINE IS GONE (client, change.pdf p5 + p8, 2026-09-15:
              prices leave the catalogue). The cart still prices every line
              from the server's own table — an order request needs its total —
              but nothing above the buy button names a figure now. */}
          {cat.status !== "open" && <p className="ap-cv__price is-soon">Coming soon</p>}

          {picks && cat.status === "open" && (
            <div className="ap-pick" ref={pickBox} data-need={need || undefined}>
              <p className="ap-pick__lab" id="ap-pick-lab">
                {/* the requirement is stated here from the start, not only
                    after a press that seemed to do nothing */}
                {art ? `Choose an illustration — no. ${art}` : "Choose an illustration — required"}
              </p>
              {/* plain buttons with aria-pressed, the same grammar as the shot
                  thumbnails above — listbox/option needs arrow-key management
                  this grid never had, so claiming the role only misled AT */}
              <ul className="ap-pick__grid" aria-labelledby="ap-pick-lab">
                {pool.map((a) => (
                  <li key={a.id}>
                    <button
                      type="button"
                      aria-pressed={art === a.id}
                      aria-label={`Illustration number ${a.id}`}
                      className={art === a.id ? "on" : ""}
                      // THE PHOTOGRAPH STAYS PUT (client 2026-08-12: "it must
                      // stay"). An earlier cut jumped to the one shot that
                      // carried the mockup, which yanked the frame out from
                      // under whoever was looking at another scene. Every
                      // usable photograph now carries the print instead, so
                      // the choice simply appears wherever the buyer already is.
                      onClick={() => stepTo(a)}
                      style={{ background: a.avg }}
                    >
                      {/* the 240px -xs where it exists (lib/thumbs.ts,
                          2026-10-31): a tile is 52–70px, so 72px covers it at
                          DPR 3. The 57 -sm thumbs were ~2 MB on a slow phone,
                          inside the lazy-load margin and so fetched at once,
                          sharing the pipe with the page's LCP picture. */}
                      <img
                        src={a.thumb}
                        srcSet={artThumbSet(a.thumb)}
                        sizes={artThumbSet(a.thumb) ? "72px" : undefined}
                        alt=""
                        width={a.w}
                        height={a.h}
                        loading="lazy"
                        decoding="async"
                      />
                    </button>
                  </li>
                ))}
              </ul>

            </div>
          )}

          {cat.variants && cat.variants.ask !== false && cat.status === "open" && (
            <div className="ap-var" role="group" aria-labelledby="ap-var-lab">
              <p className="ap-pick__lab" id="ap-var-lab">
                {cat.variants.label}
                {variant ? ` — ${variant}` : ""}
              </p>
              <div className="ap-var__row">
                {cat.variants.options.map((o) => (
                  <button
                    key={o}
                    type="button"
                    aria-pressed={variant === o}
                    className={variant === o ? "on" : ""}
                    onClick={() => setVariant(o)}
                  >
                    {o}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="ap-cv__act" ref={actRef}>
            <button
              type="button"
              className="ap-btn"
              onClick={() => onAdd()}
              disabled={cat.status !== "open" || sold}
              data-sold={sold || undefined}
              aria-describedby={picks && cat.status === "open" && !art && !sold ? "ap-pick-lab" : undefined}
            >
              {cat.status === "open" ? (sold ? "Sold out" : "Add to cart") : "Not yet available"}
            </button>
            {/* not under a sold-out format: "pick an illustration first"
                beside «Sold out» would promise an add that cannot happen */}
            {picks && cat.status === "open" && !art && !sold && (
              <p className="ap-cv__hint" role={need ? "alert" : undefined}>
                {/* the count is the picker's own, not a typed "57": postcards
                    offer two fewer since 2026-10-01 and the line must stay
                    true on every category */}
                {need
                  ? `Choose one of the ${pool.length} illustrations above, then add it.`
                  : "Pick an illustration first."}
              </p>
            )}
            <p className="ap-cv__added" role="status">
              {added ? "Added to your cart." : ""}
            </p>
          </div>

          {cat.status === "open" && <OrderingSteps />}
        </div>
      </div>

      {/* the phone bar (see `barOn`): out of the tab order and the reading
          order while it is down, and only ever the page's own Add */}
      {bars && chosenArt && (
        <div className="ap-cv__bar" data-on={barOn || undefined} inert={!barOn}>
          <img
            ref={barImg}
            src={artXs(chosenArt.thumb)}
            alt=""
            width={chosenArt.w}
            height={chosenArt.h}
            decoding="async"
            style={{ background: chosenArt.avg }}
          />
          <p className="ap-cv__barNo">
            No. {chosenArt.id}
            {variant && cat.variants?.ask !== false && <small>{variant}</small>}
          </p>
          <button type="button" className="ap-btn" onClick={() => onAdd(barImg.current)} disabled={sold} data-sold={sold || undefined}>
            {sold ? "Sold out" : added ? "Added ✓" : "Add to cart"}
          </button>
        </div>
      )}
    </div>
  );
}
