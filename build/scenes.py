import asyncio, json, sys
from playwright.async_api import async_playwright
R=json.load(open("roads.json"))+[{"id":"start"}]; only=sys.argv[1].split(",") if len(sys.argv)>1 else None
CSS="<style>#fp{position:fixed!important;inset:0!important;z-index:50}#fppanel,.fpload,#fpintro,.fpyear,.fphint{display:none!important}</style>"
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path="/home/andor/.cache/ms-playwright/chromium-1254/chrome-linux64/chrome",args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])
    pg=await b.new_page(viewport={"width":1200,"height":630})
    await pg.set_content("<!doctype html><html><head><meta charset=utf8></head><body>"+CSS+open("scene.html").read()+"</body></html>",wait_until="commit")
    await pg.wait_for_timeout(3000); await pg.evaluate("document.querySelector('[data-view=fp]').click()")
    await pg.wait_for_function("window.FP3||window.FP3_FAIL",timeout=90000,polling=500)
    print("FP3" if await pg.evaluate("!!window.FP3") else "FAIL", flush=True)
    for r in R:
      if only and r["id"] not in only: continue
      await pg.evaluate(f"window.__fp('{r['id']}')"); await pg.mouse.move(600,300); await pg.wait_for_timeout(5000)
      await pg.screenshot(path=f"scenes/{r['id']}.png",timeout=180000); print(r["id"], flush=True)
    await b.close()
asyncio.run(main())
