"""Click-through of J5 and J3 step 6 (plus J6 step 2 and J7 step 2 as regression) against the dev server.
Everything is reached by clicking, in one page, because mock writes live in memory.
Usage: python journeys.py [width ...]   (default 1440 390)"""
import json, os, re, sys, tempfile
from playwright.sync_api import sync_playwright, expect

BASE = 'http://localhost:5180/#'
SHOTS = os.path.join(tempfile.gettempdir(), 'ehalalan-shots', 'redesign-staff', 'journeys')
os.makedirs(SHOTS, exist_ok=True)
expect.set_options(timeout=8000)


def open_page(b, width, actor, snap):
    ctx = b.new_context(viewport={'width': width, 'height': 844 if width < 600 else 900}, reduced_motion='reduce')
    state = json.dumps({'actor_id': actor, 'snapshot_id': snap})
    ctx.add_init_script(f"if(!sessionStorage.getItem('ehalalan-demo'))sessionStorage.setItem('ehalalan-demo', JSON.stringify({state}))")
    page = ctx.new_page()
    errors = []
    page.on('console', lambda m: errors.append(m.text) if m.type in ('error', 'warning') else None)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(BASE + '/console')
    # a first visit may open the tour; it is not part of these journeys
    page.wait_for_timeout(1200)
    return ctx, page, errors


def main_area(page):
    return page.locator('main#main')


def module(page, name):
    """Primary navigation: sidebar on desktop, Menu on phone."""
    rx = re.compile('^' + name)
    if page.viewport_size['width'] >= 1024:
        page.locator('aside').get_by_role('link', name=rx).click()
    else:
        page.get_by_role('button', name='Menu', exact=True).click()
        page.get_by_role('dialog').get_by_role('link', name=rx).first.click()


def sub(page, name):
    """Secondary navigation: indented list on desktop, the section button on phone."""
    if page.viewport_size['width'] >= 1024:
        page.locator('aside').get_by_role('link', name=name, exact=True).click()
    else:
        page.locator('main#main').get_by_role('button', name=re.compile('Pages$')).click()
        page.get_by_role('dialog').get_by_role('link', name=name, exact=True).click()


def shot(page, name):
    page.wait_for_timeout(350)
    page.screenshot(path=f'{SHOTS}/{name}_{page.viewport_size["width"]}.png')


def ok(msg):
    print('  PASS', msg, flush=True)


def j5(b, width):
    ctx, p, errors = open_page(b, width, 'p-ana', 'snap-campaign')
    m = main_area(p)
    # 1 Today: College C only
    expect(m.get_by_text('128 waiting at your desk')).to_be_visible()
    expect(m.get_by_text('6 registrations need attention')).to_be_visible()
    expect(m.get_by_text('College C only')).to_be_visible()
    expect(m.get_by_text('1,342')).to_have_count(0)
    expect(m.get_by_text('college desks')).to_have_count(0)
    shot(p, 'j5-1-today'); ok('J5.1 Today shows College C: 128 waiting, 6 need attention')

    # 2 Desk mode: scan Juan, duplicate warning, approve
    m.get_by_role('link', name='Open desk mode').first.click()
    m.get_by_text('Demo shortcuts').click()
    m.get_by_role('button', name='Demo: scan Juan').click()
    expect(m.get_by_text('Another email also tried to activate this ID')).to_be_visible()
    approve = m.get_by_role('button', name=re.compile('^Approve'))
    box = approve.bounding_box()
    assert box and box['y'] + box['height'] <= p.viewport_size['height'], f'Approve is below the first screen: {box}'
    shot(p, 'j5-2-card')
    approve.click()
    expect(p.get_by_text(re.compile(r'^Juan .* approved$'))).to_be_visible()
    expect(p.get_by_text('The other request was cancelled.')).to_be_visible()
    expect(p.get_by_role('button', name=re.compile('^Undo'))).to_be_visible()
    expect(p.locator('#desk-code')).to_be_focused()
    expect(m.get_by_text('143 approved today')).to_be_visible()
    shot(p, 'j5-2-approved')
    p.locator('#desk-code').fill('M3D-8RT'); p.keyboard.press('Enter')
    expect(m.get_by_text('Already approved', exact=True).first).to_be_visible()
    m.get_by_role('button', name='Scan next').click()
    ok('J5.2 duplicate warning, approved with 10 s undo, other request cancelled, field refocused')

    # 3 Exceptions: fix one bounced email after an ID check
    if width < 1024:  # desk mode is a focused task on small screens: leave it first
        m.get_by_role('link', name='Exit desk mode').click()
    sub(p, 'Exceptions')
    expect(m.get_by_role('heading', name='6 bounced emails')).to_be_visible()
    m.get_by_role('button', name=re.compile('^Fix ')).first.click()
    dlg = p.get_by_role('dialog')
    dlg.get_by_role('button', name='Fix this case').click()
    expect(dlg.get_by_role('alert').first).to_be_visible()  # no fix without the ID check
    dlg.get_by_text('I checked their CMU ID').click()
    dlg.get_by_role('button', name='Fix this case').click()
    expect(p.get_by_text(re.compile(r' fixed$'))).to_be_visible()
    expect(m.get_by_role('heading', name='5 bounced emails')).to_be_visible()
    shot(p, 'j5-3-exceptions'); ok('J5.3 "6 bounced emails", one fixed only after the ID check')

    # 4 Progress: remind waiting
    sub(p, 'Progress and reminders')
    m.get_by_role('button', name='Remind 128 waiting').click()
    dlg = p.get_by_role('dialog')
    expect(dlg.get_by_text('Remind 128 students?')).to_be_visible()
    dlg.get_by_role('button', name='Send reminders').click()
    expect(p.get_by_text('128 reminders sent')).to_be_visible()
    shot(p, 'j5-4-reminded')
    p.get_by_role('button', name='Demo', exact=True).click()
    demo = p.get_by_role('dialog', name='Demo controls')
    demo.get_by_role('tab', name=re.compile('^Inbox')).click()
    expect(demo.get_by_text('Reminder: show your QR code at your college desk').first).to_be_visible()
    ok('J5.4 "Remind 128 waiting", confirmed, toast and reminder email in the Demo inbox')

    # 5 Scenario duplicate_attempt: Today spike
    demo.get_by_role('tab', name='Scenarios').click()
    demo.get_by_role('switch', name='Duplicate attempt').click()
    demo.get_by_role('button', name='Close demo controls').click()
    module(p, 'Today')
    expect(m.get_by_text('College C: 14 duplicate attempts today')).to_be_visible()
    expect(m.get_by_text('Do this next')).to_be_visible()
    expect(m.get_by_role('heading', name='College C: 14 duplicate attempts today')).to_be_visible()
    shot(p, 'j5-5-spike'); ok('J5.5 spike is the "Do this next" item on Today')
    assert not errors, errors[:5]
    ctx.close()


def j3_6(b, width):
    ctx, p, errors = open_page(b, width, 'p-maria', 'snap-screen')
    m = main_area(p)
    if p.get_by_role('dialog').count():
        p.keyboard.press('Escape')
    module(p, 'Candidacy')
    sub(p, 'Hardcopy desk')
    m.get_by_label('Reference on the print pack').fill('COC-2027-0142')
    m.get_by_role('button', name='Find', exact=True).click()
    expect(m.get_by_role('heading', name='Carlo Mendoza')).to_be_visible()
    done = m.get_by_role('button', name='Hardcopy received')
    expect(done).to_be_disabled()
    for label in ['Signed COC original', 'Print pack with the QR code', 'CMU ID shown']:
        m.get_by_text(label, exact=True).click()
    expect(done).to_be_enabled()
    shot(p, 'j3-6-ticked')
    done.click()
    expect(p.get_by_text('Official candidate + registration approved')).to_be_visible()
    expect(m.get_by_text('This candidate is official and registration is approved.')).to_be_visible()
    shot(p, 'j3-6-received')
    m.get_by_role('button', name='Next pack').click()
    expect(m.get_by_label('Reference on the print pack')).to_be_focused()
    expect(m.get_by_label('Reference on the print pack')).to_have_value('')
    module(p, 'Voter Registry')
    m.get_by_label('Search by name or student ID').fill('Carlo Mendoza')
    p.wait_for_timeout(800)
    row = m.locator('tbody tr:visible, ul li:visible button:visible').filter(has_text='Carlo Mendoza').first
    expect(row).to_contain_text('Approved')
    ok('J3.6 toast "Official candidate + registration approved"; voter row shows Approved; ready for the next pack')
    assert not errors, errors[:5]
    ctx.close()


def j6_2(b, width):
    ctx, p, errors = open_page(b, width, 'p-maria', 'snap-vote')
    m = main_area(p)
    if p.get_by_role('dialog').count():
        p.keyboard.press('Escape')
    expect(m.get_by_role('heading', name=re.compile('^College C on-site voting paused for'))).to_be_visible()
    expect(m.get_by_role('link', name='Resume voting')).to_be_visible()
    turnout = m.locator('[aria-labelledby=turnout-h]')
    expect(turnout).to_contain_text('6,412')
    expect(turnout).to_contain_text('42.7%')
    text = m.inner_text()
    assert 'Carlo Mendoza' not in text and 'President' not in text, 'Today must not show candidates or vote counts during voting'
    shot(p, 'j6-2-today'); ok('J6.2 pause is the next action; turnout 6,412 (42.7%); no vote counts')
    assert not errors, errors[:5]
    ctx.close()


def j7_2(b, width):
    ctx, p, errors = open_page(b, width, 'p-maria', 'snap-archived')
    m = main_area(p)
    if p.get_by_role('dialog').count():
        p.keyboard.press('Escape')
    module(p, 'Info')
    m.get_by_role('link', name='New election from previous').click()
    m.get_by_role('button', name='Create election', exact=True).click()
    p.get_by_role('dialog').get_by_role('button', name='Create election').click()
    expect(p.get_by_text(re.compile(r'positions copied\. 0 candidates, voters and results\.'))).to_be_visible()
    expect(m.get_by_role('heading', level=1, name='SSC General Election 2028')).to_be_visible()
    shot(p, 'j7-2-created'); ok('J7.2 new election: positions copied, 0 candidates, voters and results')
    assert not errors, errors[:5]
    ctx.close()


if __name__ == '__main__':
    import os
    os.makedirs(SHOTS, exist_ok=True)
    widths = [int(a) for a in sys.argv[1:]] or [1440, 390]
    failed = 0
    with sync_playwright() as pw:
        b = pw.chromium.launch(channel='msedge')
        for w in widths:
            for fn in (j5, j3_6, j6_2, j7_2):
                print(f'{fn.__name__} @ {w}', flush=True)
                try:
                    fn(b, w)
                except Exception as e:
                    failed += 1
                    print('  FAIL', str(e)[:900], flush=True)
        b.close()
    print('FAILED journeys:', failed)
    sys.exit(1 if failed else 0)
