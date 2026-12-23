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
  assert.match(app, /actualUnitPrice: row\.actualUnitPrice === undefined \|\| row\.actualUnitPrice === ""[\s\S]*?Number\(row\.actualUnitPrice\) \* factor/);
  assert.match(app, /subtotal: pair\(row\.subtotal\.low \* factor, row\.subtotal\.high \* factor\)/);
  assert.match(app, /const rawEstimateRows = \[[\s\S]*?cabinetTotals[\s\S]*?woodTotals[\s\S]*?paintingExtraTotals/);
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
