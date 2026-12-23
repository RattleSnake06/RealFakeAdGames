/* =====================================================================
   THE ARCADE — toolkit shared by the hall and its machines (three.js).
   Materials, mesh helpers, canvas/SVG textures, neon, 3D stick figures,
   static-mesh baking and the bloom pass. No image files: all art is drawn.
   ===================================================================== */
(() => {
  'use strict';
  const T = window.THREE;
  const INK = 0x2a1650;
  const K = (window.ARCADE_KIT = { INK, pending: [] });

  // ---------------------------------------------------------------- small maths
  K.rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  K.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  K.V = (x, y, z) => new T.Vector3(x, y, z);

  // ---------------------------------------------------------------- materials (cached, so baking can merge by material)
  const mats = new Map();
  const cached = (key, make) => { if (!mats.has(key)) mats.set(key, make()); return mats.get(key); };
  K.std = (color, o = {}) => cached('s' + color + JSON.stringify(o), () => new T.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0, envMapIntensity: 0.7, ...o }));
  // light-emitting plastic / tubes: values above 1 feed the bloom
  K.glow = (color, k = 2) => cached('g' + color + k, () => { const c = new T.Color(color); c.multiplyScalar(k); return new T.MeshBasicMaterial({ color: c }); });
  K.texMat = (map, o = {}) => new T.MeshStandardMaterial({ map, roughness: 0.5, metalness: 0, envMapIntensity: 0.6, ...o });
  // a lit panel: shows its texture as light
  K.lit = (map, k = 1, o = {}) => new T.MeshBasicMaterial({ map, color: new T.Color(k, k, k), ...o });

  // ---------------------------------------------------------------- meshes
  const BOX = new T.BoxGeometry(1, 1, 1), BALL = new T.SphereGeometry(1, 20, 14), JOINT = new T.SphereGeometry(1, 10, 8);
  const cylCache = {};
  const cylGeo = (rt, rb, n) => (cylCache[`${rt}|${rb}|${n}`] ||= new T.CylinderGeometry(rt, rb, 1, n));
  const put = (m, p, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { m.position.set(x, y, z); m.rotation.set(rx, ry, rz); p && p.add(m); return m; };
  K.put = put;
  K.box = (p, mat, w, h, d, x, y, z, rx, ry, rz) => { const m = new T.Mesh(BOX, mat); m.scale.set(w, h, d); return put(m, p, x, y, z, rx, ry, rz); };
  K.ball = (p, mat, r, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = new T.Mesh(BALL, mat); m.scale.set(r * sx, r * sy, r * sz); return put(m, p, x, y, z); };
  K.cyl = (p, mat, rt, rb, h, x, y, z, rx, ry, rz, n = 20) => { const m = new T.Mesh(cylGeo(rt, rb, n), mat); m.scale.y = h; return put(m, p, x, y, z, rx, ry, rz); };
  K.cone = (p, mat, r, h, x, y, z, rx, ry, rz, n = 16) => K.cyl(p, mat, 0, r, h, x, y, z, rx, ry, rz, n);
  K.torus = (p, mat, r, t, x, y, z, rx, ry, rz, arc = Math.PI * 2, n = 40) => put(new T.Mesh(new T.TorusGeometry(r, t, 8, n, arc), mat), p, x, y, z, rx, ry, rz);
  K.plane = (p, mat, w, h, x, y, z, rx, ry, rz) => put(new T.Mesh(new T.PlaneGeometry(w, h), mat), p, x, y, z, rx, ry, rz);
  K.tube = (p, mat, pts, r, closed = false, seg = 0) => { const c = new T.CatmullRomCurve3(pts, closed, 'centripetal'); const m = new T.Mesh(new T.TubeGeometry(c, seg || pts.length * 5, r, 8, closed), mat); p && p.add(m); return m; };
  // straight rods through points, with round joints
  const UP = new T.Vector3(0, 1, 0);
  K.rods = (p, mat, pts, r) => {
    pts.forEach((a, i) => {
      const j = new T.Mesh(JOINT, mat); j.scale.setScalar(r); j.position.copy(a); p.add(j);
      if (!i) return;
      const d = new T.Vector3().subVectors(a, pts[i - 1]), len = d.length();
      const c = new T.Mesh(cylGeo(1, 1, 10), mat); c.scale.set(r, len, r); c.position.copy(pts[i - 1]).addScaledVector(d, 0.5);
      c.quaternion.setFromUnitVectors(UP, d.normalize()); p.add(c);
    });
  };
  // a 2D outline (array of [x,y]) with rounded corners -> THREE.Shape
  K.shape = (pts, r = 0) => {
    const s = new T.Shape(), n = pts.length;
    pts.forEach((p, i) => {
      const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], rr = p[2] ?? r;
      const da = Math.hypot(a[0] - p[0], a[1] - p[1]), db = Math.hypot(b[0] - p[0], b[1] - p[1]), k = Math.min(rr, da / 2, db / 2);
      const p1 = [p[0] + ((a[0] - p[0]) / da) * k, p[1] + ((a[1] - p[1]) / da) * k], p2 = [p[0] + ((b[0] - p[0]) / db) * k, p[1] + ((b[1] - p[1]) / db) * k];
      i ? s.lineTo(p1[0], p1[1]) : s.moveTo(p1[0], p1[1]);
      if (k) s.quadraticCurveTo(p[0], p[1], p2[0], p2[1]);
    });
    s.closePath();
    return s;
  };
  K.rrect = (w, h, r, x = 0, y = 0) => K.shape([[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]], r);
  K.extrude = (p, mat, shape, depth, x, y, z, rx, ry, rz, bevel = 0) => {
    const g = new T.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 10 });
    return put(new T.Mesh(g, mat), p, x, y, z, rx, ry, rz);
  };
  // stretch a geometry's UVs over its own x/y bounding box, so one picture covers the whole face
  K.fitUV = (geo) => {
    geo.computeBoundingBox(); const b = geo.boundingBox, pos = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) - b.min.x) / (b.max.x - b.min.x), (pos.getY(i) - b.min.y) / (b.max.y - b.min.y));
    return geo;
  };
  // lumpy low-poly boulder
  K.rock = (p, mat, seed, sx, sy, sz, x, y, z, ry = 0, amp = 0.22) => {
    const g = new T.IcosahedronGeometry(1, 2), a = g.attributes.position, v = new T.Vector3();
    for (let i = 0; i < a.count; i++) {
      v.fromBufferAttribute(a, i);
      const n = Math.sin(v.x * 3.1 + seed) * Math.cos(v.y * 2.7 + seed * 1.7) + Math.sin(v.z * 3.7 - seed * 0.6) * 0.7 + Math.sin((v.x + v.y * 1.3 - v.z) * 6 + seed) * 0.35;
      v.multiplyScalar(1 + n * amp); a.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals(); // non-indexed, so this gives flat facets
    const m = new T.Mesh(g, mat); m.scale.set(sx, sy, sz); return put(m, p, x, y, z, 0, ry, 0);
  };

  // Merge every still mesh under `root` into one mesh per material. Subtrees marked userData.live keep moving.
  // Moving groups are merged too, each within itself, so an animated prop costs one draw per material.
  K.bake = (root) => {
    const moving = []; root.traverse((o) => { if (o !== root && o.userData.live && o.type === 'Group') moving.push(o); });
    mergeStill(root); moving.forEach((o) => mergeStill(o));
    return root;
  };
  const mergeStill = (root) => {
    root.updateMatrixWorld(true);
    const inv = new T.Matrix4().copy(root.matrixWorld).invert(), groups = new Map(), used = [];
    (function walk(o) {
      if (o.userData.live && o !== root) return;
      if (o.isMesh && !o.isInstancedMesh && !o.material.transparent && !o.userData.keep) {
        if (!groups.has(o.material)) groups.set(o.material, []);
        groups.get(o.material).push(o); used.push(o);
      }
      o.children.forEach(walk);
    })(root);
    const v = new T.Vector3(), nm = new T.Matrix3(), m4 = new T.Matrix4();
    for (const [mat, list] of groups) {
      let nv = 0, ni = 0;
      for (const o of list) { nv += o.geometry.attributes.position.count; ni += o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count; }
      const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = new Uint32Array(ni);
      let vo = 0, io = 0;
      for (const o of list) {
        const g = o.geometry, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
        m4.multiplyMatrices(inv, o.matrixWorld); nm.getNormalMatrix(m4);
        const flip = m4.determinant() < 0;
        for (let i = 0; i < p.count; i++) {
          v.fromBufferAttribute(p, i).applyMatrix4(m4); pos.set([v.x, v.y, v.z], (vo + i) * 3);
          v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); nor.set([v.x, v.y, v.z], (vo + i) * 3);
          if (u) { uv[(vo + i) * 2] = u.getX(i); uv[(vo + i) * 2 + 1] = u.getY(i); }
        }
        const cnt = g.index ? g.index.count : p.count;
        for (let i = 0; i < cnt; i++) idx[io + i] = vo + (g.index ? g.index.getX(i) : i);
        if (flip) for (let i = 0; i < cnt; i += 3) { const t = idx[io + i]; idx[io + i] = idx[io + i + 1]; idx[io + i + 1] = t; }
        vo += p.count; io += cnt;
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2));
      g.setIndex(new T.BufferAttribute(idx, 1));
      root.add(new T.Mesh(g, mat));
    }
    used.forEach((o) => o.parent.remove(o));
  };

  // ---------------------------------------------------------------- canvas textures
  K.canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  K.tex = (w, h, draw, repeat) => {
    const c = K.canvas(w, h), g = c.getContext('2d');
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    if (repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
    t.g = g;
    t.redraw = (...a) => { const r = draw(g, w, h, ...a); t.needsUpdate = true; return r; };
    const r = t.redraw();
    if (r && r.then) K.pending.push(r.then(() => { t.needsUpdate = true; }).catch((e) => console.error(e)));
    return t;
  };
  // SVG markup -> image that can be drawn into a canvas
  K.img = (inner, vb = '0 0 100 100', w = 256, h = 256) => {
    const src = /^\s*<svg/.test(inner)
      ? inner.trim().replace(/^<svg/, `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"`)
      : `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${vb}">${inner}</svg>`;
    const p = new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('art did not load')); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(src); });
    K.pending.push(p.catch(() => {}));
    return p;
  };
  K.DISPLAY = "'Lilita One', 'Arial Rounded MT Bold', 'Arial Black', sans-serif";
  K.NEON = "'Tilt Neon', 'Lilita One', 'Arial Rounded MT Bold', sans-serif";
  K.PIXEL = "'Press Start 2P', 'Courier New', monospace";
  // chunky outlined lettering
  K.text = (g, s, x, y, size, o = {}) => {
    g.save();
    g.font = `${o.weight || ''} ${size}px ${o.font || K.DISPLAY}`; g.textAlign = o.align || 'center'; g.textBaseline = o.base || 'middle'; g.lineJoin = 'round';
    if (o.max) { const w = g.measureText(s).width; if (w > o.max) g.font = g.font.replace(/[\d.]+px/, `${(size * o.max) / w}px`); }
    g.translate(x, y); if (o.rot) g.rotate(o.rot);
    if (o.drop) { g.fillStyle = g.strokeStyle = o.stroke || '#2a1650'; g.lineWidth = o.lw || size * 0.2; g.strokeText(s, 0, o.drop); g.fillText(s, 0, o.drop); }
    if (o.rim) { g.strokeStyle = o.rim; g.lineWidth = (o.lw || size * 0.2) + size * 0.14; g.strokeText(s, 0, 0); }
    if (o.stroke !== null) { g.strokeStyle = o.stroke || '#2a1650'; g.lineWidth = o.lw || size * 0.2; g.strokeText(s, 0, 0); }
    g.fillStyle = o.fill || '#fff'; g.fillText(s, 0, 0);
    g.restore();
  };
  // neon strokes: a wide halo, the coloured tube and a hot white core
  K.neonStroke = (g, color, lw, path) => {
    g.save(); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = color;
    g.shadowColor = color; g.shadowBlur = lw * 4; g.globalAlpha = 0.55; g.lineWidth = lw * 1.5; path(g);
    g.shadowBlur = lw * 1.5; g.globalAlpha = 1; g.lineWidth = lw; path(g);
    g.shadowBlur = 0; g.strokeStyle = '#fff'; g.globalAlpha = 0.85; g.lineWidth = lw * 0.34; path(g);
    g.restore();
  };
  K.neonText = (g, s, x, y, size, color, o = {}) => {
    g.font = `${size}px ${o.font || K.DISPLAY}`; g.textAlign = o.align || 'center'; g.textBaseline = 'middle';
    if (o.max) { const w = g.measureText(s).width; if (w > o.max) g.font = g.font.replace(/[\d.]+px/, `${(size * o.max) / w}px`); }
    K.neonStroke(g, color, o.lw || size * 0.07, () => g.strokeText(s, x, y));
  };
  // a sign floating just off a wall: black is invisible, light adds up
  K.sign = (p, w, h, res, draw, k = 1.5, x, y, z, rx, ry, rz) => {
    const tex = K.tex(Math.round(w * res), Math.round(h * res), draw);
    const m = K.plane(p, new T.MeshBasicMaterial({ map: tex, color: new T.Color(k, k, k), transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false }), w, h, x, y, z, rx, ry, rz);
    m.userData.live = true; m.userData.k = k; return m;
  };
  // soft pools of coloured light painted on floors and walls (cheaper than real lights)
  const poolTex = K.tex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.45)'); r.addColorStop(0.7, 'rgba(255,255,255,.1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
  K.pool = (p, color, k, w, h, x, y, z, rx = -Math.PI / 2, ry = 0, rz = 0) => {
    const m = K.plane(p, new T.MeshBasicMaterial({ map: poolTex, color: new T.Color(color).multiplyScalar(k), transparent: true, blending: T.AdditiveBlending, depthWrite: false }), w, h, x, y, z, rx, ry, rz);
    m.renderOrder = 1; return m;
  };
  const sheenTex = K.tex(128, 96, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); const r = g.createLinearGradient(0, 0, w, h); r.addColorStop(0, '#4a5a8a'); r.addColorStop(0.28, '#141a30'); r.addColorStop(0.3, '#000'); r.addColorStop(0.42, '#000'); r.addColorStop(0.43, '#10152a'); r.addColorStop(0.5, '#0a0e1c'); r.addColorStop(0.51, '#000'); g.fillStyle = r; g.fillRect(0, 0, w, h); });
  K.sheen = (p, w, h, z = 0.012) => { const m = K.plane(p, new T.MeshBasicMaterial({ map: sheenTex, transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0.55 }), w, h, 0, 0, z); m.renderOrder = 2; return m; };
  K.shade = (p, a, w, h, x, y, z) => { const m = K.plane(p, new T.MeshBasicMaterial({ map: poolTex, color: 0x000000, transparent: true, opacity: a, depthWrite: false }), w, h, x, y, z, -Math.PI / 2); m.renderOrder = 0; return m; };

  // ---------------------------------------------------------------- 3D stick figure (feet at 0,0,0, about 1.3 tall, faces +z)
  // Limbs are pale so the cast reads in a dark room, like UV paint under black light.
  const P3 = {
    stand: { arms: [[-0.16, 0.62, 0.02], [-0.2, 0.42, 0.06]], legs: [[-0.07, 0.24, 0.02], [-0.11, 0.02, 0.04]] },
    scared: { armL: [[-0.24, 0.86, 0.05], [-0.26, 1.08, 0.08]], armR: [[0.24, 0.86, 0.05], [0.26, 1.08, 0.08]], legs: [[-0.15, 0.24, 0.03], [-0.18, 0.02, 0]] },
    hug: { armL: [[-0.18, 0.66, 0.1], [0.06, 0.64, 0.18]], armR: [[0.18, 0.68, 0.1], [-0.06, 0.72, 0.18]], legs: [[-0.05, 0.24, 0.04], [-0.1, 0.02, 0.02]] },
    hero: { armL: [[-0.17, 0.62, -0.02], [-0.22, 0.46, -0.06]], armR: [[0.17, 0.74, 0.12], [0.22, 0.86, 0.26]], legL: [[-0.12, 0.24, 0.14], [-0.16, 0.02, 0.1]], legR: [[0.1, 0.24, -0.08], [0.16, 0.02, -0.16]] },
    cheer: { armL: [[-0.18, 0.92, 0.02], [-0.26, 1.16, 0.04]], armR: [[0.18, 0.92, 0.02], [0.26, 1.16, 0.04]], legs: [[-0.07, 0.24, 0.02], [-0.11, 0.02, 0.02]] },
  };
  K.stick = (o = {}) => {
    const f = new T.Group(), V = K.V, pose = P3[o.pose || 'stand'];
    const skin = K.std(0xf6f2ff, { emissive: 0xcfc4ff, emissiveIntensity: 0.35, roughness: 0.5 }), ink = K.std(INK, { roughness: 0.6 });
    const M = (a) => a.map((p, i) => V(p[0], p[1], p[2]));
    const mir = (a) => a.map((p) => [-p[0], p[1], p[2]]);
    const neck = V(0, 0.84, 0), hip = V(0, 0.46, 0), sh = V(0, 0.79, 0);
    K.rods(f, skin, [hip, neck], 0.032);
    const aL = pose.armL || pose.arms, aR = pose.armR || mir(pose.arms), lL = pose.legL || pose.legs, lR = pose.legR || mir(pose.legs);
    K.rods(f, skin, [sh, ...M(aL)], 0.028); K.rods(f, skin, [sh, ...M(aR)], 0.028);
    K.rods(f, skin, [hip, ...M(lL)], 0.03); K.rods(f, skin, [hip, ...M(lR)], 0.03);
    const head = new T.Group(); head.position.set(0, 0.99, 0); f.add(head); f.userData.head = head;
    K.ball(head, skin, 0.15, 0, 0, 0);
    // face
    const scared = o.mood === 'scared' || o.mood === 'cold';
    for (const s of [-1, 1]) {
      K.ball(head, ink, scared ? 0.026 : 0.022, s * 0.055, 0.015, 0.142);
      K.box(head, ink, 0.05, 0.013, 0.01, s * 0.056, 0.066, 0.138, 0, 0, s * (scared ? -0.4 : o.mood === 'brave' ? 0.35 : 0));
    }
    if (scared) K.ball(head, ink, 0.03, 0, -0.06, 0.135, 0.9, 1.15, 0.5);
    else K.torus(head, ink, 0.045, 0.009, 0, -0.035, 0.143, 0, 0, Math.PI, Math.PI, 12);
    // clothes
    if (o.dress) K.cyl(f, K.std(o.dress), 0.06, 0.19, 0.42, 0, 0.6, 0);
    if (o.scarf) { K.torus(f, K.std(o.scarf), 0.06, 0.03, 0, 0.84, 0, Math.PI / 2); K.box(f, K.std(o.scarf), 0.06, 0.2, 0.025, 0.05, 0.74, 0.06, 0.15); }
    if (o.pack) { K.box(f, K.std(o.pack), 0.22, 0.28, 0.13, 0, 0.68, -0.11); K.box(f, K.std(o.pack), 0.16, 0.11, 0.05, 0, 0.62, -0.19); }
    if (o.cape) {
      const s = K.shape([[-0.07, 0], [0.07, 0], [0.24, -0.62], [-0.24, -0.62]], 0.03);
      K.extrude(f, K.std(o.cape, { side: T.DoubleSide }), s, 0.02, 0, 0.84, -0.06, 0.22);
    }
    if (o.hair) { const m = K.std(o.hair); K.ball(head, m, 0.158, 0, 0.03, -0.022, 1, 0.98, 0.94); K.ball(head, m, 0.075, 0, 0.05, -0.18); K.cone(head, m, 0.07, 0.3, 0, -0.09, -0.21, Math.PI - 0.12); }
    if (o.bow) for (const s of [-1, 1]) K.cone(head, K.std(o.bow), 0.05, 0.09, s * 0.05 + 0.06, 0.16, 0.02, 0, 0, s * Math.PI / 2);
    // hats
    if (o.hat === 'cap') { const m = K.std(o.hatColor || 0x2f7de0); K.put(new T.Mesh(new T.SphereGeometry(0.165, 20, 10, 0, 7, 0, Math.PI / 2), m), head, 0, 0.03, 0); K.cyl(head, m, 0.13, 0.13, 0.018, 0, 0.04, 0.12); }
    if (o.hat === 'crown') { const m = K.std(0xffd23c, { metalness: 0.6, roughness: 0.3 }); K.cyl(head, m, 0.11, 0.105, 0.07, 0, 0.16, 0); for (let i = 0; i < 6; i++) K.cone(head, m, 0.035, 0.08, Math.sin(i * 1.047) * 0.09, 0.23, Math.cos(i * 1.047) * 0.09); }
    if (o.hat === 'hard') { const m = K.std(0xff9a1c, { roughness: 0.35 }); K.put(new T.Mesh(new T.SphereGeometry(0.165, 20, 10, 0, 7, 0, Math.PI / 2), m), head, 0, 0.03, 0); K.cyl(head, m, 0.21, 0.21, 0.02, 0, 0.035, 0); }
    if (o.sword) {
      const h = M(aR).pop(), s = new T.Group(); s.position.copy(h); s.rotation.set(0.5, 0, -0.35); f.add(s);
      K.box(s, K.std(0xe6f3ff, { metalness: 0.8, roughness: 0.2, emissive: 0x9fd8ff, emissiveIntensity: 0.5 }), 0.05, 0.56, 0.016, 0, 0.36, 0); K.box(s, K.std(0xffc21c, { metalness: 0.5 }), 0.2, 0.04, 0.05, 0, 0.07, 0); K.cyl(s, K.std(0x8a4a20), 0.018, 0.018, 0.14, 0, 0, 0);
    }
    f.scale.setScalar(o.s || 1);
    return f;
  };

  // ---------------------------------------------------------------- post: bloom, tone mapping, vignette
  const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
  class Post {
    constructor(renderer) {
      this.r = renderer; this.scene = new T.Scene(); this.cam = new T.Camera();
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
      this.quad = new T.Mesh(g); this.quad.frustumCulled = false; this.scene.add(this.quad);
      const mk = (fs, uniforms, o = {}) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 vUv; ' + fs, uniforms, depthTest: false, depthWrite: false, ...o });
      this.pre = mk(`uniform sampler2D t; uniform vec2 px;
        vec3 f(vec2 o){ vec3 c = min(texture2D(t, vUv + o * px).rgb, vec3(14.)); float l = max(c.r, max(c.g, c.b)); return c * smoothstep(.85, 1.7, l); }
        void main(){ gl_FragColor = vec4((f(vec2(-1.,-1.)) + f(vec2(1.,-1.)) + f(vec2(-1.,1.)) + f(vec2(1.,1.))) * .25, 1.); }`, { t: { value: null }, px: { value: new T.Vector2() } });
      this.down = mk(`uniform sampler2D t; uniform vec2 px;
        void main(){ vec3 c = texture2D(t, vUv).rgb * 4.; for (int i = 0; i < 4; i++) { vec2 o = vec2(i < 2 ? -1. : 1., i == 0 || i == 2 ? -1. : 1.); c += texture2D(t, vUv + o * px).rgb; } gl_FragColor = vec4(c / 8., 1.); }`, { t: { value: null }, px: { value: new T.Vector2() } });
      this.up = mk(`uniform sampler2D t; uniform vec2 px;
        void main(){ vec3 c = vec3(0.);
          c += texture2D(t, vUv + px * vec2(-2., 0.)).rgb + texture2D(t, vUv + px * vec2(2., 0.)).rgb + texture2D(t, vUv + px * vec2(0., 2.)).rgb + texture2D(t, vUv + px * vec2(0., -2.)).rgb;
          c += 2. * (texture2D(t, vUv + px * vec2(-1., 1.)).rgb + texture2D(t, vUv + px).rgb + texture2D(t, vUv - px).rgb + texture2D(t, vUv + px * vec2(1., -1.)).rgb);
          gl_FragColor = vec4(c / 12. * .92, 1.); }`, { t: { value: null }, px: { value: new T.Vector2() } }, { blending: T.AdditiveBlending, transparent: true });
      this.fin = mk(`uniform sampler2D t, b; uniform float k, time, fade; uniform vec2 res;
        float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + time) * 43758.5453); }
        void main(){ vec2 q = vUv - .5; float d = dot(q, q);
          vec3 c = vec3(texture2D(t, vUv + q * d * .006).r, texture2D(t, vUv).g, texture2D(t, vUv - q * d * .006).b);
          c += texture2D(b, vUv).rgb * k; c *= 1. - d * .85; c *= fade;
          gl_FragColor = vec4(c, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor.rgb += (h(vUv * res) - .5) * .018; }`, { t: { value: null }, b: { value: null }, k: { value: 0.32 }, time: { value: 0 }, fade: { value: 1 }, res: { value: new T.Vector2() } });
      this.mips = [];
    }
    setSize(w, h, samples = 4) {
      this.free();
      const o = { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false };
      this.main = new T.WebGLRenderTarget(w, h, { ...o, depthBuffer: true, samples });
      this.fin.uniforms.res.value.set(w, h);
      let mw = w, mh = h;
      for (let i = 0; i < 6; i++) { mw = Math.max(2, mw >> 1); mh = Math.max(2, mh >> 1); this.mips.push(new T.WebGLRenderTarget(mw, mh, o)); }
    }
    pass(mat, src, dst) {
      this.quad.material = mat; mat.uniforms.t.value = src.texture;
      if (mat.uniforms.px) mat.uniforms.px.value.set(1 / src.width, 1 / src.height);
      this.r.setRenderTarget(dst); this.r.render(this.scene, this.cam);
    }
    render(scene, cam, time) {
      const r = this.r, m = this.mips;
      r.autoClear = true; r.setRenderTarget(this.main); r.render(scene, cam);
      r.autoClear = false;
      this.pass(this.pre, this.main, m[0]);
      for (let i = 1; i < m.length; i++) this.pass(this.down, m[i - 1], m[i]);
      for (let i = m.length - 1; i > 0; i--) this.pass(this.up, m[i], m[i - 1]);
      this.fin.uniforms.b.value = m[0].texture; this.fin.uniforms.time.value = time % 10;
      this.pass(this.fin, this.main, null);
      r.autoClear = true;
    }
    free() { this.main?.dispose(); this.mips.forEach((x) => x.dispose()); this.mips = []; }
  }
  K.Post = Post;
})();
