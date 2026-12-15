import base64, pathlib, sys
from playwright.sync_api import sync_playwright
S=pathlib.Path(sys.argv[1]); out=S/'vote/w'
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page()
    for f in sorted((S/'pfh/scenes').glob('*.png')):
        uri='data:image/png;base64,'+base64.b64encode(f.read_bytes()).decode()
        d=pg.evaluate("""async u=>{const i=new Image();i.src=u;await i.decode();const c=document.createElement('canvas');c.width=760;c.height=400;c.getContext('2d').drawImage(i,220,44,760,400,0,0,760,400);return c.toDataURL('image/jpeg',.8)}""",uri)
        (out/(f.stem+'.jpg')).write_bytes(base64.b64decode(d.split(',')[1]))
    b.close()
