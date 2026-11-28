"use client";
import { Arr } from "@/components/ui/Arr";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import * as Popover from "@radix-ui/react-popover";
import { Globe, Heart, Menu, Phone, Search, ShoppingBasket, User, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { motion } from "motion/react";
import { useT } from "../Providers";
import { useShop } from "@/lib/store";
import { cartItems, totals, useCart } from "@/lib/cart";
import { useUI } from "@/lib/ui";
import { cn, money, searchProducts, vatOf } from "@/lib/util";
import { Logo, ProductImage, productHref, socials } from "./bits";
import { BUILT } from "@/lib/built";
import { useStudio } from "@/lib/studio";
import { withTheme } from "@/lib/theme";
import { RollingNumber } from "@/components/ui/moments";
const LIVE_BUILD = !!process.env.NEXT_PUBLIC_SUPABASE_URL;

/** Direction-aware scroll: "hidden" after scrolling down past the top area, shown again on any scroll up (UniTheme2-style smart header). */
function useSmartScroll(enabled: boolean) {
  const [st, setSt] = useState({ shrink: false, hidden: false });
  useEffect(() => {
    // Anti-flicker: hiding the category row makes the page shorter; near the bottom the browser then jumps the scroll
    // position, which looked like a scroll-up and brought the row back (loop seen on short pages). So:
    //  • need 40 px of travel in one direction before changing, • ignore 450 ms after each change,
    //  • never hide when the page is short or we're near the bottom.
    let last = scrollY, acc = 0, lock = 0, raf = 0, hidden = false;
    const f = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => {
      const y = scrollY, d = y - last; last = y;
      const room = document.documentElement.scrollHeight - innerHeight;
      let next = hidden;
      if (!enabled || room <= 500 || y <= 220) next = false;            // short page or near the top: always shown
      else if (y >= room - 160) next = hidden;                          // near the bottom: freeze (layout shifts happen here)
      else if (performance.now() > lock) { acc = Math.sign(d) === Math.sign(acc) ? acc + d : d; if (acc > 40) next = true; else if (acc < -40) next = false; }
      if (next !== hidden) { hidden = next; acc = 0; lock = performance.now() + 450; }
      setSt((o) => { const n = { shrink: y > 120, hidden }; return o.shrink === n.shrink && o.hidden === n.hidden ? o : n; });
    }); };
    addEventListener("scroll", f, { passive: true }); return () => { removeEventListener("scroll", f); cancelAnimationFrame(raf); };
  }, [enabled]);
  return st;
}

/** Horizontal strip with arrow buttons that appear only when there is more to scroll. */
function Strip({ children, className, testid }: { children: React.ReactNode; className?: string; testid?: string }) {
  const ref = useRef<HTMLDivElement>(null); const [edge, setEdge] = useState({ a: false, b: false });
  const { lang } = useT();
  const check = () => { const el = ref.current; if (!el) return; const x = Math.abs(el.scrollLeft), max = el.scrollWidth - el.clientWidth - 2; setEdge({ a: x > 2, b: x < max }); };
  const path = usePathname();
  useEffect(() => { check(); const el = ref.current; if (!el) return; const r = new ResizeObserver(check); r.observe(el); return () => r.disconnect(); }, []);
  useEffect(() => { const el = ref.current, a = el?.querySelector<HTMLElement>("[aria-current=page]"); if (!el || !a) return;
    el.scrollTo({ left: a.offsetLeft - (el.clientWidth - a.clientWidth) / 2, behavior: "smooth" }); }, [path]);
  const go = (dir: 1 | -1) => ref.current?.scrollBy({ left: dir * (lang === "ar" ? -1 : 1) * ref.current.clientWidth * .7, behavior: "smooth" });
  const btn = "absolute top-1/2 z-10 grid size-8 -translate-y-1/2 place-items-center rounded-full bg-white text-brand-700 shadow-md max-md:hidden";
  return (<div className={cn("relative min-w-0", className)}>
    {edge.a && <button type="button" aria-label="previous" onClick={() => go(-1)} className={cn(btn, "start-0")}>{lang === "ar" ? <ChevronRight className="size-4" /> : <ChevronLeft className="size-4" />}</button>}
    <div ref={ref} onScroll={check} className="no-scrollbar flex gap-1 overflow-x-auto scroll-smooth" data-testid={testid}>{children}</div>
    {edge.b && <button type="button" aria-label="next" onClick={() => go(1)} className={cn(btn, "end-0")}>{lang === "ar" ? <ChevronLeft className="size-4" /> : <ChevronRight className="size-4" />}</button>}
  </div>);
}

export function LangSwitch({ className, short = false }: { className?: string; short?: boolean }) {
  const { lang, t } = useT(); const path = usePathname() || `/${lang}/`;
  const other = lang === "ar" ? "en" : "ar";
  const href = path.replace(/^\/(ar|en)(?=\/|$)/, `/${other}`) + (typeof location !== "undefined" ? location.search : "");
  return (<Link href={href} hrefLang={other} data-testid="lang" onClick={() => { try { localStorage.setItem("ms_lang", other); } catch {} }}
    className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-extrabold", className)}>
    <Globe className="size-4" />{short ? t("langShort") : t("lang")}</Link>);
}

function SearchBox() {
  const { lang, t, L } = useT(); const router = useRouter();
  const products = useShop((s) => s.products), cats = useShop((s) => s.categories);
  const [q, setQ] = useState(""), [open, setOpen] = useState(false), [dq, setDq] = useState("");
  useEffect(() => { const id = setTimeout(() => setDq(q), 120); return () => clearTimeout(id); }, [q]);
  const hits = useMemo(() => searchProducts(dq, products, cats).slice(0, 6), [dq, products, cats]);
  const go = () => { if (q.trim()) { setOpen(false); router.push(`/${lang}/search/?q=${encodeURIComponent(q.trim())}`); } };
  return (
    <form role="search" onSubmit={(e) => { e.preventDefault(); go(); }} className="relative order-last flex basis-full rounded-full border-[1.5px] border-line bg-cream focus-within:border-brand-500 md:order-none md:basis-auto md:flex-1">
      <input id="q" type="search" value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 180)}
        placeholder={t("search")} aria-label={t("search")} className="min-w-0 flex-1 bg-transparent px-5 py-2.5 outline-none" autoComplete="off" />
      <button aria-label={t("search")} className="m-1 grid w-11 place-items-center rounded-full bg-brand-600 text-white"><Search className="size-5" /></button>
      {open && dq.trim() && (
        <div className="absolute inset-x-0 top-[calc(100%+6px)] z-50 rounded-2xl border border-line bg-white p-1.5 shadow-lift" data-testid="suggest">
          {hits.length ? <>{hits.map((p) => (
            <Link key={p.id} href={productHref(lang, p, BUILT)} className="flex items-center gap-3 rounded-xl p-1.5 hover:bg-cream">
              <ProductImage p={p} size="xs" className="size-10" /><span className="line-clamp-1 flex-1">{L(p.name)}</span><b className="text-sm">{money(p.price, lang)}</b></Link>))}
            <button type="submit" className="w-full p-2 text-center font-bold text-accent">{t("seeAll")} <Arr /></button></>
            : <p className="p-3 text-muted">{t("noResults")}</p>}
        </div>)}
    </form>
  );
}

export function Header() {
  const { lang, t, L } = useT(); const ui = useUI((s) => s.set);
  const s = useShop((x) => x.settings), live = useShop((x) => x.live), cats = useShop((x) => x.categories), products = useShop((x) => x.products);
  const coupons = useShop((x) => x.coupons);
  const lines = useCart((x) => x.lines), wish = useCart((x) => x.wish.length), coupon = useCart((x) => x.coupon);
  const items = useMemo(() => cartItems(lines, products), [lines, products]);
  const count = items.reduce((a, x) => a + x.qty, 0), sub = totals(items, null, coupon, coupons, vatOf(s)).subtotal;
  const tops = cats.filter((c) => !c.parent).sort((a, b) => a.sort - b.sort);
  const [mega, setMega] = useState(false);
  const hoverT = useRef<ReturnType<typeof setTimeout> | null>(null);
  const path = usePathname();
  const draftTheme = useStudio((x) => x.draftTheme), mode = withTheme(draftTheme || s.theme).headerScroll || "smart";
  const { shrink, hidden: hid } = useSmartScroll(mode === "smart");
  const hidden = hid && !mega;
  // expose the visible header height so sticky bars below it (filters on phones) sit right under it
  const hdr = useRef<HTMLElement>(null);
  useEffect(() => { const put = () => { const b = hdr.current?.getBoundingClientRect().bottom ?? 0; document.documentElement.style.setProperty("--hdr-h", `${Math.max(0, Math.round(b))}px`); };
    put(); const tm = setTimeout(put, 320); addEventListener("resize", put); return () => { clearTimeout(tm); removeEventListener("resize", put); }; }, [hidden, shrink]);
  const onCat = (id: string) => !!path?.includes(`/c/${id}/`);
  const countIn = (id: string) => products.filter((p) => p.active && (p.cat === id || cats.find((c) => c.id === p.cat)?.parent === id)).length;
  const badge = (n: number) => n > 0 && <motion.i initial={{ scale: .4 }} animate={{ scale: 1 }} className="absolute -top-1 -end-1 min-w-[19px] rounded-full bg-accent px-1 text-center text-[11px] font-bold not-italic leading-[19px] text-white"><RollingNumber value={n} /></motion.i>;
  return (<>
    <div className="bg-brand-700 text-sm text-brand-50">
      <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-3 px-4 py-1.5">
        <span className="max-md:hidden">{live || LIVE_BUILD ? L(s.address) : `🧪 ${t("demoNote")}`}</span>
        <span className="flex items-center gap-4 max-md:w-full max-md:justify-between">
          <a href={`tel:${s.phone.replace(/\s/g, "")}`} className="flex items-center gap-1.5"><Phone className="size-4" /><bdi>{s.phone}</bdi></a>
          <Link href={`/${lang}/track/`} className="max-sm:hidden">{t("track")}</Link>
          <Link href={`/${lang}/stores/`} className="max-sm:hidden">{t("stores")}</Link>
          <span className="flex gap-1.5 max-lg:hidden">{socials(s).map((x) => (
            <a key={x.key} href={x.url} target="_blank" rel="noopener" aria-label={t(x.key)} title={t(x.key)} className="grid size-7 place-items-center rounded-full bg-white/15 hover:bg-white hover:text-brand-700"><x.Icon className="size-4" /></a>))}</span>
          <LangSwitch className="border-white/35 bg-white/10 py-0.5 text-white max-md:hidden" />
        </span>
      </div>
    </div>
    <header ref={hdr} data-scroll={mode} data-hidden={hidden ? "1" : undefined} data-testid="site-header"
      className={cn("top-0 z-30 border-b border-line bg-white/95 backdrop-blur transition-[transform,box-shadow] duration-300", mode === "static" ? "relative" : "sticky", shrink && mode !== "static" && "shadow-md", hidden && "max-md:-translate-y-full")}>
      <div data-hdr className={cn("mx-auto flex max-w-[1280px] flex-wrap items-center gap-3 px-4 transition-all md:flex-nowrap", shrink ? "py-1.5" : "py-2.5")}>
        <button onClick={() => ui({ menuOpen: true })} className="grid size-11 place-items-center rounded-full text-brand-700 hover:bg-sand md:hidden" aria-label={t("menu")} data-testid="menu-btn"><Menu /></button>
        <Logo size={shrink ? 42 : 52} />
        <SearchBox />
        <nav className="ms-auto flex items-center gap-1 md:ms-0">
          <LangSwitch short className="border-line text-brand-700 md:hidden" />
          <Link href={`/${lang}/favourites/`} className="relative grid size-11 place-items-center rounded-full text-brand-700 hover:bg-sand" aria-label={t("favourites")}><Heart className="size-[22px]" />{badge(wish)}</Link>
          <Link href={`/${lang}/account/`} className="relative grid size-11 place-items-center rounded-full text-brand-700 hover:bg-sand max-sm:hidden" aria-label={t("account")}><User className="size-[22px]" /></Link>
          <button onClick={() => ui({ cartOpen: true })} data-testid="cart-btn" data-cart-target className="relative flex min-h-11 items-center gap-2 rounded-full bg-accent px-4 font-extrabold text-white hover:bg-accent-600 max-md:hidden" aria-label={t("cart")}>
            <ShoppingBasket className="size-5" />{sub > 0 && <span>{money(sub, lang)}</span>}{badge(count)}</button>
        </nav>
      </div>
      <nav className={cn("grid border-t border-line transition-[grid-template-rows,opacity] duration-300 max-md:hidden", hidden ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr]")} data-testid="cat-row" aria-hidden={hidden || undefined}>
        <div className="overflow-hidden">
        <div className="mx-auto flex max-w-[1280px] items-center gap-1 px-4">
          <Popover.Root open={mega} onOpenChange={setMega}>
            <div onMouseEnter={() => { if (hoverT.current) clearTimeout(hoverT.current); setMega(true); }} onMouseLeave={() => { hoverT.current = setTimeout(() => setMega(false), 180); }}>
              <Popover.Trigger className="my-1.5 flex items-center gap-2 whitespace-nowrap rounded-xl bg-brand-600 px-4 py-2.5 font-extrabold text-white" data-testid="mega-btn">
                <Menu className="size-5" />{t("allCategories")}<ChevronDown className={cn("size-4 transition", mega && "rotate-180")} /></Popover.Trigger>
              <Popover.Portal><Popover.Content align="start" sideOffset={4} onMouseEnter={() => hoverT.current && clearTimeout(hoverT.current)} onMouseLeave={() => setMega(false)}
                onClick={(e) => { if ((e.target as HTMLElement).closest("a")) setMega(false); }}
                className="z-50 grid max-h-[75vh] w-[min(940px,94vw)] grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-4 overflow-auto rounded-2xl bg-white p-5 shadow-lift" data-testid="mega">
                {tops.map((c) => (<div key={c.id} className="grid content-start gap-1">
                  <Link href={`/${lang}/c/${c.id}/`} className="mb-1 flex items-center gap-2 font-extrabold text-brand-700"><span className="grid size-8 place-items-center rounded-lg" style={{ background: c.color }}>{c.emoji}</span>{L(c.name)}<small className="ms-auto font-normal text-muted">{countIn(c.id)}</small></Link>
                  {products.filter((p) => p.active && p.cat === c.id).sort((a, b) => b.popular - a.popular).slice(0, 4).map((p) => (
                    <Link key={p.id} href={productHref(lang, p, BUILT)} className="line-clamp-1 text-sm text-muted hover:text-brand-600">{L(p.name)}</Link>))}
                  <Link href={`/${lang}/c/${c.id}/`} className="text-sm font-bold text-accent">{t("seeAll")} <Arr /></Link>
                </div>))}
              </Popover.Content></Popover.Portal>
            </div>
          </Popover.Root>
          <Strip className="flex-1">{tops.map((c) => (
            <Link key={c.id} href={`/${lang}/c/${c.id}/`} aria-current={onCat(c.id) ? "page" : undefined}
              className={cn("relative whitespace-nowrap rounded-lg px-3 py-3 font-bold text-brand-700 hover:bg-cream after:absolute after:inset-x-3 after:bottom-1 after:h-[3px] after:rounded-full after:bg-accent after:transition after:scale-x-0", onCat(c.id) && "after:scale-x-100")}>{L(c.name)}</Link>))}</Strip>
          <Link href={`/${lang}/sale/`} className="whitespace-nowrap px-3 py-3 font-extrabold text-accent">🏷️ {t("onSale")}</Link>
        </div>
        </div>
      </nav>
      <div className="border-t border-line md:hidden">
        <Strip className="px-3 py-2" testid="cat-chips">{tops.map((c) => (
          <Link key={c.id} href={`/${lang}/c/${c.id}/`} aria-current={onCat(c.id) ? "page" : undefined}
            className={cn("flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-sm font-bold", onCat(c.id) ? "border-brand-600 bg-brand-600 text-white" : "border-line bg-cream text-brand-700")}>
            <span aria-hidden>{c.emoji}</span>{L(c.name)}</Link>))}
          <Link href={`/${lang}/sale/`} className="shrink-0 whitespace-nowrap rounded-full border border-accent/40 px-3 py-1.5 text-sm font-extrabold text-accent">🏷️ {t("onSale")}</Link></Strip>
      </div>
      {!s.storeOpen && <div className="bg-[#fff4e5] p-2.5 text-center font-bold text-warn">{t("closed")}</div>}
    </header>
  </>);
}
