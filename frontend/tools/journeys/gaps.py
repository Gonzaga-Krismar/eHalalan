"""Journey steps the area tests don't cover: J1 1-5, J6 step 7, J8 steps 1, 4, 5, J3 step 7."""
import os, re, sys, traceback
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from voting import *  # shared helpers; voting.py only runs its journeys when started directly
from playwright.sync_api import sync_playwright


def j1(ctx):
    print('== J1 steps 1-5 ==')
    p = new_page(ctx); p.goto(BASE + '#/'); p.wait_for_timeout(1200)
    moment(p, 'Preparation'); go(p, '/')
    check('J1.1 hero Register to vote online + Register now', wait_text(p, 'Register to vote online') and p.get_by_role('link', name=re.compile('Register now')).count() == 1)
    p.get_by_role('link', name=re.compile('Register now')).click(); p.wait_for_timeout(900)
    p.get_by_label(re.compile('Student ID')).fill('21-1-04834')
    p.get_by_role('button', name=re.compile('^Continue')).click(); p.wait_for_timeout(600)
    p.get_by_label(re.compile('email', re.I)).first.fill('lea.santos@example.com')
    p.get_by_role('button', name=re.compile('Send')).first.click(); p.wait_for_timeout(1500)
    code = inbox_code(p)
    p.get_by_role('textbox', name=re.compile('digit 1 of 6')).click(); p.keyboard.type(code, delay=60); p.wait_for_timeout(800)
    if '/register/qr' not in p.url:
        p.get_by_role('button', name=re.compile('^(Verify|Confirm)')).first.click(); p.wait_for_timeout(1500)
    check('J1.2 QR screen with fallback code K7Q-4PX', '/register/qr' in p.url and wait_text(p, 'K7Q-4PX'), p.url)
    shot(p, 'j1-2-qr')
    act_as(p, 'Rina'); go(p, '/console/registry/desk')
    p.locator('#desk-code').fill('K7Q-4PX'); p.keyboard.press('Enter'); p.wait_for_timeout(1500)
    check('J1.3 card shows Lea', wait_text(p, 'Lea'))
    p.get_by_role('button', name=re.compile('^Approve')).click()
    check('J1.3 approved toast with Undo', wait_text(p, r'Lea S\. approved') and p.get_by_role('button', name=re.compile('^Undo')).count() >= 1)
    shot(p, 'j1-3-approved')
    act_as(p, 'Lea'); go(p, '/me')
    check("J1.4 My status says ready to vote online", wait_text(p, r"[Rr]eady to vote online"), text(p)[:400])
    dlg = demo(p, 'Inbox'); mail = dlg.inner_text(); dlg.get_by_role('button', name='Close demo controls').click()
    check("J1.4 approval email in inbox", re.search(r"ready to vote", mail, re.I), mail[:300])
    go(p, '/practice'); p.wait_for_timeout(800)
    check('J1.5 practice ballot says not counted', wait_text(p, r'PRACTICE . not counted'), text(p)[:300])
    p.close()


def j6_7(ctx):
    print('== J6 step 7: count mismatch ==')
    p = new_page(ctx); p.goto(BASE + '#/'); p.wait_for_timeout(1200)
    moment(p, 'Counting'); act_as(p, 'Maria'); scenario(p, re.compile('count.*match', re.I)); go(p, '/console/tally/checks'); p.wait_for_timeout(1200)
    t = text(p)
    check('J6.7 College F blocked', re.search(r'College F', t) and re.search(r'(?i)block|failed|mismatch', t), t[:600])
    check('J6.7 incident opened', re.search(r'(?i)incident', t), t[:600])
    check('J6.7 no override offered', p.get_by_role('button', name=re.compile('override|certify anyway', re.I)).count() == 0)
    shot(p, 'j6-7-mismatch')
    go(p, '/console/tally/certify/el-colf-2027'); p.wait_for_timeout(1200)
    btn = p.get_by_role('button', name=re.compile('^Certify'))
    check('J6.7 College F cannot be certified', btn.count() == 0 or btn.first.is_disabled(), text(p)[:400])
    p.close()


def j8(ctx):
    print('== J8 steps 1, 4, 5 ==')
    p = new_page(ctx); p.goto(BASE + '#/news'); p.wait_for_timeout(1500)
    check('J8.1 news lists posts', wait_text(p, 'Official list of candidates'))
    go(p, '/schedule'); check('J8.1 schedule shows voting day', wait_text(p, 'Apr 29'))
    go(p, '/candidates'); p.wait_for_timeout(900)
    p.get_by_role('link', name=re.compile('^Compare both')).click(); p.wait_for_timeout(1200)
    check('J8.1 compare President A vs B', '/compare' in p.url and wait_text(p, 'Carlo Mendoza') and wait_text(p, 'Benjo Navarro'))
    shot(p, 'j8-1-compare')
    moment(p, 'Results'); go(p, '/results/reveal'); p.wait_for_timeout(1500)
    check('J8.4 reveal starts at President with seed numbers', wait_text(p, '4,210') and wait_text(p, '3,987'))
    p.get_by_role('button', name=re.compile('^Next position')).click(); p.wait_for_timeout(700)
    check('J8.4 reveals one by one', wait_text(p, r'2 of \d+') and wait_text(p, '5,120'))
    go(p, '/results'); p.wait_for_timeout(1200)
    p.get_by_role('button', name=re.compile('Download PDF')).first.click()
    check('J8.4 download does something visible', wait_text(p, r'[Dd]ownload'))
    p.get_by_role('radio', name='Table').or_(p.get_by_role('button', name=re.compile('table', re.I))).first.click(); p.wait_for_timeout(600)
    check('J8.4 show as table works', p.locator('main table').count() >= 1)
    moment(p, 'Counting'); act_as(p, 'Paolo'); go(p, '/console'); p.wait_for_timeout(1500)
    t = text(p); shot(p, 'j8-5-watcher')
    check('J8.5 watcher sees turnout and certification invite', re.search(r'(?i)turnout', t) and re.search(r'(?i)certif', t), t[:700])
    go(p, '/console/tally/certify/el-ssc-2027'); p.wait_for_timeout(1500)
    check('J8.5 watcher has no write buttons', p.get_by_role('button', name=re.compile('^(Certify|Publish|Run)')).count() == 0)
    p.close()


def j3_7(ctx):
    print('== J3 steps 6-7 ==')
    p = new_page(ctx); p.goto(BASE + '#/'); p.wait_for_timeout(1200)
    moment(p, 'Screening · Apr 6'); act_as(p, 'Maria'); go(p, '/console/candidacy/hardcopy'); p.wait_for_timeout(1200)
    p.get_by_text('Carlo Mendoza').first.click(); p.wait_for_timeout(1000)
    for box in p.get_by_role('checkbox').all():
        if not box.is_checked():
            box.check(force=True)
    p.get_by_role('button', name=re.compile('Hardcopy received')).click(); p.wait_for_timeout(1500)
    if p.get_by_role('dialog').count():
        p.get_by_role('dialog').get_by_role('button').last.click(); p.wait_for_timeout(1200)
    act_as(p, 'Carlo'); go(p, '/me/candidacy'); p.wait_for_timeout(1200)
    check('J3.7 Carlo is an official candidate', wait_text(p, r'official candidate'), text(p)[:400])
    shot(p, 'j3-7-official')
    p.close()


if __name__ == '__main__':
    todo = {'j1': j1, 'j3': j3_7, 'j6': j6_7, 'j8': j8}
    with sync_playwright() as pw:
        b = pw.chromium.launch(channel='msedge')
        for k in sys.argv[1:] or list(todo):
            ctx = b.new_context(viewport={'width': 1440 if k in ('j6',) else 1280, 'height': 900})
            try:
                todo[k](ctx)
            except Exception as e:
                check(k + ' ran to the end', False, str(e).split('Call log')[0][:500])
            ctx.close()
        b.close()
    print(f'\n{sum(1 for _, ok in results if ok)}/{len(results)} checks passed')
    print('errors:', len(errors), errors[:5])
