"use client";
import { Fragment, useMemo, useState } from "react";
import { BellRing, ExternalLink, Pencil, Printer, ReceiptText, Zap } from "lucide-react";
import { toast } from "sonner";
import { useShop } from "@/lib/store";
import { nextStep, flowFor } from "@/lib/automation";
import type { Order, OrderAddress, OrderStatus } from "@/lib/types";
import { cn, fmtDate, fmtSlot, fmtTime, money, pickT, waLink } from "./util";
import { COUNTRIES, addressLine, addressRows, mapsLink, normPhone, validPhone } from "@/lib/util";
import { AR } from "./i18n";
import { printInvoice } from "./invoice";
import { ProductModal } from "./product-form";
import { SITE_URL } from "./pages-website";
import { Btn, Kpi, Modal, Panel, StatusPill, ST_LABEL, Table, Tag, inputCls, useAdmin, useConfirm } from "./kit";
import { ProductImage } from "../shop/bits";
import { ExportList } from "./excel";
import { useExpiring } from "./offers";
import { AlertSettings } from "./order-alerts";
import { OrdersFiltered, useStatusChange } from "./orders-page";
import { CopyButton } from "@/components/ui/moments";
import { customersDef, logDef } from "./excel-defs";

Object.assign(AR, { "Receipt 80 mm": "إيصال 80 مم", "Allow pop-ups to print": "اسمح بالنوافذ المنبثقة للطباعة", "UAE number for the driver": "رقم إماراتي للسائق", "Edit details": "عدّل البيانات", "Edit customer and address": "تعديل العميل والعنوان", "Area": "المنطقة", "Villa or house": "فيلا أو بيت", "Flat": "شقة", "Building": "البناية", "Floor": "الطابق", "Flat number": "رقم الشقة", "Villa or house number": "رقم الفيلا أو البيت", "Street": "الشارع", "Something nearby": "علامة قريبة", "Customer note": "ملاحظة العميل", "Country": "الدولة", "Another country": "دولة أخرى",
  "The phone number is not right for this country": "رقم الهاتف لا يطابق هذه الدولة", "Changing the area does not change the delivery fee of this order.": "تغيير المنطقة لا يغيّر رسم التوصيل لهذا الطلب.", "Write the name": "اكتب الاسم", "Deleted product": "منتج محذوف", "Weekly flyer": "نشرة الأسبوع",
  "Open this cancelled order again? Its items are taken from the stock again.": "فتح هذا الطلب الملغي من جديد؟ تُخصم أصنافه من المخزون مرة أخرى.", "This order is completed. Change it back?": "هذا الطلب مكتمل. إرجاعه إلى حالة سابقة؟", "Not enough stock to open it again:": "المخزون لا يكفي لفتحه من جديد:", "Raise its quantity first.": "ارفع كميته أولاً.",
  "The database still locks cancelled orders. The update 2027-01-02-reopen-orders.sql must be run first.": "قاعدة البيانات ما زالت تقفل الطلبات الملغاة. يجب تشغيل التحديث 2027-01-02-reopen-orders.sql أولاً." });
const PAY: Record<string, string> = { cod: "Cash / card on delivery", ziina: "Ziina", network: "Network International", tabby: "Tabby", tamara: "Tamara" };

export function OrdersTable({ list, onOpen }: { list: Order[]; onOpen: (o: Order) => void }) {
  const { lang, A } = useAdmin(); const s = useShop((x) => x.settings);
  if (!list.length) return <p className="text-muted">{A("No orders yet. Place one from the shop to test.")}</p>;
  return (<Table><thead><tr><th>{A("Order")}</th><th>{A("Customer")}</th><th>{A("Slot")}</th><th>{A("Total")}</th><th>{A("Status")}</th><th>{A("Phenix")}</th></tr></thead>
    <tbody>{list.map((o) => { const n = nextStep(o, s); return (
      <tr key={o.id} onClick={() => onOpen(o)} className="cursor-pointer hover:bg-cream" data-testid="order-row">
        <td><b className="font-mono">{o.number}</b><br /><small className="text-muted">{fmtDate(o.createdAt, lang)}</small></td>
        <td>{o.customer.name}<br /><small className="text-muted"><bdi>{o.customer.phone}</bdi></small></td>
        <td>{o.method === "pickup" ? "🏪 " : "🚚 "}{fmtSlot(o.slot, lang)}</td>
        <td>{money(o.total, lang)}<br /><small className="text-muted">{A(PAY[o.payment] || o.payment)}</small></td>
        <td><StatusPill s={o.status} />{n && <small className="mt-0.5 block text-muted">⚡ {A(ST_LABEL[n[0]])} {fmtTime(n[1], lang)}</small>}</td>
        <td data-testid="phenix-cell">{o.status === "cancelled" ? "—" : o.inPhenix ? <Tag tone="good">✓</Tag> : <Tag tone="warn">{A("To enter")}</Tag>}</td></tr>); })}</tbody></Table>);
}

export function OrderModal({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { lang, A, can } = useAdmin(); const shop = useShop(); const s = shop.settings;
  const o = shop.orders.find((x) => x.id === id) || null;
  const [note, setNote] = useState<string | null>(null); const [ask, confirmUi] = useConfirm(); const [change, changeUi] = useStatusChange(); const [ec, setEc] = useState(false), [pid, setPid] = useState("");
  if (!o) return null;
  const n = nextStep(o, s), edit = can("orders.status"), print = (size: "a4" | "80") => { if (!printInvoice(o, s, size)) toast.error(A("Allow pop-ups to print"), { duration: 6000 }); };
  return (<Modal open={!!o} onClose={() => { setNote(null); onClose(); }} title={`${A("Order")} ${o.number}`}
    footer={<><Btn variant="ghost" onClick={() => print("80")} data-testid="print-80"><ReceiptText className="size-4" />{A("Receipt 80 mm")}</Btn><Btn variant="ghost" onClick={() => print("a4")} data-testid="print-a4"><Printer className="size-4" />{A(s.trn ? "Print VAT invoice" : "Print invoice")}</Btn>
      <Btn onClick={async () => { await shop.updateOrder(o.id, { staffNote: note ?? o.staffNote ?? "" }); toast.success(A("Saved")); }}>{A("Save note")}</Btn></>}>
    <div className="grid gap-4 sm:grid-cols-2">
      <div><h4 className="font-bold">{A("Customer")}</h4><p>{o.customer.name}<br /><a href={`tel:${o.customer.phone}`} dir="ltr" className="font-bold text-brand-700 underline">{o.customer.phone}</a>{o.customer.phone2 && <><br /><small className="text-muted">{A("UAE number for the driver")}</small> <a href={`tel:${o.customer.phone2}`} dir="ltr" className="font-bold text-brand-700 underline">{o.customer.phone2}</a></>}{o.customer.email && <><br />{o.customer.email}</>}</p>
        <a className="mt-2 inline-flex rounded-full bg-[#1f9d55] px-4 py-1.5 text-sm font-bold text-white" target="_blank" rel="noopener" href={waLink(o.customer.phone, `Masaarna ${o.number}: ${ST_LABEL[o.status]}`)}>{A("WhatsApp customer")}</a>{edit && <Btn variant="ghost" className="ms-2 mt-2" onClick={() => setEc(true)} data-testid="edit-customer"><Pencil className="size-4" />{A("Edit details")}</Btn>}</div>
      <div><h4 className="font-bold">{A(o.method === "pickup" ? "Pickup" : "Delivery")}</h4>
        {o.address && <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5" data-testid="addr-rows"><dt className="text-sm text-muted">{A("Area")}</dt><dd className="font-semibold">{pickT(lang, o.address.zoneName)}</dd>{addressRows(o.address).map((r) => <Fragment key={r.en}><dt className="text-sm text-muted">{lang === "ar" ? r.ar : r.en}</dt><dd className="font-semibold"><bdi>{r.v}</bdi></dd></Fragment>)}</dl>}
        <p>{o.address ? <>{o.address.notes && <i>{o.address.notes}</i>}
          {o.address.lat != null && o.address.lng != null && <>{o.address.notes && <br />}<a href={mapsLink(o.address.lat, o.address.lng)} target="_blank" rel="noopener" className="font-bold text-accent underline" data-testid="order-map">📍 {A("Open location in Google Maps")}</a>{o.address.km != null && <small className="text-muted"> · {o.address.km} km</small>}</>}</> : A("Customer collects from store")}<br /><b>{fmtSlot(o.slot, lang)}</b></p>
        <p className="mt-1"><span>{A("Payment:")}</span> <b>{A(PAY[o.payment] || o.payment)}</b><br /><span>{A("Placed:")}</span> {fmtDate(o.createdAt, lang)}</p></div>
    </div>
    <Table className="my-3"><thead><tr><th>{A("Item")}</th><th>{A("Qty")}</th><th>{A("Price")}</th><th>{A("Total")}</th></tr></thead>
      <tbody>{o.lines.map((l, i) => <tr key={i} className={l.missing ? "text-muted line-through" : ""} data-testid="oline"><td><ItemLink id={l.id} name={pickT(lang, l.name)} onOpen={setPid} />{l.vlabel ? ` (${pickT(lang, l.vlabel)})` : ""}
          {l.missing ? <Tag tone="bad">{A("Not available")}</Tag> : can("orders.status") && !["done", "cancelled"].includes(o.status) &&
            <button className="ms-2 text-xs font-bold text-bad underline" data-testid="mark-missing" onClick={async () => { if (await ask("Mark this item as not available? Stock goes back and the total is recalculated.")) { await shop.markMissing(o.id, i); toast.success(A("Saved")); } }}>{A("Not available")}</button>}</td>
          <td>{l.qty}</td><td>{money(l.price, lang)}</td><td>{l.missing ? "—" : money(l.price * l.qty, lang)}</td></tr>)}
        <tr><td colSpan={3}><b>{A("Subtotal")}</b></td><td>{money(o.subtotal, lang)}</td></tr>
        {o.discount > 0 && <tr><td colSpan={3}>{A("Discount")} {o.coupon}</td><td>−{money(o.discount, lang)}</td></tr>}
        <tr><td colSpan={3}>{A("Delivery")}</td><td>{money(o.delivery, lang)}</td></tr>
        <tr><td colSpan={3}><b>{A("Total")}</b>{o.vat > 0 && <> ({lang === "ar" ? "شامل الضريبة" : "incl. VAT"} {money(o.vat, lang)})</>}</td><td><b>{money(o.total, lang)}</b></td></tr></tbody></Table>
    {o.lines.some((l) => l.missing) && <a className="mb-3 inline-flex rounded-full bg-[#1f9d55] px-4 py-1.5 text-sm font-bold text-white" target="_blank" rel="noopener" data-testid="wa-missing"
      href={waLink(o.customer.phone, `Masaarna ${o.number}: ${o.lines.filter((l) => l.missing).map((l) => pickT(o.lang, l.name)).join(", ")} ${o.lang === "ar" ? "غير متوفر حالياً، تم خصمه من الفاتورة. المجموع الجديد" : "is not available now and was removed. New total"} ${money(o.total, o.lang)}`)}>{A("Tell customer on WhatsApp")}</a>}
    <label className="mb-3 flex items-center gap-2 rounded-xl border border-line p-2.5 text-sm font-bold" data-testid="in-phenix">
      <input type="checkbox" className="size-[18px] accent-brand-600" disabled={!can("orders.status") || o.status === "cancelled"} checked={!!o.inPhenix}
        onChange={async (e) => { await shop.updateOrder(o.id, { inPhenix: e.target.checked }, e.target.checked ? "entered in Phenix" : "not in Phenix"); toast.success(A("Saved")); }} />
      {A("Entered in Phenix (stock taken from the POS)")}</label>
    <AutoPanel key={o.phenixInvoice || ""} o={o} />
    <h4 className="font-bold">{A("Status")}</h4>
    <div className="my-2 flex flex-wrap gap-1.5">{[...flowFor(o), "cancelled" as OrderStatus].map((st) => (
      <button key={st} disabled={!can("orders.status")} onClick={() => void change(o, st)} data-testid={`set-${st}`}
        className={cn("rounded-full border px-3 py-1 text-sm font-bold disabled:opacity-50", o.status === st ? "border-brand-600 bg-brand-600 text-white" : "border-line bg-white")}>{A(ST_LABEL[st])}</button>))}</div>
    {n && <p className="flex items-center gap-1.5 text-sm text-muted"><Zap className="size-4 text-accent" />{A("Next automatic step")}: <b>{A(ST_LABEL[n[0]])}</b> · {fmtDate(n[1], lang)}</p>}
    <label className="mt-3 grid gap-1"><span className="text-sm font-semibold">{A("Staff note")}</span><textarea rows={2} className={inputCls} value={note ?? o.staffNote ?? ""} onChange={(e) => setNote(e.target.value)} /></label>
    <h4 className="mt-3 font-bold">{A("History")}</h4>
    <ul className="list-disc ps-5 text-sm text-muted" data-testid="history">{o.history.map((h, i) => <li key={i}>{fmtDate(h.at, lang)}: <b>{A(ST_LABEL[h.status])}</b>{h.note && <Tag>{A(h.note)}</Tag>}</li>)}</ul>
    {confirmUi}{changeUi}{ec && <EditCustomer o={o} onClose={() => setEc(false)} />}{pid && <ProductModal p={shop.products.find((p) => p.id === pid) || null} onClose={() => setPid("")} />}
  </Modal>);
}
/** product name in an order: opens the product to edit it; the small arrow opens it on the website */
function ItemLink({ id, name, onOpen }: { id: string; name: string; onOpen: (id: string) => void }) {
  const { lang, A, can } = useAdmin(); const p = useShop((s) => s.products.find((x) => x.id === id)), site = `${SITE_URL}/${lang === "en" ? "en/" : ""}`;
  if (id.startsWith("flyer:")) return <><a href="#offers" className="font-semibold text-brand-700 underline" data-testid="item-link" onClick={() => { try { sessionStorage.setItem("ms_offers_tab", "flyer"); } catch { /* blocked */ } }}>{name}</a> <Tag>{A("Weekly flyer")}</Tag></>;
  if (!p) return <>{name} <Tag tone="warn">{A("Deleted product")}</Tag></>;
  return (<span className="inline-flex items-center gap-2 align-middle"><ProductImage p={p} size="xs" className="size-10 rounded-lg" /><span>{can("products.edit") ? <button type="button" className="text-start font-semibold text-brand-700 underline" onClick={() => onOpen(id)} data-testid="item-link">{name}</button> : name}
    <small className="block text-muted">{p.code && <><bdi>{p.code}</bdi>{" · "}</>}{A("Stock")}: {p.stock}</small></span>{p.active && <a href={`${site}product?id=${encodeURIComponent(id)}`} target="_blank" rel="noopener" className="grid size-9 place-items-center rounded-lg hover:bg-cream" aria-label={A("See it on the website")} title={A("See it on the website")}><ExternalLink className="size-4" /></a>}</span>);
}

/** correct what the customer typed: name, phone (any country) and the address, one part per box */
function EditCustomer({ o, onClose }: { o: Order; onClose: () => void }) {
  const { lang, A } = useAdmin(); const shop = useShop(); const cc0 = [...COUNTRIES].sort((a, b) => b[0].length - a[0].length).find(([c]) => o.customer.phone.startsWith(c))?.[0] ?? "", num = (cc: string, x: string) => (cc ? normPhone(cc, x) : "+" + x.replace(/\D/g, "")), okNum = (cc: string, x: string) => (cc ? validPhone(cc, x) : /^\+\d{8,15}$/.test(num(cc, x)));
  const a = o.address, old = a && addressRows(a)[0]?.en === "Address" ? a.building : "";
  const [v, setV] = useState({ name: o.customer.name, cc: cc0, phone: cc0 ? o.customer.phone.replace(cc0, "") : o.customer.phone, phone2: o.customer.phone2 || "", kind: a?.kind || "villa", street: a?.street || old, house: a?.house || "", bldg: a?.bldg || "", floor: a?.floor || "", flat: a?.flat || "", landmark: a?.landmark || "", notes: a?.notes || "", zone: a?.zone || "" }), [busy, setBusy] = useState(false);
  const set = (k: keyof typeof v, x: string) => setV((s) => ({ ...s, [k]: x })), box = (k: keyof typeof v, l: string, ltr = false) => (<label className="grid gap-1"><span className="text-sm font-semibold">{A(l)}</span><input className={inputCls} dir={ltr ? "ltr" : "auto"} value={v[k]} onChange={(e) => set(k, e.target.value)} data-testid={`ec-${k}`} maxLength={160} /></label>);
  const save = async () => {
    if (v.name.trim().length < 2) return void toast.error(A("Write the name")); if (!okNum(v.cc, v.phone) && num(v.cc, v.phone) !== o.customer.phone) return void toast.error(A("The phone number is not right for this country"), { duration: 6000 });
    const z = shop.zones.find((x) => x.id === v.zone), flat = v.kind === "flat"; let address = a;
    if (a) { const n: OrderAddress = { ...a, kind: flat ? "flat" : "villa", street: v.street.trim(), house: flat ? "" : v.house.trim(), bldg: flat ? v.bldg.trim() : "", floor: flat ? v.floor.trim() : "", flat: flat ? v.flat.trim() : "", landmark: v.landmark.trim(), notes: v.notes.trim(), ...(z ? { zone: z.id, zoneName: z.name } : {}) }; n.building = addressLine({ ...n, building: "" }, o.lang) || a.building; address = n; }
    setBusy(true); try { await shop.updateOrder(o.id, { customer: { ...o.customer, name: v.name.trim(), phone: num(v.cc, v.phone), country: v.cc, phone2: v.phone2.trim() || undefined }, address }, "customer details"); toast.success(A("Saved")); onClose(); } catch (e) { toast.error(String((e as Error).message || e), { duration: 8000 }); } setBusy(false);
  };
  return (<Modal open wide={false} onClose={onClose} title="Edit customer and address" footer={<><Btn variant="ghost" onClick={onClose}>{A("Cancel")}</Btn><Btn disabled={busy} onClick={() => void save()} data-testid="ec-save">{A("Save")}</Btn></>}>
    <div className="grid gap-3">{box("name", "Name")}<div className="grid gap-1"><span className="text-sm font-semibold">{A("Mobile")}</span><div className="grid grid-cols-[minmax(0,10rem)_1fr] gap-2" dir="ltr"><select className={inputCls} value={v.cc} onChange={(e) => set("cc", e.target.value)} aria-label={A("Country")} data-testid="ec-cc">{COUNTRIES.map(([c, , en, ar]) => <option key={c} value={c}>{c} {lang === "ar" ? ar : en}</option>)}<option value="">{A("Another country")}</option></select><input className={inputCls} value={v.phone} onChange={(e) => set("phone", e.target.value)} type="tel" data-testid="ec-phone" /></div></div>
      {(v.cc !== "+971" || v.phone2) && box("phone2", "UAE number for the driver", true)}
      {a && <><label className="grid gap-1"><span className="text-sm font-semibold">{A("Area")}</span><select className={inputCls} value={v.zone} onChange={(e) => set("zone", e.target.value)} data-testid="ec-zone">{!shop.zones.some((z) => z.id === v.zone) && <option value={v.zone}>{pickT(lang, a.zoneName)}</option>}{shop.zones.map((z) => <option key={z.id} value={z.id}>{pickT(lang, z.name)}</option>)}</select></label>
        <div className="flex gap-1.5" role="group">{([["villa", "Villa or house"], ["flat", "Flat"]] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={v.kind === k} onClick={() => set("kind", k)} data-testid={`ec-${k}`} className={cn("min-h-11 flex-1 rounded-xl border-2 font-semibold", v.kind === k ? "border-brand-600 bg-brand-50" : "border-line")}>{A(l)}</button>)}</div>
        {v.kind === "flat" ? <>{box("bldg", "Building")}<div className="grid grid-cols-2 gap-2">{box("floor", "Floor")}{box("flat", "Flat number")}</div></> : box("house", "Villa or house number")}{box("street", "Street")}{box("landmark", "Something nearby")}{box("notes", "Customer note")}<small className="text-muted">{A("Changing the area does not change the delivery fee of this order.")}</small></>}</div></Modal>);
}

export function Dashboard() {
  const { lang, A } = useAdmin(); const shop = useShop(); const s = shop.settings;
  const [open, setOpen] = useState<string | null>(null);
  const [now] = useState(() => Date.now()); const day = 864e5;
  const live = shop.orders.filter((o) => o.status !== "cancelled");
  const sum = (l: Order[]) => l.reduce((a, o) => a + o.total, 0);
  const today = live.filter((o) => now - o.createdAt < day), week = live.filter((o) => now - o.createdAt < 7 * day);
  const pending = shop.orders.filter((o) => ["new", "confirmed", "preparing"].includes(o.status));
  const low = shop.products.filter((p) => p.active && p.stock <= s.lowStock).sort((a, b) => a.stock - b.stock);
  const top = [...shop.products].sort((a, b) => (b.sold || 0) - (a.sold || 0)).slice(0, 6);
  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - 13 + i);
    const v = sum(live.filter((o) => o.createdAt >= d.getTime() && o.createdAt < d.getTime() + day)); return { d, v }; }), [shop.orders]); // eslint-disable-line react-hooks/exhaustive-deps
  const max = Math.max(1, ...days.map((x) => x.v));
  return (<>
    <h1 className="mb-4 text-2xl font-extrabold">{A("Dashboard")}</h1>
    <ExpiryAlert />
    <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Kpi label="Sales today" value={money(sum(today), lang)} sub={`${today.length} orders`} />
      <Kpi label="Sales, 7 days" value={money(sum(week), lang)} sub={`${week.length} orders`} />
      <Kpi label="Average basket" value={money(week.length ? sum(week) / week.length : 0, lang)} sub="last 7 days" />
      <Kpi label="To handle now" value={pending.length} sub="new / confirmed / preparing" hot={pending.length > 0} />
    </div>
    <Panel title="Revenue">
      <div className="flex h-40 items-end gap-1.5" data-testid="chart">{days.map(({ d, v }) => (
        <div key={d.getTime()} className="group relative flex flex-1 flex-col items-center gap-1">
          <div className="w-full rounded-t-md bg-brand-500 transition-all group-hover:bg-accent" style={{ height: `${(v / max) * 120 + 2}px` }} title={money(v, lang)} />
          <small className="text-[10px] text-muted">{d.getDate()}</small></div>))}</div>
      <small className="text-muted">{A("Last 14 days")}</small>
    </Panel>
    <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
      <Panel title="Latest orders"><OrdersTable list={shop.orders.slice(0, 8)} onOpen={(o) => setOpen(o.id)} /></Panel>
      <div><Panel title={`Low stock (≤ ${s.lowStock})`}>{low.length ? <Table><tbody>{low.slice(0, 8).map((p) => (<tr key={p.id}><td className="w-12"><ProductImage p={p} size="xs" className="size-9" /></td><td>{pickT(lang, p.name)}</td><td className={p.stock <= 0 ? "font-bold text-bad" : "font-bold text-warn"}>{p.stock}</td></tr>))}</tbody></Table> : <p className="text-muted">{A("All good.")}</p>}</Panel>
        <Panel title="Top sellers"><Table><tbody>{top.map((p) => (<tr key={p.id}><td className="w-12"><ProductImage p={p} size="xs" className="size-9" /></td><td>{pickT(lang, p.name)}</td><td>{A(`${p.sold || 0} sold`)}</td></tr>))}</tbody></Table></Panel></div>
    </div>
    <OrderModal id={open} onClose={() => setOpen(null)} />
  </>);
}

export function Orders() {
  const { A } = useAdmin(); const [open, setOpen] = useState<string | null>(null), [al, setAl] = useState(false);
  return (<>
    <div className="mb-3 flex flex-wrap items-center gap-2"><h1 className="me-auto text-2xl font-extrabold">{A("Orders")}</h1>
      <Btn variant="ghost" aria-expanded={al} onClick={() => setAl(!al)} data-testid="alerts-toggle"><BellRing className="size-4" />{A("New order alerts")}</Btn></div>
    {al && <AlertSettings />}
    <OrdersFiltered onOpen={setOpen} />
    <OrderModal id={open} onClose={() => setOpen(null)} />
  </>);
}

export function Customers() {
  const { lang, A } = useAdmin(); const orders = useShop((s) => s.orders);
  const all = useMemo(() => {
    const m = new Map<string, { name: string; phone: string; orders: number; spent: number; last: number }>();
    for (const o of orders) { const k = o.customer.phone.replace(/\D/g, "").slice(-9); const c = m.get(k) || { name: o.customer.name, phone: o.customer.phone, orders: 0, spent: 0, last: 0 };
      c.orders++; if (o.status !== "cancelled") c.spent += o.total; c.last = Math.max(c.last, o.createdAt); m.set(k, c); }
    return [...m.values()];
  }, [orders]);
  const [q, setQ] = useState(""), [kind, setKind] = useState("all"), [sort, setSort] = useState("last"), [now] = useState(() => Date.now());
  const list = useMemo(() => { const w = q.trim().toLowerCase(), d = w.replace(/\D/g, "").replace(/^0+/, "");
    return all.filter((c) => (!w || c.name.toLowerCase().includes(w) || (d.length > 2 && c.phone.replace(/\D/g, "").includes(d))) && (kind === "all" || (kind === "repeat" ? c.orders > 1 : kind === "once" ? c.orders === 1 : now - c.last > 30 * 864e5)))
      .sort((a, b) => (sort === "spent" ? b.spent - a.spent : sort === "orders" ? b.orders - a.orders : sort === "name" ? a.name.localeCompare(b.name) : b.last - a.last)); }, [all, q, kind, sort, now]);
  return (<><div className="mb-2 flex flex-wrap items-center gap-2"><h1 className="me-auto text-2xl font-extrabold">{A("Customers")} <small className="text-muted">{list.length}</small></h1><ExportList rows={list} label="Export this list" tag={kind === "all" ? "" : kind} testid="xl-customers" choices={[{ key: "full", label: "Excel", def: customersDef() }, { key: "csvfile", label: "CSV file", def: customersDef(), csv: true }]} /></div>
    <p className="mb-3 text-muted">{A("Everyone who ordered on the website. Made from the orders by itself.")}</p>
    <div className="mb-3 flex flex-wrap gap-2.5 rounded-2xl bg-white p-3.5 shadow-card"><input type="search" className={cn(inputCls, "h-11 min-w-52 flex-1")} placeholder={A("Name or mobile")} value={q} onChange={(e) => setQ(e.target.value)} data-testid="cu-q" />
      <select className={cn(inputCls, "h-11 w-auto")} aria-label={A("Customers")} value={kind} onChange={(e) => setKind(e.target.value)} data-testid="cu-kind"><option value="all">{A("All customers")}</option><option value="repeat">{A("Ordered more than once")}</option><option value="once">{A("Ordered once")}</option><option value="away">{A("No order for 30 days")}</option></select>
      <select className={cn(inputCls, "h-11 w-auto")} aria-label={A("Sort")} value={sort} onChange={(e) => setSort(e.target.value)} data-testid="cu-sort"><option value="last">{A("Last order first")}</option><option value="spent">{A("Spent most")}</option><option value="orders">{A("Most orders")}</option><option value="name">{A("Name")}</option></select></div>
    <Panel>{list.length ? <Table><thead><tr><th>{A("Name")}</th><th>{A("Mobile")}</th><th>{A("Orders")}</th><th>{A("Spent")}</th><th>{A("Last order")}</th><th /></tr></thead>
      <tbody>{list.map((c) => (<tr key={c.phone}><td>{c.name}</td><td><bdi>{c.phone}</bdi></td><td>{c.orders}</td><td>{money(c.spent, lang)}</td><td>{fmtDate(c.last, lang)}</td>
        <td><a className="font-bold text-[#1f9d55] underline" target="_blank" rel="noopener" href={waLink(c.phone)}>{A("WhatsApp")}</a></td></tr>))}</tbody></Table> : <p className="text-muted">{A(all.length ? "No customer matches." : "No customers yet.")}</p>}</Panel></>);
}

export function Log() {
  const { lang, A } = useAdmin(); const log = useShop((s) => s.log); const [q, setQ] = useState("");
  const list = log.filter((l) => !q || `${l.who} ${l.action} ${l.detail}`.toLowerCase().includes(q.toLowerCase()));
  return (<><div className="mb-3 flex flex-wrap items-center gap-2"><h1 className="me-auto text-2xl font-extrabold">{A("Activity log")}</h1><ExportList rows={list} label="Export this list" testid="xl-log" choices={[{ key: "full", label: "Excel", def: logDef() }]} /></div>
    <input className={cn(inputCls, "mb-3 max-w-md")} placeholder={A("Search")} value={q} onChange={(e) => setQ(e.target.value)} />
    <Panel><Table><thead><tr><th>{A("When")}</th><th>{A("Who")}</th><th>{A("Action")}</th><th>{A("Detail")}</th></tr></thead>
      <tbody>{list.slice(0, 300).map((l, i) => <tr key={i}><td>{fmtDate(l.at, lang)}</td><td>{l.who}</td><td className="font-mono">{l.action}</td><td>{l.detail}</td></tr>)}
        {!list.length && <tr><td colSpan={4} className="text-muted">{A("Nothing yet.")}</td></tr>}</tbody></Table></Panel></>);
}

/** No-click flow (D-49): Phenix invoice no. → Preparing · driver link → Out / Delivered · paid → Completed. */
function AutoPanel({ o }: { o: Order }) {
  const { lang, A, can } = useAdmin(); const shop = useShop(); const s = shop.settings;
  const [inv, setInv] = useState(o.phenixInvoice || ""), [rec, setRec] = useState("");
  const closed = o.status === "cancelled" || o.status === "done", edit = can("orders.status") && !closed;
  const base = typeof location !== "undefined" ? location.href.split("/admin")[0].replace(/\/(ar|en)$/, "") : "";
  const link = o.driverToken ? `${base}/${o.lang || "ar"}/driver/?o=${o.id}&t=${o.driverToken}` : "";
  const msg = `Masaarna ${o.number} · ${o.customer.name} · ${o.customer.phone2 || o.customer.phone} · ${o.address ? `${pickT(o.lang, o.address.zoneName)}, ${addressLine(o.address, o.lang)}` : ""}\n${link}`;
  return (<div className="mb-3 grid gap-2 rounded-xl border border-line bg-cream/60 p-3" data-testid="auto-panel">
    <b className="flex items-center gap-1.5 text-sm"><Zap className="size-4 text-accent" />{A("Automatic flow (no clicks)")}</b>
    <div className="flex flex-wrap items-center gap-2"><span className="w-40 text-sm">{A("Phenix invoice no.")}</span>
      <input className={cn(inputCls, "max-w-[180px]")} value={inv} onChange={(e) => setInv(e.target.value)} disabled={!can("orders.status") || o.status === "cancelled"} data-testid="phenix-invoice" dir="ltr" />
      <Btn variant="ghost" disabled={!can("orders.status") || o.status === "cancelled" || !inv.trim() || inv.trim() === o.phenixInvoice} data-testid="save-invoice"
        onClick={async () => { await shop.updateOrder(o.id, { phenixInvoice: inv.trim(), inPhenix: true }, "Phenix #" + inv.trim()); toast.success(A("Saved")); }}>{A("Save")}</Btn>
      <small className="text-muted">{A("→ Preparing")}</small></div>
    <div className="flex flex-wrap items-center gap-2"><span className="w-40 text-sm">{A("Payment")}</span>
      {o.paid ? <Tag tone="good" >✓ {A("Paid")} · {o.paid.by}{o.paid.ref ? ` #${o.paid.ref}` : ""}{o.paid.amount != null ? ` · ${money(o.paid.amount, lang)}` : ""}</Tag>
        : <><input className={cn(inputCls, "max-w-[180px]")} placeholder={A("Receipt no.")} value={rec} onChange={(e) => setRec(e.target.value)} disabled={!edit} data-testid="receipt-no" dir="ltr" />
          <Btn variant="ghost" disabled={!edit || !rec.trim()} data-testid="mark-paid" onClick={async () => { await shop.updateOrder(o.id, { paid: { at: Date.now(), by: "receipt", ref: rec.trim(), amount: o.total } }, "paid #" + rec.trim()); toast.success(A("Saved")); }}>{A("Mark paid")}</Btn>
          <small className="text-muted">{A(o.method === "pickup" ? "→ Completed, once the invoice number is entered" : "→ Completed after delivery and the invoice number")}</small></>}</div>
    {o.method === "delivery" && link && <div className="flex flex-wrap items-center gap-2"><span className="w-40 text-sm">{A("Driver link")}</span>
      <a className="inline-flex rounded-full bg-[#1f9d55] px-3 py-1.5 text-sm font-bold text-white" target="_blank" rel="noopener" data-testid="driver-wa"
        href={s.driverPhone ? waLink(s.driverPhone, msg) : `https://wa.me/?text=${encodeURIComponent(msg)}`}>{A("Send to driver (WhatsApp)")}</a>
      <CopyButton text={link} testid="driver-copy" label={A("Copy link")} done={A("Link copied")} />
      <small className="text-muted">{o.deliveredAt ? `✓ ${A("Delivered")}` : o.pickedAt ? `🚚 ${A("On the way")}` : ""}</small></div>}
  </div>);
}

/** ADMIN ONLY: items close to expiry that need an OK (Offers → Expiring soon). Shown to staff who edit products. */
function ExpiryAlert() {
  const { A, can } = useAdmin(); const rows = useExpiring(); if (!can("products.edit")) return null;
  const due = rows.filter((r) => r.days >= 0 && !r.b.offered).length, gone = rows.filter((r) => r.days < 0).length;
  if (!due && !gone) return null;
  return (<a href="#offers" onClick={() => { try { sessionStorage.setItem("ms_offers_tab", "expiry"); } catch { /* blocked */ } }} data-testid="dash-expiry"
    className="mb-4 flex items-center gap-3 rounded-2xl border-[1.5px] border-warn/50 bg-[#fff8e6] p-3.5 font-bold text-ink hover:bg-[#fff1cc]">
    <span className="text-2xl" aria-hidden>⏳</span><span className="flex-1">{due > 0 && <>{due} {A("items close to expiry need your OK")}</>}{due > 0 && gone > 0 && " · "}{gone > 0 && <span className="text-bad">{gone} {A("expired: take off the shelf")}</span>}</span>
    <small className="text-brand-700 underline">{A("Open")}</small></a>);
}
