"use client";
import { Arr } from "@/components/ui/Arr";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useT } from "../Providers";
import { useShop } from "@/lib/store";
import { useCart } from "@/lib/cart";
import type { Product } from "@/lib/types";
import { cn, discountPct, money, unitPrice, vatOf } from "@/lib/util";
import { AddButton, ProductImage, WaIcon, WishButton, productHref } from "./bits";
import { BUILT } from "@/lib/built";
import { detailRows, featuresOf, oldFor, sizeText } from "@/lib/catalog-model";

export function ProductDetail({ p, full }: { p: Product; full: boolean }) {
  const settingsVat = useShop((x) => x.settings);
  const { lang, t, L } = useT();
  const s = useShop((x) => x.settings), cat = useShop((x) => x.categories.find((c) => c.id === p.cat));
  const addRecent = useCart((x) => x.addRecent), featRows = useShop((x) => x.features);
  const rows = [...(p.brand ? [{ name: t("brandL"), text: p.brand }] : []), ...(sizeText(p, lang) && !p.variants.length ? [{ name: t("sizeL"), text: sizeText(p, lang) }] : []),
    ...detailRows(p, featuresOf(featRows), lang)] as { name: string; text: string; colors?: string[] }[];
  const [vid, setVid] = useState<string | null>(p.variants[0]?.id || null);
  const v = p.variants.find((x) => x.id === vid) || null, pct = discountPct(p);
  useEffect(() => { addRecent(p.id); }, [p.id, addRecent]);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  // Mobile sticky add-to-cart bar: appears once the main button scrolls out of view (full page only).
  const addRef = useRef<HTMLDivElement>(null), [bar, setBar] = useState(false);
  useEffect(() => { const el = addRef.current; if (!full || !el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setBar(!e.isIntersecting && e.boundingClientRect.top < 0)); io.observe(el); return () => io.disconnect(); }, [full]);
  return (
    <><div className={cn("grid gap-6 rounded-2xl bg-white md:grid-cols-2", full ? "p-4 shadow-card sm:p-6" : "p-4 sm:p-5")} data-testid="pdp">
      <div className="relative overflow-hidden rounded-xl" onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 }); }} onMouseLeave={() => setZoom(null)}>
        <div className="transition-transform duration-200" style={zoom && p.image ? { transform: "scale(1.8)", transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}>
          <ProductImage p={p} size="lg" />
        </div>
        {pct > 0 && <span className="absolute start-3 top-3 rounded-full bg-accent px-3 py-1 font-extrabold text-white">-{pct}%</span>}
      </div>
      <div className="flex flex-col gap-2">
        <Link href={`/${lang}/c/${p.cat}/`} className="text-sm text-muted hover:text-brand-600">{cat ? `${cat.emoji} ${L(cat.name)}` : ""}</Link>
        <h1 className={cn("font-extrabold leading-tight", full ? "text-2xl sm:text-3xl" : "text-xl")}>{L(p.name)}</h1>
        {p.variants.length > 0 ? (
          <div role="radiogroup" aria-label={t("chooseAmount")} className="mt-1">
            <span className="mb-1.5 block text-sm font-bold">{t("chooseAmount")}</span>
            <div className="flex flex-wrap gap-2">
              {p.variants.map((x) => (
                <button key={x.id} role="radio" aria-checked={vid === x.id} onClick={() => setVid(x.id)} data-testid="variant"
                  className={cn("rounded-xl border-[1.5px] px-4 py-2 font-bold transition", vid === x.id ? "border-brand-600 bg-brand-50 text-brand-700" : "border-line hover:border-brand-300")}>{L(x.label)}</button>
              ))}
            </div>
          </div>
        ) : sizeText(p, lang) ? <div className="text-muted">{sizeText(p, lang)}</div> : null}
        <div className="mt-2 flex items-baseline gap-2.5">
          <b className="text-3xl text-brand-700" data-testid="price">{money(v ? v.price : p.price, lang)}</b>
          {oldFor(p, v) && <s className="text-muted">{money(oldFor(p, v)!, lang)}</s>}
          {vatOf(settingsVat) > 0 && <small className="text-muted">{t("inclVat")}</small>}
        </div>
        <div className="text-sm text-muted">{unitPrice(p, v, lang)}</div>
        <div className={cn("font-bold", p.stock > 0 ? "text-good" : "text-bad")}>
          {p.stock <= 0 ? t("outOfStock") : p.stock <= s.lowStock ? t("only", { n: p.stock }) : `✓ ${t("inStock")}`}
        </div>
        <div ref={addRef} className="mt-2 flex items-center gap-3"><AddButton p={p} variant={vid} big /><WishButton id={p.id} className="size-13 border border-line" /></div>
        {full ? (
          <a className="mt-1 inline-flex w-fit items-center gap-1.5 font-bold text-[#1f9d55]" target="_blank" rel="noopener" href={`https://wa.me/?text=${encodeURIComponent(`${L(p.name)} ${typeof location !== "undefined" ? location.href : ""}`)}`}>
            <WaIcon className="size-5" />{t("share")}</a>
        ) : (<Link href={productHref(lang, p, BUILT)} className="mt-1 w-fit rounded-full border border-brand-600 px-4 py-1.5 text-sm font-bold text-brand-700">{t("view")} <Arr /></Link>)}
        {L(p.desc) && <>{full && <h2 className="mt-3 text-lg font-bold">{t("description")}</h2>}
          <p className={cn("whitespace-pre-line leading-relaxed", !full && "line-clamp-4 text-muted")}>{L(p.desc)}</p></>}
        {full && rows.length > 0 && <><h2 className="mt-3 text-lg font-bold">{t("details")}</h2>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 rounded-xl bg-cream/60 p-3 text-sm" data-testid="pdp-details">{rows.map((r) => (<div key={r.name} className="contents">
            <dt className="text-muted">{r.name}</dt><dd className="flex flex-wrap items-center gap-1.5 font-bold">{r.colors?.map((c, i) => <i key={i} className="size-4 rounded-full border border-black/15" style={{ background: c }} />)}{r.text}</dd></div>))}</dl></>}
        {p.age18 && <p className="rounded-xl bg-cream p-3">🔞 {t("ageText")}</p>}
      </div>
    </div>
    {full && p.stock > 0 && <div aria-hidden={!bar} data-testid="sticky-add"
          className={cn("fixed inset-x-0 bottom-[calc(62px+env(safe-area-inset-bottom))] z-30 flex items-center gap-3 border-t border-line bg-white/95 px-4 py-2 backdrop-blur transition-transform duration-300 md:hidden", bar ? "translate-y-0" : "pointer-events-none translate-y-[200%]")}>
          <ProductImage p={p} size="xs" className="size-11 shrink-0" />
          <div className="min-w-0 flex-1"><div className="line-clamp-1 text-sm font-bold">{L(p.name)}{v ? ` · ${L(v.label)}` : ""}</div><b className="text-brand-700">{money(v ? v.price : p.price, lang)}</b></div>
          <AddButton p={p} variant={vid} /></div>}</>
  );
}
