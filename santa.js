function buildSanta(scene, W) {
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, ...o });
  const coat = surface((x, y) => {
    const v = fbm(1, x, y), g = fbm(0, x + 70, y), w = (x + y & 3) < 2 ? 0.05 : 0, d = smooth(0.62, 0.78, fbm(0, x, y + 30)), run = smooth(0.6, 0.8, fbm(2, x * 1.7, y * 0.12));
    return [...mixc(mixc([112 * (0.42 + v * 0.62), 20 * (0.5 + v * 0.6), 17 * (0.5 + v * 0.6)], [26, 13, 11], d * 0.85), [18, 6, 6], run * 0.6), clamp(0.35 + w + v * 0.45 + g * 0.2, 0, 1)];
  });
  const tuft = surface((x, y) => {
    const v = fbm(2, x * 1.6, y * 0.7), g = fbm(1, x, y);
    return [...mixc([48, 42, 36], [142, 130, 112], v * 0.7 + g * 0.25), v];
  }), hide = surface((x, y) => {
    const v = fbm(2, x, y), g = fbm(1, x, y);
    return [96 + v * 26 - g * 24, 97 + v * 24 - g * 30, 86 + v * 22 - g * 30, v * 0.7 + g * 0.3];
  });
  const red = std(16777215, { ...coat, bumpScale: 2.2, side: THREE.DoubleSide }), fur = std(16777215, { ...tuft, bumpScale: 5 }), skin = std(16777215, { ...hide, bumpScale: 1.6, roughness: 0.62 }), black = std(723466, { roughness: 0.5 }), hair = std(16777215, { ...tuft, bumpScale: 3 }), brass = std(10846767, { metalness: 0.8, roughness: 0.4 }), steel = std(16777215, { map: W.M.metal.map, bumpMap: W.M.metal.bumpMap, metalness: 0.75, roughness: 0.35 }), wood = W.M.dark, tooth = std(10259548, { roughness: 0.5 }), nose = std(6112320, { roughness: 0.6 });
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
  const ringFur = (parent, rad, tube, y, squash = 0.88) => {
    const g = new THREE.TorusGeometry(rad, tube, 12, 84), a = g.attributes.position, o = R(0, 90);
    for (let i = 0; i < a.count; i++) {
      const x = a.getX(i), q = a.getY(i), z = a.getZ(i), an = Math.atan2(q, x), cx = Math.cos(an) * rad, cy = Math.sin(an) * rad, t = Math.atan2(z, Math.hypot(x, q) - rad), k = 1 + 0.42 * wob(Math.cos(an) * rad * 55 + o, Math.sin(an) * rad * 55 + Math.sin(t) * 1.6 + Math.cos(t)) + 0.2 * wob(Math.cos(an) * rad * 120 + o, Math.sin(an) * rad * 120 + t);
      a.setXYZ(i, cx + (x - cx) * k, cy + (q - cy) * k, z * k + 0.35 * tube * wob(an * 5 + o, 3));
    }
    {
      const u = g.attributes.uv;
      for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * rad * 14, u.getY(i));
    }
    g.rotateX(Math.PI / 2);
    g.computeVertexNormals();
    return put(g, fur, 0, y, 0, 1, 1, squash, parent);
  };
  const sleeve = (pts, r0, r1, folds) => limb(pts, (t, a) => lerp(r0, r1, t) * (1 + 0.07 * Math.sin(t * folds * 6.28 + Math.sin(a * 2) * 1.6) + 0.05 * Math.sin(a * 3 + t * 5)), 30, 14);
  const legs = [-1, 1].map((s) => {
    const l = mk(root, s * 0.13, 1.16, 0);
    const k = new Kit(l);
    k.add(sleeve([[0, 0.04, 0], [0, -0.3, 0.02], [0, -0.5, 0], [0, -0.7, 0]], 0.115, 0.085, 5), red);
    k.add(limb([[0, -0.6, 0], [0, -0.85, -0.01], [0, -1.02, 0], [0, -1.08, 0.07], [0, -1.09, 0.2], [0, -1.1, 0.29]], (t, a) => (t < 0.5 ? 0.092 - 0.012 * Math.sin(t * 6.2) : 0.082 - (t - 0.5) * 0.045) * (1 + 0.05 * Math.sin(t * 46) * (t > 0.2 && t < 0.62 ? 1 : 0)), 30, 14), black);
    k.add(limb([[0, -1.145, -0.09], [0, -1.15, 0.05], [0, -1.145, 0.3]], (t, a) => 0.02 + 0.06 * Math.abs(Math.sin(a)) * (1 - 0.25 * t), 10, 12), black);
    k.add(blob(0.075, 0.06, 0.08, 0.05), black, 0, -1.1, -0.04);
    for (const y of [-0.78, -0.97]) k.add(new THREE.TorusGeometry(0.09, 0.012, 6, 20).rotateX(1.57), brass, 0, y, 0);
    k.done();
    ringFur(l, 0.095, 0.034, -0.62, 1);
    return l;
  });
  const torso = mk(root, 0, 1.1, 0);
  const prof = [[0.37, -0.42], [0.33, -0.2], [0.26, 0.06], [0.235, 0.18], [0.255, 0.42], [0.285, 0.6], [0.29, 0.7], [0.262, 0.8], [0.2, 0.88], [0.13, 0.94], [0.02, 0.97]].flatMap((p, i, q) => q[i + 1] ? [0, 0.34, 0.67].map((t) => new THREE.Vector2(lerp(p[0], q[i + 1][0], t), lerp(p[1], q[i + 1][1], t))) : [new THREE.Vector2(...p)]);
  const coatG = new THREE.LatheGeometry(prof, 40), cp = coatG.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const y = cp.getY(i), a = Math.atan2(cp.getZ(i), cp.getX(i));
    const k = 1 + Math.sin(a * 7 + y * 4) * 0.035 * (y < 0.1 ? 2 : 1) + 0.05 * wob(Math.cos(a) * 2.2 + y * 5, Math.sin(a) * 2.2 + 9) + 0.022 * Math.sin(y * 34 + Math.sin(a * 2) * 2.5) * (y > 0.1 ? 1 : 0.3);
    cp.setX(i, cp.getX(i) * k);
    cp.setZ(i, cp.getZ(i) * k * 0.86);
    if (y < -0.3) cp.setY(i, y + Math.sin(a * 11) * 0.06 + Math.sin(a * 5) * 0.04);
  }
  {
    const u = coatG.attributes.uv;
    for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 2, u.getY(i) * 1.6);
  }
  coatG.computeVertexNormals();
  put(coatG, red, 0, 0, 0, 1, 1, 1, torso);
  ringFur(torso, 0.355, 0.045, -0.4);
  {
    const g = new THREE.BoxGeometry(0.075, 1.2, 0.05, 3, 30, 2), a = g.attributes.position;
    for (let i = 0; i < a.count; i++) {
      const y = a.getY(i) + 0.2;
      a.setXYZ(i, a.getX(i) + R(-0.016, 0.016), a.getY(i), a.getZ(i) + R(-0.012, 0.012) + (y < 0.14 ? 0.232 + (0.14 - y) * 0.17 : 0.215 + Math.sin((y - 0.14) * 2.6) * 0.045));
    }
    g.computeVertexNormals();
    put(g, fur, 0, 0.18, -0.015, 1, 1, 1, torso);
  }
  const belt = put(new THREE.TorusGeometry(0.25, 0.034, 8, 26), black, 0, 0.14, 0, 1, 0.87, 1.5, torso);
  belt.rotation.x = Math.PI / 2;
  put(G.box, brass, 0, 0.14, 0.255, 0.13, 0.13, 0.03, torso);
  put(G.box, black, 0, 0.14, 0.266, 0.08, 0.08, 0.02, torso);
  for (let i = 0; i < 6; i++) put(G.sph, brass, -0.2 + i * 0.08, 0.06 + i % 2 * 0.02, 0.255 - Math.abs(i - 2.5) * 0.034, 0.024, 0.024, 0.024, torso);
  const helix = [];
  for (let i = 0; i <= 90; i++) {
    const t = i / 90, a = t * 6.283 * 3.4, y = -0.2 + t * 1, r = t < 0.35 ? lerp(0.35, 0.265, t / 0.35) : lerp(0.265, 0.31, (t - 0.35) / 0.65);
    helix.push(new THREE.Vector3(Math.cos(a) * r, y + Math.sin(a * 2) * 0.04, Math.sin(a) * r * 0.9));
  }
  const curve = new THREE.CatmullRomCurve3(helix);
  put(new THREE.TubeGeometry(curve, 140, 8e-3, 4), black, 0, 0, 0, 1, 1, 1, torso);
  const bulbs = [];
  for (let i = 0; i < 20; i++) {
    const p = curve.getPoint((i + 0.5) / 20), m = put(G.sph, new THREE.MeshBasicMaterial({ color: [16724e3, 16752672, 3199072, 3174655][i % 4] }), p.x * 1.04, p.y, p.z * 1.04, 0.024, 0.034, 0.024, torso);
    m.castShadow = false;
    m.userData.c = m.material.color.clone();
    m.userData.dead = i % 5 === 3;
    bulbs.push(m);
  }
  const arms = [-1, 1].map((s) => {
    const a = mk(torso, s * 0.3, 0.78, 0);
    put(sleeve([[-s * 0.06, 0.06, 0], [0, -0.02, 0], [0, -0.3, -0.015], [0, -0.63, 0]], 0.112, 0.074, 4), red, 0, 0, 0, 1, 1, 1, a);
    const f = mk(a, 0, -0.6, 0);
    put(G.sph, red, 0, 0, 0, 0.075, 0.075, 0.075, f);
    put(sleeve([[0, 0.03, 0], [0, -0.25, 0.012], [0, -0.54, 0]], 0.07, 0.094, 3), red, 0, 0, 0, 1, 1, 1, f);
    ringFur(f, 0.082, 0.03, -0.53, 1);
    const h = mk(f, 0, -0.6, 0);
    put(G.sph, skin, 0, -0.03, 0, 0.05, 0.085, 0.034, h);
    for (let i = 0; i < 4; i++) {
      const k = mk(h, -0.039 + i * 0.026, -0.09, 0);
      k.rotation.set(s < 0 ? -0.35 : -1.1, 0, (i - 1.5) * (s < 0 ? 0.16 : 0.02));
      put(G.cyl, skin, 0, -0.06, 0, 95e-4, 0.13, 95e-4, k);
      const k2 = mk(k, 0, -0.12, 0);
      k2.rotation.x = s < 0 ? -0.5 : -1.2;
      const c = put(G.cone, i % 2 ? skin : tooth, 0, -0.065, 0, 95e-4, 0.15, 95e-4, k2);
      c.rotation.x = Math.PI;
    }
    return { a, f, h };
  });
  const axe = mk(arms[1].h, 0, -0.06, 0.03);
  axe.rotation.x = 1.35;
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
  const neck = mk(torso, 0, 0.93, 0.05), head = mk(neck, 0, 0.17, 0.09);
  const hg = new THREE.SphereGeometry(1, 28, 22), hp = hg.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    let x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i);
    if (z > 0) {
      z *= 1 - 0.22 * Math.exp(-((Math.abs(x) - 0.38) ** 2 * 18 + (y - 0.14) ** 2 * 22));
      z *= 1 - 0.16 * Math.exp(-((Math.abs(x) - 0.62) ** 2 * 22 + (y + 0.32) ** 2 * 12));
    }
    if (y < 0) x *= 1 + y * 0.22;
    hp.setXYZ(i, x, y, z);
  }
  hg.computeVertexNormals();
  put(hg, skin, 0, 0, 0, 0.148, 0.225, 0.175, head);
  put(G.cyl, skin, 0, -0.17, -0.06, 0.055, 0.26, 0.055, head).rotation.x = 0.5;
  const eyes = [];
  for (const s of [-1, 1]) {
    put(G.sph, black, s * 0.064, 0.032, 0.128, 0.05, 0.05, 0.034, head).castShadow = false;
    eyes.push(put(G.sph, eyeMat, s * 0.063, 0.03, 0.155, 0.0125, 0.0125, 8e-3, head));
    const br = put(G.sph, hair, s * 0.066, 0.088, 0.152, 0.06, 0.014, 0.03, head);
    br.rotation.z = s * 0.5;
    const bag = put(G.sph, nose, s * 0.066, -0.013, 0.147, 0.036, 0.01, 0.016, head);
    bag.rotation.z = s * 0.15;
    const cb = put(G.sph, skin, s * 0.088, -0.045, 0.12, 0.034, 0.018, 0.03, head);
    cb.rotation.z = s * 0.4;
  }
  put(G.sph, nose, 0, -0.018, 0.182, 0.02, 0.046, 0.034, head);
  const mouth = mk(head, 0, -0.095, 0.146);
  put(G.sph, black, 0, 0, 0, 0.094, 0.044, 0.034, mouth);
  const jaw = mk(mouth, 0, 0, 0);
  for (let i = 0; i < 9; i++) {
    const u = (i / 8 - 0.5) * 2, x = u * 0.072, z = 0.03 - u * u * 0.012, cy = Math.abs(u) * 0.016;
    const a = put(G.cone, tooth, x, 0.014 + cy, z, 95e-4, 0.032, 8e-3, mouth);
    a.rotation.x = Math.PI;
    put(G.cone, tooth, x + 4e-3, -0.018 + cy * 0.9, z - 2e-3, 9e-3, 0.028, 8e-3, jaw);
  }
  {
    const k = new Kit(head);
    for (let i = 0; i < 120; i++) {
      const a = R(-1.62, 1.62), row = R(0, 1), L = R(0.2, 0.62) * (1.15 - Math.abs(a) * 0.38), x = Math.sin(a) * (0.14 - row * 0.03), y = -0.13 - row * 0.05 + Math.abs(a) * 0.045, z = Math.cos(a) * (0.15 - row * 0.02) + 8e-3, w = R(-0.05, 0.05);
      k.add(limb([[x, y, z], [x * 1.08 + w, y - L * 0.35, z + 0.03], [x * 0.95 - w, y - L * 0.7, z + 0.015], [x * 0.8 + w * 0.6, y - L, z + R(-0.01, 0.05)]], (t) => 0.02 * Math.pow(1 - t, 0.7) + 15e-4, 7, 5), i % 7 === 0 ? nose : hair);
    }
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) {
      const y = -0.052 - i * 4e-3;
      k.add(limb([[s * 6e-3, y, 0.172], [s * (0.05 + i * 3e-3), y - 0.012, 0.172], [s * (0.1 + i * 3e-3), y - 0.035 - i * 5e-3, 0.135], [s * (0.13 + i * 2e-3), y - 0.075 - i * 8e-3, 0.1]], (t) => 0.0105 * Math.sin(0.6 + t * 2.4) + 1e-3, 9, 5), hair);
    }
    for (const m of k.done()) m.castShadow = false;
  }
  ringFur(head, 0.152, 0.034, 0.125, 1.08);
  const hat = mk(head, 0, 0.13, 0);
  put(sleeve([[0, -0.03, 0], [0, 0.08, 0], [0, 0.2, -0.01]], 0.155, 0.112, 1.5), red, 0, 0, 0, 1, 1, 1, hat);
  const h2 = mk(hat, 0, 0.16, 0);
  h2.rotation.set(-0.5, 0, 0.6);
  put(sleeve([[0, -0.05, 0], [0, 0.07, 0], [0, 0.2, 0]], 0.115, 0.066, 2), red, 0, 0, 0, 1, 1, 1, h2);
  const h3 = mk(h2, 0, 0.17, 0);
  h3.rotation.z = 0.95;
  put(sleeve([[0, -0.04, 0], [0, 0.12, 0.01], [0, 0.32, 0]], 0.07, 0.016, 2), red, 0, 0, 0, 1, 1, 1, h3);
  put(G.sph, brass, 0, 0.34, 0, 0.036, 0.036, 0.036, h3);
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
    Object.assign(S, { state: "patrol", t: 0, goal: null, aware: 0, stun: 0, windup: 0, lost: 0, trail: -1, pokes: 0, far: 0, sees: false, speed: 0, path: [], pose: 0, wait: 0 });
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
      Sound.santaStep(S.x, S.z, S.state === "chase");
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
    torso.rotation.x = 0.3 + run * 0.18 + S.st * 0.5;
    torso.rotation.z = Math.sin(S.phase) * 0.06;
    torso.rotation.y = Math.sin(S.phase) * 0.12;
    arms[0].a.rotation.set(-sw * 0.8 - 0.25 - S.pose * 1 - S.st * 2.1, 0, -0.2 - S.st * 0.1);
    arms[0].f.rotation.x = -0.45 - S.pose * 0.4 - S.st * 1.1;
    arms[1].a.rotation.set(sw * 0.5 - 0.2 - S.pose * 1.9, 0, 0.2 + S.pose * 0.2);
    arms[1].f.rotation.x = -0.25 - S.pose * 0.65;
    S.twitch -= dt;
    if (S.twitch < 0) {
      S.twitch = 0.6 + Math.random() * 3.5;
      S.tz = (Math.random() - 0.5) * 0.9;
    }
    head.rotation.z = lerp(head.rotation.z, S.tz || 0, Math.min(1, dt * 14));
    head.rotation.x = -0.22 - run * 0.15;
    head.rotation.y = lerp(head.rotation.y, S.look, Math.min(1, dt * 4));
    jaw.position.y = -0.012 - S.pose * 0.022;
    eyeMat.color.setRGB(3.2, lerp(2.2, 0.25, S.pose), lerp(1.2, 0.08, S.pose));
    S.bt = (S.bt || 0) + dt;
    bulbs.forEach((b, i) => {
      const on = !b.userData.dead && Math.sin(S.bt * (1.1 + i % 3 * 0.4) + i * 2.1) > -0.45;
      b.material.color.copy(b.userData.c).multiplyScalar(on ? 2.2 : 0.06);
    });
  };
  S.lunge = (k) => {
    arms[0].a.rotation.x = -1.7 - k * 0.3;
    arms[1].a.rotation.x = -2.6 + k * 1.5;
    head.rotation.set(-0.25 + k * 0.2, 0, Math.sin(k * 40) * 0.08);
    jaw.position.y = -0.03 - k * 0.03;
    torso.rotation.x = 0.25 + k * 0.25;
  };
  S.wave = (t) => {
    arms[0].a.rotation.set(0, 0, -2.7 + Math.sin(t * 5) * 0.25);
    arms[0].f.rotation.x = -0.1;
  };
  return S;
}
