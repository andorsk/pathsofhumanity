import asyncio, json, sys, base64, html, os
from playwright.async_api import async_playwright
R=[{"id":"start","code":"home","kind":"mixed","label":"December 2026","year":"twenty years","end":"Where does AI take us?","line":"Live the next twenty years from your window. Choose how the world turns, and see where you end up.","oneIn":"26","pct":""}]; only=sys.argv[1].split(",") if len(sys.argv)>1 else None
KC={"good":"#7FB2FF","mixed":"#F2C46B","bad":"#FF6B5E","stall":"#A9B4BE"}
TPL='''<!doctype html><html><head><meta charset=utf8>
<link rel=stylesheet href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Overpass:wght@400;600;700&family=Overpass+Mono:wght@400;600&display=swap">
<style>
*{margin:0;box-sizing:border-box}
body{width:1200px;height:630px;overflow:hidden;background:#05060a;color:#F4F1EA;font-family:Overpass,system-ui,sans-serif}
.bg{position:absolute;inset:0 0 0 300px;background:url(data:image/png;base64,%IMG%) center/cover}
.sh{position:absolute;inset:0;background:linear-gradient(90deg,rgba(4,5,9,1) 0%,rgba(4,5,9,.96) 25%,rgba(4,5,9,.55) 46%,rgba(4,5,9,0) 64%),linear-gradient(0deg,rgba(4,5,9,.7),rgba(4,5,9,0) 30%)}
.c{position:absolute;left:64px;top:56px;bottom:52px;width:620px;display:flex;flex-direction:column}
.k{font:600 15px "Overpass Mono",monospace;letter-spacing:.18em;text-transform:uppercase;color:rgba(244,241,234,.62)}
.t{display:flex;align-items:center;gap:12px;margin-top:40px;font:600 17px "Overpass Mono",monospace;letter-spacing:.12em;text-transform:uppercase;color:%KC%}
.t i{width:11px;height:11px;border-radius:50%;background:%KC%;box-shadow:0 0 14px %KC%}
h1{font:400 74px/1 "Instrument Serif",serif;margin-top:16px;letter-spacing:-.01em}
h1 small{display:block;font-size:30px;font-style:italic;color:rgba(244,241,234,.7);margin-bottom:6px}
q{display:block;margin-top:24px;font:italic 400 27px/1.28 "Instrument Serif",serif;color:rgba(244,241,234,.86);quotes:"\\201C" "\\201D"}
.f{margin-top:auto;display:flex;align-items:baseline;gap:28px}
.o b{font:400 46px/1 "Instrument Serif",serif;color:%KC%}
.o span{display:block;font:600 13px "Overpass Mono",monospace;letter-spacing:.14em;text-transform:uppercase;color:rgba(244,241,234,.6);margin-top:6px}
.u{position:absolute;right:56px;bottom:52px;font:600 18px "Overpass Mono",monospace;letter-spacing:.08em;color:#F4F1EA;padding:12px 18px;border:1px solid rgba(244,241,234,.35);border-radius:999px;background:rgba(4,5,9,.5)}
</style></head><body><div class=bg></div><div class=sh></div>
<div class=c><div class=k>Path for Humanity</div>
<div class=t><i></i>%LABEL%</div>
<h1><small>The Road of AI</small>%END%</h1>%LINE%
<div class=f><div class=o><b>%ONEIN% roads</b><span>futures, from science fiction and forecasts</span></div></div></div>
<div class=u>pathforhumanity.com</div></body></html>'''
async def main():
  os.makedirs("site/cards",exist_ok=True)
  async with async_playwright() as p:
    b=await p.chromium.launch(); pg=await b.new_page(viewport={"width":1200,"height":630})
    for r in R:
      if only and r["id"] not in only: continue
      img=base64.b64encode(open(f"scenes/{r['id']}.png","rb").read()).decode()
      line=r["line"]; line=f"<q>{html.escape(line)}</q>" if line else ""
      h=TPL.replace("%IMG%",img).replace("%KC%",KC[r["kind"]]).replace("%LABEL%",r["label"]).replace("%YEAR%",str(r["year"])).replace("%END%",html.escape(r["end"])).replace("%LINE%",line).replace("%ONEIN%",r["oneIn"]).replace("%PCT%",r["pct"])
      await pg.set_content(h,wait_until="networkidle"); await pg.evaluate("document.fonts.ready")
      # shrink long titles / quotes to fit
      await pg.evaluate("""()=>{const c=document.querySelector('.c'),h=document.querySelector('h1'),q=document.querySelector('q');let s=74,qs=27;while(c.scrollHeight>c.clientHeight&&s>48){s-=4;h.style.fontSize=s+'px';if(q){qs=Math.max(21,qs-1);q.style.fontSize=qs+'px'}}}""")
      await pg.screenshot(path=f"site/cards/{r['code']}.jpg",type="jpeg",quality=86); print(r["code"],flush=True)
    await b.close()
asyncio.run(main())
