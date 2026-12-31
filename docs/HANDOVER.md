# HANDOVER: Project story from the beginning

Read this first. It records what Saad asked for, in order, and what was agreed, so no one has to ask him twice.

---

## ▶ Where we are (updated 29 Nov 2026, 20:45): read this first

**Live test site:** https://masaarna-supermarket.github.io/Masaarna-Supermarket/v1/ar/ · admin `/v1/ar/admin/` (live mode, Supabase). Code branch `v1-nextjs`; test site = folder `v1/` on `main` (old 3-file shop at root untouched).

**Done 31 Dec 2026 (v1.12.0):** new customer website is https://masaarnasupermarket.ae (separate private repo `masaarna-website`). Admin → Marketing → Website home page edits its banners and tables (`src/components/admin/pages-website.tsx`, originals in `src/data/site-home.json`).

**Done on 28 Nov (v1.4.0 → v1.5.0):**
- Media library (Supabase Storage bucket `media`, staff-only upload), picture + video banners (MP4, YouTube, Shorts, Vimeo), "whole picture / fill" + "picture only" banners, one picture/video field in every edit form.
- Smart header (hides on scroll down), phone category chips, desktop strip arrows, Load more, sticky add-to-cart bar on phone.
- Phone checkout fix (pop-ups covered the button).
- Staff invite: Edge Function `invite-staff` deployed; adding a person sends the invitation automatically.
- 221 Arabic product names drafted (tag `ar-draft`, admin "Arabic names to check"), also written to the live database (names only).
- **Delivery only within 2.5 km of the shop** (25.2619552, 55.5870278): checkout map + pin, database refuses NEED_LOCATION / TOO_FAR (tested live). Admin → Delivery to change radius/position.
- **Excel** template / export / upload (dry run) for products, categories, zones, coupons, banners; export for orders, customers.

**Done 29 Nov (v1.6.0, all live):**
- No-click order flow (D-49): Phenix invoice no. → Preparing; driver link (Send to driver in each order) → Out / Delivered + cash → Completed; online paid → Completed after delivery. DB trigger `orders_events`, functions `driver_order`, `driver_action`, `mark_paid`. Automation page: events + timers (default) or events only.
- Payments (D-50): Edge Function `pay` deployed (verify-JWT off; webhooks verified inside). Ziina + Network International ready, **waiting for merchant keys** (Supabase → Edge Functions → Secrets).
- Backups (D-51): table `backups`, nightly 03:00 UAE (14 kept), first backup made 29 Nov; Settings → Backups & restore points. "Copy catalogue" is now "Add missing products" (insert only).
- Talabat CSV (sku, barcode, active, price, quantity → `1118657.csv`) and Phenix upload (Arabic/Phenix headers) on the Products page.

**Done 29 Nov 00:30 (v1.6.1):** invite link fix (two e-mails 2 s apart cancelled the first link → "Email link is invalid or has expired" in the Supabase auth log; now one e-mail only, 2-minute server guard, expired-link page with "Send me a new link", "Forgot password / first time here?", straight into admin after choosing a password); menu-bar flicker loop on short pages fixed; designer link no longer silently empty after 12 h; no "Test version" flash on the live site.
- The person invited at 23:34 ("eng…") has NOT set a password yet: press **Send login invite** once more and open only that newest e-mail, or they can use "Forgot password / first time here?".

**Done 29 Nov 02:10–03:00 (v1.7.0, live):** shop navigation upgrade (D-52):
- Filters: brand (counts, search), price chips + min/max, in stock, on sale, new, sold by weight/volume/multipack, sub-categories; chips + Clear all; kept in the link. Phone: sticky Filters/Sort bar + bottom sheet "Show N products". Endless list (40 at a time) remembering position.
- Sort incl. **best value per kg / L** and biggest discount. **Price per kg / L / 100 g / 100 ml / piece** read from size/name for 277/466 products; product form "Net content" overrides; Excel `net_qty`, `net_unit`.
- **Picture emoji** suggested from name (EN/AR) when no photo; picker in product form; bulk "Set picture emoji automatically"; Excel `emoji`.
- **Home collections** (Most popular · Bestsellers · New arrivals): Marketing → Home collections panel (mode, pins, reorder, preview); Products bulk "Add to … / Remove from …"; product form checkboxes; Excel `lists`. "See all" pages `/list/?k=popular|best|new`. "New" badge (last 30 days).
- **Brands** detected from names for 243 products (tools/brands.py), also in live DB (only empty brands).
- Tests: browser checks incl. brand filter + link, price chip, unit price, endless list, phone sheet, emoji, bulk pins → Bestsellers first.

**Done 29 Nov 02:37–03:40 (v1.8.0, live): "moments" (D-53)**: ideas from the UI Moments gallery (guanmo-ai.github.io/ui-moments, MIT) rebuilt natively in `src/components/ui/moments.tsx` (no code copied), all off when the phone/PC asks for reduced motion:
- Shop: add-to-cart flies a little product emoji into the cart and the cart button bumps; rolling numbers in the quantity stepper and cart/favourite badges; heart burst on favourite; wave ("tide") free-delivery bar in the cart; paper-plane "Place order"; ripple on main buttons; one-time map tip at checkout ("tap the map or drag the pin"); copy button next to the order number.
- Admin: copy-with-tick for the driver link; Excel template/export buttons show a ring while working then a tick; ink-style switches (thumb stretches when pressed); ripple on all admin buttons.
- Both: every checkbox gets a drawn tick.
- Not taken (on purpose): heavy 3D/WebGL items, sound effects, effects that slow phones; rating ("pebble") left for later, needs a database function.
- Tests: ALL PASSED (+3 new checks: rolling stepper, cart bump, order copy button).

**Done 29 Nov 03:23–04:45 (v1.9.0, live): one place for product data + full recheck (D-54)** — Saad: "why emoji in 2 places and unit/price/weight in different places? keep features like filters, colour codes on one page and inherit as dropdowns".
- New **Admin → Features & filters** (الخصائص والفلاتر): Features (values EN/AR + colour codes, categories, filter on/off, product page on/off, order) · Brands (rename/merge, all products follow) · Units & prices (g/kg/ml/L/pieces, price-per rule, weight choices for loose items) · Pictures without photo · Shop filters (order, show/hide).
- **Product form rebuilt**: each thing asked once; Sold as (pack / loose per kg / per L), Net content with central units, weights from the central list, brand + features as dropdowns, one picture section.
- Shop: feature filters (colour swatches), Details table on the product page. Bulk "Set brand / Set <feature>". Excel feature columns.
- **Live DB**: table `features` + backups include it (md5 of old functions matched our files before replacing; anon read 200, anon write 401, RLS on).
- **Recheck**: e2e ALL PASSED (+19 checks incl. "save without changes keeps everything"), DB security T1–T27 pass on local Postgres, new `tests/crawl.mjs` 156 page views (all shop + admin pages, AR/EN, desktop/phone) clean, lint 0 errors. Found and fixed during recheck: ~120 English texts in the Arabic admin, "Per KG" in English on the Arabic shop (33 Talabat items, K-41), duplicate unit tables, lint errors from v1.8.0, generic English 404.
- Next for Saad: fill features on products (bulk or Excel), decide K-41 one-time SQL fix.

**Plan update 29 Nov 20:16 (D-57) — one stock record for shop + website + Talabat.** Full design, example (3 units), 15 extra rules and phases 2a → 2b → 2c → 3 in `docs/STOCK_RULES.md` (section "Three channels"); roadmap updated in `docs/PROJECT_STATUS.md`; TODO has Phase 2a as the next build. No code change.

**Done 29 Nov 18:57–20:30 (v1.11.0, live) — Saad: approvals always by him; discount steps editable; NOTHING about expiry visible to customers; Talabat-Mart-like promotion sections; accordion admin sidebar; best effort + full test.**
- **Admin sidebar** = accordion (Home · Sales · Catalogue · Marketing · Operations · Settings) + search + small-menu mode + badges.
- **Offers page** (Marketing → العروض): tabs On offer (bulk + Excel + end dates + units + sections) · Sections (Today's deals, 1 AED deals, Under 5 AED, Big discounts; add your own) · Page look · **Expiring soon (admin only)**.
- **Expiry flow**: add batches (form or Excel) → items within the warning days appear with a suggested % → Saad approves → offer only for that quantity, ends the day before expiry, shown as a normal offer in "Today's deals". Expired → "Remove from stock". Customers see nothing (checked by test; staff-only tables, not even requested by customers' browsers).
- Offers now end by themselves (end date / quantity sold) and prices go back exactly.
- **Live DB**: batches, staff_config, offer trigger + 5-min job (md5 of replaced functions matched first; anon gets 401 on the new tables).
- Checks: e2e ALL PASSED · Excel round trip ALL PASSED (incl. offers + batches) · crawl 176 page views clean · lint 0 errors · DB T1–T30 · live check.
- Waiting: Phenix answer on batches/expiry (K-45).

**Done 29 Nov 04:32–05:40 (v1.10.0, live) — Saad: "recheck whole website, Excel export/import; where do I control the On sale page; why no coupon at checkout?"**
- **Admin → العروض (Offers)**: page look (title, text, emoji, colour, picture + preview), products on offer (change price / end / end all), add by search + % off. Bulk "Put on offer: % off / End offer". Shop On sale page uses it.
- **Checkout coupon box** (apply / remove / "add X more").
- **Excel recheck** (new `tests/excel-roundtrip.mjs`): found and fixed a serious bug — re-uploading the products export cut loose-item prices by 75 % (export used the 250 g price). Fixed everywhere (Excel, bulk, supplier CSV, Phenix). Plus 5 smaller round-trip problems. Now every list round-trips with no change.
- **DB live**: settings scope trigger + policy (marketing staff can save collections/offers; pages/payments staff only their part).
- Checks: e2e ALL PASSED, Excel round trip ALL PASSED, crawl 160 page views clean, lint 0 errors, DB T1–T28 pass, live check.
- **Release checklist (every time):** `npm test` · `node tests/excel-roundtrip.mjs` · `node tests/crawl.mjs` · `npx eslint src` · DB tests · live check.

**Ready for the next phase?** Yes for the website + admin (test version). Before real customers: Saad's items below (payment keys, driver number, SMTP, repo privacy, rotate passwords), then Phenix API step 2, Talabat SFTP, real domain (Cloudflare), Supabase Pro (backups/no pause).

**What Claude can do without Saad (pick any next session):**
1. Draft About / Terms / Privacy / Returns pages (Arabic + English) for Saad to approve.
2. Move product photos from outside sites (akinoncloudcdn, talabat, ibb) into our own `media` storage so they never break (K-33), from Saad's signed-in admin in Chrome.
3. Fill the remaining brands / net content by Excel review list (export → check → upload).
4. Customer accounts: saved addresses + one-tap reorder; "Notify me when back in stock".
5. Speed pass: product photos resized to WebP in storage, search suggestions as you type.
Needs Saad: payment keys, driver number, Phenix reply, Talabat SFTP prefix, SMTP for Arabic e-mails (K-40), repo privacy (D-44).

**Working notes (how things are done):**
- Supabase dashboard work goes through Saad's Chrome on sa3dooo (shows up as "Browser 1"; Saad signs in himself). SQL is fetched from raw GitHub into the SQL editor and run; results read from the grid. Before replacing a live function, compare `md5(prosrc)` with our file.
- Order of release: publish the website first, then apply SQL that tightens rules (so customers are never blocked in between).
- Laptop folder sync: zip → `_sync/` → in-place write (deleting is blocked on the laptop).
- Tests: `npm test` (93 browser checks) + `tests/db/security-tests.sql` T1–T19 on local Postgres.
- Never on the Phenix PC without Saad's per-step OK; never store pasted passwords/tokens.
- Debug logins: Supabase → Logs → Auth (shows mail.send, "Email link is invalid or has expired"); `auth.users` columns invited_at / email_confirmed_at / last_sign_in_at (read-only query).
- Supabase default e-mail templates can't be edited without custom SMTP (K-40).

**Waiting on Saad:** Ziina + Network merchant keys (test first) · driver WhatsApp number (Automation page) · Phenix reply (company/branch ID, read-only token) · repo privacy choice (D-44) · rotate MongoDB password + Cloudflare token · merchant accounts/API keys for Ziina and Network International (sandbox first) · Talabat account-manager reply.

---

## Session 1: 24–25 Nov 2026

### Request 1: "Will the replica-skill work? Zip or folder?"
- Saad asked about `github.com/Jakeschincariol/replica-skill` (11 Claude skills: recon → architect → design → build → backend → test → diff → entrepreneur → brand → launch → deploy, MIT licence).
- Answer: it rebuilds **functionality and UX**, not code. Share the CS-Cart files as a connected **folder**, not a zip. Remove `config.local.php`, the licence key and any customer data first.
- Saad has since **installed the replica skills**.

### Request 2: Full brief (Saad's words, summarised, nothing dropped)
1. Rebuild a **lighter marketplace from scratch that works like CS-Cart Multi-Vendor** (chosen over installing CS-Cart).
2. Storefront that looks like **UniTheme2** (`food.mv.unitheme.net`).
3. Has no hosting yet; wants free tools where possible.
4. Store is for his sister's supermarket **Masaarna** (Talabat: tinyurl.com/masaarna).
5. CS-Cart files: `D:\Masaarna supermarket\multivendor_v4.18.2.SP1`.
6. Any languages/frameworks allowed, aim = **fastest site, best user experience**.
7. Plug-ins/add-ons for **all APIs**: WhatsApp, payment gateways, Talabat, delivery services, etc.
8. **Very wide admin panel** that manages and views everything, like CS-Cart A–Z.
9. **Avoid bugs and bad UX**.
10. **AI integration** allowed / wanted. Instagram is also wanted.
11. **MOST IMPORTANT: integrate Phenix Systems ERP** (`api.phenixsoft.com`).
12. "Don't make me repeat requests or ask for changes later on things already said."
13. "Give a summary and options before building; we choose together."

### Answer 2: Options given
- A) Licensed CS-Cart + real UniTheme2 on PHP hosting · **B) Custom build (recommended)** · C) WooCommerce + Dokan.
- Phased plan: Phase 1 take orders → Phase 2 growth → Phase 3 multivendor + Talabat.
- Flagged: UniTheme2 code can't be copied (paid theme), only its layout style. Talabat needs partner credentials. WhatsApp Cloud API charges per message since 1 Oct 2026. No one can promise zero bugs, but there will be automated tests.

### Request 3: Clarifications (25 Nov 2026)
1. **UniTheme2 add-on packages: include all of them** (see `REQUIREMENTS.md` §6):
   - SEO package (15+ SEO add-ons)
   - Dynamic Remarketing (advanced product export, Google dynamic remarketing, Facebook/Instagram dynamic ads)
   - Cross & Up-sell (smart analogues/accessories, product sets, combination generator, extended compare + wishlist, recommendations)
   - Speed-Up (preload, antibot, WebP, lazy images, lazy blocks)
   - Saad: "choose best for me" → decision: **rebuild all four natively** (D-06).
2. **Phenix:** from Phenix docs, the server must have **DataService enabled**. Auth is either **username + password session** or a **`phenixtoken` from Phenix support**. Need from Phenix: Postman collection JSON (or OpenAPI), server address, test account. If the server is only on the shop's local network, it must be exposed securely (see D-09).
3. **Talabat:** the store has a Talabat **admin account + sandbox**. Developer portal `developer.talabat.com` has Introduction / API / SFTP / API specification / FAQ. Need to work out which parts are required (answered in `TECHNICAL_DOCUMENTATION.md` §5.2).
4. **WhatsApp:** OK with the plan (free `wa.me` links now; paid Cloud API automation later).
5. **No bugs:** accepted. Asked for **this handover doc set**, to be read before every new request.
6. **Hosting:** has **$78.64 credit at FastComet**. FastComet sales chat (Orbi) offered the Starter plan at $17.88 for year 1 (regular $143.40), with 10 GB NVMe, SSL and business email. Orbi also said **`masaarnasupermarket.ae` already exists, registered via du (EITC), on du nameservers**.
7. Asked **what Ziina is**. Wants **Tabby + Tamara** included.
8. **CS-Cart folder has much more than listed**: read it with replica-skill to capture every feature.
9. Shared a Cloudflare credential in chat. **It must be revoked and replaced** and was not stored anywhere (see KNOWN_ISSUES K-01).
10. Wants a report before building starts, plus this doc structure.

### Request 4 (25 Nov 2026, 01:53)
1. **Phenix and Talabat: on hold**, added in a later phase (D-13).
2. Use the replica skills **only to view and understand** the CS-Cart files. **Don't copy code.** Build a store that has the same features (functional clone), because many CS-Cart features are needed in the supermarket (D-16). Result: `docs/recon/recon.md` + `docs/recon/features.csv` (113 rows).
3. **Domain later.** Now: **free hosting like GitHub** (plus other free tools) to test until going live on the real domain (D-14, D-15).
4. **Save all work in `D:\Masaarna supermarket\masaarna supermarket MV`** (D-17). Earlier files existed only in Claude's cloud workspace + the zip sent in chat. Nothing had been written to Saad's PC.

### Request 5 (25 Nov 2026, 02:32): feedback on test version 0.1 + Talabat Excel
Saad: "why do I need to tell you this, why isn't it included?" Claude's answer: fair. These were misses, now fixed in 0.2:
1. **EN/AR**: language switch existed but was a small link; admin was English-only. → Big language button in header (desktop + mobile), topbar, footer, mobile menu; **admin fully Arabic/English** (Arabic default).
2. **No compare**. Wants "later basket / favourites" → **Favourites (♡)**, **"Save for later"** in cart (moves item to Favourites), **"Add all to cart"**, **Buy again**, **Recently viewed**.
3. **Statuses must change automatically**, no staff clicks (people forget). → Automation rules (D-18). Staff can still override.
4. **Errors must be visible ~6 seconds** (he pressed pay and only later found the terms checkbox). → Error box + red toast for 6 s, fields outlined, scroll to first problem; **terms checkbox removed** (consent sentence under the button instead); no silently-disabled buttons.
5. **Mobile number +971 by default** with international option → country-code picker (21 countries), stored as +9715XXXXXXXX.
6. **"All sections click doesn't do anything, not like UniTheme2"** → Likely cause: opening `index.html` by double-click (browsers block JS modules from files). Fixed with bundled scripts (works from file, server, GitHub Pages). Also added UniTheme-style parts: side category menu, clickable mega menu with sub-links, deals of the day with countdown, quick view, category blocks, features strip, back-to-top, sticky header, mobile slide-in menu.
7. **Use the attached Excel as demo data** (`Masaarna_Talabat_Fix_List_SHARE.xlsx`, 373 items) → `tools/excel_to_demo.py` → 351 active products, 11 categories, 317 photo links, kg items sold as 250 g / 500 g / 1 kg. **Excel has no prices or stock → demo prices, flagged in admin.**

### Request 6 (25 Nov 2026, 07:33): logo, social links, QR codes, "is this the best?"
1. **Where are the logo and social links?** → Logo (round "Trust & Heritage" badge) now in header, footer, loading screen, store page, admin login/sidebar, printed invoice, favicon and app icon. Real links taken from the store's own QR codes: WhatsApp community, Google Maps location, Instagram, TikTok, Google review, Talabat.
2. **"Is there a better CSS/JS library? Be honest."** → Claude's honest answer: yes, modern stores use a framework + component libraries (see DECISIONS D-25). This session can't download packages (account network setting), so v0.3 is still plain HTML/CSS/JS. Proposed upgrade waiting on Saad.
3. **Put all QR codes in the right places** → Footer "Scan & connect" band (5 QR cards, desktop/tablet), store page (all 5), order confirmation (WhatsApp community + Google review). On phones the QR codes are replaced by tap buttons (you can't scan your own screen).
Files: `src/img/logo-*.png/webp`, `src/img/qr-*.webp` (each verified to scan), `src/favicon.png`.

### Request 7 (25 Nov 2026, 08:12): "done enabled, you can move now"
- Saad turned on package installs → **rebuilt the whole site on the modern stack** proposed in D-25, keeping every feature from v0.1–v0.3 and this folder structure.
- Found 6 older docs in the claude.ai Project "Masaarna supermarket" (Sept 2026: an Express build, a Cloudflare Worker "simple-shop", integrations notes). Carried over: **per-person ticked staff abilities** (D-27), **bulk edit**, **import dry run**. Also noted from them: a 732-item Excel with **sale prices** (`talabat_full_minue(AutoRecovered).xlsx`, location to confirm with Saad) and that **06 715 8201 is a landline** (may not have WhatsApp).
- Result: v1.0, 49/49 end-to-end checks, lint clean (0 errors).

### Request 8 (25 Nov 2026, 16:11): Phenix API work from the Phenix server PC
- Saad will run Claude on the Phenix server PC (desktop app + connected folder) to test the Phenix API with Postman. Postponed ("not yet").
- Prep done: read Phenix public API docs (see TECHNICAL_DOCUMENTATION §4). Plan: read-only first (login → items → prices → stock), no writes to Phenix without Saad's OK, passwords typed by Saad only.
- Session ended with a status review + roadmap (PROJECT_STATUS "Roadmap").

### Request 9 (25 Nov 2026, 18:20): start Phenix now, on the Phenix PC
- **Same chat runs on 2 devices:** (a) Saad's **main PC "sa3dooo"** (built v1.0), (b) the **Phenix PC "chinami-lg2fb4m"** (Windows, live POS / Phenix server, folders `D:\Masaarna supermarket\masaarna supermarket MV` + CS-Cart folder connected). Always check which device is connected (`get_device_info`) before file work.
- Claude's shell on the PC is a Linux VM with **no route to Phenix on localhost** and no internet → Saad runs `phenix/run-probe.bat` himself (read-only); Claude reads `phenix/probe-output/` afterwards (D-30).
- Mapped item methods from the public collection (TECHNICAL_DOCUMENTATION §4).
- Saad asked: (1) is `google/elephant-goldfish-model` good/trustworthy for the project? → it's an AI-coding design/review plugin, not a website add-on; not adopted (D-31). (2) mobile tab bar + fully responsive + "best grid JS" + "Glassy sidebar v6 / tab bar Glassy v6" → no library found under that exact name; proposal: glass style built in Tailwind (D-32, waiting Saad's OK). Saad sent a barcode by mistake: ignore it.

### Request 9b (25 Nov 2026, 18:40, on the Phenix PC): "take handover and start with Phenix API"
- Session ran on the **Phenix PC "chinami-lg2fb4m"** (main PC is "sa3dooo"); `phenix/probe-output/` didn't exist yet → probe not run.
- Built the next step so it's ready when probe data arrives: `phenix/run-sync-dryrun.bat` + `phenix/sync/` (rules in `phenix/README.md`). Tested on a mock export made from the real catalogue barcodes (325 items: 299 matched, 25 new, warnings for frozen/dupes). Nothing sent to Phenix. (`--apply` later removed, Request 18.)

### Request 10 (27 Nov 2026, 19:32): adopt UniTheme2 "design right on the storefront"
- Sources: https://cs-cart.alexbranding.com/en/unitheme2-less-routine-more-sales-all-design-right-on-the-storefront.html and https://docs.cs-cart.abt.team/ (AlexBranding docs index, Russian). Ideas only, no code copied (D-33).
- Session was still linked to the laptop "sa3dooo" (not the Phenix PC); Phenix probe still not run.
- **⚠ Two copies diverged:** another session (25 Nov, 18:50) on **"chinami-lg2fb4m"** added `phenix/run-sync-dryrun.bat`, `phenix/sync/` (dry-run sync, 7 tests) and K-27/K-28. Those files are NOT in this copy. v1.1 was saved on **"sa3dooo"** (the device linked to this chat today). Next session on either PC: copy the newer files across (v1.1 studio files listed in CHANGELOG 1.1.0 ↔ `phenix/sync*`) before new work. My issues were renumbered K-29/K-30 to avoid a clash. → **Merged 27 Nov (Request 18).**
- Built v1.1.0: design studio (theme panel, edit layout, banner editor, device frames), glass look (D-32 approved by request). 66/66 checks.

### Request 11 (27 Nov 2026, 20:14): devices, contacts, repo
- **Devices (confirmed by Saad):** main PC = **"sa3dooo"** (project folder, today's work). Phenix PC = **"chinami-lg2fb4m"**. Earlier notes saying the opposite are wrong.
- WhatsApp = store landline +971 6 715 8201 (has WhatsApp). Google review link = write-review link from the Google Business listing (place id `ChIJOyNZvZaN9T4RgGUZ_xJ9zPs`, found via Google Places; listing shows hours 10:00–23:30 and phone +971 50 117 2320: differs from the site's "7:00 AM – 1:00 AM", ask Saad).
- Saad pasted **database user credentials** (`masaarnasupermarket_db_user`) in chat: NOT stored anywhere (D-34). Looks like a hosting (cPanel/MySQL) database, not Supabase. Asked him to change that password.
- GitHub repo **Masaarna-Supermarket/Masaarna-Supermarket**: Claude has no push access yet (Claude GitHub app not installed on that organisation). Plan: once access works, push the project; then both PCs pull from GitHub (fixes the diverged copies). Turning on GitHub Pages needs Saad's OK.

### Request 12 (27 Nov 2026, 20:29): GitHub done, MongoDB, Phenix safety, hours, no TRN
- **GitHub:** Claude now has access to `Masaarna-Supermarket/masaarna-supermarket`. It is **PUBLIC** and already holds an older 3-file shop (index.html, admin.html, products.json with **732 products incl. prices + stock**, config.js pointing to the Cloudflare Worker `masaarna.masaarna.workers.dev`, no secrets). Nothing pushed yet: asked Saad whether v1.1 may replace it (old files kept in `legacy/`).
- **Database:** Saad shared a MongoDB Atlas project (free cluster "Cluster007"); the DB user pasted earlier belongs to it (not stored, D-34). Atlas has **no browser API any more** (Data API ended 30 Sep 2025), so our static site would need a server in between → recommend Supabase (D-38).
- **Phenix PC "chinami-lg2fb4m" is the live server** (real stock, the shop's POS runs on it). Saad: **no risky batch, no modification** → D-37.
- Store hours now **10:00 AM – 12:00 midnight**; delivery slots 10:00–24:00.
- **Trade licence yes, TRN no** → VAT turned off until a TRN is entered (D-36).

### Request 13 (27 Nov 2026, 21:43): Supabase, real products, Phenix support
- Keep the old GitHub data. New repo allowed, but Claude cannot create repos → prepared branch **`v1-nextjs`** (old shop stays on `main`); **push blocked until Saad says OK** (public repo).
- Supabase project **ekvoiwdrfomvlvljowdr** (org "Masaarna-Supermarket's Org", Free) was **empty and not linked to GitHub/Vercel**. Claude (through Saad's Chrome) ran schema v2 + store seed, moved helpers to `private`, Security Advisor: **0 errors** (remaining warnings: public RPCs `place_order`/`track_order` = intended; `rls_auto_enable` = Supabase's own).
- Supabase MCP connector in this session belongs to another account (sees only "new", "saadabusaif-star's Project", "plate-request-demo"), so dashboard work went through Chrome.
- Products are real (prices + images) → merged (D-39). Products still to load into the database: owner clicks **Admin → Settings → Copy catalogue to database** once logged in (live build).
- Phenix support request text written (docs/PHENIX_SUPPORT_REQUEST.md).

### Request 14 (27 Nov 2026, 22:12)
- Saad: "OK, push" → branch **`v1-nextjs` pushed** to `Masaarna-Supermarket/masaarna-supermarket` (old shop on `main` untouched; Pages not enabled).
- Owner = **masaarnasupermarket@gmail.com**: staff row added (owner). His screenshot showed dashboard membership, not a shop login: the **Auth user still has to be created** (Authentication → Users → Add user → Create new user, auto-confirm). Password never shared with Claude.
- **Sign-ups switched off** (Saad's OK); checked after reload: sign-up off, anonymous off, manual linking off, confirm e-mail on.
- Phenix: no e-mail to Phenix support for now; work together on the Phenix PC "chinami-lg2fb4m" (read-only, D-37). Next: link that PC to this chat and sync the folder (and bring its `phenix/sync*` files into GitHub).
- MongoDB password + Cloudflare token rotation: later (Saad).

### Request 15 (27 Nov 2026, 22:22)
- "Add folder" is grey on the Phenix PC: **this chat is linked to "sa3dooo" only** (one computer per chat). Plan: a **new chat inside the "Masaarna supermarket" project on the Phenix PC**, folder added there; it starts from the project notes + GitHub branch `v1-nextjs` (starter prompt given to Saad).
- Owner: one e-mail (masaarnasupermarket@gmail.com) is enough for both the Supabase dashboard and the shop admin, but the shop login must exist in Authentication → Users. Saad wants future staff added **from the shop admin** → needs a small owner-only Supabase Edge Function (secret key stays on Supabase) — proposed, waiting OK (D-41).

### Request 16 (27 Nov 2026, 22:58): Phenix is the main store/warehouse
- Website stock and prices come **from Phenix** (D-42). Website orders use Phenix stock. Two phases: A = read-only sync + reservations + staff enter web orders in Phenix; B (later, Saad's OK) = orders pushed into Phenix automatically.
- Work split on the Phenix PC chat ("Phenix PC – API test & file sync"): Step 1 file sync only (no Phenix), Step 2 API test after closing time + backup.

### Request 17 (27 Nov 2026, 23:04)
- Saad asked how the shop handles "last item in someone's cart while someone else orders" and other Phenix-link situations → **docs/STOCK_RULES.md** (14 situations) + D-43. Website parts to build next on the main PC; Phenix parts after the API test.

### Request 18 (27 Nov 2026, 23:20, on the Phenix PC "chinami-lg2fb4m"): Step 1 file sync
- Rules: nothing opened in `D:\PHENIX SOFT` or any Phenix folder; only `D:\Masaarna supermarket\masaarna supermarket MV`; no .bat/script/npm, no Phenix API.
- chinami folder updated to `v1-nextjs` v1.2; old versions copied to `archive/chinami-2026-11-25/` (nothing deleted). chinami's `phenix/sync*`, `run-sync-dryrun.bat`, `phenixId`, K-27/K-28 merged and pushed to `v1-nextjs` (v1.2.1).
- Sync tool made **dry run only** (`--apply` refuses). Real sync → Supabase with buffer + reserved (D-42/D-43). TODO updated.
- Note: chinami's local `.git` is still at v1.0; git work stays on "sa3dooo" (pull `v1-nextjs` there).
- Next: Step 2 (read-only API test) only when Saad says "start step 2", after closing + Phenix backup, login typed by Saad.

### Request 18b (27 Nov 2026, 23:37): "go" + "invite"
- Built D-43 website side (v1.3.0, see CHANGELOG). Order-key change applied to Supabase.
- **Invite not sent yet:** Supabase invite links open the shop's admin to choose a password, and the shop isn't online yet (Auth "Site URL" still default). Options for Saad: (a) create the login himself in Supabase (Authentication → Users → Add user → Create new user, auto-confirm), or (b) turn on the GitHub Pages test link, set Site URL, then invite.
- Step 2 (read-only Phenix API test): after the shop closes (midnight) and a Phenix backup, on another day is fine.

### Request 19 (28 Nov 2026, 00:07): "OK, test link"
- **Test website live:** https://masaarna-supermarket.github.io/Masaarna-Supermarket/v1/ar/ (admin: `/v1/ar/admin/`). Built from `v1-nextjs` (v1.3) in live mode and placed in folder `v1/` on `main`; the old shop at the root is untouched (Pages already served `main`). Root `.nojekyll` added so `_next/` is served.
- **Products loaded into Supabase** (859, 466 shown) from the seed files via the dashboard.
- Supabase Auth: Site URL = `.../v1/ar/admin/`, redirect allow-list `.../v1/**`. **Invitation sent** to masaarnasupermarket@gmail.com (link → "Choose your password" page).
- Checked from the public internet: public settings hold no PIN; orders and staff lists come back empty to visitors.
- To update the test site: build with `NEXT_PUBLIC_BASE_PATH=/Masaarna-Supermarket/v1` + Supabase env, copy `out/` into `v1/` on `main`, push.

### Request 20 (28 Nov 2026, 00:05–01:44, on the Phenix PC "chinami-lg2fb4m"): Step 2 started, read-only
- Shop closed, Phenix backup done (Saad). **Phenix API answers on port 8282** (`phenix/check-phenix-api.bat`: one `now/` call, no login → HTTP 401 = login needed). No data read, nothing sent.
- Probe **not run**: company ID, branch ID and login not known. Phenix app user shown = `fatima`. Don't guess logins.
- Probe review: skip `ItemsGetAllList/0/0` (heavy on live POS) and `ItemsGetChanges/` (may mark changes as delivered) on the first run; prefer `phenixtoken` (user/password goes in the URL of `initialize`).
- Phenix app runs **as Administrator** → Claude's computer use can't see it; worked from Saad's screenshots. Advised NOT to run Claude as admin on the POS PC.
- Found in Phenix (looked only, nothing saved): **PhenixWebShop** plugin installed (menu: Sync, Sync classes/items, Synchronize item balances, Options) but **not configured** (Store name/user/token empty). Phenix install also has `PhenixConnector.pqx` (Excel/Power BI connector), `PhenixUDF`/`PhenixRTD` (Excel add-ins). Reports → Customised reports → "for shop" = a sales report (item, quantity).
- Next (TODO): ask Phenix support for read-only token + company/branch ID, and whether PhenixWebShop can feed our site; fallback = Excel export of items/stock from the Stores menu.

### Request 21 (28 Nov 2026, 01:46): privacy question + Phenix PC update
- Pulled `7d3b1a7` from the Phenix PC chat (API on localhost:8282 answers 401 without login; probe not run; PhenixWebShop plugin installed but not configured; Excel fallback). Renumbered duplicate "Request 18" → 18b.
- Saad asked if his files are private. Answer: the GitHub repo is **public** (code, docs, product list with prices are readable by anyone; no passwords/keys in it, checked). Customer orders, staff and logins live in Supabase behind RLS = private. Laptop/PC folders = private. Offered: make the code private (D-44).

### Request 22 (28 Nov 2026, 02:22): Talabat should follow Phenix
- Read the Talabat Partner portal (Shops Integrations: Production, Sandbox, Settings tabs Guide/SFTP/API/Vendor Identifier), read only. All integrations "Not configured"; store internal ID 1118657, chain 1114888; sandbox exists. Notes + design in **docs/TALABAT_INTEGRATION.md** (D-45).
- Drafted one e-mail (AR + EN) to Phenix: connect Phenix with our website and Talabat, what they need, cost, what they provide → **docs/PHENIX_SUPPORT_REQUEST.md** (replaces the earlier text).

### Request 23 (28 Nov 2026, 20:27): framework/design update — banners (video + picture), UniTheme2 scrolled menu, storefront/backend extras + pending items
- Built v1.4.0 (see CHANGELOG): media library + picker, video & picture banners, smart header + category strips, Load more, sticky add bar, product photo picker, staff invite button + Edge Function, Arabic drafts for 221 products. 81/81 checks pass. D-46.
- **Not done (need Chrome/dashboard or Saad's OK):** apply `supabase/migrations/2026-11-28-media-bucket.sql` (K-34); deploy `supabase/functions/invite-staff` (K-35); push `v1-nextjs` + update test site `/v1/` (needs "OK, push"); in admin press "Copy catalogue to database" so live gets the Arabic names.

### Request 24 (28 Nov 2026, 21:23): upload error + phone checkout
- "Bucket not found" = media bucket SQL not applied yet (K-34); waits for Saad to sign in to Supabase in Chrome on sa3dooo. Message made friendly.
- Every image field now = paste link + Upload/library (MediaInput). Admin banner form has background picture + video.
- Phone checkout fixed (toasts covered the button). v1.4.1 pushed + test site updated.

### Request 25 (28 Nov 2026, 22:00–22:14): banner fit, video links, Supabase
- v1.4.2: banner Picture size (whole/fill + focus), picture-only switch, YouTube/Shorts/Vimeo links play. Test site updated.
- Supabase (Chrome "Browser 1" on sa3dooo, Saad signed in): bucket `media` + policies applied; 221 Arabic names written (names only, `supabase/migrations/2026-11-28-arabic-names.sql`); `invite-staff` deployed, legacy JWT verify off (function checks itself).

### Request 26 (28 Nov 2026, 22:34): invite not visible, 2.5 km delivery, Excel templates
- Invite fixed (only owner existed; auto-invite on save). D-47 delivery circle (map + DB check, `supabase/migrations/2026-11-28-delivery-circle.sql`, live function checked identical before replacing). D-48 Excel tools. v1.5.0.

### Request 27 (28 Nov 2026, 23:37): Excel for Talabat + Phenix, real automation, Network payments, backups
Saad's points: (1) Excel must also match **Talabat** and **Phenix**; (2) Automation with **no human interference**, idea: order numbers in sequence, "entered in Phenix" = Preparing, payment receipt number entered = Completed; (3) new payment integration **Network International (UAE) API** next to Ziina; (4) is "Copy catalogue to database" safe? How to keep **restore points**; (5) update the handover.
Agreed direction (Claude's recommendation, sent 23:40):
- Keep our own sequential order numbers (MS-xxxx, database sequence); store the **Phenix invoice number** on the order → status **Preparing** automatically. Later the Phenix sync fills it.
- **Driver link** per order (no login, secret token): "Picked up" → Out for delivery, "Delivered + cash received" → Completed.
- **Online payments** (Ziina, Network N-Genius): the gateway's confirmation marks the order paid → Completed after delivery. Timers stay only as a backup.
- Hide "Copy catalogue to database" (it overwrites live prices/stock) → owner-only advanced. Add **daily automatic backups (14 days) + Backup now + Download + Restore with preview**.

### Request 28 (29 Nov 2026, 00:16–00:20): invite link shows login; designer useless; menu bar glitch (video)
- Root cause from Supabase auth log: 2 invitation e-mails (23:34:39 + 23:34:41) → first link invalid (23:39:51 "403: Email link is invalid or has expired"). Fixed in v1.6.1 (see top).
- Video (Returns page): category row folded/unfolded in a loop near the bottom of a short page → fixed with hysteresis + bottom/short-page rules + test.
- Designer: needed a fresh admin sign-in pass (12 h); now renewed + sign-in note.

### Request 29 (29 Nov 2026, 02:10): filters, price-per-unit, picture emoji, collections, modern lists; "what can we do tonight"; update handover
- Built v1.7.0 (see top). Brands were empty for all products → detected from names. Answer to "tonight": the list "What Claude can do without Saad" above.

### Request 36 (29 Nov 2026, 20:16): "update project plan, handover, tell me where we are and what is next"
- D-57 written into STOCK_RULES / PROJECT_STATUS / TODO / DECISIONS (see top).

### Request 35 (29 Nov 2026, 19:55): "3 units sold in shop, website and Talabat — are you sure the APIs can handle it? whole opinion + missed cases"
- Answered in chat: not 100 % sure until Phenix API + Talabat Partner API are confirmed; design = Phenix master + our hub + buffer + orders written back to Phenix; Talabat SFTP is at most every 30 min (too slow for last units). Saad: no questions needed, update the plan (Request 36).

### Request 34 (29 Nov 2026, 18:57): decisions on expiry (admin only, approve each, editable steps), promotion sections like Talabat Mart, accordion sidebar like the CS-Cart screenshot, full check, handover
- Built v1.11.0 (see top, D-56).

### Request 33 (29 Nov 2026, 13:41): chat — Excel mandatory fields, Phenix vs Excel, expiry idea, offers bulk/Excel, accordion sidebar
- Answered in chat; Saad decided at 18:57 (Request 34).

### Request 32 (29 Nov 2026, 04:32): "recheck whole website, Excel export/import, ready for next phase; where is the On sale control in admin; why checkout has no apply/remove coupon; handover"
- Built v1.10.0 (see top, D-55).

### Request 31 (29 Nov 2026, 03:23): "you didn't recheck/test the whole project; emoji in 2 places; unit/price/weight in different places; keep features (filters, colour codes) on one page and inherit as dropdowns; give your best; recheck whole website; ready for second phase; handover"
- Built v1.9.0 (see top, D-54) and a repeatable whole-site check (`node tests/crawl.mjs` after build). Rule from now on: every release = `npm test` + `node tests/crawl.mjs` + `npx eslint src` + DB tests + live check.

### Request 30 (29 Nov 2026, 02:37): "check UI Moments and use what suits the website, front and back; you choose; update handover"
- Built v1.8.0 (see top, D-53). Chose only light, useful moments that guide the customer (cart feedback, progress, copy, tips) and skip decorative/heavy ones.

---

## Saad's working preferences (apply always)
- Short replies; he's often on his phone.
- Work independently; ask only when a wrong guess is costly.
- Missing access or files → finish everything else, list what's needed at the end.
- Official sources for specs, rules and pricing, with links. Say when something is unverified.
- Arabic + English for customer-facing content.
- **Never send, publish, deploy, buy or delete without his OK.**
