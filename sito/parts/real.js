// ---------- dati veri: il pilota scelto, la sua sessione, la pista disegnata dal gioco ----------
// Un solo collegamento al server per il pilota che si guarda: ci lavorano tutte le pagine.
// I dati arrivano a pacchetti (di solito uno al secondo): il sito li riproduce con un piccolo ritardo,
// così auto, pedali e volante si muovono fluidi.
const RL = {pid: 0, manual: false, ws: null, got: false, wait: 1000, timer: 0, online: false,
  s: null, sAt: 0, stand: [], c: [], cAt: 0, delay: 1250, delayT: 1250, ms: 1000, off: null, ow: [], lastStamp: 0, need: [], paused: false, drT: 0,
  track: '', trackWant: '', trackBusy: false, trackMiss: 0,
  laps: [], lapsFor: '', lapsBusy: false, lapsAgain: false, prof: {}, profBusy: {},
  msgs: [], seenAl: new Set(), yq: [], yi: 0, dq: [], g: [], gm: {lat: 0, brk: 0, lap: -1}, trT: 0, gN: 0, latC: 0, lonC: 0, gh: [], trend: {}, lapStarts: [], lapStarts: [],
  ps: {speed: 0, gear: 0, thr: 0, brk: 0, steer: 0, rpm: 0, delta: NaN, lat: 0, lon: 0, d: 0}, rid: 0};
let R = null;
const DATA_VIEWS = ['live', 'auto', 'traiettorie', 'volante', 'analisi'];
const rlOn = () => !!(TM.on && TM.code);
const nn = v => v == null ? NaN : v;
// riscrive un pezzo di pagina solo se è cambiato (meno lavoro per il telefono)
const setH = (el, h) => { if (el && el._h !== h){ el._h = h; el.innerHTML = h; } };
// classi del gioco -> classi del sito
const mapCls = s => { s = String(s || '').toLowerCase(); return /hyper|lmh|lmdh/.test(s) ? 'HY' : /p2/.test(s) ? 'P2' : /p3/.test(s) ? 'P3' : /gte/.test(s) ? 'GTE' : 'GT3'; };
const carModel = s => String(s || '').replace(/#\s*\d+/, '').replace(/:.*$/, '').replace(/\s+/g, ' ').trim();
const inPista = d => !!(d && d.live && d.live.connected);
// ---------- chi si guarda ----------
function rlPick(){
  // quello scelto a mano; se no chi è in pista, se no chi ha il PC acceso, se no il primo
  const cur = TM.drv.find(d => d.id === RL.pid);
  if (cur && (RL.manual || inPista(cur) || !TM.drv.some(inPista))) return cur.id;
  const l = TM.drv.find(inPista) || TM.drv.find(d => d.online) || TM.drv[0];
  return l ? l.id : 0;
}
function rlSelect(pid, manual){
  if (manual){ RL.manual = true; prefs.pid = pid; save(); }
  if (pid === RL.pid && (RL.ws || RL.timer)) return;
  RL.pid = pid; rlReset(); rlConnect(); rlPaint();
}
// dopo ogni aggiornamento della lista dei piloti: collegati a chi va guardato
function rlEnsure(){
  if (!rlOn()){ if (RL.pid || RL.ws) rlStop(); else rlPaint(); return; }
  const pid = rlPick();
  if (pid !== RL.pid) rlSelect(pid);
  else if (pid && !RL.ws && !RL.timer) rlConnect();
  rlPaint();
}
D.addEventListener('visibilitychange', () => {
  if (D.hidden){ if (RL.ws || RL.timer){ rlClose(); RL.paused = true; } }
  else if (RL.paused){ RL.paused = false; RL.wait = 1000; if (rlOn() && RL.pid) rlConnect(); }
});
function rlStop(){ rlClose(); RL.pid = 0; RL.manual = false; rlReset(); rlPaint(); if (view === 'diretta') drOpen(); }
function rlReset(){
  Object.assign(RL, {gh: [], trend: {}, lapStarts: [], s: null, stand: [], c: [], online: false, got: false, yq: [], yi: 0, dq: [], g: [], msgs: [], seenAl: new Set(), laps: [], lapsFor: '', prof: {}, trT: 0, wait: 1000, off: null, ow: [], lastStamp: 0, need: [], delayT: 1250});
  RL.gm = {lat: 0, brk: 0, lap: -1};
  R = null; RL.rid++;
  TRC.v.fill(0); TRC.th.fill(0); TRC.br.fill(0); TRC.st.fill(0);
  AN.a = ''; AN.b = ''; AN.d = null; SG.inp = null; SQ.at = 0; UI.radioDirty = true; UI.lapsDirty = true;
}
function rlClose(){ clearTimeout(RL.timer); RL.timer = 0; if (RL.ws){ const w = RL.ws; RL.ws = null; try { w.onclose = null; w.close(); } catch (e) {} } }
function rlConnect(){
  rlClose();
  if (!rlOn() || !RL.pid) return;
  let ws;
  try { ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws/view?c=' + encodeURIComponent(TM.code) + '&p=' + RL.pid); } catch (e) { return; }
  RL.ws = ws; RL.got = false;
  ws.onmessage = e => { if (RL.ws !== ws) return; let m; try { m = JSON.parse(e.data); } catch (x) { return; } rlMsg(m); };
  ws.onclose = async () => {
    if (RL.ws !== ws) return;
    RL.ws = null; RL.online = false; R = null; rlPaint();
    // senza risposta: forse il codice è cambiato o il pilota è stato tolto
    if (!RL.got){ await tmLoad(); if (!TM.code){ rlStop(); return; } if (!TM.drv.some(d => d.id === RL.pid)){ RL.manual = false; RL.pid = rlPick(); rlReset(); } }
    if (view === 'diretta') drOpen();
    RL.timer = setTimeout(() => { RL.timer = 0; rlConnect(); }, RL.wait); RL.wait = Math.min(RL.wait * 2, 20000);
  };
}
function rlMsg(m){
  if (m.t === 'hello'){ RL.got = true; RL.wait = 1000; RL.online = m.online; if (m.stand) RL.stand = m.stand; if (m.s) rlLive(m.s, null, m.c, m.ms); else rlPaint(); }
  else if (m.t === 'live' && m.d === RL.pid){
    RL.online = true; if (m.stand){ RL.stand = m.stand; rlTrends(); }
    // messaggio completo (con lo stato) o veloce (solo i campioni, 4 al secondo quando qualcuno guarda)
    if (m.s) rlLive(m.s, m.q, m.c, m.ms); else rlFast(m.q, m.ms);
  }
  else if (m.t === 'agent' && m.d === RL.pid){ RL.online = m.on; if (!m.on){ RL.s = null; R = null; } rlPaint(); }
  else if (m.t === 'track' && m.d === RL.pid){ RL.trackMiss = 0; if (RL.s && m.name === RL.s.track && !TC['g:' + m.name]) rlTrack(m.name); }
  else if (m.t === 'lap' && m.d === RL.pid) rlLaps();
  else if ((m.t === 'radio' || m.t === 'radio_ok') && m.d === RL.pid) rqMsg(m);
  if (view === 'diretta' && (m.t !== 'live' || Date.now() - RL.drT > 300)){ RL.drT = Date.now(); drDraw(); }
}
// un messaggio dal programma: sessione, campioni del pilota, posizione delle auto
function rlLive(s, q, c, ms){
  const prev = RL.s, now = performance.now();
  RL.s = s; RL.sAt = now;
  if (!s || !s.connected){ R = null; rlPaint(); return; }
  if (prev && (prev.track !== s.track || prev.session !== s.session)){ RL.gh = []; RL.trend = {}; RL.lapStarts = []; }
  if (prev && prev.track !== s.track){ RL.prof = {}; RL.laps = []; RL.lapsFor = ''; RL.yq = []; RL.dq = []; RL.off = null; }
  const st = rlSamples(q, ms, now);
  // inizio del giro in tempo di gioco: ultimo campione meno il tempo nel giro
  if (q && q.length && s.timeIntoLap > .5) lapStartAdd(q[q.length - 1][0] - s.timeIntoLap);
  // le posizioni delle auto sono prese insieme all'ultimo campione
  if (c){ RL.c = c; RL.cAt = now; RL.cStamp = st || now - 60; }
  if (s.alerts) for (const a of s.alerts){
    if (RL.seenAl.has(a.id)) continue;
    RL.seenAl.add(a.id);
    if (a.level === 'radio'){
      // un messaggio dell'ingegnere già in lista (partito da qui o da un altro telefono): solo la conferma
      const x = RL.msgs.find(q => q.k === 'radio' && q.tx === a.text && Date.now() - q.at < 120000);
      if (x){ x.ok = true; UI.radioDirty = true; continue; }
      RL.msgs.push({t: a.t, k: 'radio', tx: a.text, ok: true, at: Date.now()});
    } else {
      RL.msgs.push({t: a.t, k: a.level === 'crit' || a.level === 'warn' ? 'warn' : 'info', tx: a.text});
      if (prev){ speak(a.text); if (a.level === 'crit' && navigator.vibrate) try { navigator.vibrate([220, 120, 220]); } catch (e) {} }
    }
    if (RL.msgs.length > 40) RL.msgs.shift();
    UI.radioDirty = true;
  }
  if (RL.track !== s.track || !TC['g:' + s.track]) rlTrack(s.track);
  if (RL.lapsFor !== RL.pid + '|' + s.track + '|' + s.lapsCount) rlLaps();
  rlBuild();
}
// i soli campioni, tra un messaggio completo e l'altro
function rlFast(q, ms){ rlSamples(q, ms, performance.now()); }
// Ogni campione ha il tempo del gioco: diventa tempo del browser con lo scarto più piccolo visto (il messaggio
// arrivato più in fretta). Il ritardo della riproduzione si adatta a quanto tardano davvero i messaggi:
// con 4 messaggi al secondo resta intorno a mezzo secondo.
function rlSamples(q, ms, now){
  if (ms > 0) RL.ms = ms;
  if (!q || !q.length) return 0;
  const tl = q[q.length - 1][0] * 1000, o = now - tl, W = RL.ow;
  if (!(tl === tl)) return 0;
  W.push(o); if (W.length > 8) W.shift();
  if (RL.off == null || Math.abs(o - RL.off) > 5000){ RL.off = o; W.length = 0; W.push(o); RL.lastStamp = 0; RL.need = []; }
  else if (o < RL.off) RL.off = o;
  // dopo una pausa del gioco lo scarto cresce e resta alto: si riparte da lì
  else if (W.length >= 8){ const mn = Math.min(...W); if (mn > RL.off + 150) RL.off = mn; }
  for (const x of q) rlSample(x, x[0] * 1000 + RL.off);
  // quanto deve aspettare la riproduzione perché ci sia sempre un campione: arrivo di adesso meno il campione più nuovo di prima
  if (RL.lastStamp){ const e = now - RL.lastStamp; if (e > 0 && e < 4000){ RL.need.push(e); if (RL.need.length > 40) RL.need.shift(); } }
  RL.lastStamp = tl + RL.off;
  const a = RL.need.slice().sort((x, y) => x - y), p = a.length >= 4 ? a[Math.floor(a.length * .9)] : RL.ms + 300;
  RL.delayT = clamp(p + 60, 200, 16000);
  return RL.lastStamp;
}
// campioni (25 al secondo con il programma 2.4): [tempo, metri nel giro, km/h, gas, freno, sterzo, marcia, giri motore, delta, g laterale, g longitudinale]
function rlSample(x, t){
  const yq = RL.yq, lastT = yq.length ? yq[yq.length - 1].t : -1e9;
  if (t <= lastT) t = lastT + 1;
  const d = nn(x[1]), dl = nn(x[8]), gt = nn(x[0]), pv = yq[yq.length - 1];
  // passaggio sul traguardo tra due campioni: lì comincia il giro
  const L = R ? R.T.L : RL.s && RL.s.trackLen || 0;
  if (pv && L && pv.d > L * .7 && d < L * .3 && gt > pv.gt){ const a = L - pv.d, f = a / Math.max(1, a + d); lapStartAdd(pv.gt + (gt - pv.gt) * f); }
  yq.push({t, gt, d, v: nn(x[2]), th: nn(x[3]), br: nn(x[4]), st: nn(x[5]), g: x[6] || 0, rpm: nn(x[7]), dl, la: nn(x[9]), lo: nn(x[10])});
  while (yq.length > 2 && yq[0].t < t - 30000) yq.shift();
  // verso delle forze g: in curva verso dove si sterza, in frenata negativo
  const st = nn(x[5]), la = nn(x[9]), lo = nn(x[10]), th = nn(x[3]), br = nn(x[4]);
  if (Math.abs(st) > .05 && Math.abs(la) > .3) RL.latC = clamp(RL.latC + la * st, -50, 50);
  if ((br > .3 || th > .9) && lo === lo) RL.lonC = clamp(RL.lonC + lo * (th - br), -50, 50);
  // delta lungo il giro in corso
  if (d === d){
    if (RL.dq.length && d < RL.dq[RL.dq.length - 1][0] - 200) RL.dq = [];
    RL.dq.push([d, dl]); if (RL.dq.length > 9000) RL.dq.shift();
  }
}
// il campione al tempo t (ms del browser), a metà tra i due vicini
function smpAt(t){
  const q = RL.yq, n = q.length; if (!n) return null;
  if (t <= q[0].t) return q[0];
  if (t >= q[n - 1].t) return q[n - 1];
  let i = RL.yi; if (!(i < n - 1) || q[i].t > t) i = 0;
  while (i < n - 2 && q[i + 1].t <= t) i++;
  RL.yi = i;
  const a = q[i], b = q[i + 1];
  if (b.t - a.t > 1000) return t - a.t < 200 ? a : b;
  const f = (t - a.t) / Math.max(1, b.t - a.t), L = R ? R.T.L : 1e9;
  let dd = b.d - a.d; if (dd < -L / 2) dd += L; if (dd > L / 2) dd -= L;
  const m = (x, y) => x !== x || y !== y ? (f < .5 ? x : y) : x + (y - x) * f;
  return {t, gt: m(a.gt, b.gt), d: a.d + dd * f, v: m(a.v, b.v), th: m(a.th, b.th), br: m(a.br, b.br), st: m(a.st, b.st), g: f < .5 ? a.g : b.g, rpm: m(a.rpm, b.rpm), dl: m(a.dl, b.dl), la: m(a.la, b.la), lo: m(a.lo, b.lo)};
}
// ---------- pista: dal disegno del programma (un punto ogni 10 m) alla pista del sito ----------
function trackFromPts(name, len, step, p){
  const n = Math.floor(p.length / 3); if (n < 30 || !(len > 300)) return null;
  // il gioco usa coordinate "mano sinistra": la x si specchia per il disegno
  let X = new Float64Array(n), Z = new Float64Array(n);
  for (let i = 0; i < n; i++){ X[i] = -p[i * 3] / 10; Z[i] = p[i * 3 + 2] / 10; }
  X = gsm(X, 1); Z = gsm(Z, 1);
  const N = Math.max(60, Math.round(len / 4)), x = new Float64Array(N), z = new Float64Array(N);
  for (let i = 0; i < N; i++){
    const s = i * len / N / step - .5, a = Math.floor(s), f = s - a, ia = ((a % n) + n) % n, ib = (ia + 1) % n;
    x[i] = X[ia] + (X[ib] - X[ia]) * f; z[i] = Z[ia] + (Z[ib] - Z[ia]) * f;
  }
  return makeTrack('g:' + name, {n: name, race: name, w: 13, pit: 25}, x, z, len);
}
function rlTrack(name){
  if (!name || RL.trackBusy) return;
  if (TC['g:' + name]){ RL.track = name; return; }
  if (RL.trackWant === name && Date.now() - RL.trackMiss < 15000) return;
  RL.trackBusy = true; RL.trackWant = name;
  tmApi('api/track', {code: TM.code, name}).then(j => {
    if (trackFromPts(name, j.len, j.step || 10, j.p || [])){ RL.track = name; rlBuild(); }
    else RL.trackMiss = Date.now();
  }).catch(() => { RL.trackMiss = Date.now(); }).then(() => { RL.trackBusy = false; });
}
// ---------- giri registrati (server) e profili dai giri con traccia ----------
function rlLaps(){
  if (!RL.pid || !TM.code) return;
  if (RL.lapsBusy){ RL.lapsAgain = true; return; }
  const pid = RL.pid;
  RL.lapsBusy = true; RL.lapsAgain = false; RL.lapsFor = pid + '|' + (RL.s ? RL.s.track : '') + '|' + (RL.s ? RL.s.lapsCount : '');
  tmApi('api/laps', {code: TM.code, p: pid}).then(rows => {
    if (pid !== RL.pid) return;
    RL.laps = Array.isArray(rows) ? rows : []; UI.lapsDirty = true;
    if (R && view === 'analisi') drawAnalisi();
    if (R && view === 'traiettorie' && G3 && G3.grp && !G3.cmp.on) buildLine3D();
  }).catch(() => {}).then(() => { RL.lapsBusy = false; if (RL.lapsAgain && pid === RL.pid) rlLaps(); });
}
const lapsHere = () => RL.laps.filter(l => RL.s && l.track === RL.s.track).sort((a, b) => a.id - b.id);
// i giri della sessione in corso: registrati dopo l'inizio della sessione
const sesLaps = () => { const s = RL.s; if (!s) return []; const t0 = Date.now() - (s.et || 0) * 1000 - 30000, ls = lapsHere(), l = ls.filter(x => x.ts >= t0).pop(); return l ? ls.filter(x => x.session_id === l.session_id) : []; };
const cleanLap = l => l.time > 0 && !l.invalid && !l.pit;
// profilo di un giro sui punti della pista: velocità, pedali, marce, tempo e traiettoria vera
function profFromTrace(T, tr, lap){
  const N = T.N, n = tr.d.length, P = {v: new Float64Array(N), thr: new Float32Array(N), brk: new Float32Array(N), gear: new Uint8Array(N), str: new Float32Array(N), X: new Float32Array(N), Z: new Float32Array(N), n: new Float64Array(N), t: new Float64Array(N + 1), seg: new Float64Array(N)};
  const tEnd = lap.time > 0 ? lap.time : tr.tm[n - 1] + (T.L - tr.d[n - 1]) / Math.max(5, tr.v[n - 1] / 3.6);
  const num = a => { for (let k = 0; k < n; k++) a[k] = +a[k] || 0; };
  ['d', 'v', 't', 'b', 'g', 's', 'x', 'z', 'tm'].forEach(k => num(tr[k]));
  let j = 0;
  for (let i = 0; i < N; i++){
    const s = i * T.ds;
    while (j < n - 2 && tr.d[j + 1] < s) j++;
    const d0 = tr.d[j], d1 = tr.d[j + 1], f = s <= d0 ? 0 : clamp((s - d0) / Math.max(1e-6, d1 - d0), 0, 1), lin = a => a[j] + (a[j + 1] - a[j]) * f;
    P.v[i] = Math.max(1, lin(tr.v)) / 3.6; P.thr[i] = clamp(lin(tr.t), 0, 1); P.brk[i] = clamp(lin(tr.b), 0, 1); P.gear[i] = Math.max(0, f < .5 ? tr.g[j] : tr.g[j + 1]); P.str[i] = lin(tr.s);
    P.X[i] = -lin(tr.x); P.Z[i] = lin(tr.z);
    let tm = lin(tr.tm);
    if (s < d0) tm = tr.tm[0] * s / Math.max(1, d0);
    if (s > tr.d[n - 1]) tm = tr.tm[n - 1] + (tEnd - tr.tm[n - 1]) * (s - tr.d[n - 1]) / Math.max(1, T.L - tr.d[n - 1]);
    P.t[i] = tm;
    P.n[i] = clamp((P.X[i] - T.x[i]) * T.nx[i] + (P.Z[i] - T.z[i]) * T.nz[i], -T.w / 2 - 2, T.w / 2 + 2);
  }
  for (let i = 1; i < N; i++) if (P.t[i] < P.t[i - 1]) P.t[i] = P.t[i - 1];
  P.t[N] = Math.max(tEnd, P.t[N - 1]); P.T = P.t[N];
  for (let i = 0; i < N; i++){ const k = (i + 1) % N; P.seg[i] = Math.hypot(P.X[k] - P.X[i], P.Z[k] - P.Z[i]) || T.ds; }
  P.tS = lap.s1 > 0 && lap.s2 > 0 ? [lap.s1, lap.s1 + lap.s2] : [P.t[T.sec[0]], P.t[T.sec[1]]];
  P.err = null;
  return P;
}
// carica (una volta) la traccia di un giro e ne fa il profilo; intanto torna null
function lapProf(lap, done){
  const T = R && R.T; if (!T || !lap || !lap.has_trace) return null;
  const key = T.id + '|' + lap.id;
  if (RL.prof[key]) return RL.prof[key];
  if (RL.prof[key] === false) return null;
  if (!RL.profBusy[key]){
    RL.profBusy[key] = 1;
    tmApi('api/trace', {code: TM.code, id: lap.id}).then(j => {
      const tr = JSON.parse(j.data);
      if (!tr || !tr.d || tr.d.length < 20){ RL.prof[key] = false; return; }
      RL.prof[key] = profFromTrace(T, tr, lap);
      // i settori veri del gioco segnano dove finiscono S1 e S2 sulla pista
      if (lap.s1 > 0 && lap.s2 > 0 && !T.secReal){
        const P = RL.prof[key], f = tt => { let i = 0; while (i < T.N - 1 && P.t[i] < tt) i++; return i; };
        T.sec = [f(lap.s1), f(lap.s1 + lap.s2)]; T.secReal = true;
        if (R && view === 'live' && tab === 'mappa') drawMap();
      }
      if (done) done();
    }).catch(() => {}).then(() => { delete RL.profBusy[key]; });
  }
  return null;
}
// il giro di riferimento del pilota: il migliore pulito con traccia, se no l'ultimo con traccia
function refLap(){ const ls = lapsHere().filter(l => l.has_trace); const cl = ls.filter(cleanLap); return cl.length ? cl.reduce((a, b) => b.time < a.time ? b : a) : ls[ls.length - 1] || null; }
function lastLapT(){ const ls = lapsHere().filter(l => l.has_trace); return ls[ls.length - 1] || null; }
// ---------- la sessione vera come "gara" per le pagine ----------
function rlBuild(){
  const s = RL.s, T = s && s.connected && TC['g:' + s.track];
  if (!T){ R = null; rlPaint(); return; }
  const old = R && R.T === T ? R : null, byId = {};
  if (old) for (const c of old.cars) byId[c.id] = c;
  const st = RL.stand.length ? RL.stand.slice() : [{id: -1, me: true, name: '', car: s.car, cls: s.cls, pos: s.place, laps: s.lap, best: s.best, last: s.last, pit: s.inPits, stops: s.stops}];
  // stesso ordine di prima (le auto nuove in fondo): k resta lo stesso e mappa e 3D non si scambiano le auto
  const was = {}; if (old) old.cars.forEach((c, i) => { was[c.id] = i; });
  st.sort((a, b) => (a.id in was ? was[a.id] : 1e4 + (a.pos || 0)) - (b.id in was ? was[b.id] : 1e4 + (b.pos || 0)));
  const cpos = {}; for (const r of RL.c) cpos[r[0]] = r;
  const team = new Set(TM.drv.map(d => String(d.name).toLowerCase()));
  const cars = st.map((r, k) => {
    const c = byId[r.id] || {id: r.id, m3: null, fi: 0, lat: 0, v: 0, h: [], hAt: 0};
    Object.assign(c, {k, num: r.num || String(r.pos || k + 1), drv: r.name || (r.me ? (TM.drv.find(d => d.id === RL.pid) || {}).name || '' : '?'), cls: mapCls(r.cls), model: carModel(r.car) || (r.me ? carModel(s.model || s.car) : ''), you: !!r.me,
      lap: r.laps, last: r.last, best: r.best, stops: r.stops, pos: r.pos, gapLeader: r.gapLeader, lapsLeader: r.lapsLeader, fin: s.phase === 8 && r.laps > 0});
    if (!c.h.length) c.pit = r.pit ? 1 : 0;
    c.team = c.you || team.has(String(c.drv).toLowerCase());
    // un'istantanea della posizione per ogni messaggio: il sito la riproduce con il ritardo di RL.delay
    const q = cpos[r.id];
    if (q && q[1] != null && c.hAt !== RL.cAt){
      c.hAt = RL.cAt;
      const ts = RL.cStamp || RL.cAt;
      const x = -(q[4] || 0), z = q[5] || 0, i = Math.floor(((q[1] / T.L * T.N) % T.N + T.N) % T.N) % T.N;
      const lat = clamp((x - T.x[i]) * T.nx[i] + (z - T.z[i]) * T.nz[i], -T.w / 2 - 3, T.w / 2 + 3);
      if (c.h.length && ts <= c.h[c.h.length - 1].t) c.h.length = 0;
      c.h.push({t: ts, d: q[1], v: Math.max(0, q[2] || 0) / 3.6, p: !!q[3], x, z, lat});
      if (c.h.length > 8) c.h.shift();
    }
    return c;
  });
  const you = cars.find(c => c.you) || cars[0];
  const sig = cars.map(c => c.id + ':' + c.drv + ':' + c.cls + ':' + c.model + ':' + c.num).join(',');
  // auto nuove o pista nuova: le pagine (e il 3D) si ridisegnano
  const fresh = !old || old.sig !== sig;
  if (fresh){
    RL.rid++;
    if (G3){ const fc = old && old.cars[G3.focus]; G3.focus = (fc && cars.find(c => c.id === fc.id) || you).k; }
  }
  R = {real: true, T, M: {n: s.track}, cars, you, mate: cars.find(c => c.team && !c.you) || null, msgs: RL.msgs, rid: RL.rid, sig, s,
    flag: s.phase === 6 ? {s: -1, all: true} : s.underYellow ? {s: ((s.sector || 0) + 2) % 3} : null, done: s.phase === 8};
  rlTick(0);
  rlPaint();
  if (fresh){ setHead(); buildChips(); if (view) onView(view, tab); }
}
// ogni fotogramma: il pilota guardato dai suoi campioni, le altre auto dalle istantanee, tutto con lo stesso ritardo
function rlTick(dt){
  if (!RL.s) return;
  // il ritardo va verso quello che serve: sale in fretta, scende piano (niente scatti)
  RL.delay += (RL.delayT - RL.delay) * Math.min(1, dt * (RL.delayT > RL.delay ? 3 : .5));
  const tr = performance.now() - RL.delay, P = RL.ps;
  const a = smpAt(tr);
  if (a){
    P.speed = a.v; P.gear = a.g; P.thr = a.th; P.brk = a.br; P.steer = a.st; P.rpm = a.rpm; P.delta = a.dl; P.lat = a.la; P.lon = a.lo; P.d = a.d;
    // telemetria degli ultimi 20 secondi (un punto ogni 50 ms) e g-g (ogni 100 ms)
    if (!RL.trT || tr - RL.trT > 20000) RL.trT = tr - 20000;
    while (RL.trT + 50 <= tr){
      RL.trT += 50;
      const b = smpAt(RL.trT), h = TRC.h = (TRC.h + 1) % TRC.n;
      TRC.v[h] = b.v || 0; TRC.th[h] = b.th || 0; TRC.br[h] = b.br || 0; TRC.st[h] = -(b.st || 0);
      if (++RL.gN % 2 === 0 && b.la === b.la && b.lo === b.lo){
        const la = b.la * (RL.latC < 0 ? -1 : 1), lo = b.lo * (RL.lonC < 0 ? -1 : 1);
        RL.g.push([la, lo]); if (RL.g.length > 40) RL.g.shift();
        const lp = RL.s.lap; if (RL.gm.lap !== lp) RL.gm = {lat: 0, brk: 0, lap: lp};
        RL.gm.lat = Math.max(RL.gm.lat, Math.abs(la)); RL.gm.brk = Math.max(RL.gm.brk, -lo);
      }
    }
  } else {
    const s = RL.s;
    Object.assign(P, {speed: s.speed, gear: s.gear, thr: s.thr, brk: s.brk, steer: s.steer, rpm: s.rpm, delta: nn(s.deltaBest), lat: s.latG || 0, lon: s.lonG || 0, d: s.lapDist});
  }
  // le auto: solo con la pista pronta
  if (!R) return;
  const T = R.T, N = T.N, L = T.L, wrap = e => ((e + L / 2) % L + L) % L - L / 2;
  for (const c of R.cars){
    const H = c.h;
    let d = null, v = c.v, lat = null, pit = !!c.pit, x = null, z = null;
    if (H.length){
      let i = H.length - 1; while (i > 0 && H[i].t > tr) i--;
      const A = H[i], B = H[i + 1];
      // la velocità in un'istantanea si ricava dai metri fatti tra quelle vicine (più affidabile del numero di velocità)
      const seg = (P, Q) => { const h = (Q.t - P.t) / 1000; return P.p || Q.p || !(h > .2 && h < 3) ? null : wrap(Q.d - P.d) / h; };
      const vAt = k => { const a = k > 0 ? seg(H[k - 1], H[k]) : null, b = k < H.length - 1 ? seg(H[k], H[k + 1]) : null; return Math.max(0, a != null && b != null ? (a + b) / 2 : a != null ? a : b != null ? b : H[k].v); };
      if (B && tr >= A.t && B.t - A.t < 3000){
        const h = (B.t - A.t) / 1000, f = (tr - A.t) / Math.max(1, B.t - A.t), dd = wrap(B.d - A.d);
        if (!A.p && !B.p && Math.abs(dd) < 120 * h + 50){
          // tra due istantanee: curva morbida che segue le velocità (frenate e uscite più vere)
          const vA = vAt(i), vB = vAt(i + 1), f2 = f * f, f3 = f2 * f;
          d = A.d + (f3 - 2 * f2 + f) * h * vA + (3 * f2 - 2 * f3) * dd + (f3 - f2) * h * vB;
          v = vA + (vB - vA) * f;
        } else { d = A.d + dd * f; v = A.v + (B.v - A.v) * f; }
        lat = A.lat + (B.lat - A.lat) * f; pit = f < .5 ? A.p : B.p; x = A.x + (B.x - A.x) * f; z = A.z + (B.z - A.z) * f;
      } else if (B && tr >= A.t){
        // buco lungo (schermo spento, collegamento perso): niente viaggi attraverso la pista
        d = B.d; v = B.v; lat = B.lat; pit = B.p; x = B.x; z = B.z;
      } else {
        // dopo l'ultima istantanea: avanti alla sua velocità per al massimo 2 secondi
        const ex = clamp((tr - A.t) / 1000, 0, 2), vA = A.p ? 0 : vAt(i);
        d = A.d + vA * ex; v = vA; lat = A.lat; pit = A.p; x = A.x; z = A.z;
      }
    }
    if (c.you && a && !pit && a.d === a.d){ d = a.d; v = (a.v || 0) / 3.6; }
    if (d == null || d !== d) continue;
    // quando arriva un'istantanea nuova la posizione non salta: lo scarto si assorbe un po' alla volta
    if (!c.you && c.hSeen !== c.hAt){
      if (c.dShow != null && !pit){ const e = wrap(c.dShow + c.v * dt - d); if (Math.abs(e) < 80) c.off = (c.off || 0) + e; }
      c.hSeen = c.hAt;
    }
    if (c.off){
      // si recupera dolcemente, al massimo 30 m/s in più o in meno: a occhio non si vede
      const m = Math.abs(c.off), st = Math.min(m, Math.max(m * dt / .3, 0), 30 * dt);
      c.off -= Math.sign(c.off) * st;
      if (Math.abs(c.off) < .05 || pit) c.off = 0;
      d += c.off;
    }
    d = ((d % L) + L) % L;
    c.dShow = d; c.fi = d / L * N; c.v = v || 0; c.pit = pit ? 1 : 0;
    if (lat != null) c.lat = lat;
    if (x != null){ c.x = x; c.z = z; }
  }
}
// ---------- distacchi nel tempo: chi si avvicina e chi si allontana ----------
// A ogni classifica (ogni 5 secondi) si segna il distacco dal primo di tutte le auto. Per ogni auto nello stesso giro
// del pilota guardato si calcola, sugli ultimi 8 minuti, quanto cambia il distacco tra loro: secondi al giro.
function rlTrends(){
  const st = RL.stand, s = RL.s; if (!st.length || !s) return;
  const t = Date.now() / 1000, H = RL.gh, snap = {t, m: {}};
  for (const r of st) if (r.gapLeader != null && r.gapLeader === r.gapLeader) snap.m[r.id] = [r.gapLeader, r.lapsLeader || 0];
  H.push(snap); while (H.length && H[0].t < t - 900) H.shift();
  const me = st.find(r => r.me), lapT = s.best > 0 ? s.best : s.last > 0 ? s.last : 0, out = {};
  if (me && lapT) for (const r of st){
    if (r.me) continue;
    const use = [];
    for (const h of H){ const a = h.m[me.id], b = h.m[r.id]; if (a && b && a[1] === b[1] && h.t >= t - 480) use.push([h.t, b[0] - a[0]]); }
    const n = use.length; if (n < 8 || use[n - 1][0] - use[0][0] < 100) continue;
    let sx = 0, sy = 0, sxx = 0, sxy = 0; const t0 = use[0][0];
    for (const [x0, y] of use){ const x = x0 - t0; sx += x; sy += y; sxx += x * x; sxy += x * y; }
    const den = n * sxx - sx * sx; if (!(den > 0)) continue;
    // g: distacco dell'altra auto meno quello del pilota (negativo = è davanti); lap: quanto ne guadagna il pilota a ogni giro
    out[r.id] = {g: use[n - 1][1], lap: (n * sxy - sx * sy) / den * lapT};
  }
  RL.trend = out;
}
// una riga per la tabella e per "davanti / dietro"
function trendTxt(id, ahead){
  const T = RL.trend[id]; if (!T) return '';
  const r = T.lap, left = RL.s && RL.s.strategy ? RL.s.strategy.lapsToGo : 0;
  if (Math.abs(r) < .05) return 'Distacco stabile';
  if (ahead){
    if (r < 0) return 'Perdi' + ' ' + nf(-r, 2) + ' ' + 's al giro';
    const n = Math.ceil(-T.g / r);
    return 'Recuperi' + ' ' + nf(r, 2) + ' ' + 's al giro' + (left > 0 && n > left ? ' · ' + 'non basta il tempo' : n <= 99 ? ' · ' + 'lo prendi in ~' + giri(n) : '');
  }
  if (r > 0) return 'Guadagni' + ' ' + nf(r, 2) + ' ' + 's al giro';
  const n = Math.ceil(T.g / -r);
  return 'Ti recupera' + ' ' + nf(-r, 2) + ' ' + 's al giro' + (left > 0 && n > left ? '' : n <= 99 ? ' · ' + 'ti prende in ~' + giri(n) : '');
}
// pagine senza dati: un invito a collegarsi al posto dei numeri
function rlPaint(){
  rqPaint();
  const nd = $('#noData'); if (!nd) return;
  const need = DATA_VIEWS.includes(view), on = !!R;
  D.body.classList.toggle('nodata', need && !on);
  nd.hidden = !(need && !on);
  const cn = $('.conn');
  if (cn){
    const p = TM.drv.find(d => d.id === RL.pid), live = !!R, multi = live && TM.drv.length > 1;
    cn.classList.toggle('real', live);
    setH(cn, '<i></i><span>' + (live ? (R.you.pit ? 'Ai box' : 'In pista') + ' ·' : TM.code ? 'Nessuno in pista ·' : 'Nessun dato ·') + '</span><b class="ct">' + (live ? esc(p ? p.name : R.you.drv) : 'Collega' + '<em class="c2"> ' + 'il PC' + '</em>') + '</b>');
    cn.setAttribute('href', multi ? '#diretta' : '#collega'); cn.dataset.v = multi ? 'diretta' : 'collega';
    if (cn.dataset.v === view) cn.setAttribute('aria-current', 'page'); else cn.removeAttribute('aria-current');
  }
  const sd = $('#srvData'); if (sd){ sd.textContent = on ? 'Veri, in diretta' : 'Nessuno'; sd.className = on ? 'grn' : ''; }
  if (!need || on) return;
  let t, h;
  const p = TM.drv.find(d => d.id === RL.pid);
  if (!TM.ready){ t = 'Mi collego al server…'; h = ''; }
  else if (!TM.on){ t = 'Qui arrivano i dati veri di LMU.'; h = 'Apri il sito di LMU Lab con il server acceso per vederli.'; }
  else if (!TM.code){ t = 'Nessun dato: serve il codice.'; h = 'Vai su <a href="#collega">Pilota e ingegnere</a>: l\'ingegnere crea il codice, il pilota lo scrive nel programma sul PC.'; }
  else if (!TM.drv.length){ t = 'Nessun pilota collegato con questo codice.'; h = 'Il pilota apre LMU Ingegnere sul PC, preme «Collega» e scrive il codice' + ': <b class="m">' + esc(TM.code) + '</b>.'; }
  else if (!RL.got){ t = (p ? p.name + ' · ' : '') + 'Mi collego alla diretta…'; h = ''; }
  else if (!RL.online){ t = (p ? p.name + ': ' : '') + 'il programma sul PC non è acceso.'; h = 'Appena il pilota apre LMU Ingegnere, qui arrivano i suoi dati.' + (TM.drv.length > 1 ? ' ' + 'Per guardare un altro pilota vai su <a href="#diretta">Diretta dei piloti</a>.' : ''); }
  else if (!RL.s || !RL.s.connected){ t = (p ? p.name + ': ' : '') + 'programma acceso, in attesa del gioco.'; h = 'Appena il pilota entra in pista in LMU, qui arrivano i dati.'; }
  else { t = 'Sto disegnando la pista…'; h = 'Il programma la ricava dalle auto in pista: di solito basta meno di un giro.'; }
  setH(nd, '<b>' + t + '</b>' + (h ? '<p>' + h + '</p>' : ''));
}
