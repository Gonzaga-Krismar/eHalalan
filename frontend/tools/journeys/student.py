"""Click-through for the student / ballot / candidacy redesign (J1, J3, J4 and recovery cases).
Needs the dev server on http://localhost:5180. Usage: python journeys.py [j1 j3 j4 edge ...]
"""
import json, os, re, sys, tempfile
from playwright.sync_api import sync_playwright, expect

OUT = os.path.join(tempfile.gettempdir(), 'ehalalan-shots', 'redesign-student', 'journeys')
BASE = 'http://localhost:5180/#'
os.makedirs(OUT, exist_ok=True)
expect.set_options(timeout=9000)
PASS, FAIL, ERRORS, LAYOUT = [], [], [], []


def check(name, cond, extra=''):
    (PASS if cond else FAIL).append(name)
    print(('  ok   ' if cond else '  FAIL ') + name + ((' :: ' + str(extra)[:200]) if extra and not cond else ''), flush=True)


def open_ctx(b, actor, snap, width=390, scenarios=None, clock=False):
    c = b.new_context(viewport={'width': width, 'height': 844 if width < 600 else 900}, reduced_motion='reduce', accept_downloads=True)
    state = {'actor_id': actor, 'snapshot_id': snap}
    if scenarios:
        state['scenarios'] = scenarios
    c.add_init_script(f"if(!sessionStorage.getItem('ehalalan-demo'))sessionStorage.setItem('ehalalan-demo', JSON.stringify({json.dumps(state)}))")
    p = c.new_page()
    if clock:
        p.clock.install()
    p.on('console', lambda m: ERRORS.append(f'{p.url} :: {m.text}') if m.type == 'error' else None)
    p.on('pageerror', lambda e: ERRORS.append(f'{p.url} :: {e}'))
    return c, p


def go(p, route):
    p.goto(BASE + route)
    p.wait_for_timeout(1200)


def settle(p, name, ms=700):
    """screenshot + one h1 + no sideways scroll"""
    p.wait_for_timeout(ms)
    h1 = p.locator('h1:visible').count()
    over = p.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth')
    if h1 != 1 or over > 0:
        LAYOUT.append(f'{name}: h1={h1} overflow={over}')
    p.screenshot(path=f'{OUT}/{name}.png', full_page=True)


def code_from_inbox(p):
    return p.evaluate("async () => (await import('/src/mock/store.ts')).getState().db.demo_emails.find(m => m.code).code")


def type_code(p, code):
    for i, ch in enumerate(code):
        p.get_by_label(re.compile(f'code digit {i + 1} of 6')).fill(ch)


def h1(p):
    return p.locator('h1:visible').first


def see(p, text):
    expect(p.get_by_text(text).first).to_be_visible()
    return True


def next_button(p):
    return p.get_by_role('button', name=re.compile(r'^(Next|Review my ballot|Skip)'))


def fill_ballot(p, tag, blank_at=None, check_reps=False):
    """walk every position until review; returns number of positions seen"""
    n = 0
    results = {}
    while '/review' not in p.url:
        expect(next_button(p)).to_be_visible()
        title = h1(p).inner_text()
        n += 1
        boxes = p.locator('main [role=checkbox][data-choice]')
        if blank_at == n:
            p.locator('main [data-choice]').filter(has_text='Leave blank').click()
        elif boxes.count() and check_reps and 'reps' not in results and p.get_by_text('Vote for up to 3').count():
            for i in range(3):
                boxes.nth(i).click()
            fourth = boxes.nth(3)
            fourth.click(force=True)
            results['reps'] = (fourth.get_attribute('aria-checked'), fourth.get_attribute('aria-disabled'), p.locator('main [role=checkbox][aria-checked=true]').count())
            see(p, 'Unselect one to choose another.')
            settle(p, f'{tag}_reps_max')
        else:
            p.locator('main [data-choice]').first.click()
        if n == 1:
            settle(p, f'{tag}_position1', 300)
        next_button(p).click()
        p.wait_for_timeout(450)
        if n > 20:
            break
    return n, results


def j1(b):
    print('J1 voting (steps 6-8) at 390')
    c, p = open_ctx(b, 'p-lea', 'snap-vote-am')
    go(p, '/me')
    check('STU-03 answers "You can vote now"', h1(p).inner_text() == 'You can vote now', h1(p).inner_text())
    settle(p, 'j1_status')
    p.get_by_role('link', name='Start voting').click()
    expect(h1(p)).to_have_text('You have 2 ballots today')
    check('J1.6 "You have 2 ballots today"', True)
    check('STU-05 second ballot is locked with a reason', p.get_by_role('button', name='Opens after ballot 1').is_disabled())
    settle(p, 'j1_vote_start')
    p.get_by_role('link', name='Start SSC ballot').click()
    p.wait_for_timeout(900)
    check('STU-06 shows "Ballot 1 of 2"', see(p, 'Ballot 1 of 2'))
    n, _ = fill_ballot(p, 'j1_ssc', blank_at=3)
    check('J1.7 SSC has 8 positions', n == 8, n)
    check('J1.7 blank warning on review', see(p, 'You left 1 position blank.'))
    check('STU-07 title is review', h1(p).inner_text().startswith('Review'))
    settle(p, 'j1_ssc_review')
    p.get_by_role('button', name='Change President').first.click() if p.get_by_role('button', name='Change President', exact=True).count() else p.get_by_role('button', name=re.compile('^Change')).first.click()
    p.wait_for_timeout(600)
    check('Change opens one position with "Back to review" only', p.get_by_role('button', name='Back to review').count() == 1 and p.get_by_role('button', name='Back', exact=True).count() == 0)
    p.get_by_role('button', name='Back to review').click()
    p.wait_for_timeout(600)
    p.get_by_role('button', name='Submit my ballot').click()
    dlg = p.get_by_role('dialog')
    check('confirm dialog says what is sent', see(p, '7 positions with a choice, 1 left blank.'))
    settle(p, 'j1_ssc_confirm', 300)
    dlg.get_by_role('button', name='Submit my ballot').click()
    expect(p.get_by_text('Checking your vote…')).to_be_visible()
    check('J1.7 shows Checking first', p.get_by_text('Your vote was recorded').count() == 0)
    p.screenshot(path=f'{OUT}/j1_ssc_checking.png')
    expect(h1(p)).to_have_text('Your vote was recorded', timeout=12000)
    check('J1.7 Recorded 7KQ-4P2-XM', see(p, '7KQ-4P2-XM'))
    check('recorded screen offers "later"', p.get_by_role('link', name='Do the other ballot later').count() == 1)
    settle(p, 'j1_ssc_recorded')
    p.go_back()
    p.wait_for_timeout(900)
    check('browser Back after Recorded cannot submit again', p.get_by_role('button', name='Submit my ballot').count() == 0 and h1(p).inner_text() == 'You already voted in this election', h1(p).inner_text())
    settle(p, 'j1_back_after_recorded')
    go(p, '/vote')
    expect(h1(p)).to_have_text('1 ballot left')
    check('STU-05 shows 1 ballot left with reference', see(p, '7KQ-4P2-XM'))
    settle(p, 'j1_one_left')
    p.get_by_role('link', name=re.compile('^Start College C ballot')).click()
    p.wait_for_timeout(900)
    n, res = fill_ballot(p, 'j1_colc', check_reps=True)
    check('J1.8 choose 3 representatives, 4th stays unselected', res.get('reps') == ('false', 'true', 3), res)
    p.get_by_role('button', name='Submit my ballot').click()
    p.get_by_role('dialog').get_by_role('button', name='Submit my ballot').click()
    expect(h1(p)).to_have_text('Your vote was recorded', timeout=12000)
    check('J1.8 Recorded 3HD-9WT-LP', see(p, '3HD-9WT-LP'))
    settle(p, 'j1_colc_recorded')
    p.get_by_role('link', name='Finish').click()
    expect(h1(p)).to_have_text('All done')
    check('J1.8 All done lists both references', p.get_by_text('7KQ-4P2-XM').count() >= 1 and p.get_by_text('3HD-9WT-LP').count() >= 1)
    settle(p, 'j1_all_done')
    p.wait_for_timeout(11000)
    who = p.evaluate("JSON.parse(sessionStorage.getItem('ehalalan-demo')).actor_id")
    check('J1.8 signed out after 10 s and on home', who is None and p.url.rstrip('/').endswith('#'), (who, p.url))
    c.close()


def practice(b):
    print('Practice ballot (J1.5)')
    c, p = open_ctx(b, None, 'snap-campaign')
    go(p, '/practice')
    labels = []
    for i in range(3):
        labels.append(p.get_by_text('PRACTICE · not counted').count() >= 1)
        if i == 0:
            check('practice has no dead Back on position 1', p.get_by_role('button', name='Back', exact=True).count() == 0)
            p.get_by_role('button', name='Help', exact=True).click()
            check('help opens on the ballot without leaving it', p.get_by_role('dialog').get_by_text('Larger text', exact=True).count() >= 1)
            p.get_by_role('dialog').get_by_role('switch').click()
            p.get_by_role('button', name='Back to the ballot').click()
            check('larger text switches on', p.evaluate('document.documentElement.dataset.text') == 'large')
            settle(p, 'practice_large_text_390')
        p.locator('main [data-choice]').first.click()
        next_button(p).click()
        p.wait_for_timeout(500)
    labels.append(p.get_by_text('PRACTICE · not counted').count() >= 1)
    settle(p, 'practice_review')
    p.get_by_role('button', name='Submit practice ballot').click()
    p.get_by_role('dialog').get_by_role('button', name='Submit my ballot').click()
    expect(p.get_by_text('Checking your vote…')).to_be_visible()
    labels.append(p.get_by_text('PRACTICE · not counted').count() >= 1)
    expect(h1(p)).to_have_text('Practice complete', timeout=8000)
    labels.append(p.get_by_text('PRACTICE · not counted').count() >= 1)
    check('J1.5 PRACTICE label on every step', all(labels), labels)
    settle(p, 'practice_done')
    c.close()


def signin_register(b):
    print('Register (J1.2) and sign in')
    c, p = open_ctx(b, None, 'snap-prep')
    go(p, '/register')
    settle(p, 'reg_1')
    check('STU-01 names the step', p.get_by_text('Step 1 of 2').count() >= 1)
    p.get_by_label('Student ID').fill('21-1-04834')
    p.get_by_role('button', name='Continue').click()
    p.get_by_label('Your email').fill('lea.new@example.com')
    settle(p, 'reg_2', 200)
    p.get_by_role('button', name='Send code').click()
    expect(p.get_by_text('Type the code we emailed you')).to_be_visible()
    settle(p, 'reg_3', 200)
    type_code(p, code_from_inbox(p))
    expect(h1(p)).to_have_text('Show this QR code at your college desk')
    check('J1.2 QR screen with step 2 of 2 and K7Q-4PX', see(p, 'K7Q-4PX') and see(p, 'Step 2 of 2 · Email confirmed'))
    check('J1.2 desk hours shown', p.get_by_text('Desk hours').count() >= 1)
    settle(p, 'reg_qr')
    go(p, '/me')
    check('STU-03 waiting: next step is the QR', h1(p).inner_text() == 'Almost done: show your QR code at the desk', h1(p).inner_text())
    c.close()

    c, p = open_ctx(b, None, 'snap-campaign')
    go(p, '/signin')
    p.get_by_role('button', name='Help and accessibility').click()
    check('accessibility help works without signing in', p.get_by_role('switch').count() == 1 and p.get_by_role('link', name='Voter guide').count() >= 1)
    settle(p, 'signin_help')
    p.get_by_label('Student ID').fill('21-1-04834')
    p.get_by_role('button', name='Send code').click()
    expect(p.get_by_text('It works for 10 minutes')).to_be_visible()
    settle(p, 'signin_code', 200)
    type_code(p, '000000')
    expect(p.get_by_role('alert').first).to_be_visible()
    check('wrong code says what happened', 'match' in p.get_by_role('alert').first.inner_text())
    type_code(p, code_from_inbox(p))
    p.wait_for_timeout(1500)
    check('sign in lands on My status', '#/me' in p.url, p.url)
    c.close()


def edge(b):
    print('Recovery and special states')
    # refresh in the middle of a ballot
    c, p = open_ctx(b, 'p-lea', 'snap-vote-am')
    go(p, '/vote')
    p.get_by_role('link', name='Start SSC ballot').click()
    p.wait_for_timeout(900)
    p.locator('main [data-choice]').first.click()
    p.get_by_role('button', name='Exit').click()
    check('Exit asks before clearing', see(p, 'Leave this ballot?'))
    settle(p, 'edge_exit_dialog', 200)
    p.get_by_role('button', name='Keep voting').click()
    check('choice survives "Keep voting"', p.locator('main [data-choice][aria-checked=true]').count() == 1)
    second = p.locator('main [data-choice]').nth(1)
    second.click()
    check('single seat: tapping another name switches', second.get_attribute('aria-checked') == 'true' and p.locator('main [data-choice][aria-checked=true]').count() == 1)
    next_button(p).click()
    p.wait_for_timeout(500)
    p.reload()
    p.wait_for_timeout(1500)
    check('refresh mid ballot says it was cleared', h1(p).inner_text() == 'Your ballot was cleared', h1(p).inner_text())
    settle(p, 'edge_refresh')
    go(p, '/vote/el-ssc-2027/review')
    check('review with nothing chosen cannot submit', p.get_by_role('button', name='Submit my ballot').count() == 0)
    go(p, '/vote/el-ssc-2027/submitted')
    check('submitted page without a submission is honest', h1(p).inner_text() == "We can't see a submission here", h1(p).inner_text())
    go(p, '/vote/done')
    check('All done with nothing recorded does not claim done', h1(p).inner_text() == "You haven't voted yet", h1(p).inner_text())
    settle(p, 'edge_done_none')
    p.wait_for_timeout(11000)
    check('no auto sign-out when nothing is recorded', '#/vote/done' in p.url, p.url)
    c.close()

    for scen, tag, title in [({'not_recorded': True}, 'not_recorded', 'Your vote was not recorded'),
                             ({'lost_response': True}, 'lost_response', 'Your vote was recorded'),
                             ({'confirm_timeout': True}, 'unconfirmed', "We couldn't confirm yet. Don't submit again.")]:
        c, p = open_ctx(b, 'p-lea', 'snap-vote-am', scenarios=scen, clock=(tag == 'unconfirmed'))
        go(p, '/vote')
        p.get_by_role('link', name='Start SSC ballot').click()
        p.wait_for_timeout(900)
        fill_ballot(p, f'edge_{tag}')
        p.get_by_role('button', name='Submit my ballot').click()
        p.get_by_role('dialog').get_by_role('button', name='Submit my ballot').click()
        p.wait_for_timeout(1500)
        if tag == 'unconfirmed':
            for _ in range(24):
                p.clock.run_for(3100)
                p.wait_for_timeout(60)
                if h1(p).inner_text().startswith("We couldn't"):
                    break
        expect(h1(p)).to_have_text(title, timeout=20000)
        check(f'STU-08 {tag}: "{title}"', True)
        if tag == 'unconfirmed':
            check('unconfirmed offers Check again and no submit', p.get_by_role('button', name='Check again').count() == 1 and p.get_by_role('button', name=re.compile('Submit')).count() == 0)
            settle(p, f'edge_{tag}_result')
            go(p, '/vote')
            check('STU-05 sends an unconfirmed ballot to its status, not to Start', p.get_by_role('link', name='Check its status').count() == 1 and p.get_by_role('link', name='Start SSC ballot').count() == 0)
            settle(p, 'edge_unconfirmed_vote')
        else:
            settle(p, f'edge_{tag}_result')
        if tag == 'not_recorded':
            p.get_by_role('button', name='Check my choices first').click()
            p.wait_for_timeout(800)
            check('not recorded: choices are still there', h1(p).inner_text() == 'Review your ballot' and p.get_by_role('button', name='Submit my ballot').count() == 1, h1(p).inner_text())
        c.close()

    # idle guard
    c, p = open_ctx(b, 'p-lea', 'snap-vote-am', clock=True)
    go(p, '/vote')
    p.get_by_role('link', name='Start SSC ballot').click()
    p.clock.run_for(1500)
    p.wait_for_timeout(800)
    p.locator('main [data-choice]').first.click()
    p.clock.fast_forward('13:05')
    p.clock.run_for(1200)
    check('idle warning at 13 minutes', see(p, 'Are you still voting?'))
    p.screenshot(path=f'{OUT}/edge_idle_warn.png')
    p.clock.fast_forward('02:05')
    p.clock.run_for(2500)
    p.wait_for_timeout(600)
    check('ballot cleared at 15 minutes with a notice', 'cleared=idle' in p.url and see(p, 'Your ballot was cleared because you were away. Nothing was recorded. Start again.'), p.url)
    c.close()

    # paused, closing, not registered, closed
    for actor, snap, route, name, want in [
        ('p-lea', 'snap-vote-close', '/vote', 'edge_closing', 'You have 2 ballots today'),
        ('p-lea', 'snap-vote', '/vote', 'edge_voted_all', 'All ballots submitted'),
        ('p-lea', 'snap-count', '/me', 'edge_me_counting', "You've voted. Thank you."),
        ('p-carlo', 'snap-vote-am', '/vote', 'edge_carlo_vote', None),
        (None, 'snap-vote-am', '/vote', 'edge_visitor_voting', 'Vote online'),
        (None, 'snap-results', '/vote', 'edge_visitor_closed', 'Voting has closed'),
        (None, 'snap-vote-am', '/register', 'edge_reg_closed', 'Registration is closed'),
    ]:
        c, p = open_ctx(b, actor, snap)
        go(p, route)
        if want:
            check(f'{name}: "{want}"', h1(p).inner_text() == want, h1(p).inner_text())
        else:
            print('       ', name, '->', h1(p).inner_text())
        settle(p, name)
        c.close()


def pick(p, button, name='scan.pdf'):
    with p.expect_file_chooser() as fc:
        button.click()
    fc.value.set_files(files=[{'name': name, 'mimeType': 'application/pdf', 'buffer': b'%PDF-1.4 demo'}])
    p.wait_for_timeout(900)


def j3(b):
    print('J3 candidate')
    c, p = open_ctx(b, 'p-carlo', 'snap-prep')
    go(p, '/me/candidacy')
    settle(p, 'j3_draft')
    p.get_by_role('link', name='Continue filing').click()
    expect(h1(p)).to_have_text('Upload documents')
    check('J3.1 resumes at step 3 of 5', p.get_by_text(re.compile('Step 3 of 5')).count() >= 1)
    check('J3.1 "Saved just now"', see(p, 'Saved just now'))
    check('documents: needed first', p.get_by_role('heading', name='Still needed (3)').count() == 1)
    settle(p, 'j3_documents')
    p.get_by_role('button', name='Demo: try a 7 MB file').click()
    check('J3.2 7 MB rejected with the rule', see(p, 'This file is 7 MB. The limit is 5 MB.'))
    settle(p, 'j3_7mb', 300)
    for _ in range(4):
        if p.get_by_role('heading', name='Everything is uploaded').count():
            break
        pick(p, p.get_by_role('button', name=re.compile('^Upload ')).first)
    check('all documents uploaded', p.get_by_role('heading', name='Everything is uploaded').count() == 1)
    p.get_by_role('button', name='Save and continue').click()
    expect(h1(p)).to_have_text('Contact details')
    settle(p, 'j3_contact')
    p.get_by_role('button', name='Save and continue').click()
    expect(h1(p)).to_have_text('Review and submit')
    p.wait_for_timeout(600)
    settle(p, 'j3_review')
    fix = p.get_by_role('button', name=re.compile('^Go to step'))
    if fix.count():
        print('        review still asks:', fix.inner_text())
    p.get_by_role('button', name='Submit', exact=True).click()
    p.get_by_role('dialog').get_by_role('button', name='Submit').click()
    check('J3.2 receipt text', see(p, 'Filed (not yet approved). Reference COC-2027-0142.'))
    settle(p, 'j3_receipt')
    c.close()

    c, p = open_ctx(b, 'p-carlo', 'snap-screen-fix')
    go(p, '/me/candidacy')
    check('J3.3 needs fixing, COR with date', see(p, 'Needs fixing') and see(p, 'COR · fix by Apr 9, 5:00 PM'))
    settle(p, 'j3_needs_fixing')
    p.get_by_role('link', name='Fix now').click()
    expect(h1(p)).to_have_text('Fix your documents')
    p.wait_for_timeout(600)
    check('J3.3 only COR can be replaced', p.get_by_role('button', name=re.compile('^Choose new file')).count() == 1 and p.get_by_role('button', name=re.compile('^Replace')).count() == 0)
    settle(p, 'j3_fix')
    pick(p, p.get_by_role('button', name=re.compile('^Choose new file')), 'cor-2nd-sem.pdf')
    settle(p, 'j3_fix_ready', 200)
    p.get_by_role('button', name='Submit fixes').click()
    expect(h1(p)).to_have_text('Your candidacy', timeout=10000)
    check('J3.4 back to Under review', p.get_by_role('heading', name='Under review').count() == 1)
    settle(p, 'j3_under_review')
    c.close()

    c, p = open_ctx(b, 'p-carlo', 'snap-screen')
    go(p, '/me/candidacy')
    check('J3.5 approved online + hardcopy + print pack', see(p, re.compile('Approved online')) and see(p, re.compile('Bring your hardcopy to ELECOM by Apr 9')) and p.get_by_role('button', name='Download print pack').count() == 1)
    settle(p, 'j3_approved')
    for route, name in [('/me/candidacy/materials', 'j3_materials'), ('/me/candidacy/withdraw', 'j3_withdraw')]:
        go(p, route)
        settle(p, name)
    p.get_by_role('button', name='Withdraw my candidacy').click()
    check('withdraw without typing explains what to do', see(p, re.compile(r'^Type ".+" to confirm\.$')))
    c.close()

    c, p = open_ctx(b, 'p-carlo', 'snap-prep')
    for route, name in [('/me/candidacy/start', 'j3_before'), ('/me/candidacy/file/position', 'j3_position'), ('/me/candidacy/file/profile', 'j3_profile'), ('/me/candidacy/file/review', 'j3_review_incomplete')]:
        go(p, route)
        settle(p, name)
    p.get_by_role('button', name=re.compile('^Go to step')).click()
    p.wait_for_timeout(800)
    check('incomplete review sends you to the missing step', '/file/review' not in p.url, p.url)
    p.get_by_role('button', name='Save and exit').click()
    p.wait_for_timeout(900)
    check('Save and exit returns to the tracker', p.url.endswith('#/me/candidacy'), p.url)
    c.close()


def j4(b):
    print('J4 party representative')
    c, p = open_ctx(b, 'p-bea', 'snap-screen')
    go(p, '/me/party')
    check('J4.1 approved party with slate', see(p, 'Approved') and p.get_by_role('heading', name='Slate by position').count() == 1)
    settle(p, 'j4_party')
    waiting = p.get_by_role('heading', name=re.compile('Waiting for your decision'))
    check('J4 decisions are listed first', waiting.count() == 1)
    before = p.get_by_role('button', name=re.compile('^Confirm ')).count()
    if before >= 2:
        p.get_by_role('button', name=re.compile('^Confirm ')).first.click()
        p.wait_for_timeout(1200)
        p.get_by_role('button', name=re.compile('^Decline ')).first.click()
        p.get_by_role('dialog').get_by_label('Reason').fill('Slate already has a candidate for this seat.')
        p.get_by_role('dialog').get_by_role('button', name='Decline').click()
        p.wait_for_timeout(1200)
        check('J4.2 confirm and decline update statuses', p.get_by_role('button', name=re.compile('^Confirm ')).count() == before - 2 and p.get_by_text('Declined').count() >= 1)
    else:
        check('J4.2 two waiting members to decide', False, before)
    name = p.get_by_label('Name a watcher')
    if name.count():
        name.fill('Dana Cruz')
        p.get_by_role('button', name='Add watcher').click()
        check('J4.3 watcher listed', see(p, 'Dana Cruz'))
    settle(p, 'j4_after')
    go(p, '/me/party/register')
    settle(p, 'j4_register_existing')
    c.close()
    c, p = open_ctx(b, 'p-ivy', 'snap-campaign')
    go(p, '/me/party')
    check('J4.4 rejected with reason', see(p, 'Rejected') and see(p, 'The officer list was incomplete when filing closed.'))
    check('rejected party shows no watcher form', p.get_by_label('Name a watcher').count() == 0)
    settle(p, 'j4_rejected')
    p.get_by_role('link', name='Register again').click()
    settle(p, 'j4_register_form', 1000)
    c.close()


if __name__ == '__main__':
    ALL = {'j1': j1, 'practice': practice, 'signin': signin_register, 'edge': edge, 'j3': j3, 'j4': j4}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='msedge')
        for key in (sys.argv[1:] or list(ALL)):
            try:
                ALL[key](browser)
            except Exception as e:  # keep going so one broken journey doesn't hide the others
                FAIL.append(f'{key} stopped')
                print('  STOPPED', key, str(e).split('Call log')[0][:600], flush=True)
            for ctx in browser.contexts:
                ctx.close()
        browser.close()
    print(f'\n{len(PASS)} passed, {len(FAIL)} failed')
    for f in FAIL:
        print('  FAIL', f)
    print('layout problems:', LAYOUT or 'none')
    print('console errors:', len(ERRORS))
    for e in ERRORS[:15]:
        print('  ', e[:300])
