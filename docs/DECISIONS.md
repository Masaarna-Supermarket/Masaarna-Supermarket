# DECISIONS LOG

Format: ID · date · decision · why · status (✅ agreed / ⏳ proposed, needs Saad's OK)

| ID | Date | Decision | Why | Status |
|---|---|---|---|---|
| D-01 | 2026-11-24 | Custom rebuild (Option B), not a CS-Cart install | Saad chose "rebuild lighter from scratch" | ✅ |
| D-02 | 2026-11-24 | CS-Cart folder used only as a feature checklist; no CS-Cart code copied | Licence safety | ✅ |
| D-03 | 2026-11-24 | UniTheme2 = layout inspiration only; original design in Masaarna's brand (olive green / beige / Talabat orange accent from flyer) | UniTheme2 is a paid, copyrighted theme | ✅ |
| D-04 | 2026-11-25 | Payments: COD + Ziina + Tabby + Tamara | Saad asked to include Tabby/Tamara | ✅ |
| D-05 | 2026-11-24 | WhatsApp: free `wa.me` links first, Cloud API automation in P2 | Cost since Oct 2026 pricing change | ✅ |
| D-06 | 2026-11-25 | Rebuild all four UniTheme2 add-on packages natively (SEO, Remarketing, Cross/Up-sell, Speed-Up) | "Choose best for me": all four add value; SEO + Speed in P1 | ⏳ |
| D-07 | 2026-11-25 | Stack: Next.js + TypeScript + Tailwind, hosted on Cloudflare; Supabase (Postgres, Auth, Storage, Edge Functions) | Fastest UX, free tier allows commercial use (Vercel Hobby does not) | ⏳ |
| D-08 | 2026-11-25 | Domain: keep `masaarnasupermarket.ae` at du, move DNS to Cloudflare (free). No FastComet hosting needed for Option B. Keep FastComet credit for later / optional business email | Shared PHP hosting doesn't suit a Next.js app; avoids $143.40/yr renewal | ⏳ |
| D-09 | 2026-11-25 | Phenix link via a secure server-side connector (Supabase Edge Function). If Phenix is on-premise, use Cloudflare Tunnel (free) instead of opening router ports | Security + Phenix may be local-network only | ⏳ |
| D-10 | 2026-11-25 | Talabat: start with Catalog sync (SFTP or Catalog API), then Orders + Outlet API | Simplest path; stock/price accuracy first | ⏳ |
| D-11 | 2026-11-25 | Arabic default + English | UAE customers | ⏳ |
| D-12 | 2026-11-25 | Single store at launch; multivendor features built in P3 but DB designed for vendors from day 1 | Sister's shop is one vendor; avoids rework | ⏳ |
| D-13 | 2026-11-25 | **Phenix ERP and Talabat put on hold** to a later phase (moved from P1/P3 to Phase 4) | Saad's instruction | ✅ |
| D-14 | 2026-11-25 | **Domain later**; test on a free subdomain until then | Saad's instruction | ✅ |
| D-15 | 2026-11-25 | **Test hosting = GitHub Pages (free) + Supabase (free)**. Test build is a no-build-step web app (HTML + CSS + JavaScript modules) so it runs on GitHub Pages as-is; demo mode stores data in the browser until Supabase keys are added. Replaces D-07 for the test phase; production stack reviewed before launch | Saad wants free hosting "like GitHub" to test; no paid server | ✅ |
| D-16 | 2026-11-25 | CS-Cart folder read **for feature names only** (add-on titles, admin menu), never code; `config.local.php` not opened | Saad: "don't copy code, just understand it" | ✅ |
| D-18 | 2026-11-25 | **Automatic order statuses**: Received→Confirmed after 3 min · →Preparing 60 min before slot · →Out for delivery/Ready at slot start · →Completed 30 min after slot end (pickup 180). Configurable in Admin → Automation. Live: `auto_advance_orders()` + pg_cron every minute | No manual clicks; staff may forget | ✅ |
| D-19 | 2026-11-25 | No compare feature; Favourites + Save for later + Buy again instead | Saad's instruction | ✅ |
| D-20 | 2026-11-25 | No terms checkbox; consent line under "Place order"; all errors shown 6 s | Saad missed the checkbox | ✅ |
| D-21 | 2026-11-25 | Phone = country picker (+971 default) + number, stored E.164 | Database quality, international customers | ✅ |
| D-22 | 2026-11-25 | JS shipped as bundles built by `tools/build.mjs` (no npm needed); source stays as modules | Pages must work when opened from a file | ✅ |
| D-23 | 2026-11-25 | Demo catalogue = Saad's Talabat Excel; demo prices until a real price list arrives | Saad's instruction; Excel has no prices | ✅ |
| D-24 | 2026-11-25 | Logo + QR placement: header/footer/store page/order page/admin/invoice; QR codes on desktop, tap buttons on mobile; app-style bottom navigation on mobile | Saad's request; phones can't scan their own screen | ✅ |
| D-25 | 2026-11-25 | **Production stack (adopted 25 Nov, v1.0):** Next.js (React) + Tailwind CSS + shadcn/ui (Radix) components + Embla/Swiper carousels + Framer Motion, images via a CDN (Cloudflare Images/Next Image), hosted on Cloudflare or Vercel Pro. Built with Next.js 16, Tailwind 4, Radix, Embla, Motion, Zustand, Sonner (shadcn-style components written in-house) | Industry standard for modern stores; better SEO, smoother UI | ✅ |
| D-26 | 2026-11-25 | **Static export + live data**: every page pre-built as HTML (SEO, free hosting), then the browser loads live data (demo storage now, Supabase later). Products added after a build open via `/item/?id=` until the next build | Free GitHub Pages hosting with real product pages | ✅ |
| D-27 | 2026-11-25 | Staff: **abilities ticked per person** (13 abilities), owner has everything (carried over from Sept 2026 Project doc). Test version checks in the browser only; real enforcement with Supabase Auth + RLS | Saad's earlier decision | ✅ |
| D-28 | 2026-11-25 | Site root opens Arabic unless the visitor chose English before | Arabic-first store (D-11) | ✅ |
| D-29 | 2026-11-25 | v0.3 (plain HTML/JS) moved to `archive/v0.3-static/`; not maintained | Superseded by v1.0 | ✅ |
| D-30 | 2026-11-25 | Phenix testing via a **read-only PowerShell probe run by Saad** on the Phenix PC (Claude's VM can't reach it); password typed by Saad, never saved; output git-ignored | Security + no network route | ✅ |
| D-31 | 2026-11-25 | `google/elephant-goldfish-model` **not used**: it's a spec/review plugin for AI coding tools ("not an officially supported Google product"), not a store component | Adds nothing to the website | ✅ |
| D-34 | 2026-11-27 | Credentials pasted in chat (Cloudflare token 25 Nov, DB user 27 Nov) are **never stored** in code, docs or memory; Saad asked to rotate them | Security rule | ✅ |
| D-35 | 2026-11-27 | (✅ branch `v1-nextjs` pushed 27 Nov 22:15) GitHub repo `Masaarna-Supermarket/masaarna-supermarket` (public, has old 3-file shop) = single source of truth for both PCs (main "sa3dooo", Phenix PC "chinami-lg2fb4m") | Stops copies drifting apart | ⏳ access OK; push waits for Saad's OK |
| D-36 | 2026-11-27 | **No TRN = no VAT**: VAT is charged and "incl. VAT"/"Tax invoice" shown only when Admin → Settings → TRN is filled; otherwise plain "Invoice" | UAE: unregistered businesses may not charge VAT or issue tax invoices (u.ae / FTA consumer guide) | ✅ |
| D-37 | 2026-11-27 | **Phenix PC is production**: Claude never runs anything on it by itself; every step there needs Saad's OK; only read-only API calls (no writes to Phenix, ever, until a written plan is approved); prefer a read-only `phenixtoken` from Phenix support, small page sizes (`ItemsGetAllList/0/1`), outside shop hours | Real stock + POS on that machine | ✅ |
| D-38 | 2026-11-27 | Database: **Supabase chosen** (Saad, 27 Nov) over MongoDB Atlas for this static site (Atlas Data API ended 30 Sep 2025 → would need our own server). Atlas not used | Free, works directly from GitHub Pages with row security | ✅ |
| D-39 | 2026-11-27 | Real product list merged by barcode: real price/stock win; items with no real price are hidden (`demo-price` tag); new items keep English name until translated (`needs-arabic-name` tag) | Customers must never see made-up prices | ✅ |
| D-40 | 2026-11-27 | Live staff login = Supabase Auth e-mail + password; abilities in `staff` table enforced by RLS; PIN login only in demo mode; sign-ups OFF | Real security (closes K-24/K-30 once live) | ✅ built, ⏳ owner login to create |
| D-41 | 2026-11-27 | Staff logins created from the shop admin (owner only) through a Supabase Edge Function holding the secret key; until then, logins are created in the Supabase dashboard | Saad wants everything from the admin panel; secret key must never be in the public site | ⏳ Saad |
| D-33 | 2026-11-27 | **Design right on the storefront** (UniTheme2 4.22 ideas) rebuilt natively: theme panel, edit layout, banner editor, device frames, draft mode. **Not built yet:** on-page text editing, icon replacement, skeleton measurement, video banners, 17 image blend modes, eyedropper, AI/MCP assistant | Saad asked to adopt it; the rest adds little for a single supermarket now | ✅ |
| D-32 | 2026-11-25 | Glass ("liquid glass") look for the mobile bottom tab bar, mobile menu and admin sidebar, **built with Tailwind** (`backdrop-blur`), not an outside "Glassy v6" kit; product grids stay CSS grid (no JS grid needed); admin tables can use TanStack Table if needed | One design system, RTL-safe, no extra weight | ✅ built in v1.1 (on by default, switch in Theme panel) |
| D-17 | 2026-11-25 | All project files live in `D:\Masaarna supermarket\masaarna supermarket MV` | Saad's instruction | ✅ |
