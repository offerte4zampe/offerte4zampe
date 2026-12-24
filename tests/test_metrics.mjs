import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker/index.mjs';
const env={ASSETS:{fetch:async()=>new Response('asset')}};
const req=(body,origin='https://offerte4zampe.it')=>new Request('https://offerte4zampe.it/api/metrics',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(body)});
test('assets are delegated without logging',async()=>{assert.equal(await (await worker.fetch(new Request('https://offerte4zampe.it/'),env)).text(),'asset')});
test('foreign origin, invalid events and oversized input rejected',async()=>{assert.equal((await worker.fetch(req({event:'page_view',page:'home'},'https://evil.example'),env)).status,403);assert.equal((await worker.fetch(req({event:'free text',page:'home'}),env)).status,400);assert.equal((await worker.fetch(req({event:'page_view',page:'home',extra:'x'.repeat(600)}),env)).status,413)});
test('only allowlisted fields are logged, even with private input',async()=>{const old=console.log;let logged;console.log=x=>{logged=x};try{assert.equal((await worker.fetch(req({event:'merchant_click',page:'catalog',merchant:'Bauzaar',query:'private search',ip:'secret',url:'secret'}),env)).status,204);assert.deepEqual(logged,{type:'usage',event:'merchant_click',page:'catalog',merchant:'Bauzaar'})}finally{console.log=old}});

import vm from 'node:vm';
import fs from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),trade=require('../site/assets/trade.js');
test('browser click listener counts approved tracking links only after consent',()=>{
 for(const consent of ['yes','no']){
  const callbacks={},events=[];
  const context={URL,window:{O4ZTrade:trade},location:{pathname:'/confronta-cibo'},navigator:{},localStorage:{getItem:()=>consent},document:{head:{appendChild(){}},createElement:()=>({}),querySelector:()=>null,addEventListener:(name,cb)=>{callbacks[name]=cb}},fetch:(url,options)=>{events.push(JSON.parse(options.body));return Promise.resolve({})},clearTimeout(){},setTimeout(){}};
  vm.runInNewContext(fs.readFileSync(new URL('../site/assets/metrics.js',import.meta.url),'utf8'),context);
  callbacks.click({target:{closest:tag=>tag==='a'?{href:'https://tc.tradetracker.net/?c=16143&a=518044&u=private-query'}:null}});
  assert.equal(events.filter(e=>e.event==='merchant_click').length,consent==='yes'?1:0);
  if(consent==='yes')assert.deepEqual(JSON.parse(JSON.stringify(events.at(-1))),{event:'merchant_click',page:'catalog',merchant:'Bauzaar',product:'confronta-cibo'});
 }
});

test('Amazon product clicks are minimised, consent gated and honour privacy signals',async()=>{
 for(const [consent,privacy,expected] of [['yes',{},1],['no',{},0],['yes',{globalPrivacyControl:true},0],['yes',{doNotTrack:'1'},0]]){
  const callbacks={},events=[];
  const context={URL,window:{O4ZTrade:trade},location:{pathname:'/prodotto'},navigator:privacy,localStorage:{getItem:()=>consent},document:{head:{appendChild(){}},createElement:()=>({}),querySelector:s=>s==='[data-product-page], [data-canonical-product]'?{}:null,addEventListener:(name,cb)=>{callbacks[name]=cb}},fetch:(url,options)=>{events.push(JSON.parse(options.body));return Promise.resolve({})},clearTimeout(){},setTimeout(){}};
  vm.runInNewContext(fs.readFileSync(new URL('../site/assets/metrics.js',import.meta.url),'utf8'),context);
  callbacks.click({target:{closest:tag=>tag==='a'?{href:'https://link.amazon/B0cNP6c1L',dataset:{amazonAffiliate:'verified'}}:null}});
  const clicks=events.filter(e=>e.event==='merchant_click');
  assert.equal(clicks.length,expected);
  if(expected){
   assert.deepEqual(JSON.parse(JSON.stringify(clicks[0])),{event:'merchant_click',page:'product',merchant:'Amazon',product:'prodotto'});
   let logged;const old=console.log;console.log=x=>{logged=x};
   try{assert.equal((await worker.fetch(req({...clicks[0],url:'private',asin:'private',query:'private'}),env)).status,204);assert.deepEqual(logged,{type:'usage',event:'merchant_click',page:'product',merchant:'Amazon'})}finally{console.log=old}
  }
 }
});

test('consent cookie mirrors opt-in, revocation and privacy signals; /go avoids duplicate events',()=>{
 for(const privacy of [{},{globalPrivacyControl:true},{doNotTrack:'1'}]){
  const callbacks={},events=[],button={setAttribute(){}},paragraph={append(){}},footer={append(){}},doc={head:{appendChild(){}},querySelector:s=>s==='footer .wrap'?footer:null,createElement:t=>t==='button'?button:paragraph,addEventListener:(n,cb)=>callbacks[n]=cb};
  const context={URL,window:{O4ZTrade:trade},location:{pathname:'/prodotto',href:'https://offerte4zampe.it/prodotto'},navigator:privacy,document:doc,localStorage:{getItem:()=> 'no',setItem(){}},fetch:(url,opt)=>{events.push(JSON.parse(opt.body));return Promise.resolve({})},clearTimeout(){},setTimeout(){}};
  vm.runInNewContext(fs.readFileSync(new URL('../site/assets/metrics.js',import.meta.url),'utf8'),context);
  assert.match(doc.cookie,/statistics=no;/);button.onclick();assert.match(doc.cookie,privacy.globalPrivacyControl||privacy.doNotTrack?/statistics=no;/:/statistics=yes;/);
  callbacks.click({target:{closest:tag=>tag==='a'?{href:'https://offerte4zampe.it/go/a%3A1?from=product'}:null}});assert.equal(events.filter(e=>e.event==='merchant_click').length,0);
  button.onclick();assert.match(doc.cookie,/statistics=no;/);
 }
});

test('demand selection is measured only for marked internal products after consent',async()=>{
 for(const [consent,privacy,href,marked,expected] of [
  ['yes',{},'https://offerte4zampe.it/prodotto/canonical-product',true,1],
  ['no',{},'https://offerte4zampe.it/prodotto/canonical-product',true,0],
  ['yes',{globalPrivacyControl:true},'https://offerte4zampe.it/prodotto/canonical-product',true,0],
  ['yes',{doNotTrack:'1'},'https://offerte4zampe.it/prodotto/canonical-product',true,0],
  ['yes',{},'https://example.com/prodotto/canonical-product',true,0],
  ['yes',{},'https://offerte4zampe.it/prodotto/canonical-product',false,0],
 ]){
  const callbacks={},events=[];
  const context={URL,window:{O4ZTrade:trade},location:{pathname:'/',href:'https://offerte4zampe.it/',origin:'https://offerte4zampe.it'},navigator:privacy,localStorage:{getItem:()=>consent},document:{head:{appendChild(){}},createElement:()=>({}),querySelector:()=>null,addEventListener:(n,cb)=>callbacks[n]=cb},fetch:(url,opt)=>{events.push(JSON.parse(opt.body));return Promise.resolve({})},clearTimeout(){},setTimeout(){}};
  vm.runInNewContext(fs.readFileSync(new URL('../site/assets/metrics.js',import.meta.url),'utf8'),context);
  callbacks.click({target:{closest:tag=>tag==='a'?{href,dataset:marked?{demandChoice:'product'}:{}}:null}});
  const selections=events.filter(e=>e.event==='demand_select');assert.equal(selections.length,expected);
  assert.equal(events.filter(e=>e.event==='merchant_click').length,0);
  if(expected){
   assert.deepEqual(JSON.parse(JSON.stringify(selections[0])),{event:'demand_select',page:'home',product:''});
   const old=console.log;let logged;console.log=x=>logged=x;
   try{assert.equal((await worker.fetch(req({...selections[0],url:href,query:'private'}),env)).status,204);assert.deepEqual(logged,{type:'usage',event:'demand_select',page:'home'})}finally{console.log=old}
  }
 }
});

test('canonical product clicks use GA4 link dimensions without duplicating Worker metrics',()=>{
 const href='https://offerte4zampe.it/go/bauzaar%3A1?from=product';
 const dataset={merchantPosition:'product_offer_list',merchantHost:'www.bauzaar.it'};
 const cases=[
  {expected:1},
  {type:'auxclick',button:1,expected:1},
  {type:'auxclick',button:2,expected:0},
  {defaultPrevented:true,expected:0},
  {consent:'no',expected:0},
  {privacy:{globalPrivacyControl:true},expected:0},
  {privacy:{doNotTrack:'1'},expected:0},
  {url:href.replace('offerte4zampe.it','outside.test'),expected:0},
  {url:href.replace('from=product','from=home'),expected:0},
  {data:{},expected:0},
  {url:'https://www.amazon.it/dp/B000ABC123?tag=fixture-21',data:{amazonAffiliate:'verified'},amazon:true,expected:1},
  {url:'https://www.amazon.it/dp/B000ABC123?tag=fixture-21',data:{},expected:0},
 ];
 for(const {expected,consent='yes',privacy={},type='click',button=0,defaultPrevented=false,url=href,data=dataset,amazon=false} of cases){
  const callbacks={},requests=[],window={};
  const location={pathname:'/prodotto/canonical-product',origin:'https://offerte4zampe.it',href:'https://offerte4zampe.it/prodotto/canonical-product'};
  const document={head:{appendChild(){}},querySelector:selector=>selector.includes('[data-canonical-product]')?{}:null,createElement:()=>({}),addEventListener:(name,cb)=>{callbacks[name]=cb}};
  vm.runInNewContext(fs.readFileSync(new URL('../site/assets/metrics.js',import.meta.url),'utf8'),{
   URL,window,location,document,navigator:privacy,localStorage:{getItem:()=>consent},
   fetch:(path,options)=>{requests.push(JSON.parse(options.body));return Promise.resolve()}
  });
  callbacks[type]({type,button,defaultPrevented,target:{closest:tag=>tag==='a'?{href:url,dataset:data}:null}});
  const clicks=(window.dataLayer||[]).filter(event=>event[1]==='product_merchant_click');
  assert.equal(clicks.length,expected);
  if(expected)assert.deepEqual({...clicks[0][2]},amazon
   ?{link_id:'product_amazon_offer',link_domain:'www.amazon.it'}
   :{link_id:'product_offer_list',link_domain:'www.bauzaar.it'});
  assert.equal(requests.filter(event=>event.event==='merchant_click').length,0);
 }
});

// Run the consent and GA4-specific regression checks with the existing metrics CI suite.
await import('./check_ga4_consent.mjs');
