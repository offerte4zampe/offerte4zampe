import datetime
import unittest
from automation.build_line_pages import select,render,species,verified_pack
class LinePagesTests(unittest.TestCase):
 def test_explicit_line_and_freshness_not_fuzzy_recipe(self):
  now=datetime.datetime.now(datetime.timezone.utc)
  base=dict(id='a',brand='Monge',title='Monge BWild Grain Free 2 kg',merchant='A',price=10,available=True,url='https://example.com/a',checked_at=now.isoformat(),weight_kg=2)
  bad=[base|dict(title='Monge Natural'),base|dict(brand='Other BWild'),base|dict(title='Monge BWildcard'),base|dict(available=False),base|dict(price=float('nan')),base|dict(checked_at='2020-01-01T00:00:00Z')]
  rows,picked=select([base,base|dict(id='b',merchant='B',title='Monge BWild Low Grain 4 kg')]+bad,now)
  self.assertEqual(len(rows),2);self.assertEqual([o['id'] for o in picked],['a','b'])
 def test_low_coverage_hides_prices_and_uses_noindex(self):
  template='<title>x</title><meta name="robots" content="index,follow"><link rel="canonical" href="https://offerte4zampe.it/chi-siamo"><main>x</main>'
  html=render(template,{'offers':[]})
  self.assertIn('noindex,follow',html);self.assertNotIn('catalog-price',html)

 def test_internal_exact_ids_and_html_escaping_on_publishable_selection(self):
  now=datetime.datetime.now(datetime.timezone.utc)
  offers=[dict(id=f'shop:{i}',brand='Monge BWild',title=f'Monge BWild <script> {i}',merchant='A' if i%2 else 'B',price=10,available=True,url='https://example.com/a',checked_at=now.isoformat(),variant='2 kg',weight_kg=2) for i in range(12)]
  template='<title>x</title><meta name="robots" content="index,follow"><link rel="canonical" href="https://offerte4zampe.it/chi-siamo"></head><main>x</main>'
  html=render(template,{'offers':offers},now)
  self.assertEqual(html.count('class="catalog-card"'),12)
  self.assertIn('prodotto.html?id=shop%3A0',html)
  self.assertNotIn('<script> 0',html)
  self.assertIn('https://offerte4zampe.it/linea-monge-bwild',html)
  self.assertIn('BreadcrumbList',html)

 def test_species_requires_unambiguous_explicit_evidence(self):
  for row,expected in [({'category':'Gatti > Cibo','title':'Monge BWild Adult'},'gatti'),({'title':'Monge BWild Dog Adult'},'cani'),({'category':'Cani','title':'Monge BWild Cat Adult'},'da-verificare'),({'title':'Monge BWild Adult'},'da-verificare'),({'title':'Monge BWild catfish'},'da-verificare')]:
   with self.subTest(row=row):self.assertEqual(species(row),expected)

 def test_pack_proof_missing_or_conflicting_never_becomes_verified(self):
  for row in [{},{'quantity':None},{'quantity_verified':True,'quantity':{'verified':False}},{'quantity_verified':False,'quantity':{'verified':True}}]:
   self.assertFalse(verified_pack(row))
  self.assertTrue(verified_pack({'quantity':{'verified':True}}))

 def test_species_sections_preserve_exact_offer_set_and_precede_editorial_text(self):
  from html.parser import HTMLParser
  now=datetime.datetime.now(datetime.timezone.utc)
  offers=[dict(id=f'shop:{i}',brand='Monge',title=f'Monge BWild Adult {i}',category='Gatti' if i%2 else 'Cani',merchant='A' if i%2 else 'B',price=10,available=True,url='https://example.com/a',checked_at=now.isoformat(),variant='2 kg',weight_kg=2,quantity={'verified':True},canonical_format='2 kg') for i in range(12)]
  template='<title>x</title><meta name="robots" content="index,follow"><link rel="canonical" href="https://offerte4zampe.it/chi-siamo"></head><main>x</main>'
  html=render(template,{'offers':offers},now)
  self.assertIn('href="#gatti"',html);self.assertIn('href="#cani"',html)
  self.assertLess(html.index('class="catalog-card"'),html.index('Una linea, prodotti diversi'))
  class Links(HTMLParser):
   def __init__(self):super().__init__();self.links=[]
   def handle_starttag(self,tag,attrs):
    a=dict(attrs)
    if tag=='a' and a.get('class')=='product-title-link':self.links.append(a['href'])
  links=Links();links.feed(html)
  self.assertCountEqual(links.links,['prodotto.html?id=shop%3A'+str(i) for i in range(12)])
  self.assertEqual(html.count('class="catalog-card"'),12)
  self.assertIn('Formati riportati: 2 kg.',html)

 def test_unverified_weight_does_not_publish_cost_per_kg_or_verified_format(self):
  now=datetime.datetime.now(datetime.timezone.utc)
  offers=[dict(id=f'shop:{i}',brand='Monge',title=f'Monge BWild Adult {i}',category='Gatti',merchant='A' if i%2 else 'B',price=10,available=True,url='https://example.com/a',checked_at=now.isoformat(),weight_kg=2,quantity={'verified':False},canonical_format='2 kg') for i in range(12)]
  html=render('<title>x</title><meta name="robots" content="index,follow"><main>x</main>',{'offers':offers},now)
  self.assertNotIn('5.00 €/kg',html);self.assertNotIn('Formati riportati:',html)
  self.assertEqual(html.count('Peso netto non verificato: costo/kg non calcolato'),12)
