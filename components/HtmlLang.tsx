"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/** <html lang> after a move inside the site. The server writes it for the
 *  page that was loaded (app/layout.tsx); a link from /hy to /shop changes
 *  the page without a new <html>, so this keeps the attribute in step. */
export default function HtmlLang() {
  const path = usePathname();
  useEffect(() => {
    const m = /^\/(hy|ru)(?:\/|$)/.exec(path ?? "");
    document.documentElement.lang = m ? m[1] : "en";
  }, [path]);
  return null;
}
