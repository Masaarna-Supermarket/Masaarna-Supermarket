"use client";
// Media library UI: upload pictures/videos, pick one for a banner or product, copy link, delete (D-46).
import { useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { toast } from "sonner";
import { Check, Copy, Film, ImagePlus, Link2, Loader2, Trash2, Upload, X } from "lucide-react";
import { embedOf, isVideo, listMedia, removeMedia, uploadMedia, type MediaItem } from "@/lib/media";
import { cn } from "@/lib/util";

type Kind = "image" | "video" | "any";
const W = {
  title: ["Media library", "مكتبة الوسائط"], upload: ["Upload pictures or videos", "رفع صور أو فيديو"], drop: ["…or drop files here", "…أو اسحب الملفات إلى هنا"],
  link: ["Or paste a link", "أو الصق رابطاً"], use: ["Use", "استخدم"], empty: ["Nothing uploaded yet", "لم يتم رفع أي ملف بعد"], copied: ["Link copied", "تم نسخ الرابط"],
  del: ["Delete this file? Banners or products using it will lose the picture.", "حذف هذا الملف؟ البنرات أو المنتجات التي تستخدمه ستفقد الصورة."], deleted: ["Deleted", "تم الحذف"],
  uploaded: ["Uploaded", "تم الرفع"], tip: ["Photos are made smaller automatically (WebP, max 1600 px). Videos: MP4, up to 20 MB, short and muted works best.", "تُصغَّر الصور تلقائياً (WebP بحد أقصى 1600 بكسل). الفيديو: MP4 حتى 20 ميغابايت، ويفضَّل قصيراً وبدون صوت."],
  VIDEO_TOO_BIG: ["Video is over 20 MB. Please shorten or compress it.", "الفيديو أكبر من 20 ميغابايت. يرجى تقصيره أو ضغطه."], BAD_TYPE: ["Only pictures or videos.", "صور أو فيديو فقط."],
  VIDEO_NEEDS_LIVE: ["Videos can be uploaded on the live site. In the test version paste a video link.", "يمكن رفع الفيديو في الموقع الفعلي. في النسخة التجريبية الصق رابط الفيديو."],
  DEMO_STORAGE_FULL: ["Test version storage is full. Delete some pictures.", "مساحة النسخة التجريبية ممتلئة. احذف بعض الصور."],
  NOT_READY: ["Uploading is not switched on yet. Paste a picture or video link instead for now.", "رفع الملفات غير مفعّل بعد. الصق رابط صورة أو فيديو مؤقتاً."],
  NO_RIGHTS: ["You don't have permission to upload. Ask the owner.", "ليست لديك صلاحية الرفع. اطلب من المالك."],
  pickUpload: ["Upload / library", "رفع / المكتبة"], pasteHere: ["Paste a link (https://…)", "الصق رابطاً (https://…)"], clear: ["Remove", "إزالة"],
  all: ["All", "الكل"], pics: ["Pictures", "صور"], vids: ["Videos", "فيديو"], close: ["Close", "إغلاق"],
} as const;

/** Turn storage errors into plain words. */
const friendly = (m: string) => /bucket not found/i.test(m) ? "NOT_READY" : /row-level security|unauthori[sz]ed|403/i.test(m) ? "NO_RIGHTS" : m;

export function MediaGrid({ lang, kind = "any", onPick, manage = false, hq, multi }: { hq?: boolean; multi?: { value: string[]; max: number; onChange: (v: string[]) => void }; lang: "ar" | "en"; kind?: Kind; onPick?: (url: string) => void; manage?: boolean }) {
  const w = (k: keyof typeof W) => W[k][lang === "ar" ? 1 : 0];
  const [items, setItems] = useState<MediaItem[] | null>(null), [busy, setBusy] = useState(0), [filter, setFilter] = useState<Kind>(kind), [link, setLink] = useState(""), [drag, setDrag] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const picked = useRef<string[]>([]); useEffect(() => { picked.current = multi?.value || []; }, [multi]);
  const toggle = (u: string) => { if (!multi) return onPick?.(u); const has = multi.value.includes(u); if (!has && multi.value.length >= multi.max) return void toast.error(`${multi.max} max`); multi.onChange(has ? multi.value.filter((x) => x !== u) : [...multi.value, u]); };
  const [notReady, setNotReady] = useState(false);
  const load = () => listMedia().then(setItems).catch((e) => { setItems([]); const m = friendly(String(e.message || e)); if (m === "NOT_READY") setNotReady(true); else toast.error(m in W ? w(m as keyof typeof W) : m, { duration: 6000, id: "media-err" }); });
  useEffect(() => { void load(); }, []);
  const up = async (files: FileList | File[]) => {
    const list = [...files]; setBusy(list.length);
    for (const f of list) {
      try { const m = await uploadMedia(f, hq); if (multi && picked.current.length < multi.max) { picked.current = [...picked.current, m.url]; multi.onChange(picked.current); } toast.success(`${w("uploaded")}: ${f.name}`); }
      catch (e) { const m = friendly(String((e as Error).message || e)); toast.error(m in W ? w(m as keyof typeof W) : m, { duration: 6000, id: "media-err" }); }
      setBusy((n) => n - 1);
    }
    void load();
  };
  const shown = (items || []).filter((m) => filter === "any" || (filter === "video" ? isVideo(m.url) || m.type.startsWith("video") : !(isVideo(m.url) || m.type.startsWith("video"))));
  return (<div className="grid gap-3" data-testid="media-grid">
    {notReady && <p className="rounded-xl bg-[#fff4e5] p-3 text-sm font-bold text-warn" data-testid="media-not-ready">{w("NOT_READY")}</p>}
    <div className={cn("grid place-items-center gap-1 rounded-2xl border-2 border-dashed p-4 text-center transition", drag ? "border-brand-600 bg-brand-50" : "border-black/15")}
      onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); void up(e.dataTransfer.files); }}>
      <input ref={file} type="file" hidden multiple accept={kind === "image" ? "image/*" : kind === "video" ? "video/mp4,video/webm" : "image/*,video/mp4,video/webm"} onChange={(e) => e.target.files && up(e.target.files)} data-testid="media-file" />
      <button type="button" onClick={() => file.current?.click()} className="inline-flex items-center gap-2 rounded-full bg-brand-600 px-4 py-2 font-bold text-white" data-testid="media-upload">
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}{w("upload")}</button>
      <small className="opacity-70">{w("drop")}</small><small className="max-w-md opacity-60">{w("tip")}</small>
    </div>
    {onPick && <div className="flex gap-2"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-black/5"><Link2 className="size-4" /></span>
      <input dir="ltr" value={link} onChange={(e) => setLink(e.target.value)} placeholder={`${w("link")} https://…`} className="min-w-0 flex-1 rounded-xl border-[1.5px] border-black/10 bg-white px-3" data-testid="media-link" />
      <button type="button" disabled={!/^https?:\/\//.test(link)} onClick={() => { if (multi) { toggle(link.trim()); setLink(""); } else onPick(link.trim()); }} className="rounded-xl bg-ink px-4 font-bold text-white disabled:opacity-30">{w("use")}</button></div>}
    {kind === "any" && <div className="flex gap-1">{(["any", "image", "video"] as Kind[]).map((k) => (
      <button key={k} type="button" onClick={() => setFilter(k)} aria-pressed={filter === k} className={cn("rounded-full px-3 py-1 text-sm font-bold", filter === k ? "bg-ink text-white" : "bg-black/5")}>{w(k === "any" ? "all" : k === "image" ? "pics" : "vids")}</button>))}</div>}
    {items === null ? <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <div key={i} className="skeleton aspect-square rounded-xl" />)}</div>
      : !shown.length ? <p className="p-6 text-center opacity-60">{w("empty")}</p>
      : <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-5">{shown.map((m) => {
        const vid = isVideo(m.url) || m.type.startsWith("video");
        return (<div key={m.path} className="group relative overflow-hidden rounded-xl border border-black/10 bg-white" data-testid="media-item">
          <button type="button" onClick={() => toggle(m.url)} disabled={!onPick && !multi} aria-pressed={multi ? multi.value.includes(m.url) : undefined} className="block aspect-square w-full">
            {vid ? <video src={m.url} muted preload="metadata" className="size-full object-cover" /> : <img src={m.url} alt="" loading="lazy" className="size-full object-cover" />}
            {multi?.value.includes(m.url) && <span className="absolute end-1.5 top-1.5 grid size-7 place-items-center rounded-full bg-brand-600 text-sm font-bold text-white ring-2 ring-white">{multi.value.indexOf(m.url) + 1}</span>}
            {vid && <Film className="absolute start-1.5 top-1.5 size-5 rounded bg-black/60 p-0.5 text-white" />}
            {onPick && <span className="absolute inset-0 grid place-items-center bg-black/0 text-white opacity-0 transition group-hover:bg-black/40 group-hover:opacity-100"><Check className="size-8" /></span>}
          </button>
          {manage && <div className="flex items-center justify-between gap-1 p-1 text-[11px]"><span className="truncate opacity-60">{(m.size / 1024).toFixed(0)} KB</span>
            <span className="flex"><button type="button" title="copy" className="grid size-7 place-items-center rounded-full hover:bg-black/5" onClick={() => { void navigator.clipboard?.writeText(m.url); toast.success(w("copied")); }}><Copy className="size-3.5" /></button>
              <button type="button" title="delete" data-testid="media-del" className="grid size-7 place-items-center rounded-full text-bad hover:bg-black/5" onClick={async () => { if (!window.confirm(w("del"))) return; await removeMedia(m.path); toast.success(w("deleted")); void load(); }}><Trash2 className="size-3.5" /></button></span></div>}
        </div>);
      })}</div>}
  </div>);
}

/** Pop-up picker: returns the chosen file's link. */
export function MediaPicker({ open, onClose, onPick, kind = "image", lang, hq, multi }: { hq?: boolean; multi?: { value: string[]; max: number; onChange: (v: string[]) => void }; open: boolean; onClose: () => void; onPick: (url: string) => void; kind?: Kind; lang: "ar" | "en" }) {
  const w = (k: keyof typeof W) => W[k][lang === "ar" ? 1 : 0];
  return (<Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-[80] bg-black/50" />
      <Dialog.Content dir={lang === "ar" ? "rtl" : "ltr"} className="fixed inset-x-3 top-[5vh] z-[81] mx-auto max-h-[90vh] max-w-3xl overflow-y-auto rounded-2xl bg-cream p-4 text-ink shadow-2xl" data-testid="media-picker">
        <div className="mb-3 flex items-center gap-2"><ImagePlus className="size-5" /><Dialog.Title className="flex-1 text-lg font-extrabold">{w("title")}</Dialog.Title>
          <Dialog.Close className="grid size-9 place-items-center rounded-full hover:bg-black/5" aria-label={w("close")}><X className="size-4" /></Dialog.Close></div>
        <Dialog.Description className="sr-only">{w("tip")}</Dialog.Description>
        <MediaGrid lang={lang} kind={kind} hq={hq} multi={multi} onPick={(u) => { onPick(u); onClose(); }} />
        {multi && <div className="sticky bottom-0 -mx-4 -mb-4 mt-3 border-t border-black/10 bg-cream p-3 text-center"><button type="button" onClick={onClose} data-testid="media-done" className="min-h-11 rounded-full bg-brand-600 px-8 font-bold text-white">{lang === "ar" ? `تم (${multi.value.length})` : `Done (${multi.value.length})`}</button></div>}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>);
}

/** One field for any picture/video: preview + paste a link + "Upload / library". Used in every edit form. */
export function MediaInput({ value, onChange, kind = "image", lang, testid, hq }: { hq?: boolean; value?: string; onChange: (url: string) => void; kind?: "image" | "video"; lang: "ar" | "en"; testid?: string }) {
  const w = (k: keyof typeof W) => W[k][lang === "ar" ? 1 : 0];
  const [open, setOpen] = useState(false);
  const v = value || "";
  return (<div className="grid gap-1.5" data-testid={testid}>
    {v && embedOf(v) ? <div className="relative aspect-video w-full max-w-xs overflow-hidden rounded-xl bg-black" data-testid={testid && `${testid}-embed`}>
        {embedOf(v)!.thumb ? <img src={embedOf(v)!.thumb} alt="" className="size-full object-cover" /> : <span className="grid size-full place-items-center text-sm font-bold text-white">Vimeo ✓</span>}
        <span className="absolute start-1.5 top-1.5 rounded bg-black/70 px-1.5 text-[11px] font-bold text-white">{embedOf(v)!.kind === "youtube" ? "YouTube ✓" : "Vimeo ✓"}</span></div>
    : v && (kind === "video" || isVideo(v) ? <video src={v} muted playsInline preload="metadata" className="aspect-video w-full max-w-xs rounded-xl bg-black object-cover" />
      : <img src={v} alt="" className="aspect-video w-full max-w-xs rounded-xl border border-black/10 bg-white object-contain" />)}
    <div className="flex flex-wrap gap-1.5">
      <input dir="ltr" value={v} onChange={(e) => onChange(e.target.value.trim())} placeholder={w("pasteHere")} className="min-w-0 flex-1 rounded-xl border-[1.5px] border-black/10 bg-white px-3 py-2 text-sm" data-testid={testid && `${testid}-url`} />
      <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 rounded-xl bg-ink px-3 py-2 text-sm font-bold text-white" data-testid={testid && `${testid}-pick`}>
        {kind === "video" ? <Film className="size-4" /> : <ImagePlus className="size-4" />}{w("pickUpload")}</button>
      {v && <button type="button" onClick={() => onChange("")} className="rounded-xl bg-black/5 px-3 text-sm font-bold">{w("clear")}</button>}
    </div>
    <MediaPicker open={open} onClose={() => setOpen(false)} onPick={onChange} kind={kind} lang={lang} hq={hq} />
  </div>);
}
