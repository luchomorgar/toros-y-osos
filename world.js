'use strict';
/* Maps. A map fills a grid of up to 76x50 tiles (36x24 unless it sets its own size) with its own land, roads, scenery and rules; G.loadMap rebuilds the scene. */
(() => {
  const T = THREE, MW = 114, MH = 75, M = VOX.M, C = VOX.C;
  let W = 36, H = 24;                         // size of the map being played; the arrays keep a fixed row length (MW)
  const K = { VOID: 0, GRASS: 1, PATH: 2, WATER: 3 };
  function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const hash = (x, z) => { const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return n - Math.floor(n); };
  function noise(x, z) { const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf); const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
  const I = (x, z) => z * MW + x, inb = (x, z) => x >= 0 && z >= 0 && x < W && z < H, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), N = MW * MH;
  const kind = new Uint8Array(N), hgt = new Uint8Array(N), block = new Uint8Array(N), bridge = new Uint8Array(N), rocky = new Uint8Array(N), solid = new Uint8Array(N), mark = new Uint8Array(N);
  const tower = new Array(N).fill(null), paths = {};
  const mkPath = pts => { const p = pts.map(a => ({ x: a[0], z: a[1] })), cum = [0]; for (let i = 1; i < p.length; i++) cum.push(cum[i - 1] + Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z)); return { pts: p, cum, len: cum[cum.length - 1] }; };
  const buildable = (x, z) => inb(x, z) && kind[I(x, z)] === K.GRASS && !hgt[I(x, z)] && !block[I(x, z)] && !tower[I(x, z)];
  const walkable = (x, z) => inb(x, z) && (kind[I(x, z)] === K.GRASS || kind[I(x, z)] === K.PATH) && !hgt[I(x, z)] && !solid[I(x, z)] && !tower[I(x, z)];
  G.W = W; G.H = H;
  G.world = { W, H, SW: MW, K, kind, hgt, block, solid, tower, paths, I, inb, buildable, walkable, noise };

  /* ----- helpers shared by the map builders (they write into the lists of the map being loaded) ----- */
  let R, S, GL, LQ, TK, FIRE, GLS, def;       // random, static boxes, glowing boxes, liquid boxes, ticker boxes, fire boxes, glass boxes, current map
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

  /* ----- text panels for signs and screens: a canvas drawn once (or again with paint) on a flat plane ----- */
  const FONT = '"Baloo 2", "Arial Rounded MT Bold", "Trebuchet MS", sans-serif';
  function panel(w, h, draw, k = 128) {
    const cv = document.createElement('canvas'); cv.width = Math.round(w * k); cv.height = Math.round(h * k);
    const ctx = cv.getContext('2d'), tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
    const mesh = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex, transparent: true }));
    let cur = draw;
    const paint = f => { if (f) cur = f; if (!cur) return; ctx.clearRect(0, 0, cv.width, cv.height); cur(ctx, cv.width, cv.height); tex.needsUpdate = true; };
    paint();
    if (document.fonts && document.fonts.load) Promise.all([document.fonts.load(`800 20px ${FONT}`), document.fonts.load(`700 20px ${FONT}`)]).then(() => paint(), () => {});
    return { mesh, paint };
  }
  // a rounded sign with a big title and a smaller joke underneath
  const signDraw = o => (c, w, h) => {
    const r = h * .16, m = o.edge ? h * .04 : 0;
    c.beginPath(); c.moveTo(m + r, m); c.lineTo(w - m - r, m); c.quadraticCurveTo(w - m, m, w - m, m + r); c.lineTo(w - m, h - m - r); c.quadraticCurveTo(w - m, h - m, w - m - r, h - m); c.lineTo(m + r, h - m); c.quadraticCurveTo(m, h - m, m, h - m - r); c.lineTo(m, m + r); c.quadraticCurveTo(m, m, m + r, m); c.closePath();
    c.fillStyle = o.bg; c.fill(); if (o.edge) { c.lineWidth = h * .05; c.strokeStyle = o.edge; c.stroke(); }
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = o.ink; c.font = `800 ${Math.round(h * (o.sub ? .34 : .5))}px ${FONT}`; c.fillText(o.title, w / 2, h * (o.sub ? .38 : .54), w * .9);
    if (o.sub) { c.fillStyle = o.ink2 || o.ink; c.font = `700 ${Math.round(h * .2)}px ${FONT}`; c.fillText(o.sub, w / 2, h * .75, w * .92); }
  };

  /* ----- office furniture for El Corporativo: voxel units of 1/10 tile, the front looks to +z ----- */
  const sc = (boxes, k) => k === 1 ? boxes : boxes.map(b => [b[0] * k, b[1] * k, b[2] * k, b[3] * k, b[4] * k, b[5] * k, b[6]]);
  const OFF = {
    // an office chair; whoever sits on it looks to -z (the back rest is on +z)
    chair: (col, k = 1) => sc([[0, 0, 0, 3, .4, .6, '#2a2d36'], [0, 0, 0, .6, .4, 3, '#2a2d36'], [0, .4, 0, .5, 2, .5, '#55575f'], [0, 2.4, 0, 3.4, .7, 3.2, col], [0, 3.1, 1.6, 3.4, 3.6, .6, col], [-1.85, 3.1, -.2, .3, .9, 2, '#2a2d36'], [1.85, 3.1, -.2, .3, .9, 2, '#2a2d36']], k),
    plant: () => [[0, 0, 0, 3, 2.8, 3, '#e9e2d2'], [0, 2.8, 0, 2.6, .3, 2.6, '#5a3d22'], [0, 3.1, 0, .8, 2.6, .8, '#3a7a3a'], [0, 4.4, 0, 4.4, 2.6, 4.4, '#3fae4a'], [1.1, 6.6, -.6, 2.2, 2, 2.2, '#5cc85a'], [-1, 6.2, 1, 2.2, 1.8, 2.2, '#2f9a36'], [.2, 8.2, .2, 1.4, 1.2, 1.4, '#4cc04a']],
    cooler: () => [[0, 0, 0, 3, 6.4, 3, '#e9ebef'], [0, 6.4, 0, 2.6, 3.6, 2.6, '#7cc7f2'], [0, 10, 0, 1.2, .6, 1.2, '#3b6fd9'], [-.6, 4.6, 1.55, .5, .5, .4, '#3b6fd9'], [.6, 4.6, 1.55, .5, .5, .4, '#e0433a'], [0, 3.4, 1.4, 2.2, .3, .9, '#9aa0aa']],
    bin: () => [[0, 0, 0, 1.8, 2.4, 1.8, '#55575f'], [0, 2.4, 0, 2, .2, 2, '#3a3d46'], [.3, 2.4, .2, .8, .5, .8, '#ffffff'], [-.4, 2.5, -.3, .7, .4, .6, '#f4e7c5']],
    clock: () => [[0, 0, 0, 1.2, 6, 1.2, '#6b6f7a'], [0, 0, 0, 3, .4, 3, '#55575f'], [0, 6, 0, 3.6, 3.8, 2.2, '#d9dce3'], [0, 7.3, 1.12, 2.4, 2.1, .1, '#fdfdf8'], [0, 8.25, 1.18, .2, .9, .05, '#16161b'], [.35, 8.25, 1.18, .7, .2, .05, '#16161b'], [0, 6.35, 1.12, 1.8, .35, .12, '#2a2d36'], [2.4, 4.6, 0, 1.2, 4.4, .8, '#9aa0aa'], [2.4, 5.6, .45, .9, 2.8, .1, '#f4e7c5']],
    coffee: () => [[0, 0, 0, 19, 4.2, 6, '#c9b79a'], [-6.3, .6, 3.02, 5.8, 3.2, .1, '#b8a689'], [0, .6, 3.02, 5.8, 3.2, .1, '#b8a689'], [6.3, .6, 3.02, 5.8, 3.2, .1, '#b8a689'], [-4, 3.2, 3.1, 1.2, .3, .2, '#7a6a52'], [2.3, 3.2, 3.1, 1.2, .3, .2, '#7a6a52'], [0, 4.2, 0, 19.4, .5, 6.4, '#f2efe8'],
      [-5.6, 4.7, -.6, 4, 5, 3.8, '#2a2d36'], [-5.6, 8.6, .9, 3, .5, .2, '#ff3b30'], [-5.6, 4.7, 1.7, 2, 2.2, 1.2, '#5a3a22'], [-5.6, 6.9, 1.7, 2.2, .3, 1.4, '#16161b'],
      [5.4, 4.7, -.4, 6.4, 3.4, 4.4, '#e9ebef'], [4.8, 5.3, 1.85, 4, 2.2, .1, '#1c2333'], [7.6, 5.3, 1.85, 1, 2.2, .1, '#55575f'],
      [-1.6, 4.7, 1.2, .9, 1.1, .9, '#e0433a'], [-.3, 4.7, 1.8, .9, 1.1, .9, '#ffffff'], [1, 4.7, 1, .9, 1.1, .9, '#4f8dff'], [-.6, 4.7, -1.4, 1.2, 1.8, 1.2, '#e9e2d2'],
      [0, 9.5, -2, 19, 3.6, 2, '#d8c8aa'], [-4.8, 10, -.94, 8.6, 2.6, .1, '#cbb995'], [4.8, 10, -.94, 8.6, 2.6, .1, '#cbb995']],
    fridge: () => [[0, 0, 0, 5, 11, 4.6, '#e9ebef'], [0, 7, 2.31, 5, .12, .04, '#c3c7cf'], [-1.9, 7.6, 2.4, .3, 2.4, .3, '#9aa0aa'], [-1.9, 3, 2.4, .3, 2.8, .3, '#9aa0aa'], [1, 8.4, 2.32, 1.2, 1.2, .04, '#ffe14a'], [.8, 4.5, 2.32, .8, .8, .04, '#e0433a'], [1.4, 3.2, 2.32, 1, 1.3, .04, '#ffffff']],
    // a break room table with two stools
    table: col => [[0, 0, 0, 3, .3, 3, '#55575f'], [0, .3, 0, .8, 3.3, .8, '#55575f'], [0, 3.5, 0, 6.6, .15, 6.6, col], [0, 3.6, 0, 6.4, .4, 6.4, '#f4f4ee'], [1.2, 4, .8, .8, 1, .8, '#ffffff'], [-1.4, 4, -.6, 1.8, .2, 2.4, '#f4e7c5'],
      [-4.6, 0, 0, .6, 2.6, .6, '#55575f'], [-4.6, 2.6, 0, 2.2, .5, 2.2, col], [4.6, 0, 0, .6, 2.6, .6, '#55575f'], [4.6, 2.6, 0, 2.2, .5, 2.2, col]],
    copier: () => [[0, 0, 0, 7, 5, 5.4, '#e9ebef'], [0, 1.2, 2.71, 6.6, .1, .04, '#aeb4bf'], [0, 2.6, 2.71, 6.6, .1, .04, '#aeb4bf'], [0, 5, -.3, 6.6, 1, 4.8, '#d3d6dc'], [0, 6, -.3, 6.6, .3, 4.8, '#aeb4bf'],
      [-2.2, 6, 1.8, 3, .5, 1.4, '#2a2d36'], [-1.6, 6.5, 1.8, .9, .05, .6, '#7dc4ff'], [3.9, 3.4, 0, 1.6, .3, 3.6, '#c9ccd4'], [3.9, 3.7, 0, 1.4, .2, 3, '#ffffff'], [2.6, 5, 2.3, 1.6, .5, 1, '#ffffff']],
    cabinet: () => { const b = [[0, 0, 0, 4, 8.4, 4, '#9aa0aa'], [0, 8.4, 0, 4.2, .2, 4.2, '#8a909a']]; for (let k = 0; k < 4; k++) b.push([0, .3 + k * 2.05, 2.01, 3.6, 1.8, .06, '#aeb4bf'], [0, 1.2 + k * 2.05, 2.06, 1.4, .3, .15, '#55575f'], [0, 1.6 + k * 2.05, 2.05, .9, .35, .04, '#ffffff']); return b; },
    boxes: () => [[0, 0, 0, 4, 2.6, 3.4, '#c79f74'], [0, 2.6, 0, .7, .03, 3.4, '#e8d4a8'], [.4, 2.6, -.2, 3.2, 2.2, 2.8, '#b88f62'], [.4, 4.8, -.2, .6, .03, 2.8, '#e8d4a8'], [.4, 3.4, 1.21, 1.4, .8, .04, '#ffffff']],
    // a cubicle desk with its chair; the worker looks to -z, so the screen faces the camera
    desk: (screen, chair) => [[0, 0, -4.3, 8.6, 4.2, .4, '#9aa0aa'], [-4.4, 0, -2.4, .4, 4.2, 4.4, '#aeb4bf'], [4.4, 0, -2.4, .4, 4.2, 4.4, '#aeb4bf'], [0, 4.2, -2.4, 9.4, .5, 4.6, '#e8e2d6'],
      [0, 4.7, -3.6, .6, 1.2, .6, '#2a2d36'], [0, 4.7, -3.6, 2, .2, 1.4, '#2a2d36'], [0, 5.6, -3.6, 4.4, 2.8, .4, '#22252e'], [0, 5.9, -3.35, 4, 2.2, .1, screen],
      [0, 4.7, -1.6, 3.4, .2, 1.2, '#3a3d46'], [2.9, 4.7, -1.4, .8, 1, .8, '#ffffff'], [-3, 4.7, -2, 1.8, .3, 2.4, '#f4f4ee'], [-3.4, 4.7, -3.8, 1, 1.4, .1, '#ffe14a'],
      [0, 0, 2.4, 3, .4, .6, '#2a2d36'], [0, 0, 2.4, .6, .4, 3, '#2a2d36'], [0, .4, 2.4, .5, 2, .5, '#55575f'], [0, 2.4, 2.4, 3.4, .7, 3.2, chair], [0, 3.1, 4, 3.4, 3.4, .6, chair]],
    // the TV of the wellness corner; the screen itself is a text panel placed in front of it
    tv: () => [[0, 0, .4, 14, 2.6, 3, '#7a5a3e'], [0, 2.6, .4, 14.2, .2, 3.2, '#6b4a2e'], [0, 2.8, -.2, 1.2, 1.1, .6, '#2a2d36'], [0, 3.9, -.2, 16, 8.8, .6, '#16161b'], [-4.5, 2.8, 1, 1.6, 1.6, 1.6, '#3fae4a'], [4.5, 2.8, 1, 2.6, .5, 1.6, '#c0392b']],
    // a sofa: the back rest is on -z, so it looks to +z
    sofa: col => [[-7, 0, 0, .8, .8, 5, '#2a2d36'], [7, 0, 0, .8, .8, 5, '#2a2d36'], [0, .8, 0, 16, 1.6, 6, col], [-3.9, 2.4, .6, 7.6, 1.1, 4.8, col], [3.9, 2.4, .6, 7.6, 1.1, 4.8, col], [0, 2.4, -2.3, 16, 4.4, 1.6, col], [-7.4, 2.4, .2, 1.6, 2.4, 5.8, col], [7.4, 2.4, .2, 1.6, 2.4, 5.8, col], [-4.6, 3.5, -1, 2.6, 2.2, .8, '#ffc83d'], [4.4, 3.5, -1, 2.6, 2.2, .8, '#ff6fae']],
    beanbag: col => [[0, 0, 0, 4.4, 1.6, 4.4, col], [0, 1.6, .2, 3.8, 1.1, 3.6, col], [0, 2.7, -1.2, 3.2, 1.6, 1.6, col]],
    pingpong: () => [[-7, 0, -3.5, .6, 3.6, .6, '#2a2d36'], [7, 0, -3.5, .6, 3.6, .6, '#2a2d36'], [-7, 0, 3.5, .6, 3.6, .6, '#2a2d36'], [7, 0, 3.5, .6, 3.6, .6, '#2a2d36'], [0, 3.6, 0, 17, .4, 9, '#1f6fb0'],
      [0, 4, 0, 17, .02, .2, '#ffffff'], [0, 4, -4.4, 17, .02, .2, '#ffffff'], [0, 4, 4.4, 17, .02, .2, '#ffffff'], [-8.4, 4, 0, .2, .02, 9, '#ffffff'], [8.4, 4, 0, .2, .02, 9, '#ffffff'],
      [0, 4, 0, .2, 1.2, 9.6, '#f4f4ee'], [0, 4, -4.9, .3, 1.4, .3, '#2a2d36'], [0, 4, 4.9, .3, 1.4, .3, '#2a2d36'], [-5, 4, 1.5, 1.6, .15, 2, '#e0433a'], [5.2, 4, -2, 1.6, .15, 2, '#16161b'], [-2, 4.6, -1, .4, .4, .4, '#ff8a3d']],
    foosball: () => { const b = [[-5, 0, -2.6, .7, 2.6, .7, '#3a2a22'], [5, 0, -2.6, .7, 2.6, .7, '#3a2a22'], [-5, 0, 2.6, .7, 2.6, .7, '#3a2a22'], [5, 0, 2.6, .7, 2.6, .7, '#3a2a22'], [0, 2.6, 0, 12, 2.6, 7, '#7a5a3e'], [0, 5.2, 0, 11, .05, 6, '#2f9a36'], [0, 5.25, 0, .15, .02, 6, '#ffffff']];
      [-4.2, -2.8, -1.4, 0, 1.4, 2.8, 4.2].forEach((x, k) => { b.push([x, 5.9, 0, .25, .25, 9.4, '#c3c7cf'], [x, 5.6, (k & 1 ? 4.9 : -4.9), .7, .9, 1.1, '#2a2d36']); for (const z of [-1.6, 1.6]) b.push([x, 5.25, z, .6, 1.2, .6, k & 1 ? '#e0433a' : '#3b6fd9']); }); return b; },
    // the manager's desk: wood, a laptop that faces the boss and a golden name plate that faces the visitors (-z)
    bigDesk: () => [[-7.6, 0, 0, .8, 4.2, 6.4, '#6b4a2e'], [7.6, 0, 0, .8, 4.2, 6.4, '#6b4a2e'], [0, .8, -2.9, 15.2, 3.4, .4, '#6b4a2e'], [0, 4.2, 0, 17, .5, 7, '#7a5a3e'],
      [-2, 4.7, .9, 4, .25, 2.8, '#c3c7cf'], [-2, 4.95, -.5, 4, 2.6, .25, '#aeb4bf'], [-2, 5.2, -.35, 3.6, 2.1, .05, '#7dc4ff'],
      [3, 4.7, -2.7, 3, .9, .5, '#e8b84a'], [3, 4.95, -2.96, 2.2, .3, .02, '#3a2a22'], [5.8, 4.7, 1.4, .9, 1.1, .9, '#ffffff'], [-6, 4.7, .4, 2.2, .7, 2.8, '#f4f4ee'], [6.2, 4.7, -1.2, .8, 1.6, .8, '#ffc83d'], [6.2, 6.3, -1.2, 1.4, .3, 1.4, '#ffc83d']],
    // a whiteboard on legs; its chart is a text panel in front of it
    board: () => [[0, 4.1, 0, 18, 9.6, .4, '#9aa0aa'], [-8.4, 0, 0, .5, 4.1, .5, '#9aa0aa'], [8.4, 0, 0, .5, 4.1, .5, '#9aa0aa'], [-8.4, 0, 0, .6, .3, 3.4, '#9aa0aa'], [8.4, 0, 0, .6, .3, 3.4, '#9aa0aa'],
      [0, 4.1, .4, 10, .3, .6, '#c3c7cf'], [-3, 4.4, .4, 1, .25, .25, '#e23d3d'], [-1.5, 4.4, .4, 1, .25, .25, '#1f8a4c'], [0, 4.4, .4, 1, .25, .25, '#3b6fd9'], [-6, 13.7, 0, .3, 1.2, .3, '#9aa0aa'], [6, 13.7, 0, .3, 1.2, .3, '#9aa0aa']],
    vending: () => { const b = [[0, 0, 0, 6, 10, 4.4, '#c0392b'], [-.8, 3.4, 2.22, 3.8, 5.8, .1, '#1c2333'], [2, 5, 2.22, 1.2, 3, .1, '#2a2d36'], [2, 7.4, 2.26, .6, .6, .06, '#ffe14a'], [-.8, 1, 2.22, 3.8, 1.4, .1, '#16161b'], [0, 9, 2.22, 5.4, .7, .06, '#ffffff']], SN = ['#ffc83d', '#4f8dff', '#5fd24a', '#ff6fae', '#ff8a3d', '#ffffff'];
      for (let r = 0; r < 4; r++) for (let k = 0; k < 3; k++) b.push([-2 + k * 1.2, 3.8 + r * 1.4, 2.3, .8, .7, .06, SN[(r * 3 + k) % 6]]); return b; },
    // the HR reception: visitors stand on +z, the receptionist sits on -z
    reception: () => [[0, 0, -.2, 16, 4.4, 3.6, '#f4f4ee'], [0, 0, 1.9, 16.4, 5.4, .8, '#1f2a52'], [0, 4, 2.32, 16.4, .4, .06, '#ffc83d'], [0, 4.4, -.2, 16.4, .4, 4, '#f4f4ee'], [0, 5.4, 1.9, 16.8, .4, 1.4, '#e9e2d2'],
      [-4, 4.8, -1.2, .6, 1, .6, '#2a2d36'], [-4, 5.6, -1.2, 3.6, 2.4, .4, '#22252e'], [-4, 5.9, -1.45, 3.2, 1.8, .05, '#7dc4ff'], [3, 5.8, 1.9, .9, .5, .9, '#ffc83d'], [6.2, 5.8, 1.9, 1.1, 1.3, .8, '#e0433a'], [-7, 4.8, -.6, 1.6, .5, 2.2, '#f4e7c5'], [1, 4.8, -1, .8, 1, .8, '#ffffff']],
    // the complaint box: so full that the complaints are falling out
    complaints: () => [[0, 0, 0, .8, 4, .8, '#9aa0aa'], [0, 0, 0, 2.4, .3, 2.4, '#9aa0aa'], [0, 4, 0, 3, 3, 3, '#c0392b'], [0, 6, 1.52, 2, .3, .06, '#16161b'], [0, 4.7, 1.52, 2.4, .8, .04, '#ffffff'],
      [0, 7, 0, 2.6, .4, 2.6, '#ffffff'], [.4, 7.4, .2, 1.8, .3, 1.6, '#f4f4ee'], [-.5, 7.4, -.4, 1.4, .6, .2, '#ffffff'], [.2, 6.1, 1.62, 1.2, .9, .05, '#ffffff'], [2, 0, 1.5, 1.8, .05, 2.4, '#ffffff'], [-1.6, 0, 2.4, 2, .05, 1.6, '#f4f4ee'], [.6, 0, 3, 1.6, .05, 1.8, '#ffffff']]
  };

  /* ----- beach things for Los Cabos: voxel units of 1/10 tile, the front looks to +z ----- */
  const BCH = {
    // a coconut palm; its trunk bends toward +x (turn it with rot)
    palm(n = 7) {
      const b = [], L = '#3fae4a', LD = '#2f8f3c', LL = '#5cc85a';
      for (let k = 0; k < n; k++) b.push([k * k * .045, k * 1.15, 0, 1.2 - k * .04, 1.2, 1.2 - k * .04, k & 1 ? '#8a6a48' : '#9c7c56']);
      const tx = (n - 1) * (n - 1) * .045, ty = n * 1.15;
      b.push([tx, ty - .4, 0, 1.8, 1, 1.8, LD], [tx, ty + .5, 0, 1.1, .5, 1.1, LL]);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) b.push([tx + dx * 2.4, ty + .1, dz * 2.4, dx ? 3.6 : 1.3, .5, dz ? 3.6 : 1.3, L], [tx + dx * 4.8, ty - .6, dz * 4.8, dx ? 2.2 : 1.1, .5, dz ? 2.2 : 1.1, LD], [tx + dx * 6, ty - 1.5, dz * 6, dx ? 1 : .9, .6, dz ? 1 : .9, LD]);
      for (const [dx, dz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) b.push([tx + dx * 1.8, ty + .3, dz * 1.8, 2, .5, 2, LL], [tx + dx * 3.3, ty - .5, dz * 3.3, 1.6, .5, 1.6, L]);
      b.push([tx + .7, ty - 1, .6, .9, .9, .9, '#6b4a2b'], [tx - .6, ty - 1.1, -.3, .9, .9, .9, '#5a3d22'], [tx + .1, ty - 1.2, -.8, .8, .8, .8, '#6b4a2b']);
      return b;
    },
    // the tall columnar cactus of Baja California
    cardon(h = 0) {
      const G = '#4f8a4a', L = '#64a05a';
      return [[0, 0, 0, 1.6, 8 + h, 1.6, G], [0, 0, .82, .35, 8 + h, .1, L], [0, 0, -.82, .35, 8 + h, .1, L], [0, 8 + h, 0, 1.2, .5, 1.2, L],
        [1.6, 3, 0, 1.8, 1.1, 1.1, G], [2.2, 3, 0, 1.1, 4.4 + h * .5, 1.1, G], [2.2, 7.4 + h * .5, 0, .8, .4, .8, L], [-1.6, 4.4, 0, 1.8, 1.1, 1.1, G], [-2.2, 4.4, 0, 1.1, 3.2, 1.1, G], [-2.2, 7.6, 0, .8, .4, .8, L]];
    },
    agave: () => { const A = '#6aa89a', D = '#4f8a7a'; return [[0, 0, 0, 1.4, 1.4, 1.4, D], [1.3, 0, 0, 1.6, .9, .6, A], [-1.3, 0, 0, 1.6, .9, .6, A], [0, 0, 1.3, .6, .9, 1.6, A], [0, 0, -1.3, .6, .9, 1.6, A], [1.6, .8, 0, .5, 1, .5, A], [-1.6, .8, 0, .5, 1, .5, A], [0, .8, 1.6, .5, 1, .5, A], [0, .8, -1.6, .5, 1, .5, A], [0, 1.4, 0, .6, 1.6, .6, A]]; },
    bougain: () => [[0, 0, 0, 3.6, 2.4, 3.6, '#3f8f3a'], [.5, 1.4, .3, 2.8, 1.6, 2.8, '#e0389a'], [-.9, 2, -.5, 1.8, 1.2, 1.8, '#ff5fb0'], [.9, 2.6, -.8, 1.2, .8, 1.2, '#c92a86']],
    mangrove: () => [[0, 0, 0, .5, 1.4, .5, '#6b5a3a'], [1, 0, .6, .4, 1.2, .4, '#6b5a3a'], [-.8, 0, -.6, .4, 1.2, .4, '#6b5a3a'], [0, 1.2, 0, 3.4, 1.6, 3.2, '#2f7a3a'], [.4, 2.6, -.2, 2.2, 1, 2.2, '#3f8f45']],
    grass: () => [[0, 0, 0, .3, 1.4, .3, '#9ab85a'], [.5, 0, .3, .3, 1, .3, '#b9c86a'], [-.4, 0, -.2, .3, 1.2, .3, '#8aa84a']],
    granite: () => [[0, 0, 0, 5, 3, 4, '#c8bca4'], [1, 3, .2, 3, 1.4, 2.2, '#d8cdb6'], [-2.4, 0, 2, 2.2, 1.6, 2, '#a89c84']],
    umbrella: (c1, c2) => [[0, 0, 0, .3, 4.6, .3, '#f4f4ee'], [0, 4.4, 0, 5.4, .5, 5.4, c1], [0, 4.4, 0, 5.5, .5, 1.4, c2], [0, 4.4, 0, 1.4, .5, 5.5, c2], [0, 4.9, 0, 3.6, .5, 3.6, c1], [0, 5.4, 0, 1.6, .5, 1.6, c2], [0, 5.9, 0, .4, .4, .4, '#f4f4ee']],
    // a sun lounger: the back rest is on -z, so whoever lies on it looks to +z
    lounger: col => [[-.8, 0, -1.8, .3, .8, .3, '#c9ccd4'], [.8, 0, -1.8, .3, .8, .3, '#c9ccd4'], [-.8, 0, 1.8, .3, .8, .3, '#c9ccd4'], [.8, 0, 1.8, .3, .8, .3, '#c9ccd4'], [0, .8, .4, 2.2, .3, 4.4, col], [0, 1.1, -2.1, 2.2, .9, .9, col], [0, 1.8, -2.6, 2.2, .9, .6, col], [0, 1.1, 1.2, 1.6, .2, 1.6, '#ffffff']],
    towel: (a, b) => [[0, 0, 0, 2.4, .1, 4.2, a], [0, 0, -1, 2.45, .12, .7, b], [0, 0, 1, 2.45, .12, .7, b]],
    palapa: () => [[0, 0, 0, .7, 5.2, .7, '#8a6a48'], [0, 4.6, 0, 7.4, .5, 7.4, '#d9b06a'], [0, 5.1, 0, 6.2, .7, 6.2, '#c9a05a'], [0, 5.8, 0, 4.6, .7, 4.6, '#b88a45'], [0, 6.5, 0, 3, .7, 3, '#c9a05a'], [0, 7.2, 0, 1.4, .6, 1.4, '#a87a3a']],
    sandcastle: () => { const A = '#ead39c', B = '#dcc28a', b = [[0, 0, 0, 5, 1.6, 5, A], [0, 1.6, 0, 3, 1.8, 3, B], [0, 3.4, 0, .25, 1.6, .25, '#6b4a2b'], [.7, 4.3, 0, 1.2, .7, .1, '#ff3b30'], [0, 0, 2.55, 1, 1.1, .1, '#8a6a48'], [3.4, 0, 1.6, 1.4, 1.4, 1.4, '#3b6fd9'], [3.4, 1.4, 1.6, 1.5, .2, .2, '#3b6fd9'], [-3.1, 0, 2.2, 1.4, .2, .5, '#ffd23d']]; for (const [x, z] of [[2, 2], [-2, 2], [2, -2], [-2, -2]]) b.push([x, 1.6, z, 1.2, 1.3, 1.2, B], [x, 2.9, z, .5, .4, .5, A]); return b; },
    volley: () => [[-5.2, 0, 0, .35, 5.6, .35, '#f4f4ee'], [5.2, 0, 0, .35, 5.6, .35, '#f4f4ee'], [0, 3.8, 0, 10.4, 1.6, .08, '#f4f4ee'], [0, 5.3, 0, 10.4, .25, .12, '#2a2d36'], [2.6, .5, 2.4, 1.1, 1.1, 1.1, '#ffd23d'], [2.6, .8, 2.95, .5, .5, .1, '#3b6fd9']],
    surf: col => [[0, 0, 0, 1.6, 6.4, .4, col], [0, 6.4, 0, 1, .8, .4, col], [0, 0, .22, .3, 6.6, .05, '#ffffff']],
    lifeguard: () => [[-1.5, 0, -1.5, .4, 4.2, .4, '#f4f4ee'], [1.5, 0, -1.5, .4, 4.2, .4, '#f4f4ee'], [-1.5, 0, 1.5, .4, 4.2, .4, '#f4f4ee'], [1.5, 0, 1.5, .4, 4.2, .4, '#f4f4ee'], [0, 4.2, .4, 4.4, .4, 5.2, '#f4f4ee'], [0, 4.6, -.6, 3.6, 2.8, 3.2, '#e0433a'],
      [0, 7.4, -.6, 4.4, .5, 4.2, '#f4f4ee'], [0, 5.4, 1.01, 2.4, 1.2, .1, '#7dc4ff'], [.6, 0, 3.2, .3, 4.4, .3, '#f4f4ee'], [-.6, 0, 3.2, .3, 4.4, .3, '#f4f4ee'], [0, 7.9, -.6, .2, 2.4, .2, '#f4f4ee'], [.7, 9.6, -.6, 1.2, .8, .1, '#e0433a'], [-1.9, 4.8, 1.2, .3, 1.6, 1.6, '#ff8a3d']],
    kayak: col => [[0, 0, 0, 1.4, .6, 6.4, col], [0, 0, 3.4, .9, .5, .8, col], [0, 0, -3.4, .9, .5, .8, col], [0, .6, .3, .9, .1, 1.6, '#2a2d36'], [1.2, .4, 0, .2, .2, 4.8, '#c9ccd4']],
    // boats float on the water: the bow looks to +z
    lancha: (col = '#3b6fd9') => [[0, 0, 0, 3.6, 1.2, 8, '#f4f4ee'], [0, 0, 4.5, 2.2, 1.2, 1.2, '#f4f4ee'], [0, .8, 0, 3.7, .4, 8.1, col], [0, 1.2, -.6, 3, .2, 6.4, '#c9a46a'], [0, 1.4, .6, 2.8, 1.4, .2, '#9fdcff'], [0, 1.2, -1.6, 2.6, .9, 1.4, col], [0, .2, -4.4, 1, 1.8, .8, '#2a2d36']],
    yacht: () => [[0, 0, 0, 4.4, 1.6, 12, '#f4f4ee'], [0, 0, 6.8, 2.6, 1.6, 1.8, '#f4f4ee'], [0, 1.2, 0, 4.5, .3, 12.1, '#1f2a52'], [0, 1.6, -1, 3.6, 1.8, 6, '#f4f4ee'], [0, 2.1, .2, 3.7, .7, 4, '#2a3a55'], [0, 3.4, -1.6, 2.6, 1.4, 3.4, '#f4f4ee'], [0, 3.8, -.8, 2.7, .5, 1.8, '#2a3a55'], [0, 4.8, -2, .2, 2.4, .2, '#c9ccd4']],
    sealion: () => [[0, 0, -.5, 3, 1.4, 5, '#5a4636'], [0, 1.4, 1.2, 2.2, 1.6, 2.2, '#5a4636'], [0, 3, 2, 1.6, 1.3, 1.8, '#6e5846'], [.5, 3.5, 2.95, .3, .3, .1, '#111111'], [-.5, 3.5, 2.95, .3, .3, .1, '#111111'], [0, 3.1, 2.95, .6, .4, .1, '#2a2018'], [1.7, 0, 1.6, 1.2, .3, 1.1, '#3f3026'], [-1.7, 0, 1.6, 1.2, .3, 1.1, '#3f3026'], [0, 0, -3.4, 2.2, .3, 1.4, '#3f3026']],
    heron: () => [[-.4, 0, 0, .25, 3, .25, '#e8b84a'], [.4, 0, 0, .25, 3, .25, '#e8b84a'], [0, 3, 0, 1.8, 1.8, 3.4, '#ffffff'], [0, 3.4, -2, 1.2, .8, 1.6, '#e9edf2'], [0, 4.6, 1.5, .6, 2.8, .6, '#ffffff'], [0, 7.2, 1.9, 1, 1, 1.6, '#ffffff'], [0, 7.4, 3.3, .3, .3, 1.8, '#f5c518'], [.45, 7.7, 2.3, .1, .3, .3, '#111111'], [-.45, 7.7, 2.3, .1, .3, .3, '#111111']],
    // a little shop of the marina street with a flat roof and an awning
    shop: (wall, trim, awn) => [[0, 0, 0, 9, 7, 8, wall], [0, 7, 0, 9.4, .7, 8.4, trim], [0, 0, 4.05, 2.2, 4.4, .1, '#6b4a2b'], [-2.9, 3, 4.05, 1.8, 1.8, .1, '#2a3a4a'], [2.9, 3, 4.05, 1.8, 1.8, .1, '#2a3a4a'], [0, 4.8, 4.7, 8.6, .4, 1.6, awn], [0, 4.4, 5.45, 8.6, .5, .2, trim], [0, 5.8, 4.1, 5, 1, .1, '#f4f4ee'],
      [-3.4, 7.7, 4.25, .9, .7, .05, '#ff5fa2'], [-1.7, 7.7, 4.25, .9, .7, .05, '#ffd23d'], [0, 7.7, 4.25, .9, .7, .05, '#4f8dff'], [1.7, 7.7, 4.25, .9, .7, .05, '#5fd24a'], [3.4, 7.7, 4.25, .9, .7, .05, '#ff8a3d']],
    // the fish taco stand
    stand: col => [[0, 0, 0, 6, 3, 3.4, '#f4f4ee'], [0, .4, 1.72, 6, 1, .1, col], [-2.4, 3, -.8, .3, 3.6, .3, '#c9ccd4'], [2.4, 3, -.8, .3, 3.6, .3, '#c9ccd4'], [0, 6.6, -.4, 7, .4, 4.4, col], [0, 7, -.4, 6, .3, 3.6, '#f4f4ee'], [-1.6, 3, 0, 1.4, .8, 1.4, '#c0392b'], [.6, 3, .2, 1, 1, 1, '#ffd23d'], [1.8, 3, -.3, 1.2, .6, 1, '#5fd24a'], [-2.6, 0, 2.2, 1.4, 1.4, 1.4, '#3b6fd9']],
    // the timeshare booth: brochures, a free breakfast and a very big smile
    kiosk: () => [[0, 0, 0, 5, 3.6, 3.6, '#3b6fd9'], [0, 3.6, 0, 5.2, .3, 3.8, '#f4f4ee'], [-2.2, 3.9, -1, .3, 3, .3, '#f4f4ee'], [2.2, 3.9, -1, .3, 3, .3, '#f4f4ee'], [0, 6.9, -.4, 6, .5, 4.6, '#ffd23d'], [0, 1, 1.85, 4, 1.6, .1, '#ffffff'], [-1.4, 3.9, .6, 1, 1.4, .8, '#f4f4ee'], [1.2, 3.9, .8, 1.6, .2, 1.1, '#ffffff'], [1.2, 4.1, .8, .5, .3, .5, '#8a5a32']],
    coco: () => [[0, 1.2, 0, 5, 2.4, 3, '#2f9a5a'], [2, 0, 1.2, .6, 1.6, 1.6, '#2a2d36'], [-2, 0, 1.2, .6, 1.6, 1.6, '#2a2d36'], [-1.4, 3.6, .6, 1.1, 1.1, 1.1, '#5f8a3a'], [0, 3.6, .6, 1.1, 1.1, 1.1, '#6aa84a'], [1.4, 3.6, .6, 1.1, 1.1, 1.1, '#5f8a3a'], [-.7, 3.6, -.6, 1.1, 1.1, 1.1, '#6aa84a'], [.7, 3.6, -.6, 1.1, 1.1, 1.1, '#5f8a3a'], [0, 4.7, 0, 1, 1, 1, '#6aa84a'], [0, 3.6, -1.3, .3, 3.6, .3, '#c9ccd4'], [0, 7.2, -.6, 6, .4, 4.4, '#ff8a3d'], [0, 7.6, -.6, 4.4, .3, 3, '#ffffff']],
    lighthouse: () => [[0, 0, 0, 3.4, 1, 3.4, '#e9e2d2'], [0, 1, 0, 2.4, 10, 2.4, '#f4f4ee'], [0, 3, 0, 2.55, 1.5, 2.55, '#d9483b'], [0, 7, 0, 2.55, 1.5, 2.55, '#d9483b'], [0, 11, 0, 3.2, .6, 3.2, '#2a2d36'], [0, 11.6, 0, 2.2, 2, 2.2, '#fff3b0'], [0, 13.6, 0, 2.8, .6, 2.8, '#d9483b'], [0, 14.2, 0, 1.4, 1, 1.4, '#d9483b'], [0, 1, 1.25, .9, 1.8, .1, '#6b4a2b'], [0, 5.4, 1.25, .7, .9, .1, '#2a3a4a'], [1.25, 8.6, 0, .1, .9, .7, '#2a3a4a']],
    // El Arco, the granite arch at Land's End: the sea passes under it (put it at the water line)
    arch: () => {
      const A = '#cbbfa8', B = '#b9ab92', D = '#a1937a', E = '#8c7f68';
      return [
        // the big rock on the right, with the arch leaning on it
        [3.6, 0, 0, 4, 12, 5.6, A], [3.4, 12, .2, 3.2, 3, 4.8, B], [3.8, 15, .4, 2, 2.2, 3.2, A], [4, 17.2, .6, 1, 1, 1.6, B],
        // the thin leg on the left
        [-3.8, 0, .2, 2.6, 9, 4.2, B], [-3.6, 9, .2, 2.2, 1.4, 3.8, A],
        // the bridge over the opening, rounded inside
        [-.5, 8, .1, 5.2, 2.6, 4.2, A], [-.8, 10.6, .1, 3.6, 1.2, 3.6, B], [-2.1, 7, .1, .8, 1, 4.2, A], [1.2, 7, .1, .8, 1, 4.2, A],
        // cracks and ledges
        [5.65, 1, 0, .1, 8, 3, E], [-5.15, .5, .2, .1, 6, 2.6, E], [3.4, 4, 2.85, 2.4, .3, .1, E], [-3.8, 5, 2.35, 1.4, .3, .1, E], [2.6, 13, 2.65, 1.2, .3, .1, E],
        // rocks at the waterline and the spire beside it
        [6.6, 0, 1.6, 2.4, 2, 2.6, D], [-5.8, 0, 1.8, 2, 1.4, 2, D], [8.6, 0, -.6, 1.8, 8, 1.8, A], [8.6, 8, -.6, 1.2, 2, 1.2, B],
        // what the seabirds leave on the ledges
        [4, 18.2, .8, .6, .3, .6, '#ffffff'], [3.2, 15, 2.3, .5, .3, .5, '#ffffff'], [-3.6, 10.4, 1.4, .5, .3, .5, '#ffffff']];
    },
    // the all-inclusive hotel: terraces that step back from the sea (+z) and a palapa over the lobby on -x, where the boardwalk ends
    hotel() {
      const CR = '#f4ead8', CD = '#e3d4b8', TC = '#c96a3e', GL = '#5f8fbf', GD = '#3f6f9f', WH = '#ffffff', b = [];
      const lv = [[-20, 24, -22, 18, 0, 11], [-18, 22, -22, 12, 11, 19], [-16, 20, -22, 6, 19, 27], [-13, 17, -22, 0, 27, 35]];
      lv.forEach(([x0, x1, z0, z1, y0, y1], k) => {
        const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
        b.push([cx, y0, cz, x1 - x0, y1 - y0 - 1, z1 - z0, CR], [cx, y1 - 1, cz, x1 - x0 + .6, 1, z1 - z0 + .6, TC]);
        if (!k) for (const x of [-14, -4, 6, 16]) b.push([x, 0, z1 + .05, 5, 6, .1, GD], [x, 6, z1 + .1, 5.6, .5, .2, WH], [x - 2.6, 0, z1 + .1, .5, 6, .2, WH], [x + 2.6, 0, z1 + .1, .5, 6, .2, WH]);
        else {
          for (let x = x0 + 4; x <= x1 - 3; x += 5) b.push([x, y0 + 1.8, z1 + .05, 3.6, 4.4, .1, GL], [x, y0 + .9, z1 + 1, 4.4, .4, 2, CD], [x, y0 + 1.3, z1 + 1.9, 4.4, 1.4, .2, WH], [x + 2.15, y0 + 1.3, z1 + 1, .15, 1.4, 1.8, WH]);
          const pz = lv[k - 1][3] - 1.2;     // flower boxes along the front of the terrace below
          for (let x = x0 + 3; x <= x1 - 3; x += 7) b.push([x, y0, pz, 2.4, 1, 1.4, '#3fae4a'], [x + .5, y0 + 1, pz, 1, .6, .9, k & 1 ? '#ff5fa2' : '#ffd23d']);
        }
        for (let z = z0 + 4; z <= z1 - 3; z += 5) if (k || Math.abs(z) > 7) b.push([x0 - .05, y0 + 2, z, .1, 4.2, 3.4, GL]);
      });
      // the roof, with a little palapa and the posts of the big sign
      b.push([2, 35, -12, 22, 1.6, 14, CD], [2, 36.6, -12, 22.6, .6, 14.6, TC], [10, 37.2, -16, 2.6, 2.4, 2.6, '#c9ccd4'], [-12, 35, -2.6, .6, 6, .6, '#2a2d36'], [16, 35, -2.6, .6, 6, .6, '#2a2d36'],
        [-6, 37.2, -14, .5, 3.6, .5, '#8a6a48'], [-6, 40.8, -14, 5.6, .6, 5.6, '#d9b06a'], [-6, 41.4, -14, 3.6, .6, 3.6, '#c9a05a'], [-6, 42, -14, 1.6, .5, 1.6, '#a87a3a']);
      // the lobby door and the palapa over it; the potted plant next to the door is where the Wi-Fi works
      b.push([-20.1, 0, 0, .3, 7.6, 7.2, GD], [-20.2, 7.6, 0, .5, .8, 8.4, TC], [-20.2, 0, -3.9, .5, 7.6, .6, WH], [-20.2, 0, 3.9, .5, 7.6, .6, WH],
        [-25.5, 0, -5.2, .7, 12.5, .7, '#8a6a48'], [-25.5, 0, 5.2, .7, 12.5, .7, '#8a6a48'],
        [-23, 12.5, 0, 9.4, 1, 14, '#d9b06a'], [-23, 13.5, 0, 7.6, 1, 11.6, '#c9a05a'], [-23, 14.5, 0, 5.8, 1, 9.2, '#b88a45'], [-23, 15.5, 0, 3.8, 1, 6.4, '#c9a05a'], [-23, 16.5, 0, 1.6, .8, 3, '#a87a3a'],
        [-21.6, 0, -6.4, 1.6, 2.2, 1.6, CD], [-21.6, 2.2, -6.4, 2.4, 3, 2.4, '#3fae4a'], [-21.6, 5.2, -6.4, 1.4, 1, 1.4, '#5cc85a'], [-21.6, 0, 6.4, 1.6, 2.2, 1.6, CD], [-21.6, 2.2, 6.4, 2.4, 2.4, 2.4, '#3fae4a']);
      return b;
    }
  };
  // Los Cabos: the first and the last row of sea in each column, and the cells of the hotel pool
  const SHORE = x => x <= 4 ? 19 : x === 5 ? 20 : noise(x * .37 + 5, 3.3) > .55 ? 22 : 21;
  const SEA = x => x <= 0 ? 20 : x === 1 ? 21 : x <= 3 ? 22 : x <= 31 ? 23 : x <= 33 ? 22 : 21;
  const POOL = (x, z) => (z === 16 && x >= 30 && x <= 33) || (z === 17 && x >= 29 && x <= 33) || (z === 18 && x >= 29 && x <= 32);

  /* ----- pieces for the arenas of "Otros juegos": every obstacle fills its cell and stops heroes and shots ----- */
  const AR = {
    crate(x, z) { shut(x, z, x, z); S.push([x + .5, 0, z + .5, .86, .78, .86, C.wood], [x + .5, .78, z + .5, .92, .08, .92, C.woodD], [x + .5, .3, z + .5, .9, .1, .9, C.woodD]); },
    wall(x, z, col = C.st, h = 1.05) { shut(x, z, x, z); S.push([x + .5, 0, z + .5, 1, h, 1, col], [x + .5, h, z + .5, .7, .12, .7, C.stL]); },
    hay(x, z) { shut(x, z, x, z); S.push([x + .5, 0, z + .5, .92, .7, .92, '#e8c24a'], [x + .5, .7, z + .5, .8, .22, .8, '#f3d466']); },
    bag(x, z, col) { shut(x, z, x, z); S.push([x + .5, 0, z + .5, .94, .5, .94, col], [x + .5, .5, z + .5, .86, .34, .86, VOX.mixC(col, '#ffffff', .25)]); },   // an inflatable bunker
    rock(x, z) { shut(x, z, x, z); VOX.put(S, M.rock(), x + .5, 0, z + .5, .17, (R() * 4) | 0); },
    barrel(x, z) { shut(x, z, x, z); VOX.put(S, M.barrel(), x + .5, 0, z + .5, .26, 0); },
    rim(skip) { for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) { const i = I(x, z); if (kind[i] !== K.GRASS || block[i]) continue; let e = false; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!inb(x + a, z + b) || !kind[I(x + a, z + b)]) e = true; if (!e || (skip && skip(x, z))) continue; const r = R(); if (r < .5) deco(r < .25 ? M.pine((R() * 2) | 0) : M.tree(R() < .5 ? C.leaf : C.leafD, C.leafL, (R() * 2) | 0), x + .5, z + .5, .1 + R() * .03, (R() * 4) | 0, 2); else if (r < .75) deco(M.bush(C.leaf, C.leafL), x + .5, z + .5, .1, 0, 2); else deco(M.rock(), x + .5, z + .5, .1, (R() * 4) | 0, 2); } },
    grass: (b0, b1) => (x, z, i, a) => { const b = a ? b0 : b1, n = (noise(x * .5 + 9, z * .5 + 3) - .5) * 22; return `rgb(${Math.round(b[0] + n)},${Math.round(b[1] + n)},${Math.round(b[2] + n * .5)})`; },
    col: (grass, path) => ({ path, bed: '#c8b27a', dirt: ['#845430', '#8d5b34'], dirtRock: '#868a97', stone: STONE, plaza: '#b5ae9a', rock: (h, a) => a ? '#a3a7b3' : '#969aa7', grass })
  };

  /* ----- ancient Greece for El Olimpo (voxel units, scaled when placed) ----- */
  const MB = ['#f4efe4', '#e6dfcf', '#cfc6b0'];   // marble: light, mid, shadow
  const GRK = {
    column: (h = 8) => [[0, 0, 0, 2.4, .5, 2.4, MB[1]], [0, .5, 0, 1.5, h, 1.5, MB[0]], [-.45, .5, .76, .2, h, .05, MB[2]], [.45, .5, .76, .2, h, .05, MB[2]], [0, h + .5, 0, 2.1, .4, 2.1, MB[1]], [0, h + .9, 0, 2.7, .4, 2.7, MB[0]]],
    stump: (h = 3) => [[0, 0, 0, 2.4, .5, 2.4, MB[1]], [0, .5, 0, 1.5, h, 1.5, MB[0]], [.3, h + .5, -.2, .8, .5, .8, MB[1]], [2.2, 0, 1.2, 1.5, 1.5, 2.4, MB[1]], [-1.8, 0, -1.6, 1.5, .9, 1.5, MB[2]]],
    cypress: (h = 0) => [[0, 0, 0, .8, 1.4, .8, C.trunkD], [0, 1.2, 0, 2.4, 3 + h, 2.4, '#1f5a3a'], [0, 4.2 + h, 0, 2, 3, 2, '#2a6e48'], [0, 7.2 + h, 0, 1.5, 2.6, 1.5, '#1f5a3a'], [0, 9.8 + h, 0, .9, 1.6, .9, '#2a6e48']],
    olive: () => [[0, 0, 0, 1.5, 3.6, 1.5, '#6b5a44'], [.7, 2.6, .2, 1, 1.8, 1, '#5a4a38'], [-.6, 3, -.3, .9, 1.4, .9, '#5a4a38'], [0, 4, 0, 5.6, 2.6, 5.2, '#6f8f5e'], [0, 4.6, 0, 6.6, 1.4, 4, '#6f8f5e'], [.4, 6.6, -.2, 4, 1.5, 3.6, '#8fae7a'], [-2.3, 4.4, 1.8, 2.2, 1.6, 2, '#5f7f50'], [2, 6, 1.4, 1.6, 1.2, 1.6, '#a9c592'],
      [1.4, 4.6, 2.62, .5, .5, .1, '#2f3324'], [-1, 5.2, 2.62, .5, .5, .1, '#2f3324'], [2.82, 5, -.6, .1, .5, .5, '#2f3324']],
    // a small white house of the town, with its tiled roof and a blue door
    oikos: (k = 0) => [[0, 0, 0, 4.4, 3.2, 4, '#f4efe4'], [0, 3.2, 0, 4.8, .4, 4.4, '#c96a4a'], [0, 3.6, 0, 4.8, .4, 3, '#d47a56'], [0, 4, 0, 4.8, .35, 1.4, '#c96a4a'], [-.9, 0, 2.02, 1, 2, .06, k & 1 ? '#3b6fd9' : '#2f8fb0'], [1.1, 1.3, 2.02, .9, .9, .06, '#3a4a5a'], [2.22, 1.3, 0, .06, .9, .9, '#3a4a5a'], [0, 0, 0, 4.6, .3, 4.2, MB[2]]],
    amphora: (c = '#c96a3e') => [[0, 0, 0, 1, .4, 1, c], [0, .4, 0, 1.9, 2, 1.9, c], [0, 1.2, 0, 2, .45, 2, '#2a2019'], [0, 2.4, 0, 1.3, .6, 1.3, c], [0, 3, 0, .8, .8, .8, c], [0, 3.8, 0, 1.3, .3, 1.3, '#a8502c'], [.95, 2.5, 0, .3, 1.1, .3, '#a8502c'], [-.95, 2.5, 0, .3, 1.1, .3, '#a8502c']],
    statue: () => [[0, 0, 0, 3.2, 1.6, 3.2, MB[1]], [0, 1.6, 0, 2.6, .3, 2.6, MB[0]], [.6, 1.9, 0, .9, 3, .9, MB[0]], [-.6, 1.9, 0, .9, 3, .9, MB[0]], [0, 3.4, 0, 2.6, 1.6, 1.5, MB[1]], [0, 4.9, 0, 2.4, 3, 1.4, MB[0]], [0, 7.9, 0, 1.6, 1.6, 1.6, MB[0]],
      [0, 9.3, -.1, 1.8, .5, 1.9, C.gold], [0, 9.8, -.2, .5, 1, 1.9, C.gold], [1.7, 6, .2, .8, 1.9, .8, MB[0]], [2, 1.9, .5, .3, 9.4, .3, C.gold], [2, 11.3, .5, .5, 1, .5, C.gold], [-1.7, 5, .3, .8, 2.9, .8, MB[0]], [-1.8, 4.2, 1, .4, 2.6, 2.6, C.gold], [-1.8, 5.1, 1.26, .3, .8, .8, C.goldD]],
    brazier: () => [[.8, 0, .8, .35, 2.6, .35, '#7a5a2c'], [-.8, 0, .8, .35, 2.6, .35, '#7a5a2c'], [.8, 0, -.8, .35, 2.6, .35, '#7a5a2c'], [-.8, 0, -.8, .35, 2.6, .35, '#7a5a2c'], [0, 2.4, 0, 2.6, .7, 2.6, '#d19a4a'], [0, 3.1, 0, 2.9, .3, 2.9, '#a8742e']],
    trireme() {
      const W = C.wood, D = C.woodD, b = [[0, 0, 0, 3, 1.3, 11, W], [0, 1.3, 0, 3.4, .5, 11.4, D], [0, 1.3, 0, 2.4, .55, 10.4, C.woodL], [0, .1, 6.4, 1.6, 1, 2.2, W], [0, .2, 7.9, .8, .7, 1.6, '#d19a4a'], [0, 1.3, -5.6, 1, 2.6, 1, D], [0, 3.7, -5, 1, .9, 1.8, D], [0, 4.4, -4.2, .8, .7, .8, '#c0392b'],
        [1.52, .5, 4.4, .08, .7, 1.1, '#ffffff'], [-1.52, .5, 4.4, .08, .7, 1.1, '#ffffff'], [1.56, .65, 4.5, .06, .4, .5, '#1c1c22'], [-1.56, .65, 4.5, .06, .4, .5, '#1c1c22'],
        [0, 1.8, .4, .5, 7.4, .5, D], [0, 8, .4, 6.6, .3, .3, D], [0, 4.2, .62, 6, 3.8, .12, '#f1ece0'], [0, 5.6, .7, 6, .7, .06, '#c0392b'], [0, 4.5, .7, 6, .3, .06, '#3b6fd9']];
      for (let k = -2; k <= 2; k++) b.push([2.6, .5, k * 1.9, 2.2, .2, .3, C.woodL], [-2.6, .5, k * 1.9, 2.2, .2, .3, C.woodL], [1.72, 1.3, k * 1.9, .1, .9, .9, k & 1 ? '#c0392b' : '#d19a4a'], [-1.72, 1.3, k * 1.9, .1, .9, .9, k & 1 ? '#d19a4a' : '#c0392b']);
      return b;
    },
    // the wooden horse nobody should have let in
    horse: () => [[0, .5, 0, 4.2, .4, 8, C.woodD], [2.2, 0, 2.8, .5, 1.6, 1.6, '#3b2a18'], [-2.2, 0, 2.8, .5, 1.6, 1.6, '#3b2a18'], [2.2, 0, -2.8, .5, 1.6, 1.6, '#3b2a18'], [-2.2, 0, -2.8, .5, 1.6, 1.6, '#3b2a18'],
      [1.1, .9, 2.2, 1, 3.4, 1, C.woodD], [-1.1, .9, 2.2, 1, 3.4, 1, C.woodD], [1.1, .9, -2.2, 1, 3.4, 1, C.woodD], [-1.1, .9, -2.2, 1, 3.4, 1, C.woodD], [0, 4.3, 0, 3.4, 3.2, 6.6, C.wood], [0, 4.3, 0, 3.5, .4, 6.7, C.woodD], [0, 6.4, 0, 3.5, .3, 6.7, C.woodD],
      [0, 7, 2.6, 2.2, 3.4, 2.2, C.wood], [0, 9.6, 3.6, 1.9, 1.9, 3.4, C.woodL], [0, 9.6, 5.4, 1.5, 1.3, .6, C.wood], [.7, 11.5, 2.8, .5, 1, .5, C.woodD], [-.7, 11.5, 2.8, .5, 1, .5, C.woodD], [0, 7.4, 1.3, .7, 4, .9, '#3b2a18'],
      [.97, 10.5, 4.2, .1, .5, .5, '#1c1c22'], [-.97, 10.5, 4.2, .1, .5, .5, '#1c1c22'], [0, 5, -3.6, .7, 3.4, .7, '#3b2a18'], [1.76, 5, -.6, .1, 1.5, 1.8, C.woodD], [1.82, 5.6, .1, .1, .3, .3, C.gold]],
    stall: col => [[-2.2, 0, -1.2, .3, 4.6, .3, C.woodD], [2.2, 0, -1.2, .3, 4.6, .3, C.woodD], [-2.2, 0, 1.2, .3, 4, .3, C.woodD], [2.2, 0, 1.2, .3, 4, .3, C.woodD], [0, 4.4, 0, 5.4, .3, 3.4, col], [0, 4.1, 1.5, 5.4, .5, .3, '#f1ece0'],
      [0, 0, 0, 4.4, 1.6, 2, C.wood], [-1.3, 1.6, 0, 1.2, .7, 1.2, '#6f8f3a'], [.2, 1.6, .2, 1, .9, 1, '#c96a3e'], [1.5, 1.6, -.1, 1, .6, 1, '#7a2f6a']]
  };
  // The temple that stands in for the castle: steps, a ring of columns, the inner room and a pediment that looks west, where the enemies come from.
  function temple(cx, cz) {
    const x0 = cx + .2;
    S.push([cx, 0, cz, 4.9, .14, 4.6, MB[2]], [cx + .1, .14, cz, 4.5, .14, 4.3, MB[1]], [x0, .28, cz, 4.1, .14, 4, MB[0]]);
    const col = (x, z) => S.push([x, .42, z, .34, .08, .34, MB[1]], [x, .5, z, .24, 1.7, .24, MB[0]], [x, 2.2, z, .36, .1, .36, MB[1]]);
    for (let k = 0; k < 6; k++) { col(x0 - 1.8, cz - 1.75 + k * .7); col(x0 + 1.8, cz - 1.75 + k * .7); }
    for (let k = 1; k < 5; k++) { col(x0 - 1.8 + k * .72, cz - 1.75); col(x0 - 1.8 + k * .72, cz + 1.75); }
    S.push([cx + .5, .42, cz, 2.3, 1.88, 2.3, '#e9e2d0'], [cx - .67, .42, cz, .06, 1.36, .94, C.gold], [cx - .68, .42, cz, .06, 1.26, .74, '#3a2f2a']);
    GL.push([cx - .7, .46, cz, .04, 1.1, .56, '#ffd98a']);
    S.push([x0, 2.3, cz, 4, .26, 3.9, MB[0]], [x0, 2.36, cz, 4.04, .1, 3.94, '#3b6fd9']);
    for (let k = 0; k < 8; k++) S.push([x0 - 2.03, 2.36, cz - 1.75 + k * .5, .04, .1, .22, C.gold]);
    for (let k = 0; k < 5; k++) S.push([x0, 2.56 + k * .15, cz, 4.1, .15, 4 - k * .86, k & 1 ? '#c96a4a' : '#d47a56'], [x0 - 2.06, 2.56 + k * .15, cz, .05, .15, 3.7 - k * .86, '#3b6fd9']);
    S.push([x0 - 2.1, 2.72, cz, .05, .3, .5, C.gold], [x0 - 2.1, 2.8, cz, .06, .12, .9, C.gold], [x0 - 2.05, 3.31, cz, .14, .3, .2, C.gold], [x0 + 2.05, 3.31, cz, .14, .3, .2, C.gold]);
    for (const dz of [-1.95, 1.95]) S.push([x0 - 2, 2.56, cz + dz, .16, .26, .16, C.gold], [x0 + 2, 2.56, cz + dz, .16, .26, .16, C.gold]);
    for (const dz of [-1.75, 1.75]) { VOX.put(S, GRK.brazier(), cx - 2.1, .14, cz + dz, .1, 0); GL.push([cx - 2.1, .47, cz + dz, .18, .2, .18, '#ff8a2a'], [cx - 2.08, .62, cz + dz - .02, .1, .16, .1, '#ffd24a']); }
  }

  /* ----- Bolivia: La Paz on one side, Cochabamba on the other (voxel units, scaled when placed) ----- */
  const BOL = {
    // the bare brick houses that climb the hills of La Paz
    casa: (k = 0) => { const A = k & 1 ? '#b5533c' : '#a94a35', b = [[0, 0, 0, 4, 3.2, 4, A], [0, 3.2, 0, 4.3, .3, 4.3, k & 2 ? '#9aa0aa' : '#7fa0b8'], [0, 0, 2.02, 1, 1.9, .06, '#4a3426'], [-1.3, 1.4, 2.02, .9, .9, .06, '#bfe6ff'], [1.3, 1.4, 2.02, .9, .9, .06, '#bfe6ff']];
      if (k & 4) b.push([.5, 3.5, -.3, 3, 2.6, 3, A], [.5, 6.1, -.3, 3.3, .3, 3.3, '#9aa0aa'], [.5, 4.4, 1.22, 1, 1, .06, '#bfe6ff']); return b; },
    // a colourful Andean-style building with a little house on its roof
    cholet: (c1, c2) => [[0, 0, 0, 5, 3, 4.6, '#f4f4ee'], [-1.4, 0, 2.32, 1.4, 2.2, .06, '#2a2d36'], [1.2, .6, 2.32, 2, 1.6, .06, '#7fd0ff'], [0, 3, 0, 5.2, .4, 4.8, c2], [0, 3.4, 0, 5, 5.6, 4.6, c1],
      [-1.3, 4.2, 2.32, 1.5, 3.8, .06, '#5fb8e8'], [1.3, 4.2, 2.32, 1.5, 3.8, .06, '#5fb8e8'], [0, 4.2, 2.34, .6, 3.8, .08, c2], [-1.3, 5.8, 2.36, 1.7, .4, .06, c2], [1.3, 5.8, 2.36, 1.7, .4, .06, c2], [0, 8.2, 2.34, 4.4, .5, .08, c2], [0, 8.5, 2.38, 1.2, .9, .06, '#ffd23d'],
      [2.52, 4.4, 0, .06, 3.4, 1.6, '#5fb8e8'], [-2.52, 4.4, 0, .06, 3.4, 1.6, '#5fb8e8'], [0, 9, 0, 5.4, .5, 5, c2], [0, 9.5, -.4, 3, 2, 3, '#f4f4ee'], [0, 10.1, 1.12, .9, .9, .06, '#7fd0ff'], [0, 11.5, -.4, 3.6, .5, 3.6, c2], [0, 12, -.4, 2.2, .5, 2.2, c2]],
    edificio: (h, col, win = '#bfe6ff') => { const b = [[0, 0, 0, 4, h, 4, col], [0, h, 0, 4.3, .3, 4.3, '#55575f'], [1, h + .3, -.8, 1.2, .8, 1.2, '#8a8f9c']]; for (let y = 1.4; y < h - .8; y += 1.6) b.push([0, y, 2.02, 3.2, .8, .06, win], [2.02, y, 0, .06, .8, 3.2, win]); return b; },
    estacion: col => [[0, 0, 0, 5, 3.2, 4, '#e9ebef'], [0, 3.2, 0, 5.8, .5, 4.8, col], [0, 3.7, 0, 4.4, .4, 3.6, col], [0, .4, 2.02, 2.4, 2, .06, '#2a2d36'], [-1.9, 1.4, 2.02, .8, 1, .06, '#bfe6ff'], [1.9, 1.4, 2.02, .8, 1, .06, '#bfe6ff']],
    cristo: () => [[0, 0, 0, 3, 1.8, 3, '#d8d2c4'], [0, 1.8, 0, 2.2, .4, 2.2, '#c9c2b2'], [0, 2.2, 0, 2, 2.6, 1.6, '#ecece6'], [0, 4.8, 0, 1.7, 3.6, 1.4, '#f7f7f2'], [0, 7, 0, 8.6, .9, 1, '#f7f7f2'], [4.6, 6.8, 0, .7, .7, .8, '#ecece6'], [-4.6, 6.8, 0, .7, .7, .8, '#ecece6'],
      [3, 6.2, 0, 2.4, .9, 1, '#ecece6'], [-3, 6.2, 0, 2.4, .9, 1, '#ecece6'], [0, 8.4, 0, 1.3, 1.5, 1.3, '#f7f7f2'], [0, 8.2, -.2, 1.5, 1, 1.3, '#ecece6']],
    flag: cols => { const b = [[0, 0, 0, .8, .3, .8, '#8a8f9c'], [0, 0, 0, .3, 9.4, .3, '#c9ccd4'], [0, 9.4, 0, .5, .5, .5, C.gold]], h = 2.4 / cols.length; cols.forEach((c, k) => b.push([1.85, 9.2 - (k + 1) * h, 0, 3.4, h, .16, c])); return b; },
    llantas: () => [[0, 0, 0, 2, .7, 2, '#1c1c22'], [0, .5, 0, 1, .25, 1, '#3a3d46'], [.5, .7, .3, 2, .7, 2, '#22242b'], [.5, 1.2, .3, 1, .25, 1, '#3a3d46'], [-1.6, 0, 1.2, 1.2, .9, 1, '#8a8f9c'], [1.9, 0, -1.2, 1, .7, 1.1, '#767a88']],
    fuente: () => [[0, 0, 0, 4.2, .9, 4.2, '#c9c2b2'], [0, .9, 0, 3.6, .12, 3.6, '#6fc8f0'], [0, .9, 0, .8, 1.8, .8, '#b9b3a6'], [0, 2.7, 0, 1.9, .3, 1.9, '#c9c2b2'], [0, 3, 0, .5, .7, .5, '#6fc8f0']],
    // the zebras that help people cross the street in La Paz
    cebra: () => [[.4, 0, 0, .6, 1.6, .7, '#f4f4ee'], [-.4, 0, 0, .6, 1.6, .7, '#f4f4ee'], [.4, .6, 0, .64, .3, .74, '#1c1c22'], [-.4, .6, 0, .64, .3, .74, '#1c1c22'], [0, 1.6, 0, 1.7, 2.2, 1.1, '#f4f4ee'], [0, 2, 0, 1.74, .3, 1.14, '#1c1c22'], [0, 2.8, 0, 1.74, .3, 1.14, '#1c1c22'],
      [0, 3.8, 0, 1.6, 1.5, 1.4, '#f4f4ee'], [0, 3.9, .8, 1, .8, .5, '#1c1c22'], [.5, 5.3, 0, .4, .7, .3, '#f4f4ee'], [-.5, 5.3, 0, .4, .7, .3, '#f4f4ee'], [0, 5.3, -.35, .4, .5, .9, '#1c1c22'], [.5, 4.6, .72, .25, .25, .06, '#1c1c22'], [-.5, 4.6, .72, .25, .25, .06, '#1c1c22'],
      [1.15, 3.2, 0, .5, 1.7, .5, '#f4f4ee'], [-1.15, 1.9, 0, .5, 1.7, .5, '#f4f4ee'], [1.15, 4.3, 0, .52, .3, .52, '#1c1c22']],
    eucalipto: () => [[0, 0, 0, .8, 6.4, .8, '#b9b3a2'], [0, 5.2, 0, 2.8, 3, 2.8, '#5a8f6a'], [.3, 8, -.2, 2.1, 2.4, 2.1, '#6fa37a'], [-.9, 4.2, .6, 1.5, 1.4, 1.5, '#4f8260']],
    paja: () => [[0, 0, 0, .35, 1.3, .35, '#d9c070'], [.5, 0, .3, .35, 1, .35, '#c9b060'], [-.4, 0, -.2, .35, 1.5, .35, '#e2cc80'], [.1, 0, -.5, .35, .9, .35, '#c9b060']],
    pato: (c = '#f4f4ee') => [[0, 0, 0, .9, .6, 1.4, c], [0, .5, .6, .6, .7, .6, c], [0, .7, 1, .35, .25, .4, '#e8a020'], [0, .2, -.8, .5, .5, .4, c]],
    flamenco: () => [[.2, 0, 0, .2, 2.2, .2, '#e2a6a0'], [-.2, 0, 0, .2, 2.2, .2, '#e2a6a0'], [0, 2.2, 0, 1.2, .9, 1.8, '#ff9fb8'], [0, 2.9, .9, .4, 1.8, .4, '#ff9fb8'], [0, 4.6, 1.1, .6, .6, .8, '#ffb3c6'], [0, 4.5, 1.6, .3, .4, .5, '#2a2d36']],
    puesto: (c1, c2) => [[0, 0, 0, 5, 2.4, 2.6, '#8a6a48'], [0, 1, 1.32, 5, .8, .06, c1], [-2.3, 2.4, -1, .3, 3, .3, C.woodD], [2.3, 2.4, -1, .3, 3, .3, C.woodD], [0, 5.2, -.2, 5.8, .35, 3.6, c1], [-1.9, 5.25, -.2, .9, .35, 3.62, c2], [0, 5.25, -.2, .9, .35, 3.62, c2], [1.9, 5.25, -.2, .9, .35, 3.62, c2],
      [-1.5, 2.4, .2, 1.2, .7, 1.2, '#e8a020'], [0, 2.4, .1, 1, .9, 1, '#c0392b'], [1.5, 2.4, .3, 1.2, .5, 1.2, '#5fd24a']],
    arco: col => [[0, 0, -4.4, 1.6, 9, 1.6, col], [0, 0, 4.4, 1.6, 9, 1.6, col], [0, 9, 0, 2, 2.4, 10.6, col], [0, 11.4, 0, 2.4, .5, 11, '#55575f'], [1.02, 9.5, 0, .06, 1.4, 8, '#ffd23d']]
  };
  // The bus terminal between the two cities: it stands in for the castle, with a door for each road.
  function terminal(cx, cz) {
    S.push([cx, 0, cz, 2.9, 1.5, 4.3, '#f1e3c2'], [cx, 0, cz, 2.96, .3, 4.36, '#c96a4a'], [cx, 1.5, cz, 3.1, .2, 4.5, '#8e2a20'], [cx, 1.7, cz, 2.6, .22, 4.5, '#c0392b'], [cx, 1.92, cz, 1.9, .2, 4.5, '#c0392b'], [cx, 2.12, cz, 1.1, .16, 4.5, '#d9483b']);
    for (const s of [-1, 1]) {
      S.push([cx + s * 1.46, 0, cz, .06, 1.05, 1.1, '#2a2d36'], [cx + s * 1.75, 1.1, cz, .6, .08, 1.5, '#ffd23d'], [cx + s * 1.98, 0, cz - .7, .06, 1.1, .06, '#c9ccd4'], [cx + s * 1.98, 0, cz + .7, .06, 1.1, .06, '#c9ccd4']);
      for (const dz of [-1.4, 1.4]) S.push([cx + s * 1.46, .6, cz + dz, .04, .5, .7, '#7fd0ff']);
      S.push([cx + s * 1.9, 0, cz + 1.75, .5, .28, .3, '#8a5a32'], [cx + s * 1.9, .28, cz + 1.75, .56, .05, .36, '#6b4423'], [cx + s * 1.86, .33, cz + 1.75, .3, .22, .2, s < 0 ? '#e0389a' : '#3b6fd9']);
    }
    for (let k = -1; k <= 1; k++) S.push([cx + k * .85, .55, cz + 2.16, .5, .6, .04, '#7fd0ff']);
    S.push([cx, 1.5, cz + 2.05, 1, .95, .3, '#f1e3c2'], [cx, 2.45, cz + 2.05, 1.16, .1, .4, '#8e2a20'], [cx, 1.72, cz + 2.21, .5, .5, .03, '#ffffff'], [cx, 1.95, cz + 2.23, .04, .2, .02, '#2a2d36'], [cx + .07, 1.95, cz + 2.23, .16, .04, .02, '#2a2d36']);
    S.push([cx, 2.28, cz, .06, 1.5, .06, '#c9ccd4'], [cx + .46, 3.5, cz, .84, .18, .04, '#d52b1e'], [cx + .46, 3.32, cz, .84, .18, .04, '#f9e300'], [cx + .46, 3.14, cz, .84, .18, .04, '#007934']);
  }

  /* ----- The paintball fields. Each one is the west half of a 114x75 grid, one character per tile (the east half is the mirror):
     ' ' nothing   . ground   , ; other grounds   = road   ~ water   H a bridge   ^ the edge (tall)   v the edge (low)
     # wall   D door   W window   _ the floor inside   A base   F its flag   P a power-up   B bunker   S its slit
     C a big block   X a landmark   c h b r T n small things   t d furniture   g bags of the side   f fence   % somewhere to hide
     Windows, slits, fences and some furniture are low: nobody walks through them, but the paint flies over.
     r: the rows.  h: the buildings one can walk into, [x0, z0, x1, z1, look].
     The rows come from dev/pbgen.js, which also checks that every tile can be reached (node dev/pbgen.js -w puts them here). ----- */
  const PBM = {/*PBM<*/
    campo: { h: [[28,3,37,9,0],[3,16,11,24,1],[4,63,13,70,2],[27,64,35,70,0],[48,53,56,68,1]], r: [
      '^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^',
      '^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^',
      '^^........................................~~~~~~~~~~~~~~~',
      '^^.....%%................n..##W#W##W##....~~~~~~~~~~~~~~~',
      '^^..%%%%%%%r....T...........#__h___c_#....~~~~~~~~~~~~~~~',
      '^^.%%%%%%%%%............c...#________#..r.~~~~~~~~~~~~~~~',
      '^^.%%%%%%%%%..n..gg...gg....D____P___W....~~~~~~~~~~~~~~~',
      '^^.%%%%%%%%%.....gAAAAAg....#_c______#.h..~~~~~~~~~~~~~~~',
      '^^..%%%%%%%.......AAAAA.....#________#....~~~~~~~~~~~~~~~',
      '^^...%%%..........AAFAA...g.##W#D##W##.T%%~~~~~~~~~~~~~~~',
      '^^...........b....AAAAA...g............%%%~~~~~~~~~~~~~~~',
      '^^...............gAAAAAg...............%%%~~~~~~~~~~~~~~~',
      '^^.T.T.....hh....gg...gg.n.....CC......%%%~~~~~~~~~~~~~~~',
      '^^........................CC...CC......%%%~~~~~~~~~~~~~~~',
      '^^..............t...==....CC........CC.%%%~~~~~~~~~~~~~~~',
      '^^...........n......==.......c....c.CC.%%.~~~~~~~~~~~~~~~',
      '^^.##W#W#W##........==..t.................~~~~~~~~~~~~~~~',
      '^^.#_______#........==.................t..~~~~~~~~~~~~~~~',
      '^^.W_hh__c_W.r......==......CC....CC......~~~~~~~~~~~~~~~',
      '^^.#_______#........==......CC....CC......~~~~~~~~~~~~~~~',
      '^^.W_______D....T...==.BB.......P.........~~~~~~~~~~~~~~~',
      '^^.#___P___#........==..S.c......b....CC..~~~~~~~~~~~~~~~',
      '^^.W_b_____W........==.BB.............CC..~~~~~~.........',
      '^^.#_______#..T...c.==....h....CC.........~~~~~~.T.......',
      '^^.##W#D#W##........==.......b.CC...c.....~~~~~~....P..c.',
      '^^..................==..............B.B...~~~~~~.........',
      '^^.............BB...==T.......T.....BSBh..~~~~~~..c......',
      '^^..............S..r==............n......g~~~~~~.n.......',
      '^^..T..T..T..T.BB...======================HHHHHH....r...X',
      '^^.................h======================HHHHHH........X',
      '^^..................==............n......g~~~~~~.n.......',
      '^^..T..T..T..T......==..T............BSh..~~~~~~.....c...',
      '^^..................==...............B.B..~~~~~~.........',
      '^^......c...........==....ffff.fffff......~~~~~~..P......',
      '^^..T..T..T..T.%....==n...f........f......~~~~~~...h..Tn.',
      '^^............%%%...==....f..h.....f...%%.~~~~~~.........',
      '^^...P.......%%%%%..==.............f..P%%%~~~~~~~~~~~~~~H',
      '^^..T..T..T..T%T%%..==.b..f...P...hf...%%%~~~~~~~~~~~~~~H',
      '^^.........c.%%%%%..==....f........f..c%%%~~~~~~~~~~~~~~H',
      '^^............%T%..T==....f........f...%%%~~~~~~~~~~~~~~H',
      '^^..T..T..T..T%%....==....ffffff.fff...%%%~~~~~~~~~~~~~~H',
      '^^..................==.................%%%~~~~~~~~~~~~~~H',
      '^^............T.....==T................%%%~~~~~~~~~~~~~~H',
      '^^.....h............==..................%%~~~~~~~~~~~~~~H',
      '^^.t..================...fff.fff.fff.f....~~~~~~~~~~~~~~H',
      '^^....================c...................~~~~~~~~~~~~~~H',
      '^^..............n...==....................~~~~~~~~~~~~~~H',
      '^^..h.XX...c.T......==...f.fff.fff.fff....~~~~~~~~~~~~~~H',
      '^^....XX............==....................~~~~~~~~~~~~~~H',
      '^^.......h.....fff.fff...............%...................',
      '^^...........r......==...fff.fff.fff%f%%.....%.t......n..',
      '^^......h...........==............%%%%%%...%%T%%.........',
      '^^................c.==.............T%%.....%%%%%.....n...',
      '^^......T...BB......==..c....................%..##W#D#W##',
      '^^..T........S......==.....b..B.B.....hh.hh.....#________',
      '^^.....%%%%.BB...P..==.%%%....BSB.c.............#_hh___P_',
      '^^...T%%%%%.........==%%%%%.........t...........W________',
      '^^...%%%%%%%.......c==.%%%.............hh...b...#______c_',
      '^^...%%%%T%%........==...............T..........#____h___',
      '^^....%%%%%.b.......==..........................#________',
      '^^..............t...============================D========',
      '^^..........T.......============================D========',
      '^^........................n.........T...........#________',
      '^^..##W#D##W##..................................#________',
      '^^..#________#..ff.ff.r.BB.##W#D#W##............#_____c__',
      '^^..W______h_W.....%%...S..#_______#.......BSB..W________',
      '^^..W___P____D...%%%%%%%BB.#_____c_#.f.....B.B..#_hh____b',
      '^^..#________#..%%%%%%%%%%.D___P___W.f..........#________',
      '^^..W_c______W..%%%%%%%%%..#_______#....h....r..##W#D#W##',
      '^^..#________#..%%%T%%%%%%.#_______#.f...%%%%%...........',
      '^^..##W#W##W##..%%%%%%%%%..##W#W#W##.f..%%%%%%%..........',
      '^^.P.................%r.................%%%%%%P%.........',
      '^^.......................................%%%%%...........',
      'vvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvv',
      '                                                         '
    ] },
    wallst: { h: [[20,3,28,10,1],[12,17,22,25,0],[20,40,29,47,2]], r: [
      '^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^',
      '^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^',
      '^^............................................XXXXXXXXXXX',
      '^^CCCC..==..CCCCCC..##W#W#W##...==..CCCCCCC...XXXXXXXXXXX',
      '^^CCCC..==..CCCCCC..#_______#...==..CCCCCCC...XXXXXXXXXXX',
      '^^CCCC..==..CCCCCC..W_c_____W...==..CCCCCCC.r.XXXXXXXXXXX',
      '^^CCCC..==..CCCCCC..W___P___WB.B==..CCCCCCC..............',
      '^^CCCC..==..CCCCCC..#_______#BSB==..CCCCCCC..T...........',
      '^^CCCC..==..CCCCCC..W_____h_W...==..CCCCCCC......f.f.f...',
      '^^......==..CCCCCC..#_______#...==r.CCCCCCC..........T..c',
      '^^......==..........##W#D#W##...==.......................',
      '^^......==T.......T...........T.==.........T.............',
      '^^......==....tt................==h......................',
      '^^=================f=======================f=============',
      '^^=================f========================f============',
      '^^.....T==.b............tt....b.==....tt........b........',
      '^^......==......................==.........h,,,,,,,,r,,,,',
      '^^CCCC..==..##W##W##W##..CCCCCC.==..CCCCC...,,,r,,,,,,,,,',
      '^^CCCC.t==..#_________#..CCCCCC.==..CCCCC.c.,f,,,,,,,,,,,',
      '^^CCCC.t==..W_c_______W..CCCCCC.==..CCCCC...,,,,,,,,,,,XX',
      '^^CCCC..==r.#_________#..CCCCCCt==..CCCCC...r,,,,,,,,,,XX',
      '^^CCCC..==..W____P____D..CCCCCCt==..CCCCC...,,,,,,,,,,,,,',
      '^^CCCC..==..#_________#..CCCCCC.==..CCCCC...,f,,,,P,,,,,,',
      '^^......==..W__tt___c_W..CCCCCC.==..........,f,,,,,,,,,,,',
      '^^....ff==..#_________#.........==..........,,,r,,,,,,,,,',
      '^^......==..##W##D##W##......r..==.T........,,,,,,,,r,,,,',
      '^^CCCC..==.............T........ff.......................',
      '^^CCCC..==.;;;;;;;;;;;ff;ff;;;;.==.......f~~~~~~~~~~~~~~~',
      '^^CCCC..==t;T;;;;;T;;;;;T;;;;T;.==..B.B..f~~~~~~~~~~~~~~~',
      '^^CCCC..==t;%%%%%;;;;;;;;;;%%;;.==..BSB..f~~~~~~~~~~~~~~~',
      '^^CCCC..==.;%%%%%;;;XX;;;%%%%%;.==t....T.f~~~~~~~~~~~~~~~',
      '^^CCCC..==.;%%%%%;;;XX;;;%%%%%;.==t......f~~~~~~~~~~~~~~~',
      '^^.....r==.;%%%%%;;;;;;;;%%%%;;.==....h..f~~~~~~~~~~~~~~~',
      '^^......==.T;;;;;T;;;;P;T;;%%;;.==........~~~~~~~~~~~~~~~',
      '^^.r...T==.;;;;ff;ff;;;;;;;;;;;.==.b.....f~~~~~~~~~~~~~~~',
      '^^......==................tt.b..==......rf~~~~~~~~~~~~~~~',
      '^^==================f====================f~~~~~~~~~~~~~~~',
      '^^===================f===================f~~~~~~~~~~~~~~~',
      '^^....h.==....tt...T..........T.==.......f~~~~~~~~~~~~~~~',
      '^^......==......................==..CCCC.f~~~~~~~~~~~~~~~',
      '^^CCCC..==..CCCCCC..##W#W##W##..==..CCCC.f~~~~~~~~~~~~~~~',
      '^^CCCC..==..CCCCCC..#________#..==..CCCC.f~~~~~~~~~~~~~~~',
      '^^CCCC.t==..CCCCCC..W_tt_____W..==..CCCC.f~~~~~~~~~~~~~~~',
      '^^CCCC.t==..CCCCCC..D____P___W..==..CCCC.f~~~~~~~HHHHHHHH',
      '^^CCCC..==..CCCCCC..#________#.t==.......f~~~~~~~HHcHHHHH',
      '^^CCCC..==..CCCCCC..W______c_W.t==....n.g.~~~~~~~HHHHHHPH',
      '^^......==..CCCCCC..#________#..==........HHHHHHHHHHHHHHH',
      '^^......ff.b........##W#D##W##..==.....T..HHHHHHHHHHHcHHH',
      '^^......==......................ff........HHHHHHHHHHHHHHH',
      '^^CCCC..==...............h......==....n.g.~~~~~~~HHHHHHHH',
      '^^CCCC..==t.tt......b.tt.....b..==.......f~~~~~~~HcHHHcHH',
      '^^CCCC..==t.....................==..tt...f~~~~~~~HHHHHHHH',
      '^^CCCC..==.......tt........tt...==t.....rf~~~~~~~~~~~~~~~',
      '^^CCCC..==.....h................==t......f~~~~~~~~~~~~~~~',
      '^^......==..ff.ff.ff............==.....h.f~~~~~~~~~~~~~~~',
      '^^.....T==................tt..b.==.c.b...f~~~~~~~~~~~~~~~',
      '^^......==========================.......f~~~~~~~~~~~~~~~',
      '^^......==========================....T..f~~~~~~~~~~~~~~~',
      '^^......==..T.....tt..........T.==.T.....f~~~~~~~~~~~~~~~',
      '^^......==....,,,,,,,,,T,,,,,...==.......f~~~~~~~~~~~~~~~',
      '^^CCCC..==....,r,,,,,,,,,,,r,...==..CCCC..~~~~~~~~~~~~~~~',
      '^^CCCC..==.f..,,,,gg,,,gg,,,,T..==..CCCC.f~~~~~~~~~~~~~~~',
      '^^CCCC.t==.f..,,r,gAAAAAg,,,,..t==..CCCC.f~~~~~~~~~~~~~~~',
      '^^CCCC.t==....,,,,,AAAAA,,,,,..t==..CCCC.f~~~~~~~~~~~~~~~',
      '^^CCCC..==....,,,,,AAFAA,r,,,...==..CCCC.f~~~~~~~~~~~~~~~',
      '^^......==....,,,,,AAAAA,,,,,...==..CCCC.f~~~~~~~~~~~~~~~',
      '^^..c...ff.P..,,,,gAAAAAg,,,,.f.==.......f~~~~~~~~~~~~~~~',
      '^^......==....,,r,gg,,,gg,,,,.f.==.....T.f~~~~~~~~~~~~~~~',
      '^^CCCC..==....,,,,,,,,,,,,,,,...==.......f~~~~~~~~~~~~~~~',
      '^^CCCC..==....,r,,,,,,,,,,,r,...==....P..f~~~~~~~~~~~~~~~',
      '^^CCCC..==....,,,,,,,,,,,,,,,c..==.......f~~~~~~~~~~~~~~~',
      '^^CCCC..==.......ff.ff..........==.......f~~~~~~~~~~~~~~~',
      '^^........................................~~~~~~~~~~~~~~~',
      'vvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvv~~~~~~~~~~~~~~~',
      '                                          ~~~~~~~~~~~~~~~'
    ] },
    oficina: { h: [[31,2,40,9,0],[2,12,11,19,0],[2,22,11,29,0],[3,50,12,58,0],[46,64,56,71,0]], r: [
      '^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^               ',
      '^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^               ',
      '^^.............................##W#W##W##.               ',
      '^^.h.h.C.h....==...............#r______r#.               ',
      '^^............==...gg...gg.....W__dd____W.               ',
      '^^.c...c...P..==...gAAAAAg.....D________W.               ',
      '^^............==.n..AAAAA..b...#_____P__#.               ',
      '^^.C.h...C....==....AAFAA......W________W.               ',
      '^^.........n..==....AAAAA......#______c_#.               ',
      '^^.h...c.h....==...gAAAAAg.....##W#D##W##.               ',
      '^^............==...gg...gg..r.............               ',
      '^^............==..........................               ',
      '^^##W#W##W##..==..........................               ',
      '^^#________#..===========================.               ',
      '^^W________W..==..........................               ',
      '^^W__ttt___D..==..fff.fff.fCf.fff.fff.fff.               ',
      '^^#________#..==..fd..fd..fd..fd..fd..fd..               ',
      '^^W______r_W..==..f...f...f...f...f...f...               ',
      '^^#________#..==..........................               ',
      '^^##W#D##W##..==b.fCf.fff.fff.fff.fff.fCf.               ',
      '^^............==..fd..fd..fd..fd..fd..fd..               ',
      '^^............==..f...f...f..Pf...f...f...               ',
      '^^##W#D##W##.n==..........................               ',
      '^^#________#..==..fff.fff.fff.fCf.fff.fff.               ',
      '^^W________W..==..fd..fd..fd..fd..fd..fd..               ',
      '^^W__ttt___D..==..f...f...f...f...f...f...        .......',
      '^^#________#..==..................n.c.....        .n...r.',
      '^^W_P______W..==.........................g        ...P...',
      '^^#________#.b============================HHHHHHHH.......',
      '^^##W#W##W##..============================HHHHHHHH.......',
      '^^............==................b........g        ......t',
      '^^............==..................n....b..        .r..n..',
      '^^CC.CC.CC.C..==.BBBSBBBBSBBBh.....tt..n..        .......',
      '^^..P.........==..........................               ',
      '^^CC.CC.CC.C..==.................C........               ',
      '^^............==..tt..tt..tt..tt...n..tt..               ',
      '^^CC.CC.CC.C..==................h.........               ',
      '^^........c...==.........P...........r....               ',
      '^^CC.CC.CC.C..==..tt..tt..tt..tt........r.               ',
      '^^............==..........................               ',
      '^^............==................h.........               ',
      '^^.C.C.C.C....==..tt..tt..tt..tt....t..c..               ',
      '^^............==....................t.....               ',
      '^^.C.c.C.h....==...b......................               ',
      '^^............==.r......b......r..C....t..               ',
      '^^.h.C.c.C....==.......................t..               ',
      '^^............==.....................n....               ',
      '^^.C.C.C.C....==..........................               ',
      '^^............==..........r.........r.....               ',
      '^^............==.....r...................................',
      '^^.##W#D##W##.==......%%%%%%%%%%.............r.........XX',
      '^^.#________#.==....%%%%%%%%%%T%%..r.....................',
      '^^.W_d_d_d__W.==...%%%T%%%%%%%%%%..............tt.b.tt...',
      '^^.#________#.==....%%%%%%%%%%%%%.T.....%%...............',
      '^^.W_d_d_d__D.==......%%%%T%%%%.......%%%%%.....n...n..P.',
      '^^.#________#.==.....................r%%T%%n.............',
      '^^.W______P_W.==......................%%%%%....tt.b.tt...',
      '^^.#________#.==.......n.........n.....%%%.............r.',
      '^^.##W#W##W##.==..r..c......r.........r......r...........',
      '^^............==.......................................c.',
      '^^............===========================================',
      '^^............===========================================',
      '^^.C.C........==..............................r..........',
      '^^..........r.==..........................C..............',
      '^^.h...C%%%...==.fff.fCf.fff.fff.fCf.fff.fCf..##W#D##W#W#',
      '^^...%%%%%%%..==.fd..fd..fd..fd..fd..fd..fd...#__________',
      '^^...%%%T%%%..==.f...f...f...f...f...f...f....#_P________',
      '^^...%%%%%%%..==..............................D__________',
      '^^...%%%%%%%..==.fdf.fdf.fdf.fdf.fdf.fdf.fdf..#__tttttttt',
      '^^.....%%%%...==............................h.W__________',
      '^^......c.....==..............................#r_________',
      '^^.P..........==...b...r......................###########',
      '^^.......................................................',
      'vvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvv',
      '                                                         '
    ] },
    olimpo: { h: [[3,27,10,34,0],[26,21,34,27,0],[31,63,38,69,0]], r: [
      '^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^',
      '^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^',
      '^^.......................................................',
      '^^..T.......T...........,,,,,,,,,,,,,,T,,,....r_r_r_r_r_r',
      '^^......T..........T..t.,h,h,h,h,h,,,,,,,,..T.___________',
      '^^..............T.......,,,,,,,,,,,,r,,,,,....r__________',
      '^^......................,,,c,,,c,,,,,,,,,,t..._________XX',
      '^^.T.......T.....T......,,,,,,,,,,,,,,c,,,....r________XX',
      '^^.....T.............T..,h,h,,,h,h,,,,,,,,....___________',
      '^^.............T.T......,,,,,,,,,,,,,,,r,,....r____P_____',
      '^^....................t.,,,c,P,c,,,,,,,,,,....___________',
      '^^...T.......T..........,,,,,,,,,,,,,,,,,,..T.r__________',
      '^^.......T.........T....,h,h,h,h,h,,r,,,,,....___________',
      '^^...............T....r.,,,,,,,,,,,,,,,,T,....r_r_r_r_r_r',
      '^^.T.c...r...................................,,b,,,,,b,,,',
      '^^..................c.................r.t.T..,,,,,,,,,,,,',
      '^^..............................T........................',
      '^^..P.....T.....b...=====================================',
      '^^...%%%T%%........t=====================================',
      '^^..%%%%%%%%%.......==.c..............................r..',
      '^^..%%%%%%%T%.......==...................................',
      '^^..%%%%%%%%%......T==....##W#W#W##...r..r..r..r..r..r...',
      '^^...%%%%%%%XX......==....#_______#......................',
      '^^......%%..XX..T...==....#_____P_#..r....T.....P.CC....c',
      '^^.fff.ffff.......r.==....D___c___W.........CC.....%%%%..',
      '^^...........t......==t.r.#_______#...............%%%%%%%',
      '^^..................==....#_______#................%%%%..',
      '^^.##WW#W##.....c...==....##W#D#W##.......               ',
      '^^.#______#.......T.==....................               ',
      '^^.W______W..T......==....................               ',
      '^^.W__P___D.........==.......fffffff......               ',
      '^^.#______#.........==.....ff.....f.f.....               ',
      '^^.W____c_W...c..r..==..r.f...fffff.......               ',
      '^^.#______#.........==...f...f.......T....               ',
      '^^.##WD#W##.........==...f..f...rr..%%%%..               ',
      '^^...............r..==..rf..f......%T%%%..               ',
      '^^.r.........BB.....==...f..f....P.%%%%%r.               ',
      '^^............S.....==...f..f......%%%%%..               ',
      '^^...XX......BB..r..==..rf..f...rr.%%%%...               ',
      '^^...XX..c..........==...f...f.......T....               ',
      '^^...XX....r%%%.....==....f...fffff.....C.               ',
      '^^.........%%%%T.r..==..r..ff.......f...C.               ',
      '^^..c......T%%%%....==.......fffffff......               ',
      '^^....T.....%%%.....==....................        b.c....',
      '^^...............r..==..r..........B.B....        ....P..',
      '^^.BBBBB.BBBBBB.....==.............BSBn..g        .......',
      '^^.B......B...B.....==....r...BB..........HHHHHHHH.t....X',
      '^^.B.BBB..B.B.B..r..==..r.....S...........HHHHHHHH......X',
      '^^...B.....PB.......==........BB......n..g        .......',
      '^^.B.B.BBBB.B.B.....==..............BSB...        ...c...',
      '^^.B...B......B..r..==..r.......%%%%B.B...        b......',
      '^^.BBB.B.BBBB.B.....==........c.%%%%%.....               ',
      '^^.B......B.........==..........%%%%%...C.               ',
      '^^.B.BBBB.B.BBB..r..==..r.c..r..%%%%....C.               ',
      '^^.B..........B.....==....................               ',
      '^^.BBBBB.BBBBBB.....==............r.r.....               ',
      '^^...............r..==..r.c...t..r...r....               ',
      '^^..................==.............b.P....               ',
      '^^.ff.ffff..........==...........r...r....               ',
      '^^..................==............r.r..t..               ',
      '^^........BB..C.........f.ff..............               ',
      '^^.........S..C...gg...gg......T..........               ',
      '^^...t....BB......gAAAAAg...C.............               ',
      '^^...........c.....AAAAA....C..##WD#W##...               ',
      '^^..XX.............AAFAA.......#______#...               ',
      '^^..XX.............AAAAA.......#______#...               ',
      '^^......%%..t...b.gAAAAAg......D___c__W...               ',
      '^^....%T%%%%......gg...gg......#______#...               ',
      '^^...%%%%%%%...CC............c.#______#...               ',
      '^^...%%%%%%%.........t....CC...##WW#W##.T.               ',
      '^^...t%%%T%.................%%%%......P...               ',
      '^^.P...%%............c....T%%%%%%.........               ',
      '^^.........................%%%%%..........               ',
      'vvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvv               ',
      '                                                         '
    ] }
  /*>PBM*/};
  const PW = 114, PH = 75, PHW = PW / 2, PM = PW - 1, TC = ['#4f8dff', '#ff5fa2'], TD = ['#2f6fd9', '#d9418a'], N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  // The two colours of a field: the game sets them before the field is laid (two sides, or the two of them against the machine).
  G.paintCols = (a, b) => { if (TC[0] === a && TC[1] === b) return false; TC[0] = a; TC[1] = b; TD[0] = VOX.mixC(a, '#000000', .22); TD[1] = VOX.mixC(b, '#000000', .22); return true; };
  const PB_TAXI = [[0, .6, 0, 3.4, 1.6, 7, '#f5c518'], [0, 2.2, -.3, 3, 1.4, 3.6, '#f5c518'], [0, 2.3, -.3, 3.1, 1, 3, '#2b3a55'], [1.7, 0, 2.2, .6, 1.2, 1.4, '#111111'], [-1.7, 0, 2.2, .6, 1.2, 1.4, '#111111'], [1.7, 0, -2.2, .6, 1.2, 1.4, '#111111'], [-1.7, 0, -2.2, .6, 1.2, 1.4, '#111111'], [0, 3.6, -.3, 1, .3, .6, '#ffffff'], [1, 1.3, 3.52, .7, .5, .1, '#fff6c0'], [-1, 1.3, 3.52, .7, .5, .1, '#fff6c0'], [1, 1.3, -3.52, .7, .5, .1, '#e0433a'], [-1, 1.3, -3.52, .7, .5, .1, '#e0433a']];
  const pbTuft = (x, z, cols, h0, h1, n = 4) => { for (let k = 0; k < n; k++) S.push([x + .18 + R() * .64, 0, z + .18 + R() * .64, .3, h0 + R() * (h1 - h0), .3, cols[k % cols.length]]); };
  const pbNoise = (b, x, z, k = 22) => { const n = (noise(x * .5 + 9, z * .5 + 3) - .5) * k; return `rgb(${Math.round(b[0] + n)},${Math.round(b[1] + n)},${Math.round(b[2] + n * .5)})`; };
  // a wooden walk over the water, with a rail wherever the water is
  function pbPlanks(x, z, at, c0, c1, rail) {
    for (let k = 0; k < 4; k++) S.push([x + .125 + k * .25, -.14, z + .5, .23, .14, 1, k & 1 ? c0 : c1]);
    for (const [dx, dz] of N4) if (at(x + dx, z + dz) === '~') { S.push([x + .5 + dx * .46, .3, z + .5 + dz * .46, dx ? .07 : 1, .07, dz ? .07 : 1, rail]); for (const e of [-.44, .44]) S.push([x + .5 + (dx ? dx * .46 : e), -.2, z + .5 + (dz ? dz * .46 : e), .1, .52, .1, rail]); }
  }
  // a building with lit windows on the side that looks at the camera (and on one flank, when asked)
  function pbTower(cx, cz, w, d, h, col, side) {
    S.push([cx, 0, cz, w, h, d, col], [cx, h, cz, w + .1, .1, d + .1, '#4a4f5c']);
    const fl = Math.floor((h - .2) / .5), nx = Math.max(1, Math.round(w / .6)), nz = Math.max(1, Math.round(d / .6));
    for (let f = 0; f < fl; f++) {
      const y = .2 + f * .5;
      for (let k = 0; k < nx; k++) { const lit = hash(cx * 7 + k, cz * 5 + f) > .45; (lit ? GL : S).push([cx - w / 2 + (k + .5) * w / nx, y, cz + d / 2 + .012, w / nx * .58, .3, .03, lit ? (hash(k, f + cx) > .5 ? '#ffe9a8' : '#ffd27a') : '#22304a']); }
      if (side) for (let k = 0; k < nz; k++) { const lit = hash(cx * 3 + k, cz * 9 + f) > .45; (lit ? GL : S).push([cx + side * (w / 2 + .012), y, cz - d / 2 + (k + .5) * d / nz, .03, .3, d / nz * .58, lit ? '#ffe9a8' : '#22304a']); }
    }
  }
  // a low wall that follows its neighbours
  function pbLow(x, z, at, set, h, th, col, cap) {
    const ew = set.includes(at(x - 1, z)) || set.includes(at(x + 1, z)), ns = set.includes(at(x, z - 1)) || set.includes(at(x, z + 1)), cx = x + .5, cz = z + .5;
    if (ew || !ns) S.push([cx, 0, cz, 1, h, th, col], [cx, h, cz, 1, .05, th + .04, cap]);
    if (ns) S.push([cx, 0, cz, th, h, 1, col], [cx, h, cz, th + .04, .05, 1, cap]);
  }

  /* what each field looks like: the ground under every character and the thing that stands on it */
  const PBS = {
    campo: {
      path: ['#e9dfc6', '#f1e8d2'], mini: { wall: '#f1ead9', low: '#b79a72' },
      ground: (c, x, z, a) => c === '_' ? (a ? '#b08a5a' : '#a67f50') : c === '#' || c === 'D' || c === 'W' ? '#8a6a48' : pbNoise(c === '%' ? (a ? [70, 160, 70] : [64, 152, 66]) : c === '^' || c === 'v' ? (a ? [86, 180, 74] : [80, 172, 70]) : a ? [104, 204, 84] : [94, 194, 76], x, z),
      // the cream house, the red barns and the blue house of the village
      walls: [{ b: '#f1e6cf', t: '#c96a4a', h: 1.15 }, { b: '#b5533c', t: '#f4efe4', h: 1.3 }, { b: '#cfe3ee', t: '#3b6fd9', h: 1.15 }],
      bunk: ['#9aa0aa', '#7d828c'],
      rim(x, z) { const r = R(); if (r < .62) VOX.put(S, r < .3 ? M.pine((R() * 2) | 0) : M.tree(R() < .5 ? C.leaf : C.leafD, C.leafL, (R() * 2) | 0), x + .5, 0, z + .5, .13 + R() * .04, (R() * 4) | 0); else if (r < .8) VOX.put(S, M.rock(), x + .5, 0, z + .5, .17, (R() * 4) | 0); else pbTuft(x, z, ['#3f9a4a', '#2f8a45'], .3, .6); },
      rimLow(x, z) { S.push([x + .5, 0, z + .5, .08, .42, .08, C.woodD], [x + .5, .3, z + .5, 1, .06, .05, x % 2 ? TC[0] : TC[1]]); },
      c: (x, z) => AR.crate(x, z), h: (x, z) => AR.hay(x, z), b: (x, z) => AR.barrel(x, z), r: (x, z) => AR.rock(x, z), n: (x, z) => AR.bag(x, z, '#ffc83d'),
      T: (x, z) => VOX.put(S, R() < .5 ? M.pine((R() * 2) | 0) : M.tree(R() < .5 ? C.leaf : C.leafD, C.leafL, (R() * 2) | 0), x + .5, 0, z + .5, .12 + R() * .02, (R() * 4) | 0),
      t(x, z) { const cx = x + .5, cz = z + .5; S.push([cx, 0, cz, .8, .28, .8, '#1c1c22'], [cx, .28, cz, .72, .26, .72, '#2a2b33'], [cx, .54, cz, .8, .28, .8, '#1c1c22'], [cx, .82, cz, .4, .03, .4, '#3a3d46']); },
      C(x, z, w, h) { const k = ['#d9483b', '#2f8fb0', '#e8a020', '#3f9a4a'][(hash(x < PHW ? x : PM - x - w + 1, z) * 4) | 0], d = VOX.mixC(k, '#000000', .3), cx = x + w / 2, cz = z + h / 2; S.push([cx, 0, cz, w, 1.25, h, k], [cx, .12, cz, w + .03, .08, h + .03, d], [cx, 1.05, cz, w + .03, .08, h + .03, d], [cx, 1.25, cz, w - .06, .04, h - .06, VOX.mixC(k, '#ffffff', .3)]); },
      // the windmill, and the paint tank on the island, half of each colour
      X(x, z, w, h) {
        const cx = x + w / 2, cz = z + h / 2;
        if (cx !== PHW) { S.push([cx, 0, cz, 1.7, .5, 1.7, '#cfc6b0'], [cx, .5, cz, 1.4, 1.5, 1.4, '#f1e6cf'], [cx, 2, cz, 1.1, 1, 1.1, '#f1e6cf'], [cx, 3, cz, 1.3, .45, 1.3, '#b5533c'], [cx, 3.45, cz, .7, .3, .7, '#8e2a20'], [cx, 0, cz + .72, .5, .9, .04, '#6b4423'], [cx, 1.2, cz + .72, .3, .3, .04, '#7fd0ff'], [cx, 2.3, cz + .62, .26, .26, .3, '#6b4423']); return; }
        S.push([cx, 0, cz, 1.92, .3, 1.92, '#8a8f9c'], [cx, .3, cz, 1.72, 1.5, 1.72, '#e9ebef'], [cx, 1.8, cz, 1.92, .16, 1.92, '#8a8f9c'], [cx - .44, 1.96, cz, .8, .12, 1.5, TC[0]], [cx + .44, 1.96, cz, .8, .12, 1.5, TC[1]], [cx - .87, 1.2, cz - .4, .04, .6, .3, TC[0]], [cx + .87, 1.3, cz + .4, .04, .5, .3, TC[1]], [cx - .4, 1, cz + .87, .3, .8, .04, TC[0]], [cx + .4, 1.1, cz - .87, .3, .7, .04, TC[1]], [cx, .3, cz + .87, .5, .5, .04, '#ffc83d']);
      },
      f(x, z, at) { const cx = x + .5, cz = z + .5; S.push([cx, 0, cz, .14, .72, .14, C.woodD]); for (const [dx, dz] of N4) if (at(x + dx, z + dz) === 'f') for (const y of [.26, .5]) S.push([cx + dx * .25, y, cz + dz * .25, dx ? .5 : .07, .08, dz ? .5 : .07, C.wood]); },
      hide: (x, z) => pbTuft(x, z, ['#3f9a4a', '#2f8a45'], .4, .72),
      bridge: (x, z, at) => pbPlanks(x, z, at, C.wood, C.woodL, C.woodD),
      deco(c, x, z) { if (c === '.' && R() < .045) VOX.put(S, M.flower(FL[(R() * 5) | 0]), x + .2 + R() * .6, 0, z + .2 + R() * .6, .055, 0); },
      // the sails of the windmills turn
      extras(grp, anim) {
        const bl = []; PBM.campo.r.forEach((r, z) => { const x = r.indexOf('XX'); if (x < 0 || r[x + 2] === 'X' || PBM.campo.r[z - 1][x] === 'X') return; for (const cx of [x + 1, PW - x - 1]) { const m = VOX.mesh([[0, -2.5, 0, .34, 5, .1, '#f4efe4'], [0, -.17, 0, 5, .34, .1, '#f4efe4'], [0, -.3, .06, .6, .6, .16, '#8a5a32']], .5); m.position.set(cx, 2.43, z + 1.82); grp.add(m); bl.push(m); } });
        anim.push(t => { for (const m of bl) m.rotation.z = t * .7; });
      }
    },

    wallst: {
      path: ['#383b43', '#3d4048'], bed: '#33455a', dirt: ['#6a625c', '#726a63'], flat: 1, mini: { wall: '#e2a868', low: '#8d93a3' },
      ground: (c, x, z, a) => c === ';' || c === '%' ? pbNoise(c === '%' ? (a ? [70, 150, 72] : [64, 142, 68]) : a ? [96, 186, 78] : [86, 176, 70], x, z) : c === ',' ? (a ? '#d8d2c2' : '#cfc8b8') : c === '_' ? (a ? '#c9b79a' : '#bfad90') : c === '#' || c === 'D' || c === 'W' ? '#8a8f9c' : c === '^' ? '#6a6e78' : a ? '#b9bcc4' : '#aeb1ba',
      // the bank is of stone, the shops of brick
      walls: [{ b: '#d9d2c0', t: '#8a8f9c', h: 1.3 }, { b: '#a8574a', t: '#f4efe4', h: 1.25 }, { b: '#c0825a', t: '#1f6f4a', h: 1.25 }],
      bunk: ['#b5b8c0', '#ff8a3d'],
      rim(x, z) {
        if (z < 2) { if (!(x & 1) && !z) pbTower(x + 1, 1, 1.86, 1.86, 2.6 + hash(x, 3) * 3.4, ['#3a4a6b', '#4a5d82', '#2f3d5c', '#55657f', '#6b7a99', '#405878'][(hash(x + 2, 1) * 6) | 0], 0); }
        else if (!(z & 1) && (x === 0 || x === PW - 2)) pbTower(x + 1, z + 1, 1.86, 1.86, 1.5 + hash(x, z) * 1.5, ['#a8574a', '#c0825a', '#8a6a5a', '#d9c7a8', '#7d6f8a', '#4a5d82'][(hash(x + 5, z) * 6) | 0], x ? -1 : 1);
      },
      rimLow(x, z) { S.push([x + .5, 0, z + .3, 1, .4, .3, '#9aa0aa'], [x + .5, .4, z + .3, 1, .06, .36, '#c9ccd4']); },
      c: (x, z) => AR.crate(x, z), n: (x, z) => AR.bag(x, z, '#ff8a3d'),
      // a hot-dog cart or a newspaper stand
      h(x, z) {
        const cx = x + .5, cz = z + .5;
        if (hash(x, z) < .5) S.push([cx, 0, cz, .78, .1, .5, '#2a2d36'], [cx, .1, cz, .8, .5, .56, '#e9ebef'], [cx, .6, cz, .84, .06, .6, '#c0392b'], [cx + .3, .66, cz, .05, .7, .05, '#8a8f9c'], [cx - .24, 1.3, cz, .5, .07, 1, '#ffc83d'], [cx + .24, 1.3, cz, .5, .07, 1, '#e0433a'], [cx, .3, cz + .285, .5, .2, .02, '#ffc83d']);
        else { S.push([cx, 0, cz, .9, 1, .8, '#1f6f4a'], [cx, 1, cz, 1, .08, .95, '#17573a'], [cx, .4, cz + .41, .7, .44, .02, '#16181d']); for (let k = 0; k < 4; k++) S.push([cx - .27 + k * .18, .44, cz + .425, .14, .2, .02, ['#ffc83d', '#e0433a', '#4f8dff', '#f4f4ee'][k]]); }
      },
      // a mail box or a litter bin
      b(x, z) { const cx = x + .5, cz = z + .5; if (hash(x, z) < .5) S.push([cx, 0, cz, .42, .1, .36, '#1f3f80'], [cx, .1, cz, .5, .6, .44, '#2f5fb0'], [cx, .7, cz, .5, .1, .36, '#3b6fd9'], [cx, .5, cz + .23, .3, .05, .02, '#16181d']); else S.push([cx, 0, cz, .5, .62, .5, '#3a4a3f'], [cx, .62, cz, .56, .06, .56, '#2a2d36'], [cx, .25, cz + .26, .3, .2, .02, '#f4f4ee']); },
      r(x, z) { const cx = x + .5, cz = z + .5; S.push([cx, 0, cz, .9, .36, .9, '#b5b8c0'], [cx, .36, cz, .8, .04, .8, '#5a3d22'], [cx, .4, cz, .7, .42, .7, '#3fae4a'], [cx + .1, .82, cz - .05, .4, .2, .4, '#5cc85a']); },
      T(x, z) { S.push([x + .5, 0, z + .5, .62, .1, .62, '#8a8f9c']); VOX.put(S, M.tree(R() < .5 ? C.leaf : C.leafD, C.leafL, 0), x + .5, .1, z + .5, .1, (R() * 4) | 0); },
      t(x, z, w, h) { const k = hash(x < PHW ? x : PM - x, z); VOX.put(S, k < .7 ? PB_TAXI : re(PB_TAXI, { '#f5c518': k < .85 ? '#3b6fd9' : '#22252e' }), x + w / 2, 0, z + h / 2, .24, w > h ? 1 : 0); },
      // the blocks one walks around
      C(x, z, w, h) { const k = hash(x < PHW ? x : PM - x - w + 1, z), hh = 1.3 + k * .5, cx = x + w / 2, cz = z + h / 2; pbTower(cx, cz, w - .12, h - .12, hh, ['#a8574a', '#c0825a', '#8a6a5a', '#d9c7a8', '#7d6f8a'][(k * 5) | 0], 0); S.push([cx, .62, cz + h / 2 + .02, w * .8, .07, .16, [C.red, '#1f8a4c', C.blue, '#e8842c'][(hash(x, z + 7) * 4) | 0]], [cx + w * .2, hh + .1, cz - h * .15, .5, .3, .5, '#8a8f9c']); },
      X(x, z, w, h) {
        const cx = x + w / 2;
        if (w > 6) {   // the Exchange: steps, columns and a pediment
          const CR = '#ebe4d2', CL = '#f6f1e3', CD = '#d6cfbd';
          S.push([cx, 0, z + 1.7, w, 2.2, 3.4, CR], [cx, 0, z + 3.9, w, .12, .9, '#cfc8b8'], [cx, 0, z + 4.4, w - .6, .06, .5, '#bdb6a6'], [cx, 1.9, z + 3.7, w - .2, .3, .7, CD], [cx, 0, z + 3.42, 1.3, 1.3, .04, '#2b2f45']);
          const nc = Math.max(8, Math.round(w / 1.7)); for (let k = 0; k < nc; k++) S.push([x + .9 + k * (w - 1.8) / (nc - 1), .12, z + 3.75, .34, 1.78, .34, CL]);
          for (let k = 0; k < 5; k++) S.push([cx, 2.2 + k * .22, z + 3.6, (w - 1.4) * (1 - k * .19), .22, .6, CR]);
          S.push([cx, 2.2, z + 1.5, w - .4, .5, 2.6, '#b8b1a1'], [x + .5, 2.2, z + 3.8, .06, 1.6, .06, '#8a8f9c'], [x + w - .5, 2.2, z + 3.8, .06, 1.6, .06, '#8a8f9c'], [x + .8, 3.4, z + 3.8, .5, .34, .04, TC[0]], [x + w - .8, 3.4, z + 3.8, .5, .34, .04, TC[1]]);
          GL.push([cx, 1.45, z + 3.43, w - 2.4, .2, .03, '#38e06a'], [cx - .9, .3, z + 3.44, .3, .8, .03, '#ffe9a8'], [cx + .9, .3, z + 3.44, .3, .8, .03, '#ffe9a8']);
        } else if (cx === PHW) S.push([cx, 0, z + h / 2, w - .5, .4, h - .3, '#8a8f9c'], [cx, .4, z + h / 2, w - .8, .08, h - .5, '#a3a7b3']);   // the bull stands on this one
        else { const cz = z + h / 2; S.push([cx, 0, cz, 1.9, .34, 1.9, '#c9c2b2'], [cx, .34, cz, 1.6, .03, 1.6, '#6fc3e8'], [cx, .3, cz, .46, .8, .46, '#d9d2c0'], [cx, 1.1, cz, .9, .1, .9, '#c9c2b2'], [cx, 1.2, cz, .66, .03, .66, '#9fdcf5'], [cx, 1.2, cz, .2, .3, .2, '#d9d2c0']); }   // the fountain of the park
      },
      f: (x, z, at) => { pbLow(x, z, at, 'f', .46, .34, '#c9ccd4', '#ff8a3d'); },
      hide(x, z) { pbTuft(x, z, ['#2f7a3f', '#3a8a48'], .42, .7); if (R() < .4) S.push([x + .3 + R() * .4, .6, z + .3 + R() * .4, .12, .1, .12, FL[(R() * 5) | 0]]); },
      bridge: (x, z, at) => pbPlanks(x, z, at, '#8a6a48', '#9a7a56', '#5a4632'),
      deco(c, x, z, at) {
        if (c === '=') { if (at(x + 1, z) === '=' && at(x - 1, z) !== '=' && at(x + 2, z) !== '=' && z & 1) S.push([x + 1, -.058, z + .5, .08, .012, .5, '#e8c84a']); if (at(x, z + 1) === '=' && at(x, z - 1) !== '=' && at(x, z + 2) !== '=' && x & 1) S.push([x + .5, -.058, z + 1, .5, .012, .08, '#e8c84a']); }
        else if (c === '.' && hash(x * 3, z * 7) < .035) { S.push([x + .12, 0, z + .12, .06, 1.2, .06, '#2a2d36'], [x + .12, 1.2, z + .2, .06, .05, .22, '#2a2d36']); GL.push([x + .12, 1.14, z + .28, .1, .06, .1, '#ffe9a8']); }
        else if (c === ';' && R() < .12) VOX.put(S, M.flower(FL[(R() * 5) | 0]), x + .2 + R() * .6, 0, z + .2 + R() * .6, .055, 0);
      },
      // boats in the harbour
      extra() { VOX.put(S, BCH.yacht(), PHW, -.42, 62, .3, 1); VOX.put(S, BCH.lancha('#e0433a'), PHW - 9, -.4, 56, .17, 0); VOX.put(S, BCH.lancha('#3b6fd9'), PHW + 9, -.4, 56, .17, 2); VOX.put(S, BCH.lancha('#ffc83d'), PHW, -.4, 36, .16, 1); VOX.put(S, BCH.lancha('#f4f4ee'), PHW - 8, -.4, 70, .16, 1); VOX.put(S, BCH.lancha('#3fae4a'), PHW + 8, -.4, 70, .16, 3); for (const [x, z] of [[PHW - 9, 32], [PHW + 9, 32], [PHW - 12, 66], [PHW + 12, 66], [PHW, 53]]) S.push([x, -.2, z, .3, .34, .3, '#e0433a'], [x, .14, z, .12, .14, .12, '#f4f4ee']); },
      // the golden bull of the plaza
      extras(grp) { const gold = { '#7a3f24': '#e0a528', '#5a2c18': '#b9831a', '#c99a78': '#f2c34a', '#efe6cf': '#ffe08a', '#ff3b30': '#ffe9a8', '#111': '#8a6212', '#3a1a14': '#8a6212', '#1c1612': '#b9831a' }, bull = VOX.withPal(gold, () => VOX.ENEMY.bull(false)); bull.scale.setScalar(1.25); bull.position.set(PHW, .48, 20); bull.rotation.y = Math.PI / 2; grp.add(bull); }
    },

    oficina: {
      path: ['#d9dce3', '#cfd3db'], dirt: ['#b5b8c0', '#aeb1ba'], stone: ['#8a8f9c', '#7d828c', '#6b6f7a'], flat: 1, mini: { wall: '#f4f4ee', low: '#2d3b5c' },
      ground: (c, x, z, a) => c === '_' ? (a ? '#b08a5a' : '#a67f50') : c === '%' ? (a ? '#5f9a4e' : '#578f48') : c === '^' || c === 'v' ? '#d3d6dc' : c === 'B' || c === 'S' ? '#e9e2d2' : a ? '#5f7494' : '#586d8c',
      walls: [{ b: '#e9ebef', t: '#c3c7cf', h: 1.2, th: .14, glass: '#9fd0f0' }],
      bunk: ['#f4f4ee', '#c9b79a'], low: 'tdn',
      // the outside wall of the floor, with its windows
      rim(x, z) {
        const cx = x + .5, cz = z + .5, wall = (px, pz, ew) => { S.push([px, 0, pz, ew ? 1 : .4, .5, ew ? .4 : 1, '#e9ebef'], [px, 1.3, pz, ew ? 1 : .4, .3, ew ? .4 : 1, '#e9ebef']); GLS.push([px, .5, pz, ew ? 1 : .2, .8, ew ? .2 : 1, '#9fd0f0']); if ((ew ? x : z) % 3 === 0) S.push([px, .5, pz, ew ? .12 : .3, .8, ew ? .3 : .12, '#c3c7cf']); };
        if (z === 1 && x > 0 && x < PM) wall(cx, cz + .3, true); if (x === 1 && z > 0) wall(cx + .3, cz, false); if (x === PW - 2 && z > 0) wall(cx - .3, cz, false);
      },
      rimLow(x, z) { S.push([x + .5, 0, z + .3, 1, .3, .3, '#e9ebef']); GLS.push([x + .5, .3, z + .3, 1, .45, .1, '#9fd0f0']); },
      // a glass rail around the atrium
      edge(x, z, dx, dz) { GLS.push([x + .5 + dx * .46, 0, z + .5 + dz * .46, dx ? .06 : 1, .55, dz ? .06 : 1, '#9fd0f0']); S.push([x + .5 + dx * .46, .55, z + .5 + dz * .46, dx ? .08 : 1, .05, dz ? .08 : 1, '#c3c7cf']); },
      c: (x, z) => VOX.put(S, OFF.boxes(), x + .5, 0, z + .5, .2, (R() * 4) | 0),
      h(x, z) { const k = hash(x, z); VOX.put(S, k < .4 ? OFF.copier() : k < .75 ? OFF.vending() : OFF.fridge(), x + .5, 0, z + .5, k < .4 ? .125 : k < .75 ? .14 : .16, 0); },
      b: (x, z) => VOX.put(S, OFF.cooler(), x + .5, 0, z + .5, .11, 0),
      r: (x, z) => VOX.put(S, OFF.plant(), x + .5, 0, z + .5, .125, (R() * 4) | 0),
      T: (x, z) => VOX.put(S, OFF.plant(), x + .5, 0, z + .5, .19, (R() * 4) | 0),
      n: (x, z) => VOX.put(S, OFF.beanbag(['#ffc83d', '#ff8a3d', '#5fd24a', '#c58bff'][(hash(x, z) * 4) | 0]), x + .5, 0, z + .5, .2, (R() * 4) | 0),
      // racks of servers when they come in pairs, filing cabinets when alone
      C(x, z, w, h) {
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
          const cx = x + i + .5, cz = z + j + .5;
          if (w > 1) { S.push([cx, 0, cz, .96, 1.3, .8, '#2a2d36'], [cx, 1.3, cz, 1, .05, .84, '#16181d']); for (let k = 0; k < 4; k++) for (let m = 0; m < 3; m++) GL.push([cx - .27 + m * .27, .2 + k * .27, cz + .41, .1, .05, .02, hash(cx * 5 + m, cz * 3 + k) > .5 ? '#5dff8a' : '#4f8dff']); }
          else { S.push([cx, 0, cz, .86, 1.1, .8, '#9aa0aa'], [cx, 1.1, cz, .9, .04, .84, '#8a909a']); for (let k = 0; k < 3; k++) S.push([cx, .08 + k * .34, cz + .405, .76, .28, .02, '#aeb4bf'], [cx, .2 + k * .34, cz + .42, .26, .05, .03, '#55575f']); }
        }
      },
      // low furniture: the meeting table, the ping-pong table, a sofa or two little tables
      t(x, z, w, h, at) {
        const cx = x + w / 2, cz = z + h / 2;
        if ([at(x - 1, z), at(x, z - 1), at(x + w, z), at(x, z + h)].includes('_')) { S.push([cx, .4, cz, w - .1, .07, .64, '#7a5a3e'], [cx, 0, cz, w - .5, .4, .14, '#55575f']); for (let i = 0; i < w; i++) S.push([x + i + .5, .47, cz + (i & 1 ? .12 : -.12), .3, .02, .22, '#c3c7cf'], [x + i + .5, .47, cz + (i & 1 ? .01 : -.23), .3, .2, .02, '#aeb4bf']); }
        else if (h > w) VOX.put(S, OFF.pingpong(), cx, 0, cz, .105, 1);
        else if (hash(x < PHW ? x : PM - x, z) < .5) VOX.put(S, OFF.sofa(['#3b6fd9', '#c0392b', '#3fae4a'][(hash(x, z + 3) * 3) | 0]), cx, 0, cz, .115, 0);
        else for (let i = 0; i < w; i++) VOX.put(S, OFF.table(i & 1 ? '#ff8a3d' : '#4f8dff'), x + i + .5, 0, cz, .095, 0);
      },
      d(x, z, w) { if (w > 1) VOX.put(S, OFF.bigDesk(), x + w / 2, 0, z + .5, .11, 2); else VOX.put(S, OFF.desk(['#7dc4ff', '#5dff8a', '#ffe14a', '#ff9ad0'][(hash(x, z) * 4) | 0], ['#3b6fd9', '#c0392b', '#2a2d36', '#3fae4a'][(hash(z, x) * 4) | 0]), x + .5, 0, z + .52, .1, 0); },
      // the big screen of the game corner
      X(x, z, w) { const cx = x + w / 2, cz = z + .5; VOX.put(S, OFF.tv(), cx, 0, cz, .18, 0); GL.push([cx - .62, .8, cz + .03, 1.2, 1.3, .03, TC[0]], [cx + .62, .8, cz + .03, 1.2, 1.3, .03, TC[1]], [cx, 1.2, cz + .05, .12, .5, .03, '#ffffff']); },
      f: (x, z, at) => pbLow(x, z, at, 'fC', .62, .14, '#aeb4bf', '#6b7fa8'),
      hide(x, z) { pbTuft(x, z, ['#3fae4a', '#2f9a36', '#5cc85a'], .45, .8); },
      deco(c, x, z) { if (c === 'S') S.push([x + .5, .4, z + .5, .6, .04, .5, '#9aa0aa'], [x + .5, .44, z + .3, .06, .2, .06, '#c3c7cf']); else if (c === 'B' && hash(x, z) < .4) S.push([x + .5, .93, z + .5, .34, .3, .3, hash(z, x) < .5 ? '#2a2d36' : '#e0433a']); }
    },

    olimpo: {
      path: ['#e8dfc8', '#f0e8d4'], dirt: ['#b09a78', '#a8926f'], stone: ['#cfc6b0', '#c3b9a2', '#a89e88'], mini: { wall: '#c96a4a', low: '#8a7a5c' },
      ground: (c, x, z, a) => c === ',' ? (a ? '#ece6d6' : '#e2dbc9') : c === '_' ? (a ? '#f4efe4' : '#d9d2c0') : c === '#' || c === 'D' || c === 'W' ? '#cfc6b0' : c === '%' ? pbNoise(a ? [214, 180, 86] : [205, 171, 78], x, z, 14) : c === '^' ? pbNoise(a ? [168, 162, 148] : [158, 152, 138], x, z, 14) : c === 'v' ? '#cfc6b0' : pbNoise(a ? [176, 192, 108] : [166, 183, 100], x, z),
      walls: [{ b: '#f4efe4', t: '#c96a4a', h: 1.15 }],
      bunk: [MB[1], MB[0]],
      rim(x, z) {
        const r = R(), cx = x + .5, cz = z + .5;
        if (r < .4) VOX.put(S, GRK.cypress((R() * 3) | 0), cx, 0, cz, .13 + R() * .03, 0);
        else if (r < .78) { const h = .5 + R() * .8; S.push([cx, 0, cz, .96, h, .96, R() < .5 ? '#a8a294' : '#989284'], [cx + .1, h, cz - .1, .6, .3, .6, '#b5af9f']); }
        else VOX.put(S, GRK.stump(2 + ((R() * 3) | 0)), cx, 0, cz, .16, (R() * 4) | 0);
      },
      rimLow(x, z) { const cx = x + .5, cz = z + .4; S.push([cx, 0, cz, 1, .12, .3, MB[1]], [cx - .25, .12, cz, .12, .26, .12, MB[0]], [cx + .25, .12, cz, .12, .26, .12, MB[0]], [cx, .38, cz, 1, .08, .26, MB[0]]); },
      edge(x, z, dx, dz) { if (R() < .45) S.push([x + .5 + dx * .4 + (dz ? R() * .5 - .25 : 0), 0, z + .5 + dz * .4 + (dx ? R() * .5 - .25 : 0), .24, .1 + R() * .12, .24, R() < .5 ? MB[2] : '#a8a294']); },
      c(x, z) { const P = ['#c96a3e', '#b8562e', '#d9a05a']; VOX.put(S, GRK.amphora(P[(R() * 3) | 0]), x + .3, 0, z + .6, .19, 0); VOX.put(S, GRK.amphora(P[(R() * 3) | 0]), x + .7, 0, z + .36, .16, 0); if (R() < .6) VOX.put(S, GRK.amphora(P[(R() * 3) | 0]), x + .68, 0, z + .78, .12, 0); },
      h: (x, z) => VOX.put(S, GRK.stall(['#c0392b', '#3b6fd9', '#e8a020', '#7a2f6a'][(hash(x, z) * 4) | 0]), x + .5, 0, z + .5, .17, 0),
      b(x, z) { VOX.put(S, GRK.brazier(), x + .5, 0, z + .5, .2, 0); GL.push([x + .5, .68, z + .5, .36, .22, .36, '#ff8a2a'], [x + .52, .88, z + .48, .2, .2, .2, '#ffd24a']); },
      r: (x, z, at) => VOX.put(S, GRK.column(at(x - 1, z) === '_' || at(x + 1, z) === '_' || at(x, z + 1) === '_' ? 8 : 6), x + .5, 0, z + .5, .2, 0),
      T(x, z) { if (R() < .5) VOX.put(S, GRK.cypress((R() * 3) | 0), x + .5, 0, z + .5, .13 + R() * .02, 0); else VOX.put(S, GRK.olive(), x + .5, 0, z + .5, .13, (R() * 4) | 0); },
      n: (x, z) => AR.bag(x, z, '#e8b84a'),
      t: (x, z) => VOX.put(S, GRK.stump(2 + ((R() * 3) | 0)), x + .5, 0, z + .5, .2, (R() * 4) | 0),
      C(x, z, w, h) { const cx = x + w / 2, cz = z + h / 2; S.push([cx, 0, cz, w, 1.05, h, MB[0]], [cx, .66, cz, w + .04, .1, h + .04, MB[2]], [cx, 1.05, cz, w - .2, .12, h - .2, MB[1]], [cx + .2, 1.17, cz - .1, .4, .2, .4, MB[0]]); },
      X(x, z, w, h) {
        const cx = x + w / 2, cz = z + h / 2;
        if (w === 4) { S.push([cx, 0, cz, 3.4, .5, 1.7, MB[1]], [cx, .5, cz, 3, .1, 1.4, MB[0]]); VOX.put(S, GRK.statue(), cx, .6, cz, .27, 0); for (const d of [-1.3, 1.3]) { VOX.put(S, GRK.brazier(), cx + d, .5, cz + .5, .14, 0); GL.push([cx + d, .98, cz + .5, .26, .16, .26, '#ff8a2a'], [cx + d, 1.12, cz + .5, .14, .14, .14, '#ffd24a']); } }   // Zeus in his temple
        else if (h === 3) VOX.put(S, GRK.horse(), cx, 0, cz, .21, 0);                                                                              // the wooden horse
        else { S.push([cx, 0, cz, 1.7, .3, 1.7, MB[1]]); VOX.put(S, GRK.statue(), cx, .3, cz, .19, 0); }
      },
      f(x, z) { S.push([x + .5, 0, z + .5, 1, .34, 1, MB[1]], [x + .5, .34, z + .5, .9, .06, .9, MB[0]]); },
      hide: (x, z) => pbTuft(x, z, ['#d9b84a', '#c9a23a', '#e3c860'], .45, .78, 5),
      deco(c, x, z) { if (c === '.' && R() < .04) { if (R() < .6) VOX.put(S, M.flower(FL[(R() * 5) | 0]), x + .2 + R() * .6, 0, z + .2 + R() * .6, .055, 0); else S.push([x + .2 + R() * .6, 0, z + .2 + R() * .6, .22, .1, .2, MB[2]]); } }
    }
  };

  // Lay a field on the ground: the land first, then whatever stands on each tile.
  function paintBuild(def, at, o) {
    const bush = def.bush = new Uint8Array(N), wet = !!def.liquid, isW = c => c === '#' || c === 'W' || c === 'D', lowSet = o.low || '';
    kind.fill(0); block.fill(0); solid.fill(0); bridge.fill(0); hgt.fill(0); rocky.fill(0);
    for (let z = 0; z < PH; z++) for (let x = 0; x < PW; x++) { const c = at(x, z), i = I(x, z); kind[i] = c === ' ' ? 0 : c === '~' ? K.WATER : c === '=' || c === 'H' ? K.PATH : K.GRASS; if (c === 'H' && wet) bridge[i] = 2; }
    for (let z = 0; z < PH; z++) for (let x = 0; x < PW; x++) {
      const c = at(x, z); if (c === ' ' || c === '~') continue;
      const m = x < PHW ? 0 : 1, i = I(x, z), cx = x + .5, cz = z + .5;
      if (c === '^') { shut(x, z, x, z); o.rim(x, z); }
      else if (c === 'v') { block[i] = 7; o.rimLow(x, z); }
      else if (c === '#' || c === 'D' || c === 'W') {
        const k = o.walls[def.look(x, z)] || o.walls[0], ew = isW(at(x - 1, z)) || isW(at(x + 1, z)), ns = isW(at(x, z - 1)) || isW(at(x, z + 1)), th = k.th || 1;
        if (c === '#') {
          shut(x, z, x, z);
          if (th === 1) S.push([cx, 0, cz, 1, k.h, 1, k.b], [cx, k.h, cz, 1.06, .12, 1.06, k.t]);
          else { if (ew) { GLS.push([cx, .08, cz, 1, k.h - .08, th * .6, k.glass]); S.push([cx, 0, cz, 1, .08, th, k.t], [cx, k.h, cz, 1, .07, th, k.t]); } if (ns) { GLS.push([cx, .08, cz, th * .6, k.h - .08, 1, k.glass]); S.push([cx, 0, cz, th, .08, 1, k.t], [cx, k.h, cz, th, .07, 1, k.t]); } if (ew === ns) S.push([cx, 0, cz, th + .06, k.h + .07, th + .06, k.b]); }
        } else {
          const w = th === 1 ? 1 : th, post = th === 1 ? .12 : th + .04;
          if (c === 'W') { block[i] = 7; S.push([cx, 0, cz, ew ? 1 : w * .8, .5, ew ? w * .8 : 1, k.b], [cx, .5, cz, ew ? 1 : w * .9, .06, ew ? w * .9 : 1, k.t]); }
          for (const d of [-.44, .44]) S.push([cx + (ew ? d : 0), 0, cz + (ew ? 0 : d), post, k.h + .12, post, k.t]);
          S.push([cx, k.h, cz, ew ? 1 : w * .2 + .04, .12, ew ? w * .2 + .04 : 1, k.t]);
        }
      }
      else if (c === 'B') { shut(x, z, x, z); S.push([cx, 0, cz, 1, .95, 1, o.bunk[0]], [cx, .95, cz, 1.06, .12, 1.06, o.bunk[1]]); }
      else if (c === 'S') { block[i] = 7; S.push([cx, 0, cz, 1, .42, 1, o.bunk[0]]); if (!o.low) S.push([cx, .82, cz, 1.06, .25, 1.06, o.bunk[1]]); }
      else if (c === 'H') { if (wet) o.bridge(x, z, at); }
      else if (c === 'F') S.push([cx, 0, cz, .8, .03, .8, '#ffffff']);
      else if (c === 'g') AR.bag(x, z, TC[m]);
      else if (c === 'f') { block[i] = 7; o.f(x, z, at); }
      else if (c === '%') { bush[i] = 1; o.hide(x, z); }
      else if (c === 'C' || c === 'X' || c === 't' || c === 'd') {
        if (lowSet.includes(c)) block[i] = 7; else shut(x, z, x, z);
        if (at(x - 1, z) !== c && at(x, z - 1) !== c) { let w = 1, h = 1; while (at(x + w, z) === c) w++; while (at(x, z + h) === c) h++; o[c](x, z, w, h, at); }
      }
      else if (o[c] && c.length === 1 && 'chbrTn'.includes(c)) { o[c](x, z, at); if (lowSet.includes(c)) { block[i] = 7; solid[i] = 0; } else shut(x, z, x, z); }
      if (o.deco) o.deco(c, x, z, at);
      if (o.edge && !block[i] && !solid[i]) for (const [dx, dz] of N4) if (at(x + dx, z + dz) === ' ') o.edge(x, z, dx, dz);
    }
    // a banner behind each base, so each side knows its home from afar
    for (const t of [0, 1]) { const b = def.bases[t], x = b[0] + (t ? 3.5 : -3.5), z = b[1] - 3.5; S.push([x, 0, z, .1, 3.1, .1, '#e9e2d0'], [x + (t ? -.55 : .55), 2.35, z, 1, .7, .06, TC[t]], [x, 3.1, z, .16, .16, .16, C.gold]); }
    if (o.extra) o.extra();
  }
  function paintField(key, d) {
    const rows = PBM[key].r, rooms = PBM[key].h, o = PBS[key], at = (x, z) => x >= 0 && z >= 0 && x < PW && z < PH ? rows[z][x < PHW ? x : PM - x] : ' ';
    let fx = 0, fz = 0, road = null, via = null; const pads = [];
    rows.forEach((r, z) => { for (let x = 0; x < PHW; x++) { const c = r[x]; if (c === 'F') { fx = x; fz = z; } else if (c === 'P') pads.push([x + .5, z + .5], [PW - .5 - x, z + .5]); else if (c === '=') { if (!road && r[x + 1] === '=' && r[x + 2] === '=') road = [[x + .5, z + .5], [x + 2.5, z + .5]]; if (x === PHW - 1 && !via) via = [PHW, z + .5]; } } });
    return Object.assign({
      arena: 1, seed: 37, size: [PW, PH], land: { pow: 12, noise: 0, flat: o.flat, thin: 1 }, goal: { x: -30, z: -30 }, halfNames: ['oeste', 'este'], half: cx => cx < PHW ? 'N' : 'S',
      look(x, z) { const mx = x < PHW ? x : PM - x; for (const r of rooms) if (mx >= r[0] && mx <= r[2] && z >= r[1] && z <= r[3]) return r[4]; return 0; },
      homes: { N: [fx + .5, fz + .5], S: [PW - .5 - fx, fz + .5] }, paths: { N: road }, bases: [[fx + .5, fz + .5], [PW - .5 - fx, fz + .5]], pads, via, mini: o.mini,
      col: { path: o.path, bed: o.bed || '#c8b27a', dirt: o.dirt || ['#845430', '#8d5b34'], dirtRock: '#868a97', stone: o.stone || STONE, plaza: '#b5ae9a', rock: (h, a) => a ? '#a3a7b3' : '#969aa7', grass: (x, z, i, a) => { const c = at(x, z); return c === 'A' || c === 'F' ? (a ? TC : TD)[x < PHW ? 0 : 1] : o.ground(c, x, z, a); } },
      build() { paintBuild(this, at, o); }, extras: o.extras
    }, d);
  }

  const MAPS = G.MAPS = {
    /* ================= arenas for "Otros juegos" (they never show among the maps) ================= */
    // La Horda: an old arena at sunset. The horde comes in through four portals.
    arena_horda: {
      arena: 1, name: 'La Arena', sky: ['#ff9d5c', '#ffe6bd'], sun: [0xffdcae, 2.5], hemi: [0xfff0dc, 0x8a6a4a, 1.55], cloud: 0xfff1de, seed: 71, size: [30, 22], land: { pow: 8, noise: .05 },
      goal: { x: -30, z: -30 }, homes: { N: [13.5, 12.5], S: [16.5, 12.5] }, halfNames: ['', ''],
      paths: { N: [[1.5, 11.5], [28.5, 11.5]], S: [[15.5, 1.5], [15.5, 20.5]] },
      gates: [[1.6, 11.5, 0], [28.4, 11.5, 2], [15.5, 1.6, 3], [15.5, 20.4, 1]],
      col: AR.col(AR.grass([150, 176, 74], [140, 166, 66]), ['#d9b676', '#e2c184']),
      build() {
        const st = ['#8f8a80', '#9c978c', '#7d786f'];
        for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
          const X = x => sx > 0 ? x : 29 - x, Z = z => sz > 0 ? z : 21 - z, k = () => st[(R() * 3) | 0];
          for (const [x, z, h] of [[6, 4, 1.3], [7, 4, 1.05], [8, 4, .8], [6, 5, 1.05], [6, 6, .7], [11, 7, 1.2], [11, 8, .9]]) AR.wall(X(x), Z(z), k(), h);
          AR.crate(X(9), Z(8)); AR.barrel(X(4), Z(8)); AR.rock(X(12), Z(3)); AR.hay(X(3), Z(3));
        }
        for (const [x, z, r] of this.gates) deco(M.portal(), x, z, .19, r, 0);
        AR.rim((x, z) => (Math.abs(z - 11) < 3 && (x < 4 || x > 25)) || (Math.abs(x - 15) < 3 && (z < 4 || z > 17)));
        for (let z = 2; z < H - 2; z++) for (let x = 2; x < W - 2; x++) { const i = I(x, z); if (kind[i] !== K.GRASS || block[i]) continue; const r = R(); if (r < .08) deco(M.flower(FL[(R() * 5) | 0]), x + .2 + R() * .6, z + .2 + R() * .6, .06, 0, 0); else if (r < .1) deco(M.mushroom(), x + .3 + R() * .4, z + .3 + R() * .4, .06, 0, 0); }
      },
      extras(grp, anim) { for (const [x, z] of this.gates) portalGlow(grp, anim, x, z, 0xff7a3a); }
    },
    // Paintball: four big fields shaped like a U, the same from both ends. The flags do not face each other.
    arena_paint: paintField('campo', { name: 'El Campo', sky: ['#5cc4ff', '#dff5ff'], sun: [0xfff3da, 2.6], hemi: [0xeaf6ff, 0x8aa070, 1.6], cloud: 0xffffff, liquid: { type: 'water', col: ['#3fa9f5', '#4ab3fb'], cells: () => [] } }),
    arena_paint2: paintField('wallst', { name: 'Wall Street', sky: ['#3d4f9a', '#ffc79a'], sun: [0xffe0b8, 2.5], hemi: [0xd8deff, 0x6a6272, 1.8], cloud: 0xf6cdc4, seed: 51, liquid: { type: 'water', col: ['#2f7fb8', '#3789c2'], opacity: .88, cells: () => [] } }),
    arena_paint3: paintField('oficina', { name: 'El Corporativo', sky: ['#78aee3', '#eef5fb'], sun: [0xfffaf0, 2.2], hemi: [0xf4f8ff, 0x8a8f9c, 1.75], cloud: 0xffffff, seed: 91 }),
    arena_paint4: paintField('olimpo', { name: 'El Olimpo', sky: ['#3a8fe0', '#ffe9c4'], sun: [0xfff0d0, 2.6], hemi: [0xeaf4ff, 0xb9a070, 1.6], cloud: 0xffffff, seed: 77 }),
    // Duelo de castillos: one castle at each end, two wide roads between them, a gold mine in the middle
    // and a chest that shows up now and then above or below the roads. The troops walk the lanes.
    arena_duelo: {
      arena: 1, name: 'El Duelo', sky: ['#62bbff', '#d9f1ff'], sun: [0xfff0d2, 2.5], hemi: [0xe6f3ff, 0x9a8460, 1.55], cloud: 0xffffff, seed: 53, size: [40, 18], land: { pow: 9, noise: .03 },
      goal: { x: 35, z: 9 }, castles: [[5, 9], [35, 9]], mine: [20, 9], chests: [[20, 2.5], [20, 15.5]], homes: { N: [8.5, 9], S: [31.5, 9] }, halfNames: ['oeste', 'este'], half: cx => cx < 20 ? 'N' : 'S',
      paths: {
        N: [[7.5, 8.5], [9.5, 8.5], [9.5, 4.5], [30.5, 4.5], [30.5, 8.5], [32.5, 8.5]],
        S: [[7.5, 9.5], [9.5, 9.5], [9.5, 13.5], [30.5, 13.5], [30.5, 9.5], [32.5, 9.5]]
      },
      lanes: {
        N: [[8.4, 9], [10, 9], [10, 5], [30, 5], [30, 9], [31.6, 9]],
        S: [[8.4, 9], [10, 9], [10, 13], [30, 13], [30, 9], [31.6, 9]]
      },
      col: AR.col(AR.grass([99, 198, 60], [88, 186, 52]), ['#e3c576', '#ecd084']),
      build() {
        VOX.put(S, M.castle(), 35, 0, 9, .25, 0); VOX.put(S, M.castle(), 5, 0, 9, .25, 2);
        for (let z = 6; z <= 11; z++) for (let x = 2; x <= 7; x++) if (kind[I(x, z)] !== K.PATH) { block[I(x, z)] = 1; solid[I(x, z)] = 1; }
        for (let z = 6; z <= 11; z++) for (let x = 2; x <= 7; x++) S.push([x + .5, 0, z + .5, 1, .02, 1, '#b5ae9a']);
        // the roads are two cells wide
        for (let z = 4; z <= 13; z++) { kind[I(10, z)] = K.PATH; kind[I(29, z)] = K.PATH; }
        for (let x = 9; x <= 30; x++) { kind[I(x, 5)] = K.PATH; kind[I(x, 12)] = K.PATH; }
        deco(M.banner('#4f8dff', '#ffc83d'), 8.3, 6.4, .16, 0, 0); deco(M.banner('#4f8dff', '#ffc83d'), 8.3, 11.6, .16, 0, 0);
        deco(M.banner('#ff5fa2', '#ffc83d'), 31.7, 6.4, .16, 0, 0); deco(M.banner('#ff5fa2', '#ffc83d'), 31.7, 11.6, .16, 0, 0);
        for (const [x, z, k] of [[14, 7, 0], [14, 10, 0], [16, 2, 1], [16, 15, 1], [18, 6, 2], [18, 11, 2], [13, 2, 2], [13, 15, 2]]) for (const m of [0, 1]) { const X = m ? 39 - x : x; if (k === 2) AR.rock(X, z); else if (k === 1) AR.hay(X, z); else AR.crate(X, z); }
        for (let z = 8; z <= 9; z++) for (let x = 19; x <= 20; x++) S.push([x + .5, 0, z + .5, 1, .05, 1, (x + z) & 1 ? '#ffd766' : '#f2c23c']);
        for (const [dx, dz, h] of [[-.5, -.5, .5], [.4, -.3, .34], [-.2, .5, .4], [.6, .5, .26]]) S.push([20 + dx, .05, 9 + dz, .5, h, .5, '#ffc83d'], [20 + dx, .05 + h, 9 + dz, .3, .12, .3, '#fff0a8']);
        for (const [cx, cz] of this.chests) for (let z = Math.floor(cz); z <= Math.floor(cz); z++) for (let x = 19; x <= 20; x++) S.push([x + .5, 0, z + .5, 1, .03, 1, (x + z) & 1 ? '#c9b48a' : '#bda678']);
        AR.rim((x, z) => (z < 3 || z > 14) && Math.abs(x - 19.5) < 3);
        for (let z = 1; z < H - 1; z++) for (let x = 1; x < W - 1; x++) { const i = I(x, z); if (kind[i] !== K.GRASS || block[i]) continue; if (R() < .06) deco(M.flower(FL[(R() * 5) | 0]), x + .2 + R() * .6, z + .2 + R() * .6, .055, 0, 0); }
      }
    },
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

    /* ================= Los Cabos: one long boardwalk from the marina to the all-inclusive hotel ================= */
    cabos: {
      name: 'Los Cabos', tag: 'Camino largo', stars: 2,
      desc: 'Un solo camino por la playa de Cabo San Lucas, del muelle hasta el hotel todo incluido. Cada oleada trae su propio día de playa.',
      sky: ['#3fa9f5', '#c8f0ff'], sun: [0xfff1d6, 2.6], hemi: [0xeaf6ff, 0xc9a774, 1.6], cloud: 0xffffff, seed: 23, land: { pow: 5, noise: .1 },
      goal: { x: 31, z: 12.5 }, goalH: 4.4, homes: { N: [26.5, 10.6], S: [26.5, 14.5] }, halfNames: ['oeste', 'este'], laneNames: {},
      half: cx => cx < 18 ? 'N' : 'S', force: [[28, 0, 33, 8]], fit: [[10, 3.6, 0], [11.5, 4.2, 12.5], [2.4, 2.8, 21.3], [34.5, 3.6, 7.5]],
      paths: { N: [[1.2, 2.5], [31.5, 2.5], [31.5, 7.5], [4.5, 7.5], [4.5, 17.5], [22.5, 17.5], [22.5, 12.5], [28.9, 12.5]] },
      liquid: {
        type: 'water', opacity: .86,
        cells() {
          const o = [];
          for (let z = 0; z <= 5; z++) for (let x = 0; x <= 3; x++) if (!(x === 3 && (z === 0 || z === 5))) o.push([x, z]);   // the marina
          for (let z = 10; z <= 14; z++) for (let x = 17; x <= 20; x++) if (!((z === 10 || z === 14) && (x === 17 || x === 20))) o.push([x, z]);   // the estuary
          for (let z = 15; z < H; z++) o.push([17, z], [18, z]);   // and its creek down to the sea
          for (let z = 16; z <= 18; z++) for (let x = 29; x <= 33; x++) if (POOL(x, z)) o.push([x, z]);
          for (let x = 0; x < W; x++) for (let z = SHORE(x); z <= SEA(x); z++) o.push([x, z]);
          return o;
        },
        col(x, z, a) {
          if (POOL(x, z)) return a ? '#5fd8f2' : '#6fe0f6';
          if (x <= 3 && z <= 5) return a ? '#2f9fc4' : '#36a8cc';
          if (x >= 17 && x <= 20 && z < SHORE(x)) return a ? '#4fb8a0' : '#59c0a8';
          const d = z - SHORE(x);
          return d <= 0 ? (a ? '#6fe3e6' : '#7aeaea') : d === 1 ? (a ? '#3cc8e0' : '#46d0e6') : (a ? '#1fa4d6' : '#28acdc');
        }
      },
      // each wave brings its own beach day; the timeshare talks steal towers for a while and the guests leave a review
      market: 'beach', beach: 1,                         // beach: the heroes wear their beach looks here
      meeting: { every: 26, n: 2, t: 6, msg: n => '¡Plática de tiempo compartido! ' + (n === 1 ? 'Una torre se fue' : n + ' torres se fueron') + ' por el desayuno gratis. (Solo son 90 minutos…)', cancel: 'las sacó de la plática' },
      review: { name: 'Reseña de los huéspedes', lv: ['★★★★★', '★★★★', '★★'] },
      swap: { s: 'cg', g: ['ig', 'tc'], w: ['gc', 'mz'], o: 'lm', b: ['gv', 'pl'], h: 'dj', S: 'sc', t: 'tu', B: 'OP', T: 'TS', K: 'OX', R: 'TX' }, tune: { hp: 1.15, fly: .65 },
      col: {
        path: ['#b98a55', '#c49a62'], bed: (x, z) => POOL(x, z) ? '#e4f3f8' : z >= SHORE(x) ? '#e6cf94' : '#b5a06a',
        dirt: ['#e0c28a', '#d8b981'], dirtRock: '#b9a98c', stone: ['#c4b69c', '#b8aa90', '#9c8e76'], plaza: '#efe6d6',
        rock: (h, a, x, z) => z <= 1 || (x >= 6 && x <= 16 && z >= 8 && z <= 16) ? (h >= 4 ? (a ? '#b8764c' : '#ab6b43') : a ? '#cd9264' : '#c3885a') : a ? '#cdc2ab' : '#c1b59d',
        grass(x, z, i, a) {
          const m = mark[i], v = ((noise(x * .5 + 9, z * .5 + 3) - .5) * 14) | 0;
          if (m === 1) return a ? '#f2ede3' : '#e8e1d4';                                                  // pool deck
          if (m === 2) return `rgb(${(a ? 104 : 96) + v},${(a ? 186 : 176) + v},${(a ? 86 : 78) + v})`;   // the hotel lawn
          if (m === 3) return a ? '#ecd2b0' : '#e4c8a4';                                                  // the marina street
          if (z === SHORE(x) - 1 && x > 4) return `rgb(${218 + v},${192 + v},${140 + v})`;                 // wet sand at the water line
          return `rgb(${(a ? 243 : 237) + v},${(a ? 222 : 215) + v},${(a ? 168 : 160) + v})`;
        }
      },
      build() {
        const g = this.goal;
        // the front corners end where the sea ends
        for (let x = 0; x < W; x++) for (let z = SEA(x) + 1; z < H; z++) if (x <= 3 || x >= 32) kind[I(x, z)] = K.VOID;
        // ---- ground marks: 1 pool deck, 2 hotel lawn, 3 the marina street ----
        for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
          const i = I(x, z); if (kind[i] !== K.GRASS) continue;
          if (x >= 28 && x <= 34 && z >= 15 && z <= 19) mark[i] = 1; else if (x >= 27 && z >= 8 && z <= 14) mark[i] = 2; else if (x >= 4 && x <= 30 && z >= 3 && z <= 6) mark[i] = 3;
        }
        // ---- the desert sierra at the back, the granite cliffs of Land's End on the left, a cactus hill and two rocks ----
        for (let x = 0; x < W; x++) for (const z of [0, 1]) { const i = I(x, z); if (kind[i] !== K.GRASS || (x >= 4 && x <= 6) || (z === 1 && [8, 9, 16, 17, 24, 25].includes(x))) continue; hgt[i] = Math.max(hgt[i], z ? 2 + ((hash(x, 3) * 3) | 0) : 4 + ((hash(x, 7) * 4) | 0)); rocky[i] = 1; }
        for (let z = 6; z <= 18; z++) for (let x = 0; x <= 2; x++) { const i = I(x, z); if (kind[i] === K.GRASS && !P1(x, z)) { hgt[i] = 5 - x + ((hash(x, z) * 3) | 0); rocky[i] = 1; } }
        bumps([[11.5, 12.5, 5.2, 6]], (x, z) => x <= 16 && !P1(x, z) && !L1(x, z), 1);
        bumps([[34.6, 7.6, 2, 3]], (x, z) => !P1(x, z) && !L1(x, z), 1);
        bumps([[34.8, 19.8, 1.6, 3]], (x, z) => z >= 19, 1);
        // ---- the all-inclusive hotel, its pool and the swim-up bar ----
        VOX.put(S, BCH.hotel(), g.x, 0, g.z, .1, 0);
        for (let z = 16; z <= 18; z++) for (let x = 29; x <= 33; x++) if (POOL(x, z)) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!POOL(x + dx, z + dz)) S.push([x + .5 + dx * .47, -.04, z + .5 + dz * .47, dx ? .12 : 1.06, .08, dz ? .12 : 1.06, '#f4f4ee']);
        S.push([28.58, 0, 17.6, .46, .52, 1.9, '#8a6a48'], [28.58, .52, 17.6, .62, .07, 2.04, '#e8d4a8'], [28.5, .59, 17.05, .07, .17, .07, '#5fd24a'], [28.56, .59, 17.25, .07, .2, .07, '#c0392b'], [28.52, .59, 18.15, .12, .18, .12, '#e9ebef'], [28.62, .59, 17.75, .1, .1, .1, '#ffd23d']);
        for (const z of [16.9, 17.6, 18.3]) S.push([29.12, -.5, z, .07, .46, .07, '#c9ccd4'], [29.12, -.04, z, .24, .06, .24, '#e0433a']);
        deco(BCH.palapa(), 28.15, 17.6, .15, 0, 2); shut(28, 16, 28, 18);
        const ring = (x, z, c) => S.push([x, -.2, z - .14, .36, .09, .08, c], [x, -.2, z + .14, .36, .09, .08, c], [x - .14, -.2, z, .08, .09, .36, c], [x + .14, -.2, z, .08, .09, .36, c]);
        ring(30.7, 16.6, '#ff7eb6'); ring(32.5, 17.9, '#ffd23d');
        VOX.put(S, [[0, 0, 0, 2.4, .9, 3.4, '#ff7eb6'], [0, .9, 1.4, .7, 3.4, .7, '#ff7eb6'], [0, 4.1, 1.9, .9, .9, 1.6, '#ff7eb6'], [0, 4.2, 3, .5, .5, .8, '#2a2d36'], [0, .9, -1.6, 1.6, .8, .8, '#ff9fc8']], 31.6, -.22, 17.3, .1, 1);   // an inflatable flamingo
        ['#ffffff', '#3b6fd9', '#ffffff', '#ff8a3d', '#ffffff'].forEach((c, k) => deco(BCH.lounger(c), 29.5 + k, 15.5, .15, 0, 1));
        [[30, '#ff5fa2', '#ffffff'], [32, '#ffd23d', '#ff8a3d'], [34, '#3b6fd9', '#ffffff']].forEach(([x, a, b]) => deco(BCH.umbrella(a, b), x, 15.5, .15, 0, 1));
        deco(BCH.palapa(), 34.6, 17.3, .16, 0, 2); deco(BCH.lounger('#ff8a3d'), 34.5, 16.55, .15, 3, 1); deco(BCH.lounger('#ffffff'), 34.5, 18.1, .15, 3, 1);
        S.push([28.1, 0, 14.72, .06, 1.2, .06, '#6b4a2e'], [29.4, 0, 14.72, .06, 1.2, .06, '#6b4a2e']);   // the easel of the mood board (the board itself is a panel)
        // ---- the marina: a pier where the visitors arrive, boats and a stone breakwater ----
        VOX.put(S, BCH.yacht(), 1.3, -.42, .75, .13, 1);
        VOX.put(S, BCH.lancha('#e0433a'), .5, -.4, 3.95, .12, 0); VOX.put(S, BCH.lancha('#3b6fd9'), 1.6, -.4, 4.2, .12, 0); VOX.put(S, BCH.lancha('#ffc83d'), 2.7, -.4, 4, .12, 0);
        VOX.put(S, BCH.lancha('#2fa8a0'), .52, -.4, 2.5, .1, 1);   // the water taxi waiting at the end of the pier
        for (let z = 0; z <= 5; z++) S.push([.08, -.55, z + .5, .16, .74, .96, z & 1 ? '#a59d90' : '#968e80']);
        for (let x = 1; x <= 2; x++) S.push([x + .5, -.55, .08, .96, .74, .16, x & 1 ? '#a59d90' : '#968e80']);
        S.push([.2, -.2, .2, .3, .5, .3, '#f4f4ee'], [.2, .3, .2, .34, .3, .34, '#e0433a']);
        for (let z = 0; z <= 1; z++) for (let x = 4; x <= 6; x++) block[I(x, z)] = 1;
        S.push([4.3, 0, 1.15, .1, 1.3, .1, '#8a6a48'], [6.7, 0, 1.15, .1, 1.3, .1, '#8a6a48']);
        deco(BCH.palm(6), 4.3, .5, .13, 1, 0); deco(BCH.palm(7), 6.7, .45, .13, 0, 0); deco(BCH.agave(), 5.5, .5, .1, 0, 0);
        // ---- the marina street: shops, a fish taco stand, the timeshare booth and a coconut cart ----
        const SHOP = [['#ff8fb0', '#f4f4ee', '#3b6fd9'], ['#ffd27a', '#c96a3e', '#e0433a'], ['#8fd4ff', '#f4f4ee', '#ff8a3d'], ['#b5e38a', '#f4f4ee', '#ff5fa2'], ['#f4f4ee', '#3b6fd9', '#ffd23d'], ['#ffb07a', '#f4f4ee', '#2fa8a0']];
        [8.5, 9.5, 10.5, 11.5, 27.5, 28.5].forEach((x, k) => deco(BCH.shop(...SHOP[k]), x, 4.5, .11, 0, 2));
        deco(BCH.stand('#e0433a'), 19.5, 4.5, .13, 0, 2); deco(OFF.table('#ff8a3d'), 18.5, 5.5, .1, 0, 1); deco(OFF.table('#3b6fd9'), 20.5, 5.5, .1, 0, 1);
        deco(BCH.kiosk(), 23.5, 4.5, .13, 0, 2); deco(BCH.coco(), 14.5, 5.4, .12, 0, 2);
        // ---- the beach: a lifeguard tower, a volleyball net, surfboards, kayaks and a sandcastle ----
        deco(BCH.lifeguard(), 14.5, 20.35, .14, 0, 2);
        deco(BCH.volley(), 9.5, 19.6, .15, 0, 1); block[I(8, 19)] = block[I(10, 19)] = 1;
        deco(BCH.sandcastle(), 6.6, 19.7, .11, 0, 1);
        [['#ff5fa2', 20.2], ['#3b6fd9', 20.5], ['#ffd23d', 20.8]].forEach(([c, x], k) => deco(BCH.surf(c), x, 19.35 + (k & 1) * .1, .13, 0, 1));
        deco(BCH.kayak('#ff8a3d'), 24.5, 20.4, .13, 1, 1); deco(BCH.kayak('#3b6fd9'), 25.5, 20.55, .13, 1, 1);
        // ---- El Arco, rocks with sea lions, the old lighthouse and the estuary ----
        deco(BCH.arch(), 2.1, 21.3, .2, 0, 0, -.5);
        S.push([4.3, -.5, 20.35, .9, .62, .8, '#b9ab92'], [4.25, .12, 20.35, .6, .08, .5, '#cbbfa8']);
        deco(BCH.sealion(), 4.1, 20.35, .07, 1, 0, .12); deco(BCH.sealion(), 4.5, 20.3, .07, 3, 0, .12);
        deco(BCH.lighthouse(), 34.5, 7.5, .13, 0, 2, hgt[I(34, 7)] * .5);
        VOX.put(S, BCH.heron(), 19.4, -.45, 12.1, .1, 3);
        for (const [x, z] of [[17.6, 11.3], [19.8, 13.4], [18.3, 13.6]]) S.push([x, -.17, z, .4, .03, .34, '#3f8f45'], [x + .07, -.14, z - .05, .1, .05, .1, '#ffffff']);
        const cy = hgt[I(1, 18)] * .5; S.push([.7, cy, 18.92, .07, .5, .07, '#8a6a48'], [2.5, cy, 18.92, .07, .5, .07, '#8a6a48']);   // posts of the Playa del Amor sign
        // ---- palms, umbrellas and towels, cacti on the hills, mangroves by the estuary ----
        const UMB = [['#ff5fa2', '#ffffff'], ['#3b6fd9', '#ffffff'], ['#ffd23d', '#ff8a3d'], ['#5fd24a', '#ffffff'], ['#e0433a', '#ffffff']];
        const TOW = [['#ff5fa2', '#ffffff'], ['#3b6fd9', '#ffd23d'], ['#5fd24a', '#ffffff'], ['#ff8a3d', '#3b6fd9'], ['#ffd23d', '#e0433a']];
        const FLW = ['#e0389a', '#ff8a3d', '#ffd23d', '#ff5fa2'], pick = a => a[(R() * a.length) | 0];
        for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
          const i = I(x, z); if (kind[i] !== K.GRASS || block[i]) continue;
          const h = hgt[i], y = h * .5, np = P1(x, z), r = R(), jx = x + .5 + (R() - .5) * .3, jz = z + .5 + (R() - .5) * .3, sh = SHORE(x);
          if (h) {
            if (!rocky[i]) continue;
            const desert = z <= 1 || (x >= 6 && x <= 16 && z >= 8 && z <= 16);
            if (!desert) { if (r < .14) deco(BCH.granite(), jx, jz, .08 + R() * .03, (R() * 4) | 0, 0, y); }
            else if (r < .3) deco(BCH.cardon((R() * 3) | 0), jx, jz, .12 + R() * .03, (R() * 4) | 0, 0, y);
            else if (r < .42) deco(BCH.agave(), jx, jz, .1, 0, 0, y);
            continue;
          }
          if (mark[i] === 1) continue;
          if (mark[i] === 2) { if (!np && r < .3) deco(r < .16 ? BCH.palm(6 + ((R() * 3) | 0)) : BCH.bougain(), jx, jz, r < .16 ? .13 : .12, (R() * 4) | 0, 2); continue; }
          if (mark[i] === 3) { if (!np && r < .22) deco(BCH.palm(6 + ((R() * 3) | 0)), jx, jz, .13 + R() * .02, (R() * 4) | 0, 2); continue; }
          if (L1(x, z) && x >= 15 && x <= 22 && z < sh - 1) { if (!np && r < .4) deco(BCH.mangrove(), jx, jz, .14, (R() * 4) | 0, 1); else if (r < .6) deco(BCH.grass(), jx, jz, .1, 0, 0); continue; }
          if (z >= sh - 2 && x > 4) {   // the beach
            if (np) { if (r < .1) { const t = pick(TOW); deco(BCH.towel(t[0], t[1]), jx, jz, .15, (R() * 2) | 0, 0); } continue; }
            if (r < .17) { const u = pick(UMB); deco(BCH.umbrella(u[0], u[1]), jx, jz, .15, 0, 1); if (R() < .75) { const t = pick(TOW); VOX.put(S, BCH.towel(t[0], t[1]), jx + .25, 0, jz + .08, .15, 0); } }
            else if (r < .27) deco(BCH.palm(6 + ((R() * 3) | 0)), jx, jz, .13 + R() * .02, (R() * 4) | 0, 2);
            else if (r < .33) deco(BCH.lounger(pick(['#ffffff', '#ff8a3d', '#3b6fd9'])), jx, jz, .15, 0, 1);
            else if (r < .4) { const t = pick(TOW); deco(BCH.towel(t[0], t[1]), jx, jz, .15, (R() * 2) | 0, 0); }
            else if (r < .46) S.push([x + .2 + R() * .6, 0, z + .2 + R() * .6, .08, .04, .06, pick(['#ffd6e0', '#ffffff', '#ffb38a'])]);
            continue;
          }
          const f = noise(x * .24 + 3, z * .24 + 7), p = np ? .03 : f > .56 ? .34 : .09;
          if (r < p) deco(BCH.palm(6 + ((R() * 3) | 0)), jx, jz, .13 + R() * .03, (R() * 4) | 0, 2);
          else if (r < p + .05 && !np) deco(BCH.agave(), jx, jz, .1, 0, 1);
          else if (r < p + .08 && !np) deco(BCH.cardon((R() * 2) | 0), jx, jz, .1, (R() * 4) | 0, 2);
          else if (r < p + .18) deco(BCH.grass(), x + .2 + R() * .6, z + .2 + R() * .6, .1, 0, 0);
          else if (r < p + .22) deco(M.flower(pick(FLW)), x + .2 + R() * .6, z + .2 + R() * .6, .06, 0, 0);
        }
        // planks on the boardwalk, across the way people walk
        eachPathCell((x, z, sx, sz, end) => { if (end || bridge[I(x, z)]) return; for (let k = 1; k < 4; k++) S.push(sx ? [x + k * .25, -.059, z + .5, .02, .012, .96, '#8a6a42'] : [x + .5, -.059, z + k * .25, .96, .012, .02, '#8a6a42']); });
        // the sea spills over the front edge of the island in three streams
        this.falls = [9, 18, 27].filter(x => kind[I(x - 1, H - 1)] === K.WATER && kind[I(x, H - 1)] === K.WATER).map(x => ({ x, w: 2, col: '#8be4f0' }));
      },
      extras(grp, anim) {
        const sign = (o, x, y, z, w, h, tilt = 0) => { const s = panel(w, h, signDraw(o)); s.mesh.position.set(x, y, z); s.mesh.rotation.x = -tilt; grp.add(s.mesh); return s; };
        sign({ title: 'HOTEL TODO INCLUIDO', sub: 'Pulsera obligatoria · Buffet las 24 horas', bg: '#1f6fb0', ink: '#ffffff', ink2: '#d9f1ff', edge: '#ffc83d' }, 31.2, 4.05, 12.27, 3.2, .7, .15);
        sign({ title: 'BUFFET', sub: 'Hasta que se acabe el camarón', bg: '#ffffff', ink: '#c96a3e', ink2: '#55607a' }, 30.1, .8, 14.34, 1.7, .4);
        sign({ title: 'WI-FI GRATIS', sub: 'Solo en el lobby, junto a la planta', bg: '#ffffff', ink: '#1f6fb0', ink2: '#55607a' }, 32.35, .8, 14.34, 1.7, .4);
        sign({ title: 'HAPPY HOUR', sub: 'De 12 a 12', bg: '#ff5fa2', ink: '#ffffff', ink2: '#ffe3ef' }, 28.15, 1.42, 17.6, 1.3, .4, .25);
        sign({ title: 'TACOS DE PESCADO', sub: 'Los mejores de Cabo (según nosotros)', bg: '#ffd23d', ink: '#c0392b', ink2: '#5a3a22' }, 19.5, 1.22, 4.4, 1.9, .46, .2);
        sign({ title: 'TIEMPO COMPARTIDO', sub: '¡Desayuno gratis! (solo son 90 minutos)', bg: '#3b6fd9', ink: '#ffffff', ink2: '#ffe14a' }, 23.5, 1.27, 4.4, 2.3, .5, .2);
        sign({ title: 'BIENVENIDOS A CABO SAN LUCAS', sub: 'Donde termina la tierra y empieza la fiesta', bg: '#c96a3e', ink: '#ffffff', ink2: '#ffe9c8', edge: '#ffffff' }, 5.5, 1.05, 1.3, 2.6, .56, .2);
        sign({ title: 'PLAYA DEL AMOR', sub: 'Al lado: Playa del Divorcio. Prohibido nadar', bg: '#ff8fb0', ink: '#ffffff', ink2: '#5a2a3a' }, 1.6, hgt[I(1, 18)] * .5 + .66, 18.97, 2.1, .46, .2);
        // the chalkboard by the lobby shows the beach day of the wave
        const MOOD = { sol: ['Día de sol', '#ffd23d', 'Ni una nube. Puro bronceado.'], brisa: ['Brisa del mar', '#7dffa8', 'Fresquecito: tus torres disparan más rápido'], calor: ['Calor de 40 °C', '#ff9a5a', 'Nadie se quiere mover de la sombra'],
          happy: ['Happy hour', '#ff8fc4', 'Dos por uno… y nadie camina derecho'], crucero: ['Llegó un crucero', '#7dffa8', 'Miles de turistas con dólares'], baja: ['Temporada baja', '#9fd3ff', 'Todo más barato, pero nadie tiene ganas'],
          finde: ['Fin de semana largo', '#7dffa8', 'Se llenó la playa'], olas: ['Olas perfectas', '#ffe14a', 'Los surfistas dicen que hoy viene la buena'], marejada: ['¡MAREJADA!', '#ff6a6a', 'Todos fuera del agua'] };
        const tv = panel(1.4, .8, null); tv.mesh.position.set(28.75, .8, 14.78); tv.mesh.rotation.x = -.12; grp.add(tv.mesh);
        let mood = 'sol', meetT = 0;
        const drawTv = () => tv.paint((c, w, h) => {
          const m = MOOD[mood] || MOOD.sol, meet = meetT > 0;
          c.fillStyle = '#7a5a3e'; c.fillRect(0, 0, w, h); c.fillStyle = meet ? '#3a1420' : '#1f3a2e'; c.fillRect(w * .04, h * .07, w * .92, h * .86); c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillStyle = '#cfe8d8'; c.font = `700 ${h * .11}px ${FONT}`; c.fillText(meet ? 'AHORA MISMO' : 'HOY EN LA PLAYA', w / 2, h * .21);
          c.fillStyle = meet ? '#ff6a6a' : m[1]; c.font = `800 ${h * .21}px ${FONT}`; c.fillText(meet ? 'TIEMPO COMPARTIDO' : m[0], w / 2, h * .46, w * .86);
          c.fillStyle = '#ffffff'; c.font = `600 ${h * .095}px ${FONT}`; c.fillText(meet ? 'Tus torres fueron por el desayuno gratis' : m[2], w / 2, h * .69, w * .86);
          c.fillStyle = meet ? '#ff6a6a' : m[1]; c.fillRect(w * .14, h * .82, w * .72, h * .025);
        });
        drawTv();
        this.fx = { market(k) { mood = k; meetT = 0; drawTv(); }, meeting() { meetT = 5; drawTv(); } };
        anim.push((t, dt) => { if (meetT > 0 && (meetT -= dt) <= 0) drawTv(); });
        // foam on the water line and waves rolling in
        const white = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .85 }), foam = [];
        for (let x = 0; x < W; x++) { const z = SHORE(x); if (z > SEA(x) || !kind[I(x, z)]) continue; const m = new T.Mesh(new T.BoxGeometry(1.02, .03, .14), white); m.userData = { x, z }; grp.add(m); foam.push(m); }
        anim.push(t => { for (const m of foam) { const u = m.userData, k = (Math.sin(t * 1.3 + u.x * .55) + 1) / 2; m.position.set(u.x + .5, -.15, u.z + .07 + k * .22); m.scale.z = .6 + k * .8; } });
        const rolls = [];
        for (let k = 0; k < 7; k++) { const m = new T.Mesh(new T.BoxGeometry(1.6, .03, .1), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 })); m.userData = { o: hash(k, 31), x: 6 + hash(k, 32) * 24 }; grp.add(m); rolls.push(m); }
        anim.push(t => { for (const m of rolls) { const u = m.userData, p = (t * .16 + u.o) % 1, x = u.x, sh = Math.max(SHORE(Math.floor(x - .8)), SHORE(Math.floor(x)), SHORE(Math.floor(x + .8))); m.position.set(x, -.15, 23.8 - p * (23.7 - sh)); m.material.opacity = Math.sin(p * Math.PI) * .7; } });
        // a speedboat pulls a banana boat up and down the beach
        const boat = VOX.mesh(BCH.lancha('#e0433a'), .1), banana = VOX.mesh([[0, 0, 0, 1.6, 1.3, 7.4, '#ffd23d'], [0, .4, 3.9, 1.2, 1.1, 1.2, '#f5c518'], [1.15, .1, -.4, .7, .7, 6, '#ffe36e'], [-1.15, .1, -.4, .7, .7, 6, '#ffe36e'],
          [0, 1.3, 2.2, 1, 1.8, 1, '#ff5fa2'], [0, 3.1, 2.2, .9, .9, .9, '#e0b48f'], [0, 1.3, 0, 1, 1.8, 1, '#3b6fd9'], [0, 3.1, 0, .9, .9, .9, '#f3d2b8'], [0, 1.3, -2.2, 1, 1.8, 1, '#5fd24a'], [0, 3.1, -2.2, .9, .9, .9, '#c98f64'],
          [.9, 2.4, 2.2, .5, .5, .5, '#ff5fa2'], [-.9, 2.8, 0, .5, .5, .5, '#3b6fd9']], .1);
        const rope = new T.Mesh(new T.BoxGeometry(.02, .02, 1), new T.MeshBasicMaterial({ color: 0xf4f4ee })); grp.add(boat, banana, rope);
        const trail = [];
        anim.push(t => {
          const u = t * .09, bx = 18.5 + 12 * Math.sin(u), bz = 22.4 + .3 * Math.cos(u), ax = Math.cos(u) * 12, az = -Math.sin(u) * .3;
          boat.position.set(bx, -.3, bz); boat.rotation.y = Math.atan2(ax, az);
          const last = trail[trail.length - 1]; if (!last || Math.hypot(last[0] - bx, last[1] - bz) > .05) { trail.push([bx, bz]); if (trail.length > 80) trail.shift(); }
          let k = trail.length - 1, d = 0; while (k > 0 && d < 1.3) { d += Math.hypot(trail[k][0] - trail[k - 1][0], trail[k][1] - trail[k - 1][1]); k--; }
          const q = trail[k] || [bx - Math.sin(boat.rotation.y) * 1.3, bz - Math.cos(boat.rotation.y) * 1.3], n = trail[Math.min(trail.length - 1, k + 2)] || [bx, bz];
          banana.position.set(q[0], -.28, q[1]); if (n[0] !== q[0] || n[1] !== q[1]) banana.rotation.y = Math.atan2(n[0] - q[0], n[1] - q[1]);
          const sx = bx - Math.sin(boat.rotation.y) * .44, sz = bz - Math.cos(boat.rotation.y) * .44, ex = q[0] + Math.sin(banana.rotation.y) * .42, ez = q[1] + Math.cos(banana.rotation.y) * .42;
          rope.position.set((sx + ex) / 2, -.12, (sz + ez) / 2); rope.rotation.y = Math.atan2(ex - sx, ez - sz); rope.scale.z = Math.max(.01, Math.hypot(ex - sx, ez - sz));
        });
        // now and then a whale blows and shows its tail
        const whale = VOX.mesh([[0, -4, 0, 1.4, 5, 1.2, '#3a4a5c'], [0, 1, 0, 1.8, 1, 1.4, '#3a4a5c'], [2.5, 1.6, 0, 3.6, .8, 1.3, '#3a4a5c'], [-2.5, 1.6, 0, 3.6, .8, 1.3, '#3a4a5c'], [4.5, 2.2, 0, 1.6, .8, 1.1, '#2e3c4c'], [-4.5, 2.2, 0, 1.6, .8, 1.1, '#2e3c4c'], [2.5, 1.4, .68, 3.2, .5, .05, '#d8dde3'], [-2.5, 1.4, .68, 3.2, .5, .05, '#d8dde3']], .1);
        const spout = new T.Mesh(new T.BoxGeometry(.16, 1, .16), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .7 }));
        whale.visible = spout.visible = false; grp.add(whale, spout);
        let wn = -1, wx = 12;
        anim.push(t => {
          const n = Math.floor(t / 26), c = t - n * 26; if (n !== wn) { wn = n; wx = boat.position.x < 18.5 ? 23 + hash(n, 1) * 6 : 8 + hash(n, 2) * 6; }
          spout.visible = c > 1 && c < 2.6; if (spout.visible) { const k = (c - 1) / 1.6; spout.position.set(wx - .7, -.15 + k * .45, 22.7); spout.scale.set(1 + k, .1 + k * 1.2, 1 + k); spout.material.opacity = .75 * (1 - k); }
          whale.visible = c > 3 && c < 8.5; if (whale.visible) { const k = c < 5 ? (c - 3) / 2 : c < 6.5 ? 1 : 1 - (c - 6.5) / 2; whale.position.set(wx, -.62 + k * .58, 22.7); whale.rotation.x = (1 - k) * .6; }
        });
        // seagulls circling over the beach
        const gulls = [];
        for (let k = 0; k < 4; k++) {
          const gg = new T.Group(); gg.add(VOX.mesh([[0, 0, 0, 1, 1, 3.2, '#ffffff'], [0, .3, 2, .9, .9, 1, '#ffffff'], [0, .4, 2.8, .4, .3, .8, '#f5c518'], [0, .2, -1.9, .8, .3, 1, '#c9ced6']], .07));
          const wing = sx => { const m = VOX.mesh([[sx * 2, 0, 0, 4, .3, 1.6, '#e9edf2'], [sx * 4.4, 0, -.2, 1.2, .3, 1.2, '#2a2d36']], .07); m.position.set(sx * .035, .042, 0); gg.add(m); return m; };
          gg.wl = wing(1); gg.wr = wing(-1); gg.userData = { cx: [9, 15, 25, 27][k], cz: [19.6, 13, 19.8, 5.5][k], r: 1.6 + k * .4, y: 2.4 + k * .35, w: (k & 1 ? -1 : 1) * (.45 + k * .07), p: k * 1.7 };
          grp.add(gg); gulls.push(gg);
        }
        anim.push(t => { for (const gg of gulls) { const u = gg.userData, a = t * u.w + u.p; gg.position.set(u.cx + Math.cos(a) * u.r, u.y + Math.sin(t * 1.3 + u.p) * .15, u.cz + Math.sin(a) * u.r); gg.rotation.y = Math.atan2(-Math.sin(a) * u.w, Math.cos(a) * u.w); const f = Math.sin(t * 9 + u.p) * .5; gg.wl.rotation.z = f; gg.wr.rotation.z = -f; } });
      }
    },

    /* ================= El Volcán: short roads, lava everywhere, eruptions ================= */
    /* ================= El Olimpo: the myths walk from the labyrinth and from the harbour to the temple ================= */
    olimpo: {
      name: 'El Olimpo', tag: 'Mitología griega', stars: 3, isNew: 1,
      desc: 'Del laberinto del Minotauro y de las naves del puerto salen las criaturas de los mitos rumbo al templo. En cada oleada, un dios distinto mete la mano.',
      sky: ['#3a8fe0', '#ffe9c4'], sun: [0xfff0d0, 2.6], hemi: [0xeaf4ff, 0xb9a070, 1.6], cloud: 0xffffff, seed: 77, land: { pow: 4.2, noise: .16 },
      goal: { x: 31, z: 12 }, goalH: 4.6, homes: { N: [27.5, 9.5], S: [27.5, 14.5] }, halfNames: ['norte', 'sur'], laneNames: { N: 'el laberinto', S: 'el puerto' }, laneShort: { N: 'Laberinto', S: 'Puerto' },
      force: [[0, 2, 4, 7], [0, 17, 5, 22]], fit: [[31.5, 6.4, 1.5]],
      paths: {
        N: [[1.4, 4.5], [8.5, 4.5], [8.5, 9.5], [15.5, 9.5], [15.5, 3.5], [23.5, 3.5], [23.5, 10.5], [26.5, 10.5], [26.5, 11.5], [28.9, 11.5]],
        S: [[1.4, 19.5], [6.5, 19.5], [6.5, 14.5], [12.5, 14.5], [12.5, 18.5], [20.5, 18.5], [20.5, 13.5], [25.5, 13.5], [25.5, 12.5], [28.9, 12.5]]
      },
      liquid: {
        type: 'water', opacity: .86,
        cells() { const o = []; for (let z = 21; z < H; z++) for (let x = 0; x < W; x++) if (kind[I(x, z)]) o.push([x, z]); for (let z = 18; z <= 20; z++) for (let x = 0; x <= 3; x++) o.push([x, z]); return o; },
        col(x, z, a) { const d = z - (x <= 3 ? 18 : 21); return d <= 0 ? (a ? '#6fd6e6' : '#7adcea') : d === 1 ? (a ? '#3fb8e0' : '#49c0e6') : (a ? '#2196d6' : '#2a9edc'); }
      },
      // each wave has the mood of a god; a perfect one pleases them all, and Pandora's box is better left alone
      market: 'gods', review: { name: 'Los dioses', lv: ['Complacidos', 'Indiferentes', 'Enojados'] },
      txt: { end: ['¡El Olimpo está a salvo!', 'Cayó el templo'], goal: 'el templo', tip: 'En cada oleada manda un dios distinto: míralo arriba a la derecha. ¡Y ojo con la caja de Pandora!',
        how: 'En cada oleada un dios mete la mano (Atenea, Hermes, Hefesto, Midas, Hades…): arriba a la derecha dice a quién le tocó. Si una oleada sale perfecta, los dioses quedan complacidos y les dan oro. La Medusa convierte torres en piedra por un rato. Y si aparece la caja de Pandora… alguien la va a abrir. Aquí los jefes son un cíclope y el Minotauro, igual de fuertes.' },
      swap: { s: 'ep', g: 'st', w: ['ce', 'cb'], o: 'hp', b: 'ha', h: ['or', 'md'], S: 'hy', t: 'ta', B: 'CI', T: 'MI', K: 'PF', R: 'AS' }, tune: { hp: 1.1, fly: .8 },
      col: {
        path: ['#dccfb2', '#d2c5a6'], bed: '#d9c690', dirt: ['#b9a078', '#c2a981'], dirtRock: '#b9b3a6', stone: ['#d3ccbc', '#c6bfad', '#a39c8a'], plaza: '#ece6d8',
        rock: (h, a) => h >= 7 ? '#f7fafc' : h >= 4 ? (a ? '#bdb7aa' : '#b1ab9e') : a ? '#cfc8b8' : '#c4bdac',
        grass(x, z, i, a) {
          const m = mark[i], v = ((noise(x * .5 + 9, z * .5 + 3) - .5) * 20) | 0;
          if (m === 1) return a ? '#e6dfcf' : '#dad2c0';                                   // the agora's paving
          if (m === 2) return `rgb(${232 + (v >> 1)},${214 + (v >> 1)},${164 + (v >> 1)})`;   // the beach
          if (m === 3) return a ? '#b9b0a0' : '#aea594';                                   // the floor of the labyrinth
          if (block[i] === 3) return a ? '#8a6a44' : '#80603c';                            // the vineyard
          return `rgb(${(a ? 156 : 146) + v},${(a ? 182 : 172) + v},${(a ? 88 : 80) + (v >> 1)})`;
        }
      },
      build() {
        const g = this.goal, LAB = (x, z) => x <= 6 && (z <= 2 || (z >= 6 && z <= 8 && x <= 5));
        for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) { const i = I(x, z); if (kind[i] !== K.GRASS) continue; if (zone(x, z, [14, 11, 18, 12])) mark[i] = 1; else if (z === 20 || (x <= 4 && z >= 17)) mark[i] = 2; else if (LAB(x, z)) mark[i] = 3; }
        // ---- Mount Olympus behind the temple, with snow and a small golden temple on the summit ----
        bumps([[31.5, 2.2, 5, 10]], (x, z) => x >= 26 && z <= 6 && !P1(x, z), 1);
        bumps([[11.5, .8, 2.3, 3], [20, .2, 1.8, 2]], (x, z) => z <= 1 && x >= 8 && !P1(x, z), 1);
        { const y = hgt[I(31, 2)] * .5, x = 31.5, z = 2.5; S.push([x, y, z, .9, .08, .64, MB[0]], [x, y + .5, z, .96, .1, .7, C.gold], [x, y + .6, z, .96, .08, .4, C.gold], [x, y + .68, z, .96, .06, .14, C.goldD]); for (const dx of [-.34, 0, .34]) for (const dz of [-.22, .22]) S.push([x + dx, y + .08, z + dz, .08, .42, .08, MB[0]]); GL.push([x, y + .1, z, .3, .3, .2, '#fff3b0']); }
        // ---- the temple, and the labyrinth where the north road is born ----
        temple(31.3, 12);
        for (let z = 0; z <= 8; z++) for (let x = 0; x <= 6; x++) { const i = I(x, z); if (kind[i] !== K.GRASS || !LAB(x, z) || block[i]) continue; if (((x & 1) === 0 && hash(x, z + 3) > .25) || ((z & 1) === 0 && hash(x + 5, z) > .35)) AR.wall(x, z, (x + z) & 1 ? MB[1] : MB[2], .7 + ((hash(x, z) * 3) | 0) * .12); }
        deco(re(M.portal(), { '#3a2c4f': MB[1], '#2c2140': MB[2], '#c77dff': '#c0392b' }), 1.15, 4.5, .2, 0, 0); shut(1, 3, 1, 3); shut(1, 5, 1, 5);
        S.push([1.15, 2.44, 4.12, .16, .34, .14, C.gold], [1.15, 2.44, 4.88, .16, .34, .14, C.gold], [1.15, 2.44, 4.5, .16, .1, .9, C.gold]);
        // ---- the harbour: a pier over the water, a trireme at anchor and another one out at sea ----
        VOX.put(S, GRK.trireme(), 2, -.4, 21.9, .17, 1); VOX.put(S, GRK.trireme(), 24.4, -.36, 22.5, .14, 3);
        deco(GRK.amphora(), 4.35, 20.35, .1, 0, 1); deco(GRK.amphora('#b9603a'), 4.75, 20.6, .08, 0, 0); deco(GRK.amphora('#d9a05a'), 5.4, 20.4, .09, 0, 1); AR.crate(5, 17);
        this.falls = [10, 19, 28].filter(x => kind[I(x - 1, H - 1)] === K.WATER && kind[I(x, H - 1)] === K.WATER).map(x => ({ x, w: 2, col: '#8be4f0' }));
        // ---- the agora, the wooden horse, the vineyard and the theatre ----
        deco(GRK.statue(), 16.5, 11.5, .12, 0, 2); deco(GRK.stall('#c0392b'), 14.5, 12.4, .12, 0, 2); deco(GRK.stall('#3b6fd9'), 18.5, 12.4, .12, 0, 2);
        deco(GRK.amphora(), 15.3, 12.6, .07, 0, 0); deco(GRK.amphora('#d9a05a'), 17.7, 12.65, .07, 0, 0);
        deco(GRK.horse(), 3.5, 11.5, .13, 1, 2); shut(2, 11, 4, 11);
        for (let z = 13; z <= 16; z++) for (let x = 1; x <= 4; x++) { const i = I(x, z); if (kind[i] !== K.GRASS || block[i] || P1(x, z)) continue; block[i] = 3; for (const dz of [.28, .72]) { S.push([x + .5, 0, z + dz, .92, .32, .16, '#4f8a3a'], [x + .5, .32, z + dz, .8, .08, .12, '#6fae4a']); for (const dx of [.2, .5, .8]) if (hash(x * 5 + dx * 10, z * 3 + dz * 10) > .4) S.push([x + dx, .12, z + dz + .09, .09, .12, .05, '#7a2f8a']); } }
        { const cx = 31.5, cz = 19.5; shut(29, 17, 33, 19); S.push([cx, 0, cz - .1, 2.3, .09, .8, '#d9c9a8'], [cx - 1, .09, cz - .4, .12, .7, .12, MB[0]], [cx + 1, .09, cz - .4, .12, .7, .12, MB[0]], [cx, .79, cz - .4, 2.3, .1, .16, MB[1]]);
          [1.15, 1.8, 2.45].forEach((r, k) => { for (let a = 198; a <= 342; a += 12 - k * 2) { const q = a * Math.PI / 180; S.push([cx + Math.cos(q) * r, 0, cz + Math.sin(q) * r, .46, .16 + k * .17, .46, k & 1 ? MB[1] : MB[0]]); } }); }
        [[28.5, 7.5, 0], [30.6, 7.6, 1], [33.4, 8.5, 0], [34.5, 11.5, 1], [34.5, 14.5, 0], [28.5, 16.5, 1], [24.5, 6.5, 0], [21.5, 6.5, 1]].forEach(([x, z, k]) => { if (kind[I(Math.floor(x), Math.floor(z))] === K.GRASS && !block[I(Math.floor(x), Math.floor(z))] && !hgt[I(Math.floor(x), Math.floor(z))]) deco(GRK.oikos(k), x, z, .13, 0, 2); });
        for (const [x, z] of [[10.5, 6.5], [11.5, 6.5], [9.5, 16.5], [22.5, 15.5], [23.5, 15.5]]) deco(GRK.column(7), x, z, .11, 0, 2);
        S.push([11, .94, 6.5, 1.3, .12, .3, MB[1]], [23, .94, 15.5, 1.3, .12, .3, MB[1]]);
        for (const [x, st] of [[16.5, 0], [18.5, 1], [20.5, 0], [22.5, 0]]) if (kind[I(Math.floor(x), 0)] === K.GRASS && !hgt[I(Math.floor(x), 0)]) deco(st ? GRK.stump(3) : GRK.column(8), x, .6, .12, 0, 2);
        S.push([21.5, 1.13, .6, 2.36, .14, .34, MB[1]]);
        // ---- olive trees, cypresses, fallen columns and poppies ----
        const pale = () => re(M.rock(), { [C.st]: '#d3ccbc', [C.stL]: '#e6dfcf', [C.stD]: '#b9b3a6' }), FLW = ['#e23d3d', '#ffd23d', '#ffffff', '#e23d3d', '#b28dff'];
        for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
          const i = I(x, z); if (kind[i] !== K.GRASS || block[i] || rocky[i] || mark[i] === 1 || mark[i] === 3) continue;
          const np = P1(x, z), f = noise(x * .24 + 3, z * .24 + 7), r = R(), jx = x + .5 + (R() - .5) * .3, jz = z + .5 + (R() - .5) * .3;
          if (mark[i] === 2) { if (r < .05 && !np) deco(pale(), jx, jz, .08, (R() * 4) | 0, 1); else if (r < .09) S.push([jx, 0, jz, .14, .05, .14, '#f4efe4'], [jx + .05, .05, jz, .06, .04, .06, '#ffd9c8']); continue; }
          const p = np ? .035 : f > .52 ? .42 : .13;
          if (r < p) { const t = R(); if (t < .48) deco(GRK.olive(), jx, jz, .12 + R() * .03, (R() * 4) | 0, 2); else if (t < .88) deco(GRK.cypress((R() * 3) | 0), jx, jz, .13 + R() * .03, 0, 2); else deco(M.bush('#7d9668', '#a9bf92'), jx, jz, .1, 0, 1); }
          else if (r < p + .02 && !np) deco(GRK.stump(2 + ((R() * 3) | 0)), jx, jz, .1, (R() * 4) | 0, 2);
          else if (r < p + .035 && !np) deco(pale(), jx, jz, .09 + R() * .03, (R() * 4) | 0, 2);
          else if (r < p + .16) deco(M.flower(FLW[(R() * 5) | 0]), x + .2 + R() * .6, z + .2 + R() * .6, .055, 0, 0);
        }
      },
      extras(grp, anim) {
        const sign = (o, x, y, z, w, h, tilt = 0) => { const s = panel(w, h, signDraw(Object.assign({ bg: '#e6dfcf', ink: '#6a2a1c', ink2: '#3b2f2a', edge: '#c9a45a' }, o))); s.mesh.position.set(x, y, z); s.mesh.rotation.x = -tilt; grp.add(s.mesh); };
        sign({ title: 'LABERINTO', sub: 'Entrada libre · Salida no garantizada' }, 2.9, 1.32, 6.1, 2.2, .5, .2);
        sign({ title: 'PUERTO', sub: 'Próxima salida a Ítaca: unos 10 años' }, 4.9, .86, 20.98, 1.9, .44, .2);
        sign({ title: 'ÁGORA', sub: 'Filosofía gratis · Aceitunas no' }, 16.5, .3, 13.02, 1.7, .4, .5);
        sign({ title: 'HOY: TRAGEDIA', sub: 'Mañana, comedia (si sobrevive el coro)' }, 31.5, .34, 19.98, 2, .44, .45);
        portalGlow(grp, anim, 1.15, 4.5, 0xff5a3a);
        // clouds that circle the summit, the fire of the temple and, now and then, Zeus clearing his throat
        const cm = new T.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: .92 }), cl = [];
        for (let k = 0; k < 7; k++) { const m = new T.Mesh(new T.BoxGeometry(1.1 + hash(k, 1) * 1.1, .34, .7 + hash(k, 2) * .6), cm); m.userData = { a: k / 7 * Math.PI * 2, r: 2.3 + hash(k, 3) * 1.5, y: 2.5 + hash(k, 4) * 1.3 }; grp.add(m); cl.push(m); }
        const fire = new T.PointLight(0xffa040, 6, 5); fire.position.set(29.2, 1.1, 12); grp.add(fire);
        const zeus = new T.PointLight(0xd6e8ff, 0, 18); zeus.position.set(31.5, 6.4, 3); grp.add(zeus);
        anim.push(t => { for (const m of cl) { const u = m.userData, a = u.a + t * .07; m.position.set(31.5 + Math.cos(a) * u.r, u.y + Math.sin(t * .6 + u.a) * .06, 2.6 + Math.sin(a) * u.r * .5); } fire.intensity = 5 + Math.sin(t * 9) * 1.2 + Math.sin(t * 23) * .6; const u = t % 13; zeus.intensity = u < .1 || (u > .22 && u < .3) ? 70 : 0; });
      }
    },

    /* ================= Bolivia: La Paz to the west, Cochabamba to the east, and the bus terminal in between ================= */
    bolivia: {
      name: 'Bolivia', tag: 'La Paz y Cochabamba', stars: 3, isNew: 1, size: [44, 28],
      desc: 'De un lado La Paz, con sus cerros, el Illimani y el teleférico; del otro Cochabamba, con el Cristo, el Tunari y la laguna. Los transportistas salieron a bloquear y todos van a la terminal.',
      sky: ['#2f86d9', '#d8efff'], sun: [0xfff4dc, 2.6], hemi: [0xeaf4ff, 0xa08a64, 1.6], cloud: 0xffffff, seed: 59, land: { pow: 5, noise: .1 },
      goal: { x: 22.5, z: 14.5 }, goalH: 4, startH: 3, homes: { N: [26.5, 17.5], S: [18.5, 17.5] }, halfNames: ['lado de Cochabamba', 'lado de La Paz'],
      laneNames: { N: 'Cochabamba', S: 'La Paz' }, laneShort: { N: 'Cochabamba', S: 'La Paz' }, half: cx => cx < 22 ? 'S' : 'N',
      force: [[0, 2, 3, 6], [40, 20, 43, 24]], fit: [[16.4, 6.4, 1], [37.5, 6.2, 2.5], [5.5, 3.8, 1.5]],
      paths: {
        N: [[42.6, 22.5], [33.5, 22.5], [33.5, 17.5], [39.5, 17.5], [39.5, 6.5], [29.5, 6.5], [29.5, 14.5], [24.6, 14.5]],
        S: [[1.4, 4.5], [10.5, 4.5], [10.5, 10.5], [4.5, 10.5], [4.5, 20.5], [14.5, 20.5], [14.5, 14.5], [20.4, 14.5]]
      },
      flyTo: { N: [24.6, 14.5], S: [20.4, 14.5] },
      // the Alalay lagoon, in the bend of the Cochabamba road
      liquid: { type: 'water', col: ['#3f9fd0', '#49a8d8'], opacity: .86, cells() { const o = []; for (let z = 9; z <= 13; z++) for (let x = 31; x <= 37; x++) if (((x + .5 - 34.5) / 2.4) ** 2 + ((z + .5 - 11.5) / 1.6) ** 2 <= 1) o.push([x, z]); return o; } },
      // every wave has its kind of day; the blockades leave towers cut off for a while and a perfect wave earns a little extra from the market lady
      market: 'bolivia',
      meeting: { every: 26, n: 2, t: 6, msg: n => '¡Bloqueo! ' + (n === 1 ? 'Una torre quedó' : n + ' torres quedaron') + ' sin paso. (Dicen que es solo por 24 horas…)', cancel: 'levantó el bloqueo' },
      review: { name: 'La casera', lv: ['¡Con yapa!', 'Yapita', 'Sin yapa'] },
      txt: { end: ['¡Se levantó el bloqueo!', 'Tomaron la terminal'], goal: 'la terminal', tip: 'Cada oleada trae su tipo de día: míralo arriba a la derecha. ¡Y cuidado con los bloqueos!',
        how: 'La Paz queda al oeste y Cochabamba al este; los dos caminos terminan en la terminal del centro. Cada oleada trae su tipo de día (feria, hora pico, surazo, api con pastel…). Los bloqueos dejan torres sin paso un rato; Inspirar de Yorka los levanta. Si una oleada sale perfecta, la casera les da yapa. Y si corre el rumor de paro… viene el bloqueo nacional. Jugando juntos, Yorka construye en La Paz y Lucho en Cochabamba.' },
      swap: { s: 'pb', g: ['lz', 'tm'], w: ['tq', 'mn'], o: 'mo', b: ['pm', 'cd'], h: ['dg', 'vc'], S: 'fl', t: 'vq', B: 'JK', T: 'WW', K: 'JG', R: 'WG' }, tune: { hp: 1.15, fly: .8 },
      col: {
        path: ['#6c6f78', '#74777f'], bed: '#7d8a6a', dirt: ['#9a6a40', '#a37246'], dirtRock: '#94806a', stone: ['#8a8378', '#7f786e', '#676158'], plaza: '#d8d2c4',
        rock(h, a, x, z) {
          if (x >= 22) return h >= 8 ? '#eef3f6' : h >= 5 ? (a ? '#4f8a66' : '#47805e') : a ? '#6aa85a' : '#62a054';
          if (x >= 11 && z <= 3) return h >= 6 ? '#f7fafc' : h >= 4 ? (a ? '#9aa3b8' : '#8f98ae') : a ? '#a8998a' : '#9c8e80';
          if (z >= 22 && x >= 8) return h >= 3 ? (a ? '#e2b27c' : '#d9a870') : a ? '#d39a62' : '#c98f58';
          return a ? '#c08a5c' : '#b68254';
        },
        grass(x, z, i, a) {
          const m = mark[i], v = ((noise(x * .5 + 9, z * .5 + 3) - .5) * 20) | 0, k = clamp((x - 19.5) / 6, 0, 1);
          if (m === 1) return a ? '#cfc8ba' : '#c2bbac';                 // the square of La Paz
          if (m === 2) return a ? '#ead9b8' : '#dfcda9';                 // the square of Cochabamba
          if (m === 3) return a ? '#4fa85a' : '#479e52';                 // the football pitch
          if (block[i] === 3) return a ? '#8a6a3e' : '#80603a';          // the cornfield
          const lp = a ? [203, 172, 114] : [194, 163, 106], cb = a ? [104, 190, 84] : [94, 180, 76];
          return `rgb(${Math.round(lp[0] + (cb[0] - lp[0]) * k) + v},${Math.round(lp[1] + (cb[1] - lp[1]) * k) + v},${Math.round(lp[2] + (cb[2] - lp[2]) * k) + (v >> 1)})`;
        }
      },
      build() {
        const g = this.goal;
        for (let z = 17; z <= 19; z++) for (let x = 16; x <= 28; x++) { const i = I(x, z); if (kind[i] === K.GRASS && (x <= 19 || x >= 25)) mark[i] = x <= 19 ? 1 : 2; }
        // ---- La Paz: El Alto on its ledge, the Illimani behind, hillsides full of brick houses and the clay spires of the Valle de la Luna ----
        for (let z = 0; z <= 2; z++) for (let x = 0; x <= 9; x++) setH(x, z, 3);
        bumps([[13.2, 1, 3.2, 7], [16.4, .9, 3.8, 11], [19.6, 1.2, 3, 8]], (x, z) => z <= 3 && x >= 11 && x <= 21 && !P1(x, z), 1);
        bumps([[.6, 14.5, 3.3, 5]], (x, z) => x <= 2 && z >= 7 && z <= 19 && !P1(x, z), 1);
        bumps([[2, 26.5, 4.4, 4]], (x, z) => x <= 6 && z >= 22 && !P1(x, z), 1);
        for (let z = 22; z < H; z++) for (let x = 8; x <= 14; x++) { const i = I(x, z); if (kind[i] === K.GRASS && !P1(x, z) && hash(x * 3, z * 7) > .3) { hgt[i] = 1 + ((hash(x, z) * (z >= 25 ? 4 : 2)) | 0); rocky[i] = 1; } }
        // ---- Cochabamba: the Tunari range behind, the hill of the Cristo and green hills to the east ----
        for (let x = 23; x < W; x++) for (const z of [0, 1]) { const i = I(x, z); if (kind[i] === K.GRASS) { hgt[i] = z ? 2 + ((hash(x, 3) * 2) | 0) : 3 + ((hash(x, 7) * 3) | 0); rocky[i] = 1; } }
        bumps([[26.5, .4, 4.4, 9], [31, .2, 3.4, 6], [42.6, .6, 3.4, 6]], (x, z) => x >= 23 && z <= 3 && !P1(x, z), 1);
        bumps([[37.5, 2.4, 3.4, 7]], (x, z) => x >= 33 && z <= 4 && !P1(x, z), 1);
        bumps([[43.6, 12, 3, 4]], (x, z) => x >= 41 && z >= 5 && z <= 19 && !P1(x, z), 1);
        deco(BOL.cristo(), 37.5, 2.5, .26, 0, 2, hgt[I(37, 2)] * .5);
        // ---- the terminal in the middle and an arch over each road where it comes in ----
        terminal(g.x, g.z);
        deco(BOL.arco('#8a8f9c'), 1.3, 4.5, .2, 0, 0); shut(1, 3, 1, 3); shut(1, 5, 1, 5);
        deco(BOL.arco('#8a8f9c'), 42.7, 22.5, .2, 2, 0); shut(42, 21, 42, 21); shut(42, 23, 42, 23);
        for (const [x, z] of [[3.4, 3.35], [41.2, 23.7], [2.6, 5.7]]) { deco(BOL.llantas(), x, z, .11, 0, 1); GL.push([x, .15, z, .12, .22, .12, '#ff8a2a'], [x + .03, .3, z - .02, .07, .16, .07, '#ffd24a']); }
        // ---- houses: bare brick on the heights of La Paz, with two cholets up in El Alto ----
        deco(BOL.estacion('#e23d3d'), 5.5, 1.5, .13, 0, 2, 1.5); S.push([5.5, 2.03, 1.5, .14, 1.2, .14, '#c9ccd4'], [5.5, 3.2, 1.5, .5, .07, .12, '#c9ccd4']);
        deco(BOL.cholet('#e8842c', '#2f9a5a'), 2.5, 1.5, .12, 0, 2, 1.5); deco(BOL.cholet('#e0389a', '#ffd23d'), 8.5, 1.4, .12, 0, 2, 1.5);
        for (let z = 0; z < H; z++) for (let x = 0; x < 11; x++) { const i = I(x, z), h = hgt[i]; if (kind[i] !== K.GRASS || !rocky[i] || block[i] || h < 2 || (z >= 22 && x >= 8)) continue; if (hash(x * 7 + 1, z * 5) < .62) deco(BOL.casa((hash(x, z * 3) * 8) | 0), x + .5, z + .5, .14, 0, 2, h * .5); }
        // ---- downtown La Paz and the lower station of the cable car ----
        deco(BOL.edificio(9, '#8fa3b8'), 13.5, 6.5, .13, 0, 2); deco(BOL.edificio(12, '#c9b79a', '#9fd0f0'), 15.5, 5.5, .13, 0, 2); deco(BOL.edificio(10, '#7f8ea3'), 19.5, 6.5, .13, 0, 2); deco(BOL.cholet('#3b6fd9', '#e8842c'), 15.5, 8.5, .12, 0, 2);
        deco(BOL.estacion('#e23d3d'), 17.5, 8.5, .13, 0, 2); S.push([17.5, .53, 8.5, .14, 1.8, .14, '#c9ccd4'], [17.5, 2.3, 8.5, .5, .07, .12, '#c9ccd4']);
        shut(12, 5, 12, 5); S.push([12.7, 0, 5.7, .16, 2.72, .16, '#c9ccd4'], [12.7, 2.72, 5.7, .56, .07, .14, '#c9ccd4'], [12.7, 0, 5.7, .4, .12, .4, '#8a8f9c']);
        deco(BOL.cholet('#2f9a5a', '#ffd23d'), 8.5, 15.5, .12, 0, 2); deco(BOL.cholet('#e0389a', '#3b6fd9'), 12.5, 8.5, .12, 0, 2); deco(BOL.cholet('#e8842c', '#7a2f8a'), 7.5, 7.5, .12, 0, 2); deco(BOL.edificio(8, '#b9a48a'), 17.5, 11.5, .12, 0, 2); deco(BOL.edificio(7, '#9fb0c4'), 12.5, 12.5, .12, 0, 2);
        // the neighbourhood pitch, where there is always a game on
        for (let z = 22; z <= 23; z++) for (let x = 17; x <= 20; x++) { const i = I(x, z); if (kind[i] === K.GRASS && !block[i]) { mark[i] = 3; block[i] = 1; } }
        S.push([19, 0, 23, 3.8, .012, .04, '#ffffff'], [19, 0, 22.06, 3.8, .012, .04, '#ffffff'], [19, 0, 23.94, 3.8, .012, .04, '#ffffff'], [17.1, 0, 23, .04, .012, 1.9, '#ffffff'], [20.9, 0, 23, .04, .012, 1.9, '#ffffff'], [19, 0, 23, .04, .012, 1.9, '#ffffff'], [19, 0, 23, .5, .013, .5, '#ffffff'], [19, 0, 23, .42, .014, .42, '#3f9a4a']);
        for (const x of [17.06, 20.94]) S.push([x, 0, 22.6, .05, .4, .05, '#f4f4ee'], [x, 0, 23.4, .05, .4, .05, '#f4f4ee'], [x, .4, 23, .05, .05, .85, '#f4f4ee']);
        S.push([18.4, 0, 22.7, .1, .1, .1, '#f4f4ee']);
        deco(BOL.cebra(), 15.45, 21.45, .1, 0, 1); for (let k = 0; k < 4; k++) S.push([14.14 + k * .24, -.058, 20.5, .12, .012, .8, '#f4f4ee']);
        // ---- the two squares: fountain, flag and name of each city ----
        deco(BOL.fuente(), 16.5, 18.5, .12, 0, 2); deco(BOL.flag(['#d52b1e', '#007934']), 19.5, 19.5, .2, 0, 2); shut(16, 19, 18, 19);
        for (const [x, z] of [[17.3, 17.4], [17.7, 17.8], [19.2, 17.3], [18.9, 18.6], [17.2, 18.2], [19.5, 18.1]]) S.push([x, 0, z, .09, .08, .14, '#8a8f9c'], [x, .07, z + .06, .07, .07, .07, '#6b7280']);
        deco(BOL.fuente(), 27.5, 18.5, .12, 0, 2); deco(BOL.flag(['#5bc0f0']), 25.5, 19.5, .2, 0, 2); shut(26, 19, 28, 19);
        deco(BCH.palm(7), 25.4, 17.4, .1, 0, 2); deco(BCH.palm(6), 28.5, 17.4, .1, 2, 2);
        // ---- Cochabamba: old houses with tiled roofs, the church, the market and the cornfield ----
        const TEJA = ['#c96a4a', '#a8502c'];
        [[24.5, 9.5, 0], [26.6, 8.4, 3], [25.5, 11.4, 0], [27.5, 4.5, 0], [24.5, 5.4, 1]].forEach(([x, z, r]) => deco(M.house(TEJA[0], TEJA[1]), x, z, .12, r, 2));
        deco([[0, 0, 0, 4.6, 4.4, 7, '#f4ecd8'], [0, 4.4, 0, 5, .5, 7.4, TEJA[0]], [0, 4.9, 0, 3.4, .5, 7.4, TEJA[1]], [0, 5.4, 0, 1.6, .4, 7.4, TEJA[0]], [0, 0, 3.52, 1.4, 2.6, .06, '#6b4423'], [0, 3, 3.52, 1, 1, .06, '#7fd0ff'],
          [3.2, 0, 2.4, 2.4, 8, 2.4, '#f4ecd8'], [3.2, 5.6, 3.62, 1, 1.4, .06, '#3a2a22'], [3.2, 8, 2.4, 2.8, .4, 2.8, TEJA[1]], [3.2, 8.4, 2.4, 1.8, 1, 1.8, TEJA[0]], [3.2, 9.4, 2.4, .2, 1.2, .2, C.gold], [3.2, 10, 2.4, .7, .2, .2, C.gold]], 26, 6.4, .13, 0, 2); shut(25, 6, 26, 6);
        for (let z = 24; z <= 26; z++) for (let x = 36; x <= 41; x++) { const i = I(x, z); if (kind[i] !== K.GRASS || block[i] || P1(x, z)) continue; block[i] = 3; for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) { const hh = .34 + hash(x * 3 + k, z * 3 + j) * .2; S.push([x + .2 + k * .3, 0, z + .2 + j * .3, .12, hh, .12, '#5fa83a'], [x + .2 + k * .3, hh, z + .2 + j * .3, .08, .1, .08, '#f2d24a']); } }
        deco(BOL.puesto('#e0389a', '#ffd23d'), 16.5, 24.5, .12, 0, 2); deco(BOL.puesto('#3b6fd9', '#f4f4ee'), 19, 24.5, .12, 0, 2); deco(BOL.puesto('#2f9a5a', '#ffd23d'), 26, 24.5, .12, 0, 2); deco(BOL.puesto('#e8842c', '#f4f4ee'), 28.5, 24.5, .12, 0, 2); deco(BOL.puesto('#c0392b', '#ffd23d'), 31, 24.5, .12, 0, 2);
        // ---- the lagoon: reeds on the shore, ducks and two flamingos ----
        VOX.put(S, BOL.flamenco(), 33.3, -.42, 11.6, .09, 1); VOX.put(S, BOL.flamenco(), 33.8, -.42, 11.2, .08, 0); VOX.put(S, BOL.pato(), 35.4, -.17, 11.4, .1, 1); VOX.put(S, BOL.pato('#d8c49a'), 34.6, -.17, 12.3, .09, 3); VOX.put(S, BOL.pato(), 36, -.17, 11.8, .08, 2);
        for (const [x, z] of [[31.6, 10.5], [31.5, 12.4], [37.4, 10.6], [37.5, 12.5], [33.4, 9.6], [35.6, 13.4], [34.4, 13.5], [35.5, 9.5]]) deco(re(BCH.grass(), { '#9ab85a': '#6f9a4a', '#b9c86a': '#8fb85a' }), x, z, .1, 0, 0);
        // ---- straw and a few eucalyptus on the altiplano; jacarandas, molles and flowers in the valley ----
        for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
          const i = I(x, z); if (kind[i] !== K.GRASS || block[i] || rocky[i] || mark[i]) continue;
          const np = P1(x, z), f = noise(x * .24 + 3, z * .24 + 7), r = R(), jx = x + .5 + (R() - .5) * .3, jz = z + .5 + (R() - .5) * .3;
          if (x < 22) {
            const p = np ? .02 : f > .55 ? .3 : .09;
            if (r < p) { if (R() < .4) deco(BOL.eucalipto(), jx, jz, .12 + R() * .03, (R() * 4) | 0, 2); else deco(BOL.casa((R() * 8) | 0), jx, jz, .14, 0, 2); }
            else if (r < p + .02 && !np) deco(re(M.rock(), { [C.st]: '#b9a48a', [C.stL]: '#cdb89c', [C.stD]: '#9c8870' }), jx, jz, .09 + R() * .03, (R() * 4) | 0, 2);
            else if (r < p + .24) deco(BOL.paja(), x + .2 + R() * .6, z + .2 + R() * .6, .1, 0, 0);
          } else {
            const p = np ? .03 : f > .56 ? .3 : .08;
            if (r < p) { const t = R(), s = .1 + R() * .03; if (t < .36) deco(M.tree('#9b6cd9', '#b99aee', (R() * 2) | 0), jx, jz, s, (R() * 4) | 0, 2); else if (t < .74) deco(M.tree(R() < .5 ? C.leaf : C.leafD, C.leafL, (R() * 3) | 0), jx, jz, s, (R() * 4) | 0, 2); else if (t < .88) deco(BOL.eucalipto(), jx, jz, .12, 0, 2); else deco(M.bush(C.leaf, C.leafL), jx, jz, .1, 0, 1); }
            else if (r < p + .15) deco(M.flower(FL[(R() * 5) | 0]), x + .2 + R() * .6, z + .2 + R() * .6, .06, 0, 0);
          }
        }
      },
      extras(grp, anim) {
        const sign = (o, x, y, z, w, h, tilt = 0) => { const s = panel(w, h, signDraw(o)); s.mesh.position.set(x, y, z); s.mesh.rotation.x = -tilt; grp.add(s.mesh); };
        sign({ title: 'TERMINAL', sub: 'La Paz ⇄ Cochabamba · Sale cuando se llena', bg: '#1f5fa8', ink: '#ffffff', ink2: '#ffe14a', edge: '#ffd23d' }, 22.5, 1.1, 16.7, 2.5, .54);
        sign({ title: 'LA PAZ', sub: 'A 3.650 metros · Camina despacito', bg: '#d52b1e', ink: '#ffffff', ink2: '#d8ffd8', edge: '#007934' }, 17.5, .52, 19.96, 2.5, .6, .3);
        sign({ title: 'COCHABAMBA', sub: 'La capital del buen comer', bg: '#3fa9e0', ink: '#ffffff', ink2: '#fff3c4', edge: '#ffffff' }, 27.5, .52, 19.96, 2.5, .6, .3);
        sign({ title: 'BLOQUEO', sub: 'Hasta las últimas consecuencias (o hasta el almuerzo)', bg: '#f4f4ee', ink: '#c0392b', ink2: '#2a2d36', edge: '#c0392b' }, 1.3, 2.05, 5.5, 2.4, .5);
        sign({ title: 'BLOQUEO', sub: 'No hay paso. Ni modo', bg: '#f4f4ee', ink: '#c0392b', ink2: '#2a2d36', edge: '#c0392b' }, 42.7, 2.05, 23.5, 2, .5);
        sign({ title: 'SALTEÑAS', sub: 'Solo hasta el mediodía', bg: '#ffd23d', ink: '#c0392b', ink2: '#5a3a22' }, 16.5, .86, 25.02, 1.5, .36, .2);
        sign({ title: 'API CON PASTEL', sub: 'Para el frío', bg: '#7a2f8a', ink: '#ffffff', ink2: '#ffe3ef' }, 19, .86, 25.02, 1.5, .36, .2);
        sign({ title: 'SILPANCHO', sub: 'Más grande que el plato', bg: '#ffffff', ink: '#2f9a5a', ink2: '#55607a' }, 26, .86, 25.02, 1.5, .36, .2);
        sign({ title: 'CHICHARRÓN', sub: 'Domingos (y si sobra, lunes)', bg: '#e8842c', ink: '#ffffff', ink2: '#fff3c4' }, 28.5, .86, 25.02, 1.5, .36, .2);
        sign({ title: 'MOCOCHINCHI', sub: 'Bien frío', bg: '#c0392b', ink: '#ffffff', ink2: '#ffe14a' }, 31, .86, 25.02, 1.5, .36, .2);
        // the cable car: two ropes from El Alto down to the city, and cabins that go and come
        const A = new T.Vector3(5.5, 3.22, 1.5), B = new T.Vector3(17.5, 2.32, 8.5), D = B.clone().sub(A), len = D.length(), side = new T.Vector3(D.z, 0, -D.x).normalize().multiplyScalar(.2);
        const rope = new T.MeshBasicMaterial({ color: 0x3a3d46 }), cabs = [];
        for (const s of [-1, 1]) { const m = new T.Mesh(new T.BoxGeometry(.035, .035, len), rope); m.position.copy(A).add(B).multiplyScalar(.5).addScaledVector(side, s); m.lookAt(B.clone().addScaledVector(side, s)); grp.add(m); }
        ['#e23d3d', '#ffd23d', '#2f9a5a', '#e23d3d', '#ffd23d', '#2f9a5a'].forEach((c, k) => { const cab = VOX.mesh([[0, -.36, 0, .3, .26, .26, c], [0, -.28, 0, .31, .12, .27, '#bfe6ff'], [0, -.1, 0, .04, .1, .04, '#3a3d46'], [0, -.38, 0, .32, .03, .28, '#3a3d46']], 1); cab.userData = { o: k / 6, s: k & 1 ? 1 : -1 }; grp.add(cab); cabs.push(cab); });
        anim.push(t => { for (const c of cabs) { const u = c.userData; let k = (t * .035 + u.o) % 1; if (u.s < 0) k = 1 - k; c.position.copy(A).addScaledVector(D, k).addScaledVector(side, u.s); } });
      }
    },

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

    /* ================= Wall Street: the two subway lines cross downtown and meet on the avenue of the Exchange ================= */
    wallstreet: {
      name: 'Wall Street', tag: 'Con mercado', stars: 3, size: [44, 28], desc: 'Las dos líneas del metro se cruzan en pleno centro y se juntan frente a la Bolsa. El mercado cambia en cada oleada.',
      sky: ['#262a66', '#f2a476'], sun: [0xffd2a6, 2.1], hemi: [0xb6c4ff, 0x4a4252, 1.45], cloud: 0xf6cdc4, seed: 51, land: { pow: 5, noise: .1 },
      goal: { x: 39, z: 14 }, homes: { N: [35.5, 12.2], S: [35.5, 15.8] }, halfNames: ['norte', 'sur'], laneNames: { N: 'el norte', S: 'el sur' },
      force: [[0, 2, 3, 6], [0, 21, 3, 25]], fit: [[5, 6.2, 0], [39, 6.4, 1], [1, 6, 14], [42, 6, 26]],
      paths: {
        N: [[1.4, 4.5], [9.5, 4.5], [9.5, 9.5], [20.5, 9.5], [20.5, 20.5], [29.5, 20.5], [29.5, 14.5], [36.9, 14.5]],
        S: [[1.4, 23.5], [7.5, 23.5], [7.5, 18.5], [16.5, 18.5], [16.5, 15.5], [25.5, 15.5], [25.5, 6.5], [32.5, 6.5], [32.5, 13.5], [36.9, 13.5]]
      },
      swap: { s: 'oz', g: 'es', w: ['lc', 'be'], o: 'tf', b: 'in', h: 'bc', S: 'bu', t: 'au', B: 'WB', T: 'WT', K: 'WK', R: 'WR' }, tune: { hp: 1.1, fly: .8 }, market: 'stock',
      col: {
        path: ['#383b43', '#3d4048'], bed: '#444', dirt: ['#6a625c', '#726a63'], dirtRock: '#777', stone: STONE, plaza: '#cfc8b8', rock: () => '#888888',
        grass(x, z, i, a) { if (mark[i]) { const v = ((noise(x * .5 + 9, z * .5 + 3) - .5) * 22) | 0; return `rgb(${(a ? 96 : 86) + v},${(a ? 186 : 176) + v},${(a ? 78 : 70) + v})`; } return a ? '#b9bcc4' : '#aeb1ba'; }
      },
      // the park in the block inside the crossing, the plaza with the bull beside the Exchange
      park: [10, 11, 18, 14], plaza: [31, 16, 35, 19], bull: [33, 18],
      build() {
        const gx = this.goal.x, gz = this.goal.z, park = this.park, plaza = this.plaza, [bx, bz] = this.bull;
        for (let z = park[1]; z <= park[3]; z++) for (let x = park[0]; x <= park[2]; x++) if (kind[I(x, z)] === K.GRASS) mark[I(x, z)] = 1;
        eachPathCell((x, z, sx, sz, end) => { if (!end && (x + z) & 1) S.push([x + .5, -.058, z + .5, sx ? .5 : .08, .012, sx ? .08 : .5, '#e8c84a']); });
        // the exchange: steps, columns and a pediment facing the streets (unit 0.25)
        const CR = '#ebe4d2', CL = '#f6f1e3', CD = '#d6cfbd', ex = [[0, 0, 0, 17, 1, 17, '#cfc8b8'], [-8.8, 0, 0, 1.4, .55, 9, '#bdb6a6'], [1, 1, 0, 13, 9, 15, CR], [-6.4, 9, 0, 2.4, 1.2, 15.6, CD], [1.4, 10, 0, 12.4, .8, 15.6, '#b8b1a1'],
          [-6.6, 10.2, 0, 1.8, 1, 14, CR], [-6.6, 11.2, 0, 1.8, 1, 10, CR], [-6.6, 12.2, 0, 1.8, 1, 6, CR], [-6.6, 13.2, 0, 1.8, .8, 2.4, CR], [-5.45, 1, 0, .2, 5.4, 3, '#2b2f45'],
          [1, 10.8, 7.3, 10, 5.4, .6, '#15171d'], [1, 10.8, 7.3, 10.6, .4, .9, '#2a2d36'], [-8.4, 0, 6.6, .3, 10, .3, '#8a8f9c'], [-8.4, 0, -6.6, .3, 10, .3, '#8a8f9c'], [-8.4, 8.4, 5.6, .15, 1.5, 2, C.red], [-8.4, 8.4, -7.6, .15, 1.5, 2, C.blue]];
        for (let k = 0; k < 6; k++) { const z = -6 + k * 2.4; ex.push([-6.6, 1, z, 1.2, 8, 1.2, CL], [-6.6, 8.4, z, 1.6, .6, 1.6, CD], [-6.6, 1, z, 1.6, .5, 1.6, CD]); }
        VOX.put(S, ex, gx, 0, gz, .25, 0);
        for (const z of [-4.2, 4.2]) GL.push([gx - 5.45 * .25, .5, gz + z * .25, .04, 1, .4, '#ffe9a8']);
        for (let k = 0; k < 5; k++) GL.push([gx + (1 - 4 + k * 2) * .25, 1, gz + 7.5 * .25 + .01, .3, .9, .03, k & 1 ? '#ffe9a8' : '#ffd27a']);
        TK.push([gx - 6.4 * .25 - .31, 9.3 * .25, gz, .03, .18, 3.6, '#ffffff']);
        // subway entrances where the enemies come out
        for (const p of [this.paths.N[0], this.paths.S[0]]) { const z = p[1]; deco([[0, 0, -4, 1.2, 7, 1, '#1d5c3a'], [0, 0, 4, 1.2, 7, 1, '#1d5c3a'], [0, 7, 0, 4.4, 1, 10, '#1f8a4c'], [-1.8, 0, 0, .6, 7, 9, '#16181d'], [0, 0, 0, 3.4, .3, 7, '#2a2d36']], 1.05, z, .14, 0, 0); shut(1, Math.floor(z) - 1, 1, Math.floor(z) - 1); shut(1, Math.floor(z) + 1, 1, Math.floor(z) + 1); GL.push([1.38, 1.02, z, .05, .18, .9, '#eaf7ee'], [1.05, 1.16, z - .62, .16, .16, .16, '#5dff8a'], [1.05, 1.16, z + .62, .16, .16, .16, '#5dff8a']); }
        // park fountain and the plaza with the bull statue (the bull itself is added in extras)
        deco([[0, 0, 0, 6, 1.4, 6, C.st], [0, 1.4, 0, 4.6, .2, 4.6, '#4ab3fb'], [0, 1.4, 0, 1.2, 2.6, 1.2, C.stL], [0, 4, 0, 2.2, .4, 2.2, C.stL]], (park[0] + park[2] + 1) / 2, (park[1] + park[3] + 1) / 2, .14, 0, 2);
        shut(bx - 1, bz - 1, bx, bz); S.push([bx, 0, bz, 1.7, .45, 1.7, '#8a8f9c'], [bx, .45, bz, 1.4, .1, 1.4, '#a3a7b3']);
        const taxi = [[0, .6, 0, 3.4, 1.6, 7, '#f5c518'], [0, 2.2, -.3, 3, 1.4, 3.6, '#f5c518'], [0, 2.3, -.3, 3.1, 1, 3, '#2b3a55'], [1.7, 0, 2.2, .6, 1.2, 1.4, '#111111'], [-1.7, 0, 2.2, .6, 1.2, 1.4, '#111111'], [1.7, 0, -2.2, .6, 1.2, 1.4, '#111111'], [-1.7, 0, -2.2, .6, 1.2, 1.4, '#111111'], [0, 3.6, -.3, 1, .3, .6, '#ffffff'], [1, 1.3, 3.52, .7, .5, .1, '#fff6c0'], [-1, 1.3, 3.52, .7, .5, .1, '#fff6c0']];
        deco(taxi, plaza[0] + .5, plaza[3] - .4, .11, 1, 2); deco(taxi, plaza[2], plaza[1] + 1.5, .11, 0, 2); deco(re(taxi, { '#f5c518': '#3b6fd9' }), 4.5, 14.5, .11, 1, 2);
        // buildings: tall only where they hide nothing that matters
        const GLASS = ['#3a4a6b', '#4a5d82', '#2f3d5c', '#55657f', '#6b7a99', '#405878'], BRICK = ['#a8574a', '#c0825a', '#8a6a5a', '#d9c7a8', '#7d6f8a'], AWN = [C.red, '#1f8a4c', C.blue, '#e8842c'];
        const keep = new Uint8Array(N); for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) { const i = I(x, z); keep[i] = kind[i] === K.PATH || solid[i] || block[i] === 4 || near(x, z, 2, K.PATH) ? 1 : 0; }
        const busy = (x, z) => inb(x, z) && keep[I(x, z)], pz = [plaza[0] - 1, plaza[1] - 1, plaza[2] + 1, plaza[3] + 1];
        for (let z = 0; z < H - 1; z += 2) for (let x = (z & 2) ? 1 : 0; x < W - 1; x += 2) {
          let ok = true; const gap = hash(x, z) < .5 ? 1 : 2;
          for (let j = 0; j < 2 && ok; j++) for (let i = 0; i < 2; i++) { const c = I(x + i, z + j); if (kind[c] !== K.GRASS || block[c] || mark[c] || near(x + i, z + j, gap, K.PATH)) ok = false; }
          if (!ok || zone(x, z, pz) || zone(x + 1, z + 1, pz) || hash(x + 9, z + 5) < .14) continue;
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
        const gx = this.goal.x, gz = this.goal.z, [bx, bz] = this.bull;
        // gold bull on its pedestal
        const gold = { '#7a3f24': '#e0a528', '#5a2c18': '#b9831a', '#c99a78': '#f2c34a', '#efe6cf': '#ffe08a', '#ff3b30': '#ffe9a8', '#111': '#8a6212', '#3a1a14': '#8a6212', '#1c1612': '#b9831a' };
        const bull = VOX.withPal(gold, () => VOX.ENEMY.bull(false)); bull.scale.setScalar(.95); bull.position.set(bx, .55, bz); bull.rotation.y = -1.9; grp.add(bull);
        // tickers and the big board follow the market
        const tick = new T.Mesh(VOX.geo(TK), new T.MeshBasicMaterial({ color: 0x38e06a })); grp.add(tick);
        const arrowBoxes = [[0, -2.2, 0, 1.3, 2.4, .2, '#ffffff'], [0, .2, 0, 4, .8, .2, '#ffffff'], [0, 1, 0, 2.8, .8, .2, '#ffffff'], [0, 1.8, 0, 1.4, .8, .2, '#ffffff']];
        const arrow = new T.Mesh(VOX.geo(arrowBoxes, .25), new T.MeshBasicMaterial({ color: 0x38e06a })); arrow.position.set(gx + .25, 13.6 * .25, gz + 7.75 * .25); grp.add(arrow);
        const COL = { flat: 0xffc83d, bull: 0x38e06a, bear: 0xff8a3d, bubble: 0x7dff9a, crash: 0xff2a2a }; let state = 'flat';
        this.fx = { market(k) { state = k; const c = COL[k] || COL.flat; tick.material.color.set(c); arrow.material.color.set(c); arrow.rotation.z = k === 'bear' || k === 'crash' ? Math.PI : k === 'flat' ? Math.PI / 2 : 0; } };
        this.fx.market('flat');
        anim.push(t => { const b = state === 'crash' ? (Math.sin(t * 14) > 0 ? 1 : .25) : state === 'bubble' ? .8 + Math.sin(t * 8) * .2 : .88 + Math.sin(t * 2) * .12; tick.material.color.set(COL[state] || COL.flat).multiplyScalar(b); });
      }
    },

    /* ================= El Corporativo: an office floor where every problem walks to Human Resources ================= */
    corporativo: {
      name: 'El Corporativo', tag: 'Godínez', stars: 3, size: [44, 30],
      desc: 'Correos urgentes, fechas límite y juntas eternas bajan de los elevadores rumbo a Recursos Humanos. Cada oleada trae su clima laboral.',
      sky: ['#78aee3', '#eef5fb'], sun: [0xfffaf0, 2.2], hemi: [0xf4f8ff, 0x8a8f9c, 1.75], cloud: 0xffffff, seed: 91, land: { pow: 10, noise: .03, flat: 1 },
      goal: { x: 22, z: 25 }, goalH: 2.4, startH: 2, homes: { N: [18.5, 21.5], S: [25.5, 21.5] }, halfNames: ['ala oeste', 'ala este'],
      laneNames: { N: 'el elevador oeste', S: 'el elevador este' }, laneShort: { N: 'Oeste', S: 'Este' }, half: cx => cx < 22 ? 'N' : 'S',
      force: [[6, 0, 13, 3], [30, 0, 37, 3]], fit: [[9.5, 2.2, -.7], [34.5, 2.2, -.7], [22, 2.4, 27.4]],
      paths: {
        N: [[9.5, .7], [9.5, 5.5], [3.5, 5.5], [3.5, 12.5], [14.5, 12.5], [14.5, 7.5], [19.5, 7.5], [19.5, 18.5], [21.5, 18.5], [21.5, 22.9]],
        S: [[34.5, .7], [34.5, 5.5], [40.5, 5.5], [40.5, 12.5], [29.5, 12.5], [29.5, 7.5], [24.5, 7.5], [24.5, 18.5], [22.5, 18.5], [22.5, 22.9]]
      },
      flyTo: { N: [21.4, 22.6], S: [22.6, 22.6] },
      swap: { s: 'ml', g: ['bk', 'vi'], w: 'dl', o: 'br', b: 'ch', h: ['mc', 'rt'], S: 'pe', t: 'pr', B: 'OB', T: 'TE', K: 'OD', R: 'TC' }, tune: { hp: 1.3, fly: .85 },
      market: 'office', meeting: { every: 24, n: 2, t: 6 }, review: { name: 'Evaluación de desempeño', lv: ['Excelente', 'Cumple expectativas', 'Área de oportunidad'] },
      col: {
        path: ['#e6e8ec', '#d8dbe1'], bed: '#888888', dirt: ['#5d7ea8', '#55769f'], dirtRock: '#5d7ea8', stone: ['#c3c7cf', '#bcc0c8', '#4f6f99'], plaza: '#c79f74', rock: () => '#9aa0aa',
        grass(x, z, i, a) {
          const m = mark[i], v = ((noise(x * .6 + 9, z * .6 + 3) - .5) * 10) | 0;
          if (m === 1) return a ? '#43507a' : '#3d4970';            // meeting room carpet
          if (m === 2) return a ? '#efe9dc' : '#e1dacb';            // break room tiles
          if (m === 3) return a ? '#a8835e' : '#9c7853';            // the manager's parquet
          if (m === 4) return a ? '#7aa36a' : '#729b62';            // the wellness rug
          return `rgb(${(a ? 98 : 92) + v},${(a ? 112 : 106) + v},${(a ? 138 : 131) + v})`;   // carpet tiles
        }
      },
      build() {
        const g = this.goal, rooms = [], room = (a, m) => { rooms.push(a); for (let z = a[1]; z <= a[3]; z++) for (let x = a[0]; x <= a[2]; x++) if (inb(x, z) && kind[I(x, z)] === K.GRASS) { if (m) mark[I(x, z)] = m; } shut(a[0], a[1], a[2], a[3]); };
        const glassWall = (x0, z0, x1, z1, gap) => { // a low wall with glass on top, from (x0,z0) to (x1,z1), with an optional door gap [a, b] along it
          const along = x1 !== x0, a0 = along ? x0 : z0, a1 = along ? x1 : z1, segs = gap ? [[a0, gap[0]], [gap[1], a1]] : [[a0, a1]];
          for (const [p, q] of segs) { if (q - p < .05) continue; const m = (p + q) / 2, L = q - p, cx = along ? m : x0, cz = along ? z0 : m, w = along ? L : .1, d = along ? .1 : L;
            S.push([cx, 0, cz, w + (along ? 0 : .02), .32, d + (along ? .02 : 0), '#c9ccd4'], [cx, 1.12, cz, w + .04, .07, d + .04, '#9aa0aa']); GLS.push([cx, .32, cz, along ? L : .06, .8, along ? .06 : L, '#bfe6ff']); }
          for (const p of [a0, a1]) S.push([along ? p : x0, 0, along ? z0 : p, .1, 1.19, .1, '#9aa0aa']);
        };
        const wall = (x0, x1, z, h = 1.7, col = '#e9e7e1') => S.push([(x0 + x1) / 2, 0, z, x1 - x0, h, .14, col], [(x0 + x1) / 2, h, z, x1 - x0 + .04, .06, .2, '#c9ccd4']);
        // ---- the elevators where the trouble comes out ----
        for (const p of [this.paths.N[0], this.paths.S[0]]) {
          const ex = p[0], cx = Math.floor(ex);
          S.push([ex, -3, -.27, 2.5, 4.95, .9, '#d3d6dc'], [ex, 1.95, -.27, 2.7, .14, 1.04, '#aeb4bf'], [ex - .86, 0, .26, .5, 1.52, .14, '#aeb4bf'], [ex + .86, 0, .26, .5, 1.52, .14, '#aeb4bf'], [ex, 1.5, .26, 2.22, .3, .14, '#aeb4bf'], [ex, 0, .19, 1.24, 1.5, .02, '#2a2d36'], [ex, -.06, .45, 1.3, .02, .5, '#9aa0aa']);
          GL.push([ex, 1.56, .34, .5, .18, .03, '#ffb13d'], [ex + .86, .74, .34, .12, .18, .03, '#ffe9a8']);
          shut(cx - 1, 0, cx - 1, 0); shut(cx + 1, 0, cx + 1, 0);
        }
        deco(OFF.clock(), 11.5, .38, .1, 0, 2);
        // ---- the meeting room: glass walls, a long table and a TV on the back wall ----
        room([18, 0, 25, 3], 1);
        wall(18, 26, .07, 2.3, '#e3e1da'); glassWall(18, 4, 26, 4, [21.4, 22.6]); glassWall(18, 0, 18, 4); glassWall(26, 0, 26, 4);
        S.push([22, 0, 1.9, .3, .42, .9, '#55575f'], [22, .42, 1.9, 5.6, .07, 1.5, '#7a5a3e'], [22, .49, 1.9, 5.2, .01, 1.1, '#6b4a2e']);
        for (const x of [19.9, 21.3, 22.7, 24.1]) for (const [z, r] of [[.95, 2], [2.85, 0]]) deco(OFF.chair('#2a2d36'), x, z, .1, r, 0);
        for (const [x, z] of [[19.9, 1.6], [21.3, 2.2], [22.7, 1.6], [24.1, 2.2]]) S.push([x, .49, z, .26, .02, .34, '#f4f4ee']);
        for (const [x, z, c] of [[20.6, 1.5, '#ffffff'], [23.4, 2.3, '#e0433a'], [24.6, 1.6, '#4f8dff']]) S.push([x, .49, z, .09, .1, .09, c]);
        deco(OFF.plant(), 25.45, .55, .12, 0, 0); deco(OFF.plant(), 18.55, .55, .1, 0, 0);
        S.push([22, .33, .16, 2.4, 1.34, .1, '#16161b']);
        // ---- break room in the north-west corner ----
        room([0, 0, 7, 2], 2); for (let x = 0; x <= 7; x++) if (kind[I(x, 3)] === K.GRASS) mark[I(x, 3)] = 2;
        wall(1, 8, .07, 1.9, '#efe6d2');
        deco(OFF.coffee(), 2, .42, .1, 0, 0); deco(OFF.fridge(), 3.75, .4, .1, 0, 0); deco(OFF.cooler(), 4.7, .4, .1, 0, 0); deco(OFF.plant(), 6.5, .5, .1, 0, 0); deco(OFF.bin(), 7.5, .35, .1, 0, 0);
        deco(OFF.table('#ff8a3d'), 2, 1.9, .1, 0, 0); deco(OFF.table('#4f8dff'), 5.4, 1.8, .1, 0, 0);
        // ---- printers and the archive in the north-east corner ----
        room([36, 0, 43, 2]); wall(36, 43, .07, 1.9, '#e3e1da');
        deco(OFF.copier(), 37.4, .5, .1, 0, 0); deco(OFF.copier(), 39, .5, .1, 0, 0); for (const x of [40.45, 41.25, 42.05]) deco(OFF.cabinet(), x, .32, .1, 0, 0);
        deco(OFF.boxes(), 37.3, 1.9, .1, 0, 0); deco(OFF.boxes(), 38.3, 2.1, .1, 1, 0); deco(OFF.bin(), 36.4, .35, .1, 0, 0);
        for (let k = 0; k < 9; k++) S.push([38.2 + hash(k, 1) * 1.8, .01 + k * .004, 1.1 + hash(k, 2) * 1.2, .26, .01, .34, '#ffffff']);
        // ---- cubicles: rows of desks behind low partitions ----
        const SCR = ['#7dc4ff', '#8fe39a', '#e9f1ff', '#ffd27a', '#7dc4ff', '#b9a8ff'];
        const pods = (x0, x1, rows) => { for (const z of rows) { for (let x = x0; x <= x1; x++) deco(OFF.desk(SCR[(hash(x, z) * 6) | 0], hash(z, x) < .3 ? '#3b4a6b' : '#2a2d36'), x + .5, z + .5, .1, 0, 0); S.push([(x0 + x1 + 1) / 2, 0, z + .03, x1 - x0 + 1, .62, .06, '#8e9bb3'], [(x0 + x1 + 1) / 2, .62, z + .03, x1 - x0 + 1.04, .04, .1, '#c9ccd4']); for (const x of [x0, x1 + 1]) S.push([x, 0, z + .5, .06, .62, 1, '#8e9bb3']); } };
        room([12, 0, 16, 3]); wall(11, 17, .07, 1.7); pods(12, 16, [1, 3]);
        room([27, 0, 31, 3]); wall(27, 33, .07, 1.7); pods(27, 31, [1, 3]); deco(OFF.cooler(), 32.5, .4, .1, 0, 2);
        room([6, 7, 11, 10]); pods(6, 11, [7, 9]);
        room([32, 7, 37, 10]); pods(32, 37, [7, 9]);
        // ---- the wellness corner, ping-pong and table football ----
        room([1, 15, 7, 19], 4);
        deco(OFF.tv(), 4, 15.35, .1, 0, 0); deco(OFF.sofa('#4f6dc9'), 4, 17.7, .1, 2, 0); deco(OFF.beanbag('#ff6fae'), 1.8, 16.6, .1, 1, 0); deco(OFF.beanbag('#ffc83d'), 6.3, 16.4, .1, 3, 0); deco(OFF.plant(), 1.5, 18.9, .12, 0, 0); deco(OFF.plant(), 6.6, 18.9, .12, 0, 0);
        room([11, 15, 13, 16]); deco(OFF.pingpong(), 12.5, 16, .1, 0, 0);
        room([30, 15, 31, 16]); deco(OFF.foosball(), 31, 16, .1, 0, 0);
        // ---- the manager's glass office, close to the camera ----
        room([9, 23, 16, 27], 3); glassWall(9, 23, 17, 23, [12.4, 13.6]); glassWall(9, 23, 9, 28); glassWall(17, 23, 17, 28); glassWall(9, 28, 17, 28);
        deco(OFF.bigDesk(), 13, 25.6, .1, 0, 0); deco(OFF.chair('#1a1a20', 1.25), 13, 26.65, .1, 0, 0); deco(OFF.chair('#55575f'), 12.3, 24.55, .1, 2, 0); deco(OFF.chair('#55575f'), 13.7, 24.55, .1, 2, 0);
        deco(OFF.plant(), 9.6, 27.4, .14, 0, 0); deco(OFF.plant(), 16.4, 23.6, .12, 0, 0); deco(OFF.cabinet(), 16.5, 26.8, .1, 3, 0); deco(OFF.cabinet(), 16.5, 27.35, .1, 3, 0);
        // ---- mandatory training, and the waiting room for job interviews ----
        room([34, 15, 41, 19]); deco(OFF.board(), 37.5, 15.25, .1, 0, 0);
        for (let r = 0; r < 3; r++) for (let k = 0; k < 5; k++) deco(OFF.chair(['#e23d3d', '#4f8dff', '#ffc83d'][(k + r) % 3], .8), 35.4 + k * 1.05, 16.6 + r * 1.05, .1, 0, 0);
        room([27, 23, 34, 27]); glassWall(27, 23, 35, 23, [30.4, 31.6]); glassWall(27, 23, 27, 28); glassWall(35, 23, 35, 28); glassWall(27, 28, 35, 28);
        for (let k = 0; k < 6; k++) deco(OFF.chair(k & 1 ? '#3b4a6b' : '#55575f', .9), 28 + k * .95, 26.9, .1, 0, 0);
        deco(OFF.vending(), 34.2, 24.2, .1, 3, 0); deco(OFF.cooler(), 34.3, 25.5, .1, 3, 0); deco(OFF.plant(), 27.6, 23.7, .12, 0, 0); S.push([29.6, 0, 25.4, 1.4, .3, .7, '#c9a46a'], [29.6, .3, 25.4, 1.5, .05, .8, '#b38a55'], [29.3, .35, 25.3, .4, .02, .3, '#e23d3d'], [29.9, .35, 25.5, .4, .02, .3, '#4f8dff']);
        // ---- Human Resources: an open-roof glass office with the reception desk ----
        glassWall(20, 23, 25, 23, [21, 23]); glassWall(20, 23, 20, 28); glassWall(25, 23, 25, 28); glassWall(20, 28, 25, 28);
        S.push([22, 1.12, 23, 2.2, .1, .14, '#9aa0aa'], [21, 0, 23, .12, 1.22, .12, '#9aa0aa'], [23, 0, 23, .12, 1.22, .12, '#9aa0aa'], [22, -.055, 22.55, 1.7, .01, .7, '#c0392b']);
        deco(OFF.reception(), 22.3, 24.4, .1, 2, 0); deco(OFF.chair('#ff5fa2'), 22.3, 25.2, .1, 0, 0);
        for (const z of [24.6, 25.4, 26.2]) deco(OFF.chair('#55575f', .9), 20.45, z, .1, 3, 0);
        deco(OFF.plant(), 24.45, 27.45, .13, 0, 0); deco(OFF.cooler(), 24.6, 23.6, .1, 3, 0); deco(OFF.cabinet(), 21.6, 27.6, .1, 2, 0); deco(OFF.cabinet(), 22.05, 27.6, .1, 2, 0); deco(OFF.cabinet(), 22.5, 27.6, .1, 2, 0);
        deco(OFF.complaints(), 24.5, 25.5, .1, 3, 0); deco(OFF.plant(), 20.5, 27.45, .12, 0, 0);
        S.push([20.45, 1.25, 23, .1, .7, .1, '#2a2d36'], [23.55, 1.25, 23, .1, .7, .1, '#2a2d36']);
        const post = (x, z, h) => S.push([x, 0, z, .08, h, .08, '#9aa0aa']);
        post(2.35, 14.95, 1.95); post(5.65, 14.95, 1.95); post(11.7, 23.05, 1.85); post(14.3, 23.05, 1.85); post(29.4, 23.05, 1.85); post(32.6, 23.05, 1.85); post(27.95, 23.42, 1.4); post(29.05, 23.42, 1.4);
        // ---- a glass railing around the open sides of the floor ----
        for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
          const i = I(x, z); if (!kind[i]) continue;
          for (const [dx, dz] of [[-1, 0], [1, 0], [0, 1]]) { const nx = x + dx, nz = z + dz; if (inb(nx, nz) && kind[I(nx, nz)]) continue;
            const ax = dx ? x + .5 + dx * .46 : x + .5, az = dz ? z + .5 + dz * .46 : z + .5;
            GLS.push([ax, 0, az, dx ? .05 : 1, .55, dx ? 1 : .05, '#cfeaff']); S.push([ax, .55, az, dx ? .07 : 1.01, .04, dx ? 1.01 : .07, '#aeb4bf']); }
        }
        // ---- plants, bins and boxes in the leftover corners, never right next to a corridor ----
        for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
          const i = I(x, z); if (kind[i] !== K.GRASS || block[i] || solid[i] || near(x, z, 1, K.PATH) || rooms.some(a => zone(x, z, [a[0] - 1, a[1] - 1, a[2] + 1, a[3] + 1]))) continue;
          if (x >= 20 && x <= 23 && z <= 18) continue;       // the strip between both lanes stays free for towers
          const r = R(), jx = x + .5 + (R() - .5) * .3, jz = z + .5 + (R() - .5) * .3;
          if (r < .07) deco(OFF.plant(), jx, jz, .1 + R() * .03, 0, 2); else if (r < .09) deco(OFF.bin(), jx, jz, .1, 0, 1); else if (r < .1) deco(OFF.boxes(), jx, jz, .1, (R() * 4) | 0, 2);
        }
        // the corridors get a soft line along the walls so they read as hallways
        eachPathCell((x, z, sx, sz, end) => { if (end) return; for (const s of [-1, 1]) { const ox = sz ? s * .47 : 0, oz = sx ? s * .47 : 0; const nx = x + Math.sign(ox), nz = z + Math.sign(oz); if (inb(nx, nz) && kind[I(nx, nz)] === K.PATH) continue; S.push([x + .5 + ox, -.059, z + .5 + oz, sx ? 1 : .05, .012, sx ? .05 : 1, '#b9bec8']); } });
      },
      extras(grp, anim) {
        const def = this, P = def.paths;
        // the elevator doors slide open while a wave is coming out
        const doorMat = new T.MeshLambertMaterial({ color: 0xc3c9d3 }), doors = [];
        for (const p of [P.N[0], P.S[0]]) for (const s of [-1, 1]) { const m = new T.Mesh(new T.BoxGeometry(.62, 1.5, .06), doorMat); m.position.set(p[0] + s * .31, .75, .24); m.castShadow = true; m.userData = { x: p[0], s }; grp.add(m); doors.push(m); }
        let open = 0;
        anim.push((t, dt) => { const S = G.S, want = S && S.mode === 'play' && S.waveActive ? 1 : 0; open += (want - open) * Math.min(1, dt * 3); for (const m of doors) m.position.x = m.userData.x + m.userData.s * (.31 + open * .6); });
        // signs with office jokes; they face the camera
        const sign = (o, x, y, z, w, h, tilt = 0) => { const s = panel(w, h, signDraw(o)); s.mesh.position.set(x, y, z); s.mesh.rotation.x = -tilt; grp.add(s.mesh); return s; };
        const NAVY = '#1f2a52', GOLD = '#ffc83d';
        sign({ title: 'RECURSOS HUMANOS', sub: 'Atendemos quejas de 9:00 a 9:15', bg: NAVY, ink: GOLD, ink2: '#ffffff', edge: GOLD }, 22, 1.62, 23.06, 3.6, .74, .28);
        sign({ title: 'SALA DE JUNTAS', sub: 'Esta junta pudo ser un correo', bg: '#ffffff', ink: NAVY, ink2: '#55607a' }, 22, 1.95, .16, 2.8, .56);
        sign({ title: 'CAFETERÍA', sub: 'Lava tu taza. Tu mamá no trabaja aquí.', bg: '#ffffff', ink: '#8a4a1a', ink2: '#55607a' }, 3.4, 1.45, .16, 3.2, .62);
        sign({ title: 'IMPRESIONES', sub: 'Sí, otra vez se atascó', bg: '#ffffff', ink: '#c0392b', ink2: '#55607a' }, 39.6, 1.45, .16, 2.8, .6);
        sign({ title: '¡AQUÍ SOMOS UNA FAMILIA!', sub: 'Por eso nadie se va a las 6', bg: '#ff6fae', ink: '#ffffff', ink2: '#ffe3ef' }, 14, 1.15, .16, 4.2, .66);
        sign({ title: 'PONTE LA CAMISETA', sub: '(la talla única es CH)', bg: '#3b6fd9', ink: '#ffffff', ink2: '#dfe8ff' }, 30, 1.15, .16, 4, .66);
        sign({ title: 'ZONA DE BIENESTAR', sub: 'Prohibido descansar en horario laboral', bg: '#2f7a4a', ink: '#ffffff', ink2: '#d9f5e2' }, 4, 1.62, 14.95, 3.4, .62, .2);
        sign({ title: 'GERENCIA', sub: 'Mi puerta siempre está abierta', bg: '#3a2a22', ink: GOLD, ink2: '#f1e2cf' }, 13, 1.55, 23.1, 2.8, .58, .25);
        sign({ title: 'CAPACITACIÓN OBLIGATORIA', sub: 'Hoy: cómo hacer juntas más largas', bg: '#ffffff', ink: '#c0392b', ink2: '#55607a' }, 37.5, 1.74, 15.18, 3.4, .6, .2);
        sign({ title: 'SALA DE ESPERA', sub: 'Llegue 15 min antes y espere 2 horas', bg: '#ffffff', ink: NAVY, ink2: '#55607a' }, 31, 1.55, 23.1, 3.4, .58, .25);
        const emp = panel(1.1, .9, (c, w, h) => { c.fillStyle = '#e8b84a'; c.fillRect(0, 0, w, h); c.fillStyle = '#fffdf6'; c.fillRect(w * .06, h * .07, w * .88, h * .86); c.fillStyle = NAVY; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 ${h * .13}px ${FONT}`; c.fillText('EMPLEADO DEL MES', w / 2, h * .17, w * .84);
          c.fillStyle = '#9fd3ff'; c.fillRect(w * .32, h * .27, w * .36, h * .42); c.fillStyle = '#e0b48f'; c.fillRect(w * .4, h * .36, w * .2, h * .2); c.fillStyle = '#4f8dff'; c.fillRect(w * .36, h * .56, w * .28, h * .13); c.fillStyle = '#16161b'; c.fillRect(w * .43, h * .42, w * .03, h * .04); c.fillRect(w * .54, h * .42, w * .03, h * .04);
          c.fillStyle = '#55607a'; c.font = `600 ${h * .11}px ${FONT}`; c.fillText('El becario (otra vez)', w / 2, h * .82, w * .84); });
        emp.mesh.position.set(28.5, .95, 23.4); emp.mesh.rotation.x = -.15; grp.add(emp.mesh);
        const relax = panel(1.5, .84, (c, w, h) => { c.fillStyle = '#1b3a2a'; c.fillRect(0, 0, w, h); c.fillStyle = '#7dffa8'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 ${h * .2}px ${FONT}`; c.fillText('PAUSA ACTIVA', w / 2, h * .3, w * .9); c.fillStyle = '#ffffff'; c.font = `600 ${h * .13}px ${FONT}`; c.fillText('Estírate… y regresa a trabajar', w / 2, h * .62, w * .9); c.fillStyle = '#7dffa8'; c.fillRect(w * .15, h * .8, w * .7 * .35, h * .06); c.strokeStyle = '#7dffa8'; c.lineWidth = 2; c.strokeRect(w * .15, h * .8, w * .7, h * .06); });
        relax.mesh.position.set(4, .84, 15.39); grp.add(relax.mesh);
        const board = panel(1.7, .9, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.strokeStyle = '#9aa0aa'; c.lineWidth = 3; c.strokeRect(1, 1, w - 2, h - 2); c.textAlign = 'left'; c.textBaseline = 'middle'; c.font = `700 ${h * .11}px ${FONT}`;
          const line = (col, pts, label, ly) => { c.strokeStyle = col; c.lineWidth = h * .035; c.beginPath(); pts.forEach(([x, y], k) => k ? c.lineTo(w * x, h * y) : c.moveTo(w * x, h * y)); c.stroke(); c.fillStyle = col; c.fillText(label, w * .08, h * ly); };
          line('#e23d3d', [[.1, .8], [.3, .7], [.5, .55], [.7, .38], [.92, .15]], 'Juntas', .1); line('#1f8a4c', [[.1, .3], [.3, .4], [.5, .5], [.7, .7], [.92, .86]], 'Productividad', .93); });
        board.mesh.position.set(37.5, .89, 15.29); grp.add(board.mesh);
        // the TV in the meeting room shows the office mood of the wave
        const MOOD = { dia: ['Día normal', '#ffc83d', 'Nada fuera de lo común. Por ahora.'], lunes: ['Lunes', '#ff9a5a', 'Nadie quería venir'], viernes: ['¡Viernes!', '#5fd24a', 'Todos se quieren ir temprano'], quincena: ['Quincena', '#5fd24a', '¡Cayó el pago!'],
          cafe: ['Café recién hecho', '#5fd24a', 'Todos trabajan más rápido'], sincafe: ['Se acabó el café', '#ff9a5a', 'Nadie está de humor'], home: ['Home office', '#7dc4ff', '¿Me escuchan? Estás en mute'], cierre: ['Cierre de mes', '#ffe14a', 'Dicen que esta vez sí cierran a tiempo'], auditoria: ['¡AUDITORÍA!', '#ff4a4a', 'Nadie cerró a tiempo'] };
        const tv = panel(2.24, 1.22, null); tv.mesh.position.set(22, 1, .225); grp.add(tv.mesh);
        let mood = 'dia', meetT = 0;
        const drawTv = () => tv.paint((c, w, h) => {
          const m = MOOD[mood] || MOOD.dia, meet = meetT > 0; c.fillStyle = meet ? '#3a1420' : '#10162c'; c.fillRect(0, 0, w, h); c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillStyle = '#9fb0d9'; c.font = `700 ${h * .11}px ${FONT}`; c.fillText(meet ? 'AHORA MISMO' : 'HOY EN LA OFICINA', w / 2, h * .17);
          c.fillStyle = meet ? '#ff6a6a' : m[1]; c.font = `800 ${h * .25}px ${FONT}`; c.fillText(meet ? 'JUNTA URGENTE' : m[0], w / 2, h * .45, w * .9);
          c.fillStyle = '#ffffff'; c.font = `600 ${h * .1}px ${FONT}`; c.fillText(meet ? 'Tus torres dejan de trabajar' : m[2], w / 2, h * .72, w * .92);
          c.fillStyle = meet ? '#ff6a6a' : m[1]; c.fillRect(w * .1, h * .86, w * .8, h * .03);
        });
        drawTv();
        this.fx = { market(k) { mood = k; meetT = 0; drawTv(); }, meeting() { meetT = 5; drawTv(); } };
        anim.push((t, dt) => { if (meetT > 0 && (meetT -= dt) <= 0) drawTv(); });
        // a few things that blink: the coffee machine, a jammed printer and the screens of the meeting room
        const blink = new T.Mesh(new T.BoxGeometry(.05, .05, .02), new T.MeshBasicMaterial({ color: 0xff3b30 })); blink.position.set(38.74, .66, .71); grp.add(blink);
        anim.push(t => { blink.visible = Math.sin(t * 6) > 0; });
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
  function placeSun() {
    if (!sun) return;
    const k = Math.max(W / 36, H / 24), sc = sun.shadow.camera;
    sun.position.set(W / 2 - 15 * k, 28 * k, H / 2 + 13 * k); sun.target.position.set(W / 2, 0, H / 2); sun.target.updateMatrixWorld();
    sc.left = -24 * k; sc.right = 24 * k; sc.top = 20 * k; sc.bottom = -20 * k; sc.far = 80 * k; sc.updateProjectionMatrix();
  }
  // In a big field the shadows follow the camera, so they stay as sharp as on a small island. The step is one
  // dot of the shadow map, so their edges do not crawl.
  const SUN = new T.Vector3(-15, 28, 13), sZ = SUN.clone().normalize(), sX = new T.Vector3(0, 1, 0).cross(sZ).normalize(), sY = sZ.clone().cross(sX);
  G.sunAt = function (x, z) {
    if (!sun) return; const sc = sun.shadow.camera, eu = 48 / sun.shadow.mapSize.x, ev = 40 / sun.shadow.mapSize.y;
    const u = x * sX.x + z * sX.z, v = x * sY.x + z * sY.z, du = Math.round(u / eu) * eu - u, dv = Math.round(v / ev) * ev - v;
    const tx = x + sX.x * du + sY.x * dv, ty = sX.y * du + sY.y * dv, tz = z + sX.z * du + sY.z * dv;
    sun.position.set(tx + SUN.x, ty + SUN.y, tz + SUN.z); sun.target.position.set(tx, ty, tz); sun.target.updateMatrixWorld();
    if (sc.right !== 24) { sc.left = -24; sc.right = 24; sc.top = 20; sc.bottom = -20; sc.far = 80; sc.updateProjectionMatrix(); }
  };
  G.loadMap = function (key) {
    if (key === 'desfiladero') key = 'cabos';   // the mountain road became the beach of Los Cabos
    if (!MAPS[key]) key = 'valle';
    def = MAPS[key]; def.key = key; def.fx = null; if (!def.half) def.half = (cx, cz) => cz < H / 2 ? 'N' : 'S';
    W = def.size ? def.size[0] : 36; H = def.size ? def.size[1] : 24; G.W = G.world.W = W; G.H = G.world.H = H;
    G.map = def; G.mapFx = null; placeSun();
    kind.fill(0); hgt.fill(0); block.fill(0); bridge.fill(0); rocky.fill(0); solid.fill(0); mark.fill(0); tower.fill(null);
    R = rng(def.seed || 11); S = []; GL = []; LQ = []; TK = []; FIRE = []; GLS = [];
    const g = def.goal, P = def.paths, m = def.land || {}, pw = m.pow || 3.2, na = m.noise === undefined ? .24 : m.noise, lq = def.liquid, c = def.col;
    for (const k in paths) delete paths[k];
    paths.N = mkPath(P.N); paths.S = P.S ? mkPath(P.S) : paths.N;
    const ft = def.flyTo;                     // where the flyers head to (straight over everything)
    paths.FN = mkPath([P.N[0], ft ? ft.N : [g.x - 2.1, g.z - (P.S ? .4 : 0)]]); paths.FS = P.S ? mkPath([P.S[0], ft ? ft.S : [g.x - 2.1, g.z + .4]]) : paths.FN;
    const hw = W / 2, hh = H / 2;
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) { const dx = Math.abs(x + .5 - hw) / (hw + .4), dz = Math.abs(z + .5 - hh) / (hh + .5); if (dx ** pw + dz ** pw + (noise(x * .33, z * .33) - .5) * na < 1) kind[I(x, z)] = K.GRASS; }
    for (const f of def.force || []) force(f[0], f[1], f[2], f[3]);
    force(Math.floor(g.x - 4), Math.floor(g.z - 4), Math.floor(g.x + 3), Math.floor(g.z + 3));
    eachPathCell((x, z) => { force(x - 1, z - 1, x + 1, z + 1); kind[I(x, z)] = K.PATH; });
    if (lq) for (const [x, z] of lq.cells()) { if (!inb(x, z)) continue; if (kind[I(x, z)] === K.PATH) bridge[I(x, z)] = 1; else kind[I(x, z)] = K.WATER; }
    for (let z = Math.floor(g.z - 2.25); z <= Math.floor(g.z + 2.24); z++) for (let x = Math.floor(g.x - 2.25); x <= Math.floor(g.x + 2.24); x++) if (inb(x, z) && kind[I(x, z)] !== K.PATH) { block[I(x, z)] = 1; solid[I(x, z)] = 1; }
    for (const k in def.homes) { const h = def.homes[k], i = I(Math.floor(h[0]), Math.floor(h[1])); if (kind[i] === K.GRASS) block[i] = 4; }
    def.build();
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) if (bridge[I(x, z)] === 1) {   // (2: a field draws its own)
      for (let i = 0; i < 4; i++) S.push([x + .125 + i * .25, -.12, z + .5, .23, .12, 1.14, lq.type === 'lava' ? (i & 1 ? '#2a2529' : '#3a3338') : i & 1 ? C.wood : C.woodL]);
      for (const dz of [-.56, .56]) S.push([x + .5, .3, z + .5 + dz, 1, .07, .07, C.woodD], [x + .08, -.1, z + .5 + dz, .1, .5, .1, C.woodD], [x + .92, -.1, z + .5 + dz, .1, .5, .1, C.woodD]);
    }
    // terrain columns that taper underneath like a floating island
    const de = new Int16Array(N).fill(99), q = [], fl = m.flat;
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) { if (!kind[I(x, z)]) continue; let e = x === 0 || z === 0 || x === W - 1 || z === H - 1; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (inb(x + a, z + b) && !kind[I(x + a, z + b)]) e = true; if (e) { de[I(x, z)] = 0; q.push([x, z]); } }
    while (q.length) { const [x, z] = q.shift(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + a, nz = z + b; if (inb(nx, nz) && kind[I(nx, nz)] && de[I(nx, nz)] > de[I(x, z)] + 1) { de[I(nx, nz)] = de[I(x, z)] + 1; q.push([nx, nz]); } } }
    const px0 = Math.floor(g.x - 2), px1 = Math.floor(g.x + 2), pz0 = Math.floor(g.z - 2), pz1 = Math.floor(g.z + 2);
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
      const i = I(x, z), k = kind[i]; if (!k) continue;
      const wet = k === K.WATER || bridge[i], h = hgt[i], top = wet ? -.5 : k === K.PATH ? -.06 : h * .5, a = (x + z) & 1;
      const col = wet ? (typeof c.bed === 'function' ? c.bed(x, z, a) : c.bed) : k === K.PATH ? c.path[a] : rocky[i] ? c.rock(h, a, x, z) : x >= px0 && x <= px1 && z >= pz0 && z <= pz1 ? c.plaza : c.grass(x, z, i, a);
      S.push([x + .5, top - .28, z + .5, 1, .28, 1, col]);
      if (m.thin && de[i] > 1 && !wet && !(x > 0 && kind[i - 1] === K.WATER) && !(x < W - 1 && kind[i + 1] === K.WATER) && !(z > 0 && kind[i - MW] === K.WATER) && !(z < H - 1 && kind[i + MW] === K.WATER)) continue;
      const d = fl ? 3 : 1.5 + Math.min(de[i], 6) * .9 + noise(x * .4 + 20, z * .4 + 20) * 1.8 + (hash(x + 3, z + 9) > .9 ? 1.6 : 0), yd = fl ? -1.05 : -Math.min(d, .9 + noise(x * .7, z * .7) * .7);
      S.push([x + .5, yd, z + .5, 1, top - .28 - yd, 1, rocky[i] ? c.dirtRock : c.dirt[a]]);
      if (d > -yd) { const mid = fl ? -2.1 : (yd - d) / 2; S.push([x + .5, mid, z + .5, 1, yd - mid, 1, c.stone[a]], [x + .5, -d, z + .5, 1, mid + d, 1, c.stone[2]]); }
      if (wet) LQ.push([x + .5, -.5, z + .5, 1, .34, 1, typeof lq.col === 'function' ? lq.col(x, z, a) : lq.col[a]]);
    }
    // meshes
    if (mapGroup) { scene.remove(mapGroup); mapGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.map) o.material.map.dispose(); if (o.material && o.material !== VOX.MAT && o.material.dispose) o.material.dispose(); }); }
    const grp = mapGroup = new T.Group(); scene.add(grp);
    if (W > 60) { const B = {}; for (const b of S) { const k = ((b[0] / 19) | 0) + ',' + ((b[2] / 19) | 0); (B[k] || (B[k] = [])).push(b); } for (const k in B) grp.add(VOX.mesh(B[k], 1)); } else grp.add(VOX.mesh(S, 1));
    const anim = G.anim = baseAnim.slice();
    if (GL.length) grp.add(new T.Mesh(VOX.geo(GL), new T.MeshBasicMaterial({ vertexColors: true })));
    if (GLS.length) { const gm = new T.Mesh(VOX.geo(GLS), new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: .32, depthWrite: false })); gm.renderOrder = 2; grp.add(gm); }
    if (LQ.length) {
      const lava = lq.type === 'lava', mat = lava ? new T.MeshBasicMaterial({ vertexColors: true }) : new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: lq.opacity || .84 });
      const mesh = new T.Mesh(VOX.geo(LQ), mat); mesh.receiveShadow = !lava; grp.add(mesh);
      anim.push(t => { if (lava) mat.color.setScalar(.84 + Math.sin(t * 2.2) * .14); else mesh.position.y = Math.sin(t * 1.6) * .015; });
      const streaks = [], white = new T.MeshBasicMaterial({ color: lava ? 0xffe08a : 0xffffff, transparent: true, opacity: .8 });
      for (const f of def.falls || []) {
        const fall = new T.Mesh(new T.BoxGeometry(f.w, 7, .22), new T.MeshBasicMaterial({ color: f.col || (lava ? 0xff8a2a : 0x8fd4ff), transparent: true, opacity: lava ? .92 : .7 })); fall.position.set(f.x, -3.66, H + .1); grp.add(fall);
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
    G.cam = { yaw: -0.32, pitch: 0.84, zoom: 1, tx: W / 2, ty: 0, tz: H / 2 + .4, base: 60, shake: 0, homeZ: H / 2 + .4 };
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
      camera.position.set(c.tx + d * Math.sin(c.yaw) * cp + sx, (c.ty || 0) + d * Math.sin(c.pitch) + sy, c.tz + d * Math.cos(c.yaw) * cp);
      camera.lookAt(c.tx + sx, (c.ty || 0) + sy, c.tz); camera.updateMatrixWorld();
    };
    const v = new T.Vector3(); let homeZ = H / 2 + .4;
    const pts = G.fitPts = () => { const P = def.paths, o = [[1, 0, 1], [W - 1, 0, 1], [1, 0, H], [W - 1, 0, H], [def.goal.x, def.goalH || 5.6, def.goal.z]]; for (const k of ['N', 'S']) if (P[k]) o.push([P[k][0][0], def.startH || 3.4, P[k][0][1]]); return o.concat(def.fit || []); };
    function fitOnce() {
      const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
      if (camera.view && camera.view.enabled) camera.clearViewOffset();   // the menu shifts the view; fitting uses the plain one
      renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
      const c = G.cam, z0 = c.zoom, tx = c.tx, tz = c.tz, yaw = c.yaw, pitch = c.pitch, ty = c.ty; c.zoom = 1; c.tx = W / 2; c.tz = homeZ; c.yaw = -0.32; c.pitch = .84; c.ty = 0;
      const top = 1 - 2 * (h < 500 ? 40 : 52) / h, bot = -1 + 2 * (h < 500 ? 62 : 104) / h, P = pts();
      let lo = 12, hi = 320;
      for (let k = 0; k < 22; k++) {
        c.base = (lo + hi) / 2; G.updateCamera(); let ok = true;
        for (const [x, y, z] of P) { v.set(x, y, z).project(camera); if (Math.abs(v.x) > .97 || v.y > top || v.y < bot) ok = false; }
        if (ok) hi = c.base; else lo = c.base;
      }
      c.base = hi; c.zoom = z0; c.tx = tx; c.tz = tz; c.yaw = yaw; c.pitch = pitch; c.ty = ty; G.updateCamera();
      return [top, bot];
    }
    G.fitCamera = function () {
      const c = G.cam, keep = [c.zoom, c.tx, c.tz, c.yaw, c.pitch, c.ty], P = pts(); c.homeZ = H / 2 + .4;
      for (let k = 0; k < 3; k++) {
        homeZ = c.homeZ; const [top, bot] = fitOnce(); c.zoom = 1; c.tx = W / 2; c.tz = c.homeZ; c.yaw = -0.32; c.pitch = .84; c.ty = 0; G.updateCamera();
        let lo = 9, hi = -9; for (const [x, y, z] of P) { v.set(x, y, z).project(camera); lo = Math.min(lo, v.y); hi = Math.max(hi, v.y); }
        c.homeZ -= ((hi + lo) / 2 - (top + bot) / 2) * c.base * Math.tan(13 * Math.PI / 180) / Math.sin(c.pitch) * .9;
      }
      homeZ = c.homeZ; fitOnce(); c.zoom = keep[0]; c.tx = keep[1]; c.tz = keep[2]; c.yaw = keep[3]; c.pitch = keep[4]; c.ty = keep[5]; G.updateCamera();
    };
    G.loadMap('valle'); G.cam.tz = G.cam.homeZ; G.updateCamera();
  };
})();
