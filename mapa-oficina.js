'use strict';
/* Hora de salida: the new office map (see especial.js). Friday, 5:35 pm, floor 14 (one minute per wave, up to 5:59). Last-minute work pours out of the
   meeting room and out of the Director's office, and all of it wants to land on the desks of Lucho and Yorka before six.
   Everything here is its own: eight towers, the powers of the two (Lucho works in Finance, Yorka in Human Resources), the
   enemies, five bosses, twenty-five waves, two surprises (the delivery that came early and the owner who drops by), whoever
   runs past with your money, the gifts, the power of the two together and the tune. The old map «El Corporativo» (world.js) is another office: nothing is shared with it. */
(() => {
  const K = G.KIT, C = G.core, T = THREE, V = VOX, E = V.ENEMY, PC = V.C, { EN, ST, rnd, d2, r2 } = C;
  const GO = PC.gold, GOD = PC.goldD, RED = '#e0433a', REDD = '#b82e2a', BLU = '#3b82f6', BLUD = '#2a5fc0', NAVY = '#1f2a52', GRY = '#aeb4bf', GRYD = '#8e95a3', GRYL = '#d3d6dc', DRK = '#2a2d36', BLK = '#1c1c22',
    PAP = '#f6f3ea', WHT = '#ffffff', YEL = '#ffd23d', YELD = '#e0a91a', TEAL = '#2f8f8a', WD = '#b07a4a', WDL = '#c99664', WDD = '#8a5a34', PNK = '#ff8fc4', PNKD = '#e86aa6', GRN = '#3fae6a', GRND = '#2a8550', ORG = '#ff8a2a',
    CREAM = '#f1e3c8', JEAN = '#46608f', KRA = '#d8a868', KRAD = '#b8874a', BILL = '#6cc486', BILLD = '#2f8a50', ANT = '#8a3b24', ANTD = '#6a2a18', COF = '#5a3a22', WAT = '#7cc4f0', WATD = '#5aa8dc', WATL = '#bfe6ff', SKIN = '#e0b48f', FLOOR = '#5a6170';
  const timer = (life, f) => { const m = new T.Mesh(C.unit, new T.MeshBasicMaterial()); m.visible = false; C.addFx(m, life, (o, k) => f(k)); };

  /* ---------- sounds and the tune ---------- */
  K.sfx({
    ofGrapa() { const s = G.synth; s.noise(.05, .2, 2400); s.tone(210, 120, .07, 'square', .05); },
    ofTarjeta() { const s = G.synth; s.noise(.06, .1, 5200); s.tone(900, 500, .07, 'triangle', .04); },
    ofNota() { const s = G.synth; s.tone(1250, 900, .08, 'sine', .05); s.noise(.04, .05, 6000, .02); },
    ofAgua() { const s = G.synth; s.tone(240, 150, .1, 'sine', .1); s.tone(300, 170, .1, 'sine', .09, .09); s.tone(210, 130, .12, 'sine', .08, .18); },
    ofSplash() { const s = G.synth; s.noise(.32, .2, 1500); s.tone(180, 90, .22, 'sine', .08); },
    ofHervor() { const s = G.synth; s.noise(.3, .09, 5200); s.tone(520, 760, .14, 'sine', .04, .04); s.tone(640, 880, .12, 'sine', .03, .14); },
    ofTri() { const s = G.synth; s.tone(120, 104, .26, 'sawtooth', .028); s.noise(.2, .045, 3400); },
    ofReset() { const s = G.synth; s.tone(660, 90, .24, 'square', .05); s.tone(392, 392, .09, 'triangle', .08, .3); s.tone(523, 523, .09, 'triangle', .08, .38); s.tone(784, 784, .16, 'triangle', .08, .46); },
    ofPpt() { const s = G.synth; s.noise(.05, .14, 3000); s.tone(294, 277, .5, 'triangle', .07, .06); s.tone(262, 220, .8, 'triangle', .06, .5); },
    ofBono() { const s = G.synth; s.arp([988, 1319, 1568, 1976, 2637], 'triangle', .08, .05, .12); s.noise(.12, .05, 7000); },
    ofDin() { const s = G.synth; s.tone(880, 1320, .12, 'square', .045); s.tone(1320, 880, .12, 'square', .045, .12); s.arp([523, 659, 784, 1047], 'triangle', .07, .07, .16); },
    ofPito() { const s = G.synth; for (let i = 0; i < 3; i++) s.tone(2300, 2100, .07, 'square', .04, i * .08); s.noise(.25, .04, 6000); },
    ofSalida() { const s = G.synth; for (let i = 0; i < 7; i++) { s.tone(1568, 1568, .1, 'square', .05, i * .11); s.tone(1976, 1976, .1, 'triangle', .07, i * .11 + .05); } s.arp([523, 659, 784, 1047, 1319], 'triangle', .1, .09, .4); },
    ofCaida() { const s = G.synth; s.tone(520, 60, .6, 'sawtooth', .07); s.noise(.3, .12, 500, .1); },
    ofTel() { const s = G.synth; for (let i = 0; i < 2; i++) { s.tone(1400, 1400, .09, 'square', .045, i * .24); s.tone(1750, 1750, .09, 'square', .045, i * .24 + .09); } },
    ofSello() { const s = G.synth; s.noise(.08, .25, 600); s.tone(140, 80, .14, 'square', .09); },
    ofRecluta() { const s = G.synth; s.arp([523, 659, 880], 'square', .06, .035, .09); s.tone(880, 1175, .14, 'triangle', .05, .18); },
    ofDinero() { const s = G.synth; s.tone(988, 988, .07, 'square', .05); s.tone(1319, 1319, .26, 'square', .05, .08); s.tone(2637, 2637, .2, 'triangle', .04, .1); },
    ofTijera() { const s = G.synth; for (let i = 0; i < 2; i++) { s.noise(.07, .16, 6500, i * .16); s.tone(2600, 1500, .07, 'square', .035, i * .16); s.tone(700, 420, .08, 'sawtooth', .04, i * .16 + .06); } },
    ofAlarma() { const s = G.synth; for (let i = 0; i < 5; i++) s.tone(i & 1 ? 1865 : 1480, i & 1 ? 1865 : 1480, .06, 'square', .035, i * .065); },
    ofDueno() { const s = G.synth; s.arp([392, 494, 587, 784], 'sawtooth', .16, .05, .22); s.tone(196, 196, .5, 'triangle', .08); },
    ofPausa() { const s = G.synth; s.tone(1900, 2100, .16, 'square', .03); s.tone(330, 330, .08, 'triangle', .08, .2); s.tone(440, 440, .08, 'triangle', .08, .32); s.tone(550, 550, .12, 'triangle', .08, .44); },
    ofLunes() { const s = G.synth; s.tone(330, 150, .8, 'sine', .1); s.tone(196, 110, .7, 'triangle', .05, .15); },
    ofCambio() { const s = G.synth; s.tone(300, 900, .25, 'sawtooth', .05); s.tone(900, 300, .25, 'sawtooth', .05, .25); }
  }, { ofSalida: [40, 40, 40, 40, 120], ofCaida: 60, ofSello: 30 });
  // An original tune with the air of lift music: a lazy bossa that gets faster as six o'clock gets closer (one copy per speed).
  const MEL = 'E4:3 G4:3 B4:2 A4:3 G4:2 E4:3 F4:3 A4:3 C5:2 B4:2 A4:1 G4:2 F4:3 ' +
    'G4:3 B4:3 D5:2 C#5:3 B4:2 A4:3 F4:2 A4:1 D5:3 C5:2 B4:3 G4:2 -:3 ' +
    'E5:3 D5:1 B4:2 G4:2 A4:3 C5:3 E5:2 A4:2 C5:1 F5:3 E5:2 D5:3 C5:2 Ab4:3 ' +
    'G4:3 B4:2 E5:3 C#5:2 E5:1 G5:3 E5:2 F5:2 D5:2 B4:2 G4:2 C5:5 -:3';
  const BAR = (a, b) => `${a}:3 ${b}:1 ${b}:3 ${a}:1 `;
  const BASS = BAR('C3', 'G3') + BAR('C3', 'G3') + BAR('D3', 'A3') + BAR('G2', 'D3') + BAR('E3', 'B3') + BAR('A2', 'E3') + BAR('D3', 'A3') + BAR('G2', 'D3') +
    BAR('C3', 'G3') + BAR('A2', 'E3') + BAR('F2', 'C3') + 'F2:3 Ab2:1 C3:3 F2:1 ' + BAR('E3', 'B3') + BAR('A2', 'E3') + 'D3:2 A3:2 G2:2 D3:2 C3:3 G3:1 C3:4';
  const MUS = [.25, .218, .19, .166].map(step => ({ step, wave: 'triangle', bwave: 'sine', vol: .9, bvol: 1.15, hold: .72, mel: MEL, bass: BASS }));

  /* ---------- letters made of little boxes, for what the models have written on them ---------- */
  const GLY = { 0: '###|# #|# #|# #|###', 1: ' # |## | # | # |###', 2: '###|  #|###|#  |###', 3: '###|  #| ##|  #|###', 4: '# #|# #|###|  #|  #', 5: '###|#  |###|  #|###', 6: '###|#  |###|# #|###', 7: '###|  #| # | # | # ', 8: '###|# #|###|# #|###', 9: '###|# #|###|  #|###',
    ':': '   | # |   | # |   ', '+': '   | # |###| # |   ', '?': '###|  #| ##|   | # ', '!': ' # | # | # |   | # ', '#': '# #|###|# #|###|# #', $: ' ####|# #  | ### |  # #|#### ', '%': '# #|  #| # |#  |# #', '-': '   |   |###|   |   ', '/': '  #|  #| # |#  |#  ', '(': ' # |#  |#  |#  | # ', ' ': '   |   |   |   |   ',
    A: ' # |# #|###|# #|# #', B: '## |# #|## |# #|## ', C: '###|#  |#  |#  |###', D: '## |# #|# #|# #|## ', E: '###|#  |## |#  |###', F: '###|#  |## |#  |#  ', G: '###|#  |# #|# #|###', H: '# #|# #|###|# #|# #', I: '###| # | # | # |###', J: '  #|  #|  #|# #|###', K: '# #|# #|## |# #|# #', L: '#  |#  |#  |#  |###',
    M: '#   #|## ##|# # #|#   #|#   #', N: '#  #|## #|# ##|#  #|#  #', O: '###|# #|# #|# #|###', P: '###|# #|###|#  |#  ', Q: '###|# #|# #|###|  #', R: '## |# #|## |# #|# #', S: '###|#  |###|  #|###', T: '###| # | # | # | # ', U: '# #|# #|# #|# #|###', V: '#   #|#   #|#   #| # # |  #  ', W: '# #|# #|###|###|# #', X: '# #|# #| # |# #|# #', Y: '# #|# #| # | # | # ', Z: '###|  #| # |#  |###' };
  // write `str` on a face of a model: 'f' front (+z), 'b' back, 'r' the +x side, 'l' the -x side; c: centre along the face, top: its top edge, p: where the face is, u: size of a dot
  const wr = (b, str, c, top, p, u, col, face = 'f', d = .2) => {
    const gs = [...str].map(ch => (GLY[ch] || GLY[' ']).split('|')), w = gs.reduce((a, g) => a + g[0].length + 1, -1); let at = 0;
    for (const rows of gs) {
      const n = rows[0].length;
      for (let j = 0; j < 5; j++) for (let i = 0; i < n; i++) {
        if (rows[j][i] !== '#') continue; let k = i; while (k < n - 1 && rows[j][k + 1] === '#') k++;
        const o = (at + (i + k) / 2 - (w - 1) / 2) * u, len = (k - i + 1) * u, y = top - (j + 1) * u;
        if (face === 'f') b.push([c + o, y, p, len, u, d, col]); else if (face === 'b') b.push([c - o, y, p, len, u, d, col]); else if (face === 'r') b.push([p, y, c - o, d, u, len, col]); else b.push([p, y, c + o, d, u, len, col]);
        i = k;
      }
      at += n + 1;
    }
  };
  const eyes = (b, x, y, z, w = 1, h = 1.1, c = '#17171c') => b.push([x, y, z, w, h, .18, c], [-x, y, z, w, h, .18, c]);
  const ring = (b, y, r, w, h, col) => { for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) b.push([sx * r, y, sz * r, w, h, w, col]); };

  /* ---------- the pending work: things with legs ---------- */
  // Whatever `body` draws walks on two thin legs and swings two thin arms (kind 'walk', as the people do). Its boxes start at height L.
  function thing(body, o = {}) {
    const s = o.s || .06, L = o.L ?? 2.4, lx = o.lx ?? 1.5, ax = o.ax ?? 3.4, ay = o.ay ?? L + 3.4, A = o.A ?? 2.8, LC = o.leg || DRK, g = new T.Group(), b = [];
    body(b, L); g.add(V.mesh(b, s));
    const mk = (x, boxes, py) => { const m = V.mesh(boxes, s); m.position.set(x * s, py * s, 0); g.add(m); return m; };
    const leg = () => [[0, -L, 0, .8, L, .8, LC], [0, -L, .5, 1.3, .7, 2, o.shoe || BLK]];
    mk(lx, leg(), L); mk(-lx, leg(), L);
    const arm = side => { const a = [[0, -A, 0, .7, A, .7, LC], [0, -A - .9, 0, 1.2, 1.1, 1.2, o.hand || WHT]]; if (o.arm) o.arm(a, side); return a; };
    mk(ax, arm(1), ay); mk(-ax, arm(-1), ay);
    g.kind = 'walk'; g.H = (o.H || L + 7) * s; return g;
  }
  const lump = (b, s, H, kind = 'slime') => { const g = new T.Group(); g.add(V.mesh(b, s)); g.kind = kind; g.H = H * s; return g; };
  // «¿Te puedo hacer una preguntita?»: a speech balloon that hops along
  const mPregunta = () => { const b = [[0, 1.6, 0, 6.4, 4.8, 2.6, WHT], [0, 2.1, 0, 7.2, 3.8, 2.3, WHT], [0, 1.6, 0, 6.6, .4, 2.7, '#c9d4ea'], [-1.7, .3, 0, 1.6, 1.5, 1.5, WHT], [-2.5, -.3, 0, .9, .8, 1, WHT]]; wr(b, '?', 0, 6, 1.36, .72, BLU); wr(b, '?', 0, 6, -1.36, .72, BLU, 'b'); return lump(b, .062, 6.8); };
  // «¿Cómo vas?»: the one who rolls by on the chair every five minutes, mug in hand
  const mComoVas = () => {
    const s = .064, g = new T.Group(), SH = '#f28a3c', SHD = '#cf6a22', HR = '#5a3a22', CH = '#3f74d8', CHD = '#2d57ab', b = [
      [0, .9, 0, 7.2, .5, 1.1, GRYD], [0, .9, 0, 1.1, .5, 7.2, GRYD], [0, 1.4, 0, 1.1, 1.8, 1.1, GRYD], [0, 3.2, 0, 6.8, 1, 6, CH], [0, 3, 0, 6.2, .3, 5.4, CHD], [0, 4.6, -3.2, 7.6, 7.4, 1.2, CH], [0, 5.4, -3.9, 5.6, 5.4, .3, CHD], [3.75, 4.2, .4, .8, 1.6, 4.4, GRYD], [3.75, 5.8, .4, 1.2, .5, 4.8, CHD], [0, 4.2, -3, 1.2, 1, .9, GRYD],
      [1.55, 4.2, 1.8, 2.1, 1.7, 4.8, JEAN], [-1.55, 4.2, 1.8, 2.1, 1.7, 4.8, JEAN], [1.55, 2.6, 4.7, 1.9, 2.6, 1.8, JEAN], [-1.55, 2.2, 5.1, 1.9, 2.6, 1.8, JEAN], [1.55, 1.6, 5.3, 2, 1, 3, WHT], [-1.55, 1.4, 5.9, 2, 1, 3, WHT], [1.55, 1.6, 5.3, 2.05, .3, 3.05, RED], [-1.55, 1.4, 5.9, 2.05, .3, 3.05, RED],
      [0, 5, -.6, 5.8, 5.4, 3.2, SH], [0, 5, -.6, 5.9, .6, 3.3, SHD], [0, 9.9, .5, 2.4, .5, 1.2, WHT], [.75, 7.4, 1.04, .3, 2.6, .1, GRND], [-.75, 7.4, 1.04, .3, 2.6, .1, GRND], [0, 6, 1.08, 1.6, 1.6, .12, WHT], [0, 6.9, 1.16, 1, .4, .06, GRND],
      [0, 10.4, -.4, 6.6, 5.6, 5.6, SKIN], [0, 15.8, -.6, 6.9, 1.1, 5.9, HR], [0, 12.6, -3.3, 6.9, 3.6, .6, HR], [3.4, 13, -1, .5, 2.9, 4.4, HR], [-3.4, 13, -1, .5, 2.9, 4.4, HR], [.8, 16.7, 1, 4.6, .9, 2.8, HR], [-1.6, 16.6, 1.4, 1.6, .6, 1.8, HR],
      [1.6, 14.5, 2.45, 1.7, .4, .2, HR], [-1.6, 14.9, 2.45, 1.7, .4, .2, HR], [0, 11.2, 2.42, 3.4, 1.3, .2, '#7a3a30'], [0, 11.8, 2.5, 3, .6, .14, WHT],
      [3.7, 8, -.3, 1.7, 2.3, 2, SH], [4.5, 9.4, -.1, 1.6, 2.2, 1.8, SH], [4.9, 11.4, 0, 1.4, 2.6, 1.5, SKIN], [5.05, 13.8, 0, 1.9, 1.7, 1, SKIN], [4.4, 15.4, 0, .5, 1, .8, SKIN], [5.1, 15.4, 0, .5, 1.2, .8, SKIN], [5.8, 15.3, 0, .5, .9, .8, SKIN],
      [-3.65, 6.8, -.2, 1.7, 3.5, 2, SH], [-3.7, 6.8, 1.7, 1.5, 1.4, 2.6, SKIN], [-3.7, 6.6, 3.6, 2, 2.2, 2, WHT], [-3.7, 8.7, 3.6, 1.5, .15, 1.5, COF], [-5, 7, 3.6, .5, 1.3, .6, WHT]];
    eyes(b, 1.6, 12.9, 2.45, 1.1, 1.2); wr(b, '?', -3.7, 8.5, 4.64, .3, RED);
    g.add(V.mesh(b, s)); E.wheels(g, s, [[3.6, 0], [-3.6, 0], [0, 3.6], [0, -3.6]], 1.9); g.kind = 'ram'; g.H = 18 * s; return g;
  };
  // «Final_final_v3»: a fat folder held together with rubber bands, and with bags under its eyes
  const mFinal = () => thing((b, L) => {
    b.push([0, L, -1.5, 7.6, 6.2, .5, KRAD], [-2.1, L + 6.2, -1.5, 3, .9, .5, KRAD], [0, L, 0, 7.4, .5, 3.4, KRAD], [0, L, 1.55, 7.6, 5.4, .5, KRA]);
    for (const [x, y, z, w, h, c] of [[.2, .4, -1, 6.8, 6.1, WHT], [-.2, .4, -.5, 6.9, 5.7, PAP], [.3, .4, 0, 6.8, 6.4, '#fff3a8'], [-.1, .4, .5, 6.9, 5.8, WHT], [.1, .4, 1, 6.8, 6, PAP]]) b.push([x, L + y, z, w, h, .4, c]);
    b.push([0, L + .3, 0, 7.9, .55, 4.1, RED], [2.7, L - .15, 0, .6, 6, 4.1, RED], [2.7, L + .2, 2.05, 1.1, .8, .4, REDD]);
    b.push([-.75, L + 1.05, 1.86, 5.4, 2.75, .12, WHT]); wr(b, 'FINAL', -.75, L + 3.6, 1.94, .23, REDD); wr(b, 'V3', -.75, L + 2.3, 1.94, .23, BLU);
    b.push([.8, L + 4.05, 1.86, 1, 1, .14, '#17171c'], [-2.2, L + 4.05, 1.86, 1, 1, .14, '#17171c'], [.8, L + 4.7, 1.92, 1.2, .35, .12, KRAD], [-2.2, L + 4.7, 1.92, 1.2, .35, .12, KRAD]);
  }, { s: .066, L: 2.2, lx: 1.9, ax: 4.3, hand: KRA });
  // what comes out of it: «v4», «ahora sí» and «ahora sí la buena»
  const mVersion = n => thing((b, L) => {
    const c = ['#cfe6ff', '#ffe49a', '#c4efcc'][n], cd = [BLU, YELD, GRN][n], t = [['V4'], ['AHORA', 'SI'], ['LA', 'BUENA']][n];
    b.push([0, L, 0, 5, 6, .9, c], [1.9, L + 5, .1, 1.3, 1.1, .95, WHT], [0, L, 0, 5.1, .5, 1, cd]); t.forEach((q, i) => t.length > 1 ? wr(b, q, 0, L + 3.45 - i * 1.4, .5, .22, cd) : wr(b, q, 0, L + 3.3, .5, .42, cd)); eyes(b, 1.05, L + 4, .5, .8, .9);
    for (const y of [.75, 5.4]) b.push([-.7, L + y, .5, 2.6, .18, .08, cd]);
  }, { s: .05, L: 2, lx: 1.1, ax: 2.9, hand: [BLU, YELD, GRN][n] });
  // the office group chat: a phone that flies, 99+ unread (the gossip that comes out of it is the paper plane of vox.js)
  const mGrupo = () => {
    const s = .078, TE = '#1f9b8e', b = [[0, 0, 0, 6.8, 11, 1.3, '#23262f'], [0, .7, .62, 6, 9.6, .14, '#efe6d6'], [0, 8.8, .72, 6, 1.5, .1, TE], [0, .7, .72, 6, 1, .1, WHT], [2.4, .8, .8, .8, .8, .1, TE], [0, 1.6, -.7, 5.6, 7.6, .1, '#31353f'], [1.6, 8.6, -.75, 1.6, 1.6, .2, '#11131a'], [3.5, 6.4, 0, .2, 1.6, .7, GRYD]];
    [[-2.2, '#e0b48f', '#2a2019'], [-1.2, '#c98a62', '#5a3a22'], [-.2, '#f0c9a4', '#c9ccd4']].forEach(([x, k, h]) => b.push([x, 9.1, .8, .8, .9, .1, k], [x, 9.75, .84, .85, .3, .1, h]));
    b.push([1.5, 9.4, .8, 2, .3, .08, WHT]);
    for (const [x, y, w, c] of [[-.8, 7.1, 3.8, WHT], [-1.2, 5.7, 3, WHT], [1, 4.4, 3.4, '#c9f0c0'], [-.6, 3, 4.2, WHT], [-1.5, 1.9, 2.4, WHT]]) b.push([x, y, .76, w, 1, .1, c], [x - w * .12, y + .4, .83, w * .6, .22, .05, '#9aa0aa']);
    b.push([3.7, 10, .5, 6, 3.3, 1.7, RED], [3.7, 10.5, .5, 6.6, 2.3, 1.6, RED]); wr(b, '99+', 3.7, 12.7, 1.38, .44, WHT);
    b.push([-4.9, 6.6, .3, 3, 2, 1, WHT], [-4.2, 6, .3, .8, .7, .8, WHT], [-5.6, 7.3, .85, .5, .5, .1, GRYD], [-4.9, 7.3, .85, .5, .5, .1, GRYD], [-4.2, 7.3, .85, .5, .5, .1, GRYD], [4.6, 3.4, .3, 2.6, 1.8, 1, '#c9f0c0'], [4, 2.8, .3, .8, .7, .8, '#c9f0c0'], [4.6, 4, .85, 1.5, .3, .1, BILLD]);
    const g = lump(b, s, 13, 'float'); g.H = 1; return g;
  };
  // «gasto hormiga»: an ant with its take-away coffee on its back and your coin in its mouth
  const mHormiga = () => {
    const s = .06, b = [[0, 1.7, -3.6, 3.8, 3.2, 4, ANT], [0, 2.1, -3.6, 4.2, 2.4, 3.2, ANT], [0, 2.3, -5.4, 2.6, 1.8, .8, ANTD], [0, 1.9, -.7, 2.2, 2.2, 2.4, ANTD], [0, 2.1, 2.4, 3.8, 3.4, 3.2, ANT], [0, 2.5, 2.4, 4.2, 2.4, 2.6, ANT],
      [1.1, 3.6, 4.05, 1.3, 1.5, .2, WHT], [-1.1, 3.6, 4.05, 1.3, 1.5, .2, WHT], [1, 3.8, 4.18, .6, .8, .12, '#17171c'], [-1, 3.8, 4.18, .6, .8, .12, '#17171c'], [1.1, 5.5, 2.8, .35, 1.8, .35, ANTD], [-1.1, 5.5, 2.8, .35, 1.8, .35, ANTD], [1.4, 7.1, 3.3, .7, .7, .9, ANTD], [-1.4, 7.1, 3.3, .7, .7, .9, ANTD],
      [0, 1.3, 4.7, 2.4, 2.4, .5, GO], [0, 1.8, 4.7, 1.5, 1.4, .62, GOD],
      [0, 4.6, -3.2, 2.6, 4, 2.6, WHT], [0, 5.5, -3.2, 2.8, 1.8, 2.8, '#b07a4a'], [0, 8.6, -3.2, 3, .7, 3, COF], [0, 9.3, -3.2, 2.4, .3, 2.4, COF], [.6, 9.6, -2.6, .5, .1, .5, BLK], [0, 6, -1.76, 1.1, .9, .1, WHT]];
    const g = V.quadruped(b, [[0, -2.2, 0, .5, 2.4, .5, ANTD], [0, -2.2, .2, .7, .4, .9, ANTD]], 2, 2.2, 1.7, s), m = V.mesh([[2.2, 0, -.6, .5, 2.4, .5, ANTD], [-2.2, 0, -.6, .5, 2.4, .5, ANTD]], s); g.add(m); g.H = 10 * s; return g;
  };
  // the follow-up meeting: a table that walks, with its chairs, a laptop, papers and cold coffee
  const mJunta = () => {
    const b = [[0, 3, 0, 9.4, .7, 5.4, WD], [0, 2.5, 0, 8.6, .5, 4.6, WDD], [-2.2, 3.7, .4, 2.6, .2, 1.8, GRYD], [-2.2, 3.9, -.5, 2.6, 1.7, .2, DRK], [-2.2, 4.1, -.38, 2.2, 1.3, .06, '#7dc4ff'],
      [1.2, 3.7, 1, 1.6, .1, 2.1, PAP], [2.9, 3.7, -.8, 1.6, .16, 2.1, PAP], [.6, 3.7, -1.2, .8, .9, .8, WHT], [.6, 4.5, -1.2, .6, .12, .6, COF], [3.4, 3.7, 1.5, .8, .9, .8, '#ffd9a8'], [0, 3.7, 0, 1.3, .35, 1.3, BLK], [0, 4.05, 0, .5, .15, .5, RED]];
    for (const x of [-2.6, 2.6]) for (const f of [1, -1]) b.push([x, 1.9, f * 3.6, 2.2, .5, 2, '#3b4a6b'], [x, 2.4, f * 4.5, 2.2, 3, .5, '#3b4a6b'], [x, 0, f * 3.6, .5, 1.9, .5, GRYD]);
    const g = V.quadruped(b, [[0, -3, 0, .9, 3, .9, GRYD], [0, -3, 0, 1.3, .4, 1.3, DRK]], 3.9, 3, 2, .07); g.H = 5.6 * .07; return g;
  };
  // «ya que estás…»: a ball of favours that keeps growing
  const mFavor = () => {
    const b = [[0, 0, 0, 5, 5, 5, '#fff8d0'], [0, .5, 0, 5.6, 4, 4, '#fff8d0'], [0, .5, 0, 4, 4, 5.6, '#fff8d0'], [1.3, 2.9, 2.85, .9, 1.1, .12, DRK], [-1.3, 2.9, 2.85, .9, 1.1, .12, DRK], [0, 1.3, 2.85, 1.2, .9, .12, '#7a3a30']];
    for (const [x, y, z, w, h, d, c] of [[-1.4, 3.6, 2.6, 2, 2, .3, PNK], [1.9, .3, 2.6, 1.8, 1.8, .3, '#9fe3a8'], [2.75, 2.4, .6, .3, 2, 2, '#9fd0ff'], [2.75, .4, -1.4, .3, 1.8, 1.8, PNK], [-2.75, 1.6, -.6, .3, 2.2, 2.2, YEL], [-2.75, 3.2, 1.4, .3, 1.6, 1.6, '#9fe3a8'],
      [.8, 4.9, -.8, 2, .3, 2, '#ffb37a'], [-1.2, 4.9, 1, 1.8, .3, 1.8, '#9fd0ff'], [.6, 2.6, -2.75, 2.2, 2.2, .3, YEL], [-1.6, .4, -2.75, 1.8, 1.8, .3, '#ffb37a']]) b.push([x, y, z, w, h, d, c]);
    return lump(b, .06, 5.4);
  };
  // the small print: a rolled contract nobody reads, with its seal and the cross where you sign
  const mLetras = () => thing((b, L) => {
    b.push([0, L, 0, 3.6, 7, 3.6, PAP], [0, L + 7, 0, 4.2, .9, 4.2, '#e6dfcc'], [0, L - .3, 0, 4.2, .7, 4.2, '#e6dfcc']);
    for (let j = 0; j < 9; j++) { const y = L + 6.2 - j * .62, w = j % 3 === 2 ? 1.8 : 2.8; b.push([j % 3 === 2 ? -.5 : 0, y, 1.82, w, .16, .06, '#9aa0aa'], [j % 3 === 2 ? .5 : 0, y, -1.82, w, .16, .06, '#9aa0aa'], [1.82, y, 0, .06, .16, w, '#9aa0aa'], [-1.82, y, 0, .06, .16, w, '#9aa0aa']); }
    b.push([1, L + .5, 1.86, 1.2, 1.2, .16, RED], [1, L + .8, 1.94, .6, .6, .1, REDD]); wr(b, 'X', -.8, L + 1.6, 1.84, .26, BLU);
  }, { s: .055, L: 2, lx: 1, ax: 2.5, ay: 6.4, hand: PAP, H: 10 });
  // the eternal presentation: the screen of the meeting room on its trolley, slide 47 of 212
  const mPresenta = () => {
    const s = .085, g = new T.Group(), body = new T.Group(), b = [[0, 1.1, 0, 6.4, .7, 2.6, DRK], [0, 1.8, -.2, .8, 4, .8, GRYD], [0, 1.8, 0, 3.4, 1.2, 1.8, GRYL], [0, 2.4, .92, 1, .4, .1, GRN]], sc = [[0, 4.6, 0, 9, 6, 1.1, BLK], [0, 5, .56, 8.2, 5.2, .1, WHT], [0, 9.1, .62, 8.2, 1, .1, BLU], [0, 5, -.56, 8.2, 5.2, .1, '#3a3d46']];
    [[-2.9, 2.2, RED], [-1.5, 3.1, YEL], [-.1, 1.6, GRN], [1.3, 3.6, BLU], [2.7, 2.6, ORG]].forEach(([x, h, c]) => sc.push([x, 5.6, .64, 1, h, .1, c]));
    wr(sc, '47/212', 0, 5.6, .64, .11, GRYD);
    body.add(V.mesh(b, s)); const m = V.mesh(sc, s); m.rotation.y = .5; body.add(m); g.add(body);
    E.wheels(g, s, [[2.8, 1], [-2.8, 1], [2.8, -1], [-2.8, -1]], 1.5);
    g.kind = 'ram'; g.H = 10.8 * s; return g;
  };
  // an extension of the deadline: a desk calendar with one more week on it
  const mProrroga = () => thing((b, L) => {
    b.push([0, L, 0, 5.6, 4.6, 3, WHT], [0, L + 4.6, 0, 5.8, 1.4, 3.2, RED], [-1.5, L + 6, 0, .5, .9, .6, GRYD], [1.5, L + 6, 0, .5, .9, .6, GRYD], [0, L, 0, 6, .5, 3.6, GRYD]);
    for (const [f, zz] of [['f', 1.54], ['b', -1.54]]) { for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) b.push([(i - 1.5) * 1.2 * (f === 'f' ? 1 : -1), L + .8 + j * 1.2, zz, .6, .6, .08, i === 3 && j === 1 ? GRN : '#c9ccd4']); wr(b, '+7', 0, L + 5.8, zz + (f === 'f' ? .08 : -.08), .22, WHT, f); }
  }, { s: .06, L: 2.2, lx: 1.5, ax: 3.2, hand: GRN });
  // ¡bomberazo!: an urgent folder on wheels, siren on and already on fire
  const mBombero = () => {
    const s = .075, g = new T.Group(), b = [[0, 1.2, 0, 4.8, 3.4, 8.4, RED], [0, 4.6, -.4, 4.4, .5, 7, REDD], [0, 2.9, 3.6, 4.4, 1.5, 1.3, WATL], [0, 1.4, 4.25, 4.9, .9, .2, GRYL], [0, 2.4, 0, 4.95, .7, 8.2, WHT],
      [1.2, 5.1, 2.6, 1, .8, 1, BLU], [-1.2, 5.1, 2.6, 1, .8, 1, '#ff3b30'], [1.5, 5.1, -1, .3, .3, 5.6, GRYL], [-1.5, 5.1, -1, .3, .3, 5.6, GRYL],
      [0, 5.1, -2.6, 2.2, 2.2, 2.2, ORG], [0, 6.6, -2.8, 1.5, 1.8, 1.5, YEL], [.2, 8, -3, .8, 1.2, .8, '#fff3a8'], [-.9, 5.1, -1.2, 1.1, 1.3, 1.1, '#ff5a1a'], [1.4, 3.5, 4.3, .6, .6, .1, '#fff3a8'], [-1.4, 3.5, 4.3, .6, .6, .1, '#fff3a8']];
    for (const z of [.4, -.8, -2]) b.push([0, 5.1, z + 1.4, 3, .25, .25, GRYL]);
    wr(b, '!!!', 0, 2.95, 2.48, .22, RED, 'r'); wr(b, '!!!', 0, 2.95, -2.48, .22, RED, 'l');
    g.add(V.mesh(b, s)); E.wheels(g, s, [[2.4, 2.6], [-2.4, 2.6], [2.4, -2.6], [-2.4, -2.6]], 2.2); g.kind = 'ram'; g.H = 8 * s; return g;
  };
  // the system is down: an old monitor with a blue screen and its plug dragging behind
  const mSistema = () => thing((b, L) => {
    b.push([0, L, 0, 8, 6.6, 5.6, '#d8d2c0'], [0, L, -3.4, 5.6, 5, 1.6, '#c4bda8'], [0, L + .7, 2.82, 6.6, 5.2, .12, '#2456d6'], [0, L - .6, 0, 5, .6, 4, '#b8b19c'], [2.9, L + .15, 2.84, .5, .4, .1, '#ff3b30'],
      [0, L + 1.6, -4.6, .5, .5, 2.2, DRK], [0, L + 1.2, -5.9, 1.2, 1.2, .9, DRK], [-.3, L + 1.5, -6.5, .25, .25, .6, GRYL], [.3, L + 1.5, -6.5, .25, .25, .6, GRYL]);
    wr(b, ':(', -1, L + 5.3, 2.9, .62, WHT); for (const [x, w] of [[1.9, 1.8], [1.6, 1.2], [1.9, 1.8]].entries()) b.push([w[0], L + 4.2 - x * .7, 2.9, w[1], .25, .1, '#9fc0ff']);
    wr(b, 'X', 0, L + 5, 4.02, .8, RED, 'r'); wr(b, 'X', 0, L + 5, -4.02, .8, RED, 'l');
  }, { s: .084, L: 1.8, lx: 2.2, ax: 4.6, ay: 5, A: 2.4, hand: '#d8d2c0', H: 9 });

  /* ---------- the people of this floor ---------- */
  function staff(o = {}) {
    const SK = o.skin || SKIN, HR = o.hair || '#2a2019', SH = o.shirt || '#f4f4ee';
    return V.humanoid({ s: o.s || .052, skin: SK, shirt: SH, pants: o.pants || '#3a3f52', shoes: o.shoes || BLK, sleeve: o.sleeve || o.jacket || SH, hand: o.short ? SK : o.jacket || SH, HH: 5.6,
      body(b, L, y) {
        if (o.jacket) b.push([2.15, L, .12, 1.9, 5, 3.5, o.jacket], [-2.15, L, .12, 1.9, 5, 3.5, o.jacket], [0, L, -1.25, 6.2, 5, 1.1, o.jacket]);
        if (o.tie) b.push([0, L + .9, 1.78, .7, 3.5, .12, o.tie], [0, L + 4.2, 1.8, 1.1, .6, .14, o.tie]);
        b.push([1.7, y + 2.7, 3.05, 1.1, 1, .2, '#111111'], [-1.7, y + 2.7, 3.05, 1.1, 1, .2, '#111111']);
        if (o.smile) b.push([0, y + .6, 3.05, 3, .9, .2, '#7a3a30'], [0, y + .95, 3.1, 2.6, .5, .16, WHT]); else b.push([0, y + .8, 3.05, o.grim ? 2.4 : 1.8, .4, .2, '#7a3a30']);
        if (o.brows) b.push([1.7, y + 4, 3.08, 1.7, .4, .2, o.brows], [-1.7, y + 4, 3.08, 1.7, .4, .2, o.brows]);
        b.push([0, y + 5.6, -.2, 7.3, 1, 6.3, HR], [0, y + 2.4, -3.1, 7.3, 3.4, .6, HR]);
        if (o.quiff) b.push([.6, y + 6.6, 1, 5, .9, 3.6, HR]);
        if (o.long) b.push([3.45, y - 1.4, -.5, .8, 7, 4.8, HR], [-3.45, y - 1.4, -.5, .8, 7, 4.8, HR], [0, y - 2, -3.1, 7.3, 4.6, .7, HR]);
        if (o.bun) b.push([0, y + 6.4, -1.6, 2.8, 2.2, 2.8, HR], [3.45, y + 1.6, -.5, .5, 4, 4.4, HR], [-3.45, y + 1.6, -.5, .5, 4, 4.4, HR]);
        if (o.shades) b.push([0, y + 2.5, 3.15, 6.4, 1.4, .25, '#111111']);
        if (o.glasses) for (const sx of [1, -1]) b.push([sx * 1.7, y + 3.75, 3.2, 2.5, .3, .2, o.glasses], [sx * 1.7, y + 1.95, 3.2, 2.5, .3, .2, o.glasses], [sx * 2.85, y + 1.95, 3.2, .3, 2.1, .2, o.glasses], [sx * .55, y + 1.95, 3.2, .3, 2.1, .2, o.glasses]);
        if (o.gafete) b.push([.8, L + 2.9, 1.76, .3, 2, .1, o.gafete], [-.8, L + 2.9, 1.76, .3, 2, .1, o.gafete], [0, L + 1.5, 1.82, 1.5, 1.6, .12, WHT], [0, L + 2.4, 1.9, 1, .4, .05, o.gafete]);
        if (o.extra) o.extra(b, L, y);
      },
      arm(a, side) { if (!o.short) a.push([0, -5.02, 0, 1.85, 1, 1.97, SK]); if (o.arm) o.arm(a, side); } });
  }
  // the pyramid man: shiny suit, huge smile, and the pyramid that «is not a pyramid»; and one of his recruits
  const mPiramide = () => staff({ s: .066, jacket: '#1fa0a8', pants: '#1fa0a8', shirt: WHT, tie: '#ff5fa2', hair: '#1c1c22', quiff: 1, smile: 1, brows: '#1c1c22', shoes: '#c9a06a',
    extra(b, L, y) {
      b.push([0, y + .5, 3.12, 3.8, 1.2, .2, '#7a3a30'], [0, y + .75, 3.2, 3.4, .8, .16, WHT], [2.1, L + 3.5, 1.9, .9, .9, .12, GO]);
      const p = y + 7.4; b.push([0, p, 0, 8.4, 1.9, 3.4, GO], [0, p + 1.9, 0, 5.6, 1.9, 2.8, '#ffd76a'], [0, p + 3.8, 0, 2.8, 1.9, 2.2, '#fff0b8']);
      const pe = (x, yy, z, c) => b.push([x, yy, z, .8, .8, .12, c], [x, yy + .8, z, .55, .55, .12, SKIN]);
      for (const x of [-3, -1, 1, 3]) pe(x, p + .25, 1.74, '#7a4a10'); for (const x of [-1.5, .5]) pe(x + .5, p + 2.15, 1.44, '#a0660f'); pe(0, p + 4.05, 1.14, '#1fa0a8');
    },
    arm(a, side) { a.push([0, -4.6, 0, 2, .6, 2.1, GO]); if (side < 0) a.push([0, -7.6, .6, 1.2, 3.4, 4.8, '#ff5fa2'], [0, -4.3, .6, .5, .5, 1.6, '#c93f7d'], [-.65, -6.6, .6, .1, 1.4, 1.4, WHT]); } });
  const mRecluta = () => staff({ s: .042, shirt: '#9fe0e2', pants: '#3a3f52', hair: '#6b4423', smile: 1, tie: '#ff5fa2',
    extra(b, L, y) { b.push([0, y + 6.6, 0, 3.4, 1, 2.4, GO], [0, y + 7.6, 0, 1.8, 1, 1.6, '#ffd76a'], [1.7, y + 3.1, 3.12, .4, .4, .1, WHT], [-1.7, y + 3.1, 3.12, .4, .4, .1, WHT]); },
    arm(a, side) { if (side > 0) a.push([-.4, -6.4, 1.8, 3.4, 2.4, 2.6, '#ff5fa2'], [-.4, -4, 1.8, 3.5, .3, 2.7, '#c93f7d']); } });

  // the two who run past with your money: the one who owes you (new trainers, shopping bags) and the pay packet
  const mDebe = () => staff({ s: .066, shirt: '#59636f', sleeve: '#59636f', jacket: '#59636f', pants: '#2b3350', shoes: '#39d98a', hair: '#2a2019', shades: 1, grim: 1,
    extra(b, L, y) {
      b.push([0, y + 5.4, -.1, 7.6, 1.6, 6.6, '#d9483b'], [0, y + 5.4, 3.7, 5.4, .5, 2.4, '#b43428'], [0, y - .9, .4, 7.6, 1.5, 6.4, '#4a535e'], [0, L + 1.2, 1.9, 4, 1.5, .2, '#4a535e'], [1.75, .1, .55, 2.9, .35, 4.2, WHT], [-1.75, .1, .55, 2.9, .35, 4.2, WHT], [2.4, y + .9, 3.1, .5, 1, .5, '#8fd8ff']);
      b.push([-.9, L + 3.4, 1.9, .3, 1.8, .1, GO], [.9, L + 3.4, 1.9, .3, 1.8, .1, GO], [0, L + 3, 1.95, 1.3, 1, .14, GO]);
    },
    arm(a, side) { const c = side > 0 ? '#ff5fa2' : '#3b82f6', d = side > 0 ? '#e04a8a' : '#2a5fc0'; a.push([0, -4.4, 0, 1.95, .5, 2.05, GO], [0, -10, .3, 1.8, 4, 4, c], [0, -6.1, .3, 1.9, .5, 4.1, d], [0, -6, 1.2, .3, 1, .3, WHT], [0, -6, -.6, .3, 1, .3, WHT], [side * .95, -8.8, .3, .1, 1.4, 1.6, WHT]); } });
  const mQuincena = () => thing((b, L) => {
    const S1 = '#c79a5c', S2 = '#a87c40';
    b.push([0, L, 0, 6.4, .8, 5.6, S2], [0, L + .8, 0, 7.4, 4.4, 6.4, S1], [0, L + 5.2, 0, 6, 1.2, 5.2, S1], [0, L + 6.4, 0, 3.4, .8, 3, RED], [0, L + 7.2, 0, 5, .9, 4.2, S1], [0, L + 7.7, 0, 3.4, .8, 2.8, GO], [1, L + 8.2, .4, 1.4, 1, .4, GO], [-.9, L + 8.2, -.4, 1.4, .8, .4, GOD]);
    b.push([0, L + 4.3, 0, 7.6, 1, 6.6, WHT], [0, L + 4.3, 0, 7.65, .22, 6.65, BLU]); wr(b, '$', 0, L + 2.5, 3.22, .4, BILLD); eyes(b, 1.5, L + 2.7, 3.22, 1, 1.3); wr(b, '15', 0, L + 5.25, 3.34, .16, RED);
    b.push([-3.6, .2, -4.4, 1.4, 1.4, .4, GO], [2.2, 1.2, -5.2, 1.4, 1.4, .4, GO], [.2, .1, -6, 1.2, 1.2, .4, GOD]);
  }, { s: .064, L: 2.6, lx: 1.7, ax: 4.3, ay: 6.4, hand: '#c79a5c', shoe: BLU, H: 12 });

  // the two surprises: an alarm clock with legs, and the owner, straight from the beach
  const mReloj = () => thing((b, L) => {
    b.push([0, L, 0, 6, 8.6, 3.2, RED], [0, L + 1.2, 0, 8.6, 6.2, 3.2, RED], [0, L + .6, 0, 7.6, 7.4, 3.2, RED], [0, L + 1, 1.62, 6, 6.6, .16, WHT], [0, L + 1.7, 1.62, 6.8, 5.2, .18, WHT], [2.6, L + 8.4, 0, 3, 1.6, 3, GO], [-2.6, L + 8.4, 0, 3, 1.6, 3, GO], [2.6, L + 10, 0, 1.8, .7, 1.8, GO], [-2.6, L + 10, 0, 1.8, .7, 1.8, GO], [0, L + 8.6, 0, .5, 2.4, .5, GRYD], [0, L + 10.8, 0, 1.6, 1, 1.2, GRYD]);
    for (const [x, y] of [[0, 6.8], [0, 1.4], [2.9, 4.1], [-2.9, 4.1]]) b.push([x, L + y, 1.74, .6, .6, .1, DRK]);
    b.push([0, L + 4.2, 1.8, .5, 2.8, .14, DRK], [.8, L + 4.1, 1.82, 2, .5, .14, RED], [0, L + 4, 1.86, .8, .8, .14, DRK]); eyes(b, 1.5, L + 4.9, 1.74, .9, 1); b.push([0, L + 2.2, 1.74, 1.8, 1, .12, '#7a3a30'], [1.5, L + 6.1, 1.76, 1.3, .3, .1, DRK], [-1.5, L + 6.1, 1.76, 1.3, .3, .1, DRK]);
  }, { s: .075, L: 2.6, lx: 1.9, ax: 4.9, ay: 7.6, hand: WHT, H: 14 });
  const mDueno = () => staff({ s: .082, jacket: '#f6efdc', pants: '#f6efdc', shirt: '#7ec8e8', hair: '#d9d2c4', shoes: '#8a5a34', smile: 1, brows: '#d9d2c4', shades: 1,
    extra(b, L, y) {
      b.push([0, y + 5.6, -.1, 10, .6, 9, '#efe0b8'], [0, y + 6.2, -.2, 6.8, 2.2, 5.8, '#efe0b8'], [0, y + 6.2, -.2, 6.95, .8, 5.95, '#2a2d36'], [0, y + 1.5, 3.16, 3.4, .7, .3, '#d9d2c4'], [1.1, L + 3, 1.84, .3, 2, .1, GO], [-1.1, L + 3, 1.84, .3, 2, .1, GO], [0, L + 2.3, 1.88, 1.3, 1, .14, GO], [2.3, L + 3.5, 1.95, 1, 1, .12, RED]);
    },
    arm(a, side) { if (side < 0) a.push([0, -4.6, 0, 2, .6, 2.1, GO], [0, -7.8, 1.7, .6, 8.6, .6, '#6b4423'], [0, .6, 1.5, .9, .8, 2, GO], [0, -7.9, 1.7, .8, .5, .8, GO]); else a.push([0, -6.4, .8, .4, 1.6, .9, GO], [0, -6.6, .8, 1.4, .5, 1.4, GO], [0, -7.6, 1.2, .3, 1.2, .5, GRYL], [0, -7.4, .4, .3, 1, .5, GRYL]); } });

  // the consultant: sharp suit, dark glasses, a briefcase and a pie chart
  const mConsultor = () => staff({ s: .054, jacket: '#8fa3bf', pants: '#8fa3bf', shirt: '#f4f4ee', tie: YEL, hair: '#3a2a1c', quiff: 1, shades: 1, smile: 1,
    arm(a, side) { if (side < 0) a.push([0, -7.4, .2, .9, 2.6, 3.6, '#6b4423'], [0, -4.9, .2, .5, .4, 1.4, '#3a2a1c']); else a.push([0, -6.4, 1.4, 2.6, 2.6, .3, WHT], [.5, -5.4, 1.58, 1.2, 1.3, .1, RED], [-.6, -6.2, 1.58, 1.1, 1.9, .1, BLU], [.5, -6.2, 1.58, 1.1, .8, .1, YEL]); } });
  // «¿tienes cinco minutos?»: all smiles, a mug in one hand and a balloon of chat over the head
  const mCinco = () => staff({ s: .058, shirt: '#6fb1e8', short: 1, pants: '#c9b08a', hair: '#6b4423', smile: 1, gafete: ORG,
    extra(b, L, y) { b.push([0, y + 8.2, 0, 5.4, 3.6, 1.6, WHT], [0, y + 8.5, 0, 6, 3, 1.4, WHT], [-1.6, y + 7.2, 0, 1.1, 1.1, 1, WHT]); wr(b, '5?', 0, y + 11.3, .82, .52, ORG); wr(b, '5?', 0, y + 11.3, -.82, .52, ORG, 'b'); },
    arm(a, side) { if (side < 0) a.push([0, -6.4, 1.2, 1.7, 1.9, 1.7, WHT], [0, -4.6, 1.2, 1.3, .15, 1.3, COF], [1.1, -6, 1.2, .5, 1.1, .5, WHT]); } });
  // the one who heated fish in the microwave, and is proud of it
  const mPescado = () => staff({ s: .054, shirt: '#8fd0a0', short: 1, pants: '#55607a', hair: '#1c1c22', smile: 1, gafete: GRND,
    extra(b, L, y) { for (const [x, h] of [[-2.4, 1.6], [0, 2.4], [2.4, 1.4]]) b.push([x, y + 6.9, 2.6, .5, h, .5, '#9fdc6a'], [x + .5, y + 6.9 + h, 2.6, .5, .9, .5, '#c4f08a']); },
    arm(a, side) { if (side < 0) a.push([1.6, -6.2, 2.2, 3.4, 1.3, 2.8, WATL], [1.6, -4.9, 2.2, 3.6, .3, 3, BLU], [1.6, -4.6, 2.2, 2.2, .6, 1, '#8aa0b4'], [3, -4.6, 2.2, .7, .9, .9, '#8aa0b4'], [.9, -4.2, 2.5, .3, .3, .2, BLK]); } });
  // the security guard Yorka hires: cap, uniform, badge and a whistle
  const mGuardia = () => staff({ s: .06, shirt: '#2b3a67', pants: '#1f2a4a', hair: '#1c1c22', grim: 1, brows: '#1c1c22',
    extra(b, L, y) { b.push([0, y + 5.6, 0, 7.6, 1.3, 6.6, '#1f2a4a'], [0, y + 5.6, 3.6, 6, .5, 1.6, '#16203a'], [0, y + 6.2, 3.3, 1.6, .7, .2, GO], [-1.6, L + 3.2, 1.76, 1.3, 1.3, .12, GO], [0, L - .2, 0, 6.2, .7, 3.6, BLK], [1.9, L + 3.4, 1.76, 1.6, .9, .1, WHT]); },
    arm(a, side) { if (side < 0) a.push([0, -6.2, 1.1, .9, .9, 2.2, DRK], [0, -6.2, 2.5, .7, .7, .8, YEL]); else a.push([0, -2.4, 0, 2.3, .6, 2.4, GO]); } });
  K.troopKind('ofGuardia', mGuardia, { col: '#2b3a67', r: .45, eng: 5 });

  /* ---------- the bosses ---------- */
  // Monday: a calendar page for a head, pyjamas, slippers, a pillow under one arm and a mug in the other hand
  const mLunes = () => V.humanoid({ s: .1, skin: '#fbfaf4', hand: SKIN, shirt: '#8fb5e0', pants: '#8fb5e0', shoes: '#ffb6cf', sleeve: '#8fb5e0', HW: 7.6, HH: 6.6, HD: 5,
    body(b, L, y) {
      for (const x of [-2, 0, 2]) b.push([x, L, 1.72, .5, 5, .1, '#f4f8ff'], [x, L, -1.72, .5, 5, .1, '#f4f8ff']);
      b.push([0, L + 1.9, 0, 6.2, .7, 3.6, '#5a78a8'], [0, y + 4.7, 0, 7.8, 2, 5.2, RED], [-2.3, y + 6.5, 0, .7, 1.1, .8, GRYD], [2.3, y + 6.5, 0, .7, 1.1, .8, GRYD]);
      wr(b, 'LUN', 0, y + 6.5, 2.62, .32, WHT); wr(b, 'LUN', 0, y + 6.5, -2.62, .32, WHT, 'b');
      b.push([1.9, y + 3, 2.52, 1.8, .4, .12, DRK], [-1.9, y + 3, 2.52, 1.8, .4, .12, DRK], [1.9, y + 2.2, 2.52, 2, .5, .1, '#c9b8e6'], [-1.9, y + 2.2, 2.52, 2, .5, .1, '#c9b8e6'], [0, y + .6, 2.52, 1.4, 1.2, .12, '#7a3a30']);
      for (let j = 0; j < 2; j++) for (let i = 0; i < 5; i++) b.push([(i - 2) * 1.3, y + .6 + j * 1.3, -2.52, .7, .7, .1, '#c9ccd4']);
    },
    arm(a, side) { if (side < 0) a.push([0, -6.6, 1.3, 2.2, 2.4, 2.2, WHT], [0, -4.3, 1.3, 1.7, .15, 1.7, COF], [1.4, -6.1, 1.3, .5, 1.4, .6, WHT]); else a.push([1.5, -6, 0, 1.6, 5, 4, WHT], [1.5, -6, 0, 1.7, .6, 4.1, '#cfe0f5']); } });
  // the Client: the customer is king, wants it for yesterday, and is on the phone
  const mCliente = () => staff({ s: .1, jacket: '#6a3fa0', pants: '#6a3fa0', shirt: '#f4f4ee', tie: GO, hair: '#d9d2c4', smile: 1, brows: '#8a8478',
    extra(b, L, y) {
      b.push([0, y + 6.6, 0, 6.8, 1, 5.8, GO]); for (const x of [-2.8, 0, 2.8]) b.push([x, y + 7.6, 2.4, 1.1, 1.3, 1, GO], [x, y + 7.6, -2.4, 1.1, 1.3, 1, GO]); b.push([0, y + 6.8, 2.95, 1, .7, .12, RED], [-2.2, y + 6.8, 2.95, .7, .6, .12, BLU], [2.2, y + 6.8, 2.95, .7, .6, .12, BLU]);
      b.push([-1.7, L + 3.4, 1.9, 1.3, .9, .12, WHT]);
    },
    arm(a, side) { if (side < 0) a.push([0, -6.6, .8, .5, 2.6, 1.5, BLK], [.28, -6.3, .8, .08, 2, 1.1, '#7dc4ff']); else a.push([0, -6.4, 1.4, .9, .9, 4.4, PAP], [0, -6.4, 1.4, 1, 1, .8, RED]); } });
  // the external audit: hair in a bun, red glasses, a magnifying glass and a clipboard
  const mAuditora = () => staff({ s: .098, jacket: '#2a2d36', pants: '#2a2d36', shirt: '#f4f4ee', hair: '#3a2a1c', bun: 1, glasses: RED, grim: 1, brows: '#3a2a1c', gafete: RED,
    arm(a, side) {
      if (side < 0) a.push([0, -6, 1.2, .5, .5, 2.6, WDD], [0, -7.3, 3.6, .5, 3.1, .5, GRYD], [0, -4.7, 3.6, .5, .5, 2.6, GRYD], [0, -7.3, 2.5, .5, 3.1, .5, GRYD], [0, -7.3, 4.7, .5, 3.1, .5, GRYD], [0, -7.3, 3.6, .5, .5, 2.6, GRYD], [0, -6.8, 3.6, .2, 2.1, 1.8, WATL]);
      else a.push([1.2, -7.2, .4, .4, 4, 3, WDL], [1.44, -6.9, .4, .1, 3.2, 2.4, WHT], [1.5, -4.6, .4, .1, .5, .5, GRN], [1.5, -5.4, .4, .1, .5, .5, GRN], [1.5, -6.2, .4, .1, .5, .5, RED], [1.3, -3.5, .4, .5, .6, 1.2, GRYD]);
    } });
  // Budget cuts: a giant pair of scissors with a tie and good shoes. At a quarter of its health it cuts itself in two: `one` is each half.
  const mTijera = one => {
    const s = one ? .08 : .092, g = new T.Group(), body = new T.Group(), HD = '#d8352e', HDD = '#a82420', PV = 10.4, TI = one ? .12 : .37, put = (o, b, x, y, z, rz = 0) => { const q = V.mesh(b, s); q.position.set(x * s, y * s, z * s); q.rotation.z = rz; o.add(q); return q; };
    const half = sx => {   // a blade with its eye, its eyebrow and its ring; they all turn together around the screw
      const i = -sx, h = new T.Group(), b = [[0, -1.6, 0, 4.2, 9, 1, '#dfe5ee'], [i * 2.1, 1.4, 0, .35, 13.4, .6, WHT], [sx * 1.5, .4, .54, .35, 7, .1, '#aeb7c6'], [0, -4.2, 0, 1.9, 3.2, 1.3, HD]];
      for (let k = 0; k < 14; k++) { const w = 4.2 * (1 - Math.pow((k + 1) / 15, 1.5)); b.push([i * (2.1 - w / 2), 7.4 + k * .55, 0, w, .6, 1, '#dfe5ee']); }
      b.push([0, -5.4, 0, 5, 1.6, 2, HD], [0, -10.2, 0, 5, 1.6, 2, HD], [2.5, -9.4, 0, 1.6, 4.6, 2, HD], [-2.5, -9.4, 0, 1.6, 4.6, 2, HD], [0, -10.3, 0, 4, .4, 2.1, HDD], [sx * .3, 4.2, .58, 3, 3.2, .16, WHT], [i * .1, 4.4, .7, 1.5, 1.9, .16, '#17171c'], [i * .4, 5.5, .8, .5, .5, .1, WHT]);
      h.position.set(0, PV * s, sx * .55 * s); h.rotation.z = -sx * TI; put(h, b, 0, 0, 0); put(h, [[0, 0, 0, 3.8, 1, .5, '#5a1410']], sx * .3, 7.8, .85, sx * (TI - .02)); body.add(h);
    };
    if (one) half(one); else { half(1); half(-1); }
    const b = [[0, PV - 1.2, 1.2, 2.4, 2.4, .9, GO], [0, PV - .9, 1.7, 1.6, .35, .15, GOD], [0, PV - .2, 1.7, .35, .35, .15, GOD]];
    if (!one) b.push([1.3, PV - 2.2, 1.3, 2.4, .9, .5, WHT], [-1.3, PV - 2.2, 1.3, 2.4, .9, .5, WHT], [0, PV - 3.2, 1.5, 1.7, 1.3, .5, NAVY], [0, PV - 7.6, 1.5, 2, 4.6, .35, NAVY], [0, PV - 8.4, 1.5, 1.1, .9, .35, NAVY], [0, PV - 5, 1.7, 2.05, .5, .1, GO], [0, PV - 6.4, 1.7, 2.05, .5, .1, GO]);
    put(body, b, 0, 0, 0); g.add(body);
    const lx = one ? 1.9 : 3.6; for (const x of [lx, -lx]) put(g, [[0, -4, 0, 1, 4, 1, DRK], [0, -4, .9, 2.8, 1.4, 4.4, BLK], [0, -2.8, -.1, 2.2, .6, 2.2, DRK]], x, 4, 0);
    const t = [[0, -4.6, 0, .8, 4.6, .8, DRK], [0, -5.6, 0, 1.5, 1.3, 1.5, WHT]], m = t.slice(), ax = one ? 1.6 : 2.6;
    if (one !== -1) { t.push([.3, -9, .9, 5, 3.6, .3, YEL], [.3, -9, .92, 5.1, .35, .32, YELD]); wr(t, '-30%', .3, -6.5, 1.1, .29, REDD); }
    if (one !== 1) m.push([-.2, -7.8, .9, 2.6, 2.4, .25, BILL], [-.2, -7.1, 1.05, 1.1, 1, .1, BILLD], [-.7, -10.6, 1.3, 2.6, 2, .25, BILL], [-.7, -10.2, 1.45, 1, .8, .1, BILLD]);
    put(g, t, ax, PV - .4, .9, .85); put(g, m, -ax, PV - .4, .9, -.85);
    g.kind = 'walk'; g.H = 25 * s; return g;
  };
  // the Director: he never leaves his chair, so the chair has wheels. Golf club on the shoulder, gold watch, grey hair.
  const mDirector = () => {
    const s = .1, g = new T.Group(), SU = '#1f2a52', SUD = '#16203a', HR = '#c9ccd4', LE = '#1c1c22', b = [
      [0, .9, 0, 7.4, .5, 1.2, GRYD], [0, .9, 0, 1.2, .5, 7.4, GRYD], [0, 1.4, 0, 1.1, 1.8, 1.1, GRYD], [0, 3.2, 0, 7.2, 1, 6.2, LE], [0, 4.2, -2.9, 7.2, 9.8, 1.3, LE], [0, 13, -2.9, 5.6, 1.6, 1.5, '#2a2d36'],
      [3.7, 4.2, .2, .8, 1.9, 4.8, GRYD], [-3.7, 4.2, .2, .8, 1.9, 4.8, GRYD], [3.7, 6.1, .2, 1.1, .5, 5, LE], [-3.7, 6.1, .2, 1.1, .5, 5, LE],
      [1.5, 4.2, 1.9, 2.1, 1.7, 4.6, SU], [-1.5, 4.2, 1.9, 2.1, 1.7, 4.6, SU], [1.5, 1.3, 3.6, 1.9, 3.1, 1.9, SU], [-1.5, 1.3, 3.6, 1.9, 3.1, 1.9, SU], [1.5, .4, 4.3, 2, 1, 3, BLK], [-1.5, .4, 4.3, 2, 1, 3, BLK],
      [0, 5, -.7, 5.8, 5.6, 3.2, SU], [0, 5.6, .94, 1.9, 4.6, .12, '#f4f4ee'], [0, 6, 1.02, .8, 3.8, .12, '#1f6a44'], [1.7, 7, .96, 1.2, 3, .1, SUD], [-1.7, 7, .96, 1.2, 3, .1, SUD], [-1.9, 8.6, 1.02, 1.1, .5, .1, WHT],
      [3.45, 6.6, .3, 1.7, 3.6, 2, SU], [-3.45, 6.6, .3, 1.7, 3.6, 2, SU], [3.5, 6.6, 2, 1.6, 1.5, 2.6, SU], [-3.5, 6.6, 2, 1.6, 1.5, 2.6, SU], [3.5, 6.7, 3.6, 1.4, 1.3, 1, SKIN], [-3.5, 6.7, 3.6, 1.4, 1.3, 1, SKIN], [-3.5, 6.6, 2.9, 1.7, 1.5, .5, GO],
      [0, 10.6, -.5, 5.8, 5.2, 5.2, SKIN], [0, 15.2, -.7, 6.1, 1, 5.5, HR], [0, 12.6, -3.1, 6.1, 3.4, .6, HR], [3, 12.4, -.8, .5, 2.6, 4.4, HR], [-3, 12.4, -.8, .5, 2.6, 4.4, HR],
      [1.4, 13, 2.12, 1, .9, .14, '#111111'], [-1.4, 13, 2.12, 1, .9, .14, '#111111'], [1.5, 14.1, 2.14, 1.8, .5, .16, '#8e95a3'], [-1.5, 14.1, 2.14, 1.8, .5, .16, '#8e95a3'], [0, 11.6, 2.12, 2.8, .6, .2, HR], [0, 11, 2.12, 1.6, .4, .14, '#7a3a30'], [0, 12.1, 2.3, .9, .9, .4, '#cf9a6c'],
      [3.6, 7.6, 3.4, .45, 9.4, .45, GRYL], [3.6, 16.8, 3.9, .7, 1, 2, '#55575f'], [3.6, 7, 3.4, .6, 1.6, .6, BLK]];
    g.add(V.mesh(b, s)); E.wheels(g, s, [[3.5, 0], [-3.5, 0], [0, 3.5], [0, -3.5]], 1.4); g.kind = 'ram'; g.H = 16.4 * s; return g;
  };

  // The heroes come dressed for the office (over whatever they are wearing): Lucho, from Finance, with his badge, his calculator and an invoice he is not going to accept; Yorka, from Human Resources, with her badge and her clipboard.
  function dress(g, who) {
    if (who === 'lucho') {
      const s = .062, t = [[.9, 5.9, 1.78, .3, 2, .1, GRND], [-.9, 5.9, 1.78, .3, 2, .1, GRND], [0, 4.2, 1.84, 2, 1.9, .14, WHT], [0, 5.6, 1.93, 2, .5, .05, GRND]]; wr(t, '$', 0, 5.4, 1.96, .22, BILLD); g.body.add(V.mesh(t, s));
      const c = [[.3, -7.2, 1.2, 2.8, 3.8, .7, DRK], [.3, -4.7, 1.58, 2.2, .9, .1, '#bfe8c8']]; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) c.push([.3 + (i - 1) * .75, -6.9 + j * .7, 1.6, .5, .45, .1, i === 2 ? ORG : GRYL]); g.armL.add(V.mesh(c, s));
      const n = [[0, -8.8, 1.4, 4.2, 5.5, .2, WHT], [0, -4, 1.52, 3.3, .44, .06, NAVY], [0, -8.4, 1.52, 3.3, .22, .06, '#b9bec9']]; for (let i = 0; i < 4; i++) n.push([-.33, -4.95 - i * .82, 1.52, i % 2 ? 2.2 : 2.9, .22, .06, '#b9bec9']); wr(n, 'NO', .1, -5.2, 1.58, .37, RED); g.armR.add(V.mesh(n, s));
    } else {
      const s = .06;
      g.body.add(V.mesh([[1.5, 5.3, 1.68, .3, 1.2, .1, PNK], [1.5, 3.7, 1.74, 1.6, 1.7, .14, WHT], [1.2, 4.5, 1.83, .6, .7, .05, '#f3d2b8'], [1.5, 3.95, 1.83, 1.2, .22, .05, PNK]], s));
      g.armL.add(V.mesh([[.4, -6.6, 1.1, 2.8, 3.6, .3, '#c9a06a'], [.4, -6.4, 1.28, 2.4, 3, .08, WHT], [.4, -3.6, 1.3, 1.2, .5, .2, GRYD], [.4, -4.2, 1.34, 1.8, .16, .05, GRYD], [.4, -4.8, 1.34, 1.8, .16, .05, GRYD], [.4, -5.4, 1.34, 1.2, .16, .05, PNK]], s));
    }
    return g;
  }

  /* ---------- the eight towers ---------- */
  const S0 = .113, TWR = V.TOWER;
  function mk(b, top, hb, hy, spin) { const g = new T.Group(); g.add(V.mesh(b, S0)); if (hb) { const h = new T.Group(); h.position.y = hy * S0; h.add(V.mesh(hb, S0)); g.add(h); g.head = h; } if (spin) g.spin = true; g.top = top * S0; return g; }
  // Engrapadora: a giant stapler on a desk
  TWR.ofEng = lv => {
    const ind = lv === 4, lig = lv === 5, h = 2.4 + Math.min(lv, 3) * .5, y = 1 + h, b = [[0, 0, 0, 8.4, .4, 8.4, FLOOR]];
    ring(b, .4, 3.4, .7, h, GRYD); b.push([0, .4 + h, 0, 8, .6, 8, lv >= 3 ? WDL : WD], [0, h, 0, 7.4, .4, 7.4, WDD], [1.9, .4, -.4, 3.2, h - .4, 5.4, GRY], [1.9, .4 + (h - .4) * .5, 2.34, 2.4, .3, .1, DRK]);
    b.push([-2.8, y, 2.6, 2, .2 + Math.min(lv, 3) * .18, 2.6, PAP]);
    if (lv >= 2) b.push([2.9, y, -2.8, 1.5, .9, 1.5, BLU], [2.9, y + .9, -2.8, 1.1, .12, 1.1, GRYL]);
    if (lv >= 3) for (const f of [1, -1]) b.push([0, .55 + h, f * 4.02, 8, .3, .1, GO], [f * 4.02, .55 + h, 0, .1, .3, 8, GO]);
    const hb = [];
    if (lig) {   // Lanzaligas: a fork made of two pencils and, next to it, the ball of rubber bands
      hb.push([0, 0, 0, 3, .6, 3, BLK], [0, .6, 0, 1, 2.2, 1, WDL], [0, 2.6, 0, 4.2, .8, .9, WDL], [1.7, 3.4, 0, .8, 3.2, .8, YEL], [-1.7, 3.4, 0, .8, 3.2, .8, YEL], [1.7, 6.6, 0, .8, .7, .8, PNK], [-1.7, 6.6, 0, .8, .7, .8, PNK],
        [1.7, 5.6, -1.2, .3, .3, 2.4, RED], [-1.7, 5.6, -1.2, .3, .3, 2.4, RED], [0, 5.5, -2.4, 3.7, .5, .5, RED], [0, 5.3, -2.5, 1.2, .9, .8, '#8a5a34']);
      b.push([-2.6, y, -2.4, 2.6, 2.3, 2.6, RED], [-2.6, y + .3, -2.4, 2.8, .5, 2.2, BLU], [-2.6, y + 1.2, -2.4, 2.2, .5, 2.8, GRN], [-2.6, y + 1.8, -2.4, 2.75, .3, 1.6, YEL], [2.6, y, 2.4, 1.2, .3, 1.2, GRN], [2.2, y, 3, .9, .25, .9, BLU]);
    } else {
      const k = ind ? 1.22 : 1, A = ind ? '#4a4f5c' : RED, A2 = ind ? DRK : REDD;
      hb.push([0, 0, .3, 2.7 * k, .6, 7.2 * k, BLK], [0, .6, 3.1 * k, 1.9 * k, .25, 1.2, GRYL], [0, .6, -2.9 * k, 2.7 * k, 1.9, 1.4, A2], [0, 2.1, .2, 2.9 * k, 1.5 * k, 7 * k, A], [0, 2.1 + 1.5 * k, -.2, 2 * k, .35, 5.2 * k, ind ? YEL : '#ff6a5e'], [0, 1.5, 3.4 * k, 2.3 * k, .6, .6, GRYL]);
      if (lv >= 2) hb.push([1.5 * k, 2.4, .2, .12, .5, 6 * k, GRYL], [-1.5 * k, 2.4, .2, .12, .5, 6 * k, GRYL]);
      if (lv === 3) hb.push([0, 2.1, 2.6, 3, 1.52, .7, GO], [0, 2.1, -2, 3, 1.52, .7, GO]);
      if (ind) { for (const z of [-2.6, 0, 2.6]) hb.push([0, 2.1, z, 3.62, 1.84, .7, YEL]); hb.push([0, 3.9, -3.9, .8, 3.4, .8, GRYD], [0, 7.1, -3.5, 1.5, 1, 2.4, RED]); b.push([2.9, y, 2.6, 1.8, 1.4, 1.8, GRYD], [2.9, y + 1.4, 2.6, 1.4, .2, 1.4, GRYL]); }
    }
    return mk(b, y + (lig ? 6 : 3), hb, y);
  };
  // Garrafón: the water cooler. Its bottles fly and leave the floor wet.
  TWR.ofGar = lv => {
    const wax = lv === 4, big = lv === 5, h = 4 + Math.min(lv, 3) * .5, b = [[0, 0, 0, 8.4, .4, 8.4, FLOOR]];
    const jug = (hb, k = 1, y = 0) => hb.push([0, y, 0, 1.6 * k, .9 * k, 1.6 * k, WATD], [0, y + .9 * k, 0, 3 * k, .7 * k, 3 * k, WAT], [0, y + 1.6 * k, 0, 4 * k, 4 * k, 4 * k, WAT], [0, y + 2.6 * k, 0, 4.16 * k, .3 * k, 4.16 * k, WATD], [0, y + 4.2 * k, 0, 4.16 * k, .3 * k, 4.16 * k, WATD],
      [0, y + 5.6 * k, 0, 3.4 * k, .4 * k, 3.4 * k, WATD], [-1.2 * k, y + 2.9 * k, 2.02 * k, .6 * k, 1.2 * k, .1, WATL], [1.2 * k, y + 2.9 * k, -2.02 * k, .6 * k, 1.2 * k, .1, WATL]);
    const spare = (x, z) => b.push([x, .4, z, 2.4, 3, 2.4, WAT], [x, 1.4, z, 2.52, .25, 2.52, WATD], [x, 3.4, z, 1.6, .5, 1.6, WAT], [x, 3.9, z, 1.1, .6, 1.1, BLU]);
    const hb = [];
    if (wax) {   // Recién encerado: the cleaner's trolley, bucket, mop and all
      b.push([0, .9, -.6, 6.4, .5, 5.4, GRYD], [0, 1.4, -1, 4.6, 3.4, 3.6, YEL], [0, 4.8, -1, 5, .4, 4, YELD], [0, 4.4, -1, 4, .5, 3, WATL], [2.6, 1.4, 2.6, 2, 1.8, 2, '#e9b43a'], [2.6, 3.2, 2.6, 1.6, .3, 1.6, '#fff3c0'],
        [-2.9, .4, 2.9, 2, 3.2, .3, YEL], [-2.9, .4, 3.5, 2, 3.2, .3, YELD], [-2.9, 3.4, 3.2, 2.1, .4, 1, YEL]);
      ring(b, .4, 2.9, .9, .9, BLK); wr(b, '!', -2.9, 3, 3.68, .42, DRK);
      hb.push([0, 0, 0, .6, 8.4, .6, WDL], [0, -1.2, 0, 3.4, 1.4, 1.6, WHT], [-1, -1.9, .3, .5, .9, .5, GRYL], [.8, -2, -.2, .5, 1, .5, GRYL], [0, 8.4, 0, 1, .5, 1, RED]);
      return mk(b, 7.5, hb, 5.2);
    }
    if (big) {   // Garrafón de 20 litros: a bottle so big it needs its own steel frame
      b.push([0, .4, 0, 7.4, 1.2, 7.4, DRK], [0, 1.6, 0, 6.6, .5, 6.6, YEL]); for (let i = -1; i <= 1; i++) b.push([i * 2.2, 1.6, 3.32, 1.1, .5, .1, DRK], [i * 2.2, 1.6, -3.32, 1.1, .5, .1, DRK], [3.32, 1.6, i * 2.2, .1, .5, 1.1, DRK], [-3.32, 1.6, i * 2.2, .1, .5, 1.1, DRK]);
      ring(b, 2.1, 2.9, .8, 3.6, GRYD); ring(b, 5.7, 2.9, 1.1, .5, GRYL); b.push([0, 5.2, 0, 6.6, .5, 1, GRYD], [0, 5.2, 0, 1, .5, 6.6, GRYD]);
      jug(hb, 1.45); wr(hb, '20L', 0, 6.4, 2.98, .36, NAVY); wr(hb, '20L', 0, 6.4, -2.98, .36, NAVY, 'b');
      return mk(b, 13.5, hb, 5.9);
    }
    b.push([0, .4, 0, 4.8, h, 4.4, GRYL], [0, .4, 0, 5, .6, 4.6, GRYD], [0, .4 + h * .5, 2.22, 3.4, h * .34, .1, GRY], [.8, .4 + h * .62, 2.5, .6, .5, .5, RED], [-.8, .4 + h * .62, 2.5, .6, .5, .5, BLU], [0, .4 + h * .4, 2.6, 2.8, .25, .9, GRYD], [0, .4 + h, 0, 4.2, .5, 3.8, GRY]);
    if (lv >= 2) { spare(-3, -2.7); b.push([3, .4, 2.8, 1.1, 2.4, 1.1, WHT], [3, 2.8, 2.8, .8, .5, .8, GRYL]); }
    if (lv >= 3) { spare(3, -2.7); b.push([0, .2 + h, 0, 4.9, .3, 4.5, GO]); }
    jug(hb);
    return mk(b, 7.4 + h, hb, .9 + h);
  };
  // Cafetera: the coffee corner. It does not shoot: everything near it works faster.
  TWR.ofCaf = lv => {
    const car = lv === 4, her = lv === 5, h = 2.4 + Math.min(lv, 3) * .4, y = .9 + h, b = [[0, 0, 0, 8.4, .4, 8.4, FLOOR], [0, .4, 0, 7.6, h, 6.2, WHT], [0, .4 + h, 0, 8, .5, 6.8, WD], [-1.9, .7, 3.12, 3.3, h - .6, .1, GRYL], [1.9, .7, 3.12, 3.3, h - .6, .1, GRYL], [-.5, .4 + h * .5, 3.2, .3, .8, .12, GRYD], [.5, .4 + h * .5, 3.2, .3, .8, .12, GRYD]];
    const mug = (x, z, c) => b.push([x, y, z, 1.2, 1.3, 1.2, c], [x, y + 1.3, z, .9, .1, .9, COF], [x + .8, y + .3, z, .4, .8, .4, c]);
    if (her) {   // Café hirviendo: a pot that boils over on a burner
      b.push([0, y, -.4, 5, .6, 4.4, DRK], [0, y + .6, -.4, 3.6, .5, 3.2, ORG], [-1, y + .6, 1.3, 1, .9, .6, YEL], [1, y + .6, 1.3, 1, 1.1, .6, ORG], [-1.9, y + .6, -.2, .6, 1, 1, YEL], [1.9, y + .6, -.4, .6, .9, 1, '#ff5a1a'],
        [0, y + 1.1, -.4, 4.2, 3.4, 3.8, RED], [0, y + 4.5, -.4, 4.5, .5, 4.1, REDD], [0, y + 5, -.4, 1, .7, 1, BLK], [2.5, y + 2.4, -.4, .9, 1.2, 1, BLK], [-2.7, y + 3, -.4, 1.3, .9, .9, RED], [-3.3, y + 3.6, -.4, .6, .9, .7, RED],
        [1, y + 5, .6, .9, .9, .9, WHT], [-1.2, y + 5.2, -1.4, .8, .8, .8, WHT], [2.4, y + 4.4, 1.3, .7, 1.4, .7, COF], [-2.3, y + 1.1, 1.6, .6, 2.4, .5, COF]);
      mug(3, 2.4, WHT);
      return mk(b, y + 6.4);
    }
    const M1 = car ? BLK : DRK, M2 = car ? GO : GRYD;
    b.push([0, y, -1.5, car ? 6.6 : 5, 4.6, 2.8, M1], [0, y + 4.6, -1.4, car ? 7 : 5.4, .5, 3.2, car ? GO : BLK], [0, y, .6, car ? 6.4 : 4.2, .5, 2.4, M2], [car ? 2.9 : 2, y + 3.5, -.05, .5, .5, .1, '#ff3b30']);
    if (car) {   // Café cargado: a double espresso machine, black and gold
      for (const x of [-1.6, 1.6]) b.push([x, y + 2.6, .3, 1.4, 1, 1.4, GO], [x, y + 2.2, .3, .5, .4, .5, GRYD], [x, y + .5, .5, 1.5, 1.4, 1.5, WHT], [x, y + 1.9, .5, 1.1, .1, 1.1, '#2a1a10'], [x, y + 5.1, -1.4, 1.4, 1, 1.4, WHT], [x, y + 6.1, -1.4, 1, .1, 1, '#2a1a10']);
      b.push([0, y + 3.3, -.08, 2, .9, .1, GO], [-3.3, y + 2.6, -1.4, .5, .5, 2.6, GO]); mug(-3.2, 2.5, WHT); mug(3.2, 2.5, RED);
      return mk(b, y + 7);
    }
    b.push([0, y + 2.6, .3, 2.6, 1.5, 1.5, BLK], [0, y + .5, .7, 2.8, 2, 2.6, COF], [0, y + 2.5, .7, 2.8, .4, 2.6, WATL], [1.7, y + .9, .7, .5, 1.4, .6, BLK], [0, y + 3.6, -.08, 2.4, .5, .1, GRYD]);
    mug(-3, 2.2, WHT); if (lv >= 2) mug(3, 2.3, BLU); if (lv >= 3) { mug(-3.1, .2, YEL); b.push([0, y + 5.1, -1.4, 5.6, .25, 3.4, GO], [3.1, y, -.6, 1.1, 1.8, 1.1, WHT], [3.1, y + 1.8, -.6, .8, .5, .8, RED]); }
    return mk(b, y + 5.6);
  };
  // Trituradora: the shredder. What is almost done, it finishes.
  TWR.ofTri = lv => {
    const ev = lv === 4, ind = lv === 5, h = 3.6 + Math.min(lv, 3) * .6, b = [[0, 0, 0, 8.4, .4, 8.4, FLOOR]], hb = [];
    const shreds = (x, y, z, w, d) => { for (let i = 0; i < 6; i++) b.push([x + (i - 2.5) * w / 6, y, z + ((i * 7) % 5 - 2) * d / 6, w / 9, .5 + (i % 3) * .3, d / 5, i & 1 ? PAP : '#e6dfcc']); };
    const bag = (x, z) => { b.push([x, .4, z, 2.4, 2.6, 2.4, GRYL], [x, 3, z, 1.8, .3, 1.8, GRY]); shreds(x, 3, z, 1.8, 1.6); };
    if (ind) {   // Trituradora industrial: green steel, a hopper and teeth
      b.push([0, .4, 0, 7.2, h + .6, 6.2, GRND], [0, .4, 0, 7.4, .7, 6.4, DRK], [0, 1 + h * .5, 3.12, 5, .9, .1, YEL]); for (let i = -2; i <= 2; i++) b.push([i * 1.1, 1 + h * .5, 3.14, .45, .9, .1, DRK]);
      b.push([3.9, 1.6, 0, .6, 2.6, 2.6, GRYD], [4.2, 2.4, 0, .3, 1, 1, YEL], [-3.72, .9, .6, .1, 2.2, 3, DRK]);
      hb.push([0, 0, 0, 6.4, 1, 5.4, GRN], [0, 1, 0, 7.4, .9, 6.4, GRND], [0, 1.9, 0, 8.2, .6, 7.2, GRN], [0, 1.2, 0, 5.6, .8, 4.6, BLK]);
      for (let i = -2; i <= 2; i++) hb.push([i * 1.1, 1.7, -.7, .5, .9, .5, GRYL], [i * 1.1 + .55, 1.7, .7, .5, .9, .5, GRYL]);
      hb.push([-1, 2.1, 0, 2.6, 2.6, .25, PAP], [1.6, 2.1, .3, 2, 1.8, .25, '#e6dfcc']);
      return mk(b, h + 4.4, hb, 1 + h);
    }
    const B1 = ev ? BLK : GRY, B2 = ev ? '#ff5a4a' : DRK, H1 = ev ? RED : DRK;
    b.push([0, .4, 0, 5.8, h, 4.8, B1], [0, .4 + h * .18, 2.42, 3.8, h * .55, .1, B2], [0, .4, 0, 6, .5, 5, ev ? DRK : GRYD]);
    for (let i = 0; i < 5; i++) b.push([(i - 2) * .7, .4 + h * .2, 2.48, .3, h * (.18 + (i % 3) * .1), .08, ev ? '#ffd0c8' : PAP]);
    if (lv >= 2) bag(3.1, -2.6); if (lv >= 3) { bag(-3.1, -2.6); b.push([0, .2 + h, 0, 6, .3, 5, GO]); }
    if (ev) { b.push([0, .4 + h * .78, 2.46, 5.4, .8, .1, RED]); wr(b, 'XXX', 0, .4 + h * .78 + .72, 2.5, .13, WHT); bag(3.1, -2.6); b.push([-3.1, .4, 2.6, 2, 1.6, 2, '#c9a06a'], [-3.1, 2, 2.6, 2.1, .3, 2.1, '#b38a55'], [-3.1, 1, 3.62, 1.2, .6, .06, RED]); }
    hb.push([0, 0, 0, 6.2, 1.5, 5.2, H1], [0, 1.5, 0, 4.8, .12, .9, BLK], [0, 1.5, 0, 3.8, 2.8, .25, PAP], [2.5, .5, 2.62, .5, .5, .1, ev ? '#ff3b30' : GRN]);
    for (let j = 0; j < 3; j++) hb.push([-.3, 2 + j * .7, .14, 2.6, .16, .06, '#9aa0aa'], [.3, 2 + j * .7, -.14, 2.6, .16, .06, '#9aa0aa']);
    if (ev) hb.push([0, 3, .16, 2.2, .9, .08, RED], [-2.4, 1.5, -1.6, .8, .9, .8, '#ff3b30']);
    return mk(b, h + 4.6, hb, .4 + h);
  };
  // Soporte técnico: «¿ya intentaste apagar y prender?». A rack of servers, a screen and an aerial that points at whoever needs rebooting.
  TWR.ofSis = lv => {
    const act = lv === 4, tik = lv === 5, h = 4.4 + Math.min(lv, 3) * .7, b = [[0, 0, 0, 8.4, .4, 8.4, FLOOR]], hb = [];
    b.push([-1.9, .4, -.9, 4.2, h, 4.8, DRK], [-1.9, .4 + h, -.9, 4.4, .3, 5, BLK]);
    const rows = Math.round(h / 1.1); for (let j = 0; j < rows; j++) { const y = .9 + j * 1.05; b.push([-1.9, y, 1.52, 3.6, .7, .08, '#3a3f4c'], [-3.2, y + .2, 1.6, .3, .3, .08, j % 3 === 1 ? YEL : '#5dff8a'], [-2.6, y + .2, 1.6, .3, .3, .08, '#5dff8a'], [-.8, y + .25, 1.6, 1.4, .12, .06, '#55607a']); }
    if (lv >= 2) b.push([-4.06, .6, -.4, .1, h - .6, .3, YEL], [-4.06, .6, .4, .1, h - 1.4, .3, BLU]);
    if (lv >= 3) b.push([-1.9, .1 + h, -.9, 4.5, .3, 5.1, GO]);
    if (tik) {   // Levanta un ticket: take a number and wait
      b.push([2.5, .4, .8, 2.8, 5.4, 2.8, RED], [2.5, 5.8, .8, 3, .5, 3, REDD], [2.5, 4, 2.22, 2.2, 1.3, .1, BLK], [2.5, 2.2, 2.3, 1.4, .3, .5, DRK], [2.5, 1, 2.5, 1.2, 1.4, .1, WHT], [2.5, .4, 3.4, .5, 3.4, .5, GRYL], [2.5, 3.8, 3.4, .8, .4, .8, GO], [0, 3, 3.4, 4.6, .5, .15, NAVY], [-2.3, .4, 3.4, .5, 3.4, .5, GRYL], [-2.3, 3.8, 3.4, .8, .4, .8, GO]);
      wr(b, '4582', 2.5, 5.15, 2.28, .13, '#ffd23d');
    } else {
      b.push([2.4, .4, 1, 2.8, 2.2, 2.8, GRYD], [2.4, 2.6, 1, 3.2, .3, 3.2, GRYL], [2.4, 2.9, .8, .6, 1, .6, DRK], [2.4, 3.6, .8, act ? 4.2 : 3.6, act ? 3.2 : 2.8, .5, BLK], [2.4, 3.8, 1.07, act ? 3.8 : 3.2, act ? 2.8 : 2.4, .1, '#2456d6'], [2.4, 1, 2.42, 1.5, 1.5, .12, RED], [2.4, 1.3, 2.5, .9, .9, .08, WHT], [2.4, 1.5, 2.54, .5, .5, .08, RED], [2.4, 1.9, 2.56, .25, .5, .08, WHT]);
      if (act) { b.push([2.4, 4.4, 1.14, 3, .5, .06, '#16203a'], [1.6, 4.4, 1.17, 1.5, .5, .06, WHT]); wr(b, '99%', 2.4, 6.2, 1.14, .16, WHT); } else wr(b, ':(', 2.2, 5.9, 1.14, .3, WHT);
    }
    hb.push([0, 0, 0, 2.8, .7, 2.2, WHT], [0, .2, 1.12, .4, .3, .08, '#5dff8a'], [-1, .7, -.6, .3, 2.8, .3, WHT], [1, .7, -.6, .3, 2.8, .3, WHT], [-1, 3.5, -.6, .5, .5, .5, act ? BLU : tik ? RED : GRYL], [1, 3.5, -.6, .5, .5, .5, act ? BLU : tik ? RED : GRYL]);
    if (act) hb.push([0, .7, .4, .3, 3.4, .3, WHT], [0, 4.1, .4, .5, .5, .5, BLU]);
    const g = mk(b, h + 3.4, hb, .7 + h); g.head.position.x = -1.9 * S0; g.head.position.z = -.9 * S0; return g;
  };
  // the desk three of them stand on; it returns how high its top is
  const mesa = (b, h, top, trim) => {
    b.push([0, 0, 0, 8.4, .4, 8.4, FLOOR]); ring(b, .4, 3.4, .7, h, GRYD); b.push([0, .4 + h, 0, 8, .6, 8, top], [0, h, 0, 7.4, .4, 7.4, WDD]);
    if (trim) for (const q of [1, -1]) b.push([0, .55 + h, q * 4.02, 8, .3, .1, GO], [q * 4.02, .55 + h, 0, .1, .3, 8, GO]); return 1 + h;
  };
  const pila = (b, x, y, z, n, r = 1.5) => { for (let i = 0; i < n; i++) b.push([x + (i % 3 - 1) * .1, y + i * .42, z + (i % 2) * .1, r, .34, r, i % 2 ? GOD : GO]); };
  // Inversión segurísima: a desk with the market on the screen and a money plant that grows with the level
  TWR.ofAho = lv => {
    const tan = lv === 4, agr = lv === 5, n = Math.min(lv, 3), b = [], y = mesa(b, 2.3 + n * .25, lv >= 3 ? WDL : WD, lv >= 3), up = '#39d98a', dn = '#ff5a4a';
    b.push([0, y - 1.5, 4.1, 7.8, 1.4, .2, tan ? GRND : agr ? RED : NAVY]); wr(b, tan ? 'TANDA' : agr ? 'X3 O NADA' : 'SEGURISIMA', 0, y - .35, 4.24, .175, tan ? WHT : GO);
    if (tan) {   // Tanda (pasanaku): the jar with everybody's number, the envelopes and the board that always says the same
      b.push([-1.2, y, .4, 3.4, 4, 3.4, WATL], [-1.2, y + 4, .4, 3.7, .5, 3.7, RED], [-1.2, y + 4.5, .4, 1.4, .5, 1.4, REDD], [-1.2, y + .3, .4, 2.8, 2.6, 2.8, '#fff3c0']);
      for (const [x, yy, z, c] of [[-.6, 1.2, 1.82, PNK], [-1.9, 2, 1.82, BLU], [-1, .5, 1.82, GRN], [.22, 1.6, .7, YEL], [-2.62, 1, 0, PNK]]) { const s = x > .2 || x < -2.6; b.push([x, y + yy, z + .3, s ? .08 : .9, .6, s ? .9 : .08, c]); }
      for (let i = 0; i < 5; i++) { const x = -3.1 + i * 1.5; b.push([x, y, 3.1, 1.3, .2, 1, WHT], [x, y + .2, 3.1, .5, .08, .5, [RED, BLU, GRN, YEL, PNK][i]]); }
      b.push([1.9, y, -2.4, .4, 7.4, .4, GRYD], [1.9, y + 3.8, -2.1, 4.6, 3.6, .3, WDD], [1.9, y + 4.1, -1.94, 4, 3, .1, '#2a4a3a']); wr(b, '+150', 1.9, y + 6.7, -1.86, .24, '#ffe9a8'); wr(b, 'SIEMPRE', 1.9, y + 5.1, -1.86, .13, WHT); pila(b, 2.9, y, .6, 6);
      return mk(b, y + 8);
    }
    const w = lv === 1 ? 4.6 : 6.2, mx = lv === 1 ? -1.4 : -1.1;
    b.push([mx, y, -1.6, 3, .4, 2, DRK], [mx, y + .4, -1.8, .8, 1.4, .8, GRYD], [mx, y + 1.6, -1.6, w, 5, .7, BLK], [mx, y + 1.9, -1.22, w - .6, 4.4, .1, '#101a30']);
    const V2 = agr ? [[.3, .9, 1], [1, 1.2, 1], [.2, 2, 0], [.1, 1, 0], [.4, 1.8, 1], [1.4, 1.6, 1], [1, 1.6, 0], [1.6, 2.4, 1]] : [[.4, 1, 1], [1, 1.1, 1], [1.7, .8, 0], [1.2, 1.4, 1], [2.3, 1.2, 1], [1.5, 1.7, 0], [.4, 1.4, 0], [1.6, 2.2, 1]];
    V2.slice(0, lv === 1 ? 6 : 8).forEach(([p, h, u], i) => { const x = mx - (w - .6) / 2 + .5 + i * .66, c = u ? up : dn; b.push([x, y + 2.1 + p, -1.14, .42, h, .12, c], [x, y + 1.9 + p, -1.12, .1, Math.min(h + .5, 4.2 - p), .06, c]); });
    if (agr) {   // Perfil agresivo: a rocket that may well not take off, and two dice
      b.push([3, y, -.6, 2.6, .4, 2.6, GRYD], [3, y + 1.6, -.6, 1.7, 5.6, 1.7, WHT], [3, y + 7.2, -.6, 1.3, .9, 1.3, RED], [3, y + 8.1, -.6, .7, .8, .7, RED], [3, y + 5, .3, .9, .9, .12, '#7dc4ff'], [3, y + 3, -.6, 1.8, .5, 1.8, RED], [4.1, y + 1.4, -.6, .5, 2, 1.2, RED], [1.9, y + 1.4, -.6, .5, 2, 1.2, RED], [3, y + .9, -.6, 1.2, .8, 1.2, ORG], [3, y + .4, -.6, .8, .6, .8, YEL], [3.7, y + .4, .2, .8, .8, .8, '#f4f4ee'], [2.3, y + .4, .3, .7, .7, .7, '#e6e6ea']);
      for (const [x, z, k] of [[-2.8, 2.4, 5], [-1, 2.7, 2]]) { b.push([x, y, z, 1.4, 1.4, 1.4, k === 5 ? RED : WHT]); const c = k === 5 ? WHT : BLK; for (const [i, j] of k === 5 ? [[0, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]] : [[1, 1], [-1, -1]]) b.push([x + i * .38, y + .57 + j * .38, z + .72, .28, .28, .06, c], [x + i * .38, y + 1.4, z + j * .38, .28, .06, .28, c]); }
      pila(b, 1.2, y, 2.7, 3); return mk(b, y + 9);
    }
    const ph = lv === 1 ? 1.8 : lv === 2 ? 3.4 : 4.6, coin = (x, yy, z) => b.push([x, y + yy, z, 1.3, 1.3, .3, GO], [x, y + yy + .35, z + .06, .6, .6, .3, GOD]);
    b.push([3.05, y, -.7, 1.9, 1.6, 1.9, '#c96a3a'], [3.05, y + 1.5, -.7, 2.2, .45, 2.2, '#a8532a'], [3.05, y + 1.9, -.7, 1.6, .15, 1.6, COF], [3.05, y + 2, -.7, .4, ph, .4, GRND], [3.7, y + 2 + ph * .35, -.7, 1.4, .3, .3, GRND]);
    coin(3.05, 1.9 + ph, -.7); coin(4.1, 2 + ph * .37, -.5); if (lv > 1) { b.push([2.1, y + 2 + ph * .57, -.7, 1.4, .3, .3, GRND]); coin(1.9, 2 + ph * .57, -.5); coin(2.6, 2.6, .1); } if (lv > 2) { coin(3.9, 5.3, 0); pila(b, 1.6, y, 2.8, 7); pila(b, 3.2, y, 2.6, 4); }
    b.push([-2.6, y, 2.2, 1.4, 1.5, 1.4, WHT], [-2.6, y + 1.5, 2.2, 1.1, .1, 1.1, COF], [-.3, y, 2.4, 2.6, .1, 1.9, WHT], [-.3, y + .1, 2.4, 2, .05, .2, RED]);
    return mk(b, y + 8);
  };
  // Lighter to draw: `bake` turns a model that never moves into a single mesh; `light` leaves only the body casting a shadow (for the small ones that come by the dozen).
  const bake = g => {
    g.updateMatrixWorld(true); const L = []; g.traverse(o => { if (o.isMesh) L.push(o); }); let nv = 0, ni = 0; for (const m of L) { nv += m.geometry.attributes.position.count; ni += m.geometry.index.count; }
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), Q = new Float32Array(nv * 3), I = new Uint32Array(ni), v = new T.Vector3(), nm = new T.Matrix3(), inv = g.matrixWorld.clone().invert(), mt = new T.Matrix4(); let a = 0, b = 0;
    for (const m of L) {
      const q = m.geometry.attributes, n = q.position.count; mt.multiplyMatrices(inv, m.matrixWorld); nm.getNormalMatrix(mt);
      for (let i = 0; i < n; i++) { v.fromBufferAttribute(q.position, i).applyMatrix4(mt).toArray(P, (a + i) * 3); v.fromBufferAttribute(q.normal, i).applyMatrix3(nm).normalize().toArray(N, (a + i) * 3); }
      Q.set(q.color.array.subarray(0, n * 3), a * 3); const x = m.geometry.index; for (let i = 0; i < x.count; i++) I[b + i] = x.getX(i) + a; a += n; b += x.count; m.geometry.dispose();
    }
    const o = new T.BufferGeometry(); o.setAttribute('position', new T.BufferAttribute(P, 3)); o.setAttribute('normal', new T.BufferAttribute(N, 3)); o.setAttribute('color', new T.BufferAttribute(Q, 3)); o.setIndex(new T.BufferAttribute(I, 1));
    const m = new T.Mesh(o, L[0].material); m.castShadow = m.receiveShadow = true; for (const c of g.children.slice()) g.remove(c); g.add(m); return g;
  };
  const light = g => { g.children.forEach((c, i) => { if (i) c.traverse(o => { o.castShadow = false; }); }); return g; };
  const crowd = f => () => light(f());
  // Reclutamiento: the desk of Human Resources, its poster and the queue of hopefuls waving their CV
  const joven = (sh, hr, o = {}) => staff({ s: o.s || .043, shirt: o.shirt || WHT, jacket: o.jacket, pants: '#3a3f52', tie: sh, hair: hr, smile: 1, long: o.long, quiff: o.quiff, gafete: o.gafete, extra: o.extra,
    arm(a, side) { if (side > 0 && !o.noCv) a.push([-.4, -6.6, 1.3, 2.6, 3.4, .25, WHT], [-.7, -4.1, 1.46, .8, .7, .06, '#dba878'], [0, -5.2, 1.46, 1.8, .16, .05, GRYD], [0, -5.7, 1.46, 1.8, .16, .05, GRYD]); if (o.arm) o.arm(a, side); } });
  const mochila = c => (b, L, y) => b.push([0, L + .6, -2.6, 4.6, 4.4, 2, c], [0, L + 1, -3.7, 3, 2, .5, '#ffffff'], [1.8, L + 2, 1.75, .6, 3, .2, c], [-1.8, L + 2, 1.75, .6, 3, .2, c]);
  TWR.ofRec = lv => {
    const con = lv === 4, pra = lv === 5, b = [], CO = con ? GRND : pra ? ORG : PNKD, h = 5;
    b.push([0, 0, 0, 8.4, .4, 8.4, FLOOR], [-.6, .4, -1, 6, 2.6, 2.6, WDL], [-.6, 3, -1, 6.6, .5, 3.2, WD], [-.6, .8, .34, 5, 1.8, .1, WHT]); wr(b, 'RH', -.6, 2.45, .42, .28, CO);
    b.push([-3.4, .4, -3.2, .5, 11, .5, GRYD], [3.4, .4, -3.2, .5, 11, .5, GRYD], [0, 11.4 - h, -3.2, 7.6, h, .4, con ? GRN : pra ? '#ffb37a' : PNK], [0, 11.7 - h, -2.98, 7, h - .6, .1, WHT]);
    if (con) { wr(b, 'CON', 0, 10.7, -2.9, .28, CO); wr(b, 'CONTRATO', 0, 8.7, -2.9, .2, CO); b.push([3.3, 5.5, -2.8, 1.7, 1.7, .2, GO], [3.3, 5.9, -2.7, .9, .9, .2, RED]); }
    else if (pra) { wr(b, 'X5', 0, 10.9, -2.9, .38, CO); wr(b, 'SIN SUELDO', 0, 8.3, -2.9, .165, CO); }
    else { wr(b, 'SE', 0, 10.8, -2.9, .34, CO); wr(b, 'BUSCA', 0, 8.7, -2.9, .3, CO); }
    if (lv >= 3) b.push([0, 11.4, -3.2, 8, .35, .6, GO], [-3.4, 11.7, -3.2, .8, .6, .8, GO], [3.4, 11.7, -3.2, .8, .6, .8, GO]);
    b.push([-2.3, 3.5, -1, 1.5, lv >= 2 ? 1.3 : .5, 1.8, PAP], [-2.3, lv >= 2 ? 4.8 : 4, -1, 1.4, .15, 1.7, WHT], [.8, 3.5, -.6, 1.9, .1, 1.5, WHT], [.8, 3.6, -1.1, .9, .06, .3, '#9aa0aa'], [2.1, 3.5, -1.3, .8, 1, .8, YEL]);
    const g = mk(b, 12), jr = (x, z, ry, p) => { p.position.set(x * S0, .4 * S0, z * S0); p.rotation.y = ry; p.armL.rotation.x = -2.7; g.add(p); };
    if (con) { jr(2.6, 2.6, .1, joven(GRND, '#2a2019', { s: .056, jacket: '#2b3350', quiff: 1, gafete: 0 })); b.length = 0; }
    else if (pra) { jr(3.1, 2.7, .15, joven(ORG, '#2a2019', { shirt: '#ffd23d', extra: mochila(BLU) })); jr(-3, 3, -.05, joven(BLU, '#7a4a24', { shirt: '#9fe0e2', long: 1, extra: mochila(PNKD) })); jr(0, 3.2, .05, joven(RED, '#c9a06a', { shirt: '#c4efcc', extra: mochila(ORG) })); }
    else { jr(3, 2.5, .15, joven(BLU, '#2a2019')); if (lv >= 2) jr(-2.9, 2.9, -.05, joven(ORG, '#7a4a24', { long: 1 })); if (lv >= 3) jr(.2, 3.2, 0, joven(GRN, '#c9a06a')); }
    return bake(g);
  };
  // Pausa activa: a mat, a loudspeaker and the instructor nobody asked for (g.inst: she never stops moving, see its fx)
  TWR.ofPau = lv => {
    const bai = lv === 4, yog = lv === 5, b = [[0, 0, 0, 8.4, .4, 8.4, FLOOR]], bo = (x, y, r) => b.push([x, y - r, -1.38, r * 2, r * 2, .12, '#3a3d46'], [x, y - r * .7, -1.3, r * 1.4, r * 1.4, .12, GRYD], [x, y - r * .3, -1.24, r * .6, r * .6, .14, YEL]);
    const nota = (x, y, z, c) => b.push([x, y, z, .9, .7, .4, c], [x + .4, y + .4, z, .25, 2, .3, c], [x + .8, y + 2, z, 1, .4, .3, c]);
    let px = 0, py = .78, pz = 1.4;
    if (bai) {   // Clase de baile: a floor of lights and a mirror ball
      const CO = ['#ff5fa2', '#ffd23d', '#7ad0ff', '#39d98a', '#b28dff'];
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) b.push([(i - 1.5) * 1.95, .4, -.6 + j * 1.95, 1.85, .4, 1.85, CO[(i * 2 + j * 3) % 5]]);
      b.push([-2.6, .4, -2.9, 3, 6.2, 2.2, BLK], [2.6, .4, -2.9, 3, 6.2, 2.2, BLK], [-3.7, .4, -3.6, .5, 13, .5, GRYD], [3.7, .4, -3.6, .5, 13, .5, GRYD], [0, 13, -3.6, 8, .5, .5, GRYD], [0, 12, -3, .2, 1.4, .2, GRYL], [0, 9.6, -3, 2.6, 2.6, 2.6, '#dfe5ee'], [0, 10.1, -3, 3.1, 1.6, 2, WHT], [0, 10.1, -3, 2, 1.6, 3.1, '#c9d4ea']);
      for (const x of [-2.6, 2.6]) { b.push([x, 1, -1.78, 2.2, 2.2, .12, '#3a3d46'], [x, 1.5, -1.7, 1.2, 1.2, .12, PNK], [x, 4, -1.78, 1.6, 1.6, .12, '#3a3d46'], [x, 4.4, -1.7, .8, .8, .12, '#7ad0ff']); }
      for (const [x, y, c] of [[1, 10.9, '#7ad0ff'], [-.8, 10.3, PNK], [.2, 11.4, YEL]]) b.push([x, y, -1.42, .5, .5, .1, c]); nota(-1.4, 7.6, -3, YEL); nota(.9, 6.8, -3, PNK); py = .88; pz = 1.6;
    } else if (yog) {   // Yoga en la silla: no need to get up
      b.push([0, .4, .6, 7.6, .3, 6.6, '#5fb8a0'], [0, .7, .6, 6.8, .05, 5.8, '#7fd0b8'], [-3.1, .4, -3, 1.6, 1.4, 1.6, '#c96a4a'], [-3.1, 1.8, -3, .4, 4.6, .4, GRND], [-3.7, 3.6, -3, 1.4, .4, .8, GRN], [-2.4, 4.6, -3, 1.4, .4, .8, GRN], [-3.1, 6.2, -3, 1.6, .4, 1.6, GRN],
        [3.1, .4, -3, 1.4, .8, 1.4, '#e9c46a'], [3.1, 1.2, -3, 1, .3, 1, GO], [3.2, .7, 2.9, .8, 1.1, .8, WHT], [3.2, 1.8, 2.9, .25, .5, .25, ORG], [-3.2, .7, 2.9, .8, .8, .8, WHT], [-3.2, 1.5, 2.9, .25, .5, .25, ORG]);
      b.push([0, .7, .2, 4.4, .4, .7, GRYD], [0, .7, .2, .7, .4, 4.4, GRYD], [0, 1.1, .2, .8, 1.3, .8, GRYD], [0, 2.4, .2, 4.6, .7, 4.2, '#8a5fd0'], [0, 3.1, -1.8, 4.4, 4.4, .7, '#8a5fd0']); py = 1.5; pz = .5;
    } else {
      b.push([0, .4, .8, 7.6, .35, 6, '#8a5fd0'], [0, .75, .8, 6.8, .05, 5.2, '#a07fe0'], [-2.5, .4, -2.7, 3.4, lv >= 2 ? 7.6 : 5, 2.6, BLK]); bo(-2.5, 2.4, 1.35); if (lv >= 2) { bo(-2.5, 5.7, 1.05); b.push([-2.5, 7.15, -1.36, 2, .3, .1, '#39d98a']); } else b.push([-2.5, 4.4, -1.36, 2, .3, .1, '#39d98a']);
      if (lv >= 2) { b.push([2.6, .4, -2.7, 3, 5, 2.6, BLK], [2.6, 3.9, -1.36, 2.4, 1, .1, PNK]); bo(2.6, 2.2, 1.15); wr(b, '1 2 3', 2.6, 4.72, -1.26, .12, WHT); nota(1.9, 7, -2.6, YEL); }
      nota(-3.8, lv >= 2 ? 9 : 6.6, -2.2, PNK); if (lv >= 3) { nota(3.4, 8.8, -2, '#7ad0ff'); b.push([0, .4, 3.95, 7.9, .4, .3, GO], [-2.5, 8, -2.7, 3.5, .3, 2.7, GO], [2.6, 5.4, -2.7, 3.1, .3, 2.7, GO]); }
    }
    const g = mk(b, bai ? 13 : 11), p = staff({ s: .062, shirt: '#ff5fa2', short: 1, pants: '#2fb8a8', shoes: WHT, hair: '#3a2a1c', smile: 1, brows: '#3a2a1c',
      extra(b, L, y) { b.push([0, y + 4.5, 0, 7.4, 1.1, 6.6, YEL], [0, L + 1.8, 1.8, 2.6, 1.4, .1, YEL], [0, L, 0, 6.2, .6, 3.6, '#1f9b8e'], [1.4, y - .3, 1.8, .7, .7, .5, GRYL]); }, arm(a) { a.push([0, -4.6, 0, 2, .7, 2.1, YEL]); } });
    p.position.set(px, py * S0, pz * S0); p.armL.rotation.z = 2.6; p.armR.rotation.z = -1.4; if (yog) { p.legL.rotation.x = p.legR.rotation.x = -1.35; p.armR.rotation.z = -2.6; } else p.legR.rotation.z = -.35; g.add(p); p.by = py * S0; g.inst = p; return g;
  };
  // the people it sends down the corridor
  K.troopKind('ofBeca', () => light(joven(BLU, '#2a2019', { s: .046, gafete: PNK })), { col: '#9fd0ff', r: .3, eng: 3 });
  K.troopKind('ofPlaz', () => staff({ s: .06, jacket: '#2b3350', pants: '#2b3350', shirt: WHT, tie: GRND, hair: '#2a2019', quiff: 1, smile: 1, gafete: 0, brows: '#2a2019', arm(a, side) { if (side < 0) a.push([0, -7.4, .2, .9, 2.6, 3.6, '#6b4423'], [0, -4.9, .2, .5, .4, 1.4, '#3a2a1c']); } }), { col: '#2b3350', r: .4, eng: 5 });
  K.troopKind('ofPrac', () => light(joven(ORG, '#7a4a24', { s: .04, shirt: YEL, extra: mochila(BLU) })), { col: '#ffd23d', r: .26, eng: 2 });

  G.projKind('ofGrapa', 0xd3d6dc, [.06, .06, .34], 0x3a3d46);
  G.projKind('ofBotella', 0x7cc4f0, [.24, .3, .24], 0x1c4a6a);
  // the invoice Lucho sends back: a sheet with its red stamp on both sides
  const cvs = document.createElement('canvas'); cvs.width = 64; cvs.height = 84;
  { const c = cvs.getContext('2d'); c.fillStyle = '#ffffff'; c.fillRect(0, 0, 64, 84); c.fillStyle = '#1f2a52'; c.fillRect(6, 6, 52, 7); c.fillStyle = '#b9bec9'; for (let i = 0; i < 6; i++) c.fillRect(6, 19 + i * 10, i % 2 ? 34 : 50, 4); c.strokeStyle = c.fillStyle = '#e0433a'; c.lineWidth = 5; c.strokeRect(9, 28, 46, 32); c.font = '900 27px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('NO', 32, 45); }
  const facT = new T.CanvasTexture(cvs); facT.colorSpace = T.SRGBColorSpace; const facM = new T.MeshBasicMaterial({ map: facT }), facW = new T.MeshLambertMaterial({ color: 0xffffff, emissive: 0x55575f });
  G.projKind('ofFactura', [facW, facW, facM, facM, facW, facW], [.4, .03, .54]);
  G.projKind('ofNota', 0xff8fc4, [.2, .2, .04], 0x7a2a52);
  G.projKind('ofGlobo', 0xffffff, [.34, .26, .1], 0x8a8f9c);
  G.projKind('ofSello', 0xe0433a, [.26, .2, .26], 0x5a1410);
  K.poolKind('ofCharco', { col: 0x6fc3f0, op: .46, part: '#bfe6ff', part2: '#ffffff', n: 5, up: .9 });
  K.poolKind('ofCera', { col: 0xffe9a8, op: .55, part: '#ffffff', part2: '#fff3c0', n: 8, up: .7 });

  // The yellow «piso mojado» sign every Garrafón leaves on the nearest corridor: whoever walks by it slips (slows down) for as long as the tower stands.
  const wetMat = new T.MeshBasicMaterial({ color: 0x6fc3f0, transparent: true, opacity: .3, depthWrite: false }), waxMat = new T.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: .42, depthWrite: false });
  const pisoModel = () => {
    const g = new T.Group(), b = [[0, 0, .9, 3.6, 6, .3, YEL], [0, 0, -.9, 3.6, 6, .3, YELD], [0, 6, 0, 3.7, .5, 1.4, YEL], [0, 4.6, 1.06, 2.6, .9, .1, DRK], [0, 4.6, -1.06, 2.6, .9, .1, DRK], [0, .4, 1.3, 3.8, .5, .3, YELD], [0, .4, -1.3, 3.8, .5, .3, YELD]];
    wr(b, '!', 0, 4.2, 1.08, .6, DRK); wr(b, '!', 0, 4.2, -1.08, .6, DRK, 'b');
    g.add(V.mesh(b, .075)); const m = new T.Mesh(new T.CircleGeometry(1, 20), wetMat); m.rotation.x = -Math.PI / 2; m.position.y = .05; m.renderOrder = 2; g.add(m); g.H = .5; return g;
  };
  // its state says how wide the wet patch is (tenths of a cell) and, from 100 up, that the floor is waxed; the guest only learns it after the model is made, so it is read every frame
  G.PROPS.ofPiso = { base: { r: .3 },
    make() { return K.model('q_ofPiso', pisoModel); },
    anim(p, dt) {
      const g = p.g, st = p.st || 10, wax = st >= 100, r = (st % 100 || 10) / 10, disc = g.children[1];
      disc.material = wax ? waxMat : wetMat; disc.scale.setScalar(r * (1 + Math.sin(p.t * 4) * .03)); g.children[0].scale.setScalar(Math.min(1, .2 + p.t * 4));
      if (Math.random() < dt * 2.5) { const a = Math.random() * 6.283, q = r * Math.sqrt(Math.random()); C.particle(p.x + Math.cos(a) * q, .08, p.z + Math.sin(a) * q, 0, .7, 0, wax ? '#fff7d0' : '#dff3ff', .07, .5, 0); }
    } };
  function pisoTick(p, dt) {
    if ((p.acc += dt) < .25) return; p.acc = 0; const t = p.tw, now = C.S.t, r = K.lv(t, 'signR', 1), sl = Math.min(.9, K.lv(t, 'signSlow', .3) * K.mul('slow', t)), vu = K.lv(t, 'poolVuln'), slip = K.lv(t, 'slip') * K.mul('dmg', t);
    for (const e of G.enemies.slice()) if (e.alive && !e.fly && d2(e.x, e.z, p.x, p.z) <= r * r) {
      ST.slow(e, sl, .7); if (vu) ST.vuln(e, vu, .7);
      if (slip && !(e.ofS > now)) { e.ofS = now + 5; ST.stun(e, .45); C.burst(e.x, .15, e.z, '#dff3ff', 5, 1.8, .07); C.hurt(e, slip, 'phys', t); }   // the slip: a bump and a moment on the floor
    }
  }
  const pisoSt = t => Math.round(K.lv(t, 'signR', 1) * 10) + (t.lv === 3 ? 100 : 0);

  K.addTower('ofEng', { name: 'Engrapadora', cost: 70, up: [60, 110], mech: 'shot', air: true, proj: 'ofGrapa', spd: 17, snd: 'ofGrapa', pcol: '#d3d6dc',
    desc: 'Rápida y barata: dispara grapas a lo que camina y a lo que vuela. La mejor contra quien aguanta pocos golpes grandes… o muchos chiquitos.',
    br: [{ name: 'Engrapadora industrial', cost: 230, desc: 'Grapas de las que atraviesan 100 hojas: tiros lejanos que a veces dejan clavado al enemigo, golpes críticos y daño extra a jefes y a lo que vuela.' },
      { name: 'Lanzaligas', cost: 230, desc: 'Ligazos a tres enemigos a la vez, y el que recibe uno queda ardido: recibe más daño de todo.' }],
    dmg: [8, 13, 20, 76, 15], rate: [.52, .47, .42, 1.15, .42], range: [3.2, 3.5, 3.8, 5.2, 4], multi: [1, 1, 1, 1, 3], stun: [0, 0, 0, .3, 0], stunT: .7, crit: [0, 0, 0, .2, 0], critX: 2.5, bossX: [1, 1, 1, 1.4, 1], airX: [1, 1, 1, 1.5, 1], vuln: [0, 0, 0, 0, .12], vulnT: 2.5 });
  K.addTower('ofGar', { name: 'Garrafón', cost: 110, up: [90, 150], mech: 'lob', air: false, proj: 'ofBotella', snd: 'ofAgua', boomSnd: 'ofSplash', T: .65, arc: 1.5, pcol: '#bfe6ff', flash: 0x9fd8ff, poolName: 'Charco',
    desc: 'Avienta garrafones que salpican en área y dejan un charco donde todos caminan lento. Si está cerca del pasillo, además planta ahí su letrero de «piso mojado»: el que pasa se resbala (un golpe y un instante en el suelo) y sigue despacio. No alcanza a lo que vuela.',
    br: [{ name: 'Recién encerado', cost: 250, desc: 'El de limpieza enceró el pasillo: charcos enormes y duraderos donde casi no se avanza y, de tanto resbalón, todos reciben más daño.' },
      { name: 'Garrafón de 20 litros', cost: 270, desc: 'El garrafón lleno, completito: un golpazo que aturde y avienta hacia atrás a los que agarra. (Tras varios empujones, el enemigo se planta y ya no se deja.)' }],
    dmg: [14, 22, 34, 28, 105], rate: [2.3, 2.2, 2.1, 2.1, 2.8], range: [3, 3.3, 3.6, 3.8, 4.2], splash: [1.1, 1.2, 1.3, 1.7, 1.7], pool: [2.6, 3, 3.4, 6, 2.6], poolSlow: [.3, .36, .42, .6, .42], poolVuln: [0, 0, 0, .25, 0],
    stun: [0, 0, 0, 0, 1], stunT: 1, knock: [0, 0, 0, 0, 1.2], signR: [.95, 1, 1.05, 1.5, 1.05], signSlow: [.25, .3, .35, .5, .35], slip: [14, 22, 32, 48, 34], poolKind: ['ofCharco', 'ofCharco', 'ofCharco', 'ofCera', 'ofCharco'],
    tick(t) {   // its sign stands on the nearest stretch of corridor for as long as the tower does
      if (t.sign && !t.sign.dead) return; if (t.noRoad) return;
      const at = C.roadAt(t.x, t.z, 2.3); let best = null, bd = 99;
      for (const k in at) { const q = C.roadPt(k, at[k]), d = Math.hypot(q.x - t.x, q.z - t.z); if (d < bd && at[k] > 1 && at[k] < G.world.paths[k].len - 1) { bd = d; best = q; } }
      if (!best) { t.noRoad = 1; return; }
      t.sign = C.addProp('ofPiso', best.x, best.z, { a: Math.atan2(best.dx, best.dz), st: pisoSt(t), tw: t, acc: 0, tick: pisoTick });
    },
    onUp(t) { if (t.sign && !t.sign.dead) { C.delProp(t.sign, true); t.sign = null; } },
    onGone(t) { if (t.sign && !t.sign.dead) C.delProp(t.sign, true); t.sign = null; },
    rows(R, l, v) { R.push(['Letrero: resbalón', v('slip') + ' de daño'], ['Letrero: frena', Math.round(v('signSlow') * 100) + '%']); if (v('poolSlow')) R.push(['Charco: frena', Math.round(v('poolSlow') * 100) + '%']); if (v('poolVuln')) R.push(['Resbalón: daño extra', '+' + Math.round(v('poolVuln') * 100) + '%']); if (v('knock')) R.push(['Empuja', v('knock') + ' casillas']); } });
  K.addTower('ofCaf', { name: 'Cafetera', cost: 100, up: [80, 130], mech: 'pulse', quiet: true, air: true, dk: 'magic', pcol: '#ffb37a',
    desc: 'No dispara: con café, las torres cercanas trabajan más rápido, y Lucho y Yorka recuperan vida si se paran junto a ella. Dos cafeteras no se suman: reparte bien el café.',
    br: [{ name: 'Café cargado', cost: 240, desc: 'Doble y sin azúcar: las torres cercanas trabajan muchísimo más rápido, pegan más fuerte y ya no se distraen con las juntas.' },
      { name: 'Café hirviendo', cost: 240, desc: 'Además de animar a las torres, cada tanto salpica café hirviendo a todos los enemigos cercanos: los quema un buen rato, vuelen o no.' }],
    range: [2.3, 2.5, 2.7, 3.1, 2.9], rate: [1, 1, 1, 1, 1.7], dmg: [0, 0, 0, 0, 16], burn: [0, 0, 0, 0, 10], burnT: 3, heal: [2, 3, 4, 6, 4], buff: { rate: [.2, .27, .34, .55, .34], dmg: [0, 0, 0, .2, 0] },
    tick(t, dt) {
      if (t.lv === 3) { const r = K.range(t); for (const o of G.towers) if (o.jam && d2(o.x, o.z, t.x, t.z) <= r * r) o.jam = 0; }       // strong coffee: no meeting slows them down
      if (t.lv !== 4 || (t.c2 = (t.c2 || 0) - dt * K.speed(t)) > 0) return;
      const r = K.range(t), list = G.enemies.filter(e => e.alive && !e.hid && d2(e.x, e.z, t.x, t.z) <= r * r); if (!list.length) return;
      t.c2 = K.lv(t, 'rate'); const dmg = K.dmg(t); for (const e of list) K.hit(t, e, dmg, 'magic');
      C.ringFx(t.x, t.z, r, 0xffb37a, .45, .1); C.burst(t.x, t.g.top, t.z, '#8a5a34', 10, 2.6, .1); C.sfx('ofHervor');
    },
    fx(t, dt) { if (Math.random() < dt * (t.lv === 4 ? 9 : 4)) C.particle(t.x + rnd(-.12, .12), t.g.top - .1, t.z + rnd(-.2, .05), rnd(-.1, .1), .7, 0, '#ffffff', t.lv === 4 ? .1 : .07, .9, -.4); },
    rows(R, l, v) { if (l === 3) R.push(['Juntas', 'No las distraen']); if (l === 4) R.push(['Salpica cada', v('rate') + ' s']); } });
  K.addTower('ofTri', { name: 'Trituradora', cost: 160, up: [130, 200], mech: 'beam', air: false, dk: 'magic', snd: 'ofTri', bcol: 0xf6f3ea, pcol: '#f6f3ea',
    desc: 'Agarra a un enemigo y lo va haciendo tiritas: mientras más tiempo lo tiene, más daño le hace, sin que la armadura importe. Y pendiente casi terminado, pendiente triturado: remata a los que les queda poca vida. No alcanza a lo que vuela.',
    br: [{ name: 'Destructora de evidencias', cost: 300, desc: 'Aquí no pasó nada: remata a cualquiera (menos a los jefes) en cuanto le queda la cuarta parte de la vida.' },
      { name: 'Trituradora industrial', cost: 320, desc: 'Dientes de acero: muchísimo más daño, que sigue subiendo mientras no suelte a su presa, y daño extra a los jefes.' }],
    dmg: [15, 24, 37, 34, 60], range: [2.9, 3.1, 3.4, 3.6, 3.6], ramp: .3, rampMax: [1.5, 1.5, 1.5, 1.5, 2.6], exec: [.12, .15, .18, .25, .18], bossX: [1, 1, 1, 1, 1.5] });
  K.addTower('ofSis', { name: 'Soporte técnico', cost: 140, up: [110, 170], mech: 'warp', air: true, dk: 'magic', snd: 'ofReset', flash: 0x7ad0ff, pcol: '#7ad0ff',
    desc: '«¿Ya intentaste apagar y prender?» Reinicia a un enemigo: lo regresa varias casillas por donde vino, camine o vuele. A lo que vuela, además, lo pone en silencio: le hace el triple de daño. Al mismo enemigo cada vez lo regresa menos, y a los jefes solo los deja pasmados un momento.',
    br: [{ name: 'Actualización obligatoria', cost: 280, desc: 'No se puede posponer: reinicia a tres enemigos a la vez y los deja lentos mientras termina de instalarse.' },
      { name: 'Levanta un ticket', cost: 260, desc: '«Su ticket es el #4,582»: manda a un enemigo lejísimos, al final de la fila, y lo deja ahí esperando un rato.' }],
    dmg: [14, 22, 32, 26, 70], airX: 3, rate: [3.2, 2.9, 2.6, 2.5, 4], range: [3.2, 3.5, 3.8, 4, 4.2], back: [2.4, 3, 3.6, 3.2, 7], multi: [1, 1, 1, 3, 1], bossStun: [1.6, 1.9, 2.2, 2.2, 3.2], slow: [0, 0, 0, .4, 0], slowT: 3, stun: [0, 0, 0, 0, 1], stunT: 1.6,
    tick(t, dt) {   // the reboot is done here and not by the mechanic, so that nobody can be sent back for ever
      t.cd = Math.max(t.cd, 1);
      if ((t.c2 = (t.c2 || 0) - dt * K.speed(t)) > 0) return;
      const now = C.S.t, list = K.targets(t, K.range(t), 9).filter(e => !(e.ofR > now)).slice(0, K.lv(t, 'multi', 1)); if (!list.length) return;
      t.c2 = K.lv(t, 'rate'); const dmg = K.dmg(t), back = K.lv(t, 'back', 2);
      for (const e of list) {
        const n = e.ofN || 0; e.ofN = n + 1; e.ofR = now + 6; C.flashFx(e.x, e.y + .5, e.z, .9, 0x7ad0ff, .25);
        if (e.def.boss) ST.stun(e, K.lv(t, 'bossStun', 2)); else { e.d = Math.max(0, e.d - back * Math.pow(.6, n) * (e.def.big ? .6 : 1)); e.seg = 0; C.place(e, 0); e.hit = .2; }
        K.hit(t, e, dmg, 'magic'); if (e.alive) { C.burst(e.x, e.y + .5, e.z, '#7ad0ff', 8, 2.2, .09); C.flashFx(e.x, e.y + .5, e.z, .7, 0xdff3ff, .3); }
      }
      C.sfx('ofReset');
    } });
  K.addTower('ofRec', { name: 'Reclutamiento', cost: 120, up: [95, 150], mech: 'troop', unit: 'Becarios', who: 'los becarios', reach: 2.4,
    desc: '«Se busca: menor de 25 años con 30 de experiencia.» Manda becarios al pasillo a detener a los enemigos. Si uno cae, al rato llega otro. Tiene que estar cerca del pasillo.',
    br: [{ name: 'Con contrato', cost: 240, desc: 'Solo dos, pero fuertes: aguantan muchísimo y sí pegan.' },
      { name: 'Practicantes', cost: 240, desc: 'Cinco a la vez, sin sueldo pero con experiencia.' }],
    n: [2, 2, 3, 2, 5], hp: [80, 120, 170, 480, 120], dmg: [6, 10, 15, 38, 10], atk: [.9, .9, .85, .9, .7], rate: [9, 8, 7, 8, 4], troop: ['ofBeca', 'ofBeca', 'ofBeca', 'ofPlaz', 'ofPrac'] });
  K.addTower('ofPau', { name: 'Pausa activa', cost: 130, up: [100, 160], mech: 'pulse', air: false, dk: 'magic', flash: 0xff8fc4, snd: 'ofPausa', pcol: '#ff8fc4',
    desc: '«¡Todos de pie! Estirando ese cuello…» Cada tanto pone a los enemigos cercanos a hacer ejercicio: dejan de avanzar un momento y quedan cansados. Casi no hace daño, y lo que vuela no le hace caso.',
    br: [{ name: 'Clase de baile', cost: 260, desc: 'Llega más lejos y dura el doble.' },
      { name: 'Yoga en la silla', cost: 250, desc: 'También cura a Lucho y a Yorka y libera a las torres distraídas.' }],
    dmg: [5, 8, 12, 15, 14], rate: [5, 4.7, 4.4, 5, 4.4], range: [2.4, 2.6, 2.8, 3.7, 3], stun: 1, stunT: [.9, 1.05, 1.2, 2.4, 1.3], slow: [.2, .25, .3, .35, .35], slowT: 2.5, heal: [0, 0, 0, 0, 7],
    onPulse(t, r) {
      C.fxk('pausa', t.x, t.z, r, K.lv(t, 'stunT', 1));
      if (t.lv === 4) for (const o of G.towers) if (o !== t && o.stun > 0 && d2(o.x, o.z, t.x, t.z) <= r * r) { o.stun = 0; o.meet = 0; if (o.stars) o.stars.visible = false; C.meetFx(o, false); C.burst(o.x, o.g.top, o.z, '#9ff0d0', 8, 1.8, .09); }
    },
    fx(t, dt) {
      const p = t.g.inst; if (!p) return; const a = t.ph = (t.ph || 0) + dt * (t.stun > 0 ? 0 : t.lv === 3 ? 7.5 : t.lv === 4 ? 1.8 : 4.5);
      if (t.lv === 4) { p.armL.rotation.z = 2.7 + Math.sin(a) * .3; p.armR.rotation.z = -2.7 + Math.sin(a) * .3; p.rotation.z = Math.sin(a) * .1; return; }
      p.armL.rotation.z = 1.5 + Math.sin(a) * 1.2; p.armR.rotation.z = -1.5 + Math.sin(a) * 1.2; p.rotation.y = Math.sin(a * .5) * (t.lv === 3 ? .8 : .3); p.position.y = p.by + Math.abs(Math.sin(a)) * .07; p.legR.rotation.z = -.2 - Math.max(0, Math.sin(a)) * .4; p.legL.rotation.z = .2 + Math.max(0, -Math.sin(a)) * .4;
    },
    rows(R, l) { if (l === 4) R.push(['Torres distraídas', 'Las libera']); } });
  // what the market feels like paying: [least, most] at each level; the aggressive one may pay nothing up to three waves running
  K.addTower('ofAho', { name: 'Inversión segurísima', cost: 140, up: [115, 180], mech: 'bank', max: 5, plural: 'inversiones',
    desc: 'No dispara: cada oleada paga entre 0 y 90 de oro, según cómo amanezca el mercado. «Rendimientos pasados no garantizan rendimientos futuros.» Máximo 5.',
    br: [{ name: 'Tanda (pasanaku)', cost: 230, desc: 'Lo único que sí paga: siempre la misma cantidad, oleada tras oleada.' },
      { name: 'Perfil agresivo', cost: 250, desc: 'Puede pagar el triple. O nada, tres oleadas seguidas.' }],
    income: [45, 78, 120, 150, 185], pays: ['0 a 90', '0 a 155', '0 a 240', 'siempre 150', '0… o hasta 450'],
    pay(t) {
      if (t.lv === 3) return 150; let n = Math.round(Math.random() * [90, 155, 240, 0, 0][t.lv]);
      if (t.lv === 4) { if ((t.zero || 0) < 3 && Math.random() < .42) { t.zero = (t.zero || 0) + 1; n = 0; } else { t.zero = 0; n = 180 + Math.round(Math.random() * 270); } }
      if (n < 6) { n = 0; C.ui('float', '«Hoy el mercado amaneció en rojo»', t.x, 1.4, t.z, 'life'); }
      return n;
    } });

  /* ---------- the enemies: everything that lands on your desk at 5:59 on a Friday ---------- */
  // something thrown at the nearest tower that is still working (a chat, a stamp): `land` says what it does to it
  function toss(e, kind, land, reach, snd) {
    let best = null, bd = reach * reach; for (const t of G.towers) { const dd = d2(t.x, t.z, e.x, e.z); if (dd < bd && t.stun <= 0 && !t.def.income) { bd = dd; best = t; } }
    if (!best) return false;
    C.shoot(kind, e.x, e.y + 1.1, e.z, null, 0, null, { tower: best, ex: best.x, ey: best.g.top, ez: best.z, T: .8, arc: 1.5, land }); C.sfx(snd); return true;
  }
  const chat = p => { const t = p.tower; if (!G.towers.includes(t)) return; t.stun = Math.max(t.stun, 4); t.meet = 1; C.burst(p.ex, p.ey, p.ez, '#ffffff', 10, 2.2, .1); C.sfx('meeting'); };
  const seal = p => { const t = p.tower; if (!G.towers.includes(t)) return; t.stun = Math.max(t.stun, 4.5); t.meet = 0; C.burst(p.ex, p.ey, p.ez, RED, 14, 2.6, .12); C.ringFx(p.ex, p.ez, .8, 0xe0433a, .4); C.sfx('ofSello'); C.ui('float', 'EN REVISIÓN', p.ex, p.ey + .5, p.ez, 'life'); };
  const every = (e, sec, first) => { if (e.c5 === undefined) e.c5 = first; return (e.c5 -= sec) <= 0; };

  K.addEnemy('oq', { name: 'Preguntita rápida', desc: '«¿Te puedo hacer una preguntita?» Débil… pero nunca viene sola: llegan por docenas.', hp: 28, spd: 1.1, gold: 4, melee: 3, fem: 1, make: crowd(mPregunta), col: '#dfe9ff' });
  // What they say as they go, in a white balloon both phones show. Each line waits its turn, so that the corridor does not fill with talk.
  const said = {}; let lastSay = -9;
  function talk(key, text, x, y, z, gap = 6) {
    const now = C.S.t; if (gap && ((said[key] > now - gap && said[key] <= now) || (lastSay > now - .8 && lastSay <= now))) return;
    said[key] = lastSay = now; C.ui('float', text, r2(x), r2(y), r2(z), 'say');
  }
  const says = (e, key, text, gap) => talk(key, text, e.x, e.y + e.g.H + .4, e.z, gap);
  const none = type => !G.enemies.some(o => o.alive && (Array.isArray(type) ? type.includes(o.type) : o.type === type));

  K.addEnemy('ov', { name: '«¿Cómo vas?»', desc: 'Buenísima persona, y ese es el problema: pasa rodando en su silla cada cinco minutos «nomás a ver cómo vas». Corre muchísimo y esquiva al guardia, a los becarios y a cualquier bloqueo.', hp: 34, spd: 2.2, gold: 5, melee: 3, leap: 1, make: () => light(mComoVas()), col: '#f28a3c',
    ai(e, dt) { if (e.hi || (e.c6 = (e.c6 || 0) - dt) > 0) return; e.c6 = .25; for (const p of G.props) if (p.block && d2(p.x, p.z, e.x, e.z) < 1) { e.hi = 1; says(e, 'ov1', '«¡Con permisito!»', 9); break; } },
    onDie(e) { says(e, 'ov2', '«Bueno, te dejo trabajar.»', 14); }, onLeak(e) { says(e, 'ov3', '«¿Y ya merito?»', 8); } });
  K.addEnemy('on', { name: 'Chisme', desc: '«Yo no te dije nada, pero…» Un avioncito de papel que vuela directo a los escritorios. Casi ninguna torre lo alcanza: solo la Engrapadora, Soporte técnico y el Café hirviendo.', hp: 38, spd: 1.9, gold: 6, fly: true, make: () => E.plane(), col: '#ffffff',
    onLeak(e) { says(e, 'on', '«Yo no te dije nada, ¿eh?»', 8); } });
  K.addEnemy('ox', { name: 'El grupo de la oficina', desc: '99+ mensajes sin leer, y la mitad son stickers de buenos días. Vuela, aguanta mucho y, al reventar, suelta cuatro chismes.', hp: 150, spd: 1.2, gold: 12, lives: 2, fly: true, big: 1, split: 4, child: 'on', make: mGrupo, col: '#1f9b8e',
    ai(e) { if (!e.hi) { e.hi = 1; says(e, 'ox1', '«99+ mensajes sin leer»', 12); } }, onDie(e) { says(e, 'ox2', '«Saliste del grupo.»', 5); } });
  const VER = ['oe', 'oe2', 'oe3'], verDie = e => { if (none(VER.concat('oh'))) says(e, 'oe', '«Oye… le cambiaron algo.»', 9); };
  K.addEnemy('oh', { name: '«Final_final_v3»', desc: 'La versión definitiva. Ahora sí. Viene amarrada con ligas que aguantan los primeros cinco golpes, y al romperse salen corriendo la «v4», la «ahora sí» y la «ahora sí la buena».', hp: 105, spd: .8, gold: 10, lives: 2, armor: .15, shield: 5, melee: 9, fem: 1, make: crowd(mFinal), col: KRA,
    onHurt(e, amt) { if (e.sh <= 0 && !e.hi) { e.hi = 1; C.burst(e.x, .5, e.z, RED, 8, 2.4, .08); says(e, 'oh', '«Esta ya es la buena.»', 8); } return amt; },
    onDie(e) { VER.forEach((k, i) => C.spawn(k, e.lane, Math.max(0, e.d - i * .38))); } });
  ['«v4»', '«Ahora sí»', '«Ahora sí la buena»'].forEach((name, i) => K.addEnemy(VER[i], { name, desc: 'Salió de adentro de la «versión final». Chiquita, rápida y frágil.', hp: 22, spd: 1.6, gold: 2, melee: 3, fem: 1, make: () => light(mVersion(i)), col: ['#cfe6ff', '#ffe49a', '#c4efcc'][i], onDie: verDie }));
  // Each ant takes a coin every two seconds (see `ants` below); knocked down, it only gives back half of what it was carrying.
  let cafes = 0;
  K.addEnemy('ohm', { name: 'Gasto hormiga', desc: '«Es solo un cafecito.» El enemigo número uno del departamento de Finanzas: llegan en fila y cada una va sacando monedas de tu oro mientras camina. Al tumbarla solo regresa la mitad de lo que se llevaba: mientras más pronto caiga, menos pierdes.', hp: 46, spd: 1.2, gold: 5, melee: 4, make: () => light(mHormiga()), col: ANT,
    pay: e => 5 + Math.floor((e.took || 0) / 2),
    ai(e) { if (!e.hi) { e.hi = 1; says(e, 'ohm', '«Es solo un cafecito.»', 14); } },
    onLeak() { cafes++; const h = G.heroes.find(o => o.key === 'lucho' && o.ko <= 0), n = 30 + cafes * 4; if (h) talk('ohm2', '«¿Y este cargo de ' + n + ' cafés?»', h.x, 1.8, h.z, 12); } });
  K.addEnemy('opi', { name: 'El de la pirámide', desc: '«¿Quieres ser tu propio jefe?» No es una pirámide, es una oportunidad: cada cuatro segundos recluta a alguien para que camine con él. Márcalo primero o te llena el pasillo.', hp: 190, spd: .9, gold: 18, lives: 2, melee: 8, make: crowd(mPiramide), col: '#1fa0a8',
    ai(e, dt) {
      if (!every(e, dt, 2.2)) return; if ((e.rec || 0) >= 6) { e.c5 = 7; says(e, 'opi2', '«No es pirámide, es multinivel.»', 9); return; }
      e.c5 = 4; e.rec = (e.rec || 0) + 1; const o = C.spawn('ore', e.lane, Math.max(0, e.d - .5 - (e.rec % 3) * .3)); o.pir = e.id; C.burst(o.x, .4, o.z, GO, 10, 2, .09); C.ringFx(e.x, e.z, 1, 0xffc83d, .4); C.sfx('ofRecluta');
      if (e.rec % 3 === 2) says(e, 'opi2', '«No es pirámide, es multinivel.»', 9); else says(e, 'opi1', '«¿Quieres ser tu propio jefe?»', 7);
    },
    onDie(e) { for (const o of G.enemies) if (o.alive && o.pir === e.id) ST.slow(o, .4, 30); says(e, 'opi3', '«Se cayó la pirámide.»', 3); } });      // without him, his people lose heart
  K.addEnemy('ore', { name: 'Recluta', desc: 'Ya renunció, ya compró su paquete de bienvenida y ya te mandó mensaje. Chiquito y rápido.', hp: 26, spd: 1.4, gold: 2, melee: 3, make: () => light(mRecluta()), col: '#9fe0e2' });
  // Those who run past with your money: the fastest of the whole floor. They take no lives; caught, they pay everything at once.
  const corre = (key, o, hola, adios) => K.addEnemy(key, Object.assign({ tag: 'Trae dinero', spd: 4.8, gold: 10, lives: 0, melee: 0, leap: 1, cash: 1, pay: (e, s) => 60 + 8 * s.wave,
    onEnter(e) { e.hp = e.max = Math.round(e.max * (1 + Math.max(0, C.S.wave - 9) * .08)); says(e, key, hola, 0); C.sfx('ofDinero'); C.ui('toast', '¡' + o.name + ' va corriendo! Si lo alcanzan, paga todo junto.'.replace('lo', o.fem ? 'la' : 'lo'), 'good'); },
    onLeak(e) { talk(key + '2', adios, e.x, 1.7, e.z, 0); C.sfx('error'); } }, o));
  corre('ode', { name: 'El que te debe', desc: '«Te pago el viernes.» Hoy es viernes, y va saliendo con tenis nuevos y bolsas de compras. Nadie corre más rápido. No quita vidas: si lo alcanzas te paga todo con intereses; si se escapa, «se me pasó, el lunes sin falta».', hp: 185, make: mDebe, col: '#59636f',
    onDie(e) { says(e, 'ode3', '«Te pagó. Con intereses.»', 0); C.burst(e.x, .8, e.z, GO, 26, 3.4, .12); C.sfx('ofDinero'); } }, '«Te pago el viernes.»', '«Se me pasó. El lunes sin falta.»');
  corre('oqu', { name: 'La quincena', fem: 1, desc: 'Llega y se va. Un costal de dinero que pasa corriendo más rápido que nadie: si la alcanzas te la quedas completa; si no, ni la viste. No quita vidas.', hp: 165, spd: 5.1, make: mQuincena, col: '#c79a5c',
    onDie(e) { C.burst(e.x, .8, e.z, GO, 32, 3.8, .12); C.sfx('ofDinero'); } }, '«¡Cayó la quincena!»', '«Y ya se fue la quincena.»');
  K.addEnemy('oj', { name: 'Junta de seguimiento', desc: 'Una junta para darle seguimiento a la junta anterior. Las torres que tiene cerca se distraen y trabajan a media máquina. Márcala tocándola para acabar con ella primero.', hp: 150, spd: .85, gold: 14, melee: 6, jam: [2.6, .5], jamCol: '#ffffff', fem: 1, make: mJunta, col: WD });
  K.addEnemy('oy', { name: '«Ya que estás…»', desc: '«Ya que estás en eso, ¿me ayudas con otra cosita?» Empieza chiquito y no para de crecer: entre más tardes en despacharlo, más vida tiene (llega hasta el triple).', hp: 80, spd: 1, gold: 11, melee: 6, grow: .022, make: crowd(mFavor), col: '#fff8d0',
    ai(e) { if (e.sc > 1.83) { const q = Math.pow(1.83 / e.sc, 1 / .55); e.max *= q; e.hp *= q; e.sc = 1.83; } } });
  K.addEnemy('oc', { name: 'Consultor', desc: 'Cobra por hora y camina rápido. Su traje aguanta bien los golpes y, si llega a tu escritorio, además de la vida te factura 25 de oro.', hp: 110, spd: 1.25, gold: 12, melee: 8, armor: .25, steal: 25, make: crowd(mConsultor), col: '#8fa3bf' });
  K.addEnemy('ot', { name: '«¿Tienes cinco minutos?»', desc: 'Se para a platicar con tus torres: la que agarra deja de trabajar un buen rato (nunca son cinco minutos). La Lluvia de bonos de Lucho las libera.', hp: 200, spd: .85, gold: 20, lives: 2, melee: 8, make: crowd(mCinco), col: '#6fb1e8',
    ai(e, dt) { if (every(e, dt, rnd(1.5, 3))) e.c5 = toss(e, 'ofGlobo', chat, 4.2, 'ofTel') ? 6 : 1; } });
  K.addEnemy('ok', { name: 'El del pescado', desc: 'Calentó pescado en el microondas. Todos los que tiene cerca caminan más rápido para alejarse, y a Lucho y a Yorka el olor les va quitando vida si se le acercan.', hp: 120, spd: 1, gold: 13, melee: 5, aura: { r: 2.6, haste: 1.35 }, smell: 1, make: crowd(mPescado), col: '#8fd0a0',
    ai(e, dt) { if (!every(e, dt, 1)) return; e.c5 = 1; for (const h of G.heroes) if (h.ko <= 0 && d2(h.x, h.z, e.x, e.z) < 4.8) C.heroHurt(h, 3 + C.S.wave * .4); } });
  K.addEnemy('og', { name: 'Letras chiquitas', desc: 'Nadie las lee: las torres no las ven. Se descubren si las marcas tocándolas, si un héroe se les acerca, si pisan un charco o un letrero de piso mojado, o si el guardia las detiene.', hp: 66, spd: 1.35, gold: 9, melee: 8, stealth: 2.4, fem: 1, make: crowd(mLetras), col: PAP });
  K.addEnemy('op', { name: 'Presentación eterna', desc: '«Solo son 212 diapositivas.» Lenta, aguantadora, y con cada diapositiva recupera vida: o la tumbas de corrido o no se acaba nunca.', hp: 320, spd: .65, gold: 16, lives: 2, melee: 10, regen: .012, armor: .15, big: 1, fem: 1, make: crowd(mPresenta), col: BLU });
  K.addEnemy('ow', { name: 'Prórroga', desc: '«Les damos una semana más»: cada tanto les devuelve vida a los enemigos que tiene cerca. Márcala para tumbarla primero.', hp: 125, spd: .9, gold: 14, melee: 5, heal: true, fem: 1, make: mProrroga, col: '#ffffff' });
  K.addEnemy('ob', { name: 'Bomberazo', desc: '«¡Urge para hoy!» Cada tanto mete el acelerador y se lleva de corbata al guardia y a cualquier bloqueo.', hp: 150, spd: 1.5, gold: 14, lives: 2, melee: 12, charge: [5.5, 2.3], trample: 1, big: 1, make: crowd(mBombero), col: RED });
  K.addEnemy('os', { name: 'Se cayó el sistema', desc: 'Lento y blindadísimo; si llega, quita 3 vidas. Y cuando por fin lo tumbas se lleva la red entre las patas: las torres cercanas se quedan pasmadas un momento.', hp: 460, spd: .55, gold: 26, lives: 3, armor: .4, melee: 12, big: 1, make: mSistema, col: '#2456d6',
    onDie(e) {
      let any = false; for (const t of G.towers) if (!t.def.income && d2(t.x, t.z, e.x, e.z) < 6.8) { t.stun = Math.max(t.stun, 2.5); t.meet = 0; any = true; }
      C.ringFx(e.x, e.z, 2.6, 0x2456d6, .6); C.fxk('caida', r2(e.x), r2(e.z)); C.sfx('ofCaida'); if (any) C.ui('toast', '¡Se cayó el sistema! Las torres cercanas se quedaron pasmadas.', 'bad');
    } });

  /* ---------- the bosses ---------- */
  const out = (e, list, back = .5) => { let i = 0; for (const [type, n] of list) for (let k = 0; k < n; k++) C.spawn(type, e.lane, Math.max(0, e.d - back - (i++) * .32)); };
  K.addEnemy('OL', { name: 'Lunes', art: 'el ', desc: 'Jefe. Llegó antes de tiempo, en pijama y sin ganas: con él cerca, las torres trabajan a media máquina. A media vida se le acaba el café, despierta de malas, acelera y trae preguntitas.', hp: 610, spd: .5, gold: 150, lives: 5, melee: 30, jam: [3, .4], jamCol: '#c9b8e6', enrage: [.5, 1.5], big: 1, boss: 1, make: mLunes, col: '#8fb5e0',
    phases: [[.5, e => { out(e, [['oq', 8]]); C.ui('toast', '¡El Lunes ya despertó! Y trae preguntitas.', 'bad'); C.ringFx(e.x, e.z, 2, 0xff5a4a, .6); C.sfx('ofLunes'); }]] });
  // the Client changes his mind: a bit of health back, a hurry, and more work for everybody
  const whim = (e, list, msg) => { e.hp = Math.min(e.max, e.hp + e.max * .05); out(e, list, 4); ST.haste(e, 1.5, 4); C.ui('toast', msg, 'bad'); C.ringFx(e.x, e.z, 2.2, 0xb28dff, .6); C.burst(e.x, e.y + 1.4, e.z, '#b28dff', 16, 2.6, .12); C.sfx('ofCambio'); };
  K.addEnemy('OC', { name: 'Cliente', art: 'el ', desc: 'Jefe. Siempre tiene la razón y lo quiere para ayer: embiste y atropella al guardia. Tres veces cambia de opinión: recupera algo de vida, apura el paso y pide más cosas.', hp: 800, spd: .52, gold: 220, lives: 8, armor: .2, melee: 34, charge: [6, 3], trample: 1, big: 1, boss: 1, make: mCliente, col: '#6a3fa0',
    phases: [[.75, e => whim(e, [['og', 3]], '«Mejor lo quiero en azul.» Y trae letras chiquitas.')], [.5, e => whim(e, [['oh', 2], ['ov', 4]], '«¿Y si lo hacemos como al principio?» Y ahí viene otra versión final.')], [.25, e => whim(e, [['ob', 2]], '«Lo necesito para ayer.» ¡Bomberazos!')]] });
  K.addEnemy('OA', { name: 'Auditoría Externa', art: 'la ', fem: 1, desc: 'Jefa. Lo revisa todo con lupa: ningún golpe, por fuerte que sea, le quita más que un poquito. Se le gana con muchos golpes chicos, no con pocos grandes. Además sella tus torres «en revisión» y a media vida llama a sus consultores.', hp: 1400, spd: .65, gold: 300, lives: 10, melee: 40, big: 1, boss: 1, make: mAuditora, col: DRK,
    onHurt(e, amt) { return Math.min(amt, e.max * .003); },
    ai(e, dt) { if (every(e, dt, 3)) e.c5 = toss(e, 'ofSello', seal, 4.4, 'throw') ? 5 : 1; },
    phases: [[.5, e => { out(e, [['oc', 4], ['oh', 2]]); ST.haste(e, 1.4, 6); C.ui('banner', '«Hallazgo: faltan 37 firmas»', 'Llegaron sus consultores'); C.ringFx(e.x, e.z, 2.4, 0xe0433a, .7); C.sfx('ofSello'); }]] });
  // Budget cuts: whatever tower it walks by reaches less, and it keeps cutting things: the coffee, the air conditioning and, at the end, itself.
  const HALF = ['OR2', 'OR3'];
  K.addEnemy('OR', { name: 'Recorte de Presupuesto', art: 'el ', desc: 'Jefe. «Vamos a hacer más con menos.» Unas tijeras gigantes con corbata: a las torres que le quedan cerca les recortan el alcance, y mientras va perdiendo vida va recortando otras cosas.', hp: 2000, spd: .5, gold: 380, lives: 12, armor: .2, melee: 40, cut: [3.4, .33], jamCol: '#ff8a80', big: 1, boss: 1, make: () => mTijera(0), col: '#d8352e',
    phases: [
      [.75, e => {
        let n = 0; for (const t of G.towers) if (t.type === 'ofCaf') { t.stun = Math.max(t.stun, 10); t.meet = 0; n++; C.burst(t.x, t.g.top, t.z, COF, 12, 2.4, .11); }
        C.ui('banner', '«Se recorta el café.»', n ? 'Las cafeteras se apagan 10 segundos' : 'Por suerte no tenías cafeteras'); C.ringFx(e.x, e.z, 3, 0xd8352e, .6); C.sfx('ofTijera'); G.cam.shake = .2;
      }],
      [.5, e => {
        let n = 0; const until = C.S.t + 6; for (const t of G.towers) if (!t.def.income && d2(t.x, t.z, e.x, e.z) < 25) { t.ofAire = until; n++; }
        C.ui('banner', '«Se recorta el aire acondicionado.»', n ? 'Las torres cercanas trabajan más lento 6 segundos' : 'No había nadie cerca para sudar'); C.fxk('calor', r2(e.x), r2(e.z)); C.ringFx(e.x, e.z, 5, 0xff8a2a, .7); C.sfx('ofTijera'); G.cam.shake = .2;
      }],
      [.25, e => {      // the two halves carry on, each on its own, and now they are in a hurry
        e.alive = false; C.removeEnemy(e); if (C.S.focus === e.id) C.S.focus = 0; HALF.forEach((k, i) => C.spawn(k, e.lane, Math.max(0, e.d - i * .9)));
        C.ui('banner', '«Ya no quedaba qué recortar…»', '…y se recortó solo: ahora son dos mitades'); C.burst(e.x, 1.2, e.z, '#dfe5ee', 40, 4, .16); C.ringFx(e.x, e.z, 2.6, 0xffffff, .6); C.sfx('ofTijera'); G.cam.shake = .4;
      }]],
    onDie(e) { says(e, 'OR', '«Nos vemos el próximo trimestre.»', 0); } });
  HALF.forEach((k, i) => K.addEnemy(k, { name: 'Media tijera', desc: 'Lo que quedó del Recorte: va más rápido y todavía quita 6 vidas.', hp: 300, spd: .85, gold: 190, lives: 6, armor: .2, melee: 24, big: 1, last: e => none(HALF.filter(q => q !== e.type).concat('OR')), make: () => mTijera(i ? -1 : 1), col: '#d8352e',
    onDie(e) { if (!none(HALF)) return; G.cam.shake = .5; C.sfx('bossdie'); C.ui('toast', '¡Recorte de Presupuesto derrotado!', 'good'); says(e, 'OR', '«Nos vemos el próximo trimestre.»', 0); } }));
  K.addEnemy('OJ', { name: 'Director General', art: 'el ', desc: 'Jefe final. No se levanta de su sillón ni para salir. Cada cuarto de vida que pierde hace una de las suyas: convoca una junta urgente (tus torres cercanas dejan de trabajar), se cambia de pasillo y, al final, decreta horas extra. Si llega a tu escritorio, hoy nadie sale.', hp: 2800, spd: .38, gold: 500, lives: 99, armor: .35, siege: 400, melee: 0, big: 1, boss: 1, make: mDirector, col: NAVY,
    phases: [
      [.75, e => {
        let any = 0; for (const t of G.towers) if (!t.def.income && d2(t.x, t.z, e.x, e.z) < 16) { t.stun = Math.max(t.stun, 4); t.meet = 1; any++; }
        out(e, [['oj', 2], ['oq', 8]]); C.ui('banner', '«¡Junta urgente!»', any ? 'Tus torres cercanas dejaron de trabajar' : 'Nadie alcanzó a llegar'); C.ringFx(e.x, e.z, 4, 0xffffff, .7); C.fxk('junta', r2(e.x), r2(e.z)); C.sfx('meeting'); G.cam.shake = .3;
      }],
      [.5, e => {
        const o = e.lane === 'N' ? 'S' : 'N', ax = e.x, az = e.z; e.lane = o; e.path = G.world.paths[o]; e.d = Math.max(0, Math.min(e.path.len - 1, e.d - 4)); e.seg = 0; e.dash = 0; C.place(e, 0);
        C.ui('banner', '«Voy a darme una vuelta»', 'El Director se cambió de pasillo'); C.fxk('lane', r2(ax), r2(az), r2(e.x), r2(e.z)); C.sfx('ofCambio'); G.cam.shake = .3;
      }],
      [.25, e => { ST.haste(e, 1.5, 8); out(e, [['ob', 3], ['os', 1]]); C.ui('banner', '«¡Horas extra para todos!»', 'Bomberazos… y se cayó el sistema'); C.ringFx(e.x, e.z, 3, 0xff5a4a, .7); C.sfx('roar'); G.cam.shake = .35; }]],
    onDie() { C.ui('toast', '«Bueno… nos vemos el lunes.»', 'good'); } });

  /* ---------- the twenty-five waves: somebody new in almost every one ---------- */
  const WAVES = [
    [['oq', 8, 1.3, 0, 'N'], ['oq', 4, 1.3, 6, 'S']],
    [['oq', 8, 1, 0, 'S'], ['ov', 3, 1.6, 5, 'N'], ['oq', 5, 1, 8, 'N']],
    [['oq', 9, .9, 0, 'N'], ['oh', 1, 3, 3, 'S'], ['oq', 8, .9, 6, 'S'], ['ov', 4, 1.2, 10, 'N']],
    [['on', 3, 1.7, 0, 'N'], ['oq', 12, .8, 1, 'S'], ['ov', 6, 1, 6, 'N'], ['oh', 2, 3, 10, 'N'], ['on', 3, 1.7, 12, 'S']],
    [['oq', 10, .8, 0, 'N'], ['oq', 10, .8, 0, 'S'], ['OL', 1, 0, 6, 'N'], ['ov', 6, .9, 10, 'S'], ['oh', 3, 2.5, 12, 'S']],
    [['oj', 2, 5, 0, 'N'], ['oq', 14, .7, 1, 'N'], ['oh', 4, 2.4, 2, 'S'], ['ov', 8, .8, 8, 'S'], ['on', 6, 1, 12, 'N']],
    [['ob', 4, 2.2, 0, 'N'], ['oq', 14, .7, 1, 'S'], ['on', 8, .9, 4, 'S'], ['oj', 1, 1, 8, 'N'], ['oh', 4, 2.2, 11, 'N']],
    [['ohm', 8, .5, 0, 'S'], ['ov', 10, .8, 4, 'N'], ['ob', 3, 2.2, 8, 'N'], ['oh', 3, 2.4, 8, 'S'], ['on', 6, .9, 12, 'N'], ['oj', 1, 1, 12, 'S'], ['oq', 10, .7, 14, 'S']],
    [['og', 5, 1.8, 0, 'N'], ['oq', 14, .6, 2, 'S'], ['ob', 4, 2, 6, 'S'], ['oj', 2, 5, 6, 'N'], ['ohm', 8, .5, 10, 'N'], ['on', 8, .8, 12, 'S'], ['oh', 4, 2, 14, 'N']],
    [['oq', 14, .6, 0, 'N'], ['og', 4, 1.4, 1, 'S'], ['OC', 1, 0, 6, 'S'], ['oh', 3, 2, 8, 'N'], ['oj', 1, 5, 9, 'S'], ['ob', 2, 2.2, 14, 'N']],
    [['ow', 2, 4, 0, 'N'], ['oh', 6, 1.8, 0, 'S'], ['og', 6, 1.5, 3, 'N'], ['ob', 3, 2.2, 6, 'S'], ['ohm', 8, .5, 9, 'N'], ['ow', 2, 4, 9, 'S'], ['on', 8, .8, 12, 'S'], ['ov', 8, .8, 14, 'N']],
    [['oc', 8, 1.1, 0, 'N'], ['oh', 5, 1.8, 2, 'S'], ['on', 8, .7, 5, 'N'], ['oc', 5, 1.1, 8, 'S'], ['ow', 2, 4, 9, 'N'], ['ob', 4, 2, 11, 'S'], ['ov', 14, .6, 13, 'N']],
    [['ok', 3, 4, 0, 'N'], ['oc', 12, .8, 1, 'N'], ['oh', 7, 1.6, 2, 'S'], ['og', 6, 1.4, 6, 'S'], ['oj', 3, 4, 7, 'N'], ['ohm', 10, .5, 10, 'S'], ['on', 8, .7, 12, 'N']],
    [['opi', 2, 6, 0, 'N'], ['oc', 10, .8, 2, 'S'], ['ob', 6, 1.6, 6, 'N'], ['opi', 1, 0, 8, 'S'], ['ow', 3, 4, 8, 'N'], ['ok', 2, 4, 9, 'S'], ['oh', 8, 1.5, 11, 'N'], ['on', 8, .7, 14, 'S']],
    [['oc', 12, .7, 0, 'N'], ['oc', 10, .7, 0, 'S'], ['OA', 1, 0, 7, 'N'], ['ow', 3, 4, 8, 'S'], ['oh', 6, 1.8, 10, 'N'], ['og', 6, 1.4, 12, 'S'], ['on', 8, .8, 14, 'N']],
    [['ot', 2, 6, 0, 'N'], ['oh', 8, 1.5, 0, 'S'], ['ohm', 12, .42, 4, 'N'], ['ot', 1, 0, 6, 'S'], ['oc', 12, .7, 6, 'S'], ['opi', 2, 6, 8, 'N'], ['ov', 18, .45, 12, 'S'], ['on', 10, .7, 12, 'N']],
    [['op', 3, 4, 0, 'S'], ['ob', 5, 1.8, 0, 'N'], ['ok', 3, 3.5, 2, 'S'], ['oc', 12, .7, 6, 'N'], ['op', 2, 5, 8, 'N'], ['ow', 3, 4, 8, 'S'], ['og', 8, 1.2, 10, 'S'], ['ot', 2, 5, 13, 'N']],
    [['ox', 2, 3, 0, 'N'], ['ox', 2, 3, 1, 'S'], ['oc', 14, .6, 3, 'S'], ['op', 2, 6, 5, 'N'], ['ob', 4, 1.8, 8, 'N'], ['oh', 7, 1.6, 10, 'S'], ['ox', 1, 0, 14, 'N'], ['ov', 16, .5, 14, 'S']],
    [['oy', 5, 2, 0, 'S'], ['opi', 2, 5, 0, 'N'], ['oc', 14, .6, 4, 'N'], ['ot', 3, 5, 6, 'S'], ['oy', 3, 2, 8, 'N'], ['op', 3, 4, 9, 'S'], ['ohm', 12, .42, 12, 'N'], ['ow', 3, 4, 12, 'N'], ['on', 12, .6, 12, 'S']],
    [['oh', 8, 1.4, 0, 'N'], ['oc', 14, .6, 0, 'S'], ['OR', 1, 0, 8, 'S'], ['ob', 4, 1.8, 8, 'N'], ['ox', 3, 2, 11, 'N'], ['ow', 3, 4, 12, 'S'], ['oj', 3, 4, 14, 'S'], ['ohm', 10, .5, 15, 'N']],
    [['os', 2, 6, 0, 'N'], ['op', 4, 3, 0, 'S'], ['os', 1, 0, 3, 'S'], ['ok', 4, 3.5, 3, 'N'], ['oc', 14, .6, 6, 'S'], ['oj', 3, 4, 8, 'N'], ['og', 8, 1.2, 10, 'S'], ['ot', 2, 6, 12, 'N'], ['on', 12, .6, 14, 'N']],
    [['oh', 10, 1.3, 0, 'S'], ['ohm', 14, .4, 1, 'N'], ['os', 2, 5, 4, 'N'], ['oc', 16, .5, 6, 'N'], ['opi', 3, 5, 6, 'S'], ['ow', 3, 4, 9, 'N'], ['oy', 5, 2, 10, 'S'], ['ox', 4, 2, 13, 'N'], ['ob', 6, 1.5, 15, 'S']],
    [['ob', 8, 1.3, 0, 'N'], ['op', 5, 3, 0, 'S'], ['ov', 22, .4, 3, 'N'], ['ok', 4, 3.5, 4, 'S'], ['oc', 18, .5, 7, 'S'], ['os', 2, 6, 8, 'N'], ['ox', 4, 2, 11, 'S'], ['ot', 3, 5, 12, 'N'], ['oh', 8, 1.4, 14, 'N']],
    [['oh', 10, 1.2, 0, 'N'], ['oh', 8, 1.3, 1, 'S'], ['os', 2, 6, 3, 'N'], ['opi', 2, 5, 4, 'N'], ['os', 2, 6, 5, 'S'], ['ow', 3, 4, 6, 'N'], ['oj', 3, 4, 8, 'S'], ['oy', 6, 1.8, 9, 'N'], ['ob', 8, 1.3, 12, 'S'], ['op', 4, 3, 14, 'N'], ['ox', 4, 2, 15, 'S']],
    [['oc', 18, .5, 0, 'N'], ['ov', 20, .45, 2, 'S'], ['oh', 8, 1.5, 6, 'N'], ['OJ', 1, 0, 9, 'N'], ['OL', 1, 0, 10, 'S'], ['ow', 4, 3, 10, 'S'], ['oy', 6, 2, 12, 'N'], ['ot', 3, 5, 14, 'S'], ['ox', 5, 1.6, 16, 'N'], ['ohm', 12, .45, 18, 'S']]
  ];
  const SAY = ['«¿Tienes un minutito?»', '«¿Cómo vas?» (y todavía ni te sientas)', '«Te mandé la versión final» (la primera)', '«Yo no te dije nada, pero…»', '',
    'Junta de seguimiento de la junta anterior', '¡Bomberazo! Y era para ayer', '«Es solo un cafecito» (por ocho)', 'Lee bien las letras chiquitas', '',
    '«Les damos una semana más»', 'Llegaron los consultores (cobran por hora)', '¿Quién calentó pescado?', '«¿Quieres ser tu propio jefe?»', '',
    '«¿Tienes cinco minutos?» (nunca son cinco)', '«Solo son 212 diapositivas»', 'Tienes 99+ mensajes en el grupo de la oficina', '«Ya que estás en eso…»', '',
    'Se cayó el sistema. Otra vez.', 'Falta cuadrar un peso. UN peso.', 'Cierre de mes: nadie respira', 'El último pendiente… dijeron hace seis pendientes', ''];

  /* ---------- what each game keeps up its sleeve ----------
     S.kx (it is saved with the game and travels to the other phone) = { e: { entrega: wave, dueno: wave }, m: { wave: who runs past with money }, r: [waves in which a refund arrives] } */
  const WMAX = 25, one = a => a[(Math.random() * a.length) | 0];
  function plan() {
    const s = C.S; if (s.kx && s.kx.e) return s.kx;
    const top = Math.min(WMAX - 1, s.maxW ? s.maxW - 1 : WMAX - 1), short = top < 15, lo = short ? 6 : 8, free = [], e = {}, m = {}, evs = Math.random() < .5 ? ['entrega', 'dueno'] : ['dueno', 'entrega'], who = Math.random() < .5 ? ['ode', 'oqu'] : ['oqu', 'ode'];
    for (let w = Math.max(lo, s.wave); w <= top; w++) if (w % 5) free.push(w);
    if (free.length) e[evs[0]] = one(free);
    if (!short) { const far = free.filter(w => Math.abs(w - e[evs[0]]) >= 4); if (far.length) e[evs[1]] = one(far); }
    let n = 0; for (let w = Math.max(6, s.wave + 1) + ((Math.random() * 2) | 0); w <= top; w += 2 + ((Math.random() * 2) | 0)) { while (w <= top && (!(w % 5) || w === e.entrega || w === e.dueno)) w++; if (w > top) break; m[w] = n < 2 ? who[n] : one(who); n++; }
    return (s.kx = { e, m, r: (s.kx && s.kx.r) || [] });
  }
  // The two surprises cannot be hit: they are things that walk along the corridor. Everybody else keeps going round them.
  const walkers = { ofReloj: mReloj, ofDueno: mDueno };
  for (const kind in walkers) G.PROPS[kind] = { base: { r: .1 }, make() { return K.model('q_' + kind, walkers[kind]); },
    anim(p, dt) {      // the other phone gets its position fifteen times a second: it is smoothed here for both
      const g = p.g, k = Math.min(1, dt * 11); if (p.ux === undefined) { p.ux = p.x; p.uz = p.z; } p.ux += (p.x - p.ux) * k; p.uz += (p.z - p.uz) * k;
      const a = Math.sin(p.t * (kind === 'ofReloj' ? 13 : 5.5)); g.position.set(p.ux, Math.abs(a) * .05, p.uz); g.rotation.y = p.a; g.legL.rotation.x = a * .75; g.legR.rotation.x = -a * .75; g.armR.rotation.x = a * .4;
      if (kind === 'ofReloj') { g.body.rotation.z = Math.sin(p.t * 38) * .07; g.armL.rotation.x = -2.6 + a * .3; g.armR.rotation.x = -2.6 - a * .3; if (Math.random() < dt * 9) C.particle(p.ux + rnd(-.5, .5), 1.3 + Math.random() * .4, p.uz, rnd(-.6, .6), .8, 0, Math.random() < .5 ? '#ff5a4a' : '#ffd23d', .1, .5, 0); }
      else g.armL.rotation.x = -.5 + Math.sin(p.t * 3) * .25;
    } };
  function stroll(p, dt, v) { p.at += v * dt; const len = G.world.paths[p.lane].len, q = C.roadPt(p.lane, p.at); p.x = q.x; p.z = q.z; p.a = Math.atan2(v < 0 ? -q.dx : q.dx, v < 0 ? -q.dz : q.dz); return p.at >= len - .5 || p.at <= .5; }
  function bell(p, dt) { if (p.t < 9 && (p.c -= dt) <= 0) { p.c = 1.6; C.sfx('ofAlarma'); C.ringFx(p.x, p.z, 1.2, 0xff5a4a, .5); } if (stroll(p, dt, 1.75)) { C.burst(p.x, .8, p.z, '#ff5a4a', 20, 3, .12); talk('reloj', '«¡Riiiing!»', p.x, 1.8, p.z, 0); C.delProp(p); } }
  function owner(p, dt) {
    if (stroll(p, dt, p.v)) { p.v = -p.v; p.at = Math.max(.6, Math.min(G.world.paths[p.lane].len - .6, p.at)); }
    if ((p.c -= dt) <= 0) { p.c = .4; for (const e of G.enemies) if (e.alive && !e.def.boss && d2(e.x, e.z, p.x, p.z) < 2.6) ST.haste(e, 1.35, 1.2); }
    if ((p.q -= dt) <= 0) { p.q = 11; talk('dueno', '«¿Y tú qué haces aquí?»', p.x, 2.3, p.z, 0); }
  }
  const visit = () => G.props.filter(p => walkers[p.kind]);
  function onWave(w) {
    const p = plan(), s = C.S, extra = w > WMAX && w % 5 > 0; let ev = p.e.entrega === w ? 'entrega' : p.e.dueno === w ? 'dueno' : '', who = p.m[w];
    if (extra) { if (Math.random() < .12) ev = one(['entrega', 'dueno']); else if (Math.random() < .35) who = one(['ode', 'oqu']); }      // after the last wave, whatever comes
    if (who) { const last = s.queue.reduce((a, q) => Math.max(a, q.t), 0); s.queue.push({ t: Math.max(4, last * rnd(.3, .65)), type: who, lane: Math.random() < .5 ? 'N' : 'S' }); }
    if (!ev) { if (s.mk.key === 'entrega' || s.mk.key === 'dueno') C.setMarket(G.MARKET.flat); return; }
    C.setMarket(G.MARKET[ev]); C.ui('news', ev); const lane = Math.random() < .5 ? 'N' : 'S', q = C.roadPt(lane, 1), a = Math.atan2(q.dx, q.dz);
    if (ev === 'entrega') { C.addProp('ofReloj', q.x, q.z, { lane, at: 1.5, a, c: 0, tick: bell }); return ['¡Se adelantó la entrega!', '«Siempre sí era para hoy.»']; }
    C.addProp('ofDueno', q.x, q.z, { lane, at: 1, a, v: .8, c: 0, q: 3, tick: owner }); C.sfx('ofDueno'); return ['¡Viene el dueño!', 'Todos corren para que los vean trabajando'];
  }
  function onDone(w) {
    const p = plan(), s = C.S, g = G.map.goal, k = s.mk.key;
    for (const v of visit()) { if (v.kind === 'ofDueno') talk('dueno', '«Los felicito. Sigan así. ¿Quiénes son?»', v.x, 2.3, v.z, 0); C.burst(v.x, .8, v.z, '#ffffff', 16, 2.4, .12); C.delProp(v); }
    if (k !== 'flat') { C.setMarket(G.MARKET.flat); if (k === 'entrega') talk('reloj', '«Entregado. ¿Lo puedes mandar en otro formato?»', g.x + 1.5, 2.4, g.z, 0); }
    const due = p.r.filter(q => q <= w); if (due.length) { p.r = p.r.filter(q => q > w); K.gold(200 * due.length, g.x, g.z); C.sfx('ofDinero'); C.ui('toast', '¡Llegó el reembolso! +' + 200 * due.length + ' de oro. (Solo tardó tres oleadas.)', 'good'); }
  }
  let antT = 2;
  function ants(dt) {      // the little coffees: one coin each, every two seconds
    if ((antT -= dt) > 0) return; antT = 2; const s = C.S, l = G.enemies.filter(e => e.alive && e.type === 'ohm' && e.d > 1), n = Math.min(l.length, Math.floor(s.gold)); if (!n) return;
    let a = l[0]; for (let i = 0; i < n; i++) { l[i].took = (l[i].took || 0) + 1; if (l[i].d > a.d) a = l[i]; } s.gold -= n; C.ui('float', '−' + n + ' de oro', a.x, a.g.H + .5, a.z, 'life');
  }

  /* ---------- the powers of the two ---------- */
  const IC = {
    ppt: '<svg viewBox="0 0 34 34"><rect x="3" y="6" width="24" height="16" rx="2" fill="#fff" stroke="#3b4a6b" stroke-width="1.6"/><path d="M7 9.500l4.500 1.500 3-1 4 4.500 4.500 4" stroke="#e0433a" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M19.500 18.800h3.800v-3.600" stroke="#e0433a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M15 22v5M9 30l6-3 6 3" stroke="#3b4a6b" stroke-width="1.800" stroke-linecap="round" fill="none"/><path d="M25 3h6l-6 6h6" stroke="#ffd23d" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    bono: '<svg viewBox="0 0 34 34"><rect x="4" y="14" width="26" height="15" rx="2" fill="#5dbb7a" stroke="#1f6b3c" stroke-width="1.500"/><circle cx="17" cy="21.500" r="4.600" fill="#d8f5df" stroke="#1f6b3c" stroke-width="1.200"/><path d="M17 18.500v6M15.300 20.300c.400-1.300 3.200-1.300 3.300 0s-3.400 1-3.300 2.400 3 1.300 3.400 0" stroke="#1f6b3c" stroke-width="1.100" stroke-linecap="round" fill="none"/><path d="M8 3v6M5 6h6M26 2v6M23 5h6M17 5v5M14.500 7.500h5" stroke="#ffd23d" stroke-width="2" stroke-linecap="round"/></svg>',
    din: '<svg viewBox="0 0 34 34"><circle cx="17" cy="18" r="11" fill="none" stroke="#ff8fc4" stroke-width="2" stroke-dasharray="3 3"/><g fill="#ffd9b8" stroke="#7a3a52" stroke-width="1.200"><circle cx="17" cy="7" r="3.800"/><circle cx="7.500" cy="24" r="3.800"/><circle cx="26.500" cy="24" r="3.800"/></g><path d="M17 12.500v4M12 21.500l3-1.500M22 21.500l-3-1.500" stroke="#fff" stroke-width="2" stroke-linecap="round"/><circle cx="17" cy="19" r="2.600" fill="#ffd23d" stroke="#e09a1a"/></svg>',
    gua: '<svg viewBox="0 0 34 34"><path d="M17 3l11 4v8c0 8-5 13-11 16C11 28 6 23 6 15V7z" fill="#2b3a67" stroke="#dfe6ff" stroke-width="1.600" stroke-linejoin="round"/><path d="M17 9.500l2 4 4.400.600-3.200 3.100.800 4.400-4-2.100-4 2.100.800-4.400-3.200-3.100 4.400-.600z" fill="#ffd23d"/></svg>',
    salida: '<svg viewBox="0 0 34 34"><circle cx="14" cy="17" r="11" fill="#fff" stroke="#e09a1a" stroke-width="2.400"/><path d="M14 8.500v8.500M14 17v6.500" stroke="#2a2d36" stroke-width="2.400" stroke-linecap="round"/><circle cx="14" cy="17" r="1.700" fill="#e0433a"/><path d="M24 17h8M28.500 12.500 33 17l-4.500 4.500" stroke="#3fae6a" stroke-width="2.800" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>'
  };
  // The guard Yorka hires: he stops whoever comes down the corridor and lays about with his torch until his lunch break.
  function guardTick(p, dt) {
    for (const e of G.enemies) if (e.def.cash && e.alive && !e.grab && d2(e.x, e.z, p.x, p.z) < 1) { e.grab = 1; ST.stun(e, 1.6); talk('guardia', '«¿A dónde tan rápido?»', p.x, 1.9, p.z, 0); C.sfx('ofPito'); }      // the only one who stops those who run past with the money
    if ((p.acc += dt) < .8) return; p.acc = 0;
    const h = G.heroes[p.who], dmg = (10 + 4 * (h ? h.lv : 1)) * (1 + C.S.wave * .05); let n = 0, first = null;
    for (const e of G.enemies.slice()) { if (!e.alive || e.fly || d2(e.x, e.z, p.x, p.z) > 1.5) continue; first = first || e; ST.reveal(e, 2); C.hurt(e, dmg, 'phys', h); if (++n >= 3) break; }
    if (first) { p.st = (p.st + 1) % 1000; p.a = Math.atan2(first.x - p.x, first.z - p.z); p.g.rotation.y = p.a; }
  }
  function guardEnd(p) { C.ui('float', p.hp <= 0 ? '«¡Esto no venía en mi contrato!»' : '«Es mi hora de comida»', p.x, 1.5, p.z, 'combo'); C.burst(p.x, .5, p.z, '#2b3a67', 10, 2, .1); }
  // A power also hurts a little: a share of the health of each one, much less for a boss.
  const pinch = (e, h) => C.hurt(e, e.max * (e.def.boss ? .03 : .13 + .005 * h.lv), 'magic', h);
  const NOPE = ['«NO»', '«Falta un dato.»', '«Le falta el sello.»', '«Venía en otro mes.»']; let nope = 0;
  const HEROES = {
    lucho: { role: 'Finanzas', proj: 'ofFactura', dmg: 15, rate: .7, range: 3.4, shot: 'ofTarjeta', make: o => dress(V.hero(o), 'lucho'),
      onHit(h, e) { if (Math.random() < .14 && !(said.factura > C.S.t - 5 && said.factura <= C.S.t)) { const y = e.y + e.g.H + .3; talk('factura', NOPE[nope++ % 4], e.x, y, e.z, 5); } },
      ab: [{ id: 'ofPpt', name: 'Presentación de 80 diapositivas', cd: 22, aim: 2.3, col: 0x7dc4ff, icon: IC.ppt, desc: 'Elige una zona: todos los enemigos de ahí, caminen o vuelen, se quedan dormidos unos segundos y despiertan lentos. De paso les duele un poquito. Perfecta justo después de que Yorka los junte.',
        use(h, x, z) {
          const r = this.aim, tt = 2.6 + .12 * h.lv + (K.flag('ofDiapo') ? 1.5 : 0);
          K.inR(x, z, r, e => { ST.stun(e, tt); ST.slow(e, .4, tt + 4); pinch(e, h); });
          h.swing = 1; h.tAng = Math.atan2(x - h.x, z - h.z);
          C.ringFx(x, z, r, 0x7dc4ff, .8); C.flashFx(x, .4, z, r * 1.3, 0xdff3ff, .35); C.fxk('ppt', r2(x), r2(z), r, r2(tt)); C.sfx('ofPpt');
        } },
      { id: 'ofBono', name: 'Lluvia de bonos', cd: 34, icon: IC.bono, desc: 'Con bono todos trabajan: las torres cercanas van 50% más rápido por 8 s y sueltan lo que estén haciendo (pláticas, juntas, revisiones), los dos héroes recuperan vida y cada torre motivada deja unas monedas.',
        use(h) {
          const n = K.cheer(h.x, h.z, 4.8, 8), gold = Math.round(Math.min(8, n) * (1.5 + .35 * h.lv)); K.heal(.3); h.buff = 8; if (gold) K.gold(gold, h.x, h.z);
          C.ringFx(h.x, h.z, 4.8, 0x5dbb7a, .8); C.burst(h.x, 1, h.z, '#ffc83d', 20, 3.2, .1); C.fxk('bono', r2(h.x), r2(h.z)); C.sfx('ofBono');
          C.ui('toast', n ? '¡Bono para ' + n + (n === 1 ? ' torre!' : ' torres!') : 'Héroes curados. No había torres cerca.', 'good');
        } }] },
    yorka: { role: 'Recursos Humanos', proj: 'ofNota', dmg: 12, rate: .5, range: 3.9, slow: .35, shot: 'ofNota', make: o => dress(V.yorka(o), 'yorka'),
      ab: [{ id: 'ofDin', name: 'Dinámica de integración', cd: 21, aim: 2.4, col: 0xff8fc4, icon: IC.din, desc: '«A ver, todos en círculo.» Elige una zona del pasillo: los que ya se habían adelantado regresan al círculo, y todos quedan lentos, apretados, un poco lastimados y recibiendo más daño. A los jefes y a lo que vuela solo los frena.',
        use(h, x, z) {
          const r = this.aim, tt = 4 + .15 * h.lv, at = C.roadAt(x, z, r + .6);
          K.inR(x, z, r, e => {
            if (!e.fly && !e.def.boss && at[e.lane] !== undefined && e.d > at[e.lane] && e.d - at[e.lane] <= r + .8) { e.d = at[e.lane] + rnd(0, .35) * (e.def.big ? 2 : 1); e.seg = 0; C.place(e, 0); e.hit = .2; }
            ST.slow(e, .5, tt); ST.vuln(e, .3, tt); pinch(e, h);
          });
          h.swing = 1; h.tAng = Math.atan2(x - h.x, z - h.z);
          C.ringFx(x, z, r, 0xff8fc4, .8); C.flashFx(x, .4, z, r * 1.3, 0xffc4e0, .35); C.fxk('din', r2(x), r2(z), r); C.sfx('ofDin');
        } },
      { id: 'ofGua', name: 'Contratar guardia', cd: 30, icon: IC.gua, desc: 'Contrata al guardia de la entrada: se planta en el pasillo más cercano, detiene a los enemigos, les pega con su linterna y descubre a los que se esconden. Se va a los 10 s («es mi hora de comida»). Los que saltan o embisten no lo respetan, pero a los que van corriendo con tu dinero sí los agarra.',
        use(h) {
          const at = C.roadAt(h.x, h.z, 2.6); let lane = null, bd = 99;
          for (const k in at) { const p = C.roadPt(k, at[k]), d = Math.hypot(p.x - h.x, p.z - h.z); if (d < bd && at[k] > 1.5 && at[k] < G.world.paths[k].len - 1.5) { bd = d; lane = k; } }
          if (!lane) { C.ui('toast', 'Acércate al pasillo para poner al guardia.', 'bad'); C.sfx('error'); return false; }
          const p = C.roadPt(lane, at[lane]), firm = K.flag('ofPlanta'), hp = Math.round((230 + 70 * h.lv) * (1 + C.S.wave * .07) * (firm ? 2 : 1));
          C.addProp('ofGuardia', p.x, p.z, { hp, max: hp, a: Math.atan2(-p.dx, -p.dz), life: firm ? 16 : 10, pd: C.roadAt(p.x, p.z, 1.2), who: h.idx, acc: 0, tick: guardTick, onGone: guardEnd });
          K.inR(p.x, p.z, 1.6, e => ST.stun(e, .8), true);
          h.swing = 1; C.ringFx(p.x, p.z, 1.4, 0x7d9bff, .4); C.burst(p.x, .3, p.z, '#dfe6ff', 14, 2.4, .12); C.sfx('ofPito');
        } }] }
  };
  const DUO = { name: '¡Hora de salida!', icon: IC.salida, col: '#ffc83d', kills: 140, shout: '¡Son las 6! ¡Vámonos!',
    desc: 'Cuando Lucho y Yorka están juntos y el reloj está lleno: suena la hora de salida en TODO el piso. Cada enemigo se queda pasmado y recibe un buen golpe; los que ya andaban por terminar se van a su casa. Las torres se aceleran y los dos se curan por completo.',
    use(hs) {
      const s = C.S, dmg = 40 + 14 * s.wave, a = hs[0], b = hs[1] || hs[0], mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2; let i = 0, gone = 0;
      for (const e of G.enemies.slice()) if (e.alive) {
        const h = hs[i++ % hs.length]; ST.stun(e, 3.2); C.hurt(e, e.def.boss ? dmg * 2.5 : dmg, 'pierce', h);
        if (e.alive && !e.def.boss && !e.def.big && e.hp < e.max * .35) { C.hurt(e, e.hp + 1, 'dot', h); gone++; }      // nearly done: off home
      }
      K.cheer(mx, mz, 99, 7); K.heal(1); for (const p of G.props) if (p.kind === 'ofGuardia' && p.max) p.hp = p.max;
      for (const [r, t] of [[4, .5], [9, .8], [16, 1.1]]) C.ringFx(mx, mz, r, 0xffc83d, t); C.flashFx(mx, 1, mz, 5, 0xfff0c0, .5); C.fxk('salida', r2(mx), r2(mz)); C.sfx('ofSalida');
      if (gone) C.ui('toast', gone === 1 ? 'Un pendiente se fue a su casa: ya eran las 6.' : gone + ' pendientes se fueron a su casa: ya eran las 6.', 'good');
    } };

  /* ---------- gifts ---------- */
  const cash = n => (c, h) => K.gold(n, h ? h.x : undefined, h ? h.z : undefined);
  const GIFTS = [
    { id: 'monitor', name: 'Doble monitor', desc: 'Todas las torres hacen 12% más daño.', ico: 'dmg', mod: { dmg: .12 }, max: 3 },
    { id: 'internet', name: 'Internet que sí jala', desc: 'Todas las torres trabajan 10% más rápido.', ico: 'rate', mod: { rate: .1 }, max: 3 },
    { id: 'ventana', name: 'Lugar junto a la ventana', desc: 'Todas las torres alcanzan 10% más lejos.', ico: 'range', mod: { range: .1 }, max: 2 },
    { id: 'vales', name: 'Vales de despensa', desc: 'Cada enemigo deja 15% más oro.', ico: 'gold', mod: { bounty: .15 }, max: 2 },
    { id: 'cajachica', name: 'Caja chica', desc: 'Construir y mejorar cuesta 8% menos. (No pidas el comprobante.)', ico: 'gold', mod: { cost: -.08 }, max: 2 },
    { id: 'silla', name: 'Silla ergonómica', desc: 'Lucho y Yorka hacen 25% más daño con sus ataques.', ico: 'hero', mod: { hero: .25 }, max: 2 },
    { id: 'agenda', name: 'Agenda despejada', desc: 'Los poderes de los héroes se recargan 15% más rápido.', ico: 'time', mod: { cd: -.15 }, max: 2 },
    { id: 'cera', name: 'Cera extra', desc: 'Los charcos del Garrafón duran 40% más.', ico: 't:ofGar', mod: { 'pool.ofGar': .4 }, max: 2 },
    { id: 'fondo', name: 'Fondo de inversión', desc: 'Las inversiones dan 30% más oro.', ico: 't:ofAho', mod: { 'income.ofAho': .3 }, max: 2 },
    { id: 'yacasi', name: 'Ya casi son las 6', desc: '«¡Hora de salida!» se carga 30% más rápido.', ico: 'duo', mod: { duo: .3 }, max: 2 },
    { id: 'pizza', name: 'Día de pizza', desc: 'Recuperan 3 vidas ahora mismo.', ico: 'life', max: 4, now() { C.S.lives += 3; } },
    { id: 'reembolso', name: 'Reembolso autorizado', desc: 'Ya lo autorizaron… para el otro trimestre: 200 de oro que llegan dentro de tres oleadas.', ico: 'gold', max: 9, need: c => !!c.S.endless || !c.S.maxW || c.S.wave + 3 < c.S.maxW, now() { plan().r.push(C.S.wave + 3); } },
    { id: 'factura', name: 'Factura con todos sus datos', desc: 'Las facturas de Lucho hacen 35% más daño. Nadie sabe cómo la consiguió.', ico: 'hero', mod: { 'hero.lucho': .35 }, max: 2, need: () => G.heroes.some(h => h.key === 'lucho') },
    { id: 'titanio', name: 'Grapas de titanio', desc: 'Las Engrapadoras hacen 40% más daño.', ico: 't:ofEng', mod: { 'dmg.ofEng': .4 }, rare: 1 },
    { id: 'turbo', name: 'Cuchillas nuevas', desc: 'Las Trituradoras hacen 50% más daño.', ico: 't:ofTri', mod: { 'dmg.ofTri': .5 }, rare: 1 },
    { id: 'mesa', name: 'Mesa de ayuda 24/7', desc: 'Soporte técnico reinicia 50% más seguido.', ico: 't:ofSis', mod: { 'rate.ofSis': .5 }, rare: 1 },
    { id: 'grano', name: 'Café de especialidad', desc: 'El café de las Cafeteras llega 30% más lejos.', ico: 't:ofCaf', mod: { 'range.ofCaf': .3 }, rare: 1 },
    { id: 'aumento', name: 'Aumento de sueldo', desc: 'Todas las torres: 20% más daño y 10% más rápidas.', ico: 'star', mod: { dmg: .2, rate: .1 }, rare: 1 },
    { id: 'aguinaldo', name: 'Aguinaldo doble', desc: '250 de oro ahora mismo y las inversiones dan 40% más.', ico: 'gold', mod: { 'income.ofAho': .4 }, rare: 1, now: cash(250) },
    { id: 'puente', name: 'Puente largo', desc: '8 vidas ahora mismo y los héroes hacen 30% más daño.', ico: 'life', mod: { hero: .3 }, rare: 1, now() { C.S.lives += 8; } },
    { id: 'reloj', name: 'Reloj adelantado', desc: '«¡Hora de salida!» se carga 60% más rápido.', ico: 'duo', mod: { duo: .6 }, rare: 1 },
    { id: 'planta', name: 'Contrato de planta', desc: 'El guardia de Yorka se queda 6 segundos más y aguanta el doble.', ico: 'hero', flag: 'ofPlanta', rare: 1 },
    { id: 'plantilla', name: 'Plantilla corporativa', desc: 'La presentación de Lucho duerme a los enemigos 1.5 segundos más.', ico: 'hero', flag: 'ofDiapo', rare: 1 }
  ];

  /* ---------- effects both phones draw ---------- */
  let slideProto = null;
  const slide = () => {      // the screen that comes down for the presentation of Lucho: the chart dives and the title says «VAMOS BIEN»
    if (!slideProto) { const b = [[0, 0, 0, 5, .5, 5, DRK], [0, .5, 0, .8, 9, .8, GRYD], [0, 9.5, 0, 17, 11, .7, BLK], [0, 10, .36, 16, 10, .1, WHT], [0, 17.9, .42, 16, 2.1, .1, BILLD]]; wr(b, 'VAMOS BIEN', 0, 19.6, .5, .3, WHT);
    b.push([-6.9, 10.8, .44, .2, 6.6, .1, GRYD], [0, 10.8, .44, 14, .2, .1, GRYD]); const P = [16.6, 16.2, 16.8, 15.2, 15.6, 13.8, 12.6, 11.4]; P.forEach((y, i) => { const x = -6 + i * 1.65; b.push([x, y, .5, .7, .7, .14, RED]); if (i) { const y0 = P[i - 1]; for (let k = 1; k < 5; k++) b.push([x - 1.65 + k * .33, y0 + (y - y0) * k / 5 + .15, .48, .4, .4, .1, RED]); } }); b.push([6.2, 10.9, .5, 1.4, .5, .14, RED], [6.6, 11.3, .5, .5, 1, .14, RED]); wr(b, '1/80', 5.6, 11.9, .5, .15, '#9aa0aa'); slideProto = V.mesh(b, .085); }
    return slideProto.clone();
  };
  const fxObj = (g, life, f) => { C.scene.add(g); G.fx.push({ m: g, life, max: life, f, shared: true }); };      // an effect made of a whole model (its geometry is shared and stays)
  const PAPER = ['#ffffff', '#fff3a8', '#ffd0e4', '#dff3ff'];
  const FX = {
    ppt(x, z, r, tt) {
      const g = slide(); g.position.set(x, 0, z - r * .55); g.scale.setScalar(.01);
      fxObj(g, tt, (o, k) => { o.scale.setScalar(Math.max(.01, Math.min(1, k * 9, (1 - k) * 9)));
        if (Math.random() < .3) { const a = Math.random() * 6.283, q = Math.sqrt(Math.random()) * r; C.particle(x + Math.cos(a) * q, 1 + Math.random() * .4, z + Math.sin(a) * q, .25, .7, 0, Math.random() < .5 ? '#dff3ff' : '#ffffff', .1, 1, -.2); } });
    },
    bono(x, z) { timer(1.1, () => { for (let i = 0; i < 3; i++) { const a = Math.random() * 6.283, q = Math.sqrt(Math.random()) * 4.8; C.particle(x + Math.cos(a) * q, 3.6 + Math.random(), z + Math.sin(a) * q, rnd(-.3, .3), -2.6, rnd(-.3, .3), Math.random() < .6 ? '#5dbb7a' : '#ffc83d', .13, 1.1, 3); } }); },
    // everybody on their feet: those who were caught by the break dance where they stand until it is over
    pausa(x, z, r, tt) {
      const L = G.enemies.filter(e => e.alive !== false && !e.fly && !e.def.boss && d2(e.x, e.z, x, z) <= (r + .3) * (r + .3));
      fxObj(new T.Object3D(), tt, (o, k) => {
        const n = k * tt;
        for (const e of L) { const g = e.g; if (e.alive === false || !g.parent) continue; const b = n * 9 + e.id; g.rotation.y += Math.sin(b * .5) * .5; g.position.y = e.y + Math.abs(Math.sin(b)) * .1; if (g.armL) { g.armL.rotation.x = -1.6 + Math.sin(b) * 1.3; g.armR.rotation.x = -1.6 - Math.sin(b) * 1.3; } }
        if (Math.random() < .35 && L.length) { const e = L[(Math.random() * L.length) | 0]; if (e.alive !== false) C.particle(e.x + rnd(-.3, .3), e.y + e.g.H + .1, e.z, 0, .9, 0, ['#ff8fc4', '#ffd23d', '#7ad0ff'][(Math.random() * 3) | 0], .11, .7, -.2); }
      });
    },
    calor(x, z) { timer(6, () => { if (Math.random() < .5) { const a = Math.random() * 6.283, q = Math.sqrt(Math.random()) * 5; C.particle(x + Math.cos(a) * q, .3, z + Math.sin(a) * q, 0, 1.3, 0, Math.random() < .5 ? '#ff8a2a' : '#ffc27a', .11, .9, -.3); } }); },
    din(x, z, r) { timer(.9, k => { for (let i = 0; i < 3; i++) { const a = k * 7 + i * 2.094, q = r * (1 - k * .8); C.particle(x + Math.cos(a) * q, .35, z + Math.sin(a) * q, 0, 1.1, 0, i === 1 ? '#ffd23d' : '#ff8fc4', .12, .6, 0); } }); },
    salida(x, z) {
      const u = .17, str = '6:00', w = str.length * 4 - 1;      // «6:00» written in the air, and every sheet of paper on the floor goes flying
      for (let ch = 0; ch < str.length; ch++) { const rows = GLY[str[ch]].split('|'); for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) if (rows[j][i] === '#') C.particle(x + (ch * 4 + i - (w - 1) / 2) * u, 3.4 - j * u, z, 0, .2, 0, '#ffc83d', .17, 1.8, 0); }
      timer(1.8, () => { for (let i = 0; i < 4; i++) C.particle(rnd(0, G.W), .2, rnd(0, G.H), rnd(-1.5, 1.5), rnd(3, 6), rnd(-1.5, 1.5), PAPER[(Math.random() * 4) | 0], .13, 1.1, 6); for (const e of G.enemies) if (e.alive !== false && Math.random() < .1) C.particle(e.x, e.y + e.g.H, e.z, 0, 1.4, 0, '#ffc83d', .11, .6, 0); });
    },
    caida(x, z) { C.particleBurst(x, .8, z, '#2456d6', 22, 3.2, .14); C.particleBurst(x, .5, z, '#9fc0ff', 12, 2.2, .1); timer(.5, () => C.particle(x + rnd(-1.8, 1.8), .2, z + rnd(-1.8, 1.8), 0, 2.2, 0, '#7dc4ff', .1, .4, 0)); },
    junta(x, z) { timer(.8, () => { for (let i = 0; i < 2; i++) { const a = Math.random() * 6.283, q = 1 + Math.random() * 3; C.particle(x + Math.cos(a) * q, .4, z + Math.sin(a) * q, 0, 1.8, 0, '#ffffff', .14, .8, -.4); } }); },
    lane(ax, az, bx, bz) { for (const [x, z] of [[ax, az], [bx, bz]]) { C.particleBurst(x, .8, z, '#c9ccd4', 24, 3, .16); C.particleBurst(x, .4, z, '#1f2a52', 12, 2.2, .12); } timer(.35, k => { const x = ax + (bx - ax) * k, z = az + (bz - az) * k; C.particle(x, 1.2 + Math.sin(k * 3.14) * 2.5, z, 0, .3, 0, '#ffc83d', .14, .5, 0); }); }
  };

  /* ---------- the map: floor 14, a Friday, 5:59 pm ---------- */
  const FONT = '"Baloo 2", "Arial Rounded MT Bold", "Trebuchet MS", sans-serif';
  const SIGNS = [   // the signs that stand on the floor: title, small print, x, z, width
    ['SALA DE JUNTAS', 'Capacidad: 8 personas y 1 que no debió venir', 2.5, 7.5, 2.9],
    ['SOPORTE TÉCNICO', 'Su ticket es el #4,582', 30.6, 3.45, 2.2],
    ['SALIDA', 'Tan cerca y tan lejos', 38.4, 4.5, 2],
    ['CABINA TELEFÓNICA', 'Para llamadas de 5 minutos (lleva 2 horas ocupada)', 40.1, 11.6, 3.1],
    ['PAPELERÍA', 'Un lápiz por persona, por trimestre', 40.1, 17.6, 2.6],
    ['DIRECCIÓN GENERAL', 'No molestar (salvo que traigas buenas noticias)', 7.7, 24.6, 2.8],
    ['MICROONDAS', 'Fila: 14 personas. Pescado: prohibido', 37.6, 22.4, 2.3],
    ['REFRI', 'Si no es tuyo, no es tuyo. Atte.: la dueña del yogurt', 40.35, 22.4, 2.8],
    ['TANDA (PASANAKU)', 'Esta semana le toca a… quien la organiza', 38.8, 25.45, 2.7],
    ['LLEVAMOS 0 DÍAS', 'sin una junta de última hora', 3, 13.45, 2.3],
    ['ARCHIVO MUERTO', 'Aquí descansan los pendientes de 2017', 6.5, 16.45, 2.7],
    ['VENTANILLA ÚNICA', 'Todos los pendientes, en una sola fila', 34.6, 11.45, 2.6],
    ['ZONA DE INNOVACIÓN', 'Pufs, plumones y cero ideas nuevas', 35, 18.45, 2.8],
    ['CUMPLEAÑEROS DEL MES', 'Hay pastel a las 5:55. Es obligatorio cantar', 20.5, 6.45, 2.6],
    ['REEMBOLSOS', 'De 5 a 500 días hábiles', 20.5, 21.45, 2.4],
    ['NO HAY PRESUPUESTO', 'Pero sí hay junta para hablar del presupuesto', 8.4, 20.45, 2.9],
    ['SE BUSCA UN PESO', 'La caja no cuadra desde marzo. Recompensa: un peso', 40, 19.45, 2.9],
    ['CAFÉ GRATIS', 'Se descuenta del aguinaldo', 35.4, 24.45, 2]
  ];
  const DEF = K.addMap('oficina', {
    name: 'Hora de salida', tag: 'Vida godín', stars: 3, isNew: 1, size: [42, 26],
    desc: 'Viernes, 5:35 de la tarde, piso 14. Los pendientes de última hora salen de la sala de juntas y de la Dirección, y todos quieren caer en los escritorios de Lucho (Finanzas) y Yorka (Recursos Humanos) antes de las 6. Son 25 oleadas, ocho torres nuevas, gastos hormiga, gente que te debe dinero… y un Director que no se levanta de su sillón.',
    sky: ['#4a3a8a', '#ffa06e'], sun: [0xffc9a0, 2.5], hemi: [0xffe4d0, 0x9a80a0, 1.5], cloud: 0xffc9b8, seed: 1459, land: { pow: 10, noise: 0, flat: 1 },
    goal: { x: 21, z: 13 }, goalH: 2.4, startH: 2.2, homes: { N: [26.5, 10.5], S: [26.5, 15.5] }, flyTo: { N: [23.1, 12.4], S: [23.1, 13.6] },
    halfNames: ['ala norte', 'ala sur'], laneNames: { N: 'la sala de juntas', S: 'la Dirección' }, laneShort: { N: 'Juntas', S: 'Dirección' },
    force: [[0, 0, 41, 25]], fit: [[0, 2.5, 0], [42, 2.5, 0]],
    // Lucho asked for ONE way in: both corridors go round the desks, meet far in the east and come back together along the main
    // corridor, two cells wide and fourteen long, to the only entrance.
    paths: {
      N: [[4.4, 3.5], [13.5, 3.5], [13.5, 8.5], [26.5, 8.5], [26.5, 4.5], [33.5, 4.5], [33.5, 8.5], [37.5, 8.5], [37.5, 12.5], [23.1, 12.5]],
      S: [[4.4, 22.5], [13.5, 22.5], [13.5, 17.5], [26.5, 17.5], [26.5, 21.5], [33.5, 21.5], [33.5, 19.5], [37.5, 19.5], [37.5, 13.5], [23.1, 13.5]]
    },
    music: MUS[0],
    txt: { end: ['¡Son las 6:00! ¡Buen fin de semana!', 'Hoy hay horas extra'], goal: 'los escritorios de Lucho y Yorka',
      tip: 'Toca a un enemigo para marcarlo: todas las torres lo atacan primero. Y pon el Garrafón pegado al pasillo: ahí planta su letrero de «piso mojado».',
      how: 'Mapa especial: viernes, de 5:35 a 6:00, en <b>25 oleadas</b>. Aquí nada es como en los demás. La <b>Engrapadora</b> le da a todo; el <b>Garrafón</b> moja el pasillo y los frena; la <b>Cafetera</b> no dispara: acelera a las torres vecinas; la <b>Trituradora</b> remata a los que ya casi caen; <b>Soporte técnico</b> los «reinicia» y los manda de regreso; <b>Reclutamiento</b> manda becarios a detenerlos; la <b>Pausa activa</b> los pone a hacer ejercicio; y la <b>Inversión segurísima</b> da oro… cuando el mercado quiere. A los <b>gastos hormiga</b> túmbalos pronto: se van llevando tu oro mientras caminan. <b>El que te debe</b> y <b>la quincena</b> pasan corriendo más rápido que nadie: si los alcanzan, pagan todo junto. Y en alguna oleada puede adelantarse la entrega o aparecer el dueño. Cada torre llega a nivel 3 y después eliges una de dos especialidades. Cada pocas oleadas escogen un regalo entre tres. Toca a un enemigo para marcarlo. Y cuando el reloj redondo se llene, júntense y tóquenlo: ¡Hora de salida! Jefes: el Lunes, el Cliente, la Auditoría Externa, el Recorte de Presupuesto… y el Director General.' },
    tune: { hp: 1.45, fly: .9, late: [10, .17], coop: 1.5 },
    col: {
      path: ['#2f8f8a', '#2b8782'], bed: '#2f8f8a', dirt: ['#d3d6dd', '#cdd0d8'], dirtRock: '#cdd0d8', stone: ['#4b5069', '#474c64', '#40455c'], plaza: '#e3d5bc',
      rock: () => '#cdd0d8',
      grass(x, z, i, a) {
        const k = G.mapKit, v = ((k.noise(x * .6 + 5, z * .6 + 2) - .5) * 8) | 0;
        switch (k.mark[i]) {
          case 1: return a ? '#7a68b8' : '#7361b0';      // the meeting room: purple carpet
          case 2: return a ? '#474c5e' : '#414656';      // the server room: raised dark floor
          case 3: return a ? '#f4f1e6' : '#bfe0d2';      // the lunch room: tiles
          case 4: return a ? '#7a5636' : '#6e4c2e';      // the Director's office: parquet
          case 5: return a ? '#f1f2f4' : '#e3e6eb';      // reception: marble
          case 6: return a ? '#a7a8ad' : '#9d9ea4';      // the dead files: bare concrete
          case 7: return a ? '#bfd0b6' : '#b7c9ae';      // the cubicles
          case 8: return a ? '#ead9c6' : '#e2d0bc';      // phone booths and stationery
          case 9: return a ? '#ffd66b' : '#ffcd52';      // the innovation zone: a loud carpet
        }
        return `rgb(${(a ? 227 : 221) + v},${(a ? 215 : 209) + v},${(a ? 195 : 189) + v})`;
      }
    },
    build() {
      const k = G.mapKit, { K: KK, I, kind, block, solid, mark, inb, hash, eachPathCell, OFF } = k, S = k.S, GL = k.GL, GLS = k.GLS, W = k.W, H = k.H;
      let ox = 0, mir = 0;   // a room can be drawn shifted in x, or mirrored (x → W − x), without rewriting its numbers
      const box = (x0, y0, z0, x1, y1, z1, col, L = S) => { if (mir) { const t = W - x1; x1 = W - x0; x0 = t; } L.push([(x0 + x1) / 2 + ox, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, col]); };
      const put = (b, x, z, rot = 0, s = .1, y = 0, L = S) => V.put(L, b, (mir ? W - x : x) + ox, y, z, s, mir ? (4 - rot) % 4 : rot);
      // a room: its floor (m) and nothing can be built or walked there, except along the corridor
      const close = (x0, z0, x1, z1, m) => { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (inb(x, z)) { const i = I(x, z); if (m) mark[i] = m; if (kind[i] !== KK.PATH) { block[i] = 1; solid[i] = 1; } } };
      const stop = (x0, z0, x1 = x0, z1 = z0) => { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (inb(x, z) && kind[I(x, z)] !== KK.PATH) { block[I(x, z)] = block[I(x, z)] || 1; solid[I(x, z)] = 1; } };
      const FR = '#2a2d36', GLA = '#cfe8ff', WALL = '#efe6d6', WALL2 = '#e0d5c0';
      // a wall of glass in a black frame, with a frosted stripe at eye level, along x or along z; gap: [from, to] is a doorway
      const glass = (x0, z0, x1, z1, gap, h = 1.7) => {
        const ax = z0 === z1, a0 = ax ? x0 : z0, a1 = ax ? x1 : z1, c = ax ? z0 : x0;
        const bar = (a, b, y0, y1, t, col, L) => ax ? box(a, y0, c - t, b, y1, c + t, col, L) : box(c - t, y0, a, c + t, y1, b, col, L);
        const seg = (a, b) => { if (b - a < .05) return; bar(a, b, 0, .09, .05, FR); bar(a, b, .09, h, .02, GLA, GLS); bar(a, b, h, h + .09, .05, FR); bar(a, b, .86, .98, .026, '#ffffff'); const n = Math.max(1, Math.round((b - a) / 1.3)); for (let i = 0; i <= n; i++) { const p = a + (b - a) * i / n; bar(p - .04, p + .04, 0, h + .09, .05, FR); } };
        if (gap) { seg(a0, gap[0]); seg(gap[1], a1); } else seg(a0, a1);
      };
      // furniture, in tenths of a cell, the front to +z
      const desk = (top = WD, leg = GRYD) => [[0, 3.5, 0, 14, .5, 7, top], [-6.4, 0, 0, .6, 3.5, 6.2, leg], [6.4, 0, 0, .6, 3.5, 6.2, leg], [4, .9, .2, 3.6, 2.6, 5.6, GRYL], [4, 2.5, 3.02, 2.4, .25, .1, GRYD], [4, 1.5, 3.02, 2.4, .25, .1, GRYD]];
      const scr = (w = 6.6) => [[0, 4, -2, 2.4, .25, 1.6, DRK], [0, 4.2, -2, .6, 1.3, .5, DRK], [0, 5.2, -2, w, 4, .5, BLK]];
      const plant = () => [[0, 0, 0, 2.8, 2.6, 2.8, '#c96a4a'], [0, 2.6, 0, 3.1, .4, 3.1, '#b55a3c'], [0, 3, 0, 2.2, .2, 2.2, '#5a3d22'], [-.6, 3.2, .3, .6, 5, 1, '#3a9a4a'], [.6, 3.2, -.3, .6, 6.4, 1, '#2f8540'], [0, 3.2, .7, 1, 4, .6, '#4fb85a'], [.2, 3.2, -.8, 1, 5.4, .6, '#3a9a4a'], [-.9, 3.2, -.4, .6, 3.6, .8, '#4fb85a']];
      const stool = col => [[0, 0, 0, 1.8, .3, 1.8, GRYD], [0, .3, 0, .5, 2.6, .5, GRYD], [0, 2.9, 0, 2.4, .6, 2.4, col]];
      const cbox = (x, y, z, w = .4, h = .3, d = .4, c = '#c9a06a') => { box(x, y, z, x + w, y + h, z + d, c); box(x - .01, y + h - .05, z - .01, x + w + .01, y + h, z + d + .01, '#b38a55'); box(x + w * .25, y + h * .3, z + d, x + w * .75, y + h * .65, z + d + .01, PAP); };

      // What flies does not go straight to the desks: it crosses the open floor and comes in over the last stretch of its corridor, so the towers there get a fair shot at it.
      const fly = pts => { const p = pts.map(a => ({ x: a[0], z: a[1] })), cum = [0]; for (let i = 1; i < p.length; i++) cum.push(cum[i - 1] + Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z)); return { pts: p, cum, len: cum[cum.length - 1] }; };
      const FLY = [[4.4, 3.5], [13.5, 7.6], [26, 8.6], [32.6, 9.2], [34.6, 10], [35.3, 11.2], [34.6, 12.2], [32.6, 12.4], [23.1, 12.4]];
      G.world.paths.FN = fly(FLY); G.world.paths.FS = fly(FLY.map(([x, z]) => [x, H - z]));
      // ---- this is floor 14: the rest of the tower goes down from here, and the city shows through the windows ----
      box(0, -14, 0, W, -3, H, '#40455c');
      for (let f = 0; f < 5; f++) {
        const y = -2.62 - f * 2.3; if (f) box(-.04, y + 1.6, -.04, W + .04, y + 1.74, H + .04, '#5a6080');
        for (let i = 0; i < 28; i++) { const x = 1.56 + i * 1.44, lit = hash(i * 3 + f, 7 + f * 5) > .45; box(x - .5, y, H, x + .5, y + 1.25, H + .03, lit ? (hash(i, f + 30) > .5 ? '#ffe9a8' : '#ffd27a') : '#2c3048', lit ? GL : S); }
        for (let i = 0; i < 17; i++) { const z = 1.48 + i * 1.44, lit = hash(i * 5 + f, 13 + f * 3) > .45; box(-.03, y, z - .5, 0, y + 1.25, z + .5, lit ? '#ffe9a8' : '#2c3048', lit ? GL : S); }
      }
      for (let i = 0; i < 16; i++) {
        const x = -4 + i * 3.2 + hash(i, 3) * 1.2, w = 1.8 + hash(i, 5) * 1.6, top = .3 + hash(i, 9) * 2.5, z = -3 - hash(i, 11) * 5; box(x, -14, z - 1.6, x + w, top, z, hash(i, 2) > .5 ? '#3a3470' : '#463e82');
        for (let j = 0; j < 8; j++) for (let q = 0; q < 3; q++) if (hash(i * 7 + j, q + 40) > .5) { const wx = x + .25 + q * (w - .5) / 3; box(wx, top - .5 - j * .55, z, wx + .24, top - .22 - j * .55, z + .02, '#ffd98a', GL); }
      }

      // ---- the outer walls: windows to the north, a wall to the east, and the other two cut away so we can look in ----
      const nwall = (x0, x1, col = WALL, h = 2.4) => { box(x0, 0, 0, x1, h, .16, col); box(x0, 0, .16, x1, .14, .19, WALL2); };
      const nwin = (x0, x1) => { box(x0, 0, 0, x1, .5, .2, WALL); box(x0, .5, .06, x1, 2.2, .1, GLA, GLS); box(x0, 2.2, 0, x1, 2.4, .2, FR); box(x0, .5, .02, x1, .56, .18, FR); box(x0, 1.36, .04, x1, 1.42, .14, FR); const n = Math.round((x1 - x0) / 2); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n; box(x - .05, .5, .02, x + .05, 2.2, .18, FR); } };
      nwall(0, 5, '#5d4f96'); nwin(5, 11); nwall(11, 14); nwin(14, 27); nwall(27, 33, '#3a3f52'); nwall(33, 35); nwall(35, W);
      const ewall = (z0, z1) => { box(W - .16, 0, z0, W, 2.4, z1, WALL); box(W - .19, 0, z0, W - .16, .14, z1, WALL2); };
      const ewin = (z0, z1) => { box(W - .2, 0, z0, W, .5, z1, WALL); box(W - .1, .5, z0, W - .06, 2.2, z1, GLA, GLS); box(W - .2, 2.2, z0, W, 2.4, z1, FR); for (const z of [z0, z1]) box(W - .18, .5, z - .05, W - .02, 2.2, z + .05, FR); };
      ewall(0, 5.3); ewin(5.3, 6.7); ewall(6.7, 12.1); ewin(12.1, 12.9); ewall(12.9, 17.9); ewin(17.9, 18.8); ewall(18.8, H);
      box(0, 0, 0, .1, .2, H, '#3a3f52'); box(0, 0, H - .1, W, .2, H, '#3a3f52');
      // the corridors: a teal runner with a dashed line down the middle
      eachPathCell((x, z, sx, sz, end) => { if (!end) S.push([x + .5 + sx * .5, -.06, z + .5 + sz * .5, sx ? .34 : .08, .012, sz ? .34 : .08, '#8fd8cf']); });

      // ---- the island of the two desks: both corridors come in from the east, side by side, and end at the in-tray ----
      for (const [a, b, c, d] of [[18.15, 10.15, 23, 15.85], [23, 10.15, 23.85, 12], [23, 14, 23.85, 15.85]]) box(a, 0, b, c, .025, d, '#e07a5f');
      for (const [a, b, c, d] of [[18.15, 10.15, 23.85, 10.3], [18.15, 15.7, 23.85, 15.85], [18.15, 10.15, 18.3, 15.85], [23.7, 10.15, 23.85, 12], [23.7, 14, 23.85, 15.85], [23, 11.88, 23.85, 12], [23, 14, 23.85, 14.12]]) box(a, .025, b, c, .035, d, '#f6e7c8');
      ox = -.5;
      box(19.1, 0, 12.55, 22.9, 1.1, 12.69, '#f1e3c8'); box(19.05, 1.1, 12.52, 22.95, 1.17, 12.72, WD);
      box(19.25, .5, 12.69, 20.75, 1.03, 12.71, '#ffd9ea'); box(21.25, .5, 12.69, 22.75, 1.03, 12.71, '#cfe0f5');
      for (const [x, y, c] of [[19.35, .56, YEL], [19.38, .78, '#9fe3a8'], [20.52, .58, PNK], [21.33, .6, YEL], [22.52, .56, '#ffb37a'], [22.5, .78, '#9fe3a8']]) box(x, y, 12.71, x + .15, y + .15, 12.722, c);
      put(desk(), 20, 13.15); put(desk(), 22, 13.15); put(scr(), 20, 13.15); put(scr(), 22, 13.15);
      box(21.7, .55, 12.975, 22.3, .89, 12.985, '#0e1f33', GL); [[21.76, .6], [21.86, .66], [21.96, .63], [22.06, .72], [22.16, .7], [22.24, .81]].forEach(([x, y]) => box(x - .04, y, 12.985, x + .05, y + .05, 12.992, '#5dff8a', GL));
      box(19.7, .55, 12.975, 20.3, .89, 12.985, '#33122a', GL); box(19.93, .78, 12.985, 20.07, .85, 12.992, '#ff8fc4', GL); for (const x of [19.78, 19.95, 20.12]) { box(x, .6, 12.985, x + .1, .66, 12.992, '#ffc4e0', GL); box(x + .04, .66, 12.985, x + .06, .72, 12.992, '#ffc4e0', GL); } box(19.82, .72, 12.985, 20.18, .735, 12.992, '#ffc4e0', GL); box(19.99, .735, 12.985, 20.01, .78, 12.992, '#ffc4e0', GL);
      box(21.75, .4, 13.22, 22.25, .425, 13.38, DRK); box(22.4, .4, 13.24, 22.48, .43, 13.36, DRK); box(21.4, .4, 13.05, 21.52, .54, 13.17, WHT); box(21.42, .54, 13.07, 21.5, .55, 13.15, COF); for (let i = 0; i < 4; i++) box(22.55, .4 + i * .025, 13.02, 22.67, .42 + i * .025, 13.14, i & 1 ? GOD : GO);
      box(19.75, .4, 13.22, 20.25, .425, 13.38, '#f4f4ee'); box(20.4, .4, 13.24, 20.48, .43, 13.36, PNK); box(19.38, .4, 13.02, 19.54, .5, 13.18, '#c96a4a'); box(19.41, .5, 13.05, 19.51, .66, 13.15, '#3fae4a'); box(20.5, .4, 13, 20.66, .46, 13.16, PNK); box(19.62, .4, 12.86, 19.64, .58, 13, WDD); box(19.58, .44, 12.88, 19.68, .58, 12.9, '#ffd9b8');
      put(OFF.chair('#3b82f6'), 22, 13.98); put(OFF.chair('#ff5fa2'), 20, 13.98);
      box(20.15, 1.17, 12.5, 21.85, 1.83, 12.72, DRK); box(20.1, 1.17, 12.48, 21.9, 1.21, 12.74, GRYD);
      box(19.33, 1.17, 12.6, 19.37, 1.82, 12.64, GRYL); box(19.37, 1.66, 12.61, 19.77, 1.74, 12.63, '#d52b1e'); box(19.37, 1.58, 12.61, 19.77, 1.66, 12.63, '#f9e300'); box(19.37, 1.5, 12.61, 19.77, 1.58, 12.63, '#007934');
      box(22.63, 1.17, 12.6, 22.67, 1.82, 12.64, GRYL); box(22.5, 1.5, 12.61, 22.63, 1.74, 12.63, '#006847'); box(22.37, 1.5, 12.61, 22.5, 1.74, 12.63, '#ffffff'); box(22.24, 1.5, 12.61, 22.37, 1.74, 12.63, '#ce1126'); box(22.415, 1.6, 12.63, 22.455, 1.64, 12.634, '#8a5a34');
      box(22.3, 0, 14.5, 22.6, .42, 14.7, NAVY); box(22.34, .12, 14.7, 22.56, .3, 14.73, BLU); box(19.12, 0, 13.7, 19.36, .26, 13.86, '#8a2a52'); box(19.2, .26, 13.76, 19.28, .36, 13.8, GO);
      ox = 0;
      // the in-tray: one table across the end of both corridors, a tray for each of them
      box(22.5, 0, 12.08, 22.95, .42, 13.92, WD); box(22.48, .42, 12.06, 22.97, .46, 13.94, WDD);
      for (const [z, c] of [[12.5, BLU], [13.5, PNK]]) { box(22.56, .46, z - .3, 22.9, .52, z + .3, GRYD); box(22.59, .52, z - .26, 22.87, .66 + (z < 13 ? .06 : 0), z + .26, PAP); box(22.6, .47, z + .3, 22.86, .51, z + .31, c); box(22.56, .47, z - .1, 22.565, .51, z + .1, c); box(22.63, .66 + (z < 13 ? .06 : 0), z - .1, 22.8, .67 + (z < 13 ? .06 : 0), z + .12, '#fff3a8'); }
      put(plant(), 23.3, 15.3); put(plant(), 18.7, 10.7); put(plant(), 23.3, 10.7); box(20.36, 0, 14.86, 20.64, .3, 15.14, GRYD); box(20.4, .3, 14.9, 20.6, .34, 15.1, PAP);

      // ---- the meeting room (north-west): the north corridor comes out of its sliding door ----
      close(0, 0, 4, 6, 1); glass(5, .16, 5, 7, [3, 4]); glass(.1, 7, 5, 7);
      box(1.3, .58, 1.25, 2.9, .68, 5.75, '#6b4a30'); box(1.75, 0, 1.6, 2.45, .58, 2, '#4a3220'); box(1.75, 0, 5, 2.45, .58, 5.4, '#4a3220');
      for (const z of [1.8, 2.7, 4.3, 5.2]) { put(OFF.chair('#3b3f58', .9), .85, z, 3); put(OFF.chair('#3b3f58', .9), 3.35, z, 1); }
      box(.6, .7, .16, 3.6, 2.22, .21, FR); box(1.95, .68, 4.9, 2.4, .8, 5.3, GRYL); box(2.1, .72, 4.86, 2.25, .78, 4.9, '#7dc4ff', GL);
      box(1.95, .68, 3.3, 2.25, .72, 3.6, BLK); box(2.06, .72, 3.41, 2.14, .74, 3.49, RED); box(1.5, .68, 2.2, 1.62, .8, 2.32, WHT); box(2.6, .68, 4.1, 2.72, .8, 4.22, WHT); box(1.5, .68, 4.4, 1.9, .7, 4.7, PAP); box(2.4, .68, 2.5, 2.8, .7, 2.78, PAP); box(1.45, .68, 1.5, 1.9, .7, 1.8, GRYD); box(1.45, .7, 1.5, 1.9, .98, 1.52, DRK);
      put(plant(), .55, 6.45);

      // ---- IT support (north): racks, a blue screen and the air conditioning nobody may touch ----
      close(27, 0, 32, 2, 2);
      for (let i = 0; i < 4; i++) {
        const x = 27.7 + i * 1.05; box(x - .42, 0, .22, x + .42, 1.75, .95, '#23262e'); box(x - .36, .1, .95, x + .36, 1.68, .965, '#2f333d');
        for (let j = 0; j < 7; j++) { const y = .2 + j * .21; box(x - .32, y, .965, x + .08, y + .11, .975, '#3d424e'); box(x + .14, y + .03, .965, x + .2, y + .09, .98, hash(i, j) > .6 ? '#ffb02e' : '#5dff8a', GL); box(x + .25, y + .03, .965, x + .31, y + .09, .98, hash(i + 9, j) > .3 ? '#5dff8a' : '#2f333d', GL); }
      }
      box(28.2, 1.93, .16, 31, 2.3, .5, '#f4f6f8'); box(28.3, 1.96, .5, 30.9, 2.02, .52, GRYD); box(31.45, 1.3, .16, 31.65, 1.58, .2, WHT); box(31.5, 1.45, .2, 31.6, 1.52, .205, '#5dff8a', GL);
      put(desk('#3a3f4c', '#23262e'), 32.15, 1.55); put(scr(5), 31.82, 1.55); put(scr(5), 32.46, 1.55); put(OFF.chair('#55607a'), 32.15, 2.35);
      box(31.6, .55, 1.376, 32.04, .89, 1.384, '#2456d6', GL); wr(GL, ':(', 31.78, .86, 1.386, .045, '#ffffff', 'f', .004);
      box(32.24, .55, 1.376, 32.68, .89, 1.384, '#0d1f14', GL); for (let j = 0; j < 5; j++) box(32.28, .6 + j * .055, 1.384, 32.36 + hash(j, 71) * .26, .625 + j * .055, 1.388, '#5dff8a', GL);
      box(27.3, 0, 2.2, 27.9, .22, 2.6, GRYL); box(27.35, .22, 2.25, 27.85, .3, 2.55, DRK); box(27.5, 0, 1.6, 27.8, .12, 2.1, DRK); box(28.2, 0, 2.3, 28.24, .03, 2.9, DRK); box(28.2, 0, 2.86, 28.9, .03, 2.9, DRK);
      box(27.36, 0, 2.78, 27.44, 1.06, 2.86, FR); box(27.36, 1.06, 2.76, 28.66, 1.58, 2.84, BLK);

      // ---- reception and the way out (north-east): the lift, the stairs and the time clock ----
      close(35, 0, 41, 4, 5);
      box(36.1, 0, .16, 38.1, 2.05, .24, '#8e95a3'); box(36.25, 0, .24, 37.08, 1.9, .27, '#c9ced8'); box(37.12, 0, .24, 37.95, 1.9, .27, '#c9ced8'); box(36.8, 2.08, .16, 37.4, 2.34, .24, BLK); wr(GL, '14', 37.1, 2.31, .245, .04, '#ff7a5a', 'f', .01);
      box(38.2, .9, .16, 38.32, 1.12, .2, GRYL); box(38.24, 1, .2, 38.28, 1.05, .21, '#ffb02e', GL);
      box(39, 0, .16, 39.95, 1.85, .22, '#3fae6a'); box(39.1, .9, .22, 39.85, .97, .26, GRYL); box(38.94, 0, .16, 39, 1.9, .24, '#2a8550'); box(39.95, 0, .16, 40.01, 1.9, .24, '#2a8550'); box(38.94, 1.85, .16, 40.01, 1.91, .24, '#2a8550');
      box(38.9, 1.97, .16, 40.05, 2.33, .25, '#15b765', GL); wr(GL, 'SALIDA', 39.475, 2.25, .255, .04, '#ffffff', 'f', .01);
      box(40.35, 1.02, .16, 41.05, 1.72, .3, '#55607a'); box(40.45, 1.42, .3, 40.95, 1.64, .305, '#0d1f14', GL); wr(GL, '5:59', 40.7, 1.615, .308, .03, '#5dff8a', 'f', .004); box(40.5, 1.18, .3, 40.9, 1.22, .31, BLK); box(40.6, 1.2, .3, 40.8, 1.34, .312, WHT);
      box(41.18, 1, .16, 41.74, 1.7, .2, WDD); for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) box(41.22 + i * .17, 1.05 + j * .16, .2, 41.35 + i * .17, 1.15 + j * .16, .215, (i + j) % 4 === 3 ? WDD : WHT);
      box(36.3, 0, 2.55, 39.3, .9, 3.15, '#f1e3c8'); box(36.25, .9, 2.5, 39.35, .98, 3.2, WD); box(36.3, .25, 3.15, 39.3, .66, 3.17, TEAL); box(38.7, .98, 2.78, 38.9, 1.04, 2.98, GO); box(38.77, 1.04, 2.85, 38.83, 1.09, 2.91, GOD); box(36.9, .98, 2.7, 37.4, 1.01, 3.05, WHT); box(37.45, .98, 2.8, 37.5, 1, 3.05, BLU);
      put(OFF.chair('#3b3f58'), 37.8, 2.05, 2); put(plant(), 35.6, .75); put(plant(), 36.55, 2.86, 0, .05, .98);
      for (const x of [40.3, 41.2]) { box(x - .12, 0, 3.3, x + .12, .95, 4, '#aeb4bf'); box(x - .14, .95, 3.28, x + .14, 1, 4.02, DRK); box(x + .12, .62, 3.62, x + .56, .68, 3.68, RED); box(x - .05, .75, 4, x + .05, .85, 4.01, '#5dff8a', GL); }
      box(33.25, .95, .16, 34.75, 2.05, .2, WDD); box(11.25, .65, .16, 13.75, 2.05, .21, '#c9ccd4'); box(11.6, .61, .16, 13.4, .65, .3, GRYD); for (const [x, c] of [[11.8, RED], [12, BLU], [12.2, GRN], [13, BLK]]) box(x, .65, .2, x + .14, .69, .26, c);
      put(plant(), 14.5, .62); stop(14, 0); put(plant(), 26.5, .62); stop(26, 0); put(plant(), 10.5, .62); stop(10, 0);

      // ---- the birthday table, in the middle of the north loop ----
      stop(19, 5, 21, 5);
      box(19.3, .5, 5.15, 21.7, .56, 5.85, '#ffffff'); box(19.3, .22, 5.84, 21.7, .5, 5.86, PNK); box(19.3, .22, 5.14, 19.32, .5, 5.86, PNK); for (const [x, z] of [[19.4, 5.25], [21.6, 5.25], [19.4, 5.75], [21.6, 5.75]]) box(x - .04, 0, z - .04, x + .04, .5, z + .04, GRYD);
      box(20.15, .56, 5.25, 20.85, .76, 5.75, '#f4d9b8'); box(20.13, .76, 5.23, 20.87, .82, 5.77, PNK); box(20.27, .82, 5.33, 20.73, .98, 5.67, '#fff7ef'); box(20.25, .98, 5.31, 20.75, 1.02, 5.69, PNK);
      for (const x of [20.36, 20.5, 20.64]) { box(x - .015, 1.02, 5.49, x + .015, 1.14, 5.52, YEL); box(x - .025, 1.14, 5.48, x + .025, 1.2, 5.53, '#ffb02e', GL); }
      for (let i = 0; i < 5; i++) box(19.5, .56 + i * .018, 5.35, 19.8, .57 + i * .018, 5.65, i & 1 ? '#e9ebef' : WHT); for (let i = 0; i < 3; i++) box(21.1 + i * .13, .56, 5.6, 21.2 + i * .13, .68, 5.7, [RED, BLU, YEL][i]);
      for (const [x, c] of [[21.3, BLU], [21.52, PNK]]) { box(x - .1, .56, 5.25, x + .1, .66, 5.45, c); box(x - .07, .66, 5.28, x + .07, .76, 5.42, c); box(x - .035, .76, 5.31, x + .035, .86, 5.39, c); box(x - .02, .86, 5.33, x + .02, .9, 5.37, YEL); }
      box(19.36, .56, 5.2, 19.4, .58, 5.8, GRYD);

      // ---- the window of Finance, in the middle of the south loop: it opens from 9:00 to 9:05 ----
      stop(19, 20, 21, 20);
      box(19.2, 0, 20.1, 21.8, .92, 20.8, '#f1e3c8'); box(19.14, .92, 20.05, 21.86, .99, 20.88, WD); box(19.2, .3, 20.8, 21.8, .64, 20.82, GRN); box(19.2, .64, 20.8, 21.8, .67, 20.825, GO); box(19.2, .27, 20.8, 21.8, .3, 20.825, GO);
      for (const x of [19.2, 20.44, 21.68]) box(x, .99, 20.36, x + .12, 1.86, 20.48, WDD); box(19.1, 1.86, 20.26, 21.9, 2.14, 20.56, '#1f6b3c'); wr(GL, 'FINANZAS', 20.5, 2.09, 20.57, .036, '#ffe9a8', 'f', .01);
      box(19.32, 1.12, 20.4, 20.44, 1.86, 20.42, GLA, GLS); for (let i = 0; i < 9; i++) box(20.56, .99 + i * .097, 20.39, 21.68, 1.07 + i * .097, 20.44, i & 1 ? '#8e95a3' : '#a7adb9');      // one half has glass; the other, the shutter down
      box(20.72, 1.3, 20.44, 21.52, 1.58, 20.46, '#ffffff'); wr(S, 'CERRADO', 21.12, 1.53, 20.462, .03, RED, 'f', .006);
      for (let i = 0; i < 12; i++) box(19.36 + (i % 3) * .015, .99 + i * .035, 20.5, 19.66 + (i % 3) * .015, 1.02 + i * .035, 20.8, i % 4 ? PAP : '#ffd0c8'); box(19.95, .99, 20.56, 20.25, 1.03, 20.78, DRK); box(19.98, 1.03, 20.58, 20.22, 1.045, 20.63, '#bfe8c8'); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) box(19.98 + i * .085, 1.03, 20.66 + j * .055, 20.04 + i * .085, 1.045, 20.7 + j * .055, i === 2 ? ORG : GRYL);
      box(20.8, .99, 20.6, 20.92, 1.08, 20.72, RED); box(20.84, 1.08, 20.64, 20.88, 1.2, 20.68, WDD); box(21.3, .99, 20.58, 21.6, 1, 20.8, WHT); box(21.36, 1, 20.62, 21.54, 1.004, 20.68, RED);

      // ---- the cubicles (west) ----
      close(0, 9, 5, 12, 7);
      for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
        const x0 = c * 1.95 + .14, z0 = 9.12 + r * 2, i = r * 3 + c, pc = (r + c) & 1 ? '#d98f3a' : '#e9a94a';
        box(x0, 0, z0, x0 + 1.9, .78, z0 + .1, pc); box(x0 - .01, .78, z0 - .01, x0 + 1.91, .82, z0 + .11, GRYD); box(x0, 0, z0, x0 + .1, .78, z0 + 1.5, pc); box(x0 - .01, .78, z0, x0 + .11, .82, z0 + 1.5, GRYD);
        if (c === 2) { box(x0 + 1.8, 0, z0, x0 + 1.9, .78, z0 + 1.5, pc); box(x0 + 1.79, .78, z0, x0 + 1.91, .82, z0 + 1.5, GRYD); }
        put(desk(WDL), x0 + 1, z0 + .5, 0, .09); put(scr(5.6), x0 + .8, z0 + .5, 0, .09);
        box(x0 + .58, .495, z0 + .343, x0 + 1.02, .8, z0 + .35, ['#1f8a4c', '#2456d6', '#0e1f33', '#7a2a52', '#1f8a4c', '#23262e'][i], GL);
        if (i === 0 || i === 4) for (let j = 0; j < 4; j++) box(x0 + .6, .52 + j * .07, z0 + .35, x0 + 1, .535 + j * .07, z0 + .354, '#bfe8c8', GL);
        if (i !== 5) put(OFF.chair(['#e0433a', '#3b82f6', '#3fae6a', '#8a5ad0', '#ffb02e'][i], .9), x0 + .95, z0 + 1.2); else { put(OFF.chair('#3b3f58', .9), x0 + 1.35, z0 + 1.3, 1); box(x0 + 1.5, .3, z0 + 1.1, x0 + 1.62, .62, z0 + 1.5, '#8a5a34'); }
        for (const [dx, dy, col] of [[1.3, .5, YEL], [1.5, .56, PNK], [1.36, .3, '#9fe3a8']]) if ((i + dx * 10) % 3 | 0) box(x0 + dx, dy, z0 + .1, x0 + dx + .13, dy + .13, z0 + .11, col);
        if (i === 0) { box(x0 + 1.5, .36, z0 + .3, x0 + 1.66, .46, z0 + .46, '#c96a4a'); box(x0 + 1.54, .46, z0 + .34, x0 + 1.62, .68, z0 + .42, '#3fae4a'); }
        if (i === 1) for (let j = 0; j < 7; j++) box(x0 + 1.42 + (j % 2) * .03, .36 + j * .05, z0 + .3, x0 + 1.72 + (j % 2) * .03, .4 + j * .05, z0 + .6, j % 3 ? PAP : '#fff3a8');
        if (i === 2) { box(x0 + 1.5, .36, z0 + .32, x0 + 1.62, .5, z0 + .44, WHT); box(x0 + 1.66, .36, z0 + .32, x0 + 1.78, .5, z0 + .44, RED); box(x0 + 1.58, .5, z0 + .32, x0 + 1.7, .64, z0 + .44, BLU); }
        if (i === 3) { box(x0 + 1.56, .36, z0 + .34, x0 + 1.6, .9, z0 + .38, GRYD); box(x0 + 1.42, .7, z0 + .3, x0 + 1.74, 1, z0 + .34, GRYL); box(x0 + 1.5, .36, z0 + .28, x0 + 1.66, .4, z0 + .44, GRYD); }
        if (i === 4) { box(x0 + 1.5, .36, z0 + .3, x0 + 1.74, .58, z0 + .34, WDD); box(x0 + 1.53, .39, z0 + .34, x0 + 1.71, .55, z0 + .345, '#ffd9b8'); }
      }

      // ---- the dead files (west): what nobody has asked for since 2017 ----
      close(0, 14, 4, 17, 6);
      for (const x of [.35, 2.05]) {
        for (const [a, b] of [[0, 0], [1.45, 0], [0, .45], [1.45, .45]]) box(x + a, 0, 15.3 + b, x + a + .05, 1.15, 15.35 + b, '#7d8696');
        for (const y of [.08, .46, .84]) { box(x, y, 15.3, x + 1.5, y + .04, 15.8, '#8e95a3'); for (let q = 0; q < 3; q++) if (hash(x * 10 + q, y * 10) > .2) cbox(x + .07 + q * .47, y + .04, 15.36, .4, .27 + hash(q, x * 9 + y * 7) * .06, .4, hash(q + 2, y * 31 + x) > .5 ? '#c9a06a' : '#bf9257'); }
      }
      for (const [a, b, c] of [[.35, 1.15, 0], [3.5, 1.15, 1], [2.05, .84, 0]]) for (let q = 0; q < 4; q++) box(a + (c ? -1 : 1) * q * .07, b - q * .07, 15.8, a + (c ? -1 : 1) * q * .07 + .08, b - q * .07 + .02, 15.81, '#ffffff');
      box(3.75, 0, 15.25, 4.4, 1.05, 15.85, '#7d8696'); for (let j = 0; j < 3; j++) { box(3.79, .06 + j * .33, 15.85, 4.36, .34 + j * .33, 15.86, '#8e95a3'); box(4, .2 + j * .33, 15.86, 4.15, .24 + j * .33, 15.88, GRYL); } box(3.95, .1, 15.86, 4.5, .36, 16.3, '#8e95a3'); box(3.99, .14, 16.3, 4.46, .32, 16.31, '#7d8696'); box(4, .36, 15.9, 4.45, .46, 16.26, PAP);
      cbox(.5, 0, 16.7, .5, .36, .5); cbox(.62, .36, 16.76, .4, .28, .4, '#bf9257'); cbox(1.3, 0, 17.2, .45, .3, .45, '#bf9257'); cbox(2.3, 0, 16.9, .5, .34, .5); cbox(2.36, .34, 16.94, .42, .3, .42); cbox(2.44, .64, 17, .32, .24, .32, '#bf9257'); cbox(3.9, 0, 17.2, .46, .3, .46);
      box(1.2, 0, 16.1, 1.75, .44, 16.6, '#d8d2c0'); box(1.26, .1, 16.6, 1.69, .38, 16.61, '#3a3d46'); box(3, 0, 17.3, 3.5, .03, 17.85, PAP); box(3.2, .03, 17.4, 3.6, .05, 17.8, '#fff3a8'); box(1.75, 0, 17.6, 2.25, .14, 17.76, PAP);
      box(3.2, 0, 16.55, 3.3, .04, 16.75, DRK); box(3.23, .04, 16.62, 3.27, 1, 16.66, DRK); box(3.1, 1, 16.52, 3.4, 1.14, 16.8, '#ffe9a8', GL); box(3.08, 1.14, 16.5, 3.42, 1.2, 16.82, DRK);

      // ---- the lunch room (south-east): the queue for the microwave and the fridge with rules ----
      close(36, 21, 41, 25, 3); ox = 36.4;
      box(.3, 0, 21.2, 4.25, .86, 21.85, '#f4f6f8'); box(.25, .86, 21.15, 4.3, .92, 21.9, '#c9a06a'); for (let i = 1; i < 5; i++) box(.3 + i * .79, .08, 21.85, .32 + i * .79, .8, 21.86, GRYL); for (let i = 0; i < 5; i++) box(.6 + i * .79, .6, 21.85, .78 + i * .79, .63, 21.87, GRYD);
      box(.6, .92, 21.3, 1.55, 1.45, 21.8, '#d3d6dc'); box(.66, .98, 21.8, 1.25, 1.39, 21.81, '#1c1c22'); box(1.32, 1, 21.8, 1.48, 1.38, 21.81, '#8e95a3'); box(1.36, 1.28, 21.81, 1.44, 1.34, 21.815, '#5dff8a', GL);
      [[1.7, RED], [1.98, BLU], [2.26, GRN], [2.54, '#ffb02e'], [2.82, '#8a5ad0']].forEach(([x, c], i) => { const h = .1 + (i & 1) * .05; box(x, .92, 21.56, x + .24, .92 + h, 21.8, '#dff3ff'); box(x - .01, .92 + h, 21.55, x + .25, .95 + h, 21.81, c); });
      box(4.45, 0, 21.15, 5.3, 1.62, 21.9, '#f4f6f8'); box(4.45, 1, 21.9, 5.3, 1.02, 21.91, GRYD); box(5.17, .4, 21.9, 5.21, .9, 21.93, GRYD); box(5.17, 1.1, 21.9, 5.21, 1.5, 21.93, GRYD); for (const [x, y, c] of [[4.55, 1.2, YEL], [4.8, 1.3, PNK], [4.6, .6, '#9fe3a8'], [4.9, .68, YEL], [4.72, .36, PNK]]) box(x, y, 21.9, x + .16, y + .16, 21.912, c);
      const table = (x, z, seats) => { box(x - .1, 0, z - .1, x + .1, .6, z + .1, GRYD); box(x - .3, 0, z - .3, x + .3, .04, z + .3, GRYD); box(x - .55, .6, z - .55, x + .55, .66, z + .55, '#ffffff'); seats.forEach(([a, b], i) => put(stool([RED, '#ffb02e', BLU, GRN][i]), x + a, z + b)); };
      table(1.5, 23.75, [[-.85, 0], [.85, 0], [0, .85]]); table(4.4, 24.1, [[-.85, 0], [0, -.85], [0, .85]]);
      box(1.2, .66, 23.55, 1.7, .68, 23.9, '#ffb37a'); box(1.3, .68, 23.62, 1.48, .76, 23.76, '#d9a25a'); box(1.52, .68, 23.7, 1.62, .74, 23.84, '#d9a25a'); box(1.8, .66, 23.5, 1.88, .84, 23.58, RED); box(4.2, .66, 23.9, 4.5, .76, 24.15, '#dff3ff'); box(4.19, .76, 23.89, 4.51, .79, 24.16, GRN); box(4.6, .66, 24.2, 4.7, .9, 24.3, '#3b6f8a');
      box(3.14, .92, 21.4, 3.18, 1.32, 21.44, FR); box(4.22, .92, 21.4, 4.26, 1.32, 21.44, FR); ox = 0;

      // the cart with the free coffee: the bill comes in December
      stop(35, 22, 35, 23); ox = -1;
      box(36.15, .1, 22.95, 37.05, .74, 23.5, '#e07a5f'); box(36.1, .74, 22.9, 37.1, .8, 23.55, WD); for (const x of [36.28, 36.92]) for (const z of [23.05, 23.42]) box(x - .06, 0, z - .06, x + .06, .12, z + .06, DRK);
      box(36.3, .8, 23, 36.68, 1.36, 23.36, DRK); box(36.3, 1.3, 22.98, 36.68, 1.42, 23.42, RED); box(36.36, .84, 23.36, 36.62, .88, 23.46, GRYL); box(36.42, .88, 23.37, 36.56, 1.02, 23.46, COF); box(36.44, 1.14, 23.36, 36.48, 1.18, 23.38, '#5dff8a', GL); for (let i = 0; i < 4; i++) box(36.8, .8 + i * .06, 23.1, 36.94, .85 + i * .06, 23.24, i & 1 ? '#f4f4ee' : WHT); box(36.78, .8, 23.32, 36.96, .9, 23.44, '#ffd9ea'); ox = 0;

      // ---- the Director's office (south-west; its numbers are those of a room in the east, mirrored): the south corridor comes out of its wooden doors ----
      close(0, 19, 5, 25, 4); mir = 1; glass(37, 19, W - .12, 19); glass(37, 19, 37, H - .1, [21.9, 23.1]);
      box(36.92, 0, 21.9, 37.08, 1.95, 22, WDD); box(36.92, 0, 23, 37.08, 1.95, 23.1, WDD); box(36.92, 1.85, 21.9, 37.08, 1.97, 23.1, WDD);
      box(38.4, 0, 19.9, 41.3, .02, 21.75, '#8a2a2a'); for (const [a, b, c, d] of [[38.4, 19.9, 41.3, 20], [38.4, 21.65, 41.3, 21.75], [38.4, 19.9, 38.5, 21.75], [41.2, 19.9, 41.3, 21.75]]) box(a, .02, b, c, .028, d, GOD);
      box(38.55, .68, 20.45, 41, .76, 21.4, '#3e2716'); box(38.65, 0, 20.55, 38.85, .68, 21.3, '#5a3a22'); box(40.7, 0, 20.55, 40.9, .68, 21.3, '#5a3a22'); box(38.85, .16, 21.22, 40.7, .68, 21.3, '#5a3a22');
      put(OFF.chair('#1c1c22', 1.25), 39.78, 20.05, 2);
      box(38.78, .76, 20.6, 38.84, 1.06, 20.66, GO); box(38.64, 1.06, 20.5, 38.98, 1.16, 20.76, '#1f6b3c'); box(38.68, 1.03, 20.54, 38.94, 1.06, 20.72, '#ffe9a8', GL); box(39.5, .76, 21.24, 40.1, .88, 21.32, GO); wr(S, 'DG', W - 39.8, .87, 21.325, .02, DRK, 'f', .004);
      box(40.2, .76, 20.7, 40.5, .775, 21.05, PAP); box(40.56, .76, 20.6, 40.82, .84, 20.86, BLK); box(39.2, .76, 20.65, 39.26, .9, 20.71, GRYL); box(39.4, .76, 20.65, 39.46, .9, 20.71, GRYL); box(39.2, .9, 20.67, 39.46, .92, 20.69, GRYL); for (let i = 0; i < 3; i++) box(39.265 + i * .06, .78, 20.66, 39.305 + i * .06, .82, 20.7, GRYL);
      box(38.2, 0, 24.4, 41.4, .03, 25.05, '#3fae6a'); box(41.02, .03, 24.67, 41.12, .034, 24.77, BLK); box(41.06, 0, 24.71, 41.08, .62, 24.73, WHT); box(41.08, .46, 24.71, 41.28, .6, 24.73, RED); box(39, .03, 24.68, 39.08, .11, 24.76, WHT);
      box(38.46, 0, 24.2, 38.5, .82, 24.24, GRYL); box(38.4, 0, 24.18, 38.56, .05, 24.3, GRYD);
      box(41.3, 0, 19.5, 41.84, .8, 21.6, '#5a3a22'); box(41.26, .8, 19.46, 41.88, .86, 21.64, '#3e2716'); for (let i = 0; i < 4; i++) { const z = 19.8 + i * .5; box(41.5, .86, z - .06, 41.64, .9, z + .06, WDD); box(41.54, .9, z - .03, 41.6, 1, z + .03, GO); box(41.48, 1, z - .09, 41.66, 1.16, z + .09, i === 2 ? GRYL : GO); box(41.26, .3, z - .16, 41.3, .5, z + .16, '#3e2716'); }
      put(plant(), 41.2, 23.5, 0, .13); put(plant(), 37.6, 19.6, 0, .1); mir = 0;

      // ---- phone booths and the stationery cupboard (east) ----
      close(38, 7, 41, 11, 8);
      const booth = (x, z, who) => {
        box(x - .65, 0, z - .65, x + .65, .08, z + .65, FR); for (const [a, b, c, d] of [[-.65, -.65, .65, -.55], [-.65, .55, .65, .65], [-.65, -.65, -.55, .65], [.55, -.65, .65, .65]]) box(x + a, 1.62, z + b, x + c, 1.72, z + d, FR); box(x - .65, .08, z - .65, x + .65, 1.62, z - .57, TEAL);
        for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) if ((i + j) & 1) box(x - .6 + i * .3, .14 + j * .37, z - .57, x - .34 + i * .3, .46 + j * .37, z - .555, '#3aa49e');
        for (const sx of [-1, 1]) { box(x + sx * .63 - .02, .08, z - .57, x + sx * .63 + .02, 1.62, z + .65, GLA, GLS); box(x + sx * .61 - .04, .08, z + .57, x + sx * .61 + .04, 1.62, z + .65, FR); }
        box(x - .57, .08, z + .61, x + .57, 1.62, z + .64, GLA, GLS); put(stool('#ffb02e'), x + .2, z - .1); box(x - .58, .72, z - .5, x - .12, .77, z - .2, WD);
        box(x - .22, 1.72, z + .32, x + .22, 1.8, z + .52, FR);
        if (who) { box(x + .06, .35, z - .22, x + .34, .9, z + 0, '#6fb1e8'); box(x + .08, .9, z - .2, x + .32, 1.14, z + .02, SKIN); box(x + .07, 1.1, z - .21, x + .33, 1.18, z + .03, '#3a2a1c'); box(x + .02, .92, z - .14, x + .08, 1.1, z - .06, BLK); for (let i = 0; i < 4; i++) box(x - .5 + i * .13, .08, z + .3 - (i & 1) * .1, x - .41 + i * .13, .2, z + .39 - (i & 1) * .1, WHT); }
        else { box(x + .04, .35, z - .26, x + .36, .5, z + .06, '#8a5ad0'); box(x - .52, .77, z - .46, x - .2, .79, z - .26, GRYL); box(x - .52, .79, z - .46, x - .2, .98, z - .44, DRK); }
      };
      booth(39.45, 8, 0); booth(39.45, 10, 1);
      close(38, 13, 41, 17, 8);
      for (const [a, b] of [[38.3, 13.3], [41.45, 13.3], [38.3, 13.75], [41.45, 13.75]]) box(a, 0, b, a + .05, 1.25, b + .05, '#7d8696');
      for (const y of [.08, .5, .92]) { box(38.3, y, 13.3, 41.5, y + .04, 13.8, '#8e95a3'); for (let q = 0; q < 8; q++) { const x = 38.4 + q * .38, hh = .14 + hash(q, y * 20) * .2, c = [RED, BLU, YEL, GRN, PNK, '#ffb02e', '#8a5ad0', WHT][(q * 3 + Math.round(y * 10)) % 8]; box(x, y + .04, 13.4, x + .3, y + .04 + hh, 13.74, c); } }
      box(38.42, 0, 14.6, 38.5, .72, 14.68, GO); box(41.4, 0, 14.6, 41.48, .72, 14.68, GO);
      for (let i = 0; i < 9; i++) { const sag = Math.sin((i + .5) / 9 * Math.PI) * .14; box(38.52 + i * .32, .52 - sag, 14.62, 38.8 + i * .32, .58 - sag, 14.66, i & 1 ? '#8e95a3' : '#6b7280'); } box(39.86, .2, 14.6, 40.06, .38, 14.69, GO); box(39.92, .38, 14.63, 40, .46, 14.66, GRYL);
      put(desk(WDL), 39.3, 16.2, 0, .09); for (let i = 0; i < 6; i++) box(38.85, .36 + i * .035, 16, 39.15, .39 + i * .035, 16.3, i % 3 ? PAP : '#ffd0c8'); box(39.5, .36, 16.05, 39.62, .5, 16.17, BLK); box(39.55, .5, 16.1, 39.57, .66, 16.12, YEL); box(39.8, .36, 16.1, 39.92, .46, 16.22, RED); put(OFF.chair('#3fae6a', .9), 39.3, 15.55, 2);

      // ---- the innovation zone (east): bean bags, markers and not one new idea ----
      close(33, 14, 36, 17, 9);
      const puf = (x, z, c, c2) => { box(x - .36, 0, z - .36, x + .36, .22, z + .36, c); box(x - .3, .22, z - .3, x + .3, .34, z + .3, c); box(x - .3, .3, z - .36, x + .3, .56, z - .12, c2); };
      puf(33.75, 14.8, '#ff5fa2', '#e04a8a'); puf(35.9, 14.75, '#3b82f6', '#2f6fd6'); puf(33.6, 16.9, '#3fae6a', '#2f9658'); puf(36.1, 17, '#8a5ad0', '#7648bd');
      box(34.5, 0, 15.6, 35.3, .08, 16.4, GRYD); box(34.8, .08, 15.9, 35, .3, 16.1, GRYD); box(34.4, .3, 15.5, 35.4, .36, 16.5, '#ffffff');
      for (const [x, z, c] of [[34.5, 15.6, YEL], [34.75, 15.95, PNK], [35.05, 15.7, '#9fe3a8'], [35.1, 16.15, YEL], [34.6, 16.2, '#ffb37a']]) box(x, .36, z, x + .17, .37, z + .17, c);
      for (const [x, c] of [[34.95, RED], [35.02, BLU], [35.09, GRN]]) box(x, .36, 15.56, x + .04, .5, 15.6, c);
      box(33.5, 0, 14.12, 33.56, 1.5, 14.18, FR); box(36.44, 0, 14.12, 36.5, 1.5, 14.18, FR); box(33.4, 0, 14.05, 33.66, .04, 14.3, FR); box(36.34, 0, 14.05, 36.6, .04, 14.3, FR); box(33.5, .5, 14.1, 36.5, 1.56, 14.16, '#ffffff'); box(33.46, .46, 14.09, 36.54, .5, 14.18, FR); box(33.46, 1.56, 14.09, 36.54, 1.6, 14.18, FR);
      // the stands of the signs: nothing is built where one stands
      for (const [, , x, z, w] of SIGNS) { for (const sx of [-1, 1]) box(x + sx * (w / 2 - .2) - .03, 0, z - .17, x + sx * (w / 2 - .2) + .03, .36, z - .11, FR); stop(Math.floor(x - w / 2 + .08), Math.floor(z), Math.floor(x + w / 2 - .08), Math.floor(z)); }
    },
    extras(grp, anim) {
      const k = G.mapKit, add = (p, x, y, z, tilt = 0) => { p.mesh.position.set(x, y, z); p.mesh.rotation.x = -tilt; grp.add(p.mesh); return p; };
      // the signs that never change are painted on one sheet and drawn in a single go (one by one they were 26 pictures on every frame)
      const SH = [], fix = (p, x, y, z, tilt = 0) => { SH.push([p, x, y, z, tilt]); }, pic = (w, h, draw) => ({ w, h, draw });
      const ST1 = { bg: '#ffffff', ink: '#1f6f6b', ink2: '#3a3f52', edge: '#2f8f8a' }, plate = (title, sub, w, h, o) => pic(w, h, k.signDraw(Object.assign({ title, sub }, ST1, o)));
      for (const [title, sub, x, z, w] of SIGNS) fix(plate(title, sub, w, .52), x, .3, z, .5);
      fix(plate('RELOJ CHECADOR', 'Entrada: puntual. Salida: ya veremos', 1.6, .42), 41, 2.06, .21);
      fix(plate('AIRE ACONDICIONADO', 'No tocar. Ni aunque te congeles', 1.5, .42), 32.3, 1.62, .18);
      fix(plate('VIERNES DE SALTEÑAS', 'Se acabaron a las 9:05', 1.12, .4, { bg: '#2a2d36', ink: '#ffd23d', ink2: '#ffffff', edge: '#8a5a34' }), 40.1, 1.13, 21.45);
      fix(plate('LUCHO · FINANZAS', '', .98, .17, { bg: '#3b82f6', ink: '#ffffff', edge: 0 }), 21.5, .94, 12.725); fix(plate('YORKA · RH', '', .7, .17, { bg: '#ff5fa2', ink: '#ffffff', edge: 0 }), 19.5, .94, 12.725);
      fix(pic(1.4, 1, (c, w, h) => {
        c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.fillStyle = '#2f8f8a'; c.fillRect(0, 0, w, h * .27); c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillStyle = '#ffffff'; c.font = `800 ${Math.round(h * .15)}px ${FONT}`; c.fillText('MISIÓN Y VISIÓN', w / 2, h * .145, w * .9);
        c.fillStyle = '#3a3f52'; c.font = `800 ${Math.round(h * .13)}px ${FONT}`; c.fillText('Nadie se las sabe.', w / 2, h * .48, w * .9);
        c.fillStyle = '#8e95a3'; c.font = `600 ${Math.round(h * .085)}px ${FONT}`; c.fillText('(Pero están enmarcadas', w / 2, h * .7, w * .9); c.fillText('en la entrada.)', w / 2, h * .82, w * .9);
      }), 34, 1.5, .206);
      fix(pic(2.4, 1.3, (c, w, h) => {
        c.fillStyle = '#fdfdf8'; c.fillRect(0, 0, w, h); c.textAlign = 'center'; c.textBaseline = 'middle';
        c.strokeStyle = '#e0433a'; c.lineWidth = h * .03; c.strokeRect(w * .04, h * .08, w * .4, h * .36); c.fillStyle = '#e0433a'; c.font = `800 ${Math.round(h * .16)}px ${FONT}`; c.fillText('NO BORRAR', w * .24, h * .21, w * .36); c.font = `700 ${Math.round(h * .09)}px ${FONT}`; c.fillText('(desde 2019)', w * .24, h * .36);
        c.textAlign = 'left'; c.fillStyle = '#2456d6'; c.font = `800 ${Math.round(h * .1)}px ${FONT}`; c.fillText('OBJETIVOS DEL TRIMESTRE', w * .49, h * .14, w * .48);
        c.fillStyle = '#2a2d36'; c.font = `600 ${Math.round(h * .09)}px ${FONT}`; ['1. Sobrevivir al viernes', '2. Ver punto 1', '3. Lo vemos el lunes'].forEach((t, i) => c.fillText(t, w * .49, h * (.3 + i * .135), w * .48));
        c.strokeStyle = '#1f8a4c'; c.lineWidth = h * .025; c.beginPath(); c.arc(w * .17, h * .72, h * .17, .5, 5.7); c.stroke(); c.beginPath(); c.moveTo(w * .17 + h * .17 * Math.cos(5.7), h * .72 + h * .17 * Math.sin(5.7)); c.lineTo(w * .17 + h * .08, h * .72 - h * .2); c.lineTo(w * .17 + h * .26, h * .72 - h * .13); c.closePath(); c.fillStyle = '#1f8a4c'; c.fill();
        c.textAlign = 'center'; c.font = `700 ${Math.round(h * .075)}px ${FONT}`; c.fillText('el proceso', w * .17, h * .72, h * .3);
        c.fillStyle = '#8a5ad0'; c.font = `700 ${Math.round(h * .08)}px ${FONT}`; c.fillText('¿Quién se llevó el plumón que sí pinta?', w * .66, h * .84, w * .6);
      }), 12.5, 1.35, .215);
      fix(pic(1.24, .46, (c, w, h) => { c.fillStyle = '#10141f'; c.fillRect(0, 0, w, h); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffb02e'; c.font = `800 ${Math.round(h * .34)}px ${FONT}`; c.fillText('SU TURNO: 4582', w / 2, h * .3, w * .94); c.fillStyle = '#5dff8a'; c.font = `700 ${Math.round(h * .26)}px ${FONT}`; c.fillText('Atendiendo: 0017', w / 2, h * .72, w * .94); }), 28.01, 1.32, 2.845);
      fix(pic(2.9, 1.02, (c, w, h) => {
        c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#2456d6'; c.font = `800 ${Math.round(h * .17)}px ${FONT}`; c.fillText('LLUVIA DE IDEAS', w / 2, h * .13, w * .9);
        const N = ['sinergia', '¿y si…?', 'otra junta', 'pizza', 'lo mismo\nde antes', '???', 'pensar fuera\nde la caja', 'una app', 'viernes\ncorto', 'café'], CO = ['#ffe14a', '#ff9ec7', '#9fe3a8', '#ffb37a', '#9fd0ff'];
        N.forEach((t, i) => { const x = w * (.06 + (i % 5) * .185), y = h * (.3 + ((i / 5) | 0) * .34), s = h * .27; c.save(); c.translate(x + s / 2, y + s / 2); c.rotate(((i * 37) % 11 - 5) * .02); c.fillStyle = CO[(i * 3) % 5]; c.fillRect(-s / 2, -s / 2, s, s); c.fillStyle = '#2a2d36'; c.font = `700 ${Math.round(h * .075)}px ${FONT}`; t.split('\n').forEach((q, j, a) => c.fillText(q, 0, (j - (a.length - 1) / 2) * h * .085, s * .92)); c.restore(); });
      }), 35, 1.03, 14.165);
      {
        const Q = 116, W = 1024, P = 4; let x = 0, y = 0, row = 0; SH.sort((a, b) => b[0].h - a[0].h);
        for (const s of SH) { const w = Math.round(s[0].w * Q), h = Math.round(s[0].h * Q); if (x + w + P * 2 > W) { x = 0; y += row; row = 0; } s.at = [x + P, y + P, w, h]; x += w + P * 2; row = Math.max(row, h + P * 2); }
        const cv = document.createElement('canvas'), H = y + row; cv.width = W; cv.height = H; const c = cv.getContext('2d'), tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
        const paint = () => { c.clearRect(0, 0, W, H); for (const s of SH) { const [a, b, w, h] = s.at; c.save(); c.beginPath(); c.rect(a, b, w, h); c.clip(); c.translate(a, b); s[0].draw(c, w, h); c.restore(); } tex.needsUpdate = true; };
        paint(); if (document.fonts && document.fonts.load) Promise.all([600, 700, 800].map(n => document.fonts.load(n + ' 20px ' + FONT))).then(paint, () => {});
        const V3 = [], UV = [], IX = []; SH.forEach(([p, px, py, pz, tilt], i) => {
          const [a, b, w, h] = SH[i].at, cs = Math.cos(tilt), sn = Math.sin(tilt); for (const [u, v] of [[0, 1], [1, 1], [0, 0], [1, 0]]) { const yy = (v - .5) * p.h; V3.push(px + (u - .5) * p.w, py + yy * cs, pz - yy * sn); UV.push((a + u * w) / W, 1 - (b + (1 - v) * h) / H); }
          IX.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 2, i * 4 + 3, i * 4 + 1);
        });
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(V3, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(UV, 2)); g.setIndex(IX); grp.add(new T.Mesh(g, new T.MeshBasicMaterial({ map: tex, transparent: true })));
      }
      // the screen of the meeting room: one more slide every few seconds, and there are 212
      const TIT = ['Resultados del trimestre', 'Áreas de oportunidad', 'Próximos pasos (otra vez)', 'Agenda de la próxima junta', 'Lluvia de ideas', '¿Dudas? (ya no hay tiempo)'], BAR = ['#e0433a', '#ffd23d', '#3fae6a', '#3b82f6', '#ff8a2a'];
      const proj = add(k.panel(2.9, 1.42, null), 2.1, 1.46, .215); let sl = 46, st = 9;
      const drawSlide = () => proj.paint((c, w, h) => {
        c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.fillStyle = '#3b4a8a'; c.fillRect(0, 0, w, h * .2); c.textBaseline = 'middle'; c.textAlign = 'left';
        c.fillStyle = '#ffffff'; c.font = `800 ${Math.round(h * .12)}px ${FONT}`; c.fillText(TIT[sl % TIT.length], w * .04, h * .105, w * .9);
        for (let i = 0; i < 6; i++) { const bh = h * (.12 + ((sl * 7 + i * 13) % 10) / 22); c.fillStyle = BAR[i % 5]; c.fillRect(w * (.06 + i * .1), h * .84 - bh, w * .07, bh); }
        c.fillStyle = '#3a3f52'; c.font = `600 ${Math.round(h * .085)}px ${FONT}`; ['• Sinergia', '• Alinear esfuerzos', '• Ver anexo 14'].forEach((t, i) => c.fillText(t, w * .68, h * (.36 + i * .14), w * .3));
        c.textAlign = 'right'; c.font = `700 ${Math.round(h * .095)}px ${FONT}`; c.fillStyle = '#8e95a3'; c.fillText('Diapositiva ' + sl + ' de 212', w * .97, h * .93);
      });
      anim.push((t, dt) => { if ((st += dt || 0) > 4) { st = 0; sl = sl >= 212 ? 1 : sl + 1; drawSlide(); } });
      // the clock over the two desks: every wave is one more minute, and at six everybody leaves
      const clock = add(k.panel(1.56, .54, null), 20.5, 1.5, 12.726); let shown = '';
      const drawClock = (txt, sub, col) => clock.paint((c, w, h) => {
        c.fillStyle = '#10141f'; c.fillRect(0, 0, w, h); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = col; c.font = `800 ${Math.round(h * .66)}px ${FONT}`; c.fillText(txt, w * .33, h * .55, w * .58);
        c.fillStyle = '#ffffff'; c.font = `700 ${Math.round(h * .2)}px ${FONT}`; c.fillText(sub[0], w * .8, h * .35, w * .36); c.fillStyle = col; c.fillText(sub[1], w * .8, h * .68, w * .36);
      });
      anim.push(() => {
        const s = C.S, w = s.wave || 0, rush = s.mode === 'play' && s.mk && s.mk.key === 'entrega', key = s.mode === 'win' || s.won ? 'w' : s.mode === 'over' ? 'o' : rush ? 'r' + (((s.t || 0) * 7) % 25 | 0) : 'p' + w; if (key === shown) return; shown = key;
        if (key === 'w') drawClock('6:00', ['¡VÁMONOS!', 'Buen finde'], '#5dff8a'); else if (key === 'o') drawClock('6:00', ['HOY HAY', 'HORAS EXTRA'], '#ff5a4a');
        else if (rush) drawClock('5:' + (35 + +key.slice(1)), ['¡ERA PARA', 'HOY!'], '#ff5a4a');      // the delivery came early: the clock goes mad
        else drawClock('5:' + (34 + Math.min(w, 25)), ['VIERNES', w >= 25 ? '¡Ya casi!' : 'Salida: 6:00'], w >= 21 ? '#ffb02e' : '#7dc4ff');
      });
      // the doors open while a wave is on: the glass ones of the meeting room slide, the wooden ones of the Director swing
      const gm = new T.MeshLambertMaterial({ color: 0xcfe8ff, transparent: true, opacity: .42, depthWrite: false }), wm = new T.MeshLambertMaterial({ color: 0x6b4a30 }), gold = new T.MeshLambertMaterial({ color: 0xffc83d });
      const dA = new T.Mesh(new T.BoxGeometry(.05, 1.6, .5), gm), dB = new T.Mesh(dA.geometry, gm); dA.renderOrder = dB.renderOrder = 2; grp.add(dA, dB);
      const leaf = (z, dir) => { const p = new T.Group(), m = new T.Mesh(new T.BoxGeometry(.07, 1.82, .58), wm), kn = new T.Mesh(new T.BoxGeometry(.14, .07, .06), gold); m.position.set(0, .92, dir * .29); m.castShadow = true; kn.position.set(0, .9, dir * .5); p.add(m, kn); p.position.set(5, 0, z); grp.add(p); return p; };
      const pA = leaf(21.92, 1), pB = leaf(23.08, -1); let open = 0;
      anim.push((t, dt) => { const s = C.S, want = s.mode === 'play' && s.waveActive ? 1 : 0; open += (want - open) * Math.min(1, (dt || 0) * 3); dA.position.set(5, .89, 3.25 - open * .47); dB.position.set(5, .89, 3.75 + open * .47); pA.rotation.y = open * 1.4; pB.rotation.y = -open * 1.4; });
      // balloons over the cake, lights that blink, the lamp of the dead files that never quite works
      const lamp = (x, y, z, w, h, d, col, lit = 1) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), lit ? new T.MeshBasicMaterial({ color: col }) : new T.MeshLambertMaterial({ color: col })); m.position.set(x, y, z); grp.add(m); return m; };
      const bal = [[19.5, 0xe0433a], [19.68, 0xffd23d], [19.36, 0x3b82f6]].map(([x, c], i) => { const z = 5.5 + (i - 1) * .13; lamp(x, .56 + (.62 + i * .16) / 2, z, .014, .62 + i * .16, .014, 0xffffff); return lamp(x, 1.3 + i * .16, z, .26, .32, .26, c, 0); });
      const occ = [lamp(39.45, 1.76, 8.42, .38, .08, .16, 0xff3b30), lamp(39.45, 1.76, 10.42, .38, .08, .16, 0xff3b30)], mw = lamp(.955, 1.185, 21.812, .55, .37, .006, 0xffe08a), leds = [0, 1, 2].map(i => lamp(27.87 + i * 1.05, 1.52 - i * .21, .985, .06, .06, .012, 0xff3b30));
      const l1 = new T.PointLight(0xffe2a8, 3, 5), l2 = new T.PointLight(0x5aa8ff, 4, 5), l3 = new T.PointLight(0xffc27a, 4, 5.5); l1.position.set(3.25, 1.35, 16.85); l2.position.set(30, 1.3, 1.7); l3.position.set(2.4, 1.5, 21.2); grp.add(l1, l2, l3);
      anim.push(t => {
        bal.forEach((m, i) => { m.position.y = 1.3 + i * .16 + Math.sin(t * 1.6 + i * 2) * .035; m.rotation.y = Math.sin(t * .8 + i) * .3; });
        occ[0].visible = Math.sin(t * 3) > -.3; occ[1].visible = Math.sin(t * 3 + 2) > -.3; mw.visible = t % 9 < 6; leds.forEach((m, i) => { m.visible = Math.sin(t * (7 + i * 3) + i) > 0; });
        l1.intensity = Math.sin(t * 13) * Math.sin(t * 3.1) > .55 ? .4 : 3; l2.intensity = 3.6 + Math.sin(t * 2) * .6;
      });
    },
    kit: { towers: ['ofEng', 'ofGar', 'ofCaf', 'ofTri', 'ofSis', 'ofRec', 'ofPau', 'ofAho'], heroes: HEROES, duo: DUO, gifts: GIFTS, waves: WAVES, say: SAY, face: 'OL', fx: FX, wave: onWave, done: onDone,
      extra: ['ore', 'ode', 'oqu', 'oe', 'oe2', 'oe3', 'OR2'],      // those who are not in the list of waves (for «Cómo jugar»)
      news: { entrega: { tag: 'Sorpresa', name: '¡Se adelantó la entrega!', desc: '«Siempre sí era para hoy.» En esta oleada los pendientes vienen más rápidos y aguantan más, pero dejan 50% más de oro. El despertador va adelante haciendo ruido: no ataca.', make: mReloj },
        dueno: { tag: 'Sorpresa', name: '¡Viene el dueño!', desc: 'Todos corren para que los vean trabajando: los enemigos van más rápido, pero tus torres también. Quien pasa junto a él corre todavía más. A él no se le pega.', make: mDueno } },
      // Nobody is held for ever (that would be a wave that never ends): each enemy lets itself be pushed back only so many cells in all
      // (garrafones, reboots, dinámicas), and shakes off a stun that drags on.
      step(dt) {
        const now = C.S.t; ants(dt);
        for (const t of G.towers) if (t.ofAire > now) t.jam = Math.max(t.jam || 0, .35);      // the air conditioning was cut: everybody works slower
        for (const e of G.enemies) {
          if (!e.alive) continue;
          if (e.stun > 0) { if (e.ofFree > now) e.stun = 0; else if ((e.ofSt = (e.ofSt || 0) + dt) > 6) { e.stun = 0; e.ofSt = 0; e.ofFree = now + 4; } }
          else if (e.ofSt > 0) e.ofSt = Math.max(0, e.ofSt - dt * .6);
          if (e.fly) continue;
          if (e.ofL === e.lane && e.d < e.ofD - .02) {
            const room = Math.max(0, (e.def.big ? 6 : 10) - (e.ofB || 0)), back = e.ofD - e.d;
            if (back > room) { e.d = e.ofD - room; e.seg = 0; C.place(e, 0); if (!e.ofDug) { e.ofDug = 1; if (!(DEF.digT > now - 2 && DEF.digT <= now)) { DEF.digT = now; C.ui('float', '«¡Ya no me muevo!»', e.x, e.y + e.g.H + .4, e.z, 'combo'); } } }
            e.ofB = (e.ofB || 0) + Math.min(back, room);
          }
          e.ofD = e.d; e.ofL = e.lane;
        }
      },
      frame(dt) {
        const w = C.S.wave || 0, m = MUS[w >= 20 ? 3 : w >= 13 ? 2 : w >= 7 ? 1 : 0]; if (DEF.music !== m) DEF.music = m;      // the tune hurries as six o'clock gets closer
        for (const e of G.enemies) if (e.def.cash && e.alive !== false && Math.random() < dt * 22) C.particle(e.x + rnd(-.25, .25), e.y + rnd(.1, 1), e.z + rnd(-.25, .25), rnd(-.3, .3), 1, rnd(-.3, .3), Math.random() < .6 ? '#ffd23d' : '#fff3b0', .12, .6, 0);      // you can see the gold go by
          else if (e.type === 'ohm' && e.alive !== false && e.d > 1 && Math.random() < dt * 1.6) C.particle(e.x, e.y + .4, e.z, rnd(-.3, .3), 1.6, rnd(-.3, .3), '#ffc83d', .1, .5, 3);
        for (const e of G.enemies) if (e.def.smell && e.alive !== false && Math.random() < dt * 7) C.particle(e.x + rnd(-.25, .25), e.y + e.g.H + .05, e.z + rnd(-.25, .25), rnd(-.2, .2), .8, rnd(-.2, .2), Math.random() < .5 ? '#9fdc6a' : '#c4f08a', .09, .9, -.3);
      } }
  });
})();
