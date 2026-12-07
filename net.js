'use strict';
/* Online co-op over WebRTC (PeerJS). The host's browser runs the real game; the guest mirrors it,
   moves its own hero locally and sends orders (build, upgrade, abilities...) to the host. Rooms use a 4-letter code. */
(() => {
  const NET = G.NET, q = new URLSearchParams(location.search);
  const PREFIX = 'torosyosos-v1-', LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const N = G.Net = { role: null, code: null, connected: false, peer: null, conn: null, handlers: {} };
  const emit = (t, d) => (N.handlers[t] || []).forEach(f => { try { f(d); } catch (e) { console.error(e); } });
  N.on = (t, f) => { (N.handlers[t] = N.handlers[t] || []).push(f); };
  N.send = m => { const c = N.conn; if (c && c.open) { try { c.send(m); } catch (e) { } } };
  const local = q.get('net') === 'local';

  /* ---------- relay servers ----------
     When two homes can't connect directly, the data goes through a TURN relay. PeerJS's own TURN servers
     (eu-0/us-0.turn.peerjs.com) no longer exist, so the game uses a free Metered account (app "torosyosos",
     credential "toros-y-osos", 20 GB/month; dashboard.metered.ca). These values are public on purpose: a browser
     game can't hide them. If they stop working, make a new credential there and paste it here.
     ?relay=1 forces every connection through the relay, to test it with two tabs. */
  const TURN_USER = '8023dc24adea0723c55bcca1', TURN_PASS = 'ybCDHy6tI1HT04sw';
  const ICE = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
    { urls: 'stun:stun.relay.metered.ca:80' },
    { urls: ['turn:standard.relay.metered.ca:80', 'turn:standard.relay.metered.ca:80?transport=tcp', 'turn:standard.relay.metered.ca:443', 'turns:standard.relay.metered.ca:443?transport=tcp'], username: TURN_USER, credential: TURN_PASS },
  ];

  /* ---------- transport ---------- */
  function peerOpts() {
    const o = { debug: 0, config: { iceServers: ICE, sdpSemantics: 'unified-plan' } };
    if (q.get('relay') === '1') o.config.iceTransportPolicy = 'relay';
    const ps = q.get('ps'); if (!ps) return o;
    const [host, port] = ps.split(':'); return Object.assign(o, { host, port: +port || 9000, path: '/', secure: location.protocol === 'https:' });
  }
  // A stand-in for PeerJS over BroadcastChannel, for testing two tabs on one machine (?net=local).
  function localPeer(id) {
    const ch = new BroadcastChannel('toros-y-osos-local'), me = id || 'g' + Math.random().toString(36).slice(2, 8), conns = {};
    const p = { id: me, h: {}, open: true, on(e, f) { this.h[e] = f; }, destroy() { for (const k in conns) conns[k].close(); ch.close(); }, reconnect() { } };
    const mk = other => { const c = { peer: other, open: false, h: {}, on(e, f) { this.h[e] = f; }, send(d) { ch.postMessage({ from: me, to: other, d: JSON.parse(JSON.stringify(d)) }); }, close() { if (!this.open) return; this.open = false; ch.postMessage({ from: me, to: other, bye: 1 }); } }; conns[other] = c; return c; };
    ch.onmessage = ev => {
      const m = ev.data; if (m.to !== me) return;
      if (m.hello) { const c = mk(m.from); c.open = true; p.h.connection && p.h.connection(c); ch.postMessage({ from: me, to: m.from, ack: 1 }); setTimeout(() => c.h.open && c.h.open(), 0); return; }
      const c = conns[m.from]; if (!c) return;
      if (m.ack) { c.open = true; c.h.open && c.h.open(); } else if (m.bye) { c.open = false; c.h.close && c.h.close(); } else if (c.open) c.h.data && c.h.data(m.d);
    };
    p.connect = other => { const c = mk(other); setTimeout(() => ch.postMessage({ from: me, to: other, hello: 1 }), 20); return c; };
    setTimeout(() => p.h.open && p.h.open(me), 20);
    return p;
  }
  const newPeer = id => local ? localPeer(id) : new Peer(id, peerOpts());
  N.available = () => local || typeof Peer !== 'undefined';

  function why(e) {
    const t = e && e.type;
    if (t === 'peer-unavailable') return 'No existe una sala con ese código. Revisa las letras, y que quien creó la sala tenga el juego abierto en pantalla.';
    if (t === 'timeout') return 'La sala existe, pero no se pudo conectar con la otra casa. Vuelvan a intentar; quien creó la sala debe tener el juego abierto en pantalla.';
    if (t === 'browser-incompatible' || t === 'webrtc') return 'Este navegador no permite jugar en línea. Prueba con Chrome, Edge o Safari actualizados.';
    if (t === 'network' || t === 'server-error' || t === 'socket-error' || t === 'socket-closed' || !N.available())
      return /claude\.ai|claudeusercontent|anthropic/.test(location.href + document.referrer) ? 'Dentro de Claude no se puede jugar en línea. Abre la versión que subiste a GitHub.' : 'No se pudo llegar al servidor de salas. Revisa tu internet y vuelve a intentar.';
    return 'No se pudo conectar (' + (t || 'error') + '). Vuelve a intentar.';
  }
  function fail(e) { const msg = why(e); N.leave(true); emit('error', msg); }

  N.host = function () {
    N.leave(true); N.role = 'host'; NET.role = 'host'; let tries = 0;
    if (!N.available()) return fail({ type: 'network' });
    const go = () => {
      const code = Array.from({ length: 4 }, () => LETTERS[(Math.random() * LETTERS.length) | 0]).join('');
      let peer; try { peer = newPeer(PREFIX + code); } catch (e) { return fail({ type: 'webrtc' }); }
      N.peer = peer;
      peer.on('open', () => { N.code = code; emit('room', code); });
      peer.on('connection', c => {
        if (N.conn && N.conn.open) { c.on('open', () => { try { c.send({ t: 'full' }); } catch (e) { } setTimeout(() => c.close(), 400); }); return; }
        N.conn = c;
        c.on('data', onData);
        c.on('close', () => { if (N.conn !== c) return; N.conn = null; if (N.connected) { N.connected = false; emit('lost'); } });
        c.on('error', () => { });
      });
      peer.on('error', e => { if (e.type === 'unavailable-id' && tries++ < 6) { try { peer.destroy(); } catch (x) { } go(); } else if (e.type === 'peer-unavailable') { } else fail(e); });
      peer.on('disconnected', () => { try { if (N.peer === peer) peer.reconnect(); } catch (e) { } });
    };
    go();
  };

  let joinTimer = 0;
  N.join = function (code) {
    code = (code || '').toUpperCase().replace(/[^A-Z]/g, '');
    if (code.length !== 4) return emit('error', 'El código tiene 4 letras.');
    N.leave(true); N.role = 'guest'; NET.role = 'guest'; N.code = code;
    if (!N.available()) return fail({ type: 'network' });
    let peer; try { peer = newPeer(); } catch (e) { return fail({ type: 'webrtc' }); }
    N.peer = peer; emit('joining', code);
    clearTimeout(joinTimer); joinTimer = setTimeout(() => { if (!N.connected && N.role === 'guest') fail({ type: 'timeout' }); }, 20000);
    peer.on('open', () => {
      const c = N.conn = peer.connect(PREFIX + code, { reliable: true, serialization: 'json' });
      c.on('open', () => { clearTimeout(joinTimer); N.connected = true; emit('joined', code); });
      c.on('data', onData);
      c.on('close', () => { if (N.conn !== c) return; const was = N.connected; N.connected = false; if (was) emit('lost'); });
      c.on('error', () => { });
    });
    peer.on('error', e => fail(e));
    peer.on('disconnected', () => { try { if (N.peer === peer && !N.connected) peer.reconnect(); } catch (e) { } });
  };

  N.leave = function (quiet) {
    clearTimeout(joinTimer);
    if (N.conn) { try { N.send({ t: 'bye' }); N.conn.close(); } catch (e) { } }
    if (N.peer) { try { N.peer.destroy(); } catch (e) { } }
    const was = N.role; Object.assign(N, { role: null, code: null, connected: false, peer: null, conn: null }); NET.role = null; NET.out.length = 0;
    if (was && !quiet) emit('left');
  };
  addEventListener('beforeunload', () => { if (N.role) N.leave(true); });

  /* ---------- messages ---------- */
  function onData(d) {
    if (!d || !d.t) return;
    if (N.role === 'host') {
      if (d.t === 'hello') { N.connected = true; emit('joined', d); }
      else if (d.t === 'cmd') onCmd(d.c);
      else if (d.t === 'pos') { const h = G.heroes[1 - NET.me]; if (h && h.remote && h.ko <= 0 && G.S.mode !== 'menu') { h.rx = d.x; h.rz = d.z; h.rang = d.a; } }
      else if (d.t === 'outfit') emit('outfit', d);
      else if (d.t === 'look') emit('look', d);
      else if (d.t === 'bye') { N.connected = false; emit('lost'); }
    } else if (N.role === 'guest') {
      if (d.t === 'snap') { if (G.S.mirror) { G.applySnap(d.s); for (const ev of d.fx) G.playFx(ev); } }
      else if (d.t === 'lobby') emit('lobby', d);
      else if (d.t === 'start') emit('start', d);
      else if (d.t === 'menu') emit('menu', d);
      else if (d.t === 'full') fail({ type: 'full' });
      else if (d.t === 'bye') { N.connected = false; emit('lost'); }
    }
  }
  const full = msg => msg; // eslint quiet
  void full;

  /* ---------- guest: orders go to the host instead of happening here ---------- */
  const isGuest = () => N.role === 'guest' && G.S.mirror;
  const cmd = c => { N.send({ t: 'cmd', c }); return true; };
  const real = {}; for (const k of ['buildTower', 'upgrade', 'sell', 'useAbility', 'heroAct', 'startWave', 'continueEndless']) real[k] = G[k];
  G.buildTower = (type, cx, cz, h) => isGuest() ? (G.canBuild(type, cx, cz, h) ? (cmd({ a: 'build', type, cx, cz }), G.sfx('build'), { pending: true }) : null) : real.buildTower(type, cx, cz, h);
  G.upgrade = t => isGuest() ? (G.upgradeCost(t) && G.S.gold >= G.upgradeCost(t) ? cmd({ a: 'up', cx: t.cx, cz: t.cz }) : false) : real.upgrade(t);
  G.sell = t => isGuest() ? cmd({ a: 'sell', cx: t.cx, cz: t.cz }) : real.sell(t);
  G.useAbility = (h, i, x, z) => isGuest() ? (h.cds[i] > 0 || h.ko > 0 ? false : cmd({ a: 'ab', i, x, z })) : real.useAbility(h, i, x, z);
  G.heroAct = h => { if (!isGuest()) return real.heroAct(h); if (h.ko > 0) return false; const { cx, cz } = G.frontCell(h, !!h.sel); return cmd({ a: 'act', cx, cz, sel: h.sel }); };
  G.startWave = () => isGuest() ? cmd({ a: 'wave' }) : real.startWave();
  G.continueEndless = () => isGuest() ? cmd({ a: 'endless' }) : real.continueEndless();
  N.cmd = cmd;

  /* ---------- host: carry out the guest's orders with the guest's hero ---------- */
  const tAt = (cx, cz) => G.world.inb(cx, cz) && G.world.tower[G.world.I(cx, cz)];
  const toastGuest = text => NET.out.push(['u', 'toast', [text, 'bad']]);
  function onCmd(c) {
    if (!c || G.S.mode === 'menu') return;
    const h = G.heroes[1 - NET.me]; if (!h) return;
    NET.cmd = true;
    try {
      if (c.a === 'build') { if (G.S.mode === 'play' && !real.buildTower(c.type, c.cx, c.cz, h)) toastGuest(G.whyNot(c.type, c.cx, c.cz, h)); }
      else if (c.a === 'up') { const t = tAt(c.cx, c.cz); if (!t || !real.upgrade(t)) toastGuest('Falta oro para mejorar'); }
      else if (c.a === 'sell') { const t = tAt(c.cx, c.cz); if (t) real.sell(t); }
      else if (c.a === 'ab') real.useAbility(h, c.i, c.x === null ? undefined : c.x, c.z === null ? undefined : c.z);
      else if (c.a === 'act') {
        const t = tAt(c.cx, c.cz); h.sel = c.sel || null;
        if (t) { if (!real.upgrade(t)) toastGuest(G.upgradeCost(t) ? 'Falta oro para mejorar' : 'Esa torre ya está al máximo'); }
        else if (!c.sel) toastGuest(h.name + ': elige una torre primero');
        else if (!real.buildTower(c.sel, c.cx, c.cz, h)) toastGuest(G.whyNot(c.sel, c.cx, c.cz, h));
      }
      else if (c.a === 'wave') real.startWave();
      else if (c.a === 'endless') emit('endless');
      else emit('guestCmd', c);
    } finally { NET.cmd = false; }
  }

  /* ---------- every frame ---------- */
  let snapAcc = 0, posAcc = 0;
  N.tick = function (dt) {
    const S = G.S;
    if (N.role === 'host') {
      if (!N.connected || S.mode === 'menu') { NET.out.length = 0; return; }
      snapAcc += dt; if (snapAcc < 1 / 15) return; snapAcc = 0;
      N.send({ t: 'snap', s: G.snapshot(), fx: NET.out.splice(0, NET.out.length) });
    } else if (N.role === 'guest' && N.connected && S.mirror && S.mode !== 'menu') {
      posAcc += dt; if (posAcc < 1 / 20) return; posAcc = 0;
      const h = G.heroes[NET.me]; if (h) N.send({ t: 'pos', x: Math.round(h.x * 100) / 100, z: Math.round(h.z * 100) / 100, a: Math.round(h.ang * 100) / 100 });
    }
  };
})();
