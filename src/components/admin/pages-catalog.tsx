"use client";
import { catPhoto, smallPhoto } from "@/lib/cat-photos";
import { useMemo, useState } from "react";
import Papa from "papaparse";
import { Plus, Upload } from "lucide-react";
import { toast } from "sonner";
import { useShop } from "@/lib/store";
import type { Category, Product } from "@/lib/types";
import { cn, money, pickT } from "./util";
import { Btn, Fields, Modal, Panel, Switch, Table, Tag, inputCls, useAdmin, useConfirm, useForm, type FieldDef } from "./kit";
import { ProductImage } from "../shop/bits";
import { ExcelBar } from "./excel";
import { categoriesDef, phenixDef, productsDef, talabatDef } from "./excel-defs";
import { LIST_KEYS, type ListKey } from "@/lib/catalog-helpers";
import { SOLD_AS, endOffer, mainPrice, oldFor, setMainPrice, startOffer, brandList, featIds, featuresOf, type SoldAs } from "@/lib/catalog-model";
import { setPins } from "./collections";
import { StoreUpdate } from "./store-update";
import { ProductModal } from "./product-form";

const slugify = (s: string) => String(s).toLowerCase().replace(/[^a-z0-9؀-ۿ]+/g, "-").replace(/(^-|-$)/g, "") || "item";

// Import any CSV: match its columns to product fields (like CS-Cart's Advanced Import), dry run first.
const COLS = ["id", "code", "barcode", "name_en", "name_ar", "category", "brand", "price", "old_price", "stock", "size", "unit", "units_per_pack", "image", "active"] as const;
const GUESS: Record<string, string[]> = { name_en: ["item name", "name", "name en", "english name"], price: ["sale price", "price", "selling price"], stock: ["quantity", "qty", "stock"], barcode: ["barcode", "sku"], category: ["main category english", "category", "class"], image: ["photo link", "image", "photo", "best image link (use this)"], code: ["code", "item code"] };
function ImportModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { A } = useAdmin(); const shop = useShop();
  const [rows, setRows] = useState<string[][]>([]), [map, setMap] = useState<Record<string, number>>({}), [plan, setPlan] = useState<{ add: Product[]; upd: Product[]; skip: number } | null>(null);
  const head = rows[0] || [];
  const load = (file: File) => Papa.parse<string[]>(file, { skipEmptyLines: true, complete: (r) => {
    const data = r.data.map((x) => x.map((c) => String(c ?? "").replace(/^﻿/, ""))); setRows(data); setPlan(null);
    const h = data[0].map((x) => x.trim().toLowerCase().replace(/[\s-]+/g, "_"));
    setMap(Object.fromEntries(COLS.map((c) => [c, h.findIndex((x, i) => x === c || (GUESS[c] || []).includes(data[0][i].trim().toLowerCase()))])));
  } });
  const build = () => {
    const get = (r: string[], c: string) => (map[c] >= 0 ? (r[map[c]] ?? "").trim() : "");
    const add: Product[] = [], upd: Product[] = []; let skip = 0;
    for (const r of rows.slice(1)) {
      const old = shop.products.find((p) => (get(r, "id") && p.id === get(r, "id")) || (get(r, "code") && p.code === get(r, "code")) || (get(r, "barcode") && p.barcode === get(r, "barcode")));
      const en = get(r, "name_en"), ar = get(r, "name_ar"), price = parseFloat(get(r, "price"));
      if (!old && (!(en || ar) || !(price > 0))) { skip++; continue; }
      const p: Product = old ? structuredClone(old) : { id: "", slug: "", name: { en: "", ar: "" }, desc: { en: "", ar: "" }, cat: shop.categories[0].id, brand: "", price: 0, oldPrice: null, stock: 0, size: "", unit: SOLD_AS.pack.unit, uq: 1, emoji: "🛒", color: "#efe7d8", image: "", tags: [], variants: [], active: true, featured: false, age18: false, popular: 50, sold: 0, createdAt: Date.now() };
      if (en) p.name.en = en; if (ar) p.name.ar = ar;
      if (price > 0) { setMainPrice(p, price); p.demoPrice = false; } // loose items: price per kg, weight options kept
      const op = get(r, "old_price"); if (op) p.oldPrice = parseFloat(op) || null;
      const st = get(r, "stock"); if (st) p.stock = Math.max(0, parseInt(st, 10) || 0);
      const cat = get(r, "category"); if (cat) p.cat = (shop.categories.find((c) => c.id === cat || [c.name.en, c.name.ar].some((n) => n.toLowerCase() === cat.toLowerCase())) || shop.categories.find((c) => c.id === p.cat))?.id || p.cat;
      for (const k of ["brand", "size", "image", "barcode", "code"] as const) { const x = get(r, k); if (x) (p as unknown as Record<string, string>)[k] = x; }
      const u = get(r, "unit"); const sa = ({ pc: "pack", pack: "pack", kg: "kg", g100: "kg", L: "L" } as Record<string, SoldAs>)[u]; if (sa) p.unit = SOLD_AS[sa].unit;
      const uq = parseFloat(get(r, "units_per_pack")); if (uq > 0) p.uq = uq;
      const ac = get(r, "active"); if (ac) p.active = !["0", "no", "false"].includes(ac.toLowerCase());
      if (!p.slug) p.slug = slugify(p.name.en || p.name.ar) + "-" + Math.random().toString(36).slice(2, 6);
      (old ? upd : add).push(p);
    }
    setPlan({ add, upd, skip });
  };
  const apply = async () => { for (const p of [...plan!.upd, ...plan!.add]) await shop.saveItem("products", p); toast.success(`${A("Done")}: +${plan!.add.length} / ${plan!.upd.length}`); setRows([]); setPlan(null); onClose(); };
  return (<Modal open={open} onClose={onClose} title="Import products (CSV)" footer={rows.length > 1 ? <><Btn variant="ghost" onClick={build} data-testid="dry">{A("Dry run")}</Btn><Btn disabled={!plan} onClick={apply} data-testid="apply">{A("Write changes")}</Btn></> : undefined}>
    <p className="mb-3 text-sm text-muted">{A("Any CSV works: match its columns to product fields. Rows with a known id, code or barcode are updated; others are added. Tip: export first to get a template.")}</p>
    <input type="file" accept=".csv,text/csv" aria-label={A("Choose a CSV file")} onChange={(e) => e.target.files?.[0] && load(e.target.files[0])} data-testid="csv-file" />
    {rows.length > 1 && <><h4 className="mt-4 font-bold">{A(`Match columns (${rows.length - 1} rows)`)}</h4>
      <div className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-2.5">{COLS.map((c) => (
        <label key={c} className="grid gap-1 text-sm"><span className="font-mono">{c}</span><select className={inputCls} value={map[c] ?? -1} onChange={(e) => { setMap({ ...map, [c]: +e.target.value }); setPlan(null); }}>
          <option value={-1}>{A("(skip)")}</option>{head.map((h, i) => <option key={i} value={i}>{h}</option>)}</select></label>))}</div>
      {plan && <p className="mt-4 rounded-xl bg-cream p-3 font-bold" data-testid="plan">{plan.add.length} {A("would be added")} · {plan.upd.length} {A("would be updated")} · {plan.skip} {A("skipped")}</p>}</>}
  </Modal>);
}

export function Products() {
  const { lang, A, can } = useAdmin(); const shop = useShop(); const s = shop.settings;
  const [q, setQ] = useState(""), [c, setC] = useState(""), [edit, setEdit] = useState<Product | "new" | null>(null), [imp, setImp] = useState(false);
  const [sel, setSel] = useState<Set<string>>(new Set()), [act, setAct] = useState("price"), [val, setVal] = useState(""); const [ask, confirmUi] = useConfirm();
  const feats = featuresOf(shop.features).filter((f) => f.active && f.kind !== "text");
  const curFeat = feats.find((x) => "feat:" + x.id === act);
  const list = useMemo(() => shop.products.filter((p) => (!q || [p.name.en, p.name.ar, p.brand, p.code, p.barcode, p.id, ...(p.tags || [])].join(" ").toLowerCase().includes(q.toLowerCase())) && (!c || p.cat === c)), [shop.products, q, c]);
  const shown = list.slice(0, 200);
  const bulk = async () => {
    const n = Number(val);
    for (const id of sel) { const p = structuredClone(shop.products.find((x) => x.id === id)!);
      if (act === "price" && n > 0) { setMainPrice(p, n); p.demoPrice = false; } // loose items: n = price per kg, weight options kept
      if (act === "pct" && n) { const f = 1 + n / 100; p.price = Math.round(p.price * f * 100) / 100; p.variants = p.variants.map((x) => ({ ...x, price: Math.round(x.price * f * 100) / 100 })); }
      if (act === "stock") p.stock = Math.max(0, n || 0); if (act === "addstock") p.stock = Math.max(0, p.stock + (n || 0));
      if (act === "cat" && val) p.cat = val; if (act === "show") p.active = true; if (act === "hide") p.active = false;
      if (act === "offer" && n > 0 && n < 100) startOffer(p, Math.round(mainPrice(p) * (1 - n / 100) * 100) / 100);
      if (act === "endoffer") endOffer(p);
      if (act === "brand") p.brand = val.trim();
      if (act.startsWith("feat:")) { const f = feats.find((x) => "feat:" + x.id === act)!; const cur = featIds(p, f);
        p.feat = { ...(p.feat || {}) }; if (!val) delete p.feat[f.id]; else p.feat[f.id] = f.kind === "multi" || f.kind === "color" ? [...new Set([...cur, val])] : f.kind === "yesno" ? val === "yes" : val; }
      if (act.startsWith("pin:") || act.startsWith("unpin:")) continue; // collections are saved once below
      await shop.saveItem("products", p); }
    if (act.startsWith("pin:") || act.startsWith("unpin:")) { const [mode, k] = act.split(":") as ["pin" | "unpin", ListKey]; let cols = shop.settings.collections || {};
      for (const id of sel) { const cur = LIST_KEYS.filter((x) => (cols[x]?.pins || []).includes(id)); cols = setPins({ ...shop.settings, collections: cols }, id, mode === "pin" ? [...new Set([...cur, k])] : cur.filter((x) => x !== k)); }
      await shop.saveSettings({ collections: cols }); }
    toast.success(`${A("Done")}: ${sel.size}`); setSel(new Set());
  };
  return (<>
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h1 className="text-2xl font-extrabold">{A("Products")} <small className="text-muted">{list.length}</small></h1>
      <div className="flex flex-wrap gap-2">
        {can("products.bulk") && <><Btn variant="ghost" onClick={() => setImp(true)} data-testid="import"><Upload className="size-4" />{A("Other supplier file (match columns)")}</Btn>
          <StoreUpdate />
          <ExcelBar def={productsDef()} rows={shop.products} testid="xl-products" />
          <span className="flex flex-wrap items-center gap-1.5 rounded-xl bg-sand/60 px-2 py-1" data-testid="sync-files"><b className="text-xs text-muted">Phenix / Talabat</b>
            <ExcelBar def={phenixDef()} rows={shop.products} only={["template", "import"]} labels={{ template: "Phenix template", import: "Upload Phenix file" }} testid="xl-phenix" />
            <ExcelBar def={talabatDef()} rows={shop.products.filter((p) => p.code || p.barcode)} only={["csv", "export"]} labels={{ csv: "Talabat file (CSV)", export: "Talabat (Excel)" }} testid="xl-talabat" /></span></>}
        <Btn onClick={() => setEdit("new")} data-testid="add-product"><Plus className="size-4" />{A("Add product")}</Btn></div></div>
    {shop.products.some((p) => p.demoPrice) && <p className="mb-3 rounded-xl bg-[#fff4e5] p-3 text-sm"><b>{A("Demo prices")}</b><br />{A("Products imported from the Talabat Excel have no prices yet: prices shown are demo values. Import your real price list (CSV) to replace them.")}</p>}
    <div className="mb-3 flex flex-wrap gap-2"><input className={cn(inputCls, "max-w-sm")} placeholder={A("Search products…")} value={q} onChange={(e) => setQ(e.target.value)} />
      {(() => { const n = shop.products.filter((p) => p.tags?.includes("ar-draft")).length; return n > 0 && <Btn variant="ghost" data-testid="ar-draft" onClick={() => setQ(q === "ar-draft" ? "" : "ar-draft")}>✍️ {A("Arabic names to check")} ({n})</Btn>; })()}
      <select className={cn(inputCls, "max-w-56")} value={c} onChange={(e) => setC(e.target.value)}><option value="">{A("All categories")}</option>{shop.categories.map((x) => <option key={x.id} value={x.id}>{x.emoji} {pickT(lang, x.name)}</option>)}</select></div>
    {sel.size > 0 && can("products.bulk") && (<div className="sticky top-16 z-10 mb-3 flex flex-wrap items-center gap-2 rounded-xl bg-brand-700 p-2.5 text-white" data-testid="bulkbar">
      <b>{sel.size} {A("selected")}</b>
      <select className="rounded-lg px-2 py-1 text-ink" value={act} onChange={(e) => { setAct(e.target.value); setVal(""); }}>
        {[["price", "Set price"], ["pct", "Change price by %"], ["stock", "Set stock"], ["addstock", "Add to stock"], ["cat", "Move to category"], ["show", "Show in shop"], ["hide", "Hide from shop"], ["offer", "Put on offer: % off"], ["endoffer", "End offer"],
          ["pin:popular", "Add to Most popular"], ["pin:best", "Add to Bestsellers"], ["pin:new", "Add to New arrivals"], ["unpin:popular", "Remove from Most popular"], ["unpin:best", "Remove from Bestsellers"], ["unpin:new", "Remove from New arrivals"],
          ["brand", "Set brand"]].map(([k, l]) => <option key={k} value={k}>{A(l)}</option>)}
        {feats.map((f) => <option key={f.id} value={"feat:" + f.id}>{A("Set")} {pickT(lang, f.name)}</option>)}</select>
      {act === "cat" ? <select className="rounded-lg px-2 py-1 text-ink" value={val} onChange={(e) => setVal(e.target.value)}><option value="">—</option>{shop.categories.map((x) => <option key={x.id} value={x.id}>{pickT(lang, x.name)}</option>)}</select>
        : act === "brand" ? <><input className="w-40 rounded-lg px-2 py-1 text-ink" list="bulk-brands" value={val} onChange={(e) => setVal(e.target.value)} aria-label={A("Brand")} data-testid="bulk-brand" />
          <datalist id="bulk-brands">{brandList(shop.settings, shop.products).map((b) => <option key={b} value={b} />)}</datalist></>
        : curFeat ? <select className="rounded-lg px-2 py-1 text-ink" value={val} onChange={(e) => setVal(e.target.value)} data-testid="bulk-feat"><option value="">— {A("clear")} —</option>
          {curFeat.kind === "yesno" ? <option value="yes">{A("Yes")}</option> : curFeat.values.map((x) => <option key={x.id} value={x.id}>{pickT(lang, x.label)}</option>)}</select>
        : !["show", "hide", "endoffer"].includes(act) && !act.includes("pin:") && <input className="w-24 rounded-lg px-2 py-1 text-ink" type="number" value={val} onChange={(e) => setVal(e.target.value)} aria-label={A("Value")} />}
      <Btn className="bg-white text-brand-700 hover:bg-cream" onClick={bulk} data-testid="bulk-apply">{A("Apply")}</Btn></div>)}
    <Panel><Table><thead><tr><th><input type="checkbox" aria-label={A("Select")} checked={shown.length > 0 && shown.every((p) => sel.has(p.id))} onChange={(e) => setSel(e.target.checked ? new Set(shown.map((p) => p.id)) : new Set())} /></th>
      <th /><th>{A("Product")}</th><th>{A("Category")}</th><th>{A("Price")}</th><th>{A("Stock")}</th><th>{A("Active")}</th><th /></tr></thead>
      <tbody>{shown.map((p) => (<tr key={p.id} data-testid="prow">
        <td><input type="checkbox" checked={sel.has(p.id)} onChange={(e) => { const n = new Set(sel); if (e.target.checked) n.add(p.id); else n.delete(p.id); setSel(n); }} /></td>
        <td className="w-12"><ProductImage p={p} size="xs" className="size-10" /></td>
        <td><b>{p.name.en}</b><br /><small dir="rtl" className="text-muted">{p.name.ar}</small>{p.age18 && <Tag>18+</Tag>}{p.variants.length > 0 && <Tag>{A(`${p.variants.length} variants`)}</Tag>}</td>
        <td>{pickT(lang, shop.categories.find((x) => x.id === p.cat)?.name)}</td>
        <td>{money(p.price, lang)}{oldFor(p) && <><br /><s className="text-muted">{money(oldFor(p)!, lang)}</s></>}{p.demoPrice && <><br /><Tag tone="warn">{A("demo price")}</Tag></>}</td>
        <td><input type="number" min={0} defaultValue={p.stock} key={p.stock} aria-label={A("Stock")} className={cn("w-20 rounded-lg border px-2 py-1", p.stock <= s.lowStock ? "border-accent bg-[#fff4ef]" : "border-line")}
          onBlur={async (e) => { const n = Math.max(0, parseInt(e.target.value, 10) || 0); if (n !== p.stock) { await shop.saveItem("products", { ...p, stock: n }); toast.success(A("Stock saved")); } }} /></td>
        <td><Switch checked={p.active} label={A("Active")} onChange={async (x) => { await shop.saveItem("products", { ...p, active: x }); toast(A(x ? "Shown in shop" : "Hidden from shop")); }} /></td>
        <td className="whitespace-nowrap"><Btn variant="link" onClick={() => setEdit(p)} data-testid="p-edit">{A("Edit")}</Btn> · <Btn variant="link" className="text-bad" onClick={async () => { if (await ask("Delete this product? Old orders keep their copy.")) await shop.removeItem("products", p.id); }}>{A("Delete")}</Btn></td>
      </tr>))}</tbody></Table>{list.length > 200 && <p className="mt-2 text-sm text-muted">+{list.length - 200}… ({A("Search")})</p>}</Panel>
    {edit && <ProductModal p={edit} onClose={() => setEdit(null)} />}
    <ImportModal open={imp} onClose={() => setImp(false)} />{confirmUi}
  </>);
}

export function Categories() {
  const { lang, A } = useAdmin(); const shop = useShop(); const [ask, confirmUi] = useConfirm();
  const [edit, setEdit] = useState<Category | null>(null);
  const tops = shop.categories.filter((c) => !c.parent).sort((a, b) => a.sort - b.sort);
  const defs: FieldDef[] = [{ k: "name", label: "Name", type: "bi", req: true }, { k: "image", label: "Photo", type: "image", help: "Square, white or transparent background, 600 x 600 or larger. Empty = the ready photo." }, { k: "emoji", label: "Emoji (only when there is no photo)" }, { k: "color", label: "Tile colour", type: "color" },
    { k: "parent", label: "Parent category", type: "select", options: [["", "(top level)"], ...tops.filter((c) => c.id !== edit?.id).map((c) => [c.id, c.name.en] as [string, string])] }, { k: "sort", label: "Order", type: "number" }];
  const Row = ({ c, sub }: { c: Category; sub?: boolean }) => (<tr><td><span className="flex items-center gap-3">{sub ? "↳ " : ""}<button type="button" onClick={() => setEdit(c)} aria-label={A("Photo")} data-testid={`cat-photo-${c.id}`} className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl border border-line bg-white text-2xl hover:border-brand-500">{catPhoto(c) ? <img src={smallPhoto(catPhoto(c))} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-full object-contain p-1" /> : c.emoji}</button><b>{pickT(lang, c.name)}</b></span></td><td>{shop.products.filter((p) => p.cat === c.id).length}</td><td>{c.sort}</td>
    <td className="whitespace-nowrap"><Btn variant="link" onClick={() => setEdit(c)}>{A("Edit")}</Btn> · <Btn variant="link" className="text-bad" onClick={async () => {
      if (shop.products.some((p) => p.cat === c.id) || shop.categories.some((x) => x.parent === c.id)) return toast.error(A("Move its products and sub-categories first"), { duration: 6000 });
      if (await ask("Delete this category?")) await shop.removeItem("categories", c.id); }}>{A("Delete")}</Btn></td></tr>);
  return (<>
    <div className="mb-3 flex flex-wrap items-center gap-2"><h1 className="me-auto text-2xl font-extrabold">{A("Categories")}</h1><ExcelBar def={categoriesDef()} rows={shop.categories} testid="xl-categories" /><Btn onClick={() => setEdit({ id: "", name: { en: "", ar: "" }, emoji: "🛒", color: "#efe7d8", parent: null, sort: 20 })}><Plus className="size-4" />{A("Add category")}</Btn></div>
    <Panel><Table><thead><tr><th>{A("Name")}</th><th>{A("Products")}</th><th>{A("Order")}</th><th /></tr></thead>
      <tbody>{tops.map((c) => [<Row key={c.id} c={c} />, ...shop.categories.filter((s) => s.parent === c.id).map((s) => <Row key={s.id} c={s} sub />)])}</tbody></Table></Panel>
    {edit && <CatModal c={edit} defs={defs} onClose={() => setEdit(null)} />}{confirmUi}
  </>);
}
function CatModal({ c, defs, onClose }: { c: Category; defs: FieldDef[]; onClose: () => void }) {
  const { A } = useAdmin(); const shop = useShop(); const [v, set] = useForm<Category>({ ...c, parent: c.parent || ("" as unknown as null) });
  return (<Modal open onClose={onClose} title={c.id ? "Edit category" : "Add category"} footer={<Btn onClick={async () => {
    if (!v.name.en && !v.name.ar) return toast.error(A("Name is required"), { duration: 6000 });
    await shop.saveItem("categories", { ...v, parent: v.parent || null, id: v.id || slugify(v.name.en || v.name.ar), sort: Number(v.sort) || 0 }); toast.success(A("Saved")); onClose(); }}>{A("Save")}</Btn>}>
    <Fields defs={defs} value={v as unknown as Record<string, unknown>} onChange={set} /></Modal>);
}
