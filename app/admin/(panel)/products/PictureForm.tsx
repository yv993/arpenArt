"use client";

import { startTransition, useActionState, useEffect, useState, type ReactNode } from "react";
import { reloadWith, type FormState } from "../../ui";
import { setPicture } from "./actions";

// ============================================================================
// UPLOADING A PICTURE. The browser makes the two sizes the shop uses itself,
// so the server needs no image tools: the large one at most 1600 px on its
// long side, the small one 480 px, as WebP where the browser can write it.
// Safari cannot: there a picture with a see-through background becomes PNG
// (JPEG has no see-through), any other JPEG. It also reads the average colour
// (shown while the picture loads) and whether any part is see-through.
// ============================================================================

const BIG = 1600;
const SMALL = 480;

type Made = { full: Blob; thumb: Blob; w: number; h: number; tw: number; avg: string; alpha: boolean; preview: string };

async function bitmap(file: File): Promise<ImageBitmap | HTMLImageElement> {
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  }
}

function draw(src: CanvasImageSource, w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  g.drawImage(src, 0, 0, w, h);
  return c;
}

const blobOf = (c: HTMLCanvasElement, type: string, q?: number) =>
  new Promise<Blob | null>((ok) => c.toBlob(ok, type, q));

async function encode(c: HTMLCanvasElement, alpha: boolean): Promise<Blob> {
  const webp = await blobOf(c, "image/webp", 0.86);
  if (webp?.type === "image/webp") return webp;
  const other = alpha ? await blobOf(c, "image/png") : await blobOf(c, "image/jpeg", 0.86);
  if (!other) throw new Error("this browser cannot save pictures");
  return other;
}

async function make(file: File): Promise<Made> {
  const src = await bitmap(file);
  const W = "naturalWidth" in src ? src.naturalWidth : src.width;
  const H = "naturalHeight" in src ? src.naturalHeight : src.height;
  if (!W || !H) throw new Error("no size");
  const fit = (max: number) => Math.min(1, max / Math.max(W, H));
  const w = Math.max(1, Math.round(W * fit(BIG)));
  const h = Math.max(1, Math.round(H * fit(BIG)));
  const tw = Math.max(1, Math.round(W * fit(SMALL)));
  const th = Math.max(1, Math.round(H * fit(SMALL)));
  const big = draw(src, w, h);
  const small = draw(src, tw, th);
  // colour and see-through, from the small copy
  const px = small.getContext("2d")!.getImageData(0, 0, tw, th).data;
  let r = 0, g = 0, b = 0, n = 0, alpha = false;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 250) alpha = true;
    if (px[i + 3] < 128) continue;
    r += px[i]; g += px[i + 1]; b += px[i + 2]; n++;
  }
  const hex = (v: number) => Math.round(v / Math.max(1, n)).toString(16).padStart(2, "0");
  const full = await encode(big, alpha);
  const thumb = await encode(small, alpha);
  return { full, thumb, w, h, tw, avg: `#${hex(r)}${hex(g)}${hex(b)}`, alpha, preview: small.toDataURL() };
}

export default function PictureForm({
  fields,
  submit,
  children,
}: {
  /** hidden fields: target, slug, id */
  fields: Record<string, string>;
  submit: string;
  /** more fields, such as a new item's name */
  children?: ReactNode;
}) {
  const [state, run, pending] = useActionState(setPicture, {} as FormState);
  const [made, setMade] = useState<Made | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  useEffect(() => {
    if (state.ok) reloadWith(state.ok);
  }, [state]);

  return (
    <form
      className="adm-form adm-pic"
      onSubmit={(e) => {
        e.preventDefault();
        if (!made || pending) return;
        const data = new FormData(e.currentTarget);
        data.delete("file");
        for (const [k, v] of Object.entries(fields)) data.set(k, v);
        const ext = (b: Blob) => (b.type === "image/webp" ? "webp" : b.type === "image/png" ? "png" : "jpg");
        data.set("full", made.full, `full.${ext(made.full)}`);
        data.set("thumb", made.thumb, `small.${ext(made.thumb)}`);
        data.set("w", String(made.w));
        data.set("h", String(made.h));
        data.set("tw", String(made.tw));
        data.set("avg", made.avg);
        data.set("alpha", made.alpha ? "1" : "0");
        startTransition(() => run(data));
      }}
    >
      {children}
      <label className="adm-field">
        <span>Picture (JPEG, PNG or WebP)</span>
        <input
          name="file"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={async (e) => {
            const file = e.currentTarget.files?.[0];
            setMade(null);
            setProblem("");
            if (!file) return;
            setBusy(true);
            try {
              setMade(await make(file));
            } catch {
              setProblem("That picture could not be opened. Try a JPEG or PNG.");
            } finally {
              setBusy(false);
            }
          }}
        />
      </label>
      {made ? (
        <p className="adm-hint">
          <img className="adm-pic__preview" src={made.preview} alt="" width={made.tw} /> {made.w} × {made.h} px,{" "}
          {Math.round(made.full.size / 1024)} KB
        </p>
      ) : null}
      <div className="adm-form__end">
        <button type="submit" className="adm-btn" disabled={pending || busy || !made}>
          {busy ? "Preparing…" : pending ? "Uploading…" : submit}
        </button>
        {problem || state.error ? (
          <p className="adm-msg adm-msg--bad" role="alert">
            {problem || state.error}
          </p>
        ) : null}
      </div>
    </form>
  );
}
