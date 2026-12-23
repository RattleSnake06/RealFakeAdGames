/* =====================================================================
   THE ARCADE — one hand-built machine per game.
   window.ARCADE_MACHINES[id] = {
     size: [w, d]          footprint for the empty-bay / shadow
     build(ctx)            -> { group, screen, solids, stand, look, light, update(t, dt, near, player) }
     attract(g, w, h, t)   draws the demo that plays on the screen
   }
   Machines are built facing +z with the floor at y = 0. To add a machine for a new game: add an
   entry here, list the game in js/games/registry.js, and give it a spot in PLACES (js/arcade/arcade.js).
   ===================================================================== */
(() => {
  'use strict';
  const T = window.THREE, K = window.ARCADE_KIT, V = K.V;
  const { box, ball, cyl, cone, torus, plane, tube, rods, std, glow, tex, lit, text, img } = K;
  const PI = Math.PI, TAU = PI * 2;
  const live = (o) => { o.userData.live = true; return o; };
  const grp = (p, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => K.put(new T.Group(), p, x, y, z, rx, ry, rz);

  // ---------------------------------------------------------------- pictures used on the demo screens
  const SP = {};
  const load = (key, svg, vb, w, h) => { if (!SP[key]) { SP[key] = 1; img(svg, vb, w, h).then((i) => { SP[key] = i; }, () => { SP[key] = null; }); } };
  const draw = (g, key, x, y, w, h, flip, rot = 0) => { const i = SP[key]; if (!i || i === 1) return; g.save(); g.translate(x, y); if (rot) g.rotate(rot); if (flip) g.scale(-1, 1); g.drawImage(i, -w / 2, -h / 2, w, h); g.restore(); };
  const loadArt = () => {
    const ST = window.STICK, P = window.PICK_ART, B = window.BANDIT_ART;
    load('hero', ST.hero({ color: '#2fb4ff' }), '-50 -150 110 156', 220, 312);
    ['goblin', 'yeti', 'imp', 'skeleton', 'knight'].forEach((k) => load(k, ST.creature(k), '-2 -4 104 104', 200, 200));
    load('dragon', ST.creature('dragon'), '-2 -4 104 104', 260, 260);
    ['cold', 'happy', 'scared'].forEach((m) => load('duo-' + m, `<g>${ST.bo(m, 44, 0, 1)}${ST.pip(m, 126, 2, 0.94)}</g>`, '0 -150 172 160', 344, 320));
    ['umbrella', 'cake', 'boat', 'bomb', 'honey', 'slingshot'].forEach((k) => load('it-' + k, P.ITEMS[k].svg, '0 0 100 100', 200, 200));
    ['forest', 'ocean', 'snow'].forEach((k) => load('bg-' + k, P.BG[k](), '0 0 300 400', 600, 800));
    load('shark', P.THREATS.shark.svg, '-4 0 108 100', 260, 240); load('bear', P.THREATS.bear.svg, '-4 0 108 100', 260, 240);
    load('rac0', B.raccoon(), '0 -10 240 176', 240, 176); load('rac1', B.raccoon({ step: 1 }), '0 -10 240 176', 240, 176);
    load('vac', B.vacuum(), '0 0 124 90', 124, 90); load('vacA', B.vacuum({ alert: 1 }), '0 0 124 90', 124, 90); load('pizza', P.ITEMS.pizza.svg, '0 0 100 100', 120, 120);
  };

  // ---------------------------------------------------------------- shared parts
  // a screen: canvas picture + tube glow + scanlines; `glass` keeps a faint reflection of the room
  function makeScreen(p, w, h, res, x, y, z, rx = 0, k = 0.92) {
    const t = tex(Math.round(w * res), Math.round(h * res), (g, W, H) => { g.fillStyle = '#120a24'; g.fillRect(0, 0, W, H); });
    const m = plane(p, lit(t, k), w, h, x, y, z, rx); m.userData.live = true;
    K.sheen(m, w, h);
    return { mesh: m, tex: t, w, h };
  }
  const scan = (g, w, h) => {
    g.fillStyle = 'rgba(0,0,0,.16)'; for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1.5);
    const r = g.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, w * 0.72); r.addColorStop(0, 'rgba(0,0,0,0)'); r.addColorStop(1, 'rgba(10,2,30,.6)'); g.fillStyle = r; g.fillRect(0, 0, w, h);
  };
  const pressE = (g, w, y, t, s = 34) => { g.fillStyle = 'rgba(20,10,50,.72)'; rr(g, w * 0.5 - s * 5.1, y - s * 0.72, s * 10.2, s * 1.4, s * 0.7); g.fill(); if (t % 1 < 0.62) text(g, 'PRESS  E  TO PLAY', w / 2, y, s, { fill: '#fff', stroke: '#2a1650', max: w * 0.86 }); };
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); };
  // chasing bulbs along a list of points (all in one InstancedMesh)
  function bulbs(p, pts, r, on, off, speed = 6, gap = 3) {
    const m = new T.InstancedMesh(new T.SphereGeometry(r, 8, 6), new T.MeshBasicMaterial(), pts.length), m4 = new T.Matrix4(), a = new T.Color(on).multiplyScalar(2.4), b = new T.Color(off).multiplyScalar(0.5);
    pts.forEach((q, i) => { m.setMatrixAt(i, m4.makeTranslation(q.x, q.y, q.z)); m.setColorAt(i, b); }); m.userData.live = true; p.add(m); m.frustumCulled = false;
    let last = -1;
    return (t) => { const s = Math.floor(t * speed); if (s === last) return; last = s; pts.forEach((_, i) => m.setColorAt(i, (((i - s) % gap) + gap) % gap === 0 ? a : b)); m.instanceColor.needsUpdate = true; };
  }
  const rectPts = (w, h, step, z) => { const o = [], nx = Math.round(w / step), ny = Math.round(h / step); for (let i = 0; i < nx; i++) o.push(V(-w / 2 + (w * i) / nx, h / 2, z)); for (let i = 0; i < ny; i++) o.push(V(w / 2, h / 2 - (h * i) / ny, z)); for (let i = 0; i < nx; i++) o.push(V(w / 2 - (w * i) / nx, -h / 2, z)); for (let i = 0; i < ny; i++) o.push(V(-w / 2, -h / 2 + (h * i) / ny, z)); return o; };
  function joystick(p, color, x, y, z, rx = 0) {
    const j = grp(p, x, y, z, rx); cyl(j, std(0x15101f, { roughness: 0.4 }), 0.055, 0.06, 0.02, 0, 0.01, 0);
    cyl(j, std(0xc9cfdd, { metalness: 0.9, roughness: 0.25 }), 0.012, 0.012, 0.12, 0, 0.07, 0); ball(j, std(color, { roughness: 0.18 }), 0.036, 0, 0.145, 0); return j;
  }
  function button(p, color, r, x, y, z, rx = 0, k = 1.3) { const b = grp(p, x, y, z, rx); cyl(b, std(0x15101f, { roughness: 0.4 }), r * 1.25, r * 1.3, 0.016, 0, 0.008, 0); cyl(b, glow(color, k), r, r, 0.03, 0, 0.022, 0); return b; }

  const M = (window.ARCADE_MACHINES = {});

  /* ===================================================================
     ORE RUSH — "The Rig": a mine mouth in a crystal boulder, a drill punching
     out of the top, ore riding a conveyor, coins pouring out, and a mine-cart seat.
     =================================================================== */
  M.mine = {
    build() {
      const g = new T.Group();
      const r1 = std(0x7a5488, { roughness: 0.9, flatShading: true }), r2 = std(0x94606e, { roughness: 0.9, flatShading: true }), r3 = std(0x5a4378, { roughness: 0.95, flatShading: true });
      const wood = std(0x8a5530, { roughness: 0.8 }), woodD = std(0x5f3820, { roughness: 0.85 }), steel = std(0x9aa3b8, { metalness: 0.55, roughness: 0.5 }), dark = std(0x1a1428, { roughness: 0.5 });
      const yellow = std(0xffb81c, { roughness: 0.4 }), red = std(0xe8304f, { roughness: 0.35 });
      // the boulder
      K.rock(g, r1, 1, 1.75, 1.45, 0.8, 0, 1.35, -0.62); K.rock(g, r2, 5, 0.72, 1.12, 0.72, -1.42, 0.85, -0.05, 0.5); K.rock(g, r2, 9, 0.74, 1.05, 0.7, 1.45, 0.8, -0.1, 1.2);
      K.rock(g, r3, 3, 0.85, 0.6, 0.6, -0.85, 2.45, -0.35, 0.8); K.rock(g, r3, 7, 0.8, 0.55, 0.6, 0.9, 2.4, -0.4, 2);
      K.rock(g, r3, 11, 0.42, 0.34, 0.4, -1.75, 0.2, 0.62, 1); K.rock(g, r1, 13, 0.36, 0.3, 0.36, 1.25, 0.18, 0.72, 2.2); K.rock(g, r2, 15, 0.28, 0.22, 0.28, -1.2, 0.12, 0.95, 0.3);
      // timber frame
      for (const s of [-1, 1]) {
        box(g, wood, 0.22, 2.35, 0.24, s * 0.99, 1.17, 0.46, 0, 0, s * 0.035); box(g, woodD, 0.13, 0.62, 0.15, s * 0.76, 2.02, 0.47, 0, 0, s * 0.8);
        for (const y of [0.35, 1.1, 1.95]) { cyl(g, steel, 0.028, 0.028, 0.03, s * 1.0, y, 0.59, PI / 2, 0, 0, 8); }
        box(g, steel, 0.26, 0.07, 0.27, s * 1.0, 0.72, 0.46);
      }
      box(g, wood, 2.5, 0.26, 0.28, 0, 2.38, 0.46, 0, 0, 0.012); box(g, woodD, 2.62, 0.07, 0.36, 0, 2.54, 0.46, 0, 0, 0.012);
      // steel face plate with the screen
      box(g, dark, 1.78, 1.3, 0.2, 0, 1.55, 0.3); K.extrude(g, steel, (() => { const s = K.rrect(1.74, 1.24, 0.1); s.holes.push(K.rrect(1.46, 0.98, 0.05)); return s; })(), 0.06, 0, 1.56, 0.4);
      for (const [x, y] of [[-0.8, 0.56], [0.8, 0.56], [-0.8, -0.56], [0.8, -0.56], [0, 0.56], [0, -0.56]]) ball(g, yellow, 0.028, x, 1.56 + y, 0.47);
      const screen = makeScreen(g, 1.46, 0.98, 400, 0, 1.56, 0.425);
      // hazard-striped dashboard: levers, gem buttons and a TNT plunger
      const haz = tex(256, 64, (c, w, h) => { c.fillStyle = '#ffc21c'; c.fillRect(0, 0, w, h); c.fillStyle = '#1d1430'; for (let x = -64; x < w + 64; x += 64) { c.beginPath(); c.moveTo(x, h); c.lineTo(x + 32, h); c.lineTo(x + 64, 0); c.lineTo(x + 32, 0); c.fill(); } }, [2, 1]);
      const dash = grp(g, 0, 0.86, 0.66, 0.22);
      box(dash, yellow, 1.72, 0.16, 0.46, 0, 0, 0); box(dash, K.texMat(haz), 1.72, 0.17, 0.02, 0, 0, 0.235); box(dash, dark, 1.6, 0.02, 0.36, 0, 0.09, 0);
      box(g, dark, 1.5, 0.75, 0.3, 0, 0.4, 0.5);
      for (const [x, c] of [[-0.62, 0xe8304f], [-0.46, 0x2fb4ff]]) { const l = grp(dash, x, 0.1, 0.02, 0.35); cyl(l, steel, 0.014, 0.014, 0.24, 0, 0.12, 0); ball(l, std(c, { roughness: 0.2 }), 0.042, 0, 0.25, 0); }
      [[0x1fd67a, -0.2], [0xff2d5c, -0.02], [0x8d5bff, 0.16]].forEach(([c, x]) => { cyl(dash, steel, 0.062, 0.066, 0.02, x, 0.105, 0.03); K.put(new T.Mesh(new T.OctahedronGeometry(0.046), glow(c, 1.6)), dash, x, 0.135, 0.03, 0, 0.6); });
      box(dash, red, 0.3, 0.17, 0.24, 0.56, 0.17, 0); cyl(dash, steel, 0.014, 0.014, 0.16, 0.56, 0.32, 0); cyl(dash, woodD, 0.022, 0.022, 0.24, 0.56, 0.4, 0, 0, 0, PI / 2);
      plane(dash, lit(tex(128, 72, (c, w, h) => { c.fillStyle = '#e8304f'; c.fillRect(0, 0, w, h); text(c, 'TNT', w / 2, h / 2 + 2, 50, { stroke: '#2a1650' }); }), 0.7), 0.24, 0.13, 0.56, 0.17, 0.125);
      // sign
      const sg = grp(g, 0, 2.86, 0.62, 0.08);
      box(sg, std(0x3a1430, { roughness: 0.4 }), 2.16, 0.62, 0.12, 0, 0, -0.07);
      plane(sg, lit(tex(1024, 288, (c, w, h) => {
        const b = c.createLinearGradient(0, 0, 0, h); b.addColorStop(0, '#7a1238'); b.addColorStop(1, '#ff4f7b'); c.fillStyle = b; c.fillRect(0, 0, w, h);
        c.save(); c.translate(w / 2, h * 0.6); c.fillStyle = 'rgba(255,210,60,.22)'; for (let i = 0; i < 18; i++) { c.rotate(TAU / 18); c.beginPath(); c.moveTo(0, 0); c.lineTo(-60, -700); c.lineTo(60, -700); c.fill(); } c.restore();
        text(c, 'ORE RUSH', w / 2, h / 2 + 6, 200, { fill: '#ffd23c', stroke: '#2a1650', lw: 34, rim: '#fff', drop: 12, max: 880 });
      }), 0.92), 2.06, 0.55, 0, 0, 0);
      const chase = bulbs(sg, rectPts(2.12, 0.6, 0.118, 0.015), 0.026, '#ffe9a0', '#7a4a20');
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) torus(g, steel, 0.035, 0.009, s * 0.8, 2.53 + i * 0.055 - 0.03, 0.56, 0, i % 2 ? PI / 2 : 0, 0, TAU, 10);
      // drill bit bursting out over the sign
      const dr = grp(g, 0, 3.42, -0.15, PI / 2 - 0.16); cyl(dr, yellow, 0.5, 0.56, 0.3, 0, -0.1, 0); cyl(dr, dark, 0.44, 0.44, 0.12, 0, 0.1, 0); for (let i = 0; i < 8; i++) cyl(dr, steel, 0.03, 0.03, 0.04, Math.sin(i * 0.785) * 0.47, 0.05, Math.cos(i * 0.785) * 0.47, 0, 0, 0, 8);
      K.rock(g, r1, 21, 0.75, 0.62, 0.62, 0, 3.12, -0.5, 1.1);
      const bit = live(grp(dr, 0, 0.16, 0)); cone(bit, std(0xc3cad9, { metalness: 0.9, roughness: 0.28 }), 0.42, 1.15, 0, 0.575, 0, 0, 0, 0, 24);
      { const pts = []; for (let i = 0; i <= 70; i++) { const f = i / 70, a = f * TAU * 3.4; pts.push(V(Math.sin(a) * 0.43 * (1 - f), f * 1.13, Math.cos(a) * 0.43 * (1 - f))); } tube(bit, std(0xff7a24, { metalness: 0.5, roughness: 0.35, emissive: 0xff3a00, emissiveIntensity: 0.35 }), pts, 0.045, false, 200); }
      // crystals growing out of the rock
      const gem = (c, x, y, z, s, rx, rz, n = 4) => { const q = grp(g, x, y, z, rx, 0, rz), m = std(c, { emissive: c, emissiveIntensity: 0.62, roughness: 0.18, metalness: 0.05, flatShading: true }); for (let i = 0; i < n; i++) { const a = (i / n) * TAU, h = s * (i ? 0.62 + (i % 2) * 0.2 : 1), k = grp(q, Math.sin(a) * s * (i ? 0.22 : 0), 0, Math.cos(a) * s * (i ? 0.22 : 0), Math.cos(a) * (i ? 0.45 : 0), 0, -Math.sin(a) * (i ? 0.45 : 0)); cyl(k, m, s * 0.13, s * 0.11, h, 0, h / 2, 0, 0, 0, 0, 6); cone(k, m, s * 0.13, s * 0.26, 0, h + s * 0.13, 0, 0, 0, 0, 6); } };
      gem(0x1fd67a, -1.75, 1.45, 0.3, 0.5, 0.7, 0.8, 5); gem(0x9b4dff, 1.8, 1.35, 0.25, 0.52, 0.6, -0.85, 5); gem(0xff2d5c, -1.35, 2.75, 0.05, 0.42, 0.2, 0.45); gem(0x3fd8ff, 1.45, 2.65, 0, 0.45, 0.2, -0.4, 5); gem(0xffc21c, -1.55, 0.45, 0.75, 0.3, 0.9, 0.4); gem(0x3fd8ff, 1.15, 0.38, 0.95, 0.24, 0.8, -0.3); gem(0xff7ad9, -0.6, 3.05, 0, 0.34, 0.5, 0.35); gem(0x1fd67a, 0.75, 3.0, 0, 0.3, 0.4, -0.5);
      // lanterns
      for (const s of [-1, 1]) { const l = grp(g, s * 1.02, 2.02, 0.68); box(l, dark, 0.13, 0.03, 0.13, 0, 0.11, 0); box(l, dark, 0.14, 0.03, 0.14, 0, -0.11, 0); cyl(l, glow(0xffb04a, 2.6), 0.045, 0.055, 0.17, 0, 0, 0); torus(l, steel, 0.05, 0.008, 0, 0.16, 0); K.pool(l, 0xff9a3a, 0.4, 0.9, 0.9, 0, 0, 0.01, 0); }
      // conveyor climbing the right side: ore rides up, coins come down the other side
      const cv = grp(g, 2.12, 0.55, 0.32, 0, 0, 0), top = V(-0.42, 2.3, -0.5), base = V(0, 0, 0), dir = top.clone().sub(base), L = dir.length();
      const beltM = grp(cv); beltM.position.copy(base).addScaledVector(dir, 0.5); beltM.quaternion.setFromUnitVectors(V(0, 1, 0), dir.clone().normalize());
      box(beltM, dark, 0.3, L, 0.06, 0, 0, 0); for (const s of [-1, 1]) box(beltM, yellow, 0.05, L + 0.1, 0.12, s * 0.17, 0, 0.01); for (let i = 0; i < 9; i++) box(beltM, steel, 0.29, 0.02, 0.035, 0, -L / 2 + (L * (i + 0.5)) / 9, 0.045);
      cyl(g, std(0x8a5530), 0.34, 0.27, 0.5, 2.12, 0.25, 0.42, 0, 0, 0, 12); torus(g, steel, 0.33, 0.02, 2.12, 0.42, 0.42, PI / 2); torus(g, steel, 0.29, 0.02, 2.12, 0.14, 0.42, PI / 2);
      const oreCols = [0xe07a3c, 0xc9cfdd, 0xffc330, 0x9b4dff, 0x1fd67a, 0xff2d5c].map((c) => std(c, { metalness: 0.75, roughness: 0.25 }));
      const R = K.rng(4), OREG = new T.IcosahedronGeometry(1, 1);
      const oreAt = (p, m, r, x, y, z) => { const o = new T.Mesh(OREG, m); o.scale.set(r, r * 0.88, r); o.rotation.set(R() * 6, R() * 6, 0); o.position.set(x, y, z); p.add(o); return o; };
      for (let i = 0; i < 14; i++) { const a = R() * TAU, d = R() * 0.24; oreAt(g, oreCols[i % 6], 0.075, 2.12 + Math.sin(a) * d, 0.52 + R() * 0.07, 0.42 + Math.cos(a) * d); }
      const riders = [...Array(7)].map((_, i) => live(oreAt(cv, oreCols[(i * 2 + (i >> 1)) % 6], 0.085, 0, 0, 0)));
      // loose ore heaped against the rock
      for (let i = 0; i < 90; i++) { const s = i % 2 ? 1 : -1, d = Math.abs(R() + R() - 1); oreAt(g, oreCols[Math.floor(R() * 4) % 3], 0.07 + R() * 0.03, s * (1.05 + R() * 0.75), 0.06 + (1 - d) * 0.16 * R(), 0.72 + d * 0.75 * R()); }
      // coin chute + pot of coins
      const gold = std(0xffc21c, { metalness: 0.85, roughness: 0.22, emissive: 0x7a4a00, emissiveIntensity: 0.5 });
      const chute = [V(-1.55, 2.25, 0.35), V(-1.95, 1.75, 0.55), V(-2.1, 1.1, 0.62), V(-2.12, 0.55, 0.66)], curve = new T.CatmullRomCurve3(chute);
      tube(g, steel, chute.map((p) => p.clone().add(V(-0.13, 0, 0))), 0.025); tube(g, steel, chute.map((p) => p.clone().add(V(0.13, 0, 0))), 0.025); for (let i = 1; i < 8; i++) { const p = curve.getPoint(i / 8); box(g, steel, 0.26, 0.015, 0.03, p.x, p.y - 0.03, p.z - 0.05); }
      cyl(g, std(0x3a2b48, { metalness: 0.3 }), 0.36, 0.28, 0.42, -2.12, 0.21, 0.72, 0, 0, 0, 14); torus(g, gold, 0.36, 0.025, -2.12, 0.42, 0.72, PI / 2);
      for (let i = 0; i < 46; i++) { const a = R() * TAU, d = R() * 0.3; cyl(g, gold, 0.06, 0.06, 0.014, -2.12 + Math.sin(a) * d, 0.42 + (0.3 - d) * 0.45 + R() * 0.02, 0.72 + Math.cos(a) * d, R() * 0.7, 0, R() * 0.7, 12); }
      for (let i = 0; i < 16; i++) cyl(g, gold, 0.06, 0.06, 0.014, -2.12 + (R() - 0.5) * 1.1, 0.01, 0.95 + R() * 0.5, 0, 0, 0, 12);
      const coins = [...Array(8)].map(() => { const c = live(grp(g)); cyl(c, gold, 0.065, 0.065, 0.016, 0, 0, 0, PI / 2, 0, 0, 14); return c; });
      // rails and the mine-cart seat
      for (const s of [-1, 1]) box(g, steel, 0.05, 0.06, 2.5, s * 0.36, 0.09, 2.05); for (let i = 0; i < 8; i++) box(g, woodD, 1.06, 0.05, 0.16, 0, 0.035, 0.98 + i * 0.32);
      box(g, std(0xe8304f, { roughness: 0.4 }), 0.9, 0.2, 0.08, 0, 0.22, 3.26); box(g, wood, 0.1, 0.34, 0.1, -0.34, 0.17, 3.3); box(g, wood, 0.1, 0.34, 0.1, 0.34, 0.17, 3.3);
      const ct = grp(g, 0, 0, 2.15), rust = std(0x9a4a2a, { metalness: 0.4, roughness: 0.55 });
      const side = K.shape([[-0.42, 0.3], [0.42, 0.3], [0.54, 0.84], [-0.54, 0.84]], 0.04);
      for (const s of [-1, 1]) K.extrude(ct, rust, side, 0.045, s * 0.44 - 0.02, 0, 0, 0, PI / 2);
      box(ct, rust, 0.86, 0.06, 0.84, 0, 0.32, 0); box(ct, rust, 0.86, 0.56, 0.045, 0, 0.58, 0.49, 0.2); box(ct, std(0xff4f7b, { roughness: 0.5 }), 0.8, 0.13, 0.52, 0, 0.6, 0.18); box(ct, std(0xff4f7b, { roughness: 0.5 }), 0.8, 0.42, 0.1, 0, 0.88, 0.47, 0.18);
      for (const s of [-1, 1]) box(ct, yellow, 0.07, 0.06, 1.14, s * 0.44, 0.86, 0); box(ct, yellow, 0.92, 0.06, 0.07, 0, 1.12, 0.56, 0.18);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) { cyl(ct, dark, 0.15, 0.15, 0.08, sx * 0.38, 0.21, sz * 0.26, 0, 0, PI / 2); cyl(ct, yellow, 0.05, 0.05, 0.1, sx * 0.38, 0.21, sz * 0.26, 0, 0, PI / 2); }
      // a hard-hatted miner waves from the top
      const crew = K.stick({ pose: 'cheer', hat: 'hard', scarf: 0x2fb4ff, s: 0.6 }); crew.position.set(-1.25, 2.95, 0.12); crew.rotation.y = 0.25; g.add(live(crew));
      const update = (t) => {
        bit.rotation.y = -t * 3.2; chase(t); crew.position.y = 2.95 + Math.abs(Math.sin(t * 3)) * 0.05;
        riders.forEach((o, i) => { const f = (t * 0.16 + i / riders.length) % 1; o.position.copy(base).addScaledVector(dir, f); o.position.z += 0.11; o.rotation.x = t + i; });
        coins.forEach((c, i) => { const f = (t * 0.4 + i / coins.length) % 1; curve.getPoint(f, c.position); c.position.y += 0.05 + Math.abs(Math.sin(f * 18)) * 0.05; c.rotation.set(t * 5 + i, i, 0); });
      };
      return {
        group: g, screen, update, light: { color: 0xff8a4a, x: 0, y: 2.1, z: 1.7, i: 9, d: 6.5 }, light2: { color: 0x5fd8ff, x: 0.4, y: 3.7, z: 1.3, i: 3.2, d: 4.5 },
        solids: [{ x: 0, z: -0.25, w: 3.9, d: 1.5 }, { x: 2.12, z: 0.4, w: 0.75, d: 0.75 }, { x: -2.12, z: 0.7, w: 0.75, d: 0.75 }, { x: 0, z: 0.7, w: 1.8, d: 0.6 }, { x: 0, z: 2.2, w: 1.1, d: 1.25 }, { x: 0, z: 3.28, w: 0.9, d: 0.2 }],
        stand: [1.25, 2.5], view: 1.35, pools: [['#ff7a3a', 0.34, 5.4, 4.6, 0, 1.6]],
      };
    },
    attract(g, w, h, t) {
      const CO = ['#e07a3c', '#c3cad9', '#ffc330', '#a35bff', '#1fd67a', '#ff2d5c', '#4a7bff'], sp = 74, scroll = t * sp, RH = 25, tx = (yy) => w / 2 + Math.sin(yy * 0.008) * w * 0.24;
      g.fillStyle = '#e9e2f4'; g.fillRect(0, 0, w, h); g.fillStyle = '#ddd3ee'; for (let y = -((-scroll) % 48) - 48; y < h; y += 48) for (let x = 0; x < w; x += 48) if (((x / 48 + Math.floor((y - scroll) / 48)) & 1) === 0) g.fillRect(x, y, 48, 48);
      const vy = h * 0.66;
      for (let r = Math.floor((-scroll) / RH) - 1; r < (h - scroll) / RH + 1; r++) {
        const y = r * RH + scroll, path = tx(y - scroll);
        for (let c = -1; c < w / 27 + 1; c++) {
          const x = c * 27 + (r & 1) * 13.5; if (y > vy - 34 && Math.abs(x - path) < 50) continue;
          const b = (((Math.floor(-r / 14) % 7) + 7) % 7), hs = Math.abs(Math.sin(c * 12.9 + r * 78.2)) * 4; g.fillStyle = CO[b]; g.beginPath(); g.arc(x, y, 13.5 + hs, 0, TAU); g.fill();
          g.lineWidth = 3; g.strokeStyle = 'rgba(42,22,80,.55)'; g.stroke(); g.fillStyle = 'rgba(255,255,255,.65)'; g.beginPath(); g.ellipse(x - 4, y - 5, 4.5, 3, -0.5, 0, TAU); g.fill();
        }
      }
      const vx = tx(vy - scroll), an = Math.atan(Math.cos((vy - scroll) * 0.008) * 0.008 * w * 0.24) * -1; g.save(); g.translate(vx, vy); g.rotate(an); g.lineWidth = 5; g.strokeStyle = '#2a1650';
      const rb = (x, y, ww, hh, r, f) => { rr(g, x, y, ww, hh, r); g.fillStyle = f; g.fill(); g.stroke(); };
      for (const s of [-1, 1]) { rb(s * 30 - 7, -14, 14, 24, 5, '#2a1650'); rb(s * 30 - 7, 20, 14, 24, 5, '#2a1650'); rb(s * 26 - 6, 66, 12, 20, 5, '#2a1650'); }
      rb(-23, 52, 46, 46, 6, '#b5622f'); for (let i = 0; i < 9; i++) { g.fillStyle = CO[i % 3]; g.beginPath(); g.arc(-14 + (i % 3) * 14, 62 + Math.floor(i / 3) * 13, 8, 0, TAU); g.fill(); }
      rb(-25, -20, 50, 66, 9, '#ffc21c'); rb(-17, -12, 34, 18, 4, '#5d4a8f'); rb(-15, 24, 30, 14, 4, '#ff4f7b');
      g.beginPath(); g.arc(0, 18, 12, 0, TAU); g.fillStyle = '#ff9a1c'; g.fill(); g.stroke(); g.beginPath(); g.arc(0, 18, 5, 0, TAU); g.stroke();
      g.fillStyle = '#8d5bff'; for (let i = -2; i <= 2; i++) { const j = Math.sin(t * 30 + i) * 3; g.beginPath(); g.moveTo(i * 13 - 7, -38); g.lineTo(i * 13, -54 + j); g.lineTo(i * 13 + 7, -38); g.fill(); g.stroke(); } rb(-36, -40, 72, 17, 8, '#d7dcea'); g.restore();
      for (let i = 0; i < 5; i++) { const f = (t * 1.3 + i / 5) % 1; g.globalAlpha = 1 - f; text(g, '+$' + (i + 1) * 5, vx + Math.sin(i * 7) * 60, vy - 40 - f * 90, 24, { fill: '#ffd23c' }); g.globalAlpha = 1; }
      rr(g, w / 2 - 105, 14, 210, 50, 25); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 6; g.strokeStyle = '#2a1650'; g.stroke(); const m = Math.floor(120 * Math.pow(1.35, (t % 40))); text(g, '$' + (m > 1e6 ? (m / 1e6).toFixed(1) + 'M' : m.toLocaleString()), w / 2, 40, 32, { fill: '#27c46b' });
      pressE(g, w, h - 34, t); scan(g, w, h);
    },
  };

  /* ===================================================================
     NUMBER TOWER — a five-world castle keep. The screen sits in the gate, the drawbridge
     is the control panel, and a dragon is coiled round the tower watching you.
     =================================================================== */
  M.tower = {
    build() {
      const g = new T.Group(), R = K.rng(21);
      const BANDS = [['#6fae5e', '#7cc46a', '#b6f58a'], ['#86b4dc', '#a9d3f2', '#e2f6ff'], ['#7d4038', '#9a5140', '#ffb06b'], ['#5a4a8c', '#6d5aa6', '#a6ffcf'], ['#e8c98a', '#f7e2b0', '#ffffff']];
      const nums = ['+40', '×3', '80', '-50', '250', '×2', '÷3', '+600', '1489', '+7', '99', '×12', '500', '-8', '+25'];
      const WINS = []; for (let b = 0; b < 5; b++) for (let i = 0; i < 8; i++) WINS.push([(i + (b % 2) * 0.5) / 8, b, nums[(b * 5 + i * 3) % nums.length]]);
      const W = 2048, H = 1024;
      const stone = (c, w, h, em) => {
        c.fillStyle = em ? '#000' : '#444'; c.fillRect(0, 0, w, h); const bh = h / 5;
        for (let b = 0; b < 5; b++) {
          const y0 = h - (b + 1) * bh;
          if (!em) {
            const rows = 6; for (let r = 0; r < rows; r++) for (let x = -1; x < 26; x++) { const bw = w / 26, xx = x * bw + (r % 2) * bw * 0.5; c.fillStyle = BANDS[b][R() > 0.5 ? 0 : 1]; c.fillRect(xx, y0 + (r * bh) / rows, bw, bh / rows); c.fillStyle = `rgba(20,8,50,${R() * 0.28})`; c.fillRect(xx, y0 + (r * bh) / rows, bw, bh / rows); c.strokeStyle = 'rgba(30,14,66,.75)'; c.lineWidth = 4; c.strokeRect(xx, y0 + (r * bh) / rows, bw, bh / rows); c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(xx + 4, y0 + (r * bh) / rows + 4, bw - 8, 4); }
            c.fillStyle = 'rgba(30,14,66,.8)'; c.fillRect(0, y0 + bh - 7, w, 9); // ledge
            for (let i = 0; i < 40; i++) { const x = R() * w; c.fillStyle = BANDS[b][2]; if (b === 0) { c.beginPath(); c.moveTo(x - 14, y0 + bh); c.quadraticCurveTo(x, y0 + bh - 34, x + 14, y0 + bh); c.fill(); } if (b === 1) { c.beginPath(); c.moveTo(x - 10, y0); c.lineTo(x, y0 + 20 + R() * 40); c.lineTo(x + 10, y0); c.fill(); } }
          }
          if (b === 2) { c.strokeStyle = em ? '#ff6a1c' : '#ff8a3a'; c.lineWidth = em ? 5 : 6; for (let i = 0; i < 16; i++) { let x = R() * w, y = y0; c.beginPath(); c.moveTo(x, y); while (y < y0 + bh) { x += (R() - 0.5) * 60; y += 24; c.lineTo(x, y); } c.stroke(); } }
          if (b === 3 && em) { c.fillStyle = '#5affb0'; for (let i = 0; i < 20; i++) { c.globalAlpha = 0.6; c.beginPath(); c.arc(R() * w, y0 + R() * bh, 4 + R() * 5, 0, TAU); c.fill(); } c.globalAlpha = 1; }
          if (b === 4 && em) { c.fillStyle = '#ffe9a0'; for (let i = 0; i < 46; i++) { const x = R() * w, y = y0 + R() * bh, s = 3 + R() * 7; c.beginPath(); c.moveTo(x, y - s); c.lineTo(x + s * 0.25, y - s * 0.25); c.lineTo(x + s, y); c.lineTo(x + s * 0.25, y + s * 0.25); c.lineTo(x, y + s); c.lineTo(x - s * 0.25, y + s * 0.25); c.lineTo(x - s, y); c.lineTo(x - s * 0.25, y - s * 0.25); c.fill(); } }
        }
        for (const [u, b, n] of WINS) {
          const x = u * w, y = h - (b + 0.46) * bh, ww = 104, hh = 122, bad = /^[-÷]/.test(n), good = /^[+×]/.test(n), col = good ? '#6fe9ff' : bad ? '#ff5a78' : '#ffd23c';
          c.beginPath(); c.moveTo(x - ww / 2, y + hh / 2); c.lineTo(x - ww / 2, y - hh / 5); c.quadraticCurveTo(x - ww / 2, y - hh / 2, x, y - hh / 2); c.quadraticCurveTo(x + ww / 2, y - hh / 2, x + ww / 2, y - hh / 5); c.lineTo(x + ww / 2, y + hh / 2); c.closePath();
          if (em) { c.fillStyle = '#1a0f4a'; c.fill(); text(c, n, x, y + 10, 52, { fill: col, stroke: null, max: ww - 14 }); } else { c.fillStyle = '#120a2c'; c.fill(); c.lineWidth = 12; c.strokeStyle = '#2a1650'; c.stroke(); }
        }
      };
      const map = tex(W, H, (c, w, h) => stone(c, w, h, false)), em = tex(W, H, (c, w, h) => stone(c, w, h, true));
      const stoneM = new T.MeshStandardMaterial({ map, emissiveMap: em, emissive: 0xffffff, emissiveIntensity: 1.7, roughness: 0.85, envMapIntensity: 0.4 });
      const plain = std(0x8b7fb8, { roughness: 0.85 }), plainD = std(0x5d5088, { roughness: 0.9 }), roofR = std(0xff4f7b, { roughness: 0.5 }), roofB = std(0x4a6cff, { roughness: 0.5 }), wood = std(0x9a5b2e, { roughness: 0.75 }), woodD = std(0x6b3c1e, { roughness: 0.8 }), iron = std(0x4a4660, { metalness: 0.7, roughness: 0.4 }), gold = std(0xffc21c, { metalness: 0.7, roughness: 0.28 });
      const cz = -0.62, crenel = (p, r, y, n, s) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU; box(p, plain, s, s * 1.1, s * 0.8, Math.sin(a) * r, y, Math.cos(a) * r, 0, a, 0); } };
      { const m = new T.Mesh(new T.CylinderGeometry(0.92, 1.02, 3.0, 40, 1, true), stoneM); K.put(m, g, 0, 1.5, cz, 0, PI, 0); }
      cyl(g, plainD, 1.08, 0.94, 0.16, 0, 3.05, cz, 0, 0, 0, 40); cyl(g, plain, 1.08, 1.08, 0.1, 0, 3.17, cz, 0, 0, 0, 40); { const c = grp(g, 0, 0, cz); crenel(c, 0.98, 3.32, 14, 0.2); }
      cyl(g, plain, 0.6, 0.62, 0.5, 0, 3.4, cz, 0, 0, 0, 28); for (let i = 0; i < 6; i++) box(g, glow(0xffd98a, 1.8), 0.13, 0.22, 0.02, Math.sin(i * 1.047) * 0.612, 3.42, cz + Math.cos(i * 1.047) * 0.612, 0, i * 1.047, 0);
      cone(g, roofR, 0.78, 0.92, 0, 4.08, cz, 0, 0, 0, 28); torus(g, gold, 0.76, 0.03, 0, 3.64, cz, PI / 2); cyl(g, gold, 0.014, 0.014, 0.3, 0, 4.6, cz); ball(g, gold, 0.035, 0, 4.74, cz);
      // side turrets + curtain walls
      for (const s of [-1, 1]) {
        const q = grp(g, s * 1.28, 0, 0.02); const m = new T.Mesh(new T.CylinderGeometry(0.33, 0.37, 1.72, 24, 1, true), stoneM); K.put(m, q, 0, 0.86, 0, 0, s * 0.9 + PI, 0);
        cyl(q, plainD, 0.41, 0.34, 0.12, 0, 1.75, 0, 0, 0, 0, 24); cyl(q, plain, 0.41, 0.41, 0.06, 0, 1.84, 0, 0, 0, 0, 24); crenel(q, 0.36, 1.92, 9, 0.12);
        box(g, plain, 0.6, 1.5, 0.3, s * 0.86, 0.75, -0.02); for (const k of [-0.18, 0.02, 0.22]) box(g, plain, 0.12, 0.14, 0.32, s * (0.86 + k), 1.56, -0.02);
      }
      const flagT = live(plane(g, std(0xffe14d, { side: T.DoubleSide, emissive: 0xffe14d, emissiveIntensity: 0.25 }), 0.4, 0.2, 0.2, 4.6, cz)); flagT.geometry = new T.PlaneGeometry(0.4, 0.2, 8, 1);
      const cone2 = grp(g, -1.28, 0, 0.02); cone(cone2, roofB, 0.44, 0.62, 0, 2.18, 0, 0, 0, 0, 22); ball(cone2, gold, 0.04, 0, 2.52, 0);
      // gatehouse: an arch with the screen inside
      const arch = K.shape([[-0.86, 0], [0.86, 0], [0.86, 2.02, 0.02], [0.52, 2.46, 0.3], [-0.52, 2.46, 0.3], [-0.86, 2.02, 0.02]]); arch.holes.push(K.rrect(1.36, 0.92, 0.07, 0, 1.5));
      K.extrude(g, plain, arch, 0.42, 0, 0, 0.2, 0, 0, 0, 0.03);
      for (let i = 0; i < 9; i++) { const f = i / 8, x = -0.76 + f * 1.52; box(g, i % 2 ? plainD : std(0xa99fd0, { roughness: 0.85 }), 0.17, 0.09, 0.05, x, 1.0, 0.65); } for (const s of [-1, 1]) for (let i = 0; i < 5; i++) box(g, (i + (s > 0)) % 2 ? plainD : std(0xa99fd0, { roughness: 0.85 }), 0.1, 0.185, 0.05, s * 0.76, 1.13 + i * 0.187, 0.65);
      const screen = makeScreen(g, 1.36, 0.92, 420, 0, 1.5, 0.5);
      box(g, std(0x120a24), 1.4, 0.96, 0.1, 0, 1.5, 0.42);
      // glowing gem crest + banner
      const bn = grp(g, 0, 2.2, 0.68);
      plane(bn, lit(tex(1024, 296, (c, w, h) => {
        const b = c.createLinearGradient(0, 0, 0, h); b.addColorStop(0, '#2a4fd0'); b.addColorStop(1, '#6a3ad8'); c.fillStyle = b; c.fillRect(0, 0, w, h); c.strokeStyle = '#ffc21c'; c.lineWidth = 16; c.strokeRect(12, 12, w - 24, h - 24);
        text(c, 'NUMBER', w / 2, 88, 118, { fill: '#ffe14d', lw: 24, drop: 7 }); text(c, 'TOWER', w / 2, 206, 128, { fill: '#fff', lw: 26, drop: 8 });
      }), 0.85), 1.5, 0.43, 0, 0, 0); box(bn, gold, 1.56, 0.03, 0.05, 0, 0.23, 0); box(bn, gold, 1.56, 0.03, 0.05, 0, -0.23, 0);
      // portcullis with a warm glow behind it
      box(g, glow(0xff7a24, 0.9), 1.1, 0.72, 0.02, 0, 0.4, 0.656); for (let i = 0; i < 7; i++) box(g, iron, 0.045, 0.8, 0.05, -0.48 + i * 0.16, 0.42, 0.68); for (const y of [0.2, 0.45, 0.7]) box(g, iron, 1.12, 0.045, 0.05, 0, y, 0.69); for (let i = 0; i < 7; i++) cone(g, iron, 0.035, 0.09, -0.48 + i * 0.16, 0.05, 0.68, PI, 0, 0, 6);
      // drawbridge control deck: chains, four rune buttons and a sword-in-stone joystick
      const db = grp(g, 0, 0.92, 0.66, 0.2); for (let i = 0; i < 6; i++) box(db, i % 2 ? wood : woodD, 0.245, 0.07, 0.56, -0.62 + i * 0.248, 0, 0.28); box(db, iron, 1.52, 0.09, 0.05, 0, 0, 0.55); box(db, iron, 1.52, 0.085, 0.05, 0, 0, 0.12);
      for (const s of [-1, 1]) for (let i = 0; i < 11; i++) { const f = i / 10; torus(g, iron, 0.03, 0.009, s * (0.72 + f * 0.05), 0.86 + f * 0.98, 1.16 - f * 0.46, 0.4, i % 2 ? PI / 2 : 0, 0, TAU, 8); }
      const cap = (s, col) => lit(tex(128, 128, (c) => { c.fillStyle = col; c.beginPath(); c.arc(64, 64, 64, 0, TAU); c.fill(); text(c, s, 64, 70, 92, { stroke: '#2a1650', lw: 14 }); }), 1.3, { transparent: true });
      [['+', '#27c46b'], ['×', '#2fb4ff'], ['−', '#ff9a1c'], ['÷', '#ff3f62']].forEach(([s, c], i) => { const x = 0.04 + i * 0.17; cyl(db, iron, 0.075, 0.08, 0.04, x, 0.05, 0.33); cyl(db, std(c), 0.062, 0.062, 0.05, x, 0.07, 0.33); plane(db, cap(s, c), 0.115, 0.115, x, 0.097, 0.33, -PI / 2); });
      K.rock(db, plainD, 4, 0.15, 0.1, 0.13, -0.42, 0.07, 0.32); { const sw = grp(db, -0.42, 0.13, 0.32, -0.12, 0.4, 0.08); box(sw, std(0xe6f3ff, { metalness: 0.9, roughness: 0.15, emissive: 0x7fd0ff, emissiveIntensity: 0.5 }), 0.045, 0.2, 0.014, 0, 0.08, 0); box(sw, gold, 0.17, 0.028, 0.035, 0, 0.19, 0); cyl(sw, woodD, 0.014, 0.014, 0.1, 0, 0.25, 0); ball(sw, std(0xff2d5c, { roughness: 0.15, emissive: 0xff2d5c, emissiveIntensity: 0.6 }), 0.026, 0, 0.31, 0); }
      // moat ring of light
      torus(g, glow(0x38c8ff, 1.5), 1.62, 0.03, 0, 0.035, -0.35, PI / 2, 0, 0, TAU, 70);
      // ---- the dragon ----
      const dm = std(0xff3f68, { roughness: 0.42, emissive: 0x7a0a2a, emissiveIntensity: 0.4 }), bm = std(0xffc27a, { roughness: 0.5, emissive: 0x7a3a10, emissiveIntensity: 0.4 }), wm = std(0xa81c4a, { roughness: 0.55, side: T.DoubleSide, emissive: 0x5a0a30, emissiveIntensity: 0.7 }), sm = std(0xffe9c4, { roughness: 0.4 });
      const sp = new T.CatmullRomCurve3([V(1.95, 0.05, 1.15), V(1.88, 0.12, 0.6), V(1.75, 0.38, -0.2), V(1.35, 0.85, -1.15), V(0.4, 1.35, -1.86), V(-0.7, 1.8, -1.6), V(-1.36, 2.22, -0.85), V(-1.3, 2.62, 0.02), V(-0.86, 2.92, 0.62), V(-0.42, 3.02, 0.86)], false, 'centripetal');
      const rad = (f) => f < 0.62 ? 0.035 + Math.pow(f / 0.62, 0.8) * 0.21 : 0.245 - Math.pow((f - 0.62) / 0.38, 1.1) * 0.1;
      const skin = (off, mat, k, rot) => { // tapered tube along the spine; off = how far toward the belly
        const N = 130, S = 14, pos = [], idx = [], uvs = [];
        for (let i = 0; i <= N; i++) { const f = i / N, p = sp.getPointAt(f), tn = sp.getTangentAt(f), r = rad(f) * k; const side = new T.Vector3().crossVectors(tn, V(0, 1, 0)).normalize(), up = new T.Vector3().crossVectors(side, tn).normalize(); for (let j = 0; j <= S; j++) { const a = (j / S) * TAU + rot; const v = p.clone().addScaledVector(side, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r - off * rad(f)); pos.push(v.x, v.y, v.z); uvs.push(f, j / S); } }
        for (let i = 0; i < N; i++) for (let j = 0; j < S; j++) { const a = i * (S + 1) + j, b = a + S + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
        const ge = new T.BufferGeometry(); ge.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); ge.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2)); ge.setIndex(idx); ge.computeVertexNormals(); const m = new T.Mesh(ge, mat); g.add(m);
      };
      skin(0, dm, 1, 0); skin(0.2, bm, 0.86, 0);
      for (let i = 3; i < 40; i++) { const f = i / 41, p = sp.getPointAt(f), r = rad(f), tn = sp.getTangentAt(f), side = new T.Vector3().crossVectors(tn, V(0, 1, 0)).normalize(), up = new T.Vector3().crossVectors(side, tn).normalize(); const c = cone(g, sm, r * 0.34, r * 0.75, 0, 0, 0, 0, 0, 0, 6); c.position.copy(p).addScaledVector(up, r * 1.12); c.quaternion.setFromUnitVectors(V(0, 1, 0), up.addScaledVector(tn, -0.35).normalize()); }
      { const e = sp.getPointAt(0.004); const q = cone(g, wm, 0.13, 0.3, e.x + 0.02, 0.09, e.z + 0.14, PI / 2, 0, 0, 4); q.scale.z *= 0.35; }
      // claws gripping the battlements
      for (const [x, y, z, ry] of [[-1.02, 2.98, 0.1, 0.4], [-0.62, 3.0, 0.42, 0.9]]) { const c = grp(g, x, y, z, 0, ry); ball(c, dm, 0.12, 0, 0.1, -0.02, 1, 0.8, 1.2); for (const s of [-1, 0, 1]) cone(c, sm, 0.028, 0.13, s * 0.07, 0.02, 0.13, PI * 0.72, 0, 0, 6); }
      // wings flare behind the keep
      const wings = [-1, 1].map((s) => {
        const w = live(grp(g, s * 0.42, 2.25, -1.62)), sh = new T.Shape(); sh.moveTo(0, 0); sh.quadraticCurveTo(0.35, 0.95, 1.0, 1.5); sh.quadraticCurveTo(1.45, 1.35, 1.95, 0.95); sh.quadraticCurveTo(1.5, 0.95, 1.5, 0.5); sh.quadraticCurveTo(1.12, 0.62, 1.02, 0.12); sh.quadraticCurveTo(0.7, 0.32, 0.5, -0.2); sh.quadraticCurveTo(0.2, 0.05, 0, 0);
        const m = new T.Mesh(new T.ShapeGeometry(sh, 10), wm); w.add(m); for (const e of [[1.95, 0.95], [1.5, 0.5], [1.02, 0.12], [0.5, -0.2]]) tube(w, dm, [V(0, 0, 0.02), V(0.38, 0.85, 0.05), V(1.0, 1.5, 0.03), V((1 + e[0]) / 2 + 0.06, (1.5 + e[1]) / 2 + 0.05, 0.02), V(e[0], e[1], 0)], 0.028, false, 26); cone(w, sm, 0.04, 0.2, 1.02, 1.6, 0.03, 0, 0, -0.3, 6); w.scale.x = s; return w;
      });
      // head: long snout, horns, frills, glowing eyes, a jaw that breathes
      const hd = live(grp(g, -0.36, 3.02, 0.92)); hd.scale.setScalar(1.25);
      ball(hd, dm, 0.17, 0, 0.02, 0, 1, 0.82, 1.15); K.extrude(hd, dm, K.shape([[-0.13, 0], [0.13, 0], [0.085, 0.34], [-0.085, 0.34]], 0.05), 0.1, 0, 0.05, 0.06, PI / 2, 0, 0, 0.018); for (const s of [-1, 1]) { ball(hd, dm, 0.035, s * 0.05, 0.075, 0.38); ball(hd, std(0x2a0a18), 0.014, s * 0.055, 0.085, 0.408); }
      const jaw = live(grp(hd, 0, -0.06, 0.04)); K.extrude(jaw, dm, K.shape([[-0.11, 0], [0.11, 0], [0.065, 0.31], [-0.065, 0.31]], 0.04), 0.045, 0, 0, 0.03, PI / 2, 0, 0, 0.012); box(jaw, std(0xff7a9a, { emissive: 0xff2d5c, emissiveIntensity: 0.6 }), 0.1, 0.02, 0.26, 0, 0.012, 0.16);
      for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) { cone(hd, sm, 0.016, 0.055, s * (0.115 - i * 0.008), -0.075, 0.14 + i * 0.06, PI, 0, 0, 5); if (i < 4) cone(jaw, sm, 0.013, 0.05, s * (0.088 - i * 0.008), 0.03, 0.12 + i * 0.06, 0, 0, 0, 5); }
        tube(hd, sm, [V(s * 0.08, 0.12, -0.06), V(s * 0.14, 0.27, -0.16), V(s * 0.17, 0.36, -0.32), V(s * 0.13, 0.46, -0.42)], 0.032, false, 14); cone(hd, sm, 0.02, 0.09, s * 0.13, 0.5, -0.455, -0.9, 0, 0, 6);
        const ey = grp(hd, s * 0.115, 0.075, 0.1, 0, s * 0.75, 0); ball(ey, glow(0xffe23c, 2.4), 0.042, 0, 0, 0, 1, 0.8, 0.6); box(ey, std(0x120418), 0.012, 0.055, 0.012, 0, 0, 0.026); box(hd, dm, 0.1, 0.035, 0.12, s * 0.105, 0.128, 0.1, 0.15, s * 0.5, -s * 0.35);
        const fr = K.extrude(hd, wm, K.shape([[0, -0.08], [0.2, -0.16], [0.17, -0.02], [0.27, 0.06], [0.14, 0.08], [0.16, 0.2], [0, 0.1]], 0.01), 0.01, s * 0.13, 0.02, -0.08, 0, -s * 0.6, 0); fr.scale.x = s; }
      const breath = K.pool(hd, 0xff7a24, 0.7, 0.5, 0.5, 0, -0.06, 0.42, 0);
      // the hero faces it from the right-hand turret
      const hero = K.stick({ pose: 'hero', mood: 'brave', cape: 0x2fb4ff, sword: true, hat: 'crown', s: 0.68 }); hero.position.set(1.28, 1.87, 0.02); hero.rotation.y = -0.85; g.add(live(hero));
      const bob = V(0, 0, 0), q0 = new T.Quaternion(), e0 = new T.Euler();
      const update = (t, dt, near, player) => {
        jaw.rotation.x = 0.16 + Math.max(0, Math.sin(t * 0.9)) * 0.3; breath.material.color.setHex(0xff7a24).multiplyScalar(0.25 + Math.max(0, Math.sin(t * 0.9)) * 0.9);
        wings.forEach((w, i) => { w.rotation.y = (i ? 1 : -1) * (0.18 + Math.sin(t * 1.1) * 0.12); });
        // the head follows the player
        if (player) { bob.copy(player); g.worldToLocal(bob); bob.sub(hd.position); const yaw = K.clamp(Math.atan2(bob.x, bob.z), -1.1, 1.1), pit = K.clamp(-Math.atan2(bob.y, Math.hypot(bob.x, bob.z)), -0.1, 0.8); q0.setFromEuler(e0.set(pit + Math.sin(t * 1.3) * 0.04, yaw, Math.sin(t * 0.7) * 0.07, 'YXZ')); hd.quaternion.slerp(q0, Math.min(1, dt * 2.5)); }
        hero.rotation.z = Math.sin(t * 2.2) * 0.03; const p = flagT.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + 0.2; p.setZ(i, Math.sin(t * 5 - x * 12) * 0.05 * (x / 0.4)); } p.needsUpdate = true;
      };
      return {
        group: g, screen, update, light: { color: 0x6f8dff, x: 0, y: 1.9, z: 1.9, i: 8, d: 6 }, light2: { color: 0xffc27a, x: -2.0, y: 3.3, z: 2.0, i: 3, d: 4.5 },
        solids: [{ x: 0, z: -0.6, w: 2.1, d: 2.1 }, { x: 0, z: 0.3, w: 3.2, d: 0.8 }, { x: 0, z: 0.85, w: 1.6, d: 0.7 }, { x: 1.85, z: 0.3, w: 0.35, d: 1.9 }],
        stand: [0, 2.15], view: 1.2, pools: [['#4a7bff', 0.4, 5.2, 4.4, 0, 1.4]],
      };
    },
    attract(g, w, h, t) {
      const TH = [['#4fb8ff', '#d9f6ff', '#c3bce3', '#6fb2ff', 'goblin'], ['#3f63b8', '#cfe6ff', '#e2edf9', '#a6d4ff', 'yeti'], ['#4a0f24', '#ff9b4a', '#5e3530', '#ff9b6b', 'imp'], ['#160730', '#6a3aa0', '#4f4275', '#8f72d6', 'skeleton'], ['#ff9fda', '#fff0c8', '#fff6e2', '#ffd76b', 'knight']];
      const CY = 9, wi = Math.floor(t / CY) % 5, th = TH[wi], lt = t % CY, b = g.createLinearGradient(0, 0, 0, h); b.addColorStop(0, th[0]); b.addColorStop(1, th[1]); g.fillStyle = b; g.fillRect(0, 0, w, h);
      const RW = 128, RH = 84, X0 = w - 3 * RW - 24, Y0 = h - 46, rooms = [[0, 0, '+40'], [1, 0, '×3'], [1, 1, '99', 1], [2, 1, '+250'], [2, 2, '300', 1]], pow = [12, 52, 156, 57, 307, 7];
      g.fillStyle = th[2]; g.strokeStyle = '#2a1650'; g.lineWidth = 6; rr(g, X0 - 10, Y0 - 3 * RH - 12, 3 * RW + 20, 3 * RH + 20, 8); g.fill(); g.stroke();
      const step = Math.min(5, Math.max(0, Math.floor((lt - 0.8) / 1.35)));
      for (let c = 0; c < 3; c++) for (let f = 0; f < 3; f++) {
        const x = X0 + c * RW, y = Y0 - (f + 1) * RH, i = rooms.findIndex((r) => r[0] === c && r[1] === f), nx = i === step; g.fillStyle = i < 0 ? '#3a2f5c' : th[3]; rr(g, x + 5, y + 5, RW - 10, RH - 10, 6); g.fill(); g.lineWidth = nx ? 8 : 4; g.strokeStyle = nx ? '#ffe14d' : '#2a1650'; g.stroke(); if (i < 0 || i < step) continue;
        if (rooms[i][3]) draw(g, th[4], x + RW * 0.68, y + RH * 0.58, 62, 62); text(g, rooms[i][2], x + RW * (rooms[i][3] ? 0.3 : 0.5), y + RH * 0.5, 34, { fill: rooms[i][3] ? '#ff6b7a' : '#9df3ff', lw: 8 });
      }
      const at = step ? rooms[step - 1] : [-1, 0], hx = X0 + at[0] * RW + (step ? 34 : 40), hy = Y0 - at[1] * RH - 34, k = ((lt - 0.8) / 1.35) % 1, hop = lt > 0.8 && lt < 7 ? Math.abs(Math.sin(Math.min(1, k * 3) * PI)) * 14 : 0; draw(g, 'hero', hx, hy - hop, 46, 65); text(g, String(pow[Math.min(step, 5)]), hx, hy - 48 - hop, 27, { fill: '#9df3ff', lw: 7 });
      draw(g, 'dragon', 74, 92 + Math.sin(t * 2) * 6, 130, 130, true); if (step >= 5) text(g, 'CLEAR!', X0 + RW * 1.5, h * 0.42, 78, { fill: '#ffe14d', rim: '#fff', rot: -0.1 });
      pressE(g, w, h - 22, t, 30); scan(g, w, h);
    },
  };

  /* ===================================================================
     PICK ONE! — a giant phone on a game-show stage, showing the "ad". Two glass domes hold the
     answers, a huge cartoon hand can't decide, and Bo and Pip shiver under their own rain cloud.
     =================================================================== */
  M.pick = {
    build() {
      const g = new T.Group();
      const purple = std(0x7a45f0, { roughness: 0.3, metalness: 0.15 }), purpleD = std(0x3c1f8a, { roughness: 0.35 }), chrome = std(0xd8dcf0, { metalness: 0.95, roughness: 0.12 }), dark = std(0x140c26, { roughness: 0.35 }), white = std(0xe8e4f8, { roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 0.05 }), pink = std(0xff4f9a, { roughness: 0.3 });
      // stage
      const st = K.rrect(4.7, 1.9, 0.5); K.extrude(g, purpleD, st, 0.16, 0, 0, 0.1, -PI / 2); K.extrude(g, std(0x1d1040, { roughness: 0.15, metalness: 0.3 }), K.rrect(4.54, 1.74, 0.44), 0.02, 0, 0.16, 0.1, -PI / 2);
      const edge = st.getSpacedPoints(72).slice(0, 72).map((p) => V(p.x * 1.004, 0.09, 0.1 - p.y * 1.004)); const chaseA = bulbs(g, edge, 0.03, '#fff0b0', '#ff4f9a', 7, 4);
      // the phone
      const ph = grp(g, 0, 0.42, -0.28, -0.07); box(g, purpleD, 1.2, 0.4, 0.5, 0, 0.3, -0.28);
      K.extrude(ph, purple, K.rrect(1.56, 2.72, 0.24, 0, 1.4), 0.2, 0, 0, -0.1, 0, 0, 0, 0.045); K.extrude(ph, dark, K.rrect(1.46, 2.62, 0.2, 0, 1.4), 0.02, 0, 0, 0.13);
      const screen = makeScreen(ph, 1.3, 2.3, 330, 0, 1.42, 0.158, 0, 0.88);
      box(ph, dark, 0.34, 0.06, 0.02, 0, 2.63, 0.155); ball(ph, std(0x2a3a8a, { roughness: 0.05, metalness: 0.6 }), 0.022, 0.1, 2.63, 0.166, 1, 1, 0.4); torus(ph, chrome, 0.055, 0.008, 0, 0.18, 0.156);
      for (const [y, h] of [[2.1, 0.3], [1.7, 0.18], [1.45, 0.18]]) box(ph, pink, 0.05, h, 0.09, 0.84, y, 0);
      tube(ph, glow(0xb06bff, 1.7), K.rrect(1.64, 2.8, 0.27, 0, 1.4).getSpacedPoints(70).slice(0, 70).map((p) => V(p.x, p.y, 0.1)), 0.016, true, 180);
      // sign above the phone
      const sg = live(grp(g, 0, 3.66, -0.2)); const sign = K.sign(sg, 2.5, 0.8, 380, (c, w, h) => { c.clearRect(0, 0, w, h); c.globalAlpha = 0.5; text(c, 'PICK ONE!', w / 2, h / 2, h * 0.62, { fill: '#ff3f9a', stroke: null, max: w * 0.86 }); c.globalAlpha = 1; K.neonText(c, 'PICK ONE!', w / 2, h / 2, h * 0.62, '#ff5fb0', { lw: 8, max: w * 0.86 }); }, 1.2, 0, 0, 0.06);
      box(sg, dark, 2.42, 0.62, 0.05, 0, 0, 0); tube(sg, glow(0x4fe0ff, 1.7), K.rrect(2.44, 0.66, 0.3).getSpacedPoints(60).slice(0, 60).map((p) => V(p.x, p.y, 0.04)), 0.017, true, 140); for (const s of [-1, 1]) cyl(g, chrome, 0.022, 0.022, 0.4, s * 0.55, 3.26, -0.36);
      // answer pedestals: umbrella or bomb?
      const ped = [-1, 1].map((s) => {
        const q = grp(g, s * 1.86, 0.18, 0.2, 0, -s * 0.2), c = s < 0 ? 0x2fe08a : 0xffb81c;
        cyl(q, purple, 0.36, 0.42, 0.68, 0, 0.34, 0, 0, 0, 0, 32); torus(q, glow(c, 1.8), 0.4, 0.016, 0, 0.08, 0, PI / 2); torus(q, glow(c, 1.8), 0.365, 0.016, 0, 0.66, 0, PI / 2); cyl(q, chrome, 0.38, 0.38, 0.05, 0, 0.7, 0, 0, 0, 0, 32);
        plane(q, lit(tex(256, 256, (x) => { x.clearRect(0, 0, 256, 256); text(x, s < 0 ? 'A' : 'B', 128, 134, 200, { fill: s < 0 ? '#5dffac' : '#ffd23c', lw: 26 }); }), 1.1, { transparent: true }), 0.4, 0.4, 0, 0.36, 0.405, -0.09);
        const it = live(grp(q, 0, 1.1, 0));
        const glass = new T.Mesh(new T.SphereGeometry(0.36, 28, 16, 0, TAU, 0, PI / 2), new T.MeshStandardMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.14, roughness: 0.03, metalness: 0.1, envMapIntensity: 2.4, depthWrite: false })); glass.scale.y = 1.9; K.put(glass, q, 0, 0.72, 0); glass.renderOrder = 3; ball(q, chrome, 0.035, 0, 1.42, 0);
        K.pool(q, c, 0.8, 0.9, 0.9, 0, 0.735, 0); K.pool(q, c, 0.5, 1.1, 1.3, 0, 1.1, -0.2, 0); return it;
      });
      { // umbrella
        const u = ped[0], cols = [std(0xb84ae8, { side: T.DoubleSide, roughness: 0.5 }), std(0xff8ad8, { side: T.DoubleSide, roughness: 0.5 })];
        for (let i = 0; i < 8; i++) K.put(new T.Mesh(new T.SphereGeometry(0.27, 6, 8, (i / 8) * TAU, TAU / 8, 0, PI * 0.42), cols[i % 2]), u, 0, -0.1, 0); cyl(u, chrome, 0.01, 0.01, 0.5, 0, -0.06, 0); torus(u, std(0x8a4a20), 0.035, 0.012, 0.035, -0.31, 0, 0, 0, PI, PI, 12); ball(u, chrome, 0.018, 0, 0.19, 0);
      }
      const spark = (() => { // bomb
        const b = ped[1], blk = std(0x3a3558, { roughness: 0.18, metalness: 0.4 }); ball(b, blk, 0.2, 0, -0.06, 0); cyl(b, std(0x8d93a8, { metalness: 0.7 }), 0.06, 0.06, 0.06, 0.09, 0.12, 0, 0, 0, -0.6); tube(b, std(0xd9a86c), [V(0.11, 0.15, 0), V(0.17, 0.22, 0), V(0.14, 0.29, 0.03)], 0.012, false, 12); const s = live(K.put(new T.Mesh(new T.OctahedronGeometry(0.04), glow(0xffb03a, 4)), b, 0.14, 0.3, 0.03)); return s;
      })();
      // console with two slab buttons
      const cn = grp(g, 0, 0.16, 0.72); K.extrude(cn, purple, K.shape([[0, 0], [0.36, 0], [0.42, 0.52], [0.02, 0.7]], 0.05), 1.34, -0.67, 0, 0.42, 0, PI / 2, 0);
      const top = grp(cn, 0, 0.65, 0.2, 0.42);
      const btns = [-1, 1].map((s) => { cyl(top, chrome, 0.2, 0.21, 0.04, s * 0.32, 0.0, 0, 0, 0, 0, 30); const b = live(grp(top, s * 0.32, 0.03, 0)); const m = new T.MeshBasicMaterial({ color: 0xffffff }); const d = new T.Mesh(new T.SphereGeometry(0.17, 24, 10, 0, TAU, 0, PI / 2), m); d.scale.y = 0.55; b.add(d); b.userData.m = m; b.userData.c = new T.Color(s < 0 ? 0x1fd67a : 0xff9a1c); return b; });
      plane(cn, lit(tex(512, 200, (c, w, h) => { c.fillStyle = '#2a1650'; c.fillRect(0, 0, w, h); text(c, '99% PICK WRONG', w / 2, h / 2, 70, { fill: '#ffe14d', max: w * 0.9 }); }), 0.95), 0.94, 0.3, 0, 0.28, 0.42, -0.1);
      // Bo and Pip on top of the phone, under a cloud
      const bo = K.stick({ pose: 'hug', mood: 'cold', hat: 'cap', pack: 0xff9a3d, scarf: 0xe8304f, s: 0.62 }), pip = K.stick({ pose: 'hug', mood: 'cold', hair: 0xc2452e, dress: 0x3ccf6e, bow: 0xffe14d, s: 0.6 });
      const duo = live(grp(g, 0, 0, 0)); bo.position.set(-1.12, 0.18, 0.62); bo.rotation.y = 0.2; pip.position.set(1.12, 0.18, 0.62); pip.rotation.y = -0.2; duo.add(bo, pip);
      const clouds = [-1, 1].map((s) => { const c = live(grp(g, s * 1.12, 1.3, 0.62)), m = std(0xaab4e0, { roughness: 0.9, emissive: 0x3a4a9a, emissiveIntensity: 0.6 }); ball(c, m, 0.13, -0.13, 0, 0); ball(c, m, 0.17, 0.02, 0.05, 0); ball(c, m, 0.12, 0.17, 0, 0); ball(c, m, 0.13, 0.03, -0.03, 0.07); return c; });
      const drops = new T.InstancedMesh(new T.BoxGeometry(0.008, 0.07, 0.008), glow(0x7fd8ff, 1.5), 44); drops.userData.live = true; drops.frustumCulled = false; g.add(drops); const m4 = new T.Matrix4(), RD = K.rng(8), dp = [...Array(44)].map((_, i) => [(i % 2 ? 1 : -1) * 1.12 + (RD() - 0.5) * 0.4, 0.62 + (RD() - 0.5) * 0.24, RD()]);
      // the hand: white glove, blue cuff, on a boom from the back
      const hand = live(grp(g, 0, 2.2, 0.75)); hand.scale.setScalar(1.12);
      { const hs = grp(hand, 0, 0, 0, 0, 0, 0); ball(hs, white, 0.15, 0, 0, 0, 1, 1.05, 0.62); rods(hs, white, [V(-0.09, -0.08, 0), V(-0.1, -0.36, 0.02)], 0.052); [[0.0, -0.17], [0.075, -0.155], [0.135, -0.12]].forEach(([x, y]) => { ball(hs, white, 0.052, x, y, 0.03, 1, 1.25, 1.1); }); rods(hs, white, [V(-0.13, 0.02, 0.02), V(-0.21, -0.08, 0.06)], 0.046); cyl(hs, std(0x2fb4ff, { roughness: 0.35 }), 0.13, 0.15, 0.11, 0.02, 0.19, 0); cyl(hs, chrome, 0.045, 0.045, 0.2, 0.02, 0.33, 0); torus(hs, std(0x2a9de0), 0.135, 0.018, 0.02, 0.14, 0, PI / 2); }
      const boomM = std(0xc9cfe8, { metalness: 0.9, roughness: 0.2 }), boom = live(new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 1, 10), boomM)); g.add(boom); ball(g, purple, 0.08, 0, 3.26, -0.1); const root = V(0, 3.26, -0.1), tip = V(0, 0, 0), d = V(0, 0, 0), UP = V(0, 1, 0);
      const update = (t, dt, near) => {
        chaseA(t); const fl = Math.sin(t * 40) > 0.96 && Math.sin(t * 0.7) > 0.8 ? 0.35 : 1; sign.material.color.setScalar(1.2 * fl);
        ped[0].rotation.y = t * 0.8; ped[1].rotation.y = -t * 0.8; spark.scale.setScalar(0.7 + Math.random() * 0.8);
        const cyc = (t * 0.28) % 1, side = cyc < 0.5 ? -1 : 1, f = (cyc % 0.5) * 2, mv = K.clamp(f / 0.35, 0, 1), e = mv * mv * (3 - 2 * mv), x = 1.86 * (side * -1 + side * 2 * e), tap = f > 0.45 && f < 0.95 ? Math.abs(Math.sin((f - 0.45) * TAU * 2)) : 0;
        hand.position.set(x * 0.98, 2.42 - Math.abs(x) * 0.06 - tap * 0.12, 0.42); hand.rotation.z = x * -0.12; hand.rotation.y = -x * 0.2;
        tip.set(0.02, 0.44, 0).applyEuler(hand.rotation).multiplyScalar(1.12).add(hand.position); d.subVectors(tip, root); boom.position.copy(root).addScaledVector(d, 0.5); boom.scale.y = d.length(); boom.quaternion.setFromUnitVectors(UP, d.normalize());
        btns.forEach((b, i) => { const on = (i ? 1 : -1) === side && f > 0.4; b.userData.m.color.copy(b.userData.c).multiplyScalar(on ? 2.2 : 0.55); b.position.y = 0.03 - (on && tap > 0.7 ? 0.02 : 0); });
        const sh = Math.sin(t * 46) * 0.006; bo.position.x = -1.12 + sh; pip.position.x = 1.12 - sh; clouds.forEach((c, i) => { c.position.y = 1.32 + Math.sin(t * 1.4 + i) * 0.03; });
        dp.forEach((q, i) => { drops.setMatrixAt(i, m4.makeTranslation(q[0], 1.24 - ((t * 1.7 + q[2]) % 1) * 1.05, q[1])); }); drops.instanceMatrix.needsUpdate = true;
      };
      return {
        group: g, screen, update, light: { color: 0xc27bff, x: 0, y: 1.7, z: 2.4, i: 7, d: 6 }, light2: { color: 0xff5fb0, x: 0, y: 3.7, z: 0.9, i: 4, d: 4.5 },
        solids: [{ x: 0, z: 0.1, w: 4.6, d: 1.85 }, { x: 0, z: 0.95, w: 1.5, d: 0.5 }], stand: [0, 2.3], view: 1.9, pools: [['#a04bff', 0.42, 5.4, 4.4, 0, 1.5]],
      };
    },
    attract(g, w, h, t) {
      const SC = [['forest', 'cold', null, "It's pouring!", 'umbrella', 'cake'], ['ocean', 'scared', 'shark', 'Overboard! A shark!', 'bomb', 'boat'], ['snow', 'scared', 'bear', 'A grumpy bear!', 'honey', 'slingshot']];
      const CY = 6, i = Math.floor(t / CY) % 3, s = SC[i], lt = t % CY, right = i === 1 ? 1 : 0, win = lt > 4.1; g.fillStyle = '#1d1040'; g.fillRect(0, 0, w, h); const bg = SP['bg-' + s[0]]; if (bg && bg !== 1) g.drawImage(bg, (w - h * 0.75) / 2, 0, h * 0.75, h);
      if (i === 0) { g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 3; for (let k = 0; k < 40; k++) { const x = (k * 71) % w, y = (k * 137 + t * 900) % (h * 0.72); g.beginPath(); g.moveTo(x, y); g.lineTo(x - 8, y + 26); g.stroke(); } }
      const jit = win ? -Math.abs(Math.sin(t * 9)) * 16 : Math.sin(t * 50) * 2; draw(g, 'duo-' + (win ? 'happy' : s[1]), w * 0.34 + (win ? 0 : jit), h * 0.55 + (win ? jit : 0), w * 0.52, w * 0.484); if (s[2]) draw(g, s[2], w * 0.8 + (win ? (lt - 4.1) * 260 : Math.sin(t * 5) * 6), h * 0.57, w * 0.4, w * 0.37);
      if (win && i === 0) draw(g, 'it-umbrella', w * 0.36, h * 0.38, w * 0.42, w * 0.42);
      rr(g, w * 0.07, h * 0.1, w * 0.86, 62, 20); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 6; g.strokeStyle = '#2a1650'; g.stroke(); text(g, s[3], w / 2, h * 0.1 + 32, 34, { fill: '#2a1650', stroke: null, max: w * 0.78 });
      rr(g, w - 92, 12, 80, 34, 8); g.fillStyle = 'rgba(255,255,255,.85)'; g.fill(); text(g, 'Ad  ✕', w - 52, 30, 20, { fill: '#667', stroke: null });
      const cw = w * 0.4, cy = h * 0.8; [s[4], s[5]].forEach((it, k) => { const x = w * (k ? 0.735 : 0.265); g.lineWidth = 7; g.strokeStyle = '#2a1650'; g.fillStyle = win && k === right ? '#5dffac' : '#ffc21c'; rr(g, x - cw / 2, cy - cw / 2, cw, cw, 24); g.fill(); g.stroke(); draw(g, 'it-' + it, x, cy, cw * 0.72, cw * 0.72); if (win && k !== right) { g.fillStyle = 'rgba(42,22,80,.5)'; g.fill(); } });
      const hx = win ? w * (right ? 0.735 : 0.265) : w * (0.5 + 0.235 * Math.sin(lt * 1.8)), hy = cy + 34 - (win && lt < 4.4 ? 16 : 0); g.save(); g.translate(hx, hy); g.rotate(-0.25); g.fillStyle = '#fff'; g.strokeStyle = '#2a1650'; g.lineWidth = 6; g.beginPath(); g.roundRect?.(-13, -40, 26, 74, 13); g.roundRect?.(-13, 8, 74, 62, 22); g.fill('nonzero'); g.stroke(); g.fillRect(-9, 12, 20, 24); g.restore();
      if (win) text(g, 'SAVED!', w / 2, h * 0.27, 92, { fill: '#ffe14d', rim: '#fff', rot: -0.08 }); pressE(g, w, h - 40, t, 36); scan(g, w, h);
    },
  };

  /* ===================================================================
     SNACK BANDIT — a classic upright with a working mini-fridge in its belly
     and the bandit himself climbing over the marquee.
     =================================================================== */
  M.bandit = {
    build() {
      const g = new T.Group(), B = window.BANDIT_ART, W = 0.86;
      const navy = std(0x14204f, { roughness: 0.35 }), black = std(0x0c0a18, { roughness: 0.4 }), chrome = std(0xd8dcf0, { metalness: 0.95, roughness: 0.14 }), mint = std(0x7ff0cf, { roughness: 0.3 });
      // side outline as [z, y]: base, control-deck lip, screen, hood
      const prof = [[-0.5, 0.05, 0.03], [0.4, 0.05, 0.03], [0.4, 0.98, 0.03], [0.55, 1.05, 0.05], [0.54, 1.17, 0.05], [0.2, 1.26, 0.1], [0.06, 1.78, 0.06], [0.4, 1.92, 0.06], [0.4, 2.24, 0.1], [-0.36, 2.3, 0.1], [-0.5, 2.1, 0.08]];
      const shape = K.shape(prof);
      const art = tex(840, 1840, async (c, w, h) => {
        const paint = (ras) => {
          const b = c.createLinearGradient(0, 0, 0, h); b.addColorStop(0, '#0d1440'); b.addColorStop(0.55, '#24307e'); b.addColorStop(1, '#0a1030'); c.fillStyle = b; c.fillRect(0, 0, w, h);
          // moon + speed rays in flat bands
          c.save(); c.translate(w * 0.46, h * 0.47); [['#1c7f8f', 470], ['#2fc7b4', 380], ['#fff0b8', 292]].forEach(([f, r]) => { c.fillStyle = f; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); }); c.fillStyle = '#f2dc92'; [[-120, -130, 44], [90, -190, 28], [150, 70, 54], [-60, 170, 30]].forEach(([x, y, r]) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }); c.restore();
          c.fillStyle = '#ff7a3d'; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(0, h * (0.6 + i * 0.022)); c.lineTo(w, h * (0.46 + i * 0.022)); c.lineTo(w, h * (0.468 + i * 0.022)); c.lineTo(0, h * (0.612 + i * 0.022)); c.fill(); }
          if (ras) { c.drawImage(ras[0], w * 0.02, h * 0.265, w * 0.94, w * 0.94 * (500 / 460)); }
          // kitchen floor in perspective, vacuums giving chase
          const fy = h * 0.765; c.fillStyle = '#0a1030'; c.fillRect(0, fy, w, h - fy); for (let r = 0; r < 7; r++) { const y0 = fy + Math.pow(r / 7, 1.6) * (h - fy), y1 = fy + Math.pow((r + 1) / 7, 1.6) * (h - fy); for (let k = -7; k < 7; k++) { if ((k + r) & 1) continue; const s0 = 0.5 + (r / 7) * 1.4, s1 = 0.5 + ((r + 1) / 7) * 1.4, q = 110; c.fillStyle = r % 2 ? '#2fc7b4' : '#259e96'; c.beginPath(); c.moveTo(w / 2 + k * q * s0, y0); c.lineTo(w / 2 + (k + 1) * q * s0, y0); c.lineTo(w / 2 + (k + 1) * q * s1, y1); c.lineTo(w / 2 + k * q * s1, y1); c.fill(); } }
          if (ras) { c.drawImage(ras[1], w * 0.06, h * 0.79, 300, 218); c.drawImage(ras[1], w * 0.52, h * 0.85, 380, 276); }
          { const R = K.rng(12); for (let i = 0; i < 30; i++) { c.fillStyle = '#ffcf7a'; c.beginPath(); c.arc(R() * w, h * (0.7 + R() * 0.09), 5 + R() * 9, 0, TAU); c.fill(); } }
          c.save(); c.translate(w * 0.43, h * 0.165); c.rotate(-0.1); text(c, 'SNACK', 0, -62, 190, { fill: '#7ff0cf', lw: 36, rim: '#fff', drop: 12, max: w * 0.74 }); text(c, 'BANDIT', 0, 92, 190, { fill: '#ff9a3d', lw: 36, rim: '#fff', drop: 12, max: w * 0.78 }); c.restore();
        };
        paint(null);
        const ras = await Promise.all([img(B.poster(), '-10 -20 460 500', 920, 1000), img(B.vacuum({ alert: 1 }), '0 0 124 90', 496, 360)]); paint(ras);
      });
      const artM = K.texMat(art, { roughness: 0.32, emissive: 0xffffff, emissiveMap: art, emissiveIntensity: 0.34 });
      for (const s of [-1, 1]) { const geo = K.fitUV(new T.ShapeGeometry(shape, 10)); if (s > 0) { const u = geo.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, 1 - u.getX(i)); } const m = new T.Mesh(geo, artM); artM.side = T.DoubleSide; K.put(m, g, s * (W / 2 + 0.032), 0, 0, 0, -PI / 2, 0); K.extrude(g, navy, shape, 0.03, s * (W / 2) + (s > 0 ? 0.03 : 0), 0, 0, 0, -PI / 2, 0);
        tube(g, glow(0x3dffd0, 1.7), shape.getSpacedPoints(110).slice(0, 110).map((p) => V(s * (W / 2 + 0.017), p.y, p.x)), 0.013, true, 330); }
      // carcass between the sides
      box(g, navy, W, 1.95, 0.04, 0, 1.05, -0.47); box(g, black, W, 0.08, 0.9, 0, 0.06, -0.05); box(g, navy, W, 0.05, 0.75, 0, 2.27, 0.02, 0.078); box(g, black, W, 0.03, 0.5, 0, 1.84, 0.22, -0.39); box(g, navy, W, 0.12, 0.05, 0, 0.98, 0.42);
      // the fridge: lit shelves behind a glass door
      box(g, std(0xe9fffb, { emissive: 0x9ff5ff, emissiveIntensity: 0.55, roughness: 0.6 }), W - 0.1, 0.78, 0.03, 0, 0.51, -0.05); for (const s of [-1, 1]) box(g, std(0xdff8ff, { emissive: 0x7fe0ff, emissiveIntensity: 0.35 }), 0.02, 0.78, 0.42, s * (W / 2 - 0.05), 0.51, 0.15);
      box(g, glow(0xc8fbff, 2.2), W - 0.16, 0.02, 0.05, 0, 0.885, 0.2); for (const y of [0.14, 0.4, 0.65]) box(g, chrome, W - 0.12, 0.012, 0.36, 0, y, 0.13);
      const can = (c, x, y, z) => { cyl(g, std(c, { metalness: 0.5, roughness: 0.25 }), 0.036, 0.036, 0.13, x, y + 0.07, z); cyl(g, chrome, 0.03, 0.036, 0.012, x, y + 0.14, z); };
      [0xff4f7b, 0x2fb4ff, 0xffc21c, 0x27c46b, 0x8d5bff, 0xff7a24, 0x2fb4ff].forEach((c, i) => { can(c, -0.3 + i * 0.1, 0.14, 0.24); can([0xffc21c, 0xff4f7b, 0x27c46b][i % 3], -0.3 + i * 0.1, 0.14, 0.12); }); // sodas
      K.extrude(g, std(0xffcf4a, { emissive: 0x7a5200, emissiveIntensity: 0.3 }), K.shape([[-0.15, 0], [0.15, 0], [0, 0.26]], 0.01), 0.04, -0.2, 0.415, 0.28, -PI / 2); for (const [x, z] of [[-0.22, 0.2], [-0.17, 0.22], [-0.2, 0.12]]) cyl(g, std(0xe8304f), 0.026, 0.026, 0.012, x, 0.46, z);
      cyl(g, std(0xffe6f2), 0.12, 0.12, 0.09, 0.16, 0.455, 0.16); cyl(g, std(0xff7ab8), 0.122, 0.122, 0.03, 0.16, 0.51, 0.16); ball(g, std(0xe8304f), 0.026, 0.16, 0.545, 0.16);
      for (const [x, c] of [[-0.24, 0x3ccf6e], [0.24, 0xffa53d]]) { ball(g, std(c, { roughness: 0.4 }), 0.065, x, 0.72, 0.18); } K.extrude(g, std(0xffd21c), K.shape([[-0.11, 0], [0.11, 0], [0.11, 0.12]], 0.01), 0.12, 0, 0.658, 0.1);
      const door = plane(g, new T.MeshStandardMaterial({ color: 0x9fe6ff, transparent: true, opacity: 0.1, roughness: 0.04, envMapIntensity: 2.2, depthWrite: false }), W - 0.1, 0.8, 0, 0.51, 0.395); door.renderOrder = 3;
      { const f = K.rrect(W - 0.02, 0.88, 0.05, 0, 0.51); f.holes.push(K.rrect(W - 0.14, 0.74, 0.04, 0, 0.51)); K.extrude(g, mint, f, 0.035, 0, 0, 0.385); } cyl(g, chrome, 0.014, 0.014, 0.4, W / 2 - 0.035, 0.55, 0.47); for (const y of [0.36, 0.74]) cyl(g, chrome, 0.01, 0.01, 0.05, W / 2 - 0.035, y, 0.445, PI / 2);
      // fridge magnets
      for (const [x, y, c, r] of [[-0.39, 0.86, 0xff4f7b, 0.4], [-0.39, 0.2, 0xffe14d, -0.3], [0.2, 0.915, 0xff7a24, 0.2]]) box(g, std(c), 0.045, 0.045, 0.02, x, y, 0.425, 0, 0, r);
      // control deck
      const dk = grp(g, 0, 1.205, 0.385, 0.262); box(dk, K.texMat(tex(512, 220, (c, w, h) => { for (let x = 0; x < 16; x++) for (let y = 0; y < 7; y++) { c.fillStyle = (x + y) & 1 ? '#1b2a6a' : '#2fc7b4'; c.fillRect(x * 32, y * 32, 32, 32); } c.fillStyle = 'rgba(10,16,48,.35)'; c.fillRect(0, 0, w, h); text(c, 'MOVE', 150, 188, 34, { fill: '#fff' }); text(c, 'DASH', 380, 188, 34, { fill: '#fff' }); }), { roughness: 0.3 }), W - 0.01, 0.02, 0.35, 0, 0, 0); joystick(dk, 0xff3d5a, -0.18, 0.01, -0.02); button(dk, 0xff9a1c, 0.036, 0.14, 0.01, -0.03); button(dk, 0x2fe0c0, 0.036, 0.25, 0.01, -0.06);
      // screen + bezel
      const bz = grp(g, 0, 1.535, 0.125, -0.262); box(bz, black, W, 0.6, 0.03, 0, 0, -0.02); const screen = makeScreen(bz, 0.68, 0.51, 720, 0, 0.005, 0.006); { const f = K.rrect(W, 0.6, 0.01); f.holes.push(K.rrect(0.69, 0.52, 0.03, 0, 0.005)); K.extrude(bz, black, f, 0.03, 0, 0, 0); }
      // marquee
      plane(g, lit(tex(1024, 384, (c, w, h) => { const b = c.createLinearGradient(0, 0, w, 0); b.addColorStop(0, '#ff7a3d'); b.addColorStop(0.5, '#ff4f7b'); b.addColorStop(1, '#8d5bff'); c.fillStyle = b; c.fillRect(0, 0, w, h); for (let i = 0; i < 20; i++) { c.fillStyle = 'rgba(255,255,255,.12)'; c.beginPath(); c.arc((i * 173) % w, (i * 97) % h, 16 + (i % 4) * 10, 0, TAU); c.fill(); } text(c, 'SNACK BANDIT', w / 2, h / 2 + 6, 176, { fill: '#fff36b', lw: 36, rim: '#fff', drop: 12, max: w * 0.9 }); }), 0.98), W, 0.3, 0, 2.08, 0.405);
      box(g, chrome, W + 0.02, 0.022, 0.03, 0, 1.925, 0.41); box(g, chrome, W + 0.02, 0.022, 0.03, 0, 2.235, 0.41); box(g, navy, W, 0.32, 0.03, 0, 2.08, 0.38);
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) box(g, black, 0.16, 0.008, 0.01, s * 0.22, 1.865 + i * 0.001, 0.2 + i * 0.05);
      // the bandit: paws and head over the marquee, tail hanging off the side
      const fur = std(0xa3a9bf, { roughness: 0.9 }), furD = std(0x6b7088, { roughness: 0.9 }), mask = std(0x2b2440, { roughness: 0.8 }), wht = std(0xffffff, { roughness: 0.7, emissive: 0xffffff, emissiveIntensity: 0.12 });
      const rc = grp(g, 0.08, 2.32, -0.02); ball(rc, fur, 0.2, 0, 0.1, -0.12, 1.15, 0.8, 1.2); for (let i = 0; i < 4; i++) torus(rc, i % 2 ? wht : mask, 0.205 - i * 0.006, 0.026, 0, 0.1, -0.02 - i * 0.055, 0, 0, 0, TAU, 24);
      for (const s of [-1, 1]) { rods(rc, furD, [V(s * 0.16, 0.12, 0.05), V(s * 0.23, 0.04, 0.3), V(s * 0.23, -0.08, 0.44)], 0.045); ball(rc, furD, 0.055, s * 0.23, -0.1, 0.45, 1, 0.8, 0.7); for (const k of [-1, 0, 1]) cone(rc, mask, 0.01, 0.045, s * 0.23 + k * 0.026, -0.15, 0.47, PI, 0, 0, 6); }
      const rh = live(grp(rc, 0, 0.28, 0.22)); ball(rh, fur, 0.19, 0, 0, 0, 1.15, 0.92, 0.9); ball(rh, wht, 0.09, 0, -0.06, 0.15, 1.05, 0.75, 1); ball(rh, mask, 0.032, 0, -0.025, 0.238); for (const s of [-1, 1]) {
        const ea = grp(rh, s * 0.14, 0.14, -0.02, 0, 0, -s * 0.4); cone(ea, furD, 0.075, 0.14, 0, 0.04, 0, 0, 0, 0, 14); cone(ea, std(0xffb3c8), 0.04, 0.09, 0, 0.03, 0.035, 0, 0, 0, 10); ball(rh, mask, 0.085, s * 0.09, 0.012, 0.108, 1.1, 0.72, 0.75); const ey = grp(rh, s * 0.083, 0.02, 0.164); ball(ey, wht, 0.034, 0, 0, 0, 1, 1, 0.6); ball(ey, mask, 0.017, 0.004, -0.003, 0.018); ball(ey, glow(0xffffff, 1.6), 0.006, 0.01, 0.006, 0.032); box(rh, wht, 0.1, 0.022, 0.03, s * 0.088, 0.085, 0.142, 0, 0, s * 0.22); cone(rh, fur, 0.05, 0.12, s * 0.225, -0.045, 0.02, 0, 0, -s * 1.9, 8); }
      const tl = live(grp(g, 0.3, 2.34, -0.3)); { const c = new T.CatmullRomCurve3([V(0, 0.06, 0), V(0.18, 0.16, 0.02), V(0.3, 0.02, 0.06), V(0.32, -0.25, 0.1), V(0.36, -0.48, 0.16)]), N = 10; for (let i = 0; i < N; i++) { const a = c.getPointAt(i / N), b2 = c.getPointAt((i + 1) / N), r = 0.05 + Math.sin(((i + 0.6) / N) * PI) * 0.045; rods(tl, i % 2 ? mask : fur, [a, b2], r); } }
      // stool
      const sx = 0.05, sz = 1.45; cyl(g, chrome, 0.2, 0.23, 0.03, sx, 0.02, sz); cyl(g, chrome, 0.03, 0.03, 0.6, sx, 0.32, sz); torus(g, chrome, 0.15, 0.012, sx, 0.26, sz, PI / 2); cyl(g, std(0xff4f7b, { roughness: 0.35 }), 0.2, 0.18, 0.09, sx, 0.66, sz, 0, 0, 0, 28); torus(g, glow(0xff4f9a, 1.6), 0.2, 0.012, sx, 0.62, sz, PI / 2);
      const update = (t, dt, near, player) => { const lx = player ? K.clamp(Math.atan2(g.worldToLocal(tmp.copy(player)).x, Math.max(0.4, tmp.z)), -0.8, 0.8) : 0; rh.rotation.y += (lx - rh.rotation.y) * Math.min(1, dt * 4); rh.rotation.x = 0.16 + Math.sin(t * 1.7) * 0.05; rh.position.y = 0.28 + Math.sin(t * 1.7) * 0.012; tl.rotation.x = Math.sin(t * 1.3) * 0.12; tl.rotation.z = Math.sin(t * 0.9) * 0.05; };
      const tmp = V(0, 0, 0);
      return { group: g, screen, update, light: { color: 0x5fffd6, x: 0, y: 1.7, z: 1.5, i: 5, d: 4.5 }, solids: [{ x: 0, z: 0, w: 1.0, d: 1.1 }, { x: sx, z: sz, w: 0.4, d: 0.4 }], stand: [0.75, 1.75], view: 0.78, pools: [['#2fffc8', 0.4, 3.6, 3.2, 0, 0.9]] };
    },
    attract(g, w, h, t) {
      const map = ['###############', '#.....#.....#.#', '#.###.#.###...#', '#.#.......#.#.#', '#...##.##...#.#', '###.#...#.#...#', '#...#.#.#.###.#', '#.#...#.......#', '###############'], S = w / 15, oy = (h - 9 * S) / 2 + 12;
      const path = [[1, 1], [1, 3], [1, 4], [3, 4], [3, 6], [3, 7], [5, 7], [5, 5], [6, 5], [7, 5], [7, 7], [9, 7], [9, 4], [11, 4], [11, 5], [13, 5], [13, 2], [11, 2], [11, 1], [7, 1], [7, 3], [3, 3], [5, 3], [5, 1]]; const seg = path.slice(1).map((p, i) => Math.abs(p[0] - path[i][0]) + Math.abs(p[1] - path[i][1])), tot = seg.reduce((a, b) => a + b, 0);
      const at = (d) => { d = ((d % tot) + tot) % tot; for (let i = 0; i < seg.length; i++) { if (d <= seg[i]) { const a = path[i], b = path[i + 1], f = seg[i] ? d / seg[i] : 0; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, Math.sign(b[0] - a[0])]; } d -= seg[i]; } return [1, 1, 1]; };
      g.fillStyle = '#0b1130'; g.fillRect(0, 0, w, h); const d = t * 4.2, me = at(d); if (me[2]) M.bandit.f = me[2];
      for (let y = 0; y < 9; y++) for (let x = 0; x < 15; x++) { const X = x * S, Y = oy + y * S; if (map[y][x] === '#') continue; g.fillStyle = (x + y) & 1 ? '#25306e' : '#2d3a80'; g.fillRect(X, Y, S + 1, S + 1); if (((x * 7 + y * 13 + Math.floor(d / tot)) % 23) && Math.hypot(x - me[0], y - me[1]) > 0.6) { g.fillStyle = '#ffcf7a'; g.beginPath(); g.arc(X + S / 2, Y + S / 2, 4, 0, TAU); g.fill(); } }
      for (let y = 0; y < 9; y++) for (let x = 0; x < 15; x++) if (map[y][x] === '#') { const X = x * S, Y = oy + y * S; g.fillStyle = '#6b3c2a'; g.fillRect(X, Y, S + 1, S + 1); g.fillStyle = '#ffd9a8'; g.fillRect(X, Y, S + 1, S * 0.72); g.fillStyle = '#e8b880'; g.fillRect(X, Y + S * 0.6, S + 1, S * 0.12); }
      const v1 = at(d - 3.4), v2 = at(d - 5.6); draw(g, 'vacA', (v2[0] + 0.5) * S, oy + (v2[1] + 0.5) * S, S * 1.15, S * 0.84); draw(g, 'vacA', (v1[0] + 0.5) * S, oy + (v1[1] + 0.5) * S, S * 1.15, S * 0.84); draw(g, Math.floor(t * 9) % 2 ? 'rac0' : 'rac1', (me[0] + 0.5) * S, oy + (me[1] + 0.42) * S, S * 1.75, S * 1.28, M.bandit.f < 0);
      text(g, 'SNACK BANDIT', w / 2, 30, 34, { fill: '#7ff0cf', max: w * 0.8 }); pressE(g, w, h - 20, t, 28); scan(g, w, h);
    },
  };

  window.ARCADE_MACHINES.loadArt = loadArt;
  Object.defineProperty(window.ARCADE_MACHINES, 'loadArt', { enumerable: false });
})();
