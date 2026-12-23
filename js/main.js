// Screen router, menu, overlays, input and UI sounds. No build step: open index.html.
(() => {
  const SAVE_KEY = 'rfag.save.v1';
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];

  // ---------------- Save data ----------------
  const defaults = () => ({ cleared: {}, levels: {}, coins: 0, games: {}, settings: { music: 70, sfx: 80, shake: true, look: 50, song: 0 } });
  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(SAVE_KEY));
      const d = defaults();
      return raw ? { ...d, ...raw, settings: { ...d.settings, ...raw.settings } } : d;
    } catch { return defaults(); }
  }
  function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(state.save)); } catch {} }

  const state = { screen: 'title', selected: 0, busy: false, from: 'menu', save: load() };
  const mainGames = GAMES.filter((g) => !g.bonus); // the ones that count as trophies
  const trophies = () => `${mainGames.filter((g) => state.save.cleared[g.id]).length}/${mainGames.length}`;

  // ---------------- UI sounds (Web Audio, no files) ----------------
  let ctx;
  function blip(freq = 520, dur = 0.08, type = 'square', slide = 1.6, gain = 1) {
    const vol = (state.save.settings.sfx / 100) * gain;
    if (!vol) return;
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
      g.gain.setValueAtTime(0.12 * vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(ctx.destination);
      o.start(t); o.stop(t + dur + 0.02);
    } catch {}
  }
  const sfx = {
    hover: () => blip(880, 0.04, 'triangle', 1.2),
    click: () => blip(440, 0.09, 'square', 2),
    back: () => blip(520, 0.1, 'square', 0.5),
    whoosh: () => blip(200, 0.25, 'sawtooth', 4),
  };

  // ---------------- Screens + wipe transition ----------------
  function show(name) {
    $$('.screen').forEach((s) => s.classList.toggle('active', s.id === 'screen-' + name));
    state.screen = $('#app').dataset.screen = name;
    if (name === 'arcade') arcadeHud();
    if (name === 'menu') { renderMenu(); select(state.selected, false); }
    if (name === 'title') $('#btn-start').focus({ preventScroll: true });
  }
  function go(name, before) {
    if (state.busy) return;
    state.busy = true;
    const wipe = $('#wipe');
    sfx.whoosh();
    wipe.className = 'cover';
    setTimeout(() => {
      before && before();
      closeOverlays();
      show(name);
      wipe.className = 'uncover';
      setTimeout(() => { wipe.className = ''; state.busy = false; }, 380);
    }, 320);
  }

  // ---------------- Overlays ----------------
  function openOverlay(id) {
    closeOverlays();
    const o = $('#overlay-' + id);
    o.classList.add('open');
    o.querySelector('.btn, input').focus({ preventScroll: true });
  }
  function closeOverlays() { $$('.overlay.open').forEach((o) => o.classList.remove('open')); }
  const overlayOpen = () => !!$('.overlay.open');

  // ---------------- Menu ----------------
  const levelsDone = (g) => state.save.levels[g.id] || 0;
  const starStr = (g) => { const n = Math.round((levelsDone(g) / g.levels) * 3); return '★'.repeat(n) + '☆'.repeat(3 - n); };

  function renderMenu() {
    const list = $('#game-list');
    list.innerHTML = '';
    GAMES.forEach((g, i) => {
      const done = !!state.save.cleared[g.id];
      const t = document.createElement('button');
      t.className = 'tile';
      t.setAttribute('role', 'listitem');
      t.style.setProperty('--c', g.color);
      t.style.setProperty('--d', g.dark);
      t.innerHTML = `
        <span class="tile-thumb">${ART[g.id]}</span>
        <span class="tile-text"><span class="tile-num">${g.bonus ? 'BONUS' : 'GAME ' + (i + 1)}</span><span class="tile-name">${g.name}</span></span>
        <span class="tile-badge ${done ? 'done' : ''}" title="${done ? 'Cleared' : 'Not cleared'}">${done ? '★' : '★'}</span>`;
      t.addEventListener('click', () => {
        if (matchMedia('(hover: hover)').matches) { select(i, false); return actions.play(); }
        select(i); // touch: first tap previews, PLAY button starts
        $('.menu-main').scrollTo({ top: 0, behavior: 'smooth' });
      });
      t.addEventListener('dblclick', () => actions.play());
      t.addEventListener('mouseenter', () => select(i, false));
      list.appendChild(t);
    });
    $('#clear-count').textContent = trophies();
    $('#coin-count').textContent = state.save.coins.toLocaleString();
  }

  function renderFeatured() {
    const g = GAMES[state.selected];
    const f = $('#featured');
    f.style.setProperty('--c', g.color);
    f.style.setProperty('--d', g.dark);
    const pct = Math.round((levelsDone(g) / g.levels) * 100);
    f.innerHTML = `
      <div class="feat-art">
        <span class="sticker">${g.adHook}</span>
        <span class="feat-ad">Ad ⓘ</span>
        ${ART[g.id]}
      </div>
      <div class="feat-info">
        <span class="feat-num">${g.bonus ? 'BONUS' : 'GAME ' + (state.selected + 1)} · ${g.genre.toUpperCase()}</span>
        <h3 class="feat-name">${g.name}</h3>
        <p class="feat-tag">${g.tagline}</p>
        <div class="feat-meta"><span class="stars">${starStr(g)}</span>
          <span class="progress" title="${pct}%"><i style="width:${pct}%"></i></span>
          <span>${levelsDone(g)}/${g.levels}</span></div>
        <button class="btn btn-play b-green" data-action="play">PLAY ▶</button>
      </div>`;
  }

  function select(i, withSound = true) {
    const n = GAMES.length;
    i = ((i % n) + n) % n;
    const changed = i !== state.selected || !$('#featured').childElementCount;
    state.selected = i;
    $$('.tile').forEach((t, j) => t.classList.toggle('selected', i === j));
    if (changed) { renderFeatured(); if (withSound) sfx.hover(); }
  }

  // ---------------- Game host ----------------
  // A game listed with `scripts` in the registry is loaded on demand and must register
  // window.GAME_MODULES[id] = { create(stage, api) -> { pause(), resume(), destroy() } }.
  let current = null, mountToken = 0;
  const loaded = {};
  const loadScript = (src) => (loaded[src] ||= new Promise((res, rej) => {
    const el = document.createElement('script');
    el.src = src; el.onload = res;
    el.onerror = () => { loaded[src] = null; rej(new Error('Could not load ' + src)); };
    document.head.appendChild(el);
  }));
  function makeApi(g) {
    state.save.games ||= {};
    return {
      data: (state.save.games[g.id] ||= {}),
      get settings() { return state.save.settings; },
      save,
      blip,
      setProgress(n) { state.save.levels[g.id] = Math.max(0, Math.min(n, g.levels)); save(); },
      // shared cosmetic currency (shown in the menu's coin counter)
      get coins() { return state.save.coins || 0; },
      addCoins(n) { state.save.coins = (state.save.coins || 0) + n; save(); },
      spendCoins(n) { if ((state.save.coins || 0) < n) return false; state.save.coins -= n; save(); return true; },
      clear() { state.save.cleared[g.id] = true; state.save.levels[g.id] = g.levels; save(); },
    };
  }
  function unmountGame() {
    mountToken++;
    if (current) { try { current.destroy(); } catch (err) { console.error(err); } current = null; }
    $('#screen-game').classList.remove('live');
  }
  function mountGame(g) {
    unmountGame();
    const token = mountToken, stage = $('#game-stage');
    $('#game-title').textContent = g.name;
    if (!g.scripts) return mountPlaceholder(g);
    $('#screen-game').classList.add('live');
    stage.innerHTML = `<div class="game-loading"><svg viewBox="-60 -150 120 156">${window.STICK.figure({ pose: 'run', mood: 'happy', cape: g.color })}</svg><span>LOADING…</span></div>`;
    g.scripts.reduce((p, src) => p.then(() => loadScript(src)), Promise.resolve())
      .then(() => {
        if (token !== mountToken || state.screen !== 'game') return;
        stage.innerHTML = '';
        document.activeElement?.blur?.();
        current = window.GAME_MODULES[g.id].create(stage, makeApi(g));
      })
      .catch((err) => {
        console.error(err);
        if (token !== mountToken) return;
        stage.innerHTML = `<div class="game-loading"><span>Couldn't start the game 😢</span><small>${String(err.message || err)}</small>
          <button class="btn b-blue" data-action="back-menu">◀ BACK</button></div>`;
      });
  }
  function play() {
    const g = GAMES[state.selected];
    sfx.click();
    $('#quit-label').textContent = state.from === 'arcade' ? 'BACK TO THE ARCADE' : 'QUIT TO MENU';
    go('game', () => { arc?.stop(); mountGame(g); });
  }
  function mountPlaceholder(g) {
      $('#game-stage').innerHTML = `
        <div class="wip">
          <div class="featured" style="--c:${g.color};--d:${g.dark}">
            <div class="feat-art">${ART[g.id]}<div class="tape"><span>UNDER CONSTRUCTION</span></div></div>
            <div class="wip-actions">
              <button class="btn b-blue" data-action="back-menu">◀ BACK</button>
              <button class="btn b-orange" data-action="debug-clear">DEBUG: CLEAR IT</button>
            </div>
          </div>
        </div>`;
  }

  // ---------------- The arcade (first-person hub, js/arcade/) ----------------
  // Loads behind the title screen. If 3D graphics are unavailable the game list takes its place.
  const ARCADE_SCRIPTS = ['js/vendor/three.min.js', 'js/games/pick/art.js', 'js/arcade/kit.js', 'js/arcade/machines.js', 'js/arcade/arcade.js'];
  let arc = null, arcState = 'loading', wantStart = false, toastT, hintT;
  const arcadeInfo = () => ({ games: GAMES.map((g) => ({ id: g.id, name: g.name, adHook: g.adHook, color: g.color, levels: g.levels, done: levelsDone(g), cleared: !!state.save.cleared[g.id] })) });
  const arcadeHooks = {
    info: arcadeInfo,
    settings: () => state.save.settings,
    onPlay(id) { state.selected = GAMES.findIndex((g) => g.id === id); state.from = 'arcade'; play(); },
    onPause: () => { if (state.screen === 'arcade' && !overlayOpen() && !state.busy) actions['arcade-pause'](); },
    onPrizes: () => { arc.pause(true); openOverlay('wardrobe'); sfx.click(); },
    onExit: () => actions['back-title'](),
    onSong(i) { state.save.settings.song = i; save(); },
    onMoved() { if (!hintT) hintT = setTimeout(() => $('#arc-hint').classList.add('gone'), 5000); },
    onLock(on, works) { $('#screen-arcade').classList.toggle('mouse-locked', on || !works); },
    onLost() { arc = null; arcState = 'none'; $('#app').classList.remove('has-arcade'); if (state.screen === 'arcade') go('menu'); },
    onTarget(t) {
      const p = $('#arc-prompt'); p.classList.toggle('show', !!t); if (!t) return;
      const g = t.game && GAMES.find((q) => q.id === t.id);
      p.style.setProperty('--c', t.color); $('#arc-verb').textContent = t.verb; $('#arc-name').textContent = t.name;
      $('#arc-prog').textContent = !g ? '' : state.save.cleared[g.id] ? '★ CLEARED' : levelsDone(g) ? `${levelsDone(g)}/${g.levels}` : 'NEW';
    },
    onToast(s) { const t = $('#arc-toast'); t.textContent = s; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 3200); },
    onStick(x, y, dx, dy) { const s = $('#arc-stick'); s.classList.toggle('show', x != null); if (x != null) { s.style.left = x + 'px'; s.style.top = y + 'px'; s.firstElementChild.style.transform = `translate(${dx * 38}px, ${dy * 38}px)`; } },
  };
  function arcadeHud() { $('#arc-coins').textContent = (state.save.coins || 0).toLocaleString(); $('#arc-trophies').textContent = trophies(); }
  function enterArcade() {
    state.from = 'arcade'; arcadeHooks.onTarget(null); document.activeElement?.blur?.();
    arc.refresh(arcadeInfo()); arc.enter(state.save.settings.song); show('arcade');
  }
  function openArcade() {
    const ok = (() => { try { return !!(window.WebGL2RenderingContext && document.createElement('canvas').getContext('webgl2')); } catch { return false; } })();
    (ok ? ARCADE_SCRIPTS.reduce((p, src) => p.then(() => loadScript(src)), Promise.resolve()) : Promise.reject(new Error('no WebGL')))
      .then(() => window.ARCADE.create($('#arcade-view'), arcadeHooks))
      .then((a) => {
        arc = a; arcState = 'ready'; $('#app').classList.add('has-arcade');
        if (/[?&]debug/.test(location.search)) window.ARC = a;
        if (state.screen === 'title') { arc.title(); if (wantStart) { sfx.whoosh(); enterArcade(); } }
      })
      .catch((err) => { if (ok) console.error(err); arcState = 'none'; $('#arcade-view').innerHTML = ''; if (wantStart && state.screen === 'title') go('menu'); })
      .finally(() => { $('#btn-start').textContent = 'PRESS ANY BUTTON'; wantStart = false; });
  }

  // ---------------- Actions ----------------
  const actions = {
    start: () => {
      if (state.busy || state.screen !== 'title') return;
      sfx.click();
      if (arcState === 'ready') { sfx.whoosh(); return enterArcade(); }
      if (arcState === 'loading') { wantStart = true; $('#btn-start').textContent = 'OPENING THE ARCADE…'; return; }
      go('menu');
    },
    play: () => { state.from = 'menu'; play(); },
    'back-title': () => { sfx.back(); go('title', () => arc?.title()); },
    // leave the game list: into the arcade when there is one
    'menu-back': () => { if (!arc) return actions['back-title'](); sfx.back(); go('arcade', enterArcade); },
    // leave a game: back to where it was started
    'back-menu': () => {
      sfx.back();
      if (!arc || state.from !== 'arcade') return go('menu', unmountGame);
      const id = GAMES[state.selected].id;
      go('arcade', () => { unmountGame(); arcadeHooks.onTarget(null); document.activeElement?.blur?.(); arc.refresh(arcadeInfo()); arc.leave(id, state.save.settings.song); });
    },
    'arcade-pause': () => { sfx.click(); arc?.pause(true); openOverlay('arcade'); },
    'arcade-use': () => arc?.interact(),
    'game-list': () => { sfx.click(); go('menu', () => arc?.stop()); },
    settings: () => { sfx.click(); openOverlay('settings'); },
    credits: () => { sfx.click(); openOverlay('credits'); },
    wardrobe: () => { sfx.click(); openOverlay('wardrobe'); },
    pause: () => { sfx.click(); current?.pause(); openOverlay('pause'); },
    restart: () => { closeOverlays(); play(); },
    'close-overlay': () => {
      sfx.back(); closeOverlays();
      if (state.screen === 'menu') $$('.tile')[state.selected]?.focus({ preventScroll: true });
      if (state.screen === 'game') { document.activeElement?.blur?.(); current?.resume(); }
      if (state.screen === 'arcade') { document.activeElement?.blur?.(); arc?.pause(false); }
    },
    'reset-progress': (btn) => {
      // Two taps instead of confirm(): embedded viewers block browser dialogs.
      clearTimeout(btn._t);
      if (btn.dataset.armed !== '1') {
        btn.dataset.armed = '1'; btn.textContent = 'TAP AGAIN TO RESET';
        btn._t = setTimeout(() => { btn.dataset.armed = ''; btn.textContent = 'RESET PROGRESS'; }, 3000);
        return;
      }
      btn.dataset.armed = ''; btn.textContent = 'PROGRESS RESET ✓';
      btn._t = setTimeout(() => { btn.textContent = 'RESET PROGRESS'; }, 2000);
      const settings = state.save.settings;
      unmountGame();
      state.save = { ...defaults(), settings };
      save(); renderMenu(); select(state.selected, false); renderFeatured(); arcadeHud(); arc?.refresh(arcadeInfo());
    },
    'debug-clear': () => {
      const g = GAMES[state.selected];
      state.save.cleared[g.id] = true;
      state.save.levels[g.id] = g.levels;
      state.save.coins += 500;
      save(); go('menu');
    },
    'fake-close': () => {
      blip(300, 0.15, 'square', 0.6);
      const chip = $('.ad-chip'), msg = $('#nice-try');
      chip.classList.remove('dodge'); msg.classList.remove('show');
      void chip.offsetWidth;
      chip.classList.add('dodge'); msg.classList.add('show');
    },
  };

  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-action]');
    if (t && actions[t.dataset.action]) { e.stopPropagation(); return actions[t.dataset.action](t); }
    // "Press any button": any click on the title screen starts.
    if (state.screen === 'title' && !overlayOpen()) actions.start();
  });
  document.addEventListener('mouseover', (e) => {
    const b = e.target.closest('.btn');
    if (b && !b.contains(e.relatedTarget)) sfx.hover();
  });

  // ---------------- Keyboard ----------------
  document.addEventListener('keydown', (e) => {
    const k = e.key;
    if (state.busy) return;
    if (k === 'Escape') {
      if (state.screen === 'arcade' && arc?.justUnlocked()) return; // this Esc already freed the mouse and opened the menu
      if (overlayOpen()) return actions['close-overlay']();
      if (state.screen === 'game') return actions.pause();
      if (state.screen === 'arcade') return actions['arcade-pause']();
      if (state.screen === 'menu') return actions['menu-back']();
      return;
    }
    if (overlayOpen()) return;
    if (state.screen === 'title' && !['Tab', 'Shift', 'Alt', 'Control', 'Meta'].includes(k)) { e.preventDefault(); return actions.start(); }
    if (state.screen === 'menu') {
      const up = ['ArrowUp', 'w', 'W', 'ArrowLeft', 'a', 'A'], down = ['ArrowDown', 's', 'S', 'ArrowRight', 'd', 'D'];
      if (up.includes(k)) { e.preventDefault(); select(state.selected - 1); $$('.tile')[state.selected].focus({ preventScroll: false }); }
      if (down.includes(k)) { e.preventDefault(); select(state.selected + 1); $$('.tile')[state.selected].focus({ preventScroll: false }); }
      if ((k === 'Enter' || k === ' ') && document.activeElement?.classList.contains('tile')) { e.preventDefault(); actions.play(); }
    }
  });

  // Pause the game when the tab is hidden; save when the page closes.
  const autoPause = () => {
    if (overlayOpen() || state.busy) return;
    if (state.screen === 'game' && current) actions.pause();
    if (state.screen === 'arcade') actions['arcade-pause']();
  };
  document.addEventListener('visibilitychange', () => document.hidden && autoPause());
  window.addEventListener('pagehide', () => save());

  // ---------------- Settings wiring ----------------
  const s = state.save.settings;
  $('#set-music').value = s.music; $('#set-sfx').value = s.sfx; $('#set-shake').checked = s.shake; $('#set-look').value = s.look;
  $('#set-music').oninput = (e) => { s.music = +e.target.value; save(); arc?.volume(); };
  $('#set-look').oninput = (e) => { s.look = +e.target.value; save(); };
  $('#set-sfx').oninput = (e) => { s.sfx = +e.target.value; save(); };
  $('#set-sfx').onchange = () => sfx.click();
  $('#set-shake').onchange = (e) => { s.shake = e.target.checked; save(); sfx.click(); };

  // draw the stick-figure cast on the title screen, credits and wardrobe
  $$('[data-fig]').forEach((el) => { try { el.innerHTML = window.STICK.figure(JSON.parse(el.dataset.fig)); } catch (err) { console.error(err); } });

  show('title');
  setTimeout(openArcade, 60); // let the title paint first
})();
