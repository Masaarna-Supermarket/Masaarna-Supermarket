"use client";
// Features & filters (D-54): one page that defines everything products are described with.
// The product form shows these as dropdowns; the shop uses them as filters and on the product page.
import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useShop } from "@/lib/store";
import type { Feature, FeatureValue } from "@/lib/types";
import { cn, pickT } from "./util";
import { Btn, Modal, Panel, Switch, Table, Tag, inputCls, useAdmin, useConfirm } from "./kit";
import { AR } from "./i18n";
import { BUILTIN_FILTERS, DEFAULT_FEATURES, FEATURE_KINDS, UNIT_DEFS, brandList, featIds, featuresOf, filterOrder, rulesOf, weightLabel } from "@/lib/catalog-model";
import { EMOJI_CHOICES, suggestEmoji } from "@/lib/catalog-helpers";
import { slugify } from "./excel-defs";

Object.assign(AR, {
  "Features & filters": "الخصائص والفلاتر", "Features": "الخصائص", "Brands": "الماركات", "Units & prices": "الوحدات والأسعار", "Pictures without photo": "صور بدون صورة", "Shop filters": "فلاتر المتجر",
  "Add feature": "إضافة خاصية", "Edit feature": "تعديل خاصية", "Type": "النوع", "Values": "القيم", "Applies to": "ينطبق على", "All categories": "كل الأقسام", "Use as shop filter": "استخدامها كفلتر في المتجر",
  "Show on product page": "إظهارها في صفحة المنتج", "Used by": "مستخدمة في", "products": "منتجات", "Add value": "إضافة قيمة", "Add many (one per line: English | Arabic | #colour)": "إضافة عدة قيم (سطر لكل قيمة: إنجليزي | عربي | #اللون)",
  "Add these": "أضف هذه", "Colour code": "رمز اللون", "Delete this feature? Products keep their saved values but they are no longer shown.": "حذف هذه الخاصية؟ تبقى القيم محفوظة في المنتجات لكنها لن تظهر.",
  "Defined once here, picked from a dropdown in every product.": "تُعرّف مرة واحدة هنا، وتُختار من قائمة في كل منتج.", "Brand": "الماركة", "Rename / merge": "إعادة تسمية / دمج",
  "Type a new name. Using an existing brand name merges the two.": "اكتب اسماً جديداً. استخدام اسم ماركة موجودة يدمج الاثنتين.", "Brands come from products. Rename or merge here and every product follows.": "الماركات تأتي من المنتجات. أعد التسمية أو ادمج هنا وكل المنتجات تتبع.",
  "Find a brand…": "ابحث عن ماركة…", "Renamed": "تمت إعادة التسمية", "Units": "الوحدات", "Net content in every product uses these units.": "محتوى العبوة في كل منتج يستخدم هذه الوحدات.",
  "Price per unit shown to customers": "سعر الوحدة الظاهر للزبائن", "Automatic: per kg / L for 500 g and more, per 100 g / 100 ml for smaller packs": "تلقائي: لكل كغ / لتر من 500 غ فأكثر، ولكل 100 غ / 100 مل للعبوات الأصغر",
  "Always per kg / L": "دائماً لكل كغ / لتر", "Always per 100 g / 100 ml": "دائماً لكل 100 غ / 100 مل", "Weight choices for loose items": "خيارات الوزن للمنتجات بالوزن",
  "Offered on items sold by weight (e.g. olives, cheese). Prices follow the price per kg.": "تظهر للمنتجات التي تباع بالوزن (زيتون، جبن...). الأسعار تتبع سعر الكيلو.", "grams": "غرام",
  "Showing the unit price on product cards is a Design setting.": "إظهار سعر الوحدة على بطاقات المنتجات من إعدادات التصميم.", "Default tile colour": "لون الخلفية الافتراضي",
  "Extra emoji choices": "اختيارات إيموجي إضافية", "When a product has no photo the shop shows an emoji on a soft tile. It is suggested from the name.": "عندما لا توجد صورة للمنتج يظهر إيموجي على خلفية ناعمة، ويُقترح من الاسم.",
  "Products without photo": "منتجات بدون صورة", "Fill suggested emoji (only where it is still the default 🛒)": "املأ الإيموجي المقترح (فقط حيث ما زال 🛒 الافتراضي)", "Updated": "تم التحديث",
  "Order and show / hide the filters customers see on category, search and offer pages.": "رتّب وأظهر / أخفِ الفلاتر التي يراها الزبائن في صفحات الأقسام والبحث والعروض.",
  "Only staff with “Edit settings” can change this.": "فقط من لديه صلاحية «تعديل الإعدادات» يمكنه التغيير.", "Built-in": "أساسي", "Feature": "خاصية", "Saved": "تم الحفظ", "Name": "الاسم",
  "Active": "مفعّل", "Delete": "حذف", "Edit": "تعديل", "Save": "حفظ", "Cancel": "إلغاء", "Add": "إضافة", "Remove": "إزالة", "Move up": "للأعلى", "Move down": "للأسفل", "No brand": "بدون ماركة",
});

type Tab = "features" | "brands" | "units" | "photo" | "filters";
export function FeaturesPage() {
  const { A } = useAdmin(); const [tab, setTab] = useState<Tab>("features");
  const tabs: [Tab, string][] = [["features", "Features"], ["brands", "Brands"], ["units", "Units & prices"], ["photo", "Pictures without photo"], ["filters", "Shop filters"]];
  return (<div>
    <h1 className="mb-1 text-2xl font-extrabold">{A("Features & filters")}</h1>
    <p className="mb-3 text-sm text-muted">{A("Defined once here, picked from a dropdown in every product.")}</p>
    <p className="mb-3 rounded-xl bg-[#fff4e5] p-3 text-sm" data-testid="ft-note">{A("On the website: customers filter by category, brand, price, stock and offers. Country, dietary and the other features are kept with the product for your staff and Excel files; customers do not see them yet.")}</p>
    <div className="mb-4 flex gap-1.5 overflow-x-auto" role="tablist">{tabs.map(([k, l]) => (
      <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} data-testid={`ft-tab-${k}`}
        className={cn("whitespace-nowrap rounded-full border px-4 py-1.5 text-sm font-bold", tab === k ? "border-brand-600 bg-brand-600 text-white" : "border-line bg-white")}>{A(l)}</button>))}</div>
    {tab === "features" && <FeatureList />}{tab === "brands" && <BrandList />}{tab === "units" && <UnitsPanel />}{tab === "photo" && <PhotoPanel />}{tab === "filters" && <FiltersPanel />}
  </div>);
}

/** the database has no features yet: save the defaults first so editing one does not hide the others */
async function ensureSeeded() {
  const s = useShop.getState(); if (s.features.length) return;
  for (const f of DEFAULT_FEATURES) await s.saveItem("features", structuredClone(f));
}

function FeatureList() {
  const { A, lang, can } = useAdmin(); const shop = useShop(); const [ask, confirmUi] = useConfirm();
  const feats = featuresOf(shop.features); const [edit, setEdit] = useState<Feature | null>(null);
  const used = (f: Feature) => shop.products.filter((p) => featIds(p, f).length || (f.kind === "text" && p.feat?.[f.id])).length;
  const ok = can("categories.edit");
  const toggle = async (f: Feature, k: "active" | "filter" | "onPage", v: boolean) => { await ensureSeeded(); await shop.saveItem("features", { ...f, [k]: v }); };
  const move = async (i: number, d: number) => { await ensureSeeded(); const l = featuresOf(useShop.getState().features); const j = i + d; if (j < 0 || j >= l.length) return;
    [l[i], l[j]] = [l[j], l[i]]; for (const [n, f] of l.entries()) if (f.sort !== n + 1) await shop.saveItem("features", { ...f, sort: n + 1 }); };
  return (<Panel title="Features" actions={ok && <Btn onClick={() => setEdit({ id: "", name: { en: "", ar: "" }, kind: "select", values: [], filter: true, onPage: true, cats: [], sort: feats.length + 1, active: true })} data-testid="ft-add"><Plus className="size-4" />{A("Add feature")}</Btn>}>
    <Table><thead><tr><th>{A("Name")}</th><th>{A("Type")}</th><th>{A("Values")}</th><th>{A("Applies to")}</th><th>{A("Shop filters")}</th><th>{A("Show on product page")}</th><th>{A("Active")}</th><th /></tr></thead>
      <tbody>{feats.map((f, i) => (<tr key={f.id} data-testid={`ft-row-${f.id}`}>
        <td><b>{pickT(lang, f.name)}</b><br /><small className="text-muted">{A("Used by")} {used(f)} {A("products")}</small></td>
        <td>{FEATURE_KINDS[f.kind][lang]}</td>
        <td className="max-w-64"><span className="flex flex-wrap gap-1">{f.values.slice(0, 8).map((v) => <span key={v.id} className="inline-flex items-center gap-1 rounded-full bg-sand px-2 py-0.5 text-xs">
          {v.color && <i className="size-3 rounded-full border border-black/10" style={{ background: v.color }} />}{pickT(lang, v.label)}</span>)}{f.values.length > 8 && <small>+{f.values.length - 8}</small>}</span></td>
        <td>{f.cats.length ? f.cats.map((c) => shop.categories.find((x) => x.id === c)).filter(Boolean).map((c) => `${c!.emoji} ${pickT(lang, c!.name)}`).join(", ") : A("All categories")}</td>
        <td><Switch checked={f.filter} onChange={(v) => ok && toggle(f, "filter", v)} label={A("Use as shop filter")} /></td>
        <td><Switch checked={f.onPage} onChange={(v) => ok && toggle(f, "onPage", v)} label={A("Show on product page")} /></td>
        <td><Switch checked={f.active} onChange={(v) => ok && toggle(f, "active", v)} label={A("Active")} /></td>
        <td className="whitespace-nowrap">{ok && <>
          <button className="p-1" title={A("Move up")} onClick={() => move(i, -1)}><ArrowUp className="size-4" /></button><button className="p-1" title={A("Move down")} onClick={() => move(i, 1)}><ArrowDown className="size-4" /></button>
          <Btn variant="link" onClick={() => setEdit(structuredClone(f))} data-testid={`ft-edit-${f.id}`}>{A("Edit")}</Btn>
          <button className="ms-2 p-1 text-bad" title={A("Delete")} onClick={async () => { if (await ask("Delete this feature? Products keep their saved values but they are no longer shown.")) { await ensureSeeded(); await shop.removeItem("features", f.id); } }}><Trash2 className="size-4" /></button></>}</td>
      </tr>))}</tbody></Table>
    {edit && <FeatureModal f={edit} onClose={() => setEdit(null)} />}{confirmUi}
  </Panel>);
}

function FeatureModal({ f: init, onClose }: { f: Feature; onClose: () => void }) {
  const { A, lang } = useAdmin(); const shop = useShop();
  const [f, setF] = useState<Feature>(init); const [bulk, setBulk] = useState("");
  const set = <K extends keyof Feature>(k: K, v: Feature[K]) => setF((o) => ({ ...o, [k]: v }));
  const setVal = (i: number, patch: Partial<FeatureValue>) => set("values", f.values.map((v, n) => (n === i ? { ...v, ...patch } : v)));
  const newId = (en: string, ar: string, taken: string[]) => { let id = slugify(en || ar) || "v"; while (taken.includes(id)) id += "-2"; return id; };
  const addMany = () => {
    const vals = [...f.values];
    for (const line of bulk.split("\n").map((l) => l.trim()).filter(Boolean)) {
      const [en, ar, color] = line.split("|").map((s) => s.trim());
      vals.push({ id: newId(en, ar || "", vals.map((v) => v.id)), label: { en, ar: ar || en }, ...(color ? { color } : {}) });
    }
    set("values", vals); setBulk("");
  };
  const tops = shop.categories.filter((c) => !c.parent);
  const save = async () => {
    if (!f.name.en && !f.name.ar) return toast.error(A("Name") + " ?", { duration: 6000 });
    const id = f.id || newId(f.name.en, f.name.ar, shop.features.map((x) => x.id));
    const values = f.values.filter((v) => v.label.en || v.label.ar).map((v) => ({ ...v, id: v.id || newId(v.label.en, v.label.ar, f.values.map((x) => x.id)), label: { en: v.label.en || v.label.ar, ar: v.label.ar || v.label.en } }));
    await ensureSeeded(); await shop.saveItem("features", { ...f, id, values }); toast.success(A("Saved")); onClose();
  };
  const hasValues = f.kind === "select" || f.kind === "multi" || f.kind === "color";
  return (<Modal open onClose={onClose} title={f.id ? "Edit feature" : "Add feature"} footer={<><Btn variant="ghost" onClick={onClose}>{A("Cancel")}</Btn><Btn onClick={save} data-testid="ft-save">{A("Save")}</Btn></>}>
    <div className="grid gap-3">
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="grid gap-1 text-sm font-bold">{A("Name")} (English)<input className={inputCls} value={f.name.en} onChange={(e) => set("name", { ...f.name, en: e.target.value })} data-testid="ft-name-en" /></label>
        <label className="grid gap-1 text-sm font-bold">{A("Name")} (عربي)<input className={inputCls} dir="rtl" value={f.name.ar} onChange={(e) => set("name", { ...f.name, ar: e.target.value })} data-testid="ft-name-ar" /></label></div>
      <label className="grid gap-1 text-sm font-bold">{A("Type")}<select className={inputCls} value={f.kind} onChange={(e) => set("kind", e.target.value as Feature["kind"])} data-testid="ft-kind">
        {Object.entries(FEATURE_KINDS).map(([k, l]) => <option key={k} value={k}>{l[lang]}</option>)}</select></label>
      {hasValues && <div className="grid gap-1.5"><b className="text-sm">{A("Values")}</b>
        {f.values.map((v, i) => (<div key={i} className="flex flex-wrap items-center gap-1.5" data-testid="ft-value">
          <input className={cn(inputCls, "w-40 flex-1")} placeholder="English" value={v.label.en} onChange={(e) => setVal(i, { label: { ...v.label, en: e.target.value } })} />
          <input className={cn(inputCls, "w-40 flex-1")} dir="rtl" placeholder="عربي" value={v.label.ar} onChange={(e) => setVal(i, { label: { ...v.label, ar: e.target.value } })} />
          {f.kind === "color" && <><input type="color" aria-label={A("Colour code")} className="h-10 w-12 rounded-lg border border-line" value={/^#[0-9a-f]{6}$/i.test(v.color || "") ? v.color : "#cccccc"} onChange={(e) => setVal(i, { color: e.target.value })} />
            <input className={cn(inputCls, "w-28")} dir="ltr" value={v.color || ""} onChange={(e) => setVal(i, { color: e.target.value })} placeholder="#hex" data-testid="ft-color" /></>}
          <button type="button" className="p-1" title={A("Move up")} onClick={() => { if (!i) return; const l = [...f.values]; [l[i - 1], l[i]] = [l[i], l[i - 1]]; set("values", l); }}><ArrowUp className="size-4" /></button>
          <button type="button" className="p-1 text-bad" title={A("Remove")} onClick={() => set("values", f.values.filter((_, n) => n !== i))}><Trash2 className="size-4" /></button></div>))}
        <Btn variant="ghost" className="w-fit" onClick={() => set("values", [...f.values, { id: "", label: { en: "", ar: "" }, ...(f.kind === "color" ? { color: "#cccccc" } : {}) }])} data-testid="ft-add-value"><Plus className="size-4" />{A("Add value")}</Btn>
        <label className="grid gap-1 text-sm">{A("Add many (one per line: English | Arabic | #colour)")}
          <textarea className={inputCls} rows={3} value={bulk} onChange={(e) => setBulk(e.target.value)} data-testid="ft-bulk" placeholder={"Halal | حلال\nRed | أحمر | #d62828"} /></label>
        {bulk.trim() && <Btn variant="ghost" className="w-fit" onClick={addMany} data-testid="ft-bulk-add">{A("Add these")}</Btn>}</div>}
      <div className="grid gap-1.5"><b className="text-sm">{A("Applies to")}</b>
        <div className="flex flex-wrap gap-x-4 gap-y-1.5">
          <label className="flex items-center gap-2"><input type="checkbox" checked={!f.cats.length} onChange={() => set("cats", [])} />{A("All categories")}</label>
          {tops.map((c) => <label key={c.id} className="flex items-center gap-2"><input type="checkbox" checked={f.cats.includes(c.id)} onChange={(e) => set("cats", e.target.checked ? [...f.cats, c.id] : f.cats.filter((x) => x !== c.id))} />{c.emoji} {pickT(lang, c.name)}</label>)}</div></div>
      <div className="flex flex-wrap gap-5">
        <label className="flex items-center gap-2"><Switch checked={f.filter} onChange={(v) => set("filter", v)} />{A("Use as shop filter")}</label>
        <label className="flex items-center gap-2"><Switch checked={f.onPage} onChange={(v) => set("onPage", v)} />{A("Show on product page")}</label>
        <label className="flex items-center gap-2"><Switch checked={f.active} onChange={(v) => set("active", v)} />{A("Active")}</label></div>
    </div></Modal>);
}

function BrandList() {
  const { A, can } = useAdmin(); const shop = useShop(); const [q, setQ] = useState(""); const [ren, setRen] = useState<{ from: string; to: string } | null>(null); const [busy, setBusy] = useState(false);
  const rows = useMemo(() => brandList(shop.settings, shop.products).map((b) => [b, shop.products.filter((p) => p.brand === b).length] as const), [shop.settings, shop.products]);
  const none = shop.products.filter((p) => !p.brand?.trim()).length;
  const list = rows.filter(([b]) => !q || b.toLowerCase().includes(q.toLowerCase()));
  const rename = async () => {
    if (!ren || !ren.to.trim() || ren.to.trim() === ren.from) return setRen(null);
    setBusy(true);
    try { for (const p of shop.products.filter((x) => x.brand === ren.from)) await shop.saveItem("products", { ...p, brand: ren.to.trim() }); toast.success(A("Renamed")); setRen(null); }
    catch (e) { toast.error(String((e as Error).message), { duration: 6000 }); } setBusy(false);
  };
  return (<Panel title="Brands" actions={<input className={cn(inputCls, "w-56")} placeholder={A("Find a brand…")} value={q} onChange={(e) => setQ(e.target.value)} data-testid="br-q" />}>
    <p className="mb-2 text-sm text-muted">{A("Brands come from products. Rename or merge here and every product follows.")} · {rows.length} {A("Brands")} · {A("No brand")}: {none}</p>
    <Table><thead><tr><th>{A("Brand")}</th><th>{A("products")}</th><th /></tr></thead>
      <tbody>{list.slice(0, 300).map(([b, n]) => (<tr key={b} data-testid="br-row"><td><b>{b}</b></td><td>{n}</td>
        <td>{can("products.edit") && <Btn variant="link" onClick={() => setRen({ from: b, to: b })} data-testid="br-rename">{A("Rename / merge")}</Btn>}</td></tr>))}</tbody></Table>
    {ren && <Modal open wide={false} onClose={() => setRen(null)} title="Rename / merge" footer={<><Btn variant="ghost" onClick={() => setRen(null)}>{A("Cancel")}</Btn><Btn disabled={busy} onClick={rename} data-testid="br-save">{A("Save")}</Btn></>}>
      <p className="mb-2 text-sm text-muted">{A("Type a new name. Using an existing brand name merges the two.")}</p>
      <input className={inputCls} list="br-all" value={ren.to} onChange={(e) => setRen({ ...ren, to: e.target.value })} data-testid="br-to" />
      <datalist id="br-all">{rows.map(([b]) => <option key={b} value={b} />)}</datalist></Modal>}
  </Panel>);
}

function useRules() {
  const shop = useShop(); const { can, A } = useAdmin(); const r = rulesOf(shop.settings); const ok = can("settings.edit");
  const save = async (patch: Partial<typeof r>) => { if (!ok) return toast.error(A("Only staff with “Edit settings” can change this."), { duration: 6000 });
    try { await shop.saveSettings({ catalog: { ...(shop.settings.catalog || {}), ...patch } }); toast.success(A("Saved")); } catch (e) { toast.error(String((e as Error).message), { duration: 6000 }); } };
  return { r, save, ok };
}

function UnitsPanel() {
  const { A, lang } = useAdmin(); const { r, save, ok } = useRules(); const [w, setW] = useState("");
  return (<>
    <Panel title="Units"><p className="mb-2 text-sm text-muted">{A("Net content in every product uses these units.")}</p>
      <div className="flex flex-wrap gap-2">{UNIT_DEFS.map((u) => <Tag key={u.id}>{u.label.en} · {u.label.ar}</Tag>)}</div></Panel>
    <Panel title="Price per unit shown to customers">
      <div className="grid gap-2" data-testid="per-rule">{([["auto", "Automatic: per kg / L for 500 g and more, per 100 g / 100 ml for smaller packs"], ["big", "Always per kg / L"], ["small", "Always per 100 g / 100 ml"]] as const).map(([k, l]) => (
        <label key={k} className="flex items-center gap-2"><input type="radio" name="perRule" disabled={!ok} checked={r.perRule === k} onChange={() => save({ perRule: k })} className="accent-brand-600" data-testid={`per-${k}`} />{A(l)}</label>))}</div>
      <p className="mt-2 text-xs text-muted">{A("Showing the unit price on product cards is a Design setting.")}</p></Panel>
    <Panel title="Weight choices for loose items"><p className="mb-2 text-sm text-muted">{A("Offered on items sold by weight (e.g. olives, cheese). Prices follow the price per kg.")}</p>
      <div className="flex flex-wrap items-center gap-2" data-testid="weights">{r.weights.map((g) => (<span key={g} className="inline-flex items-center gap-1 rounded-full bg-sand px-3 py-1 text-sm font-bold">{weightLabel(g)[lang]}
        {ok && <button aria-label={A("Remove")} onClick={() => save({ weights: r.weights.filter((x) => x !== g) })}><Trash2 className="size-3.5" /></button>}</span>))}
        {ok && <><input className={cn(inputCls, "w-28")} type="number" min={1} value={w} onChange={(e) => setW(e.target.value)} placeholder={A("grams")} data-testid="weight-new" />
          <Btn variant="ghost" onClick={() => { const g = Math.round(Number(w)); if (g > 0 && !r.weights.includes(g)) save({ weights: [...r.weights, g].sort((a, b) => a - b) }); setW(""); }} data-testid="weight-add">{A("Add")}</Btn></>}</div></Panel>
  </>);
}

function PhotoPanel() {
  const { A, can } = useAdmin(); const shop = useShop(); const { r, save, ok } = useRules(); const [busy, setBusy] = useState(false);
  const [emojis, setEmojis] = useState(r.noPhoto.emojis);
  const noPhoto = shop.products.filter((p) => !p.image); const plain = noPhoto.filter((p) => !p.emoji || p.emoji === "🛒");
  const fill = async () => { setBusy(true); let n = 0;
    try { for (const p of plain) { const e = suggestEmoji(p, shop.categories.find((c) => c.id === p.cat)?.emoji); if (e !== p.emoji) { await shop.saveItem("products", { ...p, emoji: e }); n++; } } toast.success(`${A("Updated")}: ${n}`); }
    catch (e) { toast.error(String((e as Error).message), { duration: 6000 }); } setBusy(false); };
  return (<Panel title="Pictures without photo">
    <p className="mb-3 text-sm text-muted">{A("When a product has no photo the shop shows an emoji on a soft tile. It is suggested from the name.")}</p>
    <div className="grid gap-3">
      <label className="flex items-center gap-3 text-sm font-bold">{A("Default tile colour")}<input type="color" disabled={!ok} value={r.noPhoto.color} onChange={(e) => save({ noPhoto: { ...r.noPhoto, color: e.target.value } })} className="h-10 w-14 rounded-lg border border-line" data-testid="np-color" /></label>
      <label className="grid gap-1 text-sm font-bold">{A("Extra emoji choices")}<span className="flex gap-2"><input className={inputCls} value={emojis} onChange={(e) => setEmojis(e.target.value)} placeholder="🧁 🥨 🫖" data-testid="np-emojis" />
        <Btn disabled={!ok} onClick={() => save({ noPhoto: { ...r.noPhoto, emojis } })}>{A("Save")}</Btn></span></label>
      <div className="flex flex-wrap gap-1 text-xl" aria-hidden>{[...EMOJI_CHOICES, ...[...emojis.matchAll(/\p{Extended_Pictographic}️?/gu)].map((m) => m[0])].slice(0, 60).map((e, i) => <span key={i}>{e}</span>)}</div>
      <p className="text-sm"><b>{A("Products without photo")}:</b> {noPhoto.length} · 🛒 {plain.length}</p>
      {can("products.edit") && <Btn variant="ghost" className="w-fit" disabled={busy || !plain.length} onClick={fill} data-testid="np-fill">{A("Fill suggested emoji (only where it is still the default 🛒)")}</Btn>}
    </div></Panel>);
}

function FiltersPanel() {
  const { A, lang } = useAdmin(); const shop = useShop(); const { r, save, ok } = useRules();
  const feats = featuresOf(shop.features);
  const all = [...new Set([...r.filters, ...Object.keys(BUILTIN_FILTERS), ...feats.filter((f) => f.active && f.filter && f.kind !== "text").map((f) => "f:" + f.id)])]
    .filter((k) => BUILTIN_FILTERS[k] || feats.some((f) => "f:" + f.id === k && f.active && f.filter));
  const name = (k: string) => (BUILTIN_FILTERS[k] ? BUILTIN_FILTERS[k][lang] : pickT(lang, feats.find((f) => "f:" + f.id === k)!.name));
  const shown = filterOrder(shop.settings, feats);
  const move = (i: number, d: number) => { const l = [...all]; const j = i + d; if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; save({ filters: l }); };
  return (<Panel title="Shop filters"><p className="mb-3 text-sm text-muted">{A("Order and show / hide the filters customers see on category, search and offer pages.")}</p>
    <ol className="grid gap-1.5" data-testid="filter-order">{all.map((k, i) => (<li key={k} className="flex items-center gap-2 rounded-xl border border-line bg-white px-3 py-2" data-testid={`fo-${k}`}>
      <b className="w-5 text-xs text-muted">{i + 1}</b><span className="flex-1 font-bold">{name(k)}</span><Tag tone={k.startsWith("f:") ? "good" : "brand"}>{A(k.startsWith("f:") ? "Feature" : "Built-in")}</Tag>
      {ok && <><button className="p-1" title={A("Move up")} onClick={() => move(i, -1)}><ArrowUp className="size-4" /></button><button className="p-1" title={A("Move down")} onClick={() => move(i, 1)}><ArrowDown className="size-4" /></button></>}
      <Switch checked={shown.includes(k)} onChange={(v) => ok && save({ filtersOff: v ? r.filtersOff.filter((x) => x !== k) : [...r.filtersOff, k] })} label={name(k)} /></li>))}</ol>
    {!ok && <p className="mt-2 text-xs text-muted">{A("Only staff with “Edit settings” can change this.")}</p>}</Panel>);
}
