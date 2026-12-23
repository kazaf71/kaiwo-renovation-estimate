const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const app = fs.readFileSync('app.jsx', 'utf8');

test('cleaning is available before custom trades with independent draft and markup', () => {
  assert.match(app, /"清運廢棄物工程", "清潔工程", "自訂工程"/);
  assert.match(app, /useDraftState\("cleaningRows", \[\]\)/);
  assert.match(app, /applyTradeMarkup\(cleaningBaseTotals, "cleaning"\)/);
  assert.match(app, /grandTotal = \[demolitionTotal, cleaningTotal,/);
  assert.match(app, /trade:"清潔工程"/);
  assert.match(app, /exportInquiry\(format, "清潔工程", cleaningTotals\)/);
});
