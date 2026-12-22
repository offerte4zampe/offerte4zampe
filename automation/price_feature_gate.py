"""Publish the price features only for permitted merchants.
Run on a disposable deployment working tree only, AFTER generation and BEFORE asset upload.
"""
import gzip
import json
import os
import re
from pathlib import Path
try:
    from .price_merchant_policy import history_offer_allowed, offer_history_allowed
    from .update_history import write_shards
except ImportError:
    from price_merchant_policy import history_offer_allowed, offer_history_allowed
    from update_history import write_shards

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "site"
HISTORICAL_PAGES = {"osservatorio-prezzi.html", "leggere-storico-prezzi.html", "preferiti.html"}
HISTORICAL_DATA = {"price-history.json.gz", "price-observatory.json"}
PRICE_FEATURE_SECTION = re.compile(r'<!-- price-feature:start -->.*?<!-- price-feature:end -->', re.S)
PRICE_FEATURE_BOOTSTRAP = '<script>window.O4ZPriceTrackingEnabled=true</script>'

def enabled():
    return os.environ.get("PRICE_TRACKING_ENABLED", "false").lower() == "true"

def redact_html(html):
    """Omit complete optional components and keep the remaining copy readable."""
    html = PRICE_FEATURE_SECTION.sub('', html).replace(PRICE_FEATURE_BOOTSTRAP, '')
    # Preserve the parent nav/list layout; remove the entire anchor only.
    html = re.sub(r'<a\b[^>]*href=["\'][^"\']*(?:osservatorio-prezzi|leggere-storico-prezzi|/preferiti)(?:\.html)?[^"\']*["\'][^>]*>.*?</a>', '', html, flags=re.I|re.S)
    # Do not recreate historical indicators as allegedly verified retailer discounts.
    html = re.sub(r'<(?:div|section)\b[^>]*class=["\'][^"\']*(?:observed-history|history-chart|history-summary)[^"\']*["\'][^>]*>.*?</(?:div|section)>', '', html, flags=re.I|re.S)
    html = re.sub(r'<div\b[^>]*data-history-offer=[^>]*>\s*</div>', '', html, flags=re.I)
    replacements = [
        (r'(?i)\bminimo\s+storico\b', 'minimo di mercato'),
        (r'(?i)\bmassimo\s+storico\b', 'massimo di mercato'),
        (r'(?i)\blo\s+storico\s+(?:(?:dei|del|di)\s+)?prezz\w*\b', 'i prezzi correnti'),
        (r'(?i)\bstorico\s+(?:(?:dei|del|di)\s+)?prezz\w*\b', 'prezzi correnti'),
        (r'(?i)\bprezzo storico\b', 'prezzo archiviato'),
        (r'(?i), consultare lo storico osservato(?= o aggiungere)', ''),
        (r'(?i)\bCodici e storico\b', 'Codici e confronti'),
        (r'(?i)\s+Lo storico conserva minimi e massimi giornalieri[^<]*?Le rilevazioni mancanti restano mancanti\.', ''),
        (r'(?i)\b(?:avvisi?\s+(?:di\s+)?prezzo|alert\s+(?:di\s+)?prezzo|prezzo\s+desiderato|soglia\s+di\s+prezzo)\b', ''),
        (r'(?i)\b(?:buon\s+momento\s+per\s+comprare|prezzo\s+pi[uù]\s+basso\s+di\s+sempre)\b', ''),
        (r'(?i)\b(?:ribassi?\s+(?:storici?|di\s+prezzo)|monitoraggio\s+(?:dei\s+)?prezzi|monitora(?:re)?\s+(?:il|i|l.andamento\s+dei)\s+prezz\w*)\b', ''),
    ]
    # Previously published privacy wording must not promise the disabled target feature.
    html = re.sub(r'<h2>Preferiti[^<]*</h2>\s*<p>.*?</p>', '', html, flags=re.I|re.S)
    for pattern, replacement in replacements:
        html = re.sub(pattern, replacement, html)
    return html

def filter_aggregate_history(product, tracking):
    offers = product.get('offers', [])
    ids = product.get('offer_ids') or [offer.get('id') for offer in offers]
    if (not tracking or not ids or not all(history_offer_allowed(oid) for oid in ids)
            or not all(offer_history_allowed(offer) for offer in offers)):
        product.pop('history', None)


def filter_published_data(site, tracking):
    data = site / 'data'
    for path in (data / 'canonical-products').glob('*.json'):
        products = json.loads(path.read_text(encoding='utf-8'))
        for product in products.values():
            filter_aggregate_history(product, tracking)
        path.write_text(json.dumps(products, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    snapshot = data / 'product-catalog.json.gz'
    if snapshot.exists():
        catalog = json.loads(gzip.decompress(snapshot.read_bytes()))
        for product in catalog.get('products', []):
            filter_aggregate_history(product, tracking)
        if not tracking:
            catalog.pop('price_history_relation', None)
        snapshot.write_bytes(gzip.compress(json.dumps(catalog, ensure_ascii=False, separators=(',', ':')).encode(), mtime=0))
    if not tracking:
        return
    archive = data / 'price-history.json.gz'
    if archive.exists():
        history = json.loads(gzip.decompress(archive.read_bytes()))
        rows = {oid: records for oid, records in history['offers'].items() if history_offer_allowed(oid)}
        history['offers'] = rows
        history['identities'] = {oid: key for oid, key in history.get('identities', {}).items() if oid in rows}
        archive.write_bytes(gzip.compress(json.dumps(history, separators=(',', ':')).encode(), mtime=0))
        write_shards(history, data / 'history')


def apply(site=SITE):
    tracking = enabled()
    filter_published_data(site, tracking)
    if tracking:
        # Browser widgets are opt-in only; Worker must have the same runtime flag.
        for path in site.rglob("*.html"):
            html = path.read_text(encoding="utf-8")
            if "O4ZPriceTrackingEnabled" not in html:
                path.write_text(html.replace("<head>", "<head>"+PRICE_FEATURE_BOOTSTRAP, 1), encoding="utf-8")
        return {"enabled": True, "removed_assets": 0, "processed_html": 0}
    # Delete only from the disposable *deploy workspace*; do not commit deletions.
    removed = 0
    for name in HISTORICAL_DATA:
        path = site / "data" / name
        if path.is_file(): path.unlink(); removed += 1
    for directory in [site / "data" / "history"]:
        if directory.is_dir():
            for path in directory.rglob("*"):
                if path.is_file(): path.unlink(); removed += 1
    for name in HISTORICAL_PAGES:
        path = site / name
        if path.exists(): path.unlink(); removed += 1
    changed = 0
    for path in site.rglob("*.html"):
        before = path.read_text(encoding="utf-8")
        after = redact_html(before)
        if before != after:
            path.write_text(after, encoding="utf-8")
            changed += 1
    return {"enabled": False, "removed_assets": removed, "processed_html": changed}

if __name__ == "__main__":
    if not os.environ.get("O4Z_DISPOSABLE_BUILD") == "1":
        raise SystemExit("Refusing to mutate tracked snapshots: run only in disposable deploy build (O4Z_DISPOSABLE_BUILD=1)")
    print("Price-feature deploy gate:", apply())
