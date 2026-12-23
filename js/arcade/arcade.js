/* =====================================================================
   THE ARCADE — a dark, walkable hall you explore in first person.
   window.ARCADE = { create(host, hooks) } -> { title(), enter(), leave(id), walk(on), stop(), refresh(info), ... }

   ADDING A MACHINE: list the game in js/games/registry.js, build its cabinet in
   js/arcade/machines.js under the same id, and give it a spot in PLACES below
   (take one from BAYS, the empty floor spaces waiting for new machines).
   ===================================================================== */
(() => {
  'use strict';
  const T = window.THREE, K = window.ARCADE_KIT, V = K.V, clamp = K.clamp;
  const PI = Math.PI, TAU = PI * 2;
  const { box, ball, cyl, torus, plane, tube, std, glow, tex, lit, text, img } = K;
  const live = (o) => { o.userData.live = true; return o; };
  const grp = (p, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => K.put(new T.Group(), p, x, y, z, rx, ry, rz);

  const HALL = { x: 9, z0: -11, z1: 10, h: 5.2 };
  // where each machine stands: x, z, facing (radians, 0 = toward the entrance), scale
  const PLACES = {
    mine: { x: -7.1, z: -0.7, r: PI / 2 },
    tower: { x: -5.5, z: -7.5, r: 0.45 },
    pick: { x: 5.35, z: -7.75, r: -0.45 },
    bandit: { x: 8.3, z: -0.7, r: -PI / 2, s: 1.2 },
  };
  // empty spaces for the machines to come
  const BAYS = [{ x: -7.3, z: 5.3, r: PI / 2 }, { x: 7.3, z: 3.3, r: -PI / 2 }, { x: 7.3, z: 6.9, r: -PI / 2 }];
  const COLS = [[-4.3, 4.4, 0xff4f9a], [4.3, 4.4, 0x3fd8ff], [-2.6, -5.3, 0xb06bff], [2.6, -5.3, 0xff4f9a]];
  const DANCE = { x: 0, z: -0.7, n: 6, s: 0.72 };
  const START = { x: 0, z: 7.6, yaw: 0, pitch: 0.06 };
  const EYE = 1.65, BODY = 0.32;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // =================================================================== the room
  function buildHall(scene, info) {
    const root = new T.Group(); scene.add(root);
    const R = K.rng(77), H = HALL, W = H.x * 2, D = H.z1 - H.z0, mz = (H.z0 + H.z1) / 2, tick = [];
    const black = std(0x120c22, { roughness: 0.45 }), chrome = std(0xd8dcf0, { metalness: 0.95, roughness: 0.14 });

    // ---- black-light carpet
    const NE = ['#ff3f9a', '#3fe0ff', '#ffe14d', '#9b5bff', '#3dffa0', '#ff8a2d'];
    const carpet = tex(1024, 1024, (g, w, h) => {
      g.fillStyle = '#0e0a2a'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${90 + R() * 80},${70 + R() * 60},${200 + R() * 55},${R() * 0.16})`; g.fillRect(R() * w, R() * h, 2, 2); }
      const put = (x, y, r, f) => { for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { if (x + ox < -r || x + ox > w + r || y + oy < -r || y + oy > h + r) continue; g.save(); g.translate(x + ox, y + oy); f(); g.restore(); } };
      const spots = []; let guard = 0; while (spots.length < 30 && guard++ < 4000) { const x = R() * w, y = R() * h; if (spots.every((s) => { const dx = Math.abs(s[0] - x), dy = Math.abs(s[1] - y); return Math.hypot(Math.min(dx, w - dx), Math.min(dy, h - dy)) > 150; })) spots.push([x, y]); }
      g.lineCap = g.lineJoin = 'round';
      spots.forEach(([x, y], i) => {
        const c = NE[i % 6], c2 = NE[(i + 2) % 6], a = R() * TAU, k = i % 6; put(x, y, 130, () => {
          g.rotate(a); g.strokeStyle = c; g.fillStyle = c; g.lineWidth = 9;
          if (k === 0) { g.beginPath(); for (let j = 0; j <= 40; j++) { const u = j / 40, X = -80 + u * 160, Y = Math.sin(u * TAU * 1.6) * 26; j ? g.lineTo(X, Y) : g.moveTo(X, Y); } g.stroke(); }
          if (k === 1) { g.beginPath(); g.arc(0, 0, 30, 0, TAU); g.fill(); g.strokeStyle = c2; g.lineWidth = 8; g.beginPath(); g.ellipse(0, 0, 58, 16, 0.35, 0.15, PI - 0.15); g.stroke(); g.beginPath(); g.ellipse(0, 0, 58, 16, 0.35, PI + 0.55, TAU - 0.55); g.stroke(); }
          if (k === 2) { g.beginPath(); g.moveTo(0, -44); g.lineTo(42, 32); g.lineTo(-42, 32); g.closePath(); g.stroke(); }
          if (k === 3) { g.beginPath(); for (let j = 0; j < 10; j++) { const q = (j / 10) * TAU - PI / 2, r = j % 2 ? 18 : 46; g.lineTo(Math.cos(q) * r, Math.sin(q) * r); } g.closePath(); g.fill(); }
          if (k === 4) { g.beginPath(); g.moveTo(-70, -16); g.lineTo(-34, 20); g.lineTo(0, -16); g.lineTo(34, 20); g.lineTo(70, -16); g.stroke(); }
          if (k === 5) { g.beginPath(); for (let j = 0; j < 50; j++) { const q = j * 0.36, r = 4 + j * 0.92; g.lineTo(Math.cos(q) * r, Math.sin(q) * r); } g.stroke(); }
        });
      });
      for (let i = 0; i < 150; i++) { g.fillStyle = NE[i % 6]; g.globalAlpha = 0.5 + R() * 0.5; g.beginPath(); g.arc(R() * w, R() * h, 2 + R() * 4, 0, TAU); g.fill(); } g.globalAlpha = 1;
    }, [W / 2.7, D / 2.7]);
    plane(root, new T.MeshStandardMaterial({ map: carpet, emissiveMap: carpet, color: 0xc9c2e6, emissive: 0xffffff, emissiveIntensity: 0.17, roughness: 0.95, envMapIntensity: 0.15 }), W, D, 0, 0, mz, -PI / 2);

    // ---- star ceiling: dark sky, faint nebula, twinkling fibre-optic stars, constellations of the games
    const neb = tex(1024, 1194, (g, w, h) => {
      g.fillStyle = '#02020c'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 46; i++) { const u = i / 46, x = w * (0.08 + u * 0.84) + (R() - 0.5) * 220, y = h * (0.92 - u * 0.84) + (R() - 0.5) * 260, r = 70 + R() * 190, q = g.createRadialGradient(x, y, 0, x, y, r), c = ['70,30,140', '20,60,140', '130,24,96', '20,90,120'][i % 4]; q.addColorStop(0, `rgba(${c},${0.1 + R() * 0.1})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
    });
    plane(root, new T.MeshBasicMaterial({ map: neb, color: new T.Color(1.15, 1.15, 1.15), fog: false }), W, D, 0, H.h, mz, PI / 2);
    const N = 2600, sp = new Float32Array(N * 3), sc = new Float32Array(N * 3), sa = new Float32Array(N * 2), SC = [0xffffff, 0xffffff, 0xbfe0ff, 0xffd9f2, 0xffeec0, 0xa9c4ff].map((c) => new T.Color(c));
    const CON = [ // pickaxe, castle, pointing hand, raccoon mask (unit boxes) and the lines joining their stars
      [-5.2, 0.6, 2.3, [[0, 1], [0.5, 0.5], [0.72, 0.28], [0.42, 0.02], [0.78, 0.2], [1, 0.56]], [[0, 1], [1, 2], [3, 4], [4, 5], [2, 4]]],
      [-3.6, -6.2, 2.2, [[0.1, 1], [0.1, 0.35], [0.1, 0.1], [0.3, 0.3], [0.5, 0.02], [0.7, 0.3], [0.9, 0.1], [0.9, 0.35], [0.9, 1]], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 0]]],
      [3.4, -6.4, 2.2, [[0.3, 1], [0.12, 0.62], [0.36, 0.52], [0.36, 0.05], [0.54, 0.05], [0.56, 0.45], [0.95, 0.55], [0.85, 1]], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 0]]],
      [4.4, 1.4, 2.4, [[0, 0.1], [0.24, 0.32], [0.76, 0.32], [1, 0.1], [0.94, 0.6], [0.5, 1], [0.06, 0.6]], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 0]]],
    ];
    const cs = [], lines = []; CON.forEach(([x, z, s, pts, ln]) => { pts.forEach((p) => cs.push([x + p[0] * s, z + p[1] * s])); ln.forEach(([a, b]) => lines.push(V(x + pts[a][0] * s, H.h - 0.02, z + pts[a][1] * s), V(x + pts[b][0] * s, H.h - 0.02, z + pts[b][1] * s))); });
    for (let i = 0; i < N; i++) { const c = cs[i], b = R(); const u = R(), way = R() < 0.45; sp.set(c ? [c[0], H.h - 0.03, c[1]] : way ? [clamp((u - 0.5) * W + (R() + R() - 1) * 2.4, -8.8, 8.8), H.h - 0.03, clamp(H.z0 + u * D + (R() + R() - 1) * 3, H.z0 + 0.2, H.z1 - 0.2)] : [(R() - 0.5) * (W - 0.4), H.h - 0.03, H.z0 + 0.2 + R() * (D - 0.4)], i * 3); const k = SC[Math.floor(R() * SC.length)]; sc.set([k.r, k.g, k.b], i * 3); sa.set([c ? 0.075 : 0.018 + b * b * b * 0.055, R() * 100], i * 2); }
    const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(sp, 3)); sg.setAttribute('color', new T.BufferAttribute(sc, 3)); sg.setAttribute('a', new T.BufferAttribute(sa, 2));
    const starM = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { t: { value: 0 }, h: { value: 800 } },
      vertexShader: 'attribute vec2 a; attribute vec3 color; uniform float t, h; varying vec3 c; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; float s = a.x * h / -p.z; float tw = .55 + .45 * sin(t * (1. + fract(a.y) * 2.4) + a.y); c = color * (.5 + 1.9 * tw * tw) * min(1., s / 1.6); gl_PointSize = max(1.6, s * 1.5); }',
      fragmentShader: 'varying vec3 c; void main(){ vec2 q = gl_PointCoord - .5; float d = length(q); float r = smoothstep(.5, .0, d); r = r * r + max(0., .12 - abs(q.x * q.y) * 14.) * step(d, .5) * 1.5 * (.5 - d); gl_FragColor = vec4(c * r * 1.5, 1.); }' });
    const stars = new T.Points(sg, starM); stars.frustumCulled = false; root.add(stars);
    const cl = new T.LineSegments(new T.BufferGeometry().setFromPoints(lines), new T.LineBasicMaterial({ color: new T.Color(0.25, 0.42, 0.8), transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false })); root.add(cl);
    const shootT = tex(256, 16, (g, w, h) => { const q = g.createLinearGradient(0, 0, w, 0); q.addColorStop(0, '#000'); q.addColorStop(0.9, '#bfe0ff'); q.addColorStop(1, '#fff'); g.fillStyle = q; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, 1); g.lineTo(w, h - 1); g.fill(); });
    const shoot = plane(root, new T.MeshBasicMaterial({ map: shootT, color: new T.Color(3, 3, 3), transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }), 1.7, 0.05, 0, H.h - 0.04, 0, PI / 2); shoot.visible = false;
    let sx = 0, sz = 0, sd = 0, st = -4;
    tick.push((t, dt) => { starM.uniforms.t.value = t; st += dt; if (st > 0 && !shoot.visible) { shoot.visible = true; sx = (R() - 0.5) * 9; sz = -6 + R() * 11; sd = R() * TAU; shoot.rotation.z = sd; } if (st > 0) { const f = st / 0.9; shoot.position.set(sx + Math.cos(sd) * f * 5, H.h - 0.04, sz + Math.sin(sd) * f * 5); shoot.material.color.setScalar(3 * Math.sin(Math.min(1, f) * PI)); if (f >= 1) { shoot.visible = false; st = -3 - R() * 6; } } });

    // ---- walls: night-blue panels with a painted supergraphic that glows under the black light
    const stripe = ['#ff3f8a', '#ff8a2d', '#ffd23c', '#22d3c8', '#5b6bff'];
    const wall = (len, seed) => { const px = 96, w = Math.round(len * px), h = Math.round(H.h * px), rr = K.rng(seed); const art = (g, em) => {
      g.fillStyle = em ? '#000' : '#1a1145'; g.fillRect(0, 0, w, h);
      if (!em) { for (let x = 0; x < w; x += 128) { g.fillStyle = `rgba(${90 + rr() * 60},60,190,${rr() * 0.12})`; g.fillRect(x, 0, 128, h); g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(x, 0, 3, h); g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(x + 3, 0, 2, h); } }
      g.lineWidth = 15; g.lineJoin = 'round'; stripe.forEach((c, i) => { g.strokeStyle = c; g.globalAlpha = em ? 0.5 : 0.62; const o = i * 21; g.beginPath(); g.moveTo(-20, h * 0.74 + o); const n = Math.max(2, Math.round(len / 5)); for (let k = 0; k < n; k++) { const x0 = (w * k) / n, sw = w / n, up = k % 2 ? 1 : 0, y0 = h * (up ? 0.5 : 0.74) + o, y1 = h * (up ? 0.74 : 0.5) + o, sl = (up ? 1 : -1) * o * 0.42; g.lineTo(x0 + sw * 0.36 + sl, y0); g.lineTo(x0 + sw * 0.36 + sl + 90, y1); } g.lineTo(w + 20, h * (n % 2 ? 0.5 : 0.74) + o); g.stroke(); }); g.globalAlpha = 1;
      const q = g.createLinearGradient(0, h * 0.8, 0, h); q.addColorStop(0, 'rgba(6,3,20,0)'); q.addColorStop(1, 'rgba(6,3,20,.8)'); g.fillStyle = q; g.fillRect(0, h * 0.8, w, h * 0.2);
    }; const m = tex(w, h, (g) => art(g, false)), e = tex(w, h, (g) => art(g, true)); return new T.MeshStandardMaterial({ map: m, emissiveMap: e, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.75, envMapIntensity: 0.35 }); };
    plane(root, wall(D, 1), D, H.h, -H.x, H.h / 2, mz, 0, PI / 2); plane(root, wall(D, 2), D, H.h, H.x, H.h / 2, mz, 0, -PI / 2);
    plane(root, wall(W, 3), W, H.h, 0, H.h / 2, H.z0); plane(root, wall(W, 4), W, H.h, 0, H.h / 2, H.z1, 0, PI);
    // coves, skirting lights and the glow they throw down the walls
    const wash = tex(8, 256, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#fff'); q.addColorStop(0.25, '#777'); q.addColorStop(0.7, '#1c1c1c'); q.addColorStop(1, '#000'); g.fillStyle = q; g.fillRect(0, 0, w, h); });
    const edge = (len, x, z, ry, color) => {
      const e = grp(root, x, 0, z, 0, ry, 0); box(e, black, len, 0.34, 0.26, 0, H.h - 0.17, 0.13); box(e, glow(color, 2.3), len - 0.3, 0.035, 0.035, 0, H.h - 0.38, 0.2); box(e, black, len, 0.16, 0.05, 0, 0.08, 0.025); box(e, glow(color, 1.5), len - 0.1, 0.022, 0.02, 0, 0.17, 0.045);
      const m = new T.MeshBasicMaterial({ map: wash, color: new T.Color(color).multiplyScalar(0.62), transparent: true, blending: T.AdditiveBlending, depthWrite: false }); const w = plane(e, m, len, 2.6, 0, H.h - 1.65, 0.012); w.renderOrder = 1;
      const f = plane(e, m, len, 1.3, 0, 0.012, 0.65, PI / 2); f.rotation.set(-PI / 2, 0, 0); f.renderOrder = 1;
    };
    edge(D, -H.x, mz, PI / 2, 0xff3f9a); edge(D, H.x, mz, -PI / 2, 0x2fc4ff); edge(W, 0, H.z0, 0, 0xa04bff); edge(W, 0, H.z1, PI, 0xff7a3d);

    // ---- columns wrapped in light
    for (const [x, z, c] of COLS) { cyl(root, std(0x1b1440, { roughness: 0.25, metalness: 0.4 }), 0.27, 0.27, H.h, x, H.h / 2, z, 0, 0, 0, 28); cyl(root, black, 0.36, 0.4, 0.3, x, 0.15, z, 0, 0, 0, 28); cyl(root, black, 0.42, 0.3, 0.24, x, H.h - 0.12, z, 0, 0, 0, 28); for (let i = 0; i < 4; i++) torus(root, glow(c, 1.9), 0.29, 0.017, x, 0.42 + i * 0.16, z, PI / 2, 0, 0, TAU, 40); for (let i = 0; i < 3; i++) torus(root, glow(c, 1.9), 0.29, 0.017, x, H.h - 0.4 - i * 0.16, z, PI / 2, 0, 0, TAU, 40); K.pool(root, c, 0.42, 2.6, 2.6, x, 0.014, z); }

    // ---- dance floor: tiles light up under your feet
    const dn = DANCE.n, ds = DANCE.s, dw = dn * ds, tiles = new T.InstancedMesh(new T.BoxGeometry(ds - 0.05, 0.03, ds - 0.05), new T.MeshBasicMaterial(), dn * dn), m4 = new T.Matrix4(), heat = new Float32Array(dn * dn);
    box(root, black, dw + 0.16, 0.024, dw + 0.16, DANCE.x, 0.012, DANCE.z); for (const s of [-1, 1]) { box(root, chrome, dw + 0.24, 0.05, 0.05, 0, 0.025, DANCE.z + (s * (dw + 0.2)) / 2); box(root, chrome, 0.05, 0.05, dw + 0.24, (s * (dw + 0.2)) / 2, 0.025, DANCE.z); }
    for (let i = 0; i < dn * dn; i++) { tiles.setMatrixAt(i, m4.makeTranslation(DANCE.x + ((i % dn) - (dn - 1) / 2) * ds, 0.024, DANCE.z + (Math.floor(i / dn) - (dn - 1) / 2) * ds)); tiles.setColorAt(i, new T.Color(0)); } tiles.frustumCulled = false; root.add(tiles);
    const DC = [0xff3f9a, 0x7a4bff, 0x2fc4ff, 0x22e0b0, 0xffd23c, 0xff7a3d].map((c) => new T.Color(c)), dc = new T.Color(); let lastTile = -1;
    const dance = { onStep: null };
    tick.push((t, dt, p) => {
      const tx = Math.floor((p.x - DANCE.x) / ds + dn / 2), tz = Math.floor((p.z - DANCE.z) / ds + dn / 2), on = tx >= 0 && tz >= 0 && tx < dn && tz < dn ? tz * dn + tx : -1; if (on !== lastTile) { lastTile = on; if (on >= 0) dance.onStep?.(tx + tz); } if (on >= 0) heat[on] = 1;
      const beat = Math.floor(t * 1.7), bf = 1 - ((t * 1.7) % 1);
      for (let i = 0; i < heat.length; i++) { heat[i] = Math.max(0, heat[i] - dt * 0.75); const x = i % dn, z = Math.floor(i / dn), r = Math.floor(Math.hypot(x - 2.5, z - 2.5) * 1.3), hue = (beat + r) % 6, lum = 0.14 + ((x * 3 + z * 5 + beat) % 4 === 0 ? 0.42 * bf : 0.05); dc.copy(DC[hue]).multiplyScalar(lum + heat[i] * 1.5); if (heat[i] > 0.4) dc.addScalar((heat[i] - 0.4) * 0.6); tiles.setColorAt(i, dc); } tiles.instanceColor.needsUpdate = true;
    });
    // halo rings and a mirror ball overhead, with spots drifting round the room
    const rings = [[1.0, 0x3fe0ff], [1.55, 0xff3f9a], [2.1, 0x9b5bff]].map(([r, c], i) => { const q = live(grp(root, DANCE.x, H.h - 0.55 - i * 0.05, DANCE.z)); torus(q, glow(c, 2.2), r, 0.026, 0, 0, 0, PI / 2, 0, 0, TAU, 90); torus(q, black, r, 0.05, 0, 0.05, 0, PI / 2, 0, 0, TAU, 60); return q; });
    for (let i = 0; i < 3; i++) for (const r of [1.0, 1.55, 2.1]) cyl(root, black, 0.006, 0.006, 0.55, DANCE.x + Math.cos(i * 2.09 + r) * r, H.h - 0.27, DANCE.z + Math.sin(i * 2.09 + r) * r, 0, 0, 0, 6);
    const mb = live(grp(root, DANCE.x, H.h - 1.15, DANCE.z)); K.put(new T.Mesh(new T.SphereGeometry(0.34, 26, 18).toNonIndexed(), new T.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.12, flatShading: true, envMapIntensity: 3 })), mb); mb.children[0].geometry.computeVertexNormals(); cyl(root, chrome, 0.012, 0.012, 0.85, DANCE.x, H.h - 0.42, DANCE.z, 0, 0, 0, 8);
    const ND = 84, dots = new T.InstancedMesh(new T.PlaneGeometry(1, 1), K.pool(null, 0xffffff, 1, 1, 1).material, ND), dirs = [], DP = [0xffffff, 0xff8ac8, 0x8adfff, 0xffe9a0]; dots.frustumCulled = false; dots.renderOrder = 2; root.add(dots);
    for (let i = 0; i < ND; i++) { const y = -0.98 + (i / ND) * 1.15, a = i * 2.39996, r = Math.sqrt(Math.max(0, 1 - y * y)); dirs.push([a, r, y]); dots.setColorAt(i, new T.Color(DP[i % 4]).multiplyScalar(0.5)); }
    const QF = [new T.Quaternion().setFromEuler(new T.Euler(-PI / 2, 0, 0)), new T.Quaternion().setFromEuler(new T.Euler(0, PI / 2, 0)), new T.Quaternion().setFromEuler(new T.Euler(0, -PI / 2, 0)), new T.Quaternion(), new T.Quaternion().setFromEuler(new T.Euler(0, PI, 0))], dp = V(0, 0, 0), dsz = V(1, 1, 1);
    tick.push((t) => {
      rings.forEach((q, i) => { q.rotation.set(Math.sin(t * 0.5 + i) * 0.07, 0, Math.cos(t * 0.42 + i * 2) * 0.07); }); mb.rotation.y = t * 0.3; const o = mb.position;
      for (let i = 0; i < ND; i++) { const [a0, r, y] = dirs[i], a = a0 + t * 0.1, dx = Math.cos(a) * r, dz = Math.sin(a) * r, f = y < -0.01 ? -o.y / y : 99, tx = dx > 0 ? (H.x - o.x) / dx : dx < 0 ? (-H.x - o.x) / dx : 99, tz = dz > 0 ? (H.z1 - o.z) / dz : dz < 0 ? (H.z0 - o.z) / dz : 99, m = Math.min(f, tx, tz), q = m === f ? 0 : m === tx ? (dx > 0 ? 2 : 1) : dz > 0 ? 4 : 3, k = 0.07 + m * 0.02; dp.set(o.x + dx * m * 0.996, Math.max(0.03, o.y + y * m * 0.996), o.z + dz * m * 0.996); dsz.setScalar(dp.y > H.h - 0.5 ? 0 : k); dots.setMatrixAt(i, m4.compose(dp, QF[q], dsz)); }
      dots.instanceMatrix.needsUpdate = true;
    });

    // ---- the big sign on the back wall
    const big = grp(root, 0, 3.67, H.z0 + 0.12), bigText = (txt, c) => (g, w, h) => { g.clearRect(0, 0, w, h); g.globalAlpha = 0.5; text(g, txt, w / 2, h / 2, h * 0.84, { fill: c, stroke: null, max: w * 0.92 }); g.globalAlpha = 1; K.neonText(g, txt, w / 2, h / 2, h * 0.84, c, { lw: 9, max: w * 0.92 }); };
    box(root, std(0x0d0828, { roughness: 0.6 }), 5.5, 2.16, 0.05, 0, 3.68, H.z0 + 0.04); tube(root, glow(0xffc21c, 1.7), K.rrect(5.5, 2.16, 0.3, 0, 3.68).getSpacedPoints(90).slice(0, 90).map((p) => V(p.x, p.y, H.z0 + 0.1)), 0.022, true, 260);
    K.sign(big, 5.2, 1.12, 220, bigText('REAL FAKE', '#ff3f9a'), 1.2, 0, 0.5, 0.05); const s2 = K.sign(big, 5.2, 1.12, 220, bigText('AD GAMES!', '#2fc8ff'), 1.2, 0, -0.47, 0.05);
    tick.push((t) => { s2.material.color.setScalar(1.2 * (Math.sin(t * 31) > 0.7 && Math.sin(t * 0.53) > 0.93 ? 0.4 : 1)); });

    // ---- prize counter under it, stocked with the creatures from the games
    const pc = grp(root, 0, 0, -9.35), wood = std(0x4a2a6a, { roughness: 0.5 }); box(pc, wood, 4.7, 0.12, 0.66, 0, 1.02, 0); box(pc, black, 4.6, 0.14, 0.6, 0, 0.07, 0); for (const x of [-2.27, 0, 2.27]) box(pc, chrome, 0.05, 0.9, 0.56, x, 0.55, 0); box(pc, std(0x2a1a52), 4.5, 0.9, 0.04, 0, 0.55, -0.26);
    box(pc, glow(0xffc27a, 2), 4.4, 0.02, 0.03, 0, 0.94, 0.2); box(pc, glow(0x3fe0ff, 1.8), 4.72, 0.025, 0.025, 0, 0.94, 0.335); const pg = plane(pc, new T.MeshStandardMaterial({ color: 0x9fdcff, transparent: true, opacity: 0.09, roughness: 0.05, envMapIntensity: 2, depthWrite: false }), 4.5, 0.82, 0, 0.53, 0.3); pg.renderOrder = 3;
    { const cc = [0xff4f7b, 0xffc21c, 0x2fb4ff, 0x27c46b, 0x8d5bff, 0xff7a24], r2 = K.rng(31); for (let i = 0; i < 70; i++) { const m = std(cc[i % 6], { roughness: 0.3 }), x = -2.1 + r2() * 4.2, z = -0.12 + r2() * 0.26; if (i % 3) ball(pc, m, 0.05 + r2() * 0.03, x, 0.2 + r2() * 0.12, z); else box(pc, m, 0.12, 0.12, 0.12, x, 0.22 + r2() * 0.1, z, r2(), r2(), 0); } for (let i = 0; i < 11; i++) cyl(pc, std(cc[(i * 5) % 6], { metalness: 0.6, roughness: 0.25 }), 0.07, 0.05, 0.16, -2 + i * 0.4, 0.62, 0, 0, 0, 0, 16); box(pc, chrome, 4.4, 0.012, 0.36, 0, 0.53, 0.02); }
    const shelf = (y, names, hh, z) => { const w = 4.6; box(root, wood, w, 0.05, 0.36, 0, y, z); box(root, glow(0xff7ad0, 1.5), w, 0.014, 0.014, 0, y - 0.03, z + 0.18); const t = tex(1840, Math.round(hh * 400), async (g, W2, H2) => { g.clearRect(0, 0, W2, H2); const im = await Promise.all(names.map((n) => img(window.STICK.creature(...[].concat(n)), '-4 -6 108 108', 360, 360))); g.clearRect(0, 0, W2, H2); im.forEach((q, i) => { const s = H2 * (0.9 + (i % 3) * 0.05), x = ((i + 0.5) / im.length) * W2; g.drawImage(q, x - s / 2, H2 - s + 4, s, s); }); }); const m = plane(root, new T.MeshBasicMaterial({ map: t, color: new T.Color(0.82, 0.8, 0.92), transparent: true, alphaTest: 0.35 }), w, hh, 0, y + 0.025 + hh / 2, z + 0.02); m.renderOrder = 1; };
    box(root, std(0x1d1240), 4.8, 1.45, 0.06, 0, 1.8, H.z0 + 0.05); shelf(1.13, ['bear', 'goblin', 'yeti', 'imp', 'monkey', 'skeleton', 'dog'], 0.62, H.z0 + 0.28); shelf(1.86, [['dragon', { color: '#3ccf6e' }], 'croc', 'knight', ['dragon', { color: '#ff4f7b' }], 'vampire', 'shark', ['dragon', { color: '#8d5bff' }]], 0.62, H.z0 + 0.28);
    live(plane(root, lit(tex(640, 128, (g, w, h) => { g.fillStyle = '#ff3f8a'; g.fillRect(0, 0, w, h); text(g, 'PRIZES & OUTFITS', w / 2, h / 2 + 3, 74, { fill: '#fff36b', max: w * 0.92, drop: 5 }); }), 1.2), 2.2, 0.44, 0, 0.6, -9.02)); box(root, black, 2.3, 0.52, 0.04, 0, 0.6, -9.045);

    // ---- an animated neon chase along the right wall
    { const runner = (g, w, h, k, c) => { const s = h / 190; g.clearRect(0, 0, w, h); K.neonStroke(g, c, 9, () => { const L = (...p) => { g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(w / 2 + q[0] * s, h * 0.5 + q[1] * s) : g.moveTo(w / 2 + q[0] * s, h * 0.5 + q[1] * s))); g.stroke(); }; g.beginPath(); g.arc(w / 2 + 14 * s, h * 0.5 - 56 * s, 17 * s, 0, TAU); g.stroke(); L([8, -36], [-4, 12]); if (k === 0) { L([5, -26], [30, -10], [48, -26]); L([5, -26], [-24, -18], [-34, 4]); L([-4, 12], [28, 24], [24, 58]); L([-4, 12], [-26, 36], [-56, 30]); } if (k === 1) { L([5, -26], [20, 0], [38, -4]); L([5, -26], [-12, -4], [-28, 0]); L([-4, 12], [14, 34], [4, 62]); L([-4, 12], [-4, 38], [-34, 50]); } if (k === 2) { L([5, -26], [-14, -44], [-6, -72]); L([5, -26], [34, -38], [50, -62]); L([-4, 12], [30, 8], [46, 36]); L([-4, 12], [-28, 22], [-52, 8]); } }); };
      const cols = ['#ffe14d', '#3dffa0', '#3fe0ff', '#ff8a2d']; const figs = [0, 1, 2, 0].map((k, i) => K.sign(root, 1.15, 1.25, 180, (g, w, h) => runner(g, w, h, k, cols[i]), 1.6, H.x - 0.06, 3.35 + (k === 2 ? 0.22 : 0), 0.9 - i * -1.05 + 0.4, 0, -PI / 2, 0));
      const dino = K.sign(root, 1.9, 1.6, 170, (g, w, h) => { g.clearRect(0, 0, w, h); const X = (x) => w - x * w, Y = (y) => y * h; K.neonStroke(g, '#ff3f6a', 9, () => { g.beginPath(); [[0.02, 0.62], [0.2, 0.68], [0.36, 0.56], [0.46, 0.36], [0.56, 0.2], [0.7, 0.12], [0.9, 0.2], [0.96, 0.3], [0.76, 0.34], [0.92, 0.42], [0.72, 0.46], [0.66, 0.62], [0.7, 0.9], [0.58, 0.9], [0.52, 0.72], [0.36, 0.74], [0.34, 0.92], [0.24, 0.92], [0.24, 0.76], [0.02, 0.62]].forEach((p, i) => (i ? g.lineTo(X(1 - p[0]), Y(p[1])) : g.moveTo(X(1 - p[0]), Y(p[1])))); g.stroke(); g.beginPath(); g.moveTo(X(1 - 0.44), Y(0.4)); g.lineTo(X(1 - 0.2), Y(0.08)); g.lineTo(X(1 - 0.24), Y(0.3)); g.lineTo(X(1 - 0.08), Y(0.3)); g.lineTo(X(1 - 0.32), Y(0.58)); g.stroke(); }); K.neonStroke(g, '#ffe14d', 7, () => { g.beginPath(); g.arc(X(1 - 0.75), Y(0.22), 4, 0, TAU); g.stroke(); }); }, 1.5, H.x - 0.06, 3.4, -0.55 - 0.25, 0, -PI / 2, 0);
      tick.push((t) => { const k = Math.floor(t * 4) % 6; figs.forEach((f, i) => { f.material.color.setScalar(i === k ? 2 : 0.1); }); dino.material.color.setScalar(1.2 + Math.sin(t * 6) * 0.35); }); }

    // ---- light-box posters
    const poster = (x, y, z, ry, draw, w = 1.25, h = 1.8) => { const q = grp(root, x, y, z, 0, ry, 0); box(q, black, w + 0.12, h + 0.12, 0.07, 0, 0, 0.035); plane(q, lit(tex(560, 806, draw), 0.95), w, h, 0, 0, 0.074); };
    const rays = (g, w, h, a, b) => { g.fillStyle = a; g.fillRect(0, 0, w, h); g.save(); g.translate(w / 2, h * 0.48); g.fillStyle = b; for (let i = 0; i < 14; i++) { g.rotate(TAU / 14); g.beginPath(); g.moveTo(0, 0); g.lineTo(-90, -900); g.lineTo(90, -900); g.fill(); } g.restore(); };
    const adPoster = (id, a, b, soon) => async (g, w, h) => { const gm = info.games.find((q) => q.id === id); rays(g, w, h, a, b); const im = await img(window.ART[id], '0 0 320 200', 960, 600); rays(g, w, h, a, b); g.save(); g.translate(w / 2, h * 0.45); g.rotate(-0.05); g.fillStyle = '#fff'; g.fillRect(-262, -172, 524, 344); g.drawImage(im, -250, -160, 500, 312); g.restore(); text(g, gm.name, w / 2, 92, 92, { fill: '#ffe14d', rim: '#fff', drop: 8, max: w * 0.9 }); text(g, gm.adHook.replace(/[^\x20-\x7e→]/g, '').trim(), w / 2, h * 0.75, 50, { max: w * 0.88 }); g.fillStyle = '#2a1650'; g.fillRect(0, h - 118, w, 118); text(g, soon ? 'COMING SOON' : 'PLAY IT HERE!', w / 2, h - 58, 68, { fill: soon ? '#5dffac' : '#fff', stroke: '#2a1650', max: w * 0.86 }); };
    const figPoster = (a, b, top, bot, fig, tag) => async (g, w, h) => { const im = await img(window.STICK.figure(fig), '-62 -152 124 160', 496, 640); rays(g, w, h, a, b); g.drawImage(im, w / 2 - 190, h * 0.27, 380, 490); top.forEach((s, i) => text(g, s, w / 2, 74 + i * 78, 76, { fill: i ? '#fff' : '#ffe14d', rim: null, drop: 7, max: w * 0.9 })); rrect(g, 40, h - 128, w - 80, 88, 44, '#27c46b'); text(g, bot, w / 2, h - 82, 52, { max: w * 0.7 }); rrect(g, w - 112, h * 0.27, 96, 42, 8, '#fff'); text(g, tag, w - 64, h * 0.27 + 22, 26, { fill: '#667', stroke: null }); };
    const rrect = (g, x, y, w, h, r, f) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); g.fillStyle = f; g.fill(); g.lineWidth = 8; g.strokeStyle = '#2a1650'; g.stroke(); };
    poster(-H.x + 0.01, 2.25, 5.3, PI / 2, adPoster('merge', '#1479c4', '#2f9be8', true)); poster(H.x - 0.01, 2.25, 6.9, -PI / 2, adPoster('hole', '#13894a', '#27b463', true));
    poster(-H.x + 0.01, 2.25, 8.2, PI / 2, figPoster('#c4224f', '#ff4f7b', ['GRANDMA', 'GOT LVL 999'], 'BEAT HER!', { pose: 'cheer', mood: 'happy', hair: 'ponytail', hairColor: '#e8e4f4', dress: '#8d5bff', scarf: '#ffe14d' }, 'Ad'));
    poster(-H.x + 0.01, 2.25, -4.55, PI / 2, figPoster('#3c1f8a', '#5d3bc0', ['ONLY 1%', 'CAN SKIP THIS'], 'SKIP AD >', { pose: 'scared', mood: 'scared', hat: 'cap', pack: '#ff9a3d' }, '0:05'));
    poster(H.x - 0.01, 2.25, -4.3, -PI / 2, figPoster('#b5560a', '#ff8a2d', ['HE WAS', 'LEVEL 1'], 'LVL 1 > KING', { pose: 'wave', mood: 'happy', hat: 'crown', cape: '#2fb4ff' }, 'Ad'));

    // ---- bays for future machines: a glowing outline on the floor and a sign
    BAYS.forEach((b, i) => { const q = grp(root, b.x, 0, b.z, 0, b.r, 0); const pts = K.rrect(2.5, 2.3, 0.2).getSpacedPoints(48); for (let k = 0; k < 48; k += 2) { const a = pts[k], c = pts[k + 1], d = Math.hypot(c.x - a.x, c.y - a.y); box(q, glow(0x5dffac, 1.7), d, 0.012, 0.035, (a.x + c.x) / 2, 0.012, (a.y + c.y) / 2, 0, -Math.atan2(c.y - a.y, c.x - a.x), 0); } K.pool(q, 0x2fff9a, 0.22, 3.2, 3.0, 0, 0.012, 0);
      const f = plane(q, new T.MeshBasicMaterial({ map: tex(512, 470, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.translate(w / 2, h / 2); K.neonText(g, '+', 0, -56, 230, '#5dffac', { lw: 12 }); text(g, 'NEW GAME', 0, 98, 62, { fill: '#5dffac', stroke: null }); text(g, 'COMING SOON', 0, 156, 44, { fill: '#5dffac', stroke: null }); g.setTransform(1, 0, 0, 1, 0, 0); }), transparent: true, blending: T.AdditiveBlending, depthWrite: false, color: new T.Color(0.85, 0.85, 0.85) }), 1.9, 1.75, 0, 0.018, 0.05, -PI / 2); f.renderOrder = 1;
      if (i === 0) { // a crate has already arrived
        const cr = grp(q, 0.1, 0, -0.35, 0, 0.18, 0), wd = std(0xb8803f, { roughness: 0.85 }), wd2 = std(0x8a5a28, { roughness: 0.9 }); box(cr, wd2, 1.24, 1.4, 1.04, 0, 0.75, 0); for (const y of [0.12, 0.4, 0.68, 0.96, 1.24]) { box(cr, wd, 1.27, 0.24, 1.07, 0, y + 0.06, 0); } for (const sx2 of [-1, 1]) for (const sz2 of [-1, 1]) box(cr, wd2, 0.12, 1.52, 0.12, sx2 * 0.61, 0.76, sz2 * 0.51); for (const s of [-1, 1]) box(cr, wd2, 1.3, 0.12, 1.12, 0, s > 0 ? 1.46 : 0.06, 0); plane(cr, new T.MeshStandardMaterial({ map: tex(420, 360, (g, w, h) => { g.clearRect(0, 0, w, h); text(g, 'FRAGILE', w / 2, 74, 96, { fill: '#2a1650', stroke: null, max: w * 0.9 }); text(g, 'GAME No. 4', w / 2, 176, 66, { fill: '#c4224f', stroke: null, max: w * 0.9 }); text(g, 'DO NOT OPEN', w / 2, 262, 46, { fill: '#2a1650', stroke: null }); }), transparent: true, roughness: 0.9 }), 1.02, 0.86, 0, 0.78, 0.575); } });

    // ---- front wall: doors, jukebox, soda machine, hall of fame board
    const fr = (x) => grp(root, x, 0, H.z1, 0, PI, 0);
    const dr = fr(0); box(dr, black, 3.3, 2.75, 0.14, 0, 1.37, 0.03); const night = tex(768, 640, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#0c1a4a'); q.addColorStop(0.65, '#5a2a8a'); q.addColorStop(1, '#ff7a5a'); g.fillStyle = q; g.fillRect(0, 0, w, h); const r3 = K.rng(9); for (let i = 0; i < 19; i++) { const x = i * 42 - 10, hh = 130 + r3() * 250; g.fillStyle = i % 2 ? '#140c34' : '#1d1246'; g.fillRect(x, h - hh, 46, hh); for (let y = h - hh + 14; y < h - 10; y += 22) for (let k = 0; k < 3; k++) if (r3() > 0.45) { g.fillStyle = ['#ffe9a0', '#ff9ad0', '#8adfff'][Math.floor(r3() * 3)]; g.fillRect(x + 6 + k * 13, y, 7, 10); } } });
    const nm = lit(night, 0.7);
    for (const s of [-1, 1]) { const pn = plane(dr, nm, 1.4, 2.4, s * 0.76, 1.28, 0.11), uv = pn.geometry.attributes.uv; for (let i = 0; i < 4; i++) uv.setX(i, uv.getX(i) / 2 + (s > 0 ? 0.5 : 0)); box(dr, chrome, 0.06, 2.46, 0.05, s * 0.05, 1.28, 0.12); box(dr, chrome, 0.06, 2.46, 0.05, s * 1.47, 1.28, 0.12); box(dr, chrome, 1.46, 0.06, 0.05, s * 0.76, 2.5, 0.12); box(dr, chrome, 1.46, 0.14, 0.05, s * 0.76, 0.08, 0.12); cyl(dr, chrome, 0.018, 0.018, 0.7, s * 0.17, 1.15, 0.2, 0, 0, 0, 10); }
    K.sign(dr, 1.3, 0.5, 260, (g, w, h) => { g.clearRect(0, 0, w, h); g.globalAlpha = 0.5; text(g, 'EXIT', w / 2, h / 2, h * 0.8, { fill: '#3dffa0', stroke: null }); g.globalAlpha = 1; K.neonText(g, 'EXIT', w / 2, h / 2, h * 0.8, '#3dffa0', { lw: 5 }); }, 1, 0, 3.12, 0.14); box(dr, black, 1.4, 0.56, 0.05, 0, 3.12, 0.08);
    box(root, std(0x3a1d5c, { roughness: 1 }), 2.6, 0.02, 1.3, 0, 0.012, 9.1); box(root, glow(0xff7a3d, 1.2), 2.62, 0.012, 0.03, 0, 0.022, 8.45);
    // jukebox
    const jb = fr(4.4), arch = (w, h, r) => { const s = new T.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - r); s.absarc(0, h - r, w / 2, 0, PI, false); s.lineTo(-w / 2, 0); return s; }; K.extrude(jb, std(0x7a2b1c, { roughness: 0.3 }), arch(1.12, 1.72, 0.56), 0.55, 0, 0, 0.05, 0, 0, 0, 0.02);
    [[0.52, 0xff3f6a], [0.45, 0xffc21c], [0.38, 0x3dffa0]].forEach(([r, c]) => { tube(jb, glow(c, 1.9), [V(-r, 0.28, 0.65), V(-r, 0.7, 0.65), V(-r, 1.14, 0.65), ...[...Array(9)].map((_, i) => V(-Math.cos(((i + 1) / 10) * PI) * r, 1.16 + Math.sin(((i + 1) / 10) * PI) * r, 0.65)), V(r, 1.14, 0.65), V(r, 0.7, 0.65), V(r, 0.28, 0.65)], 0.024, false, 90); });
    const jbT = tex(256, 256, (g, w, h, name = 'NEON NIGHTS', bars = null) => { g.fillStyle = '#1a0a3a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9; i++) { const v = bars ? bars[i] : 0.3; g.fillStyle = `hsl(${290 - i * 24} 95% 62%)`; g.fillRect(20 + i * 25, h * 0.62 - v * 110, 17, v * 110 + 6); } rrect(g, 10, h * 0.7, w - 20, 60, 12, '#fff4d6'); text(g, name, w / 2, h * 0.7 + 31, 32, { fill: '#c4224f', stroke: null, max: w * 0.84 }); }); live(plane(jb, lit(jbT, 1.15), 0.62, 0.62, 0, 0.98, 0.632)); box(jb, black, 0.7, 0.36, 0.03, 0, 0.42, 0.62); for (let i = 0; i < 6; i++) box(jb, chrome, 0.64, 0.02, 0.02, 0, 0.28 + i * 0.055, 0.64);
    // soda machine
    const sd2 = fr(-4.4); box(sd2, std(0x1a58c8, { roughness: 0.3 }), 1.1, 2.1, 0.75, 0, 1.05, 0.4); plane(sd2, lit(tex(440, 840, (g, w, h) => { const q = g.createLinearGradient(0, 0, w, h); q.addColorStop(0, '#2fd4ff'); q.addColorStop(1, '#2a4fe0'); g.fillStyle = q; g.fillRect(0, 0, w, h); for (let i = 0; i < 46; i++) { g.fillStyle = 'rgba(255,255,255,.28)'; g.beginPath(); g.arc((i * 97) % w, (i * 173) % h, 5 + (i % 5) * 5, 0, TAU); g.fill(); } g.save(); g.translate(w / 2, h * 0.36); g.rotate(-PI / 2.25); text(g, 'SKIP-IT', 0, -44, 150, { fill: '#fff36b', rim: '#fff', drop: 9 }); text(g, 'COLA', 0, 84, 120, { fill: '#fff', drop: 9 }); g.restore(); rrect(g, 46, h - 190, w - 92, 70, 14, '#1a0a3a'); text(g, '5 SEC OF FLAVOR', w / 2, h - 154, 36, { fill: '#5dffac', stroke: null, max: w * 0.7 }); }), 0.95), 0.94, 1.8, 0, 1.12, 0.782); box(sd2, black, 0.7, 0.2, 0.06, 0, 0.24, 0.78); box(sd2, glow(0x2fd4ff, 1.8), 0.025, 1.95, 0.02, -0.53, 1.08, 0.785); box(sd2, glow(0x2fd4ff, 1.8), 0.025, 1.95, 0.02, 0.53, 1.08, 0.785);
    // hall of fame board: your own progress
    const hf = fr(6.9); box(hf, black, 2.5, 1.9, 0.08, 0, 2.3, 0.04); const board = tex(800, 600, (g, w, h, games) => { g.fillStyle = '#0a0620'; g.fillRect(0, 0, w, h); text(g, 'HALL OF FAME', w / 2, 58, 70, { fill: '#ffe14d', stroke: null }); (games || info.games).filter((q) => PLACES[q.id]).forEach((q, i) => { const y = 152 + i * 104; text(g, q.name, 40, y, 44, { fill: q.color, stroke: null, align: 'left', max: 330 }); g.fillStyle = '#2a1f52'; g.fillRect(400, y - 18, 290, 34); g.fillStyle = q.color; g.fillRect(400, y - 18, 290 * Math.min(1, q.done / q.levels), 34); text(g, q.cleared ? '★' : `${q.done}/${q.levels}`, 748, y, 34, { fill: q.cleared ? '#ffe14d' : '#fff', stroke: null }); }); }); live(plane(hf, lit(board, 1.05), 2.36, 1.77, 0, 2.3, 0.085)); box(hf, glow(0xffc21c, 1.8), 2.54, 0.025, 0.03, 0, 3.27, 0.08); box(hf, glow(0xffc21c, 1.8), 2.54, 0.025, 0.03, 0, 1.33, 0.08);
    poster(-6.9, 2.25, H.z1 - 0.01, PI, adPoster('bandit', '#0f6f78', '#1c9a98', false));

    // things you bump into
    const solids = [{ x: 0, z: -9.35, w: 4.8, d: 0.8, r: 0 }, { x: 4.4, z: 9.7, w: 1.2, d: 0.7, r: 0 }, { x: -4.4, z: 9.6, w: 1.1, d: 0.8, r: 0 }, { x: BAYS[0].x + -0.35 * Math.sin(BAYS[0].r), z: BAYS[0].z - 0.1, w: 1.35, d: 1.15, r: BAYS[0].r + 0.18 }];
    return { root, tick, solids, dance, jukebox: jbT, board };
  }

  // =================================================================== sound: a small jukebox and room noise
  function buildSound(getVol) {
    let ctx, master, noiseBuf, timer, step = 0, next = 0, song = 0, on = false, level = 0;
    // each song: tempo, chords (semitones from A2), bass rhythm, arpeggio shape
    const SONGS = [
      { name: 'NEON NIGHTS', bpm: 104, ch: [[0, 3, 7, 10], [-4, 0, 3, 7], [3, 7, 10, 14], [-2, 2, 5, 9]], bass: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0], arp: [0, 1, 2, 3, 2, 1, 3, 2], lead: 'triangle' },
      { name: 'COIN SLOT FUNK', bpm: 116, ch: [[5, 9, 12, 15], [0, 4, 7, 10], [5, 9, 12, 15], [-2, 2, 5, 8]], bass: [1, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1], arp: [0, 2, 1, 3, 0, 3, 1, 2], lead: 'square' },
      { name: 'STAR CEILING', bpm: 82, ch: [[0, 7, 10, 14], [5, 8, 12, 15], [-4, 3, 7, 10], [-2, 5, 9, 12]], bass: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0], arp: [0, 1, 2, 3, 1, 2, 3, 2], lead: 'sine' },
      { name: 'MUSIC OFF' },
    ];
    const hz = (n) => 110 * Math.pow(2, n / 12);
    const start = () => { if (ctx) { ctx.resume?.(); return true; } try { ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = 0; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200; master.connect(lp).connect(ctx.destination); noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.3, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return true; } catch { return false; } };
    const note = (f, t, dur, type, g, out = master, cut) => { const o = ctx.createOscillator(), a = ctx.createGain(); o.type = type; o.frequency.value = f; a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(g, t + 0.012); a.gain.exponentialRampToValueAtTime(0.0001, t + dur); if (cut) { const q = ctx.createBiquadFilter(); q.type = 'lowpass'; q.frequency.setValueAtTime(cut, t); q.frequency.exponentialRampToValueAtTime(cut * 0.3, t + dur); o.connect(q).connect(a); } else o.connect(a); a.connect(out); o.start(t); o.stop(t + dur + 0.03); };
    const hiss = (t, dur, g, hp, out = master) => { const s = ctx.createBufferSource(), a = ctx.createGain(), q = ctx.createBiquadFilter(); s.buffer = noiseBuf; s.playbackRate.value = 0.8 + Math.random() * 0.4; q.type = hp > 0 ? 'highpass' : 'lowpass'; q.frequency.value = Math.abs(hp); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(q).connect(a).connect(out); s.start(t); s.stop(t + dur + 0.02); };
    const tickSeq = () => {
      if (!on || !ctx) return; const s = SONGS[song]; if (!s.ch) return; const sp = 60 / s.bpm / 4; if (next < ctx.currentTime) next = ctx.currentTime + 0.06;
      while (next < ctx.currentTime + 0.22) {
        const b = step % 16, c = s.ch[Math.floor(step / 16) % 4], t = next + (b % 2 ? sp * 0.12 : 0);
        if (b % 4 === 0) { const o = ctx.createOscillator(), a = ctx.createGain(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.11); a.gain.setValueAtTime(0.5, t); a.gain.exponentialRampToValueAtTime(0.001, t + 0.2); o.connect(a).connect(master); o.start(t); o.stop(t + 0.22); }
        if (b === 4 || b === 12) hiss(t, 0.14, 0.2, 1400); if (b % 2 === 0) hiss(t, b % 4 === 2 ? 0.07 : 0.03, 0.09, 7000);
        if (s.bass[b]) note(hz(c[0] - 12), t, sp * 2.4, 'sawtooth', 0.26, master, 620);
        if (b === 0) c.forEach((n) => note(hz(n + 12), t, sp * 15, 'sawtooth', 0.035, master, 1300));
        if (b % 2 === 0 || step % 64 > 47) note(hz(c[s.arp[(step >> 1) % 8]] + 24 + (step % 64 > 31 ? 12 : 0)), t, sp * 2.2, s.lead, s.lead === 'square' ? 0.045 : 0.09);
        next += sp; step++;
      }
    };
    return {
      SONGS, get song() { return SONGS[song]; }, setSong(i) { song = ((i % SONGS.length) + SONGS.length) % SONGS.length; step = 0; next = 0; }, get index() { return song; },
      play() { if (!start()) return; on = true; clearInterval(timer); timer = setInterval(tickSeq, 60); this.level(level || 1); },
      stop() { on = false; clearInterval(timer); if (ctx) master.gain.setTargetAtTime(0, ctx.currentTime, 0.08); },
      level(v) { level = v; if (ctx) master.gain.setTargetAtTime(on ? v * 0.5 * getVol().music / 100 : 0, ctx.currentTime, 0.12); },
      // effects go straight out, at the sound-effects volume
      fx(kind, k = 1, n = 0) { if (!ctx || !on) return; const v = (getVol().sfx / 100) * k; if (v < 0.01) return; const t = ctx.currentTime, out = ctx.createGain(); out.gain.value = v; out.connect(ctx.destination);
        if (kind === 'step') hiss(t, 0.07, 0.11, -520, out); if (kind === 'tile') note(440 * Math.pow(2, [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24][n % 11] / 12), t, 0.4, 'triangle', 0.09, out); if (kind === 'near') { note(660, t, 0.09, 'triangle', 0.08, out); note(990, t + 0.06, 0.12, 'triangle', 0.08, out); }
        if (kind === 'coin') { note(988, t, 0.09, 'square', 0.06, out); note(1319, t + 0.08, 0.35, 'square', 0.06, out); } if (kind === 'can') { hiss(t, 0.16, 0.25, -900, out); hiss(t + 0.32, 0.5, 0.12, 5000, out); } if (kind === 'zoom') { const o = ctx.createOscillator(), a = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(720, t + 0.7); a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(0.05, t + 0.4); a.gain.exponentialRampToValueAtTime(0.0001, t + 0.8); o.connect(a).connect(out); o.start(t); o.stop(t + 0.85); }
        if (kind === 'blips') { const b = 440 * Math.pow(2, Math.floor(Math.random() * 12) / 12); [0, 4, 7, 12, 7].slice(0, 3 + Math.floor(Math.random() * 3)).forEach((q, i) => note(b * Math.pow(2, q / 12), t + i * 0.085, 0.08, 'square', 0.03, out)); } },
      free() { this.stop(); ctx?.close?.(); ctx = null; },
    };
  }

  // =================================================================== the running arcade
  async function create(host, hooks) {
    const info = hooks.info();
    // painted signs need their fonts; carry on with fallbacks if they never arrive
    try { await Promise.race([Promise.all(['Lilita One'].map((f) => document.fonts.load(`40px "${f}"`))), new Promise((r) => setTimeout(r, 3000))]); } catch {}
    const renderer = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    const canvas = renderer.domElement; canvas.className = 'arcade-canvas'; host.appendChild(canvas);
    renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
    const post = new K.Post(renderer), scene = new T.Scene(); scene.background = new T.Color(0x04020f); scene.fog = new T.FogExp2(0x0a0524, 0.014);
    const cam = new T.PerspectiveCamera(72, 1, 0.06, 60); cam.rotation.order = 'YXZ';
    const touch = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;

    // reflections: a tiny room of neon tubes, blurred
    { const es = new T.Scene(); es.background = new T.Color(0x0a0620); const b = (c, k, w, h, d, x, y, z) => box(es, new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide }), w, h, d, x, y, z); b(0xff3f9a, 7, 0.2, 0.2, 18, -8, 4, 0); b(0x2fc4ff, 7, 0.2, 0.2, 18, 8, 4, 0); b(0xa04bff, 7, 16, 0.2, 0.2, 0, 4, -9); b(0xff7a3d, 7, 16, 0.2, 0.2, 0, 4, 9); b(0xffffff, 5, 2.4, 0.1, 2.4, 0, 6, 0); b(0x2a1a6a, 0.8, 20, 0.1, 20, 0, -2, 0); b(0xffe14d, 4, 0.3, 2.4, 0.3, -6, 1, -8); b(0x3dffa0, 4, 0.3, 2.4, 0.3, 6, 1, 8); const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(es, 0.03).texture; pm.dispose(); }

    window.ARCADE_MACHINES.loadArt();
    const hall = buildHall(scene, info), solids = [...hall.solids], machines = [], targets = [], q0 = new T.Quaternion();
    scene.add(new T.HemisphereLight(0x8d78ff, 0x3a1a5a, 1.15));
    const lamp = (c, i, d, x, y, z) => { const l = new T.PointLight(c, i, d, 2); l.position.set(x, y, z); scene.add(l); };
    lamp(0xff6ad0, 16, 11, 0, 3.7, -0.7); lamp(0xff9a5a, 13, 9, 0, 3.4, 7.2); lamp(0xb48aff, 15, 9, 0, 3.0, -7.9);
    for (const [id, p] of Object.entries(PLACES)) {
      const def = window.ARCADE_MACHINES[id], game = info.games.find((g) => g.id === id); if (!def || !game) continue;
      const m = def.build(); m.id = id; m.def = def; m.game = game; m.group.position.set(p.x, 0, p.z); m.group.rotation.y = p.r; m.group.scale.setScalar(p.s || 1); scene.add(m.group); m.group.updateMatrixWorld(true);
      m.at = m.screen.mesh.getWorldPosition(V(0, 0, 0)); m.dir = V(0, 0, 1).applyQuaternion(m.screen.mesh.getWorldQuaternion(q0)); m.h = m.screen.h * (p.s || 1);
      const st = m.group.localToWorld(V(m.stand[0], 0, m.stand[1])); m.spot = { x: st.x, z: st.z, yaw: Math.atan2(st.x - m.at.x, st.z - m.at.z), pitch: Math.atan2(m.at.y - EYE, Math.hypot(st.x - m.at.x, st.z - m.at.z)) };
      for (const s of m.solids) { const c = m.group.localToWorld(V(s.x, 0, s.z)); solids.push({ x: c.x, z: c.z, w: s.w * (p.s || 1), d: s.d * (p.s || 1), r: p.r }); }
      for (const l of touch ? [m.light] : [m.light, m.light2]) if (l) { const c = m.group.localToWorld(V(l.x, l.y, l.z)); lamp(l.color, l.i * 1.25, l.d * (p.s || 1), c.x, c.y, c.z); }
      for (const [c, k, w, d, x, z] of m.pools || []) { K.pool(m.group, c, k, w, d, x, 0.016, z); }
      K.shade(m.group, 0.75, m.solids[0].w * 1.5, m.solids[0].d * 2, m.solids[0].x, 0.01, m.solids[0].z);
      machines.push(m); targets.push({ id, kind: 'game', m, x: m.at.x, z: m.at.z, y: m.at.y, reach: 3.7 });
    }
    targets.push({ id: 'jukebox', kind: 'fn', x: 4.4, y: 1.2, z: 9.5, reach: 2.4 }, { id: 'soda', kind: 'fn', x: -4.4, y: 1.3, z: 9.4, reach: 2.4 }, { id: 'prizes', kind: 'fn', x: 0, y: 1.1, z: -9.3, reach: 2.6 }, { id: 'door', kind: 'fn', x: 0, y: 1.4, z: 9.95, reach: 2.0 });
    await Promise.all(K.pending.map((p) => p.catch(() => {})));
    // merge the still parts, then freeze everything that never moves
    [hall.root, ...machines.map((m) => m.group)].forEach((g) => { K.bake(g); g.traverse((o) => { let l = false; for (let a = o; a && a !== scene; a = a.parent) if (a.userData.live) l = true; if (!l) { o.updateMatrix(); o.matrixAutoUpdate = false; } }); });

    // ---------------------------------------------------------------- size and quality
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5), steps = [[dpr, 4], [Math.min(dpr, 1.25), 4], [1, 4], [1, 0], [0.75, 0], [0.55, 0]]; let q = touch ? 2 : 0, W = 0, H = 0;
    const size = () => { W = host.clientWidth || innerWidth; H = host.clientHeight || innerHeight; renderer.setPixelRatio(steps[q][0]); renderer.setSize(W, H, false); const v = renderer.getDrawingBufferSize(new T.Vector2()); post.setSize(v.x, v.y, steps[q][1]); cam.aspect = W / H; cam.fov = W < H ? 84 : 72; cam.updateProjectionMatrix(); hall.root.traverse((o) => { if (o.material?.uniforms?.h) o.material.uniforms.h.value = v.y / (2 * Math.tan((cam.fov * PI) / 360)); }); };
    const ro = new ResizeObserver(() => { size(); if (mode !== 'off') draw(); });

    // ---------------------------------------------------------------- state
    const sound = buildSound(hooks.settings), P = { x: START.x, z: START.z, yaw: 0, pitch: 0, vx: 0, vz: 0, bob: 0, y: EYE };
    let mode = 'off', time = 0, raf = 0, last = 0, move = null, target = null, paused = false, fizz = 0, slow = 0, slowT = 0, si = 0, sinceShot = 0, blipT = 1;
    const keys = new Set(), look = V(0, 0, 0), f0 = new T.Frustum(), pm = new T.Matrix4();
    const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), ease = (f) => f < 0.5 ? 4 * f * f * f : 1 - Math.pow(-2 * f + 2, 3) / 2;

    // glide the camera from where it is to a pose
    const glide = (to, dur, done, fade) => { move = { a: { x: cam.position.x, y: cam.position.y, z: cam.position.z, yaw: cam.rotation.y, pitch: cam.rotation.x }, b: to, t: 0, dur: calm ? Math.min(dur, 0.25) : dur, done, fade }; };
    const setPose = (p) => { cam.position.set(p.x, p.y, p.z); cam.rotation.set(p.pitch, p.yaw, 0); };
    const facing = (m) => { const d = (m.h / 2 / Math.tan((cam.fov * PI) / 360)) * 0.98, p = m.at.clone().addScaledVector(m.dir, d); return { x: p.x, y: p.y, z: p.z, yaw: Math.atan2(m.dir.x, m.dir.z), pitch: -Math.asin(clamp(m.dir.y, -1, 1)) }; };

    // ---------------------------------------------------------------- walking
    const push = (o, r) => { // circle against a turned box
      const c = Math.cos(o.r), s = Math.sin(o.r), dx = P.x - o.x, dz = P.z - o.z, lx = dx * c - dz * s, lz = dx * s + dz * c, hx = o.w / 2, hz = o.d / 2;
      if (Math.abs(lx) > hx + r || Math.abs(lz) > hz + r) return; let px = clamp(lx, -hx, hx), pz = clamp(lz, -hz, hz), nx = lx - px, nz = lz - pz; const d = Math.hypot(nx, nz);
      if (d > r) return; let ox = lx, oz = lz; if (d < 1e-5) { const ex = hx - Math.abs(lx), ez = hz - Math.abs(lz); if (ex < ez) ox = Math.sign(lx || 1) * (hx + r); else oz = Math.sign(lz || 1) * (hz + r); } else { ox = px + (nx / d) * r; oz = pz + (nz / d) * r; }
      P.x = o.x + ox * c + oz * s; P.z = o.z - ox * s + oz * c;
    };
    const collide = () => { for (let k = 0; k < 2; k++) { for (const o of solids) push(o, BODY); for (const [x, z] of COLS) { const dx = P.x - x, dz = P.z - z, d = Math.hypot(dx, dz), r = 0.4 + BODY; if (d < r) { P.x = x + (dx / (d || 1)) * r; P.z = z + (dz / (d || 1)) * r; } } P.x = clamp(P.x, -HALL.x + BODY + 0.1, HALL.x - BODY - 0.1); P.z = clamp(P.z, HALL.z0 + BODY + 0.1, HALL.z1 - BODY - 0.1); } };
    let stick = null, edge = [0, 0], inside = false;
    function walk(dt) {
      const k = (...c) => c.some((x) => keys.has(x)); let f = (k('KeyW', 'ArrowUp') ? 1 : 0) - (k('KeyS', 'ArrowDown') ? 1 : 0), s = (k('KeyD') ? 1 : 0) - (k('KeyA') ? 1 : 0); const turn = (k('ArrowLeft', 'KeyQ') ? 1 : 0) - (k('ArrowRight') ? 1 : 0); P.yaw += turn * dt * 2.2; if (stick) { f -= stick.y; s += stick.x; }
      if (!locked() && inside && !touch) { P.yaw -= edge[0] * dt * 2.4; P.pitch = clamp(P.pitch - edge[1] * dt * 1.4, -1.35, 1.35); }
      const l = Math.hypot(f, s); if (l > 1) { f /= l; s /= l; } fizz = Math.max(0, fizz - dt); const v = (k('ShiftLeft', 'ShiftRight') ? 5.2 : 3.1) * (fizz ? 1.5 : 1), sn = Math.sin(P.yaw), cs = Math.cos(P.yaw), wx = (-sn * f + cs * s) * v, wz = (-cs * f - sn * s) * v, a = 1 - Math.exp(-dt * 11); P.vx += (wx - P.vx) * a; P.vz += (wz - P.vz) * a;
      const ox = P.x, oz = P.z, n = Math.max(1, Math.ceil((Math.hypot(P.vx, P.vz) * dt) / 0.12)); for (let i = 0; i < n; i++) { P.x += (P.vx * dt) / n; P.z += (P.vz * dt) / n; collide(); }
      const sp = Math.hypot(P.x - ox, P.z - oz) / Math.max(dt, 1e-4), b0 = P.bob; P.bob += sp * dt * 2.25; if (Math.floor(P.bob / PI) !== Math.floor(b0 / PI) && sp > 0.6) sound.fx('step', 0.8);
      const amp = calm ? 0 : Math.min(1, sp / 3); P.y += (EYE - Math.abs(Math.sin(P.bob)) * 0.045 * amp - P.y) * Math.min(1, dt * 16); cam.position.set(P.x + Math.cos(P.yaw) * Math.sin(P.bob) * 0.018 * amp, P.y, P.z - Math.sin(P.yaw) * Math.sin(P.bob) * 0.018 * amp); cam.rotation.set(P.pitch, P.yaw, 0);
    }
    function findTarget() {
      let best = null, bs = 9; const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
      for (const t of targets) { const dx = t.x - P.x, dz = t.z - P.z, d = Math.hypot(dx, dz); if (d > t.reach) continue; const dot = (dx * fx + dz * fz) / (d || 1); if (dot < 0.5 && d > 0.9) continue; if (t.m && (P.x - t.x) * t.m.dir.x + (P.z - t.z) * t.m.dir.z < 0.2) continue; const s = d - dot * 2; if (s < bs) { bs = s; best = t; } }
      if (best !== target) { target = best; if (best) sound.fx('near', 0.6); hooks.onTarget(best ? describe(best) : null); }
    }
    const describe = (t) => t.kind === 'game' ? { id: t.id, verb: 'PLAY', name: t.m.game.name, color: t.m.game.color, game: true } : { jukebox: { id: 'jukebox', verb: 'CHANGE SONG', name: sound.song.name, color: '#ff8a2d' }, soda: { id: 'soda', verb: 'GRAB A', name: 'SKIP-IT COLA', color: '#2fd4ff' }, prizes: { id: 'prizes', verb: 'VISIT', name: 'PRIZE COUNTER', color: '#ff3f8a' }, door: { id: 'door', verb: 'LEAVE', name: 'THE ARCADE', color: '#3dffa0' } }[t.id];
    function interact() {
      if (mode !== 'walk' || paused || move || !target) return; const t = target;
      if (t.kind === 'game') { sound.fx('coin'); sound.fx('zoom'); unlock(); mode = 'zoom'; hooks.onTarget(null); target = null; glide(facing(t.m), 0.95, () => hooks.onPlay(t.id)); return; }
      if (t.id === 'jukebox') { sound.setSong(sound.index + 1); sound.fx('coin', 0.7); hooks.onSong?.(sound.index); hall.jukebox.redraw(sound.song.name); hooks.onTarget(describe(t)); }
      if (t.id === 'soda') { sound.fx('can'); fizz = 20; hooks.onToast('SUGAR RUSH! You move faster for 20 seconds'); }
      if (t.id === 'prizes') { hooks.onPrizes(); }
      if (t.id === 'door') { hooks.onExit(); }
    }

    // ---------------------------------------------------------------- mouse, keys, touch
    let lockedAt = 0, promised = false, misses = 0, wantUnlock = false, lockWorks = !touch; const locked = () => document.pointerLockElement === canvas;
    const lock = () => { if (touch || !lockWorks || locked()) return; try { const p = canvas.requestPointerLock?.(); promised = !!p?.catch; p?.catch?.((e) => { if (e?.name === 'SecurityError' || e?.name === 'NotSupportedError') lockFail(); }); if (!canvas.requestPointerLock) lockFail(); } catch { lockFail(); } };
    const lockFail = () => { lockWorks = false; hooks.onLock(false, false); }; const unlock = () => { if (locked()) { wantUnlock = true; document.exitPointerLock(); } };
    const onLock = () => { lockedAt = performance.now(); if (locked()) { wantUnlock = false; hooks.onLock(true, true); return; } hooks.onLock(false, lockWorks); keys.clear(); if (!wantUnlock && mode === 'walk' && !paused) hooks.onPause(); wantUnlock = false; };
    const turnBy = (dx, dy, k) => { const s = 0.0022 * k * (((hooks.settings().look ?? 50) + 10) / 60); P.yaw = wrap(P.yaw - dx * s); P.pitch = clamp(P.pitch - dy * s, -1.35, 1.35); };
    const active = () => mode === 'walk' && !paused && !move;
    const onMove = (e) => { if (e.pointerType === 'touch') return onTouchMove(e); const r = canvas.getBoundingClientRect(), u = (e.clientX - r.left) / r.width, v = (e.clientY - r.top) / r.height, ed = (x) => (x < 0.1 ? x / 0.1 - 1 : x > 0.9 ? (x - 0.9) / 0.1 : 0); edge = [clamp(ed(u), -1, 1), clamp(ed(v), -1, 1)]; inside = true; if (active()) turnBy(clamp(e.movementX || 0, -150, 150), clamp(e.movementY || 0, -150, 150), locked() ? 1 : 1.35); };
    const tp = new Map(); const onDown = (e) => { if (e.pointerType === 'touch') { if (!active()) return; const left = e.clientX < innerWidth * 0.42 && !stick; tp.set(e.pointerId, { left, x: e.clientX, y: e.clientY }); if (left) { stick = V(0, 0, 0); hooks.onStick?.(e.clientX, e.clientY, 0, 0); } return; } if (e.button === 0 && active()) { if (locked() || !lockWorks) interact(); else lock(); } };
    const onTouchMove = (e) => { const p = tp.get(e.pointerId); if (!p || !active()) return; if (p.left) { const dx = (e.clientX - p.x) / 55, dy = (e.clientY - p.y) / 55, l = Math.max(1, Math.hypot(dx, dy)); stick = V(dx / l, dy / l, 0); hooks.onStick?.(p.x, p.y, stick.x, stick.y); } else { turnBy(e.clientX - p.x, e.clientY - p.y, 2.1); p.x = e.clientX; p.y = e.clientY; } };
    const onUp = (e) => { const p = tp.get(e.pointerId); if (!p) return; tp.delete(e.pointerId); if (p.left) { stick = null; hooks.onStick?.(null); } };
    const onLeave = () => { inside = false; edge = [0, 0]; };
    const GAMEKEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'];
    const onKey = (e) => { if (!active() || e.ctrlKey || e.metaKey || e.altKey) return; if (GAMEKEYS.includes(e.code)) { keys.add(e.code); hooks.onMoved?.(); if (e.code.startsWith('Arrow')) e.preventDefault(); } if ((e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space') && !e.repeat) { e.preventDefault(); interact(); } };
    const onKeyUp = (e) => keys.delete(e.code), onBlur = () => keys.clear();
    host.addEventListener('pointermove', onMove); host.addEventListener('pointerdown', onDown); host.addEventListener('pointerleave', onLeave); addEventListener('pointerup', onUp); addEventListener('pointercancel', onUp); addEventListener('keydown', onKey); addEventListener('keyup', onKeyUp); addEventListener('blur', onBlur);
    document.addEventListener('pointerlockchange', onLock); document.addEventListener('pointerlockerror', () => { if (!promised && ++misses >= 2) lockFail(); });
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); cancelAnimationFrame(raf); mode = 'off'; hooks.onLost(); });

    // ---------------------------------------------------------------- frame
    const bars = new Array(9).fill(0.3);
    function demos(dt) { // refresh one screen per frame, only those in view
      sinceShot += dt; if (sinceShot < 0.045) return; sinceShot = 0; f0.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
      for (let i = 0; i < machines.length; i++) { const m = machines[(si + i) % machines.length]; if (!f0.containsPoint(m.at) || cam.position.clone().sub(m.at).dot(m.dir) < 0) continue; si = (si + i + 1) % machines.length; const g = m.screen.tex.g; m.def.attract(g, g.canvas.width, g.canvas.height, time); m.screen.tex.needsUpdate = true; return; }
    }
    function draw() { post.render(scene, cam, time); }
    function frame(now) {
      raf = requestAnimationFrame(frame); const real = (now - last) / 1000; last = now; const dt = clamp(real, 0.001, 0.05); if (document.hidden) return; time += dt;
      if (move) { move.t += dt / move.dur; const f = ease(Math.min(1, move.t)), { a, b } = move; cam.position.set(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, a.z + (b.z - a.z) * f); cam.rotation.set(a.pitch + (b.pitch - a.pitch) * f, a.yaw + wrap(b.yaw - a.yaw) * f, 0); if (move.t >= 1) { const d = move.done; move = null; d && d(); } }
      else if (mode === 'title') { cam.position.set(Math.sin(time * 0.11) * 1.9, 1.95, 6.9 + Math.cos(time * 0.09) * 1.1); look.set(Math.sin(time * 0.083 + 1) * 1.7, 2.55, -6); cam.lookAt(look); }
      else if (mode === 'walk' && !paused) { walk(dt); findTarget(); }
      look.copy(cam.position); hall.tick.forEach((f) => f(time, dt, mode === 'walk' ? P : { x: 99, z: 99 })); for (const m of machines) m.update(time, dt, target?.m === m, look);
      demos(dt); if (mode === 'walk') { blipT -= dt; if (blipT < 0) { blipT = 0.8 + Math.random() * 1.8; const m = machines[Math.floor(Math.random() * machines.length)]; sound.fx('blips', clamp(1.6 / (1 + m.at.distanceTo(cam.position)), 0, 0.6)); } }
      if (Math.abs(P.z - 9.5) < 6 && Math.floor(time * 8) !== Math.floor((time - dt) * 8)) { for (let i = 0; i < 9; i++) bars[i] = sound.song.ch ? 0.15 + Math.abs(Math.sin(time * (3 + i * 0.7) + i * 1.7)) * 0.8 : 0.04; hall.jukebox.redraw(sound.song.name, bars); }
      draw();
      // drop the resolution if this computer can't keep up
      if (real < 0.5) { slow += real; slowT++; if (slowT >= 50) { if (slow / slowT > 1 / 42 && q < steps.length - 1 && !api.fixed) { q++; size(); } slow = slowT = 0; } }
    }
    const run = () => { if (raf) return; last = performance.now(); raf = requestAnimationFrame(frame); }, halt = () => { cancelAnimationFrame(raf); raf = 0; };

    const api = {
      machines, scene, cam, renderer, P, fixed: false,
      get mode() { return mode; }, get locked() { return locked(); }, justUnlocked: () => performance.now() - lockedAt < 350,
      title() { mode = 'title'; paused = false; move = null; unlock(); sound.stop(); run(); },
      // walk in from the title screen
      enter(song) { P.x = START.x; P.z = START.z; P.yaw = START.yaw; P.pitch = START.pitch; P.vx = P.vz = 0; P.y = EYE; if (song != null) { sound.setSong(song); hall.jukebox.redraw(sound.song.name); } mode = 'walk'; paused = false; target = null; sound.play(); glide({ x: P.x, y: EYE, z: P.z, yaw: P.yaw, pitch: P.pitch }, 1.3); run(); lock(); },
      // step back from a machine after playing it
      leave(id, song) { const m = machines.find((x) => x.id === id); mode = 'walk'; paused = false; target = null; if (song != null && sound.index !== song) sound.setSong(song); if (m) { Object.assign(P, { x: m.spot.x, z: m.spot.z, yaw: m.spot.yaw, pitch: m.spot.pitch, vx: 0, vz: 0, y: EYE }); collide(); setPose(facing(m)); glide({ x: P.x, y: EYE, z: P.z, yaw: P.yaw, pitch: P.pitch }, 0.95); } sound.play(); run(); lock(); },
      pause(on) { paused = on; keys.clear(); stick = null; hooks.onStick?.(null); sound.level(on ? 0.35 : 1); if (on) unlock(); else lock(); },
      lock, interact, stop() { mode = 'off'; unlock(); keys.clear(); sound.stop(); halt(); },
      refresh(i) { i.games.forEach((g) => { const m = machines.find((x) => x.id === g.id); if (m) m.game = g; }); hall.board.redraw(i.games); },
      volume: () => sound.level(paused ? 0.35 : 1), goto(x, z, yaw, pitch = 0) { Object.assign(P, { x, z, yaw, pitch, vx: 0, vz: 0 }); }, draw, HALL, PLACES, BAYS, solids, targets, keys, step(dt) { walk(dt); findTarget(); return target?.id; }, tickAll(t, dt) { hall.tick.forEach((f) => f(t, dt, P)); machines.forEach((m) => { m.update(t, dt, false, cam.position); const g = m.screen.tex.g; m.def.attract(g, g.canvas.width, g.canvas.height, t); m.screen.tex.needsUpdate = true; }); },
    };
    size(); ro.observe(host); setPose({ x: 0, y: 1.95, z: 7.6, yaw: 0, pitch: 0.05 }); hall.tick.forEach((f) => f(0, 0.016, { x: 99, z: 99 })); draw(); // compile everything before it is shown
    return api;
  }

  window.ARCADE = {
    create,
    supported() { try { const c = document.createElement('canvas'); return !!(window.WebGL2RenderingContext && c.getContext('webgl2')); } catch { return false; } },
  };
})();
