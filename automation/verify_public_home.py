"""Bounded deployment grace period; exact public snapshot equality is mandatory."""
import json
import re
import sys
import time
import urllib.request
from pathlib import Path


class PublicationLag(RuntimeError):
    pass


def expected_selection(expected):
    chosen = expected.get('daily_pick_id')
    selected = next((o for o in expected.get('offers', []) if o.get('id') == chosen), None)
    if not expected.get('generated_at') or not chosen or not selected or not selected.get('product_url'):
        raise ValueError('Repository home.json is missing generated_at or a valid daily pick.')
    return selected


def snapshot_checks(expected, html, public):
    selected = expected_selection(expected)
    stamp = re.search(r'data-home-generated="([^"]+)"', html)
    comparisons = lambda rows: sum('comparison_savings_pct' in o for o in rows)
    return {
        'html_generated_at': bool(stamp) and stamp[1] == expected['generated_at'],
        'daily_label': 'id="daily-pick-label"' in html and 'OFFERTA DEL GIORNO' in html,
        'price_badge': 'savings-badge' in html,
        'selected_offer_html': selected['product_url'] in html,
        'json_generated_at': public.get('generated_at') == expected['generated_at'],
        'json_daily_pick': public.get('daily_pick_id') == expected['daily_pick_id'],
        'json_comparisons': comparisons(public.get('offers', [])) == comparisons(expected.get('offers', [])),
        'json_offers': public.get('offers') == expected.get('offers'),
    }


def verify(expected, loader, *, timeout=720, interval=20, clock=time.monotonic,
           sleep=time.sleep, report=lambda row: print(json.dumps(row, ensure_ascii=False), flush=True)):
    expected_selection(expected)  # A broken repository snapshot must fail immediately.
    deadline = clock() + timeout
    attempt = 0
    while True:
        attempt += 1
        try:
            html, public = loader()
            checks = snapshot_checks(expected, html, public)
            report({'attempt': attempt, 'expected_generated_at': expected['generated_at'],
                    'public_generated_at': public.get('generated_at'), 'checks': checks})
            if all(checks.values()):
                return checks
        except Exception as exc:
            report({'attempt': attempt, 'error': str(exc), 'type': type(exc).__name__})
        remaining = deadline - clock()
        if remaining <= 0:
            raise PublicationLag('PUBLICATION_LAG: homepage or /data/home.json did not match '
                                 f'the GitHub snapshot within {timeout} seconds.')
        sleep(min(interval, remaining))


def fetch(path):
    request = urllib.request.Request('https://offerte4zampe.it' + path, headers={
        'User-Agent': 'Offerte4Zampe-Public-Release-Check/1.0',
        'Cache-Control': 'no-cache', 'Accept': 'text/html,application/json',
    })
    with urllib.request.urlopen(request, timeout=15) as response:
        if response.status != 200:
            raise RuntimeError(f'{path} returned HTTP {response.status}')
        return response.read(3500000)


def main():
    try:
        expected = json.loads(Path('site/data/home.json').read_text())
        verify(expected, lambda: (fetch('/').decode('utf-8', 'replace'),
                                 json.loads(fetch('/data/home.json'))))
    except (ValueError, PublicationLag) as exc:
        print('::error::' + str(exc))
        return 1
    print('Public homepage and JSON match the GitHub snapshot.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
