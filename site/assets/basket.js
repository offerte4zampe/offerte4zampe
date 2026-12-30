(function(root){'use strict';
const trade=typeof module!=='undefined'&&module.exports?require('./trade.js'):root.O4ZTrade;
const key='o4z-basket-v1';
function normalize(saved){if(!Array.isArray(saved))return [];const seen=new Set();return saved.filter(x=>x&&typeof x.id==='string'&&/^[a-zA-Z0-9:_-]{1,100}$/.test(x.id)&&Number.isInteger(x.quantity)&&x.quantity>=1&&x.quantity<=10&&!seen.has(x.id)&&seen.add(x.id)).slice(0,20).map(x=>({id:x.id,quantity:x.quantity}))}
function orderShipping(lines,rules,territory='standard',now=Date.now()){
 if(!lines.length)return {reason:'Nessun prodotto'};
 const merchant=lines[0].offer?.merchant_id;let cents=0,weight=0,unknownWeight=false,oldest=Infinity,weightOldest=Infinity;
 for(const {offer:o,quantity:q} of lines){
  const stamp=Date.parse(o?.checked_at);
  if(trade.quantityUnverified(o))return {reason:'Formato della confezione non verificato'};
  if(!o||o.merchant_id!==merchant)return {reason:'Righe di negozi diversi: ordini separati'};
  if(!Number.isInteger(q)||q<1||q>10||!Number.isFinite(o.price)||o.price<=0||o.available!==true||!Number.isFinite(stamp)||now-stamp>36*3600000||stamp>now+300000)return {reason:'Prezzo, disponibilità o quantità non verificabili'};
  cents+=Math.round(o.price*100)*q;
  oldest=Math.min(oldest,stamp);
  const lineWeight=trade.shippingWeightForLimit(o);
  if(lineWeight===null)unknownWeight=true;
  else weight+=lineWeight*q;
  if(o.shipping_weight_checked_at){
   const ws=Date.parse(o.shipping_weight_checked_at);
   if(!Number.isFinite(ws)||now-ws>7*86400000||ws>now+300000)return {subtotal:cents/100,reason:'Peso di spedizione da aggiornare'};
   weightOldest=Math.min(weightOldest,ws);
  }
 }
 const virtual={merchant_id:merchant,price:cents/100,checked_at:new Date(oldest).toISOString(),shipping_weight_kg:unknownWeight?null:weight};if(weightOldest!==Infinity)virtual.shipping_weight_checked_at=new Date(weightOldest).toISOString();return trade.shipping(virtual,rules,1,territory,now);
}
function scenarios(saved,offers,rules,territory='standard',now=Date.now()){
 const wanted=normalize(saved),byId=new Map(offers.map(o=>[o.id,o])),merchants=[...new Map(offers.map(o=>[o.merchant_id,o.merchant])).entries()];
 const best=new Map(),eligible=new Map();for(const o of offers){const stamp=Date.parse(o.checked_at);if(trade.quantityUnverified(o)||o.available!==true||!Number.isFinite(o.price)||o.price<=0||!Number.isFinite(stamp)||now-stamp>36*3600000||stamp>now+300000)continue;eligible.set(o.id,o);const match=trade.matchKey(o,now);if(match){const k=JSON.stringify([o.merchant_id,match]),prior=best.get(k);if(!prior||o.price<prior.price||(o.price===prior.price&&o.id.localeCompare(prior.id)<0))best.set(k,o)}}
 return merchants.map(([id,name])=>{const lines=[],missing=[];for(const item of wanted){const seed=byId.get(item.id);if(!seed){missing.push(item.id);continue}const match=trade.matchKey(seed,now);const candidate=match?best.get(JSON.stringify([id,match])):eligible.get(seed.id);if(candidate&&candidate.merchant_id===id)lines.push({offer:candidate,quantity:item.quantity});else missing.push(seed.title)}const quote=missing.length?{reason:'Assortimento incompleto: totale non confrontabile'}:orderShipping(lines,rules,territory,now);return {id,name,lines,missing,...quote}}).sort((a,b)=>(a.total??Infinity)-(b.total??Infinity)||a.name.localeCompare(b.name));
}
function add(saved,offer,offers){if(trade.quantityUnverified(offer))return {items:normalize(saved),message:'Formato della confezione non verificato: controllalo nel negozio prima di aggiungerlo alla lista.'};const result=normalize(saved),match=trade.matchKey(offer),existing=result.find(x=>x.id===offer.id||(match&&trade.matchKey(offers.find(o=>o.id===x.id)||{})===match));if(existing){if(existing.quantity>=10)return {items:result,message:'Quantità massima: 10 confezioni per prodotto.'};existing.quantity+=1}else{if(result.length>=20)return {items:result,message:'Puoi salvare fino a 20 prodotti distinti.'};result.push({id:offer.id,quantity:1})}return {items:result,message:'Prodotto aggiunto alla lista. Confronta gli ordini completi nel carrello risparmio.'}}
const api={normalize,orderShipping,scenarios,add};if(typeof module!=='undefined'&&module.exports){module.exports=api;return}
function read(){try{return normalize(JSON.parse(localStorage.getItem(key)||'[]'))}catch{return []}}
function save(items){try{localStorage.setItem(key,JSON.stringify(normalize(items)));root.dispatchEvent(new Event('o4z-basket-changed'));return true}catch{return false}}
api.addProduct=(offer,offers)=>{const result=add(read(),offer,offers);return save(result.items)?result.message:'Il browser non consente di salvare la lista. Controlla le impostazioni di archiviazione.'};root.O4ZBasket=api;
const $=id=>document.getElementById(id),node=(tag,value,cls)=>{const e=document.createElement(tag);e.textContent=value;if(cls)e.className=cls;return e},money=new Intl.NumberFormat('it-IT',{style:'currency',currency:'EUR'});
function productTitle(o,tag='h3'){if(!o)return node(tag,'Offerta non più presente nel catalogo');const h=node(tag,''),a=node('a',o.title,'product-title-link');a.href=O4ZTrade.productUrl(o);h.append(a);return h}
function count(){for(const e of document.querySelectorAll('[data-basket-count]'))e.textContent=read().reduce((n,x)=>n+x.quantity,0)}root.addEventListener('o4z-basket-changed',count);count();if(!$('basket-items'))return;
let catalog=[],rules=null;
function render(){const saved=read(),list=$('basket-items');list.replaceChildren();for(const item of saved){const o=catalog.find(o=>o.id===item.id),row=node('article','','panel');row.append(productTitle(o,'h2'),node('p',o?(o.variant||'Formato da controllare')+' · punto di partenza: '+o.merchant:'ID: '+item.id));const label=node('label','Confezioni '),input=document.createElement('input');input.type='number';input.min=1;input.max=10;input.step=1;input.value=item.quantity;input.setAttribute('aria-label','Confezioni di '+(o?.title||item.id));input.addEventListener('change',()=>{const value=Number(input.value);if(!Number.isInteger(value)||value<1||value>10){input.value=item.quantity;return}const rows=read();const current=rows.find(x=>x.id===item.id);if(current)current.quantity=value;if(!save(rows))$('basket-status').textContent='Salvataggio non disponibile.';render()});label.append(input);row.append(label);const remove=node('button','Rimuovi','btn secondary');remove.type='button';remove.onclick=()=>{save(read().filter(x=>x.id!==item.id));render()};row.append(remove);list.append(row)}
 $('basket-empty').hidden=saved.length>0;$('basket-orders').replaceChildren();if(!saved.length)return;
 for(const s of scenarios(saved,catalog,rules,$('basket-territory').value)){const card=node('article','','panel');card.append(node('h2',s.name),node('p',s.lines.length+'/'+saved.length+' prodotti della lista disponibili con identità verificabile'));if(s.total!==undefined){card.append(node('p','Totale ordine stimato: '+money.format(s.total),'basket-total'),node('p','Prodotti '+money.format(s.subtotal)+' + una spedizione '+money.format(s.fee)))}else{card.append(node('p','Totale non calcolato: '+s.reason,'notice'));if(s.missing.length)card.append(node('p','Mancano: '+s.missing.join('; ')))}
 for(const {offer:o,quantity} of s.lines){const line=node('section','','basket-offer');line.append(productTitle(o),node('p',(o.variant||'')+' · '+quantity+' × '+money.format(o.price)),node('p','Recupero: '+O4ZTrade.formatTimestamp(o.checked_at),'micro'));const a=node('a','Vedi nel negozio ↗','btn secondary');a.href=root.O4ZTrade.goUrl(o,'basket');a.target='_blank';a.rel=o.affiliate_url?'sponsored nofollow noopener noreferrer':'sponsored nofollow noopener noreferrer';line.append(a);if(o.affiliate_url)line.append(node('p','Possiamo ricevere una commissione, senza costi aggiuntivi per te.','micro'));card.append(line)}if(s.rule?.source){const source=node('a','Condizioni di spedizione del negozio');source.href=s.rule.source;source.target='_blank';source.rel='noopener noreferrer';card.append(source)}$('basket-orders').append(card)}
 $('basket-status').textContent='Ordini completi con totale stimabile per primi. Non confrontiamo totali parziali con ordini completi. Non vengono creati carrelli nei negozi.';
}
$('basket-territory').onchange=render;$('basket-clear').onclick=()=>{if(!save([]))$('basket-status').textContent='Salvataggio non disponibile.';render()};
(async()=>{try{const [response,sr]=await Promise.all([fetch('data/catalog.json.gz',{cache:'no-cache'}),fetch('data/shipping-rules.json',{cache:'no-cache'})]);if(!response.ok)throw Error();const b=await response.arrayBuffer(),raw=new Uint8Array(b),payload=JSON.parse(raw[0]===31&&raw[1]===139?await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text():new TextDecoder().decode(b));catalog=payload.offers.map(o=>root.O4ZMetadata?root.O4ZMetadata.normalize(o):o).filter(o=>o.id&&typeof o.title==='string'&&String(o.url).startsWith('https://')&&(!o.affiliate_url||String(o.affiliate_url).startsWith('https://')));if(sr.ok)rules=await sr.json();render()}catch{$('basket-status').textContent='Catalogo non disponibile: la lista resta salvata, ma non mostriamo prezzi precedenti come attuali.'}})();
})(typeof window!=='undefined'?window:this);
