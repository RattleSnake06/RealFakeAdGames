/* =====================================================================
   SNACK BANDIT — art: the raccoon, the robot vacuums and the kitchen bits.
   SVG strings, shared by the game and by its arcade cabinet.
   ===================================================================== */
(() => {
  'use strict';
  const OL = '#2a1650';
  const S = (w) => `stroke="${OL}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
  const limb = (d, c = '#7d8298', w = 15) => `<path d="${d}" fill="none" ${S(w + 8)}/><path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;

  // head, centred on 0,0, about 110 wide: ears, cheek tufts, burglar mask, snout
  function head(mood = 'sly') {
    const eye = (x) => mood === 'dizzy'
      ? `<path d="M${x - 6} -10 L${x + 6} 2 M${x + 6} -10 L${x - 6} 2" ${S(4)} style="stroke:#fff"/>`
      : `<ellipse cx="${x}" cy="-3" rx="8.5" ry="${mood === 'scared' ? 10 : 8}" fill="#fff"/><circle cx="${x + 2}" cy="-2" r="${mood === 'scared' ? 3 : 4.6}" fill="${OL}"/><circle cx="${x + 4}" cy="-5" r="1.7" fill="#fff"/>${mood === 'sly' ? `<path d="M${x - 11} -13 L${x + 11} ${x < 0 ? -8 : -13}" fill="none" stroke="#2b2440" stroke-width="7" stroke-linecap="round"/>` : ''}`;
    return `<path d="M-42 -26 Q-48 -62 -30 -58 Q-14 -52 -10 -36Z M42 -26 Q48 -62 30 -58 Q14 -52 10 -36Z" fill="#7d8298" ${S(5)}/><path d="M-34 -36 Q-36 -50 -28 -49 Q-20 -46 -18 -38Z M34 -36 Q36 -50 28 -49 Q20 -46 18 -38Z" fill="#ffb3c8"/>
      <path d="M-44 -8 Q-42 -42 0 -42 Q42 -42 44 -8 L58 6 L44 12 L50 24 L34 24 Q22 42 0 42 Q-22 42 -34 24 L-50 24 L-44 12 L-58 6Z" fill="#a3a9bf" ${S(5)}/>
      <path d="M-8 -40 L0 -14 L8 -40Z" fill="#6b7088"/><path d="M-40 -14 Q-26 -28 -8 -16 M40 -14 Q26 -28 8 -16" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/>
      <path d="M-45 0 Q-28 -20 -8 -6 Q0 0 8 -6 Q28 -20 45 0 Q42 18 24 15 Q8 12 0 8 Q-8 12 -24 15 Q-42 18 -45 0Z" fill="#2b2440"/>
      ${eye(-21)}${eye(21)}
      <path d="M-20 24 Q-18 10 0 9 Q18 10 20 24 Q16 38 0 38 Q-16 38 -20 24Z" fill="#fff"/><path d="M-8 12 Q0 7 8 12 Q7 20 0 21 Q-7 20 -8 12Z" fill="${OL}"/><path d="M0 20 V26 Q-6 32 -12 27 M0 26 Q6 32 13 26" fill="none" ${S(3.2)}/>${mood === 'sly' ? `<path d="M8 28 L10 34 L13 27Z" fill="#fff" ${S(1.6)}/>` : ''}`;
  }
  const tail = (d, w = 26) => `<path d="${d}" fill="none" ${S(w + 9)}/><path d="${d}" fill="none" stroke="#a3a9bf" stroke-width="${w}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#3a3354" stroke-width="${w}" stroke-dasharray="11 15" stroke-dashoffset="-10"/>`;
  // burglar shirt: hoops clipped to the body outline (a fresh clip id each time, so copies can share a page)
  let clip = 0;
  const stripes = (body, x0, x1, y0, y1) => { const id = 'bnd' + ++clip, n = 6, h = (y1 - y0) / n; return `<clipPath id="${id}"><path d="${body}"/></clipPath><path d="${body}" fill="#fff"/><g clip-path="url(#${id})">${[...Array(n)].map((_, k) => `<path d="M${x0 - 20} ${y0 + h * (k + 0.5)} Q${(x0 + x1) / 2} ${y0 + h * (k + 1.1)} ${x1 + 20} ${y0 + h * (k + 0.5)}" fill="none" stroke="#2b2440" stroke-width="${h * 0.5}"/>`).join('')}</g><path d="${body}" fill="none" ${S(5)}/>`; };

  // running, facing right, 240 x 170
  function raccoon(o = {}) {
    const a = o.step ? 1 : 0;
    const legs = a
      ? [limb('M84 122 L66 140 L50 136'), limb('M132 124 L152 138 L168 132')]
      : [limb('M88 122 L96 142 L84 154'), limb('M130 124 L122 142 L134 154')];
    const body = 'M62 104 C62 74 104 70 136 78 C154 84 154 120 136 128 C108 136 66 134 62 104Z';
    return `${o.hot ? `<path d="M40 60 Q20 30 44 6 Q44 26 58 24 Q56 4 74 -8 Q78 16 94 20 Q100 6 110 2 Q118 40 96 62Z" fill="#ff7a24" ${S(5)}/><path d="M56 58 Q44 38 58 24 Q62 38 72 36 Q74 24 82 20 Q92 44 80 60Z" fill="#ffe14d"/>` : ''}
      ${tail('M70 112 Q28 122 20 86 Q14 60 34 46')}
      ${o.sack === false ? '' : `<path d="M58 84 Q34 60 58 40 Q72 28 88 42 Q108 58 96 82 Q78 96 58 84Z" fill="#c79a5b" ${S(5)}/><path d="M86 44 Q98 40 104 50" fill="none" ${S(5)}/><path d="M64 56 L70 64 M80 62 L74 70 M66 74 L74 78" ${S(4)}/>`}
      ${legs[0]}${stripes(body, 66, 148, 74, 132)}${legs[1]}
      ${limb(a ? 'M130 92 L112 74 L98 64' : 'M130 92 L116 82 L100 72')}
      <g transform="translate(168 64)">${head(o.mood || 'sly')}</g>`;
  }
  // the big poster pose: sprinting off with a pizza, 420 x 460
  const poster = () => `${tail('M150 330 Q40 350 46 236 Q52 176 104 170', 52)}
    ${limb('M190 372 L150 410 L96 396', '#7d8298', 34)}
    ${stripes('M140 300 C132 216 206 180 268 204 C318 226 312 330 270 366 C222 400 148 376 140 300Z', 148, 304, 196, 384)}
    ${limb('M262 372 L306 400 L296 444', '#7d8298', 34)}
    ${limb('M268 236 L332 226 L356 176', '#7d8298', 30)}
    <g transform="translate(352 150) rotate(18)"><path d="M-58 -70 Q0 -96 58 -70 L0 66Z" fill="#ffcf4a" ${S(8)}/><path d="M-64 -68 Q0 -100 64 -68 L58 -50 Q0 -78 -58 -50Z" fill="#c77b3c" ${S(7)}/><circle cx="-16" cy="-34" r="13" fill="#e8304f" ${S(5)}/><circle cx="20" cy="-28" r="13" fill="#e8304f" ${S(5)}/><circle cx="0" cy="6" r="12" fill="#e8304f" ${S(5)}/><path d="M-26 6 Q-26 30 -18 32 M26 2 Q28 20 22 26" ${S(5)} style="stroke:#ffcf4a"/></g>
    ${limb('M166 262 L112 262 L96 214', '#7d8298', 30)}
    <g transform="translate(214 150) rotate(-6) scale(1.95)">${head('sly')}</g>`;

  // robot vacuum, 120 x 90: a low disc with bumper, sensor turret, side brush and light bar (a machine, no face)
  function vacuum(o = {}) {
    const c = o.alert ? '#ff2d4f' : o.out ? '#5c5f7a' : '#3df0ff', shell = o.color || '#e9ecf6';
    if (o.out) return `<path d="M14 40 Q14 18 60 18 Q106 18 106 40 L102 56 Q60 76 18 56Z" fill="#4a4d66" ${S(5)}/><ellipse cx="60" cy="38" rx="34" ry="12" fill="#2b2d42" ${S(4)}/><path d="M30 38 H90 M40 32 L80 44 M80 32 L40 44" ${S(3)} style="stroke:#8d93a8"/><circle cx="26" cy="40" r="6" fill="#8d93a8" ${S(3)}/><circle cx="94" cy="40" r="6" fill="#8d93a8" ${S(3)}/><path d="M50 8 l4 -8 M64 8 l6 -6" ${S(3)} style="stroke:#ffe14d"/>`;
    return `<path d="M96 66 l16 8 M98 62 l18 0 M94 70 l8 14" ${S(4)}/><path d="M10 46 Q10 22 60 22 Q110 22 110 46 L106 62 Q60 86 14 62Z" fill="#33364d" ${S(5)}/><path d="M10 44 Q10 20 60 20 Q110 20 110 44 Q110 60 60 60 Q10 60 10 44Z" fill="${shell}" ${S(5)}/>
      <path d="M22 62 Q60 78 98 62" fill="none" stroke="${c}" stroke-width="6" stroke-linecap="round"/>
      <path d="M44 34 V26 Q60 18 76 26 V34 Q60 42 44 34Z" fill="#33364d" ${S(4)}/><ellipse cx="60" cy="26" rx="14" ry="5" fill="${c}"/>
      <path d="M26 44 Q30 38 38 42" fill="none" ${S(3)}/><rect x="84" y="38" width="12" height="7" rx="3" fill="${c}" ${S(2.5)}/>`;
  }
  const chili = () => `<path d="M34 30 Q70 26 82 48 Q88 72 60 88 Q74 66 58 54 Q38 50 30 40Z" fill="#ff2d3f" ${S(6)}/><path d="M46 38 Q62 38 70 50" fill="none" stroke="#ff9aa6" stroke-width="5" stroke-linecap="round"/><path d="M36 38 Q22 40 20 28 Q22 14 34 12" fill="none" ${S(13)}/><path d="M36 36 Q24 38 22 28 Q24 16 34 13" fill="none" stroke="#3ccf6e" stroke-width="6" stroke-linecap="round"/>`;
  window.BANDIT_ART = { raccoon, poster, vacuum, chili, head };
})();
/* card for the game list */
(() => {
  const A = window.BANDIT_ART, tile = (x, y, c) => `<path d="M${160 + (x - 6) * 34} ${120 + y * 16} h34 l${(x - 5) * 5} 16 h-${34 + 5} Z" fill="${c}"/>`;
  const floor = [...Array(5)].map((_, y) => [...Array(12)].map((_, x) => tile(x, y, (x + y) % 2 ? '#2fc7b4' : '#1d8f8a')).join('')).join('');
  (window.ART ||= {}).bandit = `<svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice"><rect width="320" height="200" fill="#1a2566"/><circle cx="104" cy="62" r="52" fill="#fff0b8"/><circle cx="86" cy="48" r="9" fill="#f2dc92"/><circle cx="122" cy="76" r="13" fill="#f2dc92"/>${floor}
    <rect x="236" y="22" width="66" height="112" rx="9" fill="#c8fbff" stroke="#2a1650" stroke-width="5"/><path d="M302 24 L318 14 V146 L302 132Z" fill="#7ff0cf" stroke="#2a1650" stroke-width="5" stroke-linejoin="round"/><path d="M238 60 H300 M238 96 H300" stroke="#2a1650" stroke-width="4"/><g stroke="#2a1650" stroke-width="3"><rect x="246" y="38" width="12" height="20" rx="3" fill="#ff4f7b"/><rect x="262" y="38" width="12" height="20" rx="3" fill="#ffc21c"/><rect x="278" y="38" width="12" height="20" rx="3" fill="#27c46b"/><path d="M246 94 L284 94 L284 74Z" fill="#ffd21c"/><circle cx="256" cy="118" r="10" fill="#ff7a24"/><circle cx="280" cy="118" r="10" fill="#8d5bff"/></g>
    <g fill="#ffcf7a"><circle cx="210" cy="158" r="5"/><circle cx="232" cy="156" r="4"/><circle cx="192" cy="166" r="4"/></g>
    <g transform="translate(62 62) scale(.66)">${A.raccoon({ step: 1 })}</g><g transform="translate(-6 126) scale(.62)">${A.vacuum({ alert: true })}</g></svg>`;
})();
