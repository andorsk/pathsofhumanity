// Local stand-in for the deployed counter: the same worker code over in-memory SQLite, on http://127.0.0.1:8836.
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { handle } from "./worker.js";
const db = new DatabaseSync(":memory:"); db.exec(readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));
const q = (sql) => sql.replace(/\?\d+/g, "?");
const stmt = (sql, a = []) => ({ bind: (...x) => stmt(sql, x), run: async () => (db.prepare(q(sql)).run(...a), { success: true }),
  all: async () => ({ results: db.prepare(q(sql)).all(...a).map(r => ({ ...r })) }), first: async () => { const r = db.prepare(q(sql)).get(...a); return r ? { ...r } : null } });
const env = { DB: { prepare: (s) => stmt(s) }, ORIGINS: "https://pathforhumanity.com" };
createServer(async (req, res) => {
  const body = await new Promise(r => { let b = ""; req.on("data", c => b += c); req.on("end", () => r(b)) });
  const out = await handle(new Request("http://127.0.0.1:8836" + req.url, { method: req.method, headers: req.headers, body: ["GET", "HEAD", "OPTIONS"].includes(req.method) ? undefined : body }), env);
  res.writeHead(out.status, Object.fromEntries(out.headers)); res.end(await out.text());
}).listen(8836, "127.0.0.1", () => console.log("votes dev on :8836"));
