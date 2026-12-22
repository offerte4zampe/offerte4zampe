// Rank identical packages by the totals for one standard delivery.
const {shipping} = require('../site/assets/trade.js');
const {readFileSync} = require('node:fs');

const HOUR = 3600000;
const DAY = 24 * HOUR;

function validUntil(offer, rule, rules) {
  const expiry = [
    Date.parse(offer.checked_at) + 12 * HOUR,
    rule.verified_until == null
      ? Date.parse(rule.checked_at || rules.checked_at) + (rules.verification_max_age_days ?? 7) * DAY
      : Date.parse(rule.verified_until),
  ];
  if (offer.source_checked_at) expiry.push(Date.parse(offer.source_checked_at) + 12 * HOUR);
  if (rule.valid_to != null) expiry.push(Date.parse(rule.valid_to));
  if (offer.shipping_weight_checked_at) {
    expiry.push(Date.parse(offer.shipping_weight_checked_at) + 7 * DAY);
  }
  return Math.min(...expiry);
}

function rankSpotlights(offers, rules, now) {
  const comparisons = new Map();
  for (const offer of offers) {
    if (!offer.product_id || offer.product_identity_verified !== true ||
        offer.quantity?.verified !== true || offer.weight_conflict || offer.available !== true ||
        !/^\/prodotto\/[a-z0-9-]+$/.test(offer.product_url || '')) continue;
    const quote = shipping(offer, rules, 1, 'standard', now);
    if (quote.status !== 'exact') continue;
    const expires = validUntil(offer, quote.rule, rules);
    if (!Number.isFinite(expires) || expires <= now) continue;
    const total = Math.round(quote.total * 100);
    if (!Number.isSafeInteger(total) || total <= 0) continue;
    const stores = comparisons.get(offer.product_id) || new Map();
    const previous = stores.get(offer.merchant_id);
    if (!previous || total < previous.total || (total === previous.total && offer.id < previous.offer.id)) {
      stores.set(offer.merchant_id, {offer, total, expires});
    }
    comparisons.set(offer.product_id, stores);
  }

  const results = [];
  for (const stores of comparisons.values()) {
    const [best, reference] = [...stores.values()].sort((a, b) =>
      a.total - b.total || a.offer.id.localeCompare(b.offer.id));
    if (!reference || best.total >= reference.total) continue;
    const saving = reference.total - best.total;
    results.push({
      offer_id: best.offer.id,
      other_offer_id: reference.offer.id,
      other_merchant: reference.offer.merchant,
      total_cents: best.total,
      other_total_cents: reference.total,
      savings_cents: saving,
      savings_pct: saving * 100 / reference.total,
      valid_until: new Date(Math.min(best.expires, reference.expires)).toISOString(),
    });
  }
  return results.sort((a, b) =>
    b.savings_cents - a.savings_cents || b.savings_pct - a.savings_pct || a.offer_id.localeCompare(b.offer_id));
}

if (require.main === module) {
  const {offers, rules, now} = JSON.parse(readFileSync(0, 'utf8'));
  process.stdout.write(JSON.stringify(rankSpotlights(offers, rules, now)));
}
module.exports = {rankSpotlights};
