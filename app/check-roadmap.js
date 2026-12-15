// Checks roadmap.json (a graph of questions): every world reachable and complete, 6–10 questions on every road,
// years increasing, world year after the last question, positive weights, odds sum to 1.
const R = require(__dirname + "/roadmap.json");
const fail = []; const ok = (c, m) => { if (!c) fail.push(m) };
const W = R.worlds, reached = {}, lens = {};
let roads = 0;
for (const [id, n] of Object.entries(R.nodes)){ const q = R.q[n.q]; ok(q, `${id}: no question ${n.q}`);
  ok(q.a.length === n.to.length && q.miles.length === q.a.length, `${id}: answers mismatch`); q.a.forEach(a => ok(a.w > 0, `${id}: weight`)) }
(function walk(id, ys){
  const n = R.nodes[id];
  if (!n){ roads++; const w = W[id]; ok(w, `missing world ${id}`); if (!w) return;
    reached[id] = 1; (lens[id] = lens[id] || new Set()).add(ys.length);
    ok(ys.length >= 6 && ys.length <= 10, `${id}: ${ys.length} questions`);
    for (let i = 1; i < ys.length; i++) ok(ys[i] > ys[i - 1], `${id}: years not increasing ${ys}`);
    ok(w.year > ys[ys.length - 1], `${id}: world year ${w.year} not after ${ys[ys.length - 1]}`); return }
  n.to.forEach(t => walk(t, ys.concat([R.q[n.q].y])));
})(R.root, []);
let p = 0;
for (const [id, w] of Object.entries(W)){
  ok(reached[id], `${id}: unreachable`);
  for (const f of ["end", "kind", "label", "year", "line", "s", "look", "street", "p", "refs"]) ok(w[f] !== undefined, `${id}: ${f}`);
  ok(w.street && w.street.signs.length === 3 && w.street.props.length, `${id}: street`); ok(w.refs && w.refs.length >= 2, `${id}: refs`);
  p += w.p; console.log(id.padEnd(13), w.pct.padStart(6), [...(lens[id] || [])].join("/"), "questions");
}
ok(Math.abs(p - 1) < 1e-9, `odds sum ${p}`);
if (fail.length){ console.error("FAIL\n" + [...new Set(fail)].slice(0, 30).join("\n")); process.exit(1) } else console.log("PASS", roads, "roads,", Object.keys(W).length, "worlds,", Object.keys(R.nodes).length, "nodes");
