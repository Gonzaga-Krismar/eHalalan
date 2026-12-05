"""Scheduled publication: certify twice, schedule a few minutes ahead, move past it, public results appear."""
import os, re, sys
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'voting.py'), encoding='utf-8').read().split('# ── J2 helpers')[0])
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    b = pw.chromium.launch(channel='msedge'); ctx = b.new_context(viewport={'width': 1280, 'height': 900}); p = new_page(ctx)
    p.clock.install()
    p.goto(BASE + '#/'); p.clock.run_for(2000); p.wait_for_timeout(800)
    moment(p, 'Counting')
    for who, n in (('Maria', 1), ('Jose', 2)):
        act_as(p, who); go(p, '/console/tally/certify/el-ssc-2027')
        p.get_by_role('button', name=re.compile('^Certify as approver')).click()
        p.get_by_role('dialog').get_by_role('button', name=re.compile('^Certify')).click(); reconfirm(p)
    go(p, '/results'); check('not public after certification', wait_text(p, 'not published yet'))
    act_as(p, 'Maria'); go(p, '/console/tally/publish/el-ssc-2027')
    p.get_by_role('button', name='Schedule for 9:00 PM').click()
    p.get_by_role('dialog').get_by_role('button', name='Schedule', exact=True).click(); reconfirm(p)
    act_as(p, 'Visitor'); go(p, '/results'); check('not public before the scheduled time', wait_text(p, 'not published yet'))
    p.clock.fast_forward('01:00:00'); go(p, '/'); go(p, '/results'); p.clock.run_for(2000)
    check('public after the scheduled time', wait_text(p, '4,210'), text(p)[:400])
    b.close()
print(f'{sum(1 for _, ok in results if ok)}/{len(results)} checks passed; errors: {errors[:3]}')
