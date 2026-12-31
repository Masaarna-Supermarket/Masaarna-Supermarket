"use client";
// Products page (D-61): problem filters with counts, every field editable in the list, bulk edit on everything that matches.
import { useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Copy, ExternalLink, Images, Pencil, Plus, Search, Trash2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { useShop } from "@/lib/store";
import type { Product } from "@/lib/types";
import { LIST_KEYS, type ListKey } from "@/lib/catalog-helpers";
import { brandList, endOffer, featIds, featuresOf, mainPrice, oldMainOf, parseUntil, perKgOf, salePct, setMainPrice, startOffer, weightVariants, weightsOf } from "@/lib/catalog-model";
import { MediaPicker } from "../media/MediaLibrary";
import { cn, money, pickT } from "./util";
import { Btn, Switch, Tag, inputCls, useAdmin, useConfirm } from "./kit";
import { ExcelBar } from "./excel";
import { phenixDef, productsDef, talabatDef } from "./excel-defs";
import { setPins } from "./collections";
import { StoreUpdate } from "./store-update";
import { ProductModal } from "./product-form";
import { SITE_URL } from "./pages-website";

const norm = (s: string) => String(s || "").toLowerCase().replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 1632)).replace(/[ً-ْـ]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي");
const photo = (p: Product) => (String(p.image || "").match(/https?:\/\/[^\s,]+|data:[^\s]+/) || [])[0] || "", tiny = (u: string) => (/dhmedia\.io|deliveryhero\.io/.test(u) ? u.split("?")[0] + "?width=160" : u);
const r2 = (n: number) => Math.round(n * 100) / 100;
type Check = [key: string, label: string, test: (p: Product, x: { low: number; dup: Set<string>; now: number }) => boolean];
const CHECKS: Check[] = [
  ["nophoto", "No photo", (p) => !photo(p)], ["zero", "Stock 0", (p) => p.stock <= 0], ["low", "Low stock", (p, x) => p.stock > 0 && p.stock <= x.low], ["hidden", "Hidden", (p) => !p.active], ["shown", "Shown in shop", (p) => p.active],
  ["offer", "On offer", (p) => salePct(p) > 0], ["ar-draft", "Arabic name to check", (p) => !!p.tags?.includes("ar-draft") || !p.name.ar], ["nobarcode", "No barcode", (p) => !p.barcode], ["dup", "Repeated barcode", (p, x) => !!p.barcode && x.dup.has(p.barcode)],
  ["noprice", "No price", (p) => !(p.price > 0) || !!p.demoPrice], ["weight", "Sold by weight", (p) => p.variants.length > 0], ["nodesc", "No description", (p) => !p.desc?.ar && !p.desc?.en], ["nobrand", "No brand", (p) => !p.brand], ["photos", "Several photos", (p) => !!p.images?.length], ["new", "Added in 7 days", (p, x) => x.now - p.createdAt < 7 * 864e5],
];
type F = { q: string; cat: string; brand: string; on: string[]; min: string; max: string; sort: string };
const F0: F = { q: "", cat: "", brand: "", on: [], min: "", max: "", sort: "" };
const SORTS: [string, string][] = [["", "Shop order"], ["new", "Newest first"], ["name", "Name"], ["lo", "Lowest price"], ["hi", "Highest price"], ["stock", "Lowest stock"], ["sold", "Most sold"]];
type Act = [key: string, label: string, field: "num" | "text" | "cat" | "brand" | "date" | "weights" | "none" | "feat" | "pct-date"];
const ACTS: [string, Act[]][] = [
  ["Show and hide", [["show", "Show in shop", "none"], ["hide", "Hide from shop", "none"]]],
  ["Price", [["price", "Set price", "num"], ["pct", "Change price by %", "num"], ["addprice", "Add or take off AED", "num"], ["round", "Round the price to 0.25", "none"]]],
  ["Stock", [["stock", "Set stock", "num"], ["addstock", "Add to stock", "num"]]],
  ["Offers", [["offer", "Put on offer: % off", "pct-date"], ["until", "Offer: set the last day", "date"], ["endoffer", "End offer", "none"]]],
  ["Details", [["cat", "Move to category", "cat"], ["brand", "Set brand", "brand"], ["size", "Set the size shown", "text"], ["weights", "Set weights (grams)", "weights"], ["addtag", "Add a search word", "text"], ["rmtag", "Remove a search word", "text"], ["featured", "Mark as featured", "none"], ["unfeatured", "Not featured", "none"], ["arok", "Arabic name is correct", "none"]]],
  ["Home collections", [["pin:popular", "Add to Most popular", "none"], ["pin:best", "Add to Bestsellers", "none"], ["pin:new", "Add to New arrivals", "none"], ["unpin:popular", "Remove from Most popular", "none"], ["unpin:best", "Remove from Bestsellers", "none"], ["unpin:new", "Remove from New arrivals", "none"]]],
];

/** a value that saves when you leave the box or press Enter */
function Cell({ value, onSave, type = "number", label, className, dir = "ltr", testid }: { value: string | number; onSave: (v: string) => Promise<unknown> | void; type?: string; label: string; className?: string; dir?: "ltr" | "rtl"; testid?: string }) {
  const [v, setV] = useState(String(value)), [was, setWas] = useState(value); if (was !== value) { setWas(value); setV(String(value)); }
  return <input type={type} min={type === "number" ? 0 : undefined} step="any" dir={dir} aria-label={label} title={label} value={v} data-testid={testid} onChange={(e) => setV(e.target.value)} onFocus={(e) => type === "number" && e.target.select()}
    onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); if (e.key === "Escape") setV(String(value)); }} onBlur={() => { if (v !== String(value)) void onSave(v); }} className={cn("h-10 rounded-lg border-[1.5px] border-line bg-white px-2 outline-none focus:border-brand-600", className)} />;
}

export function Products({ importModal }: { importModal: (open: boolean, close: () => void) => React.ReactNode }) {
  const { lang, A, can } = useAdmin(); const shop = useShop(); const s = shop.settings; const [ask, confirmUi] = useConfirm(); const [now] = useState(() => Date.now());
  const [f, setF] = useState<F>(() => { try { return { ...F0, sort: sessionStorage.getItem("ms_products_sort") || "" }; } catch { return F0; } }), [more, setMore] = useState(60), [wide, setWide] = useState(false);
  const [edit, setEdit] = useState<Product | "new" | null>(null), [imp, setImp] = useState(false), [pics, setPics] = useState<Product | null>(null), [open, setOpen] = useState(""), [tools, setToolsS] = useState(() => { try { return sessionStorage.getItem("ms_p_tools") === "1"; } catch { return false; } });
  const [sel, setSel] = useState<Set<string>>(new Set()), [act, setAct] = useState("price"), [val, setVal] = useState(""), [val2, setVal2] = useState(""), [prog, setProg] = useState<[number, number] | null>(null); const stop = useRef(false);
  const setTools = (v: boolean) => { setToolsS(v); try { sessionStorage.setItem("ms_p_tools", v ? "1" : "0"); } catch { /* blocked */ } };
  const set = (p: Partial<F>) => { const n = { ...f, ...p }; setF(n); setMore(60); try { sessionStorage.setItem("ms_products_sort", n.sort); } catch { /* blocked */ } };
  const feats = featuresOf(shop.features).filter((x) => x.active && x.kind !== "text"), curFeat = feats.find((x) => "feat:" + x.id === act), kind = curFeat ? "feat" : ACTS.flatMap(([, l]) => l).find(([k]) => k === act)?.[2] || "none";
  const ctx = useMemo(() => { const c = new Map<string, number>(); for (const p of shop.products) if (p.barcode) c.set(p.barcode, (c.get(p.barcode) || 0) + 1); return { low: s.lowStock, now, dup: new Set([...c].filter(([, n]) => n > 1).map(([b]) => b)) }; }, [shop.products, s.lowStock, now]);
  const base = useMemo(() => { const w = norm(f.q).split(/\s+/).filter(Boolean);
    return shop.products.filter((p) => { if (f.cat && p.cat !== f.cat) return false; if (f.brand && p.brand !== f.brand) return false; const m = mainPrice(p); if (f.min && m < +f.min) return false; if (f.max && m > +f.max) return false; if (!w.length) return true;
      const h = norm([p.name.en, p.name.ar, p.brand, p.code, p.barcode, p.id, p.size, ...(p.tags || [])].join(" ")); return w.every((x) => h.includes(x)); }); }, [shop.products, f.q, f.cat, f.brand, f.min, f.max]);
  const checks = CHECKS.filter(([k]) => f.on.includes(k)), counts = useMemo(() => Object.fromEntries(CHECKS.map(([k, , t]) => [k, base.filter((p) => checks.every(([c, , x]) => c === k || x(p, ctx)) && t(p, ctx)).length])), [base, ctx, f.on]); // eslint-disable-line react-hooks/exhaustive-deps
  const list = useMemo(() => { const l = base.filter((p) => checks.every(([, , t]) => t(p, ctx))); const by: Record<string, (a: Product, b: Product) => number> = { new: (a, b) => b.createdAt - a.createdAt, name: (a, b) => pickT(lang, a.name).localeCompare(pickT(lang, b.name), lang), lo: (a, b) => mainPrice(a) - mainPrice(b), hi: (a, b) => mainPrice(b) - mainPrice(a), stock: (a, b) => a.stock - b.stock, sold: (a, b) => (b.sold || 0) - (a.sold || 0) }; return by[f.sort] ? l.sort(by[f.sort]) : l; }, [base, ctx, f.on, f.sort, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = list.slice(0, more), filtered = JSON.stringify(f) !== JSON.stringify(F0), ok = can("products.edit"), brands = useMemo(() => brandList(s, shop.products), [s, shop.products]);
  const save = async (p: Product, msg = "Saved") => { try { await shop.saveItem("products", p); toast.success(A(msg), { id: "p-saved" }); } catch (e) { toast.error(String((e as Error).message || e), { duration: 8000 }); } };
  const fresh = (id: string) => structuredClone(useShop.getState().products.find((x) => x.id === id)!);
  const apply1 = (p: Product, n: number): Product | null => {
    if (act === "show") p.active = true; if (act === "hide") p.active = false; if (act === "featured") p.featured = true; if (act === "unfeatured") p.featured = false; if (act === "arok") p.tags = (p.tags || []).filter((x) => x !== "ar-draft");
    if (act === "price") { if (!(n > 0)) return null; setMainPrice(p, n); p.demoPrice = false; }
    if (act === "pct") { if (!n || n <= -100) return null; setMainPrice(p, r2(mainPrice(p) * (1 + n / 100))); } if (act === "addprice") { const x = r2(mainPrice(p) + n); if (!n || !(x > 0)) return null; setMainPrice(p, x); }
    if (act === "round") setMainPrice(p, Math.max(0.25, Math.round(mainPrice(p) * 4) / 4));
    if (act === "stock") p.stock = Math.max(0, Math.round(n) || 0); if (act === "addstock") p.stock = Math.max(0, p.stock + (Math.round(n) || 0));
    if (act === "offer") { if (!(n > 0 && n < 100)) return null; const b = oldMainOf(p) ?? mainPrice(p); startOffer(p, r2(b * (1 - n / 100)), val2 ? { until: parseUntil(val2) } : {}); }
    if (act === "until") { if (!salePct(p) || !val) return null; p.offer = { ...(p.offer || {}), until: parseUntil(val) }; startOffer(p, mainPrice(p), { until: parseUntil(val) }); }
    if (act === "endoffer") { if (!salePct(p)) return null; endOffer(p); }
    if (act === "cat") { if (!val) return null; p.cat = val; } if (act === "brand") p.brand = val.trim(); if (act === "size") { if (p.variants.length) return null; p.size = val.trim(); }
    if (act === "weights") { const g = val.split(/[ ,،]+/).map(Number).filter((x) => x > 0); if (!g.length || !p.variants.length) return null; const k = perKgOf(p); p.variants = weightVariants(k, g); p.price = p.variants[0].price; }
    if (act === "addtag") { if (!val.trim()) return null; p.tags = [...new Set([...(p.tags || []), val.trim()])]; } if (act === "rmtag") p.tags = (p.tags || []).filter((x) => x !== val.trim());
    if (curFeat) { const cur = featIds(p, curFeat); p.feat = { ...(p.feat || {}) }; if (!val) delete p.feat[curFeat.id]; else p.feat[curFeat.id] = curFeat.kind === "multi" || curFeat.kind === "color" ? [...new Set([...cur, val])] : curFeat.kind === "yesno" ? val === "yes" : val; }
    return p;
  };
  const bulk = async () => {
    const ids = [...sel], n = Number(val); if (["num", "pct-date"].includes(kind) && (val === "" || !Number.isFinite(n))) return void toast.error(A("Write a value first"), { duration: 5000 });
    if (ids.length > 20 && !(await ask(`${A("Change this many products?")} ${ids.length}`))) return;
    if (/^(un)?pin:/.test(act)) { const [mode, k] = act.split(":") as ["pin" | "unpin", ListKey]; let cols = s.collections || {};
      for (const id of ids) { const cur = LIST_KEYS.filter((x) => (cols[x]?.pins || []).includes(id)); cols = setPins({ ...s, collections: cols }, id, mode === "pin" ? [...new Set([...cur, k])] : cur.filter((x) => x !== k)); }
      await shop.saveSettings({ collections: cols }); toast.success(`${A("Done")}: ${ids.length}`); return setSel(new Set()); }
    stop.current = false; let done = 0, skip = 0, i = 0; setProg([0, ids.length]);
    const work = async () => { while (i < ids.length && !stop.current) { const id = ids[i++]; const p = fresh(id); const x = p && apply1(p, n); if (x) { try { await shop.saveItem("products", x); done++; } catch { skip++; } } else skip++; setProg([done + skip, ids.length]); } };
    await Promise.all([work(), work(), work(), work()]); setProg(null);
    toast.success(`${A("Done")}: ${done}${skip ? ` · ${A("not changed")}: ${skip}` : ""}`, { duration: 5000 }); if (!stop.current) setSel(new Set());
  };
  const flip = (id: string, on: boolean) => { const n = new Set(sel); if (on) n.add(id); else n.delete(id); setSel(n); };
  const copyOf = (p: Product): Product => ({ ...structuredClone(p), id: "", slug: "", barcode: "", code: "", name: { ar: `${p.name.ar} (${A("copy")})`, en: `${p.name.en} (copy)` }, active: false, sold: 0, createdAt: Date.now() });

  return (<>
    <div className="mb-3 flex flex-wrap items-center gap-2"><h1 className="me-auto text-2xl font-extrabold">{A("Products")} <small className="text-muted">{shop.products.length}</small></h1>
      {can("products.bulk") && <><StoreUpdate /><Btn variant="ghost" className="min-h-10" aria-expanded={tools} onClick={() => setTools(!tools)} data-testid="p-tools">{A("Excel and other files")}{tools ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}</Btn></>}
      <Btn className="min-h-10" onClick={() => setEdit("new")} data-testid="add-product"><Plus className="size-4" />{A("Add product")}</Btn></div>
    {can("products.bulk") && <div className={cn("mb-3 flex flex-wrap items-center gap-2 rounded-2xl bg-white p-3 shadow-card", !tools && "hidden")}>
      <ExcelBar def={productsDef()} rows={shop.products} testid="xl-products" /><Btn variant="ghost" onClick={() => setImp(true)} data-testid="import"><Upload className="size-4" />{A("Other supplier file (match columns)")}</Btn>
      <span className="flex flex-wrap items-center gap-1.5 rounded-xl bg-sand/60 px-2 py-1" data-testid="sync-files"><b className="text-xs text-muted">Phenix / Talabat</b><ExcelBar def={phenixDef()} rows={shop.products} only={["template", "import"]} labels={{ template: "Phenix template", import: "Upload Phenix file" }} testid="xl-phenix" />
        <ExcelBar def={talabatDef()} rows={shop.products.filter((p) => p.code || p.barcode)} only={["csv", "export"]} labels={{ csv: "Talabat file (CSV)", export: "Talabat (Excel)" }} testid="xl-talabat" /></span></div>}

    <section className="mb-3 rounded-2xl bg-white p-3.5 shadow-card" data-testid="p-filters">
      <div className="mb-3 flex flex-wrap gap-2.5"><label className="relative min-w-60 flex-1"><Search className="pointer-events-none absolute start-3.5 top-1/2 size-5 -translate-y-1/2 text-muted" /><input type="search" className={cn(inputCls, "h-12 ps-11 text-base")} placeholder={A("Search products…")} title={A("Name, barcode, code, brand, size or search word")} value={f.q} onChange={(e) => set({ q: e.target.value })} data-testid="p-q" /></label>
        <select className={cn(inputCls, "h-12 w-auto min-w-44")} aria-label={A("Category")} value={f.cat} onChange={(e) => set({ cat: e.target.value })} data-testid="p-cat"><option value="">{A("All categories")}</option>{shop.categories.map((x) => <option key={x.id} value={x.id}>{pickT(lang, x.name)}</option>)}</select>
        <select className={cn(inputCls, "h-12 w-auto min-w-36")} aria-label={A("Sort")} value={f.sort} onChange={(e) => set({ sort: e.target.value })} data-testid="p-sort">{SORTS.map(([k, l]) => <option key={k} value={k}>{A(l)}</option>)}</select></div>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={A("Filters")}>{CHECKS.filter(([k], i) => wide || i < 8 || f.on.includes(k)).map(([k, l]) => { const on = f.on.includes(k); return (
        <button key={k} aria-pressed={on} disabled={!counts[k] && !on} onClick={() => set({ on: on ? f.on.filter((x) => x !== k) : [...f.on, k] })} data-testid={k === "ar-draft" ? "ar-draft" : `pf-${k}`} className={cn("min-h-10 rounded-xl border-[1.5px] px-3 text-sm font-bold disabled:opacity-40", on ? "border-brand-600 bg-brand-600 text-white" : ["nophoto", "zero", "dup", "noprice"].includes(k) && counts[k] ? "border-warn/50 bg-[#fff8e6]" : "border-line bg-white")}>{A(l)} <span className="font-semibold opacity-70">{counts[k]}</span></button>); })}
        <button className="min-h-10 px-2 text-sm font-bold text-brand-700 underline" aria-expanded={wide} onClick={() => setWide(!wide)} data-testid="pf-more">{A(wide ? "Fewer filters" : "More filters")}</button></div>
      {wide && <div className="mt-3 flex flex-wrap items-end gap-2.5"><label className="grid gap-1 text-xs font-bold text-muted">{A("Brand")}<select className={cn(inputCls, "h-11 min-w-40 text-ink")} value={f.brand} onChange={(e) => set({ brand: e.target.value })} data-testid="pf-brand-sel"><option value="">{A("All")}</option>{brands.map((b) => <option key={b}>{b}</option>)}</select></label>
        {(["min", "max"] as const).map((k) => <label key={k} className="grid gap-1 text-xs font-bold text-muted">{A(k === "min" ? "Price from" : "Price to")}<input type="number" min={0} dir="ltr" className={cn(inputCls, "h-11 w-28 text-ink")} value={f[k]} onChange={(e) => set({ [k]: e.target.value })} data-testid={`pf-${k}`} /></label>)}</div>}
    </section>

    <div className="mb-2 flex min-h-10 flex-wrap items-center gap-x-4 gap-y-1 px-1 text-sm"><label className="flex items-center gap-2 font-bold"><input type="checkbox" className="size-5 accent-brand-600" checked={shown.length > 0 && shown.every((p) => sel.has(p.id))} onChange={(e) => setSel(e.target.checked ? new Set([...sel, ...shown.map((p) => p.id)]) : new Set())} data-testid="p-all" />{A("Select what is on the page")}</label>
      <span className="font-semibold text-muted" data-testid="p-count">{list.length} {A(list.length === 1 ? "product" : "products")}</span>
      {can("products.bulk") && list.length > shown.length && <button className="font-bold text-brand-700 underline" onClick={() => setSel(new Set(list.map((p) => p.id)))} data-testid="p-all-match">{A("Select all that match")} ({list.length})</button>}
      {filtered && <button className="inline-flex items-center gap-1 font-bold text-brand-700 underline" onClick={() => set(F0)} data-testid="p-clear"><X className="size-4" />{A("Clear filters")}</button>}</div>

    {sel.size > 0 && can("products.bulk") && (<div className="sticky top-16 z-10 mb-3 flex flex-wrap items-center gap-2 rounded-2xl bg-brand-700 p-3 text-white shadow-lg" data-testid="bulkbar">
      <b className="px-1">{sel.size} {A("selected")}</b>
      <select className="h-11 rounded-lg px-2 text-ink" value={act} onChange={(e) => { setAct(e.target.value); setVal(""); setVal2(""); }} aria-label={A("What to change")}>
        {ACTS.map(([g, l]) => <optgroup key={g} label={A(g)}>{l.map(([k, t]) => <option key={k} value={k}>{A(t)}</option>)}</optgroup>)}{feats.length > 0 && <optgroup label={A("Features")}>{feats.map((x) => <option key={x.id} value={"feat:" + x.id}>{A("Set")} {pickT(lang, x.name)}</option>)}</optgroup>}</select>
      {kind === "cat" ? <select className="h-11 rounded-lg px-2 text-ink" value={val} onChange={(e) => setVal(e.target.value)} aria-label={A("Category")}><option value="">—</option>{shop.categories.map((x) => <option key={x.id} value={x.id}>{pickT(lang, x.name)}</option>)}</select>
        : kind === "brand" ? <><input className="h-11 w-40 rounded-lg px-2 text-ink" list="bulk-brands" value={val} onChange={(e) => setVal(e.target.value)} aria-label={A("Brand")} data-testid="bulk-brand" /><datalist id="bulk-brands">{brands.map((b) => <option key={b} value={b} />)}</datalist></>
        : curFeat ? <select className="h-11 rounded-lg px-2 text-ink" value={val} onChange={(e) => setVal(e.target.value)} data-testid="bulk-feat"><option value="">— {A("clear")} —</option>{curFeat.kind === "yesno" ? <option value="yes">{A("Yes")}</option> : curFeat.values.map((x) => <option key={x.id} value={x.id}>{pickT(lang, x.label)}</option>)}</select>
        : kind === "date" ? <input type="date" className="h-11 rounded-lg px-2 text-ink" value={val} onChange={(e) => setVal(e.target.value)} aria-label={A("Last day")} />
        : kind === "text" || kind === "weights" ? <input className="h-11 w-44 rounded-lg px-2 text-ink" dir={kind === "weights" ? "ltr" : undefined} placeholder={kind === "weights" ? "250, 500, 1000" : ""} value={val} onChange={(e) => setVal(e.target.value)} aria-label={A("Value")} />
        : kind !== "none" && <><input className="h-11 w-24 rounded-lg px-2 text-ink" type="number" step="any" dir="ltr" value={val} onChange={(e) => setVal(e.target.value)} aria-label={A("Value")} />{kind === "pct-date" && <label className="flex items-center gap-1.5 text-sm font-bold">{A("until")}<input type="date" className="h-11 rounded-lg px-2 text-ink" value={val2} onChange={(e) => setVal2(e.target.value)} /></label>}</>}
      {prog ? <><b data-testid="bulk-prog">{prog[0]} / {prog[1]}</b><Btn className="min-h-11 bg-white text-bad" onClick={() => { stop.current = true; }}>{A("Stop")}</Btn></> : <><Btn className="min-h-11 bg-white px-6 text-brand-700 hover:bg-cream" onClick={bulk} data-testid="bulk-apply">{A("Apply")}</Btn><button className="px-2 font-bold underline" onClick={() => setSel(new Set())}>{A("Cancel")}</button></>}</div>)}

    <div className="grid gap-2">{shown.map((p) => { const u = photo(p), pct = salePct(p), loose = p.variants.length > 0, n = (u ? 1 : 0) + (p.images?.length || 0), ex = open === p.id; return (
      <article key={p.id} data-testid="prow" className={cn("rounded-2xl border bg-white p-3", sel.has(p.id) ? "border-brand-600 ring-1 ring-brand-600" : "border-line", !p.active && "bg-[#f7f5f0]")}>
        <div className="grid grid-cols-[auto_64px_minmax(0,1fr)] items-center gap-x-3 gap-y-2.5 xl:grid-cols-[auto_64px_minmax(0,1.6fr)_170px_auto_auto_auto_auto]">
          <input type="checkbox" className="size-5 accent-brand-600" aria-label={`${A("Select")} ${pickT(lang, p.name)}`} checked={sel.has(p.id)} onChange={(e) => flip(p.id, e.target.checked)} />
          <button type="button" onClick={() => ok && setPics(p)} aria-label={A("Photos")} title={A("Photos")} data-testid="p-photo" className={cn("relative grid size-16 place-items-center overflow-hidden rounded-xl border bg-white text-2xl hover:border-brand-600", u ? "border-line" : "border-2 border-dashed border-warn")}>{u ? <img src={tiny(u)} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-full object-contain" /> : <Images className="size-6 text-warn" />}{n > 1 && <span className="absolute bottom-0.5 end-0.5 rounded bg-black/70 px-1.5 text-xs font-bold text-white">{n}</span>}</button>
          <div className="min-w-0"><button className="block w-full truncate text-start font-bold hover:text-brand-700 hover:underline" onClick={() => setEdit(p)}>{lang === "ar" ? p.name.ar || p.name.en : p.name.en || p.name.ar}</button><small className="block truncate text-muted" dir={lang === "ar" ? "ltr" : "rtl"}>{lang === "ar" ? p.name.en : p.name.ar}</small>
            <span className="flex flex-wrap items-center gap-1 text-xs text-muted"><bdi>{p.barcode || p.code || A("No barcode")}</bdi>{loose ? <Tag>{p.variants.map((v) => pickT(lang, v.label)).join(" · ")}</Tag> : p.size ? <Tag>{p.size}</Tag> : null}{pct > 0 && <Tag tone="bad">−{pct}%</Tag>}{p.tags?.includes("ar-draft") && <Tag tone="warn">{A("Check the Arabic name")}</Tag>}{p.age18 && <Tag>18+</Tag>}</span></div>
          <div className="contents max-xl:col-span-3 max-xl:flex max-xl:flex-wrap max-xl:items-end max-xl:gap-2.5">
            <select disabled={!ok} className="h-10 max-w-[170px] rounded-lg border-[1.5px] border-line bg-white px-2 text-sm" aria-label={A("Category")} value={p.cat} onChange={(e) => void save({ ...fresh(p.id), cat: e.target.value })}>{shop.categories.map((x) => <option key={x.id} value={x.id}>{pickT(lang, x.name)}</option>)}</select>
            <span className="grid text-xs font-semibold text-muted">{A(loose ? "Price per kg" : "Price")}{pct > 0 ? <button className="h-10 rounded-lg border-[1.5px] border-[#f0c9b8] bg-[#fff4ef] px-2.5 text-start text-sm font-bold text-accent" title={A("On offer: change it on the Offers page")} onClick={() => { location.hash = "offers"; }}>{money(mainPrice(p), lang)} <s className="font-normal text-muted">{oldMainOf(p)}</s></button> : <Cell value={mainPrice(p)} label={A("Price")} className="w-24 font-bold text-ink" testid="p-price" onSave={(v) => { const x = Number(v); if (!(x > 0)) return void toast.error(A("Price must be more than 0")); const y = fresh(p.id); setMainPrice(y, x); y.demoPrice = false; return save(y); }} />}</span>
            <span className="grid text-xs font-semibold text-muted">{A("Stock")}<Cell value={p.stock} label={A("Stock")} testid="p-stock" className={cn("w-20 font-bold text-ink", p.stock <= 0 ? "border-bad/60 bg-[#fdecea]" : p.stock <= s.lowStock && "border-accent/50")} onSave={(v) => save({ ...fresh(p.id), stock: Math.max(0, parseInt(v, 10) || 0) }, "Stock saved")} /></span>
            <span className="grid justify-items-center gap-1.5 text-xs font-semibold text-muted">{A("Shown")}<Switch checked={p.active} label={A("Active")} onChange={(x) => void save({ ...fresh(p.id), active: x }, x ? "Shown in shop" : "Hidden from shop")} /></span>
            <span className="flex items-center gap-1 self-end"><Btn variant="ghost" className="min-h-10" onClick={() => setEdit(p)} data-testid="p-edit"><Pencil className="size-4" />{A("Edit")}</Btn><button className="grid size-10 place-items-center rounded-full hover:bg-sand" aria-expanded={ex} aria-label={A("More")} title={A("More")} onClick={() => setOpen(ex ? "" : p.id)} data-testid="p-more">{ex ? <ChevronUp className="size-5" /> : <ChevronDown className="size-5" />}</button></span></div>
        </div>
        {ex && <div className="mt-3 grid gap-3 border-t border-line pt-3" data-testid="p-quick">
          <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">{([["ar", "الاسم بالعربية"], ["en", "Name in English"]] as const).map(([l, t]) => <label key={l} className="grid gap-1 text-xs font-bold text-muted">{t}<Cell type="text" dir={l === "ar" ? "rtl" : "ltr"} label={t} value={p.name[l]} className="w-full text-ink" onSave={(v) => { const y = fresh(p.id); y.name = { ...y.name, [l]: v.trim() }; if (l === "ar") y.tags = (y.tags || []).filter((x) => x !== "ar-draft"); return save(y); }} /></label>)}
            {([["barcode", "Barcode"], ["brand", "Brand"], ...(loose ? [] : [["size", "Size shown"]])] as [("barcode" | "brand" | "size"), string][]).map(([k, t]) => <label key={k} className="grid gap-1 text-xs font-bold text-muted">{A(t)}<Cell type="text" label={A(t)} value={p[k] || ""} className="w-full text-ink" onSave={(v) => save({ ...fresh(p.id), [k]: v.trim() })} /></label>)}
            {loose && <label className="grid gap-1 text-xs font-bold text-muted">{A("Weights in grams")}<Cell type="text" label={A("Weights in grams")} value={(weightsOf(p) || []).join(", ")} className="w-full text-ink" testid="p-weights" onSave={(v) => { const g = v.split(/[ ,،]+/).map(Number).filter((x) => x > 0); if (!g.length) return void toast.error(A("Pick at least one weight")); const y = fresh(p.id); y.variants = weightVariants(perKgOf(y), g); y.price = y.variants[0].price; return save(y); }} /></label>}</div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-bold"><a className="inline-flex items-center gap-1.5 text-brand-700 underline" href={`${SITE_URL}/${lang === "en" ? "en/" : ""}product?id=${encodeURIComponent(p.id)}`} target="_blank" rel="noopener"><ExternalLink className="size-4" />{A("See it on the website")}</a>
            <button className="inline-flex items-center gap-1.5 text-brand-700 underline" onClick={() => setEdit(copyOf(p))} data-testid="p-copy"><Copy className="size-4" />{A("Make a copy")}</button>{p.tags?.includes("ar-draft") && <button className="text-brand-700 underline" onClick={() => void save({ ...fresh(p.id), tags: p.tags.filter((x) => x !== "ar-draft") })}>{A("Arabic name is correct")}</button>}
            <button className="inline-flex items-center gap-1.5 text-bad underline" onClick={async () => { if (await ask("Delete this product? Old orders keep their copy.")) await shop.removeItem("products", p.id); }}><Trash2 className="size-4" />{A("Delete")}</button><span className="ms-auto font-normal text-muted">{A("Sold")}: {p.sold || 0}</span></div></div>}
      </article>); })}</div>
    {!shown.length && <p className="rounded-2xl bg-white p-8 text-center text-muted">{A("No product matches. Clear the filters to see all products.")}</p>}
    {list.length > shown.length && <div className="mt-4 text-center"><Btn variant="ghost" className="min-h-11 px-8" onClick={() => setMore(more + 100)} data-testid="p-show-more">{A("Show more")} ({list.length - shown.length})</Btn></div>}
    {edit && <ProductModal p={edit} onClose={() => setEdit(null)} />}
    {pics && (() => { const all = [photo(pics), ...(pics.images || [])].filter(Boolean); return <MediaPicker open onClose={() => { const was = shop.products.find((x) => x.id === pics.id); setPics(null); if (was && JSON.stringify([was.image, was.images || []]) !== JSON.stringify([pics.image, pics.images || []])) void save({ ...fresh(pics.id), image: pics.image, images: pics.images?.length ? pics.images : undefined }); }} onPick={() => {}} lang={lang} multi={{ value: all, max: 8, onChange: (l) => setPics({ ...pics, image: l[0] || "", images: l.slice(1) }) }} />; })()}
    {importModal(imp, () => setImp(false))}{confirmUi}
  </>);
}
