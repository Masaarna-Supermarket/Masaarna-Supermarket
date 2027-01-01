# CHANGELOG

## 1.20.0 (1 Jan 2027): design studio on the real website, export what you filter
- **Design on storefront** opens the real website on the whole screen (`#design`, `pages-website.tsx`, `full`): press a block, banner, plate or menu card and its form opens beside it. Phone, tablet and computer view, undo and redo (Ctrl+Z), clean view, colours and corners (`settings.home.theme`) with a check that words stay readable. The old shop studio is no longer linked.
- **Website home page:** the preview takes the space that is free; the edit buttons stand above each block (website v2.2.0), so nothing covers the words; the side menu no longer mixes with the page behind it.
- **Export** the filtered list or the ticked rows on Products, Orders, Customers, Offers and Activity log (`ExportList` in `excel.tsx`): all details, price list, CSV, Talabat file, one row per product of the orders. Dates are in local time; Phenix invoice added.
- **Product filters:** several categories, stock range, date added, removable labels; kept when you come back. Customers: search, filter, sort.
- Products that come first (pins) and Pages & content now work on masaarnasupermarket.ae. Payment methods that are not connected cannot be switched on.
- The old test shop sends visitors to masaarnasupermarket.ae (driver, track and order links stay).
- Fixed: unreadable menus in the bar for ticked products; page text showing through the top bar; arrows in Arabic.

## v1.19.0 (1 Jan 2027)
- Invoice redesigned (D-64): one A4 page for a normal order, address one part per line, both languages, no map link; also an 80 mm receipt. Items marked "Not available" no longer print.
- A cancelled order can be opened again (its items leave the stock again), and a status chosen by staff is never changed back by the automatic steps. Needs supabase/migrations/2027-01-02-reopen-orders.sql.
- Order window: item names open the product, an arrow opens it on the website; customer, phone (any country) and address can be corrected.
- Orders hold the address in parts and a second UAE number for the driver.

## v1.18.0 (1 Jan 2027)
- Website home page > Page blocks (D-63): every block can be moved, hidden, edited, copied; new blocks can be added (products row, picture banner, boxes, tabs with products). The same buttons are on the blocks inside the preview.
- "Start your basket here": number of products, button, tabs and their products. New arrivals, category row, quick facts, featured boxes, steps, Instagram photos, community and review: all editable.
- Tables block: made to fit one screen on every device; the older look is one press away.
- Side menu and footer tab: coloured cards for the tables, the WhatsApp community and "Add to your screen", plus your own cards; footer text and community button.

## v1.17.0 (1 Jan 2027)
- Offers > Sections now drives the offers page of masaarnasupermarket.ae and the home page (D-62): "Today's deals", "1 AED deals", "Under 5 AED", "Big discounts" and any section you add. New rules: ends within N days, one category, every offer. Any section also takes products by hand. Section picture, "hide it while it is empty", and a product list inside each section.
- Page look: title, text and picture of the offers page. Saving it can no longer overwrite a newer flyer.
- Fixed: "Open the order" in the new order alert did not open the order when pressed on another page.

## v1.16.0 (31 Dec 2026)
- Products page rebuilt: search by name, barcode or code; filters with counts (no photo, stock 0, low stock, hidden, on sale, on offer, Arabic name to check, no barcode, price range); sort; price, stock, section and show/hide edited in the list; bulk edit of a page or of everything that matches.
- Several photos per product (gallery, choose the main one).
- Offers > On offer: price, %, last day, stock and more edited in the row, many at once. Coupons tab. Products on offer never get a coupon discount (also enforced by the database).
- Weekly flyer: the draft is separate from the published flyer, so saving a draft changes nothing on the website. Linking a product fills names, unit and price. Paste many lines. The picture is kept in full quality. Taking the flyer down ends its offers.
- Database step 2027-01-01-order-alerts.sql and the function order-alert are installed.

## v1.15.0 (31 Dec 2026)
- Orders (D-60): search, filters (status, date, delivery or pickup, Phenix invoice), status and Phenix invoice number edited in the list. "Completed" always asks for the invoice number. A cancelled order gives its stock back and stays cancelled.
- New order alerts: bell, banner and browser notification while the admin is open; phone notifications when it is closed (needs supabase/migrations/2027-01-01-order-alerts.sql and the function order-alert).
- Offers > Weekly flyer: picture, last day, one line per product. Dearer products go on offer at the flyer price until the last day.
- Sections use photos. Each photo can be changed.
- Tests: node tests/orders.mjs (CHROME=path to Chrome if Playwright has none).

## v1.14.0 (31 Dec 2026)
- Store update from Excel reads two more columns: "Weights (g)" (for example 250,500,1000) and "Show" (yes / no). A product without a photo and without "Show" is hidden.
- Website home page: the 9 category banners can be edited (up to 14 banners). A home page saved earlier gets them at the end.
- New original tables, made only of products that stay on sale.

## v1.13.0 (31 Dec 2026)
- Products > "Update the whole store from Excel" (D-59): matched by barcode, summary first, restore point first, adds / updates / hides, never deletes. Reads our own sheet or the Talabat sheet (shop price = Talabat price - 17%). Loose items: 250, 500, 800 g, 1, 2, 3 kg.
- Website home page editor: plate cards with photo and big buttons, product picker, presses inside the preview are real edits, Save bar always visible, warning when a word was changed in one language only.
- Fixed: lists longer than 1,000 rows were cut by the database limit; they are now read in pages.

## v1.12.0 (31 Dec 2026)
- Marketing → Website home page (D-58): edit the banners and "build your table" tabs of masaarnasupermarket.ae, with a live preview. Saved in `settings.home` (needs "Edit settings"). No database change.
- Admin messages no longer appear twice. "View shop" opens masaarnasupermarket.ae.

## [1.11.0] — 2026-11-29 — Accordion admin menu, promotion sections, offers bulk + Excel, admin-only expiry
### Added
- **Admin sidebar accordion** (D-56): groups Home · Sales · Catalogue · Marketing · Operations · Settings; the open page's group opens by itself; other choices remembered; search box; small (icons) menu on PC; badges on groups (new orders, expiring items).
- **Promotion sections** (Talabat-Mart style), Admin → Offers → Sections: starter sections Today's deals (manual), 1 AED deals (offers ≤ 1 AED), Under 5 AED, Big discounts (≥ 30 %); add / edit / order / show on home. Shop: section chips on the On sale page (`/sale/?s=<id>`), home rows for sections marked "show on home page" (new home block "Offer sections").
- **Offers page**: tabs (On offer · Sections · Page look · Expiring soon), select + bulk (set % off, set / remove end date, add / remove section, end), search + section filter, **Offers Excel** (template / export / upload: code or barcode, offer_price or pct_off, ends, qty, sections, end = 1), add-offer with end date, units and section.
- **Offers end by themselves**: at their end time (database job every 5 min) or when the offer quantity is sold (database trigger); prices go back exactly (saved in offer.restore).
- **Expiring soon — ADMIN ONLY**: batches (qty, lot, production / expiry dates) in a staff-only table (customers' browsers never even request it); rules (warn days, discount steps, default section) in a staff-only table; "Needs your OK" list with suggested % → **Approve** (offer for that batch quantity, ends the day before expiry, put in a section); expired list → "Remove from stock"; batches Excel; dashboard alert + sidebar badge. Nothing about expiry appears in the shop (tested on product, sale, home and checkout pages in both languages); expiry code is in the admin bundle only.
- DB live: tables `batches`, `staff_config`; trigger `products_offer_floor`; job `masaarna-end-offers`; backups / restore include the new tables. DB tests T29–T30.
### Changed
- The page "Marketing" is now "Collections, banners & coupons" inside the Marketing group.

## [1.10.0] — 2026-11-29 — Offers page in admin, coupon at checkout, Excel round trip
### Added
- **Admin → Offers (العروض)** (D-55): how the On sale page looks (title, text AR/EN, emoji, colour, picture, live preview); list of products on offer (was / now / %, change offer price, end offer, end all); add a product to offers by search + % off. Products bulk: "Put on offer: % off", "End offer". Shop On sale page shows the new header.
- **Coupon at checkout**: same coupon box as the cart (apply, see what it saves, remove; "add X more" when below the minimum; a switched-off coupon is dropped).
- `tests/excel-roundtrip.mjs`: for products, categories, zones, banners, coupons → template, export, re-upload the same file (0 new / 0 errors / no ignored columns), write → data identical; edit in Excel (loose price per kg, brand, features); Talabat CSV, Phenix template, orders + customers exports.
- DB: settings scope (each ability changes only its part) + marketing staff may save collections/offers. Applied live. DB tests T28.
### Fixed
- **Excel price for loose items**: the export showed the 250 g price and re-uploading it cut every weight price by 75 %. Now "price" = price per kg for loose items everywhere (Excel, bulk Set price, supplier CSV, Phenix file); weight options are kept.
- Bulk "Set price" removed the weight options of loose items.
- Old price of loose items was compared with the 250 g price (form said per kg): one rule now (per kg), older data converted when shown.
- Excel re-upload: hidden products with price 0 blocked the whole file; banners gained style fields; "ar-draft" tags were dropped; price re-upload switched off "demo price" marks; temporary net fields were saved.
- Content / payments staff could change any setting (now only their part).
- Coupon at checkout would have submitted the order form (box is not a nested form).

## [1.9.0] — 2026-11-29 — Features & filters (one place for product data) + full recheck
### Added
- **Admin → Features & filters** (D-54), 5 tabs: **Features** (dropdown / several choices / colour with colour code / yes-no / text; values EN+AR; which categories; use as shop filter; show on product page; order), **Brands** (list with counts, rename / merge → every product follows), **Units & prices** (units g · kg · ml · L · pieces; price-per rule: automatic / always per kg·L / always per 100 g·ml; weight choices for loose items), **Pictures without photo** (default tile colour, extra emojis, fill suggested emoji), **Shop filters** (order + show/hide built-in and feature filters).
- Starter features: Country of origin, Dietary, Storage, Colour (colour codes, off by default).
- Shop: feature filters with counts (colour swatches for colour features), kept in the link; product page **Details** table (brand, size, features).
- Products bulk: **Set brand**, **Set <feature>**. Excel: one column per feature, `sold_as`, net unit g/kg/ml/L/pc.
- Database: table `features` (read by all, edited with "Edit categories"); backups and restore include it. Applied live 29 Nov 04:3x.
- Branded bilingual 404 page. `tests/crawl.mjs`: every shop + admin page, AR + EN, desktop + phone (156 page views) for JS errors, sideways scroll, empty pages, untranslated keys.
### Changed
- **Product form rebuilt** in sections (Basics · Price & stock · Size & unit price · Picture · Features · Visibility & lists). Each thing asked once: picture emoji (one picker, was 2 places), "Sold as" replaces "Price-per-unit base" + "units per pack", net content uses the central units, loose items pick weights from the central list (prices follow price per kg), brand + features are dropdowns from the Features page.
- Duplicate unit tables removed (3 copies → 1 in `src/lib/catalog-model.ts`). "Set picture emoji" moved from the bulk menu to Features → Pictures without photo.
- Admin Arabic completed: ~120 texts from v1.5–1.8 were English on the Arabic admin.
### Fixed
- 33 loose items from Talabat ("Per KG", unit pc) showed English "Per KG" on the Arabic shop → shown as «لكل كغ» / "per kg", and open as "Loose by weight" in the form.
- Lint errors in v1.8.0 moments (state set inside effects) fixed; unused code removed.
- "Skip to content" translated.

## [1.8.0] — 2026-11-29 — "moments" (micro-interactions)
### Added
- `src/components/ui/moments.tsx` (D-53): RollingNumber, Burst, CopyButton, TideBar, RingStatus, TeachTip, flyToCart/bumpCart, Ripples. Ideas from the UI Moments gallery (MIT), written fresh.
- Shop: fly-to-cart + cart bump, rolling quantity and badges, heart burst, tide free-delivery bar, paper-plane Place order, one-time map tip, copy order number, button ripple.
- Admin: copy-tick driver link, Excel ring → tick, ink switches, ripple on all buttons. Drawn tick on every checkbox.
- `MotionConfig reducedMotion="user"`; CSS effects also off with reduced motion.
- Tests: rolling stepper, cart bump, order copy button.

## [1.7.0] — 2026-11-29 — filters, price per kg/L, emoji pictures, home collections
### Added
- **Filters** (D-52): brand (with counts, search, "No brand / local"), price chips (Under 5 · 5–15 · 15–30 · 30+) + min/max, in stock, on sale, new arrivals, sold by (weight / volume / multipack), sub-categories. Counts follow the other filters. Removable chips + Clear all. **Filters live in the link** (Back, refresh and sharing keep them).
- **Phone**: sticky Filters + Sort bar under the header, filter **bottom sheet** with "Show N products".
- **Sort**: recommended, bestsellers, newest, price ↑↓, **best value (per kg / L)**, biggest discount.
- **Endless list**: next 40 load automatically while scrolling (Load more kept as fallback); how far you scrolled is remembered when you come back.
- **Price per kg / L / 100 g / 100 ml / piece**, read automatically from the size or name ("1.4L", "400 g", "6 x 330 ml", Arabic digits too) for 277 of 466 products; manual "Net content" in the product form overrides.
- **Picture emoji** suggested from the name (EN/AR) when there is no photo, softer tile; emoji picker in the product form; bulk "Set picture emoji automatically".
- **Home collections** Most popular · Bestsellers · New arrivals: pin items one by one (product form), in bulk (Products → select → "Add to …/Remove from …"), or by Excel (`lists` column); per list "pinned first, then automatic / pinned only / automatic only"; reorder pins; preview of what customers see. "See all" pages `/list/?k=popular|best|new` with all filters. "New" badge for items added in the last 30 days.
- **Brands filled** for 243 products from the names (tools/brands.py; only empty brands; live DB via SQL).
- Excel products: `emoji`, `net_qty`, `net_unit`, `lists` columns.
### Faster
- Product cards skip off-screen rendering (content-visibility) and no longer animate layout on every list change.

## [1.6.1] — 2026-11-29 — invite link fix, menu bar flicker, designer access
### Fixed
- **Staff invitation link opened the normal login.** Cause (Supabase auth log): two invitation e-mails 2 s apart; the second cancels the first, so the first link answered "Email link is invalid or has expired" and the admin showed email + password. Now: Save/Invite buttons lock while sending; the server refuses a repeat within 2 minutes; an old/used link shows "This link no longer works" + **Send me a new link**; login has **Forgot password / first time here?**; after choosing a password the person goes straight into the admin.
- **Menu bar flicker on short pages** (video 28 Nov): hiding the category row shortened the page, the browser moved the scroll position, which looked like scrolling up, so the row came back (loop). Now 40 px of travel is needed, 450 ms pause after each change, never on short pages or near the bottom.
- **"Design on storefront" showed nothing** when the admin sign-in was older than 12 h: the design pass is now renewed while the admin is open and when the link is pressed; without sign-in a note explains what to do.
- Live site no longer flashes "Test version" before data loads.

## [1.6.0] — 2026-11-29 — no-click order flow, Network + Ziina payments, backups, Talabat/Phenix files
### Added
- **Order statuses move on real events** (D-49): Phenix invoice no. (or "entered in Phenix") → Preparing; **driver link** (secret, no login: map, call, cash to collect) "Picked up" → Out for delivery, "Delivered" + cash → Completed; card paid online → Completed after delivery; pickup paid → Completed. Database trigger + same rules in the test version. Automation page: "Events + timers as backup" or "Events only", driver WhatsApp number. Admin order window: Phenix invoice no., receipt no. → paid, Send to driver / Copy link.
- **Online payments** (D-50): Supabase Edge Function `pay` for **Ziina** and **Network International N-Genius** (hosted pages; card numbers never touch our site), webhooks (`?hook=ziina` HMAC-verified, `?hook=network` re-checked with the API), check on return, "Pay now" retry on the order page. Payments page shows whether keys are set (test/live). Keys only in Supabase Secrets.
- **Restore points** (D-51): daily automatic backup 03:00 UAE (14 kept), Backup now, Download (off-site copy), Restore chosen parts with preview; a safety copy is taken before every restore; staff logins never touched.
- **Talabat file** (Delivery Hero SFTP format: sku, barcode, active, price, quantity; available = stock − buffer) as CSV `1118657.csv` or Excel. **Phenix upload** accepts Phenix/Arabic column names; new Phenix items are added hidden (tag from-phenix).
### Changed
- "Copy catalogue to database" → owner-only **Advanced: Add missing products** (insert-only, never changes live prices/stock).
### Tests
- 104 browser checks; DB tests T20–T25 (events, driver link, closed orders, paid only by server, backups owner-only, restore + safety copy).

## [1.5.0] — 2026-11-28 — delivery circle 2.5 km, Excel bulk tools, staff invite fix
### Added
- **Delivery only within 2.5 km of the shop** (D-47). Checkout map (OpenStreetMap, free) with the shop, the delivery circle and a pin: "Use my location" (GPS) or tap/drag. Outside the circle: clear message + "Pick up from the shop instead". The **database checks it too** (`place_order`: NEED_LOCATION / TOO_FAR, distance saved on the order). Admin → Delivery: radius + shop position. Order window + invoice: "Open location in Google Maps" + km. Orders export has km + map link.
- **Excel for every admin list** (D-48): **Excel template** (Data sheet with drop-downs + Arabic/English Help sheet + example row), **Export Excel**, **Upload Excel** with dry run (new/updated counts, row errors block saving; empty cells keep old values). Products, Categories, Delivery zones, Coupons, Banners; export only: Orders, Customers. Old "import any CSV with column matching" kept for Phenix/other files.
### Fixed
- Staff: "Send login invite" was hidden (only the owner existed). New hint, and saving a new person sends the invitation automatically.
### Tests
- 93 browser checks + DB tests T17–T19 (no pin, 5 km away refused, 0.4 km accepted).

## [1.4.2] — 2026-11-28 — banner pictures fit + YouTube/Vimeo videos
### Fixed
- Banner pictures were cut / not centred: new **Picture size** setting, default **Whole picture** (centred, soft blurred fill around it, nothing cut); **Fill banner** crops with chosen side (start/centre/end + top/centre/bottom).
- Video links from **YouTube (incl. Shorts) and Vimeo** now play as banner backgrounds (muted, looped, no controls; YouTube cover picture automatic). Before, only MP4 links worked.
### Added
- **Show title & buttons** switch: off for flyers that already have text (no dark layer, whole banner is one link).
- Same options in admin → Marketing → banner form. 4 new checks (87 total).

## [1.4.1] — 2026-11-28 — phone checkout fix + picture/video field everywhere
### Fixed
- **Phone: Checkout button could not be tapped**: "added to cart" messages sat on top of it at the bottom of the screen. Messages now show at the top on phones, no "added" message while the cart is open, and the cart total + Checkout button are pinned to the bottom of the cart.
- Media library: "Bucket not found" replaced by a clear note ("Uploading is not switched on yet, paste a link").
### Added
- One **picture/video field** in every edit form: preview + paste a link + "Upload / library" (product photo, admin banner picture + video, storefront banner editor).
- 2 new phone checks (83 total).

## [1.4.0] — 2026-11-28 — media banners, smart header, storefront extras
### Added
- **Media library** (D-46): admin page "Media library" + pop-up picker. Upload pictures (made smaller automatically: WebP, max 1600 px) and videos (MP4/WebM, up to 20 MB, live mode only); drag & drop, copy link, delete. Supabase Storage bucket `media` (public read, staff with marketing/product rights write) → `supabase/migrations/2026-11-28-media-bucket.sql` (**not applied yet**).
- **Video banners**: muted, looped, plays only on the visible slide; cover picture while loading; people with reduced motion or data saver see the picture only.
- **Picture banners**: optional phone picture, dark layer 0–80 % for readable text, choose which side stays in view. Banner type picker now 5 types.
- **Smart header** (UniTheme2-style scrolled menu, rebuilt): hides when scrolling down, comes back on scroll up (phones); on desktop the category row folds away and returns. Studio option "Header when scrolling": smart / always visible / scrolls away.
- **Category strip**: phone chip strip under the header (active one highlighted, centred); desktop strip arrows + active underline.
- Listings: **Load more** (40 at a time) with "Showing X of Y" bar.
- Product page (phone): **sticky add-to-cart bar** once the main button scrolls away.
- Product form: "Choose photo from library".
- Staff page (live): **Send login invite** button → Edge Function `supabase/functions/invite-staff` (owner only; already-registered people get a password-reset email). **Function not deployed yet** (D-41).
- **Arabic names drafted for all 221 products** that had English only (K-32), tagged `ar-draft`; admin button "Arabic names to check (N)"; saving a product clears the tag. Review list: `tools/ar_names_review.csv`. Demo data version 8.
- 15 new end-to-end checks (81 total, all passing).

## 2026-11-28 — Phenix PC findings (no website change)
- `phenix/check-phenix-api.bat` + `.ps1`: no-login check that the Phenix API answers (port 8282 confirmed). HANDOVER Request 20, TODO and TECHNICAL_DOCUMENTATION updated.

## [1.2.1] — 2026-11-27 — Phenix dry-run sync merged from the Phenix PC
### Added
- `phenix/sync/`: Phenix → website **dry-run sync** (mapper, diff report, CSVs, class-map suggestion, `--include-new` preview), 7 unit tests; `phenix/run-sync-dryrun.bat`. `Product.phenixId` field. (Built 25 Nov on "chinami-lg2fb4m", merged into `v1-nextjs` 27 Nov.)
### Changed
- Sync tool is **dry run only**: `--apply` removed (refuses with a message). Real sync will write to Supabase with buffer + reserved stock (D-42, D-43).
- `.gitignore`: `phenix/sync-output/`. K-27, K-28 added.

## [1.1.0] — 2026-11-27 — design right on the storefront
### Added
- **Design studio on the storefront** (UniTheme2 "less routine, more sales" ideas, rebuilt natively, D-33). Only a signed-in admin with the ability sees it; changes are a **draft** until Save.
  - **Theme panel**: 7 colour schemes (incl. Ramadan night, UAE National Day) + custom colours, corner roundness, button shape, product card style, header size, glass look, stickers, quick view, price per kg; products per row **per device** (desktop / tablet / phone); settings search; reset to Masaarna default; panel side + dark panel remembered.
  - **Edit layout**: home blocks outlined with a toolbar: drag, up/down, hide (hidden blocks stay as a compact bar).
  - **Banner editor**: 4 types (emoji, text on background, products + text, image + text), 10 gradients from theme colours (follow the colour scheme) + 24 ready-made, alignment, text colour, up to 3 buttons, product picker (up to 20).
  - **Phone & tablet frames**: the real mobile page with the draft applied.
  - Admin bottom bar, collapsible to a round button; one tool at a time (unsaved changes block switching, 6-second message).
- **Glass look** (D-32): floating glass bottom tab bar with active bubble, glass menus/header/admin sidebar; on by default, switchable.
- Admin sidebar: "Design on storefront" link.
- 17 new end-to-end checks (66 total).

## [1.3.0] — 2026-11-27 — stock safety (D-43)
### Added
- Checkout **re-checks live stock** when opened and tells the customer what changed ("sold out, removed" / "only N left").
- **Last item** taken by someone else: clear message naming the item; the database lock already guarantees only one order gets it.
- **One-time order key**: a double click or slow network can't create two orders (database + demo). Applied to Supabase (`supabase/migrations/2026-11-27-order-key.sql`).
- Admin order: **"Not available"** per line at picking (stock back, total recalculated, WhatsApp message to the customer); **"Entered in Phenix"** tick + Phenix column in the orders list (reserved stock for the future sync, D-42).
- Settings: **safety margin per item** (`stockBuffer`, default 1) for the Phenix sync. Cards show "Only N left" (≤ 3).
- Admin **"Choose your password"** page for invite/reset links (live mode).
- Tests: 70 website checks; database tests T15 (double order key) and T16 (last item) pass.

## [1.2.0] — 2026-11-27 — real catalogue + secure database
### Added
- **Real product list merged** (`tools/merge_real_products.py`, `assets/real-products-2026-09.json`): 246 items got real price/stock, 486 new items added, 125 items with made-up prices hidden → **466 products shown**, all with real prices (221 still need Arabic names).
- **Supabase schema v2** (`supabase/schema.sql`): Row Level Security on every table, staff = Supabase logins listed in `staff` with ticked abilities enforced by the database, settings can never hold PINs, helpers in a private schema, automatic statuses via pg_cron, orders only through `place_order()` (prices re-checked), tracking only through `track_order()`. **Applied to project ekvoiwdrfomvlvljowdr** (categories, banners, zones, coupons, settings loaded). 14 security tests (`tests/db/`).
- **Live mode in the app**: admin login with e-mail + password, staff page edits the `staff` table, "Copy catalogue to database" button, orders/log loaded from the database.
- `docs/PHENIX_SUPPORT_REQUEST.md` (Arabic + English).
### Changed
- Only shown products get a pre-built page (987 pages instead of 1,700+).

## [Unreleased]
### Changed
- Store hours 10:00 AM – 12:00 midnight; delivery slots 10:00–24:00.
- No TRN yet → no VAT: "incl. VAT" hidden, invoice titled "Invoice"; new TRN field in Admin → Settings switches VAT and "Tax invoice" on (D-36).
- Store WhatsApp = +971 6 715 8201 (confirmed); Google review button/QR link = write-a-review page of the Google listing. Old demo browsers are updated automatically.
### Added
- `phenix/`: read-only Phenix probe (PowerShell + .bat) and Postman collection/environment (no secrets).
### Docs
- Phenix item methods + field mapping; two-device note; D-30…D-32.
- Phenix API notes (auth, URL format, incremental sync), roadmap, request 8.

## [1.0.0] — 2026-11-25 — rebuilt on a modern stack
### Changed
- Whole site rebuilt with **Next.js 16 + TypeScript + Tailwind 4 + Radix UI + Embla + Motion + Zustand** (D-25, D-26). v0.3 kept in `archive/`.
- Real page addresses: `/ar/p/<product>/`, `/ar/c/<category>/` (801 pre-built pages, Google product data on each product).
- Root address always opens Arabic unless the visitor chose English (D-28).
### Added
- Swipeable product rows and banner slider, hover zoom on product photos, animated add-to-cart stepper, slide-in cart and menu.
- Admin: 14-day revenue chart, **bulk edit** (price, % change, stock, category, show/hide), **CSV/Excel import with column matching + dry run**, **staff with per-person ticked abilities** (D-27, from the Sept 2026 decision).
- Self-hosted Tajawal font; GitHub Pages sub-folder support; `.env.example`.
### Fixed
- Rows skipped by a fast scroll stayed as placeholders.
- Arabic admin sidebar hidden on desktop; numbered labels not translated.
- Photos that failed before the page was interactive showed a broken image.
- Checkout form squeezed into a thin column; time ranges reversed in Arabic.

## [0.3.0] — 2026-11-25
### Added
- Store logo everywhere (header, footer, loading screen, store page, admin, invoice, favicon, app icon).
- Real social links + the store's own QR codes (WhatsApp community, location, Instagram, TikTok, Google review): footer "Scan & connect", store page, order page; topbar/footer/mobile-menu icons; editable in Admin → Settings.
- Mobile bottom navigation (Home, Categories, Search, Favourites, Cart); arrows on product rails.
### Fixed
- Oversized "Start shopping" button on mobile.

## [0.2.0] — 2026-11-25
### Added
- Demo catalogue from Saad's Talabat Excel (351 active items, 11 categories, photo links, kg items with 250 g/500 g/1 kg); `tools/excel_to_demo.py`.
- Automatic order statuses (`js/automation.js`, Admin → Automation, `auto_advance_orders()` + pg_cron in schema).
- Admin in Arabic and English (`js/admin-i18n.js`), Arabic default.
- UniTheme-style storefront parts: side category menu, clickable mega menu, deals of the day + countdown, quick view, category blocks, features strip, mobile slide-in menu, back-to-top, sticky header.
- Favourites with "Add all to cart", "Save for later" in cart, Buy again, Recently viewed.
- Phone country picker (+971 default), numbers stored as +971….
- 6-second error box + red toasts, fields outlined; broken photos fall back to a tile.
- `tools/build.mjs` bundles → pages work when opened straight from a file.
### Removed
- Compare feature; terms checkbox (replaced by consent line).
### Fixed
- Orders showed "Today" forever: slots now keep their real date.

## [0.1.0] — 2026-11-25
### Added
- CS-Cart Multi-Vendor feature recon (names only, no code): `replica/recon.md`, `replica/features.csv` (113 features: 33 built, 10 partial).
- Test website `src/`: bilingual storefront (Arabic RTL default + English) and admin panel, demo data (42 products, 11 categories), PWA.
- `supabase/schema.sql` with RLS, `place_order()` and `track_order()` (draft, Stage 5).
- GitHub Pages workflow, Playwright e2e tests (24/24 passing).
### Changed
- Decisions D-13…D-17: Phenix + Talabat on hold, domain later, GitHub Pages + Supabase for testing, CS-Cart read for features only, all files in `D:\Masaarna supermarket\masaarna supermarket MV`.
### Fixed
- Order tracking showed stale status when the shop tab was open while staff changed it.
- Typo search now handles swapped letters ("mlik" → Milk).
- Checkout form layout; stray focus outline under the menu.

## [0.0.1] — 2026-11-25
### Added
- Project handover pack: README, HANDOVER, REQUIREMENTS, PROJECT_STATUS, TECHNICAL_DOCUMENTATION, DECISIONS, TODO, KNOWN_ISSUES.
- Decisions D-01…D-05 agreed; D-06…D-12 proposed.
### Security
- Flagged Cloudflare token exposed in chat (K-01). Not stored.
