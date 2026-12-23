const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const app = fs.readFileSync('app.jsx', 'utf8');

test('demolition is a built-in editable trade with its own draft and markup', () => {
  assert.match(app, /useDraftState\("demolitionRows", \[\]\)/);
  assert.match(app, /applyTradeMarkup\(demolitionBaseTotals, "demolition"\)/);
  assert.match(app, /case "拆除工程": return addDemolition\(area\)/);
  assert.match(app, /<Card title="拆除工程"/);
});

test('demolition participates in totals, inquiry and customer output', () => {
  assert.match(app, /grandTotal = \[demolitionTotal,/);
  assert.match(app, /exportInquiry\(format, "拆除工程", demolitionTotals\)/);
  assert.match(app, /trade:"拆除工程"/);
  assert.match(app, /\["拆除工程", demolitionTotals\]/);
});
