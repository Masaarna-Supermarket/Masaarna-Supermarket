import { salePct } from "./catalog-model";
import { basePrice, PER_LABEL } from "./catalog-helpers";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { Lang, Product, Variant, Settings, Slot, Category, OrderAddress } from "./types";
import { pick, translate } from "./i18n";

export const cn = (...c: ClassValue[]) => twMerge(clsx(c));
export const round2 = (n: number) => Math.round(n * 100) / 100;

export const money = (v: number, lang: Lang) => {
  const n = Number(v || 0).toFixed(2);
  return lang === "ar" ? `${n} د.إ` : `AED ${n}`;
};
export const discountPct = (p: Product) => salePct(p); // per kg for loose items (D-55)
export function unitPrice(p: Product, v: Variant | null, lang: Lang) {
  const price = v ? v.price : p.price, uq = v ? v.uq || p.uq : p.uq;
  if (p.unit && uq && !(uq === 1 && !v)) return translate(lang, "perUnit", { p: money(price / uq, lang), u: pick(lang, p.unit) });
  const b = v ? null : basePrice(p, price); // D-52: read from size / name ("1.4 L", "400 g", "6 x 330 ml")
  return b ? translate(lang, "perUnit", { p: money(b.value, lang), u: pick(lang, PER_LABEL[b.per]) }) : "";
}

// Base path (GitHub Pages sub-folder) for plain <img>/<a> URLs that Next doesn't rewrite.
export const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";
export const asset = (p: string) => `${BASE}/${p.replace(/^\//, "")}`;

// ---------- phone numbers ----------
export const COUNTRIES: [string, string, string, string][] = [
  ["+971", "🇦🇪", "UAE", "الإمارات"], ["+966", "🇸🇦", "Saudi Arabia", "السعودية"], ["+968", "🇴🇲", "Oman", "عُمان"], ["+974", "🇶🇦", "Qatar", "قطر"],
  ["+973", "🇧🇭", "Bahrain", "البحرين"], ["+965", "🇰🇼", "Kuwait", "الكويت"], ["+962", "🇯🇴", "Jordan", "الأردن"], ["+961", "🇱🇧", "Lebanon", "لبنان"],
  ["+963", "🇸🇾", "Syria", "سوريا"], ["+970", "🇵🇸", "Palestine", "فلسطين"], ["+20", "🇪🇬", "Egypt", "مصر"], ["+964", "🇮🇶", "Iraq", "العراق"],
  ["+212", "🇲🇦", "Morocco", "المغرب"], ["+216", "🇹🇳", "Tunisia", "تونس"], ["+90", "🇹🇷", "Türkiye", "تركيا"], ["+91", "🇮🇳", "India", "الهند"],
  ["+92", "🇵🇰", "Pakistan", "باكستان"], ["+63", "🇵🇭", "Philippines", "الفلبين"], ["+880", "🇧🇩", "Bangladesh", "بنغلاديش"], ["+249", "🇸🇩", "Sudan", "السودان"], ["+49", "🇩🇪", "Germany", "ألمانيا"], ["+33", "🇫🇷", "France", "فرنسا"], ["+7", "🇷🇺", "Russia", "روسيا"], ["+44", "🇬🇧", "UK", "بريطانيا"], ["+1", "🇺🇸", "USA / Canada", "أمريكا / كندا"],
];
export function normPhone(cc: string, num: string) {
  let d = String(num || "").replace(/\D/g, "");
  const c = cc.replace("+", "");
  if (d.startsWith("00" + c)) d = d.slice(2 + c.length);
  else if (d.startsWith(c) && d.length > 9) d = d.slice(c.length);
  d = d.replace(/^0+/, "");
  return "+" + c + d;
}
export function validPhone(cc: string, num: string) {
  const local = normPhone(cc, num).slice(cc.length);
  return cc === "+971" ? /^5[0-9]{8}$/.test(local) : /^[0-9]{6,12}$/.test(local);
}
/** the address in parts, in the order a driver needs them. Older orders have only one line. */
export function addressRows(a: OrderAddress): { ar: string; en: string; v: string }[] {
  const p: [string, string, string | undefined][] = [["الشارع", "Street", a.street], ["الفيلا", "Villa / house", a.house], ["البناية", "Building", a.bldg], ["الطابق", "Floor", a.floor], ["الشقة", "Flat", a.flat], ["علامة قريبة", "Near", a.landmark]];
  const r = p.filter((x) => x[2]?.trim()).map(([ar, en, v]) => ({ ar, en, v: v!.trim() })); return r.length ? r : a.building ? [{ ar: "العنوان", en: "Address", v: a.building }] : [];
}
export const addressLine = (a: OrderAddress, lang: Lang) => { const r = addressRows(a); return r.length === 1 && r[0].en === "Address" ? r[0].v : r.map((x) => `${lang === "ar" ? x.ar : x.en.split(" /")[0]} ${x.v}`).join(lang === "ar" ? "، " : ", "); };
export const waLink = (num: string, text = "") => {
  let d = String(num || "").replace(/\D/g, "");
  if (d.startsWith("0")) d = "971" + d.slice(1);
  return `https://wa.me/${d}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
};

// ---------- delivery slots ----------
// VAT only once the store has a TRN (UAE: unregistered businesses may not charge VAT or issue tax invoices, D-36)
export const vatOf = (s: { vatRate: number; trn?: string }) => (s.trn && s.trn.trim() ? s.vatRate : 0);

export function makeSlots(s: Settings, now = new Date()): Slot[] {
  const out: Slot[] = [];
  for (let d = 0; d < 2; d++) {
    const day = new Date(now); day.setDate(now.getDate() + d);
    const ymd = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
    for (let h = s.slotStart; h + s.slotHours <= s.slotEnd + 0.01; h += s.slotHours) {
      const start = new Date(day); start.setHours(h, 0, 0, 0);
      if (start.getTime() - now.getTime() < (s.sameDayCutoffMins || 0) * 60000) continue;
      const f = (x: number) => `${String(x % 24).padStart(2, "0")}:00`;
      out.push({ key: `${ymd}_${h}`, label: `${f(h)}–${f(h + s.slotHours)}`, start: start.getTime(), end: start.getTime() + s.slotHours * 3600e3 });
    }
  }
  return out;
}
export const dayLabel = (ms: number, lang: Lang, now = new Date()) => {
  const d = new Date(ms), t0 = new Date(now); t0.setHours(0, 0, 0, 0);
  const diff = Math.round((new Date(d).setHours(0, 0, 0, 0) - t0.getTime()) / 864e5);
  if (diff === 0) return translate(lang, "today");
  if (diff === 1) return translate(lang, "tomorrow");
  return d.toLocaleDateString(lang === "ar" ? "ar-AE" : "en-AE", { weekday: "short", day: "numeric", month: "short" });
};
// \u2066…\u2069 keeps "09:00–11:00" left-to-right inside Arabic text.
export const fmtSlot = (s: Slot, lang: Lang) =>
  `${new Date(s.start).toLocaleDateString(lang === "ar" ? "ar-AE" : "en-AE", { weekday: "short", day: "numeric", month: "short" })} · \u2066${s.label}\u2069`;
export const fmtDate = (ms: number, lang: Lang) =>
  new Date(ms).toLocaleString(lang === "ar" ? "ar-AE" : "en-AE", { dateStyle: "medium", timeStyle: "short" });
export const fmtTime = (ms: number, lang: Lang) => new Date(ms).toLocaleTimeString(lang === "ar" ? "ar-AE" : "en-AE", { hour: "2-digit", minute: "2-digit" });

// ---------- search (Arabic-aware, typo tolerant) ----------
const norm = (s: string) => String(s || "").toLowerCase().replace(/[ً-ْـ]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").trim();
function osa(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return 2;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}
const near = (h: string, w: string) => [...new Set([h, h.slice(0, w.length), h.slice(0, w.length + 1)])].some((a) => osa(a, w) <= 1);
export function searchProducts(q: string, products: Product[], cats: Category[]): Product[] {
  const nq = norm(q); if (!nq) return [];
  const words = nq.split(/\s+/), scored: [number, Product][] = [];
  for (const p of products) {
    if (!p.active) continue;
    const c = cats.find((x) => x.id === p.cat);
    const hay = norm([p.name.en, p.name.ar, p.brand, p.barcode, p.code, c?.name.en, c?.name.ar, ...(p.tags || [])].join(" "));
    let score = 0;
    for (const w of words) {
      if (hay.includes(w)) score += 3;
      else if (w.length > 3 && hay.split(/\s+/).some((h) => near(h, w))) score += 1;
      else { score = 0; break; }
    }
    if (score) scored.push([score + p.popular / 1000, p]);
  }
  return scored.sort((a, b) => b[0] - a[0]).map((x) => x[1]);
}

/** Shop location (Masaarna Supermarket, Tilal City) and delivery circle (D-47). */
export const SHOP_POS = { lat: 25.2619552, lng: 55.5870278 };
export const shopPos = (s: { shopLat?: number; shopLng?: number }) => ({ lat: s.shopLat || SHOP_POS.lat, lng: s.shopLng || SHOP_POS.lng });
export const radiusKm = (s: { deliveryRadiusKm?: number }) => (s.deliveryRadiusKm ?? 2.5);
/** Straight-line distance in km (haversine). */
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const r = (d: number) => (d * Math.PI) / 180, dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}
export const mapsLink = (lat: number, lng: number) => `https://www.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}`;
