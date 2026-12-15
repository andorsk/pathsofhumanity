import base64, pathlib
from playwright.sync_api import sync_playwright
V = pathlib.Path(__file__).parent
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page()
    for f in sorted((V / "w3d").glob("*.png")):
        uri = "data:image/png;base64," + base64.b64encode(f.read_bytes()).decode()
        d = pg.evaluate("""async u=>{const i=new Image();i.src=u;await i.decode();const c=document.createElement('canvas');c.width=760;c.height=400;const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(i,0,0,1200,630,0,0,760,400);return c.toDataURL('image/jpeg',.84)}""", uri)
        (V / "w" / (f.stem + ".jpg")).write_bytes(base64.b64decode(d.split(",")[1]))
        full = pg.evaluate("""async u=>{const i=new Image();i.src=u;await i.decode();const c=document.createElement('canvas');c.width=1200;c.height=630;c.getContext('2d').drawImage(i,0,0);return c.toDataURL('image/jpeg',.86)}""", uri)
        (V / "w3d" / (f.stem + ".jpg")).write_bytes(base64.b64decode(full.split(",")[1]))
    b.close()
print("ok")
