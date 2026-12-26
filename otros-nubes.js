/* Batalla entre Nubes (Beta). Two floating islands and a city hidden on each one, under a sea of clouds.
   Each player lays out six buildings; then, turn by turn, both choose at the same time where to shoot and the
   shots cross in the air. Whoever knocks down the other city first wins.
   Everything lives in this file: the three skies (G.addMap), the islands, the buildings, the sounds, the styles
   and the rules. The phone that started the game keeps both cities and decides every shot; the other one draws
   what it is told, sends its choices as commands and never learns where the rival's buildings are until the end.
   Boards are numbered two ways: b = whose city it is (0 Lucho, 1 Yorka) in the rules, and m = how this phone
   sees it (0 mine, 1 the rival's) in everything that is drawn. */
(function () {
  'use strict';
  const T = THREE, A = G.arc, kit = G.ui.kit, clamp = A.clamp, rnd = A.rnd, hyp = A.hyp, C = VOX.C;
  const N = 12, NN = N * N, SHOTS = 4, NP = 6, PI = Math.PI, WAIT_T = 30;
  const r1 = v => Math.round(v * 10) / 10, ri = n => (Math.random() * n) | 0, pick = a => a[ri(a.length)], ID = (x, z) => z * N + x, inB = (x, z) => x >= 0 && z >= 0 && x < N && z < N;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const h2 = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  const TEAMC = { lucho: ['#4f8dff', '#2f62c4'], yorka: ['#ff6fae', '#d13f83'], maq: ['#ff8a3a', '#c85d17'] };
  const cellName = c => 'ABCDEFGHIJKL'[c % N] + ((c / N | 0) + 1);

  /* ---------- the six buildings of a city. c: the cells each one takes ---------- */
  const PC = [
    { k: 'cas', name: 'Castillo', el: 'el castillo', c: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]] },
    { k: 'mur', name: 'Muralla', el: 'la muralla', c: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]] },
    { k: 'mol', name: 'Molino', el: 'el molino', c: [[0, 0], [1, 0], [0, 1], [1, 1]] },
    { k: 'mer', name: 'Mercado', el: 'el mercado', c: [[0, 0], [0, 1], [0, 2], [1, 2]] },
    { k: 'cal', name: 'Casitas', el: 'las casitas', c: [[0, 0], [1, 0], [2, 0]] },
    { k: 'far', name: 'Faro', el: 'el faro', c: [[0, 0], [1, 0]] }
  ], CELLS = PC.reduce((n, p) => n + p.c.length, 0);
  // Every building turned: SHP[i][r] = { c: its cells in the same order, w, h }
  const SHP = PC.map(p => [0, 1, 2, 3].map(r => { let c = p.c; for (let k = 0; k < r; k++) c = c.map(q => [-q[1], q[0]]); const mx = Math.min(...c.map(q => q[0])), mz = Math.min(...c.map(q => q[1])); c = c.map(q => [q[0] - mx, q[1] - mz]); return { c, w: Math.max(...c.map(q => q[0])) + 1, h: Math.max(...c.map(q => q[1])) + 1 }; }));
  // The turns that really differ, for whoever has to guess
  const TURNS = SHP.map(L => { const seen = {}, o = []; L.forEach((s, r) => { const k = s.c.map(q => q.join()).sort().join(';'); if (!seen[k]) { seen[k] = 1; o.push(r); } }); return o; });
  const ROTS = PC.map((p, i) => p.k === 'mol' || p.k === 'mer' ? [0, 1, 2, 3] : [0, 1]);          // the turns a player goes through (never showing us their back)
  const cellsOf = (i, p) => SHP[i][p.r & 3].c.map(q => ID(p.x + q[0], p.z + q[1]));
  const around = c => { const x = c % N, z = c / N | 0, o = []; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if ((a || b) && inB(x + a, z + b)) o.push(ID(x + a, z + b)); return o; };
  const NB = Array.from({ length: NN }, (_, c) => around(c));
  const PLUS = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]], AREA = []; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) AREA.push([a, b]);
  const spots = (c, L) => { const x = c % N, z = c / N | 0; return L.filter(q => inB(x + q[0], z + q[1])).map(q => ID(x + q[0], z + q[1])); };
  const mid3 = c => ID(clamp(c % N, 1, N - 2), clamp(c / N | 0, 1, N - 2));          // a 3 x 3 always fits whole
  // Can building i stand there? Buildings never touch, not even by a corner.
  function fits(lay, i, x, z, r) {
    const s = SHP[i][r & 3]; if (x < 0 || z < 0 || x + s.w > N || z + s.h > N) return false;
    for (let j = 0; j < NP; j++) { const q = lay[j]; if (j === i || !q) continue; const t = SHP[j][q.r & 3]; for (const a of s.c) for (const b of t.c) if (Math.abs(x + a[0] - q.x - b[0]) < 2 && Math.abs(z + a[1] - q.z - b[1]) < 2) return false; }
    return true;
  }
  function nearest(lay, i, x, z, r, max) { let best = null, bd = max * max + .01; const s = SHP[i][r & 3]; for (let b = 0; b <= N - s.h; b++) for (let a = 0; a <= N - s.w; a++) { const d = (a - x) * (a - x) + (b - z) * (b - z); if (d < bd && fits(lay, i, a, b, r)) { bd = d; best = { x: a, z: b, r }; } } return best; }
  function randomLay() { for (; ;) { const lay = new Array(NP).fill(null); let ok = true; for (let i = 0; i < NP && ok; i++) { let t = 0; for (; t < 300; t++) { const r = pick(ROTS[i]), s = SHP[i][r], x = ri(N - s.w + 1), z = ri(N - s.h + 1); if (fits(lay, i, x, z, r)) { lay[i] = { x, z, r }; break; } } ok = t < 300; } if (ok) return lay; } }
  const goodLay = L => Array.isArray(L) && L.length === NP && L.every((p, i) => p && Number.isInteger(p.x) && Number.isInteger(p.z) && Number.isInteger(p.r) && fits(L, i, p.x, p.z, p.r));

  // The three tricks. One of each at the start; a chest or a fallen building gives another.
  const TR = [
    { k: 'buho', name: 'Búho', tip: 'Toca las nubes: el búho destapa 9 casillas' },
    { k: 'bomba', name: 'Bomba', tip: 'Toca las nubes: la bomba pega en cruz' },
    { k: 'escudo', name: 'Escudo', tip: 'Toca tu isla: ahí rebotan los tiros de este turno' }
  ], BUHO = 0, BOMBA = 1, ESCUDO = 2;

  /* ---------- models. Units: ten to a cell; b = what is lit, g = what glows ---------- */
  const W1 = '#f7ead0', W2 = '#ecd9b2', ST = '#b4b8c5', SD = '#8f94a3', SL = '#ccd0da', DOOR = '#74491f', GLASS = '#ffd98a';
  const crow = (b, x0, x1, z, y, col, st) => { for (let x = x0; x <= x1 + .01; x += st || 2.4) b.push([x, y, z, 1.2, 1.2, 1.2, col]); };
  const pyr = (b, x, y, z, w, d, c1, c2, n, st) => { n = n || 4; st = st || 1.3; for (let i = 0; i < n; i++) { const k = 1 - i / n * .82; b.push([x, y + i * st, z, w * k, st, d * k, i & 1 ? c2 : c1]); } return y + n * st; };
  const flagAt = (b, x, y, z, c) => b.push([x, y, z, .4, 3.4, .4, DOOR], [x + 1.3, y + 2, z, 2.2, 1.4, .3, c]);
  const BUILD = {
    cas(c1, c2) {
      const b = [[0, 0, 0, 28.6, .7, 18.6, '#a9a391'], [0, .7, 0, 25, .3, 15, '#bdb6a2']], g = [];
      b.push([0, .7, -7.4, 20, 5.4, 2.6, SD], [-7.2, .7, 7.4, 8, 5.4, 2.6, ST], [7.2, .7, 7.4, 8, 5.4, 2.6, ST], [0, 4.4, 7.4, 6.6, 1.9, 2.6, ST], [-12.2, .7, 0, 2.6, 5.4, 10, SD], [12.2, .7, 0, 2.6, 5.4, 10, SD]);
      crow(b, -9, 9, 7.9, 6.1, SL); crow(b, -9, 9, -7.9, 6.1, SL);
      b.push([0, .7, 7.2, 4.6, 3.8, 2, DOOR], [-1.2, .7, 8.3, .3, 3.6, .2, '#4a2e12'], [1.2, .7, 8.3, .3, 3.6, .2, '#4a2e12'], [0, 6.3, 8.6, 3, 1.6, .4, c1]);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const x = sx * 11.6, z = sz * 6.8; b.push([x, .5, z, 5.4, 8.6, 5.4, sz > 0 ? SL : ST], [x, 9.1, z, 6.2, .9, 6.2, SD]); const y = pyr(b, x, 10, z, 6, 6, c1, c2, 4, 1.3); b.push([x, y, z, .4, 1.6, .4, C.gold]); g.push([x, 5.4, z + sz * 2.75, 1.2, 1.7, .2, GLASS]); }
      b.push([0, .7, -1.4, 10.4, 9.6, 8, SL], [0, 10.3, -1.4, 11.6, 1, 9.2, ST]); crow(b, -4.8, 4.8, 2.7, 11.3, SL); const y = pyr(b, 0, 11.3, -1.4, 8.6, 6.6, c1, c2, 4, 1.5); flagAt(b, 0, y, -1.4, C.gold);
      g.push([-2.8, 6.6, 2.65, 1.3, 2, .2, GLASS], [0, 6.6, 2.65, 1.3, 2, .2, GLASS], [2.8, 6.6, 2.65, 1.3, 2, .2, GLASS]);
      return { b, g };
    },
    mur(c1, c2) {
      const b = [[0, 0, 0, 48.6, .7, 8.6, '#a9a391']], g = [];
      b.push([0, .7, 0, 44, 5.2, 4.6, ST], [0, 5.9, 0, 44, .8, 5.6, SD]); crow(b, -18, -7, 2.4, 6.7, SL, 2.75); crow(b, 7, 18, 2.4, 6.7, SL, 2.75); crow(b, -18, -7, -2.4, 6.7, SL, 2.75); crow(b, 7, 18, -2.4, 6.7, SL, 2.75);
      for (const x of [-20, 20]) { b.push([x, .5, 0, 7.4, 8.2, 7.4, SL], [x, 8.7, 0, 8.4, .9, 8.4, SD]); const y = pyr(b, x, 9.6, 0, 7.8, 7.8, c1, c2, 3, 1.4); b.push([x, y, 0, .4, 1.4, .4, C.gold]); g.push([x, 4.8, 3.8, 1.3, 1.8, .2, GLASS]); }
      b.push([0, .5, 0, 9, 7.6, 7, SL], [0, 8.1, 0, 10, .9, 8, SD]); crow(b, -4, 4, 3.4, 9, SL, 2.65); b.push([0, .7, 3.4, 4.4, 4.6, .5, DOOR], [0, 5.6, 3.5, 3.4, 1.4, .4, c1]); flagAt(b, 0, 9, 0, c1);
      for (const x of [-12.5, 12.5]) { b.push([x, 1.6, 2.45, 3, 3.8, .3, c1], [x, 1, 2.45, 1.4, .8, .3, c1], [x, 3, 2.6, 1.1, 1.1, .2, C.gold]); }
      for (const x of [-7.6, 7.6]) { b.push([x, 1.4, 2.7, .5, 2.6, .5, DOOR]); g.push([x, 4, 2.7, 1, 1.1, 1, '#ffb13d']); }
      return { b, g };
    },
    mol(c1, c2) {
      const b = [[0, 0, 0, 18.8, .6, 18.8, '#8a6a3c']], g = [];
      b.push([-4.6, .6, -4.4, 9, .3, 9, '#a9a391'], [-4.6, .6, -4.4, 7.6, 5, 7.6, W1], [-4.6, 5.6, -4.4, 6.6, 4.4, 6.6, W2], [-4.6, 10, -4.4, 7.6, .8, 7.6, DOOR]); pyr(b, -4.6, 10.8, -4.4, 6.8, 6.8, c1, c2, 3, 1.4);
      b.push([-4.6, .6, -.45, 2.2, 3.4, .3, DOOR], [-4.6, 9.8, -1.2, 1.3, 1.3, 2.4, DOOR]); g.push([-6.6, 6.6, -1, 1.2, 1.5, .2, GLASS], [-2.6, 6.6, -1, 1.2, 1.5, .2, GLASS], [-.75, 2.6, -4.4, .2, 1.6, 1.4, GLASS]);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) b.push([1.4 + i * 2.2, .6, 2 + j * 2.7, 1.3, 1.9 + ((i + j) & 1) * .5, 1.5, (i + j) & 1 ? '#f0c53f' : '#e2ae2c']);
      for (let i = 0; i < 4; i++) b.push([2.4 + i * 2, .6, -7.6 + (i & 1) * 1, 1.4, 1, 1.4, i & 1 ? '#5fb548' : '#e8703a']);
      b.push([-6.4, .6, 5.2, 3.6, 2.2, 2.6, '#e8c24a'], [-6.4, 2.8, 5.2, 2.6, 1.1, 2, '#f3d466'], [-2.4, .6, 6.8, 2.2, 1.5, 3, '#ffb3c4'], [-2.4, .9, 8.6, 1.5, 1.2, .8, '#ff9ab2'], [-3, 2, 8, .5, .6, .4, '#ff9ab2'], [-1.8, 2, 8, .5, .6, .4, '#ff9ab2']);
      for (const x of [-8.6, -4.4, -.2, 4, 8.6]) b.push([x, .6, 9, .6, 1.7, .6, C.woodL]); b.push([0, 1.6, 9, 17.6, .4, .4, C.woodL]);
      return { b, g };
    },
    mer(c1) {
      const b = [], g = [], stall = (x, z, a, fr) => { b.push([x, 0, z, 9, .6, 9, '#c9bfa8'], [x, .6, z + 1.4, 6.6, 1.8, 2.6, C.woodL]); for (const s of [-1, 1]) b.push([x + s * 3.3, .6, z - 2.6, .5, 5.8, .5, DOOR], [x + s * 3.3, .6, z + 2.9, .5, 4.8, .5, DOOR]); for (let i = 0; i < 5; i++) { const c = i & 1 ? '#fff8ea' : a, X = x - 3.2 + i * 1.6; b.push([X, 6.2, z - 1.6, 1.6, .7, 3.4, c], [X, 5.6, z + 1.4, 1.6, .7, 3, c], [X, 4.7, z + 3.1, 1.6, 1.1, .5, c]); } for (let i = 0; i < 4; i++) b.push([x - 2.4 + i * 1.6, 2.4, z + 1.4, 1.1, 1, 1.6, fr[i % fr.length]]); g.push([x, 4.3, z - 1, .9, .9, .9, GLASS]); };
      stall(-5, -10, c1, ['#ff5a4a', '#ffc83d', '#7ccf4a']); stall(-5, 10, '#ff9a2a', ['#7ccf4a', '#b06cff', '#ff5a4a']); stall(5, 10, '#3fb7a5', ['#ffc83d', '#ff8a5a']);
      b.push([-5, 0, 0, 9, .6, 9, '#c9bfa8'], [-5, .6, 0, 6, 1.5, 6, ST], [-5, 2.1, 0, 4.6, .2, 4.6, '#5cc3f2'], [-5, 2, 0, 1.3, 2.6, 1.3, SL], [-5, 4.6, 0, 2.6, .6, 2.6, ST], [-5, 5.2, 0, 1, .7, 1, '#9fe3ff'], [-.9, .6, -4.2, 1.2, 1.5, 1.2, C.wood], [-9, .6, 4, 1.4, 1.2, 1.4, C.woodL]);
      return { b, g };
    },
    cal(c1, c2) {
      const b = [], g = [], hs = (x, wall, a, e, t) => { b.push([x, 0, 0, 9.2, .5, 9.2, '#7fbf5a'], [x, .5, -.6, 7, 4.4 + t, 6, wall]); const y = 4.9 + t; for (let i = 0; i < 4; i++) b.push([x, y + i * 1.1, -.6, 8 - i * 2.1, 1.1, 7.4 - (i ? .3 : 0), i & 1 ? e : a]); b.push([x - 1.4, .5, 2.5, 1.7, 2.9, .3, DOOR], [x + 2, y + 1.6, -2, 1.3, 3.2, 1.3, '#a8574a'], [x + 2, y + 4.6, -2, 1.7, .5, 1.7, SD], [x - 1.4, .5, 3.6, 1.8, .2, 1.8, SL], [x + 2.6, .5, 3.7, 2, 1.2, 1, '#3f9e45'], [x + 2.2, 1.6, 3.7, .6, .6, .6, '#ff6fae'], [x + 3, 1.6, 3.7, .6, .6, .6, '#ffe36e']); g.push([x + 1.6, 2.2, 2.45, 1.5, 1.5, .2, GLASS], [x, y + .5, 3.15, 1.1, 1.2, .2, GLASS]); };
      hs(-10, '#fbe6c0', c1, c2, 0); hs(0, '#f3c9b0', '#e8963a', '#c9761f', 1.1); hs(10, '#d9e8f2', c2, c1, .3); return { b, g };
    },
    far(c1) {
      const b = [[0, 0, 0, 18.8, .6, 8.8, '#a3a7b3'], [-5, .6, 0, 7.4, 1.3, 7.4, SD]], g = []; let y = 1.9; for (let i = 0; i < 5; i++) { const w = 5.6 - i * .45; b.push([-5, y, 0, w, 1.9, w, i & 1 ? c1 : '#fdfaf2']); y += 1.9; }
      b.push([-5, y, 0, 5.8, .6, 5.8, SD]); g.push([-5, y + .6, 0, 2.8, 2.2, 2.8, '#fff0a0']); for (const a of [-1, 1]) for (const e of [-1, 1]) b.push([-5 + a * 1.7, y + .6, e * 1.7, .4, 2.2, .4, SD]); b.push([-5, y + 2.8, 0, 4.4, .9, 4.4, c1], [-5, y + 3.7, 0, 2.6, .9, 2.6, c1], [-5, y + 4.6, 0, .6, 1.2, .6, C.gold]);
      b.push([4.6, .6, -.6, 6, 3.4, 5, W1], [4.6, 4, -.6, 7, 1, 6, c1], [4.6, 5, -.6, 4.8, 1, 6, c1], [4.6, 6, -.6, 2.4, .8, 6, c1], [3.4, .6, 2, 1.6, 2.5, .3, DOOR], [8.4, .6, 2.6, 1.2, 1.4, 1.2, C.wood], [1, .6, 3, 1.6, .9, 1.4, SL]); g.push([6, 1.9, 1.95, 1.4, 1.3, .2, GLASS]); return { b, g };
    }
  };
  // What is left of a cell after a hit: it tells which building it was, not where the rest is.
  const K0 = '#4a403a', K1 = '#35302e', baseR = [[0, 0, 0, 9.4, .5, 9.4, '#5b4d42'], [2.6, .5, -2.8, 2, .9, 1.6, K0], [-3, .5, 3, 1.7, .8, 2, K1]];
  const RUIN = {
    cas: (c1, c2) => baseR.concat([[-1.6, .5, -1.4, 5, 4.4, 3, ST], [-3, 4.9, -1.4, 1.6, 1.6, 2.6, SL], [.2, 4.9, -1.4, 1.3, .8, 2.4, SD], [2.6, .5, 1.6, 3, 1.4, 3, c1], [2.6, 1.9, 1.6, 1.9, 1.1, 1.9, c2], [-2.6, .5, 2, 1.6, 1.4, 1.6, SL]]),
    mur: c1 => baseR.concat([[0, .5, -.6, 7.6, 2.4, 2.8, ST], [-2.4, 2.9, -.6, 2.8, 2, 2.6, SL], [-3, 4.9, -.6, 1.2, 1.1, 1.2, SL], [2.6, 2.9, -.6, 1.6, .8, 2.4, SD], [1.4, .5, 2.6, 2.6, 1.3, 1.6, SD], [-1.6, .7, 1.4, 2, 2.6, .3, c1]]),
    mol: c1 => baseR.concat([[-2, .5, -1.8, 4, 3.4, 3.4, W1], [-3, 3.9, -2.2, 1.8, 1.4, 2, W2], [1.6, .6, 1.4, 7, .6, 1.1, C.wood], [1.9, .5, 2.2, 4.6, .4, 1.4, '#fff6dd'], [2.8, .5, -2, 1.3, 2, 1.3, '#d9a52c'], [-1.8, .5, 2.6, 2.4, .9, 2, c1]]),
    mer: c1 => baseR.concat([[-3.2, .5, -2.6, .5, 5, .5, DOOR], [2.8, .5, -2.6, .5, 3, .5, DOOR], [-1.6, 3.9, -1.8, 1.4, .6, 3.4, c1], [-.2, 3.4, -1.8, 1.4, .6, 3.4, '#fff8ea'], [1.2, 2.8, -1.8, 1.4, .6, 3.4, c1], [0, .5, 1.9, 5, 1.2, 2, C.woodL], [-1.2, 1.7, 1.9, 1.1, 1, 1.1, '#ff5a4a'], [.6, 1.7, 1.9, 1.1, 1, 1.1, '#7ccf4a'], [2.6, .5, 3.6, 1, 1, 1, '#ffc83d']]),
    cal: (c1, c2) => baseR.concat([[-1.6, .5, -2, 5, 3.8, 1.1, '#fbe6c0'], [-3.6, .5, -.2, 1.1, 2.6, 3, '#f3c9b0'], [2.4, .5, -1.8, 1.4, 5.2, 1.4, '#a8574a'], [1.2, .5, 1.4, 4.2, .8, 3, c1], [.6, 1.3, 1.6, 2.6, .7, 2.4, c2], [-1.6, 2, -1.4, 1.4, 1.4, .2, '#7fc8f0']]),
    far: c1 => baseR.concat([[-1.8, .5, -1.4, 4.4, 1.7, 4.4, '#fdfaf2'], [-1.8, 2.2, -1.4, 4, 1.7, 4, c1], [-2.6, 3.9, -1.6, 2, 1.2, 3, '#fdfaf2'], [2.6, .5, 1.8, 2.6, 2.4, 2.6, '#fdfaf2'], [2.6, .9, 3.3, 1.8, 1.6, .4, c1], [2.4, .5, -2.4, 1.6, 1.2, 1.6, '#fff0a0']])
  };
  const DEBC = { cas: ['#b4b8c5', '#ccd0da'], mur: ['#b4b8c5', '#8f94a3'], mol: ['#f7ead0', '#f0c53f'], mer: ['#fff8ea', '#ff9a2a'], cal: ['#fbe6c0', '#a8574a'], far: ['#fdfaf2', '#fff0a0'] };
  const sheep = [[0, 1.4, 0, 3.4, 2.6, 4.6, '#fdfaf2'], [0, 2.6, 2.7, 1.9, 1.9, 1.7, '#4a4a55'], [0, 4, 2.4, 2.2, .8, 1.5, '#fdfaf2'], [1, 0, 1.4, .8, 1.6, .8, '#4a4a55'], [-1, 0, 1.4, .8, 1.6, .8, '#4a4a55'], [1, 0, -1.4, .8, 1.6, .8, '#4a4a55'], [-1, 0, -1.4, .8, 1.6, .8, '#4a4a55']];
  const bunny = [[0, .4, 0, 2.2, 2, 2.8, '#f6f7fb'], [0, 1.9, 1.5, 1.8, 1.7, 1.6, '#f6f7fb'], [.5, 3.5, 1.3, .5, 1.8, .5, '#ffd3de'], [-.5, 3.5, 1.3, .5, 1.8, .5, '#ffd3de'], [0, .8, -1.6, 1, 1, .8, '#ffffff'], [.5, 2.6, 2.3, .4, .4, .2, '#333'], [-.5, 2.6, 2.3, .4, .4, .2, '#333']];
  const fox = [[0, 1.2, 0, 2.2, 2, 4, '#e8803a'], [0, 2.2, 2.4, 2.1, 1.8, 1.8, '#e8803a'], [0, 2.3, 3.5, 1, .9, .8, '#fff1df'], [.7, 4, 2.2, .6, .9, .6, '#c25f1f'], [-.7, 4, 2.2, .6, .9, .6, '#c25f1f'], [0, 1.6, -2.8, 1.4, 1.4, 2, '#e8803a'], [0, 1.6, -4, 1.1, 1.1, .8, '#fff1df'], [.7, 0, 1.3, .7, 1.3, .7, '#4a2e1a'], [-.7, 0, 1.3, .7, 1.3, .7, '#4a2e1a'], [.7, 0, -1.3, .7, 1.3, .7, '#4a2e1a'], [-.7, 0, -1.3, .7, 1.3, .7, '#4a2e1a']];
  const snowPine = [[0, 0, 0, 1.4, 2, 1.4, C.trunkD], [0, 2, 0, 6, 1.6, 6, '#2c7a58'], [0, 3.4, 0, 5, .5, 5, '#f4f9ff'], [0, 3.9, 0, 4.2, 1.6, 4.2, '#35906a'], [0, 5.3, 0, 3.2, .5, 3.2, '#f4f9ff'], [0, 5.8, 0, 2.2, 1.6, 2.2, '#2c7a58'], [0, 7.4, 0, 1.2, .8, 1.2, '#f4f9ff']];
  const snowman = [[0, 0, 0, 3.4, 2.8, 3.4, '#fdfeff'], [0, 2.8, 0, 2.6, 2.2, 2.6, '#f1f6fc'], [0, 3, 0, 2.9, .6, 2.9, '#ff5a4a'], [0, 5, 0, 2.6, .4, 2.6, '#2b2f45'], [0, 5.4, 0, 1.7, 1.3, 1.7, '#2b2f45'], [0, 3.9, 1.6, .5, .5, 1, '#ff9a2a'], [.6, 4.3, 1.32, .4, .4, .1, '#222'], [-.6, 4.3, 1.32, .4, .4, .1, '#222']];
  const mush = [[0, 0, 0, 1, 1.8, 1, '#f1e8d8'], [0, 1.8, 0, 3, 1.2, 3, '#7a6cff'], [0, 3, 0, 1.8, .6, 1.8, '#a79bff'], [2, 0, 1, .7, 1, .7, '#f1e8d8'], [2, 1, 1, 1.7, .8, 1.7, '#4fd0c0']];
  const log = [[0, 0, 0, 5, 1.7, 1.8, C.wood], [2.55, .2, 0, .2, 1.3, 1.4, '#d9b98a'], [-1, 1.7, 0, 1.2, .7, 1.2, '#6fc04a']];
  const chest = [[0, 0, 0, 5.4, 2.4, 3.6, '#9a5a26'], [0, 2, 0, 5.7, .5, 3.9, C.gold], [0, 2.4, -2, 5.4, 2.8, .9, '#7d451a'], [0, 2.3, 0, 4.6, .9, 2.8, '#ffe07a'], [1, 3.1, .3, 1, .9, 1, '#fff2b0'], [-1.1, 3.1, -.2, 1, .8, 1, '#ff5a8a'], [0, .9, 1.9, 1, 1.1, .3, C.gold], [-2, 0, 0, .7, 2.5, 3.9, C.goldD], [2, 0, 0, .7, 2.5, 3.9, C.goldD]];
  const crater = [[0, 0, 0, 7.4, .22, 4.4, '#8a613d'], [0, 0, 0, 4.4, .22, 7.4, '#8a613d'], [0, 0, 0, 6, .24, 6, '#8a613d'], [0, .1, 0, 5.4, .2, 3.2, '#5f3f25'], [0, .1, 0, 3.2, .2, 5.4, '#5f3f25'], [0, .2, 0, 3.2, .16, 3.2, '#452c19'], [3.6, 0, 1.9, 1.2, .8, 1.2, '#9a7048'], [-3.3, 0, 2.6, 1.1, .7, 1.1, '#9a7048'], [-2.7, 0, -3.3, 1.3, .8, 1, '#9a7048'], [2.9, 0, -3, 1, .6, 1.1, '#9a7048'], [.5, .3, -.3, 1.9, 1.3, 1.7, '#4b4e58'], [.2, 1.3, -.2, 1.1, .5, 1, '#6a6f7d']];

  /* ---------- three skies. Nothing of the main game's island is used: the game builds its own ---------- */
  const THEMES = {
    prado: { g: ['#7fcb52', '#74c149'], line: '#5a9e38', ring: ['#ead9ae', '#e0cd9c'], out: ['#6fbb45', '#66b03f'], dirt: ['#8d5b34', '#7d4f2c'], rock: ['#8a8e9c', '#777b89', '#666a78'], lab: '#7a5a2c', cl: ['#ffffff', '#d3e4fb'], hi: '#ffe58a', row: '#a9d4ff', trees: [VOX.M.tree(C.leaf, C.leafL, 0), VOX.M.tree(C.leafD, C.leaf, 1), VOX.M.pine(1)], lamp: 0,
      deco: [VOX.M.flower('#ff6fae').concat(VOX.M.flower('#ffe36e').map(b => [b[0] + 2.6, b[1], b[2] + 1.6].concat(b.slice(3)))), VOX.M.bush(C.leaf, C.leafL), VOX.M.rock().map(b => b.slice(0, 3).map(v => v * .8).concat(b.slice(3, 6).map(v => v * .8), b[6])), VOX.M.tree(C.leaf, C.leafL, 0).map(b => b.slice(0, 6).map(v => v * .62).concat(b[6])), sheep], hop: 4 },
    nieve: { g: ['#eef4fb', '#e0eaf5'], line: '#b9cbe0', ring: ['#a9835c', '#9b774f'], out: ['#f2f7fc', '#e6eef7'], dirt: ['#6e6a7c', '#5f5b6d'], rock: ['#8d9bb8', '#7886a5', '#66738f'], lab: '#fff3dc', cl: ['#fff6f2', '#ecd5e6'], hi: '#ffe58a', row: '#ffc9b8', trees: [snowPine, snowPine, VOX.M.deadTree()], lamp: 1,
      deco: [snowPine.map(b => b.slice(0, 6).map(v => v * .8).concat(b[6])), snowman, [[0, 0, 0, 4, 2.2, 3.4, '#8d9bb8'], [.3, 2.2, 0, 3.2, .8, 2.8, '#ffffff']], [[0, 0, 0, 5, .9, 4, '#ffffff'], [.6, .9, .3, 3, .7, 2.4, '#f4f9ff']], bunny], hop: 4 },
    noche: { g: ['#4f9f74', '#48946b'], line: '#2f6e54', ring: ['#8a83b0', '#7f78a4'], out: ['#418c66', '#3b815e'], dirt: ['#4d3d55', '#43354b'], rock: ['#565a78', '#484c69', '#3c3f5a'], lab: '#ffe9b0', cl: ['#c3d0ff', '#94a6ea'], hi: '#ffe08a', row: '#dfe7ff', trees: [VOX.M.tree('#2c6f63', '#3f8f7c', 0), VOX.M.pine(1), VOX.M.tree('#5b4a8e', '#7a66b8', 0)], lamp: 1,
      deco: [mush, VOX.M.bush('#2c6f63', '#3f8f7c'), log, VOX.M.crystal().map(b => b.slice(0, 6).map(v => v * .8).concat(b[6])), fox], hop: 4 }
  };
  const SKY = {
    prado: { name: 'Pradera', sky: ['#3fa4f5', '#dff3ff'], sun: [0xfff2d6, 2.5], hemi: [0xeaf5ff, 0x9a8a66, 1.6], cloud: 0xffffff, seed: 21 },
    nieve: { name: 'Nevada', sky: ['#5a5fb8', '#ffc9b0'], sun: [0xffe0c4, 2.1], hemi: [0xe6e4ff, 0x8a86a8, 1.75], cloud: 0xe9d9f0, seed: 33 },
    noche: { name: 'Noche', sky: ['#0d1440', '#4a4a92'], sun: [0xd3dcff, 2.3], hemi: [0xb6c0ff, 0x5a5590, 2.3], cloud: 0x7f8bd0, seed: 47 }
  };
  for (const k in SKY) {
    const s = SKY[k], th = THEMES[k];
    G.addMap('arena_nubes_' + k, {
      arena: 1, name: 'Batalla entre Nubes', sky: s.sky, sun: s.sun, hemi: s.hemi, cloud: s.cloud, seed: s.seed, size: [36, 24], land: { pow: 60, noise: 0 },
      goal: { x: -30, z: -30 }, homes: { N: [10, 10], S: [20, 10] }, halfNames: ['', ''], paths: { N: [[.5, .5], [35.5, .5]] },
      col: { path: ['#888', '#888'], bed: '#000', dirt: th.dirt, dirtRock: '#888', stone: ['#777', '#777', '#666'], plaza: '#888', rock: () => '#888', grass: () => '#888' },
      build() {
        const K = G.mapKit, S = K.S; K.kind.fill(0); K.bridge.fill(0);
        // little islands far below, each with something on it
        for (let i = 0; i < 16; i++) {
          const x = -24 + (i % 8) * 12 + h2(i, 1) * 8, z = (i < 8 ? -16 : 20) + h2(i, 2) * 14, y = -15 - h2(i, 3) * 12, w = 3 + h2(i, 4) * 4, d = 2.6 + h2(i, 5) * 3;
          S.push([x, y, z, w, .6, d, th.out[i & 1]], [x, y - 1.2, z, w * .86, 1.2, d * .86, th.dirt[0]], [x, y - 2.6, z, w * .6, 1.4, d * .6, th.rock[0]], [x, y - 3.8, z, w * .32, 1.2, d * .32, th.rock[1]]);
          if (i % 3 === 0) VOX.put(S, VOX.M.house(i & 1 ? C.red : C.blue, i & 1 ? C.redD : C.blueD), x, y + .6, z, .17, i & 3); else for (let j = 0; j < 3; j++) VOX.put(S, th.trees[(i + j) % 3], x - w * .3 + j * w * .3, y + .6, z + (h2(i, j + 7) - .5) * d * .5, .12 + h2(i, j) * .06, j);
        }
      },
      extras(grp, anim) {
        if (k === 'noche' || k === 'nieve') {                                                  // stars that blink, or snow that falls
          const n = k === 'noche' ? 150 : 170, pos = new Float32Array(n * 3), sn = k === 'nieve'; for (let i = 0; i < n; i++) { pos[i * 3] = -14 + h2(i, 1) * 64; pos[i * 3 + 1] = sn ? h2(i, 2) * 22 - 6 : -34 - h2(i, 2) * 10; pos[i * 3 + 2] = -22 + h2(i, 3) * 66; }
          const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); const m = new T.PointsMaterial({ color: sn ? 0xffffff : 0xfff3c8, size: sn ? .17 : .42, transparent: true, opacity: .85, depthWrite: false }), p = new T.Points(g, m); p.frustumCulled = false; grp.add(p);
          anim.push((t, dt) => { if (sn) { for (let i = 0; i < n; i++) { pos[i * 3 + 1] -= dt * (.8 + h2(i, 5)); pos[i * 3] += Math.sin(t + i) * dt * .3; if (pos[i * 3 + 1] < -7) pos[i * 3 + 1] = 16; } g.attributes.position.needsUpdate = true; } else m.opacity = .65 + Math.sin(t * 1.7) * .2; });
        } else {                                                                              // balloons drifting by, far below
          const L = []; for (let i = 0; i < 5; i++) { const b = VOX.mesh([[0, 0, 0, 2.2, 1.5, 2.2, C.wood], [0, 3.4, 0, 6, 1.6, 6, ['#ff5a4a', '#ffc83d', '#4f8dff', '#ff6fae', '#7ccf4a'][i]], [0, 5, 0, 7.6, 3.4, 7.6, ['#ff5a4a', '#ffc83d', '#4f8dff', '#ff6fae', '#7ccf4a'][i]], [0, 5.6, 0, 7.8, 1.4, 7.8, '#fff8ea'], [0, 8.4, 0, 5, 1.2, 5, ['#d9483b', '#e09a1a', '#3b6fd9', '#d13f83', '#5fb548'][i]], [.9, 1.5, .9, .2, 2, .2, C.woodD], [-.9, 1.5, -.9, .2, 2, .2, C.woodD]], .22); b.castShadow = false; b.userData = { x: h2(i, 1) * 60 - 12, z: -8 + i * 9, y: -9 - h2(i, 2) * 5, v: .3 + h2(i, 3) * .4 }; grp.add(b); L.push(b); }
          anim.push(t => { for (const b of L) { const u = b.userData; b.position.set(((u.x + 14 + t * u.v) % 64) - 14, u.y + Math.sin(t * .6 + u.x) * .5, u.z); } });
        }
      }
    });
  }

  /* ---------- styles and the few things drawn over the sky ---------- */
  const css = document.createElement('style');
  css.textContent = `
#arc.nb #arcInfo{gap:6px;margin-right:0;flex-wrap:nowrap}
.nbc{display:flex;align-items:center;gap:7px;padding:3px 9px 3px 11px;border-radius:14px;background:var(--panel);border:2px solid var(--c);font-weight:800;font-size:15px;white-space:nowrap;box-shadow:0 3px 0 rgba(8,12,30,.35)}
.nbc>b{max-width:86px;overflow:hidden;text-overflow:ellipsis}
.nbc .ok{color:#7dea7d;font-size:13px;margin-left:-3px}
.nbi{position:relative;display:inline-block;width:34px;height:34px;background:center/118% no-repeat}
.nbi.x{filter:grayscale(1) brightness(.55);opacity:.75}
.nbi.x::after{content:"";position:absolute;inset:5px;background:linear-gradient(45deg,transparent 43%,#ff5a4a 43% 57%,transparent 57%),linear-gradient(-45deg,transparent 43%,#ff5a4a 43% 57%,transparent 57%);filter:none}
.nbi.x{filter:none;opacity:1}.nbi.x{background-blend-mode:luminosity;background-color:rgba(10,14,34,.55);border-radius:8px}
.nbi.x.new{animation:nbX .7s}
.nbi.f::before{content:"";position:absolute;right:0;top:0;width:10px;height:10px;border-radius:50%;background:#ff8a2a;border:2px solid #1b2444}
@keyframes nbX{0%{transform:scale(1.9) rotate(-12deg)}60%{transform:scale(.9)}100%{transform:none}}
.nbt{padding:4px 13px;border-radius:14px;background:rgba(10,16,40,.7);font-weight:800;font-size:15px;white-space:nowrap;text-align:center;line-height:1.15;min-width:74px}
.nbt small{display:block;font-size:11.5px;color:var(--mute);font-weight:700}
.nbt.hot{background:#c8432f}.nbt.hot small{color:#ffd9cf}
#arc.nb #arcTip{bottom:auto;top:calc(var(--nbT,52px) + 6px);padding:6px 16px;font-size:14.5px}
#arc.nb #arcToasts{top:calc(var(--nbT,52px) + 42px)}
#arc.nb #arcBanner{top:30%}
#arc.nb #arcActs{gap:9px;bottom:calc(12px + env(safe-area-inset-bottom,0px));width:auto;flex-wrap:nowrap;transition:transform .3s,opacity .3s}
#arc.nb.quiet #arcActs{transform:translate(-50%,130%);opacity:0;pointer-events:none}
#arc.nb.quiet .ab{pointer-events:none}
#arc.nb .ab{width:74px;height:74px;border-radius:19px;justify-content:flex-end;padding-bottom:6px;overflow:visible}
#arc.nb .ab::before{content:"";position:absolute;left:50%;top:3px;width:48px;height:48px;margin-left:-24px;background:var(--ic,none) center/contain no-repeat}
#arc.nb .ab b{font-size:13px;white-space:nowrap}
#arc.nb .ab i{position:absolute;right:-6px;top:-6px;min-width:24px;height:24px;border-radius:99px;background:var(--gold);color:#3a2500;font-size:14px;display:grid;place-items:center;padding:0 5px;box-shadow:0 2px 0 rgba(8,12,30,.4)}
#arc.nb .ab i:empty{display:none}
#arc.nb .ab.arm{border-color:var(--gold);background:#7a5200;animation:abRdy .5s infinite alternate}
#arc.nb .ab.big{width:auto;min-width:138px;padding:0 18px;justify-content:center;background:linear-gradient(#ffd766,#ffb92e);border-color:#fff0b8;color:#3a2500;box-shadow:0 5px 0 #b9831a}
#arc.nb .ab.big::before{display:none}#arc.nb .ab.big kbd{color:#7a5200}
#arc.nb .ab.big b{font-size:21px}
#arc.nb .ab.big i{position:static;background:none;box-shadow:none;color:#7a5200;height:auto;font-size:15px;letter-spacing:3px;padding:0 0 0 3px}
#arc.nb .ab.big.off{background:#3c4778;border-color:rgba(255,255,255,.22);color:#c9d3f5;box-shadow:0 5px 0 #1d2647;filter:none;opacity:1}#arc.nb .ab.big.off i{color:var(--gold)}#arc.nb .ab.big.off kbd{color:#8f9bd0}
#arc.nb .ab.big.rdy{animation:nbGo .7s infinite alternate}
#arc.nb .ab.mid{width:auto;min-width:112px;padding:0 14px;justify-content:center}#arc.nb .ab.mid::before{display:none}#arc.nb .ab.mid b{font-size:16.5px}
#arc.nb .ab.got{animation:nbX .8s}
@keyframes nbGo{from{box-shadow:0 5px 0 #b9831a,0 0 0 0 rgba(255,215,102,0)}to{box-shadow:0 5px 0 #b9831a,0 0 0 9px rgba(255,215,102,.4)}}
#nbLab{position:absolute;left:0;top:0;pointer-events:none;display:none;z-index:2}
#nbLab.on{display:block}
#nbLab b{position:absolute;transform:translate(-50%,-50%);background:#fff;color:#1b2444;border-radius:12px;padding:3px 12px;font-size:20px;font-weight:800;box-shadow:0 4px 0 rgba(8,12,30,.4)}
#nbLab.bad b{background:#c6cbdc;color:#5d6480}
#nbHand{position:absolute;left:0;top:0;pointer-events:none;display:none;z-index:2;font-size:46px;line-height:1;margin:-6px 0 0 -16px;filter:drop-shadow(0 3px 4px rgba(10,16,40,.6))}
#nbHand.on{display:block}
#nbVig{position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .7s;box-shadow:inset 0 0 90px 24px rgba(255,80,60,.8);display:none}
#arc.nb #nbVig{display:block}#nbVig.on{opacity:1;transition:none}#nbVig.gold{box-shadow:inset 0 0 90px 24px rgba(255,205,80,.8)}
#nbVer{position:absolute;left:50%;bottom:calc(14px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);display:none;z-index:3;pointer-events:auto}
#nbVer.on{display:block}
#arc.nb .nbv{display:inline-block;min-width:76px;text-align:right}
#arc.nb .nbs{display:flex;justify-content:center;gap:2px;margin:8px 0 0}
#arc.nb.over .nbc.m0,#arc.nb.over .nbt{visibility:hidden}
@media (orientation:portrait){
  #arc.nb #arcActs{bottom:calc(12px + env(safe-area-inset-bottom,0px))}
  #arc.nb .nbc.m0{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(100px + env(safe-area-inset-bottom,0px))}
  #arc.nb.quiet .nbc.m0{bottom:calc(14px + env(safe-area-inset-bottom,0px))}#arc.nb .nbc.m0{transition:bottom .3s}
  #arc.nb .nbc.m1{order:1}#arc.nb .nbt{order:2}
}
@media (max-width:430px),(max-height:520px){#nbVig{box-shadow:inset 0 0 46px 9px rgba(255,80,60,.8)}#nbVig.gold{box-shadow:inset 0 0 46px 9px rgba(255,205,80,.8)}}
@media (max-width:430px){#arc.nb #arcTop{gap:5px}#arc.nb #arcInfo{gap:5px;justify-content:space-between}.nbi{width:27px;height:30px}.nbc{font-size:13.5px;padding:3px 5px 3px 8px;gap:1px}.nbc>b{max-width:56px;margin-right:3px}.nbt{padding:4px 7px;font-size:13px;min-width:58px}.nbt small{font-size:10.5px}#arc.nb .ab{width:68px;height:72px}#arc.nb .ab.big{min-width:118px;padding:0 12px}#arc.nb #arcActs{gap:7px}}
@media (max-width:375px){.nbi{width:24px;height:28px}.nbc>b{max-width:48px}}
@media (max-height:520px){
  .nbi{width:27px;height:27px}.nbc{font-size:13.5px;padding:2px 8px;gap:4px}.nbt{padding:2px 10px;font-size:13.5px}.nbt small{font-size:10.5px}
  #arc.nb .ab{width:60px;height:60px;border-radius:16px;padding-bottom:4px}#arc.nb .ab::before{width:37px;height:37px;margin-left:-19px}#arc.nb .ab b{font-size:11.5px}#arc.nb .ab.big{min-width:112px}#arc.nb .ab.big b{font-size:18px}#arc.nb .ab.big i{font-size:13px}#arc.nb .ab.mid{min-width:92px}#arc.nb .ab.mid b{font-size:15px}
  #arc.nb #arcActs{left:calc(10px + env(safe-area-inset-left,0px));transform:none;bottom:calc(8px + env(safe-area-inset-bottom,0px))}#arc.nb.quiet #arcActs{transform:translateY(130%)}
  #arc.nb #arcTip{font-size:13px;padding:4px 13px}#arc.nb #arcOv dl{font-size:13px;gap:1px 10px}
}`;
  document.head.appendChild(css);
  const $ = s => document.querySelector(s), arcEl = $('#arc');
  const mkEl = (tag, id, html) => { const e = document.createElement(tag); e.id = id; e.innerHTML = html || ''; arcEl.insertBefore(e, $('#arcOv')); return e; };
  const labEl = mkEl('div', 'nbLab', '<b></b>'), handEl = mkEl('div', 'nbHand', '👆'), vigEl = mkEl('div', 'nbVig'), verEl = mkEl('button', 'nbVer', 'Volver a los resultados');
  verEl.className = 'btn'; verEl.addEventListener('click', () => { verEl.classList.remove('on'); $('#arcOv').classList.remove('hidden'); G.sfx('click'); });
  let vigT = 0; const vig = (cls, t) => { vigEl.className = (cls || '') + ' on'; vigT = t || .15; };

  /* ---------- sounds ---------- */
  let popN = 0, burstN = 0;
  (function () {
    const s = G.synth;
    G.sfxAdd({
      nb_lift() { s.tone(420, 640, .09, 'triangle', .08); s.noise(.05, .06, 2600); },
      nb_tick() { s.tone(760, 720, .03, 'triangle', .035); },
      nb_drop() { s.noise(.09, .2, 700); s.tone(190, 90, .12, 'sine', .2); s.tone(520, 520, .04, 'triangle', .05, .03); },
      nb_turn() { s.tone(500, 760, .08, 'triangle', .07); s.tone(760, 600, .06, 'triangle', .05, .07); },
      nb_mark() { s.tone(880, 1320, .06, 'triangle', .08); s.noise(.03, .08, 5000); },
      nb_unmark() { s.tone(900, 520, .08, 'triangle', .06); },
      nb_ready() { s.arp([523, 784, 1047], 'triangle', .1, .07, .16); },
      nb_shot() { s.noise(.18, .3, 650); s.tone(190, 55, .22, 'sine', .26); s.noise(.3, .05, 3000, .05); },
      nb_puff() { const k = 1 + (popN++ % 5) * .07; s.noise(.16, .16, 1500 * k); s.tone(330 * k, 150, .12, 'sine', .07); },
      nb_wind() { s.noise(.55, .13, 1300); s.noise(.4, .07, 3200, .1); s.tone(300, 620, .5, 'sine', .03); },
      nb_hit() { const k = 1 + (burstN++ % 4) * .06; s.noise(.32, .36, 900); s.tone(150 * k, 42, .3, 'sine', .3); s.tone(1046 * k, 1568 * k, .12, 'triangle', .07, .05); },
      nb_hurt() { s.noise(.34, .34, 600); s.tone(130, 38, .34, 'sine', .3); s.tone(330, 220, .22, 'square', .05, .05); },
      nb_rise() { s.tone(160, 640, .42, 'sawtooth', .05); s.tone(240, 960, .42, 'triangle', .07); },
      nb_fall() { s.noise(.9, .4, 420); s.tone(110, 32, .8, 'sine', .32); for (let i = 0; i < 5; i++) s.noise(.1, .16, 900 - i * 120, .12 + i * .11); },
      nb_win1() { s.arp([659, 880, 1175, 1568], 'triangle', .1, .07, .18); },
      nb_lose1() { s.arp([440, 349, 262], 'triangle', .11, .12, .22); },
      nb_ping() { s.tone(1400, 2200, .12, 'sine', .11); s.tone(850, 1300, .18, 'triangle', .07); },
      nb_shield() { s.tone(380, 880, .3, 'sine', .1); s.tone(570, 1320, .34, 'sine', .06, .05); },
      nb_owl() { s.tone(440, 400, .16, 'sine', .14); s.tone(420, 330, .34, 'sine', .15, .22); },
      nb_chest() { s.arp([784, 988, 1319, 1568, 2093], 'triangle', .1, .06, .16); s.noise(.08, .1, 6000); },
      nb_aim() { s.tone(392, 392, .1, 'triangle', .07); s.tone(587, 587, .16, 'triangle', .08, .1); },
      nb_begin() { s.arp([392, 523, 659, 1047], 'triangle', .12, .11, .3); s.noise(.8, .1, 1200); }
    }, { nb_shot: 12, nb_hit: 26, nb_hurt: 45, nb_fall: [30, 30, 90], nb_drop: 8, nb_turn: 8, nb_tick: 3, nb_mark: 8, nb_chest: [15, 30, 15], nb_ping: 12 });
  })();

  /* ---------- shared pieces, built once ---------- */
  const SH = {}, geoU = b => VOX.geo(b, .1), M4 = new T.Matrix4(), QT = new T.Quaternion(), EU = new T.Euler(), V1 = new T.Vector3(), V2 = new T.Vector3(), COL = new T.Color(), C2 = new T.Color();
  const setM = (im, i, x, y, z, sx, sy, sz, ry) => { EU.set(0, ry || 0, 0); QT.setFromEuler(EU); M4.compose(V1.set(x, y, z), QT, V2.set(sx, sy, sz)); im.setMatrixAt(i, M4); };
  const OWL = [[0, 0, 0, 4.6, 5.4, 4, '#9a6b40'], [0, .4, 1.6, 3.2, 3.8, 1.2, '#e9d3a8'], [0, 5.2, .2, 5, 3.6, 4.2, '#a87848'], [1.2, 6, 2.2, 2, 2, .4, '#fff'], [-1.2, 6, 2.2, 2, 2, .4, '#fff'], [1.2, 6.4, 2.4, 1, 1.1, .4, '#23242c'], [-1.2, 6.4, 2.4, 1, 1.1, .4, '#23242c'], [0, 5.5, 2.5, .8, 1, .8, '#ffb13d'], [1.9, 8.6, 0, 1.1, 1.6, 1.1, '#7d5531'], [-1.9, 8.6, 0, 1.1, 1.6, 1.1, '#7d5531'], [1, -.5, .8, .9, .6, 1.3, '#ffb13d'], [-1, -.5, .8, .9, .6, 1.3, '#ffb13d']];
  const WING = [[3, -.3, 0, 6, .7, 3.6, '#8a5f38'], [6.6, -.2, -.3, 2.4, .6, 2.6, '#6f4a2a']];
  const BOMB = [[0, 0, 0, 3.6, 5, 5, '#2b2e3a'], [0, 0, 0, 5, 5, 3.6, '#2b2e3a'], [0, .7, 0, 5, 3.6, 5, '#343846'], [1.2, 3.2, 1.9, 1.2, 1.2, .8, '#8f97ad'], [0, 5, 0, 1.6, 1, 1.6, '#6c7385'], [.3, 6, 0, .5, 1.4, .5, '#c9a26a'], [.3, 7.2, 0, 1.1, 1.1, 1.1, '#ffc83d'], [.3, 7.5, 0, .6, 1.4, .6, '#ff7a1a']];
  const SHIELD = [[0, 3, 0, 7, 5, 1.2, '#4fa8ff'], [0, 1.6, 0, 5.4, 1.6, 1.2, '#4fa8ff'], [0, .4, 0, 3.2, 1.4, 1.2, '#4fa8ff'], [0, 8, 0, 7.6, .9, 1.5, '#ffd766'], [3.5, 3, 0, .8, 5.2, 1.5, '#ffd766'], [-3.5, 3, 0, .8, 5.2, 1.5, '#ffd766'], [0, 2, .5, 1.3, 5, .8, '#ffffff'], [0, 4.2, .5, 4, 1.3, .8, '#ffffff']];
  function shared() {
    if (SH.ok) return SH; SH.ok = 1;
    // three clumps of cotton: a low bed and a handful of puffs of different sizes, so no two cells look alike
    const ball = (x, y, z, r) => [[x, y - r, z, r * 2, r * 1.7, r * 1.25, '#dbe5fa'], [x, y - r, z, r * 1.25, r * 1.7, r * 2, '#dbe5fa'], [x, y - r * .8, z, r * 1.5, r * 1.8, r * 1.5, '#ffffff']], PF = [[[-2.6, 1.9, -2.5, 2.3], [2.3, 2.5, -2.3, 2.7], [-1.9, 3, 1.9, 2.9], [2.8, 1.7, 2.7, 2.1], [.2, 3.5, -.3, 2.1], [-3.6, 1.2, .2, 1.5]], [[-2.3, 2.6, -2.2, 2.8], [2.7, 1.8, -2.7, 2.2], [2.1, 3.1, 1.7, 2.9], [-2.8, 1.8, 2.7, 2.2], [-.3, 3.4, .1, 2], [3.7, 1.2, -.3, 1.4]], [[-2.8, 1.7, -2.6, 2.1], [1.8, 2.9, -1.9, 3], [-2.1, 2.5, 2.1, 2.7], [2.7, 2, 2.6, 2.3], [-.8, 3.3, -.5, 1.9], [.3, 1.2, 3.8, 1.3]]];
    SH.clouds = PF.map(L => geoU(L.reduce((o, q) => o.concat(ball(q[0], q[1], q[2], q[3])), [[0, -1.2, 0, 10, 1.7, 10, '#b6c6ea']])));
    SH.glow = new T.MeshBasicMaterial({ vertexColors: true });
    SH.flame = geoU([[0, 0, 0, 2.8, 3, 2.8, '#ff6a1a'], [0, 2.4, 0, 1.9, 2.2, 1.9, '#ff9a2a'], [0, 4, 0, 1, 1.6, 1, '#ffe07a'], [1.7, 0, 1, 1.3, 2, 1.3, '#ff8a1a'], [-1.6, 0, -.9, 1.2, 1.6, 1.2, '#ffb13d']]);
    SH.puff = new T.BoxGeometry(1, 1, 1); SH.smokeM = new T.MeshBasicMaterial({ color: 0x4c4c58, transparent: true, opacity: .5, depthWrite: false });
    SH.tile = new T.PlaneGeometry(.94, .94); SH.tile.rotateX(-PI / 2); SH.tileM = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .62, depthWrite: false });
    const cor = (c, r, w, y, l) => { const o = []; for (const a of [-1, 1]) for (const b of [-1, 1]) o.push([a * (r - l / 2 + w / 2), y, b * r, l, w, w, c], [a * r, y, b * (r - l / 2 + w / 2), w, w, l, c]); return o; };
    SH.target = geoU(cor('#ff4a3d', 4.4, 1.1, 0, 3).concat([[0, 0, 0, 2, .9, 2, '#ff4a3d'], [0, .5, 0, 1, .8, 1, '#ffffff']])); SH.targetB = geoU(cor('#ffb92e', 4.4, 1.1, 0, 3).concat([[0, 0, 0, 1.6, .8, 1.6, '#ffb92e']]));
    SH.dart = geoU([[0, 0, 0, 1.2, 1.2, 1.2, '#ffffff'], [0, 1, 0, 2.6, 1.4, 2.6, '#ff4a3d'], [0, 2.4, 0, 4, 1.4, 4, '#ff4a3d'], [0, 3.8, 0, 2, 2.6, 2, '#ffffff']]);
    SH.ball = geoU([[0, -1.9, 0, 3, 3.8, 3.8, '#5a5e6b'], [0, -1.9, 0, 3.8, 3.8, 3, '#5a5e6b'], [0, -1.5, 0, 3.8, 3, 3.8, '#6a6f7d'], [.8, .6, 1.4, 1, 1, .8, '#aab0c0']]); SH.bomb = geoU(BOMB.map(b => [b[0] * 1.35, (b[1] - 2.5) * 1.35, b[2] * 1.35, b[3] * 1.35, b[4] * 1.35, b[5] * 1.35, b[6]]));
    SH.owl = geoU(OWL); SH.wing = geoU(WING); SH.crater = geoU(crater); SH.chest = geoU(chest);
    SH.dome = new T.SphereGeometry(1, 20, 10, 0, PI * 2, 0, PI / 2); SH.domeM = new T.MeshBasicMaterial({ color: 0x7fc4ff, transparent: true, opacity: .26, depthWrite: false, side: T.DoubleSide }); SH.domeL = new T.SphereGeometry(1.004, 10, 4, 0, PI * 2, 0, PI / 2); SH.domeW = new T.MeshBasicMaterial({ color: 0xe6f6ff, transparent: true, opacity: .5, wireframe: true });
    SH.blades = VOX.geo(VOX.M.windBlades(), .062); SH.beam = new T.ConeGeometry(.62, 3.4, 4, 1, true); SH.beam.rotateZ(PI / 2); SH.beam.translate(1.8, 0, 0); SH.beamM = new T.MeshBasicMaterial({ color: 0xfff0a0, transparent: true, opacity: .2, depthWrite: false, side: T.DoubleSide });
    SH.cbase = geoU([[0, 0, 0, 9, 1.4, 9, SD], [0, 1.4, 0, 7.4, 1, 7.4, ST], [2.7, 2.4, 0, 1.2, 4, 5, C.wood], [-2.7, 2.4, 0, 1.2, 4, 5, C.wood], [3.5, 1.6, 1.8, .8, 2.8, 2.8, C.woodD], [-3.5, 1.6, 1.8, .8, 2.8, 2.8, C.woodD], [3.5, 1.6, -1.8, .8, 2.8, 2.8, C.woodD], [-3.5, 1.6, -1.8, .8, 2.8, 2.8, C.woodD]]);
    SH.barrel = c => geoU([[0, -2, 3, 4, 4, 10, '#3a3e4c'], [0, -2.4, 7.6, 5, 4.8, 1.4, c], [0, -2.4, -1.6, 5, 4.8, 1.4, c], [0, -1, -2.8, 2, 2, 1.4, '#565b6b'], [0, -1.3, 8.4, 2.6, 2.6, .2, '#14151b']]);
    return SH;
  }
  // A building cut by its cells: each piece can be there, be gone or be seen by itself.
  const PARTS = {};
  function parts(i, col) {
    const key = i + col[0]; if (PARTS[key]) return PARTS[key]; const P = PC[i], s = SHP[i][0], src = BUILD[P.k](col[0], col[1]), has = (x, z) => P.c.some(q => q[0] === x && q[1] === z), o = { b: [], g: [] };
    P.c.forEach(([cx, cz]) => {
      const X = (cx - s.w / 2) * 10, Z = (cz - s.h / 2) * 10, x0 = X - (has(cx - 1, cz) ? 0 : 3), x1 = X + 10 + (has(cx + 1, cz) ? 0 : 3), z0 = Z - (has(cx, cz - 1) ? 0 : 3), z1 = Z + 10 + (has(cx, cz + 1) ? 0 : 3);
      const cut = L => { const r = []; for (const q of L) { const a = Math.max(x0, q[0] - q[3] / 2), b = Math.min(x1, q[0] + q[3] / 2), c = Math.max(z0, q[2] - q[5] / 2), d = Math.min(z1, q[2] + q[5] / 2); if (b - a > .02 && d - c > .02) r.push([(a + b) / 2, q[1], (c + d) / 2, b - a, q[4], d - c, q[6]]); } return r; };
      const g = cut(src.g); o.b.push(geoU(cut(src.b))); o.g.push(g.length ? geoU(g) : null);
    });
    return PARTS[key] = o;
  }
  function mkBld(i, col) {
    const g = new T.Group(), P = parts(i, col), o = { i, g, part: [], y: 0, lift: 0, ry: 0, x: 0, z: 0, set: 0, sq: 0 };
    PC[i].c.forEach((q, j) => { const h = new T.Group(), m = new T.Mesh(P.b[j], VOX.MAT); m.castShadow = m.receiveShadow = true; h.add(m); if (P.g[j]) h.add(new T.Mesh(P.g[j], SH.glow)); g.add(h); o.part.push(h); });
    if (PC[i].k === 'mol') { const h = o.head = new T.Group(), b = o.blades = new T.Mesh(SH.blades, VOX.MAT); h.position.set(-.46, 1.12, -.44); b.position.set(0, .1, .5); b.rotation.order = 'XYZ'; b.rotation.x = -.5; b.castShadow = true; h.add(b); o.part[0].add(h); }
    if (PC[i].k === 'far') { const b = o.beam = new T.Group(); for (const a of [0, PI]) { const m = new T.Mesh(SH.beam, SH.beamM); m.rotation.y = a; m.renderOrder = 6; b.add(m); } b.position.set(-.5, 1.36, 0); o.part[0].add(b); }
    return o;
  }
  const RG = {}, ruinGeo = (i, col) => RG[i + col[0]] || (RG[i + col[0]] = geoU(RUIN[PC[i].k](col[0], col[1])));
  // Little pictures of the buildings (in each side's colour) and of the tricks, for the screen.
  const TH = {};
  function thumbs(col) {
    if (TH[col[0]]) return TH[col[0]]; const L = PC.map((p, i) => ({ key: p.k, obj: mkBld(i, col).g, zoom: [.5, .42, .56, .52, .5, .56][i] })); for (const it of L) { const X = []; it.obj.traverse(m => { if (m.material === SH.beamM) X.push(m.parent); }); for (const m of X) if (m.parent) m.parent.remove(m); }
    return TH[col[0]] = G.makeThumbs(L);
  }
  function trThumbs() { if (TH.tr) return TH.tr; const mk = b => new T.Mesh(b, VOX.MAT), w = new T.Group(); w.add(mk(SH.owl)); for (const s of [1, -1]) { const q = mk(SH.wing); q.position.set(s * .2, .42, 0); q.scale.x = s; q.rotation.z = s * .5; w.add(q); } const sh = mk(geoU(SHIELD)); sh.rotation.y = .5; return TH.tr = G.makeThumbs([{ key: 'buho', obj: w, zoom: .5 }, { key: 'bomba', obj: mk(geoU(BOMB)), zoom: .62 }, { key: 'escudo', obj: sh, zoom: .56 }]); }
  // The rival when one plays alone: a bear in a captain's hat.
  function bear() {
    return VOX.humanoid({ s: .085, shirt: '#c8432f', skin: '#8a5a34', pants: '#2b3350', shoes: '#3b2a18', TW: 7, HW: 7.6, HH: 6.2, HD: 6.4, AW: 2.4, body(b, L, hy) {
      b.push([3.1, hy + 5, 0, 2, 2, 1.6, '#6c4526'], [-3.1, hy + 5, 0, 2, 2, 1.6, '#6c4526'], [0, hy + .9, 3.5, 3.6, 2.6, 1.4, '#d2a070'], [0, hy + 2.6, 4.2, 1.5, 1, .5, '#1c1c22'], [1.8, hy + 3.5, 3.25, 1, 1.3, .2, '#1c1c22'], [-1.8, hy + 3.5, 3.25, 1, 1.3, .2, '#1c1c22'], [0, L + .6, 1.8, 4, 3.4, .5, '#d2a070'],
        [0, hy + 6, 0, 8, 1.1, 6.8, '#1f2a52'], [0, hy + 7.1, -.4, 6.4, 1.8, 5.4, '#27356a'], [0, hy + 6.2, 3.5, 2, 1.8, .4, C.gold], [2.4, L + 3.8, 1.8, 1.6, .7, .5, C.gold], [-2.4, L + 3.8, 1.8, 1.6, .7, .5, C.gold]);
    } });
  }

  /* ---------- an island: twelve by twelve cells, a stone border with letters and numbers, rock underneath ---------- */
  function strip(txt, col, vert) {
    const c = document.createElement('canvas'), u = 64; c.width = vert ? u : u * N; c.height = vert ? u * N : u; const x = c.getContext('2d'); x.fillStyle = col; x.font = '800 40px "Baloo 2", Nunito, system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (let i = 0; i < N; i++) x.fillText(txt(i), vert ? u / 2 : u * (i + .5), vert ? u * (i + .5) : u / 2 + 2); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  function islandMesh(th, seed, col, side) {
    const b = [], gl = [], g = new T.Group(), out = {};
    for (let z = -2; z < N + 2; z++) for (let x = -2; x < N + 2; x++) {
      const ring = x < 0 || z < 0 || x >= N || z >= N, far = x < -1 || z < -1 || x > N || z > N, a = (x + z) & 1;
      if (far) { const cor = (x < 0 || x >= N) && (z < 0 || z >= N); if (z > N || (side ? x < -1 : x > N) || cor && h2(x + seed, z) < .6 || h2(x * 3 + seed, z * 7) < .42) continue; out[x + ',' + z] = 1; b.push([x + .5, -.42, z + .5, 1, .32, 1, th.out[a]]); }
      else if (ring) b.push([x + .5, -.42, z + .5, 1, .46, 1, th.ring[a]]);
      else b.push([x + .5, -.42, z + .5, 1, .32, 1, th.line], [x + .5, -.1, z + .5, .95, .1, .95, th.g[a]]);
      const e = Math.min(x + 2, z + 2, N + 1 - x, N + 1 - z), d = 1 + Math.min(e, 6) * .85 + h2(x + seed, z * 3) * 1.4, m = .75 + h2(x, z + seed) * .5;
      b.push([x + .5, -.42 - m, z + .5, 1, m, 1, th.dirt[a]]); if (d > m) b.push([x + .5, -.42 - (m + d) / 2, z + .5, 1, (d - m) / 2, 1, th.rock[a]], [x + .5, -.42 - d, z + .5, .92, (d - m) / 2, .92, th.rock[2]]);
    }
    // a low kerb in the side's colour around the city, trees at the back, lamps on the corners
    for (const [x, z, w, d] of [[N / 2, -.05, N + .2, .1], [N / 2, N + .05, N + .2, .1], [-.05, N / 2, .1, N + .2], [N + .05, N / 2, .1, N + .2]]) b.push([x, 0, z, w, .1, d, col[0]]);
    for (const k in out) { const [x, z] = k.split(',').map(Number); if (h2(x + seed, z + 5) < .62) VOX.put(b, th.trees[ri(3)], x + .5, -.1, z + .5, .085 + h2(x, z) * .035, ri(4)); }
    for (let x = 0; x < N; x += 1) if (h2(x + seed, 77) < .34) VOX.put(b, th.trees[(x + seed) % 3], x + .5, .04, -.55, .075 + h2(x, 3) * .02, x & 3);
    for (const [x, z] of [[-.5, -.5], [N + .5, -.5], [N + .5, N + .5], [-.5, N + .5]]) { b.push([x, .04, z, .34, .12, .34, SD], [x, .1, z, .12, 1, .12, '#3b3f4e'], [x, 1.1, z, .34, .08, .34, '#3b3f4e'], [x, 1.42, z, .36, .1, .36, '#3b3f4e']); gl.push([x, 1.18, z, .24, .24, .24, th.lamp ? '#ffd27a' : '#fff1c0']); }
    for (const x of [2, 6, 10]) { b.push([N + .5, .04, x, .12, 1.2, .12, DOOR], [N + .5, .55, x + .32, .06, .6, .56, col[0]], [N + .5, .4, x + .32, .06, .16, .3, col[1]]); }
    const m = VOX.mesh(b, 1); g.add(m); g.add(new T.Mesh(VOX.geo(gl), SH.glow));
    const lab = (t, w, d, x, z) => { const q = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: .95 })); q.rotation.x = -PI / 2; q.position.set(x, .062, z); q.renderOrder = 1; q.userData.own = 1; g.add(q); };
    lab(strip(i => 'ABCDEFGHIJKL'[i], th.lab), N, 1, N / 2, N + .52); lab(strip(i => i + 1, th.lab, 1), 1, N, -.52, N / 2);
    return g;
  }

  /* ---------- the match as this phone sees it ---------- */
  let S = null, root = null, V = null, TI = null;
  const layoutOf = () => innerWidth < innerHeight ? 1 : 0, CX = 18, CZ = 12;
  // One city on the screen. m: 0 mine, 1 the rival's (under the clouds).
  function mkView(m, col, seed) {
    const g = new T.Group(); root.add(g); g.add(islandMesh(TI, seed, col, m));
    const F = () => new Float32Array(NN), v = { m, g, col, open: new Uint8Array(NN), typ: new Int8Array(NN).fill(-1), cr: new Uint8Array(NN), box: new Uint8Array(NN), spy: F(), pos: new Array(NP).fill(null), dead: new Uint8Array(NP), newDead: new Float32Array(NP), bld: new Array(NP).fill(null), ruin: new Map(), ck: F(), ct: F(), lift: F(), hl: F(), dk: F(), dt: F(), occ: new Int8Array(NN).fill(-1), x: 0, z: 0, by: 0, dome: null, dirty: 1 };
    if (m) { v.cl = SH.clouds.map(q => { const c = new T.InstancedMesh(q, VOX.MAT, NN); c.castShadow = c.receiveShadow = true; c.frustumCulled = false; c.setColorAt(0, COL.set(0xffffff)); g.add(c); return c; }); v.ct.fill(1); }
    // what grows on the cells where there is nothing
    v.dList = TI.deco.map(() => []); for (let c = 0; c < NN; c++) { const a = h2(c + seed * 7, 3); if (a < .5) v.dList[a < .19 ? 0 : a < .31 ? 1 : a < .39 ? 2 : a < .45 ? 3 : 4].push(c); }
    v.dIm = TI.deco.map((bx, i) => { const im = new T.InstancedMesh(SH.deco[i], VOX.MAT, Math.max(1, v.dList[i].length)); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; g.add(im); return im; });
    const inst = (geo, mt, n, sh) => { const im = new T.InstancedMesh(geo, mt, n); im.count = 0; im.frustumCulled = false; im.castShadow = im.receiveShadow = !!sh; g.add(im); return im; };
    v.crIm = inst(SH.crater, VOX.MAT, NN, 1); v.boxIm = inst(SH.chest, VOX.MAT, 4, 1); v.fire = inst(SH.flame, SH.glow, CELLS); v.smoke = inst(SH.puff, SH.smokeM, CELLS * 3); v.smoke.renderOrder = 5;
    v.foot = inst(SH.tile, SH.tileM, 16); v.foot.setColorAt(0, COL.set(0xffffff)); v.foot.renderOrder = 3;
    return v;
  }
  function setPos(v, i, p) { v.pos[i] = p ? { x: p.x, z: p.z, r: p.r } : null; v.dirty = 1; if (!p) return; const b = v.bld[i] || (v.bld[i] = mkBld(i, v.col)); if (!b.g.parent) v.g.add(b.g); if (!b.set) { b.set = 1; const s = SHP[i][p.r & 3]; b.x = p.x + s.w / 2; b.z = p.z + s.h / 2; b.ry = -p.r * PI / 2; } }
  // Put on the island exactly what its arrays say. It can be called at any time, as often as needed.
  function dress(v) {
    v.dirty = 0; v.occ.fill(-1);
    for (let i = 0; i < NP; i++) {
      const b = v.bld[i], p = v.pos[i]; if (!p || !b) { if (b) b.g.visible = false; continue; } const cs = cellsOf(i, p); let any = false;
      cs.forEach((c, j) => { v.occ[c] = i; const on = !!(!v.dead[i] && v.open[c] !== 2 && (v.m === 0 || v.open[c] === 3 || S.bare)); b.part[j].visible = b.show ? true : on;   /* a real false: three.js draws anything else */ any = any || on; }); if (!b.show) b.g.visible = any;
    }
    const keep = new Set(); let nc = 0, nb = 0;
    for (let c = 0; c < NN; c++) {
      if (v.open[c] === 2 && v.typ[c] >= 0) { keep.add(c); if (!v.ruin.has(c)) { const m = new T.Mesh(ruinGeo(v.typ[c], v.col), VOX.MAT); m.castShadow = m.receiveShadow = true; m.position.set(c % N + .5, 0, (c / N | 0) + .5); m.rotation.y = ri(4) * PI / 2; m.scale.setScalar(.01); v.g.add(m); v.ruin.set(c, m); } }
      if (v.cr[c] && !v.box[c]) setM(v.crIm, nc++, c % N + .5, 0, (c / N | 0) + .5, 1, 1, 1, (h2(c, 1) * 4 | 0) * PI / 2);
      if (v.box[c] && nb < 4) setM(v.boxIm, nb++, c % N + .5, 0, (c / N | 0) + .5, 1.15, 1.15, 1.15, .4);
      if (v.m) v.ct[c] = v.open[c] || S.bare ? 0 : 1;
      v.dt[c] = v.occ[c] >= 0 || v.cr[c] || v.box[c] || v.open[c] === 2 || (v.m && v.ct[c]) ? 0 : 1;
    }
    v.crIm.count = nc; v.crIm.instanceMatrix.needsUpdate = true; v.boxIm.count = nb; v.boxIm.instanceMatrix.needsUpdate = true;
    for (const [c, m] of v.ruin) if (!keep.has(c)) { v.g.remove(m); v.ruin.delete(c); }
  }
  const W3 = (m, c, y) => { const v = V[m]; return { x: v.g.position.x + c % N + .5, y: y || 0, z: v.g.position.z + (c / N | 0) + .5 }; };
  const dust = (x, y, z, col, n, sp, size) => G.burst(x, y, z, col, n, sp, size || .12);

  // Things that happen a moment later. Everything pending can be done at once if the other phone is already ahead.
  const later = (t, f) => S.q.push({ t, f });
  function runQ(dt) { if (!S.q.length) return; for (const e of S.q) e.t -= dt; const L = S.q.filter(e => e.t <= 0).sort((a, b) => a.t - b.t); if (!L.length) return; S.q = S.q.filter(e => e.t > 0); for (const e of L) e.f(); }
  function flush() { let n = 0; while ((S.q.length || S.balls.length) && n++ < 60) { const L = S.q.sort((a, b) => a.t - b.t); S.q = []; S.fast = 1; for (const e of L) e.f(); for (const b of S.balls.splice(0)) { root.remove(b.g); b.land(); } S.fast = 0; } for (const v of V) dress(v); }

  /* ---------- what is seen when something happens ---------- */
  const puff = (m, c, x0, z0) => { const v = V[m]; if (!v.m || v.ck[c] < .5) return; const p = W3(m, c, .4); dust(p.x, p.y, p.z, '#' + COL.set(TI.cl[0]).getHexString(), 5, 1.9, .2); };
  function openCell(m, c) { const v = V[m]; if (v.open[c]) return; v.open[c] = 1; v.dirty = 1; if (v.m) puff(m, c); }
  function gain(m, k, why) {                                                 // side m (as seen here) wins a trick
    if (m === 0) { const e = $('#arc .ab[data-a="t' + k + '"]'); if (e) { S.got[k] = 1.4; } if (!S.fast) { A.toast((why ? 'Cofre: ' : 'De consuelo: ') + '+1 ' + TR[k].name, 'good'); vig('gold', .15); } S.tr[k]++; }
    else if (why && !S.fast) A.toast((S.two ? '' : 'El ') + S.nm[1] + ' encontró un cofre', '');
  }
  // One cell receives a shot. code: m nothing there, c a chest, h a hit, d the hit that knocks a building down, e the shield, n it was already open
  function strike(m, c, code, ex) {
    const v = V[m], p = W3(m, c, .3), quiet = S.fast, mine = m === 0;
    if (code === 'e') { if (quiet) return; if (!v.dome || !v.dome.on) showDome(m, S.shield[m], .9); if (v.dome) v.dome.hit = 1; G.fxKit.ring(p.x, p.z, 1.3, 0xbfe4ff, .35, 1.2); dust(p.x, 1.3, p.z, '#dff1ff', 9, 3.4, .1); G.sfx('nb_ping'); if (S.balls.length < 14) { const a = rnd(0, 6.28), g = new T.Mesh(SH.ball, VOX.MAT); g.castShadow = true; root.add(g); S.balls.push({ g, q: { x: p.x, y: 1.4, z: p.z }, e: { x: p.x + Math.cos(a) * 9, y: -7, z: p.z + Math.sin(a) * 7 }, t: 0, dur: 1.05, h: 5.5, land() { }, tr: 0, kind: 0, col: '#bfe4ff' }); } return; }
    if (code === 'n') { if (!quiet) { dust(p.x, .2, p.z, '#8a613d', 6, 2.4, .12); G.sfx('nb_puff'); } return; }
    if (code === 'm' || code === 'c') {
      if (v.m) puff(m, c); v.open[c] = 1; v.dirty = 1; if (code === 'm') v.cr[c] = 1; else v.box[c] = 1;
      if (quiet) { if (code === 'c') gain(1 - m, ex, 1); return; }
      if (code === 'm') { dust(p.x, .1, p.z, TI.dirt[0], 9, 3.2, .14); G.sfx('nb_puff'); shake(.05); if (mine) S.mood[0] = { k: 'phew', t: .8 }; }
      else { dust(p.x, .3, p.z, '#ffd766', 22, 4.2, .13); G.fxKit.ring(p.x, p.z, 1.5, 0xffe27a, .5, .4); G.fxKit.flash(p.x, .5, p.z, .9, 0xffd766, .25); G.sfx('nb_chest'); gain(1 - m, ex, 1); }
      return;
    }
    const i = code === 'd' ? ex[0] : ex, cs = DEBC[PC[i].k]; if (v.m) puff(m, c); v.open[c] = 2; v.typ[c] = i; v.cr[c] = 0; v.dirty = 1;
    if (!quiet) {
      G.fxKit.flash(p.x, .6, p.z, 1.15, 0xffb13d, .22); G.fxKit.ring(p.x, p.z, 1.5, 0xff8a3a, .4, .5); dust(p.x, .5, p.z, '#ff8a2a', 12, 4, .15); dust(p.x, .5, p.z, '#ffd23d', 6, 3, .11); dust(p.x, .5, p.z, cs[0], 8, 4.4, .17); dust(p.x, .5, p.z, cs[1], 5, 3.6, .14); dust(p.x, .6, p.z, '#55575f', 6, 1.8, .2);
      G.sfx(mine ? 'nb_hurt' : 'nb_hit'); shake(mine ? .26 : .18); if (mine) vig('', .1); S.mood[1 - m] = { k: 'cheer', t: .9 }; if (S.mood[m].k !== 'sad') S.mood[m] = { k: 'ouch', t: .7 };
    }
    if (code === 'd') { if (quiet) fell(m, ex); else later(.42, () => collapse(m, ex)); }
    S.hits[1 - m]++;
  }
  // A building is gone: its cells, the clouds around it and the picture at the top.
  function fell(m, ex) {
    const v = V[m], i = ex[0], p = { x: ex[1], z: ex[2], r: ex[3] }; setPos(v, i, p); v.dead[i] = 1; v.newDead[i] = 1.2; const cs = cellsOf(i, p); for (const c of cs) { v.open[c] = 2; v.typ[c] = i; v.cr[c] = 0; }
    for (const c of cs) for (const n of NB[c]) if (!v.open[n]) openCell(m, n); v.dirty = 1; if (ex[4] >= 0) gain(m, ex[4], 0); for (const q of ex[5] || []) { v.box[q[0]] = 1; gain(1 - m, q[1], 1); }
  }
  function collapse(m, ex) {
    const v = V[m], i = ex[0], p = { x: ex[1], z: ex[2], r: ex[3] }, b0 = v.bld[i], cs = cellsOf(i, p); setPos(v, i, p); const b = v.bld[i], s = SHP[i][p.r & 3]; b.x = p.x + s.w / 2; b.z = p.z + s.h / 2; b.ry = -(p.r & 3) * PI / 2;
    // the whole building shows for a moment, shakes and comes down
    b.show = 1; b.fall = { t: 0, m }; for (const q of b.part) q.visible = true; b.g.visible = true; for (const c of cs) { const r = v.ruin.get(c); if (r) r.visible = false; if (v.m) { puff(m, c); v.ct[c] = 0; } }
    G.sfx('nb_rise'); const w = W3(m, ID(p.x, p.z)), X = w.x - .5 + s.w / 2, Z = w.z - .5 + s.h / 2; const last = v.dead.reduce((n, q) => n + q, 0) === NP - 1; S.focus = { x: X, z: Z, t: last ? 2.1 : 1.5, a: last ? .5 : .16, zo: last ? .3 : .09 };
    later(.5, () => { G.sfx('nb_fall'); shake(.42); });
    for (let k = 0; k < 5; k++) later(.52 + k * .13, () => { const c = W3(m, pick(cs), .3 + rnd(0, .8)), d = DEBC[PC[i].k]; dust(c.x, c.y, c.z, d[k & 1], 9, 4.6, .19); dust(c.x, .2, c.z, '#b9b3a6', 7, 2.6, .26); });
    later(1.05, () => {
      b.show = 0; b.fall = null; b.g.scale.setScalar(1); fell(m, ex); dress(v); for (const c of cs) { const r = v.ruin.get(c); if (r) { r.visible = true; r.scale.setScalar(.5); } }
      G.fxKit.ring(X, Z, 2.2 + s.w * .4, m ? 0xffe27a : 0xff8a6a, .6, .4); G.sfx(m ? 'nb_win1' : 'nb_lose1'); if (m) G.sfx('nb_wind'); S.mood[1 - m] = { k: 'dance', t: 1.7 }; S.mood[m] = { k: 'sad', t: 1.7 };
      A.toast(m ? '¡Tumbaste ' + PC[i].el + '!' : (S.two ? '' : 'El ') + S.nm[1] + ' te tumbó ' + PC[i].el, m ? 'good' : 'bad');
    });
  }
  const shake = a => { G.cam.shake = Math.max(G.cam.shake, a); };
  function showDome(m, c, t) { const v = V[m]; if (!v.dome) { const g = new T.Group(); g.add(new T.Mesh(SH.dome, SH.domeM.clone()), new T.Mesh(SH.domeL, SH.domeW.clone())); g.children[0].renderOrder = 7; g.children[1].renderOrder = 8; v.g.add(g); v.dome = { g, k: 0, hit: 0, on: 0, c: 0 }; } const d = v.dome; if (c >= 0) { d.on = t; if (d.c !== c) d.k = 0; d.c = c; } else d.on = 0; }

  // A shot in the air, from the rock of one side to a cell of the other's island
  function launch(from, kind, c, land, dur) {
    if (S.fast) { land(); return; }
    const K = S.rock[from], q = K.muzzle(), m = 1 - from, e = W3(m, c, .35), g = new T.Mesh(kind ? SH.bomb : SH.ball, VOX.MAT); g.castShadow = true; root.add(g); K.fire(e); G.sfx('nb_shot'); G.fxKit.flash(q.x, q.y, q.z, .55, 0xffd27a, .14); dust(q.x, q.y, q.z, '#ffffff', 5, 1.7, .16);
    const b = { g, q, e, t: 0, dur, h: 3.6 + hyp(e.x - q.x, e.z - q.z) * .16, land, tr: 0, kind, col: V[from].col[0] }; S.balls.push(b);
    if (m === 0) S.marks.push({ x: e.x, z: e.z, t: 0, dur });
  }
  function stepBalls(dt) {
    for (let i = S.balls.length - 1; i >= 0; i--) {
      const b = S.balls[i]; b.t += dt; const k = Math.min(1, b.t / b.dur), x = b.q.x + (b.e.x - b.q.x) * k, z = b.q.z + (b.e.z - b.q.z) * k, y = b.q.y + (b.e.y - b.q.y) * k + Math.sin(k * PI) * b.h; b.g.position.set(x, y, z); b.g.rotation.set(b.t * 7, b.t * 4, 0); b.g.scale.setScalar(b.kind ? 1.3 : 1.25);
      if ((b.tr += dt) > .035) { b.tr = 0; G.burst(x, y, z, b.kind ? '#ff9a2a' : '#ffffff', 1, .35, .15, 0); G.burst(x, y, z, b.col, 1, .3, .12, 0); }
      if (k >= 1) { root.remove(b.g); S.balls.splice(i, 1); b.land(); }
    }
  }
  // How long the shots of a turn take on the screen (the same sum on both phones)
  const FLY = 1.0, GAP = .36;
  function volley(d) { let end = 0, n = [0, 0], down = 0; const L = d.map(e => { const k = n[e[0]]++, t = .3 + k * GAP + e[0] * GAP / 2, dur = FLY + (e[1] ? .2 : 0); end = Math.max(end, t + dur); if (e[3].some(q => q[1] === 'd')) down = Math.max(down, t + dur + 1.6); return { t, dur, e }; }); return { L, T: Math.max(end + .75, down) }; }
  function playVolley(d, sh) {
    S.shield = [sh[S.me], sh[1 - S.me]]; const R = volley(d); popN = burstN = 0; S.marks.length = 0; S.hits = [0, 0];
    for (const m of [0, 1]) if (m === 0 && S.shield[0] >= 0) showDome(0, S.shield[0], R.T);
    for (const { t, dur, e } of R.L) { const m = e[0] === S.me ? 0 : 1; later(t, () => launch(1 - m, e[1], e[2], () => { if (m) unmark(e[2]); e[3].forEach((q, j) => { if (S.fast || !j) strike(m, q[0], q[1], q[2]); else later(j * .06, () => strike(m, q[0], q[1], q[2])); }); if (e[1] && !S.fast) { const w = W3(m, e[2], .4); G.fxKit.ring(w.x, w.z, 2.6, 0xffc83d, .45, .5); shake(.35); } }, dur)); }
    return R.T;
  }
  // The owl: flies over, goes round once and blows the clouds away
  function playOwl(from, c, seen, pos) {
    const m = 1 - from, K = S.rock[from], e = W3(m, c, 1.7), g = new T.Group(), b = new T.Mesh(SH.owl, VOX.MAT); b.castShadow = true; g.add(b); const W = [1, -1].map(s => { const w = new T.Mesh(SH.wing, VOX.MAT); w.position.set(s * .2, .4, 0); w.scale.x = s; g.add(w); return w; }); g.scale.setScalar(1.35); root.add(g);
    const show = () => { const v = V[m]; for (const p of pos) setPos(v, p[0], { x: p[1], z: p[2], r: p[3] }); for (const q of seen) { if (v.m) { if (v.open[q[0]] === 0) puff(m, q[0]); if (v.open[q[0]] !== 2) v.open[q[0]] = q[1] >= 0 ? 3 : 1; if (q[1] >= 0 && v.open[q[0]] === 3) v.typ[q[0]] = q[1]; } else { v.spy[q[0]] = 6; if (q[1] < 0 && !v.open[q[0]]) v.open[q[0]] = 1; } if (q[2] >= 0) { v.box[q[0]] = 1; gain(1 - m, q[2], 1); } } v.dirty = 1; };
    if (S.fast) { root.remove(g); show(); return; }
    G.sfx('nb_owl'); S.owls.push({ g, W, t: 0, q: { x: K.g.position.x, y: 1.4, z: K.g.position.z }, e, m }); later(1.25, () => { G.sfx('nb_wind'); show(); if (m && seen.some(q => q[1] >= 0)) later(.25, () => G.sfx('nb_win1')); });
    if (m === 0) A.toast('El búho ' + (S.two ? 'de ' : 'del ') + S.nm[1] + ' espía tu isla', 'bad');
  }
  function stepOwls(dt) {
    for (let i = S.owls.length - 1; i >= 0; i--) { const o = S.owls[i]; o.t += dt; let x, y, z; const a = o.t * 4.4; if (o.t < .8) { const k = o.t / .8, s = k * k * (3 - 2 * k); x = o.q.x + (o.e.x + 1.3 - o.q.x) * s; z = o.q.z + (o.e.z - o.q.z) * s; y = o.q.y + (o.e.y - o.q.y) * s + Math.sin(k * PI) * 1.6; } else if (o.t < 2.2) { const b = (o.t - .8) / 1.4 * PI * 2; x = o.e.x + Math.cos(b) * 1.3; z = o.e.z - Math.sin(b) * 1.3; y = o.e.y + Math.sin(b * 2) * .15; } else { const k = Math.min(1, (o.t - 2.2) / .9); x = o.e.x + 1.3 + k * 6; z = o.e.z - k * 9; y = o.e.y + k * k * 7; } const p = o.g.position, dx = x - p.x, dz = z - p.z; if (o.t > dt * 1.5 && dx * dx + dz * dz > 1e-6) o.g.rotation.y = Math.atan2(dx, dz); p.set(x, y, z); const f = Math.sin(a * 4) * .8; o.W[0].rotation.z = f; o.W[1].rotation.z = -f; if (o.t > 3.1) { root.remove(o.g); S.owls.splice(i, 1); } }
  }

  /* ---------- the two rocks between the islands: a cannon and who fires it ---------- */
  function mkRock(m, col) {
    const g = new T.Group(), th = TI, b = []; for (let z = -2; z < 2; z++) for (let x = -2; x < 2; x++) { if ((x === -2 || x === 1) && (z === -2 || z === 1)) continue; const a = (x + z) & 1, d = .8 + (x > -2 && x < 1 && z > -2 && z < 1 ? 1.1 : 0) + h2(x + m * 5, z) * .8; b.push([x * .8 + .4, -.3, z * .8 + .4, .8, .3, .8, th.g[a]], [x * .8 + .4, -.8, z * .8 + .4, .8, .5, .8, th.dirt[a]], [x * .8 + .4, -.8 - d, z * .8 + .4, .74, d, .74, th.rock[a]]); }
    VOX.put(b, VOX.M.banner(col[0], C.gold), -1.05, 0, -.55, .16, 0); VOX.put(b, VOX.M.barrel(), 1.15, 0, .55, .1, 0); b.push([.75, 0, 1.15, .3, .28, .3, '#5a5e6b'], [1.05, 0, 1.15, .3, .28, .3, '#6a6f7d'], [.9, .28, 1.15, .3, .28, .3, '#5a5e6b']);
    g.add(VOX.mesh(b, 1)); const cn = new T.Group(), base = new T.Mesh(SH.cbase, VOX.MAT), bar = new T.Mesh(SH.barrel(col[0]), VOX.MAT); base.castShadow = bar.castShadow = true; bar.position.y = .58; bar.rotation.order = 'YXZ'; cn.add(base, bar); cn.position.set(.45, 0, -.25); cn.scale.setScalar(1.12); g.add(cn); root.add(g);
    const o = { g, cn, bar, kick: 0, ay: m ? -.6 : .6, ty: m ? PI + .5 : .5, m, hx: -.62, hz: .55,
      muzzle: () => ({ x: g.position.x + .45 + Math.sin(cn.rotation.y) * .75, y: 1.5, z: g.position.z - .25 + Math.cos(cn.rotation.y) * .75 }),
      aim: e => { o.ty = Math.atan2(e.x - g.position.x - .45, e.z - g.position.z + .25); }, fire: e => { o.aim(e); cn.rotation.y = o.ty; o.kick = 1; S.mood[m] = S.mood[m].t > .5 ? S.mood[m] : { k: 'fire', t: .4 }; } };
    return o;
  }
  function drawRock(o, dt) {
    const h = S.hero[o.m], c = o.cn; let d = o.ty - c.rotation.y; while (d > PI) d -= 2 * PI; while (d < -PI) d += 2 * PI; c.rotation.y += d * Math.min(1, dt * 6); o.kick = Math.max(0, o.kick - dt * 3.4); o.bar.rotation.x = -.62 - o.kick * .16; const k = o.kick * .22; o.bar.position.set(0, .58, -k);
    if (!h) return; h.ring.visible = false; const g = h.g, md = S.mood[o.m]; if (md.t > 0) { md.t -= dt; if (md.t <= 0) md.k = ''; } let aL = Math.sin(S.now * 2 + o.m) * .08, aR = -aL, lean = 0, hop = 0, sq = 1, turn = 0;
    if (md.k === 'cheer') { aL = aR = -2.8; hop = Math.abs(Math.sin(md.t * 9)) * .3; } else if (md.k === 'dance') { aL = -2.6 + Math.sin(S.now * 14) * .5; aR = -2.6 - Math.sin(S.now * 14) * .5; hop = Math.abs(Math.sin(S.now * 8)) * .42; turn = Math.sin(S.now * 5) * .7; } else if (md.k === 'sad') { aL = aR = .2; lean = .34; sq = .96; } else if (md.k === 'ouch') { aL = aR = -2.2; lean = -.2; turn = Math.sin(S.now * 30) * .08; } else if (md.k === 'fire') { aR = -1.7; lean = .15; } else if (md.k === 'phew') { aR = -2.4; lean = -.06; } else if (S.rdy[o.m] && S.ph === 'aim') { aR = -1.5; }
    const x = o.g.position.x + o.hx, z = o.g.position.z + o.hz, y = o.g.position.y + hop, face = (o.m ? .12 : .2) + turn; h.x = h.rx = x; h.z = h.rz = z; h.ta = h.ang = face; h.go = 0; h.jump = 0; g.position.set(x, y, z); g.rotation.order = 'YXZ'; g.rotation.set(lean - .34, face, 0); g.scale.set(h.sc, h.sc * sq, h.sc); if (g.armL) { g.armL.rotation.x = aL; g.armR.rotation.x = aR; g.legL.rotation.x = g.legR.rotation.x = 0; } g.visible = true;
  }

  /* ---------- the rules. H lives only on the phone that runs the game ---------- */
  let H = null;
  const L_UP = 'ABCDEF', L_LO = 'abcdef';                                    // a hit cell / a spied one, by building
  const mkBoard = () => ({ lay: null, occ: new Int8Array(NN).fill(-1), st: new Array(NN).fill('.'), left: PC.map(p => p.c.length), alive: NP, chest: {}, known: new Array(NP).fill(0) });
  const bldOf = q => { const u = L_UP.indexOf(q); return u >= 0 ? u : L_LO.indexOf(q); };       // ('*' an open chest, 'm' a crater, 'o' just open)
  const isOpen = q => q !== '.' && !(q >= 'a' && q <= 'f');                  // nothing more to shoot at there
  function setLay(b, lay) {
    const B = H.bd[b]; B.lay = lay; B.occ.fill(-1); lay.forEach((p, i) => { for (const c of cellsOf(i, p)) B.occ[c] = i; });
    const F = []; for (let c = 0; c < NN; c++) if (B.occ[c] < 0) F.push(c); let n = 0, guard = 0; const ks = [ri(3)]; ks.push((ks[0] + 1 + ri(2)) % 3);
    while (n < 2 && guard++ < 200) { const c = pick(F); if (B.chest[c] === undefined && !NB[c].some(q => B.chest[q] !== undefined)) B.chest[c] = ks[n++]; }
  }
  // One cell of the city b receives a shot
  function hitCell(b, c, dome) {
    const B = H.bd[b], a = 1 - b, q = B.st[c]; if (dome && dome.has(c)) return [c, 'e']; if (isOpen(q)) return [c, 'n'];
    const i = B.occ[c]; if (i < 0) { const k = B.chest[c]; if (k !== undefined) { B.st[c] = '*'; H.tr[a][k]++; H.st[a].ch++; return [c, 'c', k]; } B.st[c] = 'm'; return [c, 'm']; }
    B.st[c] = L_UP[i]; if (--B.left[i] > 0) return [c, 'h', i];
    const p = B.lay[i], found = []; B.alive--; B.known[i] = 1; for (const d of cellsOf(i, p)) for (const n of NB[d]) if (B.st[n] === '.') { const k = B.chest[n]; if (k !== undefined) { B.st[n] = '*'; H.tr[a][k]++; H.st[a].ch++; found.push([n, k]); } else B.st[n] = 'o'; }
    const cons = ri(3); H.tr[b][cons]++; H.st[a].dn++; return [c, 'd', [i, p.x, p.z, p.r, cons, found]];
  }
  function resolve() {
    const d = [], sh = [H.pk[0].e, H.pk[1].e];
    for (let b = 0; b < 2; b++) {
      const a = 1 - b, P = H.pk[a], dome = sh[b] >= 0 ? new Set(spots(sh[b], AREA)) : null, s = H.st[a]; let hits = 0;
      for (const c of P.s) { const bomb = c === P.b, L = (bomb ? spots(c, PLUS) : [c]).map(q => hitCell(b, q, dome)), n = L.filter(q => q[1] === 'h' || q[1] === 'd').length; hits += n; s.sh++; if (n) s.ok++; d.push([b, bomb ? 1 : 0, c, L]); }
      if (P.b >= 0) H.tr[a][BOMBA]--; if (P.e >= 0) H.tr[a][ESCUDO]--; s.best = Math.max(s.best, hits);
    }
    A.ev('vol', d, sh); H.T = volley(d).T + .25; H.hold = 9; H.ph = 'fire';
  }
  function owl(b, c) {                                                        // player b looks at the other city
    const B = H.bd[1 - b], seen = [], pos = []; c = mid3(c); H.tr[b][BUHO]--; H.st[b].ow++;
    for (const q of spots(c, AREA)) { if (B.st[q] !== '.') continue; const i = B.occ[q], k = i < 0 && B.chest[q] !== undefined ? B.chest[q] : -1; if (i >= 0) { B.st[q] = L_LO[i]; if (!pos.some(p => p[0] === i)) { const p = B.lay[i]; pos.push([i, p.x, p.z, p.r]); } B.known[i] = 1; } else if (k >= 0) { B.st[q] = '*'; H.tr[b][k]++; H.st[b].ch++; } else B.st[q] = 'o'; seen.push([q, i, k]); }
    A.ev('owl', b, c, seen, pos); H.hold = 5;
  }
  const closedOf = B => { const o = []; for (let c = 0; c < NN; c++) if (!isOpen(B.st[c])) o.push(c); return o; };
  function choose(b, d) {
    const B = H.bd[1 - b], F = closedOf(B), need = Math.min(SHOTS, F.length), s = []; for (const c of Array.isArray(d.s) ? d.s : []) if (s.length < need && F.includes(c) && !s.includes(c)) s.push(c);
    while (s.length < need) { const c = pick(F); if (!s.includes(c)) s.push(c); }
    H.pk[b] = { s, b: s.includes(d.b) && H.tr[b][BOMBA] > 0 ? d.b : -1, e: Number.isInteger(d.e) && d.e >= 0 && d.e < NN && H.tr[b][ESCUDO] > 0 ? mid3(d.e) : -1 }; H.rdy[b] = 1;
  }
  function cmd(h, c, d) {
    if (!H) return; const b = A.heroes.indexOf(h); if (b < 0) return;
    if (c === 'lay' && H.ph === 'lay' && !H.rdy[b]) { const L = (d.l || []).map(q => ({ x: q[0], z: q[1], r: q[2] })); if (!goodLay(L)) return; setLay(b, L); H.rdy[b] = 1; if (S.two && !H.rdy[1 - b]) H.wait = 60; }
    else if (c === 'go' && H.ph === 'aim' && d.n === H.turn && !H.rdy[b]) { choose(b, d); if (S.two && !H.rdy[1 - b]) H.wait = WAIT_T; }
    else if (c === 'owl' && H.ph === 'aim' && d.n === H.turn && !H.rdy[b] && H.tr[b][BUHO] > 0 && Number.isInteger(d.c) && d.c >= 0 && d.c < NN) owl(b, d.c);
    syncHost();
  }
  function syncHost() { S.rdy = [H.rdy[S.me], H.rdy[1 - S.me]]; S.wait = H.wait; }
  function nextTurn() { H.turn++; H.ph = 'aim'; H.pk = [null, null]; H.rdy = [0, 0]; H.wait = 0; H.hold = Math.max(H.hold > 5 ? 1.2 : H.hold, 1.2); AI.t = 0; A.ev('turn', H.turn, H.tr); syncHost(); }
  function step(dt) {
    if (!H) return; if (H.hold > 0) H.hold -= dt; if (H.wait > 0) { H.wait = Math.max(.001, H.wait - dt); S.wait = H.wait; }
    if (!S.two) think(dt);
    if (H.ph === 'lay') { if (H.rdy[0] && H.rdy[1]) { H.ph = 'open'; H.T = 2.6; H.wait = 0; A.ev('open'); } }
    else if (H.ph === 'open') { if ((H.T -= dt) <= 0) nextTurn(); }
    else if (H.ph === 'aim') { if (H.rdy[0] && H.rdy[1]) { H.wait = 0; resolve(); } else if (H.wait > 0 && H.wait < .01) { H.late = (H.late || 0) + dt; if (H.late > 3) { for (let b = 0; b < 2; b++) if (!H.rdy[b]) choose(b, {}); H.late = 0; syncHost(); } } else H.late = 0; }
    else if (H.ph === 'fire') { if ((H.T -= dt) <= 0) { if (H.bd[0].alive && H.bd[1].alive) nextTurn(); else { H.ph = 'fin'; H.T = 5.2; const w = H.bd[0].alive ? 0 : H.bd[1].alive ? 1 : -1; H.w = w; A.ev('fin', w, H.bd.map(B => B.lay.map(p => [p.x, p.z, p.r]))); } } }
    else if (H.ph === 'fin') { if ((H.T -= dt) <= 0) { H.ph = 'over'; A.finish({ w: H.w, n: H.turn, st: H.st.map(s => [s.sh, s.ok, s.best, s.ch, s.ow, s.dn]), up: H.bd.map(B => B.left.map(v => v > 0 ? 1 : 0)) }); } }
  }

  /* ---------- the machine. It only looks at what its own shots have uncovered ---------- */
  const AI = { t: 0, w: 0 };
  function odds(B, touch) {                                                  // how many ways each closed cell can hold a building
    const w = new Float32Array(NN); for (let c = 0; c < NN; c++) if (B.st[c] >= 'a' && B.st[c] <= 'f') w[c] += 5000;
    for (let i = 0; i < NP; i++) {
      if (!B.left[i]) continue; let known = 0; const U = L_UP[i], O = L_LO[i]; for (const q of B.st) if (q === U || q === O) known++;
      for (const r of TURNS[i]) { const s = SHP[i][r]; for (let z = 0; z <= N - s.h; z++) for (let x = 0; x <= N - s.w; x++) {
        let ok = true, k = 0; const cs = []; for (const a of s.c) { const c = ID(x + a[0], z + a[1]), q = B.st[c]; if (q === U || q === O) k++; else if (q !== '.') { ok = false; break; } if (touch) for (const n of NB[c]) { const j = bldOf(B.st[n]); if (j >= 0 && j !== i) { ok = false; break; } } if (!ok) break; cs.push(c); }
        if (!ok || k < known) continue; const v = known ? 60 : 1; for (const c of cs) if (!isOpen(B.st[c])) w[c] += v;
      } }
    }
    return w;
  }
  function aiShots() {
    const B = H.bd[0], lv = S.diff, F = closedOf(B), w = odds(B, lv !== 'easy'), need = Math.min(SHOTS, F.length), s = [], wild = lv === 'easy' ? .55 : lv === 'hard' ? 0 : .27, fz = lv === 'easy' ? .7 : lv === 'hard' ? .04 : .6;
    while (s.length < need) {
      let best = -1, bv = -1; const P = F.filter(c => !s.includes(c)); if (Math.random() < wild) best = pick(P);
      else for (const c of P) { let v = (w[c] + .01) * (1 + Math.random() * fz); if (w[c] < 50) for (const p of s) if (Math.abs(p % N - c % N) + Math.abs((p / N | 0) - (c / N | 0)) < 3) v *= .6; if (v > bv) { bv = v; best = c; } }
      s.push(best);
    }
    return { s, w };
  }
  function think(dt) {
    AI.t += dt; if (H.rdy[1]) return;
    if (H.ph === 'lay') { if (AI.t > 2.4) { setLay(1, randomLay()); H.rdy[1] = 1; syncHost(); AI.t = 0; } return; }
    if (H.ph !== 'aim') return; const lv = S.diff, B = H.bd[0], M = H.bd[1], T3 = H.tr[1];
    if (!AI.w) { AI.w = rnd(1.4, 2.8); AI.o = 0; }
    if (AI.t < AI.w) return;
    const hot = B.st.some((q, c) => q >= 'A' && q <= 'F' && B.left[L_UP.indexOf(q)] > 0) || B.st.some(q => q >= 'a' && q <= 'f');
    if (!AI.o && T3[BUHO] > 0 && lv !== 'easy' && !hot && H.turn > 2 && Math.random() < (lv === 'hard' ? .8 : .25)) { AI.o = 1; AI.t = 0; AI.w = 3.4; const w = odds(B, 1); let best = 0, bv = -1; for (let z = 1; z < N - 1; z++) for (let x = 1; x < N - 1; x++) { const c = ID(x, z); let v = 0; for (const q of spots(c, AREA)) if (B.st[q] === '.') v += w[q]; v *= 1 + Math.random() * .1; if (v > bv) { bv = v; best = c; } } owl(1, best); syncHost(); return; }
    const { s, w } = aiShots(); let b = -1, e = -1;
    if (T3[BOMBA] > 0 && Math.random() < (lv === 'hard' ? (hot ? .9 : .15) : lv === 'normal' ? .28 : .2)) { let bv = 0; for (const c of closedOf(B)) { if (s.includes(c) && s[0] !== c) continue; let v = 0; for (const q of spots(c, PLUS)) if (!isOpen(B.st[q])) v += w[q]; if (v > bv) { bv = v; b = c; } } if (b >= 0) { const k = s.indexOf(b); if (k > 0) s.splice(k, 1); else s.shift(); s.unshift(b); while (s.length < Math.min(SHOTS, closedOf(B).length)) { const c = pick(closedOf(B)); if (!s.includes(c)) s.push(c); } } }
    if (T3[ESCUDO] > 0) { const L = []; for (let c = 0; c < NN; c++) { const i = M.occ[c]; if (i >= 0 && !isOpen(M.st[c]) && M.left[i] < PC[i].c.length) L.push(c); } if (L.length && Math.random() < (lv === 'hard' ? .7 : lv === 'normal' ? .3 : .2)) e = mid3(pick(L)); }
    AI.w = 0; choose(1, { s, b, e }); syncHost();
  }

  /* ---------- what each phone sends and hears ---------- */
  const EVN = {
    open() { flush(); setPh('open'); S.wave = 0; V[1].ck.fill(0); G.sfx('nb_begin'); A.banner('¡Que empiece!', 'Tumba los 6 edificios'); },
    turn(n, tr) { flush(); S.turn = n; S.tr = tr[S.me].slice(); S.sel = []; S.bomb = -1; S.sh = -1; S.arm = -1; S.sent = 0; clearMarks(); setPh('aim'); G.sfx('nb_aim'); if (n === 1) S.hint = 1; },
    vol(d, sh) { flush(); S.sent = 1; setPh('fire'); S.vn++; if (sh[S.me] >= 0) S.tr[ESCUDO] = Math.max(0, S.tr[ESCUDO] - 1); if (d.some(e => e[0] !== S.me && e[1])) S.tr[BOMBA] = Math.max(0, S.tr[BOMBA] - 1); playVolley(d, sh); },
    owl(b, c, seen, pos) { if (b === S.me) S.tr[BUHO] = Math.max(0, S.tr[BUHO] - 1); playOwl(b === S.me ? 0 : 1, c, seen, pos); },
    fin(w, lays) {
      flush(); setPh('fin'); const r = w < 0 ? -1 : w === S.me ? 0 : 1; S.res = r;
      lays[1 - S.me].forEach((p, i) => { if (!V[1].pos[i]) setPos(V[1], i, { x: p[0], z: p[1], r: p[2] }); });
      later(.35, () => { S.bare = 1; S.wave = .001; dress(V[1]); V[1].ct.fill(1); G.sfx('nb_wind'); G.sfx('nb_wind'); });
      later(.7, () => { A.banner(r < 0 ? '¡Empate!' : r ? 'Ganó ' + (S.two ? '' : 'el ') + S.nm[1] : '¡Ganaste!', r < 0 ? 'Cayeron las dos ciudades' : r ? 'Tu ciudad cayó' : 'Tumbaste toda su ciudad'); S.mood[0] = { k: r === 1 ? 'sad' : 'dance', t: 99 }; S.mood[1] = { k: r === 0 ? 'sad' : 'dance', t: 99 }; });
      for (let k = 0; k < 16; k++) later(.8 + k * .24, () => { const m = r < 0 ? k & 1 : r, v = V[m], x = v.g.position.x + rnd(1, N - 1), z = v.g.position.z + rnd(0, N - 2), y = rnd(3, 5.4), c = pick(['#ffd23d', '#ff6fae', '#4f8dff', '#7dea7d', '#ffffff', '#ff8a3a']); G.burst(x, y, z, c, 22, 5, .15); G.burst(x, y, z, '#ffffff', 6, 2.6, .1); G.fxKit.flash(x, y, z, .7, COL.set(c).getHex(), .2); if (k % 2 === 0) G.sfx('nb_puff'); });
    }
  };
  const PH = ['lay', 'open', 'aim', 'fire', 'fin', 'over'];
  const enc = B => B.st.join('');
  function pack() {
    const o = { p: PH.indexOf(H.ph), n: H.turn, r: H.rdy, w: H.wait > 0 ? Math.max(.1, r1(H.wait)) : 0 }; if (S.two && H.hold <= 0 && (H.ph === 'aim' || H.ph === 'lay') && (S.pk = (S.pk || 0) + 1) % 14 === 0) {
      const g = 1 - S.me; o.f = { b: H.bd.map(enc), k: H.bd.map(B => B.lay ? B.lay.map((p, i) => B.known[i] ? [i, p.x, p.z, p.r, B.left[i] ? 0 : 1] : 0).filter(Boolean) : []), l: H.bd[g].lay ? H.bd[g].lay.map(p => [p.x, p.z, p.r]) : 0, t: H.tr[g] };
    } return o;
  }
  const busy = () => S.q.length || S.balls.length || S.owls.length;
  function unpack(a) {
    const ph = PH[a.p]; S.rdy = [a.r[S.me] || (S.sent && a.n === S.turn && (S.ph === 'aim' || S.ph === 'lay') ? 1 : 0), a.r[1 - S.me]]; S.hr = a.r[S.me]; S.hn = a.n; S.hp = ph; S.wait = a.w; if (a.f && !busy()) adopt(a.f, ph, a);
  }
  // Take the whole state as the other phone has it: after a reload, or if something got lost on the way.
  function adopt(f, ph, a) {
    const late = S.ph !== ph || S.turn !== a.n; if (ph === 'lay') { if (f.l && !S.sent) { f.l.forEach((p, i) => setPos(V[0], i, { x: p[0], z: p[1], r: p[2] })); S.sent = 1; dress(V[0]); } return; }
    if (f.l) f.l.forEach((p, i) => { const q = V[0].pos[i]; if (!q || q.x !== p[0] || q.z !== p[1] || q.r !== p[2]) { if (V[0].bld[i]) V[0].bld[i].set = 0; setPos(V[0], i, { x: p[0], z: p[1], r: p[2] }); } });
    for (const m of [0, 1]) {
      const b = m ? 1 - S.me : S.me, v = V[m], s = f.b[b]; for (const k of f.k[b]) { if (m) { const q = v.pos[k[0]]; if (!q) setPos(v, k[0], { x: k[1], z: k[2], r: k[3] }); } v.dead[k[0]] = k[4]; }
      for (let c = 0; c < NN; c++) { const q = s[c], U = L_UP.indexOf(q), O = L_LO.indexOf(q); v.open[c] = q === '.' ? 0 : U >= 0 ? 2 : O >= 0 ? (m ? 3 : 0) : 1; if (U >= 0) v.typ[c] = U; v.cr[c] = q === 'm' ? 1 : 0; v.box[c] = q === '*' ? 1 : 0; } v.dirty = 1;
    }
    S.tr = f.t.slice(); if (late) { S.turn = a.n; S.sel = []; S.bomb = S.sh = S.arm = -1; S.sent = a.r[S.me] ? 1 : 0; clearMarks(); setPh('aim'); }
  }

  /* ---------- laying out the islands and the camera ---------- */
  function place() {                                                          // side by side on a wide screen, one over the other on a tall one
    const L = layoutOf(); S.lt = L; const A0 = V[0].g.position, B0 = V[1].g.position, R = S.rock;
    if (L) { B0.set(CX - 6, 0, CZ - 14.6); A0.set(CX - 6, 0, CZ + 2.6); R[0].g.position.set(CX - 2.6, -.2, CZ + .1); R[1].g.position.set(CX + 2.8, -.2, CZ - .2); }
    else { A0.set(CX - 15, 0, CZ - 6); B0.set(CX + 3, 0, CZ - 6); R[0].g.position.set(CX - .15, 0, CZ + 3.4); R[1].g.position.set(CX + .1, 0, CZ - 3); }
    for (const q of [A0, B0]) q.y0 = 0; S.fitK = ''; if (G.sunAt) G.sunAt(CX, CZ);
  }
  const PIT = 1.06, SP = Math.sin(PIT), CP = Math.cos(PIT), TN = Math.tan(13 * PI / 180);
  // The camera that shows a rectangle of the ground (r: x0, x1, z0, z1) inside a box of the screen (b: left, right, top, bottom, in pixels)
  function fit(r, b) {
    const Wp = innerWidth, Hp = innerHeight, f = Hp / 2 / TN, yc = (b[2] + b[3]) / 2 - Hp / 2, bw = b[1] - b[0], bh = b[3] - b[2]; let lo = 10, hi = 170, tz = 0;
    const sy = (dz, d) => dz * SP * f / (d - dz * CP);
    for (let k = 0; k < 20; k++) {
      const d = (lo + hi) / 2; let a = r[2] - 40, c = r[3] + 40; for (let j = 0; j < 22; j++) { const m = (a + c) / 2; if ((sy(r[2] - m, d) + sy(r[3] - m, d)) / 2 > yc) a = m; else c = m; } tz = (a + c) / 2;
      const w = (r[1] - r[0]) * f / (d - (r[3] - tz) * CP), h = sy(r[3] - tz, d) - sy(r[2] - tz, d); if (w > bw || h > bh) lo = d; else hi = d;
    }
    const px = f / hi; return { d: hi, tz, tx: (r[0] + r[1]) / 2 - ((b[0] + b[1]) / 2 - Wp / 2) / px, px };
  }
  const rectOf = m => { const p = V[m].g.position; return [p.x - 1.25, p.x + N + 1.25, p.z - 1.9, p.z + N + 1.15]; };
  function goal() {                                                           // what to look at now
    const Wp = innerWidth, Hp = innerHeight, tall = Hp > Wp, low = Hp <= 520, top = S.top + (low ? 4 : 40), a = rectOf(0), b = rectOf(1), all = [Math.min(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.max(a[3], b[3])];
    const quiet = S.ph === 'fire' || S.ph === 'open' || S.ph === 'fin' || S.sent, bot = Hp - (tall ? (quiet ? 58 : 142) : low ? 6 : quiet ? 26 : 104), full = [6, Wp - 6, S.top + (low ? 0 : tall ? 8 : 20), bot];
    const two = fit(all, full); let g = two; const near = two.px < 34;
    if (S.ph === 'lay' && !S.sent) g = fit(a, [low ? 236 : 6, Wp - 6, top, bot]);
    else if (S.ph === 'aim' && !S.sent) { const mine = S.arm === ESCUDO; if (near) { g = fit(mine ? a : b, [low ? 316 : 4, Wp - 6, top, bot]); if (tall && !mine) g = fit(b, [4, Wp - 6, top, Math.min(bot, top + (b[3] - b[2]) * g.px * SP + 14)]); } else { const h = mine ? a : b, cx = (h[0] + h[1]) / 2; g = { d: two.d * .985, tz: two.tz, tx: two.tx + (cx - two.tx) * .05, px: two.px }; } }
    return g;
  }
  let camT = 0;
  function cam(c, k) {
    if (!S) return; const now = performance.now(), dt = clamp((now - camT) / 1000, 0, .1); camT = now; if (S.lt !== layoutOf()) { place(); k = 1; }
    if ((S.topN = (S.topN || 0) + 1) % 12 === 1) { const r = $('#arcInfo').getBoundingClientRect(), t = Math.round(Math.max(36, r.bottom)); if (t !== S.top) { S.top = t; arcEl.style.setProperty('--nbT', t + 'px'); } }
    const key = [innerWidth, innerHeight, S.ph, S.sent, S.arm === ESCUDO, S.top].join(); if (key !== S.fitK) { S.fitK = key; S.cg = goal(); }
    const g = S.cg, q = k >= 1 && !S.cam ? 1 : 1 - Math.exp(-dt * 3.6); if (!S.cam || k >= 1 && S.now < .1) S.cam = { d: g.d * (S.now < .1 ? 1.25 : 1), tx: g.tx, tz: g.tz }; const m = S.cam; m.d += (g.d - m.d) * q; m.tx += (g.tx - m.tx) * q; m.tz += (g.tz - m.tz) * q;
    let d = m.d, tx = m.tx, tz = m.tz; if (S.focus) { const f = S.focus; f.t -= dt; f.k = clamp((f.k || 0) + (f.t > .35 ? dt * 2.4 : -dt * 2.4), 0, 1); const e = f.k * f.k * (3 - 2 * f.k); tx += (f.x - tx) * f.a * e; tz += (f.z - tz) * f.a * e; d *= 1 - f.zo * e; if (f.t <= 0 && f.k <= 0) S.focus = null; }   // lean in when a building falls
    c.yaw = 0; c.pitch = PIT; c.ty = 0; c.tx = tx; c.tz = tz; c.zoom = d / c.base; if (G.updateCamera) G.updateCamera(); draw(dt);
  }

  /* ---------- fingers and mouse ---------- */
  const ray = new T.Raycaster(), v2 = new T.Vector2(), pl = new T.Plane(new T.Vector3(0, 1, 0), 0), v3 = new T.Vector3();
  function ground(e, y) { const r = G.renderer.domElement.getBoundingClientRect(); v2.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(v2, G.camera); pl.constant = -y; return ray.ray.intersectPlane(pl, v3) ? v3 : null; }
  function cellAt(e, m, soft) { const p = ground(e, m ? .42 : .15); if (!p) return -1; const o = V[m].g.position; let x = p.x - o.x, z = p.z - o.z; const s = soft ? .8 : 0; if (x < -s || z < -s || x > N + s || z > N + s) return -1; return ID(clamp(Math.floor(x), 0, N - 1), clamp(Math.floor(z), 0, N - 1)); }
  const screenOf = (x, y, z) => { v3.set(x, y, z).project(G.camera); return [(v3.x + 1) / 2 * innerWidth, (1 - v3.y) / 2 * innerHeight]; };
  function pad(type, e) {
    if (!S || A.over) return;
    if (type === 'down') { if (e.button > 0) { if (S.drag && e.button === 2) turnB(S.drag.i); return; } if (S.pid !== undefined && S.pid !== null) return; S.pid = e.pointerId; }
    else if (S.pid !== undefined && S.pid !== null && S.pid !== e.pointerId) return;
    if (S.ph === 'lay' && !S.sent) layIn(type, e); else if (S.ph === 'aim' && !S.sent) aimIn(type, e); else { S.hov = -1; S.drag = null; }
    if (type === 'up') { S.pid = null; if (e.pointerType !== 'mouse') S.hov = -1; }
  }
  // Moving one's own buildings: drag to move, a tap turns them.
  function layIn(type, e) {
    const v = V[0];
    if (type === 'down') { const c = cellAt(e, 0), i = c >= 0 ? nearB(e) : -1; if (i < 0) return; const p = ground(e, .15), q = v.pos[i]; S.drag = { i, x0: e.clientX, y0: e.clientY, ox: p.x - v.g.position.x - q.x, oz: p.z - v.g.position.z - q.z, r: q.r, mv: 0, at: null }; S.last = i; S.hint = 0; return; }
    const D = S.drag; if (!D) { if (type === 'move' && e.pointerType === 'mouse') { const i = nearB(e); arcEl.style.cursor = i >= 0 ? 'grab' : ''; S.hovB = i; } return; }
    if (type === 'move') {
      if (!D.mv && hyp(e.clientX - D.x0, e.clientY - D.y0) < 9) return; if (!D.mv) { D.mv = 1; G.sfx('nb_lift'); } D.e = { clientX: e.clientX, clientY: e.clientY }; track(D);
    } else {
      S.drag = null; if (e.type === 'pointercancel') return; if (!D.mv) { turnB(D.i); return; }
      if (D.at) { const o = v.pos[D.i]; if (o.x !== D.at.x || o.z !== D.at.z || o.r !== D.at.r) setPos(v, D.i, D.at); v.bld[D.i].drop = 1; } else { G.sfx('nb_unmark'); v.bld[D.i].drop = 1; }
    }
  }
  function track(D) {
    const p = ground(D.e, .15); if (!p) return; const v = V[0], s = SHP[D.i][D.r & 3], x = p.x - v.g.position.x - D.ox, z = p.z - v.g.position.z - D.oz; D.x = x; D.z = z; const at = nearest(v.pos, D.i, x, z, D.r, 2.6), was = D.at;
    D.at = at; if (at && (!was || was.x !== at.x || was.z !== at.z)) G.sfx('nb_tick'); D.s = s;
  }
  function nearB(e) {                                                         // the building under the finger (or right beside it)
    const p = ground(e, .35); if (!p) return -1; const v = V[0], x = p.x - v.g.position.x, z = p.z - v.g.position.z; let best = -1, bd = kit.touchy ? 1.1 : .62;
    for (let i = 0; i < NP; i++) { const q = v.pos[i]; if (!q) continue; for (const c of cellsOf(i, q)) { const d = hyp(c % N + .5 - x, (c / N | 0) + .5 - z); if (d < bd) { bd = d; best = i; } } } return best;
  }
  const nextR = (i, r, k) => ROTS[i][(ROTS[i].indexOf(r) + k) % ROTS[i].length];
  function turnB(i) {
    const v = V[0]; if (i == null || i < 0 || !v.pos[i]) return; const D = S.drag; if (D && D.i === i && D.mv) { const a = SHP[i][D.r & 3], r = nextR(i, D.r, 1), b = SHP[i][r]; D.ox += (b.w - a.w) / 2; D.oz += (b.h - a.h) / 2; D.r = r; G.sfx('nb_turn'); track(D); return; }
    const q = v.pos[i], a = SHP[i][q.r & 3]; for (let k = 1; k < ROTS[i].length; k++) { const r = nextR(i, q.r, k), b = SHP[i][r], n = nearest(v.pos, i, q.x + (a.w - b.w) / 2, q.z + (a.h - b.h) / 2, r, 2.05); if (n) { setPos(v, i, n); v.bld[i].hop = 1; G.sfx('nb_turn'); return; } }
    v.bld[i].no = .4; G.sfx('nb_unmark'); A.toast('Ahí no cabe girado', '');
  }
  function shuffle() { const L = randomLay(); L.forEach((p, i) => { setPos(V[0], i, p); V[0].bld[i].hop = 1.6 + i * .12; }); G.sfx('nb_wind'); }
  // Choosing where to shoot: slide the mark over the clouds and let go. Another tap takes it back.
  function aimIn(type, e) {
    const m = S.arm === ESCUDO ? 0 : 1, c = cellAt(e, m, type !== 'down' && S.dn), mouse = e.pointerType === 'mouse';
    if (type === 'down') { S.dn = c >= 0; S.hov = c; if (c >= 0) { S.hint = 0; G.sfx('nb_tick'); } return; }
    if (type === 'move') { if (!S.dn && !mouse) return; if (c !== S.hov) { S.hov = c; if (c >= 0 && S.dn) G.sfx('nb_tick'); } return; }
    const go = S.dn && c >= 0 && e.type !== 'pointercancel'; S.dn = 0; if (go) tapCell(c);
  }
  const need = () => { let n = 0; for (let c = 0; c < NN && n < SHOTS; c++) if (V[1].open[c] === 0 || V[1].open[c] === 3) n++; return n; };
  function tapCell(c) {
    const v = V[1], free = v.open[c] === 0 || v.open[c] === 3, k = S.sel.indexOf(c);
    S.hint = 0; if (S.arm === ESCUDO) { S.sh = mid3(c); S.arm = -1; G.sfx('nb_shield'); return; }
    if (S.arm === BUHO) { if (!spots(mid3(c), AREA).some(q => v.open[q] === 0)) { G.sfx('nb_unmark'); return; } S.arm = -1; A.cmd('owl', { c: mid3(c), n: S.turn }); return; }
    if (S.arm === BOMBA) { if (!free) { G.sfx('nb_unmark'); return; } S.arm = -1; if (k < 0) { if (S.sel.length >= need()) S.sel.pop(); S.sel.push(c); } S.bomb = c; G.sfx('nb_mark'); return; }
    if (k >= 0) { S.sel.splice(k, 1); if (S.bomb === c) S.bomb = -1; G.sfx('nb_unmark'); return; }
    if (!free) { G.sfx('nb_unmark'); return; }
    if (S.sel.length >= need()) { const o = S.sel.pop(); if (S.bomb === o) S.bomb = c; } S.sel.push(c); G.sfx('nb_mark'); if (S.sel.length === need()) G.sfx('nb_turn');
  }
  function send(c, d) { S.sent = 1; S.sentT = performance.now(); S.lastCmd = [c, d]; S.rdy[0] = 1; S.hov = -1; S.drag = null; S.arm = -1; arcEl.style.cursor = ''; A.cmd(c, d); G.sfx('nb_ready'); S.mood[0] = { k: 'cheer', t: .8 }; }
  function act(id) {
    if (!S) return; const lay = S.ph === 'lay' && !S.sent, aim = S.ph === 'aim' && !S.sent;
    if (id === 'mix' && lay) { S.drag = null; shuffle(); }
    else if (id === 'rot' && lay) turnB(S.drag ? S.drag.i : S.hovB >= 0 ? S.hovB : S.last);
    else if (id === 'ok' && lay) send('lay', { l: V[0].pos.map(p => [p.x, p.z, p.r]) });
    else if (id === 'go' && aim) { const n = need() - S.sel.length; if (n > 0) { G.sfx('nb_unmark'); A.toast(n === 1 ? 'Te falta elegir 1 nube' : 'Te faltan ' + n + ' nubes por elegir', ''); return; } send('go', { s: S.sel.slice(), b: S.bomb, e: S.sh, n: S.turn }); }
    else if (id[0] === 't' && aim) {
      const k = +id[1]; if (k === BOMBA && S.bomb >= 0) { S.bomb = -1; G.sfx('nb_unmark'); return; } if (k === ESCUDO && S.sh >= 0) { S.sh = -1; G.sfx('nb_unmark'); return; }
      if (S.arm === k) { S.arm = -1; G.sfx('nb_unmark'); return; } if (S.tr[k] <= 0) { G.sfx('nb_unmark'); A.toast('Ya no te quedan. Los cofres te dan más', ''); return; } S.arm = k; S.hov = -1; G.sfx('nb_turn');
    }
  }
  function setPh(p) {
    S.ph = p; S.phT = 0; S.hov = -1; S.drag = null; S.fitK = '';
    if (p === 'lay') A.setActs([{ id: 'mix', name: 'Revolver', key: 'Z', code: 'KeyZ', cls: 'mid' }, { id: 'rot', name: 'Girar', key: 'R', code: 'KeyR', keyOnly: 1 }, { id: 'ok', name: '¡Listo!', key: 'Enter', code: 'Enter', cls: 'big rdy' }]);
    else if (p === 'aim') { A.setActs(TR.map((t, i) => ({ id: 't' + i, name: t.name, key: String(i + 1), code: 'Digit' + (i + 1) })).concat([{ id: 'go', name: '¡Fuego!', key: 'Espacio', code: 'Space', cls: 'big' }])); const L = trThumbs(); TR.forEach((t, i) => { const e = $('#arc .ab[data-a="t' + i + '"]'); if (e) e.style.setProperty('--ic', `url(${L[t.k]})`); }); }
  }
  function acts() {
    if (!S) return; const quiet = S.sent || S.ph === 'fire' || S.ph === 'open' || S.ph === 'fin' || A.wait > 0; arcEl.classList.toggle('quiet', !!quiet);
    if (S.ph === 'aim') { const n = need(), k = S.sel.length; TR.forEach((t, i) => { const used = i === BOMBA && S.bomb >= 0 || i === ESCUDO && S.sh >= 0, left = S.tr[i] - (used ? 1 : 0); A.act('t' + i, { n: left > 0 ? left : used ? '✓' : '', off: !used && left <= 0, cls: S.arm === i || used ? 'arm' : S.got[i] > 0 ? 'got' : '' }); }); A.act('go', { n: '●'.repeat(k) + '○'.repeat(Math.max(0, n - k)), off: k < n, cls: k >= n ? 'rdy' : '' }); }
    // the line of help under the panels
    let t = ''; const o = S.nm[1]; if (S.ph === 'lay') t = S.sent ? (S.rdy[1] ? '' : 'Esperando a que ' + o + ' acomode su ciudad…') : 'Arrastra para mover · toca para girar'; else if (S.ph === 'aim') t = S.sent ? (S.rdy[1] ? '' : 'Esperando ' + (S.two ? 'a ' : 'al ') + o + '…') : S.arm >= 0 ? TR[S.arm].tip : S.turn < 3 && S.sel.length < need() ? 'Toca 4 nubes de la isla ' + (S.two ? 'de ' : 'del ') + o : ''; A.tip(A.over ? '' : t);
  }
  function hud() {
    if (!S) return ''; const chip = m => { const v = V[m], L = thumbs(v.col); return `<div class="nbc m${m}" style="--c:${v.col[0]}"><b>${esc(S.sn[m])}</b>${S.rdy[m] && (S.ph === 'aim' || S.ph === 'lay') ? '<span class="ok">✔</span>' : ''}${PC.map((p, i) => { let hit = 0; if (!v.dead[i]) for (let c = 0; c < NN && !hit; c++) if (v.open[c] === 2 && v.typ[c] === i) hit = 1; return `<span class="nbi${v.dead[i] ? ' x' : hit ? ' f' : ''}${v.newDead[i] > 0 ? ' new' : ''}" style="background-image:url(${L[p.k]})"></span>`; }).join('')}</div>`; };
    const w = S.wait > 0 && !S.sent ? Math.ceil(S.wait) : 0, sub = S.ph === 'lay' ? (S.sent ? 'Listo' : 'Acomoda') : S.ph === 'aim' ? (S.sent ? 'Listo' : S.rdy[1] && S.two ? 'Te esperan' : 'Elige') : S.ph === 'fire' ? 'Tú ' + S.hits[0] + ' · ' + esc(S.sn[1]) + ' ' + S.hits[1] : '';
    return chip(0) + `<div class="nbt${w && w <= 10 ? ' hot' : ''}">${S.ph === 'lay' || S.ph === 'open' ? 'Tu ciudad' : 'Turno ' + S.turn}<small>${w ? w + ' s' : sub || '&nbsp;'}</small></div>` + chip(1);
  }

  /* ---------- everything that moves on the screen ---------- */
  function clearMarks() { for (const [, t] of S.tg) root.remove(t.g); S.tg.clear(); }
  function unmark(c) { const t = S.tg.get(c); if (t) t.out = 1; }
  function drawView(v, dt) {
    const t = S.now; if (v.dirty) dress(v); let i;
    // the city
    for (i = 0; i < NP; i++) {
      const b = v.bld[i], p = v.pos[i]; if (!b || !p) continue; const D = v.m === 0 && S.drag && S.drag.i === i && S.drag.mv ? S.drag : null, s = SHP[i][(D ? D.r : p.r) & 3]; let tx = p.x + s.w / 2, tz = p.z + s.h / 2, k = Math.min(1, dt * 14); if (D) { tx = D.x + s.w / 2; tz = D.z + s.h / 2; k = Math.min(1, dt * 26); }
      b.x += (tx - b.x) * k; b.z += (tz - b.z) * k; let a = -((D ? D.r : p.r) & 3) * PI / 2 - b.ry; a = A.wrap(a); b.ry += a * Math.min(1, dt * 15); b.lift += ((D ? .75 : 0) - b.lift) * Math.min(1, dt * 14);
      if (b.y > 0 || b.vy > 0) { b.vy = (b.vy || 0) - 34 * dt; b.y += b.vy * dt; if (b.y <= 0) { b.y = 0; b.vy = 0; b.sq = 1; if (!b.soft) { const w = v.g.position; for (const c of cellsOf(i, p)) dust(w.x + c % N + .5, .15, w.z + (c / N | 0) + .5, TI.g[0], 3, 2.2, .13); G.sfx('nb_drop'); shake(.06); } b.soft = 0; } }
      if (b.hop > 0) { b.vy = 3.2 + b.hop * 1.7; b.y = .01; b.hop = 0; b.soft = 0; } if (b.drop && b.lift < .5) { b.drop = 0; b.sq = 1; G.sfx('nb_drop'); const w = v.g.position; for (const c of cellsOf(i, p)) dust(w.x + c % N + .5, .15, w.z + (c / N | 0) + .5, TI.g[0], 3, 2.2, .13); }
      b.sq = Math.max(0, b.sq - dt * 3.4); const q = Math.sin(b.sq * PI * 2.4) * b.sq * .16; let y = b.y + b.lift, rz = 0, sy = 1 - q; if (b.no > 0) { b.no -= dt; rz = Math.sin(t * 40) * .05; }
      if (b.fall) { const f = b.fall; f.t += dt; if (f.t < .5) { rz = Math.sin(t * 46) * .035 * (.4 + f.t * 2); y = Math.max(0, .5 - f.t * 2.4) * .5; } else { const e = (f.t - .5) / .55; y = -e * e * .7; sy = Math.max(.12, 1 - e * .8); rz = e * .22 + Math.sin(t * 40) * .02; } }
      b.g.position.set(b.x, y, b.z); b.g.rotation.set(0, b.ry, rz); b.g.scale.set(1 + q * .5, sy, 1 + q * .5); if (b.blades) { b.blades.rotation.z += dt * 1.3; b.head.rotation.y = -b.ry; } if (b.beam) { b.beam.rotation.y = t * .9; b.beam.visible = !!TI.lamp; }
    }
    for (const [c, m] of v.ruin) { const s = m.scale.x; if (s < 1) m.scale.setScalar(Math.min(1, s + dt * 6)); }
    // clouds: they breathe, rise under the finger and shrink away when opened
    if (v.cl) {
      const hs = S.ph === 'aim' && S.hov >= 0 && S.arm !== ESCUDO ? S.hov : -1, set = hs < 0 ? null : S.arm === BUHO ? spots(mid3(hs), AREA) : S.arm === BOMBA ? spots(hs, PLUS) : [hs], hx = hs % N, hz = hs / N | 0; if (S.wave !== undefined && S.wave !== null) { S.wave += dt * 1.15; }
      const bset = S.bomb >= 0 && S.ph === 'aim' ? spots(S.bomb, PLUS) : null, cn = [0, 0, 0];
      for (let c = 0; c < NN; c++) {
        const x = c % N, z = c / N | 0, vr = h2(x * 3 + 1, z * 5) * 3 | 0, far = hyp(x - 5.5, z - 5.5) / 8; let to = v.ct[c]; if (S.wave !== undefined && S.wave !== null) { if (S.bare) { if (S.wave > far) to = 0; else to = v.open[c] ? 0 : 1; } else if (S.wave < far * 1.1) to = 0; }
        v.ck[c] += (to - v.ck[c]) * Math.min(1, dt * (to ? 7 : 8.5)); const k = v.ck[c]; if (k < .03) continue; const on = set && set.includes(c); v.hl[c] += ((on ? 1 : 0) - v.hl[c]) * Math.min(1, dt * 18); const b = Math.sin(t * 1.25 + x * .75 + z * .55) * .055 + Math.sin(t * .8 - x * .4 + z) * .03;
        setM(v.cl[vr], cn[vr], x + .5, .1 + b + v.hl[c] * .22 + (1 - k) * .35, z + .5, k * (1 + v.hl[c] * .05), k * (.86 + h2(x, z) * .3), k * (1 + v.hl[c] * .05), (h2(x + 9, z) * 4 | 0) * PI / 2);
        COL.set(TI.cl[(x + z) & 1]); if (on) COL.lerp(C2.set(TI.hi), .9); else if (bset && bset.includes(c)) COL.lerp(C2.set('#ffb45a'), .55); else if (hs >= 0 && S.arm < 0 && (x === hx || z === hz)) COL.lerp(C2.set(TI.row), .75); v.cl[vr].setColorAt(cn[vr]++, COL);
      }
      v.cl.forEach((q, j) => { q.count = cn[j]; q.instanceMatrix.needsUpdate = true; q.instanceColor.needsUpdate = true; }); if (S.wave > 2.4) S.wave = S.bare ? S.wave : null;
    }
    // flowers, bushes and somebody grazing where there is nothing else
    for (i = 0; i < v.dIm.length; i++) { const im = v.dIm[i], L = v.dList[i]; let n = 0; for (const c of L) { let to = v.dt[c]; if (v.m === 0 && S.drag && S.drag.mv && S.dcs && S.dcs.includes(c)) to = 0; if (v.m && v.ck[c] > .35) to = 0; v.dk[c] += (to - v.dk[c]) * Math.min(1, dt * 7); const k = v.dk[c]; if (k < .03) continue; const x = c % N, z = c / N | 0; let y = 0, ry = h2(x, z + 4) * 6.28; if (i === TI.hop) { const u = (t * .5 + h2(x, z)) % 1; y = u < .16 ? Math.sin(u / .16 * PI) * .22 : 0; ry += Math.floor(t * .5 + h2(x, z)) * 1.1; } setM(im, n++, x + .5, y, z + .5, k, k, k, ry); } im.count = n; im.instanceMatrix.needsUpdate = true; }
    // fire on what is burning, smoke on what has fallen
    let nf = 0, ns = 0; for (const [c, m] of v.ruin) { if (!m.visible) continue; const x = c % N + .5, z = (c / N | 0) + .5, dead = v.dead[v.typ[c]], f = .75 + Math.sin(t * 13 + c) * .16 + Math.sin(t * 21 + c * 3) * .1; if (!dead && nf < CELLS) { setM(v.fire, nf++, x - .12, .32, z + .1, f, f * (1 + Math.sin(t * 17 + c) * .14), f, t * 1.5 + c); } for (let j = 0; j < (dead ? 1 : 3) && ns < CELLS * 3; j++) { const u = (t * (dead ? .22 : .42) + j / 3 + h2(c, 5)) % 1, s = (.1 + u * .24) * (1 - u * u) * (dead ? .8 : 1); setM(v.smoke, ns++, x + Math.sin(u * 5 + c) * .12, .6 + u * (dead ? .9 : 1.6), z - u * .15, s, s, s, u * 3); } }
    v.fire.count = nf; v.fire.instanceMatrix.needsUpdate = true; v.smoke.count = ns; v.smoke.instanceMatrix.needsUpdate = true;
    // tiles lit on my own island: where a building will land, the shield, what the owl saw
    if (v.m === 0) {
      let n = 0; const put = (c, h) => { if (n >= 16) return; setM(v.foot, n, c % N + .5, .045, (c / N | 0) + .5, 1, 1, 1); v.foot.setColorAt(n++, COL.set(h)); }, D = S.drag; S.dcs = null;
      if (S.ph === 'lay' && D && D.mv) { if (D.at) { S.dcs = cellsOf(D.i, D.at); for (const c of S.dcs) put(c, '#7dff8a'); } else for (const q of SHP[D.i][D.r & 3].c) { const x = Math.round(D.x) + q[0], z = Math.round(D.z) + q[1]; if (inB(x, z)) put(ID(x, z), '#ff5a4a'); } }
      if (S.ph === 'aim' && S.arm === ESCUDO && S.hov >= 0) for (const c of spots(mid3(S.hov), AREA)) put(c, '#7fd0ff');
      for (let c = 0; c < NN; c++) if (v.spy[c] > 0) { v.spy[c] -= dt; if (v.spy[c] > 1 || Math.sin(t * 20) > 0) put(c, '#ffe36e'); }
      v.foot.count = n; v.foot.instanceMatrix.needsUpdate = true; v.foot.instanceColor.needsUpdate = true;
      if (S.sh >= 0 && S.ph === 'aim') showDome(0, S.sh, .2);
    }
    if (v.dome) { const d = v.dome; d.on -= dt; d.k += ((d.on > 0 ? 1 : 0) - d.k) * Math.min(1, dt * 9); d.hit = Math.max(0, d.hit - dt * 3.5); d.g.visible = d.k > .02; const r = 1.78 * d.k * (1 + d.hit * .06); d.g.position.set(d.c % N + .5, 0, (d.c / N | 0) + .5); d.g.scale.set(r, r * .92, r); d.g.rotation.y = t * .3; d.g.children[0].material.opacity = .2 + d.hit * .4 + Math.sin(t * 3) * .03; d.g.children[1].material.opacity = .2 + d.hit * .6; }
    for (i = 0; i < NP; i++) if (v.newDead[i] > 0) v.newDead[i] -= dt;
    v.g.position.y = Math.sin(t * .55 + v.m * 2) * .045;
  }
  function draw(dt) {
    S.now += dt; S.phT += dt; for (const v of V) drawView(v, dt); drawRock(S.rock[0], dt); drawRock(S.rock[1], dt); for (let i = 0; i < 3; i++) if (S.got[i] > 0) S.got[i] -= dt; if (vigT > 0 && (vigT -= dt) <= 0) vigEl.classList.remove('on');
    // the marks over the clouds
    if (S.ph === 'aim' && !S.sent || S.sent && S.ph === 'aim') for (const c of S.sel) if (!S.tg.has(c)) { const g = new T.Mesh(SH.target, VOX.MAT); g.scale.setScalar(.01); root.add(g); S.tg.set(c, { g, k: 0, out: 0 }); }
    for (const [c, m] of S.tg) { if (S.ph === 'aim' && !S.sel.includes(c)) m.out = 1; else if (S.ph === 'aim') m.out = 0; m.k += ((m.out ? 0 : 1) - m.k) * Math.min(1, dt * 14); if (m.out && m.k < .05) { root.remove(m.g); S.tg.delete(c); continue; } const w = W3(1, c, 0), b = c === S.bomb; m.g.geometry = b ? SH.targetB : SH.target; m.g.position.set(w.x, .74 + Math.sin(S.now * 4 + c) * .05 + (1 - m.k) * .5, w.z); m.g.rotation.y = b ? S.now * 1.6 : Math.sin(S.now * 2 + c) * .12; m.g.scale.setScalar(m.k * (b ? 1.12 : 1) * (1 + Math.sin(S.now * 5) * .03)); }
    if (S.ph === 'aim' && !S.sent) { const L = S.hov >= 0 && S.arm !== ESCUDO ? S.hov : S.sel.length ? S.sel[S.sel.length - 1] : -1; if (L >= 0) S.rock[0].aim(W3(1, L, 0)); } if (S.ph === 'aim') S.rock[1].aim(W3(0, 60 + Math.round(Math.sin(S.now * .5) * 5), 0));
    // where the shots coming to my island will land
    let n = 0; for (let i = S.marks.length - 1; i >= 0; i--) { const q = S.marks[i]; q.t += dt; if (q.t > q.dur) { S.marks.splice(i, 1); continue; } const g = S.inc[n] || (S.inc[n] = (() => { const x = new T.Mesh(SH.dart, VOX.MAT); root.add(x); return x; })()); n++; g.visible = true; const k = q.t / q.dur; g.position.set(q.x, .5 + (1 - k) * .9 + Math.sin(S.now * 14) * .08, q.z); g.scale.setScalar(.8 + k * .35); g.rotation.y = S.now * 3; } for (; n < S.inc.length; n++) S.inc[n].visible = false;
    // the name of the cell under the finger
    const lb = S.ph === 'aim' && S.hov >= 0 && S.arm < 0 && !A.over && !A.paused; labEl.classList.toggle('on', lb); if (lb) { const w = W3(1, S.hov, .5), p = screenOf(w.x, w.y, w.z); labEl.style.transform = `translate(${p[0]}px,${p[1] - (kit.touchy ? 62 : 44)}px)`; labEl.firstChild.textContent = cellName(S.hov); labEl.classList.toggle('bad', V[1].open[S.hov] === 1 || V[1].open[S.hov] === 2); }
    // the first time, a hand shows what to do
    const hd = S.hint && !A.over && !A.paused && (S.ph === 'lay' && S.phT > 1.6 || S.ph === 'aim' && S.phT > 1.2) && !S.sent; handEl.classList.toggle('on', !!hd); if (hd) { let x, y, z, press = 0; const u = (S.now * .55) % 1; if (S.ph === 'lay') { const p = V[0].pos[0], s = SHP[0][p.r & 3], w = W3(0, ID(p.x, p.z), .5), k = clamp((u - .25) / .45, 0, 1); x = w.x + s.w / 2 - .5 + (p.x > 5 ? -1 : 1) * 2.4 * k * k * (3 - 2 * k); y = .6; z = w.z + s.h / 2 - .5; press = u > .15 && u < .8 ? 1 : 0; } else { const w = W3(1, [52, 78, 41, 91][Math.floor(S.now * .55) % 4], .5); x = w.x; y = .5; z = w.z; press = u > .4 && u < .65 ? 1 : 0; } const p = screenOf(x, y, z); handEl.style.transform = `translate(${p[0]}px,${p[1]}px) scale(${press ? .86 : 1})`; }
  }
  function view(dt) {
    if (!S) return; runQ(dt); stepBalls(dt); stepOwls(dt);
    if (S.wait > 0 && !H) S.wait = Math.max(0, S.wait - dt);
    const t = performance.now(); if (S.sent && S.lastCmd && !A.host() && S.hp === S.ph && S.hn === S.turn && !S.hr && (S.ph === 'lay' || S.ph === 'aim') && t - S.sentT > 1700) { S.sentT = t; A.cmd(S.lastCmd[0], S.lastCmd[1]); }   // the answer never got there: say it again
    if (S.two && !S.sent && S.wait > .3 && S.wait < 5.5 && Math.ceil(S.wait) !== S.tk) { S.tk = Math.ceil(S.wait); G.sfx('click'); }
    if (S.two && !S.sent && S.wait > 0 && S.wait < .3) { if (S.ph === 'lay') { S.drag = null; act('ok'); } else if (S.ph === 'aim') { const F = []; for (let c = 0; c < NN; c++) if ((V[1].open[c] === 0 || V[1].open[c] === 3) && !S.sel.includes(c)) F.push(c); while (S.sel.length < need() && F.length) S.sel.push(F.splice(ri(F.length), 1)[0]); act('go'); } }   // time is up: whatever is chosen goes
  }

  /* ---------- start and end ---------- */
  function init(o) {
    shared(); A.wait = 0; TI = THEMES[o.map] || THEMES.prado; SH.deco = TI.geo || (TI.geo = TI.deco.map(geoU)); const two = !!o.net, meK = o.me === 'yorka' ? 'yorka' : 'lucho', me = two && meK === 'yorka' ? 1 : 0, keys = two ? ['lucho', 'yorka'] : [meK, 'maq'], tut = A.rec('nubes').tut || 0;
    S = { ph: 'lay', phT: 0, two, me, keys, diff: o.diff || 'normal', turn: 0, now: 0, q: [], balls: [], owls: [], marks: [], inc: [], hits: [0, 0], shield: [-1, -1], mood: [{ k: '', t: 0 }, { k: '', t: 0 }], rdy: [0, 0], sel: [], bomb: -1, sh: -1, arm: -1, hov: -1, tr: [1, 1, 1], got: [0, 0, 0], tg: new Map(), top: 52, sent: 0, wait: 0, vn: 0, wave: null, bare: 0, hint: tut < 2 ? 1 : 0, last: 0, hovB: -1 };
    root = new T.Group(); A.group().add(root); const hs = keys.map((k, i) => k === 'maq' ? A.addHero('maq', 1, CX, CZ, { g: bear(), id: 3, name: 'Capitán Oso', col: TEAMC.maq[0], bot: true }) : A.addHero(k, i, CX, CZ)); for (const h of hs) h.sc = 1.5; A.my = hs[me]; S.hero = [hs[me], hs[1 - me]]; S.nm = [hs[me].name, hs[1 - me].name]; S.sn = S.nm.map(n => n === 'Capitán Oso' ? 'Oso' : n);
    const cm = TEAMC[keys[me]], cr = TEAMC[keys[1 - me]]; V = [mkView(0, cm, 3), mkView(1, cr, 8)]; S.rock = [mkRock(0, cm), mkRock(1, cr)]; place(); camT = performance.now(); arcEl.classList.add('nb'); verEl.classList.remove('on');
    randomLay().forEach((p, i) => { setPos(V[0], i, p); const b = V[0].bld[i]; b.y = 7 + i * 2.6; b.vy = 0; }); for (const v of V) dress(v); V[1].ck.fill(1);
    H = null; AI.t = 0; AI.w = 0; if (A.host()) H = { ph: 'lay', bd: [mkBoard(), mkBoard()], tr: [[1, 1, 1], [1, 1, 1]], pk: [null, null], rdy: [0, 0], wait: 0, turn: 0, T: 0, hold: 0, st: [0, 1].map(() => ({ sh: 0, ok: 0, best: 0, ch: 0, ow: 0, dn: 0 })) };
    setPh('lay'); const r = A.rec('nubes'); r.tut = tut + 1; A.saveRec();
  }
  function clear() {
    if (root) { root.traverse(m => { if (m.userData && m.userData.own) { const t = m.material; if (t.map) t.map.dispose(); t.dispose(); m.geometry.dispose(); } if (m.isInstancedMesh) m.dispose(); }); G.disposeObj(root); if (root.parent) root.parent.remove(root); for (const v of V) if (v.dome) for (const m of v.dome.g.children) m.material.dispose(); }
    S = H = V = root = null; arcEl.classList.remove('nb', 'quiet'); arcEl.style.cursor = ''; for (const e of [labEl, handEl, verEl, vigEl]) e.classList.remove('on'); vigT = 0;
  }
  function endView(d) {
    const me = S.me, a = d.st[me], b = d.st[1 - me], win = d.w < 0 ? undefined : d.w === me, pc = s => s[0] ? Math.round(s[1] / s[0] * 100) : 0, R = A.rec('nubes'); let rec = false;
    if (S.two) { if (d.w >= 0) { R.vs = R.vs || [0, 0]; R.vs[d.w]++; } else R.tie = (R.tie || 0) + 1; }
    else { const q = R[S.diff] = R[S.diff] || { w: 0, l: 0, t: 0 }; if (win) { q.w++; if (!q.t || d.n < q.t) { rec = q.w > 1; q.t = d.n; } } else q.l++; } A.saveRec();
    const p = pc(a), up = d.up[me].reduce((n, v) => n + v, 0), sub = win === undefined ? 'Cayeron las dos ciudades en el mismo turno' : win ? (up === NP ? '¡Sin perder un solo edificio!' : p >= 45 ? 'Puntería de halcón' : a[3] >= 2 ? 'Encontraste todos los cofres' : up === 1 ? 'Por un pelito' : a[2] >= 4 ? 'Con turnos de miedo' : 'Su ciudad quedó en ruinas') : (d.up[1 - me].reduce((n, v) => n + v, 0) === 1 ? 'Te faltaba tumbar uno solo' : 'La revancha está a un botón');
    const row = (n, x, y) => [n, `<span class="nbv">${x}</span><span class="nbv">${y}</span>`]; setTimeout(() => { const s = $('#arcSheet .stack'); if (s && A.over && !$('#arcSheet [data-o="nbsee"]')) { const q = document.createElement('button'); q.className = 'btn alt'; q.dataset.o = 'nbsee'; q.textContent = 'Ver cómo quedó'; s.insertBefore(q, s.lastElementChild); } }, 0);
    return { win, rec, title: win === undefined ? '¡Empate!' : win ? '¡Ganaste!' : 'Ganó ' + (S.two ? '' : 'el ') + esc(S.nm[1]), sub, rows: [row('', '<b style="color:' + V[0].col[0] + '">' + esc(S.sn[0]) + '</b>', '<b style="color:' + V[1].col[0] + '">' + esc(S.sn[1]) + '</b>'), row('Edificios en pie', up, d.up[1 - me].reduce((n, v) => n + v, 0)), row('Puntería', p + ' %', pc(b) + ' %'), row('Mejor turno', a[2], b[2]), row('Cofres', a[3], b[3]), ['Turnos', d.n]] };
  }

  A.short.nubes = 'Tu ciudad contra la suya';
  A.reg('nubes', {
    name: 'Batalla entre Nubes', col: '#3f8fd8', tag: 'Cada quien esconde su ciudad bajo las nubes. Adivina dónde está la otra y túmbala primero. Se juega bien con el celular de pie o acostado.',
    maps: [{ k: 'prado', name: 'Pradera', map: 'arena_nubes_prado' }, { k: 'nieve', name: 'Nevada', map: 'arena_nubes_nieve' }, { k: 'noche', name: 'Noche', map: 'arena_nubes_noche' }],
    modes: [{ k: 'bot', name: 'Contra la máquina', sub: 'para practicar' }, { k: 'vs', name: '1 contra 1', net: 1 }], bots: o => o.mode !== 'vs', port: 1, fixed: true, pic: () => { shared(); return thumbs(TEAMC.lucho).cas; }, noHeroBar: true,
    how: () => ['<b>Acomoda</b> tus 6 edificios: arrastra para mover, toca para girar.', 'Cada turno los dos eligen 4 nubes <b>al mismo tiempo</b> y disparan.', '¿Algo arde? Ahí hay un edificio: busca el resto alrededor. Nunca están pegados entre sí.', '<b>Búho:</b> destapa 9 nubes. <b>Bomba:</b> un tiro que pega en cruz. <b>Escudo:</b> cuida 9 casillas tuyas ese turno. Los cofres dan más.', 'Gana quien tumbe primero toda la otra ciudad.'],
    record() { const R = A.rec('nubes'), o = []; if (R.vs) o.push('Entre ustedes: Lucho ' + R.vs[0] + ' · Yorka ' + R.vs[1]); const w = ['easy', 'normal', 'hard'].reduce((n, k) => n + (R[k] ? R[k].w : 0), 0), b = ['easy', 'normal', 'hard'].map(k => R[k] && R[k].t).filter(Boolean); if (w) o.push('Contra la máquina: ' + w + (w === 1 ? ' ganada' : ' ganadas') + ', la mejor en ' + Math.min(...b) + ' turnos'); return o.join('. '); },
    init, clear, step, view, cam, pad, act, acts, hud, cmd, ev: EVN, pack, unpack, endView, pick(o) { if (o === 'nbsee') { $('#arcOv').classList.add('hidden'); verEl.classList.add('on'); } }, raw: () => ({ S, H, V, AI, act, tapCell, need, randomLay, odds, aiShots, SHP, PC, fits })
  });
})();
