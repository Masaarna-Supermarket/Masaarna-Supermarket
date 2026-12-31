"use client";
// Shop data in one place (Zustand). Two backends, same actions:
//  • DEMO (default): data lives in this browser (localStorage), seeded from the Talabat Excel catalogue.
//  • LIVE: set NEXT_PUBLIC_SUPABASE_URL + NEXT_PUBLIC_SUPABASE_ANON_KEY → Supabase (supabase/schema.sql). Stage 5.
// Prices, stock and slot capacity are re-checked when an order is placed (in the database when live).
import { create } from "zustand";
import type { SupabaseClient } from "@supabase/supabase-js";
import { PERMS, type Banner, type Category, type Coupon, type Feature, type Batch, type StaffConfig, type LogItem, type Order, type OrderStatus, type Perm, type Product, type Settings, type Zone } from "./types";
export type LiveStaff = { email: string; name: string; perms: Perm[]; owner: boolean; active: boolean };
import { distanceKm, radiusKm, shopPos } from "./util";
import { DEMO_VERSION, demoBanners, demoCategories, demoCoupons, demoProducts, demoSettings, demoZones } from "./demo";
import { advance, applyEvents } from "./automation";

type Kinds = { products: Product; categories: Category; banners: Banner; zones: Zone; coupons: Coupon; features: Feature; batches: Batch; staff_config: StaffConfig };
export type Kind = keyof Kinds;
const KINDS: Kind[] = ["products", "categories", "banners", "zones", "coupons", "features", "batches", "staff_config"];
const OPTIONAL: Kind[] = ["features", "batches", "staff_config"];
const STAFF_ONLY: Kind[] = ["batches", "staff_config"]; // never even asked for by customers' browsers (loaded after staff sign-in) // new tables: a missing table must not drop the shop to demo mode
const keyOf = (k: Kind) => (k === "coupons" ? "code" : "id");

let writing = 0; // order updates on their way to the database
export type OrderDraft = Omit<Order, "id" | "number" | "createdAt" | "status" | "history" | "lines"> & {
  lines: { id: string; variant: string | null; qty: number }[];
};

type State = {
  ready: boolean; live: boolean;
  products: Product[]; categories: Category[]; banners: Banner[]; zones: Zone[]; coupons: Coupon[]; features: Feature[]; batches: Batch[]; staff_config: StaffConfig[];
  settings: Settings; orders: Order[]; log: LogItem[];
  init: () => Promise<void>;
  reload: () => void;
  saveItem: <K extends Kind>(kind: K, item: Kinds[K]) => Promise<void>;
  removeItem: (kind: Kind, id: string) => Promise<void>;
  saveMany: <K extends Kind>(kind: K, items: Kinds[K][], onStep?: (done: number) => void) => Promise<void>;
  saveSettings: (patch: Partial<Settings>) => Promise<void>;
  placeOrder: (d: OrderDraft) => Promise<Order>;
  updateOrder: (id: string, patch: Partial<Order>, note?: string) => Promise<void>;
  refreshOrders: () => Promise<void>;
  runAutomation: () => Promise<number>;
  trackOrder: (number: string, phone: string) => Promise<Order | null>;
  resetDemo: (keepOrders?: boolean) => void;
  addLog: (action: string, detail: string) => void;
  // live mode (Supabase): real staff accounts, data protected by Row Level Security
  refreshProducts: (ids: string[]) => Promise<void>;
  markMissing: (orderId: string, lineIndex: number) => Promise<void>;
  staffSignIn: (email: string, password: string) => Promise<{ name: string; perms: Perm[] } | string>;
  staffSignOut: () => Promise<void>;
  setPassword: (password: string) => Promise<{ error?: string; email?: string }>;
  sendPasswordLink: (email: string) => Promise<string | null>;
  loadStaffData: () => Promise<void>;
  listStaff: () => Promise<LiveStaff[]>;
  saveStaff: (s: LiveStaff) => Promise<void>;
  removeStaff: (email: string) => Promise<void>;
  inviteStaff: (email: string) => Promise<"invite" | "reset" | "recent">;
  driverOrder: (id: string, token: string) => Promise<DriverView | null>;
  startPayment: (orderId: string, provider: "ziina" | "network") => Promise<string>;
  checkPayment: (orderId: string) => Promise<boolean>;
  paymentStatus: () => Promise<{ ziina: boolean; network: boolean; ziinaTest?: boolean; networkSandbox?: boolean } | null>;
  driverAction: (id: string, token: string, action: "picked" | "delivered", cash?: number | null) => Promise<DriverView>;
  uploadCatalogue: (onStep?: (done: number, all: number) => void) => Promise<number>;
  listBackups: () => Promise<BackupInfo[]>;
  backupNow: () => Promise<void>;
  backupData: (id: number) => Promise<Snapshot>;
  restoreBackup: (id: number, tables: BackupTable[]) => Promise<void>;
};

const ls = {
  get<T>(k: string, d: T): T { try { const v = localStorage.getItem("ms_" + k); return v ? (JSON.parse(v) as T) : d; } catch { return d; } },
  set(k: string, v: unknown) { try { localStorage.setItem("ms_" + k, JSON.stringify(v)); } catch (e) { console.warn("storage blocked/full", e); } },
};
export type BackupTable = "products" | "categories" | "features" | "batches" | "banners" | "zones" | "coupons" | "settings" | "orders";
export type BackupInfo = { id: number; at: string; kind: "daily" | "manual" | "pre-restore"; counts: Partial<Record<BackupTable, number>>; bytes: number };
export type Snapshot = { version: number; at: number; products: { id: string; data: Product }[]; categories: { id: string; data: Category }[]; features?: { id: string; data: Feature }[]; batches?: { id: string; data: Batch }[]; staff_config?: { id: string; data: StaffConfig }[]; banners: { id: string; data: Banner }[];
  zones: { id: string; data: Zone }[]; coupons: { code: string; data: Coupon }[]; settings: Settings; orders: { id: string; data: Order }[]; staff?: unknown[] };
const localSnapshot = (): Snapshot => { const l = fromLocal(); return { version: 1, at: Date.now(), products: l.products.map((d) => ({ id: d.id, data: d })), categories: l.categories.map((d) => ({ id: d.id, data: d })), features: l.features.map((d) => ({ id: d.id, data: d })), batches: l.batches.map((d) => ({ id: d.id, data: d })), staff_config: l.staff_config.map((d) => ({ id: d.id, data: d })),
  banners: l.banners.map((d) => ({ id: d.id, data: d })), zones: l.zones.map((d) => ({ id: d.id, data: d })), coupons: l.coupons.map((d) => ({ code: d.code, data: d })), settings: l.settings, orders: l.orders.map((d) => ({ id: d.id, data: d })) }; };
export type DriverView = Pick<Order, "id" | "number" | "status" | "method" | "address" | "slot" | "lines" | "total" | "payment" | "paid" | "pickedAt" | "deliveredAt" | "lang"> & { customer: { name: string; phone: string } };
const toDriverView = (o: Order): DriverView => ({ id: o.id, number: o.number, status: o.status, method: o.method, address: o.address, slot: o.slot, lines: o.lines, total: o.total, payment: o.payment, paid: o.paid, pickedAt: o.pickedAt, deliveredAt: o.deliveredAt, lang: o.lang, customer: { name: o.customer.name, phone: o.customer.phone } });
/** Supabase answers at most 1,000 rows at a time, so long lists are read page by page. */
async function allRows(k: Kind): Promise<{ data: { data: object; id?: string; code?: string }[]; error: { message: string } | null }> {
  const out: { data: object; id?: string; code?: string }[] = [];
  for (let from = 0; ; from += 1000) { const { data, error } = await sb!.from(k).select("*").order(keyOf(k)).range(from, from + 999); if (error) return { data: [], error }; out.push(...data); if (data.length < 1000) return { data: out, error: null }; }
}
const newToken = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
const phoneKey = (s: string) => String(s || "").replace(/\D/g, "").slice(-9);
let sb: SupabaseClient | null = null;

function seedDemo(keepOrders: boolean) {
  ls.set("products", demoProducts); ls.set("categories", demoCategories); ls.set("banners", demoBanners);
  ls.set("zones", demoZones); ls.set("coupons", demoCoupons); ls.set("settings", demoSettings);
  if (!keepOrders) { ls.set("orders", []); ls.set("log", []); }
  ls.set("seeded", DEMO_VERSION);
}
const fromLocal = () => ({
  products: ls.get<Product[]>("products", demoProducts), categories: ls.get<Category[]>("categories", demoCategories),
  banners: ls.get<Banner[]>("banners", demoBanners), zones: ls.get<Zone[]>("zones", demoZones), coupons: ls.get<Coupon[]>("coupons", demoCoupons), features: ls.get<Feature[]>("features", []), batches: ls.get<Batch[]>("batches", []), staff_config: ls.get<StaffConfig[]>("staff_config", []),
  settings: { ...demoSettings, ...ls.get<Partial<Settings>>("settings", {}) }, orders: ls.get<Order[]>("orders", []), log: ls.get<LogItem[]>("log", []),
});

export const useShop = create<State>((set, get) => ({
  ready: false, live: false,
  // Server render / first paint uses the built-in catalogue, so pages are complete for search engines.
  products: demoProducts, categories: demoCategories, banners: demoBanners, zones: demoZones, coupons: demoCoupons, features: [], batches: [], staff_config: [],
  settings: demoSettings, orders: [], log: [],

  async init() {
    if (get().ready) return;
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (url && key) {
      try {
        const { createClient } = await import("@supabase/supabase-js");
        sb = createClient(url, key);
        const next: Partial<State> = {};
        const staffIn = !!(await sb.auth.getSession()).data.session;
        for (const k of KINDS) {
          if (STAFF_ONLY.includes(k) && !staffIn) { (next as Record<string, unknown>)[k] = []; continue; }
          const { data, error } = await allRows(k);
          if (error) { if (OPTIONAL.includes(k)) { (next as Record<string, unknown>)[k] = []; continue; } throw error; }
          (next as Record<string, unknown>)[k] = data.map((r: { data: object; id?: string; code?: string }) => ({ ...r.data, [keyOf(k)]: r[keyOf(k) as "id"] }));
        }
        const s = await sb.from("settings").select("data").eq("id", 1).maybeSingle();
        next.settings = { ...demoSettings, ...(s.data?.data || {}) };
        set({ ...next, live: true, ready: true });
        return;
      } catch (e) { console.error("Supabase failed, using demo mode", e); sb = null; }
    }
    if (ls.get<number>("seeded", 0) !== DEMO_VERSION) seedDemo(false);
    set({ ...fromLocal(), ready: true });
    // one-off fixes for browsers seeded before 27 Nov 2026 (keeps their test orders and design)
    { const cur = get().settings, fix: Partial<Settings> = {};
      if (!cur.whatsapp) fix.whatsapp = demoSettings.whatsapp;
      if (cur.googleReview === "https://www.google.com/search?q=masaarna+supermarket+sharjah+reviews") fix.googleReview = demoSettings.googleReview;
      if (cur.hours?.en === "Daily 7:00 AM – 1:00 AM") Object.assign(fix, { hours: demoSettings.hours, slotStart: 10, slotEnd: 24 });
      if (Object.keys(fix).length) { set({ settings: { ...cur, ...fix } }); ls.set("settings", { ...cur, ...fix }); } }
    addEventListener("storage", (e) => { if (e.key?.startsWith("ms_") && !e.key.startsWith("ms_cart")) get().reload(); });
  },
  reload() { if (!sb) set(fromLocal()); },

  async saveItem(kind, item) {
    const k = keyOf(kind) as keyof typeof item;
    const it = item as unknown as Record<string, string>;
    if (!it[k as string]) it[k as string] = kind[0] + Date.now().toString(36);
    const list = [...(get()[kind] as Kinds[typeof kind][])];
    const i = list.findIndex((x) => (x as unknown as Record<string, string>)[k as string] === it[k as string]);
    if (i >= 0) list[i] = item; else list.push(item);
    set({ [kind]: list } as Partial<State>);
    if (sb) { const { error } = await sb.from(kind).upsert({ [keyOf(kind)]: it[k as string], data: item }); if (error) throw error; }
    else ls.set(kind, list);
    get().addLog(`${kind}.save`, it[k as string]);
  },
  async saveMany(kind, items, onStep) {
    const k = keyOf(kind), id = (x: unknown) => (x as Record<string, string>)[k];
    for (let i = 0; i < items.length; i += 100) {
      const part = items.slice(i, i + 100);
      if (sb) { const { data, error } = await sb.from(kind).upsert(part.map((d) => ({ [k]: id(d), data: d }))).select(k); if (error) throw new Error(error.message); if ((data?.length || 0) !== part.length) throw new Error("Not allowed to change this list"); }
      const next = new Map((get()[kind] as unknown[]).map((x) => [id(x), x])); for (const d of part) next.set(id(d), d);
      set({ [kind]: [...next.values()] } as Partial<State>); onStep?.(Math.min(i + 100, items.length));
    }
    if (!sb) ls.set(kind, get()[kind]);
    get().addLog(`${kind}.bulk`, `${items.length}`);
  },
  async removeItem(kind, id) {
    const k = keyOf(kind);
    const list = (get()[kind] as unknown as Record<string, string>[]).filter((x) => x[k] !== id);
    set({ [kind]: list } as Partial<State>);
    if (sb) { const { error } = await sb.from(kind).delete().eq(k, id); if (error) throw error; }
    else ls.set(kind, list);
    get().addLog(`${kind}.delete`, id);
  },
  async saveSettings(patch) {
    const settings = { ...get().settings, ...patch };
    set({ settings });
    if (sb) {
      // merge the change into what is saved now (D-55): only the changed parts are sent, so staff with one ability
      // (pages, payments, marketing) never touch other settings, and two people saving different things don't overwrite each other
      const { data: row, error: e1 } = await sb.from("settings").select("data").eq("id", 1).maybeSingle(); if (e1) throw e1;
      const { adminPin: _p, staff: _s, ...pub } = { ...(row?.data || settings), ...patch } as Settings; void _p; void _s;
      const { data: done, error } = row ? await sb.from("settings").update({ data: pub }).eq("id", 1).select("id") : await sb.from("settings").upsert({ id: 1, data: pub }).select("id");
      if (error || !done?.length) throw new Error(!error || error.message.includes("SETTINGS_NOT_ALLOWED") ? "You can't change this setting (ask the owner for the ability)." : error.message);
      set({ settings: { ...demoSettings, ...pub, ...{ adminPin: settings.adminPin, staff: settings.staff } } as Settings });
    }
    else ls.set("settings", settings);
    get().addLog("settings.save", Object.keys(patch).join(", "));
  },

  async placeOrder(d) {
    if (sb) {
      const { data, error } = await sb.rpc("place_order", { payload: d });
      if (error) throw new Error(error.message);
      set({ orders: [data as Order, ...get().orders] });
      return data as Order;
    }
    const { products, settings } = fromLocal(); // re-read: another tab may have changed stock/prices
    if (d.idem) { const dup = ls.get<Order[]>("orders", []).find((o) => o.idem === d.idem); if (dup) return dup; } // double click
    const lines = d.lines.map((l) => {
      const p = products.find((x) => x.id === l.id);
      if (!p || !p.active) throw new Error("ITEM_GONE:" + l.id);
      if (p.stock < l.qty) throw new Error("NO_STOCK:" + l.id);
      const v = l.variant ? p.variants.find((x) => x.id === l.variant) || null : null;
      return { id: p.id, variant: v ? v.id : null, name: p.name, vlabel: v ? v.label : null, qty: l.qty, price: v ? v.price : p.price };
    });
    if (d.method === "delivery") { // same circle rule as the database (D-47)
      const R = radiusKm(settings);
      if (R > 0) { const a = d.address; if (a?.lat == null || a?.lng == null) throw new Error("NEED_LOCATION");
        const km = distanceKm(shopPos(settings), { lat: a.lat, lng: a.lng }); if (km > R) throw new Error("TOO_FAR:" + km.toFixed(1)); a.km = +km.toFixed(2); }
    }
    const orders = ls.get<Order[]>("orders", []);
    const used = orders.filter((o) => o.slot.key === d.slot.key && o.status !== "cancelled").length;
    if (used >= settings.slotCapacity) throw new Error("SLOT_FULL");
    for (const l of lines) { const p = products.find((x) => x.id === l.id)!; p.stock -= l.qty; p.sold = (p.sold || 0) + l.qty; }
    const seq = ls.get("seq", 1000) + 1; ls.set("seq", seq);
    const now = Date.now();
    const order: Order = { ...d, lines, id: "o" + seq, number: "MS-" + seq, status: "new", createdAt: now, history: [{ status: "new", at: now }], driverToken: newToken() };
    ls.set("products", products); ls.set("orders", [order, ...orders]);
    set({ products, orders: [order, ...orders] });
    get().addLog("order.create", order.number);
    return order;
  },
  async updateOrder(id, patch, note) {
    const orders = sb ? [...get().orders] : ls.get<Order[]>("orders", []);
    const o = orders.find((x) => x.id === id); if (!o) return;
    let products = get().products;
    if (patch.status && patch.status !== o.status) {
      o.history = [...o.history, { status: patch.status as OrderStatus, at: Date.now(), note }];
      if (!sb && patch.status !== "cancelled" && o.history.some((h) => h.status === "cancelled") && o.status === "cancelled") { // opened again: the items leave the stock again (the database does the same, D-64)
        const need = new Map<string, number>(); for (const x of o.lines) if (!x.missing) need.set(x.id, (need.get(x.id) || 0) + x.qty);
        const short = products.find((p) => need.has(p.id) && p.stock < need.get(p.id)!); if (short) { o.history.pop(); throw new Error("NO_STOCK:" + short.id); }
        products = products.map((p) => (need.has(p.id) ? { ...p, stock: p.stock - need.get(p.id)! } : p));
      }
      if (patch.status === "cancelled") {
        products = products.map((p) => { const n = o.lines.filter((x) => x.id === p.id && !x.missing).reduce((a, x) => a + x.qty, 0); return n ? { ...p, stock: p.stock + n } : p; });
      }
    }
    Object.assign(o, patch);
    if (!sb && ["phenixInvoice", "inPhenix", "paid", "pickedAt", "deliveredAt"].some((k) => k in patch)) Object.assign(o, applyEvents(o)); // the database trigger does this in live mode (D-49)
    set({ orders, products });
    if (sb) {
      const { driverToken, ...data } = o; void driverToken; writing++;
      const { data: row, error } = await sb.from("orders").update({ status: o.status, history: o.history, staff_note: o.staffNote || null, data }).eq("id", id).select("status,history,restocked:data->restocked").single();
      writing--; if (error) { void get().refreshOrders(); throw error; }
      // a cancelled order gives its stock back: the database does it (D-60); before that update, do it here
      if (patch.status === "cancelled" && !row?.restocked) for (const l of o.lines.filter((x) => !x.missing)) { const { data: p } = await sb.from("products").select("data").eq("id", l.id).maybeSingle(); if (p) await sb.from("products").update({ data: { ...p.data, stock: (p.data.stock || 0) + l.qty } }).eq("id", l.id); }
      if (["cancelled"].includes(String(patch.status)) || o.history.at(-2)?.status === "cancelled") void get().refreshProducts(o.lines.map((l) => l.id));
      if (row && row.status !== o.status) { Object.assign(o, { status: row.status, history: row.history }); set({ orders: [...orders] }); }
    }
    else { ls.set("orders", orders); ls.set("products", products); }
    get().addLog("order.update", `${o.number} → ${o.status}`);
  },
  async refreshOrders() {
    // new orders and status changes from other people (D-60): the newest 60 are enough, the rest is loaded at sign-in
    if (writing) return;
    if (!sb) { const l = ls.get<Order[]>("orders", []); if (JSON.stringify(l) !== JSON.stringify(get().orders)) set({ orders: l }); return; }
    const { data } = await sb.from("orders").select("data,status,history,staff_note,driver_token").order("created_at", { ascending: false }).limit(60);
    if (!data || writing) return;
    const m = new Map(get().orders.map((o) => [o.id, o])); let ch = false;
    for (const r of data) { const n = { ...r.data, status: r.status, history: r.history, staffNote: r.staff_note || undefined, driverToken: r.driver_token || undefined } as Order; if (JSON.stringify(m.get(n.id)) !== JSON.stringify(n)) { m.set(n.id, n); ch = true; } }
    if (ch) set({ orders: [...m.values()].sort((a, b) => b.createdAt - a.createdAt) });
  },
  async runAutomation() {
    if (sb) return 0; // the database does it every minute
    const s = get().settings;
    let changed = 0;
    const orders = ls.get<Order[]>("orders", []).map((o) => { const e = applyEvents(o); const n = advance(e, s); if (n || e !== o) changed++; return n || e; });
    if (changed) { ls.set("orders", orders); set({ orders }); get().addLog("orders.auto", `${changed} order(s) moved forward automatically`); }
    return changed;
  },
  async trackOrder(number, phone) {
    if (sb) { const { data, error } = await sb.rpc("track_order", { p_number: number.trim(), p_phone: phone }); return error ? null : (data as Order); }
    await get().runAutomation();
    const orders = ls.get<Order[]>("orders", []);
    return orders.find((o) => o.number.toLowerCase() === number.trim().toLowerCase() && phoneKey(o.customer.phone) === phoneKey(phone)) || null;
  },
  resetDemo(keepOrders = true) { seedDemo(keepOrders); set(fromLocal()); },
  async refreshProducts(ids) {
    // live stock/prices before checkout (another customer or the shop may have just sold the last one)
    if (!ids.length) return;
    if (!sb) { set({ products: fromLocal().products }); return; }
    const { data } = await sb.from("products").select("*").in("id", ids);
    const fresh = new Map((data || []).map((r: { id: string; data: Product }) => [r.id, { ...r.data, id: r.id }]));
    set({ products: get().products.map((p) => (ids.includes(p.id) ? fresh.get(p.id) || { ...p, active: false } : p)) });
  },
  async markMissing(orderId, i) {
    // item not on the shelf at picking: line marked missing, stock back, totals recalculated (D-43 #7)
    const o = get().orders.find((x) => x.id === orderId); if (!o || !o.lines[i] || o.lines[i].missing) return;
    const lines = o.lines.map((l, j) => (j === i ? { ...l, missing: true } : l));
    const subtotal = Math.round(lines.filter((l) => !l.missing).reduce((a, l) => a + l.price * l.qty, 0) * 100) / 100;
    const discount = Math.min(o.discount, subtotal);
    const total = Math.round((subtotal - discount + o.delivery) * 100) / 100;
    const vat = o.vat > 0 ? Math.round((total - total / (1 + get().settings.vatRate / 100)) * 100) / 100 : 0;
    const l = o.lines[i];
    if (!sb) { const products = fromLocal().products.map((p) => (p.id === l.id ? { ...p, stock: p.stock + l.qty } : p)); ls.set("products", products); set({ products }); }
    else { const p = get().products.find((x) => x.id === l.id); if (p) await get().saveItem("products", { ...p, stock: p.stock + l.qty }); }
    await get().updateOrder(orderId, { lines, subtotal, discount, total, vat }, "missing: " + (l.name.en || l.name.ar));
  },
  async staffSignIn(email, password) {
    if (!sb) return "Database not connected";
    const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
    if (error) return error.message;
    const { data } = await sb.from("staff").select("*").eq("email", email.trim().toLowerCase()).maybeSingle();
    if (!data || !data.active) { await sb.auth.signOut(); return "This login is not on the staff list"; }
    await get().loadStaffData();
    return { name: data.name, perms: data.owner ? [...PERMS] : (data.perms as Perm[]) };
  },
  async staffSignOut() { if (sb) await sb.auth.signOut(); },
  async setPassword(password) {
    // invite / reset link: Supabase signs the person in from the link, then they choose their own password
    if (!sb) return { error: "Database not connected" };
    const { data: u } = await sb.auth.getUser();
    if (!u?.user) return { error: "LINK_SESSION_MISSING: open the newest e-mail link again" };
    const { error } = await sb.auth.updateUser({ password });
    return error ? { error: error.message } : { email: u.user.email || "" };
  },
  async sendPasswordLink(email) {
    if (!sb) return "Database not connected";
    const redirectTo = location.origin + location.pathname;
    const { error } = await sb.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo });
    return error ? (/rate|seconds/i.test(error.message) ? "Please wait a minute before asking for another link." : error.message) : null;
  },
  async loadStaffData() {
    if (!sb) return;
    const next: Partial<State> = {};
    for (const k of KINDS) { const { data } = await allRows(k); if (data) (next as Record<string, unknown>)[k] = data.map((r: { data: object; id?: string; code?: string }) => ({ ...r.data, [keyOf(k)]: r[keyOf(k) as "id"] })); }
    const o = await sb.from("orders").select("data,status,history,staff_note,driver_token").order("created_at", { ascending: false }).limit(500);
    if (o.data) next.orders = o.data.map((r: { data: Order; status: OrderStatus; history: Order["history"]; staff_note: string | null; driver_token: string | null }) => ({ ...r.data, status: r.status, history: r.history, staffNote: r.staff_note || undefined, driverToken: r.driver_token || undefined }));
    const l = await sb.from("activity_log").select("*").order("at", { ascending: false }).limit(300);
    if (l.data) next.log = l.data.map((r: { at: string; action: string; detail: string; who: string }) => ({ at: Date.parse(r.at), action: r.action, detail: r.detail, who: r.who }));
    set(next);
  },
  async listStaff() { if (!sb) return []; const { data, error } = await sb.from("staff").select("*").order("created_at"); if (error) throw error; return data as LiveStaff[]; },
  async saveStaff(s) { if (!sb) return; const { error } = await sb.from("staff").upsert({ ...s, email: s.email.trim().toLowerCase() }); if (error) throw error; get().addLog("staff.save", s.email); },
  async startPayment(orderId, provider) {
    if (!sb) throw new Error("DEMO");
    const returnUrl = `${location.origin}${location.pathname.replace(/\/(ar|en)\/.*$/, "")}/${location.pathname.match(/\/(ar|en)\//)?.[1] || "ar"}/order/?id=${orderId}&pay=1`;
    const { data, error } = await sb.functions.invoke("pay", { body: { action: "create", orderId, provider, returnUrl } });
    if (error || !data?.url) { let code = ""; try { code = (await (error as { context?: Response })?.context?.json())?.error || ""; } catch { /* */ } throw new Error(code || error?.message || "PAY_FAILED"); }
    return data.url as string;
  },
  async checkPayment(orderId) {
    if (!sb) return false;
    const { data } = await sb.functions.invoke("pay", { body: { action: "check", orderId } }); return !!data?.paid;
  },
  async paymentStatus() {
    if (!sb) return null;
    const { data, error } = await sb.functions.invoke("pay", { body: { action: "status" } }); return error ? null : data;
  },
  async driverOrder(id, token) {
    if (sb) { const { data, error } = await sb.rpc("driver_order", { p_id: id, p_token: token }); if (error) throw new Error(error.message); return (data as DriverView) || null; }
    const o = ls.get<Order[]>("orders", []).find((x) => x.id === id && x.driverToken === token && token.length >= 20);
    return o ? toDriverView(o) : null;
  },
  async driverAction(id, token, action, cash) {
    if (sb) { const { data, error } = await sb.rpc("driver_action", { p_id: id, p_token: token, p_action: action, p_cash: cash ?? null }); if (error) throw new Error(error.message); return data as DriverView; }
    const orders = ls.get<Order[]>("orders", []); const i = orders.findIndex((x) => x.id === id && x.driverToken === token && token.length >= 20);
    if (i < 0) throw new Error("BAD_LINK"); let o = orders[i]; if (o.status === "done" || o.status === "cancelled") throw new Error("ORDER_CLOSED");
    const now = Date.now();
    if (action === "picked") o = { ...o, pickedAt: now };
    else { o = { ...o, pickedAt: o.pickedAt || now, deliveredAt: now }; if (cash != null && !o.paid) o.paid = { at: now, by: "cash", amount: cash }; }
    o = applyEvents(o, now); orders[i] = o; ls.set("orders", orders); set({ orders });
    return toDriverView(o);
  },
  async inviteStaff(email) {
    if (!sb) throw new Error("DEMO");
    const { data, error } = await sb.functions.invoke("invite-staff", { body: { email } });
    if (error) { let code = ""; try { code = (await (error as { context?: Response }).context?.json())?.error || ""; } catch { /* not json */ }
      throw new Error(code || (/404|not found|Failed to send/i.test(error.message) ? "FN_MISSING" : error.message)); }
    get().addLog("staff.invite", email); return (data?.kind as "invite" | "reset" | "recent") || "invite";
  },
  async removeStaff(email) { if (!sb) return; const { error } = await sb.from("staff").delete().eq("email", email); if (error) throw error; get().addLog("staff.delete", email); },
  async listBackups() {
    if (sb) { const { data, error } = await sb.from("backups").select("id,at,kind,counts,bytes").order("id", { ascending: false }); if (error) throw error; return (data || []) as BackupInfo[]; }
    return ls.get<(BackupInfo & { data: Snapshot })[]>("backups", []).map(({ data, ...b }) => { void data; return b; });
  },
  async backupNow() {
    if (sb) { const { error } = await sb.rpc("backup_now"); if (error) throw new Error(error.message); get().addLog("backup.now", ""); return; }
    const all = ls.get<(BackupInfo & { data: Snapshot })[]>("backups", []); const d = localSnapshot();
    all.unshift({ id: (all[0]?.id || 0) + 1, at: new Date().toISOString(), kind: "manual", counts: { products: d.products.length, categories: d.categories.length, orders: d.orders.length }, bytes: JSON.stringify(d).length, data: d });
    ls.set("backups", all.slice(0, 5)); get().addLog("backup.now", "");
  },
  async backupData(id) {
    if (sb) { const { data, error } = await sb.from("backups").select("data").eq("id", id).single(); if (error) throw error; return data.data as Snapshot; }
    const b = ls.get<(BackupInfo & { data: Snapshot })[]>("backups", []).find((x) => x.id === id); if (!b) throw new Error("NO_BACKUP"); return b.data;
  },
  async restoreBackup(id, tables) {
    if (sb) { const { error } = await sb.rpc("restore_backup", { p_id: id, p_tables: tables }); if (error) throw new Error(error.message); await get().loadStaffData(); return; }
    const d = await get().backupData(id);
    for (const t of tables) { if (t === "settings") ls.set("settings", d.settings); else ls.set(t, ((d[t] || []) as { data: unknown }[]).map((x) => x.data));
      if (t === "batches") ls.set("staff_config", (d.staff_config || []).map((x) => x.data)); }
    set(fromLocal()); get().addLog("backup.restore", `${id}: ${tables.join(", ")}`);
  },
  async uploadCatalogue(onStep) {
    // owner only (RLS): copies the built-in catalogue (real prices merged) into the database, 200 rows at a time
    if (!sb) return 0;
    const all = [...demoCategories.map((c) => ["categories", c.id, c] as const), ...demoProducts.map((p) => ["products", p.id, p] as const)];
    let done = 0;
    for (const kind of ["categories", "products"] as const) {
      const rows = all.filter((r) => r[0] === kind).map((r) => ({ id: r[1], data: r[2] }));
      for (let i = 0; i < rows.length; i += 200) {
        const { error } = await sb.from(kind).upsert(rows.slice(i, i + 200), { onConflict: "id", ignoreDuplicates: true }); if (error) throw error; // adds missing only, never overwrites live prices/stock
        done += Math.min(200, rows.length - i); onStep?.(done, all.length);
      }
    }
    await get().loadStaffData(); get().addLog("catalogue.upload", `${done} rows`);
    return done;
  },
  addLog(action, detail) {
    let who = "system";
    try { who = sessionStorage.getItem("ms_admin_name") || "system"; } catch {}
    const log = [{ at: Date.now(), action, detail, who }, ...get().log].slice(0, 500);
    set({ log });
    if (!sb) ls.set("log", log);
    if (sb) void sb.from("activity_log").insert({ action, detail }).then(() => {});
  },
}));

export const isLive = () => !!sb;

/** Supabase client (null in demo mode). For modules like media.ts. */
export const getSb = () => sb;
