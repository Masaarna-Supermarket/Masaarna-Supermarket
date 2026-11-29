// Theme engine: turns Settings.theme into CSS variables + html data attributes (D-33).
import type { Bi, HomeBlock, Theme } from "./types";

export const DEFAULT_THEME: Theme = {
  preset: "masaarna", primary: "#5f7249", accent: "#c4461c", bg: "#f7f3ea",
  radius: 14, button: "pill", card: "shadow", header: "normal", headerScroll: "smart", glass: true, stickers: true, quickView: true, unitPrice: true,
  cols: { desktop: 5, tablet: 3, phone: 2 },
};

// Colour-scheme presets (seasonal / brand switches without a test site)
export const PRESETS: { id: string; name: Bi; primary: string; accent: string; bg: string }[] = [
  { id: "masaarna", name: { en: "Masaarna olive", ar: "زيتوني مسارنا" }, primary: "#5f7249", accent: "#c4461c", bg: "#f7f3ea" },
  { id: "fresh", name: { en: "Fresh green", ar: "أخضر طازج" }, primary: "#2f855a", accent: "#e8590c", bg: "#f3f8f2" },
  { id: "ocean", name: { en: "Ocean", ar: "أزرق البحر" }, primary: "#1f6f8b", accent: "#f08c00", bg: "#f2f7f9" },
  { id: "dates", name: { en: "Dates & coffee", ar: "تمر وقهوة" }, primary: "#7a4e2d", accent: "#c08a2b", bg: "#faf5ee" },
  { id: "ramadan", name: { en: "Ramadan night", ar: "ليالي رمضان" }, primary: "#2c3e73", accent: "#d4a017", bg: "#f5f4fa" },
  { id: "national", name: { en: "UAE National Day", ar: "اليوم الوطني" }, primary: "#00732f", accent: "#c8102e", bg: "#f7f7f5" },
  { id: "berry", name: { en: "Berry", ar: "توت" }, primary: "#8e2c5a", accent: "#e0782f", bg: "#fbf4f6" },
];

const mix = (c: string, pct: number, to: string) => `color-mix(in oklab, ${c} ${pct}%, ${to})`;

// 10 gradients built from theme colours (they follow the colour scheme) + ready-made ones, light to dark.
export function themeGradient(t: Theme, n: number): string {
  const P = t.primary, A = t.accent;
  const g = [
    `linear-gradient(120deg, ${P}, ${mix(P, 70, "black")})`,
    `linear-gradient(120deg, ${A}, ${mix(A, 70, "black")})`,
    `linear-gradient(135deg, ${P}, ${A})`,
    `linear-gradient(135deg, ${mix(P, 20, "white")}, ${mix(P, 45, "white")})`,
    `linear-gradient(135deg, ${mix(A, 18, "white")}, ${mix(A, 40, "white")})`,
    `radial-gradient(circle at 80% 20%, ${mix(A, 80, "white")}, ${P} 60%)`,
    `linear-gradient(160deg, ${mix(P, 55, "black")}, ${P} 55%, ${mix(P, 60, "white")})`,
    `linear-gradient(90deg, ${P}, ${mix(P, 50, A)})`,
    `radial-gradient(circle at 20% 80%, ${mix(P, 35, "white")}, ${mix(P, 85, "black")})`,
    `linear-gradient(120deg, ${t.bg}, ${mix(P, 25, "white")})`,
  ];
  return g[((n % g.length) + g.length) % g.length];
}
export const READY_GRADIENTS = [
  "linear-gradient(135deg,#fdfcfb,#e2d1c3)", "linear-gradient(135deg,#fff1eb,#ace0f9)", "linear-gradient(135deg,#fdfbfb,#ebedee)",
  "linear-gradient(135deg,#f6d365,#fda085)", "linear-gradient(135deg,#d4fc79,#96e6a1)", "linear-gradient(135deg,#84fab0,#8fd3f4)",
  "linear-gradient(135deg,#a1c4fd,#c2e9fb)", "linear-gradient(135deg,#fbc2eb,#a6c1ee)", "linear-gradient(135deg,#ffecd2,#fcb69f)",
  "linear-gradient(135deg,#43e97b,#38f9d7)", "linear-gradient(135deg,#fa709a,#fee140)", "linear-gradient(135deg,#f093fb,#f5576c)",
  "linear-gradient(135deg,#4facfe,#00f2fe)", "linear-gradient(135deg,#ff9a44,#fc6076)", "linear-gradient(135deg,#0ba360,#3cba92)",
  "linear-gradient(135deg,#c79081,#dfa579)", "linear-gradient(135deg,#667eea,#764ba2)", "linear-gradient(135deg,#e65c00,#f9d423)",
  "linear-gradient(135deg,#134e5e,#71b280)", "linear-gradient(135deg,#8e2de2,#4a00e0)", "linear-gradient(135deg,#3a1c71,#d76d77,#ffaf7b)",
  "linear-gradient(135deg,#1e3c72,#2a5298)", "linear-gradient(135deg,#232526,#414345)", "linear-gradient(135deg,#0f2027,#203a43,#2c5364)",
];
export const resolveGradient = (t: Theme, g: string | undefined, fallbackColor: string) =>
  !g ? `linear-gradient(120deg, ${fallbackColor}, color-mix(in srgb, ${fallbackColor} 70%, black))`
    : g.startsWith("theme:") ? themeGradient(t, Number(g.slice(6)) || 0) : g;

export const withTheme = (t?: Partial<Theme> | null): Theme => ({ ...DEFAULT_THEME, ...(t || {}), cols: { ...DEFAULT_THEME.cols, ...(t?.cols || {}) } });

export function themeCss(t: Theme): string {
  const v: string[] = [];
  if (t.primary.toLowerCase() !== DEFAULT_THEME.primary) {
    const P = t.primary;
    v.push(`--color-brand-500:${P}`, `--color-brand-50:${mix(P, 7, "white")}`, `--color-brand-100:${mix(P, 15, "white")}`, `--color-brand-200:${mix(P, 30, "white")}`,
      `--color-brand-300:${mix(P, 50, "white")}`, `--color-brand-400:${mix(P, 75, "white")}`, `--color-brand-600:${mix(P, 82, "black")}`,
      `--color-brand-700:${mix(P, 66, "black")}`, `--color-brand-800:${mix(P, 52, "black")}`, `--color-brand-900:${mix(P, 40, "black")}`);
  }
  if (t.accent.toLowerCase() !== DEFAULT_THEME.accent) v.push(`--color-accent:${t.accent}`, `--color-accent-600:${mix(t.accent, 85, "black")}`);
  if (t.bg.toLowerCase() !== DEFAULT_THEME.bg) v.push(`--color-cream:${t.bg}`, `--color-sand:${mix(t.bg, 90, "#7a6a4a")}`, `--color-line:${mix(t.bg, 85, "#7a6a4a")}`);
  const r = Math.max(0, Math.min(28, t.radius));
  v.push(`--radius-xl:${r}px`, `--radius-2xl:${r + 4}px`, `--radius-lg:${Math.max(0, r - 4)}px`, `--radius-md:${Math.max(0, r - 8)}px`,
    `--cols-d:${t.cols.desktop}`, `--cols-t:${t.cols.tablet}`, `--cols-p:${t.cols.phone}`);
  return `html:root{${v.join(";")}}`;
}
export function themeAttrs(t: Theme): Record<string, string> {
  return { "data-btn": t.button, "data-card": t.card, "data-header": t.header, "data-glass": t.glass ? "on" : "off",
    "data-stickers": t.stickers ? "on" : "off", "data-quick": t.quickView ? "on" : "off", "data-unit": t.unitPrice ? "on" : "off" };
}

// Home page blocks (Edit layout): order + hide, saved in Settings.homeLayout
export const HOME_BLOCKS: { id: string; name: Bi }[] = [
  { id: "hero", name: { en: "Banners & side cards", ar: "البنرات والبطاقات الجانبية" } },
  { id: "tiles", name: { en: "Category tiles", ar: "مربعات الأقسام" } },
  { id: "deals", name: { en: "Deals of the day", ar: "عروض اليوم" } },
  { id: "promos", name: { en: "Offer sections (Admin → Offers → Sections)", ar: "أقسام العروض (الإدارة ← العروض ← الأقسام)" } },
  { id: "tabs", name: { en: "Popular / Best / New tabs", ar: "تبويبات: الأكثر طلباً / مبيعاً / جديد" } },
  { id: "again", name: { en: "Buy again", ar: "اشترِ مرة أخرى" } },
  { id: "cats", name: { en: "Category product rows", ar: "صفوف منتجات الأقسام" } },
  { id: "recent", name: { en: "Recently viewed", ar: "شاهدتها مؤخراً" } },
];
export function resolveLayout(saved?: HomeBlock[] | null): HomeBlock[] {
  const ids = new Set(HOME_BLOCKS.map((b) => b.id));
  const out = (saved || []).filter((b) => ids.has(b.id));
  // a block added in a newer version goes right after the block before it in the default order (not at the very end)
  HOME_BLOCKS.forEach((b, i) => { if (out.find((x) => x.id === b.id)) return;
    const prev = i ? out.findIndex((x) => x.id === HOME_BLOCKS[i - 1].id) : -1; out.splice(prev + 1, 0, { id: b.id, hidden: false }); });
  return out;
}

// Inline boot script (runs before paint): re-applies the last saved theme from this browser to avoid a flash.
export const THEME_BOOT = `try{var b=JSON.parse(localStorage.getItem("ms_theme_boot")||"null");if(b){var s=document.createElement("style");s.id="theme-boot";s.textContent=b.css;document.head.appendChild(s);for(var k in b.attrs)document.documentElement.setAttribute(k,b.attrs[k]);}}catch(e){}`;
