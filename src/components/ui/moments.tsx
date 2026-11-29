"use client";
// Small "moments" (D-53): native micro-interactions inspired by ideas in the UI Moments gallery.
// Written fresh for Masaarna — no code copied. Every effect is skipped when the visitor asks for reduced motion.
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";

const reduced = () => typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Rolling number: each digit slides up (or down) when the value changes. */
export function RollingNumber({ value, className, testid }: { value: number | string; className?: string; testid?: string }) {
  const [prev, setPrev] = useState(value), [dir, setDir] = useState(1), rm = useReducedMotion();
  if (prev !== value) { setDir(Number(value) >= Number(prev) ? 1 : -1); setPrev(value); } // React's "adjust state on prop change" pattern
  const s = String(value);
  return (
    <span className={"relative inline-flex overflow-hidden tabular-nums " + (className || "")} data-testid={testid} aria-live="polite">
      {rm ? s : s.split("").map((ch, i) => (
        <span key={i + "-" + s.length} className="relative inline-block">
          <AnimatePresence mode="popLayout" initial={false} custom={dir}>
            <motion.span key={ch} className="inline-block" initial={{ y: `${dir * 100}%`, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: `${-dir * 100}%`, opacity: 0 }}
              transition={{ type: "spring", stiffness: 420, damping: 32 }}>{ch}</motion.span>
          </AnimatePresence>
        </span>))}
    </span>
  );
}

/** Heart burst: a ring of dots flies out once when something is liked. */
export function Burst({ on }: { on: boolean }) {
  const [k, setK] = useState(0), [prev, setPrev] = useState(on), rm = useReducedMotion();
  if (prev !== on) { setPrev(on); if (on) setK(k + 1); }
  if (!k || rm) return null;
  return (
    <span key={k} aria-hidden className="pointer-events-none absolute inset-0">
      {Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return (
        <motion.i key={i} className="absolute start-1/2 top-1/2 size-1.5 rounded-full" style={{ background: i % 2 ? "var(--color-accent, #e4572e)" : "var(--color-brand-500, #2f9e44)" }}
          initial={{ x: "-50%", y: "-50%", scale: 1, opacity: 1 }} animate={{ x: `calc(-50% + ${Math.cos(a) * 18}px)`, y: `calc(-50% + ${Math.sin(a) * 18}px)`, scale: 0, opacity: 0 }}
          transition={{ duration: .55, ease: "easeOut" }} />); })}
      <motion.span className="absolute inset-0 rounded-full border-2 border-accent" initial={{ scale: .4, opacity: .8 }} animate={{ scale: 1.5, opacity: 0 }} transition={{ duration: .5 }} />
    </span>
  );
}

/** Copy button: the icon turns into a tick for a moment after copying. */
export function CopyButton({ text, label, done, className, testid = "copy" }: { text: string; label?: string; done?: string; className?: string; testid?: string }) {
  const [ok, setOk] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); } catch { /* old browsers: fall back */ const t = document.createElement("textarea"); t.value = text; document.body.append(t); t.select(); document.execCommand("copy"); t.remove(); }
    setOk(true); if (done) toast.success(done); setTimeout(() => setOk(false), 1600);
  };
  return (
    <button type="button" onClick={copy} data-testid={testid} data-copied={ok || undefined} aria-label={label || "Copy"} title={label || "Copy"}
      className={"inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-bold text-brand-700 hover:bg-brand-50 " + (className || "")}>
      <span className="relative grid size-4 place-items-center">
        <AnimatePresence mode="popLayout" initial={false}>
          {ok ? <motion.span key="ok" initial={{ scale: 0, rotate: -45 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }}><Check className="size-4 text-good" /></motion.span>
            : <motion.span key="c" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}><Copy className="size-4" /></motion.span>}
        </AnimatePresence>
      </span>{label && <span>{label}</span>}
    </button>
  );
}

/** Tide bar: progress with a gentle wave on the leading edge; it fills up and celebrates at 100 %. */
export function TideBar({ pct, children, testid }: { pct: number; children?: React.ReactNode; testid?: string }) {
  const p = Math.max(0, Math.min(100, pct));
  return (
    <div className="relative grid h-8 place-items-center overflow-hidden rounded-full bg-sand" data-testid={testid} role="progressbar" aria-valuenow={Math.round(p)} aria-valuemin={0} aria-valuemax={100}>
      <motion.span className="ms-tide absolute inset-y-0 start-0 bg-brand-200" initial={false} animate={{ width: `${p}%` }} transition={{ type: "spring", stiffness: 120, damping: 20 }} />
      <small className="relative font-bold text-brand-700">{children}</small>
    </div>
  );
}

/** Ring that runs while busy, then a tick for a moment. */
export function RingStatus({ busy }: { busy: boolean }) {
  const [done, setDone] = useState(false), was = useRef(false);
  useEffect(() => { if (was.current && !busy) { setDone(true); const id = setTimeout(() => setDone(false), 1400); was.current = busy; return () => clearTimeout(id); } was.current = busy; }, [busy]);
  if (!busy && !done) return null;
  return (
    <svg viewBox="0 0 20 20" className="size-4" aria-hidden data-testid={done ? "ring-done" : "ring-busy"}>
      <circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" strokeOpacity=".2" strokeWidth="2.5" />
      {busy ? <circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="50" strokeDashoffset="35" className="ms-spin origin-center" />
        : <path d="M6 10.5l2.6 2.6L14 7.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="ms-draw" />}
    </svg>
  );
}

const tipListeners = new Set<() => void>();
const tipSub = (f: () => void) => { tipListeners.add(f); return () => { tipListeners.delete(f); }; };
/** One-time tip next to a control. Closes on tap and is remembered on this device. */
export function TeachTip({ id, children, className }: { id: string; children: React.ReactNode; className?: string }) {
  const key = "ms_tip_" + id;
  const show = useSyncExternalStore(tipSub, () => { try { return !localStorage.getItem(key); } catch { return false; } }, () => false);
  const close = () => { try { localStorage.setItem(key, "1"); } catch {} tipListeners.forEach((f) => f()); };
  return (
    <AnimatePresence>{show && (
      <motion.div role="note" data-testid={`tip-${id}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }}
        className={"relative z-10 flex items-start gap-2 rounded-2xl bg-ink px-3 py-2 text-sm text-white shadow-lg " + (className || "")}>
        <span className="flex-1">{children}</span>
        <button type="button" onClick={close} className="rounded-full bg-white/15 px-2 text-xs font-bold" data-testid={`tip-${id}-ok`}>OK</button>
      </motion.div>)}
    </AnimatePresence>
  );
}

/** Fly a small dot from a button to the visible cart, then bump the cart. */
export function flyToCart(from: Element | null, emoji = "🛒") {
  if (!from || reduced()) return bumpCart();
  const to = [...document.querySelectorAll<HTMLElement>("[data-cart-target]")].find((e) => e.offsetParent !== null);
  if (!to) return;
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
  const dot = document.createElement("span"); dot.textContent = emoji; dot.className = "ms-fly"; dot.setAttribute("aria-hidden", "true");
  dot.style.left = `${a.left + a.width / 2 - 14}px`; dot.style.top = `${a.top + a.height / 2 - 14}px`;
  document.body.append(dot);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
  const anim = dot.animate([
    { transform: "translate(0,0) scale(1)", opacity: 1 },
    { transform: `translate(${dx * .5}px, ${dy * .5 - 60}px) scale(1.1)`, opacity: 1, offset: .5 },
    { transform: `translate(${dx}px, ${dy}px) scale(.35)`, opacity: .4 }], { duration: 650, easing: "cubic-bezier(.5,0,.6,1)" });
  anim.onfinish = () => { dot.remove(); bumpCart(); };
}
export function bumpCart() {
  document.querySelectorAll<HTMLElement>("[data-cart-target]").forEach((e) => { e.classList.remove("ms-bump"); void e.offsetWidth; e.classList.add("ms-bump"); });
}

/** Ripple on any element with data-ripple (buttons). Mounted once for the whole site. */
export function Ripples() {
  useEffect(() => {
    const f = (ev: PointerEvent) => {
      if (reduced()) return;
      const el = (ev.target as Element | null)?.closest<HTMLElement>("[data-ripple]"); if (!el || (el as HTMLButtonElement).disabled) return;
      const r = el.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2;
      const s = document.createElement("span"); s.className = "ms-ripple";
      s.style.width = s.style.height = `${d}px`; s.style.left = `${ev.clientX - r.left - d / 2}px`; s.style.top = `${ev.clientY - r.top - d / 2}px`;
      if (getComputedStyle(el).position === "static") el.style.position = "relative";
      el.style.overflow = "hidden"; el.append(s); setTimeout(() => s.remove(), 650);
    };
    document.addEventListener("pointerdown", f, { passive: true });
    return () => document.removeEventListener("pointerdown", f);
  }, []);
  return null;
}
