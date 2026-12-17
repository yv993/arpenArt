// WHICH ADDRESS EACH LANGUAGE'S VERSION OF A PAGE HAS. No words here, so the
// bar's language switch (components/LangSwitch.tsx) can use it in the browser
// without carrying the Armenian and Russian texts (lib/intl.ts, ~56 KB).
import { categories, hrefOf, type Category } from "@/lib/content";

export const LANGS = ["hy", "ru"] as const;
export type Lang = (typeof LANGS)[number];
export const isLang = (s: string | null | undefined): s is Lang => s === "hy" || s === "ru";

/** each language's name in itself, for the switches */
export const LANG_NAMES = { en: "English", hy: "Հայերեն", ru: "Русский" } as const;
/** the same, short, where a row has no room for the names */
export const LANG_CODES = { en: "EN", hy: "ՀԱՅ", ru: "РУ" } as const;

/** The lines with a page in Armenian and Russian. lib/intl.ts must have
 *  words for exactly these in both languages: its `lines` say so to the
 *  type checker. */
export const INTL_LINE_SLUGS = [
  "postcards",
  "scarves",
  "hoodies",
  "puzzles",
  "bookmarks",
  "armenia-eternal",
  "posters",
  "stickers",
  "3d-stickers",
  "keychains",
  "magnets",
  "totes",
] as const;
export type IntlSlug = (typeof INTL_LINE_SLUGS)[number];
export const INTL_SLUGS: ReadonlySet<string> = new Set(INTL_LINE_SLUGS);

/** the English pages that have a twin in each language, besides the lines */
const PAGES: Record<string, string> = { "/": "", "/shop": "/shop", "/about": "/about", "/find-in-store": "/find-in-store" };

/** a line's page in a language */
export const linePath = (lang: Lang, slug: string) => `/${lang}/shop/${slug}`;

/** The twin of an English page in `lang` among `lines`, or null. */
export function twinIn(enPath: string, lang: Lang, lines: readonly Category[]): string | null {
  if (enPath in PAGES) return `/${lang}${PAGES[enPath]}`;
  const cat = lines.find((c) => hrefOf(c) === enPath);
  return cat ? linePath(lang, cat.slug) : null;
}

/** the language a path is in */
export function langOf(path: string): "en" | Lang {
  const l = /^\/(hy|ru)(?:\/|$)/.exec(path)?.[1];
  return isLang(l) ? l : "en";
}

/** The English page an /hy or /ru address is the twin of; an English
 *  address is its own. An address with no twin gives the home page. */
function englishOf(path: string): string {
  const lang = langOf(path);
  if (lang === "en") return path;
  const rest = path.slice(lang.length + 1).replace(/\/+$/, "");
  const page = Object.keys(PAGES).find((k) => PAGES[k] === rest);
  if (page) return page;
  const slug = /^\/shop\/([^/]+)$/.exec(rest)?.[1];
  const cat = slug && INTL_SLUGS.has(slug) ? categories.find((c) => c.slug === slug) : undefined;
  return cat ? hrefOf(cat) : "/";
}

/** This page in each language. A page with no twin (the cart, the small
 *  print, Stories) links to that language's home page. Lines off sale count
 *  too: their pages exist in every language and say so. */
export function versionsOf(path: string): Record<"en" | Lang, string> {
  const en = englishOf(path);
  const lines = categories.filter((c) => INTL_SLUGS.has(c.slug));
  return {
    en,
    hy: twinIn(en, "hy", lines) ?? "/hy",
    ru: twinIn(en, "ru", lines) ?? "/ru",
  };
}
