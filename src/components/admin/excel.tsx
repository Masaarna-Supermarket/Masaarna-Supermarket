"use client";
// Excel tools for every admin list (D-48): download a template (with help sheet + examples), export, and bulk import with a dry run.
// .xlsx via ExcelJS (loaded only when used); .csv still accepted.
import { useEffect, useRef, useState } from "react";
import Papa from "papaparse";
import { toast } from "sonner";
import { ChevronDown, Download, FileSpreadsheet, Upload } from "lucide-react";
import { cn } from "./util";
import { Btn, Modal, useAdmin } from "./kit";
import { RingStatus } from "@/components/ui/moments";

export type XCol<T> = {
  key: string; en: string; ar: string;            // column name (row 1) + help text
  get: (x: T) => unknown;                          // value for export
  set?: (x: T, v: string) => void | string;        // apply imported text; return a string = error
  example?: [unknown, unknown?];                   // template rows
  list?: string[];                                 // drop-down choices in Excel
  width?: number; req?: boolean;
  aliases?: string[];                              // other header names accepted on upload (Phenix / Arabic headers)
};
export type XDef<T> = {
  name: string; file: string;                      // "Products", "masaarna-products"
  cols: XCol<T>[];
  keyOf: (x: T) => string;                         // id / code
  findKey: (row: Record<string, string>) => string;// key from an imported row ("" = new)
  blank: () => T;
  prepare?: (x: T) => string | void;              // after all cells are read (e.g. turn offer columns into prices)
  validate?: (x: T) => string | null;              // error text or null
  save?: (x: T) => Promise<void>;                  // undefined = export only
  extraHelp?: [string, string][];                  // more lines on the help sheet [en, ar]
  csv?: { file: string; bom?: boolean };           // also offer a plain CSV export (e.g. Talabat SFTP file)
};

const BOOL = (v: string) => !["0", "no", "false", "لا", "n", ""].includes(v.trim().toLowerCase());
export const xbool = BOOL;
export const xnum = (v: string) => { const n = parseFloat(v.replace(/,/g, "")); return Number.isFinite(n) ? n : NaN; };

async function exceljs() { const m = await import("exceljs"); return (m as unknown as { default?: typeof m }).default || m; }

/** Build and download an .xlsx: sheet "Data" (+ "Help" when it is a template). */
export async function writeXlsx<T>(def: XDef<T>, rows: T[], template: boolean, file = def.file) {
  const X = await exceljs(); const wb = new X.Workbook(); wb.creator = "Masaarna admin";
  const ws = wb.addWorksheet("Data", { views: [{ state: "frozen", ySplit: 1, rightToLeft: false }] });
  ws.columns = def.cols.map((c) => ({ header: c.key, key: c.key, width: c.width || Math.max(12, Math.min(40, c.key.length + 6)) }));
  const head = ws.getRow(1); head.font = { bold: true, color: { argb: "FFFFFFFF" } }; head.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF5F7249" } };
  def.cols.forEach((c, i) => { head.getCell(i + 1).note = `${c.en}\n${c.ar}${c.req ? "\n(required / مطلوب)" : ""}`; });
  const data = template ? [0, 1].map((n) => def.cols.map((c) => c.example?.[n] ?? "")).filter((r) => r.some((v) => v !== "")) : rows.map((r) => def.cols.map((c) => { const v = c.get(r); return v == null ? "" : v; }));
  for (const r of data) ws.addRow(r);
  const last = Math.max(data.length + 1, 500);
  const lists = def.cols.some((c) => c.list?.length) ? wb.addWorksheet("Lists", { state: "veryHidden" }) : null; let lc = 0;
  def.cols.forEach((c, i) => { if (!c.list?.length || !lists) return; lc++; const L = lists.getColumn(lc).letter;
    c.list.forEach((v, n) => { lists.getCell(`${L}${n + 1}`).value = v; });
    const col = ws.getColumn(i + 1).letter, ref = `Lists!$${L}$1:$${L}$${c.list.length}`;
    for (let r = 2; r <= last; r++) ws.getCell(`${col}${r}`).dataValidation = { type: "list", allowBlank: true, showErrorMessage: true, formulae: [ref] }; });
  if (template) {
    const h = wb.addWorksheet("Help - تعليمات", { views: [{ rightToLeft: false }] });
    h.columns = [{ header: "Column", width: 18 }, { header: "What to write (English)", width: 60 }, { header: "ماذا تكتب (عربي)", width: 60 }, { header: "Example", width: 24 }];
    h.getRow(1).font = { bold: true };
    for (const c of def.cols) h.addRow([c.key + (c.req ? " *" : ""), c.en, c.ar, c.example?.[0] ?? ""]);
    h.addRow([]);
    for (const [en, ar] of [
      ["Fill the Data sheet, one row per item. Keep row 1 (column names) as it is.", "املأ ورقة Data، صف لكل عنصر. لا تغيّر الصف الأول (أسماء الأعمدة)."],
      ["Rows whose id/code already exists are UPDATED; empty cells keep the old value. Other rows are ADDED.", "الصفوف التي رقمها موجود تُحدَّث، والخلايا الفارغة تبقي القيمة القديمة. باقي الصفوف تُضاف."],
      ["Delete the 2 example rows before uploading. Upload → Dry run → check → Write changes.", "احذف صفّي المثال قبل الرفع. رفع ← تجربة ← مراجعة ← حفظ التغييرات."],
      ["* = required for new rows. Yes/No columns: 1 = yes, 0 = no.", "* = مطلوب للصفوف الجديدة. أعمدة نعم/لا: 1 = نعم، 0 = لا."],
      ...(def.extraHelp || [])]) h.addRow(["", en, ar]);
    h.getColumn(2).alignment = h.getColumn(3).alignment = { wrapText: true, vertical: "top" };
  }
  const buf = await wb.xlsx.writeBuffer();
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  a.download = `${file}${template ? "-template" : ""}.xlsx`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/** Plain CSV (UTF-8), e.g. the Talabat SFTP assortment file. */
export function writeCsv<T>(def: XDef<T>, rows: T[], file = "") {
  const esc = (v: unknown) => { const t = v == null ? "" : String(v); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  const text = [def.cols.map((c) => c.key), ...rows.map((r) => def.cols.map((c) => c.get(r)))].map((r) => r.map(esc).join(",")).join("\n") + "\n";
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([(def.csv?.bom || !def.csv ? "\uFEFF" : "") + text], { type: "text/csv;charset=utf-8" }));
  a.download = file ? `${file}.csv` : def.csv?.file || `${def.file}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/** Read the first sheet (or "Data") of an .xlsx, or a .csv, as rows of text. */
export async function readRows(file: File): Promise<string[][]> {
  if (/\.csv$/i.test(file.name) || file.type === "text/csv") {
    return new Promise((res, rej) => Papa.parse<string[]>(file, { skipEmptyLines: true, complete: (r) => res(r.data.map((x) => x.map((c) => String(c ?? "").replace(/^﻿/, "")))), error: rej }));
  }
  const X = await exceljs(); const wb = new X.Workbook(); await wb.xlsx.load(await file.arrayBuffer());
  const ws = wb.getWorksheet("Data") || wb.worksheets[0]; const out: string[][] = [];
  const text = (v: unknown): string => {
    if (v == null) return ""; if (v instanceof Date) return v.toISOString();
    if (typeof v === "object") { const o = v as { text?: string; result?: unknown; richText?: { text: string }[]; hyperlink?: string };
      if (o.richText) return o.richText.map((t) => t.text).join(""); if (o.text != null) return String(o.text); if (o.result != null) return String(o.result); if (o.hyperlink) return o.hyperlink; return ""; }
    return String(v);
  };
  ws?.eachRow({ includeEmpty: false }, (row) => { const r: string[] = []; for (let i = 1; i <= ws.columnCount; i++) r.push(text(row.getCell(i).value).trim()); if (r.some(Boolean)) out.push(r); });
  return out;
}

/** Exports exactly the rows on the screen (after the filters) or the ticked ones, with a choice of file. */
export type XChoice<T> = { key: string; label: string; help?: string; def: XDef<T>; csv?: boolean; rows?: (l: T[]) => T[] };
export function ExportList<T>({ rows, choices, label, tag = "", testid, dark }: { rows: T[]; choices: XChoice<T>[]; label: string; tag?: string; testid: string; dark?: boolean }) {
  const { A } = useAdmin(); const [open, setOpen] = useState(false), [busy, setBusy] = useState(false); const box = useRef<HTMLSpanElement>(null);
  useEffect(() => { if (!open) return; const f = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false); }; addEventListener("pointerdown", f); addEventListener("keydown", f); return () => { removeEventListener("pointerdown", f); removeEventListener("keydown", f); }; }, [open]);
  const day = new Date().toLocaleDateString("en-CA"), safe = tag.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  const go = async (c: XChoice<T>) => { setOpen(false); setBusy(true); const l = c.rows ? c.rows(rows) : rows, file = `${c.def.file}${safe ? "-" + safe : ""}-${day}`;
    try { if (c.csv) writeCsv(c.def, l, c.def.csv ? "" : file); else await writeXlsx(c.def, l, false, file); toast.success(`${A("File saved")}: ${l.length} ${A(l.length === 1 ? "row" : "rows")}`); } catch (e) { toast.error(String((e as Error).message || e), { duration: 6000 }); } setBusy(false); };
  const b = cn("inline-flex min-h-10 items-center gap-1.5 border-[1.5px] text-sm font-bold disabled:opacity-40", dark ? "border-white/40 bg-white/10 text-white hover:bg-white/20" : "border-brand-600 bg-white text-brand-700 hover:bg-brand-50");
  return (<span ref={box} className="relative inline-flex" data-testid={testid}>
    <button type="button" disabled={busy || !rows.length} onClick={() => void go(choices[0])} className={cn(b, "px-3.5", choices.length > 1 ? "rounded-s-full border-e-0" : "rounded-full")} data-testid={`${testid}-export`}><Download className="size-4" />{busy ? A("Preparing the file…") : `${A(label)} (${rows.length})`}</button>
    {choices.length > 1 && <button type="button" disabled={busy || !rows.length} aria-expanded={open} aria-haspopup="menu" aria-label={A("Other file types")} title={A("Other file types")} onClick={() => setOpen(!open)} className={cn(b, "rounded-e-full px-2.5")} data-testid={`${testid}-menu`}><ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} /></button>}
    {open && <span role="menu" className="absolute end-0 top-full z-30 mt-1.5 grid w-72 max-w-[88vw] gap-0.5 rounded-2xl border border-line bg-white p-1.5 text-ink shadow-2xl">{choices.map((c) => (
      <button key={c.key} type="button" role="menuitem" onClick={() => void go(c)} className="rounded-xl px-3 py-2 text-start hover:bg-cream" data-testid={`${testid}-${c.key}`}><b className="block text-sm">{A(c.label)}</b>{c.help && <small className="block leading-snug text-muted">{A(c.help)}</small>}</button>))}</span>}
  </span>);
}

/** Template / Export / Import buttons + import dry-run window, for one list. */
export function ExcelBar<T>({ def, rows, exportRows, testid = "xl", only, labels = {} }: { def: XDef<T>; rows: T[]; exportRows?: T[]; testid?: string; only?: ("template" | "export" | "import" | "csv")[]; labels?: Partial<Record<"template" | "export" | "import" | "csv", string>> }) {
  const show = (k: "template" | "export" | "import" | "csv") => (!only || only.includes(k)) && (k === "csv" ? !!def.csv : k === "export" ? true : !!def.save);
  const { A } = useAdmin();
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [which, setWhich] = useState("");
  const [plan, setPlan] = useState<{ add: T[]; upd: T[]; errs: string[]; unknown: string[] } | null>(null);
  const run = async (f: () => Promise<void>) => { setBusy(true); try { await f(); } catch (e) { toast.error(String((e as Error).message || e), { duration: 6000 }); } setBusy(false); };
  const load = (file: File) => run(async () => {
    const data = await readRows(file); if (data.length < 2) throw new Error(A("The file has no rows."));
    const norm = (h: string) => h.trim().toLowerCase().replace(/\s*\*$/, "").replace(/[\s-]+/g, "_");
    const alias = new Map<string, string>(); for (const c of def.cols) for (const a of c.aliases || []) alias.set(norm(a), c.key);
    const head = data[0].map((h) => { const n = norm(h); return alias.get(n) || n; });
    const known = new Set(def.cols.map((c) => c.key)); const unknown = data[0].filter((_, i) => head[i] && !known.has(head[i]));
    const add: T[] = [], upd: T[] = [], errs: string[] = [];
    data.slice(1).forEach((r, n) => {
      const row: Record<string, string> = Object.fromEntries(head.map((h, i) => [h, (r[i] ?? "").trim()]));
      if (Object.values(row).every((v) => !v) || (row[def.cols[0].key] || "").startsWith("#")) return;
      const k = def.findKey(row); const old = k ? rows.find((x) => def.keyOf(x) === k) : undefined;
      const item = old ? structuredClone(old) : def.blank();
      for (const c of def.cols) { const v = row[c.key]; if (v === undefined || v === "" || !c.set) continue; const e = c.set(item, v); if (typeof e === "string") errs.push(`${A("Row")} ${n + 2} · ${c.key}: ${e}`); }
      if (!old) for (const c of def.cols) if (c.req && !row[c.key]) errs.push(`${A("Row")} ${n + 2} · ${c.key}: ${A("required")}`);
      const pe = def.prepare?.(item); if (typeof pe === "string") errs.push(`${A("Row")} ${n + 2}: ${A(pe)}`);
      const bad = def.validate?.(item); if (bad) errs.push(`${A("Row")} ${n + 2}: ${A(bad)}`);
      (old ? upd : add).push(item);
    });
    setPlan({ add, upd, errs, unknown });
  });
  const apply = () => run(async () => { for (const x of [...plan!.upd, ...plan!.add]) await def.save!(x); toast.success(`${A("Done")}: +${plan!.add.length} / ${plan!.upd.length}`); setPlan(null); setOpen(false); });
  return (<>
    <span className="inline-flex flex-wrap gap-1.5" data-testid={testid}>
      {show("template") && <Btn variant="ghost" disabled={busy} onClick={() => { setWhich("template"); run(() => writeXlsx(def, [], true)); }} data-testid={`${testid}-template`}>{which === "template" && <RingStatus busy={busy} />}{which !== "template" && <FileSpreadsheet className="size-4" />}{A(labels.template || "Excel template")}</Btn>}
      {show("export") && <Btn variant="ghost" disabled={busy} onClick={() => { setWhich("export"); run(() => writeXlsx(def, exportRows || rows, false)); }} data-testid={`${testid}-export`}>{which === "export" && <RingStatus busy={busy} />}{which !== "export" && <Download className="size-4" />}{A(labels.export || "Export Excel")}</Btn>}
      {show("csv") && <Btn variant="ghost" disabled={busy} onClick={() => { setWhich("csv"); run(async () => writeCsv(def, exportRows || rows)); }} data-testid={`${testid}-csv`}>{which === "csv" && <RingStatus busy={busy} />}{which !== "csv" && <Download className="size-4" />}{A(labels.csv || "Export CSV")}</Btn>}
      {show("import") && <Btn variant="ghost" disabled={busy} onClick={() => { setPlan(null); setOpen(true); }} data-testid={`${testid}-import`}><Upload className="size-4" />{A(labels.import || "Upload Excel")}</Btn>}
    </span>
    {open && <Modal open onClose={() => setOpen(false)} title={`${A("Upload Excel")}: ${A(def.name)}`}
      footer={plan ? <><Btn variant="ghost" onClick={() => setPlan(null)}>{A("Choose another file")}</Btn><Btn disabled={busy || !!plan.errs.length || !(plan.add.length + plan.upd.length)} onClick={apply} data-testid={`${testid}-apply`}>{A("Write changes")}</Btn></> : undefined}>
      <p className="mb-3 text-sm text-muted">{A("Use the Excel template (or an export). Rows with a known id/code are updated, empty cells keep the old value; other rows are added. Nothing is saved until you press Write changes.")}</p>
      {!plan && <input type="file" accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" aria-label={A("Choose a file")} onChange={(e) => e.target.files?.[0] && load(e.target.files[0])} data-testid={`${testid}-file`} />}
      {plan && <div className="grid gap-2" data-testid={`${testid}-plan`}>
        <p className="rounded-xl bg-cream p-3 font-bold">{plan.add.length} {A("would be added")} · {plan.upd.length} {A("would be updated")}</p>
        {plan.unknown.length > 0 && <p className="text-sm text-warn">{A("Ignored columns")}: {plan.unknown.join(", ")}</p>}
        {plan.errs.length > 0 && <div className="max-h-56 overflow-auto rounded-xl bg-[#fdecea] p-3 text-sm text-[#7a1c15]" data-testid={`${testid}-errs`}><b>{A("Fix these rows first")}:</b><ul className="ms-5 list-disc">{plan.errs.slice(0, 50).map((e) => <li key={e}>{e}</li>)}</ul></div>}
      </div>}
    </Modal>}
  </>);
}
