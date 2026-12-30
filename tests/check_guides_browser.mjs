import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {execFileSync} from 'node:child_process';

export async function checkGuides(page, origin) {
  await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
  const homePayload=await page.evaluate(async()=>fetch('/data/home.json').then(r=>r.json()));
  const demandClock=await page.evaluate(()=>Date.now());
  const expectedDemand=demandClock>=Date.parse(homePayload.demand_evidence?.checked_at)&&demandClock<Date.parse(homePayload.demand_evidence?.expires_at)?(homePayload.demand_picks||[]).filter(o=>Number.isFinite(Date.parse(o.checked_at))&&demandClock-Date.parse(o.checked_at)<=12*3600000&&demandClock-Date.parse(o.checked_at)>=-300000&&demandClock<Date.parse(o.demand_valid_until)):[];
  if(expectedDemand.length){
    await page.waitForSelector('#home-demand .home-deal');
    const choices=await page.$$eval('#home-demand .product-title-link',rows=>rows.map(a=>new URL(a.href).pathname));
    assert.deepEqual(choices,expectedDemand.map(o=>'/prodotto/'+o.product_slug));
    assert.equal(await page.$$eval('#home-demand [data-demand-choice]',rows=>rows.length),expectedDemand.length*2);
    const ctas=await page.$$eval('#home-demand .btn.secondary',rows=>rows.map(a=>a.textContent));
    assert.deepEqual(ctas,expectedDemand.map(o=>o.canonical_shop_count>=2?'Confronta '+o.canonical_shop_count+' negozi →':'Vedi prezzo e negozio →'));
    const shopButtons=await page.$$eval('#home-demand [data-demand-merchant]',rows=>rows.map(a=>({path:new URL(a.href).pathname,from:new URL(a.href).searchParams.get('from'),target:a.target,rel:a.rel})));
    assert.equal(shopButtons.length,expectedDemand.length);
    for(let i=0;i<shopButtons.length;i++){const a=shopButtons[i];assert.equal(decodeURIComponent(a.path.slice(4)),expectedDemand[i].id);assert.equal(a.from,'home');assert.equal(a.target,'_blank');for(const rel of ['sponsored','nofollow','noopener','noreferrer'])assert(a.rel.split(' ').includes(rel))}
    assert(await page.evaluate(()=>Boolean(document.querySelector('#prodotti-cercati').compareDocumentPosition(document.querySelector('.social-follow-section'))&Node.DOCUMENT_POSITION_FOLLOWING)));
    assert(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth<=1),'Demand selection causes overflow');
    for(const clock of [Date.parse(homePayload.demand_evidence.expires_at)+1,Math.min(...expectedDemand.map(o=>Date.parse(o.demand_valid_until)))+1]){
      await page.evaluate(clock=>{const previous=Date.now;try{Date.now=()=>clock;document.dispatchEvent(new Event('visibilitychange'))}finally{Date.now=previous}},clock);
      assert.equal(await page.$('#prodotti-cercati'),null,'Expired or stale selection must disappear in an already open tab');
      await page.reload({waitUntil:'domcontentloaded'});await page.waitForSelector('#home-demand .product-title-link');
    }
    await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded'}),page.click('#home-demand .product-title-link')]);
    assert.equal(new URL(page.url()).pathname,choices[0]);
    assert(await page.$('[data-canonical-product]'));
  }
  const canonicalRoutes=new Set(JSON.parse(await fs.readFile(new URL('../site/data/canonical-route-list.json',import.meta.url),'utf8')));
  for (const slug of ['crocchette-cani','crocchette-gatti','lettiere-gatti']) {
    await page.goto(origin+'/', {waitUntil:'domcontentloaded'});
    const shortcut='.popular-searches a[href="/'+slug+'"]';
    await page.waitForSelector(shortcut,{visible:true});
    await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded'}),page.tap(shortcut)]);
    assert.equal(new URL(page.url()).pathname,'/'+slug);
    const links=await page.$$eval('[aria-labelledby="confronta-formati"] a',nodes=>nodes.map(a=>new URL(a.href).pathname));
    assert(links.length<=6);
    for (const link of links) assert(link.startsWith('/prodotto/')&&canonicalRoutes.has(link.slice('/prodotto/'.length)));
    if(links.length){
      await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded'}),page.tap('[aria-labelledby="confronta-formati"] a')]);
      assert.equal(new URL(page.url()).pathname,links[0]);
      assert(await page.$('[data-canonical-product]'));
    }
    assert(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth<=1),'Category path causes overflow');
  }
  for (const slug of ['costo-crocchette-cane', 'confrontare-prezzi-lettiere', 'prezzo-confezione-o-prezzo-kg', 'spedizione-gratuita-conviene', 'leggere-storico-prezzi', 'stesso-prodotto-formato-gtin']) {
    await page.goto(origin+'/'+slug+'.html', {waitUntil:'domcontentloaded'});
    assert.equal(await page.$$eval('main h1', es=>es.length),1);
    const rules=JSON.parse(await fs.readFile(new URL('../site/data/shipping-rules.json',import.meta.url),'utf8'));
    const generated=await page.$eval('time[datetime]',e=>e.getAttribute('datetime'));
    const validShipping=slug==='spedizione-gratuita-conviene'?JSON.parse(execFileSync('python',[
      '-c','import json,sys; from automation.build_savings_guides import verified_shipping_rules, shipping_instant; print(json.dumps([mid for mid,_,_ in verified_shipping_rules(json.loads(sys.stdin.read()), shipping_instant(sys.argv[1]))]))',
      generated,
    ],{input:JSON.stringify(rules),encoding:'utf8',cwd:new URL('../',import.meta.url)})):null;
    const expiredShipping=validShipping!==null&&validShipping.length===0;
    const caption=await page.$('.guide-table table caption');
    const links=await page.$$eval('.guide-table a',es=>es.map(e=>e.href));
    if(expiredShipping){
      assert.equal(caption,null,'Expired shipping conditions must not be shown as verified');
      assert.equal(links.length,0);
      assert(await page.$eval('main',e=>e.textContent.includes('Nessuna regola di spedizione con verifica e scadenza valide')));
    }else{
      assert(caption,slug+' needs a caption');
      assert(links.length>0,slug+' table needs source links');
    }
    if(validShipping!==null){
      const visible=await page.$$eval('.guide-table tr[data-shipping-merchant]',rows=>rows.map(row=>row.dataset.shippingMerchant));
      assert.deepEqual(visible.sort(),validShipping.sort(),'Guide must show exactly the shops with current verified rules');
      assert(await page.$eval('main',e=>e.textContent.includes('totale resta ignoto')));
    }
    for(const href of links){const u=new URL(href);if(u.origin===origin){
      if(u.pathname==='/prodotto.html'){assert(u.searchParams.has('id'));}
      else if(u.pathname.startsWith('/prodotto/')){assert(canonicalRoutes.has(u.pathname.slice('/prodotto/'.length)),'Unknown canonical product: '+href);const response=await fetch(href);assert.equal(response.status,200);assert((await response.text()).includes('data-canonical-product'));}
      else{assert(/^\/prezzi-\d{14}-[a-f0-9]{10}$/.test(u.pathname),'Unexpected internal guide destination: '+href);await fs.access(new URL('../site'+u.pathname+'.html',import.meta.url));}
    }else assert.equal(u.protocol,'https:');}
    assert(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth<=1),'Guide causes page overflow');
    assert.equal(await page.$eval('main', e=>e.textContent.includes('prezzi inventati')),false);
  }
  await page.goto(origin+'/osservatorio-prezzi.html', {waitUntil:'domcontentloaded'});
  assert.equal(await page.$$eval('main h1', es=>es.length),1);
  assert(await page.$('a[download][href="data/price-observatory.json"]'));
  assert(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth<=1),'Observatory causes page overflow');
  const data=await page.evaluate(async()=>fetch('/data/price-observatory.json').then(r=>r.json()));
  assert.equal(data.method_version,1);
  assert(data.months.every(row=>row.closed||row.index_previous_month_100===null));
  await page.goto(origin+'/marca-farmina.html',{waitUntil:'domcontentloaded'});
  const brandList=await page.evaluate(()=>{const schemas=[...document.querySelectorAll('script[type="application/ld+json"]')].flatMap(s=>{const data=JSON.parse(s.textContent);return data['@graph']||[data]});return schemas.filter(s=>s['@type']==='ItemList').flatMap(s=>s.itemListElement||[]).map(i=>i.url)});
  const visibleBrandProducts=await page.$$eval('.catalog-card .product-title-link',rows=>rows.map(a=>new URL(a.href).pathname));
  assert.equal(brandList.length,visibleBrandProducts.length);
  assert.deepEqual(brandList.map(u=>{assert(u.startsWith('https://offerte4zampe.it/prodotto/'));return new URL(u).pathname}),visibleBrandProducts,'Structured list must describe the same primary product links shown in the cards');
  const brandEntry=await page.$eval('a[data-brand-search]',a=>a.href),brandURL=new URL(brandEntry);
  assert.equal(brandURL.pathname,'/confronta-cibo');assert.equal(brandURL.searchParams.get('brand'),'Farmina');
  await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded'}),page.click('a[data-brand-search]')]);
  await page.waitForSelector('#catalog-grid .catalog-card',{timeout:30000});
  assert.equal(await page.$eval('#catalog-brand',e=>e.value),'Farmina');
  assert(await page.$$eval('#catalog-grid .catalog-card',rows=>rows.length>0&&rows.every(row=>row.textContent.includes('Farmina'))));
  await page.goto(origin+'/linea-monge-bwild.html',{waitUntil:'domcontentloaded'});
  assert.equal(await page.$$eval('main h1',rows=>rows.length),1);
  const lineLinks=await page.$$eval('.catalog-card .product-title-link',rows=>rows.map(a=>a.href));assert(lineLinks.length>=12);
  for(const href of lineLinks){const u=new URL(href);assert.equal(u.origin,origin);assert(u.pathname.startsWith('/prodotto/'));assert(/^[a-z0-9-]+$/.test(u.pathname.slice(10)));}
  const speciesLinks=await page.$$eval('nav[aria-label="Scegli la specie"] a',rows=>rows.map(a=>a.getAttribute('href')));
  assert(speciesLinks.length>0);for(const href of speciesLinks)assert(['#gatti','#cani','#da-verificare'].includes(href));
  assert(await page.$$eval('.catalog-card',rows=>rows.every(row=>row.closest('section[aria-labelledby]')&&row.querySelector('h3 .product-title-link'))),'Every offer remains inside a labelled species section');
  assert(await page.evaluate(()=>{const first=document.querySelector('.catalog-card'),copy=[...document.querySelectorAll('h2')].find(h=>h.textContent==='Una linea, prodotti diversi');return first&&copy&&Boolean(first.compareDocumentPosition(copy)&Node.DOCUMENT_POSITION_FOLLOWING)}),'Products must precede long editorial content');
  await page.click('nav[aria-label="Scegli la specie"] a');assert.equal(new URL(page.url()).hash,speciesLinks[0]);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth<=1),'Line page overflow');
  const quality=await page.evaluate(async()=>fetch('/data/site-quality.json').then(r=>r.json()));
  assert.equal(quality.method_version,2);
  assert.equal(quality.issues.length,0);
}

