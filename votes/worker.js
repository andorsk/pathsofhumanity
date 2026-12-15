// Path for Humanity vote counter: a Cloudflare Worker over D1.
// Every browser gets one answer per decision and one pick each for "where we're headed" and "the world I want".
// A browser can change its answer; the newest one counts. Nothing personal is stored: the voter id is random.
//
//   POST /v1/answer  {voter, k, i}            record a prediction at a fork or milestone (returns the fresh tally)
//   POST /v1/world   {voter, expect?, want?}  record where your road ended and the world you want
//   GET  /v1/tally                            {voters, answers: {k: [n…]}, expect: {id: n}, want: {id: n}}
import IDS from "./ids.json" with { type: "json" };

const VOTER = /^[a-z0-9]{16,40}$/;
const TALLY_TTL = 20; // seconds the public tally is cached at the edge

function cors(req, env){
  const allowed = (env.ORIGINS || "").split(",").map(s => s.trim()).filter(Boolean);
  const o = req.headers.get("Origin") || "";
  const ok = allowed.includes(o) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o);
  return ok ? { "Access-Control-Allow-Origin": o, "Access-Control-Allow-Methods": "GET,POST,OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Vary": "Origin" } : {};
}
const json = (body, status, h) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...h } });

export async function tally(db){
  const [a, w, v] = await Promise.all([
    db.prepare("SELECT k, i, COUNT(*) AS n FROM answers GROUP BY k, i").all(),
    db.prepare("SELECT 'expect' AS q, expect AS id, COUNT(*) AS n FROM worlds WHERE expect IS NOT NULL GROUP BY expect UNION ALL SELECT 'want', want, COUNT(*) FROM worlds WHERE want IS NOT NULL GROUP BY want").all(),
    db.prepare("SELECT COUNT(*) AS n FROM (SELECT voter FROM answers UNION SELECT voter FROM worlds)").first(),
  ]);
  const answers = {};
  for (const r of a.results){ const len = IDS.decisions[r.k]; if (!len) continue; (answers[r.k] = answers[r.k] || Array(len).fill(0))[r.i] = r.n }
  const out = { voters: v ? v.n : 0, answers, expect: {}, want: {} };
  for (const r of w.results) out[r.q][r.id] = r.n;
  return out;
}

export async function handle(req, env, ctx){
  const h = cors(req, env), url = new URL(req.url);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
  try {
    if (req.method === "GET" && url.pathname === "/v1/tally"){
      const cache = typeof caches !== "undefined" ? caches.default : null, key = new Request(url.origin + "/v1/tally");
      let res = cache && await cache.match(key);
      if (!res){ res = json(await tally(env.DB), 200, { "Cache-Control": `public, max-age=${TALLY_TTL}` }); if (cache && ctx) ctx.waitUntil(cache.put(key, res.clone())) }
      const body = await res.text(); return new Response(body, { status: 200, headers: { "Content-Type": "application/json", "Cache-Control": `public, max-age=${TALLY_TTL}`, ...h } });
    }
    if (req.method !== "POST") return json({ error: "not_found" }, 404, h);
    if ((req.headers.get("Content-Length") | 0) > 2000) return json({ error: "too_large" }, 413, h);
    const b = await req.json().catch(() => null);
    if (!b || typeof b.voter !== "string" || !VOTER.test(b.voter)) return json({ error: "bad_voter" }, 400, h);
    const now = Date.now();
    if (url.pathname === "/v1/answer"){
      const len = IDS.decisions[b.k];
      if (!len || !Number.isInteger(b.i) || b.i < 0 || b.i >= len) return json({ error: "bad_answer" }, 400, h);
      await env.DB.prepare("INSERT INTO answers (voter, k, i, at) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (voter, k) DO UPDATE SET i = excluded.i, at = excluded.at").bind(b.voter, b.k, b.i, now).run();
      return json({ ok: true, tally: await tally(env.DB) }, 200, h);
    }
    if (url.pathname === "/v1/world"){
      const ok = (x) => x === undefined || x === null || IDS.worlds.includes(x);
      if (!ok(b.expect) || !ok(b.want) || (b.expect == null && b.want == null)) return json({ error: "bad_world" }, 400, h);
      await env.DB.prepare("INSERT INTO worlds (voter, expect, want, at) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (voter) DO UPDATE SET expect = COALESCE(excluded.expect, worlds.expect), want = COALESCE(excluded.want, worlds.want), at = excluded.at")
        .bind(b.voter, b.expect ?? null, b.want ?? null, now).run();
      return json({ ok: true, tally: await tally(env.DB) }, 200, h);
    }
    return json({ error: "not_found" }, 404, h);
  } catch (e) {
    return json({ error: "server" }, 500, h);
  }
}

export default { fetch: handle };
