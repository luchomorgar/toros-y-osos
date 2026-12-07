// Draws the west half of each paintball field (38 x 50; the east half is the mirror) and checks that it can be played.
const HW = 38, H = 50, W = 76;
let g, rs;
const rng = s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
const init = seed => { g = Array.from({ length: H }, () => Array(HW).fill(' ')); rs = rng(seed); };
const inb = (x, z) => x >= 0 && x < W && z >= 0 && z < H;
const get = (x, z) => inb(x, z) ? g[z][x < HW ? x : W - 1 - x] : ' ';
const set = (x, z, c) => { if (x >= 0 && x < HW && z >= 0 && z < H) g[z][x] = c; };
const rect = (x0, z0, x1, z1, c) => { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) set(x, z, c); };
const WALK = '.=,%_DAFPH';
const walk = (x, z) => WALK.includes(get(x, z));
const put = (x, z, rows) => rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] !== '?') set(x + i, z + j, r[i]); });
// a building one can walk into: walls, a floor, doors and windows
const room = (x0, z0, x1, z1, doors, wins) => { rect(x0, z0, x1, z1, '#'); rect(x0 + 1, z0 + 1, x1 - 1, z1 - 1, '_'); for (const d of doors || []) set(d[0], d[1], 'D'); for (const w of wins || []) set(w[0], w[1], 'W'); };
const base = (x, z) => { rect(x - 2, z - 2, x + 2, z + 2, 'A'); set(x, z, 'F'); for (const [a, b] of [[-3, -3], [-2, -3], [-3, -2], [2, -3], [3, -3], [3, -2], [-3, 2], [-3, 3], [-2, 3], [3, 2], [3, 3], [2, 3]]) set(x + a, z + b, 'g'); };
const bunk = (x, z, d) => put(x, z, d === 'E' ? ['BB', '?S', 'BB'] : d === 'W' ? ['BB', 'S?', 'BB'] : d === 'S' ? ['B?B', 'BSB'] : ['BSB', 'B?B']);
// scatter single things over open ground; nothing lands next to anything else, so nothing can close a way
function scatter(table, dens, x0 = 0, z0 = 0, x1 = HW - 1, z1 = H - 1, on = '.') {
  const bag = []; for (const k in table) for (let i = 0; i < table[k]; i++) bag.push(k);
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
    if (!on.includes(get(x, z)) || rs() > dens) continue; let ok = true;
    for (let j = -1; j <= 1 && ok; j++) for (let i = -1; i <= 1; i++) if ((i || j) && !'.=,%_'.includes(get(x + i, z + j))) { ok = false; break; }
    if (ok) set(x, z, bag[(rs() * bag.length) | 0]);
  }
}
const blob = (cx, cz, rx, rz, c, on = '.') => { for (let z = Math.floor(cz - rz); z <= Math.ceil(cz + rz); z++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) { const d = ((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2; if (d < 1 - (rs() - .5) * .35 && on.includes(get(x, z))) set(x, z, c); } };

const MAPS = {};

/* ---------- El Campo: a U around a lake, the bases at the top of each arm ---------- */
MAPS.campo = () => {
  init(7);
  rect(0, 0, 37, 1, '^'); rect(0, 0, 1, 48, '^'); rect(2, 2, 27, 47, '.'); rect(28, 32, 37, 47, '.'); rect(0, 48, 37, 48, 'v'); rect(28, 2, 37, 31, '~');
  // the island in the lake, with the paint tank, and the two bridges
  rect(33, 16, 37, 23, '.'); rect(28, 19, 32, 20, 'H'); set(37, 19, 'X'); set(37, 20, 'X'); set(35, 17, 'P'); set(34, 22, 'n'); set(36, 16, 'r'); set(33, 17, 'c'); set(36, 23, 'T');
  rect(14, 10, 15, 40, '='); rect(14, 39, 37, 40, '='); rect(16, 19, 27, 20, '=');
  base(14, 7);
  // the house by the lake, the red barn and the blue house of the village
  room(19, 3, 25, 8, [[22, 8], [19, 6]], [[25, 5], [24, 8], [21, 3]]); set(22, 5, 'P'); set(24, 4, 'c');
  room(3, 16, 9, 21, [[9, 19], [6, 21]], [[3, 18], [6, 16], [9, 17]]); set(5, 18, 'h'); set(7, 19, 'P');
  room(4, 41, 11, 46, [[11, 43], [7, 41]], [[4, 43], [9, 46], [5, 41]]); set(6, 44, 'c'); set(9, 43, 'P');
  // the big barn across the road, on the bend
  room(31, 36, 38, 43, [[31, 39], [31, 40], [35, 36], [35, 43]], [[33, 36], [33, 43], [31, 37], [31, 42]]); rect(32, 39, 37, 40, '='); put(33, 37, ['hh']); put(33, 42, ['hh']); set(36, 38, 'c'); set(36, 41, 'P'); set(37, 37, 'b');
  // bunkers, the container yard and the corral
  bunk(4, 11, 'E'); bunk(23, 28, 'W'); bunk(18, 43, 'N'); bunk(25, 34, 'S'); bunk(9, 24, 'E');
  put(19, 10, ['CC', 'CC']); put(23, 12, ['CC', 'CC']); put(20, 15, ['CC', 'CC']); set(22, 13, 'c'); set(18, 13, 'b'); set(25, 15, 't');
  put(17, 23, ['ff?fff', 'f????f', 'f?h??f', '?????f', 'ffff?f']);
  put(8, 30, ['fff?ff']); put(4, 35, ['ffff?fff']); put(20, 31, ['ff?ff']);
  // cover at the bridge and around the base
  set(25, 17, 'n'); set(25, 22, 'n'); set(23, 18, 'h'); set(23, 21, 'c'); set(27, 18, 'g'); set(27, 21, 'g');
  put(11, 12, ['hh']); set(17, 13, 't'); put(12, 15, ['g', 'g']); put(17, 16, ['g', 'g']); put(8, 9, ['n']); put(20, 9, ['n']);
  // tall grass
  blob(5, 5.5, 3.4, 2.8, '%'); blob(5, 26.5, 3, 3, '%'); blob(22, 45, 4.5, 2.2, '%'); blob(10, 36, 2.6, 2, '%'); blob(29.5, 45, 2.5, 2, '%'); blob(25.5, 25, 1.6, 2.2, '%'); blob(29, 34, 2.2, 1.4, '%');
  set(3, 46, 'P');
  scatter({ T: 5, r: 3, c: 3, h: 3, b: 2, t: 2, n: 1 }, .06);
  scatter({ T: 1 }, .1, 0, 0, HW - 1, H - 1, '%');
};

/* ---------- Wall Street: an upside-down U around the harbour, the bases at the bottom of each arm ---------- */
MAPS.wallst = () => {
  init(23);
  rect(0, 0, 37, 1, '^'); rect(0, 0, 1, 48, '^'); rect(2, 2, 37, 17, '.'); rect(2, 18, 27, 47, '.'); rect(0, 48, 27, 48, 'v'); rect(28, 18, 37, 49, '~');
  // streets: two avenues down each arm and three across
  rect(6, 3, 7, 46, '='); rect(21, 3, 22, 46, '='); rect(2, 9, 37, 10, '='); rect(2, 24, 27, 25, '='); rect(6, 38, 22, 39, '=');
  // the Exchange and the bull in its plaza
  rect(31, 2, 37, 5, 'X'); rect(26, 12, 37, 17, ','); put(36, 14, ['XX', 'XX']); set(30, 13, 'r'); set(30, 16, 'r'); set(34, 12, 'r'); set(33, 16, 'P'); put(27, 13, ['f', 'f', 'f']); put(32, 7, ['f?f']);
  // top blocks: a tower, a shop and the subway
  rect(9, 2, 13, 6, 'C'); room(15, 2, 19, 7, [[17, 7]], [[15, 5], [19, 5]]); set(17, 4, 'P'); rect(24, 2, 28, 4, 'C'); bunk(25, 6, 'S');
  rect(2, 2, 4, 6, 'C'); rect(2, 12, 4, 15, 'C'); rect(2, 18, 4, 21, 'C'); rect(2, 28, 4, 31, 'C'); rect(2, 34, 4, 36, 'C'); rect(2, 41, 4, 44, 'C');
  // the bank, with a park behind it
  room(9, 12, 16, 17, [[12, 17], [16, 14], [9, 15]], [[11, 12], [14, 12], [15, 17]]); set(13, 14, 'P'); set(11, 15, 'c');
  rect(18, 12, 19, 15, 'C'); rect(9, 19, 19, 22, ','); blob(12, 20.5, 2.6, 1.4, '%', ','); set(17, 20, 'T'); set(18, 22, 'T'); set(9, 19, 'T'); put(15, 19, ['ff']);
  // a tower, the café and the taxi rank
  rect(9, 27, 12, 30, 'C'); room(14, 27, 19, 31, [[16, 31], [14, 29]], [[19, 29], [17, 27]]); set(17, 29, 'P'); put(9, 33, ['tt']); put(13, 34, ['tt']); put(17, 33, ['tt']); set(11, 35, 'h'); set(15, 36, 'c'); set(19, 35, 'b'); put(9, 36, ['ff']);
  // the promenade by the water and the pier across it
  rect(27, 19, 27, 30, 'f'); rect(27, 35, 27, 46, 'f'); set(25, 20, 'h'); set(24, 28, 'T'); set(25, 36, 'h'); set(24, 44, 'T'); set(25, 29, 'r'); set(24, 21, 'r'); set(25, 23, 'c');
  rect(28, 32, 37, 33, 'H'); rect(32, 30, 35, 35, 'H'); set(33, 31, 'c'); set(34, 34, 'c'); set(33, 34, 'P'); put(24, 31, ['n']); put(24, 34, ['n']);
  // the base in its little square, and the last blocks
  rect(9, 40, 19, 47, ','); base(14, 43); rect(23, 40, 25, 42, 'C'); set(24, 46, 'P'); set(3, 46, 'P'); set(4, 39, 'c');
  // parked taxis, barriers and what a street has
  put(7, 13, ['t', 't']); put(21, 14, ['t', 't']); put(6, 29, ['t', 't']); put(22, 28, ['t', 't']); put(28, 9, ['tt']); put(12, 10, ['tt']); put(10, 24, ['tt']); put(17, 25, ['tt']);
  put(18, 9, ['f', 'f']); put(33, 9, ['f?', '?f']); put(6, 20, ['ff']); put(21, 33, ['ff']); put(13, 38, ['f?f']); put(6, 43, ['ff']); put(21, 20, ['ff']);
  set(23, 15, 'h'); set(5, 26, 'b'); set(23, 26, 'b'); set(20, 8, 'b'); set(8, 8, 'T'); set(23, 8, 'T'); set(30, 8, 'T'); set(5, 16, 'T'); set(8, 23, 'T'); set(20, 37, 'T'); set(5, 33, 'T'); set(20, 26, 'T');
  scatter({ c: 3, b: 3, r: 3, T: 2, h: 1 }, .04);
  scatter({ r: 2, T: 1 }, .05, 0, 0, HW - 1, H - 1, ',');
};

/* ---------- El Corporativo: an office floor around an atrium, the bases at the top of each wing ---------- */
MAPS.oficina = () => {
  init(41);
  rect(0, 0, 27, 1, '^'); rect(0, 0, 1, 48, '^'); rect(2, 2, 27, 47, '.'); rect(28, 32, 37, 47, '.'); rect(0, 48, 37, 48, 'v');
  rect(28, 19, 37, 20, 'H');
  // corridors
  rect(9, 3, 10, 46, '='); rect(9, 39, 37, 40, '='); rect(11, 19, 27, 20, '='); rect(11, 9, 26, 9, '=');
  base(14, 5);
  // the boss's office and the copy room
  room(20, 2, 26, 7, [[23, 7], [20, 5]], [[26, 4], [21, 7]]); put(22, 4, ['dd']); set(24, 5, 'P'); set(25, 3, 'r');
  put(3, 3, ['h?h?C', '?????', 'c???c', '?????', 'C?h??']);
  // meeting rooms down the west side, then the servers
  room(2, 10, 7, 15, [[7, 13], [4, 15]], [[7, 11], [2, 12]]); put(3, 12, ['tt']); set(5, 13, 'P');
  room(2, 17, 7, 22, [[7, 19], [4, 17]], [[7, 21], [2, 20]]); put(3, 20, ['tt']); set(6, 18, 'r');
  put(2, 25, ['CC?CC', '?????', 'CC?CC', '?????', 'CC?CC', '?????', 'CC?CC']); set(4, 26, 'P');
  // cubicles: low partitions and desks, with a few cabinets to hide behind
  for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) put(12 + i * 4, 11 + j * 4, i === 1 && j === 1 ? ['fCf', 'fd?', 'f??'] : ['fff', 'fd?', 'f??']);
  // the lounge by the atrium
  put(24, 11, ['tt']); set(26, 13, 'h'); set(24, 14, 'r'); set(25, 16, 'n'); set(26, 10, 'C'); set(23, 17, 'b');
  set(25, 18, 'n'); set(25, 21, 'n'); set(27, 18, 'g'); set(27, 21, 'g'); set(23, 21, 'c');
  // the kitchen and the ping-pong table
  put(12, 22, ['BBBSBBBh']); put(13, 25, ['tt??tt']); put(13, 28, ['tt??tt']); set(21, 24, 'b'); set(16, 26, 'P'); set(12, 30, 'r'); set(20, 30, 'r');
  put(24, 23, ['t', 't']); set(26, 26, 'r'); put(23, 28, ['tt']); set(26, 30, 'n'); set(22, 27, 'C');
  // the bend: an indoor garden, the game corner and more desks
  blob(18, 35, 6, 2.2, '%'); blob(5, 35.5, 2.6, 2, '%'); set(16, 35, 'T'); set(22, 34, 'T'); set(5, 35, 'T'); set(19, 36, 'T');
  put(29, 33, ['tt???n', '??????', 'n??tt?']); set(36, 36, 'P'); set(28, 37, 'r'); put(36, 33, ['XX']);
  for (let i = 0; i < 4; i++) put(12 + i * 4, 42, i === 2 ? ['fCf', 'fd?', 'f??', '???', 'fdf'] : ['fff', 'fd?', 'f??', '???', 'fdf']);
  room(30, 42, 38, 47, [[33, 42], [30, 44]], [[30, 46], [35, 42], [36, 42]]); put(33, 45, ['ttttt']); set(32, 44, 'P'); set(31, 43, 'r');
  put(3, 42, ['C?C?C', '?????', 'h?c?C']); set(3, 46, 'P'); set(7, 46, 'r');
  scatter({ r: 4, c: 3, b: 2, n: 1 }, .04);
};

/* ---------- El Olimpo: an upside-down U around a gorge, the temple on top, the bases at the bottom ---------- */
MAPS.olimpo = () => {
  init(59);
  rect(0, 0, 37, 1, '^'); rect(0, 0, 1, 48, '^'); rect(2, 2, 37, 17, '.'); rect(2, 18, 27, 47, '.'); rect(0, 48, 27, 48, 'v');
  // the stone bridge, with a rock in the middle of the gorge
  rect(28, 32, 37, 33, 'H'); rect(34, 30, 37, 35, '.'); set(34, 30, 'b'); set(34, 35, 'b'); set(36, 31, 'P'); put(37, 32, ['X', 'X']);
  // the sacred way
  rect(14, 12, 15, 40, '='); rect(14, 11, 37, 12, '=');
  // the temple of Zeus: a ring of columns around its floor
  rect(31, 3, 37, 9, '_'); for (let x = 31; x <= 37; x += 2) set(x, 3, 'r'); for (let x = 31; x <= 35; x += 2) set(x, 9, 'r'); set(31, 5, 'r'); set(31, 7, 'r'); put(36, 5, ['XX', 'XX']); set(34, 7, 'P'); rect(30, 10, 37, 10, ','); set(33, 10, 'b'); set(30, 3, 'T'); set(29, 8, 'T');
  // the agora with its stalls, and the olive grove
  rect(17, 3, 28, 9, ','); put(18, 4, ['h?h?h', '?????', '??c??', '?????', 'h?h?h']); set(25, 5, 'c'); set(26, 8, 'c'); set(22, 6, 'P'); set(27, 3, 'T'); set(24, 7, 'r'); set(24, 3, 'r');
  for (const [x, z] of [[4, 3], [7, 4], [10, 3], [3, 6], [6, 7], [9, 6], [12, 5], [4, 9], [11, 9], [13, 8], [7, 10], [14, 3]]) set(x, z, 'T');
  blob(6, 13.5, 3.6, 2.2, '%'); set(3, 11, 'P'); put(3, 17, ['fff?fff']);
  // houses, the theatre and the wooden horse
  room(3, 19, 8, 24, [[8, 21], [5, 24]], [[3, 21], [6, 19]]); set(5, 21, 'P'); set(7, 23, 'c');
  room(19, 14, 25, 18, [[22, 18], [19, 16]], [[25, 16], [21, 14]]); set(23, 16, 'c');
  put(17, 20, ['...ffffff.', '.ff.......', 'f...ffff..', 'f..f......', 'f..f...r..', '.......P..', 'f..f...r..', 'f..f......', 'f...ffff..', '.ff.......', '...ffffff.']);
  put(4, 27, ['XX', 'XX', 'XX']);
  for (let z = 32; z <= 38; z += 2) { set(12, z, 'r'); set(17, z, 'r'); }
  set(22, 31, 'n'); set(22, 34, 'n'); set(27, 31, 'g'); set(27, 34, 'g'); bunk(23, 36, 'W'); bunk(9, 27, 'E');
  blob(22, 41.5, 3.6, 2.2, '%'); blob(5, 36, 2.8, 2.6, '%');
  base(14, 43); set(3, 46, 'P'); set(25, 46, 'P'); put(8, 41, ['C', 'C']); put(20, 44, ['C', 'C']); set(4, 41, 't'); set(9, 31, 't'); set(20, 37, 't');
  put(3, 32, ['ff?ffff']); put(19, 46, ['f?ff']);
  scatter({ T: 4, r: 3, c: 3, t: 3, b: 1 }, .055);
  scatter({ r: 2, c: 1 }, .04, 0, 0, HW - 1, H - 1, ',');
  scatter({ T: 1 }, .08, 0, 0, HW - 1, H - 1, '%');
};

/* ---------- check and print ---------- */
function bfs(from, noH) {
  const d = new Int32Array(W * H).fill(-1), q = [from]; d[from[1] * W + from[0]] = 0;
  for (let h = 0; h < q.length; h++) { const [x, z] = q[h]; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + a, nz = z + b; if (!walk(nx, nz) || (noH && get(nx, nz) === 'H') || d[nz * W + nx] >= 0) continue; d[nz * W + nx] = d[z * W + x] + 1; q.push([nx, nz]); } }
  return d;
}
const out = {};
for (const k in MAPS) {
  MAPS[k]();
  let F = null, pads = 0; const cnt = {}; for (let z = 0; z < H; z++) for (let x = 0; x < HW; x++) { const c = g[z][x]; cnt[c] = (cnt[c] || 0) + 1; if (c === 'F') F = [x, z]; if (c === 'P') pads++; }
  const d = bfs(F), d2 = bfs(F, true), lost = []; let tot = 0;
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) if (walk(x, z)) { tot++; if (d[z * W + x] < 0) lost.push(x + ',' + z); }
  const fi = F[1] * W + (W - 1 - F[0]);
  console.log('\n=== ' + k + '  walkable ' + tot + '  unreachable ' + lost.length + (lost.length ? ' [' + lost.slice(0, 12).join(' ') + ']' : '') + '  base to base ' + d[fi] + ' (without the shortcut ' + d2[fi] + ')  pads ' + pads * 2);
  if (process.argv[2] !== '-q') { console.log('          1111111111222222222233333333'); console.log('01234567890123456789012345678901234567'); g.forEach((r, z) => console.log(r.join('') + ' ' + z)); }
  out[k] = g.map(r => r.join(''));
}
require('fs').writeFileSync(__dirname + '/pb_maps.json', JSON.stringify(out));
