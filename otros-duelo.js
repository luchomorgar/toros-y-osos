/* Duelo de castillos (Beta). Two castles made of blocks, seen from the side, and a catapult in front of each.
   Both shoot at the same time: drag back anywhere on the screen like a sling and let go. Blocks that lose their
   support fall and break what is underneath. Whoever breaks the other crown wins the round; first to two rounds.
   Modes: against the machine, one against one on two phones, and the two together against a big fortress.
   Everything lives in this file: the field (G.addMap), the styles, the sounds and the rules. The phone that
   started the game decides every hit; the other one draws what it is told and sends its shots as commands. */
(function () {
  'use strict';
  const T = THREE, A = G.arc, kit = G.ui.kit, clamp = A.clamp, rnd = A.rnd, hyp = A.hyp;
  const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
  const pick = a => a[(Math.random() * a.length) | 0], gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / .5;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---------- the field and its numbers ---------- */
  const FW = 50, FH = 13, PZ = 6.5, GY = 1, GW = 11, MAXR = 12, NC = GW * MAXR, BD = 2.6, GRAV = 20, VMIN = 9, VMAX = 27;
  const LAUNCH_Y = GY + 3, ROUND_T = 150, SHA = 6.9, TEAMC = ['#4f8dff', '#ff5fa2'], TEAML = ['#8fc0ff', '#ff9fca'], FORT = '#b04aff';
  const cellX = (s, c) => s ? FW - 3.5 - c : 3.5 + c, cellY = r => GY + .5 + r, colAt = (s, x) => Math.floor(s ? FW - 3 - x : x - 3), rowAt = y => Math.floor(y - GY);
  const groundY = x => { const c = Math.floor(x); return c < 0 || c >= FW ? -9 : c >= 23 && c <= 26 ? -.16 : c === 22 || c === 27 ? 0 : c === 21 || c === 28 ? .5 : GY; };
  // what the blocks are made of: 1 wood, 2 stone, 3 iron; 4 is the crown
  const CROWN = 4, MATS = [null,
    { hp: 2, gold: 3, dust: '#b98a55', snd: 'dc_wood', fall: 1, deb: [0xb07a45, 0x8f6233, 0xc99a63] },
    { hp: 4, gold: 5, dust: '#b3b8c6', snd: 'dc_stone', fall: 1, deb: [0xa4a8b6, 0x8a8e9c, 0xc3c7d2] },
    { hp: 8, gold: 8, dust: '#8d97a8', snd: 'dc_iron', fall: 2, deb: [0x5b6474, 0x464e5c, 0x7c8798] },
    { hp: 6, gold: 0, dust: '#ffd766', snd: 'dc_crown', fall: 0, deb: [0xffc83d, 0xffe27a, 0xe09a1a] }];
  // what the catapults throw. wf: how much the wind pushes it; cd: its own wait; sp: it comes from prizes and cards
  const AMMO = {
    roca: { name: 'Roca', r: .36, dmg: 2, wf: .35 },
    bomba: { name: 'Bomba', r: .4, dmg: 4, wf: .5, rad: 1.9, cd: 9 },
    triple: { name: 'Triple', r: .26, dmg: 1, wf: .45, cd: 7 },
    fuego: { name: 'Fuego', r: .36, dmg: 1, wf: .7, sp: 1, tip: 'quema la madera' },
    hielo: { name: 'Hielo', r: .36, dmg: 1, wf: .7, sp: 1, tip: 'congela la catapulta rival' },
    taladro: { name: 'Taladro', r: .3, dmg: 0, wf: .2, sp: 1, tip: 'atraviesa varios bloques' },
    vaca: { name: 'Vaca', r: .52, dmg: 4, wf: .15, sp: 1, tip: 'pesa mucho y rebota' },
    paras: { name: 'Paracas', r: .4, dmg: 1, wf: .5, sp: 1, tip: 'tres zapadores bajan a picar bloques' },
    moneda: { name: 'Moneda', r: .3, dmg: 2, wf: 0 },
    meteoro: { name: 'Meteoro', r: .5, dmg: 3, wf: 0 }
  };
  const SPECIALS = ['fuego', 'hielo', 'taladro', 'vaca', 'paras'];
  const COST = { rep: 50, esc: 60 }, RELOAD = 1.7, POWER_CD = 40;
  // cards: one of three between rounds, kept for the whole duel. max: how many times it can be taken
  const CARDS = {
    roca: { name: 'Roca maciza', d: 'Tus rocas pegan +1 a los bloques', max: 2 },
    rec: { name: 'Recarga veloz', d: 'Recargas 15 % más rápido', max: 3 },
    pol: { name: 'Pólvora extra', d: 'Bombas más grandes y más seguidas', max: 2 },
    cat: { name: 'Catalejo', d: 'La guía de puntería llega mucho más lejos', max: 2 },
    mur: { name: 'Muros reforzados', d: 'Tu piedra y tu hierro aguantan +1', max: 2 },
    alb: { name: 'Albañiles', d: 'Reparar levanta 2 bloques más y cuesta menos', max: 2 },
    cor: { name: 'Corona blindada', d: 'Tu corona aguanta una roca más', max: 2 },
    tes: { name: 'Tesorero', d: 'Ganas 40 % más oro', max: 2 },
    ars: { name: 'Arsenal', d: 'Empiezas cada ronda con 2 municiones especiales', max: 2 },
    esc: { name: 'Escudo largo', d: 'Tu escudo dura 2 s más y cuesta menos', max: 2 },
    vel: { name: 'Veleta de la suerte', d: 'El viento casi no desvía tus tiros', max: 1 },
    pod: { name: 'Poder rápido', d: 'Tu poder vuelve 30 % antes', max: 2 },
    aba: { name: 'Abanico', d: 'El triple lanza 5 rocas', max: 1 },
    ima: { name: 'Imán de premios', d: 'Los premios te dan el doble', max: 1 }
  }, CARDK = Object.keys(CARDS);
  const POWERS = { lucho: { name: 'Lluvia de monedas', short: 'Lluvia' }, yorka: { name: 'Ventisca', short: 'Ventisca' } };
  /* Castles, drawn from the top row down. Column 0 is the back and column 10 faces the rival.
     w wood, s stone, i iron, K the crown, ',' a room inside (dark wall behind), '.' open air.
     f: where the flags stand [column, row]; u: the same for the guards. */
  const LAY = {
    clasico: { name: 'El Clásico', g: [
      '.s.s.s.....',
      '.sssss..s.s',
      '.swwws..sss',
      '.s,K,i..s,s',
      '.ssssswwsws',
      '.s,w,s..s,s',
      'ss,w,s..sws',
      'ss,w,swws,s',
      'ss,w,s..s,s',
      'sssssssssss'], f: [[1, 9], [10, 8]], u: [[3, 9], [9, 7]] },
    torres: { name: 'Las Gemelas', g: [
      's.s.....s.s',
      'sss.....sss',
      's,s.....s,s',
      'swswwwwwsws',
      's,s.....s,s',
      'sws.....sws',
      's,sswiwss,s',
      's,ss,K,is,s',
      'swsssssssws',
      'sssssssssss'], f: [[0, 9], [10, 9]], u: [[1, 8], [5, 6]] },
    aguja: { name: 'La Aguja', g: [
      '....s.s....',
      '....sis....',
      '....sKi....',
      '...sssss...',
      '....s,s....',
      '.s..sws..s.',
      '.ss.s,s.ss.',
      '.swwswswws.',
      '.s..sis..s.',
      'sssssssssss'], f: [[4, 9], [9, 4]], u: [[1, 4], [7, 6]] },
    // the machine's fortress in the mode for two, one for each phase
    fuerte1: { name: 'La Empalizada', g: [
      '...........',
      '.....s.....',
      '....sss....',
      '....s,s....',
      '.w..sws..w.',
      '.w..s,s..w.',
      'www.sss.www',
      'w,w.sKs.w,w',
      'wwwwssswwww',
      'w,w.s,s.w,w',
      'w,wwswswwww',
      'sssssssssss'], f: [[5, 10], [9, 7]], u: [[0, 5], [10, 5]] },
    fuerte2: { name: 'La Muralla', g: [
      '..s.s.s....',
      '..sssss....',
      '..s,,,s..s.',
      '..s,w,s.sss',
      '..siiis.s,s',
      '..s,K,i.sws',
      '..sssss.s,s',
      '..s,,,sssws',
      '.ss,w,s.s,s',
      '.ss,w,swsis',
      'sss,w,s.s,s',
      'sssssssssss'], f: [[2, 11], [9, 9]], u: [[4, 11], [10, 8]] },
    fuerte3: { name: 'La Ciudadela', g: [
      's.s.....i.i',
      'sss.....iii',
      's,s.....s,s',
      'swswwwwwsws',
      's,s.....s,s',
      'sws.sss.sws',
      's,s.sis.s,s',
      'swsiiiiisws',
      's,ss,K,ii,s',
      's,sssssss,s',
      'swsssssssws',
      'sssssssssss'], f: [[0, 11], [10, 11]], u: [[1, 10], [5, 6]] }
  };
  const ROUNDS = ['clasico', 'torres', 'aguja'], PHASES = ['fuerte1', 'fuerte2', 'fuerte3'];
  function parseLay(k) {
    const L = LAY[k], rows = L.g, gh = rows.length, mat = new Uint8Array(NC), room = new Uint8Array(NC); let crown = -1;
    for (let r = 0; r < gh; r++) { const s = rows[gh - 1 - r]; for (let c = 0; c < GW; c++) { const ch = s[c], i = r * GW + c; if (ch === ',') room[i] = 1; else if (ch === 'K') { mat[i] = CROWN; crown = i; room[i] = 1; } else mat[i] = ch === 'w' ? 1 : ch === 's' ? 2 : ch === 'i' ? 3 : 0; } }
    return { gh, mat, room, crown, f: L.f, u: L.u };
  }

  /* ---------- the field: a long valley with a river in the middle ---------- */
  const FX = { wind: 0, blades: null, clouds: [], sock: null };     // what the map leaves for the game to move
  G.addMap('arena_duelo2', {
    arena: 1, name: 'El Valle del Duelo', sky: ['#56b4ff', '#e6f6ff'], sun: [0xfff2d6, 2.45], hemi: [0xeaf5ff, 0x9a8a66, 1.6], cloud: 0xffffff, seed: 83,
    size: [FW, FH], land: { pow: 60, noise: 0, thin: 1 }, force: [[0, 0, FW - 1, FH - 1]],
    goal: { x: -30, z: -30 }, homes: { N: [18.5, 6.5], S: [31.5, 6.5] }, halfNames: ['oeste', 'este'], half: cx => cx < FW / 2 ? 'N' : 'S',
    paths: { N: [[.5, 11.5], [FW - .5, 11.5]] },
    liquid: { type: 'water', col: ['#3fa9f5', '#4ab3fb'], cells: () => { const a = []; for (let z = 0; z < FH; z++) for (let x = 23; x <= 26; x++) a.push([x, z]); return a; } },
    falls: [{ x: 25, w: 4 }],
    col: { path: ['#e3c576', '#ecd084'], bed: '#c8b27a', dirt: ['#845430', '#8d5b34'], dirtRock: '#868a97', stone: ['#7d7f8c', '#747684', '#5f6170'], plaza: '#b5ae9a', rock: (h, a) => a ? '#a3a7b3' : '#969aa7',
      grass: (x, z, i, a) => { const n = (G.world.noise(x * .5 + 9, z * .5 + 3) - .5) * 20, b = a ? [99, 198, 60] : [88, 186, 52], k = z < 3 ? .9 : 1; return `rgb(${Math.round((b[0] + n) * k)},${Math.round((b[1] + n) * k)},${Math.round((b[2] + n * .5) * k)})`; } },
    build() {
      const kitM = G.mapKit, { K, I, kind, hgt, deco, M, C, FL, noise, hash } = kitM, S = kitM.S, R = kitM.R;
      const hOf = (x, z) => {
        if (x === 22 || x === 27) return z < 3 ? 1 : 0; if (x === 21 || x === 28) return z < 3 ? 2 : 1;
        if (z >= 11) return 0; if (z >= 3) return 2;
        const far = Math.min(x, FW - 1 - x) < 7 ? 1 : 0; return 3 + (2 - z) + far + Math.round(noise(x * .45 + 3, z * .8) * 2);
      };
      for (let z = 0; z < FH; z++) for (let x = 0; x < FW; x++) { const i = I(x, z); if (kind[i] === K.GRASS) hgt[i] = hOf(x, z); }
      const top = (x, z) => { const i = I(x, z); return kind[i] === K.GRASS ? hgt[i] * .5 : kind[i] === K.PATH ? -.06 : -.5; };
      // the loader leaves the inner cells without earth underneath (thin): fill in wherever a neighbour sits lower
      for (let z = 2; z < FH - 2; z++) for (let x = 2; x < FW - 2; x++) { const i = I(x, z); if (kind[i] !== K.GRASS || !hgt[i]) continue; const t = top(x, z); if (top(x + 1, z) < t || top(x - 1, z) < t || top(x, z + 1) < t || top(x, z - 1) < t) S.push([x + .5, -.4, z + .5, 1, t - .28 + .4, 1, (x + z) & 1 ? '#845430' : '#8d5b34']); }
      // a paved yard under each castle and its catapults
      for (const m of [0, 1]) for (let x = 2; x <= 20; x++) { const X = m ? FW - 1 - x : x; S.push([X + .5, GY, PZ, 1, .03, x < 15 ? 3.6 : 2.6, (x & 1) ? '#b9b2a0' : '#aaa391']); }
      // the camp behind the catapults, in each side's colours
      for (const m of [0, 1]) {
        const X = x => m ? FW - x : x, col = TEAMC[m], dk = VOX.mixC(col, '#101020', .45);
        deco(M.tent(col, dk), X(17.6), 3.9, .2, m ? 1 : 3, 0, GY); deco(M.tent(dk, col), X(19.9), 4.3, .16, 0, 0, GY);
        deco(M.banner(col, '#ffc83d'), X(15.2), 4.7, .2, 0, 0, GY); deco(M.banner(col, '#ffc83d'), X(1.4), 4.7, .2, 0, 0, GY);
        deco(M.barrel(), X(18.9), 8.9, .12, 0, 0, GY); deco(M.barrel(), X(19.4), 9.3, .12, 0, 0, GY); deco(M.hay(), X(16.2), 9.4, .11, 0, 0, GY); deco(M.cart(), X(20.2), 8.5, .1, m ? 3 : 1, 0, GY);
        for (const [x, z] of [[2.5, 9.6], [6.4, 9.8], [10.5, 9.5], [13.4, 9.9]]) deco(M.bush(C.leaf, C.leafL), X(x), z, .09, 0, 0, GY);
      }
      // trees on the hills behind, bushes and flowers in front
      for (let z = 0; z < 3; z++) for (let x = 0; x < FW; x++) { const i = I(x, z); if (kind[i] !== K.GRASS || (x > 27 && x < 31)) continue; const r = R(), y = hgt[i] * .5; if (r < .3) deco(M.pine((R() * 2) | 0), x + .5, z + .5, .13 + R() * .05, (R() * 4) | 0, 0, y); else if (r < .52) deco(M.tree(R() < .5 ? C.leaf : C.leafD, C.leafL, (R() * 2) | 0), x + .5, z + .5, .12 + R() * .05, (R() * 4) | 0, 0, y); else if (r < .62) deco(M.rock(), x + .5, z + .5, .12, (R() * 4) | 0, 0, y); }
      for (let x = 0; x < FW; x++) { const i = I(x, 12); if (kind[i] !== K.GRASS) continue; const r = R(); if (r < .22) deco(M.bush(C.leaf, C.leafL), x + .5, 12.5, .1, 0, 0); else if (r < .6) deco(M.flower(FL[(R() * 5) | 0]), x + .2 + R() * .6, 12.2 + R() * .5, .07, 0, 0); else if (r < .68) deco(M.rock(), x + .5, 12.5, .09, 0, 0); }
      for (let x = 1; x < FW - 1; x++) { if (x > 20 && x < 29) continue; if (hash(x, 5) < .3) deco(M.flower(FL[(hash(x, 9) * 5) | 0]), x + .5, 10.3 + hash(x, 3) * .5, .06, 0, 0, GY); }
      // the river: stones, a boat and the little island of the windsock
      for (const [x, z, s] of [[22.5, 9.4, .11], [27.4, 3.6, .12], [22.6, 5.2, .08], [27.5, 8.2, .09]]) deco(M.rock(), x, z, s, (R() * 4) | 0, 0);
      VOX.put(S, M.boat(), 25.9, -.42, 9.3, .1, 1);
      S.push([24.5, -.5, 5, 1.5, .62, 1.5, '#8a8e9c'], [24.5, .12, 5, 1.1, .16, 1.1, '#6cc04a'], [24.2, -.5, 5.6, .7, .5, .7, '#a3a7b3'], [24.5, .28, 5, .16, 5.6, .16, '#74491f'], [24.5, 5.88, 5, .3, .14, .3, '#ffc83d']);
      // the windmill on the hill by the river: its blades turn with the wind
      VOX.put(S, M.windmill(), 29.5, hgt[I(29, 1)] * .5, 1.4, .17, 0);
    },
    extras(grp, anim) {
      const kitM = G.mapKit, { I, hgt, M, hash } = kitM;
      const bl = VOX.mesh(M.windBlades(), .17); bl.position.set(29.5, hgt[I(29, 1)] * .5 + 12.3 * .17, 1.4 + 3.5 * .17); grp.add(bl); FX.blades = bl;
      // far away: two rows of mountains and the clouds that the wind carries
      const mt = [], far = ['#8fb5d6', '#a3c4e0', '#7ea6c9'], near = ['#6fae6a', '#7fbb72', '#5e9f61'];
      for (let i = 0; i < 9; i++) { const x = -22 + i * 12 + hash(i, 1) * 5, h = 13 + hash(i, 2) * 10, w = 13 + hash(i, 3) * 6; mt.push([x, -6, -30, w, h + 6, 4, far[i % 3]], [x + 1, h - .5, -30, w * .62, 2.6, 4, far[(i + 1) % 3]], [x + 1.4, h + 2, -30, w * .3, 2.2, 4, '#f5fbff'], [x - w * .3, h * .55, -29.6, w * .5, 2, 4, far[(i + 2) % 3]]); }
      for (let i = 0; i < 12; i++) { const x = -16 + i * 7.6 + hash(i, 4) * 3, h = 3.6 + hash(i, 5) * 3.4, w = 8 + hash(i, 6) * 4; mt.push([x, -6, -12, w, h + 6, 5, near[i % 3]], [x + .6, h - .2, -12, w * .6, 1.3, 5, near[(i + 1) % 3]]); }
      const mm = VOX.mesh(mt, 1, new T.MeshBasicMaterial({ vertexColors: true })); mm.castShadow = mm.receiveShadow = false; grp.add(mm);
      const cm = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .92 }), cg = VOX.geo([[0, 0, 0, 5, 1.3, 2, '#fff'], [1.2, .9, 0, 2.8, 1.1, 2, '#fff'], [-1.6, .6, 0, 2.2, .9, 2, '#fff'], [2.9, .1, 0, 2, .8, 2, '#fff']], 1); FX.clouds = [];
      for (let i = 0; i < 9; i++) { const g = new T.Mesh(cg, cm); g.scale.setScalar(.7 + hash(i, 7) * .9); g.position.set(-14 + hash(i, 8) * 78, 12.5 + hash(i, 9) * 9, -8 - hash(i, 10) * 12); g.userData.v = .35 + hash(i, 11) * .5; grp.add(g); FX.clouds.push(g); }
      anim.push((t, dt) => { bl.rotation.z -= dt * (.35 + Math.abs(FX.wind) * .5) * (FX.wind < 0 ? -1 : 1); for (const c of FX.clouds) { c.position.x += (FX.wind * .28 + .12) * c.userData.v * dt; if (c.position.x > 70) c.position.x = -20; else if (c.position.x < -20) c.position.x = 70; } });
    }
  });

  /* ---------- styles and the few things drawn over the field ---------- */
  const css = document.createElement('style');
  css.textContent = `
#arc.dc #arcInfo{gap:5px}
#arc.dc .ap b.st{color:#ffd766;letter-spacing:1px;font-weight:800}
#arc.dc .ap b.st s{color:rgba(255,255,255,.28);text-decoration:none}
#arc.dc .ap.boss{background:rgba(120,50,190,.82)}
#arc.dc .ap.me{box-shadow:0 0 0 2px rgba(255,255,255,.35)}
#arc.dc .ap.hurt{animation:dcHurt .5s}
#arc.dc .ap .wd{display:inline-block;min-width:34px;text-align:center;font-weight:800}
@keyframes dcHurt{0%{background:#ff5a4a;transform:scale(1.12)}100%{transform:scale(1)}}
#dcAim{position:absolute;left:0;top:0;pointer-events:none;display:none;z-index:1}
#dcAim.on{display:block}
#dcAim i{position:absolute;left:0;top:0;height:6px;margin-top:-3px;border-radius:6px;background:repeating-linear-gradient(90deg,#fff 0 8px,rgba(255,255,255,0) 8px 13px);transform-origin:0 50%;opacity:.9;filter:drop-shadow(0 1px 2px rgba(10,16,40,.6))}
#dcAim b{position:absolute;width:46px;height:46px;margin:-23px;border-radius:50%;border:3px solid rgba(255,255,255,.9);background:rgba(255,255,255,.14);box-shadow:0 2px 8px rgba(10,16,40,.35)}
#dcAim u{position:absolute;width:30px;height:30px;margin:-15px;border-radius:50%;background:#ffc83d;border:3px solid #fff;box-shadow:0 3px 8px rgba(10,16,40,.5)}
#dcAim em{position:absolute;transform:translate(-50%,-190%);font:800 15px var(--font);font-style:normal;color:#fff;text-shadow:0 2px 0 rgba(10,16,40,.7);white-space:nowrap}
#dcAim s{position:absolute;left:0;top:0;width:20px;height:20px;margin:-12px;border-radius:50%;border:2px dashed rgba(255,255,255,.8);text-decoration:none;display:none}
#dcAim.last s{display:block}
#dcAim.bad i{background:repeating-linear-gradient(90deg,#ff8a7a 0 8px,rgba(255,255,255,0) 8px 13px)}#dcAim.bad u{background:#ff5a4a}
#dcHint{position:absolute;left:0;top:0;width:0;height:0;pointer-events:none;display:none;z-index:1}
#dcHint.on{display:block}
#dcHint i{position:absolute;left:0;top:0;width:150px;height:6px;margin-top:-3px;border-radius:6px;background:repeating-linear-gradient(90deg,#fff 0 8px,rgba(255,255,255,0) 8px 13px);transform-origin:0 50%;opacity:.55}
#dcHint b{position:absolute;left:0;top:0;font-size:44px;line-height:1;margin:-8px 0 0 -18px;filter:drop-shadow(0 3px 4px rgba(10,16,40,.6));animation:dcHand 2.2s infinite ease-in-out}
#dcHint span{position:absolute;left:0;top:0;transform:translate(-50%,-64px);white-space:nowrap;background:rgba(10,16,40,.78);border-radius:99px;padding:6px 14px;font:800 15px var(--font);color:#fff}
@keyframes dcHand{0%,12%{transform:translate(0,0);opacity:0}20%{transform:translate(0,0);opacity:1}70%,82%{transform:translate(var(--hx),var(--hy));opacity:1}90%,100%{transform:translate(var(--hx),var(--hy));opacity:0}}
#dcVig{position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .6s;display:none}
#arc.dc #dcVig{display:block}
#dcVig.red{box-shadow:inset 0 0 80px 26px rgba(255,70,60,.8)}#dcVig.white{background:rgba(255,255,255,.75)}#dcVig.gold{box-shadow:inset 0 0 90px 30px rgba(255,200,61,.8)}#dcVig.ice{box-shadow:inset 0 0 90px 30px rgba(140,220,255,.85)}
#dcVig.on{opacity:1;transition:none}
#dcVer{position:absolute;left:50%;bottom:calc(14px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);display:none;z-index:3;pointer-events:auto}
#dcVer.on{display:block}
#arc.dc .dcv{display:inline-block;min-width:74px;text-align:right}
#arc.dc .dcv.c0{color:#8fc0ff}#arc.dc .dcv.c1{color:#ff9fca}#arc.dc .dcv.c2{color:#d9a8ff}
#arc.dc #arcOv dl{gap:3px 10px;font-size:14.5px}
#arc.dc .dcMvp{margin:10px 0 0;padding:8px 12px;border-radius:12px;background:rgba(255,200,61,.14);border:1px solid rgba(255,200,61,.5);font-weight:800;text-align:center}
#arc.dc .dcMvp small{display:block;font-weight:700;color:var(--mute);font-size:12.5px}
#arc.dc .dcCards p{margin:6px 0 0;font-weight:700;color:#dfe6ff;font-size:14px}
#arc.dc .dcCards .mine{margin-top:10px;font-size:12.5px;color:var(--mute);font-weight:700}
#arc.dc .ab.arm{border-color:var(--gold);background:#7a5200}
#arc.dc .ab b{white-space:nowrap}
#arc.dc #arcTip{bottom:auto;top:calc(var(--dcT,44px) + 6px);padding:4px 14px}
#arc.dc #arcToasts{top:calc(var(--dcT,44px) + 40px)}
@media (orientation:landscape){#arc.dc:has(#arcToasts .toast) #arcBanner{top:calc(var(--dcT,44px) + 80px)}}
@media (orientation:portrait){#arc.dc #arcActs{bottom:calc(10px + env(safe-area-inset-bottom,0px));width:min(96vw,230px)}}
@media (max-width:800px) and (orientation:landscape){#arc.dc #arcInfo{gap:3px}#arc.dc .ap{font-size:12.5px;padding:3px 7px;gap:4px}#arc.dc .ap small{font-size:9.5px;letter-spacing:0}#arc.dc .hpb{width:34px}#arc.dc .ap .wd{min-width:26px}}
@media (max-height:520px){#arc.dc #arcOv dl{font-size:13px;gap:1px 10px}#arc.dc .dcv{min-width:62px}}
`;
  document.head.appendChild(css);
  const $ = s => document.querySelector(s), arcEl = $('#arc');
  const mkEl = (tag, id, html) => { const e = document.createElement(tag); e.id = id; e.innerHTML = html || ''; arcEl.insertBefore(e, $('#arcOv')); return e; };
  const aimEl = mkEl('div', 'dcAim', '<i></i><b></b><u></u><em></em><s></s>'), hintEl = mkEl('div', 'dcHint', '<i></i><b>👆</b><span>Arrastra hacia atrás y suelta</span>'), vigEl = mkEl('div', 'dcVig'), verEl = mkEl('button', 'dcVer', 'Volver a los resultados');
  verEl.className = 'btn'; verEl.addEventListener('click', () => { verEl.classList.remove('on'); $('#arcOv').classList.remove('hidden'); G.sfx('click'); });
  let vigT = 0; const vig = (cls, t) => { vigEl.className = cls + ' on'; vigT = t || .12; };

  /* ---------- sounds ---------- */
  let pullF = 0;
  (function () {
    const s = G.synth;
    G.sfxAdd({
      dc_pull() { s.tone(170 + pullF * 300, 190 + pullF * 330, .05, 'triangle', .05); },
      dc_shot() { s.noise(.22, .16, 900); s.tone(240, 90, .18, 'triangle', .14); s.tone(760, 200, .28, 'sine', .045, .03); },
      dc_wood() { s.noise(.09, .2, 1600); s.tone(240, 120, .1, 'square', .07); },
      dc_stone() { s.noise(.14, .26, 700); s.tone(150, 70, .14, 'sine', .16); },
      dc_iron() { s.tone(1250, 1180, .32, 'triangle', .1); s.tone(1870, 1800, .22, 'sine', .05); s.noise(.05, .14, 4000); },
      dc_break() { s.noise(.28, .3, 500); s.tone(120, 45, .25, 'sine', .2); },
      dc_fall() { s.noise(.5, .22, 260); s.tone(70, 40, .5, 'sawtooth', .1); },
      dc_bomb() { s.noise(.45, .4, 600); s.tone(130, 35, .45, 'sine', .3); s.noise(.2, .2, 3000, .02); },
      dc_moo() { s.tone(150, 108, .55, 'sawtooth', .12); s.tone(300, 214, .55, 'square', .04); },
      dc_crown() { s.arp([1568, 1175, 1568], 'triangle', .1, .05, .12); s.noise(.1, .12, 5000); },
      dc_crownbreak() { s.noise(.9, .35, 900); s.arp([1568, 1319, 1047, 784, 523, 392], 'triangle', .13, .08, .25); s.tone(110, 40, .8, 'sine', .25); },
      dc_shield() { s.tone(420, 880, .25, 'sine', .1); s.tone(630, 1320, .3, 'sine', .06, .04); },
      dc_ping() { s.tone(1500, 2100, .1, 'sine', .1); s.tone(900, 1300, .14, 'triangle', .06); },
      dc_repair() { s.noise(.05, .12, 2200); s.tone(520, 520, .05, 'square', .05); s.noise(.05, .12, 2200, .11); s.tone(660, 660, .05, 'square', .05, .11); s.tone(784, 988, .14, 'triangle', .08, .22); },
      dc_prize() { s.arp([988, 1319, 1568, 1976], 'triangle', .1, .06, .14); },
      dc_pop() { s.noise(.06, .22, 3000); s.tone(520, 180, .08, 'sine', .1); },
      dc_alarm() { for (let i = 0; i < 3; i++) s.tone(660, 440, .25, 'sawtooth', .1, i * .3); },
      dc_wind() { s.noise(.7, .1, 900); s.tone(500, 800, .6, 'sine', .025); },
      dc_fire() { s.noise(.35, .16, 1800); s.tone(200, 320, .3, 'sawtooth', .04); },
      dc_splash() { s.noise(.3, .18, 1400); s.tone(600, 200, .2, 'sine', .06); },
      dc_card() { s.arp([659, 880, 1175], 'triangle', .09, .06, .12); },
      dc_thud() { s.noise(.1, .16, 420); s.tone(110, 60, .1, 'sine', .12); },
      dc_drill() { s.tone(160, 195, .22, 'sawtooth', .08); s.noise(.2, .1, 2500); },
      dc_squawk() { s.tone(900, 1400, .08, 'square', .05); s.tone(1400, 800, .12, 'square', .05, .08); },
      dc_ready() { s.tone(880, 1320, .07, 'triangle', .05); },
      dc_round() { s.arp([392, 523, 659, 784], 'triangle', .1, .09, .2); },
      dc_meteor() { s.tone(900, 200, .6, 'sawtooth', .04); s.noise(.5, .08, 2000); }
    }, { dc_shot: 10, dc_break: 22, dc_bomb: 45, dc_crown: [30, 30, 30], dc_crownbreak: [60, 40, 140], dc_alarm: [40, 60, 40], dc_moo: 30 });
  })();

  /* ---------- models. Everything is built once and shared by every match ---------- */
  const SH = {};                                                     // shared geometries and materials, made the first time they are needed
  function shared() {
    if (SH.ok) return SH; SH.ok = 1;
    const h = BD / 2, bx = (x, y, z, w, hh, d, c) => [x, y - .5, z, w, hh, d, c];    // blocks are drawn around their middle
    SH.block = [null,
      VOX.geo([bx(0, 0, -.05, 1, 1, BD - .1, '#6e4a26'), bx(0, .04, h - .08, .95, .26, .16, '#b98a55'), bx(0, .36, h - .08, .95, .28, .16, '#a87843'), bx(0, .7, h - .08, .95, .26, .16, '#c0935c'), bx(-.3, .02, h - .02, .1, .96, .1, '#74491f'), bx(.3, .02, h - .02, .1, .96, .1, '#74491f'), bx(0, .93, 0, .94, .07, BD - .3, '#b98a55')]),
      VOX.geo([bx(0, 0, -.05, 1, 1, BD - .1, '#777b8a'), bx(0, .04, h - .1, .93, .92, .2, '#a4a8b6'), bx(-.2, .56, h - .06, .42, .3, .18, '#b4b8c5'), bx(.22, .12, h - .06, .36, .3, .18, '#969aa8'), bx(0, .93, 0, .94, .07, BD - .3, '#b9bdc8')]),
      VOX.geo([bx(0, 0, -.05, 1, 1, BD - .1, '#3c4350'), bx(0, .04, h - .1, .93, .92, .2, '#5b6474'), bx(0, .04, h - .04, .93, .12, .16, '#7c8798'), bx(0, .84, h - .04, .93, .12, .16, '#7c8798'), bx(-.4, .16, h - .04, .12, .68, .16, '#7c8798'), bx(.4, .16, h - .04, .12, .68, .16, '#7c8798'), bx(0, .42, h, .2, .16, .16, '#aeb7c6'), bx(0, .93, 0, .94, .07, BD - .3, '#6c7687')])];
    SH.crack = [null,
      VOX.geo([bx(-.18, .58, h + .05, .07, .34, .02, '#000'), bx(-.06, .5, h + .05, .22, .07, .02, '#000'), bx(.08, .26, h + .05, .07, .3, .02, '#000')]),
      VOX.geo([bx(-.18, .58, h + .05, .07, .36, .02, '#000'), bx(-.06, .5, h + .05, .22, .07, .02, '#000'), bx(.08, .2, h + .05, .07, .36, .02, '#000'), bx(.2, .2, h + .05, .22, .07, .02, '#000'), bx(.3, .62, h + .05, .07, .3, .02, '#000'), bx(-.34, .12, h + .05, .07, .3, .02, '#000'), bx(-.3, .36, h + .05, .18, .07, .02, '#000'), bx(.16, .76, h + .05, .2, .07, .02, '#000')])];
    SH.room = VOX.geo([bx(0, 0, -h + .3, 1.02, 1.02, .5, '#4d4a60'), bx(0, .3, -h + .56, .3, .44, .04, '#3a3749')]);
    SH.unit = new T.BoxGeometry(1, 1, 1); SH.ball = new T.SphereGeometry(1, 20, 14); SH.plane = new T.PlaneGeometry(1, 1); SH.planeL = new T.PlaneGeometry(1, 1).translate(.5, 0, 0); SH.ring = new T.RingGeometry(.8, 1, 40);
    SH.crackM = new T.MeshBasicMaterial({ color: 0x14141c, transparent: true, opacity: .5, depthWrite: false });
    SH.debM = new T.MeshLambertMaterial({ color: 0xffffff });
    SH.dotM = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .95, depthTest: false });
    SH.iceM = new T.MeshLambertMaterial({ color: 0xbfeeff, transparent: true, opacity: .55, emissive: 0x2a6f8f, depthWrite: false });
    SH.shM = TEAML.concat(['#d9a8ff']).map(c => new T.MeshBasicMaterial({ color: c, transparent: true, opacity: .2, depthWrite: false, side: T.DoubleSide }));
    SH.rim = new T.RingGeometry(.985, 1.014, 56, 1, 0, Math.PI); SH.rimM = TEAML.concat(['#d9a8ff']).map(c => new T.MeshBasicMaterial({ color: VOX.mixC(c, '#ffffff', .5), transparent: true, opacity: .9, depthWrite: false }));
    SH.glowM = new T.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: .5, depthWrite: false, blending: T.AdditiveBlending });
    SH.fireM = new T.MeshBasicMaterial({ vertexColors: true });
    SH.barBg = new T.MeshBasicMaterial({ color: 0x15151c, depthTest: false, transparent: true, opacity: .75 }); SH.barFg = new T.MeshBasicMaterial({ color: 0xffd766, depthTest: false, transparent: true });
    SH.streakM = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .32, depthWrite: false });
    const W = '#9a6a3c', WD = '#74491f', WL = '#b98a55', IR = '#55575f', DK = '#3b2a18';
    // the catapult looks to +x; its arm turns around the axle (the arm's own origin)
    SH.catBase = VOX.geo([[0, 2, 5.4, 24, 2.2, 2.2, W], [0, 2, -5.4, 24, 2.2, 2.2, W], [-9, 2.4, 0, 2, 1.6, 10, WD], [9, 2.4, 0, 2, 1.6, 10, WD], [-8, 0, 7, 5.6, 5.6, 1.6, DK], [8, 0, 7, 5.6, 5.6, 1.6, DK], [-8, 0, -7, 5.6, 5.6, 1.6, DK], [8, 0, -7, 5.6, 5.6, 1.6, DK], [-8, 2, 7.9, 1.6, 1.6, .5, IR], [8, 2, 7.9, 1.6, 1.6, .5, IR],
      [3, 4.2, 5.4, 2.2, 11, 2.2, WD], [3, 4.2, -5.4, 2.2, 11, 2.2, WD], [-.5, 4.2, 5.4, 2, 6, 2, WL], [-.5, 4.2, -5.4, 2, 6, 2, WL], [3, 13.2, 0, 1.6, 1.6, 13, IR], [-6, 4.2, 0, 1.6, 4.4, 9, WL]], .1);
    SH.catArm = VOX.geo([[-9, -.8, 0, 22, 1.6, 1.8, WL], [-20, -.4, 0, 5.2, .8, 5.2, WD], [-22.4, .4, 0, .8, 1.6, 5.2, WD], [-17.6, .4, 0, .8, 1.2, 5.2, WD], [-20, .4, 2.4, 5.2, 1.4, .6, WD], [-20, .4, -2.4, 5.2, 1.4, .6, WD], [4.6, -4.6, 0, 5.4, 6, 5.4, IR], [4.6, -3.2, 0, 5.8, 1, 5.8, '#7c8798']], .1);
    SH.ammo = {
      roca: VOX.geo([[0, -3, 0, 6, 6, 6, '#8d919e'], [1, 1.6, 1, 4.4, 2.6, 4.4, '#a4a8b6'], [-2.4, -2, -1, 2.4, 4, 5, '#767a88'], [.6, -3.8, .6, 4.6, 1.4, 4.6, '#6d717e']], .1),
      bomba: VOX.geo([[0, -3.4, 0, 6.8, 6.8, 6.8, '#24262e'], [0, -4, 0, 5, 8, 5, '#24262e'], [0, -2.4, 0, 8, 4.8, 5, '#24262e'], [-1.4, 1, 3.5, 1.6, 1.6, .3, '#5a5e6c'], [0, 3.6, 0, 1.6, 1.6, 1.6, '#8a623a'], [.6, 5, 0, 1, 1.2, 1, '#ffb13d'], [.9, 6, 0, .8, .8, .8, '#ff5a4a']], .1),
      triple: VOX.geo([[0, -2, 0, 4, 4, 4, '#8d919e'], [.6, 1, .6, 3, 1.6, 3, '#a4a8b6'], [-1.6, -1.4, -.6, 1.6, 2.8, 3.4, '#767a88']], .1),
      fuego: VOX.geo([[0, -3, 0, 6, 6, 6, '#ff7a1a'], [0, -2, 0, 4.4, 4.4, 6.6, '#ffc83d'], [0, 2.6, 0, 3.4, 2.6, 3.4, '#ffb13d'], [.6, 4.6, 0, 1.8, 2, 1.8, '#ffe27a'], [-2, 1.6, 1, 1.8, 2.4, 1.8, '#ff5a2a']], .1),
      hielo: VOX.geo([[0, -3, 0, 6, 6, 6, '#9fe3ff'], [0, -4, 0, 3.4, 8, 3.4, '#d6f5ff'], [0, -1.7, 0, 8, 3.4, 3.4, '#5cc3f2'], [1.4, 1, 3.1, 1.6, 1.6, .3, '#ffffff']], .1),
      taladro: VOX.geo([[-2, -2.6, 0, 6, 5.2, 5.2, '#636b7b'], [2.4, -2, 0, 3.6, 4, 4, '#8b93a3'], [5, -1.3, 0, 2.6, 2.6, 2.6, '#aeb7c6'], [6.9, -.6, 0, 1.6, 1.2, 1.2, '#e0e6f0'], [-5.6, -1.6, 0, 1.6, 3.2, 3.2, '#ff5a4a'], [.4, -2.9, 0, 1, 5.8, 5.8, '#ffc83d']], .1),
      vaca: VOX.geo([[0, -2, 0, 10, 5.6, 5.4, '#f4f4ee'], [-1.6, 1, 2.72, 3.4, 2.6, .1, '#1c1c22'], [2.4, -1.4, 2.72, 2.4, 2.2, .1, '#1c1c22'], [-3.4, -2, 2.72, 1.8, 1.6, .1, '#1c1c22'], [6.4, .4, 0, 4, 4.2, 4.4, '#f4f4ee'], [8.6, .4, 0, 1.2, 2.2, 3.4, '#ffb3c8'], [6.6, 3.2, 2.3, .9, .9, .2, '#1c1c22'], [5.6, 4.6, 1.8, 1, 1.4, 1, '#e8dcc0'], [5.6, 4.6, -1.8, 1, 1.4, 1, '#e8dcc0'],
        [-3.6, -5, 1.6, 1.6, 3, 1.6, '#f4f4ee'], [3.4, -5, 1.6, 1.6, 3, 1.6, '#f4f4ee'], [-3.6, -5, -1.6, 1.6, 3, 1.6, '#e3e3da'], [3.4, -5, -1.6, 1.6, 3, 1.6, '#e3e3da'], [-5.6, 1.6, 0, 1.4, .8, .8, '#f4f4ee'], [0, -3.2, 0, 3, 1.2, 3, '#ffb3c8']], .1),
      paras: VOX.geo([[0, -3, 0, 6.4, 6, 6.4, '#74803a'], [0, -.6, 3.24, 6.6, 1.2, .1, '#4d5626'], [0, 3, 0, 4.4, 1.6, 4.4, '#e8e3d0'], [-3.3, -1, 0, .3, 2, 2, '#ffc83d']], .1),
      moneda: VOX.geo([[0, -3, 0, 6, 6, 1.6, '#ffc83d'], [0, -2, 0, 4, 4, 2, '#ffe27a'], [0, -1, .9, 2, 2, .4, '#e09a1a']], .1),
      meteoro: VOX.geo([[0, -4, 0, 8, 8, 8, '#4a3a3a'], [0, -3, 0, 6, 6, 8.6, '#ff7a1a'], [1.6, 1, 2, 4, 4, 4.4, '#2e2424'], [-2, -3, -1, 3.4, 3.4, 8.8, '#ffc83d']], .1),
      sapper: VOX.geo([[0, 0, 0, 3, 3.4, 2.4, '#74803a'], [0, 3.4, 0, 3.4, 3, 3, '#f2c9a0'], [0, 6, 0, 3.8, 1.2, 3.4, '#4d5626'], [-.9, -2.4, 0, 1.2, 2.4, 1.8, '#3a3d46'], [.9, -2.4, 0, 1.2, 2.4, 1.8, '#3a3d46'], [2.4, 1, 0, 1, 1, 4.6, '#9da1ad'], [2.4, 2, 2, 1.4, 2.6, 1, '#636b7b']], .1),
      chute: VOX.geo([[0, 9, 0, 9, 1.6, 6, '#ff5a4a'], [0, 10.6, 0, 6, 1.4, 5, '#ffffff'], [-4.2, 7.6, 0, 1.2, 1.6, 5, '#ffffff'], [4.2, 7.6, 0, 1.2, 1.6, 5, '#ffffff'], [-3.4, 4.6, 0, .25, 3.2, .25, '#e8e3d0'], [3.4, 4.6, 0, .25, 3.2, .25, '#e8e3d0']], .1),
      balloon: VOX.geo([[0, 6, 0, 7, 8, 7, '#ff5a4a'], [0, 5, 0, 8.6, 6, 5.4, '#ff5a4a'], [0, 7, 0, 5.4, 8.4, 8.4, '#ff5a4a'], [-2, 10.6, 3.6, 2, 2, .3, '#ffb3a8'], [0, 4.6, 0, 1.6, 1.6, 1.6, '#c93d30'], [0, 0, 0, .3, 4.8, .3, '#f4f4ee'], [0, -4.4, 0, 5, 4.4, 5, '#ffc83d'], [0, -4.4, 0, 1.2, 4.6, 5.2, '#d9483b'], [0, -4.4, 0, 5.2, 4.6, 1.2, '#d9483b'], [0, .1, 0, 2.6, .9, 1.2, '#d9483b']], .1),
      crown: VOX.geo([[0, 0, 0, 7.4, 1.4, 5.4, '#b3352b'], [0, 1.4, 0, 6.4, 2, 4.4, '#ffc83d'], [-2.7, 3.4, 0, 1.2, 2.4, 4.4, '#ffc83d'], [0, 3.4, 0, 1.4, 3, 4.4, '#ffe27a'], [2.7, 3.4, 0, 1.2, 2.4, 4.4, '#ffc83d'], [0, 1.9, 2.25, 1.3, 1.1, .2, '#ff5a4a'], [-2.3, 1.9, 2.25, 1, .9, .2, '#5cc3f2'], [2.3, 1.9, 2.25, 1, .9, .2, '#7ee06a'], [0, 6.4, 0, 1, 1, 1, '#ffffff']], .1),
      flagPole: VOX.geo([[0, 0, 0, 1, 15, 1, '#74491f'], [0, 15, 0, 1.6, 1.2, 1.6, '#ffc83d']], .1),
      sock: VOX.geo([[2.2, -1.5, 0, 4.4, 3, 3, '#ff7a1a'], [6.4, -1.3, 0, 4, 2.6, 2.6, '#ffffff'], [10.2, -1.1, 0, 3.6, 2.2, 2.2, '#ff7a1a'], [13.6, -.9, 0, 3.2, 1.8, 1.8, '#ffffff']], .1)
    };
    SH.flag = TEAMC.concat([FORT]).map(c => VOX.geo([[3.4, 9.4, 0, 6, 4.6, .4, c], [7.4, 10.2, 0, 2.2, 3, .4, c], [3, 10.8, .25, 2, 1.8, .1, '#ffe27a']], .1));
    return SH;
  }

  /* ---------- a match ---------- */
  let S = null, root = null;
  const M4 = new T.Matrix4(), Q4 = new T.Quaternion(), V3 = new T.Vector3(), SC3 = new T.Vector3(), COL = new T.Color(), EU = new T.Euler(), HIT = { i: -1 };
  const SUP = new Uint8Array(NC), QQ = new Int16Array(NC), DEB_N = 200;
  const myPl = () => S && A.my ? S.pl[A.my.key === 'lucho' ? 0 : 1] : null;
  const card = (p, k) => p.cards[k] || 0, goldK = p => 1 + .4 * card(p, 'tes');
  const reload = p => RELOAD * (1 - .15 * card(p, 'rec')) * (p.turbo > 0 ? .5 : 1) * (p.slowK || 1);
  // repairs and shields cost 10 more each time they are bought in a round
  const cost = (p, k) => COST[k] - 10 * card(p, k === 'rep' ? 'alb' : 'esc') + 10 * S.sd[p.side][k === 'rep' ? 'nRep' : 'nSh'];
  const later = (d, f) => S.sched.push({ t: S.t + d, f });
  const hash2 = (a, b) => { const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return n - Math.floor(n); };

  function mkSide(s) {
    return { s, gh: 10, lay: '', plus: 0, mat: new Uint8Array(NC), hp: new Uint8Array(NC), mx: new Uint8Array(NC), orig: new Uint8Array(NC), room: new Uint8Array(NC), pulse: new Float32Array(NC), born: new Float32Array(NC),
      crown: { i: -1, hp: 0, max: 6, y: 0, c: 0, fall: 0, hit: 0, m: null, glow: null }, cx: s ? FW - 8.5 : 8.5, shb: 12.4, sh: 0, shCd: 0, shHit: 0, dome: null, frost: 0, burn: new Map(), burnT: 0, check: 0, by: null, flags: [], guards: [], n0: 1, hurtT: 0, team: s, nRep: 0, nSh: 0 };
  }
  function mkPl(idx, side, cx, key, name, col) {
    return { idx, side, dir: side ? -1 : 1, cx, key, name, col, h: null, ai: null, on: true, cd: 0, rl: RELOAD, frozen: 0, gold: 0, cdB: 0, cdT: 0, cdP: 0, cdR: 0, armed: null, sp: { fuego: 0, hielo: 0, taladro: 0, vaca: 0, paras: 0 }, cards: {}, turbo: 0, big: 0, queue: null, seq: 0, fireT: -9, pull: 0, swing: 0, cheer: 0, sad: 0, lost: 0, crew: null, cat: null, slowK: 1,
      st: { shots: 0, hits: 0, blocks: 0, best: 0, crown: 0, prizes: 0, gold: 0, reps: 0, shields: 0, saved: 0, sp: 0 } };
  }
  // Lay a castle from its drawing. plus: extra life of stone and iron; cmax: the crown's life.
  function setLay(sd, key, plus, cmax) {
    const L = parseLay(key); sd.lay = key; sd.plus = plus; sd.gh = L.gh; sd.shb = L.gh + 2.4; sd.mat.set(L.mat); sd.orig.set(L.mat); sd.room.set(L.room); sd.pulse.fill(0); sd.born.fill(0); sd.burn.clear(); sd.n0 = 0;
    for (let i = 0; i < NC; i++) { const m = sd.mat[i]; sd.hp[i] = sd.mx[i] = m && m !== CROWN ? MATS[m].hp + (m > 1 ? plus : 0) : 0; if (m && m !== CROWN) sd.n0++; }
    const c = sd.crown; c.i = L.crown; c.max = c.hp = cmax; c.fall = 0; c.hit = 0; c.y = cellY((L.crown / GW) | 0); c.c = L.crown % GW; sd.orig[L.crown] = 0;
    sd.sh = 0; sd.shCd = 0; sd.frost = 0; sd.check = 0; sd.by = null; S.fallers = S.fallers.filter(f => f.s !== sd.s);
    placeProps(sd, L);
  }
  const blocksOf = sd => { let n = 0; for (let i = 0; i < GW * sd.gh; i++) if (sd.mat[i] && sd.mat[i] !== CROWN) n++; return n; };
  const topRow = (sd, c, from) => { for (let r = from === undefined ? sd.gh - 1 : Math.min(sd.gh - 1, from); r >= 0; r--) if (sd.mat[r * GW + c]) return r; return -1; };

  /* ---------- what stands on the castles: flags and little guards ---------- */
  function placeProps(sd, L) {
    for (const f of sd.flags) root.remove(f.g); for (const g of sd.guards) { root.remove(g.g); G.disposeObj(g.g); }
    sd.flags = []; sd.guards = [];
    const col = S.coop && sd.s ? 2 : sd.s;
    for (const [c, r] of L.f) { const g = new T.Group(), pole = new T.Mesh(SH.ammo.flagPole, VOX.MAT), cloth = new T.Mesh(SH.flag[col], VOX.MAT); pole.castShadow = cloth.castShadow = true; g.add(pole, cloth); root.add(g); sd.flags.push({ c, r, g, cloth, y: cellY(r) + .5, vy: 0, on: 1, ph: Math.random() * 6 }); }
    const tc = S.coop && sd.s ? FORT : TEAMC[sd.s];
    for (const [c, r] of L.u) {
      const g = VOX.humanoid({ s: .05, shirt: tc, skin: S.coop && sd.s ? '#7fbf5a' : '#f2c9a0', pants: '#3a3d46', shoes: '#1c1c22', body: (b, Lg, hy) => { b.push([0, hy + 5.2, 0, 7.8, 1.8, 6.8, '#8b93a3'], [0, hy + 7, 0, 1.2, 1.4, 1.2, tc]); } });
      g.traverse(m => { if (m.isMesh) m.castShadow = true; }); root.add(g); sd.guards.push({ c, r, g, y: cellY(r) + .5, vy: 0, on: 1, ph: Math.random() * 6, hop: 0, duck: 0 });
    }
  }
  function drawProps(dt) {
    for (const sd of S.sd) {
      for (const f of sd.flags) {
        const k = S.built ? riseOf(sd, f.r + 1) : 0;
        if (f.on && S.built && !sd.mat[f.r * GW + f.c] && S.rise >= 1) { f.on = 0; f.vy = 2; }
        if (!f.on) { f.vy -= GRAV * dt; f.y += f.vy * dt; f.g.rotation.z += dt * 2.5 * (sd.s ? 1 : -1); if (f.y < -4) f.g.visible = false; } else { f.g.visible = k > 0; f.g.rotation.z = 0; }
        f.g.position.set(cellX(sd.s, f.c), f.y, PZ + .3); f.g.scale.setScalar(Math.max(.001, f.on ? k : 1)); f.ph += dt * (4 + Math.abs(S.wind) * 1.6);
        const w = S.wind || .4; f.cloth.scale.x = (w < 0 ? -1 : 1) * (.55 + Math.min(1, Math.abs(w) / 4) * .5); f.cloth.rotation.y = Math.sin(f.ph) * .35; f.cloth.position.y = Math.sin(f.ph * .7) * .02;
      }
      for (const g of sd.guards) {
        const k = S.built ? riseOf(sd, g.r + 1) : 0;
        if (g.on && S.built && !sd.mat[g.r * GW + g.c] && S.rise >= 1) { g.on = 0; g.vy = 5; if (dt) G.ui.float(pick(['¡Aaah!', '¡Ay, mamá!', '¡Me voy!', '¡Renuncio!']), cellX(sd.s, g.c), g.y + 1, PZ, ''); }
        if (!g.on) { g.vy -= GRAV * dt; g.y += g.vy * dt; g.g.rotation.z += dt * 7; if (g.y < -4) g.g.visible = false; } else { g.g.visible = k > 0; g.g.rotation.z = 0; }
        g.ph += dt * 3; if (g.hop > 0) g.hop -= dt * 2.2; if (g.duck > 0) g.duck -= dt * 1.6;
        const hop = g.on && g.hop > 0 ? Math.abs(Math.sin(g.hop * 9)) * .28 : 0, duck = g.on && g.duck > 0 ? .7 : 1;
        g.g.position.set(cellX(sd.s, g.c), g.y + .15 + hop, PZ + .5); g.g.scale.set(Math.max(.001, k), Math.max(.001, k * duck), Math.max(.001, k)); g.g.rotation.y = (sd.s ? -1 : 1) * .9 + Math.sin(g.ph * .4) * .5;
        g.g.armL.rotation.x = g.g.armR.rotation.x = hop ? -2.8 : g.duck > 0 ? -2.2 : Math.sin(g.ph) * .15;
      }
    }
  }
  // a guard of that side has something to say (not too often)
  function say(s, list) { const sd = S.sd[s], L = sd.guards.filter(g => g.on); if (!L.length || S.now - (sd.sayT || -9) < 2.6) return; sd.sayT = S.now; const g = pick(L); G.ui.float(pick(list), cellX(s, g.c), g.y + 1.3, PZ + .6, ''); }
  const cheerGuards = s => { for (const g of S.sd[s].guards) g.hop = 1 + Math.random() * .4; }, duckGuards = s => { for (const g of S.sd[s].guards) g.duck = 1; };

  /* ---------- drawing the blocks: a few instanced meshes for everything ---------- */
  const easeBack = k => { k = clamp(k, 0, 1); const c = 1.70158; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
  const riseOf = (sd, r) => S.rise >= 1 || sd.kept ? 1 : easeBack(S.rise * (2.2 + sd.gh * .16) - r * .16);
  function drawBlocks(dt) {
    const im = S.im, imc = S.imc, n = [0, 0, 0, 0], nc = [0, 0, 0]; let nr = 0; const fl = Math.sin(S.now * 17) * .5 + .5;
    Q4.identity();
    if (S.built) for (const sd of S.sd) {
      const cells = GW * sd.gh, frost = sd.frost > 0 ? Math.min(1, sd.frost) : 0;
      for (let c = 0; c < GW; c++) {
        const tr = topRow(sd, c);
        for (let r = 0; r < sd.gh; r++) {
          const i = r * GW + c, m = sd.mat[i];
          if (m >= 1 && m <= 3) {
            if (sd.pulse[i] > 0) sd.pulse[i] = Math.max(0, sd.pulse[i] - dt * 6); if (sd.born[i] > 0) sd.born[i] = Math.max(0, sd.born[i] - dt);
            const k = Math.max(.001, riseOf(sd, r) * (1 + sd.pulse[i] * .16) * (sd.born[i] > 0 ? easeBack(1 - sd.born[i] / .4) : 1));
            M4.compose(V3.set(cellX(sd.s, c), cellY(r), PZ), Q4, SC3.set(k, k, 1)); im[m].setMatrixAt(n[m], M4);
            const f = sd.hp[i] / sd.mx[i], v = (.9 + hash2(c * 3 + sd.s * 17, r * 5) * .16) * (.72 + .28 * f) + sd.pulse[i] * .5;
            if (sd.burn.has(i)) COL.setRGB(v * (1.25 + fl * .5), v * (.62 + fl * .25), v * .32); else if (frost) COL.setRGB(v * (1 - .38 * frost), v * (1 + .12 * frost), v * (1 + .85 * frost)); else COL.setRGB(v, v, v);
            im[m].setColorAt(n[m]++, COL);
            if (f < .99 && S.rise >= 1) { const lv = f <= .5 ? 2 : 1; imc[lv].setMatrixAt(nc[lv]++, M4); }
          } else if (sd.room[i] && (m === CROWN || tr > r)) { const k = Math.max(.001, riseOf(sd, r)); M4.compose(V3.set(cellX(sd.s, c), cellY(r), PZ), Q4, SC3.set(k, k, 1)); S.imr.setMatrixAt(nr++, M4); }
        }
      }
    }
    for (const f of S.fallers) { if (f.m === CROWN) continue; EU.set(0, 0, f.rot); Q4.setFromEuler(EU); M4.compose(V3.set(cellX(f.s, f.c), f.y, PZ), Q4, SC3.set(.96, .96, 1)); im[f.m].setMatrixAt(n[f.m], M4); const v = .8; COL.setRGB(v, v, v); im[f.m].setColorAt(n[f.m]++, COL); }
    for (let m = 1; m <= 3; m++) { im[m].count = n[m]; im[m].instanceMatrix.needsUpdate = true; if (im[m].instanceColor) im[m].instanceColor.needsUpdate = true; }
    for (let l = 1; l <= 2; l++) { imc[l].count = nc[l]; imc[l].instanceMatrix.needsUpdate = true; }
    S.imr.count = nr; S.imr.instanceMatrix.needsUpdate = true;
  }
  // bits of a broken block: they fly, bounce once on the ground and go
  function debris(x, y, m, n, sp) {
    const D = S.deb, cols = MATS[m].deb;
    for (let k = 0; k < n; k++) { const i = D.next; D.next = (D.next + 1) % DEB_N; D.x[i] = x + rnd(-.35, .35); D.y[i] = y + rnd(-.35, .35); D.z[i] = PZ + rnd(-.8, 1.2); D.vx[i] = rnd(-1, 1) * (sp || 4); D.vy[i] = rnd(1, 6); D.vz[i] = rnd(-.5, 1.5); D.life[i] = rnd(.7, 1.4); D.size[i] = rnd(.16, .34); D.rot[i] = rnd(0, 6); COL.set(pick(cols)); S.imd.setColorAt(i, COL); }
    S.imd.instanceColor.needsUpdate = true;
  }
  function drawDebris(dt) {
    const D = S.deb;
    for (let i = 0; i < DEB_N; i++) {
      if (D.life[i] <= 0) { if (D.live[i]) { D.live[i] = 0; M4.makeScale(0, 0, 0); S.imd.setMatrixAt(i, M4); } continue; }
      D.live[i] = 1; D.life[i] -= dt; D.vy[i] -= GRAV * dt; D.x[i] += D.vx[i] * dt; D.y[i] += D.vy[i] * dt; D.z[i] += D.vz[i] * dt; D.rot[i] += dt * 7;
      const gy = groundY(D.x[i]) + .1; if (D.y[i] < gy && D.vy[i] < 0) { D.y[i] = gy; D.vy[i] *= -.35; D.vx[i] *= .6; }
      const s = D.size[i] * Math.min(1, Math.max(0, D.life[i]) * 3); EU.set(D.rot[i], D.rot[i] * .7, D.rot[i] * 1.3); Q4.setFromEuler(EU); M4.compose(V3.set(D.x[i], D.y[i], D.z[i]), Q4, SC3.set(s, s, s)); S.imd.setMatrixAt(i, M4);
    }
    S.imd.instanceMatrix.needsUpdate = true;
  }
  // a ring that opens facing the camera (a blast, a shield taking a hit)
  function ring(x, y, r, col, life) { const R = S.rings[S.ringN = (S.ringN + 1) % S.rings.length]; R.m.position.set(x, y, PZ + 1.6); R.m.material.color.set(col); R.m.visible = true; R.t = 0; R.life = life || .35; R.r = r; }
  const dust = (x, y, col, n, sp, size) => G.burst(x, y, PZ + 1.4, col, n, sp || 2.2, size || .13, 7);

  /* ---------- the catapults ---------- */
  function mkCat(p) {
    const g = new T.Group(), base = new T.Mesh(SH.catBase, VOX.MAT), arm = new T.Group(), beam = new T.Mesh(SH.catArm, VOX.MAT), am = new T.Mesh(SH.ammo.roca, VOX.MAT), ice = new T.Mesh(SH.unit, SH.iceM);
    base.castShadow = beam.castShadow = true; arm.position.set(.3, 1.4, 0); arm.add(beam); am.position.set(-2, .34, 0); am.scale.setScalar(.95); arm.add(am);
    ice.scale.set(3.3, 2.7, 2.4); ice.position.set(-.2, 1.3, 0); ice.visible = false; ice.renderOrder = 3;
    const flag = new T.Mesh(SH.unit, A.mat(p.key ? p.col : FORT)); flag.scale.set(.5, .34, .06); flag.position.set(.3, .6, .62);
    g.add(base, arm, ice, flag); g.position.set(p.cx, GY + .03, PZ + .1); g.scale.set(p.dir * 1.05, 1.05, 1.05); root.add(g);
    const bar = new T.Group(), bg = new T.Mesh(SH.plane, SH.barBg), fg = new T.Mesh(SH.planeL, SH.barFg); bg.scale.set(1.5, .2, 1); fg.scale.set(1.42, .12, 1); fg.position.set(-.71, 0, .001); bg.renderOrder = 10; fg.renderOrder = 11; bar.add(bg, fg); bar.position.set(p.cx, GY + .55, PZ + 2.2); bar.visible = false; root.add(bar);
    return { g, arm, am, ice, bar, fg, k: 'roca', rz: .35 };
  }
  function drawCats(dt) {
    const me = myPl();
    for (const p of S.pl) {
      const c = p.cat; if (!c) continue; c.g.visible = p.on; if (!p.on) { c.bar.visible = false; continue; }
      if (p.swing > 0) p.swing = Math.max(0, p.swing - dt * 2.2);
      const load = p.rl > 0 ? clamp(1 - p.cd / p.rl, 0, 1) : 1;
      // thrown: the arm stands up and comes back down as it is loaded again; pulled: it bends a little more
      let rz = p.swing > .55 ? -1.75 : p.cd > 0 ? -1.75 + (1 - Math.pow(1 - load, 2)) * 2.1 : .35 + p.pull * .3;
      if (p.frozen > 0) rz = c.rz;
      c.rz += (rz - c.rz) * Math.min(1, dt * (rz < c.rz ? 40 : 14)); c.arm.rotation.z = c.rz;
      const k = p === me ? (p.armed || 'roca') : 'roca'; if (c.k !== k) { c.k = k; c.am.geometry = SH.ammo[k] || SH.ammo.roca; c.am.material = k === 'fuego' ? SH.fireM : VOX.MAT; }
      c.am.visible = p.cd <= 0 || load > .8; c.am.scale.setScalar((k === 'vaca' ? .7 : .95) * (p.big > 0 ? 1.6 : 1) * (p.cd <= 0 ? 1 : (load - .8) * 5));
      c.ice.visible = p.frozen > 0; if (p.frozen > 0) c.g.position.x = p.cx + Math.sin(S.now * 40) * .015; else c.g.position.x = p.cx;
      c.g.rotation.z = p.swing > .7 ? p.dir * .05 * (p.swing - .7) / .3 : 0;
      c.bar.visible = p === me && p.cd > 0 && S.ph === 'play'; if (c.bar.visible) { c.bar.quaternion.copy(G.camera.quaternion); c.fg.scale.x = Math.max(.001, 1.42 * load); }
    }
  }
  // the heroes stand by their catapult: they pull, throw, cheer and sulk
  function drawHeroes(dt) {
    for (const p of S.pl) {
      const h = p.h; if (!h) continue; h.ring.visible = false; const g = h.g;
      if (p.cheer > 0) p.cheer -= dt; if (p.sad > 0) p.sad -= dt;
      const face = (p.side ? -1 : 1) * (p.pull > 0 ? 1.35 : .8); h.ta = face;
      let aL = 0, aR = 0, lean = 0, hop = 0;
      if (p.frozen > 0) { aL = aR = -.4; lean = Math.sin(S.now * 38) * .03; }
      else if (p.cheer > 0) { aL = aR = -2.9; hop = Math.abs(Math.sin(p.cheer * 9)) * .45; }
      else if (p.sad > 0) { aL = aR = .25; lean = .28; }
      else if (p.swing > 0) { aR = aL = -2.6 * p.swing; lean = .18 * p.swing; }
      else if (p.pull > 0) { aL = aR = -1.2 - p.pull * .5; lean = -.12 - p.pull * .16; }
      else { aL = Math.sin(S.now * 2 + p.idx) * .08; aR = -aL; }
      g.armL.rotation.x = aL; g.armR.rotation.x = aR; g.rotation.x = lean; h.jump = GY + hop;
    }
  }

  /* ---------- the rules. Only the phone that runs the game gets here; what must be seen goes out as events ---------- */
  // src: who is to thank, { pl: player index, pid: the shot }. raw: ice armour does not count.
  function hurt(s, i, dmg, src, raw) {
    const sd = S.sd[s], m = sd.mat[i]; if (!m || S.ph !== 'play' || !(dmg > 0)) return 0;
    if (src && src.pl >= 0 && src.pid > 0 && !S.hitS.has(src.pid)) { S.hitS.add(src.pid); S.pl[src.pl].st.hits++; }
    if (sd.frost > 0 && !raw) dmg = Math.max(1, Math.ceil(dmg / 2));
    if (m === CROWN) return hurtCrown(s, dmg, src);
    const hp = sd.hp[i] - dmg;
    if (hp > 0) { A.ev('hb', s, i, hp); return 1; }
    A.ev('bk', s, i, m, src ? src.pl : -1); credit(src, s, m, i); sd.check = .07; sd.by = src; return 2;
  }
  // no single blow takes more than 2 from a crown
  function hurtCrown(s, dmg, src) {
    const cr = S.sd[s].crown; if (S.ph !== 'play' || cr.hp <= 0) return 0;
    const hp = Math.max(0, cr.hp - Math.min(2, dmg)); if (src && src.pl >= 0 && S.pl[src.pl].side !== s) S.pl[src.pl].st.crown += cr.hp - hp;
    A.ev('cr', s, hp, src ? src.pl : -1, cr.hp - hp);
    if (hp <= 0) endRound(1 - s);
    return hp > 0 ? 1 : 2;
  }
  function credit(src, s, m, i) {
    if (!src || src.pl < 0) return; const p = S.pl[src.pl]; if (p.side === s) return;
    const g = Math.round(MATS[m].gold * goldK(p)); p.gold += g; p.st.gold += g; p.st.blocks++;
    const n = (S.chain.get(src.pid) || 0) + 1; S.chain.set(src.pid, n); if (n > p.st.best) p.st.best = n;
    if (n === 5 || n === 9 || n === 14 || n === 20) A.ev('cb', src.pl, n, r1(cellX(s, i % GW)), r1(cellY((i / GW) | 0)));
  }
  // what no longer hangs from the ground comes down
  function settle(sd) {
    const n = GW * sd.gh, ok = SUP; ok.fill(0); let qn = 0;
    for (let c = 0; c < GW; c++) if (sd.mat[c]) { ok[c] = 1; QQ[qn++] = c; }
    while (qn) {
      const i = QQ[--qn], c = i % GW, r = (i / GW) | 0;
      if (c > 0 && sd.mat[i - 1] && !ok[i - 1]) { ok[i - 1] = 1; QQ[qn++] = i - 1; }
      if (c < GW - 1 && sd.mat[i + 1] && !ok[i + 1]) { ok[i + 1] = 1; QQ[qn++] = i + 1; }
      if (r < sd.gh - 1 && sd.mat[i + GW] && !ok[i + GW]) { ok[i + GW] = 1; QQ[qn++] = i + GW; }
      if (r > 0 && sd.mat[i - GW] && !ok[i - GW]) { ok[i - GW] = 1; QQ[qn++] = i - GW; }
    }
    const list = []; for (let i = 0; i < n; i++) if (sd.mat[i] && !ok[i]) list.push([i, sd.mat[i], sd.mat[i] === CROWN ? sd.crown.hp : sd.hp[i]]);
    if (!list.length) return; const by = sd.by, n0 = S.fallers.length;
    A.ev('fa', sd.s, list);
    for (let k = n0; k < S.fallers.length; k++) S.fallers[k].src = by;
    for (const a of list) if (a[1] !== CROWN) credit(by, sd.s, a[1], a[0]);
  }
  function simFallers(dt, auth) {
    for (let k = S.fallers.length - 1; k >= 0; k--) {
      const f = S.fallers[k]; if (f.delay > 0) { f.delay -= dt; continue; }
      f.vy -= GRAV * dt; f.y += f.vy * dt; f.rot += f.vr * dt;
      const sd = S.sd[f.s], top = topRow(sd, f.c, Math.floor(f.y - GY - .5)), ly = GY + top + 1.5;
      if (f.m === CROWN) sd.crown.y = Math.max(f.y, ly);
      if (f.y > ly) continue;
      S.fallers.splice(k, 1); const x = cellX(f.s, f.c);
      if (f.m === CROWN) { if (auth) { A.ev('cs', f.s, (top + 1) * GW + f.c); hurtCrown(f.s, 2, f.src); } else sd.crown.fall = 2; continue; }
      debris(x, ly, f.m, 5, 3); dust(x, ly - .4, MATS[f.m].dust, 6, 2); G.sfx('dc_thud'); if (G.cam.shake < .12) G.cam.shake = .12;
      if (auth && top >= 0 && sd.mat[top * GW + f.c] !== CROWN) hurt(f.s, top * GW + f.c, MATS[f.m].fall, f.src, 1);      // rubble does not hurt a crown: its own fall already did
    }
  }

  /* ---------- shots ---------- */
  // What a shot touches at a point: 0 nothing, 1 out of the field, 2 a shield, 3 a block (HIT.i), 4 the ground or the river.
  function probe(q, x, y) {
    if (x < -5 || x > FW + 5 || y < -3) return 1;
    const sd = S.sd[q.tg];
    if (sd.sh > 0 && !q.noSh) { const dx = (x - sd.cx) / SHA, dy = (y - GY) / sd.shb; if (dy > -.04 && dx * dx + dy * dy < 1) return 2; }
    const c0 = colAt(q.tg, x), r0 = rowAt(y), rr = q.r * .85; let best = -1, bd = rr * rr;
    for (let r = r0 - 1; r <= r0 + 1; r++) { if (r < 0 || r >= sd.gh) continue; for (let c = c0 - 1; c <= c0 + 1; c++) { if (c < 0 || c >= GW) continue; const i = r * GW + c; if (!sd.mat[i] || (q.cells && q.cells.has(i))) continue; const bx = cellX(q.tg, c), by = cellY(r), dx = x - clamp(x, bx - .5, bx + .5), dy = y - clamp(y, by - .5, by + .5), d = dx * dx + dy * dy; if (d < bd) { bd = d; best = i; } } }
    if (best >= 0) { HIT.i = best; return 3; }
    return y - q.r * .7 <= groundY(x) ? 4 : 0;
  }
  const posX = (q, t) => q.x0 + q.vx * t + .5 * q.aw * t * t, posY = (q, t) => q.y0 + q.vy * t - .5 * GRAV * t * t;
  function addProj(id, pi, k, x0, y0, vx, vy, aw, big, sid, tg) {
    const a = AMMO[k], p = S.pl[pi], m = new T.Mesh(SH.ammo[k] || SH.ammo.roca, k === 'fuego' || k === 'meteoro' ? SH.fireM : VOX.MAT), sc = (k === 'vaca' ? .9 : 1.12) * (big ? 1.75 : 1);
    m.castShadow = true; m.scale.set(vx < 0 ? -sc : sc, sc, sc); m.position.set(x0, y0, PZ + .2); root.add(m);
    const q = { id, pi, k, tg: tg === undefined ? 1 - p.side : tg, x0, y0, vx, vy, aw, t: 0, r: a.r * (big ? 1.5 : 1), big: big ? 1 : 0, sid, x: x0, y: y0, m, dead: 0, ghost: 0, n: 0, j: 0, bounce: k === 'vaca' ? 2 : 0, bn: 0, budget: k === 'taladro' ? 10 : 0, cells: k === 'taladro' ? new Set() : null, src: pi >= 0 ? { pl: pi, pid: sid } : null, tr: 0, noSh: k === 'meteoro', spin: rnd(4, 8) * (vx < 0 ? 1 : -1), ai: 0 };
    S.proj.push(q); return q;
  }
  function dropProj(q) { root.remove(q.m); const i = S.proj.indexOf(q); if (i >= 0) S.proj.splice(i, 1); }
  // A cow that lands keeps going: a hop forward, lower each time. The same sum on both phones.
  function bounce(q, x, y, t) { const vx = q.vx + q.aw * t; q.x0 = r2(x); q.y0 = r2(y + .25); q.vx = r2(vx * .5 + Math.sign(vx || 1) * 1.5); q.vy = r2(6.5 + q.bounce); q.aw = 0; q.t = 0; q.bounce--; q.bn++; }
  function simProj(q, dt, auth) {
    if (q.dead) { q.dead -= dt; if (q.dead <= 0) dropProj(q); return; }
    if (q.ghost) { q.ghost -= dt; if (q.ghost <= 0) { dropProj(q); return; } }
    const t0 = q.t, sp = hyp(q.vx + q.aw * t0, q.vy - GRAV * t0), n = Math.max(1, Math.ceil(sp * dt / .22));
    for (let j = 1; j <= n; j++) {
      const t = t0 + dt * j / n, x = posX(q, t), y = posY(q, t);
      if (auth && q.pi >= 0 && q.k !== 'moneda') for (const z of S.prizes) if (!z.got && hyp(x - z.x, y - z.y) < z.r + q.r) grant(z, q);
      if (q.k === 'paras' && auth && q.vy - GRAV * t <= 0) { openParas(q, x, y); return; }
      const h = probe(q, x, y); if (!h) continue;
      q.x = x; q.y = y; q.t = t;
      if (auth) { if (impact(q, h, x, y, t)) return; if (q.t !== t) return; continue; }       // went through, or bounced and starts again
      if (h === 1) { dropProj(q); return; }
      if (q.k === 'taladro' && h === 3) continue;
      if (q.k === 'vaca' && q.bounce > 0 && h !== 2 && !(h === 4 && groundY(x) < 0)) { bounce(q, x, y, t); return; }
      q.dead = 1.2; q.m.visible = false; if (h === 3 || h === 4) dust(x, y, '#e8e3d0', 3, 1.5, .1);   // the real thing comes from the other phone
      return;
    }
    q.t = t0 + dt; q.x = posX(q, q.t); q.y = posY(q, q.t);
  }
  const endProj = (q, x, y, how) => A.ev('px', q.id, r2(x), r2(y), how);
  // A shot lands (true: it is over).
  function impact(q, h, x, y, t) {
    const tg = q.tg, sd = S.sd[tg], src = q.src, big = q.big ? 2 : 1, own = q.pi >= 0 ? S.pl[q.pi] : null;
    if (h === 1) { endProj(q, x, y, 0); return true; }
    if (h === 2) { for (const p of S.pl) if (p.side === tg && p.on) p.st.saved++; endProj(q, x, y, 3); return true; }
    const water = h === 4 && groundY(x) < 0, i = HIT.i;
    switch (q.k) {
      case 'bomba': explode(tg, x, y, AMMO.bomba.rad * (1 + .22 * (own ? card(own, 'pol') : 0)) * (q.big ? 1.35 : 1), src, big, h === 3 && sd.mat[i] === CROWN); endProj(q, x, y, 2); return true;
      case 'fuego': if (h === 3) hurt(tg, i, big, src); ignite(tg, x, y, 1.75 * (q.big ? 1.4 : 1), src); endProj(q, x, y, water ? 9 : 5); return true;
      case 'hielo': if (h === 3) hurt(tg, i, big, src); if (!water) chill(tg, x, y, q.big); endProj(q, x, y, water ? 9 : 6); return true;
      case 'taladro':
        if (h === 3 && sd.mat[i] === CROWN) hurt(tg, i, 2, src, 1);
        else if (h === 3) { const hp0 = sd.hp[i], d = Math.min(hp0, q.budget); q.budget -= d; q.cells.add(i); hurt(tg, i, d, src, 1); if (q.budget > 0 && d >= hp0) { A.ev('dr', r2(x), r2(y)); return false; } }
        endProj(q, x, y, water ? 9 : 1); return true;
      case 'vaca':
        if (h === 3) hurt(tg, i, (q.bounce >= 2 ? 4 : q.bounce === 1 ? 3 : 2) * big, src);
        if (q.bounce > 0 && !water) { bounce(q, x, y, t); A.ev('bo', q.id, q.x0, q.y0, q.vx, q.vy, q.bn); return false; }
        endProj(q, x, y, water ? 9 : 7); return true;
      case 'moneda': if (h === 3) { hurt(tg, i, 1, src); if (own) { own.gold += 3; own.st.gold += 3; } } endProj(q, x, y, 8); return true;
      case 'meteoro': if (h === 3) { const c = i % GW; hurt(tg, i, 3, null, 1); if (c > 0 && sd.mat[i - 1] !== CROWN) hurt(tg, i - 1, 1, null, 1); if (c < GW - 1 && sd.mat[i + 1] !== CROWN) hurt(tg, i + 1, 1, null, 1); } endProj(q, x, y, 2); return true;
      default: if (h === 3) hurt(tg, i, (AMMO[q.k].dmg + (q.k === 'roca' && own ? card(own, 'roca') : 0)) * big, src); endProj(q, x, y, h === 3 ? 1 : water ? 9 : 4); return true;
    }
  }
  // is the crown in the open as seen from a point? (a wall in between keeps a blast away from it)
  function crownSeen(sd, x, y) {
    const cr = sd.crown, tx = cellX(sd.s, cr.c), ty = cr.y, n = Math.ceil(hyp(tx - x, ty - y) / .3);
    for (let k = 1; k < n; k++) { const c = colAt(sd.s, x + (tx - x) * k / n), r = rowAt(y + (ty - y) * k / n); if (c < 0 || c >= GW || r < 0 || r >= sd.gh) continue; const m = sd.mat[r * GW + c]; if (m && m !== CROWN) return false; }
    return true;
  }
  function explode(tg, x, y, rad, src, big, direct) {
    const sd = S.sd[tg], c0 = colAt(tg, x), r0 = rowAt(y), R = Math.ceil(rad) + 1;
    for (let r = r0 - R; r <= r0 + R; r++) { if (r < 0 || r >= sd.gh) continue; for (let c = c0 - R; c <= c0 + R; c++) { if (c < 0 || c >= GW) continue; const i = r * GW + c; if (!sd.mat[i]) continue; const d = hyp(cellX(tg, c) - x, cellY(r) - y); if (d > rad + .2) continue; if (sd.mat[i] === CROWN) { if (direct || crownSeen(sd, x, y)) hurt(tg, i, direct ? 2 : 1, src); continue; } hurt(tg, i, (d < .8 ? 4 : d < 1.45 ? 2 : 1) * big, src); } }
  }
  function ignite(tg, x, y, rad, src) {
    const sd = S.sd[tg], L = [];
    for (let i = 0; i < GW * sd.gh; i++) if (sd.mat[i] === 1 && !sd.burn.has(i) && hyp(cellX(tg, i % GW) - x, cellY((i / GW) | 0) - y) < rad) { sd.burn.set(i, { n: 4, src }); L.push(i); }
    if (L.length) A.ev('ig', tg, L);
  }
  function burnTick(sd) {
    const n = GW * sd.gh;
    for (const [i, b] of Array.from(sd.burn)) {
      if (sd.mat[i] !== 1) { sd.burn.delete(i); continue; } b.n--; const c = i % GW;
      for (const j of [i - 1, i + 1, i - GW, i + GW]) { if (j < 0 || j >= n || (j === i - 1 && c === 0) || (j === i + 1 && c === GW - 1)) continue; if (sd.mat[j] === 1 && !sd.burn.has(j) && Math.random() < .3) sd.burn.set(j, { n: 3, src: b.src }); }
      hurt(sd.s, i, 1, b.src, 1); if (b.n <= 0 || sd.mat[i] !== 1) sd.burn.delete(i);
    }
  }
  const freeze = (p, dur) => { if (!p.on) return; p.frozen = Math.max(p.frozen, dur); p.queue = null; A.ev('fz', p.idx, r1(p.frozen)); };
  // an ice ball: it always chills the rival's catapults a little, and a lot when it lands by them
  function chill(tg, x, y, big) { if (tg ? x < FW / 2 + 2 : x > FW / 2 - 2) return; for (const p of S.pl) if (p.side === tg && p.on) freeze(p, (Math.abs(x - p.cx) < 3.2 && y < GY + 4.5 ? 5.5 : 3) * (big ? 1.4 : 1)); }
  // three sappers jump out at the top of the arc and float down to chip at whatever they land on
  function openParas(q, x, y) {
    const wv = r2(S.wind * .4), vx = q.vx + q.aw * q.t;
    for (let j = 0; j < (q.big ? 5 : 3); j++) A.ev('sa', S.nid++, q.tg, q.pi, r2(x), r2(y), r2(vx * .45 + (j - 1) * 1.5), wv, q.sid);
    endProj(q, x, y, 10);
  }
  const sapX = (z, t) => z.x0 + z.vx * Math.min(t, 1.3) + z.wv * t, sapY = (z, t) => z.y0 - 2.7 * t;
  function stepSaps(dt) {
    for (const z of S.saps.slice()) {
      const sd = S.sd[z.tg];
      if (!z.st) {
        const x = sapX(z, z.t), y = sapY(z, z.t), c = colAt(z.tg, x);
        if (sd.sh > 0) { const dx = (x - sd.cx) / SHA, dy = (y - GY) / sd.shb; if (dx * dx + dy * dy < 1) { A.ev('sx', z.id, 1); continue; } }
        if (c >= 0 && c < GW) { const tr = topRow(sd, c); if (tr >= 0 && y <= cellY(tr) + .95) { z.wt = .5; A.ev('sw', z.id, c, tr); continue; } }
        if (y <= groundY(x) + .45 || x < -3 || x > FW + 3) A.ev('sx', z.id, 0);
      } else {
        z.wt -= dt; if (z.wt > 0) continue; z.wt = .85;
        let i = z.r * GW + z.c; if (!sd.mat[i]) { const tr = topRow(sd, z.c, z.r); if (tr < 0) { A.ev('sx', z.id, 0); continue; } A.ev('sw', z.id, z.c, tr); i = tr * GW + z.c; }
        hurt(z.tg, i, 1, z.src, 1); A.ev('sk', z.id); if (--z.n <= 0) A.ev('sx', z.id, 2);
      }
    }
  }

  /* ---------- prizes in the air ---------- */
  function spawnPrize() {
    const id = S.nid++;
    if (Math.random() < .3) { const d = Math.random() < .5 ? 1 : -1; A.ev('pz', id, 1, d > 0 ? -3 : FW + 3, r1(rnd(10.5, 14.5)), d * 5.2, 0); }
    else A.ev('pz', id, 0, r1(rnd(21, 29)), -1.5, r2(S.wind * .2), r1(rnd(8.5, 13)));
  }
  function prizePos(z) { if (z.kind) { z.x = z.x0 + z.vx * z.t; z.y = z.y0 + Math.sin(z.t * 2.2) * .7; } else { z.x = z.x0 + z.vx * z.t; z.y = Math.min(z.top, z.y0 + 2.6 * z.t) + Math.sin(z.t * 1.7) * .25 + Math.max(0, z.t - 16) * 5; } }
  function grant(z, q) {
    const p = S.pl[q.pi], k2 = card(p, 'ima') ? 2 : 1; z.got = 1; p.st.prizes++;
    const giveSp = n => { const k = pick(SPECIALS); p.sp[k] += n; return k; };
    if (z.kind) { p.gold += 30 * k2; p.st.gold += 30 * k2; A.ev('pg', z.id, p.idx, 'esp', giveSp(k2), k2); return; }
    const r = Math.random();
    if (r < .3) { const g = 60 * k2; p.gold += g; p.st.gold += g; A.ev('pg', z.id, p.idx, 'oro', '', g); }
    else if (r < .52) { p.turbo = 8 * k2; if (p.cd > 0) { p.cd *= .5; p.rl *= .5; } A.ev('pg', z.id, p.idx, 'turbo', '', 8 * k2); }
    else if (r < .85) A.ev('pg', z.id, p.idx, 'esp', giveSp(2 * k2), 2 * k2);
    else { p.big += k2; A.ev('pg', z.id, p.idx, 'gig', '', k2); }
  }

  /* ---------- what a player can do ---------- */
  function launch(p, ang, pow, k) { const v = VMIN + (VMAX - VMIN) * clamp(pow, 0, 1), wf = AMMO[k].wf * (card(p, 'vel') ? .25 : 1); return [r2(p.cx + p.dir * .6), LAUNCH_Y, r2(Math.cos(ang) * v * p.dir), r2(Math.sin(ang) * v), r2(S.wind * wf)]; }
  const fanOf = (p, k) => k === 'triple' ? (card(p, 'aba') ? 5 : 3) : 1;
  // n: the number the other phone gave its shot; ff: how long ago it left there
  function hostFire(p, ang, pow, k, n, ff) {
    if (S.ph !== 'play' || A.wait > 0 || !p.on || p.frozen > 0 || p.cd > .3) return false;
    ang = clamp(+ang || 0, .05, 1.52); pow = clamp(+pow || 0, 0, 1);
    if (!AMMO[k] || k === 'moneda' || k === 'meteoro') k = 'roca';
    if (k === 'bomba' && p.cdB > .3) k = 'roca'; else if (k === 'triple' && p.cdT > .3) k = 'roca'; else if (AMMO[k].sp && !(p.sp[k] > 0)) k = 'roca';
    if (k === 'bomba') p.cdB = AMMO.bomba.cd * (1 - .25 * card(p, 'pol')); else if (k === 'triple') p.cdT = AMMO.triple.cd; else if (AMMO[k].sp) { p.sp[k]--; p.st.sp++; }
    const big = p.big > 0 ? 1 : 0; if (big) p.big--;
    p.cd = p.rl = reload(p); p.st.shots++; p.fireT = S.t; if (p.armed === k) p.armed = null;
    const sid = S.nid++, m = fanOf(p, k);
    for (let j = 0; j < m; j++) { const L = launch(p, ang + (j - (m - 1) / 2) * .075, pow, k); A.ev('fi', S.nid++, p.idx, k, L[0], L[1], L[2], L[3], L[4], n || 0, j, big, sid, ff || 0); }
    return true;
  }
  const deny = (p, msg) => { if (!p.ai) A.ev('dn', p.idx, msg); return false; };
  function doRepair(p) {
    const sd = S.sd[p.side], c = cost(p, 'rep'); if (S.ph !== 'play' || p.cdR > 0) return false; if (p.gold < c) return deny(p, 'Te falta oro para reparar');
    const list = rebuild(sd, 4 + 2 * card(p, 'alb')); if (!list.length) return deny(p, 'No hay nada que reparar');
    p.gold -= c; p.cdR = 4; p.st.reps++; sd.nRep++; A.ev('rp', sd.s, list, p.idx); return true;
  }
  function doShield(p) {
    const sd = S.sd[p.side], c = cost(p, 'esc'); if (S.ph !== 'play') return false;
    if (sd.sh > 0 || sd.shCd > 0) return deny(p, 'El escudo todavía se está cargando'); if (p.gold < c) return deny(p, 'Te falta oro para el escudo');
    const dur = 5 + 2 * card(p, 'esc'); p.gold -= c; p.st.shields++; sd.nSh++; sd.shCd = dur + 9; A.ev('sd', sd.s, dur, p.idx); return true;
  }
  function doPower(p) {
    if (S.ph !== 'play' || p.cdP > 0 || !p.key || p.frozen > 0) return false; p.cdP = POWER_CD * (1 - .3 * card(p, 'pod')); p.st.sp++;
    const e = S.sd[1 - p.side], rd = S.round, sid = -(S.nid++);
    if (p.key === 'lucho') { A.ev('pw', p.idx, 0); for (let j = 0; j < 11; j++) later(.4 + j * .14, () => { if (S.ph !== 'play' || S.round !== rd) return; const c = clamp(Math.round(e.crown.c + gauss() * 3.4), 0, GW - 1); A.ev('fi', S.nid++, p.idx, 'moneda', r2(cellX(e.s, c) + rnd(-.3, .3)), 20, 0, -7, 0, 0, 1, 0, sid, 0); }); }
    else { A.ev('pw', p.idx, 1); for (const q of S.pl) if (q.side !== p.side) freeze(q, 5.5); A.ev('fr', p.side, 12); }
    return true;
  }
  // put back up to n blocks, the ones nearest to the crown first and only those that would stay up
  function rebuild(sd, n) {
    const cr = sd.crown, cand = [], list = [];
    for (let i = 0; i < GW * sd.gh; i++) if (!sd.mat[i] && sd.orig[i]) cand.push(i);
    const far = i => hyp((i % GW) - cr.c, cellY((i / GW) | 0) - cr.y); cand.sort((a, b) => far(a) - far(b));
    const has = i => i >= 0 && i < NC && (sd.mat[i] || list.includes(i));
    for (let pass = 0; pass < 3 && list.length < n; pass++) for (const i of cand) { if (list.length >= n) break; if (list.includes(i)) continue; const c0 = i % GW; if (i < GW || has(i - GW) || (c0 > 0 && has(i - 1)) || (c0 < GW - 1 && has(i + 1))) list.push(i); }
    return list.map(i => [i, sd.orig[i], MATS[sd.orig[i]].hp + (sd.orig[i] > 1 ? sd.plus : 0)]);
  }

  /* ---------- rounds, cards and, for two, the fortress and its phases ---------- */
  function newRound(n, first) {
    S.round = n; S.time = 0; S.sudden = 0; S.metI = 2.4; S.metT = 1.5; S.windT = rnd(9, 13); S.pzT = rnd(6, 9); S.bossT = 16; S.chain.clear(); S.hitS.clear(); S.sched.length = 0; S.over = null; for (const sd of S.sd) sd.nRep = sd.nSh = 0;
    const lay = ROUNDS[(n - 1 + S.rot) % 3], lays = S.coop ? ['clasico', PHASES[Math.min(2, n - 1)]] : [lay, lay], plus = [0, 0], cmax = [6, 6];
    for (const p of S.pl) { if (!p.key) continue; plus[p.side] += card(p, 'mur'); cmax[p.side] += 2 * card(p, 'cor'); }
    if (S.coop) { cmax[1] = [6, 8, 10][Math.min(2, n - 1)]; plus[1] = n >= 3 ? 1 : 0; S.pl[3].on = n >= 2; for (const p of S.pl) if (!p.key) p.slowK = [1.9, 1.7, 1.55][Math.min(2, n - 1)] * (p.ai.D === AI.hard ? .93 : 1); }
    for (const p of S.pl) {
      p.cd = p.rl = 1; p.frozen = 0; p.cdB = 5; p.cdT = 2.5; p.cdR = 0; p.armed = null; p.turbo = 0; p.big = 0; p.queue = null; p.cdP = first ? 18 : Math.min(p.cdP, 18); p.picked = 0;
      if (first || !(S.coop && p.key)) { p.gold = 40; for (const k of SPECIALS) p.sp[k] = 0; }                // in the mode for two the heroes keep their gold and ammo from phase to phase
      for (let j = 0; j < 2 * card(p, 'ars'); j++) p.sp[pick(SPECIALS)]++;
      if (p.lost) { p.gold += 60; p.sp[pick(SPECIALS)]++; p.lost = 0; }
      if (p.ai) { p.ai.wait = rnd(1.2, 2.4); p.ai.n = 0; p.ai.key = ''; }
    }
    A.ev('ph', first ? 'play' : 'intro', { n, lays, plus, cmax, w: pick([-2, -1, 1, 2]), first: first ? 1 : 0, keep: S.coop && !first ? 1 : 0, t: 2.8, on: S.pl.map(p => p.on ? 1 : 0) });
    if (S.coop && !first) { const sd = S.sd[0], L = rebuild(sd, 18); if (L.length) A.ev('rp', 0, L, -1); A.ev('hl', 0, sd.crown.max); }      // a breather between phases: the masons patch the castle up and the crown is whole again
  }
  function endRound(w) {
    if (S.ph !== 'play') return; S.ph = 'end'; let over;
    if (S.coop) over = w === 1 || S.round >= 3; else { S.wins[w]++; over = S.wins[w] >= 2; for (const p of S.pl) p.lost = p.side !== w ? 1 : 0; }
    S.over = over ? { w } : null;
    A.ev('ph', 'end', { w, wins: S.wins.slice(), t: 3.4, over: over ? 1 : 0 });
  }
  function startCards() {
    const opts = S.pl.map(p => { if (!p.key) return null; const L = CARDK.filter(k => card(p, k) < CARDS[k].max), o = []; while (o.length < 3 && L.length) o.push(L.splice((Math.random() * L.length) | 0, 1)[0]); return o; });
    for (const p of S.pl) p.picked = 0;
    A.ev('ph', 'cards', { opts, t: 16 });
  }
  function takeCard(p, i) { const o = S.opts && S.opts[p.idx]; if (S.ph !== 'cards' || p.picked || !o || !o[i]) return; p.picked = 1; p.cards[o[i]] = card(p, o[i]) + 1; A.ev('pk', p.idx, o[i]); }
  function finish(w) {
    if (S.done) return; S.done = 1;
    A.finish({ w, wins: S.wins.slice(), coop: S.coop ? 1 : 0, ph: S.round, t: Math.round(S.total), st: S.pl.map(p => { const s = p.st; return [s.shots, s.hits, s.blocks, s.best, s.crown, s.prizes, Math.round(s.gold), s.reps, s.shields, s.saved, s.sp]; }) });
  }
  // the fortress has no hero: now and then it calls a few meteors on the castle of the two (a shield stops them)
  function boss(dt) {
    if (S.round < 2 || (S.bossT -= dt) > 0) return; S.bossT = S.round >= 3 ? rnd(20, 26) : rnd(24, 30);
    const sd = S.sd[0], rd = S.round, n = S.round >= 3 ? 4 : 3; A.ev('bs');
    for (let j = 0; j < n; j++) later(1.6 + j * .35, () => { if (S.ph !== 'play' || S.round !== rd) return; const c = clamp(Math.round(sd.crown.c + gauss() * 3), 0, GW - 1); A.ev('mt', S.nid++, 0, r2(cellX(0, c) + rnd(-.2, .2)), 1); });
  }

  /* ---------- the machine ---------- */
  const AI = {
    easy: { sa: .1, sv: .085, wait: [1.5, 2.8], smart: .15, bomb: .2, tri: .25, sp: .3, shield: 0, rep: .12, pow: .15, prize: 0 },
    normal: { sa: .068, sv: .056, wait: [.9, 1.9], smart: .45, bomb: .45, tri: .35, sp: .5, shield: .22, rep: .35, pow: .45, prize: .12 },
    hard: { sa: .028, sv: .022, wait: [.15, .7], smart: 1, bomb: .9, tri: .6, sp: .9, shield: .7, rep: .85, pow: 1, prize: .4 }
  }, ANG = [.42, .6, .8, 1, 1.2];
  const brain = diff => ({ D: (diff && typeof diff === 'object' ? diff : AI[diff]) || AI.normal, wait: 2, n: 0, key: '', defT: .5, repT: 3 });
  const TQ = { tg: 0, r: .36, noSh: false, cells: null }, TR = { h: 0, i: -1, x: 0, y: 0 };
  // where a shot would land if nothing changes
  function trace(tg, x0, y0, vx, vy, aw, r, t0) {
    TQ.tg = tg; TQ.r = r;
    for (let t = t0 || 0; t < 6;) { const x = x0 + vx * t + .5 * aw * t * t, y = y0 + vy * t - .5 * GRAV * t * t, h = probe(TQ, x, y); if (h) { TR.h = h; TR.i = HIT.i; TR.x = x; TR.y = y; return TR; } t += Math.max(.006, .24 / hyp(vx + aw * t, vy - GRAV * t)); }
    TR.h = 0; return TR;
  }
  // the speed that takes a shot thrown at angle a to a point dx ahead and dy up, with the wind pushing awf
  function solve(dx, dy, a, awf) {
    let d = dx, v = 0; const ca = Math.cos(a), ta = Math.tan(a);
    for (let k = 0; k < 3; k++) { const den = 2 * ca * ca * (d * ta - dy); if (den <= .01 || d <= 0) return 0; v = Math.sqrt(GRAV * d * d / den); const tf = d / (v * ca); d = dx - .5 * awf * tf * tf; }
    return v;
  }
  function botShoot(p) {
    const b = p.ai, D = b.D, e = S.sd[1 - p.side], lx = p.cx + p.dir * .6, cr = e.crown;
    let k = 'roca'; const own = SPECIALS.filter(x => p.sp[x] > 0);
    if (own.length && Math.random() < D.sp) k = pick(own); else if (p.cdB <= 0 && Math.random() < D.bomb) k = 'bomba'; else if (p.cdT <= 0 && Math.random() < D.tri) k = 'triple';
    const aw = S.wind * AMMO[k].wf * (card(p, 'vel') ? .25 : 1), z = S.prizes.length && Math.random() < D.prize ? S.prizes.find(q => !q.got && q.t > 2) : null;
    let best = null, key;
    if (z) { const a = .95, tx = z.x + z.vx * 1.1, v = solve((tx - lx) * p.dir, z.y - LAUNCH_Y, a, aw * p.dir); if (v) best = { a, v }; key = 'pz' + z.id; }
    if (!best) {
      const tx = cellX(e.s, cr.c), ty = cr.y, L = []; key = 'c' + cr.c + '|' + Math.round(cr.y);
      for (const a0 of ANG) {
        const a = a0 + rnd(-.03, .03), v = solve((tx - lx) * p.dir, ty - LAUNCH_Y, a, aw * p.dir); if (!v || v > VMAX || v < VMIN) continue;
        const R = trace(e.s, lx, LAUNCH_Y, Math.cos(a) * v * p.dir, Math.sin(a) * v, aw, AMMO[k].r); let sc = -40;
        if (R.h === 3) sc = e.mat[R.i] === CROWN ? 100 : 60 - hyp(cellX(e.s, R.i % GW) - tx, cellY((R.i / GW) | 0) - ty) * 7 - e.hp[R.i] * 1.5; else if (R.h === 2) sc = -20;
        L.push({ a, v, sc });
      }
      if (L.length) { L.sort((x, y) => y.sc - x.sc); best = Math.random() < D.smart ? L[0] : pick(L); } else best = { a: .8, v: 21 };
    }
    if (b.key === key) b.n++; else { b.key = key; b.n = 0; }
    const kk = Math.max(.55, 1 - b.n * .1), a = clamp(best.a + gauss() * D.sa * kk, .08, 1.5), v = clamp(best.v * (1 + gauss() * D.sv * kk), VMIN, VMAX);
    hostFire(p, a, (v - VMIN) / (VMAX - VMIN), k, 0, 0);
  }
  function think(p, dt) {
    const b = p.ai, D = b.D, sd = S.sd[p.side];
    if ((b.defT -= dt) <= 0) {
      b.defT = .25;
      // a shield when something is about to land by the crown
      if (D.shield && sd.sh <= 0 && sd.shCd <= 0 && p.gold >= cost(p, 'esc')) for (const q of S.proj) {
        if (q.tg !== p.side || q.noSh || q.dead || (q.ai & (1 << p.idx))) continue; q.ai |= 1 << p.idx; if (Math.random() > D.shield * (q.k === 'moneda' ? .15 : 1)) continue;
        const R = trace(p.side, q.x0, q.y0, q.vx, q.vy, q.aw, q.r, q.t);
        if (R.h === 3 && ((q.k !== 'roca' && q.k !== 'triple') || hyp(cellX(p.side, R.i % GW) - cellX(p.side, sd.crown.c), cellY((R.i / GW) | 0) - sd.crown.y) < 2.6)) { doShield(p); break; }
      }
      if ((b.repT -= .25) <= 0) { b.repT = rnd(2, 4); const lostK = 1 - blocksOf(sd) / sd.n0; if (p.cdR <= 0 && p.gold >= cost(p, 'rep') && (lostK > .18 || sd.crown.hp < sd.crown.max) && Math.random() < D.rep) doRepair(p); }
      if (p.key && p.cdP <= 0 && p.frozen <= 0 && Math.random() < D.pow * .12) doPower(p);
    }
    if (p.cd > 0 || p.frozen > 0) return;
    if ((b.wait -= dt) > 0) return; b.wait = rnd(D.wait[0], D.wait[1]);
    if (S.sd[1 - p.side].sh > .6 && Math.random() < D.smart) { b.wait = .3; return; }
    botShoot(p);
  }
  const tickPl = (p, dt) => { if (p.cd > 0) p.cd -= dt; if (p.frozen > 0) p.frozen -= dt; if (p.cdB > 0) p.cdB -= dt; if (p.cdT > 0) p.cdT -= dt; if (p.cdP > 0) p.cdP -= dt; if (p.cdR > 0) p.cdR -= dt; if (p.turbo > 0) p.turbo -= dt; };
  function step(dt) {
    const raw = dt; if (S.slow > 0) dt *= .3;
    for (let i = S.sched.length - 1; i >= 0; i--) if (S.sched[i].t <= S.t) { const f = S.sched[i].f; S.sched.splice(i, 1); f(); }
    if (S.ph === 'play') {
      S.time += dt; S.total += dt;
      for (const p of S.pl) { if (!p.on) continue; tickPl(p, dt); p.gold += dt * 2.2 * goldK(p); if (p.ai && S.ph === 'play') think(p, dt); }
      for (const sd of S.sd) {
        if (sd.sh > 0 && (sd.sh -= dt) <= 0) A.ev('sd', sd.s, 0, -1);
        if (sd.shCd > 0) sd.shCd -= dt; if (sd.frost > 0) sd.frost -= dt;
        if (sd.check > 0 && (sd.check -= dt) <= 0) settle(sd);
        if (sd.burn.size && (sd.burnT -= dt) <= 0) { sd.burnT = .9; burnTick(sd); }
      }
      stepSaps(dt);
      if ((S.windT -= dt) <= 0) { let w; do w = Math.round(rnd(-5, 5)); while (Math.abs(w - S.wind) < 2); S.windT = rnd(11, 17); A.ev('wi', w); }
      if ((S.pzT -= dt) <= 0) { S.pzT = rnd(12, 18); if (S.prizes.length < 2) spawnPrize(); }
      for (const z of S.prizes.slice()) if (!z.got && (z.kind ? z.x < -4 || z.x > FW + 4 : z.t > 19)) A.ev('pe', z.id);
      if (!S.sudden && S.time >= ROUND_T) A.ev('su');
      if (S.sudden && (S.metT -= dt) <= 0) { S.metT = S.metI; S.metI = Math.max(.7, S.metI * .93); const c = (Math.random() * GW) | 0; for (const s of Math.random() < .5 ? [0, 1] : [1, 0]) A.ev('mt', S.nid++, s, r2(cellX(s, c) + rnd(-.2, .2)), 0); }      // the same column on both castles; which one lands first is a coin toss
      if (S.coop) boss(dt);
    } else if (S.ph === 'end') { if ((S.pt -= raw) <= 0) { if (S.over) finish(S.over.w); else startCards(); } }
    else if (S.ph === 'cards') {
      S.pt -= raw; let all = true;
      for (const p of S.pl) { if (!S.opts[p.idx]) continue; if (!p.picked && p.ai && S.pt < 14.5) takeCard(p, (Math.random() * 3) | 0); if (!p.picked) all = false; }
      const lim = A.net || S.coop ? 1.5 : .9; if (all && S.pt > lim) S.pt = lim;      // with two people, a moment to read what the other one took
      if (S.pt <= 0) { for (const p of S.pl) if (S.opts[p.idx] && !p.picked) takeCard(p, (Math.random() * S.opts[p.idx].length) | 0); newRound(S.round + 1); }
    } else if (S.ph === 'intro') { if ((S.pt -= raw) <= 0) A.ev('ph', 'play', { t: 0 }); }
  }

  /* ---------- what happens on both phones (A.ev): every handler sets whole values, so order and repeats do no harm ---------- */
  const shake = v => { if (G.cam.shake < v) G.cam.shake = v; };
  const sideName = s => { if (S.coop) return s ? 'la fortaleza' : 'ustedes'; const p = S.pl[s]; return p.ai && !A.net ? 'la máquina' : p.name; };
  function clearAir() { for (const q of S.proj) root.remove(q.m); S.proj.length = 0; for (const z of S.prizes.slice()) dropPrize(z); for (const z of S.saps) root.remove(z.g); S.saps.length = 0; S.fallers.length = 0; }
  function dropPrize(z) { root.remove(z.m); if (z.kind) G.disposeObj(z.m); const i = S.prizes.indexOf(z); if (i >= 0) S.prizes.splice(i, 1); }
  function shotFx(p) { G.sfx('dc_shot'); dust(p.cx + p.dir * .6, LAUNCH_Y - .2, '#e8e3d0', 4, 1.6, .1); if (p === myPl()) shake(.09); }
  const EVH = {
    // a round or phase is laid out; the fight starts; someone took it; the cards come out
    ph(ph, d) {
      d = d || {}; S.ph = ph; S.pt = d.t || 0;
      if (ph === 'intro' || d.first) {
        S.round = d.n; S.time = 0; S.sudden = 0; S.wind = FX.wind = d.w; clearAir();
        for (const sd of S.sd) if (!(d.keep && !sd.s && S.built)) { sd.kept = 0; setLay(sd, d.lays[sd.s], d.plus[sd.s], d.cmax[sd.s]); } else { const up = d.plus[0] - sd.plus; if (up > 0) for (let i = 0; i < NC; i++) if (sd.mat[i] > 1 && sd.mat[i] !== CROWN) { sd.hp[i] += up; sd.mx[i] += up; } sd.kept = 1; sd.plus = d.plus[0]; sd.crown.max = Math.max(sd.crown.max, d.cmax[0]); }
        d.on.forEach((v, i) => { if (S.pl[i]) S.pl[i].on = !!v; });
        S.built = true; S.rise = 0; S.focus = null; S.slow = 0; S.opts = null; closeCards(); aim.on = 0;
        for (const p of S.pl) { p.cheer = p.sad = p.swing = 0; p.queue = null; }
        if (!d.first) { $('#arcToasts').innerHTML = ''; A.banner(S.coop ? 'Fase ' + d.n + ' de 3' : 'Ronda ' + d.n, LAY[d.lays[1]].name); G.sfx('dc_round'); }
      } else if (ph === 'play') { A.banner('¡Fuego!', ''); G.sfx('wave'); }
      else if (ph === 'end') {
        S.wins = d.wins; S.lastW = d.w; const me = myPl(), mine = me && me.side === d.w;
        for (const p of S.pl) { if (p.side === d.w) p.cheer = 3.4; else p.sad = 3.4; p.queue = null; } cheerGuards(d.w); aim.on = 0;
        if (S.coop) A.banner(d.w === 0 ? (d.over ? '¡Fortaleza conquistada!' : '¡Fase superada!') : '¡Cayó su corona!', d.w === 0 && !d.over ? 'Viene una más dura' : '');
        else A.banner(mine ? (d.over ? '¡Ganaste el duelo!' : '¡Ronda para ti!') : (d.over ? 'Duelo para ' : 'Ronda para ') + sideName(d.w), d.wins[0] + ' — ' + d.wins[1]);
        G.sfx(mine ? 'level' : 'ko');
      } else if (ph === 'cards') { S.opts = d.opts; S.myPick = -1; cardSheet(); }
    },
    // a shot leaves. n, j: the number its own phone gave it, and which of the fan it is
    fi(id, pi, k, x0, y0, vx, vy, aw, n, j, big, sid, ff) {
      const p = S.pl[pi], me = myPl();
      if (n && p === me && A.net === 'guest') { const g = S.proj.find(q => q.ghost && q.n === n && q.j === j); if (g) { g.ghost = 0; g.id = id; g.sid = sid; g.x0 = x0; g.y0 = y0; g.vx = vx; g.vy = vy; g.aw = aw; if (g.k !== k) { g.k = k; g.m.geometry = SH.ammo[k] || SH.ammo.roca; g.r = AMMO[k].r; g.bounce = 0; g.cells = null; } return; } }
      const q = addProj(id, pi, k, x0, y0, vx, vy, aw, big, sid); q.t = A.host() ? ff || 0 : S.lat;
      if (k !== 'moneda' && j === 0 && p) { p.swing = 1; shotFx(p); }
    },
    // a shot ends. how: 0 lost, 1 on a block, 2 a blast, 3 on a shield, 4 on the ground, 5 fire, 6 ice, 7 the cow is done, 8 a coin, 9 into the river, 10 the sappers jump
    px(id, x, y, how) {
      const q = S.proj.find(z => z.id === id), sd = q ? S.sd[q.tg] : null; if (q) dropProj(q);
      if (how === 1) { dust(x, y, '#e8e3d0', 4, 2, .1); shake(.08); }
      else if (how === 2) { G.fxKit.flash(x, y, PZ + 1.5, 2.2, 0xffc83d, .26); ring(x, y, 2.6, 0xffe27a, .32); dust(x, y, '#ff8a2a', 14, 5, .17); dust(x, y, '#55575f', 10, 3.5, .15); G.sfx('dc_bomb'); shake(.45); }
      else if (how === 3) { if (sd) { sd.shHit = 1; if (Math.random() < .5) say(sd.s, ['¡Ja!', '¡Ni cosquillas!', '¡Rebotó!', '¡Gracias por la roca!']); } ring(x, y, 1.6, 0xffffff, .3); dust(x, y, '#dff1ff', 8, 3, .1); G.sfx('dc_ping'); }
      else if (how === 4) { dust(x, y, '#b9a27a', 7, 2.4, .12); G.sfx('dc_thud'); }
      else if (how === 5) { dust(x, y, '#ff7a1a', 12, 3.5, .15); dust(x, y, '#ffc83d', 6, 2.5, .12); G.sfx('dc_fire'); }
      else if (how === 6) { dust(x, y, '#bfeeff', 14, 3.6, .14); ring(x, y, 2.2, 0xbfeeff, .35); G.sfx('dc_pop'); }
      else if (how === 7) { dust(x, y, '#ffffff', 10, 3, .14); G.ui.float('¡Muuu!', x, y + .8, PZ + 1.3, ''); G.sfx('dc_moo'); }
      else if (how === 8) { dust(x, y, '#ffe27a', 5, 2.4, .1); G.sfx('coinhit'); }
      else if (how === 9) { G.burst(x, -.1, PZ + 1, '#8fd4ff', 12, 3.4, .13, 9); G.sfx('dc_splash'); if (q && q.pi >= 0 && Math.random() < .4) say(q.tg, ['¡Al agua!', '¿Pescaste algo?', '¡Casi le das al pez!']); }
      else if (how === 10) { dust(x, y, '#e8e3d0', 8, 2.6, .12); G.sfx('dc_pop'); }
    },
    bo(id, x0, y0, vx, vy, bn) {
      const q = S.proj.find(z => z.id === id); dust(x0, y0, '#ffffff', 6, 2.4, .12); G.sfx('dc_moo'); shake(.18); if (!q || A.host()) return;
      if (q.bn < bn) { q.bn = bn; q.bounce--; q.t = S.lat; } q.x0 = x0; q.y0 = y0; q.vx = vx; q.vy = vy; q.aw = 0; q.dead = 0; q.m.visible = true;
    },
    dr(x, y) { G.sfx('dc_drill'); dust(x, y, '#ffc83d', 5, 3, .1); },
    hb(s, i, hp) { const sd = S.sd[s], m = sd.mat[i]; if (!m || m === CROWN) return; sd.hp[i] = hp; sd.pulse[i] = 1; dust(cellX(s, i % GW), cellY((i / GW) | 0), MATS[m].dust, 5, 2.2); G.sfx(MATS[m].snd); shake(.1); duckGuards(s); },
    bk(s, i, m, pi) {
      const sd = S.sd[s], x = cellX(s, i % GW), y = cellY((i / GW) | 0), p = S.pl[pi]; if (sd.mat[i] !== CROWN) { sd.mat[i] = 0; sd.hp[i] = 0; } sd.burn.delete(i);
      debris(x, y, m, 7, 4.5); dust(x, y, MATS[m].dust, 9, 3); G.sfx('dc_break'); shake(.2); duckGuards(s);
      if (p && p.side !== s) G.ui.float('+' + Math.round(MATS[m].gold * goldK(p)), x, y + .4, PZ + 1.3, 'gold');
    },
    fa(s, list) {
      const sd = S.sd[s]; let k = 0;
      for (const a of list) { const i = a[0], c = i % GW, r = (i / GW) | 0; if (a[1] === CROWN) { sd.crown.fall = 1; sd.crown.i = -1; sd.crown.c = c; if (sd.mat[i] === CROWN) sd.mat[i] = 0; } else if (sd.mat[i] !== CROWN) { sd.mat[i] = 0; sd.hp[i] = 0; } sd.burn.delete(i); S.fallers.push({ s, c, y: cellY(r), m: a[1], hp: a[2], vy: 0, rot: 0, vr: rnd(-2.5, 2.5), delay: .03 * k++, src: null }); }
      G.sfx('dc_fall'); shake(Math.min(.5, .15 + list.length * .03)); duckGuards(s); if (list.length >= 5) say(s, ['¡Se nos cae el castillo!', '¡Albañil!', '¡Eso no estaba en el contrato!', '¡Agárrense!']);
    },
    cs(s, i) { const sd = S.sd[s], cr = sd.crown; S.fallers = S.fallers.filter(f => !(f.s === s && f.m === CROWN)); sd.mat[i] = CROWN; cr.i = i; cr.c = i % GW; cr.y = cellY((i / GW) | 0); cr.fall = 0; dust(cellX(s, cr.c), cr.y - .4, '#ffd766', 8, 2.5); G.sfx('dc_thud'); },
    cr(s, hp, pi, lost) {
      const sd = S.sd[s], cr = sd.crown, was = hp + lost, x = cellX(s, cr.c), y = cr.y, me = myPl(); cr.hp = hp; cr.hit = 1; sd.hurtT = .6;
      if (hp < was) { G.ui.float('−' + (was - hp), x, y + .9, PZ + 1.3, 'combo'); dust(x, y, '#ffd766', 10, 3.2, .12); G.sfx('dc_crown'); shake(.3); if (me && me.side === s) vig('red', .3); cheerGuards(1 - s); if (hp > 0) say(1 - s, ['¡Toma!', '¡En toda la corona!', '¡Así se hace!', '¡Otra, otra!', '¡Qué puntería!']); }
      if (hp <= 0) { if (cr.i >= 0 && sd.mat[cr.i] === CROWN) sd.mat[cr.i] = 0; cr.i = -1; S.fallers = S.fallers.filter(f => !(f.s === s && f.m === CROWN)); debris(x, y, CROWN, 16, 7); dust(x, y, '#fff3b0', 26, 5, .16); ring(x, y, 5, 0xffe27a, .6); G.sfx('dc_crownbreak'); shake(.8); S.slow = 1.1; S.focus = { x, y, t: 2.6 }; vig('white', .12); }
    },
    hl(s, hp) { const cr = S.sd[s].crown; cr.hp = hp; dust(cellX(s, cr.c), cr.y, '#7ee06a', 10, 2.5); },
    sd(s, dur) { const sd = S.sd[s]; sd.sh = dur; if (dur > 0) { sd.shHit = 1; G.sfx('dc_shield'); ring(sd.cx, GY + sd.shb * .45, sd.shb * .9, 0xffffff, .5); } else G.sfx('dc_pop'); },
    fz(pi, dur) { const p = S.pl[pi]; if (!p) return; p.frozen = dur; p.queue = null; G.sfx('freeze'); dust(p.cx, GY + 1.4, '#bfeeff', 14, 3, .14); if (p === myPl()) { vig('ice', .4); A.toast('¡Tu catapulta se congeló!', 'bad'); } },
    fr(s, dur) { S.sd[s].frost = dur; },
    rp(s, list, pi) {
      const sd = S.sd[s];
      for (const a of list) { const i = a[0]; if (sd.mat[i] === CROWN) continue; sd.mat[i] = a[1]; sd.hp[i] = sd.mx[i] = a[2]; sd.born[i] = .4; dust(cellX(s, i % GW), cellY((i / GW) | 0), '#ffffff', 3, 1.6, .1); }
      G.sfx('dc_repair'); G.ui.float('+' + list.length + ' bloques', sd.cx, GY + sd.gh * .55, PZ + 1.4, 'life');
    },
    ig(s, L) { const sd = S.sd[s]; for (const i of L) if (!sd.burn.has(i)) sd.burn.set(i, { n: 4, src: null }); G.sfx('dc_fire'); },
    wi(w) { S.wind = FX.wind = w; S.windFx = .6; G.sfx('dc_wind'); },
    su() { S.sudden = 1; A.banner('¡Muerte súbita!', 'Llueven meteoros sobre los dos castillos'); G.sfx('dc_alarm'); },
    bs() { A.toast('¡La fortaleza llama a los meteoros! Un escudo los para', 'bad'); G.sfx('dc_alarm'); },
    mt(id, tg, x, blk) { const q = addProj(id, -1, 'meteoro', x, 22, 0, -11, 0, 0, 0, tg); q.noSh = !blk; q.t = A.host() ? 0 : S.lat; G.sfx('dc_meteor'); },
    // prizes: 0 a balloon with a gift, 1 the mail bird
    pz(id, kind, x0, y0, vx, top, t) {
      if (S.prizes.some(z => z.id === id)) return; let m;
      if (kind) { m = VOX.ENEMY.bird('#f4f4ee', '#8fc0ff', '#f4f4ee', '#ffb13d', .085, [[0, -1.8, .6, 2.6, 1.8, 2.6, '#b3352b'], [0, -2.1, .6, 2.9, .5, 2.9, '#ffc83d']]); m.rotation.y = vx > 0 ? 1.57 : -1.57; } else m = new T.Mesh(SH.ammo.balloon, VOX.MAT);
      m.traverse(o => { if (o.isMesh) o.castShadow = true; }); root.add(m); const z = { id, kind, x0, y0, vx, top, t: t || 0, x: x0, y: y0, r: kind ? .75 : .9, m, got: 0, gone: 0 }; prizePos(z); m.position.set(z.x, z.y, PZ + .3); S.prizes.push(z);
    },
    pg(id, pi, what, k, n) {
      const z = S.prizes.find(q => q.id === id), p = S.pl[pi], me = myPl();
      const txt = what === 'oro' ? '+' + n + ' oro' : what === 'turbo' ? '¡Recarga turbo!' : what === 'gig' ? '¡Tiro gigante!' : '+' + n + ' ' + AMMO[k].name;
      if (z) { G.ui.float(txt, z.x, z.y + .7, PZ + 1.3, 'gold'); dust(z.x, z.y, z.kind ? '#ffffff' : '#ff5a4a', 14, 3.5, .13); G.sfx(z.kind ? 'dc_squawk' : 'dc_pop'); dropPrize(z); }
      if (p && p === me) {
        G.sfx('dc_prize'); vig('gold', .2); if (what === 'esp') { if (!A.host()) p.sp[k] += n; if (!p.armed) p.armed = k; }
        A.toast(what === 'esp' ? AMMO[k].name + ' ×' + n + ': ' + AMMO[k].tip : what === 'turbo' ? 'Recarga turbo: disparas el doble de rápido un rato' : what === 'gig' ? 'Tiro gigante: tu próximo disparo pega el doble a los bloques' : 'Premio: +' + n + ' de oro', 'good');
      }
    },
    pe(id) { const z = S.prizes.find(q => q.id === id); if (z) dropPrize(z); },
    pw(pi, kind) { const p = S.pl[pi]; if (!p) return; p.cheer = 1.5; A.banner(kind ? '¡Ventisca!' : '¡Lluvia de monedas!', kind ? p.name + ' congela la catapulta rival y enfría sus muros' : p.name + ' hace llover su fortuna'); G.sfx(kind ? 'freeze' : 'rain'); vig(kind ? 'ice' : 'gold', .35); },
    // the sappers of a "Paracas" shot: out, on a block, a blow, gone
    sa(id, tg, pi, x0, y0, vx, wv, sid) { const g = new T.Group(), b = new T.Mesh(SH.ammo.sapper, VOX.MAT), ch = new T.Mesh(SH.ammo.chute, VOX.MAT); b.castShadow = true; g.add(b, ch); g.scale.setScalar(1.15); g.position.set(x0, y0, PZ + .4); root.add(g); S.saps.push({ id, tg, pi, x0, y0, vx, wv, t: A.host() ? 0 : S.lat, st: 0, c: 0, r: 0, n: 5, wt: 0, g, ch, b, hit: 0, src: { pl: pi, pid: sid } }); },
    sw(id, c, r) { const z = S.saps.find(q => q.id === id); if (!z) return; z.st = 1; z.c = c; z.r = r; z.ch.visible = false; },
    sk(id) { const z = S.saps.find(q => q.id === id); if (z) z.hit = 1; },
    sx(id, how) { const z = S.saps.find(q => q.id === id); if (!z) return; const x = z.g.position.x, y = z.g.position.y; dust(x, y, '#ffffff', 8, 2.5); if (how === 0) G.ui.float('¡Ups!', x, y + .6, PZ, ''); G.sfx('dc_pop'); root.remove(z.g); S.saps.splice(S.saps.indexOf(z), 1); },
    pk(pi, k) { const p = S.pl[pi]; if (!p) return; p.picked = 1; if (p === myPl()) { G.sfx('dc_card'); cardSheet(); } else if (p.key && (A.net || S.coop)) A.toast(p.name + ' eligió «' + CARDS[k].name + '»', ''); },
    cb(pi, n, x, y) { G.ui.float('¡x' + n + '!', x, y + 1, PZ + 1.4, 'combo'); G.sfx('combo'); },
    dn(pi, msg) { const me = myPl(); if (me && me.idx === pi) { A.toast(msg, 'bad'); G.sfx('error'); } },
    pi(n) { if (A.host() || n !== S.pingN) return; S.lat = clamp(S.lat * .6 + (performance.now() - S.pingT) / 2000 * .4, 0, .2); }
  };

  /* ---------- the sling: drag back anywhere and let go ---------- */
  const aim = { on: 0, id: -1, x0: 0, y0: 0, x: 0, y: 0, ok: 0, bad: 0, ang: 0, pow: 0, tick: 0, last: 0, lx: 0, ly: 0 };
  function readAim(p) {
    const dx = (aim.x0 - aim.x) * p.dir, dy = aim.y - aim.y0, len = hyp(dx, dy), LM = clamp(Math.min(innerWidth, innerHeight) * .4, 96, 170);
    aim.ok = 0; aim.bad = 0; if (len < 14) return;
    if (dx < 0 && (dy < 0 || -dx > dy * .7)) { aim.bad = 1; return; }                    // dragged towards the rival: it is the other way round
    aim.ang = clamp(Math.atan2(dy, dx), .07, 1.5); aim.pow = clamp((len - 14) / (LM - 14), 0, 1); aim.ok = 1;
  }
  function padIn(type, e) {
    const p = myPl(); if (!S || !p) return;
    if (type === 'down') { if (aim.on || A.paused || S.ph !== 'play' || p.ai) return; aim.on = 1; aim.id = e.pointerId; aim.x0 = aim.x = e.clientX; aim.y0 = aim.y = e.clientY; aim.ok = aim.bad = 0; aim.tick = 0; p.queue = null; hintEl.classList.remove('on'); S.hintT = -1.5; return; }
    if (!aim.on || e.pointerId !== aim.id) return;
    aim.x = e.clientX; aim.y = e.clientY; readAim(p);
    if (type === 'move') { const st = Math.round(aim.pow * 14); if (aim.ok && st !== aim.tick) { aim.tick = st; pullF = aim.pow; G.sfx('dc_pull'); if (st % 2 === 0) kit.buzz(4); } return; }
    aim.on = 0; if (e.type === 'pointercancel' || A.paused) return;
    if (aim.bad) { A.toast('Al revés: arrastra hacia atrás, como una resortera', ''); G.sfx('error'); return; }
    if (aim.ok) { aim.last = 1; aim.lx = aim.x - aim.x0; aim.ly = aim.y - aim.y0; release(p, r3(aim.ang), r3(aim.pow)); }
  }
  // let go: the shot leaves now, or as soon as the catapult is loaded again
  function release(p, ang, pow) { if (S.ph !== 'play') return; if (A.wait > 0 || p.cd > 0 || p.frozen > 0) { p.queue = { ang, pow }; return; } fireNow(p, ang, pow); }
  function fireNow(p, ang, pow) {
    p.queue = null; S.shots++; hintEl.classList.remove('on'); let k = p.armed || 'roca';
    if (k === 'bomba' && p.cdB > 0) k = 'roca'; else if (k === 'triple' && p.cdT > 0) k = 'roca'; else if (AMMO[k].sp && !(p.sp[k] > 0)) k = 'roca';
    if (A.net !== 'guest') { hostFire(p, ang, pow, k, 0, 0); return; }
    // the other phone decides what it hits, but the shot leaves here at once
    const n = ++p.seq, m = fanOf(p, k), big = p.big > 0 ? 1 : 0;
    for (let j = 0; j < m; j++) { const L = launch(p, ang + (j - (m - 1) / 2) * .075, pow, k), q = addProj(-n * 10 - j, p.idx, k, L[0], L[1], L[2], L[3], L[4], big, 0); q.ghost = 1.5; q.n = n; q.j = j; }
    p.swing = 1; shotFx(p); if (k === 'bomba') p.cdB = AMMO.bomba.cd * (1 - .25 * card(p, 'pol')); else if (k === 'triple') p.cdT = AMMO.triple.cd; else if (AMMO[k].sp) p.sp[k]--;
    if (big) p.big--; p.cd = p.rl = reload(p); p.fireT = S.t; if (p.armed === k) p.armed = null;
    A.cmd('f', { a: ang, p: pow, k, n, l: r2(S.lat) });
  }
  function drawAim() {
    const p = myPl(), show = aim.on && p && S.ph === 'play' && !A.over && !A.paused;
    aimEl.classList.toggle('on', !!show); for (const q of S.pl) if (q !== p || !show) q.pull = q.ai && q.cd <= 0 && q.frozen <= 0 && S.ph === 'play' ? clamp(1 - q.ai.wait / .6, 0, 1) : 0;
    if (!show) { S.dots.visible = false; return; }
    const dx = aim.x - aim.x0, dy = aim.y - aim.y0, len = hyp(dx, dy), c = aimEl.children;
    c[0].style.width = len + 'px'; c[0].style.transform = `translate(${aim.x0}px,${aim.y0}px) rotate(${Math.atan2(dy, dx)}rad)`; c[1].style.transform = `translate(${aim.x0}px,${aim.y0}px)`; c[2].style.transform = `translate(${aim.x}px,${aim.y}px)`;
    c[3].style.left = aim.x + 'px'; c[3].style.top = aim.y + 'px'; c[3].textContent = aim.ok ? Math.round(aim.pow * 100) + ' %' : aim.bad ? '¡Al revés!' : '';
    aimEl.classList.toggle('last', !!aim.last); if (aim.last) c[4].style.transform = `translate(${aim.x0 + aim.lx}px,${aim.y0 + aim.ly}px)`;       // where the thumb let go last time: aim from there
    aimEl.classList.toggle('bad', !!aim.bad); p.pull = aim.ok ? .15 + aim.pow * .85 : 0; S.dots.visible = !!aim.ok; if (!aim.ok) return;
    let k = p.armed || 'roca'; if (!AMMO[k]) k = 'roca';
    const L = launch(p, aim.ang, aim.pow, k), D = S.dots.children, tt = .44 * (1 + .6 * card(p, 'cat'));
    for (let j = 0; j < D.length; j++) { const t = (j + 1) / D.length * tt, s = .2 - j * .008; D[j].position.set(L[0] + L[2] * t + .5 * L[4] * t * t, L[1] + L[3] * t - .5 * GRAV * t * t, PZ + 1.6); D[j].scale.set(s, s, s); }
  }

  /* ---------- the cards between rounds ---------- */
  const closeCards = () => { if ($('#arcSheet .dcCards') && !A.over) A.sheet(null); };
  function cardSheet() {
    const me = myPl(), o = S.opts && me && S.opts[me.idx]; if (!o || A.over) return;
    const mine = CARDK.filter(k => card(me, k)).map(k => CARDS[k].name + (me.cards[k] > 1 ? ' ×' + me.cards[k] : '')).join(' · ');
    const why = S.coop ? 'Se viene la fase ' + (S.round + 1) : 'Antes de la ronda ' + (S.round + 1) + (me.side !== undefined && S.lastW !== undefined && S.lastW !== me.side ? ' · te toca una ayudita: oro y una munición especial' : '');
    A.sheet(`<div class="dcCards"><h2>Elige una carta<small>${why}</small></h2><p>Te la quedas todo el duelo.</p><div class="cards3">${o.map((k, i) => `<button data-o="dcc${i}"${S.myPick === i ? ' class="on"' : ''}${S.myPick < 0 && me.picked ? ' disabled' : ''}>${CARDS[k].name}<small>${CARDS[k].d}</small></button>`).join('')}</div><p class="mine">${S.myPick >= 0 || me.picked ? 'Lista. Esperando a que empiece la ronda…' : 'Si no eliges, te toca una al azar.'}</p>${mine ? '<p class="mine">Ya tienes: ' + mine + '</p>' : ''}</div>`);
  }

  /* ---------- every frame ---------- */
  const TRAIL = { fuego: '#ff9a2a', hielo: '#bfeeff', bomba: '#6a6e7a', moneda: '#ffe27a', meteoro: '#ff7a1a', vaca: '#ffffff', taladro: '#ffc83d' };
  function drawProj(q, dt) {
    const m = q.m, vx = q.vx + q.aw * q.t, vy = q.vy - GRAV * q.t; m.position.set(q.x, q.y, PZ + .2);
    if (q.k === 'taladro') m.rotation.z = Math.atan2(vy, Math.abs(vx)) * (vx < 0 ? -1 : 1); else if (q.k === 'vaca') m.rotation.z += dt * 3.5 * (vx < 0 ? 1 : -1); else if (q.k === 'moneda') m.rotation.y += dt * 9; else m.rotation.z += q.spin * dt;
    if ((q.tr -= dt) <= 0) { q.tr = .045; G.burst(q.x, q.y, PZ + .2, TRAIL[q.k] || '#f2efe6', 1, .3, q.big ? .17 : .1, 0); if (q.k === 'fuego' || q.k === 'meteoro') G.burst(q.x, q.y, PZ + .3, '#ffc83d', 1, .8, .12, -2); }
  }
  function view(dt) {
    const raw = dt, auth = A.host(), me = myPl(); if (S.slow > 0) { S.slow -= raw; dt *= .3; }
    S.t += dt; if (S.focus) S.focus.t -= raw;
    if (!auth) { if (S.ph === 'play') { S.time += dt; for (const p of S.pl) tickPl(p, dt); } for (const sd of S.sd) { if (sd.sh > 0) sd.sh -= dt; if (sd.frost > 0) sd.frost -= dt; } }
    for (const q of S.proj.slice()) { simProj(q, dt, auth); if (!q.dead && q.m.parent) drawProj(q, dt); }
    simFallers(dt, auth);
    for (const z of S.prizes.slice()) {
      z.t += dt; prizePos(z); z.m.position.set(z.x, z.y, PZ + .3);
      if (z.kind) { const a = Math.sin(z.t * 16) * .7; z.m.wingL.rotation.z = a; z.m.wingR.rotation.z = -a; } else z.m.rotation.z = Math.sin(z.t * 1.7) * .08;
      if (z.gone > 0 && (z.gone -= raw) <= 0) dropPrize(z);
    }
    for (const z of S.saps) {
      z.t += dt; if (z.hit > 0) z.hit -= dt * 4;
      if (z.st) z.g.position.set(cellX(z.tg, z.c), cellY(z.r) + .76, PZ + .7); else z.g.position.set(sapX(z, z.t), sapY(z, z.t), PZ + .4);
      z.g.rotation.z = z.st ? Math.max(0, z.hit) * .5 * (z.tg ? 1 : -1) : Math.sin(z.t * 3) * .15; z.b.position.y = z.st ? Math.abs(Math.sin(z.t * 7)) * .06 : 0;
    }
    if ((S.flameT -= dt) <= 0) { S.flameT = .1; for (const sd of S.sd) for (const i of sd.burn.keys()) G.burst(cellX(sd.s, i % GW) + rnd(-.4, .4), cellY((i / GW) | 0) + rnd(-.3, .4), PZ + 1.4, pick(['#ff7a1a', '#ffc83d', '#ff5a2a']), 1, .9, .15, -4); }
    if (me && !me.ai) {
      if (me.queue && S.ph === 'play' && me.cd <= 0 && me.frozen <= 0) fireNow(me, me.queue.ang, me.queue.pow);
      if (me.was > 0 && me.cd <= 0 && S.ph === 'play') G.sfx('dc_ready'); me.was = me.cd;
      if (!S.shots && S.ph === 'play' && !aim.on && (S.hintT += raw) > 1.2 && S.tut) showHint(me);
    }
    if (!auth && (S.pingAcc += raw) > 2) { S.pingAcc = 0; S.pingN++; S.pingT = performance.now(); A.cmd('pg', { n: S.pingN }); }
  }
  // the hand that shows how to shoot, until the first shot
  function showHint(p) {
    if (hintEl.classList.contains('on')) return; const w = innerWidth, h = innerHeight, x = p.side ? w * .62 : w * .38, y = h * .46, dx = -p.dir * Math.min(120, w * .2), dy = Math.min(90, h * .2);
    hintEl.style.transform = `translate(${x}px,${y}px)`; hintEl.style.setProperty('--hx', dx + 'px'); hintEl.style.setProperty('--hy', dy + 'px');
    hintEl.firstChild.style.width = hyp(dx, dy) + 'px'; hintEl.firstChild.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`; hintEl.classList.add('on');
  }
  // What is only for show. It runs from the camera hook, so it also moves during the countdown.
  function late(dt) {
    S.now += dt; if (S.built && S.rise < 1) S.rise = Math.min(1, S.rise + dt / 1.5);
    if (vigT > 0 && (vigT -= Math.max(dt, .016)) <= 0) vigEl.classList.remove('on');
    if (S.windFx > 0) S.windFx -= dt;
    if ((aim.on || hintEl.classList.contains('on')) && (S.ph !== 'play' || A.over)) { aim.on = 0; hintEl.classList.remove('on'); }
    for (const sd of S.sd) {
      if (sd.hurtT > 0) sd.hurtT -= dt; if (sd.shHit > 0) sd.shHit -= dt * 3;
      const cr = sd.crown, vis = S.built && cr.hp > 0; cr.m.visible = cr.glow.visible = vis;
      if (vis) {
        if (cr.hit > 0) cr.hit = Math.max(0, cr.hit - dt * 2.5);
        const k = Math.max(.001, riseOf(sd, rowAt(cr.y))), x = cellX(sd.s, cr.c);
        cr.m.position.set(x + Math.sin(S.now * 60) * .06 * cr.hit, cr.y - .44 + Math.sin(S.now * 2.4 + sd.s) * .025, PZ + .5); cr.m.scale.setScalar(k * 1.05 * (1 + cr.hit * .25)); cr.m.rotation.y = Math.sin(S.now * 1.3 + sd.s) * .3; cr.m.rotation.z = (1 - cr.hp / cr.max) * .25 * (sd.s ? 1 : -1);
        const g = k * (1.7 + Math.sin(S.now * 3 + sd.s) * .15); cr.glow.position.set(x, cr.y - .05, PZ + .1); cr.glow.scale.set(g, g, 1);
      }
      const dm = sd.dome; dm.visible = sd.sh > 0; if (dm.visible) { const k = 1 + Math.max(0, sd.shHit) * .03; dm.scale.set(SHA * k, sd.shb * k, 2.8); const blink = sd.sh < 1.2 ? .45 + Math.abs(Math.sin(S.now * 12)) * .55 : 1; dm.material.opacity = .17 * blink + Math.max(0, sd.shHit) * .25; sd.rim.material.opacity = .85 * blink; }
    }
    drawBlocks(dt); drawDebris(dt); drawProps(dt); drawCats(dt); drawHeroes(dt); drawAim();
    const w = S.wind, aw = Math.abs(w); S.sock.scale.x = w < 0 ? -1 : 1; S.sock.rotation.z = (w < 0 ? 1 : -1) * ((1 - Math.min(1, aw / 4)) * 1.25 + Math.sin(S.now * (5 + aw * 2)) * .07);
    for (const m of S.streaks) { m.visible = aw >= 1; m.position.x += w * 3.2 * m.userData.v * dt; if (m.position.x > FW + 4) m.position.x = -4; else if (m.position.x < -4) m.position.x = FW + 4; }
    for (const R of S.rings) { if (!R.m.visible) continue; R.t += Math.max(dt, .004); const k = R.t / R.life; if (k >= 1) { R.m.visible = false; continue; } const s = R.r * (.25 + .75 * k); R.m.scale.set(s, s, 1); R.m.material.opacity = .85 * (1 - k); }
    for (const p of S.pl) if (p.crew) { p.crew.visible = p.on; p.crew.position.y = GY + (p.swing > 0 ? Math.sin(p.swing * 3.1) * .3 : 0) + (p.frozen > 0 ? Math.sin(S.now * 40) * .02 : 0); }
  }
  let insB = 66, insT = 0, insN = 0;
  function cam(c, k) {
    if (!S) return; const dt = k >= 1 || A.paused || A.hold ? 0 : k / 5; late(dt);
    const w = innerWidth, h = Math.max(1, innerHeight), asp = w / h, port = asp < 1, me = myPl();
    if (insN++ % 15 === 0) { const a = $('#arcActs').getBoundingClientRect(), i = $('#arcInfo').getBoundingClientRect(); insB = a.height ? h - a.top : 60; if (i.height && Math.round(i.bottom) !== insT) arcEl.style.setProperty('--dcT', (insT = Math.round(i.bottom)) + 'px'); }
    let x0 = 2.2, x1 = FW - 2.2; if (port && me) { if (me.side) x1 = FW - 13.6; else x0 = 13.6; }                 // upright: your catapult and the rival's castle
    let d = Math.max((x1 - x0) / (.4617 * asp), 36), vh = .4617 * d, tx = (x0 + x1) / 2, ty = GY + vh / 2 - (insB + (port ? 40 : 8)) * vh / h;
    if (S.focus && S.focus.t > 0) { const f = S.focus, e = clamp(Math.min(f.t, 2.6 - f.t) / .5, 0, 1), z = port ? .5 : .62; tx += (f.x - tx) * .7 * e; ty += (f.y + 1 - ty) * .6 * e; d *= 1 - (1 - z) * e; }
    const kk = k >= 1 ? 1 : Math.min(1, k * 1.5); c.yaw = 0; c.pitch = .1; c.tz = PZ; c.zoom += (d / c.base - c.zoom) * kk; c.tx += (tx - c.tx) * kk; c.ty += (ty - c.ty) * kk;
  }

  /* ---------- what the screen says ---------- */
  function hud() {
    if (!S) return ''; const me = myPl();
    if (S.ph === 'cards' && S.opts && !A.paused && !A.over && !A.sheetOpen()) cardSheet();
    if (S.ph !== 'cards' && $('#arcSheet .dcCards') && A.sheetOpen() && !A.over) A.sheet(null);
    const stars = s => S.coop ? '' : `<b class="st">${'★'.repeat(S.wins[s])}<s>${'★'.repeat(Math.max(0, 2 - S.wins[s]))}</s></b>`;
    const chip = s => { const sd = S.sd[s], cr = sd.crown, nm = S.coop ? (s ? 'Fortaleza' : 'Ustedes') : S.pl[s].name; return `<span class="ap ${S.coop && s ? 'boss' : 't' + s}${me && me.side === s ? ' me' : ''}${sd.hurtT > 0 ? ' hurt' : ''}"><small>${esc(nm)}</small>♛${A.hpBar(cr.hp, cr.max)}${stars(s)}</span>`; };
    const w = S.wind, wd = w === 0 ? '·' : (w < 0 ? '◀ ' : '') + Math.abs(w) + (w > 0 ? ' ▶' : '');
    return chip(0) + `<span class="ap${S.sudden ? ' hot' : ''}"><small>${S.coop ? 'Fase ' + S.round + '/3' : 'Ronda ' + S.round}</small>${S.sudden ? '¡Súbita!' : A.clock(ROUND_T - S.time)}</span><span class="ap${S.windFx > 0 ? ' hurt' : ''}"><small>Viento</small><i class="wd">${wd}</i></span><span class="ap gold"><small>Oro</small>${me ? Math.floor(me.gold) : 0}</span>` + chip(1);
  }
  function acts() {
    const p = myPl(); if (!S || !p) return; const sd = S.sd[p.side], play = S.ph === 'play', own = SPECIALS.filter(k => p.sp[k] > 0), spk = p.armed && AMMO[p.armed].sp && p.sp[p.armed] > 0 ? p.armed : own[0];
    if (p.armed && ((p.armed === 'bomba' && p.cdB > 0) || (p.armed === 'triple' && p.cdT > 0) || (AMMO[p.armed].sp && !(p.sp[p.armed] > 0)))) p.armed = null;
    A.act('bomba', { n: p.cdB > 0 ? Math.ceil(p.cdB) : '💣', cd: p.cdB / AMMO.bomba.cd, cls: p.armed === 'bomba' ? 'arm' : '' });
    A.act('triple', { n: p.cdT > 0 ? Math.ceil(p.cdT) : '×' + fanOf(p, 'triple'), cd: p.cdT / AMMO.triple.cd, cls: p.armed === 'triple' ? 'arm' : '' });
    A.act('esp', { name: spk ? AMMO[spk].name : 'Especial', n: spk ? '×' + p.sp[spk] : '—', off: !spk, cls: spk && p.armed === spk ? 'arm' : '' });
    A.act('rep', { n: cost(p, 'rep'), off: !play || p.gold < cost(p, 'rep'), cd: p.cdR / 4 });
    A.act('esc', { n: sd.sh > 0 ? Math.ceil(sd.sh) + ' s' : sd.shCd > 0 ? Math.ceil(sd.shCd) : cost(p, 'esc'), off: !play || sd.sh > 0 || p.gold < cost(p, 'esc'), cd: sd.sh > 0 ? 0 : sd.shCd / 14, cls: sd.sh > 0 ? 'go' : '' });
    A.act('pod', { n: p.cdP > 0 ? Math.ceil(p.cdP) : '★', cd: p.cdP / POWER_CD, cls: p.cdP <= 0 && play && !(p.frozen > 0) ? 'rdy' : '', off: p.frozen > 0 });
    const q = p.queue ? 'Cargando… sale en cuanto esté lista' : p.frozen > 0 ? 'Catapulta congelada: ' + Math.ceil(p.frozen) + ' s' : p.armed ? 'Cargada: ' + AMMO[p.armed].name + (AMMO[p.armed].tip ? ' (' + AMMO[p.armed].tip + ')' : '') : p.turbo > 0 ? 'Recarga turbo: ' + Math.ceil(p.turbo) + ' s' : p.big > 0 ? 'Tiro gigante listo: tu próximo disparo pega el doble' : '';
    A.tip(play && !A.over ? q : '');
  }

  /* ---------- the other phone: what it asks for, and the whole picture now and then ---------- */
  function gridStr(sd) { let s = ''; for (let i = 0; i < GW * sd.gh; i++) { const m = sd.mat[i]; s += m ? (m === CROWN ? 'K' : m + sd.hp[i].toString(36)) : '.'; } return s; }
  function gridSet(sd, s) { let i = 0; for (let j = 0; j < s.length && i < NC; i++) { const ch = s[j++]; if (ch === '.') { sd.mat[i] = 0; sd.hp[i] = 0; } else if (ch === 'K') sd.mat[i] = CROWN; else { const m = +ch, hp = parseInt(s[j++], 36); if (sd.mat[i] !== m) { sd.mat[i] = m; sd.mx[i] = Math.max(hp, MATS[m].hp + (m > 1 ? sd.plus : 0)); } sd.hp[i] = hp; } } }
  function pack() {
    const full = ++S.pk % 3 === 0 || S.time < 1.5 || S.ph !== 'play';
    return [S.ph, S.round, r1(S.time), S.wins[0], S.wins[1], S.wind, S.sudden, r1(S.pt),
      S.sd.map(sd => { const cr = sd.crown; return [sd.lay, sd.plus, cr.i, cr.hp, cr.max, cr.c, r2(cr.y), r1(Math.max(0, sd.sh)), r1(Math.max(0, sd.shCd)), r1(Math.max(0, sd.frost)), Array.from(sd.burn.keys()), full ? gridStr(sd) : 0, sd.nRep, sd.nSh]; }),
      S.pl.map(p => [p.on ? 1 : 0, Math.floor(p.gold), r2(Math.max(0, p.cd)), r2(p.rl), r1(Math.max(0, p.frozen)), r1(Math.max(0, p.cdB)), r1(Math.max(0, p.cdT)), r1(Math.max(0, p.cdP)), r1(Math.max(0, p.cdR)), r1(Math.max(0, p.turbo)), p.big, SPECIALS.map(k => p.sp[k]), CARDK.map(k => card(p, k)).join(''), p.picked ? 1 : 0]),
      S.prizes.filter(z => !z.got).map(z => [z.id, z.kind, z.x0, z.y0, z.vx, z.top, r1(z.t)]), S.ph === 'cards' ? S.opts : 0, r1(S.total), S.lastW === undefined ? -1 : S.lastW];
  }
  function unpack(a) {
    const me = myPl(); S.round = a[1]; S.time = a[2]; S.wins[0] = a[3]; S.wins[1] = a[4]; S.wind = FX.wind = a[5]; S.sudden = a[6]; S.pt = a[7]; S.total = a[12]; if (a[13] >= 0) S.lastW = a[13];
    a[8].forEach((d, s) => {
      const sd = S.sd[s], cr = sd.crown; sd.sh = d[7]; sd.shCd = d[8]; sd.frost = d[9]; sd.nRep = d[12]; sd.nSh = d[13];
      const B = new Set(d[10]); for (const i of Array.from(sd.burn.keys())) if (!B.has(i)) sd.burn.delete(i); for (const i of B) if (!sd.burn.has(i)) sd.burn.set(i, { n: 1, src: null });
      if (!d[11]) { if (S.built) { cr.hp = d[3]; cr.max = d[4]; } return; }
      if (sd.lay !== d[0] || !S.built) { setLay(sd, d[0], d[1], d[4]); if (s) { S.built = true; S.rise = 1; } }          // a phone that came in late, or lost the start of a round
      sd.plus = d[1]; gridSet(sd, d[11]); cr.hp = d[3]; cr.max = d[4];
      if (d[2] >= 0) { cr.i = d[2]; cr.c = d[5]; cr.y = d[6]; cr.fall = 0; if (S.fallers.some(f => f.s === s && f.m === CROWN)) S.fallers = S.fallers.filter(f => !(f.s === s && f.m === CROWN)); } else if (cr.i >= 0) cr.i = -1;
    });
    a[9].forEach((d, i) => {
      const p = S.pl[i]; if (!p) return; p.on = !!d[0]; p.gold = d[1]; p.frozen = d[4]; p.cdP = d[7]; p.cdR = d[8]; p.turbo = d[9]; p.picked = d[13]; CARDK.forEach((k, j) => { p.cards[k] = +d[12][j] || 0; });
      if (p === me && S.t - p.fireT < .6) return;                                         // my own shot left a moment ago: the other phone has not heard of it yet
      p.cd = d[2]; p.rl = d[3]; p.cdB = d[5]; p.cdT = d[6]; p.big = d[10]; d[11].forEach((n, j) => { p.sp[SPECIALS[j]] = n; });
    });
    const ids = new Set(); for (const d of a[10]) { ids.add(d[0]); if (!S.prizes.some(z => z.id === d[0])) EVH.pz(d[0], d[1], d[2], d[3], d[4], d[5], d[6]); }
    for (const z of S.prizes) if (!ids.has(z.id) && !z.gone) z.gone = .4;
    if (a[11] && !S.opts) S.opts = a[11];
    if (S.ph !== a[0]) { S.ph = a[0]; if (a[0] !== 'cards') S.opts = null; }
  }
  function cmd(h, c, d) {
    const p = S.pl[h.key === 'lucho' ? 0 : 1]; if (!p) return;
    if (c === 'f') hostFire(p, d.a, d.p, d.k, d.n | 0, clamp(+d.l || 0, 0, .2));
    else if (c === 'rp') doRepair(p); else if (c === 'sd') doShield(p); else if (c === 'pw') doPower(p); else if (c === 'cd') takeCard(p, d.i | 0); else if (c === 'pg') A.ev('pi', d.n | 0);
  }
  function act(id) {
    const p = myPl(); if (!p || S.ph !== 'play' || p.ai) return;
    if (id === 'bomba' || id === 'triple') { if ((id === 'bomba' ? p.cdB : p.cdT) > 0) { G.sfx('error'); return; } p.armed = p.armed === id ? null : id; G.sfx('click'); }
    else if (id === 'esp') {
      const own = SPECIALS.filter(k => p.sp[k] > 0); if (!own.length) { G.sfx('error'); A.toast('Sin munición especial: dale a un globo o al pájaro cartero', ''); return; }
      const i = own.indexOf(p.armed); p.armed = i < 0 ? own[0] : i + 1 < own.length ? own[i + 1] : null; G.sfx('click');
    } else if (id === 'rep') A.cmd('rp'); else if (id === 'esc') A.cmd('sd'); else if (id === 'pod') { if (p.cdP > 0) G.sfx('error'); else A.cmd('pw'); }
  }

  /* ---------- setting a match up and putting it away ---------- */
  function init(o) {
    shared(); arcEl.classList.add('dc'); verEl.classList.remove('on'); hintEl.classList.remove('on'); aimEl.classList.remove('on'); vigEl.className = ''; aim.on = 0; aim.last = 0; insN = 0;
    const coop = o.mode === 'coop', meKey = o.me === 'yorka' ? 'yorka' : 'lucho', H = G.HERO;
    S = { coop, ph: 'play', pt: 0, round: 1, wins: [0, 0], time: 0, total: 0, t: 0, now: 0, wind: 0, windT: 10, windFx: 0, sudden: 0, metT: 0, metI: 2.4, pzT: 8, bossT: 16, proj: [], fallers: [], prizes: [], saps: [], sched: [], chain: new Map(), hitS: new Set(),
      sd: [], pl: [], nid: 1, lat: .04, pk: 0, built: false, slow: 0, focus: null, opts: null, myPick: -1, over: null, done: 0, rot: (Math.random() * 3) | 0, pingT: 0, pingN: 0, pingAcc: 0, flameT: 0, hintT: 0, shots: 0, tut: true, trash: [], ringN: 0 };
    root = new T.Group(); A.group().add(root);
    // the blocks of both castles, their cracks, the rooms behind and the bits that fly
    const cap = 2 * NC + 64; COL.set(0xffffff); S.im = [null]; S.imc = [null];
    for (let m = 1; m <= 3; m++) { const im = new T.InstancedMesh(SH.block[m], VOX.MAT, cap); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.setColorAt(0, COL); im.count = 0; root.add(im); S.im.push(im); }
    for (let l = 1; l <= 2; l++) { const im = new T.InstancedMesh(SH.crack[l], SH.crackM, cap); im.frustumCulled = false; im.count = 0; im.renderOrder = 1; root.add(im); S.imc.push(im); }
    S.imr = new T.InstancedMesh(SH.room, VOX.MAT, 2 * NC); S.imr.frustumCulled = false; S.imr.receiveShadow = true; S.imr.count = 0; root.add(S.imr);
    S.imd = new T.InstancedMesh(SH.unit, SH.debM, DEB_N); S.imd.frustumCulled = false; S.imd.castShadow = true; M4.makeScale(0, 0, 0); for (let i = 0; i < DEB_N; i++) { S.imd.setMatrixAt(i, M4); S.imd.setColorAt(i, COL); } root.add(S.imd);
    const fa = () => new Float32Array(DEB_N); S.deb = { next: 0, x: fa(), y: fa(), z: fa(), vx: fa(), vy: fa(), vz: fa(), life: fa(), size: fa(), rot: fa(), live: new Uint8Array(DEB_N) };
    S.rings = []; for (let i = 0; i < 5; i++) { const m = new T.Mesh(SH.ring, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .8, depthWrite: false, side: T.DoubleSide })); m.visible = false; m.renderOrder = 4; root.add(m); S.rings.push({ m, t: 0, life: .3, r: 1 }); }
    for (const s of [0, 1]) {
      const sd = mkSide(s), cr = sd.crown; S.sd.push(sd);
      cr.m = new T.Mesh(SH.ammo.crown, VOX.MAT); cr.m.castShadow = true; cr.glow = new T.Mesh(SH.plane, SH.glowM); cr.m.visible = cr.glow.visible = false; root.add(cr.m, cr.glow);
      sd.dome = new T.Mesh(SH.ball, SH.shM[coop && s ? 2 : s]); sd.dome.position.set(sd.cx, GY, PZ); sd.dome.visible = false; sd.dome.renderOrder = 5; root.add(sd.dome);
      sd.rim = new T.Mesh(SH.rim, SH.rimM[coop && s ? 2 : s]); sd.rim.position.z = .56; sd.rim.renderOrder = 6; sd.dome.add(sd.rim);
    }
    // who shoots: the two heroes, and in the mode for two the fortress with its own crews
    S.pl = coop ? [mkPl(0, 0, 15.9, 'lucho', H.lucho.name, H.lucho.col), mkPl(1, 0, 19.8, 'yorka', H.yorka.name, H.yorka.col), mkPl(2, 1, FW - 15.9, null, 'Fortaleza', FORT), mkPl(3, 1, FW - 19.8, null, 'Fortaleza', FORT)]
      : [mkPl(0, 0, 16.9, 'lucho', H.lucho.name, H.lucho.col), mkPl(1, 1, FW - 16.9, 'yorka', H.yorka.name, H.yorka.col)];
    for (const p of S.pl) {
      p.cat = mkCat(p);
      if (p.key) {
        const bot = p.key !== meKey && !A.net, h = A.addHero(p.key, p.side, p.cx - p.dir * 2.05, PZ + 1, { bot, sc: 2.2, jump: GY });
        h.ang = h.ta = p.side ? -.8 : .8; h.g.rotation.order = 'YXZ'; p.h = h; if (bot) { p.ai = brain(coop ? o.mate || 'normal' : o.diff); if (!coop) p.name = 'Máquina'; }
      } else {
        p.ai = brain(o.diff); const g = p.idx === 2 ? VOX.ENEMY.orc() : VOX.ENEMY.goblin(); g.scale.setScalar(p.idx === 2 ? 2.3 : 2.2); g.position.set(p.cx - p.dir * 2, GY, PZ + 1); g.rotation.y = -.85; g.traverse(m => { if (m.isMesh) m.castShadow = true; }); root.add(g); p.crew = g; S.trash.push(g);
      }
    }
    A.my = A.hero(meKey); if (o.auto) myPl().ai = brain(o.auto);                          // auto: the machine also plays for this phone (tests)
    // the dotted start of the shot's path, the windsock, the wind in the air
    S.dots = new T.Group(); for (let j = 0; j < 14; j++) { const m = new T.Mesh(SH.unit, SH.dotM); m.rotation.z = .785; m.renderOrder = 20; S.dots.add(m); } S.dots.visible = false; root.add(S.dots);
    S.sock = new T.Mesh(SH.ammo.sock, VOX.MAT); S.sock.position.set(24.5, 5.74, 5); S.sock.castShadow = true; root.add(S.sock);
    S.streaks = []; for (let j = 0; j < 7; j++) { const m = new T.Mesh(SH.unit, SH.streakM); m.scale.set(1.4 + hash2(j, 1) * 1.6, .05, .05); m.position.set(hash2(j, 2) * FW, 7 + hash2(j, 3) * 9, PZ + 2.4); m.userData.v = .7 + hash2(j, 4) * .7; m.visible = false; root.add(m); S.streaks.push(m); }
    const me = myPl();
    A.setActs([{ id: 'bomba', name: 'Bomba', key: '1', code: 'Digit1' }, { id: 'triple', name: 'Triple', key: '2', code: 'Digit2' }, { id: 'esp', name: 'Especial', key: '3', code: 'Digit3' }, { id: 'rep', name: 'Reparar', key: '4', code: 'Digit4' }, { id: 'esc', name: 'Escudo', key: '5', code: 'Digit5' }, { id: 'pod', name: POWERS[me.key].short, key: '6', code: 'Digit6', cls: me.key === 'lucho' ? 'c0' : 'c1' }]);
    if (A.host()) newRound(1, true);
  }
  function clear() {
    arcEl.classList.remove('dc'); arcEl.style.removeProperty('--dcT'); insT = 0; aimEl.classList.remove('on'); hintEl.classList.remove('on'); verEl.classList.remove('on'); vigEl.className = ''; aim.on = 0; FX.wind = 0;
    if (!S) return;
    for (const im of [S.im[1], S.im[2], S.im[3], S.imc[1], S.imc[2], S.imr, S.imd]) if (im.dispose) im.dispose();
    for (const R of S.rings) R.m.material.dispose();
    for (const g of S.trash) G.disposeObj(g);
    for (const sd of S.sd) for (const g of sd.guards) G.disposeObj(g.g);
    for (const z of S.prizes) if (z.kind) G.disposeObj(z.m);
    S = null; root = null;
  }

  /* ---------- the end: who won and what each one did ---------- */
  const FIG = [[3, 8, 'Demolición total'], [-1, 70, 'Ojo de halcón'], [5, 3, 'Cazapremios'], [4, 6, 'Rompecoronas'], [7, 3, 'Maestro albañil'], [2, 1, 'Mano de piedra']];
  function endView(d) {
    const me = myPl(), r = A.rec('duelo'), coop = !!d.coop, w = d.w, won = coop ? w === 0 : !!me && me.side === w; let rec = false;
    if (coop) { const c = r.coop || (r.coop = { w: 0, l: 0, best: 0 }); if (w === 0) { c.w++; if (!c.best || d.t < c.best) { rec = c.best > 0; c.best = d.t; } } else c.l++; }
    else if (A.o.mode === 'bot') { const b = r.bot || (r.bot = { w: 0, l: 0 }); if (won) b.w++; else b.l++; }
    else { const v = r.vs || (r.vs = { lucho: 0, yorka: 0 }); v[w ? 'yorka' : 'lucho']++; }
    A.saveRec();
    const st = i => d.st[i] || [], acc = i => st(i)[0] ? Math.round(st(i)[1] / st(i)[0] * 100) : 0, two = f => [0, 1].map(i => `<span class="dcv c${i}">${f(i)}</span>`).join('');
    const rows = [['', two(i => esc(S.pl[i].name))], ['Tiros', two(i => st(i)[0])], ['Puntería', two(i => st(i)[0] ? acc(i) + ' %' : '—')], ['Bloques tirados', two(i => st(i)[2])], ['Mejor tiro', two(i => st(i)[3] + (st(i)[3] === 1 ? ' bloque' : ' bloques'))], ['Daño a la corona', two(i => st(i)[4])], ['Premios cazados', two(i => st(i)[5])], ['Oro ganado', two(i => st(i)[6])], ['Reparaciones', two(i => st(i)[7])], ['Tiros parados con escudo', two(i => st(i)[9])]];
    // the star of the duel, with a title for what it did best
    const score = i => st(i)[2] + st(i)[4] * 4 + st(i)[3] * 1.5 + st(i)[5] * 3 + acc(i) / 10, solo = A.o.mode === 'bot' && me, m = solo ? me.idx : score(1) > score(0) ? 1 : 0, val = k => k < 0 ? (st(m)[0] >= 8 ? acc(m) : 0) : st(m)[k], fig = FIG.find(f => val(f[0]) >= f[1]) || FIG[5];
    const sub = coop ? (w === 0 ? 'Las tres fases en ' + A.clock(d.t) : 'Llegaron a la fase ' + d.ph + ' de 3') : 'Rondas: ' + esc(S.pl[0].name) + ' ' + d.wins[0] + ' — ' + d.wins[1] + ' ' + esc(S.pl[1].name);
    const title = coop ? (w === 0 ? '¡Fortaleza conquistada!' : 'La fortaleza resistió') : A.o.mode === 'bot' ? (won ? '¡Ganaste el duelo!' : 'Ganó la máquina') : '¡Ganó ' + esc(S.pl[w].name) + '!';
    rows.push(solo ? ['Tu título', `<span class="c${m}" style="color:${TEAML[m]}">«${fig[2]}»</span>`] : ['Figura del duelo', `<span class="c${m}" style="color:${TEAML[m]}">${esc(S.pl[m].name)}</span> · «${fig[2]}»`], ['', '<button class="btn alt" data-o="dcver" style="padding:6px 14px;font-size:14px;min-height:0">Ver cómo quedó el campo</button>']);
    return { title, sub, rows, rec, win: won };
  }
  function pickIn(o) {
    if (o === 'dcver') { $('#arcOv').classList.add('hidden'); verEl.classList.add('on'); if (S) S.focus = null; return; }
    if (o.indexOf('dcc') === 0) { const me = myPl(); if (!S || !me || S.ph !== 'cards' || S.myPick >= 0 || me.picked) return; S.myPick = +o.slice(3); A.cmd('cd', { i: S.myPick }); cardSheet(); }
  }
  // for the tests: the whole match in a handful of numbers
  function state() {
    if (!S) return null;
    return { ph: S.ph, round: S.round, wins: S.wins.slice(), time: r1(S.time), total: r1(S.total), wind: S.wind, sudden: S.sudden, built: S.built, lat: r3(S.lat), proj: S.proj.length, fallers: S.fallers.length, prizes: S.prizes.length, saps: S.saps.length,
      sd: S.sd.map(sd => ({ lay: sd.lay, blocks: blocksOf(sd), n0: sd.n0, crown: sd.crown.hp, max: sd.crown.max, ci: sd.crown.i, sh: r1(sd.sh), burn: sd.burn.size, grid: gridStr(sd) })),
      pl: S.pl.map(p => ({ name: p.name, side: p.side, on: p.on, ai: !!p.ai, gold: Math.floor(p.gold), cd: r2(p.cd), frozen: r1(p.frozen), cdB: r1(p.cdB), cdT: r1(p.cdT), cdP: r1(p.cdP), armed: p.armed, sp: Object.assign({}, p.sp), cards: Object.assign({}, p.cards), st: Object.assign({}, p.st), cx: p.cx, dir: p.dir })) };
  }

  A.short.duelo = 'Catapultas contra castillos';
  A.reg('duelo', {
    name: 'Duelo de castillos', col: '#ffc83d', map: 'arena_duelo2', go: '¡Fuego!', fixed: true, noHeroBar: true,
    tag: 'Dos castillos de bloques y una catapulta cada quien. Arrastra hacia atrás, suelta y túmbale el castillo al otro hasta romper su corona. A dos rondas ganadas.',
    modes: [{ k: 'bot', name: 'Contra la máquina', sub: 'para practicar' }, { k: 'vs', name: '1 contra 1', net: 1 }, { k: 'coop', name: 'Juntos contra la fortaleza', net: 1 }],
    bots: o => o.mode !== 'vs',
    how: () => [
      '<b>Disparar:</b> pon el dedo donde quieras, arrástralo <b>hacia atrás</b> (como una resortera) y suelta. Entre más lo jalas, más lejos llega. Los puntitos muestran por dónde sale el tiro y el circulito punteado, dónde soltaste la vez pasada.',
      '<b>Ganas la ronda</b> cuando rompes la <b>corona</b> del otro castillo. Gana el duelo quien se lleve <b>2 rondas</b>.',
      'Los bloques que se quedan sin apoyo <b>se caen</b> y rompen lo de abajo: pégale a lo que sostiene. La madera aguanta poco, la piedra más y el hierro mucho. Mientras tenga muros alrededor, a la corona no le llegan las explosiones.',
      '<b>Botones:</b> Bomba (explota en área), Triple (tres rocas en abanico) y Especial (lo que ganes: fuego, hielo, taladro, vaca o paracaidistas). Tócalo y tu siguiente tiro sale con eso.',
      'El <b>oro</b> llega solo y por cada bloque que tiras. Gástalo en <b>Reparar</b> (levanta bloques cerca de tu corona) o en <b>Escudo</b> (una burbuja que para todo unos segundos). Cada vez que compras, lo siguiente cuesta 10 más en esa ronda.',
      'El <b>viento</b> empuja los tiros: mira la manga del río, las banderas y el número de arriba. Cambia cada rato.',
      'Dale a los <b>globos</b> y al <b>pájaro cartero</b>: sueltan oro, recarga turbo, tiro gigante o munición especial.',
      'Tu <b>poder</b> tarda en cargarse: Lucho hace llover monedas sobre el castillo rival; Yorka congela la catapulta rival y enfría sus propios muros para que aguanten más.',
      'Entre rondas cada quien elige <b>1 carta de 3</b> y se la queda todo el duelo. A los 2:30 llega la <b>muerte súbita</b>: llueven meteoros sobre los dos castillos.',
      '<b>Juntos contra la fortaleza:</b> los dos en el mismo castillo, con dos catapultas, contra una fortaleza de la máquina que se pone más dura en cada una de sus 3 fases.'
    ],
    record() {
      const r = A.rec('duelo'), a = [];
      if (r.bot) a.push('Contra la máquina: ' + (r.bot.w || 0) + ' ganadas, ' + (r.bot.l || 0) + ' perdidas');
      if (r.vs) a.push('Entre ustedes: Lucho ' + (r.vs.lucho || 0) + ' — ' + (r.vs.yorka || 0) + ' Yorka');
      if (r.coop) a.push('Contra la fortaleza: ' + (r.coop.w || 0) + ' conquistadas' + (r.coop.best ? ', la más rápida en ' + A.clock(r.coop.best) : '') + ((r.coop.l || 0) ? ', ' + r.coop.l + ' perdidas' : ''));
      return a.join('<br>');
    },
    init, clear, step, view, cam, pad: padIn, act, acts, hud, cmd, ev: EVH, pack, unpack, pick: pickIn, endView, state, raw: () => S
  });
})();
