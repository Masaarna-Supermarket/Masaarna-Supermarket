#!/usr/bin/env node
// Masaarna - Phenix -> website DRY RUN (v1, 25 Nov 2026)
// Reads the probe output (no network, nothing sent to Phenix), compares it with the
// website catalogue and writes a report. DRY RUN ONLY: it never changes the catalogue.
// --apply was removed on 27 Nov 2026 (D-42/D-43): the real sync will write to Supabase
// with buffer + reserved stock, not to src/data/catalog.json.
//
//   node phenix/sync/phenix-sync.mjs                 dry run, report in phenix/sync-output/
//   options: --items <file> --changes <file> --catalog <file> --names --include-new --out <dir>
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { plan } from "./map.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..", "..");
const args = process.argv.slice(2);
if (args.includes("--apply")) {
  console.error("\n--apply is disabled. This tool is DRY RUN ONLY and never changes the website catalogue.\n" +
    "The real sync will write stock to Supabase with buffer and reserved stock (D-42, D-43, docs/STOCK_RULES.md).\n");
  process.exit(3);
}
const flag = (f) => args.includes(f);
const opt = (f, d) => { const i = args.indexOf(f); return i >= 0 && args[i + 1] ? path.resolve(args[i + 1]) : d; };

const itemsFile = opt("--items", path.join(root, "phenix", "probe-output", "05-items-all.json"));
const changesFile = opt("--changes", path.join(root, "phenix", "probe-output", "06-items-changes.json"));
const catalogFile = opt("--catalog", path.join(root, "src", "data", "catalog.json"));
const classMapFile = path.join(root, "phenix", "class-map.json");
const outDir = opt("--out", path.join(root, "phenix", "sync-output"));

const readJson = (f) => JSON.parse(fs.readFileSync(f, "utf8").replace(/^﻿/, ""));
if (!fs.existsSync(itemsFile)) {
  console.error(`\nNo Phenix items file at:\n  ${itemsFile}\nRun phenix\\run-probe.bat on the Phenix PC first (or pass --items <file>).\n`);
  process.exit(2);
}
const phenix = readJson(itemsFile);
const changes = fs.existsSync(changesFile) ? readJson(changesFile) : null;
const catalog = readJson(catalogFile);
const classMap = fs.existsSync(classMapFile) ? readJson(classMapFile) : {};
delete classMap._help;

const res = plan(catalog, phenix, { changesJson: changes, classMap, names: flag("--names"), includeNew: flag("--include-new") });
fs.mkdirSync(outDir, { recursive: true });

// ---- CSV helpers (BOM so Excel shows Arabic correctly) ----
const esc = (v) => { const s = typeof v === "object" && v !== null ? JSON.stringify(v) : String(v ?? ""); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const csv = (file, head, rows) => fs.writeFileSync(path.join(outDir, file), "﻿" + [head, ...rows].map((r) => r.map(esc).join(",")).join("\r\n"), "utf8");

csv("changes.csv", ["website_id", "matched_by", "barcode", "code", "name_en", "name_ar", "field", "website_now", "phenix", "warnings"],
  res.updated.flatMap((u) => u.changes.map((c) => [u.p.id, u.by, u.next.barcode, u.next.code, u.p.name?.en, u.p.name?.ar, c.field, c.from, c.to, u.warnings.join("; ")])));
csv("new-in-phenix.csv", ["phenix_id", "code", "barcode", "name_en", "name_ar", "class_id", "price", "old_price", "stock", "units"],
  res.added.map(({ r, prod }) => [r.phenixId, r.code, r.barcode, r.nameEn, r.nameAr, r.classId, prod.price, prod.oldPrice, r.stock, r.units.map((u) => `${u.name}x${u.equal}=${u.sell}`).join(" | ")]));
csv("website-not-in-phenix.csv", ["website_id", "code", "barcode", "name_en", "name_ar", "category", "price", "demo_price"],
  res.unmatchedWeb.map((p) => [p.id, p.code, p.barcode, p.name?.en, p.name?.ar, p.cat, p.price, !!p.demoPrice]));
csv("phenix-classes.csv", ["class_id", "items", "matched_on_website", "website_categories_of_matches", "sample_names", "mapped_to"],
  Object.entries(res.classes).sort((a, b) => b[1].count - a[1].count).map(([id, c]) => [id, c.count, c.matched, Object.entries(c.cats).map(([k, v]) => `${k}:${v}`).join(" "), c.sample.join(" | "), classMap[id] ?? ""]));

// Suggest a class map from matched items (most common website category per Phenix class)
if (!fs.existsSync(classMapFile)) {
  const suggestion = { _help: "Phenix Material_Class_ID -> website category id. Suggested from matched items; edit, then re-run. Used only for NEW items." };
  for (const [id, c] of Object.entries(res.classes)) { const top = Object.entries(c.cats).sort((a, b) => b[1] - a[1])[0]; if (top) suggestion[id] = top[0]; }
  fs.writeFileSync(path.join(outDir, "class-map.suggested.json"), JSON.stringify(suggestion, null, 2), "utf8");
}

fs.writeFileSync(path.join(outDir, "catalog.merged.json"), JSON.stringify(res.catalog), "utf8");
fs.writeFileSync(path.join(outDir, "state.json"), JSON.stringify({ lastRun: new Date().toISOString(), max_trnlg_id: res.maxId, items: res.total }, null, 2), "utf8");

const fieldCount = {};
for (const u of res.updated) for (const c of u.changes) fieldCount[c.field] = (fieldCount[c.field] || 0) + 1;
const warned = res.updated.filter((u) => u.warnings.length).concat(res.unchanged.filter((u) => u.warnings.length));
const report = `# Phenix -> website dry run
_${new Date().toLocaleString("en-GB", { timeZone: "Asia/Dubai" })} (Dubai) · source: ${path.basename(itemsFile)}${changes ? " + " + path.basename(changesFile) : ""} · ${flag("--apply") ? "**APPLIED**" : "nothing changed (dry run)"}_

| | Count |
|---|---:|
| Items in Phenix | ${res.total} |
| Website products | ${catalog.products.length} |
| Matched (barcode / code) | ${res.updated.length + res.unchanged.length} (${[...res.updated, ...res.unchanged].filter((u) => u.by === "barcode").length} / ${[...res.updated, ...res.unchanged].filter((u) => u.by === "code").length}) |
| Would update | ${res.updated.length} |
| Already the same | ${res.unchanged.length} |
| In Phenix, not on website | ${res.added.length}${flag("--include-new") ? " (added as hidden, tagged needs-review)" : " (not added; use --include-new)"} |
| On website, not in Phenix | ${res.unmatchedWeb.length} |
| Deleted in Phenix -> hidden | ${res.deleted.length} |
| Two Phenix items -> same website product | ${res.dupes.length} |
| Items with warnings | ${warned.length} |
| max_trnlg_id (next incremental sync starts here) | ${res.maxId ?? "not in response"} |

**Field changes:** ${Object.entries(fieldCount).map(([k, v]) => `${k} ${v}`).join(" · ") || "none"}

## Check these first
${warned.slice(0, 40).map((u) => `- ${u.p.name?.en || u.p.id} (${u.p.barcode || u.p.code}): ${u.warnings.join("; ")}`).join("\n") || "- none"}
${warned.length > 40 ? `- ...and ${warned.length - 40} more in changes.csv` : ""}
${res.dupes.length ? "\n## Duplicates\n" + res.dupes.slice(0, 20).map((d) => `- Phenix ${d.r.phenixId} ${d.r.nameEn || d.r.nameAr} -> already matched ${d.p.id}`).join("\n") : ""}

## Sample price changes
${res.updated.filter((u) => u.changes.some((c) => c.field === "price")).slice(0, 15).map((u) => { const c = u.changes.find((x) => x.field === "price"); return `- ${u.p.name?.en}: ${c.from} -> **${c.to}** AED${u.p.demoPrice ? " (was demo price)" : ""}`; }).join("\n") || "- none"}

## Files
- \`changes.csv\` every field that would change · \`new-in-phenix.csv\` · \`website-not-in-phenix.csv\`
- \`phenix-classes.csv\` + \`class-map.suggested.json\` → copy to \`phenix/class-map.json\` to set categories for new items
- \`catalog.merged.json\` the catalogue after the sync · \`state.json\` last transaction id

Rules: Phenix sets price, sale price, stock, barcode, code, hidden-if-frozen. Website keeps names, descriptions, photos, categories${flag("--names") ? " (names overwritten: --names)" : ""}.
Stock comes from \`Material_Resturant_RemainAmount\` — **not yet confirmed** as real shelf stock; compare a few items with Phenix (K-27).
`;
fs.writeFileSync(path.join(outDir, "report.md"), report, "utf8");

// (--apply removed: dry run only, see top of file)
console.log(`\nPhenix items ${res.total} · matched ${res.updated.length + res.unchanged.length} · would update ${res.updated.length} · new ${res.added.length} · website-only ${res.unmatchedWeb.length} · warnings ${warned.length}`);
console.log(`Report: ${path.join(outDir, "report.md")}\n`);
