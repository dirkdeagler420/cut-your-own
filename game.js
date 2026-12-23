const Game = {};
(() => {
  const $ = (id) => document.getElementById(id);
  const store = { get(k, d) {
    var _a;
    try {
      return (_a = JSON.parse(localStorage.getItem("cyo-" + k))) != null ? _a : d;
    } catch (e) {
      return d;
    }
  }, set(k, v) {
    try {
      localStorage.setItem("cyo-" + k, JSON.stringify(v));
    } catch (e) {
    }
  } };
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const touch = matchMedia("(pointer: coarse)").matches;
  const opt = { vol: 0.8, sens: 1, bright: 1.2, caps: true, ...store.get("opt", {}) };
  const LEVEL = {
    // him: how fast he goes, how quickly he notices, how long he remembers.
    // farm: everything else that makes a run hard. Times in seconds, distances in metres. On Nice the torch never fades.
    nice: {
      him: { patrol: 1.9, search: 2.9, chase: 3.9, anger: 0.1, notice: 0.65, memory: 2.2, track: 4, stalk: 0.32, windup: 1.4, stun: 5 },
      farm: { parts: ["keys", "battery", "gas"], breath: 6.2, rest: 8, balls: 3, carry: 5, onTrees: 16, watchers: 5, stir: 25, torch: Infinity, warm: 1, fix: 6.5, elf: 3.1, elfCool: 26, elfShout: 22, scream: 46 }
    },
    naughty: {
      him: { patrol: 2.4, search: 3.4, chase: 4.25, anger: 0.12, notice: 1, memory: 3, track: 12, stalk: 0.55, windup: 1.1, stun: 4 },
      farm: { parts: ["keys", "battery", "plugs", "gas"], breath: 5.2, rest: 10, balls: 2, carry: 3, onTrees: 9, watchers: 10, stir: 15, torch: 75, warm: 40, fix: 10, elf: 3.7, elfCool: 18, elfShout: 32, scream: 60 }
    }
  };
  let level = "naughty", cfg = LEVEL.naughty.him, FARM = LEVEL.naughty.farm;
  const PARTS = [
    { id: "keys", name: "the keys", icon: '<circle cx="12" cy="19" r="7"/><path d="M19 19h15M28 19v6M33 19v5"/>' },
    { id: "battery", name: "the battery", icon: '<path d="M5 13h28v18H5zM10 13V8h5v5M23 13V8h5v5M10 21h6M22 21h6M25 18v6"/>' },
    { id: "plugs", name: "the spark plugs", icon: '<path d="M15 4h8v5h-8zM13 9h12v9H13zM10 18h18v6H10zM15 24h8v8h-8zM19 32v3h6"/>' },
    { id: "gas", name: "the gas can", icon: '<path d="M8 13h17l5 6v14H8zM13 13V8h8v5M27 14l6-7M14 20l9 9M23 20l-9 9"/>' }
  ];
  $("parts").innerHTML = PARTS.map((p) => `<svg viewBox="0 0 38 38" id="p-${p.id}"><title>${p.name}</title>${p.icon}</svg>`).join("");
  let renderer, scene, cam, W, S, post, torch, torchTarget, moon, hemi, santaLight, santaRim, pool, puffs = [], puffT = 1, comic = 0, slamT = 0, tauntT = 6, moonAt = { x: 999, z: 0, t: 0 }, watchers = [], stock = [], items = [], baubles = [], shots = [], shards = [], state = "load";
  const P = { x: 0, z: 43, yaw: 0, pitch: 0, crouch: false, light: true, lungs: 1, tired: false, time: 0, prints: [], pid: 0, balls: 3, found: 0, eye: 1.65, phase: 0, foot: 1, rest: 0, brushT: 0, spotted: 0, thrown: 0, fix: 0, crankT: 0 };
  Game.P = P;
  const keys = {}, stick = { x: 0, y: 0 };
  let creakT = 9, lockAt = 0, locked = false, dragging = false, useHeld = false, threat = 0, near = 0, heartT = 0, breathT = 0, breathOut = false, capT = 0, sayT = 0, bellT = 0, scene_t = 0, shake = 0, flick = 1, fadeTo = 0, fade = 0, mapOpen = false, script = [], quietT = 0;
  function makePost() {
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), s2 = new THREE.Scene(), c2 = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    quad.frustumCulled = false;
    s2.add(quad);
    const o = { type: GLO.ldr ? THREE.UnsignedByteType : THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    const main = new THREE.WebGLRenderTarget(4, 4, { ...o, samples: touch ? 0 : 4 }), a = new THREE.WebGLRenderTarget(4, 4, { ...o, depthBuffer: false }), b = a.clone();
    const vs = "varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}", mat = (fs, un) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: "varying vec2 u;" + fs, uniforms: un, depthTest: false, depthWrite: false });
    const bright = mat("uniform sampler2D t;void main(){vec3 c=texture2D(t,u).rgb;" + (GLO.ldr ? "c*=c*4.;" : "") + "c=min(c,vec3(6.));float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.55,1.3,l)" + (GLO.ldr ? "*.25" : "") + ",1.);}", { t: { value: main.texture } });
    const blur = mat("uniform sampler2D t;uniform vec2 d;void main(){vec3 c=texture2D(t,u).rgb*.2;for(int i=1;i<6;i++){float f=float(i),w=.2*exp(-f*f*.11);c+=(texture2D(t,u+d*f).rgb+texture2D(t,u-d*f).rgb)*w;}gl_FragColor=vec4(c*.72,1.);}", { t: { value: null }, d: { value: new THREE.Vector2() } });
    const fin = mat(
      `uniform sampler2D t,g;uniform float time,dread,bright,asp,ca,comic;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){vec2 q=u-.5;float r=dot(q,q);vec2 o=q*r*ca*(.012+dread*.03);
      vec3 c=vec3(texture2D(t,u+o).r,texture2D(t,u).g,texture2D(t,u-o).b);${GLO.ldr ? "c*=c*4.;" : ""}c+=texture2D(g,u).rgb*${GLO.ldr ? "3.6" : ".9"};
      c*=bright;c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);
      float l=dot(c,vec3(.3,.59,.11));c=max(mix(vec3(l),c,1.22),0.);
      c+=vec3(-.004,.006,.016)*(1.-smoothstep(0.,.25,l));c*=mix(vec3(1.),vec3(1.07,1.,.9),smoothstep(.2,.8,l)); // cold shadows, warm highlights
      vec2 v=q*vec2(min(asp,1.35),1.);c*=1.-smoothstep(.17,.86,length(v))*(.76+dread*.14);c+=vec3(.045,.0,.0)*dread*dread*smoothstep(.34,.8,length(v));
      if(comic>.01){float a=atan(q.y,q.x*asp),e=length(q*vec2(min(asp,1.4),1.));
        float ray=step(.55,h(vec2(floor(a*26.),7.)))*smoothstep(.34,.62,e);vec2 g=fract(gl_FragCoord.xy/7.)-.5;float dots=smoothstep(.08,-.02,length(g)-.62*smoothstep(.2,.75,e));
        c=mix(c,vec3(.75,.02,.03),comic*max(ray,dots*.8)*smoothstep(.2,.5,e));}
      c=pow(clamp(c,0.,1.),vec3(1./2.2));c+=(h(u*917.+time)-.5)*(.035+dread*.03);gl_FragColor=vec4(c,1.);}`,
      { t: { value: main.texture }, g: { value: a.texture }, time: { value: 0 }, dread: { value: 0 }, bright: { value: 1 }, asp: { value: 1 }, ca: { value: calm ? 0 : 1 }, comic: { value: 0 } }
    );
    const pass = (m, to) => {
      quad.material = m;
      renderer.setRenderTarget(to);
      renderer.render(s2, c2);
    };
    return {
      fin,
      size(w, h) {
        main.setSize(w, h);
        a.setSize(w >> 2, h >> 2);
        b.setSize(w >> 2, h >> 2);
        fin.uniforms.asp.value = w / h;
      },
      draw() {
        renderer.setRenderTarget(main);
        renderer.render(scene, cam);
        pass(bright, a);
        const iw = 1 / a.width, ih = 1 / a.height;
        for (const k of [1, 2.2]) {
          blur.uniforms.t.value = a.texture;
          blur.uniforms.d.value.set(iw * k, 0);
          pass(blur, b);
          blur.uniforms.t.value = b.texture;
          blur.uniforms.d.value.set(0, ih * k);
          pass(blur, a);
        }
        pass(fin, null);
      }
    };
  }
  let dpr = Math.min(devicePixelRatio || 1, touch ? 1.25 : 1.5), weak = false, topDpr = Math.min(devicePixelRatio || 1, touch ? 1.75 : 1.5), lowDpr = 0.6;
  function setShadows(on2) {
    moon.castShadow = torch.castShadow = on2;
    moonAt.x = 999;
    torch.shadow.needsUpdate = on2;
    $("shade").checked = on2;
  }
  function resize() {
    const w = innerWidth || 1, h = innerHeight || 1;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    cam.fov = w < h ? 80 : 65;
    cam.updateProjectionMatrix();
    post.size(Math.round(w * dpr), Math.round(h * dpr));
    W.snowU.px.value = h * dpr;
  }
  async function boot() {
    try {
      await Promise.race([document.fonts.load('700 40px "Mountains of Christmas"'), new Promise((r) => setTimeout(r, 2500))]);
    } catch (e) {
    }
    await new Promise((r) => setTimeout(r, 30));
    try {
      renderer = new THREE.WebGLRenderer({ canvas: $("view"), powerPreference: "high-performance" });
    } catch (e) {
      $("status").textContent = "This game needs WebGL, and this browser has it turned off.";
      return;
    }
    oldGraphics(renderer);
    weak = touch && GLO.one;
    if (touch) lightShadows(renderer);
    if (weak) {
      dpr = Math.min(dpr, 1);
      topDpr = 1;
      lowDpr = 0.5;
    }
    if (opt.shade === void 0) opt.shade = !weak;
    $("view").addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      if (state === "play") pause();
      $("lost").hidden = false;
    });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(1843752, 0.049);
    scene.background = new THREE.Color(329739);
    cam = new THREE.PerspectiveCamera(68, 1, 0.08, 140);
    cam.rotation.order = "YXZ";
    scene.add(cam);
    W = buildWorld(scene, renderer, touch, weak);
    S = buildSanta(scene, W);
    Game.S = S;
    Game.W = W;
    hemi = new THREE.HemisphereLight(5930928, 2367532, 0.3);
    moon = new THREE.DirectionalLight(8366320, 1.15);
    scene.add(hemi, moon, moon.target);
    {
      const n = weak ? 512 : touch ? 1024 : 1536, w = touch ? 21 : 25, c = moon.shadow.camera;
      moon.shadow.mapSize.set(n, n);
      c.left = c.bottom = -w;
      c.right = c.top = w;
      c.near = 10;
      c.far = 130;
      moon.shadow.bias = -15e-4;
      moon.shadow.normalBias = 0.05;
      moon.shadow.autoUpdate = false;
    }
    torch = new THREE.SpotLight(16772299, 0, 38, 0.44, 0.7, 0.75);
    if (!touch) torch.map = cookie();
    torch.shadow.mapSize.set(touch ? 512 : 1024, touch ? 512 : 1024);
    if (touch) {
      torch.shadow.autoUpdate = false;
      torch.shadow.focus = 1.25;
      const sh = torch.shadow, up = sh.updateMatrices;
      sh.updateMatrices = (l) => {
        const d = l.distance;
        l.distance = 20;
        up.call(sh, l);
        l.distance = d;
      };
      const b = new THREE.Box3(), q = new THREE.Sphere();
      S.root.traverse((o) => {
        if (o.isMesh && o.castShadow) {
          b.setFromObject(o).getBoundingSphere(q);
          if (q.radius < 0.17) o.castShadow = false;
        }
      });
    }
    torch.shadow.camera.near = 0.25;
    torch.shadow.bias = -2e-3;
    torch.shadow.normalBias = 0.02;
    setShadows(opt.shade);
    torchTarget = new THREE.Object3D();
    torch.target = torchTarget;
    scene.add(torch, torchTarget);
    santaLight = new THREE.PointLight(16726562, 3, 7, 1.6);
    scene.add(santaLight);
    santaRim = new THREE.PointLight(3014576, 4, 6, 1.5);
    scene.add(santaRim);
    pool = Array.from({ length: weak ? 3 : touch ? 4 : 8 }, () => {
      const l = new THREE.PointLight(16777215, 0, 10, 1.4);
      scene.add(l);
      return l;
    });
    {
      const g = W.snowmen[0].g.clone();
      g.scale.setScalar(1.12);
      g.rotation.set(0, 0, 0);
      g.visible = false;
      scene.add(g);
      stray.g = g;
      S.animate(1e-3);
      const b = S.root.clone();
      b.traverse((o) => {
        if (o.isMesh) o.castShadow = false;
      });
      b.rotation.set(0, 0, 0);
      b.visible = false;
      scene.add(b);
      ghost.g = b;
      ghost.head = b.getObjectByName("head");
    }
    const eg = new THREE.SphereGeometry(1, 8, 6);
    for (let i = 0; i < LEVEL.naughty.farm.watchers; i++) {
      const g = new THREE.Group(), t = new THREE.Mesh(W.treeGeo, W.treeMat), m = new THREE.MeshBasicMaterial({ color: 16752688, transparent: true });
      t.castShadow = true;
      t.scale.set(1.02, 0.98, 1.02);
      g.add(t);
      for (const s of [-1, 1]) {
        const e = new THREE.Mesh(eg, m);
        e.position.set(s * 0.14, 1.62, 1);
        e.scale.set(0.045, 0.026, 0.02);
        e.rotation.z = s * 0.35;
        g.add(e);
      }
      g.visible = false;
      scene.add(g);
      watchers.push({ g, m, x: 0, z: 0, t: 0, on: false, glow: 0 });
    }
    items = stock = PARTS.map((p) => ({ ...p, g: partModel(p.id), taken: false, at: null }));
    stock.forEach((i) => scene.add(i.g));
    const ballG = new THREE.SphereGeometry(0.085, 14, 10);
    Game.ballM = new THREE.MeshStandardMaterial({ color: 13773342, metalness: 0.65, roughness: 0.2, emissive: 7999240, emissiveIntensity: 0.9 });
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(ballG, Game.ballM);
      scene.add(m);
      baubles.push({ m, on: false });
    }
    Game.ballG = ballG;
    Game.shardG = new THREE.TetrahedronGeometry(0.03);
    {
      const map = canvasTex(64, 64, (g) => {
        const q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        q.addColorStop(0, "rgba(255,255,255,.55)");
        q.addColorStop(1, "rgba(255,255,255,0)");
        g.fillStyle = q;
        g.fillRect(0, 0, 64, 64);
      });
      for (let i = 0; i < 5; i++) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: 11452368, transparent: true, opacity: 0, depthWrite: false, fog: false }));
        scene.add(s);
        puffs.push({ s, t: 9, v: new THREE.Vector3() });
      }
    }
    Game.info = () => renderer.info;
    post = makePost();
    post.fin.uniforms.bright.value = opt.bright;
    resize();
    addEventListener("resize", resize);
    reset();
    toMenu();
    moonSetup();
    warm();
    for (const b of ["nice", "naughty"]) $(b).disabled = false;
    status();
    requestAnimationFrame(loop);
  }
  const best = (l) => l === "nice" ? store.get("best", {}).nice : store.get("record", 0);
  function status() {
    const f = (l) => best(l) ? `Best escape on ${l[0].toUpperCase() + l.slice(1)}: ${clock(best(l))}. ` : "";
    $("status").textContent = f("nice") + f("naughty") + "Contains jump scares. Best with headphones.";
  }
  const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  function cookie() {
    return canvasTex(256, 256, (g) => {
      const q = g.createRadialGradient(128, 128, 0, 128, 128, 126);
      q.addColorStop(0, "#fff");
      q.addColorStop(0.24, "#fff6e2");
      q.addColorStop(0.36, "#a89a80");
      q.addColorStop(0.5, "#d8c8a4");
      q.addColorStop(0.72, "#6b5b45");
      q.addColorStop(0.9, "#3a2c1c");
      q.addColorStop(1, "#000");
      g.fillStyle = q;
      g.fillRect(0, 0, 256, 256);
      g.globalAlpha = 0.16;
      for (let i = 0; i < 26; i++) {
        g.strokeStyle = i % 2 ? "#000" : "#fff";
        g.lineWidth = R(1, 5);
        g.beginPath();
        g.arc(128 + R(-14, 14), 128 + R(-14, 14), R(30, 118), R(0, 6), R(6, 9));
        g.stroke();
      }
    });
  }
  function partModel(id) {
    const g = new THREE.Group(), std = (c, o) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, ...o }), _ = 0;
    const k = new Kit(g), m = (c, o) => std(c, o);
    if (id === "keys") {
      const y = m(12161596, { metalness: 0.85, roughness: 0.3 }), t = m(8198678);
      k.add(new THREE.TorusGeometry(0.07, 7e-3, 8, 26).rotateX(1.57), y, 0, 0.02, 0);
      for (const a of [-0.35, 0.3, 0.8]) {
        k.at(0, 0.025, 0, 0, a);
        k.add(lathe([[0.012, -4e-3], [0.034, -4e-3], [0.036, 0], [0.034, 4e-3], [0.012, 4e-3]], 18), y, 0.1, 0, 0);
        k.add(rbox(0.13, 7e-3, 0.014, 3e-3), y, 0.19, 0, 0);
        for (let i = 0; i < 4; i++) k.add(rbox(0.012, 6e-3, 0.012 + i % 2 * 8e-3, 2e-3), y, 0.2 + i * 0.015, 0, 0.01);
      }
      k.at(0, 0.02, 0, 0, 2.4).add(rbox(0.14, 0.016, 0.06, 0.012), t, 0.15, 0, 0);
      k.at();
    }
    if (id === "battery") {
      const c = m(1316120, { roughness: 0.4 }), l = m(9408402, { metalness: 0.85, roughness: 0.4 });
      k.add(rbox(0.36, 0.19, 0.2, 0.018), c, 0, 0.1, 0);
      k.add(rbox(0.37, 0.05, 0.21, 0.014), m(9248536), 0, 0.215, 0);
      for (let i = 0; i < 6; i++) k.add(lathe([[0, 0.02], [0.016, 0.018], [0.018, 0]], 12), c, -0.13 + i * 0.052, 0.24, -0.045);
      for (const s of [-1, 1]) {
        k.add(lathe([[0, 0.05], [0.014, 0.05], [0.018, 0]], 12), l, s * 0.13, 0.24, 0.05);
        k.add(limb([[s * 0.13, 0.285, 0.05], [s * 0.19, 0.33, 0.07], [s * 0.24, 0.2, 0.1], [s * 0.22, 0.03, 0.14]], 0.011, 14, 7), s > 0 ? m(10821656) : c);
      }
    }
    if (id === "plugs") {
      const w = m(15328470, { roughness: 0.25 }), l = m(10132124, { metalness: 0.9, roughness: 0.3 }), c = m(9248536, { roughness: 0.8 });
      k.add(rbox(0.32, 0.05, 0.2, 0.01), c, 0, 0.025, 0);
      for (let i = 0; i < 4; i++) {
        k.at(-0.11 + i * 0.073, 0.075, -0.09, 0, 0);
        k.add(lathe([[0, 0], [9e-3, 0], [9e-3, 0.02], [0.014, 0.025], [0.016, 0.08], [0.014, 0.085], [0.016, 0.09], [0.02, 0.1], [0.02, 0.105]], 14).rotateX(1.5708), w);
        k.add(lathe([[0.027, 0.1], [0.027, 0.125], [0.016, 0.13], [0.014, 0.17], [0, 0.17]], 6).rotateX(1.5708), l);
        k.add(limb([[0.012, 0, 0.165], [0.012, 0, 0.187], [-4e-3, 0, 0.187]], 3e-3, 6, 5), l);
      }
      k.at();
    }
    if (id === "gas") {
      const c = std(16777215, { map: W.M.red.map, bumpMap: W.M.red.bumpMap, bumpScale: 1.5, metalness: 0.2 }), d = m(11044396);
      k.add(rbox(0.34, 0.4, 0.16, 0.045), c, 0, 0.2, 0);
      for (const z of [-0.082, 0.082]) for (const q of [-1, 1]) k.add(limb([[-0.12 * q, 0.07, z], [0, 0.2, z * 1.06], [0.12 * q, 0.33, z]], 0.01, 8, 6), c);
      for (const z of [-0.045, 0, 0.045]) k.add(limb([[-0.09, 0.39, z], [-0.075, 0.455, z], [0.03, 0.46, z], [0.05, 0.39, z]], 0.011, 12, 7), c);
      k.add(limb([[0.12, 0.38, 0], [0.15, 0.44, 0], [0.22, 0.5, 0], [0.32, 0.53, 0]], (t) => 0.024 - t * 8e-3, 12, 10), d);
      k.add(new THREE.TorusGeometry(0.026, 8e-3, 6, 14), d, 0.13, 0.415, 0, 1.2, 0.5, 0);
    }
    k.done();
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(64, 64, (c) => {
      const q = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      q.addColorStop(0, "rgba(255,214,140,.9)");
      q.addColorStop(0.3, "rgba(255,190,100,.25)");
      q.addColorStop(1, "rgba(255,190,100,0)");
      c.fillStyle = q;
      c.fillRect(0, 0, 64, 64);
    }), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.position.y = 0.2;
    halo.scale.setScalar(1.1);
    g.add(halo);
    g.userData.halo = halo;
    return g;
  }
  function reset() {
    Object.assign(P, { x: GX + 0.4, z: 43.1, gy: groundY(GX + 0.4, 43.1), yaw: 0.22, pitch: 0, crouch: false, light: true, lungs: 1, tired: false, time: 0, prints: [], pid: 0, balls: FARM.balls, cell: 1, found: 0, eye: 1.65, spotted: 0, thrown: 0, fix: 0, crankT: 0 });
    Object.assign(cam, { near: 0.08 });
    torch.color.set(16772299);
    scene.fog.density = 0.049;
    threat = 0;
    near = 0;
    shake = 0;
    comic = 0;
    tauntT = 14;
    moonAt.x = 999;
    $("slam").className = "off";
    W.elves.forEach((e) => {
      e.on = 0;
      e.cool = 0;
    });
    mapOpen = false;
    script = [];
    quietT = 0;
    useHeld = false;
    scene_t = 0;
    $("t-duck").classList.remove("on");
    W.clearPrints();
    W.truck.position.set(TRUCK.x, W.truckY, TRUCK.z);
    W.gate.forEach((g) => g.rotation.set(0, 0, 0));
    W.forest.far = W.forest.range;
    W.chain.visible = true;
    W.headlamps.color.set(2763302);
    W.tails.color.set(9047304);
    items = stock.filter((i) => {
      const on2 = FARM.parts.includes(i.id);
      i.g.visible = on2;
      $("p-" + i.id).style.display = on2 ? "" : "none";
      return on2;
    });
    $("cold").hidden = FARM.torch === Infinity;
    let pick;
    do {
      pick = [...PLACES].sort(() => Math.random() - 0.5).slice(0, items.length);
    } while (pick.filter((p) => p.z > 20).length > 1 || pick.every((p) => p.x > -20) || pick.every((p) => p.x < 20));
    items.forEach((it, i) => {
      it.at = pick[i];
      it.taken = false;
      const s = W.spots[pick[i].id];
      it.g.position.set(...s);
      it.g.visible = true;
      it.g.rotation.y = Math.random() * 6;
    });
    const lanes = Nav.trees.filter((t) => {
      if (t.r < 0.35 || laneD(t.x, t.z) > 1.9) return false;
      const x = laneD(t.x - 0.6, t.z) - laneD(t.x + 0.6, t.z), z = laneD(t.x, t.z - 0.6) - laneD(t.x, t.z + 0.6), l = Math.hypot(x, z) || 1, d = t.sight * 1.2 + 0.12;
      t.out = [x / l * d, z / l * d];
      return true;
    }).sort(() => Math.random() - 0.5);
    baubles.forEach((b, i) => {
      if (i >= FARM.onTrees) {
        b.on = b.m.visible = false;
        b.x = 999;
        return;
      }
      const t = lanes.find((t2) => !baubles.slice(0, i).some((o) => Math.hypot(o.x - t2.x, o.z - t2.z) < 15)) || lanes[i];
      b.x = t.x + t.out[0];
      b.z = t.z + t.out[1];
      b.on = true;
      b.m.visible = true;
      b.m.position.set(b.x, groundY(b.x, b.z) + 1.2, b.z);
    });
    for (const s of [...shots, ...shards]) scene.remove(s.m);
    shots = [];
    shards = [];
    watchers.forEach((w, i) => {
      w.on = i < FARM.watchers;
      w.g.visible = w.on;
      w.t = Math.random() * 3;
      if (w.on) reseat(w, 24);
    });
    resetTricks();
    S.reset();
    S.place(PLACE.sleigh.x, PLACE.sleigh.z + 4, 0);
    S.awake = true;
    hud();
  }
  function reseat(w, min) {
    for (let i = 0; i < 80; i++) {
      const x = (Math.random() - 0.5) * 104, z = (Math.random() - 0.5) * 100;
      if (Math.hypot(x - P.x, z - P.z) > min && Nav.costAt(x, z) === 1 && edge(x, z).d > 2 && !inClearing(x, z, 2)) {
        w.x = x;
        w.z = z;
        break;
      }
    }
    w.g.position.set(w.x, groundY(w.x, w.z), w.z);
    w.g.rotation.y = Math.atan2(P.x - w.x, P.z - w.z);
  }
  function show(id) {
    for (const k of ["menu", "pause", "end"]) $(k).hidden = k !== id;
    $("hud").hidden = !!id;
    $("touch").hidden = !touch || !!id;
  }
  function toMenu() {
    state = "menu";
    resetTricks();
    show("menu");
    S.speed = 0;
    card(cardN + 1);
    moonAt.x = 999;
    S.state = "patrol";
    threat = 0;
    items.forEach((i) => i.g.visible = false);
    watchers.forEach((w) => w.g.visible = false);
    status();
  }
  function start(l = level) {
    level = l;
    cfg = LEVEL[l].him;
    FARM = LEVEL[l].farm;
    Sound.init();
    Sound.setVolume(opt.vol);
    reset();
    state = "play";
    show(null);
    lock();
    fade = 1;
    fadeTo = 0;
    cam.clearViewOffset();
    resize();
    $("view").focus();
    script = [[1.2, (level === "nice" ? "Keys, battery, gas can." : "Keys, battery, spark plugs, gas can.") + " They have to be somewhere on this farm."], [6.5, touch ? "The big lit tree marks the middle. Tap Map to see the rest." : "The big lit tree marks the middle. Press M for the farm map."], [13, "Sleigh bells. In the dark. That is fine. That is probably fine."]];
  }
  function lock() {
    var _a, _b, _c;
    if (touch) return;
    try {
      const r = (_b = (_a = $("view")).requestPointerLock) == null ? void 0 : _b.call(_a);
      (_c = r == null ? void 0 : r.catch) == null ? void 0 : _c.call(r, () => {
      });
    } catch (e) {
    }
  }
  function pause() {
    var _a;
    if (state !== "play") return;
    state = "pause";
    show("pause");
    Sound.suspend();
    (_a = document.exitPointerLock) == null ? void 0 : _a.call(document);
    $("resume").focus();
  }
  function resume() {
    state = "play";
    show(null);
    Sound.resume();
    lock();
    for (const k in keys) keys[k] = false;
    $("view").focus();
  }
  function say(t, secs = 4.5) {
    $("say").textContent = t;
    $("say").style.opacity = 1;
    sayT = secs;
  }
  function caption(t, x, z) {
    if (!opt.caps) return;
    $("cap").textContent = t + (x === void 0 ? "" : ", " + where(x, z));
    $("cap").style.opacity = 1;
    capT = 2.6;
  }
  function where(x, z) {
    const a = Math.atan2(x - P.x, z - P.z) - (P.yaw + Math.PI), r = Math.atan2(Math.sin(a), Math.cos(a));
    return Math.abs(r) < 0.7 ? "ahead" : Math.abs(r) > 2.4 ? "behind you" : r > 0 ? "to your left" : "to your right";
  }
  const LINES = {
    prowl: ["Who has been trampling my seedlings?", "I know when you are awake!", "Fresh cut! Two for one!", "Come out, come out, my little sapling!", "All trees must be paid for. All of them.", "Mind the needles, dear!"],
    chase: ["Hold still! Just a little off the top!", "You would look lovely with a star on!", "No refunds!", "Timberrrr!", "I made a list! You are the list!", "Gift wrapping is free!"],
    lost: ["Fine. I will check the list twice.", "Playing hard to net, are we?", "You will shed eventually. They all do."],
    // What he says once you have started taking things. Less of an act.
    creep: ["There is a space in row nine. It is exactly your height.", "You left your back door on the latch. I locked it for you.", "You sleep on your left side. I always thought that was sweet.", "I still have every letter you wrote me.", "You have been walking in circles, dear. I did not like to say.", "The last one only cried for a minute.", "I am not looking for you. I know where you are.", "Do not mind the snowmen. They were customers."],
    stun: ["My jolly eye!", "That was a family heirloom!", "Oh, you are SO off the list!"]
  };
  const pickLine = (k) => {
    const a = LINES[k];
    const l = a.shift();
    a.push(l);
    return l;
  };
  Object.values(LINES).forEach((a) => a.sort(() => Math.random() - 0.5));
  function taunt(k, force) {
    if (!force && tauntT > 0) return;
    if (k === "prowl" && (P.found || P.spotted > 1) && Math.random() < 0.75) k = "creep";
    tauntT = k === "prowl" || k === "creep" ? 13 : 6.5;
    say(`Santa: "${pickLine(k)}"`, 3.2);
    Sound.mutter(S.x, S.z, k === "chase");
  }
  function slam(t, secs = 1.3, top = 30) {
    const e = $("slam");
    e.style.top = top + "%";
    e.textContent = t;
    e.className = "";
    void e.offsetWidth;
    e.className = "on";
    slamT = secs;
  }
  function hud() {
    items.forEach((i) => $("p-" + i.id).classList.toggle("got", i.taken));
    $("balls").innerHTML = "<i></i>".repeat(P.balls);
  }
  const view = $("view");
  addEventListener("keydown", (e) => {
    if (e.target.tagName === "INPUT") {
      if (e.code !== "Escape") return;
    }
    if (state === "play" && /^(Arrow|Space|Tab)/.test(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys[e.code] = true;
    if (state === "play") {
      if (e.code === "KeyC") duck();
      if (e.code === "KeyF") toggleTorch();
      if (e.code === "KeyG" || e.code === "Space") toss();
      if (e.code === "KeyM" || e.code === "Tab") toggleMap();
      if (e.code === "KeyE") {
        useHeld = true;
        use();
      }
      if (e.code === "Escape" || e.code === "KeyP") pause();
    } else if (state === "pause" && (e.code === "Escape" || e.code === "KeyP")) resume();
  });
  addEventListener("keyup", (e) => {
    keys[e.code] = false;
    if (e.code === "KeyE") useHeld = false;
  });
  addEventListener("blur", () => {
    for (const k in keys) keys[k] = false;
    useHeld = false;
    pause();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pause();
  });
  document.addEventListener("pointerlockchange", () => {
    const was = locked;
    locked = document.pointerLockElement === view;
    lockAt = performance.now();
    if (was && !locked && state === "play") pause();
  });
  const look = (dx, dy, k) => {
    P.yaw -= dx * k * opt.sens;
    P.pitch = clamp(P.pitch - dy * k * opt.sens, -1.35, 1.35);
  };
  let downAt = null;
  view.addEventListener("mousedown", (e) => {
    if (state !== "play" || touch) return;
    if (locked) {
      toss();
      return;
    }
    dragging = true;
    downAt = [e.clientX, e.clientY, performance.now()];
    lock();
  });
  addEventListener("mouseup", (e) => {
    if (dragging && !locked && downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) < 5 && performance.now() - downAt[2] < 250 && state === "play") toss();
    dragging = false;
  });
  addEventListener("mousemove", (e) => {
    if (state === "play" && (locked || dragging) && performance.now() - lockAt > 120) look(clamp(e.movementX, -200, 200), clamp(e.movementY, -200, 200), 22e-4);
  });
  view.addEventListener("contextmenu", (e) => e.preventDefault());
  const fingers = {};
  const TOUCH = { pointerdown: "touchstart", pointermove: "touchmove", pointerup: "touchend", pointercancel: "touchcancel" };
  const on = (el, type, fn) => {
    if (window.PointerEvent) {
      el.addEventListener(type, fn);
      return;
    }
    if (TOUCH[type]) el.addEventListener(TOUCH[type], (e) => {
      if (e.cancelable && state === "play") e.preventDefault();
      for (const t of Array.from(e.changedTouches)) fn({ pointerType: "touch", pointerId: t.identifier, clientX: t.clientX, clientY: t.clientY, preventDefault() {
      } });
    }, { passive: false });
  };
  for (const n of ["gesturestart", "touchmove"]) document.addEventListener(n, (e) => {
    if (state === "play" && e.cancelable) e.preventDefault();
  }, { passive: false });
  document.addEventListener("touchend", () => {
    if (state === "play") Sound.resume();
  }, { passive: true });
  on(view, "pointerdown", (e) => {
    if (e.pointerType === "mouse" || state !== "play") return;
    const left = e.clientX < innerWidth * 0.45 && !Object.values(fingers).some((f) => f.left);
    fingers[e.pointerId] = { left, x: e.clientX, y: e.clientY };
    if (left) {
      const s = $("stick");
      s.style.display = "block";
      s.style.left = e.clientX + "px";
      s.style.top = e.clientY + "px";
    }
    try {
      view.setPointerCapture(e.pointerId);
    } catch (e2) {
    }
  });
  on(view, "pointermove", (e) => {
    const f = fingers[e.pointerId];
    if (!f) return;
    if (f.left) {
      let dx = (e.clientX - f.x) / 52, dy = (e.clientY - f.y) / 52;
      const l = Math.hypot(dx, dy);
      if (l > 1) {
        dx /= l;
        dy /= l;
      }
      stick.x = dx;
      stick.y = dy;
      $("stick").firstElementChild.style.transform = `translate(${dx * 40}px,${dy * 40}px)`;
    } else {
      look(e.clientX - f.x, e.clientY - f.y, 55e-4);
      f.x = e.clientX;
      f.y = e.clientY;
    }
  });
  for (const n of ["pointerup", "pointercancel"]) on(view, n, (e) => {
    const f = fingers[e.pointerId];
    if (f == null ? void 0 : f.left) {
      stick.x = stick.y = 0;
      $("stick").style.display = "none";
      $("stick").firstElementChild.style.transform = "";
    }
    delete fingers[e.pointerId];
  });
  const tap = (id, fn, up) => {
    on($(id), "pointerdown", (e) => {
      e.preventDefault();
      fn();
    });
    if (up) for (const n of ["pointerup", "pointercancel", "pointerleave"]) on($(id), n, up);
  };
  tap("t-run", () => {
    stick.run = !stick.run;
    $("t-run").classList.toggle("on", stick.run);
  });
  tap("t-duck", () => duck());
  tap("t-throw", () => toss());
  tap("t-light", () => toggleTorch());
  tap("t-map", () => toggleMap());
  tap("t-pause", () => pause());
  tap("t-use", () => {
    useHeld = true;
    use();
  }, () => {
    useHeld = false;
  });
  $("nice").onclick = () => start("nice");
  $("naughty").onclick = () => start("naughty");
  $("again").onclick = () => start();
  $("resume").onclick = resume;
  $("quit").onclick = $("home").onclick = () => {
    Sound.resume();
    reset();
    toMenu();
  };
  for (const [id, k] of [["vol", "vol"], ["sens", "sens"], ["bright", "bright"]]) {
    $(id).value = opt[k];
    $(id).oninput = () => {
      opt[k] = +$(id).value;
      store.set("opt", opt);
      Sound.setVolume(opt.vol);
      if (post) {
        post.fin.uniforms.bright.value = opt.bright;
        if (state === "pause") post.draw();
      }
    };
  }
  $("shade").onchange = () => {
    opt.shade = $("shade").checked;
    store.set("opt", opt);
    setShadows(opt.shade);
    pace.keep = opt.shade;
    pace.before = 0;
    pace.n = -30;
    pace.sum = 0;
  };
  $("caps").checked = opt.caps;
  $("caps").onchange = () => {
    opt.caps = $("caps").checked;
    store.set("opt", opt);
    $("cap").style.opacity = 0;
  };
  function duck() {
    P.crouch = !P.crouch;
    $("t-duck").classList.toggle("on", P.crouch);
  }
  function toggleTorch() {
    Sound.click();
    if (!P.light && P.cell < 0.15) {
      say("Nothing. It needs to warm up in your pocket.", 2.5);
      return;
    }
    P.light = !P.light;
  }
  function stepTorch(dt) {
    P.cell = clamp(P.cell + (P.light ? -dt / FARM.torch : dt / FARM.warm), 0, 1);
    if (P.light && P.cell < 0.3 && !P.coldTip) {
      P.coldTip = true;
      say(`The cold is getting into the torch. ${touch ? "Tap Torch" : "Press F"} to rest it.`, 4.5);
    }
    if (P.light && P.cell <= 0) {
      P.light = false;
      Sound.click();
      caption("The torch dies");
    }
    const c = $("cell");
    c.style.opacity = P.cell < 0.45 ? 0.9 : 0;
    c.firstElementChild.style.width = P.cell * 100 + "%";
  }
  function toggleMap() {
    mapOpen = !mapOpen;
    $("map").hidden = !mapOpen;
    if (mapOpen) drawMap();
  }
  function noise(x, z, r) {
    if (S.hear(x, z, r) && Math.random() < 0.5) caption("A low chuckle", S.x, S.z);
  }
  const fwd = () => new THREE.Vector3(-Math.sin(P.yaw) * Math.cos(P.pitch), Math.sin(P.pitch), -Math.cos(P.yaw) * Math.cos(P.pitch));
  function toss() {
    if (state !== "play" || mapOpen) return;
    if (P.balls < 1) {
      say("No ornaments left. Look for red ones on the trees by the lanes.", 3);
      return;
    }
    P.balls--;
    P.thrown++;
    hud();
    Sound.whoosh();
    const d = fwd(), m = new THREE.Mesh(Game.ballG, Game.ballM);
    m.position.set(P.x + d.x * 0.5, P.gy + P.eye - 0.1 + d.y * 0.5, P.z + d.z * 0.5);
    scene.add(m);
    shots.push({ m, v: d.multiplyScalar(15).add(new THREE.Vector3(0, 2.4, 0)), t: 0 });
  }
  function shatter(s, hit) {
    const p = s.m.position;
    scene.remove(s.m);
    Sound.smash(p.x, p.z);
    if (!hit) caption("Glass breaks", p.x, p.z);
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(Game.shardG, Game.ballM);
      m.position.copy(p);
      scene.add(m);
      shards.push({ m, v: new THREE.Vector3((Math.random() - 0.5) * 5, Math.random() * 3.5, (Math.random() - 0.5) * 5), t: 0.9 });
    }
    if (hit) {
      S.hit(cfg.stun);
      slam("Bah! Humbug!");
      taunt("stun", true);
    } else noise(p.x, p.z, 34);
  }
  function target() {
    for (const it of items) if (!it.taken) {
      const p = it.g.position, dx = p.x - P.x, dz = p.z - P.z, d = Math.hypot(dx, dz);
      if (d < 2.6 && (d < 0.9 || (dx * -Math.sin(P.yaw) + dz * -Math.cos(P.yaw)) / d > 0.55)) return { it, text: "Take " + it.name };
    }
    const tx = clamp(P.x, TRUCK.x - 1, TRUCK.x + 1), tz = clamp(P.z, TRUCK.z - 2.6, TRUCK.z + 2.6);
    if (Math.hypot(P.x - tx, P.z - tz) < 2) return P.found === items.length ? { truck: true, text: P.fix ? "Hold to start the truck" : "Hold to fix the truck" } : { text: `The truck still needs ${items.filter((i) => !i.taken).map((i) => i.name).join(", ").replace(/, ([^,]*)$/, " and $1")}`, info: true };
    return null;
  }
  function use() {
    const t = target();
    if (!(t == null ? void 0 : t.it)) return;
    const it = t.it;
    it.taken = true;
    it.g.visible = false;
    P.found++;
    Sound.pickup();
    hud();
    if (P.found === items.length) {
      say("That is everything. Get back to the truck, by the south gate.", 5);
      script = [[P.time + 5.5, 'The loudspeaker: "The farm is now closed. The gentleman behind you will see you out."', "spk"]];
    } else {
      say(`You have ${it.name}.`, 3);
      script = [[P.time + 3.6, ['The loudspeaker: "Clean-up in row nine. Bring the big mop."', 'The loudspeaker: "Would the customer by the trees please stop looking behind them. It only encourages him."', 'The loudspeaker: "Somebody is one item short of a full basket. He has counted the shelves."'][P.found - 1], "spk"]];
    }
    const x = P.x, z = P.z;
    if (S.state === "patrol") {
      if (Math.hypot(S.x - x, S.z - z) < 24) return;
      setTimeout(() => {
        if (state === "play") noise(x, z, 75);
      }, 5500);
    }
  }
  function stepPlayer(dt) {
    var _a;
    P.time += dt;
    let mx = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + stick.x, mz = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - stick.y;
    const turnK = (keys.ArrowLeft ? 1 : 0) - (keys.ArrowRight ? 1 : 0);
    P.yaw += turnK * dt * 2.3 * opt.sens;
    const tg = target(), fixing = useHeld && (tg == null ? void 0 : tg.truck);
    if (fixing) mx = mz = 0;
    const L = Math.hypot(mx, mz);
    if (L > 1) {
      mx /= L;
      mz /= L;
    }
    const wants = (keys.ShiftLeft || keys.ShiftRight || stick.run) && L > 0.1, run = wants && !P.tired && P.lungs > 0;
    if (run && P.crouch) duck();
    const brush = P.brush;
    let v = P.crouch ? 1.55 : run ? 5.6 : 3;
    if (brush) v *= run ? 0.82 : 0.88;
    {
      const g = slopeAt(P.x, P.z), q = P.v ? Math.hypot(P.v.x, P.v.z) : 0;
      if (q > 0.5) v *= clamp(1 - (g.x * P.v.x + g.z * P.v.z) / q * 0.3, 0.84, 1.07);
    }
    P.v = (_a = P.v) != null ? _a : { x: 0, z: 0 };
    const s = Math.sin(P.yaw), c = Math.cos(P.yaw), tx = (mx * c - mz * s) * v, tz = (-mx * s - mz * c) * v, k = Math.min(1, dt * 9);
    P.v.x = lerp(P.v.x, tx, k);
    P.v.z = lerp(P.v.z, tz, k);
    const ox = P.x, oz = P.z;
    P.x += P.v.x * dt;
    P.z += P.v.z * dt;
    P.brush = Nav.collide(P, 0.3);
    for (const w of watchers) if (w.on) {
      const dx = P.x - w.x, dz = P.z - w.z, d = Math.hypot(dx, dz) || 0.01;
      if (d < 0.8) {
        P.x = w.x + dx / d * 0.8;
        P.z = w.z + dz / d * 0.8;
      }
    }
    const moved = Math.hypot(P.x - ox, P.z - oz), sp = moved / Math.max(dt, 1e-4);
    P.speed = sp;
    P.lungs = run ? Math.max(0, P.lungs - dt / FARM.breath) : Math.min(1, P.lungs + dt / (P.rest > 0.7 ? FARM.rest : 60));
    P.rest = run ? 0 : P.rest + dt;
    if (P.lungs <= 0) P.tired = true;
    if (P.lungs > 0.28) P.tired = false;
    P.gy = lerp(P.gy, groundY(P.x, P.z), Math.min(1, dt * 16));
    P.eye = lerp(P.eye, P.crouch ? 0.92 : 1.65, Math.min(1, dt * 8));
    const op = P.phase;
    P.phase += moved * (P.crouch ? 3.4 : run ? 2.1 : 2.5);
    if (Math.floor(op / Math.PI) !== Math.floor(P.phase / Math.PI) && sp > 0.3) {
      const hard = packed(P.x, P.z);
      P.foot *= -1;
      Sound.step(run, P.crouch, hard);
      if (!hard) {
        const a = Math.atan2(-P.v.x, -P.v.z), fx = P.x + Math.cos(P.yaw) * 0.12 * P.foot, fz = P.z - Math.sin(P.yaw) * 0.12 * P.foot;
        W.print(fx, fz, a, 1);
        P.prints.push({ x: P.x, z: P.z, t: P.time, id: P.pid++ });
        if (P.prints.length > 260) P.prints.shift();
      }
      noise(P.x, P.z, (P.crouch ? 1.5 : run ? 15 : 6) + (P.brush && !P.crouch ? 4 : 0));
    }
    P.brushT -= dt;
    if (P.brush && sp > 0.6 && P.brushT < 0) {
      P.brushT = 0.32;
      Sound.rustle(P.x, P.z, P.crouch ? 0.35 : 0.9);
    }
    if (fixing) {
      P.fix += dt / FARM.fix;
      P.crankT -= dt;
      if (P.crankT < 0) {
        P.crankT = 1.35;
        Sound.crank(TRUCK.x, TRUCK.z);
        shake = 0.25;
        if (P.fix < 0.2 && Math.hypot(S.x - P.x, S.z - P.z) > 48) bringSanta(40);
        S.hear(P.x, P.z, 90);
      }
      if (P.fix >= 1) {
        escape();
        return;
      }
    }
    const u = $("use");
    u.hidden = !tg;
    if (tg) {
      u.firstElementChild.textContent = tg.info ? tg.text : `${touch ? "Use" : "E"}: ${tg.text}`;
      u.lastElementChild.style.display = tg.truck ? "" : "none";
      if (tg.truck) u.querySelector("b").style.width = P.fix * 100 + "%";
    }
    for (const b of baubles) if (b.on && Math.hypot(b.x - P.x, b.z - P.z) < 1.5 && P.balls < FARM.carry) {
      b.on = b.m.visible = false;
      P.balls++;
      Sound.clink();
      hud();
      if (!P.taught) {
        P.taught = true;
        say(`An ornament. ${touch ? "Tap Throw" : "Click"} to throw it: the noise draws him, a direct hit stuns him.`, 5);
      }
    }
  }
  function bringSanta(r) {
    for (let i = 0; i < 60; i++) {
      const a = Math.random() * 6.28, x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r;
      if (edge(x, z).d > 2 && Nav.costAt(x, z) === 1 && !Nav.sight(x, z, P.x, P.z)) {
        S.place(x, z);
        S.goal = null;
        return;
      }
    }
  }
  function stepWatchers(dt) {
    const f = fwd();
    for (const w of watchers) {
      if (!w.on) continue;
      const dx = w.x - P.x, dz = w.z - P.z, d = Math.hypot(dx, dz) || 0.01, seen = (dx * f.x + dz * f.z) / d > 0.25 && d < 30;
      w.t -= dt;
      if (!seen && d < 34 && d > 3.4 && w.t < 0 && P.time > FARM.stir) {
        w.t = 1.6 + Math.random() * 2.6;
        const st = Math.min(d - 3, 1.6 + Math.random() * 1.8), a = Math.atan2(-dx, -dz) + (Math.random() - 0.5) * 0.9, x = w.x + Math.sin(a) * st, z = w.z + Math.cos(a) * st;
        if (Nav.costAt(x, z) === 1 && Math.hypot(x - GX, z - 48) > 9 && !watchers.some((o) => o !== w && o.on && Math.hypot(o.x - x, o.z - z) < 2)) {
          w.x = x;
          w.z = z;
          if (d < 14) {
            Sound.rustle(x, z, 0.6);
            caption("Branches drag through snow", x, z);
          }
        }
        w.g.position.set(w.x, groundY(w.x, w.z), w.z);
        w.g.rotation.y = Math.atan2(P.x - w.x, P.z - w.z);
      }
      const lit = P.light && (dx * f.x + dz * f.z) / d > 0.86 && d < 11;
      w.glow = lerp(w.glow, lit || d < 3.2 || d > 26 ? 0 : 1, Math.min(1, dt * (lit ? 9 : 1.2)));
      w.m.opacity = w.glow;
      const blink = Math.sin(P.time * 0.9 + w.x) > 0.985 ? 0 : 1;
      w.m.color.setRGB(2.4 * w.glow * blink, 1.1 * w.glow * blink, 0.2 * w.glow * blink);
      if (d < 1.15) {
        Sound.shriek(w.x, w.z);
        say("That tree was not there before.", 3);
        caption("The tree screams");
        shake = 0.5;
        noise(w.x, w.z, FARM.scream);
        w.x = 999;
        reseat(w, 34);
        w.t = 8;
      }
    }
  }
  function stepDecor(dt) {
    for (const e of W.elves) {
      const dx = P.x - e.x, dz = P.z - e.z, d = Math.hypot(dx, dz);
      e.cool -= dt;
      e.on = Math.max(0, e.on - dt);
      if (d < FARM.elf && !P.crouch && e.cool < 0 && P.time > 3) {
        e.on = 3.4;
        e.cool = FARM.elfCool;
        Sound.elf(e.x, e.z);
        say(['An elf: "Boss! BOSS! We got a browser!"', 'An elf: "Customer in the rows! Customer in the rows!"', 'An elf: "Ooh, he is going to turn you into potpourri!"', `An elf: "Welcome to Kringle's! Please scream for assistance!"`][Math.random() * 4 | 0], 3.4);
        noise(e.x, e.z, FARM.elfShout);
        if (!P.elfTip) {
          P.elfTip = true;
          script.push([P.time + 3.8, "Those elves tell him where you are. Crouch to sneak past them."]);
        }
      }
      const want = d < 14 ? Math.atan2(dx, dz) - e.ry : 0, a = clamp(Math.atan2(Math.sin(want), Math.cos(want)), -1.5, 1.5);
      if (e.on) e.h.rotation.y = Math.round(a * 5) / 5 + Math.sin(P.time * 19) * 0.09;
      else e.h.rotation.y += (Math.round(a * 4) / 4 - e.h.rotation.y) * Math.min(1, dt * 3);
      e.h.rotation.z = e.on ? Math.sin(P.time * 9) * 0.25 : 0;
      e.jaw.position.y = -0.088 - (e.on ? Math.abs(Math.sin(P.time * 17)) * 0.035 : 0);
      e.L.i = e.on ? 13 : 5;
    }
    for (const n of W.nuts) {
      const dx = P.x - n.x, dz = P.z - n.z, d = Math.hypot(dx, dz);
      if (d > 16) continue;
      const w = Math.atan2(dx, dz) - n.ry, a = clamp(Math.atan2(Math.sin(w), Math.cos(w)), -1.9, 1.9);
      n.h.rotation.y += clamp(a - n.h.rotation.y, -dt * 1.1, dt * 1.1);
      n.t += dt;
      const bite = d < 5 && Math.sin(n.t * 7 + n.x) > 0.35;
      if (bite !== n.bite) {
        n.bite = bite;
        if (!bite) Sound.clack(n.x, n.z);
      }
      n.jaw.position.y = lerp(n.jaw.position.y, bite ? -0.29 : -0.2, Math.min(1, dt * 26));
    }
  }
  function stepShots(dt) {
    shots = shots.filter((s) => {
      s.t += dt;
      s.v.y -= 9.8 * dt;
      const n = Math.ceil(s.v.length() * dt / 0.15);
      for (let i = 0; i < n; i++) {
        s.m.position.addScaledVector(s.v, dt / n);
        const p = s.m.position;
        const h = p.y - groundY(p.x, p.z);
        if (h < 2.4 && Math.hypot(p.x - S.x, p.z - S.z) < 0.62) {
          shatter(s, true);
          return false;
        }
        let hit = h < 0.08 || edge(p.x, p.z).d < 0;
        if (!hit && h < 2.2) {
          Nav.near(p.x, p.z, (o) => {
            if (Math.hypot(o.x - p.x, o.z - p.z) < (o.tree ? 0.4 : o.r) && (o.tree || h < 1.4)) hit = true;
          });
        }
        if (hit) {
          shatter(s);
          return false;
        }
      }
      return true;
    });
  }
  function stepShards(dt) {
    shards = shards.filter((s) => {
      s.t -= dt;
      s.v.y -= 9 * dt;
      s.m.position.addScaledVector(s.v, dt);
      const g = groundY(s.m.position.x, s.m.position.z) + 0.02;
      if (s.m.position.y < g) {
        s.m.position.y = g;
        s.v.set(0, 0, 0);
      }
      s.m.rotation.x += dt * 9;
      if (s.t < 0) scene.remove(s.m);
      return s.t > 0;
    });
  }
  const stray = { g: null, on: false, x: 0, z: 0, t: 0, far: 0 }, ghost = { g: null, head: null, on: false, x: 0, z: 0, seen: 0, need: 1, n: 0 };
  const trick = { now: null, t: 0, wait: 28, bag: [], last: "", power: 1, torch: 1, path: [], len: 0, told: {} };
  function resetTricks() {
    var _a, _b;
    if (trick.now) (_b = (_a = TRICKS[trick.now]).end) == null ? void 0 : _b.call(_a);
    Object.assign(trick, { now: null, t: 0, wait: 26 + Math.random() * 8, bag: [], last: "", power: 1, torch: 1, path: [], len: 0, told: {} });
    stray.on = ghost.on = false;
    ghost.n = 0;
    if (stray.g) stray.g.visible = ghost.g.visible = false;
  }
  const facing = (x, z) => {
    const f = fwd(), dx = x - P.x, dz = z - P.z, d = Math.hypot(dx, dz) || 0.01, l = Math.hypot(f.x, f.z) || 1;
    return (dx * f.x + dz * f.z) / d / l;
  };
  const once = (k, line, secs = 4) => {
    if (trick.told[k]) return false;
    trick.told[k] = true;
    say(line, secs);
    return true;
  };
  function spot(near2, far, lo, hi, trail) {
    for (let i = 0; i < 90; i++) {
      const a = Math.random() * 6.283, r = near2 + Math.random() * (far - near2), x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r, q = facing(x, z);
      if (q < lo || q > hi || edge(x, z).d < 2 || Nav.costAt(x, z) !== 1 || trail && laneD(x, z) > 0.4 || Math.hypot(x - GX, z - 47) < 6 || !Nav.sight(x, z, P.x, P.z)) continue;
      return { x, z };
    }
    return null;
  }
  const farOff = (d) => Math.hypot(S.x - P.x, S.z - P.z) > d;
  const putStray = (q) => {
    Object.assign(stray, { x: q.x, z: q.z, on: true, t: 3, far: 0 });
    stray.g.visible = true;
    stray.g.position.set(q.x, groundY(q.x, q.z), q.z);
    stray.g.rotation.y = Math.atan2(P.x - q.x, P.z - q.z);
  };
  const TRICKS = {
    // Every light on the farm goes out. When they come back, something is standing where nothing was.
    cut: {
      start() {
        if (!farOff(17)) return false;
        trick.len = 5 + Math.random() * 2;
        trick.a = trick.b = false;
        Sound.powerDown();
        caption("The lights falter");
        return true;
      },
      step(dt, t) {
        trick.power = t < 1.1 ? calm ? 1 - t / 1.1 : t < 0.2 ? 0.35 : t < 0.55 ? 0.95 : t < 0.7 ? 0.2 : 0.8 : 0;
        if (t > 2.7 && !trick.a) {
          trick.a = true;
          const f = fwd();
          Sound.exhale(P.x - f.x * 1.6, P.z - f.z * 1.6);
          caption("Something breathes out, right behind you");
        }
        trick.torch = t > trick.len - 1.3 && farOff(12) ? 0 : 1;
        if (!trick.b && t > trick.len - 0.7) {
          trick.b = true;
          const q = spot(5, 8.5, 0.82, 1) || spot(5, 10, 0.5, 1);
          if (q && trick.torch === 0) putStray(q);
        }
        if (t < trick.len) return false;
        Sound.powerUp();
        if (stray.on && facing(stray.x, stray.z) > 0.5) once("stray", "He was not there before.", 3.5);
        return true;
      },
      end() {
        trick.power = trick.torch = 1;
      }
    },
    // He is standing on the trail ahead, quite still. There are no bells. Look for long enough and there is nobody.
    stand: {
      start() {
        if (!farOff(32)) return false;
        const q = spot(15, 23, 0.86, 1, true);
        if (!q || Math.hypot(q.x - S.x, q.z - S.z) < 16) return false;
        Object.assign(ghost, { ...q, on: true, seen: 0, need: 1.1 + Math.random() * 0.9, n: ghost.n + 1, gone: 0 });
        ghost.g.position.set(q.x, groundY(q.x, q.z), q.z);
        ghost.g.visible = true;
        return true;
      },
      step(dt, t) {
        if (ghost.gone) {
          ghost.gone += dt;
          trick.torch = ghost.gone < 0.3 ? 0 : 1;
          if (ghost.gone > 0.16) ghost.g.visible = ghost.on = false;
          if (ghost.gone < 1.7) return false;
          once("ghost", "He was standing right there.") || once("ghost2", "There were no bells. There are always bells.");
          return true;
        }
        const d = Math.hypot(ghost.x - P.x, ghost.z - P.z), inView = facing(ghost.x, ghost.z) > 0.8 && Nav.sight(ghost.x, ghost.z, P.x, P.z);
        ghost.g.rotation.y = Math.atan2(P.x - ghost.x, P.z - ghost.z);
        ghost.head.rotation.set(0.05, 0, Math.min(0.75, ghost.seen * 0.5));
        if (inView) ghost.seen += dt;
        if (ghost.seen > ghost.need || d < 11) {
          ghost.gone = 1e-3;
          Sound.vanish();
          return false;
        }
        return t > 14 && !inView;
      },
      end() {
        ghost.on = ghost.g.visible = false;
        ghost.gone = 0;
        trick.torch = 1;
      }
    },
    // Footsteps that keep time with yours, and take one more after you stop
    follow: {
      start() {
        if (!farOff(20) || trick.path.length < 14) return false;
        const e = trick.path[trick.path.length - 1];
        Object.assign(trick, { fs: e.s - 5.2, gap: 4.6, n: 0, cool: 0, side: 1, idle: 0 });
        return true;
      },
      step(dt, t) {
        const e = trick.path[trick.path.length - 1];
        trick.idle = P.speed > 0.4 ? 0 : trick.idle + dt;
        if (trick.idle > 0.55) trick.gap = 3.3;
        else if (!trick.idle) trick.gap = 4.6;
        if (!trick.idle) trick.after = 0;
        trick.cool -= dt;
        if (e.s - trick.fs > 9) trick.fs = e.s - 6;
        const q = trick.path.find((p) => p.s >= trick.fs) || e;
        if (trick.n && facing(q.x, q.z) > 0.45) {
          if (trick.n > 3) once("steps", "Those are not your footprints.");
          return true;
        }
        if (trick.fs + 0.9 < e.s - trick.gap && trick.cool < 0 && !(trick.idle && ++trick.after > 2)) {
          trick.fs += 0.9;
          trick.cool = trick.idle ? 0.5 : 0.27;
          trick.side *= -1;
          trick.n++;
          const p = trick.path.find((p2) => p2.s >= trick.fs) || e, c = Math.cos(p.a), s = Math.sin(p.a);
          (packed(p.x, p.z) ? W.palePrint : W.print)(p.x + c * 0.16 * trick.side, p.z - s * 0.16 * trick.side, p.a + Math.PI, 1.4);
          Sound.follow(p.x, p.z);
          if (trick.n === 2 || trick.n % 9 === 0) caption("Footsteps", p.x, p.z);
        }
        return t > 26 || t > 12 && !trick.n;
      }
    },
    // A carol, hummed somewhere in the trees. Each line of it comes from nearer.
    hum: {
      start() {
        if (!farOff(24)) return false;
        Object.assign(trick, { line: 0, next: 0, a: Math.random() * 6.283, x: 0, z: 0 });
        return true;
      },
      step(dt, t) {
        if (trick.line && t < trick.next - 1.5 && Math.hypot(trick.x - P.x, trick.z - P.z) < 7 && facing(trick.x, trick.z) > 0.6) {
          Sound.hush();
          caption("The humming stops");
          return true;
        }
        if (t < trick.next) return false;
        if (trick.line > 3) return true;
        const r = [15, 9.5, 5, 1.7][trick.line], f = fwd();
        if (trick.line === 3) {
          trick.x = P.x - f.x * r;
          trick.z = P.z - f.z * r;
        } else {
          trick.a += 0.9 + Math.random();
          trick.x = P.x + Math.cos(trick.a) * r;
          trick.z = P.z + Math.sin(trick.a) * r;
        }
        const l = Sound.hum(trick.x, trick.z, trick.line);
        caption(["Someone is humming Silent Night", "The humming is nearer", "The humming is very near", "Humming"][trick.line], trick.x, trick.z);
        trick.next = t + l + 1.5;
        trick.line++;
        return false;
      },
      end() {
        Sound.hush();
      }
    },
    whisper: {
      start() {
        if (!farOff(14)) return false;
        const s = Math.random() < 0.5 ? -1 : 1, r = Math.cos(P.yaw), q = -Math.sin(P.yaw);
        Sound.whisper(s);
        caption(`A whisper at your ${s < 0 ? "left" : "right"} ear: “${["still here", "he knows", "do not turn round", "stay with us", "that was not the wind"][Math.random() * 5 | 0]}”`);
        capT = 3.4;
        const p = puffs.find((p2) => p2.t > 1.5), f = fwd();
        if (p) {
          p.t = 0;
          p.s.position.set(cam.position.x + r * s * 0.42 + f.x * 0.15, cam.position.y - 0.05, cam.position.z + q * s * 0.42 + f.z * 0.15);
          p.v.set(f.x * 0.7 - r * s * 0.15, 0.08, f.z * 0.7 - q * s * 0.15);
        }
        return true;
      },
      // and breath that is not yours
      step: (dt, t) => t > 3
    },
    // Three knocks on a trunk. Then an answer from the other side, closer.
    knock: {
      start() {
        if (!farOff(16)) return false;
        trick.a = Math.random() * 6.283;
        trick.n = 0;
        return true;
      },
      step(dt, t) {
        if (t < [0.1, 3.4, 99][trick.n]) return t > 6;
        const r = trick.n ? 4.5 : 13, a = trick.a + trick.n * 3.1416, x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r;
        trick.n++;
        Sound.knock(x, z);
        caption(trick.n > 1 ? "Three knocks answer" : "Three knocks on wood", x, z);
        return false;
      }
    }
  };
  function stepTricks(dt) {
    const e = trick.path[trick.path.length - 1];
    if (!e || Math.hypot(e.x - P.x, e.z - P.z) > 0.3) {
      const l = e ? Math.hypot(e.x - P.x, e.z - P.z) : 0;
      trick.path.push({ x: P.x, z: P.z, s: e ? e.s + l : 0, a: e ? Math.atan2(e.x - P.x, e.z - P.z) : 0 });
      if (trick.path.length > 60) trick.path.shift();
    }
    if (stray.on) {
      const dx = stray.x - P.x, dz = stray.z - P.z, d = Math.hypot(dx, dz) || 0.01, seen = facing(stray.x, stray.z) > 0.3 && d < 32;
      stray.t -= dt;
      if (d < 0.95) {
        P.x = stray.x - dx / d * 0.95;
        P.z = stray.z - dz / d * 0.95;
      }
      if (!seen) {
        stray.g.rotation.y = Math.atan2(-dx, -dz);
        stray.far = d > 24 ? stray.far + dt : 0;
        if (stray.far > 14) {
          const q = spot(11, 17, -1, 0.1);
          if (q) putStray(q);
        } else if (stray.t < 0 && d > 5.2) {
          stray.t = 1.8 + Math.random() * 2;
          const m = Math.min(d - 4, 2 + Math.random() * 1.5), x = stray.x - dx / d * m, z = stray.z - dz / d * m;
          if (Nav.costAt(x, z) && Math.hypot(x - GX, z - 47) > 6) {
            stray.x = x;
            stray.z = z;
            stray.g.position.set(x, groundY(x, z), z);
            if (d < 13) {
              Sound.rustle(x, z, 0.35);
              caption("Something heavy slides through the snow", x, z);
            }
          }
        }
      }
    }
    if (S.state === "chase" || S.state === "stun") {
      if (trick.now) stopTrick();
      trick.wait = Math.max(trick.wait, 13);
      return;
    }
    if (trick.now) {
      trick.t += dt;
      if (TRICKS[trick.now].step(dt, trick.t)) stopTrick();
      return;
    }
    if ((trick.wait -= dt) > 0 || S.state === "search" || script.length > 1 || sayT > 1) return;
    if (!trick.bag.length) trick.bag = ["cut", "stand", "follow", "hum", "stand", "whisper", "knock", "cut", "follow"].sort(() => Math.random() - 0.5);
    const i = trick.bag.findIndex((k) => k !== trick.last && TRICKS[k].start());
    if (i < 0) {
      trick.wait = 1.2;
      if (trick.bag.every((k) => k === trick.last)) trick.bag = [];
      return;
    }
    trick.now = trick.last = trick.bag.splice(i, 1)[0];
    trick.t = 0;
  }
  function stopTrick() {
    var _a, _b;
    (_b = (_a = TRICKS[trick.now]).end) == null ? void 0 : _b.call(_a);
    trick.now = null;
    trick.wait = (13 + Math.random() * 13) * (1 - P.found * 0.15);
  }
  const events = {
    spotted() {
      P.spotted++;
      Sound.laugh(S.x, S.z);
      Sound.theremin();
      slam("Ho! Ho! Ho!");
      comic = 1;
      caption("He is " + where(S.x, S.z));
      if (P.spotted === 1) {
        tauntT = 5;
        script.unshift([P.time + 1.3, "Run. Lose him between the rows."]);
      } else tauntT = 1.6;
    },
    lostYou() {
      caption("The bells slow down", S.x, S.z);
      if (P.spotted > 1) taunt("lost", true);
      else say("He has lost sight of you. He can still follow your footprints.", 4.5);
    },
    gaveUp() {
      if (P.spotted) caption("The bells move away", S.x, S.z);
    },
    caught() {
      if (state !== "play") return;
      resetTricks();
      state = "caught";
      scene_t = 0;
      mapOpen = false;
      $("map").hidden = true;
      $("hud").hidden = true;
      $("touch").hidden = true;
      slam("Merry Christmas!", 1.05, 84);
      Sound.sting();
      Sound.laugh(P.x, P.z, true);
    }
  };
  function escape() {
    state = "escape";
    resetTricks();
    scene_t = 0;
    $("hud").hidden = true;
    $("touch").hidden = true;
    mapOpen = false;
    Sound.engine();
    W.headlamps.color.setRGB(4, 3.8, 3.2);
    S.state = "patrol";
    S.look = 0;
  }
  function finishRun(won) {
    var _a;
    state = "end";
    comic = 0;
    $("slam").className = "off";
    (_a = document.exitPointerLock) == null ? void 0 : _a.call(document);
    show("end");
    $("end-h").textContent = won ? "Home for Christmas" : ["You got sleighed", "Yule be sorry", "Tree-mendously dead"][Math.random() * 3 | 0];
    $("end-p").textContent = won ? "The farm goes dark in the mirror. There is a present on the passenger seat, and the tag has your name on it. The paper is still wet." : ["He nets you, ties you and stands you up in row nine. Forty dollars, or nearest offer.", "By morning there is one more tree on the lot. It hums when nobody is looking.", "The gift shop has a lovely new wreath. It is wearing your scarf.", "There is a new snowman at the end of the row. It is wearing your boots.", "The elves give your performance a six. Your scream carried nicely."][Math.random() * 5 | 0];
    let rec = false;
    if (won && (!best(level) || P.time < best(level))) {
      if (level === "nice") store.set("best", { ...store.get("best", {}), nice: P.time });
      else store.set("record", P.time);
      rec = true;
    }
    const rows = [[won ? "Escaped in" : "Lasted", clock(P.time) + (rec ? ", your best yet" : "")], ["Truck parts", `${P.found} of ${items.length}`], ["Times spotted", P.spotted], ["Ornaments thrown", P.thrown]];
    $("end-s").innerHTML = rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join("");
    $("again").textContent = won ? "Play again" : "Try again";
    $("again").focus();
  }
  function stepPlay(dt) {
    stepPlayer(dt);
    if (state !== "play") return;
    stepTorch(dt);
    S.awake = P.time > 9;
    if (S.awake) S.think(dt, P, cfg, Math.min(3, P.found), events);
    else S.animate(dt);
    if (state !== "play") return;
    tauntT -= dt;
    if (S.awake && tauntT < 0) {
      const d2 = Math.hypot(S.x - P.x, S.z - P.z);
      if (S.state === "chase" && d2 < 22) taunt("chase");
      else if (S.state !== "chase" && S.state !== "stun" && d2 < 24 && d2 > 7) taunt("prowl");
    }
    stepDecor(dt);
    stepWatchers(dt);
    stepTricks(dt);
    stepShots(dt);
    stepShards(dt);
    const d = Math.hypot(S.x - P.x, S.z - P.z);
    near = clamp(1 - d / 26, 0, 1);
    const want = S.state === "chase" ? 1 : S.state === "stun" ? 0.3 : near * near * 0.45;
    threat = lerp(threat, want, Math.min(1, dt * (want > threat ? 5 : 0.9)));
    bellT -= dt;
    if (bellT < 0 && d < 34 && S.speed > 0.5) {
      bellT = 5.5;
      caption(d < 12 ? "Sleigh bells, very close" : "Sleigh bells", S.x, S.z);
    }
    heartT -= dt;
    if (near > 0.2 || threat > 0.5) {
      if (heartT < 0) {
        const h = Math.max(near, threat);
        heartT = lerp(1.15, 0.42, h);
        Sound.heart(h);
      }
    }
    breathT -= dt;
    if (P.lungs < 0.65 && breathT < 0) {
      breathOut = !breathOut;
      breathT = lerp(0.36, 0.7, P.lungs);
      Sound.breathe(1.2 - P.lungs, breathOut);
      if (breathOut) puff();
    } else if (P.lungs >= 0.65 && breathT < 0) {
      breathT = 1.7;
      breathOut = !breathOut;
      Sound.breathe(0.3 + threat * 0.4, breathOut);
      if (breathOut) puff();
    }
    creakT -= dt;
    if (creakT < 0) {
      creakT = 7 + Math.random() * 13;
      const a = Math.random() * 6.28;
      Sound.creak(P.x + Math.cos(a) * 4, P.z + Math.sin(a) * 4);
    }
    while (script.length && P.time > script[0][0]) {
      const [, t, s] = script.shift();
      if (s) Sound.speaker();
      say(t, 5);
    }
    if (sayT > 0 && (sayT -= dt) <= 0) $("say").style.opacity = 0;
    if (capT > 0 && (capT -= dt) <= 0) $("cap").style.opacity = 0;
    $("lungs").style.opacity = P.lungs < 0.98 ? P.tired ? 0.45 : 0.9 : 0;
    $("lungs").firstElementChild.style.width = P.lungs * 100 + "%";
    const aw = S.state === "chase" ? 1 : S.aware;
    $("eye").style.opacity = aw > 0.04 ? 0.35 + aw * 0.65 : 0;
    $("pupil").setAttribute("r", 2 + aw * 11);
    if (mapOpen && (quietT -= dt) < 0) {
      quietT = 0.1;
      drawMap();
    }
  }
  const tmp = new THREE.Vector3(), RED = new THREE.Color(16717061);
  const CARDS = [
    { at: "big", eye: [1, 1.15, 13.2], look: [0.9, 2.9, 0], torch: [5.6, 0.6, 12.2], aim: [2.6, 1, 5], tall: 1.5 },
    { at: "shop", eye: [6.4, 1.3, 5.6], look: [0.4, 1.9, 0], torch: [6, 1, 7], aim: [0.4, 1.2, 0], tall: 0.6 },
    { at: "sleigh", eye: [-2.4, 1.2, 6.6], look: [0, 1.5, -2], torch: [-4, 1.6, 6], aim: [0, 1, -1.5], tall: 1 },
    { at: "fire", eye: [4.7, 1.3, 6.8], look: [0, 1, 0], torch: [6, 1.6, 5], aim: [0, 0.6, 0], tall: 0.6 },
    { at: "snowmen", eye: [5.9, 1.3, 4.9], look: [-0.4, 1, 0], torch: [6.4, 0.5, 4.2], aim: [0, 1, 0], tall: 0.3, lit: 22 },
    { at: "gate", eye: [-3, 1.45, -18.6], look: [0.1, 1.5, -11], torch: [-4.4, 1, -19], aim: [0, 1, -13], tall: 0.8, lit: 90 }
  ];
  const SPOT = { big: { ...BIG, ry: 0.56 }, gate: { ...GATE, ry: 0 } };
  const cardAt = (c, [a, h, b]) => {
    const p = SPOT[c.at] || PLACE[c.at], q = Math.cos(p.ry), s = Math.sin(p.ry), x = p.x + a * q + b * s, z = p.z - a * s + b * q;
    return [x, groundY(x, z) + h, z];
  };
  let cardN = store.get("card"), cardT = 0;
  if (typeof cardN !== "number") cardN = Math.random() * CARDS.length | 0;
  function card(n) {
    cardN = n % CARDS.length;
    cardT = 0;
    store.set("card", cardN);
    fade = 1;
    fadeTo = 0;
  }
  function place(dt, t) {
    let ty = 0;
    torch.visible = true;
    if (state === "menu" || state === "load") {
      cardT += dt;
      if (cardT > 15 && !calm) fadeTo = 1;
      if (cardT > 16.6 && !calm) card(cardN + 1);
      const c = CARDS[cardN], wide = innerWidth > 640 && cam.aspect > 1.05, [ex, ey, ez] = c.eye, [lx, ly, lz] = c.look, back = wide ? 0 : c.tall, dl = Math.hypot(ex - lx, ez - lz), slide = calm ? 0 : (cardT - 8) * 0.055;
      cam.position.set(...cardAt(c, [ex + (ex - lx) / dl * back + (ez - lz) / dl * slide, ey, ez + (ez - lz) / dl * back - (ex - lx) / dl * slide]));
      cam.lookAt(...cardAt(c, c.look));
      P.x = cam.position.x;
      P.z = cam.position.z;
      P.yaw = cam.rotation.y;
      cam.setViewOffset(innerWidth, innerHeight, wide ? -innerWidth * (innerWidth < 900 ? 0.31 : 0.2) : 0, wide ? 0 : innerHeight * (innerHeight < 620 ? 0.29 : 0.2), innerWidth, innerHeight);
      torch.position.set(...cardAt(c, c.torch));
      torchTarget.position.set(...cardAt(c, c.aim));
      torch.intensity = c.lit || 9;
      threat = lerp(threat, 0, 0.05);
      S.root.position.set(0, -40, 0);
      if (c.at === "snowmen") for (const s of W.snowmen) s.g.rotation.y = Math.atan2(cam.position.x - s.x, cam.position.z - s.z);
    } else if (state === "play" || state === "pause" || state === "end") {
      if (state !== "end") {
        const bob = calm ? 0 : Math.min(1, (P.speed || 0) / 3) * (P.crouch ? 0.4 : 1);
        shake = Math.max(0, shake - dt);
        const sh = calm ? 0 : shake * 0.05;
        cam.position.set(P.x + Math.cos(P.yaw) * Math.cos(P.phase) * 0.028 * bob, P.gy + P.eye - Math.abs(Math.sin(P.phase)) * 0.055 * bob + 0.03, P.z - Math.sin(P.yaw) * Math.cos(P.phase) * 0.028 * bob);
        cam.rotation.set(P.pitch + (Math.random() - 0.5) * sh, P.yaw + (Math.random() - 0.5) * sh, Math.cos(P.phase) * 4e-3 * bob);
      }
      const f = fwd(), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
      torch.position.set(cam.position.x + rx * 0.22, cam.position.y - 0.22, cam.position.z + rz * 0.22);
      tmp.set(cam.position.x + f.x * 10, cam.position.y + f.y * 10 - 0.5, cam.position.z + f.z * 10);
      torchTarget.position.lerp(tmp, torchTarget.position.distanceTo(tmp) > 14 ? 1 : Math.min(1, dt * 14));
      if (near > 0.45 && Math.random() < dt * 5 * near) flick = 0.25;
      if (state === "play" && P.cell < 0.22 && Math.random() < dt * 3) flick = 0.3;
      flick = lerp(flick, 1, Math.min(1, dt * 9));
      torch.intensity = P.light && state !== "end" ? 44 * flick * trick.torch * (state === "play" ? 0.35 + 0.65 * smooth(0, 0.35, P.cell) : 1) : 0;
    } else if (state === "caught") {
      scene_t += dt;
      const k = clamp(scene_t / 0.22, 0, 1), dx = S.x - P.x, dz = S.z - P.z, d = Math.hypot(dx, dz) || 1, r = lerp(d, 0.78 - clamp(scene_t - 0.65, 0, 0.5) * 0.7, k), ux = dx / d, uz = dz / d;
      S.root.position.set(S.x, groundY(S.x, S.z), S.z);
      S.root.rotation.y = Math.atan2(-ux, -uz);
      S.lunge(clamp((scene_t - 0.65) / 0.45, 0, 1));
      S.root.updateMatrixWorld(true);
      S.head.getWorldPosition(tmp);
      S.root.position.x += (P.x + ux * r - tmp.x) * k;
      S.root.position.z += (P.z + uz * r - tmp.z) * k;
      S.root.position.y += (P.gy + P.eye + 0.03 - tmp.y) * k;
      S.root.updateMatrixWorld(true);
      S.head.getWorldPosition(tmp);
      tmp.y -= 0.05;
      cam.position.set(P.x, P.gy + P.eye, P.z);
      const m = new THREE.Matrix4().lookAt(cam.position, tmp, new THREE.Vector3(0, 1, 0)), q = new THREE.Quaternion().setFromRotationMatrix(m);
      cam.quaternion.slerp(q, k * 0.6 + 0.1);
      if (!calm) {
        cam.rotation.z += Math.sin(scene_t * 50) * 0.012;
      }
      torch.position.set(cam.position.x + uz * 0.25, cam.position.y - 0.5, cam.position.z - ux * 0.25);
      torchTarget.position.copy(tmp);
      torch.color.set(16723992);
      torch.intensity = 2.4;
      comic = Math.min(1, scene_t * 3);
      threat = lerp(threat, 0.7, 0.1);
      if (scene_t > 1.12 && !P.dead) {
        P.dead = true;
        Sound.chop();
        fade = fadeTo = 1;
      }
      if (scene_t > 2.7) {
        P.dead = false;
        finishRun(false);
      }
    } else if (state === "escape") {
      scene_t += dt;
      scene.fog.density = 0.022;
      W.forest.far = weak ? 64 : 88;
      const Y = W.truckY, e = scene_t, z = TRUCK.z + (e < 0.7 ? 0 : Math.pow(e - 0.7, 1.85) * 1.9), hit = z + 2.6 > GATE.z;
      W.truck.position.z = z;
      threat = lerp(threat, 0, 0.05);
      if (hit && W.chain.visible) {
        W.chain.visible = false;
        Sound.crash();
        shake = 0.9;
      }
      if (!W.chain.visible) W.gate.forEach((g, i) => {
        g.rotation.y = lerp(g.rotation.y, i ? 1.9 : -1.9, Math.min(1, dt * 7));
      });
      shake = Math.max(0, shake - dt);
      const sh = calm ? 0 : shake * 0.09 + 4e-3, back = clamp((e - 4.1) / 0.8, 0, 1), sm = back * back * (3 - 2 * back);
      cam.position.set(TRUCK.x + 0.36 - sm * 0.3, Y + 1.58 + (Math.random() - 0.5) * sh, z + 0.12 + sm * 0.1);
      cam.rotation.set(-0.06 + (Math.random() - 0.5) * sh + sm * 0.03, Math.PI + sm * 3.05, 0);
      torch.position.set(TRUCK.x, Y + 1.1, z + 2.7);
      torchTarget.position.set(TRUCK.x, Y + 0.6, z + 14);
      torch.intensity = 40;
      torch.color.set(16772299);
      if (sm > 0.35) {
        torch.position.set(TRUCK.x, Y + 1.1, z - 2.9);
        torchTarget.position.set(GX, Y + 1.2, GATE.z);
        torch.intensity = 95;
        torch.color.set(16722456);
      }
      S.x = GX;
      S.z = GATE.z + 0.5;
      if (e > 3.6) {
        S.yaw = 0;
        S.speed = 0;
        S.state = "patrol";
        S.animate(dt);
        S.wave(e);
      } else S.root.position.set(GX, -30, 20);
      if (e > 6.9) fadeTo = 1;
      if (e > 8.2) finishRun(true);
    }
    if (state !== "play" && state !== "pause") {
      P.camYaw = cam.rotation.y;
    }
  }
  const moonOver = (x, z) => {
    const y = groundY(x, z);
    moon.target.position.set(x, y, z);
    moon.position.set(x - 38, y + 62, z - 50);
  };
  const veil = { bins: [], n: 6, s: -1, whole: false, front: null, back: null };
  function moonSetup() {
    const n = veil.n = touch ? 9 : 7, sh = moon.shadow, trees = new Set(W.forest.kinds.map((k) => k.im[3])), moonTrees = W.forest.kinds.map((k) => k.moon), his = [], rest = [];
    S.root.traverse((o) => {
      if (o.isMesh && o.castShadow) his.push(o);
    });
    scene.traverse((o) => {
      if (o.isMesh && o.castShadow && !trees.has(o) && !moonTrees.includes(o) && !his.includes(o)) {
        const g = o.geometry;
        rest.push([(g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1) + 3e3, o]);
      }
    });
    rest.sort((a, b) => b[0] - a[0]);
    const bins = veil.bins = Array.from({ length: n }, () => []), sum = bins.map(() => 0);
    bins[n - 1] = his;
    for (const [c, o] of rest) {
      let j = 0;
      for (let i = 1; i < n - 1; i++) if (sum[i] < sum[j]) j = i;
      bins[j].push(o);
      sum[j] += c;
    }
    veil.front = { map: null, m: new THREE.Matrix4() };
    veil.back = { map: null, m: new THREE.Matrix4() };
    const sm = renderer.shadowMap, draw = sm.render, cast = (v) => {
      for (const b of bins) for (const o of b) o.castShadow = v;
    };
    sm.render = (ls, sc, cm) => {
      if (veil.s >= 0 && ls.includes(moon)) {
        const { back } = veil, clear = renderer.clear;
        cast(veil.whole);
        if (!veil.whole) for (const o of bins[veil.s]) o.castShadow = true;
        trees.forEach((o) => {
          o.castShadow = false;
        });
        for (const o of moonTrees) o.castShadow = true;
        sh.map = back.map;
        sh.matrix = back.m;
        sh.needsUpdate = true;
        if (veil.s) renderer.clear = () => {
        };
        draw.call(sm, [moon], sc, cm);
        renderer.clear = clear;
        back.map = sh.map;
        cast(true);
        trees.forEach((o) => {
          o.castShadow = true;
        });
        if (veil.whole || ++veil.s >= n) {
          veil.back = veil.front;
          veil.front = back;
          veil.s = -1;
          veil.whole = false;
        }
        if (veil.front.map) {
          sh.map = veil.front.map;
          sh.matrix = veil.front.m;
        }
      }
      for (const o of moonTrees) o.castShadow = false;
      draw.call(sm, ls.filter((l) => l !== moon), sc, cm);
    };
  }
  function moonStep(cx, cz) {
    if (!moon.castShadow) {
      veil.s = -1;
      moonOver(cx, cz);
      return;
    }
    const d = Math.hypot(moonAt.x - cx, moonAt.z - cz), begin = (whole) => {
      moonAt = { x: cx, z: cz, t: touch ? 14 : 9 };
      veil.s = 0;
      veil.whole = whole;
      moonOver(cx, cz);
    };
    if (d > 9) begin(true);
    else if (veil.s < 0) {
      moonAt.t--;
      if (d > 1.2 || moonAt.t < 0 && Math.hypot(S.root.position.x - cx, S.root.position.z - cz) < 26) begin(false);
    }
    if (veil.s >= 0) W.forest.moonFill(moonAt.x, moonAt.z, veil.s, veil.whole ? 1 : veil.n);
  }
  function warm() {
    const was = [];
    frame(1e-3);
    const f = fwd();
    S.root.position.set(cam.position.x + f.x * 6, cam.position.y, cam.position.z + f.z * 6);
    scene.traverse((o) => {
      if (o.isLight) return;
      was.push([o, o.visible, o.frustumCulled]);
      o.visible = true;
      o.frustumCulled = false;
    });
    const counts = [];
    for (const k of W.forest.kinds) for (const im of k.im) {
      counts.push([im, im.count]);
      im.count = Math.max(1, im.count);
    }
    torch.shadow.needsUpdate = torch.castShadow;
    post.draw();
    for (const [o, v, c] of was) {
      o.visible = v;
      o.frustumCulled = c;
    }
    for (const [im, c] of counts) im.count = c;
    S.animate(1e-3);
    moonAt.x = 999;
  }
  const home = () => state === "menu" || state === "load";
  function lights(dt, t) {
    var _a, _b;
    const cx = cam.position.x, cz = cam.position.z, l = W.lights.map((o) => [Math.hypot(o.x - cx, o.z - cz), o]).sort((a, b) => a[0] - b[0]);
    const hunt = clamp((threat - 0.5) * 2.2, 0, 1), edge2 = l[pool.length][0];
    pool.forEach((p, i) => {
      const o = l[i][1];
      p.position.set(o.x, o.y, o.z);
      p.color.set(o.c).lerp(RED, hunt * 0.92);
      p.distance = o.d;
      const fl = o.flicker === 2 ? 0.75 + Math.sin(t * 11) * 0.1 + Math.sin(t * 23.7) * 0.12 : o.flicker ? Math.sin(t * 2.3) + Math.sin(t * 7.1) > 1.5 ? 0.25 : 1 : 1;
      p.intensity = o.i * fl * clamp((edge2 - l[i][0]) / 4, 0, 1) * clamp((40 - l[i][0]) / 8, 0, 1) * trick.power;
    });
    for (const q of W.tints) q.m.color.copy(q.c).lerp(RED, hunt * 0.92).multiplyScalar(q.k * trick.power);
    scene.fog.color.setRGB(lerp(0.0116, 0.075, hunt), lerp(0.0159, 6e-3, hunt), lerp(0.0212, 0.012, hunt));
    W.beaconMat.color.setRGB(1.5, lerp(1.4, 0.1, hunt), lerp(1.4, 0.08, hunt));
    W.bulbMat.color.setRGB(2.1, lerp(1.9, 0.12, hunt), lerp(1.9, 0.1, hunt));
    W.star.material.color.setRGB(2.2, lerp(1.5, 0.1, hunt), lerp(0.75, 0.08, hunt));
    if (trick.power < 1) {
      for (const m of [W.beaconMat, W.bulbMat, W.star.material]) m.color.multiplyScalar(0.03 + trick.power * 0.97);
    }
    W.star.rotation.y = t * 0.25;
    {
      const s = W.star, h = (_b = (_a = s.userData).h) != null ? _b : _a.h = { x: s.position.x, y: s.position.y, z: s.position.z }, o = W.big.position, b = bendAt(o.x, o.z, h.y - o.y, t);
      s.position.set(h.x + b[0], h.y + b[1], h.z + b[2]);
    }
    const who = ghost.on ? ghost.g : S.root, sy = groundY(who.position.x, who.position.z);
    santaLight.position.set(who.position.x + Math.sin(who.rotation.y) * 0.7, sy + 1.5, who.position.z + Math.cos(who.rotation.y) * 0.7);
    santaLight.intensity = state === "caught" ? 0.5 : home() ? 0 : 2.2 + S.pose * 3;
    {
      const sx = who.position.x, sz = who.position.z, a = who.rotation.y + 2.5;
      santaRim.position.set(sx + Math.sin(a) * 0.9, sy + 2.1, sz + Math.cos(a) * 0.9);
      santaRim.intensity = state === "caught" ? 3 : home() ? 0 : 5;
    }
    for (const q of W.cull) {
      const dx = q.x === null ? 0 : q.x - cx, dz = q.z === null ? 0 : q.z - cz;
      q.o.visible = dx * dx + dz * dz < q.r * q.r;
    }
    W.neon.forEach((m, i) => {
      const f = Math.sin(t * 2.1 + i * 2) + Math.sin(t * 13.7 + i) > 1.72 ? 0.2 : 1;
      m.material.color.copy(m.userData.c).multiplyScalar(f * trick.power);
    });
    {
      const no = t % 5.5 > 3.6;
      W.no[0].visible = !no;
      W.no[1].visible = no;
    }
    moonStep(cx, cz);
    if (touch && torch.castShadow && torch.intensity > 0 && tick++ & 1) torch.shadow.needsUpdate = true;
    W.forest.update(cam);
    for (const p of puffs) {
      p.t += dt;
      const k = p.t / 1.5;
      p.s.visible = k < 1;
      if (k < 1) {
        p.s.position.addScaledVector(p.v, dt);
        p.s.position.x += air.x * air.g * 0.4 * dt;
        p.s.position.z += air.z * air.g * 0.4 * dt;
        p.v.multiplyScalar(1 - dt * 1.6);
        p.s.scale.setScalar(0.12 + k * 0.5);
        p.s.material.opacity = 0.2 * Math.sin(Math.PI * Math.sqrt(k));
      }
    }
    if (state === "escape" && scene_t < 4.4) {
      santaLight.position.set(TRUCK.x - 0.3, W.truckY + 1.5, W.truck.position.z + 0.5);
      santaLight.intensity = 0.35;
    }
    W.wind.value = t;
    W.snowU.t.value = t;
    W.snowU.cam.value.copy(cam.position);
    {
      const n = W.snowU;
      for (let i = 0; i < 4 && i < pool.length; i++) {
        const p = pool[i], k = Math.min(0.5, p.intensity * 0.018);
        n.lp.value[i].set(p.position.x, p.position.y, p.position.z, Math.max(1, p.distance * 0.75));
        n.lc.value[i].set(p.color.r * k, p.color.g * k, p.color.b * k, 1);
      }
    }
    W.snowU.torch.value = torch.intensity > 1 ? state === "escape" ? 0.7 : flick : 0;
    W.sky.position.copy(cam.position);
    W.flames.forEach((f, i) => {
      const u = (t * (0.9 + i % 3 * 0.22) + i * 0.37) % 1;
      f.position.set(Math.sin(i * 5 + t * 3) * 0.12 * (1 - u), 0.98 + u * 0.95, Math.cos(i * 3 + t * 2.4) * 0.1 * (1 - u));
      f.scale.set(0.75 * (1 - u * 0.75), 1.15 * (1 - u * 0.6), 1);
      f.material.opacity = Math.min(1, u * 6) * (1 - u) * 0.9;
    });
    W.swing.rotation.z = Math.sin(t * 0.8) * 0.06 + Math.sin(t * 2.6) * 0.2 * air.g;
    W.nose.material.color.setRGB(2.6 + Math.sin(t * 2) * 0.8, 0.2, 0.1);
    items.forEach((i) => {
      const h = i.g.userData.halo;
      h.material.opacity = 0.42 + Math.sin(t * 2.4) * 0.22;
    });
    if (state === "play") {
      const f = fwd();
      for (const s of W.snowmen) {
        const dx = s.x - P.x, dz = s.z - P.z, d = Math.hypot(dx, dz);
        if (d < 30 && (dx * f.x + dz * f.z) / d < 0.3) s.g.rotation.y = Math.atan2(-dx, -dz);
      }
    }
  }
  let mapBase = null;
  const noiseAt = (s, k) => Math.sin(s * 0.7 + k * 9) * 0.25;
  function drawMap() {
    const c = $("paper"), g = c.getContext("2d"), w = c.width, X = (v) => w / 2 + v * w / 146, hand = (s) => `700 ${s}px "Mountains of Christmas",Georgia,serif`;
    if (!mapBase) {
      mapBase = document.createElement("canvas");
      mapBase.width = mapBase.height = w;
      const b = mapBase.getContext("2d");
      b.fillStyle = "#c9dccb";
      b.fillRect(0, 0, w, w);
      b.strokeStyle = "#a3231b";
      b.lineWidth = 6;
      b.strokeRect(16, 16, w - 32, w - 32);
      const line = (pts, f) => {
        b.beginPath();
        pts.forEach((p, i) => {
          const q = f(p);
          b[i ? "lineTo" : "moveTo"](X(q[0]), X(q[1]));
        });
      };
      b.strokeStyle = "rgba(70,110,90,.5)";
      b.lineWidth = 2;
      for (let x = -58; x < 60; x += 2.6) for (let z = -58; z < 60; z += 2.6) {
        if (edge(x, z).d < 1) continue;
        const q = slopeAt(x, z), m = Math.hypot(q.x, q.z);
        if (m < 0.2) continue;
        b.beginPath();
        b.moveTo(X(x), X(z));
        b.lineTo(X(x - q.x / m * m * 4.5), X(z - q.z / m * m * 4.5));
        b.stroke();
      }
      b.strokeStyle = "#7a4a30";
      b.lineWidth = 4;
      b.setLineDash([12, 7]);
      line([...LINE, LINE[0]], (p) => p);
      b.stroke();
      b.setLineDash([]);
      b.strokeStyle = "#eef5ee";
      b.lineCap = b.lineJoin = "round";
      for (const L of Object.values(LANES)) {
        b.lineWidth = L.w * 2 * w / 146 * 0.95;
        line(L.pts.filter((p, i) => i % 6 === 0 && p.z < 68), (p) => [p.x + noiseAt(p.s, L.w), p.z + noiseAt(p.s + 50, L.w)]);
        b.stroke();
      }
      for (const p of [...PLACES, { ...BIG, r: 8.6 }, { x: GX, z: 49.5, r: 8.6 }]) {
        b.fillStyle = "#eef5ee";
        b.beginPath();
        b.arc(X(p.x), X(p.z), p.r * w / 146, 0, 7);
        b.fill();
      }
      b.fillStyle = "#8fc3d6";
      b.beginPath();
      b.ellipse(X(POND.x), X(POND.z), 40, 34, 0.3, 0, 7);
      b.fill();
      Nav.trees.forEach((t, i) => {
        if (i % 3) return;
        const x = X(t.x), y = X(t.z), k = t.sight + 0.35;
        b.fillStyle = i % 2 ? "#2f6a4b" : "#3f7a52";
        b.beginPath();
        b.moveTo(x, y - 10 * k);
        b.lineTo(x + 5.5 * k, y + 6 * k);
        b.lineTo(x - 5.5 * k, y + 6 * k);
        b.fill();
      });
      b.fillStyle = "#1d5a3c";
      b.beginPath();
      b.moveTo(X(BIG.x), X(BIG.z - 9));
      b.lineTo(X(BIG.x + 6), X(BIG.z + 5));
      b.lineTo(X(BIG.x - 6), X(BIG.z + 5));
      b.fill();
      b.fillStyle = "#e0a92c";
      b.beginPath();
      b.arc(X(BIG.x), X(BIG.z - 9), 9, 0, 7);
      b.fill();
      b.textAlign = "center";
      b.lineWidth = 7;
      b.strokeStyle = "#eef5ee";
      const text = (s, x, y, z, col) => {
        b.font = hand(z);
        b.strokeText(s, x, y);
        b.fillStyle = col;
        b.fillText(s, x, y);
      };
      for (const p of PLACES) text(p.name, clamp(X(p.x), 120, w - 120), X(p.z) + 10, 32, "#8f1c15");
      text("Big tree", X(BIG.x), X(BIG.z + 8) + 14, 28, "#17402c");
      text("Your truck", X(GX), X(49), 32, "#17402c");
      text("Gate", X(GX), X(59) + 4, 28, "#17402c");
      text("Pond", X(POND.x), X(POND.z) + 8, 24, "#2b5f78");
      b.fillStyle = "#c8231c";
      for (const e of ELVES) {
        const x = X(e.x), y = X(e.z);
        b.beginPath();
        b.moveTo(x, y - 15);
        b.lineTo(x + 9, y + 7);
        b.lineTo(x - 9, y + 7);
        b.fill();
      }
      b.lineWidth = 5;
      text("Red hats: our friendly elves!", X(-22), X(69), 26, "#a3231b");
    }
    g.drawImage(mapBase, 0, 0);
    g.lineWidth = 6;
    g.strokeStyle = "#a3231b";
    if (trick.now === "follow" || P.found && Math.sin(P.time * 0.21) > 0.55) {
      const x = X(P.x + Math.sin(P.yaw) * 4.2), y = X(P.z + Math.cos(P.yaw) * 4.2);
      g.strokeStyle = "#1d1a18";
      g.lineWidth = 4;
      g.beginPath();
      g.arc(x, y - 17, 6, 0, 7);
      g.moveTo(x, y - 11);
      g.lineTo(x, y + 6);
      g.lineTo(x - 7, y + 18);
      g.moveTo(x, y + 6);
      g.lineTo(x + 7, y + 18);
      g.moveTo(x - 9, y - 9);
      g.lineTo(x, y - 5);
      g.lineTo(x + 9, y - 13);
      g.stroke();
      g.lineWidth = 6;
      g.strokeStyle = "#a3231b";
    }
    for (const it of items) if (it.taken) {
      const x = X(it.at.x), y = X(it.at.z) + 40;
      g.beginPath();
      g.moveTo(x - 14, y);
      g.lineTo(x - 3, y + 12);
      g.lineTo(x + 18, y - 14);
      g.stroke();
    }
    g.save();
    g.translate(X(P.x), X(P.z));
    g.rotate(-P.yaw);
    g.fillStyle = "#c8231c";
    g.strokeStyle = "#fff";
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(0, -22);
    g.lineTo(14, 16);
    g.lineTo(0, 8);
    g.lineTo(-14, 16);
    g.closePath();
    g.stroke();
    g.fill();
    g.restore();
  }
  function puff() {
    const p = puffs.find((p2) => p2.t > 1.5);
    if (!p) return;
    const f = fwd();
    p.t = 0;
    p.s.position.set(cam.position.x + f.x * 0.45, cam.position.y - 0.2 + f.y * 0.4, cam.position.z + f.z * 0.45);
    p.v.set(f.x * 0.55 + P.v.x * 0.75, 0.16, f.z * 0.55 + P.v.z * 0.75);
  }
  let last = 0, total = 0, tick = 0;
  const pace = { n: 0, sum: 0, limit: 0.024, before: 0, start: 0, wasted: 0, good: 0, wait: 2, up: false };
  function tune(raw) {
    if (raw > 0.25) return;
    if (pace.n < 0) {
      pace.n++;
      return;
    }
    pace.sum += raw;
    if (++pace.n < 60) return;
    const avg = pace.sum / pace.n;
    pace.n = pace.sum = 0;
    const set = (v) => {
      dpr = v;
      resize();
      post.draw();
      pace.n = -10;
    };
    const busy = state === "play" && threat > 0.2;
    if (avg > pace.limit) {
      if (pace.up) {
        topDpr = Math.max(lowDpr, dpr / 1.15);
        pace.up = false;
        pace.good = 0;
        set(topDpr);
        return;
      }
      if (pace.before && avg > pace.before * 0.94) {
        if (++pace.wasted > 1 && avg < 0.036) {
          pace.limit = avg * 1.2;
          pace.before = 0;
          pace.wasted = 0;
          set(pace.start);
          return;
        }
      } else pace.wasted = 0;
      if (!pace.before) {
        pace.start = dpr;
        pace.before = avg;
      }
      pace.good = 0;
      if (touch && moon.castShadow && !pace.keep && !busy && avg > 0.03 && dpr <= Math.max(0.7, lowDpr)) {
        setShadows(false);
        pace.before = 0;
        pace.n = -30;
      } else if (dpr > lowDpr) {
        const v = Math.max(lowDpr, dpr * 0.84);
        if (busy) topDpr = v;
        set(v);
      }
    } else {
      pace.before = 0;
      pace.wasted = 0;
      pace.up = false;
      if (!busy && ++pace.good >= pace.wait && dpr < topDpr - 0.01) {
        pace.good = 0;
        pace.wait = 4;
        pace.up = true;
        set(Math.min(topDpr, dpr * 1.15));
      }
    }
  }
  const air = { g: 0, wait: 7, t: 0, len: 0, max: 0, dir: 0.4, x: 0.5, z: 0, said: 0 };
  function weather(dt) {
    if (air.len) {
      air.t += dt;
      if (air.t > air.len) {
        air.len = 0;
        air.wait = 9 + Math.random() * 15;
      }
    } else if ((air.wait -= dt) < 0) {
      air.t = 0;
      air.len = 4.5 + Math.random() * 4;
      air.max = (0.6 + Math.random() * 0.4) * (calm ? 0.45 : 1);
      air.dir += (Math.random() - 0.5) * 2.4;
      if (state === "play" && air.max > 0.7 && capT <= 0) caption("The wind gusts", P.x - Math.cos(air.dir) * 9, P.z - Math.sin(air.dir) * 9);
    }
    const env = air.len ? smooth(0, 1.1, air.t) * (1 - smooth(air.len - 2.4, air.len, air.t)) : 0, g = air.g = air.max * env * (0.8 + 0.2 * Math.sin(total * 3.1) * Math.sin(total * 1.7)), c = Math.cos(air.dir), q = Math.sin(air.dir), v = 0.5 + g * 7.5;
    air.x = c * v;
    air.z = q * v;
    const b = W.snowU.blow.value;
    b.x = (b.x + air.x * dt) % 24;
    b.z = (b.z + air.z * dt) % 24;
    W.snowU.gust.value = g;
    W.wind.gust.value.set(c, q, g);
    swing(dt, g);
    W.spindrift(dt, air.x, air.z, g, cam.position.x, cam.position.z);
    if (state === "play") scene.fog.density = 0.049 * (1 + g * 0.35);
    if (Math.abs(g - air.said) > 0.03 || g === 0 && air.said) {
      air.said = g;
      Sound.gust(g, -Math.cos(air.dir) * Math.cos(P.yaw) + Math.sin(air.dir) * Math.sin(P.yaw));
    }
  }
  function bendAt(x, z, h, t) {
    const f = (v) => v - Math.floor(v), w = W.wind.gust.value, b = W.wind.bend.value, r = f(Math.sin(x * 1.79 + z * 4.23) * 437.5), q = f(r * 7.31), ph = x * 0.7 + z * 0.9, along = x * w.x + z * w.y, k = clamp(0.5 + along * 0.011, 0, 1), big = Math.hypot(x - BIG.x, z - BIG.z) < 0.5 ? 1 : 0;
    const s = lerp(lerp(b.x, b.y, k), lerp(b.z, b.w, k), r) * (0.75 + 0.5 * q) + w.z * 0.2 * Math.sin(t * (2.6 + r * 1.3) - along * 0.35), d = h * h * 0.05 / (1 + 0.02 * h * h) * (1 - 0.62 * big), a = d * 0.075 * (0.6 + 0.4 * Math.sin(t * 0.42 - x * 0.09 - z * 0.05)), X = w.x * s * d + Math.sin(t * 1.15 + ph) * a, Z = w.y * s * d + Math.cos(t * 0.9 + ph) * a;
    return [X, -(X * X + Z * Z) * 0.6 / Math.max(h, 0.6), Z];
  }
  const trunk = { a: 0, va: 0, b: 0, vb: 0, past: [], t: 0 };
  function swing(dt, g) {
    for (let left = Math.min(dt, 0.2); left > 1e-6; left -= 0.017) {
      const h = Math.min(left, 0.017);
      trunk.va += ((g - trunk.a) * 12.5 - trunk.va * 0.95) * h;
      trunk.a += trunk.va * h;
      trunk.vb += ((g - trunk.b) * 6.2 - trunk.vb * 0.7) * h;
      trunk.b += trunk.vb * h;
    }
    trunk.t += dt;
    trunk.past.push([trunk.t, trunk.a, trunk.b]);
    while (trunk.past.length > 2 && trunk.past[1][0] < trunk.t - 0.55) trunk.past.shift();
    const o = trunk.past[0];
    W.wind.bend.value.set(trunk.a, o[1], trunk.b, o[2]);
  }
  function frame(dt) {
    if (state !== "pause") weather(dt);
    total += dt;
    if (state === "play") for (let left = dt; left > 1e-5 && state === "play"; left -= 0.034) stepPlay(Math.min(left, 0.034));
    else if (state !== "pause") stepShards(dt);
    place(dt, total);
    lights(dt, total);
    fade = lerp(fade, fadeTo, Math.min(1, dt * 1.8));
    $("fade").style.opacity = state === "end" ? 1 : fade;
    Sound.ear.x = cam.position.x;
    Sound.ear.z = cam.position.z;
    Sound.ear.yaw = P.yaw;
    Sound.music(dt, W.beacon, state === "play" ? threat : state === "caught" ? 0 : 0.3, state === "play" ? P.found : 0, trick.power);
    const eerie = state === "play" ? clamp(0.22 + P.found * 0.16 + (trick.now ? 0.25 : 0) + near * 0.3, 0, 1) * (S.state === "chase" ? 0.3 : 1) : state === "menu" ? 0.3 : 0;
    Sound.dread(dt, eerie, state === "play" && S.state !== "chase" ? Math.max(near * 0.9, trick.power < 0.05 ? 1 : 0, ghost.on ? 0.8 : 0) : 0);
    const u = post.fin.uniforms;
    u.time.value = total % 97;
    u.dread.value = Math.max(threat, eerie * 0.45);
    if (state !== "caught") comic = Math.max(0, comic - dt * 1.5);
    u.comic.value = calm ? comic * 0.4 : comic;
    if (slamT > 0 && (slamT -= dt) <= 0) $("slam").className = "off";
  }
  function loop(now) {
    requestAnimationFrame(loop);
    const raw = (now - last) / 1e3;
    last = now;
    const dt = clamp(raw, 0, 0.1);
    if (state === "pause" || Game.manual) return;
    frame(dt);
    if (state !== "end" || fade < 0.99) post.draw();
    if (state === "play") tune(raw);
  }
  Object.defineProperties(Game, Object.getOwnPropertyDescriptors({ get FARM() {
    return FARM;
  }, LEVEL, get level() {
    return level;
  }, torch: toggleTorch, veil, get moonAt() {
    return moonAt;
  }, trick, TRICKS, stray, ghost, stopTrick, air, toMenu, card, start, frame, keys, draw: () => post.draw(), use, toss, get state() {
    return state;
  }, get items() {
    return items;
  }, get threat() {
    return threat;
  }, watchers, tune, get dpr() {
    return dpr;
  }, setShadows, hold(v) {
    useHeld = v;
  }, look, toggleMap, duck }));
  boot().catch((e) => {
    console.error(e);
    if (!window.tooOld) $("status").textContent = "The farm could not be built on this device. Close some other tabs and reload.";
  });
})();
