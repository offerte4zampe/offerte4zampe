// Render actual canonical Worker pages; no external merchants or production requests.
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import worker from '../worker/index.mjs';
import {canonicalProduct} from '../worker/canonical-product.mjs';
const root=path.resolve(import.meta.dirname,'../site');
const selection=JSON.parse(await fs.readFile(path.resolve(import.meta.dirname,'../automation/amazon-sitestripe-selection.json')));
const registry=JSON.parse(await fs.readFile(path.join(root,'data/amazon-links.json')));
const now=Date.now();
const output=path.resolve('browser-reports/sitestripe');await fs.mkdir(output,{recursive:true});
const env={PRICE_TRACKING_ENABLED:'false',AMAZON_LINKS_ENABLED:'true',ASSETS:{fetch:async req=>{
 let name=decodeURIComponent(new URL(req.url).pathname);if(name==='/')name='/index.html';if(name==='/prodotto')name='/prodotto.html';
 let file=path.resolve(root,'.'+name);if(!path.extname(file))file+='.html';if(!file.startsWith(root+path.sep))return new Response(null,{status:403});
 try{const bytes=await fs.readFile(file);const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp'};return new Response(req.method==='HEAD'?null:bytes,{headers:{'Content-Type':types[path.extname(file)]||'application/octet-stream'}})}catch{return new Response(null,{status:404})}
}}};
function shardPath(route){
 const slug=route.slice('/prodotto/'.length);
 const prefix=createHash('sha256').update(slug).digest('hex').slice(0,2);
 return '/data/canonical-products/'+prefix+'.json';
}
const proven=new Map();
for(const product of selection.products.filter(p=>p.publication_ready)){
 const rows=registry.links.filter(row=>product.offer_ids.includes(row.offer_id)&&row.sitestripe_url===product.sitestripe_url);
 assert(rows.length,'Approved selection needs recorded evidence: '+product.selection_number);
 proven.set(new URL(product.url).pathname,rows);
}
assert(proven.size,'A positive SiteStripe fixture is mandatory');

async function expectedCurrentLink(route){
 const rows=proven.get(route);
 if(!rows)return null;
 const shard=JSON.parse(await fs.readFile(path.join(root,shardPath(route))));
 const current=shard[route.slice('/prodotto/'.length)];
 const normalize=value=>String(value??'').trim().toLocaleLowerCase('it');
 return rows.find(row=>{
  const checked=Date.parse(row.checked_at+'T00:00:00Z');
  return Number.isFinite(checked)&&checked<=now&&now-checked<=30*86400000&&
   current?.offers.some(offer=>offer.id===row.offer_id&&['brand','title','variant','gtin'].every(key=>normalize(row[key])===normalize(offer[key])));
 })?.sitestripe_url??null;
}

function replayProof(request,route,row){
 // Replay the original identity at its recorded date. The fixture exists only
 // in the localhost asset adapter and cannot extend publication eligibility.
 const slug=route.slice('/prodotto/'.length);
 const offer={id:row.offer_id,title:row.title,brand:row.brand,variant:row.variant,gtin:row.gtin};
 const product={id:slug,slug,name:row.title,brand:row.brand,format:row.variant,offers:[offer]};
 const assets={fetch:req=>new URL(req.url).pathname===shardPath(route)
  ?Promise.resolve(Response.json({[slug]:product}))
  :env.ASSETS.fetch(req)};
 return canonicalProduct(request,{...env,ASSETS:assets},Date.parse(row.checked_at+'T12:00:00Z'));
}

const server=http.createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://127.0.0.1:'+server.address().port);
  const request=new Request(url);
  const row=proven.get(url.pathname)?.[0];
  const response=row&&url.searchParams.get('proof')==='recorded'
   ?await replayProof(request,url.pathname,row)
   :await worker.fetch(request,env,{waitUntil(){}});
  res.writeHead(response.status,Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
 }catch(error){res.writeHead(500);res.end(String(error));}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
let browser;const results=[];
try{
 const driver=path.join(process.env.PUPPETEER_ROOT,'node_modules/puppeteer-core');const pkg=JSON.parse(await fs.readFile(path.join(driver,'package.json')));const {default:puppeteer}=await import(pathToFileURL(path.join(driver,pkg.main)));
 browser=await puppeteer.launch({headless:true,executablePath:process.env.CHROME_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 for(const viewport of [{width:393,height:852,isMobile:true},{width:1365,height:900}]){
  const page=await browser.newPage();await page.setViewport(viewport);const errors=[];page.on('pageerror',e=>errors.push(String(e)));await page.setRequestInterception(true);page.on('request',r=>r.url().startsWith(origin)?r.continue():r.abort());
  for(const product of selection.products){
   const route=new URL(product.url).pathname;
   const cases=[{mode:'current',requestPath:route,expected:await expectedCurrentLink(route)}];
   if(proven.has(route))cases.push({mode:'recorded',requestPath:route+'?proof=recorded',expected:product.sitestripe_url});
   for(const {mode,requestPath,expected} of cases){
    const response=await page.goto(origin+requestPath,{waitUntil:'networkidle0'});assert.equal(response.status(),200,requestPath);
    const actual=await page.$$eval('[data-amazon-verified] a',nodes=>nodes.map(a=>({url:a.href,rel:a.rel,label:a.textContent,tracking:a.dataset.amazonAffiliate})));
    if(expected){
     assert.equal(actual.length,1);assert.equal(actual[0].url,expected);assert.match(actual[0].rel,/sponsored/);assert.equal(actual[0].tracking,'verified');assert.match(actual[0].label,/Verifica prezzo/);
     assert(await page.$eval('[data-amazon-verified]',e=>e.textContent.includes('In qualità di Affiliato Amazon')));
     assert.equal(await page.$eval('main',e=>!!e.querySelector('[data-history-offer]')),false);
     await page.screenshot({path:path.join(output,mode+'-'+product.selection_number+'-'+viewport.width+'.png'),fullPage:true});
    }else assert.equal(actual.length,0,'Expired, changed or excluded selection '+product.selection_number);
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);assert(overflow<=1,'Overflow '+requestPath);
    results.push({number:product.selection_number,mode,width:viewport.width,status:response.status(),amazon:actual.length,overflow});
   }
  }
  assert.deepEqual(errors,[]);await page.close();
 }
 await fs.writeFile(path.join(output,'results.json'),JSON.stringify({scope:'local actual Worker, no external merchant navigation',results},null,2));console.log(JSON.stringify({pages:results.length,approved:selection.products.filter(p=>p.publication_ready).length,passed:true}));
}finally{await browser?.close();await new Promise(r=>server.close(r))}
