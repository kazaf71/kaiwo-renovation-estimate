const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const {calculateInternalProfit} = require("./profit-utils.js");

test("uses original costs and adds the existing management fee once", () => {
  const trades = [[100000,12],[200000,10],[80000,15],[50000,10]].map(([cost,percent], i) =>
    ({key:String(i), name:String(i), subtotal:{high:cost}, percent}));
  const result = calculateInternalProfit(trades, {high:20000});
  assert.deepEqual(result.rows.map(row => row.markup), [12000,20000,12000,5000]);
  assert.equal(result.markup, 49000);
  assert.equal(result.total, 69000);
});

test("custom trades, zero costs and unset percentages", () => {
  const result = calculateInternalProfit([
    {key:"custom-1", name:"自訂", subtotal:{high:1000}, percent:7.5},
    {key:"disabled", subtotal:{high:0}, percent:20},
    {key:"no-markup", subtotal:{high:300}, percent:""}
  ], {high:0});
  assert.equal(result.total, 75);
  assert.deepEqual(result.rows.map(row => row.key), ["custom-1","no-markup"]);
});

test("profit is internal only and is not included in customer totals or PDF", () => {
  const app = fs.readFileSync("app.jsx", "utf8");
  assert.match(app, /className="internal-profit no-print"/);
  assert.match(app, /const finalTotal = \[grandTotal, invoiceTotal, managementTotal\]/);
  assert.doesNotMatch(app.slice(app.indexOf("const summaryText ="), app.indexOf("const downloadPdf =")), /internalProfit/);
  assert.doesNotMatch(app.slice(app.indexOf("const downloadPdf ="), app.indexOf("const summaryText =") > 0 && app.indexOf("const summaryText =") > app.indexOf("const downloadPdf =") ? app.indexOf("const summaryText =") : app.indexOf("className=\"internal-profit no-print\"")), /internalProfit/);
});
