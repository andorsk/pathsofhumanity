"""Build pathforhumanity.com from the prototype: the page with full head and share tags, the world images,
a share page and preview card for each of the 36 worlds, and a home card."""
import base64, html, json, os, pathlib, shutil
from playwright.sync_api import sync_playwright

V = pathlib.Path(__file__).parent
OUT = pathlib.Path(os.path.expanduser("~/workspace/pathforhumanity"))
SCENES = pathlib.Path(os.environ.get("PFH_SCENES", V / "w3d"))  # full-size street-view renders (capture.py)
SITE = "https://pathsofhumanity.com"
R = json.load(open(V / "roadmap.json")); W = R["worlds"]
KC = {"good": "#7FB2FF", "mixed": "#F2C46B", "bad": "#FF6B5E", "stall": "#A9B4BE"}
DESC = "Walk the road through the next twenty years of AI in 3D. Answer ten questions, from how fast AI comes to who gets to live past 150, see which of 36 worlds you end up in, then choose the world you actually want. Every answer is counted."
e = html.escape

def head(title, desc, img, url, extra=""):
    return f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{e(title)}</title><meta name="description" content="{e(desc)}"><meta name="theme-color" content="#07090c">
<meta property="og:site_name" content="Path for Humanity"><meta property="og:type" content="website"><meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(desc)}">
<meta property="og:image" content="{img}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:url" content="{url}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="{e(title)}"><meta name="twitter:description" content="{e(desc)}"><meta name="twitter:image" content="{img}">
<link rel="canonical" href="{url}"><link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%2307090c'/%3E%3Ccircle cx='16' cy='16' r='6' fill='none' stroke='%23eef1f4' stroke-width='2'/%3E%3C/svg%3E">
<style>:root{{padding:env(safe-area-inset-top,0) 0 env(safe-area-inset-bottom,0)}}body{{margin:0;font:14px system-ui,sans-serif}}img{{max-width:100%}}[hidden]{{display:none!important}}</style>{extra}</head><body>'''

# ---- the page ----
page = (V / "index.html").read_text()
page = page.replace("<title>Path for Humanity</title>", "", 1)
(OUT / "index.html").write_text(head("Path for Humanity: which world do we wake up in?", DESC, f"{SITE}/cards/home.jpg", f"{SITE}/") + page + "</body></html>")
(OUT / "w").mkdir(exist_ok=True)
for f in (V / "w").glob("*.jpg"): shutil.copy(f, OUT / "w" / f.name)
# the 3D assets (skies, textures, models, people) live next to the page
if (OUT / "assets").exists(): shutil.rmtree(OUT / "assets")
shutil.copytree(V / "assets", OUT / "assets", ignore=shutil.ignore_patterns("*.py", "_raw", "*.hdr", "*.gltf", "*.glb", "*.bin", "hdr"))

# ---- one share page per world: preview card, then into the page with that world open ----
for wid, w in W.items():
    d = OUT / "w" / wid; d.mkdir(exist_ok=True)
    title = f"I chose {w['end']}. What do you think happens?"
    desc = f"“{w['line']}” What I think is most likely with AI by {w['year']}: one of 36 worlds. Walk the road and make your own call."
    (d / "index.html").write_text(head(title, desc, f"{SITE}/cards/w-{wid}.jpg", f"{SITE}/w/{wid}/", f'<meta http-equiv="refresh" content="1;url=/#w-{wid}">')
        + f'<script>location.replace(location.search ? "/" + location.search : "/#w-{wid}")</script><p style="padding:24px"><a href="/#w-{wid}">{e(w["end"])} · Path for Humanity</a></p></body></html>')

# ---- cards ----
FONTS = '<link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Overpass:wght@400;600&family=Overpass+Mono:wght@400;600&display=swap" rel="stylesheet">'
def card(w, wid):
    img = base64.b64encode((SCENES / f"{wid}.jpg").read_bytes()).decode(); k = KC[w["kind"]]
    size = 84 if len(w["end"]) < 18 else 70 if len(w["end"]) < 26 else 58
    return f'''<!doctype html><html><head><meta charset="utf-8">{FONTS}<style>
body{{margin:0;width:1200px;height:630px;overflow:hidden;background:#07090c;color:#eef1f4;font-family:Overpass,sans-serif;position:relative}}
.bg{{position:absolute;inset:0 0 0 300px;background:url(data:image/jpeg;base64,{img}) center/cover}}
.sh{{position:absolute;inset:0;background:linear-gradient(90deg,#07090c 30%,rgba(7,9,12,.75) 52%,rgba(7,9,12,0) 80%)}}
.t{{position:absolute;left:64px;top:58px;width:640px}}
.m{{font-family:'Overpass Mono',monospace;font-size:19px;letter-spacing:.16em;text-transform:uppercase;color:#aab3bd}}
.k{{color:{k};margin-top:56px}}.k:before{{content:"";display:inline-block;width:12px;height:12px;border-radius:50%;background:{k};margin-right:12px}}
h1{{font-family:'Instrument Serif',serif;font-weight:400;font-size:{size}px;line-height:1;margin:14px 0 22px}}
q{{quotes:"\\201C" "\\201D";font-family:'Instrument Serif',serif;font-style:italic;font-size:31px;line-height:1.25;color:#dfe4ea;display:block}}
.ft{{position:absolute;left:64px;bottom:52px;display:flex;gap:18px;align-items:center}}
.pill{{border:1.5px solid #eef1f4;border-radius:99px;padding:12px 22px 9px;font-weight:600;font-size:22px}}</style></head><body>
<div class="bg"></div><div class="sh"></div><div class="t"><div class="m">Path for Humanity · what I think happens</div><div class="m k">{e(w["label"])} · {w["year"]}</div>
<h1>{e(w["end"])}</h1><q>{e(w["line"])}</q></div><div class="ft"><span class="pill">pathsofhumanity.com</span><span class="m">What do you think happens?</span></div></body></html>'''
def home():
    tiles = "".join(f'<div style="background-image:url(data:image/jpeg;base64,{base64.b64encode((V / "w" / (wid + ".jpg")).read_bytes()).decode()})"></div>' for wid in list(W)[:30])
    return f'''<!doctype html><html><head><meta charset="utf-8">{FONTS}<style>
body{{margin:0;width:1200px;height:630px;overflow:hidden;background:#07090c;color:#eef1f4;font-family:Overpass,sans-serif;position:relative}}
.mo{{position:absolute;inset:-40px;display:grid;grid-template-columns:repeat(6,1fr);gap:5px;transform:rotate(-4deg) scale(1.08);opacity:.6}}
.mo div{{aspect-ratio:19/10;background-size:cover;border-radius:4px}}
.sh{{position:absolute;inset:0;background:linear-gradient(90deg,rgba(7,9,12,.95) 35%,rgba(7,9,12,.35))}}
.t{{position:absolute;left:64px;top:70px;width:760px}}.m{{font-family:'Overpass Mono',monospace;font-size:19px;letter-spacing:.16em;text-transform:uppercase;color:#aab3bd}}
h1{{font-family:'Instrument Serif',serif;font-weight:400;font-size:86px;line-height:1;margin:18px 0}}h1 em{{color:#aab3bd}}
.ft{{position:absolute;left:64px;bottom:56px;display:flex;gap:18px;align-items:center}}.pill{{border:1.5px solid #eef1f4;border-radius:99px;padding:12px 22px 9px;font-weight:600;font-size:22px}}</style></head><body>
<div class="mo">{tiles}</div><div class="sh"></div><div class="t"><div class="m">2026 → 2046 · 36 worlds</div><h1>Twenty years from now,<br><em>which world do we wake up in?</em></h1></div>
<div class="ft"><span class="pill">pathsofhumanity.com</span><span class="m">Walk the road. Choose yours.</span></div></body></html>'''

(OUT / "cards").mkdir(exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1200, "height": 630})
    for wid, w in W.items():
        pg.set_content(card(w, wid)); pg.wait_for_timeout(500); pg.screenshot(path=str(OUT / "cards" / f"w-{wid}.jpg"), type="jpeg", quality=86)
    pg.set_content(home()); pg.wait_for_timeout(800); pg.screenshot(path=str(OUT / "cards" / "home.jpg"), type="jpeg", quality=86)
    b.close()
print("site:", len(W), "world pages + cards")
