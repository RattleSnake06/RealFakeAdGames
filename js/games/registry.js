// The games. Each entry drives a menu card (art lives in js/art.js under the same id) and, once it has a
// cabinet in js/arcade/machines.js and a spot in js/arcade/arcade.js, a machine in the arcade.
// `bonus` games are extras: they do not count toward the 5 trophies.
// A game with `scripts` is playable: those files load on demand and register
// window.GAME_MODULES[id] = { create(stage, api) } returning { pause(), resume(), destroy() }.
// Games without `scripts` show an "under construction" placeholder.
window.GAMES = [
  { id: 'mine', name: 'ORE RUSH', tagline: '18 ores, 5 prestiges, one rainbow core at the bottom.',
    adHook: '$0 → $1 BILLION!!', color: '#ff4f7b', dark: '#c4224f', genre: 'Arcade idle mining', levels: 10,
    scripts: ['js/vendor/three.min.js', 'js/games/mine/mine.js'] },
  { id: 'tower', name: 'NUMBER TOWER', tagline: 'Climb 125 towers. Pick your gates. Beat the bigger number.',
    adHook: 'ONLY 1% PASS LEVEL 47!', color: '#ffb81c', dark: '#d9860b', genre: 'Number puzzle', levels: 10,
    scripts: ['js/games/tower/logic.js', 'js/games/tower/levels.js', 'js/games/tower/scenes.js', 'js/games/tower/tower.js'] },
  { id: 'pick', name: 'PICK ONE!', tagline: 'Bo and Pip are in trouble. Pick the item that saves them!',
    adHook: '99% PICK WRONG! 🤔', color: '#8d5bff', dark: '#5d2fd1', genre: 'Choice puzzle', levels: 10,
    scripts: ['js/games/pick/art.js', 'js/games/pick/levels.js', 'js/games/pick/pick.js'] },
  // (merge and hole are still to come)
  { id: 'merge', name: 'MERGE MAYHEM', tagline: 'Merge your troops. Crush the boss army.',
    adHook: 'LVL 1 → LVL 999!!', color: '#2fb4ff', dark: '#1479c4', genre: 'Merge + auto-battle', levels: 10 },
  { id: 'hole', name: 'GLUTTON HOLE', tagline: 'Swallow the whole city. Grow HUGE.',
    adHook: 'SO SATISFYING!!! 😱', color: '#27c46b', dark: '#13894a', genre: 'Timed swallow arcade', levels: 10 },
  { id: 'bandit', name: 'SNACK BANDIT', tagline: 'Raid five dark kitchens. Eat every crumb. Dodge the vacuums.', bonus: true,
    adHook: 'ONE MORE BITE...', color: '#1fc9ae', dark: '#0f7f78', genre: 'Maze chase', levels: 5,
    scripts: ['js/games/pick/art.js', 'js/games/bandit/art.js', 'js/games/bandit/bandit.js'] },
];
