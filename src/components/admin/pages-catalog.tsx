"use client";
import { Products as ProductsPage } from "./products-page";
import { catPhoto, smallPhoto } from "@/lib/cat-photos";
import { useState } from "react";
import Papa from "papaparse";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { useShop } from "@/lib/store";
import type { Category, Product } from "@/lib/types";
import { pickT } from "./util";
import { Btn, Fields, Modal, Panel, Table, inputCls, useAdmin, useConfirm, useForm, type FieldDef } from "./kit";
import { ExcelBar } from "./excel";
import { categoriesDef } from "./excel-defs";
import { SOLD_AS, setMainPrice, type SoldAs } from "@/lib/catalog-model";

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

export function Products() { return <ProductsPage importModal={(open, close) => <ImportModal open={open} onClose={close} />} />; }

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
