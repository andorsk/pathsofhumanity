// Sound, generated live with Web Audio: an ambient bed that blends like the visuals, plus footsteps and cues.
window.Sound = (() => {
  let ctx = null, master = null, muted = false, birdT = 0, crackT = 0, NB = null;
  try { muted = localStorage.getItem("pfh.mute") === "1" } catch (e) {}
  const ch = {}; let L = null, day = 1;
  const noiseBuf = () => { const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b };
  const loopNoise = (buf) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(); return s };
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g };
  const filt = (type, f, q = .7) => { const x = ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x };
  function chain(src, ...nodes){ let n = src; for (const m of nodes){ n.connect(m); n = m } return n }
  function init(){
    if (ctx) { if (ctx.state !== "running" && !document.hidden) ctx.resume(); return }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC(); master = gain(muted ? 0 : .8, ctx.destination);
    const comp = ctx.createDynamicsCompressor(); comp.connect(master); const bus = gain(1, comp);
    const nb = NB = noiseBuf();
    document.addEventListener("visibilitychange", () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else if (!muted) ctx.resume() });
    // wind: lowpass noise with a slow sweep
    ch.wind = gain(0, bus); const wf = filt("lowpass", 380); chain(loopNoise(nb), wf, ch.wind);
    const lfo = ctx.createOscillator(); lfo.frequency.value = .07; const lg = gain(220); lfo.connect(lg); lg.connect(wf.frequency); lfo.start();
    // city hum: band noise + low tones
    ch.city = gain(0, bus); chain(loopNoise(nb), filt("bandpass", 140, .6), ch.city);
    for (const f of [55, 110.5]){ const o = ctx.createOscillator(); o.frequency.value = f; chain(o, gain(.18), ch.city); o.start() }
    // rain: bright hiss
    ch.rain = gain(0, bus); chain(loopNoise(nb), filt("highpass", 2600), filt("lowpass", 9000), ch.rain);
    // drones: two detuned saws, tremolo
    ch.drone = gain(0, bus); const df = filt("lowpass", 900); df.connect(ch.drone);
    for (const f of [182, 185.5]){ const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = f; chain(o, gain(.3), df); o.start() }
    // fire: crackle bed (bursts are scheduled in mix)
    ch.fire = gain(0, bus); chain(loopNoise(nb), filt("bandpass", 900, .5), ch.fire);
    // pad: an open chord for the strange worlds
    ch.pad = gain(0, bus); const pf = filt("lowpass", 1600); pf.connect(ch.pad);
    for (const f of [146.8, 220, 277.2, 329.6, 440]){ const o = ctx.createOscillator(); o.type = "sine"; o.frequency.value = f; o.detune.value = (Math.random() - .5) * 8; chain(o, gain(.14), pf); o.start() }
    ch.bus = bus;
    tick();
  }
  const set = (g, v, tc = 1.2) => g && g.gain.setTargetAtTime(v, ctx.currentTime, tc);
  function mix(look, d){ L = look; day = d; if (!ctx) return;
    set(ch.wind, .05 + L.fog * .12 + L.snow * .18 + (1 - Math.min(1, L.cityH)) * .06 + L.ruin * .1);
    set(ch.city, Math.min(.35, L.cityH * L.dens * .28 * (1 - L.space) * (1 - L.ruin * .8)));
    set(ch.rain, L.rain * .35);
    set(ch.drone, L.drones * .05 + L.scan * .03);
    set(ch.fire, L.fire * .16);
    set(ch.pad, Math.min(.16, (L.aurora + L.mind + L.crystal + L.space + L.depart) * .07));
  }
  function blip(f, dur, type = "sine", vol = .2, at = 0){ if (!ctx) return; const t = ctx.currentTime + at, o = ctx.createOscillator(), g = gain(0, ch.bus); o.type = type; o.frequency.value = f; o.connect(g);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.start(t); o.stop(t + dur + .05) }
  function burst(fc, dur, vol, q = 1){ if (!ctx) return; const t = ctx.currentTime, s = ctx.createBufferSource(); s.buffer = NB; s.loopStart = 0; const f = filt("bandpass", fc, q), g = gain(0, ch.bus); chain(s, f, g);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.start(t, Math.random() * 1.8); s.stop(t + dur + .02) }
  function tick(){ if (!ctx) return; setTimeout(tick, 120); if (!L || muted || document.hidden) return;
    birdT -= .12; if (birdT < 0 && L.green > .3 && day > .4 && !muted){ birdT = 1 + Math.random() * 5 / L.green; const f = 2400 + Math.random() * 1800; for (let i = 0; i < 2 + Math.random() * 3; i++) chirp(f * (1 + Math.random() * .2), i * .11) }
    crackT -= .12; if (crackT < 0 && L.fire > .1){ crackT = Math.random() * .5 / L.fire; burst(1500 + Math.random() * 3000, .05, .25 * L.fire, 3) } }
  function chirp(f, at){ const t = ctx.currentTime + at, o = ctx.createOscillator(), g = gain(0, ch.bus); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.5, t + .07); o.connect(g);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.05, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + .09); o.start(t); o.stop(t + .12) }
  return {
    init, mix,
    step(){ burst(L && L.snow > .3 ? 2200 : 260, .09, .22, L && L.snow > .3 ? .8 : 1.2) },
    chime(){ blip(880, 1.4, "sine", .12); blip(1318.5, 1.6, "sine", .07, .06) },
    fork(){ blip(196, 2.6, "triangle", .16); blip(293.7, 2.6, "sine", .1, .12); blip(392, 2.4, "sine", .06, .24) },
    pick(){ blip(659.3, .5, "sine", .1); blip(987.8, .6, "sine", .06, .05) },
    arrive(){ if (!ctx) return; [220, 277.2, 329.6, 440, 554.4].forEach((f, i) => { const t = ctx.currentTime, o = ctx.createOscillator(), g = gain(0, ch.bus); o.frequency.value = f; o.connect(g);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.07, t + 2 + i * .2); g.gain.exponentialRampToValueAtTime(.0001, t + 7); o.start(t); o.stop(t + 7.1) }) },
    mute(b){ muted = b; try { localStorage.setItem("pfh.mute", b ? "1" : "0") } catch (e) {} if (master) master.gain.setTargetAtTime(b ? 0 : .8, ctx.currentTime, .1) },
    muted: () => muted, state: () => ctx ? ctx.state : "none", level: (k) => ch[k] ? ch[k].gain.value : 0, masterGain: () => master ? master.gain.value : -1,
  };
})();
