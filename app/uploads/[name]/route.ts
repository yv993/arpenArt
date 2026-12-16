import { readPicture } from "@/lib/server/media";

// Pictures uploaded in the admin panel, on a developer's computer. On
// Cloudflare, cloudflare/worker.ts serves /uploads/* from R2 before this runs.
export async function GET(_: Request, { params }: { params: Promise<{ name: string }> }) {
  return readPicture((await params).name);
}
