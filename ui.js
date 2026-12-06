'use strict';
/* Screen: menus, hero cards, mouse/touch, two keyboards and pads, sound, and the frame loop. */
(() => {
  const $ = s => document.querySelector(s), T = THREE, Wd = G.world, canvas = $('#c');
  G.initWorld(canvas); G.initGame();
  const TW = G.TOWERS, EN = G.ENEMIES, KEYS = Object.keys(TW), HERO = G.HERO;
  const coin = '<i class="coin"></i>', HCOL = ['#4f8dff', '#ff5fa2'];

  const list = [];
  for (const k of KEYS) for (let lv = 1; lv <= 3; lv++) list.push({ key: `t_${k}_${lv}`, obj: VOX.TOWER[k](lv) });
  for (const k in EN) list.push({ key: 'e_' + k, obj: EN[k].make() });
  for (let o = 0; o < 3; o++) list.push({ key: 'h_lucho_' + o, obj: VOX.hero(o), zoom: .36, cy: .2 }, { key: 'h_yorka_' + o, obj: VOX.yorka(o), zoom: .38, cy: .18 });
  const OUTFIT = { lucho: ['Playera negra', 'Camisa azul', 'Traje'], yorka: ['Top negro', 'Vestido rojo', 'Chamarra de mezclilla'] }, hth = k => TH['h_' + k + '_' + (G.outfits[k] || 0)];
  const TH = G.makeThumbs(list);

  /* ---------- sound (all synthesised) ---------- */
  const AU = { ctx: null, on: true, last: {}, master: null };
  let nbuf;
  function tone(f0, f1, dur, type = 'sine', vol = .2, delay = 0) { const c = AU.ctx, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g).connect(AU.master); o.start(t); o.stop(t + dur + .02); }
  function noise(dur, vol = .2, freq = 1200, delay = 0) { const c = AU.ctx; if (!nbuf) { nbuf = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = nbuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(), t = c.currentTime + delay; s.buffer = nbuf; f.type = 'lowpass'; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f).connect(g).connect(AU.master); s.start(t); s.stop(t + dur + .02); }
  const arp = (fs, type, vol, gap, dur = .14) => fs.forEach((f, i) => tone(f, f, dur, type, vol, i * gap));
  const SFX = {
    arrow() { noise(.06, .07, 5000); tone(900, 500, .06, 'triangle', .04); }, bolt() { noise(.12, .13, 2500); tone(300, 120, .14, 'sawtooth', .06); },
    cannon() { noise(.2, .28, 500); tone(160, 50, .2, 'sine', .28); }, boom() { noise(.3, .28, 800); tone(110, 40, .3, 'sine', .22); },
    frost() { tone(1200, 2000, .18, 'sine', .045); tone(1800, 2600, .2, 'sine', .03, .04); }, zap() { tone(1400, 200, .12, 'sawtooth', .06); noise(.08, .07, 6000); },
    coin() { tone(1300, 1300, .05, 'square', .03); tone(1900, 1900, .08, 'square', .03, .05); }, coinhit() { tone(2200, 1800, .05, 'triangle', .035); },
    star() { tone(1600, 2400, .09, 'sine', .04); }, starhit() { tone(2600, 3200, .06, 'sine', .03); },
    die() { tone(420, 140, .12, 'square', .05); }, bossdie() { noise(.8, .35, 500); tone(200, 40, .8, 'sawtooth', .2); arp([523, 659, 784, 1047], 'triangle', .12, .1); },
    leak() { tone(180, 90, .35, 'sawtooth', .2); tone(120, 60, .35, 'square', .1, .05); }, build() { noise(.08, .15, 900); tone(260, 520, .12, 'triangle', .13, .03); },
    upgrade() { arp([523, 659, 784, 1047], 'triangle', .12, .06); }, sell() { tone(700, 350, .15, 'triangle', .11); tone(1500, 1500, .06, 'square', .04, .1); },
    wave() { tone(196, 196, .3, 'sawtooth', .09); tone(294, 294, .5, 'sawtooth', .09, .25); }, clear() { arp([659, 784, 988], 'triangle', .1, .09); },
    win() { arp([523, 659, 784, 1047, 784, 1047, 1319], 'triangle', .14, .13, .22); }, lose() { arp([392, 330, 262, 196], 'sawtooth', .12, .22, .3); }, crash() { noise(1.2, .4, 300); arp([880, 698, 554, 440, 349, 277, 220, 165], 'sawtooth', .13, .09, .2); },
    roar() { noise(.7, .3, 300); tone(90, 55, .7, 'sawtooth', .22); }, charge() { noise(.5, .3, 400); tone(140, 70, .45, 'square', .14); tone(70, 50, .5, 'sawtooth', .12, .1); },
    heal() { tone(600, 900, .25, 'sine', .05); }, level() { arp([523, 784, 1047, 1319], 'square', .06, .07); },
    hurt() { tone(220, 160, .08, 'square', .06); }, ko() { arp([330, 247, 165], 'square', .09, .14, .2); }, throw() { noise(.15, .1, 700); }, stun() { noise(.15, .2, 600); tone(500, 200, .2, 'square', .05); },
    rain() { arp([1047, 1319, 1568, 2093, 1568, 2093], 'square', .045, .05); }, rally() { arp([392, 523, 659, 784], 'triangle', .09, .1, .2); },
    slam() { noise(.4, .35, 350); tone(120, 40, .35, 'sine', .3); }, freeze() { arp([2093, 1568, 2637, 2093], 'sine', .06, .05, .3); noise(.4, .08, 7000); },
    combo() { arp([784, 988, 1319], 'triangle', .08, .05, .12); },
    move() { tone(700, 900, .05, 'sine', .04); }, click() { tone(600, 600, .04, 'triangle', .07); }, error() { tone(160, 120, .15, 'square', .07); }
  };
  G.sfx = n => { if (!AU.ctx || !AU.on || !SFX[n]) return; const now = AU.ctx.currentTime; if (now - (AU.last[n] || 0) < .06) return; AU.last[n] = now; try { SFX[n](); } catch (e) { } };
  function audioInit() {
    if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; }
    try {
      const C = window.AudioContext || window.webkitAudioContext, c = AU.ctx = new C(); AU.master = c.createGain(); AU.master.gain.value = AU.on ? .5 : 0; AU.master.connect(c.destination);
      const mg = c.createGain(); mg.gain.value = .07; mg.connect(AU.master);
      const sc = [0, 2, 4, 7, 9, 12, 14, 16], seq = [0, 2, 4, 2, 5, 4, 2, 1, 0, 2, 4, 5, 7, 5, 4, 2, 3, 4, 5, 4, 7, 5, 4, 2, 0, 1, 2, 4, 2, 1, 0, -1], bass = [0, 0, -5, -3]; let step = 0, next = c.currentTime + .3;
      const note = (f, t, d, type, v) => { const o = c.createOscillator(), e = c.createGain(); o.type = type; o.frequency.value = f; e.gain.setValueAtTime(.0001, t); e.gain.linearRampToValueAtTime(v, t + .02); e.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(e).connect(mg); o.start(t); o.stop(t + d + .02); };
      setInterval(() => { if (!AU.on || c.state !== 'running' || G.S.paused) { next = c.currentTime + .1; return; } while (next < c.currentTime + .35) { const s = seq[step % seq.length]; if (s >= 0) note(261.63 * Math.pow(2, sc[s] / 12), next, .34, 'triangle', 1); if (step % 8 === 0) note(130.81 * Math.pow(2, bass[(step / 8 | 0) % 4] / 12), next, 1.9, 'sine', 1.2); step++; next += .27; } }, 100);
    } catch (e) { }
  }

  /* ---------- controls per player ---------- */
  // e.code keys, so they work the same on Spanish and English keyboards.
  const CTRL = {
    solo: { up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], ab: ['KeyQ', 'KeyE'], act: ['KeyF'], cycle: ['KeyR'], pick: ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6'], label: { ab: ['Q', 'E'], act: 'F', cycle: 'R', move: 'WASD o flechas', pick: '1 a 6' } },
    p0: { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], ab: ['KeyQ', 'KeyE'], act: ['KeyF'], cycle: ['KeyR'], pick: ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6'], label: { ab: ['Q', 'E'], act: 'F', cycle: 'R', move: 'W A S D', pick: '1 a 6' } },
    p1: { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], ab: ['KeyK', 'KeyL'], act: ['Period', 'Enter', 'NumpadEnter'], cycle: ['Comma'], pick: ['Numpad1', 'Numpad2', 'Numpad3', 'Numpad4', 'Numpad5', 'Numpad6'], label: { ab: ['K', 'L'], act: '.', cycle: ',', move: 'Flechas', pick: 'Numpad 1 a 6' } }
  };
  const ctrlOf = h => G.S.online ? (h.idx === G.NET.me ? CTRL.solo : null) : G.S.coop ? CTRL['p' + h.idx] : CTRL.solo;
  const Net = G.Net, isGuestGame = () => Net.role === 'guest' && G.S.mirror, isHostGame = () => Net.role === 'host' && G.S.online;

  /* ---------- selection state (mouse / touch) ---------- */
  const sel = { build: null, tower: null, aim: null, ghost: null, hero: 0 };
  const activeHero = () => G.S.online ? G.heroes[G.NET.me] : G.heroes[Math.min(sel.hero, G.heroes.length - 1)];
  const btns = {}, bar = $('#bar'), tip = $('#tip'), tp = $('#tp');
  const maxed = k => TW[k].max && G.towers.filter(t => t.type === k).length >= TW[k].max;
  function tipFor(k) {
    const d = TW[k]; let st = d.income ? `Oro por oleada ${d.income[0]}` : `Daño ${d.dmg[0]} · Alcance ${d.range[0]} · ${(1 / d.rate[0]).toFixed(1)} disparos/s`;
    return `<b>${d.name}</b> ${coin} ${G.cost(k)}<br><span>${d.desc}<br>${st}</span>`;
  }
  function showTip(html) { tip.innerHTML = html || ''; tip.classList.toggle('hidden', !html); }
  KEYS.forEach((k, i) => {
    const b = document.createElement('button'); b.className = 'tb'; b.id = 'tb-' + k; b.setAttribute('aria-label', `${TW[k].name}, ${TW[k].cost} de oro`);
    b.innerHTML = `<kbd>${i + 1}</kbd><span class="dots"><b style="background:${HCOL[0]}"></b><b style="background:${HCOL[1]}"></b></span><img alt="" src="${TH['t_' + k + '_1']}"><span>${coin}<em class="cst" style="font-style:normal">${TW[k].cost}</em></span>`;
    b.onclick = () => { G.sfx('click'); selectBuild(sel.build === k ? null : k); };
    b.onmouseenter = () => { if (!sel.build) showTip(tipFor(k)); }; b.onmouseleave = () => { if (!sel.build) showTip(''); };
    bar.appendChild(b); btns[k] = b;
  });
  function refreshCosts() { for (const k of KEYS) { const c = G.cost(k), e = btns[k].querySelector('.cst'); e.textContent = c; e.parentNode.classList.toggle('sale', c < TW[k].cost); } lastGold = -1; if (sel.build) showTip(tipFor(sel.build)); }
  function terr() { if (!G.terr) return; const S = G.S; G.showTerritory('N', !!S.coop && (sel.build && sel.hero === 0 || !!(G.heroes[0] && G.heroes[0].sel && G.heroes[0].kb))); G.showTerritory('S', !!S.coop && (sel.build && sel.hero === 1 || !!(G.heroes[1] && G.heroes[1].sel && G.heroes[1].kb))); }
  function selectBuild(k) {
    sel.build = k; sel.ghost = null; sel.tower = null; setAim(null); tp.classList.add('hidden');
    for (const x of KEYS) btns[x].classList.toggle('sel', x === k);
    G.setGhost('m', null); G.hideRing(); showTip(k ? tipFor(k) : ''); terr();
  }
  function selectTower(t) {
    sel.build = null; sel.tower = t; setAim(null); for (const x of KEYS) btns[x].classList.remove('sel'); G.setGhost('m', null); showTip(''); terr();
    if (!t) { tp.classList.add('hidden'); G.hideRing(); return; }
    if (t.def.range) G.showRing(t.x, t.z, t.def.range[t.lv], 0xffffff); else G.hideRing();
    fillPanel();
  }
  function setAim(a) {
    document.querySelectorAll('.abil').forEach(b => b.classList.remove('aim')); sel.aim = a; G.aimDisc.visible = false;
    if (!a) return; const h = G.heroes[a.h], ab = h.def.ab[a.i];
    sel.build = null; sel.tower = null; tp.classList.add('hidden'); G.setGhost('m', null); G.hideRing(); for (const x of KEYS) btns[x].classList.remove('sel');
    cards[a.h].ab[a.i].classList.add('aim'); G.aimDisc.scale.setScalar(ab.aim); G.aimDisc.material.color.set(a.i === 0 && h.key === 'yorka' ? 0x9fe3ff : 0xffc83d);
    showTip(`<b>${ab.name}</b><br><span>Toca el lugar donde quieres usarla.</span>`);
  }
  function fillPanel() {
    const t = sel.tower; if (!t) return; const d = t.def, lv = t.lv, nx = lv < 2 ? lv + 1 : -1, row = (a, v, n) => `<dt>${a}</dt><dd>${v}${n !== undefined && nx >= 0 && n !== v ? ` <em>→ ${n}</em>` : ''}</dd>`;
    $('#tpImg').src = TH[`t_${t.type}_${lv + 1}`]; $('#tpName').textContent = d.name; $('#tpLv').textContent = '★'.repeat(lv + 1) + '☆'.repeat(2 - lv); $('#tpDesc').textContent = d.desc;
    let h = '';
    if (d.income) h = row('Oro por oleada', d.income[lv], d.income[nx]) + row('Ha generado', t.earned);
    else {
      h = row('Daño', d.dmg[lv], d.dmg[nx]) + row('Alcance', d.range[lv], d.range[nx]) + row('Disparos/s', (1 / d.rate[lv]).toFixed(1), nx >= 0 ? (1 / d.rate[nx]).toFixed(1) : undefined);
      if (d.splash) h += row('Área', d.splash[lv], d.splash[nx]); if (d.slow) h += row('Frena', d.slow[lv] * 100 + '%', nx >= 0 ? d.slow[nx] * 100 + '%' : undefined); if (d.chain) h += row('Saltos', d.chain[lv], d.chain[nx]);
      h += row('Bajas', t.kills);
    }
    $('#tpStats').innerHTML = h;
    const c = G.upgradeCost(t), up = $('#tpUp'); up.innerHTML = c ? `Mejorar ${coin} ${c}` : 'Nivel máximo'; up.disabled = !c || G.S.gold < c;
    $('#tpSell').innerHTML = `Vender +${G.sellValue(t)}`; tp.classList.remove('hidden');
  }
  $('#tpUp').onclick = () => { const t = sel.tower; if (t && G.upgrade(t)) selectTower(t); else G.sfx('error'); };
  $('#tpSell').onclick = () => { if (sel.tower) { G.sell(sel.tower); selectTower(null); } };
  $('#tpX').onclick = () => selectTower(null);

  /* ---------- hero cards ---------- */
  const ICON = {
    rain: '<svg viewBox="0 0 34 34"><g fill="#ffc83d" stroke="#a86a00" stroke-width="1.4"><circle cx="9" cy="8" r="4.5"/><circle cx="24" cy="13" r="5.5"/><circle cx="12" cy="24" r="6"/></g><path d="M9 14v4M24 20v5M17 3v3" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".7"/></svg>',
    slam: '<svg viewBox="0 0 34 34"><path d="M5 26h24" stroke="#c8b27a" stroke-width="3" stroke-linecap="round"/><path d="M11 22c0-6 3-10 6-10s6 4 6 10" fill="#ffb84a" stroke="#a8641a" stroke-width="1.4"/><path d="M8 12 5 8M26 12l3-4M17 8V4" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/><path d="M3 30c4-2 8-2 14-2s10 0 14 2" stroke="#ffb84a" stroke-width="2" fill="none"/></svg>',
    freeze: '<svg viewBox="0 0 34 34"><g stroke="#bfeeff" stroke-width="2.6" stroke-linecap="round"><path d="M17 3v28M4.9 10l24.2 14M4.9 24l24.2-14"/></g><g stroke="#5cc3f2" stroke-width="2" stroke-linecap="round" fill="none"><path d="M13 6l4 3 4-3M13 28l4-3 4 3"/></g><circle cx="17" cy="17" r="3.5" fill="#fff"/></svg>',
    inspire: '<svg viewBox="0 0 34 34"><path d="M17 29 6 18a6.3 6.3 0 0 1 9-9l2 2 2-2a6.3 6.3 0 0 1 9 9z" fill="#ff6fae" stroke="#b8336f" stroke-width="1.4"/><path d="M26 4v6M23 7h6M6 4v4M4 6h4" stroke="#ffc83d" stroke-width="2" stroke-linecap="round"/></svg>'
  };
  let cards = [];
  function buildCards() {
    document.querySelectorAll('.hcard').forEach(c => c.remove()); cards = [];
    const bottom = $('#bottom'), co = G.S.coop;
    G.heroes.forEach((h, i) => {
      const mine = !G.S.online || i === G.NET.me, c = ctrlOf(h) || CTRL.solo, el = document.createElement('div'); el.className = 'hcard glass' + (mine ? '' : ' other'); el.style.setProperty('--hc', HCOL[i]);
      el.innerHTML = `<button class="por" aria-label="${co ? 'Mover a ' + h.name + ' con el mouse' : h.name}"><img alt="" src="${hth(h.key)}"></button>
        <div class="hInfo"><b><em style="font-style:normal">${h.name}</em><span>Nv 1</span></b><div class="bar"><i></i></div><div class="bar xp"><i></i></div><small>${G.S.online ? (mine ? 'Tú · ' : 'Pareja · ') : h.def.role + ' · '}${co ? G.map.halfNames[i] : ''}</small></div>` +
        h.def.ab.map((ab, k) => `<button class="abil" aria-label="${ab.name}" title="${ab.name}${mine ? ' (' + c.label.ab[k] + ')' : ''}: ${ab.desc}"><kbd>${mine ? c.label.ab[k] : ''}</kbd>${ICON[ab.id]}<i></i><em></em></button>`).join('');
      if (i === 0) bottom.insertBefore(el, bar); else bottom.appendChild(el);
      const card = { el, h, hp: el.querySelector('.bar i'), xp: el.querySelector('.xp i'), lv: el.querySelector('.hInfo b span'), ab: [...el.querySelectorAll('.abil')] };
      card.cdI = card.ab.map(b => b.querySelector('i')); card.cdE = card.ab.map(b => b.querySelector('em'));
      el.querySelector('.por').onclick = () => { if (!co || G.S.online) return; sel.hero = i; G.sfx('click'); markActive(); if (sel.build) selectBuild(sel.build); };
      card.ab.forEach((b, k) => b.onclick = () => abilityFromUi(i, k));
      cards.push(card);
    });
    markActive();
  }
  function markActive() { cards.forEach((c, i) => c.el.classList.toggle('active', G.S.coop && !G.S.online && i === sel.hero)); }
  function abilityFromUi(i, k) {
    const h = G.heroes[i]; if (G.S.online && i !== G.NET.me) return; if (!h || h.cds[k] > 0 || h.ko > 0) return G.sfx('error');
    if (h.def.ab[k].aim) { if (sel.aim && sel.aim.h === i && sel.aim.i === k) { setAim(null); showTip(''); } else { G.sfx('click'); setAim({ h: i, i: k }); } return; }
    if (!G.useAbility(h, k)) G.sfx('error');
  }

  /* ---------- messages from the game ---------- */
  const floats = $('#floats'), v3 = new T.Vector3();
  G.ui = {
    market(m) {
      const box = $('#mkt'), on = !!(G.S.map && G.S.map.market); box.classList.toggle('hidden', !on); box.className = (on ? '' : 'hidden ') + m.key;
      box.firstChild.textContent = 'Mercado: ' + m.name + (m.key === 'bull' || m.key === 'bubble' ? ' ▲' : m.key === 'flat' ? '' : ' ▼'); box.lastChild.textContent = m.desc;
      $('#tint').classList.toggle('on', m.key === 'crash'); refreshCosts(); if (sel.tower) fillPanel();
      if (m.key === 'crash') G.sfx('crash');
    },
    toast(text, cls = '') { const b = $('#toasts'); while (b.childElementCount > 2) b.firstChild.remove(); const el = document.createElement('div'); el.className = 'toast glass ' + cls; el.textContent = text; b.appendChild(el); setTimeout(() => el.remove(), 3100); },
    float(text, x, y, z, cls) { if (floats.childElementCount > 26) return; v3.set(x, y, z).project(G.camera); const r = canvas.getBoundingClientRect(), el = document.createElement('div'); el.className = 'float ' + cls; el.textContent = text; el.style.left = (v3.x + 1) / 2 * r.width + 'px'; el.style.top = (1 - v3.y) / 2 * r.height + 'px'; floats.appendChild(el); setTimeout(() => el.remove(), 1000); },
    banner(a, b) { const el = $('#banner'); el.firstChild.textContent = a; el.lastChild.textContent = b || ''; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); },
    newEnemy(k) { const b = $('#cards'); while (b.childElementCount > 1) b.firstChild.remove(); const el = document.createElement('div'); el.className = 'ecard glass'; el.innerHTML = `<img alt="" src="${TH['e_' + k]}"><div><small>${EN[k].boss ? 'Jefe' : 'Enemigo nuevo'}</small><b>${EN[k].name}</b><p>${EN[k].desc}</p></div>`; b.appendChild(el); setTimeout(() => el.remove(), 7100); },
    end(win) {
      const S = G.S; selectBuild(null);
      $('#endT').textContent = win ? '¡Castillo a salvo!' : 'El castillo cayó';
      $('#endP').textContent = win ? `Superaron las ${S.maxW || 20} oleadas en ${S.diff.name.toLowerCase()} con ${S.lives} vidas.` : `Resistieron hasta la oleada ${S.wave} en ${S.diff.name.toLowerCase()}.`;
      let h = `<dt>Enemigos derrotados</dt><dd>${S.kills}</dd><dt>Oro ganado</dt><dd>${S.earned}</dd><dt>Torres en pie</dt><dd>${G.towers.length}</dd>`;
      for (const o of G.heroes) h += `<dt>${o.name}: nivel y bajas</dt><dd>${o.lv} · ${o.kills}</dd>`;
      if (S.coop) h += `<dt>Combos en pareja</dt><dd>${G.heroes.reduce((a, o) => a + o.combos, 0)}</dd>`;
      $('#endS').innerHTML = h;
      $('#btnEndless').classList.toggle('hidden', !win); $('#btnAgain').textContent = isGuestGame() ? 'Pedir otra partida' : 'Jugar otra vez'; $('#btnEndMenu').textContent = isGuestGame() ? 'Salir de la sala' : G.S.online ? 'Volver a la sala' : 'Salir al menú';
      setTimeout(() => { if (G.S.mode !== 'play') $('#end').classList.remove('hidden'); }, win ? 900 : 600);
    }
  };

  /* ---------- menus ---------- */
  let diff = 'normal', coop = false, online = false, heroPick = 'lucho', mapKey = 'valle', rules = { gold: 0, lives: 'normal', waves: 20 };
  const lobby = { msg: '', err: '', hostHero: 'lucho' };
  try { const m = JSON.parse(localStorage.getItem('toros-osos-menu') || '{}'); if (m.diff) diff = m.diff; if (m.coop) coop = true; if (m.hero) heroPick = m.hero; if (m.map && G.MAPS[m.map]) mapKey = m.map; if (m.outfits) Object.assign(G.outfits, m.outfits); if (m.rules) Object.assign(rules, m.rules); } catch (e) { }
  const saveMenu = () => { try { localStorage.setItem('toros-osos-menu', JSON.stringify({ diff, coop, hero: heroPick, map: mapKey, outfits: G.outfits, rules })); } catch (e) { } };
  if (mapKey !== 'valle' || G.outfits.lucho || G.outfits.yorka) { if (mapKey !== G.map.key) G.loadMap(mapKey); else G.toMenu(); }
  const ctlList = c => [`<kbd>${c.label.move}</kbd> caminar`, `<kbd>${c.label.pick}</kbd> o <kbd>${c.label.cycle}</kbd> elegir torre`, `<kbd>${c.label.act}</kbd> construir o mejorar la torre de enfrente`, `<kbd>${c.label.ab[0]}</kbd> <kbd>${c.label.ab[1]}</kbd> habilidades`];
  const RULES = [['gold', 'Oro inicial', [[0, 'Normal'], [300, '+300'], [1000, '+1000']]], ['lives', 'Vidas', [['normal', 'Normales'], ['double', 'El doble'], ['one', 'Solo una']]], ['waves', 'Oleadas', [[10, '10'], [20, '20'], [0, 'Sin fin']]]];
  const ro = () => online && Net.role === 'guest';
  function drawMenu() {
    $('#mSolo').classList.toggle('on', !coop); $('#mCoop').classList.toggle('on', coop && !online); $('#mOnline').classList.toggle('on', online);
    const mp = $('#maps'); mp.innerHTML = '';
    for (const k in G.MAPS) { const m = G.MAPS[k], b = document.createElement('button'); b.className = k === mapKey ? 'on' : ''; b.disabled = ro() && k !== mapKey; b.innerHTML = `${m.name}<small>${m.tag}<i>${'★'.repeat(m.stars)}</i></small>`; b.onclick = () => { if (k === mapKey || ro()) return; mapKey = k; G.sfx('click'); G.loadMap(k); saveMenu(); drawMenu(); }; mp.appendChild(b); }
    const rl = $('#rules'); rl.innerHTML = '';
    for (const [key, label, opts] of RULES) { const row = document.createElement('div'); row.className = 'rrow'; row.innerHTML = `<span>${label}</span>`; for (const [v, t] of opts) { const b = document.createElement('button'); b.textContent = t; b.className = rules[key] === v ? 'on' : ''; b.disabled = ro() && rules[key] !== v; b.onclick = () => { if (ro()) return; rules[key] = v; G.sfx('click'); saveMenu(); drawMenu(); }; row.appendChild(b); } rl.appendChild(row); }
    drawOnline();
    $('#mapDesc').textContent = G.MAPS[mapKey].desc;
    const pk = $('#pick'); pk.className = 'pick' + (coop ? ' both' : ''); pk.innerHTML = '';
    for (const [i, k] of [[0, 'lucho'], [1, 'yorka']]) {
      const d = HERO[k], wrap = document.createElement('div'), b = document.createElement('button'), of = document.createElement('button'); wrap.className = 'pc'; b.style.setProperty('--hc', HCOL[i]); b.className = (!coop || online) && heroPick === k ? 'on' : '';
      const mineO = !online || heroPick === k; of.disabled = !mineO;
      b.innerHTML = `<img alt="" src="${hth(k)}"><span><b>${d.name}</b><small>${online ? (heroPick === k ? '<b style="color:var(--gold);display:inline">Tú</b> · ' : 'Tu pareja · ') : ''}${d.role}: ${k === 'lucho' ? 'monedas y golpes' : 'hielo y apoyo'}${coop ? '<br>construye en el ' + G.MAPS[mapKey].halfNames[i] : ''}</small></span>`;
      b.onclick = () => { if ((coop && !online) || ro()) return; heroPick = k; G.sfx('click'); saveMenu(); drawMenu(); };
      of.className = 'of'; of.innerHTML = `Atuendo: <b>${OUTFIT[k][G.outfits[k] || 0]}</b> ›`; of.setAttribute('aria-label', 'Cambiar atuendo de ' + d.name);
      of.onclick = () => { if (!mineO) return; G.outfits[k] = ((G.outfits[k] || 0) + 1) % 3; G.sfx('click'); G.toMenu(); saveMenu(); if (online && Net.role === 'guest') Net.send({ t: 'outfit', hero: k, o: G.outfits[k] }); drawMenu(); };
      wrap.append(b, of); pk.appendChild(wrap);
    }
    const dv = $('#diff'); dv.innerHTML = '';
    for (const k in G.DIFF) { const b = document.createElement('button'), best = G.best(coop, k); b.className = k === diff ? 'on' : ''; b.disabled = ro() && k !== diff; b.innerHTML = `${G.DIFF[k].name}<small>${best ? 'Récord: oleada ' + best : G.DIFF[k].lives + ' vidas'}</small>`; b.onclick = () => { if (ro()) return; diff = k; drawMenu(); }; dv.appendChild(b); }
    $('#howMenu').innerHTML = online
      ? '<li><b>Cada quien en su casa:</b> uno crea la sala y le pasa el código al otro.</li><li><b>Controles:</b> los de un jugador (<kbd>WASD</kbd>, <kbd>Q</kbd> <kbd>E</kbd>, <kbd>F</kbd>) o mouse y dedo.</li><li><b>El anfitrión</b> elige mapa, dificultad y reglas.</li>'
      : coop
      ? '<li><b>Lucho:</b> <kbd>WASD</kbd>, <kbd>F</kbd> construye, <kbd>Q</kbd> <kbd>E</kbd> habilidades.</li><li><b>Yorka:</b> <kbd>flechas</kbd>, <kbd>.</kbd> construye, <kbd>K</kbd> <kbd>L</kbd> habilidades.</li><li><b>Mandos:</b> si conectan uno, juega Yorka; con dos, cada quien el suyo.</li>'
      : '<li><b>Construir:</b> elige una torre abajo y toca un espacio libre.</li><li><b>Héroe:</b> toca el suelo o usa <kbd>WASD</kbd>. Ataca solo.</li><li><b>Cámara:</b> arrastra para moverte, rueda o pellizco para acercar.</li>';
  }
  $('#mSolo').onclick = () => { if (Net.role) Net.leave(); coop = false; online = false; G.sfx('click'); drawMenu(); };
  $('#mCoop').onclick = () => { if (Net.role) Net.leave(); coop = true; online = false; G.sfx('click'); drawMenu(); };
  $('#mOnline').onclick = () => { coop = true; online = true; lobby.err = ''; G.sfx('click'); drawMenu(); };

  /* ---------- online lobby ---------- */
  const other = k => k === 'lucho' ? 'yorka' : 'lucho';
  function drawOnline() {
    $('#online').classList.toggle('hidden', !online);
    const inRoom = !!Net.role, play = $('#btnPlay');
    $('#onStart').classList.toggle('hidden', inRoom); $('#onRoom').classList.toggle('hidden', !inRoom);
    $('#onErr').textContent = lobby.err; $('#onErr').classList.toggle('hidden', !lobby.err);
    $('#roomCode').textContent = Net.code || '····';
    $('#onStatus').textContent = !inRoom ? '' : Net.role === 'host' ? (Net.connected ? '¡' + HERO[other(heroPick)].name + ' está en la sala! Elijan y presiona Jugar.' : Net.code ? 'Pásale este código a tu pareja. Esperando a que entre…' : 'Creando la sala…') : (Net.connected ? 'Conectados. El anfitrión elige el mapa y empieza la partida.' : 'Entrando a la sala ' + (Net.code || '') + '…');
    $('#lblHost').textContent = Net.role === 'guest' ? 'Te uniste a la sala' : 'Tu sala';
    play.classList.toggle('hidden', online && Net.role === 'guest');
    play.disabled = online && !(Net.role === 'host' && Net.connected);
    play.textContent = online ? (Net.role === 'host' && Net.connected ? 'Jugar con ' + HERO[other(heroPick)].name : 'Jugar en línea') : 'Jugar';
    if (online && Net.role === 'host' && Net.connected) sendLobby();
  }
  const lobbyMsg = () => ({ t: 'lobby', map: mapKey, diff, rules, hostHero: heroPick, outfits: G.outfits });
  let lobbyT = 0; function sendLobby() { clearTimeout(lobbyT); lobbyT = setTimeout(() => Net.send(lobbyMsg()), 60); }
  $('#btnHost').onclick = () => { audioInit(); lobby.err = ''; Net.host(); drawMenu(); };
  $('#btnJoin').onclick = () => { audioInit(); lobby.err = ''; Net.join($('#inCode').value); drawMenu(); };
  $('#inCode').addEventListener('input', e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); });
  $('#inCode').addEventListener('keydown', e => { if (e.key === 'Enter') { e.stopPropagation(); $('#btnJoin').click(); } });
  $('#btnLeave').onclick = () => { Net.leave(); drawMenu(); };
  $('#btnCopy').onclick = () => { const c = Net.code; if (!c) return; try { navigator.clipboard.writeText(c).then(() => { $('#btnCopy').textContent = '¡Copiado!'; setTimeout(() => $('#btnCopy').textContent = 'Copiar', 1400); }, () => { }); } catch (e) { } };
  Net.on('room', () => drawMenu());
  Net.on('joining', () => drawMenu());
  Net.on('error', msg => { lobby.err = msg; if (G.S.mode !== 'menu') toMenu(); online = true; coop = true; drawMenu(); });
  Net.on('left', () => drawMenu());
  Net.on('joined', d => {
    if (Net.role === 'guest') { Net.send({ t: 'hello', v: 1, hero: heroPick, outfit: G.outfits }); drawMenu(); return; }
    if (d && d.outfit) { const gk = other(heroPick); G.outfits[gk] = d.outfit[gk] || 0; G.toMenu && G.S.mode === 'menu' && G.toMenu(); }
    G.sfx('level');
    if (G.S.mode !== 'menu' && G.S.online) { sendStart(); G.ui.toast(HERO[other(heroPick)].name + ' volvió a la partida', 'good'); }
    else { Net.send(lobbyMsg()); drawMenu(); }
  });
  Net.on('lost', () => {
    if (Net.role === 'host') { if (G.S.mode !== 'menu' && G.S.online) { if (G.S.mode === 'play' && !G.S.paused) setPause(true); G.ui.toast(HERO[other(heroPick)].name + ' se desconectó. Puede volver a entrar con el código ' + Net.code, 'bad'); } drawMenu(); }
    else { const code = Net.code; Net.leave(true); lobby.err = 'Se perdió la conexión con la sala ' + code + '. Puedes volver a entrar con el mismo código.'; $('#inCode').value = code || ''; toMenu(); online = true; coop = true; drawMenu(); }
  });
  Net.on('outfit', d => { G.outfits[d.hero] = d.o; if (G.S.mode === 'menu') { G.toMenu(); drawMenu(); } });
  Net.on('lobby', d => {
    if (d.map !== mapKey) { mapKey = d.map; G.loadMap(mapKey); }
    diff = d.diff; rules = d.rules; heroPick = other(d.hostHero); lobby.hostHero = d.hostHero; G.outfits[d.hostHero] = d.outfits[d.hostHero] || 0;
    if (G.S.mode === 'menu') G.toMenu(); online = true; coop = true; drawMenu();
  });
  Net.on('menu', () => { if (G.S.mode !== 'menu') toMenu(); online = true; coop = true; drawMenu(); });
  Net.on('start', d => startGuest(d));
  Net.on('endless', () => $('#btnEndless').click());
  Net.on('guestCmd', c => {
    if (c.a === 'pause') { pauseLocal(!!c.on); }
    else if (c.a === 'speed') setSpeed(c.s);
    else if (c.a === 'again' && G.S.mode !== 'play') play();
  });
  function sendStart() { Net.send({ t: 'start', map: mapKey, diff, rules, me: 1 - G.NET.me, outfits: G.outfits }); }
  function startGuest(d) {
    audioInit(); online = true; coop = true;
    if (G.map.key !== d.map) { mapKey = d.map; G.loadMap(d.map); }
    const mine = d.me === 0 ? 'lucho' : 'yorka', keep = G.outfits[mine]; Object.assign(G.outfits, d.outfits); G.outfits[mine] = keep;
    G.NET.me = d.me; G.startMirror(d.diff, d.rules); G.S.online = true; diff = d.diff;
    sel.hero = d.me; selectBuild(null); buildCards();
    for (const id of ['#menu', '#end', '#pause', '#coopHelp']) $(id).classList.add('hidden'); $('#hud').classList.remove('hidden'); $('#cards').innerHTML = ''; $('#toasts').innerHTML = ''; $('#tint').classList.remove('on');
    G.cam.yaw = -0.32; G.cam.zoom = 1; G.cam.tx = G.W / 2; waveKey = ''; lastGold = -1; G.fitCamera(); G.cam.tz = G.cam.homeZ;
    howPause(); G.ui.toast('¡Conectados! Tú eres ' + HERO[mine].name + ' y construyes en el ' + G.map.halfNames[d.me], 'good');
  }
  drawMenu();
  function play() {
    if (online && !(Net.role === 'host' && Net.connected)) return;
    if (!online && Net.role) Net.leave(true);
    audioInit(); saveMenu(); $('#tint').classList.remove('on');
    if (G.map.key !== mapKey) G.loadMap(mapKey);
    G.NET.me = online ? (heroPick === 'lucho' ? 0 : 1) : 0;
    G.newGame(diff, coop, heroPick, rules); G.S.online = online; sel.hero = G.NET.me; selectBuild(null); buildCards();
    if (online) sendStart();
    for (const id of ['#menu', '#end', '#pause']) $(id).classList.add('hidden'); $('#hud').classList.remove('hidden'); $('#cards').innerHTML = ''; $('#toasts').innerHTML = '';
    G.cam.yaw = -0.32; G.cam.zoom = 1; G.cam.tx = G.W / 2; setSpeed(1); waveKey = ''; lastGold = -1; G.fitCamera(); G.cam.tz = G.cam.homeZ;
    howPause();
    const hn = G.map.halfNames; $('#ctlH0').textContent = 'Lucho · construye en el ' + hn[0]; $('#ctlH1').textContent = 'Yorka · construye en el ' + hn[1];
    if (online) G.ui.toast('Tú eres ' + HERO[heroPick].name + ' y construyes en el ' + G.map.halfNames[G.NET.me] + '. ¡Suerte!', 'good');
    else if (coop) { $('#ctl0').innerHTML = ctlList(CTRL.p0).map(x => '<li>' + x + '</li>').join(''); $('#ctl1').innerHTML = ctlList(CTRL.p1).map(x => '<li>' + x + '</li>').join(''); padNote(); G.S.paused = true; $('#coopHelp').classList.remove('hidden'); }
    else G.ui.toast(G.map.market ? 'El mercado cambia en cada oleada: míralo arriba a la derecha' : G.map.eruption ? 'Cuidado: el volcán apaga torres con lava' : 'Elige una torre abajo y colócala junto al camino', '');
  }
  function padNote() { const n = pads().length; $('#padInfo').textContent = (n ? `Mandos conectados: ${n}. ${n === 1 ? 'El mando es de Yorka.' : 'Mando 1 Lucho, mando 2 Yorka.'} Stick para caminar, A construye, X y Y habilidades, LB y RB cambian de torre. ` : '') + 'El mouse o el dedo sirven para los dos: toca un retrato para elegir a quién mueves.'; }
  function howPause() {
    $('#howPause').innerHTML = G.S.online
      ? '<li><kbd>WASD</kbd> o <kbd>flechas</kbd> caminar · <kbd>1</kbd>–<kbd>6</kbd> torre · <kbd>F</kbd> construir enfrente.</li><li><kbd>Q</kbd> <kbd>E</kbd> habilidades · <kbd>Espacio</kbd> oleada · <kbd>T</kbd> velocidad.</li><li>La pausa y la velocidad son para los dos.</li>'
      : G.S.coop
      ? '<li><b>Lucho:</b> <kbd>WASD</kbd> caminar, <kbd>1</kbd>–<kbd>6</kbd> o <kbd>R</kbd> torre, <kbd>F</kbd> construir, <kbd>Q</kbd> <kbd>E</kbd> habilidades.</li><li><b>Yorka:</b> <kbd>flechas</kbd> caminar, <kbd>,</kbd> torre, <kbd>.</kbd> construir, <kbd>K</kbd> <kbd>L</kbd> habilidades.</li><li><kbd>Espacio</kbd> oleada · <kbd>T</kbd> velocidad · <kbd>P</kbd> pausa · <kbd>M</kbd> sonido.</li>'
      : '<li><kbd>WASD</kbd> o <kbd>flechas</kbd> caminar · <kbd>1</kbd>–<kbd>6</kbd> torre · <kbd>F</kbd> construir enfrente.</li><li><kbd>Q</kbd> <kbd>E</kbd> habilidades (se lanzan donde está el mouse).</li><li><kbd>Espacio</kbd> oleada · <kbd>T</kbd> velocidad · <kbd>U</kbd>/<kbd>X</kbd> mejorar o vender · <kbd>Z</kbd>/<kbd>C</kbd> girar cámara.</li>';
  }
  function toMenu() { if (G.S.online && Net.role === 'host' && Net.connected) Net.send({ t: 'menu' }); G.toMenu(); $('#tint').classList.remove('on'); selectBuild(null); document.querySelectorAll('.hcard').forEach(c => c.remove()); for (const id of ['#end', '#pause', '#hud', '#coopHelp']) $(id).classList.add('hidden'); $('#menu').classList.remove('hidden'); drawMenu(); G.cam.zoom = 1; G.fitCamera(); }
  function pauseLocal(p) { const S = G.S; if (S.mode !== 'play' || !$('#coopHelp').classList.contains('hidden')) return; S.paused = p; $('#pause').classList.toggle('hidden', !p); }
  function setPause(p) { if (isGuestGame()) { Net.cmd({ a: 'pause', on: p }); return; } pauseLocal(p); }
  function setSpeed(s) { if (isGuestGame()) { Net.cmd({ a: 'speed', s }); return; } G.S.speed = s; document.querySelectorAll('#speed button').forEach(b => b.classList.toggle('on', +b.dataset.s === s)); }
  $('#btnPlay').onclick = play;
  $('#btnAgain').onclick = () => { if (isGuestGame()) { Net.cmd({ a: 'again' }); $('#btnAgain').textContent = 'Esperando al anfitrión…'; return; } play(); };
  $('#btnRestart').onclick = () => { if (isGuestGame()) return; play(); };
  $('#btnGo').onclick = () => { $('#coopHelp').classList.add('hidden'); G.S.paused = false; audioInit(); G.ui.toast('Lucho construye en el ' + G.map.halfNames[0] + ', Yorka en el ' + G.map.halfNames[1], 'good'); };
  const quit = () => { if (isGuestGame()) { Net.leave(); toMenu(); online = true; coop = true; drawMenu(); return; } toMenu(); };
  $('#btnEndMenu').onclick = quit; $('#btnQuit').onclick = quit;
  $('#btnPause').onclick = () => setPause(true); $('#btnResume').onclick = () => setPause(false);
  $('#btnEndless').onclick = () => { if (isGuestGame()) { G.continueEndless(); return; } G.continueEndless(); $('#end').classList.add('hidden'); waveKey = ''; };
  $('#btnWave').onclick = () => G.startWave();
  $('#btnSound').onclick = () => { AU.on = !AU.on; if (AU.master) AU.master.gain.value = AU.on ? .5 : 0; $('#btnSound').classList.toggle('off', !AU.on); };
  document.querySelectorAll('#speed button').forEach(b => b.onclick = () => setSpeed(+b.dataset.s));

  /* ---------- pointer ---------- */
  const ray = new T.Raycaster(), ndc = new T.Vector2(), plane = new T.Plane(new T.Vector3(0, 1, 0), 0), hitV = new T.Vector3();
  function setRay(cx, cy) { const r = canvas.getBoundingClientRect(); ndc.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, G.camera); }
  function ground(cx, cy) { setRay(cx, cy); return ray.ray.intersectPlane(plane, hitV) ? { x: hitV.x, z: hitV.z } : null; }
  const clampCam = () => { const c = G.cam; c.tx = Math.max(2, Math.min(G.W - 2, c.tx)); c.tz = Math.max(2, Math.min(G.H - 2, c.tz)); c.zoom = Math.max(.28, Math.min(1.25, c.zoom)); };
  const ptrs = new Map(); let drag = null, pinch = null; const hover = { x: 0, y: 0, on: false };
  canvas.addEventListener('pointerdown', e => {
    audioInit(); try { canvas.setPointerCapture(e.pointerId); } catch (_) { } ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 1) drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, moved: false, grab: ground(e.clientX, e.clientY), btn: e.button, touch: e.pointerType !== 'mouse' };
    else if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), zoom: G.cam.zoom }; if (drag) drag.moved = true; }
  });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') { hover.x = e.clientX; hover.y = e.clientY; hover.on = true; }
    if (!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && ptrs.size === 2) { const [a, b] = [...ptrs.values()]; G.cam.zoom = pinch.zoom * pinch.d / Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)); clampCam(); return; }
    if (drag && drag.id === e.pointerId) {
      if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > (drag.touch ? 12 : 7)) drag.moved = true;
      if (drag.moved && drag.grab && G.S.mode !== 'menu') { G.updateCamera(); const g = ground(e.clientX, e.clientY); if (g) { G.cam.tx += drag.grab.x - g.x; G.cam.tz += drag.grab.z - g.z; clampCam(); } }
    }
  });
  const up = e => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; if (drag && drag.id === e.pointerId) { if (!drag.moved && e.type === 'pointerup') { if (drag.btn === 2) cancel(); else click(e.clientX, e.clientY, drag.touch, e.shiftKey); } drag = null; } };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointerleave', () => { hover.on = false; });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('wheel', e => { e.preventDefault(); G.cam.zoom *= Math.exp(e.deltaY * .0012); clampCam(); }, { passive: false });
  function cancel() { if (sel.build || sel.aim || sel.tower) { selectBuild(null); } }
  function click(cx, cy, touch, shift) {
    const S = G.S; if (S.mode !== 'play' || S.paused) return; const g = ground(cx, cy); if (!g) return; const h = activeHero();
    if (sel.aim) { if (G.useAbility(G.heroes[sel.aim.h], sel.aim.i, g.x, g.z)) { setAim(null); showTip(''); } return; }
    const x = Math.floor(g.x), z = Math.floor(g.z);
    if (sel.build) {
      const k = sel.build;
      if (touch && !(sel.ghost && sel.ghost.x === x && sel.ghost.z === z)) { sel.ghost = { x, z }; const ok = G.canBuild(k, x, z, h); G.setGhost('m', k, x, z, ok); showTip(ok ? `<b>${TW[k].name}</b><br><span>Toca otra vez para construir aquí.</span>` : `<b>${TW[k].name}</b><br><span>${G.whyNot(k, x, z, h)}</span>`); return; }
      const t = G.buildTower(k, x, z, h);
      if (t) { if (shift && G.S.gold >= TW[k].cost) { sel.ghost = null; } else selectBuild(null); } else { G.sfx('error'); G.ui.toast(G.whyNot(k, x, z, h), 'bad'); }
      return;
    }
    setRay(cx, cy); const hit = ray.intersectObjects(G.towers.map(t => t.g), true)[0]; let t = hit && hit.object.userData.tower; if (!t && Wd.inb(x, z)) t = Wd.tower[Wd.I(x, z)];
    if (t) { G.sfx('click'); selectTower(t); } else if (sel.tower) selectTower(null); else if (!G.moveHero(h, g.x, g.z)) G.sfx('error');
  }

  /* ---------- keyboard and pads ---------- */
  const held = {};
  const has = (list, code) => list.includes(code);
  function kbPick(h, k) { h.sel = h.sel === k ? null : k; G.sfx('click'); if (!G.S.coop) selectBuild(h.sel); }
  function heroCycle(h, dir = 1) { const i = h.sel ? KEYS.indexOf(h.sel) : -1; h.sel = KEYS[(i + dir + KEYS.length) % KEYS.length]; h.kb = true; G.sfx('click'); if (!G.S.coop) selectBuild(h.sel); }
  function heroAbility(h, k) {
    if (h.cds[k] > 0 || h.ko > 0) return G.sfx('error');
    let x, z; if (h.def.ab[k].aim && hover.on && (!G.S.coop || G.S.online || h.idx === 0)) { const g = ground(hover.x, hover.y); if (g) { x = g.x; z = g.z; } }
    if (!G.useAbility(h, k, x, z)) G.sfx('error');
  }
  addEventListener('keydown', e => {
    const S = G.S, c = e.code; held[c] = true;
    if (S.mode !== 'play') { if (c === 'Enter' && !$('#menu').classList.contains('hidden')) play(); return; }
    if (!$('#coopHelp').classList.contains('hidden')) { if (c === 'Enter' || c === 'Space') { e.preventDefault(); $('#btnGo').click(); } return; }
    if (c === 'KeyP') return setPause(!S.paused); if (S.paused) { if (c === 'Escape') setPause(false); return; }
    if (c === 'Space') { e.preventDefault(); G.startWave(); return; }
    if (c.startsWith('Arrow')) e.preventDefault();
    for (const h of G.heroes) {
      const k = ctrlOf(h); if (!k) continue;
      const pi = k.pick.indexOf(c); if (pi >= 0) { kbPick(h, KEYS[pi]); h.kb = true; return; }
      if (has(k.cycle, c)) return heroCycle(h);
      if (has(k.act, c)) { h.kb = true; return G.heroAct(h); }
      if (has(k.ab, c)) return heroAbility(h, k.ab.indexOf(c));
    }
    if (c === 'Escape') { if (sel.build || sel.aim || sel.tower) cancel(); else setPause(true); }
    else if (c === 'KeyT') setSpeed(S.speed % 3 + 1); else if (c === 'KeyM') $('#btnSound').click();
    else if (c === 'KeyU' && sel.tower) $('#tpUp').click(); else if (c === 'KeyX' && sel.tower) $('#tpSell').click();
    else if (c === 'KeyZ') G.cam.yaw -= .2; else if (c === 'KeyC') G.cam.yaw += .2;
  });
  addEventListener('keyup', e => { held[e.code] = false; });
  addEventListener('blur', () => { for (const k in held) held[k] = false; });
  addEventListener('resize', () => G.fitCamera());
  document.addEventListener('visibilitychange', () => { if (document.hidden && G.S.mode === 'play' && G.S.waveActive && !G.S.online) setPause(true); });
  function pads() { try { return [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter(p => p && p.connected); } catch (e) { return []; } }
  addEventListener('gamepadconnected', () => { G.ui.toast('Mando conectado', 'good'); if (!$('#coopHelp').classList.contains('hidden')) padNote(); });
  const padPrev = [{}, {}];
  // Turn held keys and sticks into a walk direction relative to the camera.
  function readInput() {
    const yaw = G.cam.yaw, fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw), P = pads(), S = G.S;
    const padFor = i => S.online ? P[0] : S.coop ? (P.length >= 2 ? P[i] : i === 1 ? P[0] : null) : P[0];
    G.heroes.forEach((h, i) => {
      const k = ctrlOf(h); if (!k) return; const any = l => l.some(c => held[c]);
      let ix = (any(k.right) ? 1 : 0) - (any(k.left) ? 1 : 0), iy = (any(k.up) ? 1 : 0) - (any(k.down) ? 1 : 0);
      const pad = padFor(i);
      if (pad) {
        const ax = pad.axes[0] || 0, ay = pad.axes[1] || 0; if (Math.hypot(ax, ay) > .25) { ix = ax; iy = -ay; }
        const b = j => !!(pad.buttons[j] && pad.buttons[j].pressed), pr = padPrev[i], edge = j => b(j) && !pr[j];
        if (b(12)) iy = 1; if (b(13)) iy = -1; if (b(14)) ix = -1; if (b(15)) ix = 1;
        if (S.mode === 'play' && !S.paused && $('#coopHelp').classList.contains('hidden')) {
          if (edge(0)) { h.kb = true; G.heroAct(h); } if (edge(2)) heroAbility(h, 0); if (edge(3)) heroAbility(h, 1);
          if (edge(4)) heroCycle(h, -1); if (edge(5)) heroCycle(h, 1); if (edge(9)) G.startWave();
        } else if (edge(0) || edge(9)) { if (!$('#coopHelp').classList.contains('hidden')) $('#btnGo').click(); else if (S.paused) setPause(false); }
        for (let j = 0; j < 16; j++) pr[j] = b(j);
      }
      h.mv = ix || iy ? { x: rx * ix + fx * iy, z: rz * ix + fz * iy } : null;
    });
  }

  /* ---------- HUD ---------- */
  const el = { gold: $('#gold'), lives: $('#lives'), wave: $('#wave'), waveMax: $('#waveMax'), btnWave: $('#btnWave'), left: $('#left'), prog: $('#prog i') };
  let lastGold = -1, lastLives = -1, waveKey = '', total = 1, lastBtn = '', lastN = -1;
  const bump = p => { p.classList.remove('bump'); void p.offsetWidth; p.classList.add('bump'); };
  function cdUi(i, e, cd, max) { i.style.height = cd > 0 ? Math.min(100, cd / max * 100) + '%' : '0'; const s = cd > 0 ? Math.ceil(cd) : ''; if (e.textContent != s) e.textContent = s; }
  function hud() {
    const S = G.S; if (S.mode === 'menu') return;
    const n = G.towers.length;
    if (S.gold !== lastGold || n !== lastN) { if (S.gold > lastGold && lastGold >= 0) bump($('#pGold')); lastGold = S.gold; lastN = n; el.gold.textContent = S.gold; for (const k of KEYS) btns[k].classList.toggle('poor', S.gold < G.cost(k) || !!maxed(k)); if (sel.tower) { if (!G.towers.includes(sel.tower)) selectTower(null); else fillPanel(); } }
    if (S.lives !== lastLives) { if (lastLives >= 0) bump($('#pLives')); lastLives = S.lives; el.lives.textContent = S.lives; }
    if (el.wave.textContent != S.wave) el.wave.textContent = S.wave; const wm = S.endless || !S.maxW ? '/ ∞' : '/ ' + S.maxW; if (el.waveMax.textContent !== wm) el.waveMax.textContent = wm;
    for (const c of cards) {
      const h = c.h; c.hp.style.width = h.hp / h.max * 100 + '%'; c.hp.style.background = h.hp / h.max < .35 ? 'var(--red)' : ''; c.xp.style.width = (h.lv >= 10 ? 100 : h.xp / G.heroNeed(h.lv) * 100) + '%';
      const lv = h.ko > 0 ? 'Vuelve en ' + Math.ceil(h.ko) : 'Nv ' + h.lv; if (c.lv.textContent !== lv) c.lv.textContent = lv; c.el.classList.toggle('ko', h.ko > 0);
      for (let k = 0; k < 2; k++) cdUi(c.cdI[k], c.cdE[k], h.cds[k], h.def.ab[k].cd);
    }
    if (S.coop) for (const k of KEYS) { const d = btns[k].querySelectorAll('.dots b'); G.heroes.forEach((h, i) => d[i].classList.toggle('on', h.sel === k)); }
    const key = S.waveActive + '|' + S.wave + '|' + S.endless;
    if (key !== waveKey) {
      waveKey = key; $('#wcNext').classList.toggle('hidden', S.waveActive); $('#wcNow').classList.toggle('hidden', !S.waveActive);
      if (S.waveActive) { $('#wcNow2').textContent = 'Oleada ' + S.wave; total = Math.max(1, S.queue.length + G.enemies.length); }
      else { const pv = G.wavePreview(S.wave + 1); $('#wcN').textContent = 'Oleada ' + (S.wave + 1); $('#chips').innerHTML = pv.map(p => `<span class="chip" title="${EN[p.type].name}"><img alt="${EN[p.type].name}" src="${TH['e_' + p.type]}">×${p.count}</span>`).join(''); const a = pv.reduce((s, p) => s + p.N, 0), b = pv.reduce((s, p) => s + p.S, 0); $('#lanes').textContent = !S.map.paths.S ? 'Todos por el mismo camino' : (a ? 'Norte: ' + a : '') + (a && b ? ' · ' : '') + (b ? 'Sur: ' + b : ''); }
    }
    if (S.waveActive) { const left = S.queue.length + G.enemies.length; total = Math.max(total, left); el.left.textContent = left === 1 ? 'Queda 1 enemigo' : 'Quedan ' + left + ' enemigos'; el.prog.style.width = (1 - left / total) * 100 + '%'; }
    else { const b = S.wave === 0 ? 'Comenzar oleada' : `Adelantar oleada<small>+${G.earlyBonus()} de oro · empieza en ${Math.ceil(S.timer)} s</small>`; if (b !== lastBtn) { lastBtn = b; el.btnWave.innerHTML = b; } }
  }
  // Ghost tower in front of each hero that is building with keys or a pad.
  function heroGhosts() {
    const S = G.S;
    G.heroes.forEach((h, i) => {
      if (S.mode !== 'play' || !h.sel || !h.kb || h.ko > 0) return G.setGhost(i, null);
      const { cx, cz } = G.frontCell(h, true), t = Wd.inb(cx, cz) && Wd.tower[Wd.I(cx, cz)];
      if (t) return G.setGhost(i, null);
      G.setGhost(i, h.sel, cx, cz, G.canBuild(h.sel, cx, cz, h), S.coop ? (i ? 0xff9fca : 0x8fc0ff) : 0xffffff);
    });
    for (let i = G.heroes.length; i < 2; i++) G.setGhost(i, null);
    terr();
  }

  /* ---------- frame loop ---------- */
  let lastSpeed = 1, last = performance.now(), tAll = 0, slow = 0, frames = 0, degraded = false;
  function frame(now) {
    requestAnimationFrame(frame);
    const raw = (now - last) / 1000, dt = Math.min(.05, raw); last = now; tAll += dt; const S = G.S, c = G.cam;
    readInput();
    if (S.mirror) { G.clientStep(dt); if (S.mode === 'play' && !$('#end').classList.contains('hidden')) $('#end').classList.add('hidden'); if (S.paused === $('#pause').classList.contains('hidden') && S.mode === 'play') $('#pause').classList.toggle('hidden', !S.paused); }
    else if (S.mode === 'play' && !S.paused) for (let i = 0; i < S.speed; i++) G.step(dt);
    Net.tick(dt); if (S.online && S.speed !== lastSpeed) { lastSpeed = S.speed; document.querySelectorAll('#speed button').forEach(b => b.classList.toggle('on', +b.dataset.s === S.speed)); }
    for (const f of G.anim) f(tAll, dt);
    if (S.mode === 'menu') { const wide = innerWidth > 860; c.yaw = -0.32 + Math.sin(tAll * .15) * .2; c.tx = G.W / 2 - (wide ? 7 : 0); c.tz = c.homeZ + (wide ? 0 : 5); for (const h of G.heroes) h.g.position.y = Math.abs(Math.sin(tAll * 3 + h.idx)) * .04; }
    if (c.shake > 0) c.shake = Math.max(0, c.shake - dt * 1.4);
    G.updateCamera();
    if (S.mode === 'play') {
      heroGhosts();
      if (hover.on && !drag) {
        const g = (sel.build || sel.aim) && ground(hover.x, hover.y);
        if (g && sel.build) { const x = Math.floor(g.x), z = Math.floor(g.z); G.setGhost('m', sel.build, x, z, G.canBuild(sel.build, x, z, activeHero())); }
        if (g && sel.aim) { G.aimDisc.visible = true; G.aimDisc.position.set(g.x, .07, g.z); }
      }
    }
    hud(); G.renderer.render(G.scene, G.camera);
    if (!degraded && S.mode === 'play') { frames++; if (raw > .045) slow++; if (frames >= 120) { if (slow > 70) { degraded = true; G.renderer.shadowMap.enabled = false; G.sun.castShadow = false; G.renderer.setPixelRatio(1); G.scene.traverse(o => { if (o.material) o.material.needsUpdate = true; }); G.fitCamera(); } frames = 0; slow = 0; } }
  }
  requestAnimationFrame(frame);
})();
