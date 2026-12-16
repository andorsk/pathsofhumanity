// Convert the manifest's JPG textures (ground, walls, leaves) to WebP and point the manifest at them.
// Originals move to app/assets/_raw (not deployed). Run after fetch.py / fetch_city.py. Skies stay JPG (they are drawn as the backdrop).
import fs from "node:fs"; import path from "node:path"; import sharp from "sharp";
const A = path.resolve(import.meta.dirname, "../assets"), man = JSON.parse(fs.readFileSync(path.join(A, "manifest.json"), "utf8"));
let b0 = 0, b1 = 0;
async function conv(rel, normal){ if (!rel.endsWith(".jpg")) return rel; const src = path.join(A, rel), raw = path.join(A, "_raw", rel), out = rel.replace(/\.jpg$/, ".webp");
  if (!fs.existsSync(raw)){ fs.mkdirSync(path.dirname(raw), { recursive: true }); fs.renameSync(src, raw) }
  await sharp(raw).webp({ quality: normal ? 88 : 80, effort: 6 }).toFile(path.join(A, out)); b0 += fs.statSync(raw).size; b1 += fs.statSync(path.join(A, out)).size; return out }
for (const t of Object.values(man.tex)) for (const k of Object.keys(t)) t[k] = await conv(t[k], k === "normal");
for (const w of man.walls || []) for (const k of ["map", "normal", "rough"]) if (w[k]) w[k] = await conv(w[k], k === "normal");
fs.writeFileSync(path.join(A, "manifest.json"), JSON.stringify(man, null, 1));
console.log(`textures ${(b0 / 1048576).toFixed(1)} MB jpg -> ${(b1 / 1048576).toFixed(1)} MB webp`);
