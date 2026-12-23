// LMU Lab - server (Cloudflare Workers + un Durable Object con SQLite)
//
// Ognuno entra con il suo utente e la sua password. L'amministratore crea gli account (pilota o
// ingegnere) e manda a ognuno un link per scegliere la password: nessuno la vede tranne chi la sceglie.
// Il pilota vede i suoi dati, l'ingegnere quelli dei piloti che l'amministratore gli assegna,
// l'amministratore vede tutto e ha il registro degli accessi.
// Un solo Durable Object ("Hub") tiene account, piloti, giri e il canale in diretta: un solo
// "tempo di calcolo" da contare, dentro i limiti gratuiti anche se acceso 24 ore su 24.

import { DurableObject } from "cloudflare:workers";

const VERSION = "5.0";
const DAY_BUDGET = 100000; // richieste gratuite al giorno (Durable Objects, piano Free)
const TRACE_KEEP = 150; // giri con traccia conservati per pilota (oltre ai migliori)
const MAX_TRACE = 400000; // byte
const DAY = 86400000;
const PW_ITER = 50000; // PBKDF2-SHA256: abbastanza lento per chi ruba, abbastanza veloce per il piano gratuito
const WEB_DAYS = 60; // un accesso dal sito dura 60 giorni dall'ultimo uso
const INVITE_DAYS = 7; // il link per scegliere la password vale una settimana
const COOKIE = "lmu_s";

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
const json = (obj, status = 200, extra) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...(extra || {}) },
  });
const fail = (status, msg) => json({ error: msg }, status);

const hex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
const randomHex = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
const sha = async (s) => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
const dayKey = () => new Date().toISOString().slice(0, 10);
const cleanName = (s) => String(s || "").replace(/[\u0000-\u001f\u007f<>`]/g, "").replace(/\s+/g, " ").trim().slice(0, 32);
const num = (v) => (typeof v === "number" && isFinite(v) ? v : null);
const normLogin = (s) => String(s || "").trim().toLowerCase();
const okLogin = (s) => /^[a-z0-9][a-z0-9._-]{2,23}$/.test(s);
// password: almeno 8 caratteri, senza il nome utente dentro e non tra le più usate
const COMMON = new Set(["password", "password1", "password123", "12345678", "123456789", "1234567890", "87654321", "qwertyui", "qwerty123",
  "abcd1234", "abcdefgh", "iloveyou", "11111111", "00000000", "passw0rd", "lemans24", "lemansultimate", "letmein1", "welcome1", "admin123", "ciaociao", "forzainter",
  "forzamilan", "forzajuve", "napoli10", "juventus", "ferrari1", "porsche1"]);
const okPass = (p, login) => typeof p === "string" && p.length >= 8 && p.length <= 128 && !(login && p.toLowerCase().includes(login)) &&
  !COMMON.has(p.toLowerCase()) && !/^(.)\1+$/.test(p);
const PASS_RULE = "Password: almeno 8 caratteri, senza il nome utente dentro e non troppo semplice.";

// confronto a tempo costante (niente indizi da quanto ci mette)
function same(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
async function pbkdf2(pass, saltHex, iter) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(String(pass)), "PBKDF2", false, ["deriveBits"]);
  const salt = Uint8Array.from(saltHex.match(/../g).map((h) => parseInt(h, 16)));
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: iter }, key, 256));
}
async function newPass(pass) {
  const salt = randomHex(16);
  return { pw: await pbkdf2(pass, salt, PW_ITER), salt, iter: PW_ITER };
}

// codici senza 0, O, 1, I, L: si leggono e si dettano senza errori
const CODE_ALPHA = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
function newCode(n) {
  let c = "";
  while (c.length < n) {
    for (const b of crypto.getRandomValues(new Uint8Array(12))) {
      if (b < 248 && c.length < n) c += CODE_ALPHA[b % 31]; // 248 = 31 * 8: nessuna lettera più probabile delle altre
    }
  }
  return c;
}

function cookieTok(req) {
  const m = (req.headers.get("cookie") || "").match(/(?:^|;\s*)lmu_s=([a-f0-9]{64})(?:;|$)/);
  return m ? m[1] : "";
}
function cookie(req, tok, maxAge) {
  const secure = new URL(req.url).protocol === "https:" ? "; Secure" : "";
  return `${COOKIE}=${tok}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}
// il dispositivo in parole, per il registro degli accessi
function devName(ua) {
  ua = String(ua || "");
  const os = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows"
    : /Mac OS X|Macintosh/.test(ua) ? "Mac" : /CrOS/.test(ua) ? "Chromebook" : /Linux/.test(ua) ? "Linux" : "";
  const br = /Edg[A]?\//.test(ua) ? "Edge" : /SamsungBrowser/.test(ua) ? "Samsung Internet" : /OPR\//.test(ua) ? "Opera"
    : /CriOS|Chrome\//.test(ua) ? "Chrome" : /FxiOS|Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "";
  return [os, br].filter(Boolean).join(" · ") || "Altro";
}

const NEED_LOGIN = "Entra con il tuo utente e la password.";
const BAD_LOGIN = "Utente o password sbagliati.";
const TOO_MANY = "Troppi tentativi: riprova tra qualche minuto.";
const BAD_LINK = "Link non valido o scaduto: chiedi un link nuovo all'amministratore.";
const ONLY_ADMIN = "Solo l'amministratore.";
const NO_PILOT = "Pilota non trovato.";
const ROLES = ["pilota", "ingegnere"]; // l'amministratore si conferma solo dal repository (ADMIN_CLAIM)

// ---------------------------------------------------------------------------
export class Hub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.live = new Map(); // pilota -> { s, q, stand, ts, n }
    this.names = new Map(); // pilota -> nome dal gioco (per non riscriverlo a ogni messaggio)
    this.fails = new Map(); // "u:utente" / "ip:indirizzo" / "*" -> { n, t, until } tentativi sbagliati
    this.radioAt = new Map(); // pilota -> ultimo messaggio radio
    this.radioU = new Map(); // utente -> { n, t } messaggi nell'ultimo minuto
    this.radioSeq = 0;
    this.logN = 0;
    this.usage = { day: dayKey(), n: 0, savedAt: 0, savedN: 0 };
    this.interval = 1000;
    ctx.blockConcurrencyWhile(async () => {
      this.migrate();
      const row = this.sql.exec("SELECT n FROM usage WHERE day=?", this.usage.day).toArray()[0];
      if (row) this.usage.n = this.usage.savedN = row.n;
      this.interval = this.computeInterval();
      this.claimCheck();
    });
    try {
      ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
    } catch (_) {}
  }

  migrate() {
    this.sql.exec("CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT)");
    if (+(this.meta("schema") || 0) < 4) {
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
    // versione 5: account con utente e password, ruoli, registro degli accessi
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        login TEXT NOT NULL UNIQUE, name TEXT NOT NULL, role TEXT NOT NULL, status TEXT NOT NULL,
        pw TEXT, salt TEXT, iter INTEGER, inv_hash TEXT, inv_exp INTEGER,
        created INTEGER NOT NULL, last_login INTEGER DEFAULT 0, pw_at INTEGER DEFAULT 0);
      CREATE TABLE IF NOT EXISTS auth (
        tok TEXT PRIMARY KEY, user_id INTEGER NOT NULL, kind TEXT NOT NULL,
        created INTEGER NOT NULL, seen INTEGER NOT NULL, exp INTEGER NOT NULL, dev TEXT);
      CREATE INDEX IF NOT EXISTS auth_u ON auth(user_id);
      CREATE TABLE IF NOT EXISTS assign (eng_id INTEGER NOT NULL, pil_id INTEGER NOT NULL, PRIMARY KEY (eng_id, pil_id));
      CREATE TABLE IF NOT EXISTS log (
        id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER NOT NULL, user_id INTEGER, login TEXT,
        ev TEXT NOT NULL, ok INTEGER NOT NULL DEFAULT 1, dev TEXT, place TEXT, info TEXT);
      CREATE INDEX IF NOT EXISTS log_ts ON log(ts);
      CREATE TABLE IF NOT EXISTS claims (
        id TEXT PRIMARY KEY, login TEXT NOT NULL, name TEXT NOT NULL,
        pw TEXT NOT NULL, salt TEXT NOT NULL, iter INTEGER NOT NULL, created INTEGER NOT NULL);
    `);
    const cols = this.sql.exec("PRAGMA table_info(pilots)").toArray().map((c) => c.name);
    if (!cols.includes("user_id")) this.sql.exec("ALTER TABLE pilots ADD COLUMN user_id INTEGER");
    this.sql.exec("CREATE UNIQUE INDEX IF NOT EXISTS pilots_user ON pilots(user_id) WHERE user_id IS NOT NULL");
    this.setMeta("schema", 5);
    if (!this.meta("dummy")) this.setMeta("dummy", randomHex(16));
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
      this.sql.exec("DELETE FROM usage WHERE day < ?", new Date(now - 40 * DAY).toISOString().slice(0, 10));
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

  // --- registro e tentativi -------------------------------------------------
  log(req, u, ev, ok, info, dev) {
    const now = Date.now();
    this.sql.exec(
      "INSERT INTO log(ts,user_id,login,ev,ok,dev,place,info) VALUES(?,?,?,?,?,?,?,?)",
      now, (u && u.id) || null, u ? String(u.login || "").slice(0, 40) : "", ev, ok ? 1 : 0,
      dev || (req ? devName(req.headers.get("user-agent")) : ""), req ? (req.headers.get("cf-ipcountry") || "").slice(0, 4) : "",
      info ? String(info).slice(0, 200) : null);
    if (++this.logN % 200 === 1) {
      // 180 giorni e al massimo 20.000 righe
      this.sql.exec("DELETE FROM log WHERE ts < ?", now - 180 * DAY);
      this.sql.exec("DELETE FROM log WHERE id <= (SELECT id FROM log ORDER BY id DESC LIMIT 1 OFFSET 20000)");
    }
  }
  locked(k, now) {
    const f = this.fails.get(k);
    return !!(f && f.until > now);
  }
  // un tentativo sbagliato: dopo "max" tentativi nella finestra "win" la chiave resta chiusa per "lock" ms
  failed(k, now, max, win, lock) {
    if (this.fails.size > 5000) for (const [x, v] of this.fails) if (!(v.until > now) && now - v.t > 3600000) this.fails.delete(x);
    const f = this.fails.get(k), fresh = f && now - f.t < win;
    const n = (fresh ? f.n : 0) + 1;
    this.fails.set(k, n >= max ? { n: 0, t: now, until: now + lock } : { n, t: fresh ? f.t : now, until: 0 });
  }

  // controlla utente e password (sito o programma). Torna l'utente o una risposta d'errore.
  async checkPass(req, login, pass, dev) {
    const now = Date.now(), ip = req.headers.get("cf-connecting-ip") || "?", l = normLogin(login);
    if (this.locked("u:" + l, now) || this.locked("ip:" + ip, now) || this.locked("*", now)) return fail(429, TOO_MANY);
    const u = okLogin(l) ? this.sql.exec("SELECT * FROM users WHERE login=?", l).toArray()[0] : null;
    let good = false;
    if (u && u.pw) good = same(await pbkdf2(String(pass || ""), u.salt, u.iter), u.pw);
    else await pbkdf2(String(pass || ""), this.meta("dummy"), PW_ITER); // stesso tempo anche per utenti che non esistono
    if (!good) {
      this.failed("u:" + l, now, 5, 15 * 60000, 5 * 60000);
      this.failed("ip:" + ip, now, 20, 10 * 60000, 10 * 60000);
      this.failed("*", now, 120, 60000, 60000);
      // il nome scritto si registra solo se l'account esiste (a volte nel campo utente finisce la password)
      this.log(req, u || { login: "" }, "accesso", 0, !u ? "utente che non esiste" : !u.pw ? "password non ancora scelta" : "password sbagliata", dev);
      return fail(401, BAD_LOGIN);
    }
    if (u.status === "bloccato") {
      this.log(req, u, "accesso", 0, "account bloccato", dev);
      return fail(403, "Il tuo account è bloccato: chiedi all'amministratore.");
    }
    if (u.status !== "attivo") return fail(403, "L'account non è ancora attivo: apri il link che ti ha mandato l'amministratore.");
    this.fails.delete("u:" + l);
    return u;
  }

  // --- accesso dal sito -------------------------------------------------------
  async me(req) {
    const t = cookieTok(req);
    if (!t) return null;
    const h = await sha(t);
    const a = this.sql.exec(
      "SELECT a.tok, a.seen, a.exp, u.id, u.login, u.name, u.role, u.status FROM auth a JOIN users u ON u.id=a.user_id WHERE a.tok=? AND a.kind='web'", h).toArray()[0];
    const now = Date.now();
    if (!a || a.exp < now || a.status !== "attivo") return null;
    if (now - a.seen > 10 * 60000) this.sql.exec("UPDATE auth SET seen=?, exp=? WHERE tok=?", now, now + WEB_DAYS * DAY, h);
    return a;
  }
  async startWeb(req, u, ev, info) {
    const tok = randomHex(32), now = Date.now(), dev = devName(req.headers.get("user-agent"));
    this.sql.exec("INSERT INTO auth(tok,user_id,kind,created,seen,exp,dev) VALUES(?,?,?,?,?,?,?)", await sha(tok), u.id, "web", now, now, now + WEB_DAYS * DAY, dev);
    // al massimo 10 dispositivi per persona: via quelli usati da più tempo
    this.sql.exec("DELETE FROM auth WHERE kind='web' AND user_id=?1 AND tok NOT IN (SELECT tok FROM auth WHERE kind='web' AND user_id=?1 ORDER BY seen DESC LIMIT 10)", u.id);
    this.sql.exec("UPDATE users SET last_login=? WHERE id=?", now, u.id);
    this.log(req, u, ev, 1, info);
    return json(this.meOut(u), 200, { "set-cookie": cookie(req, tok, WEB_DAYS * 86400) });
  }
  userOut(u) {
    return { id: u.id, login: u.login, name: u.name, role: u.role };
  }
  meOut(u) {
    return { user: this.userOut(u), pilots: this.pilotsFor(u), mine: this.pilotOf(u.id) };
  }
  hasAdmin() {
    return !!this.sql.exec("SELECT 1 FROM users WHERE role='admin' AND status='attivo'").toArray()[0];
  }
  originOk(req) {
    const o = req.headers.get("origin");
    if (!o) return true;
    try { return new URL(o).host === new URL(req.url).host; } catch (_) { return false; }
  }

  // primo amministratore: la richiesta fatta dal sito diventa amministratore solo quando
  // il suo codice viene scritto in ADMIN_CLAIM (wrangler.jsonc del repository)
  claimCheck() {
    const want = String(this.env.ADMIN_CLAIM || "").trim().toUpperCase();
    if (!want) return;
    const c = this.sql.exec("SELECT * FROM claims WHERE id=?", want).toArray()[0];
    if (!c) return;
    const now = Date.now(), old = this.sql.exec("SELECT id FROM users WHERE login=?", c.login).toArray()[0];
    if (old) {
      this.sql.exec("UPDATE users SET name=?, role='admin', status='attivo', pw=?, salt=?, iter=?, inv_hash=NULL, inv_exp=NULL, pw_at=? WHERE id=?",
        c.name, c.pw, c.salt, c.iter, now, old.id);
      this.sql.exec("DELETE FROM auth WHERE user_id=? AND kind='web'", old.id);
      this.sql.exec("DELETE FROM assign WHERE eng_id=? OR pil_id=?", old.id, old.id);
    } else {
      this.sql.exec("INSERT INTO users(login,name,role,status,pw,salt,iter,created,pw_at) VALUES(?,?,?,?,?,?,?,?,?)",
        c.login, c.name, "admin", "attivo", c.pw, c.salt, c.iter, now, now);
    }
    this.sql.exec("DELETE FROM claims");
    const u = this.sql.exec("SELECT * FROM users WHERE login=?", c.login).toArray()[0];
    this.log(null, u, "amministratore", 1, "confermato dal repository (" + want + ")", "Server");
  }
  async setup(req, b) {
    const now = Date.now(), ip = req.headers.get("cf-connecting-ip") || "?";
    if (this.locked("setup:" + ip, now)) return fail(429, TOO_MANY);
    this.failed("setup:" + ip, now, 5, DAY, DAY);
    const login = normLogin(b.user), name = cleanName(b.name);
    if (!name) return fail(400, "Scrivi il tuo nome.");
    if (!okLogin(login)) return fail(400, "Nome utente: da 3 a 24 caratteri, solo lettere minuscole, numeri, punto, trattino.");
    if (!okPass(b.pass, login)) return fail(400, PASS_RULE);
    this.sql.exec("DELETE FROM claims WHERE created < ?", now - DAY);
    if (this.sql.exec("SELECT COUNT(*) AS n FROM claims").toArray()[0].n >= 5) return fail(429, "Troppe richieste in attesa: riprova domani.");
    const id = "ADM-" + newCode(6), p = await newPass(b.pass);
    this.sql.exec("INSERT INTO claims(id,login,name,pw,salt,iter,created) VALUES(?,?,?,?,?,?,?)", id, login, name, p.pw, p.salt, p.iter, now);
    this.log(req, { login }, "richiesta amministratore", 1, id);
    return json({ claim: id });
  }

  // --- piloti e chi li vede --------------------------------------------------
  pilotOf(uid) {
    const r = this.sql.exec("SELECT id FROM pilots WHERE user_id=?", uid).toArray()[0];
    return r ? r.id : 0;
  }
  // null = tutti (amministratore); se no l'insieme dei piloti che può vedere
  visible(u) {
    if (u.role === "admin") return null;
    const ids = new Set();
    const own = this.pilotOf(u.id);
    if (own) ids.add(own);
    if (u.role === "ingegnere") {
      for (const r of this.sql.exec(
        "SELECT p.id FROM assign a JOIN users x ON x.id=a.pil_id AND x.status='attivo' JOIN pilots p ON p.user_id=x.id WHERE a.eng_id=?", u.id)) ids.add(r.id);
    }
    return ids;
  }
  canSee(u, pid) {
    const v = this.visible(u);
    return v === null ? !!this.sql.exec("SELECT 1 FROM pilots WHERE id=?", pid).toArray()[0] : v.has(pid);
  }
  pilotOut(r) {
    return { id: r.id, name: r.uname || r.game, game: r.game, account: !!r.user_id, online: this.ctx.getWebSockets("a:" + r.id).length > 0,
             lastSeen: r.last_seen, live: this.summary(r.id) };
  }
  pilotRows() {
    return this.sql.exec(
      "SELECT p.id, p.name AS game, p.last_seen, p.user_id, x.name AS uname FROM pilots p LEFT JOIN users x ON x.id=p.user_id ORDER BY COALESCE(x.name, p.name) COLLATE NOCASE, p.id").toArray();
  }
  pilotsFor(u) {
    const v = this.visible(u);
    return this.pilotRows().filter((r) => v === null || v.has(r.id)).map((r) => this.pilotOut(r));
  }
  // dopo un cambio di permessi: chi guarda riceve la sua nuova lista, chi guarda un pilota che non vede più viene staccato
  refreshViews() {
    const users = new Map();
    for (const ws of this.ctx.getWebSockets("view")) {
      const a = ws.deserializeAttachment() || {};
      if (!users.has(a.uid)) {
        const u = this.sql.exec("SELECT id, role, status FROM users WHERE id=?", a.uid).toArray()[0];
        users.set(a.uid, u && u.status === "attivo" ? { u, vis: this.visible(u) } : null);
      }
      const x = users.get(a.uid);
      if (!x) { try { ws.close(4003, "accesso finito"); } catch (_) {} continue; }
      if (a.pid) {
        if (x.vis !== null && !x.vis.has(a.pid)) { try { ws.close(4003, "permessi cambiati"); } catch (_) {} }
        continue;
      }
      a.adm = x.vis === null;
      a.vis = x.vis === null ? null : [...x.vis];
      ws.serializeAttachment(a);
      try { ws.send(JSON.stringify({ t: "pilots", pilots: this.pilotRows().filter((r) => a.adm || a.vis.includes(r.id)).map((r) => this.pilotOut(r)) })); } catch (_) {}
    }
  }
  // un pilota senza account (dal vecchio codice) passa a un account: se l'account ha già un posto, i giri si uniscono
  linkPilot(oldId, uid) {
    const cur = this.pilotOf(uid);
    if (!cur) { this.sql.exec("UPDATE pilots SET user_id=? WHERE id=?", uid, oldId); return oldId; }
    if (cur === oldId) return cur;
    this.sql.exec("UPDATE OR IGNORE sessions SET pilot_id=? WHERE pilot_id=?", cur, oldId);
    this.sql.exec("UPDATE laps SET pilot_id=? WHERE pilot_id=?", cur, oldId);
    this.sql.exec("DELETE FROM sessions WHERE pilot_id=?", oldId);
    this.sql.exec("DELETE FROM pilots WHERE id=?", oldId);
    for (const ws of this.ctx.getWebSockets("a:" + oldId)) { try { ws.close(4001, "unito a un account"); } catch (_) {} }
    this.live.delete(oldId);
    return cur;
  }

  // --- HTTP -----------------------------------------------------------------
  async fetch(req) {
    const url = new URL(req.url);
    const p = url.pathname;
    const m = req.method;
    this.tick();
    try {
      if (p === "/ws/agent") return await this.wsAgent(req, url);
      if (p === "/ws/view") return await this.wsView(req, url);
      if (p === "/api/status") return json({ app: "lmulab", version: VERSION, accounts: true });
      let b = {};
      if (m === "POST") {
        // solo richieste del sito stesso (o del programma), con dati JSON
        if (!this.originOk(req) || !(req.headers.get("content-type") || "").includes("application/json")) return fail(403, "Richiesta non valida.");
        try { b = await req.json(); } catch (_) {}
        if (!b || typeof b !== "object") b = {};
      } else if (m !== "GET") return fail(405, "Metodo non valido.");

      // senza accesso
      if (p === "/api/me" || p === "/api/login") this.claimCheck();
      if (p === "/api/me") {
        const u = await this.me(req);
        return json(u ? this.meOut(u) : { user: null, setup: !this.hasAdmin() });
      }
      if (p === "/api/login" && m === "POST") {
        const u = await this.checkPass(req, b.user, b.pass);
        if (u instanceof Response) return u;
        return await this.startWeb(req, u, "accesso");
      }
      if (p === "/api/invite") return await this.invite(req, b, url, m);
      if (p === "/api/setup" && m === "POST") return await this.setup(req, b);
      if (p === "/api/pc/login" && m === "POST") return await this.pcLogin(req, b, url);
      if (p === "/api/pc/logout" && m === "POST") {
        const t = String(b.token || "");
        if (/^[a-f0-9]{64}$/.test(t)) this.sql.exec("DELETE FROM auth WHERE tok=? AND kind='pc'", await sha(t));
        return json({ ok: true });
      }

      // da qui serve l'accesso
      const u = await this.me(req);
      if (!u) return fail(401, NEED_LOGIN);
      if (p === "/api/logout" && m === "POST") {
        this.sql.exec("DELETE FROM auth WHERE tok=?", u.tok);
        for (const ws of this.ctx.getWebSockets("s:" + u.tok.slice(0, 16))) { try { ws.close(4003, "uscito"); } catch (_) {} }
        this.log(req, u, "uscita", 1);
        return json({ ok: true }, 200, { "set-cookie": cookie(req, "", 0) });
      }
      if (p === "/api/logout-others" && m === "POST") {
        const others = this.sql.exec("SELECT tok FROM auth WHERE user_id=? AND kind='web' AND tok<>?", u.id, u.tok).toArray();
        for (const o of others) for (const ws of this.ctx.getWebSockets("s:" + o.tok.slice(0, 16))) { try { ws.close(4003, "uscito"); } catch (_) {} }
        this.sql.exec("DELETE FROM auth WHERE user_id=? AND kind='web' AND tok<>?", u.id, u.tok);
        this.log(req, u, "uscita", 1, "dagli altri dispositivi (" + others.length + ")");
        return json({ ok: true, n: others.length });
      }
      if (p === "/api/password" && m === "POST") {
        const chk = await this.checkPass(req, u.login, b.old);
        if (chk instanceof Response) return chk.status === 401 ? fail(401, "La password attuale non è giusta.") : chk;
        if (!okPass(b.pass, u.login)) return fail(400, PASS_RULE);
        const x = await newPass(b.pass);
        this.sql.exec("UPDATE users SET pw=?, salt=?, iter=?, pw_at=? WHERE id=?", x.pw, x.salt, x.iter, Date.now(), u.id);
        // gli altri dispositivi devono entrare con la password nuova
        for (const o of this.sql.exec("SELECT tok FROM auth WHERE user_id=? AND kind='web' AND tok<>?", u.id, u.tok).toArray())
          for (const ws of this.ctx.getWebSockets("s:" + o.tok.slice(0, 16))) { try { ws.close(4003, "password cambiata"); } catch (_) {} }
        this.sql.exec("DELETE FROM auth WHERE user_id=? AND kind='web' AND tok<>?", u.id, u.tok);
        this.log(req, u, "password", 1, "cambiata");
        return json({ ok: true });
      }
      if (p === "/api/pilots") return json(this.pilotsFor(u));
      if (p === "/api/laps") {
        const pid = +(b.p || url.searchParams.get("p"));
        if (!this.canSee(u, pid)) return fail(404, NO_PILOT);
        const rows = this.sql.exec(
          "SELECT l.*, (SELECT 1 FROM traces t WHERE t.lap_id=l.id) AS has_trace FROM laps l WHERE pilot_id=? ORDER BY id DESC LIMIT 300", pid).toArray();
        return json(rows.map(lapOut));
      }
      if (p === "/api/trace") {
        const lap = this.sql.exec("SELECT * FROM laps WHERE id=?", +b.id).toArray()[0];
        if (!lap || !this.canSee(u, lap.pilot_id)) return fail(404, "Giro non trovato.");
        const t = this.sql.exec("SELECT data FROM traces WHERE lap_id=?", lap.id).toArray()[0];
        if (!t) return fail(404, "Traccia non disponibile per questo giro.");
        return json({ lap: lapOut(lap), data: t.data });
      }
      if (p === "/api/track") {
        const t = this.sql.exec("SELECT name, len, data FROM tracks WHERE name=?", String(b.name || url.searchParams.get("name") || "")).toArray()[0];
        if (!t) return fail(404, "Pista non ancora disegnata.");
        return json({ name: t.name, len: t.len, ...JSON.parse(t.data) });
      }
      if (p === "/api/radio" && m === "POST") return this.radio(b, u);
      if (p.startsWith("/api/admin/")) {
        if (u.role !== "admin") return fail(403, ONLY_ADMIN);
        return await this.admin(req, p.slice(11), b, url, u);
      }
      return fail(404, "Percorso sconosciuto.");
    } catch (e) {
      return fail(500, "Errore del server: " + (e && e.message ? e.message : e));
    }
  }

  // link d'invito (o per una password nuova): la persona sceglie la sua password e entra
  async invite(req, b, url, m) {
    const now = Date.now(), ip = req.headers.get("cf-connecting-ip") || "?";
    if (this.locked("inv:" + ip, now)) return fail(429, TOO_MANY);
    const t = String((m === "POST" ? b.t : url.searchParams.get("t")) || "");
    const u = /^[a-f0-9]{48}$/.test(t) ? this.sql.exec("SELECT * FROM users WHERE inv_hash=? AND inv_exp>?", await sha(t), now).toArray()[0] : null;
    if (!u || u.status === "bloccato") {
      this.failed("inv:" + ip, now, 10, 10 * 60000, 10 * 60000);
      return fail(404, BAD_LINK);
    }
    if (m !== "POST") return json({ name: u.name, login: u.login, role: u.role, reset: !!u.pw_at });
    if (!okPass(b.pass, u.login)) return fail(400, PASS_RULE);
    const x = await newPass(b.pass);
    this.sql.exec("UPDATE users SET pw=?, salt=?, iter=?, pw_at=?, status='attivo', inv_hash=NULL, inv_exp=NULL WHERE id=?", x.pw, x.salt, x.iter, now, u.id);
    return await this.startWeb(req, u, "password", u.pw_at ? "nuova password dal link" : "primo accesso dal link d'invito");
  }

  // il programma sul PC entra con utente e password: riceve un suo gettone (la password non resta sul PC)
  async pcLogin(req, b, url) {
    const dev = "PC · " + (cleanName(b.dev) || "senza nome");
    const u = await this.checkPass(req, b.user, b.pass, dev);
    if (u instanceof Response) return u;
    const now = Date.now();
    let pid = this.pilotOf(u.id);
    // lo stesso PC era collegato con il vecchio codice: i suoi giri passano all'account
    const prev = typeof b.prev === "string" && b.prev ? this.sql.exec("SELECT id, user_id FROM pilots WHERE agent_key=?", b.prev).toArray()[0] : null;
    if (prev && !prev.user_id) pid = this.linkPilot(prev.id, u.id);
    if (!pid) {
      this.sql.exec("INSERT INTO pilots(garage_id, name, agent_key, created, user_id) VALUES(0,?,?,?,?)", u.name, randomHex(18), now, u.id);
      pid = this.pilotOf(u.id);
    }
    const tok = randomHex(32);
    this.sql.exec("INSERT INTO auth(tok,user_id,kind,created,seen,exp,dev) VALUES(?,?,?,?,?,?,?)", await sha(tok), u.id, "pc", now, now, now + 3650 * DAY, dev);
    // al massimo 5 PC per persona
    this.sql.exec("DELETE FROM auth WHERE kind='pc' AND user_id=?1 AND tok NOT IN (SELECT tok FROM auth WHERE kind='pc' AND user_id=?1 ORDER BY seen DESC LIMIT 5)", u.id);
    this.log(req, u, "pc", 1, "programma collegato", dev);
    this.refreshViews();
    return json({ token: tok, pid, name: u.name, login: u.login, server: url.origin });
  }

  // radio: l'ingegnere (o l'amministratore) manda un messaggio breve al programma di un pilota, che lo legge a voce
  radio(b, u) {
    const pid = +b.p;
    if (u.role === "pilota") return fail(403, "La radio la usa l'ingegnere.");
    if (!this.canSee(u, pid)) return fail(404, NO_PILOT);
    const text = String(b.text || "").replace(/[<>`\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, " ").replace(/\s+/g, " ").trim().slice(0, 140);
    if (!text) return fail(400, "Scrivi il messaggio.");
    // al massimo un messaggio ogni 1,5 secondi per pilota e 30 al minuto per chi li manda
    const now = Date.now(), last = this.radioAt.get(pid) || 0, k = this.radioU.get(u.id);
    if (now - last < 1500) return fail(429, "Un attimo: un messaggio alla volta.");
    const fresh = k && now - k.t < 60000;
    if (fresh && k.n >= 30) return fail(429, "Troppi messaggi: aspetta un minuto.");
    const agents = this.ctx.getWebSockets("a:" + pid);
    if (!agents.length) return fail(409, "Il programma del pilota non è acceso.");
    this.radioAt.set(pid, now);
    this.radioU.set(u.id, { n: (fresh ? k.n : 0) + 1, t: fresh ? k.t : now });
    const id = ++this.radioSeq, msg = JSON.stringify({ t: "radio", id, text, lang: b.lang === "en" ? "en" : "it" });
    for (const ws of agents) { try { ws.send(msg); } catch (_) {} }
    // chi guarda lo stesso pilota vede il messaggio partire
    this.broadcast(pid, { t: "radio", d: pid, id, text, ts: now, from: u.name }, false);
    return json({ ok: true, id });
  }

  // --- amministrazione --------------------------------------------------------
  async admin(req, what, b, url, me) {
    const now = Date.now();
    const user = (id) => this.sql.exec("SELECT * FROM users WHERE id=?", +id).toArray()[0];
    const kick = (uid) => {
      for (const ws of this.ctx.getWebSockets("u:" + uid)) { try { ws.close(4003, "accesso finito"); } catch (_) {} }
    };
    const newLink = async (uid) => {
      const t = randomHex(24);
      this.sql.exec("UPDATE users SET inv_hash=?, inv_exp=? WHERE id=?", await sha(t), now + INVITE_DAYS * DAY, uid);
      return t;
    };
    if (what === "users" && req.method === "GET") return json(this.adminUsers());
    if (what === "users" && req.method === "POST") {
      const login = normLogin(b.user), name = cleanName(b.name), role = ROLES.includes(b.role) ? b.role : "";
      if (!name) return fail(400, "Scrivi il nome della persona.");
      if (!okLogin(login)) return fail(400, "Nome utente: da 3 a 24 caratteri, solo lettere minuscole, numeri, punto, trattino.");
      if (!role) return fail(400, "Scegli pilota o ingegnere.");
      if (this.sql.exec("SELECT 1 FROM users WHERE login=?", login).toArray()[0]) return fail(409, "Questo nome utente esiste già.");
      if (this.sql.exec("SELECT COUNT(*) AS n FROM users").toArray()[0].n >= 300) return fail(409, "Troppi account.");
      this.sql.exec("INSERT INTO users(login,name,role,status,created) VALUES(?,?,?,?,?)", login, name, role, "invito", now);
      const nu = this.sql.exec("SELECT * FROM users WHERE login=?", login).toArray()[0];
      const legacy = +b.link ? this.sql.exec("SELECT id FROM pilots WHERE id=? AND user_id IS NULL", +b.link).toArray()[0] : null;
      if (legacy) this.linkPilot(legacy.id, nu.id);
      const t = await newLink(nu.id);
      this.log(req, me, "amministrazione", 1, "account creato: " + login + " (" + role + ")");
      this.refreshViews();
      return json({ id: nu.id, invite: t, users: this.adminUsers() });
    }
    if (what === "user" && req.method === "POST") {
      const u = user(b.id);
      if (!u) return fail(404, "Account non trovato.");
      const self = u.id === me.id, act = String(b.act || "");
      if (self && act !== "name") return fail(400, "Questa operazione non si fa sul tuo account.");
      if (u.role === "admin" && act !== "name") return fail(400, "L'amministratore non si cambia da qui.");
      let info = "", out = {};
      if (act === "link") {
        out.invite = await newLink(u.id);
        if (u.pw) {
          // password nuova: quella vecchia smette di valere, il sito chiede di entrare di nuovo (i PC restano collegati)
          this.sql.exec("UPDATE users SET pw=NULL, salt=NULL, iter=NULL, status=CASE WHEN status='bloccato' THEN status ELSE 'invito' END WHERE id=?", u.id);
          this.sql.exec("DELETE FROM auth WHERE user_id=? AND kind='web'", u.id);
          kick(u.id);
        }
        info = "nuovo link per la password";
      } else if (act === "role") {
        if (!ROLES.includes(b.role)) return fail(400, "Ruolo non valido.");
        this.sql.exec("UPDATE users SET role=? WHERE id=?", b.role, u.id);
        if (b.role !== "ingegnere") this.sql.exec("DELETE FROM assign WHERE eng_id=?", u.id);
        if (b.role !== "pilota") this.sql.exec("DELETE FROM assign WHERE pil_id=?", u.id);
        info = "ruolo: " + b.role;
      } else if (act === "block") {
        this.sql.exec("UPDATE users SET status='bloccato' WHERE id=?", u.id);
        this.sql.exec("DELETE FROM auth WHERE user_id=?", u.id);
        kick(u.id);
        const pid = this.pilotOf(u.id);
        if (pid) for (const ws of this.ctx.getWebSockets("a:" + pid)) { try { ws.close(4001, "account bloccato"); } catch (_) {} }
        info = "bloccato";
      } else if (act === "unblock") {
        this.sql.exec("UPDATE users SET status=CASE WHEN pw IS NULL THEN 'invito' ELSE 'attivo' END WHERE id=?", u.id);
        info = "sbloccato";
      } else if (act === "name") {
        const name = cleanName(b.name);
        if (!name) return fail(400, "Scrivi il nome.");
        this.sql.exec("UPDATE users SET name=? WHERE id=?", name, u.id);
        info = "nome: " + name;
      } else if (act === "assign") {
        if (u.role !== "ingegnere") return fail(400, "Si assegnano piloti solo agli ingegneri.");
        const ids = (Array.isArray(b.pilots) ? b.pilots : []).map(Number).filter((x) => x > 0).slice(0, 200);
        this.sql.exec("DELETE FROM assign WHERE eng_id=?", u.id);
        for (const id of ids) {
          if (this.sql.exec("SELECT 1 FROM users WHERE id=? AND role='pilota'", id).toArray()[0]) this.sql.exec("INSERT OR IGNORE INTO assign(eng_id,pil_id) VALUES(?,?)", u.id, id);
        }
        info = "piloti assegnati: " + this.sql.exec("SELECT COUNT(*) AS n FROM assign WHERE eng_id=?", u.id).toArray()[0].n;
      } else if (act === "legacy") {
        const lp = this.sql.exec("SELECT id FROM pilots WHERE id=? AND user_id IS NULL", +b.pilot).toArray()[0];
        if (!lp) return fail(404, NO_PILOT);
        this.linkPilot(lp.id, u.id);
        info = "dati del vecchio codice collegati";
      } else if (act === "delete") {
        this.sql.exec("DELETE FROM auth WHERE user_id=?", u.id);
        this.sql.exec("DELETE FROM assign WHERE eng_id=? OR pil_id=?", u.id, u.id);
        const pid = this.pilotOf(u.id);
        // i giri restano, tra i dati senza account
        if (pid) {
          this.sql.exec("UPDATE pilots SET user_id=NULL WHERE id=?", pid);
          for (const ws of this.ctx.getWebSockets("a:" + pid)) { try { ws.close(4001, "account eliminato"); } catch (_) {} }
        }
        this.sql.exec("DELETE FROM users WHERE id=?", u.id);
        kick(u.id);
        info = "account eliminato";
      } else return fail(400, "Operazione sconosciuta.");
      this.log(req, me, "amministrazione", 1, u.login + ": " + info);
      this.refreshViews();
      return json({ ...out, users: this.adminUsers() });
    }
    if (what === "legacy" && req.method === "POST") {
      const lp = this.sql.exec("SELECT id, name FROM pilots WHERE id=? AND user_id IS NULL", +b.id).toArray()[0];
      if (!lp) return fail(404, NO_PILOT);
      this.dropPilot(lp.id);
      this.log(req, me, "amministrazione", 1, "dati senza account eliminati: " + lp.name);
      this.refreshViews();
      return json({ users: this.adminUsers() });
    }
    if (what === "data") return json(this.adminData(url));
    if (what === "export") return json(this.exportAll());
    return fail(404, "Percorso sconosciuto.");
  }

  adminUsers() {
    const now = Date.now();
    const pil = new Map(this.sql.exec(
      "SELECT p.id, p.user_id, p.last_seen, p.name, (SELECT COUNT(*) FROM laps l WHERE l.pilot_id=p.id) AS laps FROM pilots p").toArray().map((r) => [r.id, r]));
    const byUser = new Map([...pil.values()].filter((r) => r.user_id).map((r) => [r.user_id, r]));
    const asg = new Map();
    for (const r of this.sql.exec("SELECT eng_id, pil_id FROM assign")) {
      if (!asg.has(r.eng_id)) asg.set(r.eng_id, []);
      asg.get(r.eng_id).push(r.pil_id);
    }
    const pcs = new Map();
    for (const r of this.sql.exec("SELECT user_id, dev, seen FROM auth WHERE kind='pc' ORDER BY seen DESC")) {
      if (!pcs.has(r.user_id)) pcs.set(r.user_id, []);
      pcs.get(r.user_id).push({ dev: r.dev, seen: r.seen });
    }
    const users = this.sql.exec("SELECT id, login, name, role, status, created, last_login, inv_exp, pw_at FROM users ORDER BY role='admin' DESC, name COLLATE NOCASE").toArray().map((u) => {
      const p = byUser.get(u.id);
      return { ...u, invite: u.status === "invito" || (u.inv_exp > now) ? { exp: u.inv_exp, valid: u.inv_exp > now } : null,
               pilot: p ? { id: p.id, game: p.name, laps: p.laps, lastSeen: p.last_seen, online: this.ctx.getWebSockets("a:" + p.id).length > 0 } : null,
               assigned: asg.get(u.id) || [], pcs: pcs.get(u.id) || [] };
    });
    const legacy = [...pil.values()].filter((r) => !r.user_id).sort((a, b) => b.last_seen - a.last_seen)
      .map((r) => ({ id: r.id, name: r.name, laps: r.laps, lastSeen: r.last_seen, online: this.ctx.getWebSockets("a:" + r.id).length > 0 }));
    return { users, legacy };
  }

  // giri, sessioni e registro, con i filtri del pannello
  adminData(url) {
    const q = (k) => url.searchParams.get(k) || "";
    const what = q("what"), pid = +q("pilot") || 0, track = q("track"), car = q("car"), days = +q("days") || 0;
    const since = days ? Date.now() - days * DAY : 0;
    const who = "COALESCE(x.name, p.name)";
    const opts = () => ({
      pilots: this.sql.exec(`SELECT p.id, ${who} AS name FROM pilots p LEFT JOIN users x ON x.id=p.user_id ORDER BY name COLLATE NOCASE`).toArray(),
      tracks: this.sql.exec("SELECT DISTINCT track FROM sessions WHERE track<>'' ORDER BY track").toArray().map((r) => r.track),
      cars: this.sql.exec("SELECT DISTINCT car FROM sessions WHERE car<>'' ORDER BY car").toArray().map((r) => r.car),
    });
    if (what === "laps") {
      const w = ["l.ts >= ?"], a = [since];
      if (pid) { w.push("l.pilot_id=?"); a.push(pid); }
      if (track) { w.push("l.track=?"); a.push(track); }
      if (car) { w.push("l.car=?"); a.push(car); }
      if (q("valid") === "1") w.push("l.invalid=0 AND l.pit=0 AND l.time>0");
      const where = w.join(" AND ");
      const n = this.sql.exec(`SELECT COUNT(*) AS n FROM laps l WHERE ${where}`, ...a).toArray()[0].n;
      const rows = this.sql.exec(
        `SELECT l.id, l.pilot_id, ${who} AS pilot, l.track, l.car, l.cls, l.lap, l.time, l.s1, l.s2, l.vmax, l.fuel, l.ve, l.invalid, l.pit, l.place, l.ts, s.stype
         FROM laps l JOIN pilots p ON p.id=l.pilot_id LEFT JOIN users x ON x.id=p.user_id LEFT JOIN sessions s ON s.id=l.session_id
         WHERE ${where} ORDER BY l.ts DESC LIMIT 1000`, ...a).toArray();
      return { n, rows, ...opts() };
    }
    if (what === "sessions") {
      const w = ["s.started >= ?"], a = [since];
      if (pid) { w.push("s.pilot_id=?"); a.push(pid); }
      if (track) { w.push("s.track=?"); a.push(track); }
      if (car) { w.push("s.car=?"); a.push(car); }
      const where = w.join(" AND ");
      const n = this.sql.exec(`SELECT COUNT(*) AS n FROM sessions s WHERE ${where}`, ...a).toArray()[0].n;
      const rows = this.sql.exec(
        `SELECT s.id, s.pilot_id, ${who} AS pilot, s.started, s.track, s.car, s.cls, s.stype, s.laps, s.best,
                (SELECT MAX(l.ts) FROM laps l WHERE l.session_id=s.id) AS ended
         FROM sessions s JOIN pilots p ON p.id=s.pilot_id LEFT JOIN users x ON x.id=p.user_id
         WHERE ${where} ORDER BY s.started DESC LIMIT 500`, ...a).toArray();
      return { n, rows, ...opts() };
    }
    if (what === "log") {
      const w = ["ts >= ?"], a = [since];
      if (q("user")) { w.push("login=?"); a.push(normLogin(q("user"))); }
      if (q("ev")) { w.push("ev=?"); a.push(q("ev")); }
      if (q("ok") === "0") w.push("ok=0");
      const where = w.join(" AND ");
      const n = this.sql.exec(`SELECT COUNT(*) AS n FROM log WHERE ${where}`, ...a).toArray()[0].n;
      const rows = this.sql.exec(`SELECT id, ts, login, ev, ok, dev, place, info FROM log WHERE ${where} ORDER BY id DESC LIMIT 500`, ...a).toArray();
      return {
        n, rows,
        users: this.sql.exec("SELECT DISTINCT login FROM log WHERE login<>'' ORDER BY login").toArray().map((r) => r.login),
        evs: this.sql.exec("SELECT DISTINCT ev FROM log ORDER BY ev").toArray().map((r) => r.ev),
      };
    }
    return { n: 0, rows: [] };
  }

  // tutto per il file Excel (niente password né gettoni)
  exportAll() {
    const who = "COALESCE(x.name, p.name)";
    return {
      at: Date.now(),
      users: this.sql.exec(
        "SELECT u.id, u.login, u.name, u.role, u.status, u.created, u.last_login, (SELECT p.id FROM pilots p WHERE p.user_id=u.id) AS pilot_id FROM users u ORDER BY u.name COLLATE NOCASE").toArray(),
      assign: this.sql.exec("SELECT e.login AS eng, x.login AS pil FROM assign a JOIN users e ON e.id=a.eng_id JOIN users x ON x.id=a.pil_id ORDER BY e.login, x.login").toArray(),
      sessions: this.sql.exec(
        `SELECT s.id, ${who} AS pilot, x.login, s.started, s.track, s.car, s.cls, s.stype, s.laps, s.best
         FROM sessions s JOIN pilots p ON p.id=s.pilot_id LEFT JOIN users x ON x.id=p.user_id ORDER BY s.started DESC LIMIT 20000`).toArray(),
      laps: this.sql.exec(
        `SELECT l.id, l.session_id, ${who} AS pilot, x.login, l.track, l.car, l.cls, l.lap, l.time, l.s1, l.s2, l.vmax, l.fuel, l.ve,
                l.fuel_left, l.ve_left, l.place, l.track_temp, l.rain, l.invalid, l.pit, l.ts
         FROM laps l JOIN pilots p ON p.id=l.pilot_id LEFT JOIN users x ON x.id=p.user_id ORDER BY l.ts DESC LIMIT 50000`).toArray(),
      log: this.sql.exec("SELECT ts, login, ev, ok, dev, place, info FROM log ORDER BY id DESC LIMIT 20000").toArray(),
    };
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

  summary(pid) {
    const l = this.live.get(pid);
    if (!l || Date.now() - l.ts > 20000 || !l.s) return null;
    const s = l.s;
    return { track: s.track, car: s.car, cls: s.cls, lap: s.lap, place: s.place, last: s.last, best: s.best,
             session: s.sessionName, connected: !!s.connected, ts: l.ts };
  }

  // --- WebSocket ------------------------------------------------------------
  async wsAgent(req, url) {
    if (req.headers.get("upgrade") !== "websocket") return fail(426, "Serve una connessione WebSocket.");
    const tok = url.searchParams.get("tok") || "", key = url.searchParams.get("key") || "";
    let p = null;
    if (/^[a-f0-9]{64}$/.test(tok)) {
      const h = await sha(tok);
      const a = this.sql.exec("SELECT a.user_id, u.name, u.status FROM auth a JOIN users u ON u.id=a.user_id WHERE a.tok=? AND a.kind='pc'", h).toArray()[0];
      if (!a || a.status !== "attivo") return fail(403, "Accesso del PC non valido: nel programma entra di nuovo con utente e password.");
      let pid = this.pilotOf(a.user_id);
      if (!pid) {
        this.sql.exec("INSERT INTO pilots(garage_id, name, agent_key, created, user_id) VALUES(0,?,?,?,?)", a.name, randomHex(18), Date.now(), a.user_id);
        pid = this.pilotOf(a.user_id);
      }
      this.sql.exec("UPDATE auth SET seen=? WHERE tok=?", Date.now(), h);
      p = { id: pid, name: a.name };
    } else if (key) {
      // programmi 2.5 e precedenti, collegati con il vecchio codice
      p = this.sql.exec("SELECT id, name FROM pilots WHERE agent_key=?", key).toArray()[0];
    }
    if (!p) return fail(403, "Collegamento non valido: nel programma entra con utente e password.");
    // una sola connessione per pilota: la nuova sostituisce la vecchia
    for (const old of this.ctx.getWebSockets("a:" + p.id)) { try { old.close(4000, "sostituita"); } catch (_) {} }
    const pair = new WebSocketPair();
    const v = +(url.searchParams.get("v") || 0) || 0, ms = this.agentRate(p.id, v);
    this.ctx.acceptWebSocket(pair[1], ["agent", "a:" + p.id]);
    pair[1].serializeAttachment({ role: "agent", pid: p.id, v, ms });
    pair[1].send(JSON.stringify({ t: "hello", driver: { id: p.id, name: p.name }, ms }));
    this.sql.exec("UPDATE pilots SET last_seen=? WHERE id=?", Date.now(), p.id);
    this.broadcast(p.id, { t: "agent", d: p.id, on: true }, true);
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  async wsView(req, url) {
    if (req.headers.get("upgrade") !== "websocket") return fail(426, "Serve una connessione WebSocket.");
    if (!this.originOk(req)) return fail(403, "Richiesta non valida.");
    const u = await this.me(req);
    if (!u) return fail(401, NEED_LOGIN);
    const q = url.searchParams.get("p") || "all";
    const all = q === "all";
    const pid = all ? 0 : +q;
    const vis = this.visible(u);
    if (!all && !(vis === null ? this.sql.exec("SELECT 1 FROM pilots WHERE id=?", pid).toArray()[0] : vis.has(pid))) return fail(404, NO_PILOT);
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1], ["view", all ? "all" : "v:" + pid, "u:" + u.id, "s:" + u.tok.slice(0, 16)]);
    pair[1].serializeAttachment({ role: "view", pid, uid: u.id, adm: vis === null, vis: vis === null ? null : [...vis] });
    if (all) {
      pair[1].send(JSON.stringify({ t: "pilots", pilots: this.pilotsFor(u) }));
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

  // a chi guarda quel pilota; con alsoAll anche a chi guarda la lista ed è autorizzato a vederlo
  broadcast(pid, obj, alsoAll) {
    const msg = JSON.stringify(obj);
    for (const ws of this.ctx.getWebSockets("v:" + pid)) { try { ws.send(msg); } catch (_) {} }
    if (alsoAll) this.toAll(pid, msg);
  }
  toAll(pid, msg) {
    if (typeof msg !== "string") msg = JSON.stringify(msg);
    for (const ws of this.ctx.getWebSockets("all")) {
      const a = ws.deserializeAttachment() || {};
      if (a.adm || (a.vis && a.vis.includes(pid))) { try { ws.send(msg); } catch (_) {} }
    }
  }

  async webSocketMessage(ws, raw) {
    this.tick();
    const att = ws.deserializeAttachment() || {};
    if (typeof raw !== "string") return;
    if (raw === "ping") { ws.send("pong"); return; }
    let m;
    try { m = JSON.parse(raw); } catch (_) { return; }
    if (att.role !== "agent") return; // chi guarda non invia dati
    const pid = att.pid;
    if (m.t === "radio_ok") {
      // il programma ha ricevuto il messaggio dell'ingegnere
      this.broadcast(pid, { t: "radio_ok", d: pid, id: +m.id || 0 }, false);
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
        this.nameFromGame(pid, m.stand);
      }
      this.broadcast(pid, out, false);
      if (full && entry.n % 5 === 1) this.toAll(pid, { t: "sum", d: pid, live: this.summary(pid) });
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
        this.broadcast(pid, { t: "track", d: pid, name }, true);
      }
      return;
    }
    if (m.t === "lap") {
      const id = this.saveLap(pid, m);
      ws.send(JSON.stringify({ t: "ack", uid: m.uid, id }));
      if (id) this.broadcast(pid, { t: "lap", d: pid, id }, true);
      return;
    }
    if (m.t === "bye") {
      this.live.delete(pid);
      this.broadcast(pid, { t: "agent", d: pid, on: false }, true);
    }
  }

  // il nome dal gioco (la sua riga in classifica): si vede per i piloti senza account
  nameFromGame(pid, stand) {
    if (!Array.isArray(stand)) return;
    const me = stand.find((r) => r && r.me);
    const name = me ? cleanName(me.name) : "";
    if (!name || this.names.get(pid) === name) return;
    this.names.set(pid, name);
    this.sql.exec("UPDATE pilots SET name=? WHERE id=?", name, pid);
    const r = this.sql.exec("SELECT user_id FROM pilots WHERE id=?", pid).toArray()[0];
    if (r && !r.user_id) this.toAll(pid, { t: "name", d: pid, name });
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
        this.broadcast(att.pid, { t: "agent", d: att.pid, on: false }, true);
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
