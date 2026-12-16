"""Download budget: bytes fetched before the city shows (R3.api.progress() reaches 1), per quality tier.
Fails if any tier is over the limit (45 MB). Usage: python budget.py [url]   (needs playwright; serve app/ first)"""
import sys, time
from playwright.sync_api import sync_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8841/index.html"; LIMIT = 45 * 1048576
CH = "/home/andor/.cache/ms-playwright/chromium-1254/chrome-linux64/chrome"
ok = True
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CH, args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    for tier in (0, 1, 2):
        ctx = b.new_context(); pg = ctx.new_page(); got = {}; miss = []
        def done(r):
            try:
                if r.status >= 400: miss.append(f"{r.status} {r.url}")
                else: got[r.url] = len(r.body())
            except Exception: pass
        pg.on("response", done); pg.add_init_script(f"window.PFH_TIER={tier}")
        pg.goto(URL); pg.wait_for_function("document.querySelector('#journey').classList.contains('three')", timeout=120000)
        pg.click("#begin"); pg.wait_for_function("R3.api.progress() >= 1", timeout=240000); time.sleep(1)
        n = sum(got.values()); top = sorted(got.items(), key=lambda kv: -kv[1])[:5]
        print(f"tier {tier}: {n / 1048576:.1f} MB in {len(got)} files", "OK" if n <= LIMIT else "OVER")
        for u, s in top: print(f"   {s // 1024:>6} KB  {u.split('/')[-1][:60]}")
        if miss: print("   missing:", miss[:5])
        ok = ok and n <= LIMIT and not [m for m in miss if "/assets/" in m]; ctx.close()
    b.close()
print("PASS" if ok else "FAIL"); sys.exit(0 if ok else 1)
