const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

const app = fs.readFileSync("./app.jsx", "utf8");

test("each built-in trade places an independent markup control on its trade panel", () => {
  for (const [title, key] of [
    ["櫃體工程估價", "cabinet"], ["木作工程估價", "wood"], ["地板工程", "flooring"],
    ["土水工程估價", "masonry"], ["保護工程", "protection"], ["清運廢棄物工程", "cleanup"],
    ["水電工程估價", "plumbing"], ["油漆工程估價", "painting"], ["空調工程估價", "air"]
  ]) {
    assert.match(app, new RegExp(`<Card title="${title}"[^>]*markupPercent=\\{tradeMarkup\\.${key}`));
  }
});

test("markup scales both line prices and subtotals and is included in estimate exports", () => {
  assert.match(app, /rows\.map\(row => applyRoundedMarkup\(row, factor\)\)/);
  assert.match(app, /const rawEstimateRows = \[[\s\S]*?cabinetTotals[\s\S]*?woodTotals[\s\S]*?paintingExtraTotals/);
});

test("quote prices round to the nearest 30 after markup and totals use the rounded rate", () => {
  const {roundQuoteUnitPrice, applyRoundedMarkup} = require("./estimate-display-utils.js");
  for (const [input, expected] of [[313,300],[361,360],[358,360],[419,420],[3857,3870],[14,0],[15,30],[30,30],[45,60]]) {
    assert.equal(roundQuoteUnitPrice(input), expected);
  }
  const row = {actualUnitPrice:"285", subtotal:{low:570, high:570}};
  const result = applyRoundedMarkup(row, 1.1);
  assert.equal(result.actualUnitPrice, "300");
  assert.deepEqual(result.subtotal, {low:600, high:600});
  assert.equal(result.baseActualUnitPrice, "285");
  assert.equal(row.actualUnitPrice, "285");
  const custom = applyRoundedMarkup({price:361, subtotal:{low:1083, high:1083}}, 1);
  assert.equal(custom.price, 360);
  assert.deepEqual(custom.subtotal, {low:1080, high:1080});
  assert.deepEqual(applyRoundedMarkup({...row, subtotal:{low:0, high:0}}, 1).subtotal, {low:0, high:0});
});

test("trade price editors show the editable original rate beside the marked rate", () => {
  assert.match(app, /function MarkedUnitPriceInput\(/);
  assert.match(app, /原始實際單價/);
  assert.match(app, /加價後單價/);
  assert.match(app, /onChange=\{event => onChange\(event\.target\.value\)\}/);
  assert.equal((app.match(/<MarkedUnitPriceInput /g) || []).length, 12);
});

test("estimate details and inquiry ordering use marked custom trade values", () => {
  assert.match(app, /const rawEstimateRows = \[[\s\S]*?customTotals\.flatMap\(\(trade\) => trade\.rows\.map[\s\S]*?unitPriceValue: row\.price[\s\S]*?subtotal: row\.subtotal/);
  assert.match(app, /customTotals\.flatMap\(trade => inquiryItems\(trade\.rows/);
});

test("custom trades get an independent markup control", () => {
  assert.match(app, /custom-\$\{trade\.id\}[\s\S]*?onChange=\{event => setTradeMarkupValue\(`custom-\$\{trade\.id\}`/);
});
