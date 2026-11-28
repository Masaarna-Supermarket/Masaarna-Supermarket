"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Check, RefreshCw, Star } from "lucide-react";
import { motion } from "motion/react";
import { toast } from "sonner";
import { useT } from "../Providers";
import { useShop } from "@/lib/store";
import { useCart } from "@/lib/cart";
import { flowFor } from "@/lib/automation";
import type { Order } from "@/lib/types";
import { asset, cn, fmtDate, fmtSlot, fmtTime, money, waLink } from "@/lib/util";
import { SumRows } from "./Overlays";
import { Empty, ProductGrid } from "./ProductCard";
import { WaIcon } from "./bits";
import { QrRow } from "./Footer";
import { CopyButton } from "@/components/ui/moments";

export function Timeline({ o }: { o: Order }) {
  const { lang, t } = useT();
  if (o.status === "cancelled") return <p className="w-fit rounded-full bg-[#fde7e7] px-3 py-1 font-bold text-bad">{t("st_cancelled")}</p>;
  const steps = flowFor(o), at = steps.indexOf(o.status), when = (s: string) => [...o.history].reverse().find((h) => h.status === s)?.at;
  return (
    <ol className="my-4 flex" data-testid="timeline">{steps.map((s, i) => (
      <li key={s} className={cn("relative flex-1 pt-8 text-center text-xs sm:text-sm", i <= at ? "font-bold text-brand-700" : "text-muted", i === at && "text-accent")} data-on={i <= at}>
        {i > 0 && <span className={cn("absolute top-3 h-[3px] w-full -translate-x-1/2 rtl:translate-x-1/2", i <= at ? "bg-brand-600" : "bg-line")} style={{ insetInlineStart: 0 }} />}
        <motion.span initial={false} animate={i === at ? { scale: [1, 1.15, 1] } : {}} transition={{ repeat: i === at ? Infinity : 0, duration: 1.6 }}
          className={cn("absolute start-1/2 top-0 z-10 grid size-7 -translate-x-1/2 place-items-center rounded-full text-white rtl:translate-x-1/2", i < at ? "bg-brand-600" : i === at ? "bg-accent ring-4 ring-[#fbe0d3]" : "bg-line")}>
          {i < at ? <Check className="size-4" /> : <span className="text-xs">{i + 1}</span>}</motion.span>
        {t(`st_${s}` as "st_new")}{when(s) && <small className="block font-normal text-muted">{fmtTime(when(s)!, lang)}</small>}
      </li>))}</ol>
  );
}

function useLiveOrder(getter: () => Promise<Order | null>, deps: unknown[]) {
  const [o, setO] = useState<Order | null>(null), [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let alive = true;
    const go = async () => { const r = await getter(); if (alive) { setO(r); setLoaded(true); } };
    go(); const id = setInterval(go, 20000); // statuses change on their own; refresh every 20 s
    return () => { alive = false; clearInterval(id); };
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  return [o, loaded] as const;
}

export function OrderDone({ id }: { id: string }) {
  const { lang, t, L } = useT();
  const shop = useShop(); const s = shop.settings;
  const [o, loaded] = useLiveOrder(async () => { await shop.init(); await shop.runAutomation(); shop.reload(); return useShop.getState().orders.find((x) => x.id === id) || null; }, [id]);
  if (!loaded) return <div className="mx-auto my-20 size-10 animate-spin rounded-full border-4 border-brand-200 border-t-brand-600" />;
  if (!o) return <Empty emoji="🧺" title={t("notFound")}><Link href={`/${lang}/track/`} className="rounded-full bg-brand-600 px-6 py-2.5 font-bold text-white">{t("track")}</Link></Empty>;
  const msg = [`${L(s.storeName)}: ${t("orderNo")} ${o.number}`, ...o.lines.map((l) => `• ${l.qty} × ${L(l.name)}${l.vlabel ? ` (${L(l.vlabel)})` : ""}`),
    `${t("total")}: ${money(o.total, lang)}`, fmtSlot(o.slot, lang), o.address ? `${L(o.address.zoneName)} · ${o.address.building}` : t("pickupM"), `${o.customer.name} · ${o.customer.phone}`].join("\n");
  return (
    <div className="mx-auto max-w-3xl px-4 text-center">
      <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 15 }} className="mx-auto mt-8 grid size-20 place-items-center rounded-full bg-good text-white"><Check className="size-10" /></motion.div>
      <h1 className="mt-3 text-3xl font-extrabold">{t("orderPlaced")}</h1>
      <p className="mt-1">{t("orderNo")}: <b className="font-mono" data-testid="order-no">{o.number}</b> <CopyButton text={o.number} testid="copy-order" label={lang === "ar" ? "نسخ" : "Copy"} done={lang === "ar" ? "تم النسخ" : "Copied"} /></p>
      <PayBox o={o} />
      <Timeline o={o} /><p className="flex items-center justify-center gap-1.5 text-sm text-muted"><RefreshCw className="size-4" />{t("autoNote")}</p>
      <div className="my-4 rounded-2xl bg-white p-4 text-start shadow-card">
        {o.lines.map((l, i) => <div key={i} className="flex justify-between gap-3 py-0.5"><span>{l.qty} × {L(l.name)}{l.vlabel ? ` (${L(l.vlabel)})` : ""}</span><b>{money(l.price * l.qty, lang)}</b></div>)}
        <hr className="my-3 border-line" /><SumRows tt={{ ...o, couponOk: o.coupon }} />
        <p className="mt-3 text-sm text-muted">🗓 {fmtSlot(o.slot, lang)} · {o.address ? L(o.address.zoneName) : t("pickupM")}</p>
      </div>
      <div className="my-5 flex flex-wrap justify-center gap-2.5">
        <a className="flex items-center gap-2 rounded-full bg-[#1f9d55] px-5 py-3 font-bold text-white" target="_blank" rel="noopener" href={waLink(s.whatsapp, msg)}><WaIcon className="size-5" />{t("sendWhatsApp")}</a>
        <Link className="rounded-full border-[1.5px] border-brand-600 px-5 py-3 font-bold text-brand-700" href={`/${lang}/track/?n=${encodeURIComponent(o.number)}`}>{t("trackOrder")}</Link>
      </div>
      <div className="mb-10 grid gap-3 text-start sm:grid-cols-2" data-testid="cta">
        {s.whatsappCommunity && <a href={s.whatsappCommunity} target="_blank" rel="noopener" className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-card">
          <img src={asset("img/qr-whatsapp.webp")} alt="" className="size-20 rounded-lg max-sm:hidden" loading="lazy" /><span><b className="flex items-center gap-1.5 text-brand-700"><WaIcon className="size-5" />{t("joinCommunity")}</b><small className="text-muted">{t("joinSub")}</small></span></a>}
        {s.googleReview && <a href={s.googleReview} target="_blank" rel="noopener" className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-card">
          <img src={asset("img/qr-google-review.webp")} alt="" className="size-20 rounded-lg max-sm:hidden" loading="lazy" /><span><b className="flex items-center gap-1.5 text-brand-700"><Star className="size-5" />{t("rateUs")}</b><small className="text-muted">{t("rateSub")}</small></span></a>}
      </div>
    </div>
  );
}

export function Track({ initialNumber }: { initialNumber: string }) {
  const { lang, t } = useT();
  const shop = useShop(); const myOrders = useCart((s) => s.myOrders);
  const [n, setN] = useState(initialNumber), [p, setP] = useState(""), [query, setQuery] = useState<[string, string] | null>(null);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- syncing with the browser (URL / carousel)
  useEffect(() => { if (initialNumber) { const mine = useShop.getState().orders.find((o) => o.number === initialNumber && myOrders.includes(o.id)); if (mine) { setP(mine.customer.phone); setQuery([initialNumber, mine.customer.phone]); } } }, [initialNumber, myOrders]);
  const [o, loaded] = useLiveOrder(async () => (query ? shop.trackOrder(query[0], query[1]) : null), [query?.join("|")]);
  useEffect(() => { if (query && loaded && !o) toast.error(t("notFound"), { duration: 6000 }); }, [query, loaded, o]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="mx-auto max-w-3xl px-4">
      <h1 className="my-5 text-3xl font-extrabold">{t("trackTitle")}</h1>
      <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); setQuery([n, p]); }} data-testid="track-form">
        <input value={n} onChange={(e) => setN(e.target.value)} required placeholder={`${t("orderNo")} (MS-1001)`} className="min-w-40 flex-1 rounded-xl border-[1.5px] border-line bg-white px-3.5 py-2.5" name="n" />
        <input value={p} onChange={(e) => setP(e.target.value)} required placeholder={t("phone")} inputMode="tel" dir="ltr" className="min-w-40 flex-1 rounded-xl border-[1.5px] border-line bg-white px-3.5 py-2.5" name="p" />
        <button className="rounded-full bg-brand-600 px-6 font-bold text-white">{t("find")}</button></form>
      {o && (<div className="my-4 rounded-2xl bg-white p-4 shadow-card"><p><b>{o.number}</b> · {fmtDate(o.createdAt, lang)}</p><Timeline o={o} />
        <p className="flex items-center gap-1.5 text-sm text-muted"><RefreshCw className="size-4" />{t("autoNote")}</p><p className="mt-2">{t("total")}: <b>{money(o.total, lang)}</b></p></div>)}
    </div>
  );
}

export function Account() {
  const { lang, t } = useT(); const orders = useShop((s) => s.orders), products = useShop((s) => s.products);
  const { myOrders, setQty } = useCart(); const mine = myOrders.map((id) => orders.find((o) => o.id === id)).filter(Boolean) as Order[];
  const qtyOf = useCart((s) => s.qtyOf);
  return (
    <div className="mx-auto max-w-3xl px-4"><h1 className="my-5 text-3xl font-extrabold">{t("myOrders")}</h1>
      {mine.length ? mine.map((o) => (
        <div key={o.id} className="my-3 grid grid-cols-[1fr_auto_auto] items-center gap-3 rounded-2xl bg-white p-4 shadow-card">
          <div><b className="font-mono">{o.number}</b><small className="block text-muted">{fmtDate(o.createdAt, lang)} · {o.lines.length} {t("items")}</small></div>
          <span className="rounded-full bg-sand px-3 py-1 text-sm font-bold text-brand-700">{t(`st_${o.status}` as "st_new")}</span><b>{money(o.total, lang)}</b>
          <div className="col-span-3 flex justify-end gap-2"><Link href={`/${lang}/order/?id=${o.id}`} className="rounded-full border border-brand-600 px-4 py-1.5 text-sm font-bold text-brand-700">{t("view")}</Link>
            <button onClick={() => { for (const l of o.lines) { const p = products.find((x) => x.id === l.id); if (p && p.active && p.stock > 0) setQty(p, l.variant, qtyOf(p.id, l.variant) + l.qty); } toast.success(t("added")); }}
              className="rounded-full bg-brand-600 px-4 py-1.5 text-sm font-bold text-white">{t("orderAgain")}</button></div>
        </div>)) : (<Empty emoji="🧾" title={t("myOrdersHint")}><Link href={`/${lang}/track/`} className="rounded-full bg-brand-600 px-6 py-2.5 font-bold text-white">{t("track")}</Link></Empty>)}
      <Link href={`/${lang}/favourites/`} className="my-4 inline-flex rounded-full border border-brand-600 px-5 py-2 font-bold text-brand-700">♡ {t("favourites")}</Link>
    </div>
  );
}

export function Favourites() {
  const { lang, t } = useT(); const products = useShop((s) => s.products);
  const { wish, setQty, qtyOf } = useCart(); const list = wish.map((id) => products.find((p) => p.id === id && p.active)).filter(Boolean) as typeof products;
  return (<div className="mx-auto max-w-[1280px] px-4">
    <div className="my-5 flex flex-wrap items-center gap-3"><h1 className="text-3xl font-extrabold">♡ {t("favourites")}</h1>
      {list.length > 0 && <button data-testid="add-all" onClick={() => { let n = 0; for (const p of list) { const v = p.variants[0]?.id || null; if (p.stock > 0 && !p.age18 && !qtyOf(p.id, v)) { setQty(p, v, 1); n++; } } toast.success(n ? t("added") : t("inCart")); }}
        className="ms-auto rounded-full bg-brand-600 px-5 py-2.5 font-bold text-white">{t("addAll")}</button>}</div>
    {list.length ? <ProductGrid list={list} /> : <Empty emoji="♡" title={t("emptyWish")}><Link href={`/${lang}/`} className="rounded-full bg-brand-600 px-6 py-2.5 font-bold text-white">{t("startShopping")}</Link></Empty>}
  </div>);
}

export function Stores() {
  const { t, L } = useT(); const s = useShop((x) => x.settings);
  return (<div className="mx-auto max-w-4xl px-4"><h1 className="my-5 text-3xl font-extrabold">{t("visit")}</h1>
    <div className="rounded-2xl bg-white p-6 text-center shadow-card" data-testid="store-card">
      <img src={asset("img/logo-240.webp")} alt="Masaarna Supermarket logo" width={120} height={120} className="mx-auto mb-2 rounded-full shadow-card" />
      <h2 className="text-2xl font-extrabold">{L(s.storeName)}</h2><p className="mt-2">📍 {L(s.address)}</p><p>🕒 {t("hours")}: {L(s.hours)}</p>
      <div className="my-5 flex flex-wrap justify-center gap-2.5">
        <a className="rounded-full bg-brand-600 px-5 py-2.5 font-bold text-white" href={`tel:${s.phone.replace(/\s/g, "")}`}>📞 {t("call")}</a>
        <a className="rounded-full border-[1.5px] border-brand-600 px-5 py-2.5 font-bold text-brand-700" href={s.mapUrl} target="_blank" rel="noopener">📍 {t("directions")}</a>
        <a className="rounded-full bg-accent px-5 py-2.5 font-bold text-white" href={s.talabatUrl} target="_blank" rel="noopener">{t("orderTalabat")}</a></div>
      <QrRow />
    </div></div>);
}

/** Online card payment state on the order page: checks with the provider after returning, "Pay now" to retry (D-50). */
function PayBox({ o }: { o: Order }) {
  const { t } = useT(); const shop = useShop();
  const online = o.payment === "ziina" || o.payment === "network";
  const [paid, setPaid] = useState(!!o.paid), [busy, setBusy] = useState(false);
  useEffect(() => { if (!online || o.paid || !shop.live) return; let n = 0, stop = false;
    const tick = async () => { if (stop) return; if (await shop.checkPayment(o.id)) { setPaid(true); toast.success(t("paidOk")); return; } if (++n < 6) setTimeout(tick, 4000); };
    void tick(); return () => { stop = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- once per order
  }, [o.id]);
  if (!online) return null;
  if (paid || o.paid) return <p className="mx-auto mt-3 w-fit rounded-full bg-brand-50 px-4 py-2 font-bold text-good" data-testid="paid-ok">✓ {t("paidOk")}</p>;
  return (<div className="mx-auto mt-3 grid max-w-sm gap-2 rounded-2xl bg-[#fff4e5] p-3" data-testid="pay-box"><b className="text-warn">{t("payWaiting")}</b>
    <button disabled={busy} className="rounded-full bg-brand-600 px-5 py-2.5 font-extrabold text-white disabled:opacity-60" data-testid="pay-now"
      onClick={async () => { setBusy(true); try { window.location.assign(await shop.startPayment(o.id, o.payment as "ziina" | "network")); } catch (e) { toast.error(String((e as Error).message) === "DEMO" ? t("payDemo") : t("payFailed"), { duration: 8000 }); setBusy(false); } }}>{t("payNow")}</button></div>);
}
