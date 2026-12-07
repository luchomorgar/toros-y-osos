/* La Horda (Beta): hold the arena against waves that come in through four portals.
   Kills in a row build a streak; the streak opens better shots and gadgets for the rest of the game.
   After every wave each hero picks one upgrade out of three, kills charge a Súper, elites and special
   waves break the routine and the horde leaves power-ups behind. */
(function () {
  'use strict';
  const A = G.arc, EN = G.ENEMIES, clamp = A.clamp, rnd = A.rnd, hyp = A.hyp, T = THREE;
  // life, speed (cells a second), bite, body, points, cost in a wave and the first wave it shows up in
  const MOB = {
    s: { hp: 22, sp: 1.7, dmg: 6, r: .3, pts: 10, cost: 1, from: 1 },
    g: { hp: 16, sp: 3, dmg: 5, r: .26, pts: 15, cost: 1.3, from: 2 },
    w: { hp: 30, sp: 3.7, dmg: 8, r: .3, pts: 20, cost: 1.9, from: 3 },
    b: { hp: 14, sp: 3.3, dmg: 5, r: .26, pts: 20, cost: 1.6, from: 4, fly: 1 },
    h: { hp: 34, sp: 1.8, dmg: 9, r: .28, pts: 30, cost: 2.6, from: 6, shoot: 1 },
    o: { hp: 110, sp: 1.5, dmg: 14, r: .36, pts: 45, cost: 4, from: 7 },
    S: { hp: 130, sp: 1.35, dmg: 12, r: .44, pts: 50, cost: 5, from: 9, split: 3 },
    t: { hp: 260, sp: 1.15, dmg: 22, r: .48, pts: 90, cost: 9, from: 11, slam: [1.7, 5] },
    B: { hp: 900, sp: 1.3, dmg: 26, r: .7, pts: 500, boss: 1, slam: [3, 6.5] },
    T: { hp: 900, sp: 1.3, dmg: 26, r: .7, pts: 500, boss: 1, charge: 1 }
  };
  // What a streak opens, for the rest of the game
  const UNL = [[5, 'barrel', 'Barriles explosivos', 'Ponlos con su botón y dispárales'], [10, 'rapid', 'Disparo rápido', ''], [15, 'tower', 'Mini torre', 'Dispara sola un rato'], [20, 'triple', 'Disparo triple', ''], [26, 'wall', 'Barricadas', 'Detienen a la horda'], [34, 'pierce', 'Disparo que atraviesa', ''], [45, 'storm', 'Tormenta', 'Con racha de 20 o más caen rayos']];
  const has = k => { const i = UNL.findIndex(u => u[1] === k); return S.unl > i; };
  const DIFF = { easy: { hp: .8, n: .8, dmg: .7 }, normal: { hp: 1, n: 1, dmg: 1 }, hard: { hp: 1.25, n: 1.2, dmg: 1.3 } };
  // The upgrades between waves: name, what it does and how many times it can be taken
  const PK = {
    dmg: ['Fuerza', 'Tus disparos pegan 20% más', 5], rate: ['Gatillo fácil', 'Disparas 12% más rápido', 4], multi: ['Disparo doble', 'Un proyectil más en cada disparo', 2],
    crit: ['Golpe crítico', 'Uno de cada siete disparos pega triple', 3], ric: ['Rebote', 'El disparo salta a otro enemigo cercano', 2], boom: ['Bajas explosivas', 'Los que derrotas pueden estallar', 3],
    fire: ['Fuego', 'Tus disparos dejan ardiendo al enemigo', 3], orb: ['Guardián', 'Una esfera gira a tu alrededor y golpea', 3], hp: ['Corazón grande', '30 más de vida, y te cura', 5],
    armor: ['Piel dura', 'Recibes 12% menos daño', 3], vamp: ['Botín', 'Cada baja tuya te cura un poco', 3], thorn: ['Espinas', 'Quien te muerde sale lastimado', 3],
    fen: ['Ave fénix', 'Una vez por partida te levantas al caer', 1], spd: ['Tenis nuevos', 'Corres 7% más rápido', 3], cd: ['Reloj rápido', 'Tus habilidades vuelven 15% antes', 3],
    combo: ['Racha larga', 'La racha aguanta un segundo más', 2], gad: ['Mochila', 'Un objeto más de cada tipo por oleada', 2], sup: ['Batería', 'Tu Súper se carga 30% más rápido', 2]
  }, PKK = Object.keys(PK);
  // What the horde leaves behind, besides hearts and boxes
  const POW = { fury: ['Furia', '#ff5a2a'], shield: ['Escudo', '#4fa8ff'], bomb: ['¡Bomba!', '#2a2c36'], ice: ['Hielo', '#bfeeff'], x2: ['Puntos dobles', '#ffc83d'] }, POWK = Object.keys(POW), DK = ['heart', 'box'].concat(POWK);
  // One wave in five is not like the others
  const SPEC = [['Jauría', '¡Vienen corriendo!'], ['Noche de murciélagos', 'Llegan volando por todos lados'], ['Lluvia de barriles', 'Hay barriles por toda la arena'], ['Horda dorada', 'Son más, pero todo vale el doble']];
  const MEDAL = [[20, 'diamante'], [15, 'oro'], [10, 'plata'], [5, 'bronce']];
  let S = null, dist = null, flowT = 0, drops = [], booms = [], stams = [], runners = [], bullP = null, shMat = null, lastSheet = '';
  const coop = () => A.heroes.length > 1, pk = (h, k) => (h.pk && h.pk[k]) || 0, cdk = h => Math.pow(.85, pk(h, 'cd'));
  const special = n => n % 5 === 3 ? ((n - 3) / 5) % 4 : -1;

  function mkMob(type, x, z, team, id) {
    const base = type[0], d = MOB[base]; if (!d) return null;
    const el = type[1] === '+', g = G.enemyModel(base), sc = (EN[base].sc || 1) * (el ? 1.25 : 1), n = S.wave, mul = (d.boss ? 1 + (n / 5 - 1) * .7 : 1 + (n - 1) * .08) * S.df.hp * (coop() ? 1.3 : 1) * (el ? 3 : 1);
    return A.addMob({ id, type, base, el, def: d, g, x, z, team: 2, hp: Math.round(d.hp * mul), r: d.r * (el ? 1.15 : 1), br: Math.min(d.r, .42), fly: d.fly, sc, H: g.H * (el ? 1.25 : 1), atk: .4, cdS: rnd(2, 4), mode: 0, barW: d.boss ? 1.4 : el ? 1 : .7, showBar: !!d.boss || el, turn: d.boss ? 5 : 9, mark: el ? 1 : 0, ringCol: '#ffc83d', burn: 0 });
  }
  const C = VOX.C;
  function mkThing(type, cx, cz, team, lv, id) {
    if (type === 'barrel') return A.addThing({ id, type, cx, cz, team: -1, hp: 8, block: 1, own: 1, H: .8, g: VOX.mesh([[0, 0, 0, 5, 6.4, 5, '#d8402f'], [0, 1.2, 0, 5.4, .9, 5.4, '#ffc83d'], [0, 4.4, 0, 5.4, .9, 5.4, '#ffc83d'], [0, 6.4, 0, 3.6, .5, 3.6, '#8a1c1c'], [0, 6.9, 0, .7, 1, .7, '#2b2f45']], .12) });
    if (type === 'wall') return A.addThing({ id, type, cx, cz, team: 0, hp: 120, block: 1, own: 1, H: .9, g: VOX.mesh([[0, 0, 0, 9.4, 3, 5, C.wood], [0, 3, 0, 9.4, 3, 5, C.woodD], [0, 6, 0, 9.4, 1.6, 5, C.wood], [-3.4, 0, 2.8, 1.2, 8.6, 1, C.woodD], [3.4, 0, 2.8, 1.2, 8.6, 1, C.woodD], [0, 7.6, 0, 1.4, 1.6, 1.4, C.stL], [-3, 7.6, 0, 1.4, 1.2, 1.4, C.stL], [3, 7.6, 0, 1.4, 1.2, 1.4, C.stL]], .1) });
    if (type === 'tower') { const g = VOX.TOWER.archer(1); g.scale.setScalar(.72); return A.addThing({ id, type, cx, cz, team: 0, hp: 80, block: 1, own: 1, H: 1.25, sc: .72, g, life: 26, cd: .3 }); }
    return null;
  }

  /* ---------- waves ---------- */
  function waveList(n) {
    const boss = n % 5 === 0, sp = special(n), b0 = boss ? 2 : 0, list = [];
    let pool = Object.keys(MOB).filter(k => MOB[k].from && n >= MOB[k].from);
    if (sp === 0) pool = ['g', 'w', 'w']; else if (sp === 1) pool = ['b', 'b', 'b', 'h'];
    let budget = (7 + n * 3.6 + n * n * .13) * S.df.n * (coop() ? 1.5 : 1) * (sp === 3 ? 1.4 : sp >= 0 ? 1.12 : 1);
    if (boss) { list.push('B', 'T'); budget *= .55; }
    while (budget > 0) { let k = pool[(Math.random() * pool.length) | 0]; if (Math.random() < .35) k = pool[(Math.random() * Math.min(3, pool.length)) | 0]; if (Math.random() < .2) k = pool[pool.length - 1]; list.push(k); budget -= MOB[k].cost; }
    for (let i = list.length - 1; i > b0; i--) { const j = b0 + ((Math.random() * (i + 1 - b0)) | 0), t = list[i]; list[i] = list[j]; list[j] = t; }
    // from the fourth wave on, a few of them are elites
    for (let e = n < 4 ? 0 : n >= 12 ? 3 : n >= 8 ? 2 : 1, tries = 0; e > 0 && tries < 60; tries++) { const i = b0 + ((Math.random() * (list.length - b0)) | 0), k = list[i]; if (k && k.length === 1 && (MOB[k].cost >= 1.3 || tries > 40)) { list[i] = k + '+'; e--; } }
    return list;
  }
  function nextWave() {
    S.wave++; S.queue = waveList(S.wave); S.total = S.queue.length; S.spawnT = 1; S.rest = 0;
    const n = S.wave, boss = n % 5 === 0, sp = special(n); S.x2w = sp === 3;
    if (sp === 2) for (let i = 0, k = 0; i < 90 && k < 10; i++) { const cx = 2 + ((Math.random() * (G.W - 4)) | 0), cz = 2 + ((Math.random() * (G.H - 4)) | 0); if (A.canPlace(cx, cz)) { mkThing('barrel', cx, cz); k++; } }
    A.ev('bn', 'Oleada ' + n, boss ? '¡Vienen el Gran Oso y el Gran Toro!' : sp >= 0 ? SPEC[sp][0] + ': ' + SPEC[sp][1].toLowerCase() : n === 1 ? 'Aguanta todo lo que puedas' : ''); A.ev('s', boss ? 'roar' : 'wave');
  }
  function spawnOne() {
    const type = S.queue.shift(), gates = G.map.gates, d = MOB[type[0]], gi = d.boss ? (type === 'B' ? 0 : 1) : (Math.random() * gates.length) | 0, gt = gates[gi], side = gi < 2;
    const x = clamp(gt[0] + (side ? (gi ? -.4 : .4) : rnd(-.7, .7)), 1.4, G.W - 1.4), z = clamp(gt[1] + (side ? rnd(-.7, .7) : (gi === 2 ? .4 : -.4)), 1.4, G.H - 1.4);
    mkMob(type, x, z); A.ev('b', x, .6, z, '#ff7a3a', 6, 2.4, .1, 3); if (type[1] === '+') A.ev('fl', '¡Élite!', x, 1.7, z, 'gold');
  }

  /* ---------- the horde ---------- */
  const alive = () => A.heroes.filter(h => h.alive);
  function target(m) { let b = null, bd = 1e9; for (const h of A.heroes) { if (!h.alive) continue; const d = (h.x - m.x) * (h.x - m.x) + (h.z - m.z) * (h.z - m.z); if (d < bd) { bd = d; b = h; } } return b; }
  function bite(m, e, dmg) { if (A.hurt(e, dmg * S.df.dmg, m) && e.kind === 'hero') { A.ev('b', e.x, .8, e.z, '#ff5a4a', 5, 2.4, .09); } }
  function stepMob(m, dt) {
    const d = m.def; if (m.stun > 0) { m.go = 0; return; }
    const h = target(m); if (!h) { m.go = 0; return; }
    if (m.burn > 0) { m.burn -= dt; if ((m.bt = (m.bt || 0) - dt) <= 0) { m.bt = .5; A.hurt(m, m.burnD * .5, { own: m.burnO }); if (!m.alive) return; A.ev('b', m.x, m.H * .6, m.z, '#ff8a3a', 2, 1.4, .07, -2); } }
    if (d.boss && !m.rage && S.wave >= 10 && m.hp < m.max * .5) { m.rage = 1; A.ev('fl', '¡Furioso!', m.x, m.H + .6, m.z, 'combo'); A.ev('s', 'roar'); A.ev('r', m.x, m.z, 2.4, '#ff5a4a', .6); }
    const dx = h.x - m.x, dz = h.z - m.z, ds = hyp(dx, dz), sp = d.sp * (m.slow > 0 ? .55 : 1) * (S.wave > 12 ? 1.12 : 1) * (m.el ? 1.12 : 1) * (m.rage ? 1.3 : 1);
    m.atk -= dt; m.cdS -= dt * (m.rage ? 1.6 : 1);
    // a wind-up, then the big hit
    if (m.mode === 1) { m.go = 0; m.tm -= dt; if (m.tm <= 0) { if (d.charge) { m.mode = 2; m.tm = .95; A.ev('s', 'charge'); } else { m.mode = 0; A.ev('r', m.x, m.z, d.slam[0] + .3, '#ff8a3a', .45); A.ev('s', 'slam'); A.ev('k', d.boss ? .5 : .25); A.blast(m.x, m.z, d.slam[0], 0, 2, m, e => e.kind === 'hero' ? d.dmg * 1.15 * S.df.dmg : e.type === 'barrel' ? 9 : 45); } } return; }
    if (m.mode === 2) {
      m.tm -= dt; m.go = 9; const ok = A.move(m, m.cx * 9 * dt, m.cz * 9 * dt);
      for (const e of A.heroes) if (e.alive && hyp(e.x - m.x, e.z - m.z) < m.r + e.r + .15) { if (A.hurt(e, d.dmg * 1.4 * S.df.dmg, m)) { e.stun = .5; A.ev('k', .5); A.ev('s', 'slam'); } m.tm = 0; }
      if (!ok && A.bump && A.bump.hp) { A.hurt(A.bump, 80, m); }
      if (!ok || m.tm <= 0) { m.mode = 0; m.cdS = 5.5; if (!ok) { m.stun = .9; A.ev('b', m.x, .8, m.z, '#cfcfcf', 8, 2.6, .1); } }
      return;
    }
    if (d.charge && m.cdS <= 0 && ds > 2.5 && ds < 9 && A.los(m.x, m.z, h.x, h.z)) { m.mode = 1; m.tm = .75; m.cx = dx / ds; m.cz = dz / ds; m.ta = Math.atan2(dx, dz); A.ev('r', m.x, m.z, 1.4, '#ffd24a', .7); A.ev('fl', '!', m.x, m.H + .5, m.z, 'life'); return; }
    if (d.slam && m.cdS <= 0 && ds < d.slam[0] - .3) { m.mode = 1; m.tm = d.boss ? .7 : .55; m.cdS = d.slam[1]; A.ev('r', m.x, m.z, d.slam[0], '#ff5a4a', m.tm + .1); return; }
    if (d.shoot && ds < 6.6 && ds > 1.2 && A.los(m.x, m.z, h.x, h.z)) {
      m.ta = Math.atan2(dx, dz); m.go = 0;
      if (ds < 3) { A.move(m, -dx / ds * sp * .7 * dt, -dz / ds * sp * .7 * dt); m.go = sp * .7; }
      if (m.cdS <= 0) { m.cdS = 2.5; A.shoot({ k: 'bolt', x: m.x, z: m.z, a: m.ta, sp: 7.5, team: 2, dmg: d.dmg * S.df.dmg, rng: 8.5, own: m.id, r: .2 }); A.ev('s', 'zap'); }
      return;
    }
    if (ds < m.r + h.r + .22) { m.go = 0; m.ta = Math.atan2(dx, dz); if (m.atk <= 0) { m.atk = .85; bite(m, h, d.dmg * (m.el ? 1.25 : 1)); } return; }
    let ux, uz;
    if (d.fly || (ds < 1.7 && A.los(m.x, m.z, h.x, h.z)) || !A.flowDir(dist, m.x, m.z)) { ux = dx / ds; uz = dz / ds; } else { ux = A.fd.x; uz = A.fd.z; }
    const ok = A.move(m, ux * sp * dt, uz * sp * dt); m.go = sp; m.ta = Math.atan2(ux, uz);
    if (!ok && A.bump && A.bump.hp && m.atk <= 0) { m.atk = .7; A.hurt(A.bump, d.dmg * 1.6, m); A.ev('b', A.bump.x, .6, A.bump.z, '#c9a26a', 3, 2, .08); }
  }
  function boom(x, z) {
    A.ev('f', x, .7, z, 2.6, '#ffb03a', .3); A.ev('r', x, z, 2.5, '#ff7a3a', .45); A.ev('b', x, .6, z, '#ff7a3a', 18, 5, .14); A.ev('b', x, .6, z, '#3a3a42', 8, 3, .12, 4); A.ev('s', 'boom'); A.ev('k', .45);
    A.blast(x, z, 2.4, 0, -9, { boom: 1 }, (e, d) => e.kind === 'hero' ? (d < 1.9 ? 18 : 0) : e.kind === 'thing' ? (e.type === 'barrel' ? 9 : 35) : e.def.boss ? 110 : 150);
  }

  /* ---------- streak, points and drops ---------- */
  function addKill(m, src) {
    const d = m.def; S.kills++; S.combo++; S.cmax = 3.4 + Math.max.apply(null, A.heroes.map(h => pk(h, 'combo'))); S.comboT = S.cmax; if (S.combo > S.best) S.best = S.combo;
    const pts = Math.round(d.pts * (m.el ? 4 : 1) * (1 + S.combo * .1) * (S.x2 > 0 || S.x2w ? 2 : 1)); S.score += pts;
    const h = src && src.own ? A.heroes.find(x => x.id === src.own) : null;
    if (h) { h.kills = (h.kills || 0) + 1; if (pk(h, 'vamp') && h.alive) h.hp = Math.min(h.max, h.hp + .8 * pk(h, 'vamp')); if (pk(h, 'boom') && Math.random() < .14 * pk(h, 'boom')) booms.push({ x: m.x, z: m.z, t: .08, mini: 1, own: h.id }); }
    for (const e of A.heroes) e.sup = Math.min(100, e.sup + (d.boss ? 34 : m.el ? 10 : 2.5) * (1 + .3 * pk(e, 'sup')));
    A.ev('b', m.x, .6, m.z, EN[m.base].col || '#57c93a', d.boss ? 30 : m.el ? 16 : 9, d.boss ? 5 : 3, d.boss ? .16 : .11); A.ev('s', d.boss ? 'bossdie' : 'die');
    if (d.boss || m.el) { A.ev('k', d.boss ? .8 : .35); A.ev('fl', '+' + pts, m.x, 1.6, m.z, 'gold'); }
    else if (S.combo >= 3 && S.combo % 5 === 0) A.ev('fl', 'Racha x' + S.combo, m.x, 1.3, m.z, 'combo');
    if (S.combo === 25 || S.combo === 50 || S.combo === 100) A.ev('to', S.combo === 25 ? '¡Imparable! Racha de 25' : S.combo === 50 ? '¡Leyenda! Racha de 50' : '¡Racha de 100!', 'good');
    while (S.unl < UNL.length && S.best >= UNL[S.unl][0]) { const u = UNL[S.unl++]; A.ev('bn', '¡' + u[2] + '!', u[3] || 'Nueva mejora'); A.ev('s', 'level'); for (const e of A.heroes) { if (u[1] === 'barrel') e.cb += 3; if (u[1] === 'tower') e.ct += 1; if (u[1] === 'wall') e.cw += 3; } }
    if (d.split) for (let i = 0; i < d.split; i++) { const a = i * 2.1; if (A.free(Math.floor(m.x + Math.cos(a) * .5), Math.floor(m.z + Math.sin(a) * .5))) mkMob('s', m.x + Math.cos(a) * .5, m.z + Math.sin(a) * .5); else mkMob('s', m.x, m.z); }
    // what it leaves behind
    const r = Math.random(), rich = S.x2w ? 1.6 : 1;
    if (d.boss) { drop('heart', m.x, m.z); drop(POWK[(Math.random() * POWK.length) | 0], m.x + .7, m.z + .3); }
    else if (m.el) drop(POWK[(Math.random() * POWK.length) | 0], m.x, m.z);
    else if (r < .07 * rich) drop('heart', m.x, m.z); else if (r < .12 * rich && S.unl > 0) drop('box', m.x, m.z); else if (r < .15 * rich && S.wave > 1) drop(POWK[(Math.random() * POWK.length) | 0], m.x, m.z);
  }
  function drop(k, x, z) { if (drops.length > 9) return; drops.push({ id: A.nid++, k, x: clamp(x, 1.5, G.W - 1.5), z: clamp(z, 1.5, G.H - 1.5), t: 14 }); }
  function dropMesh(d) {
    const g = new T.Group(), k = d.k, B = (w, h, e, col, em, x, y, z) => { const m = A.box(w, h, e, col, em); m.position.set(x || 0, y || 0, z || 0); g.add(m); return m; };
    if (k === 'heart') { B(.34, .3, .16, '#ff4a6a', 0x6a0a1a); B(.2, .2, .16, '#ff4a6a', 0x6a0a1a, -.1, .18); B(.2, .2, .16, '#ff4a6a', 0x6a0a1a, .1, .18); }
    else if (k === 'box') { B(.42, .34, .42, '#8a623a'); B(.46, .08, .46, '#ffc83d', 0x7a5200, 0, .2); }
    else if (k === 'fury') { B(.34, .3, .34, '#ff5a2a', 0x7a1a00); B(.22, .24, .22, '#ff9a2a', 0x7a3a00, 0, .25); B(.12, .2, .12, '#ffe07a', 0x7a5200, 0, .44); }
    else if (k === 'shield') { B(.44, .36, .12, '#4fa8ff', 0x12406f); B(.3, .16, .12, '#4fa8ff', 0x12406f, 0, -.24); B(.16, .5, .14, '#ffffff', 0x555555); }
    else if (k === 'bomb') { B(.38, .38, .38, '#2a2c36', 0x0a0a10); B(.08, .16, .08, '#c9a26a', 0, 0, .26); B(.1, .1, .1, '#ffc83d', 0x7a5200, 0, .38); }
    else if (k === 'ice') { const m = B(.34, .34, .34, '#bfeeff', 0x2a6f8f); m.rotation.set(.6, 0, .78); }
    else { B(.4, .4, .1, '#ffc83d', 0x7a5200, -.08); B(.4, .4, .1, '#ffe07a', 0x7a5200, .1, .06, .12); }
    g.position.set(d.x, .5, d.z); A.group().add(g); d.m = g;
  }
  function viewDrops(dt) { for (const d of drops) { if (!d.m) dropMesh(d); d.m.rotation.y += dt * 2.4; d.m.position.y = .5 + Math.sin(A.t * 4 + d.id) * .08; d.m.visible = d.t > 3 || Math.floor(A.t * 8) % 2 === 0; } }
  function stepDrops(dt) {
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i]; d.t -= dt; let got = null; for (const h of A.heroes) if (h.alive && hyp(h.x - d.x, h.z - d.z) < .85) got = h;
      if (got) {
        const k = d.k;
        if (k === 'heart') { got.hp = Math.min(got.max, got.hp + 28); A.ev('fl', '+28', got.x, 1.5, got.z, 'life'); A.ev('s', 'heal'); }
        else if (k === 'fury') got.fury = 8;
        else if (k === 'shield') got.shield = 3;
        else if (k === 'x2') S.x2 = 12;
        else if (k === 'bomb') { A.ev('f', got.x, .8, got.z, 5, '#ffb03a', .35); A.ev('r', got.x, got.z, 5.5, '#ff7a3a', .5); A.ev('b', got.x, .6, got.z, '#ff7a3a', 26, 6, .15); A.ev('s', 'boom'); A.ev('k', .6); A.blast(got.x, got.z, 5.5, 0, 0, { own: got.id }, e => e.kind === 'mob' ? 170 : e.type === 'barrel' ? 9 : 0); }
        else if (k === 'ice') { A.ev('f', got.x, .8, got.z, 6, '#bfeeff', .35); A.ev('r', got.x, got.z, 9, '#8fe3ff', .6); A.ev('s', 'freeze'); for (const m of A.mobs) if (m.alive) { m.stun = m.def.boss ? 1.4 : 3.4; m.mode = 0; } }
        else { const o = []; if (has('barrel')) o.push('cb'); if (has('wall')) o.push('cw'); if (has('tower')) o.push('ct'); const q = o[(Math.random() * o.length) | 0] || 'cb'; got[q] += q === 'ct' ? 1 : 2; A.ev('fl', q === 'cb' ? '+2 barriles' : q === 'cw' ? '+2 barricadas' : '+1 torre', got.x, 1.5, got.z, 'gold'); A.ev('s', 'coin'); }
        if (POW[k]) { A.ev('fl', POW[k][0], got.x, 1.7, got.z, 'gold'); if (k !== 'bomb' && k !== 'ice') A.ev('s', 'upgrade'); }
      }
      if (got || d.t <= 0) { if (d.m) A.group().remove(d.m); drops.splice(i, 1); }
    }
  }

  /* ---------- abilities and gadgets ---------- */
  const AB = { lucho: [['q', 'Lluvia', 12], ['e', 'Embestida', 7]], yorka: [['q', 'Congelar', 13], ['e', 'Inspirar', 16]] };
  function ability(h, k) {
    if (!h.alive) return; const L = h.key === 'lucho';
    if (k === 'q' && h.q <= 0) {
      h.q = AB[h.key][0][2] * cdk(h);
      if (L) { const t = A.nearest(h, 8.5, {}), x = t ? t.x : h.x + Math.sin(h.ang) * 3.5, z = t ? t.z : h.z + Math.cos(h.ang) * 3.5; A.ev('r', x, z, 2.7, '#ffc83d', .55); A.ev('s', 'rain'); booms.push({ x, z, t: .5, rain: 1, own: h.id }); }
      else { A.ev('r', h.x, h.z, 5.6, '#8fe3ff', .5); A.ev('f', h.x, .8, h.z, 3, '#bfeeff', .3); A.ev('s', 'freeze'); for (const m of A.mobs) if (m.alive && hyp(m.x - h.x, m.z - h.z) < 5.6) { m.stun = m.def.boss ? 1.3 : 3; m.mode = 0; A.ev('b', m.x, .7, m.z, '#bfeeff', 4, 1.6, .09, 2); } }
    } else if (k === 'e' && h.e <= 0) {
      h.e = AB[h.key][1][2] * cdk(h);
      if (L) { h.dashT = .3; h.inv = .55; h.dseen = []; A.ev('s', 'charge'); A.ev('b', h.x, .5, h.z, '#8fc0ff', 8, 3, .1); }
      else { A.ev('s', 'heal'); for (const e of A.heroes) { if (!e.alive) continue; e.hp = Math.min(e.max, e.hp + 30); e.buff = 5.5; A.ev('r', e.x, e.z, 1.6, '#ff9fca', .5); A.ev('fl', '+30', e.x, 1.6, e.z, 'life'); } }
    }
  }
  // The Súper: charged by the horde that falls. Lucho calls a stampede, Yorka sets off a supernova.
  function superMove(h) {
    if (!h.alive || h.sup < 100 || S.phase !== 'play') return; h.sup = 0; h.inv = Math.max(h.inv, 1);
    if (h.key === 'lucho') { const a = h.ang, x = h.x - Math.sin(a) * 1.6, z = h.z - Math.cos(a) * 1.6; stams.push({ x, z, a, t: 0, own: h.id, seen: new Set() }); A.ev('stam', x, z, a); A.ev('bn', '¡Estampida!', ''); }
    else {
      A.ev('nova', h.x, h.z); A.ev('bn', '¡Supernova!', '');
      for (const m of A.mobs.slice()) if (m.alive && hyp(m.x - h.x, m.z - h.z) < 8.2) { A.hurt(m, 130, { own: h.id }); if (m.alive) { m.stun = m.def.boss ? 1.5 : 3; m.mode = 0; } }
      for (const e of A.heroes) { if (!e.alive) { if (e.down) revive(e, .5); continue; } e.hp = Math.min(e.max, e.hp + 40); e.shield = Math.max(e.shield, 2); A.ev('fl', '+40', e.x, 1.6, e.z, 'life'); }
    }
  }
  function stepStams(dt) {
    for (let i = stams.length - 1; i >= 0; i--) {
      const s = stams[i]; s.t += dt; const dx = Math.sin(s.a), dz = Math.cos(s.a), f = s.t * 13;
      for (const m of A.mobs.concat(A.things)) { if (!m.alive || s.seen.has(m.id) || (m.kind === 'thing' && m.type !== 'barrel')) continue; const rx = m.x - s.x, rz = m.z - s.z, al = rx * dx + rz * dz, la = rx * dz - rz * dx; if (Math.abs(la) > 4.2 || al > f + .7 || al < f - 2.8) continue; s.seen.add(m.id); A.hurt(m, m.kind === 'thing' ? 9 : 150, { own: s.own }); if (m.alive && m.kind === 'mob') { m.stun = m.def.boss ? .5 : 1; m.mode = 0; if (!m.def.boss) A.move(m, dx * .8, dz * .8); } A.ev('b', m.x, .7, m.z, '#d9b676', 5, 2.6, .1); }
      if (s.t > 1.75) stams.splice(i, 1);
    }
  }
  // Only for show, on both phones: the bulls that run by.
  function showStam(x, z, a) {
    bullP = bullP || VOX.ENEMY.bull(false);
    for (let i = -3; i <= 3; i++) { const g = A.clone(bullP), k = Math.abs(i) * .5, e = { g, t: 0, ph: Math.random() * 6, mv: 1, y: 0, hit: 0, sc: 1.2 / bullP.H, ang: a, ta: a, x: x + Math.cos(a) * i * 1.2 - Math.sin(a) * k, z: z - Math.sin(a) * i * 1.2 - Math.cos(a) * k, a, life: 1.8 }; g.traverse(m => { if (m.isMesh) m.castShadow = true; }); A.group().add(g); runners.push(e); }
    G.sfx('roar'); G.sfx('charge'); G.cam.shake = Math.max(G.cam.shake, .55);
  }
  function showNova(x, z) { for (const [r, l] of [[3, .45], [5.6, .65], [8.2, .9]]) G.fxKit.ring(x, z, r, '#ff9fca', l); G.fxKit.flash(x, 1, z, 7, '#f0d6ff', .4); G.burst(x, 1.2, z, '#e2b6ff', 40, 7, .15); G.burst(x, 1.2, z, '#ffffff', 16, 5, .1); G.sfx('starhit'); G.sfx('freeze'); G.cam.shake = Math.max(G.cam.shake, .5); }
  function viewFx(dt) {
    for (let i = runners.length - 1; i >= 0; i--) { const e = runners[i]; e.x += Math.sin(e.a) * 13 * dt; e.z += Math.cos(e.a) * 13 * dt; A.pose(e, dt, 13); if (Math.random() < dt * 7) G.burst(e.x, .2, e.z, '#d9b676', 2, 1.4, .09); if ((e.life -= dt) <= 0) { A.group().remove(e.g); runners.splice(i, 1); } }
    for (const h of A.heroes) {
      // the guardians that circle a hero, the shield and the fury
      const n = h.alive ? pk(h, 'orb') : 0, L = h.orbM || (h.orbM = []);
      while (L.length < n) { const m = A.box(.26, .26, .26, h.col, 0x444444); A.group().add(m); L.push(m); }
      L.forEach((m, i) => { m.visible = i < n; if (i < n) { const a = A.t * 2.6 + i * 6.2832 / n; m.position.set(h.x + Math.cos(a) * 1.35, .7 + Math.sin(A.t * 5 + i) * .08, h.z + Math.sin(a) * 1.35); m.rotation.y = a * 2; } });
      if (h.shield > 0 && h.alive) { if (!h.shM) { shMat = shMat || new T.MeshBasicMaterial({ color: 0x7fc4ff, transparent: true, opacity: .3, depthWrite: false }); h.shM = A.box(.95, 1.35, .95, '#7fc4ff'); h.shM.material = shMat; A.group().add(h.shM); } h.shM.visible = true; h.shM.position.set(h.x, .68, h.z); h.shM.rotation.y = A.t * 1.5; } else if (h.shM) h.shM.visible = false;
      if (h.fury > 0 && h.alive && Math.random() < dt * 10) G.burst(h.x + rnd(-.25, .25), .5, h.z + rnd(-.25, .25), Math.random() < .5 ? '#ff7a3a' : '#ffd24a', 1, 1.3, .08, -3);
    }
  }
  /* ---------- the upgrades between waves ---------- */
  function startPick(gold) {
    S.phase = 'pick'; S.pickT = coop() ? 15 : 30; S.gold = gold ? 1 : 0;
    S.opts = A.heroes.map(h => { const a = PKK.filter(k => pk(h, k) < PK[k][2]), o = []; for (let i = 0; i < 3 && a.length; i++) o.push(a.splice((Math.random() * a.length) | 0, 1)[0]); return o; });
    S.pick = A.heroes.map((h, i) => S.opts[i].length ? -1 : 0);
  }
  function pickPerk(i, j) {
    const h = A.heroes[i]; if (S.phase !== 'pick' || !h || S.pick[i] >= 0 || !(j >= 0 && j < S.opts[i].length)) return;
    S.pick[i] = j; const k = S.opts[i][j], was = pk(h, k), now = Math.min(PK[k][2], was + (S.gold ? 2 : 1)); h.pk[k] = now;
    if (k === 'hp') { h.max += 30 * (now - was); h.hp = Math.min(h.max, h.hp + 30 * (now - was)); }
    A.ev('s', 'upgrade'); A.ev('r', h.x, h.z, 1.5, '#ffc83d', .5);
  }
  const perkList = h => PKK.filter(k => pk(h, k)).map(k => PK[k][0] + (PK[k][2] > 1 ? ' ' + pk(h, k) : '')).join(', ');

  function place(h, type) {
    if (!h.alive) return; const k = type === 'barrel' ? 'cb' : type === 'wall' ? 'cw' : 'ct', f = A.front(h);
    if (h[k] <= 0 || !has(type)) return;
    if (!A.canPlace(f.cx, f.cz)) { if (h.local) { A.toast('Ahí no cabe', 'bad'); G.sfx('error'); } return; }
    h[k]--; mkThing(type, f.cx, f.cz); A.ev('s', 'build'); A.ev('b', f.cx + .5, .4, f.cz + .5, '#e8d9b0', 6, 2, .09);
  }

  A.reg('horda', {
    name: 'La Horda', col: '#ff7a3a', map: 'arena_horda', go: '¡Que no pasen!', band: .3,
    tag: 'Oleadas de monstruos entran por cuatro portales. Aguanta lo más que puedas: las rachas abren mejores disparos y objetos, tras cada oleada eliges una mejora y las bajas cargan tu Súper.',
    modes: [{ k: 'solo', name: 'Jugar solo', sub: 'tú contra la horda' }, { k: 'coop', name: 'En pareja', net: 1 }],
    how: () => ['<b>Caminas</b> con el pulgar izquierdo. Tu héroe <b>dispara solo</b> al enemigo más cercano; con el pulgar derecho apuntas tú.', 'Cada baja seguida sube la <b>racha</b>. Si pasan unos segundos sin bajas, se pierde.', 'La racha abre cosas para toda la partida: barriles (5), disparo rápido (10), mini torre (15), disparo triple (20), barricadas (26) y más.',
      'Al terminar cada oleada <b>eliges una mejora</b> de tres: más fuerza, rebote, fuego, un guardián que gira a tu alrededor… Se acumulan toda la partida. Tras vencer a los jefes la mejora es <b>dorada</b> y vale por dos.',
      'Las bajas cargan tu <b>Súper</b>. La Estampida de Lucho arrasa con una fila de toros hacia donde él mira; la Supernova de Yorka golpea y congela todo a su alrededor, cura y levanta a su pareja.',
      'Los enemigos con anillo dorado son <b>élites</b>: aguantan mucho más y siempre sueltan un premio. Hay premios de furia (pegas doble), escudo, bomba, hielo y puntos dobles, además de corazones y cajas.',
      'Una de cada cinco oleadas es especial: la jauría, la noche de murciélagos, la lluvia de barriles o la horda dorada. Cada 5 oleadas llegan el Gran Oso y el Gran Toro.',
      'Los <b>barriles</b> explotan al dispararles. Cuidado: también te lastiman.', 'En pareja: si uno cae, el otro lo levanta quedándose a su lado.', 'En compu: WASD o flechas, ratón para apuntar, Q y E para las habilidades, R para el Súper, 1 2 3 para los objetos.'],
    record() { const r = A.rec('horda'), a = [], md = w => { const m = MEDAL.find(x => w >= x[0]); return m ? ' · medalla de ' + m[1] : ''; }; if (r.solo) a.push('Solo: oleada ' + r.solo.w + ' · ' + r.solo.s + ' puntos' + md(r.solo.w)); if (r.coop) a.push('En pareja: oleada ' + r.coop.w + ' · ' + r.coop.s + ' puntos' + md(r.coop.w)); return a.join('<br>'); },
    init(o) {
      S = { wave: 0, queue: [], total: 0, spawnT: 0, rest: 2.2, score: 0, kills: 0, combo: 0, comboT: 0, cmax: 3.4, best: 0, unl: 0, zap: 0, endT: 0, phase: 'play', toPick: false, opts: [[], []], pick: [-1, -1], pickT: 0, gold: 0, x2: 0, x2w: false, df: DIFF[o.mode === 'solo' ? o.diff : 'normal'] || DIFF.normal };
      dist = dist || A.newDist(); flowT = 0; drops = []; booms = []; stams = []; runners = []; lastSheet = '';
      const mk = (key, x, z) => A.addHero(key, 0, x, z, { max: key === 'lucho' ? 120 : 100, hp: key === 'lucho' ? 120 : 100, speed: key === 'lucho' ? 4.3 : 4.6, ang: 0, fa: 0, q: 0, e: 0, cb: 0, cw: 0, ct: 0, buff: 0, dashT: 0, rev: 0, kills: 0, sup: 0, fury: 0, shield: 0, pk: {}, fenT: 0, fenUsed: 0 });
      const hm = G.map.homes;
      if (o.mode === 'coop') { mk('lucho', hm.N[0], hm.N[1]); mk('yorka', hm.S[0], hm.S[1]); A.my = A.hero(o.me); }
      else A.my = mk(o.me, 15, 11.5);
      const ab = AB[A.my.key], c = 'c' + (A.my.key === 'lucho' ? 0 : 1);
      A.setActs([{ id: 'b1', name: 'Barril', key: '1', code: 'Digit1' }, { id: 'b2', name: 'Torre', key: '2', code: 'Digit2' }, { id: 'b3', name: 'Muro', key: '3', code: 'Digit3' }, { id: 'q', name: ab[0][1], key: 'Q', code: 'KeyQ', cls: c }, { id: 'e', name: ab[1][1], key: 'E', code: 'KeyE', cls: c }, { id: 'u', name: A.my.key === 'lucho' ? 'Estampida' : 'Supernova', key: 'R', code: 'KeyR', cls: c }]);
    },
    clear() { drops = []; booms = []; stams = []; runners = []; if (shMat) { shMat.dispose(); shMat = null; } A.sheet(''); },
    mkMob, mkThing, state: () => S, drops: () => drops,
    weapon(h) {
      const L = h.key === 'lucho', n = (has('triple') ? 3 : 1) + pk(h, 'multi');
      return { k: L ? 'coin' : 'star', dmg: (L ? 14 : 10) * (1 + .2 * pk(h, 'dmg')) * (h.fury > 0 ? 2 : 1) / (1 + (n - 1) * .2), rate: (L ? .3 : .24) * (has('rapid') ? .72 : 1) * Math.pow(.88, pk(h, 'rate')) * (h.buff > 0 ? .6 : 1), kb: L ? .28 : 0, slow: L ? 0 : 1.1, sfx: L ? 'coin' : 'star', n, spread: n > 3 ? .15 : .2, pierce: has('pierce') ? 2 : 0, sp: 15, rng: 7.5, auto: 1, assist: .3 };
    },
    canFire: () => S.phase === 'play',
    speed: h => (h.buff > 0 ? 1.12 : 1) * (1 + .07 * pk(h, 'spd')),
    // the dash is walked by the phone that holds the hero
    own(h, dt) { if (h.dashT > 0) { h.dashT -= dt; h.lock = .05; A.move(h, Math.sin(h.fa) * 15 * dt, Math.cos(h.fa) * 15 * dt); h.go = 8; } },
    act(id) {
      const h = A.my; if (S.phase !== 'play') return;
      if (id === 'q' || id === 'e') { if (h[id] > 0 || !h.alive) return; if (id === 'e' && h.key === 'lucho') h.dashT = .3; A.cmd('ab', { k: id }); }
      else if (id === 'u') { if (h.sup < 100 || !h.alive) return; A.cmd('sup'); }
      else { const f = A.front(h); if (A.net === 'guest' && h.alive && !A.canPlace(f.cx, f.cz)) { A.toast('Ahí no cabe', 'bad'); G.sfx('error'); return; } A.cmd('put', { k: id === 'b1' ? 'barrel' : id === 'b2' ? 'tower' : 'wall' }); }
    },
    cmd(h, c, d) { if (c === 'perk') pickPerk(A.heroes.indexOf(h), d.j | 0); else if (S.phase !== 'play') return; else if (c === 'ab') ability(h, d.k); else if (c === 'put') place(h, d.k); else if (c === 'sup') superMove(h); },
    pick(o) { if (o.slice(0, 4) === 'perk') { const j = +o.slice(4), i = A.heroes.indexOf(A.my); if (A.net === 'guest') S.pick[i] = j; A.cmd('perk', { j }); } },
    onHit(s, e) {
      if (e.kind !== 'mob') return;
      const h = s.own ? A.get(s.own) : null, p = h && h.kind === 'hero' ? h.pk : null; let col = s.k === 'coin' ? '#ffc83d' : '#e2b6ff', n = 2;
      if (p) {
        s.d0 = s.d0 || s.dmg; s.dmg = s.d0;
        if (p.crit && Math.random() < .15 * p.crit) { s.dmg = s.d0 * 3; col = '#fff27a'; n = 8; }
        if (p.fire) { e.burn = 3; e.burnD = 5 * p.fire; e.burnO = h.id; }
        const left = s.ric === undefined ? p.ric || 0 : s.ric;     // the shot jumps on to another one nearby
        if (left > 0 && !s.ricd) { s.ricd = 1; const t = A.nearest({ x: e.x, z: e.z, team: 0 }, 4.4, { f: q => q !== e && q.kind === 'mob' && !(s.seen && s.seen.includes(q.id)) }); if (t) A.shoot({ k: s.k, x: e.x, z: e.z, a: Math.atan2(t.x - e.x, t.z - e.z), sp: 15, team: 0, dmg: s.d0 * .65, rng: 5.2, own: s.own, ric: left - 1, seen: (s.seen || []).concat(e.id), slow: s.slow || 0 }); }
      }
      if (s.slow) e.slow = Math.max(e.slow, s.slow); if (s.kb && !e.def.boss && e.mode !== 2) A.move(e, Math.sin(s.a) * s.kb, Math.cos(s.a) * s.kb);
      A.ev('b', s.x, .7, s.z, col, n, 1.6, .07);
    },
    guard(e, dmg, src) {
      if (e.kind !== 'hero') return;
      if (e.dashT > 0) return false;
      if (e.shield > 0) { e.shield--; e.inv = .5; A.ev('r', e.x, e.z, .9, '#7fc4ff', .3); A.ev('s', 'coinhit'); return false; }
      const p = e.pk; if (p.armor) e.hp += dmg * .12 * p.armor;
      if (p.thorn && src && src.kind === 'mob' && src.alive) { A.hurt(src, 14 * p.thorn, { own: e.id }); A.ev('b', src.x, .7, src.z, '#9be37a', 3, 1.8, .08); }
      e.inv = .4; A.ev('s', 'hurt'); if (e.local) { G.cam.shake = Math.max(G.cam.shake, .3); kit().buzz(40); } else if (A.net === 'host') A.ev('hurt', e.id);
    },
    ev: { hurt(id) { if (A.my && A.my.id === id) { G.cam.shake = Math.max(G.cam.shake, .3); kit().buzz(40); } }, stam: showStam, nova: showNova },
    onDeath(e, src) {
      if (e.kind === 'mob') addKill(e, src);
      else if (e.kind === 'hero') {
        e.down = 1; e.rev = 0; e.fire = false; e.fury = 0; A.ev('s', 'ko'); A.ev('b', e.x, .8, e.z, e.col, 12, 3, .12);
        if (pk(e, 'fen') && !e.fenUsed) { e.fenUsed = 1; e.fenT = 1.8; A.ev('to', e.name + ' cayó… pero el ave fénix le levanta', 'good'); }
        else if (coop() && alive().length) A.ev('to', e.name + ' cayó. Quédate a su lado para levantarle.', 'bad');
      }
      else if (e.type === 'barrel') booms.push({ x: e.x, z: e.z, t: src && src.boom ? .14 : .02 });
      else { A.ev('b', e.x, .5, e.z, '#c9a26a', 10, 3, .12); A.ev('s', 'sell'); }
    },
    step(dt) {
      // between waves the horde waits while each hero picks an upgrade
      if (S.phase === 'pick') {
        if ((S.pickT -= dt) <= 0) A.heroes.forEach((h, i) => { if (S.pick[i] < 0) pickPerk(i, (Math.random() * S.opts[i].length) | 0); });
        if (S.pick.every(p => p >= 0) && (S.pickT = Math.min(S.pickT, .9)) <= 0) { S.phase = 'play'; S.rest = 2.6; }
        return;
      }
      // the horde knows the way to the heroes
      if ((flowT -= dt) <= 0) { flowT = .25; A.flow(alive().map(h => [h.x, h.z]), dist); }
      for (const m of A.mobs.slice()) if (m.alive) stepMob(m, dt);
      A.spread(dt); stepStams(dt);
      // waves
      if (S.queue.length) { if ((S.spawnT -= dt) <= 0 && A.mobs.length < (coop() ? 46 : 38)) { S.spawnT = Math.max(.22, 1.05 - S.wave * .045) * (S.queue.length > S.total * .5 ? 1 : .8); spawnOne(); if (S.wave > 3 && S.queue.length && Math.random() < .4) spawnOne(); } }
      else if (!A.mobs.length && S.endT <= 0) {
        if (S.rest <= 0) {
          S.rest = S.wave ? 1.4 : .1; S.toPick = S.wave > 0;
          if (S.wave) { S.x2w = false; A.ev('s', 'clear'); A.ev('to', 'Oleada ' + S.wave + ' superada', 'good'); for (const h of A.heroes) { const g = 1 + pk(h, 'gad'); if (has('barrel')) h.cb += g; if (has('wall')) h.cw += g; if (has('tower') && (S.wave % 2 === 0 || g > 1)) h.ct++; if (!h.alive) revive(h, .5); else h.hp = Math.min(h.max, h.hp + 12); } }
        } else if ((S.rest -= dt) <= 0) { if (S.toPick) { S.toPick = false; S.rest = 2.6; startPick(S.wave % 5 === 0); } else nextWave(); }
      }
      // streak
      if (S.combo > 0 && (S.comboT -= dt) <= 0) { S.combo = 0; }
      if (S.x2 > 0) S.x2 -= dt;
      if (has('storm') && S.combo >= 20 && (S.zap -= dt) <= 0) { S.zap = 1.1; const L = A.mobs.filter(m => m.alive); if (L.length) { const m = L[(Math.random() * L.length) | 0]; A.ev('f', m.x, 1.4, m.z, 1.5, '#fff27a', .2); A.ev('b', m.x, 1, m.z, '#fff27a', 6, 3, .1); A.ev('s', 'zap'); A.hurt(m, 60, { own: 0 }); } }
      // heroes
      for (const h of A.heroes) {
        if (h.q > 0) h.q -= dt; if (h.e > 0) h.e -= dt; if (h.buff > 0) h.buff -= dt; if (h.fury > 0) h.fury -= dt;
        if (h.dashT > 0) { if (!h.local) h.dashT -= dt; for (const m of A.mobs) if (m.alive && !h.dseen.includes(m.id) && hyp(m.x - h.x, m.z - h.z) < m.r + .9) { h.dseen.push(m.id); A.hurt(m, 45, { own: h.id }); if (m.alive && !m.def.boss) { m.stun = .6; A.move(m, Math.sin(h.fa) * .7, Math.cos(h.fa) * .7); } A.ev('b', m.x, .7, m.z, '#8fc0ff', 4, 2.4, .1); } }
        // the guardians hit what they touch
        const no = h.alive ? pk(h, 'orb') : 0; for (let i = 0; i < no; i++) { const a = A.t * 2.6 + i * 6.2832 / no, ox = h.x + Math.cos(a) * 1.35, oz = h.z + Math.sin(a) * 1.35; for (const m of A.mobs.slice()) if (m.alive && !(m.orbT > A.t) && hyp(m.x - ox, m.z - oz) < m.r + .36) { m.orbT = A.t + .45; A.hurt(m, 24, { own: h.id }); A.ev('b', ox, .7, oz, h.col, 3, 1.8, .08); } }
        if (!h.alive && h.fenT > 0 && (h.fenT -= dt) <= 0) { revive(h, .5); A.ev('f', h.x, .8, h.z, 3.4, '#ffb03a', .35); A.ev('r', h.x, h.z, 3.2, '#ff7a3a', .5); A.blast(h.x, h.z, 3.2, 0, 0, { own: h.id }, e => e.kind === 'mob' ? 70 : 0); }
        if (!h.alive && h.down) { const o = A.heroes.find(x => x !== h && x.alive && hyp(x.x - h.x, x.z - h.z) < 1.5); if (o) { h.rev += dt; if (h.rev >= 2.6) revive(h, .45); } else h.rev = Math.max(0, h.rev - dt * .5); }
      }
      // towers, timed blasts and drops
      for (const th of A.things) if (th.alive && th.type === 'tower') { th.life -= dt; th.cd -= dt; if (th.life <= 0) { th.alive = false; A.ev('b', th.x, .6, th.z, '#c9c9d2', 8, 2.4, .1); continue; } if (th.cd <= 0) { const t = A.nearest(th, 6.2, { los: 1 }); if (t) { th.cd = .42; const a = Math.atan2(t.x - th.x, t.z - th.z); if (th.g.head) th.g.head.rotation.y = a; A.shoot({ k: 'arrow', x: th.x, z: th.z, y: 1.1, a, sp: 16, team: 0, dmg: 13, rng: 6.8, own: 0 }); } else th.cd = .15; } }
      for (let i = booms.length - 1; i >= 0; i--) {
        const b = booms[i]; if ((b.t -= dt) > 0) continue; booms.splice(i, 1);
        if (b.rain) { A.ev('b', b.x, 1.6, b.z, '#ffc83d', 22, 4.5, .12); A.ev('f', b.x, .6, b.z, 2.4, '#ffe08a', .25); A.ev('s', 'coinhit'); A.ev('k', .3); A.blast(b.x, b.z, 2.7, 0, 0, { own: b.own }, e => e.kind === 'mob' ? 75 : e.type === 'barrel' ? 9 : 0); }
        else if (b.mini) { A.ev('r', b.x, b.z, 1.7, '#ff9a3a', .3); A.ev('b', b.x, .6, b.z, '#ff9a3a', 8, 3.2, .11); A.ev('s', 'coinhit'); A.blast(b.x, b.z, 1.7, 0, 0, { own: b.own }, e => e.kind === 'mob' ? 34 : e.type === 'barrel' ? 9 : 0); }
        else boom(b.x, b.z);
      }
      stepDrops(dt);
      // the end
      if (!alive().length && !A.heroes.some(h => h.fenT > 0) && S.endT <= 0) S.endT = 1.4;
      if (S.endT > 0 && (S.endT -= dt) <= 0) { S.endT = -1; A.finish({ w: S.wave, s: S.score, k: S.kills, b: S.best, hk: A.heroes.map(h => [h.name, h.kills || 0]), pk: A.heroes.map(perkList) }); }
    },
    view(dt) {
      viewDrops(dt); viewFx(dt);
      // the upgrades, each phone its own
      let sh = '';
      if (S.phase === 'pick') {
        const i = A.heroes.indexOf(A.my), h = A.my, p = S.pick[i], o = S.opts[i] || [], mine = perkList(h);
        sh = `<h2>${S.gold ? 'Mejora dorada' : 'Elige una mejora'}<small>Oleada ${S.wave} superada${S.gold ? ' · vale por dos' : ''}</small></h2><div class="cards3">${o.map((k, j) => `<button data-o="perk${j}" class="${p === j ? 'on' : ''}"${p >= 0 ? ' disabled' : ''}>${PK[k][0]}${PK[k][2] > 1 ? ' <i>' + Math.min(PK[k][2], pk(h, k) + (p === j ? 0 : S.gold ? 2 : 1)) + '/' + PK[k][2] + '</i>' : ''}<small>${PK[k][1]}</small></button>`).join('')}</div><div class="pnote">${p >= 0 ? (coop() ? 'Esperando…' : '¡Listo!') : 'Se queda toda la partida. Quedan ' + Math.max(0, Math.ceil(S.pickT)) + ' s'}${mine ? '<br>Ya tienes: ' + mine : ''}</div>`;
      }
      if (!A.over && !A.paused && (sh !== lastSheet || (sh && !A.sheetOpen()))) { lastSheet = sh; A.sheet(sh); }
    },
    endView(d) {
      const mode = A.o.mode, r = A.rec('horda'), old = r[mode] || { w: 0, s: 0 }, rec = d.s > old.s && d.s > 0, md = MEDAL.find(x => d.w >= x[0]), i = A.heroes.indexOf(A.my);
      if (d.w > old.w || rec) { r[mode] = { w: Math.max(old.w, d.w), s: Math.max(old.s, d.s) }; A.saveRec(); }
      const rows = [['Oleada alcanzada', d.w], ['Puntos', d.s], ['Enemigos derrotados', d.k], ['Mejor racha', 'x' + d.b]]; if (d.hk.length > 1) for (const h of d.hk) rows.push(['Bajas de ' + h[0], h[1]]);
      if (md) rows.push(['Medalla', md[1]]); if (d.pk && d.pk[i]) rows.push(['Tus mejoras', d.pk[i]]);
      lastSheet = '';
      return { title: 'La horda ganó esta vez', sub: 'Llegaste a la oleada ' + d.w, rows, rec, win: false };
    },
    hud() {
      const me = A.my, o = A.heroes.find(h => h !== me), left = S.queue.length + A.mobs.length;
      let s = `<span class="ap"><small>Oleada</small>${S.wave || 1}</span><span class="ap gold"><small>Puntos</small>${S.score}${S.x2 > 0 || S.x2w ? ' <i>x2</i>' : ''}</span>`;
      s += `<span class="ap${S.combo >= 10 ? ' hot' : ''}"><small>Racha</small>x${S.combo}</span>`;
      s += `<span class="ap t${me.key === 'lucho' ? 0 : 1}"><small>${me.name}</small>${A.hpBar(me.hp, me.max)}</span>`;
      if (o) s += `<span class="ap t${o.key === 'lucho' ? 0 : 1}"><small>${o.name}</small>${o.alive ? A.hpBar(o.hp, o.max) : 'caído'}</span>`;
      for (const m of A.mobs) if (m.alive && m.def.boss) s += `<span class="ap boss"><small>${EN[m.base].name}</small>${A.hpBar(m.hp, m.max)}</span>`;
      if (S.wave && left && left <= 6 && !S.rest) s += `<span class="ap"><small>Quedan</small>${left}</span>`;
      return s;
    },
    side() {
      const u = UNL[S.unl], h = A.my;
      return (u ? `<span class="ap"><small>Siguiente</small>${u[2]} · racha ${u[0]}</span>` : '') + (S.combo > 0 ? `<span class="ap"><span class="hpb"><u style="width:${Math.round(clamp(S.comboT / S.cmax, 0, 1) * 100)}%;background:#ff8fc4"></u></span></span>` : '') +
        (h.fury > 0 ? `<span class="ap hot"><small>Furia</small>${Math.ceil(h.fury)} s</span>` : '') + (h.shield > 0 ? `<span class="ap t0"><small>Escudo</small>${h.shield}</span>` : '');
    },
    acts() {
      const h = A.my, ab = AB[h.key], k = cdk(h);
      A.act('b1', { n: h.cb, off: h.cb <= 0, hide: !has('barrel') }); A.act('b2', { n: h.ct, off: h.ct <= 0, hide: !has('tower') }); A.act('b3', { n: h.cw, off: h.cw <= 0, hide: !has('wall') });
      A.act('q', { cd: h.q / (ab[0][2] * k), n: h.q > 0 ? Math.ceil(h.q) : '' }); A.act('e', { cd: h.e / (ab[1][2] * k), n: h.e > 0 ? Math.ceil(h.e) : '' });
      A.act('u', { cd: h.sup >= 100 ? 0 : 1 - h.sup / 100, n: h.sup >= 100 ? '¡Ya!' : Math.floor(h.sup) + '%', cls: h.sup >= 100 && h.alive ? 'rdy' : '' });
      const d = A.heroes.find(x => x !== h && !x.alive && x.down);
      A.tip(!h.alive && h.down ? (coop() ? 'Caíste. ' + G.ui.kit.pName() + ' puede levantarte' : '') : d ? (hyp(d.x - h.x, d.z - h.z) < 1.5 ? 'Levantando a ' + d.name + '…' : 'Ve con ' + d.name + ' para levantarle') : S.phase === 'play' && S.rest > 0 && S.wave ? 'Siguiente oleada en ' + Math.ceil(S.rest) : '');
    },
    pack() { return [S.wave, S.queue.length, S.score, S.kills, S.combo, Math.round(S.comboT * 10), S.best, S.unl, Math.round(S.rest * 10), drops.map(d => [d.id, DK.indexOf(d.k), Math.round(d.x * 20), Math.round(d.z * 20), Math.ceil(d.t)]), S.phase === 'pick' ? 1 : 0, S.opts.map(o => o.map(k => PKK.indexOf(k))), S.pick, Math.ceil(S.pickT), S.gold, S.x2 > 0 || S.x2w ? 1 : 0, Math.round(S.cmax * 10)]; },
    unpack(a) {
      S.wave = a[0]; S.queue.length = a[1]; S.score = a[2]; S.kills = a[3]; S.combo = a[4]; S.comboT = a[5] / 10; S.best = a[6]; S.unl = a[7]; S.rest = a[8] / 10;
      const ids = new Set(); for (const d of a[9]) { ids.add(d[0]); let o = drops.find(x => x.id === d[0]); if (!o) { o = { id: d[0], k: DK[d[1]] || 'heart', x: d[2] / 20, z: d[3] / 20, t: d[4] }; drops.push(o); } o.t = d[4]; }
      for (let i = drops.length - 1; i >= 0; i--) if (!ids.has(drops[i].id)) { if (drops[i].m) A.group().remove(drops[i].m); drops.splice(i, 1); }
      S.phase = a[10] ? 'pick' : 'play'; S.opts = a[11].map(o => o.map(i => PKK[i])); S.pick = a[12]; S.pickT = a[13]; S.gold = a[14]; S.x2 = a[15] ? 1 : 0; S.x2w = false; S.cmax = a[16] / 10;
    },
    packHero: h => [h.cb, h.ct, h.cw, Math.round(Math.max(0, h.q) * 10), Math.round(Math.max(0, h.e) * 10), Math.round(Math.max(0, h.buff) * 10), h.down ? 1 : 0, h.max, Math.floor(h.sup), Math.ceil(Math.max(0, h.fury)), h.shield, PKK.map(k => pk(h, k)).join('')],
    unpackHero(h, a, i) {
      h.cb = a[i]; h.ct = a[i + 1]; h.cw = a[i + 2]; h.q = a[i + 3] / 10; h.e = a[i + 4] / 10; h.buff = a[i + 5] / 10; h.down = a[i + 6]; h.max = a[i + 7]; h.sup = a[i + 8]; h.fury = a[i + 9]; h.shield = a[i + 10];
      const p = a[i + 11]; if (p !== h.pks) { h.pks = p; h.pk = {}; PKK.forEach((k, j) => { if (+p[j]) h.pk[k] = +p[j]; }); }
    }
  });
  function revive(h, k) { h.alive = true; h.down = 0; h.rev = 0; h.fenT = 0; h.hp = Math.round(h.max * k); h.inv = 2; A.ev('s', 'rally'); A.ev('r', h.x, h.z, 1.8, '#6fe04a', .5); A.ev('to', h.name + ' está de vuelta', 'good'); }
  function kit() { return G.ui.kit; }
})();
