// Supabase Edge Function: order-alert (D-60) — a notification on staff phones for every new order, even when the admin is closed.
// Deploy: Supabase dashboard → Edge Functions → Deploy a new function → name "order-alert" → paste this file → switch OFF "Verify JWT"
// (the function checks the caller itself: staff by their sign-in, the database by a secret it made).
// No keys to copy: the push keys are made here on first use and stay in the table push_config, which nobody can read from outside.
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const out = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
let service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
if (!service) { try { service = String(Object.values(JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}"))[0] ?? ""); } catch { /* none */ } }
const db = createClient(Deno.env.get("SUPABASE_URL")!, service, { auth: { persistSession: false } });

async function config() {
  const { data } = await db.from("push_config").select("*").eq("id", 1).maybeSingle();
  if (data?.public_key) return data;
  const k = webpush.generateVAPIDKeys();
  await db.from("push_config").update({ public_key: k.publicKey, private_key: k.privateKey }).eq("id", 1).is("public_key", null);
  const { data: now, error } = await db.from("push_config").select("*").eq("id", 1).single(); if (error) throw error; return now;
}
/** signed-in, active staff who may see orders */
async function staffOf(req: Request) {
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, ""); if (!jwt) return null;
  const { data } = await db.auth.getUser(jwt); const email = data?.user?.email?.toLowerCase(); if (!email) return null;
  const { data: s } = await db.from("staff").select("email, owner, active, perms").eq("email", email).maybeSingle();
  return s?.active && (s.owner || s.perms?.includes("orders.view")) ? (s.email as string) : null;
}
type Sub = { endpoint: string; p256dh: string; auth: string; lang: string; email: string };
async function send(subs: Sub[], make: (lang: string) => object) {
  const c = await config(); webpush.setVapidDetails("mailto:masaarnasupermarket@gmail.com", c.public_key, c.private_key); let sent = 0;
  await Promise.all(subs.map(async (s) => {
    try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(make(s.lang)), { TTL: 3600, urgency: "high" }); sent++; }
    catch (e) { const code = (e as { statusCode?: number }).statusCode; if (code === 404 || code === 410) await db.from("push_subs").delete().eq("endpoint", s.endpoint); else console.error("push", code); }
  }));
  return sent;
}
const PUSH_HOST = /^https:\/\/([a-z0-9-]+\.)*(googleapis\.com|push\.apple\.com|mozilla\.com|mozaws\.net|notify\.windows\.com)\//;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return out(405, { error: "POST only" });
  let b: Record<string, unknown> = {}; try { b = await req.json(); } catch { return out(400, { error: "BAD_BODY" }); }
  try {
    if (b.action === "order") { // from the database trigger only
      const c = await config(); if (!c.hook || req.headers.get("x-hook") !== c.hook) return out(403, { error: "NO" });
      const { data: o } = await db.from("orders").select("id, number, status, data").eq("id", String(b.id)).maybeSingle();
      if (!o || (b.again && o.status !== "new")) return out(200, { sent: 0 });
      const { data: staff } = await db.from("staff").select("email, owner, perms").eq("active", true);
      const ok = new Set((staff || []).filter((s) => s.owner || s.perms?.includes("orders.view")).map((s) => s.email));
      const { data: subs } = await db.from("push_subs").select("*"); const d = o.data, n = (d.lines || []).length;
      const sent = await send(((subs || []) as Sub[]).filter((s) => ok.has(s.email)), (l) => l === "en"
        ? { title: `${b.again ? "Still waiting: " : "New order "}${o.number}`, body: `AED ${Number(d.total).toFixed(2)} · ${n} ${n === 1 ? "item" : "items"} · ${d.method === "pickup" ? "Pickup" : d.address?.zoneName?.en || "Delivery"}`, tag: o.number, dir: "ltr", url: "./en/admin/#orders" }
        : { title: `${b.again ? "ما زال ينتظر: " : "طلب جديد "}${o.number}`, body: `${Number(d.total).toFixed(2)} د.إ · ${n} أصناف · ${d.method === "pickup" ? "استلام من المتجر" : d.address?.zoneName?.ar || "توصيل"}`, tag: o.number, dir: "rtl", url: "./ar/admin/#orders" });
      return out(200, { sent });
    }
    const email = await staffOf(req); if (!email) return out(403, { error: "STAFF_ONLY" });
    if (b.action === "key") return out(200, { key: (await config()).public_key });
    if (b.action === "subscribe") {
      const s = b.sub as { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
      if (!s?.endpoint || !PUSH_HOST.test(s.endpoint) || !s.keys?.p256dh || !s.keys?.auth) return out(400, { error: "BAD_SUBSCRIPTION" });
      const { error } = await db.from("push_subs").upsert({ endpoint: s.endpoint, p256dh: s.keys.p256dh, auth: s.keys.auth, email, lang: b.lang === "en" ? "en" : "ar" }); if (error) throw error;
      return out(200, { ok: true });
    }
    if (b.action === "unsubscribe") { await db.from("push_subs").delete().eq("endpoint", String(b.endpoint)).eq("email", email); return out(200, { ok: true }); }
    if (b.action === "test") {
      const { data } = await db.from("push_subs").select("*").eq("endpoint", String(b.endpoint)).eq("email", email);
      return out(200, { sent: await send((data || []) as Sub[], (l) => (l === "en" ? { title: "Masaarna: test", body: "New orders will look like this.", tag: "test" } : { title: "مسارنا: تجربة", body: "هكذا ستصلك الطلبات الجديدة.", tag: "test" })) });
    }
    return out(400, { error: "BAD_ACTION" });
  } catch (e) { console.error(e); return out(500, { error: "SERVER" }); }
});
