"use client";
// Offers (D-55): everything about the "On sale" page in one admin page — how the page looks,
// which products are on offer, their offer prices, adding and ending offers.
import { useMemo, useState } from "react";
import Link from "next/link";
import { ExternalLink, Plus, Tag as TagIcon } from "lucide-react";
import { toast } from "sonner";
import { useShop } from "@/lib/store";
import type { Bi, Product } from "@/lib/types";
import { cn, money, pickT } from "./util";
import { Btn, Panel, Table, inputCls, useAdmin, useConfirm } from "./kit";
import { AR } from "./i18n";
import { MediaInput } from "../media/MediaLibrary";
import { ProductImage } from "../shop/bits";
import { OffersHero } from "../shop/OffersHero";
import { endOffer, mainPrice, oldMainOf, salePct, startOffer, OFFERS_DEFAULT, offersOf } from "@/lib/catalog-model";

Object.assign(AR, {
  "Offers": "العروض", "The “On sale” page: how it looks and which products are on offer.": "صفحة «العروض»: شكلها والمنتجات المعروضة فيها.", "Open the page": "فتح الصفحة",
  "Page look": "شكل الصفحة", "Title": "العنوان", "Text under the title": "النص تحت العنوان", "Emoji": "إيموجي", "Background colour": "لون الخلفية", "Picture (optional)": "صورة (اختياري)",
  "Products on offer": "المنتجات المعروضة", "Was": "كان", "Now": "الآن", "Offer price": "سعر العرض", "End offer": "إنهاء العرض", "End all offers": "إنهاء كل العروض",
  "End all offers? Prices go back to the old prices.": "إنهاء كل العروض؟ ترجع الأسعار إلى الأسعار القديمة.", "Offer ended": "انتهى العرض", "Offer saved": "تم حفظ العرض",
  "Put a product on offer": "إضافة منتج إلى العروض", "Type a name, code or barcode…": "اكتب الاسم أو الكود أو الباركود…", "% off": "% خصم", "Put on offer": "إضافة للعروض",
  "No products on offer yet.": "لا توجد منتجات في العروض بعد.", "Loose items: prices per kg / L.": "المنتجات بالوزن: الأسعار لكل كغ / لتر.", "Saved": "تم الحفظ", "Preview": "معاينة",
  "Also in bulk: Products → select → “Put on offer: % off” or “End offer”. Or Excel: the old_price column.": "أيضاً بشكل جماعي: المنتجات ← اختيار ← «إضافة للعروض: % خصم» أو «إنهاء العرض». أو عبر Excel: عمود old_price.",
  "New offer price must be lower than the old price": "سعر العرض يجب أن يكون أقل من السعر القديم",
});

export function OffersPage() {
  const { A, lang, can } = useAdmin(); const shop = useShop(); const [ask, cUi] = useConfirm();
  const ok = can("marketing.edit") && can("products.edit");
  const on = useMemo(() => shop.products.filter((p) => salePct(p) > 0).sort((a, b) => salePct(b) - salePct(a)), [shop.products]);
  const save = async (p: Product) => { try { await shop.saveItem("products", p); } catch (e) { toast.error(String((e as Error).message), { duration: 6000 }); throw e; } };
  return (<div>
    <div className="mb-1 flex flex-wrap items-center gap-3"><h1 className="me-auto text-2xl font-extrabold">🏷️ {A("Offers")}</h1>
      <Link href={`/${lang}/sale/`} target="_blank" className="inline-flex items-center gap-1 text-sm font-bold text-brand-700 underline">{A("Open the page")}<ExternalLink className="size-4" /></Link></div>
    <p className="mb-4 text-sm text-muted">{A("The “On sale” page: how it looks and which products are on offer.")}</p>
    <PageLook />
    <Panel title="Products on offer" actions={ok && on.length > 0 && <Btn variant="ghost" data-testid="off-end-all" onClick={async () => {
      if (!(await ask("End all offers? Prices go back to the old prices."))) return; for (const p of on) await save(endOffer(structuredClone(p))); toast.success(A("Offer ended")); }}>{A("End all offers")}</Btn>}>
      <p className="mb-2 text-xs text-muted">{A("Loose items: prices per kg / L.")} {A("Also in bulk: Products → select → “Put on offer: % off” or “End offer”. Or Excel: the old_price column.")}</p>
      {ok && <AddOffer onAdd={async (p, price) => { await save(startOffer(structuredClone(p), price)); toast.success(A("Offer saved")); }} />}
      {!on.length ? <p className="py-6 text-center text-muted">{A("No products on offer yet.")}</p> :
        <Table><thead><tr><th /><th>{A("Product")}</th><th>{A("Was")}</th><th>{A("Now")}</th><th>%</th><th>{A("Offer price")}</th><th /></tr></thead>
          <tbody>{on.map((p) => <OfferRow key={p.id} p={p} ok={ok} onSave={async (price) => {
            const o = oldMainOf(p)!; if (!(price > 0 && price < o)) return toast.error(A("New offer price must be lower than the old price"), { duration: 6000 });
            await save(startOffer(structuredClone(p), price)); toast.success(A("Offer saved")); }}
            onEnd={async () => { await save(endOffer(structuredClone(p))); toast.success(A("Offer ended")); }} />)}</tbody></Table>}
    </Panel>{cUi}
  </div>);
}

function OfferRow({ p, ok, onSave, onEnd }: { p: Product; ok: boolean; onSave: (n: number) => void; onEnd: () => void }) {
  const { A, lang } = useAdmin(); const [v, setV] = useState(String(mainPrice(p)));
  return (<tr data-testid="off-row">
    <td className="w-12"><ProductImage p={p} size="xs" className="size-10" /></td>
    <td><b>{pickT(lang, p.name)}</b></td>
    <td><s className="text-muted">{money(oldMainOf(p)!, lang)}</s></td><td><b className="text-brand-700">{money(mainPrice(p), lang)}</b></td>
    <td><span className="rounded-full bg-accent px-2 py-0.5 text-xs font-bold text-white">-{salePct(p)}%</span></td>
    <td>{ok ? <span className="flex gap-1"><input className="w-24 rounded-lg border border-line px-2 py-1" type="number" step="0.01" min={0} value={v} onChange={(e) => setV(e.target.value)} aria-label={A("Offer price")} data-testid="off-price" dir="ltr" />
      <Btn variant="ghost" onClick={() => onSave(Number(v))} data-testid="off-save">{A("Save")}</Btn></span> : money(mainPrice(p), lang)}</td>
    <td>{ok && <Btn variant="link" className="text-bad" onClick={onEnd} data-testid="off-end">{A("End offer")}</Btn>}</td></tr>);
}

function AddOffer({ onAdd }: { onAdd: (p: Product, price: number) => Promise<void> }) {
  const { A, lang } = useAdmin(); const shop = useShop(); const [q, setQ] = useState(""); const [pct, setPct] = useState("10");
  const hits = q.trim().length < 2 ? [] : shop.products.filter((p) => p.active && !salePct(p) && [p.name.en, p.name.ar, p.code, p.barcode, p.brand].join(" ").toLowerCase().includes(q.trim().toLowerCase())).slice(0, 8);
  return (<div className="mb-4 rounded-xl border border-line bg-cream/50 p-3"><b className="mb-2 flex items-center gap-1.5 text-sm"><TagIcon className="size-4" />{A("Put a product on offer")}</b>
    <div className="flex flex-wrap gap-2"><input className={cn(inputCls, "min-w-56 flex-1")} placeholder={A("Type a name, code or barcode…")} value={q} onChange={(e) => setQ(e.target.value)} data-testid="off-q" />
      <label className="flex items-center gap-1"><input className={cn(inputCls, "w-20")} type="number" min={1} max={90} value={pct} onChange={(e) => setPct(e.target.value)} data-testid="off-pct" dir="ltr" /><span className="text-sm font-bold">{A("% off")}</span></label></div>
    {hits.length > 0 && <ul className="mt-2 grid gap-1">{hits.map((p) => { const now = Math.round(mainPrice(p) * (1 - Number(pct) / 100) * 100) / 100; return (
      <li key={p.id} className="flex items-center gap-2 rounded-lg bg-white px-2 py-1.5" data-testid="off-hit"><ProductImage p={p} size="xs" className="size-8" /><span className="flex-1 truncate text-sm">{pickT(lang, p.name)}</span>
        <small className="text-muted">{money(mainPrice(p), lang)} → <b className="text-brand-700">{money(now, lang)}</b></small>
        <Btn variant="ghost" disabled={!(Number(pct) > 0 && Number(pct) < 100)} onClick={async () => { await onAdd(p, now); setQ(""); }} data-testid="off-add"><Plus className="size-4" />{A("Put on offer")}</Btn></li>); })}</ul>}
  </div>);
}

function PageLook() {
  const { A, lang, can } = useAdmin(); const shop = useShop(); const cur = offersOf(shop.settings);
  const [v, setV] = useState(cur); const set = (k: keyof typeof v, x: unknown) => setV((o) => ({ ...o, [k]: x }));
  const bi = (k: "title" | "text", l: "en" | "ar", x: string) => set(k, { ...(v[k] as Bi), [l]: x });
  const ok = can("marketing.edit");
  return (<Panel title="Page look" actions={ok && <Btn onClick={async () => { try { await shop.saveSettings({ offers: v }); toast.success(A("Saved")); } catch (e) { toast.error(String((e as Error).message), { duration: 6000 }); } }} data-testid="off-look-save">{A("Save")}</Btn>}>
    <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
      <div className="grid gap-3">
        <div className="grid gap-2 sm:grid-cols-2">{(["en", "ar"] as const).map((l) => <label key={l} className="grid gap-1 text-sm font-bold">{A("Title")} ({l === "en" ? "English" : "عربي"})
          <input className={inputCls} dir={l === "ar" ? "rtl" : "ltr"} value={v.title[l]} onChange={(e) => bi("title", l, e.target.value)} data-testid={`off-title-${l}`} /></label>)}</div>
        <div className="grid gap-2 sm:grid-cols-2">{(["en", "ar"] as const).map((l) => <label key={l} className="grid gap-1 text-sm font-bold">{A("Text under the title")} ({l === "en" ? "English" : "عربي"})
          <textarea className={inputCls} rows={2} dir={l === "ar" ? "rtl" : "ltr"} value={v.text[l]} onChange={(e) => bi("text", l, e.target.value)} /></label>)}</div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="grid gap-1 text-sm font-bold">{A("Emoji")}<input className={cn(inputCls, "w-20 text-center text-xl")} value={v.emoji} onChange={(e) => set("emoji", e.target.value)} /></label>
          <label className="grid gap-1 text-sm font-bold">{A("Background colour")}<input type="color" className="h-11 w-16 rounded-lg border border-line" value={v.color} onChange={(e) => set("color", e.target.value)} /></label>
          <Btn variant="link" onClick={() => setV(OFFERS_DEFAULT)}>↺</Btn></div>
        <div className="grid gap-1 text-sm font-bold">{A("Picture (optional)")}<MediaInput value={v.image} onChange={(u) => set("image", u)} lang={lang} testid="off-image" /></div>
      </div>
      <div><b className="mb-1 block text-xs text-muted">{A("Preview")}</b><OffersHero o={v} lang={lang} /></div>
    </div></Panel>);
}

