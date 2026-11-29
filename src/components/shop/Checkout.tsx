"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AlertTriangle, Send } from "lucide-react";
import { TeachTip } from "@/components/ui/moments";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { useT } from "../Providers";
import { DeliveryMap, type Pos } from "./DeliveryMap";
import { useShop } from "@/lib/store";
import { cartItems, totals, useCart } from "@/lib/cart";
import { COUNTRIES, cn, dayLabel, distanceKm, makeSlots, money, normPhone, radiusKm, shopPos, validPhone, vatOf } from "@/lib/util";
import { CouponBox, SumRows } from "./Overlays";
import { Empty } from "./ProductCard";

const field = "w-full rounded-xl border-[1.5px] border-line bg-white px-3.5 py-2.5 outline-none focus:border-brand-500";
const newKey = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : "k" + Date.now() + Math.random());
const errCls = "border-bad bg-[#fff7f6]";

export function Checkout() {
  const { lang, t, L } = useT(); const router = useRouter();
  const shop = useShop(); const s = shop.settings;
  const { lines, coupon, clear, addMyOrder } = useCart();
  const items = useMemo(() => cartItems(lines, shop.products), [lines, shop.products]);
  // one-time key per checkout visit: a double click or slow network can't create two orders (D-43 #11)
  const [idem] = useState(newKey);
  // re-check live stock/prices when the checkout opens (D-43 #3): tell the customer what changed
  const [changes, setChanges] = useState<string[]>([]);
  useEffect(() => {
    const ids = [...new Set(lines.map((l) => l.id))];
    void shop.refreshProducts(ids).then(() => {
      const ps = useShop.getState().products, notes: string[] = [];
      for (const l of lines) { const p = ps.find((x) => x.id === l.id); const avail = p && p.active ? Math.max(0, p.stock) : 0;
        if (avail <= 0) notes.push(t("lineGone", { name: p ? L(p.name) : l.id })); else if (avail < l.qty) notes.push(t("lineLess", { name: L(p!.name), n: avail })); }
      setChanges(notes);
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const zones = shop.zones.filter((z) => z.active);
  const [f, setF] = useState({ name: "", cc: s.phoneCountry || "+971", phone: "", email: "", method: "delivery" as "delivery" | "pickup", zone: zones[0]?.id || "", building: "", notes: "", slot: "", pay: "cod" });
  const [errs, setErrs] = useState<Record<string, string>>({}), [summary, setSummary] = useState<string[]>([]), [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const slots = useMemo(() => makeSlots(s), [s]);
  const used = (k: string) => shop.orders.filter((o) => o.slot.key === k && o.status !== "cancelled").length;
  const firstFree = slots.find((x) => used(x.key) < s.slotCapacity)?.key || "";
  const slotKey = f.slot || firstFree; // first free slot is pre-selected
  const zone = f.method === "pickup" ? null : zones.find((z) => z.id === f.zone) || null;
  // Delivery circle (D-47): customer must pin the door; only inside the radius can order delivery
  const [loc, setLoc] = useState<Pos | null>(null);
  const shopAt = shopPos(s), R = radiusKm(s), km = loc ? distanceKm(shopAt, loc) : null, inside = R <= 0 || (km !== null && km <= R);
  const tt = totals(items, zone, coupon, shop.coupons, vatOf(s));
  const short = tt.minOrder && tt.subtotal < tt.minOrder ? tt.minOrder - tt.subtotal : 0;
  const set = (k: keyof typeof f, v: string) => { setF((x) => ({ ...x, [k]: v })); setErrs((e) => { const n = { ...e }; delete n[k]; return n; }); };
  if (!items.length) return <div className="mx-auto max-w-3xl px-4">{changes.length > 0 && <div className="mt-4"><div role="status" className="mb-3 rounded-xl border-[1.5px] border-[#f3d3c3] bg-[#fff6ee] p-3 text-sm" data-testid="basket-changed"><b>{t("basketChanged")}</b><ul className="ms-5 mt-1 list-disc">{changes.map((c) => <li key={c}>{c}</li>)}</ul></div></div>}<Empty emoji="🛒" title={t("emptyCart")}><Link href={`/${lang}/`} className="rounded-full bg-brand-600 px-6 py-2.5 font-bold text-white">{t("startShopping")}</Link></Empty></div>;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const er: Record<string, string> = {}, sum: string[] = [];
    if (!s.storeOpen) sum.push(t("closed"));
    if (!f.name.trim()) er.name = `${t("name")}: ${t("required")}`;
    if (!validPhone(f.cc, f.phone)) er.phone = f.cc === "+971" ? t("badPhone") : `${t("phone")}: ${t("required")}`;
    if (f.method === "delivery" && !f.building.trim()) er.building = `${t("building")}: ${t("required")}`;
    if (f.method === "delivery" && R > 0 && !loc) er.loc = t("locNeeded");
    else if (f.method === "delivery" && !inside) er.loc = t("tooFar", { r: String(R), km: (km ?? 0).toFixed(1) });
    if (!slotKey) er.slot = t("slotNeeded");
    if (short) sum.push(t("belowMin", { m: money(tt.minOrder, lang), a: money(short, lang) }));
    const all = [...Object.values(er), ...sum];
    setErrs(er);
    if (all.length) {
      // Problems stay visible for 6 seconds (D-20): box at the top, red toast, fields outlined, scroll to the first one.
      setSummary(all); if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => setSummary([]), 6000);
      toast.error(`⚠️ ${all[0]}`, { duration: 6000 });
      const first = document.querySelector<HTMLElement>(`[data-f="${Object.keys(er)[0]}"]`) || document.getElementById("errSummary");
      first?.scrollIntoView({ block: "center", behavior: "smooth" }); first?.querySelector<HTMLElement>("input,select")?.focus({ preventScroll: true });
      return;
    }
    setSummary([]); setBusy(true);
    const slot = slots.find((x) => x.key === slotKey)!;
    try {
      const order = await shop.placeOrder({
        customer: { name: f.name.trim(), phone: normPhone(f.cc, f.phone), country: f.cc, email: f.email.trim() },
        method: f.method, address: zone ? { zone: zone.id, zoneName: zone.name, building: f.building.trim(), notes: f.notes.trim(), ...(loc ? { lat: +loc.lat.toFixed(6), lng: +loc.lng.toFixed(6), km: +(km ?? 0).toFixed(2) } : {}) } : null,
        slot, payment: f.pay, lines: items.map((x) => ({ id: x.p.id, variant: x.v?.id || null, qty: x.qty })),
        subtotal: tt.subtotal, discount: tt.discount, delivery: tt.delivery, total: tt.total, vat: tt.vat, coupon: tt.couponOk, lang, idem,
      });
      clear(); addMyOrder(order.id);
      if (f.pay === "ziina" || f.pay === "network") { // online card payment: go to the provider's secure page (D-50)
        try { toast(t("payStarting")); window.location.assign(await shop.startPayment(order.id, f.pay)); return; }
        catch (e) { if (String((e as Error).message) === "DEMO") toast(t("payDemo"), { duration: 6000 }); else toast.error(t("payFailed"), { duration: 8000 }); }
      }
      router.push(`/${lang}/order/?id=${order.id}`);
    } catch (err) {
      setBusy(false);
      const m = String((err as Error).message || err);
      const gone = m.match(/(?:NO_STOCK|ITEM_GONE):(\S+)/);
      if (gone) {
        // someone else just took the last one: refresh, tell the customer which item, the basket shows what is left (D-43 #1)
        await shop.refreshProducts([gone[1]]);
        const p = useShop.getState().products.find((x) => x.id === gone[1]);
        toast.error(`⚠️ ${t("soldOutNow", { name: p ? L(p.name) : "" })}`, { duration: 6000 });
        setChanges([p && p.active && p.stock > 0 ? t("lineLess", { name: L(p.name), n: p.stock }) : t("lineGone", { name: p ? L(p.name) : gone[1] })]);
      } else toast.error(`⚠️ ${m.startsWith("SLOT_FULL") ? t("full") : m.startsWith("TOO_FAR") ? t("tooFar", { r: String(R), km: m.split(":")[1] || "" }) : m.startsWith("NEED_LOCATION") ? t("locNeeded") : m}`, { duration: 6000 });
    }
  }
  const box = "rounded-2xl bg-white p-4 shadow-card sm:p-5";
  const err = (k: string) => errs[k] ? <em className="text-sm font-semibold not-italic text-bad">{errs[k]}</em> : null;
  return (
    <div className="mx-auto max-w-[1180px] px-4">
      <h1 className="my-5 text-3xl font-extrabold">{t("checkout")}</h1>
      {!s.storeOpen && <div className="mb-3 rounded-xl bg-[#fff4e5] p-3 font-bold text-warn">{t("closed")}</div>}
      {changes.length > 0 && <div role="status" className="mb-3 rounded-xl border-[1.5px] border-[#f3d3c3] bg-[#fff6ee] p-3 text-sm" data-testid="basket-changed"><b>{t("basketChanged")}</b><ul className="ms-5 mt-1 list-disc">{changes.map((c) => <li key={c}>{c}</li>)}</ul></div>}
      <AnimatePresence>{summary.length > 0 && (
        <motion.div id="errSummary" role="alert" data-testid="err-summary" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
          className="sticky top-24 z-20 mb-4 rounded-xl border-[1.5px] border-bad bg-[#fdecea] p-3.5 text-[#7a1c15] shadow-card">
          <b className="flex items-center gap-2"><AlertTriangle className="size-5" />{t("fixErrors")}</b>
          <ul className="mt-1.5 list-disc ps-6">{summary.map((m) => <li key={m}>{m}</li>)}</ul></motion.div>)}</AnimatePresence>
      <form onSubmit={submit} noValidate className="grid items-start gap-5 lg:grid-cols-[1fr_380px]" data-testid="checkout">
        <div className="grid gap-4">
          <div role="group" aria-labelledby="co-s1" className={box}><h2 id="co-s1" className="mb-3 text-lg font-extrabold">1. {t("contact")}</h2>
            <div className="grid gap-3">
              <label className="grid gap-1" data-f="name"><span className="text-sm font-semibold">{t("name")}</span>
                <input className={cn(field, errs.name && errCls)} value={f.name} onChange={(e) => set("name", e.target.value)} autoComplete="name" name="name" />{err("name")}</label>
              <div className="grid gap-1" data-f="phone"><span className="text-sm font-semibold">{t("phone")}</span>
                <div className="grid grid-cols-[minmax(120px,170px)_1fr] gap-2" dir="ltr">
                  <select aria-label={t("country")} className={field} value={f.cc} onChange={(e) => set("cc", e.target.value)} name="cc">
                    {COUNTRIES.map(([c, fl, en, ar]) => <option key={c} value={c}>{fl} {c} {lang === "ar" ? ar : en}</option>)}</select>
                  <input className={cn(field, errs.phone && errCls)} value={f.phone} onChange={(e) => set("phone", e.target.value)} type="tel" inputMode="tel" autoComplete="tel-national" placeholder="5X XXX XXXX" name="phone" /></div>{err("phone")}</div>
              <label className="grid gap-1"><span className="text-sm font-semibold">{t("email")}</span><input className={field} value={f.email} onChange={(e) => set("email", e.target.value)} type="email" autoComplete="email" name="email" /></label>
            </div></div>
          <div role="group" aria-labelledby="co-s2" className={box}><h2 id="co-s2" className="mb-3 text-lg font-extrabold">2. {t("method")}</h2>
            <div className="grid gap-3">
              <div className="flex flex-wrap gap-2">{(["delivery", ...(s.pickup ? ["pickup"] : [])] as ("delivery" | "pickup")[]).map((m) => (
                <label key={m} className={cn("flex min-w-40 flex-1 cursor-pointer items-center gap-2 rounded-xl border-[1.5px] p-3", f.method === m ? "border-brand-600 bg-brand-50" : "border-line")}>
                  <input type="radio" name="method" value={m} checked={f.method === m} onChange={() => set("method", m)} className="accent-brand-600" />{m === "delivery" ? `🚚 ${t("deliveryM")}` : `🏪 ${t("pickupM")}`}</label>))}</div>
              {f.method === "delivery" && (<>
                <label className="grid gap-1"><span className="text-sm font-semibold">{t("area")}</span>
                  <select className={field} value={f.zone} onChange={(e) => set("zone", e.target.value)} name="zone">{zones.map((z) => <option key={z.id} value={z.id}>{L(z.name)}: {money(z.fee, lang)}</option>)}</select></label>
                <div className="grid gap-1" data-f="loc"><span className="text-sm font-semibold">{t("deliverTo")}</span>
                  <TeachTip id="map-pin" className="mb-2">{lang === "ar" ? "📍 اضغط على الخريطة أو اسحب الدبوس إلى باب منزلك، أو استخدم «موقعي الحالي»." : "📍 Tap the map or drag the pin to your door, or use “My location”."}</TeachTip>
                  <DeliveryMap shop={shopAt} radius={R} value={loc} onChange={(p) => { setLoc(p); setErrs((e) => { const n = { ...e }; delete n.loc; return n; }); }} lang={lang} />{err("loc")}
                  {loc && !inside && s.pickup && <button type="button" onClick={() => set("method", "pickup")} className="w-fit rounded-full border-2 border-brand-600 px-4 py-2 text-sm font-extrabold text-brand-700" data-testid="switch-pickup">🏪 {t("pickupInstead")}</button>}</div>
                <label className="grid gap-1" data-f="building"><span className="text-sm font-semibold">{t("building")}</span>
                  <input className={cn(field, errs.building && errCls)} value={f.building} onChange={(e) => set("building", e.target.value)} autoComplete="street-address" name="building" />{err("building")}</label>
                <label className="grid gap-1"><span className="text-sm font-semibold">{t("notesF")}</span><input className={field} value={f.notes} onChange={(e) => set("notes", e.target.value)} name="notes" /></label></>)}
              <div className="grid gap-1.5" data-f="slot"><span className="text-sm font-semibold">{t("slot")}</span>
                <div className={cn("grid grid-cols-[repeat(auto-fill,minmax(130px,1fr))] gap-2 rounded-xl", errs.slot && "ring-2 ring-bad")} data-testid="slots">
                  {slots.map((x) => { const full = used(x.key) >= s.slotCapacity; return (
                    <label key={x.key} className={cn("flex cursor-pointer items-start gap-2 rounded-xl border-[1.5px] p-2 text-sm font-bold", slotKey === x.key ? "border-brand-600 bg-brand-50" : "border-line", full && "cursor-not-allowed opacity-50")}>
                      <input type="radio" name="slot" disabled={full} checked={slotKey === x.key} onChange={() => set("slot", x.key)} className="mt-1 accent-brand-600" />
                      <span><small className="block font-normal text-muted">{dayLabel(x.start, lang)}</small><bdi dir="ltr">{x.label}</bdi>{full ? ` · ${t("full")}` : ""}</span></label>); })}
                </div>{err("slot")}</div>
            </div></div>
          <div role="group" aria-labelledby="co-s3" className={box}><h2 id="co-s3" className="mb-3 text-lg font-extrabold">3. {t("payment")}</h2>
            <div className="grid gap-2">{(["cod", "ziina", "network", "tabby", "tamara"] as const).map((k) => { const on = !!s.payments[k]; return (
              <label key={k} className={cn("flex items-center gap-3 rounded-xl border-[1.5px] p-3", f.pay === k ? "border-brand-600 bg-brand-50" : "border-line", on ? "cursor-pointer" : "cursor-not-allowed opacity-55")}>
                <input type="radio" name="pay" disabled={!on} checked={f.pay === k} onChange={() => set("pay", k)} className="accent-brand-600" />{t(k)}
                {!on && <em className="ms-auto rounded-full bg-sand px-2 text-xs not-italic">{t("soon")}</em>}</label>); })}</div></div>
        </div>
        <aside className={cn(box, "lg:sticky lg:top-28")} data-testid="summary">
          <h3 className="mb-2 text-lg font-extrabold">{t("orderSummary")}</h3>
          <div className="grid max-h-60 gap-1.5 overflow-auto text-sm">{items.map((x) => (<div key={x.p.id + (x.v?.id || "")} className="flex justify-between gap-3">
            <span>{x.qty} × {L(x.p.name)}{x.v ? ` (${L(x.v.label)})` : ""}</span><b className="whitespace-nowrap">{money(x.total, lang)}</b></div>))}</div>
          <CouponBox subtotal={tt.subtotal} className="mt-3" />
          <hr className="my-3 border-line" /><SumRows tt={tt} />
          {short > 0 && <p className="mt-2 font-semibold text-warn">{t("belowMin", { m: money(tt.minOrder, lang), a: money(short, lang) })}</p>}
          <motion.button whileTap={{ scale: .97 }} disabled={busy} data-testid="place" data-ripple className="mt-4 flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-brand-600 text-lg font-extrabold text-white hover:bg-brand-700 disabled:opacity-70">
            <motion.span aria-hidden animate={busy ? { x: [0, 6, 40], y: [0, -4, -30], opacity: [1, 1, 0], rotate: [0, -10, -20] } : { x: 0, y: 0, opacity: 1, rotate: 0 }} transition={busy ? { duration: .9, repeat: Infinity, repeatDelay: .2 } : { duration: .2 }} className="grid rtl:-scale-x-100"><Send className="size-5" /></motion.span>{t("placeOrder")} · {money(tt.total, lang)}</motion.button>
          <p className="mt-2.5 text-center text-xs text-muted">{t("consent")} <Link href={`/${lang}/page/terms/`} className="underline">{t("termsP")}</Link> · <Link href={`/${lang}/page/privacy/`} className="underline">{t("privacy")}</Link></p>
        </aside>
      </form>
    </div>
  );
}
