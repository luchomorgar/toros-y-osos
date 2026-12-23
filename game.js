'use strict';
/* Rules: towers, enemies, waves, the two heroes, projectiles and effects. */
(() => {
  const T = THREE, Wd = G.world, I = Wd.I;   // the map size changes per map: always read G.W / G.H
  // Online: the host plays the real game and records what the guest has to see or hear (NET.out); the guest only mirrors.
  const NET = G.NET = { role: null, me: 0, out: [], cmd: false };
  const host = () => NET.role === 'host', guest = () => NET.role === 'guest';
  const sfx = n => { if (host()) NET.out.push(['s', n]); G.sfx && G.sfx(n); };
  const ui = (f, ...a) => { if (host()) { NET.out.push(['u', f, a]); if (NET.cmd && f === 'toast' && a[1] === 'bad') return; } G.ui && G.ui[f] && G.ui[f](...a); };
  const r2 = v => Math.round(v * 100) / 100, r1 = v => Math.round(v * 10) / 10;

  const rnd = (a, b) => a + Math.random() * (b - a), d2 = (ax, az, bx, bz) => (ax - bx) * (ax - bx) + (az - bz) * (az - bz);

  const TW = G.TOWERS = {
    archer: { name: 'Arquero', cost: 70, up: [60, 115], desc: 'Rápido y barato. Ataca por tierra y aire.', dmg: [9, 16, 27], rate: [.62, .52, .42], range: [3.2, 3.6, 4.0], air: true, kind: 'phys' },
    cannon: { name: 'Cañón', cost: 120, up: [100, 170], desc: 'Explota y daña en área. No alcanza a los que vuelan.', dmg: [26, 46, 82], rate: [1.8, 1.65, 1.5], range: [3.0, 3.3, 3.6], splash: [1.1, 1.3, 1.55], air: false, kind: 'phys' },
    frost: { name: 'Torre de hielo', cost: 100, up: [80, 130], desc: 'Frena a todos los enemigos cercanos.', dmg: [4, 8, 14], rate: [1.1, 1.0, .9], range: [2.6, 2.9, 3.2], slow: [.35, .45, .55], air: true, kind: 'magic' },
    tesla: { name: 'Mago del rayo', cost: 160, up: [130, 210], desc: 'Su rayo salta entre enemigos e ignora la armadura.', dmg: [20, 36, 60], rate: [1.25, 1.15, 1.0], range: [3.0, 3.3, 3.7], chain: [3, 4, 5], air: true, kind: 'magic' },
    ballista: { name: 'Ballesta', cost: 180, up: [150, 240], desc: 'Alcance enorme y golpe fuerte. Apunta al enemigo con más vida.', dmg: [75, 140, 250], rate: [2.6, 2.4, 2.1], range: [5.5, 6.2, 7.0], air: true, kind: 'pierce', strong: true },
    mine: { name: 'Mina de oro', cost: 150, up: [120, 200], desc: 'No ataca. Te da oro al terminar cada oleada. Máximo 5.', income: [35, 65, 105], max: 5 }
  };
  // The six classic towers. A special map brings its own set (map.kit.towers, see especial.js); they all live in G.TOWERS.
  const BASE = G.BASE_TOWERS = Object.keys(TW);
  G.towerKeys = () => { const k = G.map && G.map.kit; return k ? k.towers : BASE; };
  const KIT = () => S.map && S.map.kit ? G.KIT : null;   // the engine of the special maps, only while one is being played
  const E = VOX.ENEMY;
  const EN = G.ENEMIES = {
    s: { name: 'Slime', desc: 'Lento y débil, pero llega en grupo.', hp: 28, spd: 1.0, gold: 4, lives: 1, melee: 3, make: () => E.slime(), col: '#57c93a' },
    g: { name: 'Duende', desc: 'Rápido y escurridizo.', hp: 42, spd: 1.55, gold: 5, lives: 1, melee: 5, make: E.goblin, col: '#6fbf4b' },
    w: { name: 'Lobo', desc: 'Muy rápido. El hielo lo frena.', hp: 64, spd: 2.5, gold: 7, lives: 1, melee: 8, make: E.wolf, col: '#7d8597' },
    o: { name: 'Orco blindado', desc: 'Su armadura para la mitad del daño de flechas y cañones. La magia y la ballesta la atraviesan.', hp: 230, spd: .72, gold: 14, lives: 2, armor: .5, melee: 14, make: E.orc, col: '#8b93a3' },
    b: { name: 'Murciélago', desc: 'Vuela directo al castillo. El cañón no lo alcanza.', hp: 48, spd: 1.9, gold: 7, lives: 1, fly: true, make: E.bat, col: '#5a3f80' },
    h: { name: 'Chamán', desc: 'Cura a los enemigos que tiene cerca. Elimínalo primero.', hp: 130, spd: .9, gold: 14, lives: 1, heal: true, make: E.shaman, col: '#6d3fb0' },
    S: { name: 'Slime gigante', desc: 'Al morir se divide en tres slimes.', hp: 260, spd: .75, gold: 10, lives: 2, split: 3, melee: 8, make: E.bigslime, col: '#2bb6c9', big: 1 },
    t: { name: 'Trol lanzarrocas', desc: 'Lanza rocas que aturden tus torres.', hp: 520, spd: .6, gold: 30, lives: 3, armor: .25, rock: true, melee: 22, make: E.troll, col: '#7f9bb5', big: 1 },
    B: { name: 'Gran Oso', desc: 'Jefe. Su rugido aturde las torres cercanas.', hp: 1500, spd: .5, gold: 150, lives: 8, armor: .3, roar: [3.6, 2.5], melee: 30, make: () => E.bear(false), col: '#8a5a34', big: 1, boss: 1 },
    K: { name: 'Rey Oso', desc: 'Jefe final. Si entra al castillo, se acabó.', hp: 2400, spd: .45, gold: 400, lives: 99, armor: .35, roar: [4.3, 3.2], melee: 45, make: () => E.bear(true), col: '#3f2c25', big: 1, boss: 1 },
    T: { name: 'Gran Toro', desc: 'Jefe. Cada tanto embiste y corre tres veces más rápido. Mientras embiste, nada lo frena.', hp: 1500, spd: .5, gold: 150, lives: 8, armor: .3, charge: [7, 3.2], melee: 30, make: () => E.bull(false), col: '#7a3f24', big: 1, boss: 1 },
    R: { name: 'Rey Toro', desc: 'Jefe final, igual de fuerte que el Rey Oso. Embiste sin descanso.', hp: 2400, spd: .45, gold: 400, lives: 99, armor: .35, charge: [6, 3.4], melee: 45, make: () => E.bull(true), col: '#2a2326', big: 1, boss: 1 }
  };
  // Themed variants: a base enemy with new colours, a few extra boxes and its own twist.
  const C = VOX.C, P = (pal, f, extra) => () => { const g = VOX.withPal(pal, f); if (extra) g.body.add(VOX.mesh(extra[0], extra[1])); return g; };
  const V = (base, o) => { EN[o.k] = Object.assign({}, EN[base], o); };
  const horns = [[[2.2, 13.6, 0, .9, 1.8, .9, '#2a1a1c'], [-2.2, 13.6, 0, .9, 1.8, .9, '#2a1a1c']], .05];
  // Los Cabos: beach troubles; the bosses are a bear and a bull on vacation
  const FLR = ['#ff5fa2', '#ffd23d', '#ffffff', '#ff8a3d', '#ff5fa2'];
  const beachBear = (king, ring) => { const b = [[0, 10, 10.2, 5.6, 1.4, .3, '#111111'], [0, 10.5, 10.4, 1, .4, .2, '#3a3d46'], [3.35, 10.6, 8.6, .3, .3, 3, '#111111'], [-3.35, 10.6, 8.6, .3, .3, 3, '#111111'], [4.15, 5.6, 4.6, .5, 1.2, 1.2, '#ffd23d'], [-4.15, 5.6, 4.6, .5, 1.2, 1.2, '#ff5fa2']];
    FLR.forEach((c, k) => b.push([(k - 2) * 1.2, 5.4, 6.4, 1.2, 1.2, .8, c]));
    if (ring) b.push([0, 11.7, -1.5, 8.6, 1.2, 3.4, '#ffd23d'], [4.6, 2.9, -1.5, 1.4, 10, 3.4, '#ffd23d'], [-4.6, 2.9, -1.5, 1.4, 10, 3.4, '#ffd23d'], [4.65, 6, -1.5, 1.4, 1.6, 3.5, '#ff5a4a'], [-4.65, 6, -1.5, 1.4, 1.6, 3.5, '#ff5a4a'], [0, 11.75, -1.5, 2, 1.2, 3.5, '#ff5a4a']);
    return [b, king ? .125 : .1]; };
  const beachBull = (king, board) => { const b = [[0, 8.8, 10.05, 5.2, 1.2, .3, '#111111'], [0, 9.2, 10.22, 1, .4, .2, '#3a3d46'], [2.65, 9.2, 8.4, .25, .3, 3, '#111111'], [-2.65, 9.2, 8.4, .25, .3, 3, '#111111']];
    FLR.forEach((c, k) => b.push([(k - 2) * 1.2, 4.8, 6.2, 1.2, 1.2, .8, c]));
    if (board) b.push([0, 11, -1, 4, .6, 13, '#ffd23d'], [0, 11.6, -1, .8, .06, 13, '#e0433a'], [0, 11, 5.6, 2.6, .6, 1, '#ffd23d']);
    return [b, king ? .125 : .1]; };
  V('s', { k: 'cg', name: 'Cangrejo', desc: 'Pequeño y débil, pero llegan en montón.', hp: 30, make: () => E.crab(), col: '#e0533a' });
  V('g', { k: 'ig', name: 'Iguana', desc: 'Rápida y escurridiza: sale de entre las rocas.', hp: 42, spd: 1.65, make: () => E.iguana(), col: '#6f9a4a' });
  V('g', { k: 'tc', name: 'Vendedor de tiempo compartido', desc: 'Si llega al hotel, además de la vida se lleva 15 de oro.', steal: 15, hp: 44, make: () => E.suit({ casual: 1, short: 1, tie: 0, jacket: '#20a39e', pants: '#d8c49a', smile: 1, lanyard: '#ffd23d', item: a => a.push([0, -7.6, 1.2, .3, 3, 2.4, '#8a5a32'], [.18, -7.3, 1.2, .1, 2.4, 2, '#ffffff'], [.25, -6.4, 1.2, .1, .3, 1.6, '#3b6fd9']) }), col: '#20a39e' });
  V('w', { k: 'gc', name: 'Carrito de golf', desc: 'Se lo llevaron del campo de golf. Muy rápido, pero el hielo lo frena.', hp: 70, spd: 2.6, make: () => E.golfcart(), col: '#2f9a5a' });
  V('w', { k: 'mz', name: 'Medusa', desc: 'Flota rápido por la orilla. Es medio transparente: flechas y cañones le hacen menos daño.', hp: 58, spd: 2.1, armor: .4, make: () => E.jelly(), col: '#ff8fd0' });
  V('o', { k: 'lm', name: 'Lobo marino', desc: 'Su grasa para la mitad del daño de flechas y cañones. La magia y la ballesta sí le hacen daño.', make: () => E.sealion(), col: '#6b5444' });
  V('b', { k: 'gv', name: 'Gaviota', desc: 'Vuela directo al hotel. El cañón no la alcanza.', hp: 46, spd: 2, make: () => E.bird('#ffffff', '#c9ced6', '#ffffff', '#f5c518', .065), col: '#e9edf2' });
  V('b', { k: 'pl', name: 'Pelícano', desc: 'Vuela directo al hotel: más lento que la gaviota, pero aguanta mucho más.', hp: 74, spd: 1.55, make: () => E.bird('#e9e2d6', '#8a8f9c', '#f4f0e6', '#e8a94a', .085, [[0, 1.4, 6.6, .9, .6, 3.4, '#e8a94a'], [0, .8, 6.2, .8, .9, 2.6, '#d98a3a']]), col: '#d9cfc0' });
  V('h', { k: 'dj', name: 'DJ de la alberca', desc: 'Su música cura a los enemigos cercanos. Elimínalo primero.', make: () => E.suit({ casual: 1, short: 1, tie: 0, jacket: '#ff5fa2', pants: '#2b3350', headset: 1, shades: 1, smile: 1, back: (b, L) => b.push([0, L + .4, -2.6, 4.6, 5, 2, '#20242c'], [0, L + 2.9, -3.65, 2.6, 2.6, .2, '#55575f'], [0, L + 2.9, -3.75, 1.2, 1.2, .1, '#ff5fa2']), item: a => a.push([0, -7.6, 1.2, 1.6, 2.6, 4.4, '#20242c'], [.85, -6.9, .1, .1, 1.2, 1.2, '#55575f'], [.85, -6.9, 2.3, .1, 1.2, 1.2, '#55575f'], [0, -5, 1.2, .4, .6, 2.6, '#55575f']) }), col: '#ff5fa2' });
  V('S', { k: 'sc', name: 'Castillo de arena', desc: 'Al derrumbarse salen tres cangrejos.', child: 'cg', make: () => E.sandcastle(), col: '#ead39c' });
  V('t', { k: 'tu', name: 'Turista asoleado', desc: 'Lanza cocos que dejan tus torres sin disparar.', rockKind: 'coco', make: () => E.tourist(), col: '#f08a6a' });
  V('B', { k: 'OP', name: 'Oso Playero', make: P({}, () => E.bear(false), beachBear(false)) });
  V('T', { k: 'TS', name: 'Toro Surfista', make: P({}, () => E.bull(false), beachBull(false, true)) });
  V('K', { k: 'OX', name: 'El Oso Todo Incluido', desc: 'Jefe final. Si entra al hotel, se acaba el buffet.', make: P({}, () => E.bear(true), beachBear(true, true)) });
  V('R', { k: 'TX', name: 'Toro Fiestero', desc: 'Jefe final, igual de fuerte que El Oso Todo Incluido. Embiste sin descanso.', make: P({}, () => E.bull(true), beachBull(true)) });
  EN.ol = { name: 'Ola gigante', desc: 'Llega con la marejada. Aguanta muchísimo y nada la frena.', hp: 420, spd: 1.05, gold: 60, lives: 3, armor: .2, noslow: 1, melee: 20, big: 1, make: () => E.wave(), col: '#2fa8d8' };
  // El Volcán
  V('s', { k: 'ls', name: 'Slime de lava', desc: 'Se regenera solo. Hay que matarlo de un jalón.', hp: 30, regen: .06, make: () => E.slime('#ff7a1a', '#ffd24a'), col: '#ff7a1a' });
  V('g', { k: 'im', name: 'Diablillo', desc: 'Un duende con cuernos y más prisa.', spd: 1.8, hp: 40, make: P({ '#6fbf4b': '#d9483b', '#5aa63c': '#b3352b', '#7a5230': '#3a2226', '#5a3d22': '#2a1a1c' }, E.goblin, horns), col: '#d9483b' });
  V('w', { k: 'fh', name: 'Sabueso de fuego', desc: 'El más rápido de todos.', hp: 70, spd: 2.7, make: P({ '#7d8597': '#3a2a2c', '#a9b0c0': '#ff7a1a', '#5b6274': '#241a1c' }, E.wolf), col: '#ff7a1a' });
  V('o', { k: 'oo', name: 'Orco de obsidiana', desc: 'Su armadura para el 60% del daño de flechas y cañones.', armor: .6, hp: 240, make: P({ [C.steel]: '#3d3540', [C.steelD]: '#2a242c', '#4c8a3a': '#8a3a30', [C.redD]: '#ff7a1a', [C.red]: '#ff7a1a' }, E.orc), col: '#3d3540' });
  V('b', { k: 'fb', name: 'Murciélago de fuego', hp: 54, make: P({ '#3d2b56': '#8a2a1c', '#6a4a96': '#ff8a2a' }, E.bat), col: '#ff8a2a' });
  V('h', { k: 'ah', name: 'Chamán de ceniza', make: P({ '#6d3fb0': '#4a4248', '#4f2c85': '#2e282c', '#5a9c54': '#8a3a30', '#5dff8a': '#ff7a1a' }, E.shaman), col: '#4a4248' });
  V('S', { k: 'ms', name: 'Slime de magma', desc: 'Al morir se divide en tres slimes de lava.', child: 'ls', make: () => { const g = E.slime('#c0391b', '#ff9a2a', .125); g.H = .9; return g; }, col: '#c0391b' });
  V('t', { k: 'mg', name: 'Gólem de magma', desc: 'Muy blindado. Lanza rocas ardientes y al caer suelta dos slimes de lava.', armor: .45, hp: 560, split: 2, child: 'ls', make: P({ '#7f9bb5': '#3a3338', '#64809b': '#2a2529', '#9fb6cc': '#ff7a1a', '#6b4a2b': '#2a2529', '#5a3d22': '#ff7a1a', '#3a2b20': '#ff7a1a', [C.st]: '#ff8a2a', [C.stL]: '#ffd24a' }, E.troll), col: '#3a3338' });
  V('B', { k: 'MB', name: 'Oso de magma', make: P({ '#8a5a34': '#3a2e30', '#6c4526': '#241c1e', '#d2a070': '#ff7a1a', '#fff': '#ffd24a' }, () => E.bear(false)), col: '#3a2e30' });
  V('T', { k: 'FT', name: 'Toro de fuego', make: P({ '#7a3f24': '#8a2a1c', '#5a2c18': '#3a1a16', '#c99a78': '#ff8a2a', '#efe6cf': '#ffd24a' }, () => E.bull(false)), col: '#8a2a1c' });
  V('K', { k: 'MK', name: 'Rey de Ceniza', make: P({ '#3f2c25': '#2a2224', '#2b1d18': '#151112', '#8a6f5c': '#ff7a1a' }, () => E.bear(true)), col: '#2a2224' });
  V('R', { k: 'FR', name: 'Rey de Fuego', desc: 'Jefe final, igual de fuerte que el Rey de Ceniza. Embiste sin descanso.', make: P({ '#2a2326': '#8a2a1c', '#18141a': '#3a1a16', '#6b5a55': '#ff8a2a', '#efe6cf': '#ffd24a' }, () => E.bull(true)), col: '#8a2a1c' });
  // Wall Street
  V('s', { k: 'oz', name: 'Osezno', desc: 'Pequeño, pero nunca viene solo.', hp: 34, spd: 1.05, melee: 4, sc: .42, make: () => E.bear(false), col: '#8a5a34' });
  V('w', { k: 'be', name: 'Becerro', desc: 'Toro joven: de pronto embiste y acelera.', hp: 72, spd: 1.8, charge: [5, 2.3], sc: .45, make: () => E.bull(false), col: '#7a3f24' });
  V('g', { k: 'es', name: 'Especulador', desc: 'Si llega a la Bolsa, además de la vida se lleva 15 de oro.', steal: 15, hp: 44, make: () => E.suit({ shades: 1, item: a => a.push([0, -8, .4, 1.2, 2.8, 3.8, '#6b4423'], [0, -5.3, .4, .5, .5, 1.6, '#3b2a18']) }), col: '#2b3247' });
  V('w', { k: 'lc', name: 'Lobo de corbata', desc: 'Huele el dinero y corre hacia él.', hp: 66, make: P({ '#7d8597': '#4a4f5c', '#a9b0c0': '#f4f4ee', '#5b6274': '#2e323c' }, E.wolf, [[[0, 1.2, 6.35, 1, 2.8, .5, '#c0392b'], [0, 3.8, 6.35, 1.7, .8, .6, '#f4f4ee']], .06]), col: '#4a4f5c' });
  V('o', { k: 'tf', name: 'Arancel', desc: 'Una barrera con piernas: muy blindada y el hielo no la frena.', armor: .55, noslow: 1, make: P({ '#4c8a3a': '#c9ccd4', [C.steel]: '#2b3a55', [C.steelD]: '#1f2a40', '#efe6cf': '#f5c518', [C.redD]: '#f4f4ee', [C.red]: '#f5c518' }, E.orc), col: '#2b3a55' });
  V('b', { k: 'in', name: 'Inflación', desc: 'Un globo que vuela a la Bolsa y no deja de crecer. Entre más tarde en caer, más vida tiene.', hp: 46, spd: 1.25, grow: .03, make: E.balloon, col: '#e23d3d' });
  V('h', { k: 'bc', name: 'Banquero central', desc: 'Imprime billetes y con eso cura a los enemigos cercanos.', make: () => E.suit({ hat: 1, jacket: '#1d1f2b', tie: '#1f8a4c', item: a => a.push([0, -6.8, .8, 2.6, 1.6, 3.2, '#5dd67a'], [0, -5.2, .8, 2.2, .5, 2.8, '#3fae4a']) }), col: '#5dd67a' });
  V('S', { k: 'bu', name: 'Burbuja', desc: 'Al reventar suelta cuatro burbujitas rápidas.', split: 4, child: 'mb', make: () => { const g = E.slime('#ff9fd0', '#ffd9ee', .125); g.H = .9; return g; }, col: '#ff9fd0' });
  V('s', { k: 'mb', name: 'Burbujita', desc: 'Rápida y frágil.', hp: 22, spd: 1.5, make: () => E.slime('#ff9fd0', '#ffd9ee', .05), col: '#ff9fd0' });
  V('t', { k: 'au', name: 'Auditor', desc: 'Lanza papeleo que paraliza tus torres.', hp: 430, armor: .15, spd: .68, make: () => E.suit({ s: .085, jacket: '#6b7280', glasses: 1, hair: '#9aa0ad', item: a => a.push([0, -6.6, 1, 2.8, 1.8, 3.6, '#ffffff'], [0, -4.8, 1, 2.6, .3, 3.4, '#dfe3ea']) }), col: '#6b7280' });
  EN.cn = { name: 'Cisne negro', desc: 'Nadie lo vio venir. Vuela rápido y aguanta muchísimo.', hp: 420, spd: 1.4, gold: 60, lives: 3, fly: true, big: 1, make: () => E.bird('#1a1a20', '#2a2a33', '#1a1a20', '#e23d3d', .1, [[0, 2, 2.2, 1.4, 4.6, 1.4, '#1a1a20'], [0, 5.6, 3.2, 1.8, 1.8, 2.4, '#1a1a20'], [0, 6, 5, 1, .7, 1.4, '#e23d3d'], [.7, 6.8, 4.2, .4, .4, .2, '#ffffff'], [-.7, 6.8, 4.2, .4, .4, .2, '#ffffff']]), col: '#1a1a20' };
  V('B', { k: 'WB', name: 'Oso Bajista' });
  V('T', { k: 'WT', name: 'Toro Desbocado' });
  V('K', { k: 'WK', name: 'La Gran Recesión', desc: 'Jefe final. Si entra a la Bolsa, se acabó.' });
  V('R', { k: 'WR', name: 'El Toro Dorado', desc: 'Jefe final, igual de fuerte que La Gran Recesión. Embiste sin descanso.', make: P({ '#2a2326': '#e0a528', '#18141a': '#b9831a', '#6b5a55': '#f2c34a', '#efe6cf': '#ffe08a' }, () => E.bull(true)), col: '#e0a528' });
  // El Corporativo: office troubles; the bosses are a bear and a bull in a tie
  const tie = (z, y, col, s) => [[[0, y, z, 1.2, 2.7, .3, col], [0, y + 2.2, z + .05, 1.7, .6, .35, col], [-.95, y + 2.45, z - .05, 1.4, .6, .3, '#f4f4ee'], [.95, y + 2.45, z - .05, 1.4, .6, .3, '#f4f4ee']], s];
  V('s', { k: 'ml', name: 'Correo urgente', desc: 'Llegan en montón y nadie los quiere abrir.', hp: 30, make: () => E.mail(), col: '#f4f4ee' });
  V('g', { k: 'bk', name: 'Becario', desc: 'Corre con el café de todos. Rápido y con mucha energía.', hp: 42, spd: 1.65, make: () => E.suit({ casual: 1, short: 1, tie: 0, jacket: '#4f8dff', pants: '#2b3350', lanyard: '#e23d3d', smile: 1, item: a => a.push([0, -6.8, 1.1, 1.4, 1.8, 1.4, '#ffffff'], [0, -6.2, 1.1, 1.5, .6, 1.5, '#c79f74'], [0, -5, 1.1, 1.5, .35, 1.5, '#6b4423']) }), col: '#4f8dff' });
  V('g', { k: 'vi', name: 'Viáticos', desc: 'Si llega a Recursos Humanos, además de la vida se lleva 15 de oro.', steal: 15, hp: 44, make: () => E.suit({ jacket: '#c9a46a', pants: '#8a6a4a', tie: '#3b6fd9', shades: 1, item: a => a.push([0, -8.2, .4, 1.4, 3, 4, '#3b6fd9'], [0, -5.3, .4, .5, .5, 1.8, '#2a2d36'], [.75, -7, .4, .1, .9, 1.4, '#ffc83d']) }), col: '#c9a46a' });
  V('w', { k: 'dl', name: 'Fecha límite', desc: 'Siempre llega antes de lo que esperas. El hielo la frena.', hp: 66, spd: 2.6, make: E.clock, col: '#d9483b' });
  V('o', { k: 'br', name: 'Burócrata', desc: 'Lo protege el reglamento: para la mitad del daño de flechas y cañones. La magia y la ballesta sí le hacen daño.', make: () => E.suit({ s: .07, jacket: '#55575f', tie: '#2b3a55', glasses: 1, hair: '#6b6f7a', back: (b, L) => b.push([1.9, L + .3, 0, 2.2, 4, 3.8, '#8a8f9c'], [-1.9, L + .3, 0, 2.2, 4, 3.8, '#8a8f9c']), item: a => a.push([0, -6.4, .6, .8, 1.4, .8, '#3a2a22'], [0, -7.4, .6, 1.8, 1, 1.8, '#c0392b']) }), col: '#55575f' });
  V('b', { k: 'ch', name: 'Chisme', desc: 'Un avión de papel que vuela directo a Recursos Humanos. El cañón no lo alcanza.', hp: 48, make: () => E.plane(), col: '#ffffff' });
  V('h', { k: 'mc', name: 'Coach motivacional', desc: 'Grita frases positivas que curan a los enemigos cercanos. Elimínalo primero.', make: () => E.suit({ casual: 1, tie: 0, jacket: '#ff8a3d', pants: '#2b3350', smile: 1, headset: 1, item: a => a.push([0, -6.8, 1.4, 1.2, 1.2, 2.6, '#ffc83d'], [0, -7, 2.9, 1.8, 1.8, .4, '#ffc83d']) }), col: '#ff8a3d' });
  V('h', { k: 'rt', name: 'Responder a todos', desc: 'No cura, pero cada tanto manda dos correos urgentes nuevos.', heal: false, summon: [7, 'ml', 2], make: () => E.suit({ jacket: '#3b6fd9', tie: '#ffc83d', glasses: 1, item: a => a.push([0, -6.4, 1, .4, 2.6, 3.6, '#2a2d36'], [.25, -6.2, 1, .1, 2.2, 3.2, '#7dc4ff']) }), col: '#3b6fd9' });
  V('S', { k: 'pe', name: 'Pila de pendientes', desc: 'Al terminarla salen tres correos urgentes.', split: 3, child: 'ml', make: () => E.stack(), col: '#ffe36e' });
  V('t', { k: 'pr', name: 'Impresora atascada', desc: 'Escupe hojas atoradas que dejan tus torres sin disparar.', rockKind: 'paper', make: E.printer, col: '#c3c7cf' });
  V('B', { k: 'OB', name: 'Oso Godínez', make: P({}, () => E.bear(false), tie(6.2, 3.8, '#c0392b', .1)) });
  V('T', { k: 'TE', name: 'Toro Ejecutivo', make: P({}, () => E.bull(false), tie(6.15, 3.4, '#1f2a52', .1)) });
  V('K', { k: 'OD', name: 'El Oso Director', desc: 'Jefe final. Si llega a Recursos Humanos, se acabó.', make: P({}, () => E.bear(true), tie(6.2, 3.8, '#e8b84a', .125)) });
  V('R', { k: 'TC', name: 'Toro del Consejo', desc: 'Jefe final, igual de fuerte que El Oso Director. Embiste sin descanso.', make: P({}, () => E.bull(true), tie(6.15, 3.4, '#c0392b', .125)) });
  EN.jf = { name: 'El jefe de tu jefe', desc: 'Llega con la auditoría. Aguanta muchísimo y nada lo frena.', hp: 420, spd: 1.05, gold: 60, lives: 3, armor: .2, noslow: 1, melee: 20, big: 1, make: () => E.suit({ s: .08, jacket: '#15151a', tie: '#e8b84a', glasses: 1, hair: '#9aa0ad' }), col: '#15151a' };
  // El Asedio de Valdoro
  const armor = [[[0, 10.6, -1, 6.4, 1, 8, '#55575f'], [0, 11.6, -1, 3, .8, 6, '#3a3c44'], [0, 12.6, 7.4, 4.4, 1, 3.4, '#55575f'], [1.8, 13.6, 7.4, .6, 1.4, .6, '#8a8f9c'], [-1.8, 13.6, 7.4, .6, 1.4, .6, '#8a8f9c'], [0, 5, -1, 8.6, 3, 9, '#7a1c1c']], .1];
  V('s', { k: 'sk', name: 'Esqueleto', desc: 'Débil y lento, pero llegan en montón.', hp: 30, make: E.skeleton, col: '#e8e4d6' });
  V('g', { k: 'tr', name: 'Trasgo', desc: 'Pequeño, veloz y con casco.', hp: 46, make: P({ '#6fbf4b': '#7f8f6a', '#5aa63c': '#6a7a58', '#7a5230': '#3a3036', '#5a3d22': '#2a242a' }, E.goblin, [[[0, 13.6, 0, 7.6, 1.4, 6.8, '#55575f'], [0, 15, -.4, 1, 1.6, 4, '#8a1c1c']], .05]), col: '#7f8f6a' });
  V('g', { k: 'fa', name: 'Espectro', desc: 'Las flechas y los cañones le hacen poco daño. Usa magia o la ballesta.', hp: 52, spd: 1.2, armor: .6, melee: 0, make: E.ghost, col: '#cfd8e8' });
  V('w', { k: 'jl', name: 'Jinete de lobo', desc: 'Un trasgo montado: rápido y más duro que un lobo.', hp: 80, spd: 2.2, make: P({ '#7d8597': '#3a3638', '#a9b0c0': '#5a5458', '#5b6274': '#262224' }, E.wolf, [[[0, 6.4, -.6, 2.6, 3, 1.8, '#3a3036'], [0, 9.4, -.4, 2.4, 2.2, 2.2, '#7f8f6a'], [0, 11.4, -.4, 2.8, .7, 2.8, '#55575f'], [.6, 10.4, .75, .5, .5, .2, '#ffe14a'], [-.6, 10.4, .75, .5, .5, .2, '#ffe14a'], [1.7, 8, 1.4, .4, .4, 8, '#6b4423'], [1.7, 8, 5.6, .6, .6, 1.4, '#8a8f9c']], .06]), col: '#3a3638' });
  V('o', { k: 'oa', name: 'Orco acorazado', desc: 'Armadura negra: para la mitad del daño de flechas y cañones.', make: P({ '#4c8a3a': '#5a6b3a', [C.steel]: '#2c2a30', [C.steelD]: '#1c1a20', [C.redD]: '#5a1414', [C.red]: '#8a1c1c', '#ff3b30': '#ffcc33' }, E.orc), col: '#2c2a30' });
  V('b', { k: 'cu', name: 'Cuervo', desc: 'Vuela en bandada directo a la ciudad.', hp: 42, spd: 2.1, make: () => E.bird('#1a1a20', '#2a2a33', '#1a1a20', '#3a3a40', .06), col: '#1a1a20' });
  V('h', { k: 'nb', name: 'Brujo', desc: 'Cura a los enemigos cercanos con magia oscura. Elimínalo primero.', make: P({ '#6d3fb0': '#2a1d2e', '#4f2c85': '#1a121e', '#5a9c54': '#7f8f6a', '#efe9d6': '#d8d0c0', '#5dff8a': '#ff3b30', '#ef5b3a': '#55575f', '#ffc83d': '#55575f', '#3ad0c0': '#55575f' }, E.shaman), col: '#2a1d2e' });
  V('S', { k: 'ar', name: 'Ariete', desc: 'Lentísimo y muy blindado. Si llega a la puerta, quita 3 vidas.', hp: 330, spd: .42, armor: .45, lives: 3, split: 0, child: null, melee: 0, make: E.ram, col: '#6b4423' });
  V('t', { k: 'tg', name: 'Trol de guerra', desc: 'Con armadura. Lanza rocas que aturden tus torres.', armor: .35, make: P({ '#7f9bb5': '#6a7a6a', '#64809b': '#55625a', '#9fb6cc': '#55575f', '#6b4a2b': '#3a3036', '#5a3d22': '#2a242a' }, E.troll, [[[0, 11.6, 0, 6.4, 1, 5.8, '#55575f'], [0, 5, 2.4, 6, 3, .4, '#3a3c44']], .098]), col: '#6a7a6a' });
  V('B', { k: 'OG', name: 'Oso de guerra', make: P({ '#8a5a34': '#4a3428', '#6c4526': '#2e2018' }, () => E.bear(false), armor), col: '#4a3428' });
  V('T', { k: 'TG', name: 'Toro de guerra', make: P({ '#7a3f24': '#2a2226', '#5a2c18': '#18141a', '#c99a78': '#5a4a44' }, () => E.bull(false), [[[0, 9.6, 0, 7.6, .8, 8, '#7a1c1c'], [3.9, 5.4, 0, .4, 4.2, 8, '#7a1c1c'], [-3.9, 5.4, 0, .4, 4.2, 8, '#7a1c1c'], [0, 11, 7.6, 3.6, 1, 2.6, '#55575f']], .1]), col: '#2a2226' });
  V('K', { k: 'NG', name: 'El Nigromante', desc: 'Jefe final. Levanta esqueletos sin parar: derríbalo rápido.', roar: 0, summon: [5, 'sk', 3], make: E.necro, col: '#241a2c' });
  V('R', { k: 'DR', name: 'Dragón Carmesí', desc: 'Jefe final, igual de fuerte que El Nigromante. Vuela directo a la ciudad y su aliento de fuego aturde tus torres.', fly: true, charge: 0, spd: .5, roar: [2.6, 2.6], roarMsg: '¡El aliento del dragón aturdió tus torres!', fire: 1, make: E.dragon, col: '#7a1f1f' });
  // El Olimpo: the creatures of the Greek myths. Here the bosses are a cyclops (it stuns, like the bear) and the Minotaur (it charges, like the bull).
  const BZ = '#d19a4a', BZD = '#a8742e', BZL = '#e8c070', TAN = '#d9a982';
  V('s', { k: 'ep', name: 'Esparto', desc: 'Guerreros de hueso que brotan de los dientes de un dragón. Débiles, pero llegan en montón.', hp: 30, make: P({ '#2a2630': '#7a1c1c' }, E.skeleton, [[[0, 12.6, -.2, 7, 1.4, 6.8, BZ], [3.3, 9.8, .4, .5, 2.8, 3.4, BZ], [-3.3, 9.8, .4, .5, 2.8, 3.4, BZ], [0, 10.4, 3.2, .6, 2.2, .3, BZ], [0, 14, -.4, 1, 1.8, 5.6, '#c0392b'], [4.3, 3.4, .6, .4, 4.6, 4.6, BZ], [4.55, 5, .6, .2, 1.4, 1.4, '#c0392b']], .05]), col: BZ });
  V('g', { k: 'st', name: 'Sátiro', desc: 'Mitad cabra y pura travesura: rápido y escurridizo.', hp: 42, spd: 1.65, make: P({ '#6fbf4b': TAN, '#5aa63c': '#c08a66', '#7a5230': TAN, '#5a3d22': '#6b4423', '#ffe14a': '#ffffff', '#200': '#111111' }, E.goblin, [[[2.2, 13.6, 0, .9, 1.9, .9, '#efe6cf'], [-2.2, 13.6, 0, .9, 1.9, .9, '#efe6cf'], [2.4, 15.3, -.5, .7, .8, .7, '#c9b48a'], [-2.4, 15.3, -.5, .7, .8, .7, '#c9b48a'], [0, 7, 3.2, 1.8, 1.5, .5, '#6b4423'], [0, 13.6, -.6, 5, .7, 4.6, '#6b4423'], [0, 2.4, 0, 6.3, 1, 3.7, '#6b4423']], .05]), col: TAN });
  V('w', { k: 'ce', name: 'Centauro', desc: 'Galopa a toda velocidad y aguanta más que un lobo. El hielo lo frena.', hp: 82, spd: 2.3, make: () => E.centaur(), col: '#8a5a34' });
  V('w', { k: 'cb', name: 'Cerbero', desc: 'El perro de tres cabezas se escapó del inframundo. Rapidísimo.', hp: 68, spd: 2.6, sc: 1.1, make: P({ '#7d8597': '#33292c', '#a9b0c0': '#4d3f42', '#5b6274': '#1e1719', '#ffd23d': '#ff3b30' }, E.wolf, [[[3.1, 4.2, 4.8, 2.6, 2.8, 3, '#33292c'], [3.1, 4.2, 6.9, 1.6, 1.4, 1.4, '#4d3f42'], [3.1, 5, 7.6, .8, .6, .4, '#111111'], [3.9, 5.8, 6.35, .6, .6, .2, '#ff3b30'], [2.3, 5.8, 6.35, .6, .6, .2, '#ff3b30'], [3.1, 7, 4.4, 1.8, 1.2, .9, '#1e1719'],
    [-3.1, 4.2, 4.8, 2.6, 2.8, 3, '#33292c'], [-3.1, 4.2, 6.9, 1.6, 1.4, 1.4, '#4d3f42'], [-3.1, 5, 7.6, .8, .6, .4, '#111111'], [-3.9, 5.8, 6.35, .6, .6, .2, '#ff3b30'], [-2.3, 5.8, 6.35, .6, .6, .2, '#ff3b30'], [-3.1, 7, 4.4, 1.8, 1.2, .9, '#1e1719'], [0, 3.4, 3.4, 5, .9, 1, '#c0392b']], .06]), col: '#33292c' });
  V('o', { k: 'hp', name: 'Hoplita', desc: 'Su escudo y su coraza de bronce paran la mitad del daño de flechas y cañones. La magia y la ballesta los atraviesan.', make: P({ '#4c8a3a': TAN, [C.steel]: BZ, [C.steelD]: BZD, '#4a4f5c': TAN, '#2c2f38': '#8a5a32', '#efe6cf': BZL, '#ff3b30': '#111111', '#fff': TAN, [C.redD]: '#c0392b', [C.stL]: '#e9ebef' }, E.orc), col: BZ });
  V('b', { k: 'ha', name: 'Arpía', desc: 'Vuela directo al templo. El cañón no la alcanza.', hp: 50, spd: 1.95, make: () => E.bird('#7a4a6a', '#56324c', TAN, '#c08a66', .075, [[0, 4, 2.9, 2.6, .8, 2.8, '#2a2019'], [0, 2, 1.9, 2.6, 2.2, .5, '#2a2019'], [0, 2.1, 4.32, 1, .3, .1, '#7a3a30'], [.8, -1.2, .4, .5, 1.2, .5, '#e8a94a'], [-.8, -1.2, .4, .5, 1.2, .5, '#e8a94a'], [.8, -1.4, 1, .5, .4, 1, '#e8a94a'], [-.8, -1.4, 1, .5, .4, 1, '#e8a94a']]), col: '#7a4a6a' });
  V('h', { k: 'or', name: 'Oráculo', desc: 'Sus profecías curan a los enemigos cercanos. Elimínalo primero.', make: P({ '#6d3fb0': '#f1ece0', '#4f2c85': '#d8cfb8', '#5a9c54': TAN, '#ef5b3a': '#3fae4a', '#ffc83d': '#6fd06a', '#3ad0c0': '#3fae4a', '#5dff8a': '#7fe0ff' }, E.shaman), col: '#f1ece0' });
  V('h', { k: 'md', name: 'Medusa', desc: 'No cura: su mirada convierte en piedra a tus torres por un rato. Derríbala antes de que se acerque.', heal: false, rock: true, rockKind: 'gaze', hp: 150, make: () => E.gorgon(), col: '#2f7a5a' });
  V('S', { k: 'hy', name: 'Hidra', desc: 'Al caer, sus tres cabezas siguen adelante como serpientes.', child: 'sp', make: () => E.hydra(), col: '#2f8f6a' });
  V('s', { k: 'sp', name: 'Serpiente', desc: 'Una cabeza de la hidra que no se rinde. Rápida y frágil.', hp: 24, spd: 1.45, make: () => E.serpent(), col: '#2f8f6a' });
  V('t', { k: 'ta', name: 'Talos', desc: 'El gigante de bronce. Muy blindado, y lanza rocas que aturden tus torres.', armor: .4, make: P({ '#7f9bb5': '#c98a3a', '#64809b': '#a06a24', '#9fb6cc': '#e0a850', '#6b4a2b': '#a06a24', '#3a2b20': BZL, '#5a3d22': '#7a4a1c', '#ffe14a': '#7fe0ff', '#fff': BZL }, E.troll), col: '#c98a3a' });
  V('B', { k: 'CI', name: 'Cíclope', art: 'el ', desc: 'Jefe. Su pisotón hace temblar el suelo y aturde las torres cercanas.', roarMsg: '¡El pisotón del cíclope aturdió tus torres!', make: () => E.cyclops(false), col: '#d6a57e' });
  V('T', { k: 'MI', name: 'Minotauro', art: 'el ', desc: 'Jefe. Cada tanto embiste y corre tres veces más rápido. Mientras embiste, nada lo frena.', make: () => E.minotaur(false), col: '#7a4a2c' });
  V('K', { k: 'PF', name: 'Polifemo', desc: 'Jefe final: el rey de los cíclopes. Si entra al templo, se acabó.', roarMsg: '¡El pisotón de Polifemo aturdió tus torres!', make: () => E.cyclops(true), col: '#b98562' });
  V('R', { k: 'AS', name: 'Asterión', desc: 'Jefe final: el Minotauro del laberinto, igual de fuerte que Polifemo. Embiste sin descanso.', make: () => E.minotaur(true), col: '#2a2326' });
  EN.qm = { name: 'Quimera', desc: 'Salió de la caja de Pandora: león, cabra y serpiente a la vez. Aguanta muchísimo y nada la frena.', hp: 420, spd: 1.05, gold: 60, lives: 3, armor: .2, noslow: 1, melee: 20, big: 1, sc: .8,
    make: P({ '#8a5a34': '#d9a040', '#6c4526': '#a8742e', '#d2a070': '#f0d090' }, () => E.bear(false), [[[0, 5.6, 5.4, 8.6, 7.8, 2.2, '#8a4a1c'], [0, 12.4, 6.6, 5, 1.2, 3, '#8a4a1c'], [0, 11.7, -2, 2.6, 3, 2.8, '#e9e2d2'], [0, 11.9, -.3, 1.4, 1.4, 1, '#d8cdb6'], [.9, 14.7, -2.4, .5, 1.8, .5, '#55575f'], [-.9, 14.7, -2.4, .5, 1.8, .5, '#55575f'], [0, 10.6, -.6, .8, 1.2, .5, '#e9e2d2'],
      [0, 8, -7.4, 1.3, 4.8, 1.3, '#3fae4a'], [0, 12.8, -6.9, 1.7, 1.5, 2.6, '#3fae4a'], [.6, 13.8, -5.7, .4, .4, .2, '#ffe14a'], [-.6, 13.8, -5.7, .4, .4, .2, '#ffe14a']], .1]), col: '#d9a040' };
  // Bolivia (La Paz and Cochabamba): the traffic comes out to block; the bosses are the Andean bear and the bull of the Waca Waca dance
  const AGU = '#e0389a';
  const juk = king => { const CR = '#e8d4a8', b = [[1.8, 9.5, 10.02, 2.3, 2.5, .1, CR], [-1.8, 9.5, 10.02, 2.3, 2.5, .1, CR], [0, 9.7, 10.02, 1.4, 1, .1, CR]];
    if (king) b.push([0, 10.5, -1.2, 8.7, .7, 8.6, '#c0392b'], [0, 10.55, -3.6, 8.8, .7, 1, '#ffd23d'], [0, 10.55, -1.6, 8.8, .7, 1, '#3fae4a'], [0, 10.55, .4, 8.8, .7, .9, '#3b6fd9'], [4.2, 6.6, -1.2, .4, 4, 8.6, '#c0392b'], [-4.2, 6.6, -1.2, .4, 4, 8.6, '#c0392b'], [4.25, 6.2, -1.2, .4, .6, 8.6, '#ffd23d'], [-4.25, 6.2, -1.2, .4, .6, 8.6, '#ffd23d']);
    else b.push([0, 12.5, 7.4, 7.2, 1.5, 4.6, '#d9483b'], [0, 12.5, 7.4, 7.4, .5, 4.8, '#ffd23d'], [0, 13.2, 7.4, 7.3, .3, 4.7, '#3fae4a'], [0, 14, 7.4, 3.6, 1, 2.8, '#d9483b'], [0, 15, 7.4, 1.6, .9, 1.4, '#3b6fd9'], [0, 15.9, 7.4, 1, 1, 1, '#ffffff'], [3.75, 9.4, 7.2, .5, 3.2, 2.6, '#d9483b'], [-3.75, 9.4, 7.2, .5, 3.2, 2.6, '#d9483b'], [3.75, 8, 7.2, .5, 1.4, .6, '#ffd23d'], [-3.75, 8, 7.2, .5, 1.4, .6, '#ffd23d']);
    return [b, king ? .125 : .1]; };
  const waca = king => { const b = [[0, 9.25, -4.6, 7.5, .65, .9, '#ffd23d'], [0, 9.25, -3, 7.5, .65, .9, '#3fae4a'], [0, 9.25, -1.4, 7.5, .65, .9, '#3b6fd9'], [3.8, 5.2, -3, .45, .7, 5.6, '#ffd23d'], [-3.8, 5.2, -3, .45, .7, 5.6, '#ffd23d'], [4.4, 11.4, 7.6, 1.4, .5, 1.3, '#ffd23d'], [-4.4, 11.4, 7.6, 1.4, .5, 1.3, '#3fae4a'], [4.4, 12.3, 7.6, 1.3, .4, 1.2, '#e23d3d'], [-4.4, 12.3, 7.6, 1.3, .4, 1.2, '#e23d3d'], [0, 3.2, 9.4, 1.4, 1.4, 1, '#ffc83d']];
    if (!king) b.push([0, 9.2, -3, 7.4, .6, 5.6, AGU], [3.75, 5.8, -3, .4, 3.4, 5.6, AGU], [-3.75, 5.8, -3, .4, 3.4, 5.6, AGU], [0, 10.9, 8.7, 1.5, 1, 1, '#ffd23d'], [1.4, 10.8, 8.7, 1, .8, .9, AGU], [-1.4, 10.8, 8.7, 1, .8, .9, '#3fae4a']);
    return [b, king ? .125 : .1]; };
  V('s', { k: 'pb', name: 'Piedra de bloqueo', desc: 'Lenta y cabezona. Nunca bloquea sola: llegan en montón.', hp: 30, make: () => E.piedra(), col: '#8a8f9c' });
  V('s', { k: 'pa', name: 'Pasajero apurado', desc: 'Va tarde y no piensa esperar. Rápido y frágil.', hp: 24, spd: 1.5, make: () => E.suit({ s: .05, casual: 1, tie: 0, jacket: '#e8a020', pants: '#2b3350', back: (b, L) => b.push([0, L + .6, -2.6, 4.4, 4.2, 1.8, '#3b6fd9'], [0, L + 3.4, -3.55, 2.6, .6, .2, '#ffd23d']), item: a => a.push([0, -8.2, .4, 1.2, 3, 3.6, '#c0392b'], [0, -5.3, .4, .4, .5, 1.4, '#2a2d36']) }), col: '#e8a020' });
  V('g', { k: 'lz', name: 'Llama', desc: 'Se escapó de la feria con todo y aguayo. Rápida y escurridiza: salta por encima de tus bloqueos.', leap: 1, hp: 42, spd: 1.6, make: () => E.llama(), col: '#f1e8d8' });
  V('g', { k: 'tm', name: 'Tramitador', desc: 'Si llega a la terminal, además de la vida te cobra 10 de oro «por agilizar el trámite».', steal: 10, hp: 38, make: () => E.suit({ jacket: '#6b5a44', pants: '#3a3026', tie: '#1f8a4c', glasses: 1, item: a => a.push([0, -7.8, .8, .5, 3, 3.8, '#e8c24a'], [.3, -7.4, .8, .1, 2.4, 3.2, '#ffffff'], [.38, -6.2, .8, .1, .5, 1.4, '#c0392b']) }), col: '#6b5a44' });
  V('w', { k: 'tq', name: 'Trufi', desc: 'Se mete por donde sea y jamás frena. Muy rápido, pero el hielo y un buen bloqueo sí lo paran.', hp: 58, spd: 2.15, make: () => E.trufi(), col: '#2f9a5a' });
  V('w', { k: 'mn', name: 'Minibús', desc: 'Con el voceador colgado de la puerta. Rápido y más duro que un trufi.', hp: 80, spd: 1.9, make: () => E.minibus(), col: '#3b6fd9' });
  V('o', { k: 'mo', name: 'Micro', desc: 'Viejito pero de puro fierro: para la mitad del daño de flechas y cañones. La magia y la ballesta sí le hacen daño.', make: () => E.micro(), col: '#2f6fd9' });
  V('b', { k: 'pm', name: 'Paloma', desc: 'De las que llenan la plaza. Vuela directo a la terminal y el cañón no la alcanza.', hp: 44, spd: 1.8, make: () => E.bird('#8a8f9c', '#6b7280', '#55575f', '#e8a94a', .062, [[0, .6, 2.2, 2.4, 1.6, 1.2, '#3fae8a'], [0, 1, -3.9, 2.3, .5, 1.4, '#2a2d36']]), col: '#8a8f9c' });
  V('b', { k: 'cd', name: 'Cóndor', desc: 'Baja planeando de la cordillera: más lento que la paloma, pero aguanta mucho más.', hp: 62, spd: 1.25, make: () => E.bird('#1a1a20', '#2a2a33', '#e2a6a0', '#efe6cf', .1, [[0, 1.2, 2.2, 3, 1, 1.3, '#ffffff'], [0, 4, 3, 1.2, .6, 1.6, '#b8706a']]), col: '#1a1a20' });
  V('h', { k: 'dg', name: 'Dirigente', desc: 'Con su megáfono les da ánimo a los enemigos cercanos y los cura, y si llega a un bloqueo tuyo lo levanta en un momento. Elimínalo primero.', siege: 45, make: () => E.suit({ casual: 1, tie: 0, jacket: '#c0392b', pants: '#2b3350', back: (b, L, y) => b.push([0, y + 5.6, .4, 7.5, 1.3, 6.8, '#1f8a4c'], [0, y + 5.6, 3.9, 6, .4, 1.6, '#17693a'], [0, L + 1.2, 1.76, 6.1, .5, .1, '#ffd23d']), item: a => a.push([0, -6.6, 1.2, 1.4, 1.4, 2, '#f4f4ee'], [0, -7.1, 3.1, 2.6, 2.6, 2, '#e23d3d'], [0, -6.9, 4.15, 2, 2, .2, '#f4f4ee'], [0, -8.2, 1, .7, 1.8, .7, '#2a2d36']) }), col: '#c0392b' });
  V('h', { k: 'vc', name: 'Voceador', desc: 'No cura, pero cada tanto grita la ruta y llegan dos pasajeros apurados.', heal: false, summon: [7, 'pa', 2], make: () => E.suit({ casual: 1, short: 1, tie: 0, jacket: '#3b6fd9', pants: '#3a3026', smile: 1, back: (b, L, y) => b.push([0, y + 5.6, .4, 7.5, 1.3, 6.8, '#e8a020'], [0, y + 5.6, 3.9, 6, .4, 1.6, '#b9781a']), item: a => a.push([0, -6.2, .8, .3, 2.4, 3.4, '#ffffff'], [.2, -5.4, .8, .1, .6, 2.6, '#e23d3d'], [.2, -4.6, .8, .1, .4, 2.6, '#2a2d36']) }), col: '#3b6fd9' });
  V('S', { k: 'fl', name: 'Flota', desc: 'El bus de viaje entre La Paz y Cochabamba. Al pararlo se bajan cuatro pasajeros apurados.', split: 4, child: 'pa', make: () => E.flota(), col: '#c0392b' });
  V('t', { k: 'vq', name: 'Volqueta', desc: 'Descarga piedras sobre tus torres y las deja bloqueadas un rato.', make: () => E.truck(true), col: '#e8a020' });
  V('B', { k: 'JK', name: 'Oso Jukumari', art: 'el ', desc: 'Jefe. El oso de anteojos de los Andes, con su chulo bien puesto. Su rugido aturde las torres cercanas.', make: P({ '#8a5a34': '#262022', '#6c4526': '#151113', '#d2a070': '#e8d4a8' }, () => E.bear(false), juk(false)), col: '#262022' });
  V('T', { k: 'WW', name: 'Toro Waca Waca', art: 'el ', desc: 'Jefe. Baila, toma vuelo y embiste tres veces más rápido. Mientras embiste, nada lo frena.', make: P({}, () => E.bull(false), waca(false)), col: AGU });
  V('K', { k: 'JG', name: 'El Gran Jukumari', desc: 'Jefe final. Si entra a la terminal, se acabó el viaje.', make: P({ '#3f2c25': '#1c1719', '#2b1d18': '#0f0c0d', '#8a6f5c': '#e8d4a8' }, () => E.bear(true), juk(true)), col: '#1c1719' });
  V('R', { k: 'WG', name: 'El Gran Waca Waca', desc: 'Jefe final, igual de fuerte que El Gran Jukumari. Embiste sin descanso.', make: P({ [C.red]: AGU, [C.redD]: '#b82a7a' }, () => E.bull(true), waca(true)), col: AGU });
  EN.cm = { name: 'Camión de alto tonelaje', desc: 'Llega con el bloqueo nacional. Aguanta muchísimo y nada lo frena.', hp: 420, spd: 1.05, gold: 60, lives: 3, armor: .2, noslow: 1, melee: 20, big: 1, make: () => E.truck(false), col: '#3b6fd9' };
  // How the market behaves on Wall Street. It is announced before each wave and lasts until that wave ends.
  const MARKET = G.MARKET = {
    flat: { key: 'flat', name: 'Lateral', desc: 'Sin cambios.', gold: 1, spd: 1, hp: 1, cost: 1, quiet: 1, tone: '' },
    bull: { key: 'bull', name: 'Alcista', desc: '+30% de oro por enemigo, pero corren 12% más rápido.', gold: 1.3, spd: 1.12, hp: 1, cost: 1, tone: 'up' },
    bear: { key: 'bear', name: 'Bajista', desc: 'Torres y mejoras 20% más baratas, pero los enemigos aguantan 20% más.', gold: 1, spd: 1, hp: 1.2, cost: .8, tone: 'down' },
    bubble: { key: 'bubble', name: 'Euforia', desc: '+50% de oro por enemigo. Dicen que esta vez es diferente…', gold: 1.5, spd: 1.1, hp: 1, cost: 1, rush: 'crash', tone: 'hot' },
    crash: { key: 'crash', name: 'Crash', desc: 'La burbuja reventó: enemigos más rápidos y más duros.', gold: 1, spd: 1.25, hp: 1.15, cost: 1, alarm: 1, tone: 'alarm' },
    // El Corporativo: the office mood of each wave (fire = how fast the towers shoot)
    dia: { key: 'dia', day: 1, quiet: 1, name: 'Día normal', desc: 'Nada fuera de lo común. Por ahora.', gold: 1, spd: 1, hp: 1, cost: 1, tone: '' },
    lunes: { key: 'lunes', day: 1, name: 'Lunes', desc: 'Todos llegan de malas: enemigos 15% más lentos, pero aguantan 20% más.', gold: 1, spd: .85, hp: 1.2, cost: 1, tone: 'down' },
    viernes: { key: 'viernes', day: 1, name: 'Viernes', desc: 'Todos se quieren ir temprano: enemigos 15% más rápidos y +25% de oro.', gold: 1.25, spd: 1.15, hp: 1, cost: 1, tone: 'up' },
    quincena: { key: 'quincena', day: 1, name: 'Quincena', desc: '¡Cayó el pago! +40% de oro por enemigo.', gold: 1.4, spd: 1, hp: 1, cost: 1, tone: 'up' },
    cafe: { key: 'cafe', day: 1, name: 'Café recién hecho', desc: 'Tus torres disparan 25% más rápido.', gold: 1, spd: 1, hp: 1, cost: 1, fire: 1.25, tone: 'up' },
    sincafe: { key: 'sincafe', day: 1, name: 'Se acabó el café', desc: 'Tus torres disparan 20% más lento. Nadie está de humor.', gold: 1, spd: 1, hp: 1, cost: 1, fire: .8, tone: 'down' },
    home: { key: 'home', day: 1, name: 'Home office', desc: 'Torres y mejoras 25% más baratas, pero disparan 10% más lento.', gold: 1, spd: 1, hp: 1, cost: .75, fire: .9, tone: 'down' },
    cierre: { key: 'cierre', day: 1, name: 'Cierre de mes', desc: '+50% de oro por enemigo. Dicen que esta vez sí cierran a tiempo…', gold: 1.5, spd: 1.1, hp: 1, cost: 1, rush: 'auditoria', tone: 'hot' },
    auditoria: { key: 'auditoria', day: 1, alarm: 1, name: '¡Auditoría!', desc: 'Llegó la auditoría sorpresa: enemigos más rápidos y más duros.', gold: 1, spd: 1.25, hp: 1.15, cost: 1, tone: 'alarm' },
    // Hora de salida: the two surprises of the office. That map has no market: it sets them itself for one wave (mapa-oficina.js)
    entrega: { key: 'entrega', day: 1, proper: 1, alarm: 1, name: '¡Se adelantó la entrega!', desc: 'Siempre sí era para hoy: enemigos más rápidos y más duros, pero +50% de oro.', gold: 1.5, spd: 1.25, hp: 1.15, cost: 1, tone: 'alarm' },
    dueno: { key: 'dueno', day: 1, proper: 1, name: '¡Viene el dueño!', desc: 'Todos corren para que los vean trabajando: los enemigos y también tus torres.', gold: 1, spd: 1.35, hp: 1, cost: 1, fire: 1.25, tone: 'hot' },
    // El Olimpo: the mood of the gods on each wave
    calma: { key: 'calma', day: 1, proper: 1, quiet: 1, name: 'Los dioses duermen', desc: 'Nadie se mete. Un día normal en el Olimpo.', gold: 1, spd: 1, hp: 1, cost: 1, tone: '' },
    atenea: { key: 'atenea', day: 1, proper: 1, name: 'Favor de Atenea', desc: 'La diosa de la estrategia está de su lado: tus torres disparan 25% más rápido.', gold: 1, spd: 1, hp: 1, cost: 1, fire: 1.25, tone: 'up' },
    hermes: { key: 'hermes', day: 1, proper: 1, name: 'Prisa de Hermes', desc: 'Sandalias con alas para todos: enemigos 15% más rápidos y +25% de oro.', gold: 1.25, spd: 1.15, hp: 1, cost: 1, tone: 'up' },
    hefesto: { key: 'hefesto', day: 1, proper: 1, name: 'Fragua de Hefesto', desc: 'Torres y mejoras 25% más baratas, pero disparan 10% más lento.', gold: 1, spd: 1, hp: 1, cost: .75, fire: .9, tone: 'down' },
    dionisio: { key: 'dionisio', day: 1, proper: 1, name: 'Fiesta de Dionisio', desc: 'Todos vienen de la fiesta: enemigos 15% más lentos, pero aguantan 20% más.', gold: 1, spd: .85, hp: 1.2, cost: 1, tone: 'down' },
    midas: { key: 'midas', day: 1, proper: 1, name: 'Toque de Midas', desc: 'Todo lo que cae se vuelve oro: +40% de oro por enemigo.', gold: 1.4, spd: 1, hp: 1, cost: 1, tone: 'up' },
    hades: { key: 'hades', day: 1, proper: 1, name: 'Sombra de Hades', desc: 'Tus torres disparan 20% más lento. Hasta el sol se escondió.', gold: 1, spd: 1, hp: 1, cost: 1, fire: .8, tone: 'down' },
    pandora: { key: 'pandora', day: 1, proper: 1, name: 'La caja de Pandora', desc: '+50% de oro por enemigo. Alguien la dejó mal cerrada…', gold: 1.5, spd: 1.1, hp: 1, cost: 1, rush: 'caja', tone: 'hot' },
    caja: { key: 'caja', day: 1, proper: 1, alarm: 1, name: '¡Se abrió la caja!', desc: 'Se escaparon todos los males: enemigos más rápidos y más duros.', gold: 1, spd: 1.25, hp: 1.15, cost: 1, tone: 'alarm' },
    // Bolivia: what the day is like in La Paz and Cochabamba
    tranqui: { key: 'tranqui', day: 1, quiet: 1, name: 'Día tranquilo', desc: 'Ni marchas ni desvíos. Un día normal (raro, pero pasa).', gold: 1, spd: 1, hp: 1, cost: 1, tone: '' },
    feria: { key: 'feria', day: 1, name: 'Día de feria', desc: 'Todo el mundo salió a comprar: +40% de oro por enemigo.', gold: 1.4, spd: 1, hp: 1, cost: 1, tone: 'up' },
    api: { key: 'api', day: 1, name: 'Api con pastel', desc: 'Desayuno de campeones: tus torres disparan 25% más rápido.', gold: 1, spd: 1, hp: 1, cost: 1, fire: 1.25, tone: 'up' },
    almuerzo: { key: 'almuerzo', day: 1, name: 'Almuerzo completo', desc: 'Sopa, segundo y postre: tus torres disparan 20% más lento. Da sueñito.', gold: 1, spd: 1, hp: 1, cost: 1, fire: .8, tone: 'down' },
    surazo: { key: 'surazo', day: 1, name: 'Surazo', desc: 'Llegó el frío: enemigos 15% más lentos, pero bien abrigados aguantan 20% más.', gold: 1, spd: .85, hp: 1.2, cost: 1, tone: 'down' },
    rebaja: { key: 'rebaja', day: 1, name: '¿Rebajita, caserita?', desc: 'Torres y mejoras 25% más baratas, pero disparan 10% más lento.', gold: 1, spd: 1, hp: 1, cost: .75, fire: .9, tone: 'down' },
    horapico: { key: 'horapico', day: 1, name: 'Hora pico', desc: 'Todos apurados: enemigos 15% más rápidos y +25% de oro.', gold: 1.25, spd: 1.15, hp: 1, cost: 1, tone: 'up' },
    rumor: { key: 'rumor', day: 1, name: 'Rumor de paro', desc: '+50% de oro por enemigo. Dicen que los choferes van a bloquear…', gold: 1.5, spd: 1.1, hp: 1, cost: 1, rush: 'paro', tone: 'hot' },
    paro: { key: 'paro', day: 1, alarm: 1, name: '¡Bloqueo nacional!', desc: 'Nadie pasa… menos ellos: enemigos más rápidos y más duros.', gold: 1, spd: 1.25, hp: 1.15, cost: 1, tone: 'alarm' },
    // Los Cabos: the beach day of each wave
    sol: { key: 'sol', day: 1, quiet: 1, name: 'Día de sol', desc: 'Ni una nube. Un día normal en la playa.', gold: 1, spd: 1, hp: 1, cost: 1, tone: '' },
    brisa: { key: 'brisa', day: 1, name: 'Brisa del mar', desc: 'Fresquecito: tus torres disparan 25% más rápido.', gold: 1, spd: 1, hp: 1, cost: 1, fire: 1.25, tone: 'up' },
    calor: { key: 'calor', day: 1, name: 'Calor de 40 °C', desc: 'Tus torres disparan 20% más lento. Nadie se quiere mover de la sombra.', gold: 1, spd: 1, hp: 1, cost: 1, fire: .8, tone: 'down' },
    happy: { key: 'happy', day: 1, name: 'Happy hour', desc: 'Dos por uno: enemigos 15% más lentos, pero aguantan 20% más.', gold: 1, spd: .85, hp: 1.2, cost: 1, tone: 'down' },
    crucero: { key: 'crucero', day: 1, name: 'Llegó un crucero', desc: 'Miles de turistas con dólares: +40% de oro por enemigo.', gold: 1.4, spd: 1, hp: 1, cost: 1, tone: 'up' },
    baja: { key: 'baja', day: 1, name: 'Temporada baja', desc: 'Torres y mejoras 25% más baratas, pero disparan 10% más lento.', gold: 1, spd: 1, hp: 1, cost: .75, fire: .9, tone: 'down' },
    finde: { key: 'finde', day: 1, name: 'Fin de semana largo', desc: 'Se llenó la playa: enemigos 15% más rápidos y +25% de oro.', gold: 1.25, spd: 1.15, hp: 1, cost: 1, tone: 'up' },
    olas: { key: 'olas', day: 1, name: 'Olas perfectas', desc: '+50% de oro por enemigo. Los surfistas dicen que hoy viene la buena…', gold: 1.5, spd: 1.1, hp: 1, cost: 1, rush: 'marejada', tone: 'hot' },
    marejada: { key: 'marejada', day: 1, alarm: 1, name: '¡Marejada!', desc: 'Llegó la ola grande: enemigos más rápidos y más duros.', gold: 1, spd: 1.25, hp: 1.15, cost: 1, tone: 'alarm' }
  };
  // What pours out when a bubble bursts (Wall Street), the month does not close in time (El Corporativo) or the perfect waves bring the swell (Los Cabos).
  const RUSH = {
    crash: { title: ['¡CRASH!', 'La burbuja reventó'], fast: 'oz', mid: 'be', big: 'cn' },
    auditoria: { title: ['¡AUDITORÍA!', 'Nadie cerró a tiempo'], fast: 'ml', mid: 'dl', big: 'jf' },
    marejada: { title: ['¡MAREJADA!', 'Llegó la ola grande'], fast: 'cg', mid: 'mz', big: 'ol' },
    caja: { title: ['¡SE ABRIÓ LA CAJA!', 'Pandora no aguantó la curiosidad'], fast: 'ep', mid: 'cb', big: 'qm' },
    paro: { title: ['¡BLOQUEO NACIONAL!', 'Nadie pasa… menos ellos'], fast: 'pb', mid: 'tq', big: 'cm' }
  };
  // How each kind of map picks the mood of a wave: the first one, the risky one, two fixed ones and the odds of the rest.
  const MOODS = {
    stock: { first: 'flat', hot: 'bubble', w10: 'bear', w20: 'bear', pick: [[.36, 'bull'], [.72, 'bear'], [1, 'flat']] },
    office: { first: 'dia', hot: 'cierre', w10: 'lunes', w20: 'home', pick: [[.2, 'viernes'], [.35, 'quincena'], [.5, 'cafe'], [.62, 'sincafe'], [.74, 'lunes'], [.86, 'home'], [1, 'dia']] },
    beach: { first: 'sol', hot: 'olas', w10: 'happy', w20: 'baja', pick: [[.2, 'finde'], [.35, 'crucero'], [.5, 'brisa'], [.62, 'calor'], [.74, 'happy'], [.86, 'baja'], [1, 'sol']] },
    gods: { first: 'calma', hot: 'pandora', w10: 'dionisio', w20: 'hefesto', pick: [[.2, 'hermes'], [.35, 'midas'], [.5, 'atenea'], [.62, 'hades'], [.74, 'dionisio'], [.86, 'hefesto'], [1, 'calma']] },
    bolivia: { first: 'tranqui', hot: 'rumor', w10: 'surazo', w20: 'rebaja', pick: [[.2, 'horapico'], [.35, 'feria'], [.5, 'api'], [.62, 'almuerzo'], [.74, 'surazo'], [.86, 'rebaja'], [1, 'tranqui']] }
  };
  G.marketAt = n => {
    const p = S.plan; if (!p) return MARKET.flat;
    if (!p[n]) {
      let seed = S.seed + n * 7919; seed = (seed * 16807) % 2147483647; const r = seed / 2147483647, late = n % 6 === 1 && n > 20, md = MOODS[S.map.market] || MOODS.stock;
      p[n] = late ? md.hot : md.pick.find(q => r < q[0])[1];
    }
    return MARKET[p[n]];
  };
  function setMarket(m) { S.mk = m; if (G.mapFx && G.mapFx.market) G.mapFx.market(m.key); ui('market', m); }
  const costMul = () => (S.mk ? S.mk.cost : 1) * (S.mod ? S.mod.cost : 1);
  G.cost = type => Math.round(TW[type].cost * costMul() / 5) * 5;
  // [type, count, gap in seconds, start delay, lane]
  const WAVES = G.WAVES = [
    [['s', 8, 1.3, 0, 'N']],
    [['s', 8, 1.0, 0, 'N'], ['g', 5, 1.0, 7, 'N']],
    [['g', 8, .9, 0, 'S'], ['s', 6, 1.0, 4, 'S']],
    [['s', 10, .9, 0, 'N'], ['g', 8, .9, 2, 'S']],
    [['w', 6, .8, 0, 'N'], ['s', 12, .8, 3, 'S'], ['g', 6, .8, 10, 'N']],
    [['o', 3, 3, 0, 'N'], ['g', 10, .7, 2, 'S'], ['s', 10, .7, 8, 'N']],
    [['b', 8, .9, 0, 'N'], ['w', 8, .7, 3, 'S'], ['g', 10, .7, 9, 'N']],
    [['o', 4, 2.5, 0, 'N'], ['h', 2, 4, 2, 'N'], ['s', 14, .6, 4, 'S'], ['b', 6, .9, 12, 'S']],
    [['S', 3, 3.5, 0, 'S'], ['w', 12, .6, 2, 'N'], ['o', 4, 2.5, 8, 'S'], ['b', 8, .8, 14, 'N']],
    [['g', 14, .6, 0, 'N'], ['g', 14, .6, 0, 'S'], ['B', 1, 0, 6, 'N'], ['o', 4, 2.5, 10, 'S']],
    [['o', 7, 2, 0, 'N'], ['o', 6, 2, 2, 'S'], ['h', 2, 5, 5, 'S'], ['w', 10, .6, 12, 'N']],
    [['b', 12, .7, 0, 'N'], ['b', 12, .7, 2, 'S'], ['w', 12, .5, 8, 'N'], ['S', 3, 3, 10, 'S']],
    [['t', 2, 6, 0, 'N'], ['s', 20, .45, 2, 'S'], ['g', 16, .5, 6, 'N'], ['h', 2, 4, 10, 'S']],
    [['S', 5, 2.5, 0, 'N'], ['S', 5, 2.5, 1, 'S'], ['h', 3, 4, 4, 'N'], ['o', 6, 2, 10, 'S']],
    [['w', 16, .45, 0, 'N'], ['w', 16, .45, 1, 'S'], ['o', 6, 2, 6, 'N'], ['T', 1, 0, 6, 'S'], ['b', 10, .7, 14, 'N']],
    [['t', 3, 5, 0, 'S'], ['o', 10, 1.6, 0, 'N'], ['b', 14, .6, 6, 'S'], ['h', 3, 4, 8, 'N'], ['g', 20, .4, 12, 'S']],
    [['o', 12, 1.5, 0, 'N'], ['h', 4, 3.5, 2, 'N'], ['S', 7, 2.2, 0, 'S'], ['w', 16, .5, 10, 'S'], ['t', 2, 6, 12, 'N']],
    [['b', 20, .5, 0, 'N'], ['b', 20, .5, 1, 'S'], ['t', 3, 5, 4, 'N'], ['g', 28, .35, 6, 'S'], ['o', 8, 1.6, 14, 'S']],
    [['o', 10, 1.4, 0, 'N'], ['o', 9, 1.4, 1, 'S'], ['t', 2, 6, 3, 'N'], ['t', 2, 6, 5, 'S'], ['h', 3, 4, 6, 'N'], ['w', 20, .4, 14, 'S'], ['S', 5, 2, 16, 'N']],
    [['g', 24, .4, 0, 'N'], ['w', 20, .45, 2, 'S'], ['o', 10, 1.5, 8, 'N'], ['K', 1, 0, 10, 'N'], ['R', 1, 0, 10, 'S'], ['h', 4, 3, 10, 'S'], ['t', 3, 5, 14, 'S'], ['b', 16, .6, 16, 'N']]
  ];
  const DIFF = G.DIFF = {
    easy: { name: 'Fácil', hp: .8, spd: 1, lives: 25, gold: 300, bounty: 1.1 },
    normal: { name: 'Normal', hp: 1, spd: 1, lives: 20, gold: 250, bounty: 1 },
    hard: { name: 'Difícil', hp: 1.3, spd: 1.08, lives: 12, gold: 230, bounty: .95 }
  };
  // How many waves a map has (twenty, unless it brings its own). In the rules, 20 means «all of them».
  G.fullWaves = m => m && m.kit && m.kit.waves ? m.kit.waves.length : WAVES.length;
  const maxWaves = (n, m) => n === undefined || n === 20 ? G.fullWaves(m) : n;
  G.waveMul = w => (1 + .12 * (w - 1)) * Math.pow(1.04, w - 1);
  function waveGroups(n) {
    const m = S.map || G.map, sw = m.swap || {}, single = !m.paths.S;
    const g = rawGroups(n).map(([t, c, gap, delay, lane], i) => { let v = sw[t]; if (Array.isArray(v)) v = v[(n + i) % v.length]; return [v || t, c, gap, delay, single ? 'N' : lane]; });
    if (!S.coop || single || new Set(g.map(x => x[4])).size > 1) return g;
    // co-op: a wave that only uses one road is split over both, so nobody waits
    return g.flatMap(([t, c, gap, delay, lane]) => [[t, Math.ceil(c * .6), gap, delay, lane], [t, Math.ceil(c * .6), gap, delay + gap * .5, lane === 'N' ? 'S' : 'N']]);
  }
  function rawGroups(n) {
    const kw = (S.map || G.map).kit;            // a special map has its own waves (twenty or more), and its own way of going on after them
    if (kw && kw.waves) return n <= kw.waves.length ? kw.waves[n - 1] : G.KIT.endless(kw, n);
    if (n <= WAVES.length) return WAVES[n - 1];
    const k = n - 20, f = 1 + k * .14, base = { g: [24, .4], w: [20, .45], o: [12, 1.4], b: [16, .6], h: [4, 3], S: [6, 2], t: [3, 5] }, pool = Object.keys(base), out = [];
    let seed = n * 7919; const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 6; i++) { const t = pool[(r() * pool.length) | 0]; out.push([t, Math.ceil(base[t][0] * f), base[t][1], i * 3, i & 1 ? 'S' : 'N']); }
    if (n % 10 === 0) out.push(['K', 1 + Math.floor(k / 20), 9, 6, 'N'], ['R', 1 + Math.floor(k / 20), 9, 6, 'S']); else if (n % 5 === 0) out.push([n % 20 === 5 ? 'B' : 'T', 1 + Math.floor(k / 10), 9, 6, n % 20 === 5 ? 'N' : 'S']);
    return out;
  }
  G.wavePreview = n => { const m = {}, order = []; for (const g of waveGroups(n)) { if (!m[g[0]]) { m[g[0]] = { type: g[0], count: 0, N: 0, S: 0 }; order.push(m[g[0]]); } m[g[0]].count += g[1]; m[g[0]][g[4]] += g[1]; } return order; };

  let S = G.S = { mode: 'menu', speed: 1, paused: false, wave: 0, gold: 0, lives: 0, t: 0 };
  G.enemies = []; G.towers = []; G.projs = []; G.fx = [];
  const HOME = { x: 26.5, z: 10.5 };
  let scene, camera;

  /* ---------- shared meshes ---------- */
  const unit = new T.BoxGeometry(1, 1, 1);
  const PM = { arrow: new T.MeshLambertMaterial({ color: 0xf2e6c9 }), ball: new T.MeshLambertMaterial({ color: 0x24262e }), bolt: new T.MeshLambertMaterial({ color: 0x8a623a }), coin: new T.MeshLambertMaterial({ color: 0xffc83d, emissive: 0x7a5200 }), star: new T.MeshLambertMaterial({ color: 0xe2b6ff, emissive: 0x7a3fb0 }), rock: new T.MeshLambertMaterial({ color: 0x9da1ad }), lava: new T.MeshBasicMaterial({ color: 0xff8a2a }), paper: new T.MeshLambertMaterial({ color: 0xffffff }), coco: new T.MeshLambertMaterial({ color: 0x6b4a2b }), gaze: new T.MeshBasicMaterial({ color: 0xb6ff8a }) };
  const PS = { arrow: [.05, .05, .5], ball: [.2, .2, .2], bolt: [.08, .08, .95], coin: [.2, .2, .06], star: [.15, .15, .15], rock: [.36, .32, .36], lava: [.42, .42, .42], paper: [.34, .04, .26], coco: [.3, .3, .3], gaze: [.2, .2, .2] };
  const barGeo = new T.PlaneGeometry(1, 1), barFgGeo = new T.PlaneGeometry(1, 1); barFgGeo.translate(.5, 0, 0);
  const barBg = new T.MeshBasicMaterial({ color: 0x15151c, depthTest: false, transparent: true, opacity: .8 }), barFg = new T.MeshBasicMaterial({ color: 0x6fe04a, depthTest: false, transparent: true }), barBoss = new T.MeshBasicMaterial({ color: 0xff5a4a, depthTest: false, transparent: true });
  const boltMat = new T.MeshBasicMaterial({ color: 0xfff27a }), starMat = new T.MeshBasicMaterial({ color: 0xffe14a });
  const ringGeo = new T.RingGeometry(.94, 1, 72), discGeo = new T.CircleGeometry(1, 72);
  const bubbleMat = new T.MeshBasicMaterial({ color: 0xffffff }), dotMat = new T.MeshBasicMaterial({ color: 0x2a2d36 });
  const iceMat = new T.MeshLambertMaterial({ color: 0xbfeeff, transparent: true, opacity: .55, emissive: 0x2a6f8f }), plateN = new T.MeshLambertMaterial({ color: 0x4f8dff }), plateS = new T.MeshLambertMaterial({ color: 0xff6fae });

  /* ---------- particles ---------- */
  const PN = 700, pt = { x: new Float32Array(PN), y: new Float32Array(PN), z: new Float32Array(PN), vx: new Float32Array(PN), vy: new Float32Array(PN), vz: new Float32Array(PN), life: new Float32Array(PN), max: new Float32Array(PN), size: new Float32Array(PN), g: new Float32Array(PN) };
  let pMesh, pNext = 0; const pm = new T.Matrix4(), pc = new T.Color();
  function particle(x, y, z, vx, vy, vz, col, size, life, grav = 9) {
    const i = pNext; pNext = (pNext + 1) % PN;
    pt.x[i] = x; pt.y[i] = y; pt.z[i] = z; pt.vx[i] = vx; pt.vy[i] = vy; pt.vz[i] = vz; pt.life[i] = pt.max[i] = life; pt.size[i] = size; pt.g[i] = grav;
    pMesh.setColorAt(i, pc.set(col)); pMesh.instanceColor.needsUpdate = true;
  }
  function burst(x, y, z, col, n, sp = 3, size = .11, grav = 9) { if (host()) NET.out.push(['b', r2(x), r2(y), r2(z), col, n, sp, size, grav]); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = rnd(.3, 1) * sp; particle(x, y, z, Math.cos(a) * s, rnd(.6, 1.6) * sp, Math.sin(a) * s, col, size * rnd(.7, 1.3), rnd(.4, .9), grav); } }
  G.burst = burst;
  function updParticles(dt) {
    for (let i = 0; i < PN; i++) {
      if (pt.life[i] <= 0) continue;
      pt.life[i] -= dt; pt.vy[i] -= pt.g[i] * dt; pt.x[i] += pt.vx[i] * dt; pt.y[i] += pt.vy[i] * dt; pt.z[i] += pt.vz[i] * dt;
      const s = pt.life[i] > 0 ? pt.size[i] * Math.min(1, pt.life[i] / pt.max[i] * 2) : 0;
      pm.makeScale(s, s, s); pm.setPosition(pt.x[i], pt.y[i], pt.z[i]); pMesh.setMatrixAt(i, pm);
    }
    pMesh.instanceMatrix.needsUpdate = true;
  }
  function addFx(m, life, f) { scene.add(m); G.fx.push({ m, life, max: life, f }); }
  function ringFx(x, z, r, color, life = .4, y = .08) {
    if (host()) NET.out.push(['r', r2(x), r2(z), r, color, life, y]);
    const m = new T.Mesh(ringGeo, new T.MeshBasicMaterial({ color, transparent: true, opacity: .9, side: T.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z);
    addFx(m, life, (o, k) => { o.scale.setScalar(.2 + r * k); o.material.opacity = .9 * (1 - k); });
  }
  function flashFx(x, y, z, r, color, life = .25) {
    if (host()) NET.out.push(['f', r2(x), r2(y), r2(z), r, color, life]);
    const m = new T.Mesh(unit, new T.MeshBasicMaterial({ color, transparent: true, opacity: .8, depthWrite: false })); m.position.set(x, y, z);
    addFx(m, life, (o, k) => { o.scale.setScalar(r * (.4 + k)); o.material.opacity = .8 * (1 - k); o.rotation.y += .3; });
  }
  function lightning(a, b) {
    if (host()) NET.out.push(['l', r2(a.x), r2(a.y), r2(a.z), r2(b.x), r2(b.y), r2(b.z)]);
    let p = a.clone(); const n = 4;
    for (let i = 1; i <= n; i++) {
      const q = a.clone().lerp(b, i / n); if (i < n) { q.x += rnd(-.18, .18); q.y += rnd(-.18, .18); q.z += rnd(-.18, .18); }
      const m = new T.Mesh(unit, boltMat); m.position.copy(p).lerp(q, .5); m.scale.set(.06, .06, p.distanceTo(q)); m.lookAt(q); scene.add(m); G.fx.push({ m, life: .13, max: .13, shared: true }); p = q;
    }
  }

  /* ---------- enemies ---------- */
  const protos = {}; let eid = 0, pid = 0;
  function model(type) {
    const p = protos[type] || (protos[type] = EN[type].make()), g = p.clone(true), c = g.children; g.kind = p.kind; g.H = p.H * (EN[type].sc || 1);
    if (g.kind === 'walk') { g.body = c[0]; g.legL = c[1]; g.legR = c[2]; g.armL = c[3]; g.armR = c[4]; }
    else if (g.kind === 'quad') { g.body = c[0]; g.legs = c.slice(1, 5); }
    else if (g.kind === 'bat') { g.body = c[0]; g.wingL = c[1]; g.wingR = c[2]; }
    else if (g.kind === 'ram') { g.body = c[0]; g.wheels = c.slice(1); }
    else g.body = c[0];
    return g;
  }
  G.enemyModel = model;
  function spawn(type, lane, d0 = 0) {
    const def = EN[type], g = model(type), path = Wd.paths[(def.fly ? 'F' : '') + lane], tn = S.map.tune || {}, hp = def.hp * G.waveMul(S.wave) * S.diff.hp * (S.coop ? tn.coop || 1.2 : 1) * (tn.hp || 1) * (def.fly && tn.fly || 1) * (tn.late ? 1 + Math.max(0, S.wave - tn.late[0]) * tn.late[1] : 1) * S.mk.hp;   // tune.late: [from wave, extra per wave], for a map whose last waves should bite; tune.coop: how much tougher for two
    const e = { id: ++eid, type, def, g, path, lane, d: d0, seg: 0, hp, max: hp, off: def.big ? rnd(-.08, .08) : rnd(-.26, .26), ox: 0, oz: 0, x: 0, z: 0, y: 0, vx: 0, vz: 0, ang: 0, alive: true, slowT: 0, slowF: 0, t: Math.random() * 6, hit: 0, atk: 0, cd: rnd(2, 4), fly: !!def.fly, frozen: 0, dash: 0, ice: null, sc: def.sc || 1,
      // newer states (see G.status): stunned, walking backwards, burning, taking extra damage, in a hurry, hits its shield still stops, boss phase, room it leaves to a blockade, hidden
      stun: 0, rev: 0, burnT: 0, burnD: 0, burnS: null, vulnT: 0, vulnF: 0, haste: 0, hasteF: 1, sh: def.shield || 0, ph: 0, gap: def.boss ? .9 : def.big ? rnd(.45, .7) : rnd(.12, .5), batk: rnd(.2, .8), hid: false, seen: 0 };
    const w = def.boss ? 1.6 : def.big ? .8 : .5, bar = new T.Group(), a = new T.Mesh(barGeo, barBg), b = new T.Mesh(barFgGeo, def.boss ? barBoss : barFg);
    a.scale.set(w + .06, def.boss ? .16 : .11, 1); b.scale.set(w, def.boss ? .1 : .06, 1); b.position.set(-w / 2, 0, .001); a.renderOrder = 20; b.renderOrder = 21; bar.add(a, b); bar.visible = false; bar.w = w; bar.fg = b; e.bar = bar;
    scene.add(g, bar); G.enemies.push(e); place(e, 0); g.rotation.y = e.ang = Math.atan2(e.vx, e.vz); g.position.set(e.x, e.y, e.z);
    return e;
  }
  function place(e, dt) {
    const p = e.path; let i = e.seg; while (i < p.pts.length - 2 && e.d > p.cum[i + 1]) i++; e.seg = i;
    const a = p.pts[i], b = p.pts[i + 1], L = p.cum[i + 1] - p.cum[i], k = Math.min(1, (e.d - p.cum[i]) / L), dx = (b.x - a.x) / L, dz = (b.z - a.z) / L;
    const f = dt ? Math.min(1, dt * 5) : 1; e.ox += (-dz * e.off - e.ox) * f; e.oz += (dx * e.off - e.oz) * f;
    e.x = a.x + (b.x - a.x) * k + e.ox; e.z = a.z + (b.z - a.z) * k + e.oz; e.vx = dx; e.vz = dz;
  }
  function removeEnemy(e) { scene.remove(e.g, e.bar); if (e.ice) scene.remove(e.ice); }
  /* What can be done to an enemy besides hurting it. Bosses shrug most of it off. */
  const ST = G.status = {
    slow(e, f, t) { if (e.def.noslow) return; e.slowF = e.slowT > 0 ? Math.max(e.slowF, f) : f; e.slowT = Math.max(e.slowT, t); },
    burn(e, dps, t, src) { if (e.burnT <= 0 || dps >= e.burnD) { e.burnD = dps; e.burnS = src || null; } e.burnT = Math.max(e.burnT, t); },
    vuln(e, f, t) { e.vulnF = e.vulnT > 0 ? Math.max(e.vulnF, f) : f; e.vulnT = Math.max(e.vulnT, t); },
    stun(e, t) { e.stun = Math.max(e.stun, e.def.boss ? t * .35 : e.def.big ? t * .7 : t); },
    // it turns around and walks back for a while (not the bosses, nor what flies: those only slow down)
    charm(e, t) { if (e.def.boss || e.fly) { ST.slow(e, .4, t); return false; } e.rev = Math.max(e.rev, e.def.big ? t * .6 : t); return true; },
    knock(e, n) { if (e.fly) return; e.d = Math.max(0, e.d - (e.def.boss ? n * .25 : e.def.big ? n * .6 : n)); e.seg = 0; e.hit = .2; },
    haste(e, f, t) { e.hasteF = f; e.haste = Math.max(e.haste, t); },
    reveal(e, t) { e.seen = Math.max(e.seen, t); }
  };
  // Who did it, for the numbers at the end of the game: a hero's own hits, or the towers (and soldiers) each one built.
  const newSt = () => ({ dmg: 0, tdmg: 0, kills: 0, tk: 0, boss: 0, walk: 0, built: 0, ups: 0, sold: 0, spent: 0, abil: 0, ko: 0, revive: 0, taken: 0, duo: 0, blocks: 0 });
  function credit(src, amt, dead, boss) {
    if (!src || !S.st) return; const hero = !!src.cds, s = S.st[hero ? src.idx : src.owner]; if (!s) return;
    if (hero) { s.dmg += amt; if (dead) s.kills++; } else { s.tdmg += amt; if (dead) s.tk++; }
    if (dead && boss) s.boss++;
  }
  const stat = G.stat = (i, k, n = 1) => { const s = S.st && S.st[i]; if (s) s[k] += n; };
  // kind: 'phys' (armour stops part of it), 'magic', 'pierce', or 'dot' (fire and the like: no armour, no shield, no guard)
  function hurt(e, amt, kind, src) {
    if (!e.alive) return; const d = e.def;
    if (kind === 'phys') amt *= 1 - (d.armor || 0); if (e.frozen > 0) amt *= 1.3; if (e.vulnT > 0) amt *= 1 + e.vulnF;
    if (kind !== 'dot') {
      if (d.guard && !(e.slowT > 0 || e.frozen > 0 || e.stun > 0 || e.rev > 0)) amt *= d.guard;   // only hurts for real while something holds it
      if (e.sh > 0) { e.sh--; amt *= .12; if (Math.random() < .6) particleBurst(e.x, e.y + e.g.H * .6, e.z, '#ffe9a8', 3, 1.6, .07); }   // a shield stops a few hits, however hard
    }
    if (d.onHurt) amt = d.onHurt(e, amt, kind, src);
    const real = Math.min(amt, e.hp); e.hp -= amt; if (kind !== 'dot') e.hit = .12;
    if (e.hp <= 0) { if (src) src.kills = (src.kills || 0) + 1; credit(src, real, true, d.boss || (d.last && d.last(e))); kill(e); return; }   // last: what is left of a boss that split
    credit(src, real);
    if (d.phases) while (e.alive && e.ph < d.phases.length && e.hp <= e.max * d.phases[e.ph][0]) d.phases[e.ph++][1](e, G.core);   // a boss changes as it loses health
  }
  function kill(e) {
    e.alive = false; removeEnemy(e);
    const d = e.def, gold = Math.round((d.pay ? d.pay(e, S) : d.gold) * S.diff.bounty * S.mk.gold * (S.mod ? S.mod.bounty : 1));   // pay: worth more gold than experience
    burst(e.x, e.y + .3, e.z, d.col, d.boss ? 70 : d.big ? 24 : 10, d.boss ? 5 : 3, d.boss ? .2 : .11);
    S.gold += gold; S.earned += gold; S.kills++; ui('float', '+' + gold, e.x, e.y + e.g.H + .2, e.z, 'gold');
    heroXp(d.gold);
    if (d.split) for (let i = 0; i < d.split; i++) spawn(d.child || 's', e.lane, Math.max(0, e.d - i * .35));
    if (d.onDie) d.onDie(e, G.core);
    if (S.focus === e.id) S.focus = 0;
    const kt = KIT(); if (kt) kt.onKill(e);
    if (d.boss) { G.cam.shake = .5; sfx('bossdie'); ui('toast', '¡' + d.name + (d.fem ? ' derrotada!' : ' derrotado!'), 'good'); } else sfx('die');
  }
  function leak(e) {
    if (e.def.onLeak) e.def.onLeak(e, G.core);
    if (!e.def.lives) { e.alive = false; removeEnemy(e); if (S.focus === e.id) S.focus = 0; return; }   // it only came to be chased: it takes nothing with it
    e.alive = false; removeEnemy(e); S.lives = Math.max(0, S.lives - e.def.lives); G.cam.shake = .35; sfx('leak'); S.leaks = (S.leaks || 0) + 1; if (S.focus === e.id) S.focus = 0;
    const pe = e.path.pts[e.path.pts.length - 1]; S.waveLost = (S.waveLost || 0) + e.def.lives;
    ui('float', '−' + Math.min(e.def.lives, 20), pe.x, 1.6, pe.z, 'life'); burst(pe.x + .1, .6, pe.z, '#ff5a4a', 14, 3);
    if (e.def.steal && S.gold > 0) { const g = Math.min(S.gold, e.def.steal); S.gold -= g; ui('float', '−' + g + ' de oro', pe.x, 2.3, pe.z, 'life'); }
    if (S.lives <= 0 && S.mode === 'play') { S.mode = 'over'; sfx('lose'); save(); tally(false); G.dropSave(S.gid); ui('end', false); }
  }
  // Ice block around a frozen enemy (shared by host and guest).
  function iceFx(e, on) {
    if (on && !e.ice) { const d = e.def; e.ice = new T.Mesh(unit, iceMat); const w = d.boss ? 1.7 : d.big ? 1.05 : .62; e.ice.scale.set(w, e.g.H * 1.05 + .1, w); scene.add(e.ice); }
    if (!on && e.ice) { scene.remove(e.ice); e.ice = null; particleBurst(e.x, e.y + .4, e.z, '#bfeeff', 8, 2, .09); }
    if (e.ice) e.ice.position.set(e.x, e.y + e.ice.scale.y / 2, e.z);
  }
  function particleBurst(x, y, z, col, n, sp, size) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = rnd(.3, 1) * sp; particle(x, y, z, Math.cos(a) * s, rnd(.6, 1.6) * sp, Math.sin(a) * s, col, size * rnd(.7, 1.3), rnd(.4, .9), 9); } }
  function bar(e) { e.bar.visible = e.hp < e.max; if (e.bar.visible) { e.bar.position.set(e.x, e.y + e.g.H * (e.def.grow ? e.sc : 1) + .28, e.z); e.bar.quaternion.copy(camera.quaternion); e.bar.fg.scale.x = e.bar.w * Math.max(0, e.hp / e.max); } }
  function frozenPose(e, dt) { if (e.hit > 0) e.hit -= dt; e.g.scale.setScalar((1 + Math.max(0, e.hit) * 1.4) * e.sc); e.g.position.set(e.x, e.y, e.z); bar(e); }
  // Walk cycles, flapping and bobbing (shared by host and guest).
  function animEnemy(e, dt, sp) {
    const d = e.def, g = e.g, ta = Math.atan2(e.vx, e.vz); let da = ta - e.ang; while (da > Math.PI) da -= 6.283; while (da < -Math.PI) da += 6.283; e.ang += da * Math.min(1, dt * 9); g.rotation.y = e.ang;
    const ph = e.t * (3 + sp * 4.5);
    if (g.kind === 'walk') { const a = Math.sin(ph) * .75; g.legL.rotation.x = a; g.legR.rotation.x = -a; g.armL.rotation.x = -a * .7; g.armR.rotation.x = a * .7 - (d.rock ? .5 : 0); e.y = Math.abs(Math.sin(ph)) * .03; }
    else if (g.kind === 'quad') { const a = Math.sin(ph * 1.2) * .7; g.legs[0].rotation.x = a; g.legs[1].rotation.x = a; g.legs[2].rotation.x = -a; g.legs[3].rotation.x = -a; g.body.position.y = Math.abs(Math.sin(ph * 1.2)) * .03; }
    else if (g.kind === 'slime') { const b = Math.sin(e.t * 7); g.body.scale.set(1 - b * .08, 1 + b * .14, 1 - b * .08); e.y = Math.max(0, b) * .12; }
    else if (g.kind === 'float') { e.y = 1.7 + Math.sin(e.t * 2) * .18; g.body.rotation.z = Math.sin(e.t * 1.6) * .12; }
    else if (g.kind === 'ghost') { e.y = .25 + Math.sin(e.t * 2.6) * .12; g.body.rotation.z = Math.sin(e.t * 1.8) * .08; }
    else if (g.kind === 'ram') { e.y = Math.abs(Math.sin(ph * .8)) * .015; if (g.wheels) for (const w of g.wheels) w.rotation.x -= sp * dt * 6; }
    else if (g.kind === 'bat') { const a = Math.sin(e.t * (d.boss ? 6 : 20)) * .75; g.wingL.rotation.z = a; g.wingR.rotation.z = -a; e.y = (d.boss ? 2.4 : 1.7) + Math.sin(e.t * 3) * .14; }
    if (e.hit > 0) e.hit -= dt; g.scale.setScalar((1 + Math.max(0, e.hit) * 1.4) * e.sc); g.position.set(e.x, e.y, e.z);
    bar(e);
  }
  // Small signs over an enemy of what is happening to it (the host and the guest draw them alike).
  function stateFx(e, dt, burn, stun, rev) {
    const y = e.y + e.g.H * (e.def.grow ? e.sc : 1);
    if (burn && Math.random() < dt * 7) particle(e.x + rnd(-.18, .18), e.y + rnd(.2, .6), e.z + rnd(-.18, .18), 0, 1.3, 0, Math.random() < .5 ? '#ff8a2a' : '#ffd24a', .08, .45, -1);
    if (stun && Math.random() < dt * 5) particle(e.x + Math.cos(e.t * 9) * .22, y + .12, e.z + Math.sin(e.t * 9) * .22, 0, .2, 0, '#ffe14a', .07, .35, 0);
    if (rev && Math.random() < dt * 5) particle(e.x + rnd(-.2, .2), y, e.z + rnd(-.2, .2), 0, .9, 0, '#ff8fc4', .08, .6, 0);
  }
  const hidMat = new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: .3, depthWrite: false });
  function setHid(e, on) { if (e.hid === on) return; e.hid = on; e.g.traverse(o => { if (o.isMesh && (o.material === VOX.MAT || o.material === hidMat)) { o.material = on ? hidMat : VOX.MAT; o.castShadow = !on; } }); if (!on) particleBurst(e.x, e.y + .4, e.z, '#ffffff', 6, 1.6, .07); }
  function updEnemies(dt) {
    const blocks = G.props.length ? G.props.filter(p => p.block) : null;
    for (const e of G.enemies) {
      if (!e.alive) continue; const d = e.def;
      if (e.vulnT > 0) e.vulnT -= dt; if (e.seen > 0) e.seen -= dt;
      if (e.burnT > 0) { e.burnT -= dt; hurt(e, e.burnD * dt, 'dot', e.burnS); if (!e.alive) continue; stateFx(e, dt, 1); }
      if (e.frozen > 0) { e.frozen -= dt; e.slowT = Math.max(0, e.slowT - dt); iceFx(e, true); frozenPose(e, dt); continue; }
      iceFx(e, false);
      if (e.stun > 0) { e.stun -= dt; e.t += dt; e.slowT = Math.max(0, e.slowT - dt); stateFx(e, dt, 0, 1); frozenPose(e, dt); continue; }
      e.t += dt; let sp = d.spd * S.diff.spd * S.mk.spd; if (d.noslow) e.slowT = 0;
      if (d.regen && e.hp < e.max) e.hp = Math.min(e.max, e.hp + e.max * d.regen * dt);
      if (d.grow) { const k = d.grow * dt; e.max *= 1 + k; e.hp *= 1 + k; e.sc = Math.min(2.4, e.sc * (1 + k * .55)); }
      if (e.haste > 0) { e.haste -= dt; sp *= e.hasteF; }
      if (d.enrage && e.hp < e.max * d.enrage[0]) sp *= d.enrage[1];
      if (d.stealth) { let seen = e.slowT > 0 || e.burnT > 0 || e.seen > 0 || S.focus === e.id; if (!seen) for (const h of G.heroes) if (h.ko <= 0 && d2(h.x, h.z, e.x, e.z) < d.stealth * d.stealth) { seen = true; break; } setHid(e, !seen); }
      if (e.dash > 0) { e.dash -= dt; sp *= d.charge[1]; if (Math.random() < dt * 25) particle(e.x + rnd(-.3, .3), .15, e.z + rnd(-.3, .3), -e.vx * 1.5, .8, -e.vz * 1.5, '#c8b27a', .14, .5, 2); }
      else if (e.slowT > 0) { sp *= 1 - e.slowF; e.slowT -= dt; if (Math.random() < dt * 4) particle(e.x + rnd(-.2, .2), e.y + .5, e.z + rnd(-.2, .2), 0, .6, 0, '#bfeeff', .07, .5, 0); }
      if (e.rev > 0) {   // charmed or confused: it walks back the way it came
        e.rev -= dt; e.d = Math.max(0, e.d - sp * .75 * dt); e.seg = 0; place(e, dt); e.vx = -e.vx; e.vz = -e.vz; stateFx(e, dt, 0, 0, 1); animEnemy(e, dt, sp); continue;
      }
      // a blockade on the road (a barricade, soldiers, a hero holding the line): stop in front of it and break it down
      let held = null;
      if (blocks && !e.fly && !d.leap) for (const b of blocks) { const bd = b.pd[e.lane]; if (bd === undefined || e.d > bd + .15 || e.d + sp * dt < bd - b.r - e.gap) continue; if (!held || bd < held.pd[e.lane]) held = b; }
      if (held && e.dash > 0 && d.trample) { blockHurt(held, held.max * 2, e); held = null; }
      if (held) {
        e.seen = .5; const stop = held.pd[e.lane] - held.r - e.gap; e.d = Math.max(e.d, Math.min(e.d + sp * dt, stop)); place(e, dt); animEnemy(e, dt, .35);
        e.hold = (e.hold || 0) + dt;                                    // held for long, it pushes harder and harder: nothing holds the road for ever
        if ((e.batk -= dt) <= 0) { e.batk = .7; blockHurt(held, (d.siege || (d.melee || 6) * (d.boss ? 4 : d.big ? 1.6 : 1)) * (1 + S.wave * .05) * (1 + Math.max(0, e.hold - 8) * .3), e); e.hit = .08; }
      } else {
        if (e.hold) e.hold = Math.max(0, e.hold - dt * 2);
        e.d += sp * dt; if (e.d >= e.path.len) { leak(e); continue; }
        place(e, dt);
        animEnemy(e, dt, sp);
      }
      if (d.ai) { d.ai(e, dt, G.core); if (!e.alive) continue; }
      // special moves
      e.cd -= dt;
      if (d.heal && e.cd <= 0) { e.cd = 3; let any = false; for (const o of G.enemies) if (o.alive && o !== e && o.hp < o.max && !(d.kitE && o.def.heal) && d2(o.x, o.z, e.x, e.z) < 5.3) { o.hp = Math.min(o.max, o.hp + o.max * .09 + 8); burst(o.x, o.y + .5, o.z, '#5dff8a', 4, 1.2, .08, -2); any = true; } if (any) { ringFx(e.x, e.z, 2.3, 0x5dff8a, .5); sfx('heal'); } }
      if (d.rock && e.cd <= 0) { let best = null, bd = 18; for (const t of G.towers) { const dd = d2(t.x, t.z, e.x, e.z); if (dd < bd && t.stun <= 0 && !t.def.income) { bd = dd; best = t; } } if (best) { e.cd = 5.5; shoot(d.rockKind || 'rock', e.x, e.y + 1.2, e.z, null, 0, null, { tower: best, ex: best.x, ey: best.g.top, ez: best.z, T: .8, arc: 1.6 }); sfx('throw'); } else e.cd = 1; }
      if (d.roar && e.cd <= 0) { e.cd = 9; const r = d.roar[0]; let any = false; for (const t of G.towers) if (!t.def.income && d2(t.x, t.z, e.x, e.z) < r * r) { t.stun = d.roar[1]; t.meet = 0; any = true; } ringFx(e.x, e.z, r, 0xff5a4a, .7); if (d.fire) { burst(e.x, e.y, e.z, '#ff7a1a', 30, 3.4, .16, 3); flashFx(e.x, .5, e.z, r, 0xff8a2a, .4); } G.cam.shake = .3; sfx('roar'); if (any) ui('toast', d.roarMsg || '¡El rugido aturdió tus torres!', 'bad'); }
      if (d.summon && e.cd <= 0) { e.cd = d.summon[0]; for (let i = 0; i < d.summon[2]; i++) { const o = spawn(d.summon[1], e.lane, Math.max(0, e.d - .5 - i * .4)); if (o) { o.hp = o.max = o.max * .7; } } ringFx(e.x, e.z, 1.6, 0x9b6cff, .6); burst(e.x, .3, e.z, '#9b6cff', 18, 2.4, .12); sfx('summon'); }
      if (d.charge && e.cd <= 0) { e.cd = d.charge[0]; e.dash = 1.3; e.slowT = 0; ringFx(e.x, e.z, d.boss ? 1.2 : .6, 0xff7a3a, .4); if (d.boss) { G.cam.shake = .2; sfx('charge'); } }
      if (d.melee && (e.atk -= dt) <= 0) { for (const h of G.heroes) if (h.ko <= 0 && d2(h.x, h.z, e.x, e.z) < (e.dash > 0 ? 1.4 : .85)) { e.atk = 1; heroHurt(h, d.melee * (1 + S.wave * .04) * (e.dash > 0 ? 1.5 : 1)); break; } }
    }
  }

  /* ---------- towers ---------- */
  function setModel(t) {
    if (t.g) { scene.remove(t.g); t.g.traverse(o => { if (o.geometry && o.geometry !== unit) o.geometry.dispose(); }); }
    const g = t.g = VOX.TOWER[t.type](t.lv + 1); g.position.set(t.x, 0, t.z); scene.add(g); g.traverse(o => { o.userData.tower = t; });
    if (S.coop) { const pl = new T.Mesh(unit, G.half(t.cx, t.cz) === 'N' ? plateN : plateS); pl.scale.set(1, .05, 1); pl.position.y = .01; pl.receiveShadow = true; g.add(pl); }
    const st = new T.Group(); for (let i = 0; i < 3; i++) { const m = new T.Mesh(unit, starMat); m.scale.setScalar(.12); m.position.set(Math.cos(i * 2.09) * .3, 0, Math.sin(i * 2.09) * .3); st.add(m); } st.position.y = g.top + .35; st.visible = false; g.add(st); t.stars = st; t.pop = 1;
  }
  const maxed = type => TW[type].max && G.towers.filter(t => t.type === type).length >= TW[type].max;
  const onHero = (cx, cz) => G.heroes.some(h => h.ko <= 0 && Math.floor(h.x) === cx && Math.floor(h.z) === cz);
  const wrongHalf = (cx, cz, h) => S.coop && h && G.half(cx, cz) !== h.half;
  const badSpot = (type, cx, cz) => TW[type].place ? TW[type].place(cx, cz) : '';
  G.canBuild = (type, cx, cz, h) => Wd.buildable(cx, cz) && S.gold >= G.cost(type) && !maxed(type) && !wrongHalf(cx, cz, h) && !onHero(cx, cz) && !badSpot(type, cx, cz);
  G.whyNot = (type, cx, cz, h) => maxed(type) ? 'Ya tienen el máximo de ' + (TW[type].plural || 'minas') + '.' : wrongHalf(cx, cz, h) ? 'Esa mitad le toca a ' + G.heroes[1 - h.idx].name + '.' : !Wd.buildable(cx, cz) ? 'Ahí no se puede construir. Busca un espacio libre.' : onHero(cx, cz) ? 'Hay alguien parado ahí.' : badSpot(type, cx, cz) || 'Falta oro para esa torre.';
  G.buildTower = function (type, cx, cz, h) {
    if (!G.canBuild(type, cx, cz, h)) return null;
    const def = TW[type], cost = G.cost(type); S.gold -= cost;
    // lv: 0 to 2, then 3 or 4 for the two specialities of a special map's tower; mode: who it aims at (0 the first, 1 the strongest, 2 the weakest, 3 the last); k: whatever its own mechanic keeps
    const t = { type, def, lv: 0, cx, cz, x: cx + .5, z: cz + .5, cd: .4, stun: 0, buff: 0, spent: cost, kills: 0, g: null, earned: 0, owner: h ? h.idx : -1, mode: def.mode || 0, k: {} };
    setModel(t); Wd.tower[I(cx, cz)] = t; G.towers.push(t); S.built = (S.built || 0) + 1; burst(t.x, .2, t.z, '#d8c9a0', 14, 2.4, .12); sfx('build');
    if (h) { stat(h.idx, 'built'); stat(h.idx, 'spent', cost); }
    for (const o of G.heroes) if (o.path.length) G.moveHero(o, o.dest.x, o.dest.z, true);
    return t;
  };
  // Levels 2 and 3 cost what `up` says; a tower of a special map then picks one of two specialities (br: 0 or 1).
  G.upgradeCost = (t, br) => { const d = t.def, c = t.lv < 2 ? d.up[t.lv] : t.lv === 2 && d.br ? d.br[br ? 1 : 0].cost : 0; return c ? Math.round(c * costMul() / 5) * 5 : 0; };
  G.upgrade = function (t, br) {
    if (t.lv === 2 && br === undefined) return false;                // a speciality has to be chosen by hand
    const c = G.upgradeCost(t, br); if (!c || S.gold < c) return false; S.gold -= c; t.spent += c; t.lv = t.lv < 2 ? t.lv + 1 : br ? 4 : 3;
    setModel(t); burst(t.x, 1, t.z, '#ffc83d', t.lv > 2 ? 34 : 18, 2.6, .1); sfx('upgrade'); if (t.lv > 2) ringFx(t.x, t.z, 1.4, 0xffc83d, .6);
    if (t.owner >= 0) { stat(t.owner, 'ups'); stat(t.owner, 'spent', c); } if (t.def.kit) G.KIT.up(t);
    return true;
  };
  G.upMsg = t => t.lv === 2 && t.def.br ? 'Toca la torre para elegir su especialidad' : G.upgradeCost(t) ? 'Falta oro para mejorar' : 'Esa torre ya está al máximo';
  G.sellValue = t => Math.round(t.spent * .7);
  G.sell = function (t) { S.gold += G.sellValue(t); if (t.owner >= 0) stat(t.owner, 'sold'); dropTower(t); G.towers.splice(G.towers.indexOf(t), 1); burst(t.x, .4, t.z, '#b9bdc8', 16, 2.6, .12); sfx('sell'); };
  // A tower leaves the board: its model, its meeting bubble and whatever its own mechanic had put on the map.
  function dropTower(t) { meetFx(t, false); if (t.def.kit) G.KIT.gone(t); scene.remove(t.g); dropG(t.g); Wd.tower[I(t.cx, t.cz)] = null; }
  // Who a tower aims at. The enemy the players marked comes first; a hidden one cannot be aimed at.
  function pick(t, range, skip) {
    let best = null, bs = -1e9; const r2 = range * range, md = t.def.strong ? 1 : t.mode || 0, fo = S.focus;
    for (const e of G.enemies) {
      if (!e.alive || (e.hid && !(Array.isArray(t.def.sees) ? t.def.sees[t.lv] : t.def.sees)) || (e.fly && !t.def.air) || e === skip || d2(e.x, e.z, t.x, t.z) > r2) continue;
      if (fo && e.id === fo) return e;
      const pr = e.d - e.path.len + (e.fly ? 8 : 0), s = md === 1 ? e.hp : md === 2 ? -e.hp : md === 3 ? -pr : pr; if (s > bs) { bs = s; best = e; }
    }
    return best;
  }
  const va = new T.Vector3(), vb = new T.Vector3();
  function popTower(t, dt) { const g = t.g; if (t.pop > 0) { t.pop = Math.max(0, t.pop - dt * 3.2); const k = 1 - t.pop; g.scale.set(1 + Math.sin(k * 9) * .1 * t.pop, .3 + .7 * k + Math.sin(k * 9) * .16 * t.pop, 1 + Math.sin(k * 9) * .1 * t.pop); } }
  function updTowers(dt) {
    for (const t of G.towers) {
      const g = t.g, def = t.def, lv = t.lv;
      popTower(t, dt);
      if (t.type === 'mine') continue;
      if (t.stun > 0) { t.stun -= dt; const on = t.stun > 0; if (!on) t.meet = 0; t.stars.visible = on && !t.meet; meetFx(t, on && !!t.meet); t.stars.rotation.y += dt * 6; continue; }
      if (t.buff > 0) { t.buff -= dt; if (Math.random() < dt * 5) particle(t.x + rnd(-.3, .3), g.top, t.z + rnd(-.3, .3), 0, 1, 0, '#ffc83d', .08, .6, 0); }
      if (def.kit) { G.KIT.tower(t, dt); continue; }                 // the towers of the special maps work in their own way (especial.js)
      t.cd -= dt * (t.buff > 0 ? 1.5 : 1) * (S.mk.fire || 1);
      if (g.spin) { g.head.rotation.y += dt * 1.6; if (t.type === 'frost') g.head.position.y = g.top - .2 + Math.sin(S.t * 2.4 + t.x) * .05; }
      const range = def.range[lv], e = pick(t, range); if (!e) continue;
      if (!g.spin) { const ta = Math.atan2(e.x - t.x, e.z - t.z); let da = ta - g.head.rotation.y; while (da > Math.PI) da -= 6.283; while (da < -Math.PI) da += 6.283; g.head.rotation.y += da * Math.min(1, dt * 12); }
      if (t.cd > 0) continue; t.cd = def.rate[lv];
      const dmg = def.dmg[lv];
      if (t.type === 'archer') { shoot('arrow', t.x, g.top, t.z, e, dmg, 'phys', { spd: 15, src: t }); sfx('arrow'); }
      else if (t.type === 'ballista') { shoot('bolt', t.x, g.top, t.z, e, dmg, 'pierce', { spd: 26, src: t }); sfx('bolt'); }
      else if (t.type === 'cannon') { const sp = e.def.spd * (e.slowT > 0 ? 1 - e.slowF : 1) * .55; shoot('ball', t.x, g.top, t.z, null, dmg, 'phys', { ex: e.x + e.vx * sp, ey: .1, ez: e.z + e.vz * sp, T: .55, arc: 1.3, splash: def.splash[lv], src: t }); burst(t.x + Math.sin(g.head.rotation.y) * .5, g.top, t.z + Math.cos(g.head.rotation.y) * .5, '#d8d8d8', 5, 1.2, .1, -1); sfx('cannon'); }
      else if (t.type === 'frost') { ringFx(t.x, t.z, range, 0x9fe3ff, .45, .1); for (const o of G.enemies) if (o.alive && d2(o.x, o.z, t.x, t.z) <= range * range) { o.slowF = o.slowT > 0 ? Math.max(o.slowF, def.slow[lv]) : def.slow[lv]; o.slowT = 1.7; hurt(o, dmg, 'magic', t); } sfx('frost'); }
      else if (t.type === 'tesla') {
        const hitList = [e]; let cur = e; va.set(t.x, g.top, t.z);
        for (let n = 1; n < def.chain[lv]; n++) { let nb = null, nd = 5.2; for (const o of G.enemies) if (o.alive && !hitList.includes(o)) { const dd = d2(o.x, o.z, cur.x, cur.z); if (dd < nd) { nd = dd; nb = o; } } if (!nb) break; hitList.push(nb); cur = nb; }
        hitList.forEach((o, n) => { vb.set(o.x, o.y + o.g.H * .5, o.z); lightning(va, vb); va.copy(vb); burst(o.x, o.y + o.g.H * .5, o.z, '#fff27a', 3, 1.5, .07); hurt(o, dmg * Math.pow(.75, n), 'magic', t); });
        sfx('zap');
      }
    }
  }

  // A tower stuck in a meeting: a speech bubble with three dots that always faces the camera.
  function meetFx(t, on) {
    if (on && !t.mtg) {
      const g = t.mtg = new T.Group(), add = (m, sx, sy, sz, x, y) => { const o = new T.Mesh(unit, m); o.scale.set(sx, sy, sz); o.position.set(x, y, 0); g.add(o); };
      add(bubbleMat, .66, .32, .06, 0, 0); add(bubbleMat, .5, .4, .06, 0, 0); add(bubbleMat, .12, .14, .05, -.14, -.2); for (let k = -1; k <= 1; k++) add(dotMat, .08, .08, .08, k * .17, 0); scene.add(g);
    }
    if (!on && t.mtg) { scene.remove(t.mtg); t.mtg = null; }
    if (t.mtg) { t.mtg.position.set(t.x, t.g.top + .55 + Math.sin(S.t * 4 + t.x) * .04, t.z); t.mtg.quaternion.copy(camera.quaternion); }
  }

  /* ---------- props: things on the board with a model of their own (a blockade, soldiers, a pool of fire) ----------
     G.PROPS[kind] = { make(p) → model, anim(p, dt) }. The guest mirrors them by id, so `make` and `anim` must only look at p.
     A prop with `block` stands on the road and holds the enemies back until they break it (see updEnemies). */
  const PROPS = G.PROPS = {}; G.props = []; let qid = 0;
  const barAlly = new T.MeshBasicMaterial({ color: 0x6fc3ff, depthTest: false, transparent: true });
  // Where (x, z) falls on each road, as a distance along it; a road further away than `reach` is left out.
  function roadAt(x, z, reach = .75) {
    const out = {};
    for (const k of ['N', 'S']) {
      const p = Wd.paths[k]; if (!p) continue; let bd = reach, at;
      for (let i = 0; i < p.pts.length - 1; i++) { const a = p.pts[i], b = p.pts[i + 1], L = p.cum[i + 1] - p.cum[i], u = Math.max(0, Math.min(1, ((x - a.x) * (b.x - a.x) + (z - a.z) * (b.z - a.z)) / (L * L))), dd = Math.hypot(a.x + (b.x - a.x) * u - x, a.z + (b.z - a.z) * u - z); if (dd < bd) { bd = dd; at = p.cum[i] + L * u; } }
      if (at !== undefined) out[k] = at;
    }
    return out;
  }
  // The spot of a road at distance d from its start (and which way the road runs there).
  function roadPt(lane, d) { const p = Wd.paths[lane]; d = Math.max(0, Math.min(p.len, d)); let i = 0; while (i < p.pts.length - 2 && d > p.cum[i + 1]) i++; const a = p.pts[i], b = p.pts[i + 1], L = p.cum[i + 1] - p.cum[i], k = (d - p.cum[i]) / L; return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, dx: (b.x - a.x) / L, dz: (b.z - a.z) / L }; }
  // Bolivia: the barricade the players themselves put across the road (stones, tyres, a trestle and a little flag)
  PROPS.bloqueo = { base: { block: true, r: .45, keep: true, eng: 4, bw: .9, col: '#8a8f9c' },
    make() {
      const W = '#8a5a34', b = [[-3.5, 0, .1, 2.5, 1.9, 2.3, '#8a8f9c'], [-1.3, 0, .9, 1.8, 1.3, 1.8, '#a1a6b2'], [3.3, 0, -.3, 2.7, 2.1, 2.4, '#7a7f8c'], [1.2, 0, -1, 1.6, 1.1, 1.6, '#9499a6'], [-2.9, 1.9, .2, 1.3, .9, 1.2, '#b3b8c4'],
        [.7, 0, 1.7, 2.3, .8, 2.3, '#22242b'], [.7, .8, 1.7, 2, .7, 2, '#30333c'], [.7, .9, 1.7, .9, .7, .9, '#15161b'], [-.9, 0, -1.6, 2.1, .8, 2.1, '#22242b'], [-.9, .1, -1.6, .8, .8, .8, '#15161b'],
        [-4.3, 0, 0, .5, 4.3, .5, W], [4.3, 0, 0, .5, 6.9, .5, W], [0, 2.7, 0, 9.1, 1, .4, '#f2c94c'], [-2.9, 2.7, .02, 1.2, 1, .44, '#2a2d36'], [-.1, 2.7, .02, 1.2, 1, .44, '#2a2d36'], [2.7, 2.7, .02, 1.2, 1, .44, '#2a2d36'],
        [3.1, 6.2, 0, 2, .5, .12, '#d52b1e'], [3.1, 5.7, 0, 2, .5, .12, '#f9e300'], [3.1, 5.2, 0, 2, .5, .12, '#007934']];
      const g = new T.Group(); g.add(VOX.mesh(b, .112)); g.H = 1; return g;
    },
    anim(p) { p.g.scale.setScalar((1 + Math.max(0, p.hit) * .5) * Math.min(1, .3 + p.t * 4)); } };
  function propModel(p) { const g = PROPS[p.kind].make(p); g.position.set(p.x, p.y || 0, p.z); g.rotation.y = p.a || 0; scene.add(g); p.g = g; p.H = p.H || g.H || .9; }
  function addProp(kind, x, z, o) {
    const p = Object.assign({ id: ++qid, kind, x, z, a: 0, hp: 0, max: 0, st: 0, t: 0, life: 0, block: false, r: .3, pd: null, hit: 0 }, PROPS[kind].base, o);
    if (p.block && !p.pd) p.pd = roadAt(x, z);
    propModel(p); G.props.push(p); return p;
  }
  const dropG = g => { if (!g.keepGeo) g.traverse(o => { if (o.geometry && o.geometry !== unit) o.geometry.dispose(); }); };   // keepGeo: a copy of a model kept for the whole session
  function delProp(p, quiet) { const i = G.props.indexOf(p); if (i < 0) return; G.props.splice(i, 1); scene.remove(p.g); dropG(p.g); if (p.bar) scene.remove(p.bar); p.dead = true; if (!quiet && p.onGone) p.onGone(p); }
  function blockHurt(p, n, e) {
    if (p.dead || !p.max || p.inv) return;
    if (p.eng) { if (p.gate > 0 && n < p.max && !(e && (e.def.boss || e.def.siege))) return; p.gate = .7 / p.eng; }   // only so many can reach it at once, however many are waiting behind
    p.hp -= n; p.hit = .15; if (p.onHit) p.onHit(p, n, e);
    if (p.hp <= 0) { burst(p.x, .4, p.z, p.col || '#c9b48a', 14, 2.6, .11); sfx('stun'); delProp(p); }
  }
  function propBar(p) {
    if (!p.max) return; const show = p.hp < p.max;
    if (show && !p.bar) { const w = p.bw || .6, bar = new T.Group(), a = new T.Mesh(barGeo, barBg), b = new T.Mesh(barFgGeo, barAlly); a.scale.set(w + .06, .11, 1); b.scale.set(w, .06, 1); b.position.set(-w / 2, 0, .001); a.renderOrder = 20; b.renderOrder = 21; bar.add(a, b); bar.w = w; bar.fg = b; scene.add(bar); p.bar = bar; }
    if (p.bar) { p.bar.visible = show; if (show) { p.bar.position.set(p.x, p.H + .25, p.z); p.bar.quaternion.copy(camera.quaternion); p.bar.fg.scale.x = p.bar.w * Math.max(0, p.hp / p.max); } }
  }
  function animProp(p, dt) { p.t += dt; if (p.hit > 0) p.hit -= dt; const P = PROPS[p.kind]; if (P.anim) P.anim(p, dt); propBar(p); }
  function updProps(dt) {
    for (let i = G.props.length - 1; i >= 0; i--) {
      const p = G.props[i];
      if (p.life > 0 && (p.life -= dt) <= 0) { delProp(p); continue; }
      if (p.gate > 0) p.gate -= dt;
      if (p.tick) { p.tick(p, dt); if (p.dead) continue; }
      animProp(p, dt);
    }
  }
  function clearProps() { for (const p of G.props) { scene.remove(p.g); dropG(p.g); if (p.bar) scene.remove(p.bar); p.dead = true; } G.props = []; }

  /* ---------- projectiles ---------- */
  // A new kind of shot for a special map; `color` can also be the material itself, or the six of its box (the guest draws shots by the position of their kind in PK: every phone loads the same files in the same order).
  G.projKind = (name, color, size, emissive, basic) => { if (PM[name]) return; PM[name] = typeof color === 'object' ? color : basic ? new T.MeshBasicMaterial({ color }) : new T.MeshLambertMaterial({ color, emissive: emissive || 0 }); PS[name] = size; PK.push(name); };
  function shoot(kind, x, y, z, target, dmg, dk, o) {
    const m = new T.Mesh(unit, PM[kind]), s = PS[kind]; m.scale.set(s[0], s[1], s[2]); m.position.set(x, y, z); m.castShadow = kind !== 'arrow'; scene.add(m);
    G.projs.push(Object.assign({ id: ++pid, kind, m, target, dmg, dk, sx: x, sy: y, sz: z, t: 0, tx: target ? target.x : 0, ty: target ? target.y + target.g.H * .5 : 0, tz: target ? target.z : 0 }, o));
  }
  function updProjs(dt) {
    for (let i = G.projs.length - 1; i >= 0; i--) {
      const p = G.projs[i], m = p.m; let done = false;
      if (p.T) { // lobbed
        p.t += dt; const k = Math.min(1, p.t / p.T);
        m.position.set(p.sx + (p.ex - p.sx) * k, p.sy + (p.ey - p.sy) * k + Math.sin(k * Math.PI) * p.arc, p.sz + (p.ez - p.sz) * k); m.rotation.x += dt * 8;
        if (k >= 1) {
          done = true;
          if (p.land) p.land(p);
          else if (p.kind === 'ball') { for (const e of G.enemies) if (e.alive && !e.fly && d2(e.x, e.z, p.ex, p.ez) <= p.splash * p.splash) hurt(e, p.dmg, 'phys', p.src); burst(p.ex, .2, p.ez, '#ff9d2e', 12, 3, .13); burst(p.ex, .2, p.ez, '#55575f', 8, 2, .12); flashFx(p.ex, .3, p.ez, p.splash * 1.3, 0xffb84a); ringFx(p.ex, p.ez, p.splash, 0xffd27a, .3); sfx('boom'); }
          else if (p.kind === 'rock' || p.kind === 'paper' || p.kind === 'coco' || p.kind === 'gaze') { if (G.towers.includes(p.tower)) { p.tower.stun = 3.5; p.tower.meet = 0; burst(p.ex, p.ey, p.ez, p.kind === 'paper' ? '#ffffff' : p.kind === 'coco' ? '#f4f0dc' : '#9da1ad', 12, 2.5, .12); if (p.kind === 'gaze') ringFx(p.ex, p.ez, .8, 0xb6ff8a, .5); sfx('stun'); } }
          else if (p.kind === 'lava') { burst(p.ex, p.ey, p.ez, '#ff7a1a', 18, 3.2, .14); flashFx(p.ex, p.ey, p.ez, 1.4, 0xff8a2a); sfx('boom'); if (G.towers.includes(p.tower)) { p.tower.stun = Math.max(p.tower.stun, 4.5); p.tower.meet = 0; } }
          else if (p.kind === 'coin') { const r = p.splash; for (const e of G.enemies) if (e.alive && d2(e.x, e.z, p.ex, p.ez) <= r * r) hurt(e, p.dmg, 'magic', p.src); burst(p.ex, .2, p.ez, '#ffc83d', 6, 2.4, .1); }
        }
      } else {
        const e = p.target; if (e && e.alive) { p.tx = e.x; p.ty = e.y + e.g.H * .5; p.tz = e.z; }
        const dx = p.tx - m.position.x, dy = p.ty - m.position.y, dz = p.tz - m.position.z, L = Math.hypot(dx, dy, dz), step = p.spd * dt;
        if (L <= step + .15) { done = true; if (e && e.alive) { if (p.onHit) p.onHit(e, p); else if (p.hero) heroHit(e, p); else hurt(e, p.dmg, p.dk, p.src); burst(p.tx, p.ty, p.tz, p.col || (p.kind === 'coin' ? '#ffc83d' : p.kind === 'star' ? '#e2b6ff' : '#ffffff'), p.kind === 'bolt' ? 6 : 3, 1.6, .07); if (p.hero) sfx(p.kind === 'star' ? 'starhit' : 'coinhit'); } }
        else { m.position.set(m.position.x + dx / L * step, m.position.y + dy / L * step, m.position.z + dz / L * step); m.lookAt(p.tx, p.ty, p.tz); if (p.hero) m.rotation.z += p.t += dt * 20; }
      }
      if (done) { scene.remove(m); G.projs.splice(i, 1); }
    }
  }

  /* ---------- heroes ---------- */
  const HERO = G.HERO = {
    lucho: { name: 'Lucho', role: 'Fuerza', col: '#3b8bff', hp: 140, dmg: 15, rate: .7, range: 3.3, proj: 'coin', make: o => VOX.hero(o),
      ab: [{ id: 'rain', name: 'Lluvia de monedas', cd: 22, aim: 2.3, desc: 'Elige dónde caen: mucho daño en área.' },
        { id: 'slam', name: 'Golpe de toro', cd: 16, desc: 'Sacude el suelo: daña y empuja hacia atrás a los enemigos cercanos.' }] },
    yorka: { name: 'Yorka', role: 'Estrategia', col: '#ff5fa2', hp: 115, dmg: 11, rate: .5, range: 3.9, proj: 'star', slow: .35, make: o => VOX.yorka(o),
      ab: [{ id: 'freeze', name: 'Congelar', cd: 24, aim: 2.4, desc: 'Elige una zona: los enemigos se quedan quietos, reciben 30% más daño y luego siguen lentos.' },
        { id: 'inspire', name: 'Inspirar', cd: 40, desc: 'Las torres cercanas disparan 50% más rápido por 8 s y los dos héroes se curan.' }] }
  };
  const home = half => { const p = G.map.homes[half === 'S' ? 'S' : 'N']; return { x: p[0], z: p[1] }; };
  G.outfits = { lucho: 0, yorka: 0 };
  G.looks = { lucho: { o: 0 }, yorka: { o: 0 } };     // outfit plus colours, glasses, hat and cape (see VOX.look)
  G.heroes = [];
  G.half = (cx, cz) => G.map.half(cx, cz);
  G.heroNeed = lv => Math.round(35 * Math.pow(lv, 1.6));
  G.heroDmg = h => h.def.dmg * (1 + .14 * (h.lv - 1)) * (S.mod ? S.mod.hero * (S.mod['hero.' + h.key] || 1) : 1);
  function nearestWalk(x, z) { let best = null, bd = 99; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const cx = Math.floor(x) + i, cz = Math.floor(z) + j; if (!Wd.walkable(cx, cz)) continue; const d = Math.hypot(cx + .5 - x, cz + .5 - z); if (d < bd) { bd = d; best = { x: cx + .5, z: cz + .5 }; } } return best || { x, z }; }
  // Models own their geometry (the material is shared), so a model that leaves for good frees it.
  const disposeObj = G.disposeObj = o => o.traverse(m => { if (m.geometry) m.geometry.dispose(); });
  function makeHero(key, idx, half) {
    const kh = G.map.kit && G.map.kit.heroes && G.map.kit.heroes[key], d = kh ? Object.assign({}, HERO[key], kh) : HERO[key], g = d.make(G.looks[key] || G.outfits[key] || 0); scene.add(g);
    const p = home(half);
    return { key, def: d, idx, half, name: d.name, g, tp: 0, remote: false, rx: p.x, rz: p.z, rang: -1.2, x: p.x, z: p.z, path: [], dest: { x: p.x, z: p.z }, hp: d.hp, max: d.hp, lv: 1, xp: 0, cd: 0, ko: 0, cds: [0, 0], buff: 0, last: 9, ang: -1.2, tAng: -1.2, t: 0, swing: 0, kills: 0, combos: 0, mv: null, kb: false, sel: null };
  }
  function heroXp(n) {
    for (const h of G.heroes) {
      if (h.lv >= 10) continue; h.xp += n;
      while (h.lv < 10 && h.xp >= G.heroNeed(h.lv)) { h.xp -= G.heroNeed(h.lv); h.lv++; h.max = h.def.hp + 35 * (h.lv - 1); h.hp = h.max; burst(h.x, 1, h.z, '#ffc83d', 22, 3, .1); ringFx(h.x, h.z, 1.6, 0xffc83d, .6); sfx('level'); ui('float', h.name + ' nivel ' + h.lv, h.x, 1.7, h.z, 'lvl'); }
    }
  }
  function heroHurt(h, n) {
    if (h.guard > 0) n *= .25; h.hp -= n; h.last = 0; stat(h.idx, 'taken', n); burst(h.x, .8, h.z, '#ff5a4a', 4, 1.6, .08); sfx('hurt');
    if (h.hp <= 0) { h.hp = 0; h.ko = 8; stat(h.idx, 'ko'); h.path = []; h.g.rotation.z = Math.PI / 2; h.g.position.y = .25; sfx('ko'); ui('toast', S.coop ? h.name + ' cayó. Acércate para levantarlo más rápido.' : h.name + ' cayó. Vuelve en 8 segundos.', 'bad'); }
  }
  function los(ax, az, bx, bz) { const L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / .25); for (let i = 0; i <= n; i++) { const k = n ? i / n : 0, x = ax + (bx - ax) * k, z = az + (bz - az) * k; for (const [ox, oz] of [[.22, 0], [-.22, 0], [0, .22], [0, -.22]]) if (!Wd.walkable(Math.floor(x + ox), Math.floor(z + oz))) return false; } return true; }
  G.moveHero = function (h, tx, tz, quiet) {
    if (!h || h.ko > 0) return false;
    let gx = Math.floor(tx), gz = Math.floor(tz); const sx = Math.floor(h.x), sz = Math.floor(h.z);
    if (!Wd.walkable(gx, gz)) { const n = nearestWalk(tx, tz); if (!Wd.walkable(Math.floor(n.x), Math.floor(n.z))) return false; tx = n.x; tz = n.z; gx = Math.floor(tx); gz = Math.floor(tz); }
    const SW = Wd.SW, prev = new Int32Array(Wd.kind.length).fill(-1), q = [I(sx, sz)]; prev[I(sx, sz)] = -2; let qi = 0, found = false;
    while (qi < q.length) {
      const c = q[qi++], cx = c % SW, cz = (c / SW) | 0; if (cx === gx && cz === gz) { found = true; break; }
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const nx = cx + a, nz = cz + b; if (!Wd.walkable(nx, nz) || prev[I(nx, nz)] !== -1) continue; if (a && b && (!Wd.walkable(cx + a, cz) || !Wd.walkable(cx, cz + b))) continue; prev[I(nx, nz)] = c; q.push(I(nx, nz)); }
    }
    if (!found) return false;
    const cells = []; for (let c = I(gx, gz); c !== -2; c = prev[c]) cells.push({ x: c % SW + .5, z: ((c / SW) | 0) + .5 }); cells.reverse(); cells[0] = { x: h.x, z: h.z }; if (cells.length === 1) cells.push({ x: tx, z: tz }); else cells[cells.length - 1] = { x: tx, z: tz };
    const out = []; let i = 0; while (i < cells.length - 1) { let j = cells.length - 1; while (j > i + 1 && !los(cells[i].x, cells[i].z, cells[j].x, cells[j].z)) j--; out.push(cells[j]); i = j; }
    h.path = out; h.dest = { x: tx, z: tz }; h.kb = false;
    if (!quiet) { const m = G.markers[h.idx]; m.position.set(tx, .05, tz); m.visible = true; m.t = 0; sfx('move'); }
    return true;
  };
  const free = (x, z) => { for (const [ox, oz] of [[.2, .2], [.2, -.2], [-.2, .2], [-.2, -.2]]) if (!Wd.walkable(Math.floor(x + ox), Math.floor(z + oz))) return false; return true; };
  function walk(h, dx, dz, dt) {
    const L = Math.hypot(dx, dz); if (L < .2) return false; dx /= L; dz /= L; const sp = 3.6 * dt * Math.min(1, L), stuck = !free(h.x, h.z); let moved = false;
    const nx = h.x + dx * sp; if (stuck || free(nx, h.z)) { h.x = nx; moved = true; }
    const nz = h.z + dz * sp; if (stuck || free(h.x, nz)) { h.z = nz; moved = true; }
    h.x = Math.max(.3, Math.min(G.W - .3, h.x)); h.z = Math.max(.3, Math.min(G.H - .3, h.z)); h.tAng = Math.atan2(dx, dz); return moved;
  }
  // The tile a hero is facing. When building, it forgives a bad angle and takes the nearest free tile ahead or to the sides.
  G.frontCell = (h, forBuild) => {
    const hx = Math.floor(h.x), hz = Math.floor(h.z), cand = [];
    for (const [da, r] of [[0, .9], [0, 1.45], [.6, 1.1], [-.6, 1.1], [1.1, 1.15], [-1.1, 1.15], [0, 2]]) { const a = h.ang + da, cx = Math.floor(h.x + Math.sin(a) * r), cz = Math.floor(h.z + Math.cos(a) * r); if ((cx !== hx || cz !== hz) && !cand.some(c => c.cx === cx && c.cz === cz)) cand.push({ cx, cz }); }
    const c0 = cand[0]; if (Wd.inb(c0.cx, c0.cz) && Wd.tower[I(c0.cx, c0.cz)]) return c0;
    if (forBuild) { const ok = cand.find(c => Wd.buildable(c.cx, c.cz) && !wrongHalf(c.cx, c.cz, h) && !onHero(c.cx, c.cz)); if (ok) return ok; }
    return c0;
  };
  // Keyboard or pad "action" button: upgrade the tower in front, or build the chosen one there.
  G.heroAct = function (h) {
    if (!h || h.ko > 0 || S.mode !== 'play') return false;
    const { cx, cz } = G.frontCell(h, !!h.sel), t = Wd.inb(cx, cz) && Wd.tower[I(cx, cz)];
    if (t) { if (t.lv === 2 && t.def.br) { ui('branch', t.cx, t.cz, h.idx); return true; } if (G.upgrade(t)) return true; ui('toast', G.upMsg(t), 'bad'); sfx('error'); return false; }
    if (!h.sel) { ui('toast', h.name + ': elige una torre primero', 'bad'); sfx('error'); return false; }
    if (G.buildTower(h.sel, cx, cz, h)) return true;
    ui('toast', G.whyNot(h.sel, cx, cz, h), 'bad'); sfx('error'); return false;
  };
  // Best spot for an aimed ability when there is no mouse: the thickest crowd near the hero.
  G.autoAim = function (h, r) {
    let best = null, bn = 0;
    for (const e of G.enemies) { if (!e.alive || d2(e.x, e.z, h.x, h.z) > 36) continue; let n = 0; for (const o of G.enemies) if (o.alive && d2(o.x, o.z, e.x, e.z) < r * r) n += o.def.boss ? 4 : 1; if (n > bn) { bn = n; best = e; } }
    return best ? { x: best.x, z: best.z } : null;
  };
  G.useAbility = function (h, i, x, z) {
    if (!h || h.ko > 0 || S.mode !== 'play' || h.cds[i] > 0) return false;
    const ab = h.def.ab[i], lv = h.lv;
    if (ab.aim) { if (x === undefined) { const p = G.autoAim(h, ab.aim); if (!p) { ui('toast', 'No hay enemigos cerca de ' + h.name, 'bad'); return false; } x = p.x; z = p.z; } }
    if (ab.use) { if (ab.use(h, x, z, G.core) === false) return false; }
    else if (ab.id === 'rain') {
      const dmg = 60 + 26 * lv, r = ab.aim;
      for (let k = 0; k < 16; k++) { const a = Math.random() * 6.283, rr = Math.sqrt(Math.random()) * r * .8, ex = x + Math.cos(a) * rr, ez = z + Math.sin(a) * rr; shoot('coin', ex + rnd(-1, 1), 9 + k * .5, ez - 1, null, dmg / 5, 'magic', { ex, ey: .1, ez, T: .45 + k * .045, arc: 0, splash: .9, src: h }); }
      ringFx(x, z, r, 0xffc83d, .9); sfx('rain');
    } else if (ab.id === 'slam') {
      const r = 2.2, dmg = 40 + 18 * lv;
      for (const e of G.enemies) if (e.alive && !e.fly && d2(e.x, e.z, h.x, h.z) <= r * r) { hurt(e, dmg, 'magic', h); if (e.alive) { e.d = Math.max(0, e.d - (e.def.boss ? .35 : 1.3)); e.seg = 0; e.hit = .2; } }
      h.swing = 1; ringFx(h.x, h.z, r, 0xffb84a, .5); ringFx(h.x, h.z, r * .6, 0xffffff, .35); burst(h.x, .2, h.z, '#c8b27a', 26, 3.4, .14); G.cam.shake = .3; sfx('slam');
    } else if (ab.id === 'freeze') {
      const r = ab.aim, tt = 2.6 + .12 * lv;
      for (const e of G.enemies) if (e.alive && d2(e.x, e.z, x, z) <= r * r) { e.frozen = Math.max(e.frozen, e.def.boss ? 1.3 : tt); e.slowF = .5; e.slowT = tt + 2; hurt(e, 25 + 12 * lv, 'magic', h); }
      ringFx(x, z, r, 0x9fe3ff, .8); flashFx(x, .4, z, r * 1.4, 0xbfeeff, .35); burst(x, .4, z, '#dff6ff', 26, 2.6, .12); sfx('freeze');
    } else if (ab.id === 'inspire') {
      let n = 0, met = 0;
      for (const t of G.towers) if (!t.def.income && d2(t.x, t.z, h.x, h.z) < 36) { if (t.meet && t.stun > 0) met++; t.buff = 8; t.stun = 0; t.meet = 0; t.stars.visible = false; meetFx(t, false); n++; }
      for (const o of G.heroes) if (o.ko <= 0) { o.hp = Math.min(o.max, o.hp + o.max * .3); burst(o.x, 1, o.z, '#ff8fc4', 12, 2, .09, -1); }
      h.buff = 8; ringFx(h.x, h.z, 6, 0xff8fc4, .8); burst(h.x, 1, h.z, '#ffc83d', 20, 3.2, .1); sfx('rally');
      ui('toast', met ? '¡' + h.name + ' ' + (S.map.meeting && S.map.meeting.cancel || 'canceló la junta') + '! ' + n + ' torres vuelven a trabajar, y más rápido.' : n ? '¡' + n + ' torres disparan más rápido!' : 'Héroes curados. No había torres cerca.', 'good');
    }
    h.cds[i] = ab.cd * (S.mod ? S.mod.cd : 1); stat(h.idx, 'abil'); return true;
  };
  // A basic attack landing: Yorka's slows, and two heroes hitting the same enemy make a combo.
  function heroHit(e, p) {
    const h = p.src; let dmg = p.dmg;
    if (S.coop) {
      e.hb = e.hb || [-9, -9]; e.hb[h.idx] = S.t;
      if (S.t - e.hb[1 - h.idx] < 1.6) {
        dmg *= 1.6; h.combos++; { const kt = KIT(); if (kt) kt.onCombo(h, e); } burst(e.x, e.y + e.g.H * .7, e.z, '#ff5fa2', 5, 1.8, .09, 2);
        if (S.t - (S.comboT || -9) > 1.4) { S.comboT = S.t; ui('float', '¡Combo!', e.x, e.y + e.g.H + .5, e.z, 'combo'); sfx('combo'); }
      }
    }
    if (h.def.slow) { e.slowF = e.slowT > 0 ? Math.max(e.slowF, h.def.slow) : h.def.slow; e.slowT = Math.max(e.slowT, 1.5); }
    if (h.def.onHit) h.def.onHit(h, e, G.core);
    hurt(e, dmg, 'magic', h);
  }
  function updHero(h, dt) {
    const g = h.g; h.t += dt; for (let i = 0; i < 2; i++) if (h.cds[i] > 0) h.cds[i] -= dt; if (h.buff > 0) h.buff -= dt;
    if (h.ko > 0) {
      const mate = G.heroes.find(o => o !== h && o.ko <= 0 && d2(o.x, o.z, h.x, h.z) < 1.4);
      h.ko -= dt * (mate ? 5 : 1); if (mate && Math.random() < dt * 8) particle(h.x + rnd(-.3, .3), .5, h.z + rnd(-.3, .3), 0, 1.2, 0, '#ff8fc4', .09, .6, 0);
      if (h.ko <= 0) { h.tp++; if (!mate) { const p = nearestWalk(home(h.half).x, home(h.half).z); h.x = h.rx = p.x; h.z = h.rz = p.z; } else { h.rx = h.x; h.rz = h.z; } h.hp = h.max * (mate ? .6 : 1); g.rotation.z = 0; burst(h.x, .8, h.z, mate ? '#ff8fc4' : '#ffffff', 20, 3, .1); sfx('level'); if (mate) { stat(mate.idx, 'revive'); ui('float', '¡' + mate.name + ' levantó a ' + h.name + '!', h.x, 1.6, h.z, 'combo'); } }
      g.position.set(h.x, h.ko > 0 ? .25 : 0, h.z); return;
    }
    let moving = false; const px = h.x, pz = h.z; if (h.guard > 0) h.guard -= dt;
    if (h.remote) { const dx = h.rx - h.x, dz = h.rz - h.z, L = Math.hypot(dx, dz); if (L > 2.5) { h.x = h.rx; h.z = h.rz; } else { const k = Math.min(1, dt * 14); h.x += dx * k; h.z += dz * k; } moving = L > .04; h.tAng = h.rang; }
    else if (h.mv && Math.hypot(h.mv.x, h.mv.z) > .2) { h.path = []; h.kb = true; G.markers[h.idx].visible = false; moving = walk(h, h.mv.x, h.mv.z, dt); }
    else if (h.path.length) { const p = h.path[0], dx = p.x - h.x, dz = p.z - h.z, L = Math.hypot(dx, dz), step = 3.6 * dt; if (L <= step) { h.x = p.x; h.z = p.z; h.path.shift(); } else { h.x += dx / L * step; h.z += dz / L * step; h.tAng = Math.atan2(dx, dz); } moving = true; }
    { const w = Math.hypot(h.x - px, h.z - pz); if (w < 1.5) stat(h.idx, 'walk', w); }
    h.last += dt; if (h.last > 4 && h.hp < h.max) h.hp = Math.min(h.max, h.hp + h.max * .05 * dt);
    h.cd -= dt * (h.buff > 0 ? 1.5 : 1);
    const rr = h.def.range; let best = null, bd = rr * rr; for (const e of G.enemies) { if (!e.alive || e.hid) continue; const dd = d2(e.x, e.z, h.x, h.z); if (dd < bd) { bd = dd; best = e; } }
    { const fo = S.focus && G.enemies.find(e => e.id === S.focus && e.alive && d2(e.x, e.z, h.x, h.z) < rr * rr); if (fo) best = fo; }
    if (best) { if (!moving) h.tAng = Math.atan2(best.x - h.x, best.z - h.z); if (h.cd <= 0) { h.cd = h.def.rate; h.swing = 1; shoot(h.def.proj, h.x, .9, h.z, best, G.heroDmg(h), 'magic', { spd: 12, src: h, hero: true }); sfx(h.def.shot || (h.def.proj === 'star' ? 'star' : 'coin')); } }
    animHero(h, dt, moving);
  }
  function animHero(h, dt, moving) {
    const g = h.g;
    if (h.tAng !== undefined) { let da = h.tAng - h.ang; while (da > Math.PI) da -= 6.283; while (da < -Math.PI) da += 6.283; h.ang += da * Math.min(1, dt * 12); }
    g.rotation.y = h.ang; const a = moving ? Math.sin(h.t * 13) * .8 : 0; g.legL.rotation.x = a; g.legR.rotation.x = -a; g.armL.rotation.x = -a * .7;
    if (h.swing > 0) h.swing = Math.max(0, h.swing - dt * 4); g.armR.rotation.x = h.swing > 0 ? -2.4 * Math.sin(h.swing * Math.PI) : a * .7;
    g.position.set(h.x, moving ? Math.abs(Math.sin(h.t * 13)) * .05 : Math.sin(h.t * 2.2) * .012, h.z);
  }
  function placeHeroes(list) {
    for (const h of G.heroes) { scene.remove(h.g); disposeObj(h.g); }
    G.heroes = list.map(([k, half], i) => makeHero(k, i, half));
    for (const h of G.heroes) { h.g.position.set(h.x, 0, h.z); h.g.rotation.y = h.ang; }
  }
  G.placeHeroes = placeHeroes;
  // A new look on the spot (the dressing room), keeping where the hero stands and faces.
  G.restyleHero = function (key) {
    for (const h of G.heroes) {
      if (h.key !== key) continue;
      const g = h.def.make(G.looks[key] || 0); g.position.copy(h.g.position); g.rotation.copy(h.g.rotation);
      scene.remove(h.g); disposeObj(h.g); scene.add(g); h.g = g;
    }
  };

  /* ---------- waves ---------- */
  G.earlyBonus = () => S.wave > 0 && !S.waveActive && S.timer > 0 ? Math.ceil(S.timer) * 2 : 0;
  G.startWave = function () {
    if (S.waveActive || S.mode !== 'play') return; if (S.pick) { ui('toast', 'Primero elijan su regalo.', 'bad'); return; }
    const b = G.earlyBonus(), pe = Wd.paths.N.pts[Wd.paths.N.pts.length - 1]; if (b) { S.gold += b; S.earned += b; ui('float', '+' + b + ' por adelantar', pe.x - 1, 1.6, pe.z, 'gold'); }
    S.wave++; S.queue = []; for (const [type, n, gap, delay, lane] of waveGroups(S.wave)) for (let i = 0; i < n; i++) S.queue.push({ t: delay + i * gap, type, lane });
    S.waveT = 0; S.waveActive = true; S.timer = 0; S.crashed = false; S.waveLost = 0;
    const kw = S.map.kit && S.map.kit.wave && S.map.kit.wave(S.wave, G.core);      // a special map may slip something else into the wave, and announce it itself
    S.queue.sort((a, b) => a.t - b.t); sfx('wave');
    const lanes = new Set(S.queue.map(q => q.lane)), boss = S.queue.find(q => EN[q.type].boss);
    const say = S.map.kit && S.map.kit.say && S.map.kit.say[S.wave - 1];
    if (kw) ui('banner', kw[0], kw[1]); else ui('banner', 'Oleada ' + S.wave, boss ? '¡Viene ' + (EN[boss.type].art || '') + EN[boss.type].name + '!' : say ? say : !S.mk.quiet ? (S.mk.day ? 'Hoy: ' : 'Mercado: ') + (S.mk.proper ? S.mk.name : S.mk.name.toLowerCase()) : !S.map.paths.S ? 'Todos por el mismo camino' : lanes.size > 1 ? 'Atacan por ' + S.map.laneNames.N + ' y por ' + S.map.laneNames.S : 'Vienen por ' + S.map.laneNames[lanes.has('N') ? 'N' : 'S']);
    for (const q of S.queue) if (!S.seen[q.type] && !EN[q.type].onEnter) { S.seen[q.type] = 1; ui('newEnemy', q.type); }
  };
  function endWave() {
    S.waveActive = false; const bonus = 25 + S.wave * 5; S.gold += bonus; S.earned += bonus; let inc = 0;
    for (const t of G.towers) if (t.def.income) { const g = t.def.kit ? G.KIT.income(t) : t.def.income[t.lv]; if (!g) continue; inc += g; t.earned += g; ui('float', '+' + g, t.x, 1.2, t.z, 'gold'); burst(t.x, .8, t.z, '#ffc83d', 8, 2, .09); }
    let int = 0; if (S.map.market === 'stock') { int = Math.min(120, Math.floor(S.gold * .05)); if (int) ui('float', '+' + int + ' de interés', S.map.goal.x - 3, 2.6, S.map.goal.z, 'gold'); }
    // the office hands out a performance review after every wave; on the beach the guests leave one
    let rev = 0, revT = ''; const rv = S.map.review;
    if (rv) { const lost = S.waveLost || 0; if (!lost) { rev = 15 + 2 * S.wave; revT = rv.lv[0]; } else if (lost <= 2) { rev = 5 + S.wave; revT = rv.lv[1]; } else revT = rv.lv[2]; ui('float', revT + (rev ? ' +' + rev : ''), S.map.goal.x, 3, S.map.goal.z, rev ? 'gold' : 'life'); }
    S.gold += inc + int + rev; S.earned += inc + int + rev; sfx('clear'); save(); if (!S.waveLost) S.perfect = (S.perfect || 0) + 1;
    if (S.map.blockade && S.blk < S.map.blockade.max) S.blk++;
    if (S.map.kit && S.map.kit.done) S.map.kit.done(S.wave, G.core);
    if (S.maxW && S.wave === S.maxW && !S.endless) { S.mode = 'win'; sfx('win'); tally(true); G.dropSave(S.gid); ui('end', true); return; }
    ui('toast', 'Oleada superada: +' + (bonus + inc + int + rev) + ' de oro' + (int ? ' (' + int + ' de interés)' : '') + (revT ? '. ' + rv.name + ': ' + revT.toLowerCase() : ''), 'good'); S.timer = 20;
    if (S.map.market) setMarket(G.marketAt(S.wave + 1));
    { const kt = KIT(); if (kt) kt.afterWave(S.wave); }
    G.autosave();
  }
  function updWave(dt) {
    // (an enemy with onEnter comes unannounced: its card shows when it steps in)
    if (S.waveActive) { S.waveT += dt; while (S.queue.length && S.queue[0].t <= S.waveT) { const q = S.queue.shift(), e = spawn(q.type, q.lane); if (e.def.onEnter) { if (!S.seen[q.type]) { S.seen[q.type] = 1; ui('newEnemy', q.type); } e.def.onEnter(e, G.core); } } if (!S.queue.length && !G.enemies.length) endWave(); else if (S.mk.rush && !S.crashed && S.waveT > 9) crash(); }
    else if (S.wave > 0 && S.timer > 0 && !S.pick) { S.timer -= dt; if (S.timer <= 0) G.startWave(); }
  }
  // The bubble bursts (or the month does not close): everything speeds up and a panic wave pours out of both entrances.
  function crash() {
    const key = S.mk.rush, r = RUSH[key], two = !!S.map.paths.S;
    S.crashed = true; setMarket(MARKET[key]); G.cam.shake = .7; sfx('crash'); ui('banner', r.title[0], r.title[1]);
    const n = 1 + Math.floor(S.wave / 8), t0 = S.waveT + 1.5;
    for (const lane of two ? ['N', 'S'] : ['N']) { for (let i = 0; i < 7; i++) S.queue.push({ t: t0 + i * .4, type: r.fast, lane }); for (let i = 0; i < 3; i++) S.queue.push({ t: t0 + 3 + i * .7, type: r.mid, lane }); }
    for (let i = 0; i < n; i++) S.queue.push({ t: t0 + 2 + i * 2.5, type: r.big, lane: i & 1 && two ? 'S' : 'N' });
    S.queue.sort((a, b) => a.t - b.t); for (const k of [r.big, r.fast, r.mid]) if (!S.seen[k]) { S.seen[k] = 1; if (k === r.big) ui('newEnemy', k); }
  }
  // Office: a last-minute meeting pulls a few towers away from work for a while (on the beach, a timeshare talk). Yorka's Inspirar cancels it.
  function meeting() {
    const m = S.map.meeting, pool = G.towers.filter(t => !t.def.income && t.stun <= 0); if (!pool.length) return;
    const n = Math.min(pool.length, m.n + (S.wave >= 12 ? 1 : 0));
    for (let i = 0; i < n; i++) { const t = pool.splice((Math.random() * pool.length) | 0, 1)[0]; t.stun = m.t; t.meet = 1; t.stars.visible = false; ringFx(t.x, t.z, 1, 0xff6a6a, .8, .12); burst(t.x, t.g.top + .3, t.z, '#ffffff', 8, 1.6, .08, 2); }
    sfx('meeting'); ui('meeting'); ui('toast', m.msg ? m.msg(n) : '¡Junta de última hora! ' + (n === 1 ? 'Una torre dejó' : n + ' torres dejaron') + ' de trabajar. (Pudo ser un correo.)', 'bad');
  }
  // The volcano throws lava bombs at a few towers; a red ring warns where they will land.
  function erupt() {
    const e = S.map.eruption, pool = G.towers.filter(t => !t.def.income && t.stun <= 0); if (!pool.length) return;
    G.cam.shake = .45; sfx('roar'); ui('toast', '¡Erupción! Lava sobre tus torres', 'bad'); burst(e.x, e.y, e.z, '#ff7a1a', 40, 6, .2);
    for (let i = 0; i < e.n && pool.length; i++) { const t = pool.splice((Math.random() * pool.length) | 0, 1)[0]; ringFx(t.x, t.z, 1.1, 0xff3b1a, 1.7, .12); shoot('lava', e.x, e.y, e.z, null, 0, null, { tower: t, ex: t.x, ey: t.g.top, ez: t.z, T: 1.7 + i * .15, arc: 6 }); }
  }
  try { for (const k of Object.keys(localStorage)) if (k.startsWith('toros-osos-best-desfiladero-')) { const n = k.replace('-desfiladero-', '-cabos-'); if (!localStorage.getItem(n)) localStorage.setItem(n, localStorage.getItem(k)); localStorage.removeItem(k); } } catch (e) { }
  const bestKey = (map, coop, d) => 'toros-osos-best-' + (map === 'valle' ? '' : map + '-') + (coop ? 'coop-' : '') + d;
  function save(mirror) { if (S.mirror && !mirror) return; try { const k = bestKey(G.map.key, S.coop, S.diffKey), b = +localStorage.getItem(k) || 0, w = S.mode === 'over' ? S.wave - 1 : S.wave; if (w > b) localStorage.setItem(k, w); } catch (e) { } }
  G.bestFor = (map, coop, k) => { try { return +localStorage.getItem(bestKey(map, coop, k)) || 0; } catch (e) { return 0; } };
  G.best = (coop, k) => G.bestFor(G.map.key, coop, k);
  // Lifetime numbers for the records screen: games, wins, enemies, gold and towers.
  const STATS = 'toros-osos-stats';
  G.stats = () => { try { return JSON.parse(localStorage.getItem(STATS) || '{}') || {}; } catch (e) { return {}; } };
  function tally(win) {
    logGame(); if (S.online) G.dropOnline(S.gid);
    if (S.tallied) return; S.tallied = 1;
    try { const s = G.stats(); s.games = (s.games || 0) + 1; if (win) s.wins = (s.wins || 0) + 1; s.kills = (s.kills || 0) + (S.kills || 0); s.gold = (s.gold || 0) + (S.earned || 0); s.towers = (s.towers || 0) + (S.built || 0); s.wave = Math.max(s.wave || 0, S.wave || 0); localStorage.setItem(STATS, JSON.stringify(s)); } catch (e) { }
  }
  G.resetRecords = () => { try { for (const k of Object.keys(localStorage)) if (k.startsWith('toros-osos-best') || k === STATS) localStorage.removeItem(k); } catch (e) { } };

  /* ---------- every finished game, for the ranking between the two ----------
     One entry per game (its gid): map, difficulty, how it was played, how far it went, and each hero's
     enemies, level and combos. Online, both phones write it down; the two lists are shared when they meet. */
  const LOG = 'toros-osos-games', LOGMAX = 1500;
  G.gameLog = () => { try { const a = JSON.parse(localStorage.getItem(LOG) || '[]'); return Array.isArray(a) ? a.filter(g => g && typeof g.id === 'string' && G.MAPS[g.map] && Array.isArray(g.h)) : []; } catch (e) { return []; } };
  // Adds games (from this phone or from the other one). A game already there stays, unless the new copy went further.
  G.addGames = function (list) {
    if (!Array.isArray(list) || !list.length) return 0;
    const by = new Map(G.gameLog().map(g => [g.id, g])); let n = 0;
    for (const g of list) {
      if (!g || typeof g.id !== 'string' || !/^[a-z0-9-]{4,40}$/.test(g.id) || !G.MAPS[g.map] || !DIFF[g.diff] || !Array.isArray(g.h) || !(+g.at > 0)) continue;
      const old = by.get(g.id);
      if (!old) { by.set(g.id, g); n++; }
      else if ((g.wave || 0) > (old.wave || 0) || (g.win && !old.win) || (old.m && !g.m && (g.wave || 0) >= (old.wave || 0))) {
        const v = Object.assign({}, old, g, { at: Math.min(old.at, g.at), win: old.win || g.win ? 1 : 0 }); if (!g.m) delete v.m; by.set(g.id, v); n++;
      }
    }
    if (n) try { localStorage.setItem(LOG, JSON.stringify([...by.values()].sort((a, b) => a.at - b.at).slice(-LOGMAX))); } catch (e) { }
    return n;
  };
  // A short fingerprint of the list: when the two phones' fingerprints match, they have the same games.
  G.logSig = () => { const a = G.gameLog(); let h = 0; for (const g of a) { const k = g.id + ':' + (g.wave || 0) + (g.win ? 'w' : '') + (g.m ? 'm' : ''); let x = 0; for (let i = 0; i < k.length; i++) x = (x * 31 + k.charCodeAt(i)) | 0; h = (h + x) | 0; } return [a.length, h]; };
  function logGame() {
    if (!S.gid || !S.map || !G.heroes.length) return;
    if (S.mode === 'win') S.won = 1;
    const g = { id: S.gid, at: Date.now(), map: S.map.key, diff: S.diffKey, mode: S.online ? 'linea' : S.coop ? 'juntos' : 'solo', win: S.won ? 1 : 0, wave: S.mode === 'over' ? Math.max(0, S.wave - 1) : S.wave, maxW: S.maxW || 0, h: G.heroes.map(h => [h.key, h.kills || 0, h.lv || 1, h.combos || 0]) };
    const r = S.rules || {}; if (r.gold || (r.lives && r.lives !== 'normal')) g.r = [r.gold || 0, r.lives || 'normal'];
    if (S.mirror) g.m = 1;                       // this phone only watched it: the other phone's copy is the good one
    G.addGames([g]); if (G.onLogged) G.onLogged(g);
  }

  /* ---------- game flow ---------- */
  function clear() {
    for (const id in projMesh) { scene.remove(projMesh[id]); delete projMesh[id]; }
    for (const e of G.enemies) removeEnemy(e); for (const t of G.towers) { meetFx(t, false); scene.remove(t.g); dropG(t.g); Wd.tower[I(t.cx, t.cz)] = null; } for (const p of G.projs) scene.remove(p.m); for (const f of G.fx) scene.remove(f.m);
    for (const t of G.towers) if (t.def.kit && G.KIT) G.KIT.gone(t, true);
    clearProps(); if (G.KIT) G.KIT.clear();
    G.enemies = []; G.towers = []; G.projs = []; G.fx = [];
  }
  // rules: { gold: extra starting gold, lives: 'normal' | 'double' | 'one', waves: 10 | 20 (all of them) | 0 (no end) }
  G.newGame = function (diffKey, coop, heroKey, rules = {}) {
    clear(); const d = DIFF[diffKey], m = G.map, tn = m.tune || {};
    S = G.S = { mode: 'play', map: m, mk: MARKET.flat, plan: null, seed: (Math.random() * 1e6) | 0, erupt: 16, crashed: false, coop: !!coop, diff: d, diffKey, gold: d.gold + (coop ? 50 : 0) + (tn.gold || 0), lives: Math.max(5, d.lives + (tn.lives || 0)), wave: 0, waveActive: false, waveT: 0, queue: [], timer: 0, speed: 1, paused: false, endless: false, kills: 0, earned: 0, seen: {}, t: 0 };
    Object.assign(S, { st: [newSt(), newSt()], focus: 0, leaks: 0, perfect: 0, duo: 0, gifts: [], pick: null, mod: null, blk: m.blockade ? m.blockade.n : 0 });
    S.rules = rules; S.gold += rules.gold || 0; if (rules.lives === 'double') S.lives *= 2; if (rules.lives === 'one') S.lives = 1;
    S.maxW = maxWaves(rules.waves, m); if (!S.maxW) S.endless = true;
    placeHeroes(coop ? [['lucho', 'N'], ['yorka', 'S']] : [[heroKey || 'lucho', 'ALL']]);
    for (const h of G.heroes) h.remote = NET.role === 'host' && h.idx !== NET.me;
    for (const mk of G.markers) mk.visible = false;
    if (m.market) { const a = 7 + ((Math.random() * 3) | 0), b = 13 + ((Math.random() * 4) | 0), md = MOODS[m.market] || MOODS.stock; S.plan = { 1: md.first, [a]: md.hot, [b]: md.hot, 19: md.hot, 10: md.w10, 20: md.w20 }; }
    S.meet = 14; S.gid = Date.now().toString(36) + ((Math.random() * 1296) | 0).toString(36);
    setMarket(G.marketAt(1));
    if (m.kit) G.KIT.newGame();
  };
  G.toMenu = function () { if (S.mode === 'play' && S.wave > 0 && !S.suspended && !S.online) tally(false); /* online, a game left halfway waits in the room */ clear(); S = G.S = { mode: 'menu', map: G.map, mk: MARKET.flat, speed: 1, paused: false, wave: 0, gold: 0, lives: 0, t: 0, diff: DIFF.normal }; if (G.mapFx && G.mapFx.market) G.mapFx.market('flat'); placeHeroes([['lucho', 'N'], ['yorka', 'S']]); G.heroes[0].ang = G.heroes[0].g.rotation.y = -1.9; G.heroes[1].ang = G.heroes[1].g.rotation.y = -1.2; for (const m of G.markers) m.visible = false; };
  // "Otros juegos" borrow the island, the models and the effects, and run their own rules (otros.js).
  G.toArcade = function () { G.toMenu(); for (const h of G.heroes) { scene.remove(h.g); disposeObj(h.g); } G.heroes = []; S.mode = 'arcade'; };
  G.fxKit = { ring: (...a) => ringFx(...a), flash: (...a) => flashFx(...a), tick: dt => tickFx(dt) };
  /* What the special maps (especial.js and each mapa-*.js) use from the rules. fxk(name, …) runs one of the map's own effects here and on the guest's phone. */
  const fxk = (name, ...a) => { if (host()) NET.out.push(['k', name, a]); const k = G.map.kit; if (k && k.fx && k.fx[name]) k.fx[name](...a); };
  G.core = { T, unit, TW, EN, V, P, ST, get S() { return S; }, get scene() { return scene; }, get camera() { return camera; }, hurt, kill, spawn, place, removeEnemy, shoot, burst, particle, particleBurst, ringFx, flashFx, lightning, addFx, heroHurt, heroXp, sfx, ui, rnd, d2, pick, setModel, meetFx, nearestWalk: (x, z) => nearestWalk(x, z), roadAt, roadPt, addProp, delProp, blockHurt, stat, fxk, costMul, setMarket, r2 };
  /* Orders that also work from the guest's phone (net.js sends them to the phone that runs the game): G.cmdX(name, hero, …). */
  const tAt = (cx, cz) => Wd.inb(cx, cz) ? Wd.tower[I(cx, cz)] : null;
  G.XC = {
    // mark an enemy: every tower and hero that can reach it shoots at it first (again to let it go)
    focus(h, id) { const e = G.enemies.find(o => o.id === id && o.alive); S.focus = e && S.focus !== id ? id : 0; if (S.focus) sfx('click'); return true; },
    mode(h, cx, cz, m) { const t = tAt(cx, cz); if (!t || !t.def.kit) return false; t.mode = m & 3; return true; },
    gift(h, id) { return !!G.KIT && G.KIT.take(h, id); },
    duo(h) { return !!G.KIT && G.KIT.duo(h); },
    // Bolivia: the players block the road themselves (a few barricades, one more after every wave)
    block(h, x, z) {
      const b = S.map.blockade, why = G.blockWhy(x, z); if (why) { ui('toast', why, 'bad'); sfx('error'); return false; }
      const hp = Math.round(b.hp * Math.pow(G.waveMul(Math.max(1, S.wave)), .85) * (S.coop ? 1.15 : 1));
      { const pd = roadAt(Math.floor(x) + .5, Math.floor(z) + .5), k = Object.keys(pd)[0], rp = roadPt(k, pd[k]); addProp(b.kind || 'bloqueo', Math.floor(x) + .5, Math.floor(z) + .5, { hp, max: hp, a: Math.atan2(rp.dx, rp.dz) }); } S.blk--; if (h) stat(h.idx, 'blocks');
      burst(Math.floor(x) + .5, .3, Math.floor(z) + .5, '#8a8f9c', 16, 2.6, .12); sfx('build'); return true;
    },
    unblock(h, id) { const p = G.props.find(o => o.id === id && o.keep && o.block); if (!p) return false; burst(p.x, .3, p.z, '#8a8f9c', 10, 2, .1); delProp(p); sfx('sell'); return true; }
  };
  G.blockWhy = (x, z) => { const b = S.map.blockade, cx = Math.floor(x), cz = Math.floor(z); if (!b) return 'Aquí no se puede bloquear.'; if (S.blk <= 0) return 'No les quedan bloqueos. Ganan uno al superar cada oleada.'; if (!Wd.inb(cx, cz) || Wd.kind[I(cx, cz)] !== Wd.K.PATH) return 'El bloqueo va sobre el camino.'; const pd = roadAt(cx + .5, cz + .5); for (const k in pd) if (pd[k] < (b.far || 5) || pd[k] > Wd.paths[k].len - 2.5) return pd[k] < (b.far || 5) ? 'Muy cerca de donde salen: bloqueen más adelante.' : 'Muy cerca de la terminal: bloqueen más atrás.'; if (!Object.keys(pd).length) return 'El bloqueo va sobre el camino.'; if (G.props.some(p => p.block && Math.hypot(p.x - cx - .5, p.z - cz - .5) < 2.2)) return 'Ya hay un bloqueo ahí cerca.'; return ''; };
  G.cmdX = (name, h, ...a) => S.mode === 'play' && G.XC[name] ? G.XC[name](h, ...a) : false;
  G.continueEndless = function () { S.endless = true; S.mode = 'play'; S.timer = 15; if (KIT()) KIT().afterWave(S.wave); };

  /* ---------- saved games: everything needed to pick a game up again later ---------- */
  // Shots in the air are left out; the rest comes back as it was.
  const SAVE = 'toros-osos-save', r3 = v => Math.round((v || 0) * 1000) / 1000;
  G.saveState = function () {
    if ((S.mode !== 'play' && S.mode !== 'win') || S.mirror || S.husk) return null;   // 'win': online, to go on with endless waves
    return {
      v: 1, map: G.map.key, at: Date.now(), gid: S.gid, eid, pid,
      S: { gold: S.gold, lives: S.lives, wave: S.wave, waveActive: S.waveActive, waveT: r3(S.waveT), queue: (S.queue || []).map(q => [r3(q.t), q.type, q.lane]), timer: r3(S.timer), mk: S.mk.key, plan: S.plan, seed: S.seed, erupt: r3(S.erupt), meet: r3(S.meet), crashed: !!S.crashed, coop: S.coop, diffKey: S.diffKey, endless: !!S.endless, maxW: S.maxW, rules: S.rules || {}, kills: S.kills, earned: S.earned, built: S.built || 0, seen: S.seen, t: r3(S.t), waveLost: S.waveLost || 0, mode: S.mode, speed: S.speed || 1, paused: S.paused ? 1 : 0,
        st: S.st, focus: S.focus || 0, leaks: S.leaks || 0, perfect: S.perfect || 0, duo: r3(S.duo), gifts: S.gifts || [], pick: S.pick || null, blk: S.blk || 0, kx: S.kx || null },
      towers: G.towers.map(t => [t.cx, t.cz, t.type, t.lv, r3(t.cd), r3(t.stun), t.meet ? 1 : 0, r3(t.buff), t.spent, t.kills, t.earned, t.owner, t.mode || 0, t.k || {}]),
      props: G.props.filter(p => p.keep).map(p => [p.kind, r3(p.x), r3(p.z), r3(p.a), Math.round(p.hp), Math.round(p.max), r3(p.life), p.st || 0]),
      enemies: G.enemies.filter(e => e.alive).map(e => [e.id, e.type, e.lane, r3(e.d), r3(e.hp), r3(e.max), r3(e.off), r3(e.frozen), r3(e.slowT), r3(e.slowF), r3(e.dash), r3(e.cd), r3(e.atk), r3(e.sc), r3(e.stun), r3(e.rev), r3(e.burnT), r3(e.burnD), r3(e.vulnT), r3(e.vulnF), e.sh || 0, e.ph || 0]),
      heroes: G.heroes.map(h => [h.key, h.half, r3(h.x), r3(h.z), r3(h.ang), r3(h.hp), h.max, h.lv, h.xp, r3(h.cd), r3(h.ko), r3(h.cds[0]), r3(h.cds[1]), r3(h.buff), r3(h.last), h.kills, h.combos, h.tp])
    };
  };
  G.loadState = function (st) {
    if (!st || st.v !== 1 || !G.MAPS[st.map] || !st.S || !DIFF[st.S.diffKey] || !st.heroes || !st.heroes.length) return false;
    const s = st.S;
    if (G.map.key !== st.map) G.loadMap(st.map);
    G.newGame(s.diffKey, s.coop, st.heroes[0][0], s.rules || {});
    Object.assign(S, { gold: s.gold, lives: s.lives, wave: s.wave, waveActive: !!s.waveActive, waveT: s.waveT, queue: (s.queue || []).filter(q => EN[q[1]]).map(([t, type, lane]) => ({ t, type, lane })), timer: s.timer, plan: s.plan || S.plan, seed: s.seed, erupt: s.erupt, meet: s.meet || 14, crashed: !!s.crashed, endless: !!s.endless, maxW: maxWaves(s.maxW, G.map), kills: s.kills, earned: s.earned, built: s.built, seen: s.seen || {}, t: s.t, waveLost: s.waveLost || 0, gid: st.gid || S.gid });
    Object.assign(S, { focus: s.focus || 0, leaks: s.leaks || 0, perfect: s.perfect || 0, duo: s.duo || 0, gifts: Array.isArray(s.gifts) ? s.gifts : [], pick: s.pick || null, blk: s.blk === undefined ? S.blk : s.blk, kx: s.kx || null });
    if (Array.isArray(s.st)) s.st.forEach((o, i) => { if (S.st[i] && o) Object.assign(S.st[i], o); });
    if (S.map.kit) G.KIT.loaded();
    if (s.mode === 'win') S.mode = 'win';
    setMarket(MARKET[s.mk] || G.marketAt(Math.max(1, S.wave + (S.waveActive ? 0 : 1))));
    for (const [cx, cz, type, lv, cd, stun, meet, buff, spent, kills, earned, owner, mode, k] of st.towers || []) {
      if (!TW[type] || !Wd.inb(cx, cz) || Wd.tower[I(cx, cz)]) continue;
      const t = { type, def: TW[type], lv: Math.max(0, Math.min(TW[type].br ? 4 : 2, lv)), cx, cz, x: cx + .5, z: cz + .5, cd, stun, meet, buff, spent, kills, earned, owner, mode: mode || 0, k: k && typeof k === 'object' ? k : {}, g: null };
      setModel(t); t.pop = 0; Wd.tower[I(cx, cz)] = t; G.towers.push(t);
    }
    for (const [kind, x, z, a, hp, max, life, pst] of st.props || []) if (PROPS[kind]) addProp(kind, x, z, { a, hp, max, life, st: pst });
    for (const [id, type, lane, d, hp, max, off, frozen, slowT, slowF, dash, cd, atk, sc, stun, rev, burnT, burnD, vulnT, vulnF, sh, ph] of st.enemies || []) {
      if (!EN[type] || !Wd.paths[(EN[type].fly ? 'F' : '') + lane]) continue;
      const e = spawn(type, lane, d); Object.assign(e, { id, hp, max, off, frozen, slowT, slowF, dash, cd, atk, sc: sc || 1, stun: stun || 0, rev: rev || 0, burnT: burnT || 0, burnD: burnD || 0, vulnT: vulnT || 0, vulnF: vulnF || 0, sh: sh || 0, ph: ph || 0 }); place(e, 0); e.g.position.set(e.x, e.y, e.z); e.g.scale.setScalar(e.sc);
    }
    eid = Math.max(st.eid || 0, ...G.enemies.map(e => e.id)); pid = Math.max(pid, st.pid || 0);
    for (const a of st.heroes) {
      const h = G.heroes.find(o => o.key === a[0]); if (!h) continue;
      const [, , x, z, ang, hp, max, lv, xp, cd, ko, cd0, cd1, buff, last, kills, combos, tp] = a;
      Object.assign(h, { x, z, rx: x, rz: z, ang, tAng: ang, rang: ang, hp, max, lv, xp, cd, ko, cds: [cd0, cd1], buff, last, kills, combos, tp, path: [], dest: { x, z } });
      h.g.position.set(x, ko > 0 ? .25 : 0, z); h.g.rotation.y = ang; if (ko > 0) h.g.rotation.z = Math.PI / 2;
    }
    return true;
  };
  // One slot on this device: written after every wave, every few seconds and when the game is left; gone when the game ends.
  G.autosave = function () {
    if (S.mode !== 'play' || S.mirror || S.online || !S.wave) return false;
    try { localStorage.setItem(SAVE, JSON.stringify(G.saveState())); return true; } catch (e) { return false; }
  };
  G.savedGame = () => { try { const st = JSON.parse(localStorage.getItem(SAVE) || 'null'); return st && st.v === 1 && G.MAPS[st.map] && st.S && DIFF[st.S.diffKey] ? st : null; } catch (e) { return null; } };
  G.dropSave = gid => { try { const st = G.savedGame(); if (!gid || !st || st.gid === gid) localStorage.removeItem(SAVE); } catch (e) { } };
  // Online games get their own slot (both phones keep it), so the two can pick the game up again from their room.
  const SAVE_ON = 'toros-osos-save-online'; let keptAt = 0;
  G.okSave = st => !!(st && st.v === 1 && G.MAPS[st.map] && st.S && DIFF[st.S.diffKey] && Array.isArray(st.heroes) && st.heroes.length);
  G.keepOnline = (st, now) => { if (!G.okSave(st) || !st.S.coop || (!now && Date.now() - keptAt < 10000)) return; keptAt = Date.now(); try { localStorage.setItem(SAVE_ON, JSON.stringify(st)); } catch (e) { } };
  G.onlineSaved = () => { try { const st = JSON.parse(localStorage.getItem(SAVE_ON) || 'null'); return G.okSave(st) ? st : null; } catch (e) { return null; } };
  G.dropOnline = gid => { try { const st = G.onlineSaved(); if (!gid || !st || st.gid === gid) localStorage.removeItem(SAVE_ON); } catch (e) { } };
  G.suspend = () => { if (G.autosave()) S.suspended = true; return !!S.suspended; };
  G.step = function (dt) {
    if (S.mode !== 'play') return; S.t += dt;
    if (S.map.eruption && S.waveActive && (S.erupt -= dt) <= 0) { S.erupt = S.map.eruption.every; erupt(); }
    if (S.map.meeting && S.waveActive && (S.meet -= dt) <= 0) { S.meet = S.map.meeting.every; meeting(); }
    updWave(dt); updEnemies(dt); updTowers(dt); if (G.props.length) updProps(dt); for (const h of G.heroes) updHero(h, dt); updProjs(dt);
    { const kt = KIT(); if (kt) kt.step(dt); }
    if (G.enemies.some(e => !e.alive)) G.enemies = G.enemies.filter(e => e.alive);
    tickFx(dt);
  };
  function tickFx(dt) {
    for (let i = G.fx.length - 1; i >= 0; i--) { const f = G.fx[i]; f.life -= dt; if (f.life <= 0) { scene.remove(f.m); if (!f.shared) f.m.material.dispose(); G.fx.splice(i, 1); } else if (f.f) f.f(f.m, 1 - f.life / f.max); }
    updParticles(dt);
    G.heroes.forEach((h, i) => { const m = G.markers[i]; if (m && m.visible) { m.t += dt; m.scale.setScalar(.35 + Math.sin(m.t * 8) * .05); if (!h.path.length) m.visible = false; } });
  }

  /* ---------- online mirror ---------- */
  const PK = ['arrow', 'ball', 'bolt', 'coin', 'star', 'rock', 'lava', 'paper', 'coco', 'gaze'];
  // Host: everything the guest needs to draw this moment.
  let snapN = 0;
  G.snapshot = function () {
    return {
      S: [S.gold, S.lives, S.wave, S.waveActive ? 1 : 0, S.queue ? S.queue.length : 0, r1(S.timer || 0), S.mk.key, S.endless ? 1 : 0, S.mode, S.speed, S.paused ? 1 : 0, S.kills, S.earned, S.maxW, r1(G.cam.shake), S.focus || 0, Math.round(S.duo || 0), S.blk || 0, S.pick ? [S.pick.who, S.pick.opts, S.pick.rare ? 1 : 0] : 0, S.gifts || [], S.leaks || 0, S.perfect || 0, S.kx || 0, r2(S.t)],
      st: S.mode !== 'play' || (snapN++ % 12) === 0 ? S.st : undefined,
      h: G.heroes.map(h => [r2(h.x), r2(h.z), r2(h.ang), Math.round(h.hp), Math.round(h.max), h.lv, Math.round(h.xp), r1(h.ko), r1(h.cds[0]), r1(h.cds[1]), h.buff > 0 ? 1 : 0, h.combos, h.kills, h.tp, h.swing > .5 ? 1 : 0]),
      e: G.enemies.filter(e => e.alive).map(e => [e.id, e.type, r2(e.x), r2(e.z), r2(e.ang), Math.round(e.hp), Math.round(e.max), e.frozen > 0 ? 1 : 0, r2(e.sc), e.slowT > 0 ? 1 : 0, e.dash > 0 ? 1 : 0, (e.burnT > 0 ? 1 : 0) | (e.stun > 0 ? 2 : 0) | (e.rev > 0 ? 4 : 0) | (e.hid ? 8 : 0) | (e.sh > 0 ? 16 : 0)]),
      t: G.towers.map(t => [t.cx, t.cz, t.type, t.lv, t.g.head && !t.g.spin ? r2(t.g.head.rotation.y) : 0, t.stun > 0 ? (t.meet ? 2 : 1) : 0, t.buff > 0 ? 1 : 0, t.kills, t.earned, t.spent, t.mode || 0, t.def.snap ? t.def.snap(t) : 0]),
      q: G.props.map(p => [p.id, p.kind, r2(p.x), r2(p.z), r2(p.a || 0), p.max ? Math.max(0, Math.round(p.hp / p.max * 100)) : 100, p.st || 0]),
      p: G.projs.map(p => [p.id, PK.indexOf(p.kind), r2(p.m.position.x), r2(p.m.position.y), r2(p.m.position.z)])
    };
  };
  // Guest: replay one recorded effect.
  const vA = new T.Vector3(), vB = new T.Vector3();
  G.playFx = function (ev) {
    const k = ev[0];
    if (k === 'b') burst(ev[1], ev[2], ev[3], ev[4], ev[5], ev[6], ev[7], ev[8]);
    else if (k === 'r') ringFx(ev[1], ev[2], ev[3], ev[4], ev[5], ev[6]);
    else if (k === 'f') flashFx(ev[1], ev[2], ev[3], ev[4], ev[5], ev[6]);
    else if (k === 'l') lightning(vA.set(ev[1], ev[2], ev[3]), vB.set(ev[4], ev[5], ev[6]));
    else if (k === 's') G.sfx && G.sfx(ev[1]);
    else if (k === 'u') G.ui && G.ui[ev[1]] && G.ui[ev[1]](...ev[2]);
    else if (k === 'k') { const kd = G.map.kit; if (kd && kd.fx && kd.fx[ev[1]]) kd.fx[ev[1]](...ev[2]); }
  };
  const projMesh = {};
  // Guest: bring the local copy of the world in line with a snapshot.
  G.applySnap = function (sn) {
    const s = sn.S, prevMk = S.mk && S.mk.key;
    Object.assign(S, { gold: s[0], lives: s[1], wave: s[2], waveActive: !!s[3], timer: s[5], mk: MARKET[s[6]] || MARKET.flat, endless: !!s[7], mode: s[8], speed: s[9], paused: !!s[10], kills: s[11], earned: s[12], maxW: s[13] });
    S.queue = { length: s[4] }; if (s[14] > G.cam.shake) G.cam.shake = s[14];
    S.focus = s[15] || 0; S.duo = s[16] || 0; S.blk = s[17] || 0; S.pick = s[18] ? { who: s[18][0], opts: s[18][1], rare: !!s[18][2] } : null; S.leaks = s[20] || 0; S.perfect = s[21] || 0; S.kx = s[22] || null; if (s[23] !== undefined) S.t = s[23];
    if (s[19] && (!S.gifts || s[19].length !== S.gifts.length)) { S.gifts = s[19]; if (S.map.kit) G.KIT.loaded(); }
    if (sn.st) S.st = sn.st;
    if (S.mode === 'play' && !S.waveActive && S.wave > (S.savedW || 0)) { S.savedW = S.wave; save(1); }
    const ended = (S.mode === 'over' || S.mode === 'win') && S.ended !== S.mode;   // written down below, once the heroes are up to date
    if (S.mk.key !== prevMk && G.mapFx && G.mapFx.market) G.mapFx.market(S.mk.key);
    // towers
    const seenT = new Set();
    for (const a of sn.t) {
      const [cx, cz, type, lv] = a, i = I(cx, cz); let t = Wd.tower[i]; seenT.add(i);
      if (t && t.type !== type) { dropTower(t); G.towers.splice(G.towers.indexOf(t), 1); t = null; }
      if (!t) { t = { type, def: TW[type], lv, cx, cz, x: cx + .5, z: cz + .5, stun: 0, buff: 0, kills: 0, earned: 0, spent: 0, mode: 0, k: {}, g: null }; setModel(t); Wd.tower[i] = t; G.towers.push(t); for (const o of G.heroes) if (o.path.length) G.moveHero(o, o.dest.x, o.dest.z, true); }
      else if (t.lv !== lv) { t.lv = lv; setModel(t); }
      t.hr = a[4]; t.stun = a[5]; t.buff = a[6]; t.kills = a[7]; t.earned = a[8]; t.spent = a[9]; t.mode = a[10] || 0; t.sx = a[11] || 0;
    }
    for (const t of G.towers.slice()) { const i = I(t.cx, t.cz); if (!seenT.has(i)) { dropTower(t); G.towers.splice(G.towers.indexOf(t), 1); } }
    // enemies
    const byId = new Map(G.enemies.map(e => [e.id, e])), keep = [];
    for (const a of sn.e) {
      let e = byId.get(a[0]);
      if (!e) { e = mirrorEnemy(a[1]); e.id = a[0]; e.x = a[2]; e.z = a[3]; e.ang = a[4]; e.vx = Math.sin(a[4]); e.vz = Math.cos(a[4]); }
      byId.delete(a[0]); e.tx = a[2]; e.tz = a[3]; e.tang = a[4]; e.hp = a[5]; e.max = a[6]; e.fz = a[7]; e.sc = a[8]; e.sl = a[9]; e.dsh = a[10]; e.fl = a[11] || 0; keep.push(e);
    }
    for (const e of byId.values()) removeEnemy(e);
    G.enemies = keep;
    // props
    { const have = new Map(G.props.map(p => [p.id, p])), kp = [];
      for (const a of sn.q || []) { let p = have.get(a[0]); if (p && p.kind !== a[1]) p = null; else have.delete(a[0]); if (!p) { if (!PROPS[a[1]]) continue; p = Object.assign({ id: a[0], kind: a[1], x: a[2], z: a[3], a: a[4], t: 0, hit: 0, max: 100, hp: 100, st: a[6] || 0 }, PROPS[a[1]].base, { pd: null, block: false, max: 100, hp: 100 }); propModel(p); } if (a[5] < p.hp) p.hit = .15; p.x = a[2]; p.z = a[3]; p.a = a[4]; p.hp = a[5]; p.st = a[6]; p.g.position.set(p.x, p.y || 0, p.z); p.g.rotation.y = p.a; kp.push(p); }
      for (const p of have.values()) { scene.remove(p.g); dropG(p.g); if (p.bar) scene.remove(p.bar); }
      G.props = kp; }
    // heroes
    sn.h.forEach((a, i) => {
      const h = G.heroes[i]; if (!h) return; const mine = i === NET.me, wasKo = h.ko > 0;
      Object.assign(h, { hp: a[3], max: a[4], lv: a[5], xp: a[6], ko: a[7], buff: a[10], combos: a[11], kills: a[12] }); h.cds[0] = a[8]; h.cds[1] = a[9];
      if (a[14] && h.swing <= 0) h.swing = 1;
      if (!mine) { h.rx = a[0]; h.rz = a[1]; h.rang = a[2]; }
      else if (h.ko > 0 || a[13] !== h.tp) { h.x = a[0]; h.z = a[1]; h.path = []; }
      h.tp = a[13];
      if (h.ko > 0 && !wasKo) { h.g.rotation.z = Math.PI / 2; h.path = []; } if (h.ko <= 0 && wasKo) h.g.rotation.z = 0;
    });
    // projectiles
    const live = new Set();
    for (const a of sn.p) {
      live.add(a[0]); let m = projMesh[a[0]];
      if (!m) { const kind = PK[a[1]], sz = PS[kind]; m = projMesh[a[0]] = new T.Mesh(unit, PM[kind]); m.scale.set(sz[0], sz[1], sz[2]); m.position.set(a[2], a[3], a[4]); scene.add(m); }
      m.userData.t = [a[2], a[3], a[4]];
    }
    for (const id in projMesh) if (!live.has(+id)) { scene.remove(projMesh[id]); delete projMesh[id]; }
    if (ended) { S.ended = S.mode; save(1); tally(S.mode === 'win'); }
  };
  function mirrorEnemy(type) {
    const def = EN[type] || EN.s, g = model(EN[type] ? type : 's');
    const e = { type, def, g, x: 0, z: 0, y: 0, vx: 0, vz: 1, ang: 0, alive: true, hp: 1, max: 1, t: Math.random() * 6, hit: 0, sc: def.sc || 1, fly: !!def.fly, ice: null };
    const w = def.boss ? 1.6 : def.big ? .8 : .5, bg = new T.Group(), a = new T.Mesh(barGeo, barBg), b = new T.Mesh(barFgGeo, def.boss ? barBoss : barFg);
    a.scale.set(w + .06, def.boss ? .16 : .11, 1); b.scale.set(w, def.boss ? .1 : .06, 1); b.position.set(-w / 2, 0, .001); a.renderOrder = 20; b.renderOrder = 21; bg.add(a, b); bg.visible = false; bg.w = w; bg.fg = b; e.bar = bg;
    scene.add(g, bg); return e;
  }
  // Guest: animate the mirrored world between snapshots, and move our own hero right away.
  G.clientStep = function (dt) {
    S.t = (S.t || 0) + dt; if (S.timer > 0 && !S.waveActive && !S.paused) S.timer = Math.max(0, S.timer - dt * S.speed);
    for (const e of G.enemies) {
      const k = Math.min(1, dt * 10), dx = e.tx - e.x, dz = e.tz - e.z, L = Math.hypot(dx, dz);
      if (L > 3) { e.x = e.tx; e.z = e.tz; } else { e.x += dx * k; e.z += dz * k; }
      if (L > .01) { e.vx = dx / L; e.vz = dz / L; }
      e.t += dt; iceFx(e, !!e.fz); if (e.def.stealth) setHid(e, !!(e.fl & 8)); if (e.fl & 7) stateFx(e, dt, e.fl & 1, e.fl & 2, e.fl & 4);
      if (e.fz || e.fl & 2) { frozenPose(e, dt); continue; }
      if (e.sl && Math.random() < dt * 4) particle(e.x + rnd(-.2, .2), e.y + .5, e.z + rnd(-.2, .2), 0, .6, 0, '#bfeeff', .07, .5, 0);
      if (e.dsh && Math.random() < dt * 25) particle(e.x + rnd(-.3, .3), .15, e.z + rnd(-.3, .3), -e.vx * 1.5, .8, -e.vz * 1.5, '#c8b27a', .14, .5, 2);
      animEnemy(e, dt, e.def.spd * (e.sl ? .6 : 1) * (e.dsh ? 2.5 : 1));
    }
    for (const t of G.towers) {
      popTower(t, dt); const g = t.g; t.stars.visible = t.stun === 1; meetFx(t, t.stun === 2); if (t.stun) t.stars.rotation.y += dt * 6;
      if (t.buff && Math.random() < dt * 5) particle(t.x + rnd(-.3, .3), g.top, t.z + rnd(-.3, .3), 0, 1, 0, '#ffc83d', .08, .6, 0);
      if (t.def.kit) { G.KIT.towerFx(t, dt); }
      if (!g.head) continue;
      if (g.spin) { if (!t.stun) g.head.rotation.y += dt * 1.6; if (t.type === 'frost') g.head.position.y = g.top - .2 + Math.sin(S.t * 2.4 + t.x) * .05; }
      else { let da = (t.hr || 0) - g.head.rotation.y; while (da > Math.PI) da -= 6.283; while (da < -Math.PI) da += 6.283; g.head.rotation.y += da * Math.min(1, dt * 12); }
    }
    for (const h of G.heroes) {
      h.t += dt; const g = h.g;
      if (h.ko > 0) { g.position.set(h.x, .25, h.z); continue; }
      let moving = false;
      if (h.idx === NET.me) {
        if (h.mv && Math.hypot(h.mv.x, h.mv.z) > .2) { h.path = []; h.kb = true; G.markers[h.idx].visible = false; moving = walk(h, h.mv.x, h.mv.z, dt); }
        else if (h.path.length) { const p = h.path[0], dx = p.x - h.x, dz = p.z - h.z, L = Math.hypot(dx, dz), step = 3.6 * dt; if (L <= step) { h.x = p.x; h.z = p.z; h.path.shift(); } else { h.x += dx / L * step; h.z += dz / L * step; h.tAng = Math.atan2(dx, dz); } moving = true; }
        else { let best = null, bd = h.def.range * h.def.range; for (const e of G.enemies) { const dd = d2(e.x, e.z, h.x, h.z); if (dd < bd) { bd = dd; best = e; } } if (best) h.tAng = Math.atan2(best.x - h.x, best.z - h.z); }
      } else { const dx = h.rx - h.x, dz = h.rz - h.z, L = Math.hypot(dx, dz); if (L > 2.5) { h.x = h.rx; h.z = h.rz; } else { const k = Math.min(1, dt * 14); h.x += dx * k; h.z += dz * k; } moving = L > .04; h.tAng = h.rang; }
      animHero(h, dt, moving);
    }
    for (const p of G.props) animProp(p, dt);
    if (S.map.kit) G.KIT.frame(dt);
    for (const id in projMesh) { const m = projMesh[id], t = m.userData.t, k = Math.min(1, dt * 16); if (!t) continue; const dx = t[0] - m.position.x, dy = t[1] - m.position.y, dz = t[2] - m.position.z; m.position.x += dx * k; m.position.y += dy * k; m.position.z += dz * k; if (Math.abs(dx) + Math.abs(dz) > .01) m.lookAt(t[0], t[1], t[2]); }
    tickFx(dt);
  };
  // Guest: start an empty mirror of a match (towers and enemies arrive with the first snapshot).
  G.startMirror = function (diffKey, rules) {
    clear(); for (const id in projMesh) { scene.remove(projMesh[id]); delete projMesh[id]; }
    const d = DIFF[diffKey] || DIFF.normal;
    S = G.S = { mode: 'play', map: G.map, mk: MARKET.flat, coop: true, diff: d, diffKey, gold: 0, lives: 0, wave: 0, waveActive: false, queue: { length: 0 }, timer: 0, speed: 1, paused: false, endless: false, kills: 0, earned: 0, seen: {}, t: 0, rules: rules || {}, maxW: maxWaves((rules || {}).waves, G.map), mirror: true, st: [newSt(), newSt()], focus: 0, duo: 0, gifts: [], pick: null, mod: null, blk: 0 };
    if (G.map.kit) G.KIT.newGame();
    placeHeroes([['lucho', 'N'], ['yorka', 'S']]);
    for (const mk of G.markers) mk.visible = false;
    if (G.mapFx && G.mapFx.market) G.mapFx.market('flat');
  };

  /* ---------- selection helpers ---------- */
  const ghosts = {}, ghostMat = new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: .6 });
  G.showRing = function (x, z, r, color) { G.ring.visible = true; G.ring.position.set(x, .06, z); G.ring.scale.setScalar(r); G.ring.children[0].material.color.set(color); G.ring.children[1].material.color.set(color); };
  G.hideRing = () => { G.ring.visible = false; };
  // slot 'm' follows the mouse/finger; slots 0 and 1 sit in front of each hero when they build with keys or a pad
  const slots = {};
  function slot(k) {
    if (slots[k]) return slots[k];
    const cell = new T.Mesh(new T.PlaneGeometry(.96, .96), new T.MeshBasicMaterial({ color: 0x7dff5a, transparent: true, opacity: .5, depthWrite: false })); cell.rotation.x = -Math.PI / 2; cell.visible = false; scene.add(cell);
    const ring = new T.Mesh(ringGeo, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .7, side: T.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.visible = false; scene.add(ring);
    return slots[k] = { ghosts: {}, cell, ring };
  }
  G.setGhost = function (k, type, cx, cz, ok, ringCol) {
    const s = slot(k); for (const t in s.ghosts) s.ghosts[t].visible = false;
    if (!type) { s.cell.visible = false; s.ring.visible = false; return; }
    let g = s.ghosts[type]; if (!g) { g = s.ghosts[type] = VOX.TOWER[type](1); g.traverse(o => { if (o.isMesh) { o.material = o.material === VOX.MAT ? ghostMat : o.material; o.castShadow = false; } }); scene.add(g); }
    g.visible = true; g.position.set(cx + .5, 0, cz + .5); s.cell.visible = true; s.cell.position.set(cx + .5, .03, cz + .5); s.cell.material.color.set(ok ? 0x7dff5a : 0xff4a4a);
    s.ring.visible = !!TW[type].range; if (s.ring.visible) { s.ring.position.set(cx + .5, .06, cz + .5); s.ring.scale.setScalar(TW[type].range[0]); s.ring.material.color.set(ok ? (ringCol || 0xffffff) : 0xff6a5a); }
  };
  G.showTerritory = (half, on) => { if (G.terr[half]) G.terr[half].visible = on; };

  function buildTerr() {
    for (const k in G.terr || {}) { scene.remove(G.terr[k]); G.terr[k].geometry.dispose(); }
    G.terr = {};
    for (const [half, col] of [['N', 0x4f8dff], ['S', 0xff5fa2]]) {
      const bx = []; for (let z = 0; z < G.H; z++) for (let x = 0; x < G.W; x++) if (G.half(x, z) === half && Wd.kind[I(x, z)] === Wd.K.GRASS && !Wd.hgt[I(x, z)] && !Wd.block[I(x, z)]) bx.push([x + .5, .015, z + .5, .94, .02, .94, '#ffffff']);
      const m = new T.Mesh(VOX.geo(bx), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: .22, depthWrite: false })); m.visible = false; scene.add(m); G.terr[half] = m;
    }
  }
  G.initGame = function () {
    scene = G.scene; camera = G.camera;
    pMesh = new T.InstancedMesh(unit, new T.MeshLambertMaterial({ color: 0xffffff }), PN); pMesh.frustumCulled = false; pm.makeScale(0, 0, 0); for (let i = 0; i < PN; i++) { pMesh.setMatrixAt(i, pm); pMesh.setColorAt(i, pc.set('#fff')); } scene.add(pMesh);
    const ring = new T.Group(); ring.add(new T.Mesh(ringGeo, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .85, side: T.DoubleSide, depthWrite: false })), new T.Mesh(discGeo, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .13, side: T.DoubleSide, depthWrite: false }))); ring.rotation.x = -Math.PI / 2; ring.visible = false; scene.add(ring); G.ring = ring;
    G.markers = [0x8fc0ff, 0xff9fca].map(c => { const mk = new T.Mesh(ringGeo, new T.MeshBasicMaterial({ color: c, transparent: true, opacity: .95, side: T.DoubleSide, depthWrite: false })); mk.rotation.x = -Math.PI / 2; mk.visible = false; mk.t = 0; scene.add(mk); return mk; });
    const aim = new T.Mesh(discGeo, new T.MeshBasicMaterial({ color: 0xffc83d, transparent: true, opacity: .3, side: T.DoubleSide, depthWrite: false })); aim.rotation.x = -Math.PI / 2; aim.visible = false; scene.add(aim); G.aimDisc = aim;
    // each player's half, tinted while they are choosing where to build
    buildTerr(); G.onMap = () => { clear(); buildTerr(); if (S.mode === 'menu') G.toMenu(); };
    G.toMenu();
  };

  // Small pictures of every model for the buttons and the wave preview.
  let TR = null;
  G.makeThumbs = function (list) {
    if (!TR) {
      const r = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); r.setSize(128, 128, false);
      const sc = new T.Scene(); sc.add(new T.HemisphereLight(0xffffff, 0xa09078, 1.7)); const dl = new T.DirectionalLight(0xffffff, 2.2); dl.position.set(-2, 5, 4); sc.add(dl);
      TR = { r, sc, cam: new T.OrthographicCamera(-1, 1, 1, -1, .1, 60) };
    }
    const { r, sc, cam } = TR, out = {}, box = new T.Box3(), c = new T.Vector3(), sz = new T.Vector3();
    for (const it of list) {
      sc.add(it.obj); box.setFromObject(it.fit || it.obj); box.getCenter(c); box.getSize(sz); const m = Math.max(sz.x, sz.y, sz.z) * (it.zoom || .64);
      cam.left = -m; cam.right = m; cam.top = m; cam.bottom = -m; cam.updateProjectionMatrix(); if (it.cy) c.y += it.cy; cam.position.set(c.x + 4, c.y + 3, c.z + 6); cam.lookAt(c); r.render(sc, cam); out[it.key] = r.domElement.toDataURL(); sc.remove(it.obj);
    }
    return out;
  };
})();
