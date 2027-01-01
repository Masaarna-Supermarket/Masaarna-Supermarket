// End-to-end tests for the whole shop + admin. Run: npm test  (builds first, then serves out/ on :4310)
// Uses Playwright + Chrome. External product photos are blocked on purpose (offline-safe): tiles must appear instead.
import { chromium } from "playwright";
import ExcelJS from "exceljs";
import { createServer } from "node:http";
import { readFile, stat, writeFile } from "node:fs/promises";
import { extname, join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "out");
const SHOTS = process.env.SHOTS || "";
const T = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2", ".json": "application/json", ".webmanifest": "application/manifest+json", ".txt": "text/plain" };
const server = createServer(async (req, res) => {
  let f = join(ROOT, decodeURIComponent(new URL(req.url, "http://x").pathname));
  try { if ((await stat(f)).isDirectory()) f = join(f, "index.html"); res.writeHead(200, { "content-type": T[extname(f)] || "application/octet-stream" }); res.end(await readFile(f)); }
  catch { res.writeHead(404, { "content-type": "text/html" }); res.end(await readFile(join(ROOT, "404.html")).catch(() => "404")); }
}).listen(4310);
const BASE = "http://localhost:4310";

let fails = 0; const ok = (c, m) => { console.log((c ? "  ✓ " : "  ✗ ") + m); if (!c) fails++; };
const browser = await chromium.launch({ channel: "chrome" });
const errors = [];
const block = (ctx) => ctx.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
const watch = (p, tag = "") => { p.on("pageerror", (e) => errors.push(tag + e.message)); p.on("console", (m) => m.type() === "error" && !/Failed to load resource|ERR_/.test(m.text()) && errors.push(tag + m.text().slice(0, 200))); };
const shot = (p, n) => SHOTS && p.screenshot({ path: `${SHOTS}/${n}.png` });
const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, geolocation: { latitude: 25.2650, longitude: 55.5900 }, permissions: ["geolocation"] }); await block(ctx);
const page = await ctx.newPage(); watch(page);
const tid = (id) => page.getByTestId(id);

console.log("Language, logo, sections");
await page.goto(BASE + "/"); await page.waitForURL(/\/ar\/$/); await page.waitForSelector('[data-testid="card"]');
ok(await page.locator("html").getAttribute("dir") === "rtl", "Root sends visitors to Arabic (RTL)");
ok(await page.locator('header img[alt="Masaarna Supermarket logo"]').evaluate((i) => i.complete && i.naturalWidth > 0), "Logo shows in the header");
await page.getByTestId("connect").scrollIntoViewIfNeeded();
await page.waitForFunction(() => [...document.querySelectorAll('[data-testid="qr"] img')].length === 5 && [...document.querySelectorAll('[data-testid="qr"] img')].every((i) => i.complete && i.naturalWidth > 0));
const hrefs = await page.locator('[data-testid="qr"]').evaluateAll((a) => a.map((x) => x.href).join(" "));
ok(["chat.whatsapp.com", "maps.app.goo.gl", "instagram.com/masaarnasupermarket", "tiktok.com/@masaarna", "search.google.com/local/writereview"].every((u) => hrefs.includes(u)), "5 QR codes link to the real store pages");
ok(await page.locator('[data-testid="card"] [role="img"]').count() > 0, "Missing/blocked photos fall back to a tile");
await page.evaluate(() => scrollTo(0, 0)); await shot(page, "01-home-ar");
await page.locator('[data-testid="lang"]').first().click(); await page.waitForURL(/\/en\/$/);
ok(await page.locator("html").getAttribute("dir") === "ltr", "Switch to English keeps the page");
await page.getByTestId("vcats").locator("a").nth(2).click(); await page.waitForURL(/\/en\/c\//); ok(true, "Side category menu opens a category");
await page.goto(BASE + "/en/"); await page.getByTestId("tiles").locator("a").first().click(); await page.waitForURL(/\/c\/fruits\//); ok(true, "Category tile opens a category");
await page.goto(BASE + "/en/"); await tid("mega-btn").click(); await tid("mega").waitFor();
await tid("mega").locator("a").first().click(); await page.waitForURL(/\/c\//); ok(true, "All-categories menu opens on click and links work");
await page.goto(BASE + "/en/"); await tid("deals").waitFor();
await page.waitForFunction(() => /\d\d:\d\d:\d\d/.test(document.querySelector('[data-testid="countdown"]')?.textContent || ""));
ok(await tid("deals").getByTestId("card").count() > 0, "Deals of the day with live countdown");
await tid("side-sale").click(); await page.waitForURL(/\/sale\//); ok(true, "Offers card opens offers");
await page.goto(BASE + "/en/"); await tid("tab-new").click(); ok(await tid("grid").getByTestId("card").count() > 0, "Product tabs switch");
await page.getByTestId("grid").getByTestId("card").first().hover(); await page.getByTestId("grid").getByTestId("quick").first().click();
await tid("quickview").waitFor(); await tid("quickview").getByTestId("add").click();
ok(await tid("quickview").getByTestId("qty").textContent() === "1", "Quick view adds to cart");
await page.keyboard.press("Escape");
await page.mouse.wheel(0, 4000); await page.getByTestId("cat-block").first().getByTestId("rail").waitFor(); ok(true, "Category rows load while scrolling");
await shot(page, "02-home-en");

console.log("Search, weights, favourites");
await page.evaluate(() => scrollTo(0, 0));
await page.fill("#q", "pepis"); await tid("suggest").waitFor();
ok((await tid("suggest").textContent()).toLowerCase().includes("pepsi"), 'Typo search: "pepis" finds Pepsi');
await page.press("#q", "Enter"); await page.waitForURL(/\/search\/\?q=pepis/); await tid("grid").waitFor(); ok(true, "Search results page");
await page.goto(BASE + "/en/p/fresh-banana-27018/"); await tid("pdp").waitFor();
ok(await page.locator('script[type="application/ld+json"]').count() > 0 && (await page.title()).includes("Fresh Banana"), "Product page has its own title + Google product data");
const p1 = await tid("price").textContent(); await tid("variant").nth(2).click();
ok(await tid("price").textContent() !== p1, "Sold by weight: 250 g / 500 g / 1 kg change the price");
await tid("pdp").getByTestId("add").click(); await tid("pdp").getByTestId("inc").click();
await page.waitForTimeout(600); // rolling number settles
ok(await tid("pdp").getByTestId("qty").textContent() === "2", "Quantity stepper (rolling number)");
ok(await page.locator("[data-cart-target].ms-bump").count() > 0, "Moments: cart bumps after adding");
await tid("pdp").getByTestId("wish").click(); await shot(page, "03-product");
await page.goto(BASE + "/en/favourites/"); await tid("add-all").waitFor(); ok(await tid("grid").getByTestId("card").count() === 1, "Favourites page with Add all");

console.log("Cart, checkout, errors");
await page.goto(BASE + "/en/c/mezze/"); await tid("grid").waitFor();
for (let i = 0; i < 4; i++) await tid("grid").getByTestId("card").nth(i).getByTestId("add").click();
await tid("cart-btn").click(); await tid("drawer").waitFor();
const lines = await tid("drawer").getByTestId("cart-line").count();
await tid("drawer").getByTestId("later").first().click(); await page.waitForTimeout(500);
ok(await tid("drawer").getByTestId("cart-line").count() === lines - 1, "Save for later moves a line to favourites");
await tid("coupon").locator("input").fill("welcome10"); await tid("coupon").locator("button").click();
ok(await tid("coupon-on").filter({ hasText: "WELCOME10" }).waitFor({ timeout: 4000 }).then(() => true, () => false), "Coupon applied in the cart");
await shot(page, "04-cart");
// someone else bought the last unit of the first basket item while it sat in this basket
await page.evaluate(() => { const c = JSON.parse(localStorage.getItem("ms_cart")); const id = c.state.lines[0].id;
  const ps = JSON.parse(localStorage.getItem("ms_products")); ps.find((p) => p.id === id).stock = 0; localStorage.setItem("ms_products", JSON.stringify(ps)); });
await tid("to-checkout").click(); await tid("checkout").waitFor();
ok(await tid("basket-changed").isVisible(), "Checkout re-checks stock: sold-out item removed with a clear message");
ok(await page.locator('select[name="cc"]').inputValue() === "+971", "Phone country defaults to +971");
{ const sm = tid("summary"); ok(await sm.getByTestId("coupon-on").filter({ hasText: "WELCOME10" }).isVisible() && /WELCOME10/.test(await sm.textContent()), "Checkout shows the applied coupon and its discount");
  await sm.getByTestId("coupon-remove").click(); ok(await sm.getByTestId("coupon-input").isVisible() && !/WELCOME10/.test(await sm.textContent()), "Checkout: remove coupon → discount gone");
  await sm.getByTestId("coupon-input").fill("welcome10"); await sm.getByTestId("coupon-apply").click(); await page.waitForTimeout(200);
  ok(await sm.getByTestId("coupon-on").isVisible(), "Checkout: apply coupon again"); }
ok(await page.locator('input[type="checkbox"]').count() === 0, "No hidden terms checkbox to miss");
await tid("place").click();
ok(await tid("err-summary").isVisible(), "Clear error box when something is missing");
await page.waitForSelector("[data-sonner-toast][data-type='error']", { timeout: 3000 }).catch(() => {});
ok(await page.locator("[data-sonner-toast][data-type='error']").first().isVisible(), "Red error message pops up");
await shot(page, "05-checkout-errors");
await page.waitForTimeout(5000); ok(await tid("err-summary").isVisible(), "Error box still visible after 5 s");
await page.waitForTimeout(1600); ok(await tid("err-summary").count() === 0, "Error box gone after 6 s");
await page.fill('input[name="name"]', "Test Customer"); await page.fill('input[name="phone"]', "050 123 4567"); await page.fill('input[name="building"]', "Villa 12, Street 5");
// delivery circle (D-47): a far pin is refused with a pickup option, a near pin works
await ctx.setGeolocation({ latitude: 25.3069, longitude: 55.5870 }); await tid("use-location").click(); await tid("loc-status").waitFor();
ok(await tid("loc-status").getAttribute("data-ok") === "0" && await tid("switch-pickup").isVisible(), "5 km away: outside delivery area, pickup offered");
await tid("place").click(); ok((await tid("err-summary").textContent()).includes("2.5"), "Order blocked outside 2.5 km with a clear message");
await ctx.setGeolocation({ latitude: 25.2650, longitude: 55.5900 }); await tid("use-location").click();
await page.waitForFunction(() => document.querySelector('[data-testid="loc-status"]')?.getAttribute("data-ok") === "1");
ok(true, "Use my location: inside the delivery area");
await tid("place").click(); await page.waitForURL(/\/order\/\?id=/); await tid("order-no").waitFor();
const orderNo = (await tid("order-no").textContent()).trim();
ok(/^MS-\d+$/.test(orderNo), `Order placed ${orderNo}`);
ok(await tid("copy-order").count() === 1, "Moments: copy button next to the order number");
ok(await tid("cta").locator("a").count() === 2, "Order page invites to WhatsApp community + Google review");
await shot(page, "06-order");
await page.goto(BASE + "/en/p/pepsi-295ml-1171/"); await tid("pdp").getByTestId("add").click();
await page.goto(BASE + "/en/checkout/"); await tid("checkout").waitFor();
await page.selectOption('select[name="cc"]', "+966"); await page.fill('input[name="name"]', "Saudi Visitor"); await page.fill('input[name="phone"]', "0551234567");
await page.getByText("Pick up from store").click(); await tid("place").click(); await page.waitForURL(/\/order\/\?id=/);
ok(true, "International number (+966) and pickup accepted");

console.log("Admin: Arabic, automation, permissions, bulk, import");
const admin = await ctx.newPage(); watch(admin, "admin: "); const at = (id) => admin.getByTestId(id);
await admin.goto(BASE + "/ar/admin/"); await at("login").waitFor();
ok(await admin.locator("html").getAttribute("dir") === "rtl" && (await at("login").textContent()).includes("دخول"), "Admin in Arabic");
await admin.fill('input[name="pin"]', "0000"); await at("login").locator("button").last().click();
await admin.waitForSelector("[data-sonner-toast][data-type='error']"); ok(true, "Wrong PIN refused");
await admin.fill('input[name="name"]', "Saad"); await admin.fill('input[name="pin"]', "1234"); await at("login").locator("button").last().click();
await at("chart").waitFor();
ok((await at("anav").textContent()).includes("الطلبات") && (await admin.textContent("main")).includes(orderNo), "Arabic dashboard with sales chart shows the order");
await shot(admin, "07-admin-dashboard-ar");
await admin.goto(BASE + "/ar/admin/#automation"); await at("auto-form").waitFor();
await at("auto-form").locator('input[name="autoConfirmMins"]').fill("0"); await at("auto-form").locator("button").last().click();
await at("run-auto").click(); await admin.waitForTimeout(400);
await admin.goto(BASE + "/ar/admin/#orders"); await at("order-row").first().waitFor();
ok((await admin.textContent("main")).includes("مؤكد"), "Orders confirmed automatically (no click)");
await at("order-row").filter({ hasText: orderNo }).click(); await at("modal").waitFor();
ok((await at("history").textContent()).includes("تلقائي"), "History marks the step as automatic");
await shot(admin, "08-admin-order-ar");
const totBefore = await at("modal").locator("tr").last().textContent();
await at("mark-missing").first().click(); await at("yes").click(); await admin.waitForTimeout(400);
ok(await at("modal").getByTestId("oline").first().evaluate((e) => e.className.includes("line-through")) && await at("wa-missing").isVisible() && (await at("modal").locator("tr").last().textContent()) !== totBefore,
  "Picking: item marked not available, total recalculated, WhatsApp message ready");
await at("in-phenix").locator("input").check(); await admin.waitForTimeout(300); await admin.keyboard.press("Escape");
ok((await at("order-row").filter({ hasText: orderNo }).getByTestId("phenix-cell").textContent()).includes("✓"), "Order ticked as entered in Phenix");
await admin.goto(BASE + "/ar/admin/#products"); await at("prow").first().waitFor();
await at("prow").nth(0).locator('input[type="checkbox"]').check(); await at("prow").nth(1).locator('input[type="checkbox"]').check();
await at("bulkbar").locator("select").selectOption("stock"); await at("bulkbar").locator("input").fill("77"); await at("bulk-apply").click();
await admin.waitForTimeout(400); ok(await at("prow").nth(0).getByTestId("p-stock").inputValue() === "77", "Bulk edit: set stock for 2 products");
const csv = "\ufeffBarcode,Item Name,Sale price,Quantity\n1234567890123,Test Honey Jar,25.5,9\n,No price row,,3\n";
await writeFile("/tmp/ms-import.csv", csv);
await admin.evaluate(() => sessionStorage.setItem("ms_p_tools", "1")); await admin.reload(); await at("import").click(); await at("csv-file").setInputFiles("/tmp/ms-import.csv"); await at("dry").click();
ok((await at("plan").textContent()).includes("1"), "Import: dry run shows what would change before saving");
await at("apply").click(); await admin.waitForTimeout(300);
await admin.fill('main input[placeholder]', "Honey"); ok((await admin.textContent("main")).includes("Test Honey Jar"), "Import: new product added");
// Excel (D-48): template with help sheet, upload with dry run, errors block saving, export
const dl = async (id) => { const [d] = await Promise.all([admin.waitForEvent("download"), at(id).click()]); const f = `/tmp/${d.suggestedFilename()}`; await d.saveAs(f); return f; };
const tpl = new ExcelJS.Workbook(); await tpl.xlsx.readFile(await dl("xl-products-template"));
ok(tpl.getWorksheet("Data")?.getRow(1).values.includes("name_ar") && !!tpl.worksheets.find((w) => w.name.startsWith("Help")), "Excel template: Data sheet + Arabic/English help sheet");
const firstId = (await admin.evaluate(() => JSON.parse(localStorage.getItem("ms_products"))[0].id));
const up = new ExcelJS.Workbook(); const ws = up.addWorksheet("Data");
ws.addRow(["id", "name_en", "name_ar", "category", "price", "stock", "unit", "active"]);
ws.addRow([firstId, "", "", "", "", 55, "", ""]);
ws.addRow(["", "Excel Dates Box", "علبة تمر إكسل", "fruits", 19.75, 12, "pc", 1]);
await up.xlsx.writeFile("/tmp/ms-up.xlsx");
await at("xl-products-import").click(); await at("xl-products-file").setInputFiles("/tmp/ms-up.xlsx"); await at("xl-products-plan").waitFor();
ok((await at("xl-products-plan").textContent()).replace(/\s+/g, " ").match(/1 .*1 /) !== null, "Excel upload: dry run 1 new + 1 updated");
await at("xl-products-apply").click(); await admin.waitForTimeout(400);
ok(await admin.evaluate((id) => { const ps = JSON.parse(localStorage.getItem("ms_products")); const a = ps.find((p) => p.id === id), b = ps.find((p) => p.name.en === "Excel Dates Box"); return a.stock === 55 && !!a.name.en && b?.price === 19.75 && b.name.ar === "علبة تمر إكسل"; }, firstId),
  "Excel upload: stock updated (other fields kept), new product added in AR + EN");
// Talabat file (Delivery Hero SFTP format) + Phenix upload with Arabic column names
const tcsv = await (await import("node:fs/promises")).readFile(await dl("xl-talabat-csv"), "utf8");
ok(tcsv.split("\n")[0] === "sku,barcode,active,price,quantity" && tcsv.split("\n").length > 100, "Talabat file: sku, barcode, active, price, quantity");
const bc = await admin.evaluate(() => JSON.parse(localStorage.getItem("ms_products")).find((p) => p.barcode && p.active).barcode);
const ph = new ExcelJS.Workbook(); const pw = ph.addWorksheet("Sheet1");
pw.addRow(["كود الصنف", "الباركود", "اسم الصنف", "سعر البيع", "الكمية"]); pw.addRow(["", bc, "", 7.25, 33]); pw.addRow(["PX-900", "9990001112223", "صنف جديد من فينكس", 4.5, 10]);
await ph.xlsx.writeFile("/tmp/ms-phenix.xlsx");
if (await at("p-tools").count() && !(await at("xl-phenix-import").isVisible())) await at("p-tools").click(); await at("xl-phenix-import").click(); await at("xl-phenix-file").setInputFiles("/tmp/ms-phenix.xlsx"); await at("xl-phenix-plan").waitFor(); await at("xl-phenix-apply").click(); await admin.waitForTimeout(400);
ok(await admin.evaluate((bc) => { const ps = JSON.parse(localStorage.getItem("ms_products")); const a = ps.find((p) => p.barcode === bc), b = ps.find((p) => p.code === "PX-900");
  return a.price === 7.25 && a.stock === 33 && b && !b.active && b.tags.includes("from-phenix"); }, bc), "Phenix file (Arabic headers): price + stock updated, new item added hidden for review");
await admin.goto(BASE + "/ar/admin/#marketing"); await at("xl-coupons").waitFor();
const cw = new ExcelJS.Workbook(); const cs = cw.addWorksheet("Data"); cs.addRow(["code", "type", "value", "min_subtotal", "active"]); cs.addRow(["eid5", "half", 5, 0, 1]); await cw.xlsx.writeFile("/tmp/ms-coupons.xlsx");
await at("xl-coupons-import").click(); await at("xl-coupons-file").setInputFiles("/tmp/ms-coupons.xlsx"); await at("xl-coupons-errs").waitFor();
ok(await at("xl-coupons-apply").isDisabled(), "Excel upload: wrong value shows the row and blocks saving");
await admin.keyboard.press("Escape");
await admin.goto(BASE + "/ar/admin/#orders"); await at("xl-orders").waitFor();
const ow = new ExcelJS.Workbook(); await ow.xlsx.readFile(await dl("xl-orders-export"));
ok(ow.getWorksheet("Data").rowCount >= 2, "Orders export to Excel");
// No-click flow (D-49): Phenix invoice → Preparing, driver link → Out → Delivered + cash → Completed
await admin.goto(BASE + "/en/admin/#orders"); await at("order-row").filter({ hasText: orderNo }).click(); await at("auto-panel").waitFor();
await at("phenix-invoice").fill("INV-7788"); await at("save-invoice").click(); await admin.waitForTimeout(300);
ok(await admin.evaluate((n) => { const o = JSON.parse(localStorage.getItem("ms_orders")).find((o) => o.number === n); return o.status === "preparing" && o.phenixInvoice === "INV-7788" && o.history.some((h) => h.status === "preparing" && /auto/.test(h.note || "")); }, orderNo), "Entered in Phenix / invoice number → Preparing automatically");
const dlink = await admin.evaluate((n) => { const o = JSON.parse(localStorage.getItem("ms_orders")).find((o) => o.number === n); return `/en/driver/?o=${o.id}&t=${o.driverToken}`; }, orderNo);
await admin.keyboard.press("Escape");
const drv = await ctx.newPage(); watch(drv, "driver: ");
await drv.goto(BASE + dlink.replace(/t=\w+/, "t=wrongwrongwrongwrongwrong")); ok(await drv.getByTestId("driver-bad").waitFor({ timeout: 5000 }).then(() => true, () => false), "Driver link with a wrong code is refused");
await drv.goto(BASE + dlink); await drv.getByTestId("driver").waitFor();
ok(await drv.getByTestId("driver-map").isVisible() && (await drv.getByTestId("driver-amount").textContent()).includes("Collect"), "Driver page: map link + cash to collect");
await drv.getByTestId("driver-picked").click(); await drv.waitForTimeout(300);
ok(await admin.evaluate((n) => JSON.parse(localStorage.getItem("ms_orders")).find((o) => o.number === n).status === "out", orderNo), "Driver taps Picked up → Out for delivery");
await drv.getByTestId("driver-delivered").click(); await drv.getByTestId("driver-done").waitFor();
ok(await admin.evaluate((n) => { const o = JSON.parse(localStorage.getItem("ms_orders")).find((o) => o.number === n); return o.status === "done" && o.paid?.by === "cash"; }, orderNo), "Delivered + cash collected → Completed, no staff click");
await drv.close();
// Restore points (D-51)
await admin.goto(BASE + "/en/admin/#settings"); await at("backup-now").click(); await at("backup-row").first().waitFor();
const pid0 = await admin.evaluate(() => { const ps = JSON.parse(localStorage.getItem("ms_products")); const p = ps[0]; const old = p.price; p.price = 999; localStorage.setItem("ms_products", JSON.stringify(ps)); return [p.id, old]; });
await at("backup-restore").first().click(); await at("restore-go").click(); await at("yes").click(); await admin.waitForTimeout(400);
ok(await admin.evaluate(([id, old]) => JSON.parse(localStorage.getItem("ms_products")).find((p) => p.id === id).price === old, pid0), "Backup now + restore products: wrong price put back");
await admin.goto(BASE + "/en/admin/#payments"); await at("pay-network").waitFor();
ok((await at("pay-network").textContent()).includes("Network International"), "Payments: Network International next to Ziina");
await admin.goto(BASE + "/ar/admin/#staff"); await at("add-person").click();
await at("modal").locator('input[name="name"]').fill("Ahmad"); await at("modal").locator('input[name="pin"]').fill("4321"); await at("save").click();
await at("logout").click(); await at("login").waitFor();
await at("login").locator('select[name="who"]').selectOption({ label: "Ahmad" }); await admin.fill('input[name="pin"]', "4321"); await at("login").locator("button").last().click();
await at("anav").waitFor(); const navText = await at("anav").textContent();
ok(navText.includes("الطلبات") && !navText.includes("الإعدادات") && !navText.includes("المنتجات"), "Staff member only sees what was ticked (orders, not products/settings)");
await admin.goto(BASE + "/en/admin/"); await at("anav").waitFor();
ok(await admin.locator("html").getAttribute("dir") === "ltr" && (await at("anav").textContent()).includes("Orders"), "Admin switches to English");

console.log("Customer sees automatic status; new product in shop");
await page.goto(BASE + `/en/track/?n=${orderNo}`); await page.fill('input[name="p"]', "+971501234567"); await tid("track-form").locator("button").click();
await tid("timeline").waitFor(); ok(await tid("timeline").locator('li[data-on="true"]').count() >= 2, "Tracking shows Confirmed");
await page.goto(BASE + "/en/search/?q=honey"); await tid("grid").waitFor(); ok((await tid("grid").textContent()).includes("Test Honey Jar"), "Imported product appears in the shop");

console.log("Mobile");
const m = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, geolocation: { latitude: 25.2650, longitude: 55.5900 }, permissions: ["geolocation"] }); await block(m);
const mp = await m.newPage(); watch(mp, "mobile: ");
await mp.goto(BASE + "/ar/"); await mp.waitForSelector('[data-testid="card"]');
ok(!(await mp.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), "No sideways scrolling on mobile");
ok(await mp.getByTestId("bottomnav").isVisible(), "App-style bottom navigation");
await mp.getByTestId("connect").scrollIntoViewIfNeeded();
ok(await mp.getByTestId("soc-buttons").isVisible() && await mp.locator('[data-testid="qr"]').first().isHidden(), "Mobile: tap buttons instead of QR codes");
await mp.evaluate(() => scrollTo(0, 0)); await shot(mp, "09-mobile-home");
await mp.getByTestId("bn-menu").click(); await mp.getByTestId("mnav").waitFor(); await shot(mp, "10-mobile-menu");
await mp.getByTestId("mnav-cat").first().click(); await mp.waitForURL(/\/c\//); ok(true, "Mobile menu category works");
await mp.getByTestId("bn-cart").click(); await mp.getByTestId("drawer").waitFor(); ok(true, "Mobile cart opens from bottom bar");
ok(!(await mp.getByTestId("drawer").textContent()).includes("شامل الضريبة"), "No VAT shown while the store has no TRN");

ok(await mp.getByTestId("studio-bar").count() === 0 && await mp.getByTestId("studio-fab").count() === 0, "Customers never see the design studio");
ok(await mp.locator("html").getAttribute("data-glass") === "on", "Glass tab bar on by default");

console.log("Design right on the storefront (studio)");
const sx = await browser.newContext({ viewport: { width: 1366, height: 900 } }); await block(sx);
const sp = await sx.newPage(); watch(sp, "studio: "); const st = (id) => sp.getByTestId(id);
const css = () => sp.getByTestId("theme-css").first().textContent();
await sp.goto(BASE + "/en/admin/"); await st("login").waitFor();
await sp.fill('input[name="name"]', "Saad"); await sp.fill('input[name="pin"]', "1234"); await st("login").locator("button").last().click();
await st("anav").waitFor(); ok(await st("design-link").isVisible(), "Admin: 'Design on storefront' link");
await sp.goto(BASE + "/en/?studio=theme"); await st("studio-panel").waitFor();
ok(await st("studio-bar").isVisible(), "Studio bar + theme panel open on the storefront");
await st("preset-ocean").click(); await sp.waitForTimeout(200);
ok((await css()).includes("#1f6f8b") && await st("studio-dirty").isVisible(), "Colour preset previews live as a draft");
await st("studio-search").fill("button");
ok(await sp.locator('[data-field="buttons"]').isVisible() && await sp.locator('[data-field="scheme"]').count() === 0, "Settings search finds 'button'");
await st("studio-search").fill("");
await st("studio-layout").click(); await sp.waitForSelector("[data-sonner-toast][data-type='error']");
ok(await st("studio-panel").isVisible(), "Unsaved changes block switching tools (6-second message)");
await st("studio-discard").click(); await sp.waitForTimeout(200);
ok(!(await css()).includes("#1f6f8b"), "Discard restores the saved design");
await st("preset-ocean").click(); await st("t-glass").click();
ok(await sp.locator("html").getAttribute("data-glass") === "off", "Glass look can be switched off");
await st("t-glass").click(); await st("theme-tabs").locator("button").nth(1).click();
await st("dev-phone").click(); await st("cols-phone-1").click(); await st("dev-desktop").click(); await st("cols-desktop-4").click();
await st("studio-save").click(); await sp.waitForTimeout(300);
await sp.reload(); await sp.waitForSelector('[data-testid="card"]'); await sp.waitForTimeout(300);
ok((await css()).includes("#1f6f8b") && (await css()).includes("--cols-p:1") && (await css()).includes("--cols-d:4"), "Saved: colours + products per row (desktop / phone) stay after reload");
ok(await sp.evaluate(() => getComputedStyle(document.querySelector('[data-testid="grid"]')).gridTemplateColumns.split(" ").length) === 4, "Desktop grid shows 4 per row");
await st("studio-close").click();
await st("studio-layout").click(); await st("layout-bar").waitFor();
await st("eb-hide-tiles").click(); ok(await st("eb-hidden-tiles").isVisible(), "Edit layout: hidden block stays as a compact bar");
await st("eb-down-hero").click();
ok(await st("home").locator(":scope > *").first().getAttribute("data-testid") === "eb-hidden-tiles", "Edit layout: move a block down");
await st("layout-bar").getByTestId("studio-save").click(); await sp.waitForTimeout(300); await st("studio-layout").click();
await sp.reload(); await sp.waitForSelector('[data-testid="card"]'); await sp.waitForTimeout(500);
ok(await sp.getByTestId("tiles").count() === 0, "Layout saved: hidden block gone for visitors");
await st("studio-layout").click(); await st("eb-hide-tiles").click(); await st("eb-up-hero").click(); await st("layout-bar").getByTestId("studio-save").click(); await st("studio-layout").click();
await st("studio-banners").click(); await st("banner-panel").waitFor();
await st("bt-en").fill("Fresh Friday"); await st("cta-add").click();
ok((await sp.getByTestId("slide").first().textContent()).includes("Fresh Friday") && await sp.getByTestId("slide").first().getByTestId("ctas").locator("a").count() === 2, "Banner editor: text + 2 buttons preview live");
await st("banner-type").locator("button").nth(1).click(); await st("grad-theme").locator("button").nth(5).click();
await st("studio-save").click(); await sp.waitForTimeout(800); await sp.reload(); await sp.waitForSelector('[data-testid="slide"]');
ok((await sp.getByTestId("slide").first().textContent()).includes("Fresh Friday"), "Banner saved");
await sp.goto(BASE + "/en/?studio=theme"); await st("studio-panel").waitFor(); await st("seg-button").locator("button").nth(2).click();
await st("studio-preview").click(); await st("preview-frame").waitFor();
const fr = sp.frameLocator('[data-testid="preview-frame"]'); await fr.locator('[data-testid="card"]').first().waitFor();
await sp.waitForTimeout(500);
ok(await fr.locator("html").getAttribute("data-btn") === "square" && await fr.getByTestId("studio-bar").count() === 0, "Phone frame shows the real mobile page with the draft");
await shot(sp, "11-studio-preview");
await st("preview-close").click(); await st("studio-discard").click().catch(() => {});
await sp.goto(BASE + "/ar/?studio=theme"); await st("studio-panel").waitFor();
ok((await st("studio-panel").textContent()).includes("المظهر"), "Studio in Arabic"); await shot(sp, "12-studio-theme-ar");

console.log("Media banners, smart header, load more, sticky add (v1.4)");
await sp.goto(BASE + "/en/?studio=banners"); await st("banner-panel").waitFor();
await st("banner-type").locator("button").nth(3).click(); await st("banner-image-pick").click(); await st("media-picker").waitFor();
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
await st("media-picker").getByTestId("media-file").setInputFiles({ name: "banner.png", mimeType: "image/png", buffer: png });
await st("media-picker").getByTestId("media-item").first().waitFor({ timeout: 8000 });
await st("media-picker").getByTestId("media-item").first().locator("button").first().click();
await sp.getByTestId("slide").first().getByTestId("slide-img").waitFor({ timeout: 5000 });
ok((await sp.getByTestId("slide").first().getByTestId("slide-img").getAttribute("src")).startsWith("data:image/webp"), "Picture banner: upload shrinks to WebP and shows live");
await st("banner-overlay").fill("70"); ok(true, "Dark layer slider works");
await st("banner-type").locator("button").nth(4).click(); await st("banner-video-pick").click(); await st("media-picker").waitFor();
await st("media-link").fill(BASE + "/demo.mp4"); await st("media-picker").getByRole("button", { name: /^Use$/ }).click();
await sp.getByTestId("slide").first().getByTestId("slide-video").waitFor({ timeout: 5000 });
const vAttrs = await sp.getByTestId("slide").first().getByTestId("slide-video").evaluate((v) => ({ muted: v.muted, loop: v.loop, inline: v.playsInline }));
ok(vAttrs.muted && vAttrs.loop && vAttrs.inline, "Video banner: muted, looped, plays inline on phones");
for (const [u, host] of [["https://www.youtube.com/shorts/l3-lxUBamdY", "youtube-nocookie.com/embed/l3-lxUBamdY"], ["https://vimeo.com/636939299?fl=pl&fe=cm", "player.vimeo.com/video/636939299"]]) {
  await st("banner-video-url").fill(u);
  const fr = sp.getByTestId("slide").first().getByTestId("slide-embed"); await fr.waitFor({ timeout: 5000 });
  ok((await fr.getAttribute("src")).includes(host), `Video banner plays ${host.split("/")[0]} links`);
}
await st("banner-type").locator("button").nth(3).click(); await st("banner-text-on").click();
ok(await sp.getByTestId("slide").first().getByTestId("ctas").count() === 0, "Picture only: title and buttons hidden for flyers");
ok(await sp.getByTestId("slide").first().getByTestId("slide-img").evaluate((i) => getComputedStyle(i).objectFit) === "contain", "Whole picture shown by default (no cropping)");
await st("studio-discard").click().catch(() => {});

await page.goto(BASE + "/en/search/?q=a"); await page.waitForSelector('[data-testid="card"]');
const waitAttr = (pg, id, attr, val) => pg.waitForFunction(([i, a, v]) => document.querySelector(`[data-testid="${i}"]`)?.getAttribute(a) === v, [id, attr, val], { timeout: 3000 }).then(() => true, () => false);
const before = await page.getByTestId("card").count();
ok(before === 40 && await page.getByTestId("load-more").isVisible(), "Listing shows 40 products then Load more");
await page.getByTestId("load-more").click(); ok(await page.getByTestId("card").count() > before, "Load more adds the next products");
await page.evaluate(() => scrollTo(0, 1500)); await page.waitForTimeout(150); await page.evaluate(() => scrollTo(0, 2200));
ok(await waitAttr(page, "cat-row", "aria-hidden", "true"), "Smart header: category row folds away when scrolling down");
await page.evaluate(() => scrollTo(0, 1800));
ok(await waitAttr(page, "cat-row", "aria-hidden", null), "Smart header: comes back when scrolling up");

// D-52 filters, unit price, endless list, collections
// the signed-in admin sees the floating design bar on every shop page: hide it so it never covers what the test taps
const noBar = () => page.evaluate(() => document.querySelectorAll('[data-testid="studio-bar"]').forEach((e) => { e.style.display = "none"; }));
await page.goto(BASE + "/en/c/drinks/"); await page.getByTestId("brands").waitFor(); await noBar();
const c0 = await page.getByTestId("card").count(); const brandName = (await page.getByTestId("brand-opt").first().textContent()).replace(/\d+$/, "").trim();
await page.getByTestId("brand-opt").first().click(); await page.waitForTimeout(250);
ok(page.url().includes("brand=") && await page.getByTestId("chips").isVisible() && (await page.getByTestId("card").count()) < c0, `Brand filter (${brandName}): fewer products, chip shown, kept in the link`);
await page.reload(); await page.getByTestId("chips").waitFor(); ok((await page.getByTestId("chips").textContent()).includes(brandName), "Filters survive reload / sharing the link");
await page.getByTestId("clear-all").click(); await page.getByTestId("range-0").click(); await page.waitForTimeout(200);
ok(await page.evaluate(() => [...document.querySelectorAll('[data-testid="card"] b')].every((b) => parseFloat(b.textContent.replace(/[^0-9.]/g, "")) <= 5)), "Price chip “Under 5”: only cheap items");
ok(await page.evaluate(() => [...document.querySelectorAll("[data-unit-price]")].some((e) => /\/\s*(L|100 ml|kg|100 g)/.test(e.textContent))), "Price per L / 100 ml shown automatically from the size in the name");
await page.getByTestId("sort").selectOption("value"); ok(page.url().includes("sort=value"), "Sort: best value per kg / L");
await page.goto(BASE + "/en/search/?q=a"); await page.waitForSelector('[data-testid="card"]');
for (let i = 0; i < 6; i++) { await page.evaluate(() => scrollTo(0, document.body.scrollHeight)); await page.waitForTimeout(250); }
ok(await page.getByTestId("card").count() > 40, "Endless list: more products load while scrolling");
await mp.goto(BASE + "/en/c/drinks/"); await mp.getByTestId("open-filters").tap(); await mp.getByTestId("filter-sheet").waitFor();
await mp.getByTestId("filter-sheet").getByTestId("f-sale").check(); const showTxt = await mp.getByTestId("show-results").textContent(); await mp.getByTestId("show-results").tap();
ok(/\d/.test(showTxt) && await mp.getByTestId("chips").isVisible(), "Phone: filter sheet with “Show N products”, chips after closing");
const noImg = await page.evaluate(() => { const ps = JSON.parse(localStorage.getItem("ms_products")); const p = ps.find((x) => x.active); p.image = ""; p.emoji = "🛒"; localStorage.setItem("ms_products", JSON.stringify(ps)); return p.id; });
await page.goto(BASE + "/en/item/?id=" + noImg); ok(await page.getByTestId("emoji-img").first().waitFor({ timeout: 4000 }).then(() => true, () => false), "No photo: suggested emoji picture");
// collections: pin 2 products to Bestsellers in bulk → first on the home tab and the list page
await admin.goto(BASE + "/en/admin/#products"); if (await at("logout").isVisible().catch(() => false)) { await at("logout").click(); }
await at("login").waitFor(); await admin.fill('input[name="name"]', "Saad"); await admin.fill('input[name="pin"]', "1234"); await at("login").locator("button").last().click();
await admin.goto(BASE + "/en/admin/#products"); await at("p-count").waitFor(); if (await at("p-clear").isVisible()) await at("p-clear").click(); await admin.locator('[data-testid=prow] input[type="checkbox"]').nth(5).check(); await admin.locator('[data-testid=prow] input[type="checkbox"]').nth(6).check();
const pinIds = await admin.evaluate(() => [...document.querySelectorAll("tbody tr")].slice(5, 7).map((r) => r.querySelector("[data-pid]")?.getAttribute("data-pid") || ""));
await admin.getByTestId("bulkbar").locator("select").first().selectOption("pin:best"); await at("bulk-apply").click(); await admin.waitForTimeout(400);
const pinned = await admin.evaluate(() => JSON.parse(localStorage.getItem("ms_settings")).collections?.best?.pins || []);
ok(pinned.length === 2, "Bulk: 2 products added to Bestsellers");
await page.goto(BASE + "/en/list/?k=best"); await page.waitForSelector('[data-testid="card"]');
ok(await page.getByTestId("card").first().getAttribute("data-pid") === pinned[0], "Bestsellers page: pinned item first");
await admin.goto(BASE + "/en/admin/#marketing"); await at("col-best").click(); ok(await at("col-pins").locator("li").count() === 2, "Collections panel lists the pins");
void pinIds;
// D-54 Features & filters: defined once → product form dropdown / bulk → shop filter + product page
await admin.goto(BASE + "/en/admin/#features"); await at("ft-add").click();
await at("ft-name-en").fill("Pack type"); await at("ft-name-ar").fill("نوع العبوة");
await at("ft-bulk").fill("Bottle | زجاجة\nCan | علبة | #b0b0b0"); await at("ft-bulk-add").click(); await at("ft-save").click(); await admin.waitForTimeout(300);
const feats = await admin.evaluate(() => JSON.parse(localStorage.getItem("ms_features") || "[]"));
ok(feats.length >= 5 && feats.some((f) => f.id === "pack-type" && f.values.length === 2 && f.filter), "Features page: new feature with values (defaults kept)");
await admin.evaluate(() => sessionStorage.removeItem("ms_products_f")); await admin.goto(BASE + "/en/admin/#products"); await admin.reload(); await at("prow").first().waitFor();
await admin.locator("select").filter({ hasText: "All categories" }).first().selectOption("drinks"); await admin.waitForTimeout(200);
await at("prow").nth(0).locator('input[type="checkbox"]').check(); await at("prow").nth(1).locator('input[type="checkbox"]').check();
await at("bulkbar").locator("select").first().selectOption("feat:pack-type"); await at("bulk-feat").selectOption("can"); await at("bulk-apply").click(); await admin.waitForTimeout(400);
const canIds = await admin.evaluate(() => JSON.parse(localStorage.getItem("ms_products")).filter((p) => p.feat?.["pack-type"] === "can").map((p) => p.id));
ok(canIds.length === 2, "Bulk: feature value set on 2 products");
await page.goto(BASE + "/en/c/drinks/"); await page.getByTestId("facet-pack-type").waitFor({ timeout: 5000 }); await noBar();
await page.getByTestId("fv-can").check(); await page.waitForTimeout(300);
ok(/\b2\b/.test(await page.getByTestId("count").textContent()) && page.url().includes("f_pack-type=can"), "Shop: feature filter shows the 2 products, kept in the link");
await page.goto(BASE + "/en/item/?id=" + canIds[0]); await page.getByTestId("pdp").waitFor();
ok((await page.getByTestId("pdp-details").textContent()).includes("Can"), "Product page: Details table shows the feature");
await admin.evaluate(() => sessionStorage.removeItem("ms_products_f")); await admin.goto(BASE + "/en/admin/#products"); await admin.reload(); await at("prow").first().waitFor(); await at("p-edit").first().click(); await at("modal").waitFor();
ok(await at("modal").getByTestId("emoji-pick").count() === 1 && await at("modal").getByTestId("f-emoji").count() === 1 && await at("modal").locator("text=Price-per-unit base").count() === 0,
  "Product form: picture emoji asked once, no separate unit-base field");
ok((await at("net-unit").locator("option").allTextContents()).join(",").includes("kg") && await at("pf-soldas").count() === 1 && await at("pf-features").count() === 1,
  "Product form: units dropdown (g/kg/ml/L/pieces), Sold as, Features section");
await at("pf-soldas").selectOption("kg"); ok(await at("pf-weights").locator("label").count() >= 3, "Loose by weight: weight choices come from the central list");
await admin.keyboard.press("Escape");
await admin.goto(BASE + "/en/admin/#features"); await at("ft-tab-units").click(); await at("per-big").check(); await admin.waitForTimeout(300);
const small = await page.evaluate(() => JSON.parse(localStorage.getItem("ms_products")).find((p) => p.active && !p.variants.length && /\b(2\d\d|3\d\d) ?ml\b/i.test(p.name.en + " " + p.size))?.id);
await page.goto(BASE + "/en/item/?id=" + small); await page.getByTestId("pdp").waitFor();
ok(/\/ ?L\b/.test(await page.getByTestId("pdp").textContent()), "Price-per rule “always per kg / L” applies in the shop");
await admin.goto(BASE + "/en/admin/#features"); await at("ft-tab-units").click(); await at("per-auto").check(); await admin.waitForTimeout(200);
await at("ft-tab-brands").click(); const b0 = await at("br-row").first().locator("b").textContent();
const nB = await admin.evaluate((b) => JSON.parse(localStorage.getItem("ms_products")).filter((p) => p.brand === b).length, b0);
await at("br-row").first().getByTestId("br-rename").click(); await at("br-to").fill(b0 + " X"); await at("br-save").click(); await admin.waitForTimeout(500);
ok(await admin.evaluate((b) => JSON.parse(localStorage.getItem("ms_products")).filter((p) => p.brand === b).length, b0 + " X") === nB && nB > 0, "Brands: rename updates every product");
await at("ft-tab-filters").click(); ok(await at("fo-f:pack-type").count() === 1, "Shop filters list includes the new feature filter");
// D-55 Offers page in admin: look + add / change / end offers; shop On sale page follows
await admin.goto(BASE + "/en/admin/#offers"); await at("off-tab-look").click(); await at("off-look-save").waitFor();
await at("off-title-en").fill("Weekend deals"); await at("off-title-ar").fill("عروض الويكند"); await at("off-look-save").click(); await admin.waitForTimeout(300); await at("off-tab-on").click();
await at("off-q").fill("almarai"); await at("off-pct").fill("20"); await at("off-hit").first().waitFor();
const offName = (await at("off-hit").first().textContent()); await at("off-add").first().click(); await admin.waitForTimeout(400);
ok(await at("off-row").count() >= 1, "Offers page: product put on offer (20% off)");
await page.goto(BASE + "/en/sale/"); await page.getByTestId("offers-hero").waitFor(); await noBar();
ok((await page.getByTestId("offers-hero").textContent()).includes("Weekend deals") && (await page.getByTestId("grid").textContent()).includes(offName.split("AED")[0].trim().slice(0, 12)), "Shop On sale page: new title + the new offer listed");
await admin.goto(BASE + "/en/admin/#offers"); await at("off-row").first().waitFor(); const nOff = await at("off-row").count();
await at("off-row").first().getByTestId("off-end").click(); await at("yes").click(); await admin.waitForTimeout(400); ok(await at("off-row").count() === nOff - 1, "Offers page: end offer → price back, removed from the list");
const loose2 = await admin.evaluate(() => JSON.parse(localStorage.getItem("ms_products")).find((x) => x.variants.length === 3 && x.active && !x.oldPrice));
await admin.evaluate(() => sessionStorage.removeItem("ms_products_f")); await admin.goto(BASE + "/en/admin/#products"); await admin.reload(); await at("prow").first().waitFor(); await admin.getByPlaceholder("Search products…").fill(loose2.id); await admin.waitForTimeout(200);
await at("prow").first().locator('input[type="checkbox"]').check(); await at("bulkbar").locator("select").first().selectOption("offer"); await at("bulkbar").locator('input[type="number"]').fill("25"); await at("bulk-apply").click(); await admin.waitForTimeout(400);
const lo = await admin.evaluate((id) => JSON.parse(localStorage.getItem("ms_products")).find((x) => x.id === id), loose2.id);
ok(lo.variants.length === 3 && Math.abs(lo.variants[2].price - loose2.variants[2].price * 0.75) < 0.02 && Math.abs(lo.oldPrice - loose2.variants[2].price) < 0.02, "Bulk offer 25% on a loose item: all weights −25%, old price per kg kept");
await page.goto(BASE + "/en/item/?id=" + loose2.id); await page.getByTestId("pdp").waitFor();
ok(/-25%/.test(await page.getByTestId("pdp").textContent()), "Shop shows −25% on the loose item");
await at("prow").first().locator('input[type="checkbox"]').check(); await at("bulkbar").locator("select").first().selectOption("endoffer"); await at("bulk-apply").click(); await admin.waitForTimeout(400);
const lo2 = await admin.evaluate((id) => JSON.parse(localStorage.getItem("ms_products")).find((x) => x.id === id), loose2.id);
ok(!lo2.oldPrice && JSON.stringify(lo2.variants) === JSON.stringify(loose2.variants), "Bulk end offer: prices exactly back");
// D-56 sidebar accordion
await admin.goto(BASE + "/en/admin/#offers"); await at("nav-groups").waitFor();
ok(await at("nav-g-marketing").getAttribute("aria-expanded") === "true" && await at("nav-offers").getAttribute("aria-current") === "page", "Sidebar: the group of the open page is open, page marked");
await at("nav-g-ops").click(); ok(await at("nav-g-ops").getAttribute("aria-expanded") === "true" && await at("nav-automation").isVisible(), "Sidebar: click a group → its pages show");
await at("nav-g-ops").click(); ok(await at("nav-g-ops").getAttribute("aria-expanded") === "false", "Sidebar: click again → group closes");
await at("nav-search").fill("coupon"); ok(await at("nav-marketing").isVisible() && await at("nav-g-sales").count() === 0, "Sidebar search finds “Collections, banners & coupons”"); await at("nav-search").fill("");
// D-56 offers: add with section + end date + quantity; bulk; sale page sections; home strip
await at("off-tab-on").click(); await at("off-q").fill("almarai"); await at("off-pct").fill("15"); await at("off-sec").selectOption("deals");
await at("off-until").fill("2030-01-31"); await at("off-qty").fill("3"); await at("off-hit").first().waitFor(); await at("off-add").first().click(); await admin.waitForTimeout(400);
const dealP = await admin.evaluate(() => JSON.parse(localStorage.getItem("ms_products")).find((x) => x.promos?.includes("deals")));
ok(dealP && dealP.offer?.until > Date.UTC(2030, 0, 31) - 864e5 && dealP.offer.floor === Math.max(0, dealP.stock - 3) && dealP.offer.restore, "Offer saved with section, end date, quantity and the prices to go back to");
await at("off-search").fill(dealP.name.en.slice(0, 12)); await at("off-row").first().getByTestId("off-check").check(); await at("off-bulk-act").selectOption("until"); await at("off-bulk-val").fill("2030-02-15"); await at("off-bulk-apply").click(); await admin.waitForTimeout(300);
ok((await at("off-row").first().getByTestId("off-ends").textContent()).includes("2030-02-15"), "Offers bulk: set end date"); await at("off-search").fill("");
await page.goto(BASE + "/en/sale/"); await page.getByTestId("promo-chips").waitFor(); await noBar();
await page.getByTestId("promo-chip-deals").click(); await page.waitForTimeout(200);
ok(/\b1\b/.test(await page.getByTestId("count").textContent()) && page.url().includes("s=deals"), "On sale page: section chip shows only that section");
await page.goto(BASE + "/en/"); await page.getByTestId("home").waitFor(); await page.waitForTimeout(800);
if (!(await page.getByTestId("promo-deals").count())) console.log("    home blocks:", await page.evaluate(() => [...document.querySelectorAll("[data-testid=home] > *")].map((e) => e.getAttribute("data-block") || e.firstElementChild?.getAttribute("data-testid")).join(",")), JSON.stringify(dealP).slice(0, 300));
ok(await page.getByTestId("promo-deals").count() === 1, "Home: section marked “show on home page” appears as a row");
await admin.goto(BASE + "/en/admin/#offers"); await at("off-tab-sections").click(); await at("sec-add").click(); await at("sec-name-en").fill("2 for less"); await at("sec-name-ar").fill("عرضين بأقل");
await at("sec-kind").selectOption("pct"); await at("sec-value").fill("10"); await at("sec-save").click(); await admin.waitForTimeout(300);
ok(await at("sec-2-for-less").count() === 1 && (await at("sec-2-for-less").textContent()).match(/[1-9]\d* Products/), "Sections: new rule-based section (10%+ off) fills by itself");
// D-56 expiry (admin only): batch → warning → approve → offer ends the day before expiry
const exp = await admin.evaluate(() => { const d = new Date(Date.now() + 4 * 3600e3 + 2 * 864e5); return d.toISOString().slice(0, 10); });
const target = await admin.evaluate(() => JSON.parse(localStorage.getItem("ms_products")).find((x) => x.active && !x.oldPrice && !x.variants.length && x.stock >= 10));
await at("off-tab-expiry").click(); await at("exp-private").waitFor(); await at("batch-add").click(); await at("batch-q").fill(target.code || target.name.en.slice(0, 10)); await at("batch-hit").first().click();
await at("batch-qty").fill("6"); await at("batch-exp").fill(exp); await at("batch-save").click(); await admin.waitForTimeout(300);
ok(await at("exp-row").count() >= 1 && (await at("exp-row").first().getByTestId("exp-pct").inputValue()) === "35", "Expiring soon: 2 days left → listed, suggested 35%");
await admin.goto(BASE + "/en/admin/#dashboard"); ok(await at("dash-expiry").isVisible() && /1|2/.test(await at("nav-g-marketing").textContent()), "Dashboard + sidebar warn about it (admin only)");
await at("dash-expiry").click(); await at("exp-approve").first().waitFor(); await at("exp-approve").first().click(); await admin.waitForTimeout(400);
const tp = await admin.evaluate((id) => JSON.parse(localStorage.getItem("ms_products")).find((x) => x.id === id), target.id);
ok(Math.abs(tp.price - Math.round(target.price * 0.65 * 100) / 100) < 0.011 && tp.offer.floor === target.stock - 6 && tp.offer.until < Date.parse(exp + "T00:00:00+04:00") && tp.promos?.includes("deals"),
  "Approve: −35%, only the batch quantity, ends before the expiry day, in “Today's deals”");
// privacy: nothing about expiry anywhere in the shop
const words = /expir|best before|short.?date|batch|انتهاء|صلاحية|دفعة/i;
let leak = "";
for (const u of [`/en/item/?id=${target.id}`, `/ar/item/?id=${target.id}`, "/en/sale/", "/ar/sale/", "/en/", "/ar/", "/en/checkout/"]) { await page.goto(BASE + u); await page.waitForTimeout(500);
  const t = await page.locator("body").innerText(); if (words.test(t)) leak = u + ": " + t.match(words)[0]; }
ok(!leak, "Customers never see anything about expiry or batches" + (leak ? ` (${leak})` : ""));
await page.goto(BASE + "/ar/c/veg/"); await page.waitForSelector('[data-testid="card"]'); ok(!(await page.locator("body").innerText()).includes("Per KG"), "Arabic shop: loose items say «لكل كغ», never “Per KG”");
// round trip: open + save without changes must not change prices, options or size (loose item and pack item)
for (const pick of ["loose", "pack"]) {
  const before = await admin.evaluate((k) => { const ps = JSON.parse(localStorage.getItem("ms_products")); const p = ps.find((x) => x.active && (k === "loose" ? x.variants.length === 3 : !x.variants.length && x.size));
    return { id: p.id, name: p.name.en, price: p.price, variants: JSON.stringify(p.variants), size: p.size, unit: p.unit.en, net: JSON.stringify(p.net || null) }; }, pick);
  await admin.evaluate(() => sessionStorage.removeItem("ms_products_f")); await admin.goto(BASE + "/en/admin/#products"); await admin.reload(); await at("prow").first().waitFor(); await admin.getByPlaceholder("Search products…").fill(before.id); await admin.waitForTimeout(200);
  await at("p-edit").first().click(); await at("modal").waitFor(); await at("save").click(); await admin.waitForTimeout(400);
  const after = await admin.evaluate((id) => { const p = JSON.parse(localStorage.getItem("ms_products")).find((x) => x.id === id); return { price: p.price, variants: JSON.stringify(p.variants), size: p.size, unit: p.unit.en }; }, before.id);
  ok(after.price === before.price && after.variants === before.variants && after.size === before.size && after.unit === before.unit, `Product form: save without changes keeps everything (${pick}: ${before.name})`);
}
// short page near the bottom: the category row must not flicker (layout-shift loop seen 28 Nov)
await page.goto(BASE + "/en/page/returns/"); await page.waitForTimeout(400);
const flips = await page.evaluate(async () => { let n = 0, prev = null; const el = document.querySelector('[data-testid="cat-row"]');
  for (let i = 0; i < 40; i++) { scrollTo(0, document.documentElement.scrollHeight); await new Promise((r) => setTimeout(r, 50)); const h = el.getAttribute("aria-hidden"); if (prev !== null && h !== prev) n++; prev = h; } return n; });
ok(flips === 0, "Short page: menu row stays still at the bottom (no flicker)");
{ const c2 = await browser.newContext(); await block(c2); const p2 = await c2.newPage(); await p2.goto(BASE + "/en/?studio=theme");
  ok(await p2.getByTestId("studio-signin").waitFor({ timeout: 4000 }).then(() => true, () => false), "Design link without admin sign-in explains what to do"); await c2.close(); }
await mp.goto(BASE + "/ar/"); await mp.waitForSelector('[data-testid="card"]');
ok(await mp.getByTestId("cat-chips").isVisible() && await mp.getByTestId("cat-chips").locator("a").count() > 3, "Mobile category chip strip");
await mp.evaluate(() => scrollTo(0, 900)); await mp.waitForTimeout(150); await mp.evaluate(() => scrollTo(0, 1600));
ok(await waitAttr(mp, "site-header", "data-hidden", "1"), "Mobile: header hides on scroll down");
await mp.evaluate(() => scrollTo(0, 1200));
ok(await waitAttr(mp, "site-header", "data-hidden", null), "Mobile: header returns on scroll up");
await mp.locator('[data-testid="card"] a').first().click(); await mp.getByTestId("pdp").waitFor();
await mp.evaluate(() => scrollTo(0, document.body.scrollHeight));
ok(await waitAttr(mp, "sticky-add", "aria-hidden", "false"), "Mobile product page: sticky add-to-cart bar");

await mp.goto(BASE + "/en/c/mezze/"); await mp.getByTestId("grid").waitFor();
for (let i = 0; i < 4; i++) { await mp.getByTestId("grid").getByTestId("card").nth(i).getByTestId("add").tap(); await mp.waitForTimeout(200); }
await mp.getByTestId("bn-cart").tap(); await mp.getByTestId("drawer").waitFor();
for (let i = 0; i < 3; i++) { await mp.getByTestId("drawer").getByTestId("cart-line").first().getByTestId("add").locator("..").locator("button").last().tap().catch(() => {}); await mp.waitForTimeout(150); }
ok(await mp.getByTestId("to-checkout").isVisible() && await mp.evaluate(() => { const b = document.querySelector('[data-testid="to-checkout"]').getBoundingClientRect(); const e = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return !!e?.closest('[data-testid="to-checkout"]'); }), "Phone: Checkout button pinned and not covered");
await mp.getByTestId("to-checkout").tap(); await mp.getByTestId("checkout").waitFor();
await mp.fill('input[name="name"]', "Phone Customer"); await mp.fill('input[name="phone"]', "050 765 4321"); await mp.fill('input[name="building"]', "Villa 3");
await mp.getByTestId("use-location").tap(); await mp.waitForFunction(() => document.querySelector('[data-testid="loc-status"]')?.getAttribute("data-ok") === "1");
await mp.getByTestId("place").tap(); await mp.waitForURL(/\/order\/\?id=/, { timeout: 8000 }).catch(() => {});
ok(/\/order\/\?id=/.test(mp.url()), "Phone: full checkout places the order");

ok(errors.length === 0, "No JavaScript errors" + (errors.length ? ": " + [...new Set(errors)].join(" | ") : ""));
await browser.close(); server.close();
console.log(fails ? `\n${fails} FAILED` : "\nALL PASSED");
process.exit(fails ? 1 : 0);
