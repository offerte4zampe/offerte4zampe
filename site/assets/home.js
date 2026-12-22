(()=>{'use strict';const $=id=>document.getElementById(id),money=new Intl.NumberFormat('it-IT',{style:'currency',currency:'EUR'}),integer=new Intl.NumberFormat('it-IT');
const el=(tag,value,cls)=>{const e=document.createElement(tag);e.textContent=value;if(cls)e.className=cls;return e};
const url=(s,image=false)=>{if(image&&/^\/img\/p\/[a-f0-9]{24}-400\.webp$/.test(s))return s;try{const u=new URL(s);return u.protocol==='https:'?u.href:''}catch{return ''}};
function link(label,params,cls){const a=el('a',label,cls);a.href='/confronta-cibo?'+new URLSearchParams(params);return a}
function productTitle(o,tag,demand=false){const h=el(tag,''),a=el('a',o.canonical_title||o.title,'product-title-link'),dest=O4ZTrade.productUrl(o);if(!dest)return el(tag,o.title);a.href=dest;if(demand)a.dataset.demandChoice='product';h.append(a);return h}
function homeFormat(offer){
 const variant=(offer.variant||'').trim(),weight=offer.weight_kg;
 if(/^(?:1\s*ct)?$/i.test(variant)&&Number.isFinite(weight)&&weight>0&&!offer.weight_conflict&&offer.quantity_verified!==false){
  if(/\b(?:g|kg)\b/.test(offer.canonical_format||''))return offer.canonical_format;
  const number=new Intl.NumberFormat('it-IT',{maximumSignificantDigits:6,useGrouping:false});
  return weight<1?number.format(weight*1000)+' g':number.format(weight)+' kg';
 }
 return variant||offer.canonical_format||'';
}
const historicalDrop=o=>window.O4ZPriceTrackingEnabled===true&&O4ZTrade.offerHistoryAllowed(o)&&
 Number.isFinite(o.verified_discount_pct)&&o.verified_discount_pct>=5&&Number.isFinite(o.verified_before_price)&&o.verified_before_price>o.price;
function card(o,spotlight=null,demand=false){const a=document.createElement('article');a.className=spotlight?'spotlight-product':'home-deal';a.dataset.homeOffer=o.checked_at;if(demand)a.dataset.demandValidUntil=o.demand_valid_until;const im=url(o.image_local||o.image,true);if(im){const img=document.createElement('img');img.src=im;img.alt='';img.decoding='async';if(spotlight)img.fetchPriority='high';img.loading=spotlight?'eager':'lazy';img.width=160;img.height=145;a.append(img)}
a.append(el('p',o.merchant+' · '+o.brand,'micro'),productTitle(o,'h3',demand),el('p',homeFormat(o),'micro'));
if(spotlight){
 a.dataset.spotlightUntil=spotlight.valid_until;
 a.dataset.spotlightTotal=spotlight.total_cents;
 a.dataset.spotlightOtherTotal=spotlight.other_total_cents;
 a.dataset.spotlightOffer=o.id;
}
const historyDrop=historicalDrop(o);
const comparison=!historyDrop&&Number.isFinite(o.comparison_savings_pct)&&o.comparison_savings_pct>=5&&Number.isFinite(o.comparison_other_price)&&o.comparison_other_price>o.price&&typeof o.comparison_other_merchant==='string';
if(spotlight||historyDrop||comparison)a.classList.add('has-price-proof');
const p=el('p','','catalog-price');p.append(el('span',spotlight?'Totale consegnato':'Qui','price-now-label'),el('strong',money.format(spotlight?spotlight.total_cents/100:o.price)));a.append(p);
if(spotlight){
 const evidence=el('div','','price-evidence is-comparison');
 const percent=spotlight.savings_pct.toLocaleString('it-IT',{minimumFractionDigits:1,maximumFractionDigits:1});
 evidence.append(el('span',money.format(spotlight.savings_cents/100)+' di risparmio · '+percent+'%','savings-badge'));
 evidence.append(el('p',spotlight.other_merchant+' '+money.format(spotlight.other_total_cents/100),'price-before'));
 evidence.append(el('p','Una confezione, consegna standard inclusa.','price-proof-note'));
 a.append(evidence);
}else if(historyDrop||comparison){
 const evidence=el('div','','price-evidence '+(historyDrop?'is-drop':'is-comparison'));
 const percent=historyDrop?o.verified_discount_pct:o.comparison_savings_pct;
 evidence.append(el('span','−'+percent.toLocaleString('it-IT')+'% '+(historyDrop?'RIBASSO':'TRA NEGOZI'),'savings-badge'));
 const before=el('p','','price-before');before.append(document.createTextNode(historyDrop?'Prima ':'Altrove '));
 if(historyDrop)before.append(el('del',money.format(o.verified_before_price)));else before.append(el('strong',money.format(o.comparison_other_price)));
 evidence.append(before);
 evidence.append(el('p',historyDrop?'Prezzo precedente osservato sulla stessa offerta':'Confronto sullo stesso prodotto con '+o.comparison_other_merchant+' · non è uno sconto del negozio','price-proof-note'));
 a.append(evidence);
}else a.append(el('p','Prezzo aggiornato · nessuno sconto verificato','micro price-no-discount'));
if(!spotlight)O4ZTrade.appendMerchantPromotion(a,o);
if(o.unit_price&&o.unit_price_unit)a.append(el('p',money.format(o.unit_price)+'/'+o.unit_price_unit,'micro'));else if(o.weight_kg)a.append(el('p',money.format(o.price/o.weight_kg)+'/kg','micro'));
a.append(el('p','Rilevato: '+O4ZTrade.formatTimestamp(o.checked_at),'micro'));
if(demand){const buy=el('a','Vedi da '+o.merchant+' ↗','btn');buy.dataset.demandMerchant=o.merchant_id;buy.href='/go/'+encodeURIComponent(o.id)+'?from=home';buy.target='_blank';buy.rel='sponsored nofollow noopener noreferrer';a.append(buy)}
const count=o.canonical_shop_count??1;const label=demand?(count>=2?'Confronta '+count+' negozi →':'Vedi prezzo e negozio →'):((o.canonical_shop_count??2)<2?'Vedi offerta →':'Confronta nei negozi →');const detail=el('a',label,'btn secondary');detail.href=O4ZTrade.productUrl(o);if(demand)detail.dataset.demandChoice='product';a.append(detail);const report=el('a','Prezzo o dati sbagliati? Segnala','micro');report.href=O4ZTrade.reportUrl(o);report.rel='nofollow';a.append(report);return a}
O4ZSuggest.mount($('home-query'),O4ZSuggest.catalog,o=>{if(o.id){$('home-query').dataset.selectedProduct=o.id;$('home-query').dataset.selectedUrl=O4ZTrade.productUrl(o);location.assign(O4ZTrade.productUrl(o))}});
$('home-query').addEventListener('input',()=>{delete $('home-query').dataset.selectedProduct;delete $('home-query').dataset.selectedUrl});
$('home-query').form.addEventListener('submit',e=>{const id=$('home-query').dataset.selectedProduct;if(id){e.preventDefault();location.assign($('home-query').dataset.selectedUrl||O4ZTrade.productUrl({id}))}});
$('home-query').addEventListener('focus',()=>{O4ZSuggest.catalog().catch(()=>{})},{once:true});
const fresh=s=>Number.isFinite(Date.parse(s))&&Date.now()-Date.parse(s)<=12*3600000&&Date.now()-Date.parse(s)>=-300000;
function pruneDemand(){const section=$('prodotti-cercati');if(!section)return;const expiry=Date.parse(section.dataset.demandExpires);if(!Number.isFinite(expiry)||Date.now()>=expiry||[...section.querySelectorAll('[data-home-offer]')].some(row=>!fresh(row.dataset.homeOffer)||!Number.isFinite(Date.parse(row.dataset.demandValidUntil))||Date.now()>=Date.parse(row.dataset.demandValidUntil)))section.remove()}
function pruneSpotlight(){
 const section=$('home-spotlight-section'), item=section?.querySelector('[data-spotlight-until]');
 if(section) section.hidden=!item||!fresh(item.dataset.homeOffer)||!(Date.now()<Date.parse(item.dataset.spotlightUntil));
}
function pruneHomeHighlights(){pruneDemand();pruneSpotlight()}
pruneHomeHighlights();document.addEventListener('visibilitychange',pruneHomeHighlights);setInterval(pruneHomeHighlights,60000);
function renderSpotlight(spotlight){
 const section=$('home-spotlight-section'),host=$('home-spotlight'),offer=spotlight?.offer;
 if(!section||!host)return;
 const valid=offer?.available===true&&fresh(offer.checked_at)&&Date.now()<Date.parse(spotlight.valid_until)&&
  Number.isSafeInteger(spotlight.total_cents)&&spotlight.total_cents>0&&Number.isSafeInteger(spotlight.other_total_cents)&&
  spotlight.savings_cents===spotlight.other_total_cents-spotlight.total_cents&&spotlight.savings_cents>0&&
  Number.isFinite(spotlight.savings_pct)&&typeof spotlight.other_merchant==='string'&&
  /^\/prodotto\/[a-z0-9-]+$/.test(O4ZTrade.productUrl(offer));
 section.hidden=!valid;
 host.replaceChildren(...(valid?[card(offer,spotlight)]:[]));
}
function renderDemand(d){
 const evidence=d.demand_evidence,rows=(d.demand_picks||[]).filter(o=>Number.isFinite(o.price)&&o.price>0&&o.available&&fresh(o.checked_at)&&Number.isFinite(Date.parse(o.demand_valid_until))&&Date.now()<Date.parse(o.demand_valid_until)&&url(o.url)&&/^\/prodotto\/[a-z0-9-]+$/.test(O4ZTrade.productUrl(o)));
 let section=$('prodotti-cercati');
 if(!evidence||!Number.isFinite(Date.parse(evidence.expires_at))||Date.now()>=Date.parse(evidence.expires_at)||Date.now()<Date.parse(evidence.checked_at)||!rows.length){section?.remove();return}
 if(!section){section=el('section','','section alt');section.id='prodotti-cercati';section.setAttribute('aria-labelledby','demand-heading');document.querySelector('.social-follow-section')?.before(section)}
 section.dataset.demandExpires=evidence.expires_at;
 const wrap=el('div','','wrap'),heading=el('h2','Prodotti cercati. Confronta il tuo formato.','section-title');heading.id='demand-heading';
 const grid=el('div','','home-deals');grid.id='home-demand';grid.append(...rows.map(o=>card(o,false,true)));
 const details=el('details',''),summary=el('summary','Come scegliamo questi prodotti');details.append(summary,el('p','Popolarità della linea osservata il '+evidence.checked_at.slice(0,10)+'. Non è una classifica delle ricerche Google né una prova di sconto. La commissione non determina la scelta.'));
 for(const source of evidence.sources||[]){if(!['https://www.trovaprezzi.it/','https://www.trovaprezzi.it/prezzi_cani-gatti.aspx'].includes(source))continue;const a=el('a','Fonte Trovaprezzi');a.href=source;a.target='_blank';a.rel='noopener noreferrer';details.append(a,document.createTextNode(' '))}
 wrap.append(heading,el('p','Linee presenti nelle ricerche popolari di Trovaprezzi, nei formati verificati del nostro catalogo. Prezzi rilevati; spedizione esclusa.','section-desc'),grid,details);section.replaceChildren(wrap);
}
for(const node of document.querySelectorAll('[data-home-offer]'))if(!fresh(node.dataset.homeOffer))node.replaceChildren(el('p','Rilevazione da aggiornare. Consulta il catalogo per verificare il prezzo.','micro'),link('Apri il catalogo →',{},'btn secondary'));
(async()=>{try{const r=await fetch('data/home.json',{cache:'no-cache'});if(!r.ok)throw Error();const d=await r.json();renderDemand(d);if(document.getElementById('main').dataset.homeGenerated===d.generated_at)return;const rows=d.offers.filter(o=>Number.isFinite(o.price)&&o.price>0&&o.available&&url(o.url));
$('home-stats').replaceChildren(el('span',integer.format(d.stats.offers)+' offerte importate'),el('span',d.stats.brands+' marche'),el('span',(d.sources||[]).filter(s=>s.offers>0).length+' negozi'),el('span','Verifiche programmate ogni '+d.refresh_hours+' ore'));
const recent=rows.filter(o=>fresh(o.checked_at));const sales=recent.filter(o=>o.image&&(historicalDrop(o)||Number.isFinite(o.comparison_savings_pct)&&o.comparison_savings_pct>=5));
const picked=[],brands=new Set();for(const o of sales){if(picked.length>=6)break;if(!brands.has(o.brand)){picked.push(o);brands.add(o.brand)}}
if(picked.length)$('home-deals').replaceChildren(...picked.map(o=>card(o)));
else $('home-deals').replaceChildren(el('p','Oggi non risultano ribassi o risparmi tra negozi sufficientemente verificati. Consulta il comparatore per i prezzi aggiornati.','home-no-proof'));
const verified=picked.filter(historicalDrop).length;
const compared=picked.filter(o=>!historicalDrop(o)&&Number.isFinite(o.comparison_savings_pct)&&o.comparison_savings_pct>=5).length;
const historyStatus=window.O4ZPriceTrackingEnabled===true?verified+' ribassi storici verificati, ':'';
$('home-deals-status').textContent='Catalogo aggiornato: '+O4ZTrade.formatTimestamp(d.generated_at)+'. '+historyStatus+compared+' risparmi tra negozi verificati. Spedizione esclusa.';
renderSpotlight(d.spotlight);

const brandPages=JSON.parse($('home-brands').dataset.brandPages||'{}');
$('home-brands').replaceChildren(...d.top_brands.map(brand=>{const a=link(brand,{brand}),path=brandPages[brand];a.href='/marche';if(typeof path==='string'&&/^\/marca-[a-z0-9-]+$/.test(path))a.href=path;return a}));
$('home-shops').replaceChildren(...(d.sources||[]).filter(s=>s.offers>0).map(s=>link(s.name+' · '+integer.format(s.offers)+' offerte →',{shop:s.name})));
}catch{$('home-deals-status').textContent+=' Aggiornamento online non disponibile: controlla la data delle offerte e verifica nel negozio.';}})();})();

// First-party newsletter invitation, loaded only on the homepage.
(()=>{const script=document.createElement('script');script.src='/assets/newsletter-popup.js';script.defer=true;document.body.append(script)})();
