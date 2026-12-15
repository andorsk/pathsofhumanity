"""Hyper-real stage 2: real street furniture, trees, lamp light, realistic animated people (road and street view)."""
import pathlib
P = pathlib.Path(__file__).parent / "road3d.js"
s = P.read_text()
def rep(a, b):
    global s
    assert a in s, a[:90]; s = s.replace(a, b, 1)

# night tuning carried from stage 1 review: softer, varied windows; less sparkle on glass
rep("isWin = pane; fRough = mix(0.35, 0.03 + 0.06 * fh(cellC + 2.0), pane);", "isWin = pane; fRough = mix(0.35, 0.1 + 0.08 * fh(cellC + 2.0), pane);")
rep("fRough = mix(fRough, 0.05, shop);", "fRough = mix(fRough, 0.12, shop);")
rep("totalEmissiveRadiance = uWinC * isWin * litW * (0.5 + 0.7 * fh(cellC + 1.0)) * mix(0.05, 0.95, uNight);",
    """vec3 roomC = mix(uWinC, vec3(0.75, 0.85, 1.0), step(0.75, fh(cellC + 4.0)) * 0.7);
        totalEmissiveRadiance = roomC * isWin * litW * (0.15 + 0.85 * fh(cellC + 1.0)) * mix(0.04, 0.6, uNight);""")

# ---- models: load, prepare, instance ----
rep("  // ---------- walker ----------", '''  // ---------- real models: street furniture, trees, people ----------
  let D = null, makePerson = null, CL = null;
  async function loadModels(man){
    await Promise.all(Object.entries(man.models).map(async ([k, p]) => { assets.models[k] = (await gltfL.loadAsync(ABASE + p)).scene }));
    await Promise.all(Object.entries(man.people).map(async ([k, p]) => { assets.people[k] = await gltfL.loadAsync(ABASE + p) }));
    buildDressing(); buildPeople(); assets.ready.models = true; applyLook.ei = -1; emit("assets", "models");
  }
  function prep(root, h){ const r = root.clone(true); r.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(r); const k = h ? h / (box.max.y - box.min.y) : 1;
    r.scale.multiplyScalar(k); r.position.y -= box.min.y * k; const w = new THREE.Group(); w.add(r); w.updateMatrixWorld(true); return w }
  function instancify(root, count, parent, shadow = true){ root.updateMatrixWorld(true); const parts = [], zero = new THREE.Matrix4().makeScale(0, 0, 0);
    root.traverse(o => { if (o.isMesh){ const im = new THREE.InstancedMesh(o.geometry, o.material, count); im.castShadow = shadow; im.receiveShadow = true; im.frustumCulled = false;
      for (let i = 0; i < count; i++) im.setMatrixAt(i, zero); parts.push({ im, local: o.matrixWorld.clone() }); parent.add(im) } });
    const m4 = new THREE.Matrix4();
    return { parts, set(i, mat){ for (const p of parts){ m4.multiplyMatrices(mat, p.local); p.im.setMatrixAt(i, m4) } }, hide(i){ for (const p of parts) p.im.setMatrixAt(i, zero) }, done(){ for (const p of parts) p.im.instanceMatrix.needsUpdate = true } };
  }
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x9a8a7a, roughness: 1 });
  const trunkGeo2 = new THREE.CylinderGeometry(.13, .22, 3.2, 9); trunkGeo2.translate(0, 1.6, 0);
  function poolTex(){ return canvasTex(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, "rgba(255,220,170,.85)"); g.addColorStop(.45, "rgba(255,200,140,.25)"); g.addColorStop(1, "rgba(255,190,120,0)"); x.fillStyle = g; x.fillRect(0, 0, 128, 128) }) }
  function buildDressing(){
    const M = assets.models, T = assets.tex;
    if (T.bark){ Object.assign(barkMat, { map: T.bark.map, normalMap: T.bark.normal, roughnessMap: T.bark.rough }); barkMat.color.set(0xffffff); barkMat.needsUpdate = true }
    D = {
      lamp: instancify(prep(M.street_lamp_01, 5.8), NL, env),
      trunk: new THREE.InstancedMesh(trunkGeo2, barkMat, NT),
      canopy: instancify(prep(M.shrub_03, 4.6), NT, env),
      canopy2: instancify(prep(M.shrub_04, 3.2), NT, env),
      bench: instancify(prep(M.painted_wooden_bench), 24, env),
      planter: instancify(prep(M.planter_box_01, .55), 24, env),
      car: instancify(prep(M.covered_car), 16, env),
      pools: new THREE.InstancedMesh(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: poolTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), NL),
    };
    D.trunk.castShadow = true; D.trunk.frustumCulled = false; env.add(D.trunk); D.pools.frustumCulled = false; env.add(D.pools);
    D.bulbs = []; M.street_lamp_01.traverse(o => { if (o.isMesh && /bulb|glass/i.test(o.material.name)) D.bulbs.push(o.material) });
    lampPoles.visible = lampBulbs.visible = trees.visible = trunks.visible = false;
  }
  const mat4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), v4 = new THREE.Vector3(), s4 = new THREE.Vector3(), up4 = new THREE.Vector3(0, 1, 0);
  const at = (x, y, z, ry = 0, sc = 1) => mat4.compose(v4.set(x, y, z), q4.setFromAxisAngle(up4, ry), s4.set(sc, sc, sc));
  function placeDressing(zc, night){
    const lampsOn = L.ruin < .5 && L.space < .5, LS = 18, LSPAN = NL / 2 * LS, lit = Math.min(1, night * 1.4);
    for (let i = 0; i < NL; i++){ const side = i % 2 ? 1 : -1, z0 = Math.floor(i / 2) * LS, z = zc + 40 - (((z0 - zc) % LSPAN) + LSPAN) % LSPAN, x = roadXAt(z) + side * 5.7;
      if (!lampsOn){ D.lamp.hide(i); D.pools.setMatrixAt(i, mat4.makeScale(0, 0, 0)); continue }
      D.lamp.set(i, at(x, 0, z, side > 0 ? Math.PI : 0)); D.pools.setMatrixAt(i, at(x - side * 1.2, .06, z, 0, lit > .05 ? 1 : 0)) }
    D.lamp.done(); D.pools.instanceMatrix.needsUpdate = true; D.pools.material.opacity = lit * .9;
    for (const m of D.bulbs){ if (m.emissive){ m.emissive.set(0xffd9a0); m.emissiveIntensity = lampsOn ? lit * 6 : 0 } }
    for (let i = 0; i < NT; i++){ const b = tSeed[i]; const z = zc + 60 - (((b.z0 - zc) % BAND) + BAND) % BAND; const show = b.s < L.green && L.ruin < .7;
      const x = roadXAt(z) + b.side * (7.2 + b.s2 * 8), sc = .85 + b.s2 * .5;
      if (!show){ D.trunk.setMatrixAt(i, mat4.makeScale(0, 0, 0)); D.canopy.hide(i); D.canopy2.hide(i); continue }
      D.trunk.setMatrixAt(i, at(x, 0, z, b.s * 6, sc));
      if (b.s2 < .5){ D.canopy.set(i, at(x, 2.3 * sc, z, b.s * 6, sc)); D.canopy2.hide(i) } else { D.canopy2.set(i, at(x, 2.6 * sc, z, b.s * 6, sc * 1.25)); D.canopy.hide(i) } }
    D.trunk.instanceMatrix.needsUpdate = true; D.canopy.done(); D.canopy2.done();
    const busy = Math.min(1, L.cityH * L.dens + L.green * .4) * (1 - L.ruin) * (1 - L.space);
    for (let i = 0; i < 24; i++){ const side = i % 2 ? 1 : -1, z0 = Math.floor(i / 2) * 30 + 9, span = 12 * 30, z = zc + 40 - (((z0 - zc) % span) + span) % span, x = roadXAt(z) + side * 5.9;
      if (rnd(i + 8000) > busy){ D.bench.hide(i); D.planter.hide(i); continue }
      D.bench.set(i, at(x, .12, z, side > 0 ? -Math.PI / 2 : Math.PI / 2)); D.planter.set(i, at(x, .12, z - 2.4, side > 0 ? -Math.PI / 2 : Math.PI / 2)) }
    D.bench.done(); D.planter.done();
    for (let i = 0; i < 16; i++){ const side = i % 2 ? 1 : -1, z0 = Math.floor(i / 2) * 47 + 20, span = 8 * 47, z = zc + 40 - (((z0 - zc) % span) + span) % span, x = roadXAt(z) + side * 9.5;
      if (rnd(i + 8100) > busy * .8 + L.ruin * .6){ D.car.hide(i); continue } D.car.set(i, at(x, 0, z, rnd(i + 8200) * .2 + (L.ruin > .5 ? rnd(i) * 2 : 0))) }
    D.car.done();
  }
  function buildPeople(){
    const P = assets.people, sol = P.soldier, mic = P.michelle; if (!sol || !mic) return;
    const keep = (c) => { const k = c.clone(); k.tracks = k.tracks.filter(t => t.name.endsWith(".quaternion")); return k };
    CL = { walk: keep(sol.animations.find(a => a.name === "Walk")), idle: keep(sol.animations.find(a => a.name === "Idle")), run: keep(sol.animations.find(a => a.name === "Run")) };
    makePerson = (kind) => { const src = kind ? sol : mic; const o = SkeletonUtils.clone(src.scene); const box = new THREE.Box3().setFromObject(o); const k = 1.74 / (box.max.y - box.min.y);
      o.scale.multiplyScalar(k); o.position.y = -box.min.y * k; const g = new THREE.Group(); g.add(o);
      o.traverse(n => { if (n.isMesh){ n.castShadow = true; n.receiveShadow = true; n.frustumCulled = false } });
      const mixer = new THREE.AnimationMixer(o), a = { walk: mixer.clipAction(CL.walk), idle: mixer.clipAction(CL.idle), run: mixer.clipAction(CL.run) };
      Object.values(a).forEach(x => { x.play(); x.setEffectiveWeight(0) }); a.walk.setEffectiveWeight(1); a.walk.time = Math.random() * 2;
      return { g, mixer, a } };
    // the walker
    me.visible = false; D.me = makePerson(0); walker.add(D.me.g); D.me.g.rotation.y = Math.PI;
    // crowds on the road
    const n = tier >= 2 ? 12 : tier >= 1 ? 7 : 4;
    D.crowd = peds.slice(0, n).map((p, i) => { p.h.visible = false; const pp = makePerson(i % 2); env.add(pp.g); return { ...p, pp } });
    peds.forEach(p => p.h.visible = false); D.pedsOff = true;
  }
  function stepPeople(dt, t){
    if (!D || !D.me) return;
    const m = D.me, run = Math.max(0, Math.min(1, (speed - 2.6) / 1.5)), walk = Math.min(1, speed / 1.2) * (1 - run);
    m.a.walk.setEffectiveWeight(walk); m.a.run.setEffectiveWeight(run); m.a.idle.setEffectiveWeight(Math.max(0, 1 - walk - run));
    m.a.walk.timeScale = Math.max(.6, Math.min(2.2, speed / 1.45)); m.a.run.timeScale = Math.max(.8, Math.min(2.4, speed / 3.9)); m.mixer.update(dt);
    const crowd = Math.min(1, L.cityH * L.dens * 1.3 + L.green * .3) * (1 - L.ruin) * (1 - L.space);
    D.crowd.forEach((p, i) => { const span = 200, z = wz + 30 - (((p.s * span - p.dir * t * 1.35) % span) + span) % span; p.pp.g.visible = p.s3 < crowd;
      if (!p.pp.g.visible) return; p.pp.g.position.set(roadXAt(z) + p.side * (4.3 + p.s2 * 1.1), .12, z); p.pp.g.rotation.y = p.dir > 0 ? 0 : Math.PI; p.pp.mixer.update(dt) });
  }

  // ---------- walker ----------''')
rep("    peds.forEach((p, i) => { const span = 260,", "    if (!D || !D.pedsOff) peds.forEach((p, i) => { const span = 260,")
rep("    clouds.forEach((c) => {", "    if (D) placeDressing(zc, 1 - dayness());\n    clouds.forEach((c) => {")
rep("      stepPhase += Math.min(speed, 7) * dt * 1.5; animHuman(me, stepPhase, Math.min(1, speed));", "      stepPeople(dt, t); stepPhase += Math.min(speed, 7) * dt * 1.5; animHuman(me, stepPhase, Math.min(1, speed));")
rep("const halo = new THREE.PointLight(0xbcd4ff, 4, 9, 2);", "const halo = new THREE.PointLight(0xbcd4ff, 1.2, 7, 2);")

# ---- street view: facade buildings, real furniture, real people ----
rep('''    const road = new THREE.Mesh(new THREE.PlaneGeometry(10, 140), new THREE.MeshStandardMaterial({ color: 0x2a2d31, roughness: .9 })); road.rotation.x = -Math.PI / 2; road.position.set(0, .01, -50); g.add(road);
    for (const s of [-1, 1]){ const walk = new THREE.Mesh(new THREE.BoxGeometry(4, .18, 140), new THREE.MeshStandardMaterial({ color: props.has("ruins") ? 0x3a3532 : 0x8d9096, roughness: .9 })); walk.position.set(s * 7, .09, -50); g.add(walk) }''',
'''    const scaleUV = (geo, su, sv) => { const u = geo.attributes.uv; for (let k = 0; k < u.count; k++) u.setXY(k, u.getX(k) * su, u.getY(k) * sv); u.needsUpdate = true; return geo };
    const road = new THREE.Mesh(scaleUV(new THREE.PlaneGeometry(10, 140), 2.5, 35), roadMat); road.rotation.x = -Math.PI / 2; road.position.set(0, .01, -50); road.receiveShadow = true; g.add(road);
    for (const s of [-1, 1]){ const walk = new THREE.Mesh(scaleUV(new THREE.BoxGeometry(4, .18, 140), 1, 35), walkMat); walk.position.set(s * 7, .09, -50); walk.receiveShadow = true; g.add(walk) }''')
rep('''    const facades = [];
    for (const side of [-1, 1]) for (let i = 0; i < 9; i++){''', '''    const facades = [];
    const sGeo = bGeo.clone(); const sType = new THREE.InstancedBufferAttribute(new Float32Array(18), 1); sGeo.setAttribute("aType", sType);
    const sB = new THREE.InstancedMesh(sGeo, bMat, 18); sB.castShadow = sB.receiveShadow = true; sB.frustumCulled = false; g.add(sB); let sbi = 0;
    for (const side of [-1, 1]) for (let i = 0; i < 9; i++){''')
rep('''      const mat = bm(side, i); mat.emissiveMap = winTex.clone(); mat.emissiveMap.repeat.set(2.2, Math.max(.4, h / 24)); mat.emissiveMap.needsUpdate = true; const b = new THREE.Mesh(new THREE.BoxGeometry(8, h, 13), mat); b.position.set(side * 13.2, h / 2, -i * 15);
      if (props.has("ruins")){ b.rotation.z = (rnd(i + 40) - .5) * .25; b.scale.y = .4 + rnd(i + 50) * .6 } g.add(b); facades.push(b) }''',
'''      sType.array[sbi] = props.has("split") ? (side < 0 ? 1 : 0) : props.has("crystal") ? 0 : props.has("ruins") ? 2 : h > 30 ? (rnd(i + 60) < .6 ? 0 : 2) : (rnd(i + 61) < .5 ? 1 : 2);
      const ruinS = props.has("ruins") ? .4 + rnd(i + 50) * .6 : 1;
      sB.setMatrixAt(sbi++, mat4.compose(v4.set(side * 13.2, 0, -i * 15), q4.setFromAxisAngle(new THREE.Vector3(0, 0, 1), props.has("ruins") ? (rnd(i + 40) - .5) * .25 : 0), s4.set(8, h * ruinS, 13.4))) }
    sB.instanceMatrix.needsUpdate = true; sType.needsUpdate = true;''')
rep('''    if (props.has("lamps") || props.has("crowd")) for (let i = 0; i < 8; i++){''', '''    const real = !!(D && makePerson), Mo = assets.models;
    if (real){
      const lamp = prep(Mo.street_lamp_01, 5.8); if (!props.has("ruins")) for (let i = 0; i < 8; i++){ const sd = i % 2 ? 1 : -1, l = add(lamp.clone(), sd * 5.6, 0, -i * 12); l.rotation.y = sd > 0 ? Math.PI : 0;
        const pl = new THREE.PointLight(0xffd59a, 0, 16, 2); pl.position.set(sd * 4.6, 5.4, -i * 12); pl.userData.lamp = 1; g.add(pl) }
      const cars = prep(Mo.covered_car); for (let i = 0; i < 6; i++){ if (rnd(i + 90) < (props.has("empty") ? .7 : .35)) continue; const sd = i % 2 ? 1 : -1; add(cars.clone(), sd * 3.6, 0, -8 - i * 11).rotation.y = (rnd(i) - .5) * .1 + (props.has("ruins") ? rnd(i + 9) * 2 : 0) }
      if (!props.has("ruins") && !props.has("empty")){ const bench = prep(Mo.painted_wooden_bench), pl = prep(Mo.planter_box_01, .55), sh = prep(Mo.shrub_04, .8);
        for (let i = 0; i < 5; i++){ const sd = i % 2 ? 1 : -1; add(bench.clone(), sd * 8.2, .18, -6 - i * 13).rotation.y = sd > 0 ? -Math.PI / 2 : Math.PI / 2; add(pl.clone(), sd * 8.2, .18, -9 - i * 13); add(sh.clone(), sd * 8.2, .6, -9 - i * 13) } }
    }
    if (!real && (props.has("lamps") || props.has("crowd"))) for (let i = 0; i < 8; i++){''')
rep('''    if (props.has("trees") || props.has("garden")) for (let i = 0; i < 16; i++){ const s = i % 2 ? 1 : -1; const tr = add(tree(i), s * (props.has("garden") ? 3.5 + rnd(i) * 2 : 5.6), 0, -i * 7 - rnd(i) * 3); tr.scale.setScalar(.8 + rnd(i + 1) * .6) }''',
'''    if (props.has("trees") || props.has("garden")) for (let i = 0; i < 16; i++){ const s = i % 2 ? 1 : -1, x = s * (props.has("garden") ? 3.5 + rnd(i) * 2 : 5.6), z = -i * 7 - rnd(i) * 3;
      if (real){ const sc = .85 + rnd(i + 1) * .4, tg = new THREE.Group(); const tr = new THREE.Mesh(trunkGeo2, barkMat); tr.castShadow = true; tg.add(tr); const c = prep(i % 2 ? Mo.shrub_03 : Mo.shrub_04, i % 2 ? 4.6 : 3.2); c.position.y = i % 2 ? 2.3 : 2.6; if (!(i % 2)) c.scale.setScalar(1.25); tg.add(c); c.traverse(o => { if (o.isMesh) o.castShadow = true }); add(tg, x, 0, z).scale.setScalar(sc); tg.rotation.y = rnd(i) * 6 }
      else { const tr = add(tree(i), x, 0, z); tr.scale.setScalar(.8 + rnd(i + 1) * .6) } }''')
rep('''    for (let i = 0; i < crowd; i++){ const p = randHuman(i + 300); const walking = rnd(i + 73) < .6 && !props.has("empty");''',
    '''    for (let i = 0; i < Math.min(crowd, real ? (tier >= 2 ? 10 : 6) : crowd); i++){ const walking = rnd(i + 73) < .6 && !props.has("empty"); const rp = real ? makePerson(i % 2) : null; const p = real ? rp.g : randHuman(i + 300); if (rp && !walking){ rp.a.walk.setEffectiveWeight(0); rp.a.idle.setEffectiveWeight(1) }''')
rep('''      street.people.push({ p, walking, ph: i }) }''', '''      street.people.push({ p, walking, ph: i, rp }) }''')
rep('''const sayer = human({ top: "#C66A3A", bottom: "#2A2D33", skin: SKINS[1], hair: HAIR[1] }); sayer.position.set(-4.4, .18, -16.5); sayer.rotation.y = .6; g.add(sayer); street.sayer = sayer }''',
    '''let sayer; if (real){ const sp2 = makePerson(1); sp2.a.walk.setEffectiveWeight(0); sp2.a.idle.setEffectiveWeight(1); sayer = sp2.g; street.sayerRig = sp2 } else sayer = human({ top: "#C66A3A", bottom: "#2A2D33", skin: SKINS[1], hair: HAIR[1] });
      sayer.position.set(-4.4, .18, -16.5); sayer.rotation.y = .6; g.add(sayer); street.sayer = sayer }''')
rep('''      street.people.forEach(q => { if (!q.walking){ q.p.userData.rig.head.rotation.y = Math.sin(t * .5 + q.ph) * .4; return }''',
    '''      if (street.sayerRig) street.sayerRig.mixer.update(dt);
      street.group.children.forEach(o => { if (o.userData.lamp) o.intensity = 18 * Math.min(1, (1 - dayness()) * 1.5) });
      street.people.forEach(q => { if (q.rp){ q.rp.mixer.update(dt); if (!q.walking) return; const d = q.p.rotation.y === 0 ? 1 : -1; q.p.position.z += d * 1.3 * dt; if (q.p.position.z < -80) q.p.position.z = 4; if (q.p.position.z > 4) q.p.position.z = -80; return }
        if (!q.walking){ q.p.userData.rig.head.rotation.y = Math.sin(t * .5 + q.ph) * .4; return }''')
rep('''      if (street.sayer){ street.sayer.userData.rig.arms[1].rotation.x''', '''      if (street.sayer && !street.sayerRig){ street.sayer.userData.rig.arms[1].rotation.x''')
P.write_text(s); print("stage 2 patched")
