# REQUIREMENTS: Master feature checklist

Nothing on this list may be dropped without Saad's written OK (log it in `DECISIONS.md`).
☑ = built in the test version (some partly; see `docs/recon/features.csv` notes) · `P1` = Phase 1 (launch) · `P2` = growth · `P3` = marketplace/Talabat · ☐ = not built · ☑ = built and tested.

> Stage 1 (CS-Cart recon) will **add** every remaining CS-Cart Multi-Vendor feature found in the licensed folder. Additions are marked `[CS]`.

## 1. Storefront (UniTheme2-style, original design, Masaarna brand)
- ☑ P1 Arabic (RTL) + English, language switch, AED prices, 5% VAT shown
- ☑ P1 Mega category menu, sticky header, search bar, mini-cart
- ☑ P1 Home blocks: hero/promo banners, seasonal offers, popular / bestsellers / on sale tabs, featured boxes, brand strip
- ☑ P1 Product cards: image, price, old price, badge, quick add, qty stepper
- ☑ P1 Product page: gallery, options/weights, related items, stock status
- ☑ P1 Instant search (AR/EN, typo-tolerant)
- ☑ P1 Cart, guest + account checkout, saved addresses, map pin
- ☑ P1 Delivery zones (Siyouh / Tilal first), time slots, min order, fees, pickup option
- ☑ P1 Order tracking page + order history
- ☑ P1 Installable app (PWA), fast on mobile
- ☑ P1 Footer with WhatsApp, Location, Instagram, TikTok, Talabat links, phone

- ☑ P1 Automatic order statuses, no staff clicks (D-18)
- ☑ P1 Phone country picker, +971 default (D-21)
- ☑ P1 Errors visible 6 s, no hidden checkbox (D-20)
- ☑ P1 Quick view, deals countdown, side category menu (UniTheme-style)

## 2. Admin panel (CS-Cart-style, A–Z)
- ☑ P1 Design right on the storefront: theme, layout, banners, device frames, draft mode (v1.1)
- ☑ P2 Glass tab bar / menus (v1.1)
- ☑ P1 Bulk edit: price, % change, stock, category, show/hide (v1.0)
- ☑ P1 Staff with per-person abilities (test version, v1.0)
- ☑ P1 CSV import with column matching + dry run (v1.0)
- ☑ P1 Revenue chart (14 days)
- ☑ P1 Admin in Arabic + English
- ☑ P1 Dashboard: sales, orders, top products, low stock
- ☑ P1 Products: CRUD, categories, brands, features/filters, options/variations, bulk import/export CSV, images
- ☑ P1 Orders: statuses, edit, print invoice (VAT), refunds, notes
- ☐ P1 Customers: list, groups, addresses, order history
- ☑ P1 Delivery: zones, slots, fees, drivers (basic)
- ☐ P1 Payments: method settings (COD, Ziina, Tabby, Tamara)
- ☑ P1 Content: banners, pages, menus, blocks layout
- ☑ P1 Settings: store info, taxes, currencies, languages, emails/notifications
- ☐ P1 Admin users, roles and permissions, activity log
- ☐ P2 Promotions: coupons, cart rules, catalog discounts, BOGO
- ☐ P2 Loyalty / reward points, gift cards
- ☐ P2 Reports: sales, products, customers, abandoned carts, exports
- ☐ P2 Reviews and ratings moderation
- ☐ P3 Vendors: sign-up, profile, vendor admin panel, products approval, commissions, payouts, vendor reports `[CS]`
- ☐ `[CS]` Further items from CS-Cart recon (Stage 1)

## 3. Phenix ERP (TOP PRIORITY, on hold to a later phase: D-13)
- ☐ P1 Connect to Phenix DataService (session login or `phenixtoken`)
- ☐ P1 Pull products, barcodes, categories, prices, stock → website (scheduled + manual "sync now")
- ☐ P1 Push web orders → Phenix (sales invoice / order), with retry queue
- ☐ P1 Customers sync (optional, decide in Stage 2)
- ☐ P1 Sync log + error screen in admin

## 4. Payments
- ☑ P1 Cash on delivery / card on delivery
- ☐ P1 Ziina (UAE card / Apple Pay / Google Pay gateway)
- ☐ P1 Tabby (buy now, pay later)
- ☐ P1 Tamara (buy now, pay later)

## 5. Channels and integrations
- ☑ P1 WhatsApp click-to-chat (`wa.me`) order and support links (free)
- ☐ P2 WhatsApp Cloud API: automatic order confirmations/status (paid per message)
- ☐ ⏸ Talabat (on hold, D-13) (Delivery Hero Local Shops): catalog/price/stock sync, then incoming orders + outlet open/close
- ☐ P2 Instagram: product catalog + shopping tags, auto-post new offers
- ☐ P2 TikTok link / pixel
- ☐ P2 Other delivery services (Careem / Noon etc.) if they offer a partner API

## 6. UniTheme2 add-on packages, rebuilt natively (all four)
### 6a. SEO package
- ☐ P1 Clean AR/EN URLs, hreflang, canonical, auto meta titles/descriptions
- ☐ P1 XML sitemaps, robots.txt, 301 redirect manager
- ☐ P1 Schema.org: Product, Offer, Breadcrumb, Organization, LocalBusiness, Reviews
- ☑ P1 Open Graph / social cards
- ☐ P2 SEO filter landing pages, bulk meta editor, image alt automation, SEO audit report
### 6b. Dynamic Remarketing package
- ☐ P2 Advanced product export (feeds: Google Merchant, Meta catalog, CSV/XML)
- ☐ P2 Google dynamic remarketing (GA4 + Google Ads tags)
- ☐ P2 Facebook/Instagram dynamic ads (Meta Pixel + Conversions API)
- ☐ P2 Abandoned-cart reminders (email/WhatsApp)
### 6c. Cross & Up-sell package
- ☐ P2 Smart related items by features (analogues, accessories)
- ☐ P2 Product sets / bundles (up-sell)
- ☐ P2 Combination generator
- ☑ P1 Favourites + save for later + buy again (compare dropped: D-19)
- ☐ P2 Recommendations ("frequently bought together", recently viewed)
### 6d. Speed-Up package
- ☑ P1 Preload / prefetch of key pages and assets
- ☐ P1 Antibot (Cloudflare Turnstile + rate limits)
- ☐ P1 WebP/AVIF images auto-converted
- ☑ P1 Lazy-loading images
- ☑ P1 Lazy-loading blocks

## 7. AI
- ☐ P2 Smart search (understands Arabic/English, misspellings, synonyms)
- ☐ P2 Auto product descriptions + translation AR↔EN (admin button)
- ☐ P2 Recommendation engine (feeds §6c)
- ☐ P2 Optional customer assistant chat

## 8. Quality
- ☑ P1 Automated end-to-end tests for every flow (Playwright)
- ☐ P1 Accessibility (contrast, keyboard), Core Web Vitals green on mobile
- ☐ P1 Error monitoring, backups, legal pages (privacy, terms, returns)
