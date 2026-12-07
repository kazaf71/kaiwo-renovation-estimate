const test=require('node:test');
const assert=require('node:assert/strict');
const {quarterFootQuantity,linkedPaintQuantity,cabinetBillableQuantity}=require('./estimate-display-utils.js');
test('quarter feet always round upward, keeping exact boundaries',()=>{
 for(const [a,b] of [[1.15,1.25],[1.85,2],[1.55,1.75],[1.25,1.25],[0,0],[4.95,5]]) assert.equal(quarterFootQuantity(a,'feet'),b);
 assert.equal(quarterFootQuantity(150,'cm'),5);
 assert.equal(quarterFootQuantity(151.5,'cm'),5);
 assert.equal(quarterFootQuantity('','cm'),'');
});
test('linked paint follows quantity and unit without changing price or notes',()=>{
 const paint={sourceWoodId:'w',followWoodQuantity:true,qty:2,unit:'尺',actualUnitPrice:'300',note:'keep'};
 assert.deepEqual(linkedPaintQuantity(paint,[{id:'w',qty:5,unit:'尺'}]),{...paint,qty:5});
 assert.equal(linkedPaintQuantity({...paint,followWoodQuantity:false},[{id:'w',qty:5}]).qty,2);
 assert.equal(linkedPaintQuantity({...paint,followWoodQuantity:undefined},[{id:'w',qty:5}]).qty,2);
 assert.equal(linkedPaintQuantity(paint,[]).qty,2);
});
test('new cabinet measurement modes bypass legacy width multiplication',()=>{
 assert.equal(cabinetBillableQuantity({lengthMode:'cm',qty:5,widthCm:150}),5);
 assert.equal(cabinetBillableQuantity({widthCm:150,qty:1}),150/30.3);
});
