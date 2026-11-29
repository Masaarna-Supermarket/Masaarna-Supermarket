# Stock rules with Phenix as the main store (D-42, D-43)

**Principle:** Phenix owns the real stock. The website never sells more than Phenix has, and when two people want the last item, **the database decides who gets it, in one locked step**.

| # | Situation | Rule | Who enforces it |
|---|---|---|---|
| 1 | Last item is in A's cart, B orders it first | A cart does **not** hold stock (normal for supermarkets). At "Place order" the database **locks the product row**, checks stock and subtracts it in one step (`place_order`, `FOR UPDATE`). B wins; A gets a clear message: "Sorry, the last one was just sold" and the line is removed / quantity lowered. | ✅ built (v1.3) |
| 2 | Two people press "Place order" at the same second | Same lock: one after the other, never both. | Supabase (row lock) |
| 3 | Cart opened later, stock or price changed | Cart and checkout **re-check live stock and price** on open; changed lines are marked ("price updated", "only 2 left", "sold out"). Server price always wins. | ✅ built (v1.3) |
| 4 | Online payment (Ziina/Tabby/Tamara) | Stock is **held for 10 minutes** while the customer pays; released automatically if payment fails or times out. Cash on delivery needs no hold. | Supabase (reservation with expiry) |
| 5 | Item sold in the shop (Phenix) between two syncs | **Safety buffer**: website sells `Phenix stock − reserved − buffer` (default buffer 1; per product/category; 0 for slow items). Sync every 2–5 minutes, only changes (`ItemsGetChanges`). | Sync job + buffer setting |
| 6 | Web order waiting to be entered in Phenix | Its quantities count as **reserved** until staff tick "entered in Phenix" (Phase A) or it is sent automatically (Phase B); cancelled orders release them. | Supabase `reserved` |
| 7 | Item missing when staff pick the order | Staff mark the line "not available" or "substitute" → customer gets a WhatsApp message; total recalculated (refund if paid online). | ✅ built (v1.3) |
| 8 | Price changed in Phenix | Next sync updates the website; orders already placed keep their price. | Sync job |
| 9 | Item hidden or deleted in Phenix | Shown as "no longer available"; removed from carts at checkout. | Sync job + checkout |
| 10 | Phenix or the internet link is down | If the last good sync is older than **30 minutes**: items with low stock (≤ 5) become "call to order", others keep selling with the buffer; staff see a red banner in admin. | Website + admin |
| 11 | Double click / slow network sends the order twice | Each checkout has a one-time key; the database accepts it once. | ✅ built (v1.3) |
| 12 | Sold by weight (kg) | Stock in kg with decimals; 250 g / 500 g / 1 kg options subtract the right amount. | Sync + `place_order()` |
| 13 | Website product has no Phenix match (barcode) | Flagged in admin ("not linked to Phenix"); hidden or manual stock until linked. | Admin + sync report |
| 14 | Same barcode on two Phenix items / units | Sync report lists conflicts; nothing is overwritten until a person picks the right one. | Sync dry-run report |

**Never:** the website never writes stock into Phenix in Phase A. Phase B (sending orders to Phenix) only after Saad's OK, Phenix support, and a test company.

---

# Three channels: shop (Phenix) + website + Talabat (D-57, 29 Nov 2026)

**Goal:** one stock record for all three, almost no overselling, and the system fixes problems by itself; staff only see exceptions.
Honest limit: across three channels plus a real shelf, 100 % is impossible (breakage, wrong counts, sync delay); we aim for near-zero and automatic correction.

## Design
1. **Phenix = master of physical stock** (deliveries, stock counts, shop till sales).
2. **Hub = our Supabase database**, the only system talking to all three:
   - reads Phenix stock every 1–5 min (only changes, if Phenix allows),
   - keeps **reserved** = online orders (website + Talabat) not yet inside Phenix,
   - publishes **sellable = Phenix stock − reserved − buffer** to the website and to Talabat.
3. **Every online order goes into Phenix automatically** as an invoice tagged "Website" / "Talabat" (Phase 2b) → Phenix count stays the truth and a later read never overwrites a sale.
4. **Safety buffer per item / category** (e.g. last 1–2 units of fast sellers stay for the shop). Delivery Hero's catalogue API checks quantity against a "sales buffer" set for the store, and supports a maximum quantity per order.

## Example: 3 units
| Event | Phenix | Website | Talabat |
|---|---|---|---|
| Start | 3 | 3 | 3 (2 with buffer 1) |
| Shop till sells 1 | 2 | 2 within 1–5 min | 2 within 1–5 min |
| Website order 1 | 1 (invoice sent automatically) | 1 at once | 1 within seconds (API) |
| Talabat order 1 (webhook) | 0 (invoice sent automatically) | sold out at once | 0 |
Weak point = the sync delay (two channels selling the last unit in the same 1–2 minutes) → buffer + automatic oversell handling (rule 15).

## Talabat connection type matters
- **Partner API (needed):** order webhook (new order, status changes, cancellations) + catalogue endpoint for price / availability per item or in bulk → near real time.
- **SFTP file (what we have today):** bulk file, at most every 30 min → too slow for last units; fine as a nightly "clean-up" full update.
- To confirm with the Talabat account manager that Partner API access is available for our store (not yet verified for Talabat UAE).

## Extra rules for three channels
| # | Situation | Rule (automatic) |
|---|---|---|
| 15 | Oversold anyway | Hub sees sellable < 0 → item unavailable on website + Talabat at once → newest order follows the customer's substitution choice (replace / remove + partial refund / cancel); WhatsApp to staff only. |
| 16 | Customer's substitution choice | Asked once at checkout: "replace with similar / call me / remove if missing"; the picker follows it. |
| 17 | Talabat order | Arrives by webhook → reserved in the hub → invoice into Phenix → stock pushed to website + Talabat. |
| 18 | Unpaid online order | Stock held max 15 min while paying; then order cancels and stock is released (rule 4). |
| 19 | Cancel / return (any channel) | Stock back in the hub and in Phenix automatically. |
| 20 | Loose items by weight | Final price follows the real weight; card payments: hold a little more, charge the real amount (check Ziina / Network capture). |
| 21 | Same product in 3 systems | One Phenix code per product; several barcodes allowed; packs share stock with singles (pack of 6 = 6 units). |
| 22 | Prices and offers | Phenix sets the base price. One setting decides: website offers (incl. expiring items) also on Talabat or not; optional Talabat markup for commission. |
| 23 | Offer quantity per order | Max quantity per order for offer items (fixes K-44); Talabat "maximum sales quantity". |
| 24 | Phenix or internet down | Website keeps selling from the last stock with a bigger buffer; orders queue and go into Phenix when it is back; alert (rule 10). |
| 25 | Duplicate webhooks / retries | Every event has an id; repeats are ignored (idempotent). |
| 26 | Shop hours / busy | Website and Talabat open / close together automatically; one "busy" switch pauses both. |
| 27 | Expired / damaged removal | "Remove from stock" in admin also goes into Phenix — one direction only. |
| 28 | Picking | Website + Talabat orders in one picking queue. |
| 29 | Nightly reconciliation | Phenix vs website vs Talabat orders and payouts compared automatically; only differences are shown. |

## Phases
- **2a — now, without Phenix API:** hub keeps the stock record; Phenix file morning + evening; buffers; Talabat file (SFTP); unpaid-order timeout; substitution choice at checkout; max per order for offers; nightly reconciliation report.
- **2b — Phenix API:** read stock every 1–5 min; online orders become Phenix invoices automatically; Phenix = real master; expiry batches from Phenix if it has them.
- **2c — Talabat Partner API:** order webhook + stock / price push within seconds; Talabat buffer + max per order.
- **3 — exceptions on autopilot:** oversell handling, weight price adjustment, reconciliation dashboard, WhatsApp alerts for exceptions only.
