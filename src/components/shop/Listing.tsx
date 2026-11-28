"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { useT } from "../Providers";
import { useShop } from "@/lib/store";
import { cn, discountPct, searchProducts } from "@/lib/util";
import { ProductGrid } from "./ProductCard";
import type { Product } from "@/lib/types";

export function Crumbs({ items }: { items: [string, string?][] }) {
  return (<nav aria-label="breadcrumb" className="mt-4 flex flex-wrap gap-1.5 text-sm text-muted">{items.map(([n, h], i) => (
    <span key={i} className="flex gap-1.5">{i > 0 && <i className="not-italic">›</i>}{h ? <Link href={h} className="hover:text-brand-600">{n}</Link> : <span>{n}</span>}</span>))}</nav>);
}

export function Listing({ kind, catId, q }: { kind: "cat" | "sale" | "search"; catId?: string; q?: string }) {
  const { lang, t, L } = useT();
  const products = useShop((s) => s.products), cats = useShop((s) => s.categories);
  const cat = cats.find((c) => c.id === catId);
  const base: Product[] = useMemo(() => {
    if (kind === "search") return searchProducts(q || "", products, cats);
    const act = products.filter((p) => p.active);
    if (kind === "sale") return act.filter((p) => discountPct(p) > 0);
    return act.filter((p) => p.cat === catId || cats.find((c) => c.id === p.cat)?.parent === catId);
  }, [kind, q, products, cats, catId]);
  const [min, setMin] = useState(""), [max, setMax] = useState(""), [stock, setStock] = useState(false), [sale, setSale] = useState(false);
  const [sort, setSort] = useState("pop"), [show, setShow] = useState(false);
  const list = useMemo(() => {
    const l = base.filter((p) => p.price >= (+min || 0) && p.price <= (+max || Infinity) && (!stock || p.stock > 0) && (!sale || discountPct(p) > 0));
    const a = [...l];
    if (sort === "asc") a.sort((x, y) => x.price - y.price); else if (sort === "desc") a.sort((x, y) => y.price - x.price);
    else if (sort === "new") a.sort((x, y) => y.createdAt - x.createdAt);
    else if (kind !== "search") a.sort((x, y) => Number(y.stock > 0) - Number(x.stock > 0) || y.popular - x.popular);
    return a;
  }, [base, min, max, stock, sale, sort, kind]);
  const title = kind === "cat" ? `${cat?.emoji || ""} ${L(cat?.name)}` : kind === "sale" ? `🏷️ ${t("onSale")}` : `"${q || ""}"`;
  const tops = cats.filter((c) => !c.parent).sort((a, b) => a.sort - b.sort);
  return (
    <div className="mx-auto max-w-[1280px] px-4">
      <Crumbs items={[[t("home"), `/${lang}/`], [kind === "cat" ? L(cat?.name) : kind === "sale" ? t("onSale") : t("search")]]} />
      <div className="flex flex-wrap items-baseline gap-3"><h1 className="my-3 text-2xl font-extrabold sm:text-3xl">{title}</h1><span className="text-muted" data-testid="count">{t("results", { n: list.length })}</span></div>
      {kind === "cat" && (<div className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 max-md:hidden">{tops.map((c) => (
        <Link key={c.id} href={`/${lang}/c/${c.id}/`} className={cn("whitespace-nowrap rounded-full border px-4 py-1.5 font-bold", c.id === catId ? "border-brand-600 bg-brand-600 text-white" : "border-line bg-white")}>{c.emoji} {L(c.name)}</Link>))}</div>)}
      <div className="grid items-start gap-5 md:grid-cols-[230px_1fr]">
        <aside className="rounded-2xl bg-white p-4 shadow-card md:sticky md:top-32">
          <button className="flex w-full items-center justify-between font-extrabold md:pointer-events-none" onClick={() => setShow(!show)}>{t("filters")}<SlidersHorizontal className="size-4" /></button>
          <div className={cn("mt-3 grid gap-3", !show && "max-md:hidden")} data-testid="filters">
            <div><h4 className="mb-1.5 text-sm font-bold">{t("priceF")}</h4><div className="flex items-center gap-2">
              <input type="number" min={0} value={min} onChange={(e) => setMin(e.target.value)} placeholder="0" aria-label="min" className="w-full rounded-lg border border-line px-2 py-1.5" /><span>–</span>
              <input type="number" min={0} value={max} onChange={(e) => setMax(e.target.value)} placeholder="∞" aria-label="max" className="w-full rounded-lg border border-line px-2 py-1.5" /></div></div>
            <label className="flex items-center gap-2"><input type="checkbox" checked={stock} onChange={(e) => setStock(e.target.checked)} className="size-[18px] accent-brand-600" />{t("inStockOnly")}</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={sale} onChange={(e) => setSale(e.target.checked)} className="size-[18px] accent-brand-600" data-testid="f-sale" />{t("onSaleOnly")}</label>
            <button className="w-fit text-sm underline" onClick={() => { setMin(""); setMax(""); setStock(false); setSale(false); }}>{t("clear")}</button>
          </div>
        </aside>
        <div>
          <div className="mb-3 flex justify-end"><label className="flex items-center gap-2 text-sm">{t("sortBy")}
            <select value={sort} onChange={(e) => setSort(e.target.value)} className="rounded-full border border-line bg-white px-3 py-1.5" data-testid="sort">
              <option value="pop">{t("sortPopular")}</option><option value="asc">{t("sortPriceAsc")}</option><option value="desc">{t("sortPriceDesc")}</option><option value="new">{t("sortNew")}</option></select></label></div>
          <PagedGrid key={`${catId}|${sort}|${min}|${max}|${stock}|${sale}|${list.length}`} list={list} />
        </div>
      </div>
    </div>
  );
}

const PAGE = 40;
/** Shows 40 products, then a "Load more" button with a progress line (lighter pages on phones). */
function PagedGrid({ list }: { list: Product[] }) {
  const { t } = useT(); const [n, setN] = useState(PAGE);
  const shown = list.slice(0, n);
  return (<>
    <ProductGrid list={shown} />
    {list.length > PAGE && <div className="mt-6 grid justify-items-center gap-2" data-testid="load-more-box">
      <small className="text-muted">{t("showingOf", { a: shown.length, n: list.length })}</small>
      <div className="h-1.5 w-48 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${(shown.length / list.length) * 100}%` }} /></div>
      {n < list.length && <button type="button" onClick={() => setN(n + PAGE)} className="mt-1 rounded-full border-2 border-brand-600 px-6 py-2.5 font-extrabold text-brand-700 hover:bg-brand-50" data-testid="load-more">{t("loadMore")}</button>}
    </div>}
  </>);
}
