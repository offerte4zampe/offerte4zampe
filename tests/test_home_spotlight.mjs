import test from 'node:test';
import assert from 'node:assert/strict';
import spotlight from '../automation/home_spotlight.cjs';

const {rankSpotlights} = spotlight;
const checked = '2026-12-21T15:00:00Z';
const now = Date.parse(checked);
const offer = {
  id: 'bauzaar:50g', merchant_id: 'bauzaar', merchant: 'Bauzaar',
  product_id: 'exact-50g', product_url: '/prodotto/snack-50-g',
  product_identity_verified: true, available: true, price: 1.39,
  checked_at: checked, quantity: {verified: true}, shipping_weight_kg: .05,
};
const alternative = {
  ...offer, id: 'animaliapet:50g', merchant_id: 'animaliapet', merchant: 'Animaliapet', price: 2.50,
};
const rules = {
  checked_at: checked,
  merchants: {
    bauzaar: {fee: 6.90, max_shipping_weight_kg: 35},
    animaliapet: {fee: 5.99, max_shipping_weight_kg: 30},
  },
};

test('one package uses exact cents including each shop delivery fee', () => {
  const [picked] = rankSpotlights([offer, alternative], rules, now);
  assert.equal(picked.offer_id, offer.id);
  assert.equal(picked.other_offer_id, alternative.id);
  assert.equal(picked.total_cents, 829);
  assert.equal(picked.other_total_cents, 849);
  assert.equal(picked.savings_cents, 20);
  assert.ok(Math.abs(picked.savings_pct - 2.3557126) < .000001);
});

test('unknown, stale, unavailable, or differently matched offers cannot make a comparison', () => {
  for (const candidate of [
    {...alternative, shipping_weight_kg: undefined},
    {...alternative, available: false},
    {...alternative, quantity: {verified: false}},
    {...alternative, product_identity_verified: false},
    {...alternative, product_id: 'other-format'},
    {...alternative, checked_at: '2026-12-20T15:00:00Z'},
    {...alternative, merchant_id: 'unknown-shop'},
    {...alternative, id: 'bauzaar:duplicate', merchant_id: 'bauzaar'},
  ]) {
    assert.deepEqual(rankSpotlights([offer, candidate], rules, now), []);
  }
  const expired = {...rules, merchants: {...rules.merchants, animaliapet: {fee:5.99, verified_until:checked}}};
  assert.deepEqual(rankSpotlights([offer, alternative], expired, now), []);
});

test('store ranking follows delivered totals even when item price ranks the other way', () => {
  const otherRules = {...rules, merchants:{...rules.merchants, animaliapet:{fee:0}}};
  const [picked] = rankSpotlights([offer, alternative], otherRules, now);
  assert.equal(picked.offer_id, alternative.id);
  assert.equal(picked.total_cents, 250);
  assert.equal(picked.other_total_cents, 829);
});
