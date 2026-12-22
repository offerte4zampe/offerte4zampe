import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

const sample = new Set(['39d0ab', 'e8e1eb', '2d106d', '590dc3', 'b23c21', '3d991d']);
const recommendation = '#canonical-recommendation';
const storeAction = recommendation + ' a[href^="/go/"]';
const cards = '.canonical-offers .canonical-offer';
const viewports = [
 {width:360,height:800,isMobile:true,hasTouch:true},
 {width:390,height:844,isMobile:true,hasTouch:true},
 {width:1365,height:900}
];

export async function checkCanonical(page, origin, catalog) {
 const eligible = catalog.offers.filter(o=>o.canonical_shop_count>=2&&o.product_slug&&o.available&&o.quantity?.verified);
 const selected = [...new Set(eligible.map(o=>o.product_slug))].filter(slug=>sample.has(slug.split('-').at(-1)));
 const control = selected.find(slug=>slug.endsWith('-39d0ab')) || eligible[0]?.product_slug;
 assert(control,'A real canonical multishop product is required');
 const slugs = [...new Set([control,...selected])];
 const originalViewport = page.viewport();
 const report = [];
 try {
  for (const viewport of viewports) {
   await page.setViewport(viewport);
   for (const slug of slugs) {
    const url = '/prodotto/'+slug;
    const response = await page.goto(origin+url+'?previewTheme=natale',{waitUntil:'domcontentloaded'});
    assert.equal(response.status(),200);
    assert.equal(response.headers()['x-product-model'],'canonical-v1');
    const source = await response.text();
    assert(source.includes('application/ld+json'));
    assert(source.includes('data-canonical-product'));
    assert(source.includes('href="/go/'));
    await page.waitForFunction(()=>document.documentElement.dataset.o4zSeason==='natale');
    assert.equal(await page.$('#o4z-season-ribbon'),null);
    assert(await page.$$eval(cards,offers=>offers.length>=2));
    assert(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth<=1));
    assert.equal(await page.$eval('link[rel=canonical]',e=>new URL(e.href).pathname),url);
    assert(await page.$$eval('script[type="application/ld+json"]',elements=>elements.some(e=>JSON.parse(e.textContent)['@type']==='Product')));
    const firstScreen = await page.evaluate(({recommendation,storeAction})=>{
     const action=document.querySelector(storeAction);
     if(!action)return null;
     const fields=['main h1','.canonical-heading p',recommendation+' h2',recommendation+' time',storeAction];
     const elements=[...fields.map(selector=>document.querySelector(selector)),...document.querySelectorAll(recommendation+' dd')];
     return elements.every(e=>e&&e.getBoundingClientRect().bottom<=innerHeight&&e.getBoundingClientRect().top>=0);
    },{recommendation,storeAction});
    assert.notEqual(firstScreen,false,'Product, quote, date and action must fit '+viewport.width+'×'+viewport.height+' on '+slug);
    report.push({url,width:viewport.width,height:viewport.height,cards:'pass',canonical:'pass',schema:'pass',
     firstScreen:firstScreen===null?'no exact total':'pass'});
    if(slug===control&&viewport.width===390){
     await page.screenshot({path:'browser-reports/canonical-hero-390x844.png'});
     await page.screenshot({path:'browser-reports/canonical-product-mobile.png',fullPage:true});
    }
   }
  }

  await page.setViewport(viewports[1]);
  const route=origin+'/prodotto/'+control;
  await page.goto(route,{waitUntil:'domcontentloaded'});
  const details = await page.$('.canonical-shipping summary');
  await details.focus();
  await page.keyboard.press('Enter');
  assert(await page.$eval('.canonical-shipping',e=>e.open));
  await page.keyboard.press('Enter');
  assert.equal(await page.$eval('.canonical-shipping',e=>e.open),false);
  await page.select('select[name="quantity"]','2');
  await page.waitForFunction(()=>new URL(location.href).searchParams.get('quantity')==='2');
  const afterQuantity = await page.$eval(recommendation,e=>e.innerHTML);
  await page.select('select[name="territory"]','special');
  await page.waitForFunction(()=>new URL(location.href).searchParams.get('territory')==='special');
  assert.equal(await page.$(storeAction),null);
  await page.select('select[name="territory"]','standard');
  assert.equal(await page.$eval(recommendation,e=>e.innerHTML),afterQuantity);

  const noJS = await page.browser().newPage();
  try {
   await noJS.setJavaScriptEnabled(false);
   await noJS.setViewport(viewports[1]);
   await noJS.setRequestInterception(true);
   noJS.on('request',r=>r.url().startsWith(origin)?r.continue():r.abort());
   await noJS.goto(route,{waitUntil:'domcontentloaded'});
   assert(await noJS.$$eval(cards,offers=>offers.length>=2));
   await noJS.select('select[name="quantity"]','2');
   await Promise.all([noJS.waitForNavigation({waitUntil:'domcontentloaded'}),noJS.click('.canonical-controls button')]);
   assert.equal(new URL(noJS.url()).searchParams.get('quantity'),'2');
   assert.equal(await noJS.$eval(recommendation,e=>e.innerHTML),afterQuantity);
   assert(await noJS.$$eval(cards,offers=>offers.length>=2));
  }finally{await noJS.close()}
  await fs.writeFile('browser-reports/canonical-product-checks.json',JSON.stringify(report,null,2)+'\n');
 } finally {
  await page.setViewport(originalViewport);
 }
}
