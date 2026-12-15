// Checks roadmap.json: 32 leaves with all fields, 7–9 decisions per road, increasing years, positive weights, odds sum to 1.
const R = require(__dirname + "/roadmap.json");
const fail = []; const ok = (c, m) => { if (!c) fail.push(m) };
const roads = [];
(function walk(id, path){
  const n = R.nodes[id];
  if (!n){ roads.push({ leaf: id, path }); return }
  ok(n.miles.length === n.a.length, `${id}: miles/answers mismatch`);
  n.a.forEach((a, i) => { ok(a.w > 0, `${id}: weight`); walk(a.to, path.concat([[id, i]])) });
})(R.root, []);
// decisions along a road = forks + milestones whose requirement is met
function decisions(path){
  const picked = Object.fromEntries(path);
  const d = path.map(([id]) => ({ id, y: R.nodes[id].y }));
  for (const m of R.ms) if (!m.req || picked[m.req[0]] === m.req[1]) d.push({ id: m.id, y: m.y, req: m.req });
  return d.sort((a, b) => a.y - b.y);
}
const leaves = new Set(roads.map(r => r.leaf));
ok(leaves.size === 32 && roads.length === 32, `expected 32 leaves/roads, got ${leaves.size}/${roads.length}`);
let p = 0;
for (const r of roads){
  const w = R.worlds[r.leaf]; ok(w, `missing world ${r.leaf}`); if (!w) continue;
  for (const f of ["end", "kind", "label", "year", "line", "s", "look", "street", "p"]) ok(w[f] !== undefined, `${r.leaf}: ${f}`);
  ok(w.street && w.street.signs.length === 3 && w.street.props.length, `${r.leaf}: street`);
  p += w.p;
  const d = decisions(r.path);
  ok(d.length >= 7 && d.length <= 9, `${r.leaf}: ${d.length} decisions`);
  for (const x of d) if (x.req) ok(R.nodes[x.req[0]].y < x.y, `${r.leaf}: ${x.id} before its fork`);
  for (let i = 1; i < d.length; i++) ok(d[i].y >= d[i - 1].y, `${r.leaf}: years not increasing`);
  const last = d[d.length - 1].y; ok(w.year >= last, `${r.leaf}: world year ${w.year} before last decision ${last}`);
  console.log(r.leaf.padEnd(13), String(d.length).padStart(2), d.map(x => x.y).join(" "), w.pct);
}
ok(Math.abs(p - 1) < 1e-9, `odds sum ${p}`);
if (fail.length){ console.error("FAIL\n" + fail.join("\n")); process.exit(1) } else console.log("PASS", roads.length, "roads");
