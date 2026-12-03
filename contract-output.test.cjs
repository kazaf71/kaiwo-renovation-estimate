const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const source = fs.readFileSync("./contract-preview.jsx", "utf8");
const api = new Function(source.slice(0, source.indexOf("function SigningPreview")) +
  ";return {calculatePreviewPayments,buildContractDocument};");

test("customer outputs hide the internal final payment and only include signing by opt-in", () => {
  const { calculatePreviewPayments, buildContractDocument } = api();
  const stages = ["簽約", "進場", "木作", "安裝", "完工"].map((name, i) => ({id: String(i), name, percent: ""}));
  const overrides = {0: "5", 1: "35", 2: "25", 3: "30"};
  assert.equal(calculatePreviewPayments(100, stages, overrides).balance, 5);
  const contract = buildContractDocument({total: 100, totalLabel: "含稅總額", stages, overrides, customerName: "測試", now: new Date("2026-12-02T18:00:00Z")});
  assert.deepEqual(contract.clauses.map(line => Number(line.split("．")[0])), [2,4,6,7,8,9,10,11,12,13,14,15]);
  assert.deepEqual(contract.payments.map(row => row.slice(2)), [["5%","5"],["35%","35"],["25%","25"],["30%","30"]]);
  assert.equal(contract.signing, null);
  assert.equal(contract.date, "2026/12/03");
  const signing = buildContractDocument({total:100, includeSigning:true, includeRepresentative:false, customerName:"測試"}).signing;
  assert.equal(signing.owner[0][1], "測試");
  assert.ok(signing.owner.some(([label,value]) => label === "身分證字號" && value === ""));
  assert.ok(!signing.contractor.some(([label]) => label === "負責人姓名"));
  assert.ok(buildContractDocument({total:100, includeSigning:true, includeRepresentative:true}).signing.contractor.some(([label,value]) => label === "負責人姓名" && value === "蕭丞鍇"));
});
