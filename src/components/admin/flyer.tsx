"use client";
// Weekly flyer (D-60): Admin > Offers > Weekly flyer. Shown on masaarnasupermarket.ae/offers until the end day.
// The draft (offers.flyerDraft) is separate: it changes nothing on the website and no price until "Save and show on the website".
// A product linked to a flyer line is never dearer than the flyer: saving puts it on offer at the flyer price until the end day (old price comes back by itself).
import { useMemo, useState } from "react";
import { ClipboardList } from "lucide-react";
import { ExternalLink, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useShop } from "@/lib/store";
import { endOffer, mainPrice, oldMainOf, parseUntil, salePct, setMainPrice, startOffer, untilText } from "@/lib/catalog-model";
import type { Bi, Flyer, FlyerItem, Product } from "@/lib/types";
import { MediaInput, MediaPicker } from "../media/MediaLibrary";
import { cn, money, pickT } from "./util";
import { Btn, Panel, Tag, inputCls, useAdmin, useConfirm } from "./kit";
import { SITE_URL } from "./pages-website";

const UNITS: Bi[] = [{ ar: "كيلو", en: "kg" }, { ar: "حبة", en: "piece" }, { ar: "بوكس", en: "box" }, { ar: "بوكسين", en: "2 boxes" }, { ar: "حبتين", en: "2 pieces" }, { ar: "ربطة", en: "bunch" }, { ar: "عبوة", en: "pack" }];
const EMPTY: Flyer = { on: false, title: { ar: "عروض الأسبوع", en: "Weekly offers" }, until: 0, image: "", items: [] };
const U = (en: string) => UNITS.find((u) => u.en === en) || UNITS[0];
/** the same size as in the shop (1 kg for loose items): then the shop product itself is sold, at the flyer price. Otherwise the line is sold as its own item. */
export const unitOk = (it: FlyerItem, p: Product) => (p.variants.length ? it.unit.en === "kg" : !["kg", "2 boxes", "2 pieces"].includes(it.unit.en));
/** the price of a product when it is not on offer */
const normal = (p: Product) => (salePct(p) ? oldMainOf(p)! : mainPrice(p));
export const flyerState = (it: FlyerItem, p?: Product): "own" | "lower" | "same" => (!p || !unitOk(it, p) ? "own" : normal(p) > it.price + 0.005 ? "lower" : "same");
const guessUnit = (p: Product) => (p.variants.length ? U("kg") : /box|صندوق|علبة/i.test(`${p.size} ${p.name.en} ${p.name.ar}`) ? U("box") : /bunch|ربطة|باقة/i.test(p.size) ? U("bunch") : /pack|عبوة/i.test(p.size) ? U("pack") : U("piece"));
const photoOf = (p?: Product) => (String(p?.image || "").match(/https?:\/\/[^\s,]+/) || [])[0] || "";

// ---- several lines at once: "موز كيلو 10" on each line → name, unit, price and the closest shop product ----
const norm = (s: string) => s.toLowerCase().replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632)).replace(/٫/g, ".").replace(/[ً-ْـ]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي");
const SAME: [RegExp, string][] = [[/طماطم/g, "بندوره"], [/بطاطس/g, "بطاطا"], [/فريز/g, "فراوله"], [/مانجو/g, "مانجا"], [/كلمنتين/g, "يوسفي"], [/بوميلو/g, "بوملي"], [/شمام/g, "شمام"], [/ليمون(ه)? حامض/g, "ليمون"], [/جريب ?فروت/g, "جريبفروت"], [/(^| )ال(?=[^ ]{3,})/g, "$1"]];
const words = (s: string) => { let x = norm(s); for (const [a, b] of SAME) x = x.replace(a, b); return x.replace(/[^\p{L}\p{N} ]/gu, " ").split(/\s+/).filter((w) => w.length > 1); };
const UNIT_WORDS: [RegExp, string][] = [[/(^|\s)(بوكسين|صندوقين|2 ?boxes)(?=\s|$)/i, "2 boxes"], [/(^|\s)(حبتين|2 ?(pieces|pcs))(?=\s|$)/i, "2 pieces"], [/(^|\s)(بوكس|صندوق|box)(?=\s|$)/i, "box"], [/(^|\s)(كيلو|كغ|كجم|kg|kilo)(?=\s|$)/i, "kg"], [/(^|\s)(ربطه|باقه|bunch)(?=\s|$)/i, "bunch"], [/(^|\s)(حبه|قطعه|piece|pc)(?=\s|$)/i, "piece"], [/(^|\s)(عبوه|pack)(?=\s|$)/i, "pack"]];
export function readLines(text: string, products: Product[]): FlyerItem[] {
  const live = products.filter((p) => p.active).map((p) => ({ p, w: new Set([...words(p.name.ar), ...words(p.name.en)]), first: words(p.name.ar)[0] }));
  return text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).flatMap((line, i) => {
    let s = norm(line).replace(/(درهما?|دراهم|د\.?ا|aed|dhs?)\.?/gi, " ").replace(/[|,،:()\-–]+/g, " "); const m = s.match(/(\d+(?:\.\d+)?)\s*$/) || s.match(/^\s*(\d+(?:\.\d+)?)\s/); if (!m) return [];
    s = s.replace(m[0], " "); let unit = UNITS[0]; for (const [re, u] of UNIT_WORDS) if (re.test(s)) { unit = U(u); s = s.replace(re, " "); break; }
    const name = line.replace(/[|,،:()\-–]+/g, " ").split(/\s+/).filter((w) => words(s).includes(words(w)[0]) || (words(w)[0] && s.includes(norm(w)))).join(" ") || s.trim(), w = words(s); if (!w.length) return [];
    const best = live.map((x) => ({ p: x.p, n: w.filter((y) => x.w.has(y)).length / w.length + (x.first === w[0] ? 0.4 : 0) + (unitOk({ unit } as FlyerItem, x.p) ? 0.15 : 0) - x.w.size * 0.004 })).sort((a, b) => b.n - a.n)[0], p = best && best.n >= 0.6 ? best.p : undefined, ar = /[\u0600-\u06ff]/.test(name);
    return [{ id: "f" + Date.now().toString(36) + i, name: { ar: ar ? name : p?.name.ar || name, en: ar ? p?.name.en || "" : name }, unit, price: Number(m[1]), ...(p ? { product: p.id, ...(unitOk({ unit } as FlyerItem, p) ? { was: normal(p) } : {}) } : {}) }];
  });
}

export function WeeklyFlyer() {
  const { lang, A, can } = useAdmin(); const shop = useShop(); const off = shop.settings.offers || {}, live = off.flyer, draft = off.flyerDraft; const [ask, cUi] = useConfirm(); const [now] = useState(() => Date.now());
  const [f, setF] = useState<Flyer>(() => structuredClone(draft || live || EMPTY)), [base, setBase] = useState(() => JSON.stringify(draft || live || EMPTY)), [busy, setBusy] = useState(false), [pick, setPick] = useState(""), [q, setQ] = useState(""), [paste, setPaste] = useState<string | null>(null), [pic, setPic] = useState("");
  const by = useMemo(() => new Map(shop.products.map((p) => [p.id, p])), [shop.products]), ok = can("marketing.edit") && can("products.edit"), isLive = !!live?.on && live.until > now, dirty = JSON.stringify(f) !== base;
  const set = (p: Partial<Flyer>) => setF((o) => ({ ...o, ...p })), put = (id: string, p: Partial<FlyerItem>) => setF((o) => ({ ...o, items: o.items.map((x) => (x.id === id ? { ...x, ...p } : x)) }));
  const lower = f.items.filter((x) => flyerState(x, by.get(x.product || "")) === "lower"), date = f.until ? untilText(f.until).slice(0, 10) : "";
  const hits = q.trim().length < 2 ? [] : (() => { const w = norm(q).split(/\s+/).filter(Boolean); return shop.products.filter((p) => p.active && w.every((x) => norm([p.name.ar, p.name.en, p.code, p.barcode].join(" ")).includes(x))).slice(0, 8); })();
  /** choosing a product fills the whole line */
  const link = (x: FlyerItem, p: Product) => { const u = guessUnit(p), n = normal(p); put(x.id, { product: p.id, name: { ar: x.name.ar || p.name.ar, en: x.name.en || p.name.en }, unit: x.price ? x.unit : u, was: n, price: x.price || n }); setPick(""); setQ(""); };
  const add = () => { const id = "f" + Date.now().toString(36); set({ items: [{ id, name: { ar: "", en: "" }, unit: UNITS[0], price: 0 }, ...f.items] }); setPick(id); setQ(""); };
  /** offers that an earlier flyer started and this one does not need: their normal prices return */
  const endOld = async (keep: Set<string>) => { for (const p of useShop.getState().products) if (salePct(p) && !keep.has(p.id) && (p.offer?.src === "flyer" || (live && p.offer?.until === live.until && live.items.some((x) => x.product === p.id && Math.abs(x.price - mainPrice(p)) < 0.005)))) await shop.saveItem("products", endOffer(structuredClone(p))); };
  const write = (patch: object) => shop.saveSettings({ offers: { ...(useShop.getState().settings.offers || {}), ...patch } });
  const run = async (fn: () => Promise<void>, msg: string) => { setBusy(true); try { await fn(); toast.success(A(msg), { duration: 5000 }); } catch (e) { toast.error(String((e as Error).message || e), { duration: 8000 }); } setBusy(false); };
  const saveDraft = () => run(async () => { await write({ flyerDraft: { ...f, on: false } }); setBase(JSON.stringify(f)); }, "Draft saved. The website and the prices did not change.");
  const publish = async () => {
    if (!(f.until > Date.now())) return void toast.error(A("Choose the last day of the flyer"), { duration: 6000 });
    const bad = f.items.findIndex((x) => !(x.price > 0) || !(x.name.ar || x.name.en)); if (bad >= 0) return void toast.error(`${A("Every line needs a name and a price")} (${bad + 1})`, { duration: 6000 });
    if (!(await ask(lower.length ? `${A("Show this flyer to customers now? These products go on offer at the flyer price until the last day:")} ${lower.map((x) => x.name[lang] || x.name.ar).join(lang === "ar" ? "، " : ", ")}` : "Show this flyer to customers now? No shop price changes."))) return;
    await run(async () => {
      await endOld(new Set(lower.map((x) => x.product!)));
      for (const x of lower) { const p = structuredClone(useShop.getState().products.find((y) => y.id === x.product)!); if (salePct(p) && p.offer?.src !== "flyer" && mainPrice(p) <= x.price + 0.004) continue; /* its own offer is already as low */ if (p.offer) endOffer(p); else if (salePct(p)) { setMainPrice(p, oldMainOf(p)!); p.oldPrice = null; } startOffer(p, x.price, { until: f.until }); if (p.offer) p.offer.src = "flyer"; await shop.saveItem("products", p); }
      const n: Flyer = { ...f, on: true, items: f.items.map((x) => { const p = by.get(x.product || ""); return { ...x, image: x.image || (flyerState(x, p) === "own" ? photoOf(p) || undefined : undefined) }; }) };
      const o = { ...(useShop.getState().settings.offers || {}), flyer: n }; delete o.flyerDraft; await shop.saveSettings({ offers: o }); setF(n); setBase(JSON.stringify(n));
    }, "Saved. It is on the website now.");
  };
  const remove = async () => { if (!(await ask("Take the flyer off the website? Its offers end and the normal prices return now."))) return; await run(async () => { await endOld(new Set()); await write({ flyer: { ...live!, on: false }, flyerDraft: { ...f, on: false } }); setBase(JSON.stringify(f)); }, "The flyer is off the website. Its offers ended."); };
  const start = async (from: Flyer) => { if (dirty && !(await ask("Leave the changes you did not save?"))) return; setF(structuredClone(from)); };
  const box = "rounded-xl border-[1.5px] border-line bg-white px-3 outline-none focus:border-brand-500";
  return (<Panel title="Weekly flyer" actions={<a className="inline-flex items-center gap-1 text-sm font-bold text-brand-700 underline" href={`${SITE_URL}/${lang === "en" ? "en/" : ""}offers`} target="_blank" rel="noopener">{A("Open the page")}<ExternalLink className="size-4" /></a>}>
    <div className={cn("mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl p-3 text-sm", isLive ? "bg-green-50" : "bg-[#fff8e6]")} data-testid="fl-status"><b className="text-base">{isLive ? <>{A("On the website until")} <bdi>{untilText(live!.until).slice(0, 10)}</bdi></> : A("Not on the website")}</b>
      {draft && <span>{A("You are editing a draft. Customers do not see it.")}</span>}<span className="ms-auto flex flex-wrap gap-3">{isLive && draft && <button className="font-bold text-brand-700 underline" onClick={() => void start(live!)}>{A("Open the one on the website")}</button>}<button className="font-bold text-brand-700 underline" onClick={() => void start({ ...EMPTY, title: f.title })} data-testid="fl-new">{A("Start a new flyer")}</button>
        {isLive && ok && <button className="font-bold text-bad underline" disabled={busy} onClick={() => void remove()} data-testid="fl-remove">{A("Take it off the website")}</button>}</span></div>
    <div className="mb-4 grid gap-3 md:grid-cols-[1fr_1fr_190px]">{(["ar", "en"] as const).map((l) => <label key={l} className="grid content-start gap-1 text-sm font-bold">{A("Title")} ({l === "ar" ? "عربي" : "English"})<input className={inputCls} dir={l === "ar" ? "rtl" : "ltr"} value={f.title[l]} onChange={(e) => set({ title: { ...f.title, [l]: e.target.value } })} data-testid={`fl-title-${l}`} /></label>)}
      <label className="grid content-start gap-1 text-sm font-bold">{A("Last day")}<input type="date" className={inputCls} value={date} onChange={(e) => set({ until: e.target.value ? parseUntil(e.target.value) : 0 })} data-testid="fl-until" /></label></div>
    <div className="mb-5 grid gap-1"><span className="text-sm font-bold">{A("Flyer picture")}</span><MediaInput value={f.image} onChange={(image) => set({ image })} kind="image" lang={lang} testid="fl-image" hq /><small className="text-muted">{A("Kept in its full quality. For a sharp flyer, upload the original file from the designer, 2,000 pixels wide or more, not a copy sent on WhatsApp.")}</small></div>
    <div className="mb-2 flex flex-wrap items-center gap-2"><h3 className="me-auto text-lg font-extrabold">{A("Products of the flyer")} <small className="text-muted">{f.items.length}</small></h3><Btn variant="ghost" className="min-h-10" onClick={() => setPaste(paste === null ? "" : null)} data-testid="fl-paste"><ClipboardList className="size-4" />{A("Paste many lines")}</Btn><Btn className="min-h-10" onClick={add} data-testid="fl-add"><Plus className="size-4" />{A("Add a line")}</Btn></div>
    {paste !== null && <div className="mb-3 grid gap-2 rounded-xl border border-line bg-cream/50 p-3"><label className="grid gap-1 text-sm font-bold">{A("One product on each line: name, unit, price. The shop product is found by itself.")}<textarea rows={6} dir="auto" className={inputCls} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={"موز كيلو 10\nجزر كيلو 7\nكيوي بوكس 18"} data-testid="fl-paste-text" /></label>
      <span><Btn className="min-h-10" disabled={!paste.trim()} onClick={() => { const l = readLines(paste, shop.products); if (!l.length) return void toast.error(A("No line with a price was found"), { duration: 6000 }); set({ items: [...f.items, ...l] }); setPaste(null); toast.success(`${l.length} ${A("lines added")} · ${l.filter((x) => x.product).length} ${A("linked. Please check them.")}`, { duration: 7000 }); }} data-testid="fl-paste-add">{A("Add these lines")}</Btn></span></div>}
    <div className="grid gap-2" data-testid="fl-items">{f.items.map((x) => { const p = by.get(x.product || ""), st = flyerState(x, p), img = x.image || photoOf(p); return (
      <div key={x.id} className="rounded-xl border border-line p-2.5" data-testid="fl-item"><div className="flex flex-wrap items-end gap-2.5">
        <button type="button" onClick={() => setPic(x.id)} aria-label={A("Photo")} title={A("Photo")} className={cn("grid size-16 shrink-0 place-items-center overflow-hidden rounded-lg border bg-white text-xs font-bold", img ? "border-line" : "border-2 border-dashed border-warn text-warn")}>{img ? <img src={/dhmedia|deliveryhero/.test(img) ? img.split("?")[0] + "?width=160" : img} alt="" referrerPolicy="no-referrer" className="size-full object-contain" /> : A("Photo")}</button>
        <label className="grid min-w-36 flex-1 gap-1 text-xs font-bold text-muted">الاسم<input className={cn(box, "h-11 w-full text-ink")} dir="rtl" value={x.name.ar} onChange={(e) => put(x.id, { name: { ...x.name, ar: e.target.value } })} /></label><label className="grid min-w-36 flex-1 gap-1 text-xs font-bold text-muted">Name<input className={cn(box, "h-11 w-full text-ink")} dir="ltr" value={x.name.en} onChange={(e) => put(x.id, { name: { ...x.name, en: e.target.value } })} /></label>
        <label className="grid gap-1 text-xs font-bold text-muted">{A("Sold as")}<select className={cn(box, "h-11 w-28 text-ink")} value={x.unit.en} onChange={(e) => put(x.id, { unit: U(e.target.value) })}>{UNITS.map((u) => <option key={u.en} value={u.en}>{u[lang]}</option>)}</select></label>
        <label className="grid gap-1 text-xs font-bold text-muted">{A("Normal price")}<input className={cn(box, "h-11 w-24 text-ink")} type="number" step="0.01" min={0} dir="ltr" value={st === "own" ? x.was || "" : p ? normal(p) : ""} disabled={st !== "own"} onChange={(e) => put(x.id, { was: Number(e.target.value) || undefined })} data-testid="fl-was" /></label>
        <label className="grid gap-1 text-xs font-bold text-muted">{A("Flyer price")}<input className={cn(box, "h-11 w-24 font-bold text-ink")} type="number" step="0.01" min={0} dir="ltr" value={x.price || ""} onChange={(e) => put(x.id, { price: Number(e.target.value) })} data-testid="fl-price" /></label>
        <button type="button" className="grid size-11 place-items-center text-bad" onClick={() => set({ items: f.items.filter((y) => y.id !== x.id) })} aria-label={A("Remove")}><Trash2 className="size-5" /></button></div>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">{p ? <><span>{A("In the shop:")} <b>{pickT(lang, p.name)}</b> {money(normal(p), lang)}{p.variants.length ? ` / ${lang === "ar" ? "كغ" : "kg"}` : ""}</span>
            {st === "lower" ? <Tag tone="warn">{A("Goes on offer at the flyer price when you publish")}</Tag> : st === "same" ? <Tag tone="good">{A("Shop price is the same or lower")}</Tag> : <Tag>{A("Another size: sold as its own item at the flyer price")}</Tag>}<button type="button" className="font-bold text-bad underline" onClick={() => put(x.id, { product: undefined })}>{A("Unlink")}</button></>
          : <><Tag>{A("Sold as its own item at the flyer price")}</Tag><button type="button" className="font-bold text-brand-700 underline" onClick={() => { setPick(pick === x.id ? "" : x.id); setQ(""); }} data-testid="fl-link">{A("Link to a product")}</button></>}</div>
        {pick === x.id && !p && <div className="mt-2 grid gap-1"><input autoFocus className={cn(inputCls, "h-11")} placeholder={A("Type a name, code or barcode…")} value={q} onChange={(e) => setQ(e.target.value)} data-testid="fl-q" />{hits.map((h) => <button key={h.id} type="button" className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-start hover:bg-cream" onClick={() => link(x, h)} data-testid="fl-hit">{photoOf(h) && <img src={photoOf(h)} alt="" referrerPolicy="no-referrer" loading="lazy" className="size-10 rounded bg-white object-contain" />}<span className="flex-1">{pickT(lang, h.name)}</span><b>{money(normal(h), lang)}{h.variants.length ? (lang === "ar" ? " / كغ" : " / kg") : ""}</b></button>)}</div>}
      </div>); })}</div>
    <div className="sticky bottom-0 z-10 -mx-4 mt-5 flex flex-wrap items-center gap-3 border-t border-line bg-white/95 px-4 py-3 sm:-mx-5 sm:px-5"><Btn variant="ghost" className="min-h-11" disabled={busy || !ok || !dirty} onClick={() => void saveDraft()} data-testid="fl-draft">{A("Save as a draft")}</Btn><Btn className="min-h-11 px-8 text-base" disabled={busy || !ok} onClick={() => void publish()} data-testid="fl-publish">{A(busy ? "Saving…" : "Save and show on the website")}</Btn><small className="text-muted">{A("A draft changes nothing on the website and no price.")}</small></div>
    <MediaPicker open={!!pic} onClose={() => setPic("")} onPick={(u) => put(pic, { image: u })} kind="image" lang={lang} />{cUi}
  </Panel>);
}
