import copy
import unittest
import urllib.error
from automation.verify_public_home import PublicationLag, snapshot_checks, verify


class Clock:
    def __init__(self): self.now = 0
    def read(self): return self.now
    def sleep(self, seconds): self.now += seconds


def sample():
    data = {'generated_at': '2026-12-01T10:00:00+00:00', 'daily_pick_id': 'shop:1',
            'offers': [{'id': 'shop:1', 'product_url': '/prodotto/exact-format', 'price': 10,
                        'comparison_savings_pct': 10}]}
    html = '<main data-home-generated="'+data['generated_at']+'"><span id="daily-pick-label">OFFERTA DEL GIORNO</span><span class="savings-badge"></span><a href="/prodotto/exact-format">Product</a></main>'
    return html, data


class PublicReleaseTests(unittest.TestCase):
    def run_check(self, expected, loader, clock):
        return verify(expected, loader, clock=clock.read, sleep=clock.sleep, report=lambda row: None)

    def test_build_longer_than_old_four_minute_window_can_finish(self):
        html, expected = sample(); clock = Clock()
        old = copy.deepcopy(expected); old['generated_at'] = 'old'
        self.run_check(expected, lambda: (html, old if clock.now < 300 else expected), clock)
        self.assertEqual(clock.now, 300)

    def test_never_published_snapshot_still_fails_with_bounded_deadline(self):
        html, expected = sample(); clock = Clock(); old = dict(expected, generated_at='old')
        with self.assertRaises(PublicationLag): self.run_check(expected, lambda: (html, old), clock)
        self.assertEqual(clock.now, 720)

    def test_access_denied_is_not_success_or_an_ignored_check(self):
        _, expected = sample(); clock = Clock()
        def denied(): raise urllib.error.HTTPError('https://offerte4zampe.it/',403,'Forbidden',{},None)
        with self.assertRaises(PublicationLag): self.run_check(expected, denied, clock)
        self.assertEqual(clock.now, 720)

    def test_same_timestamp_but_changed_price_fails(self):
        html, expected = sample(); public = copy.deepcopy(expected); public['offers'][0]['price'] = 99
        self.assertFalse(snapshot_checks(expected, html, public)['json_offers'])
        with self.assertRaises(PublicationLag): self.run_check(expected,lambda:(html,public),Clock())

    def test_invalid_repository_does_not_wait_or_accept_public(self):
        html, expected = sample(); expected['daily_pick_id'] = 'missing'; clock = Clock()
        with self.assertRaises(ValueError): self.run_check(expected,lambda:(html,expected),clock)
        self.assertEqual(clock.now,0)

    def test_exact_snapshot_passes_immediately(self):
        html, expected = sample(); clock = Clock()
        self.assertTrue(all(self.run_check(expected,lambda:(html,expected),clock).values()))
        self.assertEqual(clock.now,0)

    def test_explicit_no_spotlight_requires_an_empty_hidden_section(self):
        _, expected = sample()
        expected.update(daily_pick_id=None, spotlight=None)
        html = (f'<main data-home-generated="{expected["generated_at"]}">'
                '<section id="home-spotlight-section" hidden><h2 id="daily-pick-label">Offerta in evidenza</h2>'
                '<div id="home-spotlight"></div></section><span class="savings-badge">Altro</span></main>')
        self.assertTrue(all(snapshot_checks(expected,html,expected).values()))
        self.assertFalse(snapshot_checks(expected,html.replace(' hidden',''),expected)['daily_label'])
        old = {key:value for key,value in expected.items() if key != 'spotlight'}
        self.assertFalse(snapshot_checks(expected,html,old)['json_spotlight'])

    def test_spotlight_checks_totals_inside_the_correct_section(self):
        _, expected = sample()
        expected['spotlight'] = {'offer_id':'shop:1','offer':expected['offers'][0],
                                 'total_cents':1200,'other_total_cents':1500,'savings_cents':300}
        html = (f'<main data-home-generated="{expected["generated_at"]}">'
                '<section id="home-spotlight-section"><h2 id="daily-pick-label">Offerta in evidenza</h2>'
                '<article data-spotlight-total="1200" data-spotlight-other-total="1500" data-spotlight-offer="shop:1">'
                '<span class="savings-badge">3 €</span><a href="/prodotto/exact-format">Prodotto</a></article>'
                '</section></main>')
        self.assertTrue(all(snapshot_checks(expected,html,expected).values()))
        self.assertFalse(snapshot_checks(expected,html.replace('1500','1600'),expected)['price_badge'])


if __name__ == '__main__': unittest.main()
