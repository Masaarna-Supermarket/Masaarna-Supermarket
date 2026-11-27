# Masaarna Supermarket — Online Store & Admin (v1.0)

Online supermarket for **Masaarna Supermarket** (Tilal City · Siyouh · Sharjah, UAE): Arabic + English storefront and a CS-Cart-style admin panel, built on a modern stack.

> **Rule for every developer (human or AI):** read `docs/HANDOVER.md`, `docs/PROJECT_STATUS.md` and `docs/DECISIONS.md` before starting any task. Update `CHANGELOG.md`, `docs/PROJECT_STATUS.md` and `docs/TODO.md` when you finish.

## Stack

| Part | Choice |
|---|---|
| Framework | **Next.js 16** (App Router, TypeScript), static export: one HTML page per product/category/language |
| Styling | **Tailwind CSS 4** with Masaarna brand tokens (`src/app/globals.css`) |
| UI | **Radix UI** (dialogs, drawers, menus, switches), **Embla** carousels, **Motion** animations, **lucide** icons, **Sonner** toasts |
| State | **Zustand** (shop data, cart/favourites saved on the device) |
| Data | Demo mode in the browser now → **Supabase** when keys are set (`supabase/schema.sql`) |
| Font | Tajawal (Arabic + Latin), shipped with the site |
| Tests | Playwright end-to-end (`tests/e2e.mjs`, 49 checks) |
| Hosting | GitHub Pages (free, `.github/workflows/pages.yml`) → Cloudflare later |

## Run it

```bash
npm install          # once
npm run dev          # live preview while editing → http://localhost:3000/ar/
npm run build        # builds the static site into out/
npm start            # serves out/ → http://localhost:3000/
npm test             # build + all end-to-end checks
npm run import:excel # rebuild demo catalogue from assets/Masaarna_Talabat_Fix_List_SHARE.xlsx
```

| Where | Address |
|---|---|
| Shop (Arabic, default) | `/ar/` |
| Shop (English) | `/en/` |
| Admin | `/ar/admin/` or `/en/admin/` · owner PIN **1234** (test only; change in Admin → Settings) |
| Design studio | Log in to admin, then sidebar → **Design on storefront** (or open `/ar/?studio=theme`) |
| Test coupons | `WELCOME10` (10% over AED 40), `FREEDEL` (free delivery over AED 30) |

**Demo mode:** until Supabase keys are added (`.env.local`, see `.env.example`), every browser keeps its own products and orders. Fine for testing flows; not for real customers.

## Folder layout

```
masaarna supermarket MV/
├── README.md · CHANGELOG.md · package.json · .env.example
├── docs/            PROJECT_STATUS · HANDOVER · TECHNICAL_DOCUMENTATION · TODO · KNOWN_ISSUES · DECISIONS · REQUIREMENTS · recon/
├── src/
│   ├── app/[lang]/(shop)/   storefront pages (home, c/[cat], p/[slug], search, sale, checkout, order, track, account, favourites, stores, page/[slug])
│   ├── app/[lang]/admin/    admin panel
│   ├── components/shop/     header, footer, product card/rails, cart drawer, checkout, order views…
│   ├── components/admin/    admin screens + Arabic labels (i18n.ts)
│   ├── lib/                 types, store (data), cart, automation (order statuses), i18n, util
│   ├── data/catalog.json    demo catalogue (from the Talabat Excel)
│   └── fonts/               Tajawal
├── public/          logo, QR codes, favicon, manifest, language redirect (index.html)
├── assets/          originals: logo, flyer QR strip, QR PDF, Talabat Excel
├── phenix/          read-only Phenix probe + Postman files (Stage 11)
├── supabase/        database + security rules + automatic statuses (Stage 5)
├── tools/           excel_to_demo.py · serve.mjs
├── tests/           e2e.mjs
├── archive/         previous version 0.3 (plain HTML/JS), kept for reference
└── .github/workflows/pages.yml
```

## Security

Never put passwords, API keys or tokens in this repo, in docs, or in chat. Supabase *anon* keys are public by design; everything secret goes into the host's secret store.
