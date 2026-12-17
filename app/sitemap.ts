import type { MetadataRoute } from "next";
import { categories, hrefOf } from "@/lib/content";
import { indexable, origin as base } from "@/lib/site";
import { catalogue } from "@/lib/server/catalogue";
import { GUIDE_PATH, languagesOf, LANGS } from "@/lib/intl";

// Same switch as robots.ts: until the owner opens indexing, an empty sitemap
// beats one that hands a crawler pages robots.txt tells it to skip.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // the shop as the admin panel left it (lib/server/catalogue.ts)
  await catalogue();
  if (!indexable) return [];
  const now = new Date();
  const pages: Array<[string, number]> = [
    ["/", 1],
    ["/shop", 0.9],
    ["/find-in-store", 0.7],
    ["/stories", 0.6],
    ["/about", 0.6],
    ["/contact", 0.6],
    // every open line's page, a collection's own address included (hrefOf)
    ...categories.filter((c) => c.status === "open").map((c): [string, number] => [hrefOf(c), 0.7]),
    ["/privacy", 0.2],
    ["/terms", 0.2],
  ];
  // the Armenian guide (lib/intl.ts): no English twin, so no alternates
  const guide = { url: base + GUIDE_PATH, lastModified: now, priority: 0.8 };
  return [guide, ...pages.flatMap(([path, priority]) => {
    // a page with Armenian and Russian twins (lib/intl.ts): all three are
    // listed, each naming the others, as hreflang in the pages does
    const langs = languagesOf(path);
    const abs = (p: string) => base + (p === "/" ? "/" : p);
    if (!langs) return [{ url: abs(path), lastModified: now, priority }];
    const alternates = {
      languages: Object.fromEntries(Object.entries(langs).map(([l, p]) => [l, abs(p)])),
    };
    return [path, ...LANGS.map((l) => langs[l])].map((p) => ({
      url: abs(p),
      lastModified: now,
      priority,
      alternates,
    }));
  })];
}
