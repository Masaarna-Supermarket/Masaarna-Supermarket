"use client";
// Product form (D-54): every list comes from the Features & filters page — brand, units, weight choices,
// features with their values and colour codes. Each thing is asked once, in one place.
import { useState } from "react";
import { toast } from "sonner";
import { useShop } from "@/lib/store";
import type { Feature, Product } from "@/lib/types";
import { cn, money, pickT } from "./util";
import { Btn, Fields, Modal, Switch, inputCls, useAdmin, useForm, type FieldDef } from "./kit";
import { ArrowLeft, ArrowRight, ImagePlus, Star, X } from "lucide-react";
import { MediaInput, MediaPicker } from "../media/MediaLibrary";
import { AR } from "./i18n";
import { basePrice, EMOJI_CHOICES, LIST_KEYS, netOf, PER_LABEL, suggestEmoji, type ListKey } from "@/lib/catalog-helpers";
import { SOLD_AS, UNIT_DEFS, oldMainOf, brandList, featIds, featuresFor, featuresOf, inputToNet, netLabel, netToInput, perKgOf, rulesOf, soldAsOf, weightLabel, weightVariants, weightsOf, type SoldAs, type UnitId } from "@/lib/catalog-model";
import { LIST_NAMES, setPins } from "./collections";
import { slugify } from "./excel-defs";

Object.assign(AR, {
  "Basics": "الأساسيات", "Price & stock": "السعر والمخزون", "Size & unit price": "الحجم وسعر الوحدة", "Picture": "الصورة", "Visibility & lists": "الظهور والقوائم",
  "Sold as": "يباع كـ", "Price per kg (AED)": "السعر لكل كغ (درهم)", "Price per L (AED)": "السعر لكل لتر (درهم)", "Old price per kg (sale badge)": "السعر القديم لكل كغ (شارة العرض)",
  "Weights customers can choose": "الأوزان التي يختارها الزبون", "Custom options instead (label EN | label AR | price | kg)": "خيارات مخصّصة بدلاً منها (اسم إنجليزي | عربي | السعر | كغ)",
  "Use custom options": "استخدام خيارات مخصّصة", "Net content": "محتوى العبوة", "Pack size shown": "حجم العبوة الظاهر", "Leave empty to show the net content": "اتركه فارغاً لإظهار محتوى العبوة",
  "Found in the name": "وُجد في الاسم", "Customers see": "يرى الزبون", "Type a brand or pick one": "اكتب ماركة أو اختر واحدة", "new brand": "ماركة جديدة",
  "Picture emoji when there is no photo": "إيموجي الصورة عند عدم وجود صورة", "Suggested": "مقترح", "Tile colour": "لون الخلفية", "Search tags (comma separated)": "كلمات البحث (مفصولة بفواصل)",
  "No features for this category. Add them on the Features & filters page.": "لا توجد خصائص لهذا القسم. أضفها في صفحة الخصائص والفلاتر.", "— choose —": "— اختر —", "Yes": "نعم",
  "Show in home collections": "إظهار في مجموعات الرئيسية", "Featured": "مميز", "18+ only (age check)": "+18 فقط (تحقق العمر)", "Active (visible in shop)": "مفعّل (ظاهر في المتجر)",
  "Name is required": "الاسم مطلوب", "Price must be more than 0": "السعر يجب أن يكون أكثر من 0", "Pick at least one weight": "اختر وزناً واحداً على الأقل",
});

type PForm = Product & { soldAs: SoldAs; netQty: string; netUnit: UnitId; weights: number[]; custom: boolean; customTxt: string; perKg: string; tagsTxt: string; lists: ListKey[] };

export function ProductModal({ p, onClose }: { p: Product | "new" | null; onClose: () => void }) {
  const { A, lang } = useAdmin(); const shop = useShop(); const [now] = useState(() => Date.now());
  const rules = rulesOf(shop.settings);
  const blank: Product = { id: "", slug: "", name: { en: "", ar: "" }, desc: { en: "", ar: "" }, cat: shop.categories[0]?.id || "", brand: "", price: 0, oldPrice: null, stock: 0, size: "",
    unit: SOLD_AS.pack.unit, uq: 1, emoji: "🛒", color: rules.noPhoto.color, image: "", tags: [], variants: [], active: true, featured: false, age18: false, popular: 50, sold: 0, createdAt: now, feat: {} };
  const src = p === "new" ? blank : p;
  const pinsOf = (id: string) => LIST_KEYS.filter((k) => (shop.settings.collections?.[k]?.pins || []).includes(id));
  const init = (): PForm => {
    const s = src!; const sold = soldAsOf(s); const ws = weightsOf(s); const ni = netToInput(s.net);
    return { ...s, oldPrice: oldMainOf(s), feat: { ...(s.feat || {}) }, soldAs: sold, netQty: ni.qty, netUnit: ni.unit, weights: ws && ws.length ? ws : sold === "pack" ? [] : [1000], custom: sold !== "pack" && ws === null,
      customTxt: (s.variants || []).map((x) => [x.label.en, x.label.ar, x.price, x.uq ?? ""].join(" | ")).join("\n"), perKg: sold === "pack" ? "" : String(perKgOf(s)),
      tagsTxt: (s.tags || []).join(", "), lists: s.id ? pinsOf(s.id) : [] };
  };
  const [v, set] = useForm<PForm>(src ? init() : ({} as PForm));
  if (!src) return null;
  const feats = featuresFor(featuresOf(shop.features), v.cat, shop.categories);

  const save = async () => {
    if (!v.name.en && !v.name.ar) return toast.error(A("Name is required"), { duration: 6000 });
    const { soldAs, netQty, netUnit, weights, custom, customTxt, perKg, tagsTxt, lists, ...rest } = v;
    const x: Product = { ...rest, stock: Math.max(0, Number(v.stock) || 0), brand: (v.brand || "").trim(), tags: tagsTxt.split(",").map((s) => s.trim()).filter((t) => t && t !== "ar-draft") };
    if (soldAs === "pack") {
      x.unit = SOLD_AS.pack.unit; x.uq = 1; x.variants = []; x.price = Number(v.price);
      const n = inputToNet(netQty, netUnit); if (n) x.net = n; else delete x.net;
    } else {
      x.unit = SOLD_AS[soldAs].unit; x.uq = 1; x.net = { qty: 1000, unit: soldAs === "kg" ? "g" : "ml" };
      if (custom) x.variants = customTxt.split("\n").map((l) => l.split("|").map((s) => s.trim())).filter((a) => a[0] && a[2]).map(([le, la, pr, uq], i) => ({ id: "v" + (i + 1), label: { en: le, ar: la || le }, price: Number(pr), uq: uq ? Number(uq) : undefined }));
      else { if (!weights.length) return toast.error(A("Pick at least one weight"), { duration: 6000 }); x.variants = weightVariants(Number(perKg), weights); }
      if (!custom && weights.length === 1 && weights[0] === 1000) x.variants = [];
      x.price = x.variants.length ? x.variants[0].price : Number(perKg);
    }
    if (!(x.price > 0)) return toast.error(A("Price must be more than 0"), { duration: 6000 });
    x.oldPrice = v.oldPrice ? Number(v.oldPrice) : null; if (x.oldPrice && x.oldPrice <= (soldAs === "pack" ? x.price : Number(perKg))) x.oldPrice = null;
    x.demoPrice = p === "new" ? false : !!src.demoPrice && x.price === src.price;
    x.feat = Object.fromEntries(Object.entries(x.feat || {}).filter(([, val]) => val !== "" && val !== false && !(Array.isArray(val) && !val.length)));
    x.images = [...new Set((x.images || []).filter((u) => u && u !== x.image))]; if (!x.image && x.images.length) x.image = x.images.shift()!; if (!x.images.length) delete x.images;
    if (!x.slug) x.slug = slugify(x.name.en || x.name.ar) + "-" + Date.now().toString(36).slice(-4);
    await shop.saveItem("products", x);
    const id = x.id || shop.products.find((q) => q.slug === x.slug)?.id; // new products get their id on save
    if (id && lists.join() !== pinsOf(id).join()) await shop.saveSettings({ collections: setPins(shop.settings, id, lists) });
    toast.success(A("Saved")); onClose();
  };

  const brands = brandList(shop.settings, shop.products);
  const basics: FieldDef[] = [
    { k: "name", label: "Name", type: "bi", req: true }, { k: "desc", label: "Description", type: "bitext" },
    { k: "cat", label: "Category", type: "select", options: shop.categories.map((c) => [c.id, `${c.parent ? "— " : ""}${c.emoji} ${pickT(lang, c.name)}`]) },
    { k: "code", label: "Code" }, { k: "barcode", label: "Barcode" },
  ];
  const auto = netOf({ size: v.size, name: v.name });
  const draft = { ...v, price: v.soldAs === "pack" ? Number(v.price) : Number(v.perKg), unit: SOLD_AS[v.soldAs].unit, net: v.soldAs === "pack" ? inputToNet(v.netQty, v.netUnit) : { qty: 1000, unit: v.soldAs === "kg" ? "g" : "ml" } } as Product;
  const per = v.soldAs === "pack" ? basePrice(draft) : null;
  const weightChoices = [...new Set([...rules.weights, ...v.weights])].sort((a, b) => a - b);
  const catEmoji = shop.categories.find((c) => c.id === v.cat)?.emoji;
  const extra = [...rules.noPhoto.emojis.matchAll(/\p{Extended_Pictographic}️?/gu)].map((m) => m[0]);
  const emojis = [suggestEmoji(v, catEmoji), ...EMOJI_CHOICES, ...extra].filter((e, i, a) => a.indexOf(e) === i).slice(0, 60);
  const setFeat = (id: string, val: string | string[] | boolean) => set("feat", { ...(v.feat || {}), [id]: val });
  const hCls = "mb-2 mt-1 text-sm font-extrabold uppercase tracking-wide text-brand-700";
  const box = "rounded-xl border border-line bg-cream/40 p-3";

  return (<Modal open onClose={onClose} title={p === "new" ? "Add product" : "Edit product"} footer={<><Btn variant="ghost" onClick={onClose}>{A("Cancel")}</Btn><Btn onClick={save} data-testid="save">{A("Save")}</Btn></>}>
    <div className="grid gap-4">
      <section className={box}><h3 className={hCls}>{A("Basics")}</h3>
        <Fields defs={basics} value={v as unknown as Record<string, unknown>} onChange={set} />
        <label className="mt-3 grid gap-1 text-sm font-bold">{A("Brand")}
          <input className={inputCls} list="pf-brands" value={v.brand} onChange={(e) => set("brand", e.target.value)} placeholder={A("Type a brand or pick one")} data-testid="pf-brand" />
          <datalist id="pf-brands">{brands.map((b) => <option key={b} value={b} />)}</datalist>
          {v.brand.trim() && !brands.includes(v.brand.trim()) && <small className="font-normal text-warn">+ {A("new brand")}</small>}</label>
      </section>

      <section className={box}><h3 className={hCls}>{A("Price & stock")}</h3>
        <label className="grid gap-1 text-sm font-bold">{A("Sold as")}
          <select className={inputCls} value={v.soldAs} onChange={(e) => { const s = e.target.value as SoldAs; set("soldAs", s); if (s !== "pack" && !v.perKg) set("perKg", String(v.price || "")); if (s !== "pack" && !v.weights.length) set("weights", [1000]); }} data-testid="pf-soldas">
            {(Object.keys(SOLD_AS) as SoldAs[]).map((k) => <option key={k} value={k}>{SOLD_AS[k][lang]}</option>)}</select></label>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {v.soldAs === "pack"
            ? <label className="grid gap-1 text-sm font-bold">{A("Price (AED)")}<input className={inputCls} type="number" min={0} step="0.01" value={v.price || ""} onChange={(e) => set("price", e.target.value)} data-testid="f-price" dir="ltr" /></label>
            : <label className="grid gap-1 text-sm font-bold">{A(v.soldAs === "kg" ? "Price per kg (AED)" : "Price per L (AED)")}<input className={inputCls} type="number" min={0} step="0.01" value={v.perKg} onChange={(e) => set("perKg", e.target.value)} data-testid="pf-perkg" dir="ltr" /></label>}
          <label className="grid gap-1 text-sm font-bold">{A(v.soldAs === "pack" ? "Old price (shows a sale badge)" : "Old price per kg (sale badge)")}<input className={inputCls} type="number" min={0} step="0.01" value={v.oldPrice ?? ""} onChange={(e) => set("oldPrice", e.target.value ? Number(e.target.value) : null)} data-testid="f-oldPrice" dir="ltr" /></label>
          <label className="grid gap-1 text-sm font-bold">{A("Stock")}<input className={inputCls} type="number" min={0} value={v.stock} onChange={(e) => set("stock", e.target.value)} data-testid="f-stock" dir="ltr" /></label></div>
        {v.soldAs !== "pack" && <div className="mt-3 grid gap-2">
          {!v.custom && <><b className="text-sm">{A("Weights customers can choose")}</b>
            <div className="flex flex-wrap gap-2" data-testid="pf-weights">{weightChoices.map((g) => { const on = v.weights.includes(g); const pr = Number(v.perKg) * g / 1000; return (
              <label key={g} className={cn("flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-bold", on ? "border-brand-600 bg-brand-50" : "border-line bg-white")}>
                <input type="checkbox" checked={on} onChange={(e) => set("weights", e.target.checked ? [...v.weights, g] : v.weights.filter((x) => x !== g))} />
                {weightLabel(g)[lang]}{pr > 0 && <small className="text-muted">{money(pr, lang)}</small>}</label>); })}</div></>}
          <label className="flex items-center gap-2 text-sm"><Switch checked={v.custom} onChange={(c) => set("custom", c)} />{A("Use custom options")}</label>
          {v.custom && <label className="grid gap-1 text-sm">{A("Custom options instead (label EN | label AR | price | kg)")}<textarea className={inputCls} rows={3} value={v.customTxt} onChange={(e) => set("customTxt", e.target.value)} dir="ltr" data-testid="pf-custom" /></label>}
        </div>}
      </section>

      {v.soldAs === "pack" && <section className={box} data-testid="product-extras"><h3 className={hCls}>{A("Size & unit price")}</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-1 text-sm font-bold">{A("Net content")}
            <div className="flex gap-2"><input className={cn(inputCls, "w-28")} type="number" min={0} step="any" value={v.netQty} onChange={(e) => set("netQty", e.target.value)} placeholder={auto ? netToInput(auto).qty : "—"} data-testid="net-qty" dir="ltr" />
              <select className={cn(inputCls, "w-32")} value={v.netUnit} onChange={(e) => set("netUnit", e.target.value as UnitId)} data-testid="net-unit">{UNIT_DEFS.map((u) => <option key={u.id} value={u.id}>{u.label[lang]}</option>)}</select></div>
            {!Number(v.netQty) && auto && <small className="font-normal text-muted">{A("Found in the name")}: {netLabel(auto, lang)}</small>}</div>
          <label className="grid gap-1 text-sm font-bold">{A("Pack size shown")}<input className={inputCls} value={v.size} onChange={(e) => set("size", e.target.value)} placeholder={inputToNet(v.netQty, v.netUnit) ? netLabel(inputToNet(v.netQty, v.netUnit)!, lang) : A("Leave empty to show the net content")} data-testid="f-size" /></label></div>
        {per && <p className="mt-2 text-sm font-bold text-good" data-testid="unit-preview">{A("Customers see")}: {money(per.value, lang)} / {PER_LABEL[per.per][lang]}</p>}
      </section>}

      <section className={box}><h3 className={hCls}>{A("Picture")}</h3>
        <div className="flex flex-wrap items-start gap-4">
          <span className="grid size-24 shrink-0 place-items-center overflow-hidden rounded-2xl text-5xl" style={{ background: v.image ? "#fff" : v.color }} aria-hidden>{v.image ? <img src={v.image} alt="" className="size-full object-contain" /> : v.emoji}</span>
          <div className="grid min-w-60 flex-1 gap-2">
            <MediaInput value={v.image} onChange={(u) => set("image", u)} lang={lang} testid="f-image" />
            <Gallery main={v.image} more={v.images || []} onChange={(m, x) => { set("image", m); set("images", x); }} />
            <b className="text-sm">{A("Picture emoji when there is no photo")}</b>
            <div className="flex flex-wrap gap-1" data-testid="emoji-pick">{emojis.map((e, i) => (
              <button key={e} type="button" onClick={() => set("emoji", e)} className={cn("grid size-9 place-items-center rounded-lg border text-xl", v.emoji === e ? "border-brand-600 bg-brand-50" : "border-line bg-white", i === 0 && "ring-2 ring-accent/40")} title={i === 0 ? A("Suggested") : undefined}>{e}</button>))}
              <input className="h-9 w-14 rounded-lg border border-line text-center text-xl" value={v.emoji} onChange={(e) => set("emoji", e.target.value)} aria-label={A("Picture emoji when there is no photo")} data-testid="f-emoji" /></div>
            <label className="flex items-center gap-2 text-sm font-bold">{A("Tile colour")}<input type="color" value={v.color} onChange={(e) => set("color", e.target.value)} className="h-9 w-12 rounded-lg border border-line" /></label>
          </div></div>
      </section>

      <section className={box} data-testid="pf-features"><h3 className={hCls}>{A("Features")}</h3>
        {!feats.length && <p className="text-sm text-muted">{A("No features for this category. Add them on the Features & filters page.")}</p>}
        <div className="grid gap-3 sm:grid-cols-2">{feats.map((f) => <FeatureInput key={f.id} f={f} p={v} onChange={(val) => setFeat(f.id, val)} />)}</div>
      </section>

      <section className={box}><h3 className={hCls}>{A("Visibility & lists")}</h3>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {([["active", "Active (visible in shop)"], ["featured", "Featured"], ["age18", "18+ only (age check)"]] as const).map(([k, l]) => (
            <label key={k} className="flex items-center gap-2"><input type="checkbox" checked={!!v[k]} onChange={(e) => set(k, e.target.checked)} data-testid={`f-${k}`} />{A(l)}</label>))}</div>
        <b className="mt-3 block text-sm">{A("Show in home collections")}</b>
        <div className="mt-1 flex flex-wrap gap-3">{LIST_KEYS.map((k) => (<label key={k} className="flex items-center gap-2"><input type="checkbox" checked={v.lists.includes(k)} data-testid={`pin-${k}`}
          onChange={(e) => set("lists", e.target.checked ? [...v.lists, k] : v.lists.filter((x) => x !== k))} />{A(LIST_NAMES[k])}</label>))}</div>
        <label className="mt-3 grid gap-1 text-sm font-bold">{A("Search tags (comma separated)")}<input className={inputCls} value={v.tagsTxt} onChange={(e) => set("tagsTxt", e.target.value)} /></label>
      </section>
    </div></Modal>);
}

/** all photos of a product: the first one is the main photo; the others show on the product page */
function Gallery({ main, more, onChange }: { main: string; more: string[]; onChange: (main: string, more: string[]) => void }) {
  const { A, lang } = useAdmin(); const [open, setOpen] = useState(false); const all = [main, ...more].filter(Boolean), put = (l: string[]) => onChange(l[0] || "", l.slice(1));
  const swap = (i: number, j: number) => { const l = [...all]; [l[i], l[j]] = [l[j], l[i]]; put(l); };
  return (<div className="grid gap-2" data-testid="gallery"><b className="text-sm">{A("All photos")} <span className="font-normal text-muted">{A("The first one is the main photo. Up to 8.")}</span></b>
    <div className="flex flex-wrap gap-2">{all.map((u, i) => (<div key={u} className={cn("relative w-28 overflow-hidden rounded-xl border-2 bg-white", i ? "border-line" : "border-brand-600")} data-testid="gal-item">
        <img src={u} alt="" referrerPolicy="no-referrer" className="aspect-square w-full object-contain" /><button type="button" onClick={() => put(all.filter((x) => x !== u))} aria-label={A("Remove")} data-testid="gal-remove" className="absolute end-1 top-1 grid size-7 place-items-center rounded-full bg-white/95 text-bad shadow"><X className="size-4" /></button>
        <div className="flex items-center justify-between border-t border-line px-1"><button type="button" disabled={!i} onClick={() => swap(i, i - 1)} aria-label={A("Earlier")} className="grid size-8 place-items-center disabled:opacity-20"><ArrowLeft className="size-4 rtl:rotate-180" /></button>
          {i ? <button type="button" onClick={() => put([u, ...all.filter((x) => x !== u)])} aria-label={A("Make it the main photo")} title={A("Make it the main photo")} data-testid="gal-main" className="grid size-8 place-items-center"><Star className="size-4" /></button> : <small className="font-bold text-brand-700">{A("Main")}</small>}
          <button type="button" disabled={i === all.length - 1} onClick={() => swap(i, i + 1)} aria-label={A("Later")} className="grid size-8 place-items-center disabled:opacity-20"><ArrowRight className="size-4 rtl:rotate-180" /></button></div></div>))}
      {all.length < 8 && <button type="button" onClick={() => setOpen(true)} data-testid="gal-add" className="grid min-h-36 w-28 place-items-center content-center gap-1 rounded-xl border-2 border-dashed border-line text-sm font-bold text-brand-700 hover:border-brand-500"><ImagePlus className="size-6" />{A("Add photos")}</button>}</div>
    <MediaPicker open={open} onClose={() => setOpen(false)} onPick={() => {}} lang={lang} multi={{ value: all, max: 8, onChange: put }} /></div>);
}

function FeatureInput({ f, p, onChange }: { f: Feature; p: Product; onChange: (v: string | string[] | boolean) => void }) {
  const { A, lang } = useAdmin(); const ids = featIds(p, f);
  const label = <span className="text-sm font-bold">{pickT(lang, f.name)}</span>;
  if (f.kind === "text") return <label className="grid gap-1">{label}<input className={inputCls} value={String(p.feat?.[f.id] || "")} onChange={(e) => onChange(e.target.value)} data-testid={`feat-${f.id}`} /></label>;
  if (f.kind === "yesno") return <label className="flex items-center gap-2">{<Switch checked={!!ids.length} onChange={(c) => onChange(c)} label={pickT(lang, f.name)} />}{label}</label>;
  if (f.kind === "select") return <label className="grid gap-1">{label}<select className={inputCls} value={ids[0] || ""} onChange={(e) => onChange(e.target.value)} data-testid={`feat-${f.id}`}>
    <option value="">{A("— choose —")}</option>{f.values.map((x) => <option key={x.id} value={x.id}>{pickT(lang, x.label)}</option>)}</select></label>;
  // multi + colour: tap chips (colour shows its swatch)
  return (<div className="grid gap-1">{label}<div className="flex flex-wrap gap-1.5" data-testid={`feat-${f.id}`}>{f.values.map((x) => { const on = ids.includes(x.id); return (
    <button key={x.id} type="button" aria-pressed={on} onClick={() => onChange(on ? ids.filter((i) => i !== x.id) : [...ids, x.id])}
      className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-sm", on ? "border-brand-600 bg-brand-50 font-bold" : "border-line bg-white")}>
      {x.color && <i className="size-4 rounded-full border border-black/15" style={{ background: x.color }} />}{pickT(lang, x.label)}</button>); })}</div></div>);
}
