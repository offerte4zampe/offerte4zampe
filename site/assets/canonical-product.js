(function () {
  'use strict';
  const data = document.querySelector('#canonical-offer-data');
  const offers = window.O4ZCanonicalOffers;
  if (!data || !offers) return;
  const {rows, rules, now, brandURL} = JSON.parse(data.textContent);
  const form = document.querySelector('.canonical-controls');
  const recommendation = document.querySelector('#canonical-recommendation');
  const list = document.querySelector('#canonical-offer-list');
  const started = performance.now();

  function refresh() {
    const {quantity, territory} = form.elements;
    const state = offers.compare(rows, rules, now + performance.now() - started, Number(quantity.value), territory.value);
    recommendation.innerHTML = offers.recommendation(state);
    list.innerHTML = offers.offerList(state, brandURL);
    const url = new URL(location.href);
    if (quantity.value === '1') url.searchParams.delete('quantity');
    else url.searchParams.set('quantity', quantity.value);
    if (territory.value === 'standard') url.searchParams.delete('territory');
    else url.searchParams.set('territory', territory.value);
    history.replaceState(history.state, '', url.href);
  }

  form.addEventListener('change', refresh);
  form.addEventListener('submit', event => {
    event.preventDefault();
    refresh();
  });
})();
