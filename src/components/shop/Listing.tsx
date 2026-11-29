"use client";
// Product lists (D-52): category, offers, search and collections (Most popular / Bestsellers / New arrivals).
// Filters: brand (with counts), price, size type, availability, offers, new; sort incl. best value per kg/L.
// Phone: bottom sheet with "Show N products". Filters live in the link (?brand=…&max=…) so Back/Share keep them.
// Endless scroll (40 at a time) with a Load more fallback; the number shown is remembered when coming back.
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Check, ChevronDown, SlidersHorizontal, X } from "lucide-react";
import { useT } from "../Providers";
import { useShop } from "@/lib/store";
import { cn, discountPct, searchProducts } from "@/lib/util";
import { collection, isNew, sizeKind, valueKey, type ListKey } from "@/lib/catalog-helpers";
import { ProductGrid } from "./ProductCard";
import type { Feature, Product } from "@/lib/types";
import { featIds, featuresOf, filterOrder, offersOf, promoItems, promosOf } from "@/lib/catalog-model";
import { OffersHero } from "./OffersHero";

export function Crumbs({ items }: { items: [string, string?][] }) {
  return (<nav aria-label="breadcrumb" className="mt-4 flex flex-wrap gap-1.5 text-sm text-muted">{items.map(([n, h], i) => (
    <span key={i} className="flex gap-1.5">{i > 0 && <i className="not-italic">›</i>}{h ? <Link href={h} className="hover:text-brand-600">{n}</Link> : <span>{n}</span>}</span>))}</nav>);
}

type F = { brand: string[]; min: string; max: string; stock: boolean; sale: boolean; fresh: boolean; size: string[]; sub: string; sort: string; ft: Record<string, string[]> };
const EMPTY: F = { brand: [], min: "", max: "", stock: false, sale: false, fresh: false, size: [], sub: "", sort: "", ft: {} };
const SIZES = ["weight", "volume", "pieces"] as const;
const W = {
  brand: ["Brand", "الماركة"], findBrand: ["Find a brand…", "ابحث عن ماركة…"], more: ["Show more", "عرض المزيد"], less: ["Show less", "عرض أقل"],
  size: ["Sold by", "طريقة البيع"], weight: ["Weight (g / kg)", "بالوزن (غ / كغ)"], volume: ["Volume (ml / L)", "بالحجم (مل / لتر)"], pieces: ["Multipack / pieces", "عبوات / حبات"],
  fresh: ["New arrivals", "وصل حديثاً"], noBrand: ["No brand / local", "بدون ماركة / محلي"], showN: ["Show {n} products", "عرض {n} منتج"], clearAll: ["Clear all", "مسح الكل"], sub: ["Type", "النوع"], all: ["All", "الكل"],
  value: ["Best value (per kg / L)", "الأوفر (لكل كغ / لتر)"], discount: ["Biggest discount", "أكبر خصم"], best: ["Bestsellers", "الأكثر مبيعاً"], featured: ["Recommended", "الموصى به"],
  under: ["Under {n}", "أقل من {n}"], over: ["{n}+", "+{n}"], range: ["{a}–{b}", "{a}–{b}"], aed: ["AED", "د.إ"], end: ["That's everything 🎉", "هذا كل شيء 🎉"],
} as const;

function readQuery(): F {
  if (typeof location === "undefined") return EMPTY;
  const q = new URLSearchParams(location.search);
  return { brand: q.getAll("brand"), min: q.get("min") || "", max: q.get("max") || "", stock: q.get("stock") === "1", sale: q.get("sale") === "1", fresh: q.get("new") === "1",
    size: q.getAll("size"), sub: q.get("sub") || "", sort: q.get("sort") || "",
    ft: [...new Set([...q.keys()].filter((k) => k.startsWith("f_")))].reduce((a, k) => ({ ...a, [k.slice(2)]: q.getAll(k) }), {} as Record<string, string[]>) };
}
function writeQuery(f: F) {
  const q = new URLSearchParams(location.search);
  for (const k of ["brand", "min", "max", "stock", "sale", "new", "size", "sub", "sort", ...[...q.keys()].filter((x) => x.startsWith("f_"))]) q.delete(k);
  f.brand.forEach((b) => q.append("brand", b)); if (f.min) q.set("min", f.min); if (f.max) q.set("max", f.max);
  if (f.stock) q.set("stock", "1"); if (f.sale) q.set("sale", "1"); if (f.fresh) q.set("new", "1"); f.size.forEach((s) => q.append("size", s));
  if (f.sub) q.set("sub", f.sub); if (f.sort) q.set("sort", f.sort);
  for (const [id, vs] of Object.entries(f.ft)) vs.forEach((v) => q.append("f_" + id, v));
  const s = q.toString(); history.replaceState(history.state, "", location.pathname + (s ? "?" + s : ""));
}

export function Listing({ kind, catId, q, listKey }: { kind: "cat" | "sale" | "search" | "list"; catId?: string; q?: string; listKey?: ListKey }) {
  const { lang, t, L } = useT(); const w = (k: keyof typeof W, v: Record<string, string | number> = {}) => Object.entries(v).reduce((a, [x, y]) => a.replace(`{${x}}`, String(y)), W[k][lang === "ar" ? 1 : 0] as string);
  const products = useShop((s) => s.products), cats = useShop((s) => s.categories), settings = useShop((s) => s.settings), featRows = useShop((s) => s.features);
  const feats = useMemo(() => featuresOf(featRows), [featRows]);
  const order = useMemo(() => filterOrder(settings, feats), [settings, feats]);
  const ffeats = useMemo(() => order.filter((k) => k.startsWith("f:")).map((k) => feats.find((x) => "f:" + x.id === k)).filter(Boolean) as Feature[], [order, feats]);
  const cat = cats.find((c) => c.id === catId), subs = cats.filter((c) => c.parent === catId).sort((a, b) => a.sort - b.sort);
  const [f, setF] = useState<F>(EMPTY), [ready, setReady] = useState(false), [sheet, setSheet] = useState(false);
  const [sec, setSec] = useState(""); // On sale page: promotion section (Admin → Offers → Sections), from ?s=<id>
  // eslint-disable-next-line react-hooks/set-state-in-effect -- filters come from the link once on load
  useEffect(() => { setF(readQuery()); setSec(new URLSearchParams(location.search).get("s") || ""); setReady(true); }, []);
  useEffect(() => { if (ready) writeQuery(f); }, [f, ready]);
  const set = (p: Partial<F>) => setF((o) => ({ ...o, ...p }));
  const defSort = kind === "search" ? "match" : kind === "list" ? "list" : "pop";
  const sort = f.sort || defSort;

  const promos = useMemo(() => (kind === "sale" ? promosOf(settings).filter((p) => p.active).map((p) => [p, promoItems(p, products)] as const).filter(([, l]) => l.length > 0) : []), [kind, settings, products]);
  const pickSec = (id: string) => { setSec(id); const u = new URL(location.href); if (id) u.searchParams.set("s", id); else u.searchParams.delete("s"); history.replaceState(null, "", u); };
  const base: Product[] = useMemo(() => {
    if (kind === "search") return searchProducts(q || "", products, cats);
    if (kind === "list" && listKey) return collection(products, settings, listKey);
    const act = products.filter((p) => p.active);
    if (kind === "sale") { const pr = sec && promosOf(settings).find((p) => p.id === sec); return pr ? promoItems(pr, products) : act.filter((p) => discountPct(p) > 0); }
    return act.filter((p) => p.cat === catId || cats.find((c) => c.id === p.cat)?.parent === catId);
  }, [kind, q, products, cats, catId, listKey, settings, sec]);

  // each filter group counts with all OTHER filters applied (faceted counts)
  const pass = (p: Product, skip?: keyof F | `f:${string}`) =>
    ffeats.every((ft) => skip === "f:" + ft.id || !(f.ft[ft.id] || []).length || featIds(p, ft).some((i) => f.ft[ft.id].includes(i))) &&
    (skip === "brand" || !f.brand.length || f.brand.includes(p.brand || "—")) &&
    (skip === "min" || p.price >= (+f.min || 0)) && (skip === "max" || p.price <= (+f.max || Infinity)) &&
    (!f.stock || p.stock > 0) && (!f.sale || discountPct(p) > 0) && (!f.fresh || isNew(p)) &&
    (skip === "size" || !f.size.length || f.size.includes(sizeKind(p))) && (skip === "sub" || !f.sub || p.cat === f.sub);
  const list = useMemo(() => {
    const a = base.filter((p) => pass(p));
    const by: Record<string, (x: Product, y: Product) => number> = {
      asc: (x, y) => x.price - y.price, desc: (x, y) => y.price - x.price, new: (x, y) => y.createdAt - x.createdAt, best: (x, y) => y.sold - x.sold,
      value: (x, y) => valueKey(x) - valueKey(y), discount: (x, y) => discountPct(y) - discountPct(x),
      pop: (x, y) => Number(y.stock > 0) - Number(x.stock > 0) || Number(y.featured) - Number(x.featured) || y.popular - x.popular,
    };
    return by[sort] ? [...a].sort(by[sort]) : a; // "match" (search) and "list" (collection) keep their own order
  // eslint-disable-next-line react-hooks/exhaustive-deps -- pass reads f
  }, [base, f, sort]);
  const brands = useMemo(() => { const m = new Map<string, number>(); for (const p of base) if (pass(p, "brand")) { const b = p.brand || "—"; m.set(b, (m.get(b) || 0) + 1); }
    return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base, f]);
  const sizes = useMemo(() => SIZES.map((k) => [k, base.filter((p) => pass(p, "size") && sizeKind(p) === k).length] as const).filter(([, n]) => n > 0), // eslint-disable-next-line react-hooks/exhaustive-deps
    [base, f]);
  const facets = useMemo(() => ffeats.map((ft) => [ft, ft.values.map((v) => [v, base.filter((p) => pass(p, `f:${ft.id}`) && featIds(p, ft).includes(v.id)).length] as const).filter(([, n]) => n > 0)] as const)
    .filter(([, vs]) => vs.length > 0), // eslint-disable-next-line react-hooks/exhaustive-deps
    [base, f, ffeats]);
  const setFt = (id: string, vs: string[]) => set({ ft: { ...f.ft, [id]: vs } });
  const maxPrice = useMemo(() => Math.ceil(Math.max(0, ...base.map((p) => p.price))), [base]);
  const ranges: [number, number][] = maxPrice > 60 ? [[0, 5], [5, 15], [15, 30], [30, Infinity]] : [[0, 5], [5, 15], [15, Infinity]];

  const chips: [string, () => void][] = [
    ...f.brand.map((b) => [b === "—" ? w("noBrand") : b, () => set({ brand: f.brand.filter((x) => x !== b) })] as [string, () => void]),
    ...(f.min || f.max ? [[`${w("aed")} ${f.min || 0}–${f.max || "∞"}`, () => set({ min: "", max: "" })] as [string, () => void]] : []),
    ...(f.stock ? [[t("inStockOnly"), () => set({ stock: false })] as [string, () => void]] : []),
    ...(f.sale ? [[t("onSaleOnly"), () => set({ sale: false })] as [string, () => void]] : []),
    ...(f.fresh ? [[w("fresh"), () => set({ fresh: false })] as [string, () => void]] : []),
    ...f.size.map((s) => [w(s as "weight"), () => set({ size: f.size.filter((x) => x !== s) })] as [string, () => void]),
    ...(f.sub ? [[L(cats.find((c) => c.id === f.sub)?.name), () => set({ sub: "" })] as [string, () => void]] : []),
    ...ffeats.flatMap((ft) => (f.ft[ft.id] || []).map((v) => [L(ft.values.find((x) => x.id === v)?.label) || v, () => setFt(ft.id, f.ft[ft.id].filter((x) => x !== v))] as [string, () => void])),
  ];
  const clearAll = () => setF({ ...EMPTY, sort: f.sort });

  const listName = listKey === "best" ? t("bestsellers") : listKey === "new" ? t("newArrivals") : t("popular");
  const title = kind === "cat" ? `${cat?.emoji || ""} ${L(cat?.name)}` : kind === "sale" ? `🏷️ ${t("onSale")}` : kind === "list" ? `${listKey === "best" ? "🏆" : listKey === "new" ? "✨" : "🔥"} ${listName}` : `"${q || ""}"`;
  const sortOpts: [string, string][] = [...(kind === "search" ? [["match", t("search")] as [string, string]] : []), ...(kind === "list" ? [["list", listName] as [string, string]] : []),
    ["pop", w("featured")], ["best", w("best")], ["new", t("sortNew")], ["asc", t("sortPriceAsc")], ["desc", t("sortPriceDesc")], ["value", w("value")], ["discount", w("discount")]];

  const secs: Record<string, React.ReactNode> = {
    sub: subs.length > 0 && <Sec title={w("sub")}><div className="flex flex-wrap gap-1.5">{[["", w("all")], ...subs.map((c) => [c.id, `${c.emoji} ${L(c.name)}`])].map(([id, n]) =>
      <button key={id} onClick={() => set({ sub: id })} className={cn("rounded-full border px-3 py-1 text-sm font-bold", f.sub === id ? "border-brand-600 bg-brand-600 text-white" : "border-line bg-white")}>{n}</button>)}</div></Sec>,
    price: <Sec title={t("priceF")}>
      <div className="mb-2 flex flex-wrap gap-1.5">{ranges.map(([a, b]) => { const on = (+f.min || 0) === a && (f.max ? +f.max : Infinity) === b;
        return <button key={a} onClick={() => set(on ? { min: "", max: "" } : { min: a ? String(a) : "", max: b === Infinity ? "" : String(b) })} data-testid={`range-${a}`}
          className={cn("rounded-full border px-3 py-1 text-sm font-bold", on ? "border-brand-600 bg-brand-600 text-white" : "border-line bg-white")}>{b === Infinity ? w("over", { n: a }) : a === 0 ? w("under", { n: b }) : w("range", { a, b })}</button>; })}</div>
      <div className="flex items-center gap-2"><input type="number" inputMode="decimal" min={0} value={f.min} onChange={(e) => set({ min: e.target.value })} placeholder="0" aria-label="min" className="w-full rounded-lg border border-line px-2 py-1.5" /><span>–</span>
        <input type="number" inputMode="decimal" min={0} value={f.max} onChange={(e) => set({ max: e.target.value })} placeholder={String(maxPrice || "∞")} aria-label="max" className="w-full rounded-lg border border-line px-2 py-1.5" /></div></Sec>,
    stock: <Sec title={t("filters")} hideTitle><Toggle on={f.stock} onChange={(v) => set({ stock: v })} label={t("inStockOnly")} /></Sec>,
    sale: <Sec title={t("filters")} hideTitle><Toggle on={f.sale} onChange={(v) => set({ sale: v })} label={t("onSaleOnly")} testid="f-sale" /></Sec>,
    new: <Sec title={t("filters")} hideTitle><Toggle on={f.fresh} onChange={(v) => set({ fresh: v })} label={w("fresh")} testid="f-new" /></Sec>,
    brand: brands.length > 1 && <Brands brands={brands} picked={f.brand} onChange={(b) => set({ brand: b })} w={w} />,
    size: sizes.length > 1 && <Sec title={w("size")}>{sizes.map(([k, n]) => <Toggle key={k} on={f.size.includes(k)} onChange={(v) => set({ size: v ? [...f.size, k] : f.size.filter((x) => x !== k) })} label={w(k)} count={n} testid={`f-size-${k}`} />)}</Sec>,
  };
  for (const [ft, vs] of facets) { const picked = f.ft[ft.id] || [];
    secs["f:" + ft.id] = <Sec title={L(ft.name)}><div className={ft.kind === "color" ? "flex flex-wrap gap-2" : "grid gap-0.5"} data-testid={`facet-${ft.id}`}>{vs.map(([v, n]) => { const on = picked.includes(v.id); const tog = () => setFt(ft.id, on ? picked.filter((x) => x !== v.id) : [...picked, v.id]);
      return ft.kind === "color"
        ? <button key={v.id} onClick={tog} aria-pressed={on} title={`${L(v.label)} (${n})`} aria-label={`${L(v.label)} (${n})`} className={cn("size-8 rounded-full border-2 shadow-sm", on ? "border-brand-600 ring-2 ring-brand-600/30" : "border-white")} style={{ background: v.color || "#ccc" }} data-testid={`fv-${v.id}`} />
        : <Toggle key={v.id} on={on} onChange={tog} label={L(v.label)} count={n} testid={`fv-${v.id}`} />; })}</div></Sec>; }
  const panel = (<div className="grid gap-1 divide-y divide-line" data-testid="filters">{order.map((k) => secs[k] ? <div key={k}>{secs[k]}</div> : null)}</div>);

  return (
    <div className="mx-auto max-w-[1280px] px-4">
      <Crumbs items={[[t("home"), `/${lang}/`], [kind === "cat" ? L(cat?.name) : kind === "sale" ? offersOf(settings).title[lang] : kind === "list" ? listName : t("search")]]} />
      {kind === "sale" ? <div className="my-3"><OffersHero o={offersOf(settings)} lang={lang} />
        {promos.length > 0 && <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1" role="tablist" data-testid="promo-chips">
          {[["", "🏷️", w("all"), "#2b8a3e"] as const, ...promos.map(([p]) => [p.id, p.emoji, L(p.name), p.color] as const)].map(([id, e, n, c]) => (
            <button key={id || "all"} role="tab" aria-selected={sec === id} onClick={() => pickSec(id)} data-testid={`promo-chip-${id || "all"}`}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border-2 px-4 py-2 text-sm font-extrabold transition"
              style={sec === id ? { background: c, borderColor: c, color: "#fff" } : { borderColor: c + "66", color: c, background: "#fff" }}><span aria-hidden>{e}</span>{n}</button>))}</div>}
        <span className="mt-2 block text-muted" data-testid="count">{t("results", { n: list.length })}</span></div>
        : <div className="flex flex-wrap items-baseline gap-3"><h1 className="my-3 text-2xl font-extrabold sm:text-3xl">{title}</h1><span className="text-muted" data-testid="count">{t("results", { n: list.length })}</span></div>}
      {kind === "list" && <div className="no-scrollbar -mx-4 mb-3 flex gap-2 overflow-x-auto px-4">{(["popular", "best", "new"] as ListKey[]).map((k) => (
        <Link key={k} href={`/${lang}/list/?k=${k}`} className={cn("whitespace-nowrap rounded-full border px-4 py-1.5 font-bold", k === listKey ? "border-brand-600 bg-brand-600 text-white" : "border-line bg-white")}>
          {k === "best" ? t("bestsellers") : k === "new" ? t("newArrivals") : t("popular")}</Link>))}</div>}
      {/* phone: sticky Filters + Sort bar */}
      <div className="sticky top-[calc(var(--hdr-h,64px))] z-20 -mx-4 mb-3 flex items-center gap-2 border-b border-line bg-cream/95 px-4 py-2 backdrop-blur md:hidden">
        <button onClick={() => setSheet(true)} className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-4 py-2 font-bold" data-testid="open-filters">
          <SlidersHorizontal className="size-4" />{t("filters")}{chips.length > 0 && <span className="grid size-5 place-items-center rounded-full bg-brand-600 text-xs text-white">{chips.length}</span>}</button>
        <SortSelect value={sort} onChange={(v) => set({ sort: v })} opts={sortOpts} className="ms-auto" testid="sort-m" />
      </div>
      {chips.length > 0 && <div className="no-scrollbar -mx-4 mb-3 flex gap-1.5 overflow-x-auto px-4" data-testid="chips">{chips.map(([n, off], i) => (
        <button key={i} onClick={off} className="inline-flex shrink-0 items-center gap-1 rounded-full bg-brand-50 px-3 py-1 text-sm font-bold text-brand-700">{n}<X className="size-3.5" /></button>))}
        <button onClick={clearAll} className="shrink-0 px-2 text-sm font-bold text-accent underline" data-testid="clear-all">{w("clearAll")}</button></div>}
      <div className="grid items-start gap-5 md:grid-cols-[250px_1fr]">
        <aside className="max-h-[calc(100dvh-9rem)] overflow-y-auto rounded-2xl bg-white p-4 shadow-card max-md:hidden md:sticky md:top-32">{panel}</aside>
        <div>
          <div className="mb-3 flex justify-end max-md:hidden"><SortSelect value={sort} onChange={(v) => set({ sort: v })} opts={sortOpts} /></div>
          {ready && <PagedGrid key={`${catId}|${listKey}|${q}|${JSON.stringify(f)}`} list={list} />}
        </div>
      </div>
      <Dialog.Root open={sheet} onOpenChange={setSheet}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/40 data-[state=open]:animate-in data-[state=open]:fade-in" />
          <Dialog.Content dir={lang === "ar" ? "rtl" : "ltr"} className="fixed inset-x-0 bottom-0 z-[61] flex max-h-[85dvh] flex-col rounded-t-3xl bg-white shadow-2xl data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom" data-testid="filter-sheet">
            <div className="mx-auto mt-2 h-1.5 w-12 rounded-full bg-line" />
            <div className="flex items-center justify-between px-4 py-2"><Dialog.Title className="text-lg font-extrabold">{t("filters")}</Dialog.Title>
              <Dialog.Close className="grid size-9 place-items-center rounded-full hover:bg-cream" aria-label="close"><X className="size-5" /></Dialog.Close></div>
            <Dialog.Description className="sr-only">{t("filters")}</Dialog.Description>
            <div className="flex-1 overflow-y-auto px-4 pb-3">{panel}</div>
            <div className="flex gap-2 border-t border-line p-3 pb-[max(12px,env(safe-area-inset-bottom))]">
              <button onClick={clearAll} className="rounded-full border border-line px-4 py-3 font-bold">{w("clearAll")}</button>
              <Dialog.Close className="flex-1 rounded-full bg-brand-600 py-3 font-extrabold text-white" data-testid="show-results">{w("showN", { n: list.length })}</Dialog.Close></div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}

function Sec({ title, children, hideTitle }: { title: string; children: React.ReactNode; hideTitle?: boolean }) {
  return <div className="grid gap-2 py-3 first:pt-0">{!hideTitle && <h4 className="text-sm font-extrabold">{title}</h4>}{children}</div>;
}
function Toggle({ on, onChange, label, count, testid }: { on: boolean; onChange: (v: boolean) => void; label: string; count?: number; testid?: string }) {
  return (<label className="flex cursor-pointer items-center gap-2.5 py-0.5"><input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} className="size-[18px] accent-brand-600" data-testid={testid} />
    <span className="flex-1">{label}</span>{count != null && <small className="text-muted">{count}</small>}</label>);
}
function Brands({ brands, picked, onChange, w }: { brands: (readonly [string, number])[]; picked: string[]; onChange: (b: string[]) => void; w: (k: "brand" | "findBrand" | "more" | "less" | "noBrand") => string }) {
  const [q, setQ] = useState(""), [all, setAll] = useState(false);
  const list = brands.filter(([b]) => !q || b.toLowerCase().includes(q.toLowerCase()));
  const shown = all || q ? list : list.slice(0, 8);
  return (<Sec title={w("brand")}>
    {brands.length > 8 && <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={w("findBrand")} className="rounded-lg border border-line px-2.5 py-1.5 text-sm" />}
    <div className="grid gap-0.5" data-testid="brands">{shown.map(([b, n]) => { const on = picked.includes(b);
      return (<button key={b} onClick={() => onChange(on ? picked.filter((x) => x !== b) : [...picked, b])} className="flex items-center gap-2.5 rounded-lg px-1 py-1 text-start hover:bg-cream" data-testid="brand-opt">
        <span className={cn("grid size-[18px] shrink-0 place-items-center rounded border", on ? "border-brand-600 bg-brand-600 text-white" : "border-line")}>{on && <Check className="size-3.5" />}</span>
        <span className="flex-1 truncate">{b === "—" ? w("noBrand") : b}</span><small className="text-muted">{n}</small></button>); })}</div>
    {!q && list.length > 8 && <button onClick={() => setAll(!all)} className="flex w-fit items-center gap-1 text-sm font-bold text-brand-700">{all ? w("less") : w("more")}<ChevronDown className={cn("size-4 transition", all && "rotate-180")} /></button>}
  </Sec>);
}
function SortSelect({ value, onChange, opts, className, testid = "sort" }: { value: string; onChange: (v: string) => void; opts: [string, string][]; className?: string; testid?: string }) {
  const { t } = useT();
  return (<label className={cn("flex items-center gap-2 text-sm", className)}><span className="max-sm:sr-only">{t("sortBy")}</span>
    <select value={value} onChange={(e) => onChange(e.target.value)} className="rounded-full border border-line bg-white px-3 py-2 font-bold" data-testid={testid}>
      {opts.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>);
}

const PAGE = 40;
/** Endless list: next 40 load when you reach the end (Load more stays as a fallback). Remembers how far you were. */
function PagedGrid({ list }: { list: Product[] }) {
  const { t } = useT();
  const key = typeof location !== "undefined" ? "ms_more:" + location.pathname + location.search : "";
  const [n, setN] = useState(() => { try { return Math.max(PAGE, +(sessionStorage.getItem(key) || 0)); } catch { return PAGE; } });
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { try { sessionStorage.setItem(key, String(n)); } catch { /* private mode */ } }, [n, key]);
  useEffect(() => { const el = end.current; if (!el || n >= list.length || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) setN((x) => Math.min(list.length, x + PAGE)); }, { rootMargin: "600px 0px" });
    io.observe(el); return () => io.disconnect(); }, [n, list.length]);
  const shown = list.slice(0, n);
  return (<>
    <ProductGrid list={shown} />
    <div ref={end} aria-hidden className="h-px" />
    {list.length > PAGE && <div className="mt-6 grid justify-items-center gap-2" data-testid="load-more-box">
      <small className="text-muted">{t("showingOf", { a: shown.length, n: list.length })}</small>
      <div className="h-1.5 w-48 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${(shown.length / list.length) * 100}%` }} /></div>
      {n < list.length ? <button type="button" onClick={() => setN(n + PAGE)} className="mt-1 rounded-full border-2 border-brand-600 px-6 py-2.5 font-extrabold text-brand-700 hover:bg-brand-50" data-testid="load-more">{t("loadMore")}</button>
        : <small className="font-bold text-muted" data-testid="list-end">✓</small>}
    </div>}
  </>);
}
