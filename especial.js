'use strict';
/* The special maps (La Guerra de Troya, Navidad, Hora de salida): a map with `kit` brings its own towers, its own
   powers for Lucho and Yorka, its own enemies and waves, gifts to choose between waves and a power for the two together.
   This file is the engine they share; each map lives in its own mapa-*.js and only describes things.

   K.addTower(key, def)   a tower. Its numbers are lists of five: levels 1, 2, 3 and the two specialities (a list of three
                          is completed with its last number). VOX.TOWER[key](lv) must exist, lv 1 to 5 (4 and 5: the specialities).
       name, cost, up: [cost of level 2, of level 3], br: [{ name, cost, desc }, { name, cost, desc }], desc,
       mech: 'shot' | 'lob' | 'pulse' | 'chain' | 'beam' | 'strike' | 'troop' | 'link' | 'bank' | 'warp'   (see K.mech below)
       dmg, rate (seconds between shots), range, air (it reaches what flies), strong (it aims at the one with most health)
       what its hits do, all optional:  slow + slowT, burn + burnT (damage a second), vuln + vulnT (extra damage taken),
         stun (chance, or 1) + stunT, knock (cells back) + knockP, ramp + rampMax (the same prey again: harder each time),
         crit + critX, bossX, airX, heldX (against what is slowed, stunned or frozen), exec (finishes off below this share
         of health; not bosses), splash + splashX, multi (how many it shoots at once), reveal
       proj (kind of shot, see G.projKind), spd, dk ('phys' | 'magic' | 'pierce'), snd, pcol
       tick(t, dt, C), fx(t, dt, C), onUp(t), onGone(t), rows(R, lv, v), place(cx, cz) → why not, or ''
   K.addEnemy(key, def)   an enemy, as in game.js, with the newer traits: shield (hits it stops), stealth (how near a hero
                          must be to see it), leap (it jumps blockades), trample (with `charge`: it runs them over),
                          guard (share of damage it takes unless something holds it), enrage: [share of health, speed ×],
                          jam: [radius, how much it slows the towers], cut: [radius, share of their range it takes], aura: { r, haste, heal }, phases: [[share, fn(e, C)]],
                          onHurt(e, amt, kind, src) → amt, onDie(e, C), onLeak(e, C) (it got to the goal; lives: 0, and it takes
                          none), onEnter(e, C) (it comes unannounced: its card shows when it does), pay(e, S) → gold it leaves
                          (instead of `gold`), ai(e, dt, C), siege (damage to blockades)
   K.addMap(key, def)     a map as in world.js plus
       kit: { towers: [the keys of its six to eight towers], heroes: { lucho: { ab: [..], … }, yorka: { … } }, duo: { name, desc, shout, kills, use(heroes, C, solo) },
              gifts: [{ id, name, desc, ico, mod: { 'dmg': .1, 'rate.<tower>': .2, cost: -.1, … }, now(C, h), flag, rare, max }],
              waves: [a list of [type, count, gap, delay, lane] for each wave], say: [a line for the banner of each wave], face: enemy on the menu card,
              wave(n, C) → [title, line] or nothing (as wave n starts, its list already in S.queue), done(n, C) (when it is over),
              news: { key: { name, desc, tag, make } } (cards for C.ui('news', key)), extra: [enemies that come without being in `waves`],
              fx: { name(...args) } effects run on both phones with C.fxk(name, …), step(dt, C), start(C) }
   An ability of a hero: { id, name, cd, aim (radius, if it is aimed), desc, icon (svg), use(h, x, z, C) → false if it could not be used }.
*/
(() => {
  const T = THREE, C = G.core, { TW, EN, ST, rnd, d2, unit } = C;
  const K = G.KIT = {}, M = K.mech = {};
  const kit = () => G.map && G.map.kit;
  const va = new T.Vector3(), vb = new T.Vector3();
  const DUO_R = K.DUO_R = 3.4;             // how close the two must stand for their power

  /* ---------- describing things ---------- */
  K.addTower = function (key, def) {
    for (const k in def) { const a = def[k]; if (k !== 'up' && Array.isArray(a) && typeof a[0] === 'number') while (a.length < 5) a.push(a[a.length - 1]); }
    if (def.buff) for (const k in def.buff) { const a = def.buff[k]; while (a.length < 5) a.push(a[a.length - 1]); }
    def.kit = true; def.key = key; if (!def.range) { const r = def.mech === 'troop' ? def.reach || 2.4 : 0; def.range = [r, r, r, r, r]; }
    const m = M[def.mech]; if (m) { if (m.snap && !def.snap) def.snap = m.snap; if (m.place && !def.place) def.place = (cx, cz) => m.place(def, cx, cz); }
    TW[key] = def; return def;
  };
  const fresh = key => { if (EN[key]) console.error('especial.js: el enemigo «' + key + '» ya existe'); };
  K.addEnemy = (key, def) => { fresh(key); return (EN[key] = Object.assign({ k: key, lives: 1, melee: 6, col: '#ffffff', kitE: 1 }, def)); };
  // Sounds of a map (ui.js, which keeps the sounds, loads after the maps): K.sfx({ name() { G.synth.tone(…) } }, { name: vibration })
  K.sfx = (o, vib) => { if (G.sfxAdd) G.sfxAdd(o, vib); else (G.sfxQ = G.sfxQ || []).push([o, vib]); };
  K.vary = (base, key, o) => { fresh(key); return (EN[key] = Object.assign({}, EN[base], { k: key, kitE: 1 }, o)); };
  K.addMap = function (key, def) { const k = def.kit; def.special = 1; k.giftBy = {}; for (const g of k.gifts || []) k.giftBy[g.id] = g; return G.addMap(key, def); };
  // A model kept for the whole session and copied each time (soldiers come and go all game long).
  const protos = {};
  K.model = function (key, make) {
    const p = protos[key] || (protos[key] = make()), g = p.clone(true), c = g.children; g.kind = p.kind; g.H = p.H; g.top = p.top; g.keepGeo = true;
    if (g.kind === 'walk') { g.body = c[0]; g.legL = c[1]; g.legR = c[2]; g.armL = c[3]; g.armR = c[4]; } else if (g.kind === 'quad') { g.body = c[0]; g.legs = c.slice(1, 5); } else g.body = c[0];
    return g;
  };

  /* ---------- the numbers of a tower, with what the gifts and the towers around add ---------- */
  const lv = K.lv = (t, k, d = 0) => { const a = t.def[k]; return a === undefined ? d : Array.isArray(a) ? a[t.lv] : a; };
  const mul = K.mul = (stat, t) => { const m = C.S.mod; return m ? (m[stat] || 1) * (m[stat + '.' + t.type] || 1) : 1; };
  const kb = (t, k) => t.kbT > 0 && t.kb[k] ? 1 + t.kb[k] : 1;
  K.dmg = t => lv(t, 'dmg') * mul('dmg', t) * kb(t, 'dmg');
  K.range = t => lv(t, 'range') * mul('range', t) * kb(t, 'range') * (1 - (t.cut || 0));
  K.speed = t => (t.buff > 0 ? 1.5 : 1) * (C.S.mk.fire || 1) * mul('rate', t) * kb(t, 'rate') * (1 - (t.jam || 0));
  K.flag = name => (C.S.mod && C.S.mod.f[name]) || 0;
  K.boost = function (t, a, sec) { const now = C.S.t, b = t.kb = t.kb || {}, u = t.kbE = t.kbE || {}; for (const k in b) if (!(u[k] > now)) delete b[k]; for (const k in a) if (a[k] && a[k] >= (b[k] || 0)) { b[k] = a[k]; u[k] = now + sec; } t.kbT = sec; };

  /* ---------- hits ---------- */
  function status(t, e) {
    let v;
    if ((v = lv(t, 'slow'))) ST.slow(e, Math.min(.9, v * mul('slow', t)), lv(t, 'slowT', 1.5));
    if ((v = lv(t, 'burn'))) ST.burn(e, v * mul('dmg', t), lv(t, 'burnT', 3), t);
    if ((v = lv(t, 'vuln'))) ST.vuln(e, v, lv(t, 'vulnT', 3));
    if ((v = lv(t, 'stun')) && Math.random() < v) ST.stun(e, lv(t, 'stunT', 1));
    if ((v = lv(t, 'knock')) && Math.random() < lv(t, 'knockP', 1)) ST.knock(e, v);
    if ((v = lv(t, 'reveal'))) ST.reveal(e, v);
  }
  // One hit of tower t on enemy e, with everything its level adds.
  const hit = K.hit = function (t, e, dmg, dk) {
    if (!e.alive) return;
    const ramp = lv(t, 'ramp'); if (ramp) { if (t.rid === e.id) t.rn = Math.min(lv(t, 'rampMax', 10), (t.rn || 0) + 1); else { t.rid = e.id; t.rn = 0; } dmg *= 1 + ramp * t.rn; }
    const crit = lv(t, 'crit'); if (crit && Math.random() < crit) { dmg *= lv(t, 'critX', 2.5); C.particleBurst(e.x, e.y + e.g.H * .7, e.z, '#ffe14a', 5, 2, .09); }
    if (e.def.boss) dmg *= lv(t, 'bossX', 1); if (e.fly) dmg *= lv(t, 'airX', 1);
    if (e.slowT > 0 || e.stun > 0 || e.frozen > 0 || e.rev > 0) dmg *= lv(t, 'heldX', 1);
    status(t, e);
    const ex = lv(t, 'exec'); if (ex && !e.def.boss && e.hp - dmg < e.max * ex && e.hp > dmg) { dmg = e.hp + 1; C.burst(e.x, e.y + e.g.H * .5, e.z, t.def.pcol || '#ffffff', 10, 2.4, .1); }
    C.hurt(e, dmg, dk || t.def.dk || 'phys', t);
  };
  // …and on everything around a spot.
  const blast = K.blast = function (t, x, z, r, dmg, skip, air) { const r2 = r * r; for (const e of G.enemies) if (e.alive && e !== skip && (!e.fly || air) && d2(e.x, e.z, x, z) <= r2) hit(t, e, dmg); };
  function land(t, e, dmg) { hit(t, e, dmg); const sp = lv(t, 'splash'); if (sp) blast(t, e.x, e.z, sp, dmg * lv(t, 'splashX', .5), e, t.def.air); }
  // The n enemies a tower would rather shoot, in its order of preference (the marked one first).
  const targets = K.targets = function (t, range, n) {
    if (n <= 1) { const e = C.pick(t, range); return e ? [e] : []; }
    const r2 = range * range, md = t.def.strong ? 1 : t.mode || 0, fo = C.S.focus, list = [];
    for (const e of G.enemies) { if (!e.alive || (e.hid && !(Array.isArray(t.def.sees) ? t.def.sees[t.lv] : t.def.sees)) || (e.fly && !t.def.air) || d2(e.x, e.z, t.x, t.z) > r2) continue; const pr = e.d - e.path.len + (e.fly ? 8 : 0); list.push([e.id === fo ? 1e9 : md === 1 ? e.hp : md === 2 ? -e.hp : md === 3 ? -pr : pr, e]); }
    list.sort((a, b) => b[0] - a[0]); return list.slice(0, n).map(a => a[1]);
  };
  function face(t, x, z, dt) { const g = t.g; if (!g.head || g.spin) return; let da = Math.atan2(x - t.x, z - t.z) - g.head.rotation.y; while (da > Math.PI) da -= 6.283; while (da < -Math.PI) da += 6.283; g.head.rotation.y += da * Math.min(1, dt * 12); }
  const byId = id => { for (const e of G.enemies) if (e.id === id) return e; return null; };
  const segD = K.segD = (px, pz, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz, u = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / L)) : 0; return Math.hypot(ax + dx * u - px, az + dz * u - pz); };

  /* ---------- the ways a tower can work ---------- */
  // shot: something thrown at one enemy (or at several at once)
  M.shot = {
    tick(t, dt) {
      const d = t.def, list = targets(t, K.range(t), lv(t, 'multi', 1)); if (!list.length) return;
      face(t, list[0].x, list[0].z, dt); if (t.cd > 0) return; t.cd = lv(t, 'rate');
      const dmg = K.dmg(t); for (const e of list) C.shoot(d.proj || 'arrow', t.x, t.g.top, t.z, e, dmg, d.dk || 'phys', { spd: d.spd || 14, src: t, col: d.pcol, onHit: (o, p) => land(t, o, p.dmg) });
      if (d.snd) C.sfx(d.snd);
    }
  };
  // lob: something that falls on a spot and hits all around; it may leave a pool behind (fire, hot punch, a wet floor)
  M.lob = {
    tick(t, dt) {
      const d = t.def, e = C.pick(t, K.range(t)); if (!e) return;
      face(t, e.x, e.z, dt); if (t.cd > 0) return; t.cd = lv(t, 'rate');
      const sp = e.rev > 0 || e.stun > 0 || e.frozen > 0 ? 0 : e.def.spd * (e.slowT > 0 ? 1 - e.slowF : 1) * .55;
      C.shoot(d.proj || 'ball', t.x, t.g.top, t.z, null, K.dmg(t), d.dk || 'phys', { ex: e.x + e.vx * sp, ey: .1, ez: e.z + e.vz * sp, T: d.T || .6, arc: d.arc || 1.4, src: t, land: p => boom(t, p.ex, p.ez, p.dmg) });
      if (d.snd) C.sfx(d.snd);
    }
  };
  function boom(t, x, z, dmg) {
    const d = t.def, r = lv(t, 'splash', 1.2); blast(t, x, z, r, dmg, null, d.air);
    C.burst(x, .2, z, d.pcol || '#ff9d2e', 12, 3, .13); C.flashFx(x, .3, z, r * 1.3, d.flash || 0xffb84a); C.ringFx(x, z, r, d.flash || 0xffd27a, .3); C.sfx(d.boomSnd || 'boom');
    const sec = lv(t, 'pool'); if (sec) K.pool(t, x, z, sec * mul('pool', t));
  }
  // A pool on the ground: whoever walks through it burns, slows down or both. Its look is a prop kind made with K.poolKind.
  K.pool = function (t, x, z, sec, kind) { const r = lv(t, 'poolR', lv(t, 'splash', 1.1)); return C.addProp(kind || lv(t, 'poolKind'), x, z, { life: sec, st: Math.round(r * 10), tw: t, pr: r, acc: 0, tick: poolTick }); };
  function poolTick(p, dt) {
    if ((p.acc += dt) < .25) return; p.acc = 0; const t = p.tw, r2 = p.pr * p.pr, dps = lv(t, 'poolDps') * mul('dmg', t), sl = lv(t, 'poolSlow'), vu = lv(t, 'poolVuln');
    for (const e of G.enemies) if (e.alive && !e.fly && d2(e.x, e.z, p.x, p.z) <= r2) { if (dps) ST.burn(e, dps, .6, t); if (sl) ST.slow(e, sl, .6); if (vu) ST.vuln(e, vu, .6); }
  }
  const disc = new T.CircleGeometry(1, 22);
  K.poolKind = function (kind, o) {
    const mat = new T.MeshBasicMaterial({ color: o.col, transparent: true, opacity: o.op || .5, depthWrite: false });
    G.PROPS[kind] = {
      make(p) { const g = new T.Group(), m = new T.Mesh(disc, mat); m.rotation.x = -Math.PI / 2; m.position.y = .07; m.renderOrder = 2; g.add(m); g.keepGeo = true; g.H = .2; g.r = (p.st || 10) / 10; g.disc = m; return g; },
      anim(p, dt) { const g = p.g, r = g.r; g.disc.scale.setScalar(r * (1 + Math.sin(p.t * 5) * .04) * Math.min(1, p.t * 6)); if (o.part && Math.random() < dt * (o.n || 8)) { const a = Math.random() * 6.283, q = Math.sqrt(Math.random()) * r; C.particle(p.x + Math.cos(a) * q, .1, p.z + Math.sin(a) * q, 0, o.up || 1.5, 0, Math.random() < .5 ? o.part : o.part2 || o.part, .09, .5, o.grav === undefined ? -1 : o.grav); } }
    };
  };
  // pulse: a wave all around it every so often; it can also make the towers near it work better, charm or heal
  M.pulse = {
    tick(t, dt) {
      const d = t.def, r = K.range(t), r2 = r * r;
      if (d.buff && (t.at = (t.at || 0) - dt) <= 0) { t.at = .5; const a = {}; for (const k in d.buff) a[k] = d.buff[k][t.lv]; for (const o of G.towers) if (o !== t && !o.def.income && !o.def.buff && d2(o.x, o.z, t.x, t.z) <= r2) K.boost(o, a, .8); }
      const heal = lv(t, 'heal'); if (heal) for (const h of G.heroes) if (h.ko <= 0 && h.hp < h.max && d2(h.x, h.z, t.x, t.z) <= r2) h.hp = Math.min(h.max, h.hp + heal * dt);
      if (t.cd > 0 || d.quiet) return;
      const list = []; for (const e of G.enemies) if (e.alive && !e.hid && (!e.fly || d.air) && d2(e.x, e.z, t.x, t.z) <= r2) list.push(e);
      if (!list.length) return; t.cd = lv(t, 'rate');
      const dmg = K.dmg(t); for (const e of list) hit(t, e, dmg, d.dk || 'magic'); if (d.onPulse) d.onPulse(t, r, C);
      let n = lv(t, 'charm'); if (n) { list.sort((a, b) => b.d - a.d); for (const e of list) { if (n <= 0) break; if (e.alive && e.rev <= 0 && !e.def.boss && (e.chN || 0) < 4 && ST.charm(e, lv(t, 'charmT', 2))) { e.chN = (e.chN || 0) + 1; n--; } } }
      C.ringFx(t.x, t.z, r, d.flash || 0x9fe3ff, .45, .1); if (d.snd) C.sfx(d.snd);
    }
  };
  // chain: a bolt that jumps from one enemy to the next
  M.chain = {
    tick(t, dt) {
      const d = t.def, e = C.pick(t, K.range(t)); if (!e) return;
      face(t, e.x, e.z, dt); if (t.cd > 0) return; t.cd = lv(t, 'rate');
      const list = [e], n = lv(t, 'chain', 3), j2 = Math.pow(lv(t, 'jump', 2.3), 2), fall = lv(t, 'fall', .75); let cur = e;
      for (let i = 1; i < n; i++) { let nb = null, nd = j2; for (const o of G.enemies) if (o.alive && !o.hid && !list.includes(o)) { const dd = d2(o.x, o.z, cur.x, cur.z); if (dd < nd) { nd = dd; nb = o; } } if (!nb) break; list.push(nb); cur = nb; }
      const dmg = K.dmg(t); va.set(t.x, t.g.top, t.z);
      list.forEach((o, i) => { vb.set(o.x, o.y + o.g.H * .5, o.z); C.lightning(va, vb); va.copy(vb); C.burst(o.x, o.y + o.g.H * .5, o.z, d.pcol || '#fff27a', 3, 1.5, .07); hit(t, o, dmg * Math.pow(fall, i), d.dk || 'magic'); });
      C.sfx(d.snd || 'zap');
    }
  };
  // beam: a ray held on one enemy; the longer it stays on it, the more it hurts
  const beamMats = {};
  M.beam = {
    tick(t, dt) {
      const d = t.def, range = K.range(t), fo = C.S.focus; let e = t.be;
      if (!e || !e.alive || e.hid || d2(e.x, e.z, t.x, t.z) > range * range || (fo && e.id !== fo)) { e = C.pick(t, range); if (e !== t.be) { t.be = e; t.bt = 0; } }
      if (!e) return; face(t, e.x, e.z, dt); t.bt += dt;
      const k = K.speed(t), dps = K.dmg(t) * (1 + Math.min(lv(t, 'rampMax', 2), lv(t, 'ramp') * t.bt));
      if (t.cd <= 0) { t.cd = .3; status(t, e); if (d.snd && Math.random() < .35) C.sfx(d.snd); }
      const ex = lv(t, 'exec'); if (ex && !e.def.boss && e.hp < e.max * ex) { C.burst(e.x, e.y + e.g.H * .5, e.z, d.pcol || '#ffffff', 14, 2.6, .1); C.hurt(e, e.hp + 1, 'pierce', t); return; }
      C.hurt(e, dps * dt * k * (e.def.boss ? lv(t, 'bossX', 1) : 1), d.dk || 'magic', t);
    },
    fx(t, dt) {
      const e = C.S.mirror ? (t.sx ? byId(t.sx) : null) : t.be;
      if (!e || e.alive === false || t.stun > 0) { if (t.bm) t.bm.visible = false; return; }
      const col = t.def.bcol || 0xff5a4a;
      if (!t.bm) t.bm = new T.Mesh(unit, beamMats[col] || (beamMats[col] = new T.MeshBasicMaterial({ color: col, transparent: true, opacity: .85, depthWrite: false })));
      if (t.bm.parent !== C.scene) C.scene.add(t.bm);
      va.set(t.x, t.g.top, t.z); vb.set(e.x, e.y + e.g.H * .55, e.z); const w = .07 + Math.sin(performance.now() * .03) * .02;
      t.bm.visible = true; t.bm.position.copy(va).lerp(vb, .5); t.bm.scale.set(w, w, va.distanceTo(vb)); t.bm.lookAt(vb);
      if (Math.random() < dt * 14) C.particle(vb.x + rnd(-.1, .1), vb.y, vb.z + rnd(-.1, .1), rnd(-1, 1), rnd(.5, 1.6), rnd(-1, 1), t.def.pcol || '#ffd0a0', .07, .3, 3);
    },
    gone(t) { if (t.bm) { C.scene.remove(t.bm); t.bm = null; } t.be = null; },
    snap: t => t.be && t.be.alive && !(t.stun > 0) ? t.be.id : 0
  };
  // strike: a bolt from the sky on the one it chooses, however far it is
  M.strike = {
    tick(t, dt) {
      const d = t.def; let e;
      if (lv(t, 'global')) { let bs = -1; const fo = C.S.focus; for (const o of G.enemies) if (o.alive && !o.hid) { const s = o.id === fo ? 1e12 : o.hp; if (s > bs) { bs = s; e = o; } } } else e = C.pick(t, K.range(t));
      if (!e) return; face(t, e.x, e.z, dt); if (t.cd > 0) return; t.cd = lv(t, 'rate');
      const y = e.y + e.g.H * .5; va.set(e.x + rnd(-.6, .6), 9, e.z + rnd(-.6, .6)); vb.set(e.x, y, e.z); C.lightning(va, vb); va.set(t.x, t.g.top, t.z); C.flashFx(t.x, t.g.top, t.z, .5, d.flash || 0xfff27a, .2);
      C.flashFx(e.x, y, e.z, 1.2, d.flash || 0xfff27a, .22); C.burst(e.x, y, e.z, d.pcol || '#fff27a', 9, 2.6, .09);
      const dmg = K.dmg(t), sp = lv(t, 'splash'), x = e.x, z = e.z; hit(t, e, dmg, d.dk || 'magic'); if (sp) { blast(t, x, z, sp, dmg * lv(t, 'splashX', .5), e, true); C.ringFx(x, z, sp, d.flash || 0xfff27a, .3); }
      C.sfx(d.snd || 'zap');
    }
  };
  // warp: it sends the one in front back the way it came
  M.warp = {
    tick(t, dt) {
      const d = t.def, list = targets(t, K.range(t), lv(t, 'multi', 1)); if (!list.length) return;
      face(t, list[0].x, list[0].z, dt); if (t.cd > 0) return; t.cd = lv(t, 'rate');
      const dmg = K.dmg(t), back = lv(t, 'back', 2);
      for (const e of list) {
        C.flashFx(e.x, e.y + .5, e.z, .9, d.flash || 0x7ad0ff, .25);
        if (e.def.boss) ST.stun(e, lv(t, 'bossStun', 2.5)); else { e.d = Math.max(0, e.d - back * (e.def.big ? .6 : 1)); e.seg = 0; C.place(e, 0); e.hit = .2; }
        hit(t, e, dmg, d.dk || 'magic'); if (e.alive) C.burst(e.x, e.y + .5, e.z, d.pcol || '#7ad0ff', 8, 2.2, .09);
      }
      C.sfx(d.snd || 'zap');
    }
  };
  // troop: a barracks. Its soldiers stand on the road nearest to it, hold the enemies back and fight; a fallen one comes back after a while.
  function rally(def, x, z) {
    const reach = def.reach || 2.4, at = C.roadAt(x, z, reach); let best = null, bd = 99;
    for (const k in at) { const p = C.roadPt(k, at[k]), dd = Math.hypot(p.x - x, p.z - z); if (dd < bd && at[k] > 1.5 && at[k] < G.world.paths[k].len - 1.2) { bd = dd; best = { lane: k, d: at[k] }; } }
    return best;
  }
  function solTick(p, dt) {
    const t = p.tw; p.calm += dt; if (p.calm > 3 && p.hp < p.max) p.hp = Math.min(p.max, p.hp + p.max * .1 * dt);
    if ((p.cd -= dt * (t.stun > 0 ? 0 : K.speed(t))) > 0) return;
    let best = null, bd = Math.pow(t.def.swing || 1.15, 2); for (const e of G.enemies) { if (!e.alive || e.hid || (e.fly && !t.def.air)) continue; const dd = d2(e.x, e.z, p.x, p.z); if (dd < bd) { bd = dd; best = e; } }
    if (!best) { p.cd = .15; return; }
    p.cd = lv(t, 'atk', .9); p.st = (p.st + 1) % 1000; p.a = Math.atan2(best.x - p.x, best.z - p.z); p.g.rotation.y = p.a;
    const dmg = K.dmg(t), cl = lv(t, 'cleave'), x = best.x, z = best.z; hit(t, best, dmg); if (cl) blast(t, x, z, cl, dmg * .5, best, false);
  }
  function solHit(p, n, e) { p.calm = 0; const t = p.tw, th = lv(t, 'thorns'); if (th && e && e.alive) C.hurt(e, th * mul('dmg', t), 'phys', t); }
  function soldier(t, slot) {
    const rp = t.rp, n = lv(t, 'n', 2) + K.flag('troop'), row = Math.floor(slot / 2), side = n === 1 ? 0 : slot % 2 ? .23 : -.23, c = C.roadPt(rp.lane, rp.d - row * .55), x = c.x - c.dz * side, z = c.z + c.dx * side;
    const hp = Math.round(lv(t, 'hp') * (1 + C.S.wave * .06) * mul('hp', t)), kind = Array.isArray(t.def.troop) ? t.def.troop[t.lv] : t.def.troop;
    C.particleBurst(x, .3, z, '#ffffff', 6, 1.6, .08);
    return C.addProp(kind, x, z, { hp, max: hp, a: Math.atan2(-c.dx, -c.dz), tw: t, slot, cd: .5, calm: 9, tick: solTick, onHit: solHit });
  }
  M.troop = {
    place(def, cx, cz) { return rally(def, cx + .5, cz + .5) ? '' : 'Muy lejos del camino: ' + (def.who || 'sus soldados') + ' no llegarían.'; },
    tick(t, dt) {
      if (!t.sol) { t.sol = []; t.rp = rally(t.def, t.x, t.z); t.fresh = 1; t.ft = .2; }
      if (!t.rp) return;
      const n = lv(t, 'n', 2) + K.flag('troop'); if (t.sol.some(p => p.dead)) t.sol = t.sol.filter(p => !p.dead);
      if (t.sol.length >= n) { t.cd = lv(t, 'rate'); t.fresh = 0; return; }
      if (t.fresh) { if ((t.ft -= dt) > 0) return; t.ft = .35; } else if (t.cd > 0) return; else t.cd = lv(t, 'rate');
      const used = t.sol.map(p => p.slot); let slot = 0; while (used.includes(slot)) slot++;
      t.sol.push(soldier(t, slot));
    },
    up(t) { if (t.sol) { for (const p of t.sol) C.delProp(p, true); t.sol = []; t.fresh = 1; t.ft = .2; } },
    gone(t) { if (t.sol) for (const p of t.sol) C.delProp(p, true); t.sol = null; }
  };
  // The look of a soldier: K.troopKind(kind, () => model). It swings its arm when it hits.
  K.troopKind = function (kind, make, o = {}) {
    G.PROPS[kind] = {
      base: { block: true, r: o.r || .3, bw: .5, col: o.col || '#c9b48a', eng: o.eng || 3 },
      make() { return K.model('q_' + kind, make); },
      anim(p, dt) {
        const g = p.g; if (p.st !== p.ost) { if (p.ost !== undefined) p.sw = 1; p.ost = p.st; } if (p.sw > 0) p.sw = Math.max(0, p.sw - dt * 4.5);
        const k = Math.sin((p.sw || 0) * Math.PI); g.scale.setScalar((1 + Math.max(0, p.hit) * 1.2) * Math.min(1, .3 + p.t * 3));
        if (g.armR) { g.armR.rotation.x = -k * 1.9; g.body.rotation.x = k * .18; g.position.y = Math.abs(Math.sin(p.t * 2 + p.id)) * .02; } else g.position.y = k * .15;
      }
    };
  };
  // link: posts that tie a wire to the posts near them; what crosses a wire gets hurt (and whatever else its level says)
  M.link = {
    tick(t, dt) {
      if (t.nl || t.cd > 0) return;                                     // a post on its own only gives a weak spark
      const e = C.pick(t, lv(t, 'range') * .45); if (!e) return; t.cd = 1;
      va.set(t.x, t.g.top, t.z); vb.set(e.x, e.y + e.g.H * .5, e.z); C.lightning(va, vb); hit(t, e, K.dmg(t) * .5, 'magic');
    }
  };
  K.links = []; let linkSig = '', wt = 0;
  function relink() {
    let sig = (C.S.gifts || []).length + '|'; const posts = []; for (const t of G.towers) if (t.def.mech === 'link') { posts.push(t); sig += t.cx + ',' + t.cz + ',' + t.lv + ';'; }
    if (sig === linkSig) return; linkSig = sig;
    for (const w of K.links) C.scene.remove(w.g); K.links = []; for (const t of posts) t.nl = 0;
    const pairs = [];
    for (let i = 0; i < posts.length; i++) for (let j = i + 1; j < posts.length; j++) { const a = posts[i], b = posts[j]; if (a.type !== b.type) continue; const d = Math.hypot(a.x - b.x, a.z - b.z); if (d <= Math.min(K.range(a), K.range(b)) + .01) pairs.push([d, a, b]); }
    pairs.sort((p, q) => p[0] - q[0] || p[1].cx - q[1].cx || p[1].cz - q[1].cz || p[2].cx - q[2].cx || p[2].cz - q[2].cz);
    for (const [d, a, b] of pairs) { if (a.nl >= lv(a, 'links', 2) || b.nl >= lv(b, 'links', 2)) continue; a.nl++; b.nl++; K.links.push(wire(a, b, d)); }
  }
  const wireMat = new T.MeshBasicMaterial({ color: 0x2a3a2a }), bulbMats = {};
  function wire(a, b, d) {
    const g = new T.Group(), ya = a.g.top - .08, yb = b.g.top - .08, m = new T.Mesh(unit, wireMat), cols = a.def.bulbs || ['#ff4d4d', '#ffd23d', '#4dd06a', '#4da3ff'], bulbs = [];
    va.set(a.x, ya, a.z); vb.set(b.x, yb, b.z); m.position.copy(va).lerp(vb, .5); m.scale.set(.035, .035, va.distanceTo(vb)); m.lookAt(vb); g.add(m);
    const n = Math.max(2, Math.round(d / .42));
    for (let i = 1; i < n; i++) { const k = i / n, c = cols[i % cols.length], q = new T.Mesh(unit, bulbMats[c] || (bulbMats[c] = new T.MeshBasicMaterial({ color: c }))); q.position.set(a.x + (b.x - a.x) * k, ya + (yb - ya) * k - Math.sin(k * Math.PI) * .16, a.z + (b.z - a.z) * k); q.scale.setScalar(.09); g.add(q); bulbs.push(q); }
    C.scene.add(g); return { a, b, g, bulbs, hot: 0 };
  }
  function wires(dt) {                                                    // on the phone that runs the game
    if ((wt += dt) < .25 || !K.links.length) return; const step = wt; wt = 0;
    for (const w of K.links) {
      const a = w.a, b = w.b; if (a.stun > 0 || b.stun > 0) continue;
      const src = a.lv >= b.lv ? a : b, dps = (K.dmg(a) + K.dmg(b)) / 2 * (K.speed(a) + K.speed(b)) / 2, wd = lv(src, 'width', .6); let any = false;
      for (const e of G.enemies) if (e.alive && (!e.fly || src.def.air) && segD(e.x, e.z, a.x, a.z, b.x, b.z) <= wd) { hit(src, e, dps * step, 'magic'); any = true; if (Math.random() < .5) C.particle(e.x, e.y + e.g.H * .6, e.z, rnd(-1, 1), 1.5, rnd(-1, 1), '#fff7b0', .07, .3, 3); }
      w.hot = any ? .3 : Math.max(0, w.hot - step);
    }
  }
  // bank: gold at the end of every wave, interest on what is saved, gold for what dies near it
  M.bank = {};
  K.income = function (t) { if (t.def.pay) return Math.round(t.def.pay(t, C) * mul('income', t)); const s = C.S, int = lv(t, 'interest'); return Math.round(lv(t, 'income') * mul('income', t)) + (int ? Math.min(lv(t, 'cap', 60), Math.floor(s.gold * int)) : 0); };

  K.tower = function (t, dt) {
    const d = t.def, m = M[d.mech], g = t.g;
    t.cd -= dt * K.speed(t); if (t.kbT > 0) t.kbT -= dt;
    if (g.spin && g.head) g.head.rotation.y += dt * 1.6;
    if (m && m.tick) m.tick(t, dt);
    if (d.tick) d.tick(t, dt, C);
  };
  const fxT = K.towerFx = function (t, dt) { const d = t.def, m = M[d.mech]; if (m && m.fx) m.fx(t, dt); if (d.fx) d.fx(t, dt, C); };
  K.up = function (t) { const m = M[t.def.mech]; if (m && m.up) m.up(t); if (t.def.onUp) t.def.onUp(t, C); };
  K.gone = function (t, all) { const m = M[t.def.mech]; if (m && m.gone) m.gone(t); if (t.def.onGone) t.def.onGone(t, all); };

  /* ---------- what the panel of a tower says about a level ---------- */
  const pct = v => Math.round(v * 100) + '%', n1 = v => Math.round(v * 10) / 10;
  K.rows = function (def, l) {
    const v = (k, d = 0) => { const a = def[k]; return a === undefined ? d : Array.isArray(a) ? a[l] : a; }, m = def.mech, R = [], D = v('dmg');
    if (m === 'troop') R.push([def.unit || 'Soldados', v('n', 2)], ['Vida de cada uno', Math.round(v('hp'))], ['Golpe', n1(D)], ['Vuelven en', n1(v('rate')) + ' s']);
    else if (m === 'bank') { if (def.pays) R.push(['Oro por oleada', v('pays')]); else if (v('income')) R.push(['Oro por oleada', '+' + v('income')]); if (v('interest')) R.push(['Interés', pct(v('interest')) + ' (máx. ' + v('cap', 60) + ')']); if (v('kill')) R.push(['Por cada baja cerca', '+' + v('kill')]); }
    else if (m === 'beam') { R.push(['Daño por segundo', n1(D)]); if (v('ramp')) R.push(['Sube hasta', '×' + n1(1 + v('rampMax', 2))]); }
    else if (m === 'link') R.push(['Cable: daño por segundo', n1(D)], ['Se une a otro a', n1(v('range')) + ' casillas'], ['Cables', v('links', 2)]);
    else { if (D) R.push(['Daño', n1(D)]); if (v('rate') && !def.quiet) R.push(['Cada', n1(v('rate')) + ' s']); }
    if (m !== 'link' && m !== 'bank' && m !== 'troop' && v('range')) R.push(['Alcance', v('global') ? 'Todo el mapa' : n1(v('range'))]);
    if (v('multi', 1) > 1) R.push(['Blancos a la vez', v('multi')]);
    if (m === 'chain') R.push(['Salta a', v('chain', 3)]);
    if (v('splash')) R.push(['Área', n1(v('splash'))]);
    if (v('slow')) R.push(['Frena', pct(v('slow'))]);
    if (v('burn')) R.push(['Quema', n1(v('burn')) + ' por s']);
    if (v('vuln')) R.push(['Debilita', '+' + pct(v('vuln'))]);
    if (v('stun')) R.push(['Aturde', v('stun') >= 1 ? n1(v('stunT', 1)) + ' s' : pct(v('stun'))]);
    if (v('charm')) R.push(['Encanta a', v('charm')]);
    if (m === 'warp') R.push(['Regresa', n1(v('back', 2)) + ' casillas']);
    if (v('exec')) R.push(['Remata bajo', pct(v('exec'))]);
    if (v('crit')) R.push(['Crítico', pct(v('crit'))]);
    if (v('ramp') && m !== 'beam') R.push(['Misma presa', '+' + pct(v('ramp')) + ' por golpe']);
    if (v('pool')) R.push([def.poolName || 'Charco', n1(v('pool')) + ' s']);
    if (v('thorns')) R.push(['Devuelve', n1(v('thorns'))]);
    if (v('heal')) R.push(['Cura a los héroes', n1(v('heal')) + ' por s']);
    if (def.buff) for (const [k, name] of [['rate', 'Torres cerca: cadencia'], ['dmg', 'Torres cerca: daño'], ['range', 'Torres cerca: alcance']]) { const a = def.buff[k]; if (a && a[l]) R.push([name, '+' + pct(a[l])]); }
    if (def.rows) def.rows(R, l, v);
    return R;
  };

  /* ---------- gifts: one of three, every few waves ---------- */
  K.applyGifts = function () {
    const s = C.S, m = s.mod = { cost: 1, bounty: 1, hero: 1, cd: 1, dmg: 1, rate: 1, range: 1, income: 1, hp: 1, duo: 1, f: {} }, k = kit(); if (!k) return;
    for (const id of s.gifts || []) { const g = k.giftBy[id]; if (!g) continue; for (const key in g.mod || {}) m[key] = (m[key] || 1) + g.mod[key]; if (g.flag) m.f[g.flag] = (m.f[g.flag] || 0) + 1; }
    m.cost = Math.max(.5, m.cost); m.cd = Math.max(.4, m.cd);
  };
  K.offer = function (rare) {
    const s = C.S, k = kit(), have = id => s.gifts.filter(x => x === id).length, ok = g => have(g.id) < (g.max || 1) && (!g.need || g.need(C));
    let pool = k.gifts.filter(g => !!g.rare === !!rare && ok(g)); if (pool.length < 3) pool = pool.concat(k.gifts.filter(g => !!g.rare !== !!rare && ok(g)));
    const out = []; while (out.length < 3 && pool.length) out.push(pool.splice((Math.random() * pool.length) | 0, 1)[0].id);
    return out;
  };
  K.afterWave = function (w) {
    const s = C.S, k = kit(); if (!k.gifts || !k.gifts.length || s.mode !== 'play') return;
    const boss = w % 5 === 0; if (!(boss || (w % 3 === 0 && w <= G.fullWaves(G.map)))) return;
    const opts = K.offer(boss); if (!opts.length) return;
    s.pick = { who: s.coop ? 1 - s.gifts.length % 2 : 0, opts, rare: boss }; C.sfx('level');
  };
  K.take = function (h, id) {
    const s = C.S, p = s.pick, k = kit(); if (!p || !p.opts.includes(id)) return false;
    const g = k.giftBy[id]; s.gifts.push(id); s.pick = null; K.applyGifts(); if (g.now) g.now(C, h);
    C.ui('toast', (h ? h.name + ' eligió: ' : 'Regalo: ') + g.name, 'good'); C.sfx('upgrade'); if (h) { C.burst(h.x, 1.2, h.z, '#ffc83d', 18, 3, .1); C.ringFx(h.x, h.z, 1.6, 0xffc83d, .6); }
    return true;
  };

  /* ---------- the power of the two ---------- */
  // 0: still charging, 1: charged but they stand apart (or the one playing alone is down), 2: ready
  K.duoState = function () {
    const s = C.S, k = kit(); if (!k || !k.duo || (s.duo || 0) < 100) return 0;
    const [a, b] = G.heroes; if (!s.coop) return a && a.ko <= 0 ? 2 : 1;
    return a.ko <= 0 && b.ko <= 0 && d2(a.x, a.z, b.x, b.z) <= DUO_R * DUO_R ? 2 : 1;
  };
  K.duo = function (h) {
    const s = C.S, du = kit().duo, st = K.duoState();
    if (st !== 2) { if (st === 1) C.ui('toast', s.coop ? 'Tienen que estar juntos para usarlo: acérquense.' : 'Levántate primero.', 'bad'); return false; }
    s.duo = 0; for (const o of G.heroes) C.stat(o.idx, 'duo'); du.use(G.heroes, C, !s.coop);
    C.ui('banner', du.name, du.shout || ''); G.cam.shake = Math.max(G.cam.shake, .35); return true;
  };
  const charge = n => { const s = C.S, du = kit().duo; if (du && s.mode === 'play') s.duo = Math.min(100, (s.duo || 0) + n * 100 / (du.kills || 70) * (s.coop ? 1 : .85) * (s.mod ? s.mod.duo : 1)); };
  K.onKill = function (e) {
    charge(e.def.boss ? 12 : e.def.big ? 2.5 : 1);
    for (const t of G.towers) if (t.def.mech === 'bank') { const g = lv(t, 'kill'); if (g && d2(t.x, t.z, e.x, e.z) <= Math.pow(lv(t, 'range'), 2)) { C.S.gold += g; C.S.earned += g; t.earned += g; } }
    const k = kit(); if (k.onKill) k.onKill(e, C);
  };
  // a combo charges it too, but not each one: with both heroes on the same enemy there are three a second, and it filled up in 22 s
  let cbT = 0; K.onCombo = () => { const t = C.S.t; if (t >= cbT && t - cbT < 1.4) return; cbT = t; charge(2); };

  /* ---------- waves after the last one: its last ten again, each time with more ---------- */
  K.endless = function (k, n) {
    if (k.endless) return k.endless(n);
    const base = k.waves, f = 1 + (n - base.length) * .1, w = base[base.length - 10 + (n - base.length - 1) % 10];
    return w.map(([t, c, gap, delay, lane]) => [t, EN[t].boss ? c : Math.ceil(c * f), gap / Math.min(2, f), delay, lane]);
  };

  /* ---------- every frame ---------- */
  let tq = 0, ret = null;
  function slowTick() {
    let jam = false, aura = false; for (const e of G.enemies) { if (e.def.jam || e.def.cut) jam = true; if (e.def.aura) aura = true; }
    for (const t of G.towers) { t.jam = 0; t.cut = 0; }
    if (jam) for (const e of G.enemies) { const c = e.def.cut; if (!c || !e.alive || e.stun > 0 || e.frozen > 0) continue; for (const t of G.towers) if (!t.def.income && d2(t.x, t.z, e.x, e.z) <= c[0] * c[0]) t.cut = Math.max(t.cut, c[1]); }
    if (jam) for (const e of G.enemies) { const j = e.def.jam; if (!j || !e.alive || e.stun > 0 || e.frozen > 0 || e.rev > 0) continue; for (const t of G.towers) if (!t.def.income && d2(t.x, t.z, e.x, e.z) <= j[0] * j[0]) t.jam = Math.max(t.jam, j[1]); }
    if (aura) for (const e of G.enemies) {
      const a = e.def.aura; if (!a || !e.alive || e.stun > 0 || e.frozen > 0 || e.rev > 0) continue;
      for (const o of G.enemies) if (o !== e && o.alive && !o.def.aura && d2(o.x, o.z, e.x, e.z) <= a.r * a.r) { if (a.haste) ST.haste(o, a.haste, .6); if (a.heal && o.hp < o.max) o.hp = Math.min(o.max, o.hp + o.max * a.heal * .3); }
    }
  }
  K.step = function (dt) {                                               // on the phone that runs the game
    const k = kit();
    if ((tq -= dt) <= 0) { tq = .3; slowTick(); }
    wires(dt);
    for (const t of G.towers) if (t.def.kit) fxT(t, dt);
    if (k.step) k.step(dt, C);
    K.frame(dt);
  };
  K.frame = function (dt) {                                              // on both
    const s = C.S, id = s.focus, e = id ? byId(id) : null;
    // the mark on the enemy the players chose
    if (!e || e.alive === false) { if (ret) ret.visible = false; }
    else {
      if (!ret) { const mat = new T.MeshBasicMaterial({ color: 0xff3b3b, side: T.DoubleSide, depthTest: false, transparent: true, opacity: .95 }); ret = new T.Group(); ret.ring = new T.Mesh(new T.RingGeometry(.44, .56, 4), mat); ret.ring.rotation.x = -Math.PI / 2; ret.ring.position.y = .1; ret.ring.renderOrder = 30; ret.arrow = new T.Mesh(unit, mat); ret.arrow.scale.set(.16, .24, .16); ret.arrow.renderOrder = 30; ret.add(ret.ring, ret.arrow); }
      if (ret.parent !== C.scene) C.scene.add(ret);
      const big = e.def.boss ? 2.2 : e.def.big ? 1.5 : 1; ret.visible = true; ret.position.set(e.x, 0, e.z); ret.ring.rotation.z += dt * 2.4; ret.ring.scale.setScalar(big * (1 + Math.sin(performance.now() * .008) * .08));
      ret.arrow.position.y = (e.y || 0) + e.g.H * (e.sc && e.def.grow ? e.sc : 1) + .6 + Math.sin(performance.now() * .008) * .08; ret.arrow.rotation.y += dt * 3;
    }
    relink();
    const now = performance.now() * .004; for (const w of K.links) for (let i = 0; i < w.bulbs.length; i++) w.bulbs[i].scale.setScalar(.085 + (Math.sin(now + i * 1.7) > .2 ? .03 : 0) + (w.hot > 0 ? .03 : 0));
    // enemies that get in the way of the towers show it
    for (const o of G.enemies) { const j = o.def.jam || o.def.cut; if (j && o.alive !== false && Math.random() < dt * 5) { const a = Math.random() * 6.283; C.particle(o.x + Math.cos(a) * j[0] * .8, .3 + Math.random(), o.z + Math.sin(a) * j[0] * .8, 0, .5, 0, o.def.jamCol || '#b9bdc8', .08, .7, 0); } }
    // the two of them, charged and close: sparks between them
    if (s.duo >= 100 && s.mode === 'play') {
      const st = K.duoState(), col = (kit().duo.col) || '#ff8fc4';
      for (const h of G.heroes) if (h.ko <= 0 && Math.random() < dt * (st === 2 ? 9 : 3)) C.particle(h.x + rnd(-.3, .3), .3 + Math.random() * 1.2, h.z + rnd(-.3, .3), 0, 1.2, 0, col, .09, .6, -1);
      if (st === 2 && s.coop && Math.random() < dt * 14) { const [a, b] = G.heroes, k2 = Math.random(); C.particle(a.x + (b.x - a.x) * k2, 1 + Math.sin(k2 * Math.PI) * .5, a.z + (b.z - a.z) * k2, 0, .4, 0, col, .1, .5, 0); }
    }
    const k = kit(); if (k && k.frame) k.frame(dt, C);
  };
  K.newGame = function () { const s = C.S, k = kit(); s.gifts = s.gifts || []; s.duo = s.duo || 0; K.applyGifts(); if (k.start && !s.mirror) k.start(C); };
  K.loaded = function () { K.applyGifts(); };
  K.clear = function () { for (const w of K.links) C.scene.remove(w.g); K.links = []; linkSig = ''; wt = 0; if (ret) ret.visible = false; };

  /* ---------- for the powers of the heroes ---------- */
  K.inR = function (x, z, r, fn, ground) { const r2 = r * r; for (const e of G.enemies.slice()) if (e.alive && (!ground || !e.fly) && d2(e.x, e.z, x, z) <= r2) fn(e); };
  K.inLine = function (ax, az, bx, bz, w, fn) { for (const e of G.enemies.slice()) if (e.alive && segD(e.x, e.z, ax, az, bx, bz) <= w) fn(e); };
  K.heal = function (f) { for (const o of G.heroes) if (o.ko <= 0) { o.hp = Math.min(o.max, o.hp + o.max * f); C.burst(o.x, 1, o.z, '#ff8fc4', 12, 2, .09, -1); } };
  // towers near a spot work half as fast again for a while, and whatever had stopped them lets go
  K.cheer = function (x, z, r, sec) { let n = 0; for (const t of G.towers) if (!t.def.income && d2(t.x, t.z, x, z) <= r * r) { t.buff = Math.max(t.buff, sec); t.stun = 0; t.meet = 0; if (t.stars) t.stars.visible = false; C.meetFx(t, false); n++; } return n; };
  K.gold = function (n, x, z) { const s = C.S; s.gold += n; s.earned += n; if (x !== undefined) C.ui('float', '+' + n, x, 1.4, z, 'gold'); };
})();
