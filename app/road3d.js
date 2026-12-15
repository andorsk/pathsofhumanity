// The road through time, in 3D. A walker follows the road from 2026; milestones are arches with two lanes,
// forks split the road into branches you pick. The land around is a blend of the worlds still possible.
// At the end, street view: eye level, 360° look, arrows to move between spots.
import * as THREE from "three";

const YS = 34;                       // metres of road per year
const zOf = (y) => -(y - 2026) * YS;
const yearOf = (z) => 2026 - z / YS;
const rnd = (s) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) };
const lerp = (a, b, t) => a + (b - a) * t;
const C = (h) => new THREE.Color(h);
const NUM = ["sunY", "sun", "stars", "aurora", "cloud", "rain", "snow", "fog", "fire", "cityH", "dens", "winLit", "neon", "drones", "scan", "ar", "green",
  "grid", "space", "glitch", "monolith", "depart", "mind", "ruin", "round", "crystal", "sync", "split", "bars"];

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

export function create(el, data, opts = {}){
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(1.5, devicePixelRatio || 1));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  el.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, 1, .1, 2000);
  const fog = new THREE.FogExp2(0x9db4c8, .006); scene.fog = fog;
  const hemi = new THREE.HemisphereLight(0xcfe3ff, 0x3a3226, 1.1); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffe2a8, 1.6); sun.position.set(-40, 80, -60); scene.add(sun); scene.add(sun.target);

  // ---------- look state: current eases to target ----------
  const W = data.worlds, BASE = data.base;
  const full = (id) => Object.assign({}, BASE, W[id].look);
  const L = { sky: [C(BASE.sky[0]), C(BASE.sky[1]), C(BASE.sky[2])], winC: C(BASE.winC), sunC: C(BASE.sunC) }; NUM.forEach(k => L[k] = BASE[k]);
  let T = null;
  function blend(ids){
    const tot = ids.reduce((s, id) => s + W[id].p, 0); const t = { sky: [new THREE.Color(0, 0, 0), new THREE.Color(0, 0, 0), new THREE.Color(0, 0, 0)], winC: new THREE.Color(0, 0, 0), sunC: new THREE.Color(0, 0, 0) };
    NUM.forEach(k => t[k] = 0);
    for (const id of ids){ const f = full(id), w = W[id].p / tot;
      NUM.forEach(k => t[k] += (f[k] || 0) * w); f.sky.forEach((h, i) => t.sky[i].add(C(h).multiplyScalar(w))); t.winC.add(C(f.winC).multiplyScalar(w)); t.sunC.add(C(f.sunC).multiplyScalar(w)) }
    if (ids.length > 3){ const g = new THREE.Color(.55, .6, .66); t.sky.forEach(c => c.lerp(g, .25)) } // many futures: muted
    return t;
  }
  function stepLook(dt){ if (!T) return; const a = 1 - Math.exp(-dt * 1.4);
    NUM.forEach(k => L[k] = lerp(L[k], T[k], a)); L.sky.forEach((c, i) => c.lerp(T.sky[i], a)); L.winC.lerp(T.winC, a); L.sunC.lerp(T.sunC, a) }

  // ---------- time of day: 60x from 07:00 ----------
  const clock0 = performance.now(); const START_MIN = 9 * 60;
  let tOff = 0; const simMinutes = () => START_MIN + tOff + (performance.now() - clock0) / 1000;
  const hhmmss = () => { const m = simMinutes(); const h = Math.floor(m / 60) % 24, mi = Math.floor(m) % 60, s = Math.floor((m % 1) * 60); return [h, mi, s].map(v => String(v).padStart(2, "0")).join(":") };
  const dayness = () => { const h = (simMinutes() / 60) % 24; return Math.max(0, Math.min(1, Math.sin((h - 6) / 12 * Math.PI) * 1.6 + .15)) };

  // ---------- sky dome ----------
  const skyU = { a: { value: C("#4F7FC4") }, b: { value: C("#9DC1EA") }, c: { value: C("#EFDCC0") }, sunDir: { value: new THREE.Vector3(0, .3, -1).normalize() },
    sunC: { value: C("#FFE2A8") }, sunI: { value: .7 }, stars: { value: 0 }, aurora: { value: 0 }, time: { value: 0 }, night: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `uniform vec3 a,b,c,sunC; uniform vec3 sunDir; uniform float sunI,stars,aurora,time,night; varying vec3 vP;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164))) * 43758.5453); }
      void main(){ float y = vP.y; vec3 col = y > .25 ? mix(b, a, smoothstep(.25, .9, y)) : mix(c, b, smoothstep(-.05, .25, y));
        col *= mix(1., .18, night);
        float d = max(dot(vP, sunDir), 0.); col += sunC * (pow(d, 600.) * 2. + pow(d, 12.) * .25) * sunI * (1. - night * .8);
        vec3 q = floor(vP * 420.); float s = step(.9965, h(q)) * smoothstep(.0, .3, y); col += vec3(s) * clamp(stars + night * .8, 0., 1.);
        float au = sin(vP.x * 9. + time * .3) * sin(vP.z * 7. - time * .2); col += vec3(.2,.9,.6) * smoothstep(.3,.9,au) * smoothstep(.15,.55,y) * aurora * .5;
        gl_FragColor = vec4(col, 1.); }` }));
  scene.add(sky);

  // ---------- ground ----------
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.MeshStandardMaterial({ color: 0x2b2f2a, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -.02; scene.add(ground);

  // ---------- road geometry (polyline of {x,z}) ----------
  const roadMat = new THREE.MeshStandardMaterial({ color: 0x24272c, roughness: .85 });
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xf2efe6 });
  const walkMat = new THREE.MeshStandardMaterial({ color: 0x8b8f95, roughness: .95 });
  const world = new THREE.Group(); scene.add(world);           // the road and its furniture
  const env = new THREE.Group(); scene.add(env);               // buildings, trees, drones…
  let pts = [{ x: 0, z: 30 }, { x: 0, z: zOf(2026) }];         // walked road
  function roadXAt(z){ for (let i = 1; i < pts.length; i++){ const a = pts[i - 1], b = pts[i]; if (z <= a.z && z >= b.z){ const t = (a.z - z) / (a.z - b.z || 1); return lerp(a.x, b.x, t) } } return pts[pts.length - 1].x }
  function ribbon(path, width, mat, y = 0){ // path: array of Vector2(x,z)
    const pos = [], idx = []; for (let i = 0; i < path.length; i++){ const p = path[i], q = path[Math.min(i + 1, path.length - 1)], o = path[Math.max(i - 1, 0)];
      const dx = q.x - o.x, dz = q.y - o.y, l = Math.hypot(dx, dz) || 1, nx = -dz / l * width / 2, nz = dx / l * width / 2;
      pos.push(p.x + nx, y, p.y + nz, p.x - nx, y, p.y - nz); if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i) }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    return new THREE.Mesh(g, mat);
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
  function fork(dec, glimpses){
    const z = zOf(dec.y), x = roadXAt(z), n = dec.a.length, spread = 7.5, len = 26;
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
  const bMat = new THREE.MeshStandardMaterial({ color: 0x8a8f99, roughness: .8, emissive: 0xffd58a, emissiveMap: winTex, emissiveIntensity: .4 });
  bMat.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace("#include <uv_vertex>", `#include <uv_vertex>
    #if defined(USE_INSTANCING) && defined(USE_EMISSIVEMAP)
      vec3 isc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
      vEmissiveMapUv = vEmissiveMapUv * vec2(max(isc.x, isc.z) / 12.0, isc.y / 56.0);
    #endif`) };
  const bGeo = new THREE.BoxGeometry(1, 1, 1); bGeo.translate(0, .5, 0);
  const builds = new THREE.InstancedMesh(bGeo, bMat, NB); builds.instanceMatrix.setUsage(THREE.DynamicDrawUsage); env.add(builds);
  const tops = new THREE.InstancedMesh(bGeo, bMat, NB); env.add(tops);
  const bSeed = Array.from({ length: NB }, (_, i) => ({ s: rnd(i), s2: rnd(i + 99), s3: rnd(i + 7), side: i % 2 ? 1 : -1, z0: i / NB * BAND }));
  const NT = 260; const trees = new THREE.InstancedMesh(leafGeo, leafMat, NT); env.add(trees); const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, NT); env.add(trunks);
  const tSeed = Array.from({ length: NT }, (_, i) => ({ s: rnd(i + 500), s2: rnd(i + 900), side: i % 2 ? 1 : -1, z0: i / NT * BAND }));
  const ND = 90; const drones = new THREE.InstancedMesh(new THREE.BoxGeometry(.9, .18, .9), new THREE.MeshBasicMaterial({ color: 0xff3b3b }), ND); env.add(drones);
  const dSeed = Array.from({ length: ND }, (_, i) => ({ s: rnd(i + 1300), s2: rnd(i + 1700), s3: rnd(i + 2100) }));
  const NC = 40; const crystals = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1.4), new THREE.MeshStandardMaterial({ color: 0x9ffff0, emissive: 0x6fe8ff, emissiveIntensity: .8, transparent: true, opacity: .85 }), NC); env.add(crystals);
  const NF = 60; const fires = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff7a2a, transparent: true, opacity: .75 }), NF); env.add(fires);
  const fireLight = new THREE.PointLight(0xff6a20, 0, 120, 1.5); scene.add(fireLight);
  const mono = new THREE.Mesh(new THREE.BoxGeometry(14, 90, 4), new THREE.MeshStandardMaterial({ color: 0x050506, roughness: .2, metalness: .8 })); mono.position.y = 45; scene.add(mono);
  const NP = 2200; const pGeo = new THREE.BufferGeometry(); const pPos = new Float32Array(NP * 3); for (let i = 0; i < NP; i++){ pPos[i * 3] = (Math.random() - .5) * 120; pPos[i * 3 + 1] = Math.random() * 40; pPos[i * 3 + 2] = (Math.random() - .5) * 120 }
  pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
  const precip = new THREE.Points(pGeo, new THREE.PointsMaterial({ color: 0xffffff, size: .18, transparent: true, opacity: 0, depthWrite: false })); scene.add(precip);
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
  [builds, tops, trees, trunks, drones, crystals, fires, neons, lampPoles, lampBulbs].forEach(m => m.frustumCulled = false);
  const dummy = new THREE.Object3D();

  function placeEnv(zc, t){
    const cityH = L.cityH, dens = L.dens, ruin = L.ruin, round = L.round, split = L.split;
    for (let i = 0; i < NB; i++){ const b = bSeed[i]; let z = zc + 60 - ((b.z0 + 0) % BAND); z = zc + 60 - (((zc + 60 - z) % BAND) + BAND) % BAND;
      const z2 = zc + 60 - (((b.z0 - zc) % BAND) + BAND) % BAND; const rx = roadXAt(z2);
      const near = 15 + b.s * 70, left = b.side < 0;
      const old = split > .3 && left ? 1 - split * .7 : 1;
      const h = (4 + Math.pow(b.s2, 2.2) * 90 * (cityH * 1.5 + .05) * (near > 30 ? 1 : .55)) * old;
      const show = b.s3 < dens * (1 - L.space) ? 1 : 0;
      dummy.position.set(rx + b.side * near, 0, z2); dummy.scale.set(show * (5 + b.s * 8) * (1 + round * .3), show * h, show * (5 + b.s2 * 8));
      dummy.rotation.set(ruin * (b.s - .5) * .5, b.s3 * .4, ruin * (b.s2 - .5) * .4); dummy.updateMatrix(); builds.setMatrixAt(i, dummy.matrix);
      const top = show && b.s2 > .45 && ruin < .5 ? 1 : 0; dummy.position.y = h; dummy.scale.set(top * (5 + b.s * 8) * .6, top * h * (.12 + b.s * .18), top * (5 + b.s2 * 8) * .6); dummy.updateMatrix(); tops.setMatrixAt(i, dummy.matrix); dummy.position.y = 0 }
    builds.instanceMatrix.needsUpdate = true; tops.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < NT; i++){ const b = tSeed[i]; const z = zc + 60 - (((b.z0 - zc) % BAND) + BAND) % BAND; const show = b.s < L.green ? 1 : 0; const sc = show * (1 + b.s2 * 1.6);
      dummy.position.set(roadXAt(z) + b.side * (6.5 + b.s2 * 16), 0, z); dummy.scale.set(sc, sc * (.8 + b.s * .6), sc); dummy.rotation.set(0, b.s * 6, 0); dummy.updateMatrix(); trees.setMatrixAt(i, dummy.matrix); trunks.setMatrixAt(i, dummy.matrix) }
    trees.instanceMatrix.needsUpdate = true; trunks.instanceMatrix.needsUpdate = true;
    const lampsOn = L.ruin < .5 && L.space < .5, LS = 18, LSPAN = NL / 2 * LS;
    for (let i = 0; i < NL; i++){ const side = i % 2 ? 1 : -1, z0 = Math.floor(i / 2) * LS, z = zc + 40 - (((z0 - zc) % LSPAN) + LSPAN) % LSPAN;
      dummy.position.set(roadXAt(z) + side * 5.6, 0, z); dummy.scale.setScalar(lampsOn ? 1 : 0); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); lampPoles.setMatrixAt(i, dummy.matrix);
      dummy.position.y = 5.2; dummy.updateMatrix(); lampBulbs.setMatrixAt(i, dummy.matrix) }
    lampPoles.instanceMatrix.needsUpdate = true; lampBulbs.instanceMatrix.needsUpdate = true;
    const crowd = Math.min(1, L.cityH * L.dens * 1.3 + L.green * .3) * (1 - L.ruin) * (1 - L.space);
    peds.forEach((p, i) => { const span = 260, z = zc + 40 - (((p.s * span - p.dir * t * 1.3) % span) + span) % span; p.h.visible = p.s3 < crowd;
      p.h.position.set(roadXAt(z) + p.side * (4.1 + p.s2 * 1.3), .16, z); p.h.rotation.y = p.dir > 0 ? Math.PI : 0; animHuman(p.h, t * 5.2 + i, 1) });
    clouds.forEach((c) => { c.m.position.set(roadXAt(zc) + ((c.s * 900 + t * 2) % 900) - 450, 70 + c.s2 * 60, zc - 120 - c.s2 * 500); c.m.material.opacity = Math.min(.85, L.cloud * .9) * (1 - L.space); c.m.material.color.copy(L.sky[2]).lerp(new THREE.Color(1, 1, 1), .6) });
    for (let i = 0; i < ND; i++){ const d = dSeed[i]; const show = d.s < L.drones ? 1 : 0; const z = zc - 20 - d.s2 * 160;
      dummy.position.set(roadXAt(z) + (d.s3 - .5) * 120 + Math.sin(t * .6 + i) * 6, 14 + d.s3 * 40 + Math.sin(t * 1.3 + i) * 1.5, z + Math.cos(t * .5 + i) * 6); dummy.scale.setScalar(show); dummy.rotation.set(0, t + i, 0); dummy.updateMatrix(); drones.setMatrixAt(i, dummy.matrix) }
    drones.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < NC; i++){ const s = rnd(i + 3000), show = s < L.crystal ? 1 : 0; const z = zc - 30 - rnd(i + 3100) * 200;
      dummy.position.set(roadXAt(z) + (rnd(i + 3200) - .5) * 160, 10 + rnd(i + 3300) * 50 + Math.sin(t + i) * 2, z); dummy.scale.setScalar(show * (1 + s * 4)); dummy.rotation.set(t * .2 + i, t * .3, 0); dummy.updateMatrix(); crystals.setMatrixAt(i, dummy.matrix) }
    crystals.instanceMatrix.needsUpdate = true;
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
    const h = (simMinutes() / 60) % 24, ang = (h - 6) / 12 * Math.PI; skyU.sunDir.value.set(Math.cos(ang) * .6, Math.max(-.2, Math.sin(ang) * (.25 + L.sunY)), -.8).normalize();
    const horizon = L.sky[2].clone().lerp(L.sky[1], .5).multiplyScalar(lerp(1, .2, night));
    fog.color.copy(horizon); fog.density = .0025 + L.fog * .014; renderer.setClearColor(horizon);
    hemi.color.copy(L.sky[1]).lerp(new THREE.Color(1, 1, 1), .4); hemi.intensity = lerp(1.15, .22, night) * (L.sun > .05 || night < .5 ? 1 : .7);
    hemi.groundColor.set(0x3a3226).lerp(new THREE.Color(0x2f5a30), L.green * .5);
    sun.color.copy(L.sunC); sun.intensity = L.sun * 1.8 * (1 - night);
    bMat.emissive.copy(L.winC); bMat.emissiveIntensity = Math.min(1.6, L.winLit * 1.2 + night * .9) * (1 - L.ruin * .8);
    bMat.color.set(0x8a8f99).lerp(new THREE.Color(0x3a3532), L.ruin).lerp(new THREE.Color(0xdfe6ee), L.crystal * .4 + L.round * .3);
    ground.material.color.set(0x2b2f2a).lerp(new THREE.Color(0x3d6b3a), L.green * .7).lerp(new THREE.Color(0xe8edf0), L.snow * .8).lerp(new THREE.Color(0x1a1412), L.ruin * .6);
    fires.material.opacity = .75; fireLight.intensity = L.fire * 60 * (1 + Math.sin(t * 13) * .2);
    precip.material.opacity = Math.max(L.rain, L.snow) * .8; precip.material.size = L.snow > L.rain ? .3 : .12;
    neonMat.opacity = Math.min(1, L.neon * 1.2); neonMat.color.setHSL((t * .05) % 1, .9, .6);
    bulbMat.color.set(0x5a5a50).lerp(new THREE.Color(0xffe2a8), Math.min(1, night * 1.6 + .15));
    mono.visible = L.monolith > .05; mono.material.opacity = L.monolith;
    beams.children.forEach((b, i) => { b.material.opacity = L.scan * .12; b.position.x = camera.position.x + Math.sin(t * .4 + i * 1.7) * 60; b.position.z = camera.position.z - 40 - i * 30; b.rotation.x = Math.sin(t * .7 + i) * .4 });
    renderer.toneMappingExposure = 1.05 + (L.glitch > .05 && Math.random() < L.glitch * .05 ? .8 : 0);
  }

  // ---------- walker ----------
  const walker = new THREE.Group();
  const me = human({ top: "#EEF1F4", bottom: "#C9D6E8", skin: "#E8C4A0", hair: "#2B2018", h: 1.12, glow: { emissive: 0x8fb4ff, emissiveIntensity: .18 } }); walker.add(me);
  const halo = new THREE.PointLight(0xbcd4ff, 4, 9, 2); halo.position.y = 2.2; walker.add(halo);
  scene.add(walker);

  // ---------- camera + input ----------
  const cam = { yaw: 0, pitch: .32, dist: 9, tyaw: 0, tpitch: .32 }; let drag = null; let mode = "road";
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const dom = renderer.domElement; dom.style.touchAction = "none"; dom.style.display = "block";
  dom.addEventListener("pointerdown", e => { drag = { x: e.clientX, y: e.clientY, yaw: cam.tyaw, pitch: cam.tpitch, moved: 0 }; dom.setPointerCapture(e.pointerId) });
  dom.addEventListener("pointermove", e => { if (drag){ const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved = Math.max(drag.moved, Math.abs(dx) + Math.abs(dy));
      cam.tyaw = drag.yaw - dx * .005; cam.tpitch = Math.max(mode === "street" ? -.6 : .05, Math.min(mode === "street" ? .6 : 1.1, drag.pitch + dy * .004)) }
    else hover(e) });
  dom.addEventListener("pointerup", e => { const d = drag; drag = null; if (d && d.moved < 6) click(e) });
  dom.addEventListener("wheel", e => { if (mode === "road"){ cam.dist = Math.max(5, Math.min(22, cam.dist + e.deltaY * .01)); e.preventDefault() } }, { passive: false });
  function hit(e, list){ const r = dom.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, camera); return ray.intersectObjects(list, false)[0] }
  function hover(e){ const h = hit(e, mode === "street" ? street.arrows : pickables); dom.style.cursor = h ? "pointer" : "grab" }
  function click(e){ if (mode === "street"){ const h = hit(e, street.arrows); if (h) street.go(h.object.userData.to); return }
    const h = hit(e, pickables); if (h && pending) emit("pick", h.object.userData.pick) }

  // ---------- motion ----------
  let wz = zOf(2026) + 8, wx = 0, target = null, speed = 0, stepPhase = 0, lastStep = 0, arriving = null;
  function walkTo(z, path){ target = { z, path } }
  function choose(i){ if (!pending) return; const p = pending;
    if (p.kind === "fork"){ const g = p.objs.filter(o => o.userData.path)[i]; const path = g.userData.path;
      p.objs.forEach(o => { if (o !== g) o.userData.fade = 1 });
      path.slice(1).forEach(v => pts.push({ x: v.x, z: v.y })); target = { z: path[path.length - 1].y - 2, path } }
    else { p.g.userData.fade = 1; const lx = p.x + (p.dec.a.length === 2 ? (i ? 1 : -1) * 1.6 : 0); target = { z: p.z - 8, lane: lx, back: p.x } }
    pickables.length = 0; pending = null }

  // Build the road ahead up to the next decision.
  function setNext(dec, glimpses){
    clearPending(); const z = zOf(dec.y), last = pts[pts.length - 1];
    if (last.z > z){ lay(segment(last.x, last.z, last.x, z, 4)); pts.push({ x: last.x, z }) }
    for (let y = Math.ceil(yearOf(last.z) + .01); y <= dec.y; y++) if (!posts.some(p => p.y === y)) yearPost(y);
    if (dec.kind === "fork") fork(dec, glimpses); else arch(dec);
    walkTo(z + (dec.kind === "fork" ? 3 : 6));
  }
  function setTarget(ids){ T = blend(ids) }
  function arrive(id){ clearPending(); const last = pts[pts.length - 1], z = zOf(W[id].year);
    if (last.z > z){ lay(segment(last.x, last.z, last.x, z, 4)); pts.push({ x: last.x, z }) }
    for (let y = Math.ceil(yearOf(last.z) + .01); y <= W[id].year; y++) if (!posts.some(p => p.y === y)) yearPost(y);
    T = blend([id]); target = { z: z + 2 }; arriving = id }

  // ---------- street view ----------
  const street = { group: null, arrows: [], spots: [], at: 0, go(i){ street.at = i; const s = street.spots[i]; street.from = camera.position.clone(); street.to = s.clone(); street.t = 0; emit("move", i) } };
  function buildStreet(id){
    const w = W[id], props = new Set(w.street.props), g = new THREE.Group(); street.group = g; scene.add(g);
    env.visible = false; world.visible = false; walker.visible = false;
    T = blend([id]); NUM.forEach(k => L[k] = T[k]); L.sky.forEach((c, i) => c.copy(T.sky[i])); L.winC.copy(T.winC); L.sunC.copy(T.sunC);
    const ox = 0, oz = -5000; g.position.set(ox, 0, oz);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(10, 140), new THREE.MeshStandardMaterial({ color: 0x2a2d31, roughness: .9 })); road.rotation.x = -Math.PI / 2; road.position.set(0, .01, -50); g.add(road);
    for (const s of [-1, 1]){ const walk = new THREE.Mesh(new THREE.BoxGeometry(4, .18, 140), new THREE.MeshStandardMaterial({ color: props.has("ruins") ? 0x3a3532 : 0x8d9096, roughness: .9 })); walk.position.set(s * 7, .09, -50); g.add(walk) }
    const bm = (side, i) => new THREE.MeshStandardMaterial({ color: props.has("ruins") ? 0x3b3634 : props.has("split") && side < 0 ? 0x9a8a78 : props.has("crystal") ? 0xbfeee6 : 0xa0a6ae, roughness: props.has("split") && side > 0 ? .2 : .8,
      metalness: props.has("split") && side > 0 ? .6 : .05, emissive: L.winC, emissiveMap: winTex, emissiveIntensity: props.has("ruins") ? 0 : .5 + L.winLit });
    const facades = [];
    for (const side of [-1, 1]) for (let i = 0; i < 9; i++){
      const h = props.has("split") && side < 0 ? 7 + rnd(i) * 6 : 10 + rnd(i * 3 + side) * 34 * (L.cityH + .3) * (props.has("garden") && !props.has("crowd") ? .5 : 1);
      const mat = bm(side, i); mat.emissiveMap = winTex.clone(); mat.emissiveMap.repeat.set(2.2, Math.max(.4, h / 24)); mat.emissiveMap.needsUpdate = true; const b = new THREE.Mesh(new THREE.BoxGeometry(8, h, 13), mat); b.position.set(side * 13.2, h / 2, -i * 15);
      if (props.has("ruins")){ b.rotation.z = (rnd(i + 40) - .5) * .25; b.scale.y = .4 + rnd(i + 50) * .6 } g.add(b); facades.push(b) }
    // signs on the facades
    w.street.signs.forEach((txt, i) => { if (!txt) return; const side = i % 2 ? 1 : -1;
      const tex = label(txt, { w: 768, h: 200, size: 50, bg: props.has("ruins") ? "rgba(230,225,215,.9)" : props.has("neon") ? "rgba(20,0,30,.88)" : "rgba(10,12,16,.86)", fg: props.has("ruins") ? "#2a2522" : props.has("neon") ? "#7FF0FF" : "#eef1f4" });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.7), new THREE.MeshBasicMaterial({ fog: false, toneMapped: false, map: tex, transparent: true })); m.position.set(side * 9.15, 4.2 + (i % 3), -6 - i * 14); m.rotation.y = -side * Math.PI / 2; g.add(m) });
    const add = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m };
    if (props.has("lamps") || props.has("crowd")) for (let i = 0; i < 8; i++){ const p = add(new THREE.Mesh(new THREE.CylinderGeometry(.06, .08, 5, 6), new THREE.MeshStandardMaterial({ color: 0x1c1f24 })), (i % 2 ? 1 : -1) * 5.4, 2.5, -i * 12);
      const bulb = add(new THREE.Mesh(new THREE.SphereGeometry(.25, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe2a8 })), p.position.x, 5.1, p.position.z); const pl = new THREE.PointLight(0xffd59a, 6, 14, 2); pl.position.copy(bulb.position); g.add(pl) }
    if (props.has("trees") || props.has("garden")) for (let i = 0; i < 16; i++){ const s = i % 2 ? 1 : -1; const tr = add(tree(i), s * (props.has("garden") ? 3.5 + rnd(i) * 2 : 5.6), 0, -i * 7 - rnd(i) * 3); tr.scale.setScalar(.8 + rnd(i + 1) * .6) }
    if (props.has("garden")) for (let i = 0; i < 10; i++){ const p = add(new THREE.Mesh(new THREE.BoxGeometry(2, .5, 3), new THREE.MeshStandardMaterial({ color: 0x4f8a3e })), (i % 2 ? 1 : -1) * 2.2, .25, -i * 11 - 4) }
    if (props.has("screens")) for (let i = 0; i < 6; i++){ const s = i % 2 ? 1 : -1; const sc = add(new THREE.Mesh(new THREE.PlaneGeometry(4, 2.4), new THREE.MeshBasicMaterial({ color: new THREE.Color().setHSL(.55 + rnd(i) * .3, .8, .55) })), s * 9.12, 9 + rnd(i) * 6, -10 - i * 13); sc.rotation.y = -s * Math.PI / 2 }
    if (props.has("holo")) for (let i = 0; i < 10; i++){ const h = add(new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1), new THREE.MeshBasicMaterial({ color: 0x8fd8ff, transparent: true, opacity: .35, side: THREE.DoubleSide, depthWrite: false })), (rnd(i) - .5) * 9, 2.5 + rnd(i + 2) * 3, -i * 8 - 3); h.userData.spin = 1 }
    if (props.has("cameras")) for (let i = 0; i < 10; i++){ const s = i % 2 ? 1 : -1; add(new THREE.Mesh(new THREE.BoxGeometry(.5, .3, .7), new THREE.MeshStandardMaterial({ color: 0xdddddd })), s * 9, 6.2, -i * 9); add(new THREE.Mesh(new THREE.SphereGeometry(.07, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff2020 })), s * 8.8, 6.2, -i * 9 + .3) }
    if (props.has("flags")) for (let i = 0; i < 8; i++){ const s = i % 2 ? 1 : -1; add(new THREE.Mesh(new THREE.PlaneGeometry(1.6, 5), new THREE.MeshStandardMaterial({ color: 0x9a1a1a, side: THREE.DoubleSide })), s * 9.05, 9, -i * 12 - 5).rotation.y = Math.PI / 2 }
    if (props.has("bars")) for (let i = 0; i < 60; i++){ const s = i % 2 ? 1 : -1; add(new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 3, 5), new THREE.MeshStandardMaterial({ color: 0xf4e9ef })), s * 5.2, 1.5, -Math.floor(i / 2) * 2) }
    if (props.has("market") || props.has("shops")) for (let i = 0; i < 6; i++){ const s = i % 2 ? 1 : -1; add(new THREE.Mesh(new THREE.BoxGeometry(1.6, .12, 3.4), new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(rnd(i), .5, .5) })), s * 8.2, 3, -i * 13 - 8).rotation.z = s * .25 }
    if (props.has("bikes")) for (let i = 0; i < 5; i++){ add(new THREE.Mesh(new THREE.TorusGeometry(.35, .04, 6, 16), new THREE.MeshStandardMaterial({ color: 0x222222 })), -5.6, .4, -i * 9 - 3).rotation.y = Math.PI / 2 }
    if (props.has("monolith")){ add(new THREE.Mesh(new THREE.BoxGeometry(20, 140, 6), new THREE.MeshStandardMaterial({ color: 0x050506, metalness: .8, roughness: .2 })), 0, 70, -260) }
    if (props.has("sirens")){ const sl = new THREE.PointLight(0xff2020, 30, 60, 1.5); sl.position.set(0, 12, -30); g.add(sl); sl.userData.siren = 1; street.siren = sl }
    // people: one says the world's line
    const crowd = props.has("crowd") ? 14 : props.has("empty") ? 1 : 5;
    street.people = [];
    for (let i = 0; i < crowd; i++){ const p = randHuman(i + 300); const walking = rnd(i + 73) < .6 && !props.has("empty");
      p.position.set((rnd(i + 70) < .5 ? -1 : 1) * (5.5 + rnd(i + 71) * 2.6), .18, -4 - rnd(i + 72) * 70); p.rotation.y = walking ? (rnd(i + 74) < .5 ? 0 : Math.PI) : rnd(i + 75) * 6; g.add(p);
      street.people.push({ p, walking, ph: i }) }
    if (id !== "extinction"){ const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: label(`“${w.line}”`, { w: 900, h: 220, size: 40, font: "italic 400 {s}px 'Instrument Serif', Georgia, serif", bg: "rgba(250,250,248,.95)", fg: "#111", border: "rgba(0,0,0,.2)" }), depthTest: false, fog: false, toneMapped: false }));
      sp.scale.set(7.2, 1.76, 1); sp.position.set(-4.4, 3.6, -16); g.add(sp); const sayer = human({ top: "#C66A3A", bottom: "#2A2D33", skin: SKINS[1], hair: HAIR[1] }); sayer.position.set(-4.4, .18, -16.5); sayer.rotation.y = .6; g.add(sayer); street.sayer = sayer }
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
  function leaveStreet(){ if (!street.group) return; scene.remove(street.group); street.arrows.forEach(a => scene.remove(a)); street.group = null; street.arrows = []; mode = "road"; env.visible = world.visible = walker.visible = true }

  // ---------- loop ----------
  const prMax = Math.min(1.5, devicePixelRatio || 1); let pr = prMax;
  let last = performance.now(), envT = 0, clockT = 0, fps = 0, frames = 0, fpsT = 0, running = true;
  function resize(){ const w = el.clientWidth, h = el.clientHeight; renderer.setSize(w, h, false); renderer.domElement.style.width = w + "px"; renderer.domElement.style.height = h + "px"; camera.aspect = w / h; camera.updateProjectionMatrix() }
  new ResizeObserver(resize).observe(el); resize();
  function frame(now){
    if (!running) return; requestAnimationFrame(frame);
    const dt = Math.min(.08, (now - last) / 1000); last = now; const t = now / 1000;
    frames++; if (now - fpsT > 1000){ fps = frames * 1000 / (now - fpsT); frames = 0; fpsT = now;
      if (fps < 28 && pr > .6){ pr = Math.max(.6, pr - .2); renderer.setPixelRatio(pr); resize() } else if (fps > 56 && pr < prMax){ pr = Math.min(prMax, pr + .1); renderer.setPixelRatio(pr); resize() } }
    stepLook(dt); applyLook(t);
    if (mode === "road"){
      if (target){ const dz = target.z - wz; const sp = Math.min(9, Math.max(2.5, Math.abs(dz) * .9)); const mv = Math.sign(dz) * Math.min(Math.abs(dz), sp * dt); wz += mv; speed = Math.abs(mv) / dt;
        if (target.path){ wx = roadXAt(wz) } else if (target.lane !== undefined){ const d = (target.z + 8 - wz) / 8; wx = lerp(wx, d > .1 && d < .9 ? target.lane : target.back, 1 - Math.exp(-dt * 3)) } else wx = lerp(wx, roadXAt(wz), 1 - Math.exp(-dt * 4));
        if (Math.abs(target.z - wz) < .05){ const tg = target; target = null; speed = 0; if (tg.lane !== undefined) wx = tg.back; emit("arrived-at", yearOf(wz)); if (arriving){ const id = arriving; arriving = null; setTimeout(() => emit("end", id), 600) } } }
      else speed = 0;
      stepPhase += Math.min(speed, 7) * dt * 1.5; animHuman(me, stepPhase, Math.min(1, speed)); me.userData.rig.head.rotation.y = speed < .1 ? Math.sin(t * .4) * .3 : 0;
      if (speed > .5 && Math.floor(stepPhase / Math.PI) !== lastStep){ lastStep = Math.floor(stepPhase / Math.PI); emit("step") }
      walker.position.set(wx, 0, wz); const ahead = roadXAt(wz - 2) - wx; walker.rotation.y = lerp(walker.rotation.y, Math.atan2(-ahead, 2) * .6, .1);
      cam.yaw += (cam.tyaw - cam.yaw) * .08; cam.pitch += (cam.tpitch - cam.pitch) * .08;
      const cx = wx + Math.sin(cam.yaw) * cam.dist * Math.cos(cam.pitch), cz = wz + Math.cos(cam.yaw) * cam.dist * Math.cos(cam.pitch), cy = 1.6 + Math.sin(cam.pitch) * cam.dist;
      camera.position.lerp(new THREE.Vector3(cx, cy, cz), .1); camera.lookAt(wx, 2.2, wz - 6);
      envT += dt; if (envT > .05){ envT = 0; placeEnv(wz, t) }
      precip.position.set(wx, 0, wz - 20); const pa = pGeo.attributes.position; for (let i = 0; i < NP; i++){ let y = pa.array[i * 3 + 1] - dt * (L.snow > L.rain ? 3 : 24); if (y < 0) y += 40; pa.array[i * 3 + 1] = y } pa.needsUpdate = true;
      mono.position.set(roadXAt(wz - 300), 45, wz - 320); fireLight.position.set(wx, 8, wz - 30);
      [...world.children].forEach(o => { if (o.userData.fade){ o.userData.fade -= dt * .6; o.traverse(m => { if (m.material){ m.material.transparent = true; m.material.opacity = Math.max(0, o.userData.fade) * (m.material.userData.op ?? (m.material.userData.op = m.material.opacity)) } }); if (o.userData.fade <= 0) world.remove(o) } });
    } else {
      if (street.to){ street.t = Math.min(1, street.t + dt * .9); const s = street.t * street.t * (3 - 2 * street.t); camera.position.lerpVectors(street.from, street.to, s); if (street.t >= 1) street.to = null }
      cam.yaw += (cam.tyaw - cam.yaw) * .12; cam.pitch += (cam.tpitch - cam.pitch) * .12;
      const p = camera.position; camera.lookAt(p.x - Math.sin(cam.yaw) * Math.cos(cam.pitch), p.y + Math.sin(cam.pitch) - (street.at === 4 ? .35 : 0), p.z - Math.cos(cam.yaw) * Math.cos(cam.pitch));
      street.group.children.forEach(o => { if (o.userData.spin) o.rotation.y = t + o.position.z });
      street.people.forEach(q => { if (!q.walking){ q.p.userData.rig.head.rotation.y = Math.sin(t * .5 + q.ph) * .4; return } const d = q.p.rotation.y === 0 ? -1 : 1; q.p.position.z += d * 1.25 * dt; if (q.p.position.z < -80) q.p.position.z = 4; if (q.p.position.z > 4) q.p.position.z = -80; animHuman(q.p, t * 5 + q.ph, 1) });
      if (street.sayer){ street.sayer.userData.rig.arms[1].rotation.x = -.6 + Math.sin(t * 2.2) * .25; street.sayer.userData.rig.head.rotation.y = Math.sin(t * .7) * .2 }
      if (street.siren) street.siren.intensity = 30 * (Math.sin(t * 6) > 0 ? 1 : .1);
      street.arrows.forEach((a, i) => a.visible = i !== street.at);
      envT += dt; if (envT > .05){ envT = 0 }
      precip.position.set(p.x, 0, p.z - 10); const pa = pGeo.attributes.position; for (let i = 0; i < NP; i++){ let y = pa.array[i * 3 + 1] - dt * (L.snow > L.rain ? 3 : 24); if (y < 0) y += 40; pa.array[i * 3 + 1] = y } pa.needsUpdate = true;
    }
    clockT += dt; if (clockT > 1){ clockT = 0; posts.forEach(p => { if (Math.abs(zOf(p.y) - wz) < 220) drawPost(p) }); if (street.group) drawPost(street.clock); emit("tick", { year: mode === "street" ? null : Math.max(2026, Math.floor(yearOf(wz))), time: hhmmss(), day: dayness() }) }
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
  T = blend(Object.keys(W)); NUM.forEach(k => L[k] = T[k]); L.sky.forEach((c, i) => c.copy(T.sky[i]));
  yearPost(2026);

  return {
    on(ev, f){ (handlers[ev] = handlers[ev] || []).push(f) },
    setNext, choose, setTarget, arrive, street: buildStreet, leaveStreet, streetGo: (i) => street.go(i),
    pickPoints(){ const r = dom.getBoundingClientRect(); return pickables.filter(p => p.geometry.type === "PlaneGeometry").map(p => { const v = new THREE.Vector3(); p.getWorldPosition(v); v.project(camera); return { i: p.userData.pick, x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height } }) },
    arrowPoints(){ const r = dom.getBoundingClientRect(); return street.arrows.map((a, i) => { const v = a.position.clone().project(camera); return { i, x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height, vis: a.visible && v.z < 1 } }) },
    look: () => L, time: hhmmss, day: dayness, fps: () => fps, pixelRatio: () => pr, mode: () => mode, walkerZ: () => wz,
    setTime(min){ tOff += min - simMinutes() },
    stop(){ running = false; renderer.dispose() },
  };
}
