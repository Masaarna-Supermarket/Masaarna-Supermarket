// Printed invoice (D-64). One A4 page for a normal order, or an 80 mm receipt. Address: one part on each line, no map link.
// Labels are in the language of the customer with the other language beside them, so the driver can read it too.
import type { Order, Settings } from "@/lib/types";
import { addressRows, asset, fmtSlot } from "@/lib/util";

const E = (x: unknown) => String(x ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const PAY: Record<string, [string, string]> = { cod: ["نقداً أو بطاقة عند الاستلام", "Cash or card on delivery"], ziina: ["زينة (أونلاين)", "Ziina (online)"], network: ["بطاقة (أونلاين)", "Card (online)"], tabby: ["تابي", "Tabby"], tamara: ["تمارا", "Tamara"] };
const NOTE = /\s*\|?\s*بطاقة عند الاستلام \/ card on delivery\s*/;

export function invoiceHtml(o: Order, s: Settings, size: "a4" | "80" = "a4", origin = ""): string {
  const ar = o.lang !== "en", T = (a: string, e: string) => (ar ? a : e), two = (a: string, e: string) => `<b>${E(ar ? a : e)}</b> <i>${E(ar ? e : a)}</i>`, n = (x: number) => x.toFixed(2);
  const lines = o.lines.filter((l) => !l.missing), out = o.lines.length - lines.length, raw = o.address?.notes || (o.method === "pickup" ? o.staffNote || "" : ""), card = NOTE.test(raw), note = raw.replace(NOTE, "").trim();
  const pay = o.paid ? T("مدفوعة", "Paid") : card ? T("بطاقة عند الاستلام", "Card on delivery") : PAY[o.payment]?.[ar ? 0 : 1] || o.payment;
  const row = (a: string, e: string, v: string, ltr = false) => (v ? `<div class="kv"><dt>${two(a, e)}</dt><dd><bdi${ltr ? ' dir="ltr"' : ""}>${E(v)}</bdi></dd></div>` : "");
  const date = new Date(o.createdAt).toLocaleString(ar ? "ar-AE-u-nu-latn" : "en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dubai" });
  const addr = o.address ? row("المنطقة", "Area", o.address.zoneName[ar ? "ar" : "en"]) + addressRows(o.address).map((r) => row(r.ar, r.en, r.v)).join("") : `<p class="pk">${T("يستلم العميل الطلب من المتجر", "The customer collects from the shop")}</p>`;
  const item = (l: Order["lines"][number], i: number) => { const a = l.name.ar || l.name.en, e = l.name.en || l.name.ar, m = ar ? a : e, x = ar ? e : a;
    return `<tr><td class="no">${i + 1}</td><td><span class="nm">${E(m)}${l.vlabel ? ` <em>${E(l.vlabel[ar ? "ar" : "en"])}</em>` : ""}</span>${x !== m ? `<small><bdi>${E(x)}</bdi></small>` : ""}</td><td class="c">${l.qty}</td><td class="r">${n(l.price)}</td><td class="r"><b>${n(l.price * l.qty)}</b></td></tr>`; };
  const tot = (a: string, e: string, v: string, c = "") => `<div class="t ${c}"><span>${two(a, e)}</span><span dir="auto">${v}</span></div>`;
  const tax = !!s.trn?.trim(), wa = "+" + s.whatsapp.replace(/\D/g, "").replace(/^0+/, "971");
  return `<!doctype html><html lang="${ar ? "ar" : "en"}" dir="${ar ? "rtl" : "ltr"}"><head><meta charset="utf-8"><title>${E(o.number)}</title><style>
@page{size:${size === "a4" ? "A4;margin:12mm" : "auto;margin:3mm"}}*{box-sizing:border-box;margin:0}body{font:13px/1.5 "Tahoma","Segoe UI",Arial,sans-serif;color:#20281A;max-width:${size === "a4" ? "186mm" : "74mm"};margin:auto;-webkit-print-color-adjust:exact;print-color-adjust:exact}@media screen{body{padding:20px 0}}
i{font-style:normal;color:#6b745f;font-size:.86em;font-weight:400}dl,dd,p{margin:0}.r{text-align:end;white-space:nowrap}.c{text-align:center}
header{display:flex;align-items:center;gap:14px;border-bottom:3px solid #2C361F;padding-bottom:12px}header img{width:74px;height:74px}header .s{flex:1}h1{font-size:19px;line-height:1.35}.s p{font-size:12px;color:#56604A}.no1{text-align:end}.no1 h2{font-size:14px;font-weight:600;color:#56604A}.no1 strong{display:block;font-size:25px;line-height:1.25;direction:ltr}.no1 span{font-size:12px;color:#56604A}
.boxes{display:grid;grid-template-columns:1fr 1.15fr;gap:12px;margin:14px 0}.box{border:1px solid #DCE1CD;border-radius:10px;padding:9px 13px 10px}.box h3{font-size:13px;color:#B01A5E;margin-bottom:4px}.kv{display:grid;grid-template-columns:116px 1fr;gap:8px;padding:2px 0}.kv dt b{font-weight:600}.kv dd{font-weight:600;overflow-wrap:anywhere;text-align:start}.kv dt{font-size:12px;color:#20281A}
table{width:100%;border-collapse:collapse}th{background:#2C361F;color:#fff;font-size:12px;font-weight:600;padding:6px 9px;text-align:start}th i{color:#d5e2a8}th:first-child{border-start-start-radius:8px;border-end-start-radius:8px}th:last-child{border-start-end-radius:8px;border-end-end-radius:8px}th.r{text-align:end}th.c{text-align:center}td{padding:5px 9px;border-bottom:1px solid #E6EADB;vertical-align:top}tr{break-inside:avoid}thead{display:table-header-group}.no{width:26px;color:#6b745f}.nm{font-weight:600}.nm em{font-style:normal;font-weight:400;background:#EFF2E5;border-radius:5px;padding:0 6px;font-size:12px;white-space:nowrap}td small{display:block;color:#6b745f;font-size:11px;line-height:1.35}
.end{display:grid;grid-template-columns:1fr 250px;gap:22px;margin-top:12px;break-inside:avoid}.t{display:flex;justify-content:space-between;gap:10px;padding:3px 9px}.t b{font-weight:600}.t.big{background:#D5E2A8;border-radius:8px;font-size:17px;font-weight:700;padding:7px 9px;margin-top:4px}.nt{font-size:12px}.nt p+p{margin-top:5px}
footer{margin-top:16px;border-top:1px solid #DCE1CD;padding-top:9px;display:flex;justify-content:space-between;gap:16px;font-size:12px;color:#56604A;break-inside:avoid}
${size === "80" ? `body{font-size:12px}header{display:block;text-align:center;border-bottom:1px dashed #000;padding-bottom:6px}header img{width:52px;height:52px}h1{font-size:15px}.no1{text-align:center;margin-top:4px}.boxes{display:block;margin:6px 0}.box{border:0;border-bottom:1px dashed #000;border-radius:0;padding:4px 0 6px}.box h3{color:#000}.kv{grid-template-columns:84px 1fr}.kv dt i{display:none}th{background:none;color:#000;border-bottom:1px solid #000;padding:3px 2px;border-radius:0!important}th i,.no,th:first-child{display:none}td{padding:4px 2px}td .nm em{background:none;padding:0}.end{display:block}.t{padding:2px}.t.big{background:none;border-block:1px solid #000;border-radius:0;font-size:15px}footer{display:block;text-align:center;border-top:1px dashed #000}.nt{margin-top:6px}i{color:#333}` : ""}
</style></head><body>
<header><img src="${E(origin + asset("img/logo-240.webp"))}" alt=""><div class="s"><h1>${E(s.storeName[ar ? "ar" : "en"])}</h1><p>${E(s.address[ar ? "ar" : "en"])}</p><p><span dir="ltr">${E(s.phone)}</span>${tax ? ` · TRN <span dir="ltr">${E(s.trn)}</span>` : ""}</p></div>
<div class="no1"><h2>${tax ? T("فاتورة ضريبية", "TAX INVOICE") : T("فاتورة", "INVOICE")} <i>${tax ? T("Tax invoice", "فاتورة ضريبية") : T("Invoice", "فاتورة")}</i></h2><strong>${E(o.number)}</strong><span>${E(date)}</span></div></header>
<div class="boxes"><dl class="box"><h3>${T("العميل", "Customer")}</h3>${row("الاسم", "Name", o.customer.name)}${row("الجوال", "Mobile", o.customer.phone, true)}${row("رقم إماراتي", "UAE no.", o.customer.phone2 || "", true)}${row("الدفع", "Payment", pay)}${row("الموعد", "Time", fmtSlot(o.slot, ar ? "ar" : "en"))}${row("فينكس", "Phenix", o.phenixInvoice || "", true)}</dl>
<dl class="box"><h3>${o.address ? T("عنوان التوصيل", "Deliver to") : T("استلام", "Pickup")}</h3>${addr}</dl></div>
<table><thead><tr><th class="no">#</th><th>${two("الصنف", "Item")}</th><th class="c">${two("الكمية", "Qty")}</th><th class="r">${two("السعر", "Price")}</th><th class="r">${two("المجموع", "Total")}</th></tr></thead><tbody>${lines.map(item).join("")}</tbody></table>
<div class="end"><div class="nt">${note ? `<p><b>${T("ملاحظة العميل", "Customer note")}:</b> <span dir="auto">${E(note)}</span></p>` : ""}${out ? `<p>${T(`${out} غير متوفر، حُذف من الفاتورة.`, `${out} not available, removed from the invoice.`)}</p>` : ""}</div>
<div>${tot("المنتجات", "Products", n(o.subtotal))}${o.discount > 0 ? tot("الخصم" + (o.coupon ? ` ${o.coupon}` : ""), "Discount", "\u200e−" + n(o.discount)) : ""}${o.method === "delivery" ? tot("التوصيل", "Delivery", o.delivery ? n(o.delivery) : T("مجاني", "Free")) : ""}${o.vat > 0 ? tot(`منها ضريبة ${s.vatRate}%`, `VAT ${s.vatRate}% incl.`, n(o.vat)) : ""}<div class="t big"><span>${T("المجموع", "Total")}</span><span>${ar ? `${n(o.total)} د.إ` : `AED ${n(o.total)}`}</span></div></div></div>
<footer><span>${T("شكراً لتسوّقك من مسارنا", "Thank you for shopping at Masaarna")}</span><span>masaarnasupermarket.ae</span><span dir="ltr">WhatsApp ${E(wa)}</span></footer>
</body></html>`;
}
export function printInvoice(o: Order, s: Settings, size: "a4" | "80"): boolean {
  const w = open("", "_blank"); if (!w) return false;
  w.document.write(invoiceHtml(o, s, size, location.origin)); w.document.close();
  const img = w.document.images[0], go = () => { w.focus(); w.print(); }; if (img && !img.complete) { img.onload = go; img.onerror = go; } else setTimeout(go, 150);
  return true;
}
