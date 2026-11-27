# Phenix integration (Stage 11)

| File | What |
|---|---|
| `run-probe.bat` | Double-click on the Phenix PC. Runs `probe-phenix.ps1` |
| `probe-phenix.ps1` | **Read-only** test: login (token or user/password typed by you, never saved) → `now`, `MaxTransactionId`, `Storage`, `ItemsGetAllList`, `ItemsGetChanges` → closes session |
| `probe-output/` | Results (JSON + `items-summary.csv` + `probe-log.txt`). Business data: **not committed** to git |
| `postman/` | Postman collection + environment (no secrets) for the same read-only calls |

Default server `http://localhost:8282`. Different port/PC: `powershell -ExecutionPolicy Bypass -File probe-phenix.ps1 -Server http://192.168.1.20:8282`.
API notes: `docs/TECHNICAL_DOCUMENTATION.md` §4.
