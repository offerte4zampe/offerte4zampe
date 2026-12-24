(function (root) {
  'use strict';
  const trade = typeof module !== 'undefined' && module.exports ? require('./trade.js') : root.O4ZTrade;
  const euros = new Intl.NumberFormat('it-IT', {style: 'currency', currency: 'EUR'});
  const money = value => euros.format(value);
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));

  function httpsURL(value) {
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && !url.username && !url.password ? url : null;
    } catch { return null; }
  }

  function recent(offer, now) {
    const observed = Date.parse(offer.checked_at);
    if (offer.identity_review) {
      const expires = Date.parse(offer.identity_expires_at);
      if (!Number.isFinite(expires) || expires < now) return false;
    }
    return Number.isFinite(observed) && observed <= now + 300000 && now - observed <= 36 * 3600000;
  }

  function verifiedVolume(quantity) {
    return quantity?.verified === true && ['title', 'variant', 'title_and_variant'].includes(quantity.volume_source)
      && Number.isFinite(quantity.volume_ml) && quantity.volume_ml > 0;
  }

  function offerData(offer) {
    const {
      id, title, merchant, merchant_id, price, available, url, checked_at, quantity, quantity_verified,
      shipping_weight_kg, shipping_weight_checked_at, unit_price, unit_price_unit, unit_prices,
      identity_review, identity_expires_at, weight_conflict, merchant_promotion
    } = offer;
    return {
      id, title, merchant, merchant_id, price, available, url, checked_at, quantity, quantity_verified,
      shipping_weight_kg, shipping_weight_checked_at, unit_price, unit_price_unit, unit_prices,
      identity_review, identity_expires_at, weight_conflict, merchant_promotion,
      hasStoreLink: Boolean(trade.merchantUrl(offer))
    };
  }

  function hasStoreLink(offer) {
    return offer.hasStoreLink ?? Boolean(trade.merchantUrl(offer));
  }

  function compare(offers, rules, now, quantity, territory) {
    const rows = offers.filter(offer => recent(offer, now));
    const quotes = new Map(rows.map(offer => [offer.id, trade.shipping(offer, rules, quantity, territory, now)]));
    rows.sort((a, b) => Number(b.available === true) - Number(a.available === true)
      || (quotes.get(a.id).total ?? Infinity) - (quotes.get(b.id).total ?? Infinity)
      || a.price - b.price || a.merchant.localeCompare(b.merchant, 'it') || a.id.localeCompare(b.id));
    const available = rows.filter(offer => offer.available === true);
    const exact = available.filter(offer => hasStoreLink(offer) && quotes.get(offer.id).status === 'exact');
    const winner = exact[0];
    const best = winner ? quotes.get(winner.id).total : null;
    const tiedMerchants = [...new Set(exact.filter(offer => quotes.get(offer.id).total === best).map(offer => offer.merchant))];
    const complete = exact.length === available.length;
    const comparableShops = new Set(exact.map(offer => offer.merchant_id)).size;
    let label = 'Totale verificabile';
    if (complete && comparableShops > 1) label = tiedMerchants.length > 1 ? 'Parità sul totale' : 'Totale più basso';
    return {rows, available, quotes, winner, best, tiedMerchants, complete, label, now, quantity, territory};
  }

  function storeLink(offer, position, primary = false) {
    if (offer.available !== true || !hasStoreLink(offer)) return '';
    const host = httpsURL(offer.url)?.hostname;
    const tracking = host ? ' data-merchant-host="' + escape(host) + '" data-merchant-position="' + position + '"' : '';
    return '<a class="btn' + (primary ? '' : ' secondary') + '" href="' + escape(trade.goUrl(offer, 'product')) + '"'
      + tracking + ' target="_blank" rel="sponsored nofollow noopener noreferrer">Vai a ' + escape(offer.merchant) + '</a>';
  }

  function calendar(offer) {
    return '<time datetime="' + escape(offer.checked_at) + '">' + escape(trade.formatTimestamp(offer.checked_at)) + '</time>';
  }

  function figures(price, shipping, total, priceLabel) {
    return '<dl class="canonical-prices"><div><dt>' + priceLabel + '</dt><dd>' + price + '</dd></div>'
      + '<div><dt>Spedizione</dt><dd>' + shipping + '</dd></div>'
      + '<div><dt>Totale</dt><dd>' + total + '</dd></div></dl>';
  }

  function recommendation(state) {
    const {winner, available, quotes, label, quantity, complete, tiedMerchants} = state;
    if (!winner) {
      return '<div class="canonical-no-total"><strong>' + (available.length ? 'Totale da verificare' : 'Nessuna offerta disponibile')
        + '</strong>' + (available.length ? '<p>Consulta condizioni e disponibilità nelle offerte qui sotto.</p>' : '') + '</div>';
    }
    const quote = quotes.get(winner.id);
    const packs = quantity === 1 ? '1 confezione' : quantity + ' confezioni';
    const note = complete && tiedMerchants.length > 1
      ? '<p class="micro">Stesso totale da ' + escape(tiedMerchants.filter(name => name !== winner.merchant).join(', ')) + '.</p>'
      : !complete ? '<p class="micro">Il totale di alcune offerte resta da verificare.</p>' : '';
    return '<div class="canonical-recommendation" data-best-delivered-total><div><p class="canonical-total-label">'
      + label + '</p><h2>' + escape(winner.merchant) + '</h2><p class="micro">' + packs + ' · consegna standard</p></div>'
      + figures(money(quote.subtotal), money(quote.fee), money(quote.total), 'Prezzo')
      + '<p class="micro">Rilevato il ' + calendar(winner) + '</p>' + note
      + storeLink(winner, 'product_recommendation', true) + '</div>';
  }

  function quoteAmount(quote, field) {
    if (quote.status === 'range') return money(quote[field + '_min']) + '–' + money(quote[field + '_max']);
    if (quote.status === 'from') return 'Da ' + money(quote[field + '_min']);
    if (Number.isFinite(quote[field])) return money(quote[field]);
    return field === 'total' ? 'Non calcolabile' : 'Da verificare';
  }

  function conditions(quote) {
    const rule = quote.rule;
    const source = httpsURL(rule?.source);
    return '<details class="canonical-shipping"><summary>Condizioni di spedizione</summary>'
      + '<p>' + escape(quote.destination) + (quote.reason ? ' · ' + escape(quote.reason) : '') + '</p>'
      + (rule?.note ? '<p>' + escape(rule.note) + '</p>' : '')
      + (rule?.checked_at ? '<p>Condizioni verificate il ' + escape(trade.formatTimestamp(rule.checked_at)) + '</p>' : '')
      + (source ? '<a href="' + escape(source.href) + '" target="_blank" rel="nofollow noopener noreferrer">Condizioni del negozio ↗</a>' : '')
      + '</details>';
  }

  function card(offer, state) {
    const quote = state.quotes.get(offer.id);
    const live = offer.available === true;
    const price = state.quantity > 1 && Number.isFinite(quote.subtotal) ? quote.subtotal : offer.price;
    const priceLabel = state.quantity > 1 && Number.isFinite(quote.subtotal) ? 'Prezzo × ' + state.quantity : 'Prezzo';
    const badge = live && hasStoreLink(offer) && state.best !== null && quote.total === state.best
      ? '<span class="tag">' + state.label + '</span>' : '';
    const status = !live ? 'Esaurito al rilevamento' : trade.quantityUnverified(offer) ? 'Formato non verificato' : 'Disponibile al rilevamento';
    const byUnit = Number.isFinite(offer.unit_price) ? money(offer.unit_price) + '/' + escape(offer.unit_price_unit) : '';
    const liters = verifiedVolume(offer.quantity) && offer.unit_price_unit !== 'l' && Number.isFinite(offer.unit_prices?.l)
      && offer.unit_prices.l > 0 ? money(offer.unit_prices.l) + '/l' : '';
    const unitPrices = [byUnit, liters].filter(Boolean).join(' · ');
    const report = '/segnala-errore#' + new URLSearchParams({
      id: offer.id, title: offer.title, shop: offer.merchant, price: offer.price, checked: offer.checked_at
    });
    return '<article class="canonical-offer" data-offer-id="' + escape(offer.id) + '"><div class="canonical-offer-heading"><h3>'
      + escape(offer.merchant) + '</h3>' + badge + '</div>'
      + (offer.identity_review ? '<p class="micro">Abbinamento revisionato</p>' : '')
      + figures(money(price), live ? quoteAmount(quote, 'fee') : '—', live ? quoteAmount(quote, 'total') : '—', priceLabel)
      + trade.merchantPromotionHTML(offer, state.now)
      + (unitPrices ? '<p class="micro">' + unitPrices + '</p>' : '')
      + '<p class="micro">' + status + ' · ' + calendar(offer) + '</p>'
      + '<div class="canonical-offer-actions">' + storeLink(offer, 'product_offer_list')
      + '<a class="micro" href="' + escape(report) + '" rel="nofollow">Segnala errore</a></div>'
      + conditions(quote) + '</article>';
  }

  function offerList(state, brandURL) {
    if (!state.rows.length) return '<p>Nessuna rilevazione recente.</p><p><a href="' + escape(brandURL) + '">Cerca altre offerte della marca →</a></p>';
    const shops = new Set(state.available.filter(offer => !trade.quantityUnverified(offer)).map(offer => offer.merchant_id)).size;
    let message = 'Formato non verificato per le offerte disponibili.';
    if (shops > 1) message = 'Stesso prodotto e formato in ' + shops + ' negozi.';
    else if (shops === 1) message = 'Una sola offerta identificata.';
    else if (!state.available.length) message = 'Nessuna offerta disponibile al rilevamento.';
    return '<p>' + message + '</p><div class="canonical-offers">' + state.rows.map(offer => card(offer, state)).join('') + '</div>';
  }

  const api = {compare, offerData, offerList, recommendation, verifiedVolume};
  if (typeof module !== 'undefined') module.exports = api;
  else root.O4ZCanonicalOffers = api;
})(typeof window !== 'undefined' ? window : this);
