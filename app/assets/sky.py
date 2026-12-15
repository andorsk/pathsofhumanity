"""Downscale the full-size tonemapped sky panoramas to 4096x2048 JPEG backgrounds (headless browser canvas)."""
import base64, json, pathlib, sys
from playwright.sync_api import sync_playwright
A = pathlib.Path(__file__).parent; RAW = pathlib.Path(sys.argv[1]); (A / "sky").mkdir(exist_ok=True)
man = json.loads((A / "manifest.json").read_text())
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page()
    for k in ["day", "dusk", "overcast", "night"]:
        uri = "data:image/jpeg;base64," + base64.b64encode((RAW / f"{k}-full.jpg").read_bytes()).decode()
        d = pg.evaluate("""async u => { const i = new Image(); i.src = u; await i.decode(); const c = document.createElement('canvas'); c.width = 4096; c.height = 2048;
          const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, 4096, 2048); return c.toDataURL('image/jpeg', .84) }""", uri)
        (A / "sky" / f"{k}.jpg").write_bytes(base64.b64decode(d.split(",")[1])); man["sky"][k] = f"sky/{k}.jpg"; print(k, (A / "sky" / f"{k}.jpg").stat().st_size // 1024, "KB")
    b.close()
(A / "manifest.json").write_text(json.dumps(man, indent=1))
