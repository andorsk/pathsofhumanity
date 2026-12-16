"""Fetch the street-detail assets (all CC0 from Poly Haven) and merge them into manifest.json.
- walls: 8 facade materials (albedo, normal, roughness) for the building shader, with their real-world size in metres
- city models: hydrants, bins, utility boxes, AC units, fire escapes, barriers, cameras, a second lamp, shutters, gutters
- a leaf texture for the procedural trees, grass for planted medians and stone setts for tram beds
Model textures are downscaled (props to 512 px) so the whole set stays small. Needs Pillow (pip install pillow).
Models are then packed as self-contained glTF JSON, like pack.py does. Rerunnable: files already present are skipped.
Afterwards run tools/pack2.mjs (models) and tools/tex.mjs (textures to WebP)."""
import base64, io, json, pathlib, urllib.request
from PIL import Image

A = pathlib.Path(__file__).parent
API, INFO = "https://api.polyhaven.com/files/", "https://api.polyhaven.com/info/"
UA = {"User-Agent": "pfh-asset-fetch"}
WALLS = ["red_brick_03", "painted_brick", "plastered_wall_04", "sandstone_blocks_05", "precast_concrete_wall",
         "rectangular_facade_tiles", "concrete_tile_facade", "beige_wall_001"]
MODELS = {"fire_hydrant": 512, "metal_trash_can": 512, "utility_box_01": 512, "exterior_aircon_unit": 512,
          "modular_fire_escape": 1024, "concrete_road_barrier": 512, "security_camera_01": 256, "street_lamp_02": 512,
          "rollershutter_door": 512, "modular_metal_gutter": 256,
          # street clutter and the destruction kit
          "trashbag": 512, "old_tyre": 512, "cardboard_box_01": 512, "Barrel_01": 512, "rusted_wheel_rim_01": 512, "water_manhole_cover": 512,
          "modular_chainlink_fence": 512, "security_light": 256, "utility_box_02": 512, "concrete_road_barrier_02": 512, "dead_tree_trunk": 512,
          "modular_street_seating": 512, "wooden_crate_01": 512,
          # a modular apartment facade kit for the street-view buildings
          "modular_urban_apartments_facade": 1024}
LEAVES = "island_tree_02"
GROUND = {"grass": "leafy_grass", "setts": "cobblestone_floor_08"}   # the planted median and the tram bed

def js(url): return json.load(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60))
def raw(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=300) as r: return r.read()
def have(p): return p.exists() or (A / "_raw" / p.relative_to(A)).exists()   # packed copies live in _raw after tools/tex.mjs
def jpg(data, size, dest, q=84):
    im = Image.open(io.BytesIO(data)); im = im.convert("RGB")
    if max(im.size) > size: im = im.resize((size, size * im.size[1] // im.size[0]), Image.LANCZOS)
    dest.parent.mkdir(parents=True, exist_ok=True); im.save(dest, "JPEG", quality=q, optimize=True); print("wrote", dest.relative_to(A), dest.stat().st_size // 1024, "KB", flush=True)

man = json.loads((A / "manifest.json").read_text())
man["walls"] = []
for aid in WALLS:
    f, info = js(API + aid), js(INFO + aid); d = A / "walls"; e = {"id": aid, "m": round(info.get("dimensions", [1000])[0] / 1000, 2)}
    for m, key, size in (("map", "Diffuse", 1024), ("normal", "nor_gl", 1024), ("rough", "Rough", 512)):
        p = d / f"{aid}_{m}.jpg"
        if not have(p): jpg(raw(f[key]["1k"]["jpg"]["url"]), size, p)
        e[m] = p.relative_to(A).as_posix()
    man["walls"].append(e)

for aid, size in MODELS.items():
    g = js(API + aid)["gltf"]["1k"]["gltf"]; d = A / "models" / aid; out = d / f"{aid}.json"
    if not out.exists():
        j = json.loads(raw(g["url"]))
        for rel, inc in g["include"].items():
            p = d / rel
            if rel.endswith(".bin"): p.parent.mkdir(parents=True, exist_ok=True); p.write_bytes(raw(inc["url"]))
            elif not p.exists(): jpg(raw(inc["url"]), size, p)
        for b in j["buffers"]: b["uri"] = "data:application/octet-stream;base64," + base64.b64encode((d / b["uri"]).read_bytes()).decode()
        out.write_text(json.dumps(j, separators=(",", ":")))
        for b in d.glob("*.bin"): b.unlink()
    man["models"][aid] = out.relative_to(A).as_posix()

lf = js(API + LEAVES)["gltf"]["1k"]["gltf"]["include"]
for m, key in (("map", "leaves_diff"), ("normal", "leaves_nor_gl")):
    p = A / "tex" / f"leaves_{m}.jpg"
    if not have(p): jpg(raw(next(v["url"] for k, v in lf.items() if key in k)), 512, p)
    man["tex"]["leaves"] = man["tex"].get("leaves", {}); man["tex"]["leaves"][m] = p.relative_to(A).as_posix()

for k, aid in GROUND.items():
    f = js(API + aid); man["tex"][k] = {}
    for m, key, size in (("map", "Diffuse", 1024), ("normal", "nor_gl", 1024), ("rough", "Rough", 512)):
        if key not in f: continue
        p = A / "tex" / f"{k}_{m}.jpg"
        if not have(p): jpg(raw(f[key]["1k"]["jpg"]["url"]), size, p)
        man["tex"][k][m] = p.relative_to(A).as_posix()

(A / "manifest.json").write_text(json.dumps(man, indent=1)); print("manifest:", len(man["walls"]), "walls,", len(man["models"]), "models")
