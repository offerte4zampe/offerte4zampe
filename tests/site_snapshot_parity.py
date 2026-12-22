"""Compare real outputs while checking the two intentional presentation changes."""
from collections import Counter
from datetime import datetime
import hashlib
import re
from html.parser import HTMLParser


PRESENTATION_PAGES = {
    'index.html': 'https://offerte4zampe.it/',
    'black-friday-animali.html': 'https://offerte4zampe.it/black-friday-animali',
}


GUIDE_SITEMAP = 'sitemap-guides.xml'
BLACK_FRIDAY_PAGE = 'black-friday-animali.html'
BLACK_FRIDAY_SITEMAP_ENTRY = re.compile(
    rb'(<url><loc>' + re.escape(PRESENTATION_PAGES[BLACK_FRIDAY_PAGE].encode()) +
    rb'</loc>)(?:<lastmod>([^<]+)</lastmod>)?(</url>)'
)


def verify_guide_lastmod(base, candidate, build_time):
    expected = datetime.fromisoformat(build_time).replace(microsecond=0).isoformat().encode()
    original = (base / 'site' / GUIDE_SITEMAP).read_bytes()
    revised = (candidate / 'site' / GUIDE_SITEMAP).read_bytes()
    before = list(BLACK_FRIDAY_SITEMAP_ENTRY.finditer(original))
    after = list(BLACK_FRIDAY_SITEMAP_ENTRY.finditer(revised))
    assert len(before) == len(after) == 1, 'Expected exactly one Black Friday sitemap entry'
    assert after[0][2] == expected, 'Unexpected date on the edited Black Friday guide'
    without_lastmod = lambda xml: BLACK_FRIDAY_SITEMAP_ENTRY.sub(rb'\g<1>\g<3>', xml)
    assert without_lastmod(original) == without_lastmod(revised), 'Another guide sitemap field changed'


class PageContract(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.canonicals = []
        self.robots = []
        self.commercial_hrefs = Counter()
        self.feed(html)

    def handle_starttag(self, tag, attributes):
        attributes = dict(attributes)
        rel = set((attributes.get('rel') or '').lower().split())
        href = attributes.get('href') or ''
        if tag == 'link' and 'canonical' in rel:
            self.canonicals.append(href)
        if tag == 'meta' and (attributes.get('name') or '').lower() == 'robots':
            self.robots.append(attributes.get('content'))
        if tag == 'a' and (href.startswith('/go/') or 'sponsored' in rel):
            self.commercial_hrefs[href] += 1


def documents(root):
    site = root / 'site'
    paths = list(site.rglob('*.html')) + list(site.glob('sitemap*.xml'))
    return {path.relative_to(site).as_posix(): hashlib.sha256(path.read_bytes()).hexdigest() for path in paths}


def verify_documents(base, candidate, *, build_time=None):
    old, new = documents(base), documents(candidate)
    changed = {path for path in old.keys() | new.keys() if old.get(path) != new.get(path)}
    presentations = changed & PRESENTATION_PAGES.keys()
    metadata = {GUIDE_SITEMAP} if build_time and BLACK_FRIDAY_PAGE in presentations and GUIDE_SITEMAP in changed else set()
    unexpected = changed - presentations - metadata
    assert not unexpected, f'Unexpected HTML/sitemap changes: {sorted(unexpected)[:20]}'
    if metadata:
        verify_guide_lastmod(base, candidate, build_time)
    for path in presentations:
        assert path in old and path in new, f'Page missing: {path}'
        before = PageContract((base / 'site' / path).read_text(encoding='utf-8'))
        after = PageContract((candidate / 'site' / path).read_text(encoding='utf-8'))
        assert before.canonicals == after.canonicals == [PRESENTATION_PAGES[path]], f'Canonical changed: {path}'
        assert before.robots == after.robots, f'Indexation directives changed: {path}'
        assert before.commercial_hrefs == after.commercial_hrefs, f'Affiliate or redirect links changed: {path}'
    return {'byte_identical':len(new)-len(changed), 'presentation_pages':sorted(presentations), 'sitemap_metadata':sorted(metadata)}
