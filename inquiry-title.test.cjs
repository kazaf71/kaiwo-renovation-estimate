const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

test("inquiry export title includes date, location, project, and trade", () => {
  const app = fs.readFileSync("./app.jsx", "utf8");
  assert.match(app, /function inquiryRegion\(location\)/);
  assert.match(app, /function inquiryTitle\(\{date, location, projectName, tradeName\}\)/);
  assert.match(app, /return `\$\{day\}｜\$\{inquiryRegion\(location\)\}｜\$\{String\(projectName \|\| "未填案名"\)\.trim\(\)\}｜\$\{tradeName\}詢價表`/);
  assert.match(app, /inquiryTitle\(\{date: new Date\(\), location: projectLocation, projectName, tradeName\}\)/);
});

test("inquiry preview shows the four requested identifiers above its table", () => {
  const preview = fs.readFileSync("./inquiry-preview.html", "utf8");
  assert.match(preview, /2026\/12\/14｜三重｜公園66｜木作工程詢價表/);
  assert.match(preview, /楷沃室內裝修有限公司[\s\S]*?詢價表[\s\S]*?<table/);
});
