// Materials and shapes: everything the farm is made of is grown here from noise, curves and lathes.

/* ---------- older graphics ---------- */
// Phones before iOS 15 only have WebGL 1. There, three.js can give a photo-like texture correct colour or smooth
// shrinking, but not both, so the shaders do the colour step themselves. ldr covers chips with no HDR targets.
const GLO = { one: false, ldr: false };
function oldGraphics(renderer) {
  const C = THREE.ShaderChunk, lin = v => `#ifndef LINEAR_MAP\n${v}=${v}*(${v}*(${v}*.305306+.682171)+.012523);\n#endif\n`;
  GLO.one = !renderer.capabilities.isWebGL2;
  if (GLO.one) {
    C.map_fragment = C.map_fragment.replace('vec4 sampledDiffuseColor = texture2D( map, vMapUv );', m => m + '\n' + lin('sampledDiffuseColor.rgb'));
    C.emissivemap_fragment = C.emissivemap_fragment.replace('vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );', m => m + '\n' + lin('emissiveColor.rgb'));
  }
  // Can this device draw into a half-float picture?
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }), gl = renderer.getContext();
  renderer.setRenderTarget(rt); GLO.ldr = gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE || (GLO.one && !gl.getExtension('OES_texture_half_float_linear')); renderer.setRenderTarget(null); rt.dispose(); while (gl.getError()) { /* clear it */ }
  if (GLO.ldr) C.fog_fragment += '\n#ifndef NO_PACK\ngl_FragColor.rgb=sqrt(clamp(gl_FragColor.rgb*.25,0.,1.));\n#endif';
}
// Phones look up four shadow samples per pixel and blend them, in place of the seventeen or more used on computers
function lightShadows(renderer) {
  const C = THREE.ShaderChunk, a = 'shadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );';
  if (!C.shadowmap_pars_fragment.includes(a)) return; renderer.shadowMap.type = THREE.BasicShadowMap;
  C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.replace(a, `vec2 sq=shadowCoord.xy*shadowMapSize-.5,sf=fract(sq),st=1./shadowMapSize,sb=(floor(sq)+.5)*st;
    shadow=mix(mix(texture2DCompare(shadowMap,sb,shadowCoord.z),texture2DCompare(shadowMap,sb+vec2(st.x,0.),shadowCoord.z),sf.x),mix(texture2DCompare(shadowMap,sb+vec2(0.,st.y),shadowCoord.z),texture2DCompare(shadowMap,sb+st,shadowCoord.z),sf.x),sf.y);`);
}
const srgbMap = t => { if (!GLO.one) t.colorSpace = THREE.SRGBColorSpace; return t; };
// Safari has no canvas blur, so soften small pictures by hand
function soften(g, w, h, r) {
  const im = g.getImageData(0, 0, w, h), d = im.data, a = new Float32Array(w * h * 4), b = new Float32Array(w * h * 4);
  for (let i = 0; i < d.length; i += 4) { const k = d[i + 3] / 255; a[i] = d[i] * k; a[i + 1] = d[i + 1] * k; a[i + 2] = d[i + 2] * k; a[i + 3] = d[i + 3]; }
  const run = (s, o, dx, dy) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 4; c++) { let v = 0; for (let k = -r; k <= r; k++) { const u = x + dx * k, q = y + dy * k; if (u >= 0 && q >= 0 && u < w && q < h) v += s[(q * w + u) * 4 + c]; } o[(y * w + x) * 4 + c] = v / (r * 2 + 1); } };
  for (let n = 0; n < 2; n++) { run(a, b, 1, 0); run(b, a, 0, 1); }
  for (let i = 0; i < d.length; i += 4) { const k = a[i + 3] / 255 || 1; d[i] = a[i] / k; d[i + 1] = a[i + 1] / k; d[i + 2] = a[i + 2] / k; d[i + 3] = a[i + 3]; } g.putImageData(im, 0, 0);
}

/* ---------- textures ---------- */
function canvasTex(w, h, draw, srgb = true) {
  let c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const pw = THREE.MathUtils.ceilPowerOfTwo(w), ph = THREE.MathUtils.ceilPowerOfTwo(h);
  if (GLO.one && (pw !== w || ph !== h)) { const b = document.createElement('canvas'); b.width = pw; b.height = ph; b.getContext('2d').drawImage(c, 0, 0, pw, ph); c = b; } // WebGL 1 insists on powers of two
  const t = new THREE.CanvasTexture(c); if (srgb) srgbMap(t); t.anisotropy = 4; return t;
}
// Tiling fractal noise, computed once and reused by every texture. Values 0 to 1.
const FBM = [3, 8, 21].map(f0 => {
  const N = 256, a = new Float32Array(N * N); let mn = 9, mx = -9;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let v = 0, amp = 1, f = f0; for (let o = 0; o < 4; o++) { const u = x / N * f, w = y / N * f, i = u | 0, j = w | 0, p = u - i, q = w - j, s = p * p * (3 - 2 * p), t = q * q * (3 - 2 * q), h = (m, n) => hash2(m % f + o * 131 + f0 * 17, n % f); v += amp * lerp(lerp(h(i, j), h(i + 1, j), s), lerp(h(i, j + 1), h(i + 1, j + 1), s), t); amp *= 0.5; f *= 2; } a[y * N + x] = v; mn = Math.min(mn, v); mx = Math.max(mx, v); }
  for (let i = 0; i < a.length; i++) a[i] = (a[i] - mn) / (mx - mn); return a;
});
const fbm = (k, x, y) => FBM[k][((y | 0) & 255) * 256 + ((x | 0) & 255)];
// px(x, y) returns [r, g, b, height]; gives back a colour map and a matching bump map
function surface(px, size = 256) {
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = size; return c; }, a = mk(), b = mk(), ga = a.getContext('2d'), gb = b.getContext('2d'), ia = ga.createImageData(size, size), ib = gb.createImageData(size, size);
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i += 4) { const [r, g, bl, h] = px(x * 256 / size, y * 256 / size); ia.data[i] = r; ia.data[i + 1] = g; ia.data[i + 2] = bl; ib.data[i] = ib.data[i + 1] = ib.data[i + 2] = h * 255; ia.data[i + 3] = ib.data[i + 3] = 255; }
  ga.putImageData(ia, 0, 0); gb.putImageData(ib, 0, 0);
  const tx = c => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; }, map = srgbMap(tx(a)); return { map, bumpMap: tx(b) };
}
const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const hexc = h => [h >> 16 & 255, h >> 8 & 255, h & 255];
// Settled snow on anything that faces up, broken up by noise
function snowy(mat, amt = 1) {
  mat.onBeforeCompile = s => {
    s.vertexShader = 'varying float vUp;varying vec3 vWP;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 wq=vec4(transformed,1.);vec3 wn=normal;
      #ifdef USE_INSTANCING
      wq=instanceMatrix*wq;wn=mat3(instanceMatrix)*wn;
      #endif
      vWP=(modelMatrix*wq).xyz;vUp=normalize(mat3(modelMatrix)*wn).y;`);
    s.fragmentShader = `varying float vUp;varying vec3 vWP;float sh(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}float sn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(sh(i),sh(i+vec2(1,0)),f.x),mix(sh(i+vec2(0,1)),sh(i+1.),f.x),f.y);}\n` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float sw=vUp+(sn(vWP.xz*5.)+sn(vWP.xz*13.+vWP.y*7.)*.6-.8)*.42;sw=smoothstep(.62,.8,sw)*${amt.toFixed(2)};diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.56,.63,.72),sw);`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.9,sw);');
  };
  mat.customProgramCacheKey = () => 'snow' + amt; return mat;
}
function buildMaterials() {
  const std = (o = {}) => new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, ...o });
  const wood = (a, b) => surface((x, y) => { const w = fbm(0, x, y) * 14, g = fbm(2, x * 0.18, y * 1.6 + w), r = fbm(1, x * 0.3, y * 0.9 + w), k = Math.pow(Math.max(0, Math.sin((y + w * 2.2) * 0.42)), 6), v = clamp(g * 0.65 + r * 0.45 - k * 0.22, 0, 1), c = mixc(hexc(b), hexc(a), v); return [...c, clamp(v * 1.1 - 0.05, 0, 1)]; });
  // Paint that has been outdoors for years: chips down to grey wood, runs of grime
  const paint = (hex, under = 0x4d453c) => { const c = hexc(hex), u = hexc(under); return surface((x, y) => { const chip = smooth(0.63, 0.7, fbm(1, x, y) * 0.62 + fbm(2, x, y) * 0.42), gr = fbm(0, x + 90, y * 0.5) * 0.35 + fbm(2, x * 1.4, y * 0.12) * 0.28; const p = mixc(c, [18, 15, 13], gr), v = mixc(p, u.map(q => q * (0.6 + 0.6 * fbm(2, x * 0.2, y))), chip); return [...v, 0.72 - chip * 0.45 + 0.14 * fbm(2, x, y)]; }); };
  const M = {
    wood: snowy(std({ ...wood(0x6d5a47, 0x241a13), bumpScale: 2.2 })), dark: std({ ...wood(0x4a382a, 0x150e0a), bumpScale: 2.2 }), pale: std({ ...wood(0xa98a62, 0x5c4329), bumpScale: 1.5 }),
    bark: snowy(std({ ...surface((x, y) => { const f = fbm(1, x * 1.5 + fbm(0, x, y) * 18, y * 0.32), c = fbm(2, x * 1.2, y * 0.6), v = clamp(f * 0.85 + c * 0.35 - 0.15, 0, 1); return [...mixc([22, 17, 14], [104, 86, 70], v), v]; }), bumpScale: 5 })),
    snow: std({ ...surface((x, y) => { const v = fbm(0, x, y) * 0.5 + fbm(2, x, y) * 0.35, g = 168 + v * 46; return [g * 0.9, g * 0.96, g * 1.04, v]; }), bumpScale: 1.6, roughness: 0.82 }),
    metal: snowy(std({ ...surface((x, y) => { const v = fbm(1, x, y), s = fbm(2, x * 0.2, y * 2) * 0.3, r = smooth(0.62, 0.75, fbm(0, x + 40, y)); return [...mixc([88 + v * 40 + s * 30, 92 + v * 40 + s * 30, 96 + v * 42 + s * 30], [92, 50, 28], r * 0.8), 0.5 + v * 0.25 - r * 0.2]; }), metalness: 0.65, roughness: 0.5, bumpScale: 0.8 }), 0.8),
    rust: std({ ...surface((x, y) => { const v = fbm(1, x, y), c = fbm(2, x, y); return [...mixc([48, 24, 14], [146, 78, 38], v * 0.8 + c * 0.25), c]; }), metalness: 0.25, roughness: 0.85, bumpScale: 2.5 }),
    rubber: std({ color: 0x141416, roughness: 0.85 }), black: std({ color: 0x0c0c0d, roughness: 0.6 }), iron: std({ color: 0x26282b, metalness: 0.6, roughness: 0.55 }),
    brass: std({ color: 0xa67a2c, metalness: 0.85, roughness: 0.34 }), chrome: std({ color: 0xa6abb0, metalness: 0.9, roughness: 0.28 }),
    bone: std({ color: 0xa89c80, roughness: 0.75 }), coal: std({ color: 0x0d0e10, roughness: 0.55 }), glassD: new THREE.MeshStandardMaterial({ color: 0x0a1014, roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.16 }),
    cloth: hex => std({ ...surface((x, y) => { const weave = ((x + y) & 3) < 2 ? 0.08 : 0, v = 0.62 + fbm(1, x, y) * 0.38 + weave - fbm(0, x + 50, y) * 0.22; return [...hexc(hex).map(q => q * v), 0.5 + weave * 2 + fbm(2, x, y) * 0.3]; }), side: THREE.DoubleSide, bumpScale: 1.5, roughness: 0.97 }),
    glow: new THREE.MeshBasicMaterial({ color: 0xffb35c }), paint,
    red: snowy(std({ ...paint(0x84201a), bumpScale: 2 })), green: snowy(std({ ...paint(0x1f4a34), bumpScale: 2 })), blue: snowy(std({ ...paint(0x233c6e), bumpScale: 2 })), cream: snowy(std({ ...paint(0xb8ab8c), bumpScale: 2 })), yellow: snowy(std({ ...paint(0xa87a24, 0x5a3a22), bumpScale: 1.6, metalness: 0.15 })), teal: snowy(std({ ...paint(0x2c5457, 0x5a3420), bumpScale: 1.4, metalness: 0.35, roughness: 0.5 }), 0.95),
  };
  M.shingle = std({ ...surface((x, y) => { const row = Math.floor(y / 32), xx = (x + (row % 2) * 21 + 256) % 256, t = Math.floor(xx / 42.67), e = Math.min((xx % 42.67) / 3, 1), d = (y % 32) / 32, v = 0.45 + hash2(t, row) * 0.4 + fbm(2, x * 1.3, y * 0.2) * 0.25; return [70 * v * e, 60 * v * e, 52 * v * e, d * 0.8 * e]; }), bumpScale: 5 });
  M.std = std; return M;
}

/* ---------- shapes ---------- */
// Box with softened edges and, optionally, warped faces
function rbox(w, h, d, r = 0.03, warp = 0) {
  r = Math.min(r, w * 0.49, h * 0.49, d * 0.49); const long = warp ? 4 : 0, sg = v => 3 + (long && v > 0.6 ? long : 0), g = new THREE.BoxGeometry(2, 2, 2, sg(w), sg(h), sg(d)), p = g.attributes.position, n = g.attributes.normal, H = [w / 2, h / 2, d / 2], S = [sg(w), sg(h), sg(d)], ph = warp ? R(0, 90) : 0;
  for (let i = 0; i < p.count; i++) {
    const q = [p.getX(i), p.getY(i), p.getZ(i)].map((v, k) => { const s = S[k], t = Math.round((v + 1) / 2 * s); return t === 0 ? -H[k] : t === s ? H[k] : lerp(-H[k] + r, H[k] - r, (t - 1) / (s - 2)); }), c = q.map((v, k) => clamp(v, -H[k] + r, H[k] - r)), v = q.map((a, k) => a - c[k]), l = Math.hypot(...v) || 1, u = v.map(a => a / l), o = c.map((a, k) => a + u[k] * r);
    if (warp) { const f = (a, b) => wob(a * 1.7 + ph, b * 1.7 + ph) * warp; o[0] += f(o[1] + 3, o[2]); o[1] += f(o[0] + 9, o[2]); o[2] += f(o[0], o[1] + 5); }
    p.setXYZ(i, ...o); n.setXYZ(i, ...u);
  }
  if (warp) g.computeVertexNormals(); return g;
}
const lathe = (pts, seg = 20) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg);
// A tapering tube swept along a curve: branches, arms, canes, pipes. rad(t, angle) gives thickness.
function limb(points, rad, seg = 14, sides = 9, cap = true) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), fr = curve.computeFrenetFrames(seg, false), pos = [], uv = [], idx = [], len = curve.getLength(), v = new THREE.Vector3(), rf = typeof rad === 'function' ? rad : () => rad;
  for (let i = 0; i <= seg; i++) { const t = i / seg, c = curve.getPointAt(t); for (let k = 0; k <= sides; k++) { const a = k / sides * Math.PI * 2, r = rf(t, a); v.copy(fr.normals[i]).multiplyScalar(Math.cos(a) * r).addScaledVector(fr.binormals[i], Math.sin(a) * r).add(c); pos.push(v.x, v.y, v.z); uv.push(t * len, k / sides); } }
  for (let i = 0; i < seg; i++) for (let k = 0; k < sides; k++) { const a = i * (sides + 1) + k, b = a + sides + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  if (cap) for (const e of [0, 1]) { const c = curve.getPointAt(e), o = pos.length / 3; pos.push(c.x, c.y, c.z); uv.push(0, 0); const s = e * seg * (sides + 1); for (let k = 0; k < sides; k++) e ? idx.push(o, s + k, s + k + 1) : idx.push(o, s + k + 1, s + k); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// A lump: a sphere pushed about by noise
function blob(rx, ry = rx, rz = rx, amp = 0.08, freq = 2, seg = 18) {
  const g = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7)), p = g.attributes.position, o = R(0, 99);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + amp * (wob(x * freq + o + y, z * freq + y * freq) + 0.5 * wob(x * freq * 2.3 + o, (z + y) * freq * 2.3)); p.setXYZ(i, x * k * rx, y * k * ry, z * k * rz); }
  g.computeVertexNormals(); const n = g.attributes.normal, s = Math.round(seg * 0.7) + 1; for (let j = 0; j < s; j++) { const a = j * (seg + 1), b = a + seg; n.setXYZ(b, n.getX(a), n.getY(a), n.getZ(a)); } return g;
}
// A drift of snow lying on a flat top
function pillow(w, d, h, seg = 12) {
  const g = new THREE.PlaneGeometry(1, 1, seg, seg).rotateX(-Math.PI / 2), p = g.attributes.position, o = R(0, 99);
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, v = p.getZ(i) * 2, e = Math.pow(Math.max(0, 1 - u ** 6), 0.4) * Math.pow(Math.max(0, 1 - v ** 6), 0.4), k = 1 + wob(u * 2.2 + o, v * 2.2) * 0.05; p.setXYZ(i, u * w / 2 * k, e > 0 ? e * h * (0.8 + 0.3 * wob(u * w * 0.9 + o, v * d * 0.9)) : -h * 0.25, v * d / 2 * k); }
  g.computeVertexNormals(); return g;
}
// Cloth or tin sheet; f(u, v) returns [x, y, z]
function sheet(f, nu = 20, nv = 10, rep = 1) { const g = new THREE.PlaneGeometry(1, 1, nu, nv), p = g.attributes.position, t = g.attributes.uv; for (let i = 0; i < p.count; i++) { const u = p.getX(i) + 0.5, v = p.getY(i) + 0.5; p.setXYZ(i, ...f(u, v)); t.setXY(i, u * rep, v * rep); } g.computeVertexNormals(); return g; }
const log = (r, len, amp = 0.09) => limb([[0, 0, 0], [0, len * 0.33, R(-1, 1) * r * 0.25], [R(-1, 1) * r * 0.25, len * 0.66, 0], [0, len, 0]], (t, a) => r * (1 + amp * wob(a * 1.3 + len, t * 5) - t * 0.06), 7, 10);

// Collects many small parts and merges them into one mesh per material
class Kit {
  constructor(parent) { this.parent = parent; this.b = new Map(); this.base = new THREE.Matrix4(); }
  at(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) { this.base.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(s, s, s)); return this; }
  add(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)).premultiply(this.base);
    const g = geo.clone(); if (!g.userData.uvok) tile(g, sx, sy, sz); g.applyMatrix4(m); if (!this.b.has(mat)) this.b.set(mat, []); this.b.get(mat).push(g); return this;
  }
  done(shadow = true) {
    const out = [];
    for (const [mat, list] of this.b) {
      let nv = 0, ni = 0; for (const g of list) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
      const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), C = mat.vertexColors ? new Float32Array(nv * 3).fill(1) : null, I = new Uint32Array(ni); let v = 0, k = 0;
      for (const g of list) { const n = g.attributes.position.count; P.set(g.attributes.position.array, v * 3); N.set(g.attributes.normal.array, v * 3); U.set(g.attributes.uv.array, v * 2); if (C && g.attributes.color) C.set(g.attributes.color.array, v * 3); if (g.index) for (let i = 0; i < g.index.count; i++) I[k++] = g.index.array[i] + v; else for (let i = 0; i < n; i++) I[k++] = i + v; v += n; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); if (C) g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(new THREE.BufferAttribute(I, 1));
      const me = new THREE.Mesh(g, mat); me.castShadow = me.receiveShadow = shadow && !(mat.isMeshBasicMaterial); this.parent.add(me); out.push(me);
    }
    this.b.clear(); return out;
  }
}
// Box-projected texture coordinates in metres, with the grain along the longest side
function tile(g, sx, sy, sz) {
  g.computeBoundingBox(); const b = g.boundingBox, L = [(b.max.x - b.min.x) * sx, (b.max.y - b.min.y) * sy, (b.max.z - b.min.z) * sz].map(Math.abs), big = L.indexOf(Math.max(...L)), p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv || new THREE.BufferAttribute(new Float32Array(p.count * 2), 2), S = [sx, sy, sz], o = R(0, 1), q = R(0, 1);
  for (let i = 0; i < p.count; i++) { const P = [p.getX(i) * sx, p.getY(i) * sy, p.getZ(i) * sz], N = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))], ax = N.indexOf(Math.max(...N)), r = [0, 1, 2].filter(k => k !== ax), a = r.includes(big) ? big : r[0], c = r.find(k => k !== a); u.setXY(i, P[a] * 0.9 + o, P[c] * 0.9 + q); }
  g.setAttribute('uv', u);
}
const keepUV = g => { g.userData.uvok = true; return g; };

/* ---------- conifers ---------- */
// The atlas: four boughs (fir and long-needled pine, bare and snow-laden), each drawn needle by needle.
const CELL = 512, CH = 480;
function boughAtlas() {
  return canvasTex(1024, 1024, (g, W2) => {
    g.fillStyle = '#07100b'; g.fillRect(0, 960, 256, 64); for (let i = 0; i < 1400; i++) { const v = R(18, 74); g.fillStyle = `rgb(${v * 1.05 | 0},${v * 0.86 | 0},${v * 0.72 | 0})`; g.fillRect(R(256, 1020), R(960, 1020), R(8, 44), R(1, 4)); }
    for (let row = 0; row < 2; row++) for (let colm = 0; colm < 2; colm++) {
      const ox = colm * CELL, oy = row * CH, pine = row === 1, snow = colm === 1, mid = oy + CH / 2; g.save(); g.beginPath(); g.rect(ox, oy + 1, CELL, CH - 2); g.clip(); g.lineCap = 'round';
      const twigs = [];
      const twig = (x, y, a, len, bend, depth) => { const pts = []; let px = x, py = y, an = a; const n = Math.max(4, len / 5 | 0); for (let i = 0; i <= n; i++) { pts.push([px, py, an]); an += bend / n + R(-0.03, 0.03); px += Math.cos(an) * len / n; py += Math.sin(an) * len / n; } twigs.push({ pts, len, depth }); return pts; };
      const stem = twig(ox + 2, mid, 0, 470, R(-0.08, 0.08), 0), nT = pine ? 10 : 12;
      for (let i = 1; i <= nT; i++) for (const s of [-1, 1]) { const t = (i - R(0, 0.7)) / (nT + 1), [x, y] = stem[Math.min(stem.length - 1, t * stem.length | 0)], L = (pine ? 185 : 205) * Math.pow(1 - t, 0.72) * R(0.72, 1.08) + 26, sub = twig(x, y, s * R(0.62, 0.95), L, -s * R(0.15, 0.55), 1);
        if (L > 60) for (let k = 1; k < L / (pine ? 40 : 27); k++) for (const q of [-1, 1]) { if (rng() < 0.22) continue; const [a, b, c] = sub[Math.min(sub.length - 1, k * (pine ? 40 : 27) / L * sub.length | 0)]; twig(a, b, c + q * R(0.5, 0.9), L * 0.3 * (1 - k * 0.09) * R(0.6, 1.1), -q * 0.3, 2); } }
      // Needles, one twig over another: the ones underneath in shadow, the ones on top catching the light, pale at the growing tips
      twigs.forEach(t => { t.z = t.depth === 0 ? 0.35 : rng(); }); twigs.sort((p, q) => p.z - q.z);
      for (const t of twigs) {
        const lit = 0.42 + 0.72 * t.z, warm = R(0.9, 1.12); g.strokeStyle = `rgb(${62 * lit | 0},${44 * lit | 0},${30 * lit | 0})`; g.lineWidth = t.depth === 0 ? 6 : t.depth === 1 ? 3 : 1.6; g.beginPath(); t.pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke();
        for (const pass of [0, 1, 2]) { const n = t.len / (pine ? 1.9 : 1.75) * [0.8, 0.8, 0.5][pass]; for (let i = 0; i < n; i++) {
          const f = i / n, p = t.pts[Math.min(t.pts.length - 1, f * t.pts.length | 0)]; if (pine && t.depth < 2 && f < 0.35 && rng() < 0.7) continue;
          const l = (pine ? R(20, 34) : R(9, 16)) * (f > 0.9 ? 0.75 : 1), s = rng() < 0.5 ? -1 : 1, a = p[2] + s * (pine ? R(0.12, 0.85) : R(0.45, 1.15)), x = p[0] + R(-1, 1), y = p[1] + R(-1, 1), v = [R(0.3, 0.55), R(0.65, 1), R(1.05, 1.6)][pass] * lit * (0.82 + 0.5 * f * f), brown = rng() < 0.01;
          g.strokeStyle = brown ? `rgb(${92 * v | 0},${58 * v | 0},${30 * v | 0})` : pine ? `rgb(${66 * v * warm | 0},${88 * v | 0},${56 * v | 0})` : `rgb(${52 * v * warm | 0},${82 * v | 0},${66 * v | 0})`; g.lineWidth = pine ? R(0.8, 1.5) : R(0.9, 1.8); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a - s * 0.18) * l * 0.55, y + Math.sin(a - s * 0.18) * l * 0.55, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
        } }
      }
      if (snow) for (const t of twigs) { // clumps along the twigs, then a few needles poking back through
        const o = R(0, 99); for (let i = 0; i < t.len / 1.9; i++) { const f = i / (t.len / 1.9), p = t.pts[Math.min(t.pts.length - 1, f * t.pts.length | 0)], k = wob(f * t.len * 0.045 + o, t.depth); if (k < -0.12) continue; const r = (t.depth === 0 ? 7 : t.depth === 1 ? 6 : 4.2) * (0.45 + k * 0.7) * R(0.6, 1.2); g.fillStyle = `rgba(${R(168, 205) | 0},${R(182, 214) | 0},${R(200, 226) | 0},${R(0.45, 0.9)})`; g.beginPath(); g.ellipse(p[0] + R(-3, 3), p[1] + R(-4, 4), r * R(0.8, 1.7), r * R(0.5, 0.9), p[2], 0, 7); g.fill(); }
        for (let i = 0; i < t.len / 5; i++) { const p = t.pts[rng() * t.pts.length | 0], s = rng() < 0.5 ? -1 : 1, a = p[2] + s * R(0.3, 1), l = R(8, pine ? 24 : 13); g.strokeStyle = pine ? '#34492c' : '#22402f'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[0] + Math.cos(a) * l, p[1] + Math.sin(a) * l); g.stroke(); } }
      g.restore();
    }
  });
}
class Quads {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  v(p, n, u, c) { const l = Math.hypot(...n) || 1; this.p.push(...p); this.n.push(n[0] / l, n[1] / l, n[2] / l); this.u.push(...u); this.c.push(c, c, c); return this.p.length / 3 - 1; }
  strip(rows) { const ids = rows.map(r => r.map(a => this.v(...a))); for (let i = 0; i < ids.length - 1; i++) for (let k = 0; k < ids[i].length - 1; k++) { const [a, b, c, d] = [ids[i][k], ids[i + 1][k], ids[i + 1][k + 1], ids[i][k + 1]]; this.i.push(a, b, c, a, c, d); } }
  build() { const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.u, 2], ['color', this.c, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(this.i); return keepUV(g); }
}
const uvIn = (cell, u, v) => [(cell % 2 + 0.004 + u * 0.99) / 2, 1 - ((cell >> 1) * CH + 2 + (0.5 + (v - 0.5) * 0.74) * (CH - 4)) / 1024];
// One bough: a card creased along its stem, arching out and curling up at the tip
function bough(q, o, dir, L, W, cell, { rise, droop, tip, roll = 0, segs = 3, shade = 1, hang = true }) {
  const [dx, dz] = [Math.cos(dir), Math.sin(dir)], sx = -dz, sz = dx, P = s => [o[0] + dx * L * s, o[1] + L * (rise * s - droop * s * s + tip * s * s * s), o[2] + dz * L * s], rows = [], low = [];
  for (let i = 0; i <= segs; i++) {
    const s = i / segs, c = P(s), hw = W / 2, dy = -hw * (0.42 + 0.2 * s), rr = roll * hw, ao = lerp(0.3, 1.08, Math.pow(s, 0.75)) * shade, out = 0.35 + s * 0.65;
    rows.push((segs > 1 ? [-1, -0.5, 0, 0.5, 1] : [-1, 0, 1]).map(k => { const w = i && segs > 1 ? R(-0.06, 0.06) * W : 0; return [[c[0] + sx * hw * k * 0.94 + dx * w, c[1] + dy * k * k + rr * k + w, c[2] + sz * hw * k * 0.94 + dz * w], [dx * out + sx * k * 0.95, 0.75, dz * out + sz * k * 0.95], uvIn(cell, s, 0.5 + k * 0.5), ao * (1 - 0.18 * Math.abs(k))]; }));
    if (hang) low.push([[c, [dx, 0.5, dz], uvIn(cell, s, 0.5), ao * 0.9], [[c[0] + dx * 0.02, c[1] - hw * 0.8, c[2] + dz * 0.02], [dx, 0.15, dz], uvIn(cell, s, 0.98), ao * 0.7]]);
  }
  q.strip(rows); if (hang) q.strip(low);
}
/* Species. H height, r skirt radius, shape(t) outline from ground to tip, gap metres between whorls, n boughs per whorl. */
const SPECIES = [
  { H: 5.3, r: 1.3, shape: t => Math.pow(1 - t, 0.86), gap: 0.24, n: 8, rise: 0.22, droop: 0.42, tip: 0.3, pine: 0, snow: 0.55 },             // Fraser fir, the classic
  { H: 4.7, r: 1.7, shape: t => Math.pow(1 - t, 0.72) * (0.86 + 0.14 * Math.sin(t * 9)), gap: 0.23, n: 9, rise: 0.05, droop: 0.38, tip: 0.24, pine: 0, snow: 0.4 },  // broad Douglas fir
  { H: 6.3, r: 1.55, shape: t => (t < 0.16 ? 0.55 + t * 2.6 : 1) * Math.pow(1 - t, 0.62) * (0.8 + 0.25 * Math.sin(t * 17)), gap: 0.34, n: 8, rise: 0.42, droop: 0.3, tip: 0.36, pine: 1, snow: 0.45, base: 0.7 }, // old pine, open and shaggy
  { H: 6.9, r: 1.3, shape: t => Math.pow(1 - t, 0.95) * (0.9 + 0.12 * Math.sin(t * 23)), gap: 0.27, n: 8, rise: 0.1, droop: 0.85, tip: 0.42, pine: 0, snow: 0.7 },            // Norway spruce, heavy and drooping
  { H: 4.4, r: 1.35, shape: t => Math.pow(1 - t, 0.7) * (0.66 + 0.42 * Math.sin(t * 13 + 1)), gap: 0.33, n: 7, rise: 0.38, droop: 0.4, tip: 0.35, pine: 1, snow: 0.3, base: 0.45 },   // the scruffy one nobody bought
];
function conifer(sp, lod = 0, k = 1) {
  const q = new Quads(), H = sp.H * k, rr = sp.r * k, y0 = (sp.base ?? 0.18) * Math.min(k, 1.6), sides = lod ? 5 : 8, bend = R(-0.05, 0.05) * H, cx = t => bend * t * t;
  const ring = (a, b, u0, u1, sh, n = sides) => { const rows = [a, b].map(([y, r, jag]) => Array.from({ length: n + 1 }, (_, i) => { const an = i / n * 6.2832; return [[cx(y / H) + Math.cos(an) * r, y - (jag ? hash2(i % n, 7) * jag : 0), Math.sin(an) * r], [Math.cos(an), 0.15, Math.sin(an)], [lerp(u0, u1, i / n), 0.012 + (y / H) * 0.04], sh]; })); q.strip(rows); };
  const tr = 0.035 * H * 0.42 + 0.035; ring([-0.3, tr * 1.25], [H * 0.5, tr * 0.55], 0.3, 0.95, 0.95); ring([H * 0.5, tr * 0.55], [H * 0.985, 0.012], 0.3, 0.95, 0.7);
  // A shaded heart of close-packed needles, so you never see straight through
  { const n = lod ? 5 : 9, L = lod ? 2 : 7, rows = []; for (let j = 0; j <= L; j++) { const t = j / L, y = lerp(y0 + 0.18, H * 0.9, t), rad = Math.max(0.03, rr * (sp.pine ? 0.2 : 0.3) * sp.shape(y / H)); rows.push(Array.from({ length: n + 1 }, (_, i) => { const an = i / n * 6.2832 + j * 0.35, k = 0.72 + 0.56 * hash2(i % n + j * 13, 5); return [[cx(y / H) + Math.cos(an) * rad * k, y - (j ? 0 : hash2(i % n, 7) * 0.3), Math.sin(an) * rad * k], [Math.cos(an), 0.3, Math.sin(an)], [0.13 + 0.17 * Math.abs((i * 0.37 + j * 0.21) % 2 - 1), 0.79 - 0.06 * ((j * 1) % 2)], 0.42]; })); } q.strip(rows); }
  const gap = sp.gap * (lod ? 1.75 : 1) * (k > 1.6 ? 1.9 : 1), n0 = sp.n * (lod ? 0.72 : 1) * (k > 1.6 ? 1.7 : 1); let y = y0, wh = 0;
  while (y < H * 0.965) {
    const t = y / H, r = Math.max(0.1, rr * sp.shape(t)), n = Math.max(3, Math.round(n0 * (0.62 + 0.55 * Math.min(1, r / rr)))), a0 = wh * 2.4 + R(-0.3, 0.3);
    for (let i = 0; i < n; i++) {
      if (rng() < (sp.pine ? 0.1 : 0.03)) continue;
      const L = r * R(0.8, 1.17) * (rng() < 0.06 ? 1.16 : 1), up = smooth(0.45, 1, t); let W = Math.min(L * 1.02, 1.25) * R(0.85, 1.1) * (lod ? 1.42 : 1.08);
      bough(q, [cx(t), y + R(-0.4, 0.4) * gap, 0], a0 + (i + R(-0.28, 0.28)) / n * 6.2832, L, W, sp.pine * 2 + (rng() < sp.snow * (0.55 + up * 0.6) ? 1 : 0), { rise: lerp(sp.rise, 0.75, up) + R(-0.1, 0.1), droop: sp.droop * (1 - up * 0.7) * R(0.8, 1.25), tip: sp.tip, roll: R(-0.34, 0.34), segs: lod ? 1 : L > 0.5 ? 3 : 2, shade: lerp(0.68, 1.06, Math.pow(t, 0.6)), hang: !lod || i % 2 === 0 });
    }
    y += gap * lerp(1, 0.62, t) * R(0.85, 1.15); wh++;
  }
  for (let i = 0; i < 3; i++) bough(q, [cx(1), H * 0.93, 0], i * 2.1, 0.2 * Math.min(k, 2), 0.2 * Math.min(k, 2), sp.pine * 2, { rise: 2.1, droop: 0, tip: 0, segs: 1, hang: false }); // leader
  return q.build();
}
// How far the wind pushes a tree, shared by everything that has to move together: near trees, distant pictures of trees, torch shadows and the big tree's lights.
// uW: wind direction and gust strength. uB: two springy trunks, a quick and a slow one, each now and a moment ago. Every tree is a blend of them, so no two swing alike.
const WIND = () => `uniform float uT;uniform vec3 uW;uniform vec4 uB;
  vec3 windBend(vec3 o,float h){
    float r=fract(sin(o.x*1.79+o.z*4.23)*437.5),q=fract(r*7.31),ph=o.x*.7+o.z*.9,big=step(distance(o.xz,vec2(${BIG.x.toFixed(2)},${BIG.z.toFixed(2)})),.5);h=max(h,0.);
    vec2 b=mix(uB.xz,uB.yw,clamp(.5+dot(o.xz,uW.xy)*.011,0.,1.)); // a gust reaches the trees upwind first
    float s=mix(b.x,b.y,r)*(.75+.5*q)+uW.z*.2*sin(uT*(2.6+r*1.3)-dot(o.xz,uW.xy)*.35);
    float d=h*h*.05/(1.+.02*h*h)*(1.-.62*big);
    vec3 w=vec3(uW.x,0.,uW.y)*s*d;w.xz+=vec2(sin(uT*1.15+ph),cos(uT*.9+ph))*d*.075*(.6+.4*sin(uT*.42-o.x*.09-o.z*.05));
    w.y=-dot(w.xz,w.xz)*.6/max(h,.6);return w;} // a bent trunk is a shorter one
  vec3 windLocal(vec3 w,mat4 m){return (vec4(w,0.)*m).xyz/vec3(dot(m[0].xyz,m[0].xyz),dot(m[1].xyz,m[1].xyz),dot(m[2].xyz,m[2].xyz));}
`;
const BEND = `mat4 wm=modelMatrix;
  #ifdef USE_INSTANCING
  wm=modelMatrix*instanceMatrix;
  #endif
  vec3 wo=wm[3].xyz;float upright=smoothstep(.75,.95,wm[1].y/length(wm[1].xyz)),wh=(wm*vec4(transformed,1.)).y-wo.y;transformed+=windLocal(windBend(wo,wh)*upright,wm);`;
function windy(m, wind, key) { const old = m.onBeforeCompile, had = Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile'); m.onBeforeCompile = (s, r) => { if (had) old.call(m, s, r); s.uniforms.uT = wind; s.uniforms.uW = wind.gust; s.uniforms.uB = wind.bend; s.vertexShader = WIND() + s.vertexShader.replace('#include <project_vertex>', BEND + '\n#include <project_vertex>'); }; m.customProgramCacheKey = () => key; return m; }
function needleMaterial(wind, atlas, a2c, still) {
  const m = new THREE.MeshLambertMaterial({ map: atlas, alphaTest: 0.4, side: THREE.DoubleSide, vertexColors: true, alphaToCoverage: a2c });
  m.extensions = { derivatives: true }; if (still) m.defines = { STILL: '' }; // for wreaths and netted trees, which are tied down
  m.onBeforeCompile = s => {
    s.uniforms.uT = wind; s.uniforms.uW = wind.gust; s.uniforms.uB = wind.bend;
    s.vertexShader = WIND() + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifndef STILL
      ${BEND}
      // Boughs swing round downwind, lift on the lee side and shiver. They turn about the trunk and never stretch.
      float rim=min(length(position.xz),1.6)*(distance(wo.xz,vec2(${BIG.x.toFixed(2)},${BIG.z.toFixed(2)}))<.5?.2:1.),ph=wo.x*.7+wo.z*.9;vec2 out2=position.xz/max(length(position.xz),.05);
      vec2 side=windLocal(vec3(uW.x,0.,uW.y),wm).xz;float lee=dot(side,out2),gs=uW.z*rim*(.65+.35*sin(uT*5.2+ph+position.y*2.6));
      transformed.xz+=(side-out2*lee)*gs*.2;transformed.y+=lee*gs*.09;
      transformed.y+=rim*(sin(uT*2.3+position.x*3.1+position.z*2.7+ph)*.02+uW.z*.03*sin(uT*9.+position.y*7.+out2.x*2.+ph));
      #endif`);
    // Keep fine needles solid as they shrink with distance, and light both sides of a card alike
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      {vec2 tx=vMapUv*1024.;vec2 a=dFdx(tx),b=dFdy(tx);float mip=max(0.,.5*log2(max(dot(a,a),dot(b,b))));diffuseColor.a*=1.+mip*.34;vec3 gn=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));diffuseColor.a*=smoothstep(.02,.2,abs(dot(gn,normalize(vViewPosition))));${a2c ? 'diffuseColor.a=clamp((diffuseColor.a-.42)/max(fwidth(diffuseColor.a),.0001)+.5,0.,1.);if(diffuseColor.a<.02)discard;' : 'if(diffuseColor.a<.42)discard;'}}`)
      .replace('#include <alphatest_fragment>', '').replace('#include <opaque_fragment>', 'gl_FragColor=vec4(outgoingLight,diffuseColor.a);')
      .replace('#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;');
  };
  return m;
}
// Draws every tree on the farm: full boughs close by, simple ones in the middle, a baked picture far away.
class Forest {
  constructor(scene, renderer, mat, atlas, low, weak, wind) {
    this.near = weak ? 6 : low ? 8 : 12.5; this.mid = weak ? 14 : low ? 19 : 27; this.range = weak ? 46 : 56; this.far = this.range; this.list = []; this.scene = scene; this.kinds = SPECIES.map(sp => ({ sp, geo: [conifer(sp, low ? 1 : 0), conifer(sp, 1)] })); this.mat = mat; this.low = low;
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: atlas, alphaTest: 0.4, side: THREE.DoubleSide }), ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, map: atlas, alphaTest: 0.4, side: THREE.DoubleSide }); // the shadow pass copies map and cut-off from this
    this.depth = depth; this.ghost = ghost; this.wdepth = windy(depth.clone(), wind, 'depth-wind'); // the torch throws moving shadows. The moon's are redrawn too seldom for that, so they keep still
    for (const k of this.kinds) {
      k.far = this.bake(renderer, k, atlas); windy(k.far.mat, wind, 'far-wind'); if (!low) continue;
      // On phones each tree's shadow comes from its flat picture, turned to face whichever light is being drawn
      const o = { map: k.far.mat.map, alphaTest: 0.45, side: THREE.DoubleSide }; k.ghost = new THREE.MeshBasicMaterial({ ...o, colorWrite: false, depthWrite: false }); k.depth = new THREE.MeshDepthMaterial({ ...o, depthPacking: THREE.RGBADepthPacking });
      k.depth.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
        vec3 lp=-(vec4(modelViewMatrix[3].xyz,0.)*modelViewMatrix).xyz-instanceMatrix[3].xyz; // works in the parent's space, so parents may move but not turn
        vec2 ld=normalize(lp.xz+.0001);transformed=vec3(transformed.x*ld.y,transformed.y,-transformed.x*ld.x);
        #endif`); }; k.depth.customProgramCacheKey = () => 'cutout'; k.wdepth = new THREE.MeshDepthMaterial({ ...o, depthPacking: THREE.RGBADepthPacking }); k.wdepth.onBeforeCompile = k.depth.onBeforeCompile; windy(k.wdepth, wind, 'cutout-wind');
    }
  }
  bake(renderer, k, atlas) {
    const H = k.sp.H * 1.04, w = k.sp.r * 1.42, plain = GLO.one || GLO.ldr, gain = plain ? 2.5 : 1, rt = new THREE.WebGLRenderTarget(256, 512, { type: plain ? THREE.UnsignedByteType : THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), s = new THREE.Scene(), c = new THREE.OrthographicCamera(-w, w, H, -0.12, 0.1, 40); c.position.z = 20;
    const paint = new THREE.MeshBasicMaterial({ map: atlas, alphaTest: 0.3, side: THREE.DoubleSide, vertexColors: true }); paint.color.setScalar(gain); paint.defines = { NO_PACK: '' }; s.add(new THREE.Mesh(k.geo[0], paint)); const old = renderer.getRenderTarget(), col = new THREE.Color(); renderer.getClearColor(col); const al = renderer.getClearAlpha(); renderer.setClearColor(0x04080a, 0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(s, c); renderer.setRenderTarget(old); renderer.setClearColor(col, al);
    const g = new THREE.PlaneGeometry(w * 2, H + 0.12, 2, 5).translate(0, (H - 0.12) / 2, 0), n = g.attributes.normal, p = g.attributes.position; for (let i = 0; i < n.count; i++) { const x = p.getX(i) / w * 0.8, l = Math.hypot(x, 0.35, 0.6); n.setXYZ(i, x / l, 0.35 / l, 0.6 / l); }
    const mat = new THREE.MeshLambertMaterial({ map: rt.texture, alphaTest: 0.45 }); mat.color.setScalar(1 / gain); mat.defines = { LINEAR_MAP: '' }; return { geo: g, mat };
  }
  add(t) { this.list.push(t); }
  // Flat stand-ins that exist only in the shadow pass
  cutout(kind, n) { const k = this.kinds[kind], im = new THREE.InstancedMesh(k.far.geo, k.ghost, n); im.customDepthMaterial = k.depth; im.castShadow = true; im.frustumCulled = false; im.onBeforeShadow = () => { im.count = n; }; im.onBeforeRender = () => { im.count = 0; }; return im; }
  build() {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), n = this.list.length; this.mats = new Float32Array(n * 16); this.px = new Float32Array(n); this.pz = new Float32Array(n);
    this.list.forEach((t, i) => { e.set((t.lz || 0) * t.lean + R(-0.03, 0.03), R(0, 6.28), -(t.lx || 0) * t.lean + R(-0.03, 0.03), 'XZY'); m.compose(new THREE.Vector3(t.x, t.y, t.z), q.setFromEuler(e), new THREE.Vector3(t.w, t.h, t.w)); m.toArray(this.mats, i * 16); this.px[i] = t.x; this.pz[i] = t.z; const b = R(0.72, 1.18); t.c = [b * R(0.88, 1.12), b, b * R(0.86, 1.06)]; });
    for (const [ki, k] of this.kinds.entries()) { const cnt = this.list.filter(t => t.kind === ki).length + 1, mk = (g, mt, cast) => { const im = new THREE.InstancedMesh(g, mt, cnt); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (!cast) im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cnt * 3).fill(1), 3); im.frustumCulled = false; im.count = 0; im.receiveShadow = !cast; im.castShadow = cast; this.scene.add(im); return im; };
      k.im = [mk(k.geo[0], this.mat, false), mk(k.geo[1], this.mat, false), mk(k.far.geo, k.far.mat, false)]; { const gh = this.low ? mk(k.far.geo, k.ghost, true) : mk(k.geo[1], this.ghost, true); gh.customDepthMaterial = k.wdepth || this.wdepth; k.im.push(gh);
        // It exists only for the shadow pass, so it draws nothing in the ordinary view
        gh.total = 0; gh.onBeforeShadow = () => { gh.count = gh.total; }; gh.onBeforeRender = () => { gh.count = 0; };
        // The moon has its own set, because its shadows are drawn a slice at a time
        const mo = k.moon = this.low ? mk(k.far.geo, k.ghost, true) : mk(k.geo[1], this.ghost, true); mo.customDepthMaterial = k.depth || this.depth; mo.total = 0; mo.onBeforeShadow = () => { mo.count = mo.total; }; mo.onBeforeRender = () => { mo.count = 0; }; } }
  }
  // Loads slice s of n: every nth tree around a point
  moonFill(cx, cz, s, n) {
    for (const k of this.kinds) k.moon.total = 0;
    for (let i = s; i < this.list.length; i += n) { const dx = this.px[i] - cx, dz = this.pz[i] - cz; if (dx * dx + dz * dz > 625) continue; const t = this.list[i], im = this.kinds[t.kind].moon, a = im.instanceMatrix.array, o = im.total++ * 16; for (let j = 0; j < 16; j++) a[o + j] = this.mats[i * 16 + j]; if (this.low) { a[o] = a[o + 10] = t.w; a[o + 1] = a[o + 2] = a[o + 8] = a[o + 9] = 0; } }
    for (const k of this.kinds) k.moon.instanceMatrix.needsUpdate = true;
  }
  update(cam) {
    const cx = cam.position.x, cz = cam.position.z, d = cam.getWorldDirection(this.v ??= new THREE.Vector3()), l = Math.hypot(d.x, d.z) || 1, fx = d.x / l, fz = d.z / l, N2 = this.near ** 2, M2 = this.mid ** 2, F2 = this.far ** 2, kinds = this.kinds; for (const k of kinds) for (const im of k.im) im.count = 0;
    const put = (im, i, c) => { const o = im.count * 16, a = im.instanceMatrix.array, s = i * 16; for (let j = 0; j < 16; j++) a[o + j] = this.mats[s + j]; if (c) { const b = im.instanceColor.array, w = im.count * 3; b[w] = c[0]; b[w + 1] = c[1]; b[w + 2] = c[2]; } im.count++; return o; };
    for (let i = 0; i < this.list.length; i++) {
      const dx = this.px[i] - cx, dz = this.pz[i] - cz, r2 = dx * dx + dz * dz; if (r2 > F2) continue; const t = this.list[i], k = kinds[t.kind], r = Math.sqrt(r2), front = dx * fx + dz * fz > r * 0.42 - 2.6;
      if (k.im[3] && r2 < 625 && (front || r2 < 100)) { const o = put(k.im[3], i); if (this.low) { const a = k.im[3].instanceMatrix.array; a[o] = a[o + 10] = t.w; a[o + 1] = a[o + 2] = a[o + 8] = a[o + 9] = 0; } }
      if (!front) continue;
      if (r2 < N2) put(k.im[0], i, t.c); else if (r2 < M2) put(k.im[1], i, t.c); else { const im = k.im[2], o = put(im, i, t.c), a = im.instanceMatrix.array, c = -dz / r, s = -dx / r; a[o] = c * t.w; a[o + 1] = 0; a[o + 2] = -s * t.w; a[o + 4] = 0; a[o + 5] = t.h; a[o + 6] = 0; a[o + 8] = s * t.w; a[o + 9] = 0; a[o + 10] = c * t.w; }
    }
    for (const k of kinds) for (const im of k.im) { im.visible = im.count > 0; if (im === k.im[3]) im.total = im.count; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
  }
}
