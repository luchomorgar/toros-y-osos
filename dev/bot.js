/* A clumsy player that plays a whole game by itself, to measure balance.
   Hash: #difficulty,skill,lucho|yorka|coop,stopAtWave,map,branch,keep   (branch, on the special maps: a | b | mix = which speciality it picks;
   keep = play on with the game that is already open, the one started from the menu)
   On a special map (map.kit) it builds that map's towers after the plan in KP, picks specialities and gifts, marks healers and uses the power of the two. */
(() => {
  const HP = location.hash.slice(1).split(','), DIFFK = HP[0] || 'normal', SKILL = +(HP[1] || 1), COOP = HP[2] === 'coop', HK = HP[2] === 'yorka' ? 'yorka' : 'lucho', STOP = +(HP[3] || 0), BR = HP[5] || 'mix', KEEP = HP[6] === 'keep';
  if (!KEEP) { G.loadMap(HP[4] || 'valle'); G.newGame(DIFFK, COOP, HK); } for (const id of ['#menu']) document.querySelector(id).classList.add('hidden'); document.querySelector('#hud').classList.remove('hidden'); document.querySelector('#coopHelp').classList.add('hidden');
  const Wd = G.world, P = Wd.paths, TW = G.TOWERS, KIT = G.map.kit;
  // what to build on each special map: the order, which tower is the one against flyers, and the speciality when the hash says neither a nor b
  const KP = {
    troya: { plan: ['trArt', 'trFal', 'trArt', 'trVin', 'trFue', 'trArt', 'up', 'trLir', 'trVin', 'trZeu', 'up', 'trFal', 'up', 'up', 'trFue', 'trVin', 'up', 'trZeu', 'up', 'trArt', 'up', 'trLir', 'up', 'up', 'trFal', 'up', 'trZeu', 'up', 'trArt', 'up', 'up', 'trFue', 'up', 'up', 'trZeu', 'up', 'up'], air: 'trArt', br: { trFal: 0, trArt: 1, trFue: 0, trZeu: 0, trLir: 0, trVin: 0 } },
    navidad: { plan: ['nvBol', 'nvCas', 'nvBol', 'nvBot', 'nvPon', 'nvBol', 'up', 'nvLuz', 'nvBot', 'nvCoh', 'up', 'nvCas', 'up', 'up', 'nvPon', 'nvBot', 'up', 'nvCoh', 'up', 'nvBol', 'up', 'nvLuz', 'up', 'up', 'nvCas', 'up', 'nvCoh', 'up', 'nvBol', 'up', 'up', 'nvPon', 'up', 'up', 'nvCoh', 'up', 'up'], air: 'nvBol', br: { nvCas: 0, nvBol: 1, nvLuz: 0, nvPon: 0, nvCoh: 0, nvBot: 0 } },
    oficina: { plan: ['ofEng', 'ofEng', 'ofGar', 'ofEng', 'ofAho', 'ofTri', 'up', 'ofRec', 'ofAho', 'ofEng', 'up', 'ofPau', 'up', 'up', 'ofCaf', 'ofAho', 'up', 'ofTri', 'up', 'ofEng', 'up', 'ofSis', 'up', 'up', 'ofGar', 'up', 'ofTri', 'up', 'ofEng', 'up', 'up', 'ofCaf', 'up', 'up', 'ofRec', 'up', 'ofTri', 'up', 'up'], air: 'ofEng', br: { ofEng: 0, ofGar: 0, ofCaf: 0, ofTri: 1, ofSis: 0, ofAho: 0, ofRec: 1, ofPau: 0 } }
  };
  const kp = KIT ? KP[G.map.key] || { plan: KIT.towers.concat('up', KIT.towers, 'up', 'up'), air: KIT.towers.find(k => TW[k].air && TW[k].mech === 'shot') || KIT.towers[0], br: {} } : null;
  const samp = k => { const out = [], p = P[k]; for (let d = 0; d < p.len; d += .5) { let i = 0; while (i < p.pts.length - 2 && d > p.cum[i + 1]) i++; const a = p.pts[i], b = p.pts[i + 1], t = (d - p.cum[i]) / (p.cum[i + 1] - p.cum[i]); out.push([a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t]); } return out; };
  const SN = samp('N'), SS = samp('S'), tail = k => { const a = samp(k); return a.slice(Math.floor(a.length * .55)); }, FN = tail('FN'), FS = tail('FS'); let built = 0;
  const cov = (x, z, pts, r) => pts.filter(p => Math.hypot(p[0] - x - .5, p[1] - z - .5) <= r).length;
  const cells = []; for (let z = 0; z < G.H; z++) for (let x = 0; x < G.W; x++) if (Wd.buildable(x, z)) cells.push({ x, z, n: cov(x, z, SN, 3), s: cov(x, z, SS, 3) });
  const spent = { N: 0, S: 0 };
  const hOf = lane => COOP ? G.heroes[lane === 'N' ? 0 : 1] : G.heroes[0];
  const isBank = type => type === 'mine' || !!(TW[type].income || TW[type].mech === 'bank'), airOne = type => type === (kp ? kp.air : 'archer');
  function bestCell(lane, type) {
    let b = null, bs = -1; const d = TW[type], troop = d.mech === 'troop', R = kp && !troop && Array.isArray(d.range) && d.range[0] ? Math.min(4.5, d.range[0]) : 3, own = lane === 'N' ? SN : SS, oth = lane === 'N' ? SS : SN;
    for (const c of cells) {
      if (!Wd.buildable(c.x, c.z) || (COOP && G.half(c.x, c.z) !== lane)) continue; if (d.place && d.place(c.x, c.z)) continue; if (!G.canBuild(type, c.x, c.z, hOf(lane))) continue;      // (a hero may be standing there)
      const air = airOne(type) && G.S.wave >= 5 && built % 3 === 2;
      const s = isBank(type) ? -(c.n + c.s) + 100 : air ? cov(c.x, c.z, lane === 'N' ? FN : FS, 3.2) + Math.random()
        : troop ? cov(c.x, c.z, own, 1.7) * 2 + cov(c.x, c.z, oth, 1.7) + Math.random() * 2
        : kp ? cov(c.x, c.z, own, R) + cov(c.x, c.z, oth, R) * .3 + Math.random() * 2 * (2 - SKILL)
        : (lane === 'N' ? c.n + c.s * .3 : c.s + c.n * .3) + Math.random() * 2 * (2 - SKILL);
      if (s > bs) { bs = s; b = c; }
    }
    return b;
  }
  const plan = kp ? kp.plan : ['archer', 'archer', 'archer', 'archer', 'cannon', 'frost', 'up', 'mine', 'archer', 'tesla', 'mine', 'up', 'up', 'cannon', 'ballista', 'up', 'tesla', 'up', 'frost', 'up', 'ballista', 'up', 'tesla', 'up', 'archer', 'up', 'cannon', 'up', 'up', 'tesla', 'up', 'ballista', 'up', 'up'];
  const brOf = t => BR === 'a' ? 0 : BR === 'b' ? 1 : BR === 'mix' ? (t.cx + t.cz) & 1 : kp.br[t.type] || 0, upCost = t => t.lv < 2 ? G.upgradeCost(t) : G.upgradeCost(t, brOf(t));
  let pi = 0; const log = [];
  function act() {
    const S = G.S; let guard = 0;
    while (guard++ < 4) {
      let a = plan[pi % plan.length]; if (pi >= plan.length && isBank(a === 'up' ? 'archer' : a)) a = 'up';
      if (a !== 'up' && isBank(a) && G.towers.filter(t => t.type === a).length >= 3) { pi++; continue; }
      if (a === 'up') {
        const c = G.towers.filter(t => kp ? t.lv <= 2 && upCost(t) > 0 : t.lv < 2).sort((p, q) => (q.kills + 5) / upCost(q) - (p.kills + 5) / upCost(p))[0]; if (!c) { pi++; continue; }
        if (S.gold >= upCost(c)) { if (c.lv < 2) G.upgrade(c); else G.upgrade(c, brOf(c)); pi++; continue; } return;
      }
      if (S.gold < G.cost(a)) return;
      const lane = S.wave < 2 && !COOP ? 'N' : spent.N <= spent.S ? 'N' : 'S', c = bestCell(lane, a); if (!c) { pi++; continue; }
      if (G.buildTower(a, c.x, c.z, hOf(lane))) { built++; if (!isBank(a)) spent[lane] += TW[a].cost; pi++; } else return;
    }
  }
  let t = 0, lastWave = 0, between = 0; const used = { duo: 0, gifts: [], focus: 0 };
  const at = (k, f) => { const p = P[k], d = p.len * f; let i = 0; while (i < p.pts.length - 2 && d > p.cum[i + 1]) i++; const a = p.pts[i], b = p.pts[i + 1], t = (d - p.cum[i]) / (p.cum[i + 1] - p.cum[i]); return [a.x + (b.x - a.x) * t + 1, a.z + (b.z - a.z) * t + 1]; };
  G.moveHero(G.heroes[0], ...at('N', .3)); if (COOP) G.moveHero(G.heroes[1], ...at('S', .3));
  // Bolivia: a barricade where most towers reach, when enemies are on their way
  const laneOf = { N: SN, S: SS };
  function blockAct() {
    const S = G.S; if (!S.waveActive || !(S.blk > 0)) return;
    for (const k of ['N', 'S']) {
      if (!G.enemies.some(e => e.lane === k && !e.fly) || G.props.some(p => p.block && p.pd && p.pd[k] !== undefined)) continue;
      let best = null, bs = 1.5; for (const pt of laneOf[k]) { const x = Math.floor(pt[0]) + .5, z = Math.floor(pt[1]) + .5; if (G.blockWhy(x, z)) continue; const s = G.towers.filter(t => !t.def.income && Math.hypot(t.x - x, t.z - z) <= 3).length + Math.random() * .5; if (s > bs) { bs = s; best = [x, z]; } }
      if (best && G.cmdX('block', hOf(k), best[0], best[1])) { used.blocks = (used.blocks || 0) + 1; return; }
    }
  }
  function kitAct() {                                                   // what only the special maps have
    const S = G.S;
    if (S.pick) { used.gifts.push(S.pick.opts[0]); G.cmdX('gift', G.heroes[S.pick.who] || G.heroes[0], S.pick.opts[0]); }
    if (S.waveActive && G.KIT.duoState() === 2 && (G.enemies.length >= 12 || G.enemies.some(e => e.def.boss))) { if (G.cmdX('duo', G.heroes[0])) used.duo++; }
    if (S.waveActive && !S.focus) { const e = G.enemies.find(o => o.alive && !o.hid && (o.def.heal || o.def.aura || o.def.boss) && o.d > 8); if (e && G.cmdX('focus', G.heroes[0], e.id)) used.focus++; }
  }
  while (G.S.mode === 'play' && t < 4000 && !(STOP && G.S.wave >= STOP && !G.S.waveActive)) {
    for (let i = 0; i < 10; i++) G.step(.05); t += .5; act(); if (KIT) kitAct(); if (G.map.blockade) blockAct();
    const S = G.S;
    if (!S.waveActive) { between += .5; if (between >= 6 || S.wave === 0) { G.startWave(); between = 0; if (S.wave === 3) { G.moveHero(G.heroes[0], ...at('N', .85)); if (COOP) { if (KIT && KIT.duo) { const p = at('N', .85); G.moveHero(G.heroes[1], p[0] - 1.2, p[1] + 1.2); } else G.moveHero(G.heroes[1], ...at('S', .85)); } } } }
    if (S.waveActive) for (const h of G.heroes) { if (h.cds[0] <= 0) { let b = null, bn = 3; for (const e of G.enemies) { const n = G.enemies.filter(o => Math.hypot(o.x - e.x, o.z - e.z) < 2).length; if (n > bn) { bn = n; b = e; } } if (b) G.useAbility(h, 0, b.x, b.z); } if (h.cds[1] <= 0 && G.enemies.some(e => Math.hypot(e.x - h.x, e.z - h.z) < 2.2)) G.useAbility(h, 1); else if (h.key === 'yorka' && h.cds[1] <= 0 && G.enemies.length > 8) G.useAbility(h, 1); }
    if (S.wave !== lastWave) { lastWave = S.wave; log.push(`w${S.wave} t${Math.round(t)} L${S.lives} g${S.gold} T${G.towers.length} hlv${G.heroes[0].lv}`); }
  }
  const S = G.S; if (!KEEP) document.querySelector('#end').classList.add('hidden');
  const out = { mode: S.mode, wave: S.wave, lives: S.lives, gold: S.gold, kills: S.kills, earned: S.earned, t: Math.round(t), hero: G.heroes.map(h => h.lv + '/' + h.kills + '/' + h.combos).join(' '), log: log.join(' | ') };
  if (used.blocks) out.blocks = used.blocks;
  if (KIT) { const by = {}; for (const tw of G.towers) { const k = tw.type + (tw.lv > 2 ? '+' + (tw.lv - 3) : ''), o = by[k] || (by[k] = { n: 0, k: 0 }); o.n++; o.k += tw.kills; } out.kit = { duo: used.duo, gifts: used.gifts.join(','), focus: used.focus, towers: Object.keys(by).map(k => k + '×' + by[k].n + ':' + by[k].k).join(' ') }; }
  return out;
})()
