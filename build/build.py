import json, html, re, os
R="/tmp/claude-1000/-home-andor/6e996e20-c7d5-4ab8-96f0-7a49fc5ec97f/scratchpad/road/"
h=open(R+"road-of-ai.html").read()
def sub(old,new,count=1):
    global h; assert h.count(old)>=1, old[:80]; h=h.replace(old,new,count)
# styles
a=h.index(".sharebox { display: grid; gap: 6px; }"); b=h.index("\n",h.index(".sharebox p {",a))
h=h[:a]+open("share.css").read().strip()+h[b:]
# code
sub('const ARTIFACT = "https://claude.ai/artifact/BM43hFiz3hBGs1q3ZTKASg";\n','')
a=h.index("function roadText(choices, view) {"); b=h.index("function litList(fic) {")
h=h[:a]+open("share.js").read()+h[b:]
sub('shareButton(() => roadText(fpPicked, "w"), fpPanel)','shareButton(() => fpPicked, "w", fpPanel)')
sub('shareButton(() => roadText(picked, "t"), card, "primary")','shareButton(() => picked, "t", card, "primary")')
assert "ARTIFACT" not in h
open(R+"road-v5.html","w").write(h)
# site
S="site"; os.makedirs(S+"/r",exist_ok=True)
roads=json.load(open("roads.json"))
D="Every road the future of AI could take, from science fiction and the people who forecast it. Live the next twenty years from your window and see where you end up."
def head(title,desc,img,url,extra=""):
    e=html.escape
    return f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="description" content="{e(desc)}"><meta name="theme-color" content="#05060a">
<meta property="og:site_name" content="Path for Humanity"><meta property="og:type" content="website"><meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(desc)}"><meta property="og:url" content="{url}">
<meta property="og:image" content="{img}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="{e(title)}"><meta name="twitter:description" content="{e(desc)}"><meta name="twitter:image" content="{img}">
<link rel="canonical" href="{url}"><link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%2305060a'/%3E%3Cpath d='M9 26 C12 18 20 16 23 6' stroke='%23F2C46B' stroke-width='3' fill='none' stroke-linecap='round'/%3E%3C/svg%3E">{extra}'''
SITEURL="https://pathforhumanity.com"
h=h.replace("<title>The Road of AI</title>","",1)
idx=head("The Road of AI",D,SITEURL+"/cards/home.jpg",SITEURL+"/")+'<title>The Road of AI</title><style>:root{padding:env(safe-area-inset-top,0) 0 env(safe-area-inset-bottom,0)}body{margin:0;font:14px system-ui,sans-serif}img{max-width:100%}[hidden]{display:none!important}</style></head><body>'+h+'</body></html>'
open(S+"/index.html","w").write(idx)
for r in roads:
    c=r["code"]; os.makedirs(f"{S}/r/{c}",exist_ok=True)
    title=f"I ended up in {r['end']} by {r['year']}"
    desc=(f"“{r['line']}” " if r["line"] else "")+f"The odds of my road: about 1 in {r['oneIn']}. Where does yours lead?"
    js=f'<script>location.replace("/#"+(new URLSearchParams(location.search).get("v")==="t"?"t":"w")+"-{c}")</script>'
    page=head(title+" · The Road of AI",desc,f"{SITEURL}/cards/{c}.jpg",f"{SITEURL}/r/{c}/",f'<meta http-equiv="refresh" content="1;url=/#w-{c}">')+f'<title>{html.escape(title)}</title><style>body{{margin:0;background:#05060a;color:#F2EEE6;font:16px system-ui,sans-serif;display:grid;place-items:center;min-height:100vh}}a{{color:#F2C46B}}</style></head><body><p>Opening the road… <a href="/#w-{c}">Go</a></p>{js}</body></html>'
    open(f"{S}/r/{c}/index.html","w").write(page)
open(S+"/CNAME","w").write("pathforhumanity.com\n")
open(S+"/.nojekyll","w").write("")
open(S+"/404.html","w").write(head("The Road of AI",D,SITEURL+"/cards/home.jpg",SITEURL+"/",'<meta http-equiv="refresh" content="0;url=/">')+'<title>The Road of AI</title></head><body><a href="/">The Road of AI</a></body></html>')
print("built", len(roads), "road pages")
