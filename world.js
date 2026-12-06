'use strict';
/* Maps. Every map fills the same 36x24 grid with its own land, roads, scenery and rules; G.loadMap rebuilds the scene. */
(() => {
  const T = THREE, W = 36, H = 24, M = VOX.M, C = VOX.C;
  const K = { VOID: 0, GRASS: 1, PATH: 2, WATER: 3 };
  function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const hash = (x, z) => { const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return n - Math.floor(n); };
  function noise(x, z) { const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf); const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
  const I = (x, z) => z * W + x, inb = (x, z) => x >= 0 && z >= 0 && x < W && z < H, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const kind = new Uint8Array(W * H), hgt = new Uint8Array(W * H), block = new Uint8Array(W * H), bridge = new Uint8Array(W * H), rocky = new Uint8Array(W * H), solid = new Uint8Array(W * H), mark = new Uint8Array(W * H);
  const tower = new Array(W * H).fill(null), paths = {};
  const mkPath = pts => { const p = pts.map(a => ({ x: a[0], z: a[1] })), cum = [0]; for (let i = 1; i < p.length; i++) cum.push(cum[i - 1] + Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z)); return { pts: p, cum, len: cum[cum.length - 1] }; };
  const buildable = (x, z) => inb(x, z) && kind[I(x, z)] === K.GRASS && !hgt[I(x, z)] && !block[I(x, z)] && !tower[I(x, z)];
  const walkable = (x, z) => inb(x, z) && (kind[I(x, z)] === K.GRASS || kind[I(x, z)] === K.PATH) && !hgt[I(x, z)] && !solid[I(x, z)] && !tower[I(x, z)];
  G.W = W; G.H = H;
  G.world = { W, H, K, kind, hgt, block, tower, paths, I, inb, buildable, walkable, noise };

  /* ----- helpers shared by the map builders (they write into the lists of the map being loaded) ----- */
  let R, S, GL, LQ, TK, FIRE, def;            // random, static boxes, glowing boxes, liquid boxes, ticker boxes, current map
  const force = (x0, z0, x1, z1) => { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (inb(x, z) && !kind[I(x, z)]) kind[I(x, z)] = K.GRASS; };
  const near = (x, z, r, k) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (inb(x + i, z + j) && kind[I(x + i, z + j)] === k) return true; return false; };
  const P1 = (x, z) => near(x, z, 1, K.PATH), L1 = (x, z) => near(x, z, 1, K.WATER);
  const setH = (x, z, h) => { if (!inb(x, z)) return; const i = I(x, z); if (kind[i] === K.GRASS) { hgt[i] = Math.max(hgt[i], h); rocky[i] = 1; } };
  const zone = (x, z, a) => x >= a[0] && x <= a[2] && z >= a[1] && z <= a[3];
  const deco = (boxes, x, z, s, rot, blk = 1, y = 0) => { VOX.put(S, boxes, x, y, z, s, rot); if (blk && inb(Math.floor(x), Math.floor(z))) { const i = I(Math.floor(x), Math.floor(z)); block[i] = block[i] || 1; if (blk > 1) solid[i] = 1; } };
  const shut = (x0, z0, x1, z1) => { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (inb(x, z)) { block[I(x, z)] = 1; solid[I(x, z)] = 1; } };
  const re = (boxes, pal) => boxes.map(b => pal[b[6]] ? [b[0], b[1], b[2], b[3], b[4], b[5], pal[b[6]]] : b);
  function bumps(list, ok, rock) { for (const [cx, cz, r, hh] of list) for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) { const i = I(x, z); if (kind[i] !== K.GRASS || block[i] || !ok(x, z)) continue; const h = Math.round(hh * (1 - Math.hypot(x + .5 - cx, z + .5 - cz) / r)); if (h > hgt[i]) { hgt[i] = h; if (rock) rocky[i] = 1; } } }
  function cave(z, c1, c2) { force(0, z - 2, 3, z + 2); kind[I(0, z)] = K.GRASS; for (const [x, dz, h] of [[0, 0, 7], [0, -1, 7], [0, 1, 7], [1, -1, 6], [1, 1, 6], [2, -1, 5], [2, 1, 5]]) setH(x, z + dz, h); S.push([1.5, 1.5, z + .5, 1.02, 2, 1.02, c1], [2.5, 1.9, z + .5, 1.02, 1.1, 1.02, c2], [1.03, 0, z + .5, .06, 1.5, 1, '#15121a']); }
  function eachPathCell(f) { for (const key of ['N', 'S']) { const p = def.paths[key]; if (!p) continue; for (let i = 0; i < p.length - 1; i++) { let x = Math.floor(p[i][0]), z = Math.floor(p[i][1]); const x1 = Math.floor(p[i + 1][0]), z1 = Math.floor(p[i + 1][1]), sx = Math.sign(x1 - x), sz = Math.sign(z1 - z); for (; ;) { f(x, z, sx, sz, x === x1 && z === z1); if (x === x1 && z === z1) break; x += sx; z += sz; } } } }
  const FL = ['#ff6b8b', '#ffd23d', '#ffffff', '#b28dff', '#ff8a3d'];
  const riverXs = z => { if (z < 1) return []; let a; if (z < 3) a = [14, 15, 16, 17]; else if (z < 8) a = [15, 16]; else if (z === 8 || z === 15) a = [15, 16, 17]; else if (z < 15) a = [16, 17]; else a = [15, 16]; if (z >= 10 && z <= 13) a = [15, 16, 17, 18]; return a; };
  const curse = (x, z) => clamp(1 - Math.hypot(x + .5 - 1.5, z + .5 - 19.5) / 5.5, 0, 1);
  const STONE = ['#7d7f8c', '#747684', '#5f6170'];
  const portalGlow = (grp, anim, x, z, col) => { const glow = new T.Mesh(new T.PlaneGeometry(1.25, 1.75), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: .75, side: T.DoubleSide })); glow.rotation.y = Math.PI / 2; glow.position.set(x, .9, z); const pl = new T.PointLight(col, 6, 5); pl.position.set(x + .65, 1, z); grp.add(glow, pl); anim.push(t => { glow.material.opacity = .6 + Math.sin(t * 3 + z) * .18; }); };

  const MAPS = G.MAPS = {
    /* ================= Valle Verde ================= */
    valle: {
      name: 'Valle Verde', tag: 'Para empezar', stars: 1, desc: 'Dos caminos, un río y mucho espacio para construir.',
      sky: ['#62bbff', '#d9f1ff'], sun: [0xfff0d2, 2.5], hemi: [0xe6f3ff, 0x9a8460, 1.55], cloud: 0xffffff,
      goal: { x: 31, z: 12 }, homes: { N: [26.5, 10.4], S: [26.5, 13.6] }, halfNames: ['norte', 'sur'], laneNames: { N: 'el norte', S: 'el sur' },
      force: [[0, 2, 4, 7], [0, 17, 4, 21]], fit: [[26, 3.2, 1]],
      paths: {
        N: [[1.2, 4.5], [8.5, 4.5], [8.5, 9.5], [12.5, 9.5], [12.5, 3.5], [20.5, 3.5], [20.5, 8.5], [24.5, 8.5], [24.5, 11.5], [28.9, 11.5]],
        S: [[1.4, 19.5], [6.5, 19.5], [6.5, 14.5], [11.5, 14.5], [11.5, 20.5], [21.5, 20.5], [21.5, 15.5], [25.5, 15.5], [25.5, 12.5], [28.9, 12.5]]
      },
      liquid: { type: 'water', col: ['#3fa9f5', '#4ab3fb'], cells() { const o = []; for (let z = 0; z < H; z++) for (const x of riverXs(z)) o.push([x, z]); return o; } },
      falls: [{ x: 16, w: 2 }],
      col: {
        path: ['#e3c576', '#ecd084'], bed: '#c8b27a', dirt: ['#845430', '#8d5b34'], dirtRock: '#868a97', stone: STONE, plaza: '#b5ae9a',
        rock: (h, a) => h >= 6 ? '#f4f7fb' : a ? '#a3a7b3' : '#969aa7',
        grass(x, z, i, a) { if (block[i] === 3) return '#a9743f'; const b = a ? [99, 198, 60] : [88, 186, 52], n = (noise(x * .5 + 9, z * .5 + 3) - .5) * 26, cv = curse(x, z) * .85, t = [92, 112, 96]; return `rgb(${Math.round((b[0] + n) * (1 - cv) + t[0] * cv)},${Math.round((b[1] + n) * (1 - cv) + t[1] * cv)},${Math.round((b[2] + n * .5) * (1 - cv) + t[2] * cv)})`; }
      },
      build() {
        for (let z = 0; z <= 10; z++) for (let x = 0; x <= 6; x++) {
          const i = I(x, z); if (kind[i] !== K.GRASS) continue;
          let h = clamp(Math.round(6.2 - Math.hypot(x + .5 - 1.3, z + .5 - 4.5) * 1.25 + (noise(x * .9 + 5, z * .9) - .5) * 2), 0, 7);
          if (x >= 4 && P1(x, z)) h = 0; hgt[i] = h; if (h >= 2) rocky[i] = 1;
        }
        cave(4, '#8f93a0', '#a3a7b3');
        const ZONES = [[27, 8, 35, 15], [26, 0, 34, 7], [24, 0, 27, 3], [27, 15, 35, 22]], inZ = (x, z) => ZONES.some(a => zone(x, z, a));
        bumps([[2, 12.5, 3.2, 3], [21.5, 0.5, 2.4, 2], [3.5, 22.5, 2.6, 2], [9.5, 22.8, 2, 2], [13.5, 23, 1.8, 2], [19, 23, 2, 2], [34.5, 4, 2.4, 2]], (x, z) => !hgt[I(x, z)] && !P1(x, z) && !L1(x, z) && !inZ(x, z));
        VOX.put(S, M.castle(), 31, 0, 12, 0.25, 0);
        deco(M.barrel(), 27.7, 10.4, .1, 0, 0); deco(M.barrel(), 27.4, 10.75, .1, 0, 0); deco(M.barrel(), 27.6, 13.5, .1, 0, 0); deco(M.hay(), 27.4, 13.9, .08, 1, 0);
        const ROOF = [[C.red, C.redD], [C.blue, C.blueD], ['#e8842c', '#c96b1b'], ['#2fa8a0', '#22827c'], ['#e3b93a', '#c79a22']];
        [[27.5, 7.4, 0, 0], [30.5, 7.2, 1, 0], [33.4, 7.5, 2, 3], [28.5, 17.5, 3, 3], [31.5, 16.6, 0, 0], [33.5, 18.6, 4, 3], [29.5, 20.4, 1, 2], [32.4, 20.6, 2, 0]].forEach(([x, z, c, r]) => deco(M.house(ROOF[c][0], ROOF[c][1]), x, z, .12, r, 2));
        deco(M.well(), 30.6, 18.6, .11, 0, 2);
        shut(25, 1, 26, 2); VOX.put(S, M.windmill(), 26, 0, 2, 0.15, 0);
        for (let z = 2; z <= 5; z++) for (let x = 28; x <= 32; x++) { block[I(x, z)] = 3; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) S.push([x + .2 + i * .3, 0, z + .2 + j * .3, .15, .4 + hash(x * 3 + i, z * 3 + j) * .18, .15, (i + j) & 1 ? '#f2c83c' : '#e2b22c']); }
        for (let x = 28; x <= 33; x++) for (const z of [1.94, 6.06]) S.push([x, 0, z, .1, .5, .1, C.woodD], [Math.min(x + .5, 32.5), .28, z, x < 33 ? 1 : 0.01, .07, .06, C.wood]);
        for (let z = 2; z <= 6; z++) for (const x of [27.94, 33.06]) S.push([x, 0, z, .1, .5, .1, C.woodD], [x, .28, Math.min(z + .5, 5.5), .06, .07, z < 6 ? 1 : 0.01, C.wood]);
        deco(M.scarecrow(), 30.5, 3.5, .1, 0, 0); deco(M.hay(), 27.3, 5.2, .1, 0, 1); deco(M.hay(), 33.6, 5.6, .1, 1, 1);
        deco(M.portal(), 1.15, 19.5, .2, 0, 0); shut(1, 18, 1, 18); shut(1, 20, 1, 20);
        VOX.put(S, M.boat(), 17.1, -.2, 12.2, .1, 1);
        for (const [x, z] of [[15.6, 10.6], [18.3, 12.7], [16.2, 13.4], [15.2, 1.6], [16.6, 2.3]]) S.push([x, -.15, z, .34, .03, .34, '#3fae4a'], [x + .08, -.12, z - .05, .1, .05, .1, '#ff8fb0']);
        for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
          const i = I(x, z); if (kind[i] !== K.GRASS || block[i] || rocky[i]) continue;
          const np = P1(x, z), cv = curse(x, z), f = noise(x * .24 + 3, z * .24 + 7), y = hgt[i] * .5, r = R(), jx = x + .5 + (R() - .5) * .3, jz = z + .5 + (R() - .5) * .3;
          if (inZ(x, z)) { if (r < .1 && !np) deco(M.tree(C.leaf, C.leafL, 1), jx, jz, .11, 0, 2, y); else if (r < .3) deco(M.flower(FL[(R() * 5) | 0]), jx, jz, .07, 0, 0, y); continue; }
          if (cv > .25) { if (r < cv * .42 && !np) deco(M.deadTree(), jx, jz, .13, (R() * 4) | 0, 2, y); else if (r < cv * .6) deco(M.crystal(), jx, jz, .09, (R() * 4) | 0, np ? 0 : 1, y); else if (r > .9) deco(M.rock(), jx, jz, .08, 0, 0, y); continue; }
          const p = hgt[i] ? .55 : np ? .035 : f > .56 ? .5 : .09;
          if (r < p) {
            const t = R(), s = .105 + R() * .035, piney = x < 9 && z < 11 ? .7 : .22;
            if (t < piney) deco(M.pine((R() * 3) | 0), jx, jz, s, 0, 2, y);
            else if (t < piney + .2) deco(M.tree([C.fallA, C.fallC, C.fallB][(R() * 3) | 0], C.fallB, (R() * 2) | 0), jx, jz, s, (R() * 4) | 0, 2, y);
            else deco(M.tree(R() < .5 ? C.leaf : C.leafD, C.leafL, (R() * 3) | 0), jx, jz, s, (R() * 4) | 0, 2, y);
          } else if (r < p + .025 && !np) deco(M.rock(), jx, jz, .09 + R() * .04, (R() * 4) | 0, 2, y);
          else if (r < p + .05 && !np) deco(M.bush(C.leaf, C.leafL), jx, jz, .1, 0, 1, y);
          else if (r < p + .17) deco(M.flower(FL[(R() * 5) | 0]), x + .2 + R() * .6, z + .2 + R() * .6, .06, 0, 0, y);
          else if (r < p + .19) deco(M.mushroom(), x + .2 + R() * .6, z + .2 + R() * .6, .06, 0, 0, y);
        }
      },
      extras(grp, anim) {
        const white = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .8 }), flecks = [];
        for (let i = 0; i < 18; i++) { const m = new T.Mesh(new T.BoxGeometry(.16, .02, .3), white); m.userData.o = hash(i, 5) * 23; m.userData.x = hash(i, 6); grp.add(m); flecks.push(m); }
        anim.push(t => { for (const m of flecks) { const z = 1 + ((t * .9 + m.userData.o) % 23), xs = riverXs(Math.floor(z)); if (!xs.length) continue; m.position.set(xs[0] + .25 + m.userData.x * (xs.length - .5), -.15, z); } });
        const blades = VOX.mesh(M.windBlades(), .15); blades.position.set(26, 12.3 * .15, 2 + 3.5 * .15); grp.add(blades); anim.push((t, dt) => { blades.rotation.z -= dt * .7; });
        portalGlow(grp, anim, 1.15, 19.5, 0xb06cff);
      }
    },

    /* ================= El Desfiladero: one long mountain road ================= */
    desfiladero: {
      name: 'El Desfiladero', tag: 'Camino largo', stars: 2, desc: 'Un solo camino entre montañas nevadas. Todos los enemigos llegan juntos.',
      sky: ['#8db9e6', '#f2f8fd'], sun: [0xf4f8ff, 2.4], hemi: [0xf2f8ff, 0x8a93a6, 1.7], cloud: 0xffffff, seed: 23,
      goal: { x: 31, z: 12.5 }, homes: { N: [26.5, 10.6], S: [26.5, 14.5] }, halfNames: ['oeste', 'este'], laneNames: {},
      half: cx => cx < 18 ? 'N' : 'S', force: [[0, 0, 4, 5], [28, 0, 33, 8]], fit: [[10, 4.5, 0], [11.5, 4, 12.5], [10, 3.6, 22]],
      paths: { N: [[1.2, 2.5], [31.5, 2.5], [31.5, 7.5], [4.5, 7.5], [4.5, 17.5], [22.5, 17.5], [22.5, 12.5], [28.9, 12.5]] },
      liquid: { type: 'water', opacity: .92, col: ['#a8dcf5', '#bfe8fb'], cells() { const o = []; for (let z = 10; z <= 14; z++) for (let x = 17; x <= 20; x++) if (!((z === 10 || z === 14) && (x === 17 || x === 20))) o.push([x, z]); for (let z = 15; z < H; z++) o.push([17, z], [18, z]); return o; } },
      falls: [{ x: 18, w: 2 }],
      swap: { s: 'is', w: ['sw', 'ca'], b: 'ea', t: 'ye', B: 'PB', T: 'YK', K: 'PK', R: 'YR' }, tune: { hp: 1.15, fly: .65 },
      col: {
        path: ['#beb7a8', '#c9c2b4'], bed: '#9fb4c4', dirt: ['#72624f', '#7a6a5c'], dirtRock: '#7e8492', stone: STONE, plaza: '#b9b3a8',
        rock: (h, a, x, z) => h >= 5 || (h >= 3 && hash(x, z) > .5) ? (a ? '#f6f9fc' : '#e9f0f7') : a ? '#9aa0ad' : '#8e94a2',
        grass(x, z, i, a) { if (noise(x * .3 + 4, z * .3 + 8) > .52) return a ? '#f4f8fc' : '#e8eff7'; const v = ((noise(x * .5 + 9, z * .5 + 3) - .5) * 20) | 0; return `rgb(${(a ? 106 : 98) + v},${(a ? 170 : 160) + v},${(a ? 96 : 88) + v})`; }
      },
      build() {
        cave(2, '#8e94a2', '#9aa0ad');
        for (let x = 0; x < W; x++) for (const z of [0, 1]) { const i = I(x, z); if (kind[i] !== K.GRASS || (z === 1 && [8, 9, 16, 17, 24, 25].includes(x))) continue; hgt[i] = Math.max(hgt[i], z ? 2 + ((hash(x, 3) * 3) | 0) : 5 + ((hash(x, 7) * 4) | 0)); rocky[i] = 1; }
        for (let z = 5; z < H; z++) for (let x = 0; x <= 2; x++) { const i = I(x, z); if (kind[i] === K.GRASS && !P1(x, z)) { hgt[i] = 5 - x + ((hash(x, z) * 3) | 0); rocky[i] = 1; } }
        bumps([[3.5, 22.3, 3.2, 6], [10, 22.6, 3.6, 7], [20.5, 22.8, 2.8, 6], [14.5, 22, 2, 4], [34, 19.5, 2.2, 5], [34.2, 8.5, 1.8, 4]], (x, z) => !P1(x, z) && !L1(x, z), 1);
        bumps([[11.5, 12.5, 5.4, 7]], (x, z) => x <= 16 && !P1(x, z) && !L1(x, z), 1);
        bumps([[10, 5, 1.7, 3], [19, 5, 1.9, 3], [23.5, 5, 1.6, 3]], (x, z) => !L1(x, z), 1);
        const PAL = { [C.stL]: '#cfc8bb', [C.st]: '#aba294', [C.stD]: '#877e72', [C.blue]: '#8f3030', [C.blueD]: '#6e2222', [C.navy]: '#3a2a1c' };
        VOX.put(S, re(M.castle(), PAL), 31, 0, 12.5, 0.25, 0);
        const chalet = () => re(M.house('#f4f8fc', '#dfe8f0'), { [C.wall]: '#9a6a3c', [C.wallD]: '#74491f' });
        [[26.5, 16.5, 0], [29.5, 17.4, 3], [32.4, 16.6, 0], [28.4, 20.3, 2], [31.5, 20.4, 0], [27.5, 5.2, 0], [7.5, 4.6, 3]].forEach(([x, z, r]) => deco(chalet(), x, z, .12, r, 2));
        const snowman = [[0, 0, 0, 3, 2.6, 3, '#ffffff'], [0, 2.6, 0, 2.4, 2, 2.4, '#ffffff'], [0, 4.6, 0, 1.8, 1.6, 1.8, '#ffffff'], [0, 5.2, .95, .4, .4, .7, '#ff8a3d'], [.4, 5.7, .92, .3, .3, .1, '#111111'], [-.4, 5.7, .92, .3, .3, .1, '#111111'], [0, 6.2, 0, 1.4, 1.2, 1.4, '#222222'], [0, 4.4, 0, 2, .4, 2, C.red]];
        deco(snowman, 30.5, 18.9, .1, 0, 1); deco(snowman, 29.5, 5.5, .1, 3, 1);
        for (const [x, z] of [[18.4, 11.3], [19.3, 12.8], [17.8, 13.2], [19.6, 11.2]]) S.push([x, -.17, z, .5, .04, .4, '#ffffff']);
        const snowPine = h => re(M.pine(h), { [C.pineL]: '#f2f6fa', [C.pine]: '#2a6a4a' });
        for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
          const i = I(x, z); if (kind[i] !== K.GRASS || block[i] || hgt[i]) continue;
          const np = P1(x, z), r = R(), jx = x + .5 + (R() - .5) * .3, jz = z + .5 + (R() - .5) * .3, p = np ? .04 : noise(x * .24 + 3, z * .24 + 7) > .5 ? .42 : .1;
          if (r < p) deco(R() < .6 ? snowPine((R() * 3) | 0) : M.pine((R() * 3) | 0), jx, jz, .105 + R() * .035, 0, 2);
          else if (r < p + .03 && !np) deco(M.rock(), jx, jz, .09 + R() * .04, (R() * 4) | 0, 2);
          else if (r < p + .09) S.push([jx, 0, jz, .34, .1, .3, '#ffffff'], [jx + .05, .1, jz, .2, .07, .18, '#f1f6fb']);
          else if (r < p + .14) deco(M.flower('#ffffff'), x + .2 + R() * .6, z + .2 + R() * .6, .055, 0, 0);
        }
      },
      extras(grp, anim) { // gentle snowfall
        const n = 220, pos = new Float32Array(n * 3), sp = []; for (let i = 0; i < n; i++) { pos[i * 3] = hash(i, 1) * 44 - 4; pos[i * 3 + 1] = hash(i, 2) * 12; pos[i * 3 + 2] = hash(i, 3) * 30 - 3; sp.push(.8 + hash(i, 4) * 1.2); }
        const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); const pts = new T.Points(geo, new T.PointsMaterial({ color: 0xffffff, size: .16, transparent: true, opacity: .9 })); pts.frustumCulled = false; grp.add(pts);
        anim.push((t, dt) => { for (let i = 0; i < n; i++) { pos[i * 3 + 1] -= sp[i] * dt; pos[i * 3] += Math.sin(t + i) * dt * .3; if (pos[i * 3 + 1] < -1) pos[i * 3 + 1] = 12; } geo.attributes.position.needsUpdate = true; });
      }
    },

    /* ================= El Volcán: short roads, lava everywhere, eruptions ================= */
    volcan: {
      name: 'El Volcán', tag: 'Muy difícil', stars: 4, desc: 'Caminos cortos, poco espacio y un volcán que apaga tus torres.',
      sky: ['#170b10', '#8a3016'], sun: [0xffc09a, 2.3], hemi: [0xffb696, 0x4c2c24, 1.75], cloud: 0x3d3136, seed: 37,
      goal: { x: 31, z: 12 }, homes: { N: [27.5, 10.2], S: [27.5, 13.8] }, halfNames: ['norte', 'sur'], laneNames: { N: 'el norte', S: 'el sur' },
      force: [[0, 1, 4, 6], [0, 18, 4, 22]], fit: [[14.5, 5.6, 10]],
      paths: {
        N: [[1.4, 3.5], [22.5, 3.5], [22.5, 8.5], [26.5, 8.5], [26.5, 11.5], [28.9, 11.5]],
        S: [[1.4, 20.5], [8.5, 20.5], [8.5, 16.5], [21.5, 16.5], [21.5, 13.5], [25.5, 13.5], [25.5, 12.5], [28.9, 12.5]]
      },
      liquid: { type: 'lava', col: ['#ff7a1a', '#ff8f24'], cells() { const o = []; for (let x = 0; x <= 9; x++) o.push([x, 10]); o.push([4, 11], [5, 11], [6, 11], [2, 9], [3, 9]); for (let z = 0; z <= 5; z++) o.push([14, z]); for (let z = 14; z < H; z++) o.push([16, z], [17, z]); o.push([5, 6], [6, 6], [5, 7], [27, 4], [28, 4], [27, 5], [12, 19], [13, 19], [12, 20], [29, 17], [30, 17], [29, 18], [30, 18], [20, 10], [20, 11], [21, 11], [24, 20], [25, 20], [11, 13], [10, 14], [11, 14]); return o; } },
      falls: [{ x: 17, w: 2 }],
      swap: { s: 'ls', g: 'im', w: 'fh', o: 'oo', b: 'fb', h: 'ah', S: 'ms', t: 'mg', B: 'MB', T: 'FT', K: 'MK', R: 'FR' }, tune: { hp: 1.05, fly: .75, gold: -20, lives: -4 },
      eruption: { every: 28, n: 3, x: 14.5, y: 4.4, z: 10 },
      col: {
        path: ['#857770', '#8d7f78'], bed: '#3a2420', dirt: ['#3a2c2c', '#423232'], dirtRock: '#2c2629', stone: ['#3d3a42', '#34313a', '#26242b'], plaza: '#4d454c',
        rock: (h, a) => h >= 8 ? '#6a3428' : a ? '#3d353a' : '#353035',
        grass(x, z, i, a) { const hot = L1(x, z), v = ((noise(x * .5 + 9, z * .5 + 3) - .5) * 14) | 0; return hot ? `rgb(${112 + v},${62 + v},${52 + v})` : `rgb(${(a ? 80 : 72) + v},${(a ? 70 : 63) + v},${(a ? 76 : 69) + v})`; }
      },
      build() {
        const LAVA = '#ffb030';
        for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) { const i = I(x, z), d = Math.hypot(x + .5 - 14.5, z + .5 - 10); if (d >= 4.4 || kind[i] !== K.GRASS) continue; hgt[i] = d < 1.3 ? 7 : clamp(Math.round(10.6 - d * 2.4), 1, 9); rocky[i] = 1; if (d < 1.3) GL.push([x + .5, 3.5, z + .5, 1, .06, 1, LAVA]); }
        for (const [x, z, w, d] of [[10, 10, 1, .4], [11, 10, 1, .4], [12, 10, 1, .4], [13, 10, 1, .4], [14, 6, .4, 1], [14, 7, .4, 1], [14, 8, .4, 1], [16, 11, .4, 1], [16, 12, .4, 1], [16, 13, .4, 1]]) GL.push([x + .5, hgt[I(x, z)] * .5, z + .5, w, .05, d, LAVA], [x + .5, hgt[I(x, z)] * .5 - .5, z + .5, w < 1 ? .4 : .05, .5, d < 1 ? .05 : .4, LAVA]);
        const dark = b => re(b, { '#3a2c4f': '#2a2226', '#2c2140': '#1d181b', '#c77dff': '#ff8a2a' });
        for (const z of [3.5, 20.5]) { deco(dark(M.portal()), 1.15, z, .2, 0, 0); shut(1, Math.floor(z) - 1, 1, Math.floor(z) - 1); shut(1, Math.floor(z) + 1, 1, Math.floor(z) + 1); }
        bumps([[3, 14, 2.6, 4], [5, .6, 2.2, 4], [24, .4, 2.4, 4], [33.5, 3, 2.4, 5], [34, 20.5, 2.4, 5], [26, 23, 2.4, 4], [4, 23.2, 2.2, 3], [10.5, 23, 2, 3], [32, 7, 1.5, 3]], (x, z) => !P1(x, z) && !L1(x, z), 1);
        VOX.put(S, re(M.castle(), { [C.stL]: '#625a66', [C.st]: '#4d4651', [C.stD]: '#39333c', [C.blue]: '#c0392b', [C.blueD]: '#8e2a20', [C.navy]: '#2a1a1a', '#a9a391': '#4d454c' }), 31, 0, 12, 0.25, 0);
        const burnt = () => re(M.deadTree(), { '#4a3a3a': '#1f1a1c', '#3d2f30': '#151214' }), obs = () => re(M.crystal(), { '#b06cff': '#2b2433', '#8a4ae0': '#1b1720', '#d2a6ff': '#ff7a1a' }), slag = () => re(M.rock(), { [C.st]: '#3a3338', [C.stL]: '#4a4248', [C.stD]: '#2a2529' });
        for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
          const i = I(x, z); if (kind[i] !== K.GRASS || block[i] || hgt[i]) continue;
          const np = P1(x, z), r = R(), jx = x + .5 + (R() - .5) * .3, jz = z + .5 + (R() - .5) * .3, p = np ? .03 : .17;
          if (r < p * .55) deco(burnt(), jx, jz, .12 + R() * .03, (R() * 4) | 0, 2);
          else if (r < p * .8) deco(obs(), jx, jz, .1 + R() * .04, (R() * 4) | 0, 2);
          else if (r < p) deco(slag(), jx, jz, .1 + R() * .04, (R() * 4) | 0, 2);
          else if (r < p + .07) GL.push([x + .2 + R() * .6, 0, z + .2 + R() * .6, .1, .04, .1, R() < .5 ? '#ff7a1a' : '#ffd24a']);
          else if (r < p + .09) S.push([jx, 0, jz, .3, .06, .08, '#e9e2d2'], [jx + .1, 0, jz + .12, .08, .06, .26, '#e9e2d2'], [jx - .14, 0, jz - .05, .14, .12, .14, '#f2ece0']);
        }
      },
      extras(grp, anim) {
        portalGlow(grp, anim, 1.15, 3.5, 0xff7a1a); portalGlow(grp, anim, 1.15, 20.5, 0xff7a1a);
        const pl = new T.PointLight(0xff7a2a, 40, 14); pl.position.set(14.5, 5.5, 10); grp.add(pl);
        let acc = 0; anim.push((t, dt) => { pl.intensity = 34 + Math.sin(t * 3) * 10; acc += dt; if (acc > .16 && G.burst && G.S && G.S.mode === 'play') { acc = 0; G.burst(14.5 + (Math.random() - .5), 3.7, 10 + (Math.random() - .5), Math.random() < .3 ? '#ff8a2a' : '#5a5054', 1, .5, .34, -1.6); } });
      }
    },

    /* ================= Wall Street: a city with a market that changes every wave ================= */
    wallstreet: {
      name: 'Wall Street', tag: 'Con mercado', stars: 3, desc: 'El mercado cambia en cada oleada: interés, ofertas y algún crash.',
      sky: ['#262a66', '#f2a476'], sun: [0xffd2a6, 2.1], hemi: [0xb6c4ff, 0x4a4252, 1.45], cloud: 0xf6cdc4, seed: 51, land: { pow: 5, noise: .1 },
      goal: { x: 31, z: 12 }, homes: { N: [27.5, 10.2], S: [27.5, 13.8] }, halfNames: ['norte', 'sur'], laneNames: { N: 'el norte', S: 'el sur' },
      force: [[0, 2, 3, 6], [0, 17, 3, 21]], fit: [[5, 6.2, 0], [31, 6.4, 1], [1, 6, 12], [33, 6, 22]],
      paths: {
        N: [[1.4, 4.5], [10.5, 4.5], [10.5, 9.5], [19.5, 9.5], [19.5, 3.5], [25.5, 3.5], [25.5, 11.5], [28.9, 11.5]],
        S: [[1.4, 19.5], [7.5, 19.5], [7.5, 14.5], [13.5, 14.5], [13.5, 20.5], [22.5, 20.5], [22.5, 12.5], [28.9, 12.5]]
      },
      swap: { s: 'oz', g: 'es', w: ['lc', 'be'], o: 'ar', b: 'in', h: 'bc', S: 'bu', t: 'au', B: 'WB', T: 'WT', K: 'WK', R: 'WR' }, tune: { hp: .95, fly: .8 }, market: true,
      col: {
        path: ['#383b43', '#3d4048'], bed: '#444', dirt: ['#6a625c', '#726a63'], dirtRock: '#777', stone: STONE, plaza: '#cfc8b8', rock: () => '#888888',
        grass(x, z, i, a) { if (mark[i]) { const v = ((noise(x * .5 + 9, z * .5 + 3) - .5) * 22) | 0; return `rgb(${(a ? 96 : 86) + v},${(a ? 186 : 176) + v},${(a ? 78 : 70) + v})`; } return a ? '#b9bcc4' : '#aeb1ba'; }
      },
      build() {
        const park = [15, 11, 20, 18], plaza = [23, 14, 27, 19];
        for (let z = park[1]; z <= park[3]; z++) for (let x = park[0]; x <= park[2]; x++) if (kind[I(x, z)] === K.GRASS) mark[I(x, z)] = 1;
        eachPathCell((x, z, sx, sz, end) => { if (!end && (x + z) & 1) S.push([x + .5, -.058, z + .5, sx ? .5 : .08, .012, sx ? .08 : .5, '#e8c84a']); });
        // the exchange: steps, columns and a pediment facing the streets (unit 0.25)
        const CR = '#ebe4d2', CL = '#f6f1e3', CD = '#d6cfbd', ex = [[0, 0, 0, 17, 1, 17, '#cfc8b8'], [-8.8, 0, 0, 1.4, .55, 9, '#bdb6a6'], [1, 1, 0, 13, 9, 15, CR], [-6.4, 9, 0, 2.4, 1.2, 15.6, CD], [1.4, 10, 0, 12.4, .8, 15.6, '#b8b1a1'],
          [-6.6, 10.2, 0, 1.8, 1, 14, CR], [-6.6, 11.2, 0, 1.8, 1, 10, CR], [-6.6, 12.2, 0, 1.8, 1, 6, CR], [-6.6, 13.2, 0, 1.8, .8, 2.4, CR], [-5.45, 1, 0, .2, 5.4, 3, '#2b2f45'],
          [1, 10.8, 7.3, 10, 5.4, .6, '#15171d'], [1, 10.8, 7.3, 10.6, .4, .9, '#2a2d36'], [-8.4, 0, 6.6, .3, 10, .3, '#8a8f9c'], [-8.4, 0, -6.6, .3, 10, .3, '#8a8f9c'], [-8.4, 8.4, 5.6, .15, 1.5, 2, C.red], [-8.4, 8.4, -7.6, .15, 1.5, 2, C.blue]];
        for (let k = 0; k < 6; k++) { const z = -6 + k * 2.4; ex.push([-6.6, 1, z, 1.2, 8, 1.2, CL], [-6.6, 8.4, z, 1.6, .6, 1.6, CD], [-6.6, 1, z, 1.6, .5, 1.6, CD]); }
        VOX.put(S, ex, 31, 0, 12, .25, 0);
        for (const z of [-4.2, 4.2]) GL.push([31 - 5.45 * .25, .5, 12 + z * .25, .04, 1, .4, '#ffe9a8']);
        for (let k = 0; k < 5; k++) GL.push([31 + (1 - 4 + k * 2) * .25, 1, 12 + 7.5 * .25 + .01, .3, .9, .03, k & 1 ? '#ffe9a8' : '#ffd27a']);
        TK.push([31 - 6.4 * .25 - .31, 9.3 * .25, 12, .03, .18, 3.6, '#ffffff']);
        // subway entrances where the enemies come out
        for (const z of [4.5, 19.5]) { deco([[0, 0, -4, 1.2, 7, 1, '#1d5c3a'], [0, 0, 4, 1.2, 7, 1, '#1d5c3a'], [0, 7, 0, 4.4, 1, 10, '#1f8a4c'], [-1.8, 0, 0, .6, 7, 9, '#16181d'], [0, 0, 0, 3.4, .3, 7, '#2a2d36']], 1.05, z, .14, 0, 0); shut(1, Math.floor(z) - 1, 1, Math.floor(z) - 1); shut(1, Math.floor(z) + 1, 1, Math.floor(z) + 1); GL.push([1.38, 1.02, z, .05, .18, .9, '#eaf7ee'], [1.05, 1.16, z - .62, .16, .16, .16, '#5dff8a'], [1.05, 1.16, z + .62, .16, .16, .16, '#5dff8a']); }
        // park fountain and the plaza with the bull statue (the bull itself is added in extras)
        deco([[0, 0, 0, 6, 1.4, 6, C.st], [0, 1.4, 0, 4.6, .2, 4.6, '#4ab3fb'], [0, 1.4, 0, 1.2, 2.6, 1.2, C.stL], [0, 4, 0, 2.2, .4, 2.2, C.stL]], 17.5, 14.5, .14, 0, 2);
        shut(24, 16, 25, 17); S.push([25, 0, 17, 1.7, .45, 1.7, '#8a8f9c'], [25, .45, 17, 1.4, .1, 1.4, '#a3a7b3']);
        const taxi = [[0, .6, 0, 3.4, 1.6, 7, '#f5c518'], [0, 2.2, -.3, 3, 1.4, 3.6, '#f5c518'], [0, 2.3, -.3, 3.1, 1, 3, '#2b3a55'], [1.7, 0, 2.2, .6, 1.2, 1.4, '#111111'], [-1.7, 0, 2.2, .6, 1.2, 1.4, '#111111'], [1.7, 0, -2.2, .6, 1.2, 1.4, '#111111'], [-1.7, 0, -2.2, .6, 1.2, 1.4, '#111111'], [0, 3.6, -.3, 1, .3, .6, '#ffffff'], [1, 1.3, 3.52, .7, .5, .1, '#fff6c0'], [-1, 1.3, 3.52, .7, .5, .1, '#fff6c0']];
        deco(taxi, 26.5, 18.5, .11, 1, 2); deco(taxi, 23.5, 15.5, .11, 0, 2); deco(re(taxi, { '#f5c518': '#3b6fd9' }), 9.5, 12.5, .11, 1, 2);
        // buildings: tall only where they hide nothing that matters
        const GLASS = ['#3a4a6b', '#4a5d82', '#2f3d5c', '#55657f', '#6b7a99', '#405878'], BRICK = ['#a8574a', '#c0825a', '#8a6a5a', '#d9c7a8', '#7d6f8a'], AWN = [C.red, '#1f8a4c', C.blue, '#e8842c'];
        const keep = new Uint8Array(W * H); for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) { const i = I(x, z); keep[i] = kind[i] === K.PATH || solid[i] || block[i] === 4 || near(x, z, 2, K.PATH) ? 1 : 0; }
        const busy = (x, z) => inb(x, z) && keep[I(x, z)];
        for (let z = 0; z < H - 1; z += 2) for (let x = (z & 2) ? 1 : 0; x < W - 1; x += 2) {
          let ok = true; const gap = hash(x, z) < .5 ? 1 : 2;
          for (let j = 0; j < 2 && ok; j++) for (let i = 0; i < 2; i++) { const c = I(x + i, z + j); if (kind[c] !== K.GRASS || block[c] || mark[c] || near(x + i, z + j, gap, K.PATH)) ok = false; }
          if (!ok || zone(x, z, [22, 13, 28, 20]) || zone(x + 1, z + 1, [22, 13, 28, 20]) || hash(x + 9, z + 5) < .14) continue;
          let dN = 9; for (let j = 1; j <= 8; j++) for (let i = -1; i <= 5; i++) if (busy(x + i, z - j)) dN = Math.min(dN, j);
          const maxH = dN >= 9 ? 6.5 : Math.min(4.6, (dN - 1) / 1.15), tall = maxH >= 2.6, hU = tall ? Math.min(maxH, 2.6 + hash(x, z + 3) * 4) : clamp(maxH, .9, 1.2 + hash(x, z + 3) * .8);
          const cx = x + 1, cz = z + 1, w = 1.8, col = (tall ? GLASS : BRICK)[(hash(x + 2, z) * (tall ? 6 : 5)) | 0];
          shut(x, z, x + 1, z + 1); S.push([cx, 0, cz, w, hU, w, col], [cx, hU, cz, w + .1, .1, w + .1, '#2a2d36']);
          const floors = Math.floor((hU - .2) / .5);
          for (let f = 0; f < floors; f++) {
            const y = .2 + f * .5; if (tall && f === floors - 1) { TK.push([cx, y + .04, cz + w / 2 + .02, w * .96, .26, .04, '#ffffff'], [cx - w / 2 - .02, y + .04, cz, .04, .26, w * .96, '#ffffff']); continue; }
            for (let k = 0; k < 3; k++) { const lit = hash(x * 7 + k, z * 5 + f) > .42, c = lit ? (hash(k, f + x) > .5 ? '#ffe9a8' : '#ffd27a') : '#22304a'; (lit ? GL : S).push([cx - .55 + k * .55, y, cz + w / 2 + .012, .32, .3, .03, c]); const lit2 = hash(x * 3 + k, z * 9 + f) > .42; (lit2 ? GL : S).push([cx - w / 2 - .012, y, cz - .55 + k * .55, .03, .3, .32, lit2 ? '#ffe9a8' : '#22304a']); }
          }
          if (tall) { S.push([cx + .3, hU + .1, cz - .2, .5, .4, .6, '#55657f'], [cx - .4, hU + .1, cz + .3, .07, 1 + hash(x, z) * 1.2, .07, '#8a8f9c']); GL.push([cx - .4, hU + 1.1 + hash(x, z) * 1.2, cz + .3, .1, .1, .1, '#ff3b30']); }
          else { const a = AWN[(hash(x, z + 7) * 4) | 0]; S.push([cx, .5, cz + w / 2 + .14, w * .92, .07, .3, a], [cx, 0, cz + w / 2 + .01, .34, .46, .03, '#2b2f45'], [cx + .3, hU + .1, cz, .4, .3, .4, '#8a8f9c']); }
        }
        const lamp = [[0, 0, 0, .5, 6, .5, '#2a2d36'], [0, 6, .6, .5, .4, 1.7, '#2a2d36']], hyd = [[0, 0, 0, 1, 2, 1, C.red], [0, 2, 0, .7, .5, .7, C.red], [.7, 1, 0, .5, .5, .5, C.redD]], bench = [[0, 1, 0, 4, .4, 1.4, C.wood], [0, 1.4, -.6, 4, 1.4, .3, C.wood], [1.6, 0, 0, .4, 1, 1.2, '#2a2d36'], [-1.6, 0, 0, .4, 1, 1.2, '#2a2d36']];
        for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
          const i = I(x, z); if (kind[i] !== K.GRASS || block[i] || solid[i]) continue;
          const np = P1(x, z), r = R(), jx = x + .5 + (R() - .5) * .3, jz = z + .5 + (R() - .5) * .3;
          if (mark[i]) { if (r < .22 && !np) deco(M.tree(R() < .5 ? C.leaf : C.leafD, C.leafL, (R() * 3) | 0), jx, jz, .11 + R() * .03, (R() * 4) | 0, 2); else if (r < .3) deco(bench, jx, jz, .1, (R() * 4) | 0, 0); else if (r < .5) deco(M.flower(FL[(R() * 5) | 0]), jx, jz, .06, 0, 0); continue; }
          if (np && r < .09) { deco(lamp, x + .12, z + .12, .1, 0, 0); GL.push([x + .12, .57, z + .3, .1, .05, .1, '#ffe9a8']); }
          else if (r < .11) deco(hyd, x + .82, z + .2, .07, 0, 0);
          else if (!np && r < .16) { S.push([jx, 0, jz, .5, .16, .5, '#8a8f9c']); deco(M.tree(C.leaf, C.leafL, 0), jx, jz, .08, 0, 2, .16); }
        }
      },
      extras(grp, anim) {
        // gold bull on its pedestal
        const gold = { '#7a3f24': '#e0a528', '#5a2c18': '#b9831a', '#c99a78': '#f2c34a', '#efe6cf': '#ffe08a', '#ff3b30': '#ffe9a8', '#111': '#8a6212', '#3a1a14': '#8a6212', '#1c1612': '#b9831a' };
        const bull = VOX.withPal(gold, () => VOX.ENEMY.bull(false)); bull.scale.setScalar(.95); bull.position.set(25, .55, 17); bull.rotation.y = -1.9; grp.add(bull);
        // tickers and the big board follow the market
        const tick = new T.Mesh(VOX.geo(TK), new T.MeshBasicMaterial({ color: 0x38e06a })); grp.add(tick);
        const arrowBoxes = [[0, -2.2, 0, 1.3, 2.4, .2, '#ffffff'], [0, .2, 0, 4, .8, .2, '#ffffff'], [0, 1, 0, 2.8, .8, .2, '#ffffff'], [0, 1.8, 0, 1.4, .8, .2, '#ffffff']];
        const arrow = new T.Mesh(VOX.geo(arrowBoxes, .25), new T.MeshBasicMaterial({ color: 0x38e06a })); arrow.position.set(31 + .25, 13.6 * .25, 12 + 7.75 * .25); grp.add(arrow);
        const COL = { flat: 0xffc83d, bull: 0x38e06a, bear: 0xff8a3d, bubble: 0x7dff9a, crash: 0xff2a2a }; let state = 'flat';
        this.fx = { market(k) { state = k; const c = COL[k] || COL.flat; tick.material.color.set(c); arrow.material.color.set(c); arrow.rotation.z = k === 'bear' || k === 'crash' ? Math.PI : k === 'flat' ? Math.PI / 2 : 0; } };
        this.fx.market('flat');
        anim.push(t => { const b = state === 'crash' ? (Math.sin(t * 14) > 0 ? 1 : .25) : state === 'bubble' ? .8 + Math.sin(t * 8) * .2 : .88 + Math.sin(t * 2) * .12; tick.material.color.set(COL[state] || COL.flat).multiplyScalar(b); });
      }
    },

    /* ================= El Asedio de Valdoro: an epic siege ================= */
    valdoro: {
      name: 'Asedio de Valdoro', tag: 'Épico', stars: 3, desc: 'La horda sale del Bosque de Espinos y del Pantano Gris. Defiendan la ciudad amurallada de Valdoro.',
      sky: ['#2a2148', '#d9775a'], sun: [0xffbf8a, 2.3], hemi: [0xd8ccff, 0x5a4a3a, 1.6], cloud: 0xd9b0b8, seed: 77,
      goal: { x: 31.5, z: 12 }, homes: { N: [27.5, 9.6], S: [27.5, 14.4] }, halfNames: ['norte', 'sur'], laneNames: { N: 'el Bosque de Espinos', S: 'el Pantano Gris' },
      force: [[0, 1, 4, 6], [0, 18, 4, 22], [27, 7, 35, 17]], fit: [[32.5, 6, 12], [28, 3, 8], [28, 3, 16]],
      paths: {
        N: [[1.4, 3.5], [10.5, 3.5], [10.5, 7.5], [15.5, 7.5], [15.5, 3.5], [23.5, 3.5], [23.5, 9.5], [26.5, 9.5], [26.5, 11.5], [29.4, 11.5]],
        S: [[1.4, 20.5], [7.5, 20.5], [7.5, 15.5], [13.5, 15.5], [13.5, 20.5], [21.5, 20.5], [21.5, 14.5], [26.5, 14.5], [26.5, 12.5], [29.4, 12.5]]
      },
      liquid: { type: 'water', col: ['#2f6f78', '#357a84'], cells() { const o = []; for (let z = 0; z < H; z++) { o.push([17, z], [18, z]); if (z >= 10 && z <= 13) o.push([16, z], [19, z]); } for (const c of [[3, 16], [4, 16], [4, 17], [2, 22], [3, 22], [9, 18], [10, 18], [10, 19], [5, 23], [11, 22], [12, 22], [15, 17], [15, 18], [2, 14], [3, 14]]) o.push(c); return o; } },
      falls: [{ x: 18, w: 2 }],
      swap: { s: 'sk', g: ['tr', 'fa'], w: 'jl', o: 'oa', b: 'cu', h: 'nb', S: 'ar', t: 'tg', B: 'OG', T: 'TG', K: 'NG', R: 'DR' }, tune: { hp: 1, fly: .75 },
      col: {
        path: ['#8a7458', '#93795c'], bed: '#3d4a44', dirt: ['#6a5038', '#72563c'], dirtRock: '#6e707c', stone: STONE, plaza: '#b5ae9a',
        rock: (h, a) => h >= 5 ? '#c9c4cf' : a ? '#8f8a99' : '#858090',
        grass(x, z, i, a) {
          if (block[i] === 3) return a ? '#d4b04a' : '#c9a440';
          const n = (noise(x * .5 + 9, z * .5 + 3) - .5) * 22, f = clamp(1 - Math.hypot(x - 3, z - 4) / 9, 0, 1), sw = clamp(1 - Math.hypot(x - 5, z - 19) / 8.5, 0, 1);
          if (noise(x * .45 + 30, z * .45 + 11) > .64 && x > 8 && x < 26) return a ? '#7a6448' : '#715c42';
          const b = a ? [124, 150, 72] : [114, 140, 64], fc = [52, 82, 48], sc = [84, 96, 70], k = Math.max(f, sw), t = f > sw ? fc : sc;
          return `rgb(${Math.round((b[0] + n) * (1 - k) + t[0] * k)},${Math.round((b[1] + n) * (1 - k) + t[1] * k)},${Math.round((b[2] + n * .5) * (1 - k) + t[2] * k)})`;
        }
      },
      build() {
        for (let z = 8; z <= 15; z++) for (let x = 28; x <= 34; x++) if (inb(x, z)) { block[I(x, z)] = 1; solid[I(x, z)] = 1; }
        VOX.put(S, M.fortress(), 31.5, 0, 12, .25, 0);
        for (const z of [10.85, 13.15]) GL.push([31.5 - 14.2 * .25, .9, z, .14, .14, .14, '#ffb13d']);
        for (const z of [9.9, 14.1]) GL.push([31.5 - 12.5 * .25 - .3, 1.55, z, .1, .14, .1, '#ffd27a']);
        // the dark side: cave mouth in the thorn forest, a ruined gate in the swamp
        cave(3, '#5a5466', '#6a6476');
        deco([[0, 0, -4, 2.4, 9, 2, '#3a3a40'], [0, 0, 4, 2.4, 9, 2, '#3a3a40'], [0, 9, 0, 2.6, 2, 11, '#2c2c33'], [0, 0, -5.6, 3, 1.4, 1.6, '#2c2c33'], [0, 11, -3, 1, 2, 1, '#2c2c33'], [0, 11, 2, 1, 1.4, 1, '#2c2c33']], 1.15, 20.5, .2, 0, 0); shut(1, 19, 1, 19); shut(1, 21, 1, 21);
        bumps([[1.5, 9.5, 2.4, 4], [6, .4, 2.4, 3], [13, .4, 2, 3], [25, .3, 2, 2], [33.5, 3.5, 2.6, 5], [34, 20.5, 2.6, 5], [26, 23.2, 2.2, 3], [21.5, 23.3, 1.6, 2]], (x, z) => !P1(x, z) && !L1(x, z) && !zone(x, z, [27, 7, 35, 17]), 1);
        // the siege camp between the two dark lands
        const CAMP = [[1.6, 12, 0], [3.2, 13.2, 1], [3.6, 10.9, 0], [5.4, 12.3, 1]];
        CAMP.forEach(([x, z, r], i) => deco(M.tent(i & 1 ? '#3a2a2a' : '#4a3a2e', '#2a1d1d'), x, z, .12, r, 2));
        deco(M.catapult(), 6.8, 11.3, .1, 1, 2); deco(M.catapult(), 7.4, 13.3, .1, 1, 2);
        for (const [x, z] of [[2.4, 11.2], [4.5, 13.9], [6.3, 10.2], [8.6, 12.8]]) deco(M.banner('#2a1d1d', '#b02a2a'), x, z, .1, 1, 0);
        deco([[0, 0, 0, 2, .5, .5, C.woodD], [0, 0, 0, .5, .5, 2, C.woodD], [0, .5, 0, 1.6, .3, 1.6, '#3a2a2a']], 4.6, 12.6, .12, 0, 0); FIRE.push([4.6, .1, 12.6, .14, .24, .14], [4.65, .2, 12.55, .08, .16, .08]);
        // battlefield: ruins, carts, a burning farm and wheat fields near the city
        for (const [x, z, r] of [[12.5, 11.5, 1], [20.5, 11.8, 0], [9.5, 13, 0], [23.6, 6.5, 1], [13.6, 17.6, 0]]) deco(M.ruin(), x, z, .12, r, 2);
        for (const [x, z, r] of [[14.6, 9.6, 1], [20.8, 8.3, 0], [10.6, 17.6, 1], [24.6, 17.8, 0]]) deco(M.cart(), x, z, .1, r, 1);
        deco(M.house('#2a2226', '#1a1416'), 20.5, 6, .12, 0, 2); FIRE.push([20.6, .75, 6, .5, .3, .4], [20.3, .9, 5.9, .2, .35, .2], [20.85, .95, 6.1, .2, .3, .2], [20.5, .55, 6.47, .3, .3, .05]);
        const ROOF = [['#2f5a8a', '#244a73'], ['#e0b040', '#c79a22']];
        [[24.6, 1.6, 0, 0], [22.4, 22.4, 1, 0], [25.4, 21.3, 0, 2], [29.6, 18.6, 1, 0], [32.5, 19.6, 0, 3], [29.8, 5.2, 0, 0], [32.6, 4.4, 1, 3]].forEach(([x, z, c, r]) => deco(M.house(ROOF[c][0], ROOF[c][1]), x, z, .12, r, 2));
        for (const [x0, z0, x1, z1] of [[27, 1, 31, 3], [28, 20, 33, 22]]) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const i = I(x, z); if (kind[i] !== K.GRASS || block[i] || solid[i] || P1(x, z)) continue; block[i] = 3; for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) S.push([x + .2 + k * .3, 0, z + .2 + j * .3, .15, .4 + hash(x * 3 + k, z * 3 + j) * .18, .15, (k + j) & 1 ? '#f2c83c' : '#e2b22c']); }
        const thorn = () => re(M.deadTree(), { '#4a3a3a': '#231c26', '#3d2f30': '#1a141c' }), darkPine = h => re(M.pine(h), { [C.pine]: '#1d3424', [C.pineL]: '#26412c' }), reed = [[0, 0, 0, .5, 3, .5, '#6b7a4a'], [.6, 0, .3, .4, 2.4, .4, '#7a8a52'], [0, 3, 0, .6, 1, .6, '#5a3d22']];
        const glowMush = () => [[0, 0, 0, 1, 1.4, 1, '#d8d0e0'], [0, 1.4, 0, 2.6, 1, 2.6, '#7d5cff'], [.5, 2.4, .3, .6, .2, .6, '#c9b8ff']];
        for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
          const i = I(x, z); if (kind[i] !== K.GRASS || block[i] || hgt[i] || solid[i]) continue;
          const np = P1(x, z), r = R(), jx = x + .5 + (R() - .5) * .3, jz = z + .5 + (R() - .5) * .3, f = clamp(1 - Math.hypot(x - 3, z - 4) / 9, 0, 1), sw = clamp(1 - Math.hypot(x - 5, z - 19) / 8.5, 0, 1);
          if (f > .15) { const p = np ? .12 : .34 + f * .45; if (r < p) deco(r < p * .55 ? thorn() : darkPine((R() * 3) | 0), jx, jz, .12 + R() * .03, (R() * 4) | 0, 2); else if (r < p + .06) deco(glowMush(), jx, jz, .07, 0, 0); continue; }
          if (sw > .15) { const p = np ? .06 : .14 + sw * .2; if (r < p) deco(thorn(), jx, jz, .12 + R() * .03, (R() * 4) | 0, 2); else if (r < p + .14) deco(reed, jx, jz, .1, (R() * 4) | 0, 0); else if (r < p + .17) deco(M.mushroom(), jx, jz, .06, 0, 0); continue; }
          if (x >= 27) { if (r < .1 && !np) deco(M.tree(C.leaf, C.leafL, 1), jx, jz, .11, 0, 2); else if (r < .25) deco(M.flower(FL[(R() * 5) | 0]), jx, jz, .06, 0, 0); continue; }
          if (r < (np ? .03 : .1)) deco(M.tree(R() < .4 ? C.fallA : C.leafD, C.leafL, (R() * 3) | 0), jx, jz, .11 + R() * .03, (R() * 4) | 0, 2);
          else if (r < .13 && !np) deco(M.rock(), jx, jz, .08 + R() * .03, (R() * 4) | 0, 2);
          else if (r < .17) S.push([jx, 0, jz, .3, .06, .06, '#8a8f9c'], [jx + .1, 0, jz + .05, .06, .2, .06, '#6b4423']);
          else if (r < .25) deco(M.flower(R() < .5 ? '#ff6b8b' : '#ffd23d'), jx, jz, .05, 0, 0);
        }
      },
      extras(grp, anim) {
        portalGlow(grp, anim, 1.15, 20.5, 0x7dff6a);
        const fire = new T.Mesh(VOX.geo(FIRE.map(b => [b[0], b[1], b[2], b[3], b[4], b[5], '#ff8a2a'])), new T.MeshBasicMaterial({ color: 0xff8a2a })); grp.add(fire);
        const pl = new T.PointLight(0xff8a2a, 10, 6); pl.position.set(20.5, 1.4, 6); grp.add(pl);
        // mist over the forest and the swamp
        const fogMat = new T.MeshBasicMaterial({ color: 0xe6e1f2, transparent: true, opacity: .1, depthWrite: false }), fogs = [];
        for (let i = 0; i < 16; i++) { const m = new T.Mesh(new T.BoxGeometry(1.4 + hash(i, 1) * 1.6, .06, .9 + hash(i, 2) * .8), fogMat); const sw = i >= 8; m.userData = { x: sw ? 1 + hash(i, 3) * 11 : hash(i, 3) * 10, z: sw ? 14 + hash(i, 4) * 9 : hash(i, 4) * 10, v: .2 + hash(i, 5) * .3, o: hash(i, 6) * 6 }; m.position.set(m.userData.x, .35 + hash(i, 7) * .3, m.userData.z); grp.add(m); fogs.push(m); }
        anim.push(t => { fire.material.color.setRGB(1, .45 + Math.sin(t * 13) * .12 + Math.sin(t * 7.3) * .08, .12); pl.intensity = 8 + Math.sin(t * 11) * 2.5; for (const m of fogs) { const u = m.userData; m.position.x = u.x + Math.sin(t * u.v + u.o) * 1.2; } });
        let acc = 0; anim.push((t, dt) => { acc += dt; if (acc > .12 && G.burst && G.S && G.S.mode === 'play') { acc = 0; G.burst(20.5 + (Math.random() - .5) * .6, 1, 6, Math.random() < .5 ? '#5a5054' : '#ff8a2a', 1, .4, .2, -1.2); } });
      }
    }
  };

  /* ----- scene ----- */
  let scene, camera, renderer, hemi, sun, cmat, mapGroup, baseAnim = [], canvasEl;
  G.loadMap = function (key) {
    if (!MAPS[key]) key = 'valle';
    def = MAPS[key]; def.key = key; def.fx = null; if (!def.half) def.half = (cx, cz) => cz <= 11 ? 'N' : 'S';
    G.map = def; G.mapFx = null;
    kind.fill(0); hgt.fill(0); block.fill(0); bridge.fill(0); rocky.fill(0); solid.fill(0); mark.fill(0); tower.fill(null);
    R = rng(def.seed || 11); S = []; GL = []; LQ = []; TK = []; FIRE = [];
    const g = def.goal, P = def.paths, m = def.land || {}, pw = m.pow || 3.2, na = m.noise === undefined ? .24 : m.noise, lq = def.liquid, c = def.col;
    for (const k in paths) delete paths[k];
    paths.N = mkPath(P.N); paths.S = P.S ? mkPath(P.S) : paths.N;
    paths.FN = mkPath([P.N[0], [g.x - 2.1, g.z - (P.S ? .4 : 0)]]); paths.FS = P.S ? mkPath([P.S[0], [g.x - 2.1, g.z + .4]]) : paths.FN;
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) { const dx = Math.abs(x + .5 - 18) / 18.4, dz = Math.abs(z + .5 - 12) / 12.5; if (dx ** pw + dz ** pw + (noise(x * .33, z * .33) - .5) * na < 1) kind[I(x, z)] = K.GRASS; }
    for (const f of def.force || []) force(f[0], f[1], f[2], f[3]);
    force(Math.floor(g.x - 4), Math.floor(g.z - 4), Math.floor(g.x + 3), Math.floor(g.z + 3));
    eachPathCell((x, z) => { force(x - 1, z - 1, x + 1, z + 1); kind[I(x, z)] = K.PATH; });
    if (lq) for (const [x, z] of lq.cells()) { if (!inb(x, z)) continue; if (kind[I(x, z)] === K.PATH) bridge[I(x, z)] = 1; else kind[I(x, z)] = K.WATER; }
    for (let z = Math.floor(g.z - 2.25); z <= Math.floor(g.z + 2.24); z++) for (let x = Math.floor(g.x - 2.25); x <= Math.floor(g.x + 2.24); x++) if (inb(x, z) && kind[I(x, z)] !== K.PATH) { block[I(x, z)] = 1; solid[I(x, z)] = 1; }
    for (const k in def.homes) { const h = def.homes[k], i = I(Math.floor(h[0]), Math.floor(h[1])); if (kind[i] === K.GRASS) block[i] = 4; }
    def.build();
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) if (bridge[I(x, z)]) {
      for (let i = 0; i < 4; i++) S.push([x + .125 + i * .25, -.12, z + .5, .23, .12, 1.14, lq.type === 'lava' ? (i & 1 ? '#2a2529' : '#3a3338') : i & 1 ? C.wood : C.woodL]);
      for (const dz of [-.56, .56]) S.push([x + .5, .3, z + .5 + dz, 1, .07, .07, C.woodD], [x + .08, -.1, z + .5 + dz, .1, .5, .1, C.woodD], [x + .92, -.1, z + .5 + dz, .1, .5, .1, C.woodD]);
    }
    // terrain columns that taper underneath like a floating island
    const de = new Int16Array(W * H).fill(99), q = [];
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) { if (!kind[I(x, z)]) continue; let e = x === 0 || z === 0 || x === W - 1 || z === H - 1; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (inb(x + a, z + b) && !kind[I(x + a, z + b)]) e = true; if (e) { de[I(x, z)] = 0; q.push([x, z]); } }
    while (q.length) { const [x, z] = q.shift(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + a, nz = z + b; if (inb(nx, nz) && kind[I(nx, nz)] && de[I(nx, nz)] > de[I(x, z)] + 1) { de[I(nx, nz)] = de[I(x, z)] + 1; q.push([nx, nz]); } } }
    const px0 = Math.floor(g.x - 2), px1 = Math.floor(g.x + 2), pz0 = Math.floor(g.z - 2), pz1 = Math.floor(g.z + 2);
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
      const i = I(x, z), k = kind[i]; if (!k) continue;
      const wet = k === K.WATER || bridge[i], h = hgt[i], top = wet ? -.5 : k === K.PATH ? -.06 : h * .5, a = (x + z) & 1;
      const col = wet ? c.bed : k === K.PATH ? c.path[a] : rocky[i] ? c.rock(h, a, x, z) : x >= px0 && x <= px1 && z >= pz0 && z <= pz1 ? c.plaza : c.grass(x, z, i, a);
      S.push([x + .5, top - .28, z + .5, 1, .28, 1, col]);
      const d = 1.5 + Math.min(de[i], 6) * .9 + noise(x * .4 + 20, z * .4 + 20) * 1.8 + (hash(x + 3, z + 9) > .9 ? 1.6 : 0), yd = -Math.min(d, .9 + noise(x * .7, z * .7) * .7);
      S.push([x + .5, yd, z + .5, 1, top - .28 - yd, 1, rocky[i] ? c.dirtRock : c.dirt[a]]);
      if (d > -yd) { const mid = (yd - d) / 2; S.push([x + .5, mid, z + .5, 1, yd - mid, 1, c.stone[a]], [x + .5, -d, z + .5, 1, mid + d, 1, c.stone[2]]); }
      if (wet) LQ.push([x + .5, -.5, z + .5, 1, .34, 1, lq.col[a]]);
    }
    // meshes
    if (mapGroup) { scene.remove(mapGroup); mapGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material !== VOX.MAT && o.material.dispose) o.material.dispose(); }); }
    const grp = mapGroup = new T.Group(); scene.add(grp); grp.add(VOX.mesh(S, 1));
    const anim = G.anim = baseAnim.slice();
    if (GL.length) grp.add(new T.Mesh(VOX.geo(GL), new T.MeshBasicMaterial({ vertexColors: true })));
    if (LQ.length) {
      const lava = lq.type === 'lava', mat = lava ? new T.MeshBasicMaterial({ vertexColors: true }) : new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: lq.opacity || .84 });
      const mesh = new T.Mesh(VOX.geo(LQ), mat); mesh.receiveShadow = !lava; grp.add(mesh);
      anim.push(t => { if (lava) mat.color.setScalar(.84 + Math.sin(t * 2.2) * .14); else mesh.position.y = Math.sin(t * 1.6) * .015; });
      const streaks = [], white = new T.MeshBasicMaterial({ color: lava ? 0xffe08a : 0xffffff, transparent: true, opacity: .8 });
      for (const f of def.falls || []) {
        const fall = new T.Mesh(new T.BoxGeometry(f.w, 7, .22), new T.MeshBasicMaterial({ color: lava ? 0xff8a2a : 0x8fd4ff, transparent: true, opacity: lava ? .92 : .7 })); fall.position.set(f.x, -3.66, H + .1); grp.add(fall);
        const mist = new T.Mesh(new T.BoxGeometry(f.w + .3, 2.4, .5), new T.MeshBasicMaterial({ color: lava ? 0xff5a1a : 0xffffff, transparent: true, opacity: .35 })); mist.position.set(f.x, -7.6, H + .1); grp.add(mist);
        for (let i = 0; i < 16; i++) { const m2 = new T.Mesh(new T.BoxGeometry(.12, .5 + hash(i, 1) * .6, .05), white); m2.userData.o = hash(i, 2) * 7; m2.position.set(f.x - f.w / 2 + .15 + hash(i, 3) * (f.w - .3), 0, H + .23); grp.add(m2); streaks.push(m2); }
      }
      anim.push(t => { for (const m2 of streaks) m2.position.y = -.3 - ((t * 5 + m2.userData.o) % 7); });
    }
    if (def.extras) def.extras(grp, anim);
    G.mapFx = def.fx || null;
    document.body.style.background = `linear-gradient(${def.sky[0]}, ${def.sky[1]} 78%)`;
    hemi.color.set(def.hemi[0]); hemi.groundColor.set(def.hemi[1]); hemi.intensity = def.hemi[2]; sun.color.set(def.sun[0]); sun.intensity = def.sun[1]; cmat.color.set(def.cloud);
    if (G.onMap) G.onMap();
    G.fitCamera();
  };

  G.initWorld = function (canvas) {
    canvasEl = canvas;
    const mobile = matchMedia('(pointer:coarse)').matches || innerWidth < 760;
    renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mobile ? 1.5 : 2));
    renderer.setClearColor(0, 0); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    scene = new T.Scene();
    hemi = new T.HemisphereLight(0xe6f3ff, 0x9a8460, 1.55); scene.add(hemi);
    sun = new T.DirectionalLight(0xfff0d2, 2.5); sun.position.set(W / 2 - 15, 28, H / 2 + 13); sun.target.position.set(W / 2, 0, H / 2); scene.add(sun, sun.target);
    sun.castShadow = true; const sc = sun.shadow.camera; sc.left = -24; sc.right = 24; sc.top = 20; sc.bottom = -20; sc.near = 1; sc.far = 80;
    sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.035;
    camera = new T.PerspectiveCamera(26, 1, 1, 400);
    G.renderer = renderer; G.scene = scene; G.camera = camera; G.sun = sun; G.mobile = mobile;
    G.cam = { yaw: -0.32, pitch: 0.84, zoom: 1, tx: W / 2, tz: H / 2 + .4, base: 60, shake: 0, homeZ: H / 2 + .4 };
    // clouds below and behind the island
    cmat = new T.MeshLambertMaterial({ color: 0xffffff }); const clouds = [];
    for (let i = 0; i < 20; i++) {
      const g = new T.Group(), far = i >= 15;
      for (const b of [[0, 0, 0, 6, 2, 3.4], [1.6, 1.2, 0, 3.6, 1.6, 2.6], [-2.2, .9, .3, 2.6, 1.2, 2.2], [3.4, 0, .4, 2.4, 1.2, 2]]) { const m = new T.Mesh(new T.BoxGeometry(b[3], b[4], b[5]), cmat); m.position.set(b[0], b[1] + b[4] / 2, b[2]); g.add(m); }
      g.scale.setScalar(.45 + hash(i, 7) * .65); g.position.set(-26 + hash(i, 8) * 88, far ? hash(i, 9) * 6 : -12 + hash(i, 9) * 8, far ? -36 + hash(i, 10) * 18 : -14 + hash(i, 10) * 52); g.userData.v = .25 + hash(i, 11) * .4; scene.add(g); clouds.push(g);
    }
    baseAnim = [(t, dt) => { for (const c of clouds) { c.position.x += c.userData.v * dt; if (c.position.x > 64) c.position.x = -28; } }];

    G.updateCamera = function () {
      const c = G.cam, d = c.base * c.zoom, cp = Math.cos(c.pitch);
      const sx = c.shake ? (Math.random() - .5) * c.shake : 0, sy = c.shake ? (Math.random() - .5) * c.shake : 0;
      camera.position.set(c.tx + d * Math.sin(c.yaw) * cp + sx, d * Math.sin(c.pitch) + sy, c.tz + d * Math.cos(c.yaw) * cp);
      camera.lookAt(c.tx + sx, sy, c.tz); camera.updateMatrixWorld();
    };
    const v = new T.Vector3(); let homeZ = H / 2 + .4;
    const pts = () => [[1, 0, 1], [W - 1, 0, 1], [1, 0, H], [W - 1, 0, H], [1, 3.4, def.paths.N[0][1]], [def.goal.x, 5.6, def.goal.z]].concat(def.fit || []);
    function fitOnce() {
      const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
      renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
      const c = G.cam, z0 = c.zoom, tx = c.tx, tz = c.tz, yaw = c.yaw; c.zoom = 1; c.tx = W / 2; c.tz = homeZ; c.yaw = -0.32;
      const top = 1 - 2 * (h < 500 ? 40 : 52) / h, bot = -1 + 2 * (h < 500 ? 62 : 104) / h, P = pts();
      let lo = 12, hi = 320;
      for (let k = 0; k < 22; k++) {
        c.base = (lo + hi) / 2; G.updateCamera(); let ok = true;
        for (const [x, y, z] of P) { v.set(x, y, z).project(camera); if (Math.abs(v.x) > .97 || v.y > top || v.y < bot) ok = false; }
        if (ok) hi = c.base; else lo = c.base;
      }
      c.base = hi; c.zoom = z0; c.tx = tx; c.tz = tz; c.yaw = yaw; G.updateCamera();
      return [top, bot];
    }
    G.fitCamera = function () {
      const c = G.cam, keep = [c.zoom, c.tx, c.tz, c.yaw], P = pts(); c.homeZ = H / 2 + .4;
      for (let k = 0; k < 3; k++) {
        homeZ = c.homeZ; const [top, bot] = fitOnce(); c.zoom = 1; c.tx = W / 2; c.tz = c.homeZ; c.yaw = -0.32; G.updateCamera();
        let lo = 9, hi = -9; for (const [x, y, z] of P) { v.set(x, y, z).project(camera); lo = Math.min(lo, v.y); hi = Math.max(hi, v.y); }
        c.homeZ -= ((hi + lo) / 2 - (top + bot) / 2) * c.base * Math.tan(13 * Math.PI / 180) / Math.sin(c.pitch) * .9;
      }
      homeZ = c.homeZ; fitOnce(); c.zoom = keep[0]; c.tx = keep[1]; c.tz = keep[2]; c.yaw = keep[3]; G.updateCamera();
    };
    G.loadMap('valle'); G.cam.tz = G.cam.homeZ; G.updateCamera();
  };
})();
