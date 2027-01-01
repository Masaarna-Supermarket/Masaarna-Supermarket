"use client";
// Orders page (D-60): filters, search, status and Phenix invoice number edited in the list. "Completed" always asks for the invoice number.
import { useEffect, useMemo, useState } from "react";
import { FileWarning, MapPin, Phone, Search, SlidersHorizontal, X } from "lucide-react";
import { toast } from "sonner";
import { useShop } from "@/lib/store";
import { flowFor } from "@/lib/automation";
import type { Order, OrderStatus } from "@/lib/types";
import { cn, fmtDate, money, pickT, waLink } from "./util";
import { Btn, Modal, ST_LABEL, Tag, inputCls, useAdmin, useConfirm } from "./kit";
import { useAlerts } from "./order-alerts";
import { ExportList } from "./excel";
import { orderItemsDef, ordersDef, type OrderItemRow } from "./excel-defs";
import { addressLine } from "@/lib/util";

const STS: OrderStatus[] = ["new", "confirmed", "preparing", "out", "ready", "done", "cancelled"];
const TONE: Record<OrderStatus, string> = { new: "border-blue-300 bg-blue-50 text-blue-800", confirmed: "border-brand-500 bg-brand-50 text-brand-700", preparing: "border-amber-300 bg-amber-50 text-amber-800", out: "border-orange-300 bg-orange-50 text-orange-800", ready: "border-orange-300 bg-orange-50 text-orange-800", done: "border-green-300 bg-green-50 text-green-800", cancelled: "border-red-200 bg-red-50 text-red-700" };
const digits = (s: string) => s.replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 1632));
const norm = (s: string) => digits(String(s || "")).toLowerCase().replace(/[ً-ْـ]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي");
export const needsInvoice = (o: Order) => o.status !== "cancelled" && !o.phenixInvoice;

/** change a status the safe way: cancel asks first, completed asks for the Phenix invoice number */
export function useStatusChange() {
  const { lang, A } = useAdmin(); const shop = useShop(); const [ask, cUi] = useConfirm();
  const [fin, setFin] = useState<Order | null>(null), [inv, setInv] = useState(""), [busy, setBusy] = useState(false);
  const run = async (o: Order, patch: Partial<Order>, note: string) => { try { await shop.updateOrder(o.id, patch, note); useAlerts.getState().ack([o.id]); toast.success(A("Status updated")); return true; } catch (e) { const m = String((e as Error).message || e), g = m.match(/NO_STOCK:(\S+)/), p = g && shop.products.find((x) => x.id === g[1]);
    toast.error(p ? `${A("Not enough stock to open it again:")} ${pickT(lang, p.name)} (${p.stock}). ${A("Raise its quantity first.")}` : /ORDER_CANCELLED/.test(m) ? A("The database still locks cancelled orders. The update 2027-01-02-reopen-orders.sql must be run first.") : m, { duration: 9000 }); return false; } };
  const change = async (o: Order, st: OrderStatus) => {
    if (st === o.status) return;
    if (o.status === "cancelled" && !(await ask("Open this cancelled order again? Its items are taken from the stock again."))) return;
    if (o.status === "done" && st !== "cancelled" && !(await ask("This order is completed. Change it back?"))) return;
    if (st === "cancelled") { if (await ask("Cancel this order? Stock will be put back.")) await run(o, { status: st }, "manual"); return; }
    if (st === "done") { setInv(o.phenixInvoice || ""); setFin(o); return; }
    await run(o, { status: st }, "manual");
  };
  const v = digits(inv).trim(), dup = !!v && shop.orders.find((x) => x.id !== fin?.id && x.phenixInvoice === v);
  const ui = (<>{cUi}<Modal open={!!fin} wide={false} onClose={() => setFin(null)} title="Phenix invoice number" footer={<><Btn variant="ghost" onClick={() => setFin(null)}>{A("Cancel")}</Btn>
      <Btn type="submit" form="fin-form" disabled={!v || busy} data-testid="fin-save">{A("Complete the order")}</Btn></>}>
    <form id="fin-form" onSubmit={async (e) => { e.preventDefault(); if (!fin || !v) return; setBusy(true); const ok = await run(fin, { status: "done", phenixInvoice: v, inPhenix: true }, "Phenix #" + v); setBusy(false); if (ok) setFin(null); }}>
      <p className="mb-3">{A("To complete the order, write the number of its invoice in Phenix.")} <b dir="ltr">{fin?.number}</b></p>
      <input autoFocus className={cn(inputCls, "text-lg")} dir="ltr" inputMode="text" value={inv} onChange={(e) => setInv(e.target.value)} placeholder={A("Phenix invoice no.")} data-testid="fin-invoice" maxLength={40} />
      {dup && <p className="mt-2 font-bold text-bad" data-testid="fin-dup">{A("This number is already on order")} <span dir="ltr">{dup.number}</span></p>}</form></Modal></>);
  return [change, ui] as const;
}

function InvoiceCell({ o }: { o: Order }) {
  const { A, can } = useAdmin(); const shop = useShop(); const [v, setV] = useState(o.phenixInvoice || ""), [was, setWas] = useState(o.phenixInvoice);
  if (was !== o.phenixInvoice) { setWas(o.phenixInvoice); setV(o.phenixInvoice || ""); }
  if (o.status === "cancelled") return <span className="text-muted">—</span>;
  const n = digits(v).trim(), changed = n !== (o.phenixInvoice || "");
  const save = async () => { if (!changed) return; if (!n && o.status === "done") return void toast.error(A("A completed order needs its Phenix invoice number"), { duration: 6000 });
    const d = n && shop.orders.find((x) => x.id !== o.id && x.phenixInvoice === n); if (d) toast.warning(`${A("This number is already on order")} ${d.number}`, { duration: 7000 });
    try { await shop.updateOrder(o.id, { phenixInvoice: n || undefined, inPhenix: !!n }, n ? "Phenix #" + n : "not in Phenix"); toast.success(A("Saved")); } catch (e) { toast.error(String((e as Error).message || e), { duration: 8000 }); } };
  return (<form className="flex items-center gap-1.5" onSubmit={(e) => { e.preventDefault(); void save(); }}>
    <input className={cn("h-10 w-32 rounded-xl border-[1.5px] bg-white px-2.5 outline-none focus:border-brand-500", o.phenixInvoice ? "border-green-300 font-bold" : "border-warn/50")} dir="ltr" disabled={!can("orders.status")} value={v} onChange={(e) => setV(e.target.value)} placeholder={A("Invoice no.")} aria-label={A("Phenix invoice no.")} data-testid="row-invoice" maxLength={40} />
    {changed ? <Btn type="submit" className="min-h-10" data-testid="row-invoice-save">{A("Save")}</Btn> : o.phenixInvoice || o.inPhenix ? <Tag tone="good">✓</Tag> : null}</form>);
}

export function OrderList({ list, onOpen }: { list: Order[]; onOpen: (o: Order) => void }) {
  const { lang, A, can } = useAdmin(); const [change, ui] = useStatusChange(); const seen = useAlerts((s) => s.seen);
  return (<><div className="grid gap-2.5">{list.map((o) => (
    <article key={o.id} data-testid="order-row" onClick={(e) => { if (!(e.target as HTMLElement).closest("a,input,select,button,form")) onOpen(o); }}
      className={cn("grid cursor-pointer gap-x-4 gap-y-2.5 rounded-2xl border bg-white p-3.5 hover:border-brand-500 md:grid-cols-[1.1fr_1.5fr_.9fr_1fr_1.2fr] md:items-center", o.status === "new" ? "border-blue-300" : "border-line", o.status === "new" && !seen.includes(o.id) && "ring-2 ring-blue-200")}>
      <div className="max-md:flex max-md:items-baseline max-md:justify-between"><button className="text-lg font-extrabold text-brand-700 underline-offset-4 hover:underline" dir="ltr" onClick={() => onOpen(o)} data-testid="row-open">{o.number}</button><small className="block text-muted">{fmtDate(o.createdAt, lang)}</small></div>
      <div className="min-w-0"><b className="block truncate">{o.customer.name}</b><span className="flex flex-wrap items-center gap-x-3 text-sm"><a href={`tel:${o.customer.phone}`} className="inline-flex items-center gap-1 text-brand-700 underline" dir="ltr"><Phone className="size-3.5" />{o.customer.phone}</a><a className="font-bold text-[#1f9d55] underline" target="_blank" rel="noopener" href={waLink(o.customer.phone, `${o.lang === "ar" ? "مسارنا سوبرماركت، طلبك رقم" : "Masaarna Supermarket, your order"} ${o.number}: `)}>{A("WhatsApp")}</a></span>
        <small className="flex items-center gap-1 truncate text-muted">{o.method === "pickup" ? A("Pickup") : <><MapPin className="size-3.5 shrink-0" />{o.address ? `${pickT(lang, o.address.zoneName)} · ${addressLine(o.address, lang)}` : A("Delivery")}</>}</small>{o.check && <Tag tone="warn">{A(o.check === "far" ? "Outside the delivery area: confirm" : "No map location: confirm")}</Tag>}</div>
      <div className="max-md:flex max-md:items-baseline max-md:gap-3"><b className="text-lg">{money(o.total, lang)}</b><small className="block text-muted">{o.lines.length} {A(o.lines.length === 1 ? "item" : "items")}{o.paid ? ` · ${A("Paid")}` : ""}</small></div>
      <label className="grid"><span className="sr-only">{A("Status")}</span><select disabled={!can("orders.status")} value={o.status} onChange={(e) => void change(o, e.target.value as OrderStatus)} data-testid="row-status"
        className={cn("h-11 w-full rounded-xl border-[1.5px] px-2.5 font-bold outline-none focus:border-brand-600", TONE[o.status])}>{[...flowFor(o), "cancelled" as OrderStatus].map((s) => <option key={s} value={s}>{A(ST_LABEL[s])}</option>)}</select></label>
      <div data-testid="phenix-cell"><small className="mb-0.5 block text-muted md:hidden">{A("Phenix invoice no.")}</small><InvoiceCell o={o} /></div>
    </article>))}</div>{ui}</>);
}

type F = { q: string; st: "all" | OrderStatus; when: string; from: string; to: string; how: string; inv: string; sort: string };
const F0: F = { q: "", st: "all", when: "all", from: "", to: "", how: "all", inv: "all", sort: "new" };
const day0 = (d = 0) => { const x = new Date(); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() + d); return x.getTime(); };
export function filterOrders(orders: Order[], f: F, skipStatus = false) {
  const words = norm(f.q).split(/\s+/).filter(Boolean);
  const [a, b] = f.when === "today" ? [day0(), Infinity] : f.when === "yesterday" ? [day0(-1), day0()] : f.when === "7" ? [day0(-6), Infinity] : f.when === "30" ? [day0(-29), Infinity] : f.when === "range" ? [f.from ? new Date(f.from + "T00:00").getTime() : 0, f.to ? new Date(f.to + "T23:59:59").getTime() : Infinity] : [0, Infinity];
  const l = orders.filter((o) => { if (!skipStatus && f.st !== "all" && o.status !== f.st) return false; if (o.createdAt < a || o.createdAt >= b) return false;
    if (f.how !== "all" && o.method !== f.how) return false; if (f.inv === "missing" && !needsInvoice(o)) return false; if (f.inv === "has" && !o.phenixInvoice) return false; if (!words.length) return true;
    const h = norm([o.number, o.customer.name, o.customer.phone, o.phenixInvoice, o.address?.building, o.address?.zoneName?.ar, o.address?.zoneName?.en, o.staffNote, ...o.lines.flatMap((x) => [x.name.ar, x.name.en])].join(" ")), ph = o.customer.phone.replace(/\D/g, "");
    return words.every((w) => h.includes(w) || (/^\d{5,}$/.test(w) && ph.includes(w.replace(/^0+/, "")))); });
  return l.sort((x, y) => (f.sort === "old" ? x.createdAt - y.createdAt : f.sort === "total" ? y.total - x.total : y.createdAt - x.createdAt));
}

export function OrdersFiltered({ onOpen }: { onOpen: (id: string) => void }) {
  const { lang, A } = useAdmin(); const orders = useShop((s) => s.orders); const [more, setMore] = useState(40);
  const [f, setF] = useState<F>(() => { try { return { ...F0, ...JSON.parse(sessionStorage.getItem("ms_orders_f") || "{}"), q: "" }; } catch { return F0; } });
  const set = (p: Partial<F>) => { const n = { ...f, ...p }; setF(n); setMore(40); try { sessionStorage.setItem("ms_orders_f", JSON.stringify(n)); } catch { /* blocked */ } };
  // "Open the order" in the alert, pressed on any page: this page opens it once it is on the screen; only then the bell stops
  const want = useAlerts((s) => s.want);
  useEffect(() => { if (!want || !orders.some((o) => o.id === want)) return; useAlerts.getState().set({ want: "" }); useAlerts.getState().ack([want]); onOpen(want); }, [want, orders, onOpen]);
  const base = useMemo(() => filterOrders(orders, f, true), [orders, f]), list = f.st === "all" ? base : base.filter((o) => o.status === f.st);
  const on = JSON.stringify({ ...f, sort: "new" }) !== JSON.stringify(F0), sum = list.filter((o) => o.status !== "cancelled").reduce((a, o) => a + o.total, 0), miss = orders.filter((o) => o.status === "done" && !o.phenixInvoice).length;
  const sel = (k: "when" | "how" | "inv" | "sort", label: string, opts: [string, string][]) => (<label className="grid gap-1 text-xs font-bold text-muted">{A(label)}<select className={cn(inputCls, "h-11 min-w-36 text-sm font-semibold text-ink")} value={f[k]} onChange={(e) => set({ [k]: e.target.value })} data-testid={`of-${k}`}>{opts.map(([v, l]) => <option key={v} value={v}>{A(l)}</option>)}</select></label>);
  return (<>
    {miss > 0 && <button className="mb-3 flex w-full items-center gap-2 rounded-2xl border-[1.5px] border-warn/50 bg-[#fff8e6] p-3 text-start font-bold" onClick={() => set({ ...F0, st: "done", inv: "missing" })} data-testid="of-missing"><FileWarning className="size-5 text-warn" />{miss} {A("completed orders have no Phenix invoice number")}</button>}
    <section className="mb-3 rounded-2xl bg-white p-3.5 shadow-card">
      <label className="relative mb-3 block"><Search className="pointer-events-none absolute start-3.5 top-1/2 size-5 -translate-y-1/2 text-muted" /><input className={cn(inputCls, "h-12 ps-11 text-base")} type="search" placeholder={A("Order no., name, mobile, Phenix invoice, address or product")} value={f.q} onChange={(e) => set({ q: e.target.value })} data-testid="of-q" /></label>
      <div className="mb-3 flex gap-1.5 overflow-x-auto pb-1" role="group" aria-label={A("Status")}>{(["all", ...STS] as const).map((s) => { const n = s === "all" ? base.length : base.filter((o) => o.status === s).length; return (
        <button key={s} aria-pressed={f.st === s} onClick={() => set({ st: s })} data-testid={`of-st-${s}`} className={cn("min-h-11 shrink-0 whitespace-nowrap rounded-xl border-[1.5px] px-3.5 font-bold", f.st === s ? "border-brand-600 bg-brand-600 text-white" : "border-line bg-white")}>{A(s === "all" ? "All" : ST_LABEL[s])} <span className="font-semibold opacity-70">{n}</span></button>); })}</div>
      <div className="flex flex-wrap items-end gap-2.5"><SlidersHorizontal className="mb-3 size-5 text-muted max-sm:hidden" />
        {sel("when", "Date", [["all", "Any time"], ["today", "Today"], ["yesterday", "Yesterday"], ["7", "Last 7 days"], ["30", "Last 30 days"], ["range", "Choose dates"]])}
        {f.when === "range" && (["from", "to"] as const).map((k) => <label key={k} className="grid gap-1 text-xs font-bold text-muted">{A(k === "from" ? "From" : "To")}<input type="date" className={cn(inputCls, "h-11 text-ink")} value={f[k]} onChange={(e) => set({ [k]: e.target.value })} data-testid={`of-${k}`} /></label>)}
        {sel("how", "Delivery or pickup", [["all", "Both"], ["delivery", "Delivery"], ["pickup", "Pickup"]])}
        {sel("inv", "Phenix invoice", [["all", "All"], ["missing", "Not entered"], ["has", "Entered"]])}
        {sel("sort", "Sort", [["new", "Newest first"], ["old", "Oldest first"], ["total", "Highest total"]])}
        {on && <Btn variant="ghost" className="min-h-11" onClick={() => set(F0)} data-testid="of-clear"><X className="size-4" />{A("Clear filters")}</Btn>}</div>
    </section>
    <div className="mb-2 flex flex-wrap items-center gap-2 px-1"><p className="me-auto text-sm font-semibold text-muted" data-testid="of-sum">{list.length} {A(list.length === 1 ? "order" : "orders")} · {money(sum, lang)}</p>
      <ExportList rows={list} label={on ? "Export these orders" : "Export all orders"} tag={[f.st !== "all" ? f.st : "", f.when !== "all" ? f.when : "", f.inv === "missing" ? "no-invoice" : "", f.q].filter(Boolean).join("-")} testid="xl-orders" choices={[{ key: "full", label: "Excel: one row per order", def: ordersDef(lang) }, { key: "csvfile", label: "CSV file", def: ordersDef(lang), csv: true }]} />
      <ExportList rows={list.flatMap((o): OrderItemRow[] => o.lines.map((l) => ({ o, l })))} label="Products of these orders" testid="xl-items" choices={[{ key: "items", label: "Excel: one row per product", def: orderItemsDef(lang) }]} /></div>
    {list.length ? <OrderList list={list.slice(0, more)} onOpen={(o) => { useAlerts.getState().ack([o.id]); onOpen(o.id); }} /> : <p className="rounded-2xl bg-white p-8 text-center text-muted">{A(orders.length ? "No order matches. Clear the filters to see all orders." : "No orders yet. They appear here by themselves.")}</p>}
    {list.length > more && <div className="mt-4 text-center"><Btn variant="ghost" onClick={() => setMore(more + 40)}>{A("Show more")}</Btn></div>}
  </>);
}
