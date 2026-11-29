// One place for everything that describes products (D-54): features + their values (with colour codes),
// brands, units, weight choices, price-per rule, pictures without photo and which shop filters show.
// The product form, the shop filters, the product page and Excel all read from here.
import type { Bi, Feature, FeatureValue, Product, Promo, Settings, StaffConfig, CatalogRules } from "./types";

// ---------- units (single source) ----------
export type UnitId = "g" | "kg" | "ml" | "L" | "pc";
export const UNIT_DEFS: { id: UnitId; label: Bi; base: "g" | "ml" | "pc"; f: number }[] = [
  { id: "g", label: { en: "g", ar: "غ" }, base: "g", f: 1 }, { id: "kg", label: { en: "kg", ar: "كغ" }, base: "g", f: 1000 },
  { id: "ml", label: { en: "ml", ar: "مل" }, base: "ml", f: 1 }, { id: "L", label: { en: "L", ar: "لتر" }, base: "ml", f: 1000 },
  { id: "pc", label: { en: "pieces", ar: "حبات" }, base: "pc", f: 1 },
];
/** stored net (g / ml / pc) → what to show in the form (kg / L when it divides nicely) */
export function netToInput(n?: { qty: number; unit: "g" | "ml" | "pc" } | null): { qty: string; unit: UnitId } {
  if (!n?.qty) return { qty: "", unit: "g" };
  if (n.unit !== "pc" && n.qty >= 1000 && n.qty % 100 === 0) return { qty: String(n.qty / 1000), unit: n.unit === "g" ? "kg" : "L" };
  return { qty: String(n.qty), unit: n.unit };
}
export function inputToNet(qty: string | number, unit: UnitId): { qty: number; unit: "g" | "ml" | "pc" } | undefined {
  const q = Number(qty); const d = UNIT_DEFS.find((u) => u.id === unit); if (!(q > 0) || !d) return undefined;
  return { qty: Math.round(q * d.f * 1000) / 1000, unit: d.base };
}
export const netLabel = (n: { qty: number; unit: "g" | "ml" | "pc" }, lang: "en" | "ar") => { const i = netToInput(n); const u = UNIT_DEFS.find((x) => x.id === i.unit)!; return `${i.qty} ${u.label[lang]}`; };

/** the pack size text customers see: typed text, else the net content */
export const sizeText = (p: Pick<Product, "size" | "net" | "unit">, lang: "en" | "ar"): string => {
  const sold = soldAsOf(p); if (sold !== "pack") return lang === "ar" ? `لكل ${SOLD_AS[sold].unit.ar}` : `per ${SOLD_AS[sold].unit.en}`; // loose items: never "Per KG" in English on the Arabic shop
  return p.size?.trim() || (p.net?.qty ? netLabel(p.net, lang) : "");
};

// ---------- selling ("sold as") ----------
export const SOLD_AS = {
  pack: { en: "Pack / piece (fixed price)", ar: "عبوة / حبة (سعر ثابت)", unit: { en: "pc", ar: "حبة" } },
  kg: { en: "Loose by weight (price per kg)", ar: "بالوزن (السعر لكل كغ)", unit: { en: "kg", ar: "كغ" } },
  L: { en: "Loose by volume (price per L)", ar: "بالحجم (السعر لكل لتر)", unit: { en: "L", ar: "لتر" } },
} as const;
export type SoldAs = keyof typeof SOLD_AS;
// 33 items came from Talabat as "pc" with the size text "Per KG": they are loose items (D-54 recheck)
const PER_KG_TEXT = /^\s*(per|\/)\s*(kg|kilo)\s*$|^\s*لكل\s*(كغ|كيلو)\s*$/i, PER_L_TEXT = /^\s*(per|\/)\s*(l|litre|liter)\s*$/i;
export const soldAsOf = (p: Pick<Product, "unit"> & { size?: string }): SoldAs =>
  p.unit?.en === "kg" || p.unit?.en === "100 g" || PER_KG_TEXT.test(p.size || "") ? "kg" : p.unit?.en === "L" || PER_L_TEXT.test(p.size || "") ? "L" : "pack";

// ---------- rules (settings.catalog) ----------
export const DEFAULT_RULES: Required<CatalogRules> = {
  perRule: "auto", weights: [250, 500, 1000],
  filters: ["sub", "brand", "price", "size", "stock", "sale", "new"], filtersOff: [],
  noPhoto: { color: "#efe7d8", emojis: "" }, brands: [],
};
export const rulesOf = (s: Settings): Required<CatalogRules> => ({ ...DEFAULT_RULES, ...(s.catalog || {}), noPhoto: { ...DEFAULT_RULES.noPhoto, ...(s.catalog?.noPhoto || {}) } });
export const BUILTIN_FILTERS: Record<string, Bi> = {
  sub: { en: "Sub-categories", ar: "الأقسام الفرعية" }, brand: { en: "Brand", ar: "الماركة" }, price: { en: "Price", ar: "السعر" },
  size: { en: "Sold by (weight / volume / pieces)", ar: "يباع حسب (وزن / حجم / حبات)" }, stock: { en: "In stock", ar: "متوفر" }, sale: { en: "On sale", ar: "عروض" }, new: { en: "New arrivals", ar: "وصل حديثاً" },
};
/** filters in the admin's order: built-ins + features marked "use as filter" (key "f:<id>") */
export function filterOrder(s: Settings, feats: Feature[]): string[] {
  const r = rulesOf(s); const fk = feats.filter((f) => f.active && f.filter && f.kind !== "text").map((f) => "f:" + f.id);
  const all = [...Object.keys(BUILTIN_FILTERS), ...fk];
  const ord = r.filters.filter((k) => all.includes(k)); for (const k of all) if (!ord.includes(k)) ord.push(k);
  return ord.filter((k) => !r.filtersOff.includes(k));
}

// ---------- features ----------
export const FEATURE_KINDS: Record<Feature["kind"], Bi> = {
  select: { en: "Dropdown (one choice)", ar: "قائمة (اختيار واحد)" }, multi: { en: "Several choices", ar: "عدة اختيارات" },
  color: { en: "Colour (with colour code)", ar: "لون (مع رمز اللون)" }, yesno: { en: "Yes / No", ar: "نعم / لا" }, text: { en: "Free text", ar: "نص حر" },
};
export const DEFAULT_FEATURES: Feature[] = [
  { id: "origin", name: { en: "Country of origin", ar: "بلد المنشأ" }, kind: "select", filter: true, onPage: true, cats: [], sort: 1, active: true, values: [
    ["ae", "UAE", "الإمارات"], ["sy", "Syria", "سوريا"], ["lb", "Lebanon", "لبنان"], ["ps", "Palestine", "فلسطين"], ["jo", "Jordan", "الأردن"], ["sa", "Saudi Arabia", "السعودية"],
    ["eg", "Egypt", "مصر"], ["tr", "Turkey", "تركيا"], ["in", "India", "الهند"], ["other", "Other", "أخرى"]].map(([id, en, ar]) => ({ id, label: { en, ar } })) },
  { id: "diet", name: { en: "Dietary", ar: "غذائي" }, kind: "multi", filter: true, onPage: true, cats: [], sort: 2, active: true, values: [
    ["organic", "Organic", "عضوي"], ["sugarfree", "Sugar free", "بدون سكر"], ["glutenfree", "Gluten free", "خالٍ من الغلوتين"], ["vegan", "Vegan", "نباتي"], ["lowfat", "Low fat", "قليل الدسم"]].map(([id, en, ar]) => ({ id, label: { en, ar } })) },
  { id: "storage", name: { en: "Storage", ar: "التخزين" }, kind: "select", filter: false, onPage: true, cats: [], sort: 3, active: true, values: [
    ["ambient", "Room temperature", "حرارة الغرفة"], ["chilled", "Chilled", "مبرد"], ["frozen", "Frozen", "مجمد"]].map(([id, en, ar]) => ({ id, label: { en, ar } })) },
  { id: "color", name: { en: "Colour", ar: "اللون" }, kind: "color", filter: true, onPage: true, cats: [], sort: 4, active: false, values: [
    ["white", "White", "أبيض", "#ffffff"], ["black", "Black", "أسود", "#1d1d1b"], ["red", "Red", "أحمر", "#d62828"], ["green", "Green", "أخضر", "#2b8a3e"], ["blue", "Blue", "أزرق", "#1c6dd0"],
    ["yellow", "Yellow", "أصفر", "#f4c430"], ["pink", "Pink", "وردي", "#f06595"], ["multi", "Multi-colour", "متعدد الألوان", "linear-gradient(135deg,#d62828,#f4c430,#2b8a3e,#1c6dd0)"]].map(([id, en, ar, color]) => ({ id, label: { en, ar }, color })) },
];
/** features from the database; the defaults until the shop saves its own list */
export const featuresOf = (rows: Feature[] | undefined) => (rows && rows.length ? rows : DEFAULT_FEATURES).slice().sort((a, b) => a.sort - b.sort);
/** active features that apply to a category (empty cats = all; a parent category covers its sub-categories) */
export function featuresFor(feats: Feature[], cat: string, cats: { id: string; parent: string | null }[]) {
  const parent = cats.find((c) => c.id === cat)?.parent;
  return feats.filter((f) => f.active && (!f.cats.length || f.cats.includes(cat) || (!!parent && f.cats.includes(parent))));
}
export const valueOf = (f: Feature, id: string): FeatureValue | undefined => f.values.find((v) => v.id === id);
/** value ids the product has for a feature (always a list) */
export function featIds(p: Product, f: Feature): string[] {
  const v = p.feat?.[f.id]; if (v === undefined || v === null || v === "") return [];
  if (f.kind === "yesno") return v === true || v === "yes" ? ["yes"] : [];
  return Array.isArray(v) ? v.map(String) : [String(v)];
}
/** rows for the product page "Details" table */
export function detailRows(p: Product, feats: Feature[], lang: "en" | "ar"): { name: string; text: string; colors?: string[] }[] {
  const out: { name: string; text: string; colors?: string[] }[] = [];
  for (const f of feats) {
    if (!f.active || !f.onPage) continue;
    if (f.kind === "text") { const t = String(p.feat?.[f.id] || "").trim(); if (t) out.push({ name: f.name[lang], text: t }); continue; }
    const ids = featIds(p, f); if (!ids.length) continue;
    if (f.kind === "yesno") { out.push({ name: f.name[lang], text: lang === "ar" ? "نعم" : "Yes" }); continue; }
    const vals = ids.map((i) => valueOf(f, i)).filter(Boolean) as FeatureValue[]; if (!vals.length) continue;
    out.push({ name: f.name[lang], text: vals.map((v) => v.label[lang]).join(lang === "ar" ? "، " : ", "), colors: f.kind === "color" ? vals.map((v) => v.color || "#ccc") : undefined });
  }
  return out;
}

// ---------- brands ----------
/** brand list: the saved list + any brand still used by a product, A→Z */
export function brandList(s: Settings, products: Pick<Product, "brand">[]) {
  const set = new Set<string>((s.catalog?.brands || []).filter(Boolean));
  for (const p of products) if (p.brand?.trim()) set.add(p.brand.trim());
  return [...set].sort((a, b) => a.localeCompare(b));
}

// ---------- loose items: weight choices → options ----------
export const weightLabel = (g: number): Bi => (g >= 1000 ? { en: `${g / 1000} kg`, ar: `${g / 1000} كغ` } : { en: `${g} g`, ar: `${g} غ` });
export function weightVariants(perKg: number, grams: number[]) {
  return [...new Set(grams)].filter((g) => g > 0).sort((a, b) => a - b).map((g) => ({ id: "w" + g, label: weightLabel(g), price: Math.round(perKg * (g / 1000) * 100) / 100, uq: g / 1000 }));
}
/** weights on offer for a loose item, read back from its options (empty = custom options) */
export function weightsOf(p: Pick<Product, "variants" | "price">): number[] | null {
  if (!p.variants?.length) return [];
  const per = p.variants.find((v) => v.uq === 1)?.price ?? (p.variants[0].uq ? p.variants[0].price / p.variants[0].uq : 0);
  const ok = p.variants.every((v) => v.id === "w" + Math.round((v.uq || 0) * 1000) && Math.abs(v.price - per * (v.uq || 0)) < 0.02);
  return ok ? p.variants.map((v) => Math.round((v.uq || 0) * 1000)) : null;
}
export const perKgOf = (p: Pick<Product, "variants" | "price">) => { const v = p.variants?.find((x) => x.uq === 1) || p.variants?.[0]; return v ? Math.round((v.price / (v.uq || 1)) * 100) / 100 : p.price; };

/** the one "price" number for a product: pack price, or price per kg / L for loose items with weight options */
export const mainPrice = (p: Pick<Product, "variants" | "price">) => (p.variants?.length ? perKgOf(p) : p.price);
/** set that number: loose items keep their weight options and all their prices move together (D-54 recheck) */
export function setMainPrice<P extends Pick<Product, "variants" | "price">>(p: P, n: number): P {
  if (p.variants?.length) { const f = perKgOf(p) > 0 ? n / perKgOf(p) : 0;
    p.variants = p.variants.map((x) => ({ ...x, price: Math.round((x.uq ? n * x.uq : x.price * f) * 100) / 100 })); p.price = p.variants[0].price; }
  else p.price = n;
  return p;
}

// ---------- offers / old price (D-55) ----------
const r2 = (n: number) => Math.round(n * 100) / 100;
/** old price in the same unit as mainPrice (per kg / L for loose items). Older data kept it per first option (250 g): converted here. */
export function oldMainOf(p: Pick<Product, "variants" | "price" | "oldPrice">): number | null {
  if (!p.oldPrice) return null;
  if (p.variants?.length) { const m = mainPrice(p), u = p.variants[0].uq || 1; return p.oldPrice < m && u !== 1 ? r2(p.oldPrice / u) : p.oldPrice; }
  return p.oldPrice;
}
/** old price to show next to a price (the chosen option, or the first one on cards) */
export function oldFor(p: Pick<Product, "variants" | "price" | "oldPrice">, v?: { uq?: number } | null): number | null {
  const o = oldMainOf(p); if (!o) return null; if (!p.variants?.length) return o;
  return r2(o * ((v || p.variants[0]).uq || 1));
}
export const salePct = (p: Pick<Product, "variants" | "price" | "oldPrice">) => { const o = oldMainOf(p), m = mainPrice(p); return o && o > m ? Math.round((1 - m / o) * 100) : 0; };
/** put on offer at a new price. The prices before the offer are kept in offer.restore so the offer can end by itself (D-56).
 *  opts.until = end time (ms), opts.qty = how many units at this price (the offer stops when they are sold). */
export function startOffer<P extends Pick<Product, "variants" | "price" | "oldPrice" | "offer" | "stock">>(p: P, newMain: number, opts: { until?: number | null; qty?: number | null } = {}): P {
  const restore = restoreOf(p);
  const was = oldMainOf(p) && oldMainOf(p)! > newMain ? oldMainOf(p)! : mainPrice(p);
  setMainPrice(p, r2(newMain)); p.oldPrice = was > newMain ? was : null;
  const offer: NonNullable<Product["offer"]> = { ...(p.offer || {}) };
  if (restore) offer.restore = restore;
  if (opts.until !== undefined) { if (opts.until) offer.until = opts.until; else delete offer.until; }
  if (opts.qty !== undefined) { if (opts.qty && opts.qty > 0) offer.floor = Math.max(0, (p.stock || 0) - opts.qty); else delete offer.floor; }
  p.offer = p.oldPrice ? offer : undefined; if (!p.offer) delete p.offer;
  return p;
}
/** prices to go back to when the offer ends (the saved ones, or worked out from the old price for offers made before D-56) */
export function restoreOf(p: Pick<Product, "variants" | "price" | "oldPrice" | "offer">): NonNullable<NonNullable<Product["offer"]>["restore"]> {
  if (p.offer?.restore) return p.offer.restore;
  const c = structuredClone({ variants: p.variants || [], price: p.price, oldPrice: p.oldPrice ?? null });
  if (salePct(p)) { const o = oldMainOf(p)!; setMainPrice(c, o); c.oldPrice = null; }
  return { price: c.price, oldPrice: c.oldPrice ?? null, variants: c.variants };
}
/** set the end time / discounted quantity of a running offer */
export function setOfferLimits<P extends Pick<Product, "variants" | "price" | "oldPrice" | "offer" | "stock">>(p: P, until?: number | null, qty?: number | null): P {
  if (!salePct(p)) return p; const o: NonNullable<Product["offer"]> = { ...(p.offer || {}), restore: restoreOf(p) };
  if (until !== undefined) { if (until) o.until = until; else delete o.until; }
  if (qty !== undefined) { if (qty && qty > 0) o.floor = Math.max(0, (p.stock || 0) - qty); else delete o.floor; }
  p.offer = o; return p;
}
/** end the offer: back to the saved prices (or the old price) */
export function endOffer<P extends Pick<Product, "variants" | "price" | "oldPrice" | "offer">>(p: P): P {
  const r = p.offer?.restore;
  if (r) { p.price = r.price; p.oldPrice = r.oldPrice; p.variants = structuredClone(r.variants || []); }
  else { const o = oldMainOf(p); if (o) setMainPrice(p, o); p.oldPrice = null; }
  delete p.offer; return p;
}
/** offer end time as "YYYY-MM-DDTHH:mm" for date inputs and Excel (UAE time) */
export const untilText = (ms?: number) => (ms ? new Date(ms + 4 * 3600e3).toISOString().slice(0, 16).replace("T", " ") : "");
/** "2026-12-02", "2026-12-02 18:30" or an Excel date cell ("2026-12-02T00:00:00.000Z") → ms. A date without a time (or 00:00) = end of that day, UAE time. */
export const parseUntil = (v: string) => { const m = v.trim().match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?Z?)?)?$/); if (!m) return NaN;
  const end = !m[4] || (+m[4] === 0 && +m[5] === 0); return Date.UTC(+m[1], +m[2] - 1, +m[3], end ? 23 : +m[4], end ? 59 : +m[5]) - 4 * 3600e3; };
/** a date cell or text → "YYYY-MM-DD" (or "" when it is not a date) */
export const dateOnly = (v: string) => { const m = v.trim().match(/^(\d{4})-(\d{2})-(\d{2})/) || v.trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (!m) return ""; return m[1].length === 4 ? `${m[1]}-${m[2]}-${m[3]}` : `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`; };

// ---------- promotion sections (D-56): like "1 AED deals" ----------
export const DEFAULT_PROMOS: Promo[] = [
  { id: "deals", name: { en: "Today's deals", ar: "عروض اليوم" }, emoji: "🔥", color: "#e8590c", kind: "manual", active: true, home: true, sort: 1 },
  { id: "aed1", name: { en: "1 AED deals", ar: "عروض بدرهم" }, emoji: "🪙", color: "#f08c00", kind: "price", value: 1, active: true, home: true, sort: 2 },
  { id: "under5", name: { en: "Under 5 AED", ar: "أقل من 5 دراهم" }, emoji: "💸", color: "#2b8a3e", kind: "price", value: 5, active: true, home: false, sort: 3 },
  { id: "big", name: { en: "Big discounts", ar: "خصومات كبيرة" }, emoji: "🎯", color: "#c2255c", kind: "pct", value: 30, active: true, home: false, sort: 4 },
];
export const promosOf = (s: Settings): Promo[] => (s.offers?.promos?.length ? s.offers.promos : DEFAULT_PROMOS).slice().sort((a, b) => a.sort - b.sort);
export const PROMO_KINDS: Record<Promo["kind"], Bi> = {
  manual: { en: "Products I choose", ar: "منتجات أختارها" }, price: { en: "Offers at or under a price (AED)", ar: "عروض بسعر أو أقل (درهم)" }, pct: { en: "Offers with at least % off", ar: "عروض بخصم لا يقل عن %" },
};
/** products in a section (only active products on offer; manual sections keep the order they were added) */
export function promoItems(pr: Promo, products: Product[]): Product[] {
  const on = products.filter((p) => p.active && salePct(p) > 0);
  if (pr.kind === "manual") return on.filter((p) => p.promos?.includes(pr.id));
  if (pr.kind === "price") return on.filter((p) => mainPrice(p) <= (pr.value ?? 0) + 1e-9).sort((a, b) => mainPrice(a) - mainPrice(b));
  return on.filter((p) => salePct(p) >= (pr.value ?? 0)).sort((a, b) => salePct(b) - salePct(a));
}

// ---------- ADMIN ONLY: batches + expiry (D-56). Nothing here is ever shown in the shop. ----------
export const EXPIRY_DEFAULT = { warnDays: 5, steps: [{ days: 5, pct: 20 }, { days: 3, pct: 35 }, { days: 1, pct: 50 }], section: "deals" };
export const expiryRules = (cfg: StaffConfig[]) => { const c = cfg.find((x) => x.id === "expiry"); return { ...EXPIRY_DEFAULT, ...(c || {}), steps: (c?.steps?.length ? c.steps : EXPIRY_DEFAULT.steps).slice().sort((a, b) => b.days - a.days) }; };
/** whole days from today (UAE) to the expiry date; 0 = expires today, negative = expired */
export function daysLeft(expires: string, now = Date.now()) {
  const [a, b, c] = new Date(now + 4 * 3600e3).toISOString().slice(0, 10).split("-").map(Number); const today = Date.UTC(a, b - 1, c);
  const [y, m, d] = expires.split("-").map(Number); return Math.round((Date.UTC(y, m - 1, d) - today) / 864e5);
}
/** suggested % off for days left (the step with the fewest days that still covers it) */
export function suggestPct(days: number, steps: { days: number; pct: number }[]) {
  const hit = steps.slice().sort((a, b) => a.days - b.days).find((s) => days <= s.days); return hit?.pct ?? 0;
}
/** end of the day before expiry, UAE time: the offer never runs on the expiry day */
export const offerEndFor = (expires: string) => { const [y, m, d] = expires.split("-").map(Number); return Date.UTC(y, m - 1, d) - 4 * 3600e3 - 1; };

/** how the "On sale" page looks (Admin → Offers) */
export const OFFERS_DEFAULT = { title: { en: "Offers", ar: "العروض" }, text: { en: "Today's best prices at Masaarna", ar: "أفضل أسعار اليوم في مسارنا" }, emoji: "🏷️", color: "#c0392b", image: "" };
export const offersOf = (s: Settings) => ({ ...OFFERS_DEFAULT, ...(s.offers || {}), title: { ...OFFERS_DEFAULT.title, ...(s.offers?.title || {}) }, text: { ...OFFERS_DEFAULT.text, ...(s.offers?.text || {}) } });
