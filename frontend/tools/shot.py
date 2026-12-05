"""Screenshot helper for the prototype.
Usage: python tools/shot.py <out_dir> <width> <actor|-> <snapshot|-> <route> [<route> ...]
  actor: person id (e.g. p-maria) or '-' for Visitor; snapshot: e.g. snap-vote or '-' for default.
Prints console errors per route. Uses the installed Microsoft Edge (no browser download needed).
"""
import json, sys, os
from playwright.sync_api import sync_playwright

out, width, actor, snap, *routes = sys.argv[1:]
os.makedirs(out, exist_ok=True)
width = int(width)
state = {"actor_id": None if actor == '-' else actor, "snapshot_id": "snap-campaign" if snap == '-' else snap}
with sync_playwright() as p:
    b = p.chromium.launch(channel="msedge")
    ctx = b.new_context(viewport={"width": width, "height": 900 if width > 600 else 844}, device_scale_factor=1)
    ctx.add_init_script(f"sessionStorage.setItem('ehalalan-demo', JSON.stringify({json.dumps(state)}))")
    page = ctx.new_page()
    errors = []
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(str(e)))
    for r in routes:
        errors.clear()
        page.goto(f"http://localhost:5180/#{r}")
        page.wait_for_timeout(1600)
        name = (r.strip('/').replace('/', '_').replace('?', '_') or 'home') + f"_{width}.png"
        page.screenshot(path=os.path.join(out, name), full_page=True)
        print(r, "->", name, ("ERRORS: " + " | ".join(errors[:3])) if errors else "ok")
    b.close()
