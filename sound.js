const Sound = (() => {
  let ctx = null, master, wet, noiseBuf, volume = 0.8;
  let wind, howl, drone, humOut, gustNow = 0, dreadT = 0, box, boxPan, chase, breath;
  const ear = { x: 0, z: 0, yaw: 0 };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
  function init() {
    if (ctx) {
      ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    if (ctx.state === "suspended") ctx.resume();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 6;
    master = ctx.createGain();
    master.gain.value = volume;
    master.connect(comp);
    comp.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ir = ctx.createBuffer(2, ctx.sampleRate * 2.6, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const b = ir.getChannelData(c);
      for (let i = 0; i < b.length; i++) b[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / b.length, 3.2);
    }
    const conv = ctx.createConvolver();
    conv.buffer = ir;
    wet = ctx.createGain();
    wet.gain.value = 0.5;
    wet.connect(conv);
    conv.connect(master);
    wind = ctx.createGain();
    wind.gain.value = 0;
    wind.connect(master);
    for (const [f, q, g, rate] of [[260, 1.2, 0.5, 0.07], [720, 5, 0.16, 0.11]]) {
      const n = loopNoise(), bp = ctx.createBiquadFilter(), gg = ctx.createGain();
      bp.type = "bandpass";
      bp.frequency.value = f;
      bp.Q.value = q;
      gg.gain.value = g;
      const lfo = ctx.createOscillator(), lg = ctx.createGain();
      lfo.frequency.value = rate;
      lg.gain.value = f * 0.45;
      lfo.connect(lg);
      lg.connect(bp.frequency);
      lfo.start();
      n.connect(bp);
      bp.connect(gg);
      gg.connect(wind);
    }
    wind.gain.linearRampToValueAtTime(0.32, ctx.currentTime + 3);
    {
      const n = loopNoise(), hiss = loopNoise(), bp = ctx.createBiquadFilter(), hp = ctx.createBiquadFilter(), a = ctx.createGain(), b = ctx.createGain(), p = pan(0);
      bp.type = "bandpass";
      bp.Q.value = 11;
      bp.frequency.value = 420;
      hp.type = "bandpass";
      hp.Q.value = 0.6;
      hp.frequency.value = 3400;
      a.gain.value = b.gain.value = 0;
      n.connect(bp);
      bp.connect(a);
      a.connect(p);
      hiss.connect(hp);
      hp.connect(b);
      b.connect(p);
      p.connect(master);
      howl = { bp, a, b, p };
    }
    box = ctx.createGain();
    box.gain.value = 0;
    boxPan = pan(0);
    box.connect(boxPan);
    boxPan.connect(master);
    const bw = ctx.createGain();
    bw.gain.value = 0.9;
    box.connect(bw);
    bw.connect(wet);
    chase = ctx.createGain();
    chase.gain.value = 0;
    chase.connect(master);
    const cw = ctx.createGain();
    cw.gain.value = 0.3;
    chase.connect(cw);
    cw.connect(wet);
    breath = ctx.createGain();
    breath.connect(master);
    castBells();
    {
      const g = ctx.createGain(), hi = ctx.createGain(), lp = ctx.createBiquadFilter();
      g.gain.value = hi.gain.value = 0;
      lp.type = "lowpass";
      lp.frequency.value = 260;
      lp.connect(g);
      g.connect(master);
      hi.connect(master);
      hi.connect(wet);
      for (const [f, a] of [[55, 0.5], [58.3, 0.5], [110.6, 0.22], [116.9, 0.2]]) {
        const o = ctx.createOscillator(), v = ctx.createGain();
        o.type = "sawtooth";
        o.frequency.value = f;
        v.gain.value = a;
        o.connect(v);
        v.connect(lp);
        o.start();
      }
      [1174.7, 1251, 1318.5, 1864.7].forEach((f, i) => {
        const o = ctx.createOscillator(), v = ctx.createGain(), l = ctx.createOscillator(), d2 = ctx.createGain();
        o.frequency.value = f;
        v.gain.value = 0.25;
        l.frequency.value = 0.09 + i * 0.037;
        d2.gain.value = 0.25;
        l.connect(d2);
        d2.connect(v.gain);
        o.connect(v);
        v.connect(hi);
        o.start();
        l.start();
      });
      drone = { g, hi };
    }
    humOut = ctx.createGain();
    humOut.connect(master);
    {
      const w = ctx.createGain();
      w.gain.value = 0.7;
      humOut.connect(w);
      w.connect(wet);
    }
  }
  function pan(v) {
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = v;
      return p;
    }
    return ctx.createGain();
  }
  function loopNoise() {
    const n = ctx.createBufferSource();
    n.buffer = noiseBuf;
    n.loop = true;
    n.start(0, Math.random());
    return n;
  }
  function strip(gain, p = 0, send = 0.2) {
    const g = ctx.createGain();
    g.gain.value = gain;
    const pn = pan(p);
    g.connect(pn);
    pn.connect(master);
    if (send) {
      const s = ctx.createGain();
      s.gain.value = send;
      g.connect(s);
      s.connect(wet);
    }
    return g;
  }
  function env(node, t, a, peak, d) {
    node.gain.setValueAtTime(1e-4, t);
    node.gain.linearRampToValueAtTime(peak, t + a);
    node.gain.exponentialRampToValueAtTime(1e-4, t + a + d);
  }
  function burst(out, t, type, freq, q, a, peak, d) {
    const n = ctx.createBufferSource();
    n.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    env(g, t, a, peak, d);
    n.connect(f);
    f.connect(g);
    g.connect(out);
    n.start(t, Math.random() * 1.5);
    n.stop(t + a + d + 0.05);
    return f;
  }
  function tone(out, t, type, freq, a, peak, d, to) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + a + d);
    env(g, t, a, peak, d);
    o.connect(g);
    g.connect(out);
    o.start(t);
    o.stop(t + a + d + 0.05);
    return o;
  }
  const thump = new Float32Array(257).map((_, i) => Math.tanh((i / 128 - 1) * 2.4) * 0.95);
  const shakes = [[], []];
  function castBells() {
    const sr = ctx.sampleRate, strap = Array.from({ length: 13 }, (_, i) => {
      const f = 2500 * Math.pow(2, i / 12 * 1.1) * rnd(0.97, 1.03);
      return { f, modes: [[1, 1, 0.12], [1.007 + rnd(0, 6e-3), 0.7, 0.1], [1.53 + rnd(-0.04, 0.04), 0.8, 0.075], [2.09 + rnd(-0.05, 0.05), 0.6, 0.055], [2.74 + rnd(-0.06, 0.06), 0.45, 0.036]] };
    });
    const shake = (secs, knocks, swings) => {
      const n = Math.floor(sr * secs), buf = ctx.createBuffer(1, n, sr), out = buf.getChannelData(0), hit = new Float32Array(n);
      for (const b of strap) {
        hit.fill(0);
        const loud = rnd(0.5, 1);
        for (const [at, w, spread] of swings) {
          const m = Math.round(knocks * w * rnd(0.6, 1.4));
          for (let i = 0; i < m; i++) {
            const q = Math.floor((at + rnd(0, 0.02) - Math.log(1 - Math.random() * 0.98) * spread) * sr);
            if (q < n) hit[q] += (Math.random() < 0.5 ? -1 : 1) * loud * w * rnd(0.25, 1) * Math.exp(-(q / sr - at) * 5);
          }
        }
        for (const [r, g, decay] of b.modes) {
          const f = b.f * r;
          if (f > sr * 0.45) continue;
          const d = Math.exp(-1 / (decay * rnd(0.85, 1.15) * sr)), c = 2 * d * Math.cos(6.28318 * f / sr), e = d * d, a = g * Math.sin(6.28318 * f / sr);
          let y1 = 0, y2 = 0;
          for (let i = 0; i < n; i++) {
            const y = hit[i] * a + c * y1 - e * y2;
            y2 = y1;
            y1 = y;
            out[i] += y;
          }
        }
      }
      let top = 0;
      for (let i = 0; i < n; i++) top = Math.max(top, Math.abs(out[i]));
      const tail = sr * 0.12;
      for (let i = 0; i < n; i++) out[i] *= 0.9 / top * Math.min(1, (n - i) / tail);
      return buf;
    };
    const next = (i) => {
      if (i > 6) return;
      if (i % 2) shakes[1].push(shake(0.6, 2.2, [[0, 0.7, 0.05]]));
      else shakes[0].push(shake(0.85, 4, [[0, 1, 0.035], [rnd(0.1, 0.14), 0.55, 0.045]]));
      setTimeout(next, 60, i + 1);
    };
    setTimeout(next, 60, 0);
  }
  function jingle(s, t, loud, kind) {
    const list = shakes[kind];
    if (!list.length) return;
    const n = ctx.createBufferSource(), lp = ctx.createBiquadFilter();
    n.buffer = list[Math.random() * list.length | 0];
    n.playbackRate.value = rnd(0.96, 1.04);
    lp.type = "lowpass";
    lp.Q.value = 0.3;
    lp.frequency.value = 2600 + 11e3 * s.g;
    n.connect(lp);
    lp.connect(strip(loud * rnd(0.8, 1.1) * s.g, s.p, 0.35));
    n.start(t);
  }
  function place(x, z, range) {
    const dx = x - ear.x, dz = z - ear.z, d = Math.hypot(dx, dz) || 0.01;
    const side = (dx * Math.cos(ear.yaw) - dz * Math.sin(ear.yaw)) / d;
    const k = Math.max(0, 1 - d / range);
    return { g: k * k, p: side * Math.min(1, d / 3) * 0.85, d };
  }
  const api = {
    init,
    ear,
    get ready() {
      return !!ctx;
    },
    setVolume(v) {
      volume = v;
      if (ctx) master.gain.setTargetAtTime(v, ctx.currentTime, 0.05);
    },
    suspend() {
      ctx && ctx.suspend();
    },
    resume() {
      ctx && ctx.resume();
    },
    step(run, crouch, packed) {
      if (!ctx) return;
      const t = ctx.currentTime, v = crouch ? 0.07 : run ? 0.42 : 0.22, o = strip(v, rnd(-0.12, 0.12), 0.05);
      burst(o, t, "bandpass", packed ? rnd(900, 1200) : rnd(1700, 2500), 0.9, 0.012, 0.9, 0.09);
      burst(o, t + 0.05, "highpass", 3200, 0.6, 0.02, packed ? 0.2 : 0.55, 0.12);
      tone(o, t, "sine", packed ? 95 : 70, 5e-3, 0.5, 0.08, 45);
    },
    // A gust: the wind swells, whistles, and hisses with loose snow. side is where it comes from, -1 to 1.
    gust(g, side) {
      if (!ctx || !howl) return;
      const t = ctx.currentTime, k = 0.18;
      gustNow = g;
      dreadT = 0;
      howl.a.gain.setTargetAtTime(g * g * 0.5, t, k);
      howl.b.gain.setTargetAtTime(g * 0.05, t, k);
      howl.bp.frequency.setTargetAtTime(330 + g * 330, t, 0.35);
      if (howl.p.pan) howl.p.pan.setTargetAtTime(side * 0.6, t, 0.3);
    },
    // level: how wrong things feel. hush: how far the wind drops, which it does when he is close.
    dread(dt, level, hush) {
      if (!ctx || (dreadT -= dt) > 0) return;
      dreadT = 0.2;
      const t = ctx.currentTime;
      drone.g.gain.setTargetAtTime(0.2 * level, t, 0.8);
      drone.hi.gain.setTargetAtTime(0.02 * level * level, t, 1.4);
      wind.gain.cancelScheduledValues(t);
      wind.gain.setTargetAtTime((0.32 + gustNow * 0.62) * (1 - hush * 0.8), t, gustNow ? 0.25 : 0.9);
    },
    powerDown() {
      if (!ctx) return;
      const o = strip(0.5, 0, 0.6), t = ctx.currentTime, lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 700;
      lp.connect(o);
      for (const f of [120, 180.7]) tone(lp, t + 1.1, "sawtooth", f, 0.02, 0.35, 1.9, 24);
      burst(o, t + 1.1, "lowpass", 500, 0.9, 2e-3, 1.5, 0.12);
      tone(o, t + 1.1, "sine", 90, 3e-3, 0.9, 0.4, 30);
    },
    powerUp() {
      if (!ctx) return;
      const o = strip(0.42, 0, 0.6), t = ctx.currentTime, bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 900;
      bp.Q.value = 0.8;
      bp.connect(o);
      burst(o, t, "lowpass", 900, 0.9, 2e-3, 1.6, 0.1);
      for (const f of [100, 200.8, 301]) tone(bp, t, "sawtooth", f, 0.01, 0.5, 0.55);
    },
    // Someone lets a breath out, close by
    exhale(x, z) {
      if (!ctx) return;
      const s = place(x, z, 12), o = strip(0.75 * s.g, s.p, 0.06), t = ctx.currentTime, f = burst(o, t, "bandpass", 900, 1.1, 0.35, 0.9, 1.3);
      f.frequency.setValueAtTime(900, t);
      f.frequency.exponentialRampToValueAtTime(380, t + 1.5);
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 320;
      lp.connect(o);
      const v = tone(lp, t + 0.1, "sawtooth", 41, 0.4, 0.5, 1, 33);
      v.detune.value = rnd(-60, 60);
    },
    // Words with the voice taken out, right at one ear
    whisper(side) {
      if (!ctx) return;
      const o = strip(0.7, side * 0.95, 0.03), t = ctx.currentTime;
      let a = t;
      for (let i = 0; i < 6; i++) {
        const l = rnd(0.12, 0.24);
        if (i % 2 === 0) burst(o, a, "bandpass", rnd(4200, 6200), 1.4, 0.03, 0.5, 0.1);
        const f1 = burst(o, a + 0.05, "bandpass", rnd(450, 850), 5, 0.04, 1.6, l), f2 = burst(o, a + 0.05, "bandpass", rnd(1300, 2500), 7, 0.04, 1.3, l);
        f1.frequency.linearRampToValueAtTime(rnd(400, 800), a + l);
        f2.frequency.linearRampToValueAtTime(rnd(1200, 2300), a + l);
        a += l + rnd(0.03, 0.14);
      }
    },
    knock(x, z) {
      if (!ctx) return;
      const s = place(x, z, 34), o = strip(0.9 * s.g, s.p, 0.5), t = ctx.currentTime;
      for (let i = 0; i < 3; i++) {
        const a = t + i * 0.42;
        burst(o, a, "bandpass", 430, 5, 2e-3, 2.4, 0.07);
        tone(o, a, "sine", 205, 2e-3, 0.9, 0.09, 150);
      }
    },
    // A second pair of boots, matched to yours
    follow(x, z) {
      if (!ctx) return;
      const s = place(x, z, 17), o = strip(1.1 * s.g, s.p, 0.1), t = ctx.currentTime;
      tone(o, t, "sine", 72, 5e-3, 0.8, 0.16, 38);
      burst(o, t + 0.01, "bandpass", rnd(700, 1e3), 0.8, 0.025, 1, 0.16);
      burst(o, t + 0.05, "highpass", 3e3, 0.6, 0.03, 0.25, 0.13);
    },
    // The air closing where something stood
    vanish() {
      if (!ctx) return;
      const o = strip(0.5, 0, 0.5), t = ctx.currentTime, f = burst(o, t, "bandpass", 300, 1.5, 0.36, 1.1, 0.05);
      f.frequency.setValueAtTime(260, t);
      f.frequency.exponentialRampToValueAtTime(2800, t + 0.38);
      tone(o, t + 0.38, "sine", 58, 4e-3, 1, 0.7, 26);
    },
    // Silent Night (F. X. Gruber, 1818), hummed through closed lips, a little flat. Returns how long the phrase lasts.
    hum(x, z, n) {
      const part = CAROL[n % CAROL.length], beat = 0.64, len = part.reduce((a2, q) => a2 + q[1], 0) * beat;
      if (!ctx) return len;
      const s = place(x, z, 30), t = ctx.currentTime + 0.05, o = ctx.createGain(), pn = pan(s.p), os = ctx.createOscillator(), o2 = ctx.createOscillator(), h = ctx.createGain(), lp = ctx.createBiquadFilter(), nose = ctx.createBiquadFilter(), v = ctx.createOscillator(), vg = ctx.createGain(), e = ctx.createGain();
      humOut.gain.cancelScheduledValues(t);
      humOut.gain.setValueAtTime(1, t);
      o.gain.value = 0.07 + 0.25 * s.g;
      os.type = "triangle";
      o2.type = "sawtooth";
      h.gain.value = 0.16;
      lp.type = "lowpass";
      lp.frequency.value = 900;
      nose.type = "peaking";
      nose.frequency.value = 280;
      nose.gain.value = 7;
      nose.Q.value = 1.2;
      v.frequency.value = 5.1;
      vg.gain.value = 4;
      v.connect(vg);
      vg.connect(os.frequency);
      vg.connect(o2.frequency);
      os.connect(lp);
      o2.connect(h);
      h.connect(lp);
      lp.connect(nose);
      nose.connect(e);
      e.connect(o);
      o.connect(pn);
      pn.connect(humOut);
      e.gain.setValueAtTime(1e-4, t);
      let a = t;
      for (const [m, b] of part) {
        const f = midi(m) * (0.982 + rnd(-6e-3, 6e-3)), l = b * beat;
        for (const q of [os, o2]) a === t ? q.frequency.setValueAtTime(f * 0.96, a) : 0;
        for (const q of [os, o2]) q.frequency.setTargetAtTime(f, a, 0.045);
        e.gain.setTargetAtTime(0.5, a, 0.06);
        e.gain.setTargetAtTime(0.22, a + l * 0.72, 0.09);
        a += l;
      }
      e.gain.setTargetAtTime(1e-4, a - 0.1, 0.09);
      for (const q of [os, o2, v]) {
        q.start(t);
        q.stop(a + 0.6);
      }
      return len;
    },
    hush() {
      if (ctx) humOut.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
    },
    rustle(x, z, loud = 1) {
      if (!ctx) return;
      const s = place(x, z, 26);
      if (!s.g) return;
      const o = strip(0.4 * s.g * loud, s.p, 0.15), t = ctx.currentTime;
      for (let i = 0; i < 4; i++) burst(o, t + i * 0.045 + rnd(0, 0.03), "bandpass", rnd(2600, 5200), 1.2, 0.02, 0.6, 0.12);
    },
    // His footfall: a heavy boot with a lot of man on top of it, then the strap of bells swinging to catch up.
    santaStep(x, z, hard, speed = 2) {
      if (!ctx) return;
      const s = place(x, z, 40);
      if (!s.g) return;
      const t = ctx.currentTime, o = strip((hard ? 1.15 : 0.85) * s.g, s.p, 0.22), body = ctx.createWaveShaper(), k = rnd(0.94, 1.06);
      body.curve = thump;
      body.connect(o);
      tone(body, t, "sine", 66 * k, 4e-3, 0.95, hard ? 0.32 : 0.42, 27);
      tone(body, t, "triangle", 120 * k, 3e-3, 0.42, 0.12, 42);
      burst(o, t, "lowpass", 190, 0.8, 6e-3, 1.1, 0.2);
      burst(o, t + 0.018, "bandpass", rnd(620, 820), 0.7, 0.02, 0.4, 0.15);
      jingle(s, t + 0.03, hard ? 0.44 : 0.3, 0);
      jingle(s, t + clamp(0.77 / Math.max(speed, 1), 0.16, 0.45), hard ? 0.24 : 0.15, 1);
    },
    laugh(x, z, big) {
      if (!ctx) return;
      const s = big ? { g: 1, p: 0 } : place(x, z, 95);
      const o = strip(Math.max(0.12, s.g) * (big ? 1.1 : 0.95), s.p, 0.7), t0 = ctx.currentTime + 0.02;
      const shaper = ctx.createWaveShaper(), c = new Float32Array(256);
      for (let i = 0; i < 256; i++) c[i] = Math.tanh((i / 128 - 1) * 3.2);
      shaper.curve = c;
      shaper.connect(o);
      const n = big ? 5 : 3;
      for (let i = 0; i < n; i++) {
        const t = t0 + i * (big ? 0.3 : 0.52) + rnd(0, 0.03), f0 = (big ? 96 : 84) * Math.pow(0.93, i);
        burst(shaper, t, "bandpass", 900, 0.8, 0.04, 0.22, 0.1);
        for (const det of [1, 1.012, 0.502]) {
          const osc = ctx.createOscillator();
          osc.type = "sawtooth";
          osc.frequency.setValueAtTime(f0 * 1.25 * det, t + 0.04);
          osc.frequency.exponentialRampToValueAtTime(f0 * 0.72 * det, t + 0.42);
          for (const [ff, fg] of [[390, 0.85], [760, 0.5], [2300, 0.07]]) {
            const bp = ctx.createBiquadFilter(), g = ctx.createGain();
            bp.type = "bandpass";
            bp.frequency.value = ff;
            bp.Q.value = 5;
            env(g, t + 0.04, 0.05, fg, 0.36);
            osc.connect(bp);
            bp.connect(g);
            g.connect(shaper);
          }
          osc.start(t);
          osc.stop(t + 0.6);
        }
      }
    },
    // B-movie theremin swoop
    theremin() {
      if (!ctx) return;
      const o = strip(0.17, 0.2, 0.9), t = ctx.currentTime, os = ctx.createOscillator(), g = ctx.createGain(), v = ctx.createOscillator(), vg = ctx.createGain();
      v.frequency.value = 6.2;
      vg.gain.value = 17;
      v.connect(vg);
      vg.connect(os.frequency);
      [[0, 330], [0.45, 988], [0.9, 880], [1.3, 1245], [2.1, 622], [2.8, 294]].forEach(([d, f], i) => i ? os.frequency.exponentialRampToValueAtTime(f, t + d) : os.frequency.setValueAtTime(f, t));
      g.gain.setValueAtTime(1e-4, t);
      g.gain.linearRampToValueAtTime(1, t + 0.25);
      g.gain.setValueAtTime(1, t + 2.1);
      g.gain.linearRampToValueAtTime(1e-4, t + 2.9);
      os.connect(g);
      g.connect(o);
      os.start(t);
      v.start(t);
      os.stop(t + 3);
      v.stop(t + 3);
    },
    mutter(x, z, loud) {
      if (!ctx) return;
      const s = place(x, z, 40), o = strip((loud ? 0.7 : 0.5) * Math.max(0.15, s.g), s.p, 0.4), t = ctx.currentTime;
      for (let i = 0; i < 8; i++) {
        const a = t + i * 0.17 + rnd(0, 0.05), f0 = rnd(78, 125) * (loud ? 1.3 : 1);
        for (const [ff, k] of [[rnd(350, 750), 1], [rnd(900, 1800), 0.4]]) {
          const bp = ctx.createBiquadFilter();
          bp.type = "bandpass";
          bp.frequency.value = ff;
          bp.Q.value = 6;
          bp.connect(o);
          tone(bp, a, "sawtooth", f0, 0.02, 2.2 * k, 0.12, f0 * rnd(0.7, 1.2));
        }
      }
    },
    elf(x, z) {
      if (!ctx) return;
      const s = place(x, z, 40), o = strip(0.34 * Math.max(0.2, s.g), s.p, 0.35), t = ctx.currentTime;
      for (let i = 0; i < 14; i++) {
        const f = rnd(420, 780) * (i % 4 === 0 ? 1.5 : 1), bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.value = rnd(1200, 2900);
        bp.Q.value = 3;
        bp.connect(o);
        tone(bp, t + i * 0.12, "square", f, 0.01, 0.8, 0.08, f * rnd(0.8, 1.35));
      }
      [84, 88, 91, 96].forEach((n, i) => tone(o, t + 1.8 + i * 0.1, "triangle", midi(n) * 1.02, 3e-3, 0.4, 0.5));
    },
    clack(x, z) {
      if (!ctx) return;
      const s = place(x, z, 14), o = strip(0.5 * s.g, s.p, 0.15), t = ctx.currentTime;
      burst(o, t, "bandpass", 1500, 4, 1e-3, 1.2, 0.04);
      tone(o, t, "square", 210, 1e-3, 0.3, 0.05, 130);
    },
    creak(x, z) {
      if (!ctx) return;
      const s = place(x, z, 14), o = strip(0.3 * s.g, s.p, 0.4), t = ctx.currentTime, bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 700;
      bp.Q.value = 7;
      bp.connect(o);
      const n = tone(bp, t, "sawtooth", rnd(48, 70), 0.2, 1.4, 0.7, rnd(80, 120));
      n.detune.setValueAtTime(0, t);
      n.detune.linearRampToValueAtTime(500, t + 0.5);
    },
    heart(v) {
      if (!ctx) return;
      const o = strip(0.75 * v, 0, 0), t = ctx.currentTime;
      tone(o, t, "sine", 62, 0.01, 1, 0.13, 38);
      tone(o, t + 0.2, "sine", 54, 0.01, 0.7, 0.15, 34);
    },
    breathe(v, out) {
      if (!ctx) return;
      const o = strip(0.13 * v, 0, 0.03);
      burst(o, ctx.currentTime, "bandpass", out ? 700 : 1300, 1.4, 0.13, 1, 0.3);
    },
    pickup() {
      if (!ctx) return;
      const o = strip(0.3, 0, 0.6), t = ctx.currentTime;
      [76, 79, 84, 83].forEach((n, i) => tone(o, t + i * 0.13, "triangle", midi(n) * (i === 3 ? 0.985 : 1), 4e-3, 0.7, 0.9));
    },
    clink() {
      if (!ctx) return;
      const o = strip(0.2, 0, 0.4), t = ctx.currentTime;
      tone(o, t, "sine", 2300, 2e-3, 0.8, 0.3);
      tone(o, t + 0.06, "sine", 3100, 2e-3, 0.6, 0.35);
    },
    click() {
      if (ctx) burst(strip(0.35, 0, 0), ctx.currentTime, "bandpass", 2400, 3, 2e-3, 1, 0.03);
    },
    whoosh() {
      if (ctx) burst(strip(0.35, 0, 0), ctx.currentTime, "bandpass", 800, 1, 0.06, 1, 0.16).frequency.exponentialRampToValueAtTime(2400, ctx.currentTime + 0.2);
    },
    smash(x, z) {
      if (!ctx) return;
      const s = place(x, z, 70), o = strip(0.8 * Math.max(0.08, s.g), s.p, 0.5), t = ctx.currentTime;
      burst(o, t, "highpass", 3600, 0.7, 2e-3, 0.9, 0.22);
      for (let i = 0; i < 9; i++) tone(o, t + rnd(0, 0.24), "sine", rnd(2600, 8200), 1e-3, 0.3, rnd(0.05, 0.28));
    },
    growl(x, z) {
      if (!ctx) return;
      const s = place(x, z, 50), o = strip(0.9 * s.g + 0.1, s.p, 0.5), t = ctx.currentTime;
      for (const f of [58, 61, 87]) {
        const os = tone(o, t, "sawtooth", f, 0.1, 0.4, 1.4, f * 0.6);
        const l = ctx.createOscillator(), lg = ctx.createGain();
        l.frequency.value = 23;
        lg.gain.value = 14;
        l.connect(lg);
        lg.connect(os.frequency);
        l.start(t);
        l.stop(t + 1.6);
      }
    },
    shriek(x, z) {
      if (!ctx) return;
      const s = place(x, z, 40), o = strip(0.4 * s.g + 0.1, s.p, 0.8), t = ctx.currentTime;
      for (const f of [880, 933, 1318]) tone(o, t, "sawtooth", f, 0.03, 0.3, 1.1, f * 0.43);
      burst(o, t, "bandpass", 3e3, 2, 0.02, 0.9, 0.8);
    },
    sting() {
      if (!ctx) return;
      const o = strip(0.42, 0, 0.6), t = ctx.currentTime;
      for (const n of [43, 49, 50, 68, 69, 74, 75, 80]) tone(o, t, "sawtooth", midi(n), 8e-3, 0.28, 1.6, midi(n) * 0.97);
      tone(o, t, "sine", 70, 5e-3, 1.4, 0.8, 26);
    },
    speaker() {
      if (!ctx) return;
      const o = strip(0.13, rnd(-0.6, 0.6), 0.9), t = ctx.currentTime;
      tone(o, t, "sine", 1900, 0.05, 0.5, 0.5, 2300);
      const hp = ctx.createBiquadFilter();
      hp.type = "bandpass";
      hp.frequency.value = 1100;
      hp.Q.value = 1.6;
      hp.connect(o);
      for (let i = 0; i < 9; i++) tone(hp, t + 0.55 + i * 0.17, "sawtooth", rnd(95, 170), 0.03, 1.3, 0.12, rnd(80, 130));
    },
    crank(x, z) {
      if (!ctx) return;
      const s = place(x, z, 60), o = strip(0.5 * s.g + 0.05, s.p, 0.25), t = ctx.currentTime;
      for (let i = 0; i < 8; i++) {
        tone(o, t + i * 0.13, "sawtooth", 58 + i % 2 * 8, 0.02, 0.5, 0.1, 44);
        burst(o, t + i * 0.13, "bandpass", 420, 2, 0.01, 0.4, 0.08);
      }
    },
    engine() {
      if (!ctx) return;
      const g = strip(0, 0, 0.1), t = ctx.currentTime;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.38, t + 0.3);
      g.gain.setValueAtTime(0.38, t + 6.5);
      g.gain.linearRampToValueAtTime(0, t + 9);
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 480;
      lp.connect(g);
      for (const m of [1, 1.51, 2.02]) {
        const o = ctx.createOscillator();
        o.type = "sawtooth";
        o.frequency.setValueAtTime(34 * m, t);
        o.frequency.linearRampToValueAtTime(74 * m, t + 1.6);
        o.frequency.linearRampToValueAtTime(52 * m, t + 2.1);
        o.frequency.linearRampToValueAtTime(88 * m, t + 6);
        const og = ctx.createGain();
        og.gain.value = 0.4;
        o.connect(og);
        og.connect(lp);
        o.start(t);
        o.stop(t + 9.2);
      }
    },
    crash() {
      if (!ctx) return;
      const o = strip(0.9, 0, 0.5), t = ctx.currentTime;
      burst(o, t, "lowpass", 900, 0.7, 4e-3, 1.4, 0.5);
      tone(o, t, "sine", 90, 4e-3, 1, 0.5, 28);
      for (let i = 0; i < 12; i++) tone(o, t + rnd(0, 0.5), "square", rnd(400, 2600), 1e-3, 0.1, rnd(0.05, 0.3));
    },
    chop() {
      if (!ctx) return;
      const o = strip(1, 0, 0.4), t = ctx.currentTime;
      burst(o, t, "lowpass", 700, 0.8, 2e-3, 1.5, 0.18);
      tone(o, t, "sine", 120, 2e-3, 1.2, 0.25, 30);
    },
    // Called every frame: schedules the music box and the chase ostinato.
    music(dt, boxAt, threat, found = 0, power = 1) {
      if (!ctx) return;
      const now = ctx.currentTime, s = place(boxAt.x, boxAt.z, 72);
      box.gain.setTargetAtTime((0.02 + 0.3 * s.g * (1 - threat)) * (power > 0.05 ? 1 : 0), now, power > 0.05 ? 0.3 : 0.7);
      if (boxPan.pan) boxPan.pan.setTargetAtTime(s.p * 0.7, now, 0.1);
      chase.gain.setTargetAtTime(threat > 0.6 ? 0.34 : 0, now, threat > 0.6 ? 0.15 : 0.9);
      if (nextBox < now) nextBox = now + 0.1;
      while (nextBox < now + 0.25) {
        const [n0, l] = JINGLE[jb % JINGLE.length], n = found && (n0 === 64 || n0 === 69) ? n0 - 1 : n0;
        if (n && Math.random() > 0.05) {
          const f = midi(n + 12) * (1 + Math.sin(jb * 1.7) * (0.012 + found * 6e-3)) * (1 - found * 0.03);
          tone(box, nextBox, "sine", f, 3e-3, 0.55, 1.5);
          tone(box, nextBox, "sine", f * 3.98, 2e-3, 0.1, 0.35);
        }
        nextBox += l * 0.37 * (1 + rnd(0, 0.06) + found * 0.16);
        jb++;
      }
      if (threat > 0.6) {
        if (nextChase < now) {
          nextChase = now + 0.05;
          cb = 0;
        }
        while (nextChase < now + 0.2) {
          const e = cb % 6, bar = Math.floor(cb / 6) % 8, bass = [43, 43, 41, 41, 39, 39, 38, 38][bar];
          const n = { 0: 82, 2: 81, 3: 82, 4: 79 }[e];
          if (n) {
            tone(chase, nextChase, "sawtooth", midi(n - 12), 4e-3, 0.17, 0.18);
            tone(chase, nextChase, "triangle", midi(n), 3e-3, 0.35, 0.3);
          }
          tone(chase, nextChase, "sawtooth", midi(bass), 6e-3, 0.34, 0.13);
          if (e === 0 || e === 4) tone(chase, nextChase, "sine", 95, 3e-3, 1, 0.16, 36);
          nextChase += 0.148;
          cb++;
        }
      }
    }
  };
  let nextBox = 0, jb = 0, nextChase = 0, cb = 0;
  const CAROL = [[[67, 1.5], [69, 0.5], [67, 1], [64, 3]], [[74, 2], [74, 1], [71, 3]], [[72, 2], [72, 1], [67, 3]], [[69, 2], [69, 1], [72, 1.5], [71, 0.5], [69, 1]]];
  const JINGLE = [
    [64, 1],
    [64, 1],
    [64, 2],
    [64, 1],
    [64, 1],
    [64, 2],
    [64, 1],
    [67, 1],
    [60, 1.5],
    [62, 0.5],
    [64, 4],
    [65, 1],
    [65, 1],
    [65, 1.5],
    [65, 0.5],
    [65, 1],
    [64, 1],
    [64, 1],
    [64, 0.5],
    [64, 0.5],
    [64, 1],
    [62, 1],
    [62, 1],
    [64, 1],
    [62, 2],
    [67, 2],
    [0, 5]
  ];
  return api;
})();
