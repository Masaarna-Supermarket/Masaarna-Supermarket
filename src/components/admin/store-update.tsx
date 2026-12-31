"use client";
// "Update the whole store from Excel" (D-59). One file, matched by BARCODE (never by item code): prices, names, sizes, quantities,
// photos and categories are updated, missing products are added, products that are not in the file can be hidden.
// Nothing is written before the summary is shown; a restore point is made first. Rows are saved in groups, so 1,300 items take seconds.
// Accepts our own "Store update" sheet and the Talabat sheet (Item name, Barcode, talabat price, Description English / Arabic).
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { RefreshCw } from "lucide-react";
import { useShop } from "@/lib/store";
import type { Category, Product } from "@/lib/types";
import { SOLD_AS, mainPrice } from "@/lib/catalog-model";
import { Btn, Modal, Switch, inputCls, useAdmin } from "./kit";
import { money, pickT } from "./util";

const NEW_CATS: Category[] = [
  { id: "care", name: { en: "Personal care & cleaning", ar: "العناية الشخصية والتنظيف" }, emoji: "🧴", color: "#dfeaf0", parent: null, sort: 21 },
  { id: "ice", name: { en: "Ice cream", ar: "آيس كريم" }, emoji: "🍦", color: "#f6dbe6", parent: null, sort: 22 },
  { id: "occasion", name: { en: "Flowers & occasion trays", ar: "ورد وضيافة المناسبات" }, emoji: "💐", color: "#fbe4ea", parent: null, sort: 23 },
];
const COLS: Record<string, string[]> = { id: ["product id"], barcode: ["barcode", "الباركود"], en: ["name (english)"], ar: ["name (arabic)"], cat: ["category"], brand: ["brand"], price: ["shop price", "sale price"], tprice: ["talabat price"], sold: ["sold as"], size: ["size"], qty: ["quantity", "current balance", "stock"], qfrom: ["quantity from"], photo: ["photo link"], emoji: ["emoji"], item: ["item name"], den: ["description english"], dar: ["description arabic"], code: ["item code"], opts: ["weights (g)"], show: ["show"] };
const bare = (s: string) => s.trim().replace(/\.0+$/, "").replace(/^0+/, "");
const title = (d: string) => d.split("—")[0].replace(/^[^\p{L}\p{N}]+/u, "").replace(/\s+/g, " ").trim();
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "item";
/** the database returns keys in another order, so compare by content */
const canon = (v: unknown): string => JSON.stringify(v, (_, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).filter(([, y]) => y !== undefined).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
const r2 = (n: number) => Math.round(n * 100) / 100;
/** weight choices of a loose item: watermelon and pumpkin are never sold by 250 g */
export function weights(kg: number, name: string, opts = ""): Product["variants"] {
  const own = opts.split(/[,;]/).map((x) => parseInt(x)).filter((x) => x > 0); // the "Weights (g)" column wins
  const w = own.length ? own : /watermelon|pumpkin|cabbage/i.test(name) ? [1000, 2000, 3000, 5000] : [250, 500, 800, 1000, 2000, 3000];
  return w.map((g) => ({ id: "w" + g, label: g < 1000 ? { en: `${g} g`, ar: `${g} غ` } : { en: `${g / 1000} kg`, ar: `${g / 1000} كغ` }, price: r2((kg * g) / 1000), uq: g / 1000 }));
}
type Plan = { add: Product[]; upd: Product[]; same: number; hide: Product[]; cats: Category[]; price: { p: Product; was: number }[]; skip: string[] };

export function buildPlan(rows: string[][], products: Product[], cats: Category[], markup: number): Plan | string {
  const hi = rows.findIndex((r) => r.some((c) => /^barcode|^الباركود/i.test(String(c).trim())) && r.some((c) => /price/i.test(c)));
  if (hi < 0) return "The file needs a Barcode column and a price column.";
  const head = rows[hi].map((c) => String(c).trim().toLowerCase()), at: Record<string, number> = {};
  for (const [k, names] of Object.entries(COLS)) at[k] = head.findIndex((h) => names.some((n) => h === n || (n.includes("price") && h.startsWith(n))));
  const byBar = new Map(products.filter((p) => p.barcode).map((p) => [bare(p.barcode!), p])), byId = new Map(products.map((p) => [p.id, p])), known = new Set([...cats, ...NEW_CATS].map((c) => c.id));
  const out: Plan = { add: [], upd: [], same: 0, hide: [], cats: [], price: [], skip: [] }, seen = new Set<string>(), slugs = new Set(products.map((p) => p.slug));
  for (const r of rows.slice(hi + 1)) {
    const g = (k: string) => (at[k] >= 0 ? String(r[at[k]] ?? "").trim() : "");
    const bar = g("barcode").replace(/\.0+$/, ""); if (!bar) continue;
    const den = g("den"), dar = g("dar"), old = byId.get(g("id")) || byBar.get(bare(bar)), kgText = /per\s*kg/i.test(den);
    const en = g("en") || (old ? old.name.en : title(den) || g("item")), ar = g("ar") || (old ? old.name.ar : title(dar) || en);
    const price = r2(g("price") ? parseFloat(g("price")) : parseFloat(g("tprice")) * markup);
    if (!en || !(price > 0) || seen.has(old?.id || bare(bar))) { out.skip.push(`${bar} ${en}`); continue; }
    const p: Product = old ? structuredClone(old) : { id: "r" + bar, slug: "", code: bar, name: { en: "", ar: "" }, desc: { en: "", ar: "" }, cat: "pantry", brand: "", price: 0, oldPrice: null, stock: 0, size: "", unit: SOLD_AS.pack.unit, uq: 1, emoji: "🛒", color: "#efe7d8", image: "", tags: [], variants: [], active: true, featured: false, age18: false, popular: 20, sold: 0, createdAt: Date.now() };
    seen.add(old?.id || bare(bar)); if (!old && byId.has(p.id)) p.id += "n";
    p.barcode = bar; p.name = { en, ar }; if (den) p.desc = { en: den, ar: dar || p.desc.ar };
    if (known.has(g("cat"))) p.cat = g("cat"); if (g("brand")) p.brand = g("brand"); if (g("emoji")) p.emoji = g("emoji"); if (/^https:\/\//.test(g("photo"))) p.image = g("photo");
    p.active = g("show") ? !/^(no|0|false|لا)$/i.test(g("show")) : !!p.image; // rule of 31 Dec 2026: a product without a photo is not shown
    const sold = g("sold") || (old ? (old.variants.length ? "kg" : "pack") : kgText ? "kg" : "pack"), was = mainPrice(p);
    if (sold === "kg") { p.unit = SOLD_AS.kg.unit; p.uq = 1; p.size = "1 kg"; delete p.net; const w = weights(price, en, g("opts")); const same = p.variants.length === w.length && p.variants.every((v, i) => v.id === w[i].id && v.uq === w[i].uq && Math.abs(v.price - w[i].price) < 0.006); if (!same) p.variants = w; p.price = p.variants[0].price; }
    else { if (p.variants.length || old?.size === "Per KG") p.size = ""; p.unit = SOLD_AS.pack.unit; p.uq = 1; p.variants = []; p.price = price; if (at.size >= 0 && g("size")) p.size = g("size"); }
    if (Math.abs(was - price) > 0.06 || (p.oldPrice && p.oldPrice <= price)) { p.oldPrice = null; delete p.offer; if (old) out.price.push({ p, was }); }
    p.demoPrice = false;
    const q = parseFloat(g("qty")); if (Number.isFinite(q)) p.stock = Math.max(0, Math.floor(q)); else if (!old) p.stock = 0;
    p.tags = (p.tags || []).filter((t) => t !== "check-quantity"); if (/check/i.test(g("qfrom"))) p.tags.push("check-quantity"); if (!old && g("code")) p.tags.push("item:" + g("code"));
    if (old && p.tags.length === (old.tags || []).length && p.tags.every((t) => old.tags.includes(t))) p.tags = old.tags;
    if (!p.slug) { p.slug = `${slug(en)}-${bare(bar).slice(-6).toLowerCase()}`; while (slugs.has(p.slug)) p.slug += "x"; slugs.add(p.slug); }
    if (!old) out.add.push(p); else if (canon(old) === canon(p)) out.same++; else out.upd.push(p);
  }
  out.hide = products.filter((p) => p.active && !seen.has(p.id) && !seen.has(bare(p.barcode || "-"))).map((p) => ({ ...structuredClone(p), active: false }));
  const need = new Set([...out.add, ...out.upd].map((p) => p.cat)); out.cats = NEW_CATS.filter((c) => need.has(c.id) && !cats.some((x) => x.id === c.id));
  return out;
}

export function StoreUpdate() {
  const { lang, A } = useAdmin(); const shop = useShop();
  const [open, setOpen] = useState(false), [rows, setRows] = useState<string[][] | null>(null), [file, setFile] = useState(""), [pct, setPct] = useState("17"), [hide, setHide] = useState(true), [busy, setBusy] = useState(""), [done, setDone] = useState("");
  const plan = useMemo(() => (rows ? buildPlan(rows, shop.products, shop.categories, 1 - (parseFloat(pct) || 0) / 100) : null), [rows, pct]); // eslint-disable-line react-hooks/exhaustive-deps -- the plan stays as shown while it is being written
  const load = async (f: File) => {
    setDone(""); setFile(f.name); setBusy(A("Reading…"));
    try { const m = await import("exceljs"), X = (m as unknown as { default?: typeof m }).default || m, wb = new X.Workbook(); await wb.xlsx.load(await f.arrayBuffer());
      const out: string[][] = []; wb.worksheets[0].eachRow({ includeEmpty: false }, (r) => { const a: string[] = []; r.eachCell({ includeEmpty: true }, (c, i) => { const v = c.value as unknown; a[i - 1] = v == null ? "" : typeof v === "object" ? String((v as { result?: unknown; text?: string; richText?: { text: string }[] }).result ?? (v as { text?: string }).text ?? (v as { richText?: { text: string }[] }).richText?.map((t) => t.text).join("") ?? "") : String(v); }); out.push(Array.from(a, (x) => x ?? "")); }); setRows(out); }
    catch (e) { toast.error(String((e as Error).message || e), { duration: 8000 }); } setBusy("");
  };
  const write = async () => {
    if (!plan || typeof plan === "string") return; const items = [...plan.upd, ...plan.add, ...(hide ? plan.hide : [])];
    try { setBusy(A("Making a restore point…")); await shop.backupNow();
      if (plan.cats.length) await shop.saveMany("categories", plan.cats);
      await shop.saveMany("products", items, (n) => setBusy(`${A("Saving")} ${n} / ${items.length}`));
      setDone(`${A("Done")}: ${plan.upd.length} ${A("updated")} · ${plan.add.length} ${A("added")} · ${hide ? plan.hide.length : 0} ${A("hidden")}`); setRows(null); toast.success(A("Store updated")); }
    catch (e) { toast.error(`${A("Stopped")}: ${String((e as Error).message || e)}`, { duration: 15000 }); } setBusy("");
  };
  const n = (v: number, l: string, tone = "") => <div className="rounded-xl bg-cream p-3 text-center"><b className={`block text-2xl ${tone}`}>{v}</b><small>{A(l)}</small></div>;
  return (<><Btn onClick={() => setOpen(true)} data-testid="store-update"><RefreshCw className="size-4" />{A("Update the whole store from Excel")}</Btn>
    <Modal open={open} onClose={() => !busy && setOpen(false)} title="Update the whole store from Excel" footer={plan && typeof plan !== "string" ? <Btn className="min-h-11 px-6 text-base" disabled={!!busy} onClick={write} data-testid="su-write">{busy || A("Update the store now")}</Btn> : undefined}>
      <p className="mb-3 text-sm text-muted">{A("Products are matched by barcode. You see a summary first. A restore point is made before anything changes (Settings → Backups).")}</p>
      <div className="flex flex-wrap items-end gap-3"><label className="grid gap-1 text-sm font-semibold">{A("Excel file (.xlsx)")}<input type="file" accept=".xlsx" onChange={(e) => e.target.files?.[0] && load(e.target.files[0])} data-testid="su-file" /></label>
        <label className="grid gap-1 text-sm font-semibold">{A("Shop price = Talabat price minus (%)")}<input className={inputCls} type="number" value={pct} onChange={(e) => setPct(e.target.value)} data-testid="su-pct" /></label></div>
      {busy && <p className="mt-3 font-bold" data-testid="su-busy">{busy}</p>}{done && <p className="mt-3 rounded-xl bg-green-50 p-3 font-bold text-good" data-testid="su-done">{done}</p>}
      {typeof plan === "string" && <p className="mt-3 font-bold text-bad">{A(plan)}</p>}
      {plan && typeof plan !== "string" && <div className="mt-4 grid gap-3" data-testid="su-plan"><small dir="ltr" className="text-muted">{file}</small>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">{n(plan.upd.length, "to update")}{n(plan.add.length, "to add", "text-good")}{n(plan.price.length, "price changes")}{n(plan.same, "no change")}{n(plan.hide.length, "not in the file", "text-bad")}</div>
        <label className="flex items-center gap-2.5"><Switch checked={hide} onChange={setHide} label={A("Hide products that are not in the file (they are not deleted)")} />{A("Hide products that are not in the file (they are not deleted)")}</label>
        {plan.price.length > 0 && <details><summary className="cursor-pointer font-bold">{A("Price changes")}</summary><ul className="max-h-60 overflow-y-auto text-sm">{plan.price.map(({ p, was }) => <li key={p.id} className="flex justify-between gap-3 border-b border-line py-1"><span className="truncate">{pickT(lang, p.name)}</span><span className="shrink-0">{money(was, lang)} → <b>{money(mainPrice(p), lang)}</b></span></li>)}</ul></details>}
        {plan.hide.length > 0 && <details><summary className="cursor-pointer font-bold">{A("Not in the file")}</summary><p className="text-sm">{plan.hide.map((p) => pickT(lang, p.name)).join(" · ")}</p></details>}
        {plan.skip.length > 0 && <details><summary className="cursor-pointer font-bold text-bad">{A("Rows skipped (no name or price, or written twice)")}: {plan.skip.length}</summary><p className="text-sm">{plan.skip.join(" · ")}</p></details>}</div>}
    </Modal></>);
}
