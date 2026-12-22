import datetime
import os
from unittest.mock import patch
import unittest

from automation.build_home_data import build, pick, render_home

UTC = datetime.timezone.utc
NOW = datetime.datetime(2026, 11, 4, 12, tzinfo=UTC)
STAMP = NOW.isoformat()

def offer(number, brand=None, price=20, checked_at=STAMP):
    return dict(id='bauzaar:'+str(number), merchant_id='bauzaar', merchant='Pet Store',
                brand=brand or ('Brand '+str(number)), title='Dog food '+str(number)+' 2 kg',
                category='Dog Food', variant='2 kg', price=price, weight_kg=2,
                image='https://example.com/p.jpg', url='https://example.com/p', available=True,
                checked_at=checked_at)

def catalog(offers):
    return dict(offers=offers, sources=[dict(id='bauzaar', status='ok', checked_at=STAMP, name='Pet Store')],
                generated_at=STAMP, refresh_hours=6)

class MerchandisingTests(unittest.TestCase):
    def setUp(self):
        # Historical examples use approved non-Amazon offers.
        self._flag = patch.dict(os.environ, {'PRICE_TRACKING_ENABLED':'true'})
        self._flag.start()
        self.addCleanup(self._flag.stop)

    def test_observed_drop_is_prioritized_not_seller_previous_price(self):
        a,b,c = offer(1), offer(2), offer(3)
        b['previous_price'] = 1000  # unverified vendor reference cannot create a discount
        history = {'offers': {a['id']:[
            dict(day='2026-11-01', last=30),dict(day='2026-11-02', last=30)]}}
        result=build(catalog([b,c,a]),NOW,history)
        self.assertEqual(result['offers'][0]['id'],a['id'])
        self.assertEqual(result['offers'][0]['verified_before_price'],30)
        self.assertEqual(result['offers'][0]['verified_discount_pct'],33.3)
        self.assertTrue(all('verified_discount_pct' not in o for o in result['offers'][1:]))
        self.assertNotIn('previous_price',result['offers'][1])
        picks,hero=pick(result)
        self.assertIsNone(hero)
        self.assertEqual(picks[0]['id'],a['id'])

    def test_two_prior_days_and_lowest_prior_price_required(self):
        a,b,c=offer(1,price=20),offer(2,price=20),offer(3,price=20)
        history={'offers':{
            a['id']:[dict(day='2026-11-01',last=30)],
            b['id']:[dict(day='2026-11-01',last=30),dict(day='2026-11-02',last=19)],
            c['id']:[dict(day='2026-11-01',last=30),dict(day='2026-11-02',last=27)]}}
        result=build(catalog([a,b,c]),NOW,history)
        byid={o['id']:o for o in result['offers']}
        self.assertNotIn('verified_discount_pct',byid[a['id']])
        self.assertNotIn('verified_discount_pct',byid[b['id']])
        self.assertEqual(byid[c['id']]['verified_discount_pct'],25.9)

    def test_stale_source_excluded_and_output_stable_for_same_day(self):
        many=[offer(i) for i in range(40)]
        a=build(catalog(many),NOW)
        b=build(catalog(list(reversed(many))),NOW)
        self.assertEqual([o['id'] for o in a['offers']], [o['id'] for o in b['offers']])
        stale=catalog(many)
        stale['sources'][0]['checked_at']='2026-11-01T00:00:00+00:00'
        self.assertEqual(build(stale,NOW)['offers'],[])

    def test_render_does_not_claim_discount_without_history(self):
        a=offer(1)
        payload=build(catalog([a]),NOW)
        template='<main id="main">'+''.join('<div id="'+n+'"></div>' for n in
          ('home-stats','home-spotlight','home-deals-status','home-deals','home-brands','home-shops'))+'</main>'
        html=render_home(template,payload)
        self.assertIn('Oggi non risultano ribassi',html)
        self.assertNotIn('<article class="home-deal"',html)
        self.assertNotIn('Ribasso verificato',html)
        history={'offers':{a['id']:[dict(day='2026-11-01',last=30),dict(day='2026-11-02',last=30)]}}
        html=render_home(template,build(catalog([a]),NOW,history))
        self.assertIn('RIBASSO',html)
        self.assertIn('<del>30,00 €</del>',html)
        self.assertIn('Prezzo precedente osservato',html)


    def test_verified_cross_store_comparison(self):
        cheap = offer(20, 'Acme', 19)
        cheap.update(product_id='group-a', product_identity_verified=True)
        dear = offer(21, 'Acme', 29)
        dear.update(id='other:21', merchant_id='other', merchant='Other Shop',
                    product_id='group-a', product_identity_verified=True)
        c = catalog([cheap, dear])
        c['sources'].append(dict(id='other', status='ok', checked_at=STAMP, name='Other Shop'))
        payload = build(c, NOW)
        self.assertEqual(len(payload['offers']), 1)
        row = payload['offers'][0]
        self.assertEqual(row['price'], 19)
        self.assertEqual(row['comparison_other_price'], 29)
        self.assertEqual(row['comparison_savings_pct'], 34.5)
        self.assertNotIn('verified_discount_pct', row)
        template='<main id="main">'+''.join('<div id="'+n+'"></div>' for n in
          ('home-stats','home-spotlight','home-deals-status','home-deals','home-brands','home-shops'))+'</main>'
        html = render_home(template, payload)
        self.assertIn('TRA NEGOZI', html)
        self.assertIn('Altrove 29,00 €', html)
        self.assertIn('Qui</span><strong>19,00 €', html)
        self.assertIn('non è uno sconto del negozio', html)
        self.assertNotIn('<del>', html)

    def test_unverified_identity_never_gains_comparison(self):
        a,b=offer(31,'Acme',19),offer(32,'Acme',29)
        a.update(product_id='same', product_identity_verified=False)
        b.update(product_id='same', product_identity_verified=False, merchant_id='other', merchant='Other Shop')
        c=catalog([a,b])
        c['sources'].append(dict(id='other',status='ok',checked_at=STAMP,name='Other Shop'))
        self.assertFalse(any('comparison_savings_pct' in x for x in build(c,NOW)['offers']))
        a['product_identity_verified']=b['product_identity_verified']=True
        b['merchant_id']='bauzaar'
        self.assertFalse(any('comparison_savings_pct' in x for x in build(catalog([a,b]),NOW)['offers']))

    def test_second_cheapest_reference_not_highest(self):
        rows=[offer(i,'Acme',p) for i,p in [(40,20),(41,25),(42,90)]]
        for i,row in enumerate(rows):
            row.update(product_id='same-verified',product_identity_verified=True,
                       merchant_id=f'shop{i}',merchant=f'Shop {i}')
        c=catalog(rows)
        c['sources']=[dict(id=f'shop{i}',name=f'Shop {i}',status='ok',checked_at=STAMP) for i in range(3)]
        data=build(c,NOW)
        self.assertEqual(data['offers'][0]['id'],rows[0]['id'])
        self.assertEqual(data['offers'][0]['comparison_other_price'],25)
        self.assertEqual(data['offers'][0]['comparison_savings_pct'],20)


    def test_spotlight_requires_both_delivered_savings_thresholds(self):
        template = '<main id="main"><section class="daily-pick" id="home-spotlight-section" hidden>' \
            '<h2 id="daily-pick-label">Offerta in evidenza</h2><div id="home-spotlight"></div></section>'+''.join(
                '<div id="'+name+'"></div>' for name in
                ('home-stats','home-deals-status','home-deals','home-brands','home-shops'))+'</main>'
        one = {**offer(20, price=1.39), 'variant':'1ct', 'weight_kg':.05,
               'canonical_format':'50 g', 'quantity':{'verified':True},
               'product_identity_verified':True, 'product_id':'p-exact', 'product_url':'/prodotto/snack-50-g'}
        two = {**one, 'id':'animaliapet:20', 'merchant_id':'animaliapet', 'merchant':'Animaliapet', 'price':2.50}
        data = catalog([one,two])
        data['sources'].append(dict(id='animaliapet', status='ok', checked_at=STAMP, name='Animaliapet'))
        rules = {'checked_at':STAMP, 'merchants':{'bauzaar':{'fee':6.90}, 'animaliapet':{'fee':5.99}}}
        for minimums in (None, (300,10), (21,1), (10,3)):
            payload = build(data,NOW,shipping_rules=rules,spotlight_minimums=minimums)
            output = render_home(template,payload,NOW)
            self.assertIsNone(payload['daily_pick_id'])
            self.assertIn('id="home-spotlight-section" hidden',output)
            self.assertIn('<div id="home-spotlight"></div>',output)
        payload = build(data,NOW,shipping_rules=rules,spotlight_minimums=(20,2))
        html = render_home(template,payload,NOW)
        spotlight = html.split('</section>',1)[0]
        self.assertIn('Totale consegnato',spotlight)
        self.assertIn('8,29 €',spotlight)
        self.assertIn('8,49 €',spotlight)
        self.assertIn('0,20 € di risparmio',spotlight)
        self.assertIn('2,4%',spotlight)
        self.assertIn('>50 g<',spotlight)
        self.assertNotIn('44,4%',spotlight)
        self.assertNotIn('1ct',spotlight)
        self.assertEqual(payload['daily_pick_id'],one['id'])
        expired = render_home(template,payload,NOW+datetime.timedelta(hours=12))
        self.assertIn('<div id="home-spotlight"></div>',expired)

    def test_history_does_not_replace_missing_delivered_spotlight(self):
        a = offer(51)
        history = {'offers': {a['id']:[
            dict(day='2026-11-01',last=30),dict(day='2026-11-02',last=30)]}}
        result = build(catalog([a]),NOW,history)
        self.assertIn('verified_discount_pct',result['offers'][0])
        self.assertIsNone(result['spotlight'])
        self.assertIsNone(result['daily_pick_id'])


class DemandSelectionTests(unittest.TestCase):
    now = datetime.datetime(2026, 11, 28, 19, tzinfo=UTC)

    def row(self, number=1, price=12):
        return offer(number, 'Monge', price, self.now.isoformat()) | dict(
            title='Monge Sterilised Pollo 1,5 kg Crocchette Gatti Adulti',
            gtin='08009470011938', product_id='existing-canonical',
            product_slug='monge-sterilised-pollo-1-5kg', product_identity_verified=True,
            weight_kg=1.5, quantity=dict(kind='mass',value=1.5,unit='kg',verified=True))

    def make(self, rows):
        c = catalog(rows)
        c['sources'] = [dict(id=o['merchant_id'],name=o['merchant'],status='ok',checked_at=self.now.isoformat()) for o in rows]
        c['generated_at'] = self.now.isoformat()
        return c

    def test_same_product_selects_cheapest_and_counts_distinct_fresh_shops(self):
        rows = [self.row(), self.row(2, 18) | dict(merchant_id='other',merchant='Other')]
        rows += [self.row(3, 15)]  # duplicate seller does not count as third shop
        payload = build(self.make(rows), self.now)
        self.assertEqual([(o['id'],o['price'],o['canonical_shop_count']) for o in payload['demand_picks']], [('bauzaar:1',12,2)])
        self.assertEqual(rows[0]['price'],12)
        self.assertNotIn('canonical_shop_count',rows[0])

    def test_no_name_only_substitution_or_unverified_quantity(self):
        base = self.row()
        variants = [dict(gtin='different'),dict(quantity=None),dict(quantity='bad'),dict(quantity_verified=False),dict(weight_conflict=True),dict(product_identity_verified=False),dict(weight_kg=3),dict(quantity=dict(kind='mass',value=3,unit='kg',verified=True)),dict(product_slug='https://example.com'),dict(available=False),dict(price=float('inf')),dict(price=True)]
        for change in variants:
            with self.subTest(change=change):
                self.assertEqual(build(self.make([base|change]),self.now)['demand_picks'],[])

    def test_stale_or_failed_source_is_not_counted_or_advertised(self):
        fresh = self.row(1, 18)
        stale = self.row(2, 10) | dict(merchant_id='other',merchant='Other',checked_at='2026-11-26T00:00:00+00:00')
        payload = build(self.make([fresh,stale]), self.now)
        self.assertEqual(payload['demand_picks'][0]['price'],18)
        self.assertEqual(payload['demand_picks'][0]['canonical_shop_count'],1)
        c=self.make([fresh]);c['sources'][0]['status']='error'
        self.assertEqual(build(c,self.now)['demand_picks'],[])

    def test_unverified_competitor_cannot_supply_demand_savings(self):
        rows=[self.row(1,10),self.row(2,20)|dict(merchant_id='other',merchant='Other',quantity_verified=False)]
        payload=build(self.make(rows),self.now)
        self.assertEqual(payload['demand_picks'][0]['canonical_shop_count'],1)
        self.assertNotIn('comparison_savings_pct',payload['demand_picks'][0])

    def test_oldest_competitor_and_source_bound_browser_validity(self):
        recent=self.row(1,10)|dict(checked_at=(self.now-datetime.timedelta(hours=1)).isoformat())
        old=self.row(2,20)|dict(merchant_id='other',merchant='Other',checked_at=(self.now-datetime.timedelta(hours=11)).isoformat())
        c=self.make([recent,old]);payload=build(c,self.now)
        self.assertEqual(payload['demand_picks'][0]['demand_valid_until'],(self.now+datetime.timedelta(hours=1)).isoformat())
        c['sources'][1]['checked_at']=(self.now-datetime.timedelta(hours=11,minutes=30)).isoformat()
        self.assertEqual(build(c,self.now)['demand_picks'][0]['demand_valid_until'],(self.now+datetime.timedelta(minutes=30)).isoformat())

    def test_evidence_expiry_and_future_observation_fail_closed(self):
        from automation.build_home_data import demand_selection
        self.assertEqual(demand_selection([self.row()],datetime.datetime(2026,12,28,tzinfo=UTC)),[])
        self.assertEqual(demand_selection([self.row()],datetime.datetime(2026,11,27,tzinfo=UTC)),[])

    def test_prerender_is_idempotent_precedes_social_and_does_not_invent_discount(self):
        template='<main id="main">'+''.join('<div id="'+n+'"></div>' for n in ('home-stats','home-spotlight','home-deals-status','home-deals','home-brands','home-shops'))+'<section class="social-follow-section"></section></main>'
        payload=build(self.make([self.row()|dict(image_local='/img/p/'+'a'*24+'-400.webp')]),self.now)
        result=render_home(template,payload,self.now)
        self.assertEqual(result,render_home(result,payload,self.now))
        self.assertEqual(result.count('id="prodotti-cercati"'),1)
        self.assertLess(result.index('id="prodotti-cercati"'),result.index('class="social-follow-section"'))
        self.assertIn('Vedi prezzo e negozio',result)
        self.assertIn('href="/go/bauzaar%3A1?from=home"',result)
        self.assertIn('rel="sponsored nofollow noopener noreferrer"',result)
        self.assertIn('Vedi da Pet Store',result)
        self.assertIn('src="/img/p/'+('a'*24)+'-400.webp"',result)
        self.assertIn('nessuno sconto verificato',result)
        self.assertNotIn('<del>',result)
        expired=render_home(result,payload,datetime.datetime(2026,12,28,tzinfo=UTC))
        self.assertNotIn('id="prodotti-cercati"',expired)


if __name__=='__main__':
    unittest.main()
