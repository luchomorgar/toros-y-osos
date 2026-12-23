/* El Calabozo (Beta): a dungeon for one or for two, one room at a time. Clear a room, choose a door by what its sign
   promises (a fight, a chest, a shop, a fountain, a challenge, an elite) and go down three floors, each with its boss.
   Relics change how each hero plays and stack with each other; some only make sense as a couple.
   The phone that started runs everything; the other one mirrors the room from a short description (see pack/unpack).
   Everything of this game lives in this file: its three maps (G.addMap), its models, its sounds and its CSS. */
(function () {
  'use strict';
  const A = G.arc, T = THREE, Wd = G.world, I = Wd.I, clamp = A.clamp, rnd = A.rnd, hyp = A.hyp, wrap = A.wrap, C = VOX.C, EN = G.ENEMIES, E = VOX.ENEMY;
  const kit = () => G.ui.kit, PI2 = Math.PI * 2, pick = L => L[(Math.random() * L.length) | 0];
  // The room: 24 x 13 cells with the walls; inside, x 1..22 and z 2..11. Three doorways on the north wall (row 1), two cells each.
  const RW = 24, RH = 13, X0 = 1, X1 = 22, Z0 = 2, Z1 = 11, SLOT = [4, 11, 18], MIDX = 12;
  const inRoom = (cx, cz) => cx >= X0 && cx <= X1 && cz >= Z0 && cz <= Z1;

  /* ---------- look: the game's own bits of screen ---------- */
  const css = document.createElement('style');
  css.textContent = `
#calUI{position:absolute;inset:0;pointer-events:none;overflow:hidden}
#calFade{position:absolute;inset:0;background:#05060c;opacity:0;transition:opacity .26s linear}
#calFade.on{opacity:1}
#calFade b{position:absolute;left:0;right:0;top:40%;text-align:center;font-size:clamp(26px,6vw,48px);font-weight:800;line-height:1.05;color:#fff;opacity:0;transition:opacity .3s}
#calFade b small{display:block;font-size:.45em;color:#ffd27a;font-weight:700;margin-top:6px}
#calFade.on b{opacity:1}
.calTag{position:absolute;left:0;top:0;display:flex;align-items:center;gap:4px;padding:2px 9px 2px 5px;border-radius:11px;background:rgba(10,14,34,.86);border:2px solid var(--c,#fff);color:#fff;font-weight:800;font-size:13.5px;white-space:nowrap;will-change:transform}
.calTag svg{width:19px;height:19px;color:var(--c,#fff);flex:none}
.calTag.go{background:var(--c,#fff);color:#141a33}.calTag.go svg{color:#141a33}
.calTag i{font-style:normal;color:var(--gold);margin-left:3px}
.calTag.shop{flex-direction:column;gap:0;padding:2px 8px;font-size:12px;line-height:1.15;border-width:1.5px}
.calTag.shop i{margin:0;font-size:13px}
.calTag.off{opacity:.62}
.calPath{display:flex;align-items:center;gap:3px}
.calPath u{width:19px;height:19px;border-radius:6px;background:rgba(0,0,0,.4);display:grid;place-items:center;text-decoration:none;color:var(--c,#8f99c7);flex:none}
.calPath u svg{width:14px;height:14px}
.calPath u.now{background:var(--c,#fff);color:#141a33;box-shadow:0 0 0 2px #fff}
.calPath u.todo{width:9px;height:9px;border-radius:50%;background:rgba(255,255,255,.25)}
.calPath u.end{color:#ff3b5c}
#arc.cal #arcSide{max-width:60vw}
#arc.cal #arcToasts{top:calc(96px + env(safe-area-inset-top,0px))}
#arc.over #calBoss{display:none}
#arc.cal #arcSheet>p.newrec{color:#3a2500;display:inline-block;margin:6px 0 0}
#arc.cal .cards3 button{position:relative;border-color:var(--rc,rgba(255,255,255,.2))}
#arc.cal .cards3 button em{font-style:normal;font-size:10.5px;font-weight:800;text-transform:uppercase;letter-spacing:.05em;color:var(--rc,#b9c5ea)}
#arc.cal .cards3 button.on{background:#3a4a8f;box-shadow:0 0 0 3px var(--rc,#ffc83d),0 4px 0 #161d3d}
.calRk0{--rc:#b9c5ea}.calRk1{--rc:#5fb4ff}.calRk2{--rc:#c98bff}.calRk3{--rc:#ff7ab0}
.calSt{display:grid;grid-template-columns:1fr auto auto;gap:3px 14px;margin:10px 0 0;font-weight:700;font-size:14.5px}
.calSt.one{grid-template-columns:1fr auto}
.calSt span{color:var(--mute)}.calSt b{text-align:right;font-weight:800;min-width:54px}
.calSt b.h{font-size:13px;text-transform:uppercase;letter-spacing:.04em}
.calSt .c0{color:#8fc0ff}.calSt .c1{color:#ff9fca}
.calRl{margin:8px 0 0;font-size:12.5px;line-height:1.35;color:#dfe6ff;font-weight:700}
.calRl b{color:#fff}.calRl span{white-space:nowrap}
.calEnd .a .calSt{margin-top:8px}
#arc.cal #arcOv dl{display:block;margin:0}#arc.cal #arcOv dt{display:none}#arc.cal #arcOv dd{text-align:left;font-weight:700}
#calBoss{position:absolute;left:50%;top:calc(50px + env(safe-area-inset-top,0px));transform:translateX(-50%);width:min(46vw,380px);text-align:center;font-weight:800;font-size:13.5px;color:#fff;text-shadow:0 2px 0 rgba(10,16,40,.8)}
#calBoss span{display:block;height:11px;border-radius:9px;background:rgba(0,0,0,.55);border:1.5px solid #ff8a8a;overflow:hidden;margin-top:1px}
#calBoss u{display:block;height:100%;background:linear-gradient(#ff6a5a,#d92b3a);border-radius:9px;text-decoration:none;transition:width .15s}
#calBoss.p2 u{background:linear-gradient(#ffb13d,#ff5a1a)}
.float.calH{color:#7dff8a;font-size:20px}.float.calD{color:#ff6a5a;font-size:22px}.float.calC{color:#ffe07a;font-size:22px}.float.calN{font-size:14px;color:#fff}.float.calS{font-size:17px;color:#fff}
.ap.key{color:#ffe07a}
.ap.cal0{border-color:#8f99c7}.ap.cal1{border-color:#9a7bd0}.ap.cal2{border-color:#ff8a3d}
@media (max-height:520px){.calTag{font-size:12px;padding:1px 7px 1px 4px}.calTag svg{width:16px;height:16px}.calSt{font-size:13px;gap:1px 12px;margin-top:6px}.calRl{font-size:11.5px;margin-top:4px}.calPath u{width:17px;height:17px}#arc.cal.over #arcSheet{width:min(700px,100%)}.calEnd{display:grid;grid-template-columns:1fr 1.12fr;gap:0 26px;align-items:start}.calEnd .a{grid-column:1;grid-row:1}.calEnd .c{grid-column:1;grid-row:2}.calEnd .b{grid-column:2;grid-row:1/span 2}}
@media (orientation:portrait){#arc.cal #arcSide{max-width:none}#arc.cal #arcToasts{top:calc(150px + env(safe-area-inset-top,0px))}#calBoss{top:calc(124px + env(safe-area-inset-top,0px));width:min(80vw,380px)}}`;
  document.head.appendChild(css);
  const ui = document.createElement('div'); ui.id = 'calUI'; ui.className = 'hidden'; ui.innerHTML = '<div id="calTags"></div><div id="calBoss" class="hidden"><b></b><span><u></u></span></div><div id="calFade"><b></b></div>';
  const arcEl = document.getElementById('arc'); arcEl.insertBefore(ui, arcEl.children[1]);
  const fadeEl = ui.lastChild, tagsEl = ui.firstChild, bossEl = ui.children[1];
  const svg = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
  // The kinds of room, as the doors announce them: name, colour and sign
  const TY = ['start', 'fight', 'treasure', 'shop', 'fountain', 'trial', 'elite', 'boss', 'vault', 'stairs'];
  const TYD = {
    start: ['Entrada', '#9aa3c7', svg('<path d="M6 20V8a6 6 0 0 1 12 0v12zM14.5 13.5v1"/>')],
    fight: ['Combate', '#ff6a5a', svg('<path d="M5 4l11 11M19 4L8 15M4 16l4 4M20 16l-4 4"/>')],
    treasure: ['Tesoro', '#ffc83d', svg('<path d="M3 11V8.5A3.5 3.5 0 0 1 6.500 5h11A3.500 3.500 0 0 1 21 8.500V11M3 11h18v8H3zM12 11v3"/>')],
    shop: ['Tienda', '#5fd28a', svg('<circle cx="12" cy="12" r="8.500"/><path d="M14.500 9.500c-.5-1-1.400-1.500-2.500-1.500-1.500 0-2.500.8-2.500 2s1 1.700 2.500 2 2.500.800 2.500 2-1 2-2.500 2c-1.100 0-2-.5-2.500-1.500M12 6.500v11"/>')],
    fountain: ['Fuente', '#5fc3ff', svg('<path d="M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11z"/>')],
    trial: ['Reto', '#c98bff', svg('<path d="M12 3l2.700 5.600 6.100.800-4.500 4.200 1.100 6-5.400-3-5.400 3 1.100-6L3.200 9.400l6.100-.8z"/>')],
    elite: ['Élite', '#ff8a3d', svg('<path d="M5 11a7 7 0 0 1 14 0v3l-2 2v3H7v-3l-2-2z"/><path d="M9.300 11.500v.5M14.700 11.500v.5"/>')],
    boss: ['Jefe', '#ff3b5c', svg('<path d="M3 19h18M4 15.500l-1-8.500 5 4 4-6 4 6 5-4-1 8.500z"/>')],
    vault: ['Cámara secreta', '#ffe07a', svg('<circle cx="8" cy="12" r="4"/><path d="M12 12h9M18 12v3M21 12v2"/>')],
    stairs: ['Bajar', '#ffffff', svg('<path d="M4 19h4v-4h4v-4h4V7h4"/>')]
  };

  /* ---------- sounds of its own ---------- */
  G.sfxAdd({
    cdoor() { const s = G.synth; s.noise(.5, .2, 260); s.tone(90, 60, .5, 'sawtooth', .08); s.tone(520, 520, .05, 'square', .04, .46); },
    cshut() { const s = G.synth; s.noise(.16, .3, 420); s.tone(110, 50, .2, 'sine', .22); },
    cchest() { const s = G.synth; s.tone(180, 260, .12, 'sawtooth', .06); s.arp([784, 988, 1175, 1568], 'triangle', .09, .07, .18); },
    crelic() { const s = G.synth; s.arp([659, 784, 988, 1319, 1568], 'triangle', .11, .07, .25); s.tone(2637, 2637, .3, 'sine', .03, .3); },
    croll() { const s = G.synth; s.noise(.16, .1, 1800); s.tone(300, 620, .12, 'sine', .04); },
    cspike() { const s = G.synth; s.tone(2400, 1500, .06, 'square', .035); s.noise(.05, .09, 6000); },
    cflame() { const s = G.synth; s.noise(.5, .16, 900); s.tone(140, 90, .4, 'sawtooth', .04); },
    cwarn() { const s = G.synth; s.tone(880, 880, .07, 'square', .05); s.tone(660, 660, .09, 'square', .05, .09); },
    cstep() { const s = G.synth; s.arp([523, 440, 349, 294, 220], 'triangle', .1, .11, .2); s.noise(.7, .12, 200); },
    ckey() { const s = G.synth; s.arp([1568, 2093, 1760, 2349], 'square', .035, .05, .07); },
    cbuy() { const s = G.synth; s.tone(1319, 1319, .06, 'square', .05); s.tone(1976, 1976, .22, 'square', .05, .07); s.noise(.05, .08, 5000, .02); },
    cplate() { const s = G.synth; s.tone(330, 220, .08, 'square', .07); s.noise(.05, .12, 700); },
    cgem() { const s = G.synth; s.arp([1568, 2093, 2637], 'sine', .06, .045, .1); },
    cheart() { const s = G.synth; s.tone(660, 990, .14, 'sine', .07); s.tone(990, 1320, .18, 'sine', .05, .1); },
    cboss() { const s = G.synth; s.noise(.9, .28, 240); s.tone(110, 82, .9, 'sawtooth', .16); s.tone(55, 55, 1.1, 'sine', .22, .1); s.arp([220, 208, 196, 185], 'square', .05, .2, .3); },
    cphase() { const s = G.synth; s.noise(.7, .3, 500); s.arp([196, 233, 277, 330, 392], 'sawtooth', .09, .08, .22); },
    cclang() { const s = G.synth; s.tone(1900, 1300, .09, 'square', .05); s.tone(2850, 2100, .12, 'triangle', .04); },
    cwave() { const s = G.synth; s.noise(.6, .3, 300); s.tone(160, 50, .5, 'sine', .25); },
    cbone() { const s = G.synth; s.tone(900, 500, .05, 'square', .04); s.tone(700, 380, .06, 'square', .035, .05); },
    cwin() { const s = G.synth; s.arp([523, 659, 784, 1047, 1319, 1047, 1319, 1568], 'triangle', .13, .12, .26); s.arp([262, 330, 392, 523], 'sine', .1, .24, .5); },
    cseal() { const s = G.synth; s.arp([392, 523, 659], 'sine', .1, .09, .3); s.tone(1568, 1568, .4, 'sine', .03, .27); }
  }, { cchest: 30, crelic: [20, 30, 20], cboss: 70, cphase: [60, 40, 90], cstep: 40, cwin: [40, 50, 40, 50, 120], cshut: 20 });

  /* ---------- relics: name, what they do, how many times they stack, rarity (0 common, 1 rare, 2 epic, 3 for the couple) ---------- */
  const RK = {
    dmg: ['Piedra de afilar', 'Tus disparos pegan 20% más', 5, 0], rate: ['Guante ligero', 'Disparas 12% más rápido', 4, 0], hp: ['Corazón de roble', '25 más de vida máxima, y te cura', 4, 0],
    armor: ['Cota de malla', 'Recibes 12% menos daño', 3, 0], spd: ['Botas ligeras', 'Corres 7% más rápido', 3, 0], cd: ['Reloj de arena', 'Tus habilidades vuelven 15% antes', 3, 0],
    crit: ['Ojo de halcón', 'Uno de cada siete disparos pega triple', 3, 0], fire: ['Brasas', 'Tus disparos dejan ardiendo al enemigo', 3, 0], venom: ['Veneno', 'Tus disparos envenenan: daño lento que se acumula', 3, 0],
    thorn: ['Espinas', 'Quien te golpea sale lastimado', 2, 0], greed: ['Bolsa sin fondo', 'Los enemigos sueltan 30% más monedas', 2, 0], magnet: ['Imán', 'Monedas y corazones vuelan hacia ti', 1, 0],
    smoke: ['Capa de humo', 'Vuelves a rodar 25% antes', 2, 0],
    multi: ['Disparo doble', 'Un proyectil más en cada disparo, aunque cada uno pega un poco menos', 2, 1], ric: ['Rebote', 'El disparo salta a otro enemigo cercano', 2, 1], pierce: ['Punta de diamante', 'Tus disparos atraviesan a un enemigo más', 2, 1],
    orb: ['Escudo que gira', 'Da vueltas a tu alrededor: golpea y detiene disparos', 3, 1], vamp: ['Colmillo', 'Cada baja tuya te cura un poco', 2, 1], boom: ['Pólvora', 'Los enemigos que derrotas pueden estallar', 2, 1],
    rbomb: ['Bomba al rodar', 'Dejas una bomba cada vez que ruedas', 1, 1], big: ['Munición gorda', 'Disparos más grandes: pegan 35% más y empujan', 1, 1], glass: ['Amuleto de cristal', 'En cada sala, un escudo detiene el primer golpe', 2, 1],
    lucky: ['Trébol', 'Caen más corazones y la tienda te cobra 20% menos', 1, 1], split: ['Astillas', 'Al pegar, el disparo suelta dos esquirlas', 1, 1], bank: ['Interés compuesto', 'Al despejar una sala ganan 10% de sus monedas (hasta 12)', 1, 1],
    pet: ['Murciélago mascota', 'Te sigue y dispara a tus enemigos', 2, 2], chain: ['Chispa', 'Cada cuarto disparo lanza un rayo que salta entre enemigos', 1, 2], fenix: ['Pluma de fénix', 'Una vez por piso te levantas tú solo al caer', 1, 2],
    frost: ['Corazón de hielo', 'Cuando te golpean, congelas a los que estén cerca', 1, 2],
    rings: ['Anillos', 'Cerca de tu pareja pegas 30% más', 1, 3], heart2: ['Corazón compartido', 'Lo que te cura también cura la mitad a tu pareja', 1, 3], link: ['Hilo rojo', 'Un hilo los une y quema a quien lo cruza', 2, 3],
    kiss: ['Beso de vida', 'Levantas a tu pareja el doble de rápido y con más vida', 1, 3], back: ['Espalda con espalda', 'Cerca de tu pareja recibes 25% menos daño', 1, 3]
  }, RKK = Object.keys(RK), RAR = ['Común', 'Rara', 'Épica', 'De pareja'], NEAR = 4.6;
  const rk = (h, k) => (h.rk && h.rk[k]) || 0;

  /* ---------- everything that walks against you ----------
     n: name, mk: model, hp, sp (cells a second), dmg, r: body, ai: how it behaves, c: coins, cost: its weight in a wave, from: first room of the floor it shows up in */
  const P = (pal, f, extra) => () => { const g = VOX.withPal(pal, f); if (extra) g.body.add(VOX.mesh(extra[0], extra[1])); return g; };
  const en = k => () => EN[k].make();
  const MOB = {
    // floor 1, La Mazmorra
    sl: { n: 'Baba de celda', mk: () => E.slime('#6fc24a', '#a4e884'), hp: 20, sp: 1.8, dmg: 7, r: .3, ai: 'chase', c: 1, cost: 1, col: '#6fc24a' },
    sk: { n: 'Preso de hueso', mk: E.skeleton, hp: 30, sp: 2.5, dmg: 8, r: .28, ai: 'chase', c: 1, cost: 1.5, col: '#e8e4d6' },
    go: { n: 'Duende ratero', mk: E.goblin, hp: 17, sp: 3.5, dmg: 6, r: .26, ai: 'run', c: 2, cost: 1.4, from: 2, col: '#6fbf4b' },
    ba: { n: 'Murciélago', mk: E.bat, hp: 12, sp: 3.3, dmg: 5, r: .26, ai: 'fly', fly: 1, c: 1, cost: 1.2, from: 2, col: '#5a3f80' },
    hx: { n: 'Hechicero', mk: E.shaman, hp: 28, sp: 1.8, dmg: 9, r: .28, ai: 'shoot', c: 3, cost: 2.4, from: 3, col: '#6d3fb0', bolt: '#b04aff' },
    wo: { n: 'Lobo guardián', mk: E.wolf, hp: 32, sp: 2.7, dmg: 12, r: .3, ai: 'charge', c: 2, cost: 2.2, from: 3, col: '#7d8597' },
    gu: { n: 'Guardia con escudo', mk: E.orc, hp: 62, sp: 1.6, dmg: 13, r: .36, ai: 'shield', sh: 85, c: 4, cost: 3.6, from: 4, col: '#8b93a3' },
    bo: { n: 'Trasgo bombardero', mk: en('tr'), hp: 28, sp: 2, dmg: 12, r: .27, ai: 'bomb', c: 3, cost: 2.6, from: 4, col: '#7f8f6a' },
    // floor 2, La Cripta
    ca: { n: 'Calaca', mk: en('ep'), hp: 46, sp: 2.6, dmg: 11, r: .28, ai: 'chase', c: 2, cost: 1.5, col: '#e8e4d6' },
    cu: { n: 'Cuervo', mk: en('cu'), hp: 18, sp: 3.9, dmg: 7, r: .26, ai: 'fly', fly: 1, c: 1, cost: 1.2, col: '#2a2a33' },
    es: { n: 'Espectro', mk: E.ghost, hp: 34, sp: 2.2, dmg: 10, r: .3, ai: 'ghost', fly: 1, c: 2, cost: 1.8, col: '#cfd8e8' },
    se: { n: 'Serpiente', mk: () => E.serpent(), hp: 24, sp: 3.7, dmg: 8, r: .26, ai: 'run', c: 2, cost: 1.4, col: '#2f8f6a' },
    bj: { n: 'Brujo', mk: en('nb'), hp: 44, sp: 1.9, dmg: 10, r: .28, ai: 'shoot', fan: 3, c: 3, cost: 2.6, from: 2, col: '#2a1d2e', bolt: '#7dff6a' },
    cb: { n: 'Cerbero', mk: en('cb'), sc: 1.1, hp: 58, sp: 2.9, dmg: 15, r: .32, ai: 'charge', c: 3, cost: 2.4, from: 2, col: '#33292c' },
    bm: { n: 'Baba maldita', mk: () => E.slime('#9a4fd0', '#c99cff'), hp: 26, sp: 3.1, dmg: 18, r: .3, ai: 'boom', c: 2, cost: 1.8, from: 3, col: '#9a4fd0' },
    ni: { n: 'Nigromante', mk: E.necro, sc: .58, hp: 70, sp: 1.7, dmg: 0, r: .3, ai: 'summon', kid: 'ca', c: 5, cost: 4, from: 3, col: '#241a2c' },
    cv: { n: 'Caballero de la cripta', mk: en('oa'), hp: 105, sp: 1.7, dmg: 16, r: .36, ai: 'shield', sh: 140, c: 5, cost: 3.8, from: 4, col: '#2c2a30' },
    // floor 3, La Fragua
    im: { n: 'Diablillo', mk: en('im'), hp: 34, sp: 3.8, dmg: 10, r: .26, ai: 'run', c: 2, cost: 1.4, col: '#d9483b' },
    ls: { n: 'Baba de lava', mk: en('ls'), hp: 36, sp: 3.2, dmg: 22, r: .3, ai: 'boom', pud: 1, c: 2, cost: 1.7, col: '#ff7a1a' },
    fb: { n: 'Murciélago de fuego', mk: en('fb'), hp: 26, sp: 4, dmg: 9, r: .26, ai: 'fly', fly: 1, c: 1, cost: 1.2, col: '#ff8a2a' },
    fh: { n: 'Sabueso de fuego', mk: en('fh'), hp: 76, sp: 3, dmg: 18, r: .3, ai: 'charge', c: 3, cost: 2.4, from: 2, col: '#ff7a1a' },
    ah: { n: 'Chamán de ceniza', mk: en('ah'), hp: 64, sp: 1.9, dmg: 12, r: .28, ai: 'shoot', burst: 3, c: 4, cost: 2.8, from: 2, col: '#4a4248', bolt: '#ff8a2a' },
    ms: { n: 'Baba de magma', mk: en('ms'), hp: 120, sp: 1.6, dmg: 16, r: .42, ai: 'chase', split: ['ls', 2], c: 4, cost: 3.2, from: 3, col: '#c0391b' },
    mg: { n: 'Gólem de magma', mk: en('mg'), sc: .72, hp: 130, sp: 1.3, dmg: 16, r: .4, ai: 'bomb', pud: 1, lobs: 2, c: 5, cost: 4, from: 3, col: '#3a3338' },
    oo: { n: 'Orco de obsidiana', mk: en('oo'), hp: 160, sp: 1.8, dmg: 20, r: .36, ai: 'shield', c: 6, cost: 4, from: 4, col: '#3d3540' },
    // the ones with a name: three elites and three bosses (and the mirages of the second one)
    V: { n: 'El Verdugo', mk: en('tg'), hp: 430, sp: 1.7, dmg: 16, r: .5, ai: 'boss', big: 1, c: 25, col: '#6a7a6a', moves: [['slam', 'lob'], ['slam', 'lob', 'call']], rest: [1.7, 1.2], kid: 'sk', say: 'Hoy toca doble turno' },
    H: { n: 'La Hidra', mk: () => E.hydra(), hp: 820, sp: 1.9, dmg: 18, r: .55, ai: 'boss', big: 1, c: 35, col: '#2f8f6a', moves: [['fan', 'charge'], ['fan', 'charge', 'fan']], rest: [1.6, 1.1], bolt: '#9be37a', split: ['se', 3], say: 'Tres cabezas piensan peor que una' },
    Q: { n: 'La Quimera', mk: en('qm'), sc: .85, hp: 1350, sp: 2.2, dmg: 22, r: .55, ai: 'boss', big: 1, c: 45, col: '#d9a441', moves: [['charge', 'fan', 'lob'], ['charge', 'fan', 'lob', 'charge']], rest: [1.5, 1], bolt: '#ff8a2a', pud: 1, say: 'León, cabra y serpiente: tres antojos' },
    C: { n: 'El Carcelero', boss: 1, hp: 1050, sp: 1.9, dmg: 18, r: .7, ai: 'boss', big: 1, c: 60, col: '#9db08c', moves: [['slam', 'charge', 'keys'], ['slam3', 'charge', 'keys', 'call']], rest: [1.6, 1], kid: 'sk', bolt: '#ffc83d',
      mk: P({ '#d6a57e': '#9db08c', '#b98a64': '#7d916e', '#7a5230': '#3a3d4a', '#8a623a': '#55586a', '#6b4423': '#2f3038', '#5a3d22': '#6a6d7a' }, () => E.cyclops(false), [[[0, 15, 0, 7.4, 1, 6.4, '#55586a'], [0, 16, 0, 1.2, 1, 6.4, '#8a1c1c'], [3.3, 2.4, 2.9, 2, 2, .3, '#ffc83d'], [3.3, 1, 2.9, .5, 1.6, .3, '#ffc83d'], [2.5, 1.2, 2.9, .5, 1.2, .3, '#ffe07a'], [4.1, 1.4, 2.9, .5, 1, .3, '#e09a1a']], .112]),
      say: 'Nadie sale sin pagar la fianza', say2: '¡Abran todas las celdas!' },
    D: { n: 'Doña Osamenta', boss: 1, hp: 1950, sp: 2, dmg: 16, r: .6, ai: 'boss', big: 1, c: 80, col: '#c98bff', far: 1, moves: [['fan', 'rain', 'blink'], ['ring', 'rain', 'blink', 'fan', 'mirage']], rest: [1.5, .9], kid: 'ca', bolt: '#efe6cf',
      mk: P({ '#241a2c': '#5a2a6a', '#160f1c': '#3d1a4a', '#3a2a44': '#8a4a9a', '#7dff6a': '#ff7ad8' }, E.necro, [[[0, 16, -.6, 6.4, 1, 5.6, '#ffc83d'], [2.6, 17, -.6, 1, 1.4, 1, '#ffc83d'], [-2.600, 17, -.6, 1, 1.4, 1, '#ffc83d'], [0, 17, -.6, 1, 2, 1, '#ffe07a'], [0, 17, 1.7, 1, 1.2, 1, '#ffc83d'], [0, 17, -2.900, 1, 1.2, 1, '#ffc83d'], [0, 18.6, -.6, .7, .7, .7, '#ff3b5c']], .11]),
      say: 'Pasen, pasen… a quedarse para siempre', say2: '¡A bailar, mis huesitos!' },
    dc: { n: 'Espejismo', hp: 40, sp: 2, dmg: 9, r: .6, ai: 'shoot', fan: 3, big: 1, c: 0, col: '#c98bff', bolt: '#efe6cf', sameAs: 'D' },
    Y: { n: 'Maese Yunque', boss: 1, sc: 1.35, hp: 3300, sp: 1.8, dmg: 22, r: .8, ai: 'boss', big: 1, c: 120, col: '#ff8a2a', moves: [['wave', 'lob', 'charge'], ['wave', 'lines', 'lob', 'charge', 'call']], rest: [1.5, .9], kid: 'ls', pud: 1, bolt: '#ff8a2a',
      mk: P({ '#7f9bb5': '#4a4a55', '#64809b': '#33333c', '#9fb6cc': '#ff8a2a', '#6b4a2b': '#2a2a30', '#5a3d22': '#ffb13d', '#3a2b20': '#ff7a1a', '#fff': '#c9ccd4', [C.st]: '#2a2a30', [C.stL]: '#ff8a2a' }, E.troll, [[[0, 4.4, -2.900, 5, 6, 1.6, '#2a2a30'], [0, 10.4, -2.900, 2.400, 3, 1.400, '#33333c'], [0, 13.4, -2.900, 1.800, .6, 1, '#ff7a1a']], .098]),
      say: 'Aquí se forjan los valientes… o se funden', say2: '¡Avivo la fragua!' }
  };
  const ROSTER = [['sl', 'sk', 'go', 'ba', 'hx', 'wo', 'gu', 'bo'], ['ca', 'cu', 'es', 'se', 'bj', 'cb', 'bm', 'ni', 'cv'], ['im', 'ls', 'fb', 'fh', 'ah', 'ms', 'mg', 'oo']];
  const ELITE = ['V', 'H', 'Q'], BOSS = ['C', 'D', 'Y'];
  const DIFF = { easy: { hp: .8, n: .82, dmg: .7, heart: 1.5 }, normal: { hp: 1, n: 1, dmg: 1, heart: 1 }, hard: { hp: 1.25, n: 1.2, dmg: 1.3, heart: .8 } };
  const PROT = {}, proto = k => PROT[k] || (PROT[k] = (MOB[MOB[k].sameAs || k]).mk());

  /* ---------- the three floors: the same stone shell with its own colours, light and wall dressing ---------- */
  const FL = [
    { key: 'arena_cal1', name: 'La Mazmorra', sky: ['#0f1326', '#2d3558'], sun: [0xdfe6ff, 2], hemi: [0xb9c6ff, 0x4a4660, 1.5], cloud: 0x232a4a, seed: 31,
      wall: ['#6f7488', '#636879', '#565b6b'], cap: '#8a8fa3', blk: ['#454a5e', '#3d4254', '#5d6480'], floor: [[141, 145, 162], [131, 135, 154]], dirt: ['#4a4658', '#514d60'], under: ['#3d3a4a', '#444152', '#2f2d3a'], trim: '#9a8f7a', fire: '#ffb13d', light: 0xffa040, moss: '#5e8a4e', crack: '#5d6172', rug: ['#7a2a34', '#ffc83d'] },
    { key: 'arena_cal2', name: 'La Cripta', sky: ['#120c22', '#35224f'], sun: [0xe0d6ff, 1.9], hemi: [0xc6b8ff, 0x2f4a44, 1.5], cloud: 0x2a1f44, seed: 47,
      wall: ['#5f5876', '#554e6b', '#49425e'], cap: '#7f779a', blk: ['#40375a', '#382f50', '#5a4d7c'], floor: [[130, 126, 152], [120, 116, 143]], dirt: ['#3f3852', '#463f5a'], under: ['#332d44', '#3a334c', '#262033'], trim: '#bdb5a4', fire: '#7dff9a', light: 0x60ff90, moss: '#4f8f7a', crack: '#514b66', rug: ['#3d2a6a', '#7dff9a'] },
    { key: 'arena_cal3', name: 'La Fragua', sky: ['#1c0a0a', '#6a2410'], sun: [0xffdcbc, 2], hemi: [0xffc8a6, 0x4a2a20, 1.45], cloud: 0x3a1a14, seed: 59,
      wall: ['#5e4747', '#523d3d', '#453333'], cap: '#80605a', blk: ['#322b31', '#2b252b', '#4a4248'], floor: [[146, 126, 120], [136, 116, 111]], dirt: ['#3f2a2a', '#463030'], under: ['#332222', '#3a2828', '#241717'], trim: '#3a3a40', fire: '#ff7a1a', light: 0xff6020, moss: '#6a3a2a', crack: '#5a4440', rug: ['#2a2a30', '#ff8a2a'] }
  ];
  function floorCol(f, x, z, a) {
    const k = G.mapKit, b = f.floor[a], h = k.hash(x * 3 + 1, z * 7 + 2), n = Math.round((k.noise(x * .6 + 3, z * .6 + 7) - .5) * 14 + (h > .86 ? -13 : h < .08 ? 8 : 0) + (x === X0 || x === X1 || z === Z0 || z === Z1 ? -8 : 0));
    return `rgb(${b[0] + n},${b[1] + n},${b[2] + n})`;
  }
  function buildShell(f, n) {
    const { S, GL, shut, R, hash } = G.mapKit, W = f.wall, HN = 1.75, HS = 1.15, HL = .46, DK = '#0c0d16';
    const door = x => SLOT.some(s => x === s || x === s + 1);
    shut(0, 0, RW - 1, 0); for (let x = 0; x < RW; x++) if (!door(x)) shut(x, 1, x, 1);
    shut(0, 2, 0, RH - 1); shut(RW - 1, 2, RW - 1, RH - 1); shut(1, RH - 1, RW - 2, RH - 1);
    // the north wall, two cells deep, with three doorways through its front row
    S.push([RW / 2, 0, .5, RW, HN, 1, W[2]]);
    for (let x = 0, x0 = 0; x <= RW; x++) if (x === RW || door(x)) { if (x > x0) S.push([(x0 + x) / 2, 0, 1.5, x - x0, HN, 1, W[0]]); x0 = x + 1; }
    for (const s of SLOT) S.push([s + 1, 1.42, 1.5, 2, HN - 1.42, 1, W[0]], [s + 1, 0, 1.02, 2, 1.42, .04, DK]);
    S.push([RW / 2, HN, 1, RW + .16, .13, 2.16, f.cap]);
    for (let x = 0; x < RW; x += 2) S.push([x + .5, HN + .13, .3, .9, .22, .6, W[1]]);
    for (const x of [.55, RW - .55]) S.push([x, HN + .13, 1, 1.3, .34, 2.24, W[1]], [x, HN + .47, 1, 1.4, .1, 2.34, f.cap]);
    for (let r = 0; r < 4; r++) for (let x = (r & 1 ? .5 : 0); x < RW - 1; x += 1.5) { const bx = x + 1 + (hash(x, r) - .5) * .3; if (SLOT.some(s => bx > s - .8 && bx < s + 2.8) || hash(x + 5, r + 3) > .6) continue; S.push([bx, .1 + r * .4, 2.005, .7 + hash(x, r + 9) * .5, .3, .05, hash(x + 1, r) < .5 ? W[1] : f.cap]); }
    // the side walls and the low one at the front, with the gate the heroes came in through
    for (const x of [.5, RW - .5]) { S.push([x, 0, 7, 1, HS, 10, W[1]], [x, HS, 7, 1.1, .1, 10.1, f.cap], [x, 0, 12.5, 1, .8, 1, W[1]], [x, .8, 12.5, 1.1, .1, 1.1, f.cap]); for (let z = 2.5; z < 12; z += 2) S.push([x, HS + .1, z, .8, .16, .7, W[2]]); }
    for (const x of [6, 18]) S.push([x, 0, 12.5, 10, HL, 1, W[1]], [x, HL, 12.5, 10.06, .08, 1.06, f.cap]);
    S.push([10.9, 0, 12.5, .3, .8, 1.06, f.trim], [13.1, 0, 12.5, .3, .8, 1.06, f.trim], [12, 0, 12.6, 1.9, .62, .16, '#6b4a2b'], [12, .2, 12.7, 1.92, .08, .04, '#3a3d4a'], [12, .44, 12.7, 1.92, .06, .04, '#3a3d4a']);
    // torches between the doorways (their flames are lit in extras)
    for (const x of [8.5, 15.5]) S.push([x, 1, 2.07, .1, .34, .1, '#2a2d3a'], [x, 1.3, 2.1, .22, .08, .22, '#2a2d3a']);
    // what hangs on the wall, by floor
    for (const x of [2.3, 21.7]) {
      if (n === 0) { S.push([x, .5, 2.01, .9, .74, .04, DK]); for (const d of [-.28, 0, .28]) S.push([x + d, .5, 2.03, .07, .74, .05, '#3a3d4a']); S.push([x, 1.24, 2.03, 1, .08, .06, '#3a3d4a']); }
      else if (n === 1) { S.push([x, .46, 2.01, .8, .66, .04, DK], [x, .5, 2.05, .34, .3, .1, '#e8e4d6'], [x, .46, 2.06, .2, .1, .1, '#d8d0c0'], [x - .09, .62, 2.1, .07, .08, .02, DK], [x + .09, .62, 2.1, .07, .08, .02, DK]); GL.push([x - .3, .46, 2.06, .06, .16, .06, f.fire], [x + .3, .46, 2.06, .06, .12, .06, f.fire]); }
      else { S.push([x, .2, 2.01, 1, .8, .04, '#1a0c0a'], [x, 1, 2.03, 1.16, .1, .08, '#3a3a40'], [x, 1.3, 2.06, 3, .13, .13, '#3a3a40']); GL.push([x, .22, 2.03, .76, .5, .04, '#ff7a1a'], [x, .24, 2.05, .4, .26, .04, '#ffd24a']); }
    }
    if (n === 2) for (const x of [1.03, RW - 1.03]) GL.push([x, .01, 7, .06, .05, 9.6, '#ff7a1a']);
    // wear on the floor
    for (let z = Z0; z <= Z1; z++) for (let x = X0; x <= X1; x++) {
      const r = R(), jx = x + .25 + R() * .5, jz = z + .25 + R() * .5;
      if (r < .07) S.push([jx, 0, jz, .4 + R() * .3, .012, .05, f.crack], [jx + .12, 0, jz + .12, .05, .012, .28, f.crack]);
      else if (r < .12) S.push([jx, 0, jz, .34, .013, .28, f.moss]);
      else if (r < .14) S.push([jx, 0, jz, .12, .07, .1, W[2]], [jx + .16, 0, jz + .05, .08, .05, .08, W[1]]);
    }
  }
  function shellExtras(f, grp, anim) {
    const g = new T.BoxGeometry(1, 1, 1), mat = new T.MeshBasicMaterial({ color: f.fire }), fl = [];
    for (const x of [8.5, 15.5]) { const m = new T.Mesh(g, mat); m.position.set(x, 1.52, 2.1); m.scale.set(.16, .3, .16); const p = new T.PointLight(f.light, 6, 8); p.position.set(x, 1.5, 3.1); grp.add(m, p); fl.push(m, p); }
    anim.push(t => { for (let i = 0; i < fl.length; i += 2) { const k = Math.sin(t * 11 + i * 3) * .5 + Math.sin(t * 17.3 + i) * .5; fl[i].scale.y = .3 + k * .07; fl[i].position.y = 1.52 + k * .03; fl[i + 1].intensity = 6 + k * 1.4; } });
  }
  FL.forEach((f, n) => G.addMap(f.key, {
    arena: 1, name: f.name, sky: f.sky, sun: f.sun, hemi: f.hemi, cloud: f.cloud, seed: f.seed, size: [RW, RH], land: { pow: 80, noise: 0, flat: 1 },
    goal: { x: -30, z: -30 }, homes: { N: [11, 10.5], S: [13, 10.5] }, halfNames: ['', ''], paths: { N: [[.5, .5], [RW - .5, .5]] },
    col: { path: [f.wall[2], f.wall[2]], bed: '#000000', dirt: f.dirt, dirtRock: f.dirt[0], stone: f.under, plaza: f.wall[2], rock: () => f.wall[1], grass: (x, z, i, a) => floorCol(f, x, z, a) },
    build() { buildShell(f, n); }, extras(grp, anim) { shellExtras(f, grp, anim); }
  }));

  /* ---------- props: built once, shared by every copy ---------- */
  const GEO = {}, prop = (k, boxes, s) => new T.Mesh(GEO[k] || (GEO[k] = VOX.geo(boxes(), s)), VOX.MAT);
  const IRON = '#55586a', GOLDL = '#ffe07a';
  const chestBoxes = (gold, open, lock) => {
    const A1 = gold ? '#e0a21a' : '#8a5a2c', A2 = gold ? '#c98a12' : '#74491f', B = gold ? '#fff2b0' : C.gold, K = gold ? '#b9831a' : IRON, b = [[0, 0, 0, 13, 4, 7, A1], [0, 3.6, 0, 13.4, .6, 7.4, B]];
    if (open) b.push([0, 4, -3.6, 13, 6, 1.4, A2], [-5, 0, 0, 1, 4.2, 7.3, K], [5, 0, 0, 1, 4.2, 7.3, K], [0, 3.9, .2, 11.6, .7, 5.4, GOLDL], [2, 4.4, .8, 2, .8, 2, '#fff2b0'], [-3, 4.4, -.6, 1.6, .7, 1.6, '#fff2b0'], [.2, 4.5, -1.2, 1.2, 1, 1.2, gold ? '#ff3b5c' : '#7fe3ff']);
    else { b.push([0, 4.2, 0, 13, 2.6, 7, A2], [-5, 0, 0, 1, 6.9, 7.3, K], [5, 0, 0, 1, 6.9, 7.3, K], [0, 6.8, 0, 11, .4, 5, A1], [0, 2.7, 3.6, 1.8, 2, .5, B], [0, 3.1, 3.9, .6, .8, .3, '#3a2500']); if (gold) b.push([-3, 5, 3.55, 1, 1, .3, '#ff3b5c'], [3, 5, 3.55, 1, 1, .3, '#ff3b5c']); if (lock) b.push([0, 1.6, 3.9, 3, 3, .7, IRON], [0, 4.6, 3.9, 2, 1.4, .4, '#8a8fa3'], [0, 2.6, 4.3, .8, 1, .2, '#16161b']); }
    return b;
  };
  const PROP = {
    barrel: () => prop('barrel', () => [[0, 0, 0, 5, 6.4, 5, '#d8402f'], [0, 1.2, 0, 5.4, .9, 5.4, '#ffc83d'], [0, 4.4, 0, 5.4, .9, 5.4, '#ffc83d'], [0, 6.4, 0, 3.6, .5, 3.6, '#8a1c1c'], [0, 6.9, 0, .7, 1, .7, '#2b2f45'], [0, 2.6, 2.56, 2, 1.6, .1, '#2b2f45']], .12),
    crate: () => prop('crate', () => [[0, 0, 0, 8, 7, 8, C.wood], [0, 7, 0, 8.4, .8, 8.4, C.woodD], [0, 3, 0, 8.3, .9, 8.3, C.woodD], [-3.6, 0, 4.05, 1, 7, .3, C.woodD], [3.6, 0, 4.05, 1, 7, .3, C.woodD]], .1),
    chest: lv => prop('chest' + lv, () => chestBoxes(lv > 2, lv === 2 || lv === 4, lv === 3 || lv === 5), .1),     // 1 closed, 2 open, 3 golden with a lock, 4 golden open, 5 golden
    statue: () => prop('statue', () => [[0, 0, 0, 8.4, 1.6, 8.4, C.stD], [0, 1.6, 0, 5, 5.2, 3.8, C.st], [0, 6.8, 0, 3.6, 3.2, 3.4, C.stL], [0, 10, 0, 4, .8, 3.8, C.st], [0, 10.8, 0, 1, 1.4, 1, '#b3352b'], [2.9, 2.2, 1.2, 1.4, 4.6, 1.2, C.stL], [-3.2, 1.6, 1.6, 1, 6.4, 1, C.stD], [-3.2, 8, 1.6, 1.8, .6, 1.4, C.st], [.9, 8.1, 1.75, .8, .6, .2, '#2a2d3a'], [-.9, 8.1, 1.75, .8, .6, .2, '#2a2d3a']], .1),
    altar: () => prop('altar', () => [[0, 0, 0, 8.6, 1.2, 8.6, C.stD], [0, 1.2, 0, 6.4, 3, 6.4, C.st], [0, 4.2, 0, 7.6, .9, 7.6, C.stL], [0, 5.1, 0, 2.2, 3.6, 2.2, '#7fe3ff'], [0, 8.7, 0, 1.2, 1, 1.2, '#d9f7ff'], [2.6, 5.1, 2.6, .8, 1.4, .8, '#ffe07a'], [-2.6, 5.1, -2.6, .8, 1.1, .8, '#ffe07a']], .1),
    dummy: () => prop('dummy', () => [[0, 0, 0, 1.2, 5, 1.2, C.woodD], [0, 3.2, 0, 4.4, 4.2, 2.6, '#e8c24a'], [0, 7.4, 0, 3, 2.8, 2.8, '#f3d466'], [0, 5.6, 0, 8.6, 1, 1, C.woodD], [0, 4.4, 1.4, 2.2, 2.2, .2, '#d9483b'], [0, 5, 1.5, .9, .9, .2, '#ffffff'], [0, 10.2, 0, 3.6, .5, 3.6, C.woodD], [0, 10.7, 0, 2, 1, 2, C.woodD], [.6, 8.6, 1.45, .5, .5, .1, '#3a2500'], [-.6, 8.6, 1.45, .5, .5, .1, '#3a2500']], .1),
    fountain: () => prop('fountain', () => [[0, 0, 0, 19, 2.2, 19, C.st], [0, 2.2, 0, 19.6, .6, 19.6, C.stL], [0, 2.3, 0, 16, .56, 16, '#4fc3ff'], [0, 0, 0, 3.4, 7.4, 3.4, C.stL], [0, 7.4, 0, 8, 1, 8, C.st], [0, 8.2, 0, 6.4, .4, 6.4, '#7fd8ff'], [0, 8.4, 0, 1.4, 2, 1.4, C.stL], [0, 10.4, 0, 2.2, .6, 2.2, '#bfeeff'], [4, 2.86, 3, 1.4, .1, 1.4, '#bfeeff'], [-5, 2.86, -2, 1, .1, 1, '#bfeeff']], .1),
    keeper: () => { const g = P({ '#6fbf4b': '#5a9ad0', '#5aa63c': '#4a82b8', '#7a5230': '#8a3ab0', '#5a3d22': '#3a2a5a', '#3b2a18': '#2a1d44' }, E.goblin, [[[0, 13.4, 0, 8.6, .8, 7.8, '#3a2a5a'], [0, 14.2, 0, 5, 3, 4.6, '#3a2a5a'], [0, 14.5, 2.35, 5.2, .9, .2, '#ffc83d'], [0, 6.4, 1.9, 2, 2, .3, '#ffc83d']], .05])(); g.scale.setScalar(1.5); return g; }
  };

  /* ---------- rooms: 22 x 10 letters. # tall block, o low block (shots fly over it), B barrel, c crate, ^ spikes, r l u d a jet of fire that way ---------- */
  const TPL = [
    ['......................', '......................', '....#............#....', '......................', '..........oo..........', '..........oo..........', '......................', '....#............#....', '......................', '......................'],
    ['......................', '...##............##...', '...#..............#...', '..........B...........', '.......o......o.......', '.......o......o.......', '...........B..........', '...#..............#...', '...##............##...', '......................'],
    ['......................', '..c................c..', '......###....###......', '......#........#......', '...........^..........', '..........^...........', '......#........#......', '......###....###......', '..B................B..', '......................'],
    ['......................', '..oooo..........oooo..', '......................', '.......##....##.......', '......................', '......................', '.......##....##.......', '......................', '..oooo..........oooo..', '......................'],
    ['......................', '....^.^.^....^.^.^....', '......................', '..#................#..', '....^.^........^.^....', '....^.^........^.^....', '..#................#..', '......................', '....^.^.^....^.^.^....', '......................'],
    ['......................', '......................', 'r....................l', '......#........#......', '......................', '......................', '......#........#......', 'r....................l', '......................', '......................'],
    ['......................', '..#.....#.....#.....#.', '......................', '.....#.....#.....#....', '......................', '......................', '....#.....#.....#.....', '......................', '.#.....#.....#.....#..', '......................'],
    ['......................', '......................', '..........##..........', '..........##..........', '###..####....####..###', '......................', '..........cc..........', '......................', '......................', '......................'],
    ['......................', '..oo......oo......oo..', '..oo......oo......oo..', '......................', '......oo......oo......', '......oo......oo......', '......................', '..oo......oo......oo..', '..oo..............oo..', '......................'],
    ['......................', '.....B..........B.....', '..#................#..', '..........B...........', '.....c....##....c.....', '.....c....##....c.....', '...........B..........', '..#................#..', '.....B..........B.....', '......................'],
    ['......................', '......##......##......', '.....#..........#.....', '....#............#....', '......................', '......................', '....#............#....', '.....#..........#.....', '......##......##......', '......................'],
    ['......................', '.d..................d.', '......................', '....##..^.^^.^..##....', '......................', '......................', '....##..^.^^.^..##....', '......................', '.u..................u.', '......................'],
    ['......................', '...o..............o...', '...o...#......#...o...', '...o..............o...', '..........^^..........', '..........^^..........', '...o..............o...', '...o...#......#...o...', '...o..............o...', '......................'],
    ['......................', '..B.....c....c.....B..', '....##..........##....', '....#............#....', '.........o..o.........', '.........o..o.........', '....#............#....', '....##..........##....', '..c................c..', '......................']
  ];
  // The rooms that are not a plain fight have their own floor plan
  const EMPTY = ['......................', '......................', '......................', '......................', '......................', '......................', '......................', '......................', '......................', '......................'];
  const SPECIAL = {
    boss: [['......................', '......................', '...#..............#...', '......................', '......................', '......................', '......................', '...#..............#...', '......................', '......................'],
      ['......................', '......................', '...oo............oo...', '......................', '......................', '......................', '......................', '...oo............oo...', '......................', '......................'],
      ['......................', '.oo................oo.', '.o..................o.', '......................', '......................', '......................', '......................', '.o..................o.', '.oo................oo.', '......................']],
    elite: ['......................', '......................', '....#............#....', '......................', '......................', '......................', '......................', '....#............#....', '......................', '......................'],
    plates: ['......#........#......', '......#........#......', '......#........#......', '......#........#......', '......g........g......', '......g........g......', '......#........#......', '......#........#......', '......#........#......', '......#........#......'],
    gems: ['......................', '..^.^.^.^.^^.^.^.^.^..', '...^.^.^.^..^.^.^.^...', '..^.^.^.^.^^.^.^.^.^..', '...^.^.^.^..^.^.^.^...', '..^.^.^.^.^^.^.^.^.^..', '...^.^.^.^..^.^.^.^...', '..^.^.^.^.^^.^.^.^.^..', '......................', '......................'],
    altar: ['......................', '......................', '...o..............o...', '......#........#......', '......................', '......................', '......#........#......', '...o..............o...', '......................', '......................'],
    start: ['......................', '......................', '..#................#..', '......................', '......................', '......................', '......................', '..#................#..', '......................', '......................']
  };
  const TRIALS = ['plates', 'gems', 'altar', 'tiles'], TRN = ['Los dos sellos', 'Lluvia de gemas', 'El altar', 'Las losas rojas'];
  const layout = r => r.type === 'fight' ? TPL[r.tpl % TPL.length] : r.type === 'boss' ? SPECIAL.boss[S.fl] : r.type === 'elite' ? SPECIAL.elite : r.type === 'start' ? SPECIAL.start : r.type === 'trial' ? (SPECIAL[TRIALS[r.sub]] || EMPTY) : EMPTY;
  const FLIPCH = [{ r: 'l', l: 'r' }, { u: 'd', d: 'u' }];
  // The letters of a room where they end up after mirroring it: [letter, cell x, cell z]
  function plan(r) {
    const rows = layout(r), out = [], fx = r.flip & 1, fz = r.flip & 2;
    for (let i = 0; i < 10; i++) for (let j = 0; j < 22; j++) { let ch = rows[i][j]; if (ch === '.') continue; if (fx && FLIPCH[0][ch]) ch = FLIPCH[0][ch]; if (fz && FLIPCH[1][ch]) ch = FLIPCH[1][ch]; const cx = X0 + (fx ? 21 - j : j), cz = Z0 + (fz ? 9 - i : i); if (cz >= 10 && cx >= 10 && cx <= 13) continue; out.push([ch, cx, cz]); }   // nothing where the heroes walk in
    return out;
  }

  /* ---------- the run: what is going on, and the bits of scenery every room shares ---------- */
  let S = null, R = null, RG = null, V = null, dist = null, dist2 = null, flowT = 0, later = [], gen = 0, lastSheet = '', doorKey = '';
  const NSTEP = 8, IN = 0, FIGHT = 1, OPEN = 2, LEAVE = 3, HOME = [[11.2, 10.5], [12.8, 10.5]];
  const coop = () => A.o.mode === 'coop', host = () => A.net !== 'guest', r2 = v => Math.round(v * 100) / 100;
  const mul = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  // Things that happen a moment later. Changing room (or the fall of a boss) forgets the ones still waiting.
  const after = (t, f) => { later.push({ t, f, g: gen }); }, forget = () => { gen++; later = []; };
  function runLater(dt) { const L = later; later = []; for (const e of L) { if (e.g !== gen) continue; if ((e.t -= dt) <= 0) e.f(); else later.push(e); } }
  const alive = () => A.heroes.filter(h => h.alive), mate = h => A.heroes.find(x => x !== h), nearMate = h => { const m = mate(h); return m && m.alive && h.alive && hyp(m.x - h.x, m.z - h.z) < NEAR ? m : null; };
  const BOX = new T.BoxGeometry(1, 1, 1), DISC = new T.CircleGeometry(1, 30).rotateX(-Math.PI / 2), RING = new T.RingGeometry(.9, 1, 40).rotateX(-Math.PI / 2), FLAT = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const MB = {}, basic = (col, op = 1) => MB[col + op] || (MB[col + op] = new T.MeshBasicMaterial({ color: col, transparent: op < 1, opacity: op, depthWrite: op >= 1 }));
  const GLOW = new T.MeshBasicMaterial({ vertexColors: true });
  let DM = null, TILE = null;                       // the doors' own colours and the picture of the red tiles: made once, used in every run

  /* ----- warnings on the floor: a circle or a strip that fills up until the blow lands ----- */
  function warn(o) {
    let w = V.warn.find(x => !x.on);
    if (!w) { if (V.warn.length > 27) return; const g = new T.Group(), a = new T.Mesh(DISC), b = new T.Mesh(DISC), c = new T.Mesh(RING); a.position.y = .03; b.position.y = .045; c.position.y = .06; a.renderOrder = 1; b.renderOrder = 2; c.renderOrder = 3; g.add(a, b, c); RG.add(g); w = { g, a, b, c }; V.warn.push(w); }
    const col = o.col || '#ff3b30'; w.col = col; w.on = true; w.t = 0; w.T = o.T; w.line = !!o.line; w.g.visible = true;
    w.a.material = basic(col, .2); w.b.material = basic(col, .45); w.c.material = basic(col === '#ff3b30' ? '#ffd9d4' : col, .95);
    if (o.line) { const dx = o.x1 - o.x, dz = o.z1 - o.z, L = hyp(dx, dz) || .1; w.a.geometry = w.b.geometry = FLAT; w.c.visible = false; w.g.position.set((o.x + o.x1) / 2, 0, (o.z + o.z1) / 2); w.g.rotation.y = Math.atan2(dx, dz); w.a.scale.set(o.w, 1, L); w.L = L; w.w = o.w; w.b.scale.set(.01, 1, L); }
    else { w.a.geometry = w.b.geometry = DISC; w.c.visible = true; w.g.position.set(o.x, 0, o.z); w.g.rotation.y = 0; w.a.scale.setScalar(o.r); w.c.scale.setScalar(o.r); w.b.scale.setScalar(.01); w.r = o.r; }
  }
  function warnView(dt) { for (const w of V.warn) if (w.on) { w.t += dt; const k = Math.min(1, w.t / w.T); if (w.line) w.b.scale.x = Math.max(.01, w.w * k); else w.b.scale.setScalar(Math.max(.01, w.r * k)); if (w.t > w.T + .06) { w.on = false; w.g.visible = false; } } }

  /* ----- signs that float over things of the room: what each door leads to, the prices of the shop ----- */
  const TAGS = new Map(), v3 = new T.Vector3();
  function tagSet(list) {
    const seen = new Set();
    for (const t of list) {
      let e = TAGS.get(t[0]); if (!e) { e = { el: document.createElement('div'), k: '' }; tagsEl.appendChild(e.el); TAGS.set(t[0], e); }
      seen.add(t[0]); e.x = t[1]; e.y = t[2]; e.z = t[3]; const k = t[4] + '|' + (t[5] || '') + '|' + (t[6] || '');
      if (e.k !== k) { e.k = k; e.el.className = 'calTag ' + (t[5] || ''); e.el.style.setProperty('--c', t[6] || '#fff'); e.el.innerHTML = t[4]; }
    }
    for (const [k, e] of TAGS) if (!seen.has(k)) { e.el.remove(); TAGS.delete(k); }
  }
  function tagPlace() { const w = innerWidth, h = innerHeight; for (const e of TAGS.values()) { v3.set(e.x, e.y, e.z).project(G.camera); e.el.style.transform = `translate(${((v3.x + 1) / 2 * w).toFixed(1)}px,${((1 - v3.y) / 2 * h).toFixed(1)}px) translate(-50%,-100%)`; } }

  /* ----- the three doorways: walled up, shut by a gate, or open in the colour of what waits behind ----- */
  const fillGeo = n => GEO['fill' + n] || (GEO['fill' + n] = VOX.geo([[0, 0, 1.53, 2, 1.44, .98, FL[n].wall[0]], [-.5, .14, 2.02, .8, .3, .04, FL[n].wall[1]], [.45, .56, 2.02, .76, .3, .04, FL[n].cap], [-.3, .98, 2.02, .9, .3, .04, FL[n].wall[1]], [.62, 1.02, 2.02, .5, .26, .04, FL[n].wall[2]]]));
  const barBoxes = () => { const b = [[0, .28, 1.9, 1.96, .07, .07, '#2c2e3a'], [0, .78, 1.9, 1.96, .07, .07, '#2c2e3a'], [0, 1.28, 1.9, 1.96, .07, .07, '#2c2e3a']]; for (let i = 0; i < 7; i++) b.push([-.9 + i * .3, 0, 1.9, .08, 1.42, .08, i & 1 ? '#3a3d4a' : '#4a4d5c'], [-.9 + i * .3, -.12, 1.9, .12, .12, .12, '#6a6d7a']); return b; };
  const frameBoxes = () => [[0, 1.42, 2.05, 2.34, .16, .12, '#fff'], [-1.09, 0, 2.05, .16, 1.42, .12, '#fff'], [1.09, 0, 2.05, .16, 1.42, .12, '#fff'], [0, 1.58, 2.05, .62, .34, .14, '#fff']];
  function mkView() {
    RG = new T.Group(); A.group().add(RG);
    V = { doors: [], warn: [], pk: new Map(), pud: [], wv: [], items: [], hv: new Map() };
    if (!DM) DM = SLOT.map(() => [new T.MeshBasicMaterial({ color: 0xffffff }), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .34, depthWrite: false })]);
    SLOT.forEach((x0, s) => {
      const g = new T.Group(); g.position.x = x0 + 1;
      const fill = new T.Mesh(fillGeo(0), VOX.MAT), bars = prop('bars', barBoxes, 1), frame = new T.Mesh(GEO.frame || (GEO.frame = VOX.geo(frameBoxes())), DM[s][0]), glow = new T.Mesh(FLAT, DM[s][1]);
      glow.scale.set(1.96, 1, 1.9); glow.position.set(0, .014, 1.95); glow.renderOrder = 1; fill.receiveShadow = true; bars.castShadow = true;
      g.add(fill, bars, frame, glow); RG.add(g); V.doors.push({ fill, bars, frame, glow, k: 0, want: 0 });
    });
    if (!TILE) { const data = new Uint8Array(22 * 10 * 4), tex = new T.DataTexture(data, 22, 10, T.RGBAFormat); tex.magFilter = T.NearestFilter; tex.minFilter = T.NearestFilter; TILE = { data, tex, mat: new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }) }; }
    V.tiles = new T.Mesh(new T.PlaneGeometry(22, 10).rotateX(-Math.PI / 2), TILE.mat); V.tiles.position.set(12, .022, 7); V.tiles.visible = false; V.tiles.renderOrder = 1; RG.add(V.tiles);
    V.link = new T.Mesh(BOX, basic('#ff3b5c', .85)); V.link.visible = false; RG.add(V.link);
  }
  // Doors as they stand now, on the floor (walkable or not) and to the eye. Both phones call it when something changes.
  function syncDoors() {
    S.doors.forEach((d, s) => {
      const v = V.doors[s], open = !!(d && d.open && !d.lock), col = d ? TYD[d.t][1] : '#ffffff';
      for (let i = 0; i < 2; i++) Wd.solid[I(SLOT[s] + i, 1)] = open ? 0 : 1;
      v.fill.visible = !d; v.bars.visible = v.frame.visible = v.glow.visible = !!d; v.want = open ? 1 : 0; if (!d) { v.k = 0; v.bars.position.y = 0; }
      DM[s][0].color.set(col); DM[s][1].color.set(col);
    });
  }
  function dressDoors() { for (const v of V.doors) v.fill.geometry = fillGeo(S.fl); }
  function loadFloor() { freeRoom(); G.loadMap(FL[S.fl].key); G.toArcade(); dressDoors(); doorKey = ''; }

  /* ----- a room, built from its few numbers: the same on both phones ----- */
  function setCell(cx, cz, solid, block) { const i = I(cx, cz); R.cells.push(i, Wd.solid[i], Wd.block[i]); Wd.solid[i] = solid; Wd.block[i] = block; }
  function freeRoom() {
    if (!R) return;
    for (let k = R.cells.length - 3; k >= 0; k -= 3) { Wd.solid[R.cells[k]] = R.cells[k + 1]; Wd.block[R.cells[k]] = R.cells[k + 2]; }
    for (const m of R.objs) RG.remove(m); for (const g of R.geo) g.dispose();
    for (const it of V.items) RG.remove(it.m); V.items.length = 0;
    V.tiles.visible = false; R = null;
  }
  const add = (m, own) => { RG.add(m); R.objs.push(m); if (own) R.geo.push(m.geometry); return m; };
  function tallBox(B, GLB, f, n, cx, cz, rr) {
    const x = cx + .5, z = cz + .5, h = 1.06 + rr() * .14;
    if (n === 2) { B.push([x, 0, z, .98, h, .98, rr() < .5 ? '#322b31' : '#2b252b'], [x, h, z, 1.05, .09, 1.05, '#4a4248']); GLB.push([x, .36, z, 1.0, .07, 1.0, '#ff7a1a']); }
    else { B.push([x, 0, z, .98, h, .98, f.blk[rr() < .5 ? 0 : 1]], [x, h, z, 1.05, .09, 1.05, f.blk[2]]); if (rr() < .6) B.push([x + .12, .22 + rr() * .4, z + .493, .5, .2, .03, f.blk[2]]); if (n === 1 && rr() < .45) { B.push([x, h + .09, z, .3, .26, .3, '#e8e4d6'], [x, h + .09, z + .152, .2, .08, .02, '#16161b']); GLB.push([x - .07, h + .22, z + .152, .06, .06, .02, f.fire], [x + .07, h + .22, z + .152, .06, .06, .02, f.fire]); } }
  }
  function lowBox(B, GLB, f, n, cx, cz) {
    const x = cx + .5, z = cz + .5;
    if (n === 2) { B.push([x, 0, z, 1, .06, 1, '#241c20']); GLB.push([x, .06, z, .86, .02, .86, '#ff7a1a'], [x + .14, .08, z - .1, .3, .012, .26, '#ffd24a'], [x - .2, .08, z + .2, .16, .012, .14, '#ffb13d']); }
    else if (n === 1) B.push([x, 0, z, .92, .32, .92, f.blk[1]], [x, .32, z, .99, .1, .99, f.trim], [x, .42, z, .46, .04, .7, f.blk[0]]);
    else B.push([x, 0, z, .95, .4, .95, f.blk[1]], [x, .4, z, 1.01, .08, 1.01, f.blk[2]]);
  }
  const JD = { r: [1, 0], l: [-1, 0], u: [0, -1], d: [0, 1] }, RUG = (B, f, x, z, w, d) => B.push([x, .003, z, w, .014, d, f.rug[0]], [x, .005, z, w - .3, .014, d - .3, f.rug[1]], [x, .007, z, w - .52, .014, d - .52, f.rug[0]]);
  const PED = [4, 9, 14, 19];
  function buildRoom() {
    freeRoom();
    const r = S.room, n = S.fl, f = FL[n], B = [], GLB = [], rr = mul(r.seed), t = r.type, sub = t === 'trial' ? TRIALS[r.sub] : '';
    R = { cells: [], objs: [], geo: [], sp: new Map(), spm: [null, null], jets: [], gates: [], free: [] };
    const sp = [[], []];
    for (const [ch, cx, cz] of plan(r)) {
      if (ch === '#') { setCell(cx, cz, 1, 1); tallBox(B, GLB, f, n, cx, cz, rr); }
      else if (ch === 'o') { setCell(cx, cz, 0, 7); lowBox(B, GLB, f, n, cx, cz); }
      else if (ch === '^') { const p = (cx + cz) & 1, x = cx + .5, z = cz + .5; R.sp.set(I(cx, cz), p); B.push([x, .002, z, .9, .02, .9, '#2a2c39']); for (const [a, b] of [[-.22, -.22], [.22, -.22], [-.22, .22], [.22, .22]]) { B.push([x + a, .004, z + b, .16, .022, .16, '#14151d']); sp[p].push([x + a, 0, z + b, .11, .34, .11, '#cfd3df'], [x + a, .34, z + b, .06, .14, .06, '#ffffff']); } }
      else if (JD[ch]) { const [dx, dz] = JD[ch], x = cx + .5, z = cz + .5; setCell(cx, cz, 1, 1); B.push([x, 0, z, .96, 1.02, .96, '#3a3640'], [x, 1.02, z, 1.04, .1, 1.04, '#55505c'], [x + dx * .46, .28, z + dz * .46, dx ? .1 : .5, .44, dz ? .1 : .5, '#16161b']); GLB.push([x + dx * .47, .34, z + dz * .47, dx ? .1 : .3, .3, dz ? .1 : .3, '#ff7a1a']);
        const m = add(new T.Mesh(BOX, basic('#ff8a2a', .85))), c = add(new T.Mesh(BOX, basic('#ffe07a', .95))); m.visible = c.visible = false; R.jets.push({ cx, cz, x, z, dx, dz, len: 0, m, c, off: R.jets.length & 1 ? 2.1 : 0 }); }
      else if (ch === 'g') { setCell(cx, cz, 0, 7); const m = add(prop('gate', () => [[0, 0, -.34, .09, 1, .09, '#4a4d5c'], [0, 0, 0, .09, 1, .09, '#3a3d4a'], [0, 0, .34, .09, 1, .09, '#4a4d5c'], [0, .98, 0, .14, .09, 1, '#2c2e3a'], [0, .45, 0, .1, .07, 1, '#2c2e3a']], 1)); m.position.set(cx + .5, 0, cz + .5); m.castShadow = true; R.gates.push({ i: I(cx, cz), x: cx + .5, z: cz + .5, side: cx < MIDX ? 0 : 1, m, k: 0 }); }
      else if (host() && (ch === 'B' || ch === 'c')) mkThing(ch === 'B' ? 'ba' : 'cr', cx, cz, -1, 1);
    }
    for (const j of R.jets) while (j.len < 6 && inRoom(j.cx + j.dx * (j.len + 1), j.cz + j.dz * (j.len + 1)) && !Wd.solid[I(j.cx + j.dx * (j.len + 1), j.cz + j.dz * (j.len + 1))]) j.len++;
    // what each kind of room has standing in it
    if (t === 'start' || t === 'treasure' || t === 'vault') { RUG(B, f, 12, 6.5, 5.4, 3.2); for (const x of [8.5, 15.5]) { B.push([x, 0, 6.5, .5, .7, .5, f.wall[2]], [x, .7, 6.5, .66, .1, .66, f.cap]); GLB.push([x, .8, 6.5, .34, .2, .34, f.fire]); setCell(Math.floor(x), 6, 0, 7); } if (t === 'vault') for (let i = 0; i < 9; i++) { const x = 9.6 + rr() * 4.8, z = 3.2 + rr() * 1.4; B.push([x, 0, z, .3, .08, .3, '#ffc83d'], [x + .06, .08, z, .18, .07, .18, '#ffe07a']); } }
    if (t === 'shop') {
      RUG(B, f, 12, 7.6, 18.6, 2.4);
      for (let x = 10; x <= 13; x++) { setCell(x, 3, 0, 7); setCell(x, 2, 0, 7); }
      B.push([12, 0, 3.5, 4, .56, .8, C.wood], [12, .56, 3.5, 4.14, .08, .94, C.woodD], [10.6, .64, 3.5, .5, .3, .4, '#8a5a2c'], [10.6, .94, 3.5, .56, .06, .46, C.gold], [13.3, .64, 3.45, .16, .34, .16, '#d9483b'], [13.3, .98, 3.45, .08, .1, .08, '#f4f4ee'], [13.6, .64, 3.6, .16, .26, .16, '#5fb4ff'], [12.2, .64, 3.5, .5, .04, .34, '#f4e8cf']);
      B.push([12, 1.02, 2.06, 3.2, .5, .08, '#3a2a5a'], [12, 1.06, 2.11, 3, .42, .02, '#ffe07a']);
      const k = A.clone(PROT.keeper || (PROT.keeper = PROP.keeper())); k.position.set(12, 0, 2.62); k.scale.setScalar(1.5); k.traverse(m => { if (m.isMesh) m.castShadow = true; }); add(k); R.keeper = k;
      for (const cx of PED) { setCell(cx, 6, 0, 7); B.push([cx + .5, 0, 6.5, .8, .1, .8, f.wall[2]], [cx + .5, .1, 6.5, .56, .34, .56, f.cap], [cx + .5, .44, 6.5, .7, .08, .7, f.trim]); }
    }
    if (t === 'fountain') { RUG(B, f, 12, 6, 6.4, 5.2); for (let x = 11; x <= 12; x++) for (let z = 5; z <= 6; z++) setCell(x, z, 0, 7); const m = add(PROP.fountain()); m.position.set(12, 0, 6); m.castShadow = m.receiveShadow = true; }
    if (sub === 'plates') {
      B.push([12, .002, 4.5, 6, .02, .14, '#2c2e3a'], [12, .003, 4.34, 6, .024, .05, '#6a6d7a'], [12, .003, 4.66, 6, .024, .05, '#6a6d7a']);
      R.pl = [9, 14].map(cx => { B.push([cx + .5, .002, 4.5, .96, .03, .96, '#2c2e3a']); const m = add(new T.Mesh(BOX, basic('#ffc83d'))); m.scale.set(.78, .1, .78); m.position.set(cx + .5, .07, 4.5); return m; });
      R.seal = [4, 20].map(x => { B.push([x, .002, 7, 1.9, .02, 1.9, '#2c2e3a']); const m = add(new T.Mesh(DISC, basic('#c98bff', .9))); m.scale.setScalar(.8); m.position.set(x, .03, 7); const p = add(new T.Mesh(RING, basic('#ffffff', .95))); p.scale.setScalar(.92); p.position.set(x, .04, 7); return { m, p }; });
    }
    if (sub === 'tiles') V.tiles.visible = true;
    if (B.length) add(VOX.mesh(B, 1), 1);
    if (GLB.length) add(new T.Mesh(VOX.geo(GLB), GLOW), 1);
    for (let p = 0; p < 2; p++) if (sp[p].length) { R.spm[p] = add(VOX.mesh(sp[p], 1), 1); R.spm[p].position.y = -.6; }
    for (let z = Z0; z <= Z1; z++) for (let x = X0; x <= X1; x++) if (A.open(x, z) && !R.sp.has(I(x, z))) R.free.push([x, z]);
  }
  // A free spot for something to show up: away from the heroes, and with room for its body
  const fits = (r, x, z) => { for (let i = 0; i < 4; i++) { const cx = Math.floor(x + (i & 1 ? r : -r)), cz = Math.floor(z + (i & 2 ? r : -r)); if (!inRoom(cx, cz) || !A.open(cx, cz)) return false; } return true; };
  function spot(minD, r) {
    let best = null, bd = -1; const hs = alive();
    for (let k = 0; k < 40; k++) { const c = R.free[(Math.random() * R.free.length) | 0]; if (!c) break; const x = c[0] + .5, z = c[1] + .5; if (r && !fits(r, x, z)) continue; let d = 99; for (const h of hs) d = Math.min(d, hyp(h.x - x, h.z - z)); if (d >= minD && d < minD + 5) return [x, z]; if (d > bd) { bd = d; best = [x, z]; } }
    return best || [12, 5.5];
  }
  // Bring a point inside the room, to where a body of that size fits
  function fitIn(r, x, z) { x = clamp(x, X0 + r + .05, X1 + .95 - r); z = clamp(z, Z0 + r + .05, Z1 + .95 - r); for (let k = 0; k < 24 && !fits(r, x, z); k++) { x += (12 - x) * .12 + rnd(-.2, .2); z += (7 - z) * .12 + rnd(-.2, .2); } return [x, z]; }
  const reach = (x, z, a, max) => { let l = 0; const sx = Math.sin(a) * .25, sz = Math.cos(a) * .25; while (l < max && A.free(Math.floor(x + sx), Math.floor(z + sz))) { x += sx; z += sz; l += .25; } return l; };

  /* ----- things that stand in a room and both phones must see: barrels, crates, chests, the statue, the altar ----- */
  function mkThing(type, cx, cz, team, lv, id) {
    lv = lv || 1; const o = { id, type, cx, cz, team, lv, block: 1 };
    if (type === 'ba') Object.assign(o, { g: PROP.barrel(), hp: 1, r: .42, H: .8 });
    else if (type === 'cr') Object.assign(o, { g: PROP.crate(), hp: 22, r: .46, H: .8 });
    else if (type === 'ch') Object.assign(o, { g: PROP.chest(lv), nohit: 1, x: cx + 1, cells: [[cx, cz], [cx + 1, cz]], r: .8 });
    else if (type === 'st') Object.assign(o, { g: PROP.statue(), nohit: 1, tall: 1 });
    else if (type === 'al') Object.assign(o, { g: PROP.altar(), hp: 100, x: cx + 1, cells: [[cx, cz], [cx + 1, cz]], r: .9, H: 1, showBar: 1, barW: 1.5 });
    else return null;
    return A.addThing(o);
  }
  function moveThing(th, cx, cz) { const O = A.occ; if (O[I(th.cx, th.cz)] === th) O[I(th.cx, th.cz)] = null; th.cx = cx; th.cz = cz; th.x = cx + .5; th.z = cz + .5; O[I(cx, cz)] = th; }
  const kill = th => { th.alive = false; for (const c of th.cells || [[th.cx, th.cz]]) if (A.occ[I(c[0], c[1])] === th) A.occ[I(c[0], c[1])] = null; };

  /* ----- everything that walks against the heroes, as a body (its will comes further down) ----- */
  function mkMob(type, x, z, team, id) {
    const el = type.slice(-1) === '+', k = el ? type.slice(0, -1) : type, d = MOB[k]; if (!d) return null;
    const sc = (d.sc || 1) * (el ? 1.22 : 1), g = A.clone(proto(k));
    const m = A.addMob({ id, type, base: k, d, x, z, g, team: 2, sc, sc0: sc, r: d.r * (el ? 1.15 : 1), hp: 100, fly: d.fly || 0, big: d.big || 0, el, mark: 1, ringCol: el ? '#ffc83d' : d.boss ? '#ff3b5c' : d.big ? '#ff8a3d' : '#ff5a4a', barW: d.big ? 1.5 : .7,
      turn: d.ai === 'shield' ? 2.6 : 9, ang: 0, cd: rnd(.5, 1.3), st: 0, mt: 0, side: Math.random() < .5 ? 1 : -1, rest: 1.4, mi: 0, fd: 0, fT: 0 });
    // the shield it carries in front: it cracks and then breaks (shv 0 whole, 1 cracked, 2 gone)
    if (m && d.sh) { const p = new T.Group(), a = new T.Mesh(BOX, A.mat('#c9d2e3')), b = new T.Mesh(BOX, A.mat('#ffc83d')); a.scale.set(.6, .66, .07); b.scale.set(.18, .18, .06); b.position.z = .05; p.add(a, b); p.position.set(0, .5, d.r + .12); a.castShadow = true; m.g.add(p); m.shm = p; m.sha = a; m.shv = 0; m.shS = 0; }
    return m;
  }

  /* ---------- heroes: what hurts them, what heals them and what their relics do (all of it on the phone that runs the game) ---------- */
  const FLT = (t, x, y, z, c) => A.ev('fl', t, r2(x), y, r2(z), c);
  const freeze = (m, t) => { if (m.big) { m.slow = Math.max(m.slow, t * 1.4); m.stun = Math.max(m.stun, t * .22); } else { m.stun = Math.max(m.stun, t); m.frz = Math.max(m.frz || 0, t); } };
  function hurtHero(h, dmg, src) {
    if (!h.alive || h.inv > 0 || S.ph === LEAVE || S.done) return false;
    const by = typeof src === 'string' ? src : src && src.base ? src.base : 'otro'; if (typeof src === 'string') src = null;   // a word instead of an enemy: what kind of trap it was (only to measure the balance)
    if (h.gl > 0) { h.gl--; h.inv = .7; A.ev('r', r2(h.x), r2(h.z), .9, '#9fe3ff', .35); A.ev('s', 'cclang'); FLT('Escudo', h.x, 1.7, h.z, 'calS'); return false; }
    dmg = Math.max(1, Math.round(dmg * Math.pow(.88, rk(h, 'armor')) * (rk(h, 'back') && nearMate(h) ? .75 : 1)));
    if (!A.hurt(h, dmg, src)) return false;
    h.st.t += dmg; if (h.alive) h.inv = .6; S.by[by] = (S.by[by] || 0) + dmg;
    A.ev('hu', h.id, dmg, r2(h.x), r2(h.z));
    if (src && src.kind === 'mob' && src.alive && rk(h, 'thorn')) { hitMob(src, 14 * rk(h, 'thorn'), h); A.ev('b', r2(src.x), .7, r2(src.z), '#9be37a', 3, 1.8, .08); }
    if (rk(h, 'frost')) { for (const m of A.mobs) if (m.alive && hyp(m.x - h.x, m.z - h.z) < 2.7) freeze(m, 1.5); A.ev('r', r2(h.x), r2(h.z), 2.7, '#9fe3ff', .4); A.ev('s', 'freeze'); }
    return true;
  }
  function heal(h, v, share) {
    if (!h.alive) return; const a = Math.min(h.max - h.hp, Math.round(v));
    if (a > 0) { h.hp += a; FLT('+' + a, h.x, 1.8, h.z, 'calH'); }
    if (share !== false && rk(h, 'heart2')) { const m = mate(h); if (m && m.alive) heal(m, v / 2, false); }
  }
  function revive(h, k, by) { h.alive = true; h.down = 0; h.rev = 0; h.fenT = 0; h.hp = Math.max(1, Math.round(h.max * k)); h.inv = 2; A.ev('s', 'rally'); A.ev('r', r2(h.x), r2(h.z), 1.8, '#6fe04a', .5); A.ev('to', h.name + ' está de vuelta', 'good'); if (by) by.st.rv++; }
  function fall(h) {
    h.down = 1; h.rev = 0; h.fire = false; h.st.dn++; A.ev('s', 'ko'); A.ev('b', r2(h.x), .8, r2(h.z), h.col, 12, 3, .12);
    if (rk(h, 'fenix') && !h.fen) { h.fen = 1; h.fenT = 1.6; A.ev('to', h.name + ' cayó… pero su pluma de fénix arde', 'good'); }
    else if (coop() && alive().length) A.ev('to', h.name + ' cayó. Quédate a su lado para levantarle.', 'bad');
  }
  function giveRelic(h, k) {
    h.rk[k] = (h.rk[k] || 0) + 1; h.rs = RKK.map(x => rk(h, x)).join('');
    if (k === 'hp') { h.max += 25; heal(h, 25, false); } if (k === 'glass') h.gl++;
    A.ev('rel', h.id, RKK.indexOf(k));
  }
  // Three relics to choose from. minR: what the chest promises (0 anything, 1 rare or better, 2 epic if there is one)
  function offer3(h, minR) {
    const ok = k => rk(h, k) < RK[k][2] && (RK[k][3] < 3 || coop()), W = k => [60, 30, 10, 14][RK[k][3]] * (minR >= 2 && RK[k][3] === 2 ? 5 : 1), out = [];
    let L = RKK.filter(k => ok(k) && RK[k][3] >= Math.min(minR, 1));
    if (L.length < 3) L = RKK.filter(ok);
    while (out.length < 3 && L.length) { let t = 0; for (const k of L) t += W(k); let x = Math.random() * t; const k = L.find(q => (x -= W(q)) <= 0) || L[0]; out.push(k); L = L.filter(q => q !== k); }
    return out;
  }
  function pickRelic(h, j) { if (!h.pkL) return; const k = h.pkL[clamp(j, 0, h.pkL.length - 1)]; h.pkL = null; if (k) giveRelic(h, k); }

  // Take life from one of the dungeon's lot. The numbers that float gather for a moment, so a fast weapon does not fill the screen.
  const flush = m => { if (m.fd >= 1) FLT(String(Math.round(m.fd)), m.x + rnd(-.25, .25), (m.H || 1) + .45, m.z, m.fc ? 'calC' : 'calN'); m.fd = 0; m.fc = 0; };
  function hitMob(m, dmg, hero, crit, src) {
    if (!m.alive) return false; if (m.frz > 0) dmg *= 1.3;
    const hp0 = m.hp; if (!A.hurt(m, dmg, src || { own: hero ? hero.id : 0 })) return false;
    const done = hp0 - m.hp; if (hero) hero.st.d += done; m.fd += done; if (crit) m.fc = 1; if (m.fT <= 0) m.fT = .22;
    if (!m.alive) flush(m);
    return true;
  }
  function areaHit(x, z, r, dmg, hero) {
    for (const m of A.mobs.slice()) if (m.alive && hyp(m.x - x, m.z - z) < r + m.r) hitMob(m, dmg, hero, false, { own: hero ? hero.id : 0, boom: 1 });
    for (const th of A.things.slice()) if (th.alive && th.team < 0 && !th.nohit && hyp(th.x - x, th.z - z) < r + th.r) A.hurt(th, 99, { boom: 1 });
  }
  // A blast: hurts the dungeon's lot (mine), the heroes (theirs) and pops what can be popped
  function boom(x, z, r, mine, theirs, hero, src, col) {
    A.ev('bm', r2(x), r2(z), r, col || '#ffb03a');
    if (mine) for (const m of A.mobs.slice()) if (m.alive && hyp(m.x - x, m.z - z) < r + m.r) hitMob(m, mine, hero, false, { own: hero ? hero.id : 0, boom: 1 });
    if (theirs) for (const h of A.heroes) if (h.alive && hyp(h.x - x, h.z - z) < r + h.r * .5) hurtHero(h, theirs, src);
    for (const th of A.things.slice()) if (th.alive && !th.nohit && hyp(th.x - x, th.z - z) < r + th.r) { if (th.team < 0) A.hurt(th, 99, { boom: 1 }); else if (theirs) A.hurt(th, theirs, typeof src === 'string' ? null : src); }
  }

  /* ----- abilities and the roll ----- */
  const AB = { lucho: [['Lluvia', 11], ['Embestida', 8]], yorka: [['Congelar', 12], ['Inspirar', 24]] }, cdk = h => Math.pow(.85, rk(h, 'cd')), rollCd = h => 1.5 * Math.pow(.75, rk(h, 'smoke'));
  function ability(h, k, o) {
    if (!h.alive || h[k] > 0 || S.ph === LEAVE) return; const L = h.key === 'lucho', ab = AB[h.key];
    if (k === 'q') {
      let x = +o.x || h.x, z = +o.z || h.z; const l = hyp(x - h.x, z - h.z); if (l > 7) { x = h.x + (x - h.x) / l * 7; z = h.z + (z - h.z) / l * 7; } x = clamp(x, X0 + .3, X1 + .7); z = clamp(z, Z0 + .3, Z1 + .7);
      h.q = ab[0][1] * cdk(h);
      if (L) { A.ev('wc', r2(x), r2(z), 2.3, .5, '#ffc83d'); A.ev('s', 'rain'); A.ev('rn', r2(x), r2(z)); for (let i = 0; i < 3; i++) after(.5 + i * .28, () => { areaHit(x, z, 2.3, 30 + S.fl * 6, h); A.ev('b', r2(x), 1, r2(z), '#ffc83d', 12, 4, .11); A.ev('s', 'coinhit'); A.ev('k', .2); }); }
      else { A.ev('s', 'freeze'); A.ev('r', r2(x), r2(z), 3.1, '#9fe3ff', .6); A.ev('f', r2(x), .6, r2(z), 3.1, '#bfeeff', .4); for (const m of A.mobs.slice()) if (m.alive && hyp(m.x - x, m.z - z) < 3.1 + m.r) { hitMob(m, 20 + S.fl * 5, h); if (m.alive) freeze(m, 2.8); } }
    } else {
      h.e = ab[1][1] * cdk(h);
      if (L) { h.chT = .32; h.chH = {}; h.inv = Math.max(h.inv, .5); A.ev('s', 'charge'); A.ev('r', r2(h.x), r2(h.z), 1.2, '#ffc83d', .3); }
      else { for (const x of A.heroes) if (x.alive) { heal(x, x.max * .2, false); x.insp = 6; A.ev('r', r2(x.x), r2(x.z), 1.4, '#ff9fca', .5); } A.ev('s', 'rally'); }
    }
  }
  function roll(h) {
    if (!h.alive || h.ds > 0) return; h.ds = rollCd(h); h.inv = Math.max(h.inv, .42); h.st.rl++; A.ev('ro', h.id);
    if (rk(h, 'rbomb')) { const x = h.x, z = h.z; A.ev('wc', r2(x), r2(z), 2, .7, '#ffc83d'); after(.7, () => boom(x, z, 2, 45 + S.fl * 10, 0, h)); }
  }
  // A chest that lands where a hero stands, a gate that shuts on one: nobody stays walled in.
  // (A little narrower than the body: the other phone's hero arrives rounded, and hugging a wall is not being stuck.)
  const bodyOk = (h, x, z) => { const r = (h.br || h.r || .3) - .05; for (let i = 0; i < 4; i++) if (!A.open(Math.floor(x + (i & 1 ? r : -r)), Math.floor(z + (i & 2 ? r : -r)))) return false; return true; };
  function unstick(h) {
    if (bodyOk(h, h.x, h.z)) return;
    for (let d = .15; d < 3.5; d += .15) for (let k = 0; k < 12; k++) { const a = k * PI2 / 12, x = h.x + Math.sin(a) * (d + .06), z = h.z + Math.cos(a) * (d + .06); if (inRoom(Math.floor(x), Math.floor(z)) && bodyOk(h, x, z) && fits((h.br || h.r || .3) + .01, x, z)) { A.place(h, x, z); return; } }
  }
  function heroStep(dt) {
    const fight = S.ph === FIGHT, two = A.heroes.length > 1;
    for (const h of A.heroes) {
      if (h.alive && S.ph !== LEAVE) unstick(h);
      if (h.ds > 0) h.ds -= dt; if (h.q > 0) h.q -= dt; if (h.e > 0 && (h.key === 'lucho' || fight)) h.e -= dt; if (h.insp > 0) h.insp -= dt;   // Inspirar only comes back while there is a fight on
      if (h.pkL && (h.pkT -= dt) <= 0) pickRelic(h, (Math.random() * 3) | 0);
      if (!h.alive) {
        if (h.fenT > 0) { if ((h.fenT -= dt) <= 0) { revive(h, .5); A.ev('f', r2(h.x), .8, r2(h.z), 3.2, '#ffb03a', .35); areaHit(h.x, h.z, 3, 50, h); } }
        else if (h.down && two) { const o = mate(h), ks = rk(o, 'kiss') || rk(h, 'kiss'); if (o.alive && hyp(o.x - h.x, o.z - h.z) < 1.9) { h.rev += dt * (ks ? 2 : 1); if (h.rev >= 2.1) revive(h, ks ? .7 : .4, o); } else h.rev = Math.max(0, h.rev - dt * .35); }
        continue;
      }
      if (h.chT > 0) {   // Lucho's charge: whatever he runs into
        h.chT -= dt;
        for (const m of A.mobs.slice()) if (m.alive && !h.chH[m.id] && hyp(m.x - h.x, m.z - h.z) < m.r + 1) { h.chH[m.id] = 1; hitMob(m, 42 + S.fl * 8, h); if (m.alive) { m.stun = Math.max(m.stun, m.big ? .3 : .9); if (!m.big) A.move(m, Math.sin(h.fa) * 1.1, Math.cos(h.fa) * 1.1); } A.ev('b', r2(m.x), .7, r2(m.z), '#8fc0ff', 4, 2.4, .1); }
        for (const th of A.things.slice()) if (th.alive && th.team < 0 && !th.nohit && hyp(th.x - h.x, th.z - h.z) < 1.1) A.hurt(th, 99, { own: h.id });
      }
      // the shield that spins: it hits what it touches and stops shots
      const no = rk(h, 'orb');
      for (let i = 0; i < no; i++) {
        const a = A.t * 2.6 + i * PI2 / no, ox = h.x + Math.cos(a) * 1.25, oz = h.z + Math.sin(a) * 1.25;
        for (const m of A.mobs) if (m.alive && !(m.orbT > A.t) && hyp(m.x - ox, m.z - oz) < m.r + .36) { m.orbT = A.t + .45; hitMob(m, 9 + S.fl * 3, h); A.ev('b', r2(ox), .7, r2(oz), '#9fe3ff', 3, 1.8, .08); }
        for (let j = A.shots.length - 1; j >= 0; j--) { const s = A.shots[j]; if (s.team === 2 && !s.lob && hyp(s.x - ox, s.z - oz) < .5) { A.group().remove(s.m); A.shots.splice(j, 1); A.ev('ob', r2(ox), r2(oz)); } }
      }
      // the pet shoots on its own
      const np = rk(h, 'pet');
      if (np && (h.petT = (h.petT || 0) - dt) <= 0) { const t = A.nearest(h, 7.5, { los: 1 }); if (t) { h.petT = .95 / np; const px = h.x + Math.cos(A.t * 1.3) * .7, pz = h.z + Math.sin(A.t * 1.3) * .7; A.shoot({ k: 'bolt', x: px, z: pz, y: 1.2, a: Math.atan2(t.x - px, t.z - pz), sp: 12, team: 0, dmg: 9 + S.fl * 3, rng: 9, own: h.id, sub: 1, col: '#c98bff' }); } else h.petT = .2; }
    }
    // the red thread between the two burns whoever crosses it
    if (two) {
      const a = A.heroes[0], b = A.heroes[1], n = rk(a, 'link') + rk(b, 'link');
      if (n && a.alive && b.alive && (S.lkT -= dt) <= 0) { S.lkT = .25; const dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz; if (L2 < 100) for (const m of A.mobs.slice()) { if (!m.alive) continue; const u = clamp(((m.x - a.x) * dx + (m.z - a.z) * dz) / (L2 || 1), 0, 1); if (hyp(a.x + dx * u - m.x, a.z + dz * u - m.z) < m.r + .3) { hitMob(m, 5 * n + S.fl * 2, a); A.ev('b', r2(m.x), .7, r2(m.z), '#ff3b5c', 2, 1.4, .07); } } }
    }
  }

  /* ----- what lies on the floor to be picked up: coins, hearts, keys and the gems of one of the challenges ----- */
  function drop(k, x, z, v, still) {
    if (S.pk.length > 46) { const c = S.pk.find(p => p.k === 0); if (k === 0 && c) { c.v += v || 1; return; } if (c) S.pk.splice(S.pk.indexOf(c), 1); }
    const a = rnd(0, PI2), sp = still ? 0 : rnd(1.4, 3); S.pid = S.pid % 9000 + 1; S.pk.push({ id: S.pid, k, x, z, v: v || 1, vx: Math.sin(a) * sp, vz: Math.cos(a) * sp, t: 0 });
  }
  function coins(x, z, v) { const n = Math.floor(v) + (Math.random() < v % 1 ? 1 : 0); if (n < 1) return; const k = Math.min(n, n > 12 ? 8 : 3), per = Math.floor(n / k), ex = n - per * k; for (let i = 0; i < k; i++) drop(0, x, z, per + (i < ex ? 1 : 0)); }
  function take(p, h) {
    if (p.k === 0) { S.coins += p.v; S.earned += p.v; h.st.c += p.v; A.ev('pk', 0, p.v, r2(p.x), r2(p.z)); }
    else if (p.k === 1) { heal(h, 20 + S.fl * 5); A.ev('pk', 1, 0, r2(p.x), r2(p.z)); }
    else if (p.k === 2) { S.keys++; A.ev('pk', 2, 0, r2(p.x), r2(p.z)); A.ev('to', '¡Una llave! Abre una cámara secreta', 'good'); }
    else if (S.tr) { S.tr.got++; A.ev('pk', 3, S.tr.need - S.tr.got, r2(p.x), r2(p.z)); }
  }
  function pickStep(dt) {
    const hs = alive(), open = S.ph === OPEN, ok = (x, z) => inRoom(Math.floor(x), Math.floor(z)) && !Wd.solid[I(Math.floor(x), Math.floor(z))];
    for (let i = S.pk.length - 1; i >= 0; i--) {
      const p = S.pk[i]; p.t += dt;
      if (p.vx || p.vz) { const nx = p.x + p.vx * dt, nz = p.z + p.vz * dt; if (ok(nx, p.z)) p.x = nx; else p.vx *= -.5; if (ok(p.x, nz)) p.z = nz; else p.vz *= -.5; const f = Math.max(0, 1 - dt * 4.5); p.vx *= f; p.vz *= f; if (Math.abs(p.vx) + Math.abs(p.vz) < .08) p.vx = p.vz = 0; }
      if (p.t < .4) continue;
      let b = null, bd = 99; for (const h of hs) { if (p.k === 1 && h.hp >= h.max) continue; const d = hyp(h.x - p.x, h.z - p.z); if (d < bd) { bd = d; b = h; } }
      if (!b) continue;
      const fly = p.k === 0 && open, far = fly ? 40 : rk(b, 'magnet') ? 4.4 : 1.6;   // once the room is won, the coins come on their own
      if (bd < far && bd > .01) { const v = Math.min(bd, (fly ? 15 : 9) * dt); p.x += (b.x - p.x) / bd * v; p.z += (b.z - p.z) / bd * v; }
      if (bd < .62) { S.pk.splice(i, 1); take(p, b); }
    }
  }
  function puddle(x, z, r, t) { if (S.pud.length > 9) S.pud.shift(); S.pud.push({ x, z, r, t, a: 0 }); }
  function shock(x, z, dmg, src) { S.wv.push({ x, z, r: .8, dmg, src, hit: {} }); A.ev('wv', r2(x), r2(z)); }
  /* ----- traps: spikes that come up and go down, jets of fire, pools left burning, the wave of a great blow ----- */
  const SPK = 2.6, JET = 4.2;
  // Traps only work while the room is being fought for: once it is won they stay down.
  const spikeUp = (p, rt) => { if (S.ph !== FIGHT) return 0; const k = (rt + p * SPK / 2) % SPK; return k < 1.3 ? 0 : k < 1.75 ? 1 : 2; };   // 0 down, 1 about to come up, 2 up
  const jetOn = (j, rt) => { if (S.ph !== FIGHT) return 0; const k = (rt + j.off) % JET; return k < 2.4 ? 0 : k < 3.1 ? 1 : 2; };
  function trapStep(dt) {
    const d = (10 + S.fl * 3) * S.df.dmg;
    for (const h of A.heroes) {
      if (!h.alive || h.inv > 0) continue;
      const p = R.sp.get(I(Math.floor(h.x), Math.floor(h.z))); if (p !== undefined && spikeUp(p, S.rt) === 2) { hurtHero(h, d, 'pinchos'); continue; }
      let hit = false; for (const j of R.jets) if (jetOn(j, S.rt) === 2) { const a = (h.x - j.x) * j.dx + (h.z - j.z) * j.dz, b = Math.abs((h.x - j.x) * j.dz - (h.z - j.z) * j.dx); if (a > .4 && a < j.len + .55 && b < .5) { hit = true; break; } }
      if (hit) { hurtHero(h, d * 1.2, 'fuego'); continue; }
      for (const p2 of S.pud) if (p2.a > .5 && hyp(h.x - p2.x, h.z - p2.z) < p2.r - .1) { hurtHero(h, d * .8, 'charco'); break; }
    }
    for (let i = S.pud.length - 1; i >= 0; i--) { const p = S.pud[i]; p.a += dt; if ((p.t -= dt) <= 0) S.pud.splice(i, 1); }
    for (let i = S.wv.length - 1; i >= 0; i--) {
      const w = S.wv[i]; w.r += 6.5 * dt;
      for (const h of A.heroes) if (h.alive && !w.hit[h.id] && Math.abs(hyp(h.x - w.x, h.z - w.z) - w.r) < .42) { w.hit[h.id] = 1; if (h.inv > 0) FLT('¡Esquivado!', h.x, 1.8, h.z, 'calS'); else hurtHero(h, w.dmg, w.src); }
      if (w.r > 14) S.wv.splice(i, 1);
    }
  }

  /* ---------- the dungeon's lot: how each one behaves ---------- */
  const MHP = 1.5, BHP = [1.65, 2.5];                 // how tough the rank and file are, and the ones with a name (elite, boss)
  function spawnMob(type, x, z, o) {
    const m = mkMob(type, x, z, 2); if (!m) return null; const d = m.d, big = d.ai === 'boss', two = coop();
    const hp = d.hp * (big ? BHP[d.boss ? 1 : 0] * (two ? 1.55 : 1) : MHP * (1 + S.fl * .16 + S.step * .04) * (two ? 1.25 : 1)) * S.df.hp * (m.el ? 2.6 : 1);
    m.hp = m.max = Math.round(hp); m.dmg = d.dmg * S.df.dmg * (1 + S.step * .03) * (m.el ? 1.3 : 1); m.sp = d.sp * (m.el ? 1.08 : 1);
    if (d.sh) { m.shp = m.shMax = d.sh * (1 + S.fl * .2) * (two ? 1.3 : 1) * S.df.hp; if (!S.seenSh) { S.seenSh = 1; A.ev('to', 'Su escudo para lo que le llega de frente: rómpelo a golpes o rodéalo', ''); } }
    if (o) Object.assign(m, o); return m;
  }
  // It shows up where a purple circle marks, a moment later: nothing lands on top of a hero without warning.
  function spawnAt(type, x, z, T, o) { S.pend++; A.ev('wc', r2(x), r2(z), MOB[type.replace('+', '')].big ? 1.1 : .55, T, '#c98bff'); after(T, () => { S.pend--; if (spawnMob(type, x, z, o)) A.ev('b', r2(x), .6, r2(z), '#c98bff', 7, 2.2, .1); }); }
  const kidsOf = m => A.mobs.reduce((n, x) => n + (x.alive && x.par === m.id ? 1 : 0), 0);
  const tgtOf = m => { let b = null, bd = 1e9; for (const h of A.heroes) if (h.alive) { const d = (h.x - m.x) * (h.x - m.x) + (h.z - m.z) * (h.z - m.z); if (d < bd) { bd = d; b = h; } } return b; };
  function go(m, dx, dz, sp, dt) { const l = hyp(dx, dz) || 1, v = sp * (m.slow > 0 ? .6 : 1) * dt; m.ta = Math.atan2(dx, dz); m.go = sp; return A.move(m, dx / l * v, dz / l * v); }
  function seek(m, t, sp, dt, D) { const dx = t.x - m.x, dz = t.z - m.z; if (m.fly || hyp(dx, dz) < 1.5 || !A.flowDir(D || dist, m.x, m.z, true)) return go(m, dx, dz, sp, dt); return go(m, A.fd.x, A.fd.z, sp, dt); }
  function bite(m, t) { if (m.cd <= 0 && hyp(t.x - m.x, t.z - m.z) < m.r + t.r + .22) { m.cd = .9; m.hit = .1; hurtHero(t, m.dmg, m); return true; } return false; }
  function bolt(m, a, sp, dmg, col) { A.shoot({ k: 'bolt', x: m.x + Math.sin(a) * (m.r + .1), z: m.z + Math.cos(a) * (m.r + .1), a: r2(a), sp, team: 2, dmg, rng: 15, own: m.id, col, r: .22 }); }
  // Something thrown in an arc: a circle on the floor says where it lands
  function lob(m, x, z, r, dmg, T, pud) {
    x = clamp(x, X0 + .4, X1 + .6); z = clamp(z, Z0 + .4, Z1 + .6); const l = Math.max(.6, hyp(x - m.x, z - m.z));
    A.ev('wc', r2(x), r2(z), r, T); A.shoot({ k: 'bomb', x: r2(m.x), z: r2(m.z), y: 1, a: r2(Math.atan2(x - m.x, z - m.z)), sp: r2(l / T), team: 2, dmg: 0, rng: 99, own: m.id, lob: [r2(x), r2(z)], h: 2.4, col: pud ? '#ff7a1a' : '#2b2f45', bm: [r, Math.round(dmg), pud ? 1 : 0] });
  }
  function blastHeroes(x, z, r, dmg, src, col) { boom(x, z, r, 0, dmg, null, src, col || '#ff8a3d'); }

  const AI = {
    chase(m, t, dt) {
      const al = m.alt && S.tr && S.tr.al && S.tr.al.alive ? S.tr.al : null;   // the ones sent for the altar
      if (al) { if (hyp(al.x - m.x, al.z - m.z) < m.r + 1.2) { m.ta = Math.atan2(al.x - m.x, al.z - m.z); if (m.cd <= 0) { m.cd = 1; m.hit = .1; A.hurt(al, m.dmg * .6, m); A.ev('b', r2(al.x), .8, r2(al.z), '#7fe3ff', 3, 1.6, .07); } } else seek(m, al, m.sp, dt, dist2); return; }
      seek(m, t, m.sp, dt); bite(m, t);
    },
    run(m, t, dt) {   // comes in a zigzag, bites and backs off
      const dx = t.x - m.x, dz = t.z - m.z;
      if (m.back > 0) { m.back -= dt; go(m, -dx, -dz, m.sp, dt); return; }
      const w = Math.sin(m.t * 5) * .8;
      if (hyp(dx, dz) > 2 && A.flowDir(dist, m.x, m.z, true)) go(m, A.fd.x - A.fd.z * w, A.fd.z + A.fd.x * w, m.sp, dt); else go(m, dx, dz, m.sp, dt);
      if (bite(m, t)) m.back = .7;
    },
    fly(m, t, dt) {   // circles and dives
      const dx = t.x - m.x, dz = t.z - m.z, l = hyp(dx, dz) || 1;
      if (m.back > 0) { m.back -= dt; go(m, -dx - dz * m.side, -dz + dx * m.side, m.sp, dt); return; }
      const w = l > 2.5 ? Math.sin(m.t * 3.4) * .9 : 0; go(m, dx - dz * w, dz + dx * w, m.sp, dt);
      if (bite(m, t)) { m.back = 1.1; m.side = -m.side; }
    },
    ghost(m, t, dt) { go(m, t.x - m.x, t.z - m.z, m.sp, dt); bite(m, t); },   // straight through anything
    shoot(m, t, dt, d) {
      const dx = t.x - m.x, dz = t.z - m.z, l = hyp(dx, dz), see = A.los(m.x, m.z, t.x, t.z), a = Math.atan2(dx, dz);
      if (m.wind > 0) { m.ta = a; if ((m.wind -= dt) <= 0) { const n = d.fan || 1; for (let i = 0; i < n; i++) bolt(m, a + (i - (n - 1) / 2) * .3, 6.5, m.dmg, d.bolt); A.ev('s', 'zap'); if (d.burst) { m.bl = d.burst - 1; m.bT = .2; } } return; }
      if (m.bl > 0) { m.ta = a; if ((m.bT -= dt) <= 0) { m.bl--; m.bT = .2; bolt(m, a, 6.5, m.dmg, d.bolt); } return; }
      if (l < 3.2) { if (!go(m, -dx, -dz, m.sp, dt)) go(m, -dz * m.side, dx * m.side, m.sp, dt); }
      else if (l > 6.5 || !see) seek(m, t, m.sp, dt);
      else { if (!go(m, -dz * m.side, dx * m.side, m.sp * .5, dt)) m.side = -m.side; m.ta = a; }
      if (m.cd <= 0 && see && l < 9) { m.wind = .45; m.cd = 2.5; A.ev('f', r2(m.x), 1, r2(m.z), .7, d.bolt, .35); }
    },
    charge(m, t, dt) {   // stops, marks a line and comes down it
      const dx = t.x - m.x, dz = t.z - m.z, l = hyp(dx, dz);
      if (m.st === 1) { m.ta = m.ca; if ((m.mt -= dt) <= 0) { m.st = 2; m.mt = .75; m.hitH = 0; } return; }
      if (m.st === 2) {
        const v = 11 * dt, ok = A.move(m, Math.sin(m.ca) * v, Math.cos(m.ca) * v); m.go = 11; m.ta = m.ca;
        if (!m.hitH) for (const h of A.heroes) if (h.alive && hyp(h.x - m.x, h.z - m.z) < m.r + h.r + .25) { m.hitH = 1; hurtHero(h, m.dmg * 1.4, m); break; }
        if (!ok || (m.mt -= dt) <= 0) { m.st = 0; m.stun = ok ? .5 : 1.2; m.cd = 2.6; if (!ok) A.ev('b', r2(m.x), .5, r2(m.z), '#cfd3df', 6, 2, .08); }
        return;
      }
      if (m.cd <= 0 && l < 6.5 && l > 1.6 && A.los(m.x, m.z, t.x, t.z)) { m.st = 1; m.mt = .7; m.ca = Math.atan2(dx, dz); const L = reach(m.x, m.z, m.ca, 8.4); A.ev('wl', r2(m.x), r2(m.z), r2(m.x + Math.sin(m.ca) * L), r2(m.z + Math.cos(m.ca) * L), .8, .7); A.ev('s', 'cwarn'); return; }
      seek(m, t, m.sp, dt); bite(m, t);
    },
    shield(m, t, dt) { seek(m, t, m.sp, dt); bite(m, t); },   // what makes it special is in onHit: nothing gets through from the front
    bomb(m, t, dt, d) {
      const dx = t.x - m.x, dz = t.z - m.z, l = hyp(dx, dz);
      if (l < 3) { if (!go(m, -dx, -dz, m.sp, dt)) go(m, -dz * m.side, dx * m.side, m.sp, dt); } else if (l > 7) seek(m, t, m.sp, dt); else m.ta = Math.atan2(dx, dz);
      if (m.cd <= 0 && l < 8.5) { m.cd = 3.1; const n = d.lobs || 1; for (let i = 0; i < n; i++) lob(m, t.x + (i ? rnd(-1.7, 1.7) : 0), t.z + (i ? rnd(-1.7, 1.7) : 0), 1.25, m.dmg, .95 + i * .15, d.pud); A.ev('s', 'throw'); }
    },
    summon(m, t, dt, d) {
      const dx = t.x - m.x, dz = t.z - m.z;
      if (hyp(dx, dz) < 5) { if (!go(m, -dx, -dz, m.sp, dt)) go(m, -dz * m.side, dx * m.side, m.sp, dt); } else m.ta = Math.atan2(dx, dz);
      if (m.cd <= 0) { m.cd = 6.5; if (kidsOf(m) < 4 && A.mobs.length < 16) { A.ev('s', 'summon'); A.ev('f', r2(m.x), 1.2, r2(m.z), 1, '#7dff6a', .4); for (let i = 0; i < 2; i++) { const p = fitIn(.3, m.x + rnd(-1.6, 1.6), m.z + rnd(-1.6, 1.6)); spawnAt(d.kid, p[0], p[1], .7, { par: m.id, nc: 1 }); } } }
    },
    boom(m, t, dt) {   // runs at you, swells and bursts
      if (m.st === 1) { if ((m.mt -= dt) <= 0) { blastHeroes(m.x, m.z, 1.7, m.dmg, m, m.d.col); A.hurt(m, 99999, null); } return; }
      if (hyp(t.x - m.x, t.z - m.z) < 1.3) { m.st = 1; m.mt = .65; A.ev('wc', r2(m.x), r2(m.z), 1.7, .65); A.ev('s', 'cwarn'); return; }
      seek(m, t, m.sp, dt);
    },
    boss(m, t, dt, d) {
      const P = m.p2 ? 1 : 0;
      if (!P && m.hp < m.max * .5) { m.p2 = 1; m.mvk = null; m.jump = 0; m.rest = 1.5; m.stun = 1.3; m.inv = 1.4; m.mi = 0; m.sc = m.sc0 * 1.12; A.ev('bn', d.n, d.say2 || '¡Ahora va en serio!'); A.ev('s', 'cphase'); A.ev('k', .6); A.ev('r', r2(m.x), r2(m.z), 4, d.col, .7); return; }
      if (m.mvk) { if (MV[m.mvk](m, t, dt, d) === true) { m.mvk = null; m.jump = 0; m.rest = d.rest[P] * rnd(.85, 1.15); } return; }
      const dx = t.x - m.x, dz = t.z - m.z, l = hyp(dx, dz);
      if (d.far) { if (l < 4) { if (!go(m, -dx, -dz, m.sp, dt)) go(m, -dz * m.side, dx * m.side, m.sp, dt); } else if (l > 7.5) seek(m, t, m.sp, dt); else if (!go(m, -dz * m.side, dx * m.side, m.sp * .6, dt)) m.side = -m.side; m.ta = Math.atan2(dx, dz); }
      else seek(m, t, m.sp * (P ? 1.15 : 1), dt);
      bite(m, t);
      if ((m.rest -= dt) <= 0) { const L = d.moves[P]; m.mvk = L[m.mi++ % L.length]; m.ms = 0; m.mt = 0; m.mn = 0; }
    }
  };
  // What the ones with a name can do. Each move runs in steps (ms) and says true when it is over.
  const MV = {
    slam(m, t, dt, d, n) {   // marks where it will land, jumps and comes down
      if (m.ms === 0) { const p = fitIn(m.r, t.x, t.z); m.tx = p[0]; m.tz = p[1]; m.sx = m.x; m.sz = m.z; m.ms = 1; m.mt = 0; m.ta = Math.atan2(m.tx - m.x, m.tz - m.z); A.ev('wc', r2(m.tx), r2(m.tz), 1.9, .85); A.ev('s', 'cwarn'); return; }
      if (m.ms === 1) { m.mt += dt; const k = Math.min(1, m.mt / .85), e = k < .25 ? 0 : (k - .25) / .75; m.x = m.sx + (m.tx - m.sx) * e; m.z = m.sz + (m.tz - m.sz) * e; m.jump = Math.sin(e * Math.PI) * 1.8; if (k >= 1) { m.jump = 0; blastHeroes(m.x, m.z, 1.9, m.dmg * 1.3, m, d.col); A.ev('s', 'slam'); A.ev('k', .5); m.ms = 2; m.mt = .45; m.mn++; } return; }
      if ((m.mt -= dt) <= 0) { if (m.mn < (n || 1)) { m.ms = 0; return; } return true; }
    },
    slam3: (m, t, dt, d) => MV.slam(m, t, dt, d, 3),
    charge(m, t, dt, d) {   // a line across the room: if it hits the wall, it is left dizzy
      if (m.ms === 0) { m.ca = Math.atan2(t.x - m.x, t.z - m.z); m.ta = m.ca; const L = reach(m.x, m.z, m.ca, 20); A.ev('wl', r2(m.x), r2(m.z), r2(m.x + Math.sin(m.ca) * L), r2(m.z + Math.cos(m.ca) * L), m.r * 2 + .3, .8); A.ev('s', 'cwarn'); m.ms = 1; m.mt = .8; return; }
      if (m.ms === 1) { m.ta = m.ca; if ((m.mt -= dt) <= 0) { m.ms = 2; m.mt = 1.7; m.hitH = {}; A.ev('s', 'charge'); } return; }
      const v = 13 * dt, ok = A.move(m, Math.sin(m.ca) * v, Math.cos(m.ca) * v); m.go = 13; m.ta = m.ca;
      for (const h of A.heroes) if (h.alive && !m.hitH[h.id] && hyp(h.x - m.x, h.z - m.z) < m.r + h.r + .3) { m.hitH[h.id] = 1; hurtHero(h, m.dmg * 1.5, m); }
      for (const th of A.things.slice()) if (th.alive && th.team < 0 && !th.nohit && hyp(th.x - m.x, th.z - m.z) < m.r + th.r + .2) A.hurt(th, 99, { boom: 1 });
      if (!ok || (m.mt -= dt) <= 0) { if (!ok) { m.stun = 1.5; A.ev('k', .45); A.ev('s', 'slam'); A.ev('b', r2(m.x), .6, r2(m.z), '#cfd3df', 12, 3, .1); FLT('¡Se estrelló!', m.x, 2.2, m.z, 'calS'); } return true; }
    },
    fan(m, t, dt, d) {   // a spread of shots, twice (three times when angry)
      const a = Math.atan2(t.x - m.x, t.z - m.z); m.ta = a;
      if (m.ms === 0) { m.ms = 1; m.mt = .55; A.ev('f', r2(m.x), 1.2, r2(m.z), 1, d.bolt, .45); return; }
      if ((m.mt -= dt) > 0) return;
      for (let i = 0; i < 5; i++) bolt(m, a + (i - 2) * .25 + (m.mn & 1 ? .125 : 0), 7, m.dmg * .8, d.bolt); A.ev('s', m.base === 'D' ? 'cbone' : 'zap');
      if (++m.mn < (m.p2 ? 3 : 2)) { m.mt = .5; return; } return true;
    },
    call(m, t, dt, d) {
      if (m.ms === 0) { m.ms = 1; m.mt = .8; A.ev('s', 'roar'); A.ev('k', .3); const n = Math.min(m.p2 ? 3 : 2, 5 - kidsOf(m)); for (let i = 0; i < n; i++) { const p = spot(3.5); spawnAt(d.kid, p[0], p[1], .8, { par: m.id, nc: 1 }); } return; }
      return (m.mt -= dt) <= 0;
    },
    lob(m, t, dt, d) {   // one after another, where each hero stands
      m.ta = Math.atan2(t.x - m.x, t.z - m.z);
      if (m.ms === 0) { m.ms = 1; m.mt = .45; return; }
      if ((m.mt -= dt) > 0) return;
      const hs = alive(), h = hs[m.mn % hs.length] || t, off = m.mn < hs.length ? 0 : 1.4; lob(m, h.x + rnd(-off, off), h.z + rnd(-off, off), 1.4, m.dmg, 1, d.pud); A.ev('s', 'throw');
      if (++m.mn < (m.p2 ? 5 : 3)) { m.mt = .32; return; } return true;
    },
    rain(m, t, dt, d) {   // circles all over: one under each hero, the rest around
      if (m.ms === 0) {
        m.ms = 1; const hs = alive(); let i = 0;
        const fall = (x, z) => { x = clamp(x, X0 + .5, X1 + .5); z = clamp(z, Z0 + .5, Z1 + .5); const T = .95 + i++ * .16; A.ev('wc', r2(x), r2(z), 1.2, T); after(T, () => blastHeroes(x, z, 1.2, m.dmg, m, '#efe6cf')); };
        for (const h of hs) fall(h.x, h.z); for (let j = 0; j < (m.p2 ? 8 : 5); j++) { const h = pick(hs) || t; fall(h.x + rnd(-3.4, 3.4), h.z + rnd(-3.4, 3.4)); }
        m.mt = .95 + i * .16; A.ev('s', 'cwarn'); return;
      }
      return (m.mt -= dt) <= 0;
    },
    blink(m, t, dt, d) {   // gone in a puff, back somewhere else, and it leaves company behind
      if (m.ms === 0) { m.ms = 1; m.mt = .4; const ox = m.x, oz = m.z, p = spot(5, m.r); A.ev('b', r2(ox), 1, r2(oz), d.col, 18, 3, .12); A.ev('s', 'summon'); m.x = p[0]; m.z = p[1]; A.ev('b', r2(m.x), 1, r2(m.z), d.col, 18, 3, .12); if (kidsOf(m) < 4) for (let i = 0; i < 2; i++) { const q = fitIn(.3, ox + rnd(-.8, .8), oz + rnd(-.8, .8)); spawnAt(d.kid, q[0], q[1], .7, { par: m.id, nc: 1 }); } return; }
      return (m.mt -= dt) <= 0;
    },
    ring(m, t, dt, d) {   // shots all around, with gaps to slip through
      if (m.ms === 0) { m.ms = 1; m.mt = .7; A.ev('f', r2(m.x), 1.2, r2(m.z), 1.6, d.bolt, .6); A.ev('s', 'cwarn'); return; }
      if ((m.mt -= dt) > 0) return;
      const off = rnd(0, PI2); for (let i = 0; i < 16; i++) if (i % 4 !== 3) bolt(m, off + i / 16 * PI2, 5, m.dmg * .8, d.bolt); A.ev('s', 'cbone');
      if (++m.mn < 2) { m.mt = .85; return; } return true;
    },
    mirage(m, t, dt) {
      if (m.ms === 0) { m.ms = 1; m.mt = .6; A.ev('s', 'summon'); let n = 2 - A.mobs.reduce((k, x) => k + (x.alive && x.base === 'dc' ? 1 : 0), 0); while (n-- > 0) { const p = spot(4, .6); spawnAt('dc', p[0], p[1], .7, { par: m.id, nc: 1 }); } return; }
      return (m.mt -= dt) <= 0;
    },
    wave(m, t, dt, d) {   // the hammer comes down and a ring runs across the floor: roll through it
      if (m.ms === 0) { m.ms = 1; m.mt = .9; A.ev('wc', r2(m.x), r2(m.z), 1.5, .9, '#ff8a2a'); A.ev('s', 'cwarn'); return; }
      if (m.ms === 1) { m.jump = Math.sin((1 - Math.max(0, m.mt) / .9) * Math.PI) * .9; if ((m.mt -= dt) > 0) return; m.jump = 0; shock(m.x, m.z, m.dmg, m); if (++m.mn < (m.p2 ? 2 : 1)) { m.ms = 0; return; } m.ms = 2; m.mt = .6; return; }
      return (m.mt -= dt) <= 0;
    },
    lines(m, t, dt) {   // bands of fire from wall to wall: first across, then down
      if (m.ms === 0) {
        m.ms = 1; m.mt = 1.05; m.ln = []; const hz = m.mn % 2 === 0, hs = alive(), lo = hz ? Z0 : X0, hi = hz ? Z1 : X1, n = hz ? 3 : 5, used = [];
        for (let i = 0; i < n; i++) { let c = i < hs.length ? Math.floor(hz ? hs[i].z : hs[i].x) : lo + ((Math.random() * (hi - lo + 1)) | 0); for (let k = 0; k < 8 && used.some(u => Math.abs(u - c) < 2); k++) c = lo + ((Math.random() * (hi - lo + 1)) | 0); used.push(c); m.ln.push([hz ? 1 : 0, c + .5]); if (hz) A.ev('wl', X0, c + .5, X1 + 1, c + .5, 1, 1.05, '#ff7a1a'); else A.ev('wl', c + .5, Z0, c + .5, Z1 + 1, 1, 1.05, '#ff7a1a'); }
        A.ev('s', 'cwarn'); return;
      }
      if (m.ms === 1) { if ((m.mt -= dt) > 0) return; for (const [hz, c] of m.ln) { for (const h of A.heroes) if (h.alive && Math.abs((hz ? h.z : h.x) - c) < .5 + h.r * .5) hurtHero(h, m.dmg, m); A.ev('ln', hz, c); } A.ev('s', 'cflame'); A.ev('k', .3); if (++m.mn < 2) { m.ms = 0; return; } m.ms = 2; m.mt = .4; return; }
      return (m.mt -= dt) <= 0;
    }
  };
  MV.keys = MV.fan;
  function dot(m, v, id, col) { const h = A.get(id); hitMob(m, v, h && h.kind === 'hero' ? h : null, false, { own: id, boom: 1 }); if (m.alive) A.ev('b', r2(m.x), .9, r2(m.z), col, 2, 1.2, .06); }
  function stepMob(m, dt) {
    const d = m.d; m.go = 0;
    // fire and poison keep at it whatever it does
    if (m.burn > 0) { m.burn -= dt; if ((m.bnT = (m.bnT || 0) - dt) <= 0) { m.bnT = .5; dot(m, m.burnD * .5, m.burnO, '#ff8a2a'); } }
    if (m.alive && m.pois > 0) { if ((m.poT = (m.poT || 0) - dt) <= 0) { m.poT = .5; dot(m, m.pois * 1.5, m.poisO, '#7dff6a'); } if ((m.poisT -= dt) <= 0) m.pois = 0; }
    if (!m.alive) return;
    if (m.fd > 0 && (m.fT -= dt) <= 0) flush(m);
    if (m.frz > 0) m.frz -= dt;
    if (m.stun > 0) return;
    if (m.cd > 0) m.cd -= dt;
    const t = tgtOf(m); if (t) AI[m.aiK || d.ai](m, t, dt, d);
    if (m.fly || d.big) { m.x = clamp(m.x, X0 + m.r, X1 + 1 - m.r); m.z = clamp(m.z, Z0 + m.r, Z1 + 1 - m.r); }
  }
  // One of them is down: coins, maybe a heart, and whatever the killer's relics add
  function mobDown(m, src) {
    const d = m.d, h0 = src && src.own ? A.get(src.own) : null, h = h0 && h0.kind === 'hero' ? h0 : null;
    S.kills++; A.ev('b', r2(m.x), .6, r2(m.z), d.col, m.big ? 26 : 9, m.big ? 4 : 2.6, m.big ? .14 : .1); A.ev('s', d.boss ? 'bossdie' : 'die');
    if (h) { h.st.k++; const v = rk(h, 'vamp'); if (v) heal(h, 2 * v); const b = rk(h, 'boom'); if (b && !(src && src.boom) && Math.random() < .25 * b) { const x = m.x, z = m.z; after(.1, () => boom(x, z, 1.7, 26 + S.fl * 8, 0, h)); } }
    if (!m.nc) {
      const g = A.heroes.reduce((a, x) => a + rk(x, 'greed'), 0), lucky = A.heroes.some(x => rk(x, 'lucky')), need = A.heroes.some(x => x.alive && x.hp < x.max * .4);
      coins(m.x, m.z, d.c * (1 + .3 * g) * (m.el ? 2.5 : 1));
      if (m.el || (!d.big && Math.random() < .055 * S.df.heart * (lucky ? 1.6 : 1) * (need ? 1.8 : 1))) drop(1, m.x, m.z);
    }
    if (d.split) for (let i = 0; i < d.split[1]; i++) { const p = fitIn(.3, m.x + rnd(-.7, .7), m.z + rnd(-.7, .7)); spawnMob(d.split[0], p[0], p[1], { nc: 1 }); }
    if (d.pud) puddle(m.x, m.z, d.big ? 1.6 : 1.05, 5);
    if (d.ai === 'boss') bigDown(m);
  }

  /* ---------- the way through: rooms, doors and what each kind of room asks for ---------- */
  function mkRoom(type, sub) {
    const r = { type, sub: sub || 0, tpl: 0, flip: 0, seed: (Math.random() * 1e6) | 0 };
    if (type === 'fight') { let k = 0; do r.tpl = (Math.random() * TPL.length) | 0; while (S.used.includes(r.tpl) && ++k < 30); S.used.push(r.tpl); if (S.used.length > 8) S.used.shift(); r.flip = (Math.random() * 4) | 0; }
    else if (type === 'trial' && sub === undefined) { let k = 0; do r.sub = (Math.random() * TRIALS.length) | 0; while (r.sub === S.lastTr && ++k < 30); S.lastTr = r.sub; }
    return r;
  }
  // What the doors of a cleared room offer. Calm rooms (treasure, shop, fountain) never come twice in a row, and before the boss there is always somewhere to catch one's breath.
  function pickTypes() {
    const n = S.step + 1, cur = S.room.type, cnt = t => S.path.reduce((a, x) => a + (TY[x] === t ? 1 : 0), 0), calm = cur === 'treasure' || cur === 'shop' || cur === 'fountain' || cur === 'vault' || cur === 'start';
    if (S.fl === 0 && S.step === 0) return ['fight'];
    const rest = cnt('shop') + cnt('fountain');
    const W = { fight: 5, trial: cnt('trial') < 2 && cur !== 'trial' ? 2.6 : 0, elite: !cnt('elite') && n >= (S.fl ? 2 : 3) ? 1.8 : 0, treasure: !cnt('treasure') && n >= 2 ? 1.8 : 0, shop: !rest ? 1.5 : 0, fountain: !rest ? 1.2 : 0 };   // one stop to rest in the middle of a floor, and another before its boss: the rest is earned
    const out = [], last = n === NSTEP - 2;
    if (last) { out.push(cnt('shop') && !cnt('fountain') ? (Math.random() < .7 ? 'fountain' : 'shop') : cnt('fountain') && !cnt('shop') ? 'shop' : Math.random() < .55 ? 'shop' : 'fountain'); W.shop = W.fountain = W.treasure = 0; }   // before the boss, a place to get ready: the one they have not seen on this floor, most times
    else if (calm) W.treasure = W.shop = W.fountain = 0;
    const want = last ? 2 : Math.random() < .28 ? 3 : 2;
    while (out.length < want) { const L = Object.keys(W).filter(k => W[k] > 0 && !out.includes(k)); if (!L.length) break; let t = 0; for (const k of L) t += W[k]; let x = Math.random() * t; out.push(L.find(k => (x -= W[k]) <= 0) || L[0]); }
    if (out.length < 2) out.push('fight');
    out.sort(() => Math.random() - .5);
    if (out.length === 2 && !S.vault && n >= 2 && n <= NSTEP - 3 && Math.random() < .26) { S.vault = 1; out.splice(1, 0, 'vault'); }
    return out;
  }
  function offer() {
    // the shop's counter stands in front of the middle doorway: there the doors are the two at the sides
    const out = [null, null, null], shop = S.room.type === 'shop', put = L => { if (shop && L.length > 2) L.length = 2; const at = L.length === 1 ? [shop ? 2 : 1] : L.length === 2 ? [0, 2] : [0, 1, 2]; L.forEach((d, i) => { out[at[i]] = d; }); };
    if (S.room.type === 'boss') { if (S.fl < 2) put([{ t: 'stairs', r: mkRoom('fight'), open: 1, lock: 0 }]); }
    else if (S.step + 1 === NSTEP - 1) put([{ t: 'boss', r: mkRoom('boss'), open: 1, lock: 0 }]);
    else put(pickTypes().map(t => ({ t, r: mkRoom(t), open: 1, lock: t === 'vault' ? 1 : 0 })));
    S.doors = out; S.dsel = -1; S.dcd = 0; syncDoors(); A.ev('s', 'cdoor');
  }
  // Leave what the last room had lying around
  function wipe() {
    for (const m of A.mobs) m.alive = false; for (const th of A.things) kill(th);
    for (const s of A.shots) A.group().remove(s.m); A.shots.length = 0;
    S.pk = []; S.pud = []; S.wv = []; forget(); S.pend = 0; for (const w of V.warn) { w.on = false; w.g.visible = false; }
  }
  function enter(r) {
    wipe();
    S.room = r; S.ser++; S.rt = 0; S.ph = IN; S.it = S.ser === 1 ? .1 : .9; S.doors = [null, null, null]; S.dsel = -1; S.dcd = 0; S.wave = 0; S.waves = 0; S.tr = null; S.shop = null; S.fo = null; S.chest = null; S.wT = 0; S.big = null;
    S.path.push(TY.indexOf(r.type));
    buildRoom(); syncDoors();
    const hs = A.heroes; hs.forEach((h, i) => { const p = hs.length > 1 ? HOME[i] : [12, 10.5]; A.place(h, p[0], p[1]); h.gl = rk(h, 'glass'); h.chT = 0; h.rev = 0; if (!h.alive && hs.length > 1 && !S.done) revive(h, .35); });
    const t = r.type;
    if (t === 'start' || t === 'treasure') S.chest = mkThing('ch', 11, 6, -1, 1);
    else if (t === 'vault') S.chest = mkThing('ch', 11, 6, -1, 5);
    else if (t === 'shop') stock();
    else if (t === 'fountain') S.fo = [0, 0];
    A.dirty = true;
  }
  // The room wakes up a moment after the heroes walk in
  function begin() {
    const r = S.room, t = r.type;
    if (t === 'fight') { S.ph = FIGHT; S.waves = S.fl === 0 ? (S.step < 3 ? 2 : 3) : S.step >= 4 ? 4 : 3; S.cast = cast(); A.ev('s', 'cshut'); nextWave(); }
    else if (t === 'elite' || t === 'boss') { const k = (t === 'boss' ? BOSS : ELITE)[S.fl], d = MOB[k]; S.ph = FIGHT; A.ev('s', t === 'boss' ? 'cboss' : 'roar'); A.ev('bn', d.n, d.say || ''); A.ev('k', .4); const p = fitIn(d.r, 12, 4.6); spawnAt(k, p[0], p[1], 1.3); }
    else if (t === 'trial') { S.ph = FIGHT; trialStart(); }
    else { S.ph = OPEN; offer(); }
  }
  // Which of the floor's lot show up in this room: two or three kinds, so each room has its own flavour
  function cast() {
    const lvl = S.step + (S.fl ? 1 : 0), L = ROSTER[S.fl].filter(k => (MOB[k].from || 1) <= lvl), cheap = L.filter(k => MOB[k].cost < 2), out = [pick(cheap)];
    for (let k = 0; k < 20 && out.length < Math.min(3, L.length); k++) { const x = pick(L); if (!out.includes(x)) out.push(x); }
    return out;
  }
  function nextWave() {
    S.wave++; S.wT = 0;
    const two = coop(), B = (5.6 + S.step * 1.8 + S.fl * 4.4) * S.df.n * (two ? 1.45 : 1) * (.85 + .15 * S.wave), cap = two ? 11 : 8, L = [], cnt = {};
    const lim = { summon: 1, shield: 2, bomb: 2, shoot: 3, charge: 3, boom: 3 };
    let left = B, tries = 0;
    while (left > .9 && L.length < cap && tries++ < 60) { const k = pick(S.cast), d = MOB[k]; if (d.cost > left + .6) continue; const n = cnt[d.ai] || 0; if (lim[d.ai] && n >= lim[d.ai]) continue; cnt[d.ai] = n + 1; L.push(k); left -= d.cost; }
    if (!L.length) L.push(S.cast[0]);
    if (S.wave === S.waves && S.step >= 3 && left > -1 && Math.random() < .3 + S.fl * .15) L[0] += '+';   // now and then one of them comes with a golden ring: tougher, and it always drops something
    if (S.wave > 1) A.ev('to', S.wave === S.waves ? 'Última oleada' : 'Oleada ' + S.wave + ' de ' + S.waves, '');
    L.forEach((k, i) => { const p = spot(4.5, MOB[k.replace('+', '')].r); spawnAt(k, p[0], p[1], .8 + i * .12); });
  }
  function fightStep(dt) {
    S.wT += dt; const n = A.mobs.reduce((a, m) => a + (m.alive ? 1 : 0), 0), t = S.room.type;
    if (S.big) { if (n === 0 && (S.big.t -= dt) <= 0) { const b = S.big; S.big = null; bigDone(b); } return; }   // the one with a name is down: what it leaves when the last of its lot is gone
    if (S.pend > 0) return;
    if (t !== 'fight') { if (n === 0) S.big = { t: .5, boss: t === 'boss', x: 12, z: 6 }; return; }
    if (S.wave < S.waves) { if (n === 0 || (n <= 1 && S.wT > 6) || S.wT > 28) nextWave(); }
    else if (n === 0) cleared();
  }
  // The room is won: doors open, coins fly home, and who was down gets back up
  function cleared() {
    const t = S.room.type; S.ph = OPEN; S.rooms++; A.ev('s', 'clear');
    for (const h of A.heroes) { if (!h.alive && h.down && A.heroes.length > 1) revive(h, .35); if (rk(h, 'bank') && S.coins > 0) { const v = Math.min(12, Math.ceil(S.coins * .1)); S.coins += v; S.earned += v; h.st.c += v; FLT('+' + v + ' de interés', h.x, 2, h.z, 'gold'); } }
    if (!S.won && alive().length) S.endT = 0;                              // both had fallen, and clearing the room put them back on their feet
    if (t === 'fight') { A.ev('to', 'Sala despejada', 'good'); if (A.heroes.some(h => h.alive && h.hp < h.max * .35) && Math.random() < .6 * S.df.heart) drop(1, 12, 6.5, 1, 1); }
    offer();
  }
  // A boss or an elite is down: the rest run away, and a golden chest is left behind
  function bigDown(m) {
    const d = m.d, t = S.room.type, boss = !!d.boss; if (S.big || (t !== 'boss' && t !== 'elite') || (t === 'boss') !== boss) return;
    if (!d.split) for (const x of A.mobs) if (x !== m && x.alive) { x.alive = false; A.ev('b', r2(x.x), .6, r2(x.z), '#c98bff', 6, 2, .1); }
    for (const s of A.shots) if (s.team === 2) { s.life = 0; s.dud = 1; }
    forget(); S.pend = 0; S.pud = []; S.wv = []; for (const w of V.warn) w.T = Math.min(w.T, w.t);
    A.ev('wx'); A.ev('k', .8); A.ev('f', r2(m.x), 1, r2(m.z), 4, '#fff2b0', .5);
    if (boss) { S.bosses++; A.ev('bn', '¡' + d.n + ' cayó!', S.fl < 2 ? 'Se abre la escalera' : '¡Lo lograron!'); if (S.fl === 2) A.ev('s', 'cwin'); } else { A.ev('to', d.n + ' cayó', 'good'); drop(2, m.x, m.z); }
    for (let i = 0; i < (boss ? 3 : 2); i++) drop(1, m.x, m.z);
    S.big = { t: boss ? 1.2 : .9, boss, x: m.x, z: m.z }; S.endT = 0;
  }
  function bigDone(b) {
    if (b.boss && S.fl === 2) { S.won = 1; S.endT = 2.6; A.ev('vi'); for (const h of A.heroes) if (!h.alive && h.down) revive(h, .5); S.ph = OPEN; S.rooms++; return; }
    const p = fitIn(.9, 12, 6.5); S.chest = mkThing('ch', Math.floor(p[0] - .5), Math.floor(p[1]), -1, 5); A.ev('s', 'cchest'); A.ev('b', r2(S.chest.x), .6, r2(S.chest.z), '#ffe07a', 14, 3, .1); cleared();
  }

  /* ----- chests, the shop and the fountain ----- */
  function chestStep() {
    const c = S.chest; if (!c || !c.alive || c.lv === 2 || c.lv === 4 || S.ph !== OPEN) return;
    if (!A.heroes.some(h => h.alive && hyp(h.x - c.x, h.z - c.z) < 1.45)) return;
    const gold = c.lv >= 3, min = S.room.type === 'vault' ? 2 : gold ? 1 : 0; c.lv = gold ? 4 : 2; A.setModel(c, PROP.chest(c.lv)); c.hit = .3; A.dirty = true;
    A.ev('s', 'cchest'); A.ev('b', r2(c.x), .8, r2(c.z), '#ffe07a', 16, 3.2, .1);
    for (const h of A.heroes) { h.pkL = offer3(h, min); h.pkG = gold ? 1 : 0; h.pkT = 45; h.pkN = (h.pkN + 1) % 100; }
    if (gold) coins(c.x, c.z + .8, 12 + S.fl * 6);
  }
  const SHN = { pot: 'Poción', key: 'Llave', hp: 'Corazón extra' };
  function stock() {
    const pm = 1 + S.fl * .2, hs = A.heroes, ok = k => (RK[k][3] < 3 || coop()) && hs.some(h => rk(h, k) < RK[k][2]), pool = RKK.filter(ok), rel = [];
    while (rel.length < 2 && pool.length) { const k = pool.splice((Math.random() * pool.length) | 0, 1)[0]; rel.push(k); }
    S.shop = [{ k: 'pot', p: Math.round(16 * pm) }].concat(rel.map(k => ({ k: 'rel', r: RKK.indexOf(k), p: Math.round([26, 42, 64, 46][RK[k][3]] * pm) })), [Math.random() < .5 ? { k: 'key', p: Math.round(20 * pm) } : { k: 'hp', p: Math.round(30 * pm) }]);
    S.shop.forEach(it => { it.sold = 0; });
  }
  const price = (it, h) => Math.max(1, Math.round(it.p * (rk(h, 'lucky') ? .8 : 1)));
  function buy(h, i) {
    const it = S.shop && S.shop[i]; if (!it || it.sold || !h.alive) return; const x = PED[i] + .5, p = price(it, h), no = t => { A.ev('say', h.id, t); };
    if (hyp(h.x - x, h.z - 6.5) > 2) return;
    if (S.coins < p) return no('Te faltan ' + (p - S.coins) + ' monedas');
    if (it.k === 'pot') { if (h.hp >= h.max) return no('Ya tienes la vida completa'); heal(h, h.max * .45); }
    else if (it.k === 'rel') { const k = RKK[it.r]; if (rk(h, k) >= RK[k][2]) return no('Esa ya la tienes al máximo'); if (RK[k][3] === 3 && !coop()) return; giveRelic(h, k); }
    else if (it.k === 'key') S.keys++;
    else { h.max += 20; heal(h, 20, false); }
    S.coins -= p; it.sold = 1; h.st.sp += p; A.ev('s', 'cbuy'); A.ev('b', r2(x), 1, 6.5, '#ffe07a', 10, 2.6, .09); FLT('-' + p, x, 1.6, 6.5, 'gold');
  }
  const WISH = ['La fuente te concede una reliquia', 'El agua brilla: te cura por completo', 'Salen monedas del fondo', 'Salió una rana. Te mira con decepción.'];
  function fountain(h, k) {
    const i = A.heroes.indexOf(h); if (!S.fo || S.fo[i] || !h.alive || hyp(h.x - 12, h.z - 6) > 2.7) return;
    S.fo[i] = 1; A.ev('s', 'heal'); A.ev('b', 12, 1.2, 6, '#7fd8ff', 14, 3, .1);
    if (!k) { heal(h, h.max * .45); return; }
    const x = Math.random(), w = x < .5 ? 0 : x < .68 ? 1 : x < .88 ? 2 : 3;
    if (w === 0) { const L = RKK.filter(q => rk(h, q) < RK[q][2] && RK[q][3] < 2); if (L.length) giveRelic(h, pick(L)); }
    else if (w === 1) heal(h, h.max);
    else if (w === 2) coins(12, 7.4, 22 + S.fl * 8);
    A.ev('say', h.id, WISH[w], w === 3 ? '' : 'good');
  }

  /* ----- the four challenges ----- */
  const TILEC = 2.2, PLX = [9, 14], SEALX = [4, 20];
  const tileOn = (seed, idx, i, j) => { const p = (seed + idx * 5) % 12; return p === 0 ? ((i >> 1) + (j >> 1)) & 1 : p === 1 ? !(((i >> 1) + (j >> 1)) & 1) : p === 2 ? i % 4 < 2 : p === 3 ? i % 4 >= 2 : p === 4 ? j % 4 < 2 : p === 5 ? j % 4 >= 2 : p === 6 ? i < 3 || i > 18 || j < 2 || j > 7 : p === 7 ? i > 3 && i < 18 && j > 2 && j < 7 : p === 8 ? (i + j) % 6 < 3 : p === 9 ? (i - j + 60) % 6 < 3 : p === 10 ? (((i / 3) | 0) + ((j / 3) | 0)) & 1 : G.mapKit.hash((i >> 1) + idx * 7, (j >> 1) + seed % 97) < .5; };
  // Where the red tiles are in their cycle: which pattern, and whether it is still a warning (1) or already burning (2)
  const tileAt = (tr, rt) => { const t = rt - tr.t0; if (t < 0 || tr.done) return null; const k = t % TILEC; return { idx: Math.floor(t / TILEC), st: k < 1.3 ? 1 : k < 1.8 ? 2 : 0, k }; };
  function trialStart() {
    const sub = TRIALS[S.room.sub], two = coop(), tr = S.tr = { sub: S.room.sub, T: 0, t0: 0, got: 0, need: 0, done: 0, seal: [0, 0], prog: [0, 0], gate: [0, 0], press: [0, 0], hits: 0, sT: 0, push: 0 };
    A.ev('bn', TRN[tr.sub], sub === 'plates' ? 'Activen los dos sellos' : sub === 'gems' ? 'Junten todas las gemas' : sub === 'altar' ? 'Que no lo rompan' : 'No pisen las losas rojas'); A.ev('s', 'cseal');
    if (sub === 'plates') { tr.T = two ? 40 : 50; tr.st = mkThing('st', 11, 4, -1, 1); }
    else if (sub === 'gems') { tr.T = 30; tr.need = two ? 12 : 8; const L = []; for (let z = 3; z <= 9; z++) for (let x = 2; x <= 21; x++) L.push([x, z]); for (let i = 0; i < tr.need; i++) { const c = L.splice((Math.random() * L.length) | 0, 1)[0]; drop(3, c[0] + .5, c[1] + .5, 1, 1); } }
    else if (sub === 'altar') { tr.T = 36; tr.al = mkThing('al', 11, 6, 0, 1); tr.al.hp = tr.al.max = Math.round(260 * (two ? 1.3 : 1)); A.flow([[10.5, 6.5], [13.5, 6.5], [11.5, 5.5], [12.5, 5.5], [11.5, 7.5], [12.5, 7.5]], dist2, true); }
    else { tr.T = 30; tr.t0 = r2(S.rt + 1.6); }
  }
  function trialEnd(ok, msg) {
    const tr = S.tr; if (tr.done) return; tr.done = 1; tr.ok = ok ? 1 : 0; if (TRIALS[tr.sub] === 'plates') { tr.gate = [1, 1]; gates(); }
    for (const m of A.mobs) if (m.alive) { m.alive = false; A.ev('b', r2(m.x), .6, r2(m.z), '#c98bff', 6, 2, .1); } forget(); S.pend = 0;
    S.pk = S.pk.filter(p => p.k !== 3);
    if (ok) { A.ev('bn', '¡Reto superado!', msg || ''); A.ev('s', 'crelic'); const z = TRIALS[tr.sub] === 'altar' ? 8 : 7; S.chest = mkThing('ch', 11, z, -1, 1); A.ev('b', 12, .6, z + .5, '#ffe07a', 14, 3, .1); }
    else { A.ev('to', msg || 'Se acabó el tiempo', 'bad'); A.ev('s', 'error'); coins(12, 7.5, 8 + S.fl * 4); }
    cleared();
  }
  function trialStep(dt) {
    const tr = S.tr, sub = TRIALS[tr.sub], hs = alive(), two = coop(); if (tr.done) return;
    tr.T -= dt;
    if (sub === 'plates') {
      const st = tr.st;
      for (let s = 0; s < 2; s++) {
        const px = PLX[s] + .5, gx = s ? 16.5 : 7.5;
        tr.press[s] = st.cx === PLX[s] || hs.some(h => hyp(h.x - px, h.z - 4.5) < .62) ? 1 : 0;
        const open = tr.press[s] || tr.seal[s] || hs.some(h => Math.abs(h.x - gx) < .78 && h.z > 5.6 && h.z < 8.4) ? 1 : 0;
        if (open !== tr.gate[s]) { tr.gate[s] = open; A.ev('s', open ? 'cplate' : 'cshut'); gates(); }
        if (!tr.seal[s]) { const on = hs.some(h => hyp(h.x - SEALX[s], h.z - 7) < 1); tr.prog[s] = clamp(tr.prog[s] + (on ? dt / 1.2 : -dt), 0, 1); if (tr.prog[s] >= 1) { tr.seal[s] = 1; A.ev('s', 'cseal'); A.ev('r', SEALX[s], 7, 2, '#c98bff', .6); A.ev('to', tr.seal[1 - s] ? '¡Los dos sellos!' : 'Un sello listo. Falta el otro', 'good'); } }
      }
      // the statue runs on its rail when a hero leans on it
      let dir = 0; for (const h of hs) { if (Math.abs(h.z - 4.5) > .5 || h.go < .5) continue; const dx = st.x - h.x; if (Math.abs(dx) < 1 && Math.sin(h.fa) * Math.sign(dx) > .5) dir = Math.sign(dx); }
      if (dir) { tr.push += dt; const nx = st.cx + dir; if (tr.push > .2 && nx >= PLX[0] && nx <= PLX[1] && !hs.some(h => Math.abs(h.x - nx - .5) < .78 && Math.abs(h.z - 4.5) < .78)) { tr.push = 0; moveThing(st, nx, 4); A.ev('s', 'move'); } } else tr.push = 0;
      if (tr.seal[0] && tr.seal[1]) trialEnd(true, 'Bien pensado');
      else if (tr.T <= 0) { tr.gate = [1, 1]; gates(); trialEnd(false, 'Se acabó el tiempo: los sellos se apagan'); }
    } else if (sub === 'gems') {
      if (tr.got >= tr.need) trialEnd(true, 'Ni una gema quedó');
      else if (tr.T <= 0) trialEnd(false, 'Faltaron ' + (tr.need - tr.got) + ' gemas');
    } else if (sub === 'altar') {
      if (!tr.al.alive) return trialEnd(false, 'El altar cayó');
      if ((tr.sT -= dt) <= 0 && tr.T > 1.5) { tr.sT = (two ? 1.15 : 1.6) / S.df.n; const L = ROSTER[S.fl], k = L[Math.random() < .6 ? 0 : 1], side = Math.random() < .5, x = side ? (Math.random() < .5 ? 2.5 : 21.5) : rnd(3, 21), z = side ? rnd(3, 10) : (Math.random() < .5 ? 2.6 : 10.6); if (A.mobs.length < 14) spawnAt(k, x, z, .6, Object.assign({ nc: Math.random() < .6 ? 1 : 0 }, Math.random() < .7 ? { alt: 1, aiK: 'chase' } : null)); }
      if (tr.T <= 0) { const k = tr.al.hp / tr.al.max; trialEnd(k > .45, k > .45 ? 'El altar sigue en pie' : 'El altar quedó muy dañado'); }
    } else {
      const a = tileAt(tr, S.rt);
      if (a && a.st === 2) for (const h of hs) { const i = Math.floor(h.x) - X0, j = Math.floor(h.z) - Z0; if (h.inv <= 0 && tileOn(S.room.seed, a.idx, i, j) && hurtHero(h, (9 + S.fl * 3) * S.df.dmg, 'losas')) tr.hits++; }
      if (tr.T <= 0) { const lim = two ? 3 : 2; trialEnd(tr.hits <= lim, tr.hits <= lim ? (tr.hits ? 'Casi sin quemarse' : 'Ni una quemadura') : 'Demasiadas quemaduras: ' + tr.hits); }
    }
  }
  // The gates of the side chambers, on the floor and to the eye
  function gates() { if (!R || !S.tr) return; for (const g of R.gates) { const o = S.tr.gate[g.side]; Wd.block[g.i] = o ? 0 : 7; g.want = o ? 1 : 0; } }

  /* ----- going through a door ----- */
  const onDoor = h => { for (let s = 0; s < 3; s++) { const d = S.doors[s]; if (d && d.open && h.x > SLOT[s] - .05 && h.x < SLOT[s] + 2.05 && h.z < (d.lock ? 2.75 : 1.95)) return s; } return -1; };
  function doorStep(dt) {
    let sel = -1, n = 0, split = false; const hs = alive();
    for (const h of hs) { const s = onDoor(h); if (s < 0) continue; if (sel >= 0 && sel !== s) split = true; sel = s; n++; }
    if (S.won || sel < 0 || split) { S.dsel = split ? -2 : -1; S.dcd = 0; return; }
    if (A.heroes.some(h => h.pkL)) { S.dsel = -4; S.dcd = 0; return; }
    const d = S.doors[sel]; if (d.lock && S.keys < 1) { S.dsel = -3; S.dcd = 0; return; }
    const T = d.lock ? .9 : n >= hs.length ? (hs.length > 1 ? .8 : 1.1) : 2.8;
    if (S.dsel !== sel) { S.dsel = sel; S.dcd = T; return; }
    S.dcd = Math.min(S.dcd, T) - dt; if (S.dcd > 0) return;
    if (d.lock) { d.lock = 0; S.keys--; S.dsel = -1; syncDoors(); A.ev('s', 'ckey'); A.ev('s', 'cdoor'); A.ev('to', 'La llave abre la cámara secreta', 'good'); return; }
    S.ph = LEAVE; S.lt = .36; S.next = d; const st = d.t === 'stairs';
    A.ev('fd', 1, st ? 'Piso ' + (S.fl + 2) : TYD[d.t][0], st ? FL[S.fl + 1].name : ''); A.ev('s', st ? 'cstep' : 'move');
  }
  function arrive() {
    const d = S.next; S.next = null;
    if (d.t === 'stairs') { S.fl++; S.step = 0; S.path = []; S.vault = 0; for (const h of A.heroes) h.fen = 0; loadFloor(); } else S.step++;
    enter(d.r); A.ev('fd', 0);
  }
  function finish(win) {
    if (S.done) return; S.done = 1;
    A.finish({ win: win ? 1 : 0, fl: S.fl, step: S.step, t: Math.round(S.time), rooms: S.rooms, kills: S.kills, coins: S.earned, mode: A.o.mode, diff: A.o.diff, bosses: S.bosses,
      hs: A.heroes.map(h => [h.key, h.st.k, Math.round(h.st.d), Math.round(h.st.t), h.st.c, h.st.dn, h.st.rv, h.st.rl, h.rs]) });
  }

  /* ---------- what both phones draw from what they know of the room ---------- */
  const RARC = ['#b9c5ea', '#5fb4ff', '#c98bff', '#ff7ab0'], HRT = '#e23d4f';
  const heartBoxes = () => [[-1.5, 2.4, 0, 2.6, 2, 1.6, HRT], [1.5, 2.4, 0, 2.6, 2, 1.6, HRT], [0, 1.2, 0, 5.6, 1.6, 1.6, HRT], [0, .2, 0, 3.2, 1.2, 1.6, '#c22d3f'], [0, -.7, 0, 1.2, 1, 1.6, '#c22d3f'], [-1.8, 3.5, .82, .9, .6, .1, '#ffc2c8']];
  const keyBoxes = () => [[0, 3, 0, 2.6, 2.6, .7, '#ffc83d'], [0, 3.8, 0, 1, 1, .8, '#7a5200'], [0, 0, 0, .8, 3.2, .7, '#ffc83d'], [.8, .3, 0, 1, .6, .7, '#ffe07a'], [.8, 1.4, 0, .8, .6, .7, '#ffe07a']];
  const gemBoxes = (a, b) => () => [[0, .9, 0, 2.4, 1.6, 2.4, a], [0, 0, 0, 1.4, 1, 1.4, b], [0, 2.5, 0, 1.4, .8, 1.4, '#ffffff']];
  const PKM = [() => { const m = new T.Mesh(BOX, A.mat('#ffc83d', 0x7a5200)); m.scale.set(.27, .27, .08); return m; }, () => prop('heart', heartBoxes, .075), () => prop('pkey', keyBoxes, .09), () => prop('gem', gemBoxes('#7fe3ff', '#4fc3ff'), .12)];
  const ITEM = { pot: () => prop('potion', () => [[0, 0, 0, 2.6, 2.8, 2.6, '#d9483b'], [0, 2.8, 0, 1.2, 1, 1.2, '#f4f4ee'], [0, 3.8, 0, 1.7, .5, 1.7, '#9a6a3c'], [.5, .7, 1.32, .8, 1.3, .1, '#ff9a8a']], .12), key: () => prop('pkey2', keyBoxes, .13), hp: () => prop('heart2', heartBoxes, .12), rel: r => prop('relic' + r, gemBoxes(RARC[r], ['#8f99c7', '#3b8ad9', '#9a5ad0', '#d94f8a'][r]), .15) };
  let shopKey = '', tileKey = '', trapKey = '';
  function itemsView(dt) {
    const k = S.shop ? S.ser + ':' + S.shop.map(it => it.sold).join('') : '';
    if (k !== shopKey) { shopKey = k; for (const it of V.items) RG.remove(it.m); V.items.length = 0; if (S.shop) S.shop.forEach((it, i) => { if (it.sold) return; const m = it.k === 'rel' ? ITEM.rel(RK[RKK[it.r]][3]) : ITEM[it.k](); m.position.set(PED[i] + .5, .7, 6.5); m.castShadow = true; RG.add(m); V.items.push({ m, i }); }); }
    for (const it of V.items) { it.m.rotation.y += dt * 1.6; it.m.position.y = .68 + Math.sin(A.t * 2.4 + it.i) * .06; }
  }
  function pickView(dt) {
    const seen = new Set();
    for (const p of S.pk) { seen.add(p.id); let m = V.pk.get(p.id); if (!m) { m = PKM[p.k](); m.position.set(p.x, .4, p.z); m.castShadow = true; RG.add(m); V.pk.set(p.id, m); } const k = Math.min(1, dt * 14); m.position.x += (p.x - m.position.x) * k; m.position.z += (p.z - m.position.z) * k; m.position.y = (p.k ? .42 : .34) + Math.sin(A.t * 4 + p.id) * .07; m.rotation.y += dt * (p.k ? 2 : 5); }
    for (const [id, m] of V.pk) if (!seen.has(id)) { RG.remove(m); V.pk.delete(id); }
    // pools left burning
    while (V.pud.length < S.pud.length) { const m = new T.Mesh(DISC, basic('#ff5a1a', .72)), c = new T.Mesh(DISC, basic('#ffd24a', .8)); m.position.y = .024; c.position.y = .03; m.renderOrder = 1; c.renderOrder = 2; RG.add(m, c); V.pud.push([m, c]); }
    V.pud.forEach((q, i) => { const p = S.pud[i]; q[0].visible = q[1].visible = !!p; if (p) { const r = p.r * (p.t !== undefined && p.t < .6 ? p.t / .6 : 1) * (1 + Math.sin(A.t * 5 + i) * .04); q[0].position.x = q[1].position.x = p.x; q[0].position.z = q[1].position.z = p.z; q[0].scale.setScalar(r); q[1].scale.setScalar(r * .55); } });
    // the ring of a great blow
    for (let i = V.wv.length - 1; i >= 0; i--) { const w = V.wv[i]; w.r += 6.5 * dt; w.m.scale.setScalar(w.r); if (w.r > 14) { w.m.visible = false; V.wv.splice(i, 1); } }
  }
  function trapView(dt) {
    let k = '';
    for (let p = 0; p < 2; p++) { const m = R.spm[p]; if (!m) continue; const st = spikeUp(p, S.rt), y = st === 2 ? 0 : st === 1 ? -.37 : -.6; m.position.y += (y - m.position.y) * Math.min(1, dt * (st === 2 ? 30 : 12)); k += st; }
    for (const j of R.jets) {
      const st = jetOn(j, S.rt), L = st === 2 ? j.len : .45 + Math.random() * .25, f = .85 + Math.random() * .3; k += st; j.m.visible = j.c.visible = st > 0; if (!st) continue;
      j.m.position.set(j.x + j.dx * (.5 + L / 2), .44, j.z + j.dz * (.5 + L / 2)); j.c.position.copy(j.m.position);
      j.m.scale.set(j.dx ? L : .42 * f, .34 * f, j.dz ? L : .42 * f); j.c.scale.set(j.dx ? L * .92 : .18, .16, j.dz ? L * .92 : .18);
    }
    if (k !== trapKey) { if (trapKey && /2/.test(k) && k.replace(/2/g, '').length < trapKey.replace(/2/g, '').length) G.sfx(R.jets.length ? 'cflame' : 'cspike'); trapKey = k; }
    for (const g of R.gates) { if (g.want === undefined) continue; g.k += clamp(g.want - g.k, -dt * 4, dt * 4); g.m.position.y = -1.08 * g.k; }
  }
  function trialView(dt) {
    const tr = S.tr; if (!tr || !R) return; const sub = TRIALS[tr.sub];
    if (sub === 'plates' && R.pl) {
      R.pl.forEach((m, s) => { m.position.y = tr.press[s] ? .025 : .07; m.material = basic(tr.press[s] ? '#6fe04a' : '#ffc83d'); });
      R.seal.forEach((q, s) => { q.m.material = basic(tr.seal[s] ? '#6fe04a' : '#c98bff', .9); q.m.scale.setScalar(.8 + Math.sin(A.t * 4) * .04); q.p.visible = !tr.seal[s] && tr.prog[s] > 0; q.p.scale.setScalar(1.7 - tr.prog[s] * .85); });
      const st = A.things.find(t => t.type === 'st' && t.alive); if (st && st.g) st.g.position.x += (st.x - st.g.position.x) * Math.min(1, dt * 14);
    } else if (sub === 'tiles') {
      const a = tileAt(tr, S.rt), key = a ? a.idx + '|' + a.st + '|' + (a.st === 1 ? Math.floor(a.k * 7) & 1 : 0) : '';
      if (key !== tileKey) {
        const D = TILE.data, burn = a && a.st === 2; if (burn && tileKey.split('|')[1] !== '2') { G.sfx('cflame'); G.cam.shake = Math.max(G.cam.shake, .12); }
        tileKey = key;
        for (let j = 0; j < 10; j++) for (let i = 0; i < 22; i++) { const o = ((9 - j) * 22 + i) * 4, on = a && a.st && tileOn(S.room.seed, a.idx, i, j); D[o] = 255; D[o + 1] = burn ? 150 : 50; D[o + 2] = burn ? 40 : 40; D[o + 3] = !on ? 0 : burn ? 235 : key.slice(-1) === '1' ? 150 : 95; if (on && burn && Math.random() < .12) G.burst(i + X0 + .5, .3, j + Z0 + .5, '#ff8a2a', 3, 2, .09); }
        TILE.tex.needsUpdate = true;
      }
    }
  }
  // What the relics show on a hero: the shields that spin, the pet, the glass shield, the red thread
  function heroView(dt) {
    for (const h of A.heroes) {
      let v = V.hv.get(h.id); if (!v) { v = { orbs: [], pets: [], gl: new T.Mesh(RING, basic('#9fe3ff', .95)) }; v.gl.scale.setScalar(.66); v.gl.position.y = .09; RG.add(v.gl); V.hv.set(h.id, v); }
      if (h.rollV > 0) { h.rollV -= dt; h.jump = Math.sin((1 - Math.max(0, h.rollV) / .26) * Math.PI) * .38; h.turn = .001; h.ang += dt * 24.2; h.sc = .86; if (h.rollV <= 0) { h.jump = 0; h.turn = 16; h.sc = 1; } }   // the roll: a hop and a twirl
      const no = h.alive ? rk(h, 'orb') : 0, np = h.alive ? rk(h, 'pet') : 0;
      while (v.orbs.length < no) { const m = new T.Mesh(BOX, A.mat('#9fe3ff', 0x2a6f8f)); m.scale.setScalar(.27); RG.add(m); v.orbs.push(m); } while (v.orbs.length > no) RG.remove(v.orbs.pop());
      v.orbs.forEach((m, i) => { const a = A.t * 2.6 + i * PI2 / no; m.position.set(h.x + Math.cos(a) * 1.25, .7, h.z + Math.sin(a) * 1.25); m.rotation.y = a * 2; });
      while (v.pets.length < np) { const m = A.clone(proto('ba')); m.scale.setScalar(.6); RG.add(m); v.pets.push(m); } while (v.pets.length > np) RG.remove(v.pets.pop());
      v.pets.forEach((m, i) => { const a = A.t * 1.3 + i * Math.PI, w = Math.sin(A.t * 20 + i) * .75; m.position.set(h.x + Math.cos(a) * .7, 1.15 + Math.sin(A.t * 3 + i) * .1, h.z + Math.sin(a) * .7); m.rotation.y = h.ang; if (m.wingL) { m.wingL.rotation.z = w; m.wingR.rotation.z = -w; } });
      v.gl.visible = h.alive && h.gl > 0; if (v.gl.visible) { v.gl.position.x = h.x; v.gl.position.z = h.z; }
    }
    const a = A.heroes[0], b = A.heroes[1], on = b && a.alive && b.alive && rk(a, 'link') + rk(b, 'link') > 0 && hyp(b.x - a.x, b.z - a.z) < 10;
    V.link.visible = !!on; if (on) { const dx = b.x - a.x, dz = b.z - a.z; V.link.position.set((a.x + b.x) / 2, .62, (a.z + b.z) / 2); V.link.scale.set(hyp(dx, dz), .05 + Math.sin(A.t * 12) * .015, .05); V.link.rotation.y = Math.atan2(-dz, dx); }
  }
  function tags() {
    const L = [], my = A.my; if (!S.room || !my || A.over) { tagSet(L); return; }
    S.doors.forEach((d, s) => { if (!d) return; const td = TYD[d.t], go = S.dsel === s && S.dcd > 0 && S.ph === OPEN; L.push(['d' + s, SLOT[s] + 1, .5, 2, td[2] + (go ? (d.lock ? 'Abriendo…' : 'Pasando… ' + Math.ceil(S.dcd)) : td[0] + (d.lock ? '<i>con llave</i>' : '')), go ? 'go' : '', td[1]]); });
    if (S.shop) S.shop.forEach((it, i) => { if (it.sold) return; const p = price(it, my); L.push(['s' + i, PED[i] + .5, 1.5, 6.5, (it.k === 'rel' ? RK[RKK[it.r]][0] : SHN[it.k]) + '<i>' + p + ' monedas</i>', 'shop' + (S.coins < p ? ' off' : ''), it.k === 'rel' ? RARC[RK[RKK[it.r]][3]] : '#ffc83d']); });
    for (const h of A.heroes) if (!h.alive && h.down) L.push(['h' + h.id, h.x, 1.2, h.z, h.rev > 0 ? 'Levantando… ' + Math.round(clamp(h.rev / 2.1, 0, 1) * 100) + '%' : h.name + ' cayó', '', h.col]);
    tagSet(L);
  }
  const relHtml = h => RKK.filter(k => rk(h, k)).map(k => `<b style="color:${RARC[RK[k][3]]}">${RK[k][0]}</b>${rk(h, k) > 1 ? ' ×' + rk(h, k) : ''}`).join(', ');
  function sheetView() {
    const h = A.my; let sh = '';
    if (h && h.pkL && h.pkL.length && h.pkDone !== h.pkN) sh = `<h2>${h.pkG ? 'Cofre dorado' : 'Elige una reliquia'}<small>Te la quedas toda la aventura${h.pkT < 12 ? ' · ' + Math.max(0, Math.ceil(h.pkT)) + ' s' : ''}</small></h2><div class="cards3">${h.pkL.map((k, j) => `<button data-o="rk${j}" class="calRk${RK[k][3]}"><em>${RAR[RK[k][3]]}</em>${RK[k][0]}${RK[k][2] > 1 ? ' <i>' + (rk(h, k) + 1) + '/' + RK[k][2] + '</i>' : ''}<small>${RK[k][1]}</small></button>`).join('')}</div>${relHtml(h) ? '<div class="pnote">Ya tienes: ' + relHtml(h) + '</div>' : ''}`;
    if (!A.over && !A.paused && (sh !== lastSheet || (sh && !A.sheetOpen()))) { lastSheet = sh; A.sheet(sh); }
  }
  function view(dt) {
    if (!S || !V) return;
    if (!host()) S.rt += dt;
    for (const d of V.doors) if (d.k !== d.want) { d.k += clamp(d.want - d.k, -dt * 2.6, dt * 2.6); d.bars.position.y = -1.56 * d.k; }
    warnView(dt); pickView(dt); itemsView(dt); heroView(dt);
    if (R) { trapView(dt); trialView(dt); }
    for (const s of A.shots) if (!s.big0) { s.big0 = 1; if (s.lob) s.m.scale.multiplyScalar(1.25); else if (s.team === 2) s.m.scale.multiplyScalar(1.7); else if (s.r > .22) s.m.scale.multiplyScalar(1.5); }
    if (!host()) for (const m of A.mobs) if (m.ha !== undefined) m.ta = m.ha;
    for (const m of A.mobs) if (m.shm && m.shS !== m.shv) { m.shS = m.shv; m.shm.visible = m.shv < 2; if (m.shv === 1) { m.sha.material = A.mat('#8d8478'); m.shm.rotation.z = .16; } }
    if (V.fdT > 0 && (V.fdT -= dt) <= 0) fadeEl.className = '';
    if (V.vicT > 0) { V.vicT -= dt; V.vicN = (V.vicN || 0) + dt * 26; while (V.vicN >= 1) { V.vicN--; G.burst(rnd(2, 22), rnd(2.4, 5), rnd(3, 11), CONF[Math.floor(Math.random() * CONF.length)], 7, 3.2, .18, 5); } }   // the last boss fell: it rains paper
    tagPlace(); sheetView();
  }
  // Things that happen on both phones
  const CONF = ['#ffc83d', '#ff5fa2', '#4f8dff', '#7dff8a', '#ffffff', '#c98bff'];
  const EV = {
    vi() { V.vicT = 2.6; kit().buzz([60, 40, 60, 40, 120]); },
    wc(x, z, r, T, col) { warn({ x, z, r, T, col }); },
    wl(x, z, x1, z1, w, T, col) { warn({ line: 1, x, z, x1, z1, w, T, col }); },
    wx() { for (const w of V.warn) { w.on = false; w.g.visible = false; } },
    zp(p) { for (let i = 0; i + 3 < p.length; i += 2) { const x0 = p[i], z0 = p[i + 1], x1 = p[i + 2], z1 = p[i + 3]; for (let k = 0; k <= 4; k++) G.burst(x0 + (x1 - x0) * k / 4, .9, z0 + (z1 - z0) * k / 4, k & 1 ? '#fff27a' : '#9fe3ff', 2, .7, .09, 0); G.fxKit.flash(x1, .8, z1, .8, '#fff27a', .2); } G.sfx('zap'); },
    fd(on, a, b) { fadeEl.className = on ? 'on' : ''; V.fdT = on ? 2.5 : 0; if (on) fadeEl.firstChild.innerHTML = (a || '') + (b ? '<small>' + b + '</small>' : ''); },
    hu(id, dmg, x, z) { G.ui.float('-' + dmg, x, 1.9, z, 'calD'); G.sfx('hurt'); if (A.my && A.my.id === id) { G.cam.shake = Math.max(G.cam.shake, .32); kit().buzz(40); } },
    bm(x, z, r, col) { G.fxKit.flash(x, .5, z, r * 1.25, col, .25); G.fxKit.ring(x, z, r, col, .35); G.burst(x, .4, z, col, 10, 3.2, .11); G.sfx('boom'); const h = A.my; if (h) G.cam.shake = Math.max(G.cam.shake, clamp(.5 - hyp(h.x - x, h.z - z) * .05, .08, .4)); },
    rn(x, z) { for (let i = 0; i < 10; i++) setTimeout(() => { if (A.on && V) G.burst(x + rnd(-1.8, 1.8), 2.6, z + rnd(-1.8, 1.8), '#ffc83d', 3, 1.2, .12, 14); }, i * 90); },
    wv(x, z) { let m = V.wvPool && V.wvPool.find(q => !q.visible); if (!m) { m = new T.Mesh(RING, basic('#ff8a2a', .85)); m.position.y = .05; m.renderOrder = 2; RG.add(m); (V.wvPool || (V.wvPool = [])).push(m); } m.visible = true; m.position.x = x; m.position.z = z; m.scale.setScalar(.8); V.wv.push({ m, r: .8 }); G.sfx('cwave'); G.cam.shake = Math.max(G.cam.shake, .4); },
    ln(hz, c) { for (let i = 0; i < 9; i++) { const k = i / 8; G.burst(hz ? X0 + k * 22 : c, .5, hz ? c : Z0 + k * 10, i & 1 ? '#ff7a1a' : '#ffd24a', 4, 3, .13); } },
    ro(id) { const h = A.get(id); if (!h) return; G.fxKit.ring(h.x, h.z, .9, '#ffffff', .25); G.burst(h.x, .2, h.z, '#cfd3df', 5, 1.6, .08); if (!(A.my && A.my.id === id && A.t - (h.rollAt || -9) < 1.2)) h.rollV = .26; },
    ob(x, z) { G.burst(x, .7, z, '#9fe3ff', 5, 2, .08); G.sfx('cclang'); if (!host()) { let b = -1, bd = 1.2; A.shots.forEach((s, i) => { if (s.team === 2 && !s.lob) { const d = hyp(s.x - x, s.z - z); if (d < bd) { bd = d; b = i; } } }); if (b >= 0) { A.group().remove(A.shots[b].m); A.shots.splice(b, 1); } } },
    pk(k, v, x, z) { if (k === 0) { G.ui.float('+' + v, x, 1.1, z, 'gold'); G.sfx('coin'); } else if (k === 1) G.sfx('cheart'); else if (k === 2) G.sfx('ckey'); else { G.sfx('cgem'); G.ui.float(v > 0 ? 'faltan ' + v : '¡todas!', x, 1.2, z, 'calS'); } G.burst(x, .5, z, ['#ffc83d', HRT, '#ffe07a', '#7fe3ff'][k], 4, 1.8, .08); },
    rel(id, i) { const h = A.get(id), k = RKK[i]; if (!h || !k) return; G.sfx('crelic'); G.fxKit.ring(h.x, h.z, 1.6, RARC[RK[k][3]], .6); G.burst(h.x, 1.2, h.z, RARC[RK[k][3]], 14, 2.8, .1); A.toast(h.name + ': ' + RK[k][0], 'good'); },
    say(id, t, cls) { if (A.my && A.my.id === id) { A.toast(t, cls === undefined ? 'bad' : cls); if (cls === undefined) G.sfx('error'); } }
  };

  /* ---------- the game itself, as the base of these games expects it ---------- */
  const SHK = ['pot', 'rel', 'key', 'hp'], MEDAL = { easy: 'bronce', normal: 'plata', hard: 'oro' }, DFN = { easy: 'Fácil', normal: 'Normal', hard: 'Difícil' };
  const blankSt = () => ({ k: 0, d: 0, t: 0, c: 0, dn: 0, rv: 0, rl: 0, sp: 0 });
  // A hero's shot lands on one of the dungeon's lot: here is where the relics that ride on shots do their work
  function shotHit(s, e, h) {
    const d = e.d;
    if (d.ai === 'shield' && e.shv < 2 && !(e.stun > 0) && Math.abs(wrap(Math.atan2(-s.vx, -s.vz) - e.ang)) < 1.15) {
      // the shield takes it; enough of them and it breaks, and whoever carried it is left reeling
      A.ev('b', r2(s.x), .8, r2(s.z), '#cfd3df', 3, 1.8, .07); e.shp -= s.dmg; e.hit = .08;
      if (e.shp <= 0) { e.shv = 2; e.stun = Math.max(e.stun || 0, 1.1); A.ev('s', 'crash'); A.ev('b', r2(e.x), .8, r2(e.z), '#c9d2e3', 12, 3.2, .11); A.ev('k', .3); FLT('¡Escudo roto!', e.x, 1.6, e.z, 'calC'); }
      else { if (e.shp < e.shMax * .5) e.shv = 1; if (!(e.clT > A.t)) { e.clT = A.t + .3; A.ev('s', 'cclang'); FLT('Escudo', e.x, 1.5, e.z, 'calS'); } }
      return;
    }
    let dmg = s.dmg, crit = false, col = s.k === 'coin' ? '#ffc83d' : s.k === 'star' ? '#e2b6ff' : '#c98bff', n = 2;
    if (h && !s.sub) {
      if (rk(h, 'crit') && Math.random() < .14 * rk(h, 'crit')) { dmg *= 3; crit = true; col = '#fff27a'; n = 8; }
      const f = rk(h, 'fire'), v = rk(h, 'venom');
      if (f) { e.burn = 3; e.burnD = (4 + S.fl * 1.5) * f; e.burnO = h.id; }
      if (v) { e.pois = Math.min(12, (e.pois || 0) + v); e.poisT = 4; e.poisO = h.id; }
      const left = s.ric === undefined ? rk(h, 'ric') : s.ric;
      if (left > 0 && !s.ricd) { s.ricd = 1; const t = A.nearest({ x: e.x, z: e.z, team: 0 }, 4.6, { f: q => q !== e && q.kind === 'mob' && !(s.seen && s.seen.includes(q.id)) }); if (t) A.shoot({ k: s.k, x: e.x, z: e.z, a: r2(Math.atan2(t.x - e.x, t.z - e.z)), sp: 15, team: 0, dmg: s.dmg * .65, rng: 5.4, own: s.own, ric: left - 1, seen: (s.seen || []).concat(e.id), slow: s.slow || 0 }); }
      if (rk(h, 'split') && !s.spl) { s.spl = 1; for (const o of [-.7, .7]) A.shoot({ k: s.k, x: e.x, z: e.z, a: r2(s.a + o), sp: 13, team: 0, dmg: s.dmg * .4, rng: 3.6, own: s.own, sub: 1, seen: [e.id], r: .13 }); }
      if (rk(h, 'chain') && (h.hitN = (h.hitN || 0) + 1) % 4 === 0) {
        const pts = [r2(e.x), r2(e.z)], seen = [e]; let from = e;
        for (let i = 0; i < 3; i++) { const t = A.nearest({ x: from.x, z: from.z, team: 0 }, 3.8, { f: q => q.kind === 'mob' && !seen.includes(q) }); if (!t) break; seen.push(t); pts.push(r2(t.x), r2(t.z)); from = t; }
        if (seen.length > 1) { A.ev('zp', pts); for (const t of seen.slice(1)) hitMob(t, s.dmg * .8, h, false, { own: h.id, boom: 1 }); }
      }
    }
    if (s.slow) e.slow = Math.max(e.slow, s.slow);
    if (s.kb && !e.big && e.st !== 2) A.move(e, Math.sin(s.a) * s.kb, Math.cos(s.a) * s.kb);
    hitMob(e, dmg, h, crit, s);
    A.ev('b', r2(s.x), .7, r2(s.z), col, n, 1.6, .07);
  }
  function thingDown(th, src) {
    const h0 = src && src.own ? A.get(src.own) : null, h = h0 && h0.kind === 'hero' ? h0 : null, x = th.x, z = th.z;
    if (th.type === 'ba') { A.ev('b', r2(x), .5, r2(z), '#8a5a2c', 8, 3, .1); after(.12, () => boom(x, z, 1.9, 40 + S.fl * 16, 12 * S.df.dmg, h, 'barril', '#ff8a3d')); }
    else if (th.type === 'cr') { A.ev('b', r2(x), .5, r2(z), '#b98a5a', 10, 2.6, .1); A.ev('s', 'pop'); const q = Math.random(); if (q < .55) coins(x, z, 2 + Math.random() * 3); else if (q < .66) drop(1, x, z); else if (q < .71 && !S.keyDrop) { S.keyDrop = 1; drop(2, x, z); } }
    else if (th.type === 'al') { A.ev('b', r2(x), .8, r2(z), '#7fe3ff', 22, 4, .12); A.ev('k', .5); A.ev('s', 'slam'); }
  }
  const isBig = m => m.alive && m.d.ai === 'boss';
  const stHtml = d => {
    const two = d.hs.length > 1, row = (l, f) => `<span>${l}</span>` + d.hs.map(f).map((v, i) => `<b class="c${d.hs[i][0] === 'lucho' ? 0 : 1}">${v}</b>`).join('');
    let s = `<div class="calSt${two ? '' : ' one'}">` + (two ? '<span></span>' + d.hs.map(h => `<b class="h c${h[0] === 'lucho' ? 0 : 1}">${h[0] === 'lucho' ? 'Lucho' : 'Yorka'}</b>`).join('') : '');
    s += row('Enemigos derrotados', h => h[1]) + row('Daño hecho', h => h[2]) + row('Daño recibido', h => h[3]) + row('Monedas recogidas', h => h[4]) + row('Veces que rodó', h => h[7]);
    if (two) s += row('Veces en el suelo', h => h[5]) + row('Veces que levantó a su pareja', h => h[6]);
    s += row('Reliquias', h => String(h[8]).split('').reduce((a, c) => a + (+c || 0), 0)) + '</div></div><div class="c">';
    for (const h of d.hs) { const L = RKK.filter((k, j) => +h[8][j]).map(k => `<span><b style="color:${RARC[RK[k][3]]}">${RK[k][0]}</b>${+h[8][RKK.indexOf(k)] > 1 ? ' ×' + h[8][RKK.indexOf(k)] : ''}</span>`); if (L.length) s += `<p class="calRl">${two ? (h[0] === 'lucho' ? 'Lucho' : 'Yorka') + ': ' : 'Reliquias: '}${L.join(', ')}</p>`; }
    return s + '</div>';
  };
  const whereTxt = (fl, step) => 'piso ' + (fl + 1) + ', sala ' + (step + 1);

  A.reg('calabozo', {
    name: 'El Calabozo', col: '#9a7bd0', map: 'arena_cal1', go: '¡Adentro!', vw: 25.6, dmin: 28, band: -1,
    tag: 'Una aventura por salas: despejas una, eliges la puerta que más te convenga (combate, tesoro, tienda, fuente, reto…) y bajas tres pisos hasta el jefe final. Las reliquias que juntas cambian tu forma de jugar. Una vuelta dura unos 15 minutos.',
    modes: [{ k: 'solo', name: 'Jugar solo', sub: 'tú contra el calabozo' }, { k: 'coop', name: 'En pareja', net: 1 }],
    bots: () => true,
    how() {
      const L = ['El calabozo tiene <b>tres pisos</b>: La Mazmorra, La Cripta y La Fragua. Cada piso son varias salas y al final un <b>jefe</b>. Si vences a los tres, ganas.',
        '<b>Caminas</b> con el pulgar izquierdo. Tu héroe <b>dispara solo</b> al enemigo más cercano; con el pulgar derecho apuntas tú. Lucho pega más fuerte y aguanta más; Yorka llega más lejos y sus estrellas frenan.',
        'El botón <b>Rodar</b> es tu mejor amigo: mientras ruedas <b>nada te lastima</b>. Los círculos y franjas rojas del piso avisan dónde va a caer un golpe: sal de ahí o rueda.',
        'Al despejar una sala se abren <b>puertas</b>. El letrero de cada una dice qué hay detrás: <b>Combate</b>, <b>Tesoro</b> (una reliquia), <b>Tienda</b>, <b>Fuente</b> (cura), <b>Reto</b> (una prueba con premio) o <b>Élite</b> (pelea dura, cofre dorado). Párate en la puerta para pasar.',
        'La vida <b>no vuelve sola</b>: se recupera con corazones que sueltan los enemigos, en la fuente o comprando pociones. Las monedas son para la tienda.',
        'Las <b>reliquias</b> duran toda la aventura y se combinan entre sí: disparo doble, rebote, fuego, veneno, un escudo que gira, una mascota… En pareja cada quien elige la suya, y hay reliquias que solo funcionan <b>juntos</b>.',
        'Tus dos <b>habilidades</b>: Lucho tiene Lluvia de monedas y Embestida; Yorka tiene Congelar e Inspirar (que aquí <b>cura</b> a los dos y solo se recarga mientras hay pelea).',
        'A los enemigos con <b>escudo</b> no les entra nada de frente: se lo rompes a golpes o los rodeas (en pareja, uno por cada lado).',
        'En pareja: si uno cae, el otro lo levanta quedándose a su lado. Si caen los dos, se acabó. En los retos casi siempre conviene repartirse.',
        'Con una <b>llave</b> (de la tienda, de los élites o de alguna caja) se abre la <b>cámara secreta</b>: el mejor cofre del piso.',
        'En compu: WASD o flechas, ratón para apuntar, Espacio para rodar, Q y E para las habilidades.'];
      if (A.on && A.key === 'calabozo' && A.my && relHtml(A.my)) L.unshift('<b>Tus reliquias:</b> ' + relHtml(A.my));
      return L;
    },
    record() {
      const r = A.rec('calabozo'), a = [];
      for (const [m, n] of [['solo', 'Solo'], ['coop', 'En pareja']]) { const o = r[m]; if (!o) continue; const md = Object.keys(MEDAL).filter(k => o.m && o.m[k]).map(k => MEDAL[k]); a.push(n + ': ' + (o.w ? 'calabozo vencido ' + (o.w > 1 ? o.w + ' veces' : '1 vez') + ' · mejor tiempo ' + A.clock(o.t) : 'llegó al ' + whereTxt(o.fl || 0, o.step || 0)) + (md.length ? ' · medalla de ' + md.join(', ') : '')); }
      return a.join('<br>');
    },
    init(o) {
      S = { fl: 0, step: 0, ser: 0, ph: IN, rt: 0, it: 0, room: null, doors: [null, null, null], dsel: -1, dcd: 0, path: [], coins: 0, keys: 0, earned: 0, pk: [], pud: [], wv: [], pid: 0, wave: 0, waves: 0, pend: 0, time: 0, rooms: 0, kills: 0, bosses: 0,
        used: [], lastTr: -1, tr: null, shop: null, fo: null, chest: null, vault: 0, keyDrop: 0, df: DIFF[o.diff] || DIFF.normal, done: 0, won: 0, endT: 0, next: null, lt: 0, lkT: 0, wT: 0, big: null, cast: [], by: {}, runs: A.rec('calabozo').n || 0 };
      dist = dist || A.newDist(); dist2 = dist2 || A.newDist(); flowT = 0; forget(); lastSheet = ''; doorKey = ''; shopKey = tileKey = trapKey = ''; R = null;
      mkView(); dressDoors();
      const mk = (key, x, z) => { const L = key === 'lucho', hp = L ? 130 : 100; return A.addHero(key, 0, x, z, { max: hp, hp, speed: L ? 4.2 : 4.5, ang: Math.PI, fa: Math.PI, ax: 0, az: -1, q: 0, e: 0, ds: 0, rollT: 0, dashT: 0, chT: 0, rev: 0, down: 0, rk: {}, rs: RKK.map(() => 0).join(''), gl: 0, insp: 0, fen: 0, fenT: 0, pkL: null, pkG: 0, pkT: 0, pkN: 0, pkDone: -1, st: blankSt() }); };
      if (o.mode === 'coop') { mk('lucho', HOME[0][0], HOME[0][1]); mk('yorka', HOME[1][0], HOME[1][1]); A.my = A.hero(o.me) || A.heroes[0]; }
      else A.my = mk(o.me === 'yorka' ? 'yorka' : 'lucho', 12, 10.5);
      const ab = AB[A.my.key], c = 'c' + (A.my.key === 'lucho' ? 0 : 1);
      A.setActs([{ id: 'r', name: 'Rodar', key: 'Esp', code: 'Space' }, { id: 'q', name: ab[0][0], key: 'Q', code: 'KeyQ', cls: c }, { id: 'e', name: ab[1][0], key: 'E', code: 'KeyE', cls: c }]);
      ui.classList.remove('hidden'); arcEl.classList.add('cal'); fadeEl.className = ''; bossEl.className = 'hidden';
      if (host()) enter(mkRoom('start')); else { S.ser = -1; S.room = { type: 'start', sub: 0, tpl: 0, flip: 0, seed: 1 }; buildRoom(); syncDoors(); }
    },
    clear() {
      if (R) freeRoom();
      for (const s of SLOT) for (let i = 0; i < 2; i++) Wd.solid[I(s + i, 1)] = 0;
      tagSet([]); ui.classList.add('hidden'); arcEl.classList.remove('cal'); fadeEl.className = ''; bossEl.className = 'hidden'; A.sheet('');
      if (V && V.tiles) V.tiles.geometry.dispose();
      RG = null; V = null; S = null; forget(); lastSheet = '';
    },
    mkMob, mkThing, state: () => S,
    relevel(th, lv) { if (th.type === 'ch') { A.setModel(th, PROP.chest(lv)); th.hit = .3; } },
    weapon(h) {
      const L = h.key === 'lucho', n = 1 + rk(h, 'multi'), big = rk(h, 'big');
      return { k: L ? 'coin' : 'star', dmg: (L ? 15 : 10.5) * (1 + .2 * rk(h, 'dmg')) * (big ? 1.35 : 1) * (rk(h, 'rings') && nearMate(h) ? 1.3 : 1) / (1 + (n - 1) * .22), rate: (L ? .36 : .3) * Math.pow(.88, rk(h, 'rate')) * (h.insp > 0 ? .65 : 1),
        kb: (L ? .2 : 0) + (big ? .3 : 0), slow: L ? 0 : 1.2, sfx: L ? 'coin' : 'star', n, spread: .17, pierce: rk(h, 'pierce'), sp: 15, rng: L ? 7 : 9, auto: 1, assist: .3, r: big ? .3 : 0 };
    },
    canFire: () => S.ph !== LEAVE && !S.done,
    speed: h => (1 + .07 * rk(h, 'spd')) * (h.insp > 0 ? 1.1 : 1),
    // rolling and Lucho's charge are walked by the phone that holds the hero
    own(h, dt) {
      if (h.rollT > 0) { h.rollT -= dt; h.lock = .05; A.move(h, Math.sin(h.ra) * 13 * dt, Math.cos(h.ra) * 13 * dt); h.go = 8; }
      else if (h.dashT > 0) { h.dashT -= dt; h.lock = .05; A.move(h, Math.sin(h.fa) * 15 * dt, Math.cos(h.fa) * 15 * dt); h.go = 8; }
    },
    act(id) {
      const h = A.my; if (!h || !S || S.done || S.ph === LEAVE) return;
      if (id.slice(0, 3) === 'buy') { A.cmd('buy', { i: +id.slice(3) }); return; }
      if (id === 'fo0' || id === 'fo1') { A.cmd('fo', { k: +id.slice(2) }); return; }
      if (!h.alive) return;
      if (id === 'r') { if (h.ds > 0 || h.rollT > 0) return; h.rollT = h.rollV = .26; h.rollAt = A.t; h.ra = h.fa; if (!host()) h.ds = rollCd(h); G.sfx('croll'); A.cmd('roll'); }   // the guest starts its own wait: the starter's roll() does it for the one who rolls there
      else if (id === 'q') { if (h.q > 0) return; const t = A.nearest(h, 7.5, {}), a = Math.atan2(h.ax, h.az); A.cmd('ab', { k: 'q', x: r2(t ? t.x : h.x + Math.sin(a) * 3.5), z: r2(t ? t.z : h.z + Math.cos(a) * 3.5) }); }
      else if (id === 'e') { if (h.e > 0) return; if (h.key === 'lucho') h.dashT = .3; else if (S.ph !== FIGHT && A.heroes.every(x => !x.alive || x.hp >= x.max)) { A.toast('Nadie necesita curarse', ''); return; } A.cmd('ab', { k: 'e' }); }
    },
    cmd(h, c, d) {
      if (!S || S.done) return;
      if (c === 'rel') pickRelic(h, d.j | 0); else if (c === 'roll') roll(h); else if (c === 'ab') ability(h, d.k === 'q' ? 'q' : 'e', d); else if (c === 'buy') buy(h, d.i | 0); else if (c === 'fo') fountain(h, d.k ? 1 : 0);
    },
    pick(o) { if (o.slice(0, 2) === 'rk') { const h = A.my; if (h) h.pkDone = h.pkN; A.cmd('rel', { j: +o.slice(2) }); } },
    onHit(s, e) {
      const o = s.own ? A.get(s.own) : null;
      if (s.team === 2) { if (e.kind === 'hero') hurtHero(e, s.dmg, o && o.kind === 'mob' ? o : 'disparo'); else if (e.kind === 'thing') A.hurt(e, e.team < 0 ? s.dmg : s.dmg * .6, s); return false; }
      if (e.kind === 'thing') { A.hurt(e, s.dmg, s); A.ev('b', r2(s.x), .7, r2(s.z), '#b98a5a', 2, 1.6, .07); }
      else if (e.kind === 'mob') shotHit(s, e, o && o.kind === 'hero' ? o : null);
      return false;
    },
    onLand(s) { if (!host() || !s.bm || s.dud) return; blastHeroes(s.lob[0], s.lob[1], s.bm[0], s.bm[1], A.get(s.own) || null, s.bm[2] ? '#ff7a1a' : '#ff8a3d'); if (s.bm[2]) puddle(s.lob[0], s.lob[1], s.bm[0] * .8, 4.5); },
    onDeath(e, src) { if (e.kind === 'hero') fall(e); else if (e.kind === 'mob') mobDown(e, src); else thingDown(e, src); },
    step(dt) {
      if (S.done) return;
      S.time += dt; S.rt += dt; runLater(dt);
      if (S.endT > 0) { if ((S.endT -= dt) <= 0) { finish(S.won); return; } }
      if (S.ph === LEAVE) { if ((S.lt -= dt) <= 0) arrive(); return; }
      if (S.ph === IN && (S.it -= dt) <= 0) begin();
      if ((flowT -= dt) <= 0) { flowT = .3; A.flow(alive().map(h => [h.x, h.z]), dist, true); }
      heroStep(dt);
      for (const m of A.mobs.slice()) if (m.alive) stepMob(m, dt);
      A.spread(dt); trapStep(dt); pickStep(dt);
      if (S.ph === FIGHT) { if (S.tr) trialStep(dt); else fightStep(dt); }
      if (S.ph === OPEN) { chestStep(); doorStep(dt); }
      if (!S.won && !S.endT && !(S.big && S.big.boss) && !A.heroes.some(h => h.alive || h.fenT > 0)) S.endT = 1.5;
    },
    view,
    ev: EV,
    hud() {
      if (!S) return ''; const me = A.my, o = mate(me), tr = S.tr;
      let s = `<span class="ap cal${S.fl}"><small>Piso ${S.fl + 1}</small>${FL[S.fl].name}</span>`;
      s += `<span class="ap t${me.key === 'lucho' ? 0 : 1}"><small>${me.name}</small>${me.alive ? A.hpBar(me.hp, me.max) + ' ' + Math.ceil(me.hp) : 'caído'}</span>`;
      if (o) s += `<span class="ap t${o.key === 'lucho' ? 0 : 1}"><small>${o.name}</small>${o.alive ? A.hpBar(o.hp, o.max) : 'caído'}</span>`;
      s += `<span class="ap gold"><small>Monedas</small>${S.coins}</span>`;
      if (S.keys) s += `<span class="ap key"><small>Llaves</small>${S.keys}</span>`;
      if (tr && !tr.done) s += `<span class="ap${tr.T < 8 ? ' hot' : ''}"><small>${TRN[tr.sub]}</small>${A.clock(tr.T)}${TRIALS[tr.sub] === 'gems' ? ' · ' + tr.got + '/' + tr.need : ''}</span>`;
      else if (S.ph === FIGHT && S.waves > 1) s += `<span class="ap"><small>Oleada</small>${Math.max(1, S.wave)}/${S.waves}</span>`;
      return s;
    },
    side() {
      if (!S) return ''; let s = '';
      for (let i = 0; i < NSTEP; i++) { const t = i < S.path.length ? TY[S.path[i]] : i === NSTEP - 1 ? 'boss' : ''; s += t ? `<u class="${i === S.path.length - 1 ? 'now' : i >= S.path.length ? 'end' : ''}" style="--c:${TYD[t][1]}">${TYD[t][2]}</u>` : '<u class="todo"></u>'; }
      return `<span class="ap"><span class="calPath">${s}</span></span>`;
    },
    acts() {
      const h = A.my; if (!h || !S) return; const ab = AB[h.key], k = cdk(h), o = mate(h), two = !!o;
      A.act('r', { cd: clamp(h.ds / rollCd(h), 0, 1) });
      A.act('q', { cd: clamp(h.q / (ab[0][1] * k), 0, 1), n: h.q > 0 ? Math.ceil(h.q) : '' });
      A.act('e', { cd: clamp(h.e / (ab[1][1] * k), 0, 1), n: h.e > 0 ? Math.ceil(h.e) : '' });
      const b = A.mobs.find(isBig);
      if (b) { bossEl.className = b.p2 ? 'p2' : ''; const w = Math.round(clamp(b.hp / b.max, 0, 1) * 100) + '%'; if (bossEl.firstChild.textContent !== b.d.n) bossEl.firstChild.textContent = b.d.n; const u = bossEl.lastChild.firstChild; if (u.style.width !== w) u.style.width = w; } else if (bossEl.className !== 'hidden') bossEl.className = 'hidden';
      tags();
      let tip = '', html = ''; const t = S.room ? S.room.type : '', tr = S.tr, ch = A.things.find(x => x.type === 'ch' && x.alive), dn = A.heroes.find(x => x !== h && !x.alive && x.down);
      if (A.over) tip = '';
      else if (!h.alive && h.down) tip = h.fenT > 0 ? 'La pluma de fénix arde…' : two ? 'Caíste. ' + kit().pName() + ' puede levantarte' : '';
      else if (dn && S.ph !== LEAVE) tip = hyp(dn.x - h.x, dn.z - h.z) < 1.9 ? 'Levantando a ' + dn.name + '…' : 'Ve con ' + dn.name + ' para levantarle';
      else if (S.ph === OPEN && h.pkL) tip = '';
      else if (S.ph === OPEN && o && o.pkL) tip = kit().pName() + ' está eligiendo su reliquia…';
      else if (S.ph === OPEN && S.dsel === -2) tip = 'Tienen que pasar los dos por la misma puerta';
      else if (S.ph === OPEN && S.dsel === -3) tip = 'Esta puerta pide una llave: hay en la tienda y las sueltan los élites';
      else if (S.ph === OPEN && S.dsel >= 0 && two && onDoor(h) < 0) tip = kit().pName() + ' ya está en la puerta';
      else if (S.ph === OPEN && S.dsel >= 0) tip = '';
      else if (S.shop && S.ph === OPEN) {
        let bi = -1, bd = 1.9; S.shop.forEach((it, i) => { if (it.sold) return; const d = hyp(h.x - PED[i] - .5, h.z - 6.5); if (d < bd) { bd = d; bi = i; } });
        if (bi >= 0) { const it = S.shop[bi], p = price(it, h), rel = it.k === 'rel' ? RK[RKK[it.r]] : null; html = (rel ? rel[1] : it.k === 'pot' ? 'Cura 45% de tu vida' : it.k === 'key' ? 'Abre una cámara secreta' : '20 más de vida máxima') + ` <button data-t="buy${bi}"${S.coins < p ? ' class="off"' : ''}>Comprar · ${p}</button>`; }
        else tip = S.shop.some(it => !it.sold) ? 'Acércate a un pedestal para ver qué vende' : '';
      }
      else if (S.fo && S.ph === OPEN && !S.fo[A.heroes.indexOf(h)]) { if (hyp(h.x - 12, h.z - 6) < 2.7) html = 'La fuente <button data-t="fo0">Beber: cura 45%</button><button data-t="fo1" class="alt">Pedir un deseo</button>'; else tip = 'Acércate a la fuente'; }
      else if (ch && ch.lv !== 2 && ch.lv !== 4 && S.ph === OPEN) tip = 'Acércate al cofre para abrirlo';
      else if (tr && !tr.done) { const sub = TRIALS[tr.sub]; tip = sub === 'plates' ? (two ? 'Cada placa abre la reja de su lado: uno la pisa y el otro entra por el sello' : 'Empuja la estatua sobre una placa: abre la reja de ese lado') : sub === 'gems' ? 'Junta las gemas sin pisar los picos cuando suben' : sub === 'altar' ? 'Defiende el altar hasta que acabe el tiempo' : 'Las losas que parpadean van a arder: muévete a las oscuras'; }
      else if (S.ph === OPEN && S.doors.some(d => d)) tip = S.runs < 2 && S.fl === 0 && S.step < 3 ? 'Párate en una puerta para pasar: el letrero dice qué hay detrás' : '';
      else if (S.ph === FIGHT && S.runs < 2 && S.fl === 0 && S.step < 3) tip = 'Rueda para esquivar: mientras ruedas nada te lastima';
      if (html) A.tipHtml(html); else A.tip(tip);
    },
    endView(d) {
      const r = A.rec('calabozo'), mode = d.mode === 'coop' ? 'coop' : 'solo', old = r[mode] || (r[mode] = { d: -1, fl: 0, step: 0, w: 0, t: 0, m: {} }), depth = d.win ? 999 : d.fl * 10 + d.step;
      let rec = false; r.n = (r.n || 0) + 1;
      if (depth > old.d) { rec = old.d >= 0 && !d.win; old.d = depth; old.fl = d.fl; old.step = d.step; }
      if (d.win) { old.w = (old.w || 0) + 1; if (!old.t || d.t < old.t) { rec = true; old.t = d.t; } old.m = old.m || {}; old.m[d.diff] = 1; }
      A.saveRec(); lastSheet = ''; tagSet([]);
      const head = `<div class="a"><div class="calSt one"><span>Tiempo</span><b>${A.clock(d.t)}</b><span>Salas superadas</span><b>${d.rooms}</b><span>Jefes vencidos</span><b>${d.bosses} de 3</b><span>Monedas ganadas</span><b>${d.coins}</b>${d.win && MEDAL[d.diff] ? '<span>Medalla</span><b>' + MEDAL[d.diff] + ' (' + DFN[d.diff] + ')</b>' : ''}</div></div><div class="b">`;
      return { title: d.win ? '¡Vencieron al calabozo!' : 'El calabozo ganó esta vez', sub: d.win ? 'Tres pisos, tres jefes y ni un rasguño… bueno, casi' : 'Llegaste al ' + whereTxt(d.fl, d.step) + ' · ' + FL[d.fl].name, rows: [['', '<div class="calEnd">' + head + stHtml(d) + '</div>']], rec, win: !!d.win };
    },
    pack() {
      const r = S.room, tr = S.tr;
      return [S.ser, S.fl, S.step, S.ph, r2(S.rt), S.coins, S.keys, [TY.indexOf(r.type), r.sub, r.tpl, r.flip, r.seed], S.doors.map(d => d ? [TY.indexOf(d.t), d.open ? 1 : 0, d.lock ? 1 : 0] : 0), S.dsel, Math.round(S.dcd * 10), S.path, S.wave, S.waves,
        S.pk.map(p => [p.id, p.k, Math.round(p.x * 20), Math.round(p.z * 20), p.v]), S.pud.map(p => [Math.round(p.x * 20), Math.round(p.z * 20), Math.round(p.r * 10), Math.round(p.t * 10)]),
        A.mobs.filter(m => m.alive && (m.d.big || m.d.ai === 'shield')).map(m => [m.id, Math.round(m.ang * 100), Math.round((m.jump || 0) * 20), m.p2 ? 1 : 0, m.shv || 0]),
        tr ? [tr.sub, Math.ceil(tr.T), tr.t0, tr.got, tr.need, tr.done, tr.seal, tr.prog.map(v => Math.round(v * 10)), tr.gate, tr.press, tr.st ? tr.st.cx : 0] : 0,
        S.shop ? S.shop.map(it => [SHK.indexOf(it.k), it.r || 0, it.p, it.sold]) : 0, S.fo || 0, S.won ? 1 : 0];
    },
    unpack(a) {
      if (a[0] !== S.ser || a[1] !== S.fl) {
        if (a[1] !== S.fl) { S.fl = a[1]; loadFloor(); }
        const rd = a[7]; S.ser = a[0]; S.room = { type: TY[rd[0]], sub: rd[1], tpl: rd[2], flip: rd[3], seed: rd[4] }; S.tr = null; S.rt = a[4]; shopKey = tileKey = trapKey = ''; doorKey = '';
        for (const w of V.warn) { w.on = false; w.g.visible = false; } for (const w of V.wv) w.m.visible = false; V.wv.length = 0;
        buildRoom();
      }
      S.step = a[2]; S.ph = a[3]; if (Math.abs(S.rt - a[4]) > .2) S.rt = a[4]; S.coins = a[5]; S.keys = a[6];
      const dk = JSON.stringify(a[8]); S.doors = a[8].map(d => d ? { t: TY[d[0]], open: d[1], lock: d[2] } : null); if (dk !== doorKey) { doorKey = dk; syncDoors(); }
      S.dsel = a[9]; S.dcd = a[10] / 10; S.path = a[11]; S.wave = a[12]; S.waves = a[13];
      S.pk = a[14].map(p => ({ id: p[0], k: p[1], x: p[2] / 20, z: p[3] / 20, v: p[4] })); S.pud = a[15].map(p => ({ x: p[0] / 20, z: p[1] / 20, r: p[2] / 10, t: p[3] / 10 }));
      for (const e of a[16]) { const m = A.get(e[0]); if (m && m.kind === 'mob') { m.ha = e[1] / 100; m.jump = e[2] / 20; if (!!e[3] !== !!m.p2) { m.p2 = e[3]; m.sc = m.sc0 * (e[3] ? 1.12 : 1); } if (m.shm) m.shv = e[4]; } }
      const t = a[17];
      if (t) { const g0 = S.tr ? S.tr.gate.join('') : ''; S.tr = { sub: t[0], T: t[1], t0: t[2], got: t[3], need: t[4], done: t[5], seal: t[6], prog: t[7].map(v => v / 10), gate: t[8], press: t[9] }; if (g0 !== t[8].join('')) gates(); if (t[10]) { const st = A.things.find(x => x.type === 'st' && x.alive); if (st && st.cx !== t[10]) moveThing(st, t[10], st.cz); } }
      else S.tr = null;
      S.shop = a[18] ? a[18].map(it => ({ k: SHK[it[0]], r: it[1], p: it[2], sold: it[3] })) : null; S.fo = a[19] || null; S.won = a[20];
    },
    packHero: h => [h.max, h.down ? 1 : 0, Math.round(Math.max(0, h.q) * 10), Math.round(Math.max(0, h.e) * 10), Math.round(Math.max(0, h.ds) * 10), h.gl, Math.round(Math.max(0, h.insp) * 10), Math.round(h.rev * 10), h.fenT > 0 ? 1 : 0, h.rs, h.pkL ? h.pkL.map(k => RKK.indexOf(k)) : 0, h.pkG, h.pkN, Math.ceil(h.pkT || 0)],
    unpackHero(h, a, i) {
      h.max = a[i]; h.down = a[i + 1]; h.q = a[i + 2] / 10; h.e = a[i + 3] / 10; if (!(h === A.my && (h.rollT > 0 || a[i + 4] === 0 && A.t - h.rollAt < .6))) h.ds = a[i + 4] / 10; h.gl = a[i + 5]; h.insp = a[i + 6] / 10; h.rev = a[i + 7] / 10; h.fenT = a[i + 8];
      const p = a[i + 9]; if (p !== h.rs) { h.rs = p; h.rk = {}; RKK.forEach((k, j) => { if (+p[j]) h.rk[k] = +p[j]; }); }
      h.pkL = a[i + 10] ? a[i + 10].map(j => RKK[j]) : null; h.pkG = a[i + 11]; h.pkN = a[i + 12]; h.pkT = a[i + 13];
    },
    // for the tests: jump to a kind of room, hand out a relic, look inside
    test: {
      S: () => S, R: () => R, V: () => V, TPL, SPECIAL, TRIALS, MOB, RK, RKK, ROSTER, FL, plan, TY, PED, SLOT, tileOn, tileAt, spikeUp, jetOn, onDoor, price,
      go(type, sub, fl, step) { if (fl !== undefined && fl !== S.fl) { S.fl = fl; S.path = []; loadFloor(); } if (step !== undefined) S.step = step; const r = mkRoom(type, sub); enter(r); return r; },
      room(r) { enter(r); }, relic(i, k) { giveRelic(A.heroes[i], k); }, spawn: (k, x, z) => spawnMob(k, x, z), give(c, k) { S.coins += c || 0; S.keys += k || 0; }, clearRoom() { for (const m of A.mobs.slice()) if (m.alive) A.hurt(m, 1e6, { own: A.heroes[0].id }); }
    }
  });
  A.short.calabozo = 'Los dos por el calabozo';
})();
