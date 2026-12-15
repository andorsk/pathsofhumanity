// Runs the worker against an in-memory SQLite that speaks the D1 API. No network, no Cloudflare account.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { handle } from "./worker.js";

function fakeD1(){
  const db = new DatabaseSync(":memory:"); db.exec(readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));
  const stmt = (sql, args = []) => ({
    bind: (...a) => stmt(sql, a),
    run: async () => { db.prepare(sql.replace(/\?\d+/g, "?")).run(...args); return { success: true } },
    all: async () => ({ results: db.prepare(sql.replace(/\?\d+/g, "?")).all(...args).map(r => ({ ...r })) }),
    first: async () => { const r = db.prepare(sql.replace(/\?\d+/g, "?")).get(...args); return r ? { ...r } : null },
  });
  return { prepare: (sql) => stmt(sql) };
}
const env = () => ({ DB: fakeD1(), ORIGINS: "https://pathforhumanity.com" });
const post = (e, path, body, origin = "https://pathforhumanity.com") => handle(new Request("https://votes.test" + path, { method: "POST", headers: { "Content-Type": "application/json", Origin: origin }, body: JSON.stringify(body) }), e);
const get = async (e) => (await handle(new Request("https://votes.test/v1/tally", { headers: { Origin: "https://pathforhumanity.com" } }), e)).json();
const V = (n) => ("voter" + n).padEnd(20, "x");

test("counts answers per decision, one per browser, newest wins", async () => {
  const e = env();
  const first = await post(e, "/v1/answer", { voter: V(1), k: "arrive", i: 1 });
  assert.equal(first.status, 200); assert.deepEqual((await first.json()).tally.answers.arrive, [0, 1, 0, 0]);  // a vote returns the fresh tally
  await post(e, "/v1/answer", { voter: V(2), k: "arrive", i: 1 });
  await post(e, "/v1/answer", { voter: V(3), k: "arrive", i: 0 });
  await post(e, "/v1/answer", { voter: V(3), k: "arrive", i: 1 });           // changes their mind
  await post(e, "/v1/answer", { voter: V(1), k: "pace", i: 0 });
  const t = await get(e);
  assert.deepEqual(t.answers.arrive, [0, 3, 0, 0]);
  assert.deepEqual(t.answers["pace"], [1, 0]);
  assert.equal(t.voters, 3);
});

test("records where roads end and the world people want", async () => {
  const e = env();
  await post(e, "/v1/world", { voter: V(1), expect: "idle" });
  await post(e, "/v1/world", { voter: V(1), want: "compressed" });           // keeps expect
  await post(e, "/v1/world", { voter: V(2), expect: "idle", want: "gardeners" });
  const t = await get(e);
  assert.deepEqual(t.expect, { idle: 2 });
  assert.deepEqual(t.want, { compressed: 1, gardeners: 1 });
});

test("rejects bad input", async () => {
  const e = env();
  for (const [p, b] of [["/v1/answer", { voter: "short", k: "arrive", i: 0 }], ["/v1/answer", { voter: V(1), k: "nope", i: 0 }],
      ["/v1/answer", { voter: V(1), k: "arrive", i: 4 }], ["/v1/answer", { voter: V(1), k: "arrive", i: 1.5 }],
      ["/v1/world", { voter: V(1), want: "atlantis" }], ["/v1/world", { voter: V(1) }]])
    assert.equal((await post(e, p, b)).status, 400, JSON.stringify(b));
  assert.equal((await get(e)).voters, 0);
});

test("CORS only for the site and local dev", async () => {
  const e = env();
  assert.equal((await post(e, "/v1/answer", { voter: V(1), k: "arrive", i: 0 })).headers.get("Access-Control-Allow-Origin"), "https://pathforhumanity.com");
  assert.equal((await post(e, "/v1/answer", { voter: V(2), k: "arrive", i: 0 }, "https://evil.example")).headers.get("Access-Control-Allow-Origin"), null);
  assert.equal((await post(e, "/v1/answer", { voter: V(3), k: "arrive", i: 0 }, "http://localhost:8822")).headers.get("Access-Control-Allow-Origin"), "http://localhost:8822");
});
