import trade from '../site/assets/trade.js';
import canonicalOffers from '../site/assets/canonical-offers.js';
import {resolveAmazonOffer,AMAZON_DISCLOSURE,AMAZON_PRICE_NOTICE} from './amazon-product.mjs';
import metadata from '../site/assets/product-metadata.js';
import {shippingSource} from './shipping-source.mjs';
import {reportSecurityHeaders} from './security-headers.mjs';
import {priceHistoryAllowed} from './price-merchant-policy.mjs';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>new Intl.NumberFormat('it-IT',{style:'currency',currency:'EUR'}).format(n);
const safe=u=>{try{const url=new URL(u);return url.protocol==='https:'&&!url.username&&!url.password?url.href:''}catch{return ''}};
async function prefix(value){const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)));return bytes[0].toString(16).padStart(2,'0')}
async function jsonAsset(env,origin,path){const r=await env.ASSETS.fetch(new Request(new URL(path,origin)));if(!r.ok)return null;try{return await r.json()}catch{return null}}
export async function slugForOffer(env,origin,id){const shard=await jsonAsset(env,origin,'/data/canonical-routes/'+await prefix(id)+'.json');return shard&&Object.hasOwn(shard,id)&&typeof shard[id]==='string'?shard[id]:null}
// Index only distinct comparable shops or at least thirty real observed dates.
export function observedDays(rows,now=Date.now()){
 const today=new Date(now).toISOString().slice(0,10);
 return new Set((rows||[]).filter(r=>/^\d{4}-\d{2}-\d{2}$/.test(r.day)&&Number.isFinite(Date.parse(r.day+'T00:00:00Z'))&&new Date(r.day+'T00:00:00Z').toISOString().slice(0,10)===r.day&&r.day<=today&&r.low>0&&r.high>=r.low&&r.count>0&&Number.isFinite(r.sum)).map(r=>r.day)).size;
}
export function view(product,rules,now=Date.now(),quantity=1,territory='standard'){
 const comparison=canonicalOffers.compare(product.offers,rules,now,quantity,territory);
 const shops=new Set(comparison.available.filter(o=>!trade.quantityUnverified(o)).map(o=>o.merchant_id));
 const aggregateHistorySafe=!product.offers.some(o=>!priceHistoryAllowed(o.merchant_id));
 return {...comparison,rules,shops:shops.size,visibleShops:new Set(comparison.available.map(o=>o.merchant_id)).size,
  indexable:shops.size>=2||(aggregateHistorySafe&&observedDays(product.history,now)>=30),aggregateHistorySafe};
}
export function historySummary(rows,days,now){
 const today=Math.floor(now/86400000)*86400000,cutoff=today-(days-1)*86400000;
 const valid=(rows||[]).filter(r=>/^\d{4}-\d{2}-\d{2}$/.test(r.day)&&Date.parse(r.day+'T00:00:00Z')>=cutoff&&Date.parse(r.day+'T00:00:00Z')<=today&&r.low>0&&r.high>=r.low&&r.count>0&&Number.isFinite(r.sum));
 const count=valid.reduce((n,r)=>n+r.count,0);
 return {rows:valid,low:valid.length?Math.min(...valid.map(r=>r.low)):null,high:valid.length?Math.max(...valid.map(r=>r.high)):null,mean:count?valid.reduce((n,r)=>n+r.sum,0)/count:null,days};
}
export function displayFormat(product){
 const q=product.quantity;
 return canonicalOffers.verifiedVolume(q)&&q.kind==='mass'?new Intl.NumberFormat('it-IT',{maximumFractionDigits:8}).format(q.volume_ml/1000)+' l / '+product.format:product.format;
}
function historyHTML(product,state){
 // Aggregated legacy history lacks store provenance; suppress if any store is forbidden.
 if(!state.aggregateHistorySafe)return '';
 return [30,90].map(days=>{const h=historySummary(product.history,days,state.now);if(!h.rows.length)return '<p>Nessuna rilevazione valida negli ultimi '+days+' giorni.</p>';
 if(days===90&&new Set(h.rows.map(r=>r.day)).size<=30)return '<section class="panel"><h3>Storico disponibile</h3><p>Grafico a 90 giorni disponibile dopo più di 30 giorni con rilevazioni effettive.</p></section>';
 const low=h.low,range=h.high-low||1,end=Math.floor(state.now/86400000)*86400000,start=end-(days-1)*86400000;
 const dots=h.rows.map(r=>'<circle cx="'+(10+(Date.parse(r.day+'T00:00:00Z')-start)/(end-start)*280).toFixed(2)+'" cy="'+(85-(r.low-low)/range*70).toFixed(2)+'" r="3" fill="currentColor"/>').join('');
 return '<section class="panel"><h3>Ultimi '+days+' giorni</h3><p>Minimo '+money(h.low)+' · massimo '+money(h.high)+' · media '+money(h.mean)+'. '+h.rows.length+' giorni con rilevazioni.</p><svg viewBox="0 0 300 100" role="img" aria-label="Prezzi osservati: minimo '+esc(money(h.low))+', massimo '+esc(money(h.high))+', media '+esc(money(h.mean))+'. Ogni punto è un giorno realmente rilevato" style="max-width:420px;width:100%">'+dots+'</svg><p class="micro">Media delle ultime osservazioni giornaliere disponibili, una per negozio; giorni mancanti non ricostruiti. Spedizione esclusa.</p></section>';
 }).join('');
}
export function content(product,state,priceTrackingEnabled=true,amazon=null){
 const url='https://offerte4zampe.it/prodotto/'+product.slug;
 const brandURL=/^\/marca-[a-z0-9-]+$/.test(product.brand_url||'')?product.brand_url:'/marche';
 const schema={'@context':'https://schema.org','@type':'Product',name:metadata.name(product.name),brand:{'@type':'Brand',name:product.brand},url};
 if(product.gtin)schema['gtin'+product.gtin.length]=product.gtin;
 if(safe(product.image))schema.image=product.image;
 if(state.available.length)schema.offers={'@type':'AggregateOffer',priceCurrency:'EUR',lowPrice:Math.min(...state.available.map(o=>o.price)),highPrice:Math.max(...state.available.map(o=>o.price)),offerCount:state.available.length,offers:state.available.map(o=>({'@type':'Offer',priceCurrency:'EUR',price:o.price,url:safe(o.url),availability:'https://schema.org/InStock',seller:{'@type':'Organization',name:o.merchant}}))};
 const options=Array.from({length:10},(_,i)=>'<option value="'+(i+1)+'"'+(state.quantity===i+1?' selected':'')+'>'+(i+1)+'</option>').join('');
 const imageURL=/^\/img\/p\/[a-f0-9]{24}-400\.webp$/.test(product.image_local||'')?product.image_local:safe(product.image);
 const image=imageURL?'<img class="canonical-image" src="'+esc(imageURL)+'" width="400" height="400" alt="'+esc(metadata.name(product.name))+'" loading="lazy" decoding="async">':'';
 const matchNotice=['name_characteristics','gtin_with_name'].includes(product.matching_method)?'<p class="notice">Abbinamento per nome e caratteristiche: marca, denominazione e confezione coincidono; alcune offerte non hanno un GTIN condiviso. Verifica la variante nel negozio.</p>':'';
 const offerData=JSON.stringify({rows:state.rows.map(canonicalOffers.offerData),rules:state.rules,now:state.now,brandURL}).replace(/</g,'\\u003c');
 const body='<section class="pagehero canonical-hero"><div class="wrap"><nav aria-label="Percorso"><a href="/">Home</a> / <a href="/prodotti">Prodotti</a></nav>'
  +'<div class="canonical-heading">'+image+'<div><h1>'+esc(metadata.name(product.name))+'</h1><p>'+esc(product.brand)+' · '+esc(displayFormat(product))+(product.gtin?' · GTIN '+esc(product.gtin):'')+'</p></div></div></div></section>'
  +'<section class="section canonical-section"><div class="wrap">'
  +'<section id="canonical-recommendation" aria-label="Riepilogo dell’offerta" aria-live="polite" aria-atomic="true">'+canonicalOffers.recommendation(state)+'</section>'
  +'<p class="micro canonical-disclosure">Prezzi e disponibilità possono cambiare. Il pagamento avviene sul sito del negozio.</p>'
  +'<form class="panel canonical-controls" aria-label="Quantità e consegna" method="get" action="'+esc('/prodotto/'+product.slug)+'"><label>Confezioni <select name="quantity">'+options+'</select></label>'
  +'<label>Consegna <select name="territory"><option value="standard"'+(state.territory==='standard'?' selected':'')+'>Italia continentale standard</option><option value="special"'+(state.territory==='special'?' selected':'')+'>Località o servizi particolari</option></select></label>'
  +'<button class="btn secondary">Ricalcola totale</button></form>'
  +'<h2 id="offerte-negozi">Offerte e prezzi nei negozi</h2>'+matchNotice
  +'<div id="canonical-offer-list">'+canonicalOffers.offerList(state,brandURL)+'</div>'
  +'<script id="canonical-offer-data" type="application/json">'+offerData+'</script>'+'<p class="micro">I collegamenti affiliati possono generare una commissione, senza costi aggiuntivi. Le commissioni non determinano l’ordine. '+(product.reviewed?'Alcuni collegamenti tra offerte derivano da una revisione delle schede, con provenienza e scadenza conservate.':'')+'</p>'+(amazon?'<section class="panel product-amazon" data-amazon-verified><h2>Acquista anche su Amazon</h2><p>Prezzo e disponibilità da verificare su Amazon. Non sono inclusi nella classifica dei prezzi.</p><p><a class="btn secondary" data-amazon-affiliate="verified" href="'+esc(amazon.url)+'" rel="sponsored nofollow noopener noreferrer" target="_blank">Verifica prezzo su Amazon</a></p><p class="micro">'+esc(AMAZON_PRICE_NOTICE)+' '+esc(AMAZON_DISCLOSURE)+'</p></section>':'')+(priceTrackingEnabled?(state.rows.some(o=>priceHistoryAllowed(o.merchant_id))?'<h2>Storico prezzi</h2><p>Rilevazioni effettive per negozio e confezione; nessun prezzo storico inventato.</p>':'')+historyHTML(product,state)+state.rows.filter(o=>priceHistoryAllowed(o.merchant_id)).map(o=>'<section class="panel"><p class="micro"><strong>'+esc(o.merchant)+'</strong></p><div data-history-offer="'+esc(o.id)+'"></div></section>').join(''):'')+(product.related?.length?'<h2>Altri formati della stessa linea</h2><ul>'+product.related.map(p=>'<li><a href="/prodotto/'+esc(p.slug)+'">'+esc(p.name)+' · '+esc(p.format)+'</a></li>').join('')+'</ul>':'')+'<p><a href="'+esc(brandURL)+'">Altri prodotti '+esc(product.brand)+' →</a> · <a href="/chi-siamo">Metodo e fonti</a></p></div></section>';
 return {body,schema,title:metadata.title(product.name,product.brand,product.format),description:metadata.description(state.available,state.shops),url};
}
async function renderCanonicalProduct(request,env,now=Date.now()){
 const url=new URL(request.url);if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}});
 let slug;try{slug=decodeURIComponent(url.pathname.slice('/prodotto/'.length))}catch{return new Response('URL non valido',{status:400})}
 if(!/^[a-z0-9][a-z0-9-]{1,200}$/.test(slug))return new Response('Prodotto non trovato',{status:404});
 const shard=await jsonAsset(env,url.origin,'/data/canonical-products/'+await prefix(slug)+'.json');const p=shard&&Object.hasOwn(shard,slug)?shard[slug]:null;
 if(!p)return new Response('Prodotto non trovato',{status:404,headers:{'Content-Type':'text/plain; charset=utf-8'}});
 if(p.redirect_slug&&/^[a-z0-9][a-z0-9-]{1,200}$/.test(p.redirect_slug)&&p.redirect_slug!==slug)return Response.redirect(new URL('/prodotto/'+p.redirect_slug,url.origin).href,301);
 const rules=await jsonAsset(env,url.origin,'/data/shipping-rules.json');const quantity=Number(url.searchParams.get('quantity')||1),territory=url.searchParams.get('territory')==='special'?'special':'standard';
 if(!Number.isInteger(quantity)||quantity<1||quantity>10)return new Response('Quantità non valida',{status:400});
 const loaded=await shippingSource(env,p.offers,rules,{now,quantity,territory});
 const brands=await jsonAsset(env,url.origin,'/data/brand-pages.json');p.brand_url=brands?.[p.brand];
 const trackingEnabled=env.PRICE_TRACKING_ENABLED==='true';
 if(!trackingEnabled)delete p.history;
 const amazonRegistry=env.AMAZON_LINKS_ENABLED==='true'?await jsonAsset(env,url.origin,'/data/amazon-links.json'):null;
 const amazon=env.AMAZON_LINKS_ENABLED==='true'?resolveAmazonOffer(p,amazonRegistry,now):null;
 const state=view(p,loaded.rules,now,quantity,territory),page=content(p,state,trackingEnabled,amazon);
 // Sitemap and canonical response share the same catalog snapshot decision.
 // Runtime freshness must not flip robots directives between catalog builds.
 const indexable=p.indexable===true&&quantity===1&&territory==='standard';
 let localImage='';if(indexable&&/^\/img\/p\/[a-f0-9]{24}-400\.webp$/.test(p.image_local||'')){const asset=await env.ASSETS.fetch(new Request(new URL(p.image_local,url.origin),{method:'HEAD'}));if(asset.ok)localImage=new URL(p.image_local,url.origin).href;}
 if(localImage)page.schema.image=localImage;
 const template=await env.ASSETS.fetch(new Request(new URL('/prodotto',url.origin)));if(!template.ok)return template;
 let html=await template.text();
 html=html.replace('<head>','<head><base href="/">')
 .replace(/(<a\b[^>]*\bhref=")#main(")/g,(_,before,after)=>before+esc(url.pathname+url.search+'#main')+after)
 .replace(/<main\b[\s\S]*?<\/main>/,()=>'<main id="main" data-canonical-product="'+esc(p.id)+'">'+page.body+'</main>')
 .replace(/<title>[^<]*<\/title>/,()=>'<title>'+esc(page.title)+'</title>')
 .replace(/<meta name="description" content="[^"]*">/,()=>'<meta name="description" content="'+esc(page.description)+'">')
 .replace(/<meta name="robots" content="[^"]*">/,()=>'<meta name="robots" content="'+(indexable?'index,follow':'noindex,follow')+'">')
 .replace(/<link rel="canonical" href="[^"]*">/,()=>'<link rel="canonical" href="'+page.url+'">')
 .replace(/<meta property="og:(title|description|url)" content="[^"]*">/g,(_,key)=>'<meta property="og:'+key+'" content="'+esc(key==='title'?page.title:key==='url'?page.url:page.description)+'">')
 .replace(/<script src="\/?assets\/product(?:\.[a-f0-9]{12})?\.js[^\"]*" defer><\/script>/,'')
 .replace('</head>',(indexable?'<script type="application/ld+json">'+JSON.stringify(page.schema).replace(/</g,'\\u003c')+'</script>':'')+'</head>');
 if(indexable)html=html.replace(/(<meta property="og:type" content=")[^"]*(">)/,'$1product$2');
 if(localImage)html=html.replace(/(<meta (?:property="og:image"|name="twitter:image") content=")[^"]*(">)/g,(_,a,b)=>a+esc(localImage)+b).replace(/(<meta property="og:image:(?:width|height)" content=")[^"]*(">)/g,(_,a,b)=>a+'400'+b).replace(/(<meta property="og:image:type" content=")[^"]*(">)/g,'$1image/webp$2').replace(/(<meta property="og:image:alt" content=")[^"]*(">)/g,(_,a,b)=>a+esc(metadata.name(p.name))+b);
 const headers={'X-Robots-Tag':indexable?'index, follow':'noindex, follow','Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Cloudflare-CDN-Cache-Control':'no-store','CDN-Cache-Control':'no-store','X-Product-Model':'canonical-v1'};
 return new Response(request.method==='HEAD'?null:html,{status:200,headers});
}

export async function canonicalProduct(request,env,now=Date.now()){
 return reportSecurityHeaders(await renderCanonicalProduct(request,env,now));
}
