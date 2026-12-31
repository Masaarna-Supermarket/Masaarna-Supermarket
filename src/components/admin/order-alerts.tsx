"use client";
// New-order alerts (D-60). Three layers, so an order is never missed:
//  1. Admin open on any screen: checks every 15 s, rings until someone opens the order, banner + tab title.
//  2. Browser notification when the admin tab is in the background.
//  3. Phone / PC push even when the admin is closed: needs the server function "order-alert" (supabase/functions/order-alert).
import { useEffect, useRef, useState } from "react";
import { create } from "zustand";
import { BellRing, BellOff, Volume2, Smartphone, MonitorSmartphone, Sun } from "lucide-react";
import { toast } from "sonner";
import { getSb, isLive, useShop } from "@/lib/store";
import { asset, cn, money } from "@/lib/util";
import { Btn, Panel, Switch, Tag, useAdmin } from "./kit";

const LS = { get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* blocked */ } } };
const DAY = 864e5;
type S = { seen: string[]; sound: boolean; awake: boolean; blocked: boolean; push: "unknown" | "setup" | "off" | "on" | "no"; set: (p: Partial<S>) => void; ack: (ids: string[]) => void };
export const useAlerts = create<S>((set, get) => ({
  seen: JSON.parse(LS.get("ms_seen_orders") || "[]"), sound: LS.get("ms_order_sound") !== "0", awake: LS.get("ms_order_awake") === "1", blocked: false, push: "unknown",
  set: (p) => { set(p); if (p.sound !== undefined) LS.set("ms_order_sound", p.sound ? "1" : "0"); if (p.awake !== undefined) LS.set("ms_order_awake", p.awake ? "1" : "0"); },
  ack: (ids) => { const seen = [...new Set([...ids, ...get().seen])].slice(0, 400); set({ seen }); LS.set("ms_seen_orders", JSON.stringify(seen)); },
}));
/** new orders of the last day that nobody opened on this device */
export const useWaiting = () => { const orders = useShop((s) => s.orders), seen = useAlerts((s) => s.seen); const [t0] = useState(() => Date.now()); return orders.filter((o) => o.status === "new" && t0 - o.createdAt < DAY && !seen.includes(o.id)); };

// ---- sound: a two-tone shop bell, made in the browser (no file) ----
let ac: AudioContext | null = null;
const audio = () => { try { ac = ac || new AudioContext(); } catch { /* no sound on this device */ } return ac; };
export function ring() {
  const c = audio(); if (!c) return false; if (c.state === "suspended") void c.resume();
  if (c.state !== "running") return false;
  [[0, 880], [0.18, 1174.7], [0.55, 880], [0.73, 1174.7]].forEach(([t, f]) => { const o = c.createOscillator(), g = c.createGain(), at = c.currentTime + t; o.type = "triangle"; o.frequency.value = f; g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.5, at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.45); o.connect(g).connect(c.destination); o.start(at); o.stop(at + 0.5); });
  return true;
}
const swReg = () => ("serviceWorker" in navigator ? navigator.serviceWorker.register(asset("admin-sw.js"), { scope: asset("") }).then(() => navigator.serviceWorker.ready).catch(() => null) : Promise.resolve(null));
async function popup(title: string, body: string, tag: string, lang: string) {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const opt = { body, tag, icon: asset("img/logo-192.png"), badge: asset("img/logo-192.png"), requireInteraction: true, dir: lang === "ar" ? "rtl" : "ltr", data: { url: asset(`${lang}/admin/#orders`) } } as NotificationOptions;
  const r = await swReg(); if (r) return void r.showNotification(title, opt).catch(() => {});
  try { new Notification(title, opt); } catch { /* phones need the service worker */ }
}

/** runs once in the signed-in admin; draws the banner when an order is waiting */
export function OrderAlerts() {
  const { lang, A, can } = useAdmin(); const ok = can("orders.view"); const waiting = useWaiting(); const { sound, awake, blocked, ack, set } = useAlerts();
  const told = useRef<Set<string>>(new Set()), n = waiting.length, title = useRef("");
  useEffect(() => { if (!ok) return; const go = () => void useShop.getState().refreshOrders(); const id = setInterval(go, 15000), v = () => { if (!document.hidden) go(); }; document.addEventListener("visibilitychange", v); return () => { clearInterval(id); document.removeEventListener("visibilitychange", v); }; }, [ok]);
  // browsers allow sound only after the first press on the page
  useEffect(() => { const f = () => { const c = audio(); if (c) void c.resume().then(() => set({ blocked: false })); }; addEventListener("pointerdown", f); return () => removeEventListener("pointerdown", f); }, [set]);
  useEffect(() => { for (const o of waiting) if (!told.current.has(o.id)) { told.current.add(o.id); void popup(`${A("New order")} ${o.number}`, `${money(o.total, lang)} · ${o.customer.name} · ${o.method === "pickup" ? A("Pickup") : o.address?.building || A("Delivery")}`, o.number, lang); } });
  useEffect(() => { if (!n || !sound || !ok) return; const f = () => { if (!ring()) set({ blocked: true }); }; f(); const id = setInterval(f, 7000); return () => clearInterval(id); }, [n, sound, ok, set]);
  useEffect(() => { if (!n) return; title.current = document.title; let x = false; const t = `(${n}) ${A("New order")}`; document.title = t; const id = setInterval(() => { x = !x; document.title = x ? title.current : t; }, 1500); return () => { clearInterval(id); document.title = title.current; }; }, [n, A]);
  useEffect(() => { if (!awake || !("wakeLock" in navigator)) return; let l: WakeLockSentinel | null = null; const f = () => { if (!document.hidden) navigator.wakeLock.request("screen").then((x) => { l = x; }).catch(() => {}); }; f(); document.addEventListener("visibilitychange", f); return () => { document.removeEventListener("visibilitychange", f); void l?.release(); }; }, [awake]);
  // the installed admin opens on the orders page
  useEffect(() => { const l = document.querySelector<HTMLLinkElement>('link[rel="manifest"]'); if (l) l.href = asset(`admin-${lang}.webmanifest`); }, [lang]);
  if (!ok || !n) return null; const o = waiting[0];
  return (<div role="alert" data-testid="order-alert" className="sticky top-[58px] z-20 flex flex-wrap items-center gap-3 bg-[#f6de82] px-4 py-3 text-ink shadow-lg">
    <BellRing className="size-6 shrink-0 animate-bounce" /><b className="min-w-40 flex-1 text-lg leading-snug">{n > 1 ? `${n} ${A("new orders waiting")}` : `${A("New order")} ${o.number}`}<small className="block text-sm font-semibold">{o.customer.name} · {money(o.total, lang)}{blocked && sound ? ` · ${A("Press anywhere to turn the sound on")}` : ""}</small></b>
    <Btn className="min-h-11 px-6 text-base" data-testid="alert-open" onClick={() => { ack([o.id]); location.hash = "orders"; dispatchEvent(new CustomEvent("ms-open-order", { detail: o.id })); }}>{A("Open the order")}</Btn>
    <Btn variant="ghost" className="min-h-11" data-testid="alert-stop" onClick={() => ack(waiting.map((x) => x.id))}><BellOff className="size-4" />{A("Stop the bell")}</Btn></div>);
}

// ---- phone push ----
const b64 = (s: string) => { const p = (s + "=".repeat((4 - (s.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/"); return Uint8Array.from(atob(p), (c) => c.charCodeAt(0)); };
const fn = async (body: object) => { const sb = getSb(); if (!sb) throw new Error("NOT_LIVE"); const { data, error } = await sb.functions.invoke("order-alert", { body }); if (error) throw error; return data as { key?: string; sent?: number }; };
const iosBrowser = () => /iPhone|iPad/.test(navigator.userAgent) && !matchMedia("(display-mode: standalone)").matches;

export function AlertSettings() {
  const { lang, A } = useAdmin(); const { sound, awake, push, set } = useAlerts(); const [perm, setPerm] = useState<string>(() => (typeof Notification === "undefined" ? "none" : Notification.permission)), [busy, setBusy] = useState(false);
  useEffect(() => { let off = false; (async () => {
    if (!isLive()) return set({ push: "setup" }); if (!("PushManager" in window)) return set({ push: "no" });
    try { await fn({ action: "key" }); } catch { if (!off) set({ push: "setup" }); return; }
    const r = await swReg(); const s = await r?.pushManager.getSubscription(); if (!off) set({ push: s ? "on" : "off" });
  })(); return () => { off = true; }; }, [set]);
  const allow = async () => { const p = await Notification.requestPermission(); setPerm(p); if (p === "denied") toast.error(A("Notifications are blocked. Open the lock icon next to the address and allow them."), { duration: 8000 }); return p === "granted"; };
  const turnOn = async () => { setBusy(true); try { if (!(await allow())) return; const { key } = await fn({ action: "key" }), r = await swReg(); if (!r || !key) throw new Error("NO_KEY");
      const s = (await r.pushManager.getSubscription()) || (await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(key) }));
      await fn({ action: "subscribe", sub: s.toJSON(), lang }); await fn({ action: "test", endpoint: s.endpoint, lang }); set({ push: "on" }); toast.success(A("Done. A test notification is on its way.")); } catch (e) { toast.error(String((e as Error).message || e), { duration: 8000 }); } finally { setBusy(false); } };
  const turnOff = async () => { setBusy(true); try { const r = await swReg(), s = await r?.pushManager.getSubscription(); if (s) { await fn({ action: "unsubscribe", endpoint: s.endpoint }); await s.unsubscribe(); } set({ push: "off" }); } catch (e) { toast.error(String((e as Error).message || e)); } finally { setBusy(false); } };
  const row = (Icon: React.ElementType, t: string, d: string, right: React.ReactNode) => (<div className="flex flex-wrap items-center gap-3 border-b border-line py-3 last:border-0"><Icon className="size-6 shrink-0 text-brand-600" /><div className="min-w-48 flex-1"><b>{A(t)}</b><small className="block text-muted">{A(d)}</small></div><span className="flex items-center gap-2">{right}</span></div>);
  return (<Panel title="New order alerts" className="scroll-mt-20"><div data-testid="alert-settings">
    <p className="mb-1 text-sm text-muted">{A("These choices are for this device only. Set them on every phone and computer that receives orders.")}</p>
    {row(Volume2, "Bell in the admin", "Rings every few seconds until someone opens the order. The admin must be open.", <><Btn variant="ghost" onClick={() => { audio()?.resume().then(() => ring()); }} data-testid="alert-test">{A("Test the bell")}</Btn><Switch checked={sound} onChange={(v) => set({ sound: v })} label={A("Bell in the admin")} /></>)}
    {row(MonitorSmartphone, "Notification on this computer", "Shows on top of other windows while the admin is open in the background.", perm === "granted" ? <Tag tone="good">{A("On")}</Tag> : perm === "none" ? <Tag tone="warn">{A("Not supported here")}</Tag> : <Btn onClick={() => void allow()} data-testid="alert-allow">{A("Allow")}</Btn>)}
    {row(Smartphone, "Notification on the phone, even when the admin is closed", push === "setup" ? "Needs one setup step on the server first." : iosBrowser() ? "iPhone: press Share, then Add to Home Screen, open Masaarna from the new icon and turn this on there." : "The best choice for the owner and the driver manager. Works with the screen locked.",
      push === "on" ? <><Btn variant="ghost" disabled={busy} onClick={() => void turnOn()} data-testid="push-test">{A("Send a test")}</Btn><Btn variant="link" className="text-bad" disabled={busy} onClick={() => void turnOff()}>{A("Turn off")}</Btn></> : push === "off" ? <Btn disabled={busy || iosBrowser()} onClick={() => void turnOn()} data-testid="push-on">{A("Turn on")}</Btn> : <Tag tone="warn">{A(push === "no" ? (iosBrowser() ? "Add to Home Screen first" : "Not supported here") : push === "setup" ? "Not ready yet" : "…")}</Tag>)}
    {row(Sun, "Keep this screen on", "For a tablet or computer that stays at the counter.", <Switch checked={awake} onChange={(v) => set({ awake: v })} label={A("Keep this screen on")} />)}
  </div></Panel>);
}
/** bell in the top bar */
export function AlertBell() { const { A, can } = useAdmin(); const n = useWaiting().length, sound = useAlerts((s) => s.sound); if (!can("orders.view")) return null;
  return (<a href="#orders" aria-label={A("New order alerts")} data-testid="alert-bell" className={cn("relative grid size-10 place-items-center rounded-full border-[1.5px] border-line", n > 0 && "border-transparent bg-[#f6de82]")}>{sound ? <BellRing className="size-5" /> : <BellOff className="size-5 text-muted" />}{n > 0 && <i className="absolute -end-1 -top-1 min-w-5 rounded-full bg-bad px-1 text-center text-xs font-bold not-italic text-white">{n}</i>}</a>); }
