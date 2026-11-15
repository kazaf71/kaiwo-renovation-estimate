const test = require("node:test");
const assert = require("node:assert/strict");
const { cleanNote, appendNote, noteLine } = require("./note-utils.js");
const fs = require("node:fs");

test("blank notes do not add output", () => {
  assert.equal(cleanNote("   "), "");
  assert.equal(noteLine("   "), "");
  assert.equal(appendNote("平釘天花板", "   "), "平釘天花板");
});

test("filled notes are trimmed and appended", () => {
  assert.equal(cleanNote("  現場確認高度  "), "現場確認高度");
  assert.equal(noteLine("  現場確認高度  "), "備註：現場確認高度");
  assert.equal(appendNote("平釘天花板", "  現場確認高度  "), "平釘天花板\n備註：現場確認高度");
});

test("offline app shell includes estimate helper scripts", () => {
  const serviceWorker = fs.readFileSync("./sw.js", "utf8");
  const index = fs.readFileSync("./index.html", "utf8");
  assert.match(serviceWorker, /kaiwo-estimate-v55/);
  assert.match(serviceWorker, /\/app\.jsx\?v=51/);
  assert.match(serviceWorker, /\/note-utils\.js\?v=15/);
  assert.match(serviceWorker, /\/editable-text-utils\.js\?v=2/);
  assert.match(serviceWorker, /\/unit-utils\.js\?v=2/);
  assert.match(serviceWorker, /\/item-enabled-utils\.js\?v=1/);
  assert.match(serviceWorker, /\/flooring-rows-utils\.js\?v=1/);
  assert.match(serviceWorker, /\/area-utils\.js\?v=2/);
  assert.match(serviceWorker, /\/estimate-display-utils\.js\?v=18/);
  assert.match(serviceWorker, /\/pdf-export-utils\.js\?v=7/);
  assert.match(index, /estimate-display-utils\.js\?v=18/);
  assert.match(index, /note-utils\.js\?v=15/);
  assert.match(index, /editable-text-utils\.js\?v=2/);
  assert.match(index, /unit-utils\.js\?v=2/);
  assert.match(index, /item-enabled-utils\.js\?v=1/);
  assert.match(index, /flooring-rows-utils\.js\?v=1/);
  assert.match(index, /area-utils\.js\?v=2/);
  assert.match(index, /pdf-export-utils\.js\?v=7/);
  assert.match(index, /app\.jsx\?v=51/);
});

test("estimate details provide shared desktop and mobile layouts", () => {
  const app = fs.readFileSync("./app.jsx", "utf8");
  assert.match(app, /estimate-detail-desktop hidden md:table/);
  assert.match(app, /estimate-detail-mobile md:hidden/);
});

test("home toolbar provides a confirmed one-click draft reset", () => {
  const app = fs.readFileSync("./app.jsx", "utf8");
  assert.match(app, /function clearDraft\(\)/);
  assert.match(app, /window\.confirm\([^)]*清空/);
  assert.match(app, /localStorage\.removeItem\(draftKey\)/);
  assert.match(app, /onClick=\{clearDraft\}>新增空白估價單（一鍵清空）/);
});

test("every trade offers a direct-price single item", () => {
  const app = fs.readFileSync("./app.jsx", "utf8");
  for (const functionName of [
    "addDirectCabinetItem",
    "addDirectWoodItem",
    "addDirectMasonryItem",
    "addDirectPlumbingItem",
    "addDirectPaintingItem",
    "addDirectAirConditioningItem"
  ]) {
    assert.match(app, new RegExp(`const ${functionName} =`), `missing ${functionName}`);
  }
  assert.match(app, /pricingMode:\s*"direct"/);
  assert.match(app, /新增地板單項（直接計價）/);
  assert.match(app, /新增保護單項（直接計價）/);
  assert.match(app, /清運單項（直接計價）/);
  assert.match(app, /const addCleanupItem =/);
  assert.match(app, /cleanupTotals\.map\(\(row\) =>/);
  assert.match(app, /新增清運單項（直接計價）/);
  assert.match(app, /新增單項（直接計價）/);
});

test("default woodwork catalog names the air-conditioner cover correctly", () => {
  const index = fs.readFileSync("./index.html", "utf8");
  assert.match(index, /"id": "acCover", "name": "冷氣帽蓋"/);
  assert.doesNotMatch(index, /冷氣個蓋/);
});
