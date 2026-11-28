"use client";
// Delivery location picker (D-47): shop + delivery circle, customer pin (GPS or tap/drag on the map).
// Leaflet + OpenStreetMap tiles (free, no key). Loaded only on the checkout page.
import { useEffect, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";
import type * as Leaflet from "leaflet";
import { Crosshair, Loader2, MapPin } from "lucide-react";
import { cn, distanceKm } from "@/lib/util";

export type Pos = { lat: number; lng: number };
const W = {
  use: ["Use my location", "استخدم موقعي"], locating: ["Finding you…", "جارٍ تحديد موقعك…"],
  tap: ["Or tap the map / drag the pin to your door", "أو اضغط على الخريطة / اسحب الدبوس إلى باب منزلك"],
  inside: ["✓ Inside our delivery area", "✓ داخل منطقة التوصيل"], outside: ["✗ Outside our delivery area", "✗ خارج منطقة التوصيل"],
  away: ["{km} km from the shop", "يبعد {km} كم عن المتجر"], denied: ["Location blocked. Allow location in the browser, or tap the map.", "الموقع محظور. اسمح بالموقع في المتصفح أو اضغط على الخريطة."],
  shop: ["Masaarna Supermarket", "مسارنا سوبرماركت"], area: ["We deliver within {r} km of the shop", "نوصّل ضمن {r} كم من المتجر"],
} as const;

const pin = (L: typeof Leaflet, html: string, size = 34) => L.divIcon({ html, className: "", iconSize: [size, size], iconAnchor: [size / 2, size] });

export function DeliveryMap({ shop, radius, value, onChange, lang }: { shop: Pos; radius: number; value: Pos | null; onChange: (p: Pos) => void; lang: "ar" | "en" }) {
  const w = (k: keyof typeof W, v: Record<string, string> = {}) => Object.entries(v).reduce((a, [x, y]) => a.replace(`{${x}}`, y), W[k][lang === "ar" ? 1 : 0] as string);
  const el = useRef<HTMLDivElement>(null), map = useRef<Leaflet.Map | null>(null), me = useRef<Leaflet.Marker | null>(null), lib = useRef<typeof Leaflet | null>(null);
  const cb = useRef(onChange);
  useEffect(() => { cb.current = onChange; }, [onChange]);
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState("");

  useEffect(() => {
    let dead = false;
    void import("leaflet").then((mod) => {
      const L = (mod as unknown as { default?: typeof Leaflet }).default || (mod as unknown as typeof Leaflet);
      if (dead || !el.current || map.current) return;
      lib.current = L;
      const m = L.map(el.current, { center: [shop.lat, shop.lng], zoom: 14, scrollWheelZoom: false, attributionControl: true, zoomAnimation: false, fadeAnimation: false, markerZoomAnimation: false });
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" }).addTo(m);
      const ring = radius > 0 ? L.circle([shop.lat, shop.lng], { radius: radius * 1000, color: "#5f7249", weight: 2, fillColor: "#5f7249", fillOpacity: .08 }).addTo(m) : null;
      L.marker([shop.lat, shop.lng], { icon: pin(L, '<div style="font-size:28px;line-height:1">🏪</div>'), title: w("shop"), keyboard: false }).addTo(m);
      m.on("click", (e: Leaflet.LeafletMouseEvent) => cb.current({ lat: e.latlng.lat, lng: e.latlng.lng }));
      if (ring) m.fitBounds(ring.getBounds(), { padding: [10, 10], animate: false });
      map.current = m;
    });
    return () => { dead = true; try { map.current?.off(); map.current?.stop(); map.current?.remove(); } catch { /* already gone */ } map.current = null; me.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- map is created once
  }, []);

  // keep the customer pin in sync
  useEffect(() => {
    const L = lib.current, m = map.current; if (!L || !m || !value) return;
    if (!me.current) {
      me.current = L.marker([value.lat, value.lng], { draggable: true, icon: pin(L, '<div style="font-size:34px;line-height:1;filter:drop-shadow(0 2px 2px #0006)">📍</div>', 36) }).addTo(m);
      me.current.on("dragend", () => { const p = me.current!.getLatLng(); cb.current({ lat: p.lat, lng: p.lng }); });
    } else me.current.setLatLng([value.lat, value.lng]);
    if (!m.getBounds().contains([value.lat, value.lng])) m.panTo([value.lat, value.lng], { animate: false });
  }, [value]);

  const locate = () => {
    if (!navigator.geolocation) return setMsg(w("denied"));
    setBusy(true); setMsg("");
    navigator.geolocation.getCurrentPosition(
      (g) => { setBusy(false); const p = { lat: g.coords.latitude, lng: g.coords.longitude }; cb.current(p); map.current?.setView([p.lat, p.lng], 16, { animate: false }); },
      () => { setBusy(false); setMsg(w("denied")); }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
  };
  const km = value ? distanceKm(shop, value) : null, ok = km !== null && (radius <= 0 || km <= radius);
  return (<div className="grid gap-2" data-testid="delivery-map">
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" onClick={locate} className="inline-flex items-center gap-2 rounded-full bg-brand-600 px-4 py-2.5 font-extrabold text-white" data-testid="use-location">
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Crosshair className="size-4" />}{busy ? w("locating") : w("use")}</button>
      {radius > 0 && <small className="text-muted">{w("area", { r: String(radius) })}</small>}
    </div>
    <div ref={el} className="relative z-0 h-64 w-full overflow-hidden rounded-xl border border-line bg-sand sm:h-72" role="application" aria-label={w("tap")} />
    <small className="flex items-center gap-1 text-muted"><MapPin className="size-3.5" />{w("tap")}</small>
    {km !== null && <div className={cn("rounded-xl p-2.5 text-sm font-bold", ok ? "bg-brand-50 text-good" : "bg-[#fdecea] text-bad")} data-testid="loc-status" data-ok={ok ? "1" : "0"}>
      {w(ok ? "inside" : "outside")} · {w("away", { km: km.toFixed(1) })}</div>}
    {msg && <div className="rounded-xl bg-[#fff4e5] p-2.5 text-sm font-bold text-warn">{msg}</div>}
  </div>);
}
