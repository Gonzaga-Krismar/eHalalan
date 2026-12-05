"""UX / accessibility sweep of every screen. Needs the dev server on http://localhost:5180.
Usage: python tools/audit.py <out_dir outside project> [shard] [shards]
For every route: screenshots at 390 / 768 / 1440 (light) and 1440 (dark), plus measured
problems: low text contrast, small targets, horizontal overflow, h1 count, unnamed
controls, text wrapping inside controls, console errors. Writes report-<shard>.json.
"""
import json, os, sys
from playwright.sync_api import sync_playwright

BASE = 'http://localhost:5180/#'
V, LEA, CARLO, BEA = None, 'p-lea', 'p-carlo', 'p-bea'
MARIA, JOSE, RINA, LITO, RICO, JUN = 'p-maria', 'p-jose', 'p-rina', 'p-lito', 'p-rico', 'p-jun'
CAM, PREP, FIX, SCR, VAM, VOTE, CNT, RES, ARC = ('snap-campaign', 'snap-prep', 'snap-screen-fix', 'snap-screen',
    'snap-vote-am', 'snap-vote', 'snap-count', 'snap-results', 'snap-archived')

ROUTES = [
  # id, route, actor, moment
  ('PUB-01','/',V,CAM), ('PUB-02','/news',V,CAM), ('PUB-03','/news/register-to-vote',V,CAM), ('PUB-04','/schedule',V,CAM),
  ('PUB-05','/elections',V,CAM), ('PUB-06','/elections/el-ssc-2027',V,CAM), ('PUB-07','/candidates',V,CAM),
  ('PUB-07p','/candidates?tab=parties',V,CAM), ('PUB-08','/candidates/cand-01',V,CAM), ('PUB-09','/parties/pty-alpha',V,CAM),
  ('PUB-10','/compare?ids=cand-01,cand-02',V,CAM), ('PUB-11','/live',V,VOTE), ('PUB-12','/results',V,RES),
  ('PUB-13','/results/reveal',V,RES), ('PUB-14','/officials',V,RES), ('PUB-15','/about',V,CAM), ('PUB-16','/guide',V,CAM),
  ('PUB-17','/documents',V,CAM), ('PUB-18','/polling-places',V,CAM), ('PUB-19','/help',V,CAM), ('PUB-20','/privacy',V,CAM),
  ('PUB-21','/status',V,VOTE), ('PUB-22','/practice',V,CAM), ('PUB-23','/signin',V,CAM), ('PUB-24','/nope',V,CAM),
  ('STU-01','/register',V,PREP), ('STU-02','/register/qr',LEA,PREP), ('STU-03','/me',LEA,CAM), ('STU-04','/me/correction',LEA,CAM),
  ('STU-05','/vote',LEA,VAM), ('STU-06','/vote/el-ssc-2027/1',LEA,VAM), ('STU-07','/vote/el-ssc-2027/review',LEA,VAM),
  ('STU-08','/vote/el-ssc-2027/submitted',LEA,VAM), ('STU-09','/vote/done',LEA,VAM), ('STU-10','/me/notices',LEA,CAM),
  ('STU-11','/me/account',LEA,CAM), ('STU-13','/me/cases',LEA,CNT), ('STU-12','/me/cases/new',LEA,CNT),
  ('CAN-01','/me/candidacy/start',CARLO,PREP), ('CAN-02','/me/candidacy/file/position',CARLO,PREP),
  ('CAN-03','/me/candidacy/file/profile',CARLO,PREP), ('CAN-04','/me/candidacy/file/documents',CARLO,PREP),
  ('CAN-05','/me/candidacy/file/contact',CARLO,PREP), ('CAN-05r','/me/candidacy/file/review',CARLO,PREP),
  ('CAN-06','/me/candidacy',CARLO,SCR), ('CAN-07','/me/candidacy/fix',CARLO,FIX), ('CAN-08','/me/candidacy/materials',CARLO,CAM),
  ('CAN-09','/me/candidacy/withdraw',CARLO,CAM), ('CAN-10','/me/party/register',BEA,PREP), ('CAN-11','/me/party',BEA,SCR),
  ('STF-01','/console/signin',V,CAM), ('STF-02','/console',MARIA,CAM), ('STF-04','/console/notifications',MARIA,CAM),
  ('INF-01','/console/info/elections',MARIA,CAM), ('INF-08','/console/info/elections/new',MARIA,ARC),
  ('INF-04','/console/info/elections/el-ssc-2027/guide',MARIA,PREP), ('INF-02','/console/info/elections/el-ssc-2027',MARIA,PREP),
  ('INF-03','/console/info/events/ev-2027',MARIA,CAM), ('INF-05','/console/info/news',MARIA,CAM),
  ('INF-06','/console/info/news/news-2',MARIA,CAM), ('INF-07','/console/info/pages',MARIA,CAM),
  ('CNS-01','/console/candidacy',MARIA,SCR), ('CNS-02','/console/candidacy/queue',LITO,SCR),
  ('CNS-03','/console/candidacy/applications/app-001',LITO,SCR), ('CNS-04','/console/candidacy/hardcopy',MARIA,SCR),
  ('CNS-05','/console/candidacy/parties',MARIA,SCR), ('CNS-06','/console/candidacy/materials',MARIA,CAM),
  ('REG-01','/console/registry',MARIA,CAM), ('REG-02','/console/registry/import',MARIA,PREP),
  ('REG-03','/console/registry/refresh',MARIA,PREP), ('REG-04','/console/registry/desk',RINA,CAM),
  ('REG-05','/console/registry/exceptions',MARIA,CAM), ('REG-06','/console/registry/progress',MARIA,CAM),
  ('REG-07','/console/registry/corrections',MARIA,CAM), ('REG-08','/console/registry/help/p-juan',MARIA,CAM),
  ('VOT-01','/console/voting/readiness',MARIA,CAM), ('VOT-02','/console/voting/preview/el-ssc-2027',MARIA,CAM),
  ('VOT-03','/console/voting/control',MARIA,VOTE), ('VOT-04','/console/voting/polling-places',MARIA,CAM),
  ('TAL-01','/console/tally/turnout',MARIA,VOTE), ('TAL-02','/console/tally/checks',JOSE,CNT),
  ('TAL-03','/console/tally/certify/el-ssc-2027',JOSE,CNT), ('TAL-04','/console/tally/publish/el-ssc-2027',MARIA,CNT),
  ('TAL-05','/console/tally/ties',MARIA,CNT), ('TAL-06','/console/tally/versions/el-ssc-2027',MARIA,RES),
  ('TAL-07','/console/tally/zipgrade',MARIA,CNT), ('TAL-08','/console/tally/recount/case-1',MARIA,RES),
  ('REC-01','/console/records/cases',MARIA,CNT), ('REC-02','/console/records/cases/case-1',MARIA,CNT),
  ('REC-03','/console/records/audit',MARIA,CNT),
  ('REC-04','discover:/console/records/cases|/console/records/incidents/',MARIA,CNT),
  ('REC-05','/console/records/archive',MARIA,ARC), ('REC-06','/console/records/handover',MARIA,ARC),
  ('ADM-01','/console/admin/users',RICO,CAM), ('ADM-02','/console/admin/roles',RICO,CAM),
  ('ADM-02e','/console/admin/roles/role-colc-head',RICO,CAM), ('ADM-03','/console/admin/approvals',MARIA,CAM),
  ('ADM-04','/console/admin/watchers',RICO,CAM), ('ADM-05','/console/admin/system',RICO,CAM),
  ('ADM-06','/console/admin/settings',RICO,CAM),
  ('POL-01','/polling/signin',JUN,VAM), ('POL-02','/polling',JUN,VAM), ('POL-05','/polling/incident',JUN,VAM),
  ('POL-03','/kiosk',V,VAM), ('POL-04','/kiosk/ballot',V,VAM),
]

METRICS = r"""
() => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 1;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  const rgba = (c) => { cx.clearRect(0,0,1,1); cx.fillStyle = c; cx.fillRect(0,0,1,1); const d = cx.getImageData(0,0,1,1).data; return [d[0],d[1],d[2],d[3]/255]; };
  const over = (top, bot) => { const a = top[3]; return [0,1,2].map(i => top[i]*a + bot[i]*(1-a)).concat(1); };
  const lum = (c) => { const f = v => { v/=255; return v<=0.03928 ? v/12.92 : Math.pow((v+0.055)/1.055, 2.4); }; return 0.2126*f(c[0])+0.7152*f(c[1])+0.0722*f(c[2]); };
  const ratio = (a,b) => { const x = lum(a), y = lum(b); return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05); };
  const bgOf = (el) => { const stack = []; for (let n = el; n; n = n.parentElement) { const s = getComputedStyle(n); if (s.backgroundImage !== 'none') return null; const c = rgba(s.backgroundColor); if (c[3] > 0) { stack.push(c); if (c[3] === 1) break; } } let base = rgba(getComputedStyle(document.documentElement).backgroundColor); if (base[3] === 0) base = [255,255,255,1]; for (let i = stack.length-1; i >= 0; i--) base = over(stack[i], base); return base; };
  const visible = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none' && !el.closest('.sr-only,[aria-hidden="true"]'); };
  const dimmed = (el) => { for (let n = el; n; n = n.parentElement) { if (n.disabled || n.getAttribute('aria-disabled') === 'true') return true; if (parseFloat(getComputedStyle(n).opacity) < 0.99) return true; } return false; };
  const label = (el) => (el.innerText || el.getAttribute('aria-label') || '').trim().replace(/\s+/g,' ').slice(0,50);

  const contrast = [];
  for (const el of document.querySelectorAll('body *')) {
    const own = [...el.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim()).map(n => n.textContent.trim()).join(' ');
    if (!own || !visible(el) || dimmed(el)) continue;
    const bg = bgOf(el); if (!bg) continue;
    const s = getComputedStyle(el); const fg = over(rgba(s.color), bg);
    const size = parseFloat(s.fontSize), large = size >= 24 || (size >= 18.66 && +s.fontWeight >= 700);
    const r = ratio(fg, bg);
    if (r < (large ? 3 : 4.5)) contrast.push({ text: own.slice(0,40), ratio: +r.toFixed(2), size });
  }
  const sel = 'a[href],button,input:not([type=hidden]),select,textarea,[role=button],[role=tab],[role=switch]';
  const under24 = [], under44 = [], unnamed = [], wrapped = [];
  let controls = 0, firstView = 0;
  for (const el of document.querySelectorAll(sel)) {
    if (!visible(el)) continue; controls++;
    let box = el.getBoundingClientRect();
    if (box.top < innerHeight && box.bottom > 0) firstView++;
    const lab = el.closest('label') || (el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`));
    if (el.matches('input[type=checkbox],input[type=radio]') && lab) box = lab.getBoundingClientRect();
    const inline = el.tagName === 'A' && getComputedStyle(el).display === 'inline';
    const name = label(el) || (lab && label(lab)) || el.getAttribute('title') || el.getAttribute('aria-labelledby');
    if (!name) unnamed.push(el.outerHTML.slice(0,90));
    if (!inline && (box.width < 24 || box.height < 24)) under24.push(`${label(el) || el.tagName} ${Math.round(box.width)}x${Math.round(box.height)}`);
    else if (!inline && (box.width < 44 || box.height < 44)) under44.push(`${label(el) || el.tagName} ${Math.round(box.width)}x${Math.round(box.height)}`);
    if (el.matches('button,[role=tab]') && el.innerText && el.innerText.trim().length < 16 && !el.innerText.trim().includes('\n') && el.children.length === 0) {
      const range = document.createRange(); range.selectNodeContents(el);
      const tops = new Set([...range.getClientRects()].map(r => Math.round(r.top)));
      if (tops.size > 1) wrapped.push(label(el));
    }
  }
  const main = document.querySelector('main') || document.body;
  return {
    h1: [...document.querySelectorAll('h1')].filter(h => h.getBoundingClientRect().width > 0).length,
    overflowX: document.documentElement.scrollWidth - innerWidth,
    height: document.documentElement.scrollHeight,
    controls, firstView, contrast, under24, under44, unnamed, wrapped,
    noAccess: /have access to this page/i.test(main.innerText),
    chars: main.innerText.trim().length,
  };
}
"""

def main():
    out = sys.argv[1]
    shard = int(sys.argv[2]) if len(sys.argv) > 2 else 0
    shards = int(sys.argv[3]) if len(sys.argv) > 3 else 1
    os.makedirs(out, exist_ok=True)
    report = []
    with sync_playwright() as p:
        b = p.chromium.launch(channel='msedge')
        for i, (sid, route, actor, snap) in enumerate(ROUTES):
            if i % shards != shard:
                continue
            for width, theme in [(390,'light'), (768,'light'), (1440,'light'), (1440,'dark')]:
                ctx = b.new_context(viewport={'width': width, 'height': 844 if width < 600 else 900}, color_scheme=theme, reduced_motion='reduce')
                state = {'actor_id': actor, 'snapshot_id': snap}
                ctx.add_init_script(f"sessionStorage.setItem('ehalalan-demo', JSON.stringify({json.dumps(state)}))")
                page = ctx.new_page()
                errors = []
                page.on('console', lambda m: errors.append(m.text[:200]) if m.type == 'error' else None)
                page.on('pageerror', lambda e: errors.append(str(e)[:200]))
                row = {'id': sid, 'route': route, 'actor': actor, 'moment': snap, 'width': width, 'theme': theme}
                try:
                    r = route
                    if r.startswith('discover:'):
                        src, prefix = r[9:].split('|')
                        page.goto(BASE + src); page.wait_for_timeout(2000)
                        href = page.eval_on_selector(f'a[href*="{prefix}"]', 'a => a.getAttribute("href")')
                        r = href.split('#', 1)[-1]
                        row['route'] = r
                    page.goto(BASE + r)
                    page.wait_for_timeout(900)
                    try:
                        page.wait_for_function("() => !document.querySelector('.skeleton')", timeout=5000)
                    except Exception:
                        row['stillLoading'] = True
                    page.wait_for_timeout(500)
                    row.update(page.evaluate(METRICS))
                    shot = f'{sid}_{width}_{theme}.png'
                    page.screenshot(path=os.path.join(out, shot), full_page=True)
                    row['shot'] = shot
                except Exception as e:
                    row['failed'] = str(e)[:300]
                row['errors'] = errors[:5]
                report.append(row)
                ctx.close()
            print(sid, 'done', flush=True)
            with open(os.path.join(out, f'report-{shard}.json'), 'w', encoding='utf-8') as f:
                json.dump(report, f, indent=1)
        b.close()

if __name__ == '__main__':
    main()
