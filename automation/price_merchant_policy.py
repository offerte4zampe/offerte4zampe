"""Merchant-level allowlist for observed price history and price-derived alerts.

PRICE_TRACKING_ENABLED controls publication and the storefront features.
The current import merchants were reviewed separately from Amazon.
"""
import json
from pathlib import Path

PRICE_HISTORY_ALLOWED = {
    'amazon': False,
    'bauzaar': True,
    'isola-dei-tesori': True,
    'paco': True,
    'webpet': True,
    'animaliapet': True,
    'hygge': True,
}
AMAZON_NAMES = {'amazon', 'amazon.it', 'amazon_italy'}

def price_history_allowed(merchant_id):
    return merchant_id is not None and PRICE_HISTORY_ALLOWED.get(str(merchant_id).strip().lower(), False) is True

def history_offer_allowed(offer_id):
    if not isinstance(offer_id, str) or ':' not in offer_id:
        return False
    merchant, key = offer_id.split(':', 1)
    return bool(key) and price_history_allowed(merchant)


def amazon_origin(offer):
    """Use offer provenance, independently of any outbound affiliate URL."""
    fields = [offer.get(key) for key in ('merchant_id', 'merchant', 'source_type', 'source')]
    fields.append(str(offer.get('id') or '').split(':', 1)[0])
    return any(str(value or '').strip().lower() in AMAZON_NAMES for value in fields)


def offer_history_allowed(offer):
    offer_id, merchant = offer.get('id'), offer.get('merchant_id')
    return (history_offer_allowed(offer_id)
            and offer_id.split(':', 1)[0].strip().lower() == str(merchant).strip().lower()
            and not amazon_origin(offer))


if __name__ == '__main__':
    config = json.loads((Path(__file__).resolve().parents[1] / 'wrangler.jsonc').read_text())
    print('true' if config['vars']['PRICE_TRACKING_ENABLED'] == 'true' else 'false')
