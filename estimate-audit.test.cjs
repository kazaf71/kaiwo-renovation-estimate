const test = require("node:test");
const assert = require("node:assert/strict");
const {auditEstimate, auditNumberOrder} = require("./estimate-audit.js");

const row = (id, patch = {}) => ({id, tradeKey:"水電工程", area:"全室", name:"插座安裝",
  qty:2, unit:"只", price:920, subtotal:{low:1840, high:1840}, ...patch});

test("detect exact duplicates, distinguish other spaces and ignore disabled rows", () => {
  const issues = auditEstimate([row("a"), row("b", {name:" 插座安裝 "}),
    row("c", {area:"客廳"}), row("d", {enabled:false})]);
  assert.deepEqual(issues.map(issue => issue.kind), ["duplicate", "similar"]);
  assert.deepEqual(issues[0].rows.map(item => item.id), ["a","b"]);
});
test("detect missing and inconsistent amounts without flagging rounding", () => {
  const issues = auditEstimate([row("a", {price:""}), row("b", {subtotal:{low:100,high:100}}),
    row("c", {name:"其他", qty:1.333, price:10, subtotal:{low:13,high:13}})]);
  assert.deepEqual(issues.map(issue => issue.kind), ["missing","amount"]);
});
test("detect noncontiguous spaces within a trade", () => {
  assert.equal(auditNumberOrder([{trade:"水電", areas:[{area:"全室"},{area:"客廳"},{area:"全室"}]}]).length, 1);
  assert.equal(auditNumberOrder([{trade:"水電", areas:[{area:"全室"},{area:"客廳"}]}]).length, 0);
});
