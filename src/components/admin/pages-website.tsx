"use client";
// Website home page editor (D-58): the slides and the "build your table" block of masaarnasupermarket.ae.
// Saved in settings.home. The website (repo masaarna-website, src/render.js) reads it live. The preview is the real website
// in a frame: it receives the unsaved draft by postMessage and draws it without saving anything.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { ArrowDown, ArrowLeft, ArrowUp, ChevronDown, Copy, ExternalLink, Eye, EyeOff, Maximize2, Monitor, Pencil, Plus, Redo2, RotateCcw, Smartphone, Tablet, Trash2, Undo2, X } from "lucide-react";
import { useShop } from "@/lib/store";
import type { Bi, Product, SiteHome, SiteSlide, SiteTable, SiteTheme } from "@/lib/types";
import original from "@/data/site-home.json";
import { MediaInput } from "../media/MediaLibrary";
import { Btn, Modal, Switch, Tag, inputCls, useAdmin, useConfirm } from "./kit";
import { cn, money, pickT } from "./util";
import { BlocksTab, MenuTab, blockProblems, mergeBlocks } from "./home-blocks";

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://masaarnasupermarket.ae";
const ORIGINAL = original as unknown as SiteHome;
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const blank = (): Bi => ({ en: "", ar: "" });
const clean = (b?: Bi): Bi => ({ en: (b?.en || "").replace(/\s*\{[01]\}\s*/g, " ").trim(), ar: (b?.ar || "").replace(/\s*\{[01]\}\s*/g, " ").trim() });
export const COLORS: [string, string, string][] = [["pistachio", "#D5E2A8", "Green"], ["lemon", "#F6DE82", "Yellow"], ["pink", "#F4C6D6", "Pink"], ["blue", "#D9E8EC", "Light blue"], ["coffee", "#E3D3C0", "Coffee"], ["dark", "#2C361F", "Dark olive"]];
const STYLES: [string, string, string][] = [["mezze", "#F4DCE6", "Pink tablecloth"], ["breakfast", "#F6DE82", "Morning sun"], ["lunch", "#C9DB92", "Green picnic"], ["dinner", "#35432A", "Candle light"], ["event", "#B01A5E", "Party"], ["gift", "#FBE4EA", "Flowers"], ["nuts", "#1E2547", "Night sky"]];
const ARR: [string, string[]][] = [["jars", ["jar-olive", "jar-makdous"]], ["kibbeh", ["sambousek2", "kibbeh"]], ["nuts", ["walnut", "pistachio"]], ["gift", ["mosaic", "pot"]], ["dairy", ["jar-herbs", "halloumi"]], ["sweets", ["choc", "maamoul"]], ["spices", ["paprika", "zaatar"]]];
export const PICS = ["jar-olive", "jar-herbs", "jar-makdous", "jar-chilli", "jar-black", "jar-labneh", "labnehballs", "halloumi", "hummus", "olives", "turnip", "cucumber", "kibbeh", "sambousek2", "chops", "tawook", "walnut", "pistachio", "coffee", "pot", "mosaic", "burner", "choc", "maamoul", "molasses", "paprika", "zaatar"];
export const LINKS: [string, string][] = [["shop", "All products"], ["offers", "The offers page"], ["#tables", "Your tables"], ["shop?c=sale", "Offers"], ["shop?c=fruits", "Fruit"], ["shop?c=veg", "Vegetables and herbs"], ["shop?c=dairy", "Dairy and cheese"], ["shop?c=meat", "Meat and ready to cook"], ["shop?c=mezze", "Pickles and olives"], ["shop?c=sweets", "Sweets and bakery"], ["shop?c=snacks", "Nuts and snacks"], ["shop?c=pantry", "Pantry"], ["shop?c=spices", "Spices and zaatar"], ["shop?c=drinks", "Drinks and coffee"], ["shop?c=home", "Home and gifts"], ["shop?c=ice", "Ice cream"], ["shop?c=care", "Care and cleaning"], ["shop?c=new", "New arrivals"], ["delivery", "Delivery and payment"], ["tips", "Kitchen guides"], ["contact", "Visit us"]];
const PLATE = ["Middle plate", "Top left", "Top right", "Bottom left", "Bottom right", "Bottom middle"];
export const img = (n: string) => `${SITE_URL}/img/h/${n}.webp`;
type Show = { slide?: string; table?: string; block?: string; menu?: boolean; foot?: boolean; jump?: boolean };
type Part = "blocks" | "slides" | "tables" | "menu" | "look";
type Device = "phone" | "tablet" | "desktop";

/** What stops a save, in plain words. Empty = fine. */
export function homeProblems(h: SiteHome, A: (s: string) => string): string[] {
  const out: string[] = [], name = (b?: Bi) => clean(b).ar || clean(b).en;
  if (!h.slides.some((s) => s.on)) out.push(A("Keep at least one banner shown."));
  h.slides.forEach((s, i) => { if (s.on && !name(s.title) && !(s.image && s.full)) out.push(`${A("Banner")} ${i + 1}: ${A("write a title, or use a full picture.")}`);
    if (s.on && s.link && !LINKS.some(([l]) => l === s.link) && !/^https:\/\/\S+$/.test(s.link)) out.push(`${A("Banner")} ${i + 1}: ${A("the link must start with https://")}`); });
  h.tables.forEach((t) => { if (!t.on) return; if (!name(t.tab) || !name(t.title)) out.push(`${name(t.tab) || A("New table")}: ${A("write the tab name and the heading.")}`);
    if (t.plates.filter((p) => p.length).length < 3) out.push(`${name(t.tab) || A("New table")}: ${A("choose products for at least 3 plates.")}`); });
  return [...out, ...blockProblems(h, A), ...themeProblems(h.theme, A)];
}

export function BiInput({ label, value, onChange, area, testid }: { label: string; value?: Bi; onChange: (v: Bi) => void; area?: boolean; testid?: string }) {
  const { A } = useAdmin(); const v = value || blank(); const El = area ? "textarea" : "input";
  return (<div className="grid gap-2 sm:grid-cols-2">{(["ar", "en"] as const).map((l) => (<label key={l} className="grid gap-1"><span className="text-sm font-semibold">{A(label)} ({l === "en" ? "English" : "عربي"})</span>
    <El dir={l === "ar" ? "rtl" : "ltr"} rows={area ? 2 : undefined} className={inputCls} value={v[l] || ""} onChange={(e) => onChange({ ...v, [l]: e.target.value })} data-testid={testid && `${testid}-${l}`} /></label>))}</div>);
}
export function Swatches({ label, items, value, onChange, testid }: { label: string; items: [string, string, string][]; value: string; onChange: (v: string) => void; testid: string }) {
  const { A } = useAdmin();
  return (<div className="grid gap-1"><span className="text-sm font-semibold">{A(label)}</span><div className="flex flex-wrap gap-1.5" role="group">{items.map(([k, c, n]) => (
    <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)} data-testid={`${testid}-${k}`} className={cn("flex min-h-9 items-center gap-2 rounded-full border-2 px-2.5 text-sm", value === k ? "border-brand-600 bg-brand-50 font-bold" : "border-line bg-white")}>
      <i className="size-5 rounded-full border border-black/10" style={{ background: c }} />{A(n)}</button>))}</div></div>);
}
/** Ordered product list with search. The first one in stock is what customers see. */
export function ProductList({ ids, onChange, testid, noSearch }: { ids: string[]; onChange: (v: string[]) => void; testid: string; noSearch?: boolean }) {
  const { lang, A } = useAdmin(); const products = useShop((s) => s.products); const [q, setQ] = useState("");
  const by = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const found = q.trim().length < 2 ? [] : products.filter((p) => p.active && !p.age18 && !ids.includes(p.id) && [p.name.en, p.name.ar, p.brand, p.code, p.barcode].join(" ").toLowerCase().includes(q.trim().toLowerCase())).sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0)).slice(0, 8);
  const move = (i: number, d: number) => { const a = [...ids], j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; onChange(a); };
  const row = (p: Product | undefined, id: string) => (<><span className="text-lg">{p?.emoji || "❔"}</span><span className="min-w-0 flex-1 truncate text-sm">{p ? pickT(lang, p.name) : A("Deleted product")}</span>{p && <small className="shrink-0 text-muted">{money(p.variants[0]?.price ?? p.price, lang)}</small>}
    {(!p || !p.active) && <Tag tone="warn">{A("Hidden")}</Tag>}{p && p.active && p.stock <= 0 && <Tag tone="bad">{A("Out of stock")}</Tag>}<span className="sr-only">{id}</span></>);
  return (<div className="grid min-w-0 gap-1 [&>*]:min-w-0" data-testid={testid}>
    {ids.map((id, i) => (<div key={id} className="flex items-center gap-2 rounded-lg bg-cream/70 px-2 py-0.5" data-testid="pl-row">{row(by.get(id), id)}
      <button type="button" onClick={() => move(i, -1)} disabled={!i} aria-label={A("Up")} className="grid size-8 place-items-center disabled:opacity-25"><ArrowUp className="size-4" /></button>
      <button type="button" onClick={() => move(i, 1)} disabled={i === ids.length - 1} aria-label={A("Down")} className="grid size-8 place-items-center disabled:opacity-25"><ArrowDown className="size-4" /></button>
      <button type="button" onClick={() => onChange(ids.filter((x) => x !== id))} aria-label={A("Remove")} className="grid size-8 place-items-center text-bad"><X className="size-4" /></button></div>))}
    {!noSearch && <input className={inputCls} placeholder={A("Add a product: type a name, code or barcode…")} value={q} onChange={(e) => setQ(e.target.value)} data-testid="pl-search" />}
    {q.trim().length > 1 && <div className="grid gap-0.5 rounded-xl border border-line bg-white p-1">{found.length ? found.map((p) => (
      <button key={p.id} type="button" onClick={() => { onChange([...ids, p.id]); setQ(""); }} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-start hover:bg-cream" data-testid="pl-add">{row(p, p.id)}</button>)) : <small className="p-2 text-muted">{A("No product found")}</small>}</div>}
  </div>);
}

function SlideForm({ s, set }: { s: SiteSlide; set: (p: Partial<SiteSlide>) => void }) {
  const { lang, A } = useAdmin(); const own = !LINKS.some(([l]) => l === s.link);
  const thumb = (on: boolean, key: string, names: string[], pick: () => void) => (<button key={key} type="button" aria-pressed={on} aria-label={key} onClick={pick} data-testid={`sl-pic-${key}`} className={cn("flex h-16 min-w-16 items-center justify-center gap-1 rounded-xl border-2 bg-white p-1", on ? "border-brand-600 ring-2 ring-brand-100" : "border-line")}>
    {names.map((n) => <img key={n} src={img(n)} alt="" loading="lazy" className="h-12 max-w-14 object-contain" />)}</button>);
  return (<div className="grid gap-4 p-4">
    <BiInput label="Title" value={s.title} onChange={(title) => set({ title })} testid="sl-title" />
    <BiInput label="Text" value={s.text} onChange={(text) => set({ text })} area testid="sl-text" />
    <BiInput label="Button" value={s.btn} onChange={(btn) => set({ btn })} testid="sl-btn" />
    <BiInput label="Big word behind the picture" value={s.ghost} onChange={(ghost) => set({ ghost })} testid="sl-ghost" />
    <label className="grid gap-1"><span className="text-sm font-semibold">{A("The button opens")}</span><select className={inputCls} value={own ? "own" : s.link} onChange={(e) => set({ link: e.target.value === "own" ? "https://" : e.target.value })} data-testid="sl-link">{LINKS.map(([l, n]) => <option key={l} value={l}>{A(n)}</option>)}<option value="own">{A("Another link…")}</option></select>
      {own && <input dir="ltr" className={inputCls} value={s.link} onChange={(e) => set({ link: e.target.value.trim() })} placeholder="https://" data-testid="sl-link-own" />}</label>
    <Swatches label="Background" items={COLORS} value={s.tint} onChange={(tint) => set({ tint })} testid="sl-tint" />
    <div className="grid gap-1.5"><span className="text-sm font-semibold">{A("Your own picture")}</span><MediaInput value={s.image || ""} onChange={(image) => set({ image })} kind="image" lang={lang} testid="sl-image" />
      {s.image ? <label className="mt-1 flex items-center gap-2.5"><Switch checked={!!s.full} onChange={(full) => set({ full })} label={A("Picture fills the whole banner")} />{A("Picture fills the whole banner")}</label>
        : <><small className="text-muted">{A("Or choose one of the ready pictures:")}</small><div className="flex max-h-56 flex-wrap gap-1.5 overflow-y-auto">
          {!!s.imgs?.length && <button type="button" aria-pressed={!s.pic && !s.arr} aria-label={A("Three product photos")} onClick={() => set({ arr: "", pic: "" })} data-testid="sl-pic-photos" className={cn("flex h-16 items-center gap-1 rounded-xl border-2 bg-white p-1", !s.pic && !s.arr ? "border-brand-600 ring-2 ring-brand-100" : "border-line")}>{s.imgs.map((x) => { const u = Array.isArray(x) ? x[0] : x; return <img key={u} src={/dhmedia\.io|deliveryhero\.io/.test(u) ? `${u}?width=160` : u} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-12 object-contain" />; })}</button>}
          {ARR.map(([k, n]) => thumb(!s.pic && s.arr === k, k, n, () => set({ arr: k, pic: "" })))}{PICS.map((n) => thumb(s.pic === n, `one-${n}`, [n], () => set({ pic: n })))}</div></>}</div>
  </div>);
}

/** Choose what is on one plate: tap a photo = it goes first (what customers see); "+ option" = shown when they press the swap arrows. */
function PlatePicker({ ids, onChange, onClose, title }: { ids: string[]; onChange: (v: string[]) => void; onClose: () => void; title: string }) {
  const { lang, A } = useAdmin(); const { products, categories } = useShop(); const [q, setQ] = useState(""), [cat, setCat] = useState("");
  const list = useMemo(() => { const w = q.trim().toLowerCase(); return products.filter((p) => p.active && !p.age18 && (!cat || p.cat === cat) && (!w || [p.name.en, p.name.ar, p.brand, p.code, p.barcode].join(" ").toLowerCase().includes(w))).sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0) || Number(!!b.image) - Number(!!a.image)).slice(0, 60); }, [products, q, cat]);
  return (<Modal open onClose={onClose} title={title} footer={<Btn className="min-h-11 px-8 text-base" onClick={onClose} data-testid="pp-done">{A("Done")}</Btn>}>
    {ids.length > 0 && <div className="mb-4"><b className="mb-1 block text-sm">{A("On this plate (the first one in stock is shown)")}</b><ProductList ids={ids} onChange={onChange} testid="pp-now" noSearch /></div>}
    <input autoFocus className={cn(inputCls, "text-base")} placeholder={A("Search by name, code or barcode…")} value={q} onChange={(e) => setQ(e.target.value)} data-testid="pp-search" />
    <div className="my-2 flex gap-1.5 overflow-x-auto pb-1">{[{ id: "", name: { en: "All", ar: "الكل" }, emoji: "" }, ...categories].map((c) => <button key={c.id} type="button" aria-pressed={cat === c.id} onClick={() => setCat(c.id)} className={cn("min-h-9 shrink-0 rounded-full px-3 text-sm font-bold", cat === c.id ? "bg-brand-600 text-white" : "bg-cream")}>{c.emoji} {pickT(lang, c.name)}</button>)}</div>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" data-testid="pp-grid">{list.map((p) => { const at = ids.indexOf(p.id); return (<div key={p.id} className={cn("flex flex-col overflow-hidden rounded-xl border-2 bg-white", at === 0 ? "border-brand-600" : "border-line")}>
      <button type="button" className="text-start" onClick={() => onChange([p.id, ...ids.filter((x) => x !== p.id)])} data-testid="pp-pick"><Thumb p={p} className="aspect-square w-full" /><span className="line-clamp-2 block px-2 pt-1 text-sm leading-snug">{pickT(lang, p.name)}</span><small className="block px-2 text-muted">{money(p.variants[0]?.price ?? p.price, lang)}{p.stock <= 0 && <Tag tone="bad">{A("Out of stock")}</Tag>}</small></button>
      {at === 0 ? <b className="mt-auto p-2 text-center text-xs text-brand-700">✓ {A("Shown first")}</b> : <button type="button" className="mt-auto border-t border-line p-2 text-xs font-bold text-brand-700" onClick={() => onChange(at > 0 ? ids.filter((x) => x !== p.id) : [...ids, p.id])} data-testid="pp-opt">{at > 0 ? A("Remove option") : `+ ${A("swap option")}`}</button>}</div>); })}</div>
    {!list.length && <p className="p-4 text-center text-muted">{A("No product found")}</p>}
  </Modal>);
}
function Thumb({ p, className }: { p?: Product; className?: string }) {
  const [bad, setBad] = useState(""); const u = (p?.image.match(/https:\/\/[^\s,]+/) || [])[0] || "";
  return u && bad !== u ? <img src={/dhmedia\.io|deliveryhero\.io/.test(u) ? u.split("?")[0] + "?width=300" : u} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBad(u)} className={cn("bg-white object-contain", className)} /> : <span className={cn("grid place-items-center bg-cream text-3xl", className)}>{p?.emoji || "➕"}</span>;
}
/** on sale now: shown in the shop and in stock */
const sells = (products: Product[], id: string) => { const p = products.find((x) => x.id === id); return !!p && p.active && p.stock > 0; };
/** next product that is in stock comes first (same as pressing the swap arrows on the website) */
export function nextOption(ids: string[], products: Product[]): string[] {
  const live = ids.filter((id) => sells(products, id)); if (live.length < 2) return ids;
  const first = live[1]; return [first, ...ids.filter((x) => x !== first && x !== live[0]), live[0]];
}

function TableForm({ t, set, pick }: { t: SiteTable; set: (p: Partial<SiteTable>) => void; pick: (i: number) => void }) {
  const { lang, A } = useAdmin(); const products = useShop((s) => s.products); const ask = t.ask || { on: false, label: blank(), msg: blank() };
  const six = Array.from({ length: 6 }, (_, i) => t.plates[i] || []);
  const put = (i: number, v: string[]) => set({ plates: six.map((x, j) => (j === i ? v : x)) });
  const st = STYLES.find((s) => s[0] === t.style)?.[1];
  return (<div className="grid gap-5 p-4 [&>*]:min-w-0">
    <div><b>{A("What is on the table")}</b><p className="mb-2 text-sm text-muted">{A("Press a plate to change it, here or in the preview. The same products show on the Arabic and English pages.")}</p>
      <div className="grid grid-cols-2 gap-2.5 rounded-2xl p-2.5 md:grid-cols-3" style={{ background: st }} data-testid="tb-plates">{[1, 0, 2, 3, 5, 4].map((i) => { const ids = six[i], p = products.find((x) => x.id === ids.find((id) => sells(products, id))) || products.find((x) => x.id === ids[0]); return (
        <div key={i} className="flex flex-col rounded-xl bg-white p-2 shadow-card" data-testid={`plate-${i + 1}`}><small className="mb-1 font-bold text-muted">{A(PLATE[i])}</small>
          <button type="button" onClick={() => pick(i)} className="block" aria-label={A("Change")}><Thumb p={p} className="h-24 w-full rounded-lg" /></button>
          <span className="mt-1 line-clamp-2 min-h-10 text-sm font-semibold leading-snug" data-testid="plate-name">{p ? pickT(lang, p.name) : A("Empty plate")}</span>
          <small className="text-muted">{p ? money(p.variants[0]?.price ?? p.price, lang) : ""}{p && !p.active ? <Tag tone="warn">{A("Hidden")}</Tag> : p && p.stock <= 0 && <Tag tone="bad">{A("Out of stock")}</Tag>}{ids.length > 1 && ` · ${ids.length - 1} ${A("swap options")}`}</small>
          <Btn type="button" className="mt-2 min-h-10 w-full" onClick={() => pick(i)} data-testid="plate-change">{A(p ? "Change" : "Choose a product")}</Btn>
          {ids.length > 0 && <div className="mt-1.5 grid grid-cols-2 gap-1.5"><button type="button" disabled={nextOption(ids, products) === ids} onClick={() => put(i, nextOption(ids, products))} className="min-h-9 rounded-full bg-cream text-xs font-bold disabled:opacity-35" data-testid="plate-next">⇄ {A("Next option")}</button><button type="button" onClick={() => put(i, [])} className="min-h-9 rounded-full bg-cream text-xs font-bold text-bad" data-testid="plate-clear">{A("Empty it")}</button></div>}</div>); })}</div></div>
    <div><b className="mb-1 block">{A("Extras on the side")}</b><ProductList ids={t.more} onChange={(more) => set({ more })} testid="tb-more" /></div>
    <BiInput label="Tab name" value={t.tab} onChange={(tab) => set({ tab })} testid="tb-tab" />
    <BiInput label="Heading" value={clean(t.title)} onChange={(title) => set({ title })} testid="tb-title" />
    <BiInput label="Big word behind the heading" value={t.ghost} onChange={(ghost) => set({ ghost })} testid="tb-ghost" />
    <Swatches label="Look" items={STYLES} value={t.style} onChange={(style) => set({ style })} testid="tb-style" />
    <div className="grid gap-2"><label className="flex items-center gap-2.5"><Switch checked={!!ask.on} onChange={(on) => set({ ask: { ...ask, on } })} label={A("Show a WhatsApp question button")} />{A("Show a WhatsApp question button")}</label>
      {ask.on && <><BiInput label="Button" value={ask.label} onChange={(label) => set({ ask: { ...ask, label } })} testid="tb-ask" /><BiInput label="Message the customer sends" value={ask.msg} onChange={(msg) => set({ ask: { ...ask, msg } })} area /></>}</div>
  </div>);
}

/** texts changed in one language only: the other page would keep the old words */
export function oneLanguageOnly(now: SiteHome, was: SiteHome, A: (s: string) => string): string[] {
  const out: string[] = [], F: [string, string][] = [["title", "Title"], ["text", "Text"], ["btn", "Button"], ["tab", "Tab name"], ["ghost", "Big word"]];
  for (const part of ["slides", "tables"] as const) for (const x of now[part]) { const o = (was[part] as { id: string }[]).find((y) => y.id === x.id) as unknown as Record<string, Bi> | undefined, n = x as unknown as Record<string, Bi>; if (!o) continue;
    for (const [k, l] of F) { const a = clean(o[k]), b = clean(n[k]); if (!o[k] && !n[k]) continue; const en = a.en !== b.en, ar = a.ar !== b.ar; if (en !== ar) out.push(`${clean((n.tab || n.title) as Bi).ar || clean((n.tab || n.title) as Bi).en}: ${A(l)} → ${A(en ? "changed in English only" : "changed in Arabic only")}`); } }
  const flat = (h: SiteHome) => { const m = new Map<string, Bi>(), put = (k: string, b?: Bi) => { if (b) m.set(k, b); }; for (const b of h.blocks || []) { put(b.id + "|title", b.title); put(b.id + "|text", b.text); put(b.id + "|btn", b.btn); for (const x of b.items || []) { put(b.id + x.id + "|title", x.title); put(b.id + x.id + "|text", x.text); put(b.id + x.id + "|btn", x.btn); } for (const t of b.tabs || []) put(b.id + t.id + "|tab", t.name); }
    for (const x of h.menu || []) { put("m" + x.id + "|title", x.title); put("m" + x.id + "|text", x.text); } if (h.foot) { put("f|text", h.foot.text); put("f|btn", h.foot.join.label); } return m; };
  const a = flat(was), L: Record<string, string> = Object.fromEntries(F); for (const [k, v] of flat(now)) { const o = a.get(k); if (!o) continue; const en = clean(o).en !== clean(v).en, ar = clean(o).ar !== clean(v).ar; if (en !== ar) out.push(`${clean(v).ar || clean(v).en}: ${A(L[k.split("|")[1]])} → ${A(en ? "changed in English only" : "changed in Arabic only")}`); }
  return out;
}

function Row({ title, sub, color, on, open, first, last, onOpen, onOn, onMove, onCopy, onReset, onDelete, children, testid }: { title: string; sub?: React.ReactNode; color: string; on: boolean; open: boolean; first: boolean; last: boolean; onOpen: () => void; onOn: (v: boolean) => void; onMove: (d: number) => void; onCopy: () => void; onReset?: () => void; onDelete?: () => void; children: React.ReactNode; testid: string }) {
  const { A } = useAdmin(); const b = "inline-flex min-h-10 items-center gap-1.5 rounded-full bg-cream px-3.5 text-sm font-bold hover:bg-sand disabled:opacity-35";
  return (<div className={cn("overflow-hidden rounded-2xl border-2", open ? "border-brand-600" : "border-line")} data-testid={testid}>
    <div className="bg-white p-3"><button type="button" onClick={onOpen} aria-expanded={open} className="flex w-full min-w-0 items-center gap-3 text-start" data-testid="row-open"><i className="size-11 shrink-0 rounded-xl border border-black/10" style={{ background: color }} />
        <span className="min-w-0 flex-1"><b className={cn("block truncate text-lg", !on && "opacity-50")}>{title}{!on && <Tag tone="warn">{A("Hidden")}</Tag>}</b><small className="block truncate text-muted">{sub}</small></span><ChevronDown className={cn("size-6 shrink-0 transition-transform", open && "rotate-180")} /></button>
      <div className="mt-2.5 flex flex-wrap gap-1.5"><Btn type="button" className="min-h-10" onClick={onOpen} data-testid="row-edit"><Pencil className="size-4" />{A(open ? "Close" : "Edit")}</Btn>
        <button type="button" className={b} onClick={() => onOn(!on)} data-testid="row-show">{on ? <EyeOff className="size-4" /> : <Eye className="size-4" />}{A(on ? "Hide" : "Show")}</button>
        <button type="button" className={b} disabled={first} onClick={() => onMove(-1)} data-testid="row-up"><ArrowUp className="size-4" />{A("Up")}</button><button type="button" className={b} disabled={last} onClick={() => onMove(1)} data-testid="row-down"><ArrowDown className="size-4" />{A("Down")}</button>
        <button type="button" className={b} onClick={onCopy} data-testid="row-copy"><Copy className="size-4" />{A("Copy")}</button>
        {onReset && <button type="button" className={b} onClick={onReset} data-testid="row-reset"><RotateCcw className="size-4" />{A("Back to the original")}</button>}{onDelete && <button type="button" className={cn(b, "text-bad")} onClick={onDelete} data-testid="row-del"><Trash2 className="size-4" />{A("Delete")}</button>}</div></div>
    {open && <div className="border-t border-line">{children}</div>}
  </div>);
}

/** Design on storefront: the same editor on the whole screen */
export function DesignPage() { return <WebsitePage full />; }
export function WebsitePage({ full = false }: { full?: boolean }) {
  const { lang, A } = useAdmin(); const ready = useShop((s) => s.ready);
  // wait for the database, so an early click can never save the original over the owner's version
  if (!ready) return <p className="text-muted">{A("Loading…")}</p>;
  return <Editor key={full ? "full" : "ed"} lang={lang} full={full} />;
}
/** a home page saved before the category banners existed gets them at the end (same rule as the website) */
const withNew = (h: SiteHome) => ((h.base || 1) < 2 ? [...h.slides, ...ORIGINAL.slides.filter((s) => s.v === 2 && !h.slides.some((x) => x.id === s.id))] : h.slides);
function Editor({ lang, full }: { lang: "ar" | "en"; full: boolean }) {
  const { A } = useAdmin(); const shop = useShop(); const [ask, cUi] = useConfirm();
  const saved = useMemo<SiteHome>(() => { const h = shop.settings.home; return clone(h?.slides?.length ? { slides: withNew(h), tables: h.tables || ORIGINAL.tables, blocks: mergeBlocks(h.blocks, ORIGINAL.blocks!), menu: h.menu || ORIGINAL.menu, foot: h.foot || ORIGINAL.foot, theme: h.theme || {}, base: 3 } : { ...ORIGINAL, ...(h?.blocks ? { blocks: mergeBlocks(h.blocks, ORIGINAL.blocks!), menu: h.menu || ORIGINAL.menu, foot: h.foot || ORIGINAL.foot } : {}), theme: h?.theme || {} }); }, [shop.settings.home]);
  const [plate, setPlate] = useState<{ t: string; i: number } | null>(null);
  const [h, setH] = useState<SiteHome>(saved), [open, setOpen] = useState(""), [part, setPart] = useState<Part>("blocks"), [focus, setFocus] = useState({ id: "", n: 0 }), [busy, setBusy] = useState(false);
  const [device, setDevice] = useState<Device>(() => (full && innerWidth >= 1024 ? "desktop" : "phone")), [plang, setPlang] = useState(lang), [seen, setSeen] = useState(false), [pv, setPv] = useState(false), [page, setPage] = useState(""), [bars, setBars] = useState(true), [side, setSide] = useState(true), [card, setCard] = useState({ id: "", n: 0 });
  const dirty = JSON.stringify(h) !== JSON.stringify(saved), problems = homeProblems(h, A);
  const barsRef = useRef(true); const frame = useRef<HTMLIFrameElement>(null), cur = useRef({ h, show: {} as Show });
  const send = useCallback((jump?: boolean) => { frame.current?.contentWindow?.postMessage({ type: "masaarna-home", home: cur.current.h, show: { ...cur.current.show, bars: barsRef.current, jump } }, new URL(SITE_URL).origin); }, []);
  useEffect(() => { cur.current = { h, show: part === "menu" ? { menu: open !== "foot", foot: open === "foot" } : open ? (part === "slides" ? { slide: open } : part === "tables" ? { table: open } : { block: open }) : {} }; const t = setTimeout(() => send(false), 250); return () => clearTimeout(t); }, [h, open, part, send]);
  useEffect(() => { send(true); }, [open, part, send]);
  useEffect(() => { barsRef.current = bars; send(false); }, [bars, send]);
  // what was pressed in the preview comes into view in the panel
  useEffect(() => { if (!open) return; const t = setTimeout(() => { const e = document.querySelector<HTMLElement>(`[data-testid="bl-${CSS.escape(open)}"],[data-testid="hp-${CSS.escape(open)}"]`), p = e?.closest<HTMLElement>("[data-panel]"); if (!e) return;
    if (p) p.scrollTo({ top: p.scrollTop + e.getBoundingClientRect().top - p.getBoundingClientRect().top - 8, behavior: "smooth" }); else if (matchMedia("(min-width:1024px)").matches) scrollTo({ top: scrollY + e.getBoundingClientRect().top - 76, behavior: "smooth" }); }, 80); return () => clearTimeout(t); }, [open]);
  // undo and redo, one step for each pause in typing
  const [past, setPast] = useState<SiteHome[]>([]), [next, setNext] = useState<SiteHome[]>([]), last = useRef(h), skip = useRef(false);
  useEffect(() => { if (skip.current) { skip.current = false; last.current = h; return; } if (h === last.current) return; const t = setTimeout(() => { const was = last.current; last.current = h; setPast((l) => [...l.slice(-59), was]); setNext([]); }, 350); return () => clearTimeout(t); }, [h]);
  const canUndo = past.length > 0;
  const undo = useCallback(() => { const p = past[past.length - 1]; if (!p) return; skip.current = true; setPast(past.slice(0, -1)); setNext([h, ...next]); setH(p); }, [past, next, h]);
  const redo = useCallback(() => { const p = next[0]; if (!p) return; skip.current = true; setNext(next.slice(1)); setPast([...past, h]); setH(p); }, [past, next, h]);
  useEffect(() => { const f = (e: KeyboardEvent) => { if (!(e.ctrlKey || e.metaKey) || (e.target as HTMLElement).closest?.("input,textarea,select")) return; const k = e.key.toLowerCase(); if (k === "z" && !e.shiftKey) { e.preventDefault(); undo(); } else if (k === "y" || (k === "z" && e.shiftKey)) { e.preventDefault(); redo(); } }; addEventListener("keydown", f); return () => removeEventListener("keydown", f); }, [undo, redo]);
  useEffect(() => { if (!focus.id) return; const t = setTimeout(() => frame.current?.contentWindow?.postMessage({ type: "masaarna-home", home: cur.current.h, show: { block: focus.id, bars: barsRef.current, jump: true } }, new URL(SITE_URL).origin), 300); return () => clearTimeout(t); }, [focus]);
  useEffect(() => { const f = (e: MessageEvent) => { if (e.origin !== new URL(SITE_URL).origin) return; const d = e.data || {}; if (d.type === "masaarna-ready") { setSeen(true); send(true); }
      if (d.type !== "masaarna-edit") return; // a press inside the preview edits the draft
      if (d.part === "blocks") { setPart("blocks"); setOpen(""); return; }
      if (d.part === "menu") { setPart("menu"); setOpen(d.card === "foot" ? "foot" : ""); if (d.card && d.card !== "foot") setCard((c) => ({ id: String(d.card), n: c.n + 1 })); return; }
      if (d.block && d.act) { const id = String(d.block), act = String(d.act), near = String(d.near || ""); setPart("blocks");
        if (act === "edit") return void setOpen(id); if (act === "hide") { setH((o) => ({ ...o, blocks: o.blocks!.map((b) => (b.id === id ? { ...b, on: false } : b)) })); return; }
        if (near) { setH((o) => { const me = o.blocks!.find((b) => b.id === id), l = o.blocks!.filter((b) => b.id !== id), j = l.findIndex((b) => b.id === near); if (!me || j < 0) return o; l.splice(act === "up" ? j : j + 1, 0, me); return { ...o, blocks: l }; }); setFocus((f) => ({ id, n: f.n + 1 })); } return; }
      if (d.slide) { setPart("slides"); setOpen(String(d.slide)); return; }
      const i = Number(d.plate), t = cur.current.h.tables.find((x) => x.id === d.table); if (!t || !(i >= 0 && i < 6)) return; setPart("tables"); setOpen(t.id);
      if (d.next) setH((o) => ({ ...o, tables: o.tables.map((x) => (x.id === t.id ? { ...x, plates: Array.from({ length: 6 }, (_, n) => (n === i ? nextOption(x.plates[n] || [], useShop.getState().products) : x.plates[n] || [])) } : x)) })); else setPlate({ t: t.id, i }); }; addEventListener("message", f); return () => removeEventListener("message", f); }, [send]);
  useEffect(() => { if (!dirty) return; const f = (e: BeforeUnloadEvent) => e.preventDefault(); addEventListener("beforeunload", f); return () => removeEventListener("beforeunload", f); }, [dirty]);
  const lp = part === "tables" ? "tables" : "slides", list = h[lp] as { id: string; on: boolean }[];
  const setList = (v: unknown[]) => setH({ ...h, [lp]: v } as SiteHome);
  const patch = (id: string, p: object) => setList(list.map((x) => (x.id === id ? { ...x, ...p } : x)));
  const move = (i: number, d: number) => { const a = [...list], j = i + d; [a[i], a[j]] = [a[j], a[i]]; setList(a); };
  const orig = (id: string) => (ORIGINAL[lp] as { id: string }[]).find((x) => x.id === id);
  const addNew = () => { const id = part[0] + Date.now().toString(36);
    setList([...list, part === "slides" ? { id, on: true, tint: "blue", arr: "", pic: "jar-olive", link: "shop", title: blank(), text: blank(), btn: { ar: "تسوّق الآن", en: "Shop now" }, ghost: blank() } : { id, on: true, style: "mezze", tab: blank(), ghost: blank(), title: blank(), pics: [], plates: [[], [], [], [], [], []], more: [] }]); setOpen(id); };
  const save = async () => { if (problems.length) return void toast.error(problems[0], { duration: 6000 });
    const one = oneLanguageOnly(h, saved, A); if (one.length && !(await ask(`${A("Some words changed on one page only. The other page keeps the old words:")} ${one.slice(0, 5).join(" · ")}. ${A("Save anyway?")}`))) return;
    setBusy(true);
    try { await shop.saveSettings({ home: h }); toast.success(A("Saved. It is on the website now."), { duration: 5000 }); } catch (e) { toast.error(A(String((e as Error).message || e)), { duration: 8000 }); } setBusy(false); };
  const inStock = (t: SiteTable) => t.plates.filter((p) => p.some((id) => sells(shop.products, id))).length;
  const jump = (p: Part) => { setPart(p); setOpen(""); if (p !== "look" && page !== "") { setPage(""); setSeen(false); } };
  const tabs = (<div className="flex flex-wrap items-center gap-1.5" role="tablist">{(["blocks", "slides", "tables", "menu", "look"] as const).map((k) => (<button key={k} role="tab" aria-selected={part === k} onClick={() => jump(k)} data-testid={`hp-${k}`} className={cn("min-h-10 rounded-full px-3.5 text-[0.95rem] font-bold", part === k ? "bg-brand-600 text-white" : "bg-cream hover:bg-sand")}>{A(k === "slides" ? "Banners" : k === "tables" ? "Tables" : k === "blocks" ? "Page blocks" : k === "look" ? "Colours" : "Side menu and footer")} {k !== "menu" && k !== "look" && <small>({(h[k] || []).filter((x) => x.on !== false).length})</small>}</button>))}</div>);
  const forms = (<>
    {(part === "slides" || part === "tables") && <Btn type="button" variant="ghost" className="mb-3 min-h-11 w-full" onClick={addNew} disabled={list.length >= (part === "slides" ? 14 : 10)} data-testid="hp-add"><Plus className="size-4" />{A(part === "slides" ? "Add banner" : "Add table")}</Btn>}
    {part === "blocks" && <BlocksTab blocks={h.blocks || []} orig={ORIGINAL.blocks!} open={open} setOpen={setOpen} onChange={(blocks, f) => { setH((o) => ({ ...o, blocks })); if (f) setFocus((x) => ({ id: f, n: x.n + 1 })); }} go={(p) => { setPart(p); setOpen(""); }} />}
    {part === "menu" && <MenuTab card={card} menu={h.menu || []} foot={h.foot!} onMenu={(menu) => setH((o) => ({ ...o, menu }))} onFoot={(foot) => { setH((o) => ({ ...o, foot })); if (open !== "foot") setOpen("foot"); }} />}
    {part === "look" && <LookTab theme={h.theme || {}} onChange={(theme) => setH((o) => ({ ...o, theme }))} />}
    {(part === "slides" || part === "tables") && <div className="grid gap-2.5">{list.map((x, i) => { const s = x as SiteSlide, t = x as SiteTable, sl = part === "slides", o = orig(x.id), n = sl ? 0 : inStock(t);
      return (<Row key={x.id} testid={`hp-${x.id}`} title={pickT(lang, clean(sl ? s.title : t.tab)) || A(sl ? "New banner" : "New table")} color={sl ? COLORS.find((c) => c[0] === s.tint)?.[1] || "#eee" : STYLES.find((c) => c[0] === t.style)?.[1] || "#eee"}
        sub={sl ? pickT(lang, s.text || blank()).slice(0, 60) : <span className={cn(n < 6 && "font-bold text-bad")}>{n}/6 {A("plates in stock")}</span>} on={x.on} open={open === x.id} first={!i} last={i === list.length - 1}
        onOpen={() => setOpen(open === x.id ? "" : x.id)} onOn={(on) => patch(x.id, { on })} onMove={(d) => move(i, d)} onCopy={() => { const c = { ...clone(x), id: part[0] + Date.now().toString(36) }; const a = [...list]; a.splice(i + 1, 0, c); if (a.length <= (part === "slides" ? 14 : 10)) { setList(a); setOpen(c.id); } }}
        onReset={o ? async () => { if (await ask("Replace your changes with the original?")) setList(list.map((y) => (y.id === x.id ? clone(o) : y))); } : undefined}
        onDelete={o ? undefined : async () => { if (await ask("Delete this from the home page?")) { setList(list.filter((y) => y.id !== x.id)); setOpen(""); } }}>
        {sl ? <SlideForm s={s} set={(p) => patch(x.id, p)} /> : <TableForm t={t} set={(p) => patch(x.id, p)} pick={(n) => setPlate({ t: x.id, i: n })} />}</Row>); })}</div>}</>);
  const ib = "grid size-10 shrink-0 place-items-center rounded-full disabled:opacity-35";
  const tools = (<div className="flex flex-wrap items-center gap-1.5 text-sm">
    <span className="flex rounded-full bg-white p-0.5 shadow-sm">{([["phone", "Phone", Smartphone], ["tablet", "Tablet", Tablet], ["desktop", "Computer", Monitor]] as const).map(([d, n, I]) => <button key={d} type="button" aria-pressed={device === d} aria-label={A(n)} title={A(n)} onClick={() => setDevice(d)} data-testid={`pv-${d}`} className={cn("grid size-9 place-items-center rounded-full", device === d && "bg-brand-600 text-white")}><I className="size-4" /></button>)}</span>
    <button type="button" className="min-h-10 rounded-full bg-white px-3.5 font-bold shadow-sm" onClick={() => { setSeen(false); setPlang(plang === "ar" ? "en" : "ar"); }} data-testid="pv-lang">{plang === "ar" ? "English" : "عربي"}</button>
    {part === "look" ? <select className="h-10 rounded-full bg-white px-3 font-bold shadow-sm" aria-label={A("Page in the preview")} value={page} onChange={(e) => { setPage(e.target.value); setSeen(false); }} data-testid="pv-page">{[["", "Home page"], ["shop", "Shop page"], ["offers", "Offers page"], ["contact", "Visit us"]].map(([k, n]) => <option key={k} value={k}>{A(n)}</option>)}</select>
      : <button type="button" aria-pressed={bars} className={cn("inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 font-bold shadow-sm", bars ? "bg-white" : "bg-ink text-white")} onClick={() => setBars(!bars)} data-testid="pv-bars">{bars ? <EyeOff className="size-4" /> : <Eye className="size-4" />}{A(bars ? "Hide edit buttons" : "Show edit buttons")}</button>}</div>);
  const undoRedo = (<span className="flex gap-1"><button type="button" className={cn(ib, "bg-white shadow-sm")} disabled={!canUndo} onClick={undo} aria-label={A("Undo the last step")} title={`${A("Undo the last step")} (Ctrl+Z)`} data-testid="hp-back"><Undo2 className="size-5 rtl:-scale-x-100" /></button><button type="button" className={cn(ib, "bg-white shadow-sm")} disabled={!next.length} onClick={redo} aria-label={A("Do it again")} title={A("Do it again")} data-testid="hp-again"><Redo2 className="size-5 rtl:-scale-x-100" /></button></span>);
  const state = (<b className={cn("text-sm", dirty && problems.length > 0 ? "text-bad" : dirty ? "text-warn" : "text-good")} data-testid="hp-state">{dirty ? problems[0] || A(full ? "Not saved yet" : "Not saved yet. Press Save to put it on the website.") : `✓ ${A("Everything is saved")}`}</b>);
  const undoAll = dirty && <Btn type="button" variant="ghost" className="min-h-11" onClick={async () => { if (await ask("Undo all changes since the last save?")) { setH(saved); setOpen(""); } }} data-testid="hp-undo">{A("Undo all")}</Btn>;
  const saveBtn = <Btn type="button" className="min-h-11 px-8 text-base" disabled={busy || !dirty} onClick={save} data-testid="hp-save">{A(busy ? "Saving…" : "Save")}</Btn>;
  const preview = (<PreviewBox frame={frame} device={device} seen={seen} src={`${SITE_URL}/${plang === "en" ? "en/" : ""}${page}?preview`} />);
  const site = `${SITE_URL}/${lang === "en" ? "en/" : ""}?fresh`;
  const extra = (<>{plate && h.tables.some((x) => x.id === plate.t) && <PlatePicker title={`${pickT(lang, clean(h.tables.find((x) => x.id === plate.t)!.tab))} · ${A(PLATE[plate.i])}`} ids={h.tables.find((x) => x.id === plate.t)!.plates[plate.i] || []} onClose={() => setPlate(null)}
      onChange={(v) => setH((o) => ({ ...o, tables: o.tables.map((x) => (x.id === plate.t ? { ...x, plates: Array.from({ length: 6 }, (_, n) => (n === plate.i ? v : x.plates[n] || [])) } : x)) }))} />}{cUi}</>);
  const leave = async () => { if (!dirty || (await ask("Leave without saving? Your changes are lost."))) location.hash = "website"; };

  if (full) return (<div className="fixed inset-0 z-[45] flex flex-col bg-[#e6e8df]" data-testid="studio">
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-black/10 bg-[#f6f7f1] px-3 py-2 max-lg:justify-between max-lg:[&_[data-testid=pv-bars]]:hidden"><Btn type="button" variant="ghost" className="min-h-10 bg-white" onClick={leave} data-testid="st-exit"><ArrowLeft className="size-4 rtl:-scale-x-100" />{A("Admin")}</Btn><b className="text-lg max-xl:hidden">{A("Design on storefront")}</b>
      <div className="me-auto flex flex-wrap items-center gap-1.5">{tools}</div>{state}{undoRedo}{undoAll}{saveBtn}</div>
    <div className="flex min-h-0 flex-1 max-lg:flex-col">
      {side && <aside className="flex min-h-0 w-full shrink-0 flex-col border-e border-black/10 bg-white max-lg:h-[52%] lg:w-[430px]"><div className="border-b border-line p-3">{tabs}</div><div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3" data-panel>{forms}</div></aside>}
      <div className="relative min-h-0 min-w-0 flex-1 p-3"><button type="button" onClick={() => setSide(!side)} aria-label={A(side ? "Hide the panel" : "Show the panel")} title={A(side ? "Hide the panel" : "Show the panel")} className="absolute start-0 top-1/2 z-10 grid h-16 w-7 -translate-y-1/2 place-items-center rounded-e-xl bg-white shadow-lg max-lg:hidden" data-testid="st-side"><ChevronDown className={cn("size-5", side ? "rotate-90 rtl:-rotate-90" : "-rotate-90 rtl:rotate-90")} /></button>{preview}</div></div>{extra}</div>);

  return (<div className="pb-24">
    <div className="mb-3 flex flex-wrap items-center gap-2"><div className="me-auto"><h1 className="text-2xl font-extrabold">{A("Website home page")}</h1><p className="text-sm text-muted">{A("Press a part of the page in the preview, and its form opens here. Customers see it after you press Save.")}</p></div>
      <Btn type="button" className="min-h-11" onClick={async () => { if (!dirty || (await ask("Leave without saving? Your changes are lost."))) location.hash = "design"; }} data-testid="go-full"><Maximize2 className="size-4" />{A("Full screen")}</Btn></div>
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(320px,420px)_minmax(0,1fr)]">
      <div className="rounded-2xl bg-white p-3.5 shadow-card"><div className="mb-3">{tabs}</div>{forms}</div>
      <div className="lg:sticky lg:top-[72px]"><Btn type="button" variant="ghost" className="mb-2 w-full lg:hidden" onClick={() => setPv(!pv)}>{A(pv ? "Hide preview" : "Show preview")}</Btn>
        <div className={cn(!pv && "max-lg:hidden")}><div className="mb-2 flex flex-wrap items-center gap-2"><div className="me-auto">{tools}</div>{undoRedo}</div><div className="h-[calc(100dvh-268px)] min-h-[400px]">{preview}</div></div></div>
    </div>
    <div className={cn("fixed bottom-0 end-0 start-0 z-30 flex flex-wrap items-center justify-center gap-3 border-t p-3 shadow-2xl backdrop-blur", dirty ? "border-warn bg-[#fff4e5]/95" : "border-line bg-white/95")} data-testid="hp-bar">{state}{undoAll}{saveBtn}
      {!dirty && <a href={site} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center gap-1.5 rounded-full border-[1.5px] border-brand-600 px-4 text-sm font-bold text-brand-700"><ExternalLink className="size-4" />{A("See it on the website")}</a>}</div>
    {extra}</div>);
}

/** The real website in a frame, as large as the space allows. Phone and tablet keep their real width. */
function PreviewBox({ frame, device, seen, src }: { frame: React.RefObject<HTMLIFrameElement | null>; device: Device; seen: boolean; src: string }) {
  const { A } = useAdmin(); const box = useRef<HTMLDivElement>(null), [z, setZ] = useState({ w: 800, h: 560 });
  useEffect(() => { const e = box.current; if (!e) return; const o = new ResizeObserver(() => setZ({ w: e.clientWidth, h: e.clientHeight })); o.observe(e); return () => o.disconnect(); }, []);
  const W = device === "phone" ? 390 : device === "tablet" ? 820 : 1366, pad = device === "desktop" ? 4 : 12, k = Math.min(1, (z.w - pad) / W, device === "desktop" ? 1 : (z.h - pad) / (device === "phone" ? 580 : 900)), full = device === "desktop" && z.w - pad > W ? z.w - pad : W, H = Math.round((z.h - pad) / k);
  return (<div ref={box} dir="ltr" className="grid size-full place-items-center overflow-hidden"><div className={cn("relative overflow-hidden bg-white shadow-xl", device === "desktop" ? "rounded-xl border-2 border-black/15" : "rounded-[28px] border-[6px] border-ink")} style={{ width: full * k + pad, height: H * k + pad }}>
    {!seen && <p className="absolute inset-0 grid place-items-center text-sm text-muted">{A("Loading the preview…")}</p>}<iframe key={src} ref={frame} title={A("Preview")} src={src} data-testid="pv-frame" className="origin-top-left border-0" style={{ width: full, height: H, transform: `scale(${k})` }} /></div></div>);
}

const LOOKS: [string, SiteTheme][] = [["Masaarna olive", {}], ["Dark forest", { main: "#1F5B46", dark: "#143A2E", accent: "#B4451F", light: "#F2D16B", bg: "#FAFBF7" }], ["Pomegranate", { main: "#8E2A3E", dark: "#4A1722", accent: "#B01A5E", light: "#F6DE82", bg: "#FFFBF9" }], ["Sea blue", { main: "#1F5673", dark: "#14394C", accent: "#C2410C", light: "#F6DE82", bg: "#F9FBFC" }], ["Coffee", { main: "#6B4A2F", dark: "#3B281A", accent: "#A63A1B", light: "#F2CF7A", bg: "#FCFAF6" }]];
const BASE: Required<Omit<SiteTheme, "round">> = { main: "#47552F", dark: "#2C361F", accent: "#B01A5E", light: "#F6DE82", bg: "#FBFBF6" };
const lum = (c: string) => { const v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
/** what makes words unreadable, in plain words. Stops a save. */
export function themeProblems(t: SiteTheme | undefined, A: (s: string) => string): string[] {
  if (!t) return []; const c = { ...BASE, ...Object.fromEntries(Object.entries(t).filter(([, v]) => v)) } as typeof BASE, out: string[] = [];
  if (contrast(c.main, "#FFFFFF") < 4.5) out.push(A("Button colour: choose a darker one, the white words cannot be read."));
  if (contrast(c.dark, "#FFFFFF") < 7) out.push(A("Dark parts: choose a darker colour, the white words cannot be read."));
  if (contrast(c.accent, c.bg) < 4) out.push(A("Price and offer colour: it is too close to the page background."));
  if (contrast(c.light, c.dark) < 4.5) out.push(A("Highlight: choose a lighter colour."));
  if (contrast(c.bg, "#20281A") < 11) out.push(A("Page background: choose a lighter colour."));
  return out;
}
function LookTab({ theme, onChange }: { theme: SiteTheme; onChange: (t: SiteTheme) => void }) {
  const { A } = useAdmin(); const now = { ...BASE, ...theme }; const same = (t: SiteTheme) => (Object.keys(BASE) as (keyof typeof BASE)[]).every((k) => (t[k] || BASE[k]).toLowerCase() === (theme[k] || BASE[k]).toLowerCase());
  return (<div className="grid gap-5" data-testid="look"><p className="text-sm text-muted">{A("Colours of every page of the website. Choose a ready look, or change one colour.")}</p>
    <div className="grid grid-cols-2 gap-2">{LOOKS.map(([n, t]) => { const c = { ...BASE, ...t }; return (<button key={n} type="button" aria-pressed={same(t)} onClick={() => onChange({ ...t, round: theme.round })} data-testid={`look-${n.split(" ")[0].toLowerCase()}`} className={cn("overflow-hidden rounded-2xl border-2 bg-white text-start", same(t) ? "border-brand-600 ring-2 ring-brand-100" : "border-line")}><span className="flex h-12">{[c.main, c.dark, c.accent, c.light, c.bg].map((x, i) => <i key={i} className="flex-1" style={{ background: x }} />)}</span><b className="block px-3 py-2 text-sm">{A(n)}</b></button>); })}</div>
    <div className="grid gap-2.5">{([["main", "Buttons and links"], ["dark", "Dark parts: footer, bottom bar"], ["accent", "Prices on offer, active links"], ["light", "Highlight: basket button"], ["bg", "Page background"]] as const).map(([k, n]) => (<label key={k} className="flex items-center gap-3 rounded-2xl border border-line p-2 ps-3"><span className="flex-1 font-semibold">{A(n)}</span><code dir="ltr" className="text-xs text-muted">{now[k]}</code><input type="color" value={now[k]} onChange={(e) => onChange({ ...theme, [k]: e.target.value })} className="h-11 w-14 cursor-pointer rounded-xl border border-line bg-white p-0.5" data-testid={`look-${k}`} /></label>))}</div>
    <div className="grid gap-1.5"><b>{A("Corners")}</b><div className="grid grid-cols-3 gap-2" role="group">{([["soft", "Round", "rounded-2xl"], ["less", "Slightly round", "rounded-md"], ["none", "Square", "rounded-none"]] as const).map(([k, n, r]) => <button key={k} type="button" aria-pressed={(theme.round || "soft") === k} onClick={() => onChange({ ...theme, round: k })} data-testid={`look-r-${k}`} className={cn("grid justify-items-center gap-1.5 rounded-xl border-2 p-2.5 text-sm font-semibold", (theme.round || "soft") === k ? "border-brand-600 bg-brand-50" : "border-line")}><i className={cn("h-8 w-14 border-2 border-ink bg-sand", r)} />{A(n)}</button>)}</div></div>
    <Btn type="button" variant="link" className="w-fit" onClick={() => onChange({})} data-testid="look-reset"><RotateCcw className="size-4" />{A("Back to the original colours")}</Btn></div>);
}
