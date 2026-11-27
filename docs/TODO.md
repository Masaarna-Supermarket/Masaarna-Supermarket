# TODO

## Waiting on Saad
- [ ] Supabase: Authentication → Users → **Add user → Create new user**: masaarnasupermarket@gmail.com + strong password, tick auto-confirm (owner row already added)
- [ ] Link the Phenix PC "chinami-lg2fb4m" to this chat (+ → Add folder) for the joint read-only Phenix session
- [ ] Change the database password pasted in chat (27 Nov) and the Cloudflare token (25 Nov)
- [ ] Where is `talabat_full_minue(AutoRecovered).xlsx` (732 items with sale prices, mentioned in Sept docs)? It can replace the demo prices
- [ ] **Revoke the Cloudflare token shared in chat on 25 Nov** (K-01)
- [ ] Try the test version (shop + admin PIN 1234) and list changes
- [ ] Free hosting: create a GitHub account/repo (or give Claude repo access) → approve publishing
- [ ] Free Supabase project for Masaarna (Saad already uses Supabase) → share project URL + anon key (public key, OK in chat)
- [ ] **Price list** (code/barcode + price + stock) to replace demo prices · logo in high resolution
- [ ] Store WhatsApp number, TRN (VAT number) for invoices, real delivery fees/areas/hours
- [ ] Texts for About / Terms / Privacy / Returns (or ask Claude to draft)
- [ ] Ziina, Tabby, Tamara merchant sign-ups (trade licence) → sandbox keys
- [ ] Phenix (production PC, D-37): ask Phenix support for a **read-only** `phenixtoken` + **company ID + branch ID** (API on port 8282, confirmed 28 Nov); only then the read-only probe (light version first), outside shop hours
- [ ] Phenix support: can the installed **PhenixWebShop** plugin (Sync items / Sync item balances, not configured) send items, prices and stock to **our own website**? Needs, cost, read-only?
- [ ] Fallback (no API login): in Phenix, export an item list with barcode, code, name, unit price, stock from the **Stores** menu to Excel → feed the dry-run sync
- [ ] Reply on D-32 (glass tab bar / sidebar)
- [x] Phenix PC linked; DataService running on **port 8282** (28 Nov). Still needed: read-only Phenix user or `phenixtoken`, company ID + branch ID
- [ ] Later: Talabat partner credentials · domain

- [ ] Google Business "ask for reviews" link (K-21)

## Claude / developer next
- [ ] Phenix: run probe (Step 2, after closing + backup, Saad's OK) → re-run `phenix/run-sync-dryrun.bat` on real data; check 5 items in Phenix vs `sync-output/changes.csv`: is `Material_Resturant_RemainAmount` the real stock? (K-27, K-28)
- [ ] **Real sync = Supabase, not catalog.json:** `phenix/sync/map.mjs` rules reused; writes `phenixStock` to Supabase, website sells `phenixStock − reserved − buffer`; conflicts/unlinked items flagged in admin (D-42, D-43, STOCK_RULES #5, #6, #13, #14). The dry-run tool has no `--apply` (removed 27 Nov)
- [ ] D-42 Phase A: stock fields `phenixStock`, `reserved`, buffer in admin; sync job (after API test); "enter in Phenix" list for web orders
- [ ] D-42 Phase B (later, OK + test company): push confirmed orders to Phenix
- [ ] Studio later (D-33): on-page text editing, icon replacement, video banners, skeleton sizing, AI assistant
- [ ] Stage 5: load catalogue from Supabase (K-22), Supabase Auth for staff (K-24)
- [ ] Driver "delivered" link (WhatsApp) to complete orders exactly (Phase 2)
- [ ] Move product photos to own storage (Supabase/R2) before launch
- [ ] Stage 5: live build (env vars) → owner logs in → Copy catalogue to database → test order end-to-end
- [ ] Arabic names for 221 products (K-32)
- [ ] Phenix: map item/price/stock methods (read-only) → design incremental sync with `transaction_log_id`
- [ ] Stage 6: publish to GitHub Pages after OK
- [ ] Staff-created phone orders (CS-Cart "order management")
- [ ] Order barcode on invoice, TRN on invoice
- [ ] Payment dependencies (methods per delivery/pickup)
- [ ] Customer accounts (login by mobile OTP), saved addresses
- [ ] Phase 2 list in REQUIREMENTS.md (reviews, reward points, gift cards, RMA, bundles, feeds, pixels, AI…)
