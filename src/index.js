// LMU Lab - server della squadra (Cloudflare Workers + un Durable Object con SQLite)
//
// Un solo Durable Object ("Hub") tiene tutto: piloti, sessioni, giri, tracce e il
// canale in diretta tra il programma sul PC di ogni pilota e i telefoni/PC che guardano.
// Un solo oggetto significa anche un solo "tempo di calcolo" da contare: resta dentro
// i limiti gratuiti anche se acceso 24 ore su 24.

import { DurableObject } from "cloudflare:workers";

const VERSION = "3.2";
const DAY_BUDGET = 100000; // richieste gratuite al giorno (Durable Objects, piano Free)
const TOKEN_DAYS = 180;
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

const b64u = (bytes) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const b64uDecode = (s) => {
  s = s.replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
};
const hex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
const randomHex = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
const randomPin = () => String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
const dayKey = () => new Date().toISOString().slice(0, 10);
const cleanName = (s) => String(s || "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 32);
const num = (v) => (typeof v === "number" && isFinite(v) ? v : null);

// codice pilota: 6 caratteri senza 0, O, 1, I, L, così si legge e si detta senza errori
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

async function hashPin(pin, saltHex) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(String(pin)), "PBKDF2", false, ["deriveBits"]);
  const salt = Uint8Array.from(saltHex.match(/../g).map((h) => parseInt(h, 16)));
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 20000 }, key, 256);
  return hex(bits);
}

function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

// ---------------------------------------------------------------------------
export class Hub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.live = new Map(); // driverId -> { s, q, stand, ts }
    this.fails = new Map(); // nome -> { n, until }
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
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT);
      CREATE TABLE IF NOT EXISTS drivers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE COLLATE NOCASE,
        role TEXT NOT NULL DEFAULT 'driver',
        pin_hash TEXT NOT NULL, salt TEXT NOT NULL,
        agent_key TEXT NOT NULL UNIQUE,
        created INTEGER NOT NULL, last_seen INTEGER DEFAULT 0);
      CREATE TABLE IF NOT EXISTS sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        driver_id INTEGER NOT NULL, sid TEXT NOT NULL,
        started INTEGER NOT NULL, track TEXT, car TEXT, cls TEXT, stype INTEGER,
        laps INTEGER DEFAULT 0, best REAL);
      CREATE UNIQUE INDEX IF NOT EXISTS sess_u ON sessions(driver_id, sid);
      CREATE TABLE IF NOT EXISTS laps (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        driver_id INTEGER NOT NULL, session_id INTEGER NOT NULL, lap INTEGER,
        time REAL, s1 REAL, s2 REAL, fuel REAL, ve REAL,
        wear TEXT, tyre TEXT, press TEXT, vmax REAL,
        invalid INTEGER DEFAULT 0, pit INTEGER DEFAULT 0,
        fuel_left REAL, ve_left REAL, place INTEGER, track_temp REAL, rain REAL,
        track TEXT, car TEXT, cls TEXT, ts INTEGER NOT NULL);
      CREATE UNIQUE INDEX IF NOT EXISTS laps_u ON laps(session_id, lap);
      CREATE INDEX IF NOT EXISTS laps_driver ON laps(driver_id, id);
      CREATE INDEX IF NOT EXISTS laps_combo ON laps(track, cls, time);
      CREATE TABLE IF NOT EXISTS traces (lap_id INTEGER PRIMARY KEY, data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS usage (day TEXT PRIMARY KEY, n INTEGER NOT NULL);
    `);
    try { this.sql.exec("ALTER TABLE drivers ADD COLUMN code_hash TEXT"); } catch (_) {} // c'è già
    this.sql.exec("CREATE UNIQUE INDEX IF NOT EXISTS drivers_code ON drivers(code_hash)");
    if (!this.meta("secret")) this.setMeta("secret", randomHex(32));
  }

  meta(k) {
    const r = this.sql.exec("SELECT v FROM meta WHERE k=?", k).toArray()[0];
    return r ? r.v : null;
  }
  setMeta(k, v) {
    this.sql.exec("INSERT INTO meta(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v", k, String(v));
  }
  isSetup() {
    return !!this.sql.exec("SELECT 1 FROM drivers WHERE role='admin' LIMIT 1").toArray()[0];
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
    const fast = this.meta("fast") === "1";
    if (n < 0.3 * DAY_BUDGET && fast) return 500;
    if (n < 0.55 * DAY_BUDGET) return 1000;
    if (n < 0.75 * DAY_BUDGET) return 2000;
    if (n < 0.9 * DAY_BUDGET) return 5000;
    return 15000;
  }

  updateInterval() {
    const ms = this.computeInterval();
    if (ms === this.interval) return;
    this.interval = ms;
    const msg = JSON.stringify({ t: "rate", ms });
    for (const ws of this.ctx.getWebSockets("agent")) {
      try { ws.send(msg); } catch (_) {}
    }
  }

  // --- token ----------------------------------------------------------------
  async key() {
    if (!this.hmacKey) {
      const raw = Uint8Array.from(this.meta("secret").match(/../g).map((h) => parseInt(h, 16)));
      this.hmacKey = await crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
    }
    return this.hmacKey;
  }
  async makeToken(d) {
    const body = b64u(new TextEncoder().encode(JSON.stringify({ d: d.id, e: Date.now() + TOKEN_DAYS * 86400000 })));
    const sig = await crypto.subtle.sign("HMAC", await this.key(), new TextEncoder().encode(body));
    return body + "." + b64u(sig);
  }
  async readToken(tok) {
    if (!tok || tok.indexOf(".") < 0) return null;
    const [body, sig] = tok.split(".");
    try {
      const ok = await crypto.subtle.verify("HMAC", await this.key(), b64uDecode(sig), new TextEncoder().encode(body));
      if (!ok) return null;
      const p = JSON.parse(new TextDecoder().decode(b64uDecode(body)));
      if (!p.e || p.e < Date.now()) return null;
      return this.driver(p.d);
    } catch (_) {
      return null;
    }
  }
  async codeHash(c) {
    return hex(await crypto.subtle.sign("HMAC", await this.key(), new TextEncoder().encode("code:" + c)));
  }
  // nuovo codice pilota: quello vecchio smette di valere (il PC già collegato resta collegato)
  async giveCode(id) {
    for (let i = 0; i < 20; i++) {
      const c = newCode(), h = await this.codeHash(c);
      if (this.sql.exec("SELECT 1 FROM drivers WHERE code_hash=?", h).toArray()[0]) continue;
      this.sql.exec("UPDATE drivers SET code_hash=? WHERE id=?", h, id);
      return fmtCode(c);
    }
    throw new Error("codice non creato, riprova");
  }
  driver(id) {
    return this.sql.exec("SELECT id,name,role,agent_key,created,last_seen FROM drivers WHERE id=?", id).toArray()[0] || null;
  }
  async auth(req, url) {
    const h = req.headers.get("authorization") || "";
    const tok = h.startsWith("Bearer ") ? h.slice(7) : url.searchParams.get("t");
    return this.readToken(tok);
  }
  pub(d) {
    return { id: d.id, name: d.name, role: d.role, online: this.ctx.getWebSockets("a:" + d.id).length > 0, lastSeen: d.last_seen };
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
      if (p === "/api/status") return json({ setup: this.isSetup(), team: this.meta("team") || "", version: VERSION, codeSet: !!this.env.SETUP_CODE });
      if (p === "/api/setup" && m === "POST") return await this.setup(req);
      if (p === "/api/login" && m === "POST") return await this.login(req);
      if (p === "/api/join" && m === "POST") return await this.join(req);

      const me = await this.auth(req, url);
      if (!me) return fail(401, "Accesso scaduto: entra di nuovo.");
      const admin = me.role === "admin";
      let mt;

      if (p === "/api/me") return json({ me: this.pub(me), team: this.meta("team") || "" });
      if (p === "/api/pc-code") return json(this.pcCode(me, url));
      if (p === "/api/drivers" && m === "GET") {
        // l'ingegnere vede tutti i piloti, il pilota solo sé stesso
        const rows = admin
          ? this.sql.exec("SELECT id,name,role,last_seen FROM drivers ORDER BY name").toArray()
          : this.sql.exec("SELECT id,name,role,last_seen FROM drivers WHERE id=?", me.id).toArray();
        return json(rows.map((d) => ({ ...this.pub(d), live: this.summary(d.id) })));
      }
      if (p === "/api/drivers" && m === "POST") {
        if (!admin) return fail(403, "Solo l'amministratore.");
        return await this.createDriver(await req.json(), url);
      }
      if ((mt = p.match(/^\/api\/drivers\/(\d+)\/(pin|pc-code|key|code)$/)) && m === "POST") {
        if (!admin) return fail(403, "Solo l'amministratore.");
        return await this.driverAction(+mt[1], mt[2], url);
      }
      if ((mt = p.match(/^\/api\/drivers\/(\d+)$/)) && m === "DELETE") {
        if (!admin) return fail(403, "Solo l'amministratore.");
        return this.deleteDriver(+mt[1], me);
      }
      if (p === "/api/me/pin" && m === "POST") {
        const b = await req.json();
        if (!/^\d{4,8}$/.test(String(b.pin || ""))) return fail(400, "Il PIN deve avere da 4 a 8 cifre.");
        const salt = randomHex(16);
        this.sql.exec("UPDATE drivers SET pin_hash=?, salt=? WHERE id=?", await hashPin(b.pin, salt), salt, me.id);
        return json({ ok: true });
      }
      if (p === "/api/sessions") {
        const did = this.target(me, url);
        if (did === null) return fail(403, "Puoi vedere solo i tuoi dati.");
        const rows = this.sql.exec(
          "SELECT id,sid,started,track,car,cls,stype,laps,best FROM sessions WHERE driver_id=? ORDER BY started DESC LIMIT 100", did).toArray();
        return json(rows);
      }
      if (p === "/api/laps") {
        const did = this.target(me, url);
        if (did === null) return fail(403, "Puoi vedere solo i tuoi dati.");
        const sess = url.searchParams.get("session");
        const rows = sess
          ? this.sql.exec("SELECT l.*, (SELECT 1 FROM traces t WHERE t.lap_id=l.id) AS has_trace FROM laps l WHERE driver_id=? AND session_id=? ORDER BY lap", did, +sess).toArray()
          : this.sql.exec("SELECT l.*, (SELECT 1 FROM traces t WHERE t.lap_id=l.id) AS has_trace FROM laps l WHERE driver_id=? ORDER BY id DESC LIMIT 300", did).toArray();
        return json(rows.map(lapOut));
      }
      if ((mt = p.match(/^\/api\/trace\/(\d+)$/))) {
        const lap = this.sql.exec("SELECT * FROM laps WHERE id=?", +mt[1]).toArray()[0];
        if (!lap) return fail(404, "Giro non trovato.");
        if (!admin && lap.driver_id !== me.id && !this.isPersonalBest(lap)) return fail(403, "Traccia non condivisa.");
        const t = this.sql.exec("SELECT data FROM traces WHERE lap_id=?", lap.id).toArray()[0];
        if (!t) return fail(404, "Traccia non disponibile per questo giro.");
        const d = this.driver(lap.driver_id);
        return json({ lap: lapOut(lap), driver: d ? d.name : "?", data: t.data });
      }
      if (p === "/api/combos") {
        return json(this.sql.exec(
          "SELECT track, cls, COUNT(*) AS laps, COUNT(DISTINCT driver_id) AS drivers, MAX(ts) AS last FROM laps WHERE time>0 GROUP BY track, cls ORDER BY last DESC LIMIT 60").toArray());
      }
      if (p === "/api/leaderboard") {
        const track = url.searchParams.get("track") || "";
        const cls = url.searchParams.get("cls") || "";
        const rows = this.sql.exec(
          `SELECT l.id, l.driver_id, d.name, l.car, MIN(l.time) AS time, l.s1, l.s2, l.ts,
                  (SELECT 1 FROM traces t WHERE t.lap_id=l.id) AS has_trace
             FROM laps l JOIN drivers d ON d.id=l.driver_id
            WHERE l.track=? AND l.cls=? AND l.invalid=0 AND l.pit=0 AND l.time>0
            GROUP BY l.driver_id ORDER BY time LIMIT 100`, track, cls).toArray();
        return json(rows);
      }
      if (p === "/api/usage") {
        if (!admin) return fail(403, "Solo l'amministratore.");
        const hist = this.sql.exec("SELECT day,n FROM usage ORDER BY day DESC LIMIT 14").toArray();
        return json({ day: this.usage.day, n: this.usage.n, budget: DAY_BUDGET, interval: this.interval, fast: this.meta("fast") === "1", history: hist });
      }
      if (p === "/api/settings" && m === "POST") {
        if (!admin) return fail(403, "Solo l'amministratore.");
        const b = await req.json();
        if (typeof b.team === "string") this.setMeta("team", cleanName(b.team));
        if (typeof b.fast === "boolean") { this.setMeta("fast", b.fast ? "1" : "0"); this.updateInterval(); }
        return json({ ok: true });
      }
      return fail(404, "Percorso sconosciuto.");
    } catch (e) {
      return fail(500, "Errore del server: " + (e && e.message ? e.message : e));
    }
  }

  target(me, url) {
    const q = url.searchParams.get("driver");
    const did = q ? +q : me.id;
    if (did !== me.id && me.role !== "admin") return null;
    return did;
  }

  isPersonalBest(lap) {
    if (!lap.time || lap.invalid || lap.pit) return false;
    const r = this.sql.exec(
      "SELECT MIN(time) AS t FROM laps WHERE driver_id=? AND track=? AND cls=? AND invalid=0 AND pit=0 AND time>0",
      lap.driver_id, lap.track, lap.cls).toArray()[0];
    return r && r.t === lap.time;
  }

  pcCode(d, url) {
    const code = "LMU1-" + b64u(new TextEncoder().encode(JSON.stringify({ s: url.origin, k: d.agent_key, n: d.name })));
    return { code, server: url.origin, name: d.name };
  }

  async setup(req) {
    if (this.isSetup()) return fail(409, "Il server è già configurato.");
    const b = await req.json();
    const code = this.env.SETUP_CODE;
    // il codice è facoltativo: senza SETUP_CODE la squadra la crea chi arriva per primo
    if (code && !timingSafeEqual(String(b.code || "").trim().toUpperCase(), String(code).trim().toUpperCase()))
      return fail(403, "Codice di attivazione errato: deve essere uguale al segreto SETUP_CODE del Worker su Cloudflare.");
    const name = cleanName(b.name);
    if (!name) return fail(400, "Scrivi il tuo nome.");
    if (!/^\d{4,8}$/.test(String(b.pin || ""))) return fail(400, "Il PIN deve avere da 4 a 8 cifre.");
    const salt = randomHex(16);
    this.sql.exec(
      "INSERT INTO drivers(name, role, pin_hash, salt, agent_key, created) VALUES(?,?,?,?,?,?)",
      name, "admin", await hashPin(b.pin, salt), salt, randomHex(18), Date.now());
    this.setMeta("team", cleanName(b.team) || "La mia squadra");
    const d = this.sql.exec("SELECT * FROM drivers WHERE name=?", name).toArray()[0];
    return json({ token: await this.makeToken(d), me: this.pub(d) });
  }

  async login(req) {
    const b = await req.json();
    const name = cleanName(b.name).toLowerCase();
    const f = this.fails.get(name);
    if (f && f.until > Date.now()) return fail(429, "Troppi tentativi: riprova tra qualche minuto.");
    const d = this.sql.exec("SELECT * FROM drivers WHERE name=?", name).toArray()[0];
    const ok = d && timingSafeEqual(await hashPin(String(b.pin || ""), d.salt), d.pin_hash);
    if (!ok) {
      const n = (f ? f.n : 0) + 1;
      this.fails.set(name, { n, until: n >= 5 ? Date.now() + 5 * 60000 : 0 });
      return fail(401, "Nome o PIN sbagliati.");
    }
    this.fails.delete(name);
    return json({ token: await this.makeToken(d), me: this.pub(d) });
  }

  async join(req) {
    // entra con il solo codice pilota; limiti: 8 errori per indirizzo in 10 minuti, 60 errori in tutto al minuto
    const now = Date.now(), ip = req.headers.get("cf-connecting-ip") || "?";
    if (this.fails.size > 2000) for (const [k, v] of this.fails) if (!(v.until > now) && now - (v.t || 0) > 600000) this.fails.delete(k);
    const fk = "ip:" + ip, f = this.fails.get(fk), g = this.fails.get("*");
    if ((f && f.until > now) || (g && g.until > now)) return fail(429, "Troppi tentativi: riprova tra qualche minuto.");
    let b = {};
    try { b = await req.json(); } catch (_) {}
    const c = normCode(b.code);
    const d = c.length === 6 ? this.sql.exec("SELECT * FROM drivers WHERE code_hash=?", await this.codeHash(c)).toArray()[0] : null;
    if (!d) {
      const fr = f && now - f.t < 600000, gr = g && now - g.t < 60000;
      const n = (fr ? f.n : 0) + 1, gn = (gr ? g.n : 0) + 1;
      this.fails.set(fk, { n, t: fr ? f.t : now, until: n >= 8 ? now + 10 * 60000 : 0 });
      this.fails.set("*", { n: gn, t: gr ? g.t : now, until: gn >= 60 ? now + 60000 : 0 });
      return fail(401, "Codice sbagliato: controlla di averlo scritto bene.");
    }
    this.fails.delete(fk);
    return json({ token: await this.makeToken(d), me: this.pub(d), team: this.meta("team") || "" });
  }

  async createDriver(b, url) {
    const name = cleanName(b.name);
    if (!name) return fail(400, "Scrivi il nome del pilota.");
    if (this.sql.exec("SELECT 1 FROM drivers WHERE name=?", name).toArray()[0]) return fail(409, "Esiste già un pilota con questo nome.");
    const pin = /^\d{4,8}$/.test(String(b.pin || "")) ? String(b.pin) : randomPin();
    const salt = randomHex(16);
    this.sql.exec(
      "INSERT INTO drivers(name, role, pin_hash, salt, agent_key, created) VALUES(?,?,?,?,?,?)",
      name, b.admin ? "admin" : "driver", await hashPin(pin, salt), salt, randomHex(18), Date.now());
    const d = this.sql.exec("SELECT * FROM drivers WHERE name=?", name).toArray()[0];
    return json({ driver: this.pub(d), code: await this.giveCode(d.id) });
  }

  async driverAction(id, what, url) {
    const d = this.sql.exec("SELECT * FROM drivers WHERE id=?", id).toArray()[0];
    if (!d) return fail(404, "Pilota non trovato.");
    if (what === "code") return json({ code: await this.giveCode(id) });
    if (what === "pin") {
      const pin = randomPin();
      const salt = randomHex(16);
      this.sql.exec("UPDATE drivers SET pin_hash=?, salt=? WHERE id=?", await hashPin(pin, salt), salt, id);
      return json({ pin });
    }
    if (what === "key") {
      // nuovo codice PC: quello vecchio smette di funzionare
      const key = randomHex(18);
      this.sql.exec("UPDATE drivers SET agent_key=? WHERE id=?", key, id);
      for (const ws of this.ctx.getWebSockets("a:" + id)) { try { ws.close(4001, "codice cambiato"); } catch (_) {} }
      return json(this.pcCode({ ...d, agent_key: key }, url));
    }
    return json(this.pcCode(d, url));
  }

  deleteDriver(id, me) {
    if (id === me.id) return fail(400, "Non puoi eliminare te stesso.");
    this.sql.exec("DELETE FROM traces WHERE lap_id IN (SELECT id FROM laps WHERE driver_id=?)", id);
    this.sql.exec("DELETE FROM laps WHERE driver_id=?", id);
    this.sql.exec("DELETE FROM sessions WHERE driver_id=?", id);
    this.sql.exec("DELETE FROM drivers WHERE id=?", id);
    for (const ws of this.ctx.getWebSockets("a:" + id)) { try { ws.close(4001, "pilota eliminato"); } catch (_) {} }
    this.live.delete(id);
    return json({ ok: true });
  }

  summary(did) {
    const l = this.live.get(did);
    if (!l || Date.now() - l.ts > 20000 || !l.s) return null;
    const s = l.s;
    return { track: s.track, car: s.car, cls: s.cls, lap: s.lap, place: s.place, last: s.last, best: s.best,
             session: s.sessionName, connected: !!s.connected, ts: l.ts };
  }

  // --- WebSocket ------------------------------------------------------------
  wsAgent(req, url) {
    if (req.headers.get("upgrade") !== "websocket") return fail(426, "Serve una connessione WebSocket.");
    const key = url.searchParams.get("key") || "";
    const d = key && this.sql.exec("SELECT id,name FROM drivers WHERE agent_key=?", key).toArray()[0];
    if (!d) return fail(403, "Codice PC non valido: chiedi un nuovo codice all'amministratore.");
    // una sola connessione per pilota: la nuova sostituisce la vecchia
    for (const old of this.ctx.getWebSockets("a:" + d.id)) { try { old.close(4000, "sostituita"); } catch (_) {} }
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1], ["agent", "a:" + d.id]);
    pair[1].serializeAttachment({ role: "agent", did: d.id });
    pair[1].send(JSON.stringify({ t: "hello", driver: { id: d.id, name: d.name }, ms: this.interval, team: this.meta("team") || "" }));
    this.sql.exec("UPDATE drivers SET last_seen=? WHERE id=?", Date.now(), d.id);
    this.broadcast(d.id, { t: "agent", d: d.id, on: true }, true);
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  async wsView(req, url) {
    if (req.headers.get("upgrade") !== "websocket") return fail(426, "Serve una connessione WebSocket.");
    const me = await this.readToken(url.searchParams.get("t"));
    if (!me) return fail(401, "Accesso scaduto.");
    const q = url.searchParams.get("driver") || String(me.id);
    const all = q === "all";
    const did = all ? 0 : +q;
    // l'ingegnere guarda chiunque, il pilota solo sé stesso
    if (me.role !== "admin" && (all || did !== me.id)) return fail(403, "Il pilota vede solo la sua diretta.");
    if (!all && !(did > 0 && this.sql.exec("SELECT 1 FROM drivers WHERE id=?", did).toArray().length)) return fail(404, "Pilota non trovato.");
    const pair = new WebSocketPair();
    const tags = all ? ["view", "v:all"] : ["view", "v:" + did];
    this.ctx.acceptWebSocket(pair[1], tags);
    pair[1].serializeAttachment({ role: "view", did, uid: me.id });
    if (all) {
      const rows = this.sql.exec("SELECT id,name,role,last_seen FROM drivers ORDER BY name").toArray();
      pair[1].send(JSON.stringify({ t: "team", drivers: rows.map((d) => ({ ...this.pub(d), live: this.summary(d.id) })) }));
    } else {
      const l = this.live.get(did);
      const online = this.ctx.getWebSockets("a:" + did).length > 0;
      pair[1].send(JSON.stringify({ t: "hello", d: did, online, s: l && Date.now() - l.ts < 20000 ? l.s : null, stand: l ? l.stand : null, ms: this.interval }));
    }
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  broadcast(did, obj, alsoTeam) {
    const msg = JSON.stringify(obj);
    for (const ws of this.ctx.getWebSockets("v:" + did)) { try { ws.send(msg); } catch (_) {} }
    if (alsoTeam) for (const ws of this.ctx.getWebSockets("v:all")) { try { ws.send(msg); } catch (_) {} }
  }

  async webSocketMessage(ws, raw) {
    this.tick();
    const att = ws.deserializeAttachment() || {};
    if (typeof raw !== "string") return;
    if (raw === "ping") { ws.send("pong"); return; }
    let m;
    try { m = JSON.parse(raw); } catch (_) { return; }
    if (att.role !== "agent") return; // chi guarda non invia dati
    const did = att.did;
    if (m.t === "live") {
      const cur = this.live.get(did) || {};
      const entry = { s: m.s || null, q: m.q || null, stand: m.stand || cur.stand || null, ts: Date.now(), n: (cur.n || 0) + 1 };
      this.live.set(did, entry);
      const out = { t: "live", d: did, s: entry.s, q: entry.q, ts: entry.ts, ms: this.interval };
      if (m.stand) out.stand = m.stand;
      this.broadcast(did, out, false);
      if (entry.n % 5 === 1) {
        const sum = JSON.stringify({ t: "sum", d: did, live: this.summary(did) });
        for (const v of this.ctx.getWebSockets("v:all")) { try { v.send(sum); } catch (_) {} }
      }
      return;
    }
    if (m.t === "lap") {
      const id = this.saveLap(did, m);
      ws.send(JSON.stringify({ t: "ack", uid: m.uid, id }));
      if (id) this.broadcast(did, { t: "lap", d: did, id }, true);
      return;
    }
    if (m.t === "bye") {
      this.live.delete(did);
      this.broadcast(did, { t: "agent", d: did, on: false }, true);
    }
  }

  async webSocketClose(ws, code, reason) {
    const att = ws.deserializeAttachment() || {};
    if (att.role === "agent") {
      const still = this.ctx.getWebSockets("a:" + att.did).filter((x) => x !== ws).length;
      if (!still) {
        this.live.delete(att.did);
        this.sql.exec("UPDATE drivers SET last_seen=? WHERE id=?", Date.now(), att.did);
        this.broadcast(att.did, { t: "agent", d: att.did, on: false }, true);
      }
    }
    try { ws.close(code, reason); } catch (_) {}
  }

  async webSocketError(ws) {
    await this.webSocketClose(ws, 1011, "errore");
  }

  saveLap(did, m) {
    const L = m.lap || {};
    const sid = String(m.sid || "").slice(0, 64);
    if (!sid || typeof L.lap !== "number") return 0;
    const track = String(m.track || "").slice(0, 80);
    const car = String(m.car || "").slice(0, 80);
    const cls = String(m.cls || "").slice(0, 40);
    this.sql.exec(
      "INSERT INTO sessions(driver_id,sid,started,track,car,cls,stype) VALUES(?,?,?,?,?,?,?) ON CONFLICT(driver_id,sid) DO NOTHING",
      did, sid, num(m.started) || Date.now(), track, car, cls, num(m.stype));
    const sess = this.sql.exec("SELECT id,best FROM sessions WHERE driver_id=? AND sid=?", did, sid).toArray()[0];
    const exists = this.sql.exec("SELECT id FROM laps WHERE session_id=? AND lap=?", sess.id, L.lap).toArray()[0];
    if (exists) return exists.id;
    const arr = (v) => (Array.isArray(v) ? JSON.stringify(v.slice(0, 4).map((x) => num(x))) : null);
    const time = num(L.time);
    const valid = time && !L.invalid && !L.pit;
    this.sql.exec(
      `INSERT INTO laps(driver_id,session_id,lap,time,s1,s2,fuel,ve,wear,tyre,press,vmax,invalid,pit,
                        fuel_left,ve_left,place,track_temp,rain,track,car,cls,ts)
       VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      did, sess.id, L.lap, time, num(L.s1), num(L.s2), num(L.fuel), num(L.ve), arr(L.wear), arr(L.tyreAvg), arr(L.pressAvg),
      num(L.maxSpeed), L.invalid ? 1 : 0, L.pit ? 1 : 0, num(L.fuelLeft), num(L.veLeft), num(L.place),
      num(L.trackTemp), num(L.rain), track, car, cls, Date.now());
    const lap = this.sql.exec("SELECT id FROM laps WHERE session_id=? AND lap=?", sess.id, L.lap).toArray()[0];
    this.sql.exec(
      "UPDATE sessions SET laps=laps+1, best=CASE WHEN ? AND (best IS NULL OR ?<best) THEN ? ELSE best END WHERE id=?",
      valid ? 1 : 0, time, time, sess.id);
    if (typeof m.trace === "string" && m.trace.length > 20 && m.trace.length < MAX_TRACE) {
      this.sql.exec("INSERT OR REPLACE INTO traces(lap_id,data) VALUES(?,?)", lap.id, m.trace);
      if (lap.id % 25 === 0) this.pruneTraces(did);
    }
    return lap.id;
  }

  pruneTraces(did) {
    // tiene le tracce degli ultimi giri e dei migliori giri per pista/classe
    this.sql.exec(
      `DELETE FROM traces WHERE lap_id IN (
         SELECT id FROM laps WHERE driver_id=?1
            AND id NOT IN (SELECT id FROM laps WHERE driver_id=?1 ORDER BY id DESC LIMIT ${TRACE_KEEP})
            AND id NOT IN (SELECT id FROM (SELECT id, MIN(time) FROM laps WHERE driver_id=?1 AND invalid=0 AND pit=0 AND time>0 GROUP BY track, cls)))`,
      did);
  }
}

function lapOut(l) {
  const parse = (s) => { try { return s ? JSON.parse(s) : null; } catch (_) { return null; } };
  return { ...l, wear: parse(l.wear), tyre: parse(l.tyre), press: parse(l.press), has_trace: !!l.has_trace };
}
