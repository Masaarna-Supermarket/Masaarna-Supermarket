// Whole-site check (run after `next build`): every shop page and every admin page, Arabic + English,
// desktop + phone. Fails on JavaScript errors, sideways scrolling, untranslated keys, empty pages.
// SHOTS=/tmp/shots node tests/crawl.mjs  → also saves a screenshot of each page.
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile, stat, mkdir } from "node:fs/promises";
import { extname, join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "out");
const SHOTS = process.env.SHOTS || ""; if (SHOTS) await mkdir(SHOTS, { recursive: true });
const T = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".webp": "image/webp", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".json": "application/json" };
const server = createServer(async (req, res) => {
  let f = join(ROOT, decodeURIComponent(new URL(req.url, "http://x").pathname));
  try { if ((await stat(f)).isDirectory()) f = join(f, "index.html"); res.writeHead(200, { "content-type": T[extname(f)] || "application/octet-stream" }); res.end(await readFile(f)); }
  catch { res.writeHead(404, { "content-type": "text/html" }); res.end(await readFile(join(ROOT, "404.html")).catch(() => "404")); }
}).listen(4311);
const BASE = "http://localhost:4311";
const browser = await chromium.launch({ channel: "chrome" });
const problems = []; let checked = 0;

const SHOP = ["", "c/drinks/", "c/fruits/", "sale/", "search/?q=milk", "list/?k=popular", "list/?k=best", "list/?k=new", "item/?id=FIRST", "p/fresh-banana-27018/", "favourites/",
  "checkout/", "track/", "account/", "stores/", "page/about/", "page/terms/", "page/privacy/", "page/returns/", "driver/?t=none", "nope-404/"];
const ADMIN = ["dashboard", "orders", "products", "categories", "features", "customers", "delivery", "automation", "marketing", "offers", "media", "payments", "content", "integrations", "staff", "settings", "log"];

for (const [dev, vp] of [["desktop", { width: 1366, height: 900 }], ["phone", { width: 390, height: 844, isMobile: true, hasTouch: true }]]) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.isMobile, hasTouch: vp.hasTouch });
  await ctx.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
  const page = await ctx.newPage(); let errs = [];
  page.on("pageerror", (e) => errs.push(e.message)); page.on("console", (m) => m.type() === "error" && !/Failed to load resource|ERR_|net::/.test(m.text()) && errs.push(m.text().slice(0, 200)));
  await page.goto(BASE + "/en/"); await page.waitForSelector('[data-testid="card"]');
  await page.waitForFunction(() => localStorage.getItem("ms_products"));
  const first = await page.evaluate(() => JSON.parse(localStorage.getItem("ms_products")).find((p) => p.active).id);
  const check = async (url, name) => {
    errs = [];
    await page.goto(BASE + url, { waitUntil: "load" }); await page.waitForTimeout(700);
    const r = await page.evaluate(() => {
      const de = document.documentElement; const over = de.scrollWidth - de.clientWidth;
      const txt = document.body.innerText; const keys = (txt.match(/\b[a-z]+[A-Z][a-zA-Z]+\b/g) || []).filter((k) => !/^(iPhone|iPad|WhatsApp|YouTube|TikTok|PayPal|GitHub|JavaScript|McCain|McVitie|LinkedIn)/.test(k));
      const wide = [...document.querySelectorAll("body *")].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && (b.right > de.clientWidth + 2 || b.left < -2) && getComputedStyle(e).position !== "fixed" && !e.closest("[data-testid=modal],.overflow-x-auto,.overflow-auto,[class*=overflow-x],[aria-hidden=true],.no-scrollbar,[data-sonner-toaster]"); })
        .slice(0, 3).map((e) => e.tagName + "." + String(e.className).slice(0, 40));
      return { over, keys: [...new Set(keys)].slice(0, 5), len: txt.trim().length, wide };
    });
    checked++;
    if (errs.length) problems.push(`${dev} ${name}: JS error: ${errs[0]}`);
    if (r.over > 2) problems.push(`${dev} ${name}: page scrolls sideways by ${r.over}px ${r.wide.join(" ")}`);
    if (r.keys.length) problems.push(`${dev} ${name}: possible untranslated key(s): ${r.keys.join(", ")}`);
    if (r.len < 25) problems.push(`${dev} ${name}: almost empty page`);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${dev}-${name.replace(/[^a-z0-9]+/gi, "_")}.png`, fullPage: false });
  };
  for (const lang of ["ar", "en"]) for (const u of SHOP) await check(`/${lang}/${u.replace("FIRST", first)}`, `${lang}/${u || "home"}`);
  // admin: sign in as owner (demo login) then visit every page
  await page.goto(BASE + "/en/admin/"); await page.getByTestId("login").waitFor();
  await page.fill('input[name="name"]', "Saad"); await page.fill('input[name="pin"]', "1234"); await page.getByTestId("login").locator("button").last().click();
  await page.waitForTimeout(600);
  for (const lang of ["ar", "en"]) for (const a of ADMIN) await check(`/${lang}/admin/#${a}`, `${lang}/admin/${a}`);
  // every tab of the Offers page
  for (const lang of ["ar", "en"]) { await page.goto(BASE + `/${lang}/admin/#offers`); await page.getByTestId("off-tab-on").waitFor();
    for (const tb of ["on", "sections", "look", "expiry"]) { errs = []; await page.getByTestId("off-tab-" + tb).click(); await page.waitForTimeout(300); checked++;
      if (errs.length) problems.push(`${dev} ${lang} offers tab ${tb}: ${errs[0]}`);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); if (over > 2) problems.push(`${dev} ${lang} offers tab ${tb}: sideways ${over}px`);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/${dev}-${lang}-offers-${tb}.png` }); } }
  // open the product form and the feature form too
  for (const lang of ["ar", "en"]) {
    await page.goto(BASE + `/${lang}/admin/#products`); await page.getByTestId("prow").first().waitFor(); errs = [];
    await page.getByTestId("p-edit").first().click(); await page.getByTestId("modal").waitFor(); await page.waitForTimeout(300); checked++;
    if (errs.length) problems.push(`${dev} ${lang} product form: ${errs[0]}`);
    if (SHOTS) await page.getByTestId("modal").screenshot({ path: `${SHOTS}/${dev}-${lang}-product-form.png` });
    await page.goto(BASE + `/${lang}/admin/#features`); await page.getByTestId("ft-edit-color").click(); await page.getByTestId("modal").waitFor(); checked++;
    if (errs.length) problems.push(`${dev} ${lang} feature form: ${errs[0]}`);
    if (SHOTS) await page.getByTestId("modal").screenshot({ path: `${SHOTS}/${dev}-${lang}-feature-form.png` });
  }
  await ctx.close();
}
await browser.close(); server.close();
console.log(`Checked ${checked} page views.`);
if (problems.length) { console.log(problems.map((p) => "  ✗ " + p).join("\n")); process.exitCode = 1; } else console.log("ALL PAGES CLEAN");
