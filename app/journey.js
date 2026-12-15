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
  narrow(new Set(reachNow()));
  $("#jn").textContent = `${shown.size} of ${ORDER.length}`; $("#jn2").textContent = `${shown.size} of ${ORDER.length} worlds still possible`; $("#jo").textContent = pct(roadOdds(), 1);
  timeline(J.reveal ? null : node);
  sync3D();
  const q = $("#jq");
  if (!node){ const id = leafOf(), w = by[id];
    q.innerHTML = `<div class="qfade"><div class="mono">${w.year} &middot; The end of your roadmap</div><div class="yr">${w.year}</div><h2>Your road ends in ${esc(w.end)}.</h2>
      <div class="acts"><button class="btn" data-j="arrive">${R3 ? "Walk into it" : "See it"}</button><button class="btn ghost" data-j="restart">Start over</button></div></div>`;
    return;
  }
  const ppl = people(node), mine = J.reveal ? last.i : -1;
  const reached = Votes.live ? answered(node) : Math.round(14208 * st.slice(0, J.reveal ? -1 : undefined).reduce((m, s) => m * people(s.d)[s.i], 1));
  const nx = J.reveal ? nextDec() : null;
  q.innerHTML = `<div class="qfade"><div class="mono">${node.kind === "fork" ? "Fork in the road" : "Milestone"} &middot; ${Votes.live ? `${reached.toLocaleString()} answered so far` : `${reached.toLocaleString()} people reached this turn (sample)`}</div>
    <div class="yr">${node.y}</div><h2>${esc(node.ask)}</h2><p class="ctx">${esc(brief(node.ctx))}</p>
    <div class="opts${J.reveal ? " answered" : ""}">${node.a.map((a, i) => `<button class="opt${i === mine ? " me" : ""}" data-i="${i}" ${J.reveal ? "disabled" : ""}>
      <div class="fill" data-w="${ppl[i] * 100}"></div><b>${esc(a.l)}</b>
      <div class="meta"><span>${pct(ppl[i], 1)} of people</span><span>Forecasters ${pct(shareOf(node, i), 1)}</span></div></button>`).join("")}</div>
    ${J.reveal ? `<p class="you">${Votes.live ? `${pct(ppl[mine], 1)} said <b>${esc(node.a[mine].l)}</b>, counting the forecasters as the first ${PRIOR} answers.` : `You and ${Math.round(reached * ppl[mine]).toLocaleString()} others said <b>${esc(node.a[mine].l)}</b> (sample).`}</p>
      <div class="acts"><button class="btn" data-j="next">${nx ? "On to " + nx.y : "See where your road ends"}</button>${R3 ? "" : `<button class="btn ghost" data-j="back">Change my answer</button>`}</div>`
      : st.length && !R3 ? `<button class="link" data-j="back">Back to ${last.d.y}</button>` : ""}</div>`;
  if (J.reveal) requestAnimationFrame(() => setTimeout(() => q.querySelectorAll(".fill").forEach(f => f.style.width = f.dataset.w + "%"), 60));
}
function answer(i){ const d = nextDec(); if (!d || J.reveal) return; J.ans.push({ k: d.id, i }); J.reveal = true; store.set("ans", J.ans); Votes.send("/v1/answer", { k: d.id, i });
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
function restart(){ J.ans = []; J.reveal = false; store.set("ans", []); $("#arrive").hidden = true; closeStreet(true);
  if (R3){ R3.api.stop(); $("#r3").innerHTML = ""; R3 = null; r3Dec = null; start3D() } renderJourney(); $("#journey").scrollIntoView({ behavior: "smooth" }) }
function arrive(scroll){
  const id = leafOf(); if (!id) return; const w = by[id];
  if (S.expect !== w.id) Votes.send("/v1/world", { expect: w.id }); S.expect = w.id; store.set("expect", w.id);
  const ended = Math.round(EXPECTB()[w.id] - (Votes.live ? PRIOR * w.p : 0)) + (Votes.live ? 0 : 1);
  $("#abg").style.backgroundImage = `url(${img(w.id)})`;
  $("#arrive").className = `arrive gut k-${w.kind}`; $("#arrive").hidden = false; $("#sides").hidden = false;
  $("#ain").innerHTML = `<div class="mono chip">Your roadmap ends &middot; ${w.year} &middot; ${esc(w.label)}</div><h2>${esc(w.end)}</h2><q>${esc(w.line)}</q><p>${esc(w.s)}</p>
    <ol class="rm"><li><i>2026</i><b>Today</b></li>${steps().map(s => `<li class="${s.d.kind}"><i>${s.d.y}</i><b>${esc(s.d.miles[s.i])}</b></li>`).join("")}<li class="end"><i>${w.year}</i><b>${esc(w.end)}</b></li></ol>
    <div class="odds"><div><span class="mono">Forecasters' odds of this road</span><b>${w.pct} &middot; 1 in ${Math.round(1 / w.p)}</b></div><div><span class="mono">Roads that ended here</span><b>${ended.toLocaleString()} ${ended === 1 ? "person" : "people"}${Votes.live ? "" : " (sample)"}</b></div></div>
    <div class="acts"><button class="btn" data-a="sides">Is this the world you want?</button>${R3 ? `<button class="btn ghost" data-a="street">Back to street view</button>` : ""}<button class="btn ghost" data-a="again">Walk a different road</button></div>`;
  renderGrid();
  if (scroll) $("#arrive").scrollIntoView({ behavior: "smooth" });
}
$("#ain").addEventListener("click", e => { const a = e.target.closest("[data-a]")?.dataset.a; if (a === "sides") $("#sides").scrollIntoView({ behavior: "smooth" }); if (a === "again") restart(); if (a === "street") openStreet(S.expect, "arrive") });

/* street view */
let svReturn = null;
function openStreet(id, ret){ if (!R3) return; svReturn = ret; const w = by[id];
  const pin = () => window.scrollTo({ top: $("#journey").offsetTop, behavior: "instant" }); pin(); requestAnimationFrame(pin); setTimeout(pin, 300); R3.api.street(id); $("#journey").classList.add("svmode");
  $("#svname").textContent = w.end; $("#svyear").textContent = w.year; $("#svroad").textContent = id === S.expect && J.ans.length ? `Your road: ${roadLine()}` : `${w.label} · a world on the roadmap`;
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
  api.on("arrived-at", () => { const d = nextDec(); if (!J.reveal && d) (d.kind === "fork" ? Sound.fork : Sound.chime)() });
  api.on("tick", ({ year, time }) => { $("#hudclock").textContent = `${year ?? $("#svyear").textContent} · ${time}`; $("#svclock").textContent = time; Sound.mix(api.look(), api.day()) });
  api.on("end", id => { arrive(false); openStreet(id, "arrive") });
  r3Dec = null; sync3D();
}
window.addEventListener("r3ready", () => { if (!R3){ start3D(); renderJourney() } });
if (window.R3create) start3D();
$("#begin").addEventListener("click", () => { Sound.init(); paintMute(); $("#journey").scrollIntoView({ behavior: "smooth" }) });
$("#skip").addEventListener("click", () => $("#all").scrollIntoView({ behavior: "smooth" }));
renderJourney();
