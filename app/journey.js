/* the journey: a dated roadmap. Forks change where you end up; milestones are predictions along the way. */
const N = RM.nodes;
const MSM = Object.fromEntries(RM.ms.map(m => [m.id, { ...m, a: m.a.map((l, i) => ({ l, w: m.w[i] })) }]));
const decOf = k => N[k] ? { ...N[k], kind: "fork" } : { ...MSM[k], kind: "ms" };
const under = id => N[id] ? N[id].a.flatMap(a => under(a.to)) : [id];
const ORDER = under(RM.root);
const J = { ans: store.get("ans", []), reveal: false };
function state(){ let n = RM.root; const picked = {}, done = new Set();
  for (const { k, i } of J.ans){ done.add(k); picked[k] = i; if (N[k]) n = N[k].a[i].to }
  return { n, picked, done } }
function nextDec(){ const { n, picked, done } = state(); const c = []; if (N[n]) c.push(decOf(n));
  for (const m of RM.ms) if (!done.has(m.id) && (!m.req || picked[m.req[0]] === m.req[1])) c.push(decOf(m.id));
  const lim = N[n] ? N[n].y : Infinity; return c.filter(d => d.y <= lim).sort((a, b) => a.y - b.y || (a.kind === "ms" ? -1 : 1))[0] || null }
const steps = () => J.ans.map(({ k, i }) => ({ d: decOf(k), i }));
const leafOf = () => { const { n } = state(); return !N[n] && !nextDec() ? n : null };
const shareOf = (d, i) => d.a[i].w / d.a.reduce((s, a) => s + a.w, 0);
const people = d => { const live = Votes.live && Votes.t.answers[d.id];
  const r = d.a.map((a, i) => Votes.live ? shareOf(d, i) * PRIOR + (live ? live[i] || 0 : 0) : a.w * (0.55 + hash(d.id + i))); const t = r.reduce((x, y) => x + y, 0); return r.map(v => v / t) };
const answered = d => Votes.live ? (Votes.t.answers[d.id] || []).reduce((a, b) => a + b, 0) : null;
const brief = s => { const f = (s || "").match(/[^.!?]+[.!?]+(\s|$)/g) || [s]; const out = []; let n = 0; for (const x of f){ out.push(x); if (x.trim().length > 24) n++; if (n === 2) break } return out.join("").trim() };
const xOf = y => Math.min(100, Math.max(0, (y - 2026) / 20 * 100));
const roadLine = () => steps().map(s => `${s.d.y} ${s.d.miles[s.i]}`).join(" → ");
/* the look of the worlds still possible: the 3D city and the interface both drift toward it */
const KC = { good: [127, 178, 255], mixed: [242, 196, 107], stall: [169, 180, 190], bad: [255, 107, 94] };
function lookOf(ids){ const t = ids.reduce((s, id) => s + by[id].p, 0), o = {}, c = [0, 0, 0];
  ids.forEach(id => { const w = by[id].p / t, L = { ...RM.base, ...RM.worlds[id].look }; for (const k in L) if (typeof L[k] === "number") o[k] = (o[k] || 0) + L[k] * w; KC[by[id].kind].forEach((v, i) => c[i] += v * w) });
  o.tone = c; return o }
function paintTone(ids){ const all = lookOf(ORDER).tone, c = lookOf(ids).tone, f = Math.min(1, (ORDER.length - ids.length) / (ORDER.length - 1) * 1.6);
  const m = c.map((v, i) => Math.round(238 + (v - 238) * Math.max(.25, f))); document.documentElement.style.setProperty("--tone", `rgb(${m.join(",")})`) }
const TRAITS = [["cityH", "Taller towers", "A lower skyline"], ["glass", "More glass", "Less glass"], ["brick", "Older brick streets", "Less brick"], ["green", "More trees", "Fewer trees"],
  ["vgreen", "Plants climb the walls", "Bare walls"], ["roundT", "Curved towers", "Fewer curved towers"], ["pitch", "Small houses, pitched roofs", "Fewer houses"], ["mega", "Megatowers on the horizon", "No megatowers"],
  ["uni", "Every block looks the same", "More varied blocks"], ["spire", "Spires and masts", "Fewer spires"], ["decay", "Things wear down", "Fresh paint"], ["drones", "Drones in the sky", "Fewer drones"],
  ["neon", "Neon signs", "Less neon"], ["ruin", "Ruins", "Rebuilt streets"], ["fire", "Fires", "Fires out"], ["winLit", "More lights on", "Darker windows"], ["fog", "Haze", "Clearer air"],
  ["crystal", "Strange crystal", "Less crystal"], ["snow", "Snow", "Thaw"], ["scan", "Searchlights", "No searchlights"]];
function shiftOf(before, after){ const a = lookOf(before), b = lookOf(after);
  return TRAITS.map(([k, up, down]) => [k, (b[k] || 0) - (a[k] || 0), up, down]).filter(r => Math.abs(r[1]) > .06).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1])).slice(0, 4).map(r => r[1] > 0 ? r[2] : r[3]) }
const reachAt = ans => { let n = RM.root; for (const { k, i } of ans) if (N[k]) n = N[k].a[i].to; return under(n) };
const roadOdds = () => steps().filter(s => s.d.kind === "fork").reduce((m, s) => m * shareOf(s.d, s.i), 1);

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
  const st = steps(), dots = st.map(s => `<div class="d${s.d.kind === "ms" ? " ms" : ""}" style="left:${xOf(s.d.y)}%"><span>${esc(s.d.miles[s.i])}</span></div>`).join("");
  const y = cur ? cur.y : (st.length ? st[st.length - 1].d.y : 2026);
  $("#tlbar").innerHTML = `<div class="fillt" style="width:${xOf(y)}%"></div>${dots}${cur ? `<div class="d now" style="left:${xOf(y)}%"></div>` : ""}`;
}

/* 3D */
let R3 = null, r3Dec = null;
const reachNow = () => under(state().n);
function glimpses(d){ return d.kind !== "fork" ? [] : d.a.map(a => { const ids = under(a.to), tot = ids.reduce((s, id) => s + by[id].p, 0);
  let r = 0, g = 0, b = 0; ids.forEach(id => { const h = RM.worlds[id].look.sky[1], w = by[id].p / tot; r += parseInt(h.slice(1, 3), 16) * w; g += parseInt(h.slice(3, 5), 16) * w; b += parseInt(h.slice(5, 7), 16) * w });
  return { color: new R3.THREE.Color(r / 255, g / 255, b / 255) } }) }
function sync3D(){ if (!R3) return; const d = nextDec(); R3.api.setTarget(reachNow());
  if (!J.reveal && d && r3Dec !== d.id){ r3Dec = d.id; R3.api.setNext(d, glimpses(d)) } }

function renderJourney(){
  const st = steps(), last = st[st.length - 1];
  const node = J.reveal && last ? last.d : nextDec();
  narrow(new Set(reachNow())); paintTone(reachNow());
  $("#jn").textContent = `${shown.size} of ${ORDER.length}`; $("#jn2").textContent = `${shown.size} of ${ORDER.length} worlds still possible`; $("#jo").textContent = pct(roadOdds(), 1);
  timeline(J.reveal ? null : node);
  sync3D();
  const q = $("#jq");
  if (!node){ const id = leafOf(), w = by[id];
    q.innerHTML = `<div class="qfade"><div class="mono">${w.year} &middot; The end of your roadmap</div><div class="yr">${w.year}</div><h2>Your road ends in ${esc(w.end)}.</h2>
      <div class="acts"><button class="btn" data-j="arrive">${R3 ? "Walk into it" : "See it"}</button><button class="btn ghost" data-j="restart">Start over</button></div></div>`;
    return;
  }
  const ppl = people(node), mine = J.reveal ? last.i : -1, walk = !J.reveal && R3 && R3.api.walking();
  const reached = Votes.live ? answered(node) : Math.round(14208 * st.slice(0, J.reveal ? -1 : undefined).reduce((m, s) => m * people(s.d)[s.i], 1));
  const nx = J.reveal ? nextDec() : null;
  q.innerHTML = `<div class="qfade"><div class="mono">${node.kind === "fork" ? "Fork in the road" : "Milestone"} &middot; ${Votes.live ? `${reached.toLocaleString()} answered so far` : `${reached.toLocaleString()} people reached this turn (sample)`}</div>
    <div class="yr">${node.y}</div><h2>${esc(node.ask)}</h2><p class="ctx">${esc(brief(node.ctx))}</p>
    <div class="opts${J.reveal ? " answered" : ""}">${node.a.map((a, i) => `<button class="opt${i === mine ? " me" : ""}" data-i="${i}" ${J.reveal || walk ? "disabled" : ""}>
      <div class="fill" data-w="${ppl[i] * 100}"></div><b>${esc(a.l)}</b>
      <div class="meta"><span>${pct(ppl[i], 1)} of people</span><span>Forecasters ${pct(shareOf(node, i), 1)}</span></div></button>`).join("")}</div>
    ${J.reveal ? `<p class="you">${Votes.live ? `${pct(ppl[mine], 1)} said <b>${esc(node.a[mine].l)}</b>, counting the forecasters as the first ${PRIOR} answers.` : `You and ${Math.round(reached * ppl[mine]).toLocaleString()} others said <b>${esc(node.a[mine].l)}</b> (sample).`}</p>
      ${(() => { const sh = shiftOf(reachAt(J.ans.slice(0, -1)), reachNow()); if (!sh.length && last.d.kind === "ms") return ""; return `<div class="shift"><div class="mono">${sh.length ? "Your city shifts" : "Your city holds steady"}</div>${sh.map(x => `<span>${x}</span>`).join("")}</div>` })()}
      <div class="acts"><button class="btn" data-j="next">${nx ? "On to " + nx.y : "See where your road ends"}</button>${R3 ? "" : `<button class="btn ghost" data-j="back">Change my answer</button>`}</div>`
      : walk ? `<div class="walking"><i></i>Walking to ${node.y}&hellip;</div>` : st.length && !R3 ? `<button class="link" data-j="back">Back to ${last.d.y}</button>` : ""}</div>`;
  if (J.reveal) requestAnimationFrame(() => setTimeout(() => q.querySelectorAll(".fill").forEach(f => f.style.width = f.dataset.w + "%"), 60));
}
function answer(i){ const d = nextDec(); if (!d || J.reveal || (R3 && R3.api.walking())) return; Sound.init(); J.ans.push({ k: d.id, i }); J.reveal = true; store.set("ans", J.ans); Votes.send("/v1/answer", { k: d.id, i });
  if (R3){ R3.api.choose(i); Sound.pick() } renderJourney() }
$("#jq").addEventListener("click", e => {
  const o = e.target.closest(".opt"); const j = e.target.closest("[data-j]")?.dataset.j;
  if (o && !o.disabled) return answer(+o.dataset.i);
  if (j === "next"){ J.reveal = false; renderJourney(); if (!R3) toTop(); return }
  if (j === "back"){ J.ans.pop(); J.reveal = false; store.set("ans", J.ans); renderJourney() }
  if (j === "arrive"){ if (R3) R3.api.arrive(leafOf()); else arrive(true) }
  if (j === "restart") restart();
});
function toTop(){ const r = $("#journey").getBoundingClientRect(); if (r.top < -40 || r.top > 40) $("#journey").scrollIntoView({ behavior: "smooth" }) }
function restart(ans = []){ J.ans = ans; J.reveal = false; store.set("ans", J.ans); $("#arrive").hidden = true; $("#sides").hidden = true; $("#results").hidden = true; closeStreet(true);
  S.expect = null; store.set("expect", null); if (typeof renderGrid === "function") renderGrid();
  if (R3){ R3.api.stop(); $("#r3").innerHTML = ""; R3 = null; r3Dec = null; start3D() } renderJourney(); $("#journey").scrollIntoView({ behavior: "smooth" }) }
/* take a different turn at step idx: keep the road up to there, answer it the other way, and walk on */
function walkFrom(idx, alt){ const k = J.ans[idx].k; Votes.send("/v1/answer", { k, i: alt }); restart(J.ans.slice(0, idx).concat([{ k, i: alt }])) }
const likeliest = ids => ids.slice().sort((a, b) => by[b].p - by[a].p)[0];
function arrive(scroll){
  const id = leafOf(); if (!id) return; const w = by[id];
  if (S.expect !== w.id) Votes.send("/v1/world", { expect: w.id }); S.expect = w.id; store.set("expect", w.id);
  const ended = Math.round(EXPECTB()[w.id] - (Votes.live ? PRIOR * w.p : 0)) + (Votes.live ? 0 : 1);
  $("#abg").style.backgroundImage = `url(${img(w.id)})`;
  $("#arrive").className = `arrive gut k-${w.kind}`; $("#arrive").hidden = false; $("#sides").hidden = false;
  const st = steps(), forks = st.filter(s => s.d.kind === "fork"), ms = st.filter(s => s.d.kind === "ms");
  const yes = ms.filter(s => s.i > 0).length, odd = st.reduce((m, s) => people(s.d)[s.i] < .34 ? m.concat([s]) : m, []);
  const story = `You walked ${st.length} turns from 2026 to ${w.year}. ${ms.length ? `Of ${ms.length} milestones, you expected ${yes} to arrive on time. ` : ""}${forks.length ? `At ${forks.length === 1 ? "the fork" : `${forks.length} forks`} you took <b>${forks.map(s => esc(s.d.a[s.i].l.toLowerCase())).join("</b>, then <b>")}</b>. ` : ""}${odd.length ? `You went against most people ${odd.length === 1 ? "once" : `${odd.length} times`}, most of all on ${odd[0].d.y}'s question. ` : "Most people answered the way you did. "}Forecasters give the whole road ${w.pct}, about 1 in ${Math.round(1 / w.p)}.`;
  const card = (s, n) => `<div class="pc ${s.d.kind}"><div class="mono">${s.d.kind === "fork" ? "Fork" : "Milestone"} ${n + 1}</div><div class="yr">${s.d.y}</div><div class="ask">${esc(s.d.ask)}</div><div class="ans">${esc(s.d.a[s.i].l)}</div><div class="ag">${pct(people(s.d)[s.i], 1)} of people agree</div></div>`;
  const pathCards = `<div class="pc"><div class="mono">Start</div><div class="yr">2026</div><div class="ask">Today. Thirty-two worlds are still possible.</div><div class="ans">Today</div></div>` + st.map(card).join("") +
    `<div class="pc end k-${w.kind}"><div class="mono chip">The end of your road</div><div class="yr">${w.year}</div><div class="ask">${esc(w.label)} &middot; ${ended.toLocaleString()} ${ended === 1 ? "person's road" : "people's roads"} ended here${Votes.live ? "" : " (sample)"}</div><div class="ans">${esc(w.end)}</div></div>`;
  const alts = []; J.ans.forEach(({ k, i }, idx) => { const d = decOf(k); if (d.kind !== "fork") return;
    d.a.forEach((a, j) => { if (j === i) return; const ids = under(a.to), top = by[likeliest(ids)];
      alts.push(`<div class="alt k-${top.kind}"><div class="im" style="background-image:url(${img(top.id)})"><span>${d.y} &middot; the other way</span></div><div class="tx"><div class="mono">If instead: ${esc(a.l)}</div><h4>${esc(top.end)}</h4>
        <p>${ids.length > 1 ? `The likeliest of ${ids.length} worlds down this road.` : "The only world down this road."} ${esc(brief(top.s))}</p>
        <div class="acts"><button class="btn" data-alt="${idx}:${j}">Walk this road</button>${R3 ? `<button class="btn ghost" data-sv="${top.id}">Street view</button>` : `<button class="btn ghost" data-open="${top.id}">Read it</button>`}</div></div></div>`) }) });
  $("#ain").innerHTML = `<div class="mono chip">Your roadmap ends &middot; ${w.year} &middot; ${esc(w.label)}</div><h2>${esc(w.end)}</h2><q>${esc(w.line)}</q><p>${esc(w.s)}</p>`;
  $("#apath").innerHTML = `<p class="story">${story}</p>` + rail("Your path", `${st.length} turns &middot; 2026&ndash;${w.year}`, pathCards) +
    (alts.length ? rail("Other paths", "Take one turn the other way", alts.reverse().join("")) : "") +
    `<div class="acts"><button class="btn" data-a="sides">Is this the world you want?</button>${R3 ? `<button class="btn ghost" data-a="street">Back to street view</button>` : ""}<button class="btn ghost" data-a="again">Start over</button></div>`;
  railsIn($("#apath"));
  renderGrid();
  if (scroll) $("#arrive").scrollIntoView({ behavior: "smooth" });
}
$("#arrive").addEventListener("click", e => { const a = e.target.closest("[data-a]")?.dataset.a; if (a === "sides") $("#sides").scrollIntoView({ behavior: "smooth" }); if (a === "again") restart(); if (a === "street") openStreet(S.expect, "arrive");
  const alt = e.target.closest("[data-alt]")?.dataset.alt; if (alt){ const [idx, j] = alt.split(":").map(Number); walkFrom(idx, j) }
  const sv = e.target.closest("[data-sv]")?.dataset.sv; if (sv) openStreet(sv, "arrive");
  const op = e.target.closest("[data-open]")?.dataset.open; if (op) openWorld(op, "want") });

/* street view */
let svReturn = null;
function openStreet(id, ret){ if (!R3) return; svReturn = ret; const w = by[id];
  const jr = $("#journey").getBoundingClientRect(), near = jr.bottom > innerHeight * .3 && jr.top < innerHeight * .7;
  const pin = () => window.scrollTo({ top: $("#journey").offsetTop, behavior: "instant" }); if (near || ret !== "arrive"){ pin(); requestAnimationFrame(pin); setTimeout(pin, 300) } else if (svReturn === "arrive" && !near) $("#journey").scrollIntoView({ behavior: "smooth" }); R3.api.street(id); $("#journey").classList.add("svmode");
  $("#svname").textContent = w.end; $("#svyear").textContent = w.year; $("#svroad").textContent = id === S.expect && J.ans.length ? `Your road: ${roadLine()}` : `${w.label} · a world on the roadmap`;
  $("#svleave").textContent = ret === "arrive" ? (id === S.expect ? "See your path" : "Back to your path") : "Leave street view";
  $("#sv").className = `sv k-${w.kind}`; $("#sv").hidden = false; Sound.arrive() }
function closeStreet(silent){ if (!R3 || $("#sv").hidden) return; R3.api.leaveStreet(); $("#sv").hidden = true; $("#journey").classList.remove("svmode");
  if (silent) return; if (svReturn === "arrive"){ arrive(true) } else $("#all").scrollIntoView({ behavior: "smooth" }) }
$("#svleave").addEventListener("click", () => closeStreet());

/* sound + clock */
$("#mute").addEventListener("click", () => { Sound.init(); Sound.mute(!Sound.muted()); paintMute() });
function paintMute(){ $("#mute").textContent = Sound.muted() ? "Sound off" : "Sound on"; $("#mute").setAttribute("aria-pressed", String(!Sound.muted())) }
paintMute();

function start3D(){
  if (!window.R3create) return;
  let api; try { api = window.R3create($("#r3"), RM, { assets: "assets/", tier: window.PFH_TIER }) } catch (e) { console.warn("3D unavailable", e); return }
  R3 = { api, THREE: window.R3THREE }; $("#journey").classList.add("three");
  api.on("pick", i => answer(i));
  api.on("step", () => Sound.step());
  api.on("arrived-at", () => { const d = nextDec(); if (!J.reveal && d){ (d.kind === "fork" ? Sound.fork : Sound.chime)(); if ($("#jq .walking")) renderJourney() } });
  api.on("tick", ({ year, time }) => { $("#hudclock").textContent = `${year ?? $("#svyear").textContent} · ${time}`; $("#svclock").textContent = time; Sound.mix(api.look(), api.day()) });
  api.on("end", id => { arrive(false); openStreet(id, "arrive") });
  r3Dec = null; sync3D();
}
window.addEventListener("r3ready", () => { if (!R3){ start3D(); renderJourney(); if (leafOf() && !$("#arrive").hidden) arrive(false) } });
if (window.R3create) start3D();
$("#begin").addEventListener("click", () => { Sound.init(); paintMute(); $("#journey").scrollIntoView({ behavior: "smooth" }) });
$("#skip").addEventListener("click", () => $("#all").scrollIntoView({ behavior: "smooth" }));
renderJourney();
