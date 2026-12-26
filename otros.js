/* Otros juegos (Beta). Three small games that borrow the island, the models and the effects of
   the main game and run their own rules: La Horda, Paintball and Duelo de castillos.
   This file is what the three share: the play screen, the twin sticks, heroes, shots, things on
   the ground, a little path finding, the link between the two phones and the menu.
   Each game lives in its own file and hangs from G.arc.games. */
(function () {
  'use strict';
  const T = THREE, Wd = G.world, Net = G.Net, kit = G.ui.kit, HERO = G.HERO, I = Wd.I, K = Wd.K, SW = Wd.SW;
  const $ = s => document.querySelector(s), clamp = (v, a, b) => v < a ? a : v > b ? b : v, rnd = (a, b) => a + Math.random() * (b - a), hyp = Math.hypot;
  const wrap = a => { while (a > Math.PI) a -= 6.2832; while (a < -Math.PI) a += 6.2832; return a; };
  const A = G.arc = { on: false, games: {}, order: [], heroes: [], mobs: [], shots: [], things: [], my: null, net: null, o: {}, t: 0, nid: 10, paused: false, over: false, wait: 0, dirty: false, clamp, rnd, hyp, wrap };
  let gm = null, group = null;
  const heroes = A.heroes, mobs = A.mobs, shots = A.shots, things = A.things, byId = new Map();

  /* ---------- results, kept apart from the main game's records ---------- */
  let REC = {}; try { REC = JSON.parse(localStorage.getItem('toros-osos-otros') || '{}') || {}; } catch (e) { }
  A.rec = k => REC[k] || (REC[k] = {});
  A.saveRec = () => { try { localStorage.setItem('toros-osos-otros', JSON.stringify(REC)); } catch (e) { } };

  /* ---------- the play screen ---------- */
  const el = document.createElement('div'); el.id = 'arc'; el.className = 'hidden';
  el.innerHTML = '<div id="arcPad"></div>' +
    '<div id="arcTop"><button id="arcMenu" aria-label="Pausa"><svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/></svg></button><div id="arcInfo"></div></div>' +
    '<div id="arcSide"></div><div id="arcToasts"></div><div id="arcBanner"><b></b><span></span></div><div id="arcWait"></div><div id="arcTip"></div><div id="arcActs"></div>' +
    '<div class="astick" id="stL"><small>Caminar</small><i></i></div><div class="astick" id="stR"><small>Apuntar</small><i></i></div>' +
    '<div id="arcOv" class="ov dim hidden"><div class="sheet glass" id="arcSheet"></div></div>';
  document.body.appendChild(el);
  const pad = $('#arcPad'), infoEl = $('#arcInfo'), sideEl = $('#arcSide'), tipEl = $('#arcTip'), actsEl = $('#arcActs'), ovEl = $('#arcOv'), sheetEl = $('#arcSheet'), banEl = $('#arcBanner'), waitEl = $('#arcWait');
  A.toast = function (text, cls = '') { const b = $('#arcToasts'); while (b.childElementCount > 2) b.firstChild.remove(); const t = document.createElement('div'); t.className = 'toast glass ' + cls; t.textContent = text; b.appendChild(t); setTimeout(() => t.remove(), 4600); };
  A.banner = function (a, b) { banEl.firstChild.textContent = a; banEl.lastChild.textContent = b || ''; banEl.className = ''; void banEl.offsetWidth; banEl.className = 'show'; };
  let lastInfo = '', lastSide = '', lastTip = '';
  A.tip = t => { if (t !== lastTip) { lastTip = t; tipEl.textContent = t; } };
  // The same line can carry a couple of buttons for what is right in front of the hero (data-t = the action).
  A.tipHtml = h => { if (h !== lastTip) { lastTip = h; tipEl.innerHTML = h; } };
  tipEl.addEventListener('pointerdown', e => { const b = e.target.closest('[data-t]'); if (!b) return; e.preventDefault(); e.stopPropagation(); press(b.dataset.t); });
  A.hpBar = (hp, max) => `<span class="hpb${hp / max < .3 ? ' low' : ''}"><u style="width:${Math.round(clamp(hp / max, 0, 1) * 100)}%"></u></span>`;
  A.clock = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  // The buttons above the sticks. Each game says which ones it has and keeps them up to date.
  let acts = [], actEls = {}, actState = {};
  A.setActs = function (list) {
    acts = list; actEls = {}; actState = {};
    actsEl.innerHTML = list.filter(b => !b.keyOnly).map(b => `<button class="ab ${b.cls || ''}" data-a="${b.id}"><kbd>${b.key || ''}</kbd><b>${b.name}</b><i></i><u></u></button>`).join('');
    actsEl.querySelectorAll('.ab').forEach(e => { actEls[e.dataset.a] = e; e.addEventListener('pointerdown', ev => { ev.preventDefault(); ev.stopPropagation(); press(e.dataset.a); }); });
  };
  // o: { n: text under the name, off: can't be used now, cd: 0..1 still cooling, hide, name, cls }
  A.act = function (id, o) {
    const e = actEls[id]; if (!e) return; const k = (o.name || '') + '|' + (o.n === undefined ? '' : o.n) + '|' + (o.off ? 1 : 0) + '|' + (o.hide ? 1 : 0) + (o.ghost ? 2 : 0) + '|' + (o.cls || '') + '|' + Math.round((o.cd || 0) * 20);
    if (actState[id] === k) return; actState[id] = k;
    if (o.name) e.children[1].textContent = o.name; e.children[2].textContent = o.n === undefined || o.n === null ? '' : o.n; e.children[3].style.height = Math.round(clamp(o.cd || 0, 0, 1) * 100) + '%';
    e.className = 'ab ' + ((acts.find(b => b.id === id) || {}).cls || '') + (o.off || o.cd > 0 ? ' off' : '') + (o.hide ? ' hide' : '') + (o.ghost ? ' ghost' : '') + (o.cls ? ' ' + o.cls : '');
  };
  function press(id) { if (!A.on || A.over || A.paused || A.wait > 0 || !gm.act) return; gm.act(id); }

  /* ---------- controls: two sticks on a phone, keys and mouse on a computer ---------- */
  const inp = A.inp = { mx: 0, mz: 0, ax: 0, az: 1, aim: false, fire: false, shot: 0, q: 0 };
  const keys = {}, mouse = { x: 0, y: 0, down: false, seen: false }, st = { L: null, R: null }, SR = 54;
  const stEl = { L: $('#stL'), R: $('#stR') };
  function homeSticks() {
    const w = innerWidth, h = innerHeight, p = h > w, y = h - (p ? 78 : Math.min(96, h * .26));
    for (const k of ['L', 'R']) if (!st[k]) { const e = stEl[k]; e.style.left = (k === 'L' ? Math.min(96, w * .2) : w - Math.min(96, w * .2)) + 'px'; e.style.top = y + 'px'; e.firstElementChild.nextElementSibling.style.transform = ''; e.classList.remove('on'); }
  }
  // A game with pad(type, e) takes the touches itself (type: 'down', 'move', 'up') and has no sticks.
  pad.addEventListener('pointerdown', e => {
    if (!A.on) return; e.preventDefault();
    if (gm && gm.pad) { try { pad.setPointerCapture(e.pointerId); } catch (er) { } if (!A.over && !A.paused) gm.pad('down', e); return; }
    if (e.pointerType === 'mouse') { mouse.seen = true; el.classList.add('mouse'); mouse.x = e.clientX; mouse.y = e.clientY; if (e.button === 0) { mouse.down = true; mouse.click = 1; } return; }
    el.classList.remove('mouse'); mouse.seen = false;
    const k = e.clientX < innerWidth / 2 ? 'L' : 'R'; if (st[k]) return;
    st[k] = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t: performance.now(), far: 0 };
    try { pad.setPointerCapture(e.pointerId); } catch (er) { }
    const s = stEl[k]; s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px'; s.classList.add('on');
  });
  pad.addEventListener('pointermove', e => {
    if (A.on && gm && gm.pad) { gm.pad('move', e); return; }
    if (e.pointerType === 'mouse') { mouse.x = e.clientX; mouse.y = e.clientY; mouse.seen = true; return; }
    for (const k of ['L', 'R']) { const s = st[k]; if (s && s.id === e.pointerId) { s.x = e.clientX; s.y = e.clientY; let dx = s.x - s.x0, dy = s.y - s.y0; const l = hyp(dx, dy); if (l > s.far) s.far = l; if (l > SR) { dx *= SR / l; dy *= SR / l; } stEl[k].lastElementChild.style.transform = `translate(${dx}px,${dy}px)`; } }
  });
  const lift = e => { if (A.on && gm && gm.pad) { gm.pad('up', e); return; } if (e.pointerType === 'mouse') { if (e.button === 0 || e.type !== 'pointerup') mouse.down = false; return; } for (const k of ['L', 'R']) if (st[k] && st[k].id === e.pointerId) {
      // the right thumb of a game with tapFire: a quick tap shoots by itself, letting go while aiming shoots that way once
      if (k === 'R' && A.on && gm && gm.tapFire && e.type === 'pointerup' && !st.R.fd) { const s = st.R, dx = s.x - s.x0, dy = s.y - s.y0, l = hyp(dx, dy); if (s.far < SR * .3) { if (performance.now() - s.t < 350) inp.q = 1; } else if (l > SR * .3) inp.q = [dx / l, dy / l]; }
      st[k] = null; stEl[k].lastElementChild.style.transform = ''; homeSticks(); } };
  pad.addEventListener('pointerup', lift); pad.addEventListener('pointercancel', lift); pad.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('keydown', e => {
    if (!A.on || e.target.tagName === 'INPUT') return; const c = e.code;
    if (c === 'Escape' || c === 'KeyP') { if (!A.over) A.pause(!A.paused); e.preventDefault(); return; }
    if (e.repeat) { if (c.startsWith('Arrow') || c === 'Space') e.preventDefault(); return; }
    keys[c] = true; if (c.startsWith('Arrow') || c === 'Space') e.preventDefault();
    const b = acts.find(x => x.code === c && (x.keyOnly || (actEls[x.id] && !/hide|ghost/.test(actEls[x.id].className)))); if (b) press(b.id);
  });
  addEventListener('keyup', e => { keys[e.code] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouse.down = false; st.L = st.R = null; homeSticks(); });
  addEventListener('resize', () => { if (A.on) homeSticks(); });
  const ray = new T.Raycaster(), v2 = new T.Vector2(), gp = new T.Plane(new T.Vector3(0, 1, 0), -.6), v3 = new T.Vector3();
  function readInput() {
    let mx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), mz = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
    if (st.L) { const dx = (st.L.x - st.L.x0) / SR, dy = (st.L.y - st.L.y0) / SR, l = hyp(dx, dy); if (l > .18) { const k = Math.min(1, l) / l; mx = dx * k; mz = dy * k; } }
    inp.mx = mx; inp.mz = mz; inp.aim = false; inp.fire = false; inp.shot = 0;
    if (st.R) { const dx = st.R.x - st.R.x0, dy = st.R.y - st.R.y0, l = hyp(dx, dy); if (l > SR * .3) { inp.aim = true; inp.ax = dx / l; inp.az = dy / l; st.R.f = !(gm && gm.aimFirst) || l > SR * (st.R.f ? .5 : .66); inp.fire = st.R.f; if (st.R.f) st.R.fd = 1; } else st.R.f = false; }
    else if (mouse.seen && A.my) {
      const r = G.renderer.domElement.getBoundingClientRect(); v2.set((mouse.x - r.left) / r.width * 2 - 1, 1 - (mouse.y - r.top) / r.height * 2); ray.setFromCamera(v2, G.camera);
      if (ray.ray.intersectPlane(gp, v3)) { const dx = v3.x - A.my.x, dz = v3.z - A.my.z, l = hyp(dx, dz); if (l > .2) { inp.ax = dx / l; inp.az = dz / l; inp.aim = true; inp.gx = v3.x; inp.gz = v3.z; } }
      inp.fire = mouse.down || !!keys.Space; if (mouse.click) inp.shot = 1;
    } else if (keys.Space) inp.fire = true;
    mouse.click = 0;
    if (inp.q) { const q = inp.q, h = A.my; inp.q = 0; if (h && h.alive && !st.R) { if (q === 1) { const a = gm.tapAim ? gm.tapAim(h) : h.ang; inp.ax = Math.sin(a); inp.az = Math.cos(a); } else { inp.ax = q[0]; inp.az = q[1]; } inp.aim = true; inp.shot = 1; } }
  }

  /* ---------- the ground: where one can walk, see and shoot ---------- */
  const occ = A.occ = new Array(SW * SW).fill(null);          // the thing standing on each cell
  const free = A.free = (cx, cz) => { if (!Wd.inb(cx, cz)) return false; const i = I(cx, cz), k = Wd.kind[i]; return (k === K.GRASS || k === K.PATH) && !Wd.hgt[i] && !Wd.solid[i] && Wd.block[i] !== 7; };
  const open = A.open = (cx, cz) => free(cx, cz) && !occ[I(cx, cz)];
  function pass(e, x, z) {
    const r = e.br || e.r, mine = occ[I(Math.floor(e.x), Math.floor(e.z))];
    for (let i = 0; i < 4; i++) {
      const cx = Math.floor(x + (i & 1 ? r : -r)), cz = Math.floor(z + (i & 2 ? r : -r));
      if (!free(cx, cz)) return false;
      const th = occ[I(cx, cz)]; if (th && th !== mine && !(e.fly && !th.tall)) { A.bump = th; return false; }
    }
    return true;
  }
  // Walk with a body: slide along what is in the way. Says whether the whole step was made.
  A.move = function (e, dx, dz) {
    let ok = true; A.bump = null;
    if (e.fly && !e.land) { e.x += dx; e.z += dz; return true; }
    if (dx) { if (pass(e, e.x + dx, e.z)) e.x += dx; else ok = false; }
    if (dz) { if (pass(e, e.x, e.z + dz)) e.z += dz; else ok = false; }
    return ok;
  };
  A.los = function (x0, z0, x1, z1) {
    const d = hyp(x1 - x0, z1 - z0), n = Math.ceil(d / .35);
    for (let i = 1; i < n; i++) { const cx = Math.floor(x0 + (x1 - x0) * i / n), cz = Math.floor(z0 + (z1 - z0) * i / n); if (!Wd.inb(cx, cz)) continue; const ci = I(cx, cz); if (Wd.solid[ci] || Wd.hgt[ci]) return false; const th = occ[ci]; if (th && th.wall) return false; }
    return true;
  };
  // How far each cell is from the nearest of some places, walking. Things on the ground count as walls when asked.
  const Q = new Int32Array(SW * SW), N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]], N8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  A.flow = function (srcs, dist, withThings) {
    dist.fill(-1); let qh = 0, qt = 0; const ok = withThings ? open : free;
    for (const s of srcs) { const cx = Math.floor(s[0]), cz = Math.floor(s[1]); if (!free(cx, cz)) continue; const i = I(cx, cz); if (dist[i] < 0) { dist[i] = 0; Q[qt++] = i; } }
    while (qh < qt) { const i = Q[qh++], cx = i % SW, cz = (i / SW) | 0, d = dist[i] + 1; for (const n of N4) { const nx = cx + n[0], nz = cz + n[1]; if (!ok(nx, nz)) continue; const j = I(nx, nz); if (dist[j] < 0) { dist[j] = d; Q[qt++] = j; } } }
    return dist;
  };
  A.newDist = () => new Int16Array(SW * SW);
  const fd = { x: 0, z: 0 };
  // The way downhill on such a map from where one stands, as a unit vector in A.fd. False when there is none.
  A.flowDir = function (dist, x, z, withThings) {
    const cx = Math.floor(x), cz = Math.floor(z), ok = withThings ? open : free; if (!Wd.inb(cx, cz)) return false;
    let best = dist[I(cx, cz)], bx = 0, bz = 0; if (best < 0) best = 30000;
    for (const n of N8) { const a = n[0], b = n[1], nx = cx + a, nz = cz + b; if (!ok(nx, nz)) continue; const d = dist[I(nx, nz)]; if (d < 0) continue; if (a && b && (!ok(cx + a, cz) || !ok(cx, cz + b))) continue; const dd = d + (a && b ? .4 : 0); if (dd < best) { best = dd; bx = a; bz = b; } }
    if (!bx && !bz) return false;
    const tx = cx + bx + .5 - x, tz = cz + bz + .5 - z, l = hyp(tx, tz) || 1; fd.x = tx / l; fd.z = tz / l; return true;
  };
  A.fd = fd;
  // The nearest one of the other side. o: { los, things, f(t) }
  A.nearest = function (e, range, o) {
    o = o || {}; let best = null, bd = range * range;
    const scan = L => { for (const t of L) { if (!t.alive || t.team === e.team || t.team < 0 || t.nohit || t === e) continue; const d = (t.x - e.x) * (t.x - e.x) + (t.z - e.z) * (t.z - e.z); if (d < bd && (!o.f || o.f(t)) && (!o.los || A.los(e.x, e.z, t.x, t.z))) { bd = d; best = t; } } };
    scan(mobs); scan(heroes); if (o.things) scan(things); return best;
  };
  A.near = (L, x, z, r, f) => { for (const t of L) if (t.alive && (t.x - x) * (t.x - x) + (t.z - z) * (t.z - z) < r * r && (!f || f(t))) return t; return null; };
  A.canPlace = (cx, cz) => open(cx, cz) && !A.near(heroes, cx + .5, cz + .5, .78) && !A.near(mobs, cx + .5, cz + .5, .7);
  // The cell in front of a hero, where they build.
  A.front = h => ({ cx: Math.floor(h.x + Math.sin(h.fa) * 1.05), cz: Math.floor(h.z + Math.cos(h.fa) * 1.05) });

  /* ---------- models, bars and shared materials ---------- */
  const box = new T.BoxGeometry(1, 1, 1), plane = new T.PlaneGeometry(1, 1), planeL = new T.PlaneGeometry(1, 1); planeL.translate(.5, 0, 0);
  const MATS = {}, mat = A.mat = (col, em) => MATS[col + '|' + (em || 0)] || (MATS[col + '|' + (em || 0)] = new T.MeshLambertMaterial({ color: col, emissive: em || 0 }));
  const barBg = new T.MeshBasicMaterial({ color: 0x15151c, depthTest: false, transparent: true, opacity: .8 }), BARM = {};
  const barMat = c => BARM[c] || (BARM[c] = new T.MeshBasicMaterial({ color: c, depthTest: false, transparent: true }));
  A.TEAM = ['#4f8dff', '#ff5fa2', '#ff5a4a'];
  function mkBar(w, col) { const g = new T.Group(), bg = new T.Mesh(plane, barBg), fg = new T.Mesh(planeL, barMat(col)); bg.scale.set(w + .06, .14, 1); fg.scale.set(w, .09, 1); fg.position.set(-w / 2, 0, .001); bg.renderOrder = 10; fg.renderOrder = 11; g.add(bg, fg); g.fg = fg; g.w = w; g.visible = false; group.add(g); return g; }
  function setBar(e, show) { const b = e.bar; if (!b) return; b.visible = !!show; if (!show) return; b.position.set(e.x, (e.y || 0) + e.H + .3, e.z); b.quaternion.copy(G.camera.quaternion); b.fg.scale.x = Math.max(.001, b.w * clamp(e.hp / e.max, 0, 1)); }
  A.group = () => group;
  // A ring on the ground in the side's colour: from above, that is how one tells who is who.
  const ringGeo = new T.RingGeometry(.3, .43, 24), RM = {}, ringMat = c => RM[c] || (RM[c] = new T.MeshBasicMaterial({ color: c, transparent: true, opacity: .9, side: T.DoubleSide, depthWrite: false }));
  function mkRing(col, r) { const m = new T.Mesh(ringGeo, ringMat(col)); m.rotation.x = -Math.PI / 2; m.scale.setScalar(r / .36); m.renderOrder = 2; group.add(m); return m; }
  A.box = (w, h, d, col, em) => { const m = new T.Mesh(box, mat(col, em)); m.scale.set(w, h, d); return m; };
  // A copy of a model that keeps its moving parts by name (like the main game's enemies).
  A.clone = function (p, sc) {
    const g = p.clone(true), c = g.children; g.kind = p.kind; g.H = p.H * (sc || 1);
    if (g.kind === 'walk') { g.body = c[0]; g.legL = c[1]; g.legR = c[2]; g.armL = c[3]; g.armR = c[4]; }
    else if (g.kind === 'quad') { g.body = c[0]; g.legs = c.slice(1, 5); }
    else if (g.kind === 'bat') { g.body = c[0]; g.wingL = c[1]; g.wingR = c[2]; }
    else if (g.kind === 'ram') { g.body = c[0]; g.wheels = c.slice(1); }
    else g.body = c[0];
    return g;
  };
  // Legs, wings and hops, by how fast it is going.
  function pose(e, dt, sp) {
    const g = e.g, k = g.kind; e.t += dt; e.mv += ((sp > .15 ? 1 : 0) - e.mv) * Math.min(1, dt * 10); e.ph += dt * (3 + sp * 2.4) * (k === 'walk' || k === 'quad' || k === 'ram' ? e.mv : 1);
    let y = 0;
    if (k === 'walk') { const a = Math.sin(e.ph) * .75 * e.mv; g.legL.rotation.x = a; g.legR.rotation.x = -a; g.armL.rotation.x = -a * .7; g.armR.rotation.x = e.aimT > 0 ? -1.4 : a * .7; y = Math.abs(Math.sin(e.ph)) * .035 * e.mv; }
    else if (k === 'quad') { const a = Math.sin(e.ph * 1.2) * .7 * e.mv; g.legs[0].rotation.x = a; g.legs[1].rotation.x = a; g.legs[2].rotation.x = -a; g.legs[3].rotation.x = -a; g.body.position.y = Math.abs(Math.sin(e.ph * 1.2)) * .03 * e.mv; }
    else if (k === 'slime') { const b = Math.sin(e.t * 7); g.body.scale.set(1 - b * .08, 1 + b * .14, 1 - b * .08); y = Math.max(0, b) * .12; }
    else if (k === 'bat') { const a = Math.sin(e.t * 20) * .75; g.wingL.rotation.z = a; g.wingR.rotation.z = -a; y = 1.25 + Math.sin(e.t * 3) * .14; }
    else if (k === 'ram') { y = Math.abs(Math.sin(e.ph * .8)) * .015; if (g.wheels) for (const w of g.wheels) w.rotation.x -= sp * dt * 3 * e.mv; }
    else if (k === 'float' || k === 'ghost') { y = .3 + Math.sin(e.t * 2.4) * .12; }
    e.y = y + (e.jump || 0);
    if (e.ta !== undefined) e.ang += wrap(e.ta - e.ang) * Math.min(1, dt * (e.turn || 12));
    if (e.hit > 0) e.hit -= dt;
    g.rotation.y = e.ang; g.scale.setScalar((1 + Math.max(0, e.hit) * 1.4) * e.sc); g.position.set(e.x, e.y, e.z);
  }
  A.pose = pose;

  /* ---------- heroes ---------- */
  A.addHero = function (key, team, x, z, o) {
    const d = HERO[key] || {}, g = o && o.g || d.make(G.looks[key] || 0);   // a hero that is neither of the two brings its own model, name, colour and id
    const h = Object.assign({ kind: 'hero', id: key === 'lucho' ? 1 : 2, key, name: d.name, col: d.col, team, g, H: g.H || 1.2, x, z, y: 0, ang: team ? -1.57 : 1.57, fa: team ? -1.57 : 1.57, t: 0, ph: 0, mv: 0, r: .3, sc: 1, hp: 100, max: 100, alive: true, speed: 4.3, cd: 0, ax: team ? -1 : 1, az: 0, fire: false, buf: 0, owe: 0, sn: 0, hit: 0, inv: 0, stun: 0, aimT: 0, tp: 0, go: 0, rx: x, rz: z, local: false, bot: false, remote: false, turn: 16 }, o);
    h.ta = h.ang; g.position.set(x, 0, z); g.traverse(m => { if (m.isMesh) m.castShadow = true; }); group.add(g); h.bar = mkBar(.9, h.col); h.ring = mkRing(h.col, .46); heroes.push(h); byId.set(h.id, h); return h;
  };
  A.hero = key => heroes.find(h => h.key === key);
  A.get = id => byId.get(id);
  // Put a hero somewhere at once (a comeback, a dash): the other phone must jump too.
  A.place = function (h, x, z) { h.x = h.rx = x; h.z = h.rz = z; h.tp = (h.tp + 1) % 1000; };
  function ctrlHero(h, dt) {
    if (!h.alive || h.stun > 0 || h.lock > 0 || gm.fixed) { h.go = 0; h.fire = false; return; }   // fixed: a game whose heroes do not walk
    const sp = h.speed * (gm.speed ? gm.speed(h) : 1), l = hyp(inp.mx, inp.mz);
    if (l > .01) { const k = Math.min(1, l) / l; A.move(h, inp.mx * k * sp * dt, inp.mz * k * sp * dt); h.fa = Math.atan2(inp.mx, inp.mz); h.go = sp * Math.min(1, l); } else h.go = 0;
    h.fire = inp.fire; h.tch = mouse.seen ? 0 : 1; if (inp.aim) { h.ax = inp.ax; h.az = inp.az; } if (inp.shot && gm.tapFire) h.buf = .5;
  }
  // A hero's weapon: aim (alone if the weapon allows it, or with a little help) and shoot. fx: only for show.
  function heroFire(h, dt, fx) {
    if (h.cd > 0) h.cd -= dt; if (h.aimT > 0) h.aimT -= dt; if (h.buf > 0) h.buf -= dt; if (h.owe > 0 && A.t - h.oweT > .7) h.owe = 0;
    if (!h.alive || h.stun > 0 || h.lock > 0 || A.wait > 0) return;
    const w = gm.weapon && gm.weapon(h); if (!w) return;
    let fire = h.fire || h.buf > 0 || h.owe > 0, a = Math.atan2(h.ax, h.az);
    if (fire && w.assist) { const t = A.nearest(h, w.rng, { los: 1, things: w.things }); if (t && Math.abs(wrap(Math.atan2(t.x - h.x, t.z - h.z) - a)) < w.assist) a = Math.atan2(t.x - h.x, t.z - h.z); }
    if (fire && w.aim) a = w.aim(h, a);
    // Automatic fire also for the partner's hero on the phone that runs the game (their own phone only draws those shots).
    if (!fire && w.auto) { const t = A.nearest(h, w.rng, { los: 1, things: w.things }); if (t) { fire = true; a = Math.atan2(t.x - h.x, t.z - h.z); } }
    h.shooting = fire;
    if (!fire) return;
    h.aimT = .35; h.ta = a;
    if (h.cd > 0 || (gm.canFire && !gm.canFire(h))) return;
    h.cd = w.rate; h.buf = 0; if (h.owe > 0) h.owe--; if (fx) h.sn = (h.sn + 1) % 100; const n = w.n || 1;
    for (let i = 0; i < n; i++) A.shoot(Object.assign({ k: w.k, x: h.x + Math.sin(a) * .38, z: h.z + Math.cos(a) * .38, a: a + (i - (n - 1) / 2) * (w.spread || 0) + (w.jit ? rnd(-w.jit, w.jit) : 0), sp: w.sp, team: h.team, dmg: w.dmg, rng: w.rng + .6, own: h.id, hero: 1, pierce: w.pierce || 0, col: w.col, slow: w.slow || 0, kb: w.kb || 0, fx: fx ? 1 : 0 }, w.r ? { r: w.r } : null));
    if (w.sfx && (h.local || !A.net)) G.sfx(w.sfx);
    if (gm.onFire) gm.onFire(h, w, fx);
  }

  /* ---------- everything else that walks ---------- */
  // o: type, x, z, g (model), team, hp, r, speed and whatever the game wants to keep on it
  A.addMob = function (o) {
    const m = Object.assign({ kind: 'mob', y: 0, ang: 0, t: Math.random() * 3, ph: Math.random() * 6, mv: 0, r: .32, sc: 1, alive: true, hit: 0, inv: 0, slow: 0, stun: 0, go: 0, turn: 9 }, o);
    if (m.id == null) m.id = A.nid++;
    m.max = m.max || m.hp; m.H = m.H || (m.g.H || 1) * m.sc; m.ta = m.ang; m.rx = m.x; m.rz = m.z; m.g.position.set(m.x, 0, m.z); group.add(m.g); m.bar = mkBar(m.barW || .7, m.barCol || A.TEAM[m.team] || '#ff5a4a'); if (m.mark) m.ring = mkRing(m.ringCol || A.TEAM[m.team], m.r + .08); mobs.push(m); byId.set(m.id, m); return m;
  };
  // Keep a crowd from standing on top of each other (and off the toes of the heroes of the other side).
  A.spread = function (dt) {
    for (let i = 0; i < mobs.length; i++) {
      const a = mobs[i]; if (!a.alive) continue;
      for (let j = i + 1; j < mobs.length; j++) { const b = mobs[j]; if (!b.alive || a.fly !== b.fly) continue; const dx = b.x - a.x, dz = b.z - a.z, rr = a.r + b.r, d2 = dx * dx + dz * dz; if (d2 >= rr * rr || d2 < 1e-6) continue; const d = Math.sqrt(d2), p = (rr - d) * .5 * Math.min(1, dt * 12), ux = dx / d, uz = dz / d, wa = b.r / rr, wb = a.r / rr; A.move(a, -ux * p * wa * 2, -uz * p * wa * 2); A.move(b, ux * p * wb * 2, uz * p * wb * 2); }
      for (const h of heroes) { if (!h.alive || a.fly || a.team === h.team) continue; const dx = a.x - h.x, dz = a.z - h.z, rr = a.r + h.r, d2 = dx * dx + dz * dz; if (d2 >= rr * rr || d2 < 1e-6) continue; const d = Math.sqrt(d2), p = (rr - d) * Math.min(1, dt * 14); A.move(a, dx / d * p, dz / d * p); }
    }
  };

  /* ---------- things on the ground: walls, barrels, towers, castles ---------- */
  // o: type, cx, cz, team (-1 = nobody's: anything hits it), hp, g, block (takes the cell), wall (hides what is behind), own (its model is its own)
  A.addThing = function (o) {
    const th = Object.assign({ kind: 'thing', x: o.cx + .5, z: o.cz + .5, y: 0, r: .5, alive: true, t: 0, hit: 0, inv: 0, sc: 1, lv: 1, H: 1 }, o);
    if (th.id == null) th.id = A.nid++; if (th.lv == null) th.lv = 1;
    th.max = th.max || th.hp || 1; if (th.g) { th.g.position.set(th.x, 0, th.z); th.g.traverse(m => { if (m.isMesh) m.castShadow = true; }); group.add(th.g); }
    if (th.block) { for (const c of th.cells || [[th.cx, th.cz]]) if (Wd.inb(c[0], c[1])) occ[I(c[0], c[1])] = th; }
    if (th.hp) th.bar = mkBar(th.barW || .8, th.team < 0 ? '#ffc83d' : A.TEAM[th.team]); things.push(th); byId.set(th.id, th); A.dirty = true; return th;
  };
  function dropThing(th) { if (th.block) for (const c of th.cells || [[th.cx, th.cz]]) if (Wd.inb(c[0], c[1]) && occ[I(c[0], c[1])] === th) occ[I(c[0], c[1])] = null; if (th.g) { group.remove(th.g); if (th.own) G.disposeObj(th.g); } if (th.bar) group.remove(th.bar); byId.delete(th.id); A.dirty = true; }
  A.setModel = function (th, g) { if (th.g) { group.remove(th.g); if (th.own) G.disposeObj(th.g); } th.g = g; g.position.set(th.x, 0, th.z); g.traverse(m => { if (m.isMesh) m.castShadow = true; }); group.add(g); };

  /* ---------- shots ---------- */
  const SHOT = { coin: { s: [.22, .22, .08], col: 0xffc83d, em: 0x7a5200, spin: 14 }, star: { s: [.19, .19, .19], col: 0xe2b6ff, em: 0x7a3fb0, spin: 9 }, arrow: { s: [.06, .06, .5], col: 0xf2e6c9 }, ball: { s: [.21, .21, .21], col: 0xffffff }, pball: { s: [.2, .2, .46], col: 0xffffff }, bolt: { s: [.18, .18, .18], col: 0xb04aff, em: 0x5a1a9a, spin: 6 }, rock: { s: [.36, .32, .36], col: 0x9da1ad, spin: 5 }, cball: { s: [.26, .26, .26], col: 0x24262e }, ice: { s: [.18, .18, .18], col: 0xbfeeff, em: 0x2a6f8f, spin: 7 }, bomb: { s: [.34, .34, .34], col: 0xffffff, spin: 6 } };
  // o: k, x, z, a (angle), sp, team, dmg, rng, own (who shot), and maybe y, r, pierce, col, slow, kb, lob [x, z] (thrown in an arc), hero, fx (only for show)
  A.shoot = function (o) {
    const d = SHOT[o.k] || SHOT.ball, s = Object.assign({ y: .7, r: .18, pierce: 0, t: 0 }, o);
    s.vx = Math.sin(o.a) * o.sp; s.vz = Math.cos(o.a) * o.sp; s.life = o.rng / o.sp; s.x0 = s.x; s.z0 = s.z; s.y0 = s.y;
    if (s.lob) { s.T = Math.max(.25, hyp(s.lob[0] - s.x, s.lob[1] - s.z) / o.sp); s.h = o.h || 1.6; }
    const m = new T.Mesh(box, mat(o.col || d.col, o.col ? 0 : d.em)); m.scale.set(d.s[0], d.s[1], d.s[2]); m.position.set(s.x, s.y, s.z); m.rotation.y = o.a; group.add(m); s.m = m; s.spin = d.spin || 0; shots.push(s);
    if (A.net === 'host' && !o.fx) { const e = Object.assign({}, o); evq.push(['sh', e]); }
    return s;
  };
  function hitTest(s) {
    for (let n = 0; n < 3; n++) { const L = n === 0 ? mobs : n === 1 ? heroes : things; for (const e of L) { if (!e.alive || e.team === s.team || e.nohit || (s.seen && s.seen.includes(e.id))) continue; const dx = e.x - s.x, dz = e.z - s.z, rr = e.r + s.r; if (dx * dx + dz * dz < rr * rr) return e; } }
    return null;
  }
  function stepShots(dt) {
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i]; let dead = false; s.t += dt;
      if (s.lob) { const k = Math.min(1, s.t / s.T); s.x = s.x0 + (s.lob[0] - s.x0) * k; s.z = s.z0 + (s.lob[1] - s.z0) * k; s.y = s.y0 * (1 - k) + Math.sin(k * Math.PI) * s.h; if (k >= 1) { dead = true; if (gm.onLand) gm.onLand(s); } }
      else {
        const n = Math.max(1, Math.ceil(s.sp * dt / .28));
        for (let j = 0; j < n && !dead; j++) {
          s.x += s.vx * dt / n; s.z += s.vz * dt / n;
          const cx = Math.floor(s.x), cz = Math.floor(s.z);
          if (Wd.inb(cx, cz)) { const ci = I(cx, cz); if (Wd.solid[ci] || Wd.hgt[ci]) { dead = true; if (gm.onShotEnd) gm.onShotEnd(s, 1); break; } }
          const e = hitTest(s);
          if (e) {
            if (!s.fx && (!gm.onHit || gm.onHit(s, e) !== false)) A.hurt(e, s.dmg, s);
            if (gm.onShotEnd) gm.onShotEnd(s, 2, e);
            if (s.pierce > 0 && e.kind !== 'thing') { s.pierce--; (s.seen || (s.seen = [])).push(e.id); } else dead = true;
          }
        }
        if (!dead && s.t >= s.life) { dead = true; if (gm.onShotEnd) gm.onShotEnd(s, 0); }
      }
      if (dead) { group.remove(s.m); shots.splice(i, 1); } else { s.m.position.set(s.x, s.y, s.z); if (s.spin) s.m.rotation.y += s.spin * dt; }
    }
  }
  // Take life from anything. The game decides what a death means.
  A.hurt = function (e, dmg, src) {
    if (!e.alive || e.inv > 0 || !(dmg > 0)) return false;
    if (gm.guard && gm.guard(e, dmg, src) === false) return false;
    e.hp -= dmg; e.hit = .12; e.hurtT = A.t;
    if (e.hp <= 0) { e.hp = 0; e.alive = false; gm.onDeath(e, src); }
    return true;
  };
  // Hurt everything of the other sides around a point. f(e, d) may change the damage.
  A.blast = function (x, z, r, dmg, team, src, f) {
    for (let n = 0; n < 3; n++) { const L = n === 0 ? mobs : n === 1 ? heroes : things; for (const e of L.slice()) { if (!e.alive || e.team === team || e.nohit) continue; const d = hyp(e.x - x, e.z - z); if (d > r + e.r) continue; const v = f ? f(e, d) : dmg; if (v) A.hurt(e, v, src); } }
  };

  /* ---------- things that happen on both phones ---------- */
  let evq = [];
  const EV = A.EV = {
    b: (x, y, z, col, n, sp, size, grav) => G.burst(x, y, z, col, n, sp, size, grav),
    r: (x, z, r, col, life, y) => G.fxKit.ring(x, z, r, col, life, y),
    f: (x, y, z, r, col, life) => G.fxKit.flash(x, y, z, r, col, life),
    s: n => G.sfx(n),
    fl: (text, x, y, z, cls) => G.ui.float(text, x, y, z, cls || ''),
    to: (text, cls) => A.toast(text, cls),
    bn: (a, b) => A.banner(a, b),
    k: amt => { G.cam.shake = Math.max(G.cam.shake, amt); },
    sh: o => { if (o.hero && A.my && o.own === A.my.id) return; o.fx = 1; A.shoot(o); },
    end: d => showEnd(d)
  };
  // Do it here, and on the other phone too if this one runs the game.
  A.ev = function (k) { const a = Array.prototype.slice.call(arguments, 1), f = EV[k] || (gm && gm.ev && gm.ev[k]); if (f) f.apply(null, a); if (A.net === 'host') evq.push([k].concat(a)); };
  function runEv(e) { const f = EV[e[0]] || (gm && gm.ev && gm.ev[e[0]]); if (f) try { f.apply(null, e.slice(1)); } catch (er) { } }

  /* ---------- the link between the two phones (the one who started runs the game) ---------- */
  const sendArc = m => { m.t = 'arc'; if (Net.connected) Net.send(m); };
  let snapAcc = 0, inAcc = 0, tick = 0, lastRx = 0, askT = 0, lostAt = 0;
  const F = 20;                                     // positions travel as whole numbers, 20 to a cell
  function netHost(dt) {
    if (!Net.connected) { evq.length = Math.min(evq.length, 200); return; }
    if ((snapAcc += dt) < (evq.length ? .05 : .1)) return; snapAcc = 0; tick++;
    const m = { a: 's', k: tick, w: Math.ceil(A.wait * 10), p: A.paused ? 1 : 0, h: heroes.map(h => [Math.round(h.x * F), Math.round(h.z * F), Math.round(h.ang * 100), Math.ceil(h.hp), (h.alive ? 1 : 0) | (h.shooting ? 2 : 0) | (h.inv > 0 ? 4 : 0), h.tp, Math.round(h.go * 10)].concat(gm.packHero ? gm.packHero(h) : [])), m: mobs.map(e => [e.id, e.type, Math.round(e.x * F), Math.round(e.z * F), Math.ceil(e.hp / e.max * 100), (e.stun > 0 ? 1 : 0) | (e.slow > 0 ? 2 : 0) | (e.team << 2)]), g: gm.pack ? gm.pack() : 0, e: evq };
    evq = [];
    if (A.dirty || tick % 15 === 0) { A.dirty = false; m.th = things.map(e => [e.id, e.type, e.cx, e.cz, e.team, Math.ceil(e.hp / e.max * 100) || 0, e.lv]); }
    sendArc(m);
  }
  function applySnap(d) {
    lastRx = performance.now(); A.wait = d.w / 10; if (!!d.p !== A.paused) showPause(!!d.p);
    d.h.forEach((a, i) => {
      const h = heroes[i]; if (!h) return; const mine = h === A.my, was = h.alive;
      h.hp = a[3]; h.alive = !!(a[4] & 1); h.inv = a[4] & 4 ? .2 : 0;
      if (h.tp !== a[5]) { h.tp = a[5]; h.x = h.rx = a[0] / F; h.z = h.rz = a[1] / F; }
      if (!mine) { h.rx = a[0] / F; h.rz = a[1] / F; h.ta = a[2] / 100; h.shooting = !!(a[4] & 2); h.go = a[6] / 10; if (h.shooting) h.aimT = .3; }
      if (gm.unpackHero) gm.unpackHero(h, a, 7, was);
    });
    const seen = new Set();
    for (const a of d.m) { let m = byId.get(a[0]); if (!m || m.kind !== 'mob') { m = gm.mkMob(a[1], a[2] / F, a[3] / F, a[5] >> 2, a[0]); if (!m) continue; m.max = 100; } m.rx = a[2] / F; m.rz = a[3] / F; m.hp = a[4]; m.stun = a[5] & 1 ? .3 : 0; m.slow = a[5] & 2 ? .3 : 0; seen.add(a[0]); }
    for (const m of mobs) if (!seen.has(m.id)) m.alive = false;
    if (d.th) {
      const ts = new Set();
      for (const a of d.th) { let th = byId.get(a[0]); if (!th || th.kind !== 'thing') { th = gm.mkThing(a[1], a[2], a[3], a[4], a[6], a[0]); if (!th) continue; th.max = 100; } else if (th.lv !== a[6] && gm.relevel) gm.relevel(th, a[6]); th.hp = a[5]; th.lv = a[6]; ts.add(a[0]); }
      for (const th of things) if (!ts.has(th.id)) th.alive = false;
    }
    if (gm.unpack && d.g) gm.unpack(d.g);
    for (const e of d.e) runEv(e);
  }
  Net.on('arc', d => {
    if (d.a === 'start') {
      if (A.on && A.net === 'host' && !A.over && !d.re && Net.role === 'host') return;              // both pressed at once: the room's owner wins
      if (G.S.mode !== 'menu' && G.S.mode !== 'arcade') { sendArc({ a: 'busy' }); return; }
      if (d.av !== A.AV) { if (A.on) A.stop(); else kit.go(Net.role ? 'setup' : 'more', true); A.note('Tu pareja tiene otra versión del juego. Recarguen la página los dos.'); sendArc({ a: 'busy', v: 1 }); return; }
      A.start(d.g, Object.assign({}, d.o, { net: 'guest', me: kit.other(d.hh) }));
    }
    else if (!A.on) { const now = performance.now(); if (d.a === 's' && now - askT > 2500 && (G.S.mode === 'menu')) { askT = now; sendArc({ a: 'ask' }); } else if (d.a === 'i' && now - askT > 1000) { askT = now; sendArc({ a: 'quit' }); } }   // the other phone is still in a game this one left
    else if (d.a === 's') { if (A.net === 'guest') applySnap(d); }
    else if (d.a === 'i') { if (A.net !== 'host') return; const h = heroes.find(x => x.remote); if (!h) return; h.heard = performance.now(); if (d.p[7] !== h.tp) return; h.rx = d.p[0] / F; h.rz = d.p[1] / F; h.fa = d.p[2] / 100; h.ax = d.p[3] / 100; h.az = d.p[4] / 100; h.fire = !!d.p[5] && !gm.tapFire; h.go = d.p[6] / 10; h.tch = d.p[8] ? 1 : 0; if (gm.tapFire && d.p[9] !== undefined) { const n = (d.p[9] - h.sn + 100) % 100; h.sn = d.p[9]; if (n && n < 50) { h.owe = Math.min(2, h.owe + n); h.oweT = A.t; } } }
    else if (d.a === 'c') { if (A.net === 'host' && !A.over) { const h = heroes.find(x => x.remote); if (h && gm.cmd) gm.cmd(h, d.c, d.d || {}); } }
    else if (d.a === 'p') showPause(!!d.on);
    else if (d.a === 'ask') { if (A.net === 'host' && !A.over) sendArc({ a: 'start', g: A.key, o: A.shared, hh: A.my.key, av: A.AV, re: 1 }); }
    else if (d.a === 'busy') { if (A.net === 'host') { const n = kit.pName(); A.stop(); A.note(d.v ? 'Tu pareja tiene otra versión del juego. Recarguen la página los dos.' : n + ' está en otra partida. Avísale y vuelve a intentar.'); } }
    else if (d.a === 'quit') { if (A.net) { const n = kit.pName(); A.stop(); A.note(n + ' salió del juego'); } }
  });
  Net.on('lost', () => { if (A.on && A.net) { lostAt = performance.now(); A.toast('Se cortó la conexión. Reconectando…', 'bad'); } });
  Net.on('left', () => { if (A.on && A.net) { A.stop(); A.note('Se cerró la sala'); } });
  // A note on the menu, for when the game is already put away: on the Otros juegos screen, or in the online room.
  A.note = t => { const n = $('#moreNote'); if (n && !$('#scrMore').classList.contains('hidden')) { n.textContent = t; n.classList.remove('hidden'); } else if (kit.note) kit.note(t); };
  A.AV = 9;
  // What a player asks for: the phone that runs the game does it.
  A.cmd = function (c, d) { if (A.net === 'guest') sendArc({ a: 'c', c, d: d || {} }); else if (gm.cmd && A.my) gm.cmd(A.my, c, d || {}); };
  A.host = () => A.net !== 'guest';

  /* ---------- starting, pausing and leaving ---------- */
  // o: { mode, diff, net: 'host' | 'guest' | null, me: hero key }
  A.start = function (key, o) {
    const game = A.games[key]; if (!game) return;
    if (A.on) clear();
    kit.audioInit(); if (kit.SET.fs && kit.touchy) kit.goFull(); kit.keepAwake(true);
    o = Object.assign({ mode: game.modes[0].k, diff: 'normal' }, o);
    const fm = game.maps ? game.maps.find(m => m.k === o.map) || game.maps[0] : null, mk = fm ? fm.map : game.map; if (fm) o.map = fm.k;
    for (const p of game.opts || []) if (!p.list.some(x => x.k === o[p.k])) o[p.k] = p.def;
    if ((game.prep && game.prep(o)) || G.map.key !== mk) G.loadMap(mk);   // prep: true when the field must be laid again (other colours)
    G.toArcade();
    if (kit.note) kit.note('');
    gm = A.game = game; A.key = key; A.o = o; A.net = o.net || null; A.shared = { mode: o.mode, diff: o.diff, map: o.map }; for (const p of game.opts || []) A.shared[p.k] = o[p.k];
    A.on = true; A.t = 0; A.nid = 10; A.paused = false; A.over = false; A.wait = 3.2; A.dirty = true; A.my = null; A.hold = false;
    evq = []; snapAcc = 0; tick = 0; lastRx = performance.now(); lostAt = 0; lastInfo = lastSide = ''; A.tip('');
    group = new T.Group(); G.scene.add(group);
    for (const id of ['#menu', '#end', '#pause', '#hud', '#coopHelp']) $(id).classList.add('hidden');
    el.classList.remove('hidden', 'over'); ovEl.classList.add('hidden'); $('#arcToasts').innerHTML = ''; banEl.className = ''; waitEl.textContent = ''; sideEl.innerHTML = ''; infoEl.innerHTML = '';
    st.L = st.R = null; mouse.down = false; for (const k in keys) keys[k] = false; el.classList.toggle('mouse', !kit.touchy); mouse.seen = !kit.touchy; homeSticks();
    el.classList.toggle('nosticks', !!game.pad);
    gm.init(o); insN = 0;
    A.my = A.my || heroes[0]; A.my.local = true; for (const h of heroes) if (h !== A.my && A.net && !h.bot) h.remote = true;
    const c = G.cam; c.yaw = 0; c.pitch = PITCH; c.ty = 0; c.tx = A.my.x; c.tz = A.my.z; c.shake = 0; camera(1);
    if (kit.touchy && innerHeight > innerWidth && !game.port) setTimeout(() => { if (A.on) A.toast('Tip: gira el celular, se juega mejor acostado', ''); }, 1200);
  };
  // Start a game from the menu. With the partner, tell their phone to come along.
  A.launch = function (key, mode, diff, map, keep) {
    const game = A.games[key], m = game.modes.find(x => x.k === mode) || game.modes[0], o = { mode: m.k, diff: diff || A.rec('opt').diff || 'normal', me: kit.hero() };
    for (const p of game.opts || []) o[p.k] = (keep && keep[p.k]) || A.rec('opt')[p.k + '_' + key] || p.def;   // the game's own choices (the size of the teams)
    if (game.maps) { map = map || A.rec('opt')['map_' + key] || game.maps[0].k; if (map === 'rnd') { const L = game.maps.filter(x => x.k !== A.lastMap); o.rnd = 1; map = L[(Math.random() * L.length) | 0].k; } o.map = A.lastMap = map; }
    if (m.net) { if (!Net.connected) return; o.net = 'host'; if (Net.role === 'host') A.setRoom(key, m.k); const sh = { mode: o.mode, diff: o.diff, map: o.map }; for (const p of game.opts || []) sh[p.k] = o[p.k]; sendArc({ a: 'start', g: key, o: sh, hh: o.me, av: A.AV }); }
    A.start(key, o);
  };
  function clear() {
    for (const h of heroes) G.disposeObj(h.g);
    for (const th of things) if (th.own && th.g) G.disposeObj(th.g);
    if (gm && gm.clear) gm.clear();
    if (group) { G.scene.remove(group); group = null; }
    heroes.length = mobs.length = shots.length = things.length = 0; byId.clear(); occ.fill(null); A.my = null; A.on = false; evq = [];
    el.classList.add('hidden'); ovEl.classList.add('hidden'); G.cam.shake = 0; kit.keepAwake(false);
  }
  // Put the game away without a word (the main game is about to take the screen).
  A.drop = function () { if (!A.on) return; clear(); A.net = null; if (G.map.arena) G.loadMap(kit.mapKey()); };
  // Leave for the menu: a game for two goes back to the online room (if the two are still in it), the rest to Otros juegos.
  A.stop = function (tell) {
    if (!A.on) return; const two = !!A.net; if (tell && A.net) sendArc({ a: 'quit' });
    clear(); A.net = null;
    G.loadMap(kit.mapKey()); G.toMenu();
    const c = G.cam; c.yaw = -0.32; c.zoom = 1; c.pitch = .84; c.ty = 0; c.tx = G.W / 2; G.fitCamera(); c.tz = c.homeZ;
    $('#menu').classList.remove('hidden');
    if (two && Net.role && kit.backToRoom) kit.backToRoom(); else kit.go('more', true);
  };
  function showPause(on) {
    if (A.over) return; A.paused = on;
    if (!on) { ovEl.classList.add('hidden'); return; }
    sheetEl.innerHTML = `<h2>Pausa<small>${gm.name}</small></h2><div class="stack"><button class="btn" data-o="go">Continuar</button><button class="btn alt" data-o="quit">Salir</button></div>${gm.how ? '<ul>' + gm.how().map(x => '<li>' + x + '</li>').join('') + '</ul>' : ''}`;
    ovEl.classList.remove('hidden');
  }
  A.pause = function (on) { if (A.over || !A.on) return; if (A.net) sendArc({ a: 'p', on: on ? 1 : 0 }); showPause(on); };
  $('#arcMenu').addEventListener('click', () => A.pause(true));
  let shAt = 0;                                                             // a sheet that opens under a thumb that was playing: its first taps are not an answer
  ovEl.addEventListener('click', e => {
    if (performance.now() - shAt < 450) return;
    const b = e.target.closest('[data-o]'); if (!b) return; const o = b.dataset.o; G.sfx('click');
    if (o === 'go') A.pause(false);
    else if (o === 'quit') A.stop(true);
    else if (o === 'again') { if (A.net && !Net.connected) { A.toast('Tu pareja no está conectada', 'bad'); return; } const k = A.key, sh = A.shared, net = A.net; if (net || A.o.rnd) A.launch(k, sh.mode, sh.diff, A.o.rnd ? 'rnd' : sh.map, sh); else A.start(k, Object.assign({}, A.o)); }
    else if (gm && gm.pick) gm.pick(o, b);
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && A.on && !A.net && !A.over) showPause(true); });
  // A sheet in the middle of the screen for whatever a game needs to ask (it stops nothing by itself).
  A.sheet = html => { if (html) { sheetEl.innerHTML = html; if (ovEl.classList.contains('hidden')) shAt = performance.now(); ovEl.classList.remove('hidden'); } else ovEl.classList.add('hidden'); };
  A.sheetOpen = () => !ovEl.classList.contains('hidden');

  // The game is over. d: { title, sub, rows: [[label, value]], rec: true when it is a new record }. Each phone may word it its own way.
  A.finish = function (d) { if (A.over) return; if (A.net === 'host') { netHost(1); evq.push(['end', d]); netHost(1); } showEnd(d); };
  function showEnd(d) {
    if (!A.on || A.over) return; A.over = true; A.paused = false; kit.keepAwake(false); el.classList.add('over');
    const v = gm.endView ? gm.endView(d) : d;
    sheetEl.innerHTML = `<h2>${v.title}${v.sub ? '<small>' + v.sub + '</small>' : ''}</h2>${v.rec ? '<p class="newrec">¡Nuevo récord!</p>' : ''}<dl>${(v.rows || []).map(r => `<dt>${r[0]}</dt><dd>${r[1]}</dd>`).join('')}</dl><div class="stack"><button class="btn" data-o="again">Jugar otra vez</button><button class="btn alt" data-o="quit">Salir</button></div>`;
    ovEl.classList.remove('hidden'); shAt = performance.now(); G.sfx(v.win === false ? 'lose' : 'win');
  }

  /* ---------- every frame ---------- */
  function camera(k) {
    if (gm && gm.cam) { gm.cam(G.cam, k); return; }   // a game with its own camera: it sets yaw, pitch, zoom, tx, ty and tz of G.cam
    const c = G.cam, h = A.my, asp = innerWidth / Math.max(1, innerHeight), d = clamp(((gm && gm.vw) || 15) / (.4617 * asp), (gm && gm.dmin) || 27, 60); c.zoom = d / c.base; c.yaw = 0; c.pitch = PITCH;
    if (!h) return;
    const vw = .4617 * d * asp, vh = .4617 * d / Math.sin(c.pitch), W = G.W, H = G.H, f = gm.focus ? gm.focus() : h;
    const L = gm.lead ? gm.lead(h) : null;
    let tx = f.x + (L ? L.x : h.alive ? Math.sin(h.ang) * .8 : 0), tz = f.z + (L ? L.z : h.alive ? Math.cos(h.ang) * .5 : 0) + .6;
    tx = vw >= W + 3 ? W / 2 : clamp(tx, vw / 2 - 1.5, W - vw / 2 + 1.5);
    if (gm.band !== undefined) { const px = innerHeight / vh, lo = vh / 2 - insT / px - gm.band, hi = H + gm.band - vh / 2 + insB / px; tz = lo >= hi ? (lo + hi) / 2 : clamp(tz, lo, hi); }   // the field stays between the panels above and the buttons below
    else tz = vh >= H + 4 ? H / 2 + .6 : clamp(tz, vh / 2 - 2, H - vh / 2 + 2.6 + Math.max(0, vh - 20) * .35);   // on a tall screen the south edge must clear the buttons
    c.tx += (tx - c.tx) * k; c.tz += (tz - c.tz) * k;
    if (W > 60 && G.sunAt) G.sunAt(c.tx, c.tz);   // in a big field the shadows follow the camera
  }
  let hudAcc = 0, cdShown = -1, insT = 56, insB = 70, insN = 0;
  // How much of the screen the panels above and the buttons below take, for the games that keep their field between them.
  function insets() { const r = infoEl.getBoundingClientRect(), a = actsEl.getBoundingClientRect(), sd = innerHeight > innerWidth && sideEl.childElementCount ? sideEl.getBoundingClientRect().bottom : 0; insT = Math.max(r.bottom, sd) + 4; insB = a.height ? innerHeight - a.top + 4 : 0; }
  const PITCH = .93;
  A.frame = function (dt) {
    if (!A.on) return; G.NET.out.length = 0;
    readInput();
    const guest = A.net === 'guest', now = performance.now();
    // a game for two waits for both
    let hold = '';
    if (A.net && !A.over) {
      if (!Net.connected) { hold = 'Reconectando con ' + kit.pName() + '…'; if (!lostAt) lostAt = now; if (now - lostAt > 25000) { A.stop(); A.note('Se perdió la conexión con ' + kit.pName()); return; } }
      else { lostAt = 0; if (guest && now - lastRx > 1800) { hold = 'Esperando a ' + kit.pName() + '…'; if (now - lastRx > 45000) { A.stop(true); A.note('La partida se quedó en el celular de ' + kit.pName()); return; } }
        if (!guest) { const r = heroes.find(x => x.remote); if (r) { if (!r.heard) r.heard = now; if (now - r.heard > 2500) { hold = 'Esperando a ' + kit.pName() + '…'; if (now - r.heard > 45000) { A.stop(true); A.note(kit.pName() + ' no volvió a la partida'); return; } } } } }
    }
    A.hold = !!hold; if (waitEl.textContent !== hold) waitEl.textContent = hold;
    const run = !A.paused && !A.over && !A.hold;
    if (run) {
      if (A.wait > 0) { if (!guest) A.wait -= dt; const n = Math.ceil(A.wait - .2); if (n !== cdShown) { cdShown = n; if (n > 0) { banEl.firstChild.textContent = n; banEl.lastChild.textContent = gm.name; banEl.className = 'count'; G.sfx('click'); } else { banEl.className = ''; A.banner(gm.go || '¡A jugar!', ''); G.sfx('wave'); } } }
      else if (cdShown !== -1 && banEl.className === 'count') { banEl.className = ''; cdShown = -1; }
      if (A.wait <= 0) {
        A.t += dt;
        for (const e of heroes) { if (e.inv > 0) e.inv -= dt; if (e.stun > 0) e.stun -= dt; if (e.lock > 0) e.lock -= dt; }
        if (guest) {
          const h = A.my; ctrlHero(h, dt); if (gm.own) gm.own(h, dt); heroFire(h, dt, true);
          for (const e of heroes) if (e !== h) { e.x += (e.rx - e.x) * Math.min(1, dt * 12); e.z += (e.rz - e.z) * Math.min(1, dt * 12); }
          for (const m of mobs) { const dx = m.rx - m.x, dz = m.rz - m.z; if (dx * dx + dz * dz > .0004) m.ta = Math.atan2(dx, dz); m.go = hyp(dx, dz) * 6; m.x += dx * Math.min(1, dt * 10); m.z += dz * Math.min(1, dt * 10); }
          if (gm.view) gm.view(dt);
          stepShots(dt);
        } else {
          for (const h of heroes) {
            if (h.local) { ctrlHero(h, dt); if (gm.own) gm.own(h, dt); }
            else if (h.remote) { if (h.alive) { h.x += (h.rx - h.x) * Math.min(1, dt * 14); h.z += (h.rz - h.z) * Math.min(1, dt * 14); } }
            else if (h.bot && gm.bot) gm.bot(h, dt);
            heroFire(h, dt, false);
          }
          for (const m of mobs) { if (m.inv > 0) m.inv -= dt; if (m.stun > 0) m.stun -= dt; if (m.slow > 0) m.slow -= dt; }
          gm.step(dt); if (gm.view) gm.view(dt);
          stepShots(dt);
        }
      }
    }
    // bodies and bars
    for (const h of heroes) { h.g.visible = h.alive || !!h.down; h.ring.visible = h.g.visible; h.ring.position.set(h.x, .07, h.z); if (h.g.visible && gm.hide && gm.hide(h)) h.g.visible = h.ring.visible = false; if (!h.g.visible) { setBar(h, false); continue; } if (h.aimT <= 0 && h.go > .1) h.ta = h.fa; pose(h, dt, h.alive ? h.go : 0); if (h.down) { h.g.rotation.x = -1.35; h.g.position.y = .25; } else h.g.rotation.x = 0; if (h.inv > 0 && h.alive) h.g.visible = Math.floor(A.t * 14) % 2 === 0; setBar(h, h.alive && !gm.noHeroBar); }
    for (let i = mobs.length - 1; i >= 0; i--) { const m = mobs[i]; if (!m.alive) { group.remove(m.g); group.remove(m.bar); if (m.ring) group.remove(m.ring); if (m.own) G.disposeObj(m.g); byId.delete(m.id); mobs.splice(i, 1); continue; } pose(m, run && !(m.stun > 0) ? dt : 0, m.go); if (m.ring) m.ring.position.set(m.x, .06, m.z); setBar(m, m.hp < m.max || m.showBar); }
    for (let i = things.length - 1; i >= 0; i--) { const th = things[i]; if (!th.alive) { dropThing(th); things.splice(i, 1); continue; } if (th.hit > 0) { th.hit -= dt; if (th.g) th.g.scale.setScalar(th.sc * (1 + Math.max(0, th.hit) * .9)); } setBar(th, th.bar && (th.hp < th.max || th.showBar)); }
    if (!guest) netHost(dt);
    else if (A.my && (inAcc += dt) >= .05) { const h = A.my; inAcc = 0; sendArc({ a: 'i', p: [Math.round(h.x * F), Math.round(h.z * F), Math.round(h.fa * 100), Math.round(h.ax * 100), Math.round(h.az * 100), run && h.fire ? 1 : 0, Math.round(h.go * 10), h.tp, h.tch ? 1 : 0, h.sn] }); }   // also the sign that this phone is still here
    G.fxKit.tick(dt); camera(Math.min(1, dt * 5));
    if ((hudAcc += dt) > .1) { hudAcc = 0; if (gm.hud) { const s = gm.hud(); if (s !== lastInfo) { lastInfo = s; infoEl.innerHTML = s; } } if (gm.side) { const s = gm.side(); if (s !== lastSide) { lastSide = s; sideEl.innerHTML = s; } } if (gm.acts) gm.acts(); if (gm.band !== undefined && insN++ % 4 === 0) insets(); }
  };

  /* ---------- the menu ---------- */
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  A.drawMenu = function () {
    const body = $('#moreBody'); if (!body) return; const on = Net.connected && Net.role, me = kit.hero(), opt = A.rec('opt'), diff = opt.diff || 'normal';
    let h = '<p class="note">Cinco juegos que siguen en prueba. Se juegan mejor con el <b>celular acostado</b>; la Batalla entre Nubes, también de pie.</p><p class="note hidden" id="moreNote" style="color:#ffd27a;font-weight:800"></p>';
    h += on ? `<div class="gline on"><span>En línea con ${esc(kit.pName())}. Tú eres ${HERO[me].name}.</span></div>` : `<div class="gline"><span>Juegas con</span><div class="seg2" id="moreHero"><button data-h="lucho"${me === 'lucho' ? ' class="on"' : ''}>Lucho</button><button data-h="yorka"${me === 'yorka' ? ' class="on"' : ''}>Yorka</button></div></div>`;
    h += `<div class="gline"><span>La máquina juega</span><div class="seg3" id="moreDiff">${[['easy', 'Fácil'], ['normal', 'Normal'], ['hard', 'Difícil']].map(d => `<button data-d="${d[0]}"${d[0] === diff ? ' class="on"' : ''}>${d[1]}</button>`).join('')}</div></div>`;
    for (const k of A.order) {
      const g = A.games[k], r = g.record ? g.record() : '';
      h += `<div class="gcard" style="--gc:${g.col}"><h3>${g.name} <span class="beta">Beta</span></h3><p>${g.tag}</p>${r ? '<p class="grec">' + r + '</p>' : ''}${g.maps ? '<div class="gmaps"><span>Campo</span>' + g.maps.concat([{ k: 'rnd', name: 'Sorpresa' }]).map(m => `<button data-f="${k}" data-k="${m.k}"${(opt['map_' + k] || g.maps[0].k) === m.k ? ' class="on"' : ''}>${m.name}</button>`).join('') + '</div>' : ''}${(g.opts || []).map(p => '<div class="gmaps"><span>' + p.name + '</span>' + p.list.map(m => `<button data-p="${k}" data-q="${p.k}" data-k="${m.k}"${(opt[p.k + '_' + k] || p.def) === m.k ? ' class="on"' : ''}>${m.name}</button>`).join('') + '</div>').join('')}<div class="gbtns">` + g.modes.map(m => `<button class="btn${m.net ? ' blue' : ''}${m.net && !on ? ' off' : ''}" data-g="${k}" data-m="${m.k}">${m.name}<small>${m.net ? (on ? 'con ' + esc(kit.pName()) : 'entren a su sala') : m.sub || ''}</small></button>`).join('') + `</div><details><summary>Cómo se juega</summary><ul>${g.how().map(x => '<li>' + x + '</li>').join('')}</ul></details></div>`;
    }
    h += '<p class="note">Para jugar los dos, cada quien en su celular, entren a su sala en <b>Jugar en línea</b>: ahí eligen este juego o cualquier otro. Si a alguno se le apaga la pantalla, la partida espera a que vuelva.</p>';
    body.innerHTML = h;
  };

  /* ---------- the online room (ui.js draws it): which game the two play next ---------- */
  // The room's owner picks the tower defense ('td') or one of these games, with its choices; the partner's room shows them.
  const netModes = g => g.modes.filter(m => m.net), DIFFS = [{ k: 'easy', name: 'Fácil' }, { k: 'normal', name: 'Normal' }, { k: 'hard', name: 'Difícil' }];
  A.short = { horda: 'Los dos contra la horda', paint: 'Captura la bandera', duelo: 'Catapultas contra castillos' };
  A.roomGame = () => { const k = A.rec('opt').room; return A.games[k] ? k : 'td'; };
  A.setRoom = (k, mode) => { const o = A.rec('opt'); o.room = A.games[k] ? k : 'td'; if (mode) o['mode_' + k] = mode; A.saveRec(); };
  // This phone now owns the room: it keeps what the partner had chosen there (sh = their A.roomShared()).
  A.adopt = (k, sh) => {
    const o = A.rec('opt'), g = A.games[k]; o.room = g ? k : 'td';
    if (g && sh) { if (sh.mode) o['mode_' + k] = sh.mode; if (sh.map) o['map_' + k] = sh.map; for (const p of g.opts || []) if (sh[p.k] !== undefined) o[p.k + '_' + k] = sh[p.k]; if (sh.diff) o.diff = sh.diff; }
    A.saveRec();
  };
  const roomMode = k => { const L = netModes(A.games[k]), m = A.rec('opt')['mode_' + k]; return (L.find(x => x.k === m) || L[0]).k; };
  // Whether the machine plays in that game (then its level can be chosen).
  const bots = (k, o) => A.games[k].bots ? !!A.games[k].bots(o) : k === 'paint' && !(o.mode === 'vs' && String(o.size) === '1');   // a game says so with bots(o)
  // The owner's choices, as the partner's room shows them.
  A.roomShared = () => {
    const k = A.roomGame(); if (k === 'td') return null; const g = A.games[k], opt = A.rec('opt'), o = { mode: roomMode(k), diff: opt.diff || 'normal' };
    if (g.maps) o.map = opt['map_' + k] || g.maps[0].k; for (const p of g.opts || []) o[p.k] = opt[p.k + '_' + k] || p.def; return o;
  };
  A.roomLaunch = () => { const k = A.roomGame(); if (k === 'td' || !Net.connected) return false; A.launch(k, roomMode(k)); return true; };
  // The chosen game's card in the room. ro: the partner's room (sh = the owner's choices), where nothing can be changed.
  A.drawRoom = function (box, k, ro, sh) {
    const g = A.games[k]; if (!g) { box.innerHTML = ''; return; }
    const o = ro ? Object.assign({ mode: netModes(g)[0].k, diff: 'normal' }, sh || {}) : A.roomShared(), L = netModes(g), dis = ro ? ' disabled' : '';
    const row = (name, list, attr, cur) => '<div class="gmaps"><span>' + name + '</span>' + list.map(m => `<button ${attr(m)}${String(m.k) === String(cur) ? ' class="on"' : ''}${dis}>${m.name}</button>`).join('') + '</div>';
    let h = `<div class="gcard" style="--gc:${g.col}"><h3>${g.name} <span class="beta">Beta</span></h3><p>${g.tag}</p>`;
    const r = g.record ? g.record() : ''; if (r) h += '<p class="grec">' + r + '</p>';
    h += L.length > 1 ? row('Modo', L, m => `data-rm="${m.k}"`, o.mode) : `<p class="gnote">${L[0].name}</p>`;
    if (g.maps) h += row('Campo', g.maps.concat([{ k: 'rnd', name: 'Sorpresa' }]), m => `data-rf="${m.k}"`, o.map);
    for (const p of g.opts || []) h += row(p.name, p.list, m => `data-rq="${p.k}" data-rk="${m.k}"`, o[p.k]);
    if (bots(k, o)) h += row('La máquina juega', DIFFS, m => `data-rd="${m.k}"`, o.diff);
    h += `<details><summary>Cómo se juega</summary><ul>${g.how().map(x => '<li>' + x + '</li>').join('')}</ul></details></div>`;
    box.innerHTML = h;
  };
  document.addEventListener('click', e => {
    const box = $('#arcRoom'); if (!box || !box.contains(e.target)) return;
    const b = e.target.closest('button'); if (!b || b.disabled) return; const k = A.roomGame(), opt = A.rec('opt');
    if (b.dataset.rm) opt['mode_' + k] = b.dataset.rm; else if (b.dataset.rf) opt['map_' + k] = b.dataset.rf; else if (b.dataset.rq) opt[b.dataset.rq + '_' + k] = b.dataset.rk; else if (b.dataset.rd) opt.diff = b.dataset.rd; else return;
    A.saveRec(); G.sfx('click'); if (kit.roomChanged) kit.roomChanged();
  });
  document.addEventListener('click', e => {
    const body = $('#moreBody'); if (!body || !body.contains(e.target)) return;
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.h) { kit.setHero(b.dataset.h); G.sfx('click'); A.drawMenu(); }
    else if (b.dataset.d) { A.rec('opt').diff = b.dataset.d; A.saveRec(); G.sfx('click'); A.drawMenu(); }
    else if (b.dataset.f) { A.rec('opt')['map_' + b.dataset.f] = b.dataset.k; A.saveRec(); G.sfx('click'); A.drawMenu(); }
    else if (b.dataset.p) { A.rec('opt')[b.dataset.q + '_' + b.dataset.p] = b.dataset.k; A.saveRec(); G.sfx('click'); A.drawMenu(); }
    else if (b.dataset.g) { const g = A.games[b.dataset.g], m = g.modes.find(x => x.k === b.dataset.m); if (m.net && !(Net.connected && Net.role)) { if (Net.role !== 'guest') A.setRoom(b.dataset.g, m.k); kit.toRoom(); return; } A.launch(b.dataset.g, m.k); }
  });
  for (const ev of ['room', 'joined', 'lost', 'left']) Net.on(ev, () => { if (!$('#scrMore').classList.contains('hidden')) A.drawMenu(); });
  A.reg = function (key, game) { game.key = key; A.games[key] = game; A.order.push(key); };
})();
