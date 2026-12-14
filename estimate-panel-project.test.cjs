const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

test("fixed estimate panel shows the project name above the total", () => {
  const app = fs.readFileSync("./app.jsx", "utf8");
  assert.match(app, /<p className="mt-2 break-words text-2xl font-black text-coffee">\{projectName\.trim\(\) \|\| "尚未填寫案名"\}<\/p>[\s\S]*?<h2 className="mt-1 text-2xl font-normal text-coffee">\{finalTotalLabel\}<\/h2>/);
  assert.doesNotMatch(app, /案件：\{projectName/);
});

test("estimate sidebar reserves a separate desktop column and stacks on narrow screens", () => {
  const styles = fs.readFileSync("./styles.css", "utf8");
  assert.match(styles, /\.estimate-layout\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)\s+300px/);
  assert.match(styles, /\.estimate-layout\s*>\s*section\s*\{[^}]*min-width:\s*0/);
  assert.match(styles, /\.estimate-layout\s*>\s*aside\s*\{[^}]*min-width:\s*0;\s*position:\s*sticky/);
  assert.match(styles, /@media\s*\(max-width:\s*900px\)[\s\S]*?\.estimate-layout\s*\{\s*grid-template-columns:\s*minmax\(0,\s*1fr\)\s*;\s*\}/);
});
