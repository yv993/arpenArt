import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Fraunces, Karla, Montserrat } from "next/font/google";
import localFont from "next/font/local";
import { brand } from "@/lib/content";
import { indexable, origin } from "@/lib/site";
import { ogBase, searchVerification, siteDescription as description, siteTitle } from "@/lib/seo";
import CatalogueSync from "@/components/CatalogueSync";
import Foot from "@/components/Foot";
import { catalogue } from "@/lib/server/catalogue";
import { isLang } from "@/lib/intl";
import HtmlLang from "@/components/HtmlLang";
import "./globals.css";
// the order, contact and sign-in forms' sheet, global since 2026-11-01: as a
// per-component import it was a chunk the first client navigation to /cart,
// /contact or /account waited for under the loading shutter (see its header)
import "./orderflow.css";
// CLIENT ROUND 6 (change 6.pdf, 2026-12-14): the centring and spacing her
// pages asked for, in one sheet loaded LAST so each rule wins over the older
// one it replaces without editing it in place. Every rule names its page.
import "./change6.css";

// Social cards need absolute URLs, so metadata gets a base — the public
// origin decided in lib/site.ts (it used to be guessed here, and on Vercel
// the guess was localhost: the live og:image pointed at a dev server).
//
// THE DESCRIPTION IS BUILT FROM THE CATALOGUE (lib/seo.ts, 2026-10-31): the
// typed one named hoodies, cups, plates and puzzles — none of them buyable.

// Fraunces carries the hand-made warmth of the gouache without being twee;
// Karla keeps the shop information plain and legible underneath it.
// opsz ONLY (2026-10-05 package). SOFT and WONK were shipped and nothing uses
// them — no rule on the site sets font-variation-settings — so the display
// face's woff2 carried two axes no glyph ever moved along: 118 KB with them,
// 66 KB without (measured 2026-10-07 at 390 and 1440). The auditor's 60-run
// diff and this package's own check read identical glyph widths both ways
// (six strings at 1440, to the hundredth of a pixel).
const display = Fraunces({
  subsets: ["latin"],
  variable: "--f-display",
  display: "swap",
  axes: ["opsz"],
});
const body = Karla({
  subsets: ["latin"],
  variable: "--f-body",
  display: "swap",
});
// The client's reference sets section titles in a GEOMETRIC sans — round
// bowls, even strokes — which neither Fraunces (the display serif) nor Karla
// (a grotesque with narrow, quirky bowls) can stand in for. next/font
// self-hosts it, so this adds a file to the build, not a request to Google.
const ui = Montserrat({
  subsets: ["latin"],
  variable: "--f-ui",
  display: "swap",
});

// ARMENIAN LETTERS AND THE DRAM SIGN (look review, 2026-11-21). The three
// faces above load their Latin letters only, and next/font's size-matched
// fallbacks (local Times New Roman for Fraunces, local Arial for Karla and
// Montserrat) carry no unicode-range — so they caught every Armenian glyph.
// Measured with CSS.getPlatformFontsForNode at 1440: «Արամի փողոց 42/1» was
// 10 Arial glyphs to 6 Karla, «500 ֏» drew its ֏ in Times New Roman, and the
// /stories subtitle was 16 Times glyphs to 3 Fraunces: two fonts on one line.
// Google's own Armenian cuts of Noto Serif / Noto Sans Armenian (variable
// 100–900, 35 KB and 27 KB, OFL; the same files KNIQ self-hosts), limited by
// unicode-range to Armenian alone — the Latin text never reaches them — and
// placed FIRST in the stacks (globals.css --font-*). Not preloaded: a browser
// fetches a unicode-range face only when a page draws one of its letters.
// adjustFontFallback off, as on KNIQ: its own Arial twin would cover Armenian
// and stand in front of the stack's Latin faces. The range is written out in
// both calls: next/font reads its options at build time and refuses a
// constant ("Font loader values must be explicitly written literals").
const hySerif = localFont({
  src: "../assets/fonts/noto-serif-armenian-var.woff2",
  weight: "100 900",
  variable: "--f-hy-serif",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0530-058F, U+FB13-FB17" }],
});
const hySans = localFont({
  src: "../assets/fonts/noto-sans-armenian-var.woff2",
  weight: "100 900",
  variable: "--f-hy-sans",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0530-058F, U+FB13-FB17" }],
});

// Change 6 item 2: the hero word "Armenia" in Black Mud, Arpine's pick.
// LICENCE: this file is the free 1001fonts copy, PERSONAL USE ONLY (its EULA
// also forbids converting it, so it ships as the original OTF, 198 KB).
// Vardan's call 2026-12-14: build with it now, buy the commercial licence
// (MyFonts, Stripes Studio) at launch. Do NOT deploy before it is bought.
// Not preloaded: only the home hero draws it.
const blackmud = localFont({
  src: "../assets/fonts/black-mud.otf",
  variable: "--f-blackmud",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(origin),
  title: {
    default: `${brand.name} — ${brand.tagline}`,
    template: `%s — ${brand.name}`,
  },
  description,
  applicationName: brand.name,
  authors: [{ name: brand.artist }],
  // off until the owner configures a real domain (lib/site.ts `indexable`)
  robots: { index: indexable, follow: indexable },
  // The shop sells through shared links, so the link preview IS the shopfront.
  // No image URL is written here on purpose: Next wires app/opengraph-image.jpg
  // into og:image (and Twitter falls back to it) for every route that sets no
  // openGraph of its own. The indexable pages DO set their own since
  // 2026-10-31, and a page's object replaces this one whole, picture included
  // — so lib/seo.ts pageMeta names the same file for them (`socialImage`).
  // (A JPEG since 2026-09-22: the same card was a 356 KB PNG, 137 KB now —
  // messaging apps fetch it on every share.)
  openGraph: { ...ogBase, title: siteTitle, description },
  twitter: {
    card: "summary_large_image",
    title: siteTitle,
    description,
  },
  // search-console ownership tags — rendered only for the env vars that are set
  verification: searchVerification(),
};

export const viewport: Viewport = {
  // --paper, so the browser chrome blends into the page instead of framing it.
  // ONE PER SCHEME (2026-10-05 package): a single #fcf2e6 put a cream toolbar
  // over the navy night page on every dark phone. The night one is --n-paper.
  // A theme chosen with the nav's switch overrides both (ThemeToggle.tsx).
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fcf2e6" },
    { media: "(prefers-color-scheme: dark)", color: "#131f39" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // the shop as the admin panel left it, for this page and for the browser
  const edits = await catalogue();
  // /hy and /ru (middleware.ts names the language); everything else is English
  const asked = (await headers()).get("x-ap-lang");
  const lang = isLang(asked) ? asked : "en";
  // No `js` class script here on purpose: writing one would change <html>
  // between the server render and hydration. The stylesheet gates its pinned
  // sections on `@media (scripting: enabled)` instead, which costs nothing and
  // fails in the safe direction — no scripting, no pin, plain vertical page.
  //
  // THE THEME SCRIPT IS THE ONE EXCEPTION, and it is a different shape. It
  // writes an ATTRIBUTE (data-theme) that React never renders, rather than
  // mutating the className React owns — which is exactly what made the `js`
  // class a hydration mismatch. It runs before the first paint, so a visitor
  // who chose the night theme never sees a cream flash on the way in, and it
  // is a no-op for everyone else: with nothing stored, the OS answers through
  // `prefers-color-scheme` in CSS alone. suppressHydrationWarning covers the
  // attribute the server could not have known about.
  return (
    <html
      lang={lang}
      className={`${display.variable} ${body.variable} ${ui.variable} ${hySerif.variable} ${hySans.variable} ${blackmud.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/* WITH SCRIPTING OFF, A STREAMED PAGE WAS ONLY THE SPLASH (site
            repair, 2026-10-05; confirmed on the live deploy for /stories,
            /shop/totes and /shop/postcards). loading.tsx makes every route a
            Suspense boundary: when a page is not ready inside the first
            flush, React sends the splash (.ap-load) in its place in <main>,
            then the page itself at the END of <body> — inside
            <div hidden id="S:…">, after the footer — with a tiny script
            ($RC) that swaps it in. No script, no swap: a fixed paper sheet
            with "ArpenArt" on it, and the page hidden under it for good.
            The splash stays (it was built for slow connections, and every
            client navigation still gets it); this undoes the swap's absence
            in CSS, and ONLY for a browser that runs no scripts — with
            scripting on, a <noscript> in <head> is inert text.
              · the splash is hidden;
              · React's outlined segments (`S:` + a number — React's own
                naming, used by nothing else on the site) are shown, wearing
                main's warm top;
              · body becomes a column and the footer is ordered after them,
                so the page reads nav → content → footer, not footer first;
              · <main>'s phone floor of one screen (globals.css, the footer
                CLS fix) is dropped (2026-10-05 repair): here <main> holds
                only the hidden splash, so that floor was an empty 100svh
                ABOVE the streamed page — measured at 390x844 with scripting
                off, the bar started at y 844 and the h1 at 1144–1329 on /,
                /shop, /shop/postcards, /shop/totes, /stories and
                /find-in-store. The shift that floor prevents needs a script
                to mount the cart late, so nothing is lost without one.
            !important because the app's stylesheet may load after this tag
            and .ap-load sets its own display. Inner HTML rather than a
            <style> child, so the CSS reaches the page byte for byte. */}
        <noscript
          dangerouslySetInnerHTML={{
            __html:
              "<style>" +
              ".ap-load{display:none!important}" +
              "body{display:flex;flex-direction:column}" +
              'div[hidden][id^="S:"]{display:block!important;background-image:var(--page-wash);background-repeat:no-repeat}' +
              "body>.ap-foot{order:1}" +
              "#main{min-height:0!important}" +
              "</style>",
          }}
        />
      </head>
      <body>
        {/* THE FOOTER'S CURTAIN STATE IS SET HERE TOO, before the first paint.
            FootReveal used to be the only writer of html[data-footfx], from a
            layout effect — so every page painted the footer in flow at the
            document's end, then hydration fixed it under <main> at the
            bottom of the viewport. The Layout Instability API counts that
            arrival (an element ending inside the viewport it was not in): the
            2026-09-22 audit read it as 0.45 of the home's 0.51 CLS and 0.28 on
            /account, though nobody sees it — it sits behind main. Written
            here under FootReveal's own gate (lib/textfx FX_MEDIA), the footer
            is fixed from the first frame; the effect still measures --foot-h
            and drives the reveal. suppressHydrationWarning above covers the
            attribute the server could not have known about.

            AND THE ETERNAL HERO'S HOLD (eternal.css «THE SPREAD»): on
            /armenia-eternal, html[data-spread] pauses the two cards' entrance
            on its first frame — one card — from the first paint, so no clock
            can part them before the page's script has woken and seen both
            pictures in (measured 2026-11-20: on 3G, hydration came at 12.9 s
            and any CSS timer fired first). EternalView takes the hold over;
            "boot" lifting itself after 20 s is the failsafe for a script that
            never wakes. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var t=localStorage.getItem('ap-theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}" +
              "try{if(matchMedia('(min-width: 861px) and (prefers-reduced-motion: no-preference)').matches)document.documentElement.setAttribute('data-footfx','')}catch(e){}" +
              "try{if(location.pathname.indexOf('/armenia-eternal')===0&&matchMedia('(prefers-reduced-motion: no-preference)').matches){var d=document.documentElement;d.dataset.spread='boot';setTimeout(function(){if(d.dataset.spread==='boot')delete d.dataset.spread},20000)}}catch(e){}",
          }}
        />
        <HtmlLang />
        <a className="ap-skip" href="#content">
          Skip to content
        </a>
        <CatalogueSync edits={edits}>
          <main id="main">{children}</main>
          {/* The footer lives OUTSIDE main on purpose: the motion reveal fixes
            it beneath the page and lets main (opaque, z-raised) lift off it
            like a curtain. Inside main, a fixed footer could never sit
            behind main's own background — stacking contexts forbid it. */}
          <Foot />
        </CatalogueSync>
        {/* The TextFX runner is mounted by EVERY PAGE, not here: loading.tsx
            makes each route a Suspense boundary, and a layout effect fires
            before that boundary hydrates — the runner would split headings
            React had not yet claimed (the hydration mismatch of 2026-08-11).
            An effect inside the page's own tree cannot run that early. */}
      </body>
    </html>
  );
}
