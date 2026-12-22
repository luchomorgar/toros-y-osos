'use strict';
/* Online co-op for two phones.
   The link: a WebSocket through the game's room server when there is one (SERVER_URL), otherwise WebRTC straight
   between the two browsers (PeerJS). Either way it comes back by itself after a drop, and the room keeps its code.
   The game: one phone runs the real game (the leader) and the other shows a mirror of it (the follower): it moves its
   own hero on the spot and sends its orders. The leader also sends a checkpoint every 2 s, and one more when its screen
   goes off. If the leader goes quiet, the follower picks the game up from the latest checkpoint and leads from then on,
   so the game never hangs on one phone. Each change of leader raises an epoch number (ep): a leader that wakes up late
   sees a higher one and follows instead of fighting. */
(() => {
  const NET = G.NET, q = new URLSearchParams(location.search);
  const PROTO = 6, PREFIX = 'torosyosos-v1-', LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  // The room server (the server/ folder of the project). While it's empty, rooms go through PeerJS.
  // ?srv=<address> tries another server (ws://localhost:8787 for a local test) and ?srv=off skips it.
  const SERVER_URL = '';
  const local = q.get('net') === 'local';
  const SERVER = local || q.get('srv') === 'off' ? '' : (q.get('srv') || SERVER_URL).replace(/\/+$/, '');
  const N = G.Net = { PROTO, role: null, code: null, ours: false, connected: false, wasUp: false, retrying: false, gone: false, via: '', roomCk: null, handlers: {} };
  N.http = SERVER ? SERVER.replace(/^ws/, 'http') : '';   // the room server's address for plain requests (the couple's games)
  const emit = (t, d) => (N.handlers[t] || []).forEach(f => { try { f(d); } catch (e) { console.error(e); } });
  N.on = (t, f) => { (N.handlers[t] = N.handlers[t] || []).push(f); };
  const now = () => Date.now(), r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
  // This page, and the same page after a reload (window.name survives one): lets a room tell its partner coming back from a stranger.
  const CID = (/^toros-cid:([a-z0-9]{8})$/.exec(window.name || '') || [])[1] || Math.random().toString(36).slice(2, 10).padEnd(8, '0');
  try { window.name = 'toros-cid:' + CID; } catch (e) { }

  /* ---------- relay servers for WebRTC ----------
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
  function peerOpts() {
    const o = { debug: 0, config: { iceServers: ICE, sdpSemantics: 'unified-plan' } };
    if (q.get('relay') === '1') o.config.iceTransportPolicy = 'relay';
    const ps = q.get('ps'); if (!ps) return o;
    const [host, port] = ps.split(':'); return Object.assign(o, { host, port: +port || 9000, path: '/', secure: location.protocol === 'https:' });
  }
  // A stand-in for PeerJS over BroadcastChannel, for testing two tabs on one machine (?net=local).
  function localPeer(id) {
    const ch = new BroadcastChannel('toros-y-osos-local'), me = id || 'g' + Math.random().toString(36).slice(2, 8), conns = {};
    const p = { id: me, h: {}, open: true, disconnected: false, destroyed: false, on(e, f) { this.h[e] = f; }, destroy() { this.destroyed = true; for (const k in conns) conns[k].close(); ch.close(); }, reconnect() { } };
    const mk = other => { const c = { peer: other, open: false, h: {}, on(e, f) { this.h[e] = f; }, send(d) { if (this.open) ch.postMessage({ from: me, to: other, d: JSON.parse(JSON.stringify(d)) }); }, close() { if (!this.open) return; this.open = false; ch.postMessage({ from: me, to: other, bye: 1 }); setTimeout(() => this.h.close && this.h.close(), 0); } }; conns[other] = c; return c; };
    const ask = Math.random().toString(36).slice(2);
    const onMsg = ev => {
      const m = ev.data;
      // Like the real signalling server: a room's name is held by one page only, and dialing nobody fails.
      const lose = () => { p.destroyed = true; ch.close(); p.h.error && p.h.error({ type: 'unavailable-id' }); };
      if (m.who) { if (m.who === me && !p.destroyed) { if (p.ready || ask < m.ask) ch.postMessage({ taken: m.ask }); else lose(); } return; }   // two at once: the smaller ticket keeps it
      if (m.taken) { if (m.taken === ask && !p.ready && !p.destroyed) lose(); return; }
      if (m.to !== me || p.destroyed) return;
      if (m.hello) { const c = mk(m.from); c.metadata = m.meta; c.open = true; p.h.connection && p.h.connection(c); ch.postMessage({ from: me, to: m.from, ack: 1 }); setTimeout(() => c.h.open && c.h.open(), 0); return; }
      const c = conns[m.from]; if (!c) return;
      if (m.ack) { c.open = true; c.h.open && c.h.open(); } else if (m.bye) { if (c.open) { c.open = false; c.h.close && c.h.close(); } } else if (c.open) c.h.data && c.h.data(m.d);
    };
    ch.onmessage = ev => { if (!LT.deaf) return onMsg(ev); if (!LT.drop) LT.q.push(() => onMsg(ev)); };
    p.connect = (other, o) => { const c = mk(other); setTimeout(() => ch.postMessage({ from: me, to: other, hello: 1, meta: o && o.metadata }), 20); setTimeout(() => { if (!c.open && !p.destroyed && conns[other] === c) p.h.error && p.h.error({ type: 'peer-unavailable' }); }, 450); return c; };
    if (id) ch.postMessage({ who: id, ask });
    setTimeout(() => { if (p.destroyed) return; p.ready = true; p.h.open && p.h.open(me); }, id ? 180 : 20);
    return p;
  }
  // For tests only (?net=local, or a room server running on this computer): a page that plays dead
  // (what reaches it waits, like a phone asleep, or is lost) and a cut link.
  const LT = { deaf: false, drop: false, q: [] };
  if (local || /^wss?:\/\/(127\.0\.0\.1|localhost)[:/]/.test(SERVER + '/')) N.test = {
    deaf(on, drop) { LT.deaf = on; LT.drop = !!drop; if (!on) { const q = LT.q; LT.q = []; q.forEach(f => f()); } },
    cut() { if (R.conn) try { R.conn.close(); } catch (e) { } if (R.ws) try { R.ws.close(); } catch (e) { } },
    state: () => ({ via: R.via, ws: R.ws ? R.ws.readyState : -1, conn: !!R.conn, open: !!(R.conn && R.conn.open), synced: SES.synced, ep: SES.ep, away: SES.leaderAway, hold: SES.hold, connected: N.connected, retrying: N.retrying, tries: R.tries })
  };
  const newPeer = id => local ? localPeer(id) : new Peer(id, peerOpts());
  const p2pOk = () => local || typeof Peer !== 'undefined';
  N.available = () => p2pOk() || !!SERVER;

  function why(e) {
    const t = e && e.type;
    if (t === 'peer-unavailable') return 'No existe una sala con ese código. Revisa las letras, y que quien creó la sala tenga el juego abierto en pantalla.';
    if (t === 'timeout') return 'La sala existe, pero no se pudo conectar con la otra casa. Vuelvan a intentar; quien creó la sala debe tener el juego abierto en pantalla.';
    if (t === 'full') return 'Esa sala ya tiene dos jugadores.';
    if (t === 'gone') return 'Esa sala ya no existe. Creen una nueva.';
    if (t === 'twice') return 'Esta sala se abrió en otra pestaña de este celular. Sigan jugando ahí.';
    if (t === 'browser-incompatible' || t === 'webrtc') return 'Este navegador no permite jugar en línea. Prueba con Chrome, Edge o Safari actualizados.';
    if (t === 'network' || t === 'server-error' || t === 'socket-error' || t === 'socket-closed' || !N.available())
      return /claude\.ai|claudeusercontent|anthropic/.test(location.href + document.referrer) ? 'Dentro de Claude no se puede jugar en línea. Abre la versión que subiste a GitHub.' : 'No se pudo llegar al servidor de salas. Revisa tu internet y vuelve a intentar.';
    return 'No se pudo conectar (' + (t || 'error') + '). Vuelve a intentar.';
  }

  /* ---------- the link to the other phone ---------- */
  const R = { code: null, own: 0, via: '', ws: null, peer: null, conn: null, pcid: null, timer: 0, tries: 0, ready: false, refused: '', heard: 0 };
  let joinT = 0, lostT = 0;
  const linkOpen = () => R.via === 'srv' ? !!(R.ws && R.ws.readyState === 1) : !!(R.conn && R.conn.open);
  function send(m) {
    try { if (R.via === 'srv') { if (R.ws && R.ws.readyState === 1) R.ws.send(JSON.stringify(m)); } else if (R.conn && R.conn.open) R.conn.send(m); } catch (e) { }
  }
  N.send = send;
  // The other phone can hear us (again): introduce ourselves, and the game sorts out who leads.
  function up() {
    clearTimeout(joinT); clearTimeout(lostT); clearTimeout(R.timer);
    Object.assign(N, { connected: true, wasUp: true, retrying: false, gone: false });
    SES.synced = false; SES.mine = null; sendHello();
  }
  // It can't anymore. The game goes on; the menu only hears about it if it lasts.
  function down(bye) {
    SES.synced = false; SES.mine = null;
    if (!N.connected) return;
    N.connected = false; N.retrying = !!R.code && !bye;
    clearTimeout(lostT); lostT = setTimeout(() => { if (!N.connected && N.role) { SES.lostSaid = true; emit('lost', { bye }); } }, bye ? 0 : 2500);
  }
  function fail(e) { const msg = why(e); N.leave(true); emit('error', msg); }
  const newCode = () => Array.from({ length: 4 }, () => LETTERS[(Math.random() * LETTERS.length) | 0]).join('');

  N.host = function () { N.leave(true); open(newCode(), 1); };
  N.join = function (code) {
    code = (code || '').toUpperCase().replace(/[^A-Z]/g, '');
    if (code.length === 6) return N.goOurs(code);
    if (code.length !== 4) return emit('error', 'El código tiene 4 letras.');
    N.leave(true); open(code, 0);
  };
  // The couple's own room: always the same code (6 letters, from their couple code). Whoever gets there first
  // keeps it open and the other one comes in; it never "closes" when one of them leaves.
  N.ourCode = pareja => { let h = 2166136261; for (const ch of String(pareja || '')) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0; let c = ''; for (let i = 0; i < 6; i++) { c += LETTERS[h % 24]; h = Math.floor(h / 24); } return c; };
  N.goOurs = function (code) { N.leave(true); open(code, 2); };
  function open(code, own) {
    if (!N.available()) return fail({ type: 'network' });
    Object.assign(R, { code, own, via: '', tries: 0, ready: false, refused: '', pcid: null, hosting: false });
    Object.assign(N, { role: own === 1 ? 'host' : 'guest', code: own === 1 ? null : code, ours: own === 2, connected: false, wasUp: false, retrying: false, gone: false, roomCk: null });
    resetSession();
    if (own !== 1) emit('joining', code);
    if (own === 0) joinT = setTimeout(() => { if (!N.wasUp && R.code === code) fail({ type: 'timeout' }); }, 20000);
    if (SERVER) srvOpen(); else direct();
  }
  // Without the room server (or when it can't be reached): straight between the browsers.
  function direct() { R.ws = null; if (!p2pOk()) return fail({ type: 'network' }); if (R.own === 0) p2pJoin(); else p2pHost(0); }
  // Our room, straight between the browsers: the partner who held it is gone, so this phone holds it now.
  function claim() {
    const p = R.peer, c = R.conn; Object.assign(R, { peer: null, conn: null }); try { if (c) c.close(); } catch (e) { } try { if (p) p.destroy(); } catch (e) { }
    clearTimeout(R.timer); R.timer = setTimeout(() => { if (R.own === 2 && R.code && !R.peer) p2pHost(0); }, 400 + Math.random() * 600);
  }

  /* through the room server */
  function srvOpen() {
    const code = R.code; let ws, got = false;
    const own = R.own === 1 && R.ready ? 0 : R.own;     // the room exists now: coming back is just going in
    try { ws = new WebSocket(SERVER.replace(/^http/, 'ws') + '/room/' + code + '?cid=' + CID + '&own=' + own + '&v=' + PROTO); } catch (e) { return direct(); }
    R.via = 'srv'; N.via = 'srv'; R.ws = ws; R.heard = now(); R.refused = '';
    ws.onmessage = ev => {
      if (R.ws !== ws) return;
      if (LT.deaf) { if (!LT.drop) LT.q.push(() => ws.onmessage(ev)); return; }
      R.heard = now(); let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (m.t === 'hb') return;
      if (m.t === 'room') {
        got = true; R.tries = 0; N.role = m.owner ? 'host' : 'guest'; N.roomCk = m.ck || null;
        if (!R.ready) { R.ready = true; N.code = code; clearTimeout(joinT); }
        emit('room', code); if (m.peer) up();
        return;
      }
      if (m.t === 'peer') { if ('owner' in m) N.role = m.owner ? 'host' : 'guest'; if (m.on) up(); else down(); return; }
      if (m.t === 'owner') { N.role = m.owner ? 'host' : 'guest'; emit('room', code); return; }   // the room's owner was gone too long
      if (m.t === 'nope' || m.t === 'full' || m.t === 'taken') { R.refused = m.t; return; }
      rx(m);
    };
    ws.onclose = ev => {
      if (R.ws !== ws) return; R.ws = null; down();
      if (!R.code) return;
      if (ev.code === 4001) return fail({ type: 'twice' });                         // this page opened again in another tab
      if (R.refused === 'full') return fail({ type: 'full' });
      if (R.refused === 'taken') { R.code = newCode(); return srvOpen(); }               // that code was in use: another one
      if (R.refused === 'nope') return N.wasUp ? fail({ type: 'gone' }) : direct();   // not a server room: maybe a direct one
      if (!got && !R.ready) return direct();                                         // the server can't be reached
      N.retrying = true; clearTimeout(R.timer);
      R.timer = setTimeout(() => { if (R.code === code && !R.ws) srvOpen(); }, Math.min(8000, 700 * 2 ** R.tries++));
    };
  }
  // A socket that died quietly (a phone that slept, a tunnel) is let go at once and replaced:
  // closing it politely can take a minute to finish.
  function srvAgain() { const old = R.ws; R.ws = null; if (old) try { old.close(); } catch (e) { } down(); clearTimeout(R.timer); if (R.code) srvOpen(); }
  setInterval(() => {
    const ws = R.ws; if (!ws || ws.readyState !== 1) return;
    if (now() - R.heard > 16000) return srvAgain();
    try { ws.send('{"t":"hb"}'); } catch (e) { }
  }, 5000);

  /* straight between the two browsers (PeerJS) */
  const kick = peer => { if (peer && R.peer === peer && peer.disconnected && !peer.destroyed) try { peer.reconnect(); } catch (e) { } };
  function p2pHost(tries) {
    R.via = 'p2p'; N.via = 'p2p'; R.hosting = true; let peer;
    try { peer = newPeer(PREFIX + R.code); } catch (e) { return fail({ type: 'webrtc' }); }
    R.peer = peer;
    peer.on('open', () => { if (R.peer !== peer) return; N.role = 'host'; if (R.ready && R.own !== 2) return; R.ready = true; N.code = R.code; clearTimeout(joinT); emit('room', R.code); });
    peer.on('connection', c => {
      if (R.peer !== peer) return;
      const cid = c.metadata && c.metadata.cid, cur = R.conn;
      // A third phone can't come in while the partner is here; the partner itself can always come back.
      if (cur && cur.open && cid !== R.pcid && now() - SES.heard < 10000) { c.on('open', () => { try { c.send({ t: 'full' }); } catch (e) { } setTimeout(() => { try { c.close(); } catch (e) { } }, 400); }); return; }
      R.conn = c; R.pcid = cid; if (cur) try { cur.close(); } catch (e) { }
      wire(c);
    });
    peer.on('error', e => {
      if (R.peer !== peer || e.type === 'peer-unavailable') return;
      if (R.own === 2 && e.type === 'unavailable-id') { R.peer = null; try { peer.destroy(); } catch (x) { } return p2pJoin(); }   // the partner holds our room: go in
      if (!R.ready) { if (e.type === 'unavailable-id' && tries < 6) { try { peer.destroy(); } catch (x) { } R.code = newCode(); return p2pHost(tries + 1); } return fail(e); }
      setTimeout(() => kick(peer), e.type === 'unavailable-id' ? 5000 : 2000);   // keep the room and try again
    });
    peer.on('disconnected', () => setTimeout(() => kick(peer), 1000));
  }
  function p2pJoin() {
    R.via = 'p2p'; N.via = 'p2p'; R.hosting = false; if (R.own === 2) N.role = 'guest'; let peer;
    try { peer = newPeer(); } catch (e) { return fail({ type: 'webrtc' }); }
    R.peer = peer;
    peer.on('open', () => { if (R.peer !== peer) return; if (R.own === 2 && !R.ready) { R.ready = true; N.code = R.code; emit('room', R.code); } dial(); });
    peer.on('error', e => {
      if (R.peer !== peer) return;
      if (R.own === 2 && e.type === 'peer-unavailable') return claim();      // nobody holds our room right now: this phone does
      if (!N.wasUp) return fail(e); redial(3000);                           // the first time, say what went wrong
    });
    peer.on('disconnected', () => setTimeout(() => kick(peer), 1000));
  }
  function dial() {
    const peer = R.peer; if (!peer || peer.destroyed || !R.code || R.hosting || N.gone || (R.conn && R.conn.open)) return;
    if (peer.disconnected) { kick(peer); return redial(2500); }
    const old = R.conn; R.conn = null; if (old) try { old.close(); } catch (e) { }
    let c = null; try { c = peer.connect(PREFIX + R.code, { reliable: true, serialization: 'json', metadata: { cid: CID } }); } catch (e) { }
    if (!c) return redial(3000);
    R.conn = c; wire(c);
    setTimeout(() => { if (R.conn === c && !c.open) { R.conn = null; try { c.close(); } catch (e) { } redial(500); } }, 9000);
  }
  function redial(ms) { if (R.hosting || !R.code) return; N.retrying = N.wasUp; clearTimeout(R.timer); R.timer = setTimeout(dial, ms); }
  function wire(c) {
    c.on('open', () => { if (R.conn === c) up(); });
    c.on('data', d => { if (R.conn === c) rx(d); });
    c.on('close', () => { if (R.conn !== c) return; R.conn = null; down(); redial(2000); });
    c.on('error', () => { });
  }

  N.leave = function (quiet) {
    clearTimeout(joinT); clearTimeout(lostT); clearTimeout(R.timer);
    if (linkOpen()) send({ t: 'bye' });
    const { ws, conn, peer } = R, was = N.role;
    Object.assign(R, { code: null, via: '', ws: null, peer: null, conn: null, pcid: null, ready: false, refused: '', hosting: false });
    try { if (ws) ws.close(1000); } catch (e) { } try { if (conn) conn.close(); } catch (e) { } try { if (peer) peer.destroy(); } catch (e) { }
    Object.assign(N, { role: null, code: null, ours: false, connected: false, wasUp: false, retrying: false, gone: false, via: '', roomCk: null });
    NET.role = null; NET.out.length = 0; resetSession();
    if (was && !quiet) emit('left');
  };

  /* ---------- the game session ---------- */
  const SES = { ep: 0 };            // the epoch only grows
  function resetSession() { Object.assign(SES, { synced: false, mine: null, ck: null, heard: 0, leaderAt: now(), awayAt: 0, leaderAway: false, hold: 0, holdSaid: false, peerAway: false, hiddenAt: 0, shownAt: now(), quit: null, leadSent: 0, lostSaid: false }); }
  resetSession();
  const inGame = () => G.S.mode !== 'menu' && !!G.S.online;
  const leading = () => inGame() && !G.S.mirror && NET.role === 'host';
  const following = () => !!G.S.mirror;
  N.leading = leading; N.ep = () => SES.ep; N.holding = () => SES.hold > 0; N.ready = () => R.ready;
  // This phone starts a new game and leads it.
  N.newGame = () => { NET.role = 'host'; SES.ep++; Object.assign(SES, { hold: 0, quit: null, ck: null }); };
  // This phone left that game on purpose (so a late reconnect doesn't pull it back in).
  N.quit = gid => { SES.quit = gid || null; };

  function sendHello() {
    const S = G.S;
    SES.mine = { lead: leading(), fol: following(), gid: inGame() ? S.gid || null : null, gt: r1(S.t || 0), ep: SES.ep };
    send(Object.assign({ t: 'hello', v: PROTO, cid: CID, quit: SES.quit }, N.helloExtra ? N.helloExtra() : {}, SES.mine));
  }
  function onHello(d) {
    if (d.v !== PROTO) return emit('joined', d);           // an older game on the other phone: the menu says so
    if (!SES.mine) sendHello();
    const me = SES.mine, again = SES.lostSaid; SES.lostSaid = false;
    Object.assign(SES, { synced: true, leaderAt: now(), leaderAway: false, peerAway: false, hold: 0 }); N.gone = false;
    let needStart = false;
    if (inGame() && d.quit && d.quit === G.S.gid) { SES.ep = Math.max(SES.ep, d.ep || 0); emit('menu', { quiet: 1 }); }   // they left this game on purpose
    else if (leading() && d.lead) {
      // Both phones kept the game going while they were apart: keep the one that got further.
      const win = me.lead && (me.gid !== d.gid ? (me.ep !== d.ep ? me.ep > d.ep : N.role === 'host') : me.gt !== d.gt ? me.gt > d.gt : me.ep !== d.ep ? me.ep > d.ep : N.role === 'host');
      SES.ep = Math.max(SES.ep, d.ep) + (win ? 1 : 0);
      if (win) needStart = true; else stepDown('merge');
    } else {
      SES.ep = Math.max(SES.ep, d.ep || 0);
      if (leading()) needStart = !(d.fol && d.gid === G.S.gid && d.ep === SES.ep);
      else if (following() && !d.lead && (!d.fol || N.role === 'host')) needStart = takeOver('gone');   // nobody runs the game: this phone does
    }
    emit('joined', Object.assign({}, d, { needStart, again }));
  }
  function onStart(d) {
    if (d.v !== PROTO) return emit('start', d);
    if (leading()) {
      if (!(d.ep > SES.ep || (d.ep === SES.ep && N.role !== 'host'))) return sendLead(true);
      if (d.gid === G.S.gid) stepDown('lead');
    }
    if (d.ep < SES.ep) return;
    const same = following() && G.S.gid === d.gid;        // already mirroring this game: the snapshots keep it right
    NET.role = 'guest'; SES.ep = d.ep; if (d.ck) SES.ck = d.ck;
    Object.assign(SES, { leaderAt: now(), leaderAway: false, hold: 0, quit: null });
    if (!same) emit('start', d);
  }
  // Two phones think they lead: the later epoch wins, and on a tie the room's owner.
  function rival(d) {
    if (d.ep > SES.ep || (d.ep === SES.ep && N.role !== 'host')) { SES.ep = d.ep; stepDown('lead'); return true; }
    sendLead(); return false;
  }
  function sendLead(force) { if (!force && now() - SES.leadSent < 800) return; SES.leadSent = now(); send({ t: 'lead', ep: SES.ep }); }

  function rx(d) {
    if (!d || !d.t) return;
    SES.heard = now();
    if (d.t === 'hello') return onHello(d);
    if (d.t === 'bye') { N.gone = true; down(true); if (following()) takeOver('gone'); if (R.own === 2 && R.via === 'p2p' && !R.hosting) claim(); return; }
    if (d.t === 'full') return fail({ type: 'full' });
    if (!SES.synced) { if (d.v && d.v !== PROTO && (d.t === 'lobby' || d.t === 'start')) emit(d.t, d); return; }
    if (SES.hold && leading()) SES.hold = 0;          // the partner answered: carry on (or step down below)
    switch (d.t) {
      case 'lobby': case 'menu': case 'look': case 'outfit': case 'log': case 'pareja': case 'arc': emit(d.t, d); return;
      case 'start': onStart(d); return;
      case 'snap':
        if (leading() && !rival(d)) return;
        if (!following() || d.ep < SES.ep) return;
        SES.ep = d.ep; SES.leaderAt = now();
        G.applySnap(d.s); for (const ev of d.fx) G.playFx(ev);
        return;
      case 'ck': if (following() && d.ck && d.ep >= SES.ep) { SES.ep = d.ep; SES.ck = d.ck; SES.leaderAt = now(); G.keepOnline(d.ck); } return;
      case 'lead':
        if (leading()) { rival(d); return; }
        if (following() && d.ep >= SES.ep) { SES.leaderAt = now(); SES.leaderAway = false; }
        SES.ep = Math.max(SES.ep, d.ep);
        return;
      case 'away':
        if (following()) { if (d.ep >= SES.ep) { SES.ep = d.ep; if (d.ck) { SES.ck = d.ck; G.keepOnline(d.ck, 1); } SES.leaderAway = true; SES.awayAt = now(); } }
        else if (leading()) { SES.peerAway = true; emit('peer', { away: true }); }
        return;
      case 'back':
        if (following()) { SES.leaderAway = false; SES.leaderAt = now(); }
        else if (leading()) { SES.peerAway = false; if (d.lead) sendLead(true); emit('peer', { away: false }); }
        return;
      case 'pos': { if (!leading()) return; SES.peerAway = false; const h = G.heroes[1 - NET.me]; if (h && h.remote && h.ko <= 0) { h.rx = d.x; h.rz = d.z; h.rang = d.a; } return; }
      case 'cmd': if (leading()) onCmd(d.c); return;
    }
  }

  // The leader went quiet: carry the game on from the latest checkpoint, on this phone.
  function takeOver(why) {
    const S = G.S; if (!S.mirror) return false;
    const ck = SES.ck, m = S.mode, cm = ck && (ck.S.mode || 'play');
    if (m === 'play' && !ck) return false;
    const h = G.heroes[NET.me], keep = h && { x: h.x, z: h.z, ang: h.ang, path: h.path.slice(), dest: Object.assign({}, h.dest) };
    NET.role = 'host'; SES.ep++; SES.hold = 0; SES.leaderAway = false;
    if (ck && (m === 'play' || (m === 'win' && cm === 'win'))) {
      if (!G.loadState(ck)) { NET.role = 'guest'; SES.ep--; return false; }
      const T = G.S; T.online = true; T.speed = ck.S.speed || 1; T.paused = !!ck.S.paused; if (T.gid === S.gid) Object.assign(T, { tallied: S.tallied, won: S.won });
      if (m === 'play' && cm === 'win') G.continueEndless();
      const me = G.heroes[NET.me];
      if (keep && me && me.ko <= 0) { Object.assign(me, { x: keep.x, z: keep.z, rx: keep.x, rz: keep.z, ang: keep.ang, tAng: keep.ang, rang: keep.ang, path: keep.path, dest: keep.dest }); me.g.position.set(keep.x, 0, keep.z); me.g.rotation.y = keep.ang; }
    } else { S.mirror = false; S.husk = true; }   // a game that's over: nothing left to run, only to start the next one
    sendLead(true); emit('lead', { why });
    return true;
  }
  // Another phone leads now: turn this game into a mirror of theirs, keeping everything where it is meanwhile.
  function stepDown(why) {
    const S = G.S; if (S.mirror || S.mode === 'menu') return;
    const sn = G.snapshot(), ck = G.saveState(), keep = G.heroes.map(h => ({ x: h.x, z: h.z, ang: h.ang, tp: h.tp, path: h.path.slice(), dest: Object.assign({}, h.dest) }));
    NET.role = 'guest'; NET.out.length = 0; Object.assign(SES, { hold: 0, leaderAt: now(), leaderAway: false }); if (ck) SES.ck = ck;
    G.startMirror(S.diffKey, S.rules);
    Object.assign(G.S, { online: true, gid: S.gid, tallied: S.tallied, won: S.won, ended: S.mode === 'over' || S.mode === 'win' ? S.mode : S.ended, savedW: S.wave });
    G.applySnap(sn);
    G.heroes.forEach((h, i) => {
      const k = keep[i]; if (!k || h.ko > 0) return;
      Object.assign(h, { x: k.x, z: k.z, rx: k.x, rz: k.z, ang: k.ang, tAng: k.ang, rang: k.ang, tp: k.tp }); if (i === NET.me) { h.path = k.path; h.dest = k.dest; }
      h.g.position.set(k.x, 0, k.z); h.g.rotation.y = k.ang;
    });
    emit('follow', { why });
  }

  /* ---------- the screen turning off and on ---------- */
  function hide() {
    SES.hiddenAt = now();
    if (!inGame()) return;
    const ck = leading() ? G.saveState() : null; if (ck) G.keepOnline(ck, 1);    // kept here too, to go on later from the room
    if (!linkOpen()) return;
    if (leading()) send({ t: 'away', ep: SES.ep, ck }); else if (following()) send({ t: 'away' });
  }
  function show() {
    const off = SES.hiddenAt ? now() - SES.hiddenAt : 0; SES.hiddenAt = 0; SES.shownAt = now();
    poke();
    if (!inGame()) return;
    // Back after a while: wait a moment for the partner, who may have carried the game on meanwhile
    // (not if their screen was already off: then nobody did).
    if (leading() && off > 1000 && !SES.peerAway) { SES.hold = now() + 8000; SES.holdSaid = false; }
    if (linkOpen()) send({ t: 'back', ep: SES.ep, lead: leading() });
  }
  // The link may have died while the phone slept: try again right away.
  function poke() {
    if (!R.code) return;
    if (R.via === 'srv') { if (!R.ws || now() - R.heard > 7000) srvAgain(); return; }
    if (R.peer) kick(R.peer);
    if (!R.hosting && !(R.conn && R.conn.open)) redial(200);
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) hide(); else show(); });
  addEventListener('pagehide', () => { hide(); if (N.role) N.leave(true); });
  addEventListener('beforeunload', () => { if (N.role) N.leave(true); });

  /* ---------- the follower's orders go to the leader instead of happening here ---------- */
  const isGuest = () => !!G.S.mirror;
  const cmd = c => { send({ t: 'cmd', c }); return true; };
  const real = {}; for (const k of ['buildTower', 'upgrade', 'sell', 'useAbility', 'heroAct', 'startWave', 'continueEndless']) real[k] = G[k];
  G.buildTower = (type, cx, cz, h) => isGuest() ? (G.canBuild(type, cx, cz, h) ? (cmd({ a: 'build', type, cx, cz }), G.sfx('build'), { pending: true }) : null) : real.buildTower(type, cx, cz, h);
  G.upgrade = (t, br) => isGuest() ? (!(t.lv === 2 && br === undefined) && G.upgradeCost(t, br) && G.S.gold >= G.upgradeCost(t, br) ? cmd({ a: 'up', cx: t.cx, cz: t.cz, br }) : false) : real.upgrade(t, br);
  G.sell = t => isGuest() ? cmd({ a: 'sell', cx: t.cx, cz: t.cz }) : real.sell(t);
  G.useAbility = (h, i, x, z) => isGuest() ? (h.cds[i] > 0 || h.ko > 0 ? false : cmd({ a: 'ab', i, x, z })) : real.useAbility(h, i, x, z);
  G.heroAct = h => { if (!isGuest()) return real.heroAct(h); if (h.ko > 0) return false; const { cx, cz } = G.frontCell(h, !!h.sel); return cmd({ a: 'act', cx, cz, sel: h.sel }); };
  G.startWave = () => isGuest() ? cmd({ a: 'wave' }) : real.startWave();
  G.continueEndless = () => isGuest() ? cmd({ a: 'endless' }) : real.continueEndless();
  // the newer orders (mark an enemy, pick a gift, the power of the two, a blockade…): G.XC in game.js
  const realX = G.cmdX; G.cmdX = (n, h, ...p) => isGuest() ? cmd({ a: 'x', n, p }) : realX(n, h, ...p);
  N.cmd = cmd;

  /* ---------- the leader carries out the follower's orders with the follower's hero ---------- */
  const tAt = (cx, cz) => G.world.inb(cx, cz) && G.world.tower[G.world.I(cx, cz)];
  const toastGuest = text => NET.out.push(['u', 'toast', [text, 'bad']]);
  function onCmd(c) {
    if (!c || G.S.mode === 'menu') return;
    const h = G.heroes[1 - NET.me]; if (!h) return;
    NET.cmd = true;
    try {
      if (c.a === 'build') { if (G.S.mode === 'play' && !real.buildTower(c.type, c.cx, c.cz, h)) toastGuest(G.whyNot(c.type, c.cx, c.cz, h)); }
      else if (c.a === 'up') { const t = tAt(c.cx, c.cz); if (!t || !real.upgrade(t, c.br === null ? undefined : c.br)) toastGuest('Falta oro para mejorar'); }
      else if (c.a === 'x') { if (G.S.mode === 'play' && typeof c.n === 'string' && Object.prototype.hasOwnProperty.call(G.XC, c.n)) G.XC[c.n](h, ...(Array.isArray(c.p) ? c.p : [])); }
      else if (c.a === 'sell') { const t = tAt(c.cx, c.cz); if (t) real.sell(t); }
      else if (c.a === 'ab') real.useAbility(h, c.i, c.x === null ? undefined : c.x, c.z === null ? undefined : c.z);
      else if (c.a === 'act') {
        const t = tAt(c.cx, c.cz); h.sel = c.sel || null;
        if (t) { if (t.lv === 2 && t.def.br) NET.out.push(['u', 'branch', [t.cx, t.cz, h.idx]]); else if (!real.upgrade(t)) toastGuest(G.upMsg(t)); }
        else if (!c.sel) toastGuest(h.name + ': elige una torre primero');
        else if (!real.buildTower(c.sel, c.cx, c.cz, h)) toastGuest(G.whyNot(c.sel, c.cx, c.cz, h));
      }
      else if (c.a === 'wave') real.startWave();
      else if (c.a === 'endless') emit('endless');
      else emit('guestCmd', c);
    } finally { NET.cmd = false; }
  }

  /* ---------- every frame ---------- */
  let snapAcc = 0, posAcc = 0, ckAcc = 0;
  N.tick = function (dt) {
    if (!R.code) { NET.out.length = 0; return; }
    const t = now();
    if (leading()) {
      if (document.hidden) { NET.out.length = 0; return; }   // the screen went off: the partner is taking over
      if (SES.hold) {
        if (t < SES.hold) { NET.out.length = 0; if (!SES.holdSaid && t > SES.hold - 7000) { SES.holdSaid = true; emit('holding'); } return; }
        SES.hold = 0;
      }
      if ((ckAcc += dt) >= 2) { ckAcc = 0; const ck = G.saveState(); if (ck) { if (linkOpen()) send({ t: 'ck', ep: SES.ep, ck }); G.keepOnline(ck); } }
      if (!N.connected || !SES.synced) { NET.out.length = 0; return; }
      if ((snapAcc += dt) < 1 / 15) return; snapAcc = 0;
      send({ t: 'snap', ep: SES.ep, s: G.snapshot(), fx: NET.out.splice(0, NET.out.length) });
      return;
    }
    NET.out.length = 0;
    if (!following() || document.hidden) return;
    if (N.connected && SES.synced && (posAcc += dt) >= 1 / 20) { posAcc = 0; const h = G.heroes[NET.me]; if (h) send({ t: 'pos', x: r2(h.x), z: r2(h.z), a: r2(h.ang) }); }
    // The leader went quiet (screen off, phone asleep, connection gone): this phone carries the game on.
    const seen = t - SES.shownAt;
    if (SES.leaderAway ? t - SES.awayAt > 1200 && seen > 1500 : t - SES.leaderAt > 3000 && seen > 5000) takeOver(SES.leaderAway ? 'away' : N.connected ? 'quiet' : 'lost');
  };
})();
