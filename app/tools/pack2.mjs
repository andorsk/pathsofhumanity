// Re-pack every model in app/assets/manifest.json: weld, simplify to a triangle budget, WebP textures capped in size,
// meshopt-compressed geometry. Sources stay in app/assets/_raw/models (not deployed); the packed glTF JSON replaces
// app/assets/models/<id>/<id>.json, so the manifest paths do not change. Rerunnable.
// Usage: node pack2.mjs [id ...]
import fs from "node:fs"; import path from "node:path";
import { NodeIO } from "@gltf-transform/core"; import { ALL_EXTENSIONS, EXTMeshoptCompression } from "@gltf-transform/extensions";
import { dedup, prune, weld, simplify, textureCompress, meshopt, resample } from "@gltf-transform/functions";
import { MeshoptSimplifier, MeshoptEncoder, MeshoptDecoder } from "meshoptimizer"; import sharp from "sharp";
const A = path.resolve(import.meta.dirname, "../assets"), RAW = path.join(A, "_raw/models");
// triangle budget per model (default 15k) and the longest texture edge
const BUDGET = { fire_hydrant: 5000, concrete_road_barrier: 4000, street_lamp_01: 9000, shrub_04: 12000, security_camera_01: 4000, metal_trash_can: 6000 };
const TEX = { modular_fire_escape: 1024, modular_urban_apartments_facade: 1024 };
BUDGET.modular_urban_apartments_facade = 70000;
// nodes to drop before packing (the facade kit's angled and corner pieces are not used)
const DROP = { modular_urban_apartments_facade: /angled|corner/ };
// models placed piece by piece from their own node frames: no meshopt quantization (it folds a dequantize transform into each node)
const NOQUANT = new Set(["modular_urban_apartments_facade"]);
await MeshoptSimplifier.ready; await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });
const man = JSON.parse(fs.readFileSync(path.join(A, "manifest.json"), "utf8")), only = process.argv.slice(2);
const tris = (doc) => doc.getRoot().listMeshes().flatMap(m => m.listPrimitives()).reduce((n, p) => n + (p.getIndices() ? p.getIndices().getCount() : p.getAttribute("POSITION").getCount()) / 3, 0);
let before = 0, after = 0;
const ALL = [...Object.entries(man.models), ...Object.entries(man.people || {}).map(([k, v]) => ["person_" + k, v])];   // people: compress only, never simplify (skinned)
for (const [id, rel] of ALL){ if (only.length && !only.includes(id)) continue;
  const out = path.join(A, rel), src = path.join(RAW, id + ".json"); fs.mkdirSync(RAW, { recursive: true });
  if (!fs.existsSync(src)) fs.copyFileSync(out, src);   // first run: keep the original as the source
  const json = JSON.parse(fs.readFileSync(src, "utf8")), resources = {};
  for (const b of json.buffers || []) if (b.uri && b.uri.startsWith("data:")){ const k = `b${Object.keys(resources).length}.bin`; resources[k] = Buffer.from(b.uri.split(",")[1], "base64"); b.uri = k }
  for (const im of json.images || []) if (im.uri && !im.uri.startsWith("data:")){ const k = im.uri; resources[k] = fs.readFileSync(fs.existsSync(path.join(RAW, id, k)) ? path.join(RAW, id, k) : path.join(path.dirname(out), k)) }
    else if (im.uri){ const k = `i${Object.keys(resources).length}`; resources[k] = Buffer.from(im.uri.split(",")[1], "base64"); im.uri = k }
  const doc = await io.readJSON({ json, resources });
  if (DROP[id]) for (const n of doc.getRoot().listNodes()) if (DROP[id].test(n.getName())){ const m = n.getMesh(); n.dispose(); if (m && !m.listParents().some(x => x.propertyType === "Node")) m.dispose() }
  const t0 = tris(doc), budget = id.startsWith("person_") ? Infinity : BUDGET[id] || 15000;
  await doc.transform(dedup(), ...(id.startsWith("person_") ? [] : [weld()]), resample(), prune());
  if (t0 > budget) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: budget / t0, error: 0.002, lockBorder: false }), prune());
  await doc.transform(textureCompress({ encoder: sharp, targetFormat: "webp", resize: [TEX[id] || 512, TEX[id] || 512], quality: 82 }), ...(NOQUANT.has(id) ? [] : [meshopt({ encoder: MeshoptEncoder, level: "medium" })]));
  const t1 = tris(doc), w = await io.writeJSON(doc, { format: "json" });
  for (const b of w.json.buffers || []) if (b.uri && w.resources[b.uri]) b.uri = "data:application/octet-stream;base64," + Buffer.from(w.resources[b.uri]).toString("base64");
  for (const im of w.json.images || []) if (im.uri && w.resources[im.uri]){ im.uri = "data:" + (im.mimeType || "image/webp") + ";base64," + Buffer.from(w.resources[im.uri]).toString("base64") }
  const s0 = fs.statSync(src).size; fs.writeFileSync(out, JSON.stringify(w.json)); const s1 = fs.statSync(out).size; before += s0; after += s1;
  // loose texture files beside the old JSON are now embedded
  console.log(id.padEnd(24), `${Math.round(t0)} -> ${Math.round(t1)} tris`, `${(s0 / 1024) | 0} -> ${(s1 / 1024) | 0} KB`) }
console.log("total", `${(before / 1048576).toFixed(1)} -> ${(after / 1048576).toFixed(1)} MB`);
