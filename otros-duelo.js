/* Duelo de castillos (Beta): one against one. Each side has a castle, builds towers on its half,
   sends troops down two roads and fights with its hero. Best of three rounds, with a card between rounds.
   The hero grows with what it defeats, its ability also helps its troops, a chest shows up now and then,
   and a little map in the corner tells what is going on along both roads. */
(function () {
  'use strict';
  const A = G.arc, Wd = G.world, clamp = A.clamp, rnd = A.rnd, hyp = A.hyp, T = THREE;
  const COL = ['#4f8dff', '#ff5fa2'], SIDE = ['Toros', 'Osos'], NAME = ['Lucho', 'Yorka'], ROUND = 240, FURY = 130, MAXT = 6, MK = 4;
  const TW = {
    archer: { name: 'Arquera', cost: 80, hp: 200, dmg: 6, rate: .8, rng: 5 },
    cannon: { name: 'Cañón', cost: 130, hp: 280, dmg: 17, rate: 2.1, rng: 4.6, aoe: 1.3 },
    frost: { name: 'Hielo', cost: 100, hp: 180, dmg: 4, rate: 1.1, rng: 4.2, slow: 1.6 }
  }, TWK = ['archer', 'cannon', 'frost'], LVD = [1, 1.6, 2.4], LVH = [1, 1.4, 1.9], UPC = [.8, 1.3];
  const TR = {
    sol: { name: 'Soldado', cost: 30, hp: 70, dmg: 9, rate: .9, sp: 2.1, r: .3, H: .8 },
    arq: { name: 'Arquero', cost: 45, hp: 40, dmg: 8, rate: 1.1, sp: 2, r: .26, rng: 4.2, H: .95 },
    ari: { name: 'Ariete', cost: 85, hp: 250, dmg: 40, rate: 1.5, sp: 1.35, r: .42, siege: 1, H: .8 },
    gig: { name: 'Gigante', cost: 160, hp: 540, dmg: 28, rate: 1.3, sp: 1.25, r: .5, aoe: 1.1, H: 1.6 }
  }, TRK = ['sol', 'arq', 'ari', 'gig'];
  const CARDS = {
    oro: ['Tesoro', 'Empiezas cada ronda con 120 de oro más'], renta: ['Impuestos', '25% más oro por segundo'], muro: ['Murallas', 'Tu castillo tiene 30% más vida'],
    torres: ['Ingenieros', 'Tus torres pegan 25% más fuerte'], tropas: ['Entrenamiento', 'Tus tropas tienen 20% más vida y fuerza'], heroe: ['Campeón', 'Tu héroe pega 30% más y aguanta 30% más'],
    guardia: ['Guardia real', 'Tu castillo dispara el doble de rápido'], oferta: ['Ofertas', 'Tus tropas cuestan 15% menos']
  }, CK = Object.keys(CARDS);
  const BOT = { easy: { inc: .8, every: 2.1 }, normal: { inc: 1, every: 1.35 }, hard: { inc: 1.22, every: .9 } };
  const LVX = [50, 130, 250, 410];          // what a hero must earn to reach levels 2 to 5
  let S = null, dist = null, mark = null, mineFlag = null, lastSheet = '', LN = null, MN = [20, 9], mm = null, mctx = null, mbg = null, mmT = 0, alertT = -99, arrows = [], arrMat = null, chestM = null;
  const card = (t, k) => S.cards[t][k] || 0;
  const cost = (t, k) => TR[k] ? Math.round(TR[k].cost * (1 - .15 * card(t, 'oferta'))) : TW[k].cost;
  const own = (t, cx) => t ? cx >= 21 : cx <= 18;
  const lane = (k, t) => LN[k][t];          // the way of the troops: the road's middle line, from their own gate
  const hmax = h => Math.round(180 * (1 + .3 * card(h.team, 'heroe')) + 25 * ((h.lv || 1) - 1)), qmax = h => (h.key === 'lucho' ? 10 : 11) * (1 - .06 * ((h.lv || 1) - 1));

  /* ---------- models ---------- */
  const PR = {};
  function troopModel(type, team) {
    const k = type + team; let p = PR[k];
    if (!p) p = PR[k] = type === 'sol' || type === 'gig' ? (team ? VOX.ENEMY.bear(false) : VOX.ENEMY.bull(false)) : type === 'ari' ? VOX.withPal({ '#8a1c1c': COL[team], '#ff4a3a': COL[team] }, () => VOX.ENEMY.ram()) : VOX.humanoid({ s: .05, skin: '#e8b98f', shirt: COL[team], pants: team ? '#7a2a52' : '#27467f', shoes: '#2b2f45', HH: 5.6 });
    const H = TR[type].H, sc = type === 'ari' ? 1 : H / p.H, g = A.clone(p); g.H = H; return { g, sc };
  }
  function mkMob(type, x, z, team, id) {
    const d = TR[type]; if (!d) return null; const m = troopModel(type, team), k = 1 + .2 * card(team, 'tropas');
    return A.addMob({ id, type, def: d, g: m.g, sc: m.sc, H: d.H, x, z, team, hp: Math.round(d.hp * k), r: d.r, br: Math.min(d.r, .3), ang: team ? -1.57 : 1.57, atk: .3, look: 0, wp: 1, lane: 'N', tg: null, mark: 1, barW: type === 'gig' ? 1 : .6, ox: rnd(-.42, .42), oz: rnd(-.42, .42), sT: .5, sx: x, sz: z, ghost: 0, rally: 0 });
  }
  function towerModel(type, team, lv) { const g = VOX.TOWER[type](lv); g.add(VOX.mesh([[0, 0, 0, 9.6, .5, 9.6, COL[team]]], .1)); return g; }
  function mkThing(type, cx, cz, team, lv, id) {
    if (type === 'castle') return A.addThing({ id, type, cx, cz, x: cx, z: cz, team, hp: Math.round(1600 * (1 + .3 * card(team, 'muro'))), r: 2.7, H: 3.6, barW: 3, cd: 1 });
    const d = TW[type]; if (!d) return null; lv = lv || 1;
    return A.addThing({ id, type, cx, cz, team, lv, hp: Math.round(d.hp * LVH[lv - 1]), block: 1, own: 1, H: 1.5 + lv * .12, g: towerModel(type, team, lv), cd: .5 });
  }

  /* ---------- a round ---------- */
  function newRound() {
    for (const m of A.mobs) m.alive = false; for (const th of A.things) th.alive = false;
    S.round++; S.time = 0; S.fury = false; S.phase = 'play'; S.mine = -1; S.mp = 0; S.endT = 0; S.rw = -1; S.chest = null; S.chestT = 22; S.al = [-99, -99];
    S.castle = [0, 1].map(t => mkThing('castle', G.map.castles[t][0], G.map.castles[t][1], t));
    for (const t of [0, 1]) { S.gold[t] = 120 + 120 * card(t, 'oro') + 80 * S.wins[1 - t]; S.q[t] = []; S.qT[t] = 0; }
    const hm = G.map.homes;
    for (const h of A.heroes) { const p = h.team ? hm.S : hm.N; A.place(h, p[0], p[1] + .5); h.lv = 1; h.xp = 0; h.max = hmax(h); h.hp = h.max; h.alive = true; h.out = 0; h.q = 0; h.deaths = 0; h.fa = h.ta = h.ang = h.team ? -1.57 : 1.57; h.dashT = 0; }
    if (S.round > 1) { A.wait = 3.2; A.ev('bn', 'Ronda ' + S.round, S.wins[0] + ' — ' + S.wins[1]); }
    for (const b of S.bots) { b.t = 2; b.push = 0; b.laneK = Math.random() < .5 ? 'N' : 'S'; }
  }
  function endRound(w) {
    S.phase = 'over'; S.rw = w; S.endT = 2.6; if (w < 2) S.wins[w]++;
    const c = S.castle[1 - w]; if (w < 2 && c && c.hp <= 0) { A.ev('b', c.x, 1.6, c.z, '#cfcfd6', 40, 6, .2); A.ev('f', c.x, 1.5, c.z, 4, '#ffb03a', .5); A.ev('k', 1); A.ev('s', 'bossdie'); }
    A.ev('bn', w === 2 ? 'Ronda empatada' : '¡Ronda para ' + NAME[w] + '!', S.wins[0] + ' — ' + S.wins[1]); A.ev('s', 'clear');
  }
  function toCards() {
    S.phase = 'cards'; S.cardT = 14; S.pick = [-1, -1];
    S.opts = [0, 1].map(() => { const a = CK.slice(), o = []; for (let i = 0; i < 3; i++) o.push(a.splice((Math.random() * a.length) | 0, 1)[0]); return o; });
  }
  function pickCard(t, i) { if (S.phase !== 'cards' || S.pick[t] >= 0 || !(i >= 0 && i < 3)) return; S.pick[t] = i; const k = S.opts[t][i]; S.cards[t][k] = card(t, k) + 1; A.ev('s', 'upgrade'); }

  /* ---------- gold, towers and troops ---------- */
  function pay(t, n) { if (S.gold[t] < n) return false; S.gold[t] -= n; return true; }
  function nope(h, why) { if (h.local) { A.toast(why, 'bad'); G.sfx('error'); } else if (A.net === 'host' && h.remote) A.ev('no', h.id, why); }
  function build(h, type, cx, cz) {
    const t = h.team, d = TW[type]; if (!d || !h.alive || S.phase !== 'play') return;
    if (!own(t, cx) || !Wd.buildable(cx, cz) || !A.canPlace(cx, cz) || hyp(cx + .5 - MN[0], cz + .5 - MN[1]) < 2.2) return nope(h, own(t, cx) ? 'Ahí no se puede construir' : 'Solo construyes en tu mitad');
    if (A.things.filter(x => x.alive && x.team === t && TW[x.type]).length >= MAXT) return nope(h, 'Ya tienes ' + MAXT + ' torres');
    if (!pay(t, d.cost)) return nope(h, 'Te falta oro');
    mkThing(type, cx, cz, t, 1); S.st[t].tw++; A.ev('s', 'build'); A.ev('b', cx + .5, .5, cz + .5, '#e8d9b0', 8, 2.4, .1);
  }
  const towerAt = (cx, cz, t) => { const th = Wd.inb(cx, cz) && A.occ[Wd.I(cx, cz)]; return th && th.alive && TW[th.type] && th.team === t ? th : null; };
  function upgrade(h, cx, cz) {
    const th = towerAt(cx, cz, h.team); if (!th || th.lv >= 3 || S.phase !== 'play') return; const c = Math.round(TW[th.type].cost * UPC[th.lv - 1]);
    if (!pay(h.team, c)) return nope(h, 'Te falta oro');
    const k = th.hp / th.max; th.lv++; th.max = Math.round(TW[th.type].hp * LVH[th.lv - 1]); th.hp = Math.round(th.max * k); th.H = 1.5 + th.lv * .12; A.setModel(th, towerModel(th.type, th.team, th.lv)); A.dirty = true;
    A.ev('s', 'upgrade'); A.ev('r', th.x, th.z, 1.1, '#ffc83d', .4);
  }
  function sell(h, cx, cz) { const th = towerAt(cx, cz, h.team); if (!th || S.phase !== 'play') return; let c = TW[th.type].cost; for (let i = 1; i < th.lv; i++) c += TW[th.type].cost * UPC[i - 1]; S.gold[h.team] += Math.round(c * .6 * th.hp / th.max); th.alive = false; A.ev('s', 'sell'); A.ev('b', th.x, .6, th.z, '#c9c9d2', 8, 2.4, .1); }
  function buy(t, type, laneK, h) {
    if (!TR[type] || S.phase !== 'play') return false;
    if (A.mobs.filter(m => m.alive && m.team === t).length + S.q[t].length >= 26) { if (h) nope(h, 'Ya tienes muchas tropas'); return false; }
    if (!pay(t, cost(t, type))) { if (h) nope(h, 'Te falta oro'); return false; }
    S.q[t].push([type, laneK === 'S' ? 'S' : 'N']); if (h && h.local) G.sfx('summon'); return true;
  }
  function spawn(t, type, laneK) { const p = lane(laneK, t)[0], m = mkMob(type, p[0], p[1], t); m.x = m.rx = m.sx = p[0] + m.ox; m.z = m.rz = m.sz = p[1] + m.oz; m.lane = laneK; S.st[t].tr++; A.ev('b', m.x, .5, m.z, COL[t], 5, 2, .09); }
  function pickTarget(m) {
    const d = m.def, t = m.team, c = S.castle[1 - t];
    if (!d.siege) { const e = A.nearest(m, d.rng ? d.rng + .6 : 2.7, {}); if (e) return e; }
    if (d.siege || d.aoe) { let b = null, bd = 2.6; for (const th of A.things) { if (!th.alive || th.team === t || !TW[th.type]) continue; const ds = hyp(th.x - m.x, th.z - m.z); if (ds < bd) { bd = ds; b = th; } } if (b) return b; }
    if (c && c.alive && !c.nohit && hyp(c.x - m.x, c.z - m.z) < (d.rng || 0) + m.r + c.r + 1.9) return c;
    return null;
  }
  const fury = () => S.fury ? 1.5 + .25 * Math.floor((S.time - FURY) / 20) : 1;
  const power = (m) => fury() * (1 + .2 * card(m.team, 'tropas')) * (m.rally > 0 ? 1.3 : 1);
  function strike(m, tg) {
    const d = m.def, dmg = d.dmg * power(m) * (tg.type === 'castle' ? (d.siege ? 1 : .6) * (S.fury ? 1.5 : 1) : 1);
    if (d.rng) { const a = Math.atan2(tg.x - m.x, tg.z - m.z); if (tg.kind === 'thing' && tg.type === 'castle') { A.shoot({ k: 'arrow', x: m.x, z: m.z, y: .8, a, sp: 11, team: m.team, dmg, rng: 9, own: m.id, lob: [tg.x, tg.z], h: 1.6, tgt: tg.id }); } else A.shoot({ k: 'arrow', x: m.x, z: m.z, y: .7, a, sp: 13, team: m.team, dmg, rng: d.rng + 1.5, own: m.id }); return; }
    m.hit = .1;
    if (d.aoe && tg.kind !== 'thing') { A.ev('r', tg.x, tg.z, d.aoe + .2, '#ffd27a', .3); A.blast(tg.x, tg.z, d.aoe, 0, m.team, m, e => e.kind === 'thing' ? 0 : dmg); }
    else A.hurt(tg, dmg, m);
    A.ev('b', tg.x, .7, tg.z, tg.kind === 'thing' ? '#c9c9d2' : '#ffffff', 3, 2, .08); if (tg.kind === 'thing') A.ev('s', 'coinhit');
  }
  // Walk towards a point. A troop that makes no way for half a second goes through whatever holds it,
  // so nobody is ever left standing at a gate or behind a tower.
  function walk(m, tx, tz, sp, dt) {
    const dx = tx - m.x, dz = tz - m.z, ds = hyp(dx, dz) || .01, vx = dx / ds * sp * dt, vz = dz / ds * sp * dt;
    if (m.ghost > 0) { m.ghost -= dt; m.x += vx; m.z += vz; } else A.move(m, vx, vz);
    if ((m.sT -= dt) <= 0) { if (hyp(m.x - m.sx, m.z - m.sz) < sp * .15) m.ghost = .6; m.sT = .5; m.sx = m.x; m.sz = m.z; }
    m.go = sp; m.ta = Math.atan2(dx, dz);
  }
  const still = m => { m.go = 0; m.sT = .5; m.sx = m.x; m.sz = m.z; };
  function stepTroop(m, dt) {
    const d = m.def; if (m.rally > 0) m.rally -= dt; if (m.stun > 0) { still(m); return; }
    m.atk -= dt; const sp = d.sp * (m.slow > 0 ? .55 : 1) * (m.rally > 0 ? 1.35 : 1);
    if ((m.look -= dt) <= 0) { m.look = .3 + Math.random() * .12; m.tg = pickTarget(m); }
    let tg = m.tg; if (tg && !tg.alive) tg = m.tg = null;
    if (tg) {
      const dx = tg.x - m.x, dz = tg.z - m.z, ds = hyp(dx, dz) || .01, reach = (d.rng || .28) + m.r + tg.r + (tg.type === 'castle' ? 1.7 : 0);
      if (ds <= reach) { m.ta = Math.atan2(dx, dz); still(m); if (m.atk <= 0) { m.atk = d.rate; strike(m, tg); } return; }
      walk(m, tg.x, tg.z, sp, dt); return;
    }
    const P = lane(m.lane, m.team), w = P[m.wp]; if (!w) { still(m); return; }
    const tx = w[0] + m.ox, tz = w[1] + m.oz;
    if (hyp(tx - m.x, tz - m.z) < .4) { if (m.wp < P.length - 1) m.wp++; else still(m); return; }
    walk(m, tx, tz, sp, dt);
  }
  function stepTowers(dt) {
    for (const th of A.things) {
      if (!th.alive) continue;
      if (th.type === 'castle') {
        if ((th.cd -= dt) > 0) continue; const tg = A.nearest(th, 6.6, {}); if (!tg) { th.cd = .25; continue; }
        th.cd = card(th.team, 'guardia') ? .5 : 1; A.shoot({ k: 'arrow', x: th.x, z: th.z, y: 3, a: Math.atan2(tg.x - th.x, tg.z - th.z), sp: 12, team: th.team, dmg: 9, rng: 9, own: th.id, lob: [tg.x, tg.z], h: .6, tgt: tg.id, tw: 1 });
        continue;
      }
      const d = TW[th.type]; if (!d || (th.cd -= dt) > 0) continue;
      const rng = d.rng + (th.lv - 1) * .4, tg = A.nearest(th, rng, { los: !d.aoe }); if (!tg) { th.cd = .2; continue; }
      th.cd = d.rate; const a = Math.atan2(tg.x - th.x, tg.z - th.z), dmg = d.dmg * LVD[th.lv - 1] * (1 + .25 * card(th.team, 'torres')); if (th.g.head) th.g.head.rotation.y = a;
      if (d.aoe) { A.shoot({ k: 'cball', x: th.x, z: th.z, y: 1.5, a, sp: 9, team: th.team, dmg, rng: 9, own: th.id, lob: [tg.x, tg.z], h: 1.4, aoe: d.aoe, tw: 1 }); A.ev('s', 'cannon'); }
      else A.shoot({ k: d.slow ? 'ice' : 'arrow', x: th.x, z: th.z, y: 1.3, a, sp: 15, team: th.team, dmg, rng: rng + 1, own: th.id, slow: d.slow || 0, tw: 1 });
    }
  }

  /* ---------- heroes ---------- */
  function ability(h) {
    if (!h.alive || h.q > 0 || S.phase !== 'play') return;
    if (h.key === 'lucho') {
      h.q = qmax(h); h.dashT = .3; h.inv = .5; h.dseen = []; A.ev('s', 'charge'); A.ev('b', h.x, .5, h.z, '#8fc0ff', 8, 3, .1);
      let n = 0; for (const m of A.mobs) if (m.alive && m.team === h.team && hyp(m.x - h.x, m.z - h.z) < 4.6) { m.rally = 6; n++; }   // his troops charge with him
      if (n) { A.ev('r', h.x, h.z, 4.6, '#8fc0ff', .6); A.ev('fl', '¡A la carga!', h.x, 1.9, h.z, 'gold'); A.ev('s', 'rally'); }
    }
    else { const t = A.nearest(h, 8, {}), x = t ? t.x : h.x + Math.sin(h.ang) * 3.5, z = t ? t.z : h.z + Math.cos(h.ang) * 3.5; h.q = qmax(h); A.ev('r', x, z, 2.9, '#e2b6ff', .5); A.ev('s', 'star'); S.rains.push({ x, z, t: .45, team: h.team, own: h.id }); }
  }
  const hdmg = h => 9 * (1 + .3 * card(h.team, 'heroe')) * (1 + .1 * ((h.lv || 1) - 1));
  function addXp(h, n) {
    if (!h || h.kind !== 'hero' || h.lv >= 5) return; h.xp += n;
    while (h.lv < 5 && h.xp >= LVX[h.lv - 1]) { h.lv++; const k = h.hp / h.max; h.max = hmax(h); if (h.alive) h.hp = Math.round(h.max * Math.min(1, k + .4)); A.ev('r', h.x, h.z, 1.6, '#ffc83d', .6); A.ev('fl', '¡Nivel ' + h.lv + '!', h.x, 1.9, h.z, 'gold'); A.ev('s', 'level'); }
  }
  function stepChest(dt) {
    const c = S.chest;
    if (!c) { if ((S.chestT -= dt) > 0) return; const p = G.map.chests[S.chestN++ % 2]; S.chest = { x: p[0], z: p[1] }; A.ev('to', 'Apareció un cofre ' + (p[1] < MN[1] ? 'arriba' : 'abajo') + ' del mapa', ''); A.ev('s', 'coin'); A.ev('r', p[0], p[1], 1.8, '#ffc83d', .8); return; }
    for (const h of A.heroes) if (h.alive && hyp(h.x - c.x, h.z - c.z) < 1) {
      const t = h.team; S.chest = null; S.chestT = 34; addXp(h, 25); A.ev('b', c.x, .7, c.z, '#ffc83d', 16, 3.4, .12); A.ev('s', 'upgrade');
      if (Math.random() < .3) { const b = S.bots.find(x => x.team === t); S.q[t].push(['gig', b ? b.laneK : h.lane || 'N']); A.ev('to', '¡Un gigante se une a ' + NAME[t] + '!', ''); A.ev('fl', '¡Gigante!', c.x, 1.4, c.z, 'gold'); }
      else { S.gold[t] += 70; A.ev('to', NAME[t] + ' abrió el cofre: +70 de oro', ''); A.ev('fl', '+70', c.x, 1.4, c.z, 'gold'); }
      return;
    }
  }
  function stepHero(h, dt) {
    if (h.q > 0) h.q -= dt;
    if (!h.alive) { if (S.phase === 'play' && (h.out -= dt) <= 0) { const p = h.team ? G.map.homes.S : G.map.homes.N; A.place(h, p[0], p[1] + .5); h.alive = true; h.max = hmax(h); h.hp = h.max; h.inv = 2; A.ev('r', h.x, h.z, 1.5, COL[h.team], .5); A.ev('s', 'rally'); } return; }
    const c = S.castle[h.team]; if (c && c.alive && hyp(c.x - h.x, c.z - h.z) < 5.2 && h.hp < h.max && A.t - (h.hurtT || -9) > 2.5) h.hp = Math.min(h.max, h.hp + 12 * dt);
    if (h.dashT > 0) { if (!h.local) h.dashT -= dt; for (const m of A.mobs.concat(A.heroes)) if (m.alive && m.team !== h.team && !h.dseen.includes(m.id) && hyp(m.x - h.x, m.z - h.z) < m.r + .9) { h.dseen.push(m.id); A.hurt(m, 55 * (1 + .3 * card(h.team, 'heroe')), { own: h.id, team: h.team }); if (m.alive) m.stun = .9; A.ev('b', m.x, .7, m.z, '#8fc0ff', 5, 2.4, .1); } }
  }
  function stepMine(dt) {
    let a = 0, b = 0; for (const h of A.heroes) if (h.alive && hyp(h.x - MN[0], h.z - MN[1]) < 1.9) { if (h.team) b++; else a++; }
    const to = a && !b ? -1 : b && !a ? 1 : 0; if (!to) return;
    S.mp = clamp(S.mp + to * dt / 3.2, -1, 1);
    const o = S.mp <= -1 ? 0 : S.mp >= 1 ? 1 : S.mine; if (o !== S.mine && (S.mp <= -1 || S.mp >= 1)) { S.mine = o; A.ev('to', NAME[o] + ' tomó la mina de oro', ''); A.ev('s', 'coin'); A.ev('r', MN[0], MN[1], 2, COL[o], .5); }
  }

  /* ---------- the machine ---------- */
  const SPOTS = [[28, 6], [28, 11], [31, 7], [31, 10], [25, 6], [25, 11], [27, 3], [27, 14], [22, 6], [22, 11], [24, 3], [24, 14]];
  function botEco(b, dt) {
    const t = b.team, df = BOT[A.o.diff] || BOT.normal; if ((b.t -= dt) > 0) return; b.t = df.every * rnd(.8, 1.25);
    const mine = A.things.filter(x => x.alive && x.team === t && TW[x.type]), foes = A.mobs.filter(m => m.alive && m.team !== t), near = foes.filter(m => t ? m.x > 22 : m.x < 18).length, g = S.gold[t];
    const want = Math.min(MAXT, 1 + Math.floor(S.time / 30) + (near > 3 ? 1 : 0));
    if (mine.length < want && g >= 70) {
      const type = mine.length % 3 === 2 && g >= 120 ? 'cannon' : mine.length % 4 === 3 ? 'frost' : 'archer';
      if (g >= TW[type].cost) for (const s of SPOTS) { const cx = t ? s[0] : 39 - s[0], cz = s[1]; if (Wd.buildable(cx, cz) && A.canPlace(cx, cz)) { pay(t, TW[type].cost); mkThing(type, cx, cz, t, 1); S.st[t].tw++; A.ev('s', 'build'); return; } }
    }
    if (near > 2 && mine.length && g >= 60 && Math.random() < .5) { const th = mine.filter(x => x.lv < 3).sort((p, q) => p.lv - q.lv)[0]; if (th) { const c = Math.round(TW[th.type].cost * UPC[th.lv - 1]); if (pay(t, c)) { const k = th.hp / th.max; th.lv++; th.max = Math.round(TW[th.type].hp * LVH[th.lv - 1]); th.hp = Math.round(th.max * k); A.setModel(th, towerModel(th.type, t, th.lv)); A.dirty = true; return; } } }
    // troops come in pushes down one road
    if (g > 420 && mine.length) { const th = mine.filter(x => x.lv < 3).sort((p, q) => p.lv - q.lv)[0]; if (th) { const c = Math.round(TW[th.type].cost * UPC[th.lv - 1]); if (pay(t, c)) { const k = th.hp / th.max; th.lv++; th.max = Math.round(TW[th.type].hp * LVH[th.lv - 1]); th.hp = Math.round(th.max * k); A.setModel(th, towerModel(th.type, t, th.lv)); A.dirty = true; } } }
    if (b.push <= 0) { if (g < 100 + Math.min(160, S.time * .6)) return; b.push = clamp(Math.floor(g / 50), 3, 11); b.laneK = Math.random() < .5 ? 'N' : 'S'; b.lead = g >= cost(t, 'gig') + 90; }
    b.t = .55;
    const towers = A.things.some(x => x.alive && x.team !== t && TW[x.type]);
    const lead = b.lead; b.lead = false;
    const type = g >= cost(t, 'gig') && (lead || Math.random() < .3) ? 'gig' : towers && g >= cost(t, 'ari') && Math.random() < .3 ? 'ari' : Math.random() < .4 ? 'arq' : 'sol';
    if (buy(t, type, b.laneK)) b.push--; else if (g < 30) b.push = 0;
  }
  function botHero(h, dt) {
    const ai = h.ai, t = h.team; if (!h.alive) { h.go = 0; return; }
    if (h.dashT > 0) { A.move(h, Math.sin(h.fa) * 14 * dt, Math.cos(h.fa) * 14 * dt); h.go = 8; return; }
    if ((ai.think -= dt) <= 0) {
      ai.think = .4; const home = S.castle[t]; let g = null;
      if (h.hp < h.max * .35) g = { x: home.x + (t ? -3.6 : 3.6), z: home.z };
      else {
        const threat = A.nearest({ x: home.x, z: home.z, team: t }, 9, {});
        if (threat) g = threat;
        else if (S.chest && hyp(S.chest.x - h.x, S.chest.z - h.z) < 15) g = S.chest;
        else if (S.mine !== t && S.time > 6) g = { x: MN[0] + (t ? .8 : -.8), z: MN[1] };
        else { let f = null; for (const m of A.mobs) if (m.alive && m.team === t && (!f || (t ? m.x < f.x : m.x > f.x))) f = m; g = f ? { x: f.x + (t ? 1.6 : -1.6), z: f.z } : { x: MN[0] + (t ? .8 : -.8), z: MN[1] }; }
      }
      ai.gx = g.x; ai.gz = g.z; ai.foe = g.kind ? g : null; A.flow([[g.x, g.z]], dist, true);
    }
    const dg = hyp(ai.gx - h.x, ai.gz - h.z), near = A.nearest(h, 2.2, {}); let ux = 0, uz = 0;
    if (near) { const d = hyp(near.x - h.x, near.z - h.z) || 1; ux = -(near.x - h.x) / d; uz = -(near.z - h.z) / d; }
    else if (ai.foe && dg < 4.5 && A.los(h.x, h.z, ai.gx, ai.gz)) { ux = 0; uz = 0; }
    else if (dg < 1) { ux = 0; uz = 0; }
    else if (A.flowDir(dist, h.x, h.z, true)) { ux = A.fd.x; uz = A.fd.z; }
    const sp = h.speed * .92; if (ux || uz) { A.move(h, ux * sp * dt, uz * sp * dt); h.fa = Math.atan2(ux, uz); h.go = sp; } else h.go = 0;
    if (h.q <= 0 && A.nearest(h, h.key === 'lucho' ? 2.6 : 6, {}) && Math.random() < dt * 1.5) { if (h.key === 'lucho') { const e = A.nearest(h, 2.6, {}); h.fa = Math.atan2(e.x - h.x, e.z - h.z); } ability(h); }
  }

  /* ---------- what only the screen needs: the little map, the arrows of the chosen road, the chest ---------- */
  function miniInit() {
    const W = G.W, H = G.H; mm = document.createElement('canvas'); mm.id = 'duMap'; mm.width = W * MK; mm.height = H * MK; document.getElementById('arc').appendChild(mm); mctx = mm.getContext('2d');
    mbg = document.createElement('canvas'); mbg.width = mm.width; mbg.height = mm.height; const c = mbg.getContext('2d');
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) { const i = Wd.I(x, z), k = Wd.kind[i]; if (!k) continue; c.fillStyle = k === Wd.K.PATH ? '#e8cd84' : Wd.solid[i] ? '#8f8a80' : (x + z) & 1 ? '#4fae3c' : '#57b944'; c.fillRect(x * MK, z * MK, MK, MK); }
  }
  function miniDraw() {
    const c = mctx, me = A.my, blink = Math.floor(A.t * 4) % 2; c.clearRect(0, 0, mm.width, mm.height); c.drawImage(mbg, 0, 0);
    for (const t of [0, 1]) { const k = S.castle[t]; if (!k) continue; c.fillStyle = COL[t]; c.fillRect((k.x - 3) * MK, (k.z - 3) * MK, 6 * MK, 6 * MK); c.strokeStyle = '#ffffff'; c.lineWidth = 1.5; c.strokeRect((k.x - 3) * MK + 1, (k.z - 3) * MK + 1, 6 * MK - 2, 6 * MK - 2); }
    c.fillStyle = S.mine < 0 ? '#ffd23d' : COL[S.mine]; c.fillRect((MN[0] - 1) * MK, (MN[1] - 1) * MK, 2 * MK, 2 * MK); c.strokeStyle = '#3a2500'; c.lineWidth = 1; c.strokeRect((MN[0] - 1) * MK + .5, (MN[1] - 1) * MK + .5, 2 * MK - 1, 2 * MK - 1);
    for (const th of A.things) if (th.alive && TW[th.type]) { c.fillStyle = COL[th.team]; c.fillRect(th.cx * MK, th.cz * MK, MK, MK); c.strokeStyle = '#ffffff'; c.lineWidth = 1; c.strokeRect(th.cx * MK - .5, th.cz * MK - .5, MK + 1, MK + 1); }
    for (const m of A.mobs) if (m.alive) { const r = m.type === 'gig' || m.type === 'ari' ? 2.5 : 1.7; c.fillStyle = COL[m.team]; c.fillRect(m.x * MK - r, m.z * MK - r, r * 2, r * 2); }
    if (S.chest && blink) { c.fillStyle = '#ffd23d'; c.fillRect(S.chest.x * MK - 4, S.chest.z * MK - 4, 8, 8); c.strokeStyle = '#3a2500'; c.strokeRect(S.chest.x * MK - 4, S.chest.z * MK - 4, 8, 8); }
    for (const h of A.heroes) { if (!h.alive) continue; c.beginPath(); c.arc(h.x * MK, h.z * MK, h === me ? 5 : 4, 0, 6.2832); c.fillStyle = COL[h.team]; c.fill(); c.lineWidth = h === me ? 2.2 : 1.4; c.strokeStyle = h === me ? '#ffffff' : '#141a36'; c.stroke(); }
    if (A.t - alertT < 4 && blink) { c.strokeStyle = '#ff5a4a'; c.lineWidth = 6; c.strokeRect(0, 0, mm.width, mm.height); }
  }
  // A point a given way along a line of corners, and which way the line goes there.
  function along(P, d) { for (let i = 0; i < P.length - 1; i++) { const dx = P[i + 1][0] - P[i][0], dz = P[i + 1][1] - P[i][1], l = hyp(dx, dz); if (d <= l || i === P.length - 2) { const k = Math.min(1, d / l); return [P[i][0] + dx * k, P[i][1] + dz * k, Math.atan2(dx, dz)]; } d -= l; } }
  function viewExtras(dt) {
    const h = A.my, play = S.phase === 'play';
    // the arrows run along the road the next troops will take
    const P = lane(h.lane || 'N', h.team), on = play && !S.tab;
    arrows.forEach((m, i) => { m.visible = on; if (!on) return; const p = along(P, 1 + i * 1.15 + (A.t * 1.6) % 1.15); m.position.set(p[0], .07, p[1]); m.rotation.y = p[2] - 1.5708; });
    const c = S.chest; chestM.visible = !!c && play; if (c) { chestM.position.set(c.x, .12 + Math.abs(Math.sin(A.t * 3)) * .16, c.z); chestM.rotation.y = Math.sin(A.t * 1.7) * .35; if (Math.floor(A.t * .8) !== Math.floor((A.t - dt) * .8)) G.fxKit.ring(c.x, c.z, 1.3, '#ffc83d', .7); }
    if ((mmT -= dt) <= 0) { mmT = .1; miniDraw(); }
  }

  A.reg('duelo', {
    name: 'Duelo de castillos', col: '#ffc83d', map: 'arena_duelo', go: '¡Al ataque!', vw: 19, dmin: 33, band: .4,
    tag: 'Uno contra uno. Cada quien defiende su castillo con torres y manda tropas por dos caminos para tirar el del otro. A dos rondas ganadas.',
    modes: [{ k: 'bot', name: 'Contra la máquina', sub: 'para practicar' }, { k: 'vs', name: '1 contra 1', net: 1 }],
    how: () => ['Lucho lleva a los <b>Toros</b> (castillo azul, a la izquierda) y Yorka a los <b>Osos</b> (castillo rosa, a la derecha).', 'El <b>oro</b> llega solo. Quien se para en la <b>mina</b> del centro unos segundos se la queda y gana más.', '<b>Tropas</b>: salen de tu castillo por el camino de arriba o el de abajo (botón Camino; unas flechas en el suelo marcan por dónde irán). Soldados, arqueros, arietes contra torres y gigantes.', '<b>Torres</b>: párate en tu mitad viendo hacia un espacio libre y toca la torre. Viendo una torre tuya puedes mejorarla o venderla.', 'El <b>mapita</b> de la esquina muestra los dos caminos completos: tropas, torres, héroes y el cofre. Si parpadea en rojo, están atacando tu castillo.', 'Tu héroe dispara solo y <b>sube de nivel</b> con lo que derrota (hasta el 5): pega más y aguanta más. Si cae, vuelve en unos segundos junto a su castillo, donde también se cura.', 'La <b>Embestida</b> de Lucho además lanza a la carga a sus tropas cercanas (más rápidas y más fuertes). Las <b>Estrellas</b> de Yorka además curan a sus tropas donde caen.', 'Cada tanto aparece un <b>cofre</b> arriba o abajo del mapa: el primero que lo toca se lleva oro o un gigante gratis.', 'Gana la ronda quien tire el castillo del otro. Hacia el final llega la <b>Furia</b>: las tropas pegan cada vez más. Si se acaba el tiempo, gana el castillo más sano (y si están iguales, quien tenga la mina). Entre rondas eliges una <b>carta</b> de mejora.', 'En compu: WASD, ratón para apuntar, T cambia entre tropas y torres, 1 a 4 para elegir, C cambia el camino, Q habilidad, F mejora y X vende la torre de enfrente.'],
    record() { const r = A.rec('duelo'), a = []; if (r.bot) a.push('Contra la máquina: ' + (r.bot.w || 0) + ' ganadas, ' + (r.bot.l || 0) + ' perdidas'); if (r.vs) a.push('Entre ustedes: Lucho ' + (r.vs.lucho || 0) + ' — ' + (r.vs.yorka || 0) + ' Yorka'); return a.join('<br>'); },
    init(o) {
      S = { round: 0, wins: [0, 0], gold: [0, 0], cards: [{}, {}], q: [[], []], qT: [0, 0], castle: [], rains: [], bots: [], time: 0, phase: 'play', mine: -1, mp: 0, opts: [[], []], pick: [-1, -1], cardT: 0, tab: 0, endT: 0, rw: -1, chest: null, chestT: 22, chestN: (Math.random() * 2) | 0, al: [-99, -99], st: [{ tr: 0, tw: 0, k: 0 }, { tr: 0, tw: 0, k: 0 }] };
      dist = dist || A.newDist(); lastSheet = ''; alertT = -99; mmT = 0; MN = G.map.mine;
      LN = {}; for (const k of ['N', 'S']) LN[k] = [G.map.lanes[k], G.map.lanes[k].slice().reverse()];
      const hm = G.map.homes;
      for (const t of [0, 1]) A.addHero(t ? 'yorka' : 'lucho', t, (t ? hm.S : hm.N)[0], (t ? hm.S : hm.N)[1] + .5, { max: 180, hp: 180, speed: 4.2, q: 0, out: 0, deaths: 0, lane: 'N', dashT: 0, lv: 1, xp: 0 });
      A.my = A.hero(o.me);
      if (o.mode === 'bot') { const b = A.heroes.find(h => h !== A.my); b.bot = true; b.ai = { think: 0, gx: b.x, gz: b.z }; S.bots.push({ team: b.team, t: 2, push: 0, laneK: 'N' }); }
      mark = A.box(.94, .05, .94, '#6fe04a'); mark.material = new T.MeshBasicMaterial({ color: 0x6fe04a, transparent: true, opacity: .45, depthWrite: false }); mark.visible = false; A.group().add(mark);
      mineFlag = A.box(.5, .34, .06, '#ffffff'); mineFlag.position.set(MN[0] + .3, 1.6, MN[1]); A.group().add(mineFlag); const pole = A.box(.07, 1.8, .07, '#e9e2d0'); pole.position.set(MN[0], .9, MN[1]); A.group().add(pole);
      const me = A.my.team;
      arrMat = new T.MeshBasicMaterial({ color: COL[me], transparent: true, opacity: .85, depthWrite: false, side: T.DoubleSide }); arrows = [];
      const tri = new T.CircleGeometry(.36, 3); for (let i = 0; i < 4; i++) { const m = new T.Mesh(tri, arrMat); m.rotation.order = 'YXZ'; m.rotation.x = -Math.PI / 2; m.renderOrder = 3; m.visible = false; A.group().add(m); arrows.push(m); }
      chestM = new T.Group(); { const a = A.box(.62, .36, .44, '#8a5a2c'), b = A.box(.66, .15, .48, '#ffc83d', 0x7a5200), l = A.box(.12, .16, .06, '#fff0a8'); a.position.y = .18; b.position.y = .43; l.position.set(0, .32, .23); chestM.add(a, b, l); chestM.scale.setScalar(1.25); chestM.visible = false; A.group().add(chestM); }
      document.getElementById('arc').classList.add('du'); miniInit();
      A.setActs([{ id: 'tab', name: 'Torres', key: 'T', code: 'KeyT', cls: 'go' }, { id: 'lane', name: 'Camino', key: 'C', code: 'KeyC' }].concat(TRK.map((k, i) => ({ id: 'r' + k, name: TR[k].name, key: String(i + 1), code: 'Digit' + (i + 1) })), TWK.map((k, i) => ({ id: 'w' + k, name: TW[k].name, key: String(i + 1), code: 'Digit' + (i + 1) })), [{ id: 'pad', name: '' }, { id: 'up', code: 'KeyF', keyOnly: 1 }, { id: 'sell', code: 'KeyX', keyOnly: 1 }, { id: 'q', name: A.my.key === 'lucho' ? 'Embestida' : 'Estrellas', key: 'Q', code: 'KeyQ', cls: 'c' + me }]));
      if (A.net !== 'guest') newRound();
    },
    clear() { if (mark) { mark.material.dispose(); mark = null; } if (arrMat) { arrMat.dispose(); arrMat = null; if (arrows[0]) arrows[0].geometry.dispose(); arrows = []; } chestM = null; if (mm) { mm.remove(); mm = mctx = mbg = null; } document.getElementById('arc').classList.remove('du'); A.sheet(''); },
    mkMob, mkThing, state: () => S,
    relevel(th, lv) { if (TW[th.type]) A.setModel(th, towerModel(th.type, th.team, lv)); },
    weapon(h) { return { k: h.key === 'lucho' ? 'coin' : 'star', dmg: hdmg(h), rate: .34, sp: 15, rng: 5.8, auto: 1, assist: .25, things: 1, sfx: h.key === 'lucho' ? 'coin' : 'star', slow: h.key === 'lucho' ? 0 : .8 }; },
    canFire: () => S.phase === 'play',
    own(h, dt) { if (h.dashT > 0) { h.dashT -= dt; h.lock = .05; A.move(h, Math.sin(h.fa) * 14 * dt, Math.cos(h.fa) * 14 * dt); h.go = 8; } },
    bot: botHero,
    act(id) {
      const h = A.my, f = A.front(h);
      if (id === 'tab') { S.tab = 1 - S.tab; G.sfx('click'); }
      else if (id === 'lane') { h.lane = h.lane === 'N' ? 'S' : 'N'; G.sfx('click'); }
      else if (id === 'q') { if (h.q > 0 || !h.alive) return; if (h.key === 'lucho') h.dashT = .3; A.cmd('ab'); }
      else if (id === 'up') A.cmd('up', { x: f.cx, z: f.cz });
      else if (id === 'sell') A.cmd('sell', { x: f.cx, z: f.cz });
      else if (id[0] === 'r') A.cmd('buy', { k: id.slice(1), l: h.lane });
      else if (id[0] === 'w') A.cmd('build', { k: id.slice(1), x: f.cx, z: f.cz });
    },
    cmd(h, c, d) {
      if (c === 'ab') ability(h); else if (c === 'buy') buy(h.team, d.k, d.l, h); else if (c === 'build') build(h, d.k, d.x | 0, d.z | 0); else if (c === 'up') upgrade(h, d.x | 0, d.z | 0); else if (c === 'sell') sell(h, d.x | 0, d.z | 0); else if (c === 'card') pickCard(h.team, d.i | 0);
    },
    pick(o) { if (o.slice(0, 4) === 'card') { const i = +o.slice(4); if (A.net === 'guest') S.pick[A.my.team] = i; A.cmd('card', { i }); } },
    ev: { al(t) { if (A.my && A.my.team === t) { alertT = A.t; A.toast('¡Atacan tu castillo!', 'bad'); G.sfx('hurt'); G.ui.kit.buzz(60); } }, no(id, why) { if (A.my && A.my.id === id) { A.toast(why, 'bad'); G.sfx('error'); } }, hit(id) { if (A.my && A.my.id === id) { G.cam.shake = Math.max(G.cam.shake, .25); G.ui.kit.buzz(40); } } },
    onHit(s, e) { if (s.hero && e.kind === 'thing') s.dmg *= .6; if (e.kind === 'mob' && s.slow) e.slow = Math.max(e.slow, s.slow); A.ev('b', s.x, .7, s.z, e.kind === 'thing' ? '#c9c9d2' : '#ffffff', 2, 1.6, .07); },
    // a shot that dies on a castle's wall still hurts the castle
    onShotEnd(s, why) { if (why !== 1 || s.fx) return; const c = S.castle[1 - s.team]; if (c && c.alive && s.team < 2 && hyp(c.x - s.x, c.z - s.z) < 4.5) { A.hurt(c, s.dmg * (s.hero ? .6 : 1), s); A.ev('b', s.x, s.y, s.z, '#c9c9d2', 2, 1.6, .07); } },
    onLand(s) {
      if (s.fx) return; const x = s.lob[0], z = s.lob[1];
      if (s.aoe) { A.ev('b', x, .5, z, '#3a3a42', 10, 3.4, .12); A.ev('r', x, z, s.aoe + .2, '#ffb03a', .3); A.ev('s', 'boom'); A.blast(x, z, s.aoe, 0, s.team, s, e => e.kind === 'thing' ? 0 : s.dmg); }
      else { const e = s.tgt ? [].concat(A.mobs, A.heroes, A.things).find(q => q.id === s.tgt) : null; if (e && e.alive && (e.kind === 'thing' || hyp(e.x - x, e.z - z) < 1.1)) { A.hurt(e, s.dmg, s); A.ev('b', e.kind === 'thing' ? x : e.x, .8, e.kind === 'thing' ? z : e.z, '#f2e6c9', 2, 1.6, .07); } }
    },
    guard(e, dmg, src) {
      if (S.phase !== 'play') return false;
      if (S.fury && e.kind === 'mob' && src && src.tw) e.hp += dmg * .5;   /* in the Fury, towers hurt troops half as much */
      if (e.kind === 'hero') { if (e.dashT > 0) return false; A.ev('hit', e.id); }
      else if (e.type === 'castle' && A.t - S.al[e.team] > 9) { S.al[e.team] = A.t; A.ev('al', e.team); }
    },
    onDeath(e, src) {
      const by = src && src.own ? A.get(src.own) : null, kh = by && by.kind === 'hero' && by.team !== e.team ? by : null;   // the hero that did it, if one did
      if (kh && e.kind !== 'thing') S.st[kh.team].k++;
      if (kh) addXp(kh, e.kind === 'mob' ? TR[e.type].cost * .45 : e.kind === 'hero' ? 90 : e.type === 'castle' ? 0 : 45);
      if (e.kind === 'mob') { const b = Math.round(cost(e.team, e.type) * .2); S.gold[1 - e.team] += b; A.ev('b', e.x, .6, e.z, COL[e.team], 8, 2.8, .1); A.ev('s', 'die'); A.ev('fl', '+' + b, e.x, 1.1, e.z, 'gold'); }
      else if (e.kind === 'hero') { e.deaths++; e.out = Math.min(12, 4 + e.deaths * 2); e.fire = false; S.gold[1 - e.team] += 40; A.ev('s', 'ko'); A.ev('b', e.x, .8, e.z, COL[e.team], 16, 3.6, .12); A.ev('to', e.name + ' cayó. Vuelve en ' + e.out + ' s', ''); }
      else if (e.type === 'castle') { if (S.phase === 'play') endRound(1 - e.team); e.alive = true; e.hp = 0; e.nohit = 1; }
      else { A.ev('b', e.x, .8, e.z, '#c9c9d2', 14, 3.4, .13); A.ev('s', 'boom'); S.gold[1 - e.team] += 20; }
    },
    step(dt) {
      if (S.phase === 'cards') {
        S.cardT -= dt; for (const b of S.bots) if (S.pick[b.team] < 0 && S.cardT < 11) pickCard(b.team, (Math.random() * 3) | 0);
        if (S.cardT <= 0) for (const t of [0, 1]) if (S.pick[t] < 0) pickCard(t, (Math.random() * 3) | 0);
        if (S.pick[0] >= 0 && S.pick[1] >= 0 && (S.cardT = Math.min(S.cardT, 1.2)) <= 0) newRound();
        return;
      }
      if (S.phase === 'over') { for (const m of A.mobs) m.go = 0; if ((S.endT -= dt) <= 0) { if (S.wins[0] >= 2 || S.wins[1] >= 2 || S.round >= 5) { S.phase = 'done'; A.finish({ w: S.wins[0] === S.wins[1] ? 2 : S.wins[0] > S.wins[1] ? 0 : 1, wins: S.wins, r: S.round, st: S.st }); } else toCards(); } return; }
      if (S.phase !== 'play') return;
      S.time += dt; if (!S.fury && S.time >= FURY) { S.fury = true; A.ev('bn', '¡Furia!', 'Las tropas pegan cada vez más y aguantan a las torres'); A.ev('s', 'roar'); }
      for (const t of [0, 1]) {
        const bot = S.bots.find(b => b.team === t);
        S.gold[t] += (5 + (S.mine === t ? 3 : 0)) * (1 + .25 * card(t, 'renta')) * (S.fury ? 2 : 1) * (bot ? (BOT[A.o.diff] || BOT.normal).inc : 1) * dt;
        if (S.q[t].length && (S.qT[t] -= dt) <= 0) { S.qT[t] = .45; const u = S.q[t].shift(); spawn(t, u[0], u[1]); }
      }
      for (const b of S.bots) botEco(b, dt);
      for (const m of A.mobs.slice()) if (m.alive) stepTroop(m, dt);
      A.spread(dt); stepTowers(dt); stepMine(dt); stepChest(dt);
      for (const h of A.heroes) stepHero(h, dt);
      for (let i = S.rains.length - 1; i >= 0; i--) { const r = S.rains[i]; if ((r.t -= dt) > 0) continue; S.rains.splice(i, 1); A.ev('b', r.x, 1.6, r.z, '#e2b6ff', 22, 4.5, .12); A.ev('f', r.x, .6, r.z, 2.6, '#f0d6ff', .25); A.ev('s', 'starhit'); A.blast(r.x, r.z, 2.9, 0, r.team, { own: r.own, team: r.team }, e => { if (e.kind === 'thing') return 0; if (e.kind === 'mob') e.slow = 3; return 48 * (1 + .3 * card(r.team, 'heroe')); });
        for (const m of A.mobs.concat(A.heroes)) if (m.alive && m.team === r.team && m.hp < m.max && hyp(m.x - r.x, m.z - r.z) < 3.1) { const v = m.kind === 'hero' ? 30 : 50; m.hp = Math.min(m.max, m.hp + v); A.ev('fl', '+' + v, m.x, 1.2, m.z, 'life'); }   // and her own get better under the stars
      }
      if (S.time >= ROUND) { const a = S.castle[0].hp / S.castle[0].max, b = S.castle[1].hp / S.castle[1].max; endRound(Math.abs(a - b) < .005 ? (S.mine < 0 ? 2 : S.mine) : a > b ? 0 : 1); }
    },
    view(dt) {
      const h = A.my, f = A.front(h), mine = towerAt(f.cx, f.cz, h.team), ok = h.alive && S.phase === 'play' && (mine || (S.tab === 1 && own(h.team, f.cx) && Wd.buildable(f.cx, f.cz) && A.open(f.cx, f.cz)));
      mark.visible = !!ok; if (ok) { mark.position.set(f.cx + .5, mine ? .06 : .04, f.cz + .5); mark.material.color.set(mine ? 0xffc83d : 0x6fe04a); }
      mineFlag.material = A.mat(S.mine < 0 ? '#f4f0e2' : COL[S.mine], 0); mineFlag.scale.x = .5 * (1 + Math.sin(A.t * 5) * .07);
      viewExtras(dt);
      // cards between rounds, each phone its own
      let sh = '';
      if (S.phase === 'cards') { const t = h.team, p = S.pick[t]; sh = `<h2>Elige una carta<small>Ronda ${S.round}: ${S.rw === 2 ? 'empate' : 'ganó ' + NAME[S.rw]} · van ${S.wins[0]} — ${S.wins[1]}</small></h2><div class="cards3">${S.opts[t].map((k, i) => `<button data-o="card${i}" class="${p === i ? 'on' : ''}"${p >= 0 ? ' disabled' : ''}>${CARDS[k][0]}<small>${CARDS[k][1]}</small></button>`).join('')}</div><div class="pnote">${p >= 0 ? 'Esperando…' : 'Se queda para el resto del duelo. Quedan ' + Math.max(0, Math.ceil(S.cardT)) + ' s'}</div>`; }
      if (!A.over && !A.paused && (sh !== lastSheet || (sh && !A.sheetOpen()))) { lastSheet = sh; A.sheet(sh); }
    },
    endView(d) {
      const me = A.my.team, w = d.w, tie = w === 2, win = w === me, r = A.rec('duelo');
      if (A.o.mode === 'bot') { const b = r.bot || (r.bot = { w: 0, l: 0 }); if (win) b.w++; else if (!tie) b.l++; } else if (!tie) { const v = r.vs || (r.vs = { lucho: 0, yorka: 0 }); v[w ? 'yorka' : 'lucho']++; }
      A.saveRec(); lastSheet = '';
      return { title: tie ? 'Empate' : win ? '¡Ganaste el duelo!' : 'Ganó ' + NAME[w], sub: 'Rondas: Lucho ' + d.wins[0] + ' — ' + d.wins[1] + ' Yorka', win: tie ? null : win, rows: [['Rondas jugadas', d.r]].concat(d.st ? [['Tropas enviadas', d.st[0].tr + ' — ' + d.st[1].tr], ['Torres construidas', d.st[0].tw + ' — ' + d.st[1].tw], ['Bajas de los héroes', d.st[0].k + ' — ' + d.st[1].k]] : []) };
    },
    hud() {
      const h = A.my, c = S.castle, cp = t => c[t] ? A.hpBar(c[t].hp, c[t].max) : '';
      return `<span class="ap t0"><small>Toros</small>${cp(0)}<b>${S.wins[0]}</b></span><span class="ap${S.fury ? ' hot' : ''}">${A.clock(ROUND - S.time)}</span><span class="ap t1"><b>${S.wins[1]}</b>${cp(1)}<small>Osos</small></span>` +
        `<span class="ap gold"><small>Oro</small>${Math.floor(S.gold[h.team])}</span><span class="ap t${h.team}"><small>${h.name} · Nv ${h.lv || 1}</small>${h.alive ? A.hpBar(h.hp, h.max) : Math.max(1, Math.ceil(h.out)) + ' s'}</span>`;
    },
    side() { const t = A.my.team, ks = Object.keys(S.cards[t]); return `<span class="ap" style="border-color:${S.mine < 0 ? 'var(--line)' : COL[S.mine]}"><small>Mina</small>${S.mine < 0 ? 'libre' : S.mine === t ? 'tuya' : 'de ' + NAME[S.mine]}</span>` + (ks.length ? `<span class="ap"><small>Cartas</small>${ks.map(k => CARDS[k][0] + (S.cards[t][k] > 1 ? ' x' + S.cards[t][k] : '')).join(', ')}</span>` : ''); },
    acts() {
      const h = A.my, t = h.team, g = S.gold[t], f = A.front(h), th = h.alive ? towerAt(f.cx, f.cz, t) : null, tw = S.tab === 1;
      A.act('tab', { name: tw ? 'Tropas' : 'Torres', n: tw ? '◀' : '▶' });
      A.act('lane', { n: h.lane === 'N' ? '↑ arriba' : '↓ abajo', ghost: tw });
      for (const k of TRK) A.act('r' + k, { n: cost(t, k), off: g < cost(t, k), hide: tw });
      for (const k of TWK) A.act('w' + k, { n: TW[k].cost, off: g < TW[k].cost, hide: !tw });
      A.act('pad', { ghost: tw, hide: !tw });
      const uc = th && th.lv < 3 ? Math.round(TW[th.type].cost * UPC[th.lv - 1]) : 0;
      A.act('q', { cd: h.q / qmax(h), n: h.q > 0 ? Math.ceil(h.q) : '' });
      const nearMine = hyp(h.x - MN[0], h.z - MN[1]) < 1.9;
      if (th) A.tipHtml(`${TW[th.type].name} nivel ${th.lv} ${th.lv < 3 ? `<button data-t="up"${g < uc ? ' class="off"' : ''}>Mejorar · ${uc}</button>` : '· al máximo '}<button data-t="sell" class="alt">Vender</button>`);
      else A.tip(!h.alive ? 'Caíste. Vuelves junto a tu castillo en ' + Math.max(1, Math.ceil(h.out)) + ' s' : nearMine && S.mine !== t ? 'Tomando la mina…' : tw ? (own(t, f.cx) ? 'El cuadro verde marca dónde se construye' : 'Vuelve a tu mitad para construir') : '');
    },
    pack() { return [S.round, Math.round(S.time), ['play', 'over', 'cards', 'done'].indexOf(S.phase), S.wins[0], S.wins[1], Math.floor(S.gold[0]), Math.floor(S.gold[1]), S.mine, S.fury ? 1 : 0, S.rw, S.opts.map(o => o.map(k => CK.indexOf(k))), S.pick, Math.ceil(S.cardT), S.cards.map(c => Object.keys(c).map(k => [CK.indexOf(k), c[k]])), S.chest ? [Math.round(S.chest.x * 10), Math.round(S.chest.z * 10)] : 0]; },
    unpack(a) {
      S.round = a[0]; S.time = a[1]; S.phase = ['play', 'over', 'cards', 'done'][a[2]]; S.wins[0] = a[3]; S.wins[1] = a[4]; S.gold[0] = a[5]; S.gold[1] = a[6]; S.mine = a[7]; S.fury = !!a[8]; S.rw = a[9]; S.opts = a[10].map(o => o.map(i => CK[i])); S.pick = a[11]; S.cardT = a[12];
      S.cards = a[13].map(c => { const o = {}; for (const p of c) o[CK[p[0]]] = p[1]; return o; });
      S.castle = [0, 1].map(t => A.things.find(x => x.alive && x.type === 'castle' && x.team === t));
      S.chest = a[14] ? { x: a[14][0] / 10, z: a[14][1] / 10 } : null;
    },
    packHero: h => [Math.round(Math.max(0, h.q) * 10), Math.round(Math.max(0, h.out) * 10), h.max, h.lv],
    unpackHero(h, a, i) { h.q = a[i] / 10; h.out = a[i + 1] / 10; h.max = a[i + 2]; h.lv = a[i + 3] || 1; }
  });
})();
