"use client";
import { isNew } from "@/lib/catalog-helpers";
import { oldFor, sizeText } from "@/lib/catalog-model";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { ChevronLeft, ChevronRight, Eye } from "lucide-react";
import { motion } from "motion/react";
import { useT } from "../Providers";
import { useUI } from "@/lib/ui";
import { BUILT } from "@/lib/built";
import type { Product } from "@/lib/types";
import { cn, discountPct, money, unitPrice } from "@/lib/util";
import { AddButton, ProductImage, WishButton, productHref } from "./bits";

export function ProductCard({ p, priority = false }: { p: Product; priority?: boolean }) {
  const { lang, t, L } = useT();
  const quick = useUI((s) => s.set);
  const v = p.variants[0] || null, pct = discountPct(p), href = productHref(lang, p, BUILT);
  return (
    <motion.article whileHover={{ y: -3 }} transition={{ type: "spring", stiffness: 400, damping: 30 }} style={{ contentVisibility: "auto", containIntrinsicSize: "auto 330px" }}
      className="group relative flex h-full flex-col rounded-2xl bg-white p-2.5 shadow-card transition-shadow hover:shadow-lift sm:p-3" data-testid="card" data-pid={p.id}>
      <div className="absolute start-4 top-4 z-10 flex gap-1">
        {pct > 0 && <span data-sticker className="rounded-full bg-accent px-2 py-0.5 text-xs font-extrabold text-white">-{pct}%</span>}
        {isNew(p) && !pct && <span data-sticker className="rounded-full bg-brand-600 px-2 py-0.5 text-xs font-extrabold text-white">{t("newBadge")}</span>}
        {p.age18 && <span data-sticker className="rounded-full bg-ink px-2 py-0.5 text-xs font-extrabold text-white">18+</span>}
      </div>
      <div className="absolute end-4 top-4 z-10 grid gap-1.5">
        <WishButton id={p.id} />
        <button onClick={() => quick({ quickId: p.id })} aria-label={t("quickView")} title={t("quickView")} data-testid="quick"
          className="grid size-9 place-items-center rounded-full bg-white/95 text-muted shadow-sm transition hover:text-brand-600 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
          <Eye className="size-[18px]" />
        </button>
      </div>
      <Link href={href} className="block overflow-hidden rounded-xl" prefetch={false}>
        <div className="transition-transform duration-300 group-hover:scale-[1.04]"><ProductImage p={p} /></div>
      </Link>
      <div className="flex-1 px-0.5 pb-2 pt-2.5">
        <Link href={href} prefetch={false} className="line-clamp-2 min-h-[2.9em] font-bold leading-snug hover:text-brand-600" data-testid="name">{L(p.name)}</Link>
        <div className="mt-0.5 text-xs text-muted">{v ? `${L(v.label)} · ${t("chooseAmount")}` : sizeText(p, lang)}</div>
        <div className="mt-1 flex items-baseline gap-2">
          <b className="text-lg text-brand-700">{money(v ? v.price : p.price, lang)}</b>
          {oldFor(p) && <s className="text-xs text-muted">{money(oldFor(p)!, lang)}</s>}
        </div>
        <div className="min-h-[1.2em] text-[11px] text-muted" data-unit-price>{unitPrice(p, v, lang)}</div>
        {p.stock > 0 && p.stock <= 3 && <div className="text-xs font-bold text-warn" data-testid="low-left">{t("only", { n: p.stock })}</div>}
      </div>
      <div className="flex items-center gap-1.5"><AddButton p={p} variant={v?.id || null} /></div>
    </motion.article>
  );
}

export function ProductGrid({ list }: { list: Product[] }) {
  const { t } = useT();
  if (!list.length) return <Empty emoji="🔎" title={t("noResults")} text={t("tryOther")} />;
  return <div className="pgrid grid gap-2.5 sm:gap-3.5" data-testid="grid">{list.map((p) => <ProductCard key={p.id} p={p} />)}</div>;
}

// Swipeable product row (Embla) with arrows on desktop.
export function ProductRail({ list }: { list: Product[] }) {
  const { lang } = useT();
  const [ref, api] = useEmblaCarousel({ direction: lang === "ar" ? "rtl" : "ltr", align: "start", dragFree: true, containScroll: "trimSnaps" });
  const [can, setCan] = useState({ prev: false, next: false });
  const upd = useCallback(() => api && setCan({ prev: api.canScrollPrev(), next: api.canScrollNext() }), [api]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- syncing with the browser (URL / carousel)
  useEffect(() => { if (!api) return; upd(); api.on("select", upd).on("reInit", upd); }, [api, upd]);
  const Prev = lang === "ar" ? ChevronRight : ChevronLeft, Next = lang === "ar" ? ChevronLeft : ChevronRight;
  return (
    <div className="group/rail relative" data-testid="rail">
      <div className="overflow-hidden px-0.5 py-1" ref={ref}>
        <div className="flex gap-3">{list.map((p) => <div key={p.id} className="min-w-0 shrink-0 basis-[46%] sm:basis-[31%] md:basis-[23.5%] lg:basis-[19%] xl:basis-[16%]"><ProductCard p={p} /></div>)}</div>
      </div>
      {[["prev", Prev, can.prev, -1, "-start-4"], ["next", Next, can.next, 1, "-end-4"]].map(([k, Ic, ok, , pos]) => {
        const I = Ic as typeof Prev;
        return (<button key={k as string} aria-label={k as string} onClick={() => (k === "prev" ? api?.scrollPrev() : api?.scrollNext())} disabled={!ok}
          className={cn("absolute top-[38%] z-10 hidden size-11 place-items-center rounded-full bg-white text-brand-700 shadow-lift transition md:grid", pos as string, ok ? "opacity-0 group-hover/rail:opacity-100" : "pointer-events-none opacity-0")}>
          <I className="size-5" /></button>);
      })}
    </div>
  );
}

export function Empty({ emoji, title, text, children }: { emoji: string; title: string; text?: string; children?: React.ReactNode }) {
  return (<div className="grid justify-items-center gap-2 px-4 py-14 text-center"><span className="text-5xl">{emoji}</span><h3 className="text-lg font-bold">{title}</h3>{text && <p className="text-muted">{text}</p>}{children}</div>);
}
