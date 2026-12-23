function signTexture(lines, bg = "#5a1512", fg = "#e9e3d0") {
  return canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) {
      g.strokeStyle = `rgba(0,0,0,${R(0.06, 0.3)})`;
      g.lineWidth = R(1, 3);
      const y = R(0, h);
      g.beginPath();
      g.moveTo(R(0, w), y);
      g.lineTo(R(0, w), y + R(-3, 3));
      g.stroke();
    }
    g.strokeStyle = fg;
    g.lineWidth = 6;
    g.strokeRect(16, 16, w - 32, h - 32);
    g.fillStyle = fg;
    g.textAlign = "center";
    g.textBaseline = "middle";
    lines.forEach((l, i) => {
      let f = 84;
      do {
        g.font = `700 ${f}px "Mountains of Christmas", Georgia, serif`;
        f -= 4;
      } while (g.measureText(l).width > w - 80);
      g.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * 84);
    });
    g.globalCompositeOperation = "multiply";
    for (let i = 0; i < 50; i++) {
      g.fillStyle = `rgba(40,30,30,${R(0.05, 0.25)})`;
      g.beginPath();
      g.ellipse(R(0, w), R(0, h), R(4, 40), R(2, 12), R(0, 3), 0, 7);
      g.fill();
    }
  });
}
const GEL = `vec3 gel(vec2 p){float a=smoothstep(-.55,.55,sin(p.x*.071+1.1)*cos(p.y*.063-.4)),b=smoothstep(.1,.8,sin((p.x+p.y)*.052+.6));
  return mix(mix(vec3(.25,1.25,1.5),vec3(1.9,.4,1.6),a),vec3(.35,1.7,.6),b);}`;
{
  const C = THREE.ShaderChunk;
  C.fog_pars_vertex += "\n#ifdef USE_FOG\nvarying vec3 vFogW;\n#endif";
  C.fog_vertex += "\n#ifdef USE_FOG\nvFogW = (vec4(mvPosition.xyz, 0.) * viewMatrix).xyz + cameraPosition;\n#endif";
  C.fog_pars_fragment += "\n#ifdef USE_FOG\nvarying vec3 vFogW;\n" + GEL + "\n#endif";
  C.fog_fragment = `#ifdef USE_FOG
    float low = min(1.15, exp(-(vFogW.y + 2.6) * .5)), fd = fogDensity * vFogDepth * (1. + .75 * low);
    vec3 fc = fogColor * mix(gel(vFogW.xz), vec3(1.), smoothstep(.02, .06, fogColor.r)) * (1. + 1.3 * low);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fc, 1. - exp(-fd * fd));
  #endif`;
}
function buildWorld(scene, renderer, low, weak) {
  const PACK = GLO.ldr ? "gl_FragColor.rgb=sqrt(gl_FragColor.rgb*.25);" : "";
  const W = { wind: { value: 0, gust: { value: new THREE.Vector3() }, bend: { value: new THREE.Vector4() } }, bulbs: [], lights: [], spots: {}, snowmen: [], flames: [], cull: [], tints: [], elves: [], nuts: [], neon: [], avoid: [] };
  const M = buildMaterials(), std = M.std;
  W.M = M;
  M.ice = std({ color: 10337484, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.72 });
  M.rope = std({ color: 7297596 });
  M.skin = std({ color: 12157022, roughness: 0.55 });
  M.teeth = std({ color: 12891276, roughness: 0.45 });
  M.carrot = std({ color: 10112284, roughness: 0.8 });
  M.stone = snowy(std({ ...surface((x, y) => {
    const v = fbm(0, x, y) * 0.6 + fbm(2, x, y) * 0.4, m = smooth(0.6, 0.75, fbm(1, x + 30, y));
    return [...mixc([34 + v * 72, 35 + v * 70, 38 + v * 68], [34, 48, 30], m * 0.7), v];
  }), bumpScale: 5 }));
  const cRed = M.cloth(8199963), cGreen = M.cloth(2577722), cGrey = M.cloth(4934216), cHide = M.cloth(4601386), wraps = [M.red, M.green, M.blue, M.brass, cRed, M.cream];
  const stripeTex = canvasTex(256, 256, (g) => {
    g.fillStyle = "#c9bfae";
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = "#8f1a18";
    for (const o of [-256, 0, 256]) {
      g.beginPath();
      g.moveTo(o, 0);
      g.lineTo(o + 120, 0);
      g.lineTo(o + 376, 256);
      g.lineTo(o + 256, 256);
      g.fill();
    }
    const d = g.getImageData(0, 0, 256, 256);
    for (let y = 0, i = 0; y < 256; y++) for (let x = 0; x < 256; x++, i += 4) {
      const k = 0.55 + 0.45 * fbm(0, x, y) + 0.2 * fbm(2, x, y) - 0.1, c = smooth(0.7, 0.75, fbm(1, x, y) * 0.65 + fbm(2, x, y) * 0.4);
      for (let q = 0; q < 3; q++) d.data[i + q] = lerp(d.data[i + q] * k, [52, 45, 38][q], c);
    }
    g.putImageData(d, 0, 0);
  });
  stripeTex.wrapS = stripeTex.wrapT = THREE.RepeatWrapping;
  M.stripe = snowy(std({ map: stripeTex, emissiveMap: stripeTex, emissive: 16777215, emissiveIntensity: 0.16, roughness: 0.42 }));
  M.awning = std({ map: stripeTex, side: THREE.DoubleSide, roughness: 0.95 });
  const G = { box: rbox(1, 1, 1, 0.06), cyl: new THREE.CylinderGeometry(1, 1, 1, 18), sph: new THREE.SphereGeometry(1, 20, 14), cone: new THREE.ConeGeometry(1, 1, 14) };
  const put = (geo, mat, x, y, z, sx, sy, sz, parent = scene) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  W.put = put;
  W.G = G;
  const m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), e = new THREE.Euler(), v3 = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0), q2 = new THREE.Quaternion();
  const avoid = (x, z, r) => W.avoid.push([x, z, r]);
  function site(x, z, ry = 0) {
    const y = groundY(x, z), g = new THREE.Group(), c = Math.cos(ry), s = Math.sin(ry);
    g.position.set(x, y, z);
    g.rotation.y = ry;
    scene.add(g);
    const w = (a, b) => [x + a * c + b * s, z - a * s + b * c];
    return { x, y, z, ry, g, k: new Kit(g), w, at: (a, h, b) => {
      const p = w(a, b);
      return [p[0], y + h, p[1]];
    }, post: (a, b, r, sight = 0) => Nav.addCircle(...w(a, b), r, false, sight), box: (a, b, hw, hd, r = 0, sight = true) => Nav.addBox(...w(a, b), hw, hd, ry + r, sight), light: (a, h, b, c2, i, d, flicker) => {
      const p = w(a, b), o = { x: p[0], y: y + h, z: p[1], c: c2, i, d, flicker };
      W.lights.push(o);
      return o;
    } };
  }
  const place = (id) => site(PLACE[id].x, PLACE[id].z, PLACE[id].ry);
  const drape = (x, z, size, seg = 8) => {
    const g = new THREE.PlaneGeometry(size, size, seg, seg).rotateX(-Math.PI / 2), p = g.attributes.position, y = groundY(x, z);
    for (let i = 0; i < p.count; i++) p.setY(i, groundY(x + p.getX(i), z + p.getZ(i)) - y + 0.035);
    return g;
  };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(120, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: "varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: GEL + `varying vec3 d;float h(vec3 p){return fract(sin(dot(p,vec3(12.98,78.23,45.16)))*43758.5);}
      void main(){vec3 n=normalize(d);vec3 c=mix(vec3(.012,.022,.034),vec3(.003,.006,.014),smoothstep(0.,.55,n.y));
      vec3 q=floor(n*170.);float s=step(.9975,h(q))*smoothstep(.12,.5,n.y);c+=s*h(q+3.)*.35;
      c=mix(c,vec3(.0116,.0159,.0212)*gel(cameraPosition.xz+n.xz*40.)*2.,1.-smoothstep(-.05,.6,n.y));float m=dot(n,normalize(vec3(-.45,.5,-.75)));c+=vec3(.75,.82,.9)*smoothstep(.9988,.9991,m)*(.55+.3*h(floor(n*60.)));c+=vec3(.05,.07,.1)*pow(max(m,0.),60.);gl_FragColor=vec4(c,1.);${PACK}}`
  }));
  sky.renderOrder = 1;
  scene.add(sky);
  W.sky = sky;
  const atlas = boughAtlas(), treeMat = needleMaterial(W.wind, atlas, !low), stillMat = needleMaterial(W.wind, atlas, !low, true);
  W.treeMat = treeMat;
  const forest = W.forest = new Forest(scene, renderer, treeMat, atlas, low, weak, W.wind);
  W.treeGeo = forest.kinds[0].geo[0];
  const bundleGeo = conifer({ H: 2.5, r: 0.44, shape: (t) => Math.pow(1 - t, 0.45) * 0.95, gap: 0.17, n: 7, rise: 1.7, droop: 0.7, tip: 0, pine: 0, snow: 0.25, base: 0.35 });
  const wreathGeo = (() => {
    const q = new Quads();
    for (let i = 0; i < 26; i++) {
      const a = i / 26 * 6.283, r = 0.36 + R(-0.03, 0.03);
      q.strip([0, 1, 2].map((k) => [-1, 1].map((s) => {
        const b = a + k * 0.21, rr = r + s * 0.13;
        return [[Math.cos(b) * rr, Math.sin(b) * rr, 0.05 * k + R(0, 0.03)], [Math.cos(b) * s * 0.6, Math.sin(b) * s * 0.6, 0.8], uvIn(i % 5 ? 0 : 1, 0.15 + k * 0.4, 0.5 + s * 0.42), 0.9];
      })));
    }
    return q.build();
  })();
  const planks = (k, mat, x, y, z, w, h, { ry = 0, vert = true, bw = 0.19, th = 0.035, ragged = 0.06 } = {}) => {
    const n = Math.round((vert ? w : h) / bw), c = Math.cos(ry), s = Math.sin(ry);
    for (let i = 0; i < n; i++) {
      const o = (i + 0.5) / n - 0.5, L = (vert ? h : w) + R(-ragged, ragged);
      k.at(x, y, z, 0, ry).add(vert ? rbox(w / n * R(0.88, 0.97), L, th, 0.012, 0.012) : rbox(L, h / n * R(0.88, 0.97), th, 0.012, 0.012), mat, vert ? o * w : R(-ragged, ragged) / 2, vert ? L / 2 : (o + 0.5) * h, R(-0.012, 0.012), R(-0.02, 0.02), 0, R(-0.012, 0.012));
    }
    k.at();
  };
  const logs = (k, len, n, r, x, y, z, ry, mat = M.bark) => {
    for (let i = 0; i < n; i++) k.at(x, y + r + i * r * 1.82, z, 0, ry).add(log(r * R(0.92, 1.08), len + R(-0.12, 0.2), 0.07), mat, -len / 2 - R(0, 0.1), 0, 0, R(0, 6), 0, -Math.PI / 2);
    k.at();
  };
  const pole = (k, x, z, h, r = 0.09, mat = M.bark, y = 0) => k.add(log(r, h + 0.3), mat, x, y - 0.3, z, R(-0.03, 0.03), R(0, 6), R(-0.03, 0.03));
  function gable(k, x, y, z, w, d, rise, snow2 = 0.2, sag = 0.12, fill = 0) {
    if (fill) for (const q of [-1, 1]) {
      const n = Math.round(d / 0.24);
      for (let i = 0; i < n; i++) {
        const o = (i + 0.5) / n * 2 - 1, h = rise * (1 - Math.abs(o)) + 0.06;
        k.add(rbox(0.035, h, d / n * 0.95, 0.01, 0.01), M.wood, x + q * (w / 2 - fill), y - 0.06 + h / 2, z + o * d / 2);
      }
    }
    for (const s of [-1, 1]) {
      const Y = (u, v) => rise * (1 - v) - Math.sin(u * Math.PI) * sag * (1 - v * 0.5), X = (u) => (0.5 - u) * w * s;
      k.add(sheet((u, v) => [X(u), Y(u, v), s * v * d / 2], 14, 6, 5), M.shingle, x, y, z);
      k.add(sheet((u, v) => {
        const ed = Math.pow(Math.max(0, 1 - (2 * u - 1) ** 10), 0.4), lip = v > 0.94 ? (v - 0.94) / 0.06 : 0;
        return [X(u) * 1.02, Y(u, v) + ed * snow2 * (0.85 + 0.35 * wob(u * w * 1.1 + x, v * 5 + s * 9)) * (1 - lip * 1.25) + 0.015, s * (v * d / 2 + (lip ? 0.07 * Math.sin(lip * 2.6) + 0.05 * wob(u * w * 2, s * 5) : 0))];
      }, 26, 16), M.snow, x, y, z);
      k.add(limb([[-w / 2, 0, 0], [0, -sag * 0.5, 0], [w / 2, 0, 0]], 0.05, 6, 6), M.dark, x, y - 0.03, z + s * d / 2);
    }
  }
  const icicles = (k, x0, x1, y, z, max = 0.45) => {
    for (let x = x0; x < x1; x += R(0.06, 0.24)) {
      const L = max * Math.pow(rng(), 2.2) + 0.05;
      k.add(new THREE.ConeGeometry(0.012 + L * 0.035, L, 6).rotateX(Math.PI), M.ice, x, y - L / 2, z + R(-0.02, 0.02));
    }
  };
  const bow = (k, mat, s) => {
    for (const q of [-1, 1]) {
      k.add(limb([[0, 0, 0], [q * s * 0.5, s * 0.42, 0.02], [q * s * 0.85, s * 0.12, 0], [q * s * 0.45, -s * 0.05, 0.02], [0, 0, 0]], (t, a) => s * (0.06 + 0.07 * Math.abs(Math.sin(a))), 12, 6), mat);
      k.add(limb([[0, 0, 0], [q * s * 0.3, -s * 0.12, s * 0.2], [q * s * 0.55, -s * 0.2, s * 0.5]], (t, a) => s * (0.02 + 0.1 * Math.abs(Math.sin(a))), 6, 6), mat);
    }
    k.add(blob(s * 0.12, s * 0.1, s * 0.12), mat);
  };
  function present(k, x, y, z, s, ry) {
    const h = s * R(0.6, 1.15), w = s * R(0.9, 1.35), i = rng() * wraps.length | 0, b = wraps[(i + 2 + (rng() * 3 | 0)) % wraps.length], tilt = R(-0.06, 0.06);
    k.at(x, y, z, tilt, ry, tilt);
    k.add(rbox(w, h, s, 0.035, 0.02), wraps[i], 0, h / 2, 0);
    k.add(rbox(w * 1.015, h * 1.015, s * 0.13, 0.01), b, 0, h / 2, 0);
    k.add(rbox(s * 0.13, h * 1.02, s * 1.015, 0.01), b, 0, h / 2, 0);
    k.at(x, y + h * 0.99, z, tilt, ry, tilt);
    bow(k, b, s * 0.42);
    if (rng() < 0.45) k.add(pillow(w * 0.7, s * 0.6, 0.05, 8), M.snow, w * 0.12, 0, -s * 0.12);
    k.at();
  }
  const barrel = (k, x, y, z, r = 0.34, h = 0.92, mat = M.wood) => {
    k.add(lathe([[0, 0], [r * 0.86, 0], [r, h * 0.35], [r * 1.02, h * 0.5], [r, h * 0.65], [r * 0.86, h], [r * 0.8, h], [r * 0.8, h - 0.03], [0, h - 0.03]], 18), mat, x, y, z, R(-0.03, 0.03), R(0, 6));
    for (const t of [0.16, 0.84]) k.add(new THREE.TorusGeometry(r * 0.945, 0.014, 6, 24).rotateX(Math.PI / 2), M.rust, x, y + h * t, z, 0, 0, 0, 1, 2.4, 1);
  };
  const drift = (k, x, z, w, d, h) => k.add(blob(w / 2, h, d / 2, 0.16, 1.6, 14), M.snow, x, -h * 0.12, z);
  const stones = (k, x, y, z, w, d, h) => {
    for (let yy = 0; yy < h; yy += 0.24) for (let a = 0; a < 6.28; a += 1.02) {
      const c = Math.cos(a + yy * 3), s = Math.sin(a + yy * 3), m = Math.max(Math.abs(c), Math.abs(s));
      k.add(blob(R(0.17, 0.25), R(0.13, 0.17), R(0.17, 0.24), 0.16, 1.6, 8), M.stone, x + c / m * w * 0.36, y + yy, z + s / m * d * 0.36, 0, R(0, 6));
    }
  };
  function skeleton(k, x, y, z, ry, { mug, hat = true } = {}) {
    k.at(x, y, z, 0.12, ry, R(-0.08, 0.08));
    const B = M.bone, bone = (a, b, r = 0.018) => {
      const mid = a.map((v, i) => (v + b[i]) / 2);
      k.add(limb([a, mid, b], (t) => r * (1 + 1.1 * Math.pow(Math.abs(t * 2 - 1), 5)), 8, 6), B);
    };
    k.add(blob(0.15, 0.09, 0.1, 0.2, 2), B, 0, 0.06, 0);
    k.add(limb([[0, 0.05, -0.02], [0, 0.25, -0.05], [0, 0.45, -0.03], [0, 0.62, 0.03]], (t, a) => 0.026 + 8e-3 * Math.sin(t * 60), 26, 7), B);
    for (let i = 0; i < 7; i++) for (const s of [-1, 1]) {
      const w = 0.13 + 0.03 * Math.sin(i * 0.5), yy = 0.5 - i * 0.045;
      k.add(limb([[0, yy, -0.05], [s * w, yy - 0.01, -0.03], [s * w * 0.95, yy - 0.04, 0.07], [s * 0.03, yy - 0.05, 0.12]], 85e-4, 8, 5), B);
    }
    k.add(rbox(0.035, 0.24, 0.018, 8e-3), B, 0, 0.38, 0.12);
    for (const s of [-1, 1]) {
      bone([0, 0.52, 0.02], [s * 0.19, 0.53, 0], 0.013);
      bone([s * 0.19, 0.52, 0], [s * 0.25, 0.27, 0.05]);
      const hx = mug && s > 0 ? [0.1, 0.32, 0.3] : [s * 0.17, 0.1, 0.27];
      bone([s * 0.25, 0.27, 0.05], hx, 0.014);
      k.add(blob(0.035, 0.02, 0.05, 0.3, 3, 8), B, ...hx);
      bone([s * 0.09, 0.05, 0.03], [s * 0.13, 0.06, 0.45], 0.024);
      bone([s * 0.13, 0.06, 0.45], [s * 0.12, -0.4, 0.42], 0.02);
      k.add(blob(0.04, 0.03, 0.1, 0.2, 2, 8), B, s * 0.12, -0.42, 0.48);
    }
    k.add(blob(0.095, 0.105, 0.115, 0.05, 2, 16), B, 0, 0.77, 0.05);
    k.add(rbox(0.1, 0.06, 0.1, 0.03), B, 0, 0.66, 0.09);
    for (const s of [-1, 1]) k.add(blob(0.028, 0.03, 0.02, 0, 1, 10), M.black, s * 0.038, 0.765, 0.147);
    k.add(G.cone, M.black, 0, 0.715, 0.152, 0, 0, 0, 0.014, 0.03, 0.01);
    for (let i = 0; i < 7; i++) k.add(rbox(0.01, 0.024, 0.01, 3e-3), M.teeth, (i - 3) * 0.012, 0.675, 0.145);
    if (mug) k.add(lathe([[0, 0], [0.04, 0], [0.045, 0.1], [0.038, 0.1], [0.036, 0.02]], 14), M.red, 0.1, 0.33, 0.33);
    if (hat) {
      k.add(limb([[0, 0.84, 0.03], [0.02, 0.96, 0], [0.09, 1.02, -0.03], [0.17, 0.95, -0.04]], (t) => 0.1 * (1 - t) + 0.012, 12, 12), cRed);
      k.add(blob(0.115, 0.032, 0.125, 0.25, 4), M.snow, 0, 0.845, 0.04);
      k.add(blob(0.032), M.snow, 0.18, 0.93, -0.04);
    }
    k.at();
  }
  const PAL = [16726831, 16756782, 4182122, 4161023, 16736168];
  const bulbMat = new THREE.MeshBasicMaterial({ color: 16777215 });
  W.bulbMat = bulbMat;
  W.beaconMat = new THREE.MeshBasicMaterial({ color: 16777215, fog: false });
  W.beaconMat.onBeforeCompile = (s) => {
    s.uniforms.uT = W.wind;
    s.uniforms.uW = W.wind.gust;
    s.uniforms.uB = W.wind.bend;
    const y = (groundY(BIG.x, BIG.z) - 0.1).toFixed(3);
    s.vertexShader = WIND() + s.vertexShader.replace("#include <project_vertex>", `transformed+=windLocal(windBend(vec3(${BIG.x.toFixed(2)},${y},${BIG.z.toFixed(2)}),instanceMatrix[3].y-${y.startsWith("-") ? `(${y})` : y}),instanceMatrix);
#include <project_vertex>`);
  };
  W.beaconMat.customProgramCacheKey = () => "beacon-wind";
  const bulbGeo = lathe([[0, -1.5], [0.35, -1.25], [0.75, -0.75], [0.95, -0.1], [0.8, 0.45], [0.42, 0.85], [0.36, 1.2], [0, 1.2]], 7);
  function bulbs(pts, size, colors = PAL, mat = bulbMat) {
    const im = new THREE.InstancedMesh(bulbGeo, mat, pts.length);
    pts.forEach((p, i) => {
      im.setMatrixAt(i, m4.compose(v3.set(...p), qt.setFromEuler(e.set(R(-0.4, 0.4), 0, R(-0.4, 0.4))), sc.set(size, size, size)));
      im.setColorAt(i, col.set(colors[i % colors.length]));
    });
    im.computeBoundingSphere();
    scene.add(im);
    W.bulbs.push(im);
    return im;
  }
  const wirePts = [], bulbPts = [];
  function strand(a, b, sag, step = 0.62) {
    const L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(3, Math.round(L / step));
    let prev = null;
    for (let i = 0; i <= n; i++) {
      const t = i / n, p = [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t)];
      if (prev) wirePts.push(...prev, ...p);
      prev = p;
      if (i && i < n && rng() > 0.14) bulbPts.push([p[0], p[1] - 0.06, p[2]]);
    }
  }
  {
    const spots = [];
    for (const [id, step, from] of [["main", 5.2, 6], ["north", 5, 3], ["west", 5, 3], ["east", 5.2, 3]]) {
      let prev = null, i = 0;
      for (let s = from; s < LANES[id].len; s += step * R(0.88, 1.12), i++) {
        const p = along(id, s, (i % 2 ? 1 : -1) * (LANES[id].w + 0.35));
        if (inClearing(p.x, p.z, -1)) {
          prev = null;
          continue;
        }
        const h = R(2.9, 3.35), y = groundY(p.x, p.z), rx = R(-0.07, 0.07), rz = R(-0.07, 0.07), top = [p.x - Math.sin(rz) * h, y + h, p.z + Math.sin(rx) * h];
        spots.push([p.x, y - 0.3, p.z, rx, rz]);
        Nav.addCircle(p.x, p.z, 0.1);
        avoid(p.x, p.z, 0.7);
        if (prev) strand(prev, top, R(0.35, 0.55));
        prev = top;
      }
    }
    const im = new THREE.InstancedMesh(log(0.075, 3.75, 0.12), M.bark, spots.length);
    spots.forEach((p, i) => im.setMatrixAt(i, m4.compose(v3.set(p[0], p[1], p[2]), qt.setFromEuler(e.set(p[3], R(0, 6), p[4], "XZY")), sc.set(1, 1, 1))));
    e.order = "XYZ";
    im.castShadow = im.receiveShadow = true;
    im.computeBoundingSphere();
    scene.add(im);
  }
  {
    const sp2 = { ...SPECIES[1], r: 1.62 }, K = 3.15, H = sp2.H * K, y = groundY(BIG.x, BIG.z), g = new THREE.Group();
    g.position.set(BIG.x, y - 0.1, BIG.z);
    scene.add(g);
    const t = new THREE.Mesh(conifer(sp2, 0, K), treeMat);
    t.castShadow = t.receiveShadow = true;
    g.add(t);
    W.big = g;
    if (low) {
      t.castShadow = false;
      const k2 = SPECIES[1], n = 1.62 / k2.r * K, c = forest.cutout(1, 1);
      c.setMatrixAt(0, m4.makeScale(n, K * sp2.H / k2.H, n));
      g.add(c);
    }
    Nav.addCircle(BIG.x, BIG.z, 3.7, false, 3.7);
    avoid(BIG.x, BIG.z, 7);
    const rad = (h) => sp2.r * K * sp2.shape(h / H), bp = [];
    for (let i = 0; i < 380; i++) {
      const f = Math.pow(i / 380, 1.2), h = 1 + f * (H - 1.6), a = i * 0.41, r = rad(h) * R(0.92, 1.03) + 0.05;
      bp.push([BIG.x + Math.cos(a) * r, y + h - r * 0.12, BIG.z + Math.sin(a) * r]);
    }
    bulbs(bp, 0.06, PAL, W.beaconMat);
    W.beacon = { x: BIG.x, z: BIG.z };
    const k = new Kit(g), ball = new THREE.SphereGeometry(1, 16, 12), glass = [9247515, 10844716, 1920634, 2779716].map((c) => std({ color: c, metalness: 0.75, roughness: 0.16 }));
    for (let i = 0; i < 90; i++) {
      const h = 0.9 + Math.pow(rng(), 1.5) * (H - 3), a = R(0, 6.28), r = rad(h) * R(0.86, 1), s = R(0.09, 0.19), x = Math.cos(a) * r, z = Math.sin(a) * r;
      k.add(ball, glass[i % 4], x, h - r * 0.2, z, 0, 0, 0, s, s * 1.06, s);
      k.add(lathe([[0.03, 0], [0.03, 0.05], [0, 0.05]], 8), M.brass, x, h - r * 0.2 + s, z);
    }
    const sh = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? 0.4 : 1;
      sh[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r);
    }
    W.star = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.22, bevelSegments: 1 }), new THREE.MeshBasicMaterial({ color: 16766346, fog: false }));
    W.star.position.set(BIG.x + 0, y + H + 0.95, BIG.z);
    scene.add(W.star);
    for (let i = 0; i < 26; i++) {
      const a = i / 26 * 6.283 + R(-0.12, 0.12), r = R(4.3, 5.9), s = R(0.26, 0.68);
      present(k, Math.cos(a) * r, 0.08, Math.sin(a) * r, s, R(0, 6));
    }
    drift(k, 0, 0, 9.4, 9.4, 0.35);
    for (const m of k.done()) if (m.material === M.brass || glass.includes(m.material)) m.material = windy(m.material.clone(), W.wind, "glass-wind" + (m.material === M.brass));
    W.lights.push({ x: BIG.x + 2, y: y + 5, z: BIG.z + 6.5, c: 16754784, i: 60, d: 26 }, { x: BIG.x - 6, y: y + 3, z: BIG.z - 4, c: 16734858, i: 26, d: 17 });
  }
  const sign = (lines, id, s, side) => {
    const p = along(id, s, side), S = site(p.x, p.z, p.yaw + Math.PI + R(-0.3, 0.3)), { k } = S, tex = signTexture(lines), mt = std({ map: tex }), n = 3;
    pole(k, -0.72, 0, 2.05, 0.055);
    pole(k, 0.74, 0.02, 1.95, 0.05);
    for (let i = 0; i < n; i++) {
      const y = 1.86 - i * 0.31, rz = R(-0.035, 0.035), w = 1.86 + R(-0.05, 0.1);
      k.at(0, y, 0.09, 0, 0, rz).add(rbox(w, 0.295, 0.045, 0.014, 0.012), M.wood);
      for (const q of [0, 1]) {
        const f = new THREE.PlaneGeometry(1.8, 0.285), u = f.attributes.uv;
        for (let j = 0; j < 4; j++) u.setY(j, 1 - (i + 1 - u.getY(j)) / n);
        k.add(keepUV(f), mt, 0, 0, q ? -0.031 : 0.031, 0, q ? Math.PI : 0);
      }
    }
    k.at(0, 2.01, 0.09).add(pillow(1.9, 0.17, 0.09), M.snow);
    k.at();
    drift(k, 0, 0.1, 2.2, 1, 0.18);
    k.done();
    S.post(-0.72, 0, 0.1);
    S.post(0.74, 0, 0.1);
    avoid(p.x, p.z, 1.7);
  };
  sign(["Gift", "shop"], "notch", 9, 2);
  sign(["Photos", "with Santa"], "north", 9, 2.5);
  sign(["Baling", "shed"], "gully", 4.5, 2);
  sign(["Cocoa", "and fire"], "west", 8, 2.4);
  sign(["Wood", "chipper"], "east", 29.5, 2.5);
  sign(["Snowman", "row"], "link", 3, 2);
  sign(["Reindeer", "pen"], "pondw", 2.5, 2.1);
  sign(["Thin ice", "keep off"], "pondw", 10.5, -2);
  {
    const pts = [];
    for (let i = 0; i < LINE.length; i++) {
      const a = LINE[i], b = LINE[(i + 1) % LINE.length];
      if (a[1] === 60 && b[1] === 60) continue;
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L / 2.6), seg = [];
      for (let k2 = 0; k2 <= n; k2++) {
        const t = k2 / n, jx = k2 && k2 < n ? R(-0.18, 0.18) : 0;
        seg.push({ x: lerp(a[0], b[0], t) + jx, z: lerp(a[1], b[1], t) + jx });
      }
      pts.push(seg);
    }
    const all = pts.flat(), posts = new THREE.InstancedMesh(log(0.085, 2.9, 0.1), M.bark, all.length);
    all.forEach((p, i) => {
      p.y = groundY(p.x, p.z);
      posts.setMatrixAt(i, m4.compose(v3.set(p.x, p.y - 0.4, p.z), qt.setFromEuler(e.set(R(-0.06, 0.06), R(0, 6), R(-0.06, 0.06))), sc.set(1, R(0.94, 1.08), 1)));
    });
    posts.castShadow = !low;
    posts.computeBoundingSphere();
    scene.add(posts);
    const net = canvasTex(64, 64, (g2) => {
      g2.strokeStyle = "#6f777c";
      g2.lineWidth = 2.6;
      for (let i = -1; i < 3; i++) {
        g2.beginPath();
        g2.moveTo(i * 32 - 4, -4);
        g2.lineTo(i * 32 + 68, 68);
        g2.moveTo(i * 32 + 36, -4);
        g2.lineTo(i * 32 - 36, 68);
        g2.stroke();
      }
    });
    net.wrapS = net.wrapT = THREE.RepeatWrapping;
    const netMat = std({ map: net, alphaTest: 0.35, side: THREE.DoubleSide, metalness: 0.5, roughness: 0.55 }), P = [], U = [], I = [];
    for (const seg of pts) for (let i = 0; i < seg.length - 1; i++) {
      const a = seg[i], b = seg[i + 1], o = P.length / 3, dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz), sg2 = R(0.04, 0.24), bl = R(-0.22, 0.22);
      for (let u = 0; u <= 4; u++) for (let v = 0; v <= 3; v++) {
        const t = u / 4, h = v / 3, s = Math.sin(t * Math.PI), x = a.x + dx * t, z = a.z + dz * t, off = bl * s * Math.sin(h * 3);
        P.push(x - dz / L * off, groundY(x, z) - 0.05 + h * (2.3 - sg2 * s), z + dx / L * off);
        U.push((i + t) * L * 2, h * 4.8);
      }
      for (let u = 0; u < 4; u++) for (let v = 0; v < 3; v++) {
        const q = o + u * 4 + v;
        I.push(q, q + 4, q + 5, q, q + 5, q + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2));
    g.setIndex(I);
    g.computeVertexNormals();
    scene.add(new THREE.Mesh(g, netMat));
    const gy = groundY(GATE.x, GATE.z);
    W.gate = [-1, 1].map((s) => {
      const S = site(GATE.x + s * 4, GATE.z), { k: k2 } = S, c = -s * 2;
      S.g.position.y = gy;
      for (const y of [0.18, 1.3, 2.35]) k2.add(limb([[0, y, 0], [c, y + R(-0.04, 0.04), R(-0.03, 0.03)], [-s * 3.92, y - 0.05, 0]], 0.036, 8, 8), M.metal);
      for (const x of [-0.06, -1.95, -3.92]) k2.add(limb([[s * x, 0.12, 0], [s * x, 1.3, 0], [s * x, 2.4, 0]], 0.036, 4, 8), M.metal);
      k2.add(limb([[0, 0.2, 0], [c, 1.25, 0.02], [-s * 3.9, 2.3, 0]], 0.022, 6, 6), M.rust);
      const f = sheet((u, v) => [-s * u * 3.95, 0.1 + v * 2.25, Math.sin(u * 9) * 0.02], 8, 4), uv = f.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 8, uv.getY(i) * 4.8);
      k2.add(keepUV(f), netMat);
      k2.add(wreathGeo, stillMat, c, 1.5, 0.08 * -1, 0, Math.PI, 0, 1.3);
      k2.at(c, 1.02, -0.14, 0, Math.PI);
      bow(k2, cRed, 0.3);
      k2.at();
      k2.done();
      return S.g;
    });
    W.gateY = gy;
    W.chain = new THREE.Group();
    W.chain.position.set(GATE.x, gy, GATE.z);
    scene.add(W.chain);
    {
      const k2 = new Kit(W.chain);
      for (let i = 0; i < 9; i++) k2.add(new THREE.TorusGeometry(0.055, 0.016, 6, 12), M.rust, (i - 4) * 0.07, 1.22 + Math.abs(i - 4) * 0.025, -0.06 - Math.abs(i % 2) * 0.03, i % 2 ? 1.2 : 0.2, 0, 1.57, 1, 1.4, 1);
      k2.add(rbox(0.13, 0.15, 0.06, 0.03), M.brass, 0, 1.05, -0.11);
      k2.done();
    }
    const A = site(GATE.x, GATE.z), { k } = A;
    for (const s of [-1, 1]) {
      k.add(log(0.17, 5.3), M.bark, s * 4.15, -0.4, 0.1, 0, 0, s * 0.02);
      k.add(limb([[s * 4.1, 3.4, 0.1], [s * 3.5, 4.1, 0.1], [s * 2.8, 4.5, 0.1]], 0.07, 6, 8), M.bark);
    }
    k.add(log(0.15, 9.4), M.bark, -4.7, 4.62, 0.1, 0, 0, -Math.PI / 2);
    k.add(pillow(8.8, 0.3, 0.16, 16), M.snow, 0, 4.74, 0.1);
    for (const [ln, ry, z] of [[["Come back", "soon"], Math.PI, -0.02], [["Kringle's", "cut your own"], 0, 0.22]]) {
      const mt = std({ map: signTexture(ln), emissive: 16777215, emissiveIntensity: 0.05 });
      k.at(0, 3.85, z, 0, ry);
      k.add(rbox(4.6, 1.2, 0.06, 0.03, 0.02), M.wood, 0, 0, 0);
      k.add(keepUV(new THREE.PlaneGeometry(4.5, 1.12)), mt, 0, 0, 0.05);
    }
    k.at();
    for (const s of [-1, 1]) for (const q of [-1, 1]) k.add(limb([[s * 1.9, 4.55, 0.1], [s * 1.92, 4.4, 0.1]], 0.02, 2, 5), M.rust);
    k.done();
    strand([GATE.x - 4, gy + 3.3, GATE.z - 0.15], [GATE.x + 4, gy + 3.3, GATE.z - 0.15], 0.25, 0.5);
    strand([GATE.x - 4.1, gy + 4.9, GATE.z], [GATE.x + 4.1, gy + 4.9, GATE.z], -0.1, 0.4);
  }
  const spot = canvasTex(64, 64, (g) => {
    const q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    q.addColorStop(0, "rgba(255,255,255,1)");
    q.addColorStop(0.35, "rgba(255,255,255,.35)");
    q.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = q;
    g.fillRect(0, 0, 64, 64);
  });
  const glowMats = {};
  function glow(x, y, z, color, size = 1.6, pool = 5) {
    var _a;
    const m = (_a = glowMats[color]) != null ? _a : glowMats[color] = { s: new THREE.SpriteMaterial({ map: spot, color, transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending }), g: new THREE.MeshBasicMaterial({ map: spot, color, transparent: true, opacity: 0.13, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -1 }), d: new THREE.MeshBasicMaterial({ color }) };
    if (!m.reg) {
      m.reg = 1;
      for (const k of ["s", "g", "d"]) W.tints.push({ m: m[k], c: new THREE.Color(color), k: k === "d" ? 2.6 : 1 });
    }
    const sp2 = new THREE.Sprite(m.s);
    sp2.position.set(x, y, z);
    sp2.scale.setScalar(size);
    scene.add(sp2);
    W.cull.push({ o: sp2, x, z, r: 50 });
    if (pool) {
      const p = new THREE.Mesh(drape(x, z, pool), m.g);
      p.position.set(x, groundY(x, z), z);
      scene.add(p);
      W.cull.push({ o: p, x, z, r: 40 });
    }
    return m.d;
  }
  function neon(text, color, x, y, z, ry, w) {
    const t = canvasTex(512, 200, (g, W2, H2) => {
      g.textAlign = "center";
      g.textBaseline = "middle";
      let f = 170;
      do {
        g.font = `700 ${f}px "Mountains of Christmas", Georgia, serif`;
        f -= 6;
      } while (g.measureText(text).width > W2 - 60);
      g.lineJoin = "round";
      g.shadowColor = "#fff";
      g.shadowBlur = 24;
      g.strokeStyle = "rgba(255,255,255,.55)";
      g.lineWidth = 9;
      g.strokeText(text, W2 / 2, H2 / 2);
      g.shadowBlur = 0;
      g.strokeStyle = "#fff";
      g.lineWidth = 4;
      g.strokeText(text, W2 / 2, H2 / 2);
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 200 / 512), new THREE.MeshBasicMaterial({ map: t, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.rotation.y = ry;
    m.material.color.multiplyScalar(3.2);
    m.userData.c = m.material.color.clone();
    scene.add(m);
    W.neon.push(m);
    return m;
  }
  const neonAt = (S, text, color, a, h, b, w) => neon(text, color, ...S.at(a, h, b), S.ry, w);
  {
    const S = place("shop"), { k } = S, cz = -2.6, win = canvasTex(128, 128, (g) => {
      const q = g.createRadialGradient(64, 80, 8, 64, 70, 90);
      q.addColorStop(0, "#ffcf83");
      q.addColorStop(0.5, "#d8833a");
      q.addColorStop(1, "#4a1f0c");
      g.fillStyle = q;
      g.fillRect(0, 0, 128, 128);
      g.fillStyle = "rgba(30,10,4,.9)";
      g.fillRect(0, 92, 128, 5);
      for (const [x, h] of [[8, 16], [24, 24], [92, 20], [110, 13]]) {
        g.beginPath();
        g.ellipse(x + 6, 92 - h / 2, 7, h / 2, 0, 0, 7);
        g.fill();
      }
      g.fillRect(63, 0, 2, 26);
      g.beginPath();
      g.ellipse(64, 34, 8, 10, 0.25, 0, 7);
      g.fill();
      g.beginPath();
      g.moveTo(52, 46);
      g.quadraticCurveTo(64, 40, 76, 47);
      g.lineTo(74, 78);
      g.lineTo(69, 91);
      g.lineTo(66, 78);
      g.lineTo(62, 78);
      g.lineTo(58, 90);
      g.lineTo(54, 78);
      g.fill();
      g.fillStyle = "rgba(200,215,230,.5)";
      g.beginPath();
      g.moveTo(0, 128);
      g.quadraticCurveTo(20, 104, 64, 116);
      g.quadraticCurveTo(110, 102, 128, 128);
      g.fill();
    }), wm = new THREE.MeshBasicMaterial({ map: win });
    for (const z of [cz - 2.2, cz + 2.2]) logs(k, 6.6, 8, 0.165, 0, 0, z, 0);
    for (const x of [-3.1, 3.1]) logs(k, 4.7, 8, 0.165, x, 0.14, cz, Math.PI / 2);
    for (const x of [-3.08, 3.08]) for (let i = 0; i < 9; i++) {
      const o = (i - 4) * 0.48, h = 1.75 * (1 - Math.abs(o) / 2.55);
      k.add(rbox(0.05, h, 0.45, 0.012, 0.012), M.wood, x, 2.35 + h / 2, cz + o);
    }
    gable(k, 0, 2.5, cz, 7.5, 5.9, 1.95, 0.24, 0.2);
    icicles(k, -3.5, 3.5, 2.38, cz + 2.98, 0.6);
    for (let i = 0; i < 12; i++) k.add(rbox(6.2, 0.05, 0.145, 0.012, 0.01), M.wood, R(-0.05, 0.05), 0.14, -0.2 + i * 0.158, 0, R(-4e-3, 4e-3), 0);
    k.add(sheet((u, v) => [(0.5 - u) * 6.6, 2.62 - v * 0.42 - Math.sin(u * 3.14) * 0.1, -0.3 + v * 2.2], 12, 4, 5), M.shingle);
    k.add(sheet((u, v) => {
      const ed = Math.pow(Math.max(0, 1 - (2 * u - 1) ** 10), 0.4) * (v > 0.95 ? 0 : 1);
      return [(0.5 - u) * 6.65, 2.64 - v * 0.42 - Math.sin(u * 3.14) * 0.1 + ed * 0.19 * (1 + 0.3 * wob(u * 8, v * 4)), -0.3 + v * 2.26];
    }, 24, 12), M.snow);
    icicles(k, -3.2, 3.2, 2.14, 1.92, 0.5);
    for (const x of [-3.05, -1.1, 1.15, 3.05]) {
      pole(k, x, 1.68, 2.25, 0.075);
      S.post(x, 1.68, 0.12);
    }
    k.add(log(0.07, 6.4), M.bark, -3.2, 2.12, 1.7, 0, 0, -Math.PI / 2);
    const fz = cz + 2.4;
    k.add(rbox(1.08, 2.06, 0.05, 0.01), M.black, -0.9, 1.15, fz - 0.03);
    planks(k, M.green, -0.62, 0.14, fz + 0.16, 0.86, 1.92, { ry: 0.35, bw: 0.17 });
    for (const y of [0.55, 1.6]) k.at(-0.62, y, fz + 0.21, 0, 0.35).add(rbox(0.8, 0.13, 0.04, 0.012), M.dark);
    k.at();
    for (const [x, y, w, h] of [[-1.48, 1.15, 0.13, 2.2], [-0.32, 1.15, 0.13, 2.2], [-0.9, 2.24, 1.35, 0.14]]) k.add(rbox(w, h, 0.12, 0.02, 0.01), M.wood, x, y, fz + 0.03);
    k.add(wreathGeo, stillMat, -0.6, 1.45, fz + 0.26, 0, 0.35, 0, 0.62);
    for (const x of [-2.35, 1.4]) {
      const w = x > 0 ? 1.35 : 0.95;
      k.add(keepUV(new THREE.PlaneGeometry(w, 0.95)), wm, x, 1.4, fz + 0.02);
      for (const o of [-1, 0, 1]) k.add(rbox(o ? 0.1 : 0.04, 1.05, 0.08, 0.015, 8e-3), M.wood, x + o * (w / 2 + 0.03), 1.4, fz + 0.05);
      for (const o of [-1, 0, 1]) k.add(rbox(w + 0.2, o ? 0.1 : 0.035, o < 0 ? 0.2 : 0.08, 0.015, 8e-3), M.wood, x, 1.4 + o * 0.5, fz + 0.06);
      k.add(pillow(w + 0.1, 0.17, 0.06), M.snow, x, 0.95, fz + 0.1);
    }
    stones(k, 2.35, 0.1, cz - 2.9, 1.15, 0.95, 5);
    k.add(pillow(1.2, 1, 0.16), M.snow, 2.35, 5, cz - 2.9);
    barrel(k, 2.35, 0.17, 0.85, 0.36, 0.86);
    S.post(2.35, 0.85, 0.38);
    W.spots.shop = S.at(2.35, 1, 0.85);
    barrel(k, -2.75, 0.17, 0.5, 0.3, 0.75);
    S.post(-2.75, 0.5, 0.32);
    k.add(pillow(0.5, 0.5, 0.1), M.snow, -2.75, 0.89, 0.5);
    for (const [x, z, s] of [[-2.1, 0.35, 0.4], [-1.85, 0.85, 0.28], [-2.4, 1.1, 0.3], [2.9, 0.35, 0.36]]) present(k, x, 0.17, z, s, R(0, 6));
    for (const [x, z, w, d] of [[-3.6, -2.4, 1.3, 5], [3.6, -2.6, 1.4, 5], [0, -5.2, 6.6, 1.4], [-2.2, 2, 2.6, 0.9], [2.5, 2.1, 2.2, 0.8]]) drift(k, x, z, w, d, 0.34);
    for (let i = 0; i < 15; i++) k.at(4.15, 0.12 + (i / 5 | 0) * 0.2, -3.6 + i % 5 * 0.23 + (i / 5 | 0) * 0.1, 0, 0, 0).add(log(0.11, 1), M.bark, -0.5, 0, 0, 0, 0, -Math.PI / 2);
    k.at();
    S.box(4.15, -3.1, 0.5, 0.6, 0, false);
    k.done();
    S.box(0, cz, 3.35, 2.45);
    S.light(1.4, 1.7, 1.2, 16751688, 24, 15);
    neonAt(S, "Gifts", 16727962, 0, 3.15, 1.5, 2.6);
    for (const s of [-1, 1]) strand(S.at(s * 0.1, 2.2, 1.96), S.at(s * 3.2, 2.2, 1.96), 0.12, 0.3);
    avoid(...S.w(0, cz), 5.5);
  }
  {
    const S = place("sleigh"), { k } = S;
    for (let i = 0; i < 20; i++) k.add(rbox(0.235, 0.05, 3.1, 0.012, 0.012), M.wood, -2.28 + i * 0.24, 0.17 + R(-8e-3, 8e-3), -1.5);
    k.add(sheet((u, v) => [(u - 0.5) * 1.7, 0.205 + 0.012 * Math.sin(u * 17 + v * 9), 0.1 - v * 1.2 + (v < 0.08 ? 0.05 : 0)], 16, 10, 2), cRed);
    k.add(sheet((u, v) => [(u - 0.5) * 1.72, 0.2 - Math.sin((1 - v) * 1.57) * 0.17, 0.1 + (1 - v) * 1.5], 14, 10, 2), cRed);
    const sh = new THREE.Shape();
    sh.moveTo(-1.18, 0.42);
    sh.bezierCurveTo(-1.55, 0.55, -1.6, 1.15, -1.42, 1.62);
    sh.bezierCurveTo(-1.36, 1.86, -1.62, 1.95, -1.68, 1.78);
    sh.bezierCurveTo(-1.6, 2.08, -1.12, 2.02, -1.14, 1.62);
    sh.bezierCurveTo(-1.12, 1.2, -0.7, 1.02, -0.15, 0.98);
    sh.bezierCurveTo(0.45, 0.94, 0.75, 1.02, 0.98, 1.32);
    sh.bezierCurveTo(1.15, 1.56, 1.52, 1.62, 1.6, 1.34);
    sh.bezierCurveTo(1.5, 1.44, 1.36, 1.38, 1.34, 1.2);
    sh.bezierCurveTo(1.32, 0.72, 1.12, 0.42, 0.8, 0.42);
    sh.lineTo(-1.18, 0.42);
    const side = new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 3, curveSegments: 14 }), sz = -1.5;
    for (const q of [-0.62, 0.59]) {
      k.add(side, M.red, 0, 0.12, sz + q);
      k.add(limb(sh.getPoints(16).slice(1, 60).map((p) => [p.x, p.y + 0.12, sz + q + (q > 0 ? 0.075 : -0.045)]), 0.02, 90, 6), M.brass);
    }
    k.add(sheet((u, v) => {
      const t = u * Math.PI * 0.62;
      return [-1.32 + 0.1 * Math.cos(t * 2), 0.55 + u * 1.15, sz + (v - 0.5) * 1.2];
    }, 12, 4, 2), M.red);
    k.add(sheet((u, v) => [1.36 - Math.pow(1 - u, 2) * 0.35, 0.55 + u * 0.8, sz + (0.5 - v) * 1.2], 10, 4, 2), M.red);
    k.add(rbox(2.3, 0.07, 1.2, 0.02), M.dark, 0, 0.56, sz);
    k.add(rbox(0.72, 0.24, 1.14, 0.1), cGreen, -0.62, 0.83, sz);
    for (let i = 0; i < 5; i++) k.add(blob(0.13, 0.42, 0.13, 0.04), cGreen, -1.12, 1.25, sz + (i - 2) * 0.225, 0, 0, 0.18);
    for (let i = 0; i < 4; i++) for (const y of [1.15, 1.4]) k.add(G.sph, M.brass, -0.985 - (y - 1.15) * 0.2, y, sz + (i - 1.5) * 0.225, 0, 0, 0, 0.02);
    for (const q of [-0.5, 0.5]) {
      k.add(limb([[-1.5, 0.26, sz + q], [-0.6, 0.22, sz + q], [0.7, 0.22, sz + q], [1.5, 0.3, sz + q], [1.95, 0.62, sz + q], [1.92, 1, sz + q], [1.66, 1, sz + q], [1.68, 0.82, sz + q]], 0.034, 40, 8), M.brass);
      for (const x of [-0.95, 0, 0.95]) k.add(limb([[x, 0.24, sz + q], [x + 0.08, 0.38, sz + q], [x, 0.56, sz + q]], 0.026, 6, 7), M.brass);
    }
    k.add(pillow(0.5, 1.1, 0.06), M.snow, 0.95, 0.62, sz);
    present(k, 0.55, 0.6, sz - 0.25, 0.36, 0.4);
    skeleton(k, -0.55, 0.95, sz - 0.25, Math.PI / 2 - 0.2);
    W.spots.sleigh = S.at(0.12, 0.64, sz + 0.22);
    S.box(0, sz, 1.6, 0.72, 0, false);
    const scenery = canvasTex(1024, 512, (g) => {
      const q = g.createLinearGradient(0, 0, 0, 512);
      q.addColorStop(0, "#1c2c52");
      q.addColorStop(0.6, "#7c6f94");
      q.addColorStop(1, "#c4b3b0");
      g.fillStyle = q;
      g.fillRect(0, 0, 1024, 512);
      g.fillStyle = "#d8d2c0";
      g.beginPath();
      g.arc(780, 110, 42, 0, 7);
      g.fill();
      for (const [y, c, a] of [[300, "#55628a", 60], [360, "#8d97b4", 40], [420, "#c3c6d2", 26]]) {
        g.fillStyle = c;
        g.beginPath();
        g.moveTo(0, 512);
        for (let x = 0; x <= 1024; x += 16) g.lineTo(x, y + Math.sin(x * 9e-3 + y) * a + Math.sin(x * 0.023) * a * 0.3);
        g.lineTo(1024, 512);
        g.fill();
      }
      for (let i = 0; i < 36; i++) {
        const x = R(0, 1024), y = R(390, 480), s = R(24, 70);
        g.fillStyle = `rgb(${R(26, 44) | 0},${R(52, 74) | 0},${R(52, 66) | 0})`;
        for (let j = 0; j < 4; j++) {
          g.beginPath();
          g.moveTo(x, y - s * 1.7 + j * s * 0.35);
          g.quadraticCurveTo(x - s * 0.1, y - s + j * s * 0.32, x - s * (0.22 + j * 0.1), y - s * 0.9 + j * s * 0.4);
          g.lineTo(x + s * (0.22 + j * 0.1), y - s * 0.9 + j * s * 0.4);
          g.fill();
        }
      }
      for (const x of [300, 420, 560]) {
        g.fillStyle = "#4c3026";
        g.fillRect(x, 398, 70, 50);
        g.fillStyle = "#dcdce4";
        g.beginPath();
        g.moveTo(x - 12, 400);
        g.lineTo(x + 35, 362);
        g.lineTo(x + 82, 400);
        g.fill();
        g.fillStyle = "#f2b04a";
        g.fillRect(x + 14, 414, 14, 16);
        g.fillRect(x + 44, 414, 12, 16);
      }
      g.globalCompositeOperation = "multiply";
      for (let i = 0; i < 40; i++) {
        const x = R(0, 1024), l = R(80, 420), q22 = g.createLinearGradient(0, 0, 0, l);
        q22.addColorStop(0, "rgba(70,55,45,.5)");
        q22.addColorStop(1, "rgba(255,255,255,0)");
        g.fillStyle = q22;
        g.fillRect(x, 0, R(5, 40), l);
      }
    });
    const canvasM = std({ map: scenery, side: THREE.DoubleSide });
    k.add(keepUV(sheet((u, v) => {
      const torn = u > 0.84 && v < 0.45 ? (0.45 - v) * (u - 0.84) * 9 : 0;
      return [(u - 0.5) * 7 - torn * 0.4, 0.35 + v * 3.1 + torn * 0.7 - 0.05 * Math.sin(u * 25) * (1 - v), -3.9 + 0.09 * Math.sin(u * 14 + v * 3) * (1.1 - v) + torn];
    }, 44, 16)), canvasM);
    for (const x of [-3.6, 0, 3.6]) {
      pole(k, x, -4.05, 3.7, 0.07);
      k.add(limb([[x, 2.7, -4.1], [x + 0.1, 1.2, -4.9], [x, 0, -5.4]], 0.045, 6, 7), M.bark);
    }
    k.add(log(0.06, 7.6), M.bark, -3.8, 3.5, -4, 0, 0, -Math.PI / 2);
    k.add(pillow(7.3, 0.2, 0.1), M.snow, 0, 3.55, -4);
    S.box(0, -4.05, 3.65, 0.18);
    const stand = lathe([[0, 0], [0.15, 0], [0.15, 0.025], [0.05, 0.05], [0.022, 0.09], [0.022, 0.86], [0.045, 0.88], [0.05, 0.93], [0.03, 0.97], [0, 0.98]], 14);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      const x = s * (1.25 + i * 0.12), z = 1.3 + i * 1.35;
      k.add(stand, M.brass, x, 0, z, R(-0.06, 0.06), 0, R(-0.06, 0.06));
      S.post(x, z, 0.1);
      if (i) k.add(limb([[x - s * 0.12, 0.88, z - 1.35], [x - s * 0.06, 0.62, z - 0.68], [x, 0.88, z]], 0.024, 12, 7), cRed);
    }
    {
      const x = 2.7, z = 2.9;
      for (let i = 0; i < 3; i++) {
        const a = i * 2.1;
        k.add(limb([[x, 1.2, z], [x + Math.cos(a) * 0.2, 0.6, z + Math.sin(a) * 0.2], [x + Math.cos(a) * 0.36, 0, z + Math.sin(a) * 0.36]], 0.018, 4, 6), M.dark);
      }
      k.at(x, 1.38, z, 0, 0.45);
      k.add(rbox(0.3, 0.3, 0.2, 0.03), M.dark, 0, 0, 0.1);
      for (let i = 0; i < 5; i++) k.add(rbox(0.26 - i * 0.02, 0.26 - i * 0.02, 0.03, 0.012), M.black, 0, 0, -0.03 - i * 0.045);
      k.add(lathe([[0, 0], [0.075, 0], [0.075, 0.13], [0.06, 0.13], [0.055, 0.02]], 16), M.brass, 0, 0, -0.24, -Math.PI / 2);
      k.add(sheet((u, v) => [Math.cos(u * 3.5 - 0.2) * 0.2, 0.18 - v * 0.55 - 0.03 * Math.sin(u * 20) * v, 0.2 + Math.sin(u * 3.5 - 0.2) * 0.12], 20, 8, 2), M.cloth(1579035));
      k.at();
      S.post(x, z, 0.24);
    }
    for (const [x, z, s] of [[-2.6, -0.4, 0.6], [-3.1, -0.9, 0.45], [-2.7, -1.3, 0.75], [2.6, -0.6, 0.55], [3, -1.2, 0.7], [2.4, -1.4, 0.4], [-2.35, -0.35, 0.3]]) {
      present(k, x, 0, z, s, R(0, 6));
      S.post(x, z, s * 0.6);
    }
    for (const [x, z, w, d] of [[-3, -2.8, 3, 1.8], [3, -2.8, 3, 1.8], [0, -5, 7, 1.6]]) drift(k, x, z, w, d, 0.32);
    k.done();
    S.light(-0.5, 2.9, 1, 16747100, 16, 14);
    neonAt(S, "Ho ho", 16723245, -0.95, 2.3, -3.68, 3.4);
    W.no = [neonAt(S, "ho", 16723245, 1.7, 2.3, -3.68, 3.4), neonAt(S, "no", 5111676, 1.7, 2.3, -3.68, 3.4)];
    for (const s of [-1, 1]) strand(S.at(s * 3.6, 3.6, -3.95), S.at(0, 3.6, -3.95), 0.25, 0.32);
  }
  {
    const S = place("baler"), { k } = S, bx = 0.2;
    const tin = (snow2) => sheet((u, v) => {
      const y = 3.05 - v * 0.85 + Math.sin(u * 95) * (snow2 ? 0 : 0.035) - 0.1 * Math.sin(u * 3.14), ed = Math.pow(Math.max(0, 1 - (2 * u - 1) ** 12), 0.4) * (v < 0.03 || v > 0.97 ? 0 : 1);
      return [(u - 0.5) * 8.4, y + (snow2 ? 0.03 + ed * 0.17 * (1 + 0.45 * wob(u * 9, v * 6)) : 0), 0.4 - v * 5.2];
    }, snow2 ? 28 : 110, snow2 ? 14 : 2, 4);
    const tm = std({ ...{ map: M.metal.map, bumpMap: M.metal.bumpMap }, side: THREE.DoubleSide, metalness: 0.55, roughness: 0.5 });
    k.add(tin(false), tm);
    k.add(tin(true), M.snow);
    icicles(k, -4, 4, 2.98, 0.42, 0.5);
    for (const x of [-3.9, 0, 3.9]) for (const [z, h] of [[0.1, 2.95], [-4.5, 2.2]]) {
      pole(k, x, z, h, 0.11);
      S.post(x, z, 0.14);
    }
    for (const z of [0.1, -4.5]) k.add(log(0.09, 8.2), M.bark, -4.1, z > 0 ? 2.92 : 2.15, z, 0, 0, -Math.PI / 2);
    planks(k, M.wood, 0, 0.05, -4.62, 7.9, 2.15, { bw: 0.23, ragged: 0.12 });
    S.box(0, -4.62, 4, 0.12);
    planks(k, M.wood, -4.02, 0.05, -3.2, 2.7, 2.3, { ry: Math.PI / 2, bw: 0.24, ragged: 0.2 });
    S.box(-4.02, -3.2, 0.1, 1.4);
    k.add(lathe([[0.31, -0.5], [0.33, 0], [0.36, 0.55], [0.5, 0.85], [0.86, 1.15], [0.9, 1.17], [0.83, 1.17], [0.46, 0.86], [0.33, 0.55], [0.3, 0]], 30), M.red, bx, 1.05, -2.3, 0, 0, -Math.PI / 2);
    for (const x of [-0.45, 0.25, 0.85]) {
      k.add(new THREE.TorusGeometry(x > 0.8 ? 0.52 : 0.37, 0.028, 8, 30).rotateY(Math.PI / 2), M.iron, bx + x, 1.05, -2.3);
    }
    for (const x of [-0.5, 0.75]) for (const z of [-1, 1]) k.add(limb([[bx + x, 0.95, -2.3 + z * 0.3], [bx + x, 0.5, -2.3 + z * 0.42], [bx + x + 0.05, 0, -2.3 + z * 0.52]], 0.035, 5, 7), M.iron);
    k.add(limb([[bx - 0.5, 0.18, -1.84], [bx + 0.1, 0.16, -1.83], [bx + 0.8, 0.18, -1.84]], 0.025, 5, 6), M.iron);
    k.add(lathe([[0, 0], [0.3, 0], [0.3, 0.03], [0.17, 0.05], [0.19, 0.2], [0.17, 0.4], [0.3, 0.42], [0.3, 0.45], [0, 0.45]], 22), M.rust, bx - 0.05, 1.62, -2.3);
    k.add(limb([[bx - 0.05, 2.08, -2.3], [bx + 0.18, 2.12, -2.3], [bx + 0.2, 2.28, -2.3]], 0.016, 8, 6), M.iron);
    k.add(blob(0.04, 0.07, 0.04), cRed, bx + 0.2, 2.33, -2.3);
    S.box(bx + 0.1, -2.3, 0.95, 0.55, 0, false);
    k.add(bundleGeo, stillMat, bx - 0.05, 1.05, -2.3, 0, 0, Math.PI / 2, 0.75, 0.85, 0.75);
    const net = (kk, x, y, z, rx, ry, rz, s = 1) => {
      kk.add(bundleGeo, stillMat, x, y, z, rx, ry, rz, s);
      const pts = (q) => Array.from({ length: 40 }, (_, i) => {
        const t = i / 39, a = q * t * 22, r = 0.4 * Math.pow(1 - t, 0.4) + 0.015;
        return [Math.cos(a) * r, 0.2 + t * 2.15, Math.sin(a) * r];
      });
      for (const q of [-1, 1]) kk.add(limb(pts(q), 45e-4, 110, 3, false), M.cream, x, y, z, rx, ry, rz, s);
    };
    for (let i = 0; i < 7; i++) net(k, 1.6 + i * 0.38, 0, -4.15 + R(-0.1, 0.1), -0.14 + R(-0.03, 0.03), R(0, 6), R(-0.08, 0.08), R(0.75, 1));
    S.box(2.7, -4.1, 1.35, 0.35, 0, false);
    k.at(-2.35, 0, -3.95);
    for (const y of [0.86]) {
      for (let i = 0; i < 4; i++) k.add(rbox(1.9, 0.055, 0.17, 0.012, 0.012), M.pale, 0, y, -0.27 + i * 0.18);
    }
    for (const x of [-0.8, 0.8]) for (const z of [-0.25, 0.25]) k.add(rbox(0.09, 0.85, 0.09, 0.015, 0.01), M.dark, x, 0.43, z);
    k.add(rbox(1.6, 0.04, 0.5, 0.01, 0.01), M.dark, 0, 0.25, 0);
    k.add(limb([[-0.75, 0.9, 0.1], [-0.55, 0.92, 0.1], [-0.2, 0.92, 0.12]], 0.016, 4, 7), M.pale);
    k.add(rbox(0.16, 0.055, 0.045, 0.015), M.iron, -0.76, 0.92, 0.1, 0, 1.2, 0);
    k.add(lathe([[0, 0], [0.07, 0], [0.075, 0.15], [0.068, 0.15], [0.06, 0.01]], 14), M.rust, 0.7, 0.89, -0.15);
    k.at();
    S.box(-2.35, -3.95, 0.95, 0.38, 0, false);
    W.spots.baler = S.at(-2.2, 0.9, -3.88);
    {
      const g = new THREE.Group();
      g.position.set(2, 2.85, 0.35);
      S.g.add(g);
      const kk = new Kit(g);
      kk.add(limb([[0, 0, 0], [0.01, -0.2, 0], [0, -0.42, 0]], 0.014, 4, 6), M.rope);
      net(kk, 0, -0.35, 0, Math.PI, 0, 0, 0.92);
      kk.done();
      W.swing = g;
    }
    for (let i = 0; i < 26; i++) {
      const a = R(0, 6.28), r = R(0.4, 2.6);
      k.add(log(R(0.02, 0.05), R(0.2, 0.5)), M.bark, bx + Math.cos(a) * r, 0.04, -1.3 + Math.sin(a) * r * 0.7, 0, a, 1.57);
    }
    for (const [x, z, w, d] of [[-4.6, -3, 1.4, 3.6], [0, -5.3, 8, 1.3], [4.4, -2, 1.3, 3]]) drift(k, x, z, w, d, 0.36);
    k.done();
    S.light(0, 2.35, -0.6, 16767392, 20, 14, 1);
    glow(...S.at(0, 2.35, -0.6), 16757596, 0.9, 0);
    neonAt(S, "Wrap it up", 16757038, 0, 3.35, 0.3, 3.4);
  }
  {
    const S = place("fire"), { k } = S, fz = 0.6;
    for (let i = 0; i < 15; i++) {
      const a = i / 15 * 6.283;
      k.add(blob(R(0.14, 0.2), R(0.12, 0.17), R(0.14, 0.2), 0.2, 1.7, 9), M.stone, Math.cos(a) * 0.72, 0.08, fz + Math.sin(a) * 0.72, 0, R(0, 6));
    }
    k.add(blob(0.62, 0.1, 0.62, 0.3, 3), M.coal, 0, 0.02, fz);
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * 6.283;
      k.at(Math.cos(a) * 0.5, 0.06, fz + Math.sin(a) * 0.5, 0, -a - Math.PI / 2, 0).add(log(0.055, 0.85, 0.2), M.coal, 0, 0, 0, -0.62, 0, 0);
    }
    k.at();
    S.post(0, fz, 0.75);
    const fg = new THREE.Group();
    fg.position.set(0, -0.85, fz);
    S.g.add(fg);
    const ft = canvasTex(64, 128, (g, fw, fh) => {
      for (const [w, c] of [[25, "rgba(255,70,10,.6)"], [17, "rgba(255,150,30,.8)"], [9, "rgba(255,236,170,.95)"]]) {
        g.fillStyle = c;
        g.beginPath();
        g.moveTo(32 + w * 0.2, 128 - w * 4.3);
        g.bezierCurveTo(32 + w * 0.5, 80, 32 + w * 1.25, 92, 32 + w * 0.8, 112);
        g.quadraticCurveTo(32, 128, 32 - w * 0.8, 112);
        g.bezierCurveTo(32 - w * 1.2, 88, 32 - w * 0.3, 86, 32 + w * 0.2, 128 - w * 4.3);
        g.fill();
      }
      soften(g, fw, fh, 3);
    });
    for (let i = 0; i < 12; i++) {
      const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: ft, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 16777215 }));
      f.material.color.multiplyScalar(1.6);
      f.center.set(0.5, 0.12);
      fg.add(f);
      W.flames.push(f);
    }
    for (const [a, sk] of [[0.55, 1], [2.55, 0], [4.05, 0]]) {
      const x = Math.cos(a) * 2.3, z = fz + Math.sin(a) * 2.3, ry = Math.atan2(-Math.cos(a), -Math.sin(a));
      k.at(x, 0.36, z, 0, ry);
      k.add(log(0.2, 1.8, 0.1), M.bark, -0.9, 0, 0, 0, 0, -Math.PI / 2);
      for (const q of [-0.6, 0.6]) k.add(log(0.14, 0.36, 0.1), M.bark, q, -0.38, 0);
      k.add(pillow(0.7, 0.24, 0.07), M.snow, 0.42, 0.17, -0.03);
      k.at();
      S.box(x, z, 0.9, 0.2, ry, false);
      if (sk) skeleton(k, x + Math.cos(a) * 0.05, 0.6, z, ry, { mug: 1 });
    }
    k.at(0, 0, -4.75);
    for (const [x, z, h] of [[-1.9, 0.55, 2.35], [1.9, 0.55, 2.3], [-1.9, -0.95, 2.75], [1.9, -0.95, 2.8]]) k.add(log(0.07, h), M.bark, x, 0, z);
    k.at();
    planks(k, M.red, 0, 0.02, -4.12, 3.7, 0.98, { bw: 0.2 });
    planks(k, M.wood, 0, 0.02, -5.7, 3.8, 2.5, { bw: 0.24, ragged: 0.12 });
    for (let i = 0; i < 3; i++) k.add(rbox(4, 0.05, 0.19, 0.014, 0.012), M.pale, 0, 1.03, -4.5 + i * 0.2);
    k.add(sheet((u, v) => {
      const lip = v < 0.12;
      const b = 2.78 - (1 - v) * 0.62 - 0.07 * Math.abs(Math.sin(u * 3.14 * 5)) * (1 - v) - 0.09 * Math.sin(v * 3.14);
      return [(u - 0.5) * 4.3, lip ? b - 0.02 - Math.abs(Math.sin(u * 3.14 * 9)) * 0.17 * (1 - v / 0.12) : b, -3.75 - v * 2 + (lip ? 0.05 : 0)];
    }, 64, 16, 1.6), M.awning);
    k.add(sheet((u, v) => {
      const ed = Math.pow(Math.max(0, 1 - (2 * u - 1) ** 8), 0.4) * Math.pow(Math.max(0, 1 - (2 * v - 1) ** 6), 0.4);
      return [(u - 0.5) * 3.9, 2.79 - (0.86 - v * 0.72) * 0.62 - 0.09 + ed * 0.17 * (0.9 + 0.4 * wob(u * 9, v * 3)) - 0.04, -4.05 - v * 1.6];
    }, 24, 12), M.snow);
    k.add(lathe([[0, 0], [0.17, 0], [0.19, 0.04], [0.16, 0.08], [0.18, 0.16], [0.19, 0.4], [0.15, 0.5], [0.05, 0.55], [0.03, 0.6], [0.045, 0.63], [0, 0.66]], 20), M.brass, -1.2, 1.06, -4.3);
    k.add(limb([[-1.2, 1.17, -4.12], [-1.2, 1.17, -4.02], [-1.2, 1.12, -4]], 0.014, 5, 6), M.brass);
    for (let i = 0; i < 7; i++) k.add(lathe([[0, 0], [0.04, 0], [0.045, 0.1], [0.038, 0.1], [0.036, 0.02]], 12), i % 2 ? M.red : M.cream, -0.75 + i * 0.14 + R(-0.03, 0.03), 1.06, -4.3 + R(-0.1, 0.1), 0, 0, i === 3 ? 1.5 : 0);
    W.spots.fire = S.at(0.95, 1.08, -4.28);
    S.box(0, -4.9, 2, 0.85);
    for (const [x, z, w, d] of [[-2.4, -5, 1.4, 2.4], [2.4, -5, 1.4, 2.4], [0, -6.3, 4.4, 1.3]]) drift(k, x, z, w, d, 0.32);
    k.done();
    S.light(0, 1, fz, 16742950, 42, 18, 2);
    S.light(0.2, 2, -3.7, 16756832, 9, 8);
    neonAt(S, "Cocoa", 3528447, 0, 3.05, -3.9, 2.5);
    strand(S.at(-1.9, 2.3, -3.72), S.at(1.9, 2.3, -3.72), 0.16, 0.3);
  }
  {
    const S = place("chipper"), { k } = S;
    const box = (w1, h1, w2, h2, L) => sheet((u, v) => {
      const a = u * 4, q = a | 0, f = a - q, c = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]], x = lerp(c[Math.min(q, 4)][0], c[Math.min(q + 1, 4)][0], f), y = lerp(c[Math.min(q, 4)][1], c[Math.min(q + 1, 4)][1], f), w = lerp(w1, w2, v) / 2, h = lerp(h1, h2, v) / 2;
      return [v * L, y * h, x * w];
    }, 32, 4, 2);
    const yl = std({ map: M.yellow.map, bumpMap: M.yellow.bumpMap, bumpScale: 1.6, metalness: 0.15, side: THREE.DoubleSide });
    k.at(0, 0, -0.8);
    k.add(box(1.5, 1.25, 0.8, 0.72, 1.25), yl, -2.35, 1.22, 0);
    k.add(limb([[-2.35, 1.85, -0.75], [-2.35, 1.85, 0.75]], 0.028, 2, 7), M.iron);
    for (const s of [-1, 1]) k.add(limb([[-2.35, 0.6, s * 0.75], [-2.36, 1.2, s * 0.76], [-2.35, 1.85, s * 0.75]], 0.028, 4, 7), M.iron);
    k.add(rbox(0.75, 0.95, 0.92, 0.07), M.yellow, -0.75, 1.25, 0);
    for (const z of [-0.36, 0.36]) k.add(lathe([[0, 0], [0.62, 0], [0.66, 0.03], [0.66, 0.09], [0.6, 0.12], [0.2, 0.13], [0.16, 0.18], [0, 0.18]], 30), M.yellow, -0.05, 1.3, z, z < 0 ? -Math.PI / 2 : Math.PI / 2);
    k.add(new THREE.CylinderGeometry(0.63, 0.63, 0.74, 30).rotateX(Math.PI / 2), M.yellow, -0.05, 1.3, 0);
    k.add(rbox(1.25, 0.85, 0.85, 0.1), M.yellow, 1.15, 1.2, 0);
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) k.add(rbox(0.07, 0.5, 0.03, 0.01), M.black, 0.78 + i * 0.1, 1.22, s * 0.43);
    k.add(limb([[1.35, 1.6, 0.2], [1.36, 1.95, 0.2], [1.42, 2.12, 0.2], [1.58, 2.2, 0.2]], 0.045, 10, 8), M.rust);
    k.add(limb([[0.05, 1.85, 0], [0.08, 2.35, 0], [0.35, 2.75, 0], [0.95, 2.85, 0], [1.5, 2.65, 0]], (t, a) => 0.17 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)), 0.75), 22, 16, false), yl);
    k.add(rbox(3, 0.1, 0.12, 0.02), M.iron, 0.2, 0.62, -0.4);
    k.add(rbox(3, 0.1, 0.12, 0.02), M.iron, 0.2, 0.62, 0.4);
    k.add(limb([[1.7, 0.62, 0], [2.3, 0.6, 0], [2.7, 0.5, 0]], 0.045, 5, 7), M.iron);
    k.add(limb([[2.45, 0.55, 0], [2.45, 0.05, 0]], 0.03, 2, 6), M.iron);
    for (const s of [-1, 1]) {
      k.add(new THREE.TorusGeometry(0.27, 0.115, 12, 26), M.rubber, 0.25, 0.4, s * 0.68);
      k.add(lathe([[0, 0], [0.21, 0], [0.22, 0.05], [0.12, 0.07], [0.08, 0.11], [0, 0.12]], 18), M.rust, 0.25, 0.4, s * 0.68 - 0.02, s * Math.PI / 2);
      k.add(limb([[-0.25, 0.66, s * 0.68], [-0.1, 0.86, s * 0.68], [0.25, 0.92, s * 0.68], [0.6, 0.86, s * 0.68], [0.75, 0.66, s * 0.68]], (t, a) => 0.03 + 0.11 * Math.abs(Math.sin(a)), 14, 10), M.yellow);
    }
    for (const s of [-1, 1]) {
      k.add(limb([[-1.7, 1.18, s * 0.13], [-2.3, 1.42, s * 0.16], [-2.75, 1.5 + s * 0.12, s * 0.2]], (t) => 0.085 - t * 0.03, 12, 10), M.stripe);
      k.add(limb([[-2.72, 1.49 + s * 0.12, s * 0.2], [-2.88, 1.52 + s * 0.12, s * 0.2], [-2.96, 1.68 + s * 0.12, s * 0.21], [-3, 1.84 + s * 0.12, s * 0.23], [-2.9, 1.95 + s * 0.12, s * 0.24]], (t) => 0.075 * (1 - t * 0.75), 14, 10), cGreen);
      k.add(blob(0.03), M.brass, -2.87, 1.97 + s * 0.12, s * 0.24);
    }
    k.at();
    S.box(-0.2, -0.8, 2.15, 0.75, 0, false);
    const mulch = std({ ...surface((x, y) => {
      const v = fbm(2, x + fbm(1, x, y) * 60, y + fbm(0, x, y) * 60), c = fbm(1, x, y);
      return [34 + v * 78 + c * 24, 13 + v * 26 + c * 6, 11 + v * 18, v];
    }), bumpScale: 3 });
    k.add(blob(1.75, 0.95, 1.4, 0.2, 2.6, 34), mulch, 3.3, -0.05, -1);
    for (let i = 0; i < 420; i++) {
      const a = R(0, 6.28), r = Math.sqrt(rng()) * 2.6, h = Math.max(0.03, 0.85 * (1 - (r / 1.7) ** 2));
      k.add(new THREE.TetrahedronGeometry(R(0.04, 0.09)), i % 5 ? mulch : M.pale, 3.3 + Math.cos(a) * r, h, -1 + Math.sin(a) * r * 0.8, R(-0.6, 0.6), a, R(-0.6, 0.6), R(0.9, 1.9), 0.35, 0.7);
    }
    S.post(3.3, -1, 1.35, 0.5);
    k.add(limb([[3, 0.6, -0.35], [3.02, 0.9, -0.28], [3, 1.06, -0.2]], 0.045, 5, 8), cRed);
    k.add(blob(0.07, 0.1, 0.04, 0.1), cGreen, 3, 1.14, -0.17);
    {
      const x = -2.4, z = 2.2;
      for (const y of [0.04, 0.66]) k.add(lathe([[0, 0], [0.55, 0], [0.56, 0.03], [0.55, 0.07], [0, 0.07]], 28), M.pale, x, y, z);
      k.add(new THREE.CylinderGeometry(0.2, 0.2, 0.6, 16), M.wood, x, 0.36, z);
      k.add(limb(Array.from({ length: 24 }, (_, i) => [x + Math.cos(i * 0.9) * 0.23, 0.14 + i * 0.021, z + Math.sin(i * 0.9) * 0.23]), 0.024, 90, 5), M.rope);
      S.post(x, z, 0.52);
      W.spots.chipper = S.at(x, 0.76, z);
    }
    pole(k, -3.4, -3.4, 3.3, 0.07);
    S.post(-3.4, -3.4, 0.1);
    k.add(limb([[-3.4, 3.1, -3.4], [-3, 3.25, -3.1], [-2.6, 3.05, -2.8]], 0.022, 8, 6), M.iron);
    k.add(lathe([[0.03, 0.12], [0.06, 0.1], [0.2, 0], [0.19, -0.01], [0.04, 0.08]], 18), M.green, -2.6, 2.95, -2.8);
    k.add(blob(0.05), M.glow, -2.6, 2.95, -2.8);
    for (const x of [-1.7, 1.7]) {
      pole(k, x, -5, 3.6, 0.07);
      S.post(x, -5, 0.1);
    }
    k.add(log(0.05, 3.7), M.bark, -1.85, 3.5, -5, 0, 0, -Math.PI / 2);
    for (const [x, z, w, d] of [[-0.3, -2.1, 3.6, 1.1], [3.8, -2.7, 2.6, 1.4]]) drift(k, x, z, w, d, 0.26);
    k.done();
    S.light(-2.5, 2.6, -2.6, 16769712, 22, 14, 1);
    S.light(2.4, 1.6, 0.6, 16724032, 8, 9);
    neonAt(S, "Free mulch", 6487914, 0, 3, -4.9, 3.2);
  }
  {
    const S = place("snowmen"), kinds = [0, 1, 2, 3].map((v) => {
      const g = new THREE.Group(), k2 = new Kit(g), f = [1, 0.9, 1.12, 0.8][v];
      k2.add(blob(0.52, 0.46, 0.5, 0.13, 1.5, 24), M.snow, 0, 0.4, 0);
      k2.add(blob(0.38 * f, 0.36, 0.37 * f, 0.13, 1.7, 22), M.snow, R(-0.05, 0.05), 1, 0.02);
      const hx = R(-0.05, 0.05), hy = 1.48;
      k2.add(blob(0.26, 0.255, 0.26, 0.09, 1.8, 22), M.snow, hx, hy, 0.04);
      k2.add(blob(0.75, 0.12, 0.72, 0.2, 1.6), M.snow, 0, 0, 0);
      for (const s of [-1, 1]) {
        k2.add(blob(0.055, 0.06, 0.03, 0.05), M.black, hx + s * 0.095, hy + 0.05, 0.268);
        k2.add(blob(0.028, 0.03, 0.025, 0.3, 3, 8), M.coal, hx + s * 0.093, hy + 0.045, 0.29);
        const up = v === 1 ? 0.55 : R(-0.05, 0.4), el = [s * 0.62, 1.12 + up * 0.4, 0.1], ha = [s * 0.92, 1.15 + up, 0.18];
        k2.add(limb([[s * 0.3, 1.08, 0.02], el, ha], (t) => 0.024 - t * 0.012, 8, 6), M.bark);
        for (let i = 0; i < 4; i++) k2.add(limb([ha, [ha[0] + s * 0.08, ha[1] + (i - 1.2) * 0.05, ha[2] + 0.06], [ha[0] + s * 0.14, ha[1] + (i - 1.2) * 0.11, ha[2] + 0.13]], (t) => 9e-3 - t * 5e-3, 5, 5), M.bark);
      }
      k2.add(limb([[hx, hy, 0.27], [hx + 0.01, hy - 0.01, 0.38], [hx + 0.03, hy - 0.035, 0.52]], (t) => 0.036 * (1 - t) + 5e-3, 10, 9), M.carrot);
      for (let i = 0; i < 9; i++) {
        const a = (i / 8 - 0.5) * 1.5, y = -0.12 + Math.abs(a) * 0.05 * (v === 2 ? -1.4 : 1);
        k2.add(G.cone, i % 2 ? M.teeth : M.coal, hx + Math.sin(a) * 0.17, hy + y, 0.04 + Math.cos(a) * 0.235, i % 2 ? Math.PI : 0, 0, R(-0.2, 0.2), 0.014, 0.055, 0.012);
      }
      for (let i = 0; i < 3; i++) k2.add(blob(0.03, 0.03, 0.02, 0.3, 3, 8), M.coal, 0, 0.88 + i * 0.13, 0.37 * f + 0.01 - Math.abs(i - 1) * 0.02);
      const sc2 = [cRed, cGreen, cGrey, cRed][v];
      k2.add(limb(Array.from({ length: 12 }, (_, i) => {
        const a = i / 11 * 6.4 + 0.6;
        return [Math.cos(a) * 0.25, 1.26 + 0.02 * Math.sin(a * 2), 0.03 + Math.sin(a) * 0.25];
      }), (t, a) => 0.045 + 0.022 * Math.abs(Math.sin(a)) + 6e-3 * Math.sin(t * 60), 40, 8), sc2);
      k2.add(sheet((u, q) => [0.1 + (u - 0.5) * 0.15 + Math.sin(q * 5) * 0.02, 1.25 - (1 - q) * 0.52, 0.3 + Math.sin(q * 3) * 0.08 + 8e-3 * Math.sin(u * 20)], 8, 12, 0.5), sc2);
      if (v === 0 || v === 3) {
        k2.at(hx, hy + 0.2, 0.02, -0.12, 0, R(-0.2, 0.2));
        k2.add(lathe([[0, 0.34], [0.15, 0.34], [0.165, 0.32], [0.15, 0.17], [0.155, 0.02], [0.28, 0], [0.29, -0.02], [0.15, -0.015], [0, -0.01]], 24), cGrey, 0, 0, 0);
        k2.add(lathe([[0.157, 0.025], [0.163, 0.05], [0.158, 0.09]], 24), cRed);
        k2.add(pillow(0.28, 0.28, 0.06, 8), M.snow, 0, 0.34, 0);
        k2.at();
      } else if (v === 1) {
        k2.at(hx, hy + 0.12, 0);
        k2.add(limb([[0, 0, 0], [0.02, 0.16, -0.03], [0.14, 0.24, -0.05], [0.28, 0.12, -0.05]], (t) => 0.215 * Math.pow(1 - t, 0.8) + 0.012, 16, 14), cRed);
        k2.add(limb(Array.from({ length: 13 }, (_, i) => {
          const a = i / 12 * 6.283;
          return [Math.cos(a) * 0.22, 0.03, Math.sin(a) * 0.22];
        }), (t) => 0.04 + 0.012 * Math.sin(t * 90), 40, 7), M.snow);
        k2.at();
      } else for (let i = 0; i < 7; i++) k2.add(limb([[hx + (i - 3) * 0.03, hy + 0.22, 0], [hx + (i - 3) * 0.06, hy + 0.36, R(-0.05, 0.05)], [hx + (i - 3) * 0.1, hy + R(0.42, 0.55), R(-0.1, 0.1)]], (t) => 0.012 - t * 7e-3, 5, 5), M.bark);
      k2.done();
      return g;
    });
    [[-4.4, 1.8], [-3.6, -0.6], [-2.4, -3], [-0.4, -4.3], [2, -3.6], [3.6, -1.7], [4.6, 0.8], [3.3, 3.1], [-2.9, 3.9]].forEach(([a, b], i) => {
      const [x, z] = S.w(a, b), g = kinds[i % 4].clone();
      g.position.set(x, S.y, z);
      g.scale.setScalar(R(0.9, 1.18));
      g.rotation.y = R(0, 6);
      scene.add(g);
      W.snowmen.push({ g, x, z });
      S.post(a, b, 0.5, 0.3);
    });
    const { k } = S;
    for (const [x, y, z, r] of [[0, 0, 0, 0.1], [0.05, 0.4, -0.02, -0.2]]) {
      k.at(x, y, z, 0, r);
      planks(k, M.pale, x, y + 0.02, z + 0.27, 0.6, 0.36, { ry: r, vert: false, bw: 0.12 });
      planks(k, M.pale, x, y + 0.02, z - 0.27, 0.6, 0.36, { ry: r, vert: false, bw: 0.12 });
      planks(k, M.pale, x + 0.29, y + 0.02, z, 0.54, 0.36, { ry: r + 1.57, vert: false, bw: 0.12 });
      planks(k, M.pale, x - 0.29, y + 0.02, z, 0.54, 0.36, { ry: r + 1.57, vert: false, bw: 0.12 });
      k.at(x, y + 0.385, z, 0, r).add(rbox(0.64, 0.03, 0.6, 0.01, 0.01), M.pale);
    }
    k.at();
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * 6.28, r = R(0.55, 0.8), h = R(0.07, 0.2);
      k.add(lathe([[0, 0], [0.04, 0], [0.034, h * 0.8], [0.03, h], [0, h - 0.01]], 10), M.teeth, Math.cos(a) * r, 0.02, Math.sin(a) * r);
      k.add(blob(0.012, 0.03, 0.012, 0), M.glow, Math.cos(a) * r, h + 0.05, Math.sin(a) * r);
    }
    drift(k, 0, 0, 2.2, 2.2, 0.1);
    k.done();
    S.post(0, 0, 0.45);
    W.spots.snowmen = S.at(0.05, 0.82, -0.02);
    S.light(0, 1.1, 0.9, 16753994, 10, 9, 2);
    S.light(-1, 2.6, -2, 8369407, 16, 13);
  }
  {
    let reindeer2 = function(x, y, z, ry2, s) {
      k.at(x, y, z, 0, ry2, 0, s);
      k.add(limb([[0, 1.02, -0.62], [0, 1.06, -0.45], [0, 1, 0], [0, 1.05, 0.38], [0, 1.1, 0.56]], (t, a) => (0.1 + 0.2 * Math.pow(Math.sin(Math.PI * clamp(t * 0.92 + 0.06, 0, 1)), 0.7)) * (1 - 0.22 * Math.abs(Math.sin(a * 1)) * (t > 0.35 && t < 0.6 ? 1 : 0.2)) + (t > 0.35 && t < 0.85 ? 0.012 * Math.sin(t * 75) : 0), 44, 16), cHide);
      k.add(limb([[0, 1.12, 0.46], [0, 1.32, 0.66], [0, 1.56, 0.78], [0, 1.68, 0.86]], (t, a) => 0.16 - t * 0.075 + 0.014 * Math.sin(a * 7 + t * 9), 14, 14), cHide);
      k.add(limb([[0, 1.73, 0.8], [0, 1.72, 0.94], [0, 1.64, 1.1], [0, 1.58, 1.24]], (t) => 0.1 - 0.045 * t + 0.02 * Math.sin(t * 3.1), 14, 14), cHide);
      k.add(blob(0.1, 0.13, 0.05, 0.3, 3), M.cream, 0, 1.28, 0.78, 0.5);
      for (const [lx, lz, back] of [[-0.13, 0.42, 0], [0.13, 0.36, 0], [-0.13, -0.46, 1], [0.13, -0.54, 1]]) {
        k.add(limb([[lx, 0.98, lz], [lx * 1.1, 0.56, lz + (back ? 0.1 : -0.02)], [lx * 1.05, 0.46, lz + (back ? 0.02 : 0)], [lx, 0.12, lz - 0.02], [lx, 0.02, lz + 0.03]], (t) => 0.085 * Math.pow(1 - t, 1.2) + 0.028 + 0.012 * Math.exp(-(((t - 0.5) / 0.07) ** 2)), 18, 9), cHide);
        k.add(blob(0.05, 0.05, 0.07, 0.1), M.coal, lx, 0.04, lz + 0.03);
      }
      for (const q of [-1, 1]) {
        k.add(limb([[q * 0.08, 1.8, 0.78], [q * 0.2, 1.86, 0.72], [q * 0.27, 1.84, 0.68]], (t, a) => 0.02 + 0.03 * Math.sin(t * 3.1), 8, 8), cHide);
        k.add(blob(0.022, 0.024, 0.02, 0), M.black, q * 0.078, 1.72, 0.95);
        const an = (p, r) => k.add(limb(p, (t) => r * (1 - t * 0.75), 12, 7), M.bone);
        an([[q * 0.05, 1.8, 0.8], [q * 0.2, 2, 0.62], [q * 0.42, 2.25, 0.52], [q * 0.4, 2.55, 0.68], [q * 0.26, 2.7, 0.86]], 0.027);
        an([[q * 0.2, 2, 0.62], [q * 0.24, 2.05, 0.85], [q * 0.18, 2.16, 1]], 0.018);
        an([[q * 0.42, 2.25, 0.52], [q * 0.56, 2.38, 0.42], [q * 0.6, 2.56, 0.46]], 0.017);
        an([[q * 0.43, 2.4, 0.56], [q * 0.56, 2.56, 0.66], [q * 0.52, 2.7, 0.78]], 0.015);
      }
      k.add(new THREE.TorusGeometry(0.17, 0.024, 7, 26), M.red, 0, 1.24, 0.6, 1, 0, 0, 1, 1.12, 1.5);
      for (let i = 0; i < 6; i++) {
        const a = i / 5 * 3.6 + 2.9;
        k.add(G.sph, M.brass, Math.cos(a) * 0.185, 1.24 + Math.sin(a) * 0.12, 0.6 - Math.sin(a) * 0.17, 0, 0, 0, 0.026);
      }
      k.add(blob(0.05, 0.09, 0.05, 0.2), M.cream, 0, 1.05, -0.66, -0.4);
      k.at();
    };
    var reindeer = reindeer2;
    const S = place("pen"), { k } = S, sx = 3.1, sz = -2.7;
    planks(k, M.wood, sx, 0, sz - 1.5, 4.2, 2.1, { bw: 0.24, ragged: 0.15 });
    planks(k, M.wood, sx + 2.1, 0, sz, 3, 2.3, { ry: Math.PI / 2, bw: 0.24, ragged: 0.15 });
    planks(k, M.wood, sx - 2.1, 0, sz - 0.7, 1.6, 2.2, { ry: Math.PI / 2, bw: 0.24, ragged: 0.2 });
    S.box(sx, sz - 1.5, 2.15, 0.12);
    S.box(sx + 2.1, sz, 0.12, 1.55);
    S.box(sx - 2.1, sz - 0.7, 0.12, 0.85);
    for (const x of [-2.1, 2.1]) for (const z of [-1.5, 1.5]) {
      pole(k, sx + x, sz + z, 2.5, 0.09);
      S.post(sx + x, sz + z, 0.12);
    }
    for (const z of [-1.5, 1.5]) k.add(log(0.08, 4.9), M.bark, sx - 2.45, 2.42, sz + z, 0, 0, -Math.PI / 2);
    gable(k, sx, 2.45, sz, 5, 3.9, 0.95, 0.22, 0.18, 0.4);
    icicles(k, sx - 2.3, sx + 2.3, 2.36, sz + 1.97, 0.5);
    k.add(blob(1.7, 0.16, 1.1, 0.3, 3, 20), M.cloth(8020536), sx, 0, sz - 0.1);
    const rx = sx + 0.55, rz = sz - 0.45, ry = -0.5;
    reindeer2(rx, 0.08, rz, ry, 1.02);
    S.post(rx, rz, 0.55, 0.3);
    {
      const h = 1 * 1.02, nx = rx + Math.sin(ry) * 1.29 * h, nz = rz + Math.cos(ry) * 1.29 * h;
      W.nose = put(G.sph, new THREE.MeshBasicMaterial({ color: 16719888 }), nx, 0.08 + 1.585 * h, nz, 0.052, 0.048, 0.045, S.g);
      S.light(nx - 0.2, 1.5, nz + 0.5, 16722456, 13, 13);
      glow(...S.at(nx, 1.7, nz), 16722456, 0.8, 0);
    }
    k.at(sx - 0.6, 0, sz + 2.3);
    for (const z of [-0.2, 0.2]) k.add(rbox(1.7, 0.3, 0.04, 0.012, 0.01), M.wood, 0, 0.52, z, z > 0 ? 0.25 : -0.25, 0, 0);
    k.add(rbox(1.66, 0.04, 0.34, 0.012), M.wood, 0, 0.4, 0);
    for (const x of [-0.7, 0.7]) for (const s of [-1, 1]) k.add(limb([[x, 0.72, s * 0.05], [x, 0.36, -s * 0.13], [x, 0, -s * 0.24]], 0.035, 4, 7), M.bark);
    k.add(blob(0.75, 0.09, 0.16, 0.35, 5, 18), M.cloth(9072704), 0, 0.56, 0);
    k.at();
    S.box(sx - 0.6, sz + 2.3, 0.85, 0.26, 0, false);
    W.spots.pen = S.at(sx - 0.6, 0.63, sz + 2.3);
    const rail = [[-1.6, -4.9], [-3.9, -4], [-5.4, -1.8], null, [-5.2, 1.6], [-3.6, 3.9], null, [2, 4.6], [4.6, 3], [5.6, 0.4]];
    rail.forEach((a, i) => {
      if (!a) return;
      pole(k, a[0], a[1], 1.35, 0.085);
      S.post(a[0], a[1], 0.12);
      const b = rail[i + 1];
      if (!b) return;
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), r = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
      for (const y of [0.45, 0.85, 1.2]) if (rng() > 0.18) k.at(a[0], y + R(-0.04, 0.04), a[1], 0, r).add(log(0.05, L + 0.25, 0.14), M.bark, -0.12, 0, 0, 0, 0, -Math.PI / 2 + R(-0.03, 0.03));
      else k.at(a[0], y, a[1], 0, r).add(log(0.05, L * 0.55, 0.14), M.bark, 0, 0, 0, 0, 0, -Math.PI / 2 - 0.4);
      k.at();
      S.box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, L / 2, 0.08, r, false);
    });
    k.at(-2.2, 0.02, 0.4, 0, 0.7);
    for (let i = 0; i < 7; i++) for (const s of [-1, 1]) k.add(limb([[0, 0.05, i * 0.13], [s * 0.2, 0.3 - i * 0.012, i * 0.13], [s * 0.26, 0.12, i * 0.13 + 0.03], [s * 0.18, 0, i * 0.13 + 0.05]], 0.013, 10, 5), M.bone);
    k.add(limb([[0, 0.06, -0.3], [0.02, 0.07, 0.4], [0, 0.04, 1.2]], (t) => 0.026 + 0.01 * Math.sin(t * 70), 30, 7), M.bone);
    k.add(limb([[0.05, 0.1, 1.3], [0.08, 0.12, 1.5], [0.1, 0.06, 1.72]], (t) => 0.085 - t * 0.045, 8, 9), M.bone);
    for (const s of [-1, 1]) {
      k.add(limb([[0.06, 0.16, 1.34], [s * 0.3, 0.3, 1.2], [s * 0.45, 0.6, 1.3], [s * 0.35, 0.72, 1.5]], (t) => 0.022 - t * 0.014, 12, 6), M.bone);
      k.add(blob(0.022, 0.022, 0.02, 0), M.black, 0.08 + s * 0.05, 0.16, 1.46);
    }
    k.at();
    for (const [x, z, w, d] of [[sx, sz - 2.2, 4.6, 1.4], [sx + 2.7, sz, 1.4, 3.4]]) drift(k, x, z, w, d, 0.34);
    k.done();
    S.light(-2, 2.2, 1, 6476031, 8, 11);
  }
  {
    const S = site(TRUCK.x, TRUCK.z), { k, g } = S;
    W.truck = g;
    W.truckY = S.y;
    const loft = (secs, n = 28, a0 = 0, a1 = 6.2832) => sheet((u, v) => {
      const t = u * (secs.length - 1), i = Math.min(secs.length - 2, t | 0), f = t - i, A = secs[i], B = secs[i + 1], q = A.map((x, j) => lerp(x, B[j], f)), a = lerp(a0, a1, v), c = Math.cos(a), s = Math.sin(a), p = 2 / q[4];
      return [Math.sign(c) * Math.pow(Math.abs(c), p) * q[1] + (q[5] || 0), (q[2] + q[3]) / 2 + Math.sign(s) * Math.pow(Math.abs(s), p) * (q[3] - q[2]) / 2, q[0]];
    }, (secs.length - 1) * 4, n, 3), body = std({ map: M.teal.map, bumpMap: M.teal.bumpMap, bumpScale: 1.2, metalness: 0.35, roughness: 0.42, side: THREE.DoubleSide });
    k.add(loft([[1, 0.8, 0.55, 1.2, 5], [1.5, 0.78, 0.55, 1.22, 4.5], [2.1, 0.73, 0.55, 1.17, 4], [2.36, 0.7, 0.56, 1.09, 3.6], [2.42, 0.6, 0.62, 1, 3.2], [2.42, 0.05, 0.8, 0.85, 3]]), body);
    k.add(limb([[0, 1.2, 1.05], [0, 1.235, 1.6], [0, 1.18, 2.1], [0, 1.06, 2.4]], 0.018, 10, 6), M.chrome);
    for (const s of [-1, 1]) {
      const x = s * 0.86;
      k.add(loft([[0.98, 0.1, 0.45, 0.72, 2.4, x], [1.2, 0.15, 0.48, 0.98, 2.6, x], [1.65, 0.17, 0.72, 1.08, 2.6, x], [2.1, 0.16, 0.62, 1.03, 2.6, x], [2.42, 0.13, 0.55, 0.9, 2.4, x], [2.52, 0.04, 0.68, 0.76, 2, x]]), body);
      k.add(loft([[-2.3, 0.06, 0.6, 0.78, 2, x], [-2.1, 0.13, 0.55, 0.98, 2.6, x], [-1.65, 0.16, 0.74, 1.06, 2.6, x], [-1.2, 0.14, 0.52, 0.98, 2.6, x], [-0.95, 0.05, 0.5, 0.74, 2, x]]), body);
      k.add(sheet((u, v) => {
        const z = -0.42 + u * 1.5, b = Math.sin(v * 2.9 + 0.1) * 0.055;
        return [s * (0.86 + b), 0.52 + v * 0.7, z];
      }, 10, 10, 2), body);
      k.add(limb([[s * 0.93, 1.1, 0], [s * 0.96, 1.1, -0.06], [s * 0.93, 1.1, -0.14]], 0.013, 6, 6), M.chrome);
      k.add(rbox(0.22, 0.05, 1.75, 0.02), M.iron, s * 0.92, 0.45, 0.2);
      for (const [z0, z1, lean, r] of [[1, 0.72, 0.05, 0.036], [-0.42, -0.36, 0.05, 0.05]]) k.add(limb([[s * 0.84, 1.18, z0], [s * 0.81, 1.5, lerp(z0, z1, 0.6)], [s * 0.76, 1.8, z1]], r, 8, 8), body);
      k.add(limb([[s * 0.88, 1.23, 0.95], [s * 0.88, 1.24, 0.2], [s * 0.87, 1.23, -0.4]], 0.022, 6, 7), body);
      k.add(limb([[s * 0.9, 1.3, 0.8], [s * 1.02, 1.36, 0.85], [s * 1.05, 1.42, 0.86]], 0.011, 6, 5), M.chrome);
      k.add(blob(0.075, 0.09, 0.025, 0), M.chrome, s * 1.06, 1.45, 0.85);
      for (const z of [-1.65, 1.65]) {
        k.add(new THREE.TorusGeometry(0.29, 0.12, 14, 30).rotateY(Math.PI / 2), M.rubber, s * 0.86, 0.41, z);
        k.add(lathe([[0, 0.09], [0.06, 0.085], [0.08, 0.05], [0.16, 0.04], [0.2, 0.07], [0.215, 0.06], [0.215, 0], [0, 0]], 24), M.cream, s * 0.87, 0.41, z, 0, 0, -s * Math.PI / 2);
        k.add(lathe([[0, 0.05], [0.05, 0.04], [0.075, 0]], 16), M.chrome, s * 0.95, 0.41, z, 0, 0, -s * Math.PI / 2);
      }
      k.add(sheet((u, v) => [s * (0.8 + 0.035 * Math.sin(v * 3.1)), 0.62 + v * 0.62, -2.42 + u * 1.92], 8, 6, 2), body);
      k.add(limb([[s * 0.82, 1.25, -2.44], [s * 0.82, 1.26, -1.4], [s * 0.82, 1.25, -0.5]], 0.034, 6, 8), body);
    }
    k.add(sheet((u, v) => {
      const a = (u - 0.5) * 2, b = (v - 0.5) * 2, e2 = Math.max(Math.abs(a) ** 5, Math.abs(b) ** 5);
      return [a * 0.83, 1.9 - 0.09 * a * a - 0.05 * b * b - 0.09 * e2, 0.18 - b * 0.68];
    }, 16, 16, 2), body);
    k.add(sheet((u, v) => {
      const a = (u - 0.5) * 2, b = (v - 0.5) * 2, e2 = Math.pow(Math.max(0, 1 - Math.abs(a) ** 7), 0.4) * Math.pow(Math.max(0, 1 - Math.abs(b) ** 7), 0.4);
      return [a * 0.8, 1.86 - 0.08 * a * a + e2 * 0.13 * (1 + 0.3 * wob(a * 3, b * 3)), 0.18 - b * 0.66];
    }, 18, 16), M.snow);
    k.add(limb([[-0.77, 1.8, 0.74], [0, 1.86, 0.8], [0.77, 1.8, 0.74]], 0.035, 8, 8), body);
    k.add(limb([[-0.77, 1.8, -0.36], [0, 1.84, -0.4], [0.77, 1.8, -0.36]], 0.04, 8, 8), body);
    k.add(sheet((u, v) => [(u - 0.5) * 1.66, 0.6 + v * 0.75, -0.44], 6, 4, 2), body);
    k.add(sheet((u, v) => [(u - 0.5) * lerp(1.66, 1.52, v), 1.2 + v * 0.62, 1.02 - v * 0.27 + 0.05 * Math.cos((u - 0.5) * 3)], 10, 4), M.glassD);
    k.add(sheet((u, v) => [(0.5 - u) * 1.5, 1.32 + v * 0.46, -0.41 + v * 0.04], 6, 3), M.glassD);
    k.add(rbox(1.5, 0.2, 0.52, 0.07), cGrey, 0, 0.92, -0.08);
    k.add(rbox(1.5, 0.52, 0.16, 0.07), cGrey, 0, 1.16, -0.33, -0.12);
    k.add(loft([[0.62, 0.8, 1, 1.16, 3], [0.75, 0.82, 0.98, 1.25, 3], [0.98, 0.82, 1, 1.24, 3], [1.05, 0.8, 1.05, 1.2, 3]]), M.black);
    k.add(new THREE.TorusGeometry(0.185, 0.016, 8, 30), M.black, 0.38, 1.28, 0.55, -0.5);
    for (let i = 0; i < 3; i++) k.add(limb([[0.38, 1.27, 0.57], [0.38 + Math.cos(i * 2.09 + 0.5) * 0.18, 1.28 + Math.sin(i * 2.09 + 0.5) * 0.16, 0.55 + Math.sin(i * 2.09 + 0.5) * 0.09]], 0.012, 3, 6), M.chrome);
    k.add(limb([[0.38, 1.26, 0.58], [0.38, 1.1, 0.85]], 0.028, 3, 7), M.black);
    for (const s of [0, 1]) {
      k.add(limb([[0.02, 1.76, 0.7], [0.02 + s * 0.05, 1.62, 0.69], [0.02 + s * 0.07, 1.54, 0.69]], 4e-3, 4, 4), M.black);
      k.add(rbox(0.065, 0.065, 0.065, 0.016), M.cream, 0.02 + s * 0.07, 1.52 - s * 0.05, 0.69, 0.4, 0.5 + s, 0.3);
    }
    for (let i = 0; i < 6; i++) k.add(limb([[-0.5 + i * 0.012, 0.68 + i * 0.058, 2.425], [0, 0.68 + i * 0.058, 2.475], [0.5 - i * 0.012, 0.68 + i * 0.058, 2.425]], 0.014, 8, 6), M.chrome);
    for (const [z, q] of [[2.62, 1], [-2.62, -1]]) k.add(limb([[-1, 0.56, z - q * 0.22], [-0.86, 0.55, z - q * 0.04], [0, 0.55, z], [0.86, 0.55, z - q * 0.04], [1, 0.56, z - q * 0.22]], (t, a) => 0.045 + 0.05 * Math.abs(Math.cos(a)), 18, 10), M.chrome);
    W.headlamps = new THREE.MeshBasicMaterial({ color: 2763302 });
    W.tails = new THREE.MeshBasicMaterial({ color: 9047304 });
    for (const s of [-1, 1]) {
      k.add(lathe([[0, 0.02], [0.09, 0.015], [0.115, 0]], 22), W.headlamps, s * 0.86, 0.86, 2.47, Math.PI / 2);
      k.add(new THREE.TorusGeometry(0.118, 0.018, 8, 26), M.chrome, s * 0.86, 0.86, 2.47);
      k.add(lathe([[0, 0.03], [0.05, 0.02], [0.065, 0]], 16), W.tails, s * 0.88, 0.86, -2.3, -Math.PI / 2);
    }
    for (let i = 0; i < 8; i++) k.add(rbox(0.185, 0.03, 1.95, 0.01, 6e-3), M.wood, -0.67 + i * 0.19, 0.66, -1.45);
    k.add(sheet((u, v) => [(0.5 - u) * 1.62, 0.62 + v * 0.62, -2.45 - 0.02 * Math.sin(v * 3)], 6, 5, 2), body);
    k.add(limb([[-0.8, 1.25, -2.45], [0, 1.26, -2.46], [0.8, 1.25, -2.45]], 0.03, 4, 7), body);
    k.add(rbox(0.36, 0.17, 0.015, 6e-3), M.cream, 0, 0.78, -2.49);
    k.add(bundleGeo, stillMat, -0.35, 1.02, -0.62, -Math.PI / 2 - 0.05, 0, 0.08, 1.05);
    k.add(limb([[-0.8, 1.24, -1.3], [-0.35, 1.5, -1.32], [0.1, 1.05, -1.3]], 0.012, 8, 5), M.rope);
    k.add(pillow(1, 1.2, 0.12), M.snow, 0.3, 0.68, -1.5);
    k.add(pillow(1.2, 0.9, 0.05), M.snow, 0, 1.2, 1.62);
    k.done();
    Nav.addBox(TRUCK.x, TRUCK.z, 1, 2.6, 0, false);
    W.lights.push({ x: TRUCK.x, y: S.y + 1.2, z: TRUCK.z - 4.2, c: 16720916, i: 2.2, d: 8 });
    avoid(TRUCK.x, TRUCK.z, 4);
  }
  {
    const S = site(GX - 7.4, 50.6, 1.25), { k } = S;
    for (const [x, z, ry] of [[0, -0.95, 0], [-0.95, 0, 1.571], [0.95, 0, 1.571]]) planks(k, M.wood, x, 0, z, 1.95, 2.25, { ry, bw: 0.2 });
    planks(k, M.wood, 0, 0, 0.95, 1.95, 1.05, { bw: 0.2 });
    for (const x of [-0.93, 0.93]) k.add(rbox(0.13, 2.3, 0.13, 0.02, 0.01), M.wood, x, 1.15, 0.95);
    gable(k, 0, 2.2, 0, 2.6, 2.6, 0.8, 0.2, 0.05, 0.3);
    icicles(k, -1.1, 1.1, 2.15, 1.3, 0.35);
    k.add(rbox(2.1, 0.05, 0.42, 0.015, 0.01), M.pale, 0, 1.08, 1.05);
    k.add(new THREE.PlaneGeometry(1.8, 1.1), M.glow, 0, 1.6, -0.88);
    k.add(pillow(0.7, 0.3, 0.05), M.snow, 0.5, 1.1, 1.1);
    skeleton(k, -0.15, 0.95, 0.1, 0, {});
    drift(k, 0, 0, 3.2, 3.2, 0.3);
    k.done();
    S.box(0, 0, 1.05, 1.05);
    S.light(0, 1.8, 2, 16752720, 13, 13);
    strand(S.at(0.9, 2.6, 1.2), [GATE.x - 4.1, groundY(GATE.x, GATE.z) + 3.3, GATE.z], 0.5, 0.5);
    avoid(S.x, S.z, 2);
  }
  {
    const S = site(POND.x, POND.z), { k } = S, tex = canvasTex(512, 512, (g) => {
      const q = g.createRadialGradient(256, 256, 20, 256, 256, 256);
      q.addColorStop(0, "#0f2530");
      q.addColorStop(0.7, "#1f3e49");
      q.addColorStop(1, "#7f98a4");
      g.fillStyle = q;
      g.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 60; i++) {
        let x = 300 + R(-20, 20), y = 215 + R(-20, 20), a = R(0, 6.28);
        g.strokeStyle = `rgba(190,215,225,${R(0.15, 0.6)})`;
        g.lineWidth = R(0.6, 2.2);
        g.beginPath();
        g.moveTo(x, y);
        for (let j = 0; j < R(6, 26); j++) {
          a += R(-0.5, 0.5);
          x += Math.cos(a) * 11;
          y += Math.sin(a) * 11;
          g.lineTo(x, y);
        }
        g.stroke();
      }
      for (let i = 0; i < 90; i++) {
        g.fillStyle = `rgba(200,215,225,${R(0.03, 0.14)})`;
        g.beginPath();
        g.ellipse(R(0, 512), R(0, 512), R(8, 70), R(4, 22), R(0, 3), 0, 7);
        g.fill();
      }
      g.fillStyle = "#020507";
      g.beginPath();
      for (let i = 0; i < 14; i++) {
        const a = i / 14 * 6.283, r = 34 + i % 3 * 9;
        g.lineTo(300 + Math.cos(a) * r, 215 + Math.sin(a) * r);
      }
      g.fill();
    });
    const im = std({ map: tex, roughness: 0.13, metalness: 0.25 }), ice = new THREE.Mesh(new THREE.CircleGeometry(POND.r + 0.5, 48).rotateX(-Math.PI / 2), im);
    ice.position.y = 0.05;
    ice.receiveShadow = true;
    S.g.add(ice);
    const hx = (300 / 512 - 0.5) * 2 * 6.9, hz = (215 / 512 - 0.5) * 2 * 6.9;
    for (let i = 0; i < 11; i++) {
      const a = i / 11 * 6.28 + R(-0.2, 0.2);
      k.add(rbox(R(0.25, 0.5), 0.07, R(0.2, 0.4), 0.03, 0.05), M.ice, hx + Math.cos(a) * R(0.55, 0.8), 0.1, hz + Math.sin(a) * R(0.5, 0.75), R(-0.4, 0.4), a, R(-0.4, 0.4));
    }
    k.add(limb([[hx + 0.1, -0.2, hz], [hx + 0.05, 0.3, hz + 0.05], [hx - 0.04, 0.62, hz]], (t) => 0.05 + 0.012 * Math.sin(t * 40), 14, 9), cRed);
    k.add(blob(0.05, 0.075, 0.03, 0.1), M.skin, hx - 0.05, 0.7, hz);
    for (let i = 0; i < 4; i++) k.add(limb([[hx - 0.09 + i * 0.027, 0.75, hz], [hx - 0.1 + i * 0.035, 0.83, hz + 0.01], [hx - 0.1 + i * 0.04, 0.88, hz + 0.05]], 0.011, 5, 6), M.skin);
    S.post(hx, hz, 0.95, 0);
    for (let i = 0; i < 16; i++) {
      const a = R(0, 6.28), r = POND.r + R(0.2, 1), s = R(0.15, 0.55);
      if (laneD(S.x + Math.cos(a) * r, S.z + Math.sin(a) * r) < 1) continue;
      k.add(blob(s, s * 0.65, s * 0.9, 0.2, 1.5, 10), M.stone, Math.cos(a) * r, 0.08, Math.sin(a) * r, 0, R(0, 6));
      if (s > 0.35) S.post(Math.cos(a) * r, Math.sin(a) * r, s * 0.85, 0);
    }
    for (let i = 0; i < 130; i++) {
      const a = R(0, 6.28), c = Math.sin(a * 2 + 1) > 0 ? 1 : 0;
      if (!c) continue;
      const r = POND.r + R(-0.4, 0.4), x = Math.cos(a) * r, z = Math.sin(a) * r, h = R(0.5, 1.2), dx = R(-0.2, 0.2);
      k.add(limb([[x, 0, z], [x + dx * 0.3, h * 0.6, z], [x + dx, h, z + R(-0.1, 0.1)]], (t) => 9e-3 * (1.2 - t), 3, 3, false), M.pale);
      if (i % 4 === 0) k.add(blob(0.022, 0.085, 0.022, 0, 1, 7), M.dark, x + dx, h, z);
    }
    k.done();
    S.light(1.5, 2.2, -1, 3524863, 15, 13);
  }
  {
    const GELS = [16723870, 2213887, 3014510, 16747039, 9129471];
    let n = 0;
    const bez = new Kit(new THREE.Group());
    bez.add(lathe([[0.03, -0.1], [0.12, -0.07], [0.16, 0.06], [0.17, 0.09], [0.15, 0.09], [0.14, 0.05], [0, 0.045]], 18), M.iron, 0, 0.24, 0, 0.95);
    for (const s of [-1, 1]) bez.add(limb([[s * 0.05, 0, 0], [s * 0.18, 0.08, 0], [s * 0.18, 0.25, 0]], 0.014, 6, 6), M.iron);
    bez.add(limb([[0, 0.02, 0], [0, 0, -0.2], [0.1, -0.03, -0.6]], 0.01, 5, 5), M.black);
    bez.done(false);
    const lens = new THREE.CircleGeometry(0.14, 18);
    const flood = (id, s, side) => {
      const p = along(id, s, side * (LANES[id].w + 0.25));
      if (inClearing(p.x, p.z, 0.6) || W.avoid.some((a) => Math.hypot(a[0] - p.x, a[1] - p.z) < 0.9)) return;
      const c = GELS[n++ % 5], y = groundY(p.x, p.z), dx = side * -p.tz, dz = side * p.tx, g = bez.parent.clone();
      g.position.set(p.x, y, p.z);
      g.rotation.y = Math.atan2(dx, dz) + R(-0.4, 0.4);
      const d = glow(p.x + dx * 0.3, y + 0.42, p.z + dz * 0.3, c, 1.1, 5.5), f = new THREE.Mesh(lens, d);
      f.position.set(0, 0.29, 0.055);
      f.rotation.x = -0.62;
      g.add(f);
      scene.add(g);
      W.cull.push({ o: g, x: p.x, z: p.z, r: 40 });
      W.lights.push({ x: p.x - dx * 0.35, y: y + 0.95, z: p.z - dz * 0.35, c, i: 9.5, d: 11 });
    };
    for (const L of Object.values(LANES)) {
      if (L.id === "road") continue;
      let i = L.pts.length % 2;
      for (let s = 4.5; s < L.len - 2; s += R(7.5, 11.5)) flood(L.id, s, i++ % 2 ? 1 : -1);
    }
    const AR = [];
    for (const [id, list] of [["main", [9, 11.4, 13.6, 29.5, 31.6]], ["north", [5.5, 7.8, 24]], ["west", [4.5, 6.6, 19.5]], ["east", [7, 9.2, 20, 22.4]], ["long", [16, 18.2]], ["brook", [12]], ["low", [10, 12.2]], ["cross", [15]], ["pondw", [14]], ["gully", [13]]]) for (const s of list) AR.push([id, s]);
    const ag = keepUV(limb([[1, -0.25, 0], [1, 0.45, 0], [0.93, 0.72, 0], [0.62, 0.95, 0], [0, 1.04, 0], [-0.62, 0.95, 0], [-0.93, 0.72, 0], [-1, 0.45, 0], [-1, -0.25, 0]], (t, a) => 0.042 * (1 + 0.05 * Math.sin(a * 3)), 56, 10));
    {
      const u = ag.attributes.uv;
      for (let i = 0; i < u.count; i++) u.setX(i, u.getX(i) * 3.4);
    }
    const arch = new THREE.InstancedMesh(ag, M.stripe, AR.length);
    AR.forEach(([id, s], i) => {
      const p = along(id, s), w = p.w + 0.12, h = R(2.3, 2.6), rz = R(-0.05, 0.05), ry = p.yaw + R(-0.1, 0.1), cx = Math.cos(ry), sx = Math.sin(ry), yl = groundY(p.x + cx * w, p.z - sx * w), yr = groundY(p.x - cx * w, p.z + sx * w), y = Math.min(yl, yr);
      arch.setMatrixAt(i, m4.compose(v3.set(p.x, y, p.z), qt.setFromEuler(e.set(R(-0.05, 0.05), ry, rz, "YXZ")), sc.set(w, h, 1.7)));
      for (const q of [-1, 1]) {
        Nav.addCircle(p.x + cx * w * q, p.z - sx * w * q, 0.1);
        avoid(p.x + cx * w * q, p.z - sx * w * q, 0.7);
      }
      for (let j = 1; j < 14; j++) {
        const a = j / 14 * Math.PI, u = Math.cos(a) * w * 0.93, hh = Math.pow(Math.sin(a), 0.62) * h * 0.985;
        bulbPts.push([p.x + cx * u, y + hh + u * rz, p.z - sx * u]);
      }
    });
    e.order = "XYZ";
    arch.castShadow = arch.receiveShadow = true;
    arch.computeBoundingSphere();
    scene.add(arch);
    const cg = keepUV(limb([[0, -0.2, 0], [0, 0.6, 0], [0, 1.2, 0], [0.05, 1.42, 0], [0.22, 1.56, 0], [0.4, 1.45, 0], [0.45, 1.24, 0]], (t, a) => (0.056 + 3e-3 * Math.sin(a * 2)) * (t > 0.985 ? 0.7 : 1), 40, 10));
    {
      const u = cg.attributes.uv;
      for (let i = 0; i < u.count; i++) u.setX(i, u.getX(i) * 2.6);
    }
    const CN = [];
    for (const id of ["back", "ridge", "brook", "fall", "dip", "yard", "low", "long", "cross", "gully", "pondw", "notch", "link"]) {
      let i = 0;
      for (let s = 2.5; s < LANES[id].len; s += R(4.5, 8), i++) {
        const sd = i % 2 ? 1 : -1, p = along(id, s, sd * (LANES[id].w + 0.1));
        if (inClearing(p.x, p.z, -0.5) || W.avoid.some((a) => Math.hypot(a[0] - p.x, a[1] - p.z) < 1.2)) continue;
        CN.push([p.x, p.z, p.yaw + (sd > 0 ? 0 : Math.PI) + Math.PI + R(-0.4, 0.4)]);
      }
    }
    const cane = new THREE.InstancedMesh(cg, M.stripe, CN.length);
    CN.forEach(([x, z, r], i) => {
      cane.setMatrixAt(i, m4.compose(v3.set(x, groundY(x, z), z), qt.setFromEuler(e.set(R(-0.16, 0.16), r, R(-0.16, 0.16))), sc.setScalar(R(0.85, 1.15))));
      Nav.addCircle(x, z, 0.07);
      avoid(x, z, 0.5);
    });
    cane.castShadow = true;
    cane.computeBoundingSphere();
    scene.add(cane);
    FALLEN.forEach((f, i) => {
      const g = new THREE.Group(), K = forest.kinds[[0, 3, 1, 0, 3][i]], w = 2.3, dx = Math.cos(f.ry), dz = -Math.sin(f.ry), y0 = groundY(f.x + dx * 2.6, f.z + dz * 2.6), y1 = groundY(f.x - dx * 2.6, f.z - dz * 2.6);
      g.position.set(f.x + dx * 2.6, Math.max(y0, groundY(f.x, f.z) - 0.2) + 0.5, f.z + dz * 2.6);
      g.rotation.set(0, f.ry, Math.PI / 2 + Math.atan2(y0 - y1, 5.2) - 0.05, "YXZ");
      const t = new THREE.Mesh(K.geo[0], treeMat);
      t.scale.set(0.95, 1.02, 0.95);
      t.castShadow = true;
      g.add(t);
      scene.add(g);
      W.cull.push({ o: g, x: f.x, z: f.z, r: 46 });
      Nav.addBox(f.x, f.z, w, 0.45, f.ry, false);
      avoid(f.x, f.z, 1.6);
      glow(f.x, groundY(f.x, f.z) + 0.6, f.z, 16747039, 0.9, 0);
      const r = blob(0.34, 0.4, 0.34, 0.5, 2.5, 12);
      put(r, M.bark, 0, -0.25, 0, 1, 1, 1, g);
    });
    const elfKinds = [0, 1].map((v) => {
      const g = new THREE.Group(), k = new Kit(g), T = [cGreen, cRed][v], H = [cRed, cGreen][v];
      k.add(log(0.33, 0.46, 0.12), M.bark, 0, -0.12, 0);
      k.add(new THREE.CylinderGeometry(0.29, 0.29, 0.03, 18), M.pale, 0, 0.34, 0);
      k.add(pillow(0.62, 0.6, 0.07), M.snow, 0, 0.33, -0.02);
      k.add(limb([[0, 0.5, 0], [0, 0.7, 0], [0, 0.95, 0], [0, 1.06, 0]], (t, a) => (0.225 - 0.13 * Math.pow(t, 0.8)) * (1 + 0.09 * Math.sin(a * 8) * (1 - t)), 14, 28), T);
      k.add(new THREE.TorusGeometry(0.165, 0.022, 7, 26).rotateX(Math.PI / 2), M.black, 0, 0.74, 0);
      k.add(rbox(0.07, 0.06, 0.02, 0.01), M.brass, 0, 0.74, 0.178);
      for (let i = 0; i < 9; i++) {
        const a = i / 9 * 6.283;
        k.add(limb([[Math.cos(a) * 0.06, 1.05, Math.sin(a) * 0.06], [Math.cos(a) * 0.15, 1.02, Math.sin(a) * 0.15], [Math.cos(a) * 0.21, 0.96, Math.sin(a) * 0.21]], (t, b) => 0.045 * (1 - t) + 6e-3, 6, 7), H);
      }
      for (const s of [-1, 1]) {
        k.add(limb([[s * 0.1, 0.97, 0], [s * 0.27, 0.8, 0.07], [s * 0.2, 0.67, 0.2]], (t) => 0.05 - t * 0.012, 12, 9), T);
        k.add(blob(0.042, 0.036, 0.05, 0.1), M.skin, s * 0.17, 0.65, 0.23);
        k.add(limb([[s * 0.09, 0.52, 0.05], [s * 0.14, 0.45, 0.24], [s * 0.13, 0.24, 0.32]], (t) => 0.06 - t * 0.018, 12, 9), M.stripe);
        k.add(limb([[s * 0.13, 0.25, 0.29], [s * 0.13, 0.19, 0.38], [s * 0.14, 0.2, 0.5], [s * 0.14, 0.3, 0.56], [s * 0.14, 0.34, 0.5]], (t) => 0.058 * (1 - t * 0.8), 14, 9), T);
      }
      k.done();
      const h = new THREE.Group();
      h.position.y = 1.2;
      h.name = "head";
      g.add(h);
      const q = new Kit(h);
      {
        const s = new THREE.SphereGeometry(1, 28, 20), p = s.attributes.position;
        for (let i = 0; i < p.count; i++) {
          let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
          if (z > 0) {
            z += 0.12 * Math.exp(-((Math.abs(x) - 0.52) ** 2 * 14 + (y + 0.18) ** 2 * 16));
            z -= 0.2 * Math.exp(-((Math.abs(x) - 0.36) ** 2 * 26 + (y - 0.2) ** 2 * 26));
            z -= 0.12 * Math.exp(-(x * x * 5 + (y + 0.47) ** 2 * 60));
          }
          if (y < -0.4) x *= 1 + (y + 0.4) * 0.55;
          p.setXYZ(i, x, y, z);
        }
        s.computeVertexNormals();
        q.add(s, M.skin, 0, 0, 0, 0, 0, 0, 0.175, 0.185, 0.17);
      }
      q.add(limb([[0, 0.02, 0.15], [0, 0, 0.2], [0, 0.015, 0.245]], (t) => 0.022 + 0.012 * Math.sin(t * 2.6), 8, 9), M.skin);
      for (const s of [-1, 1]) {
        q.add(blob(0.038, 0.04, 0.026, 0), M.cream, s * 0.066, 0.045, 0.135);
        q.add(blob(0.016, 0.019, 0.01, 0), M.black, s * 0.06, 0.04, 0.16);
        q.add(limb([[s * 0.03, 0.095, 0.155], [s * 0.075, 0.118, 0.148], [s * 0.12, 0.095, 0.12]], 9e-3, 8, 6), M.dark);
        q.add(limb([[s * 0.15, 0, 0.01], [s * 0.24, 0.035, -0.02], [s * 0.34, 0.12, -0.05]], (t, a) => (0.042 * (1 - t) + 5e-3) * (0.55 + 0.6 * Math.abs(Math.sin(a))), 10, 9), M.skin);
      }
      q.add(limb([[0, 0.09, -0.01], [0, 0.24, -0.04], [0.04, 0.38, -0.1], [0.16, 0.42, -0.16], [0.26, 0.32, -0.18]], (t) => 0.178 * Math.pow(1 - t, 0.75) + 0.012, 20, 16), H);
      q.add(limb(Array.from({ length: 13 }, (_, i) => {
        const a = i / 12 * 6.283;
        return [Math.cos(a) * 0.178, 0.105 + 0.012 * Math.sin(a * 5), Math.sin(a) * 0.174 - 5e-3];
      }), (t) => 0.03 + 6e-3 * Math.sin(t * 80), 44, 7), T);
      q.add(blob(0.034), M.brass, 0.27, 0.29, -0.18);
      q.add(blob(0.082, 0.036, 0.03, 0), M.black, 0, -0.082, 0.128);
      for (let i = 0; i < 8; i++) q.add(rbox(0.015, 0.018, 0.01, 4e-3), M.teeth, (i - 3.5) * 0.016, -0.063, 0.156 - Math.abs(i - 3.5) * 3e-3);
      q.done();
      const j = new THREE.Group();
      j.name = "jaw";
      j.position.y = -0.088;
      h.add(j);
      const qj = new Kit(j);
      for (let i = 0; i < 8; i++) qj.add(rbox(0.015, 0.018, 0.01, 4e-3), M.teeth, (i - 3.5) * 0.016, -5e-3, 0.156 - Math.abs(i - 3.5) * 3e-3);
      qj.add(limb([[-0.075, 0, 0.13], [0, -0.024, 0.158], [0.075, 0, 0.13]], 0.013, 10, 7), M.skin);
      qj.done();
      return g;
    });
    ELVES.forEach(({ x, z, ry }, i) => {
      const g = elfKinds[i % 2].clone(), y = groundY(x, z);
      g.position.set(x, y, z);
      g.rotation.y = ry;
      scene.add(g);
      Nav.addCircle(x, z, 0.4, false, 0);
      avoid(x, z, 1.3);
      W.cull.push({ o: g, x, z, r: 34 });
      const L = { x: x + Math.sin(ry) * 0.7, y: y + 1.5, z: z + Math.cos(ry) * 0.7, c: i % 2 ? 16726622 : 4063100, i: 5, d: 8 };
      W.lights.push(L);
      W.elves.push({ g, h: g.getObjectByName("head"), jaw: g.getObjectByName("jaw"), x, y, z, ry, L, on: 0, cool: 0 });
    });
    const nutKinds = [M.red, M.blue].map((C) => {
      const g = new THREE.Group(), k = new Kit(g);
      k.add(lathe([[0, 0], [0.44, 0], [0.46, 0.04], [0.42, 0.1], [0.4, 0.2], [0.42, 0.24], [0, 0.24]], 24), M.green);
      for (const s of [-1, 1]) {
        k.add(lathe([[0, 0], [0.115, 0], [0.125, 0.05], [0.1, 0.12], [0.095, 0.4], [0.125, 0.56], [0.13, 0.6], [0.1, 0.62], [0, 0.62]], 18), M.black, s * 0.145, 0.24, 0);
        k.add(blob(0.1, 0.06, 0.16, 0.03), M.black, s * 0.145, 0.29, 0.1);
        k.add(lathe([[0.09, 0], [0.115, 0.14], [0.13, 0.3], [0, 0.34]], 18), M.cream, s * 0.145, 0.86, 0);
        k.add(lathe([[0, 0], [0.06, 0.01], [0.07, 0.1], [0.062, 0.14], [0.075, 0.2], [0.085, 0.42], [0.075, 0.58], [0.03, 0.68], [0, 0.69]], 16), C, s * 0.37, 1.12, 0, 0, 0, s * 0.05);
        k.add(blob(0.068, 0.08, 0.075, 0.08), M.cream, s * 0.38, 1.07, 0.01);
        k.add(lathe([[0.15, 0], [0.16, 0.02], [0.1, 0.08], [0.04, 0.1], [0, 0.1]], 18), M.brass, s * 0.33, 1.77, 0);
        for (let i = 0; i < 12; i++) {
          const a = i / 12 * 6.28;
          k.add(limb([[s * 0.33 + Math.cos(a) * 0.14, 1.78, Math.sin(a) * 0.14], [s * 0.33 + Math.cos(a) * 0.155, 1.68, Math.sin(a) * 0.155]], 0.012, 2, 5), M.brass);
        }
      }
      k.add(lathe([[0, 0], [0.3, 0], [0.29, 0.06], [0.23, 0.16], [0.235, 0.3], [0.27, 0.5], [0.25, 0.68], [0.12, 0.76], [0, 0.77]], 28), C, 0, 1.12, 0, 0, 0, 0, 1, 1, 0.84);
      k.add(new THREE.TorusGeometry(0.238, 0.028, 8, 30).rotateX(Math.PI / 2), M.black, 0, 1.29, 0, 0, 0, 0, 1, 1, 0.84);
      k.add(rbox(0.1, 0.09, 0.03, 0.012), M.brass, 0, 1.29, 0.215);
      for (const y of [1.42, 1.54, 1.66]) {
        for (const s of [-1, 1]) k.add(blob(0.022, 0.022, 0.014, 0), M.brass, s * 0.1, y, 0.212);
        k.add(limb([[-0.1, y, 0.215], [0, y + 0.014, 0.235], [0.1, y, 0.215]], 8e-3, 6, 5), M.brass);
      }
      k.done();
      const h = new THREE.Group();
      h.position.y = 2.08;
      h.name = "head";
      g.add(h);
      const q = new Kit(h);
      q.add(lathe([[0, -0.2], [0.13, -0.2], [0.19, -0.12], [0.2, 0.05], [0.195, 0.2], [0, 0.22]], 26), M.skin, 0, 0, 0, 0, 0, 0, 1, 1, 0.95);
      q.add(lathe([[0.235, 0.17], [0.24, 0.2], [0.205, 0.22], [0.2, 0.5], [0.225, 0.62], [0.22, 0.66], [0, 0.68]], 26), M.black);
      q.add(lathe([[0.206, 0.225], [0.214, 0.25], [0.205, 0.29]], 26), M.brass);
      q.add(limb([[-0.17, 0.19, 0.14], [0, 0.165, 0.29], [0.17, 0.19, 0.14]], (t, a) => 0.012 + 0.022 * Math.abs(Math.cos(a)), 14, 8), M.black);
      q.add(blob(0.055, 0.075, 0.018, 0.1), M.brass, 0, 0.4, 0.205);
      q.add(limb([[0, 0.62, 0.1], [0.02, 0.8, 0.08], [0.09, 0.93, 0], [0.14, 0.88, -0.08]], (t, a) => 0.05 * Math.sin(0.5 + t * 2.4) * (1 + 0.2 * Math.sin(a * 5 + t * 20)), 18, 10), cRed);
      for (const s of [-1, 1]) {
        q.add(blob(0.04, 0.042, 0.024, 0), M.cream, s * 0.075, 0.07, 0.17);
        q.add(blob(0.017, 0.022, 0.01, 0), M.black, s * 0.072, 0.066, 0.193);
        q.add(limb([[s * 0.025, 0.115, 0.185], [s * 0.08, 0.14, 0.18], [s * 0.13, 0.11, 0.15]], 0.013, 8, 6), M.dark);
        q.add(limb([[s * 0.01, -0.035, 0.2], [s * 0.07, -0.05, 0.205], [s * 0.135, -0.03, 0.175], [s * 0.16, 0, 0.15]], (t) => 0.022 * (1 - t) + 5e-3, 10, 8), M.cream);
        for (let i = 0; i < 7; i++) q.add(limb([[s * 0.17, 0.12 - i * 0.012, 0.06 - i * 0.03], [s * 0.225, 0, 0.05 - i * 0.03], [s * 0.2, -0.15 - R(0, 0.06), 0.05 - i * 0.03]], (t) => 0.024 - t * 0.012, 8, 6), M.cream);
      }
      q.add(limb([[0, 0.06, 0.18], [0, 0, 0.235], [0, -0.03, 0.2]], (t) => 0.02 + t * 0.012, 8, 8), M.skin);
      q.add(rbox(0.17, 0.05, 0.03, 0.01), M.black, 0, -0.095, 0.178);
      for (let i = 0; i < 6; i++) q.add(rbox(0.021, 0.034, 0.014, 4e-3), M.teeth, (i - 2.5) * 0.024, -0.08, 0.196);
      q.done();
      const j = new THREE.Group();
      j.name = "jaw";
      j.position.y = -0.2;
      h.add(j);
      const qj = new Kit(j);
      qj.add(rbox(0.17, 0.09, 0.07, 0.02), M.skin, 0, 0.055, 0.165);
      for (let i = 0; i < 6; i++) qj.add(rbox(0.021, 0.03, 0.014, 4e-3), M.teeth, (i - 2.5) * 0.024, 0.1, 0.194);
      for (let i = 0; i < 13; i++) qj.add(limb([[(i - 6) * 0.02, 0.03, 0.19 - Math.abs(i - 6) * 7e-3], [(i - 6) * 0.023, -0.1, 0.23], [(i - 6) * 0.014, -0.22 - R(0, 0.09), 0.21]], (t) => 0.021 - t * 0.013, 8, 6), M.cream);
      qj.done();
      return g;
    });
    NUTS.forEach(({ x, z, ry }, i) => {
      const g = nutKinds[i % 2].clone(), y = groundY(x, z);
      g.position.set(x, y - 0.03, z);
      g.rotation.set(R(-0.03, 0.03), ry, R(-0.04, 0.04), "YXZ");
      scene.add(g);
      Nav.addCircle(x, z, 0.42, false, 0.3);
      avoid(x, z, 1.4);
      W.cull.push({ o: g, x, z, r: 42 });
      if (i % 2) W.lights.push({ x: x + Math.sin(ry) * 1.3, y: y + 0.6, z: z + Math.cos(ry) * 1.3, c: 16752704, i: 8, d: 7 });
      W.nuts.push({ g, h: g.getObjectByName("head"), jaw: g.getObjectByName("jaw"), x, z, ry, t: 0 });
    });
  }
  bulbs(bulbPts, 0.03);
  const wg = new THREE.BufferGeometry();
  wg.setAttribute("position", new THREE.Float32BufferAttribute(wirePts, 3));
  scene.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 658446 })));
  const stumps = [], rocks = [];
  {
    let plant2 = function(x, z, gap, wall) {
      if (edge(x, z).d < 1.5 || laneD(x, z) < (wall ? 0.4 : 0.65) || inClearing(x, z, -0.7) || W.avoid.some((a2) => Math.hypot(a2[0] - x, a2[1] - z) < a2[2]) || Nav.wallD(x, z) < (wall ? 0.75 : 1.2) || !free(x, z, gap)) return;
      mark(x, z);
      const roll = rng();
      if (!wall && roll < 0.035) return stumps.push([x, z]);
      if (!wall && roll < 0.06) {
        {
          const s = R(0.3, 0.75);
          rocks.push([x, z, s]);
          Nav.addCircle(x, z, s * 0.85, false, s > 0.7 ? 0.5 : 0);
        }
        return;
      }
      const a = wob(x * 0.06 + 40, z * 0.06), b = wob(x * 0.09, z * 0.09 + 70), kind = rng() < 0.32 ? rng() * 5 | 0 : a > 0.22 ? 3 : a < -0.28 ? 2 : b > 0.05 ? 0 : b > -0.35 ? 1 : 4, runt = !wall && rng() < 0.09, tall = clamp(1.02 + b * 0.22 + R(-0.2, 0.3) + (rng() < 0.08 ? 0.35 : 0), 0.72, 1.7), h = runt ? R(0.34, 0.6) : tall, w = runt ? h * R(0.9, 1.35) : clamp(R(0.78, 1.26) + (tall - 1) * 0.25, 0.72, 1.45), sp2 = SPECIES[kind];
      let lx = 0, lz = 0, lean = 0;
      const f = laneD(x, z);
      if (f < 1.7) {
        lx = -(laneD(x + 0.6, z) - laneD(x - 0.6, z));
        lz = -(laneD(x, z + 0.6) - laneD(x, z - 0.6));
        const l = Math.hypot(lx, lz) || 1;
        lx /= l;
        lz /= l;
        lean = R(0.03, 0.17);
      }
      forest.add({ x, y: groundY(x, z) - 0.06, z, kind, w, h, lx, lz, lean });
      Nav.addCircle(x, z, runt ? 0.26 : 0.4, true, runt ? 0.2 : clamp(sp2.r * w * 0.62, 0.55, 1.15));
    };
    var plant = plant2;
    const cells = /* @__PURE__ */ new Map(), key = (x, z) => Math.floor(x / 3) * 1e3 + Math.floor(z / 3), free = (x, z, d) => {
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of cells.get(key(x + i * 3, z + j * 3)) || []) if (Math.hypot(o[0] - x, o[1] - z) < d) return false;
      return true;
    }, mark = (x, z) => {
      const k2 = key(x, z);
      if (!cells.has(k2)) cells.set(k2, []);
      cells.get(k2).push([x, z]);
    };
    for (const L of Object.values(LANES)) for (const q of [-1, 1]) for (let s = R(0, 1); s < L.len; s += R(1.7, 2.6)) {
      const p = along(L.id, s, q * (L.w * 1.08 + R(0.5, 1)));
      plant2(p.x, p.z, 1.85, true);
    }
    for (let i = 0; i < 3e4; i++) {
      const x = R(-62, 62), z = R(-62, 62);
      plant2(x, z, 2.05 + 0.5 * wob(x * 0.1 + 9, z * 0.1), false);
    }
    for (let i = 0, n = 0; i < 9e3 && n < (low ? 520 : 900); i++) {
      const x = R(-95, 95), z = R(-95, 95), d = edge(x, z).d;
      if (d > -1.6 || d < -34 || z > 50 && Math.abs(x - GX) < 5 || !free(x, z, 2.4)) continue;
      mark(x, z);
      n++;
      const h = R(1.05, 2);
      forest.add({ x, y: groundY(x, z) - 0.1, z, kind: rng() * 4 | 0, w: h * R(0.75, 1.05), h, lean: 0 });
    }
    forest.build();
    W.trees = forest.list.length;
    const k = [0, 1, 2].map(() => []);
    rocks.forEach((r, i) => {
      k[i % 3].push(r);
    });
    for (let i = 0; i < 240; i++) {
      const x = R(-60, 60), z = R(-58, 58), f = laneD(x, z);
      if (f > 0.15 && f < 1.2 && !inClearing(x, z)) k[i % 3].push([x, z, R(0.08, 0.22)]);
    }
    k.forEach((a) => {
      const im = new THREE.InstancedMesh(blob(1, 0.72, 0.9, 0.24, 1.5, 14), M.stone, a.length);
      a.forEach(([x, z, s], i) => im.setMatrixAt(i, m4.compose(v3.set(x, groundY(x, z) + s * 0.12, z), qt.setFromEuler(e.set(R(-0.3, 0.3), R(0, 6), R(-0.3, 0.3))), sc.set(s * R(0.8, 1.3), s * R(0.7, 1.2), s))));
      im.castShadow = im.receiveShadow = true;
      im.computeBoundingSphere();
      scene.add(im);
    });
    const sg2 = log(0.17, 0.62, 0.16), cap = new THREE.CylinderGeometry(0.15, 0.15, 0.02, 14), si = new THREE.InstancedMesh(sg2, M.bark, stumps.length), ci = new THREE.InstancedMesh(cap, M.pale, stumps.length);
    stumps.forEach(([x, z], i) => {
      const h = R(0.7, 1.25), y = groundY(x, z) - 0.3;
      qt.setFromEuler(e.set(R(-0.08, 0.08), R(0, 6), R(-0.08, 0.08)));
      si.setMatrixAt(i, m4.compose(v3.set(x, y, z), qt, sc.set(1, h, 1)));
      ci.setMatrixAt(i, m4.compose(v3.set(x, y + 0.62 * h, z), qt, sc.set(1, 1, 1)));
      Nav.addCircle(x, z, 0.18, false, 0);
    });
    for (const im of [si, ci]) {
      im.castShadow = im.receiveShadow = true;
      im.computeBoundingSphere();
      scene.add(im);
    }
  }
  {
    const N = weak ? 512 : low ? 768 : 1536, c = document.createElement("canvas");
    c.width = c.height = N;
    const g = c.getContext("2d"), d = g.createImageData(N, N), k = 192 / N;
    for (let j = 0, i = 0; j < N; j++) for (let q = 0; q < N; q++, i += 4) {
      const x = q * k - 96, z = j * k - 96, f = laneD(x, z);
      let t = 1 - smooth(-1.1, 0.35, f);
      if (f > -1.2 && inClearing(x, z)) t = Math.max(t, inClearing(x, z, -1.1) ? 0.62 + 0.25 * wob(x * 0.35, z * 0.35) : 0.35);
      if (Math.hypot(x - POND.x, z - POND.z) < POND.r + 2) t *= 0.3;
      d.data[i] = t * 235;
      d.data[i + 1] = 0;
      d.data[i + 2] = 128 + 110 * wob(x * 0.16, z * 0.16);
      d.data[i + 3] = 255;
    }
    g.putImageData(d, 0, 0);
    g.globalCompositeOperation = "lighter";
    const s = document.createElement("canvas");
    s.width = s.height = 64;
    {
      const q = s.getContext("2d"), r = q.createRadialGradient(32, 32, 0, 32, 32, 32);
      r.addColorStop(0, "rgba(0,210,0,1)");
      r.addColorStop(0.45, "rgba(0,120,0,1)");
      r.addColorStop(1, "rgba(0,0,0,1)");
      q.fillStyle = r;
      q.fillRect(0, 0, 64, 64);
    }
    for (const t of [...forest.list, { x: BIG.x, z: BIG.z, w: 3, kind: 1 }]) {
      const r = SPECIES[t.kind].r * t.w * 1.25 / k;
      g.drawImage(s, (t.x + 96) / k - r, (t.z + 96) / k - r, r * 2, r * 2);
    }
    const mask = new THREE.CanvasTexture(c);
    mask.flipY = false;
    mask.anisotropy = 4;
    const mud = surface((x, y) => {
      const v = fbm(0, x, y) * 0.55 + fbm(2, x, y) * 0.45, n = fbm(2, x * 2.7, y * 0.8), ice = smooth(0.6, 0.75, fbm(1, x + 60, y));
      return [...mixc(mixc([24, 19, 16], [84, 72, 62], v * 0.7 + n * 0.3), [112, 124, 136], ice * 0.75), v];
    }, weak ? 256 : 512);
    const mat = std({ map: M.snow.map, bumpMap: M.snow.bumpMap, bumpScale: 3.2, roughness: 0.88 });
    mat.onBeforeCompile = (q) => {
      q.uniforms.mask = { value: mask };
      q.uniforms.mud = { value: mud.map };
      q.vertexShader = "varying vec3 vWP;\n" + q.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvWP=(modelMatrix*vec4(position,1.)).xyz;");
      q.fragmentShader = `vec3 LIN(vec3 c){return ${GLO.one ? "c*(c*(c*.305306+.682171)+.012523)" : "c"};}
uniform sampler2D mask,mud;varying vec3 vWP;float wet;
` + q.fragmentShader.replace("#include <map_fragment>", `vec4 mk=texture2D(mask,vWP.xz/192.+.5);vec3 sn1=LIN(texture2D(map,vWP.xz*.41).rgb),sn2=LIN(texture2D(map,vWP.zx*.093).rgb);vec3 md=LIN(texture2D(mud,vWP.xz*.33).rgb),m2=LIN(texture2D(mud,vWP.zx*.071+.3).rgb);
      float br=(md.r*2.2+m2.r*1.4);wet=smoothstep(.38,.72,mk.r+(.55-br*2.)*.42+(mk.b-.5)*.25);vec3 snow=sn1*(.62+sn2.g*.62);snow*=mix(vec3(1.),vec3(.78,.86,1.),mk.b*.6);float lit=smoothstep(.25,.95,mk.g+(.35-br)*.35);snow=mix(snow,vec3(.075,.05,.03)+md*.5,lit*.72);snow*=1.-mk.g*.38;
      diffuseColor.rgb=mix(snow,md*(.55+m2.g*1.5),wet);`).replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.36+md.r*.9,wet);");
    };
    const C = 32, V = new Float32Array(3);
    for (let cz = 0; cz < 8; cz++) for (let cx = 0; cx < 8; cx++) {
      const P = [], Nn = [], U = [], I = [], st = cx === 0 || cz === 0 || cx === 7 || cz === 7 ? 2 : 1, n = C / st;
      for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
        const gi = cx * C + i * st, gj = cz * C + j * st, x = gi * HS - 96, z = gj * HS - 96, h = (a, b) => heights[clamp(b, 0, HN - 1) * HN + clamp(a, 0, HN - 1)];
        P.push(x, h(gi, gj), z);
        const nx = h(gi - 1, gj) - h(gi + 1, gj), nz = h(gi, gj - 1) - h(gi, gj + 1), l = Math.hypot(nx, HS * 2, nz);
        Nn.push(nx / l, HS * 2 / l, nz / l);
        U.push(x * 0.41, z * 0.41);
      }
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const a = j * (n + 1) + i;
        I.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2);
      }
      const ge = new THREE.BufferGeometry();
      ge.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
      ge.setAttribute("normal", new THREE.Float32BufferAttribute(Nn, 3));
      ge.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2));
      ge.setIndex(I);
      const me = new THREE.Mesh(ge, mat);
      me.receiveShadow = true;
      me.castShadow = !low;
      scene.add(me);
      W.cull.push({ o: me, x: (cx + 0.5) * C * HS - 96, z: (cz + 0.5) * C * HS - 96, r: 78 });
    }
  }
  Nav.bake();
  {
    const known = new Set(W.cull.map((c) => c.o)), b = new THREE.Box3(), s = new THREE.Sphere();
    known.add(sky);
    known.add(W.star);
    known.add(W.truck);
    known.add(W.big);
    for (const o of scene.children) {
      if (known.has(o) || o.isInstancedMesh || !(o.isGroup || o.isMesh)) continue;
      b.setFromObject(o).getBoundingSphere(s);
      if (s.radius < 13) W.cull.push({ o, x: s.center.x, z: s.center.z, r: 42 + s.radius });
    }
    scene.traverse((o) => {
      if (o.isMesh && !o.isInstancedMesh && o.castShadow) {
        b.setFromObject(o);
        b.getBoundingSphere(s);
        if (s.radius < (low ? 0.42 : 0.27)) o.castShadow = false;
      }
    });
  }
  const SN = weak ? 1700 : low ? 4200 : 1e4, sp = new Float32Array(SN * 3);
  for (let i = 0; i < SN * 3; i++) sp[i] = Math.random() * 24;
  const sg = new THREE.BufferGeometry();
  sg.setAttribute("position", new THREE.BufferAttribute(sp, 3));
  const v4s = () => [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 1)), GLOW = `uniform vec4 lp[4];uniform vec4 lc[4];vec3 glow(vec3 p){vec3 s=vec3(0.);for(int i=0;i<4;i++){float q=length(p-lp[i].xyz)/lp[i].w;s+=lc[i].rgb*max(0.,1.-q)/(1.+q*q*14.);}return s;}`;
  W.snowU = { blow: { value: new THREE.Vector3() }, gust: { value: 0 }, lp: { value: v4s() }, lc: { value: v4s() }, t: { value: 0 }, cam: { value: new THREE.Vector3() }, torch: { value: 1 }, px: { value: 1 } };
  const snow = new THREE.Points(sg, new THREE.ShaderMaterial({
    uniforms: W.snowU,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `uniform float t,torch,px,gust;uniform vec3 cam,blow;varying vec3 a;${GLOW}void main(){vec3 p=position;float w=1.+gust*1.6;p.x+=sin(t*.6+position.y)*.7*w;p.z+=cos(t*.5+position.x)*.6*w;p.y+=sin(t*2.3+position.z*3.)*.35*gust-t*(1.1+fract(position.x)*.9);p+=blow;
      p=mod(p-cam+12.,24.)-12.+cam;vec4 v=viewMatrix*vec4(p,1.);float d=-v.z;float ang=length(v.xy)/max(d,.01);
      a=(vec3(.8,.88,1.)*(.4+gust*.25+torch*1.5*smoothstep(.62,.15,ang)/(1.+d*.22))+glow(p))*smoothstep(12.,7.5,length(v.xyz))*smoothstep(.15,.7,d);gl_Position=projectionMatrix*v;gl_PointSize=clamp(px*(.026+pow(fract(position.z),3.)*.034)/max(d,.35),1.2,px*.035);}`,
    fragmentShader: "varying vec3 a;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(a*smoothstep(.5,.1,r),1.);}"
  }));
  snow.frustumCulled = false;
  scene.add(snow);
  const DN = weak ? 260 : low ? 620 : 1300, dP = new Float32Array(DN * 3), dA = new Float32Array(DN * 2), dg = new THREE.BufferGeometry(), aP = new THREE.BufferAttribute(dP, 3), aA = new THREE.BufferAttribute(dA, 2);
  aP.usage = aA.usage = THREE.DynamicDrawUsage;
  dg.setAttribute("position", aP);
  dg.setAttribute("look", aA);
  const drift2 = new THREE.Points(dg, new THREE.ShaderMaterial({
    uniforms: W.snowU,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `uniform float torch,px;attribute vec2 look;varying vec3 a;varying float soft;${GLOW}void main(){vec4 v=viewMatrix*vec4(position,1.);float d=-v.z,ang=length(v.xy)/max(d,.01);soft=step(.3,look.x);
      a=(vec3(.62,.74,1.)*(.5+torch*1.5*smoothstep(.66,.12,ang)/(1.+d*.12))+glow(position)*1.6)*look.y*mix(1.,.13,soft)*smoothstep(.2,mix(.8,2.4,soft),d);gl_Position=projectionMatrix*v;gl_PointSize=clamp(px*look.x/max(d,.3),1.,px*.7);if(look.y<.004)gl_Position=vec4(2.,2.,2.,1.);}`,
    fragmentShader: "varying vec3 a;varying float soft;void main(){vec2 c=gl_PointCoord-.5;c.y*=1.+soft*.8;float r=length(c)*2.;float k=max(0.,1.-r);gl_FragColor=vec4(a*mix(min(1.,k*1.6),k*k*(3.-2.*k),soft),1.);}"
  }));
  drift2.frustumCulled = false;
  drift2.visible = false;
  scene.add(drift2);
  const bits = Array.from({ length: DN }, (_, i) => ({ t: 9, life: 1, x: 0, z: 0, h: 0, up: 0, k: 1, veil: i % 6 === 0, s: 0, ph: Math.random() * 6.28 }));
  W.spindrift = (dt, wx, wz, g, cx, cz) => {
    const l = Math.hypot(wx, wz) || 1, ux = wx / l, uz = wz / l;
    let live = 0;
    for (let i = 0; i < DN; i++) {
      const b = bits[i];
      b.t += dt / b.life;
      if (b.t >= 1) {
        dA[i * 2 + 1] = 0;
        if (Math.random() > g * dt * 2.6) continue;
        const a = Math.random() * 6.283, r = 1 + Math.sqrt(Math.random()) * 11, back = Math.random() * 7;
        b.x = cx + Math.cos(a) * r - ux * back;
        b.z = cz + Math.sin(a) * r - uz * back;
        b.t = 0;
        b.life = 0.9 + Math.random() * 1.5;
        b.h = 0.02 + Math.random() * 0.12;
        b.up = (b.veil ? 0.25 : 0.35) + Math.random() ** 2 * 1.5;
        b.k = 0.55 + Math.random() * 0.6;
        b.s = b.veil ? 0.9 + Math.random() * 1.3 : 0.02 + Math.random() ** 2 * 0.045;
        if (packed(b.x, b.z) && Math.random() < 0.35) {
          b.t = 9;
          continue;
        }
      }
      live++;
      const q = b.t, sw = Math.sin(q * 9 + b.ph) * 0.9;
      b.x += (wx * b.k - uz * sw) * dt;
      b.z += (wz * b.k + ux * sw) * dt;
      b.h = Math.max(0.03, b.h + (b.up * (1 - q * 1.5) + Math.sin(q * 14 + b.ph) * 0.4) * dt);
      dP[i * 3] = b.x;
      dP[i * 3 + 1] = groundY(b.x, b.z) + b.h + (b.veil ? b.s * 0.22 : 0);
      dP[i * 3 + 2] = b.z;
      dA[i * 2] = b.s * (b.veil ? 0.7 + q * 0.7 : 1);
      dA[i * 2 + 1] = Math.min(1, q * 7) * Math.min(1, (1 - q) * 2.4) * (0.45 + g * 0.55);
    }
    drift2.visible = live > 0;
    aP.needsUpdate = aA.needsUpdate = true;
  };
  const PR = 420, fpMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, map: canvasTex(32, 64, (g) => {
    const q = (x, y, a, b) => {
      g.fillStyle = "rgba(16,24,38,.9)";
      g.beginPath();
      g.ellipse(x, y, a, b, 0, 0, 7);
      g.fill();
    };
    q(16, 20, 10, 17);
    q(16, 50, 8, 10);
  }) });
  const fp = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), fpMat, PR);
  fp.frustumCulled = false;
  fp.count = 0;
  scene.add(fp);
  let fi = 0;
  const pale = new THREE.InstancedMesh(fp.geometry, new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, map: canvasTex(32, 64, (g) => {
    const q = (x, y, a, b) => {
      g.fillStyle = "#e8f0ff";
      g.beginPath();
      g.ellipse(x, y, a, b, 0, 0, 7);
      g.fill();
    };
    q(16, 20, 9, 16);
    q(16, 50, 7, 9);
    g.globalCompositeOperation = "destination-out";
    for (let i = 0; i < 26; i++) q(Math.random() * 32, Math.random() * 64, 1.5 + Math.random() * 2, 1 + Math.random());
  }) }), 60);
  pale.frustumCulled = false;
  pale.count = 0;
  scene.add(pale);
  let pi = 0;
  W.palePrint = (x, z, yaw, size) => {
    const s = slopeAt(x, z);
    v3.set(-s.x, 1, -s.z).normalize();
    q2.setFromUnitVectors(UP, v3);
    e.set(0, yaw, 0, "XYZ");
    qt.setFromEuler(e).premultiply(q2);
    pale.setMatrixAt(pi % 60, m4.compose(v3.set(x, groundY(x, z) + 0.035, z), qt, sc.set(0.17 * size, 1, 0.38 * size)));
    pi++;
    pale.count = Math.min(60, pi);
    pale.instanceMatrix.needsUpdate = true;
  };
  W.print = (x, z, yaw, size) => {
    const s = slopeAt(x, z);
    v3.set(-s.x, 1, -s.z).normalize();
    q2.setFromUnitVectors(UP, v3);
    e.set(0, yaw, 0, "XYZ");
    qt.setFromEuler(e).premultiply(q2);
    fp.setMatrixAt(fi, m4.compose(v3.set(x, groundY(x, z) + 0.03, z), qt, sc.set(0.16 * size, 1, 0.36 * size)));
    fi = (fi + 1) % PR;
    fp.count = Math.min(PR, Math.max(fp.count, fi));
    if (fi === 0) fp.count = PR;
    fp.instanceMatrix.needsUpdate = true;
  };
  W.clearPrints = () => {
    fi = 0;
    fp.count = 0;
    pi = 0;
    pale.count = 0;
  };
  return W;
}
