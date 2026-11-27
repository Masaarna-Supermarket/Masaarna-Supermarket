// Automatic order statuses: no staff clicks needed (decision D-18). Staff can still change a status by hand;
// automation carries on forward from there. Never moves backwards, never touches cancelled/completed orders.
//  Received → Confirmed          autoConfirmMins after the order
//  Confirmed → Preparing          prepLeadMins before the slot starts
//  Preparing → Out for delivery   at slot start (pickup: → Ready for pickup)
//  Out / Ready → Completed        completeAfterMins after the slot ends (pickup: pickupCompleteMins)
// Live version: same rules in the database every minute (supabase/schema.sql auto_advance_orders + pg_cron).
import type { Order, OrderStatus, Settings } from "./types";

export const flowFor = (o: Pick<Order, "method">): OrderStatus[] =>
  o.method === "pickup" ? ["new", "confirmed", "preparing", "ready", "done"] : ["new", "confirmed", "preparing", "out", "done"];

export function plan(o: Order, s: Settings): [OrderStatus, number][] {
  const pickup = o.method === "pickup";
  const conf = o.createdAt + s.autoConfirmMins * 60e3;
  return [
    ["confirmed", conf],
    ["preparing", Math.max(conf, o.slot.start - s.prepLeadMins * 60e3)],
    [pickup ? "ready" : "out", o.slot.start],
    ["done", o.slot.end + (pickup ? s.pickupCompleteMins : s.completeAfterMins) * 60e3],
  ];
}
export function dueSteps(o: Order, s: Settings, now = Date.now()): [OrderStatus, number][] {
  if (!s.autoStatus || o.status === "cancelled" || o.status === "done") return [];
  const flow = flowFor(o), at = flow.indexOf(o.status);
  return plan(o, s).filter(([st, t]) => flow.indexOf(st) > at && t <= now);
}
export function nextStep(o: Order, s: Settings, now = Date.now()): [OrderStatus, number] | null {
  if (!s.autoStatus || o.status === "cancelled" || o.status === "done") return null;
  const flow = flowFor(o), at = flow.indexOf(o.status);
  return plan(o, s).find(([st, t]) => flow.indexOf(st) > at && t > now) || null;
}
export function advance(o: Order, s: Settings, now = Date.now()): Order | null {
  const steps = dueSteps(o, s, now);
  if (!steps.length) return null;
  return { ...o, status: steps[steps.length - 1][0], history: [...o.history, ...steps.map(([status, at]) => ({ status, at, note: "auto" }))] };
}
