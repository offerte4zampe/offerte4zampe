"""Generate crawlable category pages from the same merchant catalog used by the UI."""
import gzip
import json
import math
import re
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from html import escape as h
from urllib.parse import quote

try:
    from automation.list_schema import append_list_schema
except ImportError:
    from list_schema import append_list_schema


try:
    from automation.report_link import error_link
except ImportError:
    from report_link import error_link

try:
    from .product_link import product_url
    from .build_home_data import DEMAND_CHECKED, DEMAND_EXPIRES, DEMAND_PRODUCTS
    from .build_product_pages import fresh
    from .display_time import format_timestamp
except ImportError:
    from product_link import product_url
    from build_home_data import DEMAND_CHECKED, DEMAND_EXPIRES, DEMAND_PRODUCTS
    from build_product_pages import fresh
    from display_time import format_timestamp

# Search-specific navigation uses the existing comparator; no thin landing pages.
SEARCH_INTENTS = {
    'lettiere-gatti': [
        ('Lettiera in silicio', 'lettiera silicio', 'Controlla il volume dichiarato: litri e kg non sono intercambiabili.'),
        ('Lettiera vegetale e tofu', 'lettiera tofu', 'Verifica materiale, formato e indicazioni del produttore.'),
        ('Lettiera agglomerante', 'lettiera agglomerante', 'Confronta confezioni comparabili e aggiungi la spedizione.'),
    ],
    'crocchette-cani': [
        ('Crocchette 20 kg', 'crocchette 20 kg', 'Controlla ricetta, conservazione e prezzo al kg.'),
        ('Crocchette 12 kg', 'crocchette 12 kg', 'Confronta soltanto la stessa ricetta e la stessa linea.'),
        ('Crocchette per cani adulti', 'crocchette cani adulti', 'Cerca la ricetta abituale e scegli il formato esatto.'),
    ],
    'crocchette-gatti': [
        ('Crocchette sterilized', 'crocchette gatto sterilized', 'Verifica linea e fascia di età sulla confezione.'),
        ('Crocchette kitten', 'crocchette kitten', 'Le ricette kitten non sono intercambiabili con quelle adult.'),
        ('Crocchette per gatti adulti', 'crocchette gatti adulti', 'Seleziona marca, formato e ricetta esatti.'),
    ],
    'umido-cani': [
        ('Lattine di umido per cani', 'umido cani lattina', 'Controlla peso netto e numero di lattine.'),
        ('Vaschette di umido per cani', 'umido cani vaschetta', 'Verifica se il prezzo vale per una vaschetta o per una confezione multipla.'),
        ('Umido monoproteico per cani', 'umido cani monoproteico', 'Controlla la proteina indicata e il formato della ricetta.'),
    ],
    'umido-gatti': [
        ('Bustine di umido per gatti', 'umido gatti bustina', 'Confronta il peso per bustina e quello totale della confezione.'),
        ('Lattine di umido per gatti', 'umido gatti lattina', 'Verifica ricetta, consistenza e numero di lattine.'),
        ('Umido per gatti sterilizzati', 'umido gatti sterilizzati', 'Controlla a quale fase di vita è destinata la ricetta.'),
    ],
}


def intent_html(slug):
    rows = SEARCH_INTENTS.get(slug, [])
    if not rows:
        return ''
    links = ''.join(
        '<li><a href="/confronta-cibo?q=' + quote(query) + '">' + h(label) +
        '</a> — ' + h(description) + '</li>'
        for label, query, description in rows
    )
    return '<section aria-labelledby="ricerche-frequenti"><h2 id="ricerche-frequenti">Ricerche utili per confrontare i prodotti</h2><p>Esplora il catalogo per materiale, formato o linea. I risultati non sono classifiche dei prodotti più venduti.</p><ul>' + links + '</ul></section>'


def category_items(selected):
    """Structured lists link to canonical product pages, not affiliate destinations."""
    return [
        (o['title'] + ' — ' + (o.get('variant') or ''), 'https://offerte4zampe.it' + product_url(o))
        for o in selected if product_url(o).startswith('/prodotto/')
    ]

ROOT = Path(__file__).resolve().parents[1]
CATEGORIES = [
    ('crocchette-cani', 'Crocchette per cani: confronta i prezzi al kg', 'crocchette cani',
     ('cani > cibo > secco', 'crocchette cani', 'crocchette per cani'),
     'Confronta le crocchette per cani dello stesso formato tra negozi. Leggi il prezzo al kg e verifica il totale con la spedizione nella scheda prodotto.'),
    ('crocchette-gatti', 'Crocchette per gatti: confronta prezzi e formati', 'crocchette gatti',
     ('gatti > cibo > secco', 'crocchette gatti', 'crocchette per gatti'),
     'Confronta le offerte di crocchette per gatti per ricetta e formato. Verifica il prezzo al kg e apri le schede per controllare i costi di consegna.'),
    ('lettiere-gatti', 'Lettiere per gatti: confronta prezzi e offerte', 'lettiera', ('lettier',),
     'Cerchi una lettiera per gatti in offerta? Confronta la stessa confezione fra negozi, verifica il prezzo al kg o al litro e controlla la spedizione.'),
    ('umido-cani', 'Cibo umido per cani: confronta prezzi e formati', 'umido cani',
     ('cani > cibo > umido', 'umido cani', 'umido per cani', 'umido dietetico per cani',
      'cani > alimentazione > cibo umido', 'umido per cuccioli'),
     'Confronta i prezzi del cibo umido per cani. Controlla ricetta, peso netto e numero di lattine o vaschette, poi verifica il totale nel negozio.'),
    ('umido-gatti', 'Cibo umido per gatti: confronta prezzi e formati', 'umido gatti',
     ('gatti > cibo > umido', 'umido gatti', 'umido per gatti', 'umido dietetico per gatti',
      'gatti > cibo per gatti > cibo umido', 'umido per gattini'),
     'Confronta il prezzo del cibo umido per gatti tra negozi. Verifica il peso totale di bustine e lattine, il prezzo al kg e il costo di consegna.'),
]

CATEGORY_FORMATS = {
    'crocchette-cani': ('crocchette', 'cane'),
    'crocchette-gatti': ('crocchette', 'gatto'),
    'lettiere-gatti': ('lettiere', 'gatto'),
    'umido-cani': ('umido', 'cane'),
    'umido-gatti': ('umido', 'gatto'),
}

RELATED = {
    'crocchette-cani': (
        ('/blog/dove-comprare-crocchette-cani-miglior-prezzo/', 'Come confrontare i sacchi di crocchette'),
        ('/prezzo-confezione-o-prezzo-kg', 'Come si calcola il prezzo al kg'),
        ('/marca-royal-canin', 'Prezzi Royal Canin'),
        ('/marca-monge', 'Prezzi Monge'),
    ),
    'crocchette-gatti': (
        ('/marca-royal-canin', 'Prezzi Royal Canin'),
        ('/marca-monge', 'Prezzi Monge'),
    ),
    'lettiere-gatti': (
        ('/blog/lettiera-gatti-costo-mensile/', 'Calcola il costo mensile della lettiera'),
        ('/confrontare-prezzi-lettiere', 'Come confrontare litri, peso e spedizione'),
        ('/marca-biokat-s', "Prezzi delle lettiere Biokat’s"),
    ),
    'umido-cani': (
        ('/prezzo-confezione-o-prezzo-kg', 'Come si calcola il prezzo al kg'),
        ('/marca-monge', 'Ricette e formati Monge'),
    ),
    'umido-gatti': (
        ('/prezzo-confezione-o-prezzo-kg', 'Come si calcola il prezzo al kg'),
        ('/marca-royal-canin', 'Ricette e formati Royal Canin'),
    ),
}


def comparison_offers(product, offers_by_id):
    rows = (offers_by_id[oid] for oid in product.get('offer_ids', ()) if oid in offers_by_id)
    by_merchant = {}
    for offer in sorted(rows, key=lambda row: (row['price'], row['merchant'], row['id'])):
        if offer.get('quantity', {}).get('verified') is True:
            by_merchant.setdefault(offer['merchant_id'], offer)
    return list(by_merchant.values())


def select_comparisons(model, slug, generated_at, offers_by_id=None):
    """Choose existing comparable formats using the catalog's verified shop counts."""
    if model.get('generated_at') != generated_at:
        return []
    category, species = CATEGORY_FORMATS[slug]
    stamp = datetime.fromisoformat(generated_at)
    demand = {}
    if DEMAND_CHECKED <= stamp.date().isoformat() and stamp < datetime.fromisoformat(DEMAND_EXPIRES):
        demand = {key: position for position, key in enumerate(DEMAND_PRODUCTS)}

    def order(product):
        quantity = product['quantity']
        key = (product.get('gtin'), quantity.get('value'))
        priority = demand.get(key, len(demand)) if quantity.get('unit') == 'kg' else len(demand)
        return priority, -product['verified_shop_count'], product['name'].casefold(), product['slug']

    candidates = [
        p for p in model['products']
        if p.get('category') == category and p.get('species') == species
        and p.get('indexable') and p.get('verified_shop_count', 0) >= 2
        and p.get('quantity', {}).get('verified') is True
        and re.fullmatch(r'[a-z0-9-]{1,200}', p.get('slug', ''))
        and (offers_by_id is None or len(comparison_offers(p, offers_by_id)) >= 2)
    ]
    selected = []
    brands = Counter()
    for product in sorted(candidates, key=order):
        brand = product['brand'].casefold()
        if brands[brand] == 2:
            continue
        selected.append(product)
        brands[brand] += 1
        if len(selected) == 6:
            break
    return selected


def money(price):
    return f'{price:.2f}'.replace('.', ',') + ' €'


def unit_price_text(offer):
    if offer.get('quantity', {}).get('verified') is not True:
        return ''
    for unit in ('kg', 'l'):
        price = offer.get('unit_prices', {}).get(unit)
        if isinstance(price, (int, float)) and math.isfinite(price) and price > 0:
            return f'{money(price)}/{unit}'
    return ''


def time_html(value):
    return f'<time datetime="{h(value, quote=True)}">{h(format_timestamp(value))}</time>'


def comparison_html(products, offers_by_id=None):
    if not products:
        return ''
    entries = []
    for product in products:
        offers = comparison_offers(product, offers_by_id) if offers_by_id is not None else []
        count = len(offers) if offers_by_id is not None else product['verified_shop_count']
        prices = []
        for offer in offers:
            unit = unit_price_text(offer)
            unit_label = f' ({unit})' if unit else ''
            prices.append(f'{h(offer["merchant"])} {money(offer["price"])}{unit_label}')
        summary = '<br><span class="micro">' + ' · '.join(prices) + '</span>' if prices else ''
        entries.append(
            f'<li><a href="/prodotto/{product["slug"]}">{h(product["name"])}</a>'
            f' · {h(product["format"])} · {count} negozi al rilevamento{summary}</li>'
        )
    return (
        '<section class="panel" aria-labelledby="confronta-formati">'
        '<h2 id="confronta-formati">Confronta lo stesso formato in più negozi</h2>'
        '<p>Qui vedi il prezzo di una confezione, spedizione esclusa. Apri la scheda per vedere le '
        'rilevazioni per negozio e il totale con consegna quando calcolabile.</p>'
        f'<ul>{"".join(entries)}</ul></section>'
    )


def matches(offer, needles):
    category = offer.get('category', '').casefold()
    if 'umido' in category and re.search(r'\b(?:snack|semi[ -]+umido)\b', category):
        return False
    return any(n in category for n in needles)

def build():
    catalog=json.loads(gzip.decompress((ROOT/'site/data/catalog.json.gz').read_bytes()))
    model_path = ROOT / 'site/data/product-catalog.json.gz'
    model = json.loads(gzip.decompress(model_path.read_bytes())) if model_path.is_file() else {}
    template=(ROOT/'site/chi-siamo.html').read_text()
    stamp = catalog['generated_at']
    now = datetime.now(timezone.utc)
    for slug,title,query,needles,guide in CATEGORIES:
        candidates = [
            o for o in catalog['offers'] if o.get('available') is True
            and o.get('price', 0) > 0 and math.isfinite(o['price'])
            and o.get('url', '').startswith('https://') and matches(o, needles)
            and fresh(o, now)
        ]
        candidates.sort(key=lambda o:(o['title'].casefold(), o.get('variant',''), o['merchant']))
        # Rotate sources for a readable selection, not a ranking of incomparable packages.
        groups={m:[o for o in candidates if o['merchant']==m] for m in sorted({o['merchant'] for o in candidates})}
        selected=[]
        while len(selected)<24 and any(groups.values()):
            for group in groups.values():
                if group and len(selected)<24: selected.append(group.pop(0))
        cards=[]
        for o in selected:
            price = money(o['price'])
            unit = unit_price_text(o)
            unit_label = f' · {unit}' if unit else ''
            format_label = o.get('canonical_format') or o.get('variant') or 'Formato da verificare'
            path = product_url(o)
            target = path if path.startswith('/prodotto/') else '/confronta-cibo?q=' + quote(o['title'])
            cards.append(
                f'<article class="panel"><p class="micro">{h(o["merchant"])} · {h(o.get("brand", ""))}</p>'
                f'<h3><a class="product-title-link" href="{h(target, quote=True)}">{h(o["title"])}</a></h3>'
                f'<p>{h(format_label)}</p><p><strong>{price}</strong>{unit_label}</p>'
                f'<p class="micro">Rilevazione: {time_html(o["checked_at"])} · spedizione esclusa</p>'
                f'<a class="btn" href="{h(target, quote=True)}">Vedi formato e offerte →</a> '
                f'<a href="{h(o.get("affiliate_url") or o["url"],quote=True)}" rel="sponsored noopener noreferrer" '
                f'target="_blank">Vedi nel negozio ↗</a>{error_link(o)}</article>'
            )
        links = ' · '.join(f'<a href="/{s}">{h(t)}</a>' for s, t, *_ in CATEGORIES if s != slug)
        links += ''.join(f' · <a href="{path}">{h(label)}</a>' for path, label in RELATED[slug])
        offers_by_id = {o['id']: o for o in candidates}
        products = select_comparisons(model, slug, stamp, offers_by_id)
        comparisons = comparison_html(products, offers_by_id)
        body = (
            f'<main id="main"><section class="pagehero"><div class="wrap"><h1>{h(title)}</h1><p>{h(guide)}</p>'
            f'<p class="micro">Ultimo aggiornamento del catalogo: {time_html(stamp)} (ora italiana).</p>'
            f'<a class="btn" href="/confronta-cibo?q={quote(query)}">Cerca nel comparatore →</a></div></section>'
            f'<section class="section"><div class="wrap">{comparisons}'
            f'<h2>Offerte rilevate nei negozi</h2><p>{len(candidates)} offerte disponibili all’ultima rilevazione in questa categoria. '
            'Qui vedi una selezione per negozio. Confronta lo stesso formato per valutare la convenienza.</p>'
            '<p class="notice">Prezzi e disponibilità possono cambiare. Verifica ricetta, formato, spedizione e prezzo finale nel negozio. Non confrontiamo tutto il mercato. I link Bauzaar e Isola dei Tesori sono commerciali: possiamo ricevere una commissione, senza costi aggiuntivi per te.</p>'
            f'<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:20px">{"".join(cards) or "<p>Nessuna offerta disponibile in questa rilevazione. Usa il comparatore per controllare il catalogo.</p>"}</div>'
            f'{intent_html(slug)}<h2>Categorie, marche e guide</h2><p>{links}</p>'
            '<h2>Come leggiamo i prezzi</h2><p>Il prezzo al kg usa il peso netto verificato della confezione completa. '
            'Se la lettiera dichiara solo il volume, mostriamo il prezzo al litro quando disponibile. '
            'Per valutare diete veterinarie, segui le indicazioni del veterinario. '
            '<a href="/chi-siamo">Leggi il metodo di confronto</a>.</p></div></section></main>'
        )
        page=re.sub(r'<main\b.*?</main>',lambda _:body,template,flags=re.S)
        page=re.sub(r'<title>.*?</title>',f'<title>{h(title)} | Offerte a 4 Zampe</title>',page)
        page=re.sub(r'(<meta (?:name="description"|property="og:description") content=")[^"]*',lambda m:m[1]+h(guide,quote=True),page)
        page=re.sub(r'(<meta property="og:title" content=")[^"]*',lambda m:m[1]+h(title+' | Offerte a 4 Zampe',quote=True),page)
        page=page.replace('https://offerte4zampe.it/chi-siamo',f'https://offerte4zampe.it/{slug}')
        page=page.replace(' aria-current="page"','')
        items = [(p['name'], 'https://offerte4zampe.it/prodotto/' + p['slug']) for p in products]
        seen = {url for _, url in items}
        for label, url in category_items(selected):
            if url not in seen:
                items.append((label, url))
                seen.add(url)
        page = append_list_schema(page, title, items)
        (ROOT/f'site/{slug}.html').write_text(page)
    print(f'Generated {len(CATEGORIES)} category pages from {len(catalog["offers"])} offers')
if __name__=='__main__': build()
