// The lie of the land: fence line, winding trails, hills and hollows, plus collision, sight and path-finding on top of it.
const HALF = 64, GX = 14, BIG = { x: -7, z: -3 }, TRUCK = { x: GX, z: 47 }, GATE = { x: GX, z: 60 }, POND = { x: 27, z: 5, r: 6.4 };
const PLACES = [
  { id: 'shop',    name: 'Gift shop',      x: -38, z: -37, r: 8.8, ry: 0.55 },
  { id: 'sleigh',  name: 'Santa photos',   x: -5,  z: -47, r: 8.2, ry: -0.16 },
  { id: 'baler',   name: 'Baling shed',    x: 38,  z: -36, r: 8.4, ry: -0.7 },
  { id: 'fire',    name: 'Cocoa and fire', x: -47, z: 2,   r: 7.8, ry: 1.15 },
  { id: 'chipper', name: 'Wood chipper',   x: 43,  z: -5,  r: 8.2, ry: -1.0 },
  { id: 'snowmen', name: 'Snowman row',    x: -34, z: 31,  r: 7.4, ry: 0.3 },
  { id: 'pen',     name: 'Reindeer pen',   x: 41,  z: 33,  r: 8.2, ry: -0.35 },
];
const PLACE = Object.fromEntries(PLACES.map(p => [p.id, p]));

const rng = (s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; })(1225);
const R = (a, b) => a + rng() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hash2 = (x, z) => { let h = Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
// Smooth noise, -1 to 1
function wob(x, z) { const i = Math.floor(x), j = Math.floor(z), a = x - i, b = z - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return lerp(lerp(hash2(i, j), hash2(i + 1, j), u), lerp(hash2(i, j + 1), hash2(i + 1, j + 1), u), v) * 2 - 1; }

/* ---------- the fence: a crooked property line ---------- */
const LINE = [[18, 60], [31, 57], [47, 48], [56, 30], [52, 12], [60, -10], [56, -32], [40, -49], [22, -47], [6, -59], [-20, -60], [-44, -51], [-59, -35], [-54, -15], [-61, 7], [-55, 30], [-41, 43], [-22, 46], [-7, 56], [10, 60]];
// Distance inside the fence (negative outside) and the direction back in
function edge(x, z) {
  let best = 1e9, nx = 0, nz = 0, inside = false;
  for (let i = 0, j = LINE.length - 1; i < LINE.length; j = i++) {
    const [ax, az] = LINE[j], [bx, bz] = LINE[i], ex = bx - ax, ez = bz - az, t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez), 0, 1), dx = x - ax - ex * t, dz = z - az - ez * t, d = Math.hypot(dx, dz);
    if (d < best) { best = d; nx = dx / (d || 1); nz = dz / (d || 1); }
    if ((bz > z) !== (az > z) && x < (ax - bx) * (z - bz) / (az - bz) + bx) inside = !inside;
  }
  return inside ? { d: best, nx, nz } : { d: -best, nx: -nx, nz: -nz };
}

/* ---------- trails ---------- */
const LANES = Object.fromEntries(Object.entries({
  road:   [2.2, [14, 98], [14, 80], [14, 60], [14, 44]],
  main:   [2.1, [14, 46], [11, 34], [15.5, 23], [8, 13], [-3, 5]],
  north:  [1.9, [-6, -9], [-4, -16], [-12, -25], [-5, -34], [-6, -43]],
  west:   [1.8, [-13, -1], [-20, 0], [-27, 6], [-36, 0], [-43, 2]],
  east:   [1.9, [-1, -5], [8, -7], [15, -2], [25, -9], [33, -4], [39, -5]],
  back:   [1.4, [-47, -3], [-49, -15], [-43, -24], [-40, -32]],
  ridge:  [1.5, [-33, -39], [-24, -36], [-17, -43], [-9, -46]],
  brook:  [1.5, [0, -47], [11, -40], [20, -41], [27, -34], [35, -36]],
  fall:   [1.5, [40, -32], [49, -22], [45, -13], [43, -8]],
  dip:    [1.5, [43, 0], [36, 12], [45, 20], [41, 29]],
  yard:   [1.6, [37, 36], [29, 43], [21, 45], [15, 47]],
  low:    [1.4, [-47, 7], [-46, 17], [-37, 25], [-35, 29]],
  long:   [1.5, [-31, 34], [-21, 34], [-12, 42], [0, 44], [12, 47]],
  cross:  [1.4, [11, 34], [0, 28], [-13, 22], [-24, 28], [-31, 30]],
  gully:  [1.3, [25, -9], [21, -20], [12, -27], [11, -40]],
  pondw:  [1.4, [15.5, 23], [24, 17], [33, 17], [36, 12]],
  notch:  [1.3, [-27, 6], [-23, -9], [-31, -20], [-36, -31]],
  link:   [1.3, [-20, 0], [-19, 11], [-13, 22]],
  dead:   [1.3, [21, -20], [30, -20], [35, -24]],
}).map(([id, [w, ...c]]) => {
  const pts = [], at = i => c[clamp(i, 0, c.length - 1)]; let s = 0;
  for (let i = 0; i < c.length - 1; i++) { const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)], n = Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 0.4); for (let k = i ? 1 : 0; k <= n; k++) { const t = k / n, f = q => 0.5 * (2 * p1[q] + (p2[q] - p0[q]) * t + (2 * p0[q] - 5 * p1[q] + 4 * p2[q] - p3[q]) * t * t + (3 * p1[q] - p0[q] - 3 * p2[q] + p3[q]) * t * t * t); pts.push({ x: f(0), z: f(1) }); } }
  pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; p.tx = (b.x - a.x) / l; p.tz = (b.z - a.z) / l; if (i) s += Math.hypot(p.x - a.x, p.z - a.z); p.s = s; });
  return [id, { id, w, pts, len: s }];
}));
// A spot beside a trail: metres along it, metres to the side of the middle
function along(id, s, side = 0) { const L = LANES[id], p = L.pts.find(q => q.s >= s) || L.pts[L.pts.length - 1]; return { x: p.x - p.tz * side, z: p.z + p.tx * side, yaw: Math.atan2(p.tx, p.tz), tx: p.tx, tz: p.tz, w: L.w }; }
// Distance to the nearest trail edge, negative when standing on it
const LN = 400, LS = 0.5, laneGrid = new Float32Array(LN * LN).fill(9);
for (const L of Object.values(LANES)) L.pts.forEach((p, n) => { const w = L.w * (1 + 0.16 * wob(p.s * 0.21, L.w * 9 + p.x * 0.01)), ci = Math.round((p.x + 100) / LS), cj = Math.round((p.z + 100) / LS); for (let j = -18; j <= 18; j++) for (let i = -18; i <= 18; i++) { const a = ci + i, b = cj + j; if (a < 0 || b < 0 || a >= LN || b >= LN) continue; const d = Math.hypot(a * LS - 100 - p.x, b * LS - 100 - p.z) - w; if (d < laneGrid[b * LN + a]) laneGrid[b * LN + a] = d; } });
function bilinear(g, n, u, v) { u = clamp(u, 0, n - 1.001); v = clamp(v, 0, n - 1.001); const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * n + i; return (g[k] * (1 - a) + g[k + 1] * a) * (1 - b) + (g[k + n] * (1 - a) + g[k + n + 1] * a) * b; }
const laneD = (x, z) => bilinear(laneGrid, LN, (x + 100) / LS, (z + 100) / LS);
const onLane = (x, z) => laneD(x, z) < 0;
function inClearing(x, z, pad = 0) {
  const blob = (cx, cz, r) => { const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz); if (d > r * 1.3 + pad) return false; const a = Math.atan2(dz, dx); return d < r * (1 + 0.1 * Math.sin(a * 3 + cx) + 0.07 * Math.sin(a * 5 + cz)) + pad; };
  return blob(BIG.x, BIG.z, 8.6) || blob(GX - 0.5, 49.5, 9.6) || blob(BIG.x + 4.5, BIG.z + 9, 5) || blob(POND.x, POND.z, POND.r + 0.9) || PLACES.some(p => blob(p.x, p.z, p.r));
}
const packed = (x, z) => onLane(x, z) || inClearing(x, z, -1.2);

/* ---------- height ---------- */
const HN = 257, HS = 0.75, heights = new Float32Array(HN * HN);
{
  const bump = (x, z, cx, cz, r, h) => h * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (r * r));
  const raw = (x, z) => 2.3 * Math.sin(x * 0.047 + 0.8) * Math.cos(z * 0.04 - 0.5) + 1.5 * wob(x * 0.055 + 7, z * 0.055) + 0.55 * wob(x * 0.13, z * 0.13 + 31)
    + bump(x, z, BIG.x, BIG.z, 16, 4.2) + bump(x, z, -36, -36, 17, 3.4) + bump(x, z, POND.x, POND.z, 17, -3.8) + bump(x, z, 12, -30, 12, -2.6) + bump(x, z, -21, 18, 12, 2.4) + bump(x, z, 46, 22, 13, 2.8) + bump(x, z, -47, 14, 13, -2.2) + bump(x, z, 30, -22, 10, 2.6)
    + 3.5 * smooth(0, 30, -edge(x, z).d); // the woods outside climb away on all sides
  const pads = [...PLACES.map(p => [p.x, p.z, p.r - 0.8]), [BIG.x, BIG.z, 7], [GX, 49, 9.5], [POND.x, POND.z, POND.r]].map(p => [...p, raw(p[0], p[1])]);
  pads[pads.length - 1][3] -= 0.5; const lotY = pads[pads.length - 2][3];
  for (let j = 0; j < HN; j++) for (let i = 0; i < HN; i++) {
    const x = i * HS - 96, z = j * HS - 96; let h = raw(x, z), flat = 0;
    for (const [px, pz, r, y] of pads) { const w = 1 - smooth(r, r + 8.5, Math.hypot(x - px, z - pz)); h = lerp(h, y, w); flat = Math.max(flat, w); }
    if (z > 45) { const w = 1 - smooth(5, 13, Math.abs(x - GX)); h = lerp(h, lotY, w); flat = Math.max(flat, w); }
    const f = laneD(x, z);
    h += (1 - flat) * (0.16 * wob(x * 0.5, z * 0.5) + (0.34 + 0.2 * wob(x * 0.3, z * 0.3)) * Math.exp(-(((f - 0.9) / 0.65) ** 2))) - 0.13 * (1 - smooth(-0.8, 0.4, f)); // ploughed banks either side of a sunken trail
    heights[j * HN + i] = h;
  }
}
const groundY = (x, z) => bilinear(heights, HN, (x + 96) / HS, (z + 96) / HS);
const slopeAt = (x, z) => ({ x: (groundY(x + 0.6, z) - groundY(x - 0.6, z)) / 1.2, z: (groundY(x, z + 0.6) - groundY(x, z - 0.6)) / 1.2 });

/* ---------- things that stand beside the trails ---------- */
const beside = (id, s, side, turn = 0) => { const p = along(id, s, side); return { x: p.x, z: p.z, ry: Math.atan2(side * p.tz, -side * p.tx) + turn }; };
const ELVES = [beside('main', 14, -1.9), beside('north', 15, 1.75), beside('west', 11, -1.7), beside('east', 24, 1.75), beside('cross', 22, 1.3), beside('fall', 13, -1.4), beside('notch', 17, 1.2), beside('dead', 13, 0), beside('dip', 15, 1.4)];
const NUTS = [['main', 4.5], ['north', 1.5], ['west', 1.5], ['east', 1.5]].flatMap(([id, s]) => [-1, 1].map(k => beside(id, s, k * (LANES[id].w + 0.85), k * 0.35)));
const FALLEN = [['brook', 17], ['back', 14], ['dip', 24], ['long', 21], ['gully', 20]].map(([id, s]) => { const p = along(id, s); return { x: p.x, z: p.z, ry: p.yaw + 0.25 }; });
const kept = (x, z) => ELVES.some(e => Math.hypot(x - e.x, z - e.z) < 1.6) || NUTS.some(e => Math.hypot(x - e.x, z - e.z) < 1.5);

/* ---------- collision, sight, paths ---------- */
const Nav = (() => {
  const trees = [], boxes = [], N = HALF * 2;
  const buckets = new Map(), key = (x, z) => ((x + 100) >> 2) * 1000 + ((z + 100) >> 2);
  const cost = new Uint8Array(N * N).fill(1);
  function addCircle(x, z, r, tree, sight) {
    const c = { x, z, r, sight: sight ?? r, tree: !!tree }; if (tree) trees.push(c);
    const k = key(x, z); if (!buckets.has(k)) buckets.set(k, []); buckets.get(k).push(c); return c;
  }
  function addBox(x, z, hw, hd, ry = 0, blocksSight = true) { boxes.push({ x, z, hw, hd, c: Math.cos(ry), s: Math.sin(ry), blocksSight, r: Math.hypot(hw, hd) }); }
  const local = (b, x, z) => { const dx = x - b.x, dz = z - b.z; return [dx * b.c - dz * b.s, dx * b.s + dz * b.c]; };
  function near(x, z, cb) { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const b = buckets.get(key(x + i * 4, z + j * 4)); if (b) for (const c of b) cb(c); } }
  // Distance to the nearest wall, post or rock (not trees), up to a few metres
  function wallD(x, z) { let m = 9; near(x, z, o => { if (!o.tree) m = Math.min(m, Math.hypot(o.x - x, o.z - z) - o.r); }); for (const b of boxes) { if (Math.abs(x - b.x) > b.r + 3 || Math.abs(z - b.z) > b.r + 3) continue; const [u, v] = local(b, x, z); m = Math.min(m, Math.hypot(Math.max(0, Math.abs(u) - b.hw), Math.max(0, Math.abs(v) - b.hd))); } return m; }
  const cell = (x, z) => clamp(Math.floor(z + HALF), 0, N - 1) * N + clamp(Math.floor(x + HALF), 0, N - 1);
  function bake() {
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = i - HALF + 0.5, z = j - HALF + 0.5; let c = edge(x, z).d < 0.7 ? 0 : 1;
      if (c) near(x, z, o => { if (Math.hypot(o.x - x, o.z - z) < o.r + 0.5) c = o.tree ? (c ? 4 : 0) : 0; });
      if (c) for (const b of boxes) { if (Math.abs(x - b.x) > b.r + 1 || Math.abs(z - b.z) > b.r + 1) continue; const [u, v] = local(b, x, z); if (Math.abs(u) < b.hw + 0.5 && Math.abs(v) < b.hd + 0.5) c = 0; }
      if (c === 4 && wallD(x, z) < 0.85) c = 0; // too tight to squeeze between a trunk and a wall
      cost[j * N + i] = c;
    }
    // Close off pockets that nothing can walk into, or he will try to path from inside one and freeze.
    const seen = new Uint8Array(N * N), q = [cell(GX, 41)]; seen[q[0]] = 1;
    while (q.length) { const c = q.pop(); for (const n of [c - 1, c + 1, c - N, c + N]) if (n >= 0 && n < N * N && cost[n] && !seen[n]) { seen[n] = 1; q.push(n); } }
    for (let i = 0; i < N * N; i++) if (!seen[i]) cost[i] = 0;
  }
  const costAt = (x, z) => cost[cell(x, z)];
  // Push a circle out of everything solid. Returns true while brushing a tree.
  function collide(p, r) {
    let brush = false;
    for (let k = 0; k < 2; k++) {
      near(p.x, p.z, o => { const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz) || 0.001, m = o.r + r; if (o.tree && d < 1.05) brush = true; if (d < m) { p.x = o.x + dx / d * m; p.z = o.z + dz / d * m; } });
      for (const b of boxes) {
        if (Math.abs(p.x - b.x) > b.r + r || Math.abs(p.z - b.z) > b.r + r) continue;
        let [u, v] = local(b, p.x, p.z); const qu = clamp(u, -b.hw, b.hw), qv = clamp(v, -b.hd, b.hd), du = u - qu, dv = v - qv, d = Math.hypot(du, dv);
        if (d >= r) continue;
        if (d === 0) { const eu = b.hw + r - Math.abs(u), ev = b.hd + r - Math.abs(v); if (eu < ev) u += u < 0 ? -eu : eu; else v += v < 0 ? -ev : ev; } else { u = qu + du / d * r; v = qv + dv / d * r; }
        p.x = b.x + u * b.c + v * b.s; p.z = b.z - u * b.s + v * b.c;
      }
      const e = edge(p.x, p.z); if (e.d < r) { p.x += e.nx * (r - e.d); p.z += e.nz * (r - e.d); }
    }
    return brush;
  }
  // Does the line from a to b pass through a wall?
  function crosses(ax, az, bx, bz, sightOnly) {
    for (const b of boxes) if (b.blocksSight || !sightOnly) {
      const [au, av] = local(b, ax, az), [bu, bv] = local(b, bx, bz); if (!sightOnly && Math.abs(au) < b.hw + 0.05 && Math.abs(av) < b.hd + 0.05) continue; // starting on top of it, like a part on a bench
      let t0 = 0, t1 = 1, ok = true;
      for (const [a, d, h] of [[au, bu - au, b.hw], [av, bv - av, b.hd]]) { if (Math.abs(d) < 1e-6) { if (Math.abs(a) > h) ok = false; continue; } let p = (-h - a) / d, q = (h - a) / d; if (p > q) [p, q] = [q, p]; t0 = Math.max(t0, p); t1 = Math.min(t1, q); }
      if (ok && t0 < t1) return true;
    }
    return false;
  }
  // Can a see b? Trees, walls and hills block. A tree you are standing in only hides you if you crouch.
  function sight(ax, az, bx, bz, bHidden) {
    const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 0.001, ux = dx / L, uz = dz / L, seen = new Set(), ya = groundY(ax, az) + 1.9, yb = groundY(bx, bz) + (bHidden ? 0.8 : 1.5);
    for (let t = 1.5; t < L - 1; t += 1.5) if (groundY(ax + ux * t, az + uz * t) > lerp(ya, yb, t / L)) return false;
    for (let t = 0; t <= L + 2; t += 3) {
      let hit = false;
      near(ax + ux * Math.min(t, L), az + uz * Math.min(t, L), o => {
        if (hit || seen.has(o)) return; seen.add(o);
        if (Math.hypot(o.x - ax, o.z - az) < o.sight + 0.2) return;
        if (Math.hypot(o.x - bx, o.z - bz) < o.sight + 0.25) { if (bHidden && o.tree) hit = true; return; }
        const s = clamp((o.x - ax) * ux + (o.z - az) * uz, 0, L); if (Math.hypot(ax + ux * s - o.x, az + uz * s - o.z) < o.sight) hit = true;
      });
      if (hit) return false;
    }
    if (crosses(ax, az, bx, bz, true)) return false;
    return true;
  }
  // Straight walk without touching anything?
  function clear(ax, az, bx, bz) { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.4); for (let i = 0; i <= n; i++) if (costAt(lerp(ax, bx, i / n || 0), lerp(az, bz, i / n || 0)) !== 1) return false; return true; }
  // The closest walkable cell on this side of any wall
  function nearestOpen(x, z) { const c0 = cell(x, z); if (cost[c0]) return c0; let best = -1, bd = 1e9; for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) { const c = cell(x + i, z + j); if (!cost[c]) continue; const cx = c % N - HALF + 0.5, cz = ((c / N) | 0) - HALF + 0.5, d = Math.hypot(cx - x, cz - z); if (d < bd && !crosses(x, z, cx, cz)) { bd = d; best = c; } } return best; }
  const g = new Float32Array(N * N), from = new Int32Array(N * N), heap = [], hf = new Float32Array(N * N), done = new Uint8Array(N * N);
  function path(ax, az, bx, bz) {
    const s = nearestOpen(ax, az), e = nearestOpen(bx, bz); if (s < 0 || e < 0) return []; if (s === e) return [{ x: bx, z: bz }];
    g.fill(Infinity); done.fill(0); heap.length = 0;
    const ex = e % N, ey = (e / N) | 0, H = i => { const dx = Math.abs(i % N - ex), dy = Math.abs(((i / N) | 0) - ey); return dx + dy - 0.586 * Math.min(dx, dy); };
    const push = i => { let k = heap.push(i) - 1; while (k) { const p = (k - 1) >> 1; if (hf[heap[p]] <= hf[i]) break; heap[k] = heap[p]; k = p; } heap[k] = i; };
    const pop = () => { const top = heap[0], l = heap.pop(); if (!heap.length) return top; let k = 0; for (;;) { let c = 2 * k + 1; if (c >= heap.length) break; if (c + 1 < heap.length && hf[heap[c + 1]] < hf[heap[c]]) c++; if (hf[heap[c]] >= hf[l]) break; heap[k] = heap[c]; k = c; } heap[k] = l; return top; };
    g[s] = 0; hf[s] = H(s); from[s] = -1; push(s);
    while (heap.length) {
      const c = pop(); if (c === e) break; if (done[c]) continue; done[c] = 1; const cx = c % N, cy = (c / N) | 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        if (!i && !j) continue; const x = cx + i, y = cy + j; if (x < 0 || y < 0 || x >= N || y >= N) continue;
        const n = y * N + x; if (!cost[n] || done[n] || (i && j && (!cost[cy * N + x] || !cost[y * N + cx]))) continue;
        const ng = g[c] + (i && j ? 1.414 : 1) * cost[n]; if (ng < g[n]) { g[n] = ng; from[n] = c; hf[n] = ng + H(n); push(n); }
      }
    }
    if (g[e] === Infinity) return [];
    const out = []; for (let c = e; c !== s && c >= 0; c = from[c]) out.push({ x: c % N - HALF + 0.5, z: ((c / N) | 0) - HALF + 0.5 }); return out.reverse();
  }
  return { trees, wallD, addCircle, addBox, bake, collide, sight, clear, path, costAt, near };
})();
