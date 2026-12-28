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

test("only marked unit prices round to the nearest 10 before multiplying quantity", () => {
  const {roundQuoteUnitPrice, applyRoundedMarkup} = require("./estimate-display-utils.js");
  for (const [input, expected] of [[313,310],[361,360],[358,360],[419,420],[3857,3860],[14,10],[15,20],[30,30],[45,50],[315.7,320],[1454.75,1450]]) {
    assert.equal(roundQuoteUnitPrice(input), expected);
  }
  const row = {actualUnitPrice:"285", qty:2, subtotal:{low:570, high:570}};
  const result = applyRoundedMarkup(row, 1.1);
  assert.equal(result.actualUnitPrice, "310");
  assert.deepEqual(result.subtotal, {low:620, high:620});
  assert.equal(result.baseActualUnitPrice, "285");
  assert.equal(row.actualUnitPrice, "285");
  const custom = applyRoundedMarkup({price:361, qty:3, subtotal:{low:1083, high:1083}}, 1);
  assert.equal(custom.price, 360);
  assert.deepEqual(custom.subtotal, {low:1080, high:1080});
  assert.deepEqual(applyRoundedMarkup({...row, enabled:false}, 1).subtotal, {low:0, high:0});
  assert.deepEqual(applyRoundedMarkup({actualUnitPrice:313, qty:1.25, subtotal:{low:391.25, high:391.25}}, 1).subtotal, {low:387.5, high:387.5});
  assert.deepEqual(applyRoundedMarkup({actualUnitPrice:301, qty:1.25, subtotal:{low:376.25, high:376.25}}, 1).subtotal, {low:375, high:375});
});

test("trade price editors show the editable original rate beside the marked rate", () => {
  assert.match(app, /function MarkedUnitPriceInput\(/);
  assert.match(app, /原始實際單價/);
  assert.match(app, /加價後單價/);
  assert.match(app, /onChange=\{event => onChange\(event\.target\.value\)\}/);
  assert.equal((app.match(/<MarkedUnitPriceInput /g) || []).length, 12);
});

test("estimate details and editor ordering use marked custom trade values", () => {
  assert.match(app, /const rawEstimateRows = \[[\s\S]*?customTotals\.flatMap\(\(trade\) => trade\.rows\.map[\s\S]*?unitPriceValue: row\.price[\s\S]*?subtotal: row\.subtotal/);
  assert.match(app, /editorGroups\.push\(\.\.\.customTotals\.map\(trade =>[\s\S]*?rows:trade\.rows/);
});

test("custom trades get an independent markup control", () => {
  assert.match(app, /custom-\$\{trade\.id\}[\s\S]*?onChange=\{event => setTradeMarkupValue\(`custom-\$\{trade\.id\}`/);
});
