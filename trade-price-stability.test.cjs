const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const {applyRoundedMarkup} = require("./estimate-display-utils.js");
const {updateStoredTradeRows, enabledSubtotal} = require("./item-enabled-utils.js");
const {updateFloorRow} = require("./flooring-rows-utils.js");
const {updateProtectionRow} = require("./area-utils.js");

test("editing custom notes never writes marked prices back to stored rows", () => {
  let trades = [{id:"custom", rows:[{id:"row", qty:3.5, price:600, enabled:true, note:""}]}];
  for (const note of ["施", "施工", "施工備註", ""]) {
    const marked = applyRoundedMarkup({...trades[0].rows[0], subtotal:{low:2100, high:2100}}, 1.24);
    assert.equal(marked.price, 740);
    trades = updateStoredTradeRows(trades, "custom", rows => rows.map(row => ({...row, note})));
    assert.equal(trades[0].rows[0].price, 600);
    assert.equal(trades[0].rows[0].basePrice, undefined);
    assert.equal(applyRoundedMarkup({...trades[0].rows[0], subtotal:{low:2100, high:2100}}, 1.24).subtotal.high, 2590);
  }
});

test("trade row edits preserve original unit prices and disabled amounts", () => {
  for (const update of [updateFloorRow, updateProtectionRow]) {
    let rows = [{id:"row", qty:3.5, actualUnitPrice:"600", enabled:true}];
    for (const patch of [{note:"施工"}, {note:"施工備註"}, {enabled:false}, {enabled:true}]) {
      rows = update(rows, "row", patch);
      assert.equal(rows[0].actualUnitPrice, "600");
      const marked = applyRoundedMarkup({...rows[0], subtotal:{low:2100, high:2100}}, 1.15);
      assert.equal(marked.actualUnitPrice, "690");
      assert.equal(enabledSubtotal(rows[0], marked.subtotal, {low:0, high:0}).high, rows[0].enabled ? 2415 : 0);
    }
  }
});

test("custom editor uses stored rows rather than marked display rows for edits", () => {
  const app = fs.readFileSync("app.jsx", "utf8");
  assert.match(app, /setCustomTrades\(trades => updateStoredTradeRows\(trades, id, update\)\)/);
  assert.match(app, /const patchRow = patch => updateCustomRows\(trade.id, rows => rows.map/);
  assert.doesNotMatch(app, /updateCustomTrade\(trade.id, \{rows:trade.rows/);
});

test("every standard trade routes notes to its original row updater", () => {
  const app = fs.readFileSync("app.jsx", "utf8");
  for (const updater of ["updateCleaning", "updateDemolition", "updateCabinet", "updateWood", "updateFloor",
    "updateMasonry", "updateProtection", "updateCleanup", "updatePlumbingExtra", "updatePaintingExtra", "updateAirConditioning"]) {
    assert.ok(app.includes(`note => ${updater}(row.id, {note})`), updater);
  }
});
