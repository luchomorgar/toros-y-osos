// Draws the west half of each paintball field (57 x 75; the east half is the mirror) and checks that it can be played.
// node dev/pbgen.js        prints the four fields and writes dev/pb_maps.json
// node dev/pbgen.js -q     only the numbers
// node dev/pbgen.js -w     also puts the rows into world.js (between the two PBM marks)
const HW = 57, H = 75, W = 114;
let g, rs, rooms;
const rng = s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
const init = seed => { g = Array.from({ length: H }, () => Array(HW).fill(' ')); rs = rng(seed); rooms = []; };
const inb = (x, z) => x >= 0 && x < W && z >= 0 && z < H;
const get = (x, z) => inb(x, z) ? g[z][x < HW ? x : W - 1 - x] : ' ';
const set = (x, z, c) => { if (x >= 0 && x < HW && z >= 0 && z < H) g[z][x] = c; };
const rect = (x0, z0, x1, z1, c) => { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) set(x, z, c); };
const WALK = '.=,;%_DAFPH', OPEN = '.=,;%_';
const walk = (x, z) => WALK.includes(get(x, z));
const put = (x, z, rows) => rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] !== '?') set(x + i, z + j, r[i]); });
// a building one can walk into: walls, a floor, doors and windows. style picks its look in the field's skin.
const room = (x0, z0, x1, z1, doors, wins, style = 0) => { rect(x0, z0, x1, z1, '#'); rect(x0 + 1, z0 + 1, x1 - 1, z1 - 1, '_'); for (const d of doors || []) set(d[0], d[1], 'D'); for (const w of wins || []) set(w[0], w[1], 'W'); rooms.push([x0, z0, Math.min(x1, HW - 1), z1, style]); };
// the same, with a door in the middle of each side named in sides (N S E W) and windows on the rest
const hs = (x0, z0, x1, z1, sides, style = 0) => {
  const mx = (x0 + x1) >> 1, mz = (z0 + z1) >> 1, D = [], Wn = [];
  for (const [s, x, z, len] of [['N', mx, z0, x1 - x0], ['S', mx, z1, x1 - x0], ['W', x0, mz, z1 - z0], ['E', x1, mz, z1 - z0]]) {
    (sides.includes(s) ? D : Wn).push([x, z]);
    if (len >= 7) { if (s === 'N' || s === 'S') Wn.push([x0 + 2, z], [x1 - 2, z]); else Wn.push([x, z0 + 2], [x, z1 - 2]); }
  }
  room(x0, z0, x1, z1, D, Wn, style);
};
const base = (x, z) => { rect(x - 2, z - 2, x + 2, z + 2, 'A'); set(x, z, 'F'); for (const [a, b] of [[-3, -3], [-2, -3], [-3, -2], [2, -3], [3, -3], [3, -2], [-3, 2], [-3, 3], [-2, 3], [3, 2], [3, 3], [2, 3]]) set(x + a, z + b, 'g'); };
const bunk = (x, z, d) => put(x, z, d === 'E' ? ['BB', '?S', 'BB'] : d === 'W' ? ['BB', 'S?', 'BB'] : d === 'S' ? ['B?B', 'BSB'] : ['BSB', 'B?B']);
// scatter single things over open ground; nothing lands next to anything else, so nothing can close a way
function scatter(table, dens, x0 = 0, z0 = 0, x1 = HW - 1, z1 = H - 1, on = '.') {
  const bag = []; for (const k in table) for (let i = 0; i < table[k]; i++) bag.push(k);
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
    if (!on.includes(get(x, z)) || rs() > dens) continue; let ok = true;
    for (let j = -1; j <= 1 && ok; j++) for (let i = -1; i <= 1; i++) if ((i || j) && !OPEN.includes(get(x + i, z + j))) { ok = false; break; }
    if (ok) set(x, z, bag[(rs() * bag.length) | 0]);
  }
}
const blob = (cx, cz, rx, rz, c, on = '.') => { for (let z = Math.floor(cz - rz); z <= Math.ceil(cz + rz); z++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) { const d = ((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2; if (d < 1 - (rs() - .5) * .35 && on.includes(get(x, z))) set(x, z, c); } };
const each = (list, c) => { for (const [x, z] of list) set(x, z, c); };

const MAPS = {};

/* ---------- El Campo: a U around a lake, the bases at the top of each arm ---------- */
MAPS.campo = () => {
  init(7);
  rect(0, 0, 56, 1, '^'); rect(0, 0, 1, 72, '^'); rect(2, 2, 41, 72, '.'); rect(42, 49, 56, 72, '.'); rect(0, 73, 56, 73, 'v'); rect(42, 2, 56, 48, '~');
  // the island with the paint tank: a bridge to each arm and a long pier to the village
  rect(48, 22, 56, 35, '.'); rect(42, 28, 47, 29, 'H'); rect(56, 36, 56, 48, 'H'); put(56, 28, ['X', 'X']);
  each([[52, 24], [50, 33]], 'P'); each([[49, 23], [54, 34]], 'T'); each([[50, 26], [53, 31], [55, 24]], 'c'); each([[49, 27], [49, 30], [55, 34]], 'n'); set(52, 28, 'r'); set(51, 34, 'h');
  // the road: down the arm, across the village, and a branch to the bridge
  rect(20, 14, 21, 61, '='); rect(20, 60, 56, 61, '='); rect(22, 28, 41, 29, '='); rect(6, 44, 19, 45, '=');
  base(20, 9);
  // the farmhouse by the lake, the red barn and the windmill
  hs(28, 3, 37, 9, 'SW', 0); each([[33, 6]], 'P'); each([[35, 4], [30, 7]], 'c'); set(31, 4, 'h');
  hs(3, 16, 11, 24, 'ES', 1); put(5, 18, ['hh']); set(7, 21, 'P'); set(9, 18, 'c'); set(5, 22, 'b');
  put(6, 47, ['XX', 'XX']); each([[4, 47], [9, 49]], 'h');
  // the orchard: rows of trees to weave through
  for (let z = 28; z <= 40; z += 3) for (let x = 4; x <= 13; x += 3) set(x, z, 'T');
  each([[8, 33], [11, 38]], 'c'); set(5, 36, 'P');
  // the container yard
  for (const [x, z] of [[26, 13], [31, 12], [36, 14], [28, 18], [34, 18], [38, 21], [31, 23]]) put(x, z, ['CC', 'CC']);
  each([[29, 15], [34, 15], [26, 21], [36, 24]], 'c'); each([[33, 21], [29, 24]], 'b'); each([[24, 16], [39, 17]], 't'); set(32, 20, 'P');
  // the corral and the vegetable garden
  put(26, 33, ['ffff?fffff', 'f????????f', 'f??h?????f', '?????????f', 'f???????hf', 'f????????f', 'f????????f', 'ffffff?fff']); set(30, 37, 'P');
  put(25, 44, ['fff?fff?fff?f']); put(25, 47, ['f?fff?fff?fff']); put(25, 50, ['fff?fff?fff?f']);
  // bunkers and cover at the bridge and on the pier
  bunk(23, 20, 'E'); bunk(15, 26, 'E'); bunk(36, 25, 'S'); bunk(37, 31, 'N'); bunk(12, 53, 'E'); bunk(30, 54, 'S'); bunk(43, 65, 'N'); bunk(24, 64, 'W');
  each([[41, 27], [41, 30]], 'g'); each([[34, 27], [34, 30], [54, 50], [53, 52]], 'n'); each([[39, 26], [39, 31]], 'h');
  put(11, 12, ['hh']); put(26, 9, ['g', 'g']); each([[14, 6], [25, 12]], 'n'); set(16, 14, 't'); set(24, 5, 'c');
  // the village: the blue house, the cream house and the big barn across the road
  hs(4, 63, 13, 70, 'NE', 2); set(8, 66, 'P'); set(6, 68, 'c'); set(11, 65, 'h');
  hs(27, 64, 35, 70, 'NW', 0); set(31, 67, 'P'); set(33, 66, 'c');
  room(48, 53, 57, 68, [[48, 60], [48, 61], [52, 53], [52, 68]], [[50, 53], [54, 53], [50, 68], [54, 68], [48, 56], [48, 65]], 1); rect(49, 60, 56, 61, '=');
  put(50, 55, ['hh']); put(50, 66, ['hh']); each([[55, 57], [54, 64]], 'c'); set(55, 55, 'P'); set(56, 66, 'b'); set(53, 58, 'h');
  put(38, 54, ['hh?hh']); put(39, 57, ['hh']); put(15, 49, ['fff?fff']); put(37, 66, ['f', 'f', '?', 'f', 'f']); put(16, 64, ['ff?ff']);
  // tall grass
  blob(7, 6, 4.5, 3.2, '%'); blob(8, 57, 3.4, 2.6, '%'); blob(20, 68, 5, 3, '%'); blob(43, 70.5, 4, 2, '%'); blob(36, 50.5, 3, 1.6, '%'); blob(40, 12, 1.6, 4, '%'); blob(40, 39, 1.6, 5, '%'); blob(15, 37, 2.4, 3.4, '%'); blob(45, 51.5, 2.6, 1.6, '%'); blob(24, 56, 2.2, 1.6, '%');
  each([[3, 71], [46, 71], [38, 36], [17, 55]], 'P');
  scatter({ T: 5, r: 3, c: 3, h: 3, b: 2, t: 2, n: 1 }, .05);
  scatter({ T: 1 }, .08, 0, 0, HW - 1, H - 1, '%');
};

/* ---------- Wall Street: an upside-down U around the harbour, the bases at the bottom of each arm ---------- */
MAPS.wallst = () => {
  init(23);
  rect(0, 0, 56, 1, '^'); rect(0, 0, 1, 72, '^'); rect(2, 2, 56, 26, '.'); rect(2, 27, 41, 72, '.'); rect(0, 73, 41, 73, 'v'); rect(42, 27, 56, 74, '~');
  // streets: two avenues down each arm and three across
  rect(8, 3, 9, 71, '='); rect(32, 3, 33, 71, '='); rect(2, 13, 56, 14, '='); rect(2, 36, 41, 37, '='); rect(8, 56, 33, 57, '=');
  // the Exchange with its steps, and the bull in its plaza
  rect(46, 2, 56, 5, 'X'); rect(44, 16, 56, 25, ','); put(55, 19, ['XX', 'XX']);
  each([[47, 17], [47, 24], [52, 16], [52, 25], [44, 20]], 'r'); set(50, 22, 'P'); put(45, 18, ['f']); put(45, 22, ['f', 'f']); put(49, 8, ['f?f?f']); each([[45, 7], [53, 9]], 'T');
  // towers along the west edge, with alleys between them
  for (const [a, b] of [[3, 8], [17, 22], [26, 31], [40, 45], [49, 53], [60, 64], [68, 71]]) rect(2, a, 5, b, 'C');
  // the top blocks: a tower, a shop, another tower
  rect(12, 3, 17, 9, 'C'); hs(20, 3, 28, 10, 'S', 1); set(24, 6, 'P'); set(22, 5, 'c'); set(26, 8, 'h'); rect(36, 3, 42, 9, 'C'); bunk(29, 6, "S");
  // the bank, a tower and the park with its fountain
  hs(12, 17, 22, 25, 'SE', 0); set(17, 21, 'P'); each([[14, 19], [20, 23]], 'c'); put(15, 23, ['tt']); rect(25, 17, 30, 23, 'C');
  rect(11, 27, 30, 34, ';'); put(20, 30, ['XX', 'XX']); blob(14, 30.5, 2.6, 2.4, '%', ';'); blob(27, 31, 2.4, 2.2, '%', ';'); each([[12, 28], [18, 28], [24, 28], [29, 28], [17, 33], [24, 33], [11, 33]], 'T'); put(15, 34, ['ff?ff']); put(22, 27, ['ff?ff']); set(22, 33, 'P');
  // a tower, the café and the taxi rank
  rect(12, 40, 17, 46, 'C'); hs(20, 40, 29, 47, 'SW', 2); set(25, 43, 'P'); put(22, 42, ['tt']); set(27, 45, 'c');
  put(12, 50, ['tt']); put(17, 52, ['tt']); put(22, 50, ['tt']); put(27, 52, ['tt']); each([[15, 53], [25, 49]], 'h'); each([[20, 50], [29, 50]], 'b'); put(12, 54, ['ff?ff?ff']);
  // between the east avenue and the water: a tower, the subway, the promenade and the pier
  rect(36, 17, 40, 22, 'C'); bunk(36, 28, 'S'); set(38, 32, 'h'); rect(36, 39, 39, 43, 'C'); rect(36, 60, 39, 65, 'C'); set(38, 69, 'P'); put(36, 51, ['tt']); set(39, 54, 'h');
  rect(41, 27, 41, 44, 'f'); rect(41, 50, 41, 71, 'f'); each([[41, 33], [41, 60]], '.'); each([[39, 30], [39, 47], [38, 57], [39, 67]], 'T'); each([[40, 35], [40, 52]], 'r');
  rect(42, 46, 56, 48, 'H'); rect(49, 43, 56, 51, 'H'); each([[51, 44], [54, 50], [50, 50]], 'c'); set(55, 45, 'P'); set(53, 47, 'c'); each([[38, 45], [38, 49]], 'n'); each([[40, 45], [40, 49]], 'g');
  // the base in its little square, and what stands around it
  rect(14, 59, 28, 70, ','); base(21, 64); each([[15, 60], [27, 60], [15, 69], [27, 69]], 'r'); set(11, 66, 'P'); put(11, 61, ['f', 'f']); put(30, 66, ['f', 'f']); put(17, 71, ['ff?ff']);
  // parked taxis, barriers and what a street has
  for (const [x, z] of [[7, 18], [10, 28], [7, 42], [10, 50], [31, 20], [34, 30], [31, 44], [34, 52], [31, 62], [7, 62]]) put(x, z, ['t', 't']);
  for (const [x, z] of [[14, 12], [38, 15], [24, 15], [14, 38], [26, 35], [18, 58], [26, 55]]) put(x, z, ['tt']);
  put(19, 13, ['f', 'f']); put(43, 13, ['f?', '?f']); put(6, 24, ['ff']); put(32, 26, ['ff']); put(8, 47, ['ff']); put(32, 48, ['ff']); put(20, 36, ['f?', '?f']); put(8, 66, ['ff']);
  each([[10, 11], [18, 11], [30, 11], [43, 11], [7, 15], [23, 26], [35, 25], [7, 34], [19, 38], [30, 38], [7, 55], [35, 58], [12, 58], [30, 58]], 'T'); each([[11, 15], [30, 15], [11, 47], [30, 55], [35, 34]], 'b'); set(34, 12, 'h'); set(6, 38, 'h');
  scatter({ c: 3, b: 3, r: 3, T: 2, h: 1 }, .03);
  scatter({ r: 2, T: 1 }, .05, 0, 0, HW - 1, H - 1, ',');
};

/* ---------- El Corporativo: an office floor around an atrium, the bases at the top of each wing ---------- */
MAPS.oficina = () => {
  init(41);
  rect(0, 0, 41, 1, '^'); rect(0, 0, 1, 72, '^'); rect(2, 2, 41, 72, '.'); rect(42, 49, 56, 72, '.'); rect(0, 73, 56, 73, 'v');
  // the glass bridge over the atrium, with a lounge hanging in the middle
  rect(42, 28, 56, 29, 'H'); rect(50, 25, 56, 32, '.'); each([[51, 26], [54, 31]], 'n'); each([[55, 26], [51, 31]], 'r'); set(53, 27, 'P'); put(56, 30, ['t']);
  // corridors
  rect(14, 3, 15, 71, '='); rect(14, 60, 56, 61, '='); rect(16, 28, 41, 29, '='); rect(16, 13, 40, 13, '=');
  base(22, 7);
  // the boss's office and the copy room
  hs(31, 2, 40, 9, 'SW'); put(34, 4, ['dd']); set(37, 6, 'P'); each([[39, 3], [32, 3]], 'r'); set(38, 8, 'c');
  put(3, 3, ['h?h?C?h', '???????', 'c???c??', '???????', 'C?h???C', '???????', 'h???c?h']); set(11, 5, 'P');
  // meeting rooms down the west side, then the servers and the archive
  hs(2, 12, 11, 19, 'ES'); put(5, 15, ['ttt']); set(9, 17, 'r');
  hs(2, 22, 11, 29, 'EN'); put(5, 25, ['ttt']); set(4, 27, 'P');
  put(2, 32, ['CC?CC?CC?C', '??????????', 'CC?CC?CC?C', '??????????', 'CC?CC?CC?C', '??????????', 'CC?CC?CC?C']); set(4, 33, 'P'); set(10, 37, 'c');
  put(3, 41, ['C?C?C?C', '???????', 'C?c?C?h', '???????', 'h?C?c?C', '???????', 'C?C?C?C']);
  // the open floor: cubicles with low partitions, a few cabinets to hide behind
  for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) put(18 + i * 4, 15 + j * 4, (i + j * 2) % 5 === 2 ? ['fCf', 'fd?', 'f??'] : ['fff', 'fd?', 'f??']);
  set(29, 21, 'P');
  // the lounge by the bridge
  put(35, 32, ['tt']); put(38, 35, ['tt']); each([[35, 35], [39, 32]], 'n'); each([[34, 26], [34, 31]], 'n'); each([[41, 27], [41, 30]], 'g'); each([[37, 37], [40, 38]], 'r'); set(36, 26, 'c'); set(39, 31, 'b'); set(33, 34, 'C');
  // the kitchen with its counter, and the dining tables
  put(17, 32, ['BBBSBBBBSBBBh']); for (const z of [35, 38, 41]) put(18, z, ['tt??tt??tt??tt']); each([[32, 36], [32, 40]], 'h'); set(25, 37, 'P'); each([[17, 44], [31, 44]], 'r'); set(24, 44, 'b');
  put(36, 41, ['t', 't']); put(39, 44, ['t', 't']); set(37, 46, 'n'); set(34, 44, 'C');
  // the training room, the indoor garden and the storage
  hs(3, 50, 12, 58, 'EN'); put(5, 52, ['d?d?d', '?????', 'd?d?d']); set(10, 56, 'P');
  blob(26, 52, 7, 2.6, '%'); blob(8, 66.5, 3.6, 3, '%'); blob(40, 55, 3, 2.2, '%'); each([[22, 52], [30, 51], [26, 54], [8, 66], [40, 55], [34, 53]], 'T');
  put(3, 62, ['C?C??', '?????', 'h???C']); set(3, 71, 'P');
  // the game corner with its big screen, and the long meeting room across the middle
  put(55, 50, ['XX']); put(47, 52, ['tt???tt', '???????', '?n???n?', '???????', 'tt???tt']); set(55, 54, 'P'); each([[45, 50], [45, 58]], 'r');
  room(46, 64, 57, 71, [[50, 64], [46, 67]], [[48, 64], [53, 64], [55, 64], [46, 69]]); put(49, 68, ['tttttttt']); set(48, 66, 'P'); set(47, 70, 'r');
  // more desks along the south windows
  for (let i = 0; i < 7; i++) put(17 + i * 4, 64, i % 3 === 1 ? ['fCf', 'fd?', 'f??', '???', 'fdf'] : ['fff', 'fd?', 'f??', '???', 'fdf']);
  each([[18, 58], [28, 58], [38, 58]], 'r'); each([[23, 57], [33, 57]], 'n'); put(42, 63, ['C', 'C']); set(44, 69, 'h');
  scatter({ r: 4, c: 3, b: 2, n: 1 }, .035);
};

/* ---------- El Olimpo: an upside-down U around a gorge, the temple on top, the bases at the bottom ---------- */
MAPS.olimpo = () => {
  init(59);
  rect(0, 0, 56, 1, '^'); rect(0, 0, 1, 72, '^'); rect(2, 2, 56, 26, '.'); rect(2, 27, 41, 72, '.'); rect(0, 73, 41, 73, 'v');
  // the stone bridge, with a rock in the middle of the gorge
  rect(42, 46, 56, 47, 'H'); rect(50, 43, 56, 50, '.'); each([[50, 43], [50, 50]], 'b'); set(54, 44, 'P'); put(56, 46, ['X', 'X']); each([[53, 49], [52, 43]], 'c');
  // the sacred way
  rect(20, 17, 21, 59, '='); rect(20, 17, 56, 18, '=');
  // the temple of Zeus: a ring of columns around its floor, and its steps
  rect(46, 3, 56, 13, '_'); for (let x = 46; x <= 56; x += 2) { set(x, 3, 'r'); set(x, 13, 'r'); } for (let z = 5; z <= 11; z += 2) set(46, z, 'r');
  put(55, 6, ['XX', 'XX']); set(51, 9, 'P'); rect(45, 14, 56, 15, ','); each([[47, 14], [53, 14]], 'b'); each([[44, 4], [44, 11]], 'T');
  // the agora with its stalls
  rect(24, 3, 41, 13, ','); put(25, 4, ['h?h?h?h?h', '?????????', '??c???c??', '?????????', 'h?h???h?h', '?????????', '??c?P?c??', '?????????', 'h?h?h?h?h']); each([[36, 5], [39, 9], [36, 12]], 'r'); each([[38, 3], [40, 13]], 'T'); set(38, 7, 'c');
  // the olive grove and the wheat
  each([[4, 3], [8, 4], [12, 3], [16, 5], [3, 7], [7, 8], [11, 7], [15, 9], [19, 4], [5, 11], [9, 12], [13, 11], [17, 13], [3, 14], [21, 8], [19, 12]], 'T');
  blob(8, 20, 4.6, 3, '%'); set(4, 17, 'P'); put(3, 24, ['fff?ffff']);
  // houses, the theatre and the wooden horse
  hs(3, 27, 10, 34, 'ES'); set(6, 30, 'P'); set(8, 32, 'c');
  hs(26, 21, 34, 27, 'SW'); set(30, 24, 'c'); set(32, 23, 'P');
  put(25, 30, ['....fffffff..', '..ff.......f.', '.f...fffff...', 'f...f........', 'f..f...rr....', 'f..f.........', 'f..f....P....', 'f..f.........', 'f..f...rr....', 'f...f........', '.f...fffff...', '..ff.......f.', '....fffffff..']);
  put(5, 38, ['XX', 'XX', 'XX']); each([[9, 39], [4, 42]], 'c');
  // the ruins of a little labyrinth
  put(3, 45, ['BBBBB.BBBBBB', 'B......B...B', 'B.BBB..B.B.B', '..B.....PB..', 'B.B.BBBB.B.B', 'B...B......B', 'BBB.B.BBBB.B', 'B......B....', 'B.BBBB.B.BBB', 'B..........B', 'BBBBB.BBBBBB']);
  // columns along the way, the shrine and the bridge head
  for (let z = 32; z <= 56; z += 3) { set(17, z, 'r'); set(24, z, 'r'); }
  put(33, 55, ['?r?r?', 'r???r', '??b??', 'r???r', '?r?r?']); set(37, 57, 'P');
  bunk(35, 44, 'S'); bunk(36, 49, 'N'); each([[38, 45], [38, 48]], 'n'); each([[41, 45], [41, 48]], 'g'); put(40, 40, ['C', 'C']); put(40, 52, ['C', 'C']);
  bunk(13, 36, 'E'); bunk(30, 46, 'W'); bunk(10, 60, 'E');
  // around the base
  base(21, 64); each([[3, 71], [38, 70]], 'P'); put(14, 60, ['C', 'C']); put(28, 62, ['C', 'C']); put(15, 68, ['CC']); put(26, 69, ['CC']); each([[5, 62], [12, 66], [31, 66]], 't');
  hs(31, 63, 38, 69, 'NW'); set(35, 66, 'c'); put(4, 64, ['XX', 'XX']);
  blob(34, 51.5, 3, 2, '%'); blob(8, 68.5, 3.6, 2.6, '%'); blob(37, 36, 2.6, 3, '%'); blob(13, 41.5, 2.6, 1.8, '%'); blob(29, 71, 3, 1.4, '%');
  put(3, 58, ['ff?ffff']); put(24, 60, ['f?ff']); put(34, 30, ['f', 'f']); put(12, 22, ['XX', 'XX']);
  // a row of columns and a few fallen blocks between the agora and the gorge
  for (let x = 38; x <= 54; x += 3) set(x, 21, 'r'); put(44, 24, ['CC']); put(50, 23, ['CC']); set(48, 23, 'P'); blob(53, 25, 3, 1.3, '%');
  scatter({ T: 4, r: 3, c: 3, t: 3, b: 1 }, .045);
  scatter({ r: 2, c: 1 }, .04, 0, 0, HW - 1, H - 1, ',');
  scatter({ T: 1 }, .07, 0, 0, HW - 1, H - 1, '%');
};

/* ---------- check and print ---------- */
function bfs(from, noH) {
  const d = new Int32Array(W * H).fill(-1), q = [from]; d[from[1] * W + from[0]] = 0;
  for (let h = 0; h < q.length; h++) { const [x, z] = q[h]; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + a, nz = z + b; if (!walk(nx, nz) || (noH && get(nx, nz) === 'H') || d[nz * W + nx] >= 0) continue; d[nz * W + nx] = d[z * W + x] + 1; q.push([nx, nz]); } }
  return d;
}
const out = {}, arg = process.argv[2];
for (const k in MAPS) {
  MAPS[k]();
  let F = null, pads = 0; for (let z = 0; z < H; z++) for (let x = 0; x < HW; x++) { const c = g[z][x]; if (c === 'F') F = [x, z]; if (c === 'P') pads++; }
  const d = bfs(F), d2 = bfs(F, true), lost = []; let tot = 0, cover = 0;
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) { const c = get(x, z); if (walk(x, z)) { tot++; if (d[z * W + x] < 0) lost.push(x + ',' + z); } else if (c !== ' ' && c !== '~' && c !== '^' && c !== 'v') cover++; }
  const fi = F[1] * W + (W - 1 - F[0]);
  console.log('\n=== ' + k + '  walkable ' + tot + '  cover ' + cover + '  unreachable ' + lost.length + (lost.length ? ' [' + lost.slice(0, 12).join(' ') + ']' : '') + '  base to base ' + d[fi] + ' (without the shortcut ' + d2[fi] + ')  pads ' + pads * 2);
  if (arg !== '-q' && (arg === undefined || arg === '-w' || arg === k)) { console.log('          1111111111222222222233333333334444444444555555'); console.log('012345678901234567890123456789012345678901234567890123456'); g.forEach((r, z) => console.log(r.join('') + ' ' + z)); }
  out[k] = { r: g.map(r => r.join('')), h: rooms };
}
const fs = require('fs');
fs.writeFileSync(__dirname + '/pb_maps.json', JSON.stringify(out));
if (arg === '-w') {
  const f = __dirname + '/../world.js'; let s = fs.readFileSync(f, 'utf8'); const eol = s.includes('\r\n') ? '\r\n' : '\n', a = s.indexOf('/*PBM<*/'), b = s.indexOf('/*>PBM*/');
  if (a < 0 || b < 0) throw new Error('world.js has no PBM marks');
  const body = Object.keys(out).map(k => '    ' + k + ': { h: ' + JSON.stringify(out[k].h) + ', r: [' + eol + out[k].r.map(r => "      '" + r + "'").join(',' + eol) + eol + '    ] }').join(',' + eol);
  fs.writeFileSync(f, s.slice(0, a) + '/*PBM<*/' + eol + body + eol + '  ' + s.slice(b)); console.log('\nworld.js updated');
}
