"use client";
import { Arr } from "@/components/ui/Arr";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Heart, X, Trash2, Truck, MapPin, Grid2x2, Search, Home, ShoppingBasket, User } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { useT } from "../Providers";
import { useUI } from "@/lib/ui";
import { useShop } from "@/lib/store";
import { cartItems, totals, useCart } from "@/lib/cart";
import { cn, money, vatOf } from "@/lib/util";
import { TideBar, RollingNumber } from "@/components/ui/moments";
import { sizeText } from "@/lib/catalog-model";
import { AddButton, ProductImage, productHref, socials, useAddToCart } from "./bits";
import { ProductDetail } from "./ProductDetail";
import { Empty } from "./ProductCard";
import { BUILT } from "@/lib/built";

function Sheet({ open, onOpenChange, side, title, children, testid }: { open: boolean; onOpenChange: (o: boolean) => void; side: "start" | "end"; title: string; children: React.ReactNode; testid: string }) {
  const { lang, t } = useT();
  const x = (side === "end") === (lang === "ar") ? "-100%" : "100%";
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>{open && (
        <Dialog.Portal forceMount>
          <Dialog.Overlay asChild><motion.div className="fixed inset-0 z-50 bg-black/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} /></Dialog.Overlay>
          <Dialog.Content asChild aria-describedby={undefined}>
            <motion.aside data-testid={testid} initial={{ x }} animate={{ x: 0 }} exit={{ x }} transition={{ type: "spring", stiffness: 380, damping: 38 }}
              className={cn("fixed inset-y-0 z-50 flex w-[min(420px,100vw)] flex-col bg-cream shadow-2xl", side === "end" ? "end-0" : "start-0")}>
              <div className="flex items-center justify-between border-b border-line bg-white px-4 py-3">
                <Dialog.Title className="text-lg font-extrabold">{title}</Dialog.Title>
                <Dialog.Close className="grid size-10 place-items-center rounded-full hover:bg-sand" aria-label={t("close")} data-testid="close"><X className="size-5" /></Dialog.Close>
              </div>
              <div className="flex-1 overflow-y-auto p-3.5">{children}</div>
            </motion.aside>
          </Dialog.Content>
        </Dialog.Portal>)}
      </AnimatePresence>
    </Dialog.Root>
  );
}

export function SumRows({ tt }: { tt: { subtotal: number; discount: number; delivery: number; total: number; vat?: number; couponOk?: string | null } }) {
  const { lang, t } = useT();
  return (<div className="grid gap-1.5">
    <div className="flex justify-between"><span>{t("subtotal")}</span><b>{money(tt.subtotal, lang)}</b></div>
    {tt.discount > 0 && <div className="flex justify-between text-good"><span>{t("discount")}{tt.couponOk ? ` (${tt.couponOk})` : ""}</span><b>−{money(tt.discount, lang)}</b></div>}
    <div className="flex justify-between"><span>{t("delivery")}</span><b>{tt.delivery ? money(tt.delivery, lang) : "0.00"}</b></div>
    <div className="mt-1 flex justify-between border-t border-dashed border-line pt-2.5 text-lg"><span>{t("total")} {!!tt.vat && <small className="text-xs text-muted">{t("inclVat")}</small>}</span><b>{money(tt.total, lang)}</b></div>
  </div>);
}

export function CartContents({ onNavigate }: { onNavigate?: () => void }) {
  const { lang, t, L } = useT();
  const products = useShop((s) => s.products), zones = useShop((s) => s.zones), coupons = useShop((s) => s.coupons), vat = useShop((s) => vatOf(s.settings));
  const { lines, coupon, saveForLater, setQty } = useCart();
  const items = useMemo(() => cartItems(lines, products), [lines, products]);
  const tt = totals(items, zones[0] || null, coupon, coupons, vat);
  if (!items.length) return <Empty emoji="🛒" title={t("emptyCart")} text={t("cartEmptyHint")}><Link href={`/${lang}/`} onClick={onNavigate} className="mt-2 rounded-full bg-brand-600 px-6 py-2.5 font-bold text-white">{t("startShopping")}</Link></Empty>;
  const left = tt.freeOver && tt.subtotal < tt.freeOver ? tt.freeOver - tt.subtotal : 0;
  return (
    <div className="grid gap-3">
      <AnimatePresence initial={false}>
        {items.map((x) => (
          <motion.div key={x.p.id + (x.v?.id || "")} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 40 }}
            className="grid grid-cols-[64px_1fr_auto] items-center gap-3 rounded-xl bg-white p-2" data-testid="cart-line">
            <Link href={productHref(lang, x.p, BUILT)} onClick={onNavigate}><ProductImage p={x.p} size="sm" className="size-16" /></Link>
            <div className="grid gap-1">
              <Link href={productHref(lang, x.p, BUILT)} onClick={onNavigate} className="line-clamp-2 text-sm font-bold">{L(x.p.name)}</Link>
              <small className="text-muted">{x.v ? L(x.v.label) : sizeText(x.p, lang)} · {money(x.price, lang)}</small>
              <div className="flex flex-wrap items-center gap-2">
                <div className="w-28"><AddButton p={x.p} variant={x.v?.id || null} /></div>
                <button onClick={() => { saveForLater(x.p.id, x.v?.id || null); toast(t("savedLater")); }} className="flex items-center gap-1 text-xs font-bold text-brand-600 hover:underline" data-testid="later"><Heart className="size-3.5" />{t("saveLater")}</button>
              </div>
            </div>
            <div className="grid justify-items-end gap-2"><b className="text-sm">{money(x.total, lang)}</b>
              <button onClick={() => setQty(x.p, x.v?.id || null, 0)} aria-label={t("removeItem")} className="text-bad"><Trash2 className="size-4" /></button></div>
          </motion.div>
        ))}
      </AnimatePresence>
      {left > 0 && <TideBar pct={(tt.subtotal / tt.freeOver) * 100} testid="free-bar">{t("freeDeliveryLeft", { a: money(left, lang) })}</TideBar>}
      <CouponBox subtotal={tt.subtotal} />
      <div className="sticky -bottom-3.5 z-10 -mx-3.5 -mb-3.5 border-t border-line bg-white p-3.5 pb-[max(14px,env(safe-area-inset-bottom))] shadow-[0_-6px_16px_rgb(0_0_0/.06)]" data-testid="cart-foot"><SumRows tt={{ ...tt, delivery: 0 }} />
        <Link href={`/${lang}/checkout/`} onClick={onNavigate} data-testid="to-checkout" className="mt-3 flex min-h-12 items-center justify-center rounded-full bg-brand-600 font-extrabold text-white hover:bg-brand-700">{t("checkout")} <Arr /></Link></div>
    </div>
  );
}

export function Overlays() {
  const { lang, t, L } = useT();
  const ui = useUI(); const close = () => ui.set({ cartOpen: false });
  const products = useShop((s) => s.products), categories = useShop((s) => s.categories), settings = useShop((s) => s.settings);
  const quick = products.find((p) => p.id === ui.quickId);
  const agePending = ui.ageFor ? products.find((p) => p.id === ui.ageFor!.id) : null;
  const setAgeOk = useCart((s) => s.setAgeOk); const add = useAddToCart();
  const tops = categories.filter((c) => !c.parent).sort((a, b) => a.sort - b.sort);
  const menuLink = "flex items-center gap-3 rounded-xl bg-white p-3 font-bold";
  return (<>
    <Sheet open={ui.cartOpen} onOpenChange={(o) => ui.set({ cartOpen: o })} side="end" title={t("cart")} testid="drawer"><CartContents onNavigate={close} /></Sheet>
    <Sheet open={ui.menuOpen} onOpenChange={(o) => ui.set({ menuOpen: o })} side="start" title={t("categories")} testid="mnav">
      <div className="grid gap-1.5" onClick={(e) => { if ((e.target as HTMLElement).closest("a")) ui.set({ menuOpen: false }); }}>
        <Link href={`/${lang === "ar" ? "en" : "ar"}/`} className={cn(menuLink, "justify-center bg-brand-600 text-white")}>🌐 {t("lang")}</Link>
        {tops.map((c) => (<Link key={c.id} href={`/${lang}/c/${c.id}/`} className={menuLink} data-testid="mnav-cat">
          <span className="grid size-9 place-items-center rounded-lg text-lg" style={{ background: c.color }}>{c.emoji}</span>{L(c.name)}</Link>))}
        <Link href={`/${lang}/sale/`} className={menuLink}>🏷️ {t("onSale")}</Link>
        <hr className="my-2 border-line" />
        <Link href={`/${lang}/favourites/`} className={menuLink}><Heart className="size-5" />{t("favourites")}</Link>
        <Link href={`/${lang}/account/`} className={menuLink}><User className="size-5" />{t("myOrders")}</Link>
        <Link href={`/${lang}/track/`} className={menuLink}><Truck className="size-5" />{t("track")}</Link>
        <Link href={`/${lang}/stores/`} className={menuLink}><MapPin className="size-5" />{t("stores")}</Link>
        <hr className="my-2 border-line" /><b className="px-2 text-sm text-muted">{t("follow")}</b>
        {socials(settings).map((x) => (<a key={x.key} href={x.url} target="_blank" rel="noopener" className={menuLink} style={{ color: x.color }}><x.Icon className="size-5" />{t(x.key)}</a>))}
      </div>
    </Sheet>
    <Dialog.Root open={!!quick} onOpenChange={(o) => !o && ui.set({ quickId: null })}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px]" />
        <Dialog.Content aria-describedby={undefined} className="fixed left-1/2 top-1/2 z-50 max-h-[92dvh] w-[min(900px,94vw)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl bg-white shadow-2xl" data-testid="quickview"
          onClick={(e) => { if ((e.target as HTMLElement).closest("a")) ui.set({ quickId: null }); }}>
          <Dialog.Title className="sr-only">{quick ? L(quick.name) : ""}</Dialog.Title>
          <Dialog.Close className="absolute end-3 top-3 z-10 grid size-10 place-items-center rounded-full bg-white shadow" aria-label={t("close")}><X className="size-5" /></Dialog.Close>
          {quick && <ProductDetail p={quick} full={false} />}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
    <Dialog.Root open={!!agePending} onOpenChange={(o) => !o && ui.set({ ageFor: null })}>
      <Dialog.Portal><Dialog.Overlay className="fixed inset-0 z-50 bg-black/45" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(420px,92vw)] -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-6">
          <Dialog.Title className="text-xl font-extrabold">{t("ageTitle")}</Dialog.Title><Dialog.Description className="my-3">{t("ageText")}</Dialog.Description>
          <div className="flex justify-end gap-2"><Dialog.Close className="rounded-full border px-5 py-2 font-bold">{t("no")}</Dialog.Close>
            <button className="rounded-full bg-brand-600 px-5 py-2 font-bold text-white" onClick={() => { setAgeOk(); const a = ui.ageFor!; ui.set({ ageFor: null }); if (agePending) setTimeout(() => add(agePending, a.variant, 1)); }}>{t("yes")}</button></div>
        </Dialog.Content></Dialog.Portal>
    </Dialog.Root>
  </>);
}

export function BottomNav() {
  const { lang, t } = useT(); const ui = useUI((s) => s.set);
  const count = useCart((s) => s.lines.reduce((a, l) => a + l.qty, 0)), wish = useCart((s) => s.wish.length);
  const item = "relative isolate grid justify-items-center gap-0.5 py-1.5 text-[11px] font-semibold text-muted transition-colors";
  const path = (usePathname() || "").replace(/\/$/, ""), cur = (p: string) => (path === `/${lang}${p}`.replace(/\/$/, "") ? "page" : undefined);
  const badge = (n: number) => n > 0 && <i className="absolute -top-0.5 start-[calc(50%+6px)] min-w-[18px] rounded-full bg-accent px-1 text-center text-[11px] not-italic leading-[18px] text-white"><RollingNumber value={n} /></i>;
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden" data-testid="bottomnav">
      <Link href={`/${lang}/`} className={item} aria-current={cur("/")}><Home className="size-6" />{t("home")}</Link>
      <button onClick={() => ui({ menuOpen: true })} className={item} data-testid="bn-menu"><Grid2x2 className="size-6" />{t("categories")}</button>
      <button onClick={() => { scrollTo({ top: 0, behavior: "smooth" }); document.getElementById("q")?.focus(); }} className={item}><Search className="size-6" />{t("searchShort")}</button>
      <Link href={`/${lang}/favourites/`} className={item} aria-current={cur("/favourites/")}><Heart className="size-6" />{t("favourites")}{badge(wish)}</Link>
      <button onClick={() => ui({ cartOpen: true })} className={item} data-testid="bn-cart" data-cart-target><ShoppingBasket className="size-6" />{t("cart")}{badge(count)}</button>
    </nav>
  );
}

/** Coupon: apply, see what it saves, remove — same box in the cart and at checkout. */
export function CouponBox({ subtotal, className }: { subtotal: number; className?: string }) {
  const { lang, t } = useT();
  const coupons = useShop((s) => s.coupons); const { coupon, setCoupon } = useCart(); const [code, setCode] = useState("");
  const c = coupon ? coupons.find((x) => x.active && x.code === coupon) : null;
  const short = c && subtotal < (c.minSubtotal || 0) ? c.minSubtotal - subtotal : 0;
  const what = !c ? "" : c.type === "percent" ? `−${c.value}%` : c.type === "fixed" ? `−${money(c.value, lang)}` : t("freeDeliveryC");
  const off = !!coupon && !c && coupons.length > 0;
  useEffect(() => { if (off) setCoupon(null); }, [off, setCoupon]); // the shop switched this coupon off
  // not a <form>: at checkout this box sits inside the order form (a nested form would place the order)
  const apply = () => { const f = coupons.find((x) => x.active && x.code.toLowerCase() === code.trim().toLowerCase());
    if (f) { setCoupon(f.code); toast.success(t("couponOk")); setCode(""); } else toast.error(t("couponBad"), { duration: 6000 }); };
  return (<div className={cn("grid gap-1.5", className)} data-testid="coupon">
    {c ? (<div className={cn("flex items-center gap-2 rounded-xl border-[1.5px] border-dashed px-3 py-2", short ? "border-warn bg-[#fff4e5]" : "border-good bg-green-50")} data-testid="coupon-on">
      <span className="text-lg" aria-hidden>🏷️</span><span className="flex-1"><b className="font-mono">{c.code}</b> <span className={short ? "text-warn" : "text-good"}>{what}</span>
        {short > 0 && <small className="block text-warn" data-testid="coupon-short">{t("couponNeeds", { a: money(short, lang) })}</small>}</span>
      <button type="button" onClick={() => { setCoupon(null); toast(t("couponRemoved")); }} className="rounded-full px-3 py-1 text-sm font-bold underline" data-testid="coupon-remove">{t("remove")}</button></div>)
      : (<div className="flex items-center gap-2"><input value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); apply(); } }} enterKeyHint="go" placeholder={t("coupon")} aria-label={t("coupon")} className="min-w-0 flex-1 rounded-full border border-line bg-white px-4 py-2" data-testid="coupon-input" />
        <button type="button" onClick={apply} className="rounded-full border-[1.5px] border-brand-600 px-4 py-2 text-sm font-bold text-brand-700" data-testid="coupon-apply">{t("apply")}</button></div>)}
  </div>);
}
