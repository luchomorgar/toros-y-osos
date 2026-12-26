'use strict';
/* Screen: menus, hero cards, mouse/touch, two keyboards and pads, sound, and the frame loop. */
(() => {
  const $ = s => document.querySelector(s), T = THREE, Wd = G.world, canvas = $('#c');
  G.initWorld(canvas); G.initGame();
  const TW = G.TOWERS, EN = G.ENEMIES, HERO = G.HERO, KIT = G.KIT; let KEYS = G.BASE_TOWERS.slice();
  const coin = '<i class="coin"></i>', HCOL = ['#4f8dff', '#ff5fa2'];

  const list = [];
  for (const k of KEYS) for (let lv = 1; lv <= 3; lv++) list.push({ key: `t_${k}_${lv}`, obj: VOX.TOWER[k](lv) });
  for (const k in EN) if (!EN[k].kitE) list.push({ key: 'e_' + k, obj: EN[k].make() });
  const TH0 = G.makeThumbs(list); for (const it of list) G.disposeObj(it.obj);
  // The towers and enemies of the special maps get their picture the first time it is asked for.
  const TH = new Proxy(TH0, { get(o, k) { if (!(k in o) && typeof k === 'string') { let obj = null; try { if (k[0] === 't') { const i = k.lastIndexOf('_'); obj = VOX.TOWER[k.slice(2, i)](+k.slice(i + 1)); } else if (k[0] === 'n') obj = G.map.kit.news[k.slice(2)].make(); else if (EN[k.slice(2)]) obj = EN[k.slice(2)].make(); } catch (e) { } o[k] = obj ? G.makeThumbs([{ key: k, obj }])[k] : ''; if (obj) G.disposeObj(obj); } return o[k]; } });
  // Hero portraits follow each player's look, so they are drawn when needed and kept.
  const LT = {}, HFIT = { lucho: { zoom: .36, cy: .2, fit: VOX.hero(0) }, yorka: { zoom: .38, cy: .18, fit: VOX.yorka(0) } };
  function lookThumb(k, L) { const id = k + JSON.stringify(L || 0); if (!LT[id]) { const o = k === 'lucho' ? VOX.hero(L) : VOX.yorka(L); LT[id] = G.makeThumbs([Object.assign({ key: 'x', obj: o }, HFIT[k])]).x; G.disposeObj(o); } return LT[id]; }
  const hth = k => lookThumb(k, G.looks[k]);

  /* ---------- sound (all synthesised) ---------- */
  const AU = { ctx: null, on: true, last: {}, master: null };
  let nbuf;
  function tone(f0, f1, dur, type = 'sine', vol = .2, delay = 0) { const c = AU.ctx, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g).connect(AU.fx); o.start(t); o.stop(t + dur + .02); }
  function noise(dur, vol = .2, freq = 1200, delay = 0) { const c = AU.ctx; if (!nbuf) { nbuf = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = nbuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(), t = c.currentTime + delay; s.buffer = nbuf; f.type = 'lowpass'; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f).connect(g).connect(AU.fx); s.start(t); s.stop(t + dur + .02); }
  const arp = (fs, type, vol, gap, dur = .14) => fs.forEach((f, i) => tone(f, f, dur, type, vol, i * gap));
  const SFX = {
    arrow() { noise(.06, .07, 5000); tone(900, 500, .06, 'triangle', .04); }, pop() { noise(.05, .1, 2400); tone(640, 230, .08, 'sine', .1); }, ding() { tone(1250, 1700, .07, 'triangle', .08); }, bolt() { noise(.12, .13, 2500); tone(300, 120, .14, 'sawtooth', .06); },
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
    move() { tone(700, 900, .05, 'sine', .04); }, click() { tone(600, 600, .04, 'triangle', .07); }, error() { tone(160, 120, .15, 'square', .07); },
    meeting() { tone(659, 659, .16, 'triangle', .1); tone(523, 523, .16, 'triangle', .1, .17); tone(392, 392, .4, 'triangle', .1, .34); },
    summon() { arp([1175, 1568, 2093], 'square', .035, .05, .07); }
  };
  const VIB = { leak: 40, ko: 70, crash: [80, 50, 80], lose: [90, 60, 160], win: [40, 50, 40, 50, 90], meeting: [30, 40, 30], roar: 50, bossdie: 60 };
  // Sounds of the newer maps and games, made in their own files: G.sfxAdd({ name() { G.synth.tone(…) } }, { name: vibration }).
  G.synth = { tone, noise, arp };
  G.sfxAdd = (o, vib) => { Object.assign(SFX, o); if (vib) Object.assign(VIB, vib); };
  for (const q of G.sfxQ || []) G.sfxAdd(q[0], q[1]); G.sfxQ = null;
  G.sfx = n => { if (VIB[n] && G.S.mode !== 'menu') buzz(VIB[n]); if (!AU.ctx || !AU.on || !SFX[n]) return; const now = AU.ctx.currentTime; if (now - (AU.last[n] || 0) < .06) return; AU.last[n] = now; try { SFX[n](); } catch (e) { } };
  // Music: a map may bring its own tune: music: { step (seconds), mel: 'E4 E4 E4:2 -:1 …', bass: 'C3:4 …', wave, bwave, vol, bvol }. '-' is a rest; ':n' how many steps it lasts.
  const MU = { cur: null, src: null, mi: 0, bi: 0, mt: 0, bt: 0 }, NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const tune = s => s.trim().split(/\s+/).map(tk => { const [n, l] = tk.split(':'), len = +l || 1, m = /^([A-G])([#b]?)(\d)$/.exec(n); return [m ? 440 * Math.pow(2, (NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) - 9) / 12 + (+m[3] - 4)) : 0, len]; });
  function setMusic(src) { if (src === MU.src) return; MU.src = src; MU.mi = MU.bi = 0; MU.mt = MU.bt = 0; MU.cur = src ? Object.assign({}, src, { M: tune(src.mel), B: src.bass ? tune(src.bass) : null }) : null; }
  function audioInit() {
    if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; }
    try {
      const C = window.AudioContext || window.webkitAudioContext, c = AU.ctx = new C(); AU.master = c.createGain(); AU.master.gain.value = AU.on ? .5 : 0; AU.master.connect(c.destination);
      AU.fx = c.createGain(); AU.fx.connect(AU.master); const mg = AU.mg = c.createGain(); mg.connect(AU.master); audioLevels();
      const sc = [0, 2, 4, 7, 9, 12, 14, 16], seq = [0, 2, 4, 2, 5, 4, 2, 1, 0, 2, 4, 5, 7, 5, 4, 2, 3, 4, 5, 4, 7, 5, 4, 2, 0, 1, 2, 4, 2, 1, 0, -1], bass = [0, 0, -5, -3]; let step = 0, next = c.currentTime + .3;
      const note = (f, t, d, type, v) => { const o = c.createOscillator(), e = c.createGain(); o.type = type; o.frequency.value = f; e.gain.setValueAtTime(.0001, t); e.gain.linearRampToValueAtTime(v, t + .02); e.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(e).connect(mg); o.start(t); o.stop(t + d + .02); };
      setInterval(() => { if (!AU.on || !SET.music || c.state !== 'running' || G.S.paused) { next = c.currentTime + .1; MU.mt = MU.bt = c.currentTime + .1; return; }
        const tr = MU.cur;
        if (tr) {   // the tune of a special map: a melody and a bass line, each note with its length
          const st = tr.step || .25, lim = c.currentTime + .35; if (MU.mt < c.currentTime) MU.mt = MU.bt = c.currentTime + .05;
          while (MU.mt < lim) { const [f, len] = tr.M[MU.mi++ % tr.M.length]; if (f) note(f, MU.mt, Math.max(.12, len * st * (tr.hold || .92)), tr.wave || 'triangle', tr.vol || 1); MU.mt += len * st; }
          if (tr.B) while (MU.bt < lim) { const [f, len] = tr.B[MU.bi++ % tr.B.length]; if (f) note(f, MU.bt, Math.max(.2, len * st * .95), tr.bwave || 'sine', tr.bvol || 1.1); MU.bt += len * st; }
          next = c.currentTime + .1; return;
        }
        while (next < c.currentTime + .35) { const s = seq[step % seq.length]; if (s >= 0) note(261.63 * Math.pow(2, sc[s] / 12), next, .34, 'triangle', 1); if (step % 8 === 0) note(130.81 * Math.pow(2, bass[(step / 8 | 0) % 4] / 12), next, 1.9, 'sine', 1.2); step++; next += .27; } }, 100);
    } catch (e) { }
  }

  /* ---------- settings (saved on this device) ---------- */
  const SET = { music: .7, sfx: 1, quality: 'auto', vibe: true, fs: true };
  try { Object.assign(SET, JSON.parse(localStorage.getItem('toros-osos-settings') || '{}')); } catch (e) { }
  const saveSet = () => { try { localStorage.setItem('toros-osos-settings', JSON.stringify(SET)); } catch (e) { } };
  const touchy = matchMedia('(pointer: coarse)').matches;
  let degraded = false, wake = null;
  function audioLevels() { if (!AU.fx) return; AU.fx.gain.value = SET.sfx; AU.mg.gain.value = .1 * SET.music; }
  function buzz(p) { if (SET.vibe && navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) try { navigator.vibrate(p); } catch (e) { } }
  const fsOk = () => !!(document.fullscreenEnabled && document.documentElement.requestFullscreen);
  function goFull() { if (!fsOk() || document.fullscreenElement) return; try { document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => { }); } catch (e) { } }
  // Keep the phone screen on while a game is running.
  async function keepAwake(on) { try { if (on && !wake && navigator.wakeLock && !document.hidden) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } else if (!on && wake) { const w = wake; wake = null; await w.release(); } } catch (e) { wake = null; } }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && G.S.mode === 'play') keepAwake(true); });
  // A sideways swipe over a panel, a sheet or the end of the tower bar made Chrome go back a page: out of the game, in the middle of
  // it. A sideways drag belongs to the page only where something can still scroll that way (or on a slider).
  {
    let sx = 0, sy = 0, st = 0;                                            // st: 0 not decided yet, 1 the game's, 2 the page's
    const roomX = (el, dx) => { for (; el && el !== document.body; el = el.parentElement) if (el.scrollWidth > el.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(el).overflowX) && (dx > 0 ? el.scrollLeft > 0 : el.scrollLeft < el.scrollWidth - el.clientWidth - 1)) return true; return false; };
    document.addEventListener('touchstart', e => { if (e.touches.length === 1) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; st = 0; } }, { passive: true, capture: true });
    document.addEventListener('touchmove', e => {
      if (!e.cancelable) return; const q = e.touches[0], dx = q.clientX - sx, dy = q.clientY - sy, el = e.target;
      if (!st && (dx || dy)) st = Math.abs(dx) <= Math.abs(dy) || el.tagName === 'INPUT' || roomX(el, dx) ? 2 : 1;
      if (st === 1) e.preventDefault();
    }, { passive: false, capture: true });
  }
  // iPhone: Safari can still zoom the whole page with two fingers, and the game has no way to undo it. Stop it, and undo it if it happens anyway.
  for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(t, e => e.preventDefault(), { passive: false });
  document.addEventListener('touchmove', e => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
  if (window.visualViewport) {
    let unzoomT = 0;
    visualViewport.addEventListener('resize', () => {
      if (visualViewport.scale < 1.03 || Date.now() - unzoomT < 1500) return; unzoomT = Date.now();
      const m = document.querySelector('meta[name=viewport]'), c = m.content;
      m.content = 'width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover'; setTimeout(() => { m.content = c; }, 400);
    });
  }
  // Ligera: no shadows and fewer pixels. Auto starts nice and turns light by itself if the game stutters.
  function applyQuality() {
    const r = G.renderer, q = SET.quality, low = q === 'low' || (q === 'auto' && degraded);
    r.shadowMap.enabled = !low; G.sun.castShadow = !low; r.setPixelRatio(low ? 1 : Math.min(devicePixelRatio || 1, q === 'high' ? 2 : G.mobile ? 1.5 : 2));
    G.scene.traverse(o => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; }); G.fitCamera();
  }
  if (SET.quality !== 'auto') applyQuality();

  /* ---------- controls per player ---------- */
  // e.code keys, so they work the same on Spanish and English keyboards.
  const DIG = [1, 2, 3, 4, 5, 6, 7, 8].map(n => 'Digit' + n);      // six towers on most maps, eight at most
  const CTRL = {
    solo: { up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], ab: ['KeyQ', 'KeyE'], act: ['KeyF'], cycle: ['KeyR'], pick: DIG, label: { ab: ['Q', 'E'], act: 'F', cycle: 'R', move: 'WASD o flechas', pick: '1 a ' } },
    p0: { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], ab: ['KeyQ', 'KeyE'], act: ['KeyF'], cycle: ['KeyR'], pick: DIG, label: { ab: ['Q', 'E'], act: 'F', cycle: 'R', move: 'W A S D', pick: '1 a ' } },
    p1: { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], ab: ['KeyK', 'KeyL'], act: ['Period', 'Enter', 'NumpadEnter'], cycle: ['Comma'], pick: DIG.map(k => k.replace('Digit', 'Numpad')), label: { ab: ['K', 'L'], act: '.', cycle: ',', move: 'Flechas', pick: 'Numpad 1 a ' } }
  };
  const ctrlOf = h => G.S.online ? (h.idx === G.NET.me ? CTRL.solo : null) : G.S.coop ? CTRL['p' + h.idx] : CTRL.solo;
  // Online, either phone can be running the game (the leader) or mirroring the other one (a guest game).
  const Net = G.Net, isGuestGame = () => !!G.S.mirror;

  /* ---------- selection state (mouse / touch) ---------- */
  const sel = { build: null, tower: null, aim: null, ghost: null, hero: 0 };
  const activeHero = () => G.S.online ? G.heroes[G.NET.me] : G.heroes[Math.min(sel.hero, G.heroes.length - 1)];
  const btns = {}, bar = $('#bar'), tip = $('#tip'), tp = $('#tp');
  const maxed = k => TW[k].max && G.towers.filter(t => t.type === k).length >= TW[k].max;
  function tipFor(k) {
    const d = TW[k]; let st = d.kit ? KIT.rows(d, 0).slice(0, 4).map(r => r[0] + ' ' + r[1]).join(' · ') : d.income ? `Oro por oleada ${d.income[0]}` : `Daño ${d.dmg[0]} · Alcance ${d.range[0]} · ${(1 / d.rate[0]).toFixed(1)} disparos/s`;
    return `<b>${d.name}</b> ${coin} ${G.cost(k)}<br><span>${d.desc}<br>${st}</span>`;
  }
  function showTip(html) { tip.innerHTML = html || ''; tip.classList.toggle('hidden', !html); }
  let barKey = '';
  function buildBar() {
   const keys = G.towerKeys(), id = keys.join(); if (id === barKey) return; barKey = id; KEYS = keys.slice(); bar.classList.toggle('many', KEYS.length > 6); for (const k in btns) { btns[k].remove(); delete btns[k]; }
   KEYS.forEach((k, i) => {
    const b = document.createElement('button'); b.className = 'tb'; b.id = 'tb-' + k; b.setAttribute('aria-label', `${TW[k].name}, ${TW[k].cost} de oro`);
    b.innerHTML = `<kbd>${i + 1}</kbd><span class="dots"><b style="background:${HCOL[0]}"></b><b style="background:${HCOL[1]}"></b></span><img alt="" src="${TH['t_' + k + '_1']}"><span>${coin}<em class="cst" style="font-style:normal">${TW[k].cost}</em></span>`;
    b.onclick = () => { G.sfx('click'); selectBuild(sel.build === k ? null : k); };
    b.onmouseenter = () => { if (!sel.build) showTip(tipFor(k)); }; b.onmouseleave = () => { if (!sel.build) showTip(''); };
    bar.appendChild(b); btns[k] = b;
   });
  }
  buildBar();
  function refreshCosts() { for (const k of KEYS) { const c = G.cost(k), e = btns[k].querySelector('.cst'); e.textContent = c; e.parentNode.classList.toggle('sale', c < TW[k].cost); } lastGold = -1; if (sel.build) showTip(tipFor(sel.build)); }
  function terr() { if (!G.terr) return; const S = G.S; G.showTerritory('N', !!S.coop && (sel.build && sel.hero === 0 || !!(G.heroes[0] && G.heroes[0].sel && G.heroes[0].kb))); G.showTerritory('S', !!S.coop && (sel.build && sel.hero === 1 || !!(G.heroes[1] && G.heroes[1].sel && G.heroes[1].kb))); }
  function selectBuild(k) {
    sel.build = k; sel.ghost = null; sel.tower = null; sel.blk = false; setAim(null); tp.classList.add('hidden');
    for (const x of KEYS) btns[x].classList.toggle('sel', x === k);
    G.setGhost('m', null); G.hideRing(); showTip(k ? tipFor(k) : ''); terr();
  }
  // The panel opens under the finger: the click of that same tap must not press one of its buttons (it used to sell or
  // upgrade the tower, or choose its speciality, by accident). The panel ignores clicks for a moment after it opens.
  let tpAt = 0, tpT = null, tpL = -1, sellAt = 0;   // a tower that reaches its last common level changes the buttons under the finger: the second tap of a double tap sold it
  // The spot where someone has just tapped «Mejorar» (or a speciality) is deaf to any other button for a moment, and while the taps go on: the buttons move under the finger.
  let hot = null; const heat = e => { hot = e && e.isTrusted ? { x: e.clientX, y: e.clientY, t: performance.now() + 900 } : null; };
  tp.addEventListener('click', e => {
    const now = performance.now(), near = hot && e.isTrusted && now < hot.t && Math.hypot(e.clientX - hot.x, e.clientY - hot.y) < 34 && !e.target.closest('#tpUp'); if (near) hot.t = now + 900;
    if (near || now - tpAt < 380) { e.stopPropagation(); e.preventDefault(); }
  }, true);
  function selectTower(t) {
    if (t && t !== sel.tower) tpAt = performance.now();
    sel.build = null; sel.tower = t; sel.blk = false; setAim(null); for (const x of KEYS) btns[x].classList.remove('sel'); G.setGhost('m', null); showTip(''); terr();
    if (!t) { tp.classList.add('hidden'); G.hideRing(); return; }
    const rr = t.def.kit ? KIT.range(t) : t.def.range && t.def.range[t.lv]; if (rr) G.showRing(t.x, t.z, rr, 0xffffff); else G.hideRing();
    fillPanel();
  }
  function setAim(a) {
    document.querySelectorAll('.abil').forEach(b => b.classList.remove('aim')); sel.aim = a; if (a) sel.blk = false; G.aimDisc.visible = false;
    if (!a) return; const h = G.heroes[a.h], ab = h.def.ab[a.i];
    sel.build = null; sel.tower = null; tp.classList.add('hidden'); G.setGhost('m', null); G.hideRing(); for (const x of KEYS) btns[x].classList.remove('sel');
    cards[a.h].ab[a.i].classList.add('aim'); G.aimDisc.scale.setScalar(ab.aim); G.aimDisc.material.color.set(ab.col || (a.i === 0 && h.key === 'yorka' ? 0x9fe3ff : 0xffc83d));
    showTip(`<b>${ab.name}</b><br><span>Toca el lugar donde quieres usarla.</span>`);
  }
  function fillPanel() {
    const t = sel.tower; if (!t) return; if (t === tpT && t.lv !== tpL) { sellAt = performance.now() + 900; if (t.lv >= 2) tpAt = performance.now() + 250; } tpT = t; tpL = t.lv; const d = t.def, lv = t.lv, nx = lv < 2 ? lv + 1 : -1, row = (a, v, n) => `<dt>${a}</dt><dd>${v}${n !== undefined && nx >= 0 && n !== v ? ` <em>→ ${n}</em>` : ''}</dd>`;
    $('#tpImg').src = TH[`t_${t.type}_${lv + 1}`]; $('#tpName').textContent = d.name; $('#tpLv').textContent = lv > 2 ? '★★★ ' + d.br[lv - 3].name : '★'.repeat(lv + 1) + '☆'.repeat(2 - lv); $('#tpDesc').textContent = lv > 2 ? d.br[lv - 3].desc : d.desc;
    let h = '';
    if (d.kit) { const R = KIT.rows(d, lv), N = nx >= 0 ? KIT.rows(d, nx) : []; for (const [a, v] of R) { const n = N.find(r => r[0] === a); h += row(a, v, n ? n[1] : undefined); } for (const n of N) if (!R.some(r => r[0] === n[0])) h += `<dt>${n[0]}</dt><dd><em>→ ${n[1]}</em></dd>`; h += d.income ? row('Ha generado', t.earned) : row('Bajas', t.kills); }
    else if (d.income) h = row('Oro por oleada', d.income[lv], d.income[nx]) + row('Ha generado', t.earned);
    else {
      h = row('Daño', d.dmg[lv], d.dmg[nx]) + row('Alcance', d.range[lv], d.range[nx]) + row('Disparos/s', (1 / d.rate[lv]).toFixed(1), nx >= 0 ? (1 / d.rate[nx]).toFixed(1) : undefined);
      if (d.splash) h += row('Área', d.splash[lv], d.splash[nx]); if (d.slow) h += row('Frena', d.slow[lv] * 100 + '%', nx >= 0 ? d.slow[nx] * 100 + '%' : undefined); if (d.chain) h += row('Saltos', d.chain[lv], d.chain[nx]);
      h += row('Bajas', t.kills);
    }
    $('#tpStats').innerHTML = h;
    const up = $('#tpUp'), brs = !!(d.kit && d.br && lv === 2), box = $('#tpBr'), md = $('#tpMode'); box.classList.toggle('hidden', !brs); up.parentNode.classList.toggle('pick', brs);
    if (brs) { const cs = d.br.map((b, i) => G.upgradeCost(t, i)), sig = t.cx + ',' + t.cz + '|' + cs.map(c => c + (G.S.gold < c ? 'x' : '')).join(); if (box.dataset.sig !== sig) { box.dataset.sig = sig; box.innerHTML = '<small>Elige su especialidad</small>' + d.br.map((b, i) => `<button class="brb" data-b="${i}"${G.S.gold < cs[i] ? ' disabled' : ''}><img alt="" src="${TH[`t_${t.type}_${4 + i}`]}"><span><b>${b.name}</b><small>${b.desc}</small></span><em>${coin} ${cs[i]}</em></button>`).join(''); } }
    else { box.dataset.sig = ''; const c = G.upgradeCost(t); up.innerHTML = c ? `Mejorar ${coin} ${c}` : 'Nivel máximo'; up.disabled = !c || G.S.gold < c; }
    const aims = !!d.kit && !d.strong && !d.noMode && AIMS.includes(d.mech), ms = aims ? t.cx + ',' + t.cz + '|' + (t.mode || 0) : ''; md.classList.toggle('hidden', !aims);
    if (md.dataset.sig !== ms) { md.dataset.sig = ms; md.innerHTML = aims ? '<small>Apunta al</small>' + MODES.map((m, i) => `<button data-m="${i}" class="${(t.mode || 0) === i ? 'on' : ''}">${m}</button>`).join('') : ''; }
    $('#tpSell').innerHTML = `Vender +${G.sellValue(t)}`; tp.classList.remove('hidden');
  }
  $('#tpUp').onclick = e => { heat(e); const t = sel.tower; if (t && G.upgrade(t)) selectTower(t); else G.sfx('error'); };
  const MODES = ['Primero', 'Fuerte', 'Débil', 'Último'], AIMS = ['shot', 'lob', 'chain', 'beam', 'warp', 'strike'];
  $('#tpBr').onclick = e => { const b = e.target.closest('.brb'), t = sel.tower; if (!b || !t) return; heat(e); if (G.upgrade(t, +b.dataset.b)) selectTower(t); else G.sfx('error'); };
  $('#tpMode').onclick = e => { const b = e.target.closest('button'), t = sel.tower; if (!b || !t) return; G.sfx('click'); G.cmdX('mode', activeHero(), t.cx, t.cz, +b.dataset.m); t.mode = +b.dataset.m; fillPanel(); };
  $('#tpSell').onclick = () => { if (sel.tower && performance.now() > sellAt) { G.sell(sel.tower); selectTower(null); } };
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
    document.querySelectorAll('.hcard').forEach(c => c.remove()); cards = []; buildBar();
    const bottom = $('#bottom'), co = G.S.coop;
    G.heroes.forEach((h, i) => {
      const mine = !G.S.online || i === G.NET.me, c = ctrlOf(h) || CTRL.solo, el = document.createElement('div'); el.className = 'hcard glass' + (mine ? '' : ' other'); el.style.setProperty('--hc', HCOL[i]);
      el.innerHTML = `<button class="por" aria-label="${co ? 'Mover a ' + h.name + ' con el mouse' : h.name}"><img alt="" src="${hth(h.key)}"></button>
        <div class="hInfo"><b><em style="font-style:normal">${h.name}</em><span>Nv 1</span></b><div class="bar"><i></i></div><div class="bar xp"><i></i></div><small>${G.S.online ? (mine ? 'Tú · ' : 'Pareja · ') : h.def.role + (co ? ' · ' : '')}${co ? G.map.halfNames[i] : ''}</small></div>` +
        h.def.ab.map((ab, k) => `<button class="abil" aria-label="${ab.name}" title="${ab.name}${mine ? ' (' + c.label.ab[k] + ')' : ''}: ${ab.desc}"><kbd>${mine ? c.label.ab[k] : ''}</kbd>${ab.icon || ICON[ab.id]}<i></i><em></em></button>`).join('');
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
  // Lucho asked for these cards to stay twice as long as they did, and a bit more: 15 s each (they wait while the game is paused). A tap takes one away.
  const CARD_T = 15, cardQ = [], cardOn = [];
  function card(img, tag, name, desc) { cardQ.push([img, tag, name, desc]); if (cardQ.length > 5) cardQ.shift(); }
  function clearCards() { cardQ.length = 0; cardOn.length = 0; $('#cards').innerHTML = ''; }
  function tickCards(dt) {
    if (G.S.paused) return; const max = innerWidth < 700 || innerHeight < 560 ? 1 : 2;
    for (let i = cardOn.length - 1; i >= 0; i--) { const c = cardOn[i]; c.t -= dt; if (c.t <= .5 && !c.out) { c.out = 1; c.el.classList.add('out'); } if (c.t <= 0) { c.el.remove(); cardOn.splice(i, 1); } }
    while (cardQ.length && cardOn.length < max) {
      const [img, tag, name, desc] = cardQ.shift(), el = document.createElement('div'), c = { el, t: CARD_T }; el.className = 'ecard glass';
      el.innerHTML = `<img alt="" src="${img}"><div><small>${tag}</small><b>${name}</b><p>${desc}</p></div>`; el.onclick = () => { c.t = Math.min(c.t, .5); }; $('#cards').appendChild(el); cardOn.push(c);
    }
  }
  G.ui = {
    market(m) {
      const box = $('#mkt'), mp = G.S.map, on = !!(mp && mp.market), day = m.day || (mp && (mp.market === 'office' || mp.market === 'beach'));
      box.className = (on ? '' : 'hidden ') + (m.tone || '');
      box.firstChild.textContent = (day ? 'Hoy: ' : 'Mercado: ') + m.name + (day ? '' : m.tone === 'up' || m.tone === 'hot' ? ' ▲' : m.tone ? ' ▼' : ''); box.lastChild.textContent = m.desc;
      $('#tint').classList.toggle('on', !!m.alarm); refreshCosts(); if (sel.tower) fillPanel();
      if (m.alarm) G.sfx('crash');
    },
    meeting() { if (G.mapFx && G.mapFx.meeting) G.mapFx.meeting(); },
    // a tower that is ready for its speciality: open its panel for the player who asked
    branch(cx, cz, idx) { if (G.S.online && idx !== G.NET.me) return; const t = Wd.inb(cx, cz) && Wd.tower[Wd.I(cx, cz)]; if (t) { G.sfx('click'); selectTower(t); } },
    toast(text, cls = '') { const b = $('#toasts'); while (b.childElementCount > 2) b.firstChild.remove(); const el = document.createElement('div'); el.className = 'toast glass ' + cls; el.textContent = text; b.appendChild(el); setTimeout(() => el.remove(), 4600); },
    float(text, x, y, z, cls) { if (floats.childElementCount > 26) return; v3.set(x, y, z).project(G.camera); const r = canvas.getBoundingClientRect(), el = document.createElement('div'); el.className = 'float ' + cls; el.textContent = text; el.style.left = (v3.x + 1) / 2 * r.width + 'px'; el.style.top = (1 - v3.y) / 2 * r.height + 'px'; floats.appendChild(el); setTimeout(() => el.remove(), cls === 'say' ? 2700 : 1000); },
    banner(a, b) { const el = $('#banner'); el.firstChild.textContent = a; el.lastChild.textContent = b || ''; el.style.setProperty('--k', Math.max(.55, Math.min(1, 17 / a.length)));      // a long title is written smaller
      el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); },
    // The card of a new enemy, a boss or an event. Two at a time (one on a phone); the rest wait for their turn, so none is missed.
    newEnemy(k) { const e = EN[k]; if (e) card(TH['e_' + k], e.tag || (e.boss ? 'Jefe' : 'Enemigo nuevo'), e.name, e.desc); },
    news(k) { const n = G.map.kit && G.map.kit.news && G.map.kit.news[k]; if (n) card(TH['n_' + k], n.tag || 'Evento', n.name, n.desc); },
    end(win) {
      const S = G.S, m = G.map, w = win ? S.wave : S.wave - 1; selectBuild(null); keepAwake(false);
      const tt = m.txt && m.txt.end ? m.txt.end : m.market === 'office' ? ['¡Sobrevivieron al año fiscal!', 'Recursos Humanos colapsó'] : m.market === 'beach' ? ['¡Salvaron las vacaciones!', 'Se acabó el todo incluido'] : m.market ? ['¡La Bolsa está a salvo!', 'Cayó la Bolsa'] : m.key === 'valdoro' ? ['¡Valdoro resiste!', 'Valdoro cayó'] : ['¡Castillo a salvo!', 'El castillo cayó'];
      $('#endT').textContent = tt[win ? 0 : 1]; $('#endRec').classList.toggle('hidden', !(w > runBest && w > 0));
      $('#endP').textContent = win ? `Superaron las ${S.maxW || G.fullWaves(S.map)} oleadas en ${S.diff.name.toLowerCase()} con ${S.lives} vidas.` : `Resistieron hasta la oleada ${S.wave} en ${S.diff.name.toLowerCase()}.`;
      let h = `<dt>Enemigos derrotados</dt><dd>${S.kills}</dd><dt>Oro ganado</dt><dd>${S.earned}</dd><dt>Torres en pie</dt><dd>${G.towers.length}</dd>`;
      for (const o of G.heroes) h += `<dt>${o.name}: nivel y bajas</dt><dd>${o.lv} · ${o.kills}</dd>`;
      if (S.coop) h += `<dt>Combos en pareja</dt><dd>${G.heroes.reduce((a, o) => a + o.combos, 0)}</dd>`;
      if (G.heroes.length === 2 && G.heroes[0].kills !== G.heroes[1].kills) h += `<dt>Mejor de la partida</dt><dd>${G.heroes[0].kills > G.heroes[1].kills ? G.heroes[0].name : G.heroes[1].name} ★</dd>`;
      setTimeout(parejaSync, 1500);
      $('#endS').innerHTML = h; $('#endStats').classList.add('hidden'); $('#endMain').classList.remove('hidden'); viewMap(false, true);
      endButtons(); $('#btnEndMenu').textContent = G.S.online ? 'Volver a la sala' : 'Salir al menú';
      setTimeout(() => { if (G.S.mode !== 'play') $('#end').classList.remove('hidden'); }, win ? 900 : 600);
    }
  };

  /* ---------- menus: a home screen and a few big screens over the living island ---------- */
  const PROTO = Net.PROTO;                           // online protocol; both players need the same one
  // The end screen's buttons depend on who runs the game, and that can change while it's open.
  function endButtons() { const S = G.S; $('#btnEndless').classList.toggle('hidden', !(S.mode === 'win' && !S.husk)); $('#btnAgain').textContent = isGuestGame() ? 'Pedir otra partida' : 'Jugar otra vez'; }
  const MAP_ORDER = ['navidad', 'troya', 'oficina', 'valle', 'olimpo', 'bolivia', 'cabos', 'wallstreet', 'corporativo', 'valdoro', 'volcan'];
  const mapList = () => MAP_ORDER.filter(k => G.MAPS[k]).concat(Object.keys(G.MAPS).filter(k => !MAP_ORDER.includes(k) && !G.MAPS[k].arena));
  let diff = 'normal', coop = false, online = false, heroPick = 'lucho', mapKey = 'valle', rules = { gold: 0, lives: 'normal', waves: 20 };
  const lobby = { msg: '', err: '', hostHero: 'lucho' }, peer = { looks: null };
  let runBest = 0;                                   // the record when this game started, to celebrate a new one
  // On a beach map the heroes change into their beach looks, which are kept apart from the everyday ones.
  const BEACH0 = { lucho: { o: 5, hat: 'gorra' }, yorka: { o: 5 } };
  const MY = { lucho: { o: 0 }, yorka: { o: 0 }, beach: { lucho: Object.assign({}, BEACH0.lucho), yorka: Object.assign({}, BEACH0.yorka) } };   // this player's own looks (saved); G.looks are the ones on screen
  let lkBeach = false, inLooks = false;              // the dressing room shows the beach looks / is open
  const other = k => k === 'lucho' ? 'yorka' : 'lucho';
  try {
    const m = JSON.parse(localStorage.getItem('toros-osos-menu') || '{}');
    if (m.map === 'desfiladero') m.map = 'cabos'; if (m.diff && G.DIFF[m.diff]) diff = m.diff; if (m.coop) coop = true; if (m.hero === 'lucho' || m.hero === 'yorka') heroPick = m.hero; if (m.map && G.MAPS[m.map]) mapKey = m.map; if (m.rules) Object.assign(rules, m.rules);
    for (const k of ['lucho', 'yorka']) if (m.looks && m.looks[k]) MY[k] = m.looks[k]; else if (m.outfits) MY[k] = { o: m.outfits[k] || 0 };
    for (const k of ['lucho', 'yorka']) if (m.looks && m.looks.beach && m.looks.beach[k]) MY.beach[k] = m.looks.beach[k];
  } catch (e) { }
  // Online, each player wears their own look: mine from MY, my partner's from what they sent. On the beach, the beach looks.
  function applyLooks() {
    const mine = online && Net.role && Net.connected ? heroPick : null, bch = inLooks ? lkBeach : !!(G.map && G.map.beach);
    for (const k of ['lucho', 'yorka']) { const src = !mine || k === mine ? MY : peer.looks || {}; G.looks[k] = (bch ? (src.beach && src.beach[k]) || BEACH0[k] : src[k]) || { o: 0 }; }
    for (const k of ['lucho', 'yorka']) G.outfits[k] = G.looks[k].o || 0;
  }
  const onMap0 = G.onMap; G.onMap = () => { applyLooks(); onMap0(); };   // a new map may mean a change of clothes
  const saveMenu = () => { try { localStorage.setItem('toros-osos-menu', JSON.stringify({ diff, coop, hero: heroPick, map: mapKey, looks: MY, rules })); } catch (e) { } };
  applyLooks();
  if (mapKey !== G.map.key) G.loadMap(mapKey); else G.toMenu();
  const ctlList = c => [`<kbd>${c.label.move}</kbd> caminar`, `<kbd>${c.label.pick + KEYS.length}</kbd> o <kbd>${c.label.cycle}</kbd> elegir torre`, `<kbd>${c.label.act}</kbd> construir o mejorar la torre de enfrente`, `<kbd>${c.label.ab[0]}</kbd> <kbd>${c.label.ab[1]}</kbd> habilidades`];
  const RULES = [['gold', 'Oro inicial', [[0, 'Normal'], [300, '+300'], [1000, '+1000']]], ['lives', 'Vidas', [['normal', 'Normales'], ['double', 'El doble'], ['one', 'Solo una']]], ['waves', 'Oleadas', [[10, '10'], [20, '20'], [0, 'Sin fin']]]];
  const ro = () => online && Net.role === 'guest';

  /* ----- moving between screens ----- */
  const SCR = { home: '#scrHome', setup: '#scrSetup', looks: '#scrLooks', records: '#scrRecords', how: '#scrHow', settings: '#scrSettings', more: '#scrMore' };
  let scr = 'home', lkWho = 'lucho', lkFrom = 'home';
  function go(s, quiet) {
    if (scr === 'setup' && s === 'home' && online && Net.role) Net.leave();      // leaving the online screen closes the room
    if (scr === 'looks' && s !== 'looks') for (const h of G.heroes) if (h.g) h.g.rotation.y = h.ang;
    if (s === 'looks') { lkRot = -.32; lkHold = 1.2; if (scr !== 'looks') lkBeach = !!(G.map && G.map.beach); } else if (s === 'records' && scr !== 'records') recCoop = coop;
    if ((s === 'looks') !== inLooks) { inLooks = s === 'looks'; applyLooks(); G.restyleHero('lucho'); G.restyleHero('yorka'); }
    scr = s; for (const k in SCR) $(SCR[k]).classList.toggle('hidden', k !== s);
    if (!quiet) G.sfx('click');
    if (s === 'home' || s === 'setup') drawSaved();
    if (s === 'setup') drawMenu(); else if (s === 'looks') drawLooks(); else if (s === 'records') drawRecords(); else if (s === 'how') drawHow(); else if (s === 'settings') drawSettings(); else if (s === 'more' && G.arc) G.arc.drawMenu();
    const body = $(SCR[s] + ' .pb'); if (body && !quiet) body.scrollTop = 0;
  }
  $('#hPlay').onclick = () => { online = false; audioInit(); go('setup'); };
  $('#hOnline').onclick = () => { coop = true; online = true; lobby.err = ''; audioInit(); go('setup'); };
  $('#hLooks').onclick = () => { lkFrom = 'home'; go('looks'); };
  $('#hRecords').onclick = () => go('records');
  $('#hHow').onclick = () => go('how');
  $('#hSettings').onclick = () => go('settings');
  document.querySelectorAll('[data-back]').forEach(b => b.onclick = () => go(scr === 'looks' ? lkFrom : 'home'));

  /* ----- new game (and the online lobby) ----- */
  function drawMenu() {
    $('#mSolo').classList.toggle('on', !coop); $('#mCoop').classList.toggle('on', coop && !online); $('#mOnline').classList.toggle('on', online);
    $('#setupT').textContent = online ? 'Partida en línea' : 'Nueva partida';
    $('#setupMain').classList.toggle('hidden', online && !Net.role);
    // In the online room the two can play any game: the tower defense or one of Otros juegos.
    const gsel = roomGame(), arc = gsel !== 'td';
    $('#gameSel').classList.toggle('hidden', !inRoomUI()); $('#setupMain').classList.toggle('arcsel', arc);
    if (inRoomUI()) drawGames(gsel);
    const mp = $('#maps'); mp.innerHTML = '';
    for (const k of mapList()) {
      const m = G.MAPS[k], b = document.createElement('button'), best = Math.max(...Object.keys(G.DIFF).map(d => G.bestFor(k, coop, d))), boss = (m.kit && m.kit.face) || (m.swap && m.swap.K) || 'K';
      b.className = 'mcard' + (k === mapKey ? ' on' : '') + (m.kit ? ' sp' : ''); b.disabled = ro() && k !== mapKey; b.style.setProperty('--s1', m.sky[0]); b.style.setProperty('--s2', m.sky[1]); b.setAttribute('aria-pressed', k === mapKey);
      b.innerHTML = `<img alt="" src="${TH['e_' + boss]}">${m.kit ? `<span class="spt">★ ${best ? 'Récord ' + best : 'Especial'}</span>` : best ? `<span class="rec">Récord ${best}</span>` : m.isNew ? '<span class="new">Nuevo</span>' : ''}<span class="mt"><b>${m.name}</b><small>${m.tag}<i>${'★'.repeat(m.stars || 1)}</i></small></span>`;
      b.onclick = () => { if (k === mapKey || ro()) return; mapKey = k; G.sfx('click'); G.loadMap(k); saveMenu(); drawMenu(); };
      mp.appendChild(b);
    }
    $('#mapDesc').textContent = G.MAPS[mapKey].desc;
    const pk = $('#pick'); pk.className = 'pick' + (coop ? ' both' : ''); pk.innerHTML = ''; $('#lblHero').textContent = coop ? 'Héroes' : 'Tu héroe';
    for (const [i, k] of [[0, 'lucho'], [1, 'yorka']]) {
      const d = HERO[k], wrap = document.createElement('div'), b = document.createElement('button'), lk = document.createElement('button'), mine = !online || !Net.connected || heroPick === k;
      b.className = 'hpick' + ((!coop || online) && heroPick === k ? ' on' : ''); b.style.setProperty('--hc', HCOL[i]);
      b.innerHTML = `<img alt="" src="${hth(k)}"><span><b>${d.name}</b><small>${online && Net.connected ? (heroPick === k ? '<em>Tú</em> · ' : 'Tu pareja · ') : ''}${d.role}: ${k === 'lucho' ? 'monedas y golpes' : 'hielo y apoyo'}${coop && !arc ? '<br>construye en el ' + G.MAPS[mapKey].halfNames[i] : ''}</small></span>`;
      b.onclick = () => { if ((coop && !online) || ro()) return; heroPick = k; G.sfx('click'); applyLooks(); if (G.S.mode === 'menu') G.toMenu(); saveMenu(); drawMenu(); };
      lk.className = 'lk'; lk.innerHTML = mine ? 'Cambiar look ›' : '&nbsp;'; lk.disabled = !mine; lk.onclick = () => { if (!mine) return; lkWho = k; lkFrom = 'setup'; go('looks'); };
      wrap.append(b, lk); pk.appendChild(wrap);
    }
    const dv = $('#diff'); dv.innerHTML = '';
    for (const k in G.DIFF) { const b = document.createElement('button'), best = G.bestFor(mapKey, coop, k); b.className = k === diff ? 'on' : ''; b.disabled = ro() && k !== diff; b.innerHTML = `${G.DIFF[k].name}<small>${best ? 'Récord: oleada ' + best : G.DIFF[k].lives + ' vidas'}</small>`; b.onclick = () => { if (ro()) return; diff = k; G.sfx('click'); saveMenu(); drawMenu(); }; dv.appendChild(b); }
    const rl = $('#rules'); rl.innerHTML = '';
    for (const [key, label, opts] of RULES) { const row = document.createElement('div'); row.className = 'rrow'; row.innerHTML = `<span>${label}</span>`; for (const [v, t] of opts) { const b = document.createElement('button'); b.textContent = key === 'waves' && v === 20 ? G.fullWaves(G.MAPS[mapKey]) : t; b.className = rules[key] === v ? 'on' : ''; b.disabled = ro() && rules[key] !== v; b.onclick = () => { if (ro()) return; rules[key] = v; G.sfx('click'); saveMenu(); drawMenu(); }; row.appendChild(b); } rl.appendChild(row); }
    drawOnline();
  }
  // The online room: which game the two play. The owner chooses; the partner sees the owner's choice (it comes in the lobby message).
  const inRoomUI = () => online && !!Net.role && !!G.arc;
  const roomGame = () => !inRoomUI() ? 'td' : !ro() ? G.arc.roomGame() : lobby.game && G.arc.games[lobby.game] ? lobby.game : 'td';
  const GCOL = { td: ['#3f9b4f', '#1b4a35'], horda: ['#cf5f2c', '#52210f'], paint: ['#3a6fd8', '#1b2862'], duelo: ['#b8862a', '#4a330b'], calabozo: ['#7a55c8', '#2a1c52'], nubes: ['#4a9be0', '#1d4a86'] };
  function drawGames(cur) {
    const A = G.arc, img = { td: TH.t_archer_3, horda: TH.e_o, paint: hth(heroPick), duelo: TH.t_cannon_3, calabozo: TH.e_sk, nubes: A.games.nubes && A.games.nubes.pic ? A.games.nubes.pic() : '' };
    const L = [['td', 'Toros y Osos', 'Defensa de torres']].concat(A.order.map(k => [k, A.games[k].name, A.short[k] || '']));
    $('#games').innerHTML = L.map(([k, name, sub]) => { const c = GCOL[k] || ['#4a5a9a', '#232c55']; return `<button class="gpick${k === cur ? ' on' : ''}" data-game="${k}" style="--g1:${c[0]};--g2:${c[1]}" aria-pressed="${k === cur}"${ro() && k !== cur ? ' disabled' : ''}>${k !== 'td' ? '<span class="beta">Beta</span>' : ''}<b>${name}</b><small>${sub}</small>${img[k] ? `<img alt="" src="${img[k]}">` : ''}</button>`; }).join('');
    if (cur !== 'td') A.drawRoom($('#arcRoom'), cur, ro(), lobby.ag); else $('#arcRoom').innerHTML = '';
  }
  $('#games').onclick = e => { const b = e.target.closest('[data-game]'); if (!b || b.disabled || ro()) return; const k = b.dataset.game; if (k === G.arc.roomGame()) return; G.arc.setRoom(k); G.sfx('click'); drawMenu(); };
  // The partner's phone has another version of Otros juegos (it can still play the tower defense).
  const arcOld = () => Net.connected && peer.av !== undefined && peer.av !== G.arc.AV;
  $('#mSolo').onclick = () => { if (Net.role) Net.leave(); coop = false; online = false; G.sfx('click'); applyLooks(); G.toMenu(); drawMenu(); };
  $('#mCoop').onclick = () => { if (Net.role) Net.leave(); coop = true; online = false; G.sfx('click'); applyLooks(); G.toMenu(); drawMenu(); };
  $('#mOnline').onclick = () => { coop = true; online = true; lobby.err = ''; G.sfx('click'); drawMenu(); };

  function drawOnline() {
    $('#online').classList.toggle('hidden', !online);
    const inRoom = !!Net.role, play = $('#btnPlay'), host = Net.role === 'host';
    $('#onStart').classList.toggle('hidden', inRoom); $('#onRoom').classList.toggle('hidden', !inRoom);
    $('#onErr').textContent = lobby.err; $('#onErr').classList.toggle('hidden', !lobby.err);
    $('#roomCode').textContent = Net.code || '····';
    const pn = HERO[other(heroPick)].name, gk = roomGame(), gm = gk !== 'td' && G.arc.games[gk];
    $('#onStatus').textContent = !inRoom ? '' : host ? (Net.connected ? '¡' + pn + ' está en la sala! Elige a qué juegan y presiona Jugar.' : !Net.code ? 'Creando la sala…' : Net.wasUp ? pn + ' se desconectó. En cuanto vuelva, siguen.' : 'Esperando a que tu pareja entre…')
      : (Net.connected ? 'Conectados. ' + pn + ' elige el juego y empieza la partida.' : Net.wasUp ? 'Reconectando con la sala ' + Net.code + '…' : Net.ready() ? 'Estás en la sala. Esperando a tu pareja…' : 'Entrando a la sala ' + (Net.code || '') + '…');
    const nt = inRoom && gm && arcOld() ? 'Tu pareja tiene otra versión del juego. Para jugar ' + gm.name + ', recarguen la página los dos.' : inRoom ? lobby.msg : '';
    $('#onNote').textContent = nt; $('#onNote').classList.toggle('hidden', !nt);
    $('#lblHost').textContent = Net.ours ? 'Su sala de siempre:' : host ? 'Tu sala. Pásale este código o el enlace a tu pareja:' : 'Estás en la sala:';
    if (Net.ours && !Net.connected) $('#onStatus').textContent = Net.wasUp ? pn + ' salió de la sala. En cuanto vuelva, siguen.' : 'Esperando a ' + pn + ': que entre a «Nuestra sala» desde su celular.';
    $('#btnShare').classList.toggle('hidden', !host || !Net.code || Net.ours);
    const ours = !!parejaCode(); $('#ours').classList.toggle('hidden', !ours); $('#hostHint').classList.toggle('hidden', ours);
    drawSaved();
    $('#setupFoot').classList.toggle('hidden', online && (!inRoom || !host));
    play.disabled = online && !(host && Net.connected && !(gm && arcOld()));
    if (!online) play.textContent = '¡Jugar!';
    else if (!(host && Net.connected)) play.textContent = 'Esperando a tu pareja…';
    else { const o = gm && G.arc.roomShared(), md = o && gm.modes.find(m => m.k === o.mode); play.innerHTML = '¡Jugar con ' + pn + '!' + (gm ? '<small>' + gm.name + (md ? ' · ' + md.name.toLowerCase() : '') + '</small>' : ''); }
    if (online && host && Net.connected) sendLobby();
  }
  const lobbyMsg = () => ({ t: 'lobby', v: PROTO, map: mapKey, diff, rules, hostHero: heroPick, outfits: G.outfits, looks: MY, game: G.arc ? G.arc.roomGame() : 'td', ag: G.arc ? G.arc.roomShared() : null });
  let lobbyT = 0; function sendLobby() { clearTimeout(lobbyT); lobbyT = setTimeout(() => Net.send(lobbyMsg()), 60); }
  const flash = (b, t) => { const o = b.dataset.t || (b.dataset.t = b.textContent); b.textContent = t; setTimeout(() => { b.textContent = o; }, 1500); };
  $('#btnHost').onclick = () => { audioInit(); if (SET.fs && touchy) goFull(); lobby.err = ''; Net.host(); drawMenu(); };
  $('#btnJoin').onclick = () => { audioInit(); if (SET.fs && touchy) goFull(); lobby.err = ''; Net.join($('#inCode').value); drawMenu(); };
  $('#btnOurs').onclick = () => { const c = parejaCode(); if (!c) return; audioInit(); if (SET.fs && touchy) goFull(); lobby.err = ''; Net.goOurs(Net.ourCode(c)); drawMenu(); };
  $('#inCode').addEventListener('input', e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 6); });
  $('#inCode').addEventListener('keydown', e => { if (e.key === 'Enter') { e.stopPropagation(); $('#btnJoin').click(); } });
  $('#btnLeave').onclick = () => { Net.leave(); peer.looks = null; applyLooks(); G.toMenu(); drawMenu(); };
  $('#btnCopy').onclick = () => { const c = Net.code; if (!c) return; try { navigator.clipboard.writeText(c).then(() => flash($('#btnCopy'), '¡Copiado!'), () => { }); } catch (e) { } };
  // A link that opens the game and walks straight into the room.
  $('#btnShare').onclick = async () => {
    const c = Net.code; if (!c) return; const u = new URL(location.href), q = new URLSearchParams(location.search); u.search = ''; u.hash = ''; for (const k of ['ps', 'net', 'relay', 'srv']) if (q.get(k)) u.searchParams.set(k, q.get(k)); u.searchParams.set('sala', c); const url = u.toString();
    try { if (navigator.share) { await navigator.share({ title: 'Toros y Osos', text: '¡Juguemos Toros y Osos! Mi sala es ' + c, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); flash($('#btnShare'), '¡Enlace copiado!'); } catch (e) { }
  };
  // The partner's room became this phone's (their page reloaded, or they were gone too long): it keeps the game they had picked.
  Net.on('room', () => { if (Net.role === 'host' && lobby.game && G.arc) { G.arc.adopt(lobby.game, lobby.ag); lobby.game = ''; lobby.ag = null; } drawMenu(); });
  // A new room: until its owner says otherwise, it shows the tower defense.
  const freshRoom = () => { lobby.game = ''; lobby.ag = null; lobby.msg = ''; peer.av = undefined; };
  Net.on('joining', () => { freshRoom(); drawMenu(); });
  Net.on('error', msg => { lobby.err = msg; if (G.S.mode !== 'menu') toMenu(false); online = true; coop = true; go('setup', true); });
  Net.on('left', () => { peer.looks = null; freshRoom(); applyLooks(); if (G.S.mode === 'menu') G.toMenu(); drawMenu(); });
  // What this phone tells the other one each time they (re)connect; the game's own part is added by net.js.
  Net.helloExtra = () => ({ hero: heroPick, outfit: G.outfits, looks: MY, pareja: parejaCode() || undefined, lg: G.logSig(), sv: G.S.mode === 'menu' ? G.onlineSaved() || undefined : undefined, av: G.arc ? G.arc.AV : 0 });
  const pName = () => HERO[other(heroPick)].name;
  // The partner said hello: a first meeting, or a comeback after a drop.
  Net.on('joined', d => {
    if (d.v !== PROTO) { lobby.err = 'Tu pareja tiene otra versión del juego. Recarguen la página los dos (o cierren y abran el enlace otra vez).'; if (scr === 'setup') drawMenu(); return; }
    lobby.err = ''; peer.av = d.av || 0;
    peer.looks = d.looks || (d.outfit ? { lucho: { o: d.outfit.lucho || 0 }, yorka: { o: d.outfit.yorka || 0 } } : peer.looks); applyLooks(); if (G.S.mode === 'menu') G.toMenu();
    pairUp(d.pareja); peer.sv = G.okSave(d.sv) ? d.sv : null;
    const lg = G.logSig(); if (Array.isArray(d.lg) && (d.lg[0] !== lg[0] || d.lg[1] !== lg[1])) sendLog();
    parejaSync();
    G.sfx('level'); buzz(30);
    if (d.needStart) sendStart();
    else if (G.S.mode === 'menu' && Net.role === 'host') Net.send(lobbyMsg());
    if (G.S.mode !== 'menu' && G.S.online && d.again) G.ui.toast(pName() + ' volvió a la partida', 'good');
    if (scr === 'setup') drawMenu();
  });
  // The link has been down for a moment. It comes back by itself; the game goes on meanwhile.
  Net.on('lost', d => {
    if (d && d.bye && Net.role === 'guest' && !Net.ours && G.S.mode === 'menu') { roomClosed(); return; }
    if (G.S.mode !== 'menu' && G.S.online) G.ui.toast(d && d.bye ? pName() + ' cerró el juego' : 'Se cortó la conexión con ' + pName() + '. Reconectando…', 'bad');
    if (scr === 'setup') drawMenu();
  });
  function roomClosed() { Net.leave(true); lobby.err = pName() + ' cerró la sala. Pueden crear otra.'; online = true; coop = true; peer.looks = null; applyLooks(); G.toMenu(); if (scr === 'setup') drawMenu(); }
  // This phone took the game over (the partner's screen went off), or handed it back.
  Net.on('lead', d => {
    afterSwap(); const n = pName();
    if (G.S.husk) G.ui.toast(n + ' no está en pantalla: tú puedes empezar la siguiente partida', '');
    else G.ui.toast(d.why === 'away' ? n + ' apagó la pantalla: la partida sigue en tu celular' : d.why === 'gone' ? 'La partida sigue en tu celular' : 'No llega nada del celular de ' + n + ': la partida sigue en el tuyo', 'good');
  });
  Net.on('follow', d => { afterSwap(); note(d.why === 'merge' ? 'Se juntaron las dos partidas: siguen con la de ' + pName() : pName() + ' siguió la partida mientras no estabas. ¡Adelante!', 'good'); });
  // A note for a screen that's off waits until it's back on.
  let noteLater = null; const note = (t, c) => { if (document.hidden) noteLater = [t, c]; else G.ui.toast(t, c); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden && noteLater) { const [t, c] = noteLater; noteLater = null; setTimeout(() => G.ui.toast(t, c), 400); } });
  function afterSwap() { sel.hero = G.NET.me; selectTower(null); setAim(null); buildCards(); waveKey = ''; lastGold = -1; if (!$('#end').classList.contains('hidden')) endButtons(); }
  Net.on('peer', d => { if (G.S.mode === 'menu') return; G.ui.toast(d.away ? pName() + ' apagó la pantalla. La partida sigue; puedes pausarla para esperar.' : pName() + ' volvió a la partida', d.away ? '' : 'good'); });
  Net.on('holding', () => G.ui.toast('Buscando a ' + pName() + '…', ''));
  // Old versions send just an outfit number; new ones send the whole look.
  Net.on('outfit', d => { peer.looks = Object.assign({}, peer.looks, { [d.hero]: { o: d.o || 0 } }); applyLooks(); if (G.S.mode === 'menu') { G.toMenu(); if (scr === 'setup') drawMenu(); } });
  Net.on('look', d => { peer.looks = d.looks || peer.looks; applyLooks(); if (G.S.mode === 'menu') { G.toMenu(); if (scr === 'setup') drawMenu(); } });
  Net.on('lobby', d => {
    if (d.map !== mapKey) { mapKey = d.map; if (!(G.arc && G.arc.on)) G.loadMap(mapKey); }
    diff = d.diff; rules = d.rules; heroPick = other(d.hostHero); lobby.hostHero = d.hostHero; online = true; coop = true; lobby.game = d.game || 'td'; lobby.ag = d.ag || null;
    peer.looks = d.looks || (d.outfits ? { lucho: { o: d.outfits.lucho || 0 }, yorka: { o: d.outfits.yorka || 0 } } : peer.looks);
    if (d.v !== PROTO) lobby.err = 'Tu pareja tiene otra versión del juego. Recarguen la página los dos.';
    applyLooks(); if (G.S.mode === 'menu') G.toMenu(); if (scr === 'setup') drawMenu();
  });
  // The partner went back to the room: this phone goes too.
  Net.on('menu', () => { if (G.S.mode !== 'menu') toMenu(false); online = true; coop = true; go('setup', true); });
  Net.on('start', d => startGuest(d));
  Net.on('endless', () => $('#btnEndless').click());
  Net.on('guestCmd', c => {
    if (c.a === 'pause') { pauseLocal(!!c.on); }
    else if (c.a === 'speed') setSpeed(c.s);
    else if (c.a === 'again' && G.S.mode !== 'play') play();
  });
  // The game's settings, and a checkpoint in case this phone has to carry the game on.
  function sendStart() { Net.send({ t: 'start', v: PROTO, map: G.map.key, diff, rules, me: 1 - G.NET.me, outfits: G.outfits, looks: MY, ep: Net.ep(), gid: G.S.gid, ck: G.saveState() }); }
  function startGuest(d) {
    if (d.v !== PROTO) { lobby.err = 'Tu pareja tiene otra versión del juego. Recarguen la página los dos.'; if (scr === 'setup') drawMenu(); return; }
    if (G.arc && G.arc.on) G.arc.drop();
    audioInit(); online = true; coop = true; mapKey = d.map;
    if (G.map.key !== d.map) G.loadMap(d.map);
    const mine = d.me === 0 ? 'lucho' : 'yorka'; heroPick = mine;
    if (d.looks) peer.looks = d.looks; else if (d.outfits) peer.looks = { lucho: { o: d.outfits.lucho || 0 }, yorka: { o: d.outfits.yorka || 0 } };
    applyLooks();
    G.NET.me = d.me; G.startMirror(d.diff, d.rules); G.S.online = true; G.S.gid = d.gid; diff = d.diff; rules = Object.assign({ gold: 0, lives: 'normal', waves: 20 }, d.rules); runBest = G.bestFor(G.map.key, true, d.diff);
    sel.hero = d.me; selectBuild(null); buildCards();
    for (const id of ['#menu', '#end', '#pause', '#coopHelp']) $(id).classList.add('hidden'); $('#hud').classList.remove('hidden'); clearCards(); $('#toasts').innerHTML = ''; $('#tint').classList.remove('on');
    resetCam(); waveKey = ''; lastGold = -1; keepAwake(true);
    const back = d.ck && d.ck.S && d.ck.S.wave > 0 && d.ck.S.t > 5;   // a saved game picked up again
    howPause(); G.ui.toast(back ? '¡Siguen con la partida guardada! Tú eres ' + HERO[mine].name + ', en el ' + G.map.halfNames[d.me] : '¡Conectados! Tú eres ' + HERO[mine].name + ' y construyes en el ' + G.map.halfNames[d.me], 'good');
  }
  const resetCam = () => { const c = G.cam; c.yaw = -0.32; c.zoom = 1; c.pitch = .84; c.ty = 0; c.tx = G.W / 2; G.fitCamera(); c.tz = c.homeZ; };
  function play() {
    // Online, the room's owner starts from the room; after a game, whoever is running it can start the next one.
    if (online && !(Net.connected && (G.S.mode === 'menu' ? Net.role === 'host' : !G.S.mirror))) { if (online && Net.role && !Net.connected) G.ui.toast('Espera a que ' + pName() + ' vuelva a conectarse', 'bad'); return; }
    if (online && G.S.mode === 'menu' && roomGame() !== 'td') { if (!arcOld()) { saveMenu(); G.arc.roomLaunch(); } else drawMenu(); return; }   // one of Otros juegos, chosen in the room
    if (!online && Net.role) Net.leave(true);
    audioInit(); saveMenu(); $('#tint').classList.remove('on'); if (SET.fs && touchy) goFull();
    if (G.map.key !== mapKey) G.loadMap(mapKey);
    G.NET.me = online ? (heroPick === 'lucho' ? 0 : 1) : 0;
    runBest = G.bestFor(mapKey, coop, diff);
    if (G.S.gid) G.dropSave(G.S.gid);
    if (online) Net.newGame();
    G.newGame(diff, coop, heroPick, rules); G.S.online = online; sel.hero = G.NET.me; selectBuild(null); buildCards();
    if (online) sendStart();
    enterGame();
    const hn = G.map.halfNames; $('#ctlH0').textContent = 'Lucho · construye en el ' + hn[0]; $('#ctlH1').textContent = 'Yorka · construye en el ' + hn[1];
    if (online) G.ui.toast('Tú eres ' + HERO[heroPick].name + ' y construyes en el ' + G.map.halfNames[G.NET.me] + '. ¡Suerte!', 'good');
    else if (coop) { $('#ctl0').innerHTML = ctlList(CTRL.p0).map(x => '<li>' + x + '</li>').join(''); $('#ctl1').innerHTML = ctlList(CTRL.p1).map(x => '<li>' + x + '</li>').join(''); padNote(); G.S.paused = true; $('#coopHelp').classList.remove('hidden'); }
    else G.ui.toast(G.map.txt && G.map.txt.tip ? G.map.txt.tip : G.map.market === 'office' ? 'Cada oleada trae su clima laboral: míralo arriba a la derecha. ¡Y cuidado con las juntas!' : G.map.market === 'beach' ? 'Cada oleada trae su día de playa: míralo arriba a la derecha. ¡Y cuidado con los vendedores de tiempo compartido!' : G.map.market ? 'El mercado cambia en cada oleada: míralo arriba a la derecha' : G.map.eruption ? 'Cuidado: el volcán apaga torres con lava' : 'Elige una torre abajo y colócala junto al camino', '');
    // a one-time tip for phones held upright
    if (touchy && innerHeight > innerWidth) { try { if (!localStorage.getItem('toros-osos-rot')) { localStorage.setItem('toros-osos-rot', '1'); setTimeout(() => G.ui.toast('Tip: gira el celular para ver más isla', ''), 2600); } } catch (e) { } }
  }

  function enterGame() {
    for (const id of ['#menu', '#end', '#pause', '#coopHelp']) $(id).classList.add('hidden'); $('#hud').classList.remove('hidden'); clearCards(); $('#toasts').innerHTML = '';
    resetCam(); setSpeed(1); waveKey = ''; lastGold = -1; keepAwake(true); saveT = 0;
    howPause();
  }
  // Pick up the game saved on this device where it was left.
  function resume() {
    const st = G.savedGame(); if (!st) { drawSaved(); return; }
    if (Net.role) Net.leave(true);
    online = false; coop = !!st.S.coop; diff = st.S.diffKey; rules = Object.assign({ gold: 0, lives: 'normal', waves: 20 }, st.S.rules); mapKey = st.map; if (!coop) heroPick = st.heroes[0][0];
    audioInit(); saveMenu(); $('#tint').classList.remove('on'); if (SET.fs && touchy) goFull();
    G.NET.me = 0; runBest = G.bestFor(mapKey, coop, diff);
    if (!G.loadState(st)) { G.dropSave(); drawSaved(); G.ui.toast('No se pudo abrir la partida guardada.', 'bad'); return; }
    G.S.online = false; sel.hero = 0; selectBuild(null); buildCards(); enterGame();
    G.ui.toast('Partida recuperada: ' + (G.S.waveActive ? 'oleada ' + G.S.wave + ' en curso' : G.S.wave + ' oleadas superadas') + '. ¡A seguir!', 'good');
    if (coop && touchy) G.ui.toast('Lucho construye en el ' + G.map.halfNames[0] + ', Yorka en el ' + G.map.halfNames[1], '');
  }
  // The "Continue" buttons on the home and setup screens.
  const savedText = (st, on) => G.MAPS[st.map].name + ' · ' + (st.S.waveActive ? 'oleada ' + st.S.wave : st.S.wave + (st.S.wave === 1 ? ' oleada superada' : ' oleadas superadas')) + ' · ' + (on ? 'en línea' : st.S.coop ? 'juntos' : HERO[st.heroes[0][0]].name) + ' · ' + G.DIFF[st.S.diffKey].name.toLowerCase();
  // An online game the two can pick up again from their room: the newest one kept by this phone, by the partner's or by the room.
  function onlineSave() {
    const done = new Set(G.gameLog().map(g => g.id));
    return [G.onlineSaved(), peer.sv, Net.roomCk && Net.roomCk.ck].filter(st => G.okSave(st) && st.S.coop && !done.has(st.gid)).sort((a, b) => (b.at || 0) - (a.at || 0))[0] || null;
  }
  function drawSaved() {
    const st = G.savedGame(), on = online && Net.role === 'host' && Net.connected && G.S.mode === 'menu' ? onlineSave() : null, show = online ? on : st;
    $('#hCont').classList.toggle('hidden', !st); $('#sCont').classList.toggle('hidden', !show);
    if (st) $('#hCont').lastChild.textContent = savedText(st);
    if (show) $('#sCont').innerHTML = `<b>Guardada</b> Continuar: ${savedText(show, online)}<span>›</span>`;
  }
  function resumeOnline() {
    const st = onlineSave(); if (!st || !(Net.connected && Net.role === 'host' && G.S.mode === 'menu')) { drawSaved(); return; }
    audioInit(); saveMenu(); $('#tint').classList.remove('on'); if (SET.fs && touchy) goFull();
    mapKey = st.map; diff = st.S.diffKey; rules = Object.assign({ gold: 0, lives: 'normal', waves: 20 }, st.S.rules);
    G.NET.me = heroPick === 'lucho' ? 0 : 1; runBest = G.bestFor(mapKey, true, diff);
    Net.newGame();
    if (!G.loadState(st)) { G.dropOnline(st.gid); drawSaved(); G.ui.toast('No se pudo abrir la partida guardada.', 'bad'); return; }
    G.S.online = true; G.S.speed = 1; G.S.paused = false; sel.hero = G.NET.me; selectBuild(null); buildCards();
    sendStart(); enterGame();
    G.ui.toast('Partida recuperada: ' + (G.S.waveActive ? 'oleada ' + G.S.wave + ' en curso' : G.S.wave + ' oleadas superadas') + '. ¡A seguir!', 'good');
  }
  $('#hCont').onclick = resume; $('#sCont').onclick = () => online ? resumeOnline() : resume();

  /* ----- characters: outfits, colours, glasses, hats and capes ----- */
  const COLS = {
    top: ['#16161b', '#f4f4ee', '#d9483b', '#ff5fa2', '#ff8a3d', '#ffc83d', '#5fd24a', '#2f9a5a', '#4f8dff', '#1f2a4a', '#7a4fd0', '#8a6a4a'],
    bottom: ['#cdb58a', '#2b3350', '#36466e', '#16161b', '#59636f', '#f4f4ee', '#d9483b', '#2f6f4a', '#8a6a4a', '#c8283c'],
    hair: ['#17171b', '#4a2f1d', '#7a4a2a', '#c9a46a', '#e8d08a', '#9aa0aa', '#d9483b', '#ff6fae', '#4f8dff', '#7a4fd0']
  };
  const HATS = [['none', 'Nada'], ['gorra', 'Gorra blanca'], ['cap', 'Gorra'], ['hat', 'Sombrero'], ['crown', 'Corona'], ['phones', 'Audífonos'], ['bow', 'Moño'], ['santa', 'Navideño'], ['helmet', 'Casco']];
  const CAPES = [['none', 'Sin capa'], ['red', 'Roja'], ['blue', 'Azul'], ['gold', 'Dorada'], ['purple', 'Morada'], ['black', 'Negra'], ['pink', 'Rosa']];
  const GLASSES = [['none', 'Sin lentes'], ['normal', 'Normales'], ['sun', 'De sol']];
  function drawLooks() {
    const lock = online && Net.role && Net.connected ? heroPick : null; if (lock) lkWho = lock;
    const k = lkWho, L = (lkBeach ? MY.beach : MY)[k] || {}, R = VOX.look(k, L), P = VOX.LOOKS[k];
    document.querySelectorAll('#lkSet button').forEach(b => { b.classList.toggle('on', (b.dataset.s === '1') === lkBeach); b.style.setProperty('--hc', b.dataset.s === '1' ? '#1fa3c8' : '#6b7280'); });
    document.querySelectorAll('#lkWho button').forEach((b, i) => { b.classList.toggle('on', b.dataset.k === k); b.classList.toggle('hidden', !!lock && b.dataset.k !== lock); b.style.setProperty('--hc', HCOL[i]); });
    lkH = heroHeight(k);
    const row = (t, h) => `<h3 class="lbl">${t}</h3><div class="opts">${h}</div>`;
    const opt = (f, v, t, on) => `<button class="opt${on ? ' on' : ''}" data-f="${f}" data-v="${v}" aria-pressed="${on}">${t}</button>`;
    const sw = (f, c, on) => `<button class="sw${on ? ' on' : ''}" data-f="${f}" data-v="${c}" style="--c:${c}" aria-label="Color" aria-pressed="${on}"></button>`;
    $('#lkBody').innerHTML = row('Atuendo', P.map((p, i) => opt('o', i, p.name, (L.o || 0) === i)).join(''))
      + (R.style === 'swim' ? '' : row('Color de arriba', opt('top', '', 'Original', !L.top) + COLS.top.map(c => sw('top', c, L.top === c)).join('')))
      + row('Color de abajo', opt('bottom', '', 'Original', !L.bottom) + COLS.bottom.map(c => sw('bottom', c, L.bottom === c)).join(''))
      + row('Pelo', COLS.hair.map(c => sw('hair', c, R.hair === c)).join(''))
      + row('Lentes', GLASSES.map(([v, t]) => opt('glasses', v, t, R.glasses === v)).join(''))
      + row('Sombrero', HATS.map(([v, t]) => opt('hat', v, t, R.hat === v)).join(''))
      + row('Capa', CAPES.map(([v, t]) => opt('cape', v, t, R.cape === v)).join(''));
  }
  function lookChanged(k) {
    applyLooks(); G.restyleHero(k); saveMenu(); drawLooks();
    if (online && Net.connected) { if (Net.role === 'guest') Net.send({ t: 'look', looks: MY }); else sendLobby(); }
  }
  $('#lkBody').onclick = e => {
    const b = e.target.closest('button[data-f]'); if (!b) return; const k = lkWho, f = b.dataset.f, v = b.dataset.v, set = lkBeach ? MY.beach : MY, L = set[k] = Object.assign({}, set[k]);
    if (f === 'o') { L.o = +v; delete L.top; delete L.bottom; } else if (v === '') delete L[f]; else L[f] = v;
    G.sfx('click'); buzz(8); lookChanged(k);
  };
  document.querySelectorAll('#lkWho button').forEach(b => b.onclick = () => { if (lkWho === b.dataset.k) return; lkWho = b.dataset.k; G.sfx('click'); for (const h of G.heroes) if (h.g) h.g.rotation.y = h.ang; lkRot = -.32; lkHold = 1.2; drawLooks(); });
  document.querySelectorAll('#lkSet button').forEach(b => b.onclick = () => { const v = b.dataset.s === '1'; if (v === lkBeach) return; lkBeach = v; G.sfx('click'); applyLooks(); G.restyleHero('lucho'); G.restyleHero('yorka'); lkHold = 1.2; drawLooks(); });
  $('#lkRand').onclick = () => {
    const k = lkWho, pick = a => a[(Math.random() * a.length) | 0], L = { o: lkBeach && Math.random() < .75 ? 5 : (Math.random() * VOX.LOOKS[k].length) | 0 };
    if (Math.random() < .6) L.top = pick(COLS.top); if (Math.random() < .5) L.bottom = pick(COLS.bottom); if (Math.random() < .35) L.hair = pick(COLS.hair);
    L.glasses = pick(GLASSES)[0]; if (Math.random() < .55) L.hat = pick(HATS.slice(1))[0]; if (Math.random() < .4) L.cape = pick(CAPES.slice(1))[0];
    (lkBeach ? MY.beach : MY)[k] = L; G.sfx('rain'); buzz(15); lookChanged(k);
  };
  $('#lkReset').onclick = () => { if (lkBeach) MY.beach[lkWho] = Object.assign({}, BEACH0[lkWho]); else MY[lkWho] = { o: 0 }; G.sfx('click'); lookChanged(lkWho); };

  /* ----- records ----- */
  let recCoop = false;
  let recTab = 'mios';
  function drawRecords() {
    document.querySelectorAll('#recTabs button').forEach(b => b.classList.toggle('on', b.dataset.t === recTab));
    $('#recMine').classList.toggle('hidden', recTab !== 'mios'); $('#recUs').classList.toggle('hidden', recTab !== 'pareja');
    if (recTab === 'pareja') return drawUs();
    const s = G.stats(), n = v => (v || 0).toLocaleString('es-MX');
    $('#recStats').innerHTML = [['Partidas', s.games], ['Victorias', s.wins], ['Mejor oleada', s.wave], ['Enemigos', s.kills], ['Oro ganado', s.gold], ['Torres', s.towers]].map(([t, v]) => `<div class="stat"><b>${n(v)}</b><span>${t}</span></div>`).join('');
    document.querySelectorAll('#recMode button').forEach(b => b.classList.toggle('on', (b.dataset.m === 'coop') === recCoop));
    const D = Object.keys(G.DIFF); let h = '<tr><th>Mapa</th>' + D.map(k => `<th>${G.DIFF[k].name}</th>`).join('') + '</tr>';
    for (const k of mapList()) h += `<tr><td>${G.MAPS[k].name}</td>` + D.map(d => { const b = G.bestFor(k, recCoop, d); const all = b >= G.fullWaves(G.MAPS[k]); return `<td class="${all ? 'win' : b ? '' : 'no'}">${all ? b + ' ★' : b || '–'}</td>`; }).join('') + '</tr>';
    $('#recTable').innerHTML = h;
  }
  document.querySelectorAll('#recMode button').forEach(b => b.onclick = () => { recCoop = b.dataset.m === 'coop'; G.sfx('click'); drawRecords(); });
  document.querySelectorAll('#recTabs button').forEach(b => b.onclick = () => { recTab = b.dataset.t; G.sfx('click'); if (recTab === 'pareja') parejaSync(); drawRecords(); $('#recUs').scrollTop = 0; });

  /* ----- between the two of them: who is ahead ----- */
  // Every finished game is written down (game.js). Here: the games played together (who was the best player
  // of each one), each one's best game alone on every map, and the latest games.
  const DMUL = { easy: .8, normal: 1, hard: 1.3 }, dayOf = t => new Date(t).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
  function drawUs() {
    const all = G.gameLog(), el = $('#recUs'), n = v => (v || 0).toLocaleString('es-MX'), H = ['lucho', 'yorka'], nm = k => HERO[k].name;
    if (!all.length) { el.innerHTML = '<p class="note">Aquí van a ver quién va ganando entre ustedes. Cada partida que terminen (solos, juntos o en línea) se anota sola, y cuando juegan en línea sus celulares se pasan las partidas para que los dos vean lo mismo.</p>'; return; }
    const kills = { lucho: 0, yorka: 0 }, mvp = { lucho: 0, yorka: 0 }; let combos = 0, together = 0, wonTog = 0;
    const best = {}; // map -> { tog, lucho, yorka }: the best game of each kind
    const better = (a, g) => !a || (g.win ? 1 : 0) - (a.win ? 1 : 0) > 0 || ((g.win ? 1 : 0) === (a.win ? 1 : 0) && g.wave * (DMUL[g.diff] || 1) > a.wave * (DMUL[a.diff] || 1));
    for (const g of all) {
      const b = best[g.map] = best[g.map] || {};
      for (const [k, kl, , c] of g.h) if (k in kills) { kills[k] += kl || 0; combos += c || 0; }
      if (g.h.length === 2) {
        together++; if (g.win) wonTog++;
        const a = g.h.find(x => x[0] === 'lucho'), y = g.h.find(x => x[0] === 'yorka');
        if (a && y && a[1] !== y[1]) mvp[a[1] > y[1] ? 'lucho' : 'yorka']++;
        if (better(b.tog, g)) b.tog = g;
      } else if (g.h[0] && g.h[0][0] in kills && better(b[g.h[0][0]], g)) b[g.h[0][0]] = g;
    }
    const lead = mvp.lucho === mvp.yorka ? '' : mvp.lucho > mvp.yorka ? 'lucho' : 'yorka';
    let h = '<h3 class="lbl">Juntos: mejor de la partida</h3>';
    h += together ? `<div class="vs">${H.map(k => `<div class="${lead === k ? 'lead' : ''}"><b style="color:${HCOL[H.indexOf(k)]}">${mvp[k]}</b><span>${nm(k)}</span></div>`).join('')}</div><p class="note">Cuando juegan juntos, gana la partida quien derrota más enemigos.</p>`
      : '<p class="note">Todavía no terminan una partida juntos. Cuando lo hagan, aquí se ve quién fue el mejor de cada una.</p>';
    h += '<div class="statg">' + [['Juntos', together], ['Ganadas juntos', wonTog], ['Combos', combos], ['Enemigos de ' + nm('lucho'), kills.lucho], ['Enemigos de ' + nm('yorka'), kills.yorka], ['Partidas', all.length]].map(([t, v]) => `<div class="stat"><b>${n(v)}</b><span>${t}</span></div>`).join('') + '</div>';
    const cell = (g, top) => !g ? '<td class="no">–</td>' : `<td class="${g.win ? 'win' : top ? 'top' : ''}">${g.wave}${g.win ? ' ★' : ''}<small>${(G.DIFF[g.diff] || { name: '' }).name.charAt(0)}</small></td>`;
    h += '<h3 class="lbl">Mejor oleada por mapa</h3><table class="rec"><tr><th>Mapa</th><th>Juntos</th><th>' + nm('lucho') + '</th><th>' + nm('yorka') + '</th></tr>';
    for (const k of mapList()) { const b = best[k] || {}, L = b.lucho, Y = b.yorka, lt = L && better(Y, L), yt = Y && better(L, Y); h += `<tr><td>${G.MAPS[k].name}</td>${cell(b.tog)}${cell(L, lt && !yt)}${cell(Y, yt && !lt)}</tr>`; }
    h += '</table><p class="note">Lucho y Yorka: su mejor partida jugando solos. ★ = ganaron el mapa. La letra es la dificultad.</p>';
    const how = g => g.h.length === 2 ? (g.mode === 'linea' ? 'en línea' : 'juntos') : nm(g.h[0][0]) + (g.h[0][0] === 'yorka' ? ' sola' : ' solo');
    const res = g => g.win ? (g.h.length === 2 ? '¡Ganaron!' : '¡Ganó!') : g.wave + (g.wave === 1 ? ' oleada' : ' oleadas');
    const star = g => { if (g.h.length !== 2) return ''; const a = g.h.find(x => x[0] === 'lucho'), y = g.h.find(x => x[0] === 'yorka'); return a && y && a[1] !== y[1] ? ' · mejor: ' + nm(a[1] > y[1] ? 'lucho' : 'yorka') : ''; };
    h += '<h3 class="lbl">Últimas partidas</h3><ul class="games">' + all.slice(-8).reverse().map(g => `<li><span><b>${G.MAPS[g.map].name}</b> <small>${dayOf(g.at)} · ${how(g)}${star(g)}</small></span><em>${res(g)}</em></li>`).join('') + '</ul>';
    el.innerHTML = h;
  }
  // The couple's code: the same on both phones once they've played online together. Their room and their games hang from it.
  const PAREJA = 'toros-osos-pareja', okPareja = c => typeof c === 'string' && /^[a-z0-9]{10}$/.test(c);
  const parejaCode = () => { try { const c = localStorage.getItem(PAREJA); return okPareja(c) ? c : ''; } catch (e) { return ''; } };
  function pairUp(theirs) {
    const mine = parejaCode();
    if (okPareja(theirs) && (!mine || theirs < mine)) { try { localStorage.setItem(PAREJA, theirs); } catch (e) { } }
    else if (!mine && !okPareja(theirs) && Net.role === 'host') {
      const c = Array.from(crypto.getRandomValues(new Uint8Array(10)), b => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');
      try { localStorage.setItem(PAREJA, c); } catch (e) { } Net.send({ t: 'pareja', c });
    }
  }
  Net.on('pareja', d => { pairUp(d.c); if (scr === 'setup') drawMenu(); });
  // The two lists of games are shared when they differ, so both phones show the same ranking.
  function sendLog() { const all = G.gameLog(); for (let i = 0; i < all.length; i += 60) Net.send({ t: 'log', g: all.slice(i, i + 60) }); }
  Net.on('log', d => { if (G.addGames(d.g) && scr === 'records') drawRecords(); });
  // A finished online game: the phone that ran it passes its copy on right away.
  G.onLogged = g => { if (G.S.online && !G.S.mirror && Net.connected) Net.send({ t: 'log', g: [g] }); };
  // With the room server running, the couple's games are kept there too (a phone can get lost).
  let pSyncing = false;
  function parejaSync() {
    const c = parejaCode(); if (!Net.http || !c || pSyncing) return; pSyncing = true;
    const url = Net.http + '/pareja/' + c; let last = 0; try { last = +localStorage.getItem('toros-osos-pareja-sent') || 0; } catch (e) { }
    const mine = G.gameLog().filter(g => g.at > last).slice(-300);
    (mine.length ? fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ games: mine }) }).then(r => { if (r.ok) try { localStorage.setItem('toros-osos-pareja-sent', String(Math.max(...mine.map(g => g.at)))); } catch (e) { } }) : Promise.resolve())
      .catch(() => { }).then(() => fetch(url)).then(r => r.json()).then(d => { if (d && d.ok && G.addGames(d.games) && scr === 'records') drawRecords(); }).catch(() => { }).then(() => { pSyncing = false; });
  }

  /* ----- how to play ----- */
  let howTab = 'basico';
  const goalOf = m => m.txt && m.txt.goal ? m.txt.goal : m.market === 'office' ? 'Recursos Humanos' : m.market === 'beach' ? 'el hotel' : m.market ? 'la Bolsa' : 'el castillo';
  function drawHow() {
    document.querySelectorAll('#howTabs button').forEach(b => b.classList.toggle('on', b.dataset.t === howTab));
    const m = G.MAPS[mapKey], it = (img, tag, name, desc) => `<div class="it"><img alt="" src="${img}"><div><span class="tag">${tag}</span><b>${name}</b><p>${desc}</p></div></div>`;
    let h = '';
    if (howTab === 'basico') h = `<ol class="steps"><li>Los enemigos salen por los caminos y van hacia ${goalOf(m)}. Cada uno que llega les quita vidas.</li><li>Elige una torre en la barra de abajo y toca un espacio libre junto al camino. Las torres atacan solas.</li><li>Cada enemigo derrotado da oro. Úsalo para construir más torres o para mejorarlas (toca una torre).</li><li>Tu héroe también pelea. Toca el suelo para moverlo y usa sus dos habilidades.</li><li>Entre oleadas tienen 20 segundos. Si adelantan la oleada, ganan oro extra.</li><li>Sobrevivan a todas las oleadas para ganar. ${m.kit ? 'Cada cinco oleadas llega un jefe.' : 'Los jefes casi siempre son un oso y un toro, igual de fuertes.'}</li>${m.kit ? '<li><b>Mapa especial:</b> las torres llegan a nivel 3 y luego eligen una de dos especialidades. Cada pocas oleadas escogen un regalo entre tres. Toca a un enemigo para marcarlo: todas las torres que lo alcancen le disparan primero.</li>' : ''}</ol>`
      + `<h3 class="lbl">Este mapa: ${m.name}</h3><p class="note">${m.txt && m.txt.how ? m.txt.how : m.market === 'office' ? 'Cada oleada trae su clima laboral (quincena, viernes, café, home office…). Las juntas de última hora dejan torres sin trabajar; Inspirar de Yorka las cancela. Si una oleada sale perfecta, Recursos Humanos les da un bono. Y en el cierre de mes… llega la auditoría.' : m.market === 'beach' ? 'Cada oleada trae su día de playa (crucero, happy hour, calor, temporada baja…). Las pláticas de tiempo compartido se llevan torres un rato; Inspirar de Yorka las saca. Si una oleada sale perfecta, los huéspedes dejan cinco estrellas y propina. Y cuando hay olas perfectas… cuidado con la marejada.' : m.market ? 'El mercado cambia en cada oleada: alcista, bajista o lateral. Su oro guardado gana interés. Si hay euforia, cuidado: la burbuja revienta y sale una estampida.' : m.eruption ? 'El volcán lanza lava cada tanto y apaga algunas torres. Los caminos son cortos: construyan rápido.' : m.desc}</p>`;
    else if (howTab === 'torres') h = '<div class="list">' + G.towerKeys().map(k => { const d = TW[k]; return it(TH['t_' + k + '_3'], d.cost + ' de oro', d.name, d.desc + (d.br ? ' <em>Especialidades: ' + d.br[0].name + ' o ' + d.br[1].name + '.</em>' : '')); }).join('') + '</div><p class="note">' + (m.kit ? 'Cada torre se mejora dos veces y después eliges una de sus dos especialidades. ' : 'Cada torre se mejora dos veces. ') + 'Al venderla recuperas el 70% de lo que gastaste.</p>';
    else if (howTab === 'enemigos') {
      const sw = m.swap || {}, keys = [];
      if (m.kit) { for (const w of m.kit.waves) for (const g of w) if (EN[g[0]] && !keys.includes(g[0])) keys.push(g[0]); for (const k of m.kit.extra || []) if (EN[k] && !keys.includes(k)) keys.push(k); }
      else for (const b of ['s', 'g', 'w', 'o', 'b', 'h', 'S', 't', 'B', 'T', 'K', 'R']) { const v = sw[b]; for (const k of Array.isArray(v) ? v : [v || b]) if (EN[k] && !keys.includes(k)) keys.push(k); }
      h = `<p class="note">Enemigos de <b>${m.name}</b>. Cambia el mapa en Nueva partida para ver otros.</p><div class="list">` + keys.map(k => { const e = EN[k]; return it(TH['e_' + k], e.tag ? e.tag : e.boss ? 'Jefe' : e.fly ? 'Vuela' : 'Enemigo', e.name, e.desc); }).join('') + '</div>';
    }
    else if (howTab === 'heroes') h = '<div class="list">' + ['lucho', 'yorka'].map(k => { const d = m.kit && m.kit.heroes && m.kit.heroes[k] ? Object.assign({}, HERO[k], m.kit.heroes[k]) : HERO[k]; return `<div class="it top"><img alt="" src="${hth(k)}"><div><span class="tag">${d.role}</span><b>${d.name}</b>${d.ab.map(a => `<p><em>${a.name}:</em> ${a.desc}</p>`).join('')}</div></div>`; }).join('') + '</div>' + (m.kit && m.kit.duo ? `<div class="list"><div class="it top"><div class="duoIt">${m.kit.duo.icon || ''}</div><div><span class="tag">Los dos juntos</span><b>${m.kit.duo.name}</b><p>${m.kit.duo.desc}</p><p><em>Se carga con cada enemigo derrotado. En pareja tienen que estar cerca uno del otro para usarlo.</em></p></div></div></div>` : '') + '<p class="note">Suben hasta nivel 10. Si caen, vuelven en 8 segundos; en pareja, acércate al otro para levantarlo más rápido. Si los dos golpean al mismo enemigo, hacen combo.</p>';
    else h = `<h3 class="lbl">En el celular</h3><ul class="how"><li><b>Construir:</b> elige una torre abajo, toca el lugar y vuelve a tocar para confirmar.</li><li><b>Mover al héroe:</b> toca el suelo.</li><li><b>Cámara:</b> arrastra con un dedo y pellizca para acercar.</li><li><b>Torres:</b> toca una torre para mejorarla o venderla.</li></ul>`
      + `<h3 class="lbl">Con teclado</h3><ul class="how"><li><kbd>WASD</kbd> o <kbd>flechas</kbd> caminar · <kbd>1</kbd>–<kbd>${m.kit ? m.kit.towers.length : 6}</kbd> elegir torre · <kbd>F</kbd> construir enfrente.</li><li><kbd>Q</kbd> <kbd>E</kbd> habilidades · <kbd>Espacio</kbd> oleada · <kbd>T</kbd> velocidad · <kbd>P</kbd> pausa.</li><li><b>Juntos en la misma compu:</b> Yorka usa <kbd>flechas</kbd>, <kbd>.</kbd> construye, <kbd>,</kbd> cambia de torre y <kbd>K</kbd> <kbd>L</kbd> habilidades.</li></ul>`
      + `<h3 class="lbl">Con control</h3><ul class="how"><li>Stick para caminar, <kbd>A</kbd> construye, <kbd>X</kbd> <kbd>Y</kbd> habilidades, <kbd>LB</kbd> <kbd>RB</kbd> cambian de torre.</li><li>Con un control juega Yorka; con dos, cada quien el suyo.</li></ul>`;
    $('#howBody').innerHTML = h;
  }
  document.querySelectorAll('#howTabs button').forEach(b => b.onclick = () => { howTab = b.dataset.t; G.sfx('click'); drawHow(); $('#scrHow .pb').scrollTop = 0; });

  /* ----- settings ----- */
  function drawSettings() {
    $('#stMusic').value = Math.round(SET.music * 100); $('#stSfx').value = Math.round(SET.sfx * 100);
    document.querySelectorAll('#stQ button').forEach(b => b.classList.toggle('on', b.dataset.v === SET.quality));
    document.querySelectorAll('#stVibe button').forEach(b => b.classList.toggle('on', (b.dataset.v === 'on') === SET.vibe));
    document.querySelectorAll('#stFsAuto button').forEach(b => b.classList.toggle('on', (b.dataset.v === 'on') === SET.fs));
    $('#rowVibe').classList.toggle('hidden', !navigator.vibrate); $('#rowFs').classList.toggle('hidden', !fsOk()); $('#rowFsAuto').classList.toggle('hidden', !fsOk() || !touchy);
    $('#stFs').textContent = document.fullscreenElement ? 'Salir' : 'Activar';
    const r = $('#stReset'); r.textContent = 'Borrar'; r.dataset.armed = '';
  }
  $('#stMusic').oninput = e => { SET.music = e.target.value / 100; audioLevels(); saveSet(); };
  $('#stSfx').oninput = e => { SET.sfx = e.target.value / 100; audioLevels(); saveSet(); };
  $('#stSfx').onchange = () => G.sfx('coin');
  document.querySelectorAll('#stQ button').forEach(b => b.onclick = () => { SET.quality = b.dataset.v; saveSet(); applyQuality(); G.sfx('click'); drawSettings(); });
  document.querySelectorAll('#stVibe button').forEach(b => b.onclick = () => { SET.vibe = b.dataset.v === 'on'; saveSet(); buzz(30); G.sfx('click'); drawSettings(); });
  document.querySelectorAll('#stFsAuto button').forEach(b => b.onclick = () => { SET.fs = b.dataset.v === 'on'; saveSet(); G.sfx('click'); drawSettings(); });
  $('#stFs').onclick = () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => { }); else goFull(); setTimeout(drawSettings, 300); };
  $('#stReset').onclick = () => { const r = $('#stReset'); if (!r.dataset.armed) { r.dataset.armed = '1'; r.textContent = '¿Seguro? Toca otra vez'; G.sfx('error'); return; } G.resetRecords(); r.dataset.armed = ''; r.textContent = 'Borrados'; G.sfx('sell'); };

  /* ----- the menu camera: the island, or the hero being dressed, sits in the space the panel leaves free ----- */
  const vo = { x: 0, y: 0 }, span = { key: '', x: 1, y: 1 }, hbox = new T.Box3(), hsz = new T.Vector3();
  let lkRot = -.32, lkHold = 0, lkH = 1.4;
  function heroHeight(k) { const h = G.heroes.find(o => o.key === k); if (!h) return 1.4; hbox.setFromObject(h.g); hbox.getSize(hsz); return Math.max(.8, hsz.y); }
  function freeRect() {
    const w = innerWidth, h = innerHeight, side = w > h; let x0 = 0, y0 = 0, x1 = w, y1 = h;
    for (const el of document.querySelectorAll(SCR[scr] + '[data-cover],' + SCR[scr] + ' [data-cover]')) {
      const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
      if (side) x0 = Math.max(x0, r.right); else if (r.bottom < h * .5) y0 = Math.max(y0, r.bottom); else y1 = Math.min(y1, r.top);
    }
    if (x1 - x0 < 140) x0 = 0; if (y1 - y0 < 120) { y0 = 0; y1 = h; }
    return { x0, y0, x1, y1, w, h };
  }
  // How big the island looks on screen at the normal camera, so the menu can shrink it into the free space.
  function islandSpan(w, h) {
    const c = G.cam, key = G.map.key + '|' + w + 'x' + h + '|' + c.base.toFixed(2); if (span.key === key) return span;
    const keep = [c.zoom, c.tx, c.tz, c.yaw, c.pitch, c.ty], cam = G.camera; cam.clearViewOffset();
    c.zoom = 1; c.tx = G.W / 2; c.tz = c.homeZ; c.yaw = -.32; c.pitch = .84; c.ty = 0; G.updateCamera();
    let a = 9, b = -9, d = 9, e = -9; for (const [x, y, z] of G.fitPts()) { v3.set(x, y, z).project(cam); a = Math.min(a, v3.x); b = Math.max(b, v3.x); d = Math.min(d, v3.y); e = Math.max(e, v3.y); }
    [c.zoom, c.tx, c.tz, c.yaw, c.pitch, c.ty] = keep; G.updateCamera();
    span.key = key; span.x = (b - a) / 2 * w; span.y = (e - d) / 2 * h; return span;
  }
  function menuCam(dt, t) {
    const c = G.cam, f = freeRect(), fw = f.x1 - f.x0, fh = f.y1 - f.y0, h = scr === 'looks' && !$('#menu').classList.contains('hidden') && G.heroes.find(o => o.key === lkWho);
    let tx, tz, ty, pitch, yaw, zoom;
    if (h) {
      tx = h.g.position.x; tz = h.g.position.z; ty = lkH * .5; pitch = .32; yaw = -.32;
      zoom = lkH / (.5 * fh / f.h) / (.4618 * c.base);
      if (lkHold > 0) lkHold -= dt; else lkRot += dt * .55; h.g.rotation.y = lkRot;
    } else {
      const s = islandSpan(f.w, f.h); tx = G.W / 2; tz = c.homeZ; ty = 0; pitch = .84; yaw = -.32 + Math.sin(t * .15) * .2;
      zoom = Math.max(s.x / (fw * .9), s.y / (fh * .88), .5);
    }
    const k = Math.min(1, dt * 3.4);
    c.tx += (tx - c.tx) * k; c.tz += (tz - c.tz) * k; c.ty = (c.ty || 0) + (ty - (c.ty || 0)) * k; c.pitch += (pitch - c.pitch) * k; c.yaw += (yaw - c.yaw) * k; c.zoom += (zoom - c.zoom) * k;
    vo.x += (f.w / 2 - (f.x0 + fw / 2) - vo.x) * k; vo.y += (f.h / 2 - (f.y0 + fh / 2) - vo.y) * k;
    G.camera.setViewOffset(f.w, f.h, vo.x, vo.y, f.w, f.h);
  }

  /* ----- first screen ----- */
  const nks = mapList().filter(k => G.MAPS[k].isNew), nk = nks[0];
  if (nk) { const b = $('#hNews'); b.innerHTML = `<b>Nuevo</b> ${nks.length > 1 ? 'Mapas' : 'Mapa'}: ${nks.map(k => G.MAPS[k].name).join(' y ')}<span>›</span>`; b.classList.remove('hidden'); b.onclick = () => { online = false; if (mapKey !== nk) { mapKey = nk; G.loadMap(nk); saveMenu(); } audioInit(); go('setup'); }; }
  // A shared link (?sala=ABCD) walks straight into that room.
  const qs = new URLSearchParams(location.search), sala = (qs.get('sala') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 6);
  if (sala.length === 4 || sala.length === 6) {
    qs.delete('sala'); try { history.replaceState(null, '', location.pathname + (qs.toString() ? '?' + qs : '') + location.hash); } catch (e) { }
    coop = true; online = true; $('#inCode').value = sala; go('setup', true); Net.join(sala);
  } else go('home', true);
  function padNote() { const n = pads().length; $('#padInfo').textContent = (n ? `Mandos conectados: ${n}. ${n === 1 ? 'El mando es de Yorka.' : 'Mando 1 Lucho, mando 2 Yorka.'} Stick para caminar, A construye, X y Y habilidades, LB y RB cambian de torre. ` : '') + 'El mouse o el dedo sirven para los dos: toca un retrato para elegir a quién mueves.'; }
  function howPause() {
    $('#howPause').innerHTML = (touchy && !G.S.coop || touchy && G.S.online
      ? '<li><b>Construir:</b> elige una torre abajo, toca el lugar y vuelve a tocar para confirmar.</li><li><b>Héroe:</b> toca el suelo para moverlo. Las habilidades están junto a su retrato.</li><li><b>Cámara:</b> arrastra con un dedo y pellizca para acercar.</li>'
      : G.S.online
      ? '<li><kbd>WASD</kbd> o <kbd>flechas</kbd> caminar · <kbd>1</kbd>–<kbd>6</kbd> torre · <kbd>F</kbd> construir enfrente.</li><li><kbd>Q</kbd> <kbd>E</kbd> habilidades · <kbd>Espacio</kbd> oleada · <kbd>T</kbd> velocidad.</li><li>La pausa y la velocidad son para los dos.</li>'
      : G.S.coop
      ? '<li><b>Lucho:</b> <kbd>WASD</kbd> caminar, <kbd>1</kbd>–<kbd>6</kbd> o <kbd>R</kbd> torre, <kbd>F</kbd> construir, <kbd>Q</kbd> <kbd>E</kbd> habilidades.</li><li><b>Yorka:</b> <kbd>flechas</kbd> caminar, <kbd>,</kbd> torre, <kbd>.</kbd> construir, <kbd>K</kbd> <kbd>L</kbd> habilidades.</li><li><kbd>Espacio</kbd> oleada · <kbd>T</kbd> velocidad · <kbd>P</kbd> pausa · <kbd>M</kbd> sonido.</li>'
      : '<li><kbd>WASD</kbd> o <kbd>flechas</kbd> caminar · <kbd>1</kbd>–<kbd>6</kbd> torre · <kbd>F</kbd> construir enfrente.</li><li><kbd>Q</kbd> <kbd>E</kbd> habilidades (se lanzan donde está el mouse).</li><li><kbd>Espacio</kbd> oleada · <kbd>T</kbd> velocidad · <kbd>U</kbd>/<kbd>X</kbd> mejorar o vender · <kbd>Z</kbd>/<kbd>C</kbd> girar cámara.</li>').replace('–<kbd>6</kbd>', '–<kbd>' + KEYS.length + '</kbd>');
  }
  // Back to the menu. Online, leaving a game takes both phones back to the room (tell=false: the partner already left).
  function toMenu(tell = true) {
    if (G.arc && G.arc.on) G.arc.drop();                  // one of the "Otros juegos" was on: put it away first
    if (G.S.online && G.S.mode !== 'menu' && tell) { Net.quit(G.S.gid); if (Net.connected) Net.send({ t: 'menu' }); }
    if (Net.gone && Net.role === 'guest' && !Net.ours) roomClosed();   // the room's owner closed the game meanwhile
    G.toMenu(); $('#tint').classList.remove('on'); selectBuild(null); document.querySelectorAll('.hcard').forEach(c => c.remove()); for (const id of ['#end', '#pause', '#hud', '#coopHelp']) $(id).classList.add('hidden'); $('#menu').classList.remove('hidden'); keepAwake(false); go('setup', true); }
  function pauseLocal(p) { const S = G.S; if (S.mode !== 'play' || !$('#coopHelp').classList.contains('hidden')) return; S.paused = p; $('#pause').classList.toggle('hidden', !p); }
  function setPause(p) { if (isGuestGame()) { Net.cmd({ a: 'pause', on: p }); return; } pauseLocal(p); }
  function setSpeed(s) { if (isGuestGame()) { Net.cmd({ a: 'speed', s }); return; } G.S.speed = s; document.querySelectorAll('#speed button').forEach(b => b.classList.toggle('on', +b.dataset.s === s)); }
  $('#btnPlay').onclick = play;
  $('#btnAgain').onclick = () => { if (isGuestGame()) { Net.cmd({ a: 'again' }); $('#btnAgain').textContent = 'Esperando a ' + pName() + '…'; return; } play(); };
  $('#btnRestart').onclick = () => { if (isGuestGame()) return; play(); };
  $('#btnGo').onclick = () => { $('#coopHelp').classList.add('hidden'); G.S.paused = false; audioInit(); G.ui.toast('Lucho construye en el ' + G.map.halfNames[0] + ', Yorka en el ' + G.map.halfNames[1], 'good'); };
  const quit = () => { if (G.S.mode === 'play' && !G.S.online && G.suspend()) G.ui.toast('Partida guardada. La puedes continuar cuando quieras.', 'good'); toMenu(); };
  $('#btnEndMenu').onclick = quit; $('#btnQuit').onclick = quit;
  $('#btnPause').onclick = () => setPause(true); $('#btnResume').onclick = () => setPause(false);
  $('#btnEndless').onclick = () => { if (G.S.husk) return; if (isGuestGame()) { G.continueEndless(); return; } G.continueEndless(); $('#end').classList.add('hidden'); waveKey = ''; };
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
    if (ptrs.size === 1) drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, lx: e.clientX, moved: false, grab: ground(e.clientX, e.clientY), btn: e.button, touch: e.pointerType !== 'mouse' };
    else if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), zoom: G.cam.zoom }; if (drag) drag.moved = true; }
  });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') { hover.x = e.clientX; hover.y = e.clientY; hover.on = true; }
    if (!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && ptrs.size === 2) { const [a, b] = [...ptrs.values()]; G.cam.zoom = pinch.zoom * pinch.d / Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)); clampCam(); return; }
    if (drag && drag.id === e.pointerId) {
      if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > (drag.touch ? 12 : 7)) drag.moved = true;
      if (G.S.mode === 'menu' && scr === 'looks') { lkRot += (e.clientX - drag.lx) * .012; lkHold = 2.5; }
      drag.lx = e.clientX;
      if (drag.moved && drag.grab && G.S.mode !== 'menu') { G.updateCamera(); const g = ground(e.clientX, e.clientY); if (g) { G.cam.tx += drag.grab.x - g.x; G.cam.tz += drag.grab.z - g.z; clampCam(); } }
    }
  });
  const up = e => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; if (drag && drag.id === e.pointerId) { if (!drag.moved && e.type === 'pointerup') { if (drag.btn === 2) cancel(); else click(e.clientX, e.clientY, drag.touch, e.shiftKey); } drag = null; } };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointerleave', () => { hover.on = false; });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('wheel', e => { e.preventDefault(); G.cam.zoom *= Math.exp(e.deltaY * .0012); clampCam(); }, { passive: false });
  function cancel() { if (sel.build || sel.aim || sel.tower || sel.blk) { selectBuild(null); } }
  function click(cx, cy, touch, shift) {
    const S = G.S; if (S.mode !== 'play' || S.paused) return; const g = ground(cx, cy); if (!g) return; const h = activeHero();
    if (sel.aim) { if (G.useAbility(G.heroes[sel.aim.h], sel.aim.i, g.x, g.z)) { setAim(null); showTip(''); } return; }
    const x = Math.floor(g.x), z = Math.floor(g.z);
    if (sel.blk) { const why = G.blockWhy(g.x, g.z); if (why) { G.sfx('error'); G.ui.toast(why, 'bad'); } else { G.cmdX('block', h, g.x, g.z); sel.blk = false; showTip(''); } return; }
    if (sel.build) {
      const k = sel.build;
      if (touch && !(sel.ghost && sel.ghost.x === x && sel.ghost.z === z)) { sel.ghost = { x, z }; const ok = G.canBuild(k, x, z, h); G.setGhost('m', k, x, z, ok); showTip(ok ? `<b>${TW[k].name}</b><br><span>Toca otra vez para construir aquí.</span>` : `<b>${TW[k].name}</b><br><span>${G.whyNot(k, x, z, h)}</span>`); return; }
      const t = G.buildTower(k, x, z, h);
      if (t) { if (shift && G.S.gold >= TW[k].cost) { sel.ghost = null; } else selectBuild(null); } else { G.sfx('error'); G.ui.toast(G.whyNot(k, x, z, h), 'bad'); }
      return;
    }
    setRay(cx, cy); const hit = ray.intersectObjects(G.towers.map(t => t.g), true)[0]; let t = hit && hit.object.userData.tower; if (!t && Wd.inb(x, z)) t = Wd.tower[Wd.I(x, z)];
    if (t) { G.sfx('click'); selectTower(t); return; }
    if (sel.tower) return selectTower(null);
    const en = S.map.kit && enemyAt(cx, cy, touch);
    if (en) { const was = S.focus === en.id; G.cmdX('focus', h, en.id); G.sfx('click'); if (!was && !tipMark) { tipMark = true; G.ui.toast('Marcado: las torres que lo alcancen le disparan primero. Tócalo otra vez para soltarlo.', 'good'); } return; }
    if (!G.moveHero(h, g.x, g.z)) G.sfx('error');
  }
  let tipMark = false;
  function enemyAt(cx, cy, touch) {
    const r = canvas.getBoundingClientRect(); let best = null, bd = touch ? 30 : 22;
    for (const e of G.enemies) { if (e.alive === false || !e.g) continue; v3.set(e.x, (e.y || 0) + e.g.H * .5, e.z).project(G.camera); const d = Math.hypot((v3.x + 1) / 2 * r.width + r.left - cx, (1 - v3.y) / 2 * r.height + r.top - cy) - (e.def.boss ? 22 : e.def.big ? 9 : 0); if (d < bd) { bd = d; best = e; } }
    return best;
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
    if (S.mode !== 'play') {
      if ($('#menu').classList.contains('hidden') || e.target.tagName === 'INPUT') return;
      if (c === 'Escape' && scr !== 'home') go(scr === 'looks' ? lkFrom : 'home');
      else if (c === 'Enter' && scr === 'setup' && (!document.activeElement || document.activeElement === document.body) && !$('#btnPlay').disabled && !$('#setupFoot').classList.contains('hidden')) play();
      return;
    }
    if (!$('#coopHelp').classList.contains('hidden')) { if (c === 'Enter' || c === 'Space') { e.preventDefault(); $('#btnGo').click(); } return; }
    if (c === 'KeyP') return setPause(!S.paused); if (S.paused) { if (c === 'Escape') setPause(false); return; }
    if (c === 'Space') { e.preventDefault(); G.startWave(); return; }
    if (c.startsWith('Arrow')) e.preventDefault();
    if (sel.tower && sel.tower.lv === 2 && sel.tower.def.br && (c === 'Digit1' || c === 'Digit2')) { const b = $('#tpBr').querySelectorAll('.brb')[c === 'Digit1' ? 0 : 1]; if (b) b.click(); return; }
    if (c === 'KeyV' || c === 'KeyJ') return duoClick();
    for (const h of G.heroes) {
      const k = ctrlOf(h); if (!k) continue;
      const pi = k.pick.indexOf(c); if (pi >= 0) { if (KEYS[pi]) { kbPick(h, KEYS[pi]); h.kb = true; } return; }
      if (has(k.cycle, c)) return heroCycle(h);
      if (has(k.act, c)) { h.kb = true; return G.heroAct(h); }
      if (has(k.ab, c)) return heroAbility(h, k.ab.indexOf(c));
    }
    if (c === 'Escape') { if (sel.build || sel.aim || sel.tower || sel.blk) cancel(); else setPause(true); }
    else if (c === 'KeyT') setSpeed(S.speed % 3 + 1); else if (c === 'KeyM') $('#btnSound').click();
    else if (c === 'KeyU' && sel.tower) $('#tpUp').click(); else if (c === 'KeyX' && sel.tower) $('#tpSell').click();
    else if (c === 'KeyZ') G.cam.yaw -= .2; else if (c === 'KeyC') G.cam.yaw += .2;
  });
  addEventListener('keyup', e => { held[e.code] = false; });
  addEventListener('blur', () => { for (const k in held) held[k] = false; });
  addEventListener('resize', () => G.fitCamera());
  document.addEventListener('visibilitychange', () => { if (document.hidden && G.S.mode === 'play' && G.S.waveActive && !G.S.online) setPause(true); if (document.hidden) G.autosave(); });
  addEventListener('pagehide', () => G.autosave());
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
          if (edge(4)) heroCycle(h, -1); if (edge(5)) heroCycle(h, 1); if (edge(9)) G.startWave(); if (edge(1)) duoClick();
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
    const S = G.S; if (S.mode === 'menu' || S.mode === 'arcade') return;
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
      else { const pv = G.wavePreview(S.wave + 1); $('#wcN').textContent = 'Oleada ' + (S.wave + 1); $('#chips').innerHTML = pv.map(p => `<span class="chip" title="${EN[p.type].name}"><img alt="${EN[p.type].name}" src="${TH['e_' + p.type]}">×${p.count}</span>`).join(''); const a = pv.reduce((s, p) => s + p.N, 0), b = pv.reduce((s, p) => s + p.S, 0); const ls = S.map.laneShort || { N: 'Norte', S: 'Sur' }; $('#lanes').textContent = !S.map.paths.S ? 'Todos por el mismo camino' : (a ? ls.N + ': ' + a : '') + (a && b ? ' · ' : '') + (b ? ls.S + ': ' + b : ''); }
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

  /* ---------- the newer buttons: the power of the two, gifts, blockades ---------- */
  const DUOI = '<svg viewBox="0 0 34 34"><path d="M17 29 6 18a6.3 6.3 0 0 1 9-9l2 2 2-2a6.3 6.3 0 0 1 9 9z" fill="#ff6fae" stroke="#fff" stroke-width="1.6"/></svg>';
  const GI = {
    dmg: '<svg viewBox="0 0 34 34"><path d="M24 4l6 0 0 6-14 14-6-6z" fill="#dfe6ff" stroke="#5b6aa8" stroke-width="1.5"/><path d="M8 20l6 6-4 4-3-3-3 3-2-2 3-3-3-3z" fill="#ffc83d" stroke="#a86a00" stroke-width="1.5"/></svg>',
    rate: '<svg viewBox="0 0 34 34"><path d="M19 3 7 19h8l-2 12 14-18h-9z" fill="#ffe14a" stroke="#a86a00" stroke-width="1.6" stroke-linejoin="round"/></svg>',
    range: '<svg viewBox="0 0 34 34"><circle cx="17" cy="17" r="12" fill="none" stroke="#7ad0ff" stroke-width="2.4"/><circle cx="17" cy="17" r="6.5" fill="none" stroke="#7ad0ff" stroke-width="2.4"/><circle cx="17" cy="17" r="2.2" fill="#ff5a4a"/><path d="M17 2v6M17 26v6M2 17h6M26 17h6" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>',
    gold: '<svg viewBox="0 0 34 34"><circle cx="17" cy="17" r="12" fill="#ffc83d" stroke="#a86a00" stroke-width="2"/><circle cx="17" cy="17" r="7.5" fill="none" stroke="#a86a00" stroke-width="1.6"/><path d="M17 11v12M14 14h5M14 20h5" stroke="#a86a00" stroke-width="2" stroke-linecap="round"/></svg>',
    life: '<svg viewBox="0 0 34 34"><path d="M17 29 6 18a6.3 6.3 0 0 1 9-9l2 2 2-2a6.3 6.3 0 0 1 9 9z" fill="#ff5a4a" stroke="#a8342a" stroke-width="1.6"/><path d="M17 13v8M13 17h8" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></svg>',
    hero: '<svg viewBox="0 0 34 34"><circle cx="17" cy="10" r="5.5" fill="#ffd9b0" stroke="#8a5a2a" stroke-width="1.4"/><path d="M6 30c0-8 5-12 11-12s11 4 11 12z" fill="#4f8dff" stroke="#1d3f8a" stroke-width="1.4"/><path d="M26 4l1.2 2.6 2.8.3-2.1 1.9.6 2.8-2.5-1.4-2.5 1.4.6-2.8-2.1-1.9 2.8-.3z" fill="#ffc83d"/></svg>',
    time: '<svg viewBox="0 0 34 34"><path d="M9 4h16M9 30h16" stroke="#dfe6ff" stroke-width="2.6" stroke-linecap="round"/><path d="M11 5c0 7 6 8 6 12s-6 5-6 12h12c0-7-6-8-6-12s6-5 6-12z" fill="#7ad0ff" stroke="#2a6f8f" stroke-width="1.5"/><path d="M13.500 27c1-3 3.500-4 3.500-6 0 2 2.500 3 3.500 6z" fill="#ffc83d"/></svg>',
    star: '<svg viewBox="0 0 34 34"><path d="M17 3l4.2 9 9.800 1.100-7.300 6.600 2 9.700L17 24.500 8.300 29.400l2-9.700L3 13.100l9.800-1.100z" fill="#ffc83d" stroke="#a86a00" stroke-width="1.6" stroke-linejoin="round"/></svg>',
    duo: '<svg viewBox="0 0 34 34"><path d="M12 25 4 17a4.600 4.600 0 0 1 6.500-6.500L12 12l1.500-1.500A4.600 4.600 0 0 1 20 17z" fill="#4f8dff" stroke="#fff" stroke-width="1.3"/><path d="M22 28l-8-8a4.600 4.600 0 0 1 6.500-6.500L22 15l1.500-1.500A4.600 4.600 0 0 1 30 20z" fill="#ff5fa2" stroke="#fff" stroke-width="1.3"/></svg>',
    shield: '<svg viewBox="0 0 34 34"><path d="M17 3 5 7v9c0 8 5 12 12 15 7-3 12-7 12-15V7z" fill="#8fc0ff" stroke="#1d3f8a" stroke-width="1.6"/><path d="M17 8v18M10 14h14" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".8"/></svg>'
  };
  const giftIcon = g => { const i = g.ico || 'star'; return i.startsWith('t:') ? `<img alt="" src="${TH['t_' + i.slice(2) + '_3']}">` : i.startsWith('e:') ? `<img alt="" src="${TH['e_' + i.slice(2)]}">` : i[0] === '<' ? i : GI[i] || GI.star; };
  const duoB = $('#duo'), blkB = $('#blk'), giftEl = $('#gift');
  let duoKey = '', duoSt = -1, giftSig = '', giftT = 0, giftAt = 0, giftsN = -1, blkN = -1, blkOn = false;
  function duoClick() {
    const S = G.S, k = S.map && S.map.kit; if (S.mode !== 'play' || S.paused || !k || !k.duo) return;
    const st = KIT.duoState(); if (st === 2) { G.cmdX('duo', activeHero()); return; }
    G.sfx('error'); G.ui.toast(st === 1 ? (S.coop ? '¡' + k.duo.name + ' está listo! Acérquense uno al otro para usarlo.' : 'Levántate primero.') : k.duo.name + ' (' + Math.floor(S.duo || 0) + '%): ' + k.duo.desc, st === 1 ? 'good' : '');
  }
  duoB.onclick = duoClick;
  blkB.onclick = () => {
    const S = G.S; if (S.mode !== 'play' || S.paused) return; if (sel.blk) { sel.blk = false; showTip(''); return; }
    if ((S.blk || 0) <= 0) { G.sfx('error'); G.ui.toast('No les quedan bloqueos. Ganan uno al superar cada oleada.', 'bad'); return; }
    selectBuild(null); sel.blk = true; G.sfx('click'); showTip('<b>Bloqueo</b><br><span>Toca una casilla del camino: los enemigos se detienen hasta romperlo.</span>');
  };
  const giftCan = pk => !G.S.online || pk.who === G.NET.me || giftT > 15;
  $('#giftC').onclick = e => { const b = e.target.closest('.gcard'), S = G.S, pk = S.pick; if (!b || !pk || performance.now() - giftAt < 500) return; if (!giftCan(pk)) { G.sfx('error'); return; } G.cmdX('gift', S.online ? G.heroes[G.NET.me] : G.heroes[pk.who] || G.heroes[0], b.dataset.id); };
  $('#giftMin').onclick = () => { giftEl.classList.add('min'); $('#giftOpen').classList.remove('hidden'); };
  $('#giftOpen').onclick = () => { giftEl.classList.remove('min'); $('#giftOpen').classList.add('hidden'); };
  function hud2(dt) {
    const S = G.S, play = S.mode === 'play', k = play && S.map && S.map.kit, du = k && k.duo;
    // the power of the two
    duoB.classList.toggle('hidden', !du);
    if (du) {
      if (duoKey !== S.map.key) { duoKey = S.map.key; duoB.querySelector('.dIco').innerHTML = du.icon || DUOI; duoB.title = du.name + ' (V): ' + du.desc; duoSt = -1; }
      const p = Math.min(100, Math.floor(S.duo || 0)), st = KIT.duoState(), key = st * 1000 + p;
      if (key !== duoSt) { duoSt = key; duoB.style.setProperty('--p', p + '%'); duoB.classList.toggle('ready', st === 2); duoB.classList.toggle('apart', st === 1); duoB.querySelector('small').textContent = st === 2 ? '¡Listo!' : st === 1 ? (S.coop ? '¡Júntense!' : 'Listo') : p + '%'; }
    }
    // a gift to choose
    const pk = play && S.pick ? S.pick : null, sig = pk ? pk.opts.join() + '|' + pk.who : '';
    if (sig !== giftSig) {
      giftSig = sig; giftT = 0; giftAt = performance.now(); giftEl.classList.toggle('hidden', !pk); giftEl.classList.remove('min'); $('#giftOpen').classList.add('hidden');
      if (pk) { $('#giftT').textContent = pk.rare ? '¡Regalo dorado!' : 'Elijan un regalo'; $('#giftC').innerHTML = pk.opts.map(id => { const g = k.giftBy[id]; return `<button class="gcard${g.rare ? ' rare' : ''}" data-id="${id}"><span class="gIco">${giftIcon(g)}</span><b>${g.name}</b><small>${g.desc}</small></button>`; }).join(''); selectBuild(null); giftEl.dataset.w = ''; }
    }
    if (pk) {
      giftT += dt; const can = giftCan(pk), who = G.heroes[pk.who] || G.heroes[0], w = (can ? 1 : 0) + '|' + (giftT > 15 ? 1 : 0);
      if (giftEl.dataset.w !== w) { giftEl.dataset.w = w; giftEl.classList.toggle('wait', !can); $('#giftP').textContent = !S.coop ? 'Se queda con ustedes toda la partida.' : !S.online ? 'Le toca elegir a ' + who.name + '. Se queda toda la partida.' : pk.who === G.NET.me ? 'Te toca elegir a ti. Se queda toda la partida.' : can ? who.name + ' no ha elegido: puedes elegir tú.' : who.name + ' está eligiendo…'; }
    }
    if (play && k) { const n = S.gifts ? S.gifts.length : 0; if (n !== giftsN) { giftsN = n; refreshCosts(); if (sel.tower) fillPanel(); } }
    // blockades (Bolivia)
    const bk = play && S.map.blockade; blkB.classList.toggle('hidden', !bk);
    if (bk) { if (S.blk !== blkN) { blkN = S.blk; blkB.querySelector('small').textContent = '×' + (S.blk || 0); blkB.classList.toggle('none', !(S.blk > 0)); } if (blkOn !== !!sel.blk) { blkOn = !!sel.blk; blkB.classList.toggle('on', blkOn); } } else if (sel.blk) sel.blk = false;
    if (viewing && (play || S.mode === 'menu' || S.mode === 'arcade')) viewMap(false, true);
  }

  /* ---------- after a game: the map as it ended, and the numbers of each one ---------- */
  let viewing = false;
  function viewMap(on, quiet) {
    viewing = on; $('#endBack').classList.toggle('hidden', !on); $('#hud').classList.toggle('viewmap', on); if (!quiet) $('#end').classList.toggle('hidden', on);
    if (on) { selectBuild(null); G.hideRing(); const c = G.cam; c.zoom = 1; c.tx = G.W / 2; G.fitCamera(); c.tz = c.homeZ; }
  }
  $('#btnEndMap').onclick = () => { G.sfx('click'); viewMap(true); };
  $('#endBack').onclick = () => { G.sfx('click'); viewMap(false); };
  $('#btnEndStats').onclick = () => { G.sfx('click'); drawStats(); $('#endMain').classList.add('hidden'); $('#endStats').classList.remove('hidden'); };
  $('#btnStatsBack').onclick = () => { G.sfx('click'); $('#endStats').classList.add('hidden'); $('#endMain').classList.remove('hidden'); };
  function drawStats() {
    const S = G.S, hs = G.heroes, st = S.st || [], two = hs.length === 2, f = n => Math.round(n || 0).toLocaleString('es'), val = (i, k) => (st[i] && st[i][k]) || 0;
    // [what, key or function, lower is better]
    const rows = [['Nivel', i => hs[i].lv], ['Bajas con sus manos', 'kills'], ['Bajas de sus torres', 'tk'], ['Daño con sus manos', 'dmg'], ['Daño de sus torres', 'tdmg'], ['Jefes rematados', 'boss'], ['Casillas caminadas', 'walk'], ['Torres construidas', 'built'], ['Mejoras a torres', 'ups'], ['Torres vendidas', 'sold'], ['Oro gastado', 'spent'], ['Poderes usados', 'abil'], ['Daño recibido', 'taken', 1], ['Caídas', 'ko', 1]];
    if (two) rows.push(['Combos', i => hs[i].combos], ['Levantó a su pareja', 'revive']); if (S.map.blockade) rows.push(['Bloqueos puestos', 'blocks']);
    let a = `<div class="stT${two ? ' two' : ''}"><span></span>` + hs.map((h, i) => `<span class="hd hd${two ? i : h.key === 'yorka' ? 1 : 0}">${h.name}</span>`).join('');
    for (const [name, k, low] of rows) { const v = hs.map((h, i) => typeof k === 'function' ? k(i) : val(i, k)), best = two && v[0] !== v[1] ? (v[0] > v[1] === !low ? 0 : 1) : -1; if (!two && !v[0] && k !== 'ko') continue; a += `<span class="l">${name}</span>` + v.map((x, i) => `<span class="v${i === best ? ' best' : ''}">${f(x)}${i === best ? ' ★' : ''}</span>`).join(''); }
    if (two) {   // a title or two for each, for fun
      const T2 = [['walk', 'Maratonista', 'Maratonista'], ['kills', 'Cazador', 'Cazadora'], ['tk', 'Estratega', 'Estratega'], ['built', 'Arquitecto', 'Arquitecta'], ['abil', 'Hechicero', 'Hechicera'], ['revive', 'Ángel de la guarda', 'Ángel de la guarda'], ['boss', 'Matajefes', 'Matajefes'], ['spent', 'Mano suelta', 'Mano suelta'], ['ko', 'Dormilón', 'Dormilona']], med = [[], []];
      for (const [k, m, fm] of T2) { const x = val(0, k), y = val(1, k); if (Math.max(x, y) > 0 && Math.abs(x - y) >= Math.max(1, Math.max(x, y) * .15)) { const w = x > y ? 0 : 1; if (med[w].length < 3) med[w].push(hs[w].key === 'yorka' ? fm : m); } }
      a += '<h4>Títulos de la partida</h4><div class="stMed">' + hs.map((h, i) => med[i].length ? `<span><b>${h.name}:</b> ${med[i].join(', ')}</span>` : '').join('') + (med[0].length + med[1].length ? '' : '<span>Parejos en todo</span>') + '</div>';
    }
    a += '</div>';
    const t = Math.round(S.t || 0), bestT = G.towers.reduce((b, x) => (!b || x.kills > b.kills ? x : b), null), w = S.mode === 'win' ? S.wave : Math.max(0, S.wave - 1);
    let b = '<div class="stT"><h4>La partida</h4>' + [['Tiempo de juego', Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0')], ['Oleadas superadas', w], ['Oleadas perfectas', S.perfect || 0], ['Enemigos derrotados', f(S.kills)], ['Enemigos que se colaron', S.leaks || 0], ['Oro ganado', f(S.earned)], ['Torres en pie', G.towers.length]]
      .concat(bestT && bestT.kills ? [['Mejor torre', bestT.def.name + ' (' + bestT.kills + ' bajas)']] : [])
      .concat(S.map.kit && S.map.kit.duo ? [[S.map.kit.duo.name, val(0, 'duo') + (val(0, 'duo') === 1 ? ' vez' : ' veces')]] : [])
      .map(r => `<span class="l">${r[0]}</span><span class="v">${r[1]}</span>`).join('');
    if (S.map.kit && S.gifts && S.gifts.length) b += '<h4>Regalos elegidos</h4><div class="stMed">' + S.gifts.map(id => { const g = S.map.kit.giftBy[id]; return g ? `<span>${g.name}</span>` : ''; }).join('') + '</div>';
    $('#statsBox').innerHTML = a + b + '</div>';
  }

  /* ---------- frame loop ---------- */
  let lastSpeed = 1, last = performance.now(), tAll = 0, slow = 0, frames = 0, saveT = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const raw = (now - last) / 1000, dt = Math.min(.05, raw); last = now; tAll += dt; const S = G.S, c = G.cam;
    readInput();
    if (S.mirror) { G.clientStep(dt); if (S.mode === 'play' && !$('#end').classList.contains('hidden')) $('#end').classList.add('hidden'); if (S.paused === $('#pause').classList.contains('hidden') && S.mode === 'play') $('#pause').classList.toggle('hidden', !S.paused); }
    else if (S.mode === 'play' && !S.paused && !Net.holding()) { for (let i = 0; i < S.speed; i++) G.step(dt); if ((saveT += dt) > 15) { saveT = 0; G.autosave(); } }
    Net.tick(dt); if (S.online && S.speed !== lastSpeed) { lastSpeed = S.speed; document.querySelectorAll('#speed button').forEach(b => b.classList.toggle('on', +b.dataset.s === S.speed)); }
    for (const f of G.anim) f(tAll, dt);
    if (S.mode === 'menu') { menuCam(dt, tAll); for (const h of G.heroes) { h.g.position.y = Math.abs(Math.sin(tAll * 3 + h.idx)) * .04; h.g.visible = scr !== 'looks' || h.key === lkWho; } }
    else if (G.camera.view && G.camera.view.enabled) G.camera.clearViewOffset();
    if (c.shake > 0) c.shake = Math.max(0, c.shake - dt * 1.4);
    if (S.mode === 'arcade' && G.arc) G.arc.frame(dt, tAll);
    G.updateCamera();
    if (S.mode === 'play') {
      heroGhosts();
      if (hover.on && !drag) {
        const g = (sel.build || sel.aim) && ground(hover.x, hover.y);
        if (g && sel.build) { const x = Math.floor(g.x), z = Math.floor(g.z); G.setGhost('m', sel.build, x, z, G.canBuild(sel.build, x, z, activeHero())); }
        if (g && sel.aim) { G.aimDisc.visible = true; G.aimDisc.position.set(g.x, .07, g.z); }
      }
    }
    setMusic(S.mode !== 'menu' && S.mode !== 'arcade' && G.map.music || null);
    hud(); hud2(dt); tickCards(Math.min(.25, raw)); G.renderer.render(G.scene, G.camera);
    if (!degraded && SET.quality === 'auto' && S.mode === 'play') { frames++; if (raw > .045) slow++; if (frames >= 120) { if (slow > 70) { degraded = true; applyQuality(); } frames = 0; slow = 0; } }
  }
  // What "Otros juegos" (otros.js) borrows from the menu.
  G.ui.kit = { audioInit, goFull, keepAwake, buzz, touchy, SET, go, hero: () => heroPick, other, pName, mapKey: () => mapKey, setHero(k) { if (Net.role) return; heroPick = k; saveMenu(); }, toRoom() { coop = true; online = true; lobby.err = ''; go('setup'); },
    // the online room, for the games of Otros juegos: back to it after a game for two, a note in it, a change of choice in it
    backToRoom() { coop = true; online = true; go('setup', true); }, note(t) { if (lobby.msg === t) return; lobby.msg = t; if (scr === 'setup') drawOnline(); }, roomChanged() { drawMenu(); } };
  $('#hMore').onclick = () => { audioInit(); go('more'); };
  $('#moreBack').onclick = () => go(Net.role ? 'setup' : 'home');
  requestAnimationFrame(frame);
  // Everything is ready: lift the loading screen.
  requestAnimationFrame(() => { const sp = $('#splash'); if (sp) { sp.classList.add('out'); setTimeout(() => sp.remove(), 600); } });
})();
