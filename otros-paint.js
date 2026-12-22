/* Paintball (Beta): capture the flag between two sides, on four huge fields shaped like a U (the flags
   do not face each other). Each side is one, two or three: Lucho, Yorka and painters that the machine moves.
   Three hits and you are out for a moment. Every shot leaves paint: on your colour you run faster, on the
   other one slower. */
(function () {
  'use strict';
  const A = G.arc, Wd = G.world, clamp = A.clamp, rnd = A.rnd, hyp = A.hyp, wrap = A.wrap, T = THREE;
  const WIN = 3, TIME = 420, TURF = 240, MAG = 8, RNG = 10.5, SP = 19, RATE = .45, ROLL = 4.5, OUT = 4;
  const BOT = { easy: { react: .75, err: .34, sp: .82, gl: 0 }, normal: { react: .5, err: .2, sp: .93, gl: .5 }, hard: { react: .3, err: .1, sp: 1, gl: 1 } };
  const FIELDS = [{ k: 'campo', map: 'arena_paint', name: 'El Campo' }, { k: 'wallst', map: 'arena_paint2', name: 'Wall Street' }, { k: 'oficina', map: 'arena_paint3', name: 'El Corporativo' }, { k: 'olimpo', map: 'arena_paint4', name: 'El Olimpo' }];
  const POW = { rapid: ['Ráfaga', '#ffc83d'], shield: ['Escudo', '#7fe3ff'], turbo: ['Turbo', '#6fe04a'], triple: ['Triple', '#c58bff'], heal: ['Curación', '#ff7a7a'], big: ['Bolotas', '#ff9a3d'], camo: ['Camuflaje', '#58c06a'] }, PK = Object.keys(POW);
  // The two sides: blue against pink, or (the two of them together) purple against the machine's orange.
  const SIDES = { duo: { c: ['#4f8dff', '#ff5fa2'], n: ['Azul', 'Rosa'], f: ['azul', 'rosa'] }, coop: { c: ['#9b6bff', '#ff8a3d'], n: ['Morado', 'Naranja'], f: ['morada', 'naranja'] } };
  const NICK = [['Brocha', 'Pincel', 'Rodillo'], ['Mancha', 'Gota', 'Tinta']], SLOT = [[-1.4, 0], [0, 1.4], [1.4, 0]];
  const COL = ['#4f8dff', '#ff5fa2'], TN = ['Azul', 'Rosa'], FN = ['azul', 'rosa'], SHADE = [[], []];
  function setSides(mode) { const s = mode === 'coop' ? SIDES.coop : SIDES.duo; for (const t of [0, 1]) { COL[t] = s.c[t]; TN[t] = s.n[t]; FN[t] = s.f[t]; SHADE[t] = [s.c[t], VOX.mixC(s.c[t], '#000000', .09), VOX.mixC(s.c[t], '#ffffff', .16)]; } }
  let S = null, streak = 0, fun = null;
  // The kind of match: flags (the one of always), or a paint war: no flags, four minutes, and the side with more
  // of the field in its colour wins. There you paint as you walk, and whoever you tag leaves a big stain of yours.
  const turf = () => S.type === 'turf';
  const board = () => TN[0] + ' ' + (turf() ? S.pc[0] + '%' : S.score[0]) + ' — ' + (turf() ? S.pc[1] + '%' : S.score[1]) + ' ' + TN[1];

  /* ---------- paint on the ground ---------- */
  let cv, ctx, tex, plane, grid, GW, GH, tot, cnt;
  const hash = (x, z) => { let h = (x * 374761393 + z * 668265263) | 0; h = (h ^ (h >> 13)) * 1274126177; return ((h ^ (h >> 16)) >>> 0) / 4294967296; };
  function paintInit() {
    GW = G.W * 4; GH = G.H * 4; grid = new Uint8Array(GW * GH); cnt = [0, 0]; tot = 0;
    for (let z = 0; z < G.H; z++) for (let x = 0; x < G.W; x++) if (A.free(x, z)) tot += 16;
    cv = document.createElement('canvas'); cv.width = GW; cv.height = GH; ctx = cv.getContext('2d');   // one dot for each quarter of a tile
    tex = new T.CanvasTexture(cv); tex.magFilter = T.NearestFilter; tex.minFilter = T.LinearFilter; tex.generateMipmaps = false; if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
    plane = new T.Mesh(new T.PlaneGeometry(G.W, G.H), new T.MeshLambertMaterial({ map: tex, transparent: true, depthWrite: false })); plane.rotation.x = -Math.PI / 2; plane.position.set(G.W / 2, .045, G.H / 2); plane.receiveShadow = true; plane.renderOrder = 1; A.group().add(plane);
  }
  function splat(x, z, team, r, by) {
    if (!grid) return; let got = 0; const g0 = Math.floor((x - r) * 4), g1 = Math.ceil((x + r) * 4), h0 = Math.floor((z - r) * 4), h1 = Math.ceil((z + r) * 4);
    for (let gz = h0; gz <= h1; gz++) for (let gx = g0; gx <= g1; gx++) {
      if (gx < 0 || gz < 0 || gx >= GW || gz >= GH || !A.free(gx >> 2, gz >> 2)) continue;
      const d = hyp((gx + .5) / 4 - x, (gz + .5) / 4 - z), n = hash(gx, gz); if (d > r * (.72 + n * .42)) continue;
      const i = gz * GW + gx, old = grid[i]; if (old === team + 1) continue; if (old) cnt[old - 1]--; grid[i] = team + 1; cnt[team]++; got++;
      ctx.fillStyle = SHADE[team][n < .33 ? 0 : n < .66 ? 1 : 2]; ctx.fillRect(gx, gz, 1, 1);
    }
    tex.needsUpdate = true; if (by && S && S.st[by]) S.st[by].p += got;   // how much each one painted, for the end of the match
  }
  const paintAt = (x, z) => { const gx = Math.floor(x * 4), gz = Math.floor(z * 4); return grid && gx >= 0 && gz >= 0 && gx < GW && gz < GH ? grid[gz * GW + gx] : 0; };
  const pct = t => tot ? Math.round(cnt[t] / tot * 1000) / 10 : 0;

  /* ---------- who is who ---------- */
  const base = t => ({ x: G.map.bases[t][0], z: G.map.bases[t][1] });
  const spot = h => { const b = base(h.team), s = SLOT[h.slot % 3]; return [b.x + s[0] * (h.team ? -1 : 1), b.z + s[1]]; };
  const carries = h => S.flags[1 - h.team].car === h.id;
  // tall grass: the other side does not see you from afar, unless you shoot or carry the flag
  const inBush = h => { const b = G.map.bush, cx = Math.floor(h.x), cz = Math.floor(h.z); return !!(b && Wd.inb(cx, cz) && b[Wd.I(cx, cz)]); };
  const hidden = (h, t) => h.alive && (inBush(h) || h.camo > 0) && A.t - h.shotT > 1.3 && !carries(h) && !A.heroes.some(o => o.team === t && o.alive && hyp(o.x - h.x, o.z - h.z) < 2.8);
  // how far one of the other side is, if h could paint them right now (0 if not)
  const inReach = (h, f) => { if (!f || f.team === h.team || !f.alive || hidden(f, h.team)) return 0; const d = hyp(f.x - h.x, f.z - h.z); return d > RNG + .4 || d < .25 || !A.los(h.x, h.z, f.x, f.z) ? 0 : d; };
  function target(h) { let best = null, bd = 99; for (const f of A.heroes) { const d = inReach(h, f); if (d && d < bd) { bd = d; best = f; } } return best; }

  /* ---------- a little help with the aim ---------- */
  // If one of the other side is near where you point (and in sight), the shot goes at them, leading them a bit.
  // A thumb on a glass stick gets a wider cone than a mouse.
  let aimLock = null;
  function aim(h, a) {
    aimLock = null; if (h.bot) return a; let best = null, bo = 9, bc = 0;
    for (const f of A.heroes) {
      const d = inReach(h, f); if (!d) continue;
      const t = d / SP * .9, off = wrap(Math.atan2(f.x + f.vx * t - h.x, f.z + f.vz * t - h.z) - a), cone = (h.tch ? .55 : .2) + Math.min(.3, .8 / d);
      if (Math.abs(off) < cone && Math.abs(off) < Math.abs(bo)) { best = f; bo = off; bc = cone; }
    }
    if (!best) return a;
    aimLock = best; return a + bo * (h.tch ? 1 : Math.min(1, (bc - Math.abs(bo)) / (bc * .4)));   // a thumb gets the whole correction, a mouse less of it near the edge
  }
  // A quick tap shoots by itself: straight at the nearest of the other side in sight (it leads a runner only
  // halfway, so a careful aim is still better), or else to where the hero looks.
  function tapAim(h) { const f = target(h); if (!f) return h.ang; const t = hyp(f.x - h.x, f.z - h.z) / SP * .5; return Math.atan2(f.x + f.vx * t - h.x, f.z + f.vz * t - h.z); }
  // The band that shows where the paint will go, with a dot where it lands; they turn gold when the help has
  // found someone. On a phone, a ring under them says that a tap would go at them.
  let aimL = null, aimD = null, lockR = null;
  function aimInit() {
    aimL = new T.Mesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .3, depthWrite: false })); aimL.visible = false; aimL.renderOrder = 3; A.group().add(aimL);
    aimD = new T.Mesh(new T.RingGeometry(.1, .2, 14), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .9, side: T.DoubleSide, depthWrite: false })); aimD.rotation.x = -Math.PI / 2; aimD.visible = false; aimD.renderOrder = 3; A.group().add(aimD);
    lockR = new T.Mesh(new T.RingGeometry(.5, .64, 4), new T.MeshBasicMaterial({ color: 0xffd23d, transparent: true, opacity: .95, side: T.DoubleSide, depthWrite: false })); lockR.rotation.x = -Math.PI / 2; lockR.visible = false; lockR.renderOrder = 3; A.group().add(lockR);
  }
  function aimView() {
    const h = A.my, live = h && h.alive && A.wait <= 0 && !A.over, show = live && A.inp.aim; aimL.visible = aimD.visible = !!show; lockR.visible = false; if (!live) return;
    if (!show) { const f = h.tch ? target(h) : null; if (f) { lockR.visible = true; lockR.position.set(f.x, .1, f.z); lockR.rotation.z = A.t * 1.2; lockR.material.color.set(0xffffff); lockR.material.opacity = .5 + Math.sin(A.t * 6) * .15; } return; }
    const a = aim(h, Math.atan2(h.ax, h.az)), lock = aimLock, sx = Math.sin(a), sz = Math.cos(a); let L = .4;
    while (L < RNG) { const cx = Math.floor(h.x + sx * L), cz = Math.floor(h.z + sz * L); if (!Wd.inb(cx, cz)) break; const i = Wd.I(cx, cz); if (Wd.solid[i] || Wd.hgt[i] || (A.occ[i] && A.occ[i].wall)) break; L += .2; }
    if (lock) L = Math.min(L, Math.max(.6, hyp(lock.x - h.x, lock.z - h.z)));
    const c = lock ? 0xffd23d : 0xffffff, ready = h.cd <= 0 && h.ammo > 0 && h.rel <= 0;
    aimL.position.set(h.x + sx * (L + .4) / 2, .5, h.z + sz * (L + .4) / 2); aimL.rotation.y = a; aimL.scale.set(lock ? .15 : .11, .02, Math.max(.05, L - .4));
    aimL.material.color.set(c); aimL.material.opacity = (lock ? .7 : .42) * (ready ? 1 : .55);
    aimD.position.set(h.x + sx * L, .5, h.z + sz * L); aimD.material.color.set(c); aimD.scale.setScalar(lock ? 1.3 : 1);
    if (lock) { lockR.visible = true; lockR.position.set(lock.x, .1, lock.z); lockR.rotation.z = A.t * 2.5; lockR.material.color.set(0xffd23d); lockR.material.opacity = .95; }
  }

  /* ---------- the little map in the corner ---------- */
  let mm = null, mctx, mbg; const MK = 2;
  function miniInit() {
    const W = G.W, H = G.H, bush = G.map.bush; mm = document.createElement('canvas'); mm.id = 'pbMap'; mm.width = W * MK; mm.height = H * MK; document.getElementById('arc').appendChild(mm); mctx = mm.getContext('2d');
    mbg = document.createElement('canvas'); mbg.width = mm.width; mbg.height = mm.height; const c = mbg.getContext('2d');
    const col = G.map.col, mini = G.map.mini || { wall: '#f1ead9', low: '#b79a72' };
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) { const i = Wd.I(x, z), k = Wd.kind[i]; if (!k) continue; c.fillStyle = k === Wd.K.WATER ? '#3f9fd0' : Wd.solid[i] || Wd.hgt[i] ? mini.wall : Wd.block[i] === 7 ? mini.low : bush && bush[i] ? '#2c7a40' : k === Wd.K.PATH ? col.path[0] : col.grass(x, z, i, 0); c.fillRect(x * MK, z * MK, MK, MK); }
    for (const t of [0, 1]) { const b = base(t); c.globalAlpha = .7; c.fillStyle = COL[t]; c.fillRect((b.x - 3.5) * MK, (b.z - 3.5) * MK, 7 * MK, 7 * MK); c.globalAlpha = 1; }
  }
  function miniDraw() {
    if (!mm) return; const c = mctx, me = A.my, blink = Math.floor(A.t * 4) % 2; c.clearRect(0, 0, mm.width, mm.height); c.drawImage(mbg, 0, 0);
    if (turf() && cv) { c.globalAlpha = .82; c.drawImage(cv, 0, 0, mm.width, mm.height); c.globalAlpha = 1; }   // in a paint war the little map shows who has painted what
    for (const th of A.things) if (th.alive) { c.fillStyle = '#ffffff'; c.fillRect(th.cx * MK, th.cz * MK, MK, MK); }
    for (const p of S.pads) if (p.k) { c.fillStyle = POW[p.k][1]; c.fillRect(p.x * MK - 2, p.z * MK - 2, 4, 4); }
    for (const h of A.heroes) {
      if (!h.alive || (h.team !== me.team && hidden(h, me.team))) continue;
      c.beginPath(); c.arc(h.x * MK, h.z * MK, h === me ? 5.4 : 4.2, 0, 6.2832); c.fillStyle = COL[h.team]; c.fill(); c.lineWidth = h === me ? 2.4 : 1.6; c.strokeStyle = h === me ? '#ffffff' : '#141a36'; c.stroke();
    }
    for (const f of S.flags) {
      if (turf()) break; const home = !f.car && !(f.away > 0); if (!home && blink) continue; const x = f.x * MK, z = f.z * MK;
      c.fillStyle = '#ffffff'; c.fillRect(x - 1, z - 12, 2, 13); c.fillStyle = COL[f.team]; c.fillRect(x + 1, z - 12, 9, 7); c.strokeStyle = home ? '#141a36' : '#ffffff'; c.lineWidth = 1.4; c.strokeRect(x + 1, z - 12, 9, 7);
    }
  }

  /* ---------- arrows at the edge of the screen: where the flag is, where home is ---------- */
  let arrs = null; const v3 = new T.Vector3();
  function arrInit() { arrs = [0, 1].map(i => { const e = document.createElement('div'); e.className = 'pbArr' + (i ? ' alert' : ''); e.innerHTML = '<i></i><b></b>'; e.style.display = 'none'; document.getElementById('arc').appendChild(e); return e; }); }
  function arrow(e, x, z, col, label) {
    const w = innerWidth, hh = innerHeight, cam = G.cam, mx = 50, top = 84, bot = hh - (hh > w ? 262 : 150);
    v3.set(x, .8, z).applyMatrix4(G.camera.matrixWorldInverse); const front = v3.z < 0; v3.applyMatrix4(G.camera.projectionMatrix);
    const sx = (v3.x * .5 + .5) * w, sy = (-v3.y * .5 + .5) * hh;
    if (front && sx > mx && sx < w - mx && sy > top && sy < bot) { e.style.display = 'none'; return; }
    const dx = x - cam.tx, dz = (z - cam.tz) * .8, cx = w / 2, cy = (top + bot) / 2, k = Math.min((w / 2 - mx) / Math.max(1e-6, Math.abs(dx)), ((bot - top) / 2) / Math.max(1e-6, Math.abs(dz)));
    e.style.display = ''; e.style.transform = `translate(${Math.round(cx + dx * k)}px,${Math.round(cy + dz * k)}px)`; e.firstChild.style.transform = `rotate(${Math.atan2(dz, dx).toFixed(2)}rad)`; e.style.setProperty('--c', col);
    if (e.lastChild.textContent !== label) e.lastChild.textContent = label;
  }
  function arrView() {
    const me = A.my; if (!arrs || !me || A.over || turf()) { if (arrs) for (const e of arrs) e.style.display = 'none'; return; }
    const mine = S.flags[me.team], theirs = S.flags[1 - me.team], b = base(me.team), far = (x, z) => ' · ' + Math.round(hyp(x - me.x, z - me.z));
    if (theirs.car === me.id) arrow(arrs[0], b.x, b.z, COL[me.team], 'Tu base' + far(b.x, b.z));
    else { const c = theirs.car ? A.get(theirs.car) : null; arrow(arrs[0], theirs.x, theirs.z, COL[1 - me.team], (c ? 'La lleva ' + c.name : 'Bandera') + far(theirs.x, theirs.z)); }
    if (mine.car || mine.away > 0) arrow(arrs[1], mine.x, mine.z, COL[me.team], (mine.car ? '¡Se la llevan!' : 'Tu bandera') + far(mine.x, mine.z)); else arrs[1].style.display = 'none';
  }

  /* ---------- flags and power-ups ---------- */
  function flagMesh(team) { const g = new T.Group(), p = A.box(.07, 1.5, .07, '#e9e2d0'), c = A.box(.56, .36, .05, COL[team], new T.Color(COL[team]).multiplyScalar(.3).getHex()), b = A.box(.3, .08, .3, '#8a8f9d'); p.position.y = .75; c.position.set(.3, 1.28, 0); b.position.y = .04; g.add(p, c, b); g.cloth = c; A.group().add(g); return g; }
  function padMesh(p) { const g = new T.Group(), b = A.box(.4, .4, .4, '#ffffff'); g.add(b); g.box = b; g.position.set(p.x, .7, p.z); g.visible = false; A.group().add(g); const r = A.box(.9, .03, .9, '#f4f0e2'); r.position.set(p.x, .02, p.z); A.group().add(r); return g; }
  function goHome(f) { const b = base(f.team); f.x = b.x; f.z = b.z; f.car = 0; f.away = 0; }
  function stepFlags(dt) {
    if (turf()) return;
    for (const f of S.flags) {
      if (f.car) {
        const c = A.get(f.car);
        if (!c || !c.alive) { f.car = 0; f.away = 14; A.ev('to', 'La bandera ' + FN[f.team] + ' quedó tirada', ''); }
        else { f.x = c.x; f.z = c.z; const b = base(c.team); if (hyp(c.x - b.x, c.z - b.z) < 1.25) { S.score[c.team]++; S.st[c.id].c++; goHome(f); A.ev('bn', '¡Punto para ' + c.name + '!', TN[0] + ' ' + S.score[0] + ' — ' + S.score[1] + ' ' + TN[1]); A.ev('s', 'level'); A.ev('b', b.x, 1, b.z, COL[c.team], 26, 4.5, .13); A.ev('sp', b.x, b.z, c.team, 2.4); for (const h of A.heroes) if (h.bot) route(h); } }
        continue;
      }
      if (f.away > 0) {
        f.away -= dt; const own = A.heroes.find(h => h.team === f.team && h.alive && hyp(h.x - f.x, h.z - f.z) < .9);
        if (own) { A.ev('to', own.name + ' recuperó la bandera ' + FN[f.team], ''); A.ev('s', 'rally'); goHome(f); } else if (f.away <= 0) goHome(f);
      }
      const thief = A.heroes.find(h => h.team !== f.team && h.alive && hyp(h.x - f.x, h.z - f.z) < .85);
      if (thief) { f.car = thief.id; f.away = 0; A.ev('to', '¡' + thief.name + ' tiene la bandera ' + FN[f.team] + '!', ''); A.ev('s', 'charge'); if (thief.bot) route(thief); }
    }
  }
  function stepPads(dt) {
    for (const p of S.pads) {
      if (!p.k) { if ((p.t -= dt) <= 0) { p.k = PK[(Math.random() * PK.length) | 0]; A.ev('b', p.x, .7, p.z, POW[p.k][1], 6, 2, .09, 2); } continue; }
      for (const h of A.heroes) if (h.alive && hyp(h.x - p.x, h.z - p.z) < .8) {
        if (p.k === 'rapid') h.rapid = 7; else if (p.k === 'turbo') h.turbo = 7; else if (p.k === 'triple') h.triple = 7; else if (p.k === 'heal') h.hp = h.max; else if (p.k === 'big') h.big = 8; else if (p.k === 'camo') h.camo = 9; else h.shield = 2;
        A.ev('fl', POW[p.k][0], h.x, 1.6, h.z, 'gold'); if (h === A.my || h.remote) A.ev('s', 'upgrade'); A.ev('r', h.x, h.z, 1.3, POW[p.k][1], .45); p.k = null; p.t = 26; break;
      }
    }
  }

  /* ---------- the machine's painters ---------- */
  // What each one is for. Alone: everything. With people on the side: the first painter does what they do not
  // (it guards the flag while they are away, and goes for the other one while they stay). A side of painters
  // only: one guards and the rest attack.
  function role(h) {
    const ai = h.ai, team = A.heroes.filter(x => x.team === h.team), bots = team.filter(x => x.bot), i = bots.indexOf(h), people = team.filter(x => !x.bot), b = base(h.team);
    if (team.length === 1) ai.role = 'atk';
    else if (people.length) ai.role = i === 0 && people.some(x => hyp(x.x - b.x, x.z - b.z) > (ai.role === 'def' ? 16 : 26)) ? 'def' : 'atk';
    else ai.role = i === 1 ? 'def' : 'atk';
    return team.length === 1;
  }
  // In a paint war a painter walks to somewhere that is not yet of its colour (better if it is the other side's),
  // not too far, and picks another place when it gets there.
  function thinkTurf(h) {
    const ai = h.ai, p = S.pads.find(q => q.k && hyp(q.x - h.x, q.z - h.z) < 7); ai.keep = 0;
    if (p) { ai.px = p.x; ai.pz = p.z; ai.pt = A.t + 1; }
    else if (A.t > ai.pt || hyp(ai.px - h.x, ai.pz - h.z) < 1.4) {
      let best = null, bs = -1e9;
      for (let k = 0; k < 16; k++) { const c = S.open[(Math.random() * S.open.length) | 0], d = hyp(c[0] - h.x, c[1] - h.z); if (d < 3 || (d > 30 && best)) continue; const pa = paintAt(c[0], c[1]), s = (pa === h.team + 1 ? -7 : pa ? 5 : 3) - d * .13 + Math.random() * 1.5; if (s > bs) { bs = s; best = c; } }
      if (best) { ai.px = best[0]; ai.pz = best[1]; ai.pt = A.t + rnd(5, 9); }
    }
    ai.gx = ai.px; ai.gz = ai.pz; A.flow([[ai.px, ai.pz]], ai.dist, true);
    if (Math.random() < .25) ai.side = -ai.side;
  }
  function think(h) {
    if (turf()) return thinkTurf(h);
    const ai = h.ai, mine = S.flags[h.team], theirs = S.flags[1 - h.team], hb = base(h.team), alone = role(h);
    const via = ai.via ? { x: ai.via[0], z: ai.via[1] } : null; if (via && hyp(via.x - h.x, via.z - h.z) < 5) ai.via = null;
    const thief = mine.car ? A.get(mine.car) : null, def = ai.role === 'def'; let g; ai.keep = 0;
    if (theirs.car === h.id) g = ai.via && via ? via : hb;                                                           // bring it home
    else if (thief && (def || alone || hyp(thief.x - h.x, thief.z - h.z) < 16)) g = thief;                           // after whoever has ours
    else if (mine.away > 0 && (def || alone || hyp(mine.x - h.x, mine.z - h.z) < 14)) g = mine;                      // pick ours up
    else {
      const p = S.pads.find(q => q.k && hyp(q.x - h.x, q.z - h.z) < (h.hp < h.max ? 9 : 5));
      if (p) g = p;
      else if (def) {
        const e = A.heroes.find(x => x.team !== h.team && x.alive && !hidden(x, h.team) && hyp(x.x - hb.x, x.z - hb.z) < 15);
        if (e) g = e;
        else { if (A.t > ai.pt || hyp(ai.px - h.x, ai.pz - h.z) < 1.3) { const L = S.guard[h.team], c = L[(Math.random() * L.length) | 0]; ai.px = c[0]; ai.pz = c[1]; ai.pt = A.t + rnd(3, 6); } g = { x: ai.px, z: ai.pz }; }
      } else {
        const car = theirs.car ? A.get(theirs.car) : null;
        if (car) { g = car; ai.keep = 2.6; } else g = ai.via && via ? via : theirs;                                    // a friend has it: go along
      }
    }
    ai.gx = g.x; ai.gz = g.z; A.flow([[g.x, g.z]], ai.dist, true);
    if (Math.random() < .25) ai.side = -ai.side;
  }
  function bot(h, dt) {
    const ai = h.ai, df = h.df, mine = S.flags[h.team];
    if (!h.alive) { h.fire = false; h.go = 0; h.dash = 0; return; }
    if (h.dash > 0) { h.dash -= dt; A.move(h, Math.sin(h.da) * 13 * dt, Math.cos(h.da) * 13 * dt); }
    let foe = null, ds = RNG - 1;
    for (const f of A.heroes) { if (f.team === h.team || !f.alive || hidden(f, h.team)) continue; const d = hyp(f.x - h.x, f.z - h.z); if (d < ds && A.los(h.x, h.z, f.x, f.z)) { ds = d; foe = f; } }
    const sees = !!foe; ai.seen = sees ? ai.seen + dt : 0;
    if ((ai.think -= dt) <= 0) { ai.think = .3; think(h); }
    let ux = 0, uz = 0; const dg = hyp(ai.gx - h.x, ai.gz - h.z);
    if (dg < ai.keep) { /* close enough to the friend it follows */ }
    else if (dg < 1.1) { ux = (ai.gx - h.x) / (dg || 1); uz = (ai.gz - h.z) / (dg || 1); }
    else if (A.flowDir(ai.dist, h.x, h.z, true)) { ux = A.fd.x; uz = A.fd.z; }
    if (sees && ds < 6.5 && !carries(h) && !mine.car) { const px = -(foe.z - h.z) / ds, pz = (foe.x - h.x) / ds; ux = ux * .55 + px * ai.side * .8; uz = uz * .55 + pz * ai.side * .8; if (ds < 2.6) { ux -= (foe.x - h.x) / ds * .8; uz -= (foe.z - h.z) / ds * .8; } const l = hyp(ux, uz) || 1; ux /= l; uz /= l; }
    const sp = h.speed * speed(h) * df.sp, x0 = h.x, z0 = h.z, moving = ux || uz;
    A.move(h, ux * sp * dt, uz * sp * dt); h.go = moving ? sp : 0; if (moving) h.fa = Math.atan2(ux, uz);
    if (moving && hyp(h.x - x0, h.z - z0) < sp * dt * .25) { if ((ai.stuck += dt) > .5) { ai.stuck = 0; ai.side = -ai.side; A.move(h, rnd(-.3, .3), rnd(-.3, .3)); ai.think = 0; } } else ai.stuck = 0;
    // roll away when the paint starts to land
    if (df.gl && h.ds <= 0 && h.hurtT !== undefined && A.t - h.hurtT < .2 && Math.random() < df.gl && roll(h)) { h.dash = .2; h.da = sees && ds > .1 ? Math.atan2(-(foe.z - h.z) * ai.side, (foe.x - h.x) * ai.side) : h.fa; }
    // shoot what it sees, a little late and a little off
    h.fire = false;
    if (sees && ai.seen > df.react) {
      if (h.cd <= 0 || ai.err === undefined) ai.err = rnd(-df.err, df.err);
      const lead = ds / SP, a = Math.atan2(foe.x + foe.vx * lead * .6 - h.x, foe.z + foe.vz * lead * .6 - h.z) + ai.err;
      h.ax = Math.sin(a); h.az = Math.cos(a); h.fire = true;
      if (df.gl && h.gl <= 0 && ds > 2.5 && ds < 7 && Math.random() < df.gl * dt * .6) throwIt(h, foe.x, foe.z);
    } else if (h.ammo <= 3 && h.rel <= 0 && h.ammo < MAG) h.rel = 1.2;
    if (turf() && df.gl && h.gl <= 0 && !sees && h.go > 0 && Math.random() < dt * .35 * df.gl) throwIt(h, h.x + Math.sin(h.fa) * 5.5, h.z + Math.cos(h.fa) * 5.5);   // a balloon ahead paints a lot
    if (carries(h) && sees && ds < 5 && h.bk > 0 && Math.random() < dt * .5) bunker(h, Math.floor(h.x + (foe.x - h.x) / ds * 1.1), Math.floor(h.z + (foe.z - h.z) / ds * 1.1));
  }
  const route = h => { h.ai.via = G.map.via && Math.random() < .45 ? G.map.via : null; };
  function speed(h) { const p = paintAt(h.x, h.z); return (p === h.team + 1 ? 1.14 : p ? .86 : 1) * (h.turbo > 0 ? 1.32 : 1) * (carries(h) ? .88 : 1); }
  // A painter of the machine: the colours of its side, a helmet and a mask.
  function botModel(col, k) {
    const dk = VOX.mixC(col, '#000000', .38), lt = VOX.mixC(col, '#ffffff', .4), skin = ['#e0b08a', '#c68e62', '#8d5a3b'][k % 3];
    return VOX.humanoid({ s: .062, skin, shirt: col, pants: '#2a2d36', shoes: '#f4f4ee', hand: '#2a2d36', HW: 7.2, HH: 6.2, HD: 6.2,
      body(b, L, y) {
        b.push([0, y + 3.6, -.2, 7.8, 3, 6.8, dk], [0, y + 6.3, -.2, 6.4, .6, 5.4, dk], [0, y + 4.5, -.1, 8, .7, 7, lt],
          [0, y + 1.1, 3.2, 6.6, 2.7, .5, '#1c2030'], [1.6, y + 2.7, 3.5, 1.6, .6, .1, '#9fc0ea'], [0, y - .3, 3, 3.6, 1.5, 1, dk],
          [0, L + 1.3, 1.75, 4.6, 2.6, .2, lt], [0, L + .1, 0, 6.2, .9, 3.6, '#2a2d36']);
      } });
  }

  /* ---------- gadgets ---------- */
  function mkThing(type, cx, cz, team, lv, id) {
    const c = lv === 3 ? '#ffc83d' : COL[(lv || 1) - 1];
    return A.addThing({ id, type: 'bunker', cx, cz, team: -1, lv: lv || 1, hp: 6, block: 1, wall: 1, own: 1, H: .95, born: A.t, g: VOX.mesh([[0, 0, 0, 9.2, 5, 9.2, c], [0, 5, 0, 8.4, 3.2, 8.4, VOX.mixC(c, '#ffffff', .28)], [0, 8.2, 0, 2, .5, 2, '#ffffff']], .1) });
  }
  function bunker(h, cx, cz) {
    if (!h.alive || h.bk <= 0) return;
    if (!A.canPlace(cx, cz) || S.flags.some(f => !f.car && hyp(f.x - cx - .5, f.z - cz - .5) < 1.2)) { if (h.local) { A.toast('Ahí no cabe', 'bad'); G.sfx('error'); } return; }
    h.bk--; const mine = A.things.filter(t => t.alive && t.lv === h.team + 1); if (mine.length >= 6) mine.sort((a, b) => a.born - b.born)[0].alive = false;
    mkThing('bunker', cx, cz, -1, h.team + 1); A.ev('s', 'build'); A.ev('b', cx + .5, .5, cz + .5, COL[h.team], 8, 2.2, .1);
  }
  function throwIt(h, x, z) {
    if (!h.alive || h.gl > 0) return; h.gl = 7;
    const d = hyp(x - h.x, z - h.z), k = d > 7 ? 7 / d : 1, tx = h.x + (x - h.x) * k, tz = h.z + (z - h.z) * k;
    A.shoot({ k: 'bomb', x: h.x, z: h.z, y: .9, a: Math.atan2(tx - h.x, tz - h.z), sp: 8.5, team: h.team, dmg: 0, rng: 10, own: h.id, col: COL[h.team], lob: [tx, tz], h: 2 }); A.ev('s', 'cannon');
  }
  // A quick roll: for a blink the paint goes through you. The body is moved by whoever holds the hero.
  function roll(h) {
    if (!h.alive || h.ds > 0) return false;
    h.ds = ROLL; h.inv = Math.max(h.inv, .38); A.ev('r', h.x, h.z, .9, '#ffffff', .3); if (!h.bot) A.ev('s', 'move'); return true;
  }

  A.reg('paint', {
    name: 'Paintball', col: '#4f8dff', map: 'arena_paint', maps: FIELDS, go: '¡Por la bandera!', noHeroBar: true, aimFirst: true, tapFire: true, vw: 23, dmin: 29.5,
    opts: [{ k: 'tipo', name: 'Partido', def: 'ctf', list: [{ k: 'ctf', name: 'Banderas' }, { k: 'turf', name: 'Guerra de pintura' }] }, { k: 'size', name: 'Equipos', def: '2', list: [{ k: '1', name: '1 vs 1' }, { k: '2', name: '2 vs 2' }, { k: '3', name: '3 vs 3' }] }],
    tag: 'Captura la bandera por equipos en cuatro campos gigantes en forma de U: El Campo, Wall Street, El Corporativo y El Olimpo. Roba la bandera del otro lado y llévala a tu base. O jueguen una Guerra de pintura: gana el lado que pinte más campo.',
    modes: [{ k: 'bot', name: 'Contra la máquina', sub: 'tú y tu equipo' }, { k: 'vs', name: 'Uno contra el otro', net: 1 }, { k: 'coop', name: 'Juntos contra la máquina', net: 1 }],
    how: () => ['En <b>Partido</b> eliges a qué se juega. <b>Banderas</b>: gana el lado que lleve <b>3 banderas</b> a su base, o el que lleve más cuando se acaben los 7 minutos.',
      '<b>Guerra de pintura</b>: no hay banderas. Son 4 minutos y gana el lado que tenga <b>más campo de su color</b>. Ahí pintas <b>al caminar</b>, con cada bolita y sobre todo con el <b>globo</b>. Si pintas a alguien, deja una mancha enorme de tu color; y se vale pintar encima del color del otro.',
      'En <b>Equipos</b> eliges cuántos juegan por lado: 1, 2 o 3. Los que faltan son pintores que mueve la máquina. Tu compañero hace lo que tú no: si sales por la bandera, él cuida la suya; si te quedas, él ataca.',
      '<b>Juntos contra la máquina</b>: Lucho y Yorka en el mismo lado (el morado) contra los naranjas.',
      'Hay <b>cuatro campos</b> y todos tienen forma de U: las banderas no quedan frente a frente. Se llega <b>dando la vuelta</b> o por el <b>atajo del centro</b>, que es más corto pero no tiene dónde cubrirse.',
      'El <b>mapita</b> muestra las bases, las banderas, las mejoras y a todos. Las <b>flechas</b> en la orilla de la pantalla dicen hacia dónde está la bandera, tu base o tu bandera si se la llevan.',
      'Con el pulgar derecho se dispara de tres formas. <b>Un toque</b>: dispara solo hacia el que tengas a la vista. <b>Arrastrar y soltar</b>: apuntas con calma y al soltar sale el tiro. <b>Empujar hasta el borde</b>: dispara sin parar.',
      'La franja muestra a dónde va la bolita y se pone <b>amarilla</b> cuando ya le atinas: el juego te ayuda a apuntar. Un aro blanco bajo alguien avisa que con un toque le tiras.',
      'Tienes 8 bolitas; se recargan solas al acabarse o si dejas de disparar un momento. <b>Tres pintadas</b> y sales unos segundos. Si llevabas la bandera, se cae.',
      'Cúbrete detrás de las <b>casas</b>, los edificios y los <b>búnkers</b>. Por las ventanas, las rendijas, las cercas y los muebles bajos no se pasa, pero las bolitas sí.',
      'En el <b>pasto alto</b>, los arbustos, las plantas de la oficina o el trigo, el otro lado no te ve de lejos, a menos que dispares o lleves la bandera.',
      '<b>Rodar</b>: un salto rápido que esquiva la pintura. <b>Búnker</b>: un inflable para cubrirte. <b>Globo</b>: explota y pinta todo alrededor.',
      'La pintura queda en el piso: sobre tu color corres más rápido y sobre el otro, más lento. Si empatan en banderas, gana quien pintó más.',
      'Por el campo aparecen mejoras: ráfaga, triple, escudo, turbo, curación, <b>bolotas</b> (bolitas gigantes que pintan más y atinan más fácil) y <b>camuflaje</b> (el otro lado no te ve hasta que disparas o te tiene muy cerca).',
      'En compu: WASD, ratón para apuntar y disparar, R recarga, Shift rueda, Q búnker, E globo.'],
    record() { const r = A.rec('paint'), a = []; if (r.bot) a.push('Contra la máquina: ' + (r.bot.w || 0) + ' ganadas, ' + (r.bot.l || 0) + ' perdidas'); if (r.vs) a.push('Entre ustedes: Lucho ' + (r.vs.lucho || 0) + ' — ' + (r.vs.yorka || 0) + ' Yorka'); if (r.coop) a.push('Juntos: ' + (r.coop.w || 0) + ' ganadas, ' + (r.coop.l || 0) + ' perdidas'); return a.join('<br>'); },
    // the colours of the two sides are part of the field: say whether it must be laid again
    prep(o) { this.go = o.tipo === 'turf' ? '¡A pintar!' : '¡Por la bandera!'; setSides(o.mode); return G.paintCols(COL[0], COL[1]); },
    init(o) {
      const bs = G.map.bases, coop = o.mode === 'coop', n = clamp(+o.size || 2, 1, 3), per = coop ? Math.max(2, n) : n, el = document.getElementById('arc');
      el.classList.add('pb'); setSides(o.mode); for (const t of [0, 1]) { el.style.setProperty('--t' + t, COL[t]); el.style.setProperty('--t' + t + 'l', VOX.mixC(COL[t], '#ffffff', .42)); }
      S = { type: o.tipo === 'turf' ? 'turf' : 'ctf', score: [0, 0], time: o.tipo === 'turf' ? TURF : TIME, first: 0, open: [], tags: [0, 0], endT: 0, pc: [0, 0], st: {}, guard: [[], []], flags: [0, 1].map(t => ({ team: t, x: bs[t][0], z: bs[t][1], car: 0, away: 0 })), pads: G.map.pads.map((p, i) => ({ x: p[0], z: p[1], k: null, t: 4 + ((i >> 1) % 7) * 3.5 })), ld: { x: 0, z: 0 } };
      streak = 0; fun = { best: 0, rev: 0, sav: 0, nem: 0, lt: -9, multi: 0 }; paintInit(); aimInit(); miniInit(); arrInit();
      if (turf()) for (let z = 0; z < G.H; z++) for (let x = z & 1; x < G.W; x += 2) if (A.free(x, z)) S.open.push([x + .5, z + .5]);   // where the painters may go to paint
      // where the guards walk: the open tiles a few steps around each flag
      const tmp = A.newDist(); for (const t of [0, 1]) { A.flow([bs[t]], tmp, false); for (let z = 0; z < G.H; z++) for (let x = 0; x < G.W; x++) { const d = tmp[Wd.I(x, z)]; if (d >= 4 && d <= 10) S.guard[t].push([x + .5, z + .5]); } }
      const num = [0, 0], prop = () => ({ max: 3, hp: 3, speed: 5, ammo: MAG, rel: 0, bk: 2, bkT: 0, gl: 0, rapid: 0, turbo: 0, triple: 0, shield: 0, out: 0, ds: 0, dash: 0, da: 0, vx: 0, vz: 0, shotT: -9, lastShot: 0, big: 0, camo: 0, trx: 0, trz: 0 });
      const ai = () => ({ think: Math.random() * .3, side: Math.random() < .5 ? 1 : -1, seen: 0, stuck: 0, gx: 0, gz: 0, keep: 0, px: 0, pz: 0, pt: 0, role: '', dist: A.newDist() });
      const add = (key, t, isBot, extra) => { const slot = num[t]++, h = A.addHero(key, t, 0, 0, Object.assign(prop(), { slot }, extra)), p = spot(h); A.place(h, p[0], p[1]); h.px = h.trx = h.x; h.pz = h.trz = h.z; h.g.position.set(h.x, 0, h.z); if (isBot) { h.bot = true; h.ai = ai(); h.ai.gx = h.x; h.ai.gz = h.z; } S.st[h.id] = { s: 0, h: 0, k: 0, c: 0, p: 0 }; return h; };
      add('lucho', 0, o.mode === 'bot' && o.me !== 'lucho'); add('yorka', coop ? 0 : 1, o.mode === 'bot' && o.me !== 'yorka');
      let id = 3; for (const t of [0, 1]) for (let k = 0; num[t] < per; k++) { add('p' + id, t, true, { g: botModel(COL[t], id), id, name: NICK[t][k % 3], col: COL[t] }); id++; }
      // how well each painter plays: the ones against the player as hard as chosen, the ones on a person's side as a normal player
      for (const h of A.heroes) if (h.bot) { h.df = o.mode !== 'vs' && A.heroes.some(x => x.team === h.team && !x.bot) ? BOT.normal : BOT[o.diff] || BOT.normal; route(h); }
      A.my = A.hero(o.me);
      for (const f of S.flags) { f.m = flagMesh(f.team); f.m.visible = !turf(); } for (const p of S.pads) p.m = padMesh(p);
      for (const t of [0, 1]) splat(bs[t][0], bs[t][1], t, 2.7);
      A.setActs([{ id: 'rl', name: 'Recargar', key: 'R', code: 'KeyR' }, { id: 'ds', name: 'Rodar', key: 'Shift', code: 'ShiftLeft' }, { id: 'bk', name: 'Búnker', key: 'Q', code: 'KeyQ', cls: 'c' + A.my.team }, { id: 'gl', name: 'Globo', key: 'E', code: 'KeyE', cls: 'c' + A.my.team }]);
    },
    clear() {
      if (plane) { plane.geometry.dispose(); plane.material.dispose(); tex.dispose(); plane = null; grid = null; }
      if (aimL) { for (const m of [aimL, aimD, lockR]) { m.geometry.dispose(); m.material.dispose(); } aimL = aimD = lockR = null; }
      if (mm) { mm.remove(); mm = mbg = null; }
      if (arrs) { for (const e of arrs) e.remove(); arrs = null; }
      const el = document.getElementById('arc'); el.classList.remove('pb'); for (const k of ['--t0', '--t1', '--t0l', '--t1l']) el.style.removeProperty(k);
    },
    mkThing, mkMob: () => null, bot, speed, tapAim, state: () => S, lead: () => S.ld,
    hide: h => h.team !== A.my.team && hidden(h, A.my.team),
    weapon(h) { return { k: 'pball', col: COL[h.team], dmg: 1, rate: h.rapid > 0 ? RATE * .55 : RATE, sp: SP, rng: RNG, r: h.big > 0 ? .46 : .22, aim, jit: .015, n: h.triple > 0 ? 3 : 1, spread: .17, sfx: 'pop' }; },
    canFire: h => h.ammo > 0 && h.rel <= 0,
    onFire(h, w, fx) {
      h.ammo--; if (h.ammo <= 0) h.rel = 1.5; h.lastShot = A.t; if (!fx && S.st[h.id]) S.st[h.id].s++;
      G.burst(h.x + Math.sin(h.ta) * .55, .72, h.z + Math.cos(h.ta) * .55, COL[h.team], 4, 2.4, .07); if (h === A.my) G.cam.shake = Math.max(G.cam.shake, .05);   // a puff at the barrel and a little kick
    },
    // What the phone that holds the hero does by itself, so it answers at once: its reload, its roll and where it looks.
    own(h, dt) {
      if (A.net === 'guest') { if (h.rel > 0) { h.rel -= dt; if (h.rel <= 0) h.ammo = MAG; } if (h.ds > 0) h.ds -= dt; }
      if (h.dash > 0) { h.dash -= dt; if (h.alive) A.move(h, Math.sin(h.da) * 13 * dt, Math.cos(h.da) * 13 * dt); }
      if (A.inp.aim && !h.fire && h.alive) { h.aimT = Math.max(h.aimT, .12); h.ta = Math.atan2(h.ax, h.az); }
    },
    act(id) {
      const h = A.my; if (!h.alive) return;
      if (id === 'rl') { if (h.ammo < MAG && h.rel <= 0) { h.rel = 1.2; A.cmd('rl'); G.sfx('click'); } }
      else if (id === 'ds') { if (h.ds > 0 || A.t < (h.dsL || 0)) return; h.dsL = A.t + .8; h.dash = .2; h.da = h.fa; if (A.net === 'guest') h.ds = ROLL; A.cmd('ds'); }
      else if (id === 'bk') { const f = A.front(h); if (A.net === 'guest' && h.bk > 0 && !A.canPlace(f.cx, f.cz)) { A.toast('Ahí no cabe', 'bad'); G.sfx('error'); return; } A.cmd('bk', { x: f.cx, z: f.cz }); }
      else if (id === 'gl') { if (h.gl > 0) return; const i = A.inp, d = i.gx !== undefined && !G.ui.kit.touchy ? hyp(i.gx - h.x, i.gz - h.z) : 5; A.cmd('gl', { x: h.x + h.ax * Math.min(7, d), z: h.z + h.az * Math.min(7, d) }); }
    },
    cmd(h, c, d) { if (c === 'rl') { if (h.ammo < MAG && h.rel <= 0) h.rel = 1.2; } else if (c === 'ds') roll(h); else if (c === 'bk') bunker(h, d.x | 0, d.z | 0); else if (c === 'gl') throwIt(h, +d.x || h.x, +d.z || h.z); },
    guard(e, dmg, src) {
      if (e.kind !== 'hero') { A.ev('b', e.x, .6, e.z, '#ffffff', 3, 1.8, .08); return; }
      if (e.shield > 0) { e.shield--; e.inv = .2; A.ev('r', e.x, e.z, 1, '#7fe3ff', .3); A.ev('s', 'frost'); return false; }
      const by = src && src.own || 0; if (S.st[by]) S.st[by].h++;
      e.inv = .25; A.ev('b', e.x, .9, e.z, COL[1 - e.team], 12, 3.4, .12); A.ev('hit', e.id, by, Math.max(0, e.hp - dmg), Math.round(e.x * 10) / 10, Math.round(e.z * 10) / 10);
    },
    ev: {
      sp: (x, z, t, r, by) => splat(x, z, t, r, by),
      // whoever got painted feels it; whoever painted hears it and sees how many are left
      hit(id, by, left, x, z) {
        const me = A.my; if (!me) return;
        if (me.id === id) { G.cam.shake = Math.max(G.cam.shake, .25); G.ui.kit.buzz(50); G.sfx('hurt'); }
        else if (me.id === by) { G.sfx('ding'); G.ui.kit.buzz(18); G.ui.float(left > 0 ? '¡Le diste! ' + (3 - left) + '/3' : '¡Pintado!', x, 1.7, z, left > 0 ? 'gold' : 'combo'); G.fxKit.ring(x, z, .8, '#ffffff', .25); }
      },
      // someone is out: each phone says it in its own words
      out(id, by, fl) {
        const e = A.get(id), k = A.get(by), me = A.my; if (!e || !me) return;
        if (e === me) { streak = 0; fun.nem = by; G.sfx('ko'); A.toast(k ? 'Te pintó ' + k.name : 'Te pintaron', 'bad'); }
        else if (k === me) {
          streak++; fun.best = Math.max(fun.best, streak); fun.multi = A.t - fun.lt < 4.5 ? fun.multi + 1 : 1; fun.lt = A.t;
          // the moments worth shouting about, the best one first
          let say = '', loud = 1;
          if (fl & 1) { say = '¡Salvaste la bandera!'; fun.sav++; }
          if (fun.nem === id) { fun.nem = 0; fun.rev++; say = say || '¡Venganza!'; }
          if (!say) { say = fun.multi === 2 ? '¡Doble pintada!' : fun.multi > 2 ? '¡Triple pintada!' : fl & 2 ? '¡Primera pintada!' : ''; if (!say) { loud = 0; say = streak > 1 ? '¡Racha x' + streak + '!' : ''; } }
          G.sfx('ko'); A.toast('¡Pintaste a ' + e.name + '!' + (streak > 1 ? ' Racha de ' + streak : ''), 'good');
          if (say) { G.ui.float(say, me.x, 2.1, me.z, 'combo'); if (loud) { G.sfx('rally'); G.fxKit.ring(me.x, me.z, 1.6, '#ffd23d', .4); } }
        }
        else A.toast((k ? k.name : 'Alguien') + ' pintó a ' + e.name, e.team === me.team ? 'bad' : '');
      }
    },
    onDeath(e, src) {
      if (e.kind === 'hero') { const by = src && src.own || 0; e.out = OUT; e.fire = false; e.dash = 0; S.tags[1 - e.team]++; if (S.st[by]) S.st[by].k++; A.ev('b', e.x, .9, e.z, COL[1 - e.team], 22, 4.5, .13); A.ev('sp', e.x, e.z, 1 - e.team, turf() ? 2.6 : 1.5, by); A.ev('out', e.id, by, (carries(e) ? 1 : 0) | (S.first ? 0 : 2)); S.first = 1; }
      else { A.ev('b', e.x, .6, e.z, '#ffffff', 10, 3, .12); A.ev('s', 'sell'); }
    },
    onShotEnd(s, why, e) { if (s.fx || s.lob) return; const k = why === 1 ? .12 : 0; A.ev('sp', s.x - s.vx / s.sp * k, s.z - s.vz / s.sp * k, s.team, (e && e.kind === 'hero' ? .75 : .52) * (s.r > .3 ? 1.9 : 1), s.own); },
    onLand(s) {
      if (s.fx) return; const x = s.lob[0], z = s.lob[1];
      A.ev('sp', x, z, s.team, turf() ? 2.5 : 2, s.own); A.ev('b', x, .5, z, COL[s.team], 26, 5, .13); A.ev('f', x, .6, z, 2, COL[s.team], .25); A.ev('s', 'boom'); A.ev('k', .3);
      A.blast(x, z, 1.9, 0, s.team, s, (t, d) => t.kind === 'hero' ? (A.los(x, z, t.x, t.z) ? (d < .9 ? 2 : 1) : 0) : 3);
    },
    step(dt) {
      for (const h of A.heroes) {
        if (h.rel > 0 && (h.rel -= dt) <= 0) h.ammo = MAG;
        if (h.alive && h.ammo < MAG && h.rel <= 0 && A.t - h.lastShot > 2.6) h.rel = 1;   // it reloads by itself when the shooting stops
        if (h.gl > 0) h.gl -= dt; if (h.rapid > 0) h.rapid -= dt; if (h.turbo > 0) h.turbo -= dt; if (h.triple > 0) h.triple -= dt; if (h.ds > 0) h.ds -= dt; if (h.big > 0) h.big -= dt; if (h.camo > 0) h.camo -= dt;
        if (S.type === 'turf' && h.alive && hyp(h.x - h.trx, h.z - h.trz) > .6) { h.trx = h.x; h.trz = h.z; A.ev('sp', Math.round(h.x * 10) / 10, Math.round(h.z * 10) / 10, h.team, .66, h.id); }   // in a paint war, walking paints
        if (h.bk < 2 && (h.bkT += dt) >= 13) { h.bkT = 0; h.bk++; }
        if (!h.alive && (h.out -= dt) <= 0) { const p = spot(h); A.place(h, p[0], p[1]); h.px = h.x; h.pz = h.z; h.alive = true; h.hp = h.max; h.ammo = MAG; h.rel = 0; h.inv = 1.6; h.shield = 0; h.big = 0; h.camo = 0; if (h.bot) { route(h); h.ai.think = 0; } A.ev('r', h.x, h.z, 1.4, COL[h.team], .5); }
      }
      stepFlags(dt); stepPads(dt);
      S.pc[0] = pct(0); S.pc[1] = pct(1);
      if (S.endT > 0) {
        if ((S.endT -= dt) <= 0) {
          S.endT = -1; let mvp = null, best = -1; for (const h of A.heroes) { const s = S.st[h.id], v = s.c * 4 + s.k + s.h * .1 + (turf() ? s.p / 1600 : 0); if (v > best) { best = v; mvp = h; } }
          const st = {}; for (const h of A.heroes) if (!h.bot) { const s = S.st[h.id]; st[h.id] = [s.s, s.h, s.k, s.c, Math.round(s.p / 16)]; }
          A.finish({ sc: S.score, pc: S.fpc || S.pc, tg: S.tags, w: S.win, st, mvp: best > 0 ? mvp.name : '', ty: S.type });
        }
        return;
      }
      if (S.endT < 0) return;
      const was = S.time; S.time -= dt; let w = -1; if (was > 60 && S.time <= 60) { A.ev('bn', '¡Último minuto!', board()); A.ev('s', 'wave'); }
      if (turf()) { if (was > TURF / 2 && S.time <= TURF / 2) { A.ev('bn', '¡Medio tiempo!', board()); A.ev('s', 'rally'); } if (S.time <= 0) w = S.pc[0] !== S.pc[1] ? (S.pc[0] > S.pc[1] ? 0 : 1) : S.tags[0] !== S.tags[1] ? (S.tags[0] > S.tags[1] ? 0 : 1) : 2; }
      else if (S.score[0] >= WIN) w = 0; else if (S.score[1] >= WIN) w = 1;
      else if (S.time <= 0) w = S.score[0] !== S.score[1] ? (S.score[0] > S.score[1] ? 0 : 1) : S.pc[0] !== S.pc[1] ? (S.pc[0] > S.pc[1] ? 0 : 1) : 2;
      if (w >= 0) { S.win = w; S.endT = 1.3; S.fpc = S.pc.slice(); A.ev('s', 'clear'); }   // the paint count that decided it is the one shown
    },
    view(dt) {
      // how fast each one is going (to lead the shots) and when they last gave themselves away
      for (const h of A.heroes) { if (dt > 0) { const k = Math.min(1, dt * 12); h.vx += (clamp((h.x - h.px) / dt, -7, 7) - h.vx) * k; h.vz += (clamp((h.z - h.pz) / dt, -7, 7) - h.vz) * k; } h.px = h.x; h.pz = h.z; if (h.shooting && h.alive) h.shotT = A.t; }
      for (const f of S.flags) { const c = f.car ? A.get(f.car) : null; f.m.position.set(c ? c.x - Math.sin(c.ang) * .28 : f.x, c ? .5 : f.away > 0 ? 0 : .03, c ? c.z - Math.cos(c.ang) * .28 : f.z); f.m.rotation.y = c ? c.ang : A.t * .8; f.m.rotation.z = f.away > 0 && !c ? .5 : 0; f.m.cloth.scale.x = .56 * (1 + Math.sin(A.t * 6 + f.team) * .08); }
      for (const p of S.pads) { p.m.visible = !!p.k; if (p.k) { p.m.rotation.y += dt * 2; p.m.position.y = .7 + Math.sin(A.t * 3 + p.x) * .1; p.m.box.material = A.mat(POW[p.k][1], 0x333333); } }
      for (const s of A.shots) if (s.r > .3 && s.k === 'pball' && !s.fat) { s.fat = 1; s.m.scale.set(.46, .46, .72); }   // the giant balls look it
      aimView(); arrView();
      // the camera looks a little ahead: to where the thumb aims, or to where the hero runs
      const me = A.my, ld = S.ld; let lx = 0, lz = 0;
      if (me && me.alive) { const i = A.inp; if (!me.tch) { const k = Math.min(2.2, hyp((i.gx || me.x) - me.x, (i.gz || me.z) - me.z) * .22); lx = me.ax * k; lz = me.az * k; } else if (i.aim) { lx = me.ax * 2.4; lz = me.az * 2.4; } else if (me.go > .5) { lx = Math.sin(me.fa) * 1.5; lz = Math.cos(me.fa) * 1.5; } }
      const k = Math.min(1, dt * 3.5); ld.x += (lx - ld.x) * k; ld.z += (lz - ld.z) * k;
    },
    endView(d) {
      const me = A.my, t = me.team, w = d.w, tie = w === 2, win = w === t, mode = A.o.mode, r = A.rec('paint'), s = d.st && d.st[me.id] || [0, 0, 0, 0];
      if (mode === 'bot' || mode === 'coop') { const b = r[mode] || (r[mode] = { w: 0, l: 0 }); if (win) b.w++; else if (!tie) b.l++; } else if (!tie) { const v = r.vs || (r.vs = { lucho: 0, yorka: 0 }); v[w ? 'yorka' : 'lucho']++; }
      A.saveRec();
      const rows = [['Pintura', TN[0] + ' ' + d.pc[0] + '% — ' + d.pc[1] + '% ' + TN[1]], ['Pintadas', TN[0] + ' ' + d.tg[0] + ' — ' + d.tg[1] + ' ' + TN[1]], ['Tus banderas', s[3]], ['Tus pintadas', s[2]], ['Tu puntería', s[0] ? Math.min(100, Math.round(s[1] / s[0] * 100)) + '%' : '—']];
      const tf = d.ty === 'turf'; if (tf) { rows.splice(0, 1); rows[1] = ['Tú pintaste', (s[4] || 0) + ' casillas']; }
      if (fun) { if (fun.best > 1) rows.push(['Tu mejor racha', fun.best]); if (fun.rev) rows.push(['Venganzas', fun.rev]); if (fun.sav) rows.push(['Banderas salvadas', fun.sav]); }
      if (d.mvp) rows.push(['Figura del partido', d.mvp]);
      return { title: tie ? 'Empate' : win ? (mode === 'coop' ? '¡Ganaron!' : '¡Ganaste!') : 'Ganó el equipo ' + TN[w].toLowerCase(), sub: tf ? 'Pintura: ' + TN[0] + ' ' + d.pc[0] + '% — ' + d.pc[1] + '% ' + TN[1] : 'Banderas: ' + TN[0] + ' ' + d.sc[0] + ' — ' + d.sc[1] + ' ' + TN[1], win: tie ? null : win, rows };
    },
    hud() {
      miniDraw();
      const h = A.my, side = k => `<span class="ap t${k}"><small>${TN[k]}</small><b>${turf() ? Math.round(S.pc[k]) + '%' : S.score[k]}</b></span>`, chip = (t, c) => '<span class="ap" style="border-color:' + c + '">' + t + '</span>';
      return side(0) + `<span class="ap${S.time < 30 ? ' hot' : ''}">${A.clock(S.time)}</span>` + side(1) +
        `<span class="ap"><small>Tú</small><i class="c${h.team}"><span class="pips">${[0, 1, 2].map(i => `<u${h.alive && i < h.hp ? ' class="on"' : ''}></u>`).join('')}</span></i></span>` +
        (hidden(h, 1 - h.team) ? chip('Escondido', '#3f9a4a') : '') + (h.shield > 0 ? chip('Escudo ' + h.shield, '#7fe3ff') : '') + (h.rapid > 0 ? chip('Ráfaga', '#ffc83d') : '') + (h.triple > 0 ? chip('Triple', '#c58bff') : '') + (h.turbo > 0 ? chip('Turbo', '#6fe04a') : '') + (h.big > 0 ? chip('Bolotas', '#ff9a3d') : '') + (h.camo > 0 ? chip('Camuflaje', '#58c06a') : '');
    },
    acts() {
      const h = A.my, mine = S.flags[h.team], theirs = S.flags[1 - h.team];
      A.act('rl', { n: h.rel > 0 ? '…' : h.ammo + '/' + MAG, cd: h.rel > 0 ? h.rel / 1.5 : 0, cls: h.ammo <= 2 && h.rel <= 0 ? 'go' : '' }); A.act('ds', { cd: h.ds / ROLL, n: h.ds > 0 ? Math.ceil(h.ds) : '' }); A.act('bk', { n: h.bk, off: h.bk <= 0 }); A.act('gl', { cd: h.gl / 7, n: h.gl > 0 ? Math.ceil(h.gl) : '' });
      A.tip(!h.alive ? 'Te pintaron. Vuelves en ' + Math.max(1, Math.ceil(h.out)) + '…' : turf() ? (S.time > TURF - 14 ? 'Aquí pintas al caminar, y el globo pinta muchísimo' : S.time < 45 ? (S.pc[h.team] > S.pc[1 - h.team] ? 'Van ganando: cuida tu color' : 'Van abajo: pinta encima de su color') : '') : theirs.car === h.id ? '¡Llévala a tu base!' : mine.car ? '¡Tienen tu bandera! Píntale para que la suelte' : mine.away > 0 ? 'Tu bandera está tirada: tócala para recuperarla' : theirs.car ? '¡' + (A.get(theirs.car) || {}).name + ' trae la bandera! Cúbrelo' : '');
    },
    pack() { return [S.score[0], S.score[1], Math.ceil(S.time), S.pc[0], S.pc[1], S.flags.map(f => [Math.round(f.x * 20), Math.round(f.z * 20), f.car, Math.ceil(f.away)]), S.pads.map(p => p.k ? PK.indexOf(p.k) + 1 : 0)]; },
    unpack(a) { S.score[0] = a[0]; S.score[1] = a[1]; S.time = a[2]; S.pc[0] = a[3]; S.pc[1] = a[4]; a[5].forEach((f, i) => { const o = S.flags[i]; o.x = f[0] / 20; o.z = f[1] / 20; o.car = f[2]; o.away = f[3]; }); a[6].forEach((k, i) => { S.pads[i].k = k ? PK[k - 1] : null; }); },
    packHero: h => [h.ammo, Math.round(Math.max(0, h.rel) * 10), h.bk, Math.round(Math.max(0, h.gl) * 10), h.shield, h.rapid > 0 ? 1 : 0, h.turbo > 0 ? 1 : 0, Math.round(Math.max(0, h.out) * 10), h.triple > 0 ? 1 : 0, Math.round(Math.max(0, h.ds) * 10), h.big > 0 ? 1 : 0, h.camo > 0 ? 1 : 0],
    unpackHero(h, a, i) {
      if (!(h === A.my && h.rel > 0 && a[i + 1] > 0)) { h.ammo = a[i]; h.rel = a[i + 1] / 10; }
      h.bk = a[i + 2]; h.gl = a[i + 3] / 10; h.shield = a[i + 4]; h.rapid = a[i + 5]; h.turbo = a[i + 6]; h.out = a[i + 7] / 10; h.triple = a[i + 8]; h.big = a[i + 10] || 0; h.camo = a[i + 11] || 0;
      if (!(h === A.my && A.t < (h.dsL || 0))) h.ds = a[i + 9] / 10;
    }
  });
})();
