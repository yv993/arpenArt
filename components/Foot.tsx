import Link from "next/link";
import { brand, home } from "@/lib/content";
import { GUIDE_PATH, LANG_NAMES } from "@/lib/intl";
import FootReveal from "./FootReveal";

export default function Foot() {
  return (
    <footer className="ap-foot ap-dark">
      {/* the inner wrapper is what the motion reveal parallaxes — the footer
          itself stays fixed under the page while this rises into place */}
      <div className="ap-foot__in">
        {/* the closing line deciphers out of Armenian letters on every page.
            HER TWO LINES now (client, change.pdf p6, 2026-09-15) — the
            tagline it used to print stays in the metadata only. */}
        <p className="ap-foot__big" data-tfx="decipher">
          {brand.footer.line}
        </p>
        <p className="ap-foot__sub">{brand.footer.sub}</p>
        <p>
          <a href={`mailto:${brand.email}`}>{brand.email}</a>
        </p>
        {/* the Armenian and Russian pages (lib/intl.ts): a link every page
            carries, so readers and search engines both find them */}
        <p className="ap-foot__langs">
          {(["en", "hy", "ru"] as const).map((l) => (
            <Link key={l} href={l === "en" ? "/" : `/${l}`} hrefLang={l} lang={l}>
              {LANG_NAMES[l]}
            </Link>
          ))}
          {/* the Armenian guide to «Հուշանվերներ», linked from every page */}
          <Link href={GUIDE_PATH} hrefLang="hy" lang="hy">
            Հուշանվերներ
          </Link>
        </p>
        <div className="ap-foot__row">
          <span>
            {brand.name} · {brand.artist} · {brand.place} · {brand.year}
          </span>
          <span className="ap-foot__links">
            {home.footer.legal.map((l) => (
              <Link key={l.href} href={l.href}>
                {l.label}
              </Link>
            ))}
            <a href="#main">{home.footer.toTop} ↑</a>
          </span>
        </div>
      </div>
      <FootReveal />
    </footer>
  );
}
