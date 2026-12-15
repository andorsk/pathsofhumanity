"""Fetch the assets for the hyper-real 3D: CC0 skies, textures and models from Poly Haven, and two rigged
humans from the three.js examples (Mixamo). Writes app/assets/{hdr,sky,tex,models,people} and manifest.json.
Sky backgrounds are downscaled to 4096x2048 JPEG in a headless browser (no image libraries needed)."""
import base64, json, pathlib, sys, urllib.request

A = pathlib.Path(__file__).parent
API = "https://api.polyhaven.com/files/"
SKIES = {"day": "kloofendal_48d_partly_cloudy_puresky", "dusk": "industrial_sunset_puresky",
         "overcast": "kloofendal_overcast_puresky", "night": "kloppenheim_02_puresky"}
TEX = {"asphalt": "asphalt_02", "paving": "brick_pavement_02", "brick": "brick_wall_09", "concrete": "concrete_wall_008", "bark": "bark_willow_02"}
MODELS = ["street_lamp_01", "painted_wooden_bench", "planter_box_01", "shrub_03", "shrub_04", "covered_car"]
PEOPLE = {"michelle": "Michelle.glb", "soldier": "Soldier.glb"}
THREE_RAW = "https://raw.githubusercontent.com/mrdoob/three.js/r160/examples/models/gltf/"

def get(url, dest):
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.exists() and dest.stat().st_size: return dest
    req = urllib.request.Request(url, headers={"User-Agent": "pfh-asset-fetch"})
    with urllib.request.urlopen(req, timeout=180) as r: dest.write_bytes(r.read())
    print("got", dest.name, dest.stat().st_size // 1024, "KB", flush=True); return dest
files = lambda aid: json.load(urllib.request.urlopen(urllib.request.Request(API + aid, headers={"User-Agent": "pfh-asset-fetch"}), timeout=60))

man = {"hdr": {}, "sky": {}, "tex": {}, "models": {}, "people": {}}
for k, aid in SKIES.items():
    f = files(aid); get(f["hdri"]["1k"]["hdr"]["url"], A / "hdr" / f"{k}.hdr"); man["hdr"][k] = f"hdr/{k}.hdr"
    get(f["tonemapped"]["url"], pathlib.Path(sys.argv[1]) / f"{k}-full.jpg" if len(sys.argv) > 1 else A / "_raw" / f"{k}-full.jpg")
for k, aid in TEX.items():
    f = files(aid); man["tex"][k] = {}
    for m, key in (("map", "Diffuse"), ("normal", "nor_gl"), ("rough", "Rough")):
        if key in f: get(f[key]["1k"]["jpg"]["url"], A / "tex" / f"{k}_{m}.jpg"); man["tex"][k][m] = f"tex/{k}_{m}.jpg"
for aid in MODELS:
    g = files(aid)["gltf"]["1k"]["gltf"]; d = A / "models" / aid
    get(g["url"], d / f"{aid}.gltf")
    for rel, inc in g["include"].items(): get(inc["url"], d / rel)
    man["models"][aid] = f"models/{aid}/{aid}.gltf"
for k, fn in PEOPLE.items():
    get(THREE_RAW + fn, A / "people" / fn); man["people"][k] = f"people/{fn}"
(A / "manifest.json").write_text(json.dumps(man, indent=1))
print("manifest written")
