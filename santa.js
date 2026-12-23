function buildSanta(scene, W) {
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, ...o });
  const coat = surface((x, y) => {
    const v = fbm(1, x, y), g = fbm(0, x + 70, y), w = (x + y & 3) < 2 ? 0.05 : 0, d = smooth(0.62, 0.78, fbm(0, x, y + 30)), run = smooth(0.6, 0.8, fbm(2, x * 1.7, y * 0.12));
    return [...mixc(mixc([112 * (0.42 + v * 0.62), 20 * (0.5 + v * 0.6), 17 * (0.5 + v * 0.6)], [26, 13, 11], d * 0.85), [18, 6, 6], run * 0.6), clamp(0.35 + w + v * 0.45 + g * 0.2, 0, 1)];
  });
  const tuft = surface((x, y) => {
    const v = fbm(2, x * 1.6, y * 0.7), g = fbm(1, x, y);
    return [...mixc([92, 82, 70], [216, 206, 186], v * 0.75 + g * 0.3), v];
  }), flesh = surface((x, y) => {
    const v = fbm(2, x, y), g = fbm(1, x, y);
    return [212 + v * 30 - g * 26, 176 + v * 26 - g * 44, 154 + v * 24 - g * 42, v * 0.7 + g * 0.3];
  });
  for (const t of [tuft.map, tuft.bumpMap]) t.repeat.set(3.4, 3.4);
  const red = std(16777215, { ...coat, bumpScale: 2.2, side: THREE.DoubleSide }), fur = std(16777215, { ...tuft, bumpScale: 2 }), skin = std(12098184, { ...flesh, bumpScale: 1.4, roughness: 0.6 }), face = std(16777215, { ...flesh, bumpScale: 1.4, roughness: 0.56, vertexColors: true }), black = std(1051916, { roughness: 0.48 }), glove = std(2890771, { roughness: 0.6 }), hair = std(16184042, { ...tuft, bumpScale: 1.6 }), brass = std(10846767, { metalness: 0.8, roughness: 0.4 }), steel = std(16777215, { map: W.M.metal.map, bumpMap: W.M.metal.bumpMap, metalness: 0.75, roughness: 0.35 }), wood = W.M.dark, tooth = std(12101752, { roughness: 0.42 }), lip = std(7221035, { roughness: 0.5 }), white = std(13615780, { roughness: 0.25 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 16767392 });
  const { G, put } = W;
  const root = new THREE.Group();
  scene.add(root);
  const mk = (parent, x, y, z) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };
  const trim = (parent, f, tube, n) => {
    const k = new Kit(parent), pts = [];
    for (let i = 0; i <= 28; i++) pts.push(f(i / 28 * 6.2832 - 1.5708));
    const o = R(0, 90), c = pts.reduce((a, q) => [a[0] + q[0] / 29, a[1] + q[1] / 29, a[2] + q[2] / 29], [0, 0, 0]);
    k.add(limb(pts, (t, a) => tube * (1 + 0.3 * wob(t * n * 0.9 + o, a * 1.4) + 0.18 * wob(t * n * 2.3 + o, a * 2.6)), n > 50 ? 64 : 40, 8, false), fur);
    for (let i = 0; i < n; i++) {
      const q = f(R(0, 6.2832)), d = [q[0] - c[0], R(-0.05, 0.03), q[2] - c[2]], l = Math.hypot(...d) || 1, e = tube * R(1.25, 1.75), w = R(-0.4, 0.4) * tube;
      k.add(limb([[q[0], q[1] + w, q[2]], [q[0] + d[0] / l * e * 0.7, q[1] + w - tube * 0.15, q[2] + d[2] / l * e * 0.7], [q[0] + d[0] / l * e, q[1] + w - tube * R(0.4, 0.9), q[2] + d[2] / l * e]], (t) => tube * 0.42 * (1 - t) + 1e-3, 3, 4, false), fur);
    }
    return k.done()[0];
  };
  const hoop = (r, y, tilt = 0, sq = 1) => (a) => [Math.cos(a) * r, y + Math.sin(a) * tilt, Math.sin(a) * r * sq];
  const sleeve = (pts, r0, r1, folds) => limb(pts, (t, a) => lerp(r0, r1, t) * (1 + 0.06 * Math.sin(t * folds * 6.28 + Math.sin(a * 2) * 1.6) + 0.045 * Math.sin(a * 3 + t * 5)), 30, 16);
  const legs = [-1, 1].map((s) => {
    const l = mk(root, s * 0.185, 1.16, 0);
    const k = new Kit(l);
    k.add(sleeve([[0, 0.06, 0], [s * 0.01, -0.28, 0.03], [0, -0.5, 0.01], [0, -0.7, 0]], 0.195, 0.14, 4), red);
    k.add(limb([[0, -0.56, 0], [0, -0.76, -0.01], [0, -0.94, -0.012], [0, -1.08, 0]], (t, a) => (0.142 - 0.03 * Math.sin(t * 3)) * (1 + 0.035 * Math.sin(t * 27) * smooth(0.2, 0.5, t)), 20, 16), black);
    k.add(blob(0.108, 0.1, 0.2, 0.03, 2, 22), black, s * 8e-3, -1.075, 0.15);
    k.add(rbox(0.19, 0.045, 0.3, 0.022), black, s * 8e-3, -1.137, 0.19);
    k.add(blob(0.1, 0.024, 0.09, 0.01), black, s * 8e-3, -1.137, 0.31);
    k.add(rbox(0.17, 0.09, 0.14, 0.022), black, 0, -1.115, -0.05);
    k.add(new THREE.TorusGeometry(0.128, 0.013, 6, 24).rotateX(1.57), glove, 0, -0.84, -0.01);
    k.add(rbox(0.05, 0.05, 0.015, 5e-3), brass, 0, -0.84, 0.125);
    k.done();
    trim(l, hoop(0.142, -0.58), 0.042, 34);
    return l;
  });
  const torso = mk(root, 0, 1.1, 0);
  const PROF = [[-0.5, 0.43], [-0.3, 0.432], [-0.12, 0.445], [0.04, 0.462], [0.2, 0.465], [0.36, 0.437], [0.52, 0.398], [0.66, 0.366], [0.77, 0.315], [0.85, 0.24], [0.92, 0.165], [0.98, 0.1]];
  const shape = (y, a, grow = 0) => {
    let i = 0;
    while (i < PROF.length - 2 && y > PROF[i + 1][0]) i++;
    const [y0, r0] = PROF[i], [y1, r1] = PROF[i + 1], t = clamp((y - y0) / (y1 - y0), 0, 1), r = lerp(r0, r1, t * t * (3 - 2 * t) * 0.4 + t * 0.6) + grow, belly = Math.exp(-(((y - 0.1) / 0.3) ** 2)), c = Math.cos(a), q = Math.sin(a), wide = 1 + 0.12 * smooth(0.4, 0.74, y) * (1 - smooth(0.84, 0.95, y));
    return [c * r * wide, y, q * r * lerp(0.8, 0.9, belly) + (q > 0 ? q * q * 0.17 * belly : 0) + 0.03 * belly];
  };
  const wrap = (f, nu, nv) => {
    const g = sheet((u, v) => f(u * 6.2832 - 1.5708, v), nu, nv), n = g.attributes.normal;
    for (let j = 0; j <= nv; j++) {
      const a = j * (nu + 1), b = a + nu, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1;
      n.setXYZ(a, x / l, y / l, z / l);
      n.setXYZ(b, x / l, y / l, z / l);
    }
    g.userData.uvok = true;
    return g;
  };
  const coatG = wrap((a, v) => {
    const y = lerp(-0.47, 0.98, v), low = smooth(0, -0.4, y), pull = Math.exp(-(((y - 0) / 0.09) ** 2)), p = shape(y, a, 0.028 * Math.sin(a * 8 + Math.sin(a * 3)) * low + 0.012 * wob(Math.cos(a) * 3 + y * 5, Math.sin(a) * 3 + 9) + 8e-3 * Math.sin(y * 40 + Math.sin(a * 2) * 2.5) * smooth(0.3, 0.6, y) - 0.014 * pull);
    if (v === 0) p[1] += Math.sin(a * 5) * 0.012;
    return p;
  }, 60, 44);
  {
    const u = coatG.attributes.uv;
    for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 3, u.getY(i) * 1.7);
  }
  put(coatG, red, 0, 0, 0, 1, 1, 1, torso);
  trim(torso, (a) => shape(-0.45, a, 0.012), 0.055, 120);
  trim(torso, (a) => {
    const p = shape(0.865, a, 0.02);
    p[1] -= Math.sin(a) * 0.045;
    return p;
  }, 0.05, 60);
  {
    const k = new Kit(torso), at = (y, g = 0) => shape(y, 1.5708, g), pts = [];
    for (let y = -0.44; y < 0.84; y += 0.08) pts.push([6e-3 * Math.sin(y * 9), y, at(y, 4e-3)[2]]);
    k.add(limb(pts, (t, a) => 0.048 * (1 + 0.28 * wob(t * 30, a * 1.5) + 0.15 * wob(t * 70, a * 2)), 70, 10), fur);
    for (const y of [0.24, 0.42, 0.6]) k.add(blob(0.03, 0.03, 0.016, 0.02), black, 0.075, y, at(y)[2] + 5e-3);
    const strap = wrap((a, v) => {
      const y = 0 + (v - 0.5) * 0.115;
      return shape(y, a, 0.012 + 0.012 * Math.sin(v * 3.1416));
    }, 60, 4);
    k.add(strap, black);
    const bz = at(0, 0.034)[2];
    for (const q of [-1, 1]) {
      k.add(rbox(0.026, 0.17, 0.026, 8e-3), brass, q * 0.085, 0, bz - 4e-3);
      k.add(rbox(0.196, 0.026, 0.026, 8e-3), brass, 0, q * 0.076, bz);
    }
    k.add(rbox(0.1, 0.017, 0.02, 6e-3), brass, 0.03, 0, bz + 0.012);
    for (let i = 0; i < 5; i++) {
      const a = 1.5708 + 0.52 + i * 0.2, p = shape(-0.06, a, 0.05);
      k.add(G.sph, brass, p[0], p[1] - 0.03 - i % 2 * 0.012, p[2], 0, 0, 0, 0.027);
    }
    k.done();
  }
  black.side = THREE.DoubleSide;
  const helix = [];
  for (let i = 0; i <= 90; i++) {
    const t = i / 90, a = t * 6.283 * 3.4, y = -0.26 + t * 1.02 + Math.sin(a * 2) * 0.04;
    helix.push(new THREE.Vector3(...shape(y, a, 0.03)));
  }
  const curve = new THREE.CatmullRomCurve3(helix);
  put(new THREE.TubeGeometry(curve, 140, 8e-3, 4), black, 0, 0, 0, 1, 1, 1, torso);
  const bulbs = [];
  {
    const bulb = new THREE.SphereGeometry(1, 10, 7), kits = new Kit(torso), mats = [16724e3, 16752672, 3199072, 3174655, 16728224, 16760896].map((c) => {
      const m = new THREE.MeshBasicMaterial({ color: c });
      m.userData = { c: m.color.clone() };
      return m;
    });
    mats[4].userData.dead = true;
    for (let i = 0; i < 24; i++) {
      const p = curve.getPoint((i + 0.5) / 24), l = Math.hypot(p.x, p.z);
      kits.add(bulb, mats[i % 6], p.x * (1 + 0.012 / l), p.y, p.z * (1 + 0.012 / l), 0, 0, 0, 0.024, 0.034, 0.024);
    }
    kits.done(false);
    bulbs.push(...mats);
  }
  const arms = [-1, 1].map((s) => {
    const a = mk(torso, s * 0.355, 0.715, 0);
    put(sleeve([[-s * 0.1, 0.085, 0], [s * 0.01, 0, 0], [s * 0.012, -0.24, -0.012], [0, -0.5, 0]], 0.148, 0.118, 3), red, 0, 0, 0, 1, 1, 1, a);
    const f = mk(a, 0, -0.47, 0);
    put(G.sph, red, 0, 0, 0, 0.12, 0.12, 0.12, f);
    put(sleeve([[0, 0.03, 0], [0, -0.2, 0.012], [0, -0.42, 0]], 0.118, 0.112, 3), red, 0, 0, 0, 1, 1, 1, f);
    trim(f, hoop(0.104, -0.4), 0.042, 34);
    const h = mk(f, 0, -0.44, 0), k = new Kit(h), grip = s > 0;
    k.add(limb([[0, 0.05, 0], [0, -0.03, 0], [0, -0.1, 4e-3], [0, -0.155, 6e-3]], (t, q) => (0.05 + 0.016 * Math.sin(t * 3.1)) * (0.72 + 0.42 * Math.abs(Math.cos(q))), 10, 12), glove);
    for (let i = 0; i < 4; i++) {
      const x = -0.051 + i * 0.034, L = [0.9, 1.05, 1, 0.8][s > 0 ? 3 - i : i], b = grip ? 1.25 : 0.34, pts = [[x, -0.13, 4e-3]];
      let ang = 0.1, y = -0.13, z = 4e-3;
      for (let n = 0; n < 3; n++) {
        ang += b;
        const l = [0.062, 0.046, 0.034][n] * L;
        y -= Math.cos(ang) * l;
        z += Math.sin(ang) * l;
        pts.push([x * (1 + (grip ? 0 : 0.14 * n)), y, z]);
      }
      k.add(limb(pts, (t) => 0.0205 * (1 - t * 0.18) * (t > 0.92 ? 0.7 : 1), 9, 8), glove);
    }
    k.add(limb(grip ? [[-s * 0.045, -0.04, 0.015], [-s * 0.075, -0.08, 0.05], [-s * 0.04, -0.12, 0.075], [s * 0.01, -0.125, 0.078]] : [[-s * 0.045, -0.035, 0.012], [-s * 0.085, -0.08, 0.035], [-s * 0.098, -0.125, 0.052], [-s * 0.095, -0.155, 0.062]], (t) => 0.025 * (1 - t * 0.25), 9, 8), glove);
    k.done();
    return { a, f, h };
  });
  const axe = mk(arms[1].h, 0, -0.15, 0.042);
  axe.rotation.x = 1.35;
  axe.scale.setScalar(1.14);
  put(limb([[0, -0.27, 0.03], [0, -0.1, 0], [0, 0.4, 0.012], [0, 0.93, 0]], (t, a) => 0.02 + 7e-3 * Math.abs(Math.sin(a)) + 0.012 * Math.exp(-t * 14), 24, 10), wood, 0, 0, 0, 1, 1, 1, axe);
  const bs = new THREE.Shape();
  bs.moveTo(0, -0.05);
  bs.lineTo(0.12, -0.07);
  bs.quadraticCurveTo(0.2, -0.16, 0.27, -0.19);
  bs.quadraticCurveTo(0.33, 0, 0.27, 0.17);
  bs.quadraticCurveTo(0.2, 0.13, 0.12, 0.06);
  bs.lineTo(0, 0.05);
  bs.lineTo(-0.07, 0.05);
  bs.lineTo(-0.07, -0.05);
  const blade = put(new THREE.ExtrudeGeometry(bs, { depth: 0.03, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.014, bevelSegments: 3, curveSegments: 16 }), steel, 0, 0.8, -0.015, 1, 1, 1, axe);
  blade.rotation.y = -Math.PI / 2;
  const neck = mk(torso, 0, 0.93, 0.07), head = mk(neck, 0, 0.2, 0.075);
  const bump = (x, y, cx, cy, wx, wy = wx) => Math.exp(-(((x - cx) / wx) ** 2 + ((y - cy) / wy) ** 2));
  const hg = new THREE.SphereGeometry(1, 56, 44), hp = hg.attributes.position, hc = new Float32Array(hp.count * 3);
  for (let i = 0; i < hp.count; i++) {
    const x0 = hp.getX(i), y0 = hp.getY(i), z0 = hp.getZ(i), ax = Math.abs(x0), fr = smooth(0, 0.45, z0);
    let x = x0 * 0.172 * (1 + 0.1 * bump(y0, 0, -0.38, 0, 0.35, 1)), y = y0 * 0.212, z = z0 * 0.185;
    const sock = bump(ax, y0, 0.38, 0.17, 0.2, 0.15), cheek = bump(ax, y0, 0.52, -0.2, 0.26, 0.2), brow = bump(ax, y0, 0.34, 0.4, 0.34, 0.1), fold = bump(ax, y0, 0.34, -0.36, 0.08, 0.22), bagz = bump(ax, y0, 0.38, -0.02, 0.17, 0.06), line = bump(y0 + 0.02 * Math.sin(ax * 9), 0, 0.58, 0, 0.022, 1) + bump(y0 + 0.02 * Math.sin(ax * 8), 0, 0.68, 0, 0.022, 1);
    z += fr * (-0.034 * sock + 0.024 * cheek + 0.016 * brow - 0.012 * fold + 8e-3 * bagz - 6e-3 * line + 0.02 * bump(x0, y0, 0, -0.42, 0.42, 0.2));
    x += Math.sign(x0) * fr * 0.012 * cheek;
    hp.setXYZ(i, x, y, z);
    const ruddy = clamp(fr * (cheek * 0.95 + bump(x0, y0, 0, 0, 0.2, 0.24)), 0, 1), dark = clamp(fr * (sock * 0.85 + fold * 0.5 + line * 0.35), 0, 1), c = mixc(mixc([0.72, 0.6, 0.53], [0.86, 0.3, 0.25], ruddy * 0.75), [0.17, 0.07, 0.1], dark * 0.92);
    hc.set(c, i * 3);
  }
  hg.setAttribute("color", new THREE.BufferAttribute(hc, 3));
  hg.computeVertexNormals();
  {
    const u = hg.attributes.uv;
    for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 2, u.getY(i));
    hg.userData.uvok = true;
  }
  const tint = (g, c) => {
    const n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set(c, i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(a, 3));
    return g;
  };
  const hk = new Kit(head);
  hk.add(hg, face);
  hk.add(tint(limb([[0, -0.1, -0.05], [0, -0.22, -0.09], [0, -0.34, -0.12]], 0.1, 6, 12), [0.6, 0.46, 0.4]), face);
  hk.add(tint(limb([[0, 0.058, 0.158], [0, 0.028, 0.184], [0, -2e-3, 0.208], [0, -0.022, 0.214]], (t) => 0.014 + t * 0.013, 8, 10), [0.82, 0.42, 0.35]), face);
  hk.add(tint(blob(0.035, 0.031, 0.031, 0.1, 2.4, 16), [0.9, 0.27, 0.23]), face, 0, -0.022, 0.213);
  for (const s of [-1, 1]) {
    hk.add(tint(blob(0.018, 0.016, 0.02, 0.06), [0.84, 0.3, 0.26]), face, s * 0.026, -0.03, 0.198);
    hk.add(tint(blob(0.016, 0.045, 0.03, 0.12), [0.76, 0.42, 0.37]), face, s * 0.178, -5e-3, -5e-3, 0, s * 0.3, s * -0.15);
    hk.add(G.sph, white, s * 0.064, 0.034, 0.143, 0, 0, 0, 0.0265);
    const lid = (t0, len) => tint(new THREE.SphereGeometry(0.0295, 18, 8, 0, 6.2832, t0, len), [0.62, 0.3, 0.27]);
    hk.add(lid(0, 1.12), face, s * 0.064, 0.034, 0.143, s > 0 ? 0.1 : 0.36, 0, s * 0.3);
    hk.add(lid(2, 1.14), face, s * 0.064, 0.034, 0.143, -0.1, 0, 0);
    for (let i = 0; i < 11; i++) {
      const u = i / 10, x = s * lerp(0.022, 0.108, u), y = 0.068 + (s > 0 ? 0.016 : 0) + u * 0.02 + Math.sin(u * 2.6) * 0.016, z = 0.187 - u * u * 0.055;
      hk.add(limb([[x, y - 6e-3, z - 8e-3], [x + s * 8e-3, y + 6e-3, z + 0.014], [x + s * R(0.018, 0.034), y + R(4e-3, 0.02), z + R(4e-3, 0.016)]], (t) => 0.0105 * (1 - t) + 1e-3, 4, 5), hair);
    }
  }
  for (const m of hk.done()) if (m.material === hair) m.castShadow = false;
  const eyes = [];
  for (const s of [-1, 1]) {
    eyes.push(put(G.sph, eyeMat, s * 0.0625, 0.034, 0.1635, 0.0105, 0.0105, 7e-3, head));
    const pu = put(G.sph, black, s * 0.0625, 0.034, 0.1695, 42e-4, 42e-4, 3e-3, head);
    eyes[eyes.length - 1].castShadow = pu.castShadow = false;
  }
  const mouth = mk(head, 0, -0.092, 0.168), jaw = mk(mouth, 0, 0, 0), bend = (u) => [u * 0.086, 0.028 * u * u, 0.02 - u * u * 0.05];
  {
    const k = new Kit(mouth), j = new Kit(jaw);
    k.add(limb([-1, -0.5, 0, 0.5, 1].map((u) => {
      const b = bend(u);
      return [b[0], b[1], b[2] - 0.03];
    }), (t) => 0.027 * Math.pow(Math.sin(0.25 + t * 2.64), 0.6), 14, 10), black);
    for (let i = 0; i < 14; i++) {
      const u = (i / 13 - 0.5) * 1.84, b = bend(u), c = 1 - Math.abs(u) * 0.35, ry = u * 0.95;
      k.add(rbox(0.0125, 0.021 * c, 8e-3, 35e-4), tooth, b[0], b[1] + 8e-3, b[2] + 1e-3, 0, ry, R(-0.08, 0.08));
      j.add(rbox(0.0115, 0.017 * c, 8e-3, 3e-3), tooth, b[0], b[1] - 0.0115, b[2] - 2e-3, 0, ry, R(-0.1, 0.1));
    }
    const lips = (y, r) => limb([-1.1, -0.6, 0, 0.6, 1.1].map((u) => {
      const b = bend(u);
      return [b[0], b[1] + y * (1 - Math.abs(u) ** 3 * 0.75), b[2] + 3e-3];
    }), (t) => r * (0.55 + 0.6 * Math.sin(t * 3.1416)), 14, 7);
    k.add(lips(0.021, 75e-4), lip);
    j.add(lips(-0.0245, 95e-4), lip);
    for (const m of [...k.done(), ...j.done()]) m.castShadow = false;
  }
  {
    const k = new Kit(head);
    k.add(blob(0.15, 0.15, 0.1, 0.12, 2.4, 22), hair, 0, -0.235, 0.09);
    for (let i = 0; i < 150; i++) {
      const a = R(-1.9, 1.9), ca = Math.abs(a), row = R(0, 1), L = R(0.17, 0.36) * (1.25 - ca * 0.42), top = ca < 0.62 ? -0.135 - row * 0.05 : -0.06 - row * 0.09 + (ca - 0.62) * 0.045, x = Math.sin(a) * (0.165 - row * 0.012), z = Math.cos(a) * (0.172 - row * 0.02) + (ca < 0.62 ? 8e-3 : 0), w = R(-0.035, 0.035), sp = 1.12 + R(0, 0.12);
      k.add(limb([[x, top, z], [x * sp + w, top - L * 0.3, z + 0.036], [x * sp - w * 0.6, top - L * 0.68, z + 0.05], [x * 0.82 + w * 0.8, top - L, z + R(0.02, 0.07)]], (t) => 0.0235 * Math.pow(Math.sin(0.55 + t * 2.5), 0.8) + 12e-4, 8, 6, false), hair);
    }
    for (const s of [-1, 1]) for (let i = 0; i < 11; i++) {
      const y = -0.05 - R(0, 0.016), e = R(0, 1);
      k.add(limb([[s * 4e-3, y, 0.2], [s * (0.045 + e * 0.01), y - 4e-3, 0.203 - e * 8e-3], [s * (0.098 + e * 0.012), y - 0.018 - e * 0.012, 0.165], [s * (0.138 + e * 0.02), y - 0.05 - e * 0.03, 0.135], [s * (0.152 + e * 0.02), y - 0.035 - e * 0.05, 0.13]], (t) => 0.0125 * Math.sin(0.5 + t * 2.5) + 1e-3, 10, 6, false), hair);
    }
    for (const s of [-1, 1]) for (let i = 0; i < 12; i++) {
      const y = R(-0.06, 0.09), z = R(-0.12, 0.06);
      k.add(limb([[s * 0.158, y + 0.03, z], [s * 0.192, y - 0.02, z - 0.01], [s * R(0.18, 0.205), y - R(0.09, 0.15), z + R(-0.03, 0.02)]], (t) => 0.02 * Math.sin(0.6 + t * 2.4) + 1e-3, 5, 5, false), hair);
    }
    for (let i = 0; i < 16; i++) {
      const a = R(2, 4.28), x = Math.sin(a) * 0.17, z = Math.cos(a) * 0.17;
      k.add(limb([[x, 0.08, z], [x * 1.12, -0.06, z * 1.12], [x * 1.05 + R(-0.03, 0.03), -R(0.16, 0.24), z * 1.15]], (t) => 0.034 * Math.sin(0.6 + t * 2.4) + 1e-3, 6, 6, false), hair);
    }
    for (const m of k.done()) m.castShadow = false;
  }
  trim(head, (a) => [Math.cos(a) * 0.183, 0.163 - Math.sin(a) * 0.012, Math.sin(a) * 0.193], 0.045, 60);
  const hat = mk(head, 0, 0.18, 0);
  put(sleeve([[0, -0.03, 0], [0, 0.07, -5e-3], [0, 0.19, -0.02]], 0.186, 0.128, 1.5), red, 0, 0, 0, 1, 1, 1, hat);
  const h2 = mk(hat, 0, 0.15, -0.02);
  h2.rotation.set(-0.45, 0, 0.6);
  put(sleeve([[0, -0.05, 0], [0, 0.07, 0], [0, 0.2, 0]], 0.132, 0.08, 2), red, 0, 0, 0, 1, 1, 1, h2);
  const h3 = mk(h2, 0, 0.17, 0);
  h3.rotation.z = 1.05;
  put(sleeve([[0, -0.04, 0], [0, 0.12, 0.01], [0, 0.3, 0]], 0.084, 0.03, 2), red, 0, 0, 0, 1, 1, 1, h3);
  put(blob(0.062, 0.062, 0.062, 0.22, 5, 18), fur, 0, 0.35, 0, 1, 1, 1, h3);
  head.name = "head";
  const S = {
    root,
    head,
    x: 0,
    z: -46,
    yaw: 0,
    speed: 0,
    phase: 0,
    state: "patrol",
    t: 0,
    path: [],
    repath: 0,
    goal: null,
    aware: 0,
    last: { x: 0, z: 0, t: 0 },
    stun: 0,
    seenFor: 0,
    lost: 0,
    trail: -1,
    pokes: 0,
    far: 0,
    sees: false,
    stepSide: 1,
    awake: true,
    twitch: 0,
    look: 0,
    stuck: 0,
    pose: 0
  };
  S.place = (x, z, yaw = S.yaw) => {
    S.x = x;
    S.z = z;
    S.yaw = yaw;
    S.path = [];
    root.position.set(x, groundY(x, z), z);
    root.rotation.y = yaw;
  };
  S.reset = () => {
    Object.assign(S, { state: "patrol", t: 0, goal: null, aware: 0, stun: 0, windup: 0, lost: 0, trail: -1, pokes: 0, far: 0, sees: false, speed: 0, path: [], pose: 0, wait: 0, stare: null });
  };
  const inside = (x, z) => {
    const e = edge(x, z);
    return e.d > 2 ? [x, z] : [x + e.nx * (2.5 - e.d), z + e.nz * (2.5 - e.d)];
  };
  function go(x, z) {
    S.goal = { x, z };
    S.repath = 0;
  }
  function walk(dt, speed) {
    const gl = S.goal;
    if (!gl) return true;
    if (Math.hypot(gl.x - S.x, gl.z - S.z) < 1.1) {
      S.path = [];
      return true;
    }
    S.repath -= dt;
    if (S.repath <= 0) {
      S.path = Nav.path(S.x, S.z, gl.x, gl.z);
      S.repath = S.state === "chase" ? 0.35 : 1.6;
      if (!S.path.length) return true;
    }
    while (S.path.length > 1 && Math.hypot(S.path[0].x - S.x, S.path[0].z - S.z) < 0.7) S.path.shift();
    let k = 0;
    for (let i = Math.min(S.path.length - 1, 12); i > 0; i--) if (Nav.clear(S.x, S.z, S.path[i].x, S.path[i].z)) {
      k = i;
      break;
    }
    if (k) S.path.splice(0, k);
    const n = S.path[0];
    if (!n) return true;
    const dx = n.x - S.x, dz = n.z - S.z, d = Math.hypot(dx, dz);
    if (d < 0.35 && S.path.length === 1) return true;
    const inTree = Nav.costAt(S.x, S.z) === 4, v = speed * (inTree ? 0.6 : 1);
    if (inTree && Math.random() < dt * 5) Sound.rustle(S.x, S.z, 1);
    turn(Math.atan2(dx, dz), dt, 6);
    S.speed = lerp(S.speed, v, Math.min(1, dt * 5));
    const m = Math.min(d, S.speed * dt);
    S.x += dx / (d || 1) * m;
    S.z += dz / (d || 1) * m;
    return false;
  }
  function turn(to, dt, rate) {
    let d = ((to - S.yaw + Math.PI) % 6.2832 + 6.2832) % 6.2832 - Math.PI;
    S.yaw += clamp(d, -rate * dt, rate * dt);
  }
  S.hear = (x, z, radius, cfg) => {
    if (!S.awake || S.state === "chase" || S.state === "stun") return;
    if (Math.hypot(x - S.x, z - S.z) > radius) return;
    const fresh = S.state !== "investigate";
    S.state = "investigate";
    S.t = 0;
    S.wait = 0;
    go(x + (Math.random() - 0.5) * 2, z + (Math.random() - 0.5) * 2);
    return fresh;
  };
  S.hit = (secs) => {
    S.state = "stun";
    S.stun = secs;
    S.speed = 0;
    Sound.growl(S.x, S.z);
  };
  S.think = (dt, P, cfg, anger, cb) => {
    S.t += dt;
    const dx = P.x - S.x, dz = P.z - S.z, d = Math.hypot(dx, dz);
    if (S.state === "stun") {
      S.stun -= dt;
      if (S.stun <= 0) {
        S.state = "search";
        S.t = 0;
        S.trail = -1;
        S.last = { x: P.x, z: P.z, t: P.time };
        go(P.x, P.z);
      }
      finish(dt);
      return;
    }
    const facing = (dx * Math.sin(S.yaw) + dz * Math.cos(S.yaw)) / (d || 1), range = (P.crouch ? 10 : 24) + (P.light ? 7 : 0);
    S.sees = d < range && (facing > (S.state === "chase" ? -0.2 : 0.35) || d < 2.2) && Nav.sight(S.x, S.z, P.x, P.z, P.crouch && d > 1.9);
    if (S.sees) S.aware = Math.min(1, S.aware + dt * cfg.notice * (0.35 + 2.2 * (1 - d / range)));
    else S.aware = Math.max(0, S.aware - dt * 0.35);
    if (S.sees && S.state === "chase") S.aware = 1;
    if (S.aware >= 1 && S.state !== "chase") {
      S.state = "chase";
      S.t = 0;
      S.repath = 0;
      S.windup = d < 9 ? cfg.windup : 0;
      cb.spotted();
    }
    let arrived;
    if (S.state === "chase" && S.windup > 0) {
      S.windup -= dt;
      S.speed = 0;
      turn(Math.atan2(dx, dz), dt, 8);
      S.last = { x: P.x, z: P.z, t: P.time };
      finish(dt);
      return;
    }
    if (S.state === "chase") {
      if (S.sees) {
        S.lost = 0;
        S.last = { x: P.x, z: P.z, t: P.time };
      } else S.lost += dt;
      if (S.lost < 0.9) {
        S.last.x = P.x;
        S.last.z = P.z;
        S.last.t = P.time;
      }
      const pace = cfg.chase + anger * cfg.anger;
      if (S.sees && (d < 2.6 || d < 7 && Nav.clear(S.x, S.z, P.x, P.z))) {
        turn(Math.atan2(dx, dz), dt, 9);
        S.speed = lerp(S.speed, pace, Math.min(1, dt * 5));
        const m = Math.min(d, S.speed * dt);
        S.x += dx / d * m;
        S.z += dz / d * m;
        S.path = [];
        S.repath = 0;
      } else {
        S.goal = { x: S.last.x, z: S.last.z };
        if (S.path.length) {
          const e = S.path[S.path.length - 1];
          if (Math.hypot(e.x - S.goal.x, e.z - S.goal.z) > 1.5) S.repath = Math.min(S.repath, 0.12);
        }
        arrived = walk(dt, pace);
      }
      if (S.lost > cfg.memory || arrived && S.lost > 0.9) {
        S.state = "search";
        S.t = 0;
        S.trail = -1;
        S.pokes = 0;
        S.aware = 0.35;
        go(S.last.x, S.last.z);
        cb.lostYou();
      }
    } else if (S.state === "search") {
      arrived = walk(dt, cfg.search + anger * 0.15);
      if (arrived) {
        const next = S.t < cfg.track ? nextPrint(P) : null;
        if (next) go(next.x, next.z);
        else if (S.pokes++ < 3) {
          const a = Math.random() * 6.28, r = 4 + Math.random() * 6;
          go(...inside(S.x + Math.cos(a) * r, S.z + Math.sin(a) * r));
        } else {
          S.state = "patrol";
          S.goal = null;
          cb.gaveUp();
        }
      }
    } else if (S.state === "investigate") {
      arrived = walk(dt, cfg.search + 0.3 + anger * 0.15);
      if (arrived) {
        S.speed = 0;
        S.wait += dt;
        S.look = Math.sin(S.t * 1.7) * 0.9;
        if (S.wait > 2.2) {
          S.state = "search";
          S.t = 0;
          S.pokes = 1;
          S.trail = -1;
          S.last = { x: S.x, z: S.z, t: P.time - 7 };
          S.look = 0;
        }
      }
    } else {
      if (!S.goal || walk(dt, cfg.patrol + anger * 0.2)) {
        S.speed = lerp(S.speed, 0, Math.min(1, dt * 4));
        S.wait = (S.wait || 0) + dt;
        S.look = Math.sin(S.t * 1.3) * 0.8;
        if (!S.goal || S.wait > 1.6) {
          S.wait = 0;
          S.look = 0;
          if (Math.random() < cfg.stalk) {
            const a = Math.random() * 6.28, r = 10 + Math.random() * 14;
            go(...inside(P.x + Math.cos(a) * r, Math.min(39, P.z + Math.sin(a) * r)));
          } else {
            const p = PLACES[Math.random() * PLACES.length | 0];
            const a = (Math.random() - 0.5) * 5;
            go(p.x + a * Math.cos(p.ry) + 3 * Math.sin(p.ry), p.z - a * Math.sin(p.ry) + 3 * Math.cos(p.ry));
          }
        }
      }
      S.far = d > 52 ? S.far + dt : 0;
      if (S.far > 12) for (let i = 0; i < 24; i++) {
        const a = Math.random() * 6.28, x = P.x + Math.cos(a) * 36, z = P.z + Math.sin(a) * 36;
        if (edge(x, z).d > 2 && Nav.costAt(x, z) === 1 && !Nav.sight(x, z, P.x, P.z)) {
          S.x = x;
          S.z = z;
          S.goal = null;
          S.path = [];
          S.far = 0;
          break;
        }
      }
    }
    S.stare = null;
    if ((S.state === "patrol" || S.state === "investigate") && d < 20 && Math.sin(S.t * 0.42) > 0.1) {
      const a = Math.atan2(dx, dz) - S.yaw;
      S.stare = clamp(Math.atan2(Math.sin(a), Math.cos(a)), -1.7, 1.7);
    }
    if (d < 1.25 && S.state === "chase") cb.caught();
    finish(dt);
  };
  function nextPrint(P) {
    const pr = P.prints;
    if (!pr.length) return null;
    if (S.trail < 0) {
      let best = 4.5;
      pr.forEach((q) => {
        if (q.t < S.last.t - 1.5) return;
        const e = Math.hypot(q.x - S.x, q.z - S.z);
        if (e < best) {
          best = e;
          S.trail = q.id;
        }
      });
      if (S.trail < 0) return null;
    }
    let cur = null, out = null, n = 0;
    for (const q of pr) {
      if (q.id < S.trail) continue;
      if (cur && Math.hypot(q.x - cur.x, q.z - cur.z) > 7) break;
      cur = q;
      if (q.id > S.trail) {
        out = q;
        if (++n >= 4) break;
      }
    }
    if (!out) return null;
    S.trail = out.id;
    return out;
  }
  function finish(dt) {
    const p = S.phase;
    S.phase += S.speed * dt * 2.05;
    if (Math.floor(p / Math.PI) !== Math.floor(S.phase / Math.PI) && S.speed > 0.4) {
      S.stepSide *= -1;
      Sound.santaStep(S.x, S.z, S.state === "chase", S.speed);
      if (!packed(S.x, S.z)) W.print(S.x + Math.cos(S.yaw) * 0.15 * S.stepSide, S.z - Math.sin(S.yaw) * 0.15 * S.stepSide, S.yaw + Math.PI, 1.35);
    }
    S.animate(dt);
  }
  S.animate = (dt) => {
    root.position.set(S.x, 0, S.z);
    root.rotation.y = S.yaw;
    const gy = groundY(S.x, S.z);
    const run = clamp(S.speed / 5, 0, 1), sw = Math.sin(S.phase) * (0.25 + run * 0.65) * Math.min(1, S.speed), st = S.state === "stun" ? 1 : 0, ch = S.state === "chase" ? 1 : 0;
    S.pose = lerp(S.pose, ch, Math.min(1, dt * 4));
    S.st = lerp(S.st || 0, st, Math.min(1, dt * 8));
    legs[0].rotation.x = sw;
    legs[1].rotation.x = -sw;
    root.position.y = gy - 0.03 + Math.abs(Math.cos(S.phase)) * 0.06 * Math.min(1, S.speed) - S.st * 0.28;
    torso.rotation.x = 0.07 + run * 0.17 + S.st * 0.5;
    torso.rotation.z = Math.sin(S.phase) * 0.075 * Math.min(1, S.speed);
    root.position.x += Math.cos(S.yaw) * Math.sin(S.phase) * 0.045 * Math.min(1, S.speed);
    root.position.z -= Math.sin(S.yaw) * Math.sin(S.phase) * 0.045 * Math.min(1, S.speed);
    arms[0].a.rotation.set(-sw * 0.8 - 0.25 - S.pose * 1 - S.st * 2.1, 0, -0.36 - S.st * 0.1);
    arms[0].f.rotation.x = -0.45 - S.pose * 0.4 - S.st * 1.1;
    arms[1].a.rotation.set(sw * 0.5 - 0.2 - S.pose * 1.9, 0, 0.36 + S.pose * 0.08);
    arms[1].f.rotation.x = -0.25 - S.pose * 0.65;
    S.twitch -= dt;
    if (S.twitch < 0) {
      S.twitch = 0.6 + Math.random() * 3.5;
      S.tz = (Math.random() - 0.5) * 0.9;
    }
    head.rotation.z = lerp(head.rotation.z, S.tz || 0, Math.min(1, dt * 14));
    head.rotation.x = 0.03 - run * 0.12;
    {
      const st2 = S.stare !== null && S.stare !== void 0 && S.state !== "chase" && S.state !== "stun";
      head.rotation.y = lerp(head.rotation.y, st2 ? S.stare : S.look, Math.min(1, dt * (st2 ? 1.5 : 4)));
    }
    jaw.position.y = -0.012 - S.pose * 0.022;
    eyeMat.color.setRGB(2.9, lerp(2.2, 0.25, S.pose), lerp(1.2, 0.08, S.pose));
    S.bt = (S.bt || 0) + dt;
    bulbs.forEach((b, i) => {
      const on = !b.userData.dead && Math.sin(S.bt * (1.1 + i % 3 * 0.4) + i * 2.1) > -0.45;
      b.color.copy(b.userData.c).multiplyScalar(on ? 2.2 : 0.06);
    });
  };
  S.lunge = (k) => {
    arms[0].a.rotation.x = -1.7 - k * 0.3;
    arms[1].a.rotation.x = -2.6 + k * 1.5;
    head.rotation.set(-0.12 + k * 0.1, 0, Math.sin(k * 40) * 0.08);
    jaw.position.y = -0.03 - k * 0.03;
    torso.rotation.x = 0.12 + k * 0.22;
  };
  S.wave = (t) => {
    arms[0].a.rotation.set(0, 0, -2.7 + Math.sin(t * 5) * 0.25);
    arms[0].f.rotation.x = -0.1;
  };
  return S;
}
