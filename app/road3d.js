// The road through time, in 3D. A walker follows the road from 2026; milestones are arches with two lanes,
// forks split the road into branches you pick. The land around is a blend of the worlds still possible.
// At the end, street view: eye level, 360° look, arrows to move between spots.
import * as THREE from "three";
import { RGBELoader } from "three/addons/loaders/RGBELoader.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

const YS = 34;                       // metres of road per year
const zOf = (y) => -(y - 2026) * YS;
const yearOf = (z) => 2026 - z / YS;
const rnd = (s) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) };
const lerp = (a, b, t) => a + (b - a) * t;
const C = (h) => new THREE.Color(h);
const NUM = ["sunY", "sun", "stars", "aurora", "cloud", "rain", "snow", "fog", "fire", "cityH", "dens", "winLit", "neon", "drones", "scan", "ar", "green",
  "grid", "space", "glitch", "monolith", "depart", "mind", "ruin", "round", "crystal", "sync", "split", "bars",
  "glass", "brick", "roundT", "pitch", "vgreen", "uni", "spire", "decay", "mega", "pace", "wall"];

function canvasTex(w, h, draw){ const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"); draw(x, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData = { c, x }; return t }
function label(text, { w = 512, h = 128, bg = "rgba(8,10,14,.82)", fg = "#eef1f4", size = 46, font = "600 {s}px Overpass, system-ui, sans-serif", border = "rgba(255,255,255,.35)", accent } = {}){
  return canvasTex(w, h, (x) => { x.fillStyle = bg; const r = 18; x.beginPath(); x.roundRect(3, 3, w - 6, h - 6, r); x.fill(); x.strokeStyle = border; x.lineWidth = 3; x.stroke();
    if (accent){ x.fillStyle = accent; x.beginPath(); x.roundRect(3, 3, 14, h - 6, [r, 0, 0, r]); x.fill() }
    x.fillStyle = fg; let s = size; x.font = font.replace("{s}", s); const lines = wrap(x, text, w - 60);
    while (lines.length * s * 1.15 > h - 24 && s > 18){ s -= 2; x.font = font.replace("{s}", s); lines.splice(0, lines.length, ...wrap(x, text, w - 60)) }
    x.textAlign = "center"; x.textBaseline = "middle"; const top = h / 2 - (lines.length - 1) * s * 1.15 / 2;
    lines.forEach((l, i) => x.fillText(l, w / 2 + (accent ? 6 : 0), top + i * s * 1.15)) });
}
function wrap(x, text, max){ const words = String(text).split(" "); const out = []; let cur = "";
  for (const w of words){ const t = cur ? cur + " " + w : w; if (x.measureText(t).width > max && cur){ out.push(cur); cur = w } else cur = t } if (cur) out.push(cur); return out }

const CLOTHES = ["#2E4A7A", "#7A2E3A", "#3E6B4F", "#C8A24A", "#5B5F66", "#E8E2D4", "#2A2A2E", "#8A5A9A", "#C66A3A", "#3A7A8A"];
const SKINS = ["#F1C9A5", "#D9A066", "#A8714A", "#6B4429", "#E8B98F"], HAIR = ["#1E1510", "#3B2416", "#8A6236", "#C9B08A", "#2A2A2A", "#B5552A"];
function human(o = {}){
  const g = new THREE.Group(), M = (c, e) => new THREE.MeshStandardMaterial({ color: c, roughness: .75, ...(e || {}) });
  const mt = M(o.top || CLOTHES[0], o.glow), mb = M(o.bottom || "#2A2D33", o.glow), ms = M(o.skin || SKINS[0], o.glow);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(.2, .42, 4, 10), mt); torso.position.y = 1.18; torso.scale.set(1.15, 1, .72); g.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.15, 16, 12), ms); head.position.y = 1.7; g.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(.158, 14, 8, 0, Math.PI * 2, 0, Math.PI * .5), M(o.hair || HAIR[0], o.glow)); hair.position.y = 1.72; hair.rotation.x = -.25; g.add(hair);
  const limb = (r, l, m, x, y) => { const piv = new THREE.Group(); piv.position.set(x, y, 0); const p = new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 3, 8), m); p.position.y = -l / 2 - r; piv.add(p); g.add(piv); return piv };
  const legs = [limb(.085, .6, mb, -.1, .86), limb(.085, .6, mb, .1, .86)];
  const arms = [limb(.058, .48, mt, -.3, 1.44), limb(.058, .48, mt, .3, 1.44)];
  g.scale.setScalar(o.h || 1); g.userData.rig = { legs, arms, torso, head }; return g;
}
function animHuman(g, ph, amt){ const r = g.userData.rig, k = Math.sin(ph) * .55 * amt;
  r.legs[0].rotation.x = k; r.legs[1].rotation.x = -k; r.arms[0].rotation.x = -k * .8; r.arms[1].rotation.x = k * .8; r.torso.position.y = 1.18 + Math.abs(Math.cos(ph)) * .035 * amt }
const randHuman = (i) => human({ top: CLOTHES[Math.floor(rnd(i + 11) * CLOTHES.length)], bottom: ["#2A2D33", "#3B4A63", "#5A4A3A", "#1E1E22"][Math.floor(rnd(i + 12) * 4)],
  skin: SKINS[Math.floor(rnd(i + 13) * SKINS.length)], hair: HAIR[Math.floor(rnd(i + 14) * HAIR.length)], h: .92 + rnd(i + 15) * .16 });
const trunkGeo = new THREE.CylinderGeometry(.14, .2, 2.2, 7); trunkGeo.translate(0, 1.1, 0);
const leafGeo = new THREE.IcosahedronGeometry(1.25, 1); leafGeo.translate(0, 3, 0);
const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5a4030, roughness: 1 });
const leafMat = new THREE.MeshStandardMaterial({ color: 0x4c8a4a, roughness: .9, flatShading: true });
function tree(i){ const g = new THREE.Group(); g.add(new THREE.Mesh(trunkGeo, trunkMat)); const l = new THREE.Mesh(leafGeo, leafMat); l.scale.set(1 + rnd(i) * .4, .9 + rnd(i + 1) * .6, 1 + rnd(i + 2) * .4); g.add(l); return g }

const MEMO = new Map(); const memo = (k, f) => { if (!MEMO.has(k)) MEMO.set(k, f().catch(e => { MEMO.delete(k); throw e })); return MEMO.get(k) };
export function create(el, data, opts = {}){
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(1.5, devicePixelRatio || 1));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  el.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  let TREES = null, KIT = null; const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, alphaTest: .42, side: THREE.DoubleSide, roughness: .78 });
  const camera = new THREE.PerspectiveCamera(62, 1, .1, 900);
  const fog = new THREE.FogExp2(0x9db4c8, .006); scene.fog = fog;
  const hemi = new THREE.HemisphereLight(0xcfe3ff, 0x3a3226, 1.1); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffe2a8, 1.6); sun.position.set(-40, 80, -60); scene.add(sun); scene.add(sun.target);
  // Quality tiers: 2 = desktop GPU (ambient occlusion, bloom, 2K shadows), 1 = phones (bloom, 1K shadows), 0 = software / weak GPUs.
  const glc = renderer.getContext(), dbgi = glc.getExtension("WEBGL_debug_renderer_info");
  const gpu = dbgi ? String(glc.getParameter(dbgi.UNMASKED_RENDERER_WEBGL)) : "";
  let tier = opts.tier ?? (/SwiftShader|llvmpipe|software/i.test(gpu) ? 0 : /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) ? 1 : 2);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  sun.shadow.camera.left = -70; sun.shadow.camera.right = 70; sun.shadow.camera.top = 70; sun.shadow.camera.bottom = -70; sun.shadow.camera.near = 1; sun.shadow.camera.far = 400;
  sun.shadow.bias = -.0004; sun.shadow.normalBias = .5;
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: tier >= 1 ? 4 : 0 })); composer.addPass(new RenderPass(scene, camera));
  const gtao = new GTAOPass(scene, camera, 640, 360); gtao.output = GTAOPass.OUTPUT.Default; gtao.blendIntensity = .85; gtao.updateGtaoMaterial({ radius: .9, distanceExponent: 1.4, thickness: 1.2, scale: 1, samples: 12 }); gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 }); composer.addPass(gtao);
  // AO depth must skip cut-out leaf cards and see-through things, or their full quads leave grey squares around tree crowns against the sky
  gtao.overrideVisibility = function(){ const c = this._visibilityCache; this.scene.traverse(o => { c.set(o, o.visible); const m = o.material;
    if (o.isPoints || o.isLine || o.isSprite || (m && !Array.isArray(m) && (m === leafMat || m.transparent || m.alphaTest > 0))) o.visible = false }) };
  const bloom = new UnrealBloomPass(new THREE.Vector2(640, 360), .32, .45, 1.05); composer.addPass(bloom);
  const grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uVig: { value: .42 }, uGrain: { value: .014 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uVig, uGrain; varying vec2 vUv;
      void main(){ vec4 c = texture2D(tDiffuse, vUv); vec2 d = vUv - 0.5; c.rgb *= 1.0 - uVig * dot(d, d) * 1.7;
        float n = fract(sin(dot(vUv * (uTime + 1.0), vec2(12.9898, 78.233))) * 43758.5453); c.rgb += (n - 0.5) * uGrain; gl_FragColor = c; }` });
  composer.addPass(grade); composer.addPass(new OutputPass());
  // per-world colour grade in display space: saturation, contrast, and cool shadows / warm highlights
  const look = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uSat: { value: 1 }, uCon: { value: 1.06 }, uShadow: { value: new THREE.Color(.02, .03, .05) }, uHigh: { value: new THREE.Color(1.02, 1.0, .97) } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D tDiffuse; uniform float uSat, uCon; uniform vec3 uShadow, uHigh; varying vec2 vUv;
      void main(){ vec4 c = texture2D(tDiffuse, vUv); float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
        c.rgb = mix(vec3(l), c.rgb, uSat); c.rgb = (c.rgb - 0.5) * uCon + 0.5;
        c.rgb = c.rgb * mix(vec3(1.0), uHigh, smoothstep(0.35, 1.0, l)) + uShadow * (1.0 - smoothstep(0.0, 0.45, l)); gl_FragColor = vec4(clamp(c.rgb, 0.0, 1.0), c.a); }` });
  composer.addPass(look);
  function applyTier(){ gtao.enabled = tier >= 2; look.enabled = tier >= 1; try { facadeU.uIM.value = tier >= 1 || opts.interiors ? 1 : 0 } catch (e){} bloom.enabled = tier >= 1; grade.enabled = tier >= 1;
    sun.castShadow = tier >= 1; const ms = tier >= 2 ? 2048 : 1024; if (sun.shadow.mapSize.x !== ms){ sun.shadow.mapSize.set(ms, ms); if (sun.shadow.map){ sun.shadow.map.dispose(); sun.shadow.map = null } } }
  applyTier();

  // ---------- look state: current eases to target ----------
  const W = data.worlds, BASE = data.base;
  const full = (id) => Object.assign({}, BASE, W[id].look);
  const L = { sky: [C(BASE.sky[0]), C(BASE.sky[1]), C(BASE.sky[2])], winC: C(BASE.winC), sunC: C(BASE.sunC), facT: C(BASE.facT || "#FFFFFF") }; NUM.forEach(k => L[k] = BASE[k]);
  let T = null;
  function blend(ids){
    const tot = ids.reduce((s, id) => s + W[id].p, 0); const t = { sky: [new THREE.Color(0, 0, 0), new THREE.Color(0, 0, 0), new THREE.Color(0, 0, 0)], winC: new THREE.Color(0, 0, 0), sunC: new THREE.Color(0, 0, 0), facT: new THREE.Color(0, 0, 0) };
    NUM.forEach(k => t[k] = 0);
    for (const id of ids){ const f = full(id), w = W[id].p / tot;
      NUM.forEach(k => t[k] += (f[k] || 0) * w); f.sky.forEach((h, i) => t.sky[i].add(C(h).multiplyScalar(w))); t.winC.add(C(f.winC).multiplyScalar(w)); t.sunC.add(C(f.sunC).multiplyScalar(w)); t.facT.add(C(f.facT || "#FFFFFF").multiplyScalar(w)) }
    if (ids.length > 3){ const g = new THREE.Color(.55, .6, .66); t.sky.forEach(c => c.lerp(g, .25)) } // many futures: muted
    return t;
  }
  function stepLook(dt){ if (!T) return; const a = 1 - Math.exp(-dt * 1.4);
    NUM.forEach(k => L[k] = lerp(L[k], T[k], a)); L.sky.forEach((c, i) => c.lerp(T.sky[i], a)); L.winC.lerp(T.winC, a); L.sunC.lerp(T.sunC, a); L.facT.lerp(T.facT, a) }

  // ---------- time of day: 60x from 07:00 ----------
  const clock0 = performance.now(); const START_MIN = 9 * 60;
  let tOff = 0; const simMinutes = () => START_MIN + tOff + (performance.now() - clock0) / 1000;
  const hhmmss = () => { const m = simMinutes(); const h = Math.floor(m / 60) % 24, mi = Math.floor(m) % 60, s = Math.floor((m % 1) * 60); return [h, mi, s].map(v => String(v).padStart(2, "0")).join(":") };
  const dayness = () => { const h = (simMinutes() / 60) % 24; return Math.max(0, Math.min(1, Math.sin((h - 6) / 12 * Math.PI) * 1.6 + .15)) };

  // ---------- sky dome ----------
  const skyU = { a: { value: C("#4F7FC4") }, b: { value: C("#9DC1EA") }, c: { value: C("#EFDCC0") }, sunDir: { value: new THREE.Vector3(0, .3, -1).normalize() },
    sunC: { value: C("#FFE2A8") }, sunI: { value: .7 }, stars: { value: 0 }, aurora: { value: 0 }, time: { value: 0 }, night: { value: 0 },
    tSkyA: { value: null }, tSkyB: { value: null }, uSkyMix: { value: 0 }, uHasSky: { value: 0 }, uTint: { value: new THREE.Color(1, 1, 1) } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `uniform vec3 a,b,c,sunC; uniform vec3 sunDir; uniform float sunI,stars,aurora,time,night; varying vec3 vP;
      uniform sampler2D tSkyA, tSkyB; uniform float uSkyMix, uHasSky; uniform vec3 uTint;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164))) * 43758.5453); }
      void main(){ float y = vP.y; vec3 col = y > .25 ? mix(b, a, smoothstep(.25, .9, y)) : mix(c, b, smoothstep(-.05, .25, y));
        col *= mix(1., .18, night);
        float d = max(dot(vP, sunDir), 0.); col += sunC * (pow(d, 600.) * 2. + pow(d, 12.) * .25) * sunI * (1. - night * .8) * (1. - uHasSky);
        if (uHasSky > 0.5){ vec2 suv = vec2(atan(vP.z, vP.x) / 6.2831853 + 0.5, asin(clamp(max(vP.y, 0.03), -1.0, 1.0)) / 3.14159265 + 0.5);
          vec3 img = mix(texture2D(tSkyA, suv).rgb, texture2D(tSkyB, suv).rgb, uSkyMix); col = img * mix(vec3(1.0), uTint, 0.45); }
        vec3 q = floor(vP * 420.); float s = step(.9965, h(q)) * smoothstep(.0, .3, y); col += vec3(s) * clamp(stars + night * .8, 0., 1.);
        float au = sin(vP.x * 9. + time * .3) * sin(vP.z * 7. - time * .2); col += vec3(.2,.9,.6) * smoothstep(.3,.9,au) * smoothstep(.15,.55,y) * aurora * .5;
        gl_FragColor = vec4(col, 1.); }` }));
  sky.renderOrder = -1; sky.layers.set(1); scene.add(sky);
  // The sky lives on its own layer and is baked into a cube map used as the background, so screen-space passes never see it.
  const skyRT = new THREE.WebGLCubeRenderTarget(tier >= 2 ? 1024 : 512, { type: THREE.HalfFloatType }); const skyCam = new THREE.CubeCamera(1, 3000, skyRT); skyCam.layers.set(1); scene.add(skyCam);
  scene.background = skyRT.texture; let skyT = 9;
  function bakeSky(dt){ skyT += dt; if (skyT < .25) return; skyT = 0; skyCam.position.copy(camera.position); const bg = scene.background, f = scene.fog; scene.background = null; scene.fog = null; skyCam.update(renderer, scene); scene.background = bg; scene.fog = f }

  // ---------- ground ----------
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1700, 1700), new THREE.MeshStandardMaterial({ color: 0x2b2f2a, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -.02; ground.receiveShadow = true; scene.add(ground);

  // ---------- road geometry (polyline of {x,z}) ----------
  const roadMat = new THREE.MeshStandardMaterial({ color: 0x24272c, roughness: .85 });
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xf2efe6 });
  const walkMat = new THREE.MeshStandardMaterial({ color: 0x8b8f95, roughness: .95 });
  const world = new THREE.Group(); scene.add(world);           // the road and its furniture
  const env = new THREE.Group(); scene.add(env);               // buildings, trees, drones…
  let pts = [{ x: 0, z: 30 }, { x: 0, z: zOf(2026) }];         // walked road
  function roadXAt(z){ for (let i = 1; i < pts.length; i++){ const a = pts[i - 1], b = pts[i]; if (z <= a.z && z >= b.z){ const t = (a.z - z) / (a.z - b.z || 1); return lerp(a.x, b.x, t) } } return pts[pts.length - 1].x }
  function ribbon(path, width, mat, y = 0){ // path: array of Vector2(x,z)
    const pos = [], idx = [], uv = []; let dist = 0; for (let i = 0; i < path.length; i++){ const p = path[i], q = path[Math.min(i + 1, path.length - 1)], o = path[Math.max(i - 1, 0)];
      const dx = q.x - o.x, dz = q.y - o.y, l = Math.hypot(dx, dz) || 1, nx = -dz / l * width / 2, nz = dx / l * width / 2;
      if (i) dist += Math.hypot(p.x - path[i - 1].x, p.y - path[i - 1].y);
      pos.push(p.x + nx, y, p.y + nz, p.x - nx, y, p.y - nz); uv.push(0, dist / 4, width / 4, dist / 4); if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i) }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m;
  }
  function segment(x0, z0, x1, z1, steps = 24){ const out = []; for (let i = 0; i <= steps; i++){ const t = i / steps, s = t * t * (3 - 2 * t); out.push(new THREE.Vector2(lerp(x0, x1, s), lerp(z0, z1, t))) } return out }
  function lay(path, opts = {}){ const g = new THREE.Group(); g.add(ribbon(path, opts.w || 6, opts.mat || roadMat, .01));
    const dash = []; for (let i = 0; i < path.length - 1; i += 2) dash.push(path[i], path[i + 1]);
    for (let i = 0; i < dash.length; i += 2){ const m = ribbon([dash[i], dash[i + 1]], .18, lineMat, .02); g.add(m) }
    const off = (opts.w || 6) / 2 + 1.2; for (const sd of [-1, 1]) g.add(ribbon(path.map(v => new THREE.Vector2(v.x + sd * off, v.y)), 2.4, walkMat, .1));
    world.add(g); return g }

  // ---------- year posts with live clocks ----------
  const posts = [];
  function yearPost(y){
    const z = zOf(y), x = roadXAt(z) + 5.2;
    const g = new THREE.Group(); g.position.set(x, 0, z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.08, .1, 3.4, 8), new THREE.MeshStandardMaterial({ color: 0x1a1d22, metalness: .6, roughness: .4 })); pole.position.y = 1.7; g.add(pole);
    const tex = canvasTex(256, 320, () => {}); const face = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.875), new THREE.MeshBasicMaterial({ map: tex, transparent: true, fog: false }));
    face.position.set(0, 3.8, 0); face.rotation.y = -.35; g.add(face);
    world.add(g); const p = { y, tex, g }; drawPost(p); posts.push(p); return p;
  }
  function drawPost(p){ const { x } = p.tex.userData, w = 256, h = 320; x.clearRect(0, 0, w, h);
    x.fillStyle = "rgba(8,10,14,.9)"; x.beginPath(); x.roundRect(4, 4, w - 8, h - 8, 22); x.fill(); x.strokeStyle = "rgba(255,255,255,.4)"; x.lineWidth = 3; x.stroke();
    x.fillStyle = "#eef1f4"; x.textAlign = "center"; x.font = "400 64px 'Instrument Serif', Georgia, serif"; x.fillText(p.y, w / 2, 70);
    const m = simMinutes(), cx = w / 2, cy = 190, r = 86; x.strokeStyle = "rgba(255,255,255,.7)"; x.lineWidth = 3; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.stroke();
    for (let i = 0; i < 12; i++){ const a = i / 12 * Math.PI * 2; x.beginPath(); x.moveTo(cx + Math.sin(a) * (r - 12), cy - Math.cos(a) * (r - 12)); x.lineTo(cx + Math.sin(a) * (r - 4), cy - Math.cos(a) * (r - 4)); x.stroke() }
    const hand = (a, l, wd, c) => { x.strokeStyle = c; x.lineWidth = wd; x.lineCap = "round"; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.sin(a) * l, cy - Math.cos(a) * l); x.stroke() };
    hand(((m / 60) % 12) / 12 * Math.PI * 2, 48, 6, "#eef1f4"); hand((m % 60) / 60 * Math.PI * 2, 70, 4, "#eef1f4"); hand(((m * 60) % 60) / 60 * Math.PI * 2, 76, 2, "#FF6B5E");
    x.font = "600 22px 'Overpass Mono', monospace"; x.fillStyle = "#aab3bd"; x.fillText(hhmmss(), w / 2, 302); p.tex.needsUpdate = true }

  // ---------- decisions in the road ----------
  const pickables = []; let pending = null; const handlers = {};
  const emit = (ev, ...a) => (handlers[ev] || []).forEach(f => f(...a));
  function clearPending(){ if (!pending) return; pending.objs.forEach(o => { o.userData.fade = 1 }); pickables.length = 0; pending = null }
  // A milestone: an arch across the road with two lanes.
  function arch(dec){
    const z = zOf(dec.y), x = roadXAt(z), g = new THREE.Group(); g.position.set(x, 0, z);
    const m = new THREE.MeshStandardMaterial({ color: 0xdfe4ea, roughness: .4, metalness: .3, emissive: 0x223344, emissiveIntensity: .3 });
    for (const s of [-1, 1]){ const p = new THREE.Mesh(new THREE.BoxGeometry(.35, 7, .35), m); p.position.set(s * 4.2, 3.5, 0); g.add(p) }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(8.8, .35, .35), m); beam.position.y = 7; g.add(beam);
    const q = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 2.1), new THREE.MeshBasicMaterial({ fog: false, toneMapped: false, map: label(`${dec.y} · ${dec.ask}`, { w: 1024, h: 256, size: 44 }), transparent: true }));
    q.position.set(0, 8.4, .2); g.add(q);
    const objs = [g];
    dec.a.forEach((a, i) => { const s = dec.a.length === 2 ? (i ? 1 : -1) : (i - (dec.a.length - 1) / 2) * 1.2;
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.1), new THREE.MeshBasicMaterial({ fog: false, toneMapped: false, map: label(a.l, { w: 512, h: 156, size: 54, accent: i ? "#7FB2FF" : "#A9B4BE" }), transparent: true }));
      sign.position.set(s * 2, 3.2, .3); sign.userData = { pick: i }; g.add(sign); pickables.push(sign);
      const lane = ribbon([new THREE.Vector2(s * 1.6, 4), new THREE.Vector2(s * 1.6, -6)], 2.6, new THREE.MeshBasicMaterial({ color: i ? 0x7FB2FF : 0xA9B4BE, transparent: true, opacity: .16 }), .03);
      lane.userData = { pick: i }; g.add(lane); pickables.push(lane) });
    world.add(g); pending = { dec, objs, kind: "ms", g, z, x };
  }
  // A fork: the road splits into branches, each with a sign and a glimpse of where it leads.
  const forkZs = [];
  function fork(dec, glimpses){
    const z = zOf(dec.y); forkZs.push(z); if (forkZs.length > 16) forkZs.shift(); const x = roadXAt(z), n = dec.a.length, spread = 7.5, len = 26;
    const objs = [];
    dec.a.forEach((a, i) => { const off = (i - (n - 1) / 2) * spread * (n > 2 ? 1 : 1.4);
      const path = segment(x, z, x + off, z - len, 20); const g = lay(path, { w: 4.6 }); objs.push(g);
      const tip = new THREE.Vector3(x + off, 0, z - len);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.3), new THREE.MeshBasicMaterial({ fog: false, toneMapped: false, map: label(a.l, { w: 560, h: 166, size: 52, accent: "#" + glimpses[i].color.getHexString() }), transparent: true }));
      sign.position.set(x + off * .55, 2.6, z - len * .45); sign.userData = { pick: i }; world.add(sign); objs.push(sign); pickables.push(sign);
      const glow = new THREE.Mesh(new THREE.CylinderGeometry(.6, 2.4, 40, 16, 1, true), new THREE.MeshBasicMaterial({ color: glimpses[i].color, transparent: true, opacity: .22, side: THREE.DoubleSide, depthWrite: false, fog: false }));
      glow.position.set(tip.x * 1.6 - x * .6, 20, tip.z - 60); world.add(glow); objs.push(glow);
      g.children.forEach(c => { c.userData.pick = i; pickables.push(c) });
      g.userData.path = path });
    pending = { dec, objs, kind: "fork", z, x };
  }

  // ---------- environment: instanced city, trees, drones, particles ----------
  const NB = 520, BAND = 420;
  const winTex = canvasTex(64, 128, (x, w, h) => { x.fillStyle = "#000"; x.fillRect(0, 0, w, h); for (let r = 0; r < 16; r++) for (let c = 0; c < 4; c++){ if (Math.random() < .55){ x.fillStyle = "#fff"; x.fillRect(c * 16 + 4, r * 8 + 2, 9, 5) } } });
  winTex.wrapS = winTex.wrapT = THREE.RepeatWrapping; winTex.colorSpace = THREE.NoColorSpace;
  const blank = new THREE.DataTexture(new Uint8Array([140, 140, 140, 255]), 1, 1); blank.needsUpdate = true;
  const blankArr = (() => { const t = new THREE.DataArrayTexture(new Uint8Array([140, 140, 140, 255, 128, 128, 255, 255]), 1, 1, 2); t.needsUpdate = true; return t })();
  const facadeU = { tBrick: { value: blank }, tConc: { value: blank }, tWallA: { value: blankArr }, tWallN: { value: blankArr }, tWallR: { value: blankArr }, uWallM: { value: [1, 1, 1, 1, 1, 1, 1, 1] }, uWalls: { value: 0 }, uIM: { value: 1 }, uLit: { value: .3 }, uRuin: { value: 0 }, uWinC: { value: C("#FFD58A") }, uCrystal: { value: 0 }, uHasTex: { value: 0 }, uNight: { value: 0 }, uVGreen: { value: 0 }, uDecay: { value: 0 }, uUni: { value: 0 }, uBurn: { value: 0 }, uTint: { value: C("#FFFFFF") } }; facadeU.uIM.value = tier >= 1 || opts.interiors ? 1 : 0;
  function facadeMaterial(){ const m = new THREE.MeshStandardMaterial({ color: 0xffffff, map: blank, roughness: .8, metalness: 0, emissive: 0xffffff });
    m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, facadeU);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float aType; varying float vType; varying vec2 vFac; varying float vRoof; varying float vSeed; varying vec3 vWP; varying vec3 vTW; varying vec3 vNW;")
        .replace("#include <uv_vertex>", `#include <uv_vertex>
        vType = aType; mat4 mI = mat4(1.0);
        #ifdef USE_INSTANCING
          mI = instanceMatrix;
          vec3 isc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
          vSeed = fract(sin(float(gl_InstanceID) * 12.9898) * 43758.5453);
        #else
          vec3 isc = vec3(1.0); vSeed = 0.5;
        #endif
        vRoof = step(0.5, abs(normal.y));
        vFac = vec2(uv.x * (abs(normal.x) > 0.5 ? isc.z : isc.x), uv.y * isc.y);
        mat3 m3 = mat3(modelMatrix * mI); vec3 tl = cross(vec3(0.0, 1.0, 0.0), vRoof > 0.5 ? vec3(0.0, 0.0, 1.0) : normal);
        vTW = normalize(m3 * tl); vNW = normalize(m3 * normal); vWP = (modelMatrix * mI * vec4(position, 1.0)).xyz;`);
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
        precision highp sampler2DArray;
        uniform sampler2D tBrick, tConc; uniform sampler2DArray tWallA, tWallN, tWallR; uniform float uWallM[8]; uniform float uWalls, uIM;
        uniform float uLit, uRuin, uCrystal, uHasTex, uNight, uVGreen, uDecay, uUni, uBurn; uniform vec3 uWinC, uTint;
        varying float vType; varying vec2 vFac; varying float vRoof; varying float vSeed; varying vec3 vWP; varying vec3 vTW; varying vec3 vNW;
        float fh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(fh(i), fh(i + vec2(1.0, 0.0)), f.x), mix(fh(i + vec2(0.0, 1.0)), fh(i + vec2(1.0, 1.0)), f.x), f.y); }
        // a room behind the glass, seen through it (interior mapping). s: point on the glass in metres within the bay; rd: view ray in facade space (z into the building)
        // stocked shelving: shelf boards every 45 cm up to 2.4 m with rows of goods in varied colours between them
        vec3 goods(vec3 c, float u, float y, vec2 id, float hw, float hw2){ if (y > 2.4) return c; float row = floor(y * 2.2), fy = fract(y * 2.2);
          if (fy > 0.84) return vec3(0.3, 0.26, 0.21); float item = floor(u * 4.0 + fh(id + row) * 9.0), gap = step(0.12, fract(u * 4.0 + fh(id + row) * 9.0));
          vec3 g = 0.2 + 0.5 * vec3(fh(id + item + row * 7.0), fh(id + item * 1.3 + 2.0), fh(id + item * 0.7 + row + 5.0)); g = mix(vec3(dot(g, vec3(0.33))), g, 0.5) * (0.75 + 0.3 * fh(id + item + 3.0));
          return mix(c * 0.6, g, gap * step(0.12, fy) * step(fy, 0.8 - 0.25 * fh(id + item + 11.0))); }
        vec3 room(vec2 s, vec3 rd, vec2 bay, float D, vec2 id, float lit, float shop, out float ceilGlow){
          vec3 p0 = vec3(s, 0.0); vec3 d = rd; d.z = max(d.z, 0.04);
          float tx = d.x > 0.0 ? (bay.x - p0.x) / d.x : -p0.x / min(d.x, -1e-4);
          float ty = d.y > 0.0 ? (bay.y - p0.y) / d.y : -p0.y / min(d.y, -1e-4);
          float tz = D / d.z; float t = min(tz, min(tx, ty)); vec3 h = p0 + d * t;
          float hw = fh(id + 5.0), hw2 = fh(id + 6.0);
          vec3 wallC = mix(vec3(0.62, 0.58, 0.52), mix(vec3(0.42, 0.5, 0.55), vec3(0.6, 0.45, 0.38), hw2), step(0.55, hw));
          if (shop > 0.5) wallC = mix(vec3(0.5, 0.47, 0.42), vec3(0.22, 0.24, 0.27), step(0.5, hw));
          vec3 c; ceilGlow = 0.0;
          if (t == tz){ c = wallC * 0.85;
            float art = step(0.3, fract(h.x / bay.x * 1.7 + hw)) * step(fract(h.x / bay.x * 1.7 + hw), 0.62) * step(1.3, h.y) * step(h.y, 2.0) * step(0.5, hw2);
            c = mix(c, vec3(0.15, 0.2, 0.28) + 0.3 * vec3(hw, hw2, fh(id + 8.0)), art);
            if (shop > 0.5) c = goods(c, h.x, h.y, id, hw, hw2); }
          else if (t == ty){ if (d.y < 0.0){ c = mix(vec3(0.32, 0.22, 0.14), vec3(0.5, 0.5, 0.48), step(0.6, hw2)) * (0.85 + 0.15 * step(0.5, fract(h.x * 4.0))); }
            else { c = shop > 0.5 ? vec3(0.42, 0.41, 0.4) : vec3(0.82, 0.8, 0.76); vec2 q = h.xz - vec2(bay.x * 0.5, D * 0.45);
              if (shop > 0.5){ q = vec2(fract(h.x / 1.5) - 0.5, fract(h.z / 1.8) - 0.5) * vec2(1.5, 1.8); ceilGlow = exp(-dot(q, q) * 14.0); c += ceilGlow * 0.8; } else ceilGlow = exp(-dot(q, q) * 1.2); } }
          else { c = wallC * 0.72; if (shop > 0.5) c = goods(c, h.z, h.y, id + 3.0, hw, hw2) * 0.85; }
          // furniture: a band of shapes part-way into the room
          float zf = D * (0.45 + 0.25 * hw); float tf = zf / d.z;
          if (tf < t && shop > 0.5){ vec3 hp = p0 + d * tf; float fx = hp.x / bay.x;
            if (fx > 0.18 && fx < 0.82 && hp.y < 1.15){ c = hp.y > 1.05 ? vec3(0.55, 0.53, 0.5) : goods(vec3(0.3, 0.28, 0.26), hp.x, hp.y + 0.3, id + 7.0, hw2, hw); t = tf; } }
          if (tf < t && shop < 0.5){ vec3 hp = p0 + d * tf; float fx = hp.x / bay.x; float sofa = step(0.12, fx) * step(fx, 0.12 + 0.5 * hw2 + 0.3) * step(hp.y, 0.75 + 0.5 * step(0.7, hw));
            float shelf = step(0.7, hw2) * step(0.68, fx) * step(fx, 0.95) * step(hp.y, 1.9);
            if (sofa + shelf > 0.5){ c = mix(vec3(0.24, 0.2, 0.18), vec3(0.32, 0.34, 0.4), step(0.5, fh(id + 11.0))) * (0.7 + 0.3 * step(0.5, fract(hp.y * 3.0))); t = tf; } }
          // depth: rooms darken toward the back unless lit
          c *= mix(1.0, 0.3, clamp(t / (D * 1.3), 0.0, 1.0) * (1.0 - lit * 0.35));
          return c; }`)
        .replace("#include <map_fragment>", `
        vec3 facC; float isWin = 0.0; float reflOcc = 1.0; vec3 roomC = vec3(0.02); float fRough = 0.85; float fMetal = 0.0; vec2 cellC = vec2(0.0); vec3 nT = vec3(0.0, 0.0, 1.0); vec3 emis = vec3(0.0);
        vec3 V = normalize(vWP - cameraPosition); vec3 Nw = normalize(vNW), Tw = normalize(vTW);
        vec3 rd = vec3(dot(V, Tw), V.y, -dot(V, Nw));
        vec2 fwb = fwidth(vFac / vec2(3.0, 3.4)); float aa = clamp(max(fwb.x, fwb.y) * 3.0 - 0.6, 0.0, 1.0);
        bool glassT = vType < 0.5, brick = vType > 0.5 && vType < 1.5;
        bool shopZ = vFac.y < 4.2 && vRoof < 0.5 && !glassT;
        float sIdx = floor(vSeed * 97.0 + 0.5);
        // wall material: one of the real textures, picked per building
        float li = brick ? (vSeed < 0.45 ? 0.0 : vSeed < 0.75 ? 1.0 : 3.0) : (vSeed < 0.25 ? 4.0 : vSeed < 0.45 ? 2.0 : vSeed < 0.62 ? 5.0 : vSeed < 0.8 ? 6.0 : 7.0);
        if (uUni > 0.5) li = brick ? 3.0 : 4.0;
        vec2 wuv = vFac / uWallM[int(li)] + vec2(vSeed * 7.0, 0.0);
        vec3 wallA = brick ? vec3(0.42, 0.24, 0.19) : vec3(0.55, 0.55, 0.53); vec3 wallN = vec3(0.0, 0.0, 1.0); float wallR = 0.9;
        if (uWalls > 0.5){ wallA = texture(tWallA, vec3(wuv, li)).rgb; wallN = texture(tWallN, vec3(wuv, li)).xyz * 2.0 - 1.0; wallR = texture(tWallR, vec3(wuv, li)).r; }
        else if (uHasTex > 0.5){ wallA = brick ? texture2D(tBrick, vFac / 3.2).rgb : texture2D(tConc, vFac / 4.0).rgb; }
        // the bay grid and the pane inside it
        vec2 bay = glassT ? vec2(1.6, 3.7) : brick ? vec2(3.0, 3.3) : vec2(4.2, 3.6);
        vec4 pr = glassT ? vec4(0.03, 0.97, 0.06, 0.94) : brick ? vec4(0.27, 0.73, 0.3, 0.88) : vec4(0.12, 0.88, 0.28, 0.9);
        float D = glassT ? 5.0 : 4.0, rec = glassT ? 0.03 : 0.16, shop = 0.0;
        vec2 fv = vFac;
        if (shopZ){ bay = vec2(3.0, 4.2); pr = vec4(0.06, 0.94, 0.1, 0.86); D = 6.0; rec = 0.1; shop = 1.0; }
        cellC = floor(fv / bay) + (shop > 0.5 ? vec2(0.0, -9.0) : vec2(0.0)); vec2 f = fract(fv / bay); vec2 s = f * bay;
        vec2 pa = pr.xz * bay, pb = pr.yw * bay;
        float inPane = step(pa.x, s.x) * step(s.x, pb.x) * step(pa.y, s.y) * step(s.y, pb.y);
        float lit = step(1.0 - uLit, fh(cellC + sIdx));
        if (shop > 0.5){ float mul = step(abs(fract((s.x - pa.x) / 0.9 + 0.5) - 0.5) * 0.9, 0.035) * step(1.0, s.y); float riser = step(s.y, pa.y + 0.38);
          float door = step(abs(s.x - bay.x * (fh(cellC + 21.0) < 0.5 ? 0.25 : 0.75)), 0.5) * step(s.y, 2.5);
          inPane *= 1.0 - max(mul, riser * (1.0 - door)); facC = vec3(0.0); }
        if (shop > 0.5) lit = step(0.25, fh(cellC + sIdx + 3.0)) * step(uDecay, 0.6) * (1.0 - uRuin) * (1.0 - uBurn);
        if (glassT){ facC = vec3(0.16, 0.17, 0.18); fRough = 0.35; fMetal = 0.85; }
        else { facC = wallA; nT = normalize(vec3(wallN.xy * 1.2, wallN.z)); fRough = wallR; }
        if (shop > 0.5 && inPane < 0.5 && s.y > pa.y - 0.05 && s.y < pb.y + 0.05 && s.x > pa.x - 0.05 && s.x < pb.x + 0.05){ facC = mix(vec3(0.12, 0.13, 0.14), vec3(0.32, 0.18, 0.1), step(0.6, fh(cellC + 23.0))); fRough = 0.4; fMetal = 0.3; nT = vec3(0.0, 0.0, 1.0); }
        // frames, sills and string courses
        float fw = glassT ? 0.05 : 0.07;
        float frame = step(pa.x - fw, s.x) * step(s.x, pb.x + fw) * step(pa.y - fw, s.y) * step(s.y, pb.y + fw) * (1.0 - inPane);
        vec3 frameC = glassT ? vec3(0.1) : brick ? vec3(0.78, 0.77, 0.74) : vec3(0.14, 0.15, 0.16);
        if (!glassT && shop < 0.5){ float sill = step(pa.x - 0.1, s.x) * step(s.x, pb.x + 0.1) * step(pa.y - 0.14, s.y) * step(s.y, pa.y - fw);
          facC = mix(facC, vec3(0.7, 0.68, 0.64), sill); nT = mix(nT, vec3(0.0, 0.6, 0.8), sill);
          float course = step(s.y, 0.12) * (brick ? 0.0 : 1.0); facC = mix(facC, facC * 1.15 + 0.03, course); nT = mix(nT, vec3(0.0, -0.5, 0.86), course * step(s.y, 0.03)); }
        facC = mix(facC, frameC, frame); fRough = mix(fRough, 0.45, frame); fMetal = mix(fMetal, glassT ? 0.8 : 0.0, frame); nT = mix(nT, vec3(0.0, 0.0, 1.0), frame);
        if (inPane > 0.5){
          // look through the recess: near the edges of the pane you see the reveal, not the glass
          vec2 sg = s + rd.xy * (rec / max(rd.z, 0.05));
          float onGlass = step(pa.x, sg.x) * step(sg.x, pb.x) * step(pa.y, sg.y) * step(sg.y, pb.y);
          if (onGlass < 0.5){ facC = (glassT ? vec3(0.12) : wallA) * 0.45; nT = vec3(0.0, 0.0, 1.0); fRough = 0.9; fMetal = 0.0; }
          else {
            isWin = 1.0; float glow = 0.0; vec3 rc = vec3(0.05); roomC = rc;
            if (uIM > 0.5 && aa < 0.95){ rc = room(sg - pa + vec2(0.0, pa.y), rd, vec2(pb.x - pa.x, bay.y), D, cellC + sIdx, lit, shop, glow);
              roomC = rc;
              // blinds and curtains
              float bl = fh(cellC + sIdx + 13.0); vec2 gq = (sg - pa) / (pb - pa);
              if (shop < 0.5 && bl > 0.45){ float drop = (bl - 0.45) * 1.4; if (gq.y > 1.0 - drop) rc = vec3(0.74, 0.7, 0.62) * (0.85 + 0.15 * step(0.5, fract(sg.y * 14.0))); }
              else if (shop < 0.5 && bl < 0.2 && !glassT){ float cw = 0.12 + bl; if (gq.x < cw || gq.x > 1.0 - cw) rc = mix(vec3(0.55, 0.25, 0.2), vec3(0.3, 0.36, 0.5), step(0.1, bl)) * (0.8 + 0.2 * sin(sg.x * 40.0)); } }
            float day = 1.0 - uNight;
            vec3 lightC = mix(uWinC, vec3(0.78, 0.86, 1.0), step(0.75, fh(cellC + 4.0)) * 0.7);
            emis = rc * (day * 0.12 + lit * lightC * (0.05 + 0.32 * uNight) * (0.3 + 2.4 * glow));
            if (shop > 0.5) emis = rc * (day * 0.2 + lit * lightC * (0.12 + 0.6 * uNight) * (0.5 + 1.6 * glow));
            emis *= glassT ? mix(vec3(0.75, 0.85, 0.85), vec3(0.6, 0.95, 0.95), uCrystal) : vec3(1.0);
            facC = vec3(0.012); fRough = 0.04 + 0.04 * fh(cellC + 2.0); fMetal = 0.0;
            // each pane sits a touch off true, so reflections break up pane by pane; low panes mostly mirror the dark street opposite, so they show the room behind
            nT = normalize(vec3((fh(cellC + sIdx + 41.0) - 0.5) * 0.05, (fh(cellC + sIdx + 43.0) - 0.5) * 0.04, 1.0));
            reflOcc = mix(0.22, 1.0, smoothstep(2.0, 40.0, vWP.y)) * (0.7 + 0.5 * fh(cellC + sIdx + 31.0));
            if (glassT) facC = mix(vec3(0.02, 0.03, 0.035), vec3(0.06, 0.12, 0.12), uCrystal);
          }
        }
        // far away: average the grid so it doesn't shimmer
        vec3 avg = glassT ? vec3(0.05, 0.07, 0.08) : wallA * 0.62 + 0.02;
        facC = mix(facC, avg, aa * 0.85); nT = normalize(mix(nT, vec3(0.0, 0.0, 1.0), aa));
        emis = mix(emis, uWinC * uLit * 0.45 * mix(0.06, 0.7, uNight) * (glassT ? 0.7 : 0.35), aa);
        facC *= mix(vec3(1.0), uTint, vType > 0.5 ? 1.0 : 0.6) * mix(0.82 + 0.36 * vSeed, 1.0, uUni);
        // plinth at the foot of masonry buildings
        if (!glassT && vRoof < 0.5 && vFac.y < 0.45){ facC = vec3(0.3, 0.29, 0.28) * (0.9 + 0.1 * wallA.r); fRough = 0.8; isWin = 0.0; emis = vec3(0.0); }
        if (vRoof < 0.5 && vFac.y > 4.2){
          vec2 pc = vec2(floor(vFac.x / 2.2), floor(vFac.y / 3.4)); float fy = fract(vFac.y / 3.4);
          float band = step(fy, 0.16) * step(fh(pc + 11.0 + vSeed * 5.0), uVGreen);
          float ivy = step(0.45, uVGreen) * smoothstep(0.62, 0.5, vn(vFac * vec2(0.22, 0.12) + vSeed * 9.0) + (0.9 - uVGreen) * 0.5) * step(0.38, vn(vFac * 3.1 + 4.0) + vn(vFac * 9.0) * 0.4);
          float gg = max(band * step(0.35, vn(vFac * 4.0)), ivy);
          vec3 leaf = vec3(0.09, 0.2, 0.06) * (0.45 + 0.6 * vn(vFac * 7.0) + 0.35 * vn(vFac * 19.0)); nT = mix(nT, normalize(vec3(vn(vFac * 9.0) - 0.5, vn(vFac * 9.0 + 3.0) - 0.5, 0.6)), gg);
          facC = mix(facC, leaf, gg); emis *= 1.0 - max(band, ivy); isWin *= 1.0 - max(band, ivy); fRough = mix(fRough, 0.92, gg); fMetal = mix(fMetal, 0.0, gg);
          float board = isWin * step(fh(cellC + 17.0 + vSeed * 7.0), uDecay * 0.55);
          facC = mix(facC, vec3(0.3, 0.24, 0.17), board); emis *= 1.0 - board; fRough = mix(fRough, 0.95, board);
          float streak = fh(vec2(floor(vFac.x * 1.3), floor(vSeed * 9.0)));
          facC *= 1.0 - uDecay * 0.5 * streak * (0.4 + 0.6 * smoothstep(30.0, 0.0, vFac.y));
        }
        if (vRoof > 0.5){ facC = mix(vec3(0.2), vec3(0.16, 0.29, 0.1), step(vSeed, uVGreen)); isWin = 0.0; emis = vec3(0.0); fRough = 0.9; fMetal = 0.0; nT = vec3(0.0, 0.0, 1.0); }
        // fire and ruin: windows burnt out to charred rooms, soot licking up the wall above them, scorched lower floors, blown-out holes
        float dmg = max(uRuin, uBurn * 0.85);
        float broken = step(0.0001, dmg) * step(fh(cellC + 3.0), 0.25 + 0.5 * dmg), brokenBelow = step(0.0001, dmg) * step(fh(cellC - vec2(0.0, 1.0) + 3.0), 0.25 + 0.5 * dmg);
        facC *= 1.0 - uRuin * 0.45; emis *= 1.0 - broken;
        fRough = mix(fRough, 0.97, broken * isWin); reflOcc = mix(reflOcc, 0.0, broken * isWin);
        facC = mix(facC, roomC * vec3(0.16, 0.13, 0.11) + vec3(0.008), broken * isWin);
        if (vRoof < 0.5 && dmg > 0.0){
          float wn = vn(vec2(vFac.x * 2.2, vFac.y * 0.6) + vSeed * 13.0), cx = (s.x - (pa.x + pb.x) * 0.5) / max(0.4, (pb.x - pa.x) * 0.5);
          float up = (s.y - pb.y) / max(0.5, bay.y - pb.y + pa.y), wide = 1.0 - smoothstep(0.55 + 0.5 * up, 1.0 + 0.6 * up, abs(cx) + (wn - 0.5) * 0.5);
          float sootA = broken * step(pb.y, s.y) * (1.0 - smoothstep(0.0, 1.0, up)) * wide;
          float sootB = brokenBelow * step(s.y, pa.y) * (1.0 - smoothstep(0.0, 1.0, (s.y + bay.y - pb.y) / max(0.5, bay.y - pb.y + pa.y))) * wide;
          float soot = clamp(max(sootA, sootB) * (0.7 + 0.5 * wn), 0.0, 1.0) * (1.0 - isWin);
          facC = mix(facC, vec3(0.02, 0.018, 0.016), soot * 0.92); fRough = mix(fRough, 1.0, soot);
          facC *= mix(1.0, mix(0.25, 1.0, smoothstep(0.0, 5.0, vFac.y + (wn - 0.5) * 2.0)), dmg);
          // whole panels gone: deep dark openings with ragged edges
          float hole = uRuin * smoothstep(0.70, 0.74, vn(vFac * vec2(0.16, 0.11) + vSeed * 5.0) + vn(vFac * 1.7) * 0.08) * step(4.0, vFac.y);
          facC = mix(facC, vec3(0.006), hole); emis *= 1.0 - hole; isWin *= 1.0 - hole; fRough = mix(fRough, 1.0, hole); reflOcc *= 1.0 - hole; }
        facC *= mix(0.6, 1.0, smoothstep(0.0, 6.0, vFac.y));
        if (vType > 2.5 && vNW.x * vWP.x < -0.1 && vRoof < 0.5){ facC = vec3(0.03); emis = vec3(0.0); isWin = 0.0; fRough = 1.0; reflOcc = 0.0; }
        diffuseColor.rgb = facC;`)
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n roughnessFactor = fRough;")
        .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\n metalnessFactor = fMetal;")
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        { vec3 Tv = normalize((viewMatrix * vec4(Tw, 0.0)).xyz); vec3 Bv = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz); normal = normalize(Tv * nT.x + Bv * nT.y + normal * nT.z); }`)
        .replace("#include <emissivemap_fragment>", `totalEmissiveRadiance = emis;`)
        .replace("#include <lights_fragment_maps>", "#include <lights_fragment_maps>\n radiance *= reflOcc;");
    };
    return m }
  const bMat = facadeMaterial();
  const bGeo = new THREE.BoxGeometry(1, 1, 1); bGeo.translate(0, .5, 0);
  const aType = new THREE.InstancedBufferAttribute(new Float32Array(NB), 1); aType.setUsage(THREE.DynamicDrawUsage); bGeo.setAttribute("aType", aType);
  const builds = new THREE.InstancedMesh(bGeo, bMat, NB); builds.instanceMatrix.setUsage(THREE.DynamicDrawUsage); builds.castShadow = builds.receiveShadow = true; env.add(builds);
  const tops = new THREE.InstancedMesh(bGeo, bMat, NB); tops.castShadow = true; env.add(tops);
  const bSeed = Array.from({ length: NB }, (_, i) => ({ s: rnd(i), s2: rnd(i + 99), s3: rnd(i + 7), s4: rnd(i + 333), s5: rnd(i + 777), s6: rnd(i + 4400), side: i % 2 ? 1 : -1, z0: i / NB * BAND }));
  function roundGeo(){ const g = new THREE.CylinderGeometry(.5, .5, 1, 24, 1); g.translate(0, .5, 0); const u = g.attributes.uv; for (let k = 0; k < u.count; k++) u.setX(k, u.getX(k) * Math.PI); return g }
  const rType = new THREE.InstancedBufferAttribute(new Float32Array(NB), 1); rType.setUsage(THREE.DynamicDrawUsage); const rGeo = roundGeo(); rGeo.setAttribute("aType", rType);
  const rounds = new THREE.InstancedMesh(rGeo, bMat, NB); rounds.instanceMatrix.setUsage(THREE.DynamicDrawUsage); rounds.castShadow = rounds.receiveShadow = true; env.add(rounds);
  const roofGeo = new THREE.ConeGeometry(.72, 1, 4, 1); roofGeo.rotateY(Math.PI / 4); roofGeo.translate(0, .5, 0);
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x4e2a22, roughness: .85 });
  const roofs = new THREE.InstancedMesh(roofGeo, roofMat, NB); roofs.castShadow = true; env.add(roofs);
  const spireGeo = new THREE.CylinderGeometry(.05, .45, 1, 6); spireGeo.translate(0, .5, 0);
  const spireMat = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, metalness: .9, roughness: .3 });
  const spires = new THREE.InstancedMesh(spireGeo, spireMat, NB); env.add(spires);
  const Z0 = new THREE.Matrix4().makeScale(0, 0, 0);
  const NT = 260; const trees = new THREE.InstancedMesh(leafGeo, leafMat, NT); env.add(trees); const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, NT); env.add(trunks);
  const tSeed = Array.from({ length: NT }, (_, i) => ({ s: rnd(i + 500), s2: rnd(i + 900), side: i % 2 ? 1 : -1, z0: i / NT * BAND }));
  // drones: a quadcopter about 1.1 m across (body, arms, motors, rotor blur discs, camera gimbal, skids) and its nav lights
  const DRONE = (() => { const parts = [], rot = [], led = [], R = .42;
    const shell = new RoundedBoxGeometry(.34, .11, .52, 3, .04); parts.push(shell, new RoundedBoxGeometry(.22, .06, .3, 2, .025).translate(0, .075, -.02));
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]){ const ax = sx * R * .7071 * 1.0, az = sz * R * .7071;
      const arm = new THREE.CylinderGeometry(.018, .022, R, 8).rotateZ(Math.PI / 2); arm.rotateY(-Math.atan2(az, ax)); arm.translate(ax / 2, .01, az / 2); parts.push(arm);
      parts.push(new THREE.CylinderGeometry(.045, .05, .07, 14).translate(ax, .045, az), new THREE.CylinderGeometry(.012, .012, .03, 6).translate(ax, .095, az));
      rot.push(new THREE.CircleGeometry(.24, 32).rotateX(-Math.PI / 2).translate(ax, .11, az));
      led.push(new THREE.SphereGeometry(.022, 8, 6).translate(ax, -.03, az)) }
    for (const sx of [-1, 1]){ parts.push(new THREE.CylinderGeometry(.012, .012, .5, 6).rotateX(Math.PI / 2).translate(sx * .13, -.17, 0));
      for (const sz of [-1, 1]) parts.push(new THREE.CylinderGeometry(.01, .01, .14, 6).rotateZ(sx * .35).translate(sx * .105, -.105, sz * .14)) }
    parts.push(new THREE.SphereGeometry(.055, 14, 10).translate(0, -.09, .2), new THREE.CylinderGeometry(.03, .03, .03, 10).rotateX(Math.PI / 2).translate(0, -.09, .26));
    const body = mergeGeos(parts), rotors = mergeGeos(rot), leds = mergeGeos(led); [...parts, ...rot, ...led].forEach(x => x.dispose());
    const blur = canvasTex(128, 128, (x) => { const c = 64; x.clearRect(0, 0, 128, 128);
      for (let b = 0; b < 2; b++){ const a0 = b * Math.PI; const gr = x.createConicGradient ? x.createConicGradient(a0, c, c) : null;
        if (gr){ gr.addColorStop(0, "rgba(20,22,26,.85)"); gr.addColorStop(.08, "rgba(20,22,26,.25)"); gr.addColorStop(.5, "rgba(20,22,26,0)"); gr.addColorStop(1, "rgba(20,22,26,0)"); x.fillStyle = gr } else x.fillStyle = "rgba(20,22,26,.2)";
        x.beginPath(); x.arc(c, c, 62, 0, Math.PI * 2); x.arc(c, c, 7, 0, Math.PI * 2, true); x.fill() }
      x.globalCompositeOperation = "destination-out"; const rg = x.createRadialGradient(c, c, 40, c, c, 64); rg.addColorStop(0, "rgba(0,0,0,0)"); rg.addColorStop(1, "rgba(0,0,0,.6)"); x.fillStyle = rg; x.fillRect(0, 0, 128, 128) });
    return { body, rotors, leds,
      bodyMat: new THREE.MeshStandardMaterial({ color: 0x2a2d32, metalness: .35, roughness: .42 }),
      rotorMat: new THREE.MeshBasicMaterial({ map: blur, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: .9 }),
      ledMat: new THREE.MeshStandardMaterial({ color: 0x300404, emissive: 0xff2a1a, emissiveIntensity: 0 }) } })();
  const ND = 90, DS = 1.5; const drones = new THREE.InstancedMesh(DRONE.body, DRONE.bodyMat, ND), droneRot = new THREE.InstancedMesh(DRONE.rotors, DRONE.rotorMat, ND), droneLed = new THREE.InstancedMesh(DRONE.leds, DRONE.ledMat, ND);
  drones.castShadow = true; [drones, droneRot, droneLed].forEach(m => env.add(m));
  const dSeed = Array.from({ length: ND }, (_, i) => ({ s: rnd(i + 1300), s2: rnd(i + 1700), s3: rnd(i + 2100) }));
  const NC = 40; const crystals = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1.4), new THREE.MeshStandardMaterial({ color: 0x9ffff0, emissive: 0x6fe8ff, emissiveIntensity: .8, transparent: true, opacity: .85 }), NC); env.add(crystals);
  const NF = 60; const fires = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff7a2a, transparent: true, opacity: .75 }), NF); env.add(fires);
  const fireLight = new THREE.PointLight(0xff6a20, 0, 120, 1.5); scene.add(fireLight);
  const mono = new THREE.Mesh(new THREE.BoxGeometry(14, 90, 4), new THREE.MeshStandardMaterial({ color: 0x050506, roughness: .2, metalness: .8 })); mono.position.y = 45; scene.add(mono);
  const NP = 2200; const pGeo = new THREE.BufferGeometry(); const pPos = new Float32Array(NP * 3); for (let i = 0; i < NP; i++){ pPos[i * 3] = (Math.random() - .5) * 120; pPos[i * 3 + 1] = Math.random() * 40; pPos[i * 3 + 2] = (Math.random() - .5) * 120 }
  pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
  const flake = canvasTex(32, 32, (x) => { const r = x.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(.45, "rgba(255,255,255,.7)"); r.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = r; x.fillRect(0, 0, 32, 32) });
  const precip = new THREE.Points(pGeo, new THREE.PointsMaterial({ color: 0xffffff, size: .18, map: flake, transparent: true, opacity: 0, depthWrite: false })); scene.add(precip);
  const beams = new THREE.Group(); for (let i = 0; i < 4; i++){ const b = new THREE.Mesh(new THREE.ConeGeometry(6, 60, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xcfe3ff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })); b.position.y = 30; b.rotation.z = Math.PI; beams.add(b) } scene.add(beams);
  const neonMat = new THREE.MeshBasicMaterial({ color: 0xff3fd0, transparent: true, opacity: 0 });
  const NN = 80; const neons = new THREE.InstancedMesh(new THREE.BoxGeometry(.2, 1, 3.4), neonMat, NN); env.add(neons);
  // street lamps, pedestrians, clouds
  const NL = 48; const lampPoles = new THREE.InstancedMesh(new THREE.CylinderGeometry(.06, .09, 5.2, 6).translate(0, 2.6, 0), new THREE.MeshStandardMaterial({ color: 0x23272d, metalness: .5, roughness: .5 }), NL); env.add(lampPoles);
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffe2a8 }); const lampBulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(.22, 10, 8), bulbMat, NL); env.add(lampBulbs);
  const NPED = 30; const peds = Array.from({ length: NPED }, (_, i) => { const h = randHuman(i); env.add(h); return { h, s: rnd(i + 6000), s2: rnd(i + 6100), s3: rnd(i + 6200), dir: i % 2 ? 1 : -1, side: rnd(i + 6300) < .5 ? -1 : 1 } });
  const cloudTex = canvasTex(256, 128, (x, w, h) => { for (let k = 0; k < 7; k++){ const cx = 40 + Math.random() * 176, cy = 64 + (Math.random() - .5) * 30, r = 30 + Math.random() * 30;
    const gr = x.createRadialGradient(cx, cy, 0, cx, cy, r); gr.addColorStop(0, "rgba(255,255,255,.9)"); gr.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = gr; x.fillRect(0, 0, w, h) } });
  const clouds = Array.from({ length: 22 }, (_, i) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, transparent: true, depthWrite: false, opacity: 0, fog: false })); m.scale.set(90 + rnd(i + 7000) * 80, 28 + rnd(i + 7100) * 20, 1); scene.add(m); return { m, s: rnd(i + 7200), s2: rnd(i + 7300) } });
  [rounds, roofs, spires, builds, tops, trees, trunks, drones, droneRot, droneLed, crystals, fires, neons, lampPoles, lampBulbs].forEach(m => m.frustumCulled = false);
  // ---- fire and smoke: particles rising from fire spots (road: up to NF spots; street view reuses them) ----
  // ---- fire: shader flames on upright cards, rising lit smoke, embers. Everything is procedural (noise in the shader), nothing to download.
  // setFireSpot(i, x, y, z, size) places spot i (size 1 = a burning car); y = -1e4 hides it. Road: up to NF spots; street view reuses them.
  const fireU = { uTime: { value: 0 }, uScale: { value: 400 }, uAmb: { value: new THREE.Color(.35, .36, .4) }, uSunC: { value: new THREE.Color(1, .95, .85) }, uWind: { value: new THREE.Vector2(.35, -.15) } };
  const NOISE = `float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float vn2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
    float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int k = 0; k < 5; k++){ v += a * vn2(p); p = p * 2.03 + 17.1; a *= 0.5; } return v; }`;
  function fireSystem(per, kind){
    const n = NF * per, quad = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), geo = new THREE.InstancedBufferGeometry(); geo.index = quad.index;
    geo.setAttribute("position", quad.attributes.position); geo.setAttribute("uv", quad.attributes.uv); geo.instanceCount = n;
    const spot = new Float32Array(n * 4), seed = new Float32Array(n); for (let i = 0; i < n; i++){ spot[i * 4 + 1] = -1e4; spot[i * 4 + 3] = 1; seed[i] = Math.random() }
    geo.setAttribute("aSpot", new THREE.InstancedBufferAttribute(spot, 4)); geo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seed, 1));
    const flame = kind === "flame", ember = kind === "ember";
    const vs = `attribute vec4 aSpot; attribute float aSeed; uniform float uTime; uniform vec2 uWind; varying vec2 vUv; varying float vSeed, vLife;
      void main(){ vUv = uv; vSeed = aSeed; float s = aSpot.w; vec3 c = aSpot.xyz;
        ${flame ? `// upright card turned to the camera about the vertical axis; three cards per spot, offset and sized by seed
          c.xz += (vec2(fract(aSeed * 7.1), fract(aSeed * 13.7)) - 0.5) * 0.9 * s; vLife = 0.0;
          vec3 toC = cameraPosition - c; vec3 r = normalize(vec3(toC.z, 0.0, -toC.x)); float w = (1.0 + 0.7 * aSeed) * s, h = (1.4 + 1.6 * fract(aSeed * 3.3)) * s * (0.9 + 0.12 * sin(uTime * 7.0 + aSeed * 40.0));
          vec3 p = c + r * (position.x * w) + vec3(0.0, position.y * h, 0.0); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);` :
        ember ? `float life = fract(uTime * (0.55 + 0.4 * aSeed) + aSeed * 9.0); vLife = life;
          vec3 p = c + vec3(sin(aSeed * 50.0 + uTime * 2.0) * 0.8 * life + uWind.x * life * 4.0, life * (5.0 + 4.0 * aSeed) * s, cos(aSeed * 31.0 + uTime * 1.7) * 0.8 * life + uWind.y * life * 4.0);
          vec4 mv = viewMatrix * vec4(p, 1.0); mv.xy += (position.xy - vec2(0.0, 0.5)) * 0.06 * (1.0 - life); gl_Position = projectionMatrix * mv;` :
        `// smoke: puffs rise, widen and drift downwind over their life; camera-facing
          float life = fract(uTime * (0.045 + 0.03 * aSeed) + aSeed * 7.0); vLife = life; float H = (9.0 + 10.0 * s) * s;
          vec3 p = c + vec3((fract(aSeed * 5.3) - 0.5) * 1.2 * s + uWind.x * life * H * 0.7, 1.2 * s + life * H, (fract(aSeed * 9.1) - 0.5) * 1.2 * s + uWind.y * life * H * 0.7);
          float size = (1.8 + life * 9.0) * s; float a = aSeed * 6.28 + uTime * 0.1 * (aSeed - 0.5); mat2 R = mat2(cos(a), sin(a), -sin(a), cos(a));
          vec4 mv = viewMatrix * vec4(p, 1.0); mv.xy += R * (position.xy - vec2(0.0, 0.5)) * size; gl_Position = projectionMatrix * mv;`} }`;
    const fs = `uniform float uTime; uniform vec3 uAmb, uSunC; varying vec2 vUv; varying float vSeed, vLife; ${NOISE}
      void main(){ ${flame ? `
        vec2 p = vUv; float t = uTime * (1.6 + 0.5 * vSeed);
        // turbulent tongues: warped noise rising fast; the outline breaks up toward the top into separate licks
        vec2 q = vec2(p.x * 3.4 + vSeed * 11.0, p.y * 2.2 - t); float w = fbm(q * 1.6 + vec2(0.0, -t * 0.6)); float n = fbm(q + vec2(w * 1.2, w * 0.6));
        float lick = fbm(vec2(p.x * 7.0 + vSeed * 3.0, p.y * 3.0 - t * 1.6));
        // a noise field thresholded against height and distance from the axis: ragged tongues that split, detach and flicker
        float d = abs(p.x - 0.5 + (n - 0.5) * 0.5 * p.y) * 2.0;
        float field = n * 1.25 + lick * 0.55 - p.y * 1.05 - d * d * 1.6 + 0.08;
        float body = smoothstep(0.32, 0.62, field) * smoothstep(0.0, 0.05, p.y) * (1.0 - smoothstep(0.85, 1.0, d));
        float T = clamp(body * (1.1 - p.y * 0.7) * (0.5 + 0.7 * n) + smoothstep(0.5, 0.9, field) * 0.35, 0.0, 1.0);
        vec3 col = mix(vec3(0.35, 0.02, 0.0), vec3(0.95, 0.2, 0.01), smoothstep(0.03, 0.3, T)); col = mix(col, vec3(1.0, 0.5, 0.08), smoothstep(0.3, 0.6, T)); col = mix(col, vec3(1.0, 0.8, 0.45), smoothstep(0.78, 0.98, T));
        float a = smoothstep(0.02, 0.25, T); gl_FragColor = vec4(col * (0.22 + 1.05 * T) * a, 1.0);` : ember ? `
        float r = length(vUv - 0.5) * 2.0; float a = (1.0 - smoothstep(0.2, 1.0, r)) * (1.0 - vLife) * (0.6 + 0.4 * sin(uTime * 30.0 + vSeed * 50.0));
        gl_FragColor = vec4(vec3(4.0, 1.4, 0.3) * a, 1.0);` : `
        vec2 uv = vUv - 0.5; float r = length(uv) * 2.0; float n = fbm(vUv * 3.2 + vSeed * 13.0 + vLife * 1.3), n2 = fbm(vUv * 7.0 - vSeed * 5.0);
        float a = 1.0 - smoothstep(0.15, 1.0, r + (n - 0.5) * 0.8); a *= smoothstep(0.0, 0.06, vLife) * pow(1.0 - vLife, 0.9) * (0.65 + 0.5 * n2);
        // dark soot low down, greyer and thinner as it rises; lit from above by the sky and sun, from below by the fire
        vec3 base = mix(vec3(0.02, 0.018, 0.017), vec3(0.2, 0.19, 0.185), smoothstep(0.05, 0.9, vLife));
        vec3 lit = base * (uAmb * 1.2 + uSunC * 0.55 * (0.4 + 0.9 * n) * smoothstep(-0.3, 0.4, uv.y + n * 0.3));
        lit += vec3(1.0, 0.36, 0.08) * 1.6 * pow(1.0 - smoothstep(0.0, 0.3, vLife), 2.0) * smoothstep(0.3, -0.4, uv.y);
        gl_FragColor = vec4(lit, clamp(a * 1.25, 0.0, 0.95));`} }`;
    const mat = new THREE.ShaderMaterial({ uniforms: fireU, vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false, fog: false,
      blending: kind === "smoke" ? THREE.NormalBlending : THREE.AdditiveBlending, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = kind === "smoke" ? 2 : 3; scene.add(mesh); return { mesh, spot, per };
  }
  const flames = fireSystem(5, "flame"), smoke = fireSystem(24, "smoke"), embers = fireSystem(14, "ember");
  function setFireSpot(i, x, y, z, s = 1){ for (const sys of [flames, smoke, embers]) for (let k = 0; k < sys.per; k++){ const j = (i * sys.per + k) * 4; sys.spot[j] = x; sys.spot[j + 1] = y; sys.spot[j + 2] = z; sys.spot[j + 3] = s } }
  function fireDone(){ for (const sys of [flames, smoke, embers]) sys.mesh.geometry.attributes.aSpot.needsUpdate = true }
  fires.visible = false;
  // ---- rain streaks ----
  const NR = 1800, rainGeo = new THREE.BufferGeometry(), rainPos = new Float32Array(NR * 6);
  for (let i = 0; i < NR; i++){ const x = (Math.random() - .5) * 90, y = Math.random() * 40, z = (Math.random() - .5) * 90; rainPos.set([x, y, z, x + .05, y - .7, z], i * 6) }
  rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
  const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0xaab8c8, transparent: true, opacity: 0, depthWrite: false })); rain.frustumCulled = false; scene.add(rain);
  // ---- rubble for ruined worlds ----
  const NRB = 220, rubbleMat = new THREE.MeshStandardMaterial({ color: 0x7a746c, roughness: 1 });
  // broken concrete: a subdivided block pushed about so every face is chipped and uneven; the same point always moves the same way, so faces stay closed
  const rubbleGeo = (() => { const g = new THREE.BoxGeometry(1.1, .5, .85, 5, 3, 4), p = g.attributes.position, h = (x, y, z, k) => rnd(Math.round(x * 211) * 7 + Math.round(y * 173) * 13 + Math.round(z * 157) * 29 + k);
    for (let i = 0; i < p.count; i++){ const x = p.getX(i), y = p.getY(i), z = p.getZ(i), e = Math.max(Math.abs(x) / .55, Math.abs(y) / .25, Math.abs(z) / .425);
      const k = .9 + .14 * h(x, y, z, 77) - (e > .98 ? .07 * h(x, y, z, 5) : 0); p.setXYZ(i, x * k + (h(x, y, z, 9) - .5) * .03, (y > 0 ? y * (.82 + .3 * h(x, y, z, 3)) : y), z * k + (h(x, y, z, 11) - .5) * .03) }
    g.computeVertexNormals(); return g })();
  const slabGeo = (() => { const g = new THREE.BoxGeometry(1, 1, 1, 6, 1, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++){ const x = p.getX(i), z = p.getZ(i), e = Math.max(Math.abs(x), Math.abs(z));
      if (e > .49){ const k = 1 - .22 * rnd(Math.round(x * 53 + z * 71) + 9); p.setX(i, x * k); p.setZ(i, z * k) } if (p.getY(i) > 0) p.setY(i, .5 - .25 * rnd(Math.round(x * 31 + z * 17) + 3) * (e > .3 ? 1 : 0)) } g.computeVertexNormals(); return g })();
  const rubble = new THREE.InstancedMesh(rubbleGeo, rubbleMat, NRB); rubble.castShadow = rubble.receiveShadow = true; rubble.frustumCulled = false; env.add(rubble);
  // ---- drones with lights; crystals as glass; the monolith polished ----
  crystals.material = new THREE.MeshPhysicalMaterial({ color: 0xcffff6, metalness: 0, roughness: .04, transmission: 0, thickness: 1.6, ior: 1.45, iridescence: 1, iridescenceIOR: 1.3, transparent: tier < 1, opacity: tier < 1 ? .8 : 1, emissive: 0x5fd8e8, emissiveIntensity: .25 });
  neonMat.toneMapped = false;
  const dummy = new THREE.Object3D();

  // vehicles from shapes: today's car, robotaxi, pod, patrol pod, wreck. Each kind is a set of instanced parts.
  const paintMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: .35, roughness: .34, clearcoat: .8, clearcoatRoughness: .18, envMapIntensity: .75 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x06090d, metalness: .2, roughness: .04, clearcoat: 1, clearcoatRoughness: .02 });
  const tyreMat = new THREE.MeshStandardMaterial({ color: 0x121212, roughness: .92 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xb9bcc0, metalness: .9, roughness: .28 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xe8ecef, emissive: 0xfff2d8, emissiveIntensity: .2, roughness: .1 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0x5a0606, emissive: 0xff1a10, emissiveIntensity: .3, roughness: .2 });
  const sensorMat = new THREE.MeshStandardMaterial({ color: 0x111418, emissive: 0x39d0c8, emissiveIntensity: 1.2, roughness: .3 });
  const barMat = new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xff2a2a, emissiveIntensity: 3 });
  const charMat = new THREE.MeshStandardMaterial({ color: 0x2a2420, roughness: 1 }), trimMat = new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: .55, metalness: .2 });
  // shapes are drawn in side view (x along the car, front at -x), extruded across the width, then turned so the front faces +z
  const VG = (() => { const box = (w, h, l, x, y, z) => new THREE.BoxGeometry(w, h, l).translate(x, y, z);
    const ext = (shape, w, bev = .06, seg = 2) => { const g = new THREE.ExtrudeGeometry(shape, { depth: w - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * .8, bevelSegments: seg, curveSegments: 12 }); g.translate(0, 0, -(w - 2 * bev) / 2); g.rotateY(Math.PI / 2); return g };
    const merge = (list) => { const g = mergeGeos(list); list.forEach(p => p.dispose()); return g };
    const poly = (pts) => { const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]); pts.slice(1).forEach(p => s.lineTo(p[0], p[1])); return s };
    const wheelsAt = (r, wdt, x, zs, flat = 1) => merge(zs.flatMap(z => [-x, x].map(xx => new THREE.CylinderGeometry(r, r, wdt, 18).rotateZ(Math.PI / 2).scale(1, flat, 1).translate(xx, r * flat, z))));
    // a modern car in side view: sculpted hood, fastback or upright glasshouse, wheel arches; plus trim, chrome, lights and alloy wheels
    const carSet = (P) => { const { L = 2.3, c = .3, ra = .44, wr = .34, b = .98, r = 1.44, w = 1.86, wf = -1.38, wb = 1.42, hood = .86, suv = false } = P;
      const body = new THREE.Shape(); body.moveTo(-L, c + .04); body.lineTo(wf - ra - .02, c); body.absarc(wf, c + .06, ra, Math.PI, 0, true); body.lineTo(wb - ra, c); body.absarc(wb, c + .06, ra, Math.PI, 0, true); body.lineTo(L - .04, c + .02);
      body.quadraticCurveTo(L + .08, c + .06, L + .08, c + .3); body.lineTo(L + .07, b - .3); body.quadraticCurveTo(L + .06, b + .02, L - .34, b + .03); body.lineTo(-.9, b);
      body.quadraticCurveTo(-1.75, b - .02, -(L - .3), hood); body.quadraticCurveTo(-(L + .06), hood - .03, -(L + .08), hood - .3); body.lineTo(-(L + .08), c + .3); body.quadraticCurveTo(-(L + .08), c + .06, -L, c + .04);
      const gl = new THREE.Shape(); gl.moveTo(-1.0, b - .02);
      if (suv){ gl.quadraticCurveTo(-.62, r - .03, -.32, r); gl.lineTo(1.45, r - .02); gl.quadraticCurveTo(L - .2, r - .06, L - .16, b) } else { gl.quadraticCurveTo(-.5, r - .03, -.12, r); gl.lineTo(.5, r - .01); gl.quadraticCurveTo(1.3, r - .06, L - .55, b) }
      gl.lineTo(-1.0, b - .02);
      const roof = new THREE.Shape(); { const y = r + .005; roof.moveTo(suv ? -.28 : -.08, y - .02); roof.lineTo(suv ? 1.42 : .5, y - .02); roof.lineTo(suv ? 1.38 : .46, y + .025); roof.lineTo(suv ? -.24 : -.04, y + .025) }
      const hx = w / 2, zA = -(wb - ra) + .02, zB = -(wf + ra) - .02, dz = zB - zA;
      // tumblehome: the sides lean in above the waist and tuck under at the sills
      const lean = (g) => { const q = g.attributes.position; for (let k = 0; k < q.count; k++){ const y = q.getY(k), f = y > b - .1 ? 1 - Math.min(1, (y - b + .1) / (r - b + .1)) * .16 : y < c + .2 ? .975 : 1; q.setX(k, q.getX(k) * f) } return g };
      const bodyG = merge([lean(ext(body, w, .1, 4)), lean(ext(roof, w - .3, .02)), new THREE.BoxGeometry(w + .025, .035, 2 * L - 1.1).translate(0, b - .09, .1),
        ...[-1, 1].map(sx => new RoundedBoxGeometry(.2, .11, .09, 2, .03).translate(sx * (hx + .07), b + .07, .86)), ...[-1, 1].map(sx => box(.06, .03, .05, sx * (hx - .02), b + .04, .86))]);
      const trim = merge([box(w + .012, .11, dz, 0, c + .1, (zA + zB) / 2), box(w * .62, .13, .05, 0, c + .2, L + .09), box(w * .7, .1, .05, 0, c + .16, -(L + .09)),
        ...[-1, 1].flatMap(sx => [.02, suv ? -1.0 : -.92].map(z => box(.012, b - c - .2, .012, sx * (hx + .003), (b + c) / 2 + .02, z))),
        box(w * .5, .06, .04, 0, hood - .28, L + .08)]);
      const chrome = merge([box(w - .2, .022, suv ? 2 * L - 1.0 : 2 * L - 1.6, 0, b + .005, suv ? -.35 : -.15),...[-1, 1].flatMap(sx => [.4, suv ? -.6 : -.52].map(z => box(.012, .025, .14, sx * (hx + .006), b - .12, z))),
        box(.52, .12, .015, 0, c + .36, L + .095), box(.52, .12, .015, 0, b - .4, -(L + .085))]);
      const glass = lean(ext(gl, w - .22, .05));
      const xw = hx - .12, zs = [wb * -1, -wf], rimR = wr * .66, rims = [];
      for (const z of zs) for (const sx of [-1, 1]){ const fx = sx * (xw + .13);
        rims.push(new THREE.CylinderGeometry(rimR, rimR, .03, 24).rotateZ(Math.PI / 2).translate(fx, wr, z), new THREE.CylinderGeometry(.06, .07, .05, 12).rotateZ(Math.PI / 2).translate(fx + sx * .015, wr, z));
        for (let k = 0; k < 5; k++){ const a = k / 5 * Math.PI * 2, g = new THREE.BoxGeometry(.03, rimR * .9, .05); g.translate(0, rimR * .45, 0); g.rotateX(a); g.translate(fx + sx * .02, wr, z); rims.push(g) } }
      const tyres = merge(zs.flatMap(z => [-1, 1].map(sx => new THREE.CylinderGeometry(wr, wr, .25, 28).rotateZ(Math.PI / 2).translate(sx * xw, wr, z))));
      const flat = merge(zs.flatMap(z => [-1, 1].map(sx => new THREE.CylinderGeometry(wr, wr, .25, 28).rotateZ(Math.PI / 2).scale(1, .62, 1).translate(sx * xw, wr * .62, z))));
      const head = merge([box(w - .5, .025, .03, 0, hood - .2, L + .08), ...[-1, 1].map(sx => box(.34, .055, .04, sx * (hx - .3), hood - .14, L + .07))]);
      const tail = merge([box(w - .3, .04, .03, 0, b - .16, -(L + .075)), ...[-1, 1].map(sx => box(.3, .08, .035, sx * (hx - .22), b - .18, -(L + .07)))]);
      const sensor = merge([new THREE.CylinderGeometry(.17, .2, .18, 20).translate(0, r + .12, suv ? .3 : .15), new THREE.CylinderGeometry(.21, .21, .03, 20).translate(0, r + .03, suv ? .3 : .15),
        box(.1, .09, .14, -(hx - .02), b + .02, 1.1), box(.1, .09, .14, hx - .02, b + .02, 1.1)]);
      return { body: bodyG, glass, trim, chrome, tyres, rims: merge(rims), flat, head, tail, sensor } };
    const CAR = carSet({ ra: .46 }), SUV = carSet({ L: 2.36, c: .36, ra: .5, wr: .38, b: 1.1, r: 1.7, w: 1.94, wf: -1.42, wb: 1.46, hood: .98, suv: true });
    const pod = new THREE.Shape(); pod.moveTo(-1.62, .26); pod.lineTo(-1.47, .26); pod.absarc(-1.06, .3, .41, Math.PI, 0, true); pod.lineTo(.65, .26); pod.absarc(1.06, .3, .41, Math.PI, 0, true); pod.lineTo(1.62, .26);
    pod.quadraticCurveTo(1.86, .28, 1.86, .62); pod.lineTo(1.84, 1.32); pod.quadraticCurveTo(1.8, 1.86, 1.3, 1.9); pod.lineTo(-1.3, 1.9); pod.quadraticCurveTo(-1.8, 1.86, -1.84, 1.32); pod.lineTo(-1.86, .62); pod.quadraticCurveTo(-1.86, .28, -1.62, .26);
    const band = new THREE.Shape(); band.moveTo(-1.6, .98); band.lineTo(1.6, .98); band.quadraticCurveTo(1.9, .98, 1.88, 1.28); band.lineTo(1.82, 1.6); band.quadraticCurveTo(1.76, 1.78, 1.5, 1.78); band.lineTo(-1.5, 1.78); band.quadraticCurveTo(-1.76, 1.78, -1.82, 1.6); band.lineTo(-1.88, 1.28); band.quadraticCurveTo(-1.9, .98, -1.6, .98);
    return { carBody: CAR.body, carGlass: CAR.glass, carTrim: CAR.trim, carChrome: CAR.chrome, carWheels: CAR.tyres, carRims: CAR.rims, flatWheels: CAR.flat, carHead: CAR.head, carTail: CAR.tail, sensor: CAR.sensor,
      suvBody: SUV.body, suvGlass: SUV.glass, suvTrim: SUV.trim, suvChrome: SUV.chrome, suvWheels: SUV.tyres, suvRims: SUV.rims, suvHead: SUV.head, suvTail: SUV.tail, suvSensor: SUV.sensor,
      podBody: ext(pod, 1.86, .08, 4), podGlass: ext(band, 1.92, .04, 3).scale(1, 1, 1.055), podWheels: wheelsAt(.32, .22, .8, [-1.06, 1.06]), podRims: wheelsAt(.2, .24, .8, [-1.06, 1.06]),
      podTrim: merge([box(1.9, .17, 1.25, 0, .42, 0), box(1.5, .2, .08, 0, .44, 1.92), box(1.5, .2, .08, 0, .44, -1.92),
        ...[[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz]) => new THREE.CylinderGeometry(.07, .08, .1, 14).translate(sx * .74, 1.93, sz * 1.18)), new THREE.CylinderGeometry(.16, .18, .14, 20).translate(0, 1.95, 0)]),
      podHead: merge([box(1.5, .05, .04, 0, .86, 1.95), box(.22, .1, .04, -.66, .74, 1.95), box(.22, .1, .04, .66, .74, 1.95)]), podTail: merge([box(1.5, .05, .04, 0, .86, -1.95), box(.22, .1, .04, -.66, .74, -1.95), box(.22, .1, .04, .66, .74, -1.95)]),
      bar: box(1.1, .12, .26, 0, 2.06, 0),
      portal: (() => { const parts = []; const b = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); parts.push(g) };
        b(.7, 4.4, 1.2, -3.3, 2.2, 0); b(.7, 4.4, 1.2, 3.3, 2.2, 0); b(7.3, .9, 1.2, 0, 4.85, 0); b(7.3, .25, 14, 0, -0.1, 6.4); return merge(parts) })(),
      mouth: (() => { const g = new THREE.PlaneGeometry(5.9, 4.4); g.translate(0, 2.2, -.3); return g })() } })();
  function mergeGeos(list){ const pos = [], nor = [], uv = [], idx = []; let off = 0;
    for (const g0 of list){ const g = g0.index ? g0 : g0; const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
      for (let i = 0; i < p.count; i++){ pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); uv.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0) }
      if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + off); else for (let i = 0; i < p.count; i++) idx.push(i + off);
      off += p.count }
    const out = new THREE.BufferGeometry(); out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); out.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); out.setIndex(idx); return out }
  const KINDS = {
    car: [["carBody", paintMat, 1], ["carGlass", glassMat], ["carTrim", trimMat], ["carChrome", rimMat], ["carWheels", tyreMat], ["carRims", rimMat], ["carHead", headMat], ["carTail", tailMat]],
    suv: [["suvBody", paintMat, 1], ["suvGlass", glassMat], ["suvTrim", trimMat], ["suvChrome", rimMat], ["suvWheels", tyreMat], ["suvRims", rimMat], ["suvHead", headMat], ["suvTail", tailMat]],
    taxi: [["suvBody", paintMat, 1], ["suvGlass", glassMat], ["suvTrim", trimMat], ["suvChrome", rimMat], ["suvWheels", tyreMat], ["suvRims", rimMat], ["suvHead", headMat], ["suvTail", tailMat], ["suvSensor", sensorMat]],
    pod: [["podBody", paintMat, 1], ["podGlass", glassMat], ["podWheels", tyreMat], ["podRims", rimMat], ["podTrim", trimMat], ["podHead", headMat], ["podTail", tailMat]],
    patrol: [["podBody", paintMat, 1], ["podGlass", glassMat], ["podWheels", tyreMat], ["podRims", rimMat], ["podTrim", trimMat], ["podHead", headMat], ["podTail", tailMat], ["bar", barMat]],
    wreck: [["carBody", charMat], ["carGlass", charMat], ["carTrim", charMat], ["flatWheels", tyreMat], ["carRims", charMat]] };
  function fleet(kind, cap, parent){ const parts = KINDS[kind].map(([geo, mat, paint]) => { const im = new THREE.InstancedMesh(VG[geo], mat, cap); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; im.count = 0;
      if (paint) im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3); parent.add(im); return { im, paint } });
    let n = 0; const col = new THREE.Color();
    return { parts, begin(){ n = 0 }, add(m, color){ if (n >= cap) return; for (const p of parts){ p.im.setMatrixAt(n, m); if (p.paint) p.im.setColorAt(n, col.set(color)) } n++ },
      end(){ for (const p of parts){ p.im.count = n; p.im.instanceMatrix.needsUpdate = true; if (p.im.instanceColor) p.im.instanceColor.needsUpdate = true } } } }
  const CAR_COLS = [0x1c1f24, 0xe8e8e4, 0x8a8f96, 0x7a1f24, 0x2b4a7a, 0x3c5a44, 0xc9c2b2, 0x4a4a4e], POD_COLS = [0xe6e9ec, 0x3e4b58, 0x9db0a4, 0xc9b99f];
  const fleets = Object.fromEntries(Object.keys(KINDS).map(k => [k, fleet(k, 40, env)]));
  // what a spot's traffic looks like: tech 0 = today, ~.45 robotaxis, ~.7 pods, ~.85+ traffic goes underground
  const techAt = (year, pace) => Math.max(0, Math.min(1.2, (year - 2026) / 18 * pace));
  function vehicleKind(te, j, o){ if (o.ruin > .5 || (o.fire > .3 && j < o.fire)) return "wreck";
    const x = te + (j - .5) * .22; if (x < .38) return "car"; if (x < .62) return "taxi"; if (o.patrol && j < o.patrol) return "patrol"; return "pod" }
  const laneMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .9 });
  const NLANE = 36, LANEL = 20, lanes = new THREE.InstancedMesh(new THREE.PlaneGeometry(5.2, LANEL).rotateX(-Math.PI / 2), laneMat, NLANE);
  lanes.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(NLANE * 3).fill(1), 3); lanes.receiveShadow = true; lanes.frustumCulled = false; env.add(lanes);
  const portalMat = new THREE.MeshStandardMaterial({ color: 0x9c9a94, roughness: .85 }), mouthMat = new THREE.MeshBasicMaterial({ color: 0x050607 });
  const NPORT = 6, portals = new THREE.InstancedMesh(VG.portal, portalMat, NPORT), mouths = new THREE.InstancedMesh(VG.mouth, mouthMat, NPORT);
  [portals, mouths].forEach(m => { m.frustumCulled = false; m.castShadow = true; env.add(m) });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xb8b4aa, roughness: .9 });
  let PRECAST = null; const precastMat = () => { if (PRECAST) return PRECAST; PRECAST = new THREE.MeshStandardMaterial({ color: 0xd2cfc8, roughness: .92 });
    const wl = (assets.man && assets.man.walls || []).find(x => /precast/.test(x.id)); if (wl){ const l = (u, srgb) => texL.loadAsync(ABASE + u).then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 2); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t });
      l(wl.map, true).then(t => { PRECAST.map = t; PRECAST.needsUpdate = true }); l(wl.normal).then(t => { PRECAST.normalMap = t; PRECAST.needsUpdate = true }) } return PRECAST };
  const NWALL = 22, walls = new THREE.InstancedMesh(new THREE.BoxGeometry(.8, 1, LANEL - .4).translate(0, .5, 0), wallMat, NWALL); walls.castShadow = walls.receiveShadow = true; walls.frustumCulled = false; env.add(walls);
  const cA = new THREE.Color(0x2b2d31), cG = new THREE.Color(0x58804a), cT = new THREE.Color();
  function placeTraffic(zc, t){
    const yr = yearOf(zc - 20), te0 = techAt(yr, L.pace), ok = L.ruin > .5 ? 0 : 1, park = Math.max(0, Math.min(1, (te0 - .72) / .25)) * ok, split = L.split > .3;
    const nearFork = z => forkZs.some(f => z < f + 10 && z > f - 36);
    const o = { ruin: L.ruin, fire: L.fire, patrol: Math.min(.9, L.scan * 1.4 + L.wall * .5) };
    // lane strips beside the walkway: asphalt that turns to park as traffic moves underground
    for (let i = 0; i < NLANE; i++){ const side = i % 2 ? 1 : -1, z0 = Math.floor(i / 2) * LANEL, span = NLANE / 2 * LANEL, z = zc + 60 - (((z0 - zc) % span) + span) % span;
      const pk = split && side < 0 ? 0 : park; dummy.position.set(roadXAt(z) + side * 9.6, .025, z); dummy.scale.setScalar(nearFork(z) ? 0 : 1); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); lanes.setMatrixAt(i, dummy.matrix);
      lanes.setColorAt(i, cT.copy(cA).lerp(cG, pk).multiplyScalar(1 - L.decay * .25)) }
    lanes.instanceMatrix.needsUpdate = true; lanes.instanceColor.needsUpdate = true;
    // vehicles
    for (const f of Object.values(fleets)) f.begin();
    for (let i = 0; i < 40; i++){ const side = i % 2 ? 1 : -1, j = rnd(i + 12000), te = split && side < 0 ? te0 * .25 : te0;
      let kind = vehicleKind(te, j, o); if (kind === "car" && rnd(i + 12300) < .4) kind = "suv"; const under = kind !== "wreck" && te > .72 && rnd(i + 12100) < Math.min(1, (te - .72) / .25 + .1);
      if (under) continue;
      const moving = kind !== "wreck" && j > .25, span = 320, sp = kind === "pod" || kind === "patrol" ? 13 : 9, dir = -side;
      const z = zc + 60 - (((rnd(i + 12200) * span - (moving ? dir * t * sp : 0)) % span) + span) % span;
      if (nearFork(z)) continue;
      const x = roadXAt(z) + side * (moving ? 8.6 + (i % 4 > 1 ? 1.9 : 0) : 11.4);
      const m = at(x, 0, z, (dir > 0 ? 0 : Math.PI) + (kind === "wreck" ? (j - .5) * 1.6 : 0));
      if (kind === "wreck"){ m.multiply(new THREE.Matrix4().makeRotationZ((j - .5) * .5)) }
      fleets[kind].add(m, kind === "taxi" ? 0xf4f4f0 : kind === "patrol" ? 0x15171c : kind === "pod" ? POD_COLS[i % 4] : CAR_COLS[(i * 3) % 8]) }
    for (const f of Object.values(fleets)) f.end();
    // tunnel mouths where the traffic goes down
    const pv = Math.max(0, Math.min(1, (te0 - .62) / .2)) * ok;
    for (let i = 0; i < NPORT; i++){ const side = i % 2 ? 1 : -1, span = 3 * 140, z0 = Math.floor(i / 2) * 140 + 70, z = zc + 60 - (((z0 - zc) % span) + span) % span;
      const show = pv > .02 && !(split && side < 0) && !nearFork(z) ? pv : 0; dummy.position.set(roadXAt(z) + side * 9.6, 0, z); dummy.rotation.set(0, side > 0 ? 0 : Math.PI, 0); dummy.scale.setScalar(show); dummy.updateMatrix();
      portals.setMatrixAt(i, dummy.matrix); mouths.setMatrixAt(i, dummy.matrix) }
    portals.instanceMatrix.needsUpdate = true; mouths.instanceMatrix.needsUpdate = true;
    // the wall: the long-lived rich close off one side of the street
    for (let i = 0; i < NWALL; i++){ const z0 = i * LANEL, span = NWALL * LANEL, z = zc + 60 - (((z0 - zc) % span) + span) % span, gate = i % 6 === 3;
      const h = L.wall > .04 && !gate && !nearFork(z) ? L.wall * 6.5 : 0; dummy.position.set(roadXAt(z) - 6.7, 0, z); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, h, 1); dummy.updateMatrix(); walls.setMatrixAt(i, dummy.matrix) }
    walls.instanceMatrix.needsUpdate = true;
    if (assets.tex.concrete && !wallMat.map){ wallMat.map = assets.tex.concrete.map; portalMat.map = assets.tex.concrete.map; wallMat.needsUpdate = portalMat.needsUpdate = true }
  }
  const fireSpots = [];
  function placeEnv(zc, t){
    placeTraffic(zc, t);
    const cityH = L.cityH, dens = L.dens, ruin = L.ruin, round = L.round, split = L.split; const dressList = [];
    for (let i = 0; i < NB; i++){ const b = bSeed[i]; let z = zc + 60 - ((b.z0 + 0) % BAND); z = zc + 60 - (((zc + 60 - z) % BAND) + BAND) % BAND;
      const z2 = zc + 60 - (((b.z0 - zc) % BAND) + BAND) % BAND; const rx = roadXAt(z2);
      const near = 17 + b.s * 70, left = b.side < 0;
      const old = split > .3 && left ? 1 - split * .7 : 1;
      let h = (4 + Math.pow(b.s2, 2.2) * 90 * (cityH * 1.5 + .05) * (near > 30 ? 1 : .55)) * old;
      const uni = L.uni; h = lerp(h, (12 + cityH * 46) * old, uni * .85);
      let wx = lerp((8 + b.s * 12) * (1 + round * .3), 14, uni), wz = lerp(8 + b.s2 * 12, 14, uni);
      const megaB = near > 38 && b.s4 < L.mega * .14; if (megaB){ h = h * 2.2 + 60; wx *= 1.6; wz *= 1.6 }
      const show = b.s3 < dens * (1 - L.space) ? 1 : 0;
      const typ = split > .3 && left ? 1 : L.crystal > .4 ? 0 : ruin > .5 ? 2 : b.s < uni * .9 ? 2 : b.s5 < L.glass * (h > 30 ? 1.5 : .55) ? 0 : b.s6 < L.brick * (h < 30 ? 1.25 : .45) ? 1 : 2;
      const isRound = show && h > 16 && ruin < .5 && !(split > .3 && left) && b.s4 > 1 - L.roundT * .85;
      const pitched = show && !isRound && h < 24 && ruin < .5 && b.s4 < L.pitch;
      aType.array[i] = typ; rType.array[i] = typ === 1 ? 0 : typ;
      dummy.position.set(rx + b.side * near, 0, z2); dummy.scale.set(show * wx, show * h, show * wz);
      if (DT && show && !isRound && !megaB && ruin < .5 && near < 36 && z2 < zc + 30 && z2 > zc - 210) dressList.push([rx + b.side * near, z2, b.s3 * .4 * (1 - uni), wx, wz, h, typ, -b.side, i, pitched]);
      dummy.rotation.set(ruin * (b.s - .5) * .5, b.s3 * .4 * (1 - uni), ruin * (b.s2 - .5) * .4); dummy.updateMatrix();
      if (isRound){ builds.setMatrixAt(i, Z0); const d = Math.max(wx, wz) * .8; dummy.scale.set(d, h, d); dummy.updateMatrix(); rounds.setMatrixAt(i, dummy.matrix) } else { builds.setMatrixAt(i, dummy.matrix); rounds.setMatrixAt(i, Z0) }
      if (pitched){ dummy.position.y = h; dummy.scale.set(wx, 2.4 + Math.min(wx, wz) * .28, wz); dummy.updateMatrix(); roofs.setMatrixAt(i, dummy.matrix) } else roofs.setMatrixAt(i, Z0);
      if (show && h > 34 && ruin < .5 && b.s5 > 1 - L.spire){ dummy.position.y = h; dummy.scale.set(1 + h * .01, h * (.18 + b.s * .2), 1 + h * .01); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); spires.setMatrixAt(i, dummy.matrix) } else spires.setMatrixAt(i, Z0);
      dummy.position.y = 0; dummy.scale.set(show * wx, show * h, show * wz);
      const top = show && !isRound && !pitched && b.s2 > .45 && ruin < .5 ? 1 : 0; dummy.position.y = h; dummy.scale.set(top * wx * .6, top * Math.min(h * (.12 + b.s * .18), 14), top * wz * .6); dummy.updateMatrix(); tops.setMatrixAt(i, dummy.matrix); dummy.position.y = 0 }
    builds.instanceMatrix.needsUpdate = true; tops.instanceMatrix.needsUpdate = true; aType.needsUpdate = true; rType.needsUpdate = true;
    if (DT){ dBegin(DT); const night = 1 - dayness(), on = detailOpts(night, false), of = detailOpts(night, true); dressList.sort((a, b) => b[1] - a[1]);
      for (const [x, z, ry, wx, wz, h, typ, nx, i, pitched] of dressList){ const bm = new THREE.Matrix4().compose(v4.set(x, 0, z), q4.setFromAxisAngle(up4, ry), s4.set(1, 1, 1));
        dressFacade(DT, bm, wx, wz, pitched ? 0 : h, typ, nx, i, z < zc - 100 ? of : on) }
      dEnd(DT); if (KIT) KIT.signMat.emissiveIntensity = Math.min(1, night * 1.3) * (1 - L.ruin) }
    rounds.instanceMatrix.needsUpdate = true; roofs.instanceMatrix.needsUpdate = true; spires.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < NT; i++){ const b = tSeed[i]; const z = zc + 60 - (((b.z0 - zc) % BAND) + BAND) % BAND; const show = b.s < L.green ? 1 : 0; const sc = show * (1 + b.s2 * 1.6);
      dummy.position.set(roadXAt(z) + b.side * (6.5 + b.s2 * 16), 0, z); dummy.scale.set(sc, sc * (.8 + b.s * .6), sc); dummy.rotation.set(0, b.s * 6, 0); dummy.updateMatrix(); trees.setMatrixAt(i, dummy.matrix); trunks.setMatrixAt(i, dummy.matrix) }
    trees.instanceMatrix.needsUpdate = true; trunks.instanceMatrix.needsUpdate = true;
    const lampsOn = L.ruin < .5 && L.space < .5, LS = 18, LSPAN = NL / 2 * LS;
    for (let i = 0; i < NL; i++){ const side = i % 2 ? 1 : -1, z0 = Math.floor(i / 2) * LS, z = zc + 40 - (((z0 - zc) % LSPAN) + LSPAN) % LSPAN;
      dummy.position.set(roadXAt(z) + side * 5.6, 0, z); dummy.scale.setScalar(lampsOn ? 1 : 0); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); lampPoles.setMatrixAt(i, dummy.matrix);
      dummy.position.y = 5.2; dummy.updateMatrix(); lampBulbs.setMatrixAt(i, dummy.matrix) }
    lampPoles.instanceMatrix.needsUpdate = true; lampBulbs.instanceMatrix.needsUpdate = true;
    const crowd = 0;
    if (!D || !D.pedsOff) peds.forEach((p, i) => { const span = 260, z = zc + 40 - (((p.s * span - p.dir * t * 1.3) % span) + span) % span; p.h.visible = p.s3 < crowd;
      p.h.position.set(roadXAt(z) + p.side * (4.1 + p.s2 * 1.3), .16, z); p.h.rotation.y = p.dir > 0 ? Math.PI : 0; animHuman(p.h, t * 5.2 + i, 1) });
    if (D) placeDressing(zc, 1 - dayness());
    clouds.forEach((c) => { c.m.position.set(roadXAt(zc) + ((c.s * 900 + t * 2) % 900) - 450, 70 + c.s2 * 60, zc - 120 - c.s2 * 500); c.m.material.opacity = Math.min(.85, L.cloud * .9) * (1 - L.space); c.m.material.color.copy(L.sky[2]).lerp(new THREE.Color(1, 1, 1), .6) });
    for (let i = 0; i < ND; i++){ const d = dSeed[i]; const show = d.s < L.drones ? DS : 0, cross = i % 3 === 0, dir = i % 2 ? 1 : -1, v = 4 + d.s * 5, span = cross ? 140 : 220;
      const u = ((d.s2 * span + dir * v * t) % span + span) % span - span / 2;
      const z = cross ? zc - 30 - d.s2 * 150 : zc - 70 + u, lane = (d.s3 - .5) * (cross ? 0 : 90);
      dummy.position.set(roadXAt(z) + (cross ? u : lane), 16 + d.s3 * 30 + Math.sin(t * .7 + i) * .25, z);
      dummy.rotation.set(0, cross ? dir * Math.PI / 2 : (dir > 0 ? Math.PI : 0), 0); dummy.rotateX(.1); dummy.scale.setScalar(show); dummy.updateMatrix();
      drones.setMatrixAt(i, dummy.matrix); droneRot.setMatrixAt(i, dummy.matrix); droneLed.setMatrixAt(i, dummy.matrix) }
    drones.instanceMatrix.needsUpdate = droneRot.instanceMatrix.needsUpdate = droneLed.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < NC; i++){ const s = rnd(i + 3000), show = s < L.crystal ? 1 : 0; const z = zc - 30 - rnd(i + 3100) * 200;
      dummy.position.set(roadXAt(z) + (rnd(i + 3200) - .5) * 160, 10 + rnd(i + 3300) * 50 + Math.sin(t + i) * 2, z); dummy.scale.setScalar(show * (1 + s * 4)); dummy.rotation.set(t * .2 + i, t * .3, 0); dummy.updateMatrix(); crystals.setMatrixAt(i, dummy.matrix) }
    crystals.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < NRB; i++){ const b = bSeed[i * 2 % NB]; const z = zc + 50 - (((b.z0 * 1.7 + i - zc) % BAND) + BAND) % BAND; const show = rnd(i + 9100) < L.ruin;
      const sc = show ? .5 + rnd(i + 9200) * 2.4 : 0; dummy.position.set(roadXAt(z) + b.side * (6 + rnd(i + 9300) * 18), sc * .3, z); dummy.scale.set(sc * (1 + rnd(i)), sc * .6, sc); dummy.rotation.set(rnd(i + 1) * 3, rnd(i + 2) * 3, rnd(i + 3) * 3); dummy.updateMatrix(); rubble.setMatrixAt(i, dummy.matrix) }
    rubble.instanceMatrix.needsUpdate = true;
    if (mode === "road"){ for (let i = 0; i < NF; i++){ const show = rnd(i + 4000) < L.fire; const z = zc - 15 - rnd(i + 4100) * 170, side = i % 2 ? 1 : -1;
      if (!fireSpots[i] || fireSpots[i].on !== show || Math.abs(fireSpots[i].z - z) > 30){ fireSpots[i] = { on: show, z }; setFireSpot(i, roadXAt(z) + side * (12 + rnd(i + 4200) * 50), show ? 0 : -1e4, z) } } fireDone() }
    for (let i = 0; i < NF; i++){ const s = rnd(i + 4000), show = s < L.fire ? 1 : 0; const z = zc - 10 - rnd(i + 4100) * 180, side = i % 2 ? 1 : -1;
      dummy.position.set(roadXAt(z) + side * (12 + rnd(i + 4200) * 50), 1 + Math.abs(Math.sin(t * 6 + i)) * .8, z); dummy.scale.set(show * 2.2, show * (2 + Math.abs(Math.sin(t * 9 + i * 3))), show * 2.2); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); fires.setMatrixAt(i, dummy.matrix) }
    fires.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < NN; i++){ const b = bSeed[i * 3]; const z = zc + 60 - (((b.z0 - zc) % BAND) + BAND) % BAND; const show = rnd(i + 5000) < L.neon ? 1 : 0;
      dummy.position.set(roadXAt(z) + b.side * (9 + b.s * 70 - 3), 4 + rnd(i + 5100) * 12, z); dummy.scale.setScalar(show); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); neons.setMatrixAt(i, dummy.matrix) }
    neons.instanceMatrix.needsUpdate = true;
  }

  function applyLook(t){
    const night = 1 - dayness();
    skyU.a.value.copy(L.sky[0]); skyU.b.value.copy(L.sky[1]); skyU.c.value.copy(L.sky[2]); skyU.sunC.value.copy(L.sunC);
    skyU.sunI.value = L.sun; skyU.stars.value = L.stars; skyU.aurora.value = Math.max(L.aurora, L.mind * .6); skyU.time.value = t; skyU.night.value = night * (1 - L.space * .5);
    var h = (simMinutes() / 60) % 24, ang = (h - 6) / 12 * Math.PI; skyU.sunDir.value.set(Math.cos(ang) * .6, Math.max(-.2, Math.sin(ang) * (.25 + L.sunY)), -.8).normalize();
    const horizon = L.sky[2].clone().lerp(L.sky[1], .5).multiplyScalar(lerp(assets.ready.sky ? .85 : 1, assets.ready.sky ? .07 : .2, night));
    fog.color.copy(horizon); fog.density = assets.ready.sky ? (mode === "street" ? .0045 : .0024) + L.fog * .009 : .0025 + L.fog * .014; renderer.setClearColor(horizon);
    hemi.color.copy(L.sky[1]).lerp(new THREE.Color(1, 1, 1), .4); hemi.intensity = lerp(1.15, .22, night) * (L.sun > .05 || night < .5 ? 1 : .7) * (assets.ready.env ? .25 : 1);
    hemi.groundColor.set(0x3a3226).lerp(new THREE.Color(0x2f5a30), L.green * .5);
    sun.color.copy(L.sunC); sun.intensity = L.sun * (assets.ready.env ? 2.6 : 1.8) * (1 - night);
    const sd = skyU.sunDir.value, fc = mode === "street" ? camera.position : walker.position;
    { const ext = mode === "street" ? 42 : 70; if (sun.shadow.camera.right !== ext){ Object.assign(sun.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext }); sun.shadow.camera.updateProjectionMatrix() } }
    sun.target.position.set(fc.x, 0, fc.z - 20); sun.position.set(fc.x + sd.x * 150, Math.max(20, sd.y * 150), fc.z - 20 + sd.z * 150);
    facadeU.uWinC.value.copy(L.winC); facadeU.uLit.value = Math.min(.62, L.winLit * .5 + night * .42) * (1 - L.ruin * .9); facadeU.uRuin.value = L.ruin; facadeU.uNight.value = night; headMat.emissiveIntensity = .25 + night * 3.2; if (leafMat.map) leafMat.color.setRGB(1, 1, 1).lerp(new THREE.Color(1.25, .85, .45), Math.min(.8, L.decay * .7 + L.snow * .4)); tailMat.emissiveIntensity = .35 + night * 2.4; facadeU.uCrystal.value = L.crystal;
    facadeU.uVGreen.value = L.vgreen; facadeU.uDecay.value = Math.max(L.decay, L.ruin * .6); facadeU.uUni.value = L.uni; facadeU.uBurn.value = Math.min(1, Math.max(L.fire * 1.4, L.ruin)); facadeU.uTint.value.copy(L.facT);
    roofMat.color.set(0x4e2a22).lerp(new THREE.Color(0x3d5a2c), L.vgreen * .6).multiplyScalar(1 - L.decay * .35);
    if (assets.ready.sky) skyPick(h);
    ground.material.color.set(assets.ready.tex ? 0x8a8a86 : 0x2b2f2a).lerp(new THREE.Color(0x56704a), L.green * .3).lerp(new THREE.Color(0xe8edf0), L.snow * .8).lerp(new THREE.Color(0x1a1412), L.ruin * .6);
    fires.material.opacity = .75; fireLight.intensity = L.fire * 60 * (1 + Math.sin(t * 13) * .2);
    const ash = Math.max(L.ruin, L.fire * .8); precip.material.opacity = Math.max(L.snow * .85, ash * .55); precip.material.size = ash > L.snow ? .1 : .14; precip.material.color.set(ash > L.snow ? 0x8f8a84 : 0xffffff); rain.material.opacity = Math.min(.55, L.rain * .7);
    const wet = Math.min(1, L.rain * 1.3); roadMat.roughness = 1 - wet * .65; walkMat.roughness = 1 - wet * .5; roadMat.envMapIntensity = (applyLook.ei || 1) * (1 + wet * 2);
    fireU.uTime.value = t; fireU.uScale.value = renderer.domElement.height * .55; fireU.uAmb.value.copy(hemi.color).multiplyScalar(hemi.intensity * .45); fireU.uSunC.value.copy(sun.color).multiplyScalar(Math.min(1.2, sun.intensity * .6));
    DRONE.ledMat.emissiveIntensity = (t * 1.1) % 1 < .12 ? 6 : .4;
    rubbleMat.color.set(0xc9bba8); if (assets.tex.concrete && !rubbleMat.map){ rubbleMat.map = assets.tex.concrete.map; rubbleMat.needsUpdate = true }
    mono.material.metalness = .35; mono.material.roughness = .07;
    const tr = tier >= 2 && L.crystal > .05 ? .92 : 0; if (crystals.material.transmission !== tr){ crystals.material.transmission = tr; crystals.material.needsUpdate = true } crystals.visible = L.crystal > .01;
    neonMat.opacity = Math.min(1, L.neon * 1.2); neonMat.color.setHSL((t * .05) % 1, .95, .55).multiplyScalar(2.6);
    bulbMat.color.set(0x5a5a50).lerp(new THREE.Color(0xffe2a8), Math.min(1, night * 1.6 + .15));
    mono.visible = L.monolith > .05; mono.material.opacity = L.monolith;
    beams.children.forEach((b, i) => { b.material.opacity = Math.max(0, L.scan - .2) * .06; b.position.x = camera.position.x + Math.sin(t * .4 + i * 1.7) * 60; b.position.z = camera.position.z - 40 - i * 30; b.rotation.x = Math.sin(t * .7 + i) * .4 });
    renderer.toneMappingExposure = (assets.ready.env ? lerp(1.3, 1.1, night) : 1.05) + (L.glitch > .05 && Math.random() < L.glitch * .05 ? .8 : 0);
    grade.uniforms.uTime.value = t % 100;
    look.uniforms.uSat.value = 1.04 - L.decay * .3 - L.ruin * .25 - L.fog * .15 + L.neon * .12; look.uniforms.uCon.value = 1.05 + L.ruin * .08 + night * .04;
    look.uniforms.uShadow.value.copy(L.sky[0]).multiplyScalar(.05 + night * .03); look.uniforms.uHigh.value.setRGB(1, 1, 1).lerp(L.sunC, .08 * (1 - night));
    const ei = lerp(1.5, .15, night) * (1 - L.ruin * .3);
    if (Math.abs(ei - (applyLook.ei || 0)) > .02){ applyLook.ei = ei; scene.traverse(o => { const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; ms.forEach(m => { if (m.isMeshStandardMaterial) m.envMapIntensity = ei }) }) }
  }

  // ---------- real assets: skies, image lighting, textures (models and people come next) ----------
  const ABASE = opts.assets || "assets/";
  const assets = { ready: {}, sky: {}, env: {}, tex: {}, models: {}, people: {} };
  const texL = new THREE.TextureLoader(), rgbe = new RGBELoader(), gltfL = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), pmrem = new THREE.PMREMGenerator(renderer);
  let envKey = null;
  function skyPick(h){
    const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) };
    const dayW = sm(6.4, 8, h) * (1 - sm(17.4, 19, h)), nightW = 1 - sm(5, 6.6, h) + sm(19.4, 21, h), duskW = Math.max(0, 1 - dayW - nightW);
    const dayK = (L.cloud + L.rain + L.snow + L.fog * .6) > .7 ? "overcast" : "day";
    const ws = [[dayK, dayW], ["dusk", duskW], ["night", Math.min(1, nightW)]].sort((x, y) => y[1] - x[1]);
    skyU.tSkyA.value = assets.sky[ws[0][0]]; skyU.tSkyB.value = assets.sky[ws[1][0]]; skyU.uSkyMix.value = ws[1][1] / (ws[0][1] + ws[1][1] || 1);
    const lum = L.sky[1].r * .3 + L.sky[1].g * .59 + L.sky[1].b * .11; skyU.uTint.value.copy(L.sky[1]).multiplyScalar(.8 / Math.max(.15, lum));
    if (assets.ready.env && envKey !== ws[0][0]){ envKey = ws[0][0]; scene.environment = assets.env[envKey] }
  }
  const loadTex = (p, srgb) => memo("t" + p + !!srgb, () => texL.loadAsync(ABASE + p)).then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t });
  // facade materials as texture arrays: one layer per wall type, so the shader can pick one per building without seams
  async function loadWalls(list){ const imL = new THREE.ImageLoader();
    const imgs = await Promise.all(list.map(w => Promise.all(["map", "normal", "rough"].map(k => imL.loadAsync(ABASE + w[k])))));
    const mk = (k, size, srgb) => { const c = document.createElement("canvas"); c.width = c.height = size; const x = c.getContext("2d", { willReadFrequently: true }), data = new Uint8Array(size * size * 4 * list.length);
      x.setTransform(1, 0, 0, -1, 0, size); imgs.forEach((set, i) => { x.drawImage(set[k], 0, 0, size, size); data.set(x.getImageData(0, 0, size, size).data, i * size * size * 4) });
      const t = new THREE.DataArrayTexture(data, size, size, list.length); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8;
      if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t };
    const S = tier >= 2 ? 1024 : 512;
    facadeU.tWallA.value = mk(0, S, true); facadeU.tWallN.value = mk(1, S); facadeU.tWallR.value = mk(2, 256);
    facadeU.uWallM.value = list.map(w => w.m).concat(Array(8).fill(1)).slice(0, 8); facadeU.uWalls.value = 1 }
  const prog = (v) => { assets.progress = Math.max(assets.progress || 0, v); emit("progress", assets.progress) };
  async function loadAssets(){
    const man = await memo("man" + ABASE, () => fetch(ABASE + "manifest.json").then(r => r.json())); assets.man = man;
    await Promise.all(Object.entries(man.sky).map(async ([k, p]) => { assets.sky[k] = await loadTex(p, true) }));
    skyU.uHasSky.value = 1; assets.ready.sky = true; prog(.2);
    await Promise.all(Object.entries(man.tex).map(async ([k, m]) => { assets.tex[k] = { map: await loadTex(m.map, true), normal: m.normal && await loadTex(m.normal), rough: m.rough && await loadTex(m.rough) } }));
    const T = assets.tex;
    Object.assign(roadMat, { map: T.asphalt.map, normalMap: T.asphalt.normal, roughnessMap: T.asphalt.rough, roughness: 1 }); roadMat.color.set(0xffffff); roadMat.normalScale.set(.8, .8); roadMat.needsUpdate = true;
    Object.assign(walkMat, { map: T.paving.map, normalMap: T.paving.normal, roughnessMap: T.paving.rough, roughness: 1 }); walkMat.color.set(0xd8d8d4); walkMat.needsUpdate = true;
    const gmap = T.concrete.map.clone(); gmap.repeat.set(280, 280); gmap.needsUpdate = true; ground.material.map = gmap; ground.material.needsUpdate = true;
    facadeU.tBrick.value = T.brick.map; facadeU.tConc.value = T.concrete.map; facadeU.uHasTex.value = 1; assets.ready.tex = true;
    prog(.45); if (man.walls) await loadWalls(man.walls).catch(e => console.warn("walls failed", e)); prog(.6);
    // image-based lighting from the same sky panoramas (prefiltered), so no HDR files are needed
    for (const [k, t] of Object.entries(assets.sky)) assets.env[k] = pmrem.fromEquirectangular(t).texture;
    assets.ready.env = true; emit("assets", "light"); prog(.68);
    if (typeof loadModels === "function") await loadModels(man);
  }
  loadAssets().catch(e => { console.warn("assets failed", e); prog(1) });

  // ---------- real models: street furniture, trees, people ----------
  let D = null, makePerson = null, CL = null, DT = null;
  async function loadModels(man){
    await Promise.all(Object.entries(man.models).map(async ([k, p]) => { assets.models[k] = (await gltfL.parseAsync(await memo("g" + p, () => fetch(ABASE + p).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer() })), ABASE + p.replace(/[^/]*$/, ""))).scene }));
    const people = () => Promise.all(Object.entries(man.people).map(async ([k, p]) => { assets.people[k] = await gltfL.parseAsync(await memo("g" + p, () => fetch(ABASE + p).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer() })), ABASE + p.replace(/[^/]*$/, "")) }));
    buildDressing(); assets.ready.models = true; applyLook.ei = -1; emit("assets", "models"); prog(1);
    people().then(() => buildPeople()).catch(e => console.warn("people failed", e));
  }
  function prep(root, h){ const r = root.clone(true); r.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(r); const k = h ? h / (box.max.y - box.min.y) : 1;
    r.scale.multiplyScalar(k); r.position.y -= box.min.y * k; const w = new THREE.Group(); w.add(r); w.updateMatrixWorld(true); return w }
  function instancify(root, count, parent, shadow = true){ root.updateMatrixWorld(true); const parts = [], zero = new THREE.Matrix4().makeScale(0, 0, 0);
    root.traverse(o => { if (o.isMesh){ const im = new THREE.InstancedMesh(o.geometry, o.material, count); im.castShadow = shadow; im.receiveShadow = true; im.frustumCulled = false;
      for (let i = 0; i < count; i++) im.setMatrixAt(i, zero); parts.push({ im, local: o.matrixWorld.clone() }); parent.add(im) } });
    const m4 = new THREE.Matrix4();
    return { parts, set(i, mat){ for (const p of parts){ m4.multiplyMatrices(mat, p.local); p.im.setMatrixAt(i, m4) } }, hide(i){ for (const p of parts) p.im.setMatrixAt(i, zero) }, done(n){ for (const p of parts){ p.im.instanceMatrix.needsUpdate = true; if (n !== undefined) p.im.count = n } } };
  }
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x9a8a7a, roughness: 1 });
  const trunkGeo2 = new THREE.CylinderGeometry(.13, .22, 3.2, 9); trunkGeo2.translate(0, 1.6, 0);
  function poolTex(){ return canvasTex(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, "rgba(255,220,170,.85)"); g.addColorStop(.45, "rgba(255,200,140,.25)"); g.addColorStop(1, "rgba(255,190,120,0)"); x.fillStyle = g; x.fillRect(0, 0, 128, 128) }) }
  const NTD = 90, NLD = 26;
  function buildDressing(){
    const M = assets.models, T = assets.tex;
    if (T.bark){ Object.assign(barkMat, { map: T.bark.map, normalMap: T.bark.normal, roughnessMap: T.bark.rough }); barkMat.color.set(0xffffff); barkMat.needsUpdate = true }
    D = {
      lamp: instancify(prep(M.street_lamp_01, 5.8), NLD, env),
      trunk: new THREE.InstancedMesh(trunkGeo2, barkMat, NTD),
      trees3: buildTrees().map(t => instancify(t, Math.ceil(NTD / 3), env)),
      bench: instancify(prep(M.painted_wooden_bench), 24, env),
      planter: instancify(prep(M.planter_box_01, .55), 24, env),
      pools: new THREE.InstancedMesh(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: poolTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), NLD),
    };
    D.trunk.castShadow = true; D.trunk.frustumCulled = false; D.trunk.visible = false; env.add(D.trunk); D.pools.frustumCulled = false; env.add(D.pools);
    D.bulbs = []; M.street_lamp_01.traverse(o => { if (o.isMesh && /bulb|glass/i.test(o.material.name)) D.bulbs.push(o.material) });
    lampPoles.visible = lampBulbs.visible = trees.visible = trunks.visible = false;
    DT = detailPools(env, tier >= 2 ? { cornice: 160, shop: 520, bal: 900, ac: 70, lamp: 110, cam: 40, fe: 60 } : tier >= 1 ? { cornice: 140, shop: 360, bal: 500, ac: 30, lamp: 60, cam: 24, fe: 24 } : { cornice: 140, shop: 300, bal: 300, ac: 0, lamp: 0, cam: 0, fe: 0 });
  }
  const mat4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), v4 = new THREE.Vector3(), s4 = new THREE.Vector3(), up4 = new THREE.Vector3(0, 1, 0);
  const at = (x, y, z, ry = 0, sc = 1) => mat4.compose(v4.set(x, y, z), q4.setFromAxisAngle(up4, ry), s4.set(sc, sc, sc));
  function placeDressing(zc, night){
    const lampsOn = L.ruin < .5 && L.space < .5, LS = 18, LSPAN = NL / 2 * LS, lit = Math.min(1, night * 1.4);
    const LSP2 = NLD / 2 * LS;
    for (let i = 0; i < NLD; i++){ const side = i % 2 ? 1 : -1, z0 = Math.floor(i / 2) * LS, z = zc + 30 - (((z0 - zc) % LSP2) + LSP2) % LSP2, x = roadXAt(z) + side * 5.7;
      D.lamp.set(i, at(x, 0, z, side > 0 ? Math.PI : 0)); D.pools.setMatrixAt(i, at(x - side * 1.2, .06, z, 0, lit > .05 ? 1 : 0)) }
    D.lamp.done(lampsOn ? NLD : 0); D.pools.count = lampsOn ? NLD : 0; D.pools.instanceMatrix.needsUpdate = true; D.pools.material.opacity = lit * .9;
    for (const m of D.bulbs){ if (m.emissive){ m.emissive.set(0xffd9a0); m.emissiveIntensity = lampsOn ? lit * 6 : 0 } }
    let k = 0;
    for (let i = 0; i < NT && k < NTD; i++){ const b = tSeed[i]; const z = zc + 60 - (((b.z0 - zc) % BAND) + BAND) % BAND; if (!(b.s < L.green && L.ruin < .7) || z < zc - 260) continue;
      const x = roadXAt(z) + b.side * (7.2 + b.s2 * 8), sc = .85 + b.s2 * .5;
      const tv = D.trees3[k % 3]; tv.set(Math.floor(k / 3), at(x, 0, z, b.s * 6, sc)); k++ }
    D.trunk.count = 0; D.trees3.forEach((tv, v) => tv.done(Math.floor((k - v + 2) / 3)));
    const busy = Math.min(1, L.cityH * L.dens + L.green * .4) * (1 - L.ruin) * (1 - L.space);
    for (let i = 0; i < 24; i++){ const side = i % 2 ? 1 : -1, z0 = Math.floor(i / 2) * 30 + 9, span = 12 * 30, z = zc + 40 - (((z0 - zc) % span) + span) % span, x = roadXAt(z) + side * 5.9;
      if (rnd(i + 8000) > busy){ D.bench.hide(i); D.planter.hide(i); continue }
      D.bench.set(i, at(x, .12, z, side > 0 ? -Math.PI / 2 : Math.PI / 2)); D.planter.set(i, at(x, .12, z - 2.4, side > 0 ? -Math.PI / 2 : Math.PI / 2)) }
    D.bench.done(); D.planter.done();
  }
  // ---------- facade detail: cornices, shopfronts (awnings, signs, shutters, lamps), balconies, AC units, fire escapes, cameras ----------
  // Every attachment is built in a facade frame: +x out of the wall, y up, z along the wall. dressFacade() places them on one building face.
  const SHOPS = ["BAKERY", "PHARMACY", "CAFÉ", "BOOKS", "HARDWARE", "LAUNDRY", "DELI", "FLOWERS", "OPTICIAN", "NOODLES", "BARBER", "GROCER", "TAILOR", "WINE BAR", "REPAIRS", "DENTIST",
    "FISH MARKET", "BICYCLES", "PRINT SHOP", "HOSTEL", "PIZZA", "NEWS", "SHOES", "BANK", "DINER", "RAMEN", "PAWN", "THRIFT", "CLINIC", "ARCADE", "TACOS", "GALLERY"];
  function detailKit(){ if (KIT) return KIT; const M = assets.models;
    const signTex = canvasTex(2048, 1024, (x) => { const pal = [["#1d2a22", "#e8d9b0"], ["#f3efe6", "#1c1c1c"], ["#6d1f1f", "#f6e7c8"], ["#142235", "#d9e6f2"], ["#2b2b2b", "#f2b84b"], ["#e9e1cf", "#7a2e1f"], ["#0f3d3a", "#f1f1e8"], ["#3a2418", "#e6c38a"]];
      const fonts = ["700 64px Georgia, serif", "800 58px 'Helvetica Neue', Arial, sans-serif", "italic 700 62px Georgia, serif", "600 56px 'Courier New', monospace", "900 60px Impact, Arial Black, sans-serif"];
      SHOPS.forEach((n, i) => { const cx = (i % 4) * 512, cy = Math.floor(i / 4) * 128, [bg, fg] = pal[i % pal.length]; x.fillStyle = bg; x.fillRect(cx, cy, 512, 128);
        x.strokeStyle = fg; x.globalAlpha = .35; x.lineWidth = 4; x.strokeRect(cx + 10, cy + 10, 492, 108); x.globalAlpha = 1;
        x.fillStyle = fg; x.font = fonts[i % fonts.length]; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(n, cx + 256, cy + 68, 460) }) });
    const signMat = new THREE.MeshStandardMaterial({ map: signTex, emissiveMap: signTex, emissive: 0xffffff, emissiveIntensity: 0, roughness: .6 });
    signMat.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float aCell;")
      .replace("#include <uv_vertex>", "#include <uv_vertex>\n vec2 cellO = vec2(mod(aCell, 4.0), 7.0 - floor(aCell / 4.0)); vMapUv = (vMapUv + cellO) * vec2(0.25, 0.125); vEmissiveMapUv = vMapUv;") };
    const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
    const merge = (list) => { const g = mergeGeos(list); list.forEach(p => p.dispose()); return g };
    const awn = merge([box(1.3, .04, 1, .65, 0, 0).rotateZ(-.38), box(.03, .26, 1, 1.21, -.6, 0)]);
    const kit = { signTex, signMat,
      geo: { cornice: box(1, 1, 1, 0, .5, 0), awning: awn, sign: new THREE.PlaneGeometry(1, 1).rotateY(Math.PI / 2).translate(.03, 0, 0),
        slab: box(1.15, .16, 1, .575, 0, 0), rail: merge([box(.05, 1.0, 1, 1.12, .58, 0), box(1.12, .05, .05, .56, 1.06, .5), box(1.12, .05, .05, .56, 1.06, -.5)]) },
      mat: { cornice: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .85 }), awning: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .9, side: THREE.DoubleSide }),
        slab: new THREE.MeshStandardMaterial({ color: 0xc9c5bd, roughness: .85 }), rail: new THREE.MeshStandardMaterial({ color: 0x1d2024, metalness: .6, roughness: .45 }) } };
    if (assets.tex.concrete){ kit.mat.cornice.map = assets.tex.concrete.map; kit.mat.cornice.normalMap = assets.tex.concrete.normal; kit.mat.slab.map = assets.tex.concrete.map }
    // models: keep one variant of each, turned so the side that faces out of the wall is +x
    const pick = (root, re, rot = Math.PI / 2) => { const g = new THREE.Group(), r = root.clone(true); r.updateMatrixWorld(true); const kept = [];
      r.traverse(o => { if (o.isMesh && re.test(o.name)) kept.push(o) }); kept.forEach(o => { const m = new THREE.Mesh(o.geometry, o.material); m.matrix.copy(o.matrixWorld); m.matrixAutoUpdate = false; g.add(m) });
      const box3 = new THREE.Box3().setFromObject(g), c = box3.getCenter(new THREE.Vector3()); const w = new THREE.Group(); g.position.set(-c.x, -box3.min.y, -box3.min.z); const t = new THREE.Group(); t.add(g); t.rotation.y = rot; w.add(t); w.updateMatrixWorld(true); return w };
    if (M.exterior_aircon_unit){
      kit.ac = pick(M.exterior_aircon_unit, /^exterior_aircon_unit_[12]$/); kit.acOld = pick(M.exterior_aircon_unit, /rusted/);
      kit.lamp = pick(M.street_lamp_02, /./); kit.shutter = pick(M.rollershutter_door, /^rollershutter_door$/); kit.cam = pick(M.security_camera_01, /./);
      // one floor of fire escape: platform and railing at the floor, stairs down to the floor below
      const fe = M.modular_fire_escape.clone(true); fe.updateMatrixWorld(true); const unit = new THREE.Group();
      const part = (name, dy) => { fe.traverse(o => { if (o.isMesh && o.name === name){ const m = new THREE.Mesh(o.geometry, o.material); m.matrix.copy(o.matrixWorld); m.matrix.premultiply(new THREE.Matrix4().makeTranslation(0, dy, .77)); m.matrixAutoUpdate = false; unit.add(m) } }) };
      part("modular_fire_escape_platform_middle", -4.12); part("modular_fire_escape_railing_middle", -4.12 - .02 - 1.0 + .02); part("modular_fire_escape_stairs", -3.11);
      const t = new THREE.Group(); t.add(unit); t.rotation.y = Math.PI / 2; kit.fe = new THREE.Group(); kit.fe.add(t); kit.fe.updateMatrixWorld(true) }
    return KIT = kit }
  function detailPools(parent, cap){ const k = detailKit(), P = {};
    const im = (geo, mat, n, color) => { const m = new THREE.InstancedMesh(geo, mat, n); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0; if (color) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); parent.add(m); return m };
    P.cornice = im(k.geo.cornice, k.mat.cornice, cap.cornice, true); P.awning = im(k.geo.awning, k.mat.awning, cap.shop, true); P.sign = im(k.geo.sign, k.signMat, cap.shop);
    P.sign.geometry = k.geo.sign.clone(); P.aCell = new THREE.InstancedBufferAttribute(new Float32Array(cap.shop), 1); P.sign.geometry.setAttribute("aCell", P.aCell); P.sign.castShadow = false;
    P.slab = im(k.geo.slab, k.mat.slab, cap.bal); P.rail = im(k.geo.rail, k.mat.rail, cap.bal);
    const gl = (key, n) => { if (!k[key]) return null; const x = instancify(k[key], n, parent); x.n = 0; x.cap = n; return x };
    P.ac = gl("ac", cap.ac); P.acOld = gl("acOld", cap.ac); P.lamp = gl("lamp", cap.lamp); P.shutter = gl("shutter", cap.shop); P.cam = gl("cam", cap.cam); P.fe = gl("fe", cap.fe);
    P.n = {}; P.cap = cap; return P }
  const AWN = [0x2f4a3a, 0x6b2228, 0x1f3550, 0xb08a3a, 0x2a2a2c, 0x9a4a2c, 0xd8d2c4, 0x3e5f6a].map(c => new THREE.Color(c));
  const dm = new THREE.Matrix4(), dq = new THREE.Quaternion(), dv = new THREE.Vector3(), ds = new THREE.Vector3(), dE = new THREE.Euler(), dYup = new THREE.Vector3(0, 1, 0);
  function dBegin(P){ P.n = { cornice: 0, awning: 0, sign: 0, slab: 0, rail: 0 }; for (const key of ["ac", "acOld", "lamp", "shutter", "cam", "fe"]) if (P[key]) P[key].n = 0 }
  function dEnd(P){ for (const key of ["cornice", "awning", "sign", "slab", "rail"]){ const m = P[key]; m.count = P.n[key]; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true }
    P.aCell.needsUpdate = true; for (const key of ["ac", "acOld", "lamp", "shutter", "cam", "fe"]) if (P[key]) P[key].done(P[key].n) }
  const dPut = (P, key, m, col) => { const im = P[key], n = P.n[key]; if (n >= im.instanceMatrix.count) return -1; im.setMatrixAt(n, m); if (col && im.instanceColor) im.setColorAt(n, col); P.n[key] = n + 1; return n };
  // base: building position and turn (no scale). nx: which x face (+1 or -1) looks onto the street. typ: 0 glass, 1 brick, 2 masonry/concrete
  function dressFacade(P, base, wx, wz, h, typ, nx, seed, o){
    const fz = (u) => nx > 0 ? wz / 2 - u : u - wz / 2, out = nx > 0 ? 0 : Math.PI;
    const at2 = (u, y, sx = 1, sy = 1, sz = 1, push = 0) => { dv.set(nx * (wx / 2 + push), y, fz(u)); dq.setFromAxisAngle(dYup, out); ds.set(sx, sy, sz); return dm.compose(dv, dq, ds).premultiply(base) };
    const r = (k) => rnd(seed * 131 + k);
    // cornice over the roofline
    if (h > 5) { dv.set(0, h - (typ ? .35 : .15), 0); dq.identity(); ds.set(wx + (typ ? .55 : .12), typ ? .55 : .3, wz + (typ ? .55 : .12)); dPut(P, "cornice", dm.compose(dv, dq, ds).premultiply(base), typ ? o.stone : o.metal) }
    if (!typ) return;
    // shopfronts: one per 3 m bay of the ground floor
    const bays = Math.floor(wz / 3), shopsOn = o.shops;
    for (let b = 0; b < bays && shopsOn; b++){ const u = (b + .5) * 3, rr = r(b + 7);
      if (rr < .82){ if (o.awn && r(b + 9) < .7) dPut(P, "awning", at2(u, 3.62, 1, 1, 2.7), AWN[Math.floor(r(b + 11) * AWN.length)]);
        const n = dPut(P, "sign", at2(u, 3.93, 1, .46, 2.3)); if (n >= 0) P.aCell.array[n] = Math.floor(r(b + 13) * SHOPS.length);
        if (P.shutter && (o.shut > r(b + 15))) P.shutter.n < P.shutter.cap && P.shutter.set(P.shutter.n++, at2(u, .42, 1, 1.32, 2.5, -.02));
        if (P.lamp && b % 2 === 0 && o.lamps) P.lamp.n < P.lamp.cap && P.lamp.set(P.lamp.n++, at2(u + 1.45, 2.7, .7, .7, .7)) } }
    const fh = typ === 1 ? 3.3 : 3.6, bw = typ === 1 ? 3.0 : 4.2, floors = Math.floor(h / fh), cols = Math.floor(wz / bw);
    if (o.far) return;
    // balconies on some masonry residential blocks
    if (typ === 2 && r(1) < o.bal) for (let f = 2; f < floors - 1; f++) for (let c = 0; c < cols; c++){ if ((c + (r(2) < .5 ? 0 : 1)) % 2) continue;
      const u = (c + .5) * bw, y = f * fh + .05; dPut(P, "slab", at2(u, y, 1, 1, 2.6)); dPut(P, "rail", at2(u, y, 1, 1, 2.6)) }
    // AC units under a few windows
    const acP = o.decay > .4 ? P.acOld : P.ac;
    if (acP) for (let f = 2; f < Math.min(floors, 12); f++) for (let c = 0; c < cols; c++) if (r(f * 17 + c + 40) < .1 && acP.n < acP.cap) acP.set(acP.n++, at2((c + .5) * bw + .55, f * fh + .3 * fh - .62, 1, 1, 1));
    // a fire escape up one column of older brick buildings
    if (P.fe && typ === 1 && r(3) < .55 && floors > 3){ const c = Math.floor(r(4) * cols), u = (c + .5) * bw; const s = fh / 4.0;
      for (let f = 2; f < Math.min(floors, 10) && P.fe.n < P.fe.cap; f++) P.fe.set(P.fe.n++, at2(u, f * fh, s, s, s)) }
    // cameras at the corners where surveillance is high
    if (P.cam && o.scan > .25 && r(5) < o.scan) for (const u of [.4, wz - .4]) if (P.cam.n < P.cam.cap) P.cam.set(P.cam.n++, at2(u, 4.7, 1.2, 1.2, 1.2));
  }
  function detailOpts(night, far){ return { stone: new THREE.Color(0xd8d2c6).lerp(L.facT, .25), metal: new THREE.Color(0x2a2d31), shops: L.ruin < .6 && L.space < .5, awn: L.decay < .7,
    shut: Math.min(1, L.decay * 1.2 + L.ruin + L.fire * 1.2 + night * .35), lamps: L.ruin < .5, bal: .55 * (1 - L.uni * .6), decay: Math.max(L.decay, L.ruin), scan: L.scan, far } }
  // ---------- trees: a branching trunk with clusters of leaf cards (leaf photos from Poly Haven, cut out on a canvas) ----------

  function leafCluster(img){ const W = img.width, H = img.height, sc = document.createElement("canvas"); sc.width = W; sc.height = H; const sx = sc.getContext("2d", { willReadFrequently: true }); sx.drawImage(img, 0, 0);
    const d = sx.getImageData(0, 0, W, H); for (let i = 0; i < d.data.length; i += 4){ const m = Math.max(d.data[i], d.data[i + 1], d.data[i + 2]); d.data[i + 3] = Math.max(0, Math.min(255, (m - 20) * 7)) } sx.putImageData(d, 0, 0);
    const k = W / 512, crops = [[8, 10, 76, 252], [84, 10, 88, 190], [184, 14, 66, 176], [264, 22, 72, 168], [354, 10, 68, 200], [8, 320, 86, 186], [110, 296, 72, 216], [216, 310, 74, 196]];
    return canvasTex(512, 512, (x) => { for (let n = 0; n < 150; n++){ const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 205, cx = 256 + Math.cos(a) * r, cy = 256 + Math.sin(a) * r * .9;
      const [x0, y0, w, h] = crops[n % crops.length], s = (.26 + Math.random() * .2) * (1 - r / 600); x.save(); x.translate(cx, cy); x.rotate(Math.random() * Math.PI * 2); x.filter = `brightness(${.55 + .6 * (r / 205) + Math.random() * .2})`;
      x.drawImage(sc, x0 * k, y0 * k, w * k, h * k, -w * s / 2, -h * s, w * s, h * s); x.restore() } }) }
  function makeTree(seed){ const R = (k) => rnd(seed * 97 + k), wood = [], cards = [], ends = [], H = 3 + R(1) * 1.8;
    const limb = (a, b, r0, r1) => { const len = a.distanceTo(b), g = new THREE.CylinderGeometry(r1, r0, len, 7, 1, true); g.translate(0, len / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())); g.translate(a.x, a.y, a.z); wood.push(g) };
    const top = new THREE.Vector3((R(2) - .5) * .4, H, (R(3) - .5) * .4); limb(new THREE.Vector3(0, 0, 0), top, .2, .11);
    const nb = 5 + Math.floor(R(4) * 3);
    for (let i = 0; i < nb; i++){ const y0 = H * (.5 + .45 * R(10 + i)), a = i / nb * Math.PI * 2 + R(20 + i), tilt = .55 + R(30 + i) * .45, len = 1.5 + R(40 + i) * 1.3;
      const s = new THREE.Vector3(top.x * y0 / H, y0, top.z * y0 / H), e = s.clone().add(new THREE.Vector3(Math.cos(a) * Math.sin(tilt), Math.cos(tilt), Math.sin(a) * Math.sin(tilt)).multiplyScalar(len));
      limb(s, e, .08, .035); ends.push(e);
      const m = s.clone().lerp(e, .6), e2 = m.clone().add(new THREE.Vector3(Math.cos(a + 1) * .7, .6, Math.sin(a + 1) * .7)); limb(m, e2, .035, .02); ends.push(e2) }
    ends.push(top.clone().add(new THREE.Vector3(0, 1.1, 0))); const c = new THREE.Vector3(0, H + .6, 0);
    for (const e of ends) for (let j = 0; j < 9; j++){ const s = 1.1 + R(100 + cards.length) * .7, g = new THREE.PlaneGeometry(s, s);
      g.rotateX(R(200 + cards.length) * Math.PI); g.rotateY(R(300 + cards.length) * Math.PI * 2); g.rotateZ((R(400 + cards.length) - .5) * 1.4);
      g.translate(e.x + (R(500 + cards.length) - .5) * 1.3, e.y + (R(600 + cards.length) - .3) * 1.0, e.z + (R(700 + cards.length) - .5) * 1.3);
      const p = g.attributes.position, n = g.attributes.normal; for (let v = 0; v < p.count; v++){ const d = new THREE.Vector3(p.getX(v), p.getY(v), p.getZ(v)).sub(c).normalize(); n.setXYZ(v, d.x, d.y, d.z) } cards.push(g) }
    const wg = mergeGeos(wood), lg = mergeGeos(cards); wood.forEach(g => g.dispose()); cards.forEach(g => g.dispose());
    const grp = new THREE.Group(), wm = new THREE.Mesh(wg, barkMat), lm = new THREE.Mesh(lg, leafMat); wm.castShadow = lm.castShadow = true; lm.receiveShadow = true; grp.add(wm, lm); grp.updateMatrixWorld(true); return grp }
  function buildTrees(){ if (TREES) return TREES; const L0 = assets.tex.leaves;
    if (L0 && L0.map && L0.map.image){ leafMat.map = leafCluster(L0.map.image); leafMat.needsUpdate = true } else leafMat.color.set(0x3f6a2c);
    return TREES = [0, 1, 2].map(makeTree) }
  // ---------- street furniture for the street view: kerbs, markings, manholes, hydrants, bins, utility boxes, poles and wires ----------
  // ---------- street props drawn on canvases: digital billboard ads, hologram cards, banners; and a bicycle ----------
  let SPROPS = null;
  function streetProps(){ if (SPROPS) return SPROPS;
    const ADS = [["NOVA", "Sleep, optimised.", "#0b1d3a", "#3b6cff", "#f4f6ff"], ["KAIRO", "Your health twin is ready", "#06261f", "#22c8a0", "#eafff8"], ["AURA", "See more. Know more.", "#2a0b3d", "#c04bff", "#fbeaff"],
      ["fresh·cart", "Groceries in 9 minutes", "#f2efe6", "#ff5a1f", "#1d1d1d"], ["MERIDIAN", "Banking that thinks ahead", "#101418", "#d6b26a", "#f4efe2"], ["HALO", "An assistant for every room", "#f4f6f8", "#111827", "#111827"],
      ["VERDANT", "Clean air, by subscription", "#0d2a12", "#7bd36a", "#effbe9"], ["LOOP", "Insurance that learns you", "#1a1a1a", "#ffd23f", "#fafafa"]];
    const ads = ADS.map(([brand, line, bg, ac, fg], i) => canvasTex(640, 384, (x, W, H) => { const gr = x.createLinearGradient(0, 0, W, H); gr.addColorStop(0, bg); gr.addColorStop(1, ac); x.fillStyle = bg; x.fillRect(0, 0, W, H);
      x.globalAlpha = .9; x.fillStyle = gr; x.beginPath(); x.arc(W * (.72 + (i % 3) * .06), H * .5, H * (.42 + (i % 2) * .1), 0, Math.PI * 2); x.fill(); x.globalAlpha = .35; x.beginPath(); x.arc(W * .9, H * .15, H * .22, 0, Math.PI * 2); x.fillStyle = ac; x.fill(); x.globalAlpha = 1;
      x.fillStyle = fg; x.textBaseline = "alphabetic"; x.font = `800 ${i % 2 ? 76 : 84}px 'Helvetica Neue', Arial, sans-serif`; x.fillText(brand, 36, 150, W * .62);
      x.font = "500 30px 'Helvetica Neue', Arial, sans-serif"; x.globalAlpha = .9; x.fillText(line, 38, 200, W * .58); x.globalAlpha = 1;
      x.fillStyle = ac; x.fillRect(38, 236, 120, 6); x.font = "600 22px 'Helvetica Neue', Arial, sans-serif"; x.fillStyle = fg; x.globalAlpha = .7; x.fillText("Learn more  →", 38, 330); x.globalAlpha = 1 }));
    const holo = [0, 1, 2].map(k => canvasTex(512, 320, (x, W, H) => { x.clearRect(0, 0, W, H); const c = "rgba(140,225,255,"; x.strokeStyle = c + ".95)"; x.lineWidth = 4;
      x.beginPath(); x.roundRect ? x.roundRect(8, 8, W - 16, H - 16, 26) : x.rect(8, 8, W - 16, H - 16); x.stroke(); x.fillStyle = c + ".14)"; x.fill();
      x.fillStyle = c + ".95)"; x.font = "600 34px 'Helvetica Neue', Arial, sans-serif"; x.fillText(["Route to work", "Your day", "Nearby"][k], 34, 64);
      x.font = "400 22px 'Helvetica Neue', Arial, sans-serif"; x.fillStyle = c + ".7)"; ["12 min · light traffic", "Meeting with Dana at 10:30", "Coffee: 2 min walk"].forEach((t, j) => x.fillText(t, 34, 110 + j * 40));
      x.strokeStyle = c + ".9)"; x.lineWidth = 10; x.beginPath(); x.arc(W - 92, H - 96, 52, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (.35 + k * .2)); x.stroke(); x.strokeStyle = c + ".25)"; x.beginPath(); x.arc(W - 92, H - 96, 52, 0, Math.PI * 2); x.stroke();
      for (let y = 0; y < H; y += 4){ x.fillStyle = "rgba(0,0,0,.18)"; x.fillRect(0, y, W, 1) } }));
    const banner = canvasTex(256, 768, (x, W, H) => { x.fillStyle = "#7d1418"; x.fillRect(0, 0, W, H); x.fillStyle = "#c9a64b"; x.fillRect(0, 0, W, 18); x.fillRect(0, H - 60, W, 10); x.fillRect(18, 0, 6, H); x.fillRect(W - 24, 0, 6, H);
      x.strokeStyle = "#e0c06a"; x.lineWidth = 10; x.beginPath(); x.arc(W / 2, 250, 78, 0, Math.PI * 2); x.stroke(); x.fillStyle = "#e0c06a"; x.beginPath(); x.ellipse(W / 2, 250, 52, 26, 0, 0, Math.PI * 2); x.fill();
      x.fillStyle = "#7d1418"; x.beginPath(); x.arc(W / 2, 250, 16, 0, Math.PI * 2); x.fill(); x.fillStyle = "#e9d7a8"; x.font = "700 40px Georgia, serif"; x.textAlign = "center"; x.fillText("ONE", W / 2, 440); x.fillText("PEOPLE", W / 2, 490) });
    // bicycle, length along z: wheels, frame tubes, bars, saddle
    const tube = (a, b, r) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), 6);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); g.translate(...A.clone().add(B).multiplyScalar(.5).toArray()); return g };
    const wR = .34, rear = [0, wR, -.52], front = [0, wR, .52], bb = [0, .3, -.06], seat = [0, .86, -.2], head = [0, .84, .38];
    const frame = mergeGeos([tube(rear, bb, .016), tube(rear, seat, .014), tube(bb, seat, .02), tube(bb, head, .022), tube(seat, head, .02), tube(head, front, .018), tube(head, [0, 1.0, .34], .018),
      tube([-.24, 1.0, .34], [.24, 1.0, .34], .014), new THREE.BoxGeometry(.12, .04, .26).translate(0, .93, -.24), tube(seat, [0, .93, -.24], .012), new THREE.CylinderGeometry(.08, .08, .02, 16).rotateZ(Math.PI / 2).translate(0, .3, -.06)]);
    const wheels = mergeGeos([new THREE.TorusGeometry(wR, .022, 8, 32).rotateY(Math.PI / 2).translate(...rear), new THREE.TorusGeometry(wR, .022, 8, 32).rotateY(Math.PI / 2).translate(...front),
      ...[rear, front].flatMap(c => Array.from({ length: 8 }, (_, k) => tube(c, [0, c[1] + Math.sin(k * Math.PI / 4) * (wR - .02), c[2] + Math.cos(k * Math.PI / 4) * (wR - .02)], .004)))]);
    return SPROPS = { ads, holo, banner, frame, wheels }
  }
  // ---------- destruction: debris piles against the facades, litter, scorch marks, fires on wrecks and debris, smoke columns over the roofs ----------
  let SCORCH = null;
  function destruction(g, props, wrecks, keep){ const M = assets.models, add = (m, x, y, z) => { m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m };
    const fire = props.has("fire"), ruins = props.has("ruins");
    // heaps of broken concrete against the buildings, highest in the middle
    const NPILE = 10, chunks = new THREE.InstancedMesh(rubbleGeo, rubbleMat, NPILE * 26); let n = 0; const piles = [];
    for (let k = 0; k < NPILE; k++){ const side = k % 2 ? 1 : -1, cz = -6 - k * 11 - rnd(k + 900) * 4, cx = side * (7.6 + rnd(k + 901) * .8), R = 1.6 + rnd(k + 902) * 1.6; piles.push([cx, cz, R]);
      for (let c = 0; c < 26; c++){ const a = rnd(k * 31 + c) * 6.28, r = Math.sqrt(rnd(k * 37 + c + 5)) * R, hgt = (1 - r / R) * R * .55, sc = .35 + rnd(k * 41 + c) * .75 * (1 - r / R * .5);
        mat4.compose(v4.set(cx + Math.cos(a) * r, hgt * rnd(k * 43 + c) + sc * .12, cz + Math.sin(a) * r * 1.4), q4.setFromEuler(new THREE.Euler(rnd(c + k) * 3, rnd(c * 2 + k) * 3, rnd(c * 3 + k) * 3)), s4.set(sc, sc, sc)); chunks.setMatrixAt(n++, mat4) } }
    chunks.count = n; chunks.castShadow = chunks.receiveShadow = true; g.add(chunks);
    // litter: bags, tyres, boxes, barrels, crates, wheel rims
    const litter = ["trashbag", "old_tyre", "cardboard_box_01", "Barrel_01", "wooden_crate_01", "rusted_wheel_rim_01"].filter(k => M[k]).map(k => prep(M[k]));
    if (litter.length) for (let i = 0; i < 26; i++){ const it = litter[i % litter.length].clone(), side = rnd(i + 950) < .5 ? -1 : 1;
      const x = rnd(i + 951) < .75 ? side * (5.4 + rnd(i + 952) * 3.2) : side * (3.6 + rnd(i + 953) * 1.2), z = -3 - rnd(i + 954) * 80; add(it, x, rnd(i) < .7 && Math.abs(x) > 5.2 ? .18 : 0, z);
      it.rotation.set(i % 6 === 1 && rnd(i + 3) < .5 ? Math.PI / 2 : 0, rnd(i + 955) * 6.28, 0); it.scale.multiplyScalar(.85 + rnd(i + 956) * .4) }
    if (M.dead_tree_trunk && ruins) for (let i = 0; i < 2; i++){ const t = add(prep(M.dead_tree_trunk), (i ? 1 : -1) * 6.2, .18, -22 - i * 31); t.rotation.set(0, rnd(i) * 6, (rnd(i + 1) - .5) * .3) }
    // scorch marks: soft-edged black stains on the road
    if (!SCORCH) SCORCH = canvasTex(256, 256, (x) => { const r = x.createRadialGradient(128, 128, 10, 128, 128, 128); r.addColorStop(0, "rgba(0,0,0,.95)"); r.addColorStop(.55, "rgba(0,0,0,.6)"); r.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = r; x.fillRect(0, 0, 256, 256);
      for (let k = 0; k < 400; k++){ x.fillStyle = `rgba(0,0,0,${Math.random() * .25})`; const a = Math.random() * 6.28, d = 60 + Math.random() * 70; x.beginPath(); x.arc(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 2 + Math.random() * 7, 0, 6.28); x.fill() } });
    keep.add(SCORCH); const scorchM = new THREE.MeshStandardMaterial({ color: 0x050403, roughness: 1, transparent: true, alphaMap: SCORCH, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }); scorchM.alphaMap.colorSpace = THREE.NoColorSpace;
    const scorch = (x, z, r) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2).rotateX(-Math.PI / 2), scorchM); m.position.set(x, .03, z); m.rotation.y = rnd(x * 7 + z) * 6; m.receiveShadow = true; g.add(m) };
    // fires: on wrecks first, then on the debris piles; plus smoke columns rising behind the roofs
    for (let i = 0; i < NF; i++) setFireSpot(i, 0, -1e4, 0);
    let f = 0; const lightAt = [];
    if (fire){ for (const [x, z] of wrecks.slice(0, 3)){ setFireSpot(f++, g.position.x + x, .55, g.position.z + z, 1.25); scorch(x, z, 3.2); lightAt.push([x, z, 1.25]) }
      for (const [x, z, R] of piles.slice(0, 7 - f)){ const sz = .7 + R * .25; setFireSpot(f++, g.position.x + x, R * .35, g.position.z + z, sz); scorch(x * .85, z, R * 1.4); lightAt.push([x, z, sz]) } }
    else for (const [x, z] of wrecks.slice(0, 4)) scorch(x, z, 2.8);
    for (let k = 0; k < 4; k++){ const side = k % 2 ? 1 : -1; setFireSpot(f++, g.position.x + side * (30 + rnd(k + 970) * 40), fire ? 6 : 14, g.position.z - 60 - k * 45 - rnd(k + 971) * 20, fire ? 3.2 : 2.6) }
    fireDone();
    lightAt.slice(0, 4).forEach(([x, z, sz], i) => { const fl = new THREE.PointLight(0xff7a2a, 0, 22 * sz, 1.6); fl.position.set(x, 1.4 * sz + .5, z); fl.userData.fire = { k: i, s: sz };
      if (tier >= 2 && i < 2){ fl.castShadow = true; fl.shadow.mapSize.set(512, 512); fl.shadow.bias = -.002 } g.add(fl) });
  }
  // ---------- facade kit (Poly Haven modular_urban_apartments_facade): real 3 m wall panels with window inserts, piers, base, string courses, crown ----------
  // Modules are drawn in a local frame: x runs -3..0 along the wall, y up, +z out of the wall.
  let KITP = null;
  function kitParts(){ if (KITP) return KITP; const root = assets.models.modular_urban_apartments_facade; if (!root) return null; const parts = {};
    root.traverse(o => { if (!o.name || parts[o.name] || !/^(wall_|window_|door_|base_|dado_|cornice_|crown_)/.test(o.name)) return; const list = [];
      o.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(o.matrixWorld).invert();
      o.traverse(m => { if (m.isMesh) list.push({ geo: m.geometry, mat: m.material, local: new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld) }) }); if (list.length) parts[o.name] = list });
    const glass = new THREE.MeshPhysicalMaterial({ color: 0x0a0d10, roughness: .06, metalness: 0, clearcoat: .6, envMapIntensity: 1.1 });
    const lit = new THREE.MeshStandardMaterial({ color: 0x15120e, roughness: .2, emissive: 0xffc98a, emissiveIntensity: 0 });
    for (const list of Object.values(parts)) for (const it of list){ if (/glass/.test(it.mat.name)){ it.glass = true } if (/plaster/.test(it.mat.name)) it.plaster = true }
    return KITP = { parts, glass, lit } }
  // place a facade on one building face. base: building face frame (origin at one end of the face, +z out to the street); W, floors; returns the roof height
  function kitFacade(out, base, W, floors, seed, litP){ const K = kitParts(), r = (k) => rnd(seed * 71 + k), n = Math.max(1, Math.floor((W - .3) / 3.25)), used = n * 3 + (n + 1) * .25, u0 = (W - used) / 2;
    const tint = new THREE.Color().setHSL(.08 + r(1) * .05, .05 + r(2) * .16, .7 + r(3) * .14), wt = ["small", "large", "double"][Math.floor(r(4) * 3)];
    const put = (name, x, y, lit) => { const P = K.parts[name]; if (!P) return; const m = new THREE.Matrix4().makeTranslation(x, y, .02).premultiply(base); for (const it of P) (out[name + "|" + P.indexOf(it)] = out[name + "|" + P.indexOf(it)] || { it, mats: [], cols: [], lit: [] }).mats.push(m), out[name + "|" + P.indexOf(it)].cols.push(tint), out[name + "|" + P.indexOf(it)].lit.push(lit) };
    const door = Math.floor(n / 2);
    for (let c = 0; c < n; c++){ const x = u0 + .25 + c * 3.25 + 3;
      put(c === door ? "wall_door_centered_large_01" : "wall_door_window_small_01", x, 0); put(c === door ? "door_centered_large_01" : "door_window_small_01", x, 0, r(10 + c) < litP);
      put("base_standard_01", x, 0); put("dado_standard_standard_01", x, 3);
      for (let f = 1; f < floors; f++){ const v = f === floors - 1 ? "03" : f === 1 ? "02" : "01", y = f * 3; put(`wall_window_centered_${wt}_${v}`, x, y); put(`window_centered_${wt}_${v}`, x, y, r(20 + c * 31 + f) < litP); if (f > 1) put("cornice_standard_standard_01", x, y) }
      put("crown_standard_standard_01", x, floors * 3) }
    for (let c = 0; c <= n; c++){ const x = u0 + .125 + c * 3.25; for (let f = 0; f < floors; f++) put("wall_pier_standard_01", x, f * 3); put("crown_pier_pedestal_01", x, floors * 3); put("dado_pier_pedestal_01", x, 3) }
    return floors * 3 + .75 }
  function kitBuild(out, parent){ const K = kitParts(); const meshes = [];
    for (const { it, mats, cols, lit } of Object.values(out)){
      const groups = it.glass ? [[mats.filter((_, i) => !lit[i]), K.glass], [mats.filter((_, i) => lit[i]), K.lit]] : [[mats, it.mat]];
      for (const [ms, mat] of groups){ if (!ms.length) continue; const im = new THREE.InstancedMesh(it.geo, mat, ms.length); im.castShadow = !it.glass; im.receiveShadow = true; im.frustumCulled = false;
        ms.forEach((m, i) => { im.setMatrixAt(i, new THREE.Matrix4().multiplyMatrices(m, it.local)); if (it.plaster) im.setColorAt(i, cols[mats.indexOf(m)] || cols[i]) }); parent.add(im); meshes.push(im) } }
    return meshes }
  function streetFurniture(g, w, props, keep, park){
    const add = (m, x, y, z) => { m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m };
    const kerbMat = new THREE.MeshStandardMaterial({ color: 0xb9b6ae, roughness: .85, map: assets.tex.concrete ? assets.tex.concrete.map : null });
    for (const s of [-1, 1]) add(new THREE.Mesh(new THREE.BoxGeometry(.32, .22, 140), kerbMat), s * 5.1, .1, -50);
    const markMat = new THREE.MeshStandardMaterial({ color: 0xe9e6dc, roughness: .7, polygonOffset: true, polygonOffsetFactor: -2 });
    if (L.decay > .5) markMat.color.set(0x9a978f);
    const dash = new THREE.PlaneGeometry(.13, 3).rotateX(-Math.PI / 2), nD = 18, dashes = new THREE.InstancedMesh(dash, markMat, nD + 18);
    let k = 0; if (!park) for (let i = 0; i < nD; i++) dashes.setMatrixAt(k++, at(0, .02, -i * 7.5));
    for (let i = 0; i < 9; i++) dashes.setMatrixAt(k++, mat4.compose(v4.set(-3.6 + i * .9, .021, -64), q4.identity(), s4.set(4, 1, 1)));
    for (const s of [-1, 1]) dashes.setMatrixAt(k++, mat4.compose(v4.set(s * 4.6, .02, -50), q4.identity(), s4.set(.8, 1, 46)));
    dashes.count = k; dashes.receiveShadow = true; g.add(dashes);
    const hole = new THREE.MeshStandardMaterial({ color: 0x2c2c2c, metalness: .7, roughness: .5, polygonOffset: true, polygonOffsetFactor: -2 });
    for (const [x, z] of [[1.8, -12], [-2.2, -41], [1.2, -77]]) add(new THREE.Mesh(new THREE.CircleGeometry(.38, 24).rotateX(-Math.PI / 2), hole), x, .02, z);
    for (let i = 0; i < 10; i++) add(new THREE.Mesh(new THREE.BoxGeometry(.4, .02, .9), hole), (i % 2 ? 1 : -1) * 4.75, .02, -6 - i * 13);
    const M = assets.models, ruins = props.has("ruins");
    const pickX = (root, keepFn) => { const grp = new THREE.Group(), r = root.clone(true); r.updateMatrixWorld(true); const b = new THREE.Box3(), c = new THREE.Vector3();
      r.traverse(o => { if (o.isMesh){ b.setFromObject(o); b.getCenter(c); if (keepFn(o, c)){ const m = new THREE.Mesh(o.geometry, o.material); m.matrix.copy(o.matrixWorld); m.matrixAutoUpdate = false; m.castShadow = true; grp.add(m) } } });
      const bx = new THREE.Box3().setFromObject(grp), cc = bx.getCenter(new THREE.Vector3()); grp.position.set(-cc.x, -bx.min.y, -cc.z); const w2 = new THREE.Group(); w2.add(grp); return w2 };
    const aged = L.decay > .4 || ruins;
    if (M.fire_hydrant){ const hy = pickX(M.fire_hydrant, (o, c) => aged ? c.x > 0 : c.x < 0); for (const [x, z] of [[-5.65, -15], [5.65, -47]]) add(hy.clone(), x, .18, z).rotation.y = Math.PI / 2 }
    if (M.metal_trash_can){ const bin = pickX(M.metal_trash_can, (o, c) => aged ? /rust/.test(o.name) && !/lid/.test(o.name) : !/rust|lid/.test(o.name)); for (let i = 0; i < 4; i++) add(bin.clone(), (i % 2 ? 1 : -1) * 5.75, .18, -5 - i * 23).rotation.y = rnd(i + 31) * 6 }
    if (M.utility_box_01) for (let i = 0; i < 2; i++) add(prep(M.utility_box_01), (i ? 1 : -1) * 8.6, .18, -27 - i * 31).rotation.y = i ? -Math.PI / 2 : Math.PI / 2;
    if (M.concrete_road_barrier && (ruins || props.has("checkpoint") || L.wall > .3 || L.scan > .6)) for (let i = 0; i < 6; i++) add(prep(M.concrete_road_barrier), -3 + i * 1.6, 0, -30).rotation.y = (rnd(i + 51) - .5) * (ruins ? .8 : .05);
    // wooden poles and sagging overhead wires, on streets that still look like today
    if (techAt(w.year, L.pace) < .5 && !ruins && L.space < .5){ const poleMat = new THREE.MeshStandardMaterial({ color: 0x4a3f34, roughness: .9, map: assets.tex.bark ? assets.tex.bark.map : null }), wireMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: .6 });
      const tops = { "-1": [], "1": [] };
      for (let i = 0; i < 6; i++) for (const s of [-1, 1]){ const z = -4 - i * 24 - (s > 0 ? 12 : 0); add(new THREE.Mesh(new THREE.CylinderGeometry(.11, .15, 9, 8).translate(0, 4.5, 0), poleMat), s * 5.55, 0, z);
        add(new THREE.Mesh(new THREE.BoxGeometry(1.8, .12, .12), poleMat), s * 5.55, 8.3, z); tops[s].push(z) }
      for (const s of [-1, 1]){ const tubes = []; for (let i = 1; i < tops[s].length; i++) for (const dx of [-.75, 0, .75]){ const z0 = tops[s][i - 1], z1 = tops[s][i], pts = [];
          for (let t = 0; t <= 8; t++){ const u = t / 8; pts.push(new THREE.Vector3(s * 5.55 + dx, 8.4 - Math.sin(u * Math.PI) * .55, z0 + (z1 - z0) * u)) } tubes.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, .014, 4)) }
        const wm = new THREE.Mesh(mergeGeos(tubes), wireMat); tubes.forEach(t => t.dispose()); g.add(wm) } }
  }
  function buildPeople(){
    const P = assets.people, sol = P.soldier, mic = P.michelle; if (!sol || !mic) return;
    // Soldier's clips drive both rigs (same Mixamo skeleton). Michelle gets rotations only, without the hips, whose rest pose differs.
    const keep = (c, hips) => { const k = c.clone(); k.tracks = k.tracks.filter(t => t.name.endsWith(".quaternion") && (hips || !/Hips\.quaternion$/.test(t.name))); return k };
    const clip = (n) => sol.animations.find(a => a.name === n);
    CL = { 1: { walk: clip("Walk"), idle: clip("Idle"), run: clip("Run") }, 0: { walk: keep(clip("Walk")), idle: keep(clip("Idle")), run: keep(clip("Run")) } };
    const heightOf = (o) => { o.updateMatrixWorld(true); let top = -1e9, bot = 1e9; const v = new THREE.Vector3();
      o.traverse(n => { if (n.isBone){ n.getWorldPosition(v); if (/HeadTop_End|Head$/.test(n.name)) top = Math.max(top, v.y); if (/ToeBase|Toe_End|Foot$/.test(n.name)) bot = Math.min(bot, v.y) } });
      return top > -1e9 ? { h: top - bot + .06, bot } : null };
    makePerson = (kind) => { const src = kind ? sol : mic; const o = SkeletonUtils.clone(src.scene); const g = new THREE.Group(); g.add(o);
      const mixer = new THREE.AnimationMixer(o), C2 = CL[kind], a = { walk: mixer.clipAction(C2.walk), idle: mixer.clipAction(C2.idle), run: mixer.clipAction(C2.run) };
      Object.values(a).forEach(x => x.play()); a.idle.setEffectiveWeight(1); a.walk.setEffectiveWeight(0); a.run.setEffectiveWeight(0); mixer.update(0);
      const hb = heightOf(o); if (hb){ const k = (kind ? 1.78 : 1.66) / hb.h; o.scale.multiplyScalar(k); o.updateMatrixWorld(true); const hb2 = heightOf(o); o.position.y -= hb2.bot - .02 }
      o.traverse(n => { if (n.isMesh){ n.castShadow = true; n.receiveShadow = true; n.frustumCulled = false } });
      a.walk.setEffectiveWeight(1); a.idle.setEffectiveWeight(0); a.walk.time = Math.random() * 2;
      return { g, mixer, a } };
    // the walker
    me.visible = false;
    // crowds on the road
    const n = 0; // crowds removed: the walker is the only person on the road
    D.crowd = peds.slice(0, n).map((p, i) => { p.h.visible = false; const pp = makePerson(i % 2); env.add(pp.g); return { ...p, pp } });
    peds.forEach(p => p.h.visible = false); D.pedsOff = true;
  }
  function stepPeople(dt, t){
    if (!D || !D.crowd) return;
    if (D.me){ const m = D.me, run = Math.max(0, Math.min(1, (speed - 2.6) / 1.5)), walk = Math.min(1, speed / 1.2) * (1 - run);
    m.a.walk.setEffectiveWeight(walk); m.a.run.setEffectiveWeight(run); m.a.idle.setEffectiveWeight(Math.max(0, 1 - walk - run));
    m.a.walk.timeScale = Math.max(.6, Math.min(2.2, speed / 1.45)); m.a.run.timeScale = Math.max(.8, Math.min(2.4, speed / 3.9)); m.mixer.update(dt) }
    const crowd = Math.min(1, L.cityH * L.dens * 1.3 + L.green * .3) * (1 - L.ruin) * (1 - L.space);
    D.crowd.forEach((p, i) => { const span = 200, z = wz + 30 - (((p.s * span - p.dir * t * 1.35) % span) + span) % span; p.pp.g.visible = p.s3 < crowd;
      if (!p.pp.g.visible) return; p.pp.g.position.set(roadXAt(z) + p.side * (4.3 + p.s2 * 1.1), .12, z); p.pp.g.rotation.y = p.dir > 0 ? 0 : Math.PI; p.pp.mixer.update(dt) });
  }

  function stepRain(dt, c){ if (rain.material.opacity < .01) return; rain.position.set(c.x, 0, c.z - 15); const a = rainGeo.attributes.position.array;
    for (let i = 0; i < NR; i++){ const j = i * 6; a[j + 1] -= dt * 26; a[j + 4] -= dt * 26; if (a[j + 4] < 0){ a[j + 1] += 40; a[j + 4] += 40 } } rainGeo.attributes.position.needsUpdate = true }

  // ---------- walker ----------
  const walker = new THREE.Group();
  const me = human({ top: "#EEF1F4", bottom: "#C9D6E8", skin: "#E8C4A0", hair: "#2B2018", h: 1.12, glow: { emissive: 0x8fb4ff, emissiveIntensity: .18 } }); walker.add(me);
  const halo = new THREE.PointLight(0xbcd4ff, 1.2, 7, 2); halo.position.y = 2.2; walker.add(halo);
  scene.add(walker); walker.visible = false;

  // ---------- camera + input ----------
  const cam = { yaw: 0, pitch: .02, dist: 9, tyaw: 0, tpitch: .02 }; let drag = null; let mode = "road";
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const dom = renderer.domElement; dom.style.touchAction = "pan-y"; dom.style.display = "block";
  dom.addEventListener("pointercancel", () => { drag = null });
  dom.addEventListener("pointerdown", e => { drag = { x: e.clientX, y: e.clientY, yaw: cam.tyaw, pitch: cam.tpitch, moved: 0 }; dom.setPointerCapture(e.pointerId) });
  dom.addEventListener("pointermove", e => { if (drag){ const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved = Math.max(drag.moved, Math.abs(dx) + Math.abs(dy));
      cam.tyaw = drag.yaw - dx * .005; if (e.pointerType !== "touch" || mode === "street") cam.tpitch = Math.max(-.6, Math.min(.7, drag.pitch + dy * .004)) }
    else hover(e) });
  dom.addEventListener("pointerup", e => { const d = drag; drag = null; if (d && d.moved < 6) click(e) });
  
  function hit(e, list){ const r = dom.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, camera); return ray.intersectObjects(list, false)[0] }
  function hover(e){ const h = hit(e, mode === "street" ? street.arrows : pickables); if (mode === "street" && !h){ const p = groundAt(e); dom.style.cursor = p ? "pointer" : "grab"; if (p && !street.to){ ringM.position.set(p.x, .05, p.z); ringM.visible = true } else if (!p && !street.to) ringM.visible = false; return } dom.style.cursor = h ? "pointer" : "grab" }
  const gPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), gHit = new THREE.Vector3();
  function groundAt(e){ if (!street.group) return null; const r = dom.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, camera);
    if (!ray.ray.intersectPlane(gPlane, gHit)) return null; const o = street.group.position, lx = gHit.x - o.x, lz = gHit.z - o.z;
    if (gHit.distanceTo(camera.position) > 140) return null; return new THREE.Vector3(o.x + Math.max(-7.4, Math.min(7.4, lx)), 1.65, o.z + Math.max(-118, Math.min(3, lz))) }
  const ringM = new THREE.Mesh(new THREE.RingGeometry(.45, .62, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .8, depthWrite: false, toneMapped: false })); ringM.visible = false; scene.add(ringM);
  function click(e){ if (mode === "street"){ const h = hit(e, street.arrows); if (h){ street.go(h.object.userData.to); return }
      const p = groundAt(e); if (p){ street.from = camera.position.clone(); street.to = p; street.t = 0; street.rate = Math.min(1.6, 16 / Math.max(4, street.from.distanceTo(p))); ringM.position.set(p.x, .05, p.z); ringM.visible = true; emit("move", -1) } return }
    const h = hit(e, pickables); if (h && pending) emit("pick", h.object.userData.pick) }

  // ---------- motion ----------
  let wz = zOf(2026) + 8, wx = 0, target = null, speed = 0, stepPhase = 0, lastStep = 0, arriving = null;
  function walkTo(z, path){ target = { z, path } }
  function choose(i){ if (!pending) return; const p = pending;
    if (p.kind === "fork"){ const g = p.objs.filter(o => o.userData.path)[i]; const path = g.userData.path;
      p.objs.forEach(o => { if (o !== g) o.userData.fade = 1; if (o.isMesh && o.userData.pick !== undefined) o.visible = false }); // signs go at once, so the camera never walks through them
      path.slice(1).forEach(v => pts.push({ x: v.x, z: v.y })); target = { z: path[path.length - 1].y - 2, path } }
    else { p.g.userData.fade = 1; const lx = p.x + (p.dec.a.length === 2 ? (i ? 1 : -1) * 1.6 : 0); target = { z: p.z - 8, lane: lx, back: p.x } }
    pickables.length = 0; pending = null }

  // Build the road ahead up to the next decision.
  function setNext(dec, glimpses){
    clearPending(); const z = zOf(dec.y), last = pts[pts.length - 1];
    if (last.z > z){ lay(segment(last.x, last.z, last.x, z, 4)); pts.push({ x: last.x, z }) }
    for (let y = Math.ceil(yearOf(last.z) + .01); y <= dec.y; y++) if (!posts.some(p => p.y === y)) yearPost(y);
    if (dec.kind === "fork") fork(dec, glimpses); else arch(dec);
    walkTo(z + (dec.kind === "fork" ? 4 : 15));
  }
  function setTarget(ids, fx){ T = blend(ids); if (fx) for (const k in fx) if (k in T && typeof T[k] === "number") T[k] = Math.max(0, Math.min(k === "pace" ? 3 : 1, T[k] + fx[k])) }
  // a billboard for each answer, just ahead of the walker
  const boards = [];
  function sign(text, y){ const z = Math.min(wz - 34, zOf(y) - 30), side = boards.length % 2 ? 1 : -1, x = roadXAt(z) + side * 7.4;
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = side * -.28;
    for (const px of [-2.1, 2.1]){ const p = new THREE.Mesh(new THREE.CylinderGeometry(.09, .11, 4.2, 8), boardPoleMat); p.position.set(px, 2.1, 0); g.add(p) }
    const tex = label(text, { w: 1024, h: 320, size: 72, bg: "rgba(14,16,20,.94)", border: "rgba(255,255,255,.5)", accent: "#FFD58A" });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 1.69), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, fog: false })); face.position.y = 4.9; g.add(face);
    world.add(g); boards.push(g);
    if (boards.length > 12){ const old = boards.shift(); world.remove(old); old.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material !== boardPoleMat){ if (o.material.map) o.material.map.dispose(); o.material.dispose() } }) } }
  const boardPoleMat = new THREE.MeshStandardMaterial({ color: 0x23262b, metalness: .6, roughness: .4 });
  function arrive(id){ clearPending(); const last = pts[pts.length - 1], z = zOf(W[id].year);
    if (last.z > z){ lay(segment(last.x, last.z, last.x, z, 4)); pts.push({ x: last.x, z }) }
    for (let y = Math.ceil(yearOf(last.z) + .01); y <= W[id].year; y++) if (!posts.some(p => p.y === y)) yearPost(y);
    T = blend([id]); target = { z: z + 2 }; arriving = id }

  // ---------- street view ----------
  const street = { group: null, arrows: [], spots: [], at: 0, go(i){ street.at = i; const s = street.spots[i]; street.from = camera.position.clone(); street.to = s.clone(); street.t = 0; street.rate = .9; emit("move", i) } };
  function buildStreet(id, so){
    if (street.group) leaveStreet();
    const keep = new Set(); scene.traverse(o => { if (o.geometry) keep.add(o.geometry); (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (m){ keep.add(m); if (m.map) keep.add(m.map) } }) });
    [...Object.values(assets.models), ...Object.values(assets.people).map(g => g.scene)].forEach(r => r && r.traverse(o => { if (o.geometry) keep.add(o.geometry); if (o.material) [].concat(o.material).forEach(m => keep.add(m)) }));
    [slabGeo, DRONE.body, DRONE.rotors, DRONE.leds, DRONE.bodyMat, DRONE.rotorMat, DRONE.ledMat, rubbleGeo, roofGeo, spireGeo, roofMat, spireMat, roadMat, walkMat, bMat, rubbleMat, paintMat, glassMat, tyreMat, rimMat, trimMat, headMat, tailMat, sensorMat, barMat, charMat, portalMat, mouthMat, wallMat, ...Object.values(VG)].forEach(x => keep.add(x)); street.keep = keep; dom.style.touchAction = "none";
    const w = W[id], props = new Set(w.street.props), g = new THREE.Group(); street.group = g; scene.add(g);
    env.visible = false; world.visible = false; walker.visible = false;
    T = blend([id]); NUM.forEach(k => L[k] = T[k]); L.sky.forEach((c, i) => c.copy(T.sky[i])); L.winC.copy(T.winC); L.sunC.copy(T.sunC); L.facT.copy(T.facT);
    const ox = 0, oz = -5000; g.position.set(ox, 0, oz);
    const scaleUV = (geo, su, sv) => { const u = geo.attributes.uv; for (let k = 0; k < u.count; k++) u.setXY(k, u.getX(k) * su, u.getY(k) * sv); u.needsUpdate = true; return geo };
    const road = new THREE.Mesh(scaleUV(new THREE.PlaneGeometry(10, 140), 2.5, 35), roadMat); road.rotation.x = -Math.PI / 2; road.position.set(0, .01, -50); road.receiveShadow = true; g.add(road);
    for (const s of [-1, 1]){ const walk = new THREE.Mesh(scaleUV(new THREE.BoxGeometry(4, .18, 140), 1, 35), walkMat); walk.position.set(s * 7, .09, -50); walk.receiveShadow = true; g.add(walk) }
    const bm = (side, i) => new THREE.MeshStandardMaterial({ color: props.has("ruins") ? 0x3b3634 : props.has("split") && side < 0 ? 0x9a8a78 : props.has("crystal") ? 0xbfeee6 : 0xa0a6ae, roughness: props.has("split") && side > 0 ? .2 : .8,
      metalness: props.has("split") && side > 0 ? .6 : .05, emissive: L.winC, emissiveMap: winTex, emissiveIntensity: props.has("ruins") ? 0 : .5 + L.winLit });
    const facades = [];
    const sGeo = bGeo.clone(); const sType = new THREE.InstancedBufferAttribute(new Float32Array(18), 1); sGeo.setAttribute("aType", sType);
    const sB = new THREE.InstancedMesh(sGeo, bMat, 18); sB.castShadow = sB.receiveShadow = true; sB.frustumCulled = false; g.add(sB); let sbi = 0;
    const srGeo = roundGeo(), srType = new THREE.InstancedBufferAttribute(new Float32Array(18), 1); srGeo.setAttribute("aType", srType);
    const kitOut = {}; const sR = new THREE.InstancedMesh(srGeo, bMat, 18); sR.castShadow = sR.receiveShadow = true; sR.frustumCulled = false; g.add(sR); let sri = 0; const sP = [], sS = [], sDress = [];
    for (const side of [-1, 1]) for (let i = 0; i < 9; i++){
      let h = props.has("split") && side < 0 ? 7 + rnd(i) * 6 : 6.5 + rnd(i * 3 + side) * 62 * Math.pow(L.cityH, 1.3) + (L.cityH > .6 ? 8 : 0);
      if (!props.has("split")) h = lerp(h, 16 + L.cityH * 30, L.uni * .9);
      const sr = rnd(i * 7 + side * 3 + 500), isRound = !props.has("ruins") && !(props.has("split") && side < 0) && h > 14 && sr > 1 - L.roundT * .8;
      const pitched = !isRound && !props.has("ruins") && h < 24 && rnd(i * 5 + side + 600) < L.pitch;
      if (L.green > .7 && L.cityH < .45 && (i % 2)) continue;
      const styp = props.has("split") ? (side < 0 ? 1 : 0) : props.has("crystal") ? 0 : props.has("ruins") ? 2 : rnd(i + 62 + side) < L.uni * .9 ? 2 : rnd(i + 60 + side) < L.glass * (h > 28 ? 1.5 : .55) ? 0 : rnd(i + 61 + side) < L.brick * (h < 28 ? 1.25 : .45) ? 1 : 2;
      // classic apartment blocks get the real facade kit on their street face (tier 1+)
      const kitB = D && tier >= 1 && kitParts() && styp >= 1 && !isRound && !props.has("ruins") && !props.has("crystal") && !props.has("split") && L.uni < .5 && rnd(i * 3 + side + 800) < .7;
      if (kitB){ const floors = Math.max(3, Math.min(10, Math.round((h - .75) / 3))); h = floors * 3 + .3;
        const B = new THREE.Matrix4().makeRotationY(side < 0 ? Math.PI / 2 : -Math.PI / 2).setPosition(side * 9.2, 0, -i * 15 + (side < 0 ? 6.7 : -6.7));
        kitFacade(kitOut, B, 13.4, floors, i * 2 + (side > 0 ? 1 : 0) + 40, Math.min(.6, .2 + L.winLit * .5));
        sType.array[sbi] = 3; sB.setMatrixAt(sbi++, mat4.compose(v4.set(side * 13.2, 0, -i * 15), q4.identity(), s4.set(8, h, 13.4))); continue }
      sType.array[sbi] = styp;
      if (isRound){ const d = 9.5; srType.array[sri] = styp === 1 ? 0 : styp; sR.setMatrixAt(sri++, mat4.compose(v4.set(side * 14, 0, -i * 15), q4.identity(), s4.set(d, h, d))); if (h > 34 && rnd(i + 700 + side) < L.spire * 1.4) sS.push([side * 14, h, -i * 15]); continue }
      if (pitched) sP.push([side * 13.2, h, -i * 15]);
      if (!isRound && h > 34 && rnd(i + 700 + side) < L.spire * 1.4) sS.push([side * 13.2, h, -i * 15]);
      const ruinS = props.has("ruins") ? .4 + rnd(i + 50) * .6 : 1;
      if (!props.has("ruins")) sDress.push([side * 13.2, -i * 15, h, styp, -side, i * 2 + (side > 0 ? 1 : 0), pitched]);
      sB.setMatrixAt(sbi++, mat4.compose(v4.set(side * 13.2, 0, -i * 15), q4.setFromAxisAngle(new THREE.Vector3(0, 0, 1), props.has("ruins") ? (rnd(i + 40) - .5) * .25 : 0), s4.set(8, h * ruinS, 13.4))) }
    sB.count = sbi; sB.instanceMatrix.needsUpdate = true; sType.needsUpdate = true;
    street.kitN = Object.keys(kitOut).length; if (Object.keys(kitOut).length){ kitBuild(kitOut, g); keep.add(KITP.glass); keep.add(KITP.lit) } sR.count = sri; sR.instanceMatrix.needsUpdate = true; srType.needsUpdate = true;
    for (const [x, y, z] of sP){ const r = new THREE.Mesh(roofGeo, roofMat); r.position.set(x, y, z); r.scale.set(8, 4.2, 13.4); r.castShadow = true; g.add(r) }
    for (const [x, y, z] of sS){ const sp = new THREE.Mesh(spireGeo, spireMat); sp.position.set(x, y, z); sp.scale.set(1.4, y * .3, 1.4); g.add(sp) }
    if (D){ const SP = detailPools(g, tier >= 1 ? { cornice: 20, shop: 60, bal: 160, ac: 40, lamp: 20, cam: 12, fe: 30 } : { cornice: 20, shop: 60, bal: 160, ac: 0, lamp: 0, cam: 0, fe: 0 });
      [...Object.values(KIT.geo), ...Object.values(KIT.mat), KIT.signMat, KIT.signTex].forEach(x => keep.add(x));
      dBegin(SP); const o = detailOpts(1 - dayness(), false); for (const [x, z, h, typ, nx, i, pitched] of sDress) dressFacade(SP, new THREE.Matrix4().makeTranslation(x, 0, z), 8, 13.4, pitched ? 0 : h, typ, nx, i + 300, o); dEnd(SP) }
    if (TREES){ TREES.forEach(t => t.traverse(o => { if (o.geometry) keep.add(o.geometry) })); keep.add(leafMat); if (leafMat.map) keep.add(leafMat.map) }
    const park = techAt(w.year, L.pace) > .8 && !props.has("ruins") && !props.has("split") && !props.has("fire");
    if (D) streetFurniture(g, w, props, keep, park);
    // signs on the facades
    const signFrameMat = new THREE.MeshStandardMaterial({ color: 0x23262b, metalness: .7, roughness: .35 }), SPR = streetProps();
    w.street.signs.forEach((txt, i) => { if (!txt) return; const side = i % 2 ? 1 : -1;
      const tex = label(txt, { w: 768, h: 200, size: 50, bg: props.has("ruins") ? "rgba(230,225,215,.9)" : props.has("neon") ? "rgba(20,0,30,.88)" : "rgba(10,12,16,.86)", fg: props.has("ruins") ? "#2a2522" : props.has("neon") ? "#7FF0FF" : "#eef1f4" });
      const sg = new THREE.Group(), fr = new THREE.Mesh(new RoundedBoxGeometry(6.7, 1.95, .2, 2, .05), signFrameMat), face = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.7), new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: .85, roughness: .35, transparent: true }));
      face.position.z = .105; fr.castShadow = true; sg.add(fr, face); for (const dx of [-2.4, 2.4]){ const br = new THREE.Mesh(new THREE.BoxGeometry(.08, .08, .3), signFrameMat); br.position.set(dx, 0, -.2); sg.add(br) }
      sg.position.set(side * 8.95, 5.5 + (i % 2) * .5, -15 - i * 15); sg.rotation.y = -side * Math.PI / 2; g.add(sg) });
    const add = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m };
    const real = !!D, Mo = assets.models;
    if (real){
      const lamp = prep(Mo.street_lamp_01, 5.8); if (!props.has("ruins")) for (let i = 0; i < 8; i++){ const sd = i % 2 ? 1 : -1, l = add(lamp.clone(), sd * 5.6, 0, -i * 12); l.rotation.y = sd > 0 ? Math.PI : 0;
        const pl = new THREE.PointLight(0xffd59a, 0, 26, 2); pl.position.set(sd * 4.6, 5.4, -i * 12); pl.userData.lamp = 1; g.add(pl) }
      if (false) for (let i = 0; i < 6; i++){ if (rnd(i + 90) < (props.has("empty") ? .7 : .35)) continue; const sd = i % 2 ? 1 : -1; add(cars.clone(), sd * 3.6, 0, -8 - i * 11).rotation.y = (rnd(i) - .5) * .1 + (props.has("ruins") ? rnd(i + 9) * 2 : 0) }
      if (!props.has("ruins") && !props.has("empty")){ const bench = prep(Mo.painted_wooden_bench), pl = prep(Mo.planter_box_01, .55), sh = prep(Mo.shrub_04, .8);
        for (let i = 0; i < 5; i++){ const sd = i % 2 ? 1 : -1; add(bench.clone(), sd * 8.2, .18, -6 - i * 13).rotation.y = sd > 0 ? -Math.PI / 2 : Math.PI / 2; add(pl.clone(), sd * 8.2, .18, -9 - i * 13); add(sh.clone(), sd * 8.2, .6, -9 - i * 13) } }
    }
    if (!real && (props.has("lamps") || props.has("crowd"))) for (let i = 0; i < 8; i++){ const p = add(new THREE.Mesh(new THREE.CylinderGeometry(.06, .08, 5, 6), new THREE.MeshStandardMaterial({ color: 0x1c1f24 })), (i % 2 ? 1 : -1) * 5.4, 2.5, -i * 12);
      const bulb = add(new THREE.Mesh(new THREE.SphereGeometry(.25, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe2a8 })), p.position.x, 5.1, p.position.z); const pl = new THREE.PointLight(0xffd59a, 6, 14, 2); pl.position.copy(bulb.position); g.add(pl) }
    if (props.has("trees") || props.has("garden")) for (let i = 0; i < 16; i++){ const s = i % 2 ? 1 : -1, x = s * (props.has("garden") ? 3.5 + rnd(i) * 2 : 5.6), z = -i * 7 - rnd(i) * 3;
      if (real){ const sc = .85 + rnd(i + 1) * .4, tg = buildTrees()[i % 3].clone(); add(tg, x, 0, z).scale.setScalar(sc); tg.rotation.y = rnd(i) * 6 }
      else { const tr = add(tree(i), x, 0, z); tr.scale.setScalar(.8 + rnd(i + 1) * .6) } }
    if (props.has("garden") && !real) for (let i = 0; i < 10; i++){ const p = add(new THREE.Mesh(new THREE.BoxGeometry(2, .5, 3), new THREE.MeshStandardMaterial({ color: 0x4f8a3e })), (i % 2 ? 1 : -1) * 2.2, .25, -i * 11 - 4) }
    // digital billboards: a metal cabinet with a lit ad, on brackets off the facade
    if (props.has("screens")){ const cab = new RoundedBoxGeometry(4.5, 2.8, .32, 2, .06), bez = new THREE.MeshStandardMaterial({ color: 0x1b1e22, metalness: .6, roughness: .4 });
      for (let i = 0; i < 6; i++){ const s = i % 2 ? 1 : -1, sg = new THREE.Group(), c = new THREE.Mesh(cab, bez), ad = SPR.ads[(i + Math.floor(rnd(id.length) * 8)) % 8];
        const scr = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.52), new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: ad, emissiveIntensity: 1.15, roughness: .25 }));
        scr.position.z = .165; c.castShadow = true; sg.add(c, scr); sg.position.set(s * 8.7, 9 + rnd(i) * 5, -12 - i * 14); sg.rotation.y = -s * Math.PI / 2 + s * .35; g.add(sg) } }
    // holograms: a projector post on the pavement and a floating glass card over it
    if (props.has("holo")){ const post = new THREE.CylinderGeometry(.09, .12, 1.1, 14).translate(0, .55, 0), pm = new THREE.MeshStandardMaterial({ color: 0x2b2f35, metalness: .8, roughness: .3 });
      for (let i = 0; i < 6; i++){ const s = i % 2 ? 1 : -1, x = s * 6.6, z = -8 - i * 12; const pl = add(new THREE.Mesh(post, pm), x, .18, z); pl.castShadow = true;
        const lens = add(new THREE.Mesh(new THREE.CircleGeometry(.08, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x9fe6ff })), x, 1.29, z);
        const card = add(new THREE.Mesh(new THREE.PlaneGeometry(1.5, .94), new THREE.MeshBasicMaterial({ map: SPR.holo[i % 3], transparent: true, opacity: .85, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })), x, 2.2, z);
        card.rotation.y = -s * .9; card.userData.holo = { y: 2.2, k: i, ry: -s * .9 } } }
    if (props.has("cameras") && detailKit().cam) for (let i = 0; i < 8; i++){ const s = i % 2 ? 1 : -1, c = add(detailKit().cam.clone(), s * 9.2, 6.2, -6 - i * 10); c.rotation.y = s > 0 ? Math.PI : 0; c.scale.setScalar(1.3) }
    // banners hanging from short poles off the facades
    if (props.has("flags")){ const cloth = new THREE.PlaneGeometry(1.3, 3.9, 6, 18), cp = cloth.attributes.position; for (let k = 0; k < cp.count; k++){ const y = cp.getY(k), x = cp.getX(k); cp.setZ(k, Math.sin(y * 1.7 + x * 2) * .05 + Math.sin(x * 3.1) * .04) } cloth.computeVertexNormals(); cloth.translate(0, -1.95, 0);
      const cm = new THREE.MeshStandardMaterial({ map: SPR.banner, roughness: .85, side: THREE.DoubleSide }), rodM = new THREE.MeshStandardMaterial({ color: 0xb8973f, metalness: .8, roughness: .35 });
      for (let i = 0; i < 8; i++){ const s = i % 2 ? 1 : -1, bg = new THREE.Group(), b = new THREE.Mesh(cloth, cm), rod = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 1.5, 8), rodM), fin = new THREE.Mesh(new THREE.SphereGeometry(.06, 10, 8), rodM);
        rod.rotation.x = Math.PI / 2; b.castShadow = true; fin.position.z = .76; bg.add(b, rod, fin); b.position.z = .15; bg.position.set(s * 8.45, 10.5, -10 - i * 12); bg.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2; g.add(bg) } }
    if (props.has("bars")){ const barM = new THREE.MeshStandardMaterial({ color: 0xe7e1e4, metalness: .6, roughness: .35 }), bar = new THREE.InstancedMesh(new THREE.CylinderGeometry(.04, .04, 3, 8), barM, 160); let n = 0;
      for (const s of [-1, 1]){ for (let i = 0; i < 75; i++) bar.setMatrixAt(n++, at(s * 5.2, 1.5, -i * 1.2 + 4)); for (const y of [.1, 2.95]){ const r = add(new THREE.Mesh(new THREE.BoxGeometry(.08, .08, 90), barM), s * 5.2, y, -40.4); r.castShadow = true } }
      bar.count = n; bar.castShadow = true; g.add(bar) }
    // bicycles parked in a rack on the pavement
    if (props.has("bikes")){ const fm = new THREE.MeshStandardMaterial({ color: 0x1f4a6e, metalness: .5, roughness: .4 }), tm = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: .7 }), rackM = new THREE.MeshStandardMaterial({ color: 0x8d9298, metalness: .8, roughness: .35 });
      for (let i = 0; i < 5; i++){ const z = -9 - i * .9; const bg = new THREE.Group(), f = new THREE.Mesh(SPR.frame, i % 2 ? fm : tm), wh = new THREE.Mesh(SPR.wheels, tm); f.castShadow = wh.castShadow = true; bg.add(f, wh); bg.rotation.y = Math.PI / 2; bg.rotation.z = .04 * (i % 2 ? 1 : -1); add(bg, -6.35, .18, z);
        const hoop = add(new THREE.Mesh(new THREE.TorusGeometry(.38, .025, 8, 20, Math.PI), rackM), -6.0, .2, z - .3); hoop.rotation.y = Math.PI / 2 } }
    if (props.has("monolith")){ add(new THREE.Mesh(new THREE.BoxGeometry(26, 190, 7), new THREE.MeshPhysicalMaterial({ color: 0x050506, metalness: .3, roughness: .06, clearcoat: 1 })), 0, 95, -190) }
    if (real && L.green > .7) for (let i = 0; i < 14; i++){ const sd = i % 2 ? 1 : -1, hg = add(prep(Mo.shrub_04, 1.1), sd * 9.6, .1, -3 - i * 9); hg.scale.multiplyScalar(1.6) }
    if (props.has("drones")) for (let i = 0; i < 6; i++){ const dr = new THREE.Group(); dr.add(new THREE.Mesh(DRONE.body, DRONE.bodyMat), new THREE.Mesh(DRONE.rotors, DRONE.rotorMat), new THREE.Mesh(DRONE.leds, DRONE.ledMat));
      dr.children[0].castShadow = true; dr.scale.setScalar(1.25); add(dr, (rnd(i + 30) - .5) * 12, 8 + rnd(i + 31) * 9, -12 - i * 13); dr.userData.drone = i; dr.userData.home = dr.position.clone() }
    if (props.has("ruins")) for (let i = 0; i < 160; i++){ const big = i < 4, sc = big ? .7 + rnd(i + 70) * .3 : .06 + Math.pow(rnd(i + 70), 3) * .42, rb = add(new THREE.Mesh(rubbleGeo, rubbleMat), (rnd(i + 71) - .5) * (i % 3 ? 9 : 18), sc * .25, -rnd(i + 72) * 70); rb.scale.set(sc * (big ? 2.0 : 1.3), sc * (big ? .7 : .8), sc * (big ? 1.5 : 1)); if (big){ rb.position.y = .12; rb.rotation.set((rnd(i) - .5) * .25, rnd(i + 1) * 3, (rnd(i + 2) - .5) * .25); rb.castShadow = rb.receiveShadow = true; continue } rb.rotation.set(rnd(i) * 3, rnd(i + 1) * 3, rnd(i + 2) * 3); rb.castShadow = rb.receiveShadow = true }
    if (props.has("sirens")){ const sl = new THREE.PointLight(0xff2020, 30, 60, 1.5); sl.position.set(0, 12, -30); g.add(sl); sl.userData.siren = 1; street.siren = sl }
    // vehicles at this world's year
    { const te = techAt(w.year, L.pace), o = { ruin: props.has("ruins") ? 1 : 0, fire: props.has("fire") ? .5 : 0, patrol: props.has("cameras") || props.has("wall") ? .7 : L.scan },
        split = props.has("split"), park = te > .8 && !props.has("ruins") && !props.has("fire"), sf = {}, wrecks = [];
      for (const k of Object.keys(KINDS)) sf[k] = fleet(k, 10, g); street.fleets = sf;
      for (let i = 0; i < 10; i++){ const side = i % 2 ? 1 : -1, j = rnd(i + 13000), tt = split && side < 0 ? te * .25 : te;
        if (props.has("empty") && j < .6) continue; if (!(split && side < 0) && park && j < .85) continue;
        let kind = vehicleKind(tt, j, o); if (kind === "car" && rnd(i + 13300) < .4) kind = "suv"; const z = -6 - i * 7 - rnd(i + 13100) * 3;
        const m = at(side * (2.6 + (kind === "wreck" ? rnd(i) : 0)), 0, z, (side > 0 ? Math.PI : 0) + (kind === "wreck" ? (j - .5) * 1.4 : 0));
        if (kind === "wreck") wrecks.push([side * (2.6 + rnd(i)), z]);
        sf[kind].add(m, kind === "taxi" ? 0xf4f4f0 : kind === "patrol" ? 0x15171c : kind === "pod" ? POD_COLS[i % 4] : CAR_COLS[(i * 3) % 8]) }
      Object.values(sf).forEach(f => f.end()); street.wrecks = wrecks;
      if (park && !split){ const tx = assets.tex, rep2 = (t, u, v) => { if (!t) return null; const c = t.clone(); c.repeat.set(u, v); c.needsUpdate = true; return c };
        const grassM = new THREE.MeshStandardMaterial({ color: 0xa9c98e, roughness: .95, map: tx.grass && rep2(tx.grass.map, 1.2, 50), normalMap: tx.grass && rep2(tx.grass.normal, 1.2, 50), roughnessMap: tx.grass && tx.grass.rough && rep2(tx.grass.rough, 1.2, 50) });
        const settM = new THREE.MeshStandardMaterial({ color: 0xc9c4bb, roughness: .9, map: tx.setts && rep2(tx.setts.map, 1.4, 70), normalMap: tx.setts && rep2(tx.setts.normal, 1.4, 70) });
        const kerbM = new THREE.MeshStandardMaterial({ color: 0xbdb9b1, roughness: .8, map: tx.concrete ? tx.concrete.map : null }), railM = new THREE.MeshStandardMaterial({ color: 0x7d8086, metalness: .75, roughness: .5 });
        for (const s of [-1, 1]){ const gr = add(new THREE.Mesh(new THREE.BoxGeometry(2.0, .14, 120), grassM), s * 2.2, .07, -56); gr.receiveShadow = true;
          const kb = add(new THREE.Mesh(new THREE.BoxGeometry(.18, .18, 120), kerbM), s * 3.2, .09, -56); kb.receiveShadow = kb.castShadow = true;
          const ki = add(new THREE.Mesh(new THREE.BoxGeometry(.14, .16, 120), kerbM), s * 1.24, .08, -56); ki.receiveShadow = true }
        const bed = add(new THREE.Mesh(new THREE.BoxGeometry(2.36, .06, 120), settM), 0, .03, -56); bed.receiveShadow = true;
        for (const s of [-1, 1]){ const r = add(new THREE.Mesh(new THREE.BoxGeometry(.07, .07, 120), railM), s * .7175, .08, -56); r.receiveShadow = true }
        // trimmed shrubs along the median
        if (Mo.shrub_04) for (let i = 0; i < 10; i++) for (const s of [-1, 1]){ const sh = add(prep(Mo.shrub_04, .7), s * 2.2, .14, -8 - i * 12 - (s > 0 ? 6 : 0)); sh.rotation.y = rnd(i * 2 + s) * 6 } }
      if (props.has("wall")){ const pw = 2.4, NPN = 50, panel = new THREE.InstancedMesh(new THREE.BoxGeometry(.6, 6.2, pw - .05), precastMat(), NPN); let n = 0;
        for (let i = 0; i < NPN; i++){ const z = -4 - i * pw; if (Math.abs(z + 30) < 3) continue; panel.setMatrixAt(n++, at(-1.1, 3.1, z)) } panel.count = n; panel.castShadow = panel.receiveShadow = true; g.add(panel);
        const cap = add(new THREE.Mesh(new THREE.BoxGeometry(.85, .3, NPN * pw), wallMat), -1.1, 6.35, -4 - (NPN - 1) * pw / 2); cap.castShadow = true;
        const coil = new THREE.InstancedMesh(new THREE.TorusGeometry(.32, .008, 4, 18), new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: .9, roughness: .3 }), 480); let c = 0;
        for (let i = 0; i < 480; i++){ const z = -4 - i * .25 + pw / 2; if (Math.abs(z + 30) < 3) continue; mat4.compose(v4.set(-1.1, 6.82, z), q4.setFromEuler(new THREE.Euler(.35, Math.PI / 2 + (i % 2 ? .18 : -.18), 0)), s4.set(1, 1, 1)); coil.setMatrixAt(c++, mat4) } coil.count = c; g.add(coil);
        const steel = new THREE.MeshStandardMaterial({ color: 0x2a2e34, metalness: .75, roughness: .35 }), gp = [];
        for (const dz of [-2.7, 2.7]) gp.push(new THREE.BoxGeometry(.6, 7.4, .5).translate(0, 3.7, dz)); gp.push(new THREE.BoxGeometry(.6, .5, 5.9).translate(0, 7.15, 0));
        for (let k = 0; k < 18; k++) gp.push(new THREE.CylinderGeometry(.035, .035, 6.2, 8).translate(0, 3.2, -2.25 + k * .265)); for (const y of [.3, 3.2, 6.1]) gp.push(new THREE.BoxGeometry(.12, .12, 4.9).translate(0, y, 0));
        const gate = add(new THREE.Mesh(mergeGeos(gp), steel), -1.1, 0, -30); gate.castShadow = true;
        if (detailKit().cam) for (let i = 0; i < 5; i++) for (const s of [-1, 1]){ const cm = add(detailKit().cam.clone(), -1.1 + s * .3, 5.6, -12 - i * 22); cm.rotation.y = s > 0 ? 0 : Math.PI } } }
    if (props.has("ruins") || props.has("fire")) destruction(g, props, street.wrecks || [], keep);
    // people: one says the world's line
    const crowd = 0;
    street.people = [];
    for (let i = 0; i < Math.min(crowd, real ? (tier >= 2 ? 10 : 6) : crowd); i++){ const walking = rnd(i + 73) < .6 && !props.has("empty"); const rp = real ? makePerson(i % 2) : null; const p = real ? rp.g : randHuman(i + 300); if (rp && !walking){ rp.a.walk.setEffectiveWeight(0); rp.a.idle.setEffectiveWeight(1) }
      p.position.set((rnd(i + 70) < .5 ? -1 : 1) * (5.5 + rnd(i + 71) * 2.6), .18, -4 - rnd(i + 72) * 70); p.rotation.y = walking ? (rnd(i + 74) < .5 ? 0 : Math.PI) : rnd(i + 75) * 6; g.add(p);
      street.people.push({ p, walking, ph: i, rp }) }
    if (id !== "extinction" && !(so && so.clean)){ const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: label(`“${w.line}”`, { w: 900, h: 220, size: 40, font: "italic 400 {s}px 'Instrument Serif', Georgia, serif", bg: "rgba(250,250,248,.95)", fg: "#111", border: "rgba(0,0,0,.2)" }), depthTest: false, fog: false, toneMapped: false }));
      sp.scale.set(7.2, 1.76, 1); sp.position.set(-4.4, 3.6, -16); g.add(sp); let sayer; if (real && makePerson){ const sp2 = makePerson(1); sp2.a.walk.setEffectiveWeight(0); sp2.a.idle.setEffectiveWeight(1); sayer = sp2.g; street.sayerRig = sp2 } else sayer = human({ top: "#C66A3A", bottom: "#2A2D33", skin: SKINS[1], hair: HAIR[1] });
      sayer.position.set(-4.4, .18, -16.5); sayer.rotation.y = .6; g.add(sayer); street.sayer = sayer }
    // a building clock
    const ct = canvasTex(256, 320, () => {}); const clockP = { y: w.year, tex: ct }; const cm = add(new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.75), new THREE.MeshBasicMaterial({ map: ct, transparent: true })), 9.1, 7.5, -30); cm.rotation.y = -Math.PI / 2; street.clock = clockP; drawPost(clockP);
    // spots and arrows
    street.spots = [new THREE.Vector3(0, 1.65, 2), new THREE.Vector3(-2.5, 1.65, -14), new THREE.Vector3(2.5, 1.65, -32), new THREE.Vector3(0, 1.65, -52), new THREE.Vector3(0, 26, -40)].map(v => v.add(g.position));
    street.arrows = [];
    const aTex = canvasTex(128, 128, (x) => { x.fillStyle = "rgba(255,255,255,.92)"; x.beginPath(); x.moveTo(64, 14); x.lineTo(112, 92); x.lineTo(64, 70); x.lineTo(16, 92); x.closePath(); x.fill() });
    street.spots.forEach((s, i) => { const a = new THREE.Mesh(new THREE.CircleGeometry(1.1, 24), new THREE.MeshBasicMaterial({ map: aTex, transparent: true, opacity: .85, depthWrite: false }));
      a.rotation.x = -Math.PI / 2; a.position.set(s.x, i === 4 ? 25.6 : .06, s.z); a.userData.to = i; scene.add(a); street.arrows.push(a) });
    // rooftop arrow is placed at a ladder spot instead
    street.arrows[4].position.set(street.spots[3].x + 3.5, .06, street.spots[3].z + 4);
    mode = "street"; cam.tyaw = cam.yaw = 0; cam.tpitch = cam.pitch = .05; street.at = 0; camera.position.copy(street.spots[0]); street.to = null;
    emit("street", id);
  }
  function leaveStreet(){ if (!street.group) return; ringM.visible = false; street.group.traverse(o => { if (o.isInstancedMesh) o.dispose() }); dom.style.touchAction = "pan-y";
    const keep = street.keep || new Set(); street.group.traverse(o => { if (o.geometry && !keep.has(o.geometry)) o.geometry.dispose(); [].concat(o.material || []).forEach(m => { if (keep.has(m)) return; if (m.map && !keep.has(m.map)) m.map.dispose(); m.dispose() }) }); street.keep = null;
    for (let i = 0; i < NF; i++) setFireSpot(i, 0, -1e4, 0); fireDone(); fireSpots.length = 0; scene.remove(street.group); street.arrows.forEach(a => scene.remove(a)); street.group = null; street.arrows = []; mode = "road"; env.visible = world.visible = true; cam.tyaw = cam.yaw = 0; cam.tpitch = cam.pitch = .02 }

  // ---------- loop ----------
  const prMax = Math.min(tier >= 2 ? 2 : 1.5, devicePixelRatio || 1); let pr = prMax;
  let last = performance.now(), envT = 0, clockT = 0, fps = 0, frames = 0, fpsT = 0, running = true;
  function resize(){ const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); gtao.setSize(w * renderer.getPixelRatio(), h * renderer.getPixelRatio()); renderer.domElement.style.width = w + "px"; renderer.domElement.style.height = h + "px"; camera.aspect = w / h; camera.updateProjectionMatrix() }
  const ro = new ResizeObserver(resize); ro.observe(el); resize();
  // only draw while the 3D view is on screen and the tab is visible
  let onScreen = true; const vio = new IntersectionObserver(es => { onScreen = es[es.length - 1].isIntersecting }); vio.observe(el);
  function frame(now){
    if (!running) return; requestAnimationFrame(frame); if (!onScreen || document.hidden){ last = now; return }
    const dt = Math.min(.08, (now - last) / 1000); last = now; const t = now / 1000;
    frames++; if (now - fpsT > 1000){ fps = frames * 1000 / (now - fpsT); frames = 0; fpsT = now;
      if (fps < 24 && tier > 0 && opts.tier === undefined){ tier--; applyTier() } else if (fps < 28 && pr > .6){ pr = Math.max(.6, pr - .2); renderer.setPixelRatio(pr); resize() } else if (fps > 56 && pr < prMax){ pr = Math.min(prMax, pr + .1); renderer.setPixelRatio(pr); resize() } }
    stepLook(dt); applyLook(t);
    if (mode === "road"){
      if (target){ const dz = target.z - wz; const sp = Math.min(34, Math.max(2.5, Math.abs(dz) * .75)); const mv = Math.sign(dz) * Math.min(Math.abs(dz), sp * dt); wz += mv; speed = Math.abs(mv) / dt;
        if (target.path){ wx = roadXAt(wz) } else if (target.lane !== undefined){ const d = (target.z + 8 - wz) / 8; wx = lerp(wx, d > .1 && d < .9 ? target.lane : target.back, 1 - Math.exp(-dt * 3)) } else wx = lerp(wx, roadXAt(wz), 1 - Math.exp(-dt * 4));
        if (Math.abs(target.z - wz) < .05){ const tg = target; target = null; speed = 0; if (tg.lane !== undefined) wx = tg.back; emit("arrived-at", yearOf(wz)); if (arriving){ const id = arriving; arriving = null; setTimeout(() => emit("end", id), 600) } } }
      else speed = 0;
      stepPeople(dt, t); stepPhase += Math.min(speed, 7) * dt * 1.5; animHuman(me, stepPhase, Math.min(1, speed)); me.userData.rig.head.rotation.y = speed < .1 ? Math.sin(t * .4) * .3 : 0;
      if (speed > .5 && Math.floor(stepPhase / Math.PI) !== lastStep){ lastStep = Math.floor(stepPhase / Math.PI); emit("step") }
      walker.position.set(wx, 0, wz); const ahead = roadXAt(wz - 2) - wx; walker.rotation.y = lerp(walker.rotation.y, Math.atan2(-ahead, 2) * .6, .1);
      cam.yaw += (cam.tyaw - cam.yaw) * .08; cam.pitch += (cam.tpitch - cam.pitch) * .08;
      const bob = Math.abs(Math.sin(stepPhase)) * .045 * Math.min(1, speed), head = Math.atan2(-(roadXAt(wz - 6) - wx), 6) * .8, yw = cam.yaw + head;
      camera.position.set(wx, 1.66 + bob, wz);
      camera.lookAt(wx - Math.sin(yw) * Math.cos(cam.pitch), 1.66 + bob + Math.sin(cam.pitch) + Math.sin(stepPhase * 2) * .004 * Math.min(1, speed), wz - Math.cos(yw) * Math.cos(cam.pitch));
      envT += dt; if (envT > .05){ envT = 0; placeEnv(wz, t) }
      stepRain(dt, camera.position); precip.position.set(wx, 0, wz - 20); const pa = pGeo.attributes.position; for (let i = 0; i < NP; i++){ let y = pa.array[i * 3 + 1] - dt * (Math.max(L.snow, L.ruin, L.fire * .8) > L.rain ? 2.2 : 24); if (y < 0) y += 40; pa.array[i * 3 + 1] = y } pa.needsUpdate = true;
      mono.position.set(roadXAt(wz - 300), 45, wz - 320); fireLight.position.set(wx, 8, wz - 30);
      [...world.children].forEach(o => { if (o.userData.fade){ o.userData.fade -= dt * .6; o.traverse(m => { if (m.material){ if (!m.userData.ownMat){ m.material = m.material.clone(); m.userData.ownMat = 1 } m.material.transparent = true; m.material.opacity = Math.max(0, o.userData.fade) * (m.material.userData.op ?? (m.material.userData.op = m.material.opacity)) } }); if (o.userData.fade <= 0){ world.remove(o); o.traverse(m => { if (m.userData.ownMat) m.material.dispose() }) } } });
    } else {
      if (street.to){ street.t = Math.min(1, street.t + dt * (street.rate || .9)); if (street.t >= 1) ringM.visible = false; const s = street.t * street.t * (3 - 2 * street.t); camera.position.lerpVectors(street.from, street.to, s); if (street.t >= 1) street.to = null }
      cam.yaw += (cam.tyaw - cam.yaw) * .12; cam.pitch += (cam.tpitch - cam.pitch) * .12;
      const p = camera.position; camera.lookAt(p.x - Math.sin(cam.yaw) * Math.cos(cam.pitch), p.y + Math.sin(cam.pitch) - (street.at === 4 ? .35 : 0), p.z - Math.cos(cam.yaw) * Math.cos(cam.pitch));
      street.group.children.forEach(o => { if (o.userData.spin) o.rotation.y = t + o.position.z; if (o.userData.holo){ const h = o.userData.holo; o.position.y = h.y + Math.sin(t * 1.2 + h.k) * .04; o.rotation.y = h.ry + Math.sin(t * .4 + h.k) * .08; o.material.opacity = .78 + Math.sin(t * 9 + h.k * 3) * .05 } if (o.userData.drone !== undefined){ const k = o.userData.drone, h = o.userData.home, a = t * .18 + k * 1.7, r = 3 + (k % 3);
          o.position.set(h.x + Math.sin(a) * r, h.y + Math.sin(t * .6 + k) * .12, h.z + Math.cos(a) * r * .6); o.rotation.set(0, a + Math.PI / 2, 0); o.rotateX(.08) } });
      fireLight.position.set(p.x + 2, 3.5, p.z - 16);
      if (street.sayerRig) street.sayerRig.mixer.update(dt);
      street.group.children.forEach(o => { if (KITP) KITP.lit.emissiveIntensity = 2.4 * Math.min(1, (1 - dayness()) * 1.4); if (o.userData.lamp) o.intensity = 55 * Math.min(1, (1 - dayness()) * 1.5); if (o.userData.fire){ const f = o.userData.fire; o.intensity = 40 * f.s * (.75 + .18 * Math.sin(t * 11 + f.k) + .12 * Math.sin(t * 23.7 + f.k * 3) + .08 * Math.sin(t * 41 + f.k)) } });
      street.people.forEach(q => { if (q.rp){ q.rp.mixer.update(dt); if (!q.walking) return; const d = q.p.rotation.y === 0 ? 1 : -1; q.p.position.z += d * 1.3 * dt; if (q.p.position.z < -80) q.p.position.z = 4; if (q.p.position.z > 4) q.p.position.z = -80; return }
        if (!q.walking){ q.p.userData.rig.head.rotation.y = Math.sin(t * .5 + q.ph) * .4; return } const d = q.p.rotation.y === 0 ? -1 : 1; q.p.position.z += d * 1.25 * dt; if (q.p.position.z < -80) q.p.position.z = 4; if (q.p.position.z > 4) q.p.position.z = -80; animHuman(q.p, t * 5 + q.ph, 1) });
      if (street.sayer && !street.sayerRig){ street.sayer.userData.rig.arms[1].rotation.x = -.6 + Math.sin(t * 2.2) * .25; street.sayer.userData.rig.head.rotation.y = Math.sin(t * .7) * .2 }
      if (street.siren) street.siren.intensity = 30 * (Math.sin(t * 6) > 0 ? 1 : .1);
      street.arrows.forEach((a, i) => a.visible = i !== street.at);
      envT += dt; if (envT > .05){ envT = 0 }
      stepRain(dt, p); precip.position.set(p.x, 0, p.z - 10); const pa = pGeo.attributes.position; for (let i = 0; i < NP; i++){ let y = pa.array[i * 3 + 1] - dt * (Math.max(L.snow, L.ruin, L.fire * .8) > L.rain ? 2.2 : 24); if (y < 0) y += 40; pa.array[i * 3 + 1] = y } pa.needsUpdate = true;
    }
    clockT += dt; if (clockT > 1){ clockT = 0; posts.forEach(p => { if (Math.abs(zOf(p.y) - wz) < 220) drawPost(p) }); if (street.group) drawPost(street.clock); emit("tick", { year: mode === "street" ? null : Math.max(2026, Math.floor(yearOf(wz))), time: hhmmss(), day: dayness() }) }
    { const cp = camera.position, gx = Math.round(cp.x / 6.07) * 6.07, gz = Math.round(cp.z / 6.07) * 6.07; ground.position.set(gx, -.02, gz);
      if (ground.material.map) ground.material.map.offset.set(gx / 6.07, -gz / 6.07) }
    bakeSky(dt); composer.render();
  }
  requestAnimationFrame(frame);
  T = blend(Object.keys(W)); NUM.forEach(k => L[k] = T[k]); L.sky.forEach((c, i) => c.copy(T.sky[i]));
  yearPost(2026);

  return {
    on(ev, f){ (handlers[ev] = handlers[ev] || []).push(f) },
    setNext, choose, setTarget, arrive, sign, cam: () => camera.position.toArray(), street: buildStreet, leaveStreet, streetGo: (i) => street.go(i),
    pickPoints(){ const r = dom.getBoundingClientRect(); return pickables.filter(p => p.geometry.type === "PlaneGeometry").map(p => { const v = new THREE.Vector3(); p.getWorldPosition(v); v.project(camera); return { i: p.userData.pick, x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height } }) },
    arrowPoints(){ const r = dom.getBoundingClientRect(); return street.arrows.map((a, i) => { const v = a.position.clone().project(camera); return { i, x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height, vis: a.visible && v.z < 1 } }) },
    debugPick(px, py){ const r = dom.getBoundingClientRect(); ndc.set((px - r.left) / r.width * 2 - 1, -(py - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, camera);
      return ray.intersectObjects(scene.children, true).slice(0, 4).map(h => ({ type: h.object.type, geo: h.object.geometry && h.object.geometry.type, d: Math.round(h.distance), inst: h.instanceId, vis: h.object.visible, parentVis: h.object.parent && h.object.parent.visible })) },
    look: () => L, time: hhmmss, day: dayness, fps: () => fps, pixelRatio: () => pr, tier: () => tier, assetsReady: () => ({ ...assets.ready }), progress: () => assets.progress || 0, mode: () => mode, walkerZ: () => wz,
    setTime(min){ tOff += min - simMinutes() },
    debugKit(){ if (!street.group) return null; const out = []; street.group.children.forEach(o => { if (o.isInstancedMesh && o.material && /kit|plaster|objects|trim|glass/.test(o.material.name + (o.material === (KITP && KITP.glass) ? 'kitglass' : ''))){ o.geometry.computeBoundingBox(); const m = new THREE.Matrix4(); o.getMatrixAt(0, m); const b = o.geometry.boundingBox.clone().applyMatrix4(m); out.push([o.material.name, o.count, b.min.toArray().map(v => +v.toFixed(1)), b.max.toArray().map(v => +v.toFixed(1))]) } }); return out.slice(0, 8) },
    view(p, yaw = 0, pitch = .05){ if (mode !== "street" || !street.group) return; street.to = null; const o = street.group.position; if (p) camera.position.set(o.x + p[0], p[1], o.z + p[2]); cam.tyaw = cam.yaw = yaw; cam.tpitch = cam.pitch = pitch },
    walking: () => mode === "road" && !!target,
    info: () => ({ kit: KITP ? Object.keys(KITP.parts).length : (assets.models.modular_urban_apartments_facade ? 'loaded, not built' : 'no model'), kitB: street.kitN, calls: renderer.info.render.calls, tris: renderer.info.render.triangles, geo: renderer.info.memory.geometries, tex: renderer.info.memory.textures, road: roadMat.opacity, walk: walkMat.opacity, kids: scene.children.length }),
    stop(){ running = false; ro.disconnect(); vio.disconnect(); leaveStreet(); try { composer.dispose && composer.dispose(); pmrem.dispose() } catch (e) {} renderer.dispose(); renderer.forceContextLoss(); dom.remove() },
  };
}
