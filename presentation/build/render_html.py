import os, sys, pathlib
from playwright.sync_api import sync_playwright
html, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("PW_CHROME") or None)
    pg = b.new_page(viewport={"width": 1400, "height": 900}, device_scale_factor=1)
    pg.goto(pathlib.Path(html).resolve().as_uri()); pg.wait_for_timeout(800)
    for i, s in enumerate(pg.query_selector_all(".slide"), 1):
        s.screenshot(path=os.path.join(out, f"html-{i:02d}.png"))
    b.close()
print("ok")
