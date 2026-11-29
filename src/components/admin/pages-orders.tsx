"use client";
import { useMemo, useState } from "react";
import { Printer, Zap } from "lucide-react";
import { toast } from "sonner";
import { useShop } from "@/lib/store";
import { nextStep, flowFor } from "@/lib/automation";
import type { Order, OrderStatus } from "@/lib/types";
import { asset, cn, fmtDate, fmtSlot, fmtTime, money, pickT, waLink } from "./util";
import { mapsLink } from "@/lib/util";
import { Btn, Kpi, Modal, Panel, StatusPill, ST_LABEL, Table, Tag, inputCls, useAdmin, useConfirm } from "./kit";
import { ProductImage } from "../shop/bits";
import { ExcelBar } from "./excel";
import { useExpiring } from "./offers";
import { CopyButton } from "@/components/ui/moments";
import { customersDef, ordersDef } from "./excel-defs";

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
  const [note, setNote] = useState<string | null>(null); const [ask, confirmUi] = useConfirm();
  if (!o) return null;
  const n = nextStep(o, s);
  const setStatus = async (st: OrderStatus) => {
    if (st === "cancelled" && !(await ask("Cancel this order? Stock will be put back."))) return;
    await shop.updateOrder(o.id, { status: st }, "manual"); toast.success(A("Status updated"));
  };
  return (<Modal open={!!o} onClose={() => { setNote(null); onClose(); }} title={`${A("Order")} ${o.number}`}
    footer={<><Btn variant="ghost" onClick={() => printInvoice(o, s, lang)}><Printer className="size-4" />{A(s.trn ? "Print VAT invoice" : "Print invoice")}</Btn>
      <Btn onClick={async () => { await shop.updateOrder(o.id, { staffNote: note ?? o.staffNote ?? "" }); toast.success(A("Saved")); }}>{A("Save note")}</Btn></>}>
    <div className="grid gap-4 sm:grid-cols-2">
      <div><h4 className="font-bold">{A("Customer")}</h4><p>{o.customer.name}<br /><bdi>{o.customer.phone}</bdi>{o.customer.email && <><br />{o.customer.email}</>}</p>
        <a className="mt-2 inline-flex rounded-full bg-[#1f9d55] px-4 py-1.5 text-sm font-bold text-white" target="_blank" rel="noopener" href={waLink(o.customer.phone, `Masaarna ${o.number}: ${ST_LABEL[o.status]}`)}>{A("WhatsApp customer")}</a></div>
      <div><h4 className="font-bold">{A(o.method === "pickup" ? "Pickup" : "Delivery")}</h4>
        <p>{o.address ? <>{pickT(lang, o.address.zoneName)}<br />{o.address.building}{o.address.notes && <><br /><i>{o.address.notes}</i></>}
          {o.address.lat != null && o.address.lng != null && <><br /><a href={mapsLink(o.address.lat, o.address.lng)} target="_blank" rel="noopener" className="font-bold text-accent underline" data-testid="order-map">📍 {A("Open location in Google Maps")}</a>{o.address.km != null && <small className="text-muted"> · {o.address.km} km</small>}</>}</> : A("Customer collects from store")}<br /><b>{fmtSlot(o.slot, lang)}</b></p>
        <p className="mt-1"><span>{A("Payment:")}</span> <b>{A(PAY[o.payment] || o.payment)}</b><br /><span>{A("Placed:")}</span> {fmtDate(o.createdAt, lang)}</p></div>
    </div>
    <Table className="my-3"><thead><tr><th>{A("Item")}</th><th>{A("Qty")}</th><th>{A("Price")}</th><th>{A("Total")}</th></tr></thead>
      <tbody>{o.lines.map((l, i) => <tr key={i} className={l.missing ? "text-muted line-through" : ""} data-testid="oline"><td>{pickT(lang, l.name)}{l.vlabel ? ` (${pickT(lang, l.vlabel)})` : ""}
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
    <AutoPanel o={o} />
    <h4 className="font-bold">{A("Status")}</h4>
    <div className="my-2 flex flex-wrap gap-1.5">{[...flowFor(o), "cancelled" as OrderStatus].map((st) => (
      <button key={st} disabled={!can("orders.status")} onClick={() => setStatus(st)} data-testid={`set-${st}`}
        className={cn("rounded-full border px-3 py-1 text-sm font-bold disabled:opacity-50", o.status === st ? "border-brand-600 bg-brand-600 text-white" : "border-line bg-white")}>{A(ST_LABEL[st])}</button>))}</div>
    {n && <p className="flex items-center gap-1.5 text-sm text-muted"><Zap className="size-4 text-accent" />{A("Next automatic step")}: <b>{A(ST_LABEL[n[0]])}</b> · {fmtDate(n[1], lang)}</p>}
    <label className="mt-3 grid gap-1"><span className="text-sm font-semibold">{A("Staff note")}</span><textarea rows={2} className={inputCls} value={note ?? o.staffNote ?? ""} onChange={(e) => setNote(e.target.value)} /></label>
    <h4 className="mt-3 font-bold">{A("History")}</h4>
    <ul className="list-disc ps-5 text-sm text-muted" data-testid="history">{o.history.map((h, i) => <li key={i}>{fmtDate(h.at, lang)}: <b>{A(ST_LABEL[h.status])}</b>{h.note && <Tag>{A(h.note)}</Tag>}</li>)}</ul>
    {confirmUi}
  </Modal>);
}

function printInvoice(o: Order, s: ReturnType<typeof useShop.getState>["settings"], lang: "ar" | "en") {
  const w = open("", "_blank"); if (!w) return toast.error("Allow pop-ups to print", { duration: 6000 });
  const e = (x: string) => x.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Invoice ${e(o.number)}</title><style>body{font:14px system-ui;margin:32px;color:#111}table{width:100%;border-collapse:collapse;margin:16px 0}td,th{border-bottom:1px solid #ddd;padding:6px;text-align:left}.r{text-align:right}.top{display:flex;justify-content:space-between;gap:20px}.big{font-size:26px;font-family:monospace}</style></head><body>
  <div class="top"><div><img src="${location.origin}${asset("img/logo-240.webp")}" width="80" height="80"><h1>${e(s.storeName.en)}</h1><div>${e(s.address.en)}<br>${e(s.phone)}</div></div>
  <div class="r"><h2>${s.trn ? "TAX INVOICE / فاتورة ضريبية" : "INVOICE / فاتورة"}</h2>${s.trn ? `<div>TRN: ${e(s.trn)}</div>` : ""}<div class="big">${e(o.number)}</div><div>${new Date(o.createdAt).toLocaleString("en-AE")}</div></div></div>
  <p><b>Customer:</b> ${e(o.customer.name)} · ${e(o.customer.phone)}<br>${o.address ? e(`${o.address.zoneName.en}, ${o.address.building}`) + (o.address.lat != null ? ` · ${e(mapsLink(o.address.lat, o.address.lng!))}` : "") : "Pickup"} · Slot: ${e(fmtSlot(o.slot, "en"))}</p>
  <table><tr><th>Item</th><th class="r">Qty</th><th class="r">Unit price</th><th class="r">Total</th></tr>
  ${o.lines.map((l) => `<tr><td>${e(l.name.en)} ${e(l.name.ar)}</td><td class="r">${l.qty}</td><td class="r">${l.price.toFixed(2)}</td><td class="r">${(l.price * l.qty).toFixed(2)}</td></tr>`).join("")}
  <tr><td colspan="3" class="r">Subtotal</td><td class="r">${o.subtotal.toFixed(2)}</td></tr>${o.discount ? `<tr><td colspan="3" class="r">Discount</td><td class="r">-${o.discount.toFixed(2)}</td></tr>` : ""}
  <tr><td colspan="3" class="r">Delivery</td><td class="r">${o.delivery.toFixed(2)}</td></tr>${o.vat > 0 ? `<tr><td colspan="3" class="r">VAT ${s.vatRate}% included</td><td class="r">${o.vat.toFixed(2)}</td></tr>` : ""}
  <tr><td colspan="3" class="r"><b>Total AED</b></td><td class="r"><b>${o.total.toFixed(2)}</b></td></tr></table><p>Payment: ${e(o.payment)}</p><script>onload=()=>print()<\/script></body></html>`);
  w.document.close(); void lang;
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
  const { lang, A } = useAdmin(); const orders = useShop((s) => s.orders);
  const [f, setF] = useState<"all" | OrderStatus>("all"), [q, setQ] = useState(""), [open, setOpen] = useState<string | null>(null);
  const list = orders.filter((o) => (f === "all" || o.status === f) && (!q || [o.number, o.customer.name, o.customer.phone].join(" ").toLowerCase().includes(q.toLowerCase())));
  const STS: OrderStatus[] = ["new", "confirmed", "preparing", "out", "ready", "done", "cancelled"];
  return (<>
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h1 className="text-2xl font-extrabold">{A("Orders")}</h1>
      <ExcelBar def={ordersDef(lang)} rows={orders} testid="xl-orders" /></div>
    <div className="mb-3 flex flex-wrap gap-1.5">{(["all", ...STS] as const).map((st) => (
      <button key={st} onClick={() => setF(st)} className={cn("rounded-full border px-3 py-1 text-sm font-semibold", f === st ? "border-brand-600 bg-brand-600 text-white" : "border-line bg-white")}>
        {st === "all" ? A("All") : A(ST_LABEL[st])} <i className="not-italic opacity-70">{st === "all" ? orders.length : orders.filter((o) => o.status === st).length}</i></button>))}</div>
    <input className={cn(inputCls, "mb-3 max-w-md")} placeholder={A("Search number, name, mobile…")} value={q} onChange={(e) => setQ(e.target.value)} />
    <Panel><OrdersTable list={list} onOpen={(o) => setOpen(o.id)} /></Panel>
    <OrderModal id={open} onClose={() => setOpen(null)} />
  </>);
}

export function Customers() {
  const { lang, A } = useAdmin(); const orders = useShop((s) => s.orders);
  const list = useMemo(() => {
    const m = new Map<string, { name: string; phone: string; orders: number; spent: number; last: number }>();
    for (const o of orders) { const k = o.customer.phone.replace(/\D/g, "").slice(-9); const c = m.get(k) || { name: o.customer.name, phone: o.customer.phone, orders: 0, spent: 0, last: 0 };
      c.orders++; if (o.status !== "cancelled") c.spent += o.total; c.last = Math.max(c.last, o.createdAt); m.set(k, c); }
    return [...m.values()].sort((a, b) => b.last - a.last);
  }, [orders]);
  return (<><div className="mb-2 flex flex-wrap items-center gap-2"><h1 className="me-auto text-2xl font-extrabold">{A("Customers")} <small className="text-muted">{list.length}</small></h1><ExcelBar def={customersDef()} rows={list} testid="xl-customers" /></div>
    <p className="mb-3 text-muted">{A("Built from orders. Customer accounts and groups arrive with Supabase login (Stage 5).")}</p>
    <Panel>{list.length ? <Table><thead><tr><th>{A("Name")}</th><th>{A("Mobile")}</th><th>{A("Orders")}</th><th>{A("Spent")}</th><th>{A("Last order")}</th><th /></tr></thead>
      <tbody>{list.map((c) => (<tr key={c.phone}><td>{c.name}</td><td><bdi>{c.phone}</bdi></td><td>{c.orders}</td><td>{money(c.spent, lang)}</td><td>{fmtDate(c.last, lang)}</td>
        <td><a className="font-bold text-[#1f9d55] underline" target="_blank" rel="noopener" href={waLink(c.phone)}>{A("WhatsApp")}</a></td></tr>))}</tbody></Table> : <p className="text-muted">{A("No customers yet.")}</p>}</Panel></>);
}

export function Log() {
  const { lang, A } = useAdmin(); const log = useShop((s) => s.log); const [q, setQ] = useState("");
  const list = log.filter((l) => !q || `${l.who} ${l.action} ${l.detail}`.toLowerCase().includes(q.toLowerCase()));
  return (<><h1 className="mb-3 text-2xl font-extrabold">{A("Activity log")}</h1>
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
  const msg = `Masaarna ${o.number} · ${o.customer.name} · ${o.address ? o.address.building : ""}\n${link}`;
  return (<div className="mb-3 grid gap-2 rounded-xl border border-line bg-cream/60 p-3" data-testid="auto-panel">
    <b className="flex items-center gap-1.5 text-sm"><Zap className="size-4 text-accent" />{A("Automatic flow (no clicks)")}</b>
    <div className="flex flex-wrap items-center gap-2"><span className="w-40 text-sm">{A("Phenix invoice no.")}</span>
      <input className={cn(inputCls, "max-w-[180px]")} value={inv} onChange={(e) => setInv(e.target.value)} disabled={!edit} data-testid="phenix-invoice" dir="ltr" />
      <Btn variant="ghost" disabled={!edit || !inv.trim() || inv.trim() === o.phenixInvoice} data-testid="save-invoice"
        onClick={async () => { await shop.updateOrder(o.id, { phenixInvoice: inv.trim(), inPhenix: true }, "Phenix #" + inv.trim()); toast.success(A("Saved")); }}>{A("Save")}</Btn>
      <small className="text-muted">{A("→ Preparing")}</small></div>
    <div className="flex flex-wrap items-center gap-2"><span className="w-40 text-sm">{A("Payment")}</span>
      {o.paid ? <Tag tone="good" >✓ {A("Paid")} · {o.paid.by}{o.paid.ref ? ` #${o.paid.ref}` : ""}{o.paid.amount != null ? ` · ${money(o.paid.amount, lang)}` : ""}</Tag>
        : <><input className={cn(inputCls, "max-w-[180px]")} placeholder={A("Receipt no.")} value={rec} onChange={(e) => setRec(e.target.value)} disabled={!edit} data-testid="receipt-no" dir="ltr" />
          <Btn variant="ghost" disabled={!edit || !rec.trim()} data-testid="mark-paid" onClick={async () => { await shop.updateOrder(o.id, { paid: { at: Date.now(), by: "receipt", ref: rec.trim(), amount: o.total } }, "paid #" + rec.trim()); toast.success(A("Saved")); }}>{A("Mark paid")}</Btn>
          <small className="text-muted">{A(o.method === "pickup" ? "→ Completed" : "→ Completed after delivery")}</small></>}</div>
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
