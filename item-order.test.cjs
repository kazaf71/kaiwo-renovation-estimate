const test = require('node:test');
const assert = require('node:assert/strict');
const {sortEstimateRowsByArea, groupEstimateRowsByTradeAndArea} = require('./estimate-display-utils.js');
const areas = ['客廳', '主臥室', '次臥室1'];
const rows = [
  {area:areas[0], name:'平釘天花板油漆'}, {area:areas[0], name:'冷氣背樑油漆'},
  {area:areas[1], name:'冷氣背樑油漆'}, {area:areas[1], name:'平釘天花板油漆'},
  {area:areas[2], name:'平釘天花板油漆'}, {area:areas[2], name:'冷氣背樑油漆'}
].map((row,i)=>({...row, id:i, qty:i+1, subtotal:{low:100,high:100}, note:String(i)}));
test('matching items share area order without changing data or input arrays',()=>{
  const before = JSON.stringify(rows);
  assert.deepEqual(sortEstimateRowsByArea(rows, areas).map(row=>row.id), [0,1,3,2,4,5]);
  assert.equal(JSON.stringify(rows), before);
});
test('all trades and priced-only estimates use the inquiry reference order',()=>{
  for(const trade of ['櫃體工程','木作工程','地板工程','土水工程','保護工程','清運廢棄物工程','水電工程','油漆工程','空調工程','自訂工程']) {
    const reference = rows.map(row=>({...row,trade}));
    const priced = reference.filter(row=>row.id!==0);
    const groups = groupEstimateRowsByTradeAndArea(priced, [trade], areas, reference);
    assert.deepEqual(groups[0].areas[1].rows.map(row=>row.id), [3,2]);
    assert.equal(groups[0].subtotal.low,500);
  }
});
test('duplicates stay separate and missing items are not invented',()=>{
  const actual = sortEstimateRowsByArea([...rows, {...rows[3],id:6}],areas);
  assert.equal(actual.length,7);
  assert.deepEqual(actual.filter(row=>row.area===areas[1]).map(row=>row.id),[3,6,2]);
});
