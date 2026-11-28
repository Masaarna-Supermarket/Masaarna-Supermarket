// Supabase Edge Function: invite-staff (D-41)
// The shop owner sends a login invitation to a staff email from the admin panel.
// The secret (service-role) key lives only in Supabase's own function secrets, never in the website or repo.
// Deploy: Supabase dashboard → Edge Functions → Deploy new function → name "invite-staff" → paste this file.
import { createClient } from "npm:@supabase/supabase-js@2";

const SITE = Deno.env.get("SITE_ADMIN_URL") ?? "https://masaarna-supermarket.github.io/Masaarna-Supermarket/v1/ar/admin/";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const out = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return out(405, { error: "POST only" });
  const url = Deno.env.get("SUPABASE_URL")!;
  // Legacy service-role key, or the first of the new secret keys (both are set by Supabase, never in code).
  let service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!service) { try { service = String(Object.values(JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}"))[0] ?? ""); } catch { /* none */ } }
  if (!service) return out(500, { error: "NO_SERVER_KEY" });
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!jwt) return out(401, { error: "NOT_SIGNED_IN" });

  const admin = createClient(url, service, { auth: { persistSession: false } });
  const { data: who, error: whoErr } = await admin.auth.getUser(jwt);
  const caller = who?.user?.email?.toLowerCase();
  if (whoErr || !caller) return out(401, { error: "NOT_SIGNED_IN" });

  // Only an active owner may invite.
  const { data: me } = await admin.from("staff").select("owner, active").eq("email", caller).maybeSingle();
  if (!me?.owner || !me.active) return out(403, { error: "OWNER_ONLY" });

  let email = "";
  try { email = String((await req.json()).email ?? "").trim().toLowerCase(); } catch { /* bad body */ }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return out(400, { error: "BAD_EMAIL" });

  // The person must already be on the staff list (with their permissions) before getting a login.
  const { data: row } = await admin.from("staff").select("email, active").eq("email", email).maybeSingle();
  if (!row?.active) return out(400, { error: "NOT_ON_STAFF_LIST" });

  // Never send two e-mails within 2 minutes: each new e-mail cancels the previous link (that caused "Email link is invalid").
  const { data: list } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  const u = list?.users?.find((x) => x.email?.toLowerCase() === email);
  const last = Math.max(Date.parse(u?.invited_at ?? "") || 0, Date.parse(u?.recovery_sent_at ?? "") || 0, Date.parse(u?.confirmation_sent_at ?? "") || 0);
  if (u && Date.now() - last < 120_000) return out(200, { ok: true, kind: "recent" });
  const { error } = await admin.auth.admin.inviteUserByEmail(email, { redirectTo: SITE });
  if (error) {
    // Already has a login → send a password-reset link instead, so the button always helps.
    if (/already/i.test(error.message)) {
      const { error: e2 } = await admin.auth.resetPasswordForEmail(email, { redirectTo: SITE });
      return e2 ? out(500, { error: e2.message }) : out(200, { ok: true, kind: "reset" });
    }
    return out(500, { error: error.message });
  }
  await admin.from("activity_log").insert({ who: caller, action: "staff.invite", detail: email }).then(() => {}, () => {});
  return out(200, { ok: true, kind: "invite" });
});
