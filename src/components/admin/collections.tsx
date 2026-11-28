"use client";
// Home collections (D-52): Most popular / Bestsellers / New arrivals. Pin items (one by one, bulk, or Excel "lists" column),
// choose how each list fills: pinned + automatic (mix), pinned only (manual) or automatic only.
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Pin, X } from "lucide-react";
import { useShop } from "@/lib/store";
import type { Settings } from "@/lib/types";
import { collection, LIST_KEYS, listMode, type ListKey, type ListMode } from "@/lib/catalog-helpers";
import { Btn, Panel, Tag, inputCls, useAdmin } from "./kit";
import { cn, pickT } from "./util";

export const LIST_NAMES: Record<ListKey, string> = { popular: "Most popular", best: "Bestsellers", new: "New arrivals" };

/** Put a product in exactly these lists (keeps the order of other pins). */
export function setPins(s: Settings, id: string, lists: ListKey[]): NonNullable<Settings["collections"]> {
  const out: NonNullable<Settings["collections"]> = { ...(s.collections || {}) };
  for (const k of LIST_KEYS) {
    const cur = out[k]?.pins || [], has = cur.includes(id), want = lists.includes(k);
    if (has === want) continue;
    out[k] = { ...(out[k] || {}), pins: want ? [...cur, id] : cur.filter((x) => x !== id) };
  }
  return out;
}

export function CollectionsPanel() {
  const { lang, A } = useAdmin(); const shop = useShop();
  const [k, setK] = useState<ListKey>("popular"), [q, setQ] = useState("");
  const cfg = shop.settings.collections?.[k] || {}, pins = cfg.pins || [], mode = listMode(shop.settings, k);
  const save = async (next: { mode?: ListMode; pins?: string[] }) => { await shop.saveSettings({ collections: { ...(shop.settings.collections || {}), [k]: { ...cfg, ...next } } }); toast.success(A("Saved")); };
  const byId = (id: string) => shop.products.find((p) => p.id === id);
  const preview = useMemo(() => collection(shop.products.filter((p) => p.stock > 0), shop.settings, k, 10), [shop.products, shop.settings, k]);
  const found = q.trim().length < 2 ? [] : shop.products.filter((p) => p.active && !pins.includes(p.id) && [p.name.en, p.name.ar, p.brand, p.code, p.barcode].join(" ").toLowerCase().includes(q.toLowerCase())).slice(0, 8);
  const move = (i: number, d: number) => { const a = [...pins]; const j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; void save({ pins: a }); };
  return (<Panel title="Home collections (Most popular · Bestsellers · New arrivals)">
    <div className="mb-3 flex flex-wrap gap-1.5" role="tablist">{LIST_KEYS.map((x) => (
      <button key={x} role="tab" aria-selected={x === k} onClick={() => setK(x)} data-testid={`col-${x}`} className={cn("rounded-full px-4 py-1.5 font-bold", x === k ? "bg-brand-600 text-white" : "bg-cream")}>
        {A(LIST_NAMES[x])} <small className="opacity-75">({(shop.settings.collections?.[x]?.pins || []).length})</small></button>))}</div>
    <div className="mb-3 flex flex-wrap items-center gap-2"><span className="text-sm font-bold">{A("How the list fills")}</span>
      <select className={cn(inputCls, "max-w-xs")} value={mode} onChange={(e) => save({ mode: e.target.value as ListMode })} data-testid="col-mode">
        <option value="mix">{A("Pinned first, then automatic")}</option><option value="manual">{A("Pinned items only")}</option><option value="auto">{A("Automatic only")}</option></select>
      <small className="text-muted">{A(k === "best" ? "Automatic = most sold" : k === "new" ? "Automatic = newest added" : "Automatic = most viewed / ordered")}</small></div>
    <div className="grid gap-3 md:grid-cols-2">
      <div><b className="mb-1 block text-sm"><Pin className="me-1 inline size-4" />{A("Pinned (in this order)")}</b>
        {!pins.length ? <p className="text-sm text-muted">{A("Nothing pinned yet. Search below, or select products in Products → bulk “Add to …”.")}</p> :
          <ol className="grid gap-1" data-testid="col-pins">{pins.map((id, i) => { const p = byId(id); return (<li key={id} className="flex items-center gap-2 rounded-lg bg-cream/70 px-2 py-1">
            <b className="w-5 text-xs text-muted">{i + 1}</b><span className="text-lg">{p?.emoji}</span><span className="flex-1 truncate text-sm">{p ? pickT(lang, p.name) : id}</span>
            {p && !p.active && <Tag tone="warn">{A("Hidden")}</Tag>}{p && p.stock <= 0 && <Tag tone="bad">{A("Out of stock")}</Tag>}
            <button onClick={() => move(i, -1)} aria-label="up" className="p-1"><ArrowUp className="size-4" /></button><button onClick={() => move(i, 1)} aria-label="down" className="p-1"><ArrowDown className="size-4" /></button>
            <button onClick={() => save({ pins: pins.filter((x) => x !== id) })} aria-label="remove" className="p-1 text-bad"><X className="size-4" /></button></li>); })}</ol>}
        <input className={cn(inputCls, "mt-2")} placeholder={A("Add a product: type a name, code or barcode…")} value={q} onChange={(e) => setQ(e.target.value)} data-testid="col-search" />
        {found.length > 0 && <div className="mt-1 grid gap-1 rounded-xl border border-line bg-white p-1">{found.map((p) => (
          <button key={p.id} onClick={() => { void save({ pins: [...pins, p.id] }); setQ(""); }} className="flex items-center gap-2 rounded-lg px-2 py-1 text-start hover:bg-cream" data-testid="col-add">
            <span className="text-lg">{p.emoji}</span><span className="flex-1 truncate text-sm">{pickT(lang, p.name)}</span><small className="text-muted">{p.brand}</small></button>))}</div>}
        {pins.length > 0 && <Btn variant="link" className="mt-2" onClick={() => save({ pins: [] })}>{A("Remove all pins")}</Btn>}
      </div>
      <div><b className="mb-1 block text-sm">{A("What customers see on the home page (first 10, in stock)")}</b>
        <ol className="grid gap-1 text-sm" data-testid="col-preview">{preview.map((p, i) => <li key={p.id} className="flex items-center gap-2 truncate"><b className="w-5 text-xs text-muted">{i + 1}</b>{pins.includes(p.id) && <Pin className="size-3.5 text-accent" />}{p.emoji} {pickT(lang, p.name)}</li>)}</ol></div>
    </div>
  </Panel>);
}
