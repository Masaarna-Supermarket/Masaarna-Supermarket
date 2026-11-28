# TODO

## Waiting on Saad
- [ ] Accept the Supabase invitation sent to masaarnasupermarket@gmail.com and choose a password
- [ ] OK to push `v1-nextjs` and update the test site `/v1/` (v1.4.0)
- [ ] Send the Phenix support e-mail (docs/PHENIX_SUPPORT_REQUEST.md); then company ID + branch ID + read-only login/token
- [ ] Phenix step 2 (API test): only after closing time + Phenix backup, when Saad says "start step 2"
- [ ] D-44: keep repo public (GitHub Pages) or make it private + Cloudflare Pages?
- [ ] Change the MongoDB password (27 Nov) and cancel the Cloudflare token (25 Nov) that were pasted in chat (K-01)
- [ ] Check the 221 Arabic product names (admin → Products → "Arabic names to check")
- [ ] Store TRN when registered (invoices switch to TAX INVOICE automatically)
- [ ] Texts for About / Terms / Privacy / Returns (or ask Claude to draft)
- [ ] Ziina, Tabby, Tamara merchant sign-ups → sandbox keys
- [ ] Later: Talabat account-manager e-mail (Orders API / SFTP), domain name
- [x] GitHub repo + OK to publish test (27 Nov) · Supabase project + keys · WhatsApp, hours, Google review link · real prices

## Claude / developer next
- [ ] Apply media bucket SQL (K-34) and deploy `invite-staff` function (K-35) via the Supabase dashboard
- [ ] Move product photos from akinoncloudcdn into the `media` bucket (K-33)
- [ ] Phenix: run probe (Step 2, after closing + backup, Saad's OK) → re-run `phenix/run-sync-dryrun.bat` on real data; check 5 items in Phenix vs `sync-output/changes.csv`: is `Material_Resturant_RemainAmount` the real stock? (K-27, K-28)
- [ ] **Real sync = Supabase, not catalog.json:** `phenix/sync/map.mjs` rules reused; writes `phenixStock` to Supabase, website sells `phenixStock − reserved − buffer`; conflicts/unlinked items flagged in admin (D-42, D-43, STOCK_RULES #5, #6, #13, #14). The dry-run tool has no `--apply` (removed 27 Nov)
- [ ] D-42 Phase A: stock fields `phenixStock`, `reserved`, buffer in admin; sync job (after API test); "enter in Phenix" list for web orders
- [ ] D-42 Phase B (later, OK + test company): push confirmed orders to Phenix
- [ ] Studio later (D-33): on-page text editing, icon replacement, skeleton sizing, AI assistant (video banners done v1.4)
- [ ] Stage 5: load catalogue from Supabase (K-22), Supabase Auth for staff (K-24)
- [ ] Driver "delivered" link (WhatsApp) to complete orders exactly (Phase 2)
- [ ] Move product photos to own storage (Supabase/R2) before launch
- [ ] Stage 5: live build (env vars) → owner logs in → Copy catalogue to database → test order end-to-end
- [x] Arabic names for 221 products drafted (K-32), staff to check
- [ ] Phenix: map item/price/stock methods (read-only) → design incremental sync with `transaction_log_id`
- [ ] Stage 6: publish to GitHub Pages after OK
- [ ] Staff-created phone orders (CS-Cart "order management")
- [ ] Order barcode on invoice, TRN on invoice
- [ ] Payment dependencies (methods per delivery/pickup)
- [ ] Customer accounts (login by mobile OTP), saved addresses
- [ ] Phase 2 list in REQUIREMENTS.md (reviews, reward points, gift cards, RMA, bundles, feeds, pixels, AI…)
