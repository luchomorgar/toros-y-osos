/* Toros y Osos: the room server. A small Cloudflare Worker with two kinds of Durable Objects.
   - Room: one per room code. Passes messages between the two phones, tells each one when the other comes and goes,
     and keeps the game's latest checkpoint, so either phone can pick the game up (even after both were off).
   - Pareja: one per couple code. Keeps the list of games the two have played, for the ranking between them.
   The game works without this server (straight between the browsers); with it, rooms survive a phone going to sleep. */

const json = (d, status = 200, headers = {}) => new Response(JSON.stringify(d), { status, headers: Object.assign({ 'content-type': 'application/json; charset=utf-8' }, headers) });
const allowed = (origin, env) => !origin || (env.ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean).includes(origin);
const cors = origin => origin ? { 'access-control-allow-origin': origin, 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400', vary: 'Origin' } : {};

export default {
  async fetch(req, env) {
    const url = new URL(req.url), origin = req.headers.get('Origin') || '', ok = allowed(origin, env);
    if (req.method === 'OPTIONS') return new Response(null, { status: ok ? 204 : 403, headers: ok ? cors(origin) : {} });
    let m;
    if ((m = url.pathname.match(/^\/room\/([A-Z]{4,12})$/))) {
      if (!ok) return new Response('Origen no permitido', { status: 403 });
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('Aquí se entra con un WebSocket', { status: 426 });
      return env.ROOM.get(env.ROOM.idFromName(m[1])).fetch(req);
    }
    if ((m = url.pathname.match(/^\/pareja\/([a-z0-9]{8,32})$/))) {
      if (!ok) return new Response('Origen no permitido', { status: 403 });
      if (req.method !== 'GET' && req.method !== 'POST') return new Response('Método no permitido', { status: 405 });
      const res = await env.PAREJA.get(env.PAREJA.idFromName(m[1])).fetch(req);
      const h = new Headers(res.headers); for (const [k, v] of Object.entries(cors(origin))) h.set(k, v);
      return new Response(res.body, { status: res.status, headers: h });
    }
    return new Response('Toros y Osos: servidor de salas.', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
  }
};

const OWNER_GRACE = 30 * 1000;            // the room's owner keeps the job this long while away
const IDLE = 20 * 1000;                   // a socket that hasn't beaten its heart this long is taken for dead
const KEEP = 30 * 24 * 3600 * 1000;       // an empty room is forgotten after this long

export class Room {
  constructor(ctx, env) {
    this.ctx = ctx; this.env = env; this.lastCk = 0;
    // The phones' heartbeat gets its answer without waking the room up.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('{"t":"hb"}', '{"t":"hb"}'));
  }
  // The sockets still open, with who they belong to and when they came.
  live(except) { return this.ctx.getWebSockets().filter(w => w !== except && w.readyState === 1).map(w => ({ w, a: w.deserializeAttachment() || {} })); }
  quiet(s) { const t = this.ctx.getWebSocketAutoResponseTimestamp(s.w), last = Math.max(t ? t.getTime() : 0, s.a.at || 0, s.a.seen || 0); return Date.now() - last > IDLE; }
  async fetch(req) {
    const url = new URL(req.url), cid = (url.searchParams.get('cid') || '').replace(/[^a-z0-9]/gi, '').slice(0, 24), own = +url.searchParams.get('own') || 0;
    if (!cid) return new Response('Falta cid', { status: 400 });
    const st = this.ctx.storage, [client, server] = Object.values(new WebSocketPair());
    const refuse = t => { server.accept(); server.send(JSON.stringify({ t })); server.close(4000, t); return new Response(null, { status: 101, webSocket: client }); };
    // The same phone coming back replaces its old socket; a dead socket gives its place up; a third phone can't come in.
    let owner = await st.get('owner');
    for (const s of this.live()) if (s.a.cid === cid) { try { s.w.close(4001, 'otra conexión'); } catch (e) { } }
    let others = this.live().filter(s => s.a.cid !== cid);
    for (const s of others) if (this.quiet(s)) {
      try { s.w.close(4002, 'sin latido'); } catch (e) { }
      if (s.a.cid === owner && !(await st.get('ownerLeft'))) await st.put('ownerLeft', Date.now());
    }
    others = this.live().filter(s => s.a.cid !== cid);
    if (own === 1) {
      if (owner && owner !== cid && others.length) return refuse('taken');     // that code is being used: the phone picks another
      if (owner !== cid) { await st.deleteAll(); owner = cid; await st.put({ owner, born: Date.now() }); }
    } else if (!owner) {
      if (own !== 2) return refuse('nope');                                     // nobody ever opened this room
      owner = cid; await st.put({ owner, born: Date.now() });
    } else if (own === 2 && owner !== cid && !others.length) {
      owner = cid; await st.put('owner', owner); await st.delete('ownerLeft');  // the couple's room, empty: the first one in runs it
    }
    if (new Set(others.map(s => s.a.cid)).size >= 2) return refuse('full');
    this.ctx.acceptWebSocket(server, [cid]);
    server.serializeAttachment({ cid, at: Date.now() });
    // The owner chooses the map in the room. If the owner has been gone a while, the job passes on;
    // if not yet, the room wakes up when the wait is over.
    let wake = 0;
    if (owner === cid) await st.delete('ownerLeft');
    else if (!others.some(s => s.a.cid === owner)) {
      const left = (await st.get('ownerLeft')) || 0;
      if (left && Date.now() - left > OWNER_GRACE) { owner = others.length ? others[0].a.cid : cid; await st.put('owner', owner); await st.delete('ownerLeft'); }
      else if (left) wake = left + OWNER_GRACE + 1000;
    }
    const ck = await st.get('ck');
    server.send(JSON.stringify({ t: 'room', owner: owner === cid, peer: others.length > 0, ck: ck || null }));
    for (const s of others) { try { s.w.send(JSON.stringify({ t: 'peer', on: true, owner: s.a.cid === owner })); } catch (e) { } }
    await st.put('seen', Date.now());
    if (wake) await st.setAlarm(wake); else await st.deleteAlarm();
    return new Response(null, { status: 101, webSocket: client });
  }
  async webSocketMessage(ws, msg) {
    if (typeof msg !== 'string' || msg.length > 200000) return;
    for (const s of this.live(ws)) { try { s.w.send(msg); } catch (e) { } }
    // Keep the latest checkpoint: when a game starts, when the leader's screen goes off, and every 10 s meanwhile.
    const t = msg.slice(0, 16);
    if (t.startsWith('{"t":"bye"')) { try { ws.serializeAttachment(Object.assign({}, ws.deserializeAttachment() || {}, { bye: 1 })); } catch (e) { } return; }
    if (t.startsWith('{"t":"ck"') || t.startsWith('{"t":"away"') || t.startsWith('{"t":"start"')) {
      const now = Date.now(); if (t.startsWith('{"t":"ck"') && now - this.lastCk < 10000) return;
      let d; try { d = JSON.parse(msg); } catch (e) { return; }
      if (!d.ck) return;
      this.lastCk = now; await this.ctx.storage.put('ck', { at: now, ep: d.ep || 0, ck: d.ck });
    }
  }
  async webSocketClose(ws) { try { ws.close(1000, 'adiós'); } catch (e) { } await this.gone(ws); }
  async webSocketError(ws) { await this.gone(ws); }
  async gone(ws) {
    const a = ws.deserializeAttachment() || {}, st = this.ctx.storage, rest = this.live(ws);
    if (rest.some(s => s.a.cid === a.cid)) return;                              // it was replaced by a newer socket of the same phone
    for (const s of rest) { try { s.w.send(JSON.stringify({ t: 'peer', on: false })); } catch (e) { } }
    const owner = await st.get('owner');
    if (a.cid && a.cid === owner) {
      // An owner who said goodbye hands the room over at once; one who just vanished gets a while to come back.
      if (a.bye && rest.length) { const next = rest[0].a.cid; await st.put('owner', next); await st.delete('ownerLeft'); for (const s of rest) { try { s.w.send(JSON.stringify({ t: 'owner', owner: s.a.cid === next })); } catch (e) { } } }
      else await st.put('ownerLeft', Date.now());
    }
    await st.put('seen', Date.now());
    // Wake up later: to pass the owner's job on, or to forget an empty room.
    await st.setAlarm(Date.now() + (rest.length ? OWNER_GRACE + 1000 : KEEP));
  }
  async alarm() {
    const st = this.ctx.storage, rest = this.live();
    if (!rest.length) { const seen = (await st.get('seen')) || 0; if (Date.now() - seen >= KEEP - 60000) await st.deleteAll(); else await st.setAlarm(seen + KEEP); return; }
    const owner = await st.get('owner'), left = (await st.get('ownerLeft')) || 0;
    if (rest.some(s => s.a.cid === owner) || !left) return;
    if (Date.now() - left < OWNER_GRACE) { await st.setAlarm(left + OWNER_GRACE + 1000); return; }
    const next = rest[0].a.cid; await st.put('owner', next); await st.delete('ownerLeft');
    for (const s of rest) { try { s.w.send(JSON.stringify({ t: 'owner', owner: s.a.cid === next })); } catch (e) { } }
  }
}

// The games a couple has played (both phones send theirs here), for the ranking between them.
export class Pareja {
  constructor(ctx) {
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS games (id TEXT PRIMARY KEY, at INTEGER, data TEXT)');
  }
  async fetch(req) {
    if (req.method === 'POST') {
      let body; try { body = await req.json(); } catch (e) { return json({ ok: false }, 400); }
      let n = 0;
      for (const g of Array.isArray(body && body.games) ? body.games.slice(0, 300) : []) {
        if (!g || typeof g.id !== 'string' || !/^[a-z0-9-]{4,40}$/.test(g.id)) continue;
        const data = JSON.stringify(g); if (data.length > 3000) continue;
        n += this.sql.exec('INSERT OR IGNORE INTO games (id, at, data) VALUES (?, ?, ?)', g.id, Math.floor(+g.at) || Date.now(), data).rowsWritten;
      }
      this.sql.exec('DELETE FROM games WHERE id NOT IN (SELECT id FROM games ORDER BY at DESC LIMIT 2000)');
      return json({ ok: true, n });
    }
    const games = this.sql.exec('SELECT data FROM games ORDER BY at DESC LIMIT 1000').toArray().map(r => JSON.parse(r.data));
    return json({ ok: true, games });
  }
}
