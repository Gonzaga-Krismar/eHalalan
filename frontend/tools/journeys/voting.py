"""Click-through of journeys J2 (steps 1-5), J6 (steps 1 and 3) and J8 (step 3) against the running dev server.
Run: python voting.py [j2|j6|j8|extra|redesign|reload|reopen ...]   Screenshots go to the system temp folder."""
import re, sys, os, traceback
from playwright.sync_api import sync_playwright, expect

OUT = os.path.join(__import__('tempfile').gettempdir(), 'ehalalan-shots', 'journeys-voting'); os.makedirs(OUT, exist_ok=True)
BASE = "http://localhost:5180/"
results, errors = [], []


def check(name, cond, detail=""):
    results.append((name, bool(cond)))
    print(("PASS " if cond else "FAIL ") + name + (f"  [{detail}]" if detail and not cond else ""), flush=True)


def new_page(ctx):
    page = ctx.new_page()
    page.on("console", lambda m: errors.append(f"{page.url}: {m.text}") if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(f"{page.url}: {e}"))
    page.on("response", lambda r: errors.append(f"HTTP {r.status} {r.url}") if r.status >= 400 else None)
    page.set_default_timeout(15000)
    return page


def shot(page, name, full=True):
    page.wait_for_timeout(450)
    page.screenshot(path=os.path.join(OUT, name + ".png"), full_page=full)


def has(locator, pattern, timeout=8000):
    try:
        expect(locator).to_contain_text(re.compile(pattern), timeout=timeout)
        return True
    except AssertionError:
        return False


def text(page):
    return page.locator("body").inner_text()


def wait_text(page, pattern, timeout=15000):
    try:
        expect(page.locator("body")).to_contain_text(re.compile(pattern), timeout=timeout)
        return True
    except AssertionError:
        return False


# ── Demo bar, used exactly like a presenter would (Alt+D) ──
def demo(page, tab):
    page.keyboard.press("Alt+d")
    dlg = page.get_by_role("dialog", name="Demo controls")
    dlg.get_by_role("tab", name=re.compile("^" + tab)).click()
    return dlg


def moment(page, label):
    dlg = demo(page, "Moment")
    dlg.get_by_role("button", name=re.compile("^" + re.escape(label))).first.click()
    dlg.get_by_role("button", name="Close demo controls").click()
    page.wait_for_timeout(300)


def act_as(page, label):
    dlg = demo(page, "Act as")
    dlg.get_by_role("button", name=re.compile("^" + re.escape(label))).first.click()
    page.wait_for_timeout(900)


def scenario(page, label):
    dlg = demo(page, "Scenarios")
    dlg.get_by_role("switch", name=label).click()
    dlg.get_by_role("button", name="Close demo controls").click()


def inbox_code(page):
    dlg = demo(page, "Inbox")
    code = dlg.locator("li p.tabular").first.inner_text().strip()
    dlg.get_by_role("button", name="Close demo controls").click()
    return code


def go(page, route):
    page.evaluate("r => { location.hash = r }", route)
    page.wait_for_timeout(900)


def reconfirm(page):
    """The dialog is on the code step: read the code from the Demo inbox and type it digit by digit."""
    page.get_by_role("group", name="Re-confirm code").wait_for()
    page.wait_for_timeout(300)
    code = inbox_code(page)
    page.get_by_role("textbox", name="Re-confirm code digit 1 of 6").click()
    page.keyboard.type(code, delay=60)
    typed = "".join(page.get_by_role("textbox", name=f"Re-confirm code digit {i} of 6").input_value() for i in range(1, 7))
    check("re-confirm code can be typed digit by digit", typed == code, f"typed {typed} wanted {code}")
    page.get_by_role("dialog").get_by_role("button", name="Confirm", exact=True).click()
    page.wait_for_timeout(1200)


# ── J2 helpers ──
def look_up(page, sid):
    box = page.get_by_label("Student ID")
    box.fill(sid)
    box.press("Enter")


def unlock_officer(page):
    if "/polling/signin" in page.url:
        page.get_by_label("6-digit PIN").fill("246810")
        page.get_by_role("button", name="Unlock").click()
        page.wait_for_timeout(900)


def kiosk_enter(page, sid, code):
    page.get_by_label("Student ID").fill(sid)
    page.get_by_role("textbox", name="On-site code digit 1 of 6").click()
    page.keyboard.type(code.replace(" ", ""), delay=50)


def vote_ballot(page, tag):
    """On a position step: pick the first choice(s) on every position, then review and submit."""
    n = 0
    while True:
        h1 = page.locator("main h1")
        page.wait_for_timeout(250)
        if h1.inner_text().startswith("Review"):
            break
        group = page.locator("[data-mode=kiosk] [role=radiogroup], [data-mode=kiosk] [role=group][aria-label]").first
        group.locator("[role=radio], [role=checkbox], button").first.click()
        if n == 0:
            shot(page, f"{tag}-position1")
            before = h1.inner_text()
            page.go_back()
            page.wait_for_timeout(600)
            check(f"{tag}: browser Back keeps the voter on the same ballot step", "/kiosk/ballot" in page.url and page.locator("main h1").inner_text() == before, page.url)
        page.get_by_role("button", name=re.compile(r"^(Next|Review my ballot|Skip)")).click()
        n += 1
        assert n < 40, "too many positions"
    shot(page, f"{tag}-review")
    page.get_by_role("button", name="Submit my ballot").click()
    page.get_by_role("dialog").get_by_role("button", name="Submit my ballot").click()
    first = page.locator("[data-submission]")
    first.wait_for()
    check(f"{tag}: shows Checking before Recorded (never optimistic)", first.get_attribute("data-submission") == "checking" and "Checking your vote" in text(page))
    shot(page, f"{tag}-checking")
    check(f"{tag}: Recorded after the status check", wait_text(page, "Your vote was recorded"))
    shot(page, f"{tag}-recorded")
    return n


def j2(ctx):
    print("\n== J2 walk-in voter ==")
    page = new_page(ctx)
    page.goto(BASE + "#/")
    page.wait_for_timeout(1200)
    moment(page, "Voting · 9:45 AM")
    act_as(page, "Jun T.")
    page.get_by_label("Student ID").wait_for()
    look_up(page, "23-1-02158")
    wait_text(page, "Kim N\\.")
    t = text(page)
    check("J2.1 Kim N., College C, 2nd year", "Kim N." in t and "College C · 2nd year" in t, t[:600])
    check("J2.1 student ID masked, full ID not shown", "23-1-02158" not in t and re.search(r"ID [0-9•*x\-]*[•*x]", t, re.I) is not None, t[:600])
    check("J2.1 Eligible, ballots SSC + College C", "Eligible" in t and "SSC + College C" in t)
    shot(page, "j2-1-lookup")
    page.get_by_role("switch", name="Assisted voting").click()
    page.get_by_role("button", name="Give on-site code").click()
    box = page.get_by_test_id("onsite-code")
    box.wait_for()
    t = box.inner_text()
    check("J2.2 code is 482 913", "482 913" in t, t)
    check("J2.2 'expires in 15 min'", "expires in 15 min" in t, t)
    shot(page, "j2-2-code")
    page.wait_for_timeout(21000)
    t = box.inner_text()
    check("J2.2 code hidden after 20 s, 'Show again' offered", "482 913" not in t and "Show again" in t, t)
    shot(page, "j2-2b-hidden")
    box.get_by_role("button", name="Show again").click()
    check("J2.2 Show again reveals it", "482 913" in box.inner_text())

    page.get_by_role("button", name="Hand to voter").click()
    page.wait_for_timeout(900)
    check("J2.3 Hand to voter opens the kiosk", page.url.endswith("#/kiosk"), page.url)
    shot(page, "j2-3-kiosk-empty")
    # wrong code first
    kiosk_enter(page, "23-1-02158", "111111")
    page.get_by_role("button", name="Start my ballot").click()
    check("J2.3 wrong code is refused with tries left", wait_text(page, "2 tries left"))
    kiosk_enter(page, "23-1-02158", "482913")
    shot(page, "j2-3-kiosk-filled")
    page.get_by_role("button", name="Start my ballot").click()
    page.wait_for_url(re.compile(r"/kiosk/ballot"))
    wait_text(page, "You have 2 ballots")
    t = text(page)
    check("J2.3 both ballots (SSC and College C) offered on the kiosk", "You have 2 ballots" in t and "SSC ballot" in t and "College C ballot" in t, t)
    check("J2.3 no Demo button on the kiosk", page.get_by_role("button", name="Demo", exact=True).count() == 0)
    shot(page, "j2-3-ballots")

    page.get_by_role("button", name=re.compile("^Open the SSC ballot")).click()
    page.locator("[data-mode=kiosk]").wait_for()
    check("J2.3 ballot uses kiosk mode (large)", page.locator("[data-mode=kiosk]").count() == 1)
    vote_ballot(page, "j2-4a-ssc")
    page.get_by_role("button", name=re.compile("^Next ballot: College C")).click()
    page.locator("[data-mode=kiosk]").wait_for()
    vote_ballot(page, "j2-4b-college")
    check("J2.4 countdown to reset is shown", wait_text(page, r"clears for the next voter in \d+ s", 3000))
    page.wait_for_url(re.compile(r"#/kiosk$"), timeout=16000)
    page.wait_for_timeout(900)
    vals = [page.get_by_label("Student ID").input_value()] + [page.get_by_role("textbox", name=f"On-site code digit {i} of 6").input_value() for i in range(1, 7)]
    check("J2.4 kiosk reset after about 10 s with empty fields", all(v == "" for v in vals), vals)
    shot(page, "j2-4-reset")
    for i in range(3):
        page.go_back()
        page.wait_for_timeout(900)
        t = text(page)
        bad = page.locator("[data-mode=kiosk]").count() > 0 or "Review your ballot" in t or "Your vote was recorded" in t or "23-1-02158" in t
        check(f"J2.4 Back #{i+1} shows no ballot or voter data", not bad, page.url + " " + t[:200])

    # officer sees Already voted, no details
    go(page, "/polling")
    check("J2.4+ officer screen is locked after hand-over (PIN screen)", "/polling/signin" in page.url, page.url)
    shot(page, "pol01-pin")
    unlock_officer(page)
    look_up(page, "23-1-02158")
    wait_text(page, "Already voted")
    t = text(page)
    check("J2.4+ second look-up says Already voted, no details, no code button", "Already voted" in t and "Kim N." not in t and page.get_by_role("button", name="Give on-site code").count() == 0, t[:500])
    shot(page, "pol02-already-voted")

    # J2.5 fast timers, new code (fresh moment so Kim hasn't voted)
    print("-- J2.5 idle clearing with Fast timers")
    moment(page, "Voting · 9:45 AM")
    scenario(page, "Fast timers")
    go(page, "/polling")
    unlock_officer(page)
    page.get_by_role("button", name="Next voter").click() if page.get_by_role("button", name="Next voter").count() else None
    look_up(page, "23-1-02158")
    page.get_by_role("button", name="Give on-site code").click()
    box = page.get_by_test_id("onsite-code")
    box.wait_for()
    code = re.search(r"\d{3} \d{3}", box.inner_text()).group(0)
    page.get_by_role("button", name="Hand to voter").click()
    page.wait_for_timeout(900)
    kiosk_enter(page, "23-1-02158", code)
    page.get_by_role("button", name="Start my ballot").click()
    page.wait_for_url(re.compile(r"/kiosk/ballot"))
    page.get_by_role("button", name=re.compile("^Open the SSC ballot")).click()
    page.locator("[data-mode=kiosk]").wait_for()
    ok = wait_text(page, "Are you still voting\\?", 16000)
    check("J2.5 idle warning appears (2:00, here 12 s)", ok)
    shot(page, "j2-5-warning", full=False)
    page.wait_for_url(re.compile(r"#/kiosk$"), timeout=12000)
    check("J2.5 ballot cleared with the 'ask for a new code' message", wait_text(page, "This ballot was cleared\\. Ask the officer for a new code\\."))
    shot(page, "j2-5-cleared")
    kiosk_enter(page, "23-1-02158", code)
    page.get_by_role("button", name="Start my ballot").click()
    check("J2.5 the old code no longer works (cancelled)", wait_text(page, "don't match|tries left") and page.url.endswith("#/kiosk"))
    for _ in range(2):
        kiosk_enter(page, "23-1-02158", "000000")
        page.get_by_role("button", name="Start my ballot").click()
        page.wait_for_timeout(1200)
    check("3 wrong codes: kiosk says ask the officer", wait_text(page, "ask the officer"))
    shot(page, "pol03-locked-out")
    page.close()


def reload_and_tab(ctx):
    print("\n== State across reload / second tab ==")
    page = new_page(ctx)
    page.goto(BASE + "#/")
    page.wait_for_timeout(1000)
    moment(page, "Voting · 9:45 AM")
    act_as(page, "Jun T.")
    look_up(page, "23-1-02158")
    page.get_by_role("button", name="Give on-site code").click()
    page.get_by_test_id("onsite-code").wait_for()
    second = new_page(ctx)
    second.goto(BASE + "#/kiosk")
    second.wait_for_timeout(1500)
    second_text = text(second)
    if second.get_by_label("Student ID").count():
        kiosk_enter(second, "23-1-02158", "482913")
        second.get_by_role("button", name="Start my ballot").click()
        second.wait_for_timeout(1500)
        print("  second tab: code accepted?", "/kiosk/ballot" in second.url)
    else:
        print("  second tab shows:", second_text[:200].replace("\n", " | "))
    second.close()
    page.reload()
    page.wait_for_timeout(1500)
    go(page, "/kiosk")
    if page.get_by_label("Student ID").count():
        kiosk_enter(page, "23-1-02158", "482913")
        page.get_by_role("button", name="Start my ballot").click()
        page.wait_for_timeout(1500)
        print("  after reload: code accepted?", "/kiosk/ballot" in page.url)
    else:
        print("  after reload kiosk shows:", text(page)[:200].replace("\n", " | "))
    page.close()


def j6(ctx):
    print("\n== J6 step 1: readiness ==")
    page = new_page(ctx)
    page.goto(BASE + "#/")
    page.wait_for_timeout(1000)
    act_as(page, "Maria Reyes")
    t = text(page)
    check("J6.1 Today shows the voting-not-ready banner first", wait_text(page, r"[Nn]ot ready|[Rr]eadiness|5 of 7"), t[:800])
    shot(page, "j6-1a-today-before")
    go(page, "/console/voting/readiness")
    check("J6.1 readiness 5 of 7", wait_text(page, "5 of 7"))
    shot(page, "j6-1b-readiness-5of7")
    page.get_by_role("button", name="Lock the ballot").first.click()
    page.get_by_role("dialog").get_by_role("button", name="Lock the ballot").click()
    page.wait_for_timeout(500)
    if page.get_by_role("group", name="Re-confirm code").count():
        reconfirm(page)
    wait_text(page, "6 of 7")
    page.get_by_role("button", name="Run test election").first.click()
    page.get_by_role("dialog").get_by_role("button", name="Run test election").click()
    page.wait_for_timeout(500)
    if page.get_by_role("group", name="Re-confirm code").count():
        reconfirm(page)
    check("J6.1 7 of 7 after lock + test election", wait_text(page, "7 of 7"))
    page.wait_for_timeout(4500)
    shot(page, "j6-1c-readiness-7of7")
    go(page, "/console")
    t = text(page)
    check("J6.1 Today's blocked banner is gone", re.search(r"Voting is not ready|checks? (are )?not done|5 of 7", t, re.I) is None, t[:800])
    shot(page, "j6-1d-today-after")

    print("\n== J6 step 3: resume + extend ==")
    moment(page, "Voting · 1:30 PM")
    go(page, "/console/voting/control")
    wait_text(page, "College C")
    shot(page, "j6-3a-control-paused")
    check("J6.3 no vote counts on voting control", "Candidate 1" not in text(page))
    page.get_by_role("button", name="Resume College C on-site").click()
    dlg = page.get_by_role("dialog")
    dlg.get_by_label("Reason").fill("short")
    dlg.get_by_role("button", name="Continue").click()
    check("J6.3 reason under 10 characters is refused", "at least 10 characters" in dlg.inner_text())
    dlg.get_by_label("Reason").fill("Campus internet is back at College C")
    dlg.get_by_role("button", name="Continue").click()
    page.get_by_role("dialog").get_by_role("button", name="Resume voting").click()
    reconfirm(page)
    check("J6.3 College C resumed", has(page.locator("[data-scope=col-c]"), r"Open"), page.locator("[data-scope=col-c]").inner_text())
    page.get_by_role("button", name="Extend College C on-site").click()
    dlg = page.get_by_role("dialog")
    dlg.get_by_label("Extend by (minutes)").fill("44")
    dlg.get_by_label("Reason").fill("Make up the time lost to the internet outage")
    dlg.get_by_role("button", name="Continue").click()
    shot(page, "j6-3b-extend-confirm", full=False)
    page.get_by_role("dialog").get_by_role("button", name="Extend voting").click()
    reconfirm(page)
    ok = has(page.locator("[data-scope=col-c]"), r"5:44 PM")
    row = page.locator("[data-scope=col-c]").inner_text()
    check("J6.3 extended 44 min, closes 5:44 PM", ok and "44" in row, row)
    page.wait_for_timeout(4500)
    shot(page, "j6-3c-control-after")
    go(page, "/status")
    page.wait_for_timeout(800)
    t = text(page)
    check("J6.3 public status timeline shows pause, resume, extension", re.search("paus", t, re.I) and re.search("resum", t, re.I) and re.search("extend", t, re.I), t[:1500])
    shot(page, "j6-3d-public-status")
    go(page, "/console/records/audit")
    page.wait_for_timeout(1200)
    t = text(page)
    check("J6.3 actions are in the audit log", re.search("resumed", t, re.I) and re.search("extended", t, re.I), t[:800])

    print("-- view-only roles see no buttons they cannot use")
    moment(page, "Voting · 1:30 PM")
    for who in ("Jose C.", "Ana"):
        act_as(page, who)
        go(page, "/console/voting/control")
        check(f"{who}: opens voting control and is told why there are no controls", wait_text(page, "You can look, but not control voting"), page.url + " " + text(page)[:300])
        n = page.get_by_role("button", name=re.compile(r"^(Pause|Resume|Extend|Close) ")).count()
        check(f"{who}: no pause, resume, extend or close buttons", n == 0, n)
        check(f"{who}: no disabled buttons left on the page", page.locator("main button:disabled").count() == 0, page.locator("main button:disabled").all_inner_texts())
        shot(page, f"view-only-control-{who.split()[0]}")
    check("Ana: no live tally switch, told it needs Publish", page.get_by_role("button", name="Turn on live tally").count() == 0 and has(page.get_by_test_id("live-tally"), "needs the Publish permission"))
    moment(page, "Campaign")
    act_as(page, "Jose C.")
    go(page, "/console/voting/readiness")
    check("Jose: opens readiness and is told it is view only", wait_text(page, "You can view readiness"), page.url + " " + text(page)[:300])
    n = page.get_by_role("button", name=re.compile("Lock the ballot|Run test election|Run check|Run again|Check again|unlock", re.I)).count()
    check("Jose: no lock, test, check or unlock buttons", n == 0, n)
    shot(page, "view-only-readiness-Jose")
    page.close()


def j8(ctx):
    print("\n== J8 step 3: live tally two-person ==")
    page = new_page(ctx)
    page.goto(BASE + "#/")
    page.wait_for_timeout(1000)
    moment(page, "Voting · 1:30 PM")
    go(page, "/live")
    t = text(page)
    check("J8.2 live page is turnout only before approval", "Candidate 1" not in t, t[:600])
    shot(page, "j8-2-live-before")
    act_as(page, "Maria Reyes")
    go(page, "/console/voting/control")
    page.get_by_role("button", name="Turn on live tally").click()
    dlg = page.get_by_role("dialog")
    dlg.get_by_label("Reason").fill("The Commission voted to show the unofficial count")
    dlg.get_by_role("button", name="Continue").click()
    page.get_by_role("dialog").get_by_role("button", name="Request live tally").click()
    reconfirm(page)
    tile = page.get_by_test_id("live-tally")
    check("J8.3 waiting for a second approver", has(tile, r"Waiting for a second approver"), tile.inner_text())
    check("J8.3 requester cannot approve their own request", page.get_by_role("button", name="Approve live tally").count() == 0)
    shot(page, "j8-3a-pending")
    act_as(page, "Jose C.")
    go(page, "/console/voting/control")
    page.get_by_role("button", name="Approve live tally").click()
    page.get_by_role("dialog").get_by_role("button", name="Approve and switch on").click()
    reconfirm(page)
    check("J8.3 live tally on after Jose approves", has(page.get_by_test_id("live-tally"), r"On · unofficial"), page.get_by_test_id("live-tally").inner_text())
    page.wait_for_timeout(4500)
    shot(page, "j8-3b-approved")
    act_as(page, "Visitor")
    go(page, "/live")
    page.wait_for_timeout(1000)
    t = text(page)
    check("J8.3 Visitor sees UNOFFICIAL with Candidate 1/2 bars", re.search("unofficial", t, re.I) and "Candidate 1" in t and "Candidate 2" in t, t[:1200])
    shot(page, "j8-3c-live-public")
    page.close()


def extra(ctx):
    print("\n== extra: PIN lockout, pause on kiosk, incident, VOT-04, unlock two-person ==")
    page = new_page(ctx)
    page.goto(BASE + "#/")
    page.wait_for_timeout(1000)
    moment(page, "Voting · 9:45 AM")
    act_as(page, "Jun T.")
    page.get_by_role("button", name="Lock screen").click()
    page.wait_for_timeout(1200)
    shot(page, "pol01-locked")
    go(page, "/polling")
    check("locked tablet cannot reach check-in", "/polling/signin" in page.url, page.url)
    for i in range(5):
        page.get_by_label("6-digit PIN").fill("999999")
        page.get_by_role("button", name="Unlock").click()
        page.wait_for_timeout(1000)
    check("5 wrong PINs require full sign-in", wait_text(page, "Polling place sign-in") and wait_text(page, "Work email"), text(page)[:400])
    shot(page, "pol01-full-signin")
    page.get_by_role("button", name=re.compile("sign in as Jun T")).click()
    page.wait_for_timeout(1500)
    shot(page, "pol01-after-signin")
    if page.get_by_label("6-digit PIN").count():
        page.get_by_label("6-digit PIN").fill("246810")
        page.get_by_role("button", name="Unlock").click()
    elif page.get_by_label("New PIN").count():
        page.get_by_label("New PIN").fill("135790")
        page.get_by_label("Repeat the PIN").fill("135790")
        page.get_by_role("button", name=re.compile("Save PIN")).click()
    page.wait_for_timeout(1200)
    check("officer is back on check-in after signing in again", page.url.endswith("#/polling"), page.url)

    # incident -> records
    page.get_by_role("link", name="Incident").first.click()
    page.wait_for_timeout(900)
    page.get_by_role("button", name="Send report").click()
    check("incident form validates", wait_text(page, "Choose what happened"))
    page.get_by_label("What happened").select_option("kiosk")
    page.get_by_label("Description").fill("Kiosk 1 screen stopped responding to touch")
    page.get_by_role("button", name="Send report").click()
    check("incident gets a reference number", wait_text(page, r"Reference CASE-2027-\d{3}"), text(page)[:600])
    ref = re.search(r"CASE-2027-\d{3}", text(page)).group(0)
    shot(page, "pol05-sent")
    act_as(page, "Maria Reyes")
    go(page, "/console/records/cases")
    page.wait_for_timeout(1500)
    check("incident appears in Records", ref in text(page) or "Kiosk 1 screen stopped" in text(page), page.url + " " + text(page)[:600])
    shot(page, "pol05-in-records")

    # pause College C -> kiosk paused, online unaffected
    go(page, "/console/voting/control")
    page.locator("[data-scope=col-c] button[aria-expanded]").click()
    check("college rows are closed until chosen", page.get_by_role("button", name=re.compile(r"^(Pause|Extend|Close) College")).count() == 3)
    page.get_by_role("button", name="Pause College C on-site").click()
    dlg = page.get_by_role("dialog")
    dlg.get_by_label("Reason").fill("Campus internet is down at College C")
    dlg.get_by_role("button", name="Continue").click()
    page.get_by_role("dialog").get_by_role("button", name="Pause voting").click()
    reconfirm(page)
    go(page, "/kiosk")
    check("kiosk shows the paused screen", wait_text(page, "On-site voting is paused"))
    shot(page, "pol03-paused")
    act_as(page, "Jun T.")
    unlock_officer(page)
    page.wait_for_timeout(600)
    check("check-in shows paused", wait_text(page, "On-site voting (is )?paused"))
    shot(page, "pol02-paused")

    # ballot unlock needs two different people
    moment(page, "Campaign")
    act_as(page, "Maria Reyes")
    go(page, "/console/voting/readiness")
    page.get_by_role("button", name="Lock the ballot").first.click()
    page.get_by_role("dialog").get_by_role("button", name="Lock the ballot").click()
    wait_text(page, "6 of 7")
    page.get_by_role("button", name="Request unlock").click()
    dlg = page.get_by_role("dialog")
    dlg.get_by_label("Reason").fill("A candidate name is misspelled on the ballot")
    dlg.get_by_role("button", name="Continue").click()
    page.get_by_role("dialog").get_by_role("button", name="Send request").click()
    page.wait_for_timeout(600)
    if page.get_by_role("group", name="Re-confirm code").count():
        reconfirm(page)
    check("unlock waits for a second approver", wait_text(page, "Waiting for a second approver"))
    check("requester cannot approve own unlock", page.get_by_role("button", name="Approve unlock").count() == 0)
    check("requester is told nobody else can approve", wait_text(page, "Nobody else holds the Control voting permission"), text(page)[:900])
    shot(page, "vot01-unlock-pending")
    act_as(page, "Jose C.")
    go(page, "/console/voting/readiness")
    wait_text(page, "Waiting for a second approver")
    check("Jose gets no Approve or Cancel button for the unlock", page.get_by_role("button", name=re.compile("Approve unlock|Cancel request")).count() == 0)
    check("Jose is told nobody can approve it", wait_text(page, "Nobody else holds the Control voting permission"))
    act_as(page, "Maria Reyes")
    go(page, "/console/voting/readiness")
    page.get_by_role("button", name="Cancel request").click()
    check("requester can cancel the request", wait_text(page, "Request unlock"))
    page.close()


def redesign(ctx):
    print("== redesign: new interactions ==")
    page = new_page(ctx)
    page.goto(BASE + "#/")
    page.wait_for_timeout(1000)
    moment(page, "Campaign")
    act_as(page, "Maria Reyes")
    go(page, "/console/voting/polling-places")
    check("VOT-04 says whether anything is needed", wait_text(page, "Every place has an officer"))
    page.get_by_role("button", name=re.compile("^College C lobby")).click()
    dlg = page.get_by_role("dialog")
    dlg.get_by_role("button", name=re.compile("^Remove Jun T")).click()
    check("VOT-04 removing an officer asks first", has(dlg, r"Remove Jun T\. from College C lobby\?") and has(dlg, "no officer"), dlg.inner_text())
    shot(page, "vot04-remove-confirm", full=False)
    dlg.get_by_role("button", name="Keep").click()
    check("VOT-04 Keep leaves the officer", has(dlg, "Jun T"))
    dlg.get_by_role("button", name=re.compile("^Remove Jun T")).click()
    dlg.get_by_role("button", name="Remove officer").click()
    page.wait_for_timeout(900)
    dlg.get_by_role("button", name="Close", exact=True).last.click()
    check("VOT-04 place without officer moves to the top group", wait_text(page, "1 place needs an officer") and wait_text(page, r"Needs an officer \(1\)"))
    shot(page, "vot04-missing")
    page.get_by_role("button", name=re.compile("^College C lobby")).click()
    dlg = page.get_by_role("dialog")
    dlg.get_by_role("button", name="Assign officer").click()
    check("VOT-04 assigning without a person says so", has(dlg, "Choose a person"))
    dlg.get_by_label("Add an officer").select_option(index=1)
    dlg.get_by_role("button", name="Assign officer").click()
    page.wait_for_timeout(900)
    dlg.get_by_role("button", name="Close", exact=True).last.click()
    check("VOT-04 officer assigned again", wait_text(page, "Every place has an officer"))

    go(page, "/console/voting/preview/el-ssc-2027")
    check("VOT-02 says it is a preview", wait_text(page, "Preview only: nothing can be chosen or sent"))
    page.get_by_role("tab", name="All names").click()
    check("VOT-02 All names lists every position with names", wait_text(page, "8\. College Councilor") and wait_text(page, "Mendoza") and page.locator("h1").count() == 1)
    shot(page, "vot02-all-names")

    moment(page, "Voting · 9:45 AM")
    act_as(page, "Jun T.")
    page.get_by_role("button", name="Lock screen").click()
    page.wait_for_timeout(1000)
    page.get_by_role("button", name="Unlock").click()
    check("POL-01 early Unlock explains itself", wait_text(page, "Type all 6 digits") and "tries left" not in text(page))
    unlock_officer(page)
    look_up(page, "23-1-02158")
    check("POL-02 step 2: check the person, verdict first", wait_text(page, "Check it's them") and wait_text(page, "Eligible to vote"))
    shot(page, "pol02-step2")
    page.get_by_role("button", name="Give on-site code").click()
    box = page.get_by_test_id("onsite-code")
    box.wait_for()
    code = re.search(r"\d{3} \d{3}", box.inner_text()).group(0)
    check("POL-02 step 3: tell the code, which kiosk", wait_text(page, "Tell .* the code") and wait_text(page, "Send them to Kiosk"))
    page.get_by_role("button", name="Hand to voter").click()
    page.wait_for_timeout(900)
    for label in ("Normal text", "Larger text", "Largest text", "Read aloud"):
        check(f"POL-03 reading help at the top: {label}", page.get_by_role("button", name=label).count() == 1 and page.get_by_role("button", name=label).bounding_box()["y"] < 200)
    page.get_by_role("button", name="Largest text").click()
    check("POL-03 text size is a real choice", page.get_by_role("button", name="Largest text").get_attribute("aria-pressed") == "true")
    page.get_by_role("button", name="Normal text").click()
    kiosk_enter(page, "23-1-02158", code)
    page.get_by_role("button", name="Start my ballot").click()
    page.wait_for_url(re.compile(r"/kiosk/ballot"))
    page.get_by_role("button", name=re.compile("^Open the SSC ballot")).click()
    page.locator("[data-mode=kiosk]").wait_for()
    vote_ballot(page, "redesign-ssc")
    page.get_by_role("button", name="Finish without it").click()
    dlg = page.get_by_role("dialog")
    check("POL-04 skipping the second ballot asks first and names it", has(dlg, "Finish without the College C ballot\?") and has(dlg, "new code"), dlg.inner_text())
    shot(page, "pol04-skip-confirm", full=False)
    dlg.get_by_role("button", name="Go back").click()
    check("POL-04 Go back keeps the next ballot", page.get_by_role("button", name=re.compile("^Next ballot: College C")).count() == 1)
    page.get_by_role("button", name="Finish without it").click()
    page.get_by_role("dialog").get_by_role("button", name="Yes, finish").click()
    page.wait_for_url(re.compile(r"#/kiosk$"))
    check("POL-04 confirmed finish clears the kiosk", wait_text(page, "Start your ballot"))
    page.close()


def reopen(ctx):
    print("\n== Reopen after recovery (two people) ==")
    page = new_page(ctx)
    page.goto(BASE + "#/")
    page.wait_for_timeout(1200)
    moment(page, "Voting · 9:45 AM")
    act_as(page, "Maria")
    scenario(page, "Recovery mode")
    go(page, "/console/voting/control")
    tile = page.get_by_test_id("reopen")
    tile.wait_for()
    check("REOPEN says nobody else can approve", has(tile, "Nobody else has the Control voting permission"), tile.inner_text())
    check("REOPEN no window reads as open", page.locator("[data-scope=all]").inner_text().count("Open") == 0 and "Closed for recovery" in page.locator("[data-scope=all]").inner_text())
    check("REOPEN window controls stay off", page.get_by_role("button", name="Pause All voting").count() == 0)
    page.get_by_role("button", name="Start reopening").click()
    page.get_by_label("Reason").fill("Reconciliation passed after the restore")
    page.get_by_role("dialog").get_by_role("button", name="Continue").click()
    page.get_by_role("dialog").get_by_role("button", name="Request reopening").click()
    reconfirm(page)
    check("REOPEN waits for a second approver", has(tile, "Waiting for a second approver") and has(tile, "cannot be approved yet"), tile.inner_text())
    check("REOPEN the first person cannot finish it", page.get_by_role("button", name="Approve reopening").count() == 0)
    shot(page, "reopen-waiting")
    # The seed has no second holder, so the test (not the app) gives Jose the head role to try the second half.
    page.evaluate("""async () => { const s = await import('/src/mock/store.ts'); s.setState(d => { d.db = { ...d.db, people: d.db.people.map(x => x.id === 'p-jose' ? { ...x, role_ids: [...x.role_ids, 'role-ssc-head'] } : x) }; }); }""")
    act_as(page, "Jose")
    go(page, "/console/voting/control")
    page.get_by_role("button", name="Approve reopening").click()
    page.get_by_role("dialog").get_by_role("button", name="Approve and reopen").click()
    reconfirm(page)
    check("REOPEN a different permitted person finishes", wait_text(page, "Voting is open") and page.get_by_test_id("reopen").count() == 0)
    go(page, "/status")
    check("REOPEN on the public timeline", wait_text(page, "Voting reopened after recovery with two approvals"))
    page.close()


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="msedge")
        which = sys.argv[1:] or ["j2", "j6", "j8", "extra", "redesign", "reopen"]
        fns = {"j2": j2, "j6": j6, "j8": j8, "extra": extra, "redesign": redesign, "reload": reload_and_tab, "reopen": reopen}
        for name in which:
            ctx = browser.new_context(viewport={"width": 1024, "height": 768})
            try:
                fns[name](ctx)
            except Exception:
                traceback.print_exc()
                check(f"{name} ran to the end", False)
                for i, pg in enumerate(ctx.pages):
                    pg.screenshot(path=os.path.join(OUT, f"error-{name}-{i}.png"))
                    print("  at", pg.url)
            ctx.close()
        browser.close()

    print(f"\n{sum(ok for _, ok in results)}/{len(results)} checks passed")
    for n, ok in results:
        if not ok:
            print("FAILED:", n)
    print("Console errors:", len(errors))
    for e in errors[:20]:
        print("  ", e[:300])


if __name__ == "__main__":
    main()
