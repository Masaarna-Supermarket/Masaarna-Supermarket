"use client";
// Weekly flyer (D-60): Admin > Offers > Weekly flyer. Shown on masaarnasupermarket.ae/offers until the end day.
// A product linked to a flyer line is never dearer than the flyer: saving puts it on offer at the flyer price until the end day (old price comes back by itself).
import { useMemo, useState } from "react";
import { ExternalLink, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useShop } from "@/lib/store";
import { mainPrice, parseUntil, startOffer, untilText } from "@/lib/catalog-model";
import type { Bi, Flyer, FlyerItem, Product } from "@/lib/types";
import { MediaInput } from "../media/MediaLibrary";
import { cn, money, pickT } from "./util";
import { Btn, Panel, Tag, inputCls, useAdmin, useConfirm } from "./kit";
import { SITE_URL } from "./pages-website";

const UNITS: Bi[] = [{ ar: "كيلو", en: "kg" }, { ar: "حبة", en: "piece" }, { ar: "بوكس", en: "box" }, { ar: "بوكسين", en: "2 boxes" }, { ar: "حبتين", en: "2 pieces" }, { ar: "ربطة", en: "bunch" }, { ar: "عبوة", en: "pack" }];
const EMPTY: Flyer = { on: false, title: { ar: "عروض الأسبوع", en: "Weekly offers" }, until: 0, image: "", items: [] };
/** the size of the product that this flyer line sells: 1 kg for loose items, the product itself when it is not loose */
export const unitOk = (it: FlyerItem, p: Product) => (p.variants.length ? it.unit.en === "kg" : it.unit.en !== "kg");
export const flyerState = (it: FlyerItem, p?: Product): "none" | "unit" | "lower" | "same" => (!p ? "none" : !unitOk(it, p) ? "unit" : mainPrice(p) > it.price + 0.005 ? "lower" : "same");

export function WeeklyFlyer() {
  const { lang, A, can } = useAdmin(); const shop = useShop(); const saved = shop.settings.offers?.flyer || EMPTY; const [ask, cUi] = useConfirm();
  const [f, setF] = useState<Flyer>(() => structuredClone(saved)), [busy, setBusy] = useState(false), [pick, setPick] = useState(""), [q, setQ] = useState("");
  const by = useMemo(() => new Map(shop.products.map((p) => [p.id, p])), [shop.products]), ok = can("marketing.edit") && can("products.edit");
  const set = (p: Partial<Flyer>) => setF({ ...f, ...p }), put = (id: string, p: Partial<FlyerItem>) => set({ items: f.items.map((x) => (x.id === id ? { ...x, ...p } : x)) });
  const lower = f.items.filter((x) => flyerState(x, by.get(x.product || "")) === "lower"), date = f.until ? untilText(f.until).slice(0, 10) : "";
  const hits = q.trim().length < 2 ? [] : shop.products.filter((p) => p.active && [p.name.ar, p.name.en, p.code, p.barcode].join(" ").toLowerCase().includes(q.trim().toLowerCase())).slice(0, 7);
  const save = async (on: boolean) => {
    if (on && !(f.until > Date.now())) return void toast.error(A("Choose the last day of the flyer"), { duration: 6000 });
    if (f.items.some((x) => !(x.price > 0) || !(x.name.ar || x.name.en))) return void toast.error(A("Every line needs a name and a price"), { duration: 6000 });
    if (on && lower.length && !(await ask(`${A("These products go on offer at the flyer price until the last day:")} ${lower.map((x) => pickT(lang, x.name)).join(lang === "ar" ? "، " : ", ")}`))) return;
    setBusy(true);
    try {
      if (on) for (const x of lower) await shop.saveItem("products", startOffer(structuredClone(by.get(x.product!)!), x.price, { until: f.until }));
      const n = { ...f, on }; await shop.saveSettings({ offers: { ...(useShop.getState().settings.offers || {}), flyer: n } }); setF(n); toast.success(A(on ? "Saved. It is on the website now." : "Saved. The flyer is not on the website."), { duration: 5000 });
    } catch (e) { toast.error(String((e as Error).message || e), { duration: 8000 }); } setBusy(false);
  };
  return (<Panel title="Weekly flyer" actions={<><a className="inline-flex items-center gap-1 text-sm font-bold text-brand-700 underline" href={`${SITE_URL}/${lang === "en" ? "en/" : ""}offers`} target="_blank" rel="noopener">{A("Open the page")}<ExternalLink className="size-4" /></a>
      {saved.on && saved.until > 0 ? <Tag tone={date && f.until > 0 ? "good" : "warn"}>{A("On the website until")} <bdi>{untilText(saved.until).slice(0, 10)}</bdi></Tag> : <Tag tone="warn">{A("Not on the website")}</Tag>}</>}>
    <p className="mb-3 text-sm text-muted">{A("Customers see the flyer picture and one card per product. A product is never dearer than the flyer: if the shop price is higher, it goes on offer at the flyer price and returns by itself after the last day.")}</p>
    <div className="mb-4 grid gap-3 md:grid-cols-[1fr_1fr_190px]">{(["ar", "en"] as const).map((l) => <label key={l} className="grid content-start gap-1 text-sm font-bold">{A("Title")} ({l === "ar" ? "عربي" : "English"})<input className={inputCls} dir={l === "ar" ? "rtl" : "ltr"} value={f.title[l]} onChange={(e) => set({ title: { ...f.title, [l]: e.target.value } })} data-testid={`fl-title-${l}`} /></label>)}
      <label className="grid content-start gap-1 text-sm font-bold">{A("Last day")}<input type="date" className={inputCls} value={date} onChange={(e) => set({ until: e.target.value ? parseUntil(e.target.value) : 0 })} data-testid="fl-until" /></label></div>
    <div className="mb-4 grid gap-1"><span className="text-sm font-bold">{A("Flyer picture")}</span><MediaInput value={f.image} onChange={(image) => set({ image })} kind="image" lang={lang} testid="fl-image" /></div>
    <div className="grid gap-2" data-testid="fl-items">{f.items.map((x) => { const p = by.get(x.product || ""), st = flyerState(x, p); return (
      <div key={x.id} className="rounded-xl border border-line p-2.5" data-testid="fl-item"><div className="flex flex-wrap items-center gap-2">
        <input className={cn(inputCls, "min-w-32 flex-1")} dir="rtl" placeholder="الاسم" value={x.name.ar} onChange={(e) => put(x.id, { name: { ...x.name, ar: e.target.value } })} aria-label="الاسم" /><input className={cn(inputCls, "min-w-32 flex-1")} dir="ltr" placeholder="Name" value={x.name.en} onChange={(e) => put(x.id, { name: { ...x.name, en: e.target.value } })} aria-label="Name" />
        <select className={cn(inputCls, "w-28")} value={x.unit.en} onChange={(e) => put(x.id, { unit: UNITS.find((u) => u.en === e.target.value) || UNITS[0] })} aria-label={A("Sold as")}>{UNITS.map((u) => <option key={u.en} value={u.en}>{u[lang]}</option>)}</select>
        <input className={cn(inputCls, "w-24 font-bold")} type="number" step="0.01" min={0} dir="ltr" value={x.price || ""} onChange={(e) => put(x.id, { price: Number(e.target.value) })} aria-label={A("Price")} data-testid="fl-price" />
        <button type="button" className="grid size-10 place-items-center text-bad" onClick={() => set({ items: f.items.filter((y) => y.id !== x.id) })} aria-label={A("Remove")}><Trash2 className="size-4" /></button></div>
        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm">{p ? <><span>{A("In the shop:")} <b>{pickT(lang, p.name)}</b> {money(mainPrice(p), lang)}{p.variants.length ? ` / ${lang === "ar" ? "كغ" : "kg"}` : ""}</span>
            {st === "lower" ? <Tag tone="warn">{A("Will go on offer at the flyer price")}</Tag> : st === "same" ? <Tag tone="good">{A("Shop price is the same or lower")}</Tag> : <Tag tone="bad">{A("Sold in another size: customers ask on WhatsApp")}</Tag>}<button type="button" className="font-bold text-bad underline" onClick={() => put(x.id, { product: undefined })}>{A("Unlink")}</button></>
          : <><Tag tone="warn">{A("Not linked: customers ask on WhatsApp")}</Tag><button type="button" className="font-bold text-brand-700 underline" onClick={() => { setPick(pick === x.id ? "" : x.id); setQ(""); }} data-testid="fl-link">{A("Link to a product")}</button></>}</div>
        {pick === x.id && !p && <div className="mt-2 grid gap-1"><input autoFocus className={inputCls} placeholder={A("Type a name, code or barcode…")} value={q} onChange={(e) => setQ(e.target.value)} data-testid="fl-q" />{hits.map((h) => <button key={h.id} type="button" className="rounded-lg px-2 py-2 text-start hover:bg-cream" onClick={() => { put(x.id, { product: h.id }); setPick(""); }} data-testid="fl-hit">{pickT(lang, h.name)} · {money(mainPrice(h), lang)}</button>)}</div>}
      </div>); })}</div>
    <Btn variant="ghost" className="mt-3 min-h-10" onClick={() => set({ items: [...f.items, { id: "f" + Date.now().toString(36), name: { ar: "", en: "" }, unit: UNITS[0], price: 0 }] })} data-testid="fl-add"><Plus className="size-4" />{A("Add a line")}</Btn>
    <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-line pt-4"><Btn className="min-h-11 px-8 text-base" disabled={busy || !ok} onClick={() => void save(true)} data-testid="fl-publish">{A(busy ? "Saving…" : "Save and show on the website")}</Btn>
      <Btn variant="ghost" className="min-h-11" disabled={busy || !ok} onClick={() => void save(false)} data-testid="fl-draft">{A(saved.on ? "Save and hide from the website" : "Save as a draft")}</Btn></div>{cUi}
  </Panel>);
}
