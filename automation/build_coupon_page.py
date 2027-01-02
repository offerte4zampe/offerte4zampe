"""Render cart-tested coupons and the explicit owner-confirmed restoration. Never renew evidence during a build."""
import datetime as dt
import json
import re
from html import escape as h
from pathlib import Path
from urllib.parse import urlsplit, parse_qs

ROOT = Path(__file__).resolve().parents[1]
HOSTS = {'bauzaar': 'www.bauzaar.it', 'isola': 'www.isoladeitesori.it', 'paco': 'www.pacopetshop.it', 'hygge': 'hyggepetfood.com'}


def visit_link(row):
    """Use only an explicitly recorded, validated official affiliate link."""
    direct = row['destination_url']
    affiliate = row.get('affiliate_url')
    if not affiliate:
        return direct, 'noopener noreferrer'
    u = urlsplit(affiliate)
    q = parse_qs(u.query, keep_blank_values=True)
    valid = (row['shop'] == 'hygge' and u.scheme == 'https'
             and u.netloc == 'www.awin1.com' and u.path == '/cread.php'
             and not u.fragment and not any(c.isspace() or ord(c) < 32 for c in affiliate)
             and q.get('awinmid') == ['121988'] and q.get('awinaffid') == ['3126265']
             and q.get('ued') == [direct]
             and urlsplit(direct).scheme == 'https'
             and urlsplit(direct).netloc == HOSTS['hygge'])
    if not valid:
        raise ValueError('Invalid official coupon affiliate URL')
    return affiliate, 'sponsored nofollow noopener noreferrer'


def stamp(value):
    date = dt.datetime.fromisoformat(value.replace('Z', '+00:00'))
    if date.tzinfo is None:
        raise ValueError('Timezone required')
    return date


def owner_confirmed(row, now):
    try:
        return (row["code"] == "CIOTOLA30" and row["shop"] == "hygge"
                and row["status"] == "owner_confirmed" and row["publication_allowed"] is True
                and bool(row["owner_confirmation"]["note"])
                and dt.date.fromisoformat(row["owner_confirmation"]["date"]) == dt.date(2026, 11, 7)
                and stamp(row["recheck_after"]) == dt.datetime.combine(
                    dt.date.fromisoformat(row["owner_confirmation"]["date"]) + dt.timedelta(days=14),
                    dt.time.min, tzinfo=dt.timezone.utc)
                and stamp(row["starts_at"]) <= now < stamp(row["expires_at"])
                and all(urlsplit(row[k]).scheme == "https" and urlsplit(row[k]).netloc == HOSTS["hygge"]
                        for k in ["source_url", "destination_url"]))
    except (KeyError, ValueError, TypeError, AttributeError):
        return False


def eligible(row, now):
    if owner_confirmed(row, now):
        return True
    try:
        proof = row['cart_test']
        verified = stamp(row['verified_at'])
        end = min(stamp(row['expires_at']), stamp(row['recheck_after']), verified + dt.timedelta(hours=48))
        return (row['status'] == 'cart_tested' and row['publication_allowed'] is True
                and stamp(row['starts_at']) <= now < end and verified <= now
                and re.fullmatch(r'(?=.{2,40}\Z)[A-Z0-9_-]+!?', row['code']) is not None
                and proof['code'] == row['code'] and proof['currency'] == 'EUR'
                and proof.get('scope', 'line') in ('line', 'cart_products')
                and type(proof['before_cents']) is int and type(proof['after_cents']) is int
                and 0 < proof['after_cents'] < proof['before_cents']
                and bool(proof['product']) and bool(proof['variant'])
                and all(urlsplit(row[k]).scheme == 'https' and urlsplit(row[k]).netloc == HOSTS[row['shop']]
                        for k in ['source_url', 'destination_url']))
    except (KeyError, ValueError, TypeError, AttributeError):
        return False



def shop_logo(row):
    shop = row['shop']
    if shop not in HOSTS:
        raise ValueError('Unknown coupon shop')
    if not (ROOT/'site/assets/shops'/f'{shop}.svg').is_file():
        return ''
    return (f'<span class="shop-logo"><img src="assets/shops/{h(shop)}.svg" '
            f'alt="Logo {h(row["merchant"])}" width="112" height="62"></span>')


def render_card(row, now=None):
    visit_url, visit_rel = visit_link(row)
    now = now or dt.datetime.now(dt.timezone.utc)
    if row.get('status') == 'owner_confirmed':
        label = ('Da riconfermare' if now >= stamp(row['recheck_after'])
                 else 'Codice concordato con il partner · confermato dal titolare')
        return f'''<article class="coupon" data-shop="{h(row['shop'])}" data-valid-until="{h(row['expires_at'])}" data-recheck-after="{h(row['recheck_after'])}">
<div class="shop"><div><strong>{h(row['merchant'])}</strong><small>Negozio partner</small></div></div>
<div class="discount">{h(row['benefit'])}</div><h2>{h(row['title'])}</h2><p class="description">{h(row['description'])}</p>
<span class="status">{h(label)}</span>
<div class="card-tail"><div class="code-row"><code>{h(row['code'])}</code><button class="copy" data-code="{h(row['code'])}" aria-label="Copia il codice {h(row['code'])}">Copia codice</button></div>
<a class="shop-button coupon-visit" href="{h(visit_url, quote=True)}" target="_blank" rel="{visit_rel}">Vai al negozio ↗</a>
<details><summary>Condizioni del codice</summary><p>{h(row['conditions'])}</p><p>Verifica precedente confermata dal titolare. Nessuna nuova prova nel carrello documentata in questo aggiornamento.</p></details>
<p class="footnote">Scade il {h(row['expires_label'])}.</p></div></article>'''
    p = row['cart_test']
    scope = p.get('scope', 'line')
    if scope not in ('line', 'cart_products'):
        raise ValueError('Unknown coupon proof scope')
    amount_label = ('Totale prodotti del carrello' if scope == 'cart_products'
                    else 'Prezzo della riga')
    money = lambda n: f'{n/100:.2f}'.replace('.', ',') + ' €'
    until = min(stamp(row['expires_at']), stamp(row['recheck_after']), stamp(row['verified_at']) + dt.timedelta(hours=48)).isoformat()
    return f'''<article class="coupon" data-shop="{h(row['shop'])}" data-valid-until="{h(until)}">
<div class="shop">{shop_logo(row)}<div><strong>{h(row['merchant'])}</strong><small>Negozio partner</small></div></div>
<div class="discount">{h(row['benefit'])}</div><h2>{h(row['title'])}</h2><p class="description">{h(row['description'])}</p><span class="status">Provato nel carrello · {h(row['checked_date'])}</span>
<div class="card-tail"><div class="code-row"><code>{h(row['code'])}</code><button class="copy" data-code="{h(row['code'])}" aria-label="Copia il codice {h(row['code'])}">Copia codice</button></div>
<a class="shop-button coupon-visit" href="{h(visit_url, quote=True)}" target="_blank" rel="{visit_rel}">Vai alla selezione del negozio ↗</a>
<details><summary>Condizioni e prova effettuata</summary><p>{h(row['conditions'])}</p><p><strong>Prova su:</strong> {h(p['product'])}, {h(p['variant'])}. {amount_label} da {money(p['before_cents'])} a {money(p['after_cents'])}. {h(p.get('note', ''))}</p><p>Questa prova riguarda il prodotto indicato, non ogni possibile carrello. Prezzi e disponibilità possono cambiare. Spedizione esclusa.</p><p><a href="{h(row['source_url'], quote=True)}" target="_blank" rel="noopener noreferrer">Condizioni pubblicate dal negozio</a></p></details>
<p class="footnote">Scade il {h(row['expires_label'])}. Ultima prova: {h(row['checked_date'])}.</p></div></article>'''


def build(now=None):
    now = now or dt.datetime.now(dt.timezone.utc)
    data = json.loads((ROOT/'automation/coupons.json').read_text())
    rows = [r for r in data['coupons'] if eligible(r, now)]
    cards = ''.join(render_card(r, now) for r in rows)
    shell = (ROOT/'automation/coupon-layout.html').read_text()
    body = shell.replace('<!-- COUPON_CARDS -->', cards)
    template = (ROOT/'site/chi-siamo.html').read_text()
    out = re.sub(r'<main\b.*?</main>', lambda _: '<main id="main" class="coupon-page">'+body+'</main>', template, flags=re.S)
    out = out.replace('https://offerte4zampe.it/chi-siamo', 'https://offerte4zampe.it/codici-sconto')
    out = re.sub(r'<title>.*?</title>', '<title>Codici sconto provati per animali | Offerte a 4 Zampe</title>', out)
    for key in ['name="description"', 'property="og:description"', 'property="og:title"']:
        out = re.sub('(<meta '+key+' content=")[^"]*', lambda m: m[1]+'Codici sconto per animali: condizioni, scadenze e prove nel carrello dei negozi.', out)
    out = out.replace('Gli altri collegamenti restano diretti.', 'Il link Hygge Pet Food è affiliato tramite Awin. Gli altri collegamenti restano diretti.')
    out = out.replace(' aria-current="page"', '')
    out = out.replace('</head>', '<link rel="stylesheet" href="assets/coupons.css?v=1"></head>')
    out = out.replace('</body>', '<script src="assets/coupons.js?v=1" defer></script></body>')
    (ROOT/'site/codici-sconto.html').write_text(out)
    print('Cart-tested coupons published:', len(rows))


if __name__ == '__main__':
    build()
