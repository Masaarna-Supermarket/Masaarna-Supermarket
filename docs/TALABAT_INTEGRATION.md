# Talabat integration with Phenix as the main store (D-45)

Read from Saad's Talabat Partner portal, Shops Integrations (28 Nov 2026, read only, nothing clicked that creates or changes anything).

## What Talabat offers (chain "MASAARNA SUPERMARKET Catalog Chain", chain ID 1114888)
| Channel | What it does | Status for Masaarna | How to switch on |
|---|---|---|---|
| **Central SFTP: Assortment & Promotions** | Upload a file of products, prices, stock/availability on a schedule | Not configured | Account manager gives SFTP credentials |
| **Partner API: Assortment API** | Push price/stock/availability changes by API; results come back to a webhook | Not configured | Token creation + webhook in Settings → API (self-service), docs on developer portal |
| **Product Creation API / Promotions API** | Create products, run promotions by API | Not configured | Same |
| **Orders API (Direct / Indirect)** | Talabat orders sent to our system (webhook), status updates back | Not configured | Account manager sets the integration type |
| **Vendor Identifier** | Store internal ID **1118657**; field "External Partner Config ID" is empty (our system's store ID goes here) | — | Settings → Vendor Identifier |

Production: 1 of 3 stores selected; Sandbox: 3 of 3 (test environment exists).

## Target design (no more "forgot to disable an out-of-stock item")
```
Phenix (main store: real stock + prices)
   │  read-only sync every few minutes (D-42)
   ▼
Our hub = Supabase (stock − reserved − safety margin, D-43)
   ├──► Website (already built)
   └──► Talabat Assortment API: price + availability; item switched OFF automatically when stock ≤ margin, back ON when restocked
Talabat orders ──(Orders API webhook)──► hub: reserve stock → staff/Phenix (Phase B: automatic)
```
Rules: same as STOCK_RULES.md. Talabat stock = Phenix − reserved − Talabat margin (can be higher than the website margin). Nothing is sent to Talabat until tested in the **Sandbox** first.

## What we need
1. From Phenix support: read-only API token, company ID, branch ID; whether PhenixWebShop / an existing Phenix–Talabat connector can do this; cost.
2. From the Talabat account manager: confirm Assortment API (or SFTP) for our chain, Orders API type, sandbox access, documentation link.
3. Saad's OK before any token is created in the portal (tokens are secrets: hosting secret store only).
