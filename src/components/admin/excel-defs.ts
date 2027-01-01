// Column definitions for Excel template / export / upload, one per admin list (D-48).
import type { Banner, Batch, Category, Coupon, Order, Product, Zone } from "@/lib/types";
import { useShop } from "@/lib/store";
import { fmtSlot } from "./util";
import { xbool, xnum, type XCol, type XDef } from "./excel";
import { setPins } from "./collections";
import type { ListKey } from "@/lib/catalog-helpers";
import { SOLD_AS, UNIT_DEFS, dateOnly, endOffer, setOfferLimits, parseUntil, promosOf, salePct, startOffer, untilText, mainPrice, oldMainOf, setMainPrice, featIds, featuresOf, inputToNet, netToInput, soldAsOf, type SoldAs, type UnitId } from "@/lib/catalog-model";
import type { Feature } from "@/lib/types";
const listsOf = (id: string) => (["popular", "best", "new"] as const).filter((k) => (useShop.getState().settings.collections?.[k]?.pins || []).includes(id));

export const slugify = (s: string) => String(s).toLowerCase().replace(/[^a-z0-9؀-ۿ]+/g, "-").replace(/(^-|-$)/g, "") || "item";
const save = <K extends "products" | "categories" | "zones" | "coupons" | "banners">(k: K) => (x: Parameters<ReturnType<typeof useShop.getState>["saveItem"]>[1]) => useShop.getState().saveItem(k, x as never);
const num = (min = 0) => (v: string) => { const n = xnum(v); return Number.isFinite(n) && n >= min ? n : null; };
const bi = <T,>(key: string, en: string, ar: string, path: (x: T) => { en: string; ar: string }, req = false, ex?: [string, string]): XCol<T>[] => [
  { key: `${key}_en`, en: `${en} (English)`, ar: `${ar} (إنجليزي)`, get: (x) => path(x).en, set: (x, v) => { path(x).en = v; }, req, example: ex ? [ex[0], ""] : undefined, width: 30 },
  { key: `${key}_ar`, en: `${en} (Arabic)`, ar: `${ar} (عربي)`, get: (x) => path(x).ar, set: (x, v) => { path(x).ar = v; }, example: ex ? [ex[1], ""] : undefined, width: 30 },
];
const active = <T extends { active: boolean }>(): XCol<T> => ({ key: "active", en: "Shown / active: 1 = yes, 0 = no", ar: "ظاهر / مفعّل: 1 = نعم، 0 = لا", get: (x) => (x.active ? 1 : 0), set: (x, v) => { x.active = xbool(v); }, list: ["1", "0"], example: [1, 1], width: 9 });

export function productsDef(): XDef<Product> {
  const cats = useShop.getState().categories;
  return {
    name: "Products", file: "masaarna-products", keyOf: (p) => p.id,
    findKey: (r) => { const ps = useShop.getState().products; return (r.id && ps.find((p) => p.id === r.id)?.id) || (r.code && ps.find((p) => p.code === r.code)?.id) || (r.barcode && ps.find((p) => p.barcode === r.barcode)?.id) || ""; },
    blank: () => ({ id: "", slug: "", name: { en: "", ar: "" }, desc: { en: "", ar: "" }, cat: cats[0]?.id || "", brand: "", price: 0, oldPrice: null, stock: 0, size: "", unit: SOLD_AS.pack.unit, uq: 1, emoji: "🛒", color: "#efe7d8", image: "", tags: [], variants: [], active: true, featured: false, age18: false, popular: 50, sold: 0, createdAt: Date.now() }),
    validate: (p) => (!p.name.en && !p.name.ar ? "Name is required" : p.active && !(p.price > 0) ? "Price must be more than 0" : null), // hidden items may have no price yet
    save: async (p) => {
      if (!p.slug) p.slug = slugify(p.name.en || p.name.ar) + "-" + Math.random().toString(36).slice(2, 6); 
      if (p.net && !(p.net.qty > 0)) delete p.net;
      delete (p as Product & { _nq?: number })._nq; delete (p as Product & { _nu?: string })._nu; // helpers used while reading net_qty / net_unit
      const lists = (p as Product & { _lists?: string[] })._lists; delete (p as Product & { _lists?: string[] })._lists;
      await save("products")(p);
      if (lists) { const st = useShop.getState(); const id = p.id || st.products.find((x) => x.slug === p.slug)?.id; if (id) await st.saveSettings({ collections: setPins(st.settings, id, lists as ListKey[]) }); }
    },
    extraHelp: [["category: use the category id from the Categories export (e.g. fruits).", "القسم: استخدم رقم القسم من تصدير الأقسام (مثل fruits)."], ["price: AED, VAT included. Loose items (sold_as kg / L): price per kg / L.", "السعر بالدرهم شامل الضريبة."]],
    cols: [
      { key: "id", en: "Product id (leave empty for a new product)", ar: "رقم المنتج (اتركه فارغاً للمنتج الجديد)", get: (p) => p.id, example: ["", ""], width: 16 },
      { key: "code", en: "Phenix item code", ar: "كود الصنف في فينكس", get: (p) => p.code || "", set: (p, v) => { p.code = v; }, example: ["10025", ""] },
      { key: "barcode", en: "Barcode", ar: "الباركود", get: (p) => p.barcode || "", set: (p, v) => { p.barcode = v; }, example: ["6281007070775", ""], width: 16 },
      ...bi<Product>("name", "Name", "الاسم", (p) => p.name, true, ["Almarai Juice Mixed Fruit 1.4L", "عصير المراعي فواكه مشكلة 1.4 لتر"]),
      { key: "category", en: "Category id", ar: "رقم القسم", get: (p) => p.cat, set: (p, v) => { const c = cats.find((c) => c.id === v || [c.name.en, c.name.ar].some((n) => n.toLowerCase() === v.toLowerCase())); if (!c) return `unknown category "${v}"`; p.cat = c.id; }, list: cats.map((c) => c.id), req: true, example: [cats[0]?.id || "fruits", ""] },
      { key: "brand", en: "Brand", ar: "الماركة", get: (p) => p.brand, set: (p, v) => { p.brand = v; }, example: ["Almarai", ""] },
      { key: "price", en: "Price (AED). Loose items with weight options: price per kg / L", ar: "السعر (درهم). المنتجات بالوزن: السعر لكل كغ / لتر", get: (p) => mainPrice(p), req: true, example: [8.5, ""],
        set: (p, v) => { const n = num(0)(v); if (n === null) return "price must be a number (0 only for hidden items)";
          if (Math.abs(n - mainPrice(p)) < 0.005) return; setMainPrice(p, n); p.demoPrice = false; } },
      { key: "old_price", en: "Old price = shows as offer (optional). Loose items: per kg / L", ar: "السعر القديم = يظهر كعرض (اختياري). المنتجات بالوزن: لكل كغ / لتر", get: (p) => oldMainOf(p) ?? "", set: (p, v) => { const n = num(0)(v) || null; if (n === oldMainOf(p)) return; p.oldPrice = n; }, example: [10, ""] },
      { key: "stock", en: "Stock (units)", ar: "المخزون (وحدات)", get: (p) => p.stock, set: (p, v) => { const n = num(0)(v); if (n === null) return "stock must be 0 or more"; p.stock = Math.floor(n); }, example: [24, ""] },
      { key: "size", en: "Size text (e.g. 1.4 L)", ar: "الحجم (مثل 1.4 لتر)", get: (p) => p.size, set: (p, v) => { p.size = v; }, example: ["1.4 L", ""] },
      { key: "sold_as", en: "Sold as: pack, kg (loose by weight) or L (loose by volume)", ar: "يباع كـ: pack (عبوة) أو kg (بالوزن) أو L (بالحجم)", get: (p) => soldAsOf(p), aliases: ["unit"],
        set: (p, v) => { const k = ({ pc: "pack", g100: "kg" } as Record<string, string>)[v] || v; if (!(k in SOLD_AS)) return "sold_as must be pack, kg or L"; if (k === soldAsOf(p)) return; p.unit = SOLD_AS[k as SoldAs].unit; p.uq = 1; }, list: Object.keys(SOLD_AS), example: ["pack", ""] },
      { key: "image", en: "Photo link (https://…)", ar: "رابط الصورة", get: (p) => p.image, set: (p, v) => { if (!/^https?:\/\//.test(v)) return "photo must be a https:// link"; p.image = v; }, example: ["https://…/photo.webp", ""], width: 34 },
      ...bi<Product>("desc", "Description", "الوصف", (p) => p.desc),
      { key: "tags", en: "Tags, comma separated", ar: "وسوم مفصولة بفاصلة", get: (p) => (p.tags || []).join(", "), set: (p, v) => { p.tags = v.split(",").map((t) => t.trim()).filter(Boolean); }, example: ["juice, family", ""] },
      { key: "emoji", en: "Picture emoji (when no photo)", ar: "إيموجي الصورة (عند عدم وجود صورة)", get: (p) => p.emoji, set: (p, v) => { p.emoji = v.trim(); }, example: ["🧃", ""], width: 10 },
      { key: "net_qty", en: "Net content number (e.g. 1.4) — empty = read from name", ar: "صافي المحتوى رقم (مثل 1.4) — فارغ = يُقرأ من الاسم", get: (p) => netToInput(p.net).qty,
        set: (p, v) => { const n = xnum(v); if (!(n > 0)) return "number above 0"; (p as Product & { _nq?: number })._nq = n; const u = (p as Product & { _nu?: UnitId })._nu || netToInput(p.net).unit; p.net = inputToNet(n, u); }, example: [1.4, ""] },
      { key: "net_unit", en: "Net content unit: g, kg, ml, L or pc", ar: "وحدة المحتوى: g أو kg أو ml أو L أو pc", get: (p) => (p.net ? netToInput(p.net).unit : ""), list: UNIT_DEFS.map((u) => u.id),
        set: (p, v) => { const u = UNIT_DEFS.find((x) => x.id.toLowerCase() === v.toLowerCase())?.id; if (!u) return "g, kg, ml, L or pc"; (p as Product & { _nu?: UnitId })._nu = u; const q = (p as Product & { _nq?: number })._nq; if (q) p.net = inputToNet(q, u); }, example: ["L", ""] },
      { key: "lists", en: "Home collections: popular, best, new (comma separated)", ar: "مجموعات الرئيسية: popular و best و new (مفصولة بفاصلة)", get: (p) => listsOf(p.id).join(", "),
        set: (p, v) => { const ks = v.split(/[,،\s]+/).map((x) => x.trim().toLowerCase()).filter(Boolean); const bad = ks.find((x) => !["popular", "best", "new"].includes(x)); if (bad) return `unknown list "${bad}"`; (p as Product & { _lists?: string[] })._lists = ks; }, example: ["popular, new", ""] },
      { key: "featured", en: "Featured on home: 1/0", ar: "مميز في الرئيسية: 1/0", get: (p) => (p.featured ? 1 : 0), set: (p, v) => { p.featured = xbool(v); }, list: ["1", "0"], example: [0, ""] },
      { key: "age18", en: "18+ only: 1/0", ar: "+18 فقط: 1/0", get: (p) => (p.age18 ? 1 : 0), set: (p, v) => { p.age18 = xbool(v); }, list: ["1", "0"], example: [0, ""] },
      ...featureCols(),
      active<Product>(),
    ],
  };
}

/** one column per feature (D-54): values by their English or Arabic name, several separated by ";" */
function featureCols(): XCol<Product>[] {
  const feats = featuresOf(useShop.getState().features).filter((f) => f.active);
  const find = (f: Feature, t: string) => f.values.find((v) => [v.id, v.label.en, v.label.ar].some((x) => x.toLowerCase() === t.toLowerCase()));
  return feats.map((f) => ({
    key: "f_" + f.id, en: `${f.name.en}${f.values.length ? ` (${f.values.slice(0, 6).map((v) => v.label.en).join("; ")}${f.values.length > 6 ? "; …" : ""})` : ""}`, ar: f.name.ar, width: 22,
    list: f.kind === "select" || f.kind === "color" ? f.values.map((v) => v.label.en) : f.kind === "yesno" ? ["1", "0"] : undefined,
    get: (p) => (f.kind === "text" ? String(p.feat?.[f.id] || "") : f.kind === "yesno" ? (featIds(p, f).length ? 1 : 0) : featIds(p, f).map((i) => f.values.find((v) => v.id === i)?.label.en || i).join("; ")),
    set: (p, v) => {
      p.feat = { ...(p.feat || {}) };
      if (f.kind === "text") { p.feat[f.id] = v; return; }
      if (f.kind === "yesno") { p.feat[f.id] = xbool(v); return; }
      const parts = v.split(/[;؛]/).map((x) => x.trim()).filter(Boolean); const ids: string[] = [];
      for (const t of parts) { const m = find(f, t); if (!m) return `unknown ${f.name.en} "${t}" (add it on Features & filters first)`; ids.push(m.id); }
      p.feat[f.id] = f.kind === "select" ? ids[0] || "" : ids;
    },
  }));
}

export function categoriesDef(): XDef<Category> {
  const cats = useShop.getState().categories;
  return {
    name: "Categories", file: "masaarna-categories", keyOf: (c) => c.id, findKey: (r) => (r.id && cats.find((c) => c.id === r.id) ? r.id : ""),
    blank: () => ({ id: "", name: { en: "", ar: "" }, emoji: "🛒", color: "#efe7d8", parent: null, sort: 99 }),
    validate: (c) => (!c.name.en && !c.name.ar ? "Name is required" : null), save: (c) => save("categories")(c),
    cols: [
      { key: "id", en: "Category id: short English, no spaces (new: you choose it)", ar: "رقم القسم: إنجليزي قصير بدون مسافات", get: (c) => c.id, set: (c, v) => { if (!c.id) c.id = slugify(v); }, example: ["bakery", ""] },
      ...bi<Category>("name", "Name", "الاسم", (c) => c.name, true, ["Bakery", "المخبوزات"]),
      { key: "emoji", en: "Emoji", ar: "إيموجي", get: (c) => c.emoji, set: (c, v) => { c.emoji = v; }, example: ["🥐", ""] },
      { key: "color", en: "Tile colour (#hex)", ar: "لون المربع (#hex)", get: (c) => c.color, set: (c, v) => { if (!/^#[0-9a-f]{6}$/i.test(v)) return "colour like #efe7d8"; c.color = v; }, example: ["#f6e3c8", ""] },
      { key: "parent", en: "Parent category id (empty = top level)", ar: "القسم الرئيسي (فارغ = رئيسي)", get: (c) => c.parent || "", set: (c, v) => { if (!cats.some((x) => x.id === v)) return `unknown parent "${v}"`; c.parent = v; }, list: cats.filter((c) => !c.parent).map((c) => c.id), example: ["", ""] },
      { key: "sort", en: "Order (small first)", ar: "الترتيب (الأصغر أولاً)", get: (c) => c.sort, set: (c, v) => { c.sort = num(0)(v) ?? c.sort; }, example: [12, ""] },
    ],
  };
}

export function zonesDef(): XDef<Zone> {
  const zones = useShop.getState().zones;
  return {
    name: "Delivery zones", file: "masaarna-delivery-zones", keyOf: (z) => z.id, findKey: (r) => (r.id && zones.find((z) => z.id === r.id) ? r.id : ""),
    blank: () => ({ id: "", name: { en: "", ar: "" }, fee: 10, freeOver: 100, minOrder: 30, active: true }), validate: (z) => (!z.name.en && !z.name.ar ? "Name is required" : null), save: (z) => save("zones")(z),
    cols: [
      { key: "id", en: "Zone id (empty = new)", ar: "رقم المنطقة (فارغ = جديدة)", get: (z) => z.id, example: ["", ""] },
      ...bi<Zone>("name", "Area name", "اسم المنطقة", (z) => z.name, true, ["Tilal City", "مدينة تلال"]),
      { key: "fee", en: "Delivery fee (AED)", ar: "رسوم التوصيل (درهم)", get: (z) => z.fee, set: (z, v) => { const n = num(0)(v); if (n === null) return "number"; z.fee = n; }, example: [5, ""] },
      { key: "free_over", en: "Free delivery over (AED)", ar: "توصيل مجاني فوق (درهم)", get: (z) => z.freeOver, set: (z, v) => { const n = num(0)(v); if (n === null) return "number"; z.freeOver = n; }, example: [75, ""] },
      { key: "min_order", en: "Minimum order (AED)", ar: "الحد الأدنى للطلب (درهم)", get: (z) => z.minOrder, set: (z, v) => { const n = num(0)(v); if (n === null) return "number"; z.minOrder = n; }, example: [30, ""] },
      active<Zone>(),
    ],
  };
}

export function couponsDef(): XDef<Coupon> {
  const list = useShop.getState().coupons;
  return {
    name: "Coupons", file: "masaarna-coupons", keyOf: (c) => c.code, findKey: (r) => { const k = (r.code || "").toUpperCase().replace(/\s/g, ""); return list.some((c) => c.code === k) ? k : ""; },
    blank: () => ({ code: "", type: "percent", value: 10, minSubtotal: 0, active: true }),
    validate: (c) => (!c.code ? "Code required" : c.type === "percent" && (c.value <= 0 || c.value > 100) ? "Percent must be 1–100" : null), save: (c) => save("coupons")(c),
    cols: [
      { key: "code", en: "Coupon code (letters/numbers)", ar: "رمز الكوبون (حروف/أرقام)", get: (c) => c.code, set: (c, v) => { c.code = v.toUpperCase().replace(/\s/g, ""); }, req: true, example: ["RAMADAN10", ""] },
      { key: "type", en: "Type: percent, fixed or freeDelivery", ar: "النوع: percent (نسبة) أو fixed (مبلغ) أو freeDelivery (توصيل مجاني)", get: (c) => c.type, set: (c, v) => { if (!["percent", "fixed", "freeDelivery"].includes(v)) return "percent, fixed or freeDelivery"; c.type = v as Coupon["type"]; }, list: ["percent", "fixed", "freeDelivery"], example: ["percent", ""] },
      { key: "value", en: "Value (% or AED)", ar: "القيمة (٪ أو درهم)", get: (c) => c.value, set: (c, v) => { const n = num(0)(v); if (n === null) return "number"; c.value = n; }, example: [10, ""] },
      { key: "min_subtotal", en: "Minimum basket (AED)", ar: "أقل قيمة للسلة (درهم)", get: (c) => c.minSubtotal, set: (c, v) => { const n = num(0)(v); if (n === null) return "number"; c.minSubtotal = n; }, example: [50, ""] },
      active<Coupon>(),
    ],
  };
}

export function bannersDef(): XDef<Banner> {
  const list = useShop.getState().banners;
  const st = (b: Banner) => (b.style ||= { preset: "emoji" });
  return {
    name: "Home banners", file: "masaarna-banners", keyOf: (b) => b.id, findKey: (r) => (r.id && list.find((b) => b.id === r.id) ? r.id : ""),
    blank: () => ({ id: "", title: { en: "", ar: "" }, text: { en: "", ar: "" }, cta: { en: "Shop now", ar: "تسوّق الآن" }, link: "sale", color: "#5f7249", emoji: "🛒", active: true, sort: 9, style: { preset: "text", gradient: "theme:2" } }),
    validate: (b) => (!b.title.en && !b.title.ar ? "Title required" : null), save: (b) => save("banners")(b),
    cols: [
      { key: "id", en: "Banner id (empty = new)", ar: "رقم البنر (فارغ = جديد)", get: (b) => b.id, example: ["", ""] },
      ...bi<Banner>("title", "Title", "العنوان", (b) => b.title, true, ["Weekend offers", "عروض نهاية الأسبوع"]),
      ...bi<Banner>("text", "Text", "النص", (b) => b.text),
      ...bi<Banner>("button", "Button", "الزر", (b) => b.cta),
      { key: "link", en: "Link: sale, c/<category id> or item/?id=<product id>", ar: "الرابط: sale أو c/رقم القسم", get: (b) => b.link, set: (b, v) => { b.link = v.replace(/^#?\//, ""); }, example: ["sale", ""] },
      { key: "picture", en: "Background picture link (optional)", ar: "رابط صورة الخلفية (اختياري)", get: (b) => b.style?.image || "", set: (b, v) => { st(b).image = v; if (st(b).preset !== "video") st(b).preset = "image"; }, width: 34, example: ["", ""] },
      { key: "video", en: "Video link: YouTube, Vimeo or MP4 (optional)", ar: "رابط فيديو: يوتيوب أو فيميو أو MP4 (اختياري)", get: (b) => b.style?.video || "", set: (b, v) => { st(b).video = v; st(b).preset = "video"; }, width: 34, example: ["", ""] },
      { key: "picture_size", en: "contain = whole picture, cover = fill", ar: "contain = الصورة كاملة، cover = ملء", get: (b) => b.style?.fit || "contain", set: (b, v) => { if (!["contain", "cover"].includes(v)) return "contain or cover"; if (v === (b.style?.fit || "contain")) return; st(b).fit = v as "contain" | "cover"; }, list: ["contain", "cover"], example: ["contain", ""] },
      { key: "show_text", en: "Show title & buttons on picture: 1/0", ar: "إظهار العنوان والأزرار: 1/0", get: (b) => (b.style?.textOn === false ? 0 : 1), set: (b, v) => { if (xbool(v) === (b.style?.textOn !== false)) return; st(b).textOn = xbool(v); }, list: ["1", "0"], example: [1, ""] },
      { key: "sort", en: "Order (small first)", ar: "الترتيب", get: (b) => b.sort, set: (b, v) => { b.sort = num(0)(v) ?? b.sort; }, example: [1, ""] },
      active<Banner>(),
    ],
  };
}

/** date and time as the shop sees them (not UTC) */
const local = (t: number) => { const d = new Date(t), z = (n: number) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}`; };
const plain = <T,>(name: string, file: string, keyOf: (x: T) => string, cols: [string, (x: T) => unknown, number?][]): XDef<T> => ({ name, file, keyOf, findKey: () => "", blank: () => ({}) as T, cols: cols.map(([key, get, width]) => ({ key, en: key, ar: key, get, width: width || 14 })) });
/** Short product list to read, print or send: no technical columns. */
export function priceListDef(lang: "ar" | "en"): XDef<Product> {
  const cats = new Map(useShop.getState().categories.map((c) => [c.id, c.name[lang] || c.name.en]));
  return plain<Product>("Price list", "masaarna-price-list", (p) => p.id, [["barcode", (p) => p.barcode || p.code || "", 18], ["name_ar", (p) => p.name.ar, 36], ["name_en", (p) => p.name.en, 36], ["category", (p) => cats.get(p.cat) || p.cat, 22], ["brand", (p) => p.brand], ["size", (p) => (p.variants.length ? p.variants.map((v) => v.label[lang]).join(" / ") : p.size), 22],
    ["price", (p) => mainPrice(p), 10], ["price_before", (p) => oldMainOf(p) ?? "", 12], ["sold_by", (p) => (p.variants.length ? "kg" : "piece"), 10], ["stock", (p) => p.stock, 10], ["shown", (p) => (p.active ? "yes" : "no"), 10], ["photo", (p) => (/https?:/.test(p.image || "") ? "yes" : "no"), 10]]);
}
export type OrderItemRow = { o: Order; l: Order["lines"][number] };
/** One row per product of every order: for entering invoices in Phenix, or to see what was sold. */
export function orderItemsDef(lang: "ar" | "en"): XDef<OrderItemRow> {
  const by = new Map(useShop.getState().products.map((p) => [p.id, p]));
  return plain<OrderItemRow>("Order items", "masaarna-order-items", (r) => r.o.id + r.l.id, [["order", (r) => r.o.number], ["date", (r) => local(r.o.createdAt), 18], ["status", (r) => r.o.status], ["customer", (r) => r.o.customer.name, 24], ["mobile", (r) => r.o.customer.phone, 18], ["barcode", (r) => by.get(r.l.id)?.barcode || "", 18], ["code", (r) => by.get(r.l.id)?.code || ""],
    ["product", (r) => r.l.name[lang] || r.l.name.en, 38], ["size", (r) => r.l.vlabel?.[lang] || ""], ["qty", (r) => r.l.qty, 8], ["price", (r) => r.l.price, 10], ["total", (r) => Math.round(r.l.qty * r.l.price * 100) / 100, 10], ["phenix_invoice", (r) => r.o.phenixInvoice || "", 16]]);
}
export type LogRow = { at: number; who: string; action: string; detail: string };
export const logDef = () => plain<LogRow>("Activity log", "masaarna-activity-log", (l) => l.at + l.action, [["when", (l) => local(l.at), 18], ["who", (l) => l.who, 18], ["action", (l) => l.action, 22], ["detail", (l) => l.detail, 60]]);

/** Export only. */
export function ordersDef(lang: "ar" | "en"): XDef<Order> {
  return {
    name: "Orders", file: "masaarna-orders", keyOf: (o) => o.id, findKey: () => "", blank: () => ({}) as Order,
    cols: ([
      ["number", (o) => o.number], ["date", (o) => local(o.createdAt)], ["customer", (o) => o.customer.name], ["mobile", (o) => o.customer.phone],
      ["method", (o) => o.method], ["area", (o) => o.address?.zoneName.en || ""], ["building", (o) => o.address?.building || ""], ["street", (o) => o.address?.street || ""], ["villa", (o) => o.address?.house || ""], ["building_name", (o) => o.address?.bldg || ""], ["floor", (o) => o.address?.floor || ""], ["flat", (o) => o.address?.flat || ""], ["near", (o) => o.address?.landmark || ""], ["phone2", (o) => o.customer.phone2 || ""], ["km", (o) => o.address?.km ?? ""],
      ["map", (o) => (o.address?.lat != null ? `https://www.google.com/maps?q=${o.address.lat},${o.address.lng}` : "")], ["slot", (o) => fmtSlot(o.slot, lang)], ["payment", (o) => o.payment],
      ["items", (o) => o.lines.map((l) => `${l.qty}× ${l.name.en}`).join("; ")], ["subtotal", (o) => o.subtotal], ["discount", (o) => o.discount], ["delivery", (o) => o.delivery], ["vat", (o) => o.vat], ["total", (o) => o.total], ["status", (o) => o.status], ["phenix_invoice", (o) => o.phenixInvoice || ""], ["paid", (o) => (o.paid ? "yes" : "")], ["staff_note", (o) => o.staffNote || ""],
    ] as [string, (o: Order) => unknown][]).map(([key, get]) => ({ key, en: key, ar: key, get, width: key === "items" ? 50 : 14 })),
  };
}
export type CustomerRow = { name: string; phone: string; orders: number; spent: number; last: number };
export function customersDef(): XDef<CustomerRow> {
  return {
    name: "Customers", file: "masaarna-customers", keyOf: (c) => c.phone, findKey: () => "", blank: () => ({ name: "", phone: "", orders: 0, spent: 0, last: 0 }),
    cols: ([["name", (c) => c.name], ["mobile", (c) => c.phone], ["orders", (c) => c.orders], ["spent", (c) => Math.round(c.spent * 100) / 100], ["last_order", (c) => local(c.last).slice(0, 10)]] as [string, (c: CustomerRow) => unknown][])
      .map(([key, get]) => ({ key, en: key, ar: key, get, width: 18 })),
  };
}

/** Talabat (Delivery Hero Q-Commerce) assortment file: sku, barcode, active, price, quantity (D-45, D-48).
 *  One CSV per branch, UTF-8, only existing Talabat items are updated, max every 30 minutes (Delivery Hero SFTP docs). */
export function talabatDef(vendorCode = "1118657"): XDef<Product> {
  const s = useShop.getState().settings, buffer = s.stockBuffer ?? 1;
  const avail = (p: Product) => Math.max(0, p.stock - buffer);
  return {
    name: "Talabat assortment", file: `talabat-${vendorCode}`, keyOf: (p) => p.id, findKey: () => "", blank: () => ({}) as Product,
    csv: { file: `${vendorCode}.csv` },
    cols: [
      { key: "sku", en: "SKU (Phenix item code)", ar: "SKU (كود فينكس)", get: (p) => p.code || p.id },
      { key: "barcode", en: "Barcode", ar: "الباركود", get: (p) => p.barcode || "" },
      { key: "active", en: "1 = on sale, 0 = off (off when stock ≤ safety buffer)", ar: "1 = متاح، 0 = غير متاح", get: (p) => (p.active && avail(p) > 0 ? 1 : 0) },
      { key: "price", en: "Price AED", ar: "السعر", get: (p) => Math.round(p.price * 1000) / 1000 },
      { key: "quantity", en: "Available quantity (stock − buffer)", ar: "الكمية المتاحة", get: (p) => avail(p) },
    ],
  };
}

/** Phenix item list (Excel export from Phenix, or API field names). Phenix is the master: updates price/stock/names by code or barcode;
 *  unknown items are added HIDDEN with tag "from-phenix" so staff add a category + photo first (D-42). */
export function phenixDef(): XDef<Product> {
  const base = productsDef();
  const pick = (k: string) => base.cols.find((c) => c.key === k)!;
  return {
    ...base, name: "Phenix items", file: "phenix-items",
    blank: () => ({ ...base.blank(), active: false, tags: ["from-phenix"] }),
    validate: (p) => (!p.name.en && !p.name.ar ? "Name is required" : null),
    extraHelp: [["Use the item list exported from Phenix (Stores menu → items → Excel). Arabic or Phenix column names are recognised.", "استخدم قائمة الأصناف المصدّرة من فينكس (قائمة المخازن ← الأصناف ← إكسل). يتم التعرف على أسماء الأعمدة العربية أو أسماء فينكس."],
      ["New Phenix items are added hidden (tag from-phenix): give them a category and photo, then show them.", "الأصناف الجديدة تضاف مخفية (وسم from-phenix): أضف القسم والصورة ثم أظهرها."]],
    cols: [
      { ...pick("code"), aliases: ["Material_code", "item code", "كود الصنف", "الكود", "رقم الصنف"] },
      { ...pick("barcode"), aliases: ["Material_BarCode", "ut_barcode", "الباركود", "باركود"] },
      { ...pick("name_ar"), aliases: ["Material_aname", "اسم الصنف", "الاسم العربي", "اسم الصنف عربي"] },
      { ...pick("name_en"), req: false, aliases: ["Material_ename", "English name", "الاسم الانجليزي", "اسم الصنف انجليزي"] },
      { ...pick("price"), req: false, aliases: ["Ut_Sell_Price", "sell price", "sale price", "سعر البيع", "السعر"] },
      { ...pick("stock"), aliases: ["Material_Resturant_RemainAmount", "quantity", "qty", "balance", "الكمية", "الرصيد", "الكمية المتاحة"] },
    ],
  };
}

/** Offers (D-56): one row per product on offer. Match by id, Phenix code or barcode (never creates products).
 *  Fill offer_price OR pct_off; ends = date (and time); qty = units at this price; sections = section ids; end = 1 stops the offer. */
type OfferRow = Product & { _op?: number; _pct?: number; _until?: number | null; _qty?: number | null; _end?: boolean };
export function offersDef(): XDef<Product> {
  const ps = () => useShop.getState().products;
  const promos = promosOf(useShop.getState().settings);
  return {
    name: "Offers", file: "masaarna-offers", keyOf: (p) => p.id,
    findKey: (r) => (r.id && ps().find((p) => p.id === r.id)?.id) || (r.code && ps().find((p) => p.code === r.code)?.id) || (r.barcode && ps().find((p) => p.barcode === r.barcode)?.id) || "",
    blank: () => ({ id: "" }) as Product,
    extraHelp: [
      ["Each row = one product. Find it by id, Phenix code or barcode (products are never created here).", "كل صف = منتج واحد. يُعرف بالرقم أو كود فينكس أو الباركود (لا تُنشأ منتجات هنا)."],
      ["Fill offer_price OR pct_off. Loose items: prices per kg / L.", "املأ offer_price أو pct_off. المنتجات بالوزن: الأسعار لكل كغ / لتر."],
      ["ends: 2026-12-05 or 2026-12-05 18:00 (UAE time). Empty = no end. qty: how many units at the offer price.", "ends: 2026-12-05 أو 2026-12-05 18:00 (بتوقيت الإمارات). فارغ = بلا نهاية. qty: عدد الوحدات بسعر العرض."],
      [`sections (separate with ;): ${promos.map((x) => x.id).join(", ")}. end = 1 → stop the offer, price goes back.`, `sections (افصل بـ ;): ${promos.map((x) => x.id).join("، ")}. end = 1 → إيقاف العرض ورجوع السعر.`],
    ],
    cols: [
      { key: "id", en: "Product id", ar: "رقم المنتج", get: (p) => p.id, width: 14 },
      { key: "code", en: "Phenix item code", ar: "كود فينكس", get: (p) => p.code || "" },
      { key: "barcode", en: "Barcode", ar: "الباركود", get: (p) => p.barcode || "", width: 16 },
      { key: "name", en: "Name (for reading only)", ar: "الاسم (للقراءة فقط)", get: (p) => p.name.ar || p.name.en, width: 30 },
      { key: "regular_price", en: "Regular price (for reading only)", ar: "السعر العادي (للقراءة فقط)", get: (p) => oldMainOf(p) ?? mainPrice(p) },
      { key: "offer_price", en: "Offer price (AED)", ar: "سعر العرض (درهم)", get: (p) => (salePct(p) ? mainPrice(p) : ""), example: [7.5, ""],
        set: (p, v) => { const n = num(0.01)(v); if (n === null) return "a price above 0"; (p as OfferRow)._op = n; } },
      { key: "pct_off", en: "% off (instead of offer price)", ar: "% خصم (بدل سعر العرض)", get: (p) => salePct(p) || "", example: ["", 20],
        set: (p, v) => { const n = num(1)(v); if (n === null || n >= 100) return "1 to 99"; (p as OfferRow)._pct = n; } },
      { key: "ends", en: "Ends (date, optional time)", ar: "ينتهي (تاريخ، ووقت اختياري)", get: (p) => untilText(p.offer?.until), example: ["2026-12-05", ""], width: 18,
        set: (p, v) => { const n = parseUntil(v); if (!Number.isFinite(n)) return "date like 2026-12-05"; (p as OfferRow)._until = n; } },
      { key: "qty", en: "Units at offer price (optional)", ar: "عدد الوحدات بسعر العرض (اختياري)", get: (p) => (p.offer?.floor !== undefined ? Math.max(0, (p.stock || 0) - p.offer.floor) : ""),
        set: (p, v) => { const n = num(1)(v); if (n === null) return "1 or more"; (p as OfferRow)._qty = Math.round(n); } },
      { key: "sections", en: "Sections (ids, separated by ;)", ar: "الأقسام (أرقام مفصولة بـ ;)", get: (p) => (p.promos || []).join("; "), width: 18,
        set: (p, v) => { const ids = v.split(/[;؛,]/).map((x) => x.trim()).filter(Boolean); const bad = ids.find((i) => !promos.some((x) => x.id === i));
          if (bad) return `unknown section "${bad}"`; p.promos = ids; } },
      { key: "end", en: "End offer (1 = yes)", ar: "إنهاء العرض (1 = نعم)", get: () => "", set: (p, v) => { (p as OfferRow)._end = xbool(v); } },
    ],
    prepare: (x) => {
      const p = x as OfferRow; const { _op, _pct, _until, _qty, _end } = p; delete p._op; delete p._pct; delete p._until; delete p._qty; delete p._end;
      if (!p.id) return "unknown product: add it in Products first";
      if (_end) { endOffer(p); return; }
      const base = oldMainOf(p) ?? mainPrice(p);
      const target = _op ?? (_pct ? Math.round(base * (1 - _pct / 100) * 100) / 100 : undefined);
      if (target === undefined) { if (_until !== undefined || _qty !== undefined) { if (!salePct(p)) return "give offer_price or pct_off";
        if ((_until !== undefined && _until !== p.offer?.until) || (_qty && (p.stock || 0) - _qty !== p.offer?.floor)) setOfferLimits(p, _until, _qty); } return; }
      if (!(target < base)) return "offer price must be lower than the regular price";
      if (Math.abs(target - mainPrice(p)) < 0.005 && salePct(p)) { // same offer price: only the end time / quantity may change
        if ((_until !== undefined && _until !== p.offer?.until) || (_qty && (p.stock || 0) - _qty !== p.offer?.floor)) setOfferLimits(p, _until, _qty);
        return; }
      startOffer(p, target, { ...(_until !== undefined ? { until: _until } : {}), ...(_qty !== undefined ? { qty: _qty } : {}) });
    },
    save: (p) => useShop.getState().saveItem("products", p),
  };
}

/** ADMIN ONLY — batches with production / expiry dates (D-56). Never shown in the shop. */
export function batchesDef(): XDef<Batch> {
  const st = () => useShop.getState();
  const prodOf = (r: Record<string, string>) => st().products.find((p) => (r.code && p.code === r.code) || (r.barcode && p.barcode === r.barcode) || (r.product_id && p.id === r.product_id));
  return {
    name: "Batches (admin only)", file: "masaarna-batches-admin", keyOf: (b) => b.id,
    findKey: (r) => (r.id && st().batches.find((b) => b.id === r.id)?.id) || "",
    blank: () => ({ id: "", product: "", qty: 0, expires: "" }),
    extraHelp: [["Admin only: customers never see batches or dates.", "للإدارة فقط: الزبائن لا يرون الدفعات أو التواريخ أبداً."], ["Dates: 2026-12-05 (or a date cell).", "التواريخ: 2026-12-05 (أو خلية تاريخ)."]],
    cols: [
      { key: "id", en: "Batch id (empty = new)", ar: "رقم الدفعة (فارغ = جديدة)", get: (b) => b.id, width: 14 },
      { key: "code", en: "Phenix item code", ar: "كود فينكس", get: (b) => st().products.find((p) => p.id === b.product)?.code || "",
        set: (b, v) => { const p = prodOf({ code: v }); if (!p) return `no product with code ${v}`; b.product = p.id; } },
      { key: "barcode", en: "Barcode", ar: "الباركود", get: (b) => st().products.find((p) => p.id === b.product)?.barcode || "", width: 16,
        set: (b, v) => { if (b.product) return; const p = prodOf({ barcode: v }); if (!p) return `no product with barcode ${v}`; b.product = p.id; } },
      { key: "name", en: "Name (for reading only)", ar: "الاسم (للقراءة فقط)", get: (b) => { const p = st().products.find((x) => x.id === b.product); return p ? p.name.ar || p.name.en : ""; }, width: 30 },
      { key: "batch", en: "Batch / lot no.", ar: "رقم الدفعة / اللوط", get: (b) => b.batch || "", set: (b, v) => { b.batch = v; } },
      { key: "qty", en: "Quantity", ar: "الكمية", get: (b) => b.qty, req: true, set: (b, v) => { const n = num(0)(v); if (n === null) return "0 or more"; b.qty = Math.round(n); }, example: [24, ""] },
      { key: "made", en: "Production date", ar: "تاريخ الإنتاج", get: (b) => b.made || "", set: (b, v) => { const d = dateOnly(v); if (!d) return "date like 2026-11-20"; b.made = d; } },
      { key: "expires", en: "Expiry date", ar: "تاريخ الانتهاء", get: (b) => b.expires, req: true, example: ["2026-12-05", ""], set: (b, v) => { const d = dateOnly(v); if (!d) return "date like 2026-12-05"; b.expires = d; } },
      { key: "done", en: "Finished / removed (1 = yes)", ar: "انتهت / أُزيلت (1 = نعم)", get: (b) => (b.done ? 1 : 0), set: (b, v) => { const d = xbool(v); if (d !== !!b.done) b.done = d; } },
      { key: "note", en: "Note", ar: "ملاحظة", get: (b) => b.note || "", set: (b, v) => { b.note = v; } },
    ],
    validate: (b) => (!b.product ? "give the Phenix code or barcode" : !b.expires ? "expiry date is required" : null),
    save: (b) => st().saveItem("batches", b.id ? b : { ...b, at: Date.now() }),
  };
}
