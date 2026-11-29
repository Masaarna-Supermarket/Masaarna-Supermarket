// Product helpers (D-52): net quantity → price per base unit, emoji suggestion, collections.
import type { Product, Settings } from "./types";

export type NetUnit = "g" | "ml" | "pc";
export type Net = { qty: number; unit: NetUnit; auto: boolean };

const UNIT_RX: [RegExp, NetUnit, number][] = [
  [/(kg|kgs|kilo|كغ|كجم|كيلو)/i, "g", 1000], [/(g|gm|gr|grams?|غ|غم|غرام|جم|جرام)/i, "g", 1],
  [/(l|ltr|liter|litre|لتر|ل)/i, "ml", 1000], [/(ml|مل|ملي)/i, "ml", 1], [/(cl)/i, "ml", 10],
];
const num = (s: string) => parseFloat(s.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(",", "."));

/** Reads "1.4L", "400 g", "6 x 200 ml", "12 pcs", "٥٠٠ غ" from the size text or the name. Manual product.net wins. */
export function netOf(p: Pick<Product, "size" | "name"> & { net?: { qty: number; unit: NetUnit } }): Net | null {
  if (p.net?.qty && p.net.qty > 0) return { ...p.net, auto: false };
  for (const text of [p.size || "", p.name?.en || "", p.name?.ar || ""]) {
    const t = ` ${text} `.replace(/×/g, "x").replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/٫/g, ".");
    const multi = t.match(/(\d+)\s*[x*]\s*(\d+(?:[.,]\d+)?)\s*([a-zA-Z؀-ۿ]+)/);
    const single = t.match(/(\d+(?:[.,]\d+)?)\s*([a-zA-Z؀-ۿ]+)/g);
    const conv = (n: number, u: string): Net | null => { for (const [rx, unit, f] of UNIT_RX) if (new RegExp(`^${rx.source}$`, "i").test(u)) return { qty: n * f, unit, auto: true }; return null; };
    if (multi) { const r = conv(num(multi[2]), multi[3]); if (r) return { ...r, qty: r.qty * +multi[1] }; }
    for (const m of single || []) { const mm = m.match(/(\d+(?:[.,]\d+)?)\s*(.+)/)!; const r = conv(num(mm[1]), mm[2]); if (r && r.qty > 0) return r; }
    const pcs = t.match(/(\d+)\s*(pcs|pieces|pc|حبة|حبات|قطع|قطعة)(?![a-z])/i); if (pcs && +pcs[1] > 1) return { qty: +pcs[1], unit: "pc", auto: true };
  }
  return null;
}

// shop-wide rule from Features & filters → Units & prices (D-54); set once when settings load
let PER_RULE: "auto" | "big" | "small" = "auto";
export const setPriceRule = (r?: "auto" | "big" | "small") => { PER_RULE = r || "auto"; };
/** Price per base unit: per kg / L for ≥ 500 g/ml, per 100 g / 100 ml for smaller packs, per piece for multipacks. */
export function basePrice(p: Product, price = p.price): { value: number; per: "kg" | "L" | "100g" | "100ml" | "pc" } | null {
  const n = netOf(p); if (!n || !(price > 0)) return null;
  if (n.unit === "pc") return n.qty > 1 ? { value: price / n.qty, per: "pc" } : null;
  const big = PER_RULE === "big" ? true : PER_RULE === "small" ? false : n.qty >= 500, base = big ? 1000 : 100;
  if (n.qty === 1000 && p.unit?.en !== "pc") return null; // sold per kg / L already: the price is the unit price
  return { value: (price / n.qty) * base, per: n.unit === "g" ? (big ? "kg" : "100g") : big ? "L" : "100ml" };
}
export const PER_LABEL: Record<string, { en: string; ar: string }> = { kg: { en: "kg", ar: "كغ" }, L: { en: "L", ar: "لتر" }, "100g": { en: "100 g", ar: "100 غ" }, "100ml": { en: "100 ml", ar: "100 مل" }, pc: { en: "piece", ar: "حبة" } };
/** comparable number for "best value" sorting (per kg / per L / per piece) */
export function valueKey(p: Product) { const b = basePrice(p); if (!b) return Infinity; return b.per === "100g" || b.per === "100ml" ? b.value * 10 : b.value; }
export const sizeKind = (p: Product): "weight" | "volume" | "pieces" | "other" => { const n = netOf(p); return !n ? (p.unit?.en === "kg" || p.unit?.en === "100 g" ? "weight" : p.unit?.en === "L" ? "volume" : "other") : n.unit === "g" ? "weight" : n.unit === "ml" ? "volume" : "pieces"; };

// ---------- emoji suggestion (used when there is no photo) ----------
const EMOJI: [RegExp, string][] = [
  [/apple|تفاح/i, "🍎"], [/banana|موز/i, "🍌"], [/orange|برتقال|يوسفي|mandarin/i, "🍊"], [/lemon|ليمون/i, "🍋"], [/grape|عنب/i, "🍇"], [/strawberr|فراولة/i, "🍓"],
  [/water ?melon|بطيخ/i, "🍉"], [/mango|مانجو/i, "🥭"], [/pineapple|أناناس|اناناس/i, "🍍"], [/peach|خوخ|nectarine/i, "🍑"], [/pear|إجاص|كمثرى/i, "🍐"], [/kiwi|كيوي/i, "🥝"],
  [/coconut|جوز الهند/i, "🥥"], [/avocado|أفوكادو/i, "🥑"], [/tomato|طماطم|بندورة/i, "🍅"], [/potato|بطاطا|بطاطس/i, "🥔"], [/carrot|جزر/i, "🥕"], [/cucumber|خيار/i, "🥒"],
  [/onion|بصل/i, "🧅"], [/garlic|ثوم/i, "🧄"], [/pepper|فلفل|chili|شطة/i, "🌶️"], [/corn|ذرة/i, "🌽"], [/mushroom|فطر|مشروم/i, "🍄"], [/broccoli|بروكلي/i, "🥦"],
  [/lettuce|خس|parsley|بقدونس|mint|نعناع|spinach|سبانخ|herb|أعشاب|ملوخية|molokhia|purslane|بقلة/i, "🥬"], [/eggplant|باذنجان|makdous|مكدوس/i, "🍆"],
  [/hummus|حمص بطحينة|mutabal|متبل|baba/i, "🫘"], [/olive|زيتون/i, "🫒"], [/pickle|مخلل/i, "🥒"], [/date|تمر|تمور/i, "🌴"], [/nut|almond|لوز|cashew|كاجو|pistach|فستق|walnut|جوز|peanut|فول سوداني|seed|بزر|بذور/i, "🥜"],
  [/cheese|جبن|جبنة|halloumi|حلوم|feta|فيتا|كشكوان|kashkaval|nabulsi|نابلسي/i, "🧀"], [/labneh|لبنة|yogh?urt|زبادي|laban|لبن|ayran|عيران/i, "🥛"], [/milk|حليب/i, "🥛"],
  [/butter|زبدة|ghee|سمن/i, "🧈"], [/egg|بيض/i, "🥚"], [/bread|خبز|pita|كعك|toast|صمون|bakery|مخبوز/i, "🍞"], [/croissant|كرواسون/i, "🥐"],
  [/chicken|دجاج/i, "🍗"], [/beef|veal|عجل|lamb|غنم|mutton|meat|لحم|kofta|كفتة|kebbeh|كبة|sausage|نقانق|مفروم/i, "🥩"], [/fish|سمك|tuna|تونة|sardine|سردين/i, "🐟"], [/shrimp|روبيان|جمبري/i, "🦐"],
  [/rice|أرز|ارز/i, "🍚"], [/pasta|معكرونة|spaghetti|سباغيتي|noodle|نودلز|شعيرية/i, "🍝"], [/flour|طحين|دقيق|bulgur|برغل|freekeh|فريكة|lentil|عدس|bean|فول|chickpea|حمص|maftoul|مفتول/i, "🌾"],
  [/oil|زيت/i, "🫗"], [/sugar|سكر/i, "🍬"], [/salt|ملح/i, "🧂"], [/honey|عسل/i, "🍯"], [/jam|مربى/i, "🍓"], [/tahin|طحينة|halawa|حلاوة/i, "🫙"],
  [/spice|بهار|zaatar|زعتر|cumin|كمون|turmeric|كركم|paprika|بابريكا|cinnamon|قرفة|sumac|سماق|ginger|زنجبيل/i, "🧂"],
  [/chocolate|شوكولا|cocoa|كاكاو|wafer|ويفر/i, "🍫"], [/biscuit|بسكويت|cookie|كوكيز|cake|كيك/i, "🍪"], [/candy|حلوى|سكاكر|gum|علكة|lollipop/i, "🍬"],
  [/chips|شيبس|crisps|popcorn|فشار|snack|سناك/i, "🍿"], [/ice ?cream|آيس|بوظة/i, "🍦"],
  [/juice|عصير/i, "🧃"], [/water|مياه|ماء/i, "💧"], [/cola|pepsi|بيبسي|soda|غازي|7up|sprite|سبرايت|mirinda|ميرندا|fanta|فانتا|mountain dew/i, "🥤"],
  [/coffee|قهوة|nescafe|نسكافيه/i, "☕"], [/tea|شاي|mate|متة/i, "🍵"], [/energy|طاقة/i, "⚡"],
  [/shampoo|شامبو|soap|صابون|tooth|أسنان|tissue|مناديل|detergent|منظف|cleaner|clean/i, "🧴"], [/diaper|حفاض|baby|أطفال/i, "🍼"], [/incense|بخور|مبخرة|oud|عود/i, "🪔"], [/gift|هدية|هدايا/i, "🎁"],
];
export function suggestEmoji(p: { name: { en: string; ar: string }; cat?: string }, catEmoji?: string) {
  const text = `${p.name.en} ${p.name.ar}`;
  for (const [rx, e] of EMOJI) if (rx.test(text)) return e;
  return catEmoji || "🛒";
}
export const EMOJI_CHOICES = [...new Set(EMOJI.map(([, e]) => e))];

// ---------- collections: Most popular / Bestsellers / New arrivals (D-52) ----------
export type ListKey = "popular" | "best" | "new";
export const LIST_KEYS: ListKey[] = ["popular", "best", "new"];
export type ListMode = "mix" | "manual" | "auto";
export const listMode = (s: Settings, k: ListKey): ListMode => s.collections?.[k]?.mode || "mix";
const autoSort: Record<ListKey, (a: Product, b: Product) => number> = {
  popular: (a, b) => b.popular - a.popular, best: (a, b) => b.sold - a.sold, new: (a, b) => b.createdAt - a.createdAt,
};
/** pinned items first (in pin order), then automatic fill (unless "manual"). In-stock first inside the automatic part. */
export function collection(products: Product[], s: Settings, k: ListKey, limit = Infinity) {
  const act = products.filter((p) => p.active);
  const pins = (s.collections?.[k]?.pins || []).map((id) => act.find((p) => p.id === id)).filter(Boolean) as Product[];
  const pinned = new Set(pins.map((p) => p.id));
  const mode = listMode(s, k);
  const autos = mode === "manual" ? [] : act.filter((p) => !pinned.has(p.id)).sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0) || autoSort[k](a, b));
  return (mode === "auto" ? autos.concat([]) : pins.concat(autos)).slice(0, limit);
}
export const NEW_DAYS = 30;
export const isNew = (p: Product, now = Date.now()) => now - p.createdAt < NEW_DAYS * 864e5;
