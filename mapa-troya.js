'use strict';
/* La Guerra de Troya: the first of the special maps (see especial.js). The players hold the gate of Troy; the Achaeans land
   on the beach with their monsters and, at the end, with a wooden present. Everything here is its own: six towers, the
   powers of Lucho and Yorka, the enemies, the bosses, the waves, the gifts, the power of the two and the tune. */
(() => {
  const K = G.KIT, C = G.core, T = THREE, V = VOX, E = V.ENEMY, PC = V.C, { EN, ST, rnd, d2, r2 } = C;
  const BZ = '#d19a4a', BZL = '#e8bd6a', BZD = '#a8742e', GO = PC.gold, GOD = PC.goldD, CR = '#c0392b', TAN = '#d9a982', LIN = '#efe6d2', WD = PC.wood, WDD = PC.woodD, IRON = '#c9ccd4', BLU = '#3b6fd9';
  const MB = ['#f4efe4', '#e6dfcf', '#cfc6b0'];
  const timer = (life, f) => { const m = new T.Mesh(C.unit, new T.MeshBasicMaterial()); m.visible = false; C.addFx(m, life, (o, k) => f(k)); };

  /* ---------- sounds and the tune ---------- */
  K.sfx({
    trJab() { const s = G.synth; s.noise(.22, .16, 3200); s.tone(520, 180, .2, 'triangle', .08); },
    trMuro() { const s = G.synth; s.noise(.18, .25, 700); s.tone(190, 120, .2, 'square', .09); s.tone(880, 660, .12, 'triangle', .05, .05); },
    trEnc() { G.synth.arp([523, 659, 784, 988, 1175, 1568], 'sine', .07, .055, .3); },
    trAte() { const s = G.synth; s.arp([392, 494, 587, 784], 'triangle', .09, .09, .35); s.tone(1175, 1175, .5, 'sine', .04, .3); },
    trEros() { const s = G.synth; s.arp([523, 659, 784, 1047, 1319, 1568, 2093], 'triangle', .11, .07, .4); s.arp([262, 392, 523], 'sine', .12, .2, .8); s.noise(.9, .1, 5000, .1); },
    trLira() { const f = [392, 440, 523, 587, 659][(Math.random() * 5) | 0]; G.synth.tone(f, f, .22, 'triangle', .035); G.synth.tone(f * 1.5, f * 1.5, .18, 'sine', .02, .07); },
    trRayo() { const s = G.synth; s.tone(1600, 140, .16, 'sawtooth', .07); s.noise(.35, .16, 900, .04); },
    trTrampa() { const s = G.synth; s.noise(.5, .3, 500); s.tone(150, 70, .4, 'square', .12); s.arp([330, 294, 262, 196], 'sawtooth', .08, .09, .16); }
  }, { trEros: [40, 40, 90], trTrampa: 60 });
  // An original tune in seven beats (3 + 2 + 2), on a scale that sounds like the eastern shore of the Aegean.
  const MUSIC = { step: .2, wave: 'triangle', bwave: 'sine', vol: .95, bvol: 1.15, hold: .88,
    mel: 'D4:3 F#4:2 G4:2 A4:3 G4:2 F#4:2 Eb4:3 F#4:2 Eb4:2 D4:5 -:2 ' +
      'A4:3 Bb4:2 A4:2 G4:3 F#4:2 G4:2 A4:2 G4:1 F#4:2 Eb4:2 D4:5 -:2 ' +
      'D5:3 C5:2 Bb4:2 A4:3 Bb4:2 A4:2 G4:2 A4:1 G4:2 F#4:2 Eb4:3 D4:4 ' +
      'F#4:2 G4:1 A4:2 Bb4:2 A4:3 G4:2 F#4:2 Eb4:2 F#4:1 Eb4:2 D4:2 D4:5 -:2',
    bass: 'D3:3 A3:2 D3:2 D3:3 A3:2 D3:2 Eb3:3 Bb3:2 Eb3:2 D3:3 A2:2 D3:2 ' +
      'D3:3 A3:2 D3:2 G3:3 D3:2 G3:2 D3:3 A3:2 D3:2 D3:3 A2:2 D3:2 ' +
      'Bb2:3 F3:2 Bb2:2 D3:3 A3:2 D3:2 G3:3 D3:2 G3:2 Eb3:3 Bb2:2 D3:2 ' +
      'D3:3 A3:2 D3:2 D3:3 A3:2 D3:2 Eb3:3 Bb3:2 Eb3:2 D3:3 A2:2 D3:2' };

  /* ---------- people ---------- */
  // A soldier of the war: crested helmet, breastplate, round shield, spear. The Achaeans wear red; Troy wears blue.
  function warrior(o = {}) {
    const helm = o.helm || BZ, crest = o.crest || CR, sp = o.spear || 9.5;
    return V.humanoid({ s: o.s || .05, skin: o.skin || TAN, shirt: o.tunic || LIN, pants: o.skin || TAN, shoes: '#8a5a32', HH: 5.6,
      body(b, L, y) {
        b.push([0, L - 1, 0, 6.3, 1.5, 3.7, o.skirt || '#d8cfb8'], [0, L + .5, 0, 6.2, .7, 3.6, BZD], [0, L + 1.6, 1.75, 4.8, 3, .2, o.chest || BZ],
          [1.6, y + 2.5, 3.05, 1.2, .9, .2, '#111111'], [-1.6, y + 2.5, 3.05, 1.2, .9, .2, '#111111'], [0, y + .8, 3.05, 1.6, .4, .2, '#7a3a30']);
        if (!o.bare) b.push([0, y + 3.7, -.2, 7.5, 2, 6.6, helm], [0, y + 5.6, -.3, 6.7, .7, 6, helm], [3.45, y + .4, .6, .6, 3.4, 3.2, helm], [-3.45, y + .4, .6, .6, 3.4, 3.2, helm], [0, y + 2, 3.2, .8, 2.4, .3, helm],
          [0, y + 6.2, -.5, 1, 1.9, 6.2, crest], [0, y + 8, -1.2, .8, .9, 4, o.crest2 || crest]);
        if (o.extra) o.extra(b, L, y);
      },
      arm(a, side) {
        if (side < 0) { if (o.axe) a.push([0, -5.4, 1.4, .5, .5, 6, WDD], [0, -4.4, 4, .5, 2.6, 2, IRON]); else a.push([0, -5.4, 1.8, .45, .45, sp, WDD], [0, -5.4, 1.8 + sp / 2 + .6, .8, .8, 1.5, IRON]); }
        else a.push([1.25, -5.2, .5, .5, 5, 5, o.shield || BZ], [1.55, -3.6, .5, .25, 1.8, 1.8, o.boss || crest]);
      } });
  }
  const runner = () => V.humanoid({ s: .046, skin: TAN, shirt: '#f4efe4', pants: TAN, shoes: '#c9a45a', TW: 5.2, HH: 5.6,
    body(b, L, y) {
      b.push([0, L - .6, 0, 5.5, 1.2, 3.6, '#f4efe4'], [.9, L + .2, 1.75, 1.1, 4.8, .2, CR], [0, y + 5.6, -.3, 7.2, .9, 6.2, '#3a2a1c'], [0, y + 2.4, -3.1, 7.2, 3.4, .6, '#3a2a1c'], [0, y + 4.3, 0, 7.3, .7, 6.3, CR],
        [3.95, y + 4, -.4, .7, 2, 2, '#ffffff'], [4.5, y + 5.2, -1.3, .5, 1.6, 1.6, '#ffffff'], [-3.95, y + 4, -.4, .7, 2, 2, '#ffffff'], [-4.5, y + 5.2, -1.3, .5, 1.6, 1.6, '#ffffff'],
        [1.6, y + 2.5, 3.05, 1.2, .9, .2, '#111111'], [-1.6, y + 2.5, 3.05, 1.2, .9, .2, '#111111'], [0, y + .8, 3.05, 2, .5, .2, '#7a3a30']);
    },
    arm(a, side) { if (side < 0) a.push([0, -5.6, 1, .6, .6, 2.6, WDD], [0, -5.9, 2.6, 1.2, 1.4, 1.2, '#ff8a2a'], [0, -5.2, 2.6, .7, .9, .7, '#ffd24a']); } });
  // the spy wears the helm of Hades: the towers do not see him
  const spy = () => V.humanoid({ s: .05, skin: '#b9a48a', shirt: '#2a2630', pants: '#1c1a22', shoes: '#141218', sleeve: '#2a2630', HH: 5.6,
    body(b, L, y) {
      b.push([0, y + 3.9, -.3, 7.6, 2.3, 6.8, '#3a3048'], [0, y + 6.1, -.4, 6.6, .8, 6, '#3a3048'], [3.6, y, .1, .6, 4.2, 5.8, '#3a3048'], [-3.6, y, .1, .6, 4.2, 5.8, '#3a3048'], [0, y + 3.5, 3.1, 5.4, .5, .3, '#7a4fd0'],
        [0, 1, -2.3, 6.6, L + 4, .7, '#2a2630'], [1.6, y + 2.4, 3.05, 1.3, .7, .2, '#c7a6ff'], [-1.6, y + 2.4, 3.05, 1.3, .7, .2, '#c7a6ff'], [0, L + 1, 1.75, 6.2, .7, .2, '#55349a']);
    },
    arm(a, side) { if (side < 0) a.push([0, -5.6, 1.4, .4, .4, 3.2, IRON], [0, -5.6, -.3, 1, 1, .5, WDD]); } });
  const piper = () => { const g = EN.st.make(); g.body.add(V.mesh([[0, 10.2, 3.9, 3.2, .6, .6, '#e8d9a0'], [-1.2, 9.7, 3.9, .5, .6, .6, '#c9b48a'], [-.4, 9.5, 3.9, .5, .8, .6, '#c9b48a'], [.4, 9.3, 3.9, .5, 1, .6, '#c9b48a'], [1.2, 9.1, 3.9, .5, 1.2, .6, '#c9b48a'], [3, 15.4, 1, .5, .5, .5, '#ffe14a'], [-2.6, 16.4, 1.4, .4, .4, .4, '#ffe14a'], [3.4, 16.6, .6, .3, .9, .3, '#ffe14a']], .05)); return g; };
  function pegasus() {
    const s = .07, Wt = '#f4f1e8', Sh = '#d8d2c4', g = new T.Group();
    g.add(g.body = V.mesh([[0, 0, 0, 3.4, 3.2, 7.4, Wt], [0, 2.4, 3.6, 2.4, 3.6, 2.4, Wt], [0, 5.2, 4.8, 2.2, 2.2, 3.6, Wt], [0, 5, 6.7, 1.8, 1.4, .6, Sh], [1.15, 6.3, 5.4, .2, .6, .6, '#111111'], [-1.15, 6.3, 5.4, .2, .6, .6, '#111111'],
      [0, 3.4, 2.4, .8, 4.4, 1, GO], [0, 7.3, 4.2, .8, .8, 2, GO], [.8, 7.3, 3.6, .5, 1.1, .5, Wt], [-.8, 7.3, 3.6, .5, 1.1, .5, Wt], [0, 1.4, -4.4, 1, 1, 2.6, GO], [0, .2, -5.6, .9, 2, .9, GO],
      [1.2, -2.2, 2.6, .9, 2.4, .9, Sh], [-1.2, -2.2, 2.6, .9, 2.4, .9, Sh], [1.2, -2.2, -2.6, .9, 2.4, .9, Sh], [-1.2, -2.2, -2.6, .9, 2.4, .9, Sh], [1.2, -2.6, 2.6, 1, .6, 1, GOD], [-1.2, -2.6, 2.6, 1, .6, 1, GOD], [1.2, -2.6, -2.6, 1, .6, 1, GOD], [-1.2, -2.6, -2.6, 1, .6, 1, GOD]], s));
    const wing = sx => { const m = V.mesh([[sx * 3.4, 0, 0, 6.4, .6, 4.4, Wt], [sx * 7.6, .2, -.4, 3.4, .5, 3, Sh], [sx * 3.2, .3, -2.5, 4.6, .4, 1.2, '#bfe3ff']], s); m.position.set(sx * 1.7 * s, 3 * s, 0); g.add(m); return m; };
    g.wingL = wing(1); g.wingR = wing(-1); g.kind = 'bat'; g.H = .62; return g;
  }
  // The wooden horse: the same one that stands half built on the beach, now on wheels that turn, with red eyes and shields on its flanks.
  function trojanHorse() {
    const s = .19, g = new T.Group(), b = G.mapKit.GRK.horse().filter(x => !(x[3] === .5 && x[4] === 1.6));
    b.push([.98, 10.5, 4.2, .14, .6, .6, '#ff5a3a'], [-.98, 10.5, 4.2, .14, .6, .6, '#ff5a3a'], [0, 11.4, 2.4, .6, 1.4, 2.6, GO], [0, 8.6, 1.4, .8, 3.4, 1, GO],
      [1.78, 4.8, 1.8, .2, 1.7, 1.7, BZ], [1.9, 5.3, 1.8, .1, .6, .6, CR], [-1.78, 4.8, 1.8, .2, 1.7, 1.7, BZ], [-1.9, 5.3, 1.8, .1, .6, .6, CR], [-1.78, 4.8, -1.2, .2, 1.7, 1.7, BZ], [-1.9, 5.3, -1.2, .1, .6, .6, BLU],
      [0, 7.6, -1, 3.7, .3, 2.4, CR], [1.76, 6.2, -1, .12, 1.4, 2.4, CR], [-1.76, 6.2, -1, .12, 1.4, 2.4, CR], [0, .9, 4.4, .5, .5, 1.6, '#c9b48a'], [0, 5.4, 5, .4, 4.4, .4, '#c9b48a']);
    g.add(g.body = V.mesh(b, s));
    V.withPal({ '#22242b': '#3b2a18', '#c9ccd4': BZ }, () => E.wheels(g, s, [[2.4, 2.8], [-2.4, 2.8], [2.4, -2.8], [-2.4, -2.8]], 1.9));
    g.kind = 'ram'; g.H = 12.6 * s; return g;
  }
  const hop = o => () => warrior(o);
  const TROY = { crest: BLU, tunic: BLU, skirt: '#f4efe4', shield: '#f4efe4', boss: BLU };
  const amazon = () => warrior({ bare: 1, axe: 1, tunic: '#2f8f6a', skirt: '#2f8f6a', chest: '#c9a45a', shield: '#e8d9a0', boss: '#2f8f6a', extra(b, L, y) { b.push([0, y + 5.6, -.3, 7.3, 1, 6.3, '#2a2019'], [0, y, -3.2, 7.3, 5.6, .8, '#2a2019'], [0, L + 1, -2.3, 3, y - L, 1, '#2a2019'], [3.6, y + 1, -.6, .5, 4.6, 4.4, '#2a2019'], [-3.6, y + 1, -.6, .5, 4.6, 4.4, '#2a2019'], [0, y + 4.4, 0, 7.4, .6, 6.4, GO]); } });
  K.troopKind('trHop', hop(TROY), { col: BLU });
  K.troopKind('trGua', hop({ s: .057, helm: GO, chest: GO, crest: '#7a4fd0', tunic: '#7a4fd0', skirt: '#f4efe4', shield: GO, boss: '#7a4fd0' }), { col: GO, r: .34 });
  K.troopKind('trAma', amazon, { col: '#2f8f6a' });
  // The heroes dress for the occasion (over whatever they are wearing): Lucho with shield and spear, Yorka with a laurel wreath and a bow.
  function dress(g, who) {
    if (who === 'lucho') { const s = .062; g.armL.add(V.mesh([[1.5, -5.4, .4, .5, 5.2, 5.2, BZ], [1.8, -4.9, .4, .2, 4.2, 4.2, BZL], [1.95, -3.7, .4, .2, 1.8, 1.8, BLU]], s)); g.armR.add(V.mesh([[0, -5.5, 1.6, .4, .4, 9, WDD], [0, -5.5, 6.6, .75, .75, 1.5, IRON]], s)); }
    else { const s = .06; g.body.add(V.mesh([[4.4, 12.6, -.2, .4, 1, 5.6, GO], [-4.4, 12.6, -.2, .4, 1, 5.6, GO], [0, 12.6, -4.2, 6.4, 1, .4, GO], [2.9, 13.2, 3.3, 1.5, .7, .4, GO], [-2.9, 13.2, 3.3, 1.5, .7, .4, GO], [1.6, 4.4, -2.6, 1.2, 4.4, 1.2, '#7a4a2c'], [1.6, 8.8, -2.6, .3, 1.2, .3, '#f4f4ee'], [1.2, 8.8, -2.4, .3, .9, .3, '#f4f4ee']], s)); g.armL.add(V.mesh([[0, -5.2, 1.2, .3, 5.6, .3, '#8a5a32'], [0, -5, .9, .08, 5.2, .08, '#f4f4ee']], s)); }
    return g;
  }

  /* ---------- the six towers ---------- */
  const S0 = .113, TWR = V.TOWER;
  const ring = (b, y, r, w, h, col) => { for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) b.push([sx * r, y, sz * r, w, h, w, col]); };
  function mk(b, top, hb, hy, spin) { const g = new T.Group(); g.add(V.mesh(b, S0)); if (hb) { const h = new T.Group(); h.position.y = hy * S0; h.add(V.mesh(hb, S0)); g.add(h); g.head = h; } if (spin) g.spin = true; g.top = top * S0; return g; }
  // Falange: a guard house with its rack of shields and spears
  TWR.trFal = lv => {
    const G4 = lv === 4, A5 = lv === 5, wall = G4 ? '#e6dcc4' : A5 ? '#d9c9a3' : MB[1], roof = G4 ? '#7a4fd0' : A5 ? '#2f8f6a' : BLU, roofD = G4 ? '#55349a' : A5 ? '#1f6a4c' : '#2a4fa8', met = G4 ? GO : A5 ? '#e8d9a0' : BZ, h = 4 + Math.min(lv, 3) * .5;
    const b = [[0, 0, 0, 8.4, .7, 8.4, MB[2]], [0, .7, -1.4, 7, h, 4.6, wall], [0, .7 + h, -1.4, 7.8, .7, 5.4, roofD], [0, 1.4 + h, -1.4, 7.8, .7, 3.6, roof], [0, 2.1 + h, -1.4, 7.8, .6, 1.6, roofD],
      [0, .7, .95, 2, 3, .12, '#2a2019'], [-2.6, .7, 1.1, .7, h, .7, MB[0]], [2.6, .7, 1.1, .7, h, .7, MB[0]], [0, .7, 3.2, 7, .5, 1, WDD]];
    const nS = lv >= 3 ? 3 : 2; for (let k = 0; k < nS; k++) { const x = nS === 3 ? (k - 1) * 2.4 : k ? 1.5 : -1.5; b.push([x, 1.2, 3.4, 2, 2, .5, met], [x, 1.8, 3.7, .8, .8, .2, roof]); }
    for (const x of lv >= 2 ? [-3.7, 3.7] : [3.7]) b.push([x, .7, 3.2, .3, 6.4, .3, WDD], [x, 7.1, 3.2, .55, 1.1, .55, IRON]);
    b.push([-3.3, .7, -3.4, .35, 8.6 + lv * .3, .35, WDD], [-2.1, 7.4 + lv * .3, -3.4, 2.2, 1.7, .15, roof], [-2.1, 7.9 + lv * .3, -3.3, .8, .7, .1, met]);
    if (lv >= 3) b.push([0, 2.7 + h, -1.4, 1.2, 1.2, 1.2, GO], [0, .7 + h, 1, 7.2, .4, .3, GO]);
    if (G4) b.push([0, 3.9 + h, -1.4, .9, 1.6, 2.6, '#7a4fd0']);
    if (A5) b.push([2.9, .7, 2.1, .4, 4.6, .4, WDD], [2.9, 4.6, 2.5, .4, 1.8, 1.4, IRON]);
    return mk(b, 3.2 + h);
  };
  // Arquera de Artemisa: a huntress on a column
  TWR.trArt = lv => {
    const h = 5 + Math.min(lv, 3) + (lv > 3 ? .6 : 0), b = [[0, 0, 0, 7.6, .9, 7.6, MB[2]], [0, .9, 0, 6.2, .8, 6.2, MB[1]], [0, 1.7, 0, 3.6, h, 3.6, MB[0]], [0, 1.7 + h, 0, 4.8, .7, 4.8, MB[1]], [0, 2.4 + h, 0, 5.8, .6, 5.8, MB[0]]];
    for (const [x, z] of [[1.82, 0], [-1.82, 0], [0, 1.82], [0, -1.82]]) b.push([x, 1.7, z, x ? .1 : 1, h, x ? 1 : .1, MB[2]]);
    if (lv >= 2) ring(b, 1.4 + h, 2.5, 1.1, .9, '#4f8a3a');
    if (lv >= 3) b.push([0, 1.7, 0, 3.9, .5, 3.9, GO], [0, 1.2 + h, 0, 3.9, .5, 3.9, GO]);
    const DR = lv === 5 ? '#dfe6ff' : lv === 4 ? '#7a4fd0' : '#3f8f5a', hb = [[0, 0, 0, 2.5, 2.6, 1.9, MB[0]], [0, 2.3, 0, 2.6, .45, 2, GO], [0, 2.7, 0, 2.4, 1.7, 1.8, DR], [0, 4.4, 0, 2.3, 2.2, 2.2, TAN], [0, 6, -.3, 2.6, .9, 2.6, '#5a3a22'], [0, 5, -1.5, 1.4, 1.4, 1.2, '#5a3a22'],
      [.6, 5.3, 1.12, .4, .4, .1, '#111111'], [-.6, 5.3, 1.12, .4, .4, .1, '#111111'], [0, 1, 2, .35, 5.2, .35, lv === 5 ? IRON : WDD], [0, 1.1, 1.75, .1, 5, .1, '#f4f4ee'], [0, 3.4, 1.4, .25, .25, 2.4, '#f2e6c9'], [-1.5, 3, -1.2, .9, 2.8, .9, '#7a4a2c']];
    if (lv === 4) hb.push([1.3, 1.2, 1.9, .3, 4.6, .3, WDD], [-1.3, 1.2, 1.9, .3, 4.6, .3, WDD], [1.5, 3, -1.2, .9, 2.8, .9, '#7a4a2c']);
    if (lv === 5) hb.push([0, 6.4, -1.9, 4.6, .6, .4, '#dfe6ff'], [2.2, 7, -1.9, .6, 1.5, .4, '#dfe6ff'], [-2.2, 7, -1.9, .6, 1.5, .4, '#dfe6ff']);
    if (lv >= 3) hb.push([0, 6.9, -.3, .5, .9, .5, GO]);
    return mk(b, 6.4 + h, hb, 3 + h);
  };
  // Fuego griego: a bronze siphon on a bunker
  TWR.trFue = lv => {
    const ST1 = '#8f8a80', ST2 = '#a8a296', ST3 = '#6f6a62', h = 2.2 + Math.min(lv, 3) * .5, tar = lv === 4, forge = lv === 5, M1 = tar ? '#3a3338' : BZ, M2 = tar ? '#2a2529' : BZD;
    const b = [[0, 0, 0, 8.6, 1.6, 8.6, ST3], [0, 1.6, 0, 7.4, h, 7.4, ST1], [0, 1.6 + h, 0, 8.2, .9, 8.2, ST3]];
    ring(b, 2.5 + h, 3.5, 1.3, .9, ST2); for (const f of [1, -1]) b.push([0, 2.2, f * 3.75, 2.2, 1.2, .2, ST2], [f * 3.75, 2.2, 0, .2, 1.2, 2.2, ST2]);
    if (lv >= 2) b.push([3, 2.5 + h, -2.6, 1.6, 2, 1.6, '#c96a3e'], [3, 4.5 + h, -2.6, 1, .5, 1, '#a8502c']);
    if (lv >= 3) ring(b, 3.4 + h, 3.5, .9, .4, GO);
    if (tar) { ring(b, 0, 4.2, 1.7, 2.4, '#3b2a18'); ring(b, 2.4, 4.2, 1.9, .3, '#1c1612'); }
    if (forge) b.push([-2.6, 2.5 + h, -2.4, 2.4, 3.6, 2.4, ST3], [-2.6, 6.1 + h, -2.4, 1.6, 1.4, 1.6, '#2a2529'], [-2.6, 3 + h, -1.18, 1.4, 1.2, .1, '#ff8a2a'], [2.6, 2.5 + h, 2.6, 2.2, .8, 1.4, '#55575f'], [2.6, 3.3 + h, 2.6, 1.2, .7, 1, '#3a3d46']);
    const hb = [[0, 0, 0, 4, 1.1, 4, M2], [0, 1.1, -1.4, 3.2, 2.8, 3, M1], [0, 3.9, -1.4, 2.2, .5, 2, M2], [0, 1.5, 2, 1.9, 1.9, 5.4, M1], [0, 1.3, 4.5, 2.6, 2.4, .9, tar ? '#55575f' : BZL], [0, 1.9, 5.1, 1.2, 1.2, .5, '#ff8a2a'], [0, 2.1, 5.4, .7, .8, .4, '#ffd24a']];
    if (lv >= 2) hb.push([1.7, 2, -1.4, .4, 1.2, 1.2, M2], [-1.7, 2, -1.4, .4, 1.2, 1.2, M2]);
    if (lv >= 3) hb.push([0, 1.4, 1, 2.1, 2.1, .5, GO], [0, 1.4, 3, 2.1, 2.1, .5, GO]);
    if (forge) hb.push([0, 4.4, -1.4, 1.4, 1, 1.4, '#ff8a2a'], [0, 1.2, 4.6, 3, 2.8, .7, GO]);
    return mk(b, 4.8 + h, hb, 2.5 + h);
  };
  // Estatua de Zeus: he holds the bolt over his head
  TWR.trZeu = lv => {
    const gold = lv === 5, storm = lv === 4, M0 = gold ? '#ffd76a' : storm ? '#d7d9e2' : MB[0], M1 = gold ? GO : storm ? '#b9bdc8' : MB[1], M2 = gold ? GOD : storm ? '#8f95a6' : MB[2], h = 2 + Math.min(lv, 3) * .8 + (gold ? 1.6 : 0);
    const b = [[0, 0, 0, 8.2, .8, 8.2, MB[2]], [0, .8, 0, 6.8, .8, 6.8, MB[1]], [0, 1.6, 0, 4.8, h, 4.8, MB[0]], [0, 1.6 + h, 0, 5.6, .6, 5.6, MB[1]], [0, 1.6 + h * .45, 2.42, 2.6, .9, .1, GO]];
    if (lv >= 2) ring(b, .8, 3, 1, 1.6, MB[0]); if (lv >= 3) b.push([0, 1.6, 0, 5, .5, 5, GO], [0, 1.1 + h, 0, 5, .5, 5, GO]);
    const hb = [[0, 0, 0, 3.2, 3.6, 2.6, M0], [0, 0, 0, 3.4, .6, 2.8, M2], [0, 3.6, 0, 3.4, 2.8, 2.4, M1], [1.1, 4.6, 1.25, 1.4, 1.8, .2, M2], [0, 6.4, 0, 2.4, 2.4, 2.4, M0], [0, 5.8, 1.25, 2, 1.5, .5, M2], [0, 8.2, -.2, 2.6, .7, 2.6, M2],
      [.6, 7.5, 1.22, .4, .4, .1, '#3a3d46'], [-.6, 7.5, 1.22, .4, .4, .1, '#3a3d46'], [0, 8.9, 0, 2.2, .5, 2.2, GO], [-2.2, 5, 0, 1, 1.2, 1.1, M0], [-2.4, 6.2, 0, 1, 3.4, 1, M0], [2.2, 3.8, .6, 1, 2.4, 1, M0], [2.2, 3.8, 1.8, 1, 1, 1.6, M0],
      [-2.4, 9.6, 0, .8, 1.3, .8, '#ffe14a'], [-1.9, 10.9, .2, .8, 1.3, .8, '#fff27a'], [-2.6, 12.2, -.1, .8, 1.3, .8, '#ffe14a'], [-2.2, 13.5, .1, .6, 1.1, .6, '#fff27a']];
    if (lv >= 2) hb.push([2.2, 4.8, 2.2, 1.2, 1.4, 1.6, '#7a5a34'], [2.2, 6.2, 2.8, .8, .7, .8, '#f4f4ee'], [2.2, 6.2, 3.4, .4, .3, .4, GO]);
    if (storm) hb.push([0, 10.8, -1.4, 5.6, 1.3, 2.6, '#6f7686'], [2.2, 11.6, .2, 3, 1.1, 2.4, '#858c9c'], [-1, 12.4, -1.8, 3.4, 1, 2, '#585e6e'], [2.6, 9.2, .4, .6, 1.4, .6, '#fff27a'], [.4, 9.4, -1.6, .6, 1.2, .6, '#ffe14a']);
    if (gold) hb.push([0, 9.4, 0, 3, .5, 3, '#4f8a3a'], [0, 9.9, 0, .7, .9, .7, '#fff3b0']);
    return mk(b, 16.2 + h, hb, 2.2 + h);
  };
  // Lira de Orfeo: a small round temple with a lyre that turns
  TWR.trLir = lv => {
    const cuna = lv === 4, sir = lv === 5, D1 = cuna ? '#2a2f6a' : sir ? '#2f9a8a' : BLU, D2 = cuna ? '#3d4590' : sir ? '#4fc0ae' : '#5a8ae6', LY = cuna ? '#dfe6ff' : sir ? '#ff9fc0' : GO, h = 3.6 + Math.min(lv, 3) * .5;
    const b = [[0, 0, 0, 7.8, .8, 7.8, MB[2]], [0, .8, 0, 6.6, .6, 6.6, MB[1]], [0, 1.4 + h, 0, 6.8, .7, 6.8, MB[1]], [0, 2.1 + h, 0, 5, .8, 5, D1], [0, 2.9 + h, 0, 3.2, .7, 3.2, D2], [0, 1.4, 0, 2, 1.6, 2, MB[0]], [0, 3, 0, 1.2, .5, 1.2, '#ffe9a8']];
    ring(b, 1.4, 2.6, .9, h, MB[0]); if (lv >= 2) ring(b, 1.4, 2.6, 1.3, .4, GO); if (lv >= 3) { ring(b, 1 + h, 2.6, 1.3, .4, GO); b.push([0, 3.6 + h, 0, 1, .5, 1, GO]); }
    if (cuna) b.push([2, 2.9 + h, 2, .5, .5, .5, '#ffe14a'], [-1.8, 3 + h, -2, .5, .5, .5, '#ffe14a'], [-2.2, 2.9 + h, 1.4, .4, .4, .4, '#fff7c0'], [1.6, 3 + h, -1.6, .4, .4, .4, '#fff7c0']);
    if (sir) { ring(b, .8, 3.5, 1.2, .8, '#ffc9de'); b.push([3.5, 1.6, 3.5, .7, .5, .7, '#fff3f8']); }
    const hb = [[0, 0, 0, 2.8, .8, 1.1, LY], [1.25, .8, 0, .55, 3.6, .7, LY], [-1.25, .8, 0, .55, 3.6, .7, LY], [1.7, 4.2, 0, 1, .7, .7, LY], [-1.7, 4.2, 0, 1, .7, .7, LY], [0, 3.7, 0, 3.4, .45, .6, WDD]];
    for (const x of [-.6, 0, .6]) hb.push([x, .8, 0, .12, 2.9, .12, '#f4f4ee']);
    if (cuna) hb.push([0, 5.2, 0, 1.6, .5, .5, '#ffe14a'], [.6, 5.6, 0, .5, .9, .5, '#ffe14a'], [-.6, 5.6, 0, .5, .9, .5, '#ffe14a']);
    if (sir) hb.push([0, 4.9, 0, .9, 1.4, .6, '#4fc0ae'], [.8, 6, 0, 1, .7, .6, '#2f9a8a'], [-.8, 6, 0, 1, .7, .6, '#2f9a8a']);
    return mk(b, 8.8 + h, hb, 4.2 + h, true);
  };
  // Viña de Dionisio: a pergola heavy with grapes and a few jars
  TWR.trVin = lv => {
    const LF = '#4f8a3a', LF2 = '#6fae4a', GP = '#7a2f8a', GP2 = '#9a4fb0', TC = '#c96a3e', b = [[0, 0, 0, 8.4, .5, 8.4, '#8a6a44']];
    ring(b, .5, 3.5, .6, 5.2, WDD); for (const f of [1, -1]) b.push([0, 5.7, f * 3.5, 7.8, .45, .6, WD], [f * 3.5, 5.7, 0, .6, .45, 7.8, WD]);
    if (lv === 4) b.push([0, 6.15, 0, 8, .5, 8, TC], [0, 6.65, 0, 6, .5, 6, '#d47a56'], [0, 7.15, 0, 3.6, .5, 3.6, TC]);
    else { b.push([0, 6.1, 0, 7.4, .6, 7.4, LF], [1.6, 6.6, -1.2, 3, .5, 3.4, LF2], [-2, 6.6, 1.6, 2.6, .5, 2.6, LF2]); for (const [x, z] of [[-2.4, 2.4], [2.2, -2], [0, 0], [2.6, 2.6], [-2.4, -2.4], [.4, 2.9]].slice(0, (2 + lv * 1.4) | 0)) b.push([x, 4.7, z, 1, 1.4, 1, GP], [x, 4.2, z, .6, .6, .6, GP2]); }
    if (lv !== 4) for (const x of [-2.2, 2.2]) { b.push([x, .5, -1, 1, 2.2, 5, LF]); for (const z of [-2.6, -.8, 1]) b.push([x + (x > 0 ? -.55 : .55), 1.3, z, .3, .8, .8, GP]); }
    const jar = (x, z, s = 1) => b.push([x, .5, z, 1.5 * s, 2.2 * s, 1.5 * s, TC], [x, .5 + s, z, 1.6 * s, .4 * s, 1.6 * s, '#2a2019'], [x, .5 + 2.2 * s, z, .9 * s, .7 * s, .9 * s, TC], [x, .5 + 2.9 * s, z, 1.2 * s, .3 * s, 1.2 * s, '#a8502c']);
    jar(0, 3.2); if (lv >= 2) jar(-1.9, 3.3, .8); if (lv >= 3) { jar(1.9, 3.3, .8); b.push([0, 3.7, 3.2, .8, .7, .8, GO]); }
    if (lv === 4) { jar(-2.3, .4, 1.5); jar(2.3, .4, 1.5); jar(0, -1.9, 1.7); }
    if (lv === 5) b.push([0, .5, .2, 5.4, 1.9, 2.6, CR], [0, 2.4, .2, 5.8, .25, 3, '#f4efe4'], [-1.6, 2.65, .2, 1.1, .3, 1.1, GO], [1.6, 2.65, .2, 1.1, .3, 1.1, GO], [0, 2.65, .2, 1.3, 1.3, 1.3, BZ], [0, 3.8, .2, 1, .25, 1, GP], [-1.6, 2.95, .2, .7, .5, .7, '#e23d3d'], [1.6, 2.95, .2, .7, .5, .7, '#f5c518']);
    return mk(b, lv === 4 ? 7.6 : 7);
  };

  G.projKind('trOlla', 0xc96a3e, [.26, .26, .26], 0x7a2a08);
  G.projKind('trJab', 0xd19a4a, [.07, .07, .95], 0x5a3a10);
  G.projKind('trLuz', 0xffe9a8, [.15, .15, .15], 0, true);
  K.poolKind('trFuego', { col: 0xff7a1a, op: .42, part: '#ff8a2a', part2: '#ffd24a', n: 9, up: 1.5 });
  K.poolKind('trBrea', { col: 0x2a1a12, op: .64, part: '#ff8a2a', part2: '#4a3a32', n: 8, up: 1.2 });

  K.addTower('trFal', { name: 'Falange', cost: 90, up: [75, 130], mech: 'troop', unit: 'Hoplitas', who: 'tus hoplitas', reach: 2.4,
    desc: 'Hoplitas troyanos que se plantan en el camino: detienen a los enemigos y pelean. Si caen, vuelven al rato. Tiene que estar cerca del camino.',
    br: [{ name: 'Guardia real', cost: 240, desc: 'Tres guardias de Príamo con muchísima vida. Quien los golpea recibe el golpe de vuelta.' }, { name: 'Amazonas', cost: 250, desc: 'Cuatro guerreras veloces: golpean el doble de rápido, a varios a la vez, y vuelven enseguida.' }],
    n: [2, 2, 3, 3, 4], hp: [75, 115, 165, 380, 190], dmg: [7, 11, 16, 20, 17], atk: [.9, .9, .85, .9, .45], rate: [9, 8, 7, 7, 4], thorns: [0, 0, 0, 14, 0], cleave: [0, 0, 0, 0, .8], troop: ['trHop', 'trHop', 'trHop', 'trGua', 'trAma'] });
  K.addTower('trArt', { name: 'Arquera de Artemisa', cost: 70, up: [60, 110], mech: 'shot', air: true, proj: 'arrow', spd: 16, snd: 'arrow',
    desc: 'Rápida y barata; alcanza lo que vuela. Mientras le dispara a la misma presa, cada flecha pega más fuerte.',
    br: [{ name: 'Lluvia de flechas', cost: 220, desc: 'Dispara a tres enemigos a la vez.' }, { name: 'Cazadora', cost: 240, desc: 'Tiros lejanos y certeros: golpes críticos, daño extra a jefes y a lo que vuela, y ve a los enemigos ocultos.' }],
    dmg: [8, 13, 20, 19, 62], rate: [.56, .5, .44, .5, 1.1], range: [3.3, 3.6, 4, 4.2, 5.6], ramp: [.06, .07, .08, 0, .1], rampMax: 8, multi: [1, 1, 1, 3, 1], crit: [0, 0, 0, 0, .25], critX: 3, bossX: [1, 1, 1, 1, 1.4], airX: [1, 1, 1, 1, 1.5], sees: [0, 0, 0, 0, 1], reveal: [0, 0, 0, 0, 3] });
  K.addTower('trFue', { name: 'Fuego griego', cost: 125, up: [100, 165], mech: 'lob', air: false, proj: 'trOlla', snd: 'throw', T: .65, arc: 1.5, pcol: '#ff9d2e', poolName: 'Fuego en el suelo',
    desc: 'Lanza ollas que estallan y dejan el suelo ardiendo: quema a todo el que pase. El fuego ignora armaduras y escudos. No alcanza a lo que vuela.',
    br: [{ name: 'Brea ardiente', cost: 260, desc: 'Charcos enormes de brea que arden mucho más tiempo y además frenan.' }, { name: 'Fragua de Hefesto', cost: 280, desc: 'Bombas de bronce al rojo vivo: una explosión brutal que aturde y deja a los enemigos más frágiles.' }],
    dmg: [18, 30, 46, 40, 120], rate: [2.2, 2.1, 2, 2, 2.6], range: [3, 3.3, 3.6, 3.8, 4.2], splash: [1.1, 1.2, 1.3, 1.7, 1.6], pool: [2.6, 3, 3.4, 6.5, 2.5], poolDps: [7, 11, 16, 22, 20], poolSlow: [0, 0, 0, .4, 0],
    stun: [0, 0, 0, 0, 1], stunT: .9, vuln: [0, 0, 0, 0, .2], vulnT: 4, poolKind: ['trFuego', 'trFuego', 'trFuego', 'trBrea', 'trFuego'] });
  K.addTower('trZeu', { name: 'Estatua de Zeus', cost: 190, up: [150, 240], mech: 'strike', air: true, strong: true, dk: 'magic', snd: 'trRayo',
    desc: 'Un rayo del cielo sobre el enemigo con más vida que tenga a su alcance. Lento, pero pega durísimo y ninguna armadura lo detiene.',
    br: [{ name: 'Tormenta', cost: 330, desc: 'Rayos más seguidos que estallan en área y a veces aturden.' }, { name: 'Ira del Olimpo', cost: 360, desc: 'Su rayo cae sobre el enemigo más fuerte de TODO el mapa. Daño extra a los jefes.' }],
    dmg: [70, 125, 215, 170, 400], rate: [2.6, 2.4, 2.2, 1.6, 3], range: [4.6, 5.2, 5.8, 5.8, 0], splash: [0, 0, 0, 1.4, 0], splashX: .6, stun: [0, 0, 0, .3, 0], stunT: .9, global: [0, 0, 0, 0, 1], bossX: [1, 1, 1, 1, 1.35],
    rows(R, l, v) { if (v('global')) R.push(['Alcance', 'Todo el mapa']); } });
  K.addTower('trLir', { name: 'Lira de Orfeo', cost: 110, up: [85, 140], mech: 'pulse', air: true, dk: 'magic', snd: 'trLira', flash: 0xffe9a8,
    desc: 'Su música frena a todos los enemigos cercanos, también a los que vuelan. A Aquiles solo se le hiere de verdad mientras algo lo frena.',
    br: [{ name: 'Canción de cuna', cost: 230, desc: 'Frena todavía más, a veces los duerme un momento y, medio dormidos, reciben más daño.' }, { name: 'Canto de sirena', cost: 250, desc: 'Cada tanto hechiza a tres enemigos: dan media vuelta y caminan de regreso.' }],
    dmg: [3, 5, 8, 10, 8], rate: [1.2, 1.1, 1, .9, 2.2], range: [2.5, 2.8, 3.1, 3.4, 3.3], slow: [.3, .38, .46, .58, .46], slowT: [1.6, 1.6, 1.6, 1.6, 2.8], stun: [0, 0, 0, .14, 0], stunT: 1.1, vuln: [0, 0, 0, .15, 0], vulnT: 2, charm: [0, 0, 0, 0, 3], charmT: 2.4 });
  K.addTower('trVin', { name: 'Viña de Dionisio', cost: 150, up: [120, 195], mech: 'bank', max: 5, plural: 'viñas',
    desc: 'No ataca. Su vino se vende solo: les da oro al terminar cada oleada. Máximo 5.',
    br: [{ name: 'Bodega', cost: 260, desc: 'Grandes tinajas: muchísimo más oro por oleada.' }, { name: 'Banquete', cost: 240, desc: 'Además del oro de cada oleada, cada enemigo que caiga cerca deja monedas extra.' }],
    income: [35, 62, 100, 170, 105], kill: [0, 0, 0, 0, 2], range: [0, 0, 0, 0, 3.6] });

  /* ---------- the Achaeans and their monsters ---------- */
  K.addEnemy('ya', { name: 'Soldado aqueo', desc: 'Infantería de las naves. Débil, pero desembarcan por montones.', hp: 30, spd: 1.05, gold: 4, melee: 4, make: hop({}), col: BZ });
  K.addEnemy('yc', { name: 'Mensajero', desc: 'Corre como si llevara noticias de Maratón y salta por encima de tus hoplitas y de cualquier bloqueo.', hp: 36, spd: 2.2, gold: 5, melee: 4, leap: 1, make: runner, col: '#f4efe4' });
  K.addEnemy('yh', { name: 'Hoplita de escudo', desc: 'Su escudo para los primeros cinco golpes, por fuertes que sean: quítaselo con golpes rápidos. El fuego no lo respeta.', hp: 140, spd: .78, gold: 12, lives: 2, armor: .3, shield: 5, melee: 12,
    make: hop({ s: .058, extra(b, L) { b.push([0, L - 2.6, 2.5, 6.8, 8.8, .6, BZ], [0, L - 2, 2.85, 5.6, 7.6, .2, BZL], [0, L + .8, 2.98, 2.4, 2.4, .2, CR]); } }), col: BZ });
  K.addEnemy('ys', { name: 'Sátiro flautista', desc: 'Con su flauta, todos los que tiene cerca corren más rápido. Márcalo tocándolo para que caiga primero.', hp: 115, spd: 1, gold: 13, melee: 5, aura: { r: 2.6, haste: 1.35 }, make: piper, col: TAN });
  K.addEnemy('yp', { name: 'Arpía', desc: 'Vuela directo a la puerta. Si llega, además de la vida se lleva 10 de oro.', hp: 46, spd: 1.9, gold: 7, fly: true, steal: 10, fem: 1, make: EN.ha.make, col: '#7a4a6a' });
  K.addEnemy('yk', { name: 'Centauro', desc: 'Cada tanto se lanza a la carga y atropella a tus hoplitas.', hp: 170, spd: 1.6, gold: 14, lives: 2, melee: 12, charge: [5.5, 2.3], trample: 1, big: 1, make: () => E.centaur(.085), col: '#8a5a34' });
  K.addEnemy('ye', { name: 'Espía', desc: 'Lleva el casco de Hades: las torres no lo ven. Se descubre si lo marcas tocándolo, si un héroe se le acerca, si tus hoplitas lo detienen o si pisa el fuego.', hp: 70, spd: 1.35, gold: 9, melee: 8, stealth: 2.4, make: spy, col: '#7a4fd0' });
  K.addEnemy('yo', { name: 'Sacerdote de Apolo', desc: 'Sus plegarias curan a los enemigos cercanos. Márcalo para eliminarlo primero.', hp: 130, spd: .9, gold: 14, melee: 5, heal: true, make: EN.or.make, col: '#f1ece0' });
  K.addEnemy('yy', { name: 'Hidra', desc: 'Se cura sola y, al caer, sus tres cabezas siguen adelante como serpientes.', hp: 300, spd: .7, gold: 12, lives: 2, melee: 10, split: 3, child: 'yv', regen: .012, big: 1, fem: 1, make: () => E.hydra(.1), col: '#2f8f6a' });
  K.addEnemy('yv', { name: 'Serpiente', desc: 'Una cabeza de la hidra que no se rinde. Rápida y frágil.', hp: 26, spd: 1.5, gold: 3, melee: 3, fem: 1, make: () => E.serpent(), col: '#2f8f6a' });
  K.addEnemy('ym', { name: 'Medusa', desc: 'Su mirada convierte en piedra a tus torres por un rato. Que no se acerque.', hp: 260, spd: .8, gold: 24, lives: 2, melee: 10, rock: true, rockKind: 'gaze', big: 1, fem: 1, make: () => E.gorgon(.066), col: '#2f7a5a' });
  K.addEnemy('yg', { name: 'Pegaso', desc: 'Vuela, aguanta mucho y es rápido. El fuego griego no lo alcanza.', hp: 120, spd: 1.5, gold: 12, fly: true, armor: .2, make: pegasus, col: '#f4f1e8' });
  K.addEnemy('yt', { name: 'Ariete', desc: 'Hecho para romper: destroza a tus hoplitas y cualquier bloqueo. Muy blindado, y si llega a la puerta quita 3 vidas.', hp: 480, spd: .55, gold: 26, lives: 3, armor: .45, siege: 70, melee: 0, big: 1, make: () => V.withPal({ '#8a1c1c': '#f4efe4', '#ff4a3a': BZ }, E.ram), col: '#7a5a3a' });
  K.addEnemy('yf', { name: 'Mirmidón', desc: 'La guardia de Aquiles: más rápidos, más duros y mejor armados que un soldado común.', hp: 90, spd: 1.2, gold: 8, armor: .15, melee: 9,
    make: hop({ s: .054, helm: '#3a3d46', chest: '#3a3d46', crest: '#111111', crest2: CR, tunic: '#22242c', skirt: '#22242c', shield: '#3a3d46', boss: CR }), col: '#3a3d46' });
  // --- the bosses ---
  const out = (e, list) => { let i = 0; for (const [type, n] of list) for (let k = 0; k < n; k++) C.spawn(type, e.lane, Math.max(0, e.d - .5 - (i++) * .32)); };
  K.addEnemy('YC', { name: 'Cíclope', art: 'el ', desc: 'Jefe. Arranca peñascos y se los tira a tus torres. Cuando le queda media vida se enfurece y camina más rápido.', hp: 950, spd: .5, gold: 150, lives: 6, armor: .25, melee: 30, rock: true, enrage: [.5, 1.5], big: 1, boss: 1, make: () => E.cyclops(false), col: '#d6a57e',
    phases: [[.5, e => { C.ui('toast', '¡El cíclope se enfureció!', 'bad'); C.ringFx(e.x, e.z, 2, 0xff5a4a, .6); C.sfx('roar'); }]] });
  K.addEnemy('YM', { name: 'Minotauro', art: 'el ', desc: 'Jefe. Embiste y atropella todo lo que le pongan en el camino. A media vida brama y deja aturdidas las torres cercanas.', hp: 1500, spd: .52, gold: 220, lives: 8, armor: .3, melee: 34, charge: [6, 3], trample: 1, big: 1, boss: 1, make: () => E.minotaur(false), col: '#7a4a2c',
    phases: [[.5, e => { let any = false; for (const t of G.towers) if (!t.def.income && d2(t.x, t.z, e.x, e.z) < 13) { t.stun = 3; t.meet = 0; any = true; } C.ringFx(e.x, e.z, 3.6, 0xff5a4a, .7); G.cam.shake = .35; C.sfx('roar'); if (any) C.ui('toast', '¡El bramido del Minotauro aturdió tus torres!', 'bad'); e.cd = 0; }]] });
  K.addEnemy('YA', { name: 'Aquiles', desc: 'Jefe. Casi invulnerable… salvo mientras algo lo frena, lo aturde o lo hechiza: ese es su talón. El fuego también le duele. A media vida llama a sus mirmidones.', hp: 1150, spd: .8, gold: 300, lives: 10, melee: 40, guard: .3, big: 1, boss: 1,
    make: hop({ s: .1, helm: GO, chest: GO, crest: '#ffffff', crest2: CR, tunic: CR, skirt: CR, shield: GO, boss: CR, spear: 11, extra(b, L) { b.push([0, .6, -2.3, 6.8, L + 4.4, .6, CR], [0, L + 4.2, -2.1, 7.2, .8, 1.2, GO]); } }), col: GO,
    phases: [[.5, e => { ST.haste(e, 1.6, 7); out(e, [['yf', 6]]); C.ui('banner', '¡La furia de Aquiles!', 'Frénalo: solo así se le hiere'); C.ringFx(e.x, e.z, 2.4, 0xffc83d, .7); C.sfx('charge'); }]] });
  const trap = (e, list, msg) => { out(e, list); C.fxk('trap', r2(e.x), r2(e.z)); C.sfx('trTrampa'); G.cam.shake = Math.max(G.cam.shake, .3); if (msg) C.ui('toast', msg, 'bad'); };
  K.addEnemy('YH', { name: 'Caballo de Troya', art: 'el ', desc: 'Jefe final: un regalo de los aqueos. Cada vez que pierde una cuarta parte de su vida se abre la trampilla y saltan soldados. Si entra por la puerta, se acabó Troya.', hp: 3600, spd: .36, gold: 500, lives: 99, armor: .4, siege: 400, melee: 0, big: 1, boss: 1, make: trojanHorse, col: '#9a6a3c',
    phases: [[.75, e => trap(e, [['yf', 6]], '¡Se abrió el caballo: mirmidones!')], [.5, e => trap(e, [['yh', 3], ['yf', 5]], '¡Más soldados salen del caballo!')], [.25, e => trap(e, [['yk', 3], ['yf', 6]], '¡El caballo se vacía!')]],
    onDie(e) { trap(e, [['yf', 8]], '¡Era una trampa! Los últimos saltan de los restos.'); } });

  const WAVES = [
    [['ya', 8, 1.3, 0, 'N'], ['ya', 4, 1.3, 6, 'S']],
    [['ya', 8, 1, 0, 'S'], ['yc', 3, 1.6, 5, 'N'], ['ya', 5, 1, 8, 'N']],
    [['ya', 9, .9, 0, 'N'], ['yh', 2, 3, 3, 'S'], ['ya', 7, .9, 6, 'S'], ['yc', 4, 1.2, 10, 'N']],
    [['yp', 5, 1.1, 0, 'N'], ['ya', 12, .8, 1, 'S'], ['yc', 6, 1, 6, 'N'], ['yh', 2, 3, 10, 'N'], ['yp', 4, 1.1, 12, 'S']],
    [['ya', 10, .8, 0, 'N'], ['ya', 10, .8, 0, 'S'], ['YC', 1, 0, 6, 'N'], ['yc', 6, .9, 10, 'S'], ['yh', 3, 2.5, 12, 'S']],
    [['ys', 2, 5, 0, 'N'], ['ya', 14, .7, 1, 'N'], ['yh', 4, 2.4, 2, 'S'], ['yc', 8, .8, 8, 'S'], ['yp', 6, 1, 12, 'N']],
    [['yk', 4, 2.2, 0, 'N'], ['ya', 14, .7, 1, 'S'], ['yp', 8, .9, 4, 'S'], ['ye', 3, 2, 9, 'N'], ['yh', 4, 2.2, 12, 'N']],
    [['yo', 2, 4, 0, 'N'], ['yh', 6, 2, 1, 'N'], ['ys', 2, 5, 2, 'S'], ['yc', 12, .7, 3, 'S'], ['ye', 4, 1.8, 10, 'S'], ['yk', 3, 2.2, 12, 'N']],
    [['yy', 2, 5, 0, 'S'], ['yk', 6, 1.8, 0, 'N'], ['yp', 10, .8, 4, 'N'], ['ya', 16, .6, 6, 'S'], ['yt', 1, 0, 12, 'S'], ['yo', 2, 4, 12, 'N']],
    [['ya', 14, .6, 0, 'N'], ['yf', 8, .9, 0, 'S'], ['YM', 1, 0, 6, 'S'], ['yh', 5, 2, 8, 'N'], ['ys', 2, 5, 9, 'S'], ['yk', 4, 2, 14, 'N']],
    [['ym', 2, 6, 0, 'N'], ['yh', 8, 1.8, 0, 'S'], ['ye', 6, 1.5, 4, 'N'], ['yo', 2, 4, 6, 'S'], ['yf', 10, .8, 10, 'N'], ['yp', 8, .8, 12, 'S']],
    [['yg', 5, 1.6, 0, 'N'], ['yg', 5, 1.6, 1, 'S'], ['yp', 12, .7, 4, 'N'], ['yk', 6, 1.6, 6, 'S'], ['yt', 2, 6, 8, 'N'], ['yc', 14, .6, 12, 'S']],
    [['yy', 3, 4, 0, 'N'], ['yy', 3, 4, 1, 'S'], ['ys', 3, 4, 3, 'N'], ['yf', 14, .7, 5, 'S'], ['ye', 6, 1.4, 8, 'S'], ['ym', 2, 6, 10, 'N']],
    [['yt', 3, 5, 0, 'N'], ['yh', 10, 1.5, 0, 'S'], ['yf', 12, .7, 3, 'N'], ['ym', 2, 6, 5, 'S'], ['yo', 3, 4, 7, 'N'], ['yg', 6, 1.4, 10, 'S'], ['yk', 6, 1.6, 14, 'N']],
    [['yf', 12, .7, 0, 'N'], ['yf', 12, .7, 0, 'S'], ['YA', 1, 0, 7, 'N'], ['yo', 3, 4, 8, 'S'], ['yg', 6, 1.4, 10, 'S'], ['yh', 6, 1.8, 12, 'N'], ['ye', 6, 1.4, 14, 'S']],
    [['yt', 3, 5, 0, 'S'], ['yh', 10, 1.4, 0, 'N'], ['yp', 14, .6, 5, 'S'], ['yo', 3, 4, 7, 'N'], ['yc', 20, .45, 10, 'S'], ['ym', 3, 5, 12, 'N']],
    [['yk', 10, 1.3, 0, 'N'], ['yy', 5, 3, 0, 'S'], ['ys', 4, 3.5, 2, 'N'], ['yf', 16, .6, 8, 'S'], ['yt', 2, 6, 10, 'N'], ['ye', 8, 1.2, 12, 'N']],
    [['yg', 10, 1.1, 0, 'N'], ['yg', 10, 1.1, 1, 'S'], ['ym', 3, 5, 3, 'N'], ['yf', 20, .5, 5, 'S'], ['yh', 8, 1.5, 12, 'S'], ['yk', 8, 1.4, 14, 'N']],
    [['yh', 10, 1.3, 0, 'N'], ['yh', 9, 1.3, 1, 'S'], ['yt', 2, 6, 3, 'N'], ['yt', 2, 6, 5, 'S'], ['yo', 3, 4, 6, 'N'], ['yk', 14, 1, 12, 'S'], ['yy', 4, 3, 14, 'N'], ['ye', 8, 1.2, 16, 'S']],
    [['yf', 18, .5, 0, 'N'], ['yc', 20, .45, 2, 'S'], ['yh', 8, 1.5, 6, 'N'], ['YH', 1, 0, 9, 'N'], ['YM', 1, 0, 10, 'S'], ['yo', 4, 3, 10, 'S'], ['ym', 3, 5, 14, 'S'], ['yg', 12, .8, 16, 'N']]
  ];
  const SAY = ['Los aqueos desembarcan', 'Mensajeros: saltan por encima de tus hoplitas', 'Escudos de bronce al frente', 'Arpías desde las naves', '', 'Suena una flauta: todos corren más', 'Centauros a la carga… y algo que no se ve', 'Sacerdotes de Apolo: curan a los suyos', 'La hidra salió del pantano', '',
    'No la mires a los ojos', 'El cielo es de los pegasos', 'Tres cabezas piensan más que una', 'Arietes contra tus hoplitas', '', 'Diez años de guerra pesan', 'Estampida en la llanura', 'Todo el Olimpo está mirando', 'La última noche de la guerra', ''];

  /* ---------- the powers of the two ---------- */
  const IC = {
    jab: '<svg viewBox="0 0 34 34"><path d="M5 29 25 9" stroke="#8a5a32" stroke-width="3" stroke-linecap="round"/><path d="M22 4l9-1-1 9z" fill="#dfe6ff" stroke="#5b6aa8" stroke-width="1.4" stroke-linejoin="round"/><path d="M8 19l-4 1M13 15H8M15 26l1-4" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".75"/></svg>',
    muro: '<svg viewBox="0 0 34 34"><path d="M17 2v6M8 5v5M26 5v5" stroke="#c9ccd4" stroke-width="2.2" stroke-linecap="round"/><g fill="#d19a4a" stroke="#7a4a1c" stroke-width="1.5"><circle cx="8" cy="20" r="6.5"/><circle cx="26" cy="20" r="6.5"/><circle cx="17" cy="18" r="8.5"/></g><circle cx="17" cy="18" r="3" fill="#3b6fd9"/></svg>',
    enc: '<svg viewBox="0 0 34 34"><path d="M17 29 6 18a6.300 6.300 0 0 1 9-9l2 2 2-2a6.300 6.300 0 0 1 9 9z" fill="#ff6fae" stroke="#b8336f" stroke-width="1.4"/><path d="M12 16c1.500-3.500 6-3.500 7-.5s-2.500 5-5 3" fill="none" stroke="#fff" stroke-width="1.900" stroke-linecap="round"/><path d="M27 3v5M24.500 5.500h5" stroke="#ffc83d" stroke-width="2" stroke-linecap="round"/></svg>',
    ate: '<svg viewBox="0 0 34 34"><path d="M7 10c3-5 17-5 20 0v10c0 6-5 10-10 10S7 26 7 20z" fill="#e6dfcf" stroke="#8a7a5a" stroke-width="1.4"/><path d="M7 10l-1-5 5 3M27 10l1-5-5 3" fill="#e6dfcf" stroke="#8a7a5a" stroke-width="1.4" stroke-linejoin="round"/><circle cx="12.500" cy="16" r="4" fill="#fff" stroke="#8a7a5a"/><circle cx="21.500" cy="16" r="4" fill="#fff" stroke="#8a7a5a"/><circle cx="12.500" cy="16" r="1.800" fill="#222"/><circle cx="21.500" cy="16" r="1.800" fill="#222"/><path d="M17 19l-2 4h4z" fill="#ffc83d"/></svg>',
    eros: '<svg viewBox="0 0 34 34"><path d="M17 28 6.500 17.500a6 6 0 0 1 8.500-8.500l2 2 2-2a6 6 0 0 1 8.500 8.500z" fill="#ff5fa2" stroke="#fff" stroke-width="1.500"/><path d="M4 29 30 6" stroke="#ffc83d" stroke-width="2.400" stroke-linecap="round"/><path d="M31 5l-7 1 6 6z" fill="#ffc83d"/><path d="M4 29l1-5M4 29l5-1" stroke="#ffc83d" stroke-width="2" stroke-linecap="round"/></svg>'
  };
  function wallEnd(p) {   // the wall of shields goes down (or its time is up): one last shove
    const h = G.heroes[p.who], lv = h ? h.lv : 1;
    K.inR(p.x, p.z, 2, e => { C.hurt(e, 30 + 12 * lv, 'phys', h); if (e.alive) ST.knock(e, 1.3); }, true);
    C.ringFx(p.x, p.z, 2, 0xffc83d, .45); C.burst(p.x, .4, p.z, BZ, 18, 3, .12); C.sfx('slam');
  }
  G.PROPS.trMuro = { base: { block: true, r: .5, eng: 4, bw: .9, col: BZ },
    make() { const b = [[0, 0, .5, 14.6, .5, .5, WDD]]; for (let k = -2; k <= 2; k++) { const x = k * 2.9; b.push([x, .4, 0, 2.7, 5.4, .7, k & 1 ? BZL : BZ], [x, 2.4, -.45, 1.1, 1.1, .3, BLU], [x + 1.2, 0, .9, .3, 8.4, .3, WDD], [x + 1.2, 8.4, .9, .55, 1.2, .55, IRON]); } const g = new T.Group(); g.add(V.mesh(b, .1)); g.H = 1; return g; },
    anim(p) { p.g.scale.set(1, Math.min(1, p.t * 5) * (1 + Math.max(0, p.hit) * .5), 1); } };
  const HEROES = {
    lucho: { role: 'Lanza y escudo', proj: 'trJab', dmg: 16, rate: .75, range: 3.4, shot: 'arrow', make: o => dress(V.hero(o), 'lucho'),
      ab: [{ id: 'trJab', name: 'Jabalina de bronce', cd: 20, aim: 1.2, col: 0xffc83d, icon: IC.jab, desc: 'Apunta y lanza: atraviesa en línea recta a todos los enemigos, por tierra y por aire, sin que armadura alguna la detenga.',
        use(h, x, z) {
          let dx = x - h.x, dz = z - h.z; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
          const bx = h.x + dx * 9.5, bz = h.z + dz * 9.5, dmg = 80 + 34 * h.lv;
          K.inLine(h.x, h.z, bx, bz, .62, e => C.hurt(e, dmg, 'pierce', h));
          h.swing = 1; h.tAng = Math.atan2(dx, dz); C.fxk('jab', r2(h.x), r2(h.z), r2(bx), r2(bz)); C.sfx('trJab');
        } },
      { id: 'trMuro', name: 'Muro de escudos', cd: 26, icon: IC.muro, desc: 'Planta un muro en el camino más cercano: los enemigos se detienen hasta 8 s y, al caer, los empuja hacia atrás. Mientras tanto Lucho recibe mucho menos daño.',
        use(h) {
          const at = C.roadAt(h.x, h.z, 2.6); let lane = null, bd = 99;
          for (const k in at) { const p = C.roadPt(k, at[k]), d = Math.hypot(p.x - h.x, p.z - h.z); if (d < bd && at[k] > 1.5 && at[k] < G.world.paths[k].len - 1.5) { bd = d; lane = k; } }
          if (!lane) { C.ui('toast', 'Acércate al camino para plantar el muro.', 'bad'); C.sfx('error'); return false; }
          const p = C.roadPt(lane, at[lane]), hp = Math.round((240 + 70 * h.lv) * (1 + C.S.wave * .07));
          C.addProp('trMuro', p.x, p.z, { hp, max: hp, a: Math.atan2(p.dx, p.dz), life: 8, pd: C.roadAt(p.x, p.z, 1.2), who: h.idx, onGone: wallEnd });
          h.guard = 8; h.swing = 1; C.ringFx(p.x, p.z, 1.3, 0xffc83d, .4); C.burst(p.x, .3, p.z, '#d8c9a0', 14, 2.4, .12); C.sfx('trMuro');
        } }] },
    yorka: { role: 'Encanto y bendición', proj: 'trLuz', dmg: 11, rate: .5, range: 3.9, slow: .35, shot: 'star', make: o => dress(V.yorka(o), 'yorka'),
      ab: [{ id: 'trEnc', name: 'Encanto de Afrodita', cd: 24, aim: 2.4, col: 0xff8fc4, icon: IC.enc, desc: 'Elige una zona: los enemigos se enamoran, dan media vuelta y caminan de regreso unos segundos; además reciben más daño. A los jefes y a los que vuelan solo los frena.',
        use(h, x, z) {
          const r = this.aim, tt = 3.2 + .15 * h.lv;
          K.inR(x, z, r, e => { ST.charm(e, tt); ST.vuln(e, .2, tt + 1); C.hurt(e, 20 + 10 * h.lv, 'magic', h); });
          C.ringFx(x, z, r, 0xff8fc4, .8); C.flashFx(x, .4, z, r * 1.3, 0xffc4e0, .35); C.fxk('enc', r2(x), r2(z), r); C.sfx('trEnc');
        } },
      { id: 'trAte', name: 'Bendición de Atenea', cd: 38, icon: IC.ate, desc: 'Las torres cercanas trabajan 50% más rápido por 8 s, tus hoplitas se curan, los dos héroes recuperan vida y los espías cercanos quedan al descubierto.',
        use(h) {
          const n = K.cheer(h.x, h.z, 6, 8); K.heal(.3); h.buff = 8;
          for (const p of G.props) if (p.tw && p.max && d2(p.x, p.z, h.x, h.z) < 49) p.hp = p.max;
          K.inR(h.x, h.z, 7, e => ST.reveal(e, 7));
          C.ringFx(h.x, h.z, 6, 0xffe9a8, .8); C.burst(h.x, 1, h.z, '#ffc83d', 20, 3.2, .1); C.fxk('ate', r2(h.x), r2(h.z)); C.sfx('trAte');
          C.ui('toast', n ? '¡Atenea bendice ' + n + ' torres!' : 'Héroes curados. No había torres cerca.', 'good');
        } }] }
  };
  const DUO = { name: 'Flechazo de Eros', icon: IC.eros, col: '#ff8fc4', kills: 140, shout: '¡Todos enamorados!',
    desc: 'Cuando Lucho y Yorka están juntos y el corazón está lleno: una lluvia de flechas de Eros cae sobre TODO el mapa. Hiere a cada enemigo, lo deja más frágil y lo hace caminar de regreso; las torres se aceleran y los dos se curan por completo.',
    use(hs, C2, solo) {
      const s = C.S, dmg = 40 + 14 * s.wave, a = hs[0], b = hs[1] || hs[0], mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2; let i = 0;
      for (const e of G.enemies.slice()) if (e.alive) { ST.charm(e, 4.5); ST.vuln(e, .25, 7); C.hurt(e, e.def.boss ? dmg * 2.5 : dmg, 'pierce', hs[i++ % hs.length]); }
      K.cheer(mx, mz, 99, 7); K.heal(1); for (const p of G.props) if (p.tw && p.max) p.hp = p.max;
      for (const [r, t] of [[4, .5], [9, .8], [16, 1.1]]) C.ringFx(mx, mz, r, 0xff8fc4, t); C.flashFx(mx, 1, mz, 5, 0xffc4e0, .5); C.fxk('eros', r2(mx), r2(mz)); C.sfx('trEros');
    } };

  /* ---------- gifts ---------- */
  const GIFTS = [
    { id: 'bronce', name: 'Bronce templado', desc: 'Todas las torres hacen 12% más daño.', ico: 'dmg', mod: { dmg: .12 }, max: 3 },
    { id: 'hermes', name: 'Sandalias de Hermes', desc: 'Todas las torres trabajan 10% más rápido.', ico: 'rate', mod: { rate: .1 }, max: 3 },
    { id: 'aguila', name: 'Ojo de águila', desc: 'Todas las torres alcanzan 10% más lejos.', ico: 'range', mod: { range: .1 }, max: 2 },
    { id: 'midas', name: 'Toque de Midas', desc: 'Cada enemigo deja 15% más oro.', ico: 'gold', mod: { bounty: .15 }, max: 2 },
    { id: 'cosecha', name: 'Buena cosecha', desc: 'Las viñas dan 30% más oro.', ico: 't:trVin', mod: { 'income.trVin': .3 }, max: 2 },
    { id: 'forja', name: 'Forja de Hefesto', desc: 'Construir y mejorar cuesta 8% menos.', ico: 'gold', mod: { cost: -.08 }, max: 2 },
    { id: 'ares', name: 'Furia de Ares', desc: 'Lucho y Yorka hacen 25% más daño con sus ataques.', ico: 'hero', mod: { hero: .25 }, max: 2 },
    { id: 'musas', name: 'Las nueve musas', desc: 'Los poderes de los héroes se recargan 15% más rápido.', ico: 'time', mod: { cd: -.15 }, max: 2 },
    { id: 'roble', name: 'Escudos de roble', desc: 'Tus hoplitas tienen 40% más vida.', ico: 't:trFal', mod: { 'hp.trFal': .4 }, max: 2 },
    { id: 'flechados', name: 'Corazones flechados', desc: 'El Flechazo de Eros se carga 30% más rápido.', ico: 'duo', mod: { duo: .3 }, max: 2 },
    { id: 'ambrosia', name: 'Ambrosía', desc: 'Recuperan 3 vidas ahora mismo.', ico: 'life', max: 4, now() { C.S.lives += 3; } },
    { id: 'priamo', name: 'Tesoro de Príamo', desc: '120 de oro ahora mismo.', ico: 'gold', max: 9, now(c, h) { K.gold(120, h ? h.x : undefined, h ? h.z : undefined); } },
    { id: 'gemelos', name: 'Rayos gemelos', desc: 'Las Estatuas de Zeus lanzan sus rayos 50% más seguido.', ico: 't:trZeu', mod: { 'rate.trZeu': .5 }, rare: 1 },
    { id: 'eterno', name: 'Fuego eterno', desc: 'El fuego griego arde en el suelo el doble de tiempo.', ico: 't:trFue', mod: { 'pool.trFue': 1 }, rare: 1 },
    { id: 'trescientos', name: 'Refuerzos de Licia', desc: 'Cada Falange tiene un guerrero más.', ico: 't:trFal', flag: 'troop', rare: 1 },
    { id: 'orfeo', name: 'Canción inolvidable', desc: 'Las Liras de Orfeo frenan mucho más y alcanzan 15% más lejos.', ico: 't:trLir', mod: { 'slow.trLir': .35, 'range.trLir': .15 }, rare: 1 },
    { id: 'nike', name: 'Victoria alada', desc: 'Todas las torres: 20% más daño y 10% más rápidas.', ico: 'star', mod: { dmg: .2, rate: .1 }, rare: 1 },
    { id: 'cuerno', name: 'Cuerno de la abundancia', desc: '250 de oro ahora mismo y las viñas dan 40% más.', ico: 'gold', mod: { 'income.trVin': .4 }, rare: 1, now(c, h) { K.gold(250, h ? h.x : undefined, h ? h.z : undefined); } },
    { id: 'olimpo', name: 'Favor del Olimpo', desc: '8 vidas ahora mismo y los héroes hacen 30% más daño.', ico: 'life', mod: { hero: .3 }, rare: 1, now() { C.S.lives += 8; } },
    { id: 'almas', name: 'Almas gemelas', desc: 'El Flechazo de Eros se carga 60% más rápido.', ico: 'duo', mod: { duo: .6 }, rare: 1 }
  ];

  /* ---------- effects both phones draw ---------- */
  const FX = {
    jab(ax, az, bx, bz) {
      const m = new T.Mesh(C.unit, new T.MeshBasicMaterial({ color: 0xffe9a8 })); m.scale.set(.13, .13, 1.7); m.rotation.y = Math.atan2(bx - ax, bz - az);
      C.addFx(m, .28, (o, k) => { const x = ax + (bx - ax) * k, z = az + (bz - az) * k; o.position.set(x, .9, z); C.particle(x, .9, z, rnd(-.5, .5), rnd(.2, .9), rnd(-.5, .5), Math.random() < .5 ? '#ffe9a8' : BZ, .1, .4, 1); });
    },
    enc(x, z, r) { timer(.9, () => { for (let i = 0; i < 2; i++) { const a = Math.random() * 6.283, q = Math.sqrt(Math.random()) * r; C.particle(x + Math.cos(a) * q, .2, z + Math.sin(a) * q, 0, 1.7, 0, Math.random() < .6 ? '#ff8fc4' : '#ffd0e4', .12, .8, -.5); } }); },
    ate(x, z) { timer(.8, k => { for (let i = 0; i < 2; i++) { const a = k * 9 + i * 3.14, q = 1 + k * 4.5; C.particle(x + Math.cos(a) * q, .3 + k * 1.5, z + Math.sin(a) * q, 0, 1.2, 0, i ? '#ffffff' : '#ffe9a8', .11, .6, 0); } }); },
    eros(x, z) {
      for (let t = 0; t < 6.283; t += .16) { const hx = 16 * Math.pow(Math.sin(t), 3), hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t); C.particle(x + hx * .11, 2.6 + hy * .11, z, 0, .25, 0, '#ff5fa2', .17, 1.7, 0); }
      timer(1.7, () => { for (let i = 0; i < 3; i++) C.particle(rnd(0, G.W), 7, rnd(0, G.H), -1.5, -9, 0, Math.random() < .5 ? '#ff8fc4' : '#ffc83d', .13, .8, 0); for (const e of G.enemies) if (e.alive !== false && Math.random() < .1) C.particle(e.x, e.y + e.g.H, e.z, 0, 1.4, 0, '#ff8fc4', .11, .6, 0); });
    },
    trap(x, z) { C.particleBurst(x, 1.3, z, '#9a6a3c', 26, 3.2, .15); C.particleBurst(x, .4, z, '#d8c9a0', 14, 2.4, .12); }
  };

  /* ---------- the map ---------- */
  const WALL = ['#dccdaa', '#cdbd97', '#b9a880'], ROOF = '#c96a4a';
  K.addMap('troya', {
    name: 'La Guerra de Troya', tag: 'Mitología griega', stars: 3, isNew: 1, size: [42, 26],
    desc: 'Los aqueos desembarcan en la playa y marchan sobre Troya. Todo es nuevo: falanges que plantan cara en el camino, fuego griego, la lira de Orfeo, poderes de héroe distintos… y al final, un regalo de madera.',
    sky: ['#c8686a', '#ffd596'], sun: [0xffdcae, 2.6], hemi: [0xffe9d6, 0xa88a6a, 1.5], cloud: 0xffe9d2, seed: 1184, land: { pow: 4.6, noise: .14 },
    goal: { x: 36, z: 13 }, goalH: 5, homes: { N: [31.5, 10.5], S: [31.5, 15.5] }, halfNames: ['norte', 'sur'], laneNames: { N: 'la playa norte', S: 'la playa sur' }, laneShort: { N: 'Norte', S: 'Sur' },
    force: [[0, 3, 6, 22], [32, 3, 41, 22]], fit: [[37, 5.5, 6]],
    paths: {
      N: [[1.4, 5.5], [8.5, 5.5], [8.5, 10.5], [17.5, 10.5], [17.5, 3.5], [25.5, 3.5], [25.5, 9.5], [29.5, 9.5], [29.5, 12.5], [33.9, 12.5]],
      S: [[1.4, 20.5], [8.5, 20.5], [8.5, 15.5], [17.5, 15.5], [17.5, 22.5], [25.5, 22.5], [25.5, 16.5], [29.5, 16.5], [29.5, 13.5], [33.9, 13.5]]
    },
    liquid: {
      type: 'water', opacity: .86,
      cells() { const k = G.mapKit, o = []; for (let z = 0; z < k.H; z++) { for (let x = 0; x <= 3; x++) if (k.kind[k.I(x, z)] && (x <= 2 || k.noise(z * .6, 4.2) > .62)) o.push([x, z]); for (const x of z <= 6 || z >= 19 ? [13, 14] : [13]) if (k.kind[k.I(x, z)]) o.push([x, z]); } return o; },
      col(x, z, a) { return x <= 0 ? (a ? '#2196d6' : '#2a9edc') : x === 1 ? (a ? '#3fb8e0' : '#49c0e6') : x <= 3 ? (a ? '#6fd6e6' : '#7adcea') : a ? '#58b4dc' : '#64bce2'; }
    },
    music: MUSIC,
    txt: { end: ['¡Troya resiste!', 'Cayó Troya'], goal: 'la puerta de Troya', tip: 'Toca a un enemigo para marcarlo: todas las torres lo atacan primero. Y pon tus Falanges pegadas al camino.',
      how: 'Mapa especial: aquí nada es como en los demás. Las <b>Falanges</b> ponen hoplitas en el camino que detienen a los enemigos; el <b>Fuego griego</b> deja el suelo ardiendo; la <b>Lira</b> los frena; <b>Zeus</b> castiga al más fuerte. Cada torre llega a nivel 3 y después eliges una de dos especialidades. Cada pocas oleadas escogen un regalo de los dioses entre tres. Toca a un enemigo para marcarlo. Y cuando el botón redondo del corazón se llene, júntense y tóquenlo: el Flechazo de Eros. Jefes: el Cíclope, el Minotauro, Aquiles… y un caballo.' },
    tune: { hp: 1.05, fly: .85, late: [6, .07], coop: 1.45 },
    col: {
      path: ['#d9c7a0', '#cfbd95'], bed: '#c9b78a', dirt: ['#a8875c', '#b08f63'], dirtRock: '#a89f8e', stone: ['#c4b89e', '#b8ac92', '#978c74'], plaza: '#e0d6bf',
      rock: (h, a) => h >= 6 ? '#f4f1ea' : a ? '#b5a88e' : '#aa9d83',
      grass(x, z, i, a) {
        const k = G.mapKit, m = k.mark[i], v = ((k.noise(x * .5 + 9, z * .5 + 3) - .5) * 20) | 0;
        if (m === 2) return `rgb(${232 + (v >> 1)},${212 + (v >> 1)},${160 + (v >> 1)})`;                              // the beach
        if (m === 1) return a ? '#ddd2b8' : '#d2c7ac';                                                                  // the paving before the gate and the streets of the city
        if (m === 3) return `rgb(${(a ? 214 : 204) + v},${(a ? 186 : 176) + v},${(a ? 96 : 88) + (v >> 1)})`;           // wheat
        return `rgb(${(a ? 172 : 162) + v},${(a ? 176 : 166) + v},${(a ? 98 : 90) + (v >> 1)})`;
      }
    },
    build() {
      const k = G.mapKit, { K: KK, I, kind, hgt, block, mark, rocky, deco, shut, bumps, P1, hash, noise, GRK, M, re, inb } = k, S = k.S, GL = k.GL, R = k.R, W = k.W, H = k.H;
      const land = (x, z) => inb(x, z) && kind[I(x, z)] === KK.GRASS, free = (x, z) => land(x, z) && !block[I(x, z)] && !hgt[I(x, z)];
      for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) { const i = I(x, z); if (kind[i] !== KK.GRASS) continue; if (x <= 5 || (x === 6 && noise(z * .7, 1.3) > .5)) mark[i] = 2; else if (x >= 31) mark[i] = 1; else if (noise(x * .21 + 4, z * .21 + 9) > .66 && !P1(x, z)) mark[i] = 3; }
      // ---- Mount Ida behind the city, and low hills at the corners ----
      bumps([[39.5, 1.5, 5, 9], [41, 24, 4, 5]], (x, z) => x >= 36 && (z <= 3 || z >= 22), 1);
      bumps([[21.5, .4, 2.6, 3], [5.5, 25, 2.6, 2], [30, 25.4, 2.4, 3]], (x, z) => (z <= 1 || z >= 24) && !P1(x, z), 1);
      // ---- the walls of Troy: sloping stone, battlements, two gate towers and the great doors ----
      const wallRun = (x0, z0, x1, z1) => { const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = Math.abs(x1 - x0) + 1.1, d = Math.abs(z1 - z0) + 1.1, ns = d > w; S.push([cx, 0, cz, w + .5, .9, d + .5, WALL[2]], [cx, .9, cz, w, 1.4, d, WALL[0]], [cx, 2.3, cz, w + .16, .16, d + .16, WALL[1]]);
        const n = Math.round((ns ? d : w) / .62); for (let j = 0; j < n; j += 2) { const t = -(ns ? d : w) / 2 + .31 + j * .62; S.push(ns ? [cx - w / 2 + .14, 2.46, cz + t, .3, .34, .42, WALL[0]] : [cx + t, 2.46, cz + d / 2 - .14, .42, .34, .3, WALL[0]]); } };
      const tower = (x, z, h, r = 1.7) => { S.push([x, 0, z, r + .5, 1, r + .5, WALL[2]], [x, 1, z, r, h - 1, r, WALL[0]], [x, h, z, r + .3, .2, r + .3, WALL[1]]); for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) S.push([x + sx * (r / 2 + .02), h + .2, z + sz * (r / 2 + .02), .36, .4, .36, WALL[0]]); S.push([x - r / 2 - .02, h * .55, z, .06, .5, .22, '#3a2f2a']); };
      wallRun(35.1, 4.5, 35.1, 10.4); wallRun(35.1, 15.6, 35.1, 21.5); wallRun(35.1, 4.5, 41.4, 4.5); wallRun(35.1, 21.5, 41.4, 21.5);
      tower(35.1, 11.2, 3.5); tower(35.1, 14.8, 3.5); tower(35.1, 4.5, 3.1, 1.9); tower(35.1, 21.5, 3.1, 1.9);
      S.push([35.1, 1.85, 13, 1.1, .6, 2.2, WALL[0]], [35.1, 2.45, 13, 1.3, .18, 2.3, WALL[1]], [34.58, 0, 12.5, .12, 1.8, .96, WD], [34.58, 0, 13.5, .12, 1.8, .96, WDD], [34.5, .5, 13, .06, .12, 1.9, BZ], [34.5, 1.3, 13, .06, .12, 1.9, BZ], [34.5, .8, 12.92, .08, .3, .1, GO], [34.5, .8, 13.08, .08, .3, .1, GO]);
      for (const z of [11.2, 14.8]) { S.push([35.1, 3.7, z, .08, 1.7, .08, WDD], [35.1, 4.6, z + .42, .05, .7, .8, BLU], [35.1, 4.85, z + .42, .06, .22, .3, GO]); GL.push([34.2, 1.25, z, .16, .16, .16, '#ffb84a']); S.push([34.2, 0, z, .14, 1.2, .14, BZD], [34.2, 1.2, z, .3, .1, .3, BZ]); }
      shut(34, 4, 35, 21); shut(36, 4, 41, 21);
      // ---- inside the walls: the temple of Athena, the palace of Priam and the white houses ----
      k.temple(38.6, 13);
      for (const [x, z, s, kk] of [[37, 6.4, .17, 0], [39.3, 6.2, .15, 1], [40.6, 8.3, .16, 0], [37.4, 8.6, .15, 1], [37.2, 19.4, .17, 1], [39.6, 19.8, .15, 0], [40.6, 17.6, .16, 1], [37.5, 17.2, .15, 0]]) if (land(Math.floor(x), Math.floor(z))) VOX.put(S, GRK.oikos(kk), x, 0, z, s, kk ? 3 : 1);
      for (const [x, z] of [[36.5, 10.2], [36.5, 15.8], [40.9, 6], [40.9, 20]]) if (land(Math.floor(x), Math.floor(z))) VOX.put(S, GRK.cypress(1), x, 0, z, .15, 0);
      // ---- the beach: black ships, the camp of the Achaeans and a certain carpentry project ----
      for (const [z, s] of [[3.5, .17], [9.1, .15], [16.9, .15], [22.5, .17]]) VOX.put(S, GRK.trireme(), 1.25, -.38, z, s, 1);
      VOX.put(S, GRK.trireme(), .7, -.42, 12.9, .13, 2);
      const tent = (x, z, c1, c2, r) => { if (free(Math.floor(x), Math.floor(z)) && !P1(Math.floor(x), Math.floor(z))) deco(M.tent(c1, c2), x, z, .14, r, 2); };
      tent(4.6, 8.5, '#e6dcc4', CR, 1); tent(5.6, 10.6, '#d8cfb8', '#8e2a20', 1); tent(4.5, 15.4, '#e6dcc4', CR, 1); tent(5.6, 17.5, '#d8cfb8', '#8e2a20', 1); tent(4.5, 2.5, '#e6dcc4', CR, 1); tent(4.6, 23.3, '#d8cfb8', CR, 1);
      deco(GRK.horse(), 5.5, 13, .11, 1, 2); shut(5, 12, 6, 13);
      for (const [x, z, h] of [[4.5, 12.2, 1.5], [4.5, 13.8, 1.5], [6.6, 12.2, 1.3], [6.6, 13.8, 1.3]]) S.push([x, 0, z, .08, h, .08, WDD]);
      S.push([5.5, 1.3, 12.2, 2.2, .06, .1, WD], [5.5, 1.3, 13.8, 2.2, .06, .1, WD], [4.5, 1.5, 13, .1, .06, 1.7, WD], [6.9, 0, 13.3, .5, .1, .34, WD], [7, .1, 13.25, .3, .1, .3, WD], [6.8, 0, 12.6, .12, .3, .12, IRON]);
      for (const [x, z] of [[6.4, 9.4], [6.4, 16.5]]) if (free(Math.floor(x), Math.floor(z))) { S.push([x, 0, z, .4, .08, .12, WDD], [x, 0, z, .12, .08, .4, WDD]); GL.push([x, .08, z, .16, .2, .16, '#ff8a2a'], [x, .26, z, .09, .14, .09, '#ffd24a']); block[I(Math.floor(x), Math.floor(z))] = 1; }
      for (const [x, z, r] of [[3.6, 6.9, 0], [3.4, 18.9, 1], [6.3, 7.4, 1], [6.5, 18.6, 0]]) if (free(Math.floor(x), Math.floor(z))) { S.push([x, 0, z, .07, .9, .07, WDD], [x, .9, z, .1, .2, .1, IRON], [x + .2, 0, z + .1, .34, .34, .08, r ? CR : BZ], [x - .18, 0, z - .06, .06, .7, .06, WDD]); block[I(Math.floor(x), Math.floor(z))] = 1; }
      // ---- the river Scamander falls off the south edge ----
      this.falls = kind[I(13, H - 1)] === KK.WATER ? [{ x: 14, w: 2, col: '#9fdcf0' }] : [];
      // ---- the plain: the statue of Apollo, a burial mound, olive trees, cypresses, poppies ----
      if (free(21, 12)) { deco(GRK.statue(), 21.5, 12.5, .125, 0, 2); deco(GRK.brazier(), 21.5, 13.5, .1, 0, 1); GL.push([21.5, .36, 13.5, .2, .2, .2, '#ffb84a']); }
      for (const [x, z] of [[10.5, 12.5], [11.5, 13.5], [26.5, 12.5], [27.5, 13.5]]) if (free(Math.floor(x), Math.floor(z))) deco(GRK.column(6), x, z, .11, 0, 2);
      if (free(11, 12)) S.push([11, .78, 13, 1.3, .1, 1.3, MB[1]]);
      const pale = () => re(M.rock(), { [PC.st]: '#d3ccbc', [PC.stL]: '#e6dfcf', [PC.stD]: '#b9b3a6' }), FLW = ['#e23d3d', '#e23d3d', '#ffd23d', '#ffffff', '#b28dff'];
      for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
        const i = I(x, z); if (kind[i] !== KK.GRASS || block[i] || rocky[i] || mark[i] === 1 || x >= 33) continue;
        const np = P1(x, z), f = noise(x * .24 + 3, z * .24 + 7), r = R(), jx = x + .5 + (R() - .5) * .3, jz = z + .5 + (R() - .5) * .3;
        if (mark[i] === 2) { if (r < .04 && !np) deco(pale(), jx, jz, .08, (R() * 4) | 0, 1); else if (r < .1) S.push([jx, 0, jz, .14, .05, .14, '#f4efe4'], [jx + .05, .05, jz, .06, .04, .06, '#ffd9c8']); continue; }
        if (mark[i] === 3) { if (r < .5) for (let q = 0; q < 3; q++) S.push([x + .2 + R() * .6, 0, z + .2 + R() * .6, .06, .22 + R() * .12, .06, q & 1 ? '#e8c24a' : '#d9b03a']); continue; }
        const edge = x <= 7 || z <= 1 || z >= 24, p = np ? .02 : edge ? .34 : f > .6 ? .2 : .06;
        if (r < p) { const t = R(); if (t < .5) deco(GRK.olive(), jx, jz, .12 + R() * .03, (R() * 4) | 0, 2); else if (t < .86) deco(GRK.cypress((R() * 3) | 0), jx, jz, .13 + R() * .03, 0, 2); else deco(M.bush('#7d9668', '#a9bf92'), jx, jz, .1, 0, 1); }
        else if (r < p + .015 && !np) deco(GRK.stump(2 + ((R() * 3) | 0)), jx, jz, .1, (R() * 4) | 0, 2);
        else if (r < p + .03 && !np) deco(pale(), jx, jz, .09 + R() * .03, (R() * 4) | 0, 2);
        else if (r < p + .15) deco(M.flower(FLW[(R() * 5) | 0]), x + .2 + R() * .6, z + .2 + R() * .6, .055, 0, 0);
      }
    },
    extras(grp, anim) {
      const k = G.mapKit, sign = (o, x, y, z, w, h, tilt = 0) => { const s = k.panel(w, h, k.signDraw(Object.assign({ bg: '#efe6d2', ink: '#7a2a1c', ink2: '#3b2f2a', edge: '#c9a45a' }, o))); s.mesh.position.set(x, y, z); s.mesh.rotation.x = -tilt; grp.add(s.mesh); };
      sign({ title: 'PROYECTO SECRETO', sub: 'Definitivamente no es un caballo' }, 5.6, .3, 14.52, 2.3, .5, .5);
      sign({ title: 'TROYA', sub: 'No se aceptan regalos de madera' }, 32.4, .3, 15.02, 2.2, .5, .5);
      sign({ title: 'RÍO ESCAMANDRO', sub: 'Prohibido lavar armaduras' }, 15.4, .3, 13.02, 2, .44, .5);
      sign({ title: 'SE BUSCA: PARIS', sub: 'Por llevarse a Helena sin avisar' }, 21.5, .3, 14.52, 2.1, .46, .5);
      sign({ title: 'ESTACIONAMIENTO DE NAVES', sub: 'Máximo 10 años' }, 4.4, .3, 21.92, 2.5, .46, .5);
      // the fires at the gate and in the camp
      const fires = [[34.2, 1.4, 11.2], [34.2, 1.4, 14.8], [6.4, .5, 9.4], [6.4, .5, 16.5]].map(([x, y, z], i) => { const l = new T.PointLight(0xffa040, 5, i < 2 ? 5.5 : 4); l.position.set(x, y, z); grp.add(l); return l; });
      anim.push(t => { fires.forEach((l, i) => { l.intensity = 4.6 + Math.sin(t * 9 + i * 2) * 1.1 + Math.sin(t * 23 + i) * .5; }); });
    },
    kit: { towers: ['trFal', 'trArt', 'trFue', 'trZeu', 'trLir', 'trVin'], heroes: HEROES, duo: DUO, gifts: GIFTS, waves: WAVES, say: SAY, face: 'YH', fx: FX }
  });
})();
