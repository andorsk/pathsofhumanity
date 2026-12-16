/* the journey: a dated roadmap. Forks change where you end up; milestones are predictions along the way. */
/* the roadmap is a graph: each node is one question (shared id q, used for counts) with its own exits */
const N = Object.fromEntries(Object.entries(RM.nodes).map(([id, n]) => { const q = RM.q[n.q]; return [id, { ...q, id, q: n.q, a: q.a.map((a, i) => ({ ...a, to: n.to[i] })) }] }));
const decOf = k => ({ ...N[k], kind: "fork" });
const UM = {}; const under = id => UM[id] || (UM[id] = N[id] ? [...new Set(N[id].a.flatMap(a => under(a.to)))] : [id]);
const ORDER = under(RM.root);
/* keep only the valid part of a saved road (older versions of the site used other questions) */
function validRoad(ans){ const out = []; let n = RM.root; for (const x of ans || []){ if (!x || x.k !== n || !N[n] || !N[n].a[x.i]) break; out.push({ k: x.k, i: x.i }); n = N[n].a[x.i].to } return out }
const J = { ans: validRoad(store.get("ans", [])), reveal: false, started: !!store.get("started", false) };
if (J.ans.length) J.started = true;
if ((store.get("ans", []) || []).length !== J.ans.length){ store.set("ans", J.ans); store.set("expect", null); if (typeof S !== "undefined") S.expect = null }
function state(){ let n = RM.root; const picked = {}, done = new Set();
  for (const { k, i } of J.ans){ done.add(k); picked[k] = i; if (N[k]) n = N[k].a[i].to }
  return { n, picked, done } }
function nextDec(){ const { n, picked, done } = state(); const c = []; if (N[n]) c.push(decOf(n));
  for (const m of RM.ms) if (!done.has(m.id) && (!m.req || picked[m.req[0]] === m.req[1])) c.push(decOf(m.id));
  const lim = N[n] ? N[n].y : Infinity; return c.filter(d => d.y <= lim).sort((a, b) => a.y - b.y || (a.kind === "ms" ? -1 : 1))[0] || null }
const steps = () => J.ans.map(({ k, i }) => ({ d: decOf(k), i }));
const leafOf = () => { const { n } = state(); return !N[n] && !nextDec() ? n : null };
const shareOf = (d, i) => d.a[i].w / d.a.reduce((s, a) => s + a.w, 0);
const people = d => { const live = Votes.live && Votes.t.answers[d.q];
  const r = d.a.map((a, i) => Votes.live ? shareOf(d, i) * PRIOR + (live ? live[i] || 0 : 0) : a.w * (0.55 + hash(d.id + i))); const t = r.reduce((x, y) => x + y, 0); return r.map(v => v / t) };
const answered = d => Votes.live ? (Votes.t.answers[d.q] || []).reduce((a, b) => a + b, 0) : null;
const brief = s => { const f = (s || "").match(/[^.!?]+[.!?]+(\s|$)/g) || [s]; const out = []; let n = 0; for (const x of f){ out.push(x); if (x.trim().length > 24) n++; if (n === 2) break } return out.join("").trim() };
const xOf = y => Math.min(100, Math.max(0, (y - 2026) / 20 * 100));
const roadLine = () => steps().map(s => `${s.d.y} ${s.d.miles[s.i]}`).join(" → ");
/* the look of the worlds still possible: the 3D city and the interface both drift toward it */
const KC = { good: [127, 178, 255], mixed: [242, 196, 107], stall: [169, 180, 190], bad: [255, 107, 94] };
const fxOf = ans => { const o = {}; for (const { k, i } of ans){ const fx = (N[k] && N[k].a[i].fx) || {}; for (const x in fx) o[x] = (o[x] || 0) + fx[x] } return o };
function lookOf(ids, fx = {}){ const t = ids.reduce((s, id) => s + by[id].p, 0), o = {}, c = [0, 0, 0];
  ids.forEach(id => { const w = by[id].p / t, L = { ...RM.base, ...RM.worlds[id].look }; for (const k in L) if (typeof L[k] === "number") o[k] = (o[k] || 0) + L[k] * w; KC[by[id].kind].forEach((v, i) => c[i] += v * w) });
  for (const k in fx) o[k] = Math.max(0, Math.min(k === "pace" ? 3 : 1, (o[k] || 0) + fx[k]));
  o.tone = c; return o }
function paintTone(ids){ const all = lookOf(ORDER).tone, c = lookOf(ids).tone, f = Math.min(1, (ORDER.length - ids.length) / (ORDER.length - 1) * 1.6);
  const m = c.map((v, i) => Math.round(238 + (v - 238) * Math.max(.25, f))); document.documentElement.style.setProperty("--tone", `rgb(${m.join(",")})`) }
const TRAITS = [["cityH", "Taller towers", "A lower skyline"], ["glass", "More glass", "Less glass"], ["brick", "Older brick streets", "Less brick"], ["green", "More trees", "Fewer trees"],
  ["vgreen", "Plants climb the walls", "Bare walls"], ["roundT", "Curved towers", "Fewer curved towers"], ["pitch", "Small houses, pitched roofs", "Fewer houses"], ["mega", "Megatowers on the horizon", "No megatowers"],
  ["uni", "Every block looks the same", "More varied blocks"], ["spire", "Spires and masts", "Fewer spires"], ["decay", "Things wear down", "Fresh paint"], ["drones", "Drones in the sky", "Fewer drones"],
  ["neon", "Neon signs", "Less neon"], ["ruin", "Ruins", "Rebuilt streets"], ["fire", "Fires", "Fires out"], ["winLit", "More lights on", "Darker windows"], ["fog", "Haze", "Clearer air"],
  ["crystal", "Strange crystal", "Less crystal"], ["snow", "Snow", "Thaw"], ["scan", "Searchlights", "No searchlights"],
  ["split", "The street splits in two", "The street comes together"], ["wall", "A wall goes up", "The wall comes down"], ["ar", "Signs float in the air", "Fewer overlays"],
  ["pace", "Technology arrives faster", "Technology arrives slower"]];
function shiftOf(prev, ans){ const a = lookOf(reachAt(prev), fxOf(prev)), b = lookOf(reachAt(ans), fxOf(ans)), x = ans[ans.length - 1], see = x ? N[x.k].a[x.i].see || [] : [];
  const own = x ? Object.keys(N[x.k].a[x.i].fx || {}) : [], gen = TRAITS.filter(([k]) => !see.length || !own.includes(k)).map(([k, up, down]) => [k, (b[k] || 0) - (a[k] || 0), up, down]).filter(r => Math.abs(r[1]) > .06).sort((p, q) => Math.abs(q[1]) - Math.abs(p[1])).map(r => r[1] > 0 ? r[2] : r[3]);
  return [...new Set(see.concat(gen))].slice(0, 4) }
const reachAt = ans => { let n = RM.root; for (const { k, i } of ans) if (N[k]) n = N[k].a[i].to; return under(n) };
const roadOdds = () => reachNow().reduce((m, id) => m + by[id].p, 0);

/* 2D mosaic: used beside the panel when 3D isn't available */
const jm = $("#jm");
jm.innerHTML = ORDER.map(id => `<div class="jt k-${by[id].kind}" data-id="${id}" style="background-image:url(${img(id)})"><span>${esc(by[id].end)}</span></div>`).join("");
const tiles = [...jm.children];
const colsFor = n => innerWidth < 720 ? (n > 12 ? 6 : n > 6 ? 4 : n > 2 ? 3 : n) : (n > 20 ? 6 : n > 12 ? 4 : n > 6 ? 3 : n > 1 ? 2 : 1);
let shown = new Set(ORDER);
function narrow(reach){
  if (R3) { shown = reach; return }
  const out = tiles.filter(t => shown.has(t.dataset.id) && !reach.has(t.dataset.id));
  const inn = tiles.filter(t => !shown.has(t.dataset.id) && reach.has(t.dataset.id));
  shown = reach; out.forEach(t => t.classList.add("leaving"));
  setTimeout(() => {
    const first = new Map(tiles.map(t => [t, t.getBoundingClientRect()]));
    out.forEach(t => { t.classList.add("gone"); t.classList.remove("leaving") }); inn.forEach(t => t.classList.remove("gone", "leaving"));
    jm.style.setProperty("--cols", colsFor(reach.size)); jm.classList.toggle("few", reach.size <= 9);
    tiles.forEach(t => { if (t.classList.contains("gone")) return; const a = first.get(t), b = t.getBoundingClientRect();
      if (!a.width || inn.includes(t)) { t.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600 }); return }
      t.animate([{ transformOrigin: "0 0", transform: `translate(${a.left - b.left}px,${a.top - b.top}px) scale(${a.width / b.width})` }, { transformOrigin: "0 0", transform: "none" }], { duration: 900, easing: "cubic-bezier(.7,0,.2,1)" }) });
  }, out.length ? 380 : 0);
}
jm.style.setProperty("--cols", colsFor(ORDER.length));
function timeline(cur){
  const st = steps(), dots = st.map((s, k) => `<div class="d" style="left:${xOf(s.d.y)}%" title="${s.d.y}: ${esc(s.d.miles[s.i])}">${k === st.length - 1 ? `<span>${esc(s.d.miles[s.i])}</span>` : ""}</div>`).join("");
  const y = cur ? cur.y : (st.length ? st[st.length - 1].d.y : 2026);
  $("#tlbar").innerHTML = `<div class="fillt" style="width:${xOf(y)}%"></div>${dots}${cur ? `<div class="d now" style="left:${xOf(y)}%"></div>` : ""}`;
}

/* 3D */
let R3 = null, r3Dec = null;
const reachNow = () => under(state().n);
function glimpses(d){ return d.kind !== "fork" ? [] : d.a.map(a => { const ids = under(a.to), tot = ids.reduce((s, id) => s + by[id].p, 0);
  let r = 0, g = 0, b = 0; ids.forEach(id => { const h = RM.worlds[id].look.sky[1], w = by[id].p / tot; r += parseInt(h.slice(1, 3), 16) * w; g += parseInt(h.slice(3, 5), 16) * w; b += parseInt(h.slice(5, 7), 16) * w });
  return { color: new R3.THREE.Color(r / 255, g / 255, b / 255) } }) }
function sync3D(){ if (!R3) return; const d = nextDec(); R3.api.setTarget(reachNow(), fxOf(J.ans));
  if (!J.started) return;
  if (!J.reveal && d && r3Dec !== d.id){ r3Dec = d.id; R3.api.setNext(d, glimpses(d)) } }

function renderJourney(){
  const st = steps(), last = st[st.length - 1];
  const node = J.reveal && last ? last.d : nextDec();
  narrow(new Set(reachNow())); paintTone(reachNow());
  $("#jn").textContent = `${shown.size} of ${ORDER.length}`; $("#jn2").textContent = `${shown.size} of ${ORDER.length} worlds still possible`; $("#jo").textContent = pct(roadOdds(), 1);
  timeline(J.reveal ? null : node);
  sync3D();
  const q = $("#jq");
  if (!J.started){ q.innerHTML = `<div class="qfade intro"><div class="mono">2026 &middot; the start of the road</div><h2>You're about to walk the path of humanity.</h2>
    <p class="key">At each fork, choose what you think will <b>most likely</b> happen.</p>
    <div class="acts"><button class="btn" data-j="go">Start walking</button></div></div>`; return }
  if (!node){ const id = leafOf(), w = by[id];
    q.innerHTML = `<div class="qfade"><div class="mono">${w.year} &middot; The end of your roadmap</div><div class="yr">${w.year}</div><h2>Your road ends in ${esc(w.end)}.</h2>
      <div class="acts"><button class="btn ghost" data-share="${w.id}">Share: I chose ${esc(w.end)}</button><button class="btn" data-j="arrive">${R3 ? "Walk into it" : "See it"}</button><button class="btn ghost" data-j="restart">Start over</button></div></div>`;
    return;
  }
  const ppl = people(node), mine = J.reveal ? last.i : -1, walk = !J.reveal && R3 && R3.api.walking();
  const reached = Votes.live ? answered(node) : Math.round(14208 * st.slice(0, J.reveal ? -1 : undefined).reduce((m, s) => m * people(s.d)[s.i], 1));
  const nx = J.reveal ? nextDec() : null;
  q.innerHTML = `<div class="qfade"><div class="mono">${node.kind === "fork" ? "Fork in the road" : "Milestone"} &middot; ${Votes.live ? `${reached.toLocaleString()} answered so far` : `${reached.toLocaleString()} people reached this turn (sample)`}</div>
    <div class="yr">${node.y}</div><h2>${esc(node.ask)}</h2><p class="ctx">${esc(brief(node.ctx))}</p>
    <div class="opts${J.reveal ? " answered" : walk ? " waiting" : ""}">${node.a.map((a, i) => `<button class="opt${i === mine ? " me" : ""}" data-i="${i}" ${J.reveal || walk ? "disabled" : ""}>
      <div class="fill" data-w="${ppl[i] * 100}"></div>${J.reveal ? `<i class="ftick" style="left:${shareOf(node, i) * 100}%"></i>` : ""}<b>${esc(a.l)}</b>
      ${J.reveal ? `<div class="meta"><span><em data-v="${ppl[i]}">0%</em> of people</span><span>Forecasters <em data-v="${shareOf(node, i)}">0%</em></span></div>` : ""}</button>`).join("")}</div>
    ${J.reveal ? `<p class="you">${Votes.live ? `${pct(ppl[mine], 1)} said <b>${esc(node.a[mine].l)}</b>, counting the forecasters as the first ${PRIOR} answers.` : `You and ${Math.round(reached * ppl[mine]).toLocaleString()} others said <b>${esc(node.a[mine].l)}</b> (sample).`}</p>
      ${(() => { const sh = shiftOf(J.ans.slice(0, -1), J.ans); return `<div class="shift"><div class="mono">${sh.length ? "Your city shifts" : "Your city holds steady"}</div>${sh.map(x => `<span>${x}</span>`).join("")}</div>` })()}
      ${R3 ? `<div class="walking"><i></i>${nx ? `Walking on to ${nx.y}&hellip;` : "Walking to the end of your road&hellip;"}</div>` : `<div class="acts"><button class="btn" data-j="next">${nx ? "On to " + nx.y : "See where your road ends"}</button><button class="btn ghost" data-j="back">Change my answer</button></div>`}`
      : walk ? `<div class="walking"><i></i>Walking to ${node.y}&hellip;</div>` : st.length && !R3 ? `<button class="link" data-j="back">Back to ${last.d.y}</button>` : ""}</div>`;
  if (J.reveal) countUp(q);
  if (J.reveal) requestAnimationFrame(() => setTimeout(() => q.querySelectorAll(".fill").forEach(f => f.style.width = f.dataset.w + "%"), 60));
}
function answer(i){ const d = nextDec(); if (!d || J.reveal || !J.started || (R3 && R3.api.walking())) return; Sound.init(); J.ans.push({ k: d.id, i }); J.reveal = true; store.set("ans", J.ans); Votes.send("/v1/answer", { k: d.q, i });
  if (R3){ R3.api.choose(i); if (d.a[i].sign) R3.api.sign(d.a[i].sign, d.y); Sound.pick(); const n = J.ans.length; setTimeout(() => { if (J.reveal && J.ans.length === n) walkOn() }, 3400) } renderJourney() }
/* walk on to the next question (or the end of the road) while the answer's results stay on screen */
function walkOn(){ if (!R3) return; const d = nextDec(); if (d){ J.reveal = false; J.auto = false; r3Dec = d.id; R3.api.setNext(d, glimpses(d)); const f = $("#jq .qfade"); if (f) f.classList.add("out"); setTimeout(renderJourney, 280) } else { J.auto = true; const id = leafOf(); if (id) R3.api.arrive(id) } }
/* the shares count up from zero once you've chosen */
function countUp(root){ const els = [...root.querySelectorAll("em[data-v]")], t0 = performance.now(), D = 1100;
  const f = t => { const k = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - k, 3); els.forEach(el => el.textContent = pct(+el.dataset.v * e, 1)); if (k < 1) requestAnimationFrame(f) };
  requestAnimationFrame(f) }
function typicalLen(){ let n = RM.root, k = 0; while (N[n]){ k++; n = N[n].a[0].to } return k }
$("#jq").addEventListener("click", e => {
  const o = e.target.closest(".opt"); const j = e.target.closest("[data-j]")?.dataset.j;
  if (o && !o.disabled) return answer(+o.dataset.i);
  if (j === "go"){ showTut(); return }
  if (j === "next"){ J.reveal = false; renderJourney(); if (!R3) toTop(); return }
  if (j === "back"){ J.ans.pop(); J.reveal = false; store.set("ans", J.ans); renderJourney() }
  if (j === "arrive"){ if (R3) R3.api.arrive(leafOf()); else arrive(true) }
  if (j === "restart") restart();
});
function toTop(){ const r = $("#journey").getBoundingClientRect(); if (r.top < -40 || r.top > 40) $("#journey").scrollIntoView({ behavior: "smooth" }) }
function restart(ans = []){ J.ans = ans; J.reveal = false; J.started = true; J.auto = false; store.set("ans", J.ans); $("#arrive").hidden = true; $("#sides").hidden = true; $("#results").hidden = true; closeStreet(true);
  S.expect = null; store.set("expect", null); if (typeof renderGrid === "function") renderGrid();
  if (R3){ R3.api.stop(); $("#r3").innerHTML = ""; R3 = null; r3Dec = null; start3D() } renderJourney(); $("#journey").scrollIntoView({ behavior: "smooth" }) }
/* take a different turn at step idx: keep the road up to there, answer it the other way, and walk on */
function walkFrom(idx, alt){ const k = J.ans[idx].k; Votes.send("/v1/answer", { k: N[k].q, i: alt }); restart(J.ans.slice(0, idx).concat([{ k, i: alt }])) }
const likeliest = ids => ids.slice().sort((a, b) => by[b].p - by[a].p)[0];
function arrive(scroll){
  const id = leafOf(); if (!id) return; const w = by[id];
  if (S.expect !== w.id) Votes.send("/v1/world", { expect: w.id }); S.expect = w.id; store.set("expect", w.id);
  const ended = Math.round(EXPECTB()[w.id] - (Votes.live ? PRIOR * w.p : 0)) + (Votes.live ? 0 : 1);
  $("#abg").style.backgroundImage = `url(${img(w.id)})`;
  $("#arrive").className = `arrive gut k-${w.kind}`; $("#arrive").hidden = false; $("#sides").hidden = false;
  const st = steps(), forks = st.filter(s => s.d.kind === "fork"), ms = st.filter(s => s.d.kind === "ms");
  const yes = ms.filter(s => s.i > 0).length, odd = st.reduce((m, s) => people(s.d)[s.i] < .34 ? m.concat([s]) : m, []);
  const story = `You answered ${st.length} questions on the road from 2026 to ${w.year}. You took <b>${forks.map(s => esc(lc(s.d.miles[s.i]))).join("</b>, then <b>")}</b>. `
    + `${odd.length ? `You went against most people ${odd.length === 1 ? "once" : `${odd.length} times`}, most of all on ${odd[0].d.y}'s question. ` : "Most people answered the way you did. "}`
    + `Of every road through these questions, forecasters give this world ${w.pct}, about 1 in ${Math.round(1 / w.p)}.`;
  const card = (s, n) => `<div class="pc ${s.d.kind}"><div class="mono">Question ${n + 1}</div><div class="yr">${s.d.y}</div><div class="ask">${esc(s.d.ask)}</div><div class="ans">${esc(s.d.a[s.i].l)}</div><div class="ag">${pct(people(s.d)[s.i], 1)} of people agree</div></div>`;
  const pathCards = `<div class="pc"><div class="mono">Start</div><div class="yr">2026</div><div class="ask">Today. ${ORDER.length} worlds are still possible.</div><div class="ans">Today</div></div>` + st.map(card).join("") +
    `<div class="pc end k-${w.kind}"><div class="mono chip">The end of your road</div><div class="yr">${w.year}</div><div class="ask">${esc(w.label)} &middot; ${ended.toLocaleString()} ${ended === 1 ? "person's road" : "people's roads"} ended here${Votes.live ? "" : " (sample)"}</div><div class="ans">${esc(w.end)}</div></div>`;
  const alts = [], altSeen = new Set([w.id]); J.ans.forEach(({ k, i }, idx) => { const d = decOf(k);
    const sumP = ids => ids.reduce((m, id) => m + by[id].p, 0), nodeP = sumP(under(k));
    d.a.forEach((a, j) => { if (j === i) return; const ids = under(a.to), top = by[likeliest(ids)]; if (altSeen.has(top.id)) return; altSeen.add(top.id);
      alts.push(`<div class="alt k-${top.kind}"><div class="im" style="background-image:url(${img(top.id)})"><span>${d.y} &middot; the other way</span></div><div class="tx"><div class="mono">If instead: ${esc(a.l)}</div><h4>${esc(top.end)}</h4>
        <div class="aodds"><span><b>${pct(sumP(ids), nodeP)}</b> of forecasters' roads take this turn</span><span><b>${top.pct}</b> forecasters give ${esc(top.end)} (1 in ${Math.max(1, Math.round(1 / top.p))})</span><span><b>${pct(people(d)[j], 1)}</b> of people chose it</span></div>
        <p>${ids.length > 1 ? `The likeliest of ${ids.length} worlds down this road.` : "The only world down this road."} ${esc(brief(top.s))}</p>
        <div class="acts"><button class="btn" data-alt="${idx}:${j}">Walk this road</button>${R3 ? `<button class="btn ghost" data-sv="${top.id}">Street view</button>` : `<button class="btn ghost" data-open="${top.id}">Read it</button>`}</div></div></div>`) }) });
  $("#ain").innerHTML = `<div class="mono chip">Your roadmap ends &middot; ${w.year} &middot; ${esc(w.label)}</div><h2>${esc(w.end)}</h2><q>${esc(w.line)}</q><p>${esc(w.s)}</p>
    <div class="score mono">${esc(scoreLine(scoreOf(J.ans)))}</div>
    <div class="acts"><button class="btn" data-share="${w.id}">${w.id === S.expect && J.ans.length ? `Share: I chose ${esc(w.end)}` : "Share this world"}</button></div>`;
  $("#apath").innerHTML = `<p class="story">${story}</p>` + rail("Your path", `${st.length} turns &middot; 2026&ndash;${w.year}`, pathCards) +
    (alts.length ? rail("Other paths", "Take one turn the other way", alts.reverse().join("")) : "") + oddsList(w) + readingList(w, st) +
    `<div class="acts"><button class="btn" data-a="sides">Is this the world you want?</button>${R3 ? `<button class="btn ghost" data-a="street">Back to street view</button>` : ""}<button class="btn ghost" data-a="again">Start over</button></div>`;
  railsIn($("#apath"));
  renderGrid();
  if (scroll) $("#arrive").scrollIntoView({ behavior: "smooth" });
}
const lc = t => /^[A-Z][A-Z]/.test(t) ? t : t[0].toLowerCase() + t.slice(1);
const yr = y => y < 0 ? `${-y} BC` : y;
/* every ending with the forecasters' odds, likeliest first; yours is marked */
function oddsList(w){ const ids = ORDER.slice().sort((a, b) => by[b].p - by[a].p), max = by[ids[0]].p;
  const row = id => { const x = by[id]; return `<button class="orow${id === w.id ? " me" : ""}" ${R3 ? `data-sv="${id}"` : `data-open="${id}"`}><span class="on">${esc(x.end)}${id === w.id ? ` <em class="mono">your road</em>` : ""}</span><span class="ob"><i style="width:${(x.p / max * 100).toFixed(1)}%"></i></span><span class="op">${x.pct}</span></button>` };
  const rank = ids.indexOf(w.id) + 1;
  return `<div class="allodds"><div class="rhead"><div><div class="mono">Forecasters' odds for all ${ids.length} endings</div><h3>Every path, how likely</h3></div></div>
    <p class="onote">Your road ends in the ${rank === 1 ? "likeliest" : `${rank}${["th", "st", "nd", "rd"][rank % 10 > 3 || Math.floor(rank / 10) === 1 ? 0 : rank % 10]} likeliest`} of ${ids.length} worlds.</p>
    <div class="olist">${ids.slice(0, 10).map(row).join("")}${rank > 10 ? `<div class="ogap mono">&middot;&middot;&middot;</div>${row(w.id)}` : ""}</div>${ids.length > 10 ? `<details class="omore"><summary>Show all ${ids.length}</summary><div class="olist">${ids.slice(10).map(row).join("")}</div></details>` : ""}</div>` }
function readingList(w, st){
  const seen = new Set(), item = (r, why) => { if (seen.has(r.title)) return ""; seen.add(r.title);
    return `<div class="pc ref"><div class="mono">${why}</div><div class="yr">${yr(r.year)}</div><div class="ask">${esc(r.who)}</div><div class="ans"><cite>${esc(r.title)}</cite></div>${r.note ? `<div class="ag">${esc(r.note)}</div>` : ""}</div>` };
  const cards = (w.refs || []).map(r => item(r, esc(w.end))).join("") + st.filter(s => s.d.ref).map(s => item(s.d.ref, `On ${esc(lc(s.d.miles[s.i]))}`)).join("");
  return cards ? rail("Who has written about this path", "Books, essays and films", cards) : "" }
$("#arrive").addEventListener("click", e => { const a = e.target.closest("[data-a]")?.dataset.a; if (a === "sides") $("#sides").scrollIntoView({ behavior: "smooth" }); if (a === "again") restart(); if (a === "street") openStreet(S.expect, "arrive");
  const alt = e.target.closest("[data-alt]")?.dataset.alt; if (alt){ const [idx, j] = alt.split(":").map(Number); walkFrom(idx, j) }
  const sv = e.target.closest("[data-sv]")?.dataset.sv; if (sv) openStreet(sv, "arrive");
  const op = e.target.closest("[data-open]")?.dataset.open; if (op) openWorld(op, "want") });

/* street view */
let svReturn = null;
let svId = null;
function openStreet(id, ret){ if (!R3) return; svReturn = ret; svId = id; const w = by[id]; $("#svshare").textContent = id === S.expect && J.ans.length ? "Share: I chose this" : "Share";
  const jr = $("#journey").getBoundingClientRect(), near = jr.bottom > innerHeight * .3 && jr.top < innerHeight * .7;
  const pin = () => window.scrollTo({ top: $("#journey").offsetTop, behavior: "instant" }); if (near || ret !== "arrive"){ pin(); requestAnimationFrame(pin); setTimeout(pin, 300) } else if (svReturn === "arrive" && !near) $("#journey").scrollIntoView({ behavior: "smooth" }); R3.api.street(id); $("#journey").classList.add("svmode");
  $("#svname").textContent = w.end; $("#svyear").textContent = w.year; $("#svroad").textContent = id === S.expect && J.ans.length ? `Your road: ${roadLine()}` : `${w.label} · a world on the roadmap`;
  $("#svleave").textContent = ret === "arrive" ? (id === S.expect ? "See your path" : "Back to your path") : "Leave street view";
  $("#sv").className = `sv k-${w.kind}`; $("#sv").hidden = false; Sound.arrive() }
function closeStreet(silent){ if (!R3 || $("#sv").hidden) return; R3.api.leaveStreet(); $("#sv").hidden = true; $("#journey").classList.remove("svmode");
  if (silent) return; if (svReturn === "arrive"){ arrive(true) } else $("#all").scrollIntoView({ behavior: "smooth" }) }
$("#svleave").addEventListener("click", () => closeStreet());
$("#svshare").addEventListener("click", () => shareRoad(svId));
/* a road as a link: one digit per answer. Opening it shows that road and its score, then invites you to build your own. */
const roadCode = ans => ans.map(a => a.i).join("");
function roadOf(code){ const out = []; let n = RM.root; for (const ch of String(code || "")){ const i = +ch; if (!N[n] || !N[n].a[i]) break; out.push({ k: n, i }); n = N[n].a[i].to } return N[n] ? null : { ans: out, id: n } }
function scoreOf(ans){ const st = ans.map(({ k, i }) => ({ d: decOf(k), i })), agree = st.filter(s => { const p = people(s.d); return p[s.i] >= Math.max(...p) }).length;
  const id = roadOf(roadCode(ans))?.id, w = by[id]; return { agree, n: st.length, odds: w ? Math.max(1, Math.round(1 / w.p)) : 0 } }
const scoreLine = sc => `Agreed with most people on ${sc.agree} of ${sc.n} questions · forecasters give this road 1 in ${sc.odds}`;
function shareRoad(id){ const w = by[id], mine = id === S.expect && J.ans.length && roadOf(roadCode(J.ans))?.id === id, url = mine ? `${SITE}/w/${id}/?r=${roadCode(J.ans)}` : `${SITE}/w/${id}/`;
  const sc = mine ? scoreOf(J.ans) : null;
  const text = mine ? `I chose ${w.end}, ${w.year}: what I think is most likely to happen with AI. “${w.line}” I agreed with most people on ${sc.agree} of ${sc.n} questions; forecasters give my road 1 in ${sc.odds}. What do you think happens? Build your own roadmap:` : `${w.end}, ${w.year}: one of ${ORDER.length} futures AI could leave us in. “${w.line}”`;
  if (navigator.share) return navigator.share({ title: "Path for Humanity", text, url }).catch(() => {});
  const all = `${text}\n${url}`; try { navigator.clipboard.writeText(all).then(() => toast("Link copied, ready to paste"), () => toast(url)) } catch (e){ toast(url) } }
document.addEventListener("click", e => { const b = e.target.closest("[data-share]"); if (b) shareRoad(b.dataset.share) });

/* sound + clock */
$("#mute").addEventListener("click", () => { Sound.init(); Sound.mute(!Sound.muted()); paintMute() });
function paintMute(){ $("#mute").textContent = Sound.muted() ? "Sound off" : "Sound on"; $("#mute").setAttribute("aria-pressed", String(!Sound.muted())) }
paintMute();

function start3D(){
  if (!window.R3create) return;
  let api; try { api = window.R3create($("#r3"), RM, { assets: "assets/", tier: window.PFH_TIER }) } catch (e) { console.warn("3D unavailable", e); return }
  R3 = { api, THREE: window.R3THREE }; $("#journey").classList.add("three");
  /* loading screen over the 3D view until the city's textures and models are in (never longer than 45 s) */
  const ld = document.createElement("div"); ld.className = "r3load"; ld.innerHTML = `<div class="mono">Building the city<b>0%</b></div><i><s></s></i>`; $("#journey").appendChild(ld);
  const done = () => { ld.classList.add("gone"); setTimeout(() => ld.remove(), 700) }; const cap = setTimeout(done, 45000);
  api.on("progress", p => { ld.querySelector("b").textContent = Math.round(p * 100) + "%"; ld.querySelector("s").style.width = p * 100 + "%"; if (p >= 1){ clearTimeout(cap); setTimeout(done, 400) } });
  api.on("pick", i => answer(i));
  api.on("step", () => Sound.step());
  api.on("arrived-at", () => { if (J.reveal && J.auto){ J.auto = false; J.reveal = false; renderJourney(); const n = nextDec(); if (n) Sound.fork(); return } const d = nextDec(); if (!J.reveal && d){ (d.kind === "fork" ? Sound.fork : Sound.chime)(); if ($("#jq .walking")) unlock() } });
/* reaching the fork: the same question stays put, the answers simply wake up */
function unlock(){ const o = $("#jq .opts.waiting"); if (!o) return renderJourney(); o.classList.remove("waiting"); o.querySelectorAll(".opt").forEach(b => b.disabled = false);
  const w = $("#jq .walking"); if (w){ w.classList.add("gone"); setTimeout(() => w.remove(), 450) } }
  api.on("tick", ({ year, time }) => { $("#hudclock").textContent = `${year ?? $("#svyear").textContent} · ${time}`; $("#svclock").textContent = time; Sound.mix(api.look(), api.day()) });
  api.on("end", id => { arrive(false); openStreet(id, "arrive") });
  r3Dec = null; sync3D();
}
window.addEventListener("r3ready", () => { if (!R3){ start3D(); renderJourney(); if (leafOf() && !$("#arrive").hidden) arrive(false) } });
if (window.R3create) start3D();
/* someone shared their road: show it at the top, then let the visitor build their own */
(function friendRoad(){ let code = null; try { code = new URLSearchParams(location.search).get("r") } catch (e){}
  const fr = code && roadOf(code); if (!fr || !fr.ans.length) return; const w = by[fr.id], sc = scoreOf(fr.ans);
  const line = fr.ans.map(({ k, i }) => `<span>${N[k].y} &middot; ${esc(N[k].miles[i])}</span>`).join("");
  const el = document.createElement("div"); el.className = `friend k-${w.kind}`; el.innerHTML = `<div class="fim" style="background-image:url(${img(w.id)})"></div><div class="ftx">
    <div class="mono">A shared roadmap &middot; what they think is most likely</div><h3>They chose <em>${esc(w.end)}</em>, ${w.year}.</h3><div class="score mono">${esc(scoreLine(sc))}</div>
    <div class="fline">${line}</div><div class="acts"><button class="btn" id="fbuild">Build your own roadmap</button><button class="btn ghost" data-open="${w.id}">Read about ${esc(w.end)}</button></div></div>`;
  const hero = $("#hero .in"); hero.insertBefore(el, hero.firstChild);
  el.addEventListener("click", e => { const op = e.target.closest("[data-open]")?.dataset.open; if (op) openWorld(op, "want") });
  $("#fbuild").addEventListener("click", () => $("#begin").click());
  try { history.replaceState(null, "", location.pathname + location.hash) } catch (e){} })();
$("#begin").addEventListener("click", () => { Sound.init(); paintMute(); $("#journey").scrollIntoView({ behavior: "smooth" }); if (!J.started) setTimeout(showTut, 700) });
/* a short tutorial before the first step */
function showTut(){ if (J.started) return; $("#tut").hidden = false; requestAnimationFrame(() => $("#tut").classList.add("on")); setTimeout(() => $("#tutgo").focus(), 50) }
function startWalk(){ $("#tut").classList.remove("on"); $("#tut").hidden = true; Sound.init(); paintMute(); J.started = true; store.set("started", true); renderJourney() }
$("#tutgo").addEventListener("click", startWalk);
$("#tut").addEventListener("keydown", e => { if (e.key === "Escape") startWalk() });
let tutSeen = false; new IntersectionObserver(es => { if (!tutSeen && !J.started && es[0].intersectionRatio > .6){ tutSeen = true; showTut() } }, { threshold: [.6] }).observe($("#journey"));
$("#skip").addEventListener("click", () => $("#all").scrollIntoView({ behavior: "smooth" }));
renderJourney();
