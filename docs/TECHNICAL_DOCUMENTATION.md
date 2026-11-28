# TECHNICAL DOCUMENTATION

## 0. Current build (v1.0)
- **Framework:** Next.js 16 App Router, TypeScript, `output: "export"` (static HTML), `trailingSlash: true`, `basePath` from `NEXT_PUBLIC_BASE_PATH` (GitHub Pages sub-folder). Root layout is `src/app/[lang]/layout.tsx` (lang = ar | en, sets `dir`). `public/index.html` redirects `/` to `/ar/` (or `/en/` if chosen before).
- **Pages:** `generateStaticParams` builds every category (`/c/[cat]`), product (`/p/[slug]`, with JSON-LD Product data and per-product title/description) and info page in both languages = 801 pages. Search, order, track, item use `?query` and render in the browser.
- **Data (`src/lib/store.ts`, Zustand):** initial state = built-in catalogue (so HTML is complete for Google); `init()` then loads localStorage (demo) or Supabase (if `NEXT_PUBLIC_SUPABASE_*` set). Same actions both ways: `saveItem`, `removeItem`, `saveSettings`, `placeOrder` (re-checks price/stock/slot), `updateOrder`, `runAutomation`, `trackOrder`. Other tabs sync via the `storage` event.
- **Cart (`src/lib/cart.ts`):** lines, favourites, coupon, recently viewed, my orders, persisted on the device.
- **Automation (`src/lib/automation.ts`):** status plan per order; runs every 30 s in any open shop/admin page in demo; `auto_advance_orders()` + pg_cron when live.
- **UI:** Tailwind tokens in `globals.css`; Radix Dialog for cart/menu/quick view/age check/admin modals; Embla for banner slider and product rows; Motion for add-to-cart/drawers; Sonner toasts (errors 6 s).
- **Admin (`src/components/admin`):** single page with hash tabs; English labels translated by `i18n.ts` (Arabic default, numbered labels via patterns). Staff abilities (`PERMS` in `types.ts`) hide screens and buttons.
- **Live mode (v1.2, D-40):** when `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY` (publishable key) are set at build time, `store.init()` reads the database. Admin login → `staffSignIn()` (Supabase Auth) → `staff` row gives abilities → `loadStaffData()` loads all products, orders, log. Writes go straight to tables and are allowed/refused by RLS (`private.has_perm()`). `uploadCatalogue()` copies the built-in catalogue (200 rows per request). DB tests: `tests/db/` on a local Postgres.
- **Design studio (v1.1, D-33):** `src/lib/theme.ts` (defaults, presets, gradients, `themeCss()` → CSS variables `--color-brand-*`, `--radius-*`, `--cols-*`; `themeAttrs()` → `html[data-btn|card|header|glass|stickers|quick|unit]`; `HOME_BLOCKS` + `resolveLayout()`), `src/lib/studio.ts` (Zustand drafts, panel prefs, admin session), `src/components/studio/ThemeStyle.tsx` (applies saved theme or draft; preview frames get drafts by `postMessage`), `Studio.tsx` (bar, panels, frames), `EditBlock.tsx` (layout toolbars). Saved in `Settings.theme`, `Settings.homeLayout`, `Banner.style`. CSS rules for the options are unlayered in `globals.css`. A boot script in `[lang]/layout.tsx` re-applies the last saved theme before paint.
- **Tests:** `tests/e2e.mjs` builds nothing itself; `npm test` = build + run (49 checks incl. mobile, Arabic admin, automation, permissions, bulk edit, import, 6-second errors, sub-folder smoke test done manually).

---
Original plan below (production target). Decision refs in `DECISIONS.md`.

## 1. Architecture

```
Customer (phone/PC, PWA)
   │
Cloudflare (DNS · CDN · Turnstile antibot · image resize/WebP)
   │
Next.js app (storefront + /admin) ── Cloudflare Workers (OpenNext adapter)
   │
Supabase: Postgres (+ Row Level Security) · Auth · Storage · Edge Functions · Cron
   │
Integrations (server-side only, secrets in env vars):
   Phenix ERP · Ziina · Tabby · Tamara · WhatsApp · Talabat · Meta · Google · AI
```

## 2. Stack

| Layer | Choice |
|---|---|
| Frontend | Next.js (App Router) + TypeScript + Tailwind, RTL support, PWA |
| Hosting | Cloudflare Workers/Pages (free tier) |
| Database/Auth/Files | Supabase (free tier at start → Pro $25/mo once orders are regular; free projects pause after a week of low activity) |
| Images | Supabase Storage or Cloudflare R2, served as WebP/AVIF |
| Background jobs | Supabase Cron + Edge Functions (Phenix sync, feeds, reminders) |
| Tests | Playwright (e2e), Vitest (unit) |
| Monitoring | Sentry (free tier) or Cloudflare logs |

## 3. Data model (first draft, vendor-ready)
`vendors` · `stores` · `categories` · `brands` · `products` · `product_variants` · `product_features` · `prices` · `stock` · `customers` · `addresses` · `carts` · `orders` · `order_items` · `payments` · `refunds` · `delivery_zones` · `delivery_slots` · `promotions` · `coupons` · `loyalty_ledger` · `reviews` · `banners` · `pages` · `admin_users` · `roles` · `permissions` · `audit_log` · `sync_jobs` · `sync_errors` · `integration_settings`
Every product/order row carries `vendor_id` (D-12).

## 4. Phenix ERP (top priority)
- Requirement on Phenix side: **DataService enabled** on the Phenix server.
- Auth: username/password session **or** `phenixtoken` issued by Phenix support. Confirm which one with Phenix.
- **From the public docs (api.phenixsoft.com, read 25 Nov 2026; first part only):**
  - Base: `http://<server>:8282/api/rest/TPhenixApi/<Method>/<param1>/<param2>/` (**confirmed 28 Nov: chinami-lg2fb4m answers on `localhost:8282`, HTTP 401 without login**) (params URL-encoded, empty = `//`; JSON bodies for POST/PUT).
  - Session login: `GET .../initialize/{compid}/{branchid}/{username}/{password}/` with Basic auth → session id; later calls send `Pragma: dssession=<id>`; `GET .../CloseSession/` ends it.
  - Or header `phenixtoken: <token>` (from Phenix support): no initialize/Pragma needed. **Preferred for the website sync.**
  - Item/class methods return `transaction_log_id`: pass the last saved id to get only changed records (incremental sync). `MaxTransactionId/` gives the latest id.
  - Seen so far: `SetLanguage`, `SetDateFormate`, `now`, `Storage` (warehouses), `branch`, class image upload. Item/price/stock/invoice methods are in the rest of the collection: to be mapped on the Phenix PC.
- **Item methods (found 25 Nov, 18:30):**
  - `GET ItemsGetAllList/{classId}/{pageNum}`: classId 0 = all classes, pageNum 0 = full list. Returns `result`, `max_trnlg_id`, `pagecount`, `items`.
  - `GET ItemsGetChanges/`: `deleted`, `edited` (changed items), `max_trnlg_id`: the incremental sync source.
  - `GET Itemimage/{itemId}`, `ItemAttachments/{itemId}` (base64 images) · `Storage/` (warehouses) · customers: `CustomerGetAllList`, `CustomerGetNewList/`.
  - Item fields: `Material_id`, `Material_code`, `Material_BarCode`, `Material_aname`, `Material_ename`, `Material_Class_ID`, `mat_vatper`, `mat_isfrez`, `Material_Resturant_RemainAmount` (stock? to confirm), `Funits[]` (per unit: `Ut_Name`, `Ut_Equal`, `Ut_Def`, `ut_barcode`, `Ut_Sell_Price`, `Ut_Dis_Price`).
  - **Mapping plan:** product id = `Material_id`; barcode = `ut_barcode` (or `Material_BarCode`); price = default unit `Ut_Sell_Price`; sale price = `Ut_Dis_Price` when lower; units → product variants; class → category (mapping table in admin).
  - Still unknown: real warehouse stock method, sales invoice method (later).
- **Probe tool:** `phenix/run-probe.bat` (read-only, PowerShell, password never saved) → `phenix/probe-output/` (git-ignored). Postman versions in `phenix/postman/`.
- Network: if the server is only on the shop's LAN → Cloudflare Tunnel on a shop PC (no open ports).
- Flow: Phenix → web every N minutes (items, prices, stock, barcodes) · web → Phenix on order paid/confirmed (sales invoice) · retry queue + admin sync log.
- Postman: no install needed. The web app can import the collection; it can't reach a Phenix server that's private to the shop network.

## 5. Integrations

### 5.1 Payments
- **Ziina**: UAE payment gateway licensed by the UAE Central Bank (Stored Value Facility). Cards, Apple Pay, Google Pay, payment links. Hosted checkout + webhook. Published fee example: 2.6% + AED 1 for UAE cards (verify on signup).
- **Tabby / Tamara**: buy-now-pay-later. Merchant onboarding, sandbox keys, checkout session + webhook, each needs promo widgets on product/cart pages.
- **COD**: cash/card on delivery.

### 5.2 Talabat (Delivery Hero "Local Shops" partner integration)
Which parts of developer.talabat.com we need (assumes it matches the Delivery Hero Local Shops docs. Talabat's site couldn't be opened from here, so this is unverified):
| Section | Need it? | Use |
|---|---|---|
| Introduction | Read once | Overview, onboarding |
| API → Catalog | **Yes, first** | Push price, stock, active status per SKU |
| API → Incoming Orders | Yes, P3 | Receive Talabat orders into admin / Phenix |
| API → Outlets | Yes, P3 | Open/close the store on Talabat from admin |
| API → Promotions | Later | Push discounts |
| SFTP → Catalog | Alternative to Catalog API | Upload a CSV of SKU/price/stock on a schedule, simplest option |
| API specification | Yes (developer) | Exact endpoints and fields |
| FAQ | Read once | Vendor IDs, sync times |
Credentials come from the Talabat **Account Manager**: Client ID, Client Secret, Chain ID, Vendor ID(s), SFTP user/password. Test with sandbox / test vendor first.

### 5.3 WhatsApp
- P1: `wa.me` deep links (order summary prefilled) = free.
- P2: WhatsApp Cloud API (Meta), templates for order confirmed / out for delivery. Per-message charges apply (see KNOWN_ISSUES K-04).

### 5.4 Marketing / remarketing
Google Merchant Center feed, GA4, Google Ads remarketing tags · Meta Pixel + Conversions API + catalog feed (Facebook/Instagram dynamic ads) · Instagram Graph API for catalog/posts · TikTok pixel.

### 5.5 AI
Claude API (server-side) for search query understanding, AR↔EN translation, product descriptions, recommendations.

## 6. Environments
`local` → `staging` (*.pages.dev / workers.dev) → `production` (masaarnasupermarket.ae). Production deploy only with Saad's OK.

## 7. Secrets (names only, values never in repo)
`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `PHENIX_BASE_URL`, `PHENIX_USER`/`PHENIX_PASSWORD` or `PHENIX_TOKEN`, `ZIINA_API_KEY`, `TABBY_SECRET_KEY`, `TAMARA_API_TOKEN`, `WHATSAPP_TOKEN`, `TALABAT_CLIENT_ID`, `TALABAT_CLIENT_SECRET`, `META_CAPI_TOKEN`, `ANTHROPIC_API_KEY`, `CLOUDFLARE_API_TOKEN` (CI only).

## v1.4.0 additions (28 Nov 2026)
- **Media** — `src/lib/media.ts` (`listMedia`, `uploadMedia`, `removeMedia`, `shrinkImage`, `isVideo`); UI `src/components/media/MediaLibrary.tsx` (`MediaGrid`, `MediaPicker`); admin page `src/components/admin/pages-media.tsx`. Live: Supabase Storage bucket `media` (SQL: `supabase/migrations/2026-11-28-media-bucket.sql`). Demo: data-URLs in localStorage key `ms_media` (pictures only). Errors: `VIDEO_TOO_BIG`, `BAD_TYPE`, `VIDEO_NEEDS_LIVE`, `DEMO_STORAGE_FULL`.
- **Banner style** — `BannerStyle.preset` adds `"video"`; new fields `video`, `imageMobile`, `overlay` (0–80), `focus` (`start|center|end`). Rendered by `SlideMedia` in `Home.tsx` (`<video muted loop playsInline>`, `<picture>` with phone source).
- **Header** — `Theme.headerScroll` (`smart|always|static`, default smart); `useSmartScroll` + `Strip` in `Header.tsx`; test ids `site-header` (`data-hidden`), `cat-row`, `cat-chips`.
- **Listing** — `PagedGrid` (40 per page) in `Listing.tsx`. **Product page** — sticky bar `sticky-add` (IntersectionObserver).
- **Staff invite** — `store.inviteStaff(email)` → `supabase/functions/invite-staff/index.ts` (Deno; service-role key only in Supabase secrets; owner check via `staff` table; invite or reset). Excluded from tsc/eslint.
- **Arabic drafts** — `tools/ar_names_draft.txt` → catalog (`ar-draft` tag), `tools/ar_names_review.csv`.
