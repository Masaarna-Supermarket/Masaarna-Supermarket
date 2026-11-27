"use client";
import { Arr } from "@/components/ui/Arr";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import * as Popover from "@radix-ui/react-popover";
import { Globe, Heart, Menu, Phone, Search, ShoppingBasket, User, ChevronDown } from "lucide-react";
import { motion } from "motion/react";
import { useT } from "../Providers";
import { useShop } from "@/lib/store";
import { cartItems, totals, useCart } from "@/lib/cart";
import { useUI } from "@/lib/ui";
import { cn, money, searchProducts, vatOf } from "@/lib/util";
import { Logo, ProductImage, productHref, socials } from "./bits";
import { BUILT } from "@/lib/built";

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
  const [shrink, setShrink] = useState(false), [mega, setMega] = useState(false);
  const hoverT = useRef<ReturnType<typeof setTimeout> | null>(null);
  const path = usePathname();
  useEffect(() => { const f = () => setShrink(scrollY > 120); addEventListener("scroll", f, { passive: true }); return () => removeEventListener("scroll", f); }, []);
  const countIn = (id: string) => products.filter((p) => p.active && (p.cat === id || cats.find((c) => c.id === p.cat)?.parent === id)).length;
  const badge = (n: number) => n > 0 && <motion.i key={n} initial={{ scale: .4 }} animate={{ scale: 1 }} className="absolute -top-1 -end-1 min-w-[19px] rounded-full bg-accent px-1 text-center text-[11px] font-bold not-italic leading-[19px] text-white">{n}</motion.i>;
  return (<>
    <div className="bg-brand-700 text-sm text-brand-50">
      <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-3 px-4 py-1.5">
        <span className="max-md:hidden">{live ? L(s.address) : `🧪 ${t("demoNote")}`}</span>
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
    <header className={cn("sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur transition-shadow", shrink && "shadow-md")}>
      <div data-hdr className={cn("mx-auto flex max-w-[1280px] flex-wrap items-center gap-3 px-4 transition-all md:flex-nowrap", shrink ? "py-1.5" : "py-2.5")}>
        <button onClick={() => ui({ menuOpen: true })} className="grid size-11 place-items-center rounded-full text-brand-700 hover:bg-sand md:hidden" aria-label={t("menu")} data-testid="menu-btn"><Menu /></button>
        <Logo size={shrink ? 42 : 52} />
        <SearchBox />
        <nav className="ms-auto flex items-center gap-1 md:ms-0">
          <LangSwitch short className="border-line text-brand-700 md:hidden" />
          <Link href={`/${lang}/favourites/`} className="relative grid size-11 place-items-center rounded-full text-brand-700 hover:bg-sand" aria-label={t("favourites")}><Heart className="size-[22px]" />{badge(wish)}</Link>
          <Link href={`/${lang}/account/`} className="relative grid size-11 place-items-center rounded-full text-brand-700 hover:bg-sand max-sm:hidden" aria-label={t("account")}><User className="size-[22px]" /></Link>
          <button onClick={() => ui({ cartOpen: true })} data-testid="cart-btn" className="relative flex min-h-11 items-center gap-2 rounded-full bg-accent px-4 font-extrabold text-white hover:bg-accent-600 max-md:hidden" aria-label={t("cart")}>
            <ShoppingBasket className="size-5" />{sub > 0 && <span>{money(sub, lang)}</span>}{badge(count)}</button>
        </nav>
      </div>
      <nav className="border-t border-line max-md:hidden">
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
          <div className="no-scrollbar flex flex-1 overflow-x-auto">{tops.map((c) => (
            <Link key={c.id} href={`/${lang}/c/${c.id}/`} className={cn("whitespace-nowrap rounded-lg px-3 py-3 font-bold text-brand-700 hover:bg-cream", path?.includes(`/c/${c.id}/`) && "bg-sand")}>{L(c.name)}</Link>))}</div>
          <Link href={`/${lang}/sale/`} className="whitespace-nowrap px-3 py-3 font-extrabold text-accent">🏷️ {t("onSale")}</Link>
        </div>
      </nav>
      {!s.storeOpen && <div className="bg-[#fff4e5] p-2.5 text-center font-bold text-warn">{t("closed")}</div>}
    </header>
  </>);
}
