"""Render each world's street view (clean, no UI) at 1200x630 for the grid images and share cards.
Rendered at twice the size (supersampled) and scaled down, with the canvas filling the whole frame."""
import json, sys, base64, pathlib
from playwright.sync_api import sync_playwright
V = pathlib.Path(__file__).parent; R = json.load(open(V / "roadmap.json")); ids = sys.argv[1].split(",") if len(sys.argv) > 1 else list(R["worlds"])
CH="/home/andor/.cache/ms-playwright/chromium-1254/chrome-linux64/chrome"
ARGS=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist","--hide-scrollbars"]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=CH,args=ARGS); pg=b.new_page(viewport={'width':1200,'height':630},device_scale_factor=2); pg.set_default_timeout(300000); aux=b.new_page()
    pg.add_init_script("window.PFH_TIER=2")
    import os; pg.goto(os.environ.get("PFH_URL", "http://127.0.0.1:8841/index.html")); pg.wait_for_function("document.querySelector('#journey').classList.contains('three')")
    pg.add_style_tag(content=".bar,.hud,.sv,.svhint,.tl,#jq,.prog,.toast,.tut,.r3load{display:none!important} #r3{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;margin:0!important;z-index:50}")
    pg.evaluate("window.scrollTo(0, document.querySelector('#journey').offsetTop)")
    pg.wait_for_function("R3.api.assetsReady().models")
    for wid in ids:
        L = R["worlds"][wid]["look"]; sk = L.get("sky", ["#888888"] * 3)[2]; lum = sum(int(sk[i:i+2], 16) for i in (1, 3, 5)) / 765
        night = lum < .3 and L.get("ruin", 0) < .5
        pg.evaluate(f"R3.api.leaveStreet(); R3.api.street('{wid}', {{ clean: true }}); R3.api.setTime({19*60+25 if night else (8*60+10 if L.get('ruin', 0) >= .5 else 10*60+40)})")
        pg.evaluate("window.scrollTo(0, document.querySelector('#journey').offsetTop)")
        pg.wait_for_timeout(9000)
        big = pg.screenshot(clip={"x":0,"y":0,"width":1200,"height":630})
        small = aux.evaluate("""async u=>{const i=new Image();i.src=u;await i.decode();const c=document.createElement('canvas');c.width=1200;c.height=630;const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(i,0,0,1200,630);return c.toDataURL('image/png')}""", "data:image/png;base64," + base64.b64encode(big).decode())
        (pathlib.Path(os.environ.get("PFH_OUT", V / "w3d")) / f"{wid}.png").write_bytes(base64.b64decode(small.split(",")[1])); print(wid, flush=True)
    b.close()
