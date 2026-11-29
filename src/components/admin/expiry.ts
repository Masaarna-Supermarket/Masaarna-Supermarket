// ADMIN ONLY (D-56): expiry helpers live in the admin code so nothing about expiry ships with the shop pages.
import type { StaffConfig } from "@/lib/types";

// ---------- ADMIN ONLY: batches + expiry (D-56). Nothing here is ever shown in the shop. ----------
export const EXPIRY_DEFAULT = { warnDays: 5, steps: [{ days: 5, pct: 20 }, { days: 3, pct: 35 }, { days: 1, pct: 50 }], section: "deals" };
export const expiryRules = (cfg: StaffConfig[]) => { const c = cfg.find((x) => x.id === "expiry"); return { ...EXPIRY_DEFAULT, ...(c || {}), steps: (c?.steps?.length ? c.steps : EXPIRY_DEFAULT.steps).slice().sort((a, b) => b.days - a.days) }; };
/** whole days from today (UAE) to the expiry date; 0 = expires today, negative = expired */
export function daysLeft(expires: string, now = Date.now()) {
  const [a, b, c] = new Date(now + 4 * 3600e3).toISOString().slice(0, 10).split("-").map(Number); const today = Date.UTC(a, b - 1, c);
  const [y, m, d] = expires.split("-").map(Number); return Math.round((Date.UTC(y, m - 1, d) - today) / 864e5);
}
/** suggested % off for days left (the step with the fewest days that still covers it) */
export function suggestPct(days: number, steps: { days: number; pct: number }[]) {
  const hit = steps.slice().sort((a, b) => a.days - b.days).find((s) => days <= s.days); return hit?.pct ?? 0;
}
/** end of the day before expiry, UAE time: the offer never runs on the expiry day */
export const offerEndFor = (expires: string) => { const [y, m, d] = expires.split("-").map(Number); return Date.UTC(y, m - 1, d) - 4 * 3600e3 - 1; };

