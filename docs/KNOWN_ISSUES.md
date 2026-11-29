# KNOWN ISSUES, RISKS & LIMITS

| ID | Issue | Impact | Action |
|---|---|---|---|
| K-01 | A Cloudflare API token was pasted in chat (25 Nov 2026) | Anyone who sees the chat could control the Cloudflare account | **Revoke it now** in Cloudflare → My Profile → API Tokens; create a new scoped token later and put it only in CI secrets. Never stored in these docs |
| K-02 | Phenix server may be local-network only | Website can't reach it | Cloudflare Tunnel on a shop PC (D-09) |
| K-03 | Talabat integration needs partner credentials from Account Manager | P3 blocked until received | Request early |
| K-04 | WhatsApp Cloud API: since 1 Oct 2026 service + utility messages are charged per message (about 1,000 free service messages/month per number) | Running cost | Use free `wa.me` in P1; budget for P2 |
| K-05 | Supabase free projects pause after ~1 week of low activity; 500 MB DB, 1 GB storage | Site could go offline if quiet | Upgrade to Pro ($25/mo) before real launch, or keep activity |
| K-06 | Vercel Hobby forbids commercial use | Can't host the shop there free | Use Cloudflare (D-07) |
| K-07 | FastComet Starter $17.88 first year, renews at $143.40/yr; shared PHP hosting | Poor fit for Next.js | Not needed for Option B (D-08) |
| K-08 | developer.talabat.com could not be opened by Claude; Talabat plan based on Delivery Hero Local Shops docs | Details may differ | Verify sections once logged in to Talabat portal |
| K-09 | UniTheme2 / CS-Cart are copyrighted | Legal | Rebuild behaviour only, original code/design (D-02, D-03) |
| K-10 | Demo mode: products and orders live in each browser only | Orders from customers won't reach the shop | Use only for testing; Stage 5 (Supabase) before real customers |
| K-11 | Admin PIN is checked in the browser (test only) | Not secure | Replaced by Supabase staff login in Stage 5; remove `adminPin` from settings then |
| K-12 | Supabase backend code + `schema.sql` written but **not yet run/tested** | May need fixes | Test in Stage 5 |
| K-13 | Hash URLs (`#/p/…`) on GitHub Pages: search engines index them poorly | Weak SEO during test | Fine for testing; pre-render or move to Cloudflare/Next.js before launch |
| K-14 | Online payments (Ziina/Tabby/Tamara) are switches only | Choosing them doesn't charge | Keep off until Stage 7 (admin shows a warning) |
| K-16 | Talabat Excel has **no prices or stock** | Prices shown are fake | Saad sends price list (or Phenix export) → Admin → Import CSV |
| K-17 | Some photo links point to other websites (Excel notes say "check quality/rights") | Photos may break or not be ours to use | Broken photos fall back to a tile automatically; move final photos to our own storage before launch |
| K-18 | Automatic "Completed" assumes the delivery happened on time | A late delivery could show Completed early | Grace time is adjustable; later: driver taps "delivered" link (Phase 2) |
| K-19 | Auto-classified categories from product names (~95% right) | A few items in the wrong section | Fix in Admin → Products → Category |
| K-20 | Package downloads (npm) are blocked in Claude's sessions (account network setting) | Can't use modern libraries yet (D-25) | Saad turns on package installs in Claude settings, or builds on his PC with Claude Code |
| K-21 | Google review link is a Google search link (decoded from the QR) | Customers land on search results, not the review box | Get the "Ask for reviews" link from Google Business Profile (g.page/r/…/review) and paste it in Admin → Settings |
| K-22 | The demo catalogue (~100 KB compressed) ships inside the site's JavaScript | Slower first load on weak mobile data | Stage 5: load products from Supabase instead of bundling them |
| K-23 | Products added in the admin have no pre-built page until the next build/deploy (they open via `/item/?id=`) | Weaker SEO for new items only | Rebuild on deploy; later move to server rendering on Cloudflare |
| K-24 | Staff PINs and abilities are checked in the browser (test version) | Not real security | Stage 5: Supabase Auth + Row Level Security |
| K-25 | ~~Store phone 06 715 8201 is a landline~~ | — | ✅ Closed 27 Nov: Saad confirmed the landline has WhatsApp; set as store WhatsApp. (Google listing also shows +971 50 117 2320) |
| K-26 | Claude's shell on the Phenix PC can't reach Phenix (localhost) or the internet | Claude can't call the API directly | Saad runs `phenix/run-probe.bat`; later Cloudflare Tunnel for the live sync (D-09) |
| K-27 | Stock in the dry-run sync uses `Material_Resturant_RemainAmount` (name suggests restaurant module) | Website stock could be wrong | Compare a few items with Phenix during Step 2; find the warehouse stock method before the real (Supabase) sync |
| K-28 | Dry-run sync tested on **mock** Phenix data only (325 items from real barcodes) | Real field names/shape may differ | First real probe output → re-run, adjust `phenix/sync/map.mjs` |
| K-31 | Phenix PC is the live POS server | Any heavy or wrong call could slow or harm the shop | D-37: read-only token, small pages, outside hours, Saad present |
| K-32 | ~~221 shown products have only an English name~~ **Drafted 28 Nov** (tag `ar-draft`) | Drafts may have brand spellings to fix; live database updated 28 Nov (names only, 221 rows; 0 shown products without Arabic) | Staff check via admin "Arabic names to check"; `tools/ar_names_review.csv` |
| K-34 | ✅ Fixed 28 Nov 22:20 (bucket `media` + 4 policies applied). ~~Media bucket SQL not applied yet (Chrome not connected on 28 Nov) | Live site: uploads fail with a message; links can still be pasted | Run `supabase/migrations/2026-11-28-media-bucket.sql` in Supabase SQL editor |
| K-35 | ✅ Fixed 28 Nov 22:25 (deployed; legacy JWT check off, function checks login + owner itself; outsider call → 401). ~~`invite-staff` Edge Function not deployed yet | "Send login invite" shows "not switched on yet"; invite from Supabase dashboard meanwhile | Deploy in Supabase dashboard (Edge Functions) |
| K-36 | Demo/test version can't upload videos (browser storage too small) | Paste a video link instead | Works in live mode |
| K-37 | Supabase Free plan pauses a project after 1 week without activity (Supabase pricing page) | Site would stop taking orders after a quiet week | Normal traffic keeps it awake; consider Pro ($25/month) before launch, it also adds daily backups |
| K-38 | Distance is a straight line, not road distance | A door 2.4 km away by air may be farther by road | Fine for now; road distance needs a paid maps API |
| K-39 | Payments: N-Genius status endpoint + webhook body shape to confirm in sandbox | Paid status might not update until the return check | Test with sandbox keys first (Saad) |
| K-40 | Supabase e-mails use the default English templates (custom templates need custom SMTP) | Invite / reset e-mails are in English, links work once and for 24 h | Later: own SMTP (e.g. Gmail/Zoho/Resend) → Arabic + English templates with token links that mail scanners can't use up |
| K-41 | 33 loose items from Talabat are stored as unit "pc" + size "Per KG" | Shown correctly now (per kg / لكل كغ, display fix) | Saving each one in the form fixes its data; or a one-time SQL fix for all 33 **with Saad's OK** |
| K-42 | Features (origin, dietary…) are still empty on products | Feature filters appear only once products have values | Fill with bulk "Set <feature>" or the Excel `f_` columns |
| K-43 | Unknown addresses on GitHub Pages show GitHub's own 404 | Branded 404 only works on Cloudflare later | Known |
| K-44 | Offer limited to N units: one order can take more than the remaining offer units at the offer price (the offer stops right after that order) | Small over-discount possible on the last order | Later: cap the quantity in the cart / server |
| K-45 | Batches are entered by hand or Excel until Phenix answers whether it keeps batches + expiry | More admin work for now | Phenix step 2 (ask together with the API request) |
| K-33 | Product photos are linked from an outside image server (akinoncloudcdn.com) | If they remove them, photos disappear (tile fallback shows) | Later: copy photos to Supabase Storage |
| K-29 | Saved layout/banners load after the first paint (static HTML shows the default for a moment); colours are cached per browser to avoid a flash | Brief flicker of hidden blocks on first visit | Stage 5: bake saved design into the build / serve from Supabase |
| K-30 | Design studio checks the admin session in the browser (test version) | Not real security | Stage 5: Supabase Auth + RLS on settings/banners |
| K-15 | CS-Cart folder still contains `config.local.php` (database passwords) | Risk if folder is shared | Not opened by Claude. Don't share that folder or zip it to anyone |
