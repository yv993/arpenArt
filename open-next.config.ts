// HOW OPENNEXT CACHES THE PAGES. This site has no ISR and no revalidation:
// every page is either made at build time or rendered on each request. So the
// pages made at build time are read straight from the deployed files, which
// costs nothing and needs no KV, R2 bucket, queue or Durable Object. This
// cache is read-only; adding `revalidate` to a page would need another one.
import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
  // answer a page made at build time before the Next.js server even starts
  enableCacheInterception: true,
});
