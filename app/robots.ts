import type { MetadataRoute } from "next";
import { indexable, origin } from "@/lib/site";

// Indexing stays OFF until the owner configures a real https origin
// (lib/site.ts `indexable`) — otherwise unconfirmed prices and contact
// details could be indexed as if they were final.
// LinkedInBot is the one exception: it only builds the link preview (title,
// picture) when the shop is shared or featured on LinkedIn; it does not index.
export default function robots(): MetadataRoute.Robots {
  if (!indexable) {
    return {
      rules: [
        { userAgent: "LinkedInBot", allow: "/", disallow: ["/api/", "/cart", "/account", "/admin"] },
        { userAgent: "*", disallow: "/" },
      ],
    };
  }
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/cart", "/account", "/admin"] }],
    sitemap: origin + "/sitemap.xml",
  };
}