// THE PUBLIC ORIGIN, DECIDED ONCE.
//
// Five files used to derive it separately, each with the same guard: a real
// https NEXT_PUBLIC_SITE_URL, otherwise the dev origin. That guard did two
// jobs at once — "where do absolute URLs point" and "may this be indexed" —
// and on Vercel, where the variable was never set, the first job failed in
// public: the live page's og:image and twitter:image were
// `http://localhost:4000/opengraph-image.png` (measured on arpen-art.vercel.app,
// 2026-09-22), so every link shared on WhatsApp, Telegram or Instagram showed
// no picture, and the site-wide JSON-LD named a localhost organisation.
//
// The two jobs are split now:
//   `origin`    — the best-known public address: the configured one, else
//                 SITE_ORIGIN (Cloudflare, which sets no such variable itself:
//                 wrangler.jsonc `vars` gives the workers.dev address, to the
//                 build and to the running Worker alike), else the production
//                 URL Vercel sets on every build, else dev. Social cards,
//                 JSON-LD and sign-in links resolve against it.
//   `indexable` — the owner's explicit switch, still NEXT_PUBLIC_SITE_URL as
//                 an https address: only then do robots.txt and the sitemap
//                 open, so nothing changes about search until Arpine's own
//                 domain is configured. SITE_ORIGIN never opens them.
const https = (v: string | undefined) => {
  const trimmed = v?.replace(/\/$/, "");
  return trimmed?.startsWith("https://") ? trimmed : undefined;
};
const configured = https(process.env.NEXT_PUBLIC_SITE_URL);
const hosted = https(process.env.SITE_ORIGIN);
const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const indexable = !!configured;
export const origin = configured ?? hosted ?? (vercel ? `https://${vercel}` : "http://localhost:4000");
