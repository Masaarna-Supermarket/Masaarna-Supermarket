# Phenix integration (Stage 11)

| File | What |
|---|---|
| `check-phenix-api.bat` | **Step 0.** One `now/` call, **no login**, reads nothing: only says if the API answers and on which port (28 Nov: port 8282 → 401 = OK) |
| `run-probe.bat` | **Step 1.** Double-click on the Phenix PC. Runs `probe-phenix.ps1` |
| `run-sync-dryrun.bat` | **Step 2.** Compares `probe-output/05-items-all.json` with the website catalogue. **Dry run only: changes nothing.** Opens the report |
| `sync/map.mjs` | Mapping rules (Phenix item → website product). Shared with the future live sync |
| `sync/phenix-sync.mjs` | The dry-run tool (Node 18+, no installs). `--apply` is disabled (refuses with a message) |
| `sync/map.test.mjs` | Tests: `node --test phenix/sync/map.test.mjs` |
| `sync-output/` | `report.md`, `changes.csv`, `new-in-phenix.csv`, `website-not-in-phenix.csv`, `phenix-classes.csv`, `class-map.suggested.json`, `catalog.merged.json` (preview only), `state.json`. Not committed |
| `class-map.json` | (optional) Phenix class id → website category, for new items. Start from `sync-output/class-map.suggested.json` |
| `probe-phenix.ps1` | **Read-only** test: login (token or user/password typed by you, never saved) → `now`, `MaxTransactionId`, `Storage`, `ItemsGetAllList`, `ItemsGetChanges` → closes session |
| `probe-output/` | Results (JSON + `items-summary.csv` + `probe-log.txt`). Business data: **not committed** to git |
| `postman/` | Postman collection + environment (no secrets) for the same read-only calls |

Default server `http://localhost:8282`. Different port/PC: `powershell -ExecutionPolicy Bypass -File probe-phenix.ps1 -Server http://192.168.1.20:8282`.
API notes: `docs/TECHNICAL_DOCUMENTATION.md` §4.

## Sync rules (dry run)
- Match: any Phenix barcode (material or unit) → website barcode; else `Material_code` → website code. Same barcode on two items → listed as conflict, nothing chosen (STOCK_RULES #14).
- **Phenix would set:** price (default unit `Ut_Sell_Price`), sale price (`Ut_Dis_Price` when lower and > 0), stock, barcode, code, hidden if frozen/deleted.
- **Website keeps:** names, descriptions, photos, category, tags (`--names` to preview Phenix names instead).
- Phenix price 0/empty → website price kept + warning. Price change > 50% → warning.
- New Phenix items: listed only; `--include-new` previews them as **hidden**, tagged `needs-review`.
- **No `--apply`.** The real sync (D-42 Phase A) will write to **Supabase**, selling `Phenix stock − reserved − buffer` (D-43, `docs/STOCK_RULES.md`), never to `src/data/catalog.json`.

Node.js needed for step 2. If the Phenix PC has no Node, copy `probe-output/` to the main PC "sa3dooo" (same folder) and run step 2 there. Running any `.bat` on the Phenix PC "chinami-lg2fb4m" needs Saad's "OK" for that step (D-37).
