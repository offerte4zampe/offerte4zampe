import unittest
from automation.brand_landings import brand_pages
from automation.apply_brand_links import apply
class BrandLandingTests(unittest.TestCase):
    def test_threshold_exact_names_and_preserved_legacy_slugs(self):
        offers=[{'brand':name} for name,count in [('Royal Canin',5),('royal-canin',5),('Élite & Cane',6),('Small',4)] for _ in range(count)]
        pages=dict((name,slug) for slug,name in brand_pages(offers))
        self.assertEqual(pages['Royal Canin'],'royal-canin')
        self.assertNotIn('royal-canin',pages)
        self.assertEqual(pages['Élite & Cane'],'elite-cane')
        self.assertNotIn('Small',pages)
        self.assertEqual(len(set(pages.values())),len(pages))
    def test_internal_brand_queries_and_home_are_canonical_and_idempotent(self):
        html='<main><div id="home-brands"><a href="confronta-cibo.html?brand=Marca">Marca</a></div><a href="https://shop.test/?brand=Marca">Negozio</a></main>'
        pages={'Marca':'/marca-marca'}
        out=apply(html,pages)
        self.assertIn('href="/marca-marca"',out)
        self.assertIn('https://shop.test/?brand=Marca',out)
        self.assertIn('home-all-brands',out)
        self.assertNotIn('<summary>Tutte le marche',out)
        self.assertEqual(out.count('>Marca</a>'),1)
        self.assertEqual(out,apply(out,pages))

    def test_explicit_search_control_is_not_rewritten_to_its_own_landing(self):
        pages={'Farmina':'/marca-farmina'}
        html='<a href="/confronta-cibo?brand=Farmina" data-brand-search>Confronta</a><a href="/confronta-cibo?brand=Farmina">Farmina</a>'
        out=apply(html,pages)
        self.assertIn('href="/confronta-cibo?brand=Farmina" data-brand-search',out)
        self.assertIn('href="/marca-farmina">Farmina',out)
        self.assertEqual(out,apply(out,pages))

    def test_only_an_actual_intent_attribute_preserves_search(self):
        for attrs in ['data-brand-search-label="x"','title="data-brand-search"']:
            html=f'<a {attrs} href="/confronta-cibo?brand=Farmina">Farmina</a>'
            self.assertIn('href="/marca-farmina"',apply(html,{'Farmina':'/marca-farmina'}))
        external='<a data-brand-search href="https://shop.example/?brand=Farmina">Shop</a>'
        self.assertEqual(apply(external,{'Farmina':'/marca-farmina'}),external)
