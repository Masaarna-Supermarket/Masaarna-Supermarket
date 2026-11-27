# Recon map: CS-Cart Multi-Vendor 4.18.2.SP1 → Masaarna Store

**Source:** Saad's own licensed copy (`D:\Masaarna supermarket\multivendor_v4.18.2.SP1`, 287 MB). Read on 2026-11-25.
**Method:** names and descriptions only: add-on list + English add-on titles (`var/langs/en/addons/*.po`), admin menu section names, admin controller names. **No source code was read or copied.** `config.local.php` was not opened.
**Scope:** a single supermarket first (Masaarna), marketplace-ready later.
**Core loop:** customer finds groceries → adds to cart → picks a delivery slot → pays (or COD) → store prepares and delivers → status updates.

## 1. Admin areas found (CS-Cart top menu) → our admin

| CS-Cart admin area | Contains | Our module | Phase |
|---|---|---|---|
| Orders | view orders, sales reports, shipments, users' carts (abandoned) | Orders, Reports, Abandoned carts | P1 / P2 |
| Products | products, categories, features, filters, options | Catalog | P1 |
| Customers | customers, administrators, user groups, vendors | Customers, Staff & roles | P1 |
| Marketing | promotions (catalog + cart), newsletters, banners, gift certificates | Marketing | P2 (banners P1) |
| Website | themes, layouts/blocks, pages, menus, SEO, sitemap, blog | Content | P1 |
| Add-ons | add-on manager | Integrations page (on/off switches) | P1 |
| Settings | general, payment methods, shipping methods, taxes, profile fields, currencies, languages, statuses, notifications, logs, storage, import/export, store mode | Settings | P1 |
| (controllers) | order management (staff creates order), email templates, snippets, storefronts, localizations, destinations, countries/states, datakeeper (backup), file editor, robots | Settings / Orders | P1–P2 |

## 2. Screen inventory (storefront)

| ID | Screen | Route | Key components | States |
|---|---|---|---|---|
| S01 | Home | `#/` | header, mega menu, banners, category tiles, product tabs (popular / bestsellers / on sale), promo blocks, footer | loading, filled |
| S02 | Category | `#/c/:slug` | breadcrumbs, filters (price, brand, features), sort, grid, price per unit | empty, filled |
| S03 | Search | `#/search?q=` | instant suggestions, results grid | no results |
| S04 | Product | `#/p/:slug` | gallery + zoom, price, old price, unit price, qty, variations, reviews, related, bought-together | out of stock, age-restricted |
| S05 | Cart | drawer + `#/cart` | lines, qty, coupon, min order bar, required products | empty |
| S06 | Checkout | `#/checkout` | contact, address + city/area, delivery or pickup, time slot, payment, notes, terms | validation errors |
| S07 | Order placed | `#/order/:id` | summary, WhatsApp button, track | — |
| S08 | Track order | `#/track` | status timeline | not found |
| S09 | Account | `#/account` | orders, addresses, wishlist, reward points, returns (RMA) | guest |
| S10 | Wishlist / Compare | `#/wishlist`, `#/compare` | grid / compare table | empty |
| S11 | Pages / Blog / Contact | `#/page/:slug` | content, form builder, call request | — |
| S12 | Store locations / pickup | `#/stores` | map, hours | — |

## 3. Flows

```
F01 Guest orders groceries: S01 → S02/S03 → S04 (or quick add) → S05 → S06 → S07   (target ≤ 6 clicks with quick-add)
    edge: below min order, slot full, item goes out of stock during checkout, outside delivery zone
F02 Repeat customer re-orders: S09 → "order again" → S05 → S06
F03 Staff handles order: Admin Orders → open → change status → customer notified (WhatsApp/SMS/email)
F04 Staff creates phone order: Admin Order management → pick customer → add items → place
F05 Return request (RMA): S09 → request return → admin approves → refund/credit
F06 Vendor (P3): sign up → plan → add products → get orders → payout
```

## 4. Inferred data model (summary, confidence high, from menu/add-on names)
Product (variations, features, options, unit price, tags, attachments, age restriction, stock per warehouse) · Category · Brand/Feature/Filter · Customer + user groups + profile fields · Order + items + status history + shipments · Promotion (catalog / cart, conditions, bonuses) · Coupon · Gift certificate · Reward points ledger · Review · Banner · Page/Blog post · Menu · Delivery zone (destination) + shipping method + time slot · Payment method (+ dependency on shipping) · Tax · Currency · Language/translation · Warehouse/store location · Vendor + plan + commission + payout (P3) · Staff + role/privileges · Notification templates · Log.

## 5. Add-on inventory → decision

**Build (P1):** seo, google_sitemap, banners, bestsellers, product_variations, price_per_unit, warehouses (stock per location), store_locator (pickup), cities, product_reviews, wishlist, image_zoom, hidpi, recaptcha→Turnstile, access_restrictions, age_verification, catalog_mode (store-closed mode), payment_dependencies, attachments, advanced_import (CSV import with field mapping), pdf_documents (VAT invoice), barcode (order barcode), sms/whatsapp notifications.

**Build (P2):** customers_also_bought, product_bundles, required_products, tags, reward_points, gift_certificates, rma (returns), discussion (testimonials), blog, form_builder, call_requests, newsletters/email_marketing, data_feeds + google_export, facebook_pixel, google_analytics, price_list (PDF/XLS), social login (hybrid_auth: Google/Apple), anti_fraud, geo_maps, social_buttons, watermarks, rss_feed, gdpr→UAE PDPL consent, storefront_rest_api.

**Build (P3, marketplace):** vendor_plans, vendor_categories_fee, vendor_privileges, vendor_panel_configurator, vendor_data_premoderation, vendor_rating, vendor_terms, vendor_locations, vendor_communication (message center), vendor_debt_payout, direct_payments, master_products (common product base), order_fulfillment, mve_plus.

**Skip (reason):** ebay, shopify_import, quickbooks, myob (Phenix replaces them) · tilda_pages, janrain, zapier, polls, tech_support_chat, help_center, onboarding_guide, replain, my_changes, suppliers (deprecated), buy_together (deprecated) · alpha_bank, pay360, pingpp, divido, onekpay, paypal* , stripe_connect (not used in UAE plan; Ziina/Tabby/Tamara instead, Stripe optional) · searchanise (own search + AI) · mobile_app (PWA instead) · graphql_api (REST enough).

## 6. Hard parts
1. Phenix two-way sync (on hold).
2. Payments webhooks (Ziina/Tabby/Tamara) must be server-side.
3. Delivery slots + stock under concurrent orders.
4. Bilingual RTL + SEO on a static host.

## 7. Size
~12 storefront screens, ~25 admin screens, 6 flows, ~30 entities → **L** overall; P1 slice is **M**.
