"use client";
// The customer's own lists, kept on their device: cart, favourites, coupon, recently viewed, their orders.
import { salePct } from "./catalog-model";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Product, Variant, Zone, Coupon } from "./types";
import { round2 } from "./util";

export type Line = { id: string; variant: string | null; qty: number };
type CartState = {
  lines: Line[]; wish: string[]; coupon: string | null; recent: string[]; myOrders: string[]; ageOk: boolean;
  qtyOf: (id: string, variant: string | null) => number;
  setQty: (p: Product, variant: string | null, qty: number) => number;
  toggleWish: (id: string) => boolean;
  saveForLater: (id: string, variant: string | null) => void;
  setCoupon: (c: string | null) => void;
  addRecent: (id: string) => void;
  addMyOrder: (id: string) => void;
  setAgeOk: () => void;
  clear: () => void;
};

export const useCart = create<CartState>()(persist((set, get) => ({
  lines: [], wish: [], coupon: null, recent: [], myOrders: [], ageOk: false,
  qtyOf: (id, variant) => get().lines.find((l) => l.id === id && l.variant === variant)?.qty || 0,
  setQty(p, variant, qty) {
    const q = Math.max(0, Math.min(qty, p.stock, 99));
    const lines = get().lines.filter((l) => !(l.id === p.id && l.variant === variant));
    if (q > 0) lines.push({ id: p.id, variant, qty: q });
    set({ lines });
    return q;
  },
  toggleWish(id) { const on = !get().wish.includes(id); set({ wish: on ? [id, ...get().wish] : get().wish.filter((x) => x !== id) }); return on; },
  saveForLater(id, variant) {
    set({ lines: get().lines.filter((l) => !(l.id === id && l.variant === variant)), wish: get().wish.includes(id) ? get().wish : [id, ...get().wish] });
  },
  setCoupon: (coupon) => set({ coupon }),
  addRecent: (id) => set({ recent: [id, ...get().recent.filter((x) => x !== id)].slice(0, 12) }),
  addMyOrder: (id) => set({ myOrders: [id, ...get().myOrders].slice(0, 50) }),
  setAgeOk: () => set({ ageOk: true }),
  clear: () => set({ lines: [], coupon: null }),
}), { name: "ms_cart", partialize: (s) => ({ lines: s.lines, wish: s.wish, coupon: s.coupon, recent: s.recent, myOrders: s.myOrders }) }));

export type CartItem = { p: Product; v: Variant | null; qty: number; price: number; total: number };
export function cartItems(lines: Line[], products: Product[]): CartItem[] {
  const out: CartItem[] = [];
  for (const l of lines) {
    const p = products.find((x) => x.id === l.id);
    if (!p || !p.active) continue;
    const v = l.variant ? p.variants.find((x) => x.id === l.variant) || null : null;
    const qty = Math.min(l.qty, p.stock);
    if (qty <= 0) continue;
    const price = v ? v.price : p.price;
    out.push({ p, v, qty, price, total: round2(price * qty) });
  }
  return out;
}
export function totals(items: CartItem[], zone: Zone | null, couponCode: string | null, coupons: Coupon[], vatRate: number) {
  const subtotal = round2(items.reduce((a, x) => a + x.total, 0)), eligible = round2(items.filter((x) => !salePct(x.p)).reduce((a, x) => a + x.total, 0)); // products on offer do not count for a code
  let discount = 0, freeDel = false, couponOk: string | null = null;
  const c = couponCode ? coupons.find((x) => x.active && x.code === couponCode && !(x.until && x.until < Date.now())) : null;
  if (c && (c.type === "freeDelivery" ? subtotal : eligible) >= Math.max(c.minSubtotal || 0, 0.01)) {
    couponOk = c.code;
    if (c.type === "percent") discount = round2((eligible * c.value) / 100);
    if (c.type === "fixed") discount = Math.min(c.value, eligible);
    if (c.type === "freeDelivery") freeDel = true;
  }
  const delivery = zone ? (freeDel || subtotal >= zone.freeOver ? 0 : zone.fee) : 0;
  const total = round2(subtotal - discount + delivery);
  const vat = round2(total - total / (1 + vatRate / 100));
  return { subtotal, discount, delivery, total, vat, couponOk, minOrder: zone?.minOrder || 0, freeOver: zone?.freeOver || 0 };
}
