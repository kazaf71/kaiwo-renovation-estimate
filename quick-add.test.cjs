const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

test("active trade shows a fixed add control limited to selected areas", () => {
  const app = fs.readFileSync("./app.jsx", "utf8");

  assert.match(app, /aria-label="新增項目的施工區域"/);
  assert.match(app, /quickAddTrades\.some\(\(\[title\]\) => title === activeSection\)[\s\S]*?fixed inset-x-0 bottom-0/);
  assert.doesNotMatch(app, /aria-label="新增項目的工種"/);
  assert.match(app, /<option value="全室">全室<\/option>[\s\S]*?selectedAreas\.filter\(\(area\) => area !== "全室"\)/);
  assert.match(app, /quickAddArea === "全室" \|\| selectedAreas\.includes\(quickAddArea\)[\s\S]*?selectedAreas\[0\] \|\| "全室"/);
  assert.doesNotMatch(app, /disabled=\{selectedAreas\.length === 0\}/);
  assert.match(app, /const area = quickAddArea === "全室" \|\| selectedAreas\.includes\(quickAddArea\) \? quickAddArea : selectedAreas\[0\] \|\| "全室"/);
  assert.match(app, /includeWhole = true/);
  assert.match(app, /addEventListener\("scroll", syncAreaToViewport/);
  assert.match(app, /selectedAreas\.includes\(element\.dataset\.quickAddArea\)/);
  assert.match(app, /data-quick-add-area=\{row\.area\}/);
  assert.match(app, /data-quick-add-area=\{area\}/);
  assert.match(app, /switch \(activeSection\)/);
  assert.match(app, /新增項目/);
  assert.match(app, /focusNewItem\(rowId\)/);
  for (const section of [
    "櫃體工程估價", "木作工程估價", "地板工程", "土水工程估價", "保護工程",
    "清運廢棄物工程", "水電工程估價", "油漆工程估價", "空調工程估價", "自訂工程"
  ]) {
    assert.ok(app.includes(`case "${section}"`), `quick-add should support ${section}`);
  }
});
