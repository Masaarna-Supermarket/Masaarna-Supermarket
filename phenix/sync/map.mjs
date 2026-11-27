// Masaarna - Phenix item mapping (pure functions, no I/O, zero dependencies).
// Shared by the dry-run tool now and by the live sync agent later.
// Field names come from the public Phenix collection (25 Nov 2026) and are matched
// case-insensitively, because Phenix mixes cases (Ut_Sell_Price / ut_barcode).

/** Case-insensitive field read: get(obj, "ut_barcode", "Material_BarCode") */
export function get(obj, ...names) {
  if (!obj || typeof obj !== "object") return undefined;
  const keys = Object.keys(obj);
  for (const n of names) {
    const k = keys.find((x) => x.toLowerCase() === n.toLowerCase());
    if (k !== undefined && obj[k] !== null && obj[k] !== "") return obj[k];
  }
  return undefined;
}

const num = (v) => {
  if (v === undefined || v === null || v === "") return null;
  const n = Number(String(v).replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
};
const truthy = (v) => v === true || v === 1 || ["1", "true", "t", "y", "yes"].includes(String(v ?? "").toLowerCase());
const clean = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
export const normBarcode = (b) => String(b ?? "").replace(/\D/g, "").replace(/^0+(?=\d{8,})/, "");

/** Pull the item array out of any of the response shapes seen in the docs. */
export function extractItems(json) {
  if (Array.isArray(json)) return json.length && Array.isArray(get(json[0], "items")) ? json.flatMap((x) => get(x, "items")) : json;
  for (const k of ["items", "edited", "result", "data"]) {
    const v = get(json, k);
    if (Array.isArray(v)) return v.length && Array.isArray(get(v[0], "items")) ? v.flatMap((x) => get(x, "items")) : v;
  }
  return [];
}
export const extractDeleted = (json) => (Array.isArray(get(json, "deleted")) ? get(json, "deleted") : []);
export const extractMaxId = (json) => num(get(json, "max_trnlg_id", "maxtrnlgid", "transaction_log_id"));

/** One Phenix material -> normalised record (all units kept). */
export function normalise(m) {
  const units = (Array.isArray(get(m, "Funits")) ? get(m, "Funits") : []).map((u, i) => ({
    id: String(get(u, "Ut_id", "Ut_ID", "unit_id") ?? i),
    name: clean(get(u, "Ut_Name", "Ut_AName", "Ut_EName")),
    equal: num(get(u, "Ut_Equal")) ?? 1,
    isDefault: truthy(get(u, "Ut_Def")),
    barcode: normBarcode(get(u, "ut_barcode")),
    sell: num(get(u, "Ut_Sell_Price")),
    dis: num(get(u, "Ut_Dis_Price")),
  }));
  const def = units.find((u) => u.isDefault) ?? units.find((u) => u.equal === 1) ?? units[0] ?? null;
  return {
    phenixId: String(get(m, "Material_id") ?? ""),
    code: clean(get(m, "Material_code")),
    barcode: normBarcode(get(m, "Material_BarCode")) || def?.barcode || "",
    nameAr: clean(get(m, "Material_aname")),
    nameEn: clean(get(m, "Material_ename")),
    classId: String(get(m, "Material_Class_ID") ?? ""),
    vat: num(get(m, "mat_vatper")),
    frozen: truthy(get(m, "mat_isfrez")),
    stock: num(get(m, "Material_Resturant_RemainAmount")), // UNCONFIRMED field meaning (see docs §4)
    min: num(get(m, "Material_Min")),
    units, def,
  };
}

/** Price pair from the default unit: discount price wins only when it is lower and > 0. */
export function priceOf(unit) {
  if (!unit || unit.sell === null) return { price: null, oldPrice: null };
  if (unit.dis !== null && unit.dis > 0 && unit.dis < unit.sell) return { price: round(unit.dis), oldPrice: round(unit.sell) };
  return { price: round(unit.sell), oldPrice: null };
}
const round = (n) => Math.round(n * 100) / 100;

/** All barcodes that identify this Phenix item (material + every unit). */
export const barcodesOf = (r) => [...new Set([r.barcode, ...r.units.map((u) => u.barcode)].filter((b) => b.length >= 6))];

/** Index website products by barcode and code for matching. */
export function indexCatalog(products) {
  const byBarcode = new Map(), byCode = new Map();
  for (const p of products) {
    const b = normBarcode(p.barcode);
    if (b) byBarcode.set(b, p);
    if (p.code) byCode.set(String(p.code).trim(), p);
  }
  return { byBarcode, byCode };
}

export function matchProduct(r, idx) {
  for (const b of barcodesOf(r)) if (idx.byBarcode.has(b)) return { p: idx.byBarcode.get(b), by: "barcode" };
  if (r.code && idx.byCode.has(r.code)) return { p: idx.byCode.get(r.code), by: "code" };
  return null;
}

/**
 * Merge rule (agreed Sept 2026, kept): Phenix owns price, sale price, stock, barcode, code, active.
 * The website owns names, descriptions, photos, category, emoji, tags (better written for customers).
 * Returns { next, changes[] } - never mutates the input product.
 */
export function mergeInto(p, r, opts = {}) {
  const next = { ...p, phenixId: r.phenixId };
  const changes = [];
  const set = (field, val) => {
    if (val === null || val === undefined) return;
    if (JSON.stringify(next[field]) !== JSON.stringify(val)) { changes.push({ field, from: next[field], to: val }); next[field] = val; }
  };
  const { price, oldPrice } = priceOf(r.def);
  if (price !== null && price > 0) { set("price", price); set("oldPrice", oldPrice); if (next.demoPrice) { next.demoPrice = false; changes.push({ field: "demoPrice", from: true, to: false }); } }
  if (r.stock !== null && opts.stock !== false) set("stock", Math.max(0, Math.floor(r.stock)));
  if (r.barcode) set("barcode", r.barcode);
  if (r.code) set("code", r.code);
  if (r.frozen) set("active", false);
  if (opts.names) { if (r.nameEn) set("name", { ...next.name, en: r.nameEn }); if (r.nameAr) set("name", { ...next.name, ar: r.nameAr }); }
  return { next, changes };
}

/** Warnings a human should look at before applying. */
export function warningsFor(p, r, changes) {
  const w = [];
  const pc = changes.find((c) => c.field === "price");
  if (!r.def) w.push("no units in Phenix");
  else if (r.def.sell === null || r.def.sell <= 0) w.push("Phenix price is 0 or empty (website price kept)");
  if (pc && !p.demoPrice && pc.from > 0 && Math.abs(pc.to - pc.from) / pc.from > 0.5) w.push(`price change > 50% (${pc.from} -> ${pc.to})`);
  if (r.stock === null) w.push("no stock field");
  if (r.frozen) w.push("frozen in Phenix -> hidden on website");
  return w;
}

/** Website product skeleton for a Phenix item that is not on the website yet (inactive until reviewed). */
export function newProduct(r, catId) {
  const { price, oldPrice } = priceOf(r.def);
  const en = r.nameEn || r.nameAr || r.code, ar = r.nameAr || r.nameEn || r.code;
  const slug = (en.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "item") + "-" + (r.code || r.phenixId);
  return {
    id: "px" + r.phenixId, slug, code: r.code, barcode: r.barcode, phenixId: r.phenixId,
    name: { en, ar }, desc: { en: "", ar: "" }, cat: catId || "uncategorised", brand: "",
    price: price ?? 0, oldPrice, stock: Math.max(0, Math.floor(r.stock ?? 0)), emoji: "🛒", color: "#eef0e8", image: "",
    popular: 0, sold: 0, age18: false, active: false, featured: false, tags: ["from-phenix", "needs-review"],
    createdAt: Date.now(), size: "", unit: { en: r.def?.name || "pcs", ar: r.def?.name || "حبة" }, uq: 1, variants: [],
  };
}

/** Full dry run. Returns everything the report needs; writes nothing. */
export function plan(catalog, phenixJson, { changesJson = null, classMap = {}, names = false, includeNew = false } = {}) {
  let raw = extractItems(phenixJson);
  const deletedIds = new Set();
  if (changesJson) { raw = raw.concat(extractItems(changesJson)); for (const d of extractDeleted(changesJson)) deletedIds.add(String(get(d, "Material_id", "id") ?? d)); }
  // last record per Material_id wins (changes come after the full list)
  const recs = [...new Map(raw.map(normalise).filter((r) => r.phenixId || r.code).map((r) => [r.phenixId || r.code, r])).values()];

  const idx = indexCatalog(catalog.products);
  const out = { updated: [], unchanged: [], added: [], deleted: [], unmatchedWeb: [], dupes: [], classes: {}, warnings: 0 };
  const touched = new Set();
  const nextById = new Map(catalog.products.map((p) => [p.id, p]));

  for (const r of recs) {
    const c = (out.classes[r.classId || "?"] ??= { count: 0, matched: 0, cats: {}, sample: [] });
    c.count++; if (c.sample.length < 3) c.sample.push(r.nameEn || r.nameAr);
    const m = matchProduct(r, idx);
    if (!m) {
      const prod = newProduct(r, classMap[r.classId]);
      out.added.push({ r, prod, warnings: priceOf(r.def).price ? [] : ["no price"] });
      if (includeNew) nextById.set(prod.id, prod);
      continue;
    }
    c.matched++; c.cats[m.p.cat] = (c.cats[m.p.cat] || 0) + 1;
    if (touched.has(m.p.id)) { out.dupes.push({ r, p: m.p }); continue; }
    touched.add(m.p.id);
    const base = nextById.get(m.p.id);
    const { next, changes } = mergeInto(base, r, { names });
    if (deletedIds.has(r.phenixId) && next.active !== false) { changes.push({ field: "active", from: next.active, to: false }); next.active = false; }
    const w = warningsFor(base, r, changes); out.warnings += w.length;
    nextById.set(next.id, next);
    (changes.length ? out.updated : out.unchanged).push({ r, p: base, next, by: m.by, changes, warnings: w });
  }
  for (const id of deletedIds) {
    const p = catalog.products.find((x) => x.phenixId === id);
    if (p && !touched.has(p.id)) { nextById.set(p.id, { ...p, active: false }); out.deleted.push(p); }
  }
  out.unmatchedWeb = catalog.products.filter((p) => !touched.has(p.id));
  out.total = recs.length;
  out.maxId = extractMaxId(changesJson) ?? extractMaxId(phenixJson);
  out.catalog = { ...catalog, products: [...nextById.values()] };
  return out;
}
