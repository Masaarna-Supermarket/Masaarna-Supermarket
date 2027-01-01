"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { BarChart3, Boxes, ClipboardList, Cog, CreditCard, FileText, FolderTree, History, Megaphone, Plug, Truck, Users, UserCog, Zap, Menu, LogOut, Palette, Globe, ExternalLink, Images, SlidersHorizontal, BadgePercent, ShoppingBag, Settings2, ChevronDown, PanelLeftClose, PanelLeftOpen, Search, LayoutDashboard, Home } from "lucide-react";
import { toast } from "sonner";
import { useShop, isLive } from "@/lib/store";
import { PERMS, type Lang, type Perm, type Staff } from "@/lib/types";
import { asset, cn } from "@/lib/util";
import { adminT } from "./i18n";
import { Btn, Ctx, inputCls, type AdminCtx } from "./kit";
import { Dashboard, Orders, Customers, Log } from "./pages-orders";
import { Products, Categories } from "./pages-catalog";
import { MediaPage } from "./pages-media";
import { FeaturesPage } from "./pages-features";
import { DesignPage, SITE_URL, WebsitePage } from "./pages-website";
import { AlertBell, OrderAlerts } from "./order-alerts";
import { OffersPage, useExpiring } from "./offers";
import { Delivery, Automation, Marketing, Payments, Content, Integrations, StaffPage, SettingsPage } from "./pages-setup";

export const PERM_LABEL: Record<Perm, string> = {
  "orders.view": "View orders", "orders.status": "Change order status", "products.edit": "Edit products", "products.bulk": "Import / bulk edit", "categories.edit": "Edit categories",
  "customers.view": "View customers", "delivery.edit": "Edit delivery", "marketing.edit": "Edit marketing", "payments.edit": "Edit payments", "content.edit": "Edit pages",
  "settings.edit": "Edit settings", "staff.manage": "Manage staff", "log.view": "View activity log",
};
// read the invite/reset link before the database client tidies the address bar
const LINK = typeof location !== "undefined" ? decodeURIComponent(location.hash + location.search) : "";
// a used/replaced/expired e-mail link comes back as #error=access_denied&error_code=otp_expired (Supabase)
const LINK_ERR = /error_code=|error=access_denied/.test(LINK);
const FROM_LINK = !LINK_ERR && /type=(invite|recovery|magiclink|signup)|access_token=/.test(LINK);
const NAV: [string, string, React.ElementType, Perm | null][] = [
  ["dashboard", "Dashboard", BarChart3, null], ["orders", "Orders", ClipboardList, "orders.view"], ["products", "Products", Boxes, "products.edit"],
  ["categories", "Categories", FolderTree, "categories.edit"], ["features", "Features & filters", SlidersHorizontal, "categories.edit"], ["customers", "Customers", Users, "customers.view"], ["delivery", "Delivery", Truck, "delivery.edit"],
  ["automation", "Automation", Zap, "settings.edit"], ["marketing", "Home lists and coupons", Megaphone, "marketing.edit"], ["website", "Website home page", Home, "settings.edit"], ["offers", "Offers", BadgePercent, "marketing.edit"], ["media", "Media library", Images, "marketing.edit"], ["payments", "Payments", CreditCard, "payments.edit"],
  ["content", "Pages & content", FileText, "content.edit"], ["integrations", "Integrations", Plug, "settings.edit"], ["staff", "Staff & permissions", UserCog, "staff.manage"],
  ["settings", "Settings", Cog, "settings.edit"], ["log", "Activity log", History, "log.view"],
];
// Sidebar groups (D-56): accordion — click a group to show its pages. Order agreed with Saad 29 Nov.
const GROUPS: [string, string, React.ElementType, string[]][] = [
  ["home", "Home", LayoutDashboard, ["dashboard"]],
  ["sales", "Sales", ShoppingBag, ["orders", "customers", "delivery", "payments"]],
  ["catalog", "Catalogue", Boxes, ["products", "categories", "features", "media"]],
  ["marketing", "Marketing", Megaphone, ["website", "offers", "marketing"]],
  ["ops", "Operations", Zap, ["automation", "integrations"]],
  ["settings", "Settings", Settings2, ["content", "staff", "settings", "log"]],
];
const PAGES: Record<string, React.ComponentType> = { dashboard: Dashboard, orders: Orders, products: Products, categories: Categories, features: FeaturesPage, customers: Customers, delivery: Delivery,
  automation: Automation, marketing: Marketing, website: WebsitePage, offers: OffersPage, media: MediaPage, payments: Payments, content: Content, integrations: Integrations, staff: StaffPage, settings: SettingsPage, log: Log };

type Session = { name: string; perms: Perm[] };

export function AdminApp({ lang }: { lang: Lang }) {
  const A = useMemo(() => adminT(lang), [lang]);
  const shop = useShop();
  const [sess, setSess] = useState<Session | null>(null), [tab, setTab] = useState("dashboard"), [nav, setNav] = useState(false);
  useEffect(() => {
    shop.init().then(() => { shop.runAutomation(); if (isLive() && sessionStorage.getItem("ms_admin_sess")) void useShop.getState().loadStaffData(); });
    // eslint-disable-next-line react-hooks/set-state-in-effect -- restoring the signed-in session and tab from the browser
    try { const s = sessionStorage.getItem("ms_admin_sess"); if (s) { setSess(JSON.parse(s)); localStorage.setItem("ms_admin_studio", JSON.stringify({ ...JSON.parse(s), exp: Date.now() + 12 * 3600e3 })); } } catch {}
    const h = () => setTab(location.hash.slice(1) || "dashboard"); h(); addEventListener("hashchange", h);
    const id = setInterval(async () => { if (await useShop.getState().runAutomation()) toast(A("Status updated")); }, 30000);
    return () => { removeEventListener("hashchange", h); clearInterval(id); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const can = (p: Perm) => !!sess && sess.perms.includes(p);
  const ctx: AdminCtx = { lang, A, who: sess?.name || "", can };
  const newCount = shop.orders.filter((o) => o.status === "new").length;
  const expCount = useExpiring().filter((r) => !r.b.offered || r.days < 0).length; // admin only (batches are staff-only data)
  const [mini, setMiniS] = useState(() => { try { return localStorage.getItem("ms_admin_mini") === "1"; } catch { return false; } });
  const setMini = (v: boolean) => { setMiniS(v); try { localStorage.setItem("ms_admin_mini", v ? "1" : "0"); } catch { /* blocked */ } };
  const other = lang === "ar" ? "en" : "ar";
  const langBtn = <Link href={`/${other}/admin/${typeof location !== "undefined" ? location.hash : ""}`} data-testid="alang" className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-line px-3 py-1.5 text-sm font-extrabold"><Globe className="size-4" />{lang === "ar" ? "English" : "عربي"}</Link>;

  if (!sess) return <Ctx.Provider value={ctx}><Login onIn={(s) => { setSess(s); sessionStorage.setItem("ms_admin_sess", JSON.stringify(s)); localStorage.setItem("ms_admin_studio", JSON.stringify({ ...s, exp: Date.now() + 12 * 3600e3 })); sessionStorage.setItem("ms_admin_name", s.name); useShop.getState().addLog("admin.login", s.name); }} langBtn={langBtn} /></Ctx.Provider>;
  const allowed = NAV.filter(([, , , p]) => !p || can(p));
  const cur = allowed.find(([k]) => k === tab) ? tab : "dashboard";
  const design = tab === "design" && can("settings.edit");
  const Page = design ? DesignPage : PAGES[cur];
  return (
    <Ctx.Provider value={ctx}>
      <div className="admin-bg grid min-h-dvh bg-[#f3f1ec] lg:grid-cols-[250px_1fr]">
        <aside className={cn("fixed inset-y-0 start-0 z-40 flex flex-col", mini ? "w-[250px] lg:w-[72px]" : "w-[250px]", " bg-brand-700 text-brand-100 transition-transform lg:sticky lg:top-0 lg:h-dvh",
          nav ? "translate-x-0" : "max-lg:ltr:-translate-x-full max-lg:rtl:translate-x-full")} data-testid="anav">
          <a href={`${SITE_URL}/${lang === "en" ? "en/" : ""}`} target="_blank" rel="noopener" className="flex items-center gap-2.5 p-4 text-white"><img src={asset("img/logo-96.webp")} alt="" className="size-10 rounded-full" /><b>{A("Masaarna")}</b><small className="ms-auto opacity-70">{A("Admin")}</small></a>
          {can("settings.edit") && <a href="#design" data-testid="design-link" onClick={() => setNav(false)} className="mx-2 mb-1 flex items-center gap-2 rounded-xl bg-white/15 px-3 py-2.5 font-bold text-white hover:bg-white/25"><Palette className="size-[18px] shrink-0" /><span className={cn(mini && "lg:hidden")}>{A("Design on storefront")}</span></a>}
          <SideNav allowed={allowed} cur={cur} A={A} badges={{ orders: newCount, offers: expCount }} mini={mini} setMini={setMini} onGo={() => setNav(false)} />
          <div className="mt-auto flex items-center justify-between gap-2 p-4 text-sm">
            <span className="rounded-full bg-white/15 px-2 py-0.5">{isLive() ? "Live" : A("Demo mode")}</span>
            <button className="flex items-center gap-1 underline" onClick={() => { for (const k of ["ms_admin_sess", "ms_products_f", "ms_orders_f"]) sessionStorage.removeItem(k); localStorage.removeItem("ms_admin_studio"); void useShop.getState().staffSignOut(); setSess(null); }} data-testid="logout"><LogOut className="size-4" />{A("Log out")}</button></div>
        </aside>
        {nav && <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setNav(false)} />}
        <div className="min-w-0">
          <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-line bg-white px-4 py-2.5">
            <button className="grid size-10 place-items-center rounded-full hover:bg-sand lg:hidden" onClick={() => setNav(true)} aria-label="menu"><Menu /></button>
            <span className="text-sm text-muted max-sm:hidden">👤 {sess.name} · {new Date().toLocaleDateString(lang === "ar" ? "ar-AE" : "en-AE", { weekday: "long", day: "numeric", month: "long" })}</span>
            <span className="flex items-center gap-2"><AlertBell />{langBtn}<a href={`${SITE_URL}/${lang === "en" ? "en/" : ""}`} target="_blank" rel="noopener" className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-brand-600 px-3 py-1.5 text-sm font-bold text-brand-700"><ExternalLink className="size-4" />{A("View shop ↗").replace(" ↗", "")}</a></span>
          </header>
          <OrderAlerts />
          <main className="p-3 sm:p-6"><Page /></main>
        </div>
      </div>
      
    </Ctx.Provider>
  );
}

function Login({ onIn, langBtn }: { onIn: (s: Session) => void; langBtn: React.ReactNode }) {
  const { A } = useAdminCtx();
  const s = useShop((x) => x.settings);
  const [who, setWho] = useState("owner"), [name, setName] = useState(""), [pin, setPin] = useState("");
  const [email, setEmail] = useState(""), [pass, setPass] = useState(""), [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState(LINK_ERR), [sent, setSent] = useState(false);
  const staff: Staff[] = (s.staff || []).filter((x) => x.active);
  const live = useShop((x) => x.live), ready = useShop((x) => x.ready);
  if (!ready) return <div className="grid min-h-dvh place-items-center bg-cream"><div className="skeleton size-28 rounded-full" /></div>;
  const fromLink = FROM_LINK;
  if (live && fromLink) return (
    <div className="grid min-h-dvh place-items-center bg-cream p-4">
      <form className="w-full max-w-sm rounded-2xl bg-white p-7 text-center shadow-card" data-testid="set-password" onSubmit={async (e) => {
        e.preventDefault();
        if (pass.length < 10) return void toast.error(A("Password: at least 10 characters"), { duration: 6000 });
        setBusy(true); const r = await useShop.getState().setPassword(pass);
        if (r.error) { setBusy(false); return void toast.error(r.error, { duration: 8000 }); }
        // password saved: go straight in (no second login)
        history.replaceState(null, "", location.pathname + "#dashboard");
        const who = r.email ? await useShop.getState().staffSignIn(r.email, pass) : "x"; setBusy(false); setPass("");
        toast.success(A("Password saved. Welcome!"), { duration: 5000 });
        if (typeof who === "string") { toast.error(A("This login is not on the staff list"), { duration: 8000 }); return void location.reload(); }
        onIn(who);
      }}>
        <img src={asset("img/logo-240.webp")} alt="Masaarna Supermarket logo" className="mx-auto mb-2 size-28 rounded-full shadow-card" />
        <h1 className="mb-1 text-2xl font-extrabold">{A("Choose your password")}</h1>
        <p className="mb-4 text-sm text-muted">{A("At least 10 characters. You will use it with your e-mail to sign in.")}</p>
        <input className={inputCls} type="password" dir="ltr" value={pass} onChange={(e) => setPass(e.target.value)} required minLength={10} autoComplete="new-password" />
        <Btn className="mt-3 min-h-11 w-full text-base" disabled={busy}>{A("Save")}</Btn>
      </form>
    </div>);
  if (live && forgot) return (
    <div className="grid min-h-dvh place-items-center bg-cream p-4">
      <form className="w-full max-w-sm rounded-2xl bg-white p-7 text-center shadow-card" data-testid="forgot" onSubmit={async (e) => {
        e.preventDefault(); setBusy(true); const err = await useShop.getState().sendPasswordLink(email); setBusy(false);
        if (err) return void toast.error(A(err), { duration: 8000 });
        setSent(true);
      }}>
        <img src={asset("img/logo-240.webp")} alt="Masaarna Supermarket logo" className="mx-auto mb-2 size-24 rounded-full shadow-card" />
        <h1 className="mb-1 text-2xl font-extrabold">{A("Set or reset your password")}</h1>
        {LINK_ERR && !sent && <p className="mb-3 rounded-xl bg-[#fff4e5] p-3 text-start text-sm font-bold text-warn" data-testid="link-expired">{A("This e-mail link no longer works: a newer e-mail was sent, it was already used, or it is older than 24 hours. Get a fresh link below and open only the newest e-mail.")}</p>}
        {sent ? <p className="rounded-xl bg-brand-50 p-3 font-bold text-good" data-testid="link-sent">{A("Done. If this e-mail is on the staff list, a link is on its way. Open the newest e-mail and tap the link once.")}</p> : <>
          <p className="mb-3 text-sm text-muted">{A("Enter your staff e-mail. We send you a link to choose your password.")}</p>
          <input className={inputCls} type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="username" placeholder="name@example.com" />
          <Btn className="mt-3 min-h-11 w-full text-base" disabled={busy}>{A("Send me a link")}</Btn></>}
        <button type="button" className="mt-4 text-sm font-bold text-brand-700 underline" onClick={() => { setForgot(false); setSent(false); history.replaceState(null, "", location.pathname); }}>{A("Back to sign in")}</button>
      </form>
    </div>);
  if (live) return (
    <div className="grid min-h-dvh place-items-center bg-cream p-4">
      <form className="w-full max-w-sm rounded-2xl bg-white p-7 text-center shadow-card" data-testid="login" onSubmit={async (e) => {
        e.preventDefault(); setBusy(true);
        const r = await useShop.getState().staffSignIn(email, pass); setBusy(false); setPass("");
        if (typeof r === "string") return void toast.error(A("Wrong e-mail or password") + (r.includes("staff list") ? " · " + A("This login is not on the staff list") : ""), { duration: 6000, id: "pin" });
        onIn(r);
      }}>
        <img src={asset("img/logo-240.webp")} alt="Masaarna Supermarket logo" className="mx-auto mb-2 size-28 rounded-full shadow-card" />
        <h1 className="mb-4 text-2xl font-extrabold">{A("Masaarna Admin")}</h1>
        <div className="grid gap-3 text-start">
          <label className="grid gap-1"><span className="text-sm font-semibold">{A("E-mail")}</span><input className={inputCls} type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} required name="email" autoComplete="username" /></label>
          <label className="grid gap-1"><span className="text-sm font-semibold">{A("Password")}</span><input className={inputCls} type="password" dir="ltr" value={pass} onChange={(e) => setPass(e.target.value)} required name="password" autoComplete="current-password" /></label>
          <Btn className="min-h-11 w-full text-base" disabled={busy}>{A("Sign in")}</Btn>
          <button type="button" className="text-center text-sm font-bold text-brand-700 underline" onClick={() => setForgot(true)} data-testid="forgot-link">{A("Forgot password / first time here?")}</button>
        </div>
        <div className="mt-4">{langBtn}</div>
      </form>
    </div>);
  return (
    <div className="grid min-h-dvh place-items-center bg-cream p-4">
      <form className="w-full max-w-sm rounded-2xl bg-white p-7 text-center shadow-card" data-testid="login" onSubmit={(e) => {
        e.preventDefault();
        if (who === "owner") { if (pin === String(s.adminPin)) return onIn({ name: name.trim() || A("Owner"), perms: [...PERMS] }); }
        else { const st = staff.find((x) => x.id === who); if (st && st.pin === pin) return onIn({ name: st.name, perms: st.perms }); }
        toast.error(A("Wrong name or PIN"), { duration: 6000, id: "pin" });
      }}>
        <img src={asset("img/logo-240.webp")} alt="Masaarna Supermarket logo" className="mx-auto mb-2 size-28 rounded-full shadow-card" />
        <h1 className="mb-4 text-2xl font-extrabold">{A("Masaarna Admin")}</h1>
        <div className="grid gap-3 text-start">
          <label className="grid gap-1"><span className="text-sm font-semibold">{A("Sign in as")}</span>
            <select className={inputCls} value={who} onChange={(e) => setWho(e.target.value)} name="who"><option value="owner">{A("Owner")}</option>{staff.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
          {who === "owner" && <label className="grid gap-1"><span className="text-sm font-semibold">{A("Your name")}</span><input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} name="name" autoComplete="name" /></label>}
          <label className="grid gap-1"><span className="text-sm font-semibold">{A("PIN")}</span><input className={inputCls} type="password" inputMode="numeric" value={pin} onChange={(e) => setPin(e.target.value)} required name="pin" autoComplete="current-password" /></label>
          <Btn className="min-h-11 w-full text-base">{A("Sign in")}</Btn>
        </div>
        <div className="mt-4">{langBtn}</div>
        <p className="mt-3 text-xs text-muted">{A("Staff login is a test version: it protects screens, not data. Real accounts arrive with the database (Stage 5).")}</p>
      </form>
    </div>
  );
}
import { useAdmin as useAdminCtx } from "./kit";

/** Accordion sidebar: groups open/close, the group of the open page opens by itself, choices remembered on this device. */
function SideNav({ allowed, cur, A, badges, mini, setMini, onGo }: { allowed: typeof NAV; cur: string; A: (s: string) => string; badges: Record<string, number>;
  mini: boolean; setMini: (v: boolean) => void; onGo: () => void }) {
  const byKey = new Map(allowed.map((x) => [x[0], x]));
  const groups = GROUPS.map(([id, label, Icon, keys]) => [id, label, Icon, keys.filter((k) => byKey.has(k))] as const).filter(([, , , k]) => k.length > 0);
  const curGroup = groups.find(([, , , k]) => k.includes(cur))?.[0];
  const [open, setOpen] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem("ms_admin_nav") || "null") || ["sales", "catalog"]; } catch { return ["sales", "catalog"]; } });
  const [q, setQ] = useState("");
  const [closedCur, setClosedCur] = useState(""); // the group of the open page stays open unless you close it yourself
  const shown = (id: string) => (id === curGroup ? closedCur !== id : open.includes(id));
  const sum = (keys: readonly string[]) => keys.reduce((n, k) => n + (badges[k] || 0), 0);
  const badge = (n: number, tone = "bg-accent") => n > 0 && <i className={cn("ms-auto rounded-full px-2 text-xs not-italic text-white", tone)}>{n}</i>;
  const hits = q.trim() ? allowed.filter(([, l]) => A(l).toLowerCase().includes(q.trim().toLowerCase()) || l.toLowerCase().includes(q.trim().toLowerCase())) : null;
  return (<>
    <div className={cn("flex items-center gap-1 px-2 pb-1", mini && "lg:justify-center")}>
      {!mini && <label className="relative flex-1"><Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 opacity-60" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={A("Search…")} className="w-full rounded-lg bg-white/10 py-1.5 pe-2 ps-8 text-sm text-white placeholder:text-white/60 focus:bg-white/20 focus:outline-none" data-testid="nav-search" /></label>}
      <button className="hidden rounded-lg p-1.5 hover:bg-white/10 lg:block" onClick={() => setMini(!mini)} title={A(mini ? "Show menu" : "Small menu")} aria-label={A(mini ? "Show menu" : "Small menu")} data-testid="nav-mini">
        {mini ? <PanelLeftOpen className="size-4 rtl:-scale-x-100" /> : <PanelLeftClose className="size-4 rtl:-scale-x-100" />}</button></div>
    <nav className="grid content-start gap-0.5 overflow-y-auto p-2" onClick={(e) => { if ((e.target as HTMLElement).closest("a")) onGo(); }} data-testid="nav-groups">
      {hits ? hits.map(([k, label, Icon]) => (<a key={k} href={`#${k}`} data-testid={`nav-${k}`} className={cn("flex items-center gap-2.5 rounded-xl px-3 py-2", cur === k ? "bg-white font-bold text-brand-700" : "hover:bg-white/10 hover:text-white")}>
          <Icon className="size-[18px]" />{A(label)}{badge(badges[k] || 0)}</a>))
      : groups.map(([id, label, Icon, keys]) => {
        if (keys.length === 1 && id === "home") { const [k, l, I] = byKey.get(keys[0])!; return (<a key={id} href={`#${k}`} title={mini ? A(l) : undefined} data-testid={`nav-${k}`}
          className={cn("flex items-center gap-2.5 rounded-xl px-3 py-2.5 font-bold", cur === k ? "bg-white text-brand-700" : "text-white hover:bg-white/10", mini && "lg:justify-center lg:px-0")}><I className="size-[18px] shrink-0" /><span className={cn(mini && "lg:hidden")}>{A(l)}</span></a>); }
        const o = shown(id);
        return (<div key={id} data-testid={`nav-group-${id}`}>
          <button type="button" aria-expanded={o} title={mini ? A(label) : undefined} data-testid={`nav-g-${id}`}
            onClick={() => { if (mini) { setMini(false); if (!open.includes(id)) setOpen([...open, id]); return; }
              let next: string[];
              if (id === curGroup) { if (closedCur === id) { setClosedCur(""); next = open.includes(id) ? open : [...open, id]; } else { setClosedCur(id); next = open.filter((x) => x !== id); } }
              else next = open.includes(id) ? open.filter((x) => x !== id) : [...open, id];
              setOpen(next); try { localStorage.setItem("ms_admin_nav", JSON.stringify(next)); } catch { /* blocked */ } }}
            className={cn("flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-start font-bold text-white hover:bg-white/10", keys.includes(cur) && !o && "bg-white/15", mini && "lg:justify-center lg:px-0")}>
            <Icon className="size-[18px] shrink-0" /><span className={cn("flex-1", mini && "lg:hidden")}>{A(label)}</span>
            {!o && badge(sum(keys))}<ChevronDown className={cn("size-4 shrink-0 opacity-70 transition-transform", o && "rotate-180", mini && "lg:hidden")} /></button>
          <div className={cn("grid transition-[grid-template-rows] duration-200", o && !mini ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
            <div className="overflow-hidden"><div className="ms-5 grid gap-0.5 border-s border-white/15 py-1 ps-2">
              {keys.map((k) => { const [, l] = byKey.get(k)!; return (<a key={k} href={`#${k}`} tabIndex={o ? 0 : -1} data-testid={`nav-${k}`} aria-current={cur === k ? "page" : undefined}
                className={cn("flex items-center gap-2 rounded-lg px-3 py-2 text-[0.92rem]", cur === k ? "bg-white font-bold text-brand-700" : "text-brand-100 hover:bg-white/10 hover:text-white")}>
                {A(l)}{badge(badges[k] || 0, k === "offers" ? "bg-bad" : "bg-accent")}</a>); })}</div></div></div>
        </div>);
      })}
    </nav></>);
}
