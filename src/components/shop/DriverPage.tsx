"use client";
// Driver link page (D-49): /driver/?o=<order id>&t=<secret>. No login. Two taps move the order:
// "Picked up – on the way" → Out for delivery; "Delivered" (+ cash collected) → Completed when paid.
import { useEffect, useState } from "react";
import { CheckCircle2, MapPin, Navigation, Phone, Truck } from "lucide-react";
import { toast } from "sonner";
import { useT } from "../Providers";
import { useShop, type DriverView } from "@/lib/store";
import { addressRows, cn, mapsLink, money } from "@/lib/util";

const W = {
  title: ["Delivery", "التوصيل"], bad: ["This link is not valid or the order was removed.", "هذا الرابط غير صالح أو تم حذف الطلب."], loading: ["Loading…", "جارٍ التحميل…"],
  customer: ["Customer", "العميل"], call: ["Call", "اتصال"], map: ["Open in Google Maps", "افتح في خرائط جوجل"], items: ["Items", "المنتجات"],
  collect: ["Collect cash", "تحصيل نقداً"], paidOnline: ["Already paid", "مدفوع مسبقاً"], picked: ["Picked up – on the way", "استلمت الطلب – في الطريق"],
  delivered: ["Delivered", "تم التسليم"], cashGot: ["Cash collected", "تم تحصيل المبلغ"], done: ["Order completed. Thank you!", "تم إكمال الطلب. شكراً!"],
  onWay: ["On the way", "في الطريق"], closed: ["This order is already closed.", "هذا الطلب مغلق."], pickup: ["Customer collects from the shop", "العميل يستلم من المتجر"],
} as const;

export function DriverPage({ id, token }: { id: string; token: string }) {
  const { lang, L } = useT(); const w = (k: keyof typeof W) => W[k][lang === "ar" ? 1 : 0];
  const driverOrder = useShop((s) => s.driverOrder), driverAction = useShop((s) => s.driverAction), ready = useShop((s) => s.ready);
  const [o, setO] = useState<DriverView | null | undefined>(undefined), [busy, setBusy] = useState(false), [cash, setCash] = useState(true);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- load once the shop data layer is ready
  useEffect(() => { if (!ready) return; driverOrder(id, token).then(setO).catch(() => setO(null)); }, [ready, id, token, driverOrder]);
  if (o === undefined) return <p className="p-8 text-center text-muted">{w("loading")}</p>;
  if (!o) return <p className="mx-auto max-w-md p-8 text-center font-bold text-bad" data-testid="driver-bad">{w("bad")}</p>;
  const owe = !o.paid && o.payment === "cod";
  const act = async (a: "picked" | "delivered") => {
    setBusy(true);
    try { setO(await driverAction(id, token, a, a === "delivered" && owe && cash ? o.total : null)); }
    catch (e) { toast.error(String((e as Error).message).includes("ORDER_CLOSED") ? w("closed") : String((e as Error).message), { duration: 6000 }); }
    setBusy(false);
  };
  const closed = o.status === "done" || o.status === "cancelled";
  return (<div className="mx-auto grid max-w-md gap-3 px-4 py-5" data-testid="driver">
    <h1 className="flex items-center gap-2 text-2xl font-extrabold"><Truck className="size-7 text-brand-600" />{w("title")} <bdi>{o.number}</bdi></h1>
    <div className="grid gap-1 rounded-2xl bg-white p-4 shadow-card">
      <small className="text-muted">{w("customer")}</small><b className="text-lg">{o.customer.name}</b>
      <a href={`tel:${o.customer.phone}`} className="mt-1 inline-flex w-fit items-center gap-2 rounded-full bg-brand-600 px-4 py-2 font-bold text-white"><Phone className="size-4" /><bdi>{o.customer.phone}</bdi></a>
    </div>
    <div className="grid gap-1 rounded-2xl bg-white p-4 shadow-card">
      {o.address ? <><b className="flex items-center gap-1.5"><MapPin className="size-4" />{L(o.address.zoneName)}</b>{addressRows(o.address).map((r) => <span key={r.en}><small className="text-muted">{lang === "ar" ? r.ar : r.en}</small> <b>{r.v}</b></span>)}{o.address.notes && <i className="text-muted">{o.address.notes}</i>}
        {o.address.lat != null && o.address.lng != null && <a href={mapsLink(o.address.lat, o.address.lng)} target="_blank" rel="noopener" className="mt-1 inline-flex w-fit items-center gap-2 rounded-full border-2 border-brand-600 px-4 py-2 font-bold text-brand-700" data-testid="driver-map"><Navigation className="size-4" />{w("map")}{o.address.km != null && <small>· {o.address.km} km</small>}</a>}</>
        : <b>{w("pickup")}</b>}
    </div>
    <details className="rounded-2xl bg-white p-4 shadow-card"><summary className="font-bold">{w("items")} ({o.lines.filter((l) => !l.missing).reduce((a, l) => a + l.qty, 0)})</summary>
      <ul className="mt-2 grid gap-1 text-sm">{o.lines.map((l, i) => <li key={i} className={cn(l.missing && "text-muted line-through")}>{l.qty} × {L(l.name)}</li>)}</ul></details>
    <div className={cn("rounded-2xl p-4 text-center text-xl font-extrabold", owe ? "bg-[#fff4e5] text-warn" : "bg-brand-50 text-good")} data-testid="driver-amount">
      {owe ? `${w("collect")}: ${money(o.total, lang)}` : `✓ ${w("paidOnline")}`}</div>
    {closed ? <p className="flex items-center justify-center gap-2 rounded-2xl bg-brand-50 p-4 text-lg font-extrabold text-good" data-testid="driver-done"><CheckCircle2 />{o.status === "done" ? w("done") : w("closed")}</p> : <>
      {!o.pickedAt && <button disabled={busy} onClick={() => act("picked")} className="min-h-14 rounded-full bg-brand-600 text-lg font-extrabold text-white disabled:opacity-60" data-testid="driver-picked">🚚 {w("picked")}</button>}
      {o.pickedAt && <p className="text-center font-bold text-brand-700">🚚 {w("onWay")}</p>}
      {owe && <label className="flex items-center justify-center gap-2 font-bold"><input type="checkbox" checked={cash} onChange={(e) => setCash(e.target.checked)} className="size-5 accent-brand-600" data-testid="driver-cash" />{w("cashGot")} ({money(o.total, lang)})</label>}
      <button disabled={busy || (owe && !cash)} onClick={() => act("delivered")} className="min-h-14 rounded-full bg-accent text-lg font-extrabold text-white disabled:opacity-50" data-testid="driver-delivered">✅ {w("delivered")}</button></>}
  </div>);
}
