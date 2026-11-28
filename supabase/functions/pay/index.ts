// Supabase Edge Function: pay (D-50) — online card payments for Masaarna orders.
// Providers: Ziina (cards, Apple Pay, Google Pay) and Network International N-Genius (hosted payment page).
// Keys live ONLY in Supabase → Edge Functions → Secrets (never in the website or repo):
//   ZIINA_API_TOKEN, ZIINA_WEBHOOK_SECRET, ZIINA_TEST ("true" while testing)
//   NGENIUS_API_KEY, NGENIUS_OUTLET, NGENIUS_BASE (default sandbox https://api-gateway.sandbox.ngenius-payments.com)
// Calls (POST JSON):
//   {action:"status"}                                   → which providers are configured (no secrets)
//   {action:"create", orderId, provider, returnUrl}     → {url} hosted payment page (amount always taken from the database)
//   {action:"check", orderId}                           → asks the provider; marks the order paid when it is
// Webhooks: POST ?hook=ziina (HMAC verified) · POST ?hook=network (status re-checked with the API, body not trusted)
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const out = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const env = (k: string) => Deno.env.get(k) ?? "";
function serviceKey() {
  let k = env("SUPABASE_SERVICE_ROLE_KEY");
  if (!k) { try { k = String(Object.values(JSON.parse(env("SUPABASE_SECRET_KEYS") || "{}"))[0] ?? ""); } catch { /* none */ } }
  return k;
}
const db = () => createClient(env("SUPABASE_URL"), serviceKey(), { auth: { persistSession: false } });
const configured = { ziina: () => !!env("ZIINA_API_TOKEN"), network: () => !!(env("NGENIUS_API_KEY") && env("NGENIUS_OUTLET")) };
const NG = () => env("NGENIUS_BASE") || "https://api-gateway.sandbox.ngenius-payments.com";

async function ngToken() {
  const r = await fetch(`${NG()}/identity/auth/access-token`, { method: "POST", headers: { "Content-Type": "application/vnd.ni-identity.v1+json", Authorization: `Basic ${env("NGENIUS_API_KEY")}` } });
  if (!r.ok) throw new Error(`NGENIUS_AUTH_${r.status}`);
  return (await r.json()).access_token as string;
}
async function ngState(ref: string) {
  const t = await ngToken();
  const r = await fetch(`${NG()}/transactions/outlets/${env("NGENIUS_OUTLET")}/orders/${ref}`, { headers: { Authorization: `Bearer ${t}`, Accept: "application/vnd.ni-payment.v2+json" } });
  if (!r.ok) throw new Error(`NGENIUS_STATUS_${r.status}`);
  const j = await r.json();
  return String(j?._embedded?.payment?.[0]?.state ?? j?.state ?? "");
}
async function ziinaIntent(id: string) {
  const r = await fetch(`https://api-v2.ziina.com/api/payment_intent/${id}`, { headers: { Authorization: `Bearer ${env("ZIINA_API_TOKEN")}` } });
  if (!r.ok) throw new Error(`ZIINA_STATUS_${r.status}`);
  return await r.json();
}
async function markPaid(orderId: string, by: string, ref: string, amount: number) {
  const { error } = await db().rpc("mark_paid", { p_id: orderId, p_by: by, p_ref: ref, p_amount: amount });
  if (error) throw new Error(error.message);
}
async function hmacHex(secret: string, body: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return [...new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body)))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return out(405, { error: "POST only" });
  if (!serviceKey()) return out(500, { error: "NO_SERVER_KEY" });
  const hook = new URL(req.url).searchParams.get("hook");
  const raw = await req.text();

  try {
    // ---------- webhooks ----------
    if (hook === "ziina") {
      const secret = env("ZIINA_WEBHOOK_SECRET");
      if (!secret || (await hmacHex(secret, raw)) !== (req.headers.get("x-hmac-signature") ?? "").toLowerCase()) return out(401, { error: "BAD_SIGNATURE" });
      const ev = JSON.parse(raw); const pi = ev?.data ?? {};
      if (ev?.event === "payment_intent.status.updated" && pi.status === "completed") {
        const { data: o } = await db().from("orders").select("id,data").eq("data->>payRef", pi.id).maybeSingle();
        if (o) await markPaid(o.id, "ziina", pi.id, Number(pi.amount ?? 0) / 100);
      }
      return out(200, { ok: true });
    }
    if (hook === "network") {
      const ev = JSON.parse(raw); const ref = ev?.order?.reference ?? ev?.orderReference ?? ev?.reference;
      if (!ref) return out(200, { ok: true });
      const { data: o } = await db().from("orders").select("id,data").eq("data->>payRef", ref).maybeSingle();
      if (o && ["PURCHASED", "CAPTURED"].includes(await ngState(ref))) await markPaid(o.id, "network", ref, Number(o.data.total));
      return out(200, { ok: true });
    }

    // ---------- website calls ----------
    const body = raw ? JSON.parse(raw) : {};
    if (body.action === "status") return out(200, { ziina: configured.ziina(), network: configured.network(), ziinaTest: env("ZIINA_TEST") === "true", networkSandbox: NG().includes("sandbox") });

    const orderId = String(body.orderId ?? "");
    const { data: row } = await db().from("orders").select("id,number,status,data").eq("id", orderId).maybeSingle();
    if (!row) return out(404, { error: "NO_ORDER" });
    const o = row.data as Record<string, any>;

    if (body.action === "check") {
      if (o.paid) return out(200, { paid: true });
      if (o.payProvider === "ziina" && o.payRef) { const pi = await ziinaIntent(o.payRef); if (pi.status === "completed") { await markPaid(row.id, "ziina", o.payRef, Number(pi.amount ?? 0) / 100); return out(200, { paid: true }); } return out(200, { paid: false, state: pi.status }); }
      if (o.payProvider === "network" && o.payRef) { const st = await ngState(o.payRef); if (["PURCHASED", "CAPTURED"].includes(st)) { await markPaid(row.id, "network", o.payRef, Number(o.total)); return out(200, { paid: true }); } return out(200, { paid: false, state: st }); }
      return out(200, { paid: false });
    }

    if (body.action === "create") {
      const provider = String(body.provider ?? "");
      if (row.status === "cancelled" || o.paid) return out(400, { error: "NOT_PAYABLE" });
      if (provider !== "ziina" && provider !== "network") return out(400, { error: "BAD_PROVIDER" });
      if (!configured[provider]()) return out(503, { error: "NOT_CONFIGURED" });
      const ret = String(body.returnUrl ?? "");
      const allowed = (env("SITE_ORIGINS") || "https://masaarna-supermarket.github.io,http://localhost").split(",").map((x) => x.trim()).filter(Boolean);
      if (!allowed.some((a) => ret.startsWith(a + "/"))) return out(400, { error: "BAD_RETURN_URL" });
      const fils = Math.round(Number(o.total) * 100);
      let url = "", ref = "";
      if (provider === "ziina") {
        const r = await fetch("https://api-v2.ziina.com/api/payment_intent", { method: "POST", headers: { Authorization: `Bearer ${env("ZIINA_API_TOKEN")}`, "Content-Type": "application/json" },
          body: JSON.stringify({ amount: fils, currency_code: "AED", message: `Masaarna ${row.number}`, success_url: ret, cancel_url: ret, failure_url: ret, test: env("ZIINA_TEST") === "true" }) });
        const j = await r.json(); if (!r.ok || !j.redirect_url) return out(502, { error: "ZIINA_CREATE_FAILED", detail: j?.message ?? r.status });
        url = j.redirect_url; ref = j.id;
      } else {
        const t = await ngToken(); const [first, ...rest] = String(o.customer?.name ?? "Customer").trim().split(/\s+/);
        const r = await fetch(`${NG()}/transactions/outlets/${env("NGENIUS_OUTLET")}/orders`, { method: "POST",
          headers: { Authorization: `Bearer ${t}`, "Content-Type": "application/vnd.ni-payment.v2+json", Accept: "application/vnd.ni-payment.v2+json" },
          body: JSON.stringify({ action: "PURCHASE", amount: { currencyCode: "AED", value: fils }, merchantOrderReference: row.number, emailAddress: o.customer?.email || undefined,
            billingAddress: { firstName: first || "Customer", lastName: rest.join(" ") || "-" }, merchantAttributes: { redirectUrl: ret, skipConfirmationPage: true } }) });
        const j = await r.json(); const href = j?._links?.payment?.href;
        if (!r.ok || !href) return out(502, { error: "NETWORK_CREATE_FAILED", detail: j?.message ?? r.status });
        url = href; ref = j.reference;
      }
      await db().from("orders").update({ data: { ...o, payRef: ref, payProvider: provider } }).eq("id", row.id);
      return out(200, { url });
    }
    return out(400, { error: "BAD_ACTION" });
  } catch (e) {
    return out(500, { error: String((e as Error).message || e) });
  }
});
