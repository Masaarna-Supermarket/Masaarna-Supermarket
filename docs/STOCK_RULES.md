# Stock rules with Phenix as the main store (D-42, D-43)

**Principle:** Phenix owns the real stock. The website never sells more than Phenix has, and when two people want the last item, **the database decides who gets it, in one locked step**.

| # | Situation | Rule | Who enforces it |
|---|---|---|---|
| 1 | Last item is in A's cart, B orders it first | A cart does **not** hold stock (normal for supermarkets). At "Place order" the database **locks the product row**, checks stock and subtracts it in one step (`place_order`, `FOR UPDATE`). B wins; A gets a clear message: "Sorry, the last one was just sold" and the line is removed / quantity lowered. | Supabase `place_order()` (already built) + checkout message |
| 2 | Two people press "Place order" at the same second | Same lock: one after the other, never both. | Supabase (row lock) |
| 3 | Cart opened later, stock or price changed | Cart and checkout **re-check live stock and price** on open; changed lines are marked ("price updated", "only 2 left", "sold out"). Server price always wins. | Website + `place_order()` |
| 4 | Online payment (Ziina/Tabby/Tamara) | Stock is **held for 10 minutes** while the customer pays; released automatically if payment fails or times out. Cash on delivery needs no hold. | Supabase (reservation with expiry) |
| 5 | Item sold in the shop (Phenix) between two syncs | **Safety buffer**: website sells `Phenix stock − reserved − buffer` (default buffer 1; per product/category; 0 for slow items). Sync every 2–5 minutes, only changes (`ItemsGetChanges`). | Sync job + buffer setting |
| 6 | Web order waiting to be entered in Phenix | Its quantities count as **reserved** until staff tick "entered in Phenix" (Phase A) or it is sent automatically (Phase B); cancelled orders release them. | Supabase `reserved` |
| 7 | Item missing when staff pick the order | Staff mark the line "not available" or "substitute" → customer gets a WhatsApp message; total recalculated (refund if paid online). | Admin order screen |
| 8 | Price changed in Phenix | Next sync updates the website; orders already placed keep their price. | Sync job |
| 9 | Item hidden or deleted in Phenix | Shown as "no longer available"; removed from carts at checkout. | Sync job + checkout |
| 10 | Phenix or the internet link is down | If the last good sync is older than **30 minutes**: items with low stock (≤ 5) become "call to order", others keep selling with the buffer; staff see a red banner in admin. | Website + admin |
| 11 | Double click / slow network sends the order twice | Each checkout has a one-time key; the database accepts it once. | `place_order()` (to add) |
| 12 | Sold by weight (kg) | Stock in kg with decimals; 250 g / 500 g / 1 kg options subtract the right amount. | Sync + `place_order()` |
| 13 | Website product has no Phenix match (barcode) | Flagged in admin ("not linked to Phenix"); hidden or manual stock until linked. | Admin + sync report |
| 14 | Same barcode on two Phenix items / units | Sync report lists conflicts; nothing is overwritten until a person picks the right one. | Sync dry-run report |

**Never:** the website never writes stock into Phenix in Phase A. Phase B (sending orders to Phenix) only after Saad's OK, Phenix support, and a test company.
