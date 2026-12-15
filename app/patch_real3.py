"""Hyper-real stage 3: world effects — fire and smoke, rain streaks and wet roads, drones, neon, rubble, glass crystals, monolith."""
import pathlib
P = pathlib.Path(__file__).parent / "road3d.js"
s = P.read_text()
def rep(a, b):
    global s
    assert a in s, a[:90]; s = s.replace(a, b, 1)

rep("  [builds, tops, trees, trunks, drones, crystals, fires, neons, lampPoles, lampBulbs].forEach(m => m.frustumCulled = false);", '''  [builds, tops, trees, trunks, drones, crystals, fires, neons, lampPoles, lampBulbs].forEach(m => m.frustumCulled = false);
  // ---- fire and smoke: particles rising from fire spots (road: up to NF spots; street view reuses them) ----
  const FPER = 14, SPER = 10, fireU = { uTime: { value: 0 }, uScale: { value: 400 } };
  function particles(per, smoke){
    const n = NF * per, geo = new THREE.BufferGeometry(), base = new Float32Array(n * 3), seed = new Float32Array(n);
    for (let i = 0; i < n; i++){ base[i * 3 + 1] = -1e4; seed[i] = Math.random() }
    geo.setAttribute("position", new THREE.BufferAttribute(base, 3)); geo.setAttribute("seed", new THREE.BufferAttribute(seed, 1));
    const mat = new THREE.ShaderMaterial({ uniforms: fireU, transparent: true, depthWrite: false, blending: smoke ? THREE.NormalBlending : THREE.AdditiveBlending, fog: false,
      vertexShader: `attribute float seed; uniform float uTime, uScale; varying float vLife; varying float vSeed;
        void main(){ float life = fract(uTime * ${"0.22" if smoke else "0.9"} + seed); vLife = life; vSeed = seed;
          vec3 p = position + vec3(sin(seed * 40.0 + uTime) * ${"2.5" if smoke else "0.5"} * life, life * ${"22.0" if smoke else "3.2"}, cos(seed * 31.0 + uTime) * ${"2.5" if smoke else "0.5"} * life);
          vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
          gl_PointSize = ${"(2.0 + life * 9.0)" if smoke else "(1.0 - life) * 2.6 + 0.4"} * uScale / -mv.z; }`,
      fragmentShader: `varying float vLife; varying float vSeed;
        void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d); if (r > 0.5) discard; float a = smoothstep(0.5, 0.0, r);
          ${'gl_FragColor = vec4(vec3(0.16 + 0.08 * vSeed), a * 0.32 * (1.0 - vLife) * smoothstep(0.0, 0.15, vLife));' if smoke else
            'vec3 c = mix(vec3(4.0, 2.6, 1.1), vec3(2.2, 0.5, 0.08), smoothstep(0.1, 0.7, vLife)); gl_FragColor = vec4(c * a, a * (1.0 - vLife));'} }` });
    const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; scene.add(pts); return { pts, base, per };
  }
  const flames = particles(FPER, false), smoke = particles(SPER, true);
  function setFireSpot(i, x, y, z){ for (const sys of [flames, smoke]) for (let k = 0; k < sys.per; k++){ const j = (i * sys.per + k) * 3; sys.base[j] = x + (Math.random() - .5) * 1.6; sys.base[j + 1] = y; sys.base[j + 2] = z + (Math.random() - .5) * 1.6 } }
  function fireDone(){ flames.pts.geometry.attributes.position.needsUpdate = true; smoke.pts.geometry.attributes.position.needsUpdate = true }
  fires.visible = false;
  // ---- rain streaks ----
  const NR = 1800, rainGeo = new THREE.BufferGeometry(), rainPos = new Float32Array(NR * 6);
  for (let i = 0; i < NR; i++){ const x = (Math.random() - .5) * 90, y = Math.random() * 40, z = (Math.random() - .5) * 90; rainPos.set([x, y, z, x + .05, y - .7, z], i * 6) }
  rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
  const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0xaab8c8, transparent: true, opacity: 0, depthWrite: false })); rain.frustumCulled = false; scene.add(rain);
  // ---- rubble for ruined worlds ----
  const NRB = 220, rubbleMat = new THREE.MeshStandardMaterial({ color: 0x7a746c, roughness: 1 });
  const rubble = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), rubbleMat, NRB); rubble.castShadow = rubble.receiveShadow = true; rubble.frustumCulled = false; env.add(rubble);
  // ---- drones with lights; crystals as glass; the monolith polished ----
  drones.material = new THREE.MeshStandardMaterial({ color: 0x1b1d21, metalness: .8, roughness: .35, emissive: 0xff2a2a, emissiveIntensity: 0 });
  crystals.material = new THREE.MeshPhysicalMaterial({ color: 0xcffff6, metalness: 0, roughness: .04, transmission: tier >= 1 ? .92 : 0, thickness: 1.6, ior: 1.45, iridescence: 1, iridescenceIOR: 1.3, transparent: tier < 1, opacity: tier < 1 ? .8 : 1, emissive: 0x5fd8e8, emissiveIntensity: .25 });
  neonMat.toneMapped = false;''')
# placement: fire spots, rubble
rep('''    for (let i = 0; i < NF; i++){ const s = rnd(i + 4000), show = s < L.fire ? 1 : 0; const z = zc - 10 - rnd(i + 4100) * 180, side = i % 2 ? 1 : -1;''',
    '''    for (let i = 0; i < NRB; i++){ const b = bSeed[i * 2 % NB]; const z = zc + 50 - (((b.z0 * 1.7 + i - zc) % BAND) + BAND) % BAND; const show = rnd(i + 9100) < L.ruin;
      const sc = show ? .5 + rnd(i + 9200) * 2.4 : 0; dummy.position.set(roadXAt(z) + b.side * (6 + rnd(i + 9300) * 18), sc * .3, z); dummy.scale.set(sc * (1 + rnd(i)), sc * .6, sc); dummy.rotation.set(rnd(i + 1) * 3, rnd(i + 2) * 3, rnd(i + 3) * 3); dummy.updateMatrix(); rubble.setMatrixAt(i, dummy.matrix) }
    rubble.instanceMatrix.needsUpdate = true;
    if (mode === "road"){ for (let i = 0; i < NF; i++){ const show = rnd(i + 4000) < L.fire; const z = zc - 15 - rnd(i + 4100) * 170, side = i % 2 ? 1 : -1;
      if (!fireSpots[i] || fireSpots[i].on !== show || Math.abs(fireSpots[i].z - z) > 30){ fireSpots[i] = { on: show, z }; setFireSpot(i, roadXAt(z) + side * (12 + rnd(i + 4200) * 50), show ? 0 : -1e4, z) } } fireDone() }
    for (let i = 0; i < NF; i++){ const s = rnd(i + 4000), show = s < L.fire ? 1 : 0; const z = zc - 10 - rnd(i + 4100) * 180, side = i % 2 ? 1 : -1;''')
rep("  function placeEnv(zc, t){", "  const fireSpots = [];\n  function placeEnv(zc, t){")
# look-driven materials each frame
rep("    precip.material.opacity = Math.max(L.rain, L.snow) * .8; precip.material.size = L.snow > L.rain ? .3 : .12;",
    '''    precip.material.opacity = L.snow * .85; precip.material.size = .3; rain.material.opacity = Math.min(.55, L.rain * .7);
    const wet = Math.min(1, L.rain * 1.3); roadMat.roughness = 1 - wet * .65; walkMat.roughness = 1 - wet * .5; roadMat.envMapIntensity = (applyLook.ei || 1) * (1 + wet * 2);
    fireU.uTime.value = t; fireU.uScale.value = renderer.domElement.height * .55;
    drones.material.emissiveIntensity = (Math.sin(t * 5.5) > .55 ? 5 : .3);
    rubbleMat.color.set(0x7a746c); if (assets.tex.concrete && !rubbleMat.map){ rubbleMat.map = assets.tex.concrete.map; rubbleMat.needsUpdate = true }
    mono.material.metalness = .35; mono.material.roughness = .07;''')
rep("    neonMat.opacity = Math.min(1, L.neon * 1.2); neonMat.color.setHSL((t * .05) % 1, .9, .6);",
    "    neonMat.opacity = Math.min(1, L.neon * 1.2); neonMat.color.setHSL((t * .05) % 1, .95, .55).multiplyScalar(2.6);")
# rain follows the camera
rep("      precip.position.set(wx, 0, wz - 20); const pa = pGeo.attributes.position;", '''      stepRain(dt, camera.position); precip.position.set(wx, 0, wz - 20); const pa = pGeo.attributes.position;''')
rep("      precip.position.set(p.x, 0, p.z - 10); const pa = pGeo.attributes.position;", '''      stepRain(dt, p); precip.position.set(p.x, 0, p.z - 10); const pa = pGeo.attributes.position;''')
rep("  // ---------- walker ----------", '''  function stepRain(dt, c){ if (rain.material.opacity < .01) return; rain.position.set(c.x, 0, c.z - 15); const a = rainGeo.attributes.position.array;
    for (let i = 0; i < NR; i++){ const j = i * 6; a[j + 1] -= dt * 26; a[j + 4] -= dt * 26; if (a[j + 4] < 0){ a[j + 1] += 40; a[j + 4] += 40 } } rainGeo.attributes.position.needsUpdate = true }

  // ---------- walker ----------''')
# street view: fire, drones and rubble come along when the world has them
rep('''    if (props.has("sirens")){''', '''    if (props.has("fire")){ for (let i = 0; i < NF; i++) setFireSpot(i, 0, -1e4, 0); for (let i = 0; i < 6; i++) setFireSpot(i, g.position.x + (i % 2 ? 1 : -1) * (9 + rnd(i) * 4), .2, g.position.z - 12 - i * 14); fireDone() }
    if (props.has("drones")) for (let i = 0; i < 6; i++){ const dr = add(new THREE.Mesh(new THREE.BoxGeometry(.7, .14, .7), drones.material), (rnd(i + 30) - .5) * 14, 9 + rnd(i + 31) * 10, -8 - i * 11); dr.userData.drone = i }
    if (props.has("ruins")) for (let i = 0; i < 40; i++){ const sc = .3 + rnd(i + 70) * 1.6, rb = add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), rubbleMat), (rnd(i + 71) - .5) * 18, sc * .3, -rnd(i + 72) * 70); rb.scale.set(sc * 1.4, sc * .6, sc); rb.rotation.set(rnd(i) * 3, rnd(i + 1) * 3, rnd(i + 2) * 3); rb.castShadow = rb.receiveShadow = true }
    if (props.has("sirens")){''')
rep("      street.group.children.forEach(o => { if (o.userData.spin) o.rotation.y = t + o.position.z });",
    "      street.group.children.forEach(o => { if (o.userData.spin) o.rotation.y = t + o.position.z; if (o.userData.drone !== undefined){ const k = o.userData.drone; o.position.x += Math.sin(t * .7 + k) * dt * 1.5; o.position.y += Math.cos(t * .9 + k) * dt * .4; o.rotation.y = t * .3 + k } });")
rep("  function leaveStreet(){ if (!street.group) return;", "  function leaveStreet(){ if (!street.group) return; for (let i = 0; i < NF; i++) setFireSpot(i, 0, -1e4, 0); fireDone(); fireSpots.length = 0;")
P.write_text(s); print("stage 3 patched")
