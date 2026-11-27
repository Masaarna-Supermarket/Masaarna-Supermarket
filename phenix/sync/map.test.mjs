// Run: node --test phenix/sync/
import test from "node:test";
import assert from "node:assert/strict";
import { extractItems, normalise, priceOf, mergeInto, plan, normBarcode, extractMaxId } from "./map.mjs";

const unit = (o) => ({ Ut_Name: "Pcs", Ut_Equal: 1, Ut_Def: 1, ut_barcode: "", Ut_Sell_Price: 5, Ut_Dis_Price: 0, ...o });
const mat = (o) => ({ Material_id: 1, Material_code: "A1", Material_BarCode: "", Material_aname: "حليب", Material_ename: "Milk", Material_Class_ID: 3, mat_vatper: 5, mat_isfrez: 0, Material_Resturant_RemainAmount: 10, Funits: [unit({})], ...o });
const web = (o) => ({ id: "w1", code: "", barcode: "", name: { en: "Fresh Milk 1L", ar: "حليب طازج" }, desc: { en: "", ar: "" }, cat: "dairy", price: 9, oldPrice: null, demoPrice: true, stock: 0, active: true, image: "x.jpg", variants: [], ...o });

test("extractItems handles items / result / nested result[0].items / edited", () => {
  assert.equal(extractItems({ result: true, items: [1, 2] }).length, 2);
  assert.equal(extractItems({ result: [{ items: [1, 2, 3] }] }).length, 3);
  assert.equal(extractItems({ RESULT: [1] }).length, 1);
  assert.equal(extractItems({ edited: [1, 2], deleted: [] }).length, 2);
  assert.equal(extractItems([{ items: [1] }, { items: [2] }]).length, 2);
  assert.equal(extractMaxId({ Max_TrnLg_Id: "123" }), 123);
});

test("normalise: case-insensitive fields, default unit, barcode clean", () => {
  const r = normalise({ material_id: 7, MATERIAL_CODE: " B2 ", funits: [{ ut_name: "Box", ut_equal: 12, ut_def: 0, UT_BARCODE: "0006281007055338", ut_sell_price: "60" }, { Ut_Name: "Pcs", Ut_Equal: 1, Ut_Def: "true", ut_barcode: "6281007055338 ", Ut_Sell_Price: "5.5" }] });
  assert.equal(r.phenixId, "7"); assert.equal(r.code, "B2");
  assert.equal(r.def.name, "Pcs"); assert.equal(r.def.sell, 5.5);
  assert.equal(r.barcode, "6281007055338");
  assert.equal(normBarcode("0006281007055338"), "6281007055338");
});

test("priceOf: discount only when lower and > 0", () => {
  assert.deepEqual(priceOf({ sell: 10, dis: 8 }), { price: 8, oldPrice: 10 });
  assert.deepEqual(priceOf({ sell: 10, dis: 0 }), { price: 10, oldPrice: null });
  assert.deepEqual(priceOf({ sell: 10, dis: 12 }), { price: 10, oldPrice: null });
  assert.deepEqual(priceOf(null), { price: null, oldPrice: null });
});

test("merge keeps website names/photos/category, updates price/stock, clears demo flag", () => {
  const { next, changes } = mergeInto(web({}), normalise(mat({ Funits: [unit({ Ut_Sell_Price: 6.25 })] })));
  assert.equal(next.price, 6.25); assert.equal(next.stock, 10); assert.equal(next.demoPrice, false);
  assert.equal(next.name.en, "Fresh Milk 1L"); assert.equal(next.image, "x.jpg"); assert.equal(next.cat, "dairy");
  assert.ok(changes.some((c) => c.field === "price"));
});

test("merge: price 0 in Phenix keeps website price; frozen hides", () => {
  const { next } = mergeInto(web({ price: 9 }), normalise(mat({ mat_isfrez: 1, Funits: [unit({ Ut_Sell_Price: 0 })] })));
  assert.equal(next.price, 9); assert.equal(next.active, false);
});

test("plan: match by unit barcode, then code; new items; website-only; deleted; dupes", () => {
  const catalog = { categories: [], products: [web({ id: "w1", barcode: "6281007055338" }), web({ id: "w2", code: "C9" }), web({ id: "w3", barcode: "999999999" }), web({ id: "w4", phenixId: "50", barcode: "111111111" })] };
  const items = { result: true, max_trnlg_id: 500, items: [
    mat({ Material_id: 1, Funits: [unit({ ut_barcode: "6281007055338", Ut_Sell_Price: 4 })] }),
    mat({ Material_id: 2, Material_code: "C9" }),
    mat({ Material_id: 3, Material_code: "NEW", Material_Class_ID: 3 }),
    mat({ Material_id: 4, Material_code: "X", Material_BarCode: "6281007055338" }), // dupe of w1
  ] };
  const changes = { deleted: [{ Material_id: 50 }], edited: [], max_trnlg_id: 510 };
  const res = plan(catalog, items, { changesJson: changes, classMap: { 3: "dairy" } });
  assert.equal(res.total, 4);
  assert.equal(res.updated.length + res.unchanged.length, 2);
  assert.equal(res.updated.find((u) => u.p.id === "w1").by, "barcode");
  assert.equal(res.updated.find((u) => u.p.id === "w2").by, "code");
  assert.equal(res.added.length, 1); assert.equal(res.added[0].prod.cat, "dairy"); assert.equal(res.added[0].prod.active, false);
  assert.equal(res.dupes.length, 1);
  assert.equal(res.deleted.length, 1);
  assert.equal(res.catalog.products.find((p) => p.id === "w4").active, false);
  assert.ok(res.unmatchedWeb.some((p) => p.id === "w3"));
  assert.equal(res.maxId, 510);
  assert.equal(res.catalog.products.length, 4); // new not included without includeNew
  assert.equal(plan(catalog, items, { includeNew: true }).catalog.products.length, 5);
  assert.equal(catalog.products[0].price, 9); // input untouched
});

test("warning on >50% price change for a real (non-demo) price", () => {
  const res = plan({ products: [web({ barcode: "12345678", demoPrice: false, price: 10 })] }, { items: [mat({ Funits: [unit({ ut_barcode: "12345678", Ut_Sell_Price: 30 })] })] });
  assert.ok(res.updated[0].warnings.some((w) => w.includes("50%")));
});
