"use client";
// Storefront design studio (UniTheme2-style "all design right on the storefront", rebuilt natively, D-33).
// Visible only to a signed-in admin with the right ability. Changes are a draft (only this admin sees them) until Save.
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Brush, Check, ChevronDown, Columns3, LayoutPanelTop, Monitor, Moon, PanelLeft, Palette, Plus, RotateCcw, Search, Settings2, Smartphone, Sun, Tablet, Trash2, X, Images, ExternalLink } from "lucide-react";
import { useShop } from "@/lib/store";
import { initPrefs, inFrame, readAdminSession, useStudio, type StudioSession, type Tool } from "@/lib/studio";
import { DEFAULT_THEME, PRESETS, READY_GRADIENTS, resolveGradient, themeGradient, withTheme } from "@/lib/theme";
import type { Banner, BannerCta, BannerStyle, Bi, Theme } from "@/lib/types";
import { asset, cn } from "@/lib/util";
import { useLang } from "../Providers";
import { MediaInput } from "../media/MediaLibrary";

// ---- labels (Arabic + English) ----
const W = {
  studio: ["Design studio", "استوديو التصميم"], theme: ["Theme", "المظهر"], layout: ["Edit layout", "ترتيب الصفحة"], banners: ["Banners", "البنرات"],
  devices: ["Phone & tablet", "الجوال والتابلت"], admin: ["Admin", "لوحة التحكم"], save: ["Save", "حفظ"], discard: ["Discard", "تجاهل"], done: ["Done", "تم"],
  draft: ["Draft: only you see this until you save", "مسودة: لا يراها غيرك حتى تحفظ"], saved: ["Saved: customers see it now", "تم الحفظ: يراه العملاء الآن"],
  unsaved: ["Save or discard your changes first", "احفظ التغييرات أو تجاهلها أولاً"], appearance: ["Appearance", "الشكل"], settings: ["Settings", "الإعدادات"],
  search: ["Search settings… e.g. button, header", "ابحث في الإعدادات… مثل: زر، الهيدر"], scheme: ["Colour scheme", "نظام الألوان"],
  primary: ["Main colour", "اللون الأساسي"], accent: ["Accent (buttons, offers)", "لون التمييز (الأزرار والعروض)"], bg: ["Page background", "خلفية الصفحة"],
  radius: ["Corner roundness", "استدارة الزوايا"], buttons: ["Button shape", "شكل الأزرار"], pill: ["Pill", "كبسولة"], rounded: ["Rounded", "مستدير"], square: ["Square", "مربع"],
  card: ["Product card", "بطاقة المنتج"], shadow: ["Shadow", "ظل"], border: ["Border", "إطار"], flat: ["Flat", "بسيط"],
  hscroll: ["Header when scrolling", "الهيدر عند التمرير"], smart: ["Smart (hide down, show up)", "ذكي (يختفي للأسفل ويظهر للأعلى)"], always: ["Always visible", "ظاهر دائماً"], static: ["Scrolls away", "يتحرك مع الصفحة"],
  header: ["Header size", "حجم الهيدر"], compact: ["Compact", "صغير"], normal: ["Normal", "عادي"], tall: ["Tall", "كبير"],
  glass: ["Glass look (tab bar, menus, header)", "مظهر زجاجي (الشريط السفلي والقوائم والهيدر)"], stickers: ["Stickers (−% and 18+)", "الملصقات (خصم ٪ و +18)"],
  cols: ["Products per row", "عدد المنتجات في الصف"], desktop: ["Desktop", "كمبيوتر"], tablet: ["Tablet", "تابلت"], phone: ["Phone", "جوال"],
  quick: ["Quick view button", "زر العرض السريع"], unit: ["Price per kg / litre", "السعر لكل كيلو / لتر"], reset: ["Back to Masaarna default", "الرجوع لتصميم مسارنا الأصلي"],
  layoutHelp: ["Drag a block or use the arrows. The eye hides a block.", "اسحب القسم أو استخدم الأسهم. العين تُخفي القسم."],
  newBanner: ["New banner", "بنر جديد"], active: ["Shown", "ظاهر"], type: ["Type", "النوع"], emoji: ["Emoji + text", "إيموجي ونص"], text: ["Text on background", "نص على خلفية"],
  products: ["Products + text", "منتجات ونص"], image: ["Image + text", "صورة ونص"], gradient: ["Background", "الخلفية"], fromTheme: ["From theme colours", "من ألوان المظهر"],
  ready: ["Ready-made", "جاهزة"], align: ["Alignment", "المحاذاة"], start: ["Side", "جانبي"], center: ["Centre", "وسط"], textColor: ["Text colour", "لون النص"],
  light: ["Light", "فاتح"], dark: ["Dark", "داكن"], title: ["Title", "العنوان"], body: ["Text", "النص"], imageUrl: ["Image link", "رابط الصورة"],
  pickProducts: ["Products (up to 20, first 3 shown)", "المنتجات (حتى ٢٠، يظهر أول ٣)"], findProduct: ["Find a product…", "ابحث عن منتج…"],
  buttonsCta: ["Buttons (up to 3)", "الأزرار (حتى ٣)"], addButton: ["Add button", "إضافة زر"], link: ["Link (e.g. sale, c/fruits)", "الرابط (مثل sale أو c/fruits)"],
  video: ["Video + text", "فيديو ونص"], videoUrl: ["Video: YouTube, Vimeo or MP4 (muted, loops)", "الفيديو: يوتيوب أو فيميو أو MP4 (بدون صوت ويتكرر)"], poster: ["Cover picture (optional, YouTube makes one)", "صورة الغلاف (اختياري، يوتيوب يضعها تلقائياً)"],
  imageMobile: ["Phone picture (optional)", "صورة الجوال (اختياري)"], overlay: ["Dark layer for readable text", "طبقة داكنة لوضوح النص"], focus: ["Keep in view", "الجزء الظاهر"],
  fit: ["Picture size", "حجم الصورة"], fitWhole: ["Whole picture", "الصورة كاملة"], fitFill: ["Fill banner (crops)", "ملء البنر (يقص)"],
  top: ["Top", "أعلى"], bottom: ["Bottom", "أسفل"], textOn: ["Show title & buttons on it", "إظهار العنوان والأزرار فوقها"],
  textOnHelp: ["Turn off for flyers that already have text", "أوقفه للفلايرات التي فيها نص"],
  left: ["Start", "البداية"], right: ["End", "النهاية"], choose: ["Choose / upload", "اختيار / رفع"], clear: ["Remove", "إزالة"],
  signinTitle: ["Design on storefront", "التصميم على المتجر"], signinText: ["Sign in to the admin in this browser first, then press “Design on storefront” again.", "سجّل الدخول إلى لوحة الإدارة في هذا المتصفح أولاً، ثم اضغط «التصميم على المتجر» مرة أخرى."],
  signinBtn: ["Open admin sign-in", "فتح تسجيل دخول الإدارة"],
  solid: ["Filled", "ممتلئ"], outline: ["Outline", "إطار"], panelSide: ["Move panel", "نقل اللوحة"], panelDark: ["Dark panel", "لوحة داكنة"], collapse: ["Collapse", "تصغير"],
} as const;
type WK = keyof typeof W;

const Seg = <T extends string>({ value, options, onChange, testid }: { value: T; options: [T, string][]; onChange: (v: T) => void; testid?: string }) => (
  <div className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-black/5 p-1" data-testid={testid}>{options.map(([k, n]) => (
    <button key={k} type="button" onClick={() => onChange(k)} aria-pressed={value === k} className={cn("rounded-lg px-2 py-1.5 text-sm font-bold transition", value === k ? "bg-white text-ink shadow" : "opacity-70 hover:opacity-100")}>{n}</button>))}</div>
);
const Toggle = ({ on, onChange, testid }: { on: boolean; onChange: (v: boolean) => void; testid?: string }) => (
  <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} data-testid={testid}
    className={cn("relative h-6 w-11 shrink-0 rounded-full transition", on ? "bg-brand-600" : "bg-[#cfcabd]")}>
    <span className={cn("absolute top-[3px] size-[18px] rounded-full bg-white shadow transition-all", on ? "start-[23px]" : "start-[3px]")} /></button>
);
const newId = () => "b" + Date.now().toString(36);
const inp = "w-full rounded-xl border-[1.5px] border-black/10 bg-white px-3 py-2 text-ink outline-none focus:border-brand-500";

export function Studio() {
  const lang = useLang(); const w = (k: WK) => W[k][lang === "ar" ? 1 : 0];
  const [sess, setSess] = useState<StudioSession | null>(null), [wanted, setWanted] = useState(false);
  const st = useStudio(); const shop = useShop();
  useEffect(() => {
    if (inFrame()) return;
    initPrefs();
    const s = readAdminSession();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from the browser
    setWanted(!s && !!new URLSearchParams(location.search).get("studio"));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- admin session lives in the browser (test version)
    setSess(s);
    const q = new URLSearchParams(location.search).get("studio") as Tool;
    if (s && q && ["theme", "layout", "banners", "preview"].includes(q)) useStudio.setState({ tool: q });
  }, []);
  // keep preview frames in sync with the draft
  const frame = useRef<HTMLIFrameElement>(null);
  const post = () => frame.current?.contentWindow?.postMessage({ type: "ms-studio-draft", theme: st.draftTheme, layout: st.draftLayout, banners: st.draftBanners }, location.origin);
  useEffect(() => { const on = (e: MessageEvent) => { if (e.data?.type === "ms-studio-ready") post(); }; addEventListener("message", on); return () => removeEventListener("message", on); });
  useEffect(post, [st.draftTheme, st.draftLayout, st.draftBanners]);

  if (!sess) return wanted ? (<div className="fixed inset-x-3 bottom-24 z-[70] mx-auto max-w-md rounded-2xl bg-ink p-4 text-white shadow-2xl md:bottom-6" data-testid="studio-signin">
    <b className="block">{w("signinTitle")}</b><small className="mb-2 block opacity-80">{w("signinText")}</small>
    <a href={`${location.pathname.replace(/\/(ar|en)\/.*$/, "")}/${location.pathname.match(/\/(ar|en)\//)?.[1] || "ar"}/admin/`} className="inline-flex rounded-full bg-white px-4 py-2 font-bold text-ink">{w("signinBtn")}</a></div>) : null;
  const canTheme = sess.perms.includes("settings.edit"), canBanners = sess.perms.includes("marketing.edit");
  if (!canTheme && !canBanners) return null;

  const open = (t: Tool) => {
    if (t === st.tool) return;
    if (st.dirty() && t !== "preview" && st.tool !== "preview") { toast.error(w("unsaved"), { duration: 6000, id: "studio-unsaved" }); return; }
    st.set({ tool: t });
  };
  const save = async () => {
    try {
      if (st.draftTheme) await shop.saveSettings({ theme: st.draftTheme });
      if (st.draftLayout) await shop.saveSettings({ homeLayout: st.draftLayout });
      if (st.draftBanners) for (const b of st.draftBanners) { const old = shop.banners.find((x) => x.id === b.id); if (JSON.stringify(old) !== JSON.stringify(b)) await shop.saveItem("banners", b); }
      shop.addLog("studio.save", sess.name);
      st.discard(); toast.success(w("saved"));
    } catch (e) { toast.error(String(e), { duration: 6000 }); }
  };
  const dirty = st.dirty();
  const P = st.prefs, sideCls = P.side === "start" ? "start-0" : "end-0", barSide = P.side === "start" ? "end-4" : "start-4";
  const tools: [Tool, WK, React.ElementType, boolean][] = [["theme", "theme", Palette, canTheme], ["layout", "layout", LayoutPanelTop, canTheme], ["banners", "banners", Images, canBanners], ["preview", "devices", Smartphone, true]];
  const actions = (<div className="flex gap-1.5">
    <button onClick={() => st.discard()} disabled={!dirty} className="rounded-full px-3 py-1.5 text-sm font-bold opacity-80 hover:bg-black/5 disabled:opacity-30" data-testid="studio-discard">{w("discard")}</button>
    <button onClick={save} disabled={!dirty} className="rounded-full bg-brand-600 px-4 py-1.5 text-sm font-extrabold text-white disabled:opacity-40" data-testid="studio-save"><Check className="me-1 inline size-4" />{w("save")}</button></div>);

  return (<>
    {/* admin bottom panel */}
    {P.compact ? (
      <button onClick={() => st.setPrefs({ compact: false })} aria-label={w("studio")} data-testid="studio-fab"
        className={cn("fixed bottom-24 z-[65] grid size-14 place-items-center rounded-full bg-ink text-white shadow-lift md:bottom-5", barSide)}><Brush className="size-6" />{dirty && <i className="absolute end-1 top-1 size-3 rounded-full bg-accent" />}</button>
    ) : (
      <div className={cn("glass-panel fixed bottom-24 z-[65] flex max-w-[calc(100vw-2rem)] items-center gap-1 overflow-x-auto rounded-full border border-white/60 p-1.5 shadow-lift md:bottom-5", barSide, P.dark && "studio-dark")} data-testid="studio-bar">
        <span className="flex items-center gap-1.5 px-2 text-sm font-extrabold max-sm:hidden"><Brush className="size-4" />{w("studio")}</span>
        {tools.filter((x) => x[3]).map(([k, label, Icon]) => (
          <button key={k} onClick={() => open(st.tool === k ? null : k)} aria-pressed={st.tool === k} data-testid={`studio-${k}`}
            className={cn("flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-2 text-sm font-bold transition", st.tool === k ? "bg-brand-600 text-white" : "hover:bg-black/5")}><Icon className="size-4" /><span className="max-sm:hidden">{w(label)}</span></button>))}
        {dirty && <i className="size-2.5 shrink-0 rounded-full bg-accent" title={w("draft")} data-testid="studio-dirty" />}
        <a href={asset(`${lang}/admin/`)} className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-black/5" title={w("admin")}><ExternalLink className="size-4" /></a>
        <button onClick={() => st.setPrefs({ compact: true })} className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-black/5" title={w("collapse")} aria-label={w("collapse")}><ChevronDown className="size-4" /></button>
      </div>)}

    {/* edit layout: top toolbar, blocks get their own toolbars on the page */}
    {st.tool === "layout" && (
      <div className="glass-panel fixed inset-x-3 top-3 z-[66] mx-auto flex max-w-2xl flex-wrap items-center gap-2 rounded-2xl border border-white/60 p-2 ps-4 shadow-lift" data-testid="layout-bar">
        <LayoutPanelTop className="size-5" /><b>{w("layout")}</b><span className="text-sm opacity-70 max-sm:hidden">{w("layoutHelp")}</span>
        <span className="ms-auto">{actions}</span>
        <button onClick={() => open(null)} className="grid size-9 place-items-center rounded-full hover:bg-black/5" aria-label={w("done")}><X className="size-4" /></button>
      </div>)}

    {/* side panel: theme / banners */}
    {(st.tool === "theme" || st.tool === "banners") && (
      <aside className={cn("glass-panel fixed inset-y-0 z-[70] flex w-[min(380px,100vw)] flex-col border-black/10 shadow-2xl", sideCls, P.side === "start" ? "border-e" : "border-s", P.dark && "studio-dark")} data-testid="studio-panel">
        <div className="flex items-center gap-1.5 border-b border-black/10 p-3">
          {st.tool === "theme" ? <Palette className="size-5" /> : <Images className="size-5" />}
          <b className="flex-1 text-lg">{w(st.tool === "theme" ? "theme" : "banners")}</b>
          <button onClick={() => st.setPrefs({ side: P.side === "start" ? "end" : "start" })} className="grid size-9 place-items-center rounded-full hover:bg-black/5" title={w("panelSide")} aria-label={w("panelSide")}><PanelLeft className="size-4" /></button>
          <button onClick={() => st.setPrefs({ dark: !P.dark })} className="grid size-9 place-items-center rounded-full hover:bg-black/5" title={w("panelDark")} aria-label={w("panelDark")}>{P.dark ? <Sun className="size-4" /> : <Moon className="size-4" />}</button>
          <button onClick={() => open(null)} className="grid size-9 place-items-center rounded-full hover:bg-black/5" aria-label={w("done")} data-testid="studio-close"><X className="size-4" /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-3">{st.tool === "theme" ? <ThemePanel w={w} /> : <BannerPanel w={w} />}</div>
        <div className="flex items-center gap-2 border-t border-black/10 p-3">
          <small className="flex-1 text-xs opacity-70">{dirty ? w("draft") : ""}</small>{actions}</div>
      </aside>)}

    {/* phone / tablet frames show the real mobile layout with the draft */}
    {st.tool === "preview" && (
      <div className="fixed inset-0 z-[72] flex flex-col items-center gap-3 bg-ink/70 p-4 backdrop-blur-sm" data-testid="studio-preview">
        <div className="glass-panel flex items-center gap-2 rounded-full p-1.5">
          <Seg value={st.device} onChange={(d) => st.set({ device: d })} options={[["phone", w("phone")], ["tablet", w("tablet")]]} testid="device-seg" />
          {actions}
          <button onClick={() => open(null)} className="grid size-9 place-items-center rounded-full bg-white/60 hover:bg-white" aria-label={w("done")} data-testid="preview-close"><X className="size-4" /></button>
        </div>
        <div className={cn("min-h-0 flex-1 overflow-hidden rounded-[2.2rem] border-[10px] border-ink bg-white shadow-2xl", st.device === "phone" ? "aspect-[390/800] max-w-[390px]" : "aspect-[820/1080] max-w-[820px]")} style={{ width: st.device === "phone" ? 390 : 820 }}>
          <iframe ref={frame} src={typeof location !== "undefined" ? location.pathname : "/"} title="preview" className="size-full" data-testid="preview-frame" />
        </div>
      </div>)}
  </>);
}

// ---------------- Theme settings ----------------
function ThemePanel({ w }: { w: (k: WK) => string }) {
  const lang = useLang();
  const saved = useShop((s) => s.settings.theme), draft = useStudio((s) => s.draftTheme), set = useStudio((s) => s.set);
  const t = withTheme(draft || saved);
  const up = (p: Partial<Theme>) => set({ draftTheme: { ...t, ...p } });
  const [tab, setTab] = useState<"look" | "set">("look"), [q, setQ] = useState(""), [dev, setDev] = useState<"desktop" | "tablet" | "phone">("phone");
  const row = (k: WK, children: React.ReactNode, col?: boolean) => (
    <div key={k} className={cn("rounded-2xl bg-white/60 p-3", col ? "grid gap-2" : "flex items-center justify-between gap-3")} data-field={k}><span className="text-sm font-bold">{w(k)}</span>{children}</div>);
  const look: [WK, React.ReactNode, boolean?][] = [
    ["scheme", <div key="s" className="grid grid-cols-4 gap-2" data-testid="presets">{PRESETS.map((p) => (
      <button key={p.id} onClick={() => up({ preset: p.id, primary: p.primary, accent: p.accent, bg: p.bg })} aria-pressed={t.preset === p.id} title={p.name[lang]}
        className={cn("grid gap-1 rounded-xl border-2 p-1.5 text-[11px] font-bold leading-tight", t.preset === p.id ? "border-ink" : "border-transparent hover:border-black/20")} data-testid={`preset-${p.id}`}>
        <span className="flex h-7 overflow-hidden rounded-lg"><i className="flex-[2]" style={{ background: p.primary }} /><i className="flex-1" style={{ background: p.accent }} /><i className="flex-1" style={{ background: p.bg }} /></span>{p.name[lang]}</button>))}</div>, true],
    ["primary", <input key="p" type="color" value={t.primary} onChange={(e) => up({ primary: e.target.value, preset: "custom" })} className="h-9 w-14 cursor-pointer rounded-lg" data-testid="c-primary" />],
    ["accent", <input key="a" type="color" value={t.accent} onChange={(e) => up({ accent: e.target.value, preset: "custom" })} className="h-9 w-14 cursor-pointer rounded-lg" />],
    ["bg", <input key="b" type="color" value={t.bg} onChange={(e) => up({ bg: e.target.value, preset: "custom" })} className="h-9 w-14 cursor-pointer rounded-lg" />],
    ["radius", <div key="r" className="flex items-center gap-2"><input type="range" min={0} max={28} value={t.radius} onChange={(e) => up({ radius: Number(e.target.value) })} data-testid="radius" /><b className="w-8 text-sm">{t.radius}</b></div>],
    ["buttons", <Seg key="bt" value={t.button} onChange={(v) => up({ button: v })} options={[["pill", w("pill")], ["rounded", w("rounded")], ["square", w("square")]]} testid="seg-button" />, true],
    ["card", <Seg key="cd" value={t.card} onChange={(v) => up({ card: v })} options={[["shadow", w("shadow")], ["border", w("border")], ["flat", w("flat")]]} testid="seg-card" />, true],
    ["header", <Seg key="hd" value={t.header} onChange={(v) => up({ header: v })} options={[["compact", w("compact")], ["normal", w("normal")], ["tall", w("tall")]]} testid="seg-header" />, true],
    ["hscroll", <div key="hs" className="grid gap-1 rounded-xl bg-black/5 p-1" data-testid="seg-hscroll">{(["smart", "always", "static"] as const).map((k) => (
      <button key={k} type="button" onClick={() => up({ headerScroll: k })} aria-pressed={(t.headerScroll || "smart") === k} className={cn("rounded-lg px-2 py-1.5 text-start text-xs font-bold", (t.headerScroll || "smart") === k ? "bg-white shadow" : "opacity-70")}>{w(k)}</button>))}</div>, true],
    ["glass", <Toggle key="gl" on={t.glass} onChange={(v) => up({ glass: v })} testid="t-glass" />],
    ["stickers", <Toggle key="sk" on={t.stickers} onChange={(v) => up({ stickers: v })} testid="t-stickers" />],
  ];
  const devIcon = { desktop: Monitor, tablet: Tablet, phone: Smartphone };
  const lim = { desktop: [3, 6], tablet: [2, 4], phone: [1, 3] } as const;
  const sett: [WK, React.ReactNode, boolean?][] = [
    ["cols", <div key="c" className="grid gap-2">
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-black/5 p-1">{(["desktop", "tablet", "phone"] as const).map((d) => { const I = devIcon[d]; return (
        <button key={d} onClick={() => setDev(d)} aria-pressed={dev === d} className={cn("flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-bold", dev === d ? "bg-white shadow" : "opacity-70")} data-testid={`dev-${d}`}><I className="size-4" />{w(d)} · {t.cols[d]}</button>); })}</div>
      <div className="flex gap-1">{Array.from({ length: lim[dev][1] - lim[dev][0] + 1 }, (_, i) => lim[dev][0] + i).map((n) => (
        <button key={n} onClick={() => up({ cols: { ...t.cols, [dev]: n } })} aria-pressed={t.cols[dev] === n} data-testid={`cols-${dev}-${n}`}
          className={cn("flex flex-1 items-center justify-center gap-1 rounded-xl border-2 py-2 font-extrabold", t.cols[dev] === n ? "border-ink bg-white" : "border-black/10")}><Columns3 className="size-4" />{n}</button>))}</div></div>, true],
    ["quick", <Toggle key="q" on={t.quickView} onChange={(v) => up({ quickView: v })} testid="t-quick" />],
    ["unit", <Toggle key="u" on={t.unitPrice} onChange={(v) => up({ unitPrice: v })} />],
  ];
  const all = q ? [...look, ...sett] : tab === "look" ? look : sett;
  const ql = q.trim().toLowerCase();
  const shown = all.filter(([k]) => !ql || W[k].some((s) => s.toLowerCase().includes(ql)) || k.includes(ql));
  return (<div className="grid gap-2.5">
    <label className="relative"><Search className="absolute start-3 top-1/2 size-4 -translate-y-1/2 opacity-50" />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={w("search")} className={cn(inp, "ps-9")} data-testid="studio-search" /></label>
    {!q && <Seg value={tab} onChange={setTab} options={[["look", w("appearance")], ["set", w("settings")]]} testid="theme-tabs" />}
    {shown.map(([k, node, col]) => row(k, node, col))}
    {!shown.length && <p className="p-4 text-center text-sm opacity-60">—</p>}
    <button onClick={() => set({ draftTheme: { ...DEFAULT_THEME } })} className="mt-2 flex items-center justify-center gap-1.5 rounded-xl border border-black/10 py-2 text-sm font-bold hover:bg-white/70" data-testid="theme-reset"><RotateCcw className="size-4" />{w("reset")}</button>
  </div>);
}

// ---------------- Banner editor ----------------
function MediaField({ value, kind, onChange, testid }: { value?: string; kind: "image" | "video"; onChange: (v: string) => void; w?: (k: WK) => string; testid: string }) {
  const lang = useLang();
  return <MediaInput value={value} kind={kind} onChange={onChange} lang={lang} testid={testid} />;
}

function BannerPanel({ w }: { w: (k: WK) => string }) {
  const lang = useLang();
  const saved = useShop((s) => s.banners), products = useShop((s) => s.products), theme = withTheme(useShop((s) => s.settings.theme));
  const draftTheme = useStudio((s) => s.draftTheme), draft = useStudio((s) => s.draftBanners), sel = useStudio((s) => s.bannerSel), set = useStudio((s) => s.set);
  const list = useMemo(() => [...(draft || saved)].sort((a, b) => a.sort - b.sort), [draft, saved]);
  const cur = list.find((b) => b.id === sel) || list[0];
  const T = withTheme(draftTheme || theme);
  const [pq, setPq] = useState("");
  const write = (b: Banner) => set({ draftBanners: (draft || saved).map((x) => (x.id === b.id ? b : x)).concat((draft || saved).some((x) => x.id === b.id) ? [] : [b]) });
  const up = (p: Partial<Banner>) => cur && write({ ...cur, ...p });
  const ups = (p: Partial<BannerStyle>) => cur && write({ ...cur, style: { preset: "emoji", ...(cur.style || {}), ...p } });
  const add = () => { const b: Banner = { id: newId(), title: { en: "New offer", ar: "عرض جديد" }, text: { en: "Describe the offer", ar: "اكتب تفاصيل العرض" },
    cta: { en: "Shop now", ar: "تسوّق الآن" }, link: "sale", color: T.primary, emoji: "🛒", active: true, sort: list.length + 1, style: { preset: "text", gradient: "theme:2", align: "start" } };
    set({ draftBanners: [...(draft || saved), b], bannerSel: b.id }); };
  if (!cur) return <button onClick={add} className={inp}><Plus className="inline size-4" /> {w("newBanner")}</button>;
  const st = cur.style || { preset: "emoji" };
  const ctas: BannerCta[] = st.ctas?.length ? st.ctas : [{ label: cur.cta, link: cur.link, kind: "solid" }];
  const setCta = (i: number, p: Partial<BannerCta>) => ups({ ctas: ctas.map((c, j) => (j === i ? { ...c, ...p } : c)) });
  const bi = (v: Bi, on: (v: Bi) => void, tid: string) => (<div className="grid grid-cols-2 gap-1.5">
    <input dir="rtl" value={v.ar} onChange={(e) => on({ ...v, ar: e.target.value })} className={inp} placeholder="عربي" data-testid={`${tid}-ar`} />
    <input dir="ltr" value={v.en} onChange={(e) => on({ ...v, en: e.target.value })} className={inp} placeholder="English" data-testid={`${tid}-en`} /></div>);
  const sec = (k: WK, children: React.ReactNode) => <div key={k} className="grid gap-2 rounded-2xl bg-white/60 p-3"><b className="text-sm">{w(k)}</b>{children}</div>;
  const found = pq.trim() ? products.filter((p) => p.active && (p.name.en + " " + p.name.ar).toLowerCase().includes(pq.trim().toLowerCase())).slice(0, 6) : [];
  const picks = st.products || [];
  return (<div className="grid gap-2.5" data-testid="banner-panel">
    <div className="flex flex-wrap gap-1.5">{list.map((b, i) => (
      <button key={b.id} onClick={() => set({ bannerSel: b.id })} aria-pressed={b.id === cur.id} data-testid="banner-chip"
        className={cn("h-12 min-w-16 rounded-xl border-2 px-2 text-xs font-bold text-white", b.id === cur.id ? "border-ink" : "border-transparent", !b.active && "opacity-40")}
        style={{ background: resolveGradient(T, b.style?.gradient, b.color) }}>{i + 1}</button>))}
      <button onClick={add} className="grid h-12 w-12 place-items-center rounded-xl border-2 border-dashed border-black/20" aria-label={w("newBanner")} data-testid="banner-add"><Plus className="size-5" /></button></div>
    <div className="flex items-center justify-between rounded-2xl bg-white/60 p-3"><b className="text-sm">{w("active")}</b><Toggle on={cur.active} onChange={(v) => up({ active: v })} testid="banner-active" /></div>
    {sec("type", <div className="grid grid-cols-3 gap-1 rounded-xl bg-black/5 p-1" data-testid="banner-type">{(["emoji", "text", "products", "image", "video"] as BannerStyle["preset"][]).map((k) => (
      <button key={k} type="button" onClick={() => ups({ preset: k })} aria-pressed={st.preset === k} className={cn("rounded-lg px-1.5 py-1.5 text-xs font-bold", st.preset === k ? "bg-white shadow" : "opacity-70")}>{w(k)}</button>))}</div>)}
    {sec("title", <>{bi(cur.title, (v) => up({ title: v }), "bt")}</>)}
    {sec("body", <>{bi(cur.text, (v) => up({ text: v }), "bx")}</>)}
    {st.preset === "emoji" && sec("emoji", <><input value={cur.emoji} onChange={(e) => up({ emoji: e.target.value })} className={cn(inp, "w-24 text-2xl")} /></>)}
    {st.preset === "video" && sec("videoUrl", <MediaField value={st.video} kind="video" onChange={(v) => ups({ video: v })} w={w} testid="banner-video" />)}
    {(st.preset === "image" || st.preset === "video") && <>
      {sec(st.preset === "video" ? "poster" : "imageUrl", <MediaField value={st.image} kind="image" onChange={(v) => ups({ image: v })} w={w} testid="banner-image" />)}
      {st.preset === "image" && sec("imageMobile", <MediaField value={st.imageMobile} kind="image" onChange={(v) => ups({ imageMobile: v })} w={w} testid="banner-image-m" />)}
      {sec("fit", <Seg value={st.fit || "contain"} onChange={(v) => ups({ fit: v })} options={[["contain", w("fitWhole")], ["cover", w("fitFill")]]} testid="banner-fit" />)}
      {st.fit === "cover" && sec("focus", <div className="grid gap-1.5"><Seg value={st.focus || "center"} onChange={(v) => ups({ focus: v })} options={[["start", w("left")], ["center", w("center")], ["end", w("right")]]} testid="banner-focus" />
        <Seg value={st.focusY || "center"} onChange={(v) => ups({ focusY: v })} options={[["top", w("top")], ["center", w("center")], ["bottom", w("bottom")]]} testid="banner-focus-y" /></div>)}
      <div className="flex items-center justify-between rounded-2xl bg-white/60 p-3"><span className="grid"><b className="text-sm">{w("textOn")}</b><small className="opacity-60">{w("textOnHelp")}</small></span><Toggle on={st.textOn !== false} onChange={(v) => ups({ textOn: v })} testid="banner-text-on" /></div>
      {st.textOn !== false && sec("overlay", <div className="flex items-center gap-2"><input type="range" min={0} max={80} step={5} value={st.overlay ?? 45} onChange={(e) => ups({ overlay: +e.target.value })} className="flex-1 accent-ink" data-testid="banner-overlay" /><b className="w-10 text-end text-sm">{st.overlay ?? 45}%</b></div>)}
    </>}
    {st.preset === "products" && sec("pickProducts", <>
      <input value={pq} onChange={(e) => setPq(e.target.value)} placeholder={w("findProduct")} className={inp} data-testid="bp-search" />
      {found.map((p) => (<button key={p.id} disabled={picks.includes(p.id) || picks.length >= 20} onClick={() => ups({ products: [...picks, p.id] })} className="flex items-center gap-2 rounded-lg px-2 py-1 text-start text-sm hover:bg-black/5 disabled:opacity-40" data-testid="bp-result"><Plus className="size-4" />{p.name[lang]}</button>))}
      <div className="flex flex-wrap gap-1">{picks.map((id) => { const p = products.find((x) => x.id === id); return p && (
        <span key={id} className="flex items-center gap-1 rounded-full bg-black/5 py-0.5 pe-1 ps-2 text-xs font-bold">{p.name[lang]}<button onClick={() => ups({ products: picks.filter((x) => x !== id) })} aria-label="remove"><X className="size-3.5" /></button></span>); })}</div>
    </>)}
    {sec("gradient", <>
      <small className="opacity-70">{w("fromTheme")}</small>
      <div className="grid grid-cols-5 gap-1.5" data-testid="grad-theme">{Array.from({ length: 10 }, (_, i) => (
        <button key={i} onClick={() => ups({ gradient: `theme:${i}` })} aria-pressed={st.gradient === `theme:${i}`} className={cn("h-9 rounded-lg border-2", st.gradient === `theme:${i}` ? "border-ink" : "border-white")} style={{ background: themeGradient(T, i) }} />))}</div>
      <small className="opacity-70">{w("ready")}</small>
      <div className="grid grid-cols-6 gap-1.5">{READY_GRADIENTS.map((g) => (
        <button key={g} onClick={() => ups({ gradient: g })} aria-pressed={st.gradient === g} className={cn("h-8 rounded-lg border-2", st.gradient === g ? "border-ink" : "border-white")} style={{ background: g }} />))}</div>
    </>)}
    {sec("align", <><Seg value={st.align || "start"} onChange={(v) => ups({ align: v })} options={[["start", w("start")], ["center", w("center")]]} testid="banner-align" /></>)}
    {sec("textColor", <><Seg value={st.textColor || "light"} onChange={(v) => ups({ textColor: v })} options={[["light", w("light")], ["dark", w("dark")]]} /></>)}
    {sec("buttonsCta", <>
      {ctas.map((c, i) => (<div key={i} className="grid gap-1.5 rounded-xl border border-black/10 p-2" data-testid="cta-row">
        {bi(c.label, (v) => setCta(i, { label: v }), `cta${i}`)}
        <div className="flex gap-1.5"><input dir="ltr" value={c.link} onChange={(e) => setCta(i, { link: e.target.value })} placeholder={w("link")} className={inp} />
          <Seg value={c.kind} onChange={(v) => setCta(i, { kind: v })} options={[["solid", w("solid")], ["outline", w("outline")]]} />
          {ctas.length > 1 && <button onClick={() => ups({ ctas: ctas.filter((_, j) => j !== i) })} className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-black/5" aria-label="remove"><Trash2 className="size-4" /></button>}</div>
      </div>))}
      {ctas.length < 3 && <button onClick={() => ups({ ctas: [...ctas, { label: { en: "See all", ar: "عرض الكل" }, link: "sale", kind: "outline" }] })} className="flex items-center justify-center gap-1 rounded-xl border border-dashed border-black/20 py-2 text-sm font-bold" data-testid="cta-add"><Plus className="size-4" />{w("addButton")}</button>}
    </>)}
    <p className="flex items-center gap-1.5 text-xs opacity-60"><Settings2 className="size-3.5" />{w("draft")}</p>
  </div>);
}

