"""Shared Playwright helpers for the tally / records / admin checks (installed Edge)."""
import json
from playwright.sync_api import sync_playwright, expect

BASE = 'http://localhost:5180/#'

NAMES = {'p-maria': 'Maria Reyes', 'p-jose': 'Jose C.', 'p-rico': 'Rico B.', 'p-paolo': 'Paolo Cruz', None: 'Visitor'}
MOMENTS = {'snap-vote': 'Voting', 'snap-count': 'Counting', 'snap-results': 'Results', 'snap-archived': 'Archived', 'snap-campaign': 'Campaign'}


def context(browser, actor, moment, width=1440, theme='light', errors=None):
    ctx = browser.new_context(viewport={'width': width, 'height': 844 if width < 600 else 900}, color_scheme=theme, reduced_motion='reduce')
    state = {'actor_id': actor, 'snapshot_id': moment}
    # only seed the session once, so a reload inside a journey keeps what the demo bar chose
    ctx.add_init_script(f"if (!sessionStorage.getItem('ehalalan-demo')) sessionStorage.setItem('ehalalan-demo', JSON.stringify({json.dumps(state)}))")
    page = ctx.new_page()
    if errors is not None:
        page.on('console', lambda m: errors.append(f'{page.url}: {m.text[:300]}') if m.type == 'error' and '404' not in m.text else None)
        page.on('pageerror', lambda e: errors.append(f'{page.url}: {str(e)[:300]}'))
    return ctx, page


def settle(page, ms=350):
    page.wait_for_timeout(150)
    try:
        page.wait_for_function("() => !document.querySelector('.skeleton') && !document.querySelector('[aria-busy=\"true\"]')", timeout=8000)
    except Exception:
        pass
    page.wait_for_timeout(ms)


def go(page, route):
    """Navigate inside the running app (keeps the in-memory data)."""
    if page.url.startswith('http://localhost:5180'):
        page.evaluate('(r) => { window.location.hash = r; }', route)
    else:
        page.goto(BASE + route)
    settle(page)


def demo(page, tab):
    page.keyboard.press('Alt+d')
    box = page.get_by_role('dialog', name='Demo controls')
    box.wait_for()
    box.get_by_role('tab', name=tab).click()
    return box


def act_as(page, actor):
    box = demo(page, 'Act as')
    box.get_by_role('button', name=NAMES[actor]).first.click()
    box.wait_for(state='detached')
    settle(page)


def move_to(page, moment):
    box = demo(page, 'Moment')
    box.get_by_role('button', name=MOMENTS[moment]).first.click()
    box.get_by_role('button', name='Close demo controls').click()
    settle(page)


def scenario(page, label, on=True):
    box = demo(page, 'Scenarios')
    sw = box.get_by_role('switch', name=label)
    if (sw.get_attribute('aria-checked') == 'true') != on:
        sw.click()
    box.get_by_role('button', name='Close demo controls').click()
    settle(page)


def latest_code(page):
    box = demo(page, 'Inbox')
    code = box.locator('li p.tabular').first.inner_text().strip()
    box.get_by_role('button', name='Close demo controls').click()
    return code.replace(' ', '')


def reconfirm(page, final_label='Confirm'):
    """The open ConfirmDialog is at the code step: read the code from the Demo inbox and enter it."""
    page.get_by_role('group', name='Re-confirm code').wait_for()
    code = latest_code(page)
    page.get_by_label('Re-confirm code digit 1 of 6').click()
    page.keyboard.type(code)
    page.get_by_role('button', name=final_label, exact=True).click()
