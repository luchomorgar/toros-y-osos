/* Paintball (Beta): one against one, capture the flag, on four big fields shaped like a U (the flags
   do not face each other). Three hits and you are out for a moment. Every shot leaves paint: on your
   colour you run faster, on the other one slower. */
(function () {
  'use strict';
  const A = G.arc, Wd = G.world, clamp = A.clamp, rnd = A.rnd, hyp = A.hyp, wrap = A.wrap, T = THREE;
  const COL = ['#4f8dff', '#ff5fa2'], NAME = ['Lucho', 'Yorka'], WIN = 3, TIME = 360, MAG = 8, RNG = 10.5, SP = 19, RATE = .45, ROLL = 4.5, OUT = 3.5;
  const BOT = { easy: { react: .75, err: .34, sp: .82, gl: 0 }, normal: { react: .5, err: .2, sp: .93, gl: .5 }, hard: { react: .3, err: .1, sp: 1, gl: 1 } };
  const FIELDS = [{ k: 'campo', map: 'arena_paint', name: 'El Campo' }, { k: 'wallst', map: 'arena_paint2', name: 'Wall Street' }, { k: 'oficina', map: 'arena_paint3', name: 'El Corporativo' }, { k: 'olimpo', map: 'arena_paint4', name: 'El Olimpo' }];
  const POW = { rapid: ['Ráfaga', '#ffc83d'], shield: ['Escudo', '#7fe3ff'], turbo: ['Turbo', '#6fe04a'], triple: ['Triple', '#c58bff'], heal: ['Curación', '#ff7a7a'] }, PK = Object.keys(POW);
  let S = null, dist = null;

  /* ---------- paint on the ground ---------- */
  let cv, ctx, tex, plane, grid, GW, GH, tot, cnt;
  const hash = (x, z) => { let h = (x * 374761393 + z * 668265263) | 0; h = (h ^ (h >> 13)) * 1274126177; return ((h ^ (h >> 16)) >>> 0) / 4294967296; };
  function paintInit() {
    GW = G.W * 4; GH = G.H * 4; grid = new Uint8Array(GW * GH); cnt = [0, 0]; tot = 0;
    for (let z = 0; z < G.H; z++) for (let x = 0; x < G.W; x++) if (A.free(x, z)) tot += 16;
    cv = document.createElement('canvas'); cv.width = GW * 2; cv.height = GH * 2; ctx = cv.getContext('2d');
    tex = new T.CanvasTexture(cv); tex.magFilter = T.NearestFilter; tex.minFilter = T.LinearFilter; tex.generateMipmaps = false; if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
    plane = new T.Mesh(new T.PlaneGeometry(G.W, G.H), new T.MeshLambertMaterial({ map: tex, transparent: true, depthWrite: false })); plane.rotation.x = -Math.PI / 2; plane.position.set(G.W / 2, .045, G.H / 2); plane.receiveShadow = true; plane.renderOrder = 1; A.group().add(plane);
  }
  const SHADE = [['#4f8dff', '#3f7df2', '#6a9fff'], ['#ff5fa2', '#f24d93', '#ff7ab3']];
  function splat(x, z, team, r) {
    if (!grid) return; const g0 = Math.floor((x - r) * 4), g1 = Math.ceil((x + r) * 4), h0 = Math.floor((z - r) * 4), h1 = Math.ceil((z + r) * 4);
    for (let gz = h0; gz <= h1; gz++) for (let gx = g0; gx <= g1; gx++) {
      if (gx < 0 || gz < 0 || gx >= GW || gz >= GH || !A.free(gx >> 2, gz >> 2)) continue;
      const d = hyp((gx + .5) / 4 - x, (gz + .5) / 4 - z), n = hash(gx, gz); if (d > r * (.72 + n * .42)) continue;
      const i = gz * GW + gx, old = grid[i]; if (old === team + 1) continue; if (old) cnt[old - 1]--; grid[i] = team + 1; cnt[team]++;
      ctx.fillStyle = SHADE[team][n < .33 ? 0 : n < .66 ? 1 : 2]; ctx.fillRect(gx * 2, gz * 2, 2, 2);
    }
    tex.needsUpdate = true;
  }
  const paintAt = (x, z) => { const gx = Math.floor(x * 4), gz = Math.floor(z * 4); return grid && gx >= 0 && gz >= 0 && gx < GW && gz < GH ? grid[gz * GW + gx] : 0; };
  const pct = t => tot ? Math.round(cnt[t] / tot * 100) : 0;

  /* ---------- tall grass: nobody sees you from afar, unless you shoot or carry the flag ---------- */
  const inBush = h => { const b = G.map.bush, cx = Math.floor(h.x), cz = Math.floor(h.z); return !!(b && Wd.inb(cx, cz) && b[Wd.I(cx, cz)]); };
  const hidden = (h, who) => h.alive && inBush(h) && A.t - h.shotT > 1.3 && S.flags[1 - h.team].car !== h.id && (!who || hyp(who.x - h.x, who.z - h.z) > 2.8);

  /* ---------- a little help with the aim ---------- */
  // If the other one is near where you point (and in sight), the shot goes at them, leading them a bit.
  // A thumb on a glass stick gets a wider cone than a mouse.
  let aimLock = false;
  const inReach = (h, foe) => { if (!foe || !foe.alive || hidden(foe, h)) return 0; const d = hyp(foe.x - h.x, foe.z - h.z); return d > RNG + .4 || d < .25 || !A.los(h.x, h.z, foe.x, foe.z) ? 0 : d; };
  function aim(h, a) {
    aimLock = false; if (h.bot) return a;
    const foe = A.heroes[1 - h.team], d = inReach(h, foe); if (!d) return a;
    const t = d / SP * .9, ta = Math.atan2(foe.x + foe.vx * t - h.x, foe.z + foe.vz * t - h.z), off = wrap(ta - a), cone = (h.tch ? .55 : .2) + Math.min(.3, .8 / d);
    if (Math.abs(off) >= cone) return a;
    aimLock = true; return a + off * (h.tch ? 1 : Math.min(1, (cone - Math.abs(off)) / (cone * .4)));   // a thumb gets the whole correction, a mouse less of it near the edge
  }
  // A quick tap shoots by itself: straight at the other one if in sight (it leads a runner only halfway, so a
  // careful aim is still better), or else to where the hero looks.
  function tapAim(h) { const foe = A.heroes[1 - h.team], d = inReach(h, foe); if (!d) return h.ang; const t = d / SP * .5; return Math.atan2(foe.x + foe.vx * t - h.x, foe.z + foe.vz * t - h.z); }
  // The band that shows where the paint will go, with a dot where it lands; they turn gold when the help has
  // found the other one. On a phone, a ring under the other one says that a tap would go at them.
  let aimL = null, aimD = null, lockR = null;
  function aimInit() {
    aimL = new T.Mesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .3, depthWrite: false })); aimL.visible = false; aimL.renderOrder = 3; A.group().add(aimL);
    aimD = new T.Mesh(new T.RingGeometry(.1, .2, 14), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .9, side: T.DoubleSide, depthWrite: false })); aimD.rotation.x = -Math.PI / 2; aimD.visible = false; aimD.renderOrder = 3; A.group().add(aimD);
    lockR = new T.Mesh(new T.RingGeometry(.5, .64, 4), new T.MeshBasicMaterial({ color: 0xffd23d, transparent: true, opacity: .95, side: T.DoubleSide, depthWrite: false })); lockR.rotation.x = -Math.PI / 2; lockR.visible = false; lockR.renderOrder = 3; A.group().add(lockR);
  }
  function aimView() {
    const h = A.my, live = h && h.alive && A.wait <= 0 && !A.over, show = live && A.inp.aim, foe = h && A.heroes[1 - h.team]; aimL.visible = aimD.visible = !!show; lockR.visible = false; if (!live) return;
    if (!show) { if (h.tch && inReach(h, foe)) { lockR.visible = true; lockR.position.set(foe.x, .1, foe.z); lockR.rotation.z = A.t * 1.2; lockR.material.color.set(0xffffff); lockR.material.opacity = .5 + Math.sin(A.t * 6) * .15; } return; }
    const a = aim(h, Math.atan2(h.ax, h.az)), lock = aimLock, sx = Math.sin(a), sz = Math.cos(a); let L = .4;
    while (L < RNG) { const cx = Math.floor(h.x + sx * L), cz = Math.floor(h.z + sz * L); if (!Wd.inb(cx, cz)) break; const i = Wd.I(cx, cz); if (Wd.solid[i] || Wd.hgt[i] || (A.occ[i] && A.occ[i].wall)) break; L += .2; }
    if (lock) L = Math.min(L, Math.max(.6, hyp(foe.x - h.x, foe.z - h.z)));
    const c = lock ? 0xffd23d : 0xffffff, ready = h.cd <= 0 && h.ammo > 0 && h.rel <= 0;
    aimL.position.set(h.x + sx * (L + .4) / 2, .5, h.z + sz * (L + .4) / 2); aimL.rotation.y = a; aimL.scale.set(lock ? .15 : .11, .02, Math.max(.05, L - .4));
    aimL.material.color.set(c); aimL.material.opacity = (lock ? .7 : .42) * (ready ? 1 : .55);
    aimD.position.set(h.x + sx * L, .5, h.z + sz * L); aimD.material.color.set(c); aimD.scale.setScalar(lock ? 1.3 : 1);
    if (lock) { lockR.visible = true; lockR.position.set(foe.x, .1, foe.z); lockR.rotation.z = A.t * 2.5; lockR.material.color.set(0xffd23d); lockR.material.opacity = .95; }
  }

  /* ---------- the little map in the corner ---------- */
  let mm = null, mctx, mbg; const MK = 3;
  function miniInit() {
    const W = G.W, H = G.H, bush = G.map.bush; mm = document.createElement('canvas'); mm.id = 'pbMap'; mm.width = W * MK; mm.height = H * MK; document.getElementById('arc').appendChild(mm); mctx = mm.getContext('2d');
    mbg = document.createElement('canvas'); mbg.width = mm.width; mbg.height = mm.height; const c = mbg.getContext('2d');
    const col = G.map.col, mini = G.map.mini || { wall: '#f1ead9', low: '#b79a72' };
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) { const i = Wd.I(x, z), k = Wd.kind[i]; if (!k) continue; c.fillStyle = k === Wd.K.WATER ? '#3f9fd0' : Wd.solid[i] || Wd.hgt[i] ? mini.wall : Wd.block[i] === 7 ? mini.low : bush && bush[i] ? '#2c7a40' : k === Wd.K.PATH ? col.path[0] : col.grass(x, z, i, 0); c.fillRect(x * MK, z * MK, MK, MK); }
    for (const t of [0, 1]) { const b = base(t); c.globalAlpha = .6; c.fillStyle = COL[t]; c.fillRect((b.x - 2.5) * MK, (b.z - 2.5) * MK, 5 * MK, 5 * MK); c.globalAlpha = 1; }
  }
  function miniDraw() {
    if (!mm) return; const c = mctx, me = A.my, blink = Math.floor(A.t * 4) % 2; c.clearRect(0, 0, mm.width, mm.height); c.drawImage(mbg, 0, 0);
    for (const th of A.things) if (th.alive) { c.fillStyle = '#ffffff'; c.fillRect(th.cx * MK, th.cz * MK, MK, MK); }
    for (const p of S.pads) if (p.k) { c.fillStyle = POW[p.k][1]; c.fillRect(p.x * MK - 2.5, p.z * MK - 2.5, 5, 5); }
    for (const h of A.heroes) {
      if (!h.alive || (h !== me && hidden(h, me))) continue;
      c.beginPath(); c.arc(h.x * MK, h.z * MK, h === me ? 4.2 : 3.6, 0, 6.2832); c.fillStyle = COL[h.team]; c.fill(); c.lineWidth = 1.6; c.strokeStyle = h === me ? '#ffffff' : '#141a36'; c.stroke();
    }
    for (const f of S.flags) {
      const home = !f.car && !(f.away > 0); if (!home && blink) continue; const x = f.x * MK, z = f.z * MK;
      c.fillStyle = '#ffffff'; c.fillRect(x - 1, z - 8, 2, 9); c.fillStyle = COL[f.team]; c.fillRect(x + 1, z - 8, 6, 5); c.strokeStyle = home ? '#141a36' : '#ffffff'; c.lineWidth = 1; c.strokeRect(x + 1, z - 8, 6, 5);
    }
  }

  /* ---------- flags and power-ups ---------- */
  function flagMesh(team) { const g = new T.Group(), p = A.box(.07, 1.5, .07, '#e9e2d0'), c = A.box(.56, .36, .05, COL[team], team ? 0x5a1030 : 0x10305a), b = A.box(.3, .08, .3, '#8a8f9d'); p.position.y = .75; c.position.set(.3, 1.28, 0); b.position.y = .04; g.add(p, c, b); g.cloth = c; A.group().add(g); return g; }
  function padMesh(p) { const g = new T.Group(), b = A.box(.4, .4, .4, '#ffffff'); g.add(b); g.box = b; g.position.set(p.x, .7, p.z); g.visible = false; A.group().add(g); const r = A.box(.9, .03, .9, '#f4f0e2'); r.position.set(p.x, .02, p.z); A.group().add(r); return g; }
  const base = t => ({ x: G.map.bases[t][0], z: G.map.bases[t][1] });
  function goHome(f) { const b = base(f.team); f.x = b.x; f.z = b.z; f.car = 0; f.away = 0; }
  function stepFlags(dt) {
    for (const f of S.flags) {
      const foe = A.heroes[1 - f.team], own = A.heroes[f.team];
      if (f.car) {
        const c = A.heroes[f.car - 1];
        if (!c.alive) { f.car = 0; f.away = 12; A.ev('to', 'La bandera de ' + NAME[f.team] + ' quedó tirada', ''); }
        else { f.x = c.x; f.z = c.z; const b = base(c.team); if (hyp(c.x - b.x, c.z - b.z) < 1.25) { S.score[c.team]++; goHome(f); A.ev('bn', '¡Punto para ' + c.name + '!', S.score[0] + ' — ' + S.score[1]); A.ev('s', 'level'); A.ev('b', b.x, 1, b.z, COL[c.team], 26, 4.5, .13); A.ev('sp', b.x, b.z, c.team, 2.4); } }
      } else {
        if (f.away > 0) { f.away -= dt; if (f.away <= 0 || (own.alive && hyp(own.x - f.x, own.z - f.z) < .9)) { if (f.away > 0) { A.ev('to', own.name + ' recuperó su bandera', 'good'); A.ev('s', 'rally'); } goHome(f); } }
        if (foe.alive && !f.car && hyp(foe.x - f.x, foe.z - f.z) < .85) { f.car = foe.id; f.away = 0; A.ev('to', '¡' + foe.name + ' tiene la bandera de ' + NAME[f.team] + '!', ''); A.ev('s', 'charge'); if (foe.bot) route(foe); }
      }
    }
  }
  function stepPads(dt) {
    for (const p of S.pads) {
      if (!p.k) { if ((p.t -= dt) <= 0) { p.k = PK[(Math.random() * PK.length) | 0]; A.ev('b', p.x, .7, p.z, POW[p.k][1], 6, 2, .09, 2); } continue; }
      for (const h of A.heroes) if (h.alive && hyp(h.x - p.x, h.z - p.z) < .8) {
        if (p.k === 'rapid') h.rapid = 7; else if (p.k === 'turbo') h.turbo = 7; else if (p.k === 'triple') h.triple = 7; else if (p.k === 'heal') h.hp = h.max; else h.shield = 2;
        A.ev('fl', POW[p.k][0], h.x, 1.6, h.z, 'gold'); A.ev('s', 'upgrade'); A.ev('r', h.x, h.z, 1.3, POW[p.k][1], .45); p.k = null; p.t = 22; break;
      }
    }
  }

  /* ---------- the machine ---------- */
  function bot(h, dt) {
    const ai = h.ai, df = BOT[A.o.diff] || BOT.normal, foe = A.heroes[1 - h.team], mine = S.flags[h.team], theirs = S.flags[1 - h.team];
    if (!h.alive) { h.fire = false; h.go = 0; h.dash = 0; return; }
    if (h.dash > 0) { h.dash -= dt; A.move(h, Math.sin(h.da) * 13 * dt, Math.cos(h.da) * 13 * dt); }
    const ds = hyp(foe.x - h.x, foe.z - h.z), sees = foe.alive && ds < RNG - 1 && !hidden(foe, h) && A.los(h.x, h.z, foe.x, foe.z);
    ai.seen = sees ? ai.seen + dt : 0;
    if ((ai.think -= dt) <= 0) {
      ai.think = .3; let g;
      const via = ai.via && !mine.car ? { x: ai.via[0], z: ai.via[1] } : null; if (via && hyp(via.x - h.x, via.z - h.z) < 5) ai.via = null;
      if (theirs.car === h.id) g = ai.via && via ? via : base(h.team);
      else if (mine.car) g = foe;
      else if (mine.away > 0 && hyp(mine.x - h.x, mine.z - h.z) < hyp(theirs.x - h.x, theirs.z - h.z) + 6) g = mine;
      else { const p = S.pads.find(q => q.k && hyp(q.x - h.x, q.z - h.z) < (h.hp < h.max ? 9 : 5)); g = p || (ai.via && via ? via : theirs); }
      ai.gx = g.x; ai.gz = g.z; A.flow([[g.x, g.z]], dist, true);
      if (Math.random() < .25) ai.side = -ai.side;
    }
    let ux = 0, uz = 0;
    if (hyp(ai.gx - h.x, ai.gz - h.z) < 1.1) { const l = hyp(ai.gx - h.x, ai.gz - h.z) || 1; ux = (ai.gx - h.x) / l; uz = (ai.gz - h.z) / l; }
    else if (A.flowDir(dist, h.x, h.z, true)) { ux = A.fd.x; uz = A.fd.z; }
    if (sees && ds < 6.5 && theirs.car !== h.id && !mine.car) { const px = -(foe.z - h.z) / ds, pz = (foe.x - h.x) / ds; ux = ux * .55 + px * ai.side * .8; uz = uz * .55 + pz * ai.side * .8; if (ds < 2.6) { ux -= (foe.x - h.x) / ds * .8; uz -= (foe.z - h.z) / ds * .8; } const l = hyp(ux, uz) || 1; ux /= l; uz /= l; }
    const sp = h.speed * speed(h) * df.sp, x0 = h.x, z0 = h.z;
    A.move(h, ux * sp * dt, uz * sp * dt); h.go = sp; if (ux || uz) h.fa = Math.atan2(ux, uz);
    if (hyp(h.x - x0, h.z - z0) < sp * dt * .25) { if ((ai.stuck += dt) > .5) { ai.stuck = 0; ai.side = -ai.side; A.move(h, rnd(-.3, .3), rnd(-.3, .3)); ai.think = 0; } } else ai.stuck = 0;
    // roll away when the paint starts to land
    if (df.gl && h.ds <= 0 && h.hurtT !== undefined && A.t - h.hurtT < .2 && Math.random() < df.gl && roll(h)) { h.dash = .2; h.da = ds > .1 ? Math.atan2(-(foe.z - h.z) * ai.side, (foe.x - h.x) * ai.side) : h.fa; }
    // shoot what it sees, a little late and a little off
    h.fire = false;
    if (sees && ai.seen > df.react) {
      if (h.cd <= 0 || ai.err === undefined) ai.err = rnd(-df.err, df.err);
      const lead = ds / SP, a = Math.atan2(foe.x + foe.vx * lead * .6 - h.x, foe.z + foe.vz * lead * .6 - h.z) + ai.err;
      h.ax = Math.sin(a); h.az = Math.cos(a); h.fire = true;
      if (df.gl && h.gl <= 0 && ds > 2.5 && ds < 7 && Math.random() < df.gl * dt * .6) throwIt(h, foe.x, foe.z);
    } else if (h.ammo <= 3 && h.rel <= 0 && h.ammo < MAG) h.rel = 1.2;
    if (theirs.car === h.id && sees && ds < 5 && h.bk > 0 && Math.random() < dt * .5) bunker(h, Math.floor(h.x + (foe.x - h.x) / ds * 1.1), Math.floor(h.z + (foe.z - h.z) / ds * 1.1));
  }
  const route = h => { h.ai.via = G.map.via && Math.random() < .45 ? G.map.via : null; };
  function speed(h) { const p = paintAt(h.x, h.z); return (p === h.team + 1 ? 1.14 : p ? .86 : 1) * (h.turbo > 0 ? 1.32 : 1) * (S.flags[1 - h.team].car === h.id ? .88 : 1); }

  /* ---------- gadgets ---------- */
  function mkThing(type, cx, cz, team, lv, id) {
    const c = lv === 3 ? '#ffc83d' : COL[(lv || 1) - 1];
    return A.addThing({ id, type: 'bunker', cx, cz, team: -1, lv: lv || 1, hp: 6, block: 1, wall: 1, own: 1, H: .95, born: A.t, g: VOX.mesh([[0, 0, 0, 9.2, 5, 9.2, c], [0, 5, 0, 8.4, 3.2, 8.4, VOX.mixC(c, '#ffffff', .28)], [0, 8.2, 0, 2, .5, 2, '#ffffff']], .1) });
  }
  function bunker(h, cx, cz) {
    if (!h.alive || h.bk <= 0) return;
    if (!A.canPlace(cx, cz) || S.flags.some(f => !f.car && hyp(f.x - cx - .5, f.z - cz - .5) < 1.2)) { if (h.local) { A.toast('Ahí no cabe', 'bad'); G.sfx('error'); } return; }
    h.bk--; const mine = A.things.filter(t => t.alive && t.lv === h.team + 1); if (mine.length >= 4) mine.sort((a, b) => a.born - b.born)[0].alive = false;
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
    h.ds = ROLL; h.inv = Math.max(h.inv, .38); A.ev('r', h.x, h.z, .9, '#ffffff', .3); A.ev('s', 'move'); return true;
  }

  A.reg('paint', {
    name: 'Paintball', col: '#4f8dff', map: 'arena_paint', maps: FIELDS, go: '¡Por la bandera!', noHeroBar: true, aimFirst: true, tapFire: true, vw: 23, dmin: 29.5,
    tag: 'Uno contra uno en cuatro campos enormes en forma de U: El Campo, Wall Street, El Corporativo y El Olimpo. Roba la bandera del otro y llévala a tu base.',
    modes: [{ k: 'bot', name: 'Contra la máquina', sub: 'para practicar' }, { k: 'vs', name: '1 contra 1', net: 1 }],
    how: () => ['Lucho sale del lado azul y Yorka del rosa. Gana quien lleve <b>3 banderas</b> a su base, o quien lleve más cuando se acaben los 6 minutos.',
      'Hay <b>cuatro campos</b> y todos tienen forma de U: las banderas no quedan frente a frente. Se llega <b>dando la vuelta</b> o por el <b>atajo del centro</b>, que es más corto pero no tiene dónde cubrirse. El <b>mapita</b> muestra las bases, las banderas y las mejoras.',
      'Con el pulgar derecho se dispara de tres formas. <b>Un toque</b>: dispara solo hacia el otro, si lo tienes a la vista. <b>Arrastrar y soltar</b>: apuntas con calma y al soltar sale el tiro. <b>Empujar hasta el borde</b>: dispara sin parar.',
      'La franja muestra a dónde va la bolita y se pone <b>amarilla</b> cuando ya le atinas: el juego te ayuda a apuntar. Un aro blanco bajo el otro avisa que con un toque le tiras.',
      'Tienes 8 bolitas; se recargan solas al acabarse o si dejas de disparar un momento. <b>Tres pintadas</b> y sales unos segundos. Si llevabas la bandera, se cae.',
      'Cúbrete detrás de las <b>casas</b>, los edificios y los <b>búnkers</b>. Por las ventanas, las rendijas, las cercas y los muebles bajos no se pasa, pero las bolitas sí.',
      'En el <b>pasto alto</b>, los arbustos, las plantas de la oficina o el trigo, el otro no te ve de lejos, a menos que dispares o lleves la bandera.',
      '<b>Rodar</b>: un salto rápido que esquiva la pintura. <b>Búnker</b>: un inflable para cubrirte. <b>Globo</b>: explota y pinta todo alrededor.',
      'La pintura queda en el piso: sobre tu color corres más rápido y sobre el otro, más lento. Si empatan en banderas, gana quien pintó más.',
      'Por el campo aparecen mejoras: ráfaga, triple, escudo, turbo y curación.',
      'En compu: WASD, ratón para apuntar y disparar, R recarga, Shift rueda, Q búnker, E globo.'],
    record() { const r = A.rec('paint'), a = []; if (r.bot) a.push('Contra la máquina: ' + (r.bot.w || 0) + ' ganadas, ' + (r.bot.l || 0) + ' perdidas'); if (r.vs) a.push('Entre ustedes: Lucho ' + (r.vs.lucho || 0) + ' — ' + (r.vs.yorka || 0) + ' Yorka'); return a.join('<br>'); },
    init(o) {
      const bs = G.map.bases;
      S = { score: [0, 0], time: TIME, tags: [0, 0], endT: 0, pc: [0, 0], flags: [0, 1].map(t => ({ team: t, x: bs[t][0], z: bs[t][1], car: 0, away: 0 })), pads: G.map.pads.map((p, i) => ({ x: p[0], z: p[1], k: null, t: 4 + ((i >> 1) % 6) * 3.5 })), ld: { x: 0, z: 0 } };
      dist = dist || A.newDist(); paintInit(); aimInit(); miniInit();
      for (const t of [0, 1]) { const h = A.addHero(t ? 'yorka' : 'lucho', t, bs[t][0] + (t ? 1.4 : -1.4), bs[t][1], { max: 3, hp: 3, speed: 4.7, ammo: MAG, rel: 0, bk: 2, bkT: 0, gl: 0, rapid: 0, turbo: 0, triple: 0, shield: 0, out: 0, ds: 0, dash: 0, da: 0, vx: 0, vz: 0, shotT: -9, lastShot: 0 }); h.px = h.x; h.pz = h.z; }
      A.my = A.hero(o.me); if (o.mode === 'bot') { const b = A.heroes.find(h => h !== A.my); b.bot = true; b.ai = { think: 0, side: 1, seen: 0, stuck: 0, gx: b.x, gz: b.z }; route(b); }
      for (const f of S.flags) f.m = flagMesh(f.team); for (const p of S.pads) p.m = padMesh(p);
      for (const t of [0, 1]) splat(bs[t][0], bs[t][1], t, 2.7);
      A.setActs([{ id: 'rl', name: 'Recargar', key: 'R', code: 'KeyR' }, { id: 'ds', name: 'Rodar', key: 'Shift', code: 'ShiftLeft' }, { id: 'bk', name: 'Búnker', key: 'Q', code: 'KeyQ', cls: 'c' + A.my.team }, { id: 'gl', name: 'Globo', key: 'E', code: 'KeyE', cls: 'c' + A.my.team }]);
    },
    clear() {
      if (plane) { plane.geometry.dispose(); plane.material.dispose(); tex.dispose(); plane = null; grid = null; }
      if (aimL) { for (const m of [aimL, aimD, lockR]) { m.geometry.dispose(); m.material.dispose(); } aimL = aimD = lockR = null; }
      if (mm) { mm.remove(); mm = mbg = null; }
    },
    mkThing, mkMob: () => null, bot, speed, tapAim, state: () => S, lead: () => S.ld,
    hide: h => h !== A.my && hidden(h, A.my),
    weapon(h) { return { k: 'pball', col: COL[h.team], dmg: 1, rate: h.rapid > 0 ? RATE * .55 : RATE, sp: SP, rng: RNG, r: .22, aim, jit: .015, n: h.triple > 0 ? 3 : 1, spread: .17, sfx: 'pop' }; },
    canFire: h => h.ammo > 0 && h.rel <= 0,
    onFire(h) {
      h.ammo--; if (h.ammo <= 0) h.rel = 1.5; h.lastShot = A.t;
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
      e.inv = .25; A.ev('b', e.x, .9, e.z, COL[1 - e.team], 12, 3.4, .12); A.ev('hit', e.id, src && src.own || 0, Math.max(0, e.hp - dmg), Math.round(e.x * 10) / 10, Math.round(e.z * 10) / 10);
    },
    ev: {
      sp: (x, z, t, r) => splat(x, z, t, r),
      // whoever got painted feels it; whoever painted hears it and sees how many are left
      hit(id, by, left, x, z) {
        const me = A.my; if (!me) return;
        if (me.id === id) { G.cam.shake = Math.max(G.cam.shake, .25); G.ui.kit.buzz(50); G.sfx('hurt'); }
        else if (me.id === by) { G.sfx('ding'); G.ui.kit.buzz(18); G.ui.float(left > 0 ? '¡Le diste! ' + (3 - left) + '/3' : '¡Pintado!', x, 1.7, z, left > 0 ? 'gold' : 'combo'); G.fxKit.ring(x, z, .8, '#ffffff', .25); }
        else G.sfx('hurt');
      }
    },
    onDeath(e, src) {
      if (e.kind === 'hero') { e.out = OUT; e.fire = false; e.dash = 0; S.tags[1 - e.team]++; A.ev('s', 'ko'); A.ev('b', e.x, .9, e.z, COL[1 - e.team], 22, 4.5, .13); A.ev('sp', e.x, e.z, 1 - e.team, 1.5); A.ev('to', '¡' + NAME[1 - e.team] + ' pintó a ' + e.name + '!', ''); }
      else { A.ev('b', e.x, .6, e.z, '#ffffff', 10, 3, .12); A.ev('s', 'sell'); }
    },
    onShotEnd(s, why, e) { if (s.fx || s.lob) return; const k = why === 1 ? .12 : 0; A.ev('sp', s.x - s.vx / s.sp * k, s.z - s.vz / s.sp * k, s.team, e && e.kind === 'hero' ? .75 : .52); },
    onLand(s) {
      if (s.fx) return; const x = s.lob[0], z = s.lob[1];
      A.ev('sp', x, z, s.team, 2); A.ev('b', x, .5, z, COL[s.team], 26, 5, .13); A.ev('f', x, .6, z, 2, COL[s.team], .25); A.ev('s', 'boom'); A.ev('k', .3);
      A.blast(x, z, 1.9, 0, s.team, s, (t, d) => t.kind === 'hero' ? (A.los(x, z, t.x, t.z) ? (d < .9 ? 2 : 1) : 0) : 3);
    },
    step(dt) {
      for (const h of A.heroes) {
        if (h.rel > 0 && (h.rel -= dt) <= 0) h.ammo = MAG;
        if (h.alive && h.ammo < MAG && h.rel <= 0 && A.t - h.lastShot > 2.6) h.rel = 1;   // it reloads by itself when the shooting stops
        if (h.gl > 0) h.gl -= dt; if (h.rapid > 0) h.rapid -= dt; if (h.turbo > 0) h.turbo -= dt; if (h.triple > 0) h.triple -= dt; if (h.ds > 0) h.ds -= dt;
        if (h.bk < 2 && (h.bkT += dt) >= 13) { h.bkT = 0; h.bk++; }
        if (!h.alive && (h.out -= dt) <= 0) { const b = base(h.team); A.place(h, b.x + (h.team ? 1.4 : -1.4), b.z); h.px = h.x; h.pz = h.z; h.alive = true; h.hp = h.max; h.ammo = MAG; h.rel = 0; h.inv = 1.6; h.shield = 0; if (h.bot) route(h); A.ev('r', h.x, h.z, 1.4, COL[h.team], .5); }
      }
      stepFlags(dt); stepPads(dt);
      S.pc[0] = pct(0); S.pc[1] = pct(1);
      if (S.endT > 0) { if ((S.endT -= dt) <= 0) { S.endT = -1; A.finish({ sc: S.score, pc: S.fpc || S.pc, tg: S.tags, w: S.win }); } return; }
      if (S.endT < 0) return;
      S.time -= dt; let w = -1;
      if (S.score[0] >= WIN) w = 0; else if (S.score[1] >= WIN) w = 1;
      else if (S.time <= 0) w = S.score[0] !== S.score[1] ? (S.score[0] > S.score[1] ? 0 : 1) : S.pc[0] !== S.pc[1] ? (S.pc[0] > S.pc[1] ? 0 : 1) : 2;
      if (w >= 0) { S.win = w; S.endT = 1.3; S.fpc = S.pc.slice(); A.ev('s', 'clear'); }   // the paint count that decided it is the one shown
    },
    view(dt) {
      // how fast each one is going (to lead the shots) and when they last gave themselves away
      for (const h of A.heroes) { if (dt > 0) { const k = Math.min(1, dt * 12); h.vx += (clamp((h.x - h.px) / dt, -7, 7) - h.vx) * k; h.vz += (clamp((h.z - h.pz) / dt, -7, 7) - h.vz) * k; } h.px = h.x; h.pz = h.z; if (h.shooting && h.alive) h.shotT = A.t; }
      for (const f of S.flags) { const c = f.car ? A.heroes[f.car - 1] : null; f.m.position.set(c ? c.x - Math.sin(c.ang) * .28 : f.x, c ? .5 : f.away > 0 ? 0 : .03, c ? c.z - Math.cos(c.ang) * .28 : f.z); f.m.rotation.y = c ? c.ang : A.t * .8; f.m.rotation.z = f.away > 0 && !c ? .5 : 0; f.m.cloth.scale.x = .56 * (1 + Math.sin(A.t * 6 + f.team) * .08); }
      for (const p of S.pads) { p.m.visible = !!p.k; if (p.k) { p.m.rotation.y += dt * 2; p.m.position.y = .7 + Math.sin(A.t * 3 + p.x) * .1; p.m.box.material = A.mat(POW[p.k][1], 0x333333); } }
      aimView();
      // the camera looks a little ahead: to where the thumb aims, or to where the hero runs
      const me = A.my, ld = S.ld; let lx = 0, lz = 0;
      if (me && me.alive) { const i = A.inp; if (!me.tch) { const k = Math.min(2.2, hyp((i.gx || me.x) - me.x, (i.gz || me.z) - me.z) * .22); lx = me.ax * k; lz = me.az * k; } else if (i.aim) { lx = me.ax * 2.4; lz = me.az * 2.4; } else if (me.go > .5) { lx = Math.sin(me.fa) * 1.5; lz = Math.cos(me.fa) * 1.5; } }
      const k = Math.min(1, dt * 3.5); ld.x += (lx - ld.x) * k; ld.z += (lz - ld.z) * k;
    },
    endView(d) {
      const me = A.my.team, w = d.w, tie = w === 2, win = w === me, mode = A.o.mode, r = A.rec('paint');
      if (mode === 'bot') { const b = r.bot || (r.bot = { w: 0, l: 0 }); if (win) b.w++; else if (!tie) b.l++; } else if (!tie) { const v = r.vs || (r.vs = { lucho: 0, yorka: 0 }); v[w ? 'yorka' : 'lucho']++; }
      A.saveRec();
      return { title: tie ? 'Empate' : win ? '¡Ganaste!' : 'Ganó ' + NAME[w], sub: 'Banderas: Lucho ' + d.sc[0] + ' — ' + d.sc[1] + ' Yorka', win: tie ? null : win, rows: [['Pintura de Lucho', d.pc[0] + '%'], ['Pintura de Yorka', d.pc[1] + '%'], ['Pintadas de Lucho', d.tg[0]], ['Pintadas de Yorka', d.tg[1]]] };
    },
    hud() {
      miniDraw();
      const h = A.my, pips = n => '<span class="pips">' + [0, 1, 2].map(i => `<u${i < n ? ' class="on"' : ''}></u>`).join('') + '</span>', chip = (t, c) => '<span class="ap" style="border-color:' + c + '">' + t + '</span>';
      return `<span class="ap t0"><small>Lucho</small><i class="c0">${pips(A.heroes[0].alive ? A.heroes[0].hp : 0)}</i><b>${S.score[0]}</b></span><span class="ap${S.time < 30 ? ' hot' : ''}">${A.clock(S.time)}</span><span class="ap t1"><b>${S.score[1]}</b><i class="c1">${pips(A.heroes[1].alive ? A.heroes[1].hp : 0)}</i><small>Yorka</small></span>` +
        `<span class="ap"><small>Pintura</small><i class="c0">${S.pc[0]}%</i> · <i class="c1">${S.pc[1]}%</i></span>` + (hidden(h) ? chip('Escondido', '#3f9a4a') : '') + (h.shield > 0 ? chip('Escudo ' + h.shield, '#7fe3ff') : '') + (h.rapid > 0 ? chip('Ráfaga', '#ffc83d') : '') + (h.triple > 0 ? chip('Triple', '#c58bff') : '') + (h.turbo > 0 ? chip('Turbo', '#6fe04a') : '');
    },
    acts() {
      const h = A.my, mine = S.flags[h.team], theirs = S.flags[1 - h.team];
      A.act('rl', { n: h.rel > 0 ? '…' : h.ammo + '/' + MAG, cd: h.rel > 0 ? h.rel / 1.5 : 0, cls: h.ammo <= 2 && h.rel <= 0 ? 'go' : '' }); A.act('ds', { cd: h.ds / ROLL, n: h.ds > 0 ? Math.ceil(h.ds) : '' }); A.act('bk', { n: h.bk, off: h.bk <= 0 }); A.act('gl', { cd: h.gl / 7, n: h.gl > 0 ? Math.ceil(h.gl) : '' });
      A.tip(!h.alive ? 'Te pintaron. Vuelves en ' + Math.max(1, Math.ceil(h.out)) + '…' : theirs.car === h.id ? '¡Llévala a tu base!' : mine.car ? '¡Tienen tu bandera! Píntale para que la suelte' : mine.away > 0 ? 'Tu bandera está tirada: tócala para recuperarla' : '');
    },
    pack() { return [S.score[0], S.score[1], Math.ceil(S.time), S.pc[0], S.pc[1], S.flags.map(f => [Math.round(f.x * 20), Math.round(f.z * 20), f.car, Math.ceil(f.away)]), S.pads.map(p => p.k ? PK.indexOf(p.k) + 1 : 0)]; },
    unpack(a) { S.score[0] = a[0]; S.score[1] = a[1]; S.time = a[2]; S.pc[0] = a[3]; S.pc[1] = a[4]; a[5].forEach((f, i) => { const o = S.flags[i]; o.x = f[0] / 20; o.z = f[1] / 20; o.car = f[2]; o.away = f[3]; }); a[6].forEach((k, i) => { S.pads[i].k = k ? PK[k - 1] : null; }); },
    packHero: h => [h.ammo, Math.round(Math.max(0, h.rel) * 10), h.bk, Math.round(Math.max(0, h.gl) * 10), h.shield, h.rapid > 0 ? 1 : 0, h.turbo > 0 ? 1 : 0, Math.round(Math.max(0, h.out) * 10), h.triple > 0 ? 1 : 0, Math.round(Math.max(0, h.ds) * 10)],
    unpackHero(h, a, i) {
      if (!(h === A.my && h.rel > 0 && a[i + 1] > 0)) { h.ammo = a[i]; h.rel = a[i + 1] / 10; }
      h.bk = a[i + 2]; h.gl = a[i + 3] / 10; h.shield = a[i + 4]; h.rapid = a[i + 5]; h.turbo = a[i + 6]; h.out = a[i + 7] / 10; h.triple = a[i + 8];
      if (!(h === A.my && A.t < (h.dsL || 0))) h.ds = a[i + 9] / 10;
    }
  });
})();
