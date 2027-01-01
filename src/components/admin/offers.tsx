"use client";
// Offers (D-55, D-56): one admin page for everything discounted.
//  · On offer: list with bulk actions, Excel template / export / upload, add products, end dates, quantities.
//  · Sections: promotion sections customers see (like "1 AED deals").
//  · Page look: the top of the On sale page.
//  · Expiring soon: ADMIN ONLY — batches with expiry dates, warnings, suggested discounts, approve with one tap.
//    Nothing about expiry is ever shown to customers (batches live in a staff-only table).
import { CouponsPanel } from "./pages-setup";
import { ProductModal } from "./product-form";
import { SITE_URL } from "./pages-website";
import { WeeklyFlyer } from "./flyer";
import { useMemo, useState } from "react";
import { AlertTriangle, ArrowDown, X, ArrowUp, CalendarClock, ExternalLink, Plus, Tag as TagIcon, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useShop } from "@/lib/store";
import type { Batch, Bi, Product, Promo } from "@/lib/types";
import { cn, money, pickT } from "./util";
import { Btn, Modal, Panel, Switch, Table, Tag, inputCls, useAdmin, useConfirm } from "./kit";
import { AR } from "./i18n";
import { MediaInput } from "../media/MediaLibrary";
import { ProductImage } from "../shop/bits";
import { ExcelBar } from "./excel";
import { batchesDef, offersDef } from "./excel-defs";
import {
  DEFAULT_PROMOS, PROMO_KINDS, endOffer, mainPrice, setMainPrice, offersOf, oldMainOf,
  parseUntil, promoItems, promoRule, promosOf, salePct, setOfferLimits, startOffer, untilText,
} from "@/lib/catalog-model";
import { EXPIRY_DEFAULT, daysLeft, expiryRules, offerEndFor, suggestPct } from "./expiry";

Object.assign(AR, {
  "Offers": "العروض", "The “On sale” page: how it looks and which products are on offer.": "صفحة «العروض»: شكلها والمنتجات المعروضة فيها.", "Open the page": "فتح الصفحة",
  "On offer": "المعروضة", "Sections": "الأقسام", "Page look": "شكل الصفحة", "Expiring soon": "قرب الانتهاء", "Admin only": "للإدارة فقط",
  "Title": "العنوان", "Text under the title": "النص تحت العنوان", "Emoji": "إيموجي", "Background colour": "لون الخلفية", "Picture (optional)": "صورة (اختياري)", "Preview": "معاينة",
  "Products on offer": "المنتجات المعروضة", "Was": "كان", "Now": "الآن", "Offer price": "سعر العرض", "End offer": "إنهاء العرض", "End all offers": "إنهاء كل العروض",
  "End all offers? Prices go back to the old prices.": "إنهاء كل العروض؟ ترجع الأسعار إلى الأسعار القديمة.", "Offer ended": "انتهى العرض", "Offer saved": "تم حفظ العرض",
  "Put a product on offer": "إضافة منتج إلى العروض", "Type a name, code or barcode…": "اكتب الاسم أو الكود أو الباركود…", "% off": "% خصم", "Put on offer": "إضافة للعروض",
  "No products on offer yet.": "لا توجد منتجات في العروض بعد.", "Loose items: prices per kg / L.": "المنتجات بالوزن: الأسعار لكل كغ / لتر.", "Saved": "تم الحفظ",
  "New offer price must be lower than the old price": "سعر العرض يجب أن يكون أقل من السعر القديم", "Ends": "ينتهي", "No end": "بلا نهاية",
  "Section": "القسم", "selected": "محدد", "Apply": "تطبيق", "Set % off": "تعيين % خصم", "Set end date": "تعيين تاريخ الانتهاء", "Remove end date": "إزالة تاريخ الانتهاء",
  "Add to section": "إضافة إلى قسم", "Remove from section": "إزالة من قسم", "End offers": "إنهاء العروض", "Done": "تم", "Search…": "بحث…", "All sections": "كل الأقسام",
  "Units": "وحدات", "left": "متبقية", "Optional": "اختياري",
  "Promotion sections customers see on the On sale page (and on the home page if you choose).": "أقسام العروض التي يراها الزبائن في صفحة العروض (وفي الرئيسية إذا اخترت).",
  "Add section": "إضافة قسم", "Edit section": "تعديل قسم", "Name": "الاسم", "Colour": "اللون", "What goes in": "ما يدخل فيه", "Price (AED)": "السعر (درهم)", "Min % off": "أقل نسبة خصم",
  "Show on home page": "إظهار في الرئيسية", "Active": "مفعّل", "Products": "المنتجات", "Delete section?": "حذف القسم؟", "Edit": "تعديل", "Save": "حفظ", "Cancel": "إلغاء",
  "Back to the starter sections": "الرجوع للأقسام الأساسية",
  "Only you and staff see this. Customers never see batches, dates or anything about expiry.": "يراه أنت والموظفون فقط. الزبائن لا يرون الدفعات أو التواريخ أو أي شيء عن الانتهاء.",
  "Warn this many days before expiry": "التنبيه قبل الانتهاء بعدد أيام", "Suggested discount steps": "خطوات الخصم المقترحة", "days left or less": "أيام متبقية أو أقل", "Add step": "إضافة خطوة",
  "Put approved items in section": "وضع المنتجات المعتمدة في قسم", "Rules": "القواعد", "Needs your OK": "بحاجة لموافقتك", "Expired: take off the shelf": "منتهية: أزلها من الرف",
  "days": "أيام", "today": "اليوم", "Suggested": "مقترح", "Approve offer": "اعتماد العرض", "Not now": "ليس الآن", "Already on offer": "معروض بالفعل",
  "Remove from stock": "خصم من المخزون", "Mark done": "تم", "All batches": "كل الدفعات", "Add batch": "إضافة دفعة", "Product": "المنتج", "Batch / lot no.": "رقم الدفعة",
  "Quantity": "الكمية", "Production date": "تاريخ الإنتاج", "Expiry date": "تاريخ الانتهاء", "Note": "ملاحظة", "Delete batch?": "حذف الدفعة؟", "Nothing is close to expiry.": "لا يوجد شيء قريب من الانتهاء.",
  "Approved: the offer ends by itself the day before expiry or when this quantity is sold.": "تم الاعتماد: ينتهي العرض تلقائياً قبل يوم من الانتهاء أو عند بيع هذه الكمية.",
  "Stock reduced": "تم خصم المخزون", "Pick a product": "اختر منتجاً", "Expiry date is required": "تاريخ الانتهاء مطلوب", "finished": "منتهية", "Products and add": "المنتجات والإضافة", "Close": "إغلاق", "sold out": "نفدت", "Added by the rule": "أضيف بالقاعدة", "Added by hand": "أضيف يدوياً", "Remove it from this section": "أزله من هذا القسم",
  "This section is empty. Customers see its name with 0 products.": "هذا القسم فارغ. يرى العملاء اسمه وعدد المنتجات 0.", "This section is empty and hidden from customers.": "هذا القسم فارغ ومخفي عن العملاء.",
  "Hide it while it is empty": "أخفه عندما يكون فارغاً", "Days": "الأيام", "Choose a category": "اختر قسماً", "Write a number above 0": "اكتب رقماً أكبر من 0", "Write the name": "اكتب الاسم",
  "Picture (optional, shown to customers)": "صورة (اختياري، تظهر للعملاء)", "Products can also be added to any section by hand.": "يمكن أيضاً إضافة منتجات يدوياً إلى أي قسم.", "Add to this section": "أضف إلى هذا القسم", "In this section": "في هذا القسم",
  "Sections of the offers page. Each one fills by its rule, and you can add products by hand. Empty sections are not shown on the home page.": "أقسام صفحة العروض. كل قسم يمتلئ حسب قاعدته، ويمكنك إضافة منتجات يدوياً. القسم الفارغ لا يظهر في الصفحة الرئيسية.",
  "Title and text at the top of the offers page. The flyer always comes first under them.": "العنوان والنص أعلى صفحة العروض. تأتي النشرة دائماً أولاً تحتهما.", "Show finished": "إظهار المنتهية",
});

type Tab = "coupons" | "flyer" | "on" | "sections" | "look" | "expiry";
export function OffersPage() {
  const { A, lang, can } = useAdmin();
  const warn = useExpiring().filter((r) => !r.b.offered || r.days < 0).length;
  const [tab, setTab] = useState<Tab>(() => { try { const t = sessionStorage.getItem("ms_offers_tab"); sessionStorage.removeItem("ms_offers_tab"); return (t as Tab) || "on"; } catch { return "on"; } });
  const tabs: [Tab, string, React.ReactNode?][] = [["on", "On offer"], ["flyer", "Weekly flyer"], ["coupons", "Coupons"], ["sections", "Sections"], ["look", "Page look"],
    ...(can("products.edit") ? [["expiry", "Expiring soon", warn > 0 && <span className="ms-1 rounded-full bg-bad px-1.5 text-xs text-white" data-testid="exp-badge">{warn}</span>] as [Tab, string, React.ReactNode]] : [])];
  return (<div>
    <div className="mb-1 flex flex-wrap items-center gap-3"><h1 className="me-auto text-2xl font-extrabold">🏷️ {A("Offers")}</h1>
      <a href={`${SITE_URL}/${lang === "en" ? "en/" : ""}offers`} rel="noopener" target="_blank" className="inline-flex items-center gap-1 text-sm font-bold text-brand-700 underline">{A("Open the page")}<ExternalLink className="size-4" /></a></div>
    <p className="mb-3 text-sm text-muted">{A("The “On sale” page: how it looks and which products are on offer.")}</p>
    <div className="mb-4 flex gap-1.5 overflow-x-auto" role="tablist">{tabs.map(([k, l, badge]) => (
      <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} data-testid={`off-tab-${k}`}
        className={cn("inline-flex items-center whitespace-nowrap rounded-full border px-4 py-1.5 text-sm font-bold", tab === k ? "border-brand-600 bg-brand-600 text-white" : "border-line bg-white")}>
        {k === "expiry" && <CalendarClock className="me-1 size-4" />}{A(l)}{badge}</button>))}</div>
    {tab === "on" && <OnOffer />}{tab === "flyer" && <WeeklyFlyer />}{tab === "coupons" && <CouponsPanel />}{tab === "sections" && <Sections />}{tab === "look" && <PageLook />}{tab === "expiry" && <Expiring />}
  </div>);
}

/* ---------------- On offer ---------------- */
function OnOffer() {
  const { A, lang, can } = useAdmin(); const shop = useShop(); const [ask, cUi] = useConfirm();
  const ok = can("marketing.edit") && can("products.edit");
  const promos = promosOf(shop.settings); const manual = promos;
  const [q, setQ] = useState(""); const [sec, setSec] = useState("");
  const on = useMemo(() => shop.products.filter((p) => salePct(p) > 0).sort((a, b) => salePct(b) - salePct(a)), [shop.products]);
  const list = on.filter((p) => (!sec || promoItems(promos.find((x) => x.id === sec)!, [p]).length) && (!q || [p.name.en, p.name.ar, p.code, p.barcode].join(" ").toLowerCase().includes(q.toLowerCase())));
  const [sel, setSel] = useState<Set<string>>(new Set()); const [act, setAct] = useState("pct"); const [val, setVal] = useState("");
  const save = async (p: Product) => { try { await shop.saveItem("products", p); } catch (e) { toast.error(String((e as Error).message), { duration: 6000 }); throw e; } };
  const bulk = async () => {
    const n = Number(val); const until = act === "until" ? parseUntil(val) : NaN;
    if (act === "pct" && !(n > 0 && n < 100)) return toast.error("1–99", { duration: 6000 });
    if (act === "until" && !Number.isFinite(until)) return toast.error(A("Set end date"), { duration: 6000 });
    if ((act === "addsec" || act === "rmsec") && !val) return toast.error(A("Section"), { duration: 6000 });
    for (const id of sel) {
      const p = structuredClone(shop.products.find((x) => x.id === id)); if (!p) continue;
      if (act === "pct") { const base = oldMainOf(p) ?? mainPrice(p); startOffer(p, Math.round(base * (1 - n / 100) * 100) / 100); }
      if (act === "until") setOfferLimits(p, until);
      if (act === "nountil") setOfferLimits(p, null);
      if (act === "days" && n > 0) setOfferLimits(p, Math.max(Date.now(), p.offer?.until || 0) + n * 864e5);
      if (act === "units" && n > 0) setOfferLimits(p, undefined, n);
      if (act === "price" && n > 0 && n < (oldMainOf(p) ?? 0)) startOffer(p, n);
      if (act === "addsec") p.promos = [...new Set([...(p.promos || []), val])];
      if (act === "rmsec") p.promos = (p.promos || []).filter((x) => x !== val);
      if (act === "end") endOffer(p);
      await save(p);
    }
    toast.success(`${A("Done")}: ${sel.size}`); setSel(new Set()); setVal("");
  };
  const all = list.length > 0 && list.every((p) => sel.has(p.id));
  return (<Panel title="Products on offer" actions={<div className="flex flex-wrap gap-2">{ok && <ExcelBar def={offersDef()} rows={shop.products} exportRows={list} labels={{ export: list.length < on.length ? "Export this list" : "Export Excel" }} testid="xl-offers" />}
    {ok && on.length > 0 && <Btn variant="ghost" data-testid="off-end-all" onClick={async () => {
      if (!(await ask("End all offers? Prices go back to the old prices."))) return; for (const p of on) await save(endOffer(structuredClone(p))); toast.success(A("Offer ended")); }}>{A("End all offers")}</Btn>}</div>}>
    <p className="mb-2 text-xs text-muted">{A("Loose items: prices per kg / L.")} {A("Products on offer never count for a discount code.")}</p>
    {ok && <AddOffer onAdd={async (p, price, o) => { const x = startOffer(structuredClone(p), price, o); if (o.section) x.promos = [...new Set([...(x.promos || []), o.section])]; await save(x); toast.success(A("Offer saved")); }} />}
    <div className="mb-2 flex flex-wrap gap-2"><input className={cn(inputCls, "w-56")} placeholder={A("Search…")} value={q} onChange={(e) => setQ(e.target.value)} data-testid="off-search" />
      <select className={cn(inputCls, "w-48")} value={sec} onChange={(e) => setSec(e.target.value)} data-testid="off-sec-filter"><option value="">{A("All sections")}</option>
        {promos.map((p) => <option key={p.id} value={p.id}>{pickT(lang, p.name)}</option>)}</select></div>
    {sel.size > 0 && ok && (<div className="sticky top-16 z-10 mb-3 flex flex-wrap items-center gap-2 rounded-xl bg-brand-700 p-2.5 text-white" data-testid="off-bulkbar">
      <b>{sel.size} {A("selected")}</b>
      <select className="rounded-lg px-2 py-1 text-ink" value={act} onChange={(e) => { setAct(e.target.value); setVal(""); }} data-testid="off-bulk-act">
        {[["pct", "Set % off"], ["until", "Set end date"], ["nountil", "Remove end date"], ["days", "Add days to the end date"], ["units", "Limit the units"], ["price", "Set offer price"], ["addsec", "Add to section"], ["rmsec", "Remove from section"], ["end", "End offers"]].map(([k, l]) => <option key={k} value={k}>{A(l)}</option>)}</select>
      {act === "pct" && <input className="w-20 rounded-lg px-2 py-1 text-ink" type="number" min={1} max={99} value={val} onChange={(e) => setVal(e.target.value)} placeholder="%" data-testid="off-bulk-val" />}
      {["days", "units", "price"].includes(act) && <input className="w-24 rounded-lg px-2 py-1 text-ink" type="number" min={0} step="any" value={val} onChange={(e) => setVal(e.target.value)} data-testid="off-bulk-val" />}
      {act === "until" && <input className="rounded-lg px-2 py-1 text-ink" type="date" value={val} onChange={(e) => setVal(e.target.value)} data-testid="off-bulk-val" />}
      {(act === "addsec" || act === "rmsec") && <select className="rounded-lg px-2 py-1 text-ink" value={val} onChange={(e) => setVal(e.target.value)} data-testid="off-bulk-val"><option value="">—</option>
        {manual.map((p) => <option key={p.id} value={p.id}>{pickT(lang, p.name)}</option>)}</select>}
      <Btn variant="ghost" className="bg-white text-ink" onClick={bulk} data-testid="off-bulk-apply">{A("Apply")}</Btn></div>)}
    {!list.length ? <p className="py-6 text-center text-muted">{A("No products on offer yet.")}</p> :
      <><label className="mb-2 flex w-fit items-center gap-2 text-sm font-bold">{ok && <><input type="checkbox" className="size-5 accent-brand-600" checked={all} onChange={(e) => setSel(e.target.checked ? new Set(list.map((p) => p.id)) : new Set())} aria-label={A("Select all")} data-testid="off-all" />{A("Select all")}</>} <span className="font-normal text-muted">{list.length}</span></label>
        <div className="grid gap-2">{list.map((p) => <OfferRow key={p.id} p={p} ok={ok} promos={promos} checked={sel.has(p.id)} onCheck={(c) => setSel((s) => { const n = new Set(s); if (c) n.add(p.id); else n.delete(p.id); return n; })}
          onEnd={async () => { if (!(await ask("End this offer? The normal price returns now."))) return; await save(endOffer(structuredClone(p))); toast.success(A("Offer ended")); }} />)}</div></>}
    {cUi}</Panel>);
}

/** one product on offer: price, %, last day, units and sections are edited in place; Save writes them together */
function OfferRow({ p, ok, promos, checked, onCheck, onEnd }: { p: Product; ok: boolean; promos: Promo[]; checked: boolean; onCheck: (c: boolean) => void; onEnd: () => void }) {
  const { A, lang } = useAdmin(); const shop = useShop(); const old = oldMainOf(p)!, left0 = p.offer?.floor !== undefined ? String(Math.max(0, (p.stock || 0) - p.offer.floor)) : "", day0 = p.offer?.until ? untilText(p.offer.until).slice(0, 10) : "";
  const key = [mainPrice(p), old, day0, left0, (p.promos || []).join()].join("|"); const init = () => ({ price: String(mainPrice(p)), old: String(old), day: day0, left: left0, promos: p.promos || [] as string[], stock: String(p.stock) });
  const [v, setV] = useState(init), [was, setWas] = useState(key), [edit, setEdit] = useState(false), [more, setMore] = useState(false), [busy, setBusy] = useState(false); if (was !== key) { setWas(key); setV(init()); }
  const n = Number(v.price), o = Number(v.old), pct = o > 0 && n > 0 ? Math.round((1 - n / o) * 1000) / 10 : 0, dirty = JSON.stringify(v) !== JSON.stringify(init()), secs = promos.filter((x) => promoItems(x, [p]).length), loose = p.variants.length > 0;
  const [now] = useState(() => Date.now()); const addDays = (d: number) => setV({ ...v, day: untilText(Math.max(now, v.day ? parseUntil(v.day) : 0) + d * 864e5).slice(0, 10) });
  const save = async () => {
    if (!(n > 0 && n < o)) return void toast.error(A("New offer price must be lower than the old price"), { duration: 6000 });
    const until = v.day ? parseUntil(v.day) : null; if (until && until < Date.now()) return void toast.error(A("The last day has already passed"), { duration: 6000 });
    const x = structuredClone(shop.products.find((y) => y.id === p.id)!); x.stock = Math.max(0, parseInt(v.stock, 10) || 0);
    if (Math.abs(o - old) > 0.004) { endOffer(x); setMainPrice(x, o); } // a new normal price: this is what returns after the offer
    startOffer(x, n, { until, qty: v.left ? Number(v.left) : null }); x.promos = v.promos; if (p.offer?.src && x.offer && until === p.offer.until && Math.abs(n - mainPrice(p)) < 0.004) x.offer.src = p.offer.src;
    setBusy(true); try { await shop.saveItem("products", x); toast.success(A("Offer saved")); } catch (e) { toast.error(String((e as Error).message || e), { duration: 8000 }); } setBusy(false);
  };
  const box = "h-10 rounded-lg border-[1.5px] border-line bg-white px-2 text-ink outline-none focus:border-brand-600", lab = "grid gap-1 text-xs font-bold text-muted";
  return (<article data-testid="off-row" className={cn("rounded-2xl border bg-white p-3", checked ? "border-brand-600" : "border-line")}>
    <div className="flex flex-wrap items-end gap-x-3.5 gap-y-2.5">
      {ok && <input type="checkbox" className="size-5 self-center accent-brand-600" checked={checked} onChange={(e) => onCheck(e.target.checked)} aria-label={pickT(lang, p.name)} data-testid="off-check" />}
      <ProductImage p={p} size="xs" className="size-14 self-center rounded-lg" />
      <div className="min-w-44 flex-1 self-center"><b className="block">{pickT(lang, p.name)}</b><small className="flex flex-wrap items-center gap-1 text-muted">{loose ? A("per kg") : p.size}{p.stock <= 0 && <span className="font-bold text-bad">{A("Out of stock")}</span>}{!p.active && <span className="font-bold text-bad">{A("Hidden")}</span>}{p.offer?.src === "flyer" && <span className="rounded-full bg-[#f6de82] px-2 font-bold text-ink">{A("Weekly flyer")}</span>}{secs.map((x) => <span key={x.id} className="rounded-full px-2 font-bold text-white" style={{ background: x.color }}>{pickT(lang, x.name)}</span>)}</small></div>
      <label className={lab}>{A("Offer price")}<input className={cn(box, "w-24 font-bold")} type="number" step="0.01" min={0} disabled={!ok} value={v.price} onChange={(e) => setV({ ...v, price: e.target.value })} data-testid="off-price" dir="ltr" /></label>
      <label className={lab}>{A("% off")}<input className={cn(box, "w-20")} type="number" step="1" min={1} max={95} disabled={!ok} value={pct} onChange={(e) => { const q = Number(e.target.value); if (q > 0 && q < 100) setV({ ...v, price: String(Math.round(o * (1 - q / 100) * 100) / 100) }); }} data-testid="off-row-pct" dir="ltr" /></label>
      <label className={lab}>{A("Last day")}<input className={cn(box, "w-40")} type="date" disabled={!ok} value={v.day} onChange={(e) => setV({ ...v, day: e.target.value })} data-testid="off-row-day" /><span className="sr-only" data-testid="off-ends">{p.offer?.until ? untilText(p.offer.until) : A("No end")}</span></label>
      {ok && <span className="flex items-center gap-1"><Btn className="min-h-10 px-5" disabled={!dirty || busy} onClick={() => void save()} data-testid="off-save">{A("Save")}</Btn><Btn variant="ghost" className="min-h-10" aria-expanded={more} onClick={() => setMore(!more)} data-testid="off-more">{A(more ? "Less" : "More")}</Btn><Btn variant="link" className="px-2 text-bad" onClick={onEnd} data-testid="off-end">{A("End offer")}</Btn></span>}</div>
    {more && ok && <div className="mt-3 flex flex-wrap items-end gap-x-5 gap-y-3 border-t border-line pt-3" data-testid="off-details">
      <label className={lab}>{A("Normal price (returns after the offer)")}<input className={cn(box, "w-28")} type="number" step="0.01" min={0} value={v.old} onChange={(e) => setV({ ...v, old: e.target.value })} data-testid="off-row-old" dir="ltr" /></label>
      <label className={lab}>{A("Units at this price")}<input className={cn(box, "w-28")} type="number" min={1} placeholder={A("No limit")} value={v.left} onChange={(e) => setV({ ...v, left: e.target.value })} data-testid="off-row-left" dir="ltr" /></label>
      <label className={lab}>{A("Stock")}<input className={cn(box, "w-24")} type="number" min={0} value={v.stock} onChange={(e) => setV({ ...v, stock: e.target.value })} data-testid="off-row-stock" dir="ltr" /></label>
      <span className="flex gap-1.5">{([[1, "+1 day"], [7, "+7 days"]] as const).map(([d, l]) => <button key={d} type="button" className="h-10 rounded-lg border-[1.5px] border-line px-3 text-sm font-bold" onClick={() => addDays(d)}>{A(l)}</button>)}{v.day && <button type="button" className="h-10 rounded-lg border-[1.5px] border-line px-3 text-sm font-bold" onClick={() => setV({ ...v, day: "" })}>{A("No end")}</button>}</span>
      <fieldset className="flex flex-wrap items-center gap-3 text-sm"><legend className="mb-1 text-xs font-bold text-muted">{A("Sections")}</legend>{promos.map((x) => <label key={x.id} className="flex items-center gap-1.5 font-semibold"><input type="checkbox" className="size-5 accent-brand-600" checked={v.promos.includes(x.id)} onChange={(e) => setV({ ...v, promos: e.target.checked ? [...v.promos, x.id] : v.promos.filter((y) => y !== x.id) })} />{pickT(lang, x.name)}</label>)}</fieldset>
      <Btn variant="ghost" className="min-h-10" onClick={() => setEdit(true)}>{A("Photos, name and sizes")}</Btn></div>}
    {edit && <ProductModal p={p} onClose={() => setEdit(false)} />}</article>);
}

function AddOffer({ onAdd, fixed, onPut }: { fixed?: Promo; onPut?: (p: Product) => Promise<void>; onAdd: (p: Product, price: number, o: { until?: number; qty?: number; section?: string }) => Promise<void> }) {
  const { A, lang } = useAdmin(); const shop = useShop(); const manual = promosOf(shop.settings);
  const [q, setQ] = useState(""); const [pct, setPct] = useState("10"); const [until, setUntil] = useState(""); const [qty, setQty] = useState(""); const [sec, setSec] = useState("");
  const hits = q.trim().length < 2 ? [] : shop.products.filter((p) => p.active && (!salePct(p) || (!!onPut && !promoItems(fixed!, [p]).length)) && [p.name.en, p.name.ar, p.code, p.barcode, p.brand].join(" ").toLowerCase().includes(q.trim().toLowerCase())).slice(0, 8);
  return (<div className="mb-4 rounded-xl border border-line bg-cream/50 p-3"><b className="mb-2 flex items-center gap-1.5 text-sm"><TagIcon className="size-4" />{A("Put a product on offer")}</b>
    <div className="flex flex-wrap gap-2"><input className={cn(inputCls, "min-w-56 flex-1")} placeholder={A("Type a name, code or barcode…")} value={q} onChange={(e) => setQ(e.target.value)} data-testid="off-q" />
      <label className="flex items-center gap-1"><input className={cn(inputCls, "w-20")} type="number" min={1} max={90} value={pct} onChange={(e) => setPct(e.target.value)} data-testid="off-pct" dir="ltr" /><span className="text-sm font-bold">{A("% off")}</span></label>
      <label className="flex items-center gap-1 text-sm font-bold">{A("Ends")}<input className={cn(inputCls, "w-40")} type="date" value={until} onChange={(e) => setUntil(e.target.value)} data-testid="off-until" /></label>
      <label className="flex items-center gap-1 text-sm font-bold">{A("Units")}<input className={cn(inputCls, "w-24")} type="number" min={1} value={qty} onChange={(e) => setQty(e.target.value)} placeholder={A("Optional")} data-testid="off-qty" /></label>
      {!fixed && <select className={cn(inputCls, "w-44")} value={sec} onChange={(e) => setSec(e.target.value)} data-testid="off-sec"><option value="">{A("Section")}: —</option>
        {manual.map((p) => <option key={p.id} value={p.id}>{pickT(lang, p.name)}</option>)}</select>}</div>
    {hits.length > 0 && <ul className="mt-2 grid gap-1">{hits.map((p) => { const now = Math.round(mainPrice(p) * (1 - Number(pct) / 100) * 100) / 100; return (
      <li key={p.id} className="flex items-center gap-2 rounded-lg bg-white px-2 py-1.5" data-testid="off-hit"><ProductImage p={p} size="xs" className="size-8" /><span className="flex-1 truncate text-sm">{pickT(lang, p.name)}</span>
        {salePct(p) > 0 ? <><small className="font-bold text-brand-700">{money(mainPrice(p), lang)}</small><Btn variant="ghost" data-testid="sec-put" onClick={async () => { await onPut!(p); setQ(""); }}><Plus className="size-4" />{A("Add to this section")}</Btn></> : <><small className="text-muted">{money(mainPrice(p), lang)} → <b className="text-brand-700">{money(now, lang)}</b></small>
        <Btn variant="ghost" disabled={!(Number(pct) > 0 && Number(pct) < 100)} data-testid="off-add" onClick={async () => {
          await onAdd(p, now, { ...(until ? { until: parseUntil(until) } : {}), ...(Number(qty) > 0 ? { qty: Number(qty) } : {}), ...(sec ? { section: sec } : {}) }); setQ(""); }}><Plus className="size-4" />{A("Put on offer")}</Btn></>}</li>); })}</ul>}
  </div>);
}

/* ---------------- Sections ---------------- */
function Sections() {
  const { A, lang, can } = useAdmin(); const shop = useShop(); const [ask, cUi] = useConfirm(); const ok = can("marketing.edit");
  const list = promosOf(shop.settings); const [edit, setEdit] = useState<Promo | null>(null), [openId, setOpenId] = useState("");
  const saveAll = async (l: Promo[]) => { try { await shop.saveSettings({ offers: { ...(shop.settings.offers || {}), promos: l.map((x, i) => ({ ...x, sort: i + 1 })) } }); toast.success(A("Saved")); } catch (e) { toast.error(String((e as Error).message), { duration: 6000 }); } };
  const move = (i: number, d: number) => { const l = [...list]; const j = i + d; if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; saveAll(l); };
  return (<Panel title="Sections" actions={ok && <Btn onClick={() => setEdit({ id: "", name: { en: "", ar: "" }, emoji: "⭐", color: "#2b8a3e", kind: "manual", active: true, home: false, sort: list.length + 1 })} data-testid="sec-add"><Plus className="size-4" />{A("Add section")}</Btn>}>
    <p className="mb-3 text-sm text-muted">{A("Sections of the offers page. Each one fills by its rule, and you can add products by hand. Empty sections are not shown on the home page.")}</p>
    <div className="grid gap-2">{list.map((x, i) => { const its = promoItems(x, shop.products), n = its.length, out = its.filter((p) => p.stock <= 0).length; return (
      <div key={x.id} className="rounded-xl border border-line bg-white p-3" data-testid={`sec-${x.id}`}><div className="flex flex-wrap items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {x.image ? <img src={x.image} alt="" className="size-11 rounded-xl object-cover" /> : its[0]?.image ? <ProductImage p={its[0]} size="xs" className="size-11 rounded-xl" /> : <span className="size-11 rounded-xl" style={{ background: x.color }} />}
        <div className="min-w-40 flex-1"><b>{pickT(lang, x.name)}</b><small className="block text-muted">{PROMO_KINDS[x.kind][lang]}{x.kind === "cat" ? ` · ${pickT(lang, shop.categories.find((k) => k.id === x.cat)?.name || { en: "", ar: "" })}` : x.value && x.kind !== "manual" && x.kind !== "all" ? ` · ${x.value}` : ""} · {n} {A("Products")}{out > 0 && ` (${out} ${A("sold out")})`}</small>
          {x.active && n - out === 0 && <small className="block font-bold text-[#8a5a00]" data-testid={`sec-empty-${x.id}`}>{A(x.hideEmpty ? "This section is empty and hidden from customers." : "This section is empty. Customers see its name with 0 products.")}</small>}</div>
        {x.home && <Tag tone="good">{A("Show on home page")}</Tag>}{!x.active && <Tag tone="warn">✕ {A("Active")}</Tag>}
        {ok && <><button className="p-1" title="↑" onClick={() => move(i, -1)}><ArrowUp className="size-4" /></button><button className="p-1" title="↓" onClick={() => move(i, 1)}><ArrowDown className="size-4" /></button>
          <Btn variant="ghost" aria-expanded={openId === x.id} onClick={() => setOpenId(openId === x.id ? "" : x.id)} data-testid={`sec-open-${x.id}`}>{A(openId === x.id ? "Close" : "Products and add")}</Btn>
          <Btn variant="link" onClick={() => setEdit(structuredClone(x))} data-testid={`sec-edit-${x.id}`}>{A("Edit")}</Btn>
          <button className="p-1 text-bad" title="✕" onClick={async () => { if (await ask("Delete section?")) saveAll(list.filter((y) => y.id !== x.id)); }}><Trash2 className="size-4" /></button></>}</div>
        {openId === x.id && <SectionProducts x={x} items={its} />}
      </div>); })}</div>
    {ok && <Btn variant="link" className="mt-2" onClick={() => saveAll(DEFAULT_PROMOS)}>↺ {A("Back to the starter sections")}</Btn>}
    {edit && <SectionModal p={edit} onClose={() => setEdit(null)} onSave={(x) => { const id = x.id || (x.name.en || "s").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "s" + Date.now().toString(36);
      const l = list.some((y) => y.id === x.id && x.id) ? list.map((y) => (y.id === x.id ? x : y)) : [...list, { ...x, id: list.some((y) => y.id === id) ? id + "-2" : id }]; saveAll(l); setEdit(null); }} />}
    {cUi}</Panel>);
}
/** what is inside one section: remove a product added by hand, add one that is already on offer, or put a new one on offer straight into it */
function SectionProducts({ x, items }: { x: Promo; items: Product[] }) {
  const { A, lang, can } = useAdmin(); const shop = useShop(); const ok = can("products.edit"); const [now] = useState(() => Date.now());
  const put = async (p: Product, on: boolean) => { const y = structuredClone(p); y.promos = on ? [...new Set([...(y.promos || []), x.id])] : (y.promos || []).filter((i) => i !== x.id);
    try { await shop.saveItem("products", y); toast.success(A("Saved")); } catch (e) { toast.error(String((e as Error).message), { duration: 6000 }); } };
  return (<div className="mt-3 border-t border-line pt-3" data-testid="sec-products">
    <ul className="mb-3 grid gap-1.5 md:grid-cols-2">{items.map((p) => { const rule = promoRule(x, p, now), hand = p.promos?.includes(x.id); return (
      <li key={p.id} className="flex items-center gap-2.5 rounded-lg bg-cream/60 px-2 py-1.5" data-testid="sec-item"><ProductImage p={p} size="xs" className="size-10 rounded-lg" />
        <span className="min-w-0 flex-1"><b className="block truncate text-sm">{pickT(lang, p.name)}</b><small className="text-muted"><b className="text-brand-700">{money(mainPrice(p), lang)}</b> <s>{money(oldMainOf(p) ?? 0, lang)}</s> · {A(rule ? "Added by the rule" : "Added by hand")}{p.stock <= 0 && <span className="font-bold text-bad"> · {A("Out of stock")}</span>}</small></span>
        {ok && hand && !rule && <button className="grid size-10 place-items-center text-bad" title={A("Remove it from this section")} aria-label={A("Remove it from this section")} onClick={() => void put(p, false)} data-testid="sec-item-x"><X className="size-5" /></button>}</li>); })}</ul>
    {ok && <AddOffer fixed={x} onPut={(p) => put(p, true)} onAdd={async (p, price, o) => { const y = startOffer(structuredClone(p), price, o); y.promos = [...new Set([...(y.promos || []), x.id])]; await shop.saveItem("products", y); toast.success(A("Offer saved")); }} />}
  </div>);
}
function SectionModal({ p, onClose, onSave }: { p: Promo; onClose: () => void; onSave: (p: Promo) => void }) {
  const { A, lang } = useAdmin(); const shop = useShop(); const [v, setV] = useState(p); const set = <K extends keyof Promo>(k: K, x: Promo[K]) => setV((o) => ({ ...o, [k]: x }));
  return (<Modal open onClose={onClose} wide={false} title={p.id ? "Edit section" : "Add section"} footer={<><Btn variant="ghost" onClick={onClose}>{A("Cancel")}</Btn><Btn onClick={() => { if (!(v.name.en.trim() || v.name.ar.trim())) return void toast.error(A("Write the name")); if (["price", "pct", "ends"].includes(v.kind) && !(Number(v.value) > 0)) return void toast.error(A("Write a number above 0")); if (v.kind === "cat" && !v.cat) return void toast.error(A("Choose a category")); onSave({ ...v, name: { en: v.name.en || v.name.ar, ar: v.name.ar || v.name.en } }); }} data-testid="sec-save">{A("Save")}</Btn></>}>
    <div className="grid gap-3">
      <div className="grid gap-2 sm:grid-cols-2">{(["en", "ar"] as const).map((l) => <label key={l} className="grid gap-1 text-sm font-bold">{A("Name")} ({l === "en" ? "English" : "عربي"})
        <input className={inputCls} dir={l === "ar" ? "rtl" : "ltr"} value={v.name[l]} onChange={(e) => set("name", { ...v.name, [l]: e.target.value } as Bi)} data-testid={`sec-name-${l}`} /></label>)}</div>
      <div className="grid gap-1 text-sm font-bold">{A("Picture (optional, shown to customers)")}<MediaInput value={v.image} onChange={(u) => set("image", u)} lang={lang} testid="sec-image" /></div>
      <div className="flex flex-wrap gap-3"><label className="grid gap-1 text-sm font-bold">{A("Colour")}<input type="color" className="h-11 w-16 rounded-lg border border-line" value={v.color} onChange={(e) => set("color", e.target.value)} /></label></div>
      <label className="grid gap-1 text-sm font-bold">{A("What goes in")}<select className={inputCls} value={v.kind} onChange={(e) => set("kind", e.target.value as Promo["kind"])} data-testid="sec-kind">
        {(Object.keys(PROMO_KINDS) as Promo["kind"][]).map((k) => <option key={k} value={k}>{PROMO_KINDS[k][lang]}</option>)}</select></label>
      <small className="-mt-1 text-muted">{A("Products can also be added to any section by hand.")}</small>
      {v.kind === "cat" && <select className={inputCls} value={v.cat || ""} onChange={(e) => set("cat", e.target.value)} aria-label={A("Choose a category")} data-testid="sec-cat"><option value="">{A("Choose a category")}</option>{shop.categories.map((x) => <option key={x.id} value={x.id}>{pickT(lang, x.name)}</option>)}</select>}
      {["price", "pct", "ends"].includes(v.kind) && <label className="grid gap-1 text-sm font-bold">{A(v.kind === "price" ? "Price (AED)" : v.kind === "ends" ? "Days" : "Min % off")}<input className={cn(inputCls, "w-32")} type="number" min={0} step="0.01" value={v.value ?? ""} onChange={(e) => set("value", Number(e.target.value))} data-testid="sec-value" dir="ltr" /></label>}
      <div className="flex flex-wrap gap-5"><label className="flex items-center gap-2"><Switch checked={v.home} onChange={(c) => set("home", c)} />{A("Show on home page")}</label>
        <label className="flex items-center gap-2"><Switch checked={v.active} onChange={(c) => set("active", c)} />{A("Active")}</label>
        <label className="flex items-center gap-2"><Switch checked={!!v.hideEmpty} onChange={(c) => set("hideEmpty", c)} />{A("Hide it while it is empty")}</label></div>
    </div></Modal>);
}

/* ---------------- Page look ---------------- */
function PageLook() {
  const { A, lang, can } = useAdmin(); const shop = useShop(); const cur = offersOf(shop.settings);
  const [v, setV] = useState(cur); const set = (k: keyof typeof v, x: unknown) => setV((o) => ({ ...o, [k]: x }));
  const bi = (k: "title" | "text", l: "en" | "ar", x: string) => set(k, { ...(v[k] as Bi), [l]: x });
  const ok = can("marketing.edit");
  return (<Panel title="Page look" actions={ok && <Btn onClick={async () => { try { const look = { title: v.title, text: v.text, image: v.image }; await shop.saveSettings({ offers: { ...(shop.settings.offers || {}), ...look } }); toast.success(A("Saved")); } catch (e) { toast.error(String((e as Error).message), { duration: 6000 }); } }} data-testid="off-look-save">{A("Save")}</Btn>}>
    <p className="mb-3 text-sm text-muted">{A("Title and text at the top of the offers page. The flyer always comes first under them.")}</p>
    <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
      <div className="grid gap-3">
        <div className="grid gap-2 sm:grid-cols-2">{(["en", "ar"] as const).map((l) => <label key={l} className="grid gap-1 text-sm font-bold">{A("Title")} ({l === "en" ? "English" : "عربي"})
          <input className={inputCls} dir={l === "ar" ? "rtl" : "ltr"} value={v.title[l]} onChange={(e) => bi("title", l, e.target.value)} data-testid={`off-title-${l}`} /></label>)}</div>
        <div className="grid gap-2 sm:grid-cols-2">{(["en", "ar"] as const).map((l) => <label key={l} className="grid gap-1 text-sm font-bold">{A("Text under the title")} ({l === "en" ? "English" : "عربي"})
          <textarea className={inputCls} rows={2} dir={l === "ar" ? "rtl" : "ltr"} value={v.text[l]} onChange={(e) => bi("text", l, e.target.value)} /></label>)}</div>
        <div className="grid gap-1 text-sm font-bold">{A("Picture (optional)")}<MediaInput value={v.image} onChange={(u) => set("image", u)} lang={lang} testid="off-image" /></div>
      </div>
      <div><b className="mb-1 block text-xs text-muted">{A("Preview")}</b><div className="rounded-2xl border border-line bg-[#FBFBF6] bg-cover bg-center p-6" style={v.image ? { backgroundImage: `linear-gradient(#2c361fb8,#2c361fb8),url("${v.image}")`, color: "#fff" } : undefined} data-testid="off-preview"><b className="block text-3xl">{v.title[lang]}</b><p className="mt-1">{v.text[lang]}</p></div></div>
    </div></Panel>);
}

/* ---------------- Expiring soon (ADMIN ONLY) ---------------- */
export function useExpiring() {
  const batches = useShop((s) => s.batches), products = useShop((s) => s.products), cfg = useShop((s) => s.staff_config);
  return useMemo(() => { const r = expiryRules(cfg);
    return batches.filter((b) => !b.done && b.qty > 0).map((b) => ({ b, p: products.find((p) => p.id === b.product), days: daysLeft(b.expires) }))
      .filter((x) => x.p && x.days <= r.warnDays).sort((a, b) => a.days - b.days) as { b: Batch; p: Product; days: number }[]; }, [batches, products, cfg]);
}

function Expiring() {
  const { A, lang } = useAdmin(); const shop = useShop(); const rows = useExpiring(); const rules = expiryRules(shop.staff_config);
  const promos = promosOf(shop.settings).filter((p) => p.kind === "manual");
  const due = rows.filter((r) => r.days >= 0), gone = rows.filter((r) => r.days < 0);
  const approve = async (r: { b: Batch; p: Product; days: number }, pct: number, section: string) => {
    const p = structuredClone(r.p); const base = oldMainOf(p) ?? mainPrice(p);
    startOffer(p, Math.round(base * (1 - pct / 100) * 100) / 100, { until: offerEndFor(r.b.expires), qty: Math.min(r.b.qty, p.stock || r.b.qty) });
    if (section) p.promos = [...new Set([...(p.promos || []), section])];
    await shop.saveItem("products", p); await shop.saveItem("batches", { ...r.b, offered: true });
    toast.success(A("Approved: the offer ends by itself the day before expiry or when this quantity is sold."), { duration: 6000 });
  };
  return (<>
    <div className="mb-3 flex items-start gap-2 rounded-xl border border-warn/40 bg-[#fff8e6] p-3 text-sm" data-testid="exp-private"><AlertTriangle className="mt-0.5 size-4 shrink-0 text-warn" />
      <span><b>{A("Admin only")}.</b> {A("Only you and staff see this. Customers never see batches, dates or anything about expiry.")}</span></div>
    <Panel title="Needs your OK">
      {!due.length ? <p className="py-4 text-center text-muted">{A("Nothing is close to expiry.")}</p> :
        <div className="grid gap-2">{due.map((r) => <ApproveRow key={r.b.id} r={r} rules={rules} promos={promos} onApprove={approve}
          onSkip={() => shop.saveItem("batches", { ...r.b, offered: true })} />)}</div>}
    </Panel>
    {gone.length > 0 && <Panel title="Expired: take off the shelf"><div className="grid gap-2">{gone.map((r) => (
      <div key={r.b.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-bad/40 bg-red-50 p-3" data-testid="exp-gone">
        <ProductImage p={r.p} size="xs" className="size-10" /><div className="min-w-40 flex-1"><b>{pickT(lang, r.p.name)}</b>
          <small className="block text-bad">{r.b.expires} · {r.b.qty} {A("Units")}{r.b.batch ? ` · ${r.b.batch}` : ""}</small></div>
        <Btn variant="ghost" data-testid="exp-remove-stock" onClick={async () => { await shop.saveItem("products", { ...r.p, stock: Math.max(0, (r.p.stock || 0) - r.b.qty) }); await shop.saveItem("batches", { ...r.b, done: true });
          toast.success(A("Stock reduced")); }}>{A("Remove from stock")} (−{r.b.qty})</Btn>
        <Btn variant="link" onClick={() => shop.saveItem("batches", { ...r.b, done: true })}>{A("Mark done")}</Btn></div>))}</div></Panel>}
    <RulesPanel />
    <BatchesPanel />
  </>);
}

function ApproveRow({ r, rules, promos, onApprove, onSkip }: { r: { b: Batch; p: Product; days: number }; rules: ReturnType<typeof expiryRules>; promos: Promo[];
  onApprove: (r: { b: Batch; p: Product; days: number }, pct: number, sec: string) => Promise<void>; onSkip: () => void }) {
  const { A, lang } = useAdmin(); const sug = suggestPct(r.days, rules.steps); const [pct, setPct] = useState(String(sug || rules.steps[0]?.pct || 20)); const [sec, setSec] = useState(rules.section);
  const base = oldMainOf(r.p) ?? mainPrice(r.p); const now = Math.round(base * (1 - Number(pct) / 100) * 100) / 100;
  return (<div className={cn("flex flex-wrap items-center gap-3 rounded-xl border bg-white p-3", r.days <= 1 ? "border-bad/50" : "border-warn/50")} data-testid="exp-row">
    <ProductImage p={r.p} size="xs" className="size-11" />
    <div className="min-w-44 flex-1"><b>{pickT(lang, r.p.name)}</b>
      <small className="block text-muted">{r.b.qty} {A("Units")}{r.b.batch ? ` · ${r.b.batch}` : ""} · {r.b.expires} · <b className={r.days <= 1 ? "text-bad" : "text-warn"}>{r.days === 0 ? A("today") : `${r.days} ${A("days")}`}</b></small>
      {r.b.offered && <Tag tone="good">{A("Already on offer")}</Tag>}</div>
    <small className="text-muted">{A("Suggested")}: {sug}%</small>
    <input className="w-16 rounded-lg border border-line px-2 py-1" type="number" min={1} max={95} value={pct} onChange={(e) => setPct(e.target.value)} aria-label="%" data-testid="exp-pct" dir="ltr" /><span>%</span>
    <small>{money(base, lang)} {lang === "ar" ? "←" : "→"} <b className="text-brand-700">{money(now, lang)}</b></small>
    <select className="rounded-lg border border-line px-2 py-1" value={sec} onChange={(e) => setSec(e.target.value)} aria-label={A("Section")}><option value="">—</option>
      {promos.map((p) => <option key={p.id} value={p.id}>{pickT(lang, p.name)}</option>)}</select>
    {!r.b.offered && <><Btn onClick={() => onApprove(r, Number(pct), sec)} disabled={!(Number(pct) > 0 && Number(pct) < 100)} data-testid="exp-approve">{A("Approve offer")}</Btn>
      <Btn variant="link" onClick={onSkip}>{A("Not now")}</Btn></>}
  </div>);
}

function RulesPanel() {
  const { A, lang, can } = useAdmin(); const shop = useShop(); const cur = expiryRules(shop.staff_config); const [v, setV] = useState(cur);
  const promos = promosOf(shop.settings).filter((p) => p.kind === "manual"); const ok = can("products.edit") || can("marketing.edit");
  return (<Panel title="Rules" actions={ok && <Btn data-testid="exp-rules-save" onClick={async () => { await shop.saveItem("staff_config", { id: "expiry", warnDays: v.warnDays, steps: v.steps, section: v.section }); toast.success(A("Saved")); }}>{A("Save")}</Btn>}>
    <div className="grid gap-3">
      <label className="flex flex-wrap items-center gap-2 text-sm font-bold">{A("Warn this many days before expiry")}<input className={cn(inputCls, "w-20")} type="number" min={1} max={60} value={v.warnDays} onChange={(e) => setV({ ...v, warnDays: Number(e.target.value) })} data-testid="exp-warn" dir="ltr" /></label>
      <b className="text-sm">{A("Suggested discount steps")}</b>
      {v.steps.map((s, i) => (<div key={i} className="flex flex-wrap items-center gap-2 text-sm" data-testid="exp-step">
        <input className={cn(inputCls, "w-16")} type="number" min={0} value={s.days} onChange={(e) => setV({ ...v, steps: v.steps.map((x, n) => (n === i ? { ...x, days: Number(e.target.value) } : x)) })} dir="ltr" aria-label={A("days")} />{A("days left or less")} →
        <input className={cn(inputCls, "w-16")} type="number" min={1} max={95} value={s.pct} onChange={(e) => setV({ ...v, steps: v.steps.map((x, n) => (n === i ? { ...x, pct: Number(e.target.value) } : x)) })} dir="ltr" aria-label="%" data-testid="exp-step-pct" />%
        <button className="p-1 text-bad" title="✕" onClick={() => setV({ ...v, steps: v.steps.filter((_, n) => n !== i) })}><Trash2 className="size-4" /></button></div>))}
      <Btn variant="ghost" className="w-fit" onClick={() => setV({ ...v, steps: [...v.steps, { days: 2, pct: 40 }] })}><Plus className="size-4" />{A("Add step")}</Btn>
      <label className="flex flex-wrap items-center gap-2 text-sm font-bold">{A("Put approved items in section")}<select className={cn(inputCls, "w-48")} value={v.section} onChange={(e) => setV({ ...v, section: e.target.value })}><option value="">—</option>
        {promos.map((p) => <option key={p.id} value={p.id}>{pickT(lang, p.name)}</option>)}</select></label>
      <Btn variant="link" className="w-fit" onClick={() => setV(EXPIRY_DEFAULT)}>↺</Btn>
    </div></Panel>);
}

function BatchesPanel() {
  const { A, lang, can } = useAdmin(); const shop = useShop(); const [ask, cUi] = useConfirm(); const ok = can("products.edit");
  const [showDone, setShowDone] = useState(false); const [edit, setEdit] = useState<Batch | null>(null);
  const list = shop.batches.filter((b) => showDone || !b.done).slice().sort((a, b) => a.expires.localeCompare(b.expires));
  return (<Panel title="All batches" actions={<div className="flex flex-wrap gap-2">{ok && <ExcelBar def={batchesDef()} rows={shop.batches} testid="xl-batches" />}
    {ok && <Btn onClick={() => setEdit({ id: "", product: "", qty: 0, expires: "" })} data-testid="batch-add"><Plus className="size-4" />{A("Add batch")}</Btn>}</div>}>
    <label className="mb-2 flex items-center gap-2 text-sm"><Switch checked={showDone} onChange={setShowDone} />{A("Show finished")}</label>
    <Table><thead><tr><th>{A("Product")}</th><th>{A("Batch / lot no.")}</th><th>{A("Quantity")}</th><th>{A("Production date")}</th><th>{A("Expiry date")}</th><th /></tr></thead>
      <tbody>{list.map((b) => { const p = shop.products.find((x) => x.id === b.product); const d = daysLeft(b.expires); return (
        <tr key={b.id} data-testid="batch-row" className={b.done ? "opacity-50" : ""}><td><b>{p ? pickT(lang, p.name) : b.product}</b></td><td>{b.batch || "—"}</td><td>{b.qty}</td><td>{b.made || "—"}</td>
          <td><span className={cn("font-bold", d < 0 ? "text-bad" : d <= 5 ? "text-warn" : "")}>{b.expires}</span>{b.done && <small className="ms-1">({A("finished")})</small>}</td>
          <td className="whitespace-nowrap">{ok && <><Btn variant="link" onClick={() => setEdit(structuredClone(b))}>{A("Edit")}</Btn>
            <button className="ms-2 p-1 text-bad" title="✕" onClick={async () => { if (await ask("Delete batch?")) shop.removeItem("batches", b.id); }}><Trash2 className="size-4" /></button></>}</td></tr>); })}</tbody></Table>
    {edit && <BatchModal b={edit} onClose={() => setEdit(null)} />}{cUi}</Panel>);
}
function BatchModal({ b, onClose }: { b: Batch; onClose: () => void }) {
  const { A, lang } = useAdmin(); const shop = useShop(); const [v, setV] = useState(b); const [q, setQ] = useState(() => { const p = shop.products.find((x) => x.id === b.product); return p ? pickT(lang, p.name) : ""; });
  const hits = q.length < 2 || v.product ? [] : shop.products.filter((p) => [p.name.en, p.name.ar, p.code, p.barcode].join(" ").toLowerCase().includes(q.toLowerCase())).slice(0, 6);
  const save = async () => { if (!v.product) return toast.error(A("Pick a product"), { duration: 6000 }); if (!v.expires) return toast.error(A("Expiry date is required"), { duration: 6000 });
    await shop.saveItem("batches", { ...v, at: v.at || Date.now() }); toast.success(A("Saved")); onClose(); };
  return (<Modal open onClose={onClose} wide={false} title={b.id ? "Edit" : "Add batch"} footer={<><Btn variant="ghost" onClick={onClose}>{A("Cancel")}</Btn><Btn onClick={save} data-testid="batch-save">{A("Save")}</Btn></>}>
    <div className="grid gap-3">
      <label className="grid gap-1 text-sm font-bold">{A("Product")}<input className={inputCls} value={q} onChange={(e) => { setQ(e.target.value); setV({ ...v, product: "" }); }} placeholder={A("Type a name, code or barcode…")} data-testid="batch-q" /></label>
      {hits.length > 0 && <ul className="grid gap-1">{hits.map((p) => <li key={p.id}><button type="button" className="w-full rounded-lg border border-line px-2 py-1 text-start text-sm hover:bg-brand-50" data-testid="batch-hit"
        onClick={() => { setV({ ...v, product: p.id }); setQ(pickT(lang, p.name)); }}>{pickT(lang, p.name)} <small className="text-muted">{p.code}</small></button></li>)}</ul>}
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="grid gap-1 text-sm font-bold">{A("Batch / lot no.")}<input className={inputCls} value={v.batch || ""} onChange={(e) => setV({ ...v, batch: e.target.value })} /></label>
        <label className="grid gap-1 text-sm font-bold">{A("Quantity")}<input className={inputCls} type="number" min={0} value={v.qty || ""} onChange={(e) => setV({ ...v, qty: Number(e.target.value) })} data-testid="batch-qty" /></label>
        <label className="grid gap-1 text-sm font-bold">{A("Production date")}<input className={inputCls} type="date" value={v.made || ""} onChange={(e) => setV({ ...v, made: e.target.value })} /></label>
        <label className="grid gap-1 text-sm font-bold">{A("Expiry date")}<input className={inputCls} type="date" value={v.expires} onChange={(e) => setV({ ...v, expires: e.target.value })} data-testid="batch-exp" /></label></div>
      <label className="grid gap-1 text-sm font-bold">{A("Note")}<input className={inputCls} value={v.note || ""} onChange={(e) => setV({ ...v, note: e.target.value })} /></label>
    </div></Modal>);
}
