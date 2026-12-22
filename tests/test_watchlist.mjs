import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';const require=createRequire(import.meta.url),w=require('../site/assets/watchlist.js');
const now=Date.parse('2026-10-24T16:00:00Z'),a={id:'bauzaar:a',merchant_id:'bauzaar',merchant:'A',title:'Crocchette adult 2 kg',brand:'Monge',variant:'2 kg',gtin:'4006381333931',weight_kg:2,price:20,available:true,checked_at:'2026-10-24T15:00:00Z'};
const b={...a,id:'webpet:b',merchant_id:'webpet',merchant:'B',price:18};
test('saved schema contains identity and target but no cached price, email or merchant URL',()=>{const rows=w.saveItem([],a,'18,00');assert.deepEqual(Object.keys(rows[0]),['id','identity','target_cents']);assert.equal(rows[0].target_cents,1800);assert.equal(w.saveItem(rows,a,'')[0].target_cents,null);assert.deepEqual(w.normalize(null),[]);});
test('targets reject non-positive, imprecise, overflow and malformed input',()=>{for(const v of ['-1','0','NaN','Infinity','1e2','1.234','100001','1,2,3'])assert.throws(()=>w.target(v));assert.equal(w.target('0.01'),1);assert.equal(w.target('100000'),10000000);});
test('best recent exact offer reaches inclusive pack-only target, preserving identity',()=>{const item=w.saveItem([],a,'18')[0],r=w.evaluate(item,{offers:[a,b]},now);assert.equal(r.state,'reached');assert.equal(r.price_cents,1800);assert.equal(r.shops,2);assert.equal(w.evaluate({...item,target_cents:1799},{offers:[a,b]},now).state,'above');assert.equal(w.fingerprint({...a,price:5}),item.identity);});
test('different recipe, pack, unknown identity, stale and unavailable offers never satisfy a target',()=>{const item=w.saveItem([],a,'19')[0];for(const patch of [{title:'Crocchette salmone 2 kg'},{weight_kg:4},{gtin:'changed'}])assert.equal(w.evaluate(item,{offers:[{...a,...patch},b]},now).state,'changed');for(const patch of [{weight_kg:4},{gtin:''},{available:false},{checked_at:'2026-10-20'},{checked_at:'2026-10-25'}])assert.equal(w.evaluate(item,{offers:[a,{...b,...patch}]},now).state,'above');assert.equal(w.evaluate(item,{offers:[]},now).state,'missing');assert.equal(w.evaluate(item,{offers:[{...a,available:false}]},now).state,'unavailable');});
test('same known brand spelling is stable and storage cap and duplicates are bounded',()=>{assert.equal(w.fingerprint({...a,brand:'MONGE'}),w.fingerprint(a));let rows=[];for(let i=0;i<50;i++)rows=w.saveItem(rows,{...a,id:'bauzaar:'+i},'');assert.throws(()=>w.saveItem(rows,{...a,id:'bauzaar:extra'},''));assert.equal(w.saveItem(rows,{...a,id:'bauzaar:0'},'10').length,50);assert.equal(w.normalize([...rows,...rows]).length,50);});

test('Amazon cannot set or satisfy a saved target',()=>{
 const amazon={...a,id:'amazon:fixture',merchant_id:'amazon',merchant:'Amazon',price:1};
 assert.throws(()=>w.saveItem([],amazon,'18'));
 assert.equal(w.evaluate({id:amazon.id,identity:w.fingerprint(amazon),target_cents:1800},{offers:[amazon]},now).state,'not_supported');
 const item=w.saveItem([],a,'18')[0];
 assert.equal(w.evaluate(item,{offers:[a,amazon]},now).state,'above');
 assert.equal(w.evaluate(item,{offers:[a,b,amazon]},now).state,'reached');
});
