// Excel round trip for every list (run after `next build`): Template opens, Export → upload the SAME file
// → dry run says 0 new, 0 errors, no ignored columns → Write changes → data is exactly the same as before.
// Also: CSV export, orders/customers exports, Phenix + Talabat files open and have the right headers.
import { chromium } from "playwright";
import ExcelJS from "exceljs";
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "out");
const T = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".woff2": "font/woff2" };
const server = createServer(async (req, res) => { let f = join(ROOT, decodeURIComponent(new URL(req.url, "http://x").pathname));
  try { if ((await stat(f)).isDirectory()) f = join(f, "index.html"); res.writeHead(200, { "content-type": T[extname(f)] || "application/octet-stream" }); res.end(await readFile(f)); }
  catch { res.writeHead(404); res.end("404"); } }).listen(4313);
const BASE = "http://localhost:4313";
let fails = 0; const ok = (c, m) => { console.log((c ? "  ✓ " : "  ✗ ") + m); if (!c) fails++; };
const b = await chromium.launch({ channel: "chrome" }); const ctx = await b.newContext({ viewport: { width: 1366, height: 900 }, acceptDownloads: true });
await ctx.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
const p = await ctx.newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
const at = (id) => p.getByTestId(id);
await p.goto(BASE + "/en/admin/"); await at("login").waitFor();
await p.fill('input[name="name"]', "Saad"); await p.fill('input[name="pin"]', "1234"); await at("login").locator("button").last().click(); await p.waitForTimeout(500);
// give products some feature values + a pin + net content, so every column is exercised
await p.evaluate(() => { const ps = JSON.parse(localStorage.getItem("ms_products")); ps[0].feat = { origin: "ae", diet: ["organic", "vegan"] }; ps[1].net = { qty: 1400, unit: "ml" };
  // offers with end time / quantity / section, and an old-style offer, plus admin batches
  const a = ps.find((p) => !p.variants.length && p.price > 2 && !p.oldPrice && p.stock > 5); a.offer = { until: Date.UTC(2031, 0, 1), floor: a.stock - 4, restore: { price: a.price, oldPrice: null, variants: [] } }; a.oldPrice = a.price; a.price = Math.round(a.price * 0.8 * 100) / 100; a.promos = ["deals"];
  const v = ps.find((p) => p.variants.length === 3 && !p.oldPrice); v.offer = { restore: { price: v.price, oldPrice: null, variants: v.variants } }; v.oldPrice = v.variants[2].price; v.variants = v.variants.map((x) => ({ ...x, price: Math.round(x.price * 0.7 * 100) / 100 })); v.price = v.variants[0].price;
  localStorage.setItem("ms_batches", JSON.stringify([{ id: "b1", product: ps[2].id, batch: "L-77", qty: 12, made: "2026-11-01", expires: "2026-12-20" }, { id: "b2", product: ps[3].id, qty: 4, expires: "2026-12-03", done: true }]));
  localStorage.setItem("ms_products", JSON.stringify(ps)); }); await p.reload(); await p.waitForTimeout(500);
const dl = async (id) => { const [d] = await Promise.all([p.waitForEvent("download"), at(id).click()]); const f = `/tmp/rt-${Date.now()}-${d.suggestedFilename()}`; await d.saveAs(f); return f; };
const norm = (k) => p.evaluate((k) => { const a = JSON.parse(localStorage.getItem("ms_" + k) || "[]"); const key = k === "coupons" ? "code" : "id";
  const clean = (o) => JSON.parse(JSON.stringify(o, (kk, v) => (v === null || v === undefined || (Array.isArray(v) && !v.length && kk !== "variants") ? undefined : v)));
  return JSON.stringify(a.map(clean).sort((x, y) => String(x[key]).localeCompare(String(y[key])))); }, k);

for (const [page, id, key, tab] of [["products", "xl-products", "products"], ["categories", "xl-categories", "categories"], ["delivery", "xl-zones", "zones"], ["marketing", "xl-banners", "banners"], ["marketing", "xl-coupons", "coupons"],
  ["offers", "xl-offers", "products"], ["offers", "xl-batches", "batches", "off-tab-expiry"]]) {
  await p.goto(BASE + "/en/admin/#" + page); if (tab) await at(tab).click(); await at(id).waitFor();
  const tf = await dl(id + "-template"); const tw = new ExcelJS.Workbook(); await tw.xlsx.readFile(tf);
  ok(tw.getWorksheet("Data") && tw.worksheets.some((w) => w.name.startsWith("Help")), `${key}: template has Data + Help sheets`);
  const before = await norm(key); const n = id === "xl-offers" ? await p.evaluate(() => JSON.parse(localStorage.getItem("ms_products")).filter((x) => x.oldPrice).length) : JSON.parse(before).length;
  const ef = await dl(id + "-export"); const ew = new ExcelJS.Workbook(); await ew.xlsx.readFile(ef);
  let rows = 0; ew.getWorksheet("Data").eachRow((r, i) => { if (i > 1 && r.values.some((v) => v !== undefined && v !== null && v !== "")) rows++; });
  ok(rows === n, `${key}: export has all ${n} rows`);
  await at(id + "-import").click(); await at(id + "-file").setInputFiles(ef); await at(id + "-plan").waitFor({ timeout: 20000 });
  const plan = (await at(id + "-plan").textContent()).replace(/\s+/g, " ");
  const errsBox = await at(id + "-errs").count();
  ok(/^0 would be added/.test(plan.trim()) && !/Ignored columns/.test(plan) && !errsBox, `${key}: re-upload of the export → 0 new, 0 errors, no ignored columns (${plan.slice(0, 60)}${errsBox ? " · " + (await at(id + "-errs").textContent()).slice(0, 200) : ""})`);
  if (!errsBox) { await at(id + "-apply").click(); await p.waitForTimeout(1500); }
  if (tab) await at(tab).click();
  const after = await norm(key);
  if (after !== before) { const A = JSON.parse(before), B = JSON.parse(after); const i = A.findIndex((x, j) => JSON.stringify(x) !== JSON.stringify(B[j]));
    const ks = [...new Set([...Object.keys(A[i]), ...Object.keys(B[i])])].filter((k) => JSON.stringify(A[i][k]) !== JSON.stringify(B[i][k]));
    console.log("    first difference in", A[i].id || A[i].code, ks.map((k) => `${k}: ${JSON.stringify(A[i][k])} → ${JSON.stringify(B[i][k])}`).join(" | ").slice(0, 600));
    const ch = A.map((x, j) => [x, B[j]]).filter(([x, y]) => JSON.stringify(x) !== JSON.stringify(y)); console.log("    rows changed:", ch.length);
    const cnt = {}; for (const [x, y] of ch) for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) if (JSON.stringify(x[k]) !== JSON.stringify(y[k])) cnt[k] = (cnt[k] || 0) + 1; console.log("    changed fields:", JSON.stringify(cnt));
    const s2 = ch.find(([x, y]) => JSON.stringify(x.tags) !== JSON.stringify(y.tags) || x.size !== y.size); if (s2) console.log("    sample:", JSON.stringify({ tags: [s2[0].tags, s2[1].tags], size: [s2[0].size, s2[1].size], net: [s2[0].net, s2[1].net] })); }
  ok(after === before, `${key}: data unchanged after writing the same file back`);
  if (await at(id + "-csv").count()) { const cf = await dl(id + "-csv"); ok((await readFile(cf, "utf8")).split("\n").length > n, `${key}: CSV export`); }
  await p.keyboard.press("Escape");
}
// edit in Excel: loose item price per kg ×2 (all weight prices follow), pack item → new brand + origin "Syria" + diet "Organic; Vegan"
await p.goto(BASE + "/en/admin/#products"); await at("xl-products").waitFor();
const xf = await dl("xl-products-export"); const xw = new ExcelJS.Workbook(); await xw.xlsx.readFile(xf); const xs = xw.getWorksheet("Data");
const H = {}; xs.getRow(1).eachCell((c, i) => { H[c.value] = i; });
const loose = await p.evaluate(() => JSON.parse(localStorage.getItem("ms_products")).find((x) => x.variants.length === 3 && x.active));
const pack = await p.evaluate(() => JSON.parse(localStorage.getItem("ms_products")).find((x) => !x.variants.length && x.active && x.price > 0));
xs.eachRow((r, i) => { if (i === 1) return; const id = r.getCell(H.id).value;
  if (id === loose.id) r.getCell(H.price).value = Number(r.getCell(H.price).value) * 2;
  if (id === pack.id) { r.getCell(H.brand).value = "Test Brand X"; r.getCell(H.f_origin).value = "Syria"; r.getCell(H.f_diet).value = "Organic; Vegan"; } });
await xw.xlsx.writeFile("/tmp/rt-edit.xlsx");
await at("xl-products-import").click(); await at("xl-products-file").setInputFiles("/tmp/rt-edit.xlsx"); await at("xl-products-plan").waitFor({ timeout: 20000 });
ok(!(await at("xl-products-errs").count()), "Edited Excel: no errors"); await at("xl-products-apply").click(); await p.waitForTimeout(2000);
const L2 = await p.evaluate((id) => JSON.parse(localStorage.getItem("ms_products")).find((x) => x.id === id), loose.id);
ok(L2.variants.length === 3 && L2.variants.every((v, i) => Math.abs(v.price - loose.variants[i].price * 2) < 0.02), `Loose item: price per kg ×2 → all 3 weight prices doubled, options kept (${loose.name.en})`);
const P2 = await p.evaluate((id) => JSON.parse(localStorage.getItem("ms_products")).find((x) => x.id === id), pack.id);
ok(P2.brand === "Test Brand X" && P2.feat?.origin === "sy" && JSON.stringify(P2.feat?.diet) === '["organic","vegan"]' && P2.price === pack.price, "Pack item: brand + features from Excel, price untouched");
// Offers Excel from a fresh template: by Phenix code, 25% off, ends date, 5 units, section; then end=1 stops it
{ const tgt = await p.evaluate(() => JSON.parse(localStorage.getItem("ms_products")).find((x) => x.code && !x.oldPrice && !x.variants.length && x.stock > 8 && x.active));
  const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet("Data"); ws.addRow(["code", "pct_off", "ends", "qty", "sections"]); ws.addRow([tgt.code, 25, new Date(Date.UTC(2031, 5, 30)), 5, "deals"]); await wb.xlsx.writeFile("/tmp/rt-offers.xlsx");
  await p.goto(BASE + "/en/admin/#offers"); await at("xl-offers").waitFor(); await at("xl-offers-import").click(); await at("xl-offers-file").setInputFiles("/tmp/rt-offers.xlsx"); await at("xl-offers-plan").waitFor();
  ok(!(await at("xl-offers-errs").count()), "Offers Excel (code + % + date cell + qty + section): no errors"); await at("xl-offers-apply").click(); await p.waitForTimeout(1200);
  const o = await p.evaluate((id) => JSON.parse(localStorage.getItem("ms_products")).find((x) => x.id === id), tgt.id);
  ok(Math.abs(o.price - Math.round(tgt.price * 0.75 * 100) / 100) < 0.011 && o.oldPrice === tgt.price && o.offer.floor === tgt.stock - 5 && new Date(o.offer.until + 4 * 3600e3).toISOString().startsWith("2031-06-30T23:59") && o.promos.includes("deals"),
    "Offers Excel applied: −25 %, ends 30 Jun 23:59 UAE, 5 units, in Today's deals");
  const w2 = new ExcelJS.Workbook(); const s2 = w2.addWorksheet("Data"); s2.addRow(["code", "end"]); s2.addRow([tgt.code, 1]); await w2.xlsx.writeFile("/tmp/rt-offers-end.xlsx");
  await at("xl-offers-import").click(); await at("xl-offers-file").setInputFiles("/tmp/rt-offers-end.xlsx"); await at("xl-offers-plan").waitFor(); await at("xl-offers-apply").click(); await p.waitForTimeout(1200);
  const e = await p.evaluate((id) => JSON.parse(localStorage.getItem("ms_products")).find((x) => x.id === id), tgt.id);
  ok(e.price === tgt.price && !e.oldPrice && !e.offer, "Offers Excel end = 1 → exact old price back");
  const w3 = new ExcelJS.Workbook(); const s3 = w3.addWorksheet("Data"); s3.addRow(["code", "qty", "expires", "batch"]); s3.addRow([tgt.code, 9, "05/12/2026", "LOT-9"]); s3.addRow(["NOPE-000", 1, "2026-12-05", ""]); await w3.xlsx.writeFile("/tmp/rt-batches.xlsx");
  await at("off-tab-expiry").click(); await at("xl-batches-import").click(); await at("xl-batches-file").setInputFiles("/tmp/rt-batches.xlsx"); await at("xl-batches-plan").waitFor();
  ok((await at("xl-batches-errs").textContent()).includes("NOPE-000"), "Batches Excel: unknown code is reported (nothing saved until fixed)"); }
await p.goto(BASE + "/en/admin/#products"); await at("xl-talabat").waitFor();
const tal = await readFile(await dl("xl-talabat-csv"), "utf8"); ok(/^﻿?sku,barcode,active,price,quantity/i.test(tal.trim()), "Talabat CSV headers sku,barcode,active,price,quantity");
const phw = new ExcelJS.Workbook(); await phw.xlsx.readFile(await dl("xl-phenix-template")); ok(phw.getWorksheet("Data").getRow(1).cellCount >= 3, "Phenix template opens");
await p.goto(BASE + "/en/admin/#orders"); await at("xl-orders").waitFor(); const ow = new ExcelJS.Workbook(); await ow.xlsx.readFile(await dl("xl-orders-export")); ok(!!ow.getWorksheet("Data"), "Orders export opens");
await p.goto(BASE + "/en/admin/#customers"); await at("xl-customers").waitFor(); const cw = new ExcelJS.Workbook(); await cw.xlsx.readFile(await dl("xl-customers-export")); ok(!!cw.getWorksheet("Data"), "Customers export opens");
ok(!errs.length, "No JavaScript errors" + (errs.length ? ": " + errs[0] : ""));
await b.close(); server.close();
console.log(fails ? `${fails} FAILED` : "ALL PASSED"); process.exitCode = fails ? 1 : 0;
