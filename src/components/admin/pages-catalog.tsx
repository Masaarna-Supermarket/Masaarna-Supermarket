"use client";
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
import { basePrice, EMOJI_CHOICES, LIST_KEYS, netOf, PER_LABEL, suggestEmoji, type ListKey, type NetUnit } from "@/lib/catalog-helpers";
import { LIST_NAMES, setPins } from "./collections";

const UNITS: Record<string, { en: string; ar: string }> = { pc: { en: "pc", ar: "حبة" }, kg: { en: "kg", ar: "كغ" }, L: { en: "L", ar: "لتر" }, g100: { en: "100 g", ar: "100 غ" } };
const unitKey = (u?: { en: string }) => Object.keys(UNITS).find((k) => UNITS[k].en === u?.en) || "pc";
const slugify = (s: string) => String(s).toLowerCase().replace(/[^a-z0-9؀-ۿ]+/g, "-").replace(/(^-|-$)/g, "") || "item";

type PForm = Product & { unitKey: string; tagsTxt: string; variantsTxt: string; netQty: string; netUnit: NetUnit; lists: ListKey[] };
function ProductModal({ p, onClose }: { p: Product | "new" | null; onClose: () => void }) {
  const { A } = useAdmin(); const shop = useShop(); const [now] = useState(() => Date.now());
  const blank: Product = { id: "", slug: "", name: { en: "", ar: "" }, desc: { en: "", ar: "" }, cat: shop.categories[0]?.id || "", brand: "", price: 0, oldPrice: null, stock: 0, size: "", unit: UNITS.pc, uq: 1, emoji: "🛒", color: "#efe7d8", image: "", tags: [], variants: [], active: true, featured: false, age18: false, popular: 50, sold: 0, createdAt: now };
  const src = p === "new" ? blank : p;
  const pinsOf = (id: string) => LIST_KEYS.filter((k) => (shop.settings.collections?.[k]?.pins || []).includes(id));
  const [v, set] = useForm<PForm>(src ? { ...src, netQty: src.net?.qty ? String(src.net.qty) : "", netUnit: src.net?.unit || "g", lists: src.id ? pinsOf(src.id) : [], unitKey: unitKey(src.unit), tagsTxt: (src.tags || []).join(", "), variantsTxt: (src.variants || []).map((x) => [x.label.en, x.label.ar, x.price, x.uq ?? ""].join(" | ")).join("\n") } : ({} as PForm));
  if (!src) return null;
  const defs: FieldDef[] = [
    { k: "name", label: "Name", type: "bi", req: true }, { k: "desc", label: "Description", type: "bitext" },
    { k: "cat", label: "Category", type: "select", options: shop.categories.map((c) => [c.id, `${c.parent ? "— " : ""}${c.emoji} ${c.name.en}`]) },
    { k: "brand", label: "Brand" }, { k: "code", label: "Code" }, { k: "barcode", label: "Barcode" },
    { k: "price", label: "Price (AED)", type: "number", step: "0.01", min: 0, req: true }, { k: "oldPrice", label: "Old price (shows a sale badge)", type: "number", step: "0.01", min: 0 },
    { k: "stock", label: "Stock", type: "number", min: 0, req: true }, { k: "size", label: "Pack size shown (e.g. 500 g)" },
    { k: "unitKey", label: "Price-per-unit base", type: "select", options: Object.entries(UNITS).map(([k, u]) => [k, u.en]) },
    { k: "uq", label: "Pack contains how many base units (e.g. 0.5 for 500 g per kg)", type: "number", step: "0.001", min: 0 },
    { k: "image", label: "Photo (optional)", type: "image", help: "Square photo on white, WebP preferred." }, { k: "emoji", label: "Picture emoji (used when there is no photo)" }, { k: "color", label: "Tile colour", type: "color" },
    { k: "tagsTxt", label: "Search tags (comma separated)" }, { k: "variantsTxt", label: "Variants: one per line as  label EN | label AR | price | base units", type: "textarea", rows: 3 },
    { k: "featured", label: "Featured", type: "check" }, { k: "age18", label: "18+ only (age check)", type: "check" }, { k: "active", label: "Active (visible in shop)", type: "check" },
  ];
  const save = async () => {
    if (!v.name.en && !v.name.ar) return toast.error(A("Name is required"), { duration: 6000 });
    if (!(Number(v.price) > 0)) return toast.error(A("Price must be more than 0"), { duration: 6000 });
    const { unitKey: uk, tagsTxt, variantsTxt, netQty, netUnit, lists, ...rest } = v;
    const x: Product = { ...rest, price: Number(v.price), stock: Math.max(0, Number(v.stock) || 0), unit: UNITS[uk], uq: Number(v.uq) || 1, demoPrice: p === "new" ? false : v.demoPrice && v.price === src.price,
      tags: tagsTxt.split(",").map((s) => s.trim()).filter(Boolean),
      variants: variantsTxt.split("\n").map((l) => l.split("|").map((s) => s.trim())).filter((a) => a[0] && a[2]).map(([le, la, pr, uq], i) => ({ id: "v" + (i + 1), label: { en: le, ar: la || le }, price: Number(pr), uq: uq ? Number(uq) : undefined })) };
    if (x.variants.length) x.price = x.variants[0].price;
    x.tags = x.tags.filter((t) => t !== "ar-draft"); // saved by staff = Arabic name checked
    if (x.oldPrice && x.oldPrice <= x.price) x.oldPrice = null;
    if (!x.slug) x.slug = slugify(x.name.en || x.name.ar) + "-" + Date.now().toString(36).slice(-4);
    if (Number(netQty) > 0) x.net = { qty: Number(netQty), unit: netUnit }; else delete x.net;
    await shop.saveItem("products", x);
    const id = x.id || shop.products.find((q) => q.slug === x.slug)?.id; // new products get their id on save
    if (id && (lists.join() !== pinsOf(id).join())) await shop.saveSettings({ collections: setPins(shop.settings, id, lists) });
    toast.success(A("Saved")); onClose();
  };
  return (<Modal open onClose={onClose} title={p === "new" ? "Add product" : "Edit product"} footer={<><Btn variant="ghost" onClick={onClose}>{A("Cancel")}</Btn><Btn onClick={save} data-testid="save">{A("Save")}</Btn></>}>
    <Fields defs={defs} value={v as unknown as Record<string, unknown>} onChange={set} />
    <ProductExtras v={v} set={set} /></Modal>);
}

/** Net content (price per kg / L), emoji picker and collections for one product (D-52). */
function ProductExtras({ v, set }: { v: PForm; set: (k: string, x: unknown) => void }) {
  const { lang, A } = useAdmin(); const shop = useShop();
  const auto = netOf({ size: v.size, name: v.name });
  const preview = basePrice({ ...v, price: Number(v.price), net: Number(v.netQty) > 0 ? { qty: Number(v.netQty), unit: v.netUnit } : undefined } as Product);
  const catEmoji = shop.categories.find((c) => c.id === v.cat)?.emoji;
  return (<div className="mt-4 grid gap-4 rounded-xl border border-line bg-cream/50 p-3" data-testid="product-extras">
    <div className="grid gap-1.5"><b className="text-sm">{A("Net content (for price per kg / L)")}</b>
      <div className="flex flex-wrap items-center gap-2">
        <input className={cn(inputCls, "w-28")} type="number" min={0} step="any" value={v.netQty} onChange={(e) => set("netQty", e.target.value)} placeholder={auto ? String(auto.qty) : "—"} data-testid="net-qty" dir="ltr" />
        <select className={cn(inputCls, "w-32")} value={v.netUnit} onChange={(e) => set("netUnit", e.target.value)} data-testid="net-unit"><option value="g">g</option><option value="ml">ml</option><option value="pc">{A("pieces")}</option></select>
        <small className="text-muted">{Number(v.netQty) > 0 ? "" : auto ? `${A("Found automatically")}: ${auto.qty} ${auto.unit}` : A("Not found in name/size: type it to show the unit price")}</small></div>
      {preview && <small className="font-bold text-good" data-testid="unit-preview">→ {money(preview.value, lang)} / {PER_LABEL[preview.per][lang]}</small>}</div>
    <div className="grid gap-1.5"><b className="text-sm">{A("Picture emoji (used when there is no photo)")}</b>
      <div className="flex flex-wrap gap-1" data-testid="emoji-pick">{[suggestEmoji(v, catEmoji), ...EMOJI_CHOICES].filter((e, i, a) => a.indexOf(e) === i).slice(0, 40).map((e, i) => (
        <button key={e} type="button" onClick={() => set("emoji", e)} className={cn("grid size-9 place-items-center rounded-lg border text-xl", v.emoji === e ? "border-brand-600 bg-brand-50" : "border-line bg-white", i === 0 && "ring-2 ring-accent/40")} title={i === 0 ? A("Suggested") : undefined}>{e}</button>))}</div></div>
    <div className="grid gap-1.5"><b className="text-sm">{A("Show in home collections")}</b>
      <div className="flex flex-wrap gap-3">{LIST_KEYS.map((k) => (<label key={k} className="flex items-center gap-2"><input type="checkbox" className="size-[18px] accent-brand-600" checked={v.lists.includes(k)} data-testid={`pin-${k}`}
        onChange={(e) => set("lists", e.target.checked ? [...v.lists, k] : v.lists.filter((x) => x !== k))} />{A(LIST_NAMES[k])}</label>))}</div></div>
  </div>);
}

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
      const p: Product = old ? structuredClone(old) : { id: "", slug: "", name: { en: "", ar: "" }, desc: { en: "", ar: "" }, cat: shop.categories[0].id, brand: "", price: 0, oldPrice: null, stock: 0, size: "", unit: UNITS.pc, uq: 1, emoji: "🛒", color: "#efe7d8", image: "", tags: [], variants: [], active: true, featured: false, age18: false, popular: 50, sold: 0, createdAt: Date.now() };
      if (en) p.name.en = en; if (ar) p.name.ar = ar;
      if (price > 0) { if (p.variants.length && p.price > 0) { const f = price / (p.variants.find((x) => x.uq === 1)?.price || p.price); p.variants = p.variants.map((x) => ({ ...x, price: Math.round(x.price * f * 100) / 100 })); p.price = p.variants[0].price; } else p.price = price; p.demoPrice = false; }
      const op = get(r, "old_price"); if (op) p.oldPrice = parseFloat(op) || null;
      const st = get(r, "stock"); if (st) p.stock = Math.max(0, parseInt(st, 10) || 0);
      const cat = get(r, "category"); if (cat) p.cat = (shop.categories.find((c) => c.id === cat || [c.name.en, c.name.ar].some((n) => n.toLowerCase() === cat.toLowerCase())) || shop.categories.find((c) => c.id === p.cat))?.id || p.cat;
      for (const k of ["brand", "size", "image", "barcode", "code"] as const) { const x = get(r, k); if (x) (p as unknown as Record<string, string>)[k] = x; }
      const u = get(r, "unit"); if (UNITS[u]) p.unit = UNITS[u];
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
  const list = useMemo(() => shop.products.filter((p) => (!q || [p.name.en, p.name.ar, p.brand, p.code, p.barcode, p.id, ...(p.tags || [])].join(" ").toLowerCase().includes(q.toLowerCase())) && (!c || p.cat === c)), [shop.products, q, c]);
  const shown = list.slice(0, 200);
  const bulk = async () => {
    const n = Number(val);
    for (const id of sel) { const p = structuredClone(shop.products.find((x) => x.id === id)!);
      if (act === "price" && n > 0) { p.price = n; p.variants = []; p.demoPrice = false; }
      if (act === "pct" && n) { const f = 1 + n / 100; p.price = Math.round(p.price * f * 100) / 100; p.variants = p.variants.map((x) => ({ ...x, price: Math.round(x.price * f * 100) / 100 })); }
      if (act === "stock") p.stock = Math.max(0, n || 0); if (act === "addstock") p.stock = Math.max(0, p.stock + (n || 0));
      if (act === "cat" && val) p.cat = val; if (act === "show") p.active = true; if (act === "hide") p.active = false;
      if (act === "emoji") { if (p.image && p.emoji && p.emoji !== "🛒") continue; p.emoji = suggestEmoji(p, shop.categories.find((c) => c.id === p.cat)?.emoji); }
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
        {can("products.bulk") && <><Btn variant="ghost" onClick={() => setImp(true)} data-testid="import"><Upload className="size-4" />{A("Import any CSV (match columns)")}</Btn>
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
        {[["price", "Set price"], ["pct", "Change price by %"], ["stock", "Set stock"], ["addstock", "Add to stock"], ["cat", "Move to category"], ["show", "Show in shop"], ["hide", "Hide from shop"],
          ["pin:popular", "Add to Most popular"], ["pin:best", "Add to Bestsellers"], ["pin:new", "Add to New arrivals"], ["unpin:popular", "Remove from Most popular"], ["unpin:best", "Remove from Bestsellers"], ["unpin:new", "Remove from New arrivals"],
          ["emoji", "Set picture emoji automatically"]].map(([k, l]) => <option key={k} value={k}>{A(l)}</option>)}</select>
      {act === "cat" ? <select className="rounded-lg px-2 py-1 text-ink" value={val} onChange={(e) => setVal(e.target.value)}><option value="">—</option>{shop.categories.map((x) => <option key={x.id} value={x.id}>{pickT(lang, x.name)}</option>)}</select>
        : !["show", "hide", "emoji"].includes(act) && !act.includes("pin:") && <input className="w-24 rounded-lg px-2 py-1 text-ink" type="number" value={val} onChange={(e) => setVal(e.target.value)} aria-label={A("Value")} />}
      <Btn className="bg-white text-brand-700 hover:bg-cream" onClick={bulk} data-testid="bulk-apply">{A("Apply")}</Btn></div>)}
    <Panel><Table><thead><tr><th><input type="checkbox" aria-label={A("Select")} checked={shown.length > 0 && shown.every((p) => sel.has(p.id))} onChange={(e) => setSel(e.target.checked ? new Set(shown.map((p) => p.id)) : new Set())} /></th>
      <th /><th>{A("Product")}</th><th>{A("Category")}</th><th>{A("Price")}</th><th>{A("Stock")}</th><th>{A("Active")}</th><th /></tr></thead>
      <tbody>{shown.map((p) => (<tr key={p.id} data-testid="prow">
        <td><input type="checkbox" checked={sel.has(p.id)} onChange={(e) => { const n = new Set(sel); if (e.target.checked) n.add(p.id); else n.delete(p.id); setSel(n); }} /></td>
        <td className="w-12"><ProductImage p={p} size="xs" className="size-10" /></td>
        <td><b>{p.name.en}</b><br /><small dir="rtl" className="text-muted">{p.name.ar}</small>{p.age18 && <Tag>18+</Tag>}{p.variants.length > 0 && <Tag>{A(`${p.variants.length} variants`)}</Tag>}</td>
        <td>{pickT(lang, shop.categories.find((x) => x.id === p.cat)?.name)}</td>
        <td>{money(p.price, lang)}{p.oldPrice && <><br /><s className="text-muted">{money(p.oldPrice, lang)}</s></>}{p.demoPrice && <><br /><Tag tone="warn">{A("demo price")}</Tag></>}</td>
        <td><input type="number" min={0} defaultValue={p.stock} key={p.stock} aria-label={A("Stock")} className={cn("w-20 rounded-lg border px-2 py-1", p.stock <= s.lowStock ? "border-accent bg-[#fff4ef]" : "border-line")}
          onBlur={async (e) => { const n = Math.max(0, parseInt(e.target.value, 10) || 0); if (n !== p.stock) { await shop.saveItem("products", { ...p, stock: n }); toast.success(A("Stock saved")); } }} /></td>
        <td><Switch checked={p.active} label={A("Active")} onChange={async (x) => { await shop.saveItem("products", { ...p, active: x }); toast(A(x ? "Shown in shop" : "Hidden from shop")); }} /></td>
        <td className="whitespace-nowrap"><Btn variant="link" onClick={() => setEdit(p)}>{A("Edit")}</Btn> · <Btn variant="link" className="text-bad" onClick={async () => { if (await ask("Delete this product? Old orders keep their copy.")) await shop.removeItem("products", p.id); }}>{A("Delete")}</Btn></td>
      </tr>))}</tbody></Table>{list.length > 200 && <p className="mt-2 text-sm text-muted">+{list.length - 200}… ({A("Search")})</p>}</Panel>
    {edit && <ProductModal p={edit} onClose={() => setEdit(null)} />}
    <ImportModal open={imp} onClose={() => setImp(false)} />{confirmUi}
  </>);
}

export function Categories() {
  const { lang, A } = useAdmin(); const shop = useShop(); const [ask, confirmUi] = useConfirm();
  const [edit, setEdit] = useState<Category | null>(null);
  const tops = shop.categories.filter((c) => !c.parent).sort((a, b) => a.sort - b.sort);
  const defs: FieldDef[] = [{ k: "name", label: "Name", type: "bi", req: true }, { k: "emoji", label: "Emoji" }, { k: "color", label: "Tile colour", type: "color" },
    { k: "parent", label: "Parent category", type: "select", options: [["", "(top level)"], ...tops.filter((c) => c.id !== edit?.id).map((c) => [c.id, c.name.en] as [string, string])] }, { k: "sort", label: "Order", type: "number" }];
  const Row = ({ c, sub }: { c: Category; sub?: boolean }) => (<tr><td>{sub ? "↳ " : ""}{c.emoji} <b>{pickT(lang, c.name)}</b></td><td>{shop.products.filter((p) => p.cat === c.id).length}</td><td>{c.sort}</td>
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
