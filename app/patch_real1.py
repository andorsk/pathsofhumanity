"""Hyper-real stage 1: tiers, post-processing, image skies + image lighting, shadows, textured road, facade shader."""
import pathlib
P = pathlib.Path(__file__).parent / "road3d.js"
s = P.read_text()
def rep(a, b):
    global s
    assert a in s, a[:90]; s = s.replace(a, b, 1)

rep('import * as THREE from "three";', '''import * as THREE from "three";
import { RGBELoader } from "three/addons/loaders/RGBELoader.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";''')

# ---- renderer, tiers, shadows, composer ----
rep('''  const sun = new THREE.DirectionalLight(0xffe2a8, 1.6); sun.position.set(-40, 80, -60); scene.add(sun); scene.add(sun.target);''',
'''  const sun = new THREE.DirectionalLight(0xffe2a8, 1.6); sun.position.set(-40, 80, -60); scene.add(sun); scene.add(sun.target);
  // Quality tiers: 2 = desktop GPU (ambient occlusion, bloom, 2K shadows), 1 = phones (bloom, 1K shadows), 0 = software / weak GPUs.
  const glc = renderer.getContext(), dbgi = glc.getExtension("WEBGL_debug_renderer_info");
  const gpu = dbgi ? String(glc.getParameter(dbgi.UNMASKED_RENDERER_WEBGL)) : "";
  let tier = opts.tier ?? (/SwiftShader|llvmpipe|software/i.test(gpu) ? 0 : /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) ? 1 : 2);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  sun.shadow.camera.left = -70; sun.shadow.camera.right = 70; sun.shadow.camera.top = 70; sun.shadow.camera.bottom = -70; sun.shadow.camera.near = 1; sun.shadow.camera.far = 400;
  sun.shadow.bias = -.0004; sun.shadow.normalBias = .5;
  const composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, camera));
  const gtao = new GTAOPass(scene, camera, 640, 360); gtao.output = GTAOPass.OUTPUT.Default; composer.addPass(gtao);
  const bloom = new UnrealBloomPass(new THREE.Vector2(640, 360), .55, .55, .86); composer.addPass(bloom);
  const grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uVig: { value: .42 }, uGrain: { value: .028 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uVig, uGrain; varying vec2 vUv;
      void main(){ vec4 c = texture2D(tDiffuse, vUv); vec2 d = vUv - 0.5; c.rgb *= 1.0 - uVig * dot(d, d) * 1.7;
        float n = fract(sin(dot(vUv * (uTime + 1.0), vec2(12.9898, 78.233))) * 43758.5453); c.rgb += (n - 0.5) * uGrain * (0.4 + c.rgb); gl_FragColor = c; }` });
  composer.addPass(grade); composer.addPass(new OutputPass());
  function applyTier(){ gtao.enabled = tier >= 2; bloom.enabled = tier >= 1; grade.enabled = tier >= 1;
    sun.castShadow = tier >= 1; const ms = tier >= 2 ? 2048 : 1024; if (sun.shadow.mapSize.x !== ms){ sun.shadow.mapSize.set(ms, ms); if (sun.shadow.map){ sun.shadow.map.dispose(); sun.shadow.map = null } } }
  applyTier();''')

# ---- sky: real panoramas, crossfaded by time of day, tinted by the world ----
rep('''sunC: { value: C("#FFE2A8") }, sunI: { value: .7 }, stars: { value: 0 }, aurora: { value: 0 }, time: { value: 0 }, night: { value: 0 } };''',
    '''sunC: { value: C("#FFE2A8") }, sunI: { value: .7 }, stars: { value: 0 }, aurora: { value: 0 }, time: { value: 0 }, night: { value: 0 },
    tSkyA: { value: null }, tSkyB: { value: null }, uSkyMix: { value: 0 }, uHasSky: { value: 0 }, uTint: { value: new THREE.Color(1, 1, 1) } };''')
rep('''fragmentShader: `uniform vec3 a,b,c,sunC; uniform vec3 sunDir; uniform float sunI,stars,aurora,time,night; varying vec3 vP;''',
    '''fragmentShader: `uniform vec3 a,b,c,sunC; uniform vec3 sunDir; uniform float sunI,stars,aurora,time,night; varying vec3 vP;
      uniform sampler2D tSkyA, tSkyB; uniform float uSkyMix, uHasSky; uniform vec3 uTint;''')
rep('''        col *= mix(1., .18, night);
        float d = max(dot(vP, sunDir), 0.); col += sunC * (pow(d, 600.) * 2. + pow(d, 12.) * .25) * sunI * (1. - night * .8);''',
    '''        col *= mix(1., .18, night);
        float d = max(dot(vP, sunDir), 0.); col += sunC * (pow(d, 600.) * 2. + pow(d, 12.) * .25) * sunI * (1. - night * .8) * (1. - uHasSky);
        if (uHasSky > 0.5){ vec2 suv = vec2(atan(vP.z, vP.x) / 6.2831853 + 0.5, asin(clamp(vP.y, -1.0, 1.0)) / 3.14159265 + 0.5);
          vec3 img = mix(texture2D(tSkyA, suv).rgb, texture2D(tSkyB, suv).rgb, uSkyMix); col = img * mix(vec3(1.0), uTint, 0.45); }''')
rep('''  scene.add(sky);''', '''  sky.renderOrder = -1; scene.add(sky);''')

# ---- textured road with real-world UVs ----
rep('''    const pos = [], idx = []; for (let i = 0; i < path.length; i++){ const p = path[i], q = path[Math.min(i + 1, path.length - 1)], o = path[Math.max(i - 1, 0)];
      const dx = q.x - o.x, dz = q.y - o.y, l = Math.hypot(dx, dz) || 1, nx = -dz / l * width / 2, nz = dx / l * width / 2;
      pos.push(p.x + nx, y, p.y + nz, p.x - nx, y, p.y - nz); if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i) }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    return new THREE.Mesh(g, mat);''',
'''    const pos = [], idx = [], uv = []; let dist = 0; for (let i = 0; i < path.length; i++){ const p = path[i], q = path[Math.min(i + 1, path.length - 1)], o = path[Math.max(i - 1, 0)];
      const dx = q.x - o.x, dz = q.y - o.y, l = Math.hypot(dx, dz) || 1, nx = -dz / l * width / 2, nz = dx / l * width / 2;
      if (i) dist += Math.hypot(p.x - path[i - 1].x, p.y - path[i - 1].y);
      pos.push(p.x + nx, y, p.y + nz, p.x - nx, y, p.y - nz); uv.push(0, dist / 4, width / 4, dist / 4); if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i) }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m;''')
rep('''ground.rotation.x = -Math.PI / 2; ground.position.y = -.02; scene.add(ground);''', '''ground.rotation.x = -Math.PI / 2; ground.position.y = -.02; ground.receiveShadow = true; scene.add(ground);''')

# ---- facade shader: glass curtain walls, brick and concrete with real window bays, lit rooms at night ----
a = s.index("  const winTex = canvasTex(64, 128,"); b = s.index("  const bGeo = new THREE.BoxGeometry(1, 1, 1);")
s = s[:a] + '''  const winTex = canvasTex(64, 128, (x, w, h) => { x.fillStyle = "#000"; x.fillRect(0, 0, w, h); for (let r = 0; r < 16; r++) for (let c = 0; c < 4; c++){ if (Math.random() < .55){ x.fillStyle = "#fff"; x.fillRect(c * 16 + 4, r * 8 + 2, 9, 5) } } });
  winTex.wrapS = winTex.wrapT = THREE.RepeatWrapping; winTex.colorSpace = THREE.NoColorSpace;
  const blank = new THREE.DataTexture(new Uint8Array([140, 140, 140, 255]), 1, 1); blank.needsUpdate = true;
  const facadeU = { tBrick: { value: blank }, tConc: { value: blank }, uLit: { value: .3 }, uRuin: { value: 0 }, uWinC: { value: C("#FFD58A") }, uCrystal: { value: 0 }, uHasTex: { value: 0 } };
  function facadeMaterial(){ const m = new THREE.MeshStandardMaterial({ color: 0xffffff, map: blank, roughness: .8, metalness: 0, emissive: 0xffffff });
    m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, facadeU);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\\nattribute float aType; varying float vType; varying vec2 vFac; varying float vRoof; varying float vSeed;")
        .replace("#include <uv_vertex>", `#include <uv_vertex>
        vType = aType;
        #ifdef USE_INSTANCING
          vec3 isc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
          vSeed = fract(sin(float(gl_InstanceID) * 12.9898) * 43758.5453);
        #else
          vec3 isc = vec3(1.0); vSeed = 0.5;
        #endif
        vRoof = step(0.5, abs(normal.y));
        vFac = vec2(uv.x * (abs(normal.x) > 0.5 ? isc.z : isc.x), uv.y * isc.y);`);
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
        uniform sampler2D tBrick, tConc; uniform float uLit, uRuin, uCrystal, uHasTex; uniform vec3 uWinC;
        varying float vType; varying vec2 vFac; varying float vRoof; varying float vSeed;
        float fh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`)
        .replace("#include <map_fragment>", `
        vec3 facC; float isWin = 0.0; float fRough = 0.85; float fMetal = 0.0; vec2 cellC = vec2(0.0);
        if (vType < 0.5){
          vec2 bay = vec2(1.6, 3.7); cellC = floor(vFac / bay); vec2 f = fract(vFac / bay);
          float pane = step(0.05, f.x) * step(f.x, 0.95) * step(0.07, f.y) * step(f.y, 0.93);
          facC = mix(vec3(0.2, 0.21, 0.22), vec3(0.04, 0.07, 0.1) + 0.04 * fh(cellC), pane);
          facC = mix(facC, vec3(0.35, 0.6, 0.62) * (0.6 + 0.4 * fh(cellC + 9.0)), uCrystal * pane);
          isWin = pane; fRough = mix(0.35, 0.03 + 0.06 * fh(cellC + 2.0), pane); fMetal = mix(0.75, 0.95, pane);
        } else {
          bool brick = vType < 1.5;
          vec3 tex = brick ? texture2D(tBrick, vFac / 3.2).rgb : texture2D(tConc, vFac / 4.0).rgb;
          tex = mix(brick ? vec3(0.42, 0.24, 0.19) : vec3(0.55, 0.55, 0.53), tex, uHasTex);
          vec2 bay = brick ? vec2(3.0, 3.3) : vec2(4.2, 3.6); cellC = floor(vFac / bay); vec2 f = fract(vFac / bay);
          float w0 = brick ? 0.27 : 0.12;
          float win = step(w0, f.x) * step(f.x, 1.0 - w0) * step(0.3, f.y) * step(f.y, 0.88);
          float sill = step(w0 - 0.04, f.x) * step(f.x, 1.04 - w0) * step(0.24, f.y) * step(f.y, 0.3);
          float frame = step(w0 - 0.02, f.x) * step(f.x, 1.02 - w0) * step(0.28, f.y) * step(f.y, 0.9) * (1.0 - win);
          facC = mix(tex, vec3(0.035, 0.045, 0.055), win); facC = mix(facC, vec3(0.75), sill * 0.7); facC = mix(facC, vec3(0.12), frame);
          isWin = win; fRough = mix(0.95, 0.05, win); fMetal = mix(0.0, 0.5, win);
        }
        if (vFac.y < 4.2 && vRoof < 0.5){
          float sx = fract(vFac.x / 3.0); float shop = step(0.4, vFac.y) * step(vFac.y, 3.6) * step(0.06, sx) * step(sx, 0.94);
          facC = mix(facC * 0.75, vec3(0.04, 0.05, 0.06), shop); isWin = mix(isWin * step(4.2, vFac.y), 1.0, shop);
          cellC = mix(cellC, vec2(floor(vFac.x / 3.0), -9.0), shop); fRough = mix(fRough, 0.05, shop); fMetal = mix(fMetal, 0.5, shop);
        }
        if (vRoof > 0.5){ facC = vec3(0.2); isWin = 0.0; fRough = 0.9; fMetal = 0.0; }
        float broken = uRuin * step(0.45, fh(cellC + 3.0));
        facC *= 1.0 - uRuin * 0.55; isWin *= 1.0 - broken; fRough = mix(fRough, 0.95, broken);
        diffuseColor.rgb = facC;`)
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\\n roughnessFactor = fRough;")
        .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\\n metalnessFactor = fMetal;")
        .replace("#include <emissivemap_fragment>", `float litW = step(1.0 - uLit, fh(cellC + vSeed * 17.0));
        totalEmissiveRadiance = uWinC * isWin * litW * (0.5 + 0.7 * fh(cellC + 1.0)) * 2.2;`);
    };
    return m }
  const bMat = facadeMaterial();
''' + s[b:]
rep('''const builds = new THREE.InstancedMesh(bGeo, bMat, NB); builds.instanceMatrix.setUsage(THREE.DynamicDrawUsage); env.add(builds);''',
    '''const aType = new THREE.InstancedBufferAttribute(new Float32Array(NB), 1); aType.setUsage(THREE.DynamicDrawUsage); bGeo.setAttribute("aType", aType);
  const builds = new THREE.InstancedMesh(bGeo, bMat, NB); builds.instanceMatrix.setUsage(THREE.DynamicDrawUsage); builds.castShadow = builds.receiveShadow = true; env.add(builds);''')
rep('''const tops = new THREE.InstancedMesh(bGeo, bMat, NB); env.add(tops);''', '''const tops = new THREE.InstancedMesh(bGeo, bMat, NB); tops.castShadow = true; env.add(tops);''')
# building types: tall = glass, low = brick, middle = concrete; old side of a split world = brick; ruins = concrete; crystal = glass
rep('''      dummy.position.set(rx + b.side * near, 0, z2); dummy.scale.set(show * (5 + b.s * 8) * (1 + round * .3), show * h, show * (5 + b.s2 * 8));''',
    '''      aType.array[i] = split > .3 && left ? 1 : L.crystal > .4 ? 0 : ruin > .5 ? 2 : h > 38 ? (b.s3 < .8 ? 0 : 2) : h < 18 ? 1 : (b.s < .5 ? 2 : 1);
      dummy.position.set(rx + b.side * near, 0, z2); dummy.scale.set(show * (8 + b.s * 12) * (1 + round * .3), show * h, show * (8 + b.s2 * 12));''')
rep('''    builds.instanceMatrix.needsUpdate = true; tops.instanceMatrix.needsUpdate = true;''', '''    builds.instanceMatrix.needsUpdate = true; tops.instanceMatrix.needsUpdate = true; aType.needsUpdate = true;''')
rep('''      const near = 15 + b.s * 70, left = b.side < 0;''', '''      const near = 17 + b.s * 70, left = b.side < 0;''')
rep('''      const top = show && b.s2 > .45 && ruin < .5 ? 1 : 0; dummy.position.y = h; dummy.scale.set(top * (5 + b.s * 8) * .6, top * h * (.12 + b.s * .18), top * (5 + b.s2 * 8) * .6);''',
    '''      const top = show && b.s2 > .45 && ruin < .5 ? 1 : 0; dummy.position.y = h; dummy.scale.set(top * (8 + b.s * 12) * .6, top * h * (.12 + b.s * .18), top * (8 + b.s2 * 12) * .6);''')

# ---- applyLook: facade uniforms, sky panoramas, image lighting ----
rep('''    bMat.emissive.copy(L.winC); bMat.emissiveIntensity = Math.min(1.6, L.winLit * 1.2 + night * .9) * (1 - L.ruin * .8);
    bMat.color.set(0x8a8f99).lerp(new THREE.Color(0x3a3532), L.ruin).lerp(new THREE.Color(0xdfe6ee), L.crystal * .4 + L.round * .3);''',
'''    facadeU.uWinC.value.copy(L.winC); facadeU.uLit.value = Math.min(.92, L.winLit * .7 + night * .65) * (1 - L.ruin * .9); facadeU.uRuin.value = L.ruin; facadeU.uCrystal.value = L.crystal;
    if (assets.ready.sky) skyPick(h);''')
rep('''    const h = (simMinutes() / 60) % 24, ang = (h - 6) / 12 * Math.PI;''', '''    var h = (simMinutes() / 60) % 24, ang = (h - 6) / 12 * Math.PI;''')
rep('''    hemi.color.copy(L.sky[1]).lerp(new THREE.Color(1, 1, 1), .4); hemi.intensity = lerp(1.15, .22, night) * (L.sun > .05 || night < .5 ? 1 : .7);''',
    '''    hemi.color.copy(L.sky[1]).lerp(new THREE.Color(1, 1, 1), .4); hemi.intensity = lerp(1.15, .22, night) * (L.sun > .05 || night < .5 ? 1 : .7) * (assets.ready.env ? .25 : 1);''')
rep('''    sun.color.copy(L.sunC); sun.intensity = L.sun * 1.8 * (1 - night);''',
    '''    sun.color.copy(L.sunC); sun.intensity = L.sun * (assets.ready.env ? 2.6 : 1.8) * (1 - night);
    const sd = skyU.sunDir.value, fc = mode === "street" ? camera.position : walker.position;
    sun.target.position.set(fc.x, 0, fc.z - 20); sun.position.set(fc.x + sd.x * 150, Math.max(20, sd.y * 150), fc.z - 20 + sd.z * 150);''')
rep('''    renderer.toneMappingExposure = 1.05 + (L.glitch > .05 && Math.random() < L.glitch * .05 ? .8 : 0);''',
    '''    renderer.toneMappingExposure = (assets.ready.env ? lerp(.95, 1.25, night) : 1.05) + (L.glitch > .05 && Math.random() < L.glitch * .05 ? .8 : 0);
    grade.uniforms.uTime.value = t % 100;''')

# ---- asset loading (progressive) ----
rep('''  // ---------- walker ----------''', '''  // ---------- real assets: skies, image lighting, textures (models and people come next) ----------
  const ABASE = opts.assets || "assets/";
  const assets = { ready: {}, sky: {}, env: {}, tex: {}, models: {}, people: {} };
  const texL = new THREE.TextureLoader(), rgbe = new RGBELoader(), gltfL = new GLTFLoader(), pmrem = new THREE.PMREMGenerator(renderer);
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
  const loadTex = (p, srgb) => texL.loadAsync(ABASE + p).then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t });
  async function loadAssets(){
    const man = await (await fetch(ABASE + "manifest.json")).json(); assets.man = man;
    await Promise.all(Object.entries(man.sky).map(async ([k, p]) => { assets.sky[k] = await loadTex(p, true) }));
    skyU.uHasSky.value = 1; assets.ready.sky = true;
    await Promise.all(Object.entries(man.tex).map(async ([k, m]) => { assets.tex[k] = { map: await loadTex(m.map, true), normal: m.normal && await loadTex(m.normal), rough: m.rough && await loadTex(m.rough) } }));
    const T = assets.tex;
    Object.assign(roadMat, { map: T.asphalt.map, normalMap: T.asphalt.normal, roughnessMap: T.asphalt.rough, roughness: 1 }); roadMat.color.set(0xffffff); roadMat.normalScale.set(.8, .8); roadMat.needsUpdate = true;
    Object.assign(walkMat, { map: T.paving.map, normalMap: T.paving.normal, roughnessMap: T.paving.rough, roughness: 1 }); walkMat.color.set(0xd8d8d4); walkMat.needsUpdate = true;
    const gmap = T.concrete.map.clone(); gmap.repeat.set(500, 500); gmap.needsUpdate = true; ground.material.map = gmap; ground.material.needsUpdate = true;
    facadeU.tBrick.value = T.brick.map; facadeU.tConc.value = T.concrete.map; facadeU.uHasTex.value = 1; assets.ready.tex = true;
    await Promise.all(Object.entries(man.hdr).map(async ([k, p]) => { const t = await rgbe.loadAsync(ABASE + p); assets.env[k] = pmrem.fromEquirectangular(t).texture; t.dispose() }));
    assets.ready.env = true; emit("assets", "light");
    if (typeof loadModels === "function") await loadModels(man);
  }
  loadAssets().catch(e => console.warn("assets failed", e));

  // ---------- walker ----------''')

# ---- render through the composer; sizes ----
rep('''    renderer.render(scene, camera);''', '''    composer.render();''')
rep('''  function resize(){ const w = el.clientWidth, h = el.clientHeight; renderer.setSize(w, h, false);''',
    '''  function resize(){ const w = el.clientWidth, h = el.clientHeight; renderer.setSize(w, h, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); gtao.setSize(w * renderer.getPixelRatio(), h * renderer.getPixelRatio());''')
# adaptive: step the tier down when frames drop, before the pixel ratio
rep('''      if (fps < 28 && pr > .6){''', '''      if (fps < 24 && tier > 0 && opts.tier === undefined){ tier--; applyTier() } else if (fps < 28 && pr > .6){''')
rep('''fps: () => fps, pixelRatio: () => pr,''', '''fps: () => fps, pixelRatio: () => pr, tier: () => tier, assetsReady: () => ({ ...assets.ready }),''')
P.write_text(s); print("stage 1 patched")
