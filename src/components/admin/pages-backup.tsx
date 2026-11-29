"use client";
// Restore points (D-51): daily automatic backup (14 kept) + Backup now + Download (off-site copy) + Restore with preview.
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { DatabaseBackup, Download, History, RotateCcw } from "lucide-react";
import { useShop, type BackupInfo, type BackupTable } from "@/lib/store";
import { Btn, Modal, Panel, Table, Tag, useAdmin, useConfirm } from "./kit";
import { fmtDate } from "./util";

const TABLES: [BackupTable, string][] = [["products", "Products"], ["categories", "Categories"], ["features", "Features & brands"], ["batches", "Batches & expiry (admin)"], ["banners", "Home banners"], ["zones", "Delivery zones"], ["coupons", "Coupons"], ["settings", "Settings"], ["orders", "Orders"]];

export function BackupsPanel() {
  const { lang, A } = useAdmin(); const shop = useShop(); const [ask, cUi] = useConfirm();
  const listBackups = useShop((s) => s.listBackups);
  const [list, setList] = useState<BackupInfo[] | null>(null), [busy, setBusy] = useState(false), [pick, setPick] = useState<BackupInfo | null>(null);
  const [tables, setTables] = useState<BackupTable[]>(["products", "categories", "features", "batches", "banners", "zones", "coupons", "settings"]);
  const load = useCallback(() => listBackups().then(setList).catch((e) => { setList([]); toast.error(String(e.message || e), { duration: 6000 }); }), [listBackups]);
  useEffect(() => { void load(); }, [load]);
  const kind = (k: string) => (k === "daily" ? A("Daily (automatic)") : k === "pre-restore" ? A("Safety copy before restore") : A("Manual"));
  const download = async (b: BackupInfo) => {
    const d = await shop.backupData(b.id);
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(d)], { type: "application/json" }));
    a.download = `masaarna-backup-${new Date(b.at).toISOString().slice(0, 16).replace(/[:T]/g, "-")}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  const restore = async () => {
    if (!pick || !tables.length) return;
    if (!(await ask(`${A("Restore")} ${tables.map((t) => A(TABLES.find((x) => x[0] === t)![1])).join(", ")} ${A("from")} ${fmtDate(Date.parse(pick.at), lang)}? ${A("Today's versions are saved first as a safety copy.")}`))) return;
    setBusy(true);
    try { await shop.restoreBackup(pick.id, tables); toast.success(A("Restored")); setPick(null); await load(); } catch (e) { toast.error(String((e as Error).message || e), { duration: 8000 }); }
    setBusy(false);
  };
  return (<Panel title="Backups & restore points" actions={<Btn disabled={busy} data-testid="backup-now" onClick={async () => { setBusy(true); try { await shop.backupNow(); toast.success(A("Backup saved")); await load(); } catch (e) { toast.error(String((e as Error).message || e), { duration: 6000 }); } setBusy(false); }}><DatabaseBackup className="size-4" />{A("Backup now")}</Btn>}>
    <p className="mb-3 text-sm text-muted">{A(shop.live ? "A full copy (products, categories, banners, zones, coupons, settings, orders) is saved automatically every night at 3:00 and kept 14 days. Download one now and then to keep a copy outside Supabase." : "Test version: backups are kept in this browser (last 5).")}</p>
    {list === null ? <p className="text-muted">…</p> : !list.length ? <p className="text-muted">{A("No backups yet.")}</p> :
      <Table><thead><tr><th>{A("When")}</th><th>{A("Type")}</th><th>{A("Products")}</th><th>{A("Orders")}</th><th>{A("Size")}</th><th /></tr></thead>
        <tbody>{list.map((b) => (<tr key={b.id} data-testid="backup-row"><td>{fmtDate(Date.parse(b.at), lang)}</td><td><Tag tone={b.kind === "daily" ? "good" : b.kind === "manual" ? "brand" : "warn"}>{kind(b.kind)}</Tag></td>
          <td>{b.counts.products ?? "—"}</td><td>{b.counts.orders ?? "—"}</td><td>{Math.round(b.bytes / 1024)} KB</td>
          <td className="whitespace-nowrap"><Btn variant="link" onClick={() => download(b)} data-testid="backup-download"><Download className="inline size-3.5" /> {A("Download")}</Btn> · <Btn variant="link" onClick={() => setPick(b)} data-testid="backup-restore"><RotateCcw className="inline size-3.5" /> {A("Restore…")}</Btn></td></tr>))}</tbody></Table>}
    {pick && <Modal open onClose={() => setPick(null)} title={`${A("Restore")} · ${fmtDate(Date.parse(pick.at), lang)}`} footer={<><Btn variant="ghost" onClick={() => setPick(null)}>{A("Cancel")}</Btn><Btn variant="danger" disabled={busy || !tables.length} onClick={restore} data-testid="restore-go"><History className="size-4" />{A("Restore selected")}</Btn></>}>
      <p className="mb-3 text-sm">{A("Choose what to bring back. Everything else stays as it is now. A safety copy of today is saved first, so a restore can be undone.")}</p>
      <div className="grid gap-2">{TABLES.map(([t, n]) => (<label key={t} className="flex items-center gap-2.5 rounded-xl border border-line p-2.5">
        <input type="checkbox" className="size-[18px] accent-brand-600" checked={tables.includes(t)} onChange={(e) => setTables(e.target.checked ? [...tables, t] : tables.filter((x) => x !== t))} data-testid={`rt-${t}`} />
        <b>{A(n)}</b><small className="ms-auto text-muted">{A("backup")}: {pick.counts[t] ?? "—"} · {A("now")}: {t === "settings" ? "—" : (shop[t as Exclude<BackupTable, "settings">] as unknown[]).length}</small></label>))}</div>
      {tables.includes("orders") && <p className="mt-3 rounded-xl bg-[#fdecea] p-3 text-sm font-bold text-[#7a1c15]">{A("⚠️ Restoring orders removes orders placed after this backup. Only use it after a real accident.")}</p>}
      <p className="mt-2 text-xs text-muted">{A("Staff logins are never changed by a restore.")}</p>
    </Modal>}
    {cUi}
  </Panel>);
}
