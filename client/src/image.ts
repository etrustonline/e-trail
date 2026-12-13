// Client-side image preparation: resize/compress picked or fetched
// images to a JPEG the Fashn API accepts, detect iPhone HEIC photos the
// browser cannot open, and work out download filenames that match the
// actual result format.

async function fileToBase64(blob: Blob): Promise<{dataBase64:string}> { return new Promise((resolve,reject)=>{const r=new FileReader();r.onerror=reject;r.onload=()=>resolve({dataBase64:String(r.result).split(",")[1] ?? ""});r.readAsDataURL(blob);}); }
import { STR } from "./strings";
import type { GarmentImage, Lang } from "./types";

// HEIC/HEIF (iPhone default) cannot be decoded by most browsers. Detect
// by extension, MIME type, or the ISO-BMFF brand box, so the user gets
// a clear "convert to JPG/PNG" note instead of a generic failure.
export async function isHeic(file: Blob & { name?: string }): Promise<boolean> {
  const name = (file.name ?? "").toLowerCase();
  if (name.endsWith(".heic") || name.endsWith(".heif")) return true;
  if (file.type === "image/heic" || file.type === "image/heif") return true;
  try {
    const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    // Bytes 4-7 are "ftyp", 8-11 the major brand: heic/heix/hevc/mif1…
    const ascii = (from: number, to: number) => {
      let s = "";
      for (let i = from; i < to; i++) s += String.fromCharCode(head[i] ?? 0);
      return s;
    };
    const box = ascii(4, 8);
    const brand = ascii(8, 12).toLowerCase();
    return box === "ftyp" && /^(heic|heix|hevc|hevx|mif1|mif2|heim|heis)$/.test(brand);
  } catch {
    return false;
  }
}

// Resize/compress any picked or fetched image to a JPEG the API accepts.
export async function blobToResizedJpeg(
  blob: Blob & { name?: string },
  lang: Lang,
  opts: { maxDim?: number; cropTopFraction?: number } = {},
): Promise<GarmentImage> {
  const t = STR[lang];
  const maxDim = opts.maxDim ?? 1536;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(blob);
  } catch {
    throw new Error((await isHeic(blob)) ? t.heicFailed : t.imgReadFailed);
  }
  // Half-body framing crops a full-body photo to head-to-waist/hips so the
  // AI receives an appropriately framed model image.
  const srcHeight = opts.cropTopFraction
    ? Math.round(bitmap.height * opts.cropTopFraction)
    : bitmap.height;
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, srcHeight));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(srcHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx2d = canvas.getContext("2d");
  if (!ctx2d) throw new Error(t.imgCreateFailed);
  // JPEG has no transparency: without a fill, transparent areas of a
  // cut-out photo turn black. Paint a light studio background first.
  ctx2d.fillStyle = "#f6f3ec";
  ctx2d.fillRect(0, 0, width, height);
  ctx2d.drawImage(bitmap, 0, 0, bitmap.width, srcHeight, 0, 0, width, height);
  bitmap.close();
  const jpeg = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.88),
  );
  if (!jpeg) throw new Error(t.imgCreateFailed);
  const { dataBase64 } = await fileToBase64(jpeg);
  return { dataBase64, mimeType: "image/jpeg", previewUrl: URL.createObjectURL(jpeg) };
}

export async function srcToResizedJpeg(
  src: string,
  lang: Lang,
  cropTopFraction?: number,
): Promise<GarmentImage> {
  const res = await fetch(src);
  if (!res.ok) throw new Error(STR[lang].imgFetchFailed);
  return blobToResizedJpeg(await res.blob(), lang, { cropTopFraction });
}

export function base64ToBlob(dataBase64: string, mimeType: string): Blob {
  const binary = atob(dataBase64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mimeType });
}

// Download/share filename whose extension matches the blob's real type
// (demo results are WebP, live results are whatever Fashn returned).
export function resultFilename(blob: Blob): string {
  const ext =
    blob.type === "image/png"
      ? "png"
      : blob.type === "image/webp"
        ? "webp"
        : blob.type === "image/gif"
          ? "gif"
          : "jpg";
  return `ai-try-on-result.${ext}`;
}
