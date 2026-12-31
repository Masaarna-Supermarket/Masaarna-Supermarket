"use client";
import { createContext, useContext, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import * as Sw from "@radix-ui/react-switch";
import { X } from "lucide-react";
import type { Bi, Lang, OrderStatus, Perm } from "@/lib/types";
import { cn } from "@/lib/util";
import { MediaInput } from "../media/MediaLibrary";

export type AdminCtx = { lang: Lang; A: (s: string) => string; who: string; can: (p: Perm) => boolean };
export const Ctx = createContext<AdminCtx>({ lang: "ar", A: (s) => s, who: "", can: () => true });
export const useAdmin = () => useContext(Ctx);

export const ST_LABEL: Record<OrderStatus, string> = { new: "New", confirmed: "Confirmed", preparing: "Preparing", out: "Out for delivery", ready: "Ready for pickup", done: "Completed", cancelled: "Cancelled" };
const ST_CLS: Record<OrderStatus, string> = { new: "bg-blue-50 text-blue-700", confirmed: "bg-brand-50 text-brand-700", preparing: "bg-amber-50 text-amber-700", out: "bg-orange-50 text-accent", ready: "bg-orange-50 text-accent", done: "bg-green-50 text-good", cancelled: "bg-red-50 text-bad" };
export function StatusPill({ s }: { s: OrderStatus }) { const { A } = useAdmin(); return <span className={cn("inline-block rounded-full px-2.5 py-0.5 text-xs font-bold", ST_CLS[s])}>{A(ST_LABEL[s])}</span>; }

export function Panel({ title, actions, children, className }: { title?: string; actions?: React.ReactNode; children: React.ReactNode; className?: string }) {
  const { A } = useAdmin();
  return (<section className={cn("mb-5 overflow-x-auto rounded-2xl bg-white p-4 shadow-card sm:p-5", className)}>
    {(title || actions) && <div className="mb-3 flex flex-wrap items-center justify-between gap-2">{title && <h2 className="text-lg font-extrabold">{A(title)}</h2>}<div className="flex flex-wrap gap-2">{actions}</div></div>}
    {children}</section>);
}
export function Btn({ children, variant = "primary", className, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "danger" | "link" }) {
  return <button data-ripple {...p} className={cn("inline-flex min-h-9 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-bold transition disabled:opacity-50",
    variant === "primary" && "bg-brand-600 text-white hover:bg-brand-700", variant === "ghost" && "border-[1.5px] border-brand-600 text-brand-700 hover:bg-brand-50",
    variant === "danger" && "bg-bad text-white", variant === "link" && "min-h-0 px-0 text-brand-600 underline", className)}>{children}</button>;
}
export function Tag({ children, tone = "brand" }: { children: React.ReactNode; tone?: "brand" | "good" | "warn" | "bad" }) {
  return <span className={cn("ms-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-bold", tone === "brand" && "bg-sand text-brand-700", tone === "good" && "bg-green-50 text-good", tone === "warn" && "bg-[#fff4e5] text-warn", tone === "bad" && "bg-[#fdecea] text-bad")}>{children}</span>;
}
export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return <Sw.Root checked={checked} onCheckedChange={onChange} aria-label={label} className="relative h-6 w-11 shrink-0 rounded-full bg-[#cfcabd] transition data-[state=checked]:bg-brand-600">
    <Sw.Thumb className="block h-[18px] w-[18px] translate-x-[3px] rounded-full bg-white shadow transition-all duration-200 [[role=switch]:active>&]:w-[24px] data-[state=checked]:[[role=switch]:active>&]:translate-x-[17px] rtl:data-[state=checked]:[[role=switch]:active>&]:-translate-x-[17px] data-[state=checked]:translate-x-[23px] rtl:-translate-x-[3px] rtl:data-[state=checked]:-translate-x-[23px]" /></Sw.Root>;
}
export const inputCls = "w-full rounded-xl border-[1.5px] border-line bg-white px-3 py-2 outline-none focus:border-brand-500";

// ---- form fields ----
export type FieldDef = { k: string; label: string; type?: "text" | "number" | "bi" | "bitext" | "textarea" | "check" | "select" | "color" | "email" | "date" | "image" | "video"; options?: [string, string][]; step?: string; min?: number; help?: string; req?: boolean; rows?: number };
export function Fields({ defs, value, onChange }: { defs: FieldDef[]; value: Record<string, unknown>; onChange: (k: string, v: unknown) => void }) {
  const { A, lang } = useAdmin();
  return (<div className="grid gap-3">{defs.map((f) => {
    const v = value[f.k];
    if (f.type === "bi" || f.type === "bitext") {
      const b = (v as Bi) || { en: "", ar: "" }; const Tag = f.type === "bitext" ? "textarea" : "input";
      return (<div key={f.k} className="grid gap-3 sm:grid-cols-2">{(["en", "ar"] as const).map((l) => (
        <label key={l} className="grid gap-1"><span className="text-sm font-semibold">{A(f.label)} ({l === "en" ? "English" : "عربي"})</span>
          <Tag dir={l === "ar" ? "rtl" : "ltr"} rows={f.type === "bitext" ? 4 : undefined} required={f.req} name={`${f.k}.${l}`} className={inputCls} value={b[l] || ""} onChange={(e) => onChange(f.k, { ...b, [l]: e.target.value })} /></label>))}</div>);
    }
    if (f.type === "image" || f.type === "video") return (<div key={f.k} className="grid gap-1"><span className="text-sm font-semibold">{A(f.label)}</span>
      <MediaInput value={String(v ?? "")} onChange={(x) => onChange(f.k, x)} kind={f.type} lang={lang} testid={`f-${f.k}`} />{f.help && <small className="text-muted">{A(f.help)}</small>}</div>);
    if (f.type === "check") return <label key={f.k} className="flex items-center gap-2.5"><Switch checked={!!v} onChange={(x) => onChange(f.k, x)} label={f.label} />{A(f.label)}</label>;
    return (<label key={f.k} className="grid gap-1"><span className="text-sm font-semibold">{A(f.label)}</span>
      {f.type === "select" ? <select name={f.k} className={inputCls} value={String(v ?? "")} onChange={(e) => onChange(f.k, e.target.value)}>{f.options!.map(([o, l]) => <option key={o} value={o}>{A(l)}</option>)}</select>
        : f.type === "textarea" ? <textarea name={f.k} rows={f.rows || 3} className={inputCls} value={String(v ?? "")} onChange={(e) => onChange(f.k, e.target.value)} />
        : <input name={f.k} type={f.type || "text"} step={f.step} min={f.min} required={f.req} className={cn(inputCls, f.type === "color" && "h-11 p-1")} value={v == null ? "" : String(v)}
            onChange={(e) => onChange(f.k, f.type === "number" ? (e.target.value === "" ? null : Number(e.target.value)) : e.target.value)} />}
      {f.help && <small className="text-muted">{A(f.help)}</small>}</label>);
  })}</div>);
}
export function useForm<T extends object>(init: T) {
  const [v, setV] = useState<T>(init);
  return [v, (k: string, x: unknown) => setV((o) => ({ ...o, [k]: x })), setV] as const;
}

export function Modal({ open, onClose, title, children, footer, wide = true }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; footer?: React.ReactNode; wide?: boolean }) {
  const { A } = useAdmin();
  return (<Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
    <Dialog.Portal><Dialog.Overlay className="fixed inset-0 z-50 bg-black/40" />
      <Dialog.Content aria-describedby={undefined} className={cn("fixed left-1/2 top-1/2 z-50 flex max-h-[92dvh] -translate-x-1/2 -translate-y-1/2 flex-col rounded-2xl bg-white shadow-2xl", wide ? "w-[min(860px,96vw)]" : "w-[min(440px,92vw)]")} data-testid="modal">
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5"><Dialog.Title className="text-lg font-extrabold">{A(title)}</Dialog.Title>
          <Dialog.Close className="grid size-9 place-items-center rounded-full hover:bg-sand" aria-label={A("Close")}><X className="size-5" /></Dialog.Close></div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>}
      </Dialog.Content></Dialog.Portal></Dialog.Root>);
}
export function useConfirm() {
  const { A } = useAdmin();
  const [st, setSt] = useState<{ msg: string; res: (b: boolean) => void } | null>(null);
  const ask = (msg: string) => new Promise<boolean>((res) => setSt({ msg, res }));
  const ui = (<Modal open={!!st} wide={false} onClose={() => { st?.res(false); setSt(null); }} title="Are you sure?"
    footer={<><Btn variant="ghost" onClick={() => { st?.res(false); setSt(null); }}>{A("Cancel")}</Btn><Btn variant="danger" onClick={() => { st?.res(true); setSt(null); }} data-testid="yes">{A("Yes")}</Btn></>}>
    <p>{st ? A(st.msg) : ""}</p></Modal>);
  return [ask, ui] as const;
}
export function Kpi({ label, value, sub, hot }: { label: string; value: string | number; sub: string; hot?: boolean }) {
  const { A } = useAdmin();
  return <div className={cn("grid gap-0.5 rounded-2xl p-4 shadow-card", hot ? "bg-accent text-white" : "bg-white")}>
    <small className={cn("font-semibold", hot ? "text-white/85" : "text-muted")}>{A(label)}</small><b className={cn("text-2xl", !hot && "text-brand-700")}>{value}</b><span className={cn("text-sm", hot ? "text-white/85" : "text-muted")}>{A(sub)}</span></div>;
}
export const Table = ({ children, className }: { children: React.ReactNode; className?: string }) => <table className={cn("w-full border-collapse text-sm [&_td]:border-b [&_td]:border-[#f0ece3] [&_td]:p-2 [&_th]:border-b [&_th]:border-line [&_th]:p-2 [&_th]:text-start [&_th]:text-xs [&_th]:font-semibold [&_th]:uppercase [&_th]:text-muted", className)}>{children}</table>;
