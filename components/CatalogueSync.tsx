"use client";

import type { ReactNode } from "react";
import { applyEdits, type Edits } from "@/lib/catalogue";

/** THE ADMIN PANEL'S EDITS IN THE BROWSER: applied while this renders, which
 *  is before any component inside it renders, so the browser's first render
 *  matches the server's (lib/catalogue.ts). */
export default function CatalogueSync({ edits, children }: { edits: Edits; children: ReactNode }) {
  applyEdits(edits);
  return children;
}
