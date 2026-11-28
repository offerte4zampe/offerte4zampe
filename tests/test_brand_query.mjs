import test from 'node:test';import assert from 'node:assert/strict';import worker from '../worker/index.mjs';
for(const query of ['?brand=Marca','?brand=Marca&q=pollo'])test('brand query views retain user filters and are noindex: '+query,async()=>{
 let seen;const env={ASSETS:{fetch:async req=>{seen=req.url;return new Response('results',{headers:{'Content-Type':'text/html','ETag':'exact'}})}}};
 const url='https://offerte4zampe.it/confronta-cibo'+query,response=await worker.fetch(new Request(url),env,{});
 assert.equal(response.headers.get('X-Robots-Tag'),'noindex, follow');assert.equal(response.headers.get('ETag'),'exact');assert.equal(seen,url);assert.equal(await response.text(),'results');
});
