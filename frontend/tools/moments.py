"""Phase 4: open key screens at every Demo moment and print what they say.
Usage: python tools/moments.py <out_dir outside project>"""
import json, os, re, sys
from playwright.sync_api import sync_playwright

CASES = [
    ('snap-setup', None, '/'), ('snap-prep', None, '/'), ('snap-prep', 'p-carlo', '/me/candidacy'),
    ('snap-screen-fix', 'p-carlo', '/me/candidacy'), ('snap-screen-fix', 'p-lito', '/console/candidacy/queue'),
    ('snap-screen', 'p-carlo', '/me/candidacy'), ('snap-screen', 'p-maria', '/console/candidacy/hardcopy'),
    ('snap-campaign', None, '/'), ('snap-campaign', 'p-maria', '/console'), ('snap-campaign', 'p-rina', '/console/registry/desk'),
    ('snap-vote-am', 'p-lea', '/vote'), ('snap-vote-am', 'p-jun', '/polling'),
    ('snap-vote', None, '/'), ('snap-vote', None, '/live'), ('snap-vote', 'p-maria', '/console'),
    ('snap-vote-close', 'p-lea', '/vote'), ('snap-vote-close', 'p-lea', '/vote/el-ssc-2027/1'),
    ('snap-count', 'p-jose', '/console/tally/checks'), ('snap-count', 'p-maria', '/console/tally/certify/el-ssc-2027'), ('snap-count', None, '/results'),
    ('snap-results', None, '/results'), ('snap-results', None, '/results/reveal'), ('snap-results', None, '/'),
    ('snap-archived', 'p-maria', '/console/records/handover'), ('snap-archived', None, '/'),
]
out = sys.argv[1]
os.makedirs(out, exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch(channel='msedge')
    for i, (snap, actor, route) in enumerate(CASES):
        c = b.new_context(viewport={'width': 1440 if route.startswith('/console') else 390, 'height': 900}, reduced_motion='reduce')
        c.add_init_script(f"sessionStorage.setItem('ehalalan-demo', JSON.stringify({json.dumps({'actor_id': actor, 'snapshot_id': snap})}))")
        pg = c.new_page(); errs = []
        pg.on('console', lambda m: errs.append(m.text[:150]) if m.type == 'error' else None)
        pg.on('pageerror', lambda e: errs.append(str(e)[:150]))
        pg.goto('http://localhost:5180/#' + route, timeout=60000)
        pg.wait_for_selector('h1', timeout=45000); pg.wait_for_timeout(1800)
        text = pg.evaluate("(document.querySelector('main')||document.body).innerText")
        pg.screenshot(path=os.path.join(out, f'{i:02d}_{snap}.png'), full_page=True)
        print(f'\n### {i:02d} {snap} {actor or "visitor"} {route} {"ERR " + str(errs[:2]) if errs else ""}')
        print(re.sub(r'\s*\n\s*', ' | ', text)[:650], flush=True)
        c.close()
    b.close()
