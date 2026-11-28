import datetime
import unittest
from automation.build_brand_pages import select,comparison_cta
from automation.apply_brand_links import apply


class BrandPagesTests(unittest.TestCase):
    def test_exact_brand_freshness_and_source_rotation(self):
        now=datetime.datetime.now(datetime.timezone.utc).isoformat()
        base=dict(id='1',title='Food',brand='Monge',merchant='A',price=10,available=True,url='https://example.com/food',checked_at=now)
        rows,picked=select([base,base|dict(id='2',title='Other',merchant='B'),base|dict(id='3',brand='Monge VetSolution'),base|dict(id='4',checked_at='2020-01-01T00:00:00+00:00'),base|dict(id='5',available=False)],'Monge')
        self.assertEqual(len(rows),3)
        self.assertEqual([o['merchant'] for o in picked],['A','B','A'])

    def test_comparator_cta_preserves_exact_brand_and_escapes_label(self):
        from html.parser import HTMLParser
        from urllib.parse import urlsplit,parse_qs
        brand='Élite & <Cane>'
        class Link(HTMLParser):
            def handle_starttag(self,tag,attrs):
                if tag=='a':self.attrs=dict(attrs)
        html=comparison_cta(brand);parsed=Link();parsed.feed(html)
        self.assertEqual(urlsplit(parsed.attrs['href']).path,'/confronta-cibo')
        self.assertEqual(parse_qs(urlsplit(parsed.attrs['href']).query),{'brand':[brand]})
        self.assertIn('&lt;Cane&gt;',html)
        self.assertEqual(apply(html,{brand:'/marca-elite-cane'}),html)
