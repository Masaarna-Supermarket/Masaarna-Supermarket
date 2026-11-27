"use client";
// Edit-layout wrapper for a home block: outline + toolbar (name, up/down, drag, hide). Customers see only the block.
import { ArrowDown, ArrowUp, Eye, EyeOff, GripVertical } from "lucide-react";
import { useStudio } from "@/lib/studio";
import { useShop } from "@/lib/store";
import { HOME_BLOCKS, resolveLayout } from "@/lib/theme";
import { pick } from "@/lib/i18n";
import { useLang } from "../Providers";
import { cn } from "@/lib/util";

export function moveBlock(from: number, to: number) {
  const st = useStudio.getState();
  const cur = [...(st.draftLayout || resolveLayout(useShop.getState().settings.homeLayout))];
  if (to < 0 || to >= cur.length || from === to) return;
  const [x] = cur.splice(from, 1); cur.splice(to, 0, x);
  st.set({ draftLayout: cur });
}
export function toggleBlock(id: string) {
  const st = useStudio.getState();
  const cur = (st.draftLayout || resolveLayout(useShop.getState().settings.homeLayout)).map((b) => (b.id === id ? { ...b, hidden: !b.hidden } : b));
  st.set({ draftLayout: cur });
}

export function EditBlock({ id, index, count, hidden, children }: { id: string; index: number; count: number; hidden: boolean; children: React.ReactNode }) {
  const lang = useLang(); const editing = useStudio((s) => s.tool === "layout");
  if (!editing) return hidden ? null : <>{children}</>;
  const name = pick(lang, HOME_BLOCKS.find((b) => b.id === id)?.name);
  const btn = "grid size-8 place-items-center rounded-full bg-white/15 hover:bg-white/30 disabled:opacity-30";
  const bar = (
    <div className={cn("z-20 flex items-center gap-1 rounded-full bg-ink/90 py-1 pe-1 ps-1.5 text-sm font-bold text-white shadow-lift", hidden ? "" : "absolute -top-3 start-3")} data-testid={`eb-bar-${id}`}>
      <span className="grid size-8 cursor-grab place-items-center" draggable onDragStart={(e) => e.dataTransfer.setData("text/plain", String(index))} title="drag"><GripVertical className="size-4" /></span>
      <span className="px-1">{name}</span>
      <button className={btn} disabled={index === 0} onClick={() => moveBlock(index, index - 1)} aria-label="up" data-testid={`eb-up-${id}`}><ArrowUp className="size-4" /></button>
      <button className={btn} disabled={index === count - 1} onClick={() => moveBlock(index, index + 1)} aria-label="down" data-testid={`eb-down-${id}`}><ArrowDown className="size-4" /></button>
      <button className={btn} onClick={() => toggleBlock(id)} aria-label={hidden ? "show" : "hide"} data-testid={`eb-hide-${id}`}>{hidden ? <Eye className="size-4" /> : <EyeOff className="size-4" />}</button>
    </div>
  );
  const drop = { onDragOver: (e: React.DragEvent) => e.preventDefault(), onDrop: (e: React.DragEvent) => { e.preventDefault(); moveBlock(Number(e.dataTransfer.getData("text/plain")), index); } };
  // hidden blocks stay as a compact bar so the layout keeps its shape
  if (hidden) return <div {...drop} className="my-3 flex items-center gap-2 rounded-2xl border-2 border-dashed border-line bg-white/60 p-2 opacity-80" data-testid={`eb-hidden-${id}`}>{bar}</div>;
  return <div {...drop} data-edit-block={id} className="my-5">{bar}<div className="pointer-events-auto">{children}</div></div>;
}
