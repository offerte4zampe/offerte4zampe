import unittest
from automation.build_category_pages import (
    CATEGORIES, SEARCH_INTENTS, category_items, comparison_html, intent_html, matches,
    select_comparisons, unit_price_text,
)


class CategoryIntentSeoTests(unittest.TestCase):
    def test_each_category_has_relevant_existing_comparator_links(self):
        for slug, *_ in CATEGORIES:
            self.assertEqual(len(SEARCH_INTENTS[slug]), 3)
            html = intent_html(slug)
            self.assertIn('aria-labelledby="ricerche-frequenti"', html)
            self.assertEqual(html.count('href="/confronta-cibo?q='), 3)
            self.assertNotIn('migliori prodotti', html.lower())

    def test_structured_items_only_use_internal_verified_canonical_slugs(self):
        offers = [
            {'title': 'Monge 12 kg', 'variant': '12kg', 'product_slug': 'monge-12-kg', 'affiliate_url': 'https://affiliate.example/?a=1'},
            {'title': 'Unknown product', 'variant': '', 'product_slug': 'https://evil.example/', 'affiliate_url': 'https://affiliate.example/?a=2'}
        ]
        items = category_items(offers)
        self.assertEqual(items, [('Monge 12 kg — 12kg', 'https://offerte4zampe.it/prodotto/monge-12-kg')])
        self.assertNotIn('affiliate.example', str(items))

    def test_comparisons_prefer_checked_demand_and_require_two_verified_shops(self):
        stamp = '2026-12-19T11:59:35+00:00'
        monge = {
            'slug': 'monge-sterilised-pollo-1-5-kg', 'name': 'Monge Sterilised Pollo',
            'brand': 'Monge', 'gtin': '08009470011938', 'format': '1,5 kg',
            'quantity': {'value': 1.5, 'unit': 'kg', 'verified': True},
            'category': 'crocchette', 'species': 'gatto', 'indexable': True,
            'verified_shop_count': 2,
        }
        royal = {
            **monge, 'slug': 'royal-canin-sterilised-2-kg', 'name': 'Royal Canin Sterilised',
            'brand': 'Royal Canin', 'gtin': '03182550737593', 'format': '2 kg',
            'quantity': {'value': 2, 'unit': 'kg', 'verified': True}, 'verified_shop_count': 3,
        }
        model = {'generated_at': stamp, 'products': [
            royal, monge, {**monge, 'slug': 'only-one-shop', 'verified_shop_count': 1},
            {**monge, 'slug': 'dog-food', 'species': 'cane'},
            {**monge, 'slug': 'retired-product', 'indexable': False},
            {**monge, 'slug': 'unverified', 'quantity': {'verified': False}},
        ]}
        rows = select_comparisons(model, 'crocchette-gatti', stamp)
        self.assertEqual(rows, [monge, royal])
        html = comparison_html(rows)
        self.assertIn('href="/prodotto/monge-sterilised-pollo-1-5-kg"', html)
        self.assertIn('1,5 kg · 2 negozi al rilevamento', html)
        self.assertEqual(select_comparisons(model, 'crocchette-gatti', '2026-12-19T18:00:00+00:00'), [])

    def test_wet_landings_keep_species_and_snacks_separate(self):
        labels = {slug: needles for slug, _, _, needles, _ in CATEGORIES}
        dog = {'category': 'Lattina Umido Cani'}
        cat = {'category': 'gatti > cibo > umido > multipack'}
        snack = {'category': 'cani > cibo > snack > semi umido'}
        self.assertTrue(matches(dog, labels['umido-cani']))
        self.assertFalse(matches(dog, labels['umido-gatti']))
        self.assertTrue(matches(cat, labels['umido-gatti']))
        self.assertFalse(matches(cat, labels['umido-cani']))
        self.assertFalse(matches(snack, labels['umido-cani']))

    def test_comparison_prices_use_verified_distinct_shops_and_declared_units(self):
        fixture = {'quantity': {'verified': True}, 'unit_prices': {'kg': 4.5}}
        first = {**fixture, 'id': 'a', 'merchant_id': 'a', 'merchant': 'Negozio A', 'price': 9}
        second = {**fixture, 'id': 'b', 'merchant_id': 'b', 'merchant': 'Negozio B', 'price': 11,
                  'unit_prices': {'kg': 5.5}}
        duplicate = {**first, 'id': 'c', 'price': 20}
        unknown = {**second, 'id': 'd', 'merchant_id': 'd', 'merchant': 'Non verificato',
                   'quantity': {'verified': False}}
        product = {'slug': 'stesso-formato', 'name': 'Prodotto', 'format': '2 kg', 'offer_ids': ['a', 'b', 'c', 'd']}
        html = comparison_html([product], {o['id']: o for o in (first, second, duplicate, unknown)})
        self.assertIn('2 negozi al rilevamento', html)
        self.assertIn('Negozio A 9,00 € (4,50 €/kg)', html)
        self.assertIn('Negozio B 11,00 € (5,50 €/kg)', html)
        self.assertNotIn('20,00', html)
        self.assertNotIn('Non verificato', html)
        self.assertEqual(unit_price_text(unknown), '')


if __name__ == '__main__':
    unittest.main()
