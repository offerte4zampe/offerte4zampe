"""Link only published brand landings; retain search filters on other parameters."""
import json
import re
from html import escape,unescape
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import parse_qs,urlsplit
try:
    from .build_home_data import replace_region
except ImportError:
    from build_home_data import replace_region
ROOT=Path(__file__).resolve().parents[1]

class _AnchorIntent(HTMLParser):
    def __init__(self):super().__init__();self.comparator=False
    def handle_starttag(self,tag,attrs):
        if tag=='a':self.comparator=any(name=='data-brand-search' for name,_ in attrs)


def apply(html,pages):
    def link(match):
        value=urlsplit(unescape(match[2]));query=parse_qs(value.query)
        if value.scheme or value.netloc or value.path.lstrip('/') not in ('confronta-cibo','confronta-cibo.html') or set(query)!={'brand'}:return match[0]
        target=pages.get(query['brand'][0])
        return 'href='+match[1]+escape(target or '/marche',quote=True)+match[1]
    def anchor(match):
        tag=match[0]
        # Editorial brand shortcuts lead to landings; explicit search controls
        # retain their filter instead of becoming a self-link on that landing.
        if 'data-brand-search' in tag.casefold():
            intent=_AnchorIntent();intent.feed(tag)
            if intent.comparator:return tag
        return re.sub(r'href=([\"\'])(.*?)\1',link,tag,flags=re.I)
    html=re.sub(r"""<a(?=[\s>])(?:[^>"']|"[^"]*"|'[^']*')*>""",anchor,html,flags=re.I)
    if 'id="home-brands"' in html:
        html=re.sub(r' data-brand-pages="[^"]*"','',html)
        # Keep only the visible shortcuts in the page, not the full brand inventory.
        names = re.findall(r'<a\b[^>]*>([^<]+)</a>', html[html.index('id="home-brands"'):].split('</div>',1)[0])
        shortcuts = {unescape(name):pages[unescape(name)] for name in names if unescape(name) in pages}
        html=html.replace('id="home-brands"','id="home-brands" data-brand-pages="'+escape(json.dumps(shortcuts,ensure_ascii=False),quote=True)+'"')
        content='<p><a href="/marche">Esplora tutte le marche del catalogo →</a></p>'
        if 'id="home-all-brands"' in html:html=replace_region(html,'home-all-brands',content)
        else:html=html.replace('</main>','<section class="section"><div class="wrap" id="home-all-brands">'+content+'</div></section></main>')
    return html

def main():
    pages=json.loads((ROOT/'site/data/brand-pages.json').read_text())
    for path in (ROOT/'site').rglob('*.html'):
        before=path.read_text();after=apply(before,pages)
        if after!=before:path.write_text(after)
if __name__=='__main__':main()
