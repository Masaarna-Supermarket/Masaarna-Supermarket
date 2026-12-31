"use client";
// Website home page editor (D-58): the slides and the "build your table" block of masaarnasupermarket.ae.
// Saved in settings.home. The website (repo masaarna-website, src/render.js) reads it live. The preview is the real website
// in a frame: it receives the unsaved draft by postMessage and draws it without saving anything.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, ChevronDown, ExternalLink, Monitor, Plus, RotateCcw, Smartphone, Trash2, X } from "lucide-react";
import { useShop } from "@/lib/store";
import type { Bi, Product, SiteHome, SiteSlide, SiteTable } from "@/lib/types";
import original from "@/data/site-home.json";
import { MediaInput } from "../media/MediaLibrary";
import { Btn, Panel, Switch, Tag, inputCls, useAdmin, useConfirm } from "./kit";
import { cn, money, pickT } from "./util";

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://masaarnasupermarket.ae";
const ORIGINAL = original as unknown as SiteHome;
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const blank = (): Bi => ({ en: "", ar: "" });
const clean = (b?: Bi): Bi => ({ en: (b?.en || "").replace(/\s*\{[01]\}\s*/g, " ").trim(), ar: (b?.ar || "").replace(/\s*\{[01]\}\s*/g, " ").trim() });
const COLORS: [string, string, string][] = [["pistachio", "#D5E2A8", "Green"], ["lemon", "#F6DE82", "Yellow"], ["pink", "#F4C6D6", "Pink"], ["blue", "#D9E8EC", "Light blue"], ["coffee", "#E3D3C0", "Coffee"], ["dark", "#2C361F", "Dark olive"]];
const STYLES: [string, string, string][] = [["mezze", "#F4DCE6", "Pink tablecloth"], ["breakfast", "#F6DE82", "Morning sun"], ["lunch", "#C9DB92", "Green picnic"], ["dinner", "#35432A", "Candle light"], ["event", "#B01A5E", "Party"], ["gift", "#FBE4EA", "Flowers"], ["nuts", "#1E2547", "Night sky"]];
const ARR: [string, string[]][] = [["jars", ["jar-olive", "jar-makdous"]], ["kibbeh", ["sambousek2", "kibbeh"]], ["nuts", ["walnut", "pistachio"]], ["gift", ["mosaic", "pot"]]];
const PICS = ["jar-olive", "jar-herbs", "jar-makdous", "jar-chilli", "jar-black", "jar-labneh", "labnehballs", "halloumi", "hummus", "olives", "turnip", "cucumber", "kibbeh", "sambousek2", "chops", "tawook", "walnut", "pistachio", "coffee", "pot", "mosaic", "burner", "choc", "maamoul", "molasses", "paprika", "zaatar"];
const LINKS: [string, string][] = [["shop", "All products"], ["shop?c=sale", "Offers"], ["shop?c=fruits", "Fruit"], ["shop?c=veg", "Vegetables and herbs"], ["shop?c=dairy", "Dairy and cheese"], ["shop?c=meat", "Meat and ready to cook"], ["shop?c=mezze", "Pickles and olives"], ["shop?c=sweets", "Sweets and bakery"], ["shop?c=snacks", "Nuts and snacks"], ["shop?c=pantry", "Pantry"], ["shop?c=spices", "Spices and zaatar"], ["shop?c=drinks", "Drinks and coffee"], ["shop?c=home", "Home and gifts"], ["delivery", "Delivery and payment"], ["contact", "Visit us"]];
const PLATE = ["Middle plate", "Top left", "Top right", "Bottom left", "Bottom right", "Bottom middle"];
const img = (n: string) => `${SITE_URL}/img/h/${n}.webp`;
type Show = { slide?: string; table?: string; jump?: boolean };

/** What stops a save, in plain words. Empty = fine. */
export function homeProblems(h: SiteHome, A: (s: string) => string): string[] {
  const out: string[] = [], name = (b?: Bi) => clean(b).ar || clean(b).en;
  if (!h.slides.some((s) => s.on)) out.push(A("Keep at least one banner shown."));
  h.slides.forEach((s, i) => { if (s.on && !name(s.title) && !(s.image && s.full)) out.push(`${A("Banner")} ${i + 1}: ${A("write a title, or use a full picture.")}`);
    if (s.on && s.link && !LINKS.some(([l]) => l === s.link) && !/^https:\/\/\S+$/.test(s.link)) out.push(`${A("Banner")} ${i + 1}: ${A("the link must start with https://")}`); });
  h.tables.forEach((t) => { if (!t.on) return; if (!name(t.tab) || !name(t.title)) out.push(`${name(t.tab) || A("New table")}: ${A("write the tab name and the heading.")}`);
    if (t.plates.filter((p) => p.length).length < 3) out.push(`${name(t.tab) || A("New table")}: ${A("choose products for at least 3 plates.")}`); });
  return out;
}

function BiInput({ label, value, onChange, area, testid }: { label: string; value?: Bi; onChange: (v: Bi) => void; area?: boolean; testid?: string }) {
  const { A } = useAdmin(); const v = value || blank(); const El = area ? "textarea" : "input";
  return (<div className="grid gap-2 sm:grid-cols-2">{(["ar", "en"] as const).map((l) => (<label key={l} className="grid gap-1"><span className="text-sm font-semibold">{A(label)} ({l === "en" ? "English" : "عربي"})</span>
    <El dir={l === "ar" ? "rtl" : "ltr"} rows={area ? 2 : undefined} className={inputCls} value={v[l] || ""} onChange={(e) => onChange({ ...v, [l]: e.target.value })} data-testid={testid && `${testid}-${l}`} /></label>))}</div>);
}
function Swatches({ label, items, value, onChange, testid }: { label: string; items: [string, string, string][]; value: string; onChange: (v: string) => void; testid: string }) {
  const { A } = useAdmin();
  return (<div className="grid gap-1"><span className="text-sm font-semibold">{A(label)}</span><div className="flex flex-wrap gap-1.5" role="group">{items.map(([k, c, n]) => (
    <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)} data-testid={`${testid}-${k}`} className={cn("flex min-h-9 items-center gap-2 rounded-full border-2 px-2.5 text-sm", value === k ? "border-brand-600 bg-brand-50 font-bold" : "border-line bg-white")}>
      <i className="size-5 rounded-full border border-black/10" style={{ background: c }} />{A(n)}</button>))}</div></div>);
}
/** Ordered product list with search. The first one in stock is what customers see. */
function ProductList({ ids, onChange, testid }: { ids: string[]; onChange: (v: string[]) => void; testid: string }) {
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
    <input className={inputCls} placeholder={A("Add a product: type a name, code or barcode…")} value={q} onChange={(e) => setQ(e.target.value)} data-testid="pl-search" />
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
          {ARR.map(([k, n]) => thumb(!s.pic && s.arr === k, k, n, () => set({ arr: k, pic: "" })))}{PICS.map((n) => thumb(s.pic === n, `one-${n}`, [n], () => set({ pic: n })))}</div></>}</div>
  </div>);
}

function TableForm({ t, set }: { t: SiteTable; set: (p: Partial<SiteTable>) => void }) {
  const { A } = useAdmin(); const ask = t.ask || { on: false, label: blank(), msg: blank() };
  const six = Array.from({ length: 6 }, (_, i) => t.plates[i] || []);
  return (<div className="grid gap-4 p-4 [&>*]:min-w-0">
    <BiInput label="Tab name" value={t.tab} onChange={(tab) => set({ tab })} testid="tb-tab" />
    <BiInput label="Heading" value={clean(t.title)} onChange={(title) => set({ title })} testid="tb-title" />
    <BiInput label="Big word behind the heading" value={t.ghost} onChange={(ghost) => set({ ghost })} testid="tb-ghost" />
    <Swatches label="Look" items={STYLES} value={t.style} onChange={(style) => set({ style })} testid="tb-style" />
    <div><b className="text-sm">{A("The 6 plates")}</b><p className="mb-2 text-sm text-muted">{A("The first product in stock is shown. The others appear when the customer taps the swap arrows. Prices and stock come from Products.")}</p>
      <div className="grid gap-3 xl:grid-cols-2">{six.map((ids, i) => (<fieldset key={i} className="min-w-0 rounded-xl border border-line p-2.5"><legend className="px-1 text-sm font-bold">{i + 1}. {A(PLATE[i])}</legend>
        <ProductList ids={ids} onChange={(v) => set({ plates: six.map((x, j) => (j === i ? v : x)) })} testid={`plate-${i + 1}`} /></fieldset>))}</div></div>
    <div><b className="mb-1 block text-sm">{A("Extras on the side")}</b><ProductList ids={t.more} onChange={(more) => set({ more })} testid="tb-more" /></div>
    <div className="grid gap-2"><label className="flex items-center gap-2.5"><Switch checked={!!ask.on} onChange={(on) => set({ ask: { ...ask, on } })} label={A("Show a WhatsApp question button")} />{A("Show a WhatsApp question button")}</label>
      {ask.on && <><BiInput label="Button" value={ask.label} onChange={(label) => set({ ask: { ...ask, label } })} testid="tb-ask" /><BiInput label="Message the customer sends" value={ask.msg} onChange={(msg) => set({ ask: { ...ask, msg } })} area /></>}</div>
  </div>);
}

function Row({ title, sub, color, on, open, first, last, onOpen, onOn, onMove, onReset, onDelete, children, testid }: { title: string; sub?: React.ReactNode; color: string; on: boolean; open: boolean; first: boolean; last: boolean; onOpen: () => void; onOn: (v: boolean) => void; onMove: (d: number) => void; onReset?: () => void; onDelete?: () => void; children: React.ReactNode; testid: string }) {
  const { A } = useAdmin(); const ib = "grid size-9 shrink-0 place-items-center rounded-full hover:bg-sand disabled:opacity-25 max-sm:size-8";
  return (<div className={cn("overflow-hidden rounded-2xl border-[1.5px]", open ? "border-brand-500" : "border-line")} data-testid={testid}>
    <div className="flex items-center gap-2 bg-white p-2.5"><i className="size-9 shrink-0 rounded-lg border border-black/10" style={{ background: color }} />
      <button type="button" onClick={onOpen} aria-expanded={open} className="flex min-w-0 flex-1 items-center gap-2 text-start" data-testid="row-open"><span className="min-w-0 flex-1"><b className={cn("block truncate", !on && "opacity-50")}>{title}</b><small className="block truncate text-muted">{sub}</small></span><ChevronDown className={cn("size-5 shrink-0 transition-transform", open && "rotate-180")} /></button>
      <Switch checked={on} onChange={onOn} label={A("Shown")} /><button type="button" className={ib} disabled={first} onClick={() => onMove(-1)} aria-label={A("Up")} data-testid="row-up"><ArrowUp className="size-4" /></button><button type="button" className={ib} disabled={last} onClick={() => onMove(1)} aria-label={A("Down")} data-testid="row-down"><ArrowDown className="size-4" /></button></div>
    {open && <div className="border-t border-line">{children}<div className="flex flex-wrap gap-2 border-t border-line p-3">{onReset && <Btn type="button" variant="ghost" onClick={onReset} data-testid="row-reset"><RotateCcw className="size-4" />{A("Back to the original")}</Btn>}{onDelete && <Btn type="button" variant="ghost" className="border-bad text-bad" onClick={onDelete} data-testid="row-del"><Trash2 className="size-4" />{A("Delete")}</Btn>}</div></div>}
  </div>);
}

export function WebsitePage() {
  const { lang, A } = useAdmin(); const ready = useShop((s) => s.ready);
  // wait for the database, so an early click can never save the original over the owner's version
  if (!ready) return <p className="text-muted">{A("Loading…")}</p>;
  return <Editor key="ed" lang={lang} />;
}
function Editor({ lang }: { lang: "ar" | "en" }) {
  const { A } = useAdmin(); const shop = useShop(); const [ask, cUi] = useConfirm();
  const saved = useMemo<SiteHome>(() => { const h = shop.settings.home; return clone(h?.slides?.length ? { slides: h.slides, tables: h.tables || ORIGINAL.tables } : ORIGINAL); }, [shop.settings.home]);
  const [h, setH] = useState<SiteHome>(saved), [open, setOpen] = useState(""), [part, setPart] = useState<"slides" | "tables">("slides"), [busy, setBusy] = useState(false);
  const [device, setDevice] = useState<"phone" | "desktop">("phone"), [plang, setPlang] = useState(lang), [seen, setSeen] = useState(false), [pv, setPv] = useState(false);
  const dirty = JSON.stringify(h) !== JSON.stringify(saved), problems = homeProblems(h, A);
  const frame = useRef<HTMLIFrameElement>(null), cur = useRef({ h, show: {} as Show });
  const send = useCallback((jump?: boolean) => { frame.current?.contentWindow?.postMessage({ type: "masaarna-home", home: cur.current.h, show: { ...cur.current.show, jump } }, new URL(SITE_URL).origin); }, []);
  useEffect(() => { cur.current = { h, show: open ? (part === "slides" ? { slide: open } : { table: open }) : {} }; const t = setTimeout(() => send(false), 250); return () => clearTimeout(t); }, [h, open, part, send]);
  useEffect(() => { send(true); }, [open, part, send]);
  useEffect(() => { const f = (e: MessageEvent) => { if (e.origin === new URL(SITE_URL).origin && e.data?.type === "masaarna-ready") { setSeen(true); send(true); } }; addEventListener("message", f); return () => removeEventListener("message", f); }, [send]);
  useEffect(() => { if (!dirty) return; const f = (e: BeforeUnloadEvent) => e.preventDefault(); addEventListener("beforeunload", f); return () => removeEventListener("beforeunload", f); }, [dirty]);
  const list = h[part] as { id: string; on: boolean }[];
  const setList = (v: unknown[]) => setH({ ...h, [part]: v } as SiteHome);
  const patch = (id: string, p: object) => setList(list.map((x) => (x.id === id ? { ...x, ...p } : x)));
  const move = (i: number, d: number) => { const a = [...list], j = i + d; [a[i], a[j]] = [a[j], a[i]]; setList(a); };
  const orig = (id: string) => (ORIGINAL[part] as { id: string }[]).find((x) => x.id === id);
  const addNew = () => { const id = part[0] + Date.now().toString(36);
    setList([...list, part === "slides" ? { id, on: true, tint: "blue", arr: "", pic: "jar-olive", link: "shop", title: blank(), text: blank(), btn: { ar: "تسوّق الآن", en: "Shop now" }, ghost: blank() } : { id, on: true, style: "mezze", tab: blank(), ghost: blank(), title: blank(), pics: [], plates: [[], [], [], [], [], []], more: [] }]); setOpen(id); };
  const save = async () => { if (problems.length) return void toast.error(problems[0], { duration: 6000 }); setBusy(true);
    try { await shop.saveSettings({ home: h }); toast.success(A("Saved. The website shows it within 5 minutes."), { duration: 5000 }); } catch (e) { toast.error(A(String((e as Error).message || e)), { duration: 8000 }); } setBusy(false); };
  const inStock = (t: SiteTable) => t.plates.filter((p) => p.some((id) => (shop.products.find((x) => x.id === id)?.stock || 0) > 0)).length;
  const W = device === "phone" ? 390 : 1280, H = device === "phone" ? 780 : 900, K = device === "phone" ? 0.86 : 0.3;
  return (<div className="pb-24">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div><h1 className="text-2xl font-extrabold">{A("Website home page")}</h1><p className="text-sm text-muted">{A("The banners and tables on masaarnasupermarket.ae. Customers see a change only after you press Save.")}</p></div>
      <a href={`${SITE_URL}/${lang === "en" ? "en/" : ""}?fresh`} target="_blank" rel="noopener" className="inline-flex items-center gap-1 text-sm font-bold text-brand-700 underline"><ExternalLink className="size-4" />{A("Open the website")}</a></div>
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_auto]">
      <Panel className="mb-0">
        <div className="mb-3 flex flex-wrap items-center gap-1.5" role="tablist">{(["slides", "tables"] as const).map((k) => (<button key={k} role="tab" aria-selected={part === k} onClick={() => { setPart(k); setOpen(""); }} data-testid={`hp-${k}`} className={cn("min-h-10 rounded-full px-4 font-bold", part === k ? "bg-brand-600 text-white" : "bg-cream")}>{A(k === "slides" ? "Banners" : "Tables")} <small>({h[k].filter((x) => x.on).length})</small></button>))}
          <Btn type="button" variant="ghost" className="ms-auto" onClick={addNew} disabled={list.length >= (part === "slides" ? 8 : 10)} data-testid="hp-add"><Plus className="size-4" />{A(part === "slides" ? "Add banner" : "Add table")}</Btn></div>
        <div className="grid gap-2.5">{list.map((x, i) => { const s = x as SiteSlide, t = x as SiteTable, sl = part === "slides", o = orig(x.id), n = sl ? 0 : inStock(t);
          return (<Row key={x.id} testid={`hp-${x.id}`} title={pickT(lang, clean(sl ? s.title : t.tab)) || A(sl ? "New banner" : "New table")} color={sl ? COLORS.find((c) => c[0] === s.tint)?.[1] || "#eee" : STYLES.find((c) => c[0] === t.style)?.[1] || "#eee"}
            sub={sl ? pickT(lang, s.text || blank()).slice(0, 60) : <span className={cn(n < 6 && "font-bold text-bad")}>{n}/6 {A("plates in stock")}</span>} on={x.on} open={open === x.id} first={!i} last={i === list.length - 1}
            onOpen={() => setOpen(open === x.id ? "" : x.id)} onOn={(on) => patch(x.id, { on })} onMove={(d) => move(i, d)}
            onReset={o ? async () => { if (await ask("Replace your changes with the original?")) setList(list.map((y) => (y.id === x.id ? clone(o) : y))); } : undefined}
            onDelete={o ? undefined : async () => { if (await ask("Delete this from the home page?")) { setList(list.filter((y) => y.id !== x.id)); setOpen(""); } }}>
            {sl ? <SlideForm s={s} set={(p) => patch(x.id, p)} /> : <TableForm t={t} set={(p) => patch(x.id, p)} />}</Row>); })}</div>
      </Panel>
      <div className="lg:sticky lg:top-20"><Btn type="button" variant="ghost" className="mb-2 w-full lg:hidden" onClick={() => setPv(!pv)}>{A(pv ? "Hide preview" : "Show preview")}</Btn>
        <div className={cn(!pv && "max-lg:hidden")}><div className="mb-2 flex items-center gap-1.5 text-sm"><b className="flex-1">{A("Preview")}</b>
          {(["phone", "desktop"] as const).map((d) => <button key={d} type="button" aria-pressed={device === d} aria-label={A(d === "phone" ? "Phone" : "Computer")} onClick={() => setDevice(d)} data-testid={`pv-${d}`} className={cn("grid size-9 place-items-center rounded-full", device === d ? "bg-brand-600 text-white" : "bg-white")}>{d === "phone" ? <Smartphone className="size-4" /> : <Monitor className="size-4" />}</button>)}
          <button type="button" className="min-h-9 rounded-full bg-white px-3 font-bold" onClick={() => { setSeen(false); setPlang(plang === "ar" ? "en" : "ar"); }} data-testid="pv-lang">{plang === "ar" ? "English" : "عربي"}</button></div>
          <div dir="ltr" className="relative overflow-hidden rounded-3xl border-4 border-ink bg-white" style={{ width: W * K + 8, height: H * K + 8, maxWidth: "100%" }}>{!seen && <p className="absolute inset-0 grid place-items-center text-sm text-muted">{A("Loading the preview…")}</p>}
            <iframe ref={frame} title={A("Preview")} src={`${SITE_URL}/${plang === "en" ? "en/" : ""}?preview`} data-testid="pv-frame" className="origin-top-left border-0" style={{ width: W, height: H, transform: `scale(${K})` }} /></div>
          <small className="mt-1 block text-muted">{A("Not saved yet: only you see this.")}</small></div></div>
    </div>
    {(dirty || busy) && <div className="fixed inset-x-0 bottom-0 z-30 flex flex-wrap items-center justify-center gap-3 border-t border-line bg-white/95 p-3 shadow-2xl backdrop-blur" data-testid="hp-bar"><b className={cn("text-sm", problems.length && "text-bad")}>{problems[0] || A("You have unsaved changes")}</b>
      <Btn type="button" variant="ghost" onClick={async () => { if (await ask("Undo all changes since the last save?")) { setH(saved); setOpen(""); } }} data-testid="hp-undo">{A("Undo")}</Btn><Btn type="button" className="min-h-11 px-8 text-base" disabled={busy} onClick={save} data-testid="hp-save">{A(busy ? "Saving…" : "Save")}</Btn></div>}
    {cUi}
  </div>);
}
