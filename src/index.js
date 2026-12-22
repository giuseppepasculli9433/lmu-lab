// LMU Lab - server (Cloudflare Workers + un Durable Object con SQLite)
//
// Niente squadre, nomi o PIN. L'ingegnere apre il sito e riceve un codice (es. K7M-42X);
// i piloti lo scrivono nel programma sul PC e da lì chi ha il codice li vede in diretta.
// Un solo Durable Object ("Hub") tiene tutto: codici, piloti, giri e il canale in diretta.
// Un solo oggetto significa anche un solo "tempo di calcolo" da contare: resta dentro
// i limiti gratuiti anche se acceso 24 ore su 24.

import { DurableObject } from "cloudflare:workers";

const VERSION = "4.4";
const DAY_BUDGET = 100000; // richieste gratuite al giorno (Durable Objects, piano Free)
const MAX_GARAGES = 1000; // codici attivi al massimo
const TRACE_KEEP = 150; // giri con traccia conservati per pilota (oltre ai migliori)
const MAX_TRACE = 400000; // byte

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/ws/")) {
      const hub = env.HUB.get(env.HUB.idFromName("team"));
      return hub.fetch(request);
    }
    return env.ASSETS.fetch(request);
  },
};

// ---------------------------------------------------------------------------
const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
const fail = (status, msg) => json({ error: msg }, status);

const hex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
const randomHex = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
const dayKey = () => new Date().toISOString().slice(0, 10);
const cleanName = (s) => String(s || "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 32);
const num = (v) => (typeof v === "number" && isFinite(v) ? v : null);

// codice: 6 caratteri senza 0, O, 1, I, L, così si legge e si detta senza errori
const CODE_ALPHA = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const normCode = (s) => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const fmtCode = (c) => c.slice(0, 3) + "-" + c.slice(3);
function newCode() {
  let c = "";
  while (c.length < 6) {
    for (const b of crypto.getRandomValues(new Uint8Array(12))) {
      if (b < 248 && c.length < 6) c += CODE_ALPHA[b % 31]; // 248 = 31 * 8: nessuna lettera più probabile delle altre
    }
  }
  return c;
}

const BAD_CODE = "Codice sbagliato: controlla di averlo scritto bene.";
const TOO_MANY = "Troppi tentativi: riprova tra qualche minuto.";

// ---------------------------------------------------------------------------
export class Hub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.live = new Map(); // pilota -> { s, q, stand, ts, n }
    this.names = new Map(); // pilota -> nome (per non riscriverlo a ogni messaggio)
    this.fails = new Map(); // indirizzo -> { n, t, until } codici sbagliati
    this.made = new Map(); // indirizzo -> { n, t } codici creati
    this.radioAt = new Map(); // pilota -> ultimo messaggio radio
    this.radioG = new Map(); // codice -> { n, t } messaggi nell'ultimo minuto
    this.radioSeq = 0;
    this.usage = { day: dayKey(), n: 0, savedAt: 0, savedN: 0 };
    this.interval = 1000;
    this.hmacKey = null;
    ctx.blockConcurrencyWhile(async () => {
      this.migrate();
      const row = this.sql.exec("SELECT n FROM usage WHERE day=?", this.usage.day).toArray()[0];
      if (row) this.usage.n = this.usage.savedN = row.n;
      this.interval = this.computeInterval();
    });
    try {
      ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
    } catch (_) {}
  }

  migrate() {
    this.sql.exec("CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT)");
    if (+(this.meta("schema") || 0) < 4) {
      // dalla versione 4 niente squadre, nomi e PIN: si riparte puliti (i giri di prova non servono)
      for (const t of ["drivers", "sessions", "laps", "traces"]) this.sql.exec(`DROP TABLE IF EXISTS ${t}`);
      this.sql.exec("DELETE FROM meta WHERE k IN ('team','fast')");
    }
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS garages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        code_hash TEXT NOT NULL UNIQUE, owner_hash TEXT NOT NULL,
        created INTEGER NOT NULL, used INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS pilots (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        garage_id INTEGER NOT NULL, name TEXT NOT NULL,
        agent_key TEXT NOT NULL UNIQUE,
        created INTEGER NOT NULL, last_seen INTEGER DEFAULT 0);
      CREATE INDEX IF NOT EXISTS pilots_g ON pilots(garage_id);
      CREATE TABLE IF NOT EXISTS sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        pilot_id INTEGER NOT NULL, sid TEXT NOT NULL,
        started INTEGER NOT NULL, track TEXT, car TEXT, cls TEXT, stype INTEGER,
        laps INTEGER DEFAULT 0, best REAL);
      CREATE UNIQUE INDEX IF NOT EXISTS sess_u ON sessions(pilot_id, sid);
      CREATE TABLE IF NOT EXISTS laps (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        pilot_id INTEGER NOT NULL, session_id INTEGER NOT NULL, lap INTEGER,
        time REAL, s1 REAL, s2 REAL, fuel REAL, ve REAL,
        wear TEXT, tyre TEXT, press TEXT, vmax REAL,
        invalid INTEGER DEFAULT 0, pit INTEGER DEFAULT 0,
        fuel_left REAL, ve_left REAL, place INTEGER, track_temp REAL, rain REAL,
        track TEXT, car TEXT, cls TEXT, ts INTEGER NOT NULL);
      CREATE UNIQUE INDEX IF NOT EXISTS laps_u ON laps(session_id, lap);
      CREATE INDEX IF NOT EXISTS laps_pilot ON laps(pilot_id, id);
      CREATE TABLE IF NOT EXISTS traces (lap_id INTEGER PRIMARY KEY, data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS usage (day TEXT PRIMARY KEY, n INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS tracks (name TEXT PRIMARY KEY, len REAL NOT NULL, data TEXT NOT NULL, updated INTEGER NOT NULL);
    `);
    this.setMeta("schema", 4);
    if (!this.meta("secret")) this.setMeta("secret", randomHex(32));
  }

  meta(k) {
    const r = this.sql.exec("SELECT v FROM meta WHERE k=?", k).toArray()[0];
    return r ? r.v : null;
  }
  setMeta(k, v) {
    this.sql.exec("INSERT INTO meta(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v", k, String(v));
  }

  // --- conteggio richieste e autoregolazione --------------------------------
  tick() {
    const d = dayKey();
    if (d !== this.usage.day) {
      this.usage = { day: d, n: 0, savedAt: 0, savedN: 0 };
      this.updateInterval();
    }
    this.usage.n++;
    const now = Date.now();
    if (now - this.usage.savedAt > 60000 && this.usage.n !== this.usage.savedN) {
      this.usage.savedAt = now;
      this.usage.savedN = this.usage.n;
      this.sql.exec(
        "INSERT INTO usage(day,n) VALUES(?,?) ON CONFLICT(day) DO UPDATE SET n=excluded.n",
        this.usage.day, this.usage.n);
      this.sql.exec("DELETE FROM usage WHERE day < ?", new Date(now - 40 * 86400000).toISOString().slice(0, 10));
      this.updateInterval();
    } else if (this.usage.n % 500 === 0) {
      this.updateInterval();
    }
  }

  computeInterval() {
    const n = this.usage.n;
    if (n < 0.55 * DAY_BUDGET) return 1000;
    if (n < 0.75 * DAY_BUDGET) return 2000;
    if (n < 0.9 * DAY_BUDGET) return 5000;
    return 15000;
  }

  updateInterval() {
    const ms = this.computeInterval();
    if (ms === this.interval) return;
    this.interval = ms;
    for (const ws of this.ctx.getWebSockets("agent")) this.sendRate(ws);
  }

  // ogni quanto manda il programma di un pilota: se qualcuno lo guarda 4 volte al secondo
  // (meno se il budget del giorno si consuma), se no ogni 5 secondi. I programmi vecchi seguono il ritmo di prima.
  agentRate(pid, v, except) {
    if (!(v >= 2)) return this.interval;
    const watched = this.ctx.getWebSockets("v:" + pid).some((x) => x !== except);
    if (!watched) return Math.max(5000, this.interval);
    const n = this.usage.n;
    if (n < 0.35 * DAY_BUDGET) return 250;
    if (n < 0.5 * DAY_BUDGET) return 500;
    return this.interval;
  }
  sendRate(ws, except) {
    const att = ws.deserializeAttachment() || {};
    if (att.role !== "agent") return;
    const ms = this.agentRate(att.pid, att.v, except);
    if (att.ms === ms) return;
    att.ms = ms;
    ws.serializeAttachment(att);
    try { ws.send(JSON.stringify({ t: "rate", ms })); } catch (_) {}
  }
  watchChanged(pid, except) {
    for (const ws of this.ctx.getWebSockets("a:" + pid)) this.sendRate(ws, except);
  }

  // --- codici ---------------------------------------------------------------
  async key() {
    if (!this.hmacKey) {
      const raw = Uint8Array.from(this.meta("secret").match(/../g).map((h) => parseInt(h, 16)));
      this.hmacKey = await crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    }
    return this.hmacKey;
  }
  async mac(s) {
    return hex(await crypto.subtle.sign("HMAC", await this.key(), new TextEncoder().encode(s)));
  }
  // nuovo codice per un garage: quello vecchio smette di valere (i PC già collegati restano collegati)
  async freshCode() {
    for (let i = 0; i < 20; i++) {
      const c = newCode(), h = await this.mac("code:" + c);
      if (!this.sql.exec("SELECT 1 FROM garages WHERE code_hash=?", h).toArray()[0]) return { c, h };
    }
    throw new Error("codice non creato, riprova");
  }
  // trova il garage dal codice; i codici sbagliati hanno un limite:
  // 8 errori per indirizzo in 10 minuti, 60 errori in tutto al minuto
  async garage(req, code) {
    const now = Date.now(), ip = req.headers.get("cf-connecting-ip") || "?";
    if (this.fails.size > 2000) for (const [k, v] of this.fails) if (!(v.until > now) && now - (v.t || 0) > 600000) this.fails.delete(k);
    const fk = "ip:" + ip, f = this.fails.get(fk), g = this.fails.get("*");
    if ((f && f.until > now) || (g && g.until > now)) return { err: fail(429, TOO_MANY) };
    const c = normCode(code);
    const row = c.length === 6 ? this.sql.exec("SELECT * FROM garages WHERE code_hash=?", await this.mac("code:" + c)).toArray()[0] : null;
    if (!row) {
      const fr = f && now - f.t < 600000, gr = g && now - g.t < 60000;
      const n = (fr ? f.n : 0) + 1, gn = (gr ? g.n : 0) + 1;
      this.fails.set(fk, { n, t: fr ? f.t : now, until: n >= 8 ? now + 10 * 60000 : 0 });
      this.fails.set("*", { n: gn, t: gr ? g.t : now, until: gn >= 60 ? now + 60000 : 0 });
      return { err: fail(401, BAD_CODE) };
    }
    return { g: row };
  }
  async isOwner(g, owner) {
    return !!owner && (await this.mac("owner:" + owner)) === g.owner_hash;
  }

  pilotOut(p) {
    return { id: p.id, name: p.name, online: this.ctx.getWebSockets("a:" + p.id).length > 0, lastSeen: p.last_seen, live: this.summary(p.id) };
  }
  pilots(gid) {
    return this.sql.exec("SELECT id,name,last_seen FROM pilots WHERE garage_id=? ORDER BY name, id", gid).toArray().map((p) => this.pilotOut(p));
  }

  // --- HTTP -----------------------------------------------------------------
  async fetch(req) {
    const url = new URL(req.url);
    const p = url.pathname;
    const m = req.method;
    this.tick();
    try {
      if (p === "/ws/agent") return this.wsAgent(req, url);
      if (p === "/ws/view") return await this.wsView(req, url);
      if (p === "/api/status") return json({ app: "lmulab", version: VERSION });
      let b = {};
      if (m === "POST" || m === "DELETE") { try { b = await req.json(); } catch (_) {} }

      // l'ingegnere crea il suo codice
      if (p === "/api/garage" && m === "POST") return await this.createGarage(req);

      // tutto il resto chiede il codice (percorsi sconosciuti o senza codice non contano come tentativi)
      if (!/^\/api\/(garage\/open|garage\/code|pilots|pilots\/\d+|pilot\/join|laps|trace|track|radio)$/.test(p)) return fail(404, "Percorso sconosciuto.");
      const code = b.code || url.searchParams.get("c");
      if (!normCode(code)) return fail(401, BAD_CODE);
      const { g, err } = await this.garage(req, code);
      if (err) return err;
      let mt;

      if (p === "/api/garage/open" && m === "POST") {
        this.sql.exec("UPDATE garages SET used=? WHERE id=?", Date.now(), g.id);
        return json({ code: fmtCode(normCode(code)), owner: await this.isOwner(g, b.owner), pilots: this.pilots(g.id) });
      }
      if (p === "/api/pilots" && (m === "GET" || m === "POST")) return json(this.pilots(g.id));
      if (p === "/api/garage/code" && m === "POST") {
        if (!(await this.isOwner(g, b.owner))) return fail(403, "Solo l'ingegnere che ha creato il codice.");
        const { c, h } = await this.freshCode();
        this.sql.exec("UPDATE garages SET code_hash=?, used=? WHERE id=?", h, Date.now(), g.id);
        // chi guardava con il codice vecchio deve scrivere quello nuovo
        for (const ws of this.ctx.getWebSockets("g:" + g.id)) { try { ws.close(4002, "codice cambiato"); } catch (_) {} }
        for (const ws of this.ctx.getWebSockets("gv:" + g.id)) { try { ws.close(4002, "codice cambiato"); } catch (_) {} }
        return json({ code: fmtCode(c) });
      }
      if ((mt = p.match(/^\/api\/pilots\/(\d+)$/)) && m === "DELETE") {
        if (!(await this.isOwner(g, b.owner))) return fail(403, "Solo l'ingegnere che ha creato il codice.");
        return this.removePilot(+mt[1], g.id);
      }
      if (p === "/api/pilot/join" && m === "POST") return await this.joinPilot(b, g, url);
      if (p === "/api/laps") {
        const pid = +(b.p || url.searchParams.get("p"));
        if (!this.sql.exec("SELECT 1 FROM pilots WHERE id=? AND garage_id=?", pid, g.id).toArray()[0]) return fail(404, "Pilota non trovato.");
        const rows = this.sql.exec(
          "SELECT l.*, (SELECT 1 FROM traces t WHERE t.lap_id=l.id) AS has_trace FROM laps l WHERE pilot_id=? ORDER BY id DESC LIMIT 300", pid).toArray();
        return json(rows.map(lapOut));
      }
      if (p === "/api/trace") {
        const lap = this.sql.exec("SELECT l.* FROM laps l JOIN pilots p ON p.id=l.pilot_id WHERE l.id=? AND p.garage_id=?", +b.id, g.id).toArray()[0];
        if (!lap) return fail(404, "Giro non trovato.");
        const t = this.sql.exec("SELECT data FROM traces WHERE lap_id=?", lap.id).toArray()[0];
        if (!t) return fail(404, "Traccia non disponibile per questo giro.");
        return json({ lap: lapOut(lap), data: t.data });
      }
      if (p === "/api/radio" && m === "POST") return this.radio(b, g);
      if (p === "/api/track") {
        const t = this.sql.exec("SELECT name, len, data FROM tracks WHERE name=?", String(b.name || "")).toArray()[0];
        if (!t) return fail(404, "Pista non ancora disegnata.");
        return json({ name: t.name, len: t.len, ...JSON.parse(t.data) });
      }
      return fail(404, "Percorso sconosciuto.");
    } catch (e) {
      return fail(500, "Errore del server: " + (e && e.message ? e.message : e));
    }
  }

  // radio: chi ha il codice manda un messaggio breve al programma di un pilota, che lo legge a voce
  radio(b, g) {
    const pid = +b.p;
    if (!this.sql.exec("SELECT 1 FROM pilots WHERE id=? AND garage_id=?", pid, g.id).toArray()[0]) return fail(404, "Pilota non trovato.");
    const text = String(b.text || "").replace(/[<>`\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, " ").replace(/\s+/g, " ").trim().slice(0, 140);
    if (!text) return fail(400, "Scrivi il messaggio.");
    // al massimo un messaggio ogni 1,5 secondi per pilota e 30 al minuto per codice
    const now = Date.now(), last = this.radioAt.get(pid) || 0, k = this.radioG.get(g.id);
    if (now - last < 1500) return fail(429, "Un attimo: un messaggio alla volta.");
    const fresh = k && now - k.t < 60000;
    if (fresh && k.n >= 30) return fail(429, "Troppi messaggi: aspetta un minuto.");
    const agents = this.ctx.getWebSockets("a:" + pid);
    if (!agents.length) return fail(409, "Il programma del pilota non è acceso.");
    this.radioAt.set(pid, now);
    this.radioG.set(g.id, { n: (fresh ? k.n : 0) + 1, t: fresh ? k.t : now });
    const id = ++this.radioSeq, msg = JSON.stringify({ t: "radio", id, text, lang: b.lang === "en" ? "en" : "it" });
    for (const ws of agents) { try { ws.send(msg); } catch (_) {} }
    // chi guarda lo stesso pilota vede il messaggio partire
    this.broadcast(pid, g.id, { t: "radio", d: pid, id, text, ts: now }, false);
    return json({ ok: true, id });
  }

  async createGarage(req) {
    const now = Date.now(), ip = req.headers.get("cf-connecting-ip") || "?";
    const k = this.made.get(ip);
    const recent = k && now - k.t < 3600000;
    if (recent && k.n >= 10) return fail(429, TOO_MANY);
    this.made.set(ip, { n: (recent ? k.n : 0) + 1, t: recent ? k.t : now });
    if (this.made.size > 2000) for (const [ip2, v] of this.made) if (now - v.t > 3600000) this.made.delete(ip2);
    const count = this.sql.exec("SELECT COUNT(*) AS n FROM garages").toArray()[0].n;
    if (count >= MAX_GARAGES) {
      // fa spazio togliendo i codici non usati da 60 giorni
      for (const old of this.sql.exec("SELECT id FROM garages WHERE used < ? ORDER BY used LIMIT 50", now - 60 * 86400000).toArray()) this.dropGarage(old.id);
      if (this.sql.exec("SELECT COUNT(*) AS n FROM garages").toArray()[0].n >= MAX_GARAGES) return fail(503, "Troppi codici attivi sul server: riprova più tardi.");
    }
    const { c, h } = await this.freshCode();
    const owner = randomHex(24);
    this.sql.exec("INSERT INTO garages(code_hash, owner_hash, created, used) VALUES(?,?,?,?)", h, await this.mac("owner:" + owner), now, now);
    return json({ code: fmtCode(c), owner, pilots: [] });
  }

  async joinPilot(b, g, url) {
    // lo stesso PC che si ricollega allo stesso codice tiene il suo posto
    const prev = typeof b.prev === "string" && b.prev ? this.sql.exec("SELECT * FROM pilots WHERE agent_key=?", b.prev).toArray()[0] : null;
    if (prev && prev.garage_id === g.id) return json({ key: prev.agent_key, name: prev.name, id: prev.id, server: url.origin });
    if (this.sql.exec("SELECT COUNT(*) AS n FROM pilots WHERE garage_id=?", g.id).toArray()[0].n >= 60) return fail(409, "Troppi piloti con questo codice.");
    const name = cleanName(b.name) || "Pilota";
    const key = randomHex(18);
    this.sql.exec("INSERT INTO pilots(garage_id, name, agent_key, created) VALUES(?,?,?,?)", g.id, name, key, Date.now());
    const p = this.sql.exec("SELECT id FROM pilots WHERE agent_key=?", key).toArray()[0];
    this.sql.exec("UPDATE garages SET used=? WHERE id=?", Date.now(), g.id);
    this.broadcastGarage(g.id, { t: "pilots", pilots: this.pilots(g.id) });
    return json({ key, name, id: p.id, server: url.origin });
  }

  removePilot(pid, gid) {
    if (!this.sql.exec("SELECT 1 FROM pilots WHERE id=? AND garage_id=?", pid, gid).toArray()[0]) return fail(404, "Pilota non trovato.");
    this.dropPilot(pid);
    this.broadcastGarage(gid, { t: "pilots", pilots: this.pilots(gid) });
    return json({ ok: true });
  }
  dropPilot(pid) {
    this.sql.exec("DELETE FROM traces WHERE lap_id IN (SELECT id FROM laps WHERE pilot_id=?)", pid);
    this.sql.exec("DELETE FROM laps WHERE pilot_id=?", pid);
    this.sql.exec("DELETE FROM sessions WHERE pilot_id=?", pid);
    this.sql.exec("DELETE FROM pilots WHERE id=?", pid);
    for (const ws of this.ctx.getWebSockets("a:" + pid)) { try { ws.close(4001, "pilota tolto"); } catch (_) {} }
    this.live.delete(pid);
    this.names.delete(pid);
  }
  dropGarage(gid) {
    for (const p of this.sql.exec("SELECT id FROM pilots WHERE garage_id=?", gid).toArray()) this.dropPilot(p.id);
    this.sql.exec("DELETE FROM garages WHERE id=?", gid);
  }

  summary(pid) {
    const l = this.live.get(pid);
    if (!l || Date.now() - l.ts > 20000 || !l.s) return null;
    const s = l.s;
    return { track: s.track, car: s.car, cls: s.cls, lap: s.lap, place: s.place, last: s.last, best: s.best,
             session: s.sessionName, connected: !!s.connected, ts: l.ts };
  }

  // --- WebSocket ------------------------------------------------------------
  wsAgent(req, url) {
    if (req.headers.get("upgrade") !== "websocket") return fail(426, "Serve una connessione WebSocket.");
    const key = url.searchParams.get("key") || "";
    const p = key && this.sql.exec("SELECT id,name,garage_id FROM pilots WHERE agent_key=?", key).toArray()[0];
    if (!p) return fail(403, "Collegamento non valido: scrivi di nuovo il codice dell'ingegnere.");
    // una sola connessione per pilota: la nuova sostituisce la vecchia
    for (const old of this.ctx.getWebSockets("a:" + p.id)) { try { old.close(4000, "sostituita"); } catch (_) {} }
    const pair = new WebSocketPair();
    const v = +(url.searchParams.get("v") || 0) || 0, ms = this.agentRate(p.id, v);
    this.ctx.acceptWebSocket(pair[1], ["agent", "a:" + p.id]);
    pair[1].serializeAttachment({ role: "agent", pid: p.id, gid: p.garage_id, v, ms });
    pair[1].send(JSON.stringify({ t: "hello", driver: { id: p.id, name: p.name }, ms }));
    this.sql.exec("UPDATE pilots SET last_seen=? WHERE id=?", Date.now(), p.id);
    this.names.set(p.id, p.name);
    this.broadcast(p.id, p.garage_id, { t: "agent", d: p.id, on: true }, true);
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  async wsView(req, url) {
    if (req.headers.get("upgrade") !== "websocket") return fail(426, "Serve una connessione WebSocket.");
    const { g, err } = await this.garage(req, url.searchParams.get("c"));
    if (err) return err;
    const q = url.searchParams.get("p") || "all";
    const all = q === "all";
    const pid = all ? 0 : +q;
    if (!all && !this.sql.exec("SELECT 1 FROM pilots WHERE id=? AND garage_id=?", pid, g.id).toArray()[0]) return fail(404, "Pilota non trovato.");
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1], all ? ["view", "g:" + g.id] : ["view", "v:" + pid, "gv:" + g.id]);
    pair[1].serializeAttachment({ role: "view", pid, gid: g.id });
    if (all) {
      pair[1].send(JSON.stringify({ t: "pilots", pilots: this.pilots(g.id) }));
    } else {
      const l = this.live.get(pid);
      const agents = this.ctx.getWebSockets("a:" + pid), online = agents.length > 0;
      const fresh = l && Date.now() - l.ts < 20000;
      // chi guarda adesso: il programma del pilota passa al ritmo veloce
      this.watchChanged(pid);
      const ms = online ? (agents[0].deserializeAttachment() || {}).ms || this.interval : this.interval;
      pair[1].send(JSON.stringify({ t: "hello", d: pid, online, s: fresh ? l.s : null, stand: l ? l.stand : null, c: fresh ? l.c : null, ms }));
    }
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  broadcast(pid, gid, obj, alsoGarage) {
    const msg = JSON.stringify(obj);
    for (const ws of this.ctx.getWebSockets("v:" + pid)) { try { ws.send(msg); } catch (_) {} }
    if (alsoGarage) for (const ws of this.ctx.getWebSockets("g:" + gid)) { try { ws.send(msg); } catch (_) {} }
  }
  broadcastGarage(gid, obj) {
    const msg = JSON.stringify(obj);
    for (const ws of this.ctx.getWebSockets("g:" + gid)) { try { ws.send(msg); } catch (_) {} }
  }

  async webSocketMessage(ws, raw) {
    this.tick();
    const att = ws.deserializeAttachment() || {};
    if (typeof raw !== "string") return;
    if (raw === "ping") { ws.send("pong"); return; }
    let m;
    try { m = JSON.parse(raw); } catch (_) { return; }
    if (att.role !== "agent") return; // chi guarda non invia dati
    const pid = att.pid, gid = att.gid;
    if (m.t === "radio_ok") {
      // il programma ha ricevuto il messaggio dell'ingegnere
      this.broadcast(pid, gid, { t: "radio_ok", d: pid, id: +m.id || 0 }, false);
      return;
    }
    if (m.t === "live") {
      // due tipi di messaggio: completo (con lo stato "s") e veloce (solo i campioni "q", quando qualcuno guarda)
      const cur = this.live.get(pid) || {}, full = !!m.s;
      const entry = { s: full ? m.s : cur.s || null, q: m.q || null, stand: m.stand || cur.stand || null, c: Array.isArray(m.c) ? m.c : cur.c || null, ts: Date.now(), n: (cur.n || 0) + (full ? 1 : 0) };
      this.live.set(pid, entry);
      const out = { t: "live", d: pid, q: entry.q, ts: entry.ts, ms: att.ms || this.interval };
      if (full) out.s = m.s;
      if (Array.isArray(m.c)) out.c = m.c;
      if (m.stand) {
        out.stand = m.stand;
        this.nameFromGame(pid, gid, m.stand);
      }
      this.broadcast(pid, gid, out, false);
      if (full && entry.n % 5 === 1) this.broadcastGarage(gid, { t: "sum", d: pid, live: this.summary(pid) });
      return;
    }
    if (m.t === "track") {
      // la forma della pista disegnata dal programma con le posizioni delle auto: serve a tutti
      const name = String(m.name || "").slice(0, 80), len = num(m.len), step = Math.min(50, Math.max(1, num(m.step) || 10));
      const n = Array.isArray(m.p) ? m.p.length / 3 : 0;
      // un punto ogni "step" metri lungo tutto il giro: niente disegni troppo grandi o che non tornano con la lunghezza
      if (name && len > 300 && len < 40000 && n >= 30 && n === Math.floor(n) && m.p.length <= 30000 && n * step >= len * 0.8 && n * step <= len * 1.2 + step) {
        const data = JSON.stringify({ step, p: m.p.map((v) => (typeof v === "number" && isFinite(v) ? Math.max(-1e7, Math.min(1e7, Math.round(v))) : 0)) });
        this.sql.exec("INSERT INTO tracks(name,len,data,updated) VALUES(?,?,?,?) ON CONFLICT(name) DO UPDATE SET len=excluded.len, data=excluded.data, updated=excluded.updated",
          name, len, data, Date.now());
        // al massimo 500 piste salvate: via quelle aggiornate da più tempo
        this.sql.exec("DELETE FROM tracks WHERE name NOT IN (SELECT name FROM tracks ORDER BY updated DESC LIMIT 500)");
        this.broadcast(pid, gid, { t: "track", d: pid, name }, true);
      }
      return;
    }
    if (m.t === "lap") {
      const id = this.saveLap(pid, m);
      ws.send(JSON.stringify({ t: "ack", uid: m.uid, id }));
      if (id) this.broadcast(pid, gid, { t: "lap", d: pid, id }, true);
      return;
    }
    if (m.t === "bye") {
      this.live.delete(pid);
      this.broadcast(pid, gid, { t: "agent", d: pid, on: false }, true);
    }
  }

  // il nome del pilota lo prende dal gioco (la sua riga in classifica)
  nameFromGame(pid, gid, stand) {
    if (!Array.isArray(stand)) return;
    const me = stand.find((r) => r && r.me);
    const name = me ? cleanName(me.name) : "";
    if (!name || this.names.get(pid) === name) return;
    this.names.set(pid, name);
    this.sql.exec("UPDATE pilots SET name=? WHERE id=?", name, pid);
    this.broadcastGarage(gid, { t: "name", d: pid, name });
  }

  async webSocketClose(ws, code, reason) {
    const att = ws.deserializeAttachment() || {};
    // non guarda più nessuno: il programma torna al ritmo lento
    if (att.role === "view" && att.pid) this.watchChanged(att.pid, ws);
    if (att.role === "agent") {
      const still = this.ctx.getWebSockets("a:" + att.pid).filter((x) => x !== ws).length;
      if (!still) {
        this.live.delete(att.pid);
        this.sql.exec("UPDATE pilots SET last_seen=? WHERE id=?", Date.now(), att.pid);
        this.broadcast(att.pid, att.gid, { t: "agent", d: att.pid, on: false }, true);
      }
    }
    try { ws.close(code, reason); } catch (_) {}
  }

  async webSocketError(ws) {
    await this.webSocketClose(ws, 1011, "errore");
  }

  saveLap(pid, m) {
    const L = m.lap || {};
    const sid = String(m.sid || "").slice(0, 64);
    if (!sid || typeof L.lap !== "number") return 0;
    const track = String(m.track || "").slice(0, 80);
    const car = String(m.car || "").slice(0, 80);
    const cls = String(m.cls || "").slice(0, 40);
    this.sql.exec(
      "INSERT INTO sessions(pilot_id,sid,started,track,car,cls,stype) VALUES(?,?,?,?,?,?,?) ON CONFLICT(pilot_id,sid) DO NOTHING",
      pid, sid, num(m.started) || Date.now(), track, car, cls, num(m.stype));
    const sess = this.sql.exec("SELECT id,best FROM sessions WHERE pilot_id=? AND sid=?", pid, sid).toArray()[0];
    const exists = this.sql.exec("SELECT id FROM laps WHERE session_id=? AND lap=?", sess.id, L.lap).toArray()[0];
    if (exists) return exists.id;
    const arr = (v) => (Array.isArray(v) ? JSON.stringify(v.slice(0, 4).map((x) => num(x))) : null);
    const time = num(L.time);
    const valid = time && !L.invalid && !L.pit;
    this.sql.exec(
      `INSERT INTO laps(pilot_id,session_id,lap,time,s1,s2,fuel,ve,wear,tyre,press,vmax,invalid,pit,
                        fuel_left,ve_left,place,track_temp,rain,track,car,cls,ts)
       VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      pid, sess.id, L.lap, time, num(L.s1), num(L.s2), num(L.fuel), num(L.ve), arr(L.wear), arr(L.tyreAvg), arr(L.pressAvg),
      num(L.maxSpeed), L.invalid ? 1 : 0, L.pit ? 1 : 0, num(L.fuelLeft), num(L.veLeft), num(L.place),
      num(L.trackTemp), num(L.rain), track, car, cls, Date.now());
    const lap = this.sql.exec("SELECT id FROM laps WHERE session_id=? AND lap=?", sess.id, L.lap).toArray()[0];
    this.sql.exec(
      "UPDATE sessions SET laps=laps+1, best=CASE WHEN ? AND (best IS NULL OR ?<best) THEN ? ELSE best END WHERE id=?",
      valid ? 1 : 0, time, time, sess.id);
    if (typeof m.trace === "string" && m.trace.length > 20 && m.trace.length < MAX_TRACE) {
      this.sql.exec("INSERT OR REPLACE INTO traces(lap_id,data) VALUES(?,?)", lap.id, m.trace);
      if (lap.id % 25 === 0) this.pruneTraces(pid);
    }
    return lap.id;
  }

  pruneTraces(pid) {
    // tiene le tracce degli ultimi giri e dei migliori giri per pista/classe
    this.sql.exec(
      `DELETE FROM traces WHERE lap_id IN (
         SELECT id FROM laps WHERE pilot_id=?1
            AND id NOT IN (SELECT id FROM laps WHERE pilot_id=?1 ORDER BY id DESC LIMIT ${TRACE_KEEP})
            AND id NOT IN (SELECT id FROM (SELECT id, MIN(time) FROM laps WHERE pilot_id=?1 AND invalid=0 AND pit=0 AND time>0 GROUP BY track, cls)))`,
      pid);
  }
}

function lapOut(l) {
  const parse = (s) => { try { return s ? JSON.parse(s) : null; } catch (_) { return null; } };
  return { ...l, wear: parse(l.wear), tyre: parse(l.tyre), press: parse(l.press), has_trace: !!l.has_trace };
}
