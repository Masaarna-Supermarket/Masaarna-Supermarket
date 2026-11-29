"use client";
import { promoItems, promosOf } from "@/lib/catalog-model";
import { Arr } from "@/components/ui/Arr";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";
import Autoplay from "embla-carousel-autoplay";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { motion } from "motion/react";
import { useT } from "../Providers";
import { useShop } from "@/lib/store";
import { useCart } from "@/lib/cart";
import { cn, discountPct } from "@/lib/util";
import { ProductGrid, ProductRail } from "./ProductCard";
import type { Banner, Product } from "@/lib/types";
import { useStudio } from "@/lib/studio";
import { resolveGradient, resolveLayout, withTheme } from "@/lib/theme";
import { EditBlock } from "../studio/EditBlock";
import { embedOf } from "@/lib/media";
import { collection } from "@/lib/catalog-helpers";
import { ProductImage } from "./bits";

// Render a block once it is near the screen, or once the visitor has scrolled past it (fast jumps skip intersections).
function useInView<T extends HTMLElement>() {
  const ref = useRef<T>(null); const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (seen) return;
    const check = () => { const el = ref.current; if (el && el.getBoundingClientRect().top < innerHeight + 400) setSeen(true); };
    let raf = 0; const onScroll = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(check); };
    check(); addEventListener("scroll", onScroll, { passive: true });
    return () => { removeEventListener("scroll", onScroll); cancelAnimationFrame(raf); };
  }, [seen]);
  return [ref, seen] as const;
}

function Hero() {
  const { lang, L, t } = useT();
  const saved = useShop((s) => s.banners), draft = useStudio((s) => s.draftBanners);
  const banners = (draft || saved).filter((b) => b.active).sort((a, b) => a.sort - b.sort);
  const s = useShop((x) => x.settings), cats = useShop((x) => x.categories).filter((c) => !c.parent).sort((a, b) => a.sort - b.sort);
  const [ref, api] = useEmblaCarousel({ loop: true, direction: lang === "ar" ? "rtl" : "ltr" }, [Autoplay({ delay: 5000, stopOnInteraction: false, stopOnMouseEnter: true })]);
  const [sel, setSel] = useState(0);
  useEffect(() => { if (!api) return; const f = () => setSel(api.selectedScrollSnap()); api.on("select", f); f(); }, [api]);
  const Chev = lang === "ar" ? ChevronLeft : ChevronRight;
  return (
    <section className="my-4 grid gap-4 lg:grid-cols-[250px_1fr_250px]">
      <aside className="max-h-[340px] overflow-auto rounded-2xl bg-white p-1.5 shadow-card max-lg:hidden" data-testid="vcats">
        {cats.map((c) => (<Link key={c.id} href={`/${lang}/c/${c.id}/`} className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 text-[15px] font-semibold hover:bg-cream hover:text-brand-600">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg" style={{ background: c.color }}>{c.emoji}</span><span className="flex-1">{L(c.name)}</span><Chev className="size-4 text-muted" /></Link>))}
      </aside>
      <div className="relative overflow-hidden rounded-2xl" ref={ref} data-testid="hero">
        <div className="flex">{banners.map((b, i) => <Slide key={b.id} b={b} on={sel === i} />)}</div>
        <div className="absolute bottom-4 start-7 flex gap-1.5 sm:start-10">{banners.map((_, i) => (
          <button key={i} aria-label={String(i + 1)} onClick={() => api?.scrollTo(i)} className={cn("h-2.5 rounded-full bg-white/50 transition-all", sel === i ? "w-7 bg-white" : "w-2.5")} />))}</div>
      </div>
      <aside className="grid grid-cols-2 gap-4 lg:grid-cols-1">
        <Link href={`/${lang}/sale/`} className="flex flex-col justify-between rounded-2xl bg-sand p-5 text-brand-700 transition hover:-translate-y-0.5" data-testid="side-sale"><b className="text-xl">🏷️ {t("onSale")}</b><span>{t("seeAll")} <Arr /></span></Link>
        <a href={s.talabatUrl} target="_blank" rel="noopener" className="flex flex-col justify-between rounded-2xl bg-accent p-5 text-white transition hover:-translate-y-0.5"><b className="text-xl">{t("orderTalabat")}</b><span className="text-sm">tinyurl.com/masaarna ↗</span></a>
      </aside>
    </section>
  );
}

// One banner slide. Presets: emoji (default), text on gradient, products + text, image + text. Several call-to-action buttons.
function Slide({ b, on }: { b: Banner; on: boolean }) {
  const { lang, L } = useT();
  const draftTheme = useStudio((x) => x.draftTheme), savedTheme = useShop((x) => x.settings.theme);
  const theme = withTheme(draftTheme || savedTheme);
  const products = useShop((x) => x.products);
  const st = b.style || { preset: "emoji" as const };
  const href = (l: string) => `/${lang}/${l}${l && !l.endsWith("/") && !l.includes("?") ? "/" : ""}`;
  const ctas = st.ctas?.length ? st.ctas : [{ label: b.cta, link: b.link, kind: "solid" as const }];
  const dark = st.textColor === "dark", center = st.align === "center";
  const media = (st.preset === "image" && !!st.image) || (st.preset === "video" && !!st.video);
  const bg = media ? "#111" : resolveGradient(theme, st.gradient, b.color);
  const textOn = !media || st.textOn !== false;
  const ov = textOn ? (st.overlay ?? 45) / 100 : 0, pos = st.focus === "start" ? "left" : st.focus === "end" ? "right" : "center";
  const picks = st.preset === "products" ? (st.products || []).map((id) => products.find((p) => p.id === id)).filter(Boolean).slice(0, 3) as Product[] : [];
  return (
    <div className={cn("relative flex min-h-[230px] shrink-0 basis-full items-center gap-4 p-7 sm:min-h-[340px] sm:p-10", center ? "justify-center text-center" : "justify-between", dark ? "text-ink" : "text-white")} style={{ background: bg }} data-testid="slide">
      {media && <SlideMedia st={st} on={on} pos={pos} />}
      {media && ov > 0 && <span aria-hidden className="absolute inset-0" style={{ background: `linear-gradient(${lang === "ar" ? 270 : 90}deg, rgb(0 0 0 / ${ov}), rgb(0 0 0 / ${ov * .25}))` }} />}
      <Link href={href(ctas[0].link)} className="absolute inset-0" aria-label={L(b.title)} tabIndex={-1} />
      {textOn && <motion.div initial={false} animate={on ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 }} transition={{ duration: .5 }} className={cn("relative max-w-xl", center && "mx-auto")}>
        <h2 className="text-3xl font-extrabold sm:text-5xl">{L(b.title)}</h2>
        <p className={cn("mb-5 mt-2 sm:text-lg", dark ? "text-ink/80" : "text-white/90", center ? "mx-auto max-w-md" : "max-w-md")}>{L(b.text)}</p>
        <div className={cn("flex flex-wrap gap-2", center && "justify-center")} data-testid="ctas">{ctas.map((c, i) => (
          <Link key={i} href={href(c.link)} className={cn("relative inline-flex rounded-full px-6 py-3 font-extrabold transition hover:-translate-y-0.5",
            c.kind === "outline" ? (dark ? "border-2 border-ink/70" : "border-2 border-white/90") : dark ? "bg-brand-700 text-white" : "bg-white text-brand-700")}>{L(c.label)}</Link>))}</div>
      </motion.div>}
      {!center && st.preset === "emoji" && <motion.span initial={false} animate={on ? { scale: 1, rotate: 0 } : { scale: .7, rotate: -10 }} className="relative text-7xl sm:text-9xl">{b.emoji}</motion.span>}
      {!center && picks.length > 0 && <div className="relative grid grid-cols-3 gap-2 max-sm:hidden">{picks.map((p) => (
        <Link key={p.id} href={`/${lang}/item/?id=${p.id}`} className="w-28 rounded-2xl bg-white/90 p-1.5 shadow-lift transition hover:-translate-y-1"><ProductImage p={p} /></Link>))}</div>}
    </div>
  );
}

/** Picture or video background. Whole picture (blurred fill behind) or fill (crop). Videos: MP4, YouTube, Vimeo; play only on the visible slide.
 *  Reduced-motion / data-saver users see the picture only. */
function SlideMedia({ st, on, pos }: { st: NonNullable<Banner["style"]>; on: boolean; pos: string }) {
  const ref = useRef<HTMLVideoElement>(null), box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [still] = useState(() => typeof window !== "undefined" && (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData));
  useEffect(() => { const v = ref.current; if (!v) return; if (on) void v.play().catch(() => {}); else v.pause(); }, [on]);
  useEffect(() => { const el = box.current; if (!el) return; const r = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height })); r.observe(el); return () => r.disconnect(); }, []);
  const cover = st.fit === "cover";
  const emb = st.preset === "video" ? embedOf(st.video) : null;
  const poster = st.image || emb?.thumb || "";
  const fit = { objectPosition: `${pos} ${st.focusY === "top" ? "top" : st.focusY === "bottom" ? "bottom" : "center"}` };
  const objCls = cn("absolute inset-0 size-full", cover ? "object-cover" : "object-contain");
  const backdrop = !cover && poster ? <img src={poster} alt="" aria-hidden className="absolute inset-0 size-full scale-110 object-cover opacity-70 blur-2xl" /> : null;
  let main: React.ReactNode = null;
  if (st.preset === "video" && st.video && !still) {
    if (emb) {
      const ar = emb.vertical ? 9 / 16 : 16 / 9, { w, h } = size, wide = w / Math.max(h, 1) > ar;
      const [fw, fh] = cover ? (wide ? [w, w / ar] : [h * ar, h]) : (wide ? [h * ar, h] : [w, w / ar]);
      main = on && w ? <iframe src={emb.src} title="video" allow="autoplay; encrypted-media; picture-in-picture" tabIndex={-1} aria-hidden loading="lazy"
        className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 border-0" style={{ width: fw, height: fh }} data-testid="slide-embed" />
        : poster ? <img src={poster} alt="" className={objCls} style={fit} /> : null;
    } else main = <video ref={ref} src={st.video} poster={poster || undefined} muted loop playsInline preload={on ? "auto" : "metadata"} aria-hidden className={objCls} style={fit} data-testid="slide-video" />;
  } else if (poster) main = (<picture>{st.imageMobile && <source media="(max-width: 640px)" srcSet={st.imageMobile} />}
    <img src={poster} alt="" loading={on ? "eager" : "lazy"} decoding="async" className={objCls} style={fit} data-testid="slide-img" /></picture>);
  return <div ref={box} className="absolute inset-0 overflow-hidden">{backdrop}{main}</div>;
}

function Countdown() {
  const [s, setS] = useState<string>("--:--:--");
  useEffect(() => { const f = () => { const e = new Date(); e.setHours(24, 0, 0, 0); const x = Math.max(0, ((e.getTime() - Date.now()) / 1000) | 0); setS([x / 3600, (x / 60) % 60, x % 60].map((n) => String(n | 0).padStart(2, "0")).join(":")); }; f(); const id = setInterval(f, 1000); return () => clearInterval(id); }, []);
  return <b className="font-mono" data-testid="countdown">{s}</b>;
}
function Block({ title, href, linkText, children, className, tint }: { title: React.ReactNode; href?: string; linkText?: string; children: React.ReactNode; className?: string; tint?: string }) {
  return (<section className={cn("my-7", className)}>
    <div className="mb-3 flex items-center justify-between gap-3 rounded-xl px-3 py-2" style={tint ? { background: tint } : undefined}>
      <h2 className="flex items-center gap-2 text-xl font-extrabold">{title}</h2>{href && <Link href={href} className="font-bold text-accent">{linkText} <Arr /></Link>}</div>
    {children}</section>);
}
function LazyCategory({ id }: { id: string }) {
  const { lang, t, L } = useT(); const [ref, seen] = useInView<HTMLDivElement>();
  const c = useShop((s) => s.categories.find((x) => x.id === id)), products = useShop((s) => s.products);
  const list = useMemo(() => products.filter((p) => p.active && p.cat === id).sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0) || b.popular - a.popular).slice(0, 14), [products, id]);
  if (!c || !list.length) return null;
  return (<div ref={ref} data-testid="cat-block"><Block title={<><span>{c.emoji}</span>{L(c.name)}</>} href={`/${lang}/c/${id}/`} linkText={t("allIn", { c: L(c.name) })} tint={c.color}>
    {seen ? <ProductRail list={list} /> : <div className="skeleton h-80 rounded-2xl" />}</Block></div>);
}

export function Home() {
  const { lang, t, L } = useT();
  const products = useShop((s) => s.products), cats = useShop((s) => s.categories), orders = useShop((s) => s.orders);
  const myOrders = useCart((s) => s.myOrders), recentIds = useCart((s) => s.recent);
  const [tab, setTab] = useState<"popular" | "best" | "new">("popular");
  const active = useMemo(() => products.filter((p) => p.active), [products]);
  const tops = cats.filter((c) => !c.parent).sort((a, b) => a.sort - b.sort);
  const deals = useMemo(() => active.filter((p) => discountPct(p) > 0 && p.stock > 0).sort((a, b) => discountPct(b) - discountPct(a)).slice(0, 14), [active]);
  const settings = useShop((s) => s.settings);
  // D-52: pinned items first (admin → Collections), then automatic fill; out-of-stock never shown here
  const tabList = useMemo(() => collection(products.filter((p) => p.stock > 0), settings, tab, 10), [products, settings, tab]);
  const byId = (id: string) => active.find((p) => p.id === id);
  const again = [...new Set(myOrders.flatMap((id) => orders.find((o) => o.id === id)?.lines.map((l) => l.id) || []))].map(byId).filter(Boolean) as Product[];
  const recent = recentIds.map(byId).filter(Boolean) as Product[];
  const savedLayout = useShop((s) => s.settings.homeLayout), draftLayout = useStudio((s) => s.draftLayout);
  const layout = resolveLayout(draftLayout || savedLayout);
  const blocks: Record<string, React.ReactNode> = {
    hero: <Hero />,
    tiles: (<section className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1" data-testid="tiles">
        {tops.map((c) => (<Link key={c.id} href={`/${lang}/c/${c.id}/`} className="grid min-w-[118px] flex-1 justify-items-center gap-1 rounded-2xl px-2 py-3.5 text-center transition hover:-translate-y-1" style={{ background: c.color }}>
          <span className="text-4xl">{c.emoji}</span><b className="text-sm leading-tight">{L(c.name)}</b>
          <small className="text-xs text-muted">{active.filter((p) => p.cat === c.id).length} {t("products")}</small></Link>))}
      </section>),
    deals: deals.length > 0 && (<section className="my-7 rounded-2xl border-[1.5px] border-[#f3d3c3] bg-gradient-to-br from-[#fff6ee] to-white p-3.5" data-testid="deals">
        <div className="mb-3 flex flex-wrap items-center gap-3"><h2 className="text-xl font-extrabold">🔥 {t("deals")}</h2>
          <span className="rounded-full bg-accent px-3 py-1 text-sm text-white">{t("endsIn")} <Countdown /></span>
          <Link href={`/${lang}/sale/`} className="ms-auto font-bold text-accent">{t("seeAll")} <Arr /></Link></div>
        <ProductRail list={deals} /></section>),
    promos: <PromoStrips />,
    tabs: (<section className="my-7">
        <div role="tablist" className="no-scrollbar mb-3.5 flex gap-1.5 overflow-x-auto">{([["popular", t("popular")], ["best", t("bestsellers")], ["new", t("newArrivals")]] as const).map(([k, n]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} data-testid={`tab-${k}`}
            className={cn("whitespace-nowrap rounded-full px-5 py-2.5 font-extrabold transition", tab === k ? "bg-brand-600 text-white" : "text-muted hover:bg-white")}>{n}</button>))}</div>
        <ProductGrid list={tabList} />
        <div className="mt-4 text-center"><Link href={`/${lang}/list/?k=${tab}`} className="inline-flex items-center gap-1 rounded-full border-2 border-brand-600 px-5 py-2 font-extrabold text-brand-700 hover:bg-brand-50" data-testid="tab-all">{t("seeAll")} <Arr /></Link></div>
      </section>),
    again: again.length > 0 && <Block title={`🔁 ${t("buyAgain")}`} href={`/${lang}/account/`} linkText={t("myOrders")}><ProductRail list={again} /></Block>,
    cats: <>{tops.map((c) => <LazyCategory key={c.id} id={c.id} />)}</>,
    recent: recent.length > 0 && <Block title={`👀 ${t("recent")}`}><ProductRail list={recent} /></Block>,
  };
  return (
    <div className="mx-auto max-w-[1280px] px-4" data-testid="home">
      {layout.map((b, i) => <EditBlock key={b.id} id={b.id} index={i} count={layout.length} hidden={b.hidden}>{blocks[b.id]}</EditBlock>)}
    </div>
  );
}

/** offer sections marked "show on home page" (Admin → Offers → Sections), each as a sliding row */
function PromoStrips() {
  const { lang, t, L } = useT(); const products = useShop((s) => s.products), settings = useShop((s) => s.settings);
  const rows = useMemo(() => promosOf(settings).filter((p) => p.active && p.home).map((p) => [p, promoItems(p, products).filter((x) => x.stock > 0).slice(0, 14)] as const).filter(([, l]) => l.length > 0), [products, settings]);
  if (!rows.length) return null;
  return (<>{rows.map(([p, l]) => (<section key={p.id} className="my-7 rounded-2xl p-3.5" style={{ background: `linear-gradient(135deg, ${p.color}1f, #fff 70%)`, border: `1.5px solid ${p.color}55` }} data-testid={`promo-${p.id}`}>
    <div className="mb-3 flex items-center gap-3"><h2 className="text-xl font-extrabold"><span aria-hidden>{p.emoji}</span> {L(p.name)}</h2>
      <Link href={`/${lang}/sale/?s=${p.id}`} className="ms-auto font-bold" style={{ color: p.color }}>{t("seeAll")} <Arr /></Link></div>
    <ProductRail list={[...l]} /></section>))}</>);
}
