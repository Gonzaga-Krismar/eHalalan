"""J6 steps 4-7 and J7 click-through, with the section D numbers. Switches actors and moments in the Demo bar."""
import os, re, sys, tempfile, traceback
from lib import *

OUT = os.path.join(tempfile.gettempdir(), 'ehalalan-shots', 'redesign-tally', 'journeys')
os.makedirs(OUT, exist_ok=True)
WIDTH = int(sys.argv[1]) if len(sys.argv) > 1 else 1440
errors, results = [], []


def main(page):
    return page.locator('main')


def has(page, *texts, where=None):
    box = where or main(page)
    for t in texts:
        expect(box).to_contain_text(t, timeout=8000)


def lacks(page, text):
    expect(main(page)).not_to_contain_text(text)


def sane(page, name):
    over = page.evaluate('() => document.documentElement.scrollWidth - window.innerWidth')
    h1 = page.locator('h1').count()
    page.screenshot(path=f'{OUT}/{name}_{WIDTH}.png', full_page=True)
    assert over <= 0, f'{name}: sideways overflow {over}px'
    assert h1 == 1, f'{name}: {h1} h1 headings'


def step(name, fn):
    try:
        fn()
        results.append((name, 'PASS', ''))
    except Exception as e:
        results.append((name, 'FAIL', str(e)[:700]))
        traceback.print_exc(limit=2)
    print(results[-1][:2], flush=True)


with sync_playwright() as p:
    b = p.chromium.launch(channel='msedge')
    ctx, page = context(b, 'p-maria', 'snap-vote', WIDTH, errors=errors)

    def d_voting():
        go(page, '/console/tally/turnout')
        has(page, '6,412', 'of 15,000 (42.7%)', 'Ballots in box', 'College C on-site voting is paused')
        t = main(page).inner_text()
        assert t.count('6,412') >= 2, 'ballots in box should also read 6,412'
        for banned in ('Carlo Mendoza', '4,210'):
            lacks(page, banned)
        sane(page, 'D_turnout_voting')
        go(page, '/console/tally/certify/el-ssc-2027')
        has(page, 'Counts are sealed until voting closes.')
        sane(page, 'D_certify_sealed')
    step('D voting 1:30 PM numbers, sealed', d_voting)

    def j6_4():
        move_to(page, 'snap-count')
        go(page, '/console/tally/turnout')
        has(page, '10,412', 'of 15,000', '1,068', '1,350')
        sane(page, 'J6-4_turnout_final')
        go(page, '/console/tally/checks')
        row = page.locator('[data-election="el-ssc-2027"]')
        expect(row).to_contain_text('Ready to certify', timeout=8000)
        expect(row).to_contain_text('Ties flagged')
        expect(row).to_contain_text('1 tie')
        expect(row).not_to_contain_text('Failed')
        sane(page, 'J6-4_checks')
    step('J6-4 checks: SSC passes, 1 tie flagged', j6_4)

    def certify_as(n):
        page.get_by_role('button', name=f'Certify as approver {n} of 2').click()
        page.get_by_role('dialog').get_by_role('button', name='Certify', exact=True).click()
        reconfirm(page)
        settle(page, 600)

    def j6_5():
        go(page, '/console/tally/certify/el-ssc-2027')
        has(page, 'Certified by 0 of 2', 'Carlo Mendoza', '4,210', '3,987', '51.4%', '48.6%', '2,215', 'Won by 223',
            'Dominic Salonga', 'Party Beta', '5,120', '4,903', 'Won by 217', '8,996', 'Uncontested', 'Leo Domingo', 'Mika Santiago', '512', 'Watchers present: 3')
        sane(page, 'J6-5_certify_before')
        certify_as(1)
        has(page, 'Certified by 1 of 2', 'You already certified. A different approver must certify next.')
        expect(page.get_by_role('button', name=re.compile('^Certify as approver'))).to_have_count(0)
        sane(page, 'J6-5_after_maria')
        go(page, '/console/tally/publish/el-ssc-2027')
        has(page, 'Not ready to publish', 'certified by 1 of 2', 'Jose')
        sane(page, 'J6-5_publish_not_ready')
        act_as(page, 'p-jose')
        go(page, '/console/tally/certify/el-ssc-2027')
        certify_as(2)
        has(page, 'Certified by 2 of 2 · still not public', 'Results are final. Ready to publish.')
        sane(page, 'J6-5_certified')
        act_as(page, None)
        go(page, '/results/el-ssc-2027')
        lacks(page, '4,210')
        act_as(page, 'p-maria')
        go(page, '/console/tally/certify/el-ssc-2027')
        has(page, 'Certified by 2 of 2')
        expect(page.get_by_role('button', name=re.compile('^Certify as approver'))).to_have_count(0)
    step('J6-5 two-person certification, not public', j6_5)

    def j6_6():
        go(page, '/console/tally/publish/el-ssc-2027')
        has(page, 'Certified by 2 of 2', 'This cannot be taken back')
        sane(page, 'J6-6_publish_ready')
        page.get_by_role('button', name='Schedule for 9:00 PM').click()
        page.get_by_role('dialog').get_by_role('button', name='Schedule', exact=True).click()
        reconfirm(page)
        settle(page, 600)
        has(page, 'Not public yet. Scheduled for', '9:00 PM', 'Scheduled by Maria')
        first = main(page).locator('p[aria-live="off"]').inner_text()
        page.wait_for_timeout(2200)
        assert main(page).locator('p[aria-live="off"]').inner_text() != first, 'countdown does not move'
        sane(page, 'J6-6_scheduled')
        move_to(page, 'snap-results')
        act_as(page, None)
        go(page, '/results/el-ssc-2027')
        has(page, 'Carlo Mendoza', '4,210')
        res = main(page).inner_text()
        page.screenshot(path=f'{OUT}/J6-6_public_results_{WIDTH}.png', full_page=True)
        go(page, '/news')
        news = main(page).inner_text()
        assert re.search('results', news, re.I), 'no results news post'
        go(page, '/')
        home = main(page).inner_text()
        news += home
        for name, text in (('results', res), ('news and home', news)):
            hit = re.search(r'.{0,80}(protest|recount).{0,80}', text, re.I | re.S)
            print('protest on', name, ':', hit.group(0).replace(chr(10), ' ') if hit else None, flush=True)
        assert re.search('protest|recount', res + news, re.I), 'protest window not shown publicly'
        act_as(page, 'p-maria')
        go(page, '/console/tally/publish/el-ssc-2027')
        has(page, 'Published 9:00 PM', 'Protest window closes')
        sane(page, 'J6-6_published')
        go(page, '/console/tally/certify/el-ssc-2027')
        has(page, '8:41 PM', '8:52 PM')
    step('J6-6 schedule 9:00 PM, public after Results; certified 8:41 / 8:52', j6_6)

    def j6_7():
        move_to(page, 'snap-count')
        act_as(page, 'p-maria')
        scenario(page, 'Count mismatch')
        go(page, '/console/tally/checks')
        row = page.locator('[data-election="el-colf-2027"]')
        expect(row).to_contain_text('Certification is blocked', timeout=8000)
        expect(row).to_contain_text('1,350 participation records ≠ 1,347 ballots · 3 missing')
        expect(row).to_contain_text('No one can override')
        expect(row).to_contain_text(re.compile(r'Open incident CASE-2027-\d{3}'))
        expect(row.get_by_role('link', name=re.compile('Certify'))).to_have_count(0)
        ref = re.search(r'CASE-2027-\d{3}', row.inner_text()).group(0)
        sane(page, 'J6-7_checks_blocked')
        go(page, '/console/tally/certify/el-colf-2027')
        has(page, 'Certification is blocked', 'There is no override')
        expect(page.get_by_role('button', name=re.compile('^Certify as approver'))).to_have_count(0)
        sane(page, 'J6-7_certify_blocked')
        go(page, '/console/records/cases')
        has(page, ref)
        assert main(page).inner_text().count(ref) <= 2, 'incident listed more than once'
        sane(page, 'J6-7_cases')
        scenario(page, 'Count mismatch', False)
    step('J6-7 mismatch blocks College F, incident opened, no override', j6_7)

    def j7_1():
        move_to(page, 'snap-archived')
        act_as(page, 'p-maria')
        go(page, '/console/records/handover')
        has(page, 'Roles expire and new holders are named', 'Access is transferred', 'A restore was tested', 'Retention is set', 'Export the handover package')
        sane(page, 'J7-1_handover')
    step('J7-1 handover wizard steps', j7_1)

    def j7_2():
        go(page, '/console/info/elections/new')
        t = main(page).inner_text()
        assert 'SSC' in t, 'previous SSC election not offered'
        page.screenshot(path=f'{OUT}/J7-2_new_election_{WIDTH}.png', full_page=True)
        btn = main(page).get_by_role('button', name=re.compile('create|copy', re.I))
        assert btn.count() >= 1, 'no create button: ' + t[:300]
        btn.last.click()
        page.wait_for_timeout(500)
        dlg = page.get_by_role('dialog')
        if dlg.count():
            dlg.get_by_role('button', name=re.compile('create|copy|confirm', re.I)).last.click()
        settle(page, 800)
        page.screenshot(path=f'{OUT}/J7-2_created_{WIDTH}.png', full_page=True)
        print(main(page).inner_text()[:900])
    step('J7-2 new election from previous (INF-08, other area)', j7_2)

    def j7_3():
        act_as(page, 'p-rico')
        go(page, '/console/admin/roles/role-system-admin')
        has(page, 'You hold this role')
        go(page, '/console/admin/roles/role-canvassing')
        page.get_by_label('Add a person').select_option('p-rico')
        region = page.locator('[data-region="save"]')
        expect(region).to_contain_text("Safety rule 1: You can't change your own access.", timeout=8000)
        expect(region).to_contain_text('Safety rule 3:')
        expect(region.get_by_role('button', name=re.compile('^Save'))).to_be_disabled()
        sane(page, 'J7-3_rules_1_3')
        page.get_by_role('button', name='Undo changes').click()
        page.get_by_role('button', name='Remove Jose Cabrera').click()
        expect(region).to_contain_text('At least two people must hold Certify.', timeout=8000)
        expect(region.get_by_role('button', name=re.compile('^Save'))).to_be_disabled()
        page.get_by_role('button', name='Undo changes').click()
    step('J7-3 Rico blocked by rules 1 and 3 (and rule 5)', j7_3)

    def j7_4():
        go(page, '/console/admin/roles/role-colc-head')
        page.get_by_role('checkbox', name=re.compile('Control voting')).check()
        region = page.locator('[data-region="save"]')
        save = region.get_by_role('button', name='Save and request approval')
        expect(save).to_be_enabled(timeout=8000)
        sane(page, 'J7-4_editor')
        save.click()
        dlg = page.get_by_role('dialog')
        expect(dlg).to_contain_text('Control voting')
        dlg.get_by_role('button', name='Save and request approval').click()
        reconfirm(page)
        settle(page, 700)
        has(page, 'Waiting for approval', 'Control voting for Ana')
        sane(page, 'J7-4_pending')
        act_as(page, 'p-maria')
        go(page, '/console/admin/approvals')
        card = page.locator('[data-request]').filter(has_text=re.compile('Control voting for Ana'))
        expect(card).to_have_count(1, timeout=8000)
        expect(card).to_contain_text('College C only')
        sane(page, 'J7-4_approvals')
        card.get_by_role('button', name='Approve').click()
        page.get_by_role('dialog').get_by_role('button', name='Approve', exact=True).click()
        reconfirm(page)
        settle(page, 700)
        has(page, 'Already decided', 'Approved by Maria')
        expect(card.get_by_role('button', name='Approve')).to_have_count(0)
        sane(page, 'J7-4_approved')
        go(page, '/console/records/audit')
        has(page, 'Control voting')
        sane(page, 'J7-4_audit')
    step('J7-4 request approval, Maria approves with code', j7_4)

    ctx.close()
    b.close()

print('\n'.join(f'{r[1]}  {r[0]}  {r[2]}' for r in results))
print('console errors:', len(errors))
for e in errors[:15]:
    print(' ', e)
