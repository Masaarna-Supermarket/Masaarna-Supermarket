"use client";
import { parseUntil, untilText } from "@/lib/catalog-model";
import { AlertSettings } from "./order-alerts";
import { useEffect, useState } from "react";
import { Plus, Zap } from "lucide-react";
import { toast } from "sonner";
import { type LiveStaff, useShop } from "@/lib/store";
import { nextStep } from "@/lib/automation";
import { PERMS, type Banner, type Coupon, type Settings, type Staff, type Zone } from "@/lib/types";
import { cn, fmtDate, money, pickT } from "./util";
import { Btn, Fields, Modal, Panel, StatusPill, ST_LABEL, Switch, Table, Tag, useAdmin, useConfirm, useForm, type FieldDef } from "./kit";
import { PERM_LABEL } from "./AdminApp";
import { ExcelBar } from "./excel";
import { SITE_URL } from "./pages-website";
import { BackupsPanel } from "./pages-backup";
import { CollectionsPanel } from "./collections";
import { bannersDef, couponsDef, zonesDef } from "./excel-defs";

// Edit a few settings keys in one form.
function SettingsForm({ defs, title, testid }: { defs: FieldDef[]; title?: string; testid?: string }) {
  const { A } = useAdmin(); const shop = useShop();
  const [v, set] = useForm<Record<string, unknown>>(Object.fromEntries(defs.map((d) => [d.k, (shop.settings as unknown as Record<string, unknown>)[d.k]])));
  return (<Panel title={title}><form data-testid={testid} onSubmit={async (e) => { e.preventDefault();
    if (v.slotEnd != null && Number(v.slotEnd) <= Number(v.slotStart)) return toast.error(A("End must be after start"), { duration: 6000 });
    await shop.saveSettings(v as Partial<Settings>); toast.success(A("Saved")); }}>
    <Fields defs={defs} value={v} onChange={set} /><Btn className="mt-4">{A("Save")}</Btn></form></Panel>);
}
function ItemModal<T extends object>({ item, defs, title, onSave, onClose }: { item: T; defs: FieldDef[]; title: string; onSave: (x: T) => Promise<void>; onClose: () => void }) {
  const { A } = useAdmin(); const [v, set] = useForm<T>(item);
  return (<Modal open onClose={onClose} title={title} footer={<><Btn variant="ghost" onClick={onClose}>{A("Cancel")}</Btn><Btn data-testid="save" onClick={async () => { try { await onSave(v); toast.success(A("Saved")); onClose(); } catch (e) { toast.error(A((e as Error).message), { duration: 6000 }); } }}>{A("Save")}</Btn></>}>
    <Fields defs={defs} value={v as unknown as Record<string, unknown>} onChange={set} /></Modal>);
}

export function Delivery() {
  const { lang, A } = useAdmin(); const shop = useShop(); const [ask, cUi] = useConfirm(); const [edit, setEdit] = useState<Zone | null>(null);
  const defs: FieldDef[] = [{ k: "name", label: "Area name", type: "bi", req: true }, { k: "fee", label: "Delivery fee", type: "number", step: "0.01", min: 0 },
    { k: "freeOver", label: "Free delivery over", type: "number", step: "0.01", min: 0 }, { k: "minOrder", label: "Minimum order", type: "number", step: "0.01", min: 0 }, { k: "active", label: "Active", type: "check" }];
  return (<>
    <div className="mb-3 flex items-center justify-between"><h1 className="text-2xl font-extrabold">{A("Delivery")}</h1><Btn onClick={() => setEdit({ id: "", name: { en: "", ar: "" }, fee: 10, freeOver: 100, minOrder: 30, active: true })}><Plus className="size-4" />{A("Add zone")}</Btn></div>
    <AlertSettings />
    <Panel title="Delivery zones" actions={<ExcelBar def={zonesDef()} rows={shop.zones} testid="xl-zones" />}><Table><thead><tr><th>{A("Area")}</th><th>{A("Fee")}</th><th>{A("Free over")}</th><th>{A("Min order")}</th><th>{A("Active")}</th><th /></tr></thead>
      <tbody>{shop.zones.map((z) => (<tr key={z.id}><td><b>{pickT(lang, z.name)}</b></td><td>{money(z.fee, lang)}</td><td>{money(z.freeOver, lang)}</td><td>{money(z.minOrder, lang)}</td><td>{z.active ? "✓" : "—"}</td>
        <td className="whitespace-nowrap"><Btn variant="link" onClick={() => setEdit(z)}>{A("Edit")}</Btn> · <Btn variant="link" className="text-bad" onClick={async () => { if (await ask("Delete this zone?")) await shop.removeItem("zones", z.id); }}>{A("Delete")}</Btn></td></tr>))}</tbody></Table></Panel>
    <SettingsForm title="Delivery area (circle around the shop)" defs={[{ k: "deliveryRadiusKm", label: "Deliver within (km, 0 = no limit)", type: "number", step: "0.1", min: 0, help: "Customers must pin their door on a map at checkout; farther pins can only choose pickup. The database checks it too." },
      { k: "shopLat", label: "Shop latitude", type: "number", step: "0.0000001", help: "From Google Maps: right-click the shop → the first number." }, { k: "shopLng", label: "Shop longitude", type: "number", step: "0.0000001", help: "The second number." }]} />
    <SettingsForm title="Time slots & pickup" defs={[{ k: "slotStart", label: "First slot starts (hour, 0–23)", type: "number", min: 0 }, { k: "slotEnd", label: "Last slot ends (hour, up to 24)", type: "number", min: 1 },
      { k: "slotHours", label: "Slot length (hours)", type: "number", min: 1 }, { k: "slotCapacity", label: "Max orders per slot", type: "number", min: 1 },
      { k: "sameDayCutoffMins", label: "Minimum minutes before a slot starts", type: "number", min: 0 }, { k: "pickup", label: "Allow pickup from store", type: "check" }]} />
    {edit && <ItemModal item={edit} defs={defs} title={edit.id ? "Edit zone" : "Add zone"} onClose={() => setEdit(null)} onSave={(x) => shop.saveItem("zones", { ...x, fee: +x.fee, freeOver: +x.freeOver, minOrder: +x.minOrder })} />}{cUi}
  </>);
}

export function Automation() {
  const { lang, A } = useAdmin(); const shop = useShop(); const s = shop.settings;
  const open = shop.orders.filter((o) => !["done", "cancelled"].includes(o.status));
  return (<>
    <h1 className="mb-3 text-2xl font-extrabold">{A("Automation")}</h1>
    <Panel title="Real events move the orders (no clicks)">
      <ol className="mb-2 list-decimal ps-6 leading-8" data-testid="event-rules">
        <li>{A("Order placed → Confirmed (after the minutes below)")}</li>
        <li>{A("Phenix invoice number saved on the order → Preparing (later filled by the Phenix sync)")}</li>
        <li>{A("Driver taps “Picked up” on his link → Out for delivery")}</li>
        <li>{A("Driver taps “Delivered”, the order is paid and the Phenix invoice number is entered → Completed")}</li>
        <li>{A("Pickup: paid and the Phenix invoice number is entered → Completed")}</li></ol>
      <p className="text-sm text-muted">{A("The driver link is in each delivery order (Send to driver). It needs no login and only shows that order.")}</p>
    </Panel>
    <SettingsForm title="Event mode" testid="event-form" defs={[{ k: "autoMode", label: "How statuses move", type: "select", options: [["both", "Events + timers as backup (recommended now)"], ["events", "Events only (when Phenix sync + driver links are in use)"]] },
      { k: "driverPhone", label: "Driver WhatsApp number (optional)", help: "Driver links are sent to this number, e.g. +971501234567." }]} />
    <Panel title="Timers (backup)">
      <p className="mb-2 text-muted">{A("Statuses move forward by themselves. Staff can still change any order by hand; automation continues from there.")}</p>
      <ol className="mb-1 list-decimal ps-6 leading-8"><li><b>{A("New")}</b> {lang === "ar" ? "←" : "→"} <b>{A("Confirmed")}</b></li><li><b>{A("Confirmed")}</b> {lang === "ar" ? "←" : "→"} <b>{A("Preparing")}</b></li>
        <li>{A("Preparing → Out for delivery / Ready: when the slot starts")}</li><li><b>{A("Out for delivery")}</b> / <b>{A("Ready for pickup")}</b> {lang === "ar" ? "←" : "→"} <b>{A("Completed")}</b></li></ol>
      <p className="text-sm text-muted">{A("In the live version this runs in the database every minute, even when nobody has the admin open.")}</p>
    </Panel>
    <SettingsForm testid="auto-form" defs={[{ k: "autoStatus", label: "Turn on automatic statuses", type: "check" }, { k: "autoConfirmMins", label: "Received → Confirmed after (minutes)", type: "number", min: 0 },
      { k: "prepLeadMins", label: "Confirmed → Preparing: minutes before the slot", type: "number", min: 0 }, { k: "completeAfterMins", label: "Out for delivery → Completed: minutes after the slot ends", type: "number", min: 0 },
      { k: "pickupCompleteMins", label: "Ready for pickup → Completed: minutes after the slot ends", type: "number", min: 0 }]} />
    <Panel title="Next automatic step" actions={<Btn variant="ghost" data-testid="run-auto" onClick={async () => { const n = await shop.runAutomation(); toast(n ? A(`${n} order(s) moved forward`) : A("No open orders to move.")); }}><Zap className="size-4" />{A("Run now")}</Btn>}>
      {open.length ? <Table><tbody>{open.map((o) => { const n = nextStep(o, s); return (<tr key={o.id}><td className="font-mono font-bold">{o.number}</td><td><StatusPill s={o.status} /></td>
        <td>{n ? <>{lang === "ar" ? "←" : "→"} <b>{A(ST_LABEL[n[0]])}</b></> : "—"}</td><td>{n ? fmtDate(n[1], lang) : ""}</td></tr>); })}</tbody></Table> : <p className="text-muted">{A("No open orders to move.")}</p>}
    </Panel>
  </>);
}

export function Marketing() {
  const { lang, A } = useAdmin(); const shop = useShop(); const [ask, cUi] = useConfirm();
  const [b, setB] = useState<Banner | null>(null);
  const bDefs: FieldDef[] = [{ k: "title", label: "Title", type: "bi", req: true }, { k: "text", label: "Text", type: "bi" }, { k: "cta", label: "Button", type: "bi" },
    { k: "link", label: "Link (e.g. #/c/fresh or #/sale)", help: "c/fruits · sale · p/<product>" }, { k: "emoji", label: "Emoji" }, { k: "color", label: "Background", type: "color" },
    { k: "bgImage", label: "Background picture (optional)", type: "image", help: "Wide picture, about 1600 × 600. Text stays on top with a dark layer." },
    { k: "bgVideo", label: "Background video (optional)", type: "video", help: "YouTube, YouTube Shorts, Vimeo or MP4 link. Plays muted and loops." },
    { k: "fit", label: "Picture size", type: "select", options: [["contain", "Whole picture"], ["cover", "Fill banner (crops)"]] },
    { k: "textOn", label: "Show title & buttons on the picture", type: "check" },
    { k: "sort", label: "Order", type: "number" }, { k: "active", label: "Shown", type: "check" }];
  return (<>
    <h1 className="mb-3 text-2xl font-extrabold">{A("Home lists and coupons")}</h1>
    <CollectionsPanel />
    {shop.banners.some((x) => x.style?.preset === "image" && /supabase\.co\/storage/.test(x.style.image || "")) && <Panel title="Picture banners" actions={<><ExcelBar def={bannersDef()} rows={shop.banners} testid="xl-banners" /><Btn onClick={() => setB({ id: "", title: { en: "", ar: "" }, text: { en: "", ar: "" }, cta: { en: "Shop now", ar: "تسوق الآن" }, link: "", emoji: "🛒", color: "#3c4a2f", sort: 9, active: true })}><Plus className="size-4" />{A("Add banner")}</Btn></>}>
      <p className="mb-2 rounded-xl bg-[#fff4e5] p-3 text-sm">{A("Pictures uploaded here are shown before the other banners. To edit the other banners and the tables:")} <a href="#design" className="font-bold underline">{A("Design on storefront")}</a></p>
      <Table><tbody>{[...shop.banners].sort((x, y) => x.sort - y.sort).map((x) => (<tr key={x.id}><td className="w-14"><span className="grid size-10 place-items-center rounded-lg text-xl" style={{ background: x.color }}>{x.emoji}</span></td>
        <td><b>{pickT(lang, x.title)}</b><br /><small className="text-muted">{pickT(lang, x.text)}</small></td><td>{A(x.active ? "Shown" : "Hidden")}</td>
        <td className="whitespace-nowrap"><Btn variant="link" onClick={() => setB(x)}>{A("Edit")}</Btn> · <Btn variant="link" className="text-bad" onClick={async () => { if (await ask("Delete this banner?")) await shop.removeItem("banners", x.id); }}>{A("Delete")}</Btn></td></tr>))}</tbody></Table></Panel>}
    <CouponsPanel />
    {b && <ItemModal item={{ ...b, bgImage: b.style?.image || "", bgVideo: b.style?.video || "", fit: b.style?.fit || "contain", textOn: b.style?.textOn !== false }} defs={bDefs} title={b.id ? "Edit banner" : "Add banner"} onClose={() => setB(null)} onSave={(x) => {
      const { bgImage, bgVideo, fit, textOn, ...rest } = x; const old = b.style || { preset: "emoji" as const };
      const preset = bgVideo ? "video" : bgImage ? "image" : old.preset === "image" || old.preset === "video" ? "emoji" : old.preset;
      return shop.saveItem("banners", { ...rest, link: rest.link.replace(/^#\//, ""), sort: +rest.sort, style: { ...old, preset, image: bgImage || undefined, video: bgVideo || undefined, fit: fit as "contain" | "cover", textOn } }); }} />}
    {cUi}
  </>);
}

export function Payments() {
  const { A } = useAdmin(); const shop = useShop(); const p = shop.settings.payments;
  const [st, setSt] = useState<{ ziina: boolean; network: boolean; ziinaTest?: boolean; networkSandbox?: boolean } | null | undefined>(undefined);
  const paymentStatus = useShop((x) => x.paymentStatus);
  useEffect(() => { void paymentStatus().then(setSt).catch(() => setSt(null)); }, [paymentStatus]);
  const live = (k: "ziina" | "network") => st === undefined ? "…" : !st ? A("Test version: not connected") : st[k] ? `✓ ${A("Keys set")}${(k === "ziina" ? st.ziinaTest : st.networkSandbox) ? " · " + A("TEST mode") : " · " + A("LIVE")}` : `✗ ${A("No keys yet")}`;
  const rows: [keyof typeof p, string, string, ("ziina" | "network")?][] = [["cod", "Cash / card on delivery", "Works now."],
    ["ziina", "Ziina: cards, Apple Pay, Google Pay", "Ziina merchant account → API token from ziina.com/business/connect → Supabase → Edge Functions → Secrets: ZIINA_API_TOKEN, ZIINA_WEBHOOK_SECRET, ZIINA_TEST=true while testing.", "ziina"],
    ["network", "Network International (N-Genius): Visa, Mastercard, Apple Pay", "Network merchant account (sandbox first) → Service Account API key + Outlet reference → Secrets: NGENIUS_API_KEY, NGENIUS_OUTLET, NGENIUS_BASE (sandbox by default).", "network"],
    ["tabby", "Tabby: pay in 4", "Needs Tabby merchant onboarding + keys (later)."], ["tamara", "Tamara: pay later", "Needs Tamara merchant onboarding + keys (later)."]];
  return (<><h1 className="mb-3 text-2xl font-extrabold">{A("Payment methods")}</h1>
    <Panel>{rows.map(([k, n, note, prov]) => (<label key={k} className="flex items-center justify-between gap-4 border-b border-line py-3.5 last:border-0" data-testid={`pay-${k}`}><span><b>{A(n)}</b><small className="block text-muted">{A(note)}</small>
        {prov && <small className={cn("mt-1 block font-bold", st && st[prov] ? "text-good" : "text-warn")} data-testid={`pay-status-${prov}`}>{live(prov)}</small>}</span>
      {k !== "cod" && !(prov && st && st[prov]) ? <Tag tone="warn">{A("Not connected")}</Tag> : k === "cod" ? <Tag tone="good">{A("Active")}</Tag> : <Switch checked={!!p[k]} label={A(n)} onChange={async (x) => { if (x && prov && st && !st[prov] && !(window.confirm(A("Keys are not set yet. Customers could pick a method that can't take payment. Switch on anyway?")))) return; await shop.saveSettings({ payments: { ...p, [k]: x } }); toast.success(A("Saved")); }} />}</label>))}</Panel>
    <Panel title="How online payment works">
      <ol className="list-decimal ps-6 text-sm leading-7"><li>{A("Customer chooses card at checkout → the order is saved → the bank's secure page opens (we never see card numbers).")}</li>
        <li>{A("The bank confirms → the order is marked Paid automatically (webhook + check when the customer returns).")}</li>
        <li>{A("Delivered + paid → Completed. No staff click.")}</li>
        <li>{A("Webhook address for the provider:")} <code dir="ltr" className="break-all text-xs">https://ekvoiwdrfomvlvljowdr.supabase.co/functions/v1/pay?hook=ziina</code> · <code dir="ltr" className="break-all text-xs">…/pay?hook=network</code></li></ol></Panel></>);
}

export function Content() {
  const { A, lang } = useAdmin(); const shop = useShop();
  const [v, set] = useForm<Record<string, unknown>>({ ...(shop.settings.pages || {}) });
  return (<><h1 className="mb-3 text-2xl font-extrabold">{A("Pages & content")}</h1>
    <p className="mb-3 rounded-xl bg-brand-50 p-3 text-sm">{A("Your text takes the place of the text on the website page. Empty = the page keeps its present text. Terms and Returns get a link in the footer once you write them. Start a line with # to make it a heading.")}</p>
    <Panel><form onSubmit={async (e) => { e.preventDefault(); await shop.saveSettings({ pages: v as Settings["pages"] }); toast.success(A("Saved")); }}>
      <Fields defs={(["about", "terms", "privacy", "returns"] as const).map((k) => ({ k, label: k[0].toUpperCase() + k.slice(1), type: "bitext" as const }))} value={v} onChange={set} />
      <Btn className="mt-4">{A("Save pages")}</Btn></form>
      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 border-t border-line pt-3 text-sm font-bold">{(["about", "terms", "privacy", "returns"] as const).map((k) => <a key={k} href={`${SITE_URL}/${lang === "en" ? "en/" : ""}${k}`} target="_blank" rel="noopener" className="text-brand-700 underline">{A("Open the page")}: {A(k[0].toUpperCase() + k.slice(1))}</a>)}</div></Panel></>);
}

export function Integrations() {
  const { A } = useAdmin();
  const items: [string, string, "good" | "brand" | "warn", string][] = [
    ["WhatsApp (click-to-chat)", "Active", "good", "Customers can send their order on WhatsApp. Add the store WhatsApp number in Settings."],
    ["Supabase database & staff login", "Active", "good", "Central orders, real staff accounts and roles."], ["Website masaarnasupermarket.ae", "Active", "good", "Products, prices, offers, banners and colours from this admin show on the website at once."], ["Ziina / Tabby / Tamara", "Not connected", "brand", "Online payments."],
    ["WhatsApp Business API", "Can be added", "brand", "Automatic order messages (paid per message)."], ["Google Analytics 4 + Merchant feed", "Later", "brand", "Dynamic remarketing package."],
    ["Meta Pixel + Conversions API + catalog", "Can be added", "brand", "Facebook & Instagram dynamic ads, Instagram shopping."], ["AI search, descriptions & translation", "Later", "brand", "Smart search and one-click AR↔EN product text."],
    ["Phenix ERP", "On hold", "warn", "Products, prices, stock and invoices sync. Waiting on Phenix API docs."], ["Talabat", "On hold", "warn", "Catalog, stock and orders sync. Waiting on partner credentials."]];
  return (<><h1 className="mb-1 text-2xl font-extrabold">{A("Integrations")}</h1><p className="mb-3 text-muted">{A("What the shop is connected to now, and what can be added later.")}</p>
    <div className="grid gap-3 md:grid-cols-2">{items.map(([n, st, tone, d]) => (<div key={n} className="flex items-start justify-between gap-3 rounded-2xl bg-white p-4 shadow-card"><div><b>{A(n)}</b><p className="text-sm text-muted">{A(d)}</p></div><Tag tone={tone}>{A(st)}</Tag></div>))}</div></>);
}

export function StaffPage() { const live = useShop((s) => s.live); return live ? <LiveStaffPage /> : <DemoStaffPage />; }

// Live mode: staff are Supabase logins listed in the `staff` table; the database enforces each ticked ability.
function LiveStaffPage() {
  const { A } = useAdmin(); const shop = useShop(); const [ask, cUi] = useConfirm();
  const [list, setList] = useState<LiveStaff[]>([]), [edit, setEdit] = useState<LiveStaff | null>(null), [isNew, setIsNew] = useState(false);
  const load = () => shop.listStaff().then(setList).catch((e) => toast.error(String(e.message || e), { duration: 6000 }));
  const INV: Record<string, string> = { FN_MISSING: "Invite service is not switched on yet. For now add the login in the Supabase dashboard (Authentication → Users → Invite).",
    OWNER_ONLY: "Only the owner can send invites.", NOT_ON_STAFF_LIST: "Save this person first, then send the invite.", BAD_EMAIL: "Check the email address." };
  const [sending, setSending] = useState(false), [saving, setSaving] = useState(false);
  const invite = async (email: string, askFirst = true) => {
    if (sending) return; // one invitation at a time: a second e-mail cancels the first link
    if (askFirst && !(await ask("Send a login invitation email to this person?"))) return;
    setSending(true);
    try { const k = await shop.inviteStaff(email); toast.success(A(k === "reset" ? "They already have a login: a password-reset email was sent." : k === "recent" ? "Invitation already sent a moment ago. Use the newest e-mail." : "Invitation sent. They choose their own password from the email."), { duration: 6000 }); }
    catch (e) { const m = String((e as Error).message || e); toast.error(A(INV[m] || m), { duration: 8000 }); }
    finally { setSending(false); }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps, react-hooks/set-state-in-effect -- load once from the database
  useEffect(() => { void load(); }, []);
  return (<>
    <div className="mb-3 flex items-center justify-between"><h1 className="text-2xl font-extrabold">{A("Staff & permissions")}</h1>
      <Btn data-testid="add-person" onClick={() => { setIsNew(true); setEdit({ email: "", name: "", perms: ["orders.view", "orders.status"], owner: false, active: true }); }}><Plus className="size-4" />{A("Add person")}</Btn></div>
    <p className="mb-3 rounded-xl bg-brand-50 p-3 text-sm">{A("Add a person with their e-mail and abilities. They get an e-mail invitation and choose their own password. Use “Send login invite” to send it again.")}</p>
    <Panel><Table><thead><tr><th>{A("Name")}</th><th>{A("Login e-mail")}</th><th>{A("Abilities")}</th><th>{A("Active")}</th><th /></tr></thead><tbody>
      {list.length === 1 && <tr><td colSpan={5} className="text-center text-muted">{A("Only the owner so far. Press “Add person” to add staff; they get an invitation e-mail.")}</td></tr>}
      {list.map((x) => (<tr key={x.email}><td><b>{x.name}</b></td><td dir="ltr">{x.email}</td><td>{x.owner ? <Tag tone="good">{A("Everything")}</Tag> : x.perms.map((p) => <Tag key={p}>{A(PERM_LABEL[p])}</Tag>)}</td><td>{x.active ? "✓" : "—"}</td>
        <td className="whitespace-nowrap">{!x.owner && <><Btn variant="link" data-testid="invite" onClick={() => invite(x.email)}>{A("Send login invite")}</Btn> · <Btn variant="link" onClick={() => { setIsNew(false); setEdit(x); }}>{A("Edit")}</Btn> · <Btn variant="link" className="text-bad" onClick={async () => { if (await ask("Are you sure?")) { await shop.removeStaff(x.email); void load(); } }}>{A("Delete")}</Btn></>}</td></tr>))}
    </tbody></Table></Panel>
    {edit && <Modal open onClose={() => setEdit(null)} title={isNew ? "Add person" : "Edit person"} footer={<Btn data-testid="save" disabled={saving} onClick={async () => {
      if (saving) return;
      if (!edit.name.trim() || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(edit.email.trim())) return toast.error(A("Name is required"), { duration: 6000 });
      setSaving(true);
      try { await shop.saveStaff({ ...edit, name: edit.name.trim() }); toast.success(A("Saved")); const fresh = isNew && edit.active; const em = edit.email.trim().toLowerCase(); setEdit(null); await load(); if (fresh) await invite(em, false); } catch (e) { toast.error(String((e as Error).message || e), { duration: 6000 }); } finally { setSaving(false); } }}>{A("Save")}</Btn>}>
      <div className="grid gap-3">
        <Fields defs={[{ k: "name", label: "Name", req: true }, { k: "email", label: "Login e-mail", req: true }, { k: "active", label: "Active", type: "check" }]} value={edit as unknown as Record<string, unknown>} onChange={(k, x) => setEdit({ ...edit, [k]: x })} />
        <h4 className="font-bold">{A("What they can do")}</h4>
        <div className="grid gap-2 sm:grid-cols-2">{PERMS.map((k) => (<label key={k} className={cn("flex items-center gap-2 rounded-xl border p-2.5", edit.perms.includes(k) ? "border-brand-600 bg-brand-50" : "border-line")}>
          <input type="checkbox" className="size-[18px] accent-brand-600" checked={edit.perms.includes(k)} onChange={(e) => setEdit({ ...edit, perms: e.target.checked ? [...edit.perms, k] : edit.perms.filter((x) => x !== k) })} />{A(PERM_LABEL[k])}</label>))}</div>
      </div></Modal>}{cUi}
  </>);
}

function DemoStaffPage() {
  const { A } = useAdmin(); const shop = useShop(); const staff = shop.settings.staff || []; const [ask, cUi] = useConfirm();
  const [edit, setEdit] = useState<Staff | null>(null);
  const save = async (list: Staff[]) => { await shop.saveSettings({ staff: list }); };
  return (<>
    <div className="mb-3 flex items-center justify-between"><h1 className="text-2xl font-extrabold">{A("Staff & permissions")}</h1><Btn data-testid="add-person" onClick={() => setEdit({ id: "", name: "", pin: "", perms: ["orders.view", "orders.status"], active: true })}><Plus className="size-4" />{A("Add person")}</Btn></div>
    <p className="mb-3 rounded-xl bg-[#fff4e5] p-3 text-sm">{A("Staff login is a test version: it protects screens, not data. Real accounts arrive with the database (Stage 5).")}</p>
    <Panel><Table><thead><tr><th>{A("Name")}</th><th>{A("Abilities")}</th><th>{A("Active")}</th><th /></tr></thead><tbody>
      <tr><td><b>{A("Owner (PIN in Settings)")}</b></td><td><Tag tone="good">{A("Everything")}</Tag></td><td>✓</td><td /></tr>
      {staff.map((x) => (<tr key={x.id}><td><b>{x.name}</b></td><td>{x.perms.map((p) => <Tag key={p}>{A(PERM_LABEL[p])}</Tag>)}</td><td>{x.active ? "✓" : "—"}</td>
        <td className="whitespace-nowrap"><Btn variant="link" onClick={() => setEdit(x)}>{A("Edit")}</Btn> · <Btn variant="link" className="text-bad" onClick={async () => { if (await ask("Are you sure?")) await save(staff.filter((y) => y.id !== x.id)); }}>{A("Delete")}</Btn></td></tr>))}
    </tbody></Table></Panel>
    {edit && <PersonModal p={edit} onClose={() => setEdit(null)} onSave={async (x) => { const id = x.id || "s" + Date.now().toString(36); await save([...staff.filter((y) => y.id !== id), { ...x, id }]); }} />}{cUi}
  </>);
}
function PersonModal({ p, onSave, onClose }: { p: Staff; onSave: (x: Staff) => Promise<void>; onClose: () => void }) {
  const { A } = useAdmin(); const [v, setV] = useState<Staff>(p);
  return (<Modal open onClose={onClose} title={p.id ? "Edit person" : "Add person"} footer={<Btn data-testid="save" onClick={async () => {
    if (!v.name.trim()) return toast.error(A("Name is required"), { duration: 6000 });
    if (!/^\d{4,8}$/.test(v.pin)) return toast.error(A("PIN (4–8 digits)"), { duration: 6000 });
    await onSave({ ...v, name: v.name.trim() }); toast.success(A("Saved")); onClose(); }}>{A("Save")}</Btn>}>
    <div className="grid gap-3">
      <Fields defs={[{ k: "name", label: "Name", req: true }, { k: "pin", label: "PIN (4–8 digits)" }, { k: "active", label: "Active", type: "check" }]} value={v as unknown as Record<string, unknown>} onChange={(k, x) => setV({ ...v, [k]: x })} />
      <h4 className="font-bold">{A("What they can do")}</h4>
      <div className="grid gap-2 sm:grid-cols-2">{PERMS.map((k) => (<label key={k} className={cn("flex items-center gap-2 rounded-xl border p-2.5", v.perms.includes(k) ? "border-brand-600 bg-brand-50" : "border-line")}>
        <input type="checkbox" className="size-[18px] accent-brand-600" checked={v.perms.includes(k)} onChange={(e) => setV({ ...v, perms: e.target.checked ? [...v.perms, k] : v.perms.filter((x) => x !== k) })} />{A(PERM_LABEL[k])}</label>))}</div>
    </div></Modal>);
}

export function SettingsPage() {
  const [busy, setBusy] = useState<string | null>(null);
  const { A, can } = useAdmin(); const shop = useShop(); const [ask, cUi] = useConfirm();
  return (<><h1 className="mb-3 text-2xl font-extrabold">{A("Settings")}</h1>
    <SettingsForm title="Store" testid="set-store" defs={[{ k: "storeName", label: "Store name", type: "bi" }, { k: "address", label: "Address", type: "bi" }, { k: "hours", label: "Opening hours", type: "bi" },
      { k: "phone", label: "Phone" }, { k: "whatsapp", label: "WhatsApp number (e.g. 0501234567)", help: 'Used for "Send order on WhatsApp".' }, { k: "email", label: "Email", type: "email" }]} />
    <SettingsForm title="Links & social" defs={[{ k: "mapUrl", label: "Map link" }, { k: "talabatUrl", label: "Talabat link" }, { k: "instagram", label: "Instagram link" }, { k: "tiktok", label: "TikTok link" },
      { k: "whatsappCommunity", label: "WhatsApp community link" }, { k: "googleReview", label: "Google review link" }]} />
    <SettingsForm title="Order rules" defs={[{ k: "trn", label: "TRN (empty = not VAT-registered: no VAT charged, plain invoices)" }, { k: "vatRate", label: "VAT % (prices include VAT)", type: "number", step: "0.01" }, { k: "lowStock", label: "Low-stock alert at", type: "number" }, { k: "stockBuffer", label: "Keep back from website per item (Phenix sync safety margin)", type: "number" },
      { k: "phoneCountry", label: "Default phone country code", type: "select", options: [["+971", "🇦🇪 +971"], ["+966", "🇸🇦 +966"], ["+968", "🇴🇲 +968"], ["+974", "🇶🇦 +974"], ["+973", "🇧🇭 +973"], ["+965", "🇰🇼 +965"]] },
      { k: "defaultLang", label: "Default shop language", type: "select", options: [["ar", "Arabic"], ["en", "English"]] }, { k: "storeOpen", label: "Store open for online orders", type: "check" },
      ...(shop.live ? [] : [{ k: "adminPin", label: "Admin PIN (test version only)", help: "Replaced by real staff login in Stage 5." }])]} />
    {can("staff.manage") && <BackupsPanel />}
    {shop.live ? <details className="mb-5 rounded-2xl bg-white p-4 shadow-card"><summary className="cursor-pointer font-extrabold">{A("Advanced (owner)")}</summary>
      <p className="my-3 text-sm">{A("Add products from the built-in list that are missing in the database. Existing products, prices and stock are never changed.")}</p>
      <Btn variant="ghost" data-testid="upload-cat" disabled={busy !== null} onClick={async () => { if (!(await ask("Add missing built-in products? Existing ones are not changed."))) return;
        try { setBusy("0%"); await shop.uploadCatalogue((d, a) => setBusy(Math.round((d / a) * 100) + "%")); toast.success(A("Done")); } catch (e) { toast.error(String((e as Error).message || e), { duration: 6000 }); } finally { setBusy(null); } }}>{busy ?? A("Add missing products")}</Btn></details>
    : <Panel title="Test data" className="border border-[#f3c7c3]"><p className="mb-3">{A("Reload the demo products and settings.")} {A("Orders are kept.")}</p>
      <Btn variant="danger" onClick={async () => { if (await ask("Reload demo products, categories, banners, zones, coupons and settings?")) { shop.resetDemo(true); toast.success(A("Demo reloaded")); } }}>{A("Reset demo catalogue")}</Btn></Panel>}{cUi}</>);
}

type CouponForm = Coupon & { _old?: string; untilTxt: string; show: boolean; note: { ar: string; en: string } };
/** discount codes (Marketing page and Offers > Coupons) */
export function CouponsPanel() {
  const { lang, A } = useAdmin(); const shop = useShop(); const [ask, cUi] = useConfirm(); const [c, setC] = useState<CouponForm | null>(null), [now] = useState(() => Date.now());
  const cDefs: FieldDef[] = [{ k: "code", label: "Code", req: true }, { k: "type", label: "Type", type: "select", options: [["percent", "% off"], ["fixed", "AED off"], ["freeDelivery", "Free delivery"]] },
    { k: "value", label: "Value", type: "number", step: "0.01", min: 0 }, { k: "minSubtotal", label: "Minimum subtotal", type: "number", step: "0.01", min: 0 }, { k: "untilTxt", label: "Last day (empty = no end)", type: "date" }, { k: "note", label: "Short text for customers (optional)", type: "bi" }, { k: "show", label: "Show it to customers in the basket", type: "check" }, { k: "active", label: "Active", type: "check" }];
  return (<>
    <Panel title="Coupons" actions={<><ExcelBar def={couponsDef()} rows={shop.coupons} testid="xl-coupons" /><Btn onClick={() => setC({ code: "", type: "percent", value: 10, minSubtotal: 0, active: true, untilTxt: "", show: true, note: { ar: "", en: "" } })}><Plus className="size-4" />{A("Add coupon")}</Btn></>}>
      <p className="mb-2 text-sm text-muted">{A("Products on offer never count for a discount code. Free delivery looks at the whole basket.")}</p>
      <Table><thead><tr><th>{A("Code")}</th><th>{A("Type")}</th><th>{A("Value")}</th><th>{A("Min. subtotal")}</th><th>{A("Used")}</th><th>{A("Ends")}</th><th>{A("In the basket")}</th><th>{A("Active")}</th><th /></tr></thead>
        <tbody>{shop.coupons.map((x) => (<tr key={x.code}><td className="font-mono font-bold">{x.code}</td><td>{A({ percent: "% off", fixed: "AED off", freeDelivery: "Free delivery" }[x.type])}</td>
          <td>{x.type === "percent" ? `${x.value}%` : x.type === "fixed" ? money(x.value, lang) : "—"}</td><td>{money(x.minSubtotal, lang)}</td><td>{shop.orders.filter((o) => o.coupon === x.code).length}</td><td>{x.until ? <span className={x.until < now ? "font-bold text-bad" : ""}>{untilText(x.until).slice(0, 10)}</span> : "—"}</td><td>{x.hidden ? A("Hidden") : A("Shown")}</td><td>{x.active ? "✓" : "—"}</td>
          <td className="whitespace-nowrap"><Btn variant="link" onClick={() => setC({ ...x, _old: x.code, untilTxt: x.until ? untilText(x.until).slice(0, 10) : "", show: !x.hidden, note: x.note || { ar: "", en: "" } })}>{A("Edit")}</Btn> · <Btn variant="link" className="text-bad" onClick={async () => { if (await ask("Delete this coupon?")) await shop.removeItem("coupons", x.code); }}>{A("Delete")}</Btn></td></tr>))}</tbody></Table></Panel>
    {c && <ItemModal item={c} defs={cDefs} title={c._old ? "Edit coupon" : "Add coupon"} onClose={() => setC(null)} onSave={async (x) => {
      const code = x.code.toUpperCase().replace(/\s/g, ""); if (!code) throw new Error("Code required");
      if (x.type === "percent" && (x.value <= 0 || x.value > 100)) throw new Error("Percent must be 1–100");
      if (c._old && c._old !== code) await shop.removeItem("coupons", c._old);
      const { _old, untilTxt, show, note, ...rest } = x; void _old; delete rest.until; delete rest.hidden; await shop.saveItem("coupons", { ...rest, ...(untilTxt ? { until: parseUntil(untilTxt) } : {}), ...(show ? {} : { hidden: true }), ...(note.ar || note.en ? { note } : {}), code, value: +x.value, minSubtotal: +x.minSubtotal }); }} />}
    {cUi}
  </>);
}
