// Media library: pictures and videos for banners and products (UniTheme2-style banners with video, D-46).
// Live: Supabase Storage bucket "media" (public read; upload/delete only for staff with marketing or products rights).
// Demo: small pictures kept in this browser (localStorage); videos need the live site or a link.
import { getSb } from "./store";

export type MediaItem = { path: string; url: string; size: number; type: string; at: number };
const BUCKET = "media", LS = "ms_media";
const lsGet = (): MediaItem[] => { try { return JSON.parse(localStorage.getItem(LS) || "[]"); } catch { return []; } };
const lsSet = (v: MediaItem[]) => localStorage.setItem(LS, JSON.stringify(v));
/** YouTube (watch, youtu.be, shorts, embed) and Vimeo links → embeddable background player. */
export type Embed = { kind: "youtube" | "vimeo"; id: string; src: string; thumb?: string; vertical: boolean };
export function embedOf(u?: string): Embed | null {
  if (!u) return null;
  const yt = u.match(/(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/i);
  if (yt) { const id = yt[1];
    return { kind: "youtube", id, vertical: /\/shorts\//i.test(u), thumb: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
      src: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&controls=0&loop=1&playlist=${id}&playsinline=1&rel=0&modestbranding=1&disablekb=1&iv_load_policy=3` }; }
  const vm = u.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  if (vm) return { kind: "vimeo", id: vm[1], vertical: false, src: `https://player.vimeo.com/video/${vm[1]}?background=1&autoplay=1&loop=1&muted=1&dnt=1` };
  return null;
}
export const isVideo = (u: string) => /\.(mp4|webm|mov)(\?|$)/i.test(u) || u.startsWith("data:video") || !!embedOf(u);

/** Shrink a photo before upload: max 1600 px, WebP. Faster pages, smaller storage. */
export async function shrinkImage(file: File, max = 1600, quality = 0.85): Promise<Blob> {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return await new Promise<Blob>((res) => c.toBlob((b) => res(b || file), "image/webp", quality));
}
const safeName = (n: string) => n.toLowerCase().replace(/\.[a-z0-9]+$/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "file";

export async function listMedia(): Promise<MediaItem[]> {
  const sb = getSb();
  if (!sb) return lsGet().sort((a, b) => b.at - a.at);
  const { data, error } = await sb.storage.from(BUCKET).list("", { limit: 500, sortBy: { column: "created_at", order: "desc" } });
  if (error) throw error;
  return (data || []).filter((f) => !f.name.startsWith(".")).map((f) => {
    const m = (f.metadata || {}) as { size?: number; mimetype?: string };
    return { path: f.name, url: sb.storage.from(BUCKET).getPublicUrl(f.name).data.publicUrl, size: m.size || 0, type: m.mimetype || "", at: f.created_at ? Date.parse(f.created_at) : 0 };
  });
}

/** hq (flyers): the file is kept exactly as it is when it is up to 4 MB and 4,000 px; a bigger one is saved at 95% quality. Nothing is ever enlarged. */
async function keepSharp(file: File): Promise<Blob> {
  const b = await createImageBitmap(file); if (file.size <= 4 * 1024 * 1024 && Math.max(b.width, b.height) <= 4000) return file;
  return shrinkImage(file, 4000, 0.95);
}
export async function uploadMedia(file: File, hq = false): Promise<MediaItem> {
  const isVid = file.type.startsWith("video/");
  if (isVid && file.size > 20 * 1024 * 1024) throw new Error("VIDEO_TOO_BIG");
  if (!isVid && !file.type.startsWith("image/")) throw new Error("BAD_TYPE");
  const blob = isVid ? file : hq ? await keepSharp(file) : await shrinkImage(file);
  const ext = isVid ? (file.name.split(".").pop() || "mp4").toLowerCase() : blob.type === "image/webp" ? "webp" : (file.name.split(".").pop() || "jpg").toLowerCase();
  const path = `${Date.now().toString(36)}-${safeName(file.name)}.${ext}`;
  const sb = getSb();
  if (!sb) {
    if (isVid) throw new Error("VIDEO_NEEDS_LIVE");
    const url = await new Promise<string>((res) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.readAsDataURL(blob); });
    const item = { path, url, size: blob.size, type: blob.type, at: Date.now() };
    try { lsSet([item, ...lsGet()]); } catch { throw new Error("DEMO_STORAGE_FULL"); }
    return item;
  }
  const { error } = await sb.storage.from(BUCKET).upload(path, blob, { contentType: blob.type || file.type, cacheControl: "31536000", upsert: false });
  if (error) throw error;
  return { path, url: sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl, size: blob.size, type: blob.type || file.type, at: Date.now() };
}

export async function removeMedia(path: string) {
  const sb = getSb();
  if (!sb) { lsSet(lsGet().filter((m) => m.path !== path)); return; }
  const { error } = await sb.storage.from(BUCKET).remove([path]); if (error) throw error;
}
