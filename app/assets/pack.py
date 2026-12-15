"""Repackage models as self-contained glTF JSON (buffers embedded as base64 data URIs; textures stay as JPEG files).
glTF is a JSON format, so these serve as application/json wherever .gltf/.glb/.bin are not served."""
import base64, json, pathlib, struct
A = pathlib.Path(__file__).parent
man = json.loads((A / "manifest.json").read_text())
def from_gltf(p):
    j = json.loads(p.read_text())
    for b in j["buffers"]:
        if not b["uri"].startswith("data:"): b["uri"] = "data:application/octet-stream;base64," + base64.b64encode((p.parent / b["uri"]).read_bytes()).decode()
    return j
def from_glb(p):
    d = p.read_bytes(); jl = struct.unpack("<I", d[12:16])[0]; j = json.loads(d[20:20 + jl]); o = 20 + jl
    bl = struct.unpack("<I", d[o:o + 4])[0]; binc = d[o + 8:o + 8 + bl]
    j["buffers"][0]["uri"] = "data:application/octet-stream;base64," + base64.b64encode(binc).decode(); return j
for k, rel in list(man["models"].items()):
    src = A / rel.replace(".json", ".gltf"); out = src.with_suffix(".json"); out.write_text(json.dumps(from_gltf(src), separators=(",", ":"))); man["models"][k] = out.relative_to(A).as_posix()
for k, rel in list(man["people"].items()):
    src = A / rel.replace(".json", ".glb"); out = src.with_suffix(".json"); out.write_text(json.dumps(from_glb(src), separators=(",", ":"))); man["people"][k] = out.relative_to(A).as_posix()
man.pop("hdr", None)
(A / "manifest.json").write_text(json.dumps(man, indent=1)); print(json.dumps(man["models"]), json.dumps(man["people"]))
