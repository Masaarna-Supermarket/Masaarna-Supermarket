"use client";
import { suggestEmoji } from "@/lib/catalog-helpers";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Heart, Minus, Plus, ShoppingBasket, MapPin, Star } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { toast } from "sonner";
import { useT } from "../Providers";
import { useShop } from "@/lib/store";
import { useCart } from "@/lib/cart";
import { useUI } from "@/lib/ui";
import type { Product, Settings } from "@/lib/types";
import { asset, cn } from "@/lib/util";
import { Burst, RollingNumber, flyToCart } from "@/components/ui/moments";

// ---- brand marks (simple outline glyphs) ----
export const IgIcon = (p: { className?: string }) => (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={p.className} aria-hidden><rect x="3.5" y="3.5" width="17" height="17" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.2" cy="6.8" r="1" fill="currentColor" /></svg>);
export const TtIcon = (p: { className?: string }) => (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className={p.className} aria-hidden><path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5M14 3c.5 2.6 2.4 4.3 5 4.5" /></svg>);
export const WaIcon = (p: { className?: string }) => (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" className={p.className} aria-hidden><path d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3z" /><path d="M9 8.5c0 3.5 2.9 6.5 6.5 6.5l1-1.6-2-1-1 1a5 5 0 0 1-3-3l1-1-1-2z" fill="currentColor" /></svg>);

export type Social = { key: "whatsappC" | "location" | "instagram" | "tiktok" | "googleReview"; url: string; qr: string; color: string; Icon: (p: { className?: string }) => React.ReactNode };
export function socials(s: Settings): Social[] {
  return ([
    { key: "whatsappC", url: s.whatsappCommunity, qr: "img/qr-whatsapp.webp", color: "#1f9d55", Icon: WaIcon },
    { key: "location", url: s.mapUrl, qr: "img/qr-location.webp", color: "#c4461c", Icon: (p) => <MapPin className={p.className} /> },
    { key: "instagram", url: s.instagram, qr: "img/qr-instagram.webp", color: "#c13584", Icon: IgIcon },
    { key: "tiktok", url: s.tiktok, qr: "img/qr-tiktok.webp", color: "#111111", Icon: TtIcon },
    { key: "googleReview", url: s.googleReview, qr: "img/qr-google-review.webp", color: "#1a73e8", Icon: (p) => <Star className={p.className} /> },
  ] as Social[]).filter((x) => x.url);
}

export function Logo({ light = false, size = 52 }: { light?: boolean; size?: number }) {
  const { lang, t } = useT();
  return (
    <Link href={`/${lang}/`} className="flex shrink-0 items-center gap-2.5" aria-label="Masaarna Supermarket">
      <img src={asset("img/logo-96.webp")} srcSet={`${asset("img/logo-96.webp")} 1x, ${asset("img/logo-240.webp")} 2.5x`} alt="Masaarna Supermarket logo" width={size} height={size}
        className={cn("rounded-full shadow-md", light && "ring-2 ring-white/20")} style={{ width: size, height: size }} />
      <span className="leading-tight">
        <b className={cn("block text-xl font-extrabold", light ? "text-white" : "text-brand-700")}>{t("brand")}</b>
        <small className={cn("text-xs", light ? "text-brand-100" : "text-muted")}>{t("trust")}</small>
      </span>
    </Link>
  );
}

// Product photo with an illustrated fallback when the link is missing or broken.
export function ProductImage({ p, className, size = "md" }: { p: Product; className?: string; size?: "xs" | "sm" | "md" | "lg" }) {
  const [broken, setBroken] = useState(false);
  const ref = useRef<HTMLImageElement>(null);
  const { L } = useT();
  // A photo can fail before the page is interactive (static HTML), so check once on mount too.
  useEffect(() => { const i = ref.current; if (i && i.complete && i.naturalWidth === 0) setBroken(true); }, [p.image]);
  const emoji = { xs: "text-lg", sm: "text-3xl", md: "text-6xl", lg: "text-9xl" }[size];
  if (!p.image || broken)
    return (<div role="img" aria-label={L(p.name)} data-testid="emoji-img" className={cn("relative grid aspect-square place-items-center overflow-hidden rounded-xl", className)}
      style={{ background: `radial-gradient(circle at 30% 25%, #fff8 0, transparent 55%), linear-gradient(160deg, ${p.color || "#efe7d8"}, color-mix(in srgb, ${p.color || "#efe7d8"} 70%, #000 8%))` }}>
      <span className={cn(emoji, "drop-shadow-[0_6px_8px_rgb(0_0_0/.18)]")}>{!p.emoji || p.emoji === "🛒" ? suggestEmoji(p) : p.emoji}</span></div>);
  return (<img ref={ref} src={p.image} alt={L(p.name)} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setBroken(true)}
    className={cn("aspect-square w-full rounded-xl bg-white object-contain", className)} />);
}

export const productHref = (lang: string, p: Product, builtIds?: Set<string>) =>
  !builtIds || builtIds.has(p.id) ? `/${lang}/p/${p.slug}/` : `/${lang}/item/?id=${encodeURIComponent(p.id)}`;

// Add to cart: shows "+ Add", then a − qty + stepper. Handles the 18+ check and stock limits.
export function useAddToCart() {
  const { t, L } = useT();
  const setQty = useCart((s) => s.setQty), qtyOf = useCart((s) => s.qtyOf), ageOk = useCart((s) => s.ageOk);
  const ui = useUI((s) => s.set);
  return (p: Product, variant: string | null, delta: number) => {
    if (delta > 0 && p.age18 && !ageOk) { ui({ ageFor: { id: p.id, variant } }); return; }
    const before = qtyOf(p.id, variant), after = setQty(p, variant, before + delta);
    if (delta > 0 && after === before) toast.warning(t("only", { n: p.stock }), { duration: 6000 });
    else if (before === 0 && after > 0 && !useUI.getState().cartOpen) toast.success(`${t("added")}: ${L(p.name)}`, { id: "added" });
  };
}
export function AddButton({ p, variant, big = false }: { p: Product; variant: string | null; big?: boolean }) {
  const { t } = useT();
  const qty = useCart((s) => s.lines.find((l) => l.id === p.id && l.variant === variant)?.qty || 0);
  const add = useAddToCart();
  if (p.stock <= 0) return <span className="flex-1 py-2 text-center text-sm font-bold text-bad">{t("outOfStock")}</span>;
  return (
    <AnimatePresence mode="popLayout" initial={false}>
      {qty === 0 ? (
        <motion.button key="add" initial={{ opacity: 0, scale: .9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: .9 }} whileTap={{ scale: .94 }}
          onClick={(e) => { add(p, variant, 1); flyToCart(e.currentTarget, suggestEmoji(p, "🛒")); }} data-testid="add" data-ripple
          className={cn("flex flex-1 items-center justify-center gap-1.5 rounded-full border-[1.5px] border-brand-600 font-extrabold text-brand-700 transition-colors hover:bg-brand-600 hover:text-white",
            big ? "min-h-13 bg-brand-600 px-8 text-lg text-white hover:bg-brand-700" : "min-h-10 bg-white text-sm")}>
          <ShoppingBasket className={big ? "size-5" : "size-4"} /><span className={big ? "" : "max-sm:hidden"}>{big ? t("addToCart") : t("add")}</span>
        </motion.button>
      ) : (
        <motion.div key="step" initial={{ opacity: 0, scale: .9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: .9 }}
          className={cn("flex flex-1 items-center justify-between rounded-full bg-brand-600 px-1 text-white", big ? "min-h-13 max-w-52 text-lg" : "min-h-10 max-w-40")}>
          <button onClick={() => add(p, variant, -1)} aria-label="−" data-testid="dec" className="grid size-9 place-items-center rounded-full hover:bg-white/15"><Minus className="size-4" /></button>
          <output className="font-extrabold" data-testid="qty"><RollingNumber value={qty} /></output>
          <button onClick={() => { add(p, variant, 1); flyToCart(null); }} aria-label="+" data-testid="inc" className="grid size-9 place-items-center rounded-full hover:bg-white/15"><Plus className="size-4" /></button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
export function WishButton({ id, className }: { id: string; className?: string }) {
  const { t } = useT();
  const on = useCart((s) => s.wish.includes(id)), toggle = useCart((s) => s.toggleWish);
  return (
    <motion.button whileTap={{ scale: .85 }} aria-pressed={on} aria-label={t("favourites")} title={t("favourites")} data-testid="wish"
      onClick={(e) => { e.preventDefault(); const now = toggle(id); toast(now ? `♡ ${t("favourites")} ✓` : `${t("favourites")} −`); }}
      className={cn("relative grid size-9 place-items-center rounded-full bg-white/95 shadow-sm transition-colors", on ? "text-accent" : "text-muted hover:text-brand-600", className)}>
      <Burst on={on} /><motion.span key={String(on)} initial={on ? { scale: .5 } : false} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 14 }}><Heart className={cn("size-[18px]", on && "fill-current")} /></motion.span>
    </motion.button>
  );
}

export function useSettings() { return useShop((s) => s.settings); }
