/* La Horda (Beta): hold the arena against waves that come in through four portals.
   Kills in a row build a streak; the streak opens better shots and gadgets for the rest of the game. */
(function () {
  'use strict';
  const A = G.arc, EN = G.ENEMIES, HERO = G.HERO, clamp = A.clamp, rnd = A.rnd, hyp = A.hyp;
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
  let S = null, dist = null, flowT = 0, drops = [], booms = [];
  const coop = () => A.heroes.length > 1;

  function mkMob(type, x, z, team, id) {
    const d = MOB[type]; if (!d) return null;
    const g = G.enemyModel(type), sc = EN[type].sc || 1, n = S.wave, mul = (d.boss ? 1 + (n / 5 - 1) * .7 : 1 + (n - 1) * .07) * S.df.hp * (coop() ? 1.3 : 1);
    return A.addMob({ id, type, def: d, g, x, z, team: 2, hp: Math.round(d.hp * mul), r: d.r, br: Math.min(d.r, .42), fly: d.fly, sc, H: g.H, atk: .4, cdS: rnd(2, 4), mode: 0, barW: d.boss ? 1.4 : .7, showBar: !!d.boss, turn: d.boss ? 5 : 9 });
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
    const list = [], pool = Object.keys(MOB).filter(k => MOB[k].from && n >= MOB[k].from);
    let budget = (7 + n * 3.6 + n * n * .13) * S.df.n * (coop() ? 1.5 : 1);
    if (n % 5 === 0) { list.push('B', 'T'); budget *= .55; }
    while (budget > 0) { let k = pool[(Math.random() * pool.length) | 0]; if (Math.random() < .35) k = pool[(Math.random() * Math.min(3, pool.length)) | 0]; if (Math.random() < .2) k = pool[pool.length - 1]; list.push(k); budget -= MOB[k].cost; }
    for (let i = list.length - 1; i > (n % 5 === 0 ? 2 : 0); i--) { const j = (n % 5 === 0 ? 2 : 0) + ((Math.random() * (i + 1 - (n % 5 === 0 ? 2 : 0))) | 0), t = list[i]; list[i] = list[j]; list[j] = t; }
    return list;
  }
  function nextWave() {
    S.wave++; S.queue = waveList(S.wave); S.total = S.queue.length; S.spawnT = 1; S.rest = 0;
    const boss = S.wave % 5 === 0;
    A.ev('bn', 'Oleada ' + S.wave, boss ? '¡Vienen el Gran Oso y el Gran Toro!' : S.wave === 1 ? 'Aguanta todo lo que puedas' : ''); A.ev('s', boss ? 'roar' : 'wave');
  }
  function spawnOne() {
    const type = S.queue.shift(), gates = G.map.gates, d = MOB[type], gi = d.boss ? (type === 'B' ? 0 : 1) : (Math.random() * gates.length) | 0, gt = gates[gi], side = gi < 2;
    const x = clamp(gt[0] + (side ? (gi ? -.4 : .4) : rnd(-.7, .7)), 1.4, G.W - 1.4), z = clamp(gt[1] + (side ? rnd(-.7, .7) : (gi === 2 ? .4 : -.4)), 1.4, G.H - 1.4);
    mkMob(type, x, z); A.ev('b', x, .6, z, '#ff7a3a', 6, 2.4, .1, 3);
  }

  /* ---------- the horde ---------- */
  const alive = () => A.heroes.filter(h => h.alive);
  function target(m) { let b = null, bd = 1e9; for (const h of A.heroes) { if (!h.alive) continue; const d = (h.x - m.x) * (h.x - m.x) + (h.z - m.z) * (h.z - m.z); if (d < bd) { bd = d; b = h; } } return b; }
  function bite(m, e, dmg) { if (A.hurt(e, dmg * S.df.dmg, m) && e.kind === 'hero') { A.ev('b', e.x, .8, e.z, '#ff5a4a', 5, 2.4, .09); } }
  function stepMob(m, dt) {
    const d = m.def; if (m.stun > 0) { m.go = 0; return; }
    const h = target(m); if (!h) { m.go = 0; return; }
    const dx = h.x - m.x, dz = h.z - m.z, ds = hyp(dx, dz), sp = d.sp * (m.slow > 0 ? .55 : 1) * (S.wave > 12 ? 1.12 : 1);
    m.atk -= dt; m.cdS -= dt;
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
    if (ds < m.r + h.r + .22) { m.go = 0; m.ta = Math.atan2(dx, dz); if (m.atk <= 0) { m.atk = .85; bite(m, h, d.dmg); } return; }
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
    const d = m.def; S.kills++; S.combo++; S.comboT = 3.4; if (S.combo > S.best) S.best = S.combo;
    const pts = Math.round(d.pts * (1 + S.combo * .1)); S.score += pts;
    const h = src && src.own ? A.heroes.find(x => x.id === src.own) : null; if (h) h.kills = (h.kills || 0) + 1;
    A.ev('b', m.x, .6, m.z, EN[m.type].col || '#57c93a', d.boss ? 30 : 9, d.boss ? 5 : 3, d.boss ? .16 : .11); A.ev('s', d.boss ? 'bossdie' : 'die');
    if (d.boss) { A.ev('k', .8); A.ev('fl', '+' + pts, m.x, 1.6, m.z, 'gold'); }
    else if (S.combo >= 3 && S.combo % 5 === 0) A.ev('fl', 'Racha x' + S.combo, m.x, 1.3, m.z, 'combo');
    while (S.unl < UNL.length && S.best >= UNL[S.unl][0]) { const u = UNL[S.unl++]; A.ev('bn', '¡' + u[2] + '!', u[3] || 'Nueva mejora'); A.ev('s', 'level'); for (const e of A.heroes) { if (u[1] === 'barrel') e.cb += 3; if (u[1] === 'tower') e.ct += 1; if (u[1] === 'wall') e.cw += 3; } }
    if (d.split) for (let i = 0; i < d.split; i++) { const a = i * 2.1; if (A.free(Math.floor(m.x + Math.cos(a) * .5), Math.floor(m.z + Math.sin(a) * .5))) mkMob('s', m.x + Math.cos(a) * .5, m.z + Math.sin(a) * .5); else mkMob('s', m.x, m.z); }
    const r = Math.random(); if (d.boss || r < .075) drop('heart', m.x, m.z); else if (r < .13 && S.unl > 0) drop('box', m.x, m.z);
  }
  function drop(k, x, z) { if (drops.length > 7) return; drops.push({ id: A.nid++, k, x, z, t: 14 }); }
  function dropMesh(d) {
    const g = new THREE.Group(); if (d.k === 'heart') { g.add(A.box(.34, .3, .16, '#ff4a6a', 0x6a0a1a)); const a = A.box(.2, .2, .16, '#ff4a6a', 0x6a0a1a), b = A.box(.2, .2, .16, '#ff4a6a', 0x6a0a1a); a.position.set(-.1, .18, 0); b.position.set(.1, .18, 0); g.add(a, b); }
    else { g.add(A.box(.42, .34, .42, '#8a623a')); const t = A.box(.46, .08, .46, '#ffc83d', 0x7a5200); t.position.y = .2; g.add(t); }
    g.position.set(d.x, .5, d.z); A.group().add(g); d.m = g;
  }
  function viewDrops(dt) { for (const d of drops) { if (!d.m) dropMesh(d); d.m.rotation.y += dt * 2.4; d.m.position.y = .5 + Math.sin(A.t * 4 + d.id) * .08; d.m.visible = d.t > 3 || Math.floor(A.t * 8) % 2 === 0; } }
  function stepDrops(dt) {
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i]; d.t -= dt; let got = null; for (const h of A.heroes) if (h.alive && hyp(h.x - d.x, h.z - d.z) < .85) got = h;
      if (got) {
        if (d.k === 'heart') { got.hp = Math.min(got.max, got.hp + 28); A.ev('fl', '+28', got.x, 1.5, got.z, 'life'); A.ev('s', 'heal'); }
        else { const o = []; if (has('barrel')) o.push('cb'); if (has('wall')) o.push('cw'); if (has('tower')) o.push('ct'); const k = o[(Math.random() * o.length) | 0] || 'cb'; got[k] += k === 'ct' ? 1 : 2; A.ev('fl', k === 'cb' ? '+2 barriles' : k === 'cw' ? '+2 barricadas' : '+1 torre', got.x, 1.5, got.z, 'gold'); A.ev('s', 'coin'); }
      }
      if (got || d.t <= 0) { if (d.m) A.group().remove(d.m); drops.splice(i, 1); }
    }
  }

  /* ---------- abilities and gadgets ---------- */
  const AB = { lucho: [['q', 'Lluvia', 12], ['e', 'Embestida', 7]], yorka: [['q', 'Congelar', 13], ['e', 'Inspirar', 16]] };
  function ability(h, k) {
    if (!h.alive) return; const L = h.key === 'lucho';
    if (k === 'q' && h.q <= 0) {
      h.q = AB[h.key][0][2];
      if (L) { const t = A.nearest(h, 8.5, {}), x = t ? t.x : h.x + Math.sin(h.ang) * 3.5, z = t ? t.z : h.z + Math.cos(h.ang) * 3.5; A.ev('r', x, z, 2.7, '#ffc83d', .55); A.ev('s', 'rain'); booms.push({ x, z, t: .5, rain: 1, own: h.id }); }
      else { A.ev('r', h.x, h.z, 5.6, '#8fe3ff', .5); A.ev('f', h.x, .8, h.z, 3, '#bfeeff', .3); A.ev('s', 'freeze'); for (const m of A.mobs) if (m.alive && hyp(m.x - h.x, m.z - h.z) < 5.6) { m.stun = m.def.boss ? 1.3 : 3; m.mode = 0; A.ev('b', m.x, .7, m.z, '#bfeeff', 4, 1.6, .09, 2); } }
    } else if (k === 'e' && h.e <= 0) {
      h.e = AB[h.key][1][2];
      if (L) { h.dashT = .3; h.inv = .55; h.dseen = []; A.ev('s', 'charge'); A.ev('b', h.x, .5, h.z, '#8fc0ff', 8, 3, .1); }
      else { A.ev('s', 'heal'); for (const e of A.heroes) { if (!e.alive) continue; e.hp = Math.min(e.max, e.hp + 30); e.buff = 5.5; A.ev('r', e.x, e.z, 1.6, '#ff9fca', .5); A.ev('fl', '+30', e.x, 1.6, e.z, 'life'); } }
    }
  }
  function place(h, type) {
    if (!h.alive) return; const k = type === 'barrel' ? 'cb' : type === 'wall' ? 'cw' : 'ct', f = A.front(h);
    if (h[k] <= 0 || !has(type)) return;
    if (!A.canPlace(f.cx, f.cz)) { if (h.local) { A.toast('Ahí no cabe', 'bad'); G.sfx('error'); } return; }
    h[k]--; mkThing(type, f.cx, f.cz); A.ev('s', 'build'); A.ev('b', f.cx + .5, .4, f.cz + .5, '#e8d9b0', 6, 2, .09);
  }

  A.reg('horda', {
    name: 'La Horda', col: '#ff7a3a', map: 'arena_horda', go: '¡Que no pasen!',
    tag: 'Oleadas de monstruos entran por cuatro portales. Aguanta lo más que puedas: las rachas de bajas te dan mejores disparos, barriles, torres y barricadas.',
    modes: [{ k: 'solo', name: 'Jugar solo', sub: 'tú contra la horda' }, { k: 'coop', name: 'En pareja', net: 1 }],
    how: () => ['<b>Caminas</b> con el pulgar izquierdo. Tu héroe <b>dispara solo</b> al enemigo más cercano; con el pulgar derecho apuntas tú.', 'Cada baja seguida sube la <b>racha</b>. Si pasan 3 segundos sin bajas, se pierde.', 'La racha abre mejoras para toda la partida: barriles (5), disparo rápido (10), mini torre (15), disparo triple (20), barricadas (26) y más.', 'Los <b>barriles</b> explotan al dispararles. Cuidado: también te lastiman.', 'Cada 5 oleadas llegan el Gran Oso y el Gran Toro.', 'En pareja: si uno cae, el otro lo levanta quedándose a su lado.', 'En compu: WASD o flechas, ratón para apuntar, Q y E para las habilidades, 1 2 3 para los objetos.'],
    record() { const r = A.rec('horda'), a = []; if (r.solo) a.push('Solo: oleada ' + r.solo.w + ' · ' + r.solo.s + ' puntos'); if (r.coop) a.push('En pareja: oleada ' + r.coop.w + ' · ' + r.coop.s + ' puntos'); return a.join('<br>'); },
    init(o) {
      S = { wave: 0, queue: [], total: 0, spawnT: 0, rest: 2.2, score: 0, kills: 0, combo: 0, comboT: 0, best: 0, unl: 0, zap: 0, endT: 0, df: DIFF[o.mode === 'solo' ? o.diff : 'normal'] || DIFF.normal };
      dist = dist || A.newDist(); flowT = 0; drops = []; booms = [];
      const mk = (key, x, z) => A.addHero(key, 0, x, z, { max: key === 'lucho' ? 120 : 100, hp: key === 'lucho' ? 120 : 100, speed: key === 'lucho' ? 4.3 : 4.6, ang: 0, fa: 0, q: 0, e: 0, cb: 0, cw: 0, ct: 0, buff: 0, dashT: 0, rev: 0, kills: 0 });
      const hm = G.map.homes;
      if (o.mode === 'coop') { mk('lucho', hm.N[0], hm.N[1]); mk('yorka', hm.S[0], hm.S[1]); A.my = A.hero(o.me); }
      else A.my = mk(o.me, 15, 11.5);
      const ab = AB[A.my.key];
      A.setActs([{ id: 'b1', name: 'Barril', key: '1', code: 'Digit1' }, { id: 'b2', name: 'Torre', key: '2', code: 'Digit2' }, { id: 'b3', name: 'Muro', key: '3', code: 'Digit3' }, { id: 'q', name: ab[0][1], key: 'Q', code: 'KeyQ', cls: 'c' + (A.my.key === 'lucho' ? 0 : 1) }, { id: 'e', name: ab[1][1], key: 'E', code: 'KeyE', cls: 'c' + (A.my.key === 'lucho' ? 0 : 1) }]);
    },
    clear() { drops = []; booms = []; },
    mkMob, mkThing, state: () => S,
    weapon(h) {
      const L = h.key === 'lucho', tri = has('triple');
      return { k: L ? 'coin' : 'star', dmg: (L ? 14 : 10) * (tri ? .72 : 1), rate: (L ? .3 : .24) * (has('rapid') ? .72 : 1) * (h.buff > 0 ? .6 : 1), kb: L ? .28 : 0, slow: L ? 0 : 1.1, sfx: L ? 'coin' : 'star', n: tri ? 3 : 1, spread: .2, pierce: has('pierce') ? 2 : 0, sp: 15, rng: 7.5, auto: 1, assist: .3 };
    },
    speed: h => h.buff > 0 ? 1.12 : 1,
    // the dash is walked by the phone that holds the hero
    own(h, dt) { if (h.dashT > 0) { h.dashT -= dt; h.lock = .05; A.move(h, Math.sin(h.fa) * 15 * dt, Math.cos(h.fa) * 15 * dt); h.go = 8; } },
    act(id) { if (id === 'q' || id === 'e') { if (A.my[id] > 0 || !A.my.alive) return; if (id === 'e' && A.my.key === 'lucho') { A.my.dashT = .3; } A.cmd('ab', { k: id }); } else { const f = A.front(A.my); if (A.net === 'guest' && A.my.alive && !A.canPlace(f.cx, f.cz)) { A.toast('Ahí no cabe', 'bad'); G.sfx('error'); return; } A.cmd('put', { k: id === 'b1' ? 'barrel' : id === 'b2' ? 'tower' : 'wall' }); } },
    cmd(h, c, d) { if (c === 'ab') ability(h, d.k); else if (c === 'put') place(h, d.k); },
    onHit(s, e) {
      if (e.kind === 'mob') { if (s.slow) e.slow = Math.max(e.slow, s.slow); if (s.kb && !e.def.boss && e.mode !== 2) A.move(e, Math.sin(s.a) * s.kb, Math.cos(s.a) * s.kb); A.ev('b', s.x, .7, s.z, s.k === 'coin' ? '#ffc83d' : '#e2b6ff', 2, 1.6, .07); }
    },
    guard(e, dmg, src) { if (e.kind === 'hero') { if (e.dashT > 0) return false; e.inv = .4; A.ev('s', 'hurt'); if (e.local) { G.cam.shake = Math.max(G.cam.shake, .3); kit().buzz(40); } else if (A.net === 'host') A.ev('hurt', e.id); } },
    ev: { hurt(id) { if (A.my && A.my.id === id) { G.cam.shake = Math.max(G.cam.shake, .3); kit().buzz(40); } } },
    onDeath(e, src) {
      if (e.kind === 'mob') addKill(e, src);
      else if (e.kind === 'hero') { e.down = 1; e.rev = 0; e.fire = false; A.ev('s', 'ko'); A.ev('b', e.x, .8, e.z, e.col, 12, 3, .12); if (coop() && alive().length) A.ev('to', e.name + ' cayó. Quédate a su lado para levantarle.', 'bad'); }
      else if (e.type === 'barrel') booms.push({ x: e.x, z: e.z, t: src && src.boom ? .14 : .02 });
      else { A.ev('b', e.x, .5, e.z, '#c9a26a', 10, 3, .12); A.ev('s', 'sell'); }
    },
    step(dt) {
      // the horde knows the way to the heroes
      if ((flowT -= dt) <= 0) { flowT = .25; A.flow(alive().map(h => [h.x, h.z]), dist); }
      for (const m of A.mobs.slice()) if (m.alive) stepMob(m, dt);
      A.spread(dt);
      // waves
      if (S.queue.length) { if ((S.spawnT -= dt) <= 0 && A.mobs.length < (coop() ? 46 : 38)) { S.spawnT = Math.max(.22, 1.05 - S.wave * .045) * (S.queue.length > S.total * .5 ? 1 : .8); spawnOne(); if (S.wave > 3 && S.queue.length && Math.random() < .4) spawnOne(); } }
      else if (!A.mobs.length && S.endT <= 0) {
        if (S.rest <= 0) {
          S.rest = S.wave ? 5 : .1;
          if (S.wave) { A.ev('s', 'clear'); A.ev('to', 'Oleada ' + S.wave + ' superada', 'good'); for (const h of A.heroes) { if (has('barrel')) h.cb++; if (has('wall')) h.cw++; if (has('tower') && S.wave % 2 === 0) h.ct++; if (!h.alive) revive(h, .5); else h.hp = Math.min(h.max, h.hp + 12); } }
        } else if ((S.rest -= dt) <= 0) nextWave();
      }
      // streak
      if (S.combo > 0 && (S.comboT -= dt) <= 0) { S.combo = 0; }
      if (has('storm') && S.combo >= 20 && (S.zap -= dt) <= 0) { S.zap = 1.1; const L = A.mobs.filter(m => m.alive); if (L.length) { const m = L[(Math.random() * L.length) | 0]; A.ev('f', m.x, 1.4, m.z, 1.5, '#fff27a', .2); A.ev('b', m.x, 1, m.z, '#fff27a', 6, 3, .1); A.ev('s', 'zap'); A.hurt(m, 60, { own: 0 }); } }
      // heroes
      for (const h of A.heroes) {
        if (h.q > 0) h.q -= dt; if (h.e > 0) h.e -= dt; if (h.buff > 0) h.buff -= dt;
        if (h.dashT > 0) { if (!h.local) h.dashT -= dt; for (const m of A.mobs) if (m.alive && !h.dseen.includes(m.id) && hyp(m.x - h.x, m.z - h.z) < m.r + .9) { h.dseen.push(m.id); A.hurt(m, 45, { own: h.id }); if (m.alive && !m.def.boss) { m.stun = .6; A.move(m, Math.sin(h.fa) * .7, Math.cos(h.fa) * .7); } A.ev('b', m.x, .7, m.z, '#8fc0ff', 4, 2.4, .1); } }
        if (!h.alive && h.down) { const o = A.heroes.find(x => x !== h && x.alive && hyp(x.x - h.x, x.z - h.z) < 1.5); if (o) { h.rev += dt; if (h.rev >= 2.6) revive(h, .45); } else h.rev = Math.max(0, h.rev - dt * .5); }
      }
      // towers, timed blasts and drops
      for (const th of A.things) if (th.alive && th.type === 'tower') { th.life -= dt; th.cd -= dt; if (th.life <= 0) { th.alive = false; A.ev('b', th.x, .6, th.z, '#c9c9d2', 8, 2.4, .1); continue; } if (th.cd <= 0) { const t = A.nearest(th, 6.2, { los: 1 }); if (t) { th.cd = .42; const a = Math.atan2(t.x - th.x, t.z - th.z); if (th.g.head) th.g.head.rotation.y = a; A.shoot({ k: 'arrow', x: th.x, z: th.z, y: 1.1, a, sp: 16, team: 0, dmg: 13, rng: 6.8, own: 0 }); } else th.cd = .15; } }
      for (let i = booms.length - 1; i >= 0; i--) { const b = booms[i]; if ((b.t -= dt) > 0) continue; booms.splice(i, 1); if (b.rain) { A.ev('b', b.x, 1.6, b.z, '#ffc83d', 22, 4.5, .12); A.ev('f', b.x, .6, b.z, 2.4, '#ffe08a', .25); A.ev('s', 'coinhit'); A.ev('k', .3); A.blast(b.x, b.z, 2.7, 0, 0, { own: b.own }, e => e.kind === 'mob' ? 75 : e.type === 'barrel' ? 9 : 0); } else boom(b.x, b.z); }
      stepDrops(dt);
      // the end
      if (!alive().length && S.endT <= 0) S.endT = 1.4;
      if (S.endT > 0 && (S.endT -= dt) <= 0) { S.endT = -1; A.finish({ w: S.wave, s: S.score, k: S.kills, b: S.best, hk: A.heroes.map(h => [h.name, h.kills || 0]) }); }
    },
    view(dt) { viewDrops(dt); },
    endView(d) {
      const mode = A.o.mode, r = A.rec('horda'), old = r[mode] || { w: 0, s: 0 }, rec = d.s > old.s && d.s > 0;
      if (d.w > old.w || rec) { r[mode] = { w: Math.max(old.w, d.w), s: Math.max(old.s, d.s) }; A.saveRec(); }
      const rows = [['Oleada alcanzada', d.w], ['Puntos', d.s], ['Enemigos derrotados', d.k], ['Mejor racha', 'x' + d.b]]; if (d.hk.length > 1) for (const h of d.hk) rows.push(['Bajas de ' + h[0], h[1]]);
      return { title: 'La horda ganó esta vez', sub: 'Llegaste a la oleada ' + d.w, rows, rec, win: false };
    },
    hud() {
      const me = A.my, o = A.heroes.find(h => h !== me), left = S.queue.length + A.mobs.length;
      let s = `<span class="ap"><small>Oleada</small>${S.wave || 1}</span><span class="ap gold"><small>Puntos</small>${S.score}</span>`;
      s += `<span class="ap${S.combo >= 10 ? ' hot' : ''}"><small>Racha</small>x${S.combo}</span>`;
      s += `<span class="ap t${me.key === 'lucho' ? 0 : 1}"><small>${me.name}</small>${A.hpBar(me.hp, me.max)}</span>`;
      if (o) s += `<span class="ap t${o.key === 'lucho' ? 0 : 1}"><small>${o.name}</small>${o.alive ? A.hpBar(o.hp, o.max) : 'caído'}</span>`;
      if (S.wave && left && left <= 6 && !S.rest) s += `<span class="ap"><small>Quedan</small>${left}</span>`;
      return s;
    },
    side() { const u = UNL[S.unl]; return (u ? `<span class="ap"><small>Siguiente</small>${u[2]} · racha ${u[0]}</span>` : '') + (S.combo > 0 ? `<span class="ap"><span class="hpb"><u style="width:${Math.round(clamp(S.comboT / 3.4, 0, 1) * 100)}%;background:#ff8fc4"></u></span></span>` : ''); },
    acts() {
      const h = A.my, ab = AB[h.key];
      A.act('b1', { n: h.cb, off: h.cb <= 0, hide: !has('barrel') }); A.act('b2', { n: h.ct, off: h.ct <= 0, hide: !has('tower') }); A.act('b3', { n: h.cw, off: h.cw <= 0, hide: !has('wall') });
      A.act('q', { cd: h.q / ab[0][2], n: h.q > 0 ? Math.ceil(h.q) : '' }); A.act('e', { cd: h.e / ab[1][2], n: h.e > 0 ? Math.ceil(h.e) : '' });
      const d = A.heroes.find(x => x !== h && !x.alive && x.down);
      A.tip(!h.alive && h.down ? (coop() ? 'Caíste. ' + G.ui.kit.pName() + ' puede levantarte' : '') : d ? (hyp(d.x - h.x, d.z - h.z) < 1.5 ? 'Levantando a ' + d.name + '…' : 'Ve con ' + d.name + ' para levantarle') : S.rest > 0 && S.wave ? 'Siguiente oleada en ' + Math.ceil(S.rest) : '');
    },
    pack() { return [S.wave, S.queue.length, S.score, S.kills, S.combo, Math.round(S.comboT * 10), S.best, S.unl, Math.round(S.rest * 10), drops.map(d => [d.id, d.k === 'heart' ? 0 : 1, Math.round(d.x * 20), Math.round(d.z * 20), Math.ceil(d.t)])]; },
    unpack(a) {
      S.wave = a[0]; S.queue.length = a[1]; S.score = a[2]; S.kills = a[3]; S.combo = a[4]; S.comboT = a[5] / 10; S.best = a[6]; S.unl = a[7]; S.rest = a[8] / 10;
      const ids = new Set(); for (const d of a[9]) { ids.add(d[0]); let o = drops.find(x => x.id === d[0]); if (!o) { o = { id: d[0], k: d[1] ? 'box' : 'heart', x: d[2] / 20, z: d[3] / 20, t: d[4] }; drops.push(o); } o.t = d[4]; }
      for (let i = drops.length - 1; i >= 0; i--) if (!ids.has(drops[i].id)) { if (drops[i].m) A.group().remove(drops[i].m); drops.splice(i, 1); }
    },
    packHero: h => [h.cb, h.ct, h.cw, Math.round(Math.max(0, h.q) * 10), Math.round(Math.max(0, h.e) * 10), Math.round(Math.max(0, h.buff) * 10), h.down ? 1 : 0],
    unpackHero(h, a, i) { h.cb = a[i]; h.ct = a[i + 1]; h.cw = a[i + 2]; h.q = a[i + 3] / 10; h.e = a[i + 4] / 10; h.buff = a[i + 5] / 10; h.down = a[i + 6]; }
  });
  function revive(h, k) { h.alive = true; h.down = 0; h.rev = 0; h.hp = Math.round(h.max * k); h.inv = 2; A.ev('s', 'rally'); A.ev('r', h.x, h.z, 1.8, '#6fe04a', .5); A.ev('to', h.name + ' está de vuelta', 'good'); }
  function kit() { return G.ui.kit; }
})();
