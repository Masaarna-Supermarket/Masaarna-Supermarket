# PROJECT STATUS

**v1.7.0 (29 Nov, 03:00):** faceted filters (in the link) + phone filter sheet, endless list, price per kg/L, emoji pictures, home collections with pins (bulk/Excel), brands filled. Earlier today: v1.6.0 no-click orders/payments/backups, v1.6.1 invite link + header flicker fixes.

**v1.6.0 (29 Nov):** no-click order flow + driver link, Ziina/Network payment function (keys pending), nightly backups + restore, Talabat/Phenix files; 104 browser checks + DB tests T1–T25.

**v1.4.0 (28 Nov, night):** media library, video/picture banners, smart header, Load more, sticky add bar, staff invite button, Arabic names drafted; 81/81 checks. Waiting: bucket SQL + invite function in Supabase, OK to push/update test site.

**v1.2.0 (27 Nov, 22:30):** real catalogue (466 shown), Supabase schema v2 applied + secured, live login built. Waiting: owner login, GitHub OK.

**v1.1.0 (27 Nov):** design studio on the storefront + glass look, 66/66 checks.

**Current stage:** Stage 4 done: v1.0 on the modern stack (49/49 tests). Next: Stage 5 (Supabase) + Stage 6 (GitHub Pages), both waiting on Saad
**Last updated:** 2026-11-25

Status keys: ⬜ Not started · 🟨 In progress · 🟥 Blocked · ✅ Done · ⏸ On hold

| # | Stage | Status | Before (start condition) | After (done when) |
|---|---|---|---|---|
| 0 | Planning & handover docs | ✅ | Brief received | Docs written; D-01…D-17 logged |
| 1 | Recon: CS-Cart feature inventory | ✅ | CS-Cart folder connected | `docs/recon/recon.md` + `docs/recon/features.csv` (113 features) |
| 2 | Architecture | ✅ | Stage 1 done | Next.js static export + Zustand + Supabase schema (D-25, D-26) |
| 3 | Design system | ✅ | Logo + flyer colours | Tailwind brand tokens, Radix components, Tajawal font |
| 4 | Build test version: storefront + admin, demo mode | ✅ v1.0 rebuilt on Next.js/Tailwind; 49/49 tests | Stages 1–3 | P1 storefront + core admin work in demo mode |
| 5 | Connect Supabase (real database, staff login) | ⬜ | Supabase project + keys | Orders saved centrally; admin protected by login |
| 6 | Free test hosting on GitHub Pages | ⬜ | **Saad's OK** + GitHub repo | Test link live |
| 7 | Payments sandbox (Ziina, Tabby, Tamara) | ⬜ | Merchant sandbox keys | Test payments pass end-to-end |
| 8 | Test (replica-test) | ⬜ | Stages 4–7 | All e2e tests green |
| 9 | Phase 2 growth features | ⬜ | Test version approved | All P2 items ☑ |
| 10 | Domain + production launch | ⏸ | **Saad's OK**, domain decision | Live on real domain |
| 11 | Phenix ERP | 🟨 probe + dry-run sync ready (`phenix/`, no apply), waiting for Step 2 API test | Phenix PC session + read-only user/token | API mapped (read-only) → sync design → products/stock/orders sync |
| 12 | Talabat | ⏸ | Partner credentials | Catalog + orders sync |
| 13 | Marketplace (vendors) | ⬜ | Store stable | All P3 items ☑ |

## Roadmap (updated 29 Nov 2026 — D-57)
Done so far: website + admin test version v1.11.0 live on Supabase (orders, payments ready for keys, delivery circle, backups, Excel everywhere, features & filters, offers + sections, admin-only expiry, accordion admin).
1. **Phase 2a — stock hub without Phenix API:** stock fields (Phenix stock, reserved, buffer) + sellable formula; Phenix file import morning/evening; Talabat file; unpaid-order timeout; substitution choice at checkout; max per order for offers; nightly reconciliation report.
2. **Payments live test** (Ziina / Network sandbox → live) once keys arrive.
3. **Phase 2b — Phenix API** (after Phenix reply + Step 2 test after closing with backup): read stock every 1–5 min, online orders → Phenix invoices, batches/expiry from Phenix if available.
4. **Phase 2c — Talabat Partner API:** order webhook + stock/price push; Talabat buffer + max per order.
5. **Phase 3 — exceptions on autopilot:** oversell handling, weight price adjustment, reconciliation dashboard, WhatsApp alerts.
6. **Launch:** domain + Cloudflare, Supabase Pro (backups, no pause), repo private, policy pages, TRN on invoices.
7. Later: customer accounts (mobile OTP, saved addresses, reorder), back-in-stock alerts, reviews/points, staff phone orders, vendors (marketplace), AI assistant.

Old roadmap (25 Nov) kept below for history.

### Roadmap (agreed order, 25 Nov 2026) — history
1. **Phenix read-only test** on the Phenix PC (map items/prices/stock methods; real prices replace demo prices).
2. **Stage 5 Supabase**: real database, staff login, catalogue loaded from the database (fixes K-22, K-24).
3. **Stage 6 GitHub Pages** test link (needs OK).
4. **Phenix → web sync** (every few minutes, only changes) via Cloudflare Tunnel + Supabase Edge Function (D-09).
5. **Store upgrades:** customer login by mobile OTP + saved addresses · reviews · reward points · driver "delivered" link · staff phone orders · TRN/barcode on invoices · product photos on own storage.
6. **Payments sandbox** (Ziina, Tabby, Tamara) → domain + launch.
7. Later: web orders → Phenix invoices, Talabat, AI assistant, vendors.
