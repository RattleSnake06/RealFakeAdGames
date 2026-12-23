/* =====================================================================
   SNACK BANDIT — an original maze chase. A raccoon burglar cleans out five
   dark kitchens: eat every crumb, dodge the robot vacuums, reach the fridge.
   Registers window.GAME_MODULES.bandit = { create(stage, api) }.
   ===================================================================== */
(() => {
  'use strict';
  const GW = 19, GH = 13, TOP = 0.75, TAU = Math.PI * 2;
  const DIRS = { L: [-1, 0], R: [1, 0], U: [0, -1], D: [0, 1] }, OPP = { L: 'R', R: 'L', U: 'D', D: 'U' };
  // each room: name, floor pair, counter top / front / trim, vacuums, seed, bonus snack
  const ROOMS = [
    { name: 'THE KITCHEN', floor: ['#25306e', '#2d3a80'], top: '#ffd9a8', face: '#b5753f', line: '#6b3c2a', bots: 2, seed: 11, snack: 'pizza' },
    { name: 'THE PANTRY', floor: ['#4a2a5e', '#573470'], top: '#9fe0c0', face: '#3f9a7a', line: '#1f5a4a', bots: 3, seed: 24, snack: 'cheese' },
    { name: 'THE DINER', floor: ['#5e1f3a', '#702846'], top: '#d9e6ff', face: '#7a94d8', line: '#3d4f96', bots: 3, seed: 37, snack: 'icecream' },
    { name: 'THE BAKERY', floor: ['#1f4f5e', '#275f70'], top: '#ffc2d8', face: '#e0709a', line: '#96305c', bots: 4, seed: 90, snack: 'cake' },
    { name: 'THE GRAND BUFFET', floor: ['#3a2f14', '#4a3d1c'], top: '#fff0b8', face: '#d9a02a', line: '#7a5210', bots: 4, seed: 73, snack: 'honey' },
  ];
  const SHELLS = ['#e9ecf6', '#ffd23c', '#8dffb0', '#c9a4ff'];
  const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  // A mirrored maze with no dead ends: carve one half, reflect it, then open every cul-de-sac.
  function buildMaze(seed) {
    const R = rng(seed), g = [...Array(GH)].map(() => Array(GW).fill(1)), M = GW - 1;
    const open = (x, y) => { g[y][x] = 0; g[y][M - x] = 0; };
    const seen = new Set(), stack = [[9, 7]]; seen.add('9,7'); open(9, 7);
    while (stack.length) { const [x, y] = stack[stack.length - 1], n = Object.values(DIRS).map(([dx, dy]) => [x + dx * 2, y + dy * 2, x + dx, y + dy]).filter(([a, b]) => a >= 1 && a <= 9 && b >= 1 && b < GH - 1 && !seen.has(a + ',' + b)); if (!n.length) { stack.pop(); continue; } const [a, b, mx, my] = n[Math.floor(R() * n.length)]; seen.add(a + ',' + b); open(mx, my); open(a, b); stack.push([a, b]); }
    const walls = (x, y) => Object.values(DIRS).filter(([dx, dy]) => g[y + dy][x + dx] === 1);
    for (let y = 1; y < GH; y += 2) for (let x = 1; x <= 9; x += 2) while (walls(x, y).length >= 3) { const c = walls(x, y).filter(([dx, dy]) => x + dx > 0 && x + dx <= 9 && y + dy > 0 && y + dy < GH - 1); if (!c.length) break; const [dx, dy] = c[Math.floor(R() * c.length)]; open(x + dx, y + dy); }
    // a few extra openings so the bots can always be outrun, then the cat flaps at each side
    for (let i = 0, k = 0; k < 5 && i < 200; i++) { const x = 1 + Math.floor(R() * 9), y = 1 + Math.floor(R() * (GH - 2)); if (g[y][x] === 1 && (x + y) % 2 === 1 && ((g[y][x - 1] === 0 && g[y][x + 1] === 0) || (g[y - 1][x] === 0 && g[y + 1][x] === 0))) { open(x, y); k++; } }
    g[5][0] = 0; g[5][M] = 0;
    return g;
  }

  function create(stage, api) {
    const A = window.BANDIT_ART, ITEMS = window.PICK_ART.ITEMS, blip = api.blip, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    api.data.hi ||= 0; api.data.best ||= 0;
    stage.innerHTML = `<div class="bn"><div class="bn-hud"><span class="pill">SCORE <b data-k="score">0</b></span><span class="bn-room" data-k="room"></span><span class="pill">BEST <b data-k="hi">0</b></span></div>
      <div class="bn-board"><canvas></canvas><div class="bn-msg" aria-live="polite"></div></div>
      <div class="bn-foot"><span class="bn-lives" data-k="lives"></span><button class="btn btn-sm b-orange bn-dash" type="button">DASH</button></div></div>`;
    const el = (k) => stage.querySelector(`[data-k="${k}"]`), canvas = stage.querySelector('canvas'), g = canvas.getContext('2d'), board = stage.querySelector('.bn-board'), msg = stage.querySelector('.bn-msg'), dashBtn = stage.querySelector('.bn-dash');
    const cnv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }, base = cnv(1, 1), dark = cnv(1, 1);

    // ---- pictures
    const pics = {}, pic = (k, svg, vb, w, h) => { const i = new Image(); i.onload = () => { pics[k] = i; }; i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${vb}">${svg}</svg>`); };
    [0, 1].forEach((s) => { pic('rac' + s, A.raccoon({ step: s }), '-6 -14 246 184', 369, 276); pic('hot' + s, A.raccoon({ step: s, hot: true }), '-6 -14 246 184', 369, 276); pic('eek' + s, A.raccoon({ step: s, mood: 'dizzy' }), '-6 -14 246 184', 369, 276); });
    SHELLS.forEach((c, i) => { pic('bot' + i, A.vacuum({ color: c }), '0 0 124 90', 248, 180); pic('mad' + i, A.vacuum({ color: c, alert: true }), '0 0 124 90', 248, 180); }); pic('flat', A.vacuum({ out: true }), '0 -12 124 102', 248, 204); pic('chili', A.chili(), '0 0 100 100', 160, 160);
    [...new Set(ROOMS.map((r) => r.snack))].forEach((k) => pic('s-' + k, ITEMS[k].svg, '0 0 100 100', 160, 160));

    // ---- state
    let S = 32, dpr = 1, W = 0, H = 0, raf = 0, last = 0, running = true, time = 0;
    let lv = 0, score = 0, lives = 3, mode = 'ready', clock = 0, maze, crumbs, left, chilis, snack, bots, dist, pops = [], hot = 0, chain = 0, dash = 0, cool = 0, shake = 0, endless = false, room, total;
    const P = {}, fridge = { x: 9, y: 1 };
    const wrapX = (x) => (x + GW) % GW, isOpen = (x, y) => y >= 0 && y < GH && maze[y][wrapX(x)] === 0;
    const px = (e) => (e.dir ? e.x + DIRS[e.dir][0] * e.f : e.x), py = (e) => (e.dir ? e.y + DIRS[e.dir][1] * e.f : e.y);
    const flood = (tx, ty) => { const d = [...Array(GH)].map(() => Array(GW).fill(99)), q = [[tx, ty]]; d[ty][tx] = 0; for (let i = 0; i < q.length; i++) { const [x, y] = q[i]; for (const [dx, dy] of Object.values(DIRS)) { const a = wrapX(x + dx), b = y + dy; if (isOpen(a, b) && d[b][a] === 99) { d[b][a] = d[y][x] + 1; q.push([a, b]); } } } return d; };

    function loadRoom(n) {
      lv = n; room = ROOMS[n % ROOMS.length]; maze = buildMaze(room.seed + Math.floor(n / ROOMS.length) * 101);
      crumbs = maze.map((r, y) => r.map((c, x) => (c === 0 && !(x === 9 && (y === 7 || y === 1 || y === GH - 2)) && x > 0 && x < GW - 1 ? 1 : 0)));
      chilis = [[1, 1], [GW - 2, 1], [1, GH - 2], [GW - 2, GH - 2]].map(([x, y]) => ({ x, y, on: true })); chilis.forEach((c) => { crumbs[c.y][c.x] = 0; });
      total = left = crumbs.flat().reduce((a, b) => a + b, 0); snack = null; pops = []; paint(); place(); el('room').textContent = (n >= ROOMS.length ? 'NIGHT ' + (Math.floor(n / ROOMS.length) + 1) + ' · ' : '') + room.name; hud();
    }
    function place() {
      Object.assign(P, { x: 9, y: GH - 2, dir: null, next: null, f: 0, face: 1 }); hot = dash = cool = chain = 0; const n = Math.min(4, room.bots + Math.floor(lv / ROOMS.length));
      bots = [...Array(n)].map((_, i) => ({ x: 9, y: 7, dir: null, f: 0, i, wait: 0.6 + i * 2.2, seen: 0, out: 0, face: 1, r: rng(lv * 31 + i * 7 + Math.floor(Math.random() * 1e6)) })); dist = flood(P.x, P.y);
      mode = 'ready'; clock = 0; say(lv === 0 && score === 0 ? 'EAT EVERY CRUMB<small>then get to the fridge before the vacuums get you</small>' : 'READY?');
    }
    const say = (h) => { msg.innerHTML = h ? `<div>${h}</div>` : ''; };
    const hud = () => { el('score').textContent = score.toLocaleString(); if (score > api.data.hi) api.data.hi = score; el('hi').textContent = api.data.hi.toLocaleString(); el('lives').innerHTML = [...Array(Math.max(0, lives))].map(() => `<svg viewBox="-62 -64 124 110">${A.head()}</svg>`).join(''); };
    const add = (n, x, y, c = '#fff36b') => { score += n; if (x != null) pops.push({ s: '+' + n, x, y, t: 0, c }); hud(); };

    // ---- moving along the grid: a tile, a heading and how far it has got
    function advance(e, d, pick) {
      let guard = 0;
      while (d > 0 && guard++ < 8) { if (!e.dir || e.f === 0) { pick(e); if (!e.dir) return; } const s = Math.min(d, 1 - e.f); e.f += s; d -= s; if (e.f >= 0.9999) { e.x = wrapX(e.x + DIRS[e.dir][0]); e.y += DIRS[e.dir][1]; e.f = 0; e.arrive?.(); } }
    }
    const can = (e, k) => k && isOpen(e.x + DIRS[k][0], e.y + DIRS[k][1]);
    const steer = (e) => { if (can(e, e.next)) e.dir = e.next; else if (!can(e, e.dir)) e.dir = null; if (e.dir === 'L') e.face = -1; if (e.dir === 'R') e.face = 1; };
    P.arrive = () => {
      dist = flood(P.x, P.y);
      if (crumbs[P.y][P.x]) { crumbs[P.y][P.x] = 0; left--; add(10); blip(left % 2 ? 520 : 620, 0.05, 'triangle', 1.25, 0.8); if (left === 0) { say('FRIDGE OPEN!'); clock = 0; blip(660, 0.3, 'square', 1.8); } else if (!snack && (left === Math.floor(total * 0.6) || left === Math.floor(total * 0.25))) snack = { x: 9, y: 7, t: 9 }; }
      const c = chilis.find((q) => q.on && q.x === P.x && q.y === P.y); if (c) { c.on = false; hot = Math.max(4, 7.5 - lv * 0.4); chain = 0; add(50, P.x, P.y, '#ff9a3d'); blip(180, 0.5, 'sawtooth', 5); bots.forEach((b) => { b.seen = 0; }); }
      if (snack && snack.x === P.x && snack.y === P.y) { add(300 + lv * 100, P.x, P.y, '#7ff0cf'); snack = null; blip(880, 0.25, 'square', 1.6); }
      if (left === 0 && P.x === fridge.x && P.y === fridge.y) roomDone();
    };
    const sees = (b) => { const bx = Math.round(px(b)), by = Math.round(py(b)); if (bx !== P.x && by !== P.y) return false; const dx = Math.sign(P.x - bx), dy = Math.sign(P.y - by); let x = bx, y = by, n = 0; while ((x !== P.x || y !== P.y) && n++ < 9) { x += dx; y += dy; if (!isOpen(x, y)) return false; } return n < 9; };
    const think = (b) => {
      let o = Object.keys(DIRS).filter((k) => can(b, k) && !(b.y === 5 && (b.x + DIRS[k][0] < 0 || b.x + DIRS[k][0] >= GW))), fw = o.filter((k) => k !== OPP[b.dir]); if (fw.length) o = fw;
      const d = (k) => dist[b.y + DIRS[k][1]][wrapX(b.x + DIRS[k][0])]; if (hot > 0) o.sort((p, q) => d(q) - d(p)); else if (b.seen > 0 || b.r() < 0.18 + lv * 0.05) o.sort((p, q) => d(p) - d(q)); else o = [o[Math.floor(b.r() * o.length)]];
      b.dir = o[0] || null; if (b.dir === 'L') b.face = -1; if (b.dir === 'R') b.face = 1;
    };

    // ---- rules
    function roomDone() {
      mode = 'done'; clock = 0; const bonus = 500 + lives * 100; add(bonus, 9, 1, '#7ff0cf'); say(`ROOM CLEARED!<small>+${bonus}</small>`); [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => running && blip(f, 0.18, 'square', 1.02), i * 110)); api.addCoins(10);
      api.data.best = Math.max(api.data.best, lv + 1); api.setProgress(Math.min(ROOMS.length, api.data.best)); if (lv + 1 === ROOMS.length) api.clear(); api.save();
    }
    function caught(b) { mode = 'caught'; clock = 0; lives--; P.by = b; shake = calm || !api.settings.shake ? 0 : 0.4; blip(420, 0.7, 'sawtooth', 0.15, 1.2); hud(); api.save(); }
    function panel(title, body, btn) { mode = 'over'; say(''); msg.innerHTML = `<div class="bn-panel"><h3>${title}</h3><p>${body}</p><button class="btn b-green" type="button">${btn}</button></div>`; const b = msg.querySelector('button'); b.onclick = () => { blip(440, 0.09, 'square', 2); if (title[0] === 'Y') { endless = true; loadRoom(ROOMS.length); } else restart(); }; b.focus({ preventScroll: true }); }
    const restart = () => { score = 0; lives = 3; endless = false; loadRoom(0); };
    function update(dt) {
      time += dt; clock += dt; shake = Math.max(0, shake - dt); pops.forEach((p) => { p.t += dt; }); pops = pops.filter((p) => p.t < 1);
      if (mode === 'ready') { if (clock > (lv === 0 && score === 0 ? 2.4 : 1.2)) { mode = 'play'; clock = 0; say(''); blip(880, 0.12, 'square', 1.3); } return; }
      if (mode === 'caught') { if (clock > 1.5) { if (lives > 0) { place(); } else { const hi = score >= api.data.hi && score > 0; panel(hi ? 'NEW BEST!' : 'CAUGHT!', `You got away with <b>${score.toLocaleString()}</b> points and reached ${room.name.toLowerCase()}.`, 'TRY AGAIN'); } } return; }
      if (mode === 'done') { if (clock > 2.1) { if (lv + 1 === ROOMS.length && !endless) panel('YOU CLEANED THEM OUT!', `All five kitchens are empty. <b>${score.toLocaleString()}</b> points. The vacuums want revenge…`, 'NIGHT 2'); else loadRoom(lv + 1); } return; }
      if (mode !== 'play') return;
      if (left === 0 && clock > 1.2) say('');
      hot = Math.max(0, hot - dt); dash = Math.max(0, dash - dt); cool = Math.max(0, cool - dt); dashBtn.classList.toggle('wait', cool > 0); if (snack && (snack.t -= dt) < 0) snack = null;
      advance(P, 5.4 * (dash > 0 ? 1.9 : hot > 0 ? 1.12 : 1) * dt, steer); if (mode !== 'play') return;
      for (const b of bots) {
        if (b.out > 0) { b.out -= dt; if (b.out <= 0) blip(300, 0.12, 'square', 1.5, 0.5); continue; } if (b.wait > 0) { b.wait -= dt; continue; }
        if (hot <= 0 && sees(b)) { if (b.seen <= 0) blip(740, 0.09, 'square', 1.5, 0.6); b.seen = 3.4; } b.seen = Math.max(0, b.seen - dt);
        const v = hot > 0 ? 2.6 : b.seen > 0 ? Math.min(5.15, 4.35 + lv * 0.18) : 3.3 + lv * 0.2 + b.i * 0.12; advance(b, v * dt, think);
        const dx = Math.abs(px(b) - px(P)), dy = py(b) - py(P); if (Math.hypot(Math.min(dx, GW - dx), dy) < 0.62) { if (hot > 0) { chain++; b.out = 6; b.seen = 0; add(100 * 2 ** chain, px(b), py(b), '#ff9a3d'); blip(240, 0.25, 'square', 2.6); shake = calm || !api.settings.shake ? 0 : 0.15; } else { caught(b); return; } }
      }
    }

    // ---- drawing
    const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); };
    function paint() { // the room itself: checkered floor and kitchen counters with things on top
      if (!room) return; base.width = Math.round(W * dpr); base.height = Math.round(H * dpr); dark.width = Math.ceil(W / 2); dark.height = Math.ceil(H / 2); const c = base.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = room.line; c.fillRect(0, 0, W, S * 2); c.fillStyle = room.top; c.fillRect(0, S * 0.06, W, S * 2); c.translate(0, S * TOP); const R = rng(room.seed * 5), wall = (x, y) => x < 0 || y < 0 || x >= GW || y >= GH || maze[y][x] === 1;
      for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { c.fillStyle = room.floor[(x + y) % 2]; c.fillRect(x * S, y * S, S + 1, S + 1); }
      for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) if (!wall(x, y)) { c.fillStyle = 'rgba(8,4,30,.35)'; if (wall(x, y - 1)) c.fillRect(x * S, y * S, S, S * 0.2); if (wall(x - 1, y)) c.fillRect(x * S, y * S, S * 0.12, S); }
      const lip = S * 0.26, rad = S * 0.24;
      const block = (dy, inset, fill) => { c.fillStyle = fill; for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { if (!wall(x, y)) continue; const X = x * S, Y = y * S + dy, U = wall(x, y - 1), D = wall(x, y + 1), Lf = wall(x - 1, y), Rt = wall(x + 1, y), x0 = X + (Lf ? -0.6 : inset), x1 = X + S + (Rt ? 0.6 : -inset), y0 = Y + (U ? -0.6 : inset), y1 = Y + S + (D ? 0.6 : -inset), q = (a, b) => (a || b ? 0 : rad); c.beginPath(); if (c.roundRect) c.roundRect(x0, y0, x1 - x0, y1 - y0, [q(U, Lf), q(U, Rt), q(D, Rt), q(D, Lf)]); else c.rect(x0, y0, x1 - x0, y1 - y0); c.fill(); } };
      block(0, 0, room.line); block(0, S * 0.055, room.face); block(-lip, 0, room.line); block(-lip, S * 0.055, room.top);
      c.save(); c.globalAlpha = 0.28; c.fillStyle = '#fff'; for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) if (wall(x, y) && !wall(x, y - 1) && y > 0) c.fillRect(x * S + S * 0.12, y * S - lip + S * 0.1, S * 0.76, S * 0.06); c.restore();
      c.lineWidth = Math.max(1.5, S * 0.05); c.strokeStyle = '#2a1650';
      for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { if (!wall(x, y) || R() > 0.4 || (x === fridge.x && y === 0)) continue; const X = (x + 0.5) * S, Y = (y + 0.5) * S - lip, k = Math.floor(R() * 5), r = S * 0.24; const disc = (rr2, f) => { c.beginPath(); c.arc(X, Y, rr2, 0, TAU); c.fillStyle = f; c.fill(); c.stroke(); };
        if (k === 0) { disc(r, '#fff'); disc(r * 0.6, '#e4ecff'); } if (k === 1) { disc(r, '#4a4660'); disc(r * 0.55, '#ff7a3d'); } if (k === 2) { disc(r * 0.8, '#ff4f7b'); c.beginPath(); c.arc(X + r * 0.95, Y, r * 0.35, -1.3, 1.3); c.stroke(); disc(r * 0.5, '#6b3c2a'); } if (k === 3) { disc(r * 0.7, '#c77b3c'); for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(X + Math.cos(i * 1.257) * r * 0.6, Y + Math.sin(i * 1.257) * r * 0.6, r * 0.42, r * 0.22, i * 1.257, 0, TAU); c.fillStyle = '#3ccf6e'; c.fill(); c.stroke(); } } if (k === 4) { rr(c, X - r, Y - r * 0.7, r * 2, r * 1.4, 3); c.fillStyle = '#e0a868'; c.fill(); c.stroke(); c.beginPath(); c.moveTo(X - r * 0.5, Y); c.lineTo(X + r * 0.5, Y); c.stroke(); } }
      // charging dock and cat flaps
c.save(); c.translate(9.5 * S, 7.5 * S); c.fillStyle = '#15102c'; rr(c, -S * 0.46, -S * 0.46, S * 0.92, S * 0.92, S * 0.2); c.fill(); c.setLineDash([S * 0.14, S * 0.1]); c.strokeStyle = '#3df0ff'; c.stroke(); c.setLineDash([]); c.fillStyle = '#ffe14d'; c.beginPath(); [[0.08, -0.34], [-0.2, 0.06], [-0.02, 0.06], [-0.1, 0.36], [0.2, -0.08], [0.02, -0.08]].forEach(([a, b]) => c.lineTo(a * S, b * S)); c.fill(); c.restore();
      for (const x of [0, GW - 1]) { c.fillStyle = '#ff9a3d'; c.fillRect(x ? W - S * 0.16 : 0, 4.9 * S, S * 0.16, S * 1.2); }
    }
    const spr = (k, x, y, w, h, flip = 1, rot = 0, sc = 1) => { const i = pics[k]; if (!i) return; g.save(); g.translate(x, y); g.rotate(rot); g.scale(flip * sc, sc); g.drawImage(i, -w / 2, -h / 2, w, h); g.restore(); };
    const label = (s, x, y, z, c) => { g.font = `${z}px 'Lilita One', sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = z * 0.26; g.strokeStyle = '#2a1650'; g.strokeText(s, x, y); g.fillStyle = c; g.fillText(s, x, y); };
    function drawFridge() { // front view against the top wall; the door swings open once every crumb is gone
      const o = left === 0, x = (fridge.x + 0.5) * S, w = S * 1.5, h = S * 1.62, y = S * 0.92, L = S * 0.07; g.lineWidth = L; g.strokeStyle = '#2a1650';
      if (o) { const p = 0.7 + Math.sin(time * 6) * 0.3, q = g.createRadialGradient(x, y, 0, x, y, S * 3); q.addColorStop(0, `rgba(190,250,255,${0.6 * p})`); q.addColorStop(1, 'rgba(190,250,255,0)'); g.fillStyle = q; g.fillRect(x - S * 3, y - S * 3, S * 6, S * 6); }
      rr(g, x - w / 2, y - h, w, h, S * 0.16); g.fillStyle = o ? '#c8fbff' : '#7ff0cf'; g.fill(); g.stroke();
      if (o) { [0.32, 0.66].forEach((f) => { g.beginPath(); g.moveTo(x - w * 0.42, y - h * (1 - f)); g.lineTo(x + w * 0.42, y - h * (1 - f)); g.stroke(); }); ['#ff4f7b', '#ffc21c', '#27c46b', '#8d5bff', '#ff7a24'].forEach((c, i) => { g.beginPath(); g.arc(x - w * 0.3 + (i % 3) * w * 0.3, y - h * (i < 3 ? 0.43 : 0.12), S * 0.12, 0, TAU); g.fillStyle = c; g.fill(); }); rr(g, x + w / 2, y - h, w * 0.3, h, S * 0.08); g.fillStyle = '#4fc4a4'; g.fill(); g.stroke(); if (time % 0.7 < 0.45) label('▲', x, S * 1.5 + Math.sin(time * 8) * 3, S * 0.7, '#fff36b'); }
      else { g.beginPath(); g.moveTo(x - w / 2, y - h * 0.62); g.lineTo(x + w / 2, y - h * 0.62); g.stroke(); g.fillStyle = '#fff'; rr(g, x + w * 0.24, y - h * 0.5, S * 0.12, S * 0.5, 3); g.fill(); g.stroke(); rr(g, x + w * 0.24, y - h * 0.9, S * 0.12, S * 0.3, 3); g.fill(); g.stroke(); }
    }
    function draw() {
      if (!W) return; g.setTransform(dpr, 0, 0, dpr, 0, 0); if (shake) g.translate((Math.random() - 0.5) * 10 * shake * 2, (Math.random() - 0.5) * 10 * shake * 2); g.drawImage(base, 0, 0, W, H); g.translate(0, S * TOP);
      for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) if (crumbs[y][x]) { const X = (x + 0.5) * S, Y = (y + 0.5) * S, k = (x * 7 + y * 13) % 3; g.fillStyle = ['#ffcf7a', '#ffe2a6', '#e8a850'][k]; g.beginPath(); g.ellipse(X, Y, S * 0.105, S * 0.085, k, 0, TAU); g.fill(); g.beginPath(); g.arc(X + S * 0.11, Y + S * 0.07, S * 0.04, 0, TAU); g.fill(); }
      chilis.forEach((c, i) => c.on && spr('chili', (c.x + 0.5) * S, (c.y + 0.5) * S, S * 0.95, S * 0.95, 1, Math.sin(time * 4 + i) * 0.2, 1 + Math.sin(time * 5 + i) * 0.08)); if (snack && (snack.t > 2 || time % 0.3 < 0.18)) spr('s-' + room.snack, (snack.x + 0.5) * S, (snack.y + 0.45) * S, S * 1.15, S * 1.15, 1, 0, 1 + Math.sin(time * 6) * 0.06);
      drawFridge();
      const twice = (x, f) => { f(x); if (x < 1) f(x + GW); if (x > GW - 2) f(x - GW); };
      for (const b of bots) { const y = (py(b) + 0.5) * S; twice(px(b), (x) => { g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse((x + 0.5) * S, y + S * 0.3, S * 0.46, S * 0.16, 0, 0, TAU); g.fill(); if (b.out > 0) spr('flat', (x + 0.5) * S + (b.out < 1.4 ? Math.sin(time * 50) * 2 : 0), y, S * 1.14, S * 0.94); else spr((b.seen > 0 && hot <= 0 ? 'mad' : 'bot') + b.i, (x + 0.5) * S, y + Math.sin(time * 26 + b.i) * 0.7, S * 1.16, S * 0.84, b.face, hot > 0 ? Math.sin(time * 34) * 0.12 : 0); if (b.seen > 0 && hot <= 0) label('!', (x + 0.5) * S, y - S * 0.62, S * 0.6, '#ff4f6a'); }); }
      let x = px(P), y = py(P), sc = 1, rot = 0, k = hot > 0 && (hot > 1.6 || time % 0.26 < 0.14) ? 'hot' : 'rac'; if (mode === 'caught' && P.by) { const f = Math.min(1, clock / 0.9), e = f * f; x += (px(P.by) - x) * e; y += (py(P.by) - y) * e; sc = 1 - e; rot = clock * 14; k = 'eek'; } if (mode === 'done') { sc = Math.max(0, 1 - clock * 1.4); }
      const step = P.dir && mode === 'play' ? Math.floor(time * (dash > 0 ? 20 : 11)) % 2 : 0, hop = P.dir && mode === 'play' ? Math.abs(Math.sin(time * 17)) * S * 0.07 : 0; twice(x, (q) => { g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse((q + 0.5) * S, (y + 0.84) * S, S * 0.5 * sc, S * 0.15 * sc, 0, 0, TAU); g.fill(); if (dash > 0) { g.globalAlpha = 0.35; const d = P.dir ? DIRS[P.dir] : [0, 0]; spr(k + step, (q + 0.5 - d[0] * 0.55) * S, (y + 0.34 - d[1] * 0.55) * S, S * 1.9, S * 1.42, P.face); g.globalAlpha = 1; } spr(k + step, (q + 0.5) * S, (y + 0.34) * S - hop, S * 1.9, S * 1.42, P.face, rot, sc); });
      // night: everything is dim except the bandit's surroundings, the bots' lamps and the fridge
      const d = dark.getContext('2d'); d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, dark.width, dark.height); d.fillStyle = 'rgba(10,6,48,.52)'; d.fillRect(0, 0, dark.width, dark.height); d.globalCompositeOperation = 'destination-out';
      const hole = (hx, hy, r, a) => { const X = hx * S * 0.5, Y = (hy + TOP) * S * 0.5, r2 = r * S * 0.5, q = d.createRadialGradient(X, Y, 0, X, Y, r2); q.addColorStop(0, `rgba(0,0,0,${a})`); q.addColorStop(0.5, `rgba(0,0,0,${a * 0.75})`); q.addColorStop(1, 'rgba(0,0,0,0)'); d.fillStyle = q; d.fillRect(X - r2, Y - r2, r2 * 2, r2 * 2); }; hole(px(P) + 0.5, py(P) + 0.5, hot > 0 ? 7 : 5.2, 1); hole(9.5, 1, left ? 2 : 5, left ? 0.6 : 1); bots.forEach((b) => { if (b.out <= 0) { const v = b.dir ? DIRS[b.dir] : [0, 0]; hole(px(b) + 0.5 + v[0] * 1.1, py(b) + 0.5 + v[1] * 1.1, 2.6, 0.9); } }); chilis.forEach((c) => c.on && hole(c.x + 0.5, c.y + 0.5, 1.7, 0.8)); if (snack) hole(9.5, 7.5, 2, 0.9); g.drawImage(dark, 0, -S * TOP, W, H);
      g.save(); g.globalCompositeOperation = 'lighter'; bots.forEach((b) => { if (b.out > 0 || !b.dir) return; const v = DIRS[b.dir], X = (px(b) + 0.5) * S, Y = (py(b) + 0.5) * S, q = g.createRadialGradient(X, Y, 0, X + v[0] * S, Y + v[1] * S, S * 2.2), c = b.seen > 0 && hot <= 0 ? '255,60,90' : '70,220,255'; q.addColorStop(0, `rgba(${c},.34)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.beginPath(); g.moveTo(X, Y); const a = Math.atan2(v[1], v[0]); g.arc(X, Y, S * 2.6, a - 0.42, a + 0.42); g.fill(); }); g.restore();
      pops.forEach((p) => { g.globalAlpha = 1 - p.t * p.t; label(p.s, (p.x + 0.5) * S, (p.y + 0.2 - p.t * 0.9) * S, S * 0.62, p.c); g.globalAlpha = 1; });
      if (hot > 0) { g.fillStyle = '#2a1650'; rr(g, W / 2 - S * 2.1, S * (GH - 0.78), S * 4.2, S * 0.42, S * 0.21); g.fill(); g.fillStyle = '#ff7a24'; rr(g, W / 2 - S * 2, S * (GH - 0.7), S * 4 * Math.min(1, hot / 7.5), S * 0.26, S * 0.13); g.fill(); }
    }
    const frame = (now) => { raf = requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now; update(dt); draw(); };
    function size() { const r = board.getBoundingClientRect(); if (!r.width || !r.height) return; S = Math.max(12, Math.floor(Math.min(r.width / GW, r.height / (GH + TOP)))); dpr = Math.min(2, window.devicePixelRatio || 1); W = S * GW; H = Math.round(S * (GH + TOP)); canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); canvas.style.width = W + 'px'; canvas.style.height = H + 'px'; paint(); draw(); }

    // ---- input
    const turn = (k) => { P.next = k; if (P.dir && k === OPP[P.dir]) { P.x = wrapX(P.x + DIRS[P.dir][0]); P.y += DIRS[P.dir][1]; P.dir = k; P.f = 1 - P.f; if (P.f >= 1) P.f = 0.999; if (k === 'L') P.face = -1; if (k === 'R') P.face = 1; } };
    const doDash = () => { if (mode !== 'play' || cool > 0 || !P.dir) return; dash = 0.36; cool = 2.6; blip(260, 0.2, 'sawtooth', 3, 0.7); };
    const KEYS = { KeyW: 'U', ArrowUp: 'U', KeyS: 'D', ArrowDown: 'D', KeyA: 'L', ArrowLeft: 'L', KeyD: 'R', ArrowRight: 'R' };
    const onKey = (e) => { if (!running || e.ctrlKey || e.metaKey || e.altKey) return; const k = KEYS[e.code]; if (k) { e.preventDefault(); turn(k); } else if ((e.code === 'Space' || e.code.startsWith('Shift')) && mode !== 'over') { e.preventDefault(); if (!e.repeat) doDash(); } };
    let sw = null; const down = (e) => { if (e.target.closest('button')) return; sw = [e.clientX, e.clientY]; }, moveP = (e) => { if (!sw) return; const dx = e.clientX - sw[0], dy = e.clientY - sw[1]; if (Math.hypot(dx, dy) < 18) return; turn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : dy > 0 ? 'D' : 'U'); sw = [e.clientX, e.clientY]; }, up = () => { sw = null; };
    addEventListener('keydown', onKey); stage.addEventListener('pointerdown', down); stage.addEventListener('pointermove', moveP); addEventListener('pointerup', up); addEventListener('pointercancel', up); dashBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); doDash(); });
    const ro = new ResizeObserver(size); ro.observe(board);
    loadRoom(0); size(); raf = requestAnimationFrame((t) => { last = t; frame(t); });
    if (/[?&]debug/.test(location.search)) window.BANDIT = { P, ROOMS, buildMaze, update, get st() { return { mode, lv, score, lives, left, hot, bots, maze, crumbs, dist }; }, turn, load: loadRoom, eatAll() { crumbs.forEach((r) => r.fill(0)); left = 0; }, setHot(v) { hot = v; } };
    const halt = () => { running = false; cancelAnimationFrame(raf); };
    return { pause: halt, resume() { if (running) return; running = true; raf = requestAnimationFrame((t) => { last = t; frame(t); }); }, destroy() { halt(); ro.disconnect(); removeEventListener('keydown', onKey); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); stage.removeEventListener('pointerdown', down); stage.removeEventListener('pointermove', moveP); stage.innerHTML = ''; api.save(); } };
  }
  (window.GAME_MODULES ||= {}).bandit = { create, buildMaze, ROOMS, GW, GH };
})();
