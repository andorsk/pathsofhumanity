import json, asyncio
from playwright.async_api import async_playwright
R="/tmp/claude-1000/-home-andor/6e996e20-c7d5-4ab8-96f0-7a49fc5ec97f/scratchpad/road/"
h=open(R+"road-of-ai.html").read()
hook='''window.__roads = () => { computeMass(); const out = []; const walk = (n, path) => { if (n.end) { const { p } = roadOf(path); const lit = n.fic.filter((f) => f[1]).slice(0, 2).map((f) => f[0] + " (" + f[1] + ")"); out.push({ code: path.join("-"), end: n.end, id: n.id, kind: n.k, label: KINDS[n.k].label, year: yearOf(n), p, pct: pct(p), oneIn: oneIn(p), line: FPE[n.id] || "", s: n.s, lit, steps: roadOf(path).steps.map(({ n, i, a }) => [yearOf(n), (FPQ[n.id] && FPQ[n.id][2][i]) || a.l]) }); return; } n.a.forEach((a, i) => walk(a.to, path.concat(i))); }; walk(TREE, []); return out; };
'''
i=h.index('document.querySelectorAll(".views button").forEach((b) => (b.onclick')
h=h[:i]+hook+h[i:]
h=h.replace("<script>\n(() => {","<script>window.FP3_FAIL=true;</script><script>\n(() => {",1)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(); pg=await b.new_page()
    await pg.set_content(h, wait_until="commit"); await pg.wait_for_function("window.__roads", polling=500, timeout=60000)
    r=await pg.evaluate("window.__roads()"); json.dump(r, open("roads.json","w"), indent=1); print(len(r)); print(json.dumps(r[0])[:800])
    await b.close()
asyncio.run(main())
