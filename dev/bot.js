(() => {
  const HP = location.hash.slice(1).split(','), DIFFK = HP[0] || 'normal', SKILL = +(HP[1] || 1), COOP = HP[2] === 'coop', HK = HP[2] === 'yorka' ? 'yorka' : 'lucho';
  G.loadMap(HP[4] || 'valle'); G.newGame(DIFFK, COOP, HK); for (const id of ['#menu']) document.querySelector(id).classList.add('hidden'); document.querySelector('#hud').classList.remove('hidden'); document.querySelector('#coopHelp').classList.add('hidden');
  const Wd = G.world, P = Wd.paths, TW = G.TOWERS;
  const samp = k => { const out = [], p = P[k]; for (let d = 0; d < p.len; d += .5) { let i = 0; while (i < p.pts.length - 2 && d > p.cum[i + 1]) i++; const a = p.pts[i], b = p.pts[i + 1], t = (d - p.cum[i]) / (p.cum[i + 1] - p.cum[i]); out.push([a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t]); } return out; };
  const SN = samp('N'), SS = samp('S'), tail = k => { const a = samp(k); return a.slice(Math.floor(a.length * .55)); }, FN = tail('FN'), FS = tail('FS'); let built = 0;
  const cov = (x, z, pts, r) => pts.filter(p => Math.hypot(p[0] - x - .5, p[1] - z - .5) <= r).length;
  const cells = []; for (let z = 0; z < G.H; z++) for (let x = 0; x < G.W; x++) if (Wd.buildable(x, z)) cells.push({ x, z, n: cov(x, z, SN, 3), s: cov(x, z, SS, 3) });
  const spent = { N: 0, S: 0 };
  const hOf = lane => COOP ? G.heroes[lane === 'N' ? 0 : 1] : G.heroes[0];
  function bestCell(lane, type) { let b = null, bs = -1; for (const c of cells) { if (!Wd.buildable(c.x, c.z) || (COOP && G.half(c.x, c.z) !== lane)) continue; const air = type === 'archer' && G.S.wave >= 5 && built % 3 === 2; const s = type === 'mine' ? -(c.n + c.s) + 100 : air ? cov(c.x, c.z, lane === 'N' ? FN : FS, 3.2) + Math.random() : (lane === 'N' ? c.n + c.s * .3 : c.s + c.n * .3) + Math.random() * 2 * (2 - SKILL); if (s > bs) { bs = s; b = c; } } return b; }
  const plan = ['archer', 'archer', 'archer', 'archer', 'cannon', 'frost', 'up', 'mine', 'archer', 'tesla', 'mine', 'up', 'up', 'cannon', 'ballista', 'up', 'tesla', 'up', 'frost', 'up', 'ballista', 'up', 'tesla', 'up', 'archer', 'up', 'cannon', 'up', 'up', 'tesla', 'up', 'ballista', 'up', 'up'];
  let pi = 0; const log = [];
  function act() {
    const S = G.S; let guard = 0;
    while (guard++ < 4) {
      let a = plan[pi % plan.length]; if (pi >= plan.length && a === 'mine') a = 'up';
      if (a === 'mine' && G.towers.filter(t => t.type === 'mine').length >= 3) { pi++; continue; }
      if (a === 'up') { const c = G.towers.filter(t => t.lv < 2).sort((p, q) => (q.kills + 5) / G.upgradeCost(q) - (p.kills + 5) / G.upgradeCost(p))[0]; if (!c) { pi++; continue; } if (S.gold >= G.upgradeCost(c)) { G.upgrade(c); pi++; continue; } return; }
      if (S.gold < G.cost(a)) return;
      const lane = S.wave < 2 && !COOP ? 'N' : spent.N <= spent.S ? 'N' : 'S', c = bestCell(lane, a); if (!c) { pi++; continue; }
      if (G.buildTower(a, c.x, c.z, hOf(lane))) { built++; if (a !== 'mine') spent[lane] += TW[a].cost; pi++; } else return;
    }
  }
  let t = 0, lastWave = 0, between = 0;
  const at = (k, f) => { const p = P[k], d = p.len * f; let i = 0; while (i < p.pts.length - 2 && d > p.cum[i + 1]) i++; const a = p.pts[i], b = p.pts[i + 1], t = (d - p.cum[i]) / (p.cum[i + 1] - p.cum[i]); return [a.x + (b.x - a.x) * t + 1, a.z + (b.z - a.z) * t + 1]; };
  G.moveHero(G.heroes[0], ...at('N', .3)); if (COOP) G.moveHero(G.heroes[1], ...at('S', .3));
  while (G.S.mode === 'play' && t < 4000) {
    for (let i = 0; i < 10; i++) G.step(.05); t += .5; act();
    const S = G.S;
    if (!S.waveActive) { between += .5; if (between >= 6 || S.wave === 0) { G.startWave(); between = 0; if (S.wave === 3) { G.moveHero(G.heroes[0], ...at('N', .85)); if (COOP) G.moveHero(G.heroes[1], ...at('S', .85)); } } }
    if (S.waveActive) for (const h of G.heroes) { if (h.cds[0] <= 0) { let b = null, bn = 3; for (const e of G.enemies) { const n = G.enemies.filter(o => Math.hypot(o.x - e.x, o.z - e.z) < 2).length; if (n > bn) { bn = n; b = e; } } if (b) G.useAbility(h, 0, b.x, b.z); } if (h.cds[1] <= 0 && G.enemies.some(e => Math.hypot(e.x - h.x, e.z - h.z) < 2.2)) G.useAbility(h, 1); else if (h.key === 'yorka' && h.cds[1] <= 0 && G.enemies.length > 8) G.useAbility(h, 1); }
    if (S.wave !== lastWave) { lastWave = S.wave; log.push(`w${S.wave} t${Math.round(t)} L${S.lives} g${S.gold} T${G.towers.length} hlv${G.heroes[0].lv}`); }
  }
  const S = G.S; document.querySelector('#end').classList.add('hidden');
  return { mode: S.mode, wave: S.wave, lives: S.lives, gold: S.gold, kills: S.kills, earned: S.earned, t: Math.round(t), hero: G.heroes.map(h=>h.lv+'/'+h.kills+'/'+h.combos).join(' '), log: log.join(' | ') };
})()
