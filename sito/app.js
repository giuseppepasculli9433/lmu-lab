{
'use strict';
const D = document;
const $ = (s, r) => (r || D).querySelector(s);
const $$ = (s, r) => Array.from((r || D).querySelectorAll(s));
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const esc = s => String(s).replace(/[&<>"']/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[ch]);
const nf = (x, d) => Number(x).toLocaleString(LOC, {minimumFractionDigits: d || 0, maximumFractionDigits: d || 0});
const rng = seed => { let s = Math.abs(Math.floor(seed)) % 2147483646 + 1; return () => (s = s * 16807 % 2147483647) / 2147483647; };
const hstr = s => { let h = 7; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
function lt(t){ if (!(t > 0) || !isFinite(t)) return '–'; const ms = Math.round(t * 1000), m = Math.floor(ms / 60000), q = ms - m * 60000, s = Math.floor(q / 1000), f = q % 1000; return (m ? m + ':' + String(s).padStart(2, '0') : String(s)) + '.' + String(f).padStart(3, '0'); }
function hms(t){ t = Math.max(0, Math.round(t)); return Math.floor(t / 3600) + ':' + String(Math.floor(t % 3600 / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); }
const sg = (x, d) => { const k = d == null ? 3 : d, lim = .5 * Math.pow(10, -k); return (x >= lim ? '+' : x <= -lim ? '−' : '±') + Math.abs(x).toFixed(k); };
const giri = n => n + (n === 1 ? ' giro' : ' giri');

// ---------- preferenze (solo comodità di chi guarda) ----------
const PK = 'lmulab.v1';
const prefs = {ghost: true, pid: 0, cam: 'segui', line: true, col: 'vel', names: true, voice: false, speed: 1, cls: 'all', cf: 'tutti', q: '', qc: '', tabs: {}};
try { const s = JSON.parse(localStorage.getItem(PK) || 'null'); if (s && typeof s === 'object') for (const k in prefs) if (k in s && typeof s[k] === typeof prefs[k]) prefs[k] = s[k]; } catch (e) {}
if (!prefs.tabs || typeof prefs.tabs !== 'object' || Array.isArray(prefs.tabs)) prefs.tabs = {};
const save = () => { try { localStorage.setItem(PK, JSON.stringify(prefs)); } catch (e) {} };

// ---------- dati ----------
const CLS = {
  HY: {n: 'Hypercar', col: '#FF453A', hy: true, r: 1, vTop: 338, aLat: 27, acc: 9.5, brk: 33, gears: [0, 92, 128, 165, 203, 243, 286], rpm: [6300, 9300], sh: 'proto', ve: true, cons: 4.15, fuelL: 3.45, tank: 90},
  P2: {n: 'LMP2', col: '#0A84FF', r: 1.035, vTop: 324, aLat: 28, acc: 8.7, brk: 31, gears: [0, 98, 138, 178, 219, 263], rpm: [6700, 9400], sh: 'proto', ve: false, cons: 3.95, fuelL: 2.95, tank: 75},
  P3: {n: 'LMP3', col: '#BF5AF2', r: 1.13, vTop: 284, aLat: 22.5, acc: 7.6, brk: 25, gears: [0, 88, 123, 158, 194, 232], rpm: [5600, 7600], sh: 'p3', ve: false, cons: 3.7, fuelL: 2.6, tank: 80},
  GT3: {n: 'LMGT3', col: '#FF9F0A', r: 1.12, vTop: 294, aLat: 20.5, acc: 7.9, brk: 22.5, gears: [0, 90, 127, 163, 200, 241], rpm: [5800, 8300], sh: 'gt', ve: true, cons: 3.95, fuelL: 3.7, tank: 100},
  GTE: {n: 'LMGTE', col: '#40C8E0', sh: 'gt'}
};
const PKG = {inc: ['Incluso', '#0F2E19', '#8EF0A8', 'inclusi'], p24: ['', '#2A1740', '#DDB2FF', '2024'], elms: ['', '#0B2440', '#8CC8FF', 'elms'], usa: ['', '#3A2A06', '#FFD580', 'usa'], soon: ['', '#27282E', '#C9CED6', 'usa']};
const CT = [
  ['Circuit de la Sarthe', 'Le Mans · Francia', 'Layout: 24 Ore, Mulsanne senza chicane', 'inc', '', '', 13.626],
  ['Spa-Francorchamps', 'Belgio', '2 layout, tra cui Endurance', 'inc', '', 'spa', 7.004],
  ['Monza', 'Italia', 'Layout: GP, Curva Grande', 'inc', '', 'monza', 5.793],
  ['Sebring', 'Stati Uniti', 'Layout: 12 Ore, School Circuit', 'inc', '', '', 6.019],
  ['Algarve (Portimão)', 'Portogallo', '1 layout', 'inc', '', 'portimao', 4.653],
  ['Fuji Speedway', 'Giappone', 'Layout: GP, Classic senza chicane', 'inc', '', '', 4.563],
  ['Bahrain', 'Sakhir · Bahrein', '4 layout: WEC, Endurance, Outer, Paddock', 'inc', '', 'bahrain', 5.412],
  ['Imola', 'Italia', '1 layout', 'p24', '2024 Pack 1', 'imola', 4.909],
  ['Circuit of the Americas', 'Austin · Stati Uniti', '2 layout', 'p24', '2024 Pack 2', 'cota', 5.514],
  ['Interlagos', 'San Paolo · Brasile', '1 layout', 'p24', '2024 Pack 3', 'interlagos', 4.309],
  ['Lusail', 'Qatar', '2 layout', 'p24', '2024 Pack 5', 'lusail', 5.38],
  ['Silverstone', 'Regno Unito', 'Più layout, tra cui National e International', 'elms', 'ELMS Pack 1', 'silverstone', 5.891],
  ['Paul Ricard', 'Le Castellet · Francia', 'Più layout', 'elms', 'ELMS Pack 2', 'paulricard', 5.842],
  ['Barcellona-Catalogna', 'Spagna', '1 layout', 'elms', 'ELMS Pack 3', 'barcellona', 4.655],
  ['Daytona', 'Stati Uniti', 'Road course', 'usa', 'US Track Pack 1', '', 5.73],
  ['Laguna Seca', 'Stati Uniti', '1 layout', 'usa', 'US Track Pack 1', '', 3.602],
  ['Road Atlanta', 'Stati Uniti', '1 layout', 'usa', 'US Track Pack 2', '', 4.088],
  ['Long Beach', 'Circuito cittadino · Stati Uniti', '1 layout', 'usa', 'US Track Pack 2', '', 3.167],
  ['Watkins Glen', 'Stati Uniti', 'US Track Pack 3', 'soon', 'Dall\'8 dicembre', 'watkins', 5.43],
  ['Indianapolis', 'Stati Uniti', 'US Track Pack 3, road course', 'soon', 'Dall\'8 dicembre', '', 3.925]
];
const CC = [
  ['HY', [['Alpine A424', 'con versione 2026', 'p24', '2024 Pack 2'], ['Aston Martin Valkyrie AMR-LMH', 'aggiornamento gratuito', 'inc'], ['BMW M Hybrid V8', 'con Evo 2026', 'inc'], ['Cadillac V-Series.R', 'con Evo 2026', 'inc'], ['Ferrari 499P', 'gioco base', 'inc'], ['Genesis GMR-001', 'aggiunta nel 2026', 'inc'], ['Glickenhaus SCG 007', 'stagione 2023', 'inc'], ['Isotta Fraschini Tipo 6-C', 'stagione 2024', 'p24', '2024 Pack 2'], ['Lamborghini SC63', 'stagione 2024', 'p24', '2024 Pack 1'], ['Peugeot 9X8', 'versione 2023', 'inc'], ['Peugeot 9X8 2024', 'versione 2024', 'p24', '2024 Pack 1'], ['Porsche 963', 'gioco base', 'inc'], ['Toyota GR010 Hybrid', 'gioco base', 'inc'], ['Toyota TR010 Hybrid', 'versione 2026', 'inc'], ['Vanwall Vandervell 680', 'stagione 2023', 'inc']]],
  ['P2', [['Oreca 07 Gibson', 'versioni WEC ed ELMS', 'inc']]],
  ['P3', [['Ligier JS P325', 'ELMS', 'elms', 'ELMS Pack 1'], ['Ginetta G61-LT-P325 Evo', 'ELMS', 'elms', 'ELMS Pack 2'], ['Duqueine D09', 'ELMS', 'elms', 'ELMS Pack 3'], ['Adess AD25', 'aggiunta nel 2026', 'inc']]],
  ['GT3', [['Aston Martin Vantage AMR LMGT3 Evo', 'stagione 2024', 'p24', '2024 Pack 4'], ['BMW M4 LMGT3', 'con versione Evo', 'p24', '2024 Pack 3'], ['Chevrolet Corvette Z06 LMGT3.R', 'stagione 2024', 'p24', '2024 Pack 3'], ['Ferrari 296 LMGT3', 'con Evo 2026', 'p24', '2024 Pack 3'], ['Ford Mustang LMGT3', 'con Evo 2026', 'inc'], ['Lamborghini Huracán LMGT3 Evo2', 'stagione 2024', 'p24', '2024 Pack 5'], ['Lexus RC F LMGT3', 'stagione 2024', 'p24', '2024 Pack 5'], ['McLaren 720S LMGT3 Evo', 'aggiornamento gratuito', 'inc'], ['Mercedes-AMG LMGT3', 'aggiornamento gratuito', 'inc'], ['Porsche 911 LMGT3 R (992)', 'con Evo 2026', 'p24', '2024 Pack 4']]],
  ['GTE', [['Aston Martin Vantage AMR GTE', 'stagione 2023', 'inc'], ['Chevrolet Corvette C8.R', 'stagione 2023', 'inc'], ['Ferrari 488 GTE Evo', 'stagione 2023', 'inc'], ['Porsche 911 RSR-19', 'stagione 2023', 'inc']]]
];
const SHP = {
  proto: {body: [[2.5, .1], [2.52, .24], [2.25, .42], [1.9, .66], [1.55, .84], [1.2, .82], [.92, .64], [-.95, .64], [-1.4, .82], [-1.85, .86], [-2.3, .78], [-2.5, .64], [-2.5, .24], [-2.25, .1]], bw: 1.84,
    cab: [[.95, .6], [.55, .78], [.08, 1.1], [-.55, 1.08], [-1, .96], [-1.95, .84], [-2.3, .78], [-2.3, .6]], cw: .98,
    glass: [[[.9, .66], [.52, .8], [.06, 1.115], [-.28, 1.115], [-.3, .92], [.4, .7]]], gw: 1.04,
    fin: [[-.6, 1.06], [-2.3, 1.14], [-2.42, .86], [-1.1, .94]],
    wing: [-2.32, 1.17, 1.84, .42], wr: .355, ww: .34, wx: [1.52, -1.58], wz: .8, lf: [2.02, .58, .6], lr: [-2.53, .62], num: [-.15, .38, 1.0], np: .5},
  gt: {body: [[2.35, .14], [2.4, .38], [2.15, .62], [1.6, .74], [.95, .8], [.5, .84], [-1.35, .88], [-1.95, .9], [-2.3, .84], [-2.36, .6], [-2.25, .16]], bw: 1.9,
    cab: [[.55, .83], [-.05, 1.2], [-.95, 1.24], [-1.78, .9], [-1.78, .84], [.55, .8]], cw: 1.42,
    glass: [[[.5, .86], [-.07, 1.19], [-.32, 1.2], [.18, .85]], [[-1, 1.22], [-1.25, 1.2], [-1.74, .92], [-1.46, .91]], [[.4, .9], [-.05, 1.16], [-.9, 1.19], [-1.5, .95], [-1.5, .9]]], gw: 1.46,
    wing: [-2.1, 1.36, 1.8, .38], wr: .345, ww: .32, wx: [1.45, -1.45], wz: .84, lf: [2.25, .56, .62], lr: [-2.37, .72], num: [-.2, .5, 1.03], np: .55}
};
const TYN = ['Ant. sx', 'Ant. dx', 'Post. sx', 'Post. dx'];
const tcol = t => t < 75 ? '#64A8FF' : t <= 104 ? '#30D158' : t <= 110 ? '#FFD60A' : '#FF453A';

// ---------- circuito: dai dati aperti a una linea liscia ogni 4 m ----------
const TRK = JSON.parse($('#trk-data').textContent);
const TC = {};
function box(a, r){ const N = a.length, o = new Float64Array(N), w = 2 * r + 1; let s = 0; for (let k = -r; k <= r; k++) s += a[((k % N) + N) % N]; for (let i = 0; i < N; i++){ o[i] = s / w; s += a[(i + r + 1) % N] - a[(i - r + N) % N]; } return o; }
const gsm = (a, sig) => { const r = Math.max(1, Math.round(sig)); return box(box(box(a, r), r), r); };
function curv(X, Z, k){ const N = X.length, K = new Float64Array(N); for (let i = 0; i < N; i++){ const a = (i - k + N) % N, b = (i + k) % N; const ax = X[i] - X[a], az = Z[i] - Z[a], bx = X[b] - X[i], bz = Z[b] - Z[i], cx = X[b] - X[a], cz = Z[b] - Z[a]; const d = Math.hypot(ax, az) * Math.hypot(bx, bz) * Math.hypot(cx, cz); K[i] = d > 1e-9 ? -2 * (ax * bz - az * bx) / d : 0; } return K; }
// dalla linea centrale (N punti alla stessa distanza) a tutto quello che serve: direzioni, curve, settori, vicinanze
function makeTrack(id, M, x, z, L){
  if (TC[id]) return TC[id];
  const N = x.length, ds = L / N, tx = new Float64Array(N), tz = new Float64Array(N), nx = new Float64Array(N), nz = new Float64Array(N);
  for (let i = 0; i < N; i++){ const a = (i - 1 + N) % N, b = (i + 1) % N, dx = x[b] - x[a], dz = z[b] - z[a], l = Math.hypot(dx, dz) || 1; tx[i] = dx / l; tz[i] = dz / l; nx[i] = tz[i]; nz[i] = -tx[i]; }
  const kap = gsm(curv(x, z, 2), 2), ks = gsm(kap, 4);
  const thr = 1 / 320, runs = [];
  let st = 0; while (st < N && Math.abs(ks[st]) >= thr) st++;
  if (st >= N) st = 0;
  let cur = null;
  for (let k = 0; k < N; k++){
    const v = ks[(st + k) % N];
    if (Math.abs(v) < thr) continue;
    const sgn = v > 0 ? 1 : -1;
    if (cur && cur.sgn === sgn && k - cur.e <= 6) cur.e = k;
    else { cur = {sgn, b: k, e: k}; runs.push(cur); }
  }
  const corners = [];
  for (const c of runs){
    let ang = 0, ap = c.b, av = 0;
    for (let k = c.b; k <= c.e; k++){ const i = (st + k) % N; ang += ks[i] * ds; if (Math.abs(ks[i]) > av){ av = Math.abs(ks[i]); ap = k; } }
    if (Math.abs(ang) < .3) continue;
    corners.push({apex: (st + ap) % N, dir: c.sgn, ang: Math.abs(ang) * 180 / Math.PI, r: 1 / av});
  }
  corners.sort((a, b) => a.apex - b.apex);
  corners.forEach((c, k) => { c.n = k + 1; });
  const pick = c => { let b = c, bv = 1e9; for (let d = -60; d <= 60; d++){ const i = (c + d + N) % N, v = Math.abs(ks[i]); if (v < bv){ bv = v; b = i; } } return b; };
  const sec = [pick(Math.round(N / 3)), pick(Math.round(2 * N / 3))].sort((a, b) => a - b);
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, turn = 0;
  for (let i = 0; i < N; i++){ x0 = Math.min(x0, x[i]); x1 = Math.max(x1, x[i]); z0 = Math.min(z0, z[i]); z1 = Math.max(z1, z[i]); turn += kap[i] * ds; }
  const G = new Map(), cs = 40;
  for (let i = 0; i < N; i++){ const key = Math.floor(x[i] / cs) + ',' + Math.floor(z[i] / cs); let a = G.get(key); if (!a) G.set(key, a = []); a.push(i); }
  const near = (px, pz, r, si, sw) => {
    let best = 1e9; const cx = Math.floor(px / cs), cz = Math.floor(pz / cs), Rr = Math.ceil(r / cs);
    for (let a = -Rr; a <= Rr; a++) for (let b = -Rr; b <= Rr; b++){
      const arr = G.get((cx + a) + ',' + (cz + b)); if (!arr) continue;
      for (const i of arr){
        if (si != null){ let d = Math.abs(i - si); if (N - d < d) d = N - d; if (d < sw) continue; }
        const dd = Math.hypot(x[i] - px, z[i] - pz); if (dd < best) best = dd;
      }
    }
    return best;
  };
  const T = {id, M, N, L, ds, x, z, tx, tz, nx, nz, kap, ks, corners, sec, w: M.w, x0, x1, z0, z1, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, size: Math.max(x1 - x0, z1 - z0), side: turn > 0 ? 1 : -1, near, pf: {}, g: {}, ln: []};
  return (TC[id] = T);
}

// ---------- traiettoria ideale (curvatura minima) e profilo di velocità ----------
function idxAt(p, tn, h){
  const t = p.t, N = p.v.length;
  let i = h.hi | 0;
  if (i >= N || t[i] > tn) i = 0;
  while (i < N - 1 && t[i + 1] <= tn) i++;
  h.hi = i;
  return i + clamp((tn - t[i]) / Math.max(1e-6, t[i + 1] - t[i]), 0, 1);
}
const tAtF = (p, fi) => { const i = Math.min(p.v.length - 1, Math.floor(fi)); return p.t[i] + (fi - i) * (p.t[i + 1] - p.t[i]); };

// ---------- voce ----------
function speak(tx){
  if (!prefs.voice || !window.speechSynthesis) return;
  try { const u = new SpeechSynthesisUtterance(tx); u.lang = LOC; u.rate = 1.05; const v = speechSynthesis.getVoices().find(x => (LANG === 'en' ? /^en/i : /^it/i).test(x.lang)); if (v) u.voice = v; speechSynthesis.speak(u); } catch (e) {}
}

// ---------- live ----------
const UI = {radioDirty: true, lapsDirty: true};
const LV = {};
function initLive(){
  ['hFlag', 'hTrk', 'hPos', 'hLeft', 'cName', 'dVal', 'dBar', 'dState', 'tCur', 'tLast', 'tBest', 'secs', 'pPos', 'pCls', 'pAh', 'pAhN', 'pBh', 'pBhN', 'eLbl', 'eBig', 'eLaps', 'eBar', 'eBox2', 'eCons', 'eStops', 'gG', 'gS', 'pT', 'pB', 'rB', 'rV', 'tyQ', 'tyD', 'sChips', 'sInfo', 'mapInfo', 'mLeg', 'mFlag', 'mFlagT', 'mNear', 'iT', 'iTv', 'iB', 'iBv', 'iS', 'iSv', 'iV', 'iG', 'gTxt', 'rL', 'lpK', 'lpSum', 'lpTitle', 'lTE'].forEach(id => { LV[id] = $('#' + id); });
  LV.tPred = $('#tPred'); LV.pAhT = $('#pAhT'); LV.pBhT = $('#pBhT');
  LV.sBody = $('#sT tbody'); LV.lBody = $('#lT tbody');
}
const FLC = {grn: '#30D158', yel: '#FFD60A', chk: 'repeating-conic-gradient(#fff 0 25%, #000 0 50%) 50% / 6px 6px'};
function buildChips(){
  const cl = [...new Set(R.cars.map(c => c.cls))];
  if (prefs.cls !== 'all' && !cl.includes(prefs.cls)) prefs.cls = 'all';
  LV.sChips.innerHTML = [['all', 'Tutte', '']].concat(cl.map(k => [k, CLS[k].n, CLS[k].col])).map(a => '<button type="button" class="chip" data-c="' + a[0] + '" aria-pressed="' + (prefs.cls === a[0]) + '">' + (a[2] ? '<i style="background:' + a[2] + '"></i>' : '') + a[1] + '</button>').join('');
  LV.mLeg.innerHTML = cl.map(k => '<span><i style="background:' + CLS[k].col + '"></i>' + CLS[k].n + '</span>').join('') + '<span><i style="background:#fff"></i>' + esc(R.you.drv) + '</span><span><i class="lgh"></i>' + 'Giro migliore' + '</span>';
}
function setHead(){
  LV.mapInfo.textContent = R.M.n + ' · ' + nf(R.T.L / 1000, 2) + ' km · ' + R.cars.length + ' auto';
}

// ---------- mappa 2D ----------
const MP = {s: 1, ox: 0, oy: 0, el: []};
function drawMap(){
  const bx = $('#mBox'), svg = $('#mSvg'), T = R.T, W = bx.clientWidth, H = bx.clientHeight;
  if (!W || !H) return;
  const pad = 24, s = Math.min((W - 2 * pad) / (T.x1 - T.x0), (H - 2 * pad) / (T.z1 - T.z0));
  MP.s = s; MP.ox = (W - (T.x1 - T.x0) * s) / 2 - T.x0 * s; MP.oy = (H - (T.z1 - T.z0) * s) / 2 - T.z0 * s;
  const P = i => (T.x[i] * s + MP.ox).toFixed(1) + ' ' + (T.z[i] * s + MP.oy).toFixed(1);
  const path = (a, b) => { let d = 'M' + P(a % T.N); for (let i = a + 2; i < b; i += 2) d += 'L' + P(i % T.N); return d + 'L' + P(b % T.N); };
  let full = path(0, T.N) + 'Z';
  const sx = T.x[0] * s + MP.ox, sy = T.z[0] * s + MP.oy, nx = T.nx[0], nz = T.nz[0];
  const lab = T.sec.map((i, k) => { const ox = T.x[i] * s + MP.ox + T.nx[i] * 16, oy = T.z[i] * s + MP.oy + T.nz[i] * 16; return '<line x1="' + (T.x[i] * s + MP.ox - T.nx[i] * 8).toFixed(1) + '" y1="' + (T.z[i] * s + MP.oy - T.nz[i] * 8).toFixed(1) + '" x2="' + (T.x[i] * s + MP.ox + T.nx[i] * 8).toFixed(1) + '" y2="' + (T.z[i] * s + MP.oy + T.nz[i] * 8).toFixed(1) + '" stroke="#9AA1AB" stroke-width="2"/><text class="mlab" x="' + ox.toFixed(1) + '" y="' + oy.toFixed(1) + '" text-anchor="middle" dominant-baseline="central">S' + (k + 2) + '</text>'; }).join('');
  const cars = R.cars.slice().sort((a, b) => (a.you ? 2 : a.team ? 1 : 0) - (b.you ? 2 : b.team ? 1 : 0));
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
  svg.innerHTML = '<path class="mo" d="' + full + '"/><path class="ms" data-s="0" d="' + path(0, T.sec[0]) + '"/><path class="ms" data-s="1" d="' + path(T.sec[0], T.sec[1]) + '"/><path class="ms" data-s="2" d="' + path(T.sec[1], T.N) + '"/>' + lab +
    '<line class="mst" x1="' + (sx - nx * 10).toFixed(1) + '" y1="' + (sy - nz * 10).toFixed(1) + '" x2="' + (sx + nx * 10).toFixed(1) + '" y2="' + (sy + nz * 10).toFixed(1) + '"/>' +
    '<g class="mgh" style="display:none"><circle r="12"/></g>' +
    '<g>' + cars.map(c => '<g class="mk' + (c.you ? ' you' : c.team ? ' tm' : '') + '" data-k="' + c.k + '"><circle r="' + (c.you ? 13 : c.team ? 11 : 6.5) + '" fill="' + CLS[c.cls].col + '"/>' + (c.team ? '<text>' + c.num + '</text>' : '') + '</g>').join('') + '</g>';
  MP.el = []; $$('.mk', svg).forEach(g => { MP.el[+g.dataset.k] = g; }); MP.gh = $('.mgh', svg);
  MP.sec = $$('.ms', svg);
  moveMap();
}
// ---------- 3D ----------
let G3 = null, G3err = '', threeP = null;
const SHARED = new Set(), CGEO = {};
function loadThree(){
  if (window.THREE && window.THREE.WebGLRenderer) return Promise.resolve();
  if (threeP) return threeP;
  threeP = new Promise((res, rej) => {
    const a = D.createElement('script');
    a.src = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
    a.onload = () => { const b = D.createElement('script'); b.src = 'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js'; b.onload = () => res(); b.onerror = () => res(); D.head.appendChild(b); };
    a.onerror = () => { threeP = null; rej(new Error('three')); };
    D.head.appendChild(a);
  });
  return threeP;
}
const l3set = tx => $$('#l3,#l4').forEach(l => { l.hidden = !tx; if (tx) l.textContent = tx; });
function open3D(){
  if (G3){ l3set(''); return; }
  if (G3err){ l3set(G3err); return; }
  l3set('Carico il motore 3D…');
  loadThree().then(() => { init3D(); }).catch(() => { G3err = 'Il motore 3D non si è caricato. Controlla la connessione e riapri questa pagina.'; l3set(G3err); });
}
function mergeGeo(list){
  let nv = 0; const uvOk = list.every(g => g.attributes.uv);
  for (const g of list) nv += g.attributes.position.count;
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = uvOk ? new Float32Array(nv * 2) : null, idx = [];
  let o = 0;
  for (const g of list){
    const p = g.attributes.position, n = g.attributes.normal;
    pos.set(p.array.subarray(0, p.count * 3), o * 3);
    if (n) nor.set(n.array.subarray(0, p.count * 3), o * 3);
    if (uv) uv.set(g.attributes.uv.array.subarray(0, p.count * 2), o * 2);
    if (g.index){ const a = g.index.array; for (let k = 0; k < g.index.count; k++) idx.push(a[k] + o); }
    else for (let k = 0; k < p.count; k++) idx.push(k + o);
    o += p.count;
    g.dispose();
  }
  const m = new THREE.BufferGeometry();
  m.setAttribute('position', new THREE.BufferAttribute(pos, 3)); m.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (uv) m.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  m.setIndex(idx);
  return m;
}
function init3D(){
  if (G3) return;
  const st = $('#stage'), cv = $('#c3');
  try {
    const rd = new THREE.WebGLRenderer({canvas: cv, antialias: true, logarithmicDepthBuffer: true, powerPreference: 'high-performance'});
    const small = Math.min(innerWidth, innerHeight) < 700 || (navigator.hardwareConcurrency || 8) <= 4;
    rd.setPixelRatio(Math.min(small ? 1.5 : 2, window.devicePixelRatio || 1));
    rd.shadowMap.enabled = true; rd.shadowMap.type = THREE.PCFSoftShadowMap;
    const sc = new THREE.Scene();
    sc.background = new THREE.Color(0xcfdfee);
    sc.fog = new THREE.Fog(0xcfdfee, 1500, 9000);
    const cam = new THREE.PerspectiveCamera(55, 1, .4, 40000);
    sc.add(new THREE.HemisphereLight(0xdde8f5, 0x55653f, .62));
    const sun = new THREE.DirectionalLight(0xfff1dc, .82);
    sun.castShadow = true;
    sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
    Object.assign(sun.shadow.camera, {left: -70, right: 70, top: 70, bottom: -70, near: 10, far: 900});
    sun.shadow.bias = -.0006;
    sc.add(sun); sc.add(sun.target);
    const skyG = new THREE.SphereGeometry(20000, 32, 16), sp = skyG.attributes.position, cols = [], top = new THREE.Color(0x4f86c6), hor = new THREE.Color(0xcfdfee), bot = new THREE.Color(0xa9bccb), tmp = new THREE.Color();
    for (let k = 0; k < sp.count; k++){ const y = sp.getY(k) / 20000; tmp.copy(hor).lerp(y > 0 ? top : bot, y > 0 ? Math.pow(y, .55) : Math.min(1, -y * 4)); cols.push(tmp.r, tmp.g, tmp.b); }
    skyG.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    const sky = new THREE.Mesh(skyG, new THREE.MeshBasicMaterial({vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false}));
    sky.renderOrder = -1; sc.add(sky);
    try { sc.environment = makeEnv(rd); } catch (e) {}
    let ctl = null;
    if (THREE.OrbitControls){ ctl = new THREE.OrbitControls(cam, cv); ctl.enableDamping = true; ctl.dampingFactor = .08; ctl.maxPolarAngle = Math.PI * .485; ctl.minDistance = 6; ctl.maxDistance = 12000; ctl.screenSpacePanning = false; ctl.enabled = false; }
    G3 = {rd, sc, cam, sun, sky, ctl, small, grp: null, look: new THREE.Vector3(), hd: 0, focus: R ? R.you.k : 0, mode: prefs.cam, snap: true, tv: [], tvi: -1, line: null, cmp: {on: pendingCmp, t: 0, play: true, sp: 1, ha: {hi: 0}, hb: {hi: 0}, gh: [], ln: []}, vA: new THREE.Vector3(), vB: new THREE.Vector3(), lastT: new THREE.Vector3(), rid: 0};
    const rs = () => { const p = cv.parentElement, w = p ? p.clientWidth : 0, h = p ? p.clientHeight : 0; if (!w || !h) return; rd.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
    G3.rs = rs; const ro3 = new ResizeObserver(rs); ro3.observe(st); if ($('#stage2')) ro3.observe($('#stage2')); rs();
    st.addEventListener('pointerdown', e => { if (e.target.closest('.hud')) return; if (G3 && G3.ctl && (G3.mode === 'segui' || G3.mode === 'alto' || G3.mode === 'tv' || G3.mode === 'vicino')) setCam('libera'); }, true);
    if (R) build3D();
    l3set('');
  } catch (e) {
    G3 = null; G3err = 'Questo dispositivo non riesce ad aprire la vista 3D (WebGL non disponibile).'; l3set(G3err);
  }
}
function mats(){
  const G = G3; if (G.M) return G.M;
  const an = Math.min(16, G.rd.capabilities.getMaxAnisotropy());
  const tx = (sz, fn, nearest) => { const cv = D.createElement('canvas'); cv.width = cv.height = sz; fn(cv.getContext('2d'), sz); const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = an; t.minFilter = THREE.LinearMipmapLinearFilter; if (nearest) t.magFilter = THREE.NearestFilter; return t; };
  const noise = (base, a, b, n) => (g, s) => { g.fillStyle = base; g.fillRect(0, 0, s, s); const r = rng(11); for (let k = 0; k < n; k++){ g.fillStyle = r() < .5 ? a : b; const w = 1 + r() * 2.5; g.fillRect(r() * s, r() * s, w, w); } };
  const grass = tx(512, (g, s) => { for (let b = 0; b < 4; b++){ g.fillStyle = b % 2 ? '#517439' : '#597e3f'; g.fillRect(0, b * s / 4, s, s / 4); } const r = rng(7); for (let k = 0; k < 9000; k++){ g.fillStyle = r() < .5 ? 'rgba(20,40,10,.07)' : 'rgba(170,200,120,.06)'; g.fillRect(r() * s, r() * s, 2, 2); } });
  const asph = tx(512, noise('#3d4046', 'rgba(0,0,0,.07)', 'rgba(255,255,255,.035)', 26000));
  const grav = tx(256, noise('#bba87c', 'rgba(90,70,40,.12)', 'rgba(255,250,230,.1)', 9000));
  const kerb = tx(128, (g, s) => { g.fillStyle = '#d33b2c'; g.fillRect(0, 0, s, s); g.fillStyle = '#f1f1ee'; g.fillRect(0, 0, s, s / 2); });
  const chk = tx(64, (g, s) => { const q = s / 8; for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++){ g.fillStyle = (a + b) % 2 ? '#111' : '#f4f4f4'; g.fillRect(a * q, b * q, q, q); } }, true);
  chk.repeat.set(2, .5);
  const L = o => new THREE.MeshLambertMaterial(o), S = o => new THREE.MeshStandardMaterial(o);
  G.M = {grass: L({map: grass}), asph: L({map: asph}), grav: L({map: grav}), kerb: L({map: kerb}), white: L({color: 0xf2f2ee}), chk: L({map: chk}),
    wall: L({color: 0xc9cdd3, side: THREE.DoubleSide}), bld: L({color: 0xd6dae0}), bldD: L({color: 0x26303d}), roof: L({color: 0xf1f3f5}), stand: L({color: 0x55606f}), seat: L({color: 0x2f5fb8}), tree: L({color: 0xffffff}), trunk: L({color: 0x5b4632}),
    dark: S({color: 0x16191e, metalness: .25, roughness: .55}), glass: S({color: 0x0c1420, metalness: .55, roughness: .12}), tyre: L({color: 0x111214}),
    lf: new THREE.MeshBasicMaterial({color: 0xfff4d6}), lr: new THREE.MeshBasicMaterial({color: 0xff2a1f}),
    ring: new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: .9, depthWrite: false, side: THREE.DoubleSide}),
    line: new THREE.MeshBasicMaterial({vertexColors: true, transparent: true, opacity: .82}), lA: new THREE.MeshBasicMaterial({color: 0x64d2ff}), lB: new THREE.MeshBasicMaterial({color: 0xff9f0a}), paint: {},
    carbon: S({color: 0x15171b, metalness: .45, roughness: .4, envMapIntensity: .5}), glassC: new THREE.MeshPhysicalMaterial({color: 0x0a0d12, metalness: .2, roughness: .05, clearcoat: 1, clearcoatRoughness: .02}),
    tyreC: S({color: 0x141517, metalness: 0, roughness: .86, side: THREE.DoubleSide}), rimC: S({color: 0x16181b, metalness: .6, roughness: .45}), spokeC: S({color: 0x2b2e34, metalness: .85, roughness: .28}), nutC: S({color: 0xd5d9e0, metalness: .9, roughness: .22}),
    blob: new THREE.MeshBasicMaterial({map: blobTex(), transparent: true, depthWrite: false})};
  return G.M;
}
function rib(T, idx, y, fa, fb, vs){
  const n = idx.length, pos = new Float32Array(n * 6), nor = new Float32Array(n * 6), uv = new Float32Array(n * 4), ind = [];
  for (let k = 0; k < n; k++){
    const i = idx[k]; let a = fa(i, k), b = fb(i, k); if (a > b){ const s = a; a = b; b = s; }
    pos[k * 6] = T.x[i] + T.nx[i] * a; pos[k * 6 + 1] = y; pos[k * 6 + 2] = T.z[i] + T.nz[i] * a;
    pos[k * 6 + 3] = T.x[i] + T.nx[i] * b; pos[k * 6 + 4] = y; pos[k * 6 + 5] = T.z[i] + T.nz[i] * b;
    nor[k * 6 + 1] = 1; nor[k * 6 + 4] = 1;
    const v = k * T.ds / (vs || 8); uv[k * 4 + 1] = v; uv[k * 4 + 2] = 1; uv[k * 4 + 3] = v;
    if (k < n - 1){ const q = k * 2; ind.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ind);
  return g;
}
function wallG(T, idx, off, h, skip){
  const pos = [], ind = []; let prev = -1;
  for (let k = 0; k < idx.length; k++){
    const i = idx[k], o = off(i), px = T.x[i] + T.nx[i] * o, pz = T.z[i] + T.nz[i] * o;
    if (skip && skip(px, pz, i)){ prev = -1; continue; }
    const v = pos.length / 3; pos.push(px, 0, pz, px, h, pz);
    if (prev >= 0) ind.push(prev, v, prev + 1, prev + 1, v, v + 1);
    prev = v;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ind); g.computeVertexNormals();
  return g;
}
function boxG(T, w, h, d, i, off, y){ const g = new THREE.BoxGeometry(w, h, d); g.rotateY(Math.atan2(-T.tz[i], T.tx[i])); g.translate(T.x[i] + T.nx[i] * off, y + h / 2, T.z[i] + T.nz[i] * off); return g; }
function extG(pts, w){ const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (let k = 1; k < pts.length; k++) s.lineTo(pts[k][0], pts[k][1]); s.closePath(); const g = new THREE.ExtrudeGeometry(s, {depth: w, bevelEnabled: true, bevelThickness: .04, bevelSize: .04, bevelSegments: 1, steps: 1, curveSegments: 2}); g.translate(0, 0, -w / 2); return g; }
// ---------- auto 3D: modelli generici per classe, disegnati per LMU Lab ----------
// x in avanti, y in alto, z di lato. Ogni pezzo è una sezione a superellisse fatta scorrere lungo l'auto.
function loftG(S, o){
  o = o || {};
  const seg = o.seg || 24, nS = o.n || 3, nT = o.nT || nS, nB = o.nB || nS, yf = o.yb == null ? .45 : o.yb, cz = o.cz || 0, tp = o.taper || 0, gr = o.grow || 1;
  const patch = o.j0 != null, j0 = patch ? o.j0 : 0, j1 = patch ? o.j1 : seg, nj = j1 - j0;
  const ns = S.length, xa = S[ns - 1][0], xb = S[0][0], pos = [], uv = [], idx = [];
  const sp = (c, e) => Math.sign(c) * Math.pow(Math.abs(c), 2 / e);
  const ring = s => { const x = s[0], w = s[1], y0 = s[2], y1 = s[3], yb = y0 + (y1 - y0) * yf, out = []; for (let j = j0; j <= j1; j++){ const t = -Math.PI / 2 + j / seg * Math.PI * 2, ct = Math.cos(t), st = Math.sin(t), up = st >= 0, y = up ? yb + (y1 - yb) * sp(st, nT) : yb + (yb - y0) * sp(st, nB), z = w * (1 - (up ? tp * st : 0)) * sp(ct, up ? nT : nB); out.push([x, yb + (y - yb) * gr, cz + z * gr]); } return out; };
  const RR = S.map(ring);
  for (let i = 0; i < ns; i++) for (let j = 0; j <= nj; j++){ const p = RR[i][j]; pos.push(p[0], p[1], p[2]); uv.push((p[0] - xa) / (xb - xa || 1), j / (nj || 1)); }
  for (let i = 0; i < ns - 1; i++) for (let j = 0; j < nj; j++){ const a = i * (nj + 1) + j, b = a + nj + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  if (!patch) for (const f of [1, -1]){
    const i = f > 0 ? 0 : ns - 1, s = S[i], c0 = pos.length / 3;
    pos.push(s[0], s[2] + (s[3] - s[2]) * yf, cz); uv.push(0, 0);
    for (let j = 0; j <= nj; j++){ const p = RR[i][j]; pos.push(p[0], p[1], p[2]); uv.push(0, 0); }
    for (let j = 0; j < nj; j++) if (f > 0) idx.push(c0, c0 + 2 + j, c0 + 1 + j); else idx.push(c0, c0 + 1 + j, c0 + 2 + j);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// lastra sottile dal profilo laterale (ali, pinna, paratie)
function plateG(pts, d, z){ const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (let k = 1; k < pts.length; k++) s.lineTo(pts[k][0], pts[k][1]); s.closePath(); const g = new THREE.ExtrudeGeometry(s, {depth: d, bevelEnabled: true, bevelThickness: .006, bevelSize: .006, bevelSegments: 1, steps: 1, curveSegments: 2}); g.translate(0, 0, (z || 0) - d / 2); return g; }
const boxG3 = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const bxr = (w, h, d, x, y, z, rx, ry, rz) => { const g = new THREE.BoxGeometry(w, h, d); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); if (rx) g.rotateX(rx); return g.translate(x, y, z); };
function wheelsG(out, xs, z, r, w, spk){
  const pr = [[r - .13, -w / 2], [r - .03, -w / 2], [r - .006, -w / 2 + .03], [r, -w / 2 + .07], [r, w / 2 - .07], [r - .006, w / 2 - .03], [r - .03, w / 2], [r - .13, w / 2]].map(p => new THREE.Vector2(p[0], p[1]));
  const n = spk || 10, ri = r - .125, len = ri - .07;
  for (const x of xs) for (const s of [1, -1]){
    out.tyre.push(new THREE.LatheGeometry(pr, 28).rotateX(Math.PI / 2).translate(x, r, s * z));
    out.rim.push(new THREE.CylinderGeometry(ri, ri, w - .03, 24).rotateX(Math.PI / 2).translate(x, r, s * z));
    out.nut.push(new THREE.CylinderGeometry(.06, .06, w + .02, 10).rotateX(Math.PI / 2).translate(x, r, s * z));
    // razze sul lato esterno, ferme: la ruota non gira ma si legge come un cerchio vero
    const zf = s * (z + (w - .03) / 2 + .006);
    for (let k = 0; k < n; k++){ const a = k / n * Math.PI * 2, c = .065 + len / 2; out.spoke.push(bxr(len, .03, .014, x + Math.cos(a) * c, r + Math.sin(a) * c, zf, 0, 0, a)); }
    out.spoke.push(new THREE.TorusGeometry(ri - .012, .012, 6, 28).translate(x, r, zf));
  }
}
// riquadri del numero: lati, pinna o tetto
function platesG(list){ return list.map(q => { const g = new THREE.PlaneGeometry(q[3], q[4]); if (q[5] === 'top') g.rotateX(-Math.PI / 2); else if (q[5] === 'l') g.rotateY(Math.PI); return g.translate(q[0], q[1], q[2]); }); }
// prototipi: "hy" per le Hypercar, "lmp" per LMP2 e LMP3 (parafanghi più alti e fari grandi, come le LMP2 di oggi)
function protoGeo(kind){
  const lmp = kind === 'lmp', o = {paint: [], acc: [], str: [], roof: [], carbon: [], glass: [], tyre: [], rim: [], spoke: [], nut: [], lf: [], lr: [], plates: []};
  const tub = lmp ? [[2.55, .18, .1, .15], [2.46, .36, .08, .22], [2.25, .48, .07, .29], [1.95, .5, .07, .35], [1.55, .5, .07, .42], [1.15, .54, .07, .5], [.75, .6, .07, .57], [.25, .66, .07, .62], [-.55, .68, .07, .64], [-1.15, .64, .08, .66], [-1.75, .58, .11, .68], [-2.2, .56, .15, .64], [-2.47, .52, .21, .56]]
    : [[2.52, .2, .12, .17], [2.44, .42, .09, .24], [2.25, .56, .08, .3], [1.95, .56, .08, .35], [1.55, .54, .08, .41], [1.15, .56, .08, .49], [.75, .62, .08, .57], [.25, .68, .08, .62], [-.55, .7, .08, .64], [-1.15, .66, .09, .67], [-1.75, .6, .12, .68], [-2.2, .58, .16, .64], [-2.47, .54, .22, .56]], to = {n: 3, nT: 2.6, nB: 6};
  o.paint.push(loftG(tub, to));
  o.paint.push(loftG([[1.2, .74, .07, .32], [1.04, .98, .07, .52], [.4, 1, .07, .6], [-.5, 1, .07, .6], [-1.06, .98, .07, .54], [-1.22, .74, .07, .36]], {n: 5, nT: 3, nB: 8, yb: .45}));
  const cab = lmp ? [[1.02, .2, .5, .56], [.75, .43, .52, .84], [.42, .5, .55, 1.0], [.05, .52, .58, 1.07], [-.35, .5, .6, 1.06], [-.75, .43, .62, .97], [-1.1, .3, .64, .83], [-1.42, .14, .66, .72]]
    : [[.98, .18, .5, .55], [.72, .4, .52, .8], [.42, .48, .55, .97], [.05, .5, .58, 1.06], [-.35, .48, .6, 1.05], [-.75, .42, .62, .96], [-1.1, .3, .64, .82], [-1.42, .14, .66, .71]], co = {n: 2.4, nT: 2.2, nB: 4};
  o.paint.push(loftG(cab, co));
  o.glass.push(loftG(cab.slice(0, 4), Object.assign({j0: 4, j1: 20, grow: 1.01}, co)));
  o.glass.push(loftG(cab.slice(3, 5), Object.assign({j0: 7, j1: 9, grow: 1.01}, co)), loftG(cab.slice(3, 5), Object.assign({j0: 15, j1: 17, grow: 1.01}, co)));
  o.str.push(loftG(tub.slice(0, 8), Object.assign({j0: 11, j1: 13, grow: 1.008}, to)));
  // presa d'aria sul tetto e antenne (il tetto si nasconde nella vista dal pilota)
  o.roof.push(loftG([[.32, .05, 1.0, 1.04], [.18, .1, 1.0, 1.11], [-.1, .11, 1.0, 1.12], [-.32, .08, 1.0, 1.08]], {n: 4, nT: 3, nB: 6}));
  o.roof.push(boxG3(.012, .1, .1, .19, 1.075, 0));
  o.carbon.push(bxr(.008, .34, .008, -.62, 1.15, .06, 0, 0, .25)); if (lmp) o.carbon.push(bxr(.008, .26, .008, -.7, 1.12, -.08, 0, 0, .3));
  // pinna: più alta sulle LMP2
  o.paint.push(plateG(lmp ? [[-.55, 1.04], [-2.25, 1.15], [-2.4, 1.11], [-2.4, .62], [-1, .62]] : [[-.55, 1.02], [-2.25, 1.1], [-2.4, 1.06], [-2.4, .62], [-1, .62]], .03));
  const po = {n: 3.6, nT: 3, nB: 5, yb: .42};
  for (const s of [1, -1]){
    o.acc.push(loftG(lmp ? [[2.46, .22, .22, .4], [2.3, .29, .21, .6], [2.02, .31, .25, .72], [1.55, .31, .32, .77], [1.1, .29, .35, .71], [.8, .24, .3, .62], [.55, .2, .2, .58]]
      : [[2.44, .2, .22, .34], [2.3, .27, .21, .52], [2.05, .3, .26, .66], [1.55, .31, .34, .74], [1.1, .3, .36, .7], [.8, .26, .3, .62], [.55, .2, .2, .58]], Object.assign({cz: s * .76}, po)));
    o.acc.push(loftG([[-.62, .2, .2, .58], [-.9, .28, .3, .68], [-1.25, .31, .36, .78], [-1.58, .32, .36, .8], [-2, .31, .33, .75], [-2.3, .28, .32, .66], [-2.48, .24, .34, .56]], Object.assign({cz: s * .8}, po)));
    o.str.push(plateG([[-2.1, .6], [-2.1, 1.02], [-2.26, 1.24], [-2.64, 1.24], [-2.64, .7], [-2.48, .58]], .025, s * .95));
    o.carbon.push(plateG([[-1.98, .62], [-2.06, .62], [-2.36, 1.09], [-2.3, 1.1], [-2.16, .96]], .03, s * .28));
    // prese d'aria sulle pance e feritoie sopra i parafanghi
    o.carbon.push(boxG3(.05, .2, .2, .98, .34, s * .94));
    for (let k = 0; k < 5; k++){ o.carbon.push(bxr(.026, .012, .3, 1.42 - k * .075, (lmp ? .765 : .735) - k * .006, s * .76)); o.carbon.push(bxr(.026, .012, .3, -1.42 - k * .075, .79 - k * .004, s * .8)); }
    // alette anteriori: una sulle Hypercar, due sulle LMP2
    o.carbon.push(bxr(.24, .012, .17, 2.28, .36, s * .97, 0, 0, -.18));
    if (lmp) o.carbon.push(bxr(.2, .012, .14, 2.2, .47, s * .98, 0, 0, -.22));
    // specchietti: sulle LMP2 su un braccio sopra il parafango
    if (lmp){ o.paint.push(boxG3(.1, .07, .17, .74, .88, s * .82)); o.carbon.push(bxr(.03, .16, .025, .76, .79, s * .8, 0, 0, .3)); }
    else { o.paint.push(boxG3(.1, .07, .16, .6, .74, s * .93)); o.carbon.push(boxG3(.04, .12, .03, .6, .66, s * .86)); }
    // fari
    if (lmp){ o.glass.push(boxG3(.06, .16, .22, 2.27, .5, s * .78)); o.lf.push(boxG3(.02, .022, .2, 2.305, .57, s * .78), boxG3(.02, .05, .05, 2.305, .47, s * .72), boxG3(.02, .05, .05, 2.305, .47, s * .84)); }
    else o.lf.push(boxG3(.05, .04, .2, 2.29, .46, s * .79), boxG3(.03, .015, .3, 2.405, .28, s * .62));
  }
  o.carbon.push(plateG([[-2.18, 1.095], [-2.22, 1.118], [-2.3, 1.128], [-2.42, 1.126], [-2.52, 1.133], [-2.52, 1.118], [-2.42, 1.1], [-2.3, 1.088], [-2.22, 1.085]], 1.88));
  o.carbon.push(plateG([[-2.44, 1.15], [-2.49, 1.165], [-2.58, 1.2], [-2.585, 1.188], [-2.5, 1.148]], 1.88));
  o.carbon.push(boxG3(.3, .02, 1.84, 2.38, .07, 0), boxG3(.24, .15, 1.3, -2.36, .14, 0), boxG3(.24, .14, .02, -2.4, .15, .32), boxG3(.24, .14, .02, -2.4, .15, -.32));
  o.lr.push(boxG3(.025, .03, 1.9, -2.5, .5, 0), boxG3(.03, .07, .1, -2.5, .33, 0));
  wheelsG(o, [1.55], .8, .355, .3, lmp ? 12 : 10); wheelsG(o, [-1.58], .8, .36, .34, lmp ? 12 : 10);
  o.plates = platesG([[-.05, .32, 1.008, .44, .28], [-.05, .32, -1.008, .44, .28, 'l'], [-1.7, .92, .028, .44, .27], [-1.7, .92, -.028, .44, .27, 'l'], [-.32, 1.064, 0, .32, .24, 'top']]);
  return o;
}
function gtGeo(){
  const o = {paint: [], acc: [], str: [], roof: [], carbon: [], glass: [], tyre: [], rim: [], spoke: [], nut: [], lf: [], lr: [], plates: []};
  const mid = [[2.37, .84, .17, .45], [2.3, .95, .13, .56], [2.12, 1, .12, .63], [1.9, 1.05, .26, .69], [1.66, 1.08, .42, .73], [1.42, 1.08, .46, .75], [1.18, 1.08, .42, .77], [.96, 1.04, .26, .79], [.76, 1, .11, .81], [0, .99, .11, .86], [-.76, 1, .11, .88], [-.96, 1.04, .27, .9], [-1.18, 1.09, .43, .92], [-1.42, 1.1, .47, .93], [-1.66, 1.09, .43, .93], [-1.9, 1.05, .28, .93], [-2.12, 1, .15, .91], [-2.3, .95, .16, .86], [-2.37, .86, .2, .78]], mo = {n: 5, nT: 3.6, nB: 8, yb: .5, taper: .1};
  o.paint.push(loftG(mid, mo));
  for (const s of [1, -1]){
    o.acc.push(plateG([[-1.92, 1.1], [-1.92, 1.3], [-2.02, 1.36], [-2.38, 1.36], [-2.38, 1.12]], .025, s * .9));
    o.carbon.push(plateG([[-1.95, .9], [-2.05, .9], [-2.16, 1.23], [-2.08, 1.23]], .03, s * .42));
    o.paint.push(boxG3(.12, .08, .16, .5, .98, s * 1)); o.carbon.push(boxG3(.05, .1, .05, .5, .91, s * .94));
    o.lf.push(boxG3(.06, .07, .26, 2.28, .53, s * .74));
    o.lr.push(boxG3(.03, .06, .34, -2.36, .74, s * .7));
  }
  const cab = [[.64, .7, .82, .88], [.3, .68, .83, 1.04], [0, .66, .84, 1.14], [-.5, .64, .86, 1.2], [-1, .62, .88, 1.15], [-1.4, .6, .9, 1.04], [-1.78, .54, .91, .95]], co = {n: 3, nT: 2.6, nB: 6, taper: .22, yb: .3};
  o.paint.push(loftG(cab, co));
  o.glass.push(loftG(cab.slice(0, 3), Object.assign({j0: 7, j1: 17, grow: 1.01}, co)));
  o.glass.push(loftG(cab.slice(2, 5), Object.assign({j0: 6, j1: 9, grow: 1.01}, co)), loftG(cab.slice(2, 5), Object.assign({j0: 15, j1: 18, grow: 1.01}, co)));
  o.glass.push(loftG(cab.slice(4), Object.assign({j0: 8, j1: 16, grow: 1.01}, co)));
  o.acc.push(loftG(mid.slice(0, 9), Object.assign({j0: 11, j1: 13, grow: 1.008}, mo)), loftG(cab.slice(1, 6), Object.assign({j0: 11, j1: 13, grow: 1.014}, co)), loftG(mid.slice(14), Object.assign({j0: 11, j1: 13, grow: 1.008}, mo)));
  o.carbon.push(plateG([[-1.98, 1.235], [-2.02, 1.255], [-2.1, 1.265], [-2.2, 1.262], [-2.28, 1.27], [-2.28, 1.256], [-2.2, 1.242], [-2.1, 1.228], [-2.02, 1.226]], 1.78));
  o.carbon.push(plateG([[-2.2, 1.285], [-2.25, 1.3], [-2.33, 1.33], [-2.335, 1.318], [-2.26, 1.282]], 1.78));
  o.carbon.push(boxG3(.3, .025, 2, 2.3, .07, 0), boxG3(.02, .13, .86, 2.375, .3, 0), boxG3(.22, .16, 1.4, -2.33, .14, 0), boxG3(.22, .14, .02, -2.37, .15, .38), boxG3(.22, .14, .02, -2.37, .15, -.38), boxG3(.9, .3, 1.2, 1.42, .47, 0), boxG3(.9, .3, 1.2, -1.42, .5, 0));
  wheelsG(o, [1.42], .84, .345, .31); wheelsG(o, [-1.42], .84, .35, .33);
  o.plates = platesG([[-.05, .5, 1.0, .5, .34], [-.05, .5, -1.0, .5, .34, 'l'], [-.55, 1.226, 0, .4, .3, 'top']]);
  return o;
}
function carGeo(sh){
  if (CGEO[sh]) return CGEO[sh];
  const src = sh === 'gt' ? gtGeo() : protoGeo(sh), g = {};
  for (const k in src) if (src[k].length){ g[k] = mergeGeo(src[k]); SHARED.add(g[k]); }
  return (CGEO[sh] = g);
}
function rrect(x, a, b, w, h, r){ x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
const ctex = (cv, an) => { const t = new THREE.CanvasTexture(cv); t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = an || 1; return t; };
function plateTex(num, col){
  const cv = D.createElement('canvas'); cv.width = 256; cv.height = 176; const x = cv.getContext('2d');
  rrect(x, 4, 4, 248, 168, 28); x.fillStyle = col; x.fill();
  x.lineWidth = 9; x.strokeStyle = '#fff'; rrect(x, 16, 16, 224, 144, 18); x.stroke();
  x.fillStyle = '#fff'; x.font = '800 ' + (num.length > 2 ? 92 : 116) + 'px Inter, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(num, 128, 94);
  return ctex(cv, 4);
}
function labTex(num, name, col, hi){
  const cv = D.createElement('canvas'); cv.width = 512; cv.height = 112; const x = cv.getContext('2d');
  rrect(x, 4, 8, 504, 96, 28); x.fillStyle = hi ? 'rgba(255,255,255,.97)' : 'rgba(0,0,0,.84)'; x.fill();
  rrect(x, 14, 18, 116, 76, 18); x.fillStyle = col; x.fill();
  x.fillStyle = '#fff'; x.font = '800 ' + (num.length > 2 ? 42 : 50) + 'px Inter, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(num, 72, 58);
  x.textAlign = 'left'; x.fillStyle = hi ? '#000' : '#fff'; x.font = '700 44px Inter, Arial, sans-serif'; x.fillText(name, 146, 58, 350);
  return ctex(cv);
}
function pinTex(num, col, hi, tm){
  const cv = D.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d');
  x.beginPath(); x.arc(64, 64, 54, 0, Math.PI * 2); x.fillStyle = hi ? '#fff' : col; x.fill();
  x.lineWidth = 9; x.strokeStyle = hi ? '#000' : tm ? '#fff' : 'rgba(0,0,0,.55)'; x.stroke();
  x.fillStyle = hi ? '#000' : '#fff'; x.font = '800 ' + (num.length > 2 ? 44 : 56) + 'px Inter, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(num, 64, 68);
  return ctex(cv);
}
// colori di carrozzeria: la squadra bianca e rossa, gli altri da una tavolozza fissa
const LIV = [['#1F4FD1', '#F2F4F7'], ['#C8102E', '#15171B'], ['#15171B', '#FFD60A'], ['#0E7C4A', '#F2F4F7'], ['#F28C28', '#15171B'], ['#6D28D9', '#F2F4F7'], ['#0891B2', '#15171B'], ['#C9CED6', '#C8102E'], ['#FFD60A', '#1F4FD1'], ['#2B2F36', '#30D158'], ['#9B111E', '#F2F4F7'], ['#0B2545', '#64D2FF']];
const livOf = c => { const q = LIV[hstr(c.model + '#' + c.num) % LIV.length]; if (c.cls === 'P2') return {m: '#C3C5C8', a: '#C3C5C8', s: c.team ? '#D3261C' : q[0] === '#C9CED6' ? q[1] : q[0], mt: 1}; return c.team ? {m: '#E4E7EC', a: '#D3261C'} : {m: q[0], a: q[1]}; };
const LBS = .05, PNS = .062;
let BLOBG = null;
function carObj(cls, liv, num, name, hi, tm){
  const C = CLS[cls], gg = carGeo(C.sh === 'gt' ? 'gt' : cls === 'HY' ? 'hy' : 'lmp'), M = mats(), g = new THREE.Group();
  const mk = (geo, mat, cs) => { if (!geo) return null; const m = new THREE.Mesh(geo, mat); if (cs){ m.castShadow = true; m.receiveShadow = true; } g.add(m); return m; };
  mk(gg.paint, paintMat(liv.m, liv.mt), 1); mk(gg.acc, paintMat(liv.a, liv.mt), 1); mk(gg.str, paintMat(liv.s || liv.a), 1); g.userData.roof = mk(gg.roof, paintMat(liv.m, liv.mt), 1); mk(gg.carbon, M.carbon, 1); mk(gg.glass, M.glassC); mk(gg.tyre, M.tyreC, 1); mk(gg.rim, M.rimC); mk(gg.spoke, M.spokeC); mk(gg.nut, M.nutC); mk(gg.lf, M.lf); mk(gg.lr, M.lr);
  const pl = mk(gg.plates, new THREE.MeshStandardMaterial({map: plateTex(String(num), C.col), roughness: .45, metalness: 0})); if (pl) pl.userData.own = true;
  if (!BLOBG){ BLOBG = new THREE.PlaneGeometry(5.6, 2.5).rotateX(-Math.PI / 2).translate(0, .06, 0); SHARED.add(BLOBG); }
  const bl = new THREE.Mesh(BLOBG, M.blob); bl.renderOrder = 1; g.add(bl);
  if (cls === 'P3') g.scale.setScalar(.94); else if (cls === 'P2') g.scale.setScalar(.98);
  const sprite = (map, sx, sy, y, ro) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({map, depthTest: false, depthWrite: false, transparent: true, sizeAttenuation: false})); s.userData = {own: true, sx, sy}; s.center.set(.5, 0); s.position.y = y; s.renderOrder = ro; s.scale.set(sx, sy, 1); g.add(s); return s; };
  g.userData.lab = sprite(labTex(String(num), name, C.col, hi), LBS * 512 / 112, LBS, 2.15, 10);
  g.userData.pin = sprite(pinTex(String(num), C.col, hi, tm), PNS, PNS, 1.7, 11);
  g.userData.lab.visible = prefs.names; g.userData.pin.visible = false;
  return g;
}
// riflessi: un piccolo cielo con il sole, filtrato una volta sola
function makeEnv(rd){
  const sc = new THREE.Scene(), g = new THREE.SphereGeometry(50, 32, 16), p = g.attributes.position, cols = [], top = new THREE.Color(0x3f78c0), hor = new THREE.Color(0xdde7f1), gnd = new THREE.Color(0x46523a), c = new THREE.Color();
  for (let k = 0; k < p.count; k++){ const y = p.getY(k) / 50; c.copy(hor).lerp(y > 0 ? top : gnd, y > 0 ? Math.pow(y, .5) : Math.min(1, -y * 3)); cols.push(c.r, c.g, c.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  sc.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({vertexColors: true, side: THREE.BackSide})));
  const sun = new THREE.Mesh(new THREE.SphereGeometry(3.5, 16, 8), new THREE.MeshBasicMaterial({color: new THREE.Color(12, 11, 9.5)})); sun.position.set(24, 34, 18); sc.add(sun);
  const bar = new THREE.Mesh(new THREE.PlaneGeometry(46, 5), new THREE.MeshBasicMaterial({color: new THREE.Color(2.4, 2.4, 2.5), side: THREE.DoubleSide})); bar.position.set(0, 42, -8); bar.rotation.x = Math.PI / 2; sc.add(bar);
  const pm = new THREE.PMREMGenerator(rd), t = pm.fromScene(sc, .02, .1, 200).texture; pm.dispose(); g.dispose();
  return t;
}
function paintMat(col, mt){ const M = mats(), key = col + (mt ? '|m' : ''); return M.paint[key] || (M.paint[key] = G3.small ? new THREE.MeshStandardMaterial({color: new THREE.Color(col), metalness: mt ? .5 : .15, roughness: mt ? .32 : .36, envMapIntensity: mt ? .9 : .6}) : new THREE.MeshPhysicalMaterial({color: new THREE.Color(col), metalness: mt ? .4 : .1, roughness: mt ? .36 : .42, clearcoat: .7, clearcoatRoughness: .12, envMapIntensity: mt ? .7 : .5})); }
function blobTex(){ const cv = D.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d'), gr = x.createRadialGradient(64, 64, 6, 64, 64, 63); gr.addColorStop(0, 'rgba(0,0,0,.62)'); gr.addColorStop(.55, 'rgba(0,0,0,.34)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(cv); }
// vicino: nome del pilota; lontano: tondo col numero, così le auto si vedono anche dalla vista della pista
function updMarks(){
  const G = G3; if (!G || !G.grp) return;
  const cp = G.cam.position, far = G.mode === 'pista', kf = 2 * Math.tan(G.cam.fov * Math.PI / 360), list = G.cmp.on ? G.cmp.gh : R.cars.map(c => c.m3);
  const maxD = far ? 1e9 : G.mode === 'libera' || G.mode === 'alto' ? 2500 : 420;
  for (const m of list){ if (!m || !m.visible) continue; const u = m.userData, d = Math.max(1, m.position.distanceTo(cp)), pin = far || 5 / (d * kf) < .06, near = d < maxD; u.pin.visible = pin && near; u.lab.visible = prefs.names && !pin && near; }
}
// ---------- volante 3D, pedali e classifica ----------
// Modello: "Race Steering wheel - Lamborghini Essenza SCV12" di SDC PERFORMANCE (@Lambo_SC04), Sketchfab, CC BY 4.0.
// Modificato per LMU Lab: alleggerito, logo e schermo originali tolti, display e luci con i dati dal vivo.
const VW = {k: -1, ctx: null, tex: null, scl: 'cls'};
const WH = {rd: null, sc: null, cam: null, pivot: null, grp: null, ledCtx: null, ledTex: null, ledKey: '', leds: [], ready: false, loading: false, err: '', yaw: 0, pitch: 0, yawT: 0, pitchT: 0, ang: 0, drag: null, small: false, R: .54};
const W_GLTF = 'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js', W_MOPT = 'https://cdn.jsdelivr.net/npm/meshoptimizer@0.21.0/meshopt_decoder.js';
const jsP = {};
function loadJs(u){ return jsP[u] || (jsP[u] = new Promise((res, rej) => { const s = D.createElement('script'); s.src = u; s.onload = () => res(); s.onerror = () => { delete jsP[u]; rej(new Error(u)); }; D.head.appendChild(s); })); }
// il display è una tela normale: va sul volante 3D e, grande, nel riquadro accanto (funziona anche senza 3D)
function vCanvas(){
  if (VW.ctx) return VW.ctx;
  const cv = D.createElement('canvas'); cv.width = 800; cv.height = 512; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Display del volante con i dati dell\'auto');
  VW.ctx = cv.getContext('2d');
  const h = $('#vDisp'); if (h) h.appendChild(cv);
  return VW.ctx;
}
const wMsg = tx => { const l = $('#l4'); if (!l) return; l.hidden = !tx; if (tx) l.textContent = tx; };
function openWheel(){
  if (WH.ready){ wMsg(''); return; }
  if (WH.loading) return;
  if (WH.err){ wMsg(WH.err); return; }
  WH.loading = true; wMsg('Carico il volante 3D…');
  loadThree().then(() => { initWheel(); return Promise.all([loadJs(W_GLTF), loadJs(W_MOPT)]); })
    .then(() => fetch('wheel.json')).then(r => { if (!r.ok) throw new Error('wheel'); return r.json(); })
    .then(j => new Promise((res, rej) => { const bin = Uint8Array.from(atob(j.glb), ch => ch.charCodeAt(0)), ld = new THREE.GLTFLoader(); if (window.MeshoptDecoder) ld.setMeshoptDecoder(window.MeshoptDecoder); ld.parse(bin.buffer, '', res, rej); }))
    .then(g => useModel(g.scene))
    .catch(() => { if (WH.rd && !WH.ready){ try { useProc(); } catch (e) { WH.err = 'Il volante 3D non si è caricato. Il display qui accanto funziona lo stesso.'; wMsg(WH.err); } } else if (!WH.rd){ WH.err = 'Questo dispositivo non riesce ad aprire il volante 3D. Il display qui accanto funziona lo stesso.'; wMsg(WH.err); } })
    .then(() => { WH.loading = false; });
}
// riflessi da studio fotografico: pannelli luminosi intorno al volante
function studioEnv(rd){
  const s = new THREE.Scene(), add = (w, h, x, y, z, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({color: new THREE.Color(i, i, i), side: THREE.DoubleSide})); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  s.background = new THREE.Color(0x0d0e11);
  add(9, 3, 0, 7, 5, 4); add(3, 7, -8, 1, 3, 2); add(3, 7, 8, 2, -2, 1.5); add(14, 1.6, 0, -5, 6, .7); add(5, 5, 0, 2, -9, 1);
  const pm = new THREE.PMREMGenerator(rd), t = pm.fromScene(s, .03).texture; pm.dispose(); return t;
}
function initWheel(){
  if (WH.rd) return;
  const cv = $('#c4'), st = $('#stage2');
  const rd = new THREE.WebGLRenderer({canvas: cv, antialias: true, alpha: true});
  const small = Math.min(innerWidth, innerHeight) < 700 || (navigator.hardwareConcurrency || 8) <= 4;
  rd.setPixelRatio(Math.min(small ? 1.5 : 2, window.devicePixelRatio || 1)); rd.setClearColor(0x000000, 0);
  rd.outputEncoding = THREE.sRGBEncoding; rd.toneMapping = THREE.ACESFilmicToneMapping; rd.toneMappingExposure = 1.2;
  const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, .05, 60);
  try { sc.environment = studioEnv(rd); } catch (e) {}
  sc.add(new THREE.HemisphereLight(0xffffff, 0x1c1e22, .4));
  const k = new THREE.DirectionalLight(0xffffff, 1.2); k.position.set(2, 4, 6); sc.add(k);
  const f = new THREE.DirectionalLight(0xaec4ff, .4); f.position.set(-5, 1, 3); sc.add(f);
  const pivot = new THREE.Group(); sc.add(pivot);
  Object.assign(WH, {rd, sc, cam, pivot, small});
  const rs = () => { const w = st.clientWidth, h = st.clientHeight; if (!w || !h) return; rd.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  WH.rs = rs; new ResizeObserver(rs).observe(st); rs();
  // trascinando si gira intorno al volante; doppio clic: di nuovo di fronte
  cv.addEventListener('pointerdown', e => { WH.drag = {x: e.clientX, y: e.clientY, yaw: WH.yawT, pitch: WH.pitchT}; });
  window.addEventListener('pointermove', e => { const d = WH.drag; if (!d) return; WH.yawT = clamp(d.yaw + (e.clientX - d.x) * .006, -1, 1); WH.pitchT = clamp(d.pitch + (e.clientY - d.y) * .004, -.4, .55); });
  const up = () => { WH.drag = null; }; window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  cv.addEventListener('dblclick', () => { WH.yawT = 0; WH.pitchT = 0; });
}
// coordinate di tessitura piane, per la striscia di luci del modello
function planarUV(g){
  const p = g.attributes.position, n = p.count, uv = new Float32Array(n * 2); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (let k = 0; k < n; k++){ const x = p.getX(k), y = p.getY(k); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  for (let k = 0; k < n; k++){ uv[k * 2] = (p.getX(k) - x0) / (x1 - x0 || 1); uv[k * 2 + 1] = (p.getY(k) - y0) / (y1 - y0 || 1); }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}
function dispTex(){ const t = new THREE.CanvasTexture(vCanvas().canvas); t.encoding = THREE.sRGBEncoding; t.anisotropy = Math.min(8, WH.rd.capabilities.getMaxAnisotropy()); VW.tex = t; return t; }
function useModel(root){
  const bb = new THREE.Box3().setFromObject(root), c = bb.getCenter(new THREE.Vector3()), k = 1 / Math.max(1e-6, bb.max.x - bb.min.x);
  const g = new THREE.Group(); g.add(root); root.scale.setScalar(k); root.position.set(-c.x * k, -(bb.min.y + (bb.max.y - bb.min.y) * .52) * k, -c.z * k);
  const lc = D.createElement('canvas'); lc.width = 512; lc.height = 64; WH.ledCtx = lc.getContext('2d'); WH.ledTex = new THREE.CanvasTexture(lc); WH.ledTex.encoding = THREE.sRGBEncoding;
  const dt = dispTex(); dt.flipY = false;
  root.traverse(o => {
    if (!o.isMesh) return;
    const m = o.material, n = m.name || '';
    if (n === 'disp'){ o.material = new THREE.MeshBasicMaterial({map: dt, toneMapped: false}); return; }
    if (n === 'ledbar'){ planarUV(o.geometry); o.material = new THREE.MeshBasicMaterial({map: WH.ledTex, toneMapped: false}); return; }
    if (n === 'carbon' && !WH.small && m.map){ o.material = new THREE.MeshPhysicalMaterial({map: m.map, color: 0xa7abb2, metalness: .3, roughness: .4, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1.2}); return; }
    if (/^Material\.01[0-6]$/.test(n)){ m.emissive = m.color.clone().multiplyScalar(.5); m.roughness = .28; }
    if (m.isMeshStandardMaterial) m.envMapIntensity = 1;
  });
  WH.pivot.add(g); WH.grp = g; WH.model = true; WH.R = .55; WH.ready = true; wMsg('');
}
// volante di riserva disegnato per LMU Lab, se il modello non arriva
function useProc(){
  // colori in sRGB come nel resto della scena
  const S = o => { const m = new THREE.MeshStandardMaterial(o); m.color.convertSRGBToLinear(); m.envMapIntensity = .45; return m; }, B = c => new THREE.MeshBasicMaterial({color: new THREE.Color(c).convertSRGBToLinear(), toneMapped: false});
  const carbon = S({color: 0x1b1e23, metalness: .45, roughness: .36}), grip = S({color: 0x2a2b30, metalness: 0, roughness: .97}), knob = S({color: 0x2a2d33, metalness: .25, roughness: .6});
  const wg = new THREE.Group(), sh = new THREE.Shape();
  sh.moveTo(-.13, .108); sh.quadraticCurveTo(0, .122, .13, .108); sh.quadraticCurveTo(.186, .1, .192, .05); sh.lineTo(.196, -.035); sh.quadraticCurveTo(.192, -.09, .13, -.1); sh.quadraticCurveTo(0, -.118, -.13, -.1); sh.quadraticCurveTo(-.192, -.09, -.196, -.035); sh.lineTo(-.192, .05); sh.quadraticCurveTo(-.186, .1, -.13, .108);
  for (const s of [1, -1]){ const h = new THREE.Path(), a = s * .128, b = s * .152; h.moveTo(a, .05); h.quadraticCurveTo(a, .062, (a + b) / 2, .062); h.quadraticCurveTo(b, .062, b, .05); h.lineTo(b, -.052); h.quadraticCurveTo(b, -.064, (a + b) / 2, -.064); h.quadraticCurveTo(a, -.064, a, -.052); h.closePath(); sh.holes.push(h); }
  const plate = new THREE.ExtrudeGeometry(sh, {depth: .02, bevelEnabled: true, bevelThickness: .004, bevelSize: .004, bevelSegments: 2, curveSegments: 12}); plate.translate(0, 0, -.02);
  wg.add(new THREE.Mesh(plate, carbon));
  for (const s of [1, -1]){ const g = mergeGeo([new THREE.CylinderGeometry(.022, .022, .12, 18), new THREE.SphereGeometry(.022, 18, 10).translate(0, .06, 0), new THREE.SphereGeometry(.022, 18, 10).translate(0, -.06, 0)]); g.scale(.9, 1, 1.15); const m = new THREE.Mesh(g, grip); m.position.set(s * .172, -.005, -.006); wg.add(m); }
  const disp = new THREE.Mesh(new THREE.PlaneGeometry(.145, .093), new THREE.MeshBasicMaterial({map: dispTex(), toneMapped: false})); disp.position.set(0, .03, .0046); wg.add(disp);
  const ledG = new THREE.SphereGeometry(.0042, 12, 8).scale(1, 1, .5);
  WH.leds = []; for (let k = 0; k < 10; k++){ const m = new THREE.Mesh(ledG, B(0x1d1f23)); m.position.set(-.063 + k * .014, .092, .0045); wg.add(m); WH.leds.push(m); }
  const capG = new THREE.CylinderGeometry(.0098, .0098, .008, 22).rotateX(Math.PI / 2), ringG = new THREE.TorusGeometry(.0112, .0017, 8, 26);
  for (const b of [[-.106, .056, 0x30d158], [-.106, .027, 0xffd60a], [-.106, -.002, 0x64d2ff], [-.106, -.031, 0xbf5af2], [.106, .056, 0xff9f0a], [.106, .027, 0x0a84ff], [.106, -.002, 0xffffff], [.106, -.031, 0xff453a]]){ const c = new THREE.Mesh(capG, knob); c.position.set(b[0], b[1], .004); wg.add(c); const r = new THREE.Mesh(ringG, B(b[2])); r.position.set(b[0], b[1], .0062); wg.add(r); }
  wg.scale.setScalar(1 / .4);
  WH.pivot.add(wg); WH.grp = wg; WH.model = false; WH.R = .55; WH.ready = true; wMsg('');
}
function drawVStand(){
  const me = vCar(), ord = order(), list = VW.scl === 'cls' ? ord.filter(c => c.cls === me.cls) : ord;
  const ul = $('#vStand'); ul.innerHTML = standRows(list, me, 0);
  const mi = $('li.me', ul); if (mi && ul.scrollHeight > ul.clientHeight + 2) ul.scrollTop = Math.max(0, mi.offsetTop - ul.offsetTop - ul.clientHeight / 2 + mi.offsetHeight / 2);
  $$('#vScl button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.s === VW.scl)));
}

// ---------- micro errori: dove si esagera con freno, gas e sterzo ----------
function errGroups(laps){
  const g = {};
  for (const L of laps) for (const e of L.err){
    const q = g[e.ci] || (g[e.ci] = {ci: e.ci, n: e.n, ap: e.ap, cnt: 0, loss: 0, by: {}, occ: []});
    q.cnt++; q.loss += e.loss; q.by[e.k] = (q.by[e.k] || 0) + 1; q.occ.push({L, e});
  }
  return Object.values(g).sort((a, b) => b.loss - a.loss);
}
function drawErr(){
  const T = R.T, laps = errLaps(), gs = errGroups(laps), nl = Math.max(1, laps.length), tot = gs.reduce((a, q) => a + q.loss, 0), cnt = gs.reduce((a, q) => a + q.cnt, 0);
  $$('#eScope button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.s === ER.scope)));
  if (!gs.some(q => q.ci === ER.sel)) ER.sel = gs.length ? gs[0].ci : -1;
  if (!laps.length){ $('#eKpi').innerHTML = ''; $('#eList').innerHTML = '<p class="note" style="margin:0">' + (refLap() ? 'Servono altri giri puliti con la traccia: ognuno si confronta con il giro migliore.' : 'Servono almeno due giri puliti con la traccia: il migliore fa da riferimento.') + '</p>'; $('#eLeg').innerHTML = ''; drawErrMap([]); drawErrTrace(null); return; }
  const w = gs[0];
  $('#eKpi').innerHTML = '<div class="kpi"><span class="k">Giri guardati</span><b>' + laps.length + '</b></div><div class="kpi"><span class="k">Errori a giro</span><b>' + nf(cnt / nl, 1) + '</b></div><div class="kpi"><span class="k">Tempo perso a giro</span><b class="' + (tot / nl > .3 ? 'red' : '') + '">' + nf(tot / nl, 2) + ' s</b></div><div class="kpi"><span class="k">Punto peggiore</span><b>' + (w ? 'Curva ' + w.n : '–') + '</b></div>';
  $('#eList').innerHTML = gs.length ? gs.map(q => { const top = Object.keys(q.by).sort((a, b) => q.by[b] - q.by[a]); return '<button type="button" data-ci="' + q.ci + '" aria-pressed="' + (q.ci === ER.sel) + '"><span class="en"><i style="background:' + ERRT[top[0]].c + '"></i><b>Curva ' + q.n + '</b><span class="m">−' + nf(q.loss, 2) + ' s</span></span><span class="et">' + (q.cnt === 1 ? '1 volta' : q.cnt + ' volte') + ' · ' + top.map(k => ERRT[k].n + (q.by[k] > 1 ? ' ×' + q.by[k] : '')).join(', ') + '</span>' + (q.ci === ER.sel ? '<span class="ew">' + ERRT[top[0]].w + ' <b>' + ERRT[top[0]].fix + '</b></span>' : '') + '</button>'; }).join('') : '<p class="note" style="margin:0">Nessun errore nei giri scelti: guida pulita.</p>';
  $('#eLeg').innerHTML = ERRK.map(k => '<span><i style="background:' + ERRT[k].c + '"></i>' + ERRT[k].n + '</span>').join('');
  drawErrMap(gs); drawErrTrace(gs.find(q => q.ci === ER.sel));
}
function drawErrMap(gs){
  const svg = $('#eMap'), bx = $('#eMapB'), T = R.T, W = bx.clientWidth, H = bx.clientHeight; if (!W || !H) return;
  const pad = 22, s = Math.min((W - 2 * pad) / (T.x1 - T.x0), (H - 2 * pad) / (T.z1 - T.z0)), ox = (W - (T.x1 - T.x0) * s) / 2 - T.x0 * s, oy = (H - (T.z1 - T.z0) * s) / 2 - T.z0 * s;
  const X = i => T.x[i % T.N] * s + ox, Y = i => T.z[i % T.N] * s + oy, P = i => X(i).toFixed(1) + ' ' + Y(i).toFixed(1);
  let d = 'M' + P(0); for (let i = 2; i < T.N; i += 2) d += 'L' + P(i); d += 'Z';
  let h = '<path d="' + d + '" fill="none" stroke="#2A2B31" stroke-width="10" stroke-linejoin="round"/><path d="M' + P(0) + 'l0 0" stroke="#fff" stroke-width="12" stroke-linecap="square"/>';
  // ogni errore è un punto, spostato di poco perché si vedano tutti
  for (const q of gs) q.occ.forEach((o, k) => { const e = o.e, i = e.i, off = (k % 5 - 2) * 3.2, rr = 3 + clamp(e.loss / .1, 0, 1) * 3; h += '<circle cx="' + (X(i) + T.nx[i] * off).toFixed(1) + '" cy="' + (Y(i) + T.nz[i] * off).toFixed(1) + '" r="' + rr.toFixed(1) + '" fill="' + ERRT[e.k].c + '" fill-opacity=".9" stroke="#000" stroke-width="1"/>'; });
  for (const q of gs){ const i = q.ap, o = -T.corners[q.ci].dir * 20, x = X(i) + T.nx[i] * o, y = Y(i) + T.nz[i] * o, on = q.ci === ER.sel; h += '<g class="eg" data-ci="' + q.ci + '"><circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (on ? 15 : 12) + '" fill="' + (on ? '#fff' : '#1B1C20') + '" stroke="' + (on ? '#fff' : '#55585F') + '" stroke-width="2"/><text x="' + x.toFixed(1) + '" y="' + (y + 5).toFixed(1) + '" text-anchor="middle" font-size="14" font-weight="700" fill="' + (on ? '#000' : '#fff') + '">' + q.n + '</text></g>'; }
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.innerHTML = h;
}
function build3D(){
  const G = G3, T = R.T, M = mats(), N = T.N, hw = T.w / 2, sd = T.side;
  if (G.grp){ G.sc.remove(G.grp); G.grp.traverse(o => { if (o.geometry && !SHARED.has(o.geometry)) o.geometry.dispose(); if (o.userData.own){ if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); }
  const grp = new THREE.Group(); G.grp = grp; G.sc.add(grp); G.rid = R.rid; G.line = null; G.cmp.gh = []; G.cmp.ln = [];
  const add = (geo, mat, o) => { const m = new THREE.Mesh(geo, mat); if (o && o.rs) m.receiveShadow = true; if (o && o.cs) m.castShadow = true; grp.add(m); return m; };
  G.sc.fog.near = T.size * .75; G.sc.fog.far = T.size * 3.2 + 2600;
  const S = T.size + 3200, gp = new THREE.PlaneGeometry(S * 2, S * 2), ua = gp.attributes.uv;
  gp.rotateX(-Math.PI / 2); gp.translate(T.cx, 0, T.cz);
  for (let k = 0; k < ua.count; k++) ua.setXY(k, ua.getX(k) * S * 2 / 60, ua.getY(k) * S * 2 / 60);
  add(gp, M.grass, {rs: true});
  const all = []; for (let i = 0; i <= N; i++) all.push(i % N);
  const rg = (a, b) => { const o = []; for (let i = a; i <= b; i++) o.push(((i % N) + N) % N); return o; };
  add(rib(T, all, .03, () => -hw, () => hw, 9), M.asph, {rs: true});
  add(mergeGeo([rib(T, all, .045, () => -hw + .3, () => -hw + .55), rib(T, all, .045, () => hw - .55, () => hw - .3)]), M.white, {rs: true});
  const kb = [], gv = [];
  for (const c of T.corners){
    if (c.r > 420) continue;
    const s = c.dir;
    kb.push(rib(T, rg(c.apex - 9, c.apex + 6), .05, () => s * hw, () => s * (hw + 1.4), 6));
    kb.push(rib(T, rg(c.apex - 1, c.apex + 15), .05, () => -s * hw, () => -s * (hw + 1.4), 6));
    if (c.ang > 35){
      const a0 = c.apex - 8, sp = 36;
      gv.push(rib(T, rg(a0, a0 + sp), .02, () => -s * (hw + 1.4), (i, k) => { const o = -s * (hw + 4.4 + 19 * Math.sin(Math.PI * k / sp)); return T.near(T.x[i] + T.nx[i] * o, T.z[i] + T.nz[i] * o, 40, i, 25) < hw + 6 ? -s * (hw + 1.4) : o; }, 10));
    }
  }
  if (kb.length) add(mergeGeo(kb), M.kerb, {rs: true});
  if (gv.length) add(mergeGeo(gv), M.grav, {rs: true});
  const pz = rg(-55, 30), inPz = i => { const d = i > N / 2 ? i - N : i; return d >= -55 && d <= 30; };
  add(rib(T, pz, .028, () => sd * (hw + 6.8), () => sd * (hw + 20), 9), M.asph, {rs: true});
  const skip = (px, q, i) => T.near(px, q, 40, i, 14) < hw + 3;
  add(mergeGeo([wallG(T, all, () => sd * (hw + 25), 1, (px, q, i) => inPz(i) || skip(px, q, i)), wallG(T, all, () => -sd * (hw + 25), 1, skip), wallG(T, pz, () => sd * (hw + 6.2), 1.1)]), M.wall);
  const bl = [], bd = [], rf = [], sn = [], se = [];
  for (let k = -52; k <= 26; k += 8){ const i = (k + N) % N; bl.push(boxG(T, 32.6, 8, 14, i, sd * (hw + 28), 0)); bd.push(boxG(T, 32.7, 4.2, .4, i, sd * (hw + 20.9), 0)); rf.push(boxG(T, 33, .6, 16, i, sd * (hw + 28), 8)); }
  for (let k = -40; k <= 16; k += 8){ const i = (k + N) % N; sn.push(boxG(T, 32.4, 3, 9, i, -sd * (hw + 31), 0), boxG(T, 32.4, 9, 2, i, -sd * (hw + 41.5), 0)); se.push(boxG(T, 32.4, 3, 7, i, -sd * (hw + 37), 3)); rf.push(boxG(T, 32.6, .5, 14, i, -sd * (hw + 35.5), 9.5)); }
  add(mergeGeo(bl), M.bld, {cs: true, rs: true}); add(mergeGeo(bd), M.bldD); add(mergeGeo(rf), M.roof, {cs: true}); add(mergeGeo(sn), M.stand, {rs: true}); add(mergeGeo(se), M.seat);
  const gn = [];
  for (const s2 of [-1, 1]){ const g = new THREE.BoxGeometry(.7, 7.5, .7); g.translate(T.x[0] + T.nx[0] * s2 * (hw + 2), 3.75, T.z[0] + T.nz[0] * s2 * (hw + 2)); gn.push(g); }
  const beam = new THREE.BoxGeometry(1.2, 1.6, T.w + 5); beam.rotateY(Math.atan2(-T.tz[0], T.tx[0])); beam.translate(T.x[0], 7.3, T.z[0]); gn.push(beam);
  add(mergeGeo(gn), M.dark, {cs: true});
  add(rib(T, [0, 1], .055, () => -hw, () => hw, T.ds), M.chk);
  // alberi
  const area = (T.x1 - T.x0 + 1000) * (T.z1 - T.z0 + 1000) / 1e6, nT = Math.round(clamp(area * (G.small ? 60 : 110), G.small ? 200 : 350, G.small ? 600 : 1200));
  const pine = mergeGeo([new THREE.ConeGeometry(1, .62, 9).translate(0, .52, 0), new THREE.ConeGeometry(.74, .5, 9).translate(0, .86, 0)]), round = new THREE.IcosahedronGeometry(1, 1).scale(1, .9, 1).translate(0, 1.25, 0), trunk = new THREE.CylinderGeometry(.09, .13, 1, 6).translate(0, .5, 0);
  const imP = new THREE.InstancedMesh(pine, M.tree, nT), imR = new THREE.InstancedMesh(round, M.tree, nT), imT = new THREE.InstancedMesh(trunk, M.trunk, nT * 2);
  const r = rng(hstr(T.id)), mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), col = new THREE.Color();
  let nP = 0, nR = 0, nTr = 0;
  for (let a = 0; a < nT * 8 && nP + nR < nT; a++){
    const px = T.x0 - 500 + r() * (T.x1 - T.x0 + 1000), qz = T.z0 - 500 + r() * (T.z1 - T.z0 + 1000), d = T.near(px, qz, 80);
    if (d < hw + 40 || (d > 80 && r() > .3)) continue;
    const isP = r() < .62, h = isP ? 9 + r() * 9 : 6 + r() * 5, rr = isP ? 2.4 + r() * 1.8 : 2.6 + r() * 2.2;
    q.setFromAxisAngle(ps.set(0, 1, 0), r() * 6.28);
    mtx.compose(ps.set(px, 0, qz), q, sc.set(rr, h, rr));
    if (isP){ imP.setMatrixAt(nP, mtx); if (imP.setColorAt) imP.setColorAt(nP, col.setHSL(.29 + r() * .05, .38 + r() * .18, .17 + r() * .07)); nP++; }
    else { mtx.compose(ps.set(px, 0, qz), q, sc.set(rr, rr * .95, rr)); imR.setMatrixAt(nR, mtx); if (imR.setColorAt) imR.setColorAt(nR, col.setHSL(.22 + r() * .07, .36 + r() * .2, .24 + r() * .08)); nR++; }
    mtx.compose(ps.set(px, 0, qz), q, sc.set(isP ? 3.5 : 3, isP ? h * .2 : 1.4, isP ? 3.5 : 3)); imT.setMatrixAt(nTr++, mtx);
  }
  for (const [im, n] of [[imP, nP], [imR, nR], [imT, nTr]]){ im.count = n; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; grp.add(im); }
  // telecamere TV
  G.tv = [];
  for (let i = 10; i < N; i += 85){
    let s = 0; for (let k = 0; k < 40; k++) s += T.kap[(i + k) % N];
    const side = s > 0 ? -1 : 1, o = side * (hw + 24), px = T.x[i] + T.nx[i] * o, qz = T.z[i] + T.nz[i] * o;
    if (T.near(px, qz, 40, i, 12) < hw + 6) continue;
    G.tv.push({i, p: new THREE.Vector3(px, 6 + (i % 3) * 3, qz)});
  }
  // auto
  G.pitI = {};
  R.cars.forEach((c, k) => { G.pitI[c.k] = (-48 + Math.round(k * 70 / Math.max(1, R.cars.length - 1)) + N) % N; c.m3 = carObj(c.cls, livOf(c), c.num, c.drv, c.you, c.team); grp.add(c.m3); });
  const rgG = new THREE.RingGeometry(3, 3.3, 48); rgG.rotateX(-Math.PI / 2);
  G.ring = new THREE.Mesh(rgG, M.ring); G.ring.renderOrder = 2; grp.add(G.ring);
  if (!R.cars[G.focus]) G.focus = R.you.k;
  G.snap = true; G.tvi = -1;
  buildLine3D();
  if (G.cmp.on) setCmp(true);
  setCam(G.mode);
}
const RAMP = ['#FF453A', '#FF9F0A', '#FFD60A', '#30D158', '#64D2FF'];
function setCam(m){
  const G = G3; if (!G) return;
  if ((m === 'libera' || m === 'pista') && !G.ctl) m = 'segui';
  G.mode = m; prefs.cam = m; save();
  $$('.cams button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cam === m)));
  if (G.ctl) G.ctl.enabled = m === 'libera' || m === 'pista';
  G.snap = true; G.tvi = -1;
  const T = R.T, fp = focusObj().position;
  if (m === 'pista'){ const d = T.size * .62 / Math.tan(22.5 * Math.PI / 180) / Math.min(1, G.cam.aspect || 1); G.ctl.target.set(T.cx, 0, T.cz); G.cam.fov = 45; G.cam.position.set(T.cx + d * .1, d * .8, T.cz + d * .59); G.cam.updateProjectionMatrix(); G.ctl.update(); }
  if (m === 'libera'){ G.ctl.target.copy(fp); G.cam.fov = 50; G.cam.position.set(fp.x - 12, 6, fp.z + 12); G.cam.updateProjectionMatrix(); G.ctl.update(); G.lastT.copy(fp); }
  if (m === 'vicino') G.orb = 0;
  updMarks();
}
function focusObj(){ const G = G3; if (G.cmp.on && G.cmp.gh[0]) return G.cmp.gh[0]; const c = R.cars[G.focus] || R.you; return c.m3; }
function frame3D(dt){
  const G = G3; if (!G || !R) return;
  if (!G.grp || G.rid !== R.rid) build3D();
  const T = R.T;
  const cmp = G.cmp.on;
  if (!cmp){ for (const c of R.cars) placeCar(c); }
  else cmpStep(dt);
  ghost3D();
  const fo = focusObj(), fp = fo.position;
  let da = fo.rotation.y - G.hd; da = ((da + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  G.hd = G.snap ? fo.rotation.y : G.hd + da * (1 - Math.exp(-dt * 5));
  const dx = Math.cos(G.hd), dz = -Math.sin(G.hd);
  G.ring.visible = !cmp && G.mode !== 'segui' && G.mode !== 'vicino'; G.ring.position.set(fp.x, .07, fp.z);
  let fov = G.cam.fov;
  const lk = 1 - Math.exp(-dt * 9);
  if (G.mode === 'segui' || G.mode === 'alto'){
    const sg = G.mode === 'segui', back = sg ? 8.4 : 26, up = sg ? 2.6 : 52, ahead = sg ? 7.5 : 16, ly = sg ? .85 : 1;
    G.cam.position.set(fp.x - dx * back, up, fp.z - dz * back);
    const tx = fp.x + dx * ahead, tz = fp.z + dz * ahead;
    if (G.snap) G.look.set(tx, ly, tz); else G.look.lerp(G.vA.set(tx, ly, tz), lk);
    G.cam.lookAt(G.look); fov = sg ? 56 : 42;
  } else if (G.mode === 'vicino'){
    G.orb = (G.orb || 0) + dt * .3;
    const hf = Math.atan(Math.tan(21 * Math.PI / 180) * (G.cam.aspect || 1)), a = G.hd + 2.35 + G.orb, r0 = Math.max(7.2, 3.4 / Math.tan(hf));
    G.cam.position.set(fp.x + Math.cos(a) * r0, 1.9 + .6 * Math.sin(G.orb * .8), fp.z - Math.sin(a) * r0);
    G.look.set(fp.x, .55, fp.z); G.cam.lookAt(G.look); fov = 42;
  } else if (G.mode === 'tv'){
    const ci = (G.cmp.on ? Math.floor(G.cmp.fa || 0) : Math.floor((R.cars[G.focus] || R.you).fi)) % T.N;
    const rel = q => { let d = q.i - ci; if (d > T.N / 2) d -= T.N; if (d < -T.N / 2) d += T.N; return d * T.ds; };
    if (G.tv.length && (G.tvi < 0 || !G.tv[G.tvi] || rel(G.tv[G.tvi]) < -70)){ let b = -1, bd = 1e9; G.tv.forEach((q, k) => { const r = rel(q); if (r > -30 && r < bd){ bd = r; b = k; } }); if (b < 0) b = 0; G.tvi = b; G.snap = true; }
    const tc = G.tv[G.tvi];
    if (tc){ G.cam.position.copy(tc.p); G.look.copy(fp).setY(1); G.cam.lookAt(G.look); fov = clamp(2 * Math.atan(6.5 / Math.max(5, tc.p.distanceTo(fp))) * 180 / Math.PI, 3, 50); }
  } else if (G.mode === 'libera' && G.ctl){
    G.vA.copy(fp).sub(G.lastT); G.cam.position.add(G.vA); G.ctl.target.copy(fp); G.lastT.copy(fp); G.ctl.update();
  } else if (G.ctl) G.ctl.update();
  if (Math.abs(G.cam.fov - fov) > .01){ G.cam.fov = G.snap ? fov : G.cam.fov + (fov - G.cam.fov) * (1 - Math.exp(-dt * 4)); G.cam.updateProjectionMatrix(); }
  if (G.labFov !== G.cam.fov){ G.labFov = G.cam.fov; const k = Math.tan(G.cam.fov * Math.PI / 360) / Math.tan(55 * Math.PI / 360); G.grp.traverse(o => { if (o.isSprite && o.userData.sy) o.scale.set(o.userData.sx * k, o.userData.sy * k, 1); }); }
  G.snap = false;
  G.sun.target.position.set(fp.x, 0, fp.z); G.sun.position.set(fp.x + 160, 300, fp.z + 120);
  G.sky.position.copy(G.cam.position);
  G.rd.render(G.sc, G.cam);
}
// confronto traiettorie in 3D
let pendingCmp = false;
function setCmp(on){
  const G = G3;
  $('#m3g').hidden = on; $('#m3c').hidden = !on; $('#m3l').hidden = on;
  if (!G || !R){ pendingCmp = on; return; }
  for (const m of G.cmp.gh) G.grp.remove(m);
  for (const m of G.cmp.ln){ G.grp.remove(m); m.geometry.dispose(); }
  G.cmp.gh = []; G.cmp.ln = [];
  G.cmp.on = on;
  for (const c of R.cars) if (c.m3) c.m3.visible = !on;
  if (on){
    anaPrep();
    const A = getLap(AN.a), B = getLap(AN.b), T = R.T, N = T.N, idx = [];
    if (A && B){
      for (let i = 0; i <= N; i++) idx.push(i % N);
      const M = mats();
      G.cmp.ln = [new THREE.Mesh(rib(T, idx, .066, i => A.p.n[i] - .35, i => A.p.n[i] + .35), M.lA), new THREE.Mesh(rib(T, idx, .068, i => B.p.n[i] - .35, i => B.p.n[i] + .35), M.lB)];
      G.cmp.ln.forEach(m => G.grp.add(m));
      G.cmp.gh = [carObj(A.cls, {m: '#64D2FF', a: '#15171B'}, 'A', A.drv, false), carObj(B.cls, {m: '#FF9F0A', a: '#15171B'}, 'B', B.drv, false)];
      G.cmp.gh.forEach(m => G.grp.add(m));
      G.cmp.A = A; G.cmp.B = B; G.cmp.t = 0; G.cmp.ha = {hi: 0}; G.cmp.hb = {hi: 0};
      cmpStep(0);
    }
  }
  buildLine3D();
  G.snap = true;
}
function cmpStep(dt){
  const G = G3, c = G.cmp, A = c.A, B = c.B, T = R.T, N = T.N; if (!A || !B || !c.gh.length) return;
  const end = Math.max(A.T, B.T) + 1.5;
  if (c.play){ c.t += dt * c.sp; if (c.t > end){ c.t = 0; c.ha.hi = 0; c.hb.hi = 0; } }
  const put = (m, L, h, t) => { const tn = Math.min(t, L.T - 1e-3) / L.pace, fi = idxAt(L.p, tn, h), i = Math.floor(fi) % N, j = (i + 1) % N, f = fi - Math.floor(fi), k2 = (i + 2) % N; m.position.set(L.p.X[i] + (L.p.X[j] - L.p.X[i]) * f, 0, L.p.Z[i] + (L.p.Z[j] - L.p.Z[i]) * f); m.rotation.y = Math.atan2(-(L.p.Z[k2] - L.p.Z[i]), L.p.X[k2] - L.p.X[i]); return fi; };
  const fa = put(c.gh[0], A, c.ha, c.t), fb = put(c.gh[1], B, c.hb, c.t);
  c.fa = fa; c.fb = fb;
  c.d = tAtF(B.p, fa) * B.pace - Math.min(c.t, A.T);
}
function updCmpUi(){
  const G = G3; if (!G || !G.cmp.on || !G.cmp.A) return;
  const c = G.cmp, A = c.A, B = c.B, N = R.T.N, ia = Math.floor(c.fa) % N, ib = Math.floor(c.fb) % N;
  $('#c3T').textContent = nf(Math.min(c.t, Math.max(A.T, B.T)), 1) + ' s';
  if (D.activeElement !== $('#c3S')) $('#c3S').value = Math.round(clamp(c.t / Math.max(A.T, B.T), 0, 1) * 1000);
  $('#c3R').innerHTML = '<div><span class="k lA">A</span><b>' + Math.round(A.p.v[ia] * 3.6 / A.pace) + ' km/h</b></div><div><span class="k lB">B</span><b>' + Math.round(B.p.v[ib] * 3.6 / B.pace) + ' km/h</b></div><div class="wide"><span class="k">Distacco di B in questo punto</span><b class="' + (c.d > 0 ? 'lA' : 'lB') + '">' + sg(c.d) + ' s</b></div>';
}

// ---------- analisi ----------
function chartSvg(svg, cfg){
  const d = AN.d, W = svg.clientWidth, H = svg.clientHeight; if (!W || !H || !d) return;
  const ml = 46, mr = 8, mt = cfg.cor ? 18 : 6, mb = cfg.xax ? 22 : 4, iw = W - ml - mr, ih = H - mt - mb, L = R.T.L;
  const X = s => ml + s / L * iw, Y = v => mt + (1 - (v - cfg.y0) / (cfg.y1 - cfg.y0)) * ih;
  let h = '';
  for (const v of cfg.ticks) h += '<line class="gl" x1="' + ml + '" x2="' + (W - mr) + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '"/><text class="yt" x="' + (ml - 7) + '" y="' + Y(v).toFixed(1) + '">' + cfg.fmt(v) + '</text>';
  if (cfg.cor){ let lx = -99; for (const c of R.T.corners){ const xv = X(c.apex * R.T.ds), x = xv.toFixed(1); h += '<line class="cl" x1="' + x + '" x2="' + x + '" y1="' + mt + '" y2="' + (H - mb) + '"/>'; if (xv - lx >= (c.n > 9 ? 20 : 14)){ h += '<text class="ct" x="' + x + '" y="' + (mt - 5) + '">' + c.n + '</text>'; lx = xv; } } }
  if (cfg.xax){ const stp = iw < 420 ? 2000 : 1000; for (let s = 0; s <= L; s += stp) h += '<text class="xt" x="' + X(s).toFixed(1) + '" y="' + (H - 5) + '">' + (s / 1000) + ' km</text>'; }
  const path = (y, step) => { let p = ''; for (let k = 0; k < d.n; k++){ const x = X(d.x[k]).toFixed(1), v = Y(y[k]).toFixed(1); p += k ? (step ? 'H' + x + 'V' + v : 'L' + x + ' ' + v) : 'M' + x + ' ' + v; } return p; };
  if (cfg.zero != null){
    const y0 = Y(0).toFixed(1), p = path(cfg.s[0].y), a = p + 'L' + X(d.x[d.n - 1]).toFixed(1) + ' ' + y0 + 'L' + X(0).toFixed(1) + ' ' + y0 + 'Z';
    h += '<clipPath id="cpU"><rect x="0" y="0" width="' + W + '" height="' + y0 + '"/></clipPath><clipPath id="cpD"><rect x="0" y="' + y0 + '" width="' + W + '" height="' + H + '"/></clipPath>';
    h += '<path d="' + a + '" fill="#64D2FF" fill-opacity=".28" clip-path="url(#cpU)"/><path d="' + a + '" fill="#FF9F0A" fill-opacity=".28" clip-path="url(#cpD)"/><line class="zl" x1="' + ml + '" x2="' + (W - mr) + '" y1="' + y0 + '" y2="' + y0 + '"/>';
  }
  for (const s of cfg.s) h += '<path d="' + path(s.y, s.step) + '" fill="none" stroke="' + s.c + '" stroke-width="' + (s.w || 1.8) + '" stroke-linejoin="round"/>';
  h += '<g class="cur"></g>';
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.innerHTML = h;
  svg._m = {X, Y, ml, iw, mt, mb, H, s: cfg.s};
}
function drawCharts(){
  const d = AN.d; if (!d) return;
  let dm = .05; for (let k = 0; k < d.n; k++) dm = Math.max(dm, Math.abs(d.dl[k]));
  const dr = Math.ceil(dm * 10) / 10, vmax = Math.ceil(Math.max(...d.vA, ...d.vB) / 50) * 50, gmax = Math.max(...d.gA, ...d.gB);
  chartSvg($('#chD svg'), {y0: -dr, y1: dr, ticks: [-dr, 0, dr], fmt: v => sg(v, 1), zero: 0, s: [{y: d.dl, c: '#FFFFFF', w: 1.6}]});
  chartSvg($('#chV svg'), {y0: 0, y1: vmax, ticks: [0, 100, 200, 300].filter(v => v <= vmax), fmt: v => v, cor: true, s: [{y: d.vA, c: '#64D2FF'}, {y: d.vB, c: '#FF9F0A'}]});
  chartSvg($('#chT svg'), {y0: 0, y1: 100, ticks: [0, 100], fmt: v => v + '%', s: [{y: d.tA, c: '#64D2FF', w: 1.5}, {y: d.tB, c: '#FF9F0A', w: 1.5}]});
  chartSvg($('#chB svg'), {y0: 0, y1: 100, ticks: [0, 100], fmt: v => v + '%', s: [{y: d.bA, c: '#64D2FF', w: 1.5}, {y: d.bB, c: '#FF9F0A', w: 1.5}]});
  chartSvg($('#chG svg'), {y0: .5, y1: gmax + .5, ticks: [1, Math.round(gmax / 2), gmax], fmt: v => v, xax: true, s: [{y: d.gA, c: '#64D2FF', step: true, w: 1.6}, {y: d.gB, c: '#FF9F0A', step: true, w: 1.6}]});
}
function drawAMap(){
  const d = AN.d, svg = $('#aMap'), bx = $('#aMapB'), T = R.T, W = bx.clientWidth, H = bx.clientHeight; if (!d || !W || !H) return;
  const pad = 18, s = Math.min((W - 2 * pad) / (T.x1 - T.x0), (H - 2 * pad) / (T.z1 - T.z0)), ox = (W - (T.x1 - T.x0) * s) / 2 - T.x0 * s, oy = (H - (T.z1 - T.z0) * s) / 2 - T.z0 * s;
  const P = i => (T.x[i % T.N] * s + ox).toFixed(1) + ' ' + (T.z[i % T.N] * s + oy).toFixed(1);
  let base = 'M' + P(0); for (let i = 2; i < T.N; i += 2) base += 'L' + P(i); base += 'Z';
  let h = '<path d="' + base + '" fill="none" stroke="#2A2B31" stroke-width="10" stroke-linejoin="round"/>';
  const seg = 12;
  for (let k = 0; k + seg < d.n; k += seg){
    const dd = d.dl[k + seg] - d.dl[k], i0 = k * d.st, i1 = (k + seg) * d.st;
    let p = 'M' + P(i0); for (let i = i0 + 2; i <= i1; i += 2) p += 'L' + P(i);
    h += '<path d="' + p + '" fill="none" stroke="' + (dd > 0 ? '#64D2FF' : '#FF9F0A') + '" stroke-width="' + (2 + clamp(Math.abs(dd) / .02, 0, 1) * 6).toFixed(1) + '" stroke-opacity="' + (.35 + clamp(Math.abs(dd) / .02, 0, 1) * .65).toFixed(2) + '" stroke-linecap="round"/>';
  }
  for (const c of T.corners){ if (T.corners.length > 14 && c.n % 2 === 0 && W < 360) continue; const i = c.apex, o = -c.dir * 15; h += '<text class="ct" x="' + (T.x[i] * s + ox + T.nx[i] * o).toFixed(1) + '" y="' + (T.z[i] * s + oy + T.nz[i] * o).toFixed(1) + '" dominant-baseline="central">' + c.n + '</text>'; }
  h += '<circle id="aDot" r="7" fill="#fff" stroke="#000" stroke-width="2"/>';
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.innerHTML = h;
  AN.mp = {s, ox, oy};
}
function setCur(k){
  const d = AN.d; if (!d) return;
  k = clamp(k, 0, d.n - 1); AN.cur = k;
  for (const id of ['chD', 'chV', 'chT', 'chB', 'chG']){
    const svg = $('#' + id + ' svg'), m = svg._m; if (!m) continue;
    const x = m.X(d.x[k]).toFixed(1);
    $('.cur', svg).innerHTML = '<line x1="' + x + '" x2="' + x + '" y1="' + m.mt + '" y2="' + (m.H - m.mb) + '"/>' + m.s.map(s => '<circle cx="' + x + '" cy="' + m.Y(s.y[k]).toFixed(1) + '" r="3.5" fill="' + s.c + '"/>').join('');
  }
  const sp = '<span class="lA">A</span> ', sq = ' · <span class="lB">B</span> ';
  $('#rdD').innerHTML = nf(d.x[k] / 1000, 2) + ' km · B ' + sg(d.dl[k]) + ' s';
  $('#rdV').innerHTML = sp + Math.round(d.vA[k]) + sq + Math.round(d.vB[k]) + ' km/h';
  $('#rdT').innerHTML = sp + Math.round(d.tA[k]) + '%' + sq + Math.round(d.tB[k]) + '%';
  $('#rdB').innerHTML = sp + Math.round(d.bA[k]) + '%' + sq + Math.round(d.bB[k]) + '%';
  $('#rdG').innerHTML = sp + d.gA[k] + sq + d.gB[k];
  const dot = $('#aDot'), T = R.T;
  if (dot && AN.mp){ const i = Math.min(T.N - 1, k * d.st); dot.setAttribute('cx', (T.x[i] * AN.mp.s + AN.mp.ox).toFixed(1)); dot.setAttribute('cy', (T.z[i] * AN.mp.s + AN.mp.oy).toFixed(1)); }
}

// ---------- strategia ----------
const SG = {inp: null, sel: -1};
function plan(o){
  const Dd = o.h * 3600, need = o.cons / 100 * (o.save ? .97 : 1);
  let t = 0, e = 1, laps = 0, age = 0, stops = 0, pitT = 0, si = 0, stt = {laps: 0, t0: 0};
  const stints = [];
  while (t < Dd && laps < 5000){
    t += o.lap * (1 + .0006 * age) * (o.save ? 1.003 : 1); laps++; age++; stt.laps++; e -= need;
    if (t >= Dd) break;
    if (e < need){
      const rem = (Dd - t) / o.lap + 1, add = Math.max(0, Math.min(1, rem * need + need * .3) - e), tyres = o.dbl ? si % 2 === 1 : true;
      const stat = 5 + add * o.ref + (tyres ? o.tyre : 0);
      stt.t1 = t; stt.tyres = tyres; stints.push(stt); si++;
      t += o.pit + stat; pitT += o.pit + stat; stops++; e += add; if (tyres) age = 0;
      stt = {laps: 0, t0: t};
    }
  }
  stt.t1 = t; stints.push(stt);
  return {stints, laps, stops, pitT, D: Dd, end: t};
}
function parseLap(s){ const m = String(s).trim().replace(',', '.').match(/^(?:(\d+):)?(\d+(?:\.\d+)?)$/); if (!m) return NaN; return (m[1] ? +m[1] * 60 : 0) + +m[2]; }
function writeStrat(){ const o = SG.inp; $('#stH').value = o.h; $('#stLap').value = lt(o.lap); $('#stCons').value = o.cons; $('#stPit').value = o.pit; $('#stRef').value = o.ref; $('#stTyre').value = o.tyre; }
function drawStrat(reset){
  if (reset || !SG.inp){ SG.inp = stratDefaults(); writeStrat(); SG.sel = -1; }
  const o = {h: +$('#stH').value, lap: parseLap($('#stLap').value), cons: +$('#stCons').value, pit: +$('#stPit').value, ref: +$('#stRef').value, tyre: +$('#stTyre').value};
  const bad = !(o.h >= .5 && o.h <= 24) ? 'La durata va da mezz\'ora a 24 ore.' : !(o.lap > 20 && o.lap < 600) ? 'Scrivi il tempo sul giro come 2:04.5.' : !(o.cons >= .5 && o.cons <= 25) ? 'Il consumo va da 0,5 a 25 % al giro.' : !(o.pit >= 0 && o.ref >= 0 && o.tyre >= 0) ? 'I tempi ai box non possono essere negativi.' : '';
  const er = $('#sErr'); er.hidden = !bad; er.textContent = bad;
  $('#sDur').innerHTML = [1, 2, 4, 6, 8, 10, 12, 24].map(h => '<button type="button" class="chip" data-h="' + h + '" aria-pressed="' + (o.h === h) + '">' + h + ' ore</button>').join('');
  if (bad) return;
  SG.inp = o;
  const S = [['Gomme nuove a ogni sosta', {dbl: false}], ['Gomme per due stint', {dbl: true}], ['Due stint e risparmio del 3%', {dbl: true, save: true}]].map(a => ({n: a[0], r: plan(Object.assign({}, o, a[1]))}));
  let bi = 0; S.forEach((s, k) => { const b = S[bi].r; if (s.r.laps > b.laps || (s.r.laps === b.laps && s.r.end < b.end)) bi = k; });
  const sel = SG.sel >= 0 ? SG.sel : bi, P = S[sel].r;
  $('#sBestT').textContent = sel === bi ? 'Piano consigliato' : 'Piano scelto';
  $('#sBestN').textContent = S[sel].n;
  $('#sStops').textContent = P.stops; $('#sLaps').textContent = P.laps;
  $('#sPitT').textContent = Math.floor(P.pitT / 60) + ':' + String(Math.round(P.pitT % 60)).padStart(2, '0');
  $('#sTl').innerHTML = P.stints.map((s, k) => '<div class="tls d' + (k % 2) + '" style="flex:' + Math.max(1, s.t1 - s.t0).toFixed(0) + ' 1 0" title="Stint ' + (k + 1) + ': ' + giri(s.laps) + '"><b>' + s.laps + '</b>' + (P.stints.length <= 10 ? '<span>giri</span>' : '') + '</div>' + (k < P.stints.length - 1 ? '<div class="tlp" style="flex:' + Math.max(1, P.stints[k + 1].t0 - s.t1).toFixed(0) + ' 1 0"></div>' : '')).join('');
  $('#sTlEnd').textContent = 'Arrivo dopo ' + hms(P.end);
  $('#sTleg').innerHTML = '<span><i style="background:#64D2FF"></i>stint</span><span><i style="background:#FF9F0A"></i>stint dopo la sosta</span><span><i style="background:#000;border:1px solid #4A4B52"></i>sosta</span>';
  $('#sCmp').innerHTML = '<thead><tr><th>Strategia</th><th class="r">Soste</th><th class="r">Giri</th><th class="r hm">Ai box</th><th class="r">Arrivo</th></tr></thead><tbody>' + S.map((s, k) => '<tr data-k="' + k + '" class="' + (k === sel ? 'sel' : '') + '"><td>' + s.n + (k === bi ? '<span class="best">Migliore</span>' : '') + '</td><td class="m r">' + s.r.stops + '</td><td class="m r">' + s.r.laps + '</td><td class="m r hm">' + Math.round(s.r.pitT) + ' s</td><td class="m r">' + hms(s.r.end) + '</td></tr>').join('') + '</tbody>';
  $('#sStick').innerHTML = '<span>' + P.stops + ' soste · ' + P.laps + ' giri</span><span class="k">' + S[sel].n + '</span>';
  updStratNow();
}
// ---------- squadra ----------
// ---------- circuiti e auto ----------
function miniMap(id){
  const p = TRK[id].pts; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let i = 0; i < p.length; i += 2){ x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); }
  const W = 220, H = 100, pad = 8, s = Math.min((W - 2 * pad) / (x1 - x0), (H - 2 * pad) / (z1 - z0)), ox = (W - (x1 - x0) * s) / 2 - x0 * s, oy = (H - (z1 - z0) * s) / 2 - z0 * s;
  let d = ''; for (let i = 0; i < p.length; i += 2) d += (i ? 'L' : 'M') + (p[i] * s + ox).toFixed(1) + ' ' + (p[i + 1] * s + oy).toFixed(1);
  return '<svg viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true"><path d="' + d + 'Z"/><circle cx="' + (p[0] * s + ox).toFixed(1) + '" cy="' + (p[1] * s + oy).toFixed(1) + '" r="4"/></svg>';
}
function silh(cls){
  const S = SHP[CLS[cls].sh === 'gt' ? 'gt' : 'proto'], col = CLS[cls].col, pts = a => a.map(q => q[0] + ',' + (-q[1])).join(' ');
  return '<svg class="sil" viewBox="-2.7 -1.36 5.4 1.5" aria-hidden="true"><polygon points="' + pts(S.body) + '" fill="' + col + '"/><polygon points="' + pts(S.cab) + '" fill="' + col + '"/>' + S.glass.map(g => '<polygon points="' + pts(g) + '" fill="#0B0C0E"/>').join('') + S.wx.map(x => '<circle cx="' + x + '" cy="' + (-S.wr) + '" r="' + S.wr + '" fill="#000" stroke="#6E737C" stroke-width=".05"/>').join('') + '<rect x="' + (S.wing[0] - S.wing[3] / 2) + '" y="' + (-S.wing[1] - .04) + '" width="' + S.wing[3] + '" height=".08" fill="#C9CED6"/></svg>';
}
function drawCat(){
  const q = prefs.q.trim().toLowerCase(), f = prefs.cf;
  $('#cF').innerHTML = [['tutti', 'Tutti'], ['inclusi', 'Inclusi nel gioco'], ['2024', 'Pacchetti 2024'], ['elms', 'ELMS'], ['usa', 'Circuiti USA']].map(a => '<button type="button" class="chip" data-f="' + a[0] + '" aria-pressed="' + (f === a[0]) + '">' + a[1] + '</button>').join('');
  const keep = (grp, txt) => (f === 'tutti' || grp === f) && (!q || txt.toLowerCase().includes(q));
  const bdg = (k, lab) => { const b = PKG[k]; return '<span class="bdg" style="background:' + b[1] + ';color:' + b[2] + '">' + esc(lab || b[0]) + '</span>'; };
  const tr = CT.filter(t => keep(PKG[t[3]][3], t.join(' ')));
  $('#cT').innerHTML = tr.map(t => '<article class="tc"><div class="tcm' + (t[5] ? '' : ' no') + '">' + (t[5] ? miniMap(t[5]) : 'Mappa 3D dal primo giro registrato in gioco') + '</div><div class="tch"><h3>' + esc(t[0]) + '</h3>' + bdg(t[3], t[4]) + '</div><p class="k">' + esc(t[1]) + ' · ' + nf(t[6], 3) + ' km</p><p>' + esc(t[2]) + '</p></article>').join('');
  $('#cTn').hidden = tr.length > 0;
  let nC = 0;
  const cbd = $('#cCls'); if (cbd && !cbd.innerHTML) cbd.innerHTML = clsBand();
  $('#cC').innerHTML = CC.map(([k, list]) => { const l = list.filter(c => keep(PKG[c[2]][3], c.join(' ') + ' ' + CLS[k].n)); nC += l.length; if (!l.length) return ''; return '<div class="cgh"><i style="background:' + CLS[k].col + '"></i><b>' + CLS[k].n + '</b><span class="k">' + l.length + ' auto</span></div><div class="ccs">' + l.map(c => '<div class="cc">' + silh(k) + '<div><b>' + esc(c[0]) + '</b><span class="k">' + esc(c[1]) + '</span></div>' + bdg(c[2], c[3]) + '</div>').join('') + '</div>'; }).join('');
  $('#cCn').hidden = nC > 0;
  $('#cSum').textContent = tr.length + (tr.length === 1 ? ' circuito · ' : ' circuiti · ') + nC + ' auto';
}

// ---------- danni, ibrido, elettronica ----------
// ---------- sagome viste dall'alto (disegnate per LMU Lab, una per classe) ----------
let UID = 0;
const TVD = {HY: [200, 500, 1], P2: [190, 470, 1], P3: [182, 452, 1], GT3: [204, 470, 0], GTE: [198, 462, 0]};
// sagome viste dall'alto prese dai modelli 3D: stessa forma e stessi colori dell'auto usata (x in avanti, z di lato, in metri)
const TOPS = {
  hy: {tub: [[2.52, .2], [2.44, .42], [2.25, .56], [1.95, .56], [1.55, .54], [1.15, .56], [.75, .62], [.25, .68], [-.55, .7], [-1.15, .66], [-1.75, .6], [-2.2, .58], [-2.47, .54]],
    ff: [[2.44, .2], [2.3, .27], [2.05, .3], [1.55, .31], [1.1, .3], [.8, .26], [.55, .2]], fz: .76, rf: [[-.62, .2], [-.9, .28], [-1.25, .31], [-1.58, .32], [-2, .31], [-2.3, .28], [-2.48, .24]], rz: .8,
    cab: [[.98, .18], [.72, .4], [.42, .48], [.05, .5], [-.35, .48], [-.75, .42], [-1.1, .3], [-1.42, .14]], gl: [0, 4], wf: [1.55, .8, .355, .3], wr: [-1.58, .8, .36, .34], wing: [-2.18, -2.52, .94], ep: [-2.1, -2.64, .95], fin: [-.55, -2.4], num: -.32, str: [2.5, .25]},
  lmp: {tub: [[2.55, .18], [2.46, .36], [2.25, .48], [1.95, .5], [1.55, .5], [1.15, .54], [.75, .6], [.25, .66], [-.55, .68], [-1.15, .64], [-1.75, .58], [-2.2, .56], [-2.47, .52]],
    ff: [[2.46, .22], [2.3, .29], [2.02, .31], [1.55, .31], [1.1, .29], [.8, .24], [.55, .2]], fz: .76, rf: [[-.62, .2], [-.9, .28], [-1.25, .31], [-1.58, .32], [-2, .31], [-2.3, .28], [-2.48, .24]], rz: .8,
    cab: [[1.02, .2], [.75, .43], [.42, .5], [.05, .52], [-.35, .5], [-.75, .43], [-1.1, .3], [-1.42, .14]], gl: [0, 4], wf: [1.55, .8, .355, .3], wr: [-1.58, .8, .36, .34], wing: [-2.18, -2.52, .94], ep: [-2.1, -2.64, .95], fin: [-.55, -2.4], num: -.32, str: [2.52, .25]},
  gt: {tub: [[2.37, .84], [2.3, .95], [2.12, 1], [1.9, 1.05], [1.66, 1.08], [1.42, 1.08], [1.18, 1.08], [.96, 1.04], [.76, 1], [0, .99], [-.76, 1], [-.96, 1.04], [-1.18, 1.09], [-1.42, 1.1], [-1.66, 1.09], [-1.9, 1.05], [-2.12, 1], [-2.3, .95], [-2.37, .86]],
    cab: [[.64, .7], [.3, .68], [0, .66], [-.5, .64], [-1, .62], [-1.4, .6], [-1.78, .54]], gl: [0, 2], rgl: [4, 6], wf: [1.42, .84, .345, .31], wr: [-1.42, .84, .35, .33], wing: [-1.98, -2.33, .89], ep: [-1.92, -2.38, .9], num: -.55, str: [2.3, -2.3], mir: .5}
};
const TOPK = cls => CLS[cls].sh === 'gt' ? 'gt' : cls === 'HY' ? 'hy' : 'lmp';
// curva morbida chiusa che passa per i punti (Catmull-Rom)
function smoothP(pts){
  const n = pts.length, f = v => v.toFixed(1); let d = 'M' + f(pts[0][0]) + ' ' + f(pts[0][1]);
  for (let i = 0; i < n; i++){ const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n]; d += 'C' + f(p1[0] + (p2[0] - p0[0]) / 6) + ' ' + f(p1[1] + (p2[1] - p0[1]) / 6) + ' ' + f(p2[0] - (p3[0] - p1[0]) / 6) + ' ' + f(p2[1] - (p3[1] - p1[1]) / 6) + ' ' + f(p2[0]) + ' ' + f(p2[1]); }
  return d + 'Z';
}
// contorno di un pezzo: lato destro dal muso alla coda, poi il sinistro a ritroso
const outl = (sec, cz, S, sc, kw) => { const r = sec.map(q => [(cz + q[1] * (kw || 1)) * S * sc, -q[0] * S * sc]), l = sec.slice().reverse().map(q => [(cz - q[1] * (kw || 1)) * S * sc, -q[0] * S * sc]); return smoothP(r.concat(l)); };
function topSvg(cls, num, plain, liv, model){
  const G = TOPS[TOPK(cls)], S = 100, sc = cls === 'P3' ? .94 : cls === 'P2' ? .98 : 1, id = 'tv' + (++UID), col = CLS[cls].col, gt = !G.ff;
  const L = liv || {m: '#3A3D44', a: '#2E3036'}, st = L.s || L.a, f = v => v.toFixed(1);
  const xs = G.tub.map(q => q[0]), xF = Math.max(...xs) * S * sc, xR = Math.min(...xs, G.ep[1]) * S * sc;
  const zMax = Math.max(...G.tub.map(q => q[1]), G.ff ? G.fz + Math.max(...G.ff.map(q => q[1])) : 0, G.rf ? G.rz + Math.max(...G.rf.map(q => q[1])) : 0, G.ep[2]) * S * sc;
  const hw = zMax, hl = Math.max(xF, -xR), tw = 30;
  let parts = outl(G.tub, 0, S, sc);
  const fend = [];
  if (G.ff) for (const s of [1, -1]){ fend.push(outl(G.ff, s * G.fz, S, sc), outl(G.rf, s * G.rz, S, sc)); }
  const clip = '<path d="' + parts + '"/>' + fend.map(d => '<path d="' + d + '"/>').join('');
  // gomme fuori dalla sagoma, con le tre fasce di temperatura
  let ty = '';
  [G.wf, G.wf, G.wr, G.wr].forEach((w, k) => {
    const left = k % 2 === 0, cy = -w[0] * S * sc, tyl = w[2] * 2 * S * sc * .92, x0 = left ? -hw - 8 - tw : hw + 8, y0 = cy - tyl / 2;
    ty += '<rect x="' + f(left ? -hw - 9 : hw - 1) + '" y="' + f(cy - 4) + '" width="10" height="8" fill="#45484F"/><clipPath id="' + id + 't' + k + '"><rect x="' + f(x0) + '" y="' + f(y0) + '" width="' + tw + '" height="' + f(tyl) + '" rx="7"/></clipPath><g clip-path="url(#' + id + 't' + k + ')">';
    for (let q = 0; q < 3; q++) ty += '<rect data-t="' + k + '" data-s="' + (left ? q : 2 - q) + '" x="' + f(x0 + q * tw / 3) + '" y="' + f(y0) + '" width="' + f(tw / 3 + .6) + '" height="' + f(tyl) + '" fill="#2A2C31"/>';
    ty += '</g><rect class="tyo" data-to="' + k + '" x="' + f(x0) + '" y="' + f(y0) + '" width="' + tw + '" height="' + f(tyl) + '" rx="7"/>';
  });
  // carrozzeria con i colori della livrea
  let body = '<path d="' + parts + '" fill="' + L.m + '"/>';
  if (G.str){ const a = -G.str[0] * S * sc, b = -G.str[1] * S * sc; body += '<rect x="-7" y="' + f(a) + '" width="14" height="' + f(b - a) + '" rx="4" fill="' + st + '"/>'; }
  body += fend.map(d => '<path d="' + d + '" fill="' + L.a + '" stroke="rgba(0,0,0,.35)" stroke-width="1.5"/>').join('');
  if (gt && G.mir) for (const s of [1, -1]) body += '<rect x="' + f(s > 0 ? hw - 4 : -hw - 8) + '" y="' + f(-G.mir * S * sc - 6) + '" width="12" height="12" rx="3" fill="' + L.m + '" stroke="rgba(0,0,0,.4)"/>';
  body += '<path d="' + outl(G.cab, 0, S, sc) + '" fill="' + L.m + '" stroke="rgba(0,0,0,.35)" stroke-width="1.5"/>';
  const gl = (a, b, k) => '<path class="gls" d="' + outl(G.cab.slice(a, b + 1), 0, S, sc, k) + '"/>';
  body += gl(G.gl[0], G.gl[1], .86) + (G.rgl ? gl(G.rgl[0], G.rgl[1], .8) : '');
  if (G.fin) body += '<line class="fin" x1="0" y1="' + f(-G.fin[0] * S * sc) + '" x2="0" y2="' + f(-G.fin[1] * S * sc) + '"/>';
  // ombra ai lati per dare volume
  const shade = '<rect x="' + f(-hw - 2) + '" y="' + f(-hl - 2) + '" width="' + f(2 * hw + 4) + '" height="' + f(2 * hl + 4) + '" fill="url(#' + id + 'g)"/>';
  // ala posteriore e paratie
  const wy0 = -G.wing[0] * S * sc, wy1 = -G.wing[1] * S * sc, ww = G.wing[2] * S * sc, ey0 = -G.ep[0] * S * sc, ey1 = -G.ep[1] * S * sc, ex = G.ep[2] * S * sc;
  const wing = '<rect x="' + f(-ex - 3) + '" y="' + f(ey0) + '" width="6" height="' + f(ey1 - ey0) + '" rx="2" fill="' + st + '"/><rect x="' + f(ex - 3) + '" y="' + f(ey0) + '" width="6" height="' + f(ey1 - ey0) + '" rx="2" fill="' + st + '"/><rect data-w x="' + f(-ww) + '" y="' + f(wy0) + '" width="' + f(2 * ww) + '" height="' + f(wy1 - wy0) + '" rx="4" fill="#45484F"/>';
  const xa = -hw / 3, xb = hw / 3, ya = -hl / 3, yb = hl / 3, X0 = -hw - 30, X1 = hw + 30, Y0 = -hl - 30, Y1 = hl + 30;
  const Z = [[xa, Y0, xb, ya], [X0, Y0, xa, ya], [X0, ya, xa, yb], [X0, yb, xa, Y1], [xa, yb, xb, Y1], [xb, yb, X1, Y1], [xb, ya, X1, yb], [xb, Y0, X1, ya]];
  const nb = -G.num * S * sc;
  return '<svg class="tv" data-hw="' + f(hw) + '" data-hl="' + f(hl) + '" viewBox="' + f(-hw - 48) + ' ' + f(-hl - 14) + ' ' + f(2 * hw + 96) + ' ' + f(2 * hl + 28) + '" role="img" aria-label="Vista dall\'alto: ' + esc(model || CLS[cls].n) + '"><defs><clipPath id="' + id + '">' + clip + '</clipPath><linearGradient id="' + id + 'g" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".45"/><stop offset=".3" stop-color="#000" stop-opacity="0"/><stop offset=".7" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></linearGradient></defs>' + ty +
    body + '<g clip-path="url(#' + id + ')">' + shade +
    Z.map((z, k) => '<rect data-z="' + k + '" x="' + f(z[0]) + '" y="' + f(z[1]) + '" width="' + f(z[2] - z[0]) + '" height="' + f(z[3] - z[1]) + '" fill="transparent"/>').join('') +
    '<path class="gl2" d="M' + f(xa) + ' ' + f(Y0) + 'V' + f(Y1) + 'M' + f(xb) + ' ' + f(Y0) + 'V' + f(Y1) + 'M' + f(X0) + ' ' + f(ya) + 'H' + f(X1) + 'M' + f(X0) + ' ' + f(yb) + 'H' + f(X1) + '"/></g>' + wing +
    (plain ? '' : '<circle cx="0" cy="' + f(nb) + '" r="17" fill="#fff" stroke="' + col + '" stroke-width="3"/><text class="num" x="0" y="' + f(nb) + '">' + esc(num) + '</text>') +
    '<g class="imp" data-imp style="display:none"><circle r="9" fill="#FF453A"/><circle class="ring" r="9" fill="none" stroke="#FF453A" stroke-width="3"/></g></svg>';
}
function clsBand(){
  return ['HY', 'P2', 'P3', 'GT3', 'GTE'].map(k => { const g = CC.find(x => x[0] === k), n = g ? g[1].length : 0; return '<div class="tvc">' + topSvg(k, '', true) + '<b>' + CLS[k].n + '</b><span>' + n + (n === 1 ? ' auto nel gioco' : ' auto nel gioco') + '</span></div>'; }).join('');
}

// ---------- telemetria in diretta (ultimi 20 secondi) ----------
const TRC = {n: 400, v: new Float32Array(400), th: new Float32Array(400), br: new Float32Array(400), st: new Float32Array(400), h: 0, acc: 0};
function drawTrace(){
  const bx = $('#trBox'), cv = $('#trCv'), W = bx.clientWidth, H = bx.clientHeight; if (!W || !H) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)){ cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
  const n = TRC.n, ml = 38, iw = W - ml - 4, top = 6, ih = H - 12, X = k => ml + k / (n - 1) * iw;
  let vmax = CLS[R.you.cls].vTop || 300; for (let k = 0; k < n; k++) if (TRC.v[k] > vmax) vmax = TRC.v[k] + 10;
  x.strokeStyle = '#26272C'; x.lineWidth = 1; x.fillStyle = '#9AA1AB'; x.font = '13px Inter, sans-serif'; x.textAlign = 'right'; x.textBaseline = 'middle';
  for (const v of [100, 200, 300]){ if (v >= vmax) continue; const y = top + ih - v / vmax * ih; x.beginPath(); x.moveTo(ml, y); x.lineTo(W - 4, y); x.stroke(); x.fillText(String(v), ml - 6, y); }
  const line = (arr, f, col, w, fill) => { x.beginPath(); for (let k = 0; k < n; k++){ const y = f(arr[(TRC.h + 1 + k) % n]); if (k) x.lineTo(X(k), y); else x.moveTo(X(k), y); } if (fill){ x.lineTo(X(n - 1), top + ih); x.lineTo(X(0), top + ih); x.closePath(); x.fillStyle = fill; x.fill(); } else { x.strokeStyle = col; x.lineWidth = w; x.lineJoin = 'round'; x.stroke(); } };
  const yP = v => top + ih - v * ih;
  line(TRC.br, yP, '', 0, 'rgba(239,68,68,.28)'); line(TRC.br, yP, '#FF453A', 1.5);
  line(TRC.th, yP, '#30D158', 1.5);
  line(TRC.st, v => top + ih / 2 - v * ih * .45, '#64D2FF', 1.2);
  line(TRC.v, v => top + ih - v / vmax * ih, '#FFFFFF', 2.2);
}

// ---------- navigazione: sezioni e schede ----------
const TABS = {
  live: [['pilota', 'Pilota'], ['classifica', 'Classifica'], ['mappa', 'Mappa'], ['telemetria', 'Telemetria'], ['radio', 'Radio'], ['giri', 'Giri']],
  auto: [['gomme', 'Gomme e freni', 'Gomme'], ['danni', 'Danni'], ['energia', 'Energia'], ['motore', 'Motore ed elettronica', 'Motore']],
  traiettorie: [['gara', 'Auto in pista', 'In pista'], ['confronto', 'Confronto giri', 'Confronto']],
  volante: [],
  analisi: [['grafici', 'Grafici'], ['curve', 'Curva per curva', 'Curve'], ['settori', 'Settori'], ['errori', 'Micro errori', 'Errori']],
  strategia: [['piano', 'Piano'], ['dati', 'Dati'], ['adesso', 'Adesso']],
  squadra: [['piloti', 'Piloti'], ['classifica', 'Classifica'], ['sessioni', 'Sessioni']],
  circuiti: [['piste', 'Circuiti'], ['auto', 'Auto'], ['classi', 'Classi']],
  collega: [],
  diretta: [],
  admin: [['utenti', 'Account'], ['giri', 'Giri'], ['sessioni', 'Sessioni'], ['accessi', 'Accessi']]
};
const VT = {collega: 'Account', admin: 'Amministrazione', volante: 'Volante, pedali e classifica', diretta: 'Diretta dei piloti'};
let view = '', tab = '';
function parseHash(){
  let h = ''; try { h = decodeURIComponent((location.hash || '').slice(1)); } catch (e) {}
  const i = h.indexOf('-');
  let v = i < 0 ? h : h.slice(0, i), t = i < 0 ? '' : h.slice(i + 1);
  if (!TABS[v]){ v = 'live'; t = ''; }
  const ts = TABS[v], ok = x => ts.some(q => q[0] === x);
  if (!ts.length) t = '';
  else if (!ok(t)) t = ok(prefs.tabs[v]) ? prefs.tabs[v] : ts[0][0];
  return [v, t];
}
function buildTabs(v){
  const ts = TABS[v];
  const el = $('#tabsx');
  el.style.setProperty('--tc', String(ts.length > 4 ? 3 : Math.max(1, ts.length)));
  el.innerHTML = ts.length ? ts.map(t => '<a role="tab" href="#' + v + '-' + t[0] + '" data-tab="' + t[0] + '" aria-selected="false"><span class="t1">' + t[1] + '</span><span class="t2">' + (t[2] || t[1]) + '</span></a>').join('') : '<span class="stt">' + VT[v] + '</span>';
  fitBars();
}
// altezza vera della barra delle schede, per far stare ogni scheda nello schermo
function fitBars(){ const sb = $('.sub'); if (sb) D.documentElement.style.setProperty('--tbh', sb.offsetHeight + 'px'); }
function route(){
  const ht = parseHash(), v = ht[0], t = ht[1];
  if (v === view && t === tab) return;
  const vc = v !== view, pv = view;
  view = v; tab = t;
  if (t){ prefs.tabs[v] = t; save(); }
  if (vc){
    $$('.view').forEach(x => x.classList.toggle('on', x.id === 'v-' + v));
    $$('a[data-v]').forEach(a => { if (a.dataset.v === v) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    const mb = $('#moreBtn'); if (mb) mb.classList.toggle('on', ['squadra', 'circuiti', 'collega', 'diretta', 'admin'].includes(v));
    if (pv === 'diretta') drClose();
    buildTabs(v); updTools();
  }
  $$('.tab', $('#v-' + v)).forEach(x => x.classList.toggle('on', x.dataset.t === t));
  const bar = $('#tabsx');
  $$('a', bar).forEach(a => {
    const on = a.dataset.tab === t;
    a.setAttribute('aria-selected', String(on)); a.tabIndex = on ? 0 : -1;
    if (on){ const r = a.getBoundingClientRect(), rb = bar.getBoundingClientRect(); if (r.left < rb.left) bar.scrollLeft += r.left - rb.left - 16; else if (r.right > rb.right) bar.scrollLeft += r.right - rb.right + 16; }
  });
  const sh = $('#more'); if (sh) sh.hidden = true;
  window.scrollTo(0, 0);
  try { onView(v, t); } catch (e) { console.error(e); }
}
function onView(v, t){
  rlPaint();
  if (DATA_VIEWS.includes(v) && !R) return;
  if (v === 'live'){
    if (t === 'pilota'){ updPilota(); updPStand(); }
    if (t === 'classifica') updStand();
    if (t === 'mappa'){ drawMap(); updMapSide(); }
    if (t === 'telemetria'){ drawTrace(); updTele(); drawG(); }
    if (t === 'radio'){ renderRadio(); UI.radioDirty = false; }
    if (t === 'giri'){ renderLaps(); UI.lapsDirty = false; }
  }
  if (v === 'auto') drawAuto();
  if (v === 'traiettorie'){ sqLoad(); updCList(); open3D(); setCmp(t === 'confronto'); }
  if (v === 'volante'){ updVHud(); vDraw(); drawVStand(); updVInputs(); openWheel(); }
  if (v === 'analisi'){ sqLoad(); drawAnalisi(); if (t === 'errori') drawErr(); }
  if (v === 'strategia') drawStrat(false);
  if (v === 'squadra') drawSquad();
  if (v === 'circuiti'){ drawCat(); $('#cFlt').hidden = t === 'classi'; }
  if (v === 'diretta') drOpen();
  if (v === 'collega') tmDraw();
  if (v === 'admin') adOpen(t);
}
// schermo intero e schermo sempre acceso, utili sul tablet accanto al volante
const FS = !!(D.fullscreenEnabled && D.documentElement.requestFullscreen);
const allows = f => { try { const fp = D.permissionsPolicy || D.featurePolicy; return !fp || !fp.allowsFeature || fp.allowsFeature(f); } catch (e) { return true; } };
const WL = {s: null, on: false, no: !('wakeLock' in navigator) || !allows('screen-wake-lock')};
function updTools(){
  const big = ['live', 'auto', 'traiettorie', 'volante'].includes(view);
  $('#fsBtn').hidden = !(FS && big);
  $('#wlBtn').hidden = !(!WL.no && big);
}
function updWl(){ $('#wlBtn').setAttribute('aria-pressed', String(!!WL.s)); }
function wake(on){
  WL.on = on;
  if (!on){ if (WL.s){ try { WL.s.release(); } catch (e) {} WL.s = null; } updWl(); return; }
  const fail = () => { WL.on = false; WL.no = true; WL.s = null; updWl(); updTools(); };
  try { navigator.wakeLock.request('screen').then(s => { WL.s = s; s.addEventListener('release', () => { WL.s = null; updWl(); }); updWl(); }).catch(fail); } catch (e) { fail(); }
}
// ---------- eventi ----------
function bind(){
  $$('.tab').forEach(x => x.setAttribute('role', 'tabpanel'));
  $('#tabsx').addEventListener('keydown', e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const a = $$('#tabsx a'), i = a.indexOf(D.activeElement); if (i < 0) return;
    const j = (i + (e.key === 'ArrowRight' ? 1 : -1) + a.length) % a.length; a[j].focus(); a[j].click(); e.preventDefault();
  });
  const fb = $('#fsBtn');
  fb.addEventListener('click', () => { try { if (D.fullscreenElement) D.exitFullscreen(); else { const p = D.documentElement.requestFullscreen(); if (p && p.catch) p.catch(() => { fb.hidden = true; }); } } catch (e) { fb.hidden = true; } });
  D.addEventListener('fullscreenchange', () => { fb.textContent = D.fullscreenElement ? 'Esci da schermo intero' : 'Schermo intero'; });
  $('#wlBtn').addEventListener('click', () => wake(!WL.s));
  D.addEventListener('visibilitychange', () => { if (D.visibilityState === 'visible' && WL.on && !WL.s) wake(true); });
  $('#sChips').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; prefs.cls = b.dataset.c; save(); $$('#sChips .chip').forEach(x => x.setAttribute('aria-pressed', String(x === b))); updStand(); });
  const vb = $('#vBtn');
  vb.setAttribute('aria-pressed', String(prefs.voice));
  vb.addEventListener('click', () => { prefs.voice = !prefs.voice; save(); vb.setAttribute('aria-pressed', String(prefs.voice)); if (prefs.voice){ if (!window.speechSynthesis) { prefs.voice = false; vb.setAttribute('aria-pressed', 'false'); vb.title = 'Questo dispositivo non ha la voce: i messaggi restano scritti qui.'; } else speak('Voce attiva: ti leggo i messaggi dell\'ingegnere.'); } else if (window.speechSynthesis) speechSynthesis.cancel(); });
  $$('.cams').forEach(el => el.addEventListener('click', e => { const b = e.target.closest('[data-cam]'); if (b) setCam(b.dataset.cam); }));
  $$('.cams button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cam === prefs.cam)));
  $('#cList').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (!b || !G3 || !R) return; G3.focus = +b.dataset.k; G3.snap = true; G3.tvi = -1; buildLine3D(); updCList(); if (G3.mode === 'libera') setCam('libera'); });
  const ly = $('#lyLine'), ln = $('#lyNames'), lg = $('#lyGhost');
  ly.checked = prefs.line; ln.checked = prefs.names; lg.checked = prefs.ghost;
  lg.addEventListener('change', () => { prefs.ghost = lg.checked; save(); });
  ly.addEventListener('change', () => { prefs.line = ly.checked; save(); if (G3) buildLine3D(); });
  ln.addEventListener('change', () => { prefs.names = ln.checked; save(); updMarks(); });
  $$('#lyCol button').forEach(b => { b.setAttribute('aria-pressed', String(b.dataset.c === prefs.col)); b.addEventListener('click', () => { prefs.col = b.dataset.c; save(); $$('#lyCol button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); if (G3) buildLine3D(); }); });
  const pick = (a, b) => { AN.a = a; AN.b = b; if (!R) return; if (view === 'analisi') drawAnalisi(); if (G3 && G3.cmp.on) setCmp(true); else anaPrep(); };
  $('#aA').addEventListener('change', e => pick(e.target.value, AN.b)); $('#aB').addEventListener('change', e => pick(AN.a, e.target.value));
  $('#c3A').addEventListener('change', e => pick(e.target.value, AN.b)); $('#c3B').addEventListener('change', e => pick(AN.a, e.target.value));
  $('#c3P').addEventListener('click', () => { if (!G3) return; const c = G3.cmp; c.play = !c.play; $('#c3P').setAttribute('aria-label', c.play ? 'Pausa' : 'Riproduci'); $('#c3P').innerHTML = c.play ? '<svg viewBox="0 0 18 18"><rect x="3" y="2" width="4" height="14" rx="1"/><rect x="11" y="2" width="4" height="14" rx="1"/></svg>' : '<svg viewBox="0 0 18 18"><path d="M4 2.5v13l11-6.5z"/></svg>'; });
  $('#c3S').addEventListener('input', e => { if (!G3 || !G3.cmp.A) return; const c = G3.cmp; c.t = +e.target.value / 1000 * Math.max(c.A.T, c.B.T); c.ha.hi = 0; c.hb.hi = 0; cmpStep(0); updCmpUi(); });
  $('#c3V').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (!b || !G3) return; G3.cmp.sp = +b.dataset.v; $$('#c3V button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); });
  const ach = $('#aCh'), mv = e => { if (!AN.d) return; const sv = e.target.closest && e.target.closest('svg'), el = sv && sv._m ? sv : $('#chV svg'), m = el._m; if (!m) return; const rc = el.getBoundingClientRect(), s = clamp((e.clientX - rc.left - m.ml) / m.iw, 0, 1) * R.T.L; setCur(Math.round(s / R.T.ds / AN.d.st)); };
  ach.addEventListener('pointermove', mv); ach.addEventListener('pointerdown', mv);
  $('#sForm').addEventListener('input', () => { SG.sel = -1; drawStrat(false); });
  $('#sForm').addEventListener('submit', e => e.preventDefault());
  $('#sDur').addEventListener('click', e => { const b = e.target.closest('[data-h]'); if (!b) return; $('#stH').value = b.dataset.h; SG.sel = -1; drawStrat(false); });
  $('#sReset').addEventListener('click', () => drawStrat(true));
  $('#sCmp').addEventListener('click', e => { const tr = e.target.closest('tr[data-k]'); if (!tr) return; SG.sel = +tr.dataset.k; drawStrat(false); });
  $('#qDrv').addEventListener('click', e => { const a = e.target.closest('[data-sq]'); if (a) rlSelect(+a.dataset.sq, true); });
  $('#qCls').addEventListener('click', e => { const b = e.target.closest('[data-q]'); if (!b) return; prefs.qc = b.dataset.q; save(); drawSquad(); });
  const cq = $('#cQ'); cq.value = prefs.q;
  cq.addEventListener('input', () => { prefs.q = cq.value; save(); drawCat(); });
  $('#cF').addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (!b) return; prefs.cf = b.dataset.f; save(); drawCat(); });
  tmBind();
  $('#drSel').addEventListener('click', e => { const b = e.target.closest('[data-dr]'); if (!b) return; rlSelect(+b.dataset.dr, true); drChips(); drDraw(); });
  $('#vScl').addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (!b) return; VW.scl = b.dataset.s; drawVStand(); });
  $('#eScope').addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (!b) return; ER.scope = b.dataset.s; ER.sel = -1; drawErr(); });
  $('#eList').addEventListener('click', e => { const b = e.target.closest('[data-ci]'); if (!b) return; ER.sel = +b.dataset.ci; drawErr(); });
  $('#eMap').addEventListener('click', e => { const g = e.target.closest('[data-ci]'); if (!g) return; ER.sel = +g.dataset.ci; drawErr(); });
  let et = 0; const ero = new ResizeObserver(() => { clearTimeout(et); et = setTimeout(() => { if (R && view === 'analisi' && tab === 'errori') drawErr(); }, 120); }); ero.observe($('#eMapB')); ero.observe($('#eTr'));
  const sh = $('#more'), mb = $('#moreBtn');
  const openSh = o => { sh.hidden = !o; mb.setAttribute('aria-expanded', String(o)); if (o){ const a = $('a', sh); if (a) a.focus(); } };
  mb.addEventListener('click', () => openSh(sh.hidden));
  sh.addEventListener('click', e => { if (e.target.closest('[data-close]') || e.target.closest('a')) openSh(false); });
  D.addEventListener('keydown', e => { if (e.key === 'Escape' && !sh.hidden) openSh(false); });
  window.addEventListener('hashchange', route);
  new ResizeObserver(fitBars).observe($('.sub'));
  new ResizeObserver(() => { if (R && view === 'live' && tab === 'telemetria') drawTrace(); }).observe($('#trBox'));
  new ResizeObserver(() => { if (R && view === 'live' && tab === 'mappa') drawMap(); }).observe($('#mBox'));
  let rt = 0; const ro = new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(() => { if (R && view === 'analisi' && AN.d){ if (tab === 'grafici') drawCharts(); if (tab === 'curve') drawAMap(); setCur(AN.cur); } }, 120); });
  ro.observe($('#aCh')); ro.observe($('#aMapB'));
}

// ---------- ciclo principale ----------
let last = 0, tUi = 0, tSt = 0, t3 = 0, t3f = 0, tTr = 0, tAp = 0, tHd = 0, tV = 0;
function loop(now){
  try {
    if (!last) last = now;
    let dt = (now - last) / 1000; last = now; if (dt > .25) dt = .25;
    tUi += dt; tSt += dt; t3 += dt; tTr += dt; tHd += dt;
    if (tHd > .5){ updHead(); tHd = 0; }
    rlTick(dt);
    if (view === 'diretta'){ tV += dt; if (tV > .1){ drTick(); tV = 0; } }
    if (R){
      if (view === 'live'){
        if (tab === 'pilota'){ if (tUi > .1){ updPilota(); tUi = 0; } if (tSt > 1){ updPStand(); tSt = 0; } }
        else if (tab === 'classifica' && tSt > .5){ updStand(); tSt = 0; }
        else if (tab === 'mappa'){ moveMap(); if (tSt > .5){ updMapSide(); tSt = 0; } }
        else if (tab === 'telemetria'){ if (tTr > .05){ drawTrace(); tTr = 0; } if (tUi > .1){ updTele(); drawG(); tUi = 0; } }
        else if (tab === 'radio' && UI.radioDirty){ renderRadio(); UI.radioDirty = false; }
        else if (tab === 'giri' && UI.lapsDirty){ renderLaps(); UI.lapsDirty = false; }
      }
      if (view === 'auto'){ tAp += dt; if (tAp > .3){ paintAuto(R.you); tAp = 0; } }
      if (view === 'traiettorie' && G3){
        t3f += dt; if (!G3.small || t3f >= 1 / 32){ frame3D(t3f); t3f = 0; }
        if (t3 > .25){ upd3DHud(); updCmpUi(); updMarks(); t3 = 0; }
        if (tSt > 1){ updCList(); tSt = 0; }
      }
      if (view === 'volante'){
        if (WH.ready){ t3f += dt; if (!WH.small || t3f >= 1 / 32){ frameWheel(t3f, now); t3f = 0; } }
        tV += dt; if (tV > .1){ vDraw(); updVInputs(); tV = 0; }
        if (t3 > .5){ updVHud(); drawVStand(); t3 = 0; }
      }
    }
    if (view === 'strategia' && tab === 'adesso' && tSt > 1){ updStratNow(); tSt = 0; }
  } catch (e) { console.error(e); }
  requestAnimationFrame(loop);
}

// ---------- account: ognuno entra con il suo utente e la sua password ----------
// L'accesso si chiede solo quando il sito è servito dal server di LMU Lab (risponde api/status).
// Pilota: vede i suoi dati. Ingegnere: i piloti che l'amministratore gli assegna. Amministratore: tutto.
// TM.code è il nome utente di chi è entrato ('' = nessuno): le altre pagine lo usano per sapere se c'è qualcuno.
const TM = {ready: false, on: false, code: '', me: null, mine: 0, drv: [], msg: '', ok: '', busy: false, setup: false, out: 0};
// messaggi del server (in italiano): le chiavi restano, i testi seguono la lingua della pagina
const TM_ERR = {
  'Entra con il tuo utente e la password.': 'Entra con il tuo utente e la password.',
  'Utente o password sbagliati.': 'Utente o password sbagliati.',
  'Troppi tentativi: riprova tra qualche minuto.': 'Troppi tentativi: riprova tra qualche minuto.',
  "Link non valido o scaduto: chiedi un link nuovo all'amministratore.": "Link non valido o scaduto: chiedi un link nuovo all'amministratore.",
  "Solo l'amministratore.": "Solo l'amministratore.",
  'Pilota non trovato.': 'Pilota non trovato.',
  'Password: almeno 8 caratteri, senza il nome utente dentro e non troppo semplice.': 'Password: almeno 8 caratteri, senza il nome utente dentro e non troppo semplice.',
  "Il tuo account è bloccato: chiedi all'amministratore.": "Il tuo account è bloccato: chiedi all'amministratore.",
  "L'account non è ancora attivo: apri il link che ti ha mandato l'amministratore.": "L'account non è ancora attivo: apri il link che ti ha mandato l'amministratore.",
  'Scrivi il tuo nome.': 'Scrivi il tuo nome.',
  'Nome utente: da 3 a 24 caratteri, solo lettere minuscole, numeri, punto, trattino.': 'Nome utente: da 3 a 24 caratteri, solo lettere minuscole, numeri, punto, trattino.',
  'Troppe richieste in attesa: riprova domani.': 'Troppe richieste in attesa: riprova domani.',
  'La password attuale non è giusta.': 'La password attuale non è giusta.',
  'Giro non trovato.': 'Giro non trovato.',
  'Traccia non disponibile per questo giro.': 'Traccia non disponibile per questo giro.',
  'Pista non ancora disegnata.': 'Pista non ancora disegnata.',
  "La radio la usa l'ingegnere.": "La radio la usa l'ingegnere.",
  'Scrivi il messaggio.': 'Scrivi il messaggio.',
  'Un attimo: un messaggio alla volta.': 'Un attimo: un messaggio alla volta.',
  'Troppi messaggi: aspetta un minuto.': 'Troppi messaggi: aspetta un minuto.',
  'Il programma del pilota non è acceso.': 'Il programma del pilota non è acceso.',
  'Scrivi il nome della persona.': 'Scrivi il nome della persona.',
  'Scegli pilota o ingegnere.': 'Scegli pilota o ingegnere.',
  'Questo nome utente esiste già.': 'Questo nome utente esiste già.',
  'Troppi account.': 'Troppi account.',
  'Account non trovato.': 'Account non trovato.',
  'Questa operazione non si fa sul tuo account.': 'Questa operazione non si fa sul tuo account.',
  "L'amministratore non si cambia da qui.": "L'amministratore non si cambia da qui.",
  'Ruolo non valido.': 'Ruolo non valido.',
  'Scrivi il nome.': 'Scrivi il nome.',
  'Si assegnano piloti solo agli ingegneri.': 'Si assegnano piloti solo agli ingegneri.',
  'Operazione sconosciuta.': 'Operazione sconosciuta.',
  'Richiesta non valida.': 'Richiesta non valida.',
  'Percorso sconosciuto.': 'Percorso sconosciuto.'
};
async function tmReq(path, opt){
  const r = await fetch(path, Object.assign({cache: 'no-store', credentials: 'same-origin'}, opt || {}));
  let j = null; try { j = await r.json(); } catch (e) {}
  // accesso finito (scaduto, uscito da un altro dispositivo, password cambiata): si torna alla schermata d'accesso
  if (r.status === 401 && TM.me && !/api\/(login|password|invite)/.test(path)) tmGone('Accesso scaduto: entra di nuovo.');
  if (!r.ok){ const e = new Error(j && j.error ? (TM_ERR[j.error] || j.error) : 'Il server non risponde (' + r.status + ').'); e.status = r.status; throw e; }
  return j;
}
const tmApi = (path, body) => tmReq(path, {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(body || {})});
const tmGet = path => tmReq(path);
async function tmInit(){
  RL.pid = prefs.pid || 0; RL.manual = !!RL.pid;
  await tmStart();
  TM.ready = true;
  rlEnsure();
  if (view) onView(view, tab);
}
async function tmStart(){
  try { const r = await fetch('api/status', {cache: 'no-store'}); if (!r.ok) return; const j = await r.json(); if (!j || j.app !== 'lmulab') return; TM.on = true; } catch (e) { return; }
  await tmMe();
  if (INVT) await authInvite();
  else if (AU.mode === 'setup' && !TM.setup && !AU.force) AU.mode = 'login';
  authPaint(); tmDraw();
  setInterval(() => {
    if (!TM.code || TM.busy || D.hidden) return;
    tmLoad().then(() => { rlEnsure(); if (view === 'collega') tmDraw(); else if (view === 'diretta') drOpen(); else if (view === 'squadra') drawSquad(); });
  }, 10000);
}
async function tmMe(){
  try { tmSet(await tmGet('api/me')); } catch (e) { AU.msg = e.message; }
}
function tmSet(j){
  if (j && j.user){ TM.me = j.user; TM.code = j.user.login; TM.drv = j.pilots || []; TM.mine = j.mine || 0; TM.setup = false; }
  else { TM.me = null; TM.code = ''; TM.drv = []; TM.mine = 0; TM.setup = !!(j && j.setup); }
  D.body.dataset.role = TM.me ? TM.me.role : '';
}
async function tmLoad(){
  try { TM.drv = await tmGet('api/pilots'); } catch (e) {}
}
// accesso finito: via i dati di prima, di nuovo la schermata d'accesso
function tmGone(msg){
  TM.me = null; TM.code = ''; TM.drv = []; TM.mine = 0; D.body.dataset.role = '';
  prefs.pid = 0; save(); rlStop();
  AU.mode = 'login'; AU.msg = msg || ''; authPaint(); tmDraw();
}
const tmAgo = t => { if (!t) return "mai"; const m = Math.round((Date.now() - t) / 60000); return m < 1 ? "adesso" : m < 60 ? m + ' min fa' : m < 1440 ? Math.round(m / 60) + ' ore fa' : Math.round(m / 1440) + ' giorni fa'; };
const tmDl = () => location.origin + '/download/LMU_Ingegnere.exe';
// stato del PC di un pilota, in parole
const tmState = d => { const L = d.live; return L && L.connected ? 'In pista' + ': ' + esc(L.track || '') + ' · ' + esc(L.car || '') + ' · ' + "giro" + ' ' + ((L.lap || 0) + 1) + (L.best > 0 ? ' · ' + "migliore" + ' ' + lt(L.best) : '') : d.online ? 'Programma acceso, in attesa del gioco' : !d.lastSeen ? 'PC mai collegato' : 'PC non collegato' + ' · ' + 'ultima volta' + ' ' + tmAgo(d.lastSeen); };
// nessun pilota da vedere: cosa fare, secondo il ruolo [titolo, spiegazione in HTML]
function tmNone(){
  const r = TM.me ? TM.me.role : '';
  if (r === 'admin') return ['Nessun pilota ancora.', 'Crea gli account dei piloti in <a href="#admin">Amministrazione</a>: ognuno collega il suo PC con utente e password.'];
  if (r === 'ingegnere') return ['Nessun pilota assegnato a te.', 'L\'amministratore ti assegna i piloti da seguire.'];
  return ['Il tuo PC non è ancora collegato.', 'Apri LMU Ingegnere sul PC, premi «Collega» e scrivi il tuo nome utente e la password: <a href="#collega">come si fa</a>.'];
}
const ROLE_N = {admin: 'Amministratore', ingegnere: 'Ingegnere', pilota: 'Pilota'};
const tmList = () => TM.drv.length
  ? '<ul class="tml">' + TM.drv.map(d => {
      const on = d.online;
      return '<li><div class="tmn"><i class="' + (on ? 'on' : '') + '"></i><b>' + esc(d.name) + '</b>' + (d.account ? '' : ' <span class="pill y">' + 'senza account' + '</span>') + (on ? '<a class="btn" href="#diretta" data-drv="' + d.id + '">Diretta</a>' : '') + '</div>' +
        '<small>' + tmState(d) + '</small></li>';
    }).join('') + '</ul>'
  : '<p class="note" style="margin:0">' + tmNone()[1] + '</p>';
// pagina Account: chi sei, il tuo PC, i piloti che vedi, la password
const AC = {uid: 0};
function tmDraw(){
  const box = $('#tmBox'), st = $('#srvSt'); if (!box || !TM.on) return;
  box.hidden = false;
  st.textContent = 'Attivo'; st.className = 'grn';
  const u = TM.me;
  if (!u){ AC.uid = 0; box.innerHTML = '<p class="note" style="margin:0">' + 'Entra con il tuo utente per vedere il tuo account.' + '</p>'; return; }
  // la parte fissa (con il modulo della password) si scrive una volta sola, così non si cancella mentre si scrive
  if (AC.uid !== u.id || !$('#acDyn', box)){
    AC.uid = u.id;
    box.innerHTML =
      '<div class="row sb"><div class="acw"><span class="lb">' + esc(u.name) + '</span><small>' + 'Utente' + ' <b class="tmc1">' + esc(u.login) + '</b> · ' + ROLE_N[u.role] + '</small></div>' +
      '<button type="button" class="btn" id="tmOut">Esci</button></div>' +
      '<div id="acMsg"></div>' +
      (u.role === 'admin' ? '<a class="btn pri tmbig" href="#admin">Amministrazione</a>' : '') +
      '<div id="acDyn"></div>' +
      '<span class="lb2">Il tuo PC</span>' +
      '<ol class="tmsteps">' +
      '<li>' + 'Scarica LMU Ingegnere sul PC dove giochi.' + ' <a class="btn pri" href="download/LMU_Ingegnere.exe" download>Scarica per Windows</a></li>' +
      '<li>' + 'In LMU: Impostazioni, Gameplay, «Enable Plugins» su ON.' + '</li>' +
      '<li>' + 'Apri il programma, premi «Collega» e scrivi il tuo nome utente e la password.' + ' ' + 'Il programma tiene solo un suo accesso, non la password.' + '</li>' +
      '</ol>' +
      '<details class="acpw"><summary>Cambia la password</summary>' +
      '<form class="tmf" id="tmPw"><input type="text" name="username" value="' + esc(u.login) + '" autocomplete="username" hidden>' +
      '<label class="fl">Password attuale<input type="password" name="old" required autocomplete="current-password" maxlength="128"></label>' +
      '<label class="fl">Nuova password<input type="password" name="pass" required minlength="8" maxlength="128" autocomplete="new-password"></label>' +
      '<label class="fl">Ripeti la nuova password<input type="password" name="pass2" required minlength="8" maxlength="128" autocomplete="new-password"></label>' +
      '<p class="note" style="margin:0">' + 'Almeno 8 caratteri, senza il nome utente dentro.' + '</p>' +
      '<button class="btn pri" type="submit">Cambia la password</button></form></details>' +
      '<p class="note" style="margin:0"><button type="button" class="lnk" id="tmOthers">Esci dagli altri dispositivi</button> · ' + 'Il telefono o il PC perso non entrano più.' + '</p>';
  }
  const mine = TM.drv.find(d => d.id === TM.mine);
  setH($('#acDyn', box),
    (mine ? '<div class="tmpc"><i class="' + (mine.online ? 'on' : '') + '"></i><div><b>' + 'Il tuo PC' + '</b><small>' + tmState(mine) + '</small></div></div>' : '') +
    (u.role !== 'pilota' ? '<span class="lb2">' + (u.role === 'admin' ? 'Tutti i piloti' : 'I tuoi piloti') + '</span>' + tmList() : ''));
  setH($('#acMsg', box), (TM.msg ? '<p class="tmm bad" role="alert">' + esc(TM.msg) + '</p>' : '') + (TM.ok ? '<p class="tmm good" role="status">' + esc(TM.ok) + '</p>' : ''));
  const ob = $('#tmOut', box); if (ob){ ob.textContent = TM.out ? 'Conferma: esci' : 'Esci'; ob.classList.toggle('red', !!TM.out); }
}
async function tmDo(fn){
  if (TM.busy) return; TM.busy = true; TM.msg = ''; TM.ok = '';
  try { await fn(); } catch (e) { TM.msg = e.message || String(e); }
  TM.busy = false; tmDraw();
}
function tmCopyFallback(txt){ const i = document.createElement('textarea'); i.value = txt; i.setAttribute('readonly', ''); i.style.position = 'fixed'; i.style.opacity = '0'; document.body.appendChild(i); i.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) {} i.remove(); return ok; }
function tmCopy(txt, done){ try { navigator.clipboard.writeText(txt).then(done, () => { if (tmCopyFallback(txt)) done(); }); } catch (x) { if (tmCopyFallback(txt)) done(); } }
// esce da questo dispositivo
async function tmLogout(){
  try { await tmApi('api/logout', {}); } catch (e) {}
  tmGone('Sei uscito.');
}
function tmBind(){
  authBind(); adBind();
  const box = $('#tmBox'); if (!box) return;
  box.addEventListener('submit', e => {
    e.preventDefault(); const f = e.target, v = n => (f.elements[n] ? f.elements[n].value : '');
    if (f.id === 'tmPw') tmDo(async () => {
      if (v('pass') !== v('pass2')) throw new Error('Le due password nuove non sono uguali.');
      await tmApi('api/password', {old: v('old'), pass: v('pass')});
      f.reset(); f.closest('details').open = false;
      TM.ok = 'Password cambiata. Gli altri dispositivi devono entrare di nuovo.';
    });
  });
  box.addEventListener('click', e => {
    const a = e.target.closest('a[data-drv]'); if (a){ rlSelect(+a.dataset.drv, true); return; }
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'tmOut'){
      if (!TM.out){ TM.out = 1; tmDraw(); setTimeout(() => { if (TM.out){ TM.out = 0; tmDraw(); } }, 5000); return; }
      TM.out = 0; tmLogout(); return;
    }
    if (b.id === 'tmOthers') return tmDo(async () => { const j = await tmApi('api/logout-others', {}); TM.ok = j.n ? 'Fatto: gli altri dispositivi devono entrare di nuovo.' : 'Nessun altro dispositivo era entrato.'; });
  });
}

// ---------- schermata d'accesso, link d'invito, primo amministratore ----------
const AU = {mode: 'login', msg: '', busy: false, inv: null, t: '', claim: '', force: false};
// link d'invito: https://…/#invito=… porta alla scelta della password; poi il link sparisce dall'indirizzo
const INVT = (() => {
  const h = location.hash || '';
  if (h === '#admin-nuovo'){ AU.mode = 'setup'; AU.force = true; try { history.replaceState(null, '', location.pathname + location.search + '#live'); } catch (e) {} return ''; }
  const m = /^#invito=([a-f0-9]{48})$/.exec(h); if (!m) return '';
  try { history.replaceState(null, '', location.pathname + location.search + '#collega'); } catch (e) {}
  return m[1];
})();
async function authInvite(){
  AU.t = INVT;
  try { AU.inv = await tmGet('api/invite?t=' + INVT); AU.mode = 'invite'; AU.msg = ''; }
  catch (e) { AU.inv = null; AU.mode = 'login'; AU.msg = e.message; }
}
const auLogo = () => { const s = $('.brand svg'); return '<div class="aulogo">' + (s ? s.outerHTML : '') + '<b>LMU Lab</b></div>'; };
function authPaint(){
  const el = $('#auth'); if (!el) return;
  const show = TM.on && (!TM.me || AU.mode === 'invite');
  el.hidden = !show; D.body.classList.toggle('locked', show);
  if (!show){ el.innerHTML = ''; return; }
  const msg = '<p class="aum bad" role="alert"' + (AU.msg ? '' : ' hidden') + '>' + esc(AU.msg) + '</p>';
  const pw2 = '<label class="fl">Password<input type="password" name="pass" required minlength="8" maxlength="128" autocomplete="new-password"></label>' +
    '<label class="fl">Ripeti la password<input type="password" name="pass2" required minlength="8" maxlength="128" autocomplete="new-password"></label>' +
    '<p class="note" style="margin:0">' + 'Almeno 8 caratteri, senza il nome utente dentro.' + '</p>';
  let h = auLogo();
  if (AU.mode === 'invite' && AU.inv){
    const i = AU.inv;
    h += '<h1>' + (i.reset ? 'Scegli la nuova password' : 'Benvenuto' + ', ' + esc(i.name)) + '</h1>' +
      '<p class="aus">' + 'Il tuo nome utente è' + ' <b class="tmc1">' + esc(i.login) + '</b> (' + ROLE_N[i.role] + '). ' + 'Scegli la tua password: ti serve per entrare dal telefono, dal PC e nel programma. Non la vede nessun altro.' + '</p>' +
      (TM.me && TM.me.login !== i.login ? '<p class="note" style="margin:0">' + 'Su questo dispositivo adesso sei' + ' ' + esc(TM.me.name) + ': ' + 'se continui, entri come' + ' ' + esc(i.name) + '.</p>' : '') + msg +
      '<form id="auInv" class="auf"><input type="text" name="username" value="' + esc(i.login) + '" autocomplete="username" hidden>' + pw2 +
      '<button class="btn pri" type="submit">Salva ed entra</button></form>' +
      (TM.me ? '<p class="note" style="margin:0"><button type="button" class="lnk" data-au="login">Annulla</button></p>' : '');
  } else if (AU.mode === 'setup'){
    h += '<h1>Primo accesso dell\'amministratore</h1>' +
      '<p class="aus">' + 'Scegli nome, utente e password. La richiesta si conferma una volta sola, da chi gestisce il sito: poi sei tu a creare gli account di tutti.' + '</p>' + msg +
      '<form id="auSetup" class="auf"><label class="fl">Il tuo nome<input name="name" required maxlength="32" autocomplete="name"></label>' +
      '<label class="fl">Nome utente<input name="user" required maxlength="24" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="giuseppe"></label>' + pw2 +
      '<button class="btn pri" type="submit">Invia la richiesta</button></form>' +
      '<p class="note" style="margin:0"><button type="button" class="lnk" data-au="login">Torna all\'accesso</button></p>';
  } else if (AU.mode === 'claim'){
    h += '<h1>Richiesta inviata</h1><p class="aus">' + 'Codice di conferma' + ':</p><div class="tmcode">' + esc(AU.claim) + '</div>' +
      '<p class="aus">' + 'Manda questo codice a chi gestisce il sito. Quando è confermato, entri con il nome utente e la password che hai scelto.' + '</p>' +
      '<button type="button" class="btn" data-au="login">Vai all\'accesso</button>';
  } else {
    h += '<h1>Entra</h1>' + msg +
      '<form id="auLogin" class="auf"><label class="fl">Nome utente<input name="user" required maxlength="24" autocomplete="username" autocapitalize="none" spellcheck="false"></label>' +
      '<label class="fl">Password<input type="password" name="pass" required maxlength="128" autocomplete="current-password"></label>' +
      '<button class="btn pri" type="submit">Entra</button></form>' +
      '<p class="note" style="margin:0">' + 'Non hai un account? Chiedilo all\'amministratore: ti manda un link per scegliere la password.' + '</p>' +
      (TM.setup ? '<p class="note" style="margin:0"><button type="button" class="lnk" data-au="setup">Primo accesso dell\'amministratore</button></p>' : '');
  }
  const lb = $('#lngBtn');
  if (lb) h += '<p class="note" style="margin:0"><button type="button" class="lnk" data-lang lang="' + esc(lb.getAttribute('lang') || '') + '">' + esc(lb.getAttribute('aria-label') || '') + '</button></p>';
  el.innerHTML = '<div class="aubox" role="dialog" aria-modal="true" aria-label="LMU Lab">' + h + '</div>';
}
// messaggio senza riscrivere il modulo (così quello che si è scritto resta)
function auMsg(t){ const m = $('#auth .aum'); if (!m){ AU.msg = t; authPaint(); return; } m.textContent = t; m.hidden = !t; }
function authIn(j, fresh){
  tmSet(j); AU.msg = ''; AU.mode = 'login'; AU.inv = null; AU.t = '';
  authPaint(); AC.uid = 0; TM.msg = ''; TM.ok = ''; tmDraw();
  RL.pid = 0; RL.manual = false; rlReset(); rlEnsure();
  if (fresh) location.hash = '#collega';
  else if (view) onView(view, tab);
}
function authBind(){
  const el = $('#auth'); if (!el) return;
  el.addEventListener('submit', async e => {
    e.preventDefault(); if (AU.busy) return;
    const f = e.target, v = n => (f.elements[n] ? f.elements[n].value : ''), btn = f.querySelector('button[type=submit]');
    AU.busy = true; if (btn) btn.disabled = true; auMsg('');
    try {
      if (f.id === 'auLogin') authIn(await tmApi('api/login', {user: v('user').trim(), pass: v('pass')}));
      else if (f.id === 'auInv'){
        if (v('pass') !== v('pass2')) throw new Error('Le due password non sono uguali.');
        authIn(await tmApi('api/invite', {t: AU.t, pass: v('pass')}), true);
      } else if (f.id === 'auSetup'){
        if (v('pass') !== v('pass2')) throw new Error('Le due password non sono uguali.');
        const j = await tmApi('api/setup', {name: v('name').trim(), user: v('user').trim().toLowerCase(), pass: v('pass')});
        AU.claim = j.claim; AU.mode = 'claim'; AU.msg = ''; authPaint();
      }
    } catch (x) { auMsg(x.message); }
    AU.busy = false; if (btn && btn.isConnected) btn.disabled = false;
  });
  el.addEventListener('click', e => {
    if (e.target.closest('[data-lang]')){ const lb = $('#lngBtn'); if (lb) lb.click(); return; }
    const b = e.target.closest('[data-au]'); if (!b) return;
    AU.mode = b.dataset.au; AU.msg = ''; AU.inv = AU.mode === 'invite' ? AU.inv : null; authPaint();
    const i = $('#auth input:not([hidden])'); if (i) i.focus();
  });
}
// ---------- amministrazione: account, giri, sessioni e accessi (solo l'amministratore) ----------
const AD = {tab: '', u: null, legacy: [], at: 0, busy: false, msg: '', ok: '', inv: null, conf: '', role: 'pilota', keep: null, xls: false, d: {},
  f: {giri: {days: 30}, sessioni: {days: 30}, accessi: {days: 30}}};
const fmtD = (ts, full) => ts ? new Date(ts).toLocaleString(LANG === 'en' ? 'en-GB' : 'it-IT', full
  ? {day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit'}
  : {day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit'}) : '–';
// tipo di sessione del gioco: 0 test, 1-4 prove, 5-8 qualifica, 9 warm-up, 10-13 gara
const stypeN = n => n == null ? '–' : n === 0 ? 'Test' : n <= 4 ? 'Prove' : n <= 8 ? 'Qualifica' : n === 9 ? 'Warm-up' : n <= 13 ? 'Gara' : '–';
const ST_N = {attivo: 'Attivo', invito: 'Invito in attesa', bloccato: 'Bloccato'};
const EV_N = {accesso: 'Accesso', uscita: 'Uscita', password: 'Password', pc: 'Programma del PC', amministrazione: 'Amministrazione',
  amministratore: 'Amministratore confermato', 'richiesta amministratore': 'Richiesta amministratore'};
const durN = ms => !(ms > 0) ? '–' : ms < 3600000 ? Math.round(ms / 60000) + ' min' : Math.floor(ms / 3600000) + ' h ' + String(Math.round(ms % 3600000 / 60000)).padStart(2, '0');
// nome utente proposto dal nome: minuscole, senza accenti, spazi come punti
const slugLogin = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, '.').replace(/[^a-z0-9._-]/g, '').replace(/^[._-]+/, '').slice(0, 24);
function adOpen(t){
  const box = $('#adBox'); if (!box || !TM.ready) return;
  if (!TM.me || TM.me.role !== 'admin'){ box.innerHTML = '<p class="note">' + 'Questa pagina è solo per l\'amministratore.' + '</p>'; return; }
  if (AD.tab !== t){ AD.msg = ''; AD.ok = ''; }
  AD.tab = t;
  if (t === 'utenti'){ if (!AD.u || Date.now() - AD.at > 15000) adLoadUsers(); else adDrawUsers(); }
  else adLoadData(t);
}
const adRedraw = () => { if (view !== 'admin') return; if (AD.tab === 'utenti') adDrawUsers(); else adDrawData(AD.tab); };
const adMsgs = () => (AD.msg ? '<p class="tmm bad" role="alert">' + esc(AD.msg) + '</p>' : '') + (AD.ok ? '<p class="tmm good" role="status">' + esc(AD.ok) + '</p>' : '');
const adTop = () => '<div class="adtop"><div><h2>Amministrazione</h2><small>' + 'Solo tu vedi questa pagina.' + '</small></div>' +
  '<button type="button" class="btn" data-ad="xls"' + (AD.xls ? ' disabled' : '') + '>' + (AD.xls ? 'Preparo il file…' : 'Scarica Excel') + '</button></div>' + adMsgs();
function adSetU(j){ AD.u = j.users; AD.legacy = j.legacy; AD.at = Date.now(); }
async function adLoadUsers(){
  try { adSetU(await tmGet('api/admin/users')); } catch (e) { AD.msg = e.message; }
  adDrawUsers();
}
async function adDo(fn){
  if (AD.busy) return; AD.busy = true; AD.msg = ''; AD.ok = '';
  try { await fn(); } catch (e) { AD.msg = e.message || String(e); }
  AD.busy = false; adRedraw();
}
// la scheda del link appena creato: da mandare alla persona
function adInvCard(){
  const i = AD.inv, link = location.origin + '/#invito=' + i.t;
  const txt = 'Ciao' + ' ' + i.name + '! ' + 'Ecco il tuo accesso a LMU Lab.' + '\n' +
    'Nome utente' + ': ' + i.login + '\n' +
    'Apri il link e scegli la tua password (vale 7 giorni, una volta sola)' + ': ' + link +
    (i.role === 'pilota' ? '\n' + 'Programma per il PC' + ': ' + tmDl() : '');
  return '<div class="adinv" role="status"><b>' + (i.reset ? 'Link per la nuova password di' : 'Account pronto per') + ' ' + esc(i.name) + '</b>' +
    '<small>' + 'Manda il link: la password la sceglie chi lo riceve e nessun altro la vede. Vale 7 giorni e si usa una volta.' + '</small>' +
    '<code>' + esc(link) + '</code>' +
    '<div class="row"><button type="button" class="btn pri" data-share="' + esc(txt) + '">Invia il link</button><button type="button" class="btn" data-copy="' + esc(link) + '">Copia il link</button></div></div>';
}
function adUser(u){
  const me = u.id === TM.me.id, p = u.pilot, c = k => AD.conf === k + u.id;
  const st = u.status === 'bloccato' ? ['Bloccato', 'r'] : u.status === 'attivo' ? ['Attivo', 'g'] : u.invite && u.invite.valid ? ['Invito in attesa', 'y'] : ['Link scaduto', 'r'];
  let h = '<li class="adu" data-id="' + u.id + '"><div class="adh"><b>' + esc(u.name) + '</b><span class="pill">' + ROLE_N[u.role] + '</span><span class="pill ' + st[1] + '">' + st[0] + '</span>' + (me ? '<span class="pill">' + 'Tu' + '</span>' : '') + '</div>' +
    '<small>' + 'Utente' + ' <b class="tmc1">' + esc(u.login) + '</b> · ' + (u.last_login ? 'ultimo accesso' + ' ' + tmAgo(u.last_login) : 'mai entrato') +
    (u.status === 'invito' && u.invite && u.invite.valid ? ' · ' + 'link valido fino al' + ' ' + fmtD(u.invite.exp) : '') + '</small>';
  if (p) h += '<small>' + (p.online ? '<b class="grn">' + 'PC acceso' + '</b>' : 'PC' + ' ' + (p.lastSeen ? "visto" + ' ' + tmAgo(p.lastSeen) : 'mai collegato')) + ' · ' + p.laps + ' ' + "giri" +
    (u.pcs.length ? ' · ' + u.pcs.map(x => esc(x.dev)).join(', ') : '') + '</small>';
  if (u.role === 'ingegnere'){
    const pil = AD.u.filter(x => x.role === 'pilota');
    h += '<div class="ads"><span class="lb2">' + 'Piloti che vede' + '</span>' + (pil.length
      ? '<div class="adch" role="group" aria-label="' + esc('Piloti che vede') + '">' + pil.map(x => '<button type="button" data-asg="' + x.id + '" aria-pressed="' + u.assigned.includes(x.id) + '">' + esc(x.name) + '</button>').join('') + '</div>'
      : '<small>' + 'Crea prima gli account dei piloti.' + '</small>') + '</div>';
  }
  if (!me && u.role !== 'admin'){
    h += '<div class="tma">' +
      '<button type="button" class="btn ' + (c('link') ? 'red' : '') + '" data-act="link">' + (u.pw_at ? (c('link') ? 'Conferma: nuova password' : 'Nuova password') : 'Nuovo link d\'invito') + '</button>' +
      '<button type="button" class="btn" data-act="role">' + (u.role === 'pilota' ? 'Rendi ingegnere' : 'Rendi pilota') + '</button>' +
      (u.status === 'bloccato' ? '<button type="button" class="btn" data-act="unblock">Sblocca</button>'
        : '<button type="button" class="btn ' + (c('block') ? 'red' : '') + '" data-act="block">' + (c('block') ? 'Conferma: blocca' : 'Blocca') + '</button>') +
      '<button type="button" class="btn ' + (c('delete') ? 'red' : '') + '" data-act="delete">' + (c('delete') ? 'Conferma: elimina' : 'Elimina') + '</button>' +
      (!p && AD.legacy.length ? '<select class="adsel" data-act="legacy" aria-label="' + esc('Collega i dati del vecchio codice') + '"><option value="">' + 'Collega i dati del vecchio codice…' + '</option>' +
        AD.legacy.map(l => '<option value="' + l.id + '">' + esc(l.name) + ' · ' + l.laps + ' ' + "giri" + '</option>').join('') + '</select>' : '') +
      '</div>';
    if (c('delete')) h += '<small>' + 'L\'account sparisce; i suoi giri restano tra i dati senza account.' + '</small>';
    if (c('link') && u.pw_at) h += '<small>' + 'La password di adesso smette di valere e il telefono deve entrare di nuovo; il programma sul PC resta collegato.' + '</small>';
  }
  if (AD.inv && AD.inv.id === u.id && AD.inv.where === 'list') h += adInvCard();
  return h + '</li>';
}
function adDrawUsers(){
  const box = $('#adBox'); if (!box || AD.tab !== 'utenti') return;
  // quello che si sta scrivendo nel modulo resta anche quando la pagina si aggiorna
  const f0 = $('#adNew', box);
  if (f0) AD.keep = {name: f0.elements.name.value, user: f0.elements.user.value, own: f0.elements.user.dataset.own || '', link: f0.elements.link ? f0.elements.link.value : ''};
  if (!AD.u){ box.innerHTML = adTop() + '<p class="note">' + 'Carico…' + '</p>'; return; }
  const legOpts = AD.legacy.map(l => '<option value="' + l.id + '">' + esc(l.name) + ' · ' + l.laps + ' ' + "giri" + (l.lastSeen ? ' · ' + "visto" + ' ' + tmAgo(l.lastSeen) : '') + '</option>').join('');
  const form = '<form id="adNew" class="tmf">' +
    '<label class="fl">Nome e cognome<input name="name" required maxlength="32" autocomplete="off"></label>' +
    '<label class="fl">Nome utente<input name="user" required maxlength="24" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="mario.rossi"></label>' +
    '<div class="tmmode" role="group" aria-label="' + esc('Ruolo') + '"><button type="button" data-role="pilota" aria-pressed="' + (AD.role === 'pilota') + '">Pilota</button><button type="button" data-role="ingegnere" aria-pressed="' + (AD.role === 'ingegnere') + '">Ingegnere</button></div>' +
    '<p class="note" style="margin:0">' + (AD.role === 'pilota' ? 'Il pilota vede solo i suoi dati e collega il suo PC.' : 'L\'ingegnere vede i piloti che gli assegni qui sotto e può parlare con loro alla radio.') + '</p>' +
    (AD.role === 'pilota' && AD.legacy.length ? '<label class="fl">Dati già raccolti con il vecchio codice<select name="link"><option value="">' + 'Nessuno: parte da zero' + '</option>' + legOpts + '</select></label>' : '') +
    '<button class="btn pri" type="submit"' + (AD.busy ? ' disabled' : '') + '>Crea l\'account</button></form>';
  const users = '<ul class="adul">' + AD.u.map(adUser).join('') + '</ul>';
  const legacy = AD.legacy.length ? '<span class="lb2">' + 'Dati senza account' + ' (' + AD.legacy.length + ')</span>' +
    '<p class="note" style="margin:0">' + 'Giri arrivati con il vecchio codice. Per tenerli collegali a un account; se non servono, eliminali.' + '</p>' +
    '<ul class="adul">' + AD.legacy.map(l => '<li data-lg="' + l.id + '"><div class="adh"><b>' + esc(l.name) + '</b>' + (l.online ? '<span class="pill g">' + 'PC acceso' + '</span>' : '') + '</div>' +
      '<small>' + l.laps + ' ' + "giri" + ' · ' + (l.lastSeen ? "visto" + ' ' + tmAgo(l.lastSeen) : 'mai collegato') + '</small>' +
      '<div class="tma"><button type="button" class="btn ' + (AD.conf === 'lg' + l.id ? 'red' : '') + '" data-lgdel>' + (AD.conf === 'lg' + l.id ? 'Conferma: elimina con i giri' : 'Elimina') + '</button></div></li>').join('') + '</ul>' : '';
  box.innerHTML = adTop() + '<div class="adgrid">' +
    '<article class="tl adw"><span class="lb">Nuovo account</span>' + form + (AD.inv && AD.inv.where === 'new' ? adInvCard() : '') + '</article>' +
    '<article class="tl adw"><span class="lb">' + 'Account' + ' (' + AD.u.length + ')</span>' + users + legacy + '</article></div>';
  const f = $('#adNew', box);
  if (f && AD.keep){ f.elements.name.value = AD.keep.name; f.elements.user.value = AD.keep.user; if (AD.keep.own) f.elements.user.dataset.own = '1'; if (f.elements.link) f.elements.link.value = AD.keep.link; }
}
function adCreate(f){
  const v = n => (f.elements[n] ? f.elements[n].value.trim() : '');
  return adDo(async () => {
    const j = await tmApi('api/admin/users', {name: v('name'), user: v('user').toLowerCase(), role: AD.role, link: +v('link') || 0});
    adSetU(j.users);
    const u = AD.u.find(x => x.id === j.id) || {name: v('name'), login: v('user'), role: AD.role};
    AD.inv = {id: j.id, t: j.invite, name: u.name, login: u.login, role: u.role, reset: false, where: 'new'};
    AD.keep = null; f.reset(); delete f.elements.user.dataset.own;
    tmLoad();
  });
}
function adAct(id, act, extra){
  return adDo(async () => {
    const j = await tmApi('api/admin/user', Object.assign({id, act}, extra || {}));
    const old = AD.u && AD.u.find(x => x.id === id);
    adSetU(j.users);
    const u = AD.u.find(x => x.id === id) || old;
    if (j.invite && u) AD.inv = {id, t: j.invite, name: u.name, login: u.login, role: u.role, reset: !!(old && old.pw_at), where: 'list'};
    const done = {block: 'Account bloccato: è uscito da tutti i dispositivi.', unblock: 'Account sbloccato.', delete: 'Account eliminato.', role: 'Ruolo cambiato.',
      legacy: 'Dati del vecchio codice collegati.', assign: 'Piloti assegnati aggiornati.'};
    AD.ok = done[act] || '';
    tmLoad().then(() => { if (view === 'collega') tmDraw(); });
  });
}
// --- giri, sessioni, accessi ---
async function adLoadData(t){
  const f = AD.f[t], what = t === 'giri' ? 'laps' : t === 'sessioni' ? 'sessions' : 'log';
  const q = new URLSearchParams({what, days: String(f.days || 0)});
  for (const k of ['pilot', 'track', 'car', 'user', 'ev']) if (f[k]) q.set(k, f[k]);
  if (f.valid) q.set('valid', '1');
  if (f.bad) q.set('ok', '0');
  if (!AD.d[t]) adDrawData(t);
  try { AD.d[t] = await tmGet('api/admin/data?' + q); AD.msg = ''; } catch (e) { AD.msg = e.message; }
  adDrawData(t);
}
function adDrawData(t){
  const box = $('#adBox'); if (!box || AD.tab !== t) return;
  const d = AD.d[t], f = AD.f[t];
  if (!d){ box.innerHTML = adTop() + '<p class="note">' + 'Carico…' + '</p>'; return; }
  const sel = (k, label, opts, all) => '<label class="fl">' + label + '<select data-f="' + k + '"><option value="">' + (all || 'Tutti') + '</option>' +
    opts.map(o => '<option value="' + esc(o[0]) + '"' + (String(f[k] || '') === String(o[0]) ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select></label>';
  const chk = (k, label) => '<label class="adck"><input type="checkbox" data-f="' + k + '"' + (f[k] ? ' checked' : '') + '>' + label + '</label>';
  let flt = '<label class="fl">Periodo<select data-f="days">' + [[7, 'Ultimi 7 giorni'], [30, 'Ultimi 30 giorni'], [365, 'Ultimo anno'], [0, 'Tutto']]
    .map(o => '<option value="' + o[0] + '"' + (+(f.days || 0) === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select></label>';
  let head = [], rows = '', label = '';
  if (t === 'giri' || t === 'sessioni'){
    flt += sel('pilot', 'Pilota', d.pilots.map(p => [p.id, p.name])) + sel('track', 'Pista', d.tracks.map(x => [x, x]), 'Tutte') + sel('car', 'Auto', d.cars.map(x => [x, x]), 'Tutte') + (t === 'giri' ? chk('valid', 'Solo giri validi') : '');
  } else {
    flt += sel('user', 'Utente', d.users.map(x => [x, x])) + sel('ev', 'Evento', d.evs.map(x => [x, EV_N[x] || x])) + chk('bad', 'Solo non riusciti');
  }
  if (t === 'giri'){
    label = "giri";
    // il migliore di ogni pista e classe, tra quelli mostrati
    const best = {};
    for (const l of d.rows) if (l.time > 0 && !l.invalid && !l.pit){ const k = l.track + '|' + l.cls; if (!(best[k] <= l.time)) best[k] = l.time; }
    head = ['Data', 'Pilota', 'Pista', 'Auto', 'Classe', 'Sessione', 'Giro', 'Tempo', 'S1', 'S2', 'S3', 'Vmax', ''];
    rows = d.rows.map(l => {
      const s3 = l.time > 0 && l.s1 > 0 && l.s2 > 0 ? l.time - l.s1 - l.s2 : 0, b = l.time > 0 && best[l.track + '|' + l.cls] === l.time && !l.invalid && !l.pit;
      return '<tr class="' + (b ? 'best' : l.invalid ? 'bad' : '') + '"><td>' + fmtD(l.ts) + '</td><td>' + esc(l.pilot) + '</td><td>' + esc(l.track) + '</td><td>' + esc(l.car) + '</td><td>' + esc(l.cls) + '</td><td>' + stypeN(l.stype) + '</td>' +
        '<td class="n">' + (l.lap != null ? l.lap : '–') + '</td><td class="n">' + lt(l.time) + '</td><td class="n">' + (l.s1 > 0 ? nf(l.s1, 3) : '–') + '</td><td class="n">' + (l.s2 > 0 ? nf(l.s2, 3) : '–') + '</td><td class="n">' + (s3 > 0 ? nf(s3, 3) : '–') + '</td>' +
        '<td class="n">' + (l.vmax > 0 ? nf(l.vmax, 0) : '–') + '</td><td>' + (l.invalid ? 'Non valido' : l.pit ? 'Box' : b ? 'Migliore' : '') + '</td></tr>';
    }).join('');
  } else if (t === 'sessioni'){
    label = "sessioni";
    head = ['Inizio', 'Pilota', 'Pista', 'Auto', 'Classe', 'Tipo', 'Giri', 'Migliore', 'Durata'];
    rows = d.rows.map(s => '<tr><td>' + fmtD(s.started) + '</td><td>' + esc(s.pilot) + '</td><td>' + esc(s.track) + '</td><td>' + esc(s.car) + '</td><td>' + esc(s.cls) + '</td><td>' + stypeN(s.stype) + '</td>' +
      '<td class="n">' + s.laps + '</td><td class="n">' + lt(s.best) + '</td><td class="n">' + durN(s.ended - s.started) + '</td></tr>').join('');
  } else {
    label = "righe";
    head = ['Quando', 'Utente', 'Evento', 'Esito', 'Dispositivo', 'Paese', 'Dettagli'];
    rows = d.rows.map(x => '<tr class="' + (x.ok ? '' : 'bad') + '"><td>' + fmtD(x.ts, true) + '</td><td>' + esc(x.login || '–') + '</td><td>' + esc(EV_N[x.ev] || x.ev) + '</td><td>' + (x.ok ? 'Riuscito' : 'Non riuscito') + '</td>' +
      '<td>' + esc(x.dev || '') + '</td><td>' + esc(x.place || '') + '</td><td class="wrapc">' + esc(x.info || '') + '</td></tr>').join('');
  }
  const cnt = d.n + ' ' + label + (d.n > d.rows.length ? ' · ' + 'qui i' + ' ' + d.rows.length + ' ' + 'più recenti; tutti nel file Excel' : '');
  box.innerHTML = adTop() + '<article class="tl adw"><div class="adflt">' + flt + '</div><p class="note" style="margin:0">' + cnt + '</p>' +
    (d.rows.length ? '<div class="adtw"><table class="adt"><thead><tr>' + head.map(x => '<th>' + x + '</th>').join('') + '</tr></thead><tbody>' + rows + '</tbody></table></div>'
      : '<p class="note" style="margin:0">' + 'Niente da mostrare con questi filtri.' + '</p>') + '</article>';
}
// --- file Excel con tutto ---
async function adExport(){
  if (AD.xls) return; AD.xls = true; AD.msg = ''; AD.ok = ''; adRedraw();
  try {
    const j = await tmGet('api/admin/export');
    const dt = ts => ts ? fmtD(ts, true) : '', r = (v, k) => v == null || !isFinite(v) ? null : Math.round(v * k) / k;
    const asg = {}; for (const a of j.assign) (asg[a.eng] = asg[a.eng] || []).push(a.pil);
    const sheets = [
      {name: 'Account', rows: [['Nome', 'Utente', 'Ruolo', 'Stato', 'Creato', 'Ultimo accesso', 'Piloti assegnati']]
        .concat(j.users.map(u => [u.name, u.login, ROLE_N[u.role] || u.role, ST_N[u.status] || u.status, dt(u.created), dt(u.last_login), (asg[u.login] || []).join(', ')]))},
      {name: 'Sessioni', rows: [['Inizio', 'Pilota', 'Utente', 'Pista', 'Auto', 'Classe', 'Tipo', 'Giri', 'Migliore', 'Migliore (s)']]
        .concat(j.sessions.map(s => [dt(s.started), s.pilot, s.login || '', s.track, s.car, s.cls, stypeN(s.stype), s.laps, s.best > 0 ? lt(s.best) : '', r(s.best, 1000)]))},
      {name: 'Giri', rows: [['Data', 'Pilota', 'Utente', 'Pista', 'Auto', 'Classe', 'Giro', 'Tempo', 'Tempo (s)', 'S1 (s)', 'S2 (s)', 'S3 (s)', 'Velocità massima (km/h)',
        'Carburante usato (L)', 'Energia virtuale usata', 'Posizione', 'Temperatura pista (°C)', 'Pioggia', 'Valido', 'Box']]
        .concat(j.laps.map(l => [dt(l.ts), l.pilot, l.login || '', l.track, l.car, l.cls, l.lap, l.time > 0 ? lt(l.time) : '', r(l.time, 1000), r(l.s1, 1000), r(l.s2, 1000),
          l.time > 0 && l.s1 > 0 && l.s2 > 0 ? r(l.time - l.s1 - l.s2, 1000) : null, r(l.vmax, 1), r(l.fuel, 100), r(l.ve, 1000), l.place, r(l.track_temp, 10), r(l.rain, 100),
          l.invalid ? 'No' : 'Sì', l.pit ? 'Sì' : '']))},
      {name: 'Accessi', rows: [['Quando', 'Utente', 'Evento', 'Esito', 'Dispositivo', 'Paese', 'Dettagli']]
        .concat(j.log.map(x => [dt(x.ts), x.login || '', EV_N[x.ev] || x.ev, x.ok ? 'Riuscito' : 'Non riuscito', x.dev || '', x.place || '', x.info || '']))}
    ];
    const blob = XL.book(sheets), name = 'LMU Lab dati ' + new Date().toISOString().slice(0, 10) + '.xlsx';
    const file = typeof File === 'function' ? new File([blob], name, {type: blob.type}) : null;
    // nell'app installata su iPhone il download non si apre: lì si passa dal menu Condividi
    if (file && PWA.app() && navigator.canShare && navigator.canShare({files: [file]})) await navigator.share({files: [file], title: name});
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; D.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
    AD.ok = 'File pronto' + ': ' + name;
  } catch (e) { if (!e || e.name !== 'AbortError') AD.msg = (e && e.message) || String(e); }
  AD.xls = false; adRedraw();
}
function adBind(){
  const box = $('#adBox'); if (!box) return;
  box.addEventListener('submit', e => { e.preventDefault(); if (e.target.id === 'adNew') adCreate(e.target); });
  box.addEventListener('input', e => {
    const i = e.target, f = i.form; if (!f || f.id !== 'adNew') return;
    if (i.name === 'name' && !f.elements.user.dataset.own) f.elements.user.value = slugLogin(i.value);
    if (i.name === 'user'){ if (i.value) i.dataset.own = '1'; else delete i.dataset.own; }
  });
  box.addEventListener('change', e => {
    const s = e.target;
    if (s.dataset.f){ AD.f[AD.tab][s.dataset.f] = s.type === 'checkbox' ? s.checked : s.value; adLoadData(AD.tab); return; }
    if (s.dataset.act === 'legacy' && s.value){ const li = s.closest('[data-id]'); if (li) adAct(+li.dataset.id, 'legacy', {pilot: +s.value}); }
  });
  box.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.ad === 'xls') return adExport();
    if (b.dataset.share != null){
      const txt = b.dataset.share;
      if (navigator.share){ navigator.share({title: 'LMU Lab', text: txt}).catch(() => {}); return; }
      tmCopy(txt, () => { b.textContent = 'Messaggio copiato'; });
      return;
    }
    if (b.dataset.copy != null){ tmCopy(b.dataset.copy, () => { b.textContent = 'Copiato'; }); return; }
    if (b.dataset.role){ AD.role = b.dataset.role; adDrawUsers(); return; }
    const conf = k => {
      if (AD.conf === k) { AD.conf = ''; return true; }
      AD.conf = k; adDrawUsers(); setTimeout(() => { if (AD.conf === k){ AD.conf = ''; adDrawUsers(); } }, 5000); return false;
    };
    const lg = b.closest('[data-lg]');
    if (lg && b.hasAttribute('data-lgdel')){
      const id = +lg.dataset.lg; if (!conf('lg' + id)) return;
      return adDo(async () => { adSetU((await tmApi('api/admin/legacy', {id})).users); AD.ok = 'Dati eliminati.'; tmLoad(); });
    }
    const li = b.closest('[data-id]'); if (!li || !AD.u) return;
    const id = +li.dataset.id, u = AD.u.find(x => x.id === id); if (!u) return;
    if (b.dataset.asg){
      const set = new Set(u.assigned), x = +b.dataset.asg;
      if (set.has(x)) set.delete(x); else set.add(x);
      return adAct(id, 'assign', {pilots: [...set]});
    }
    const act = b.dataset.act; if (!act) return;
    if ((act === 'block' || act === 'delete' || (act === 'link' && u.pw_at)) && !conf(act + id)) return;
    AD.conf = '';
    adAct(id, act, act === 'role' ? {role: u.role === 'pilota' ? 'ingegnere' : 'pilota'} : null);
  });
}

// ---------- file Excel (.xlsx) fatto qui, senza librerie: un archivio zip con i fogli in XML ----------
const XL = (() => {
  const enc = new TextEncoder();
  let crcT = null;
  const crc32 = u => {
    if (!crcT){ crcT = new Uint32Array(256); for (let n = 0; n < 256; n++){ let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; } }
    let c = 0xFFFFFFFF; for (let i = 0; i < u.length; i++) c = crcT[(c ^ u[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  };
  // zip senza compressione: Excel e le altre app lo aprono senza problemi
  function zip(files){
    const parts = [], cen = []; let off = 0;
    const dt = new Date(), dosT = (dt.getHours() << 11) | (dt.getMinutes() << 5) | (dt.getSeconds() >> 1), dosD = ((dt.getFullYear() - 1980) << 9) | ((dt.getMonth() + 1) << 5) | dt.getDate();
    for (const f of files){
      const nm = enc.encode(f.name), d = f.data, c = crc32(d);
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true); h.setUint16(10, dosT, true); h.setUint16(12, dosD, true);
      h.setUint32(14, c, true); h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, nm.length, true); h.setUint16(28, 0, true);
      parts.push(new Uint8Array(h.buffer), nm, d);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true); ch.setUint16(12, dosT, true); ch.setUint16(14, dosD, true);
      ch.setUint32(16, c, true); ch.setUint32(20, d.length, true); ch.setUint32(24, d.length, true); ch.setUint16(28, nm.length, true);
      ch.setUint16(30, 0, true); ch.setUint16(32, 0, true); ch.setUint16(34, 0, true); ch.setUint16(36, 0, true); ch.setUint32(38, 0, true); ch.setUint32(42, off, true);
      cen.push(new Uint8Array(ch.buffer), nm);
      off += 30 + nm.length + d.length;
    }
    const cs = cen.reduce((a, b) => a + b.length, 0), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cs, true); e.setUint32(16, off, true);
    return new Blob([...parts, ...cen, new Uint8Array(e.buffer)], {type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  }
  const x = s => String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '').replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const col = i => { let s = ''; i++; while (i > 0){ const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
  function sheet(rows){
    const w = rows[0].map((h, ci) => Math.min(48, Math.max(8, ...rows.slice(0, 300).map(r => r[ci] == null ? 0 : String(r[ci]).length)) + 2));
    let o = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
      '<cols>' + w.map((v, i) => '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + v + '" customWidth="1"/>').join('') + '</cols><sheetData>';
    rows.forEach((r, ri) => {
      o += '<row r="' + (ri + 1) + '">';
      r.forEach((v, ci) => {
        if (v == null || v === '') return;
        const ref = col(ci) + (ri + 1), st = ri === 0 ? ' s="1"' : '';
        o += typeof v === 'number' && isFinite(v) ? '<c r="' + ref + '"' + st + '><v>' + v + '</v></c>'
          : '<c r="' + ref + '" t="inlineStr"' + st + '><is><t xml:space="preserve">' + x(v) + '</t></is></c>';
      });
      o += '</row>';
    });
    return o + '</sheetData>' + (rows.length > 1 ? '<autoFilter ref="A1:' + col(rows[0].length - 1) + rows.length + '"/>' : '') + '</worksheet>';
  }
  function book(sheets){
    const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    const ct = X + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
      sheets.map((s, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('') + '</Types>';
    const rels = X + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>';
    const wb = X + '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' +
      sheets.map((s, i) => '<sheet name="' + x(s.name.slice(0, 31)) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') + '</sheets></workbook>';
    const wbr = X + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      sheets.map((s, i) => '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join('') +
      '<Relationship Id="rId' + (sheets.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>';
    const sty = X + '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
      '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
      '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
    const files = [{name: '[Content_Types].xml', data: enc.encode(ct)}, {name: '_rels/.rels', data: enc.encode(rels)}, {name: 'xl/workbook.xml', data: enc.encode(wb)},
      {name: 'xl/_rels/workbook.xml.rels', data: enc.encode(wbr)}, {name: 'xl/styles.xml', data: enc.encode(sty)}];
    sheets.forEach((s, i) => files.push({name: 'xl/worksheets/sheet' + (i + 1) + '.xml', data: enc.encode(sheet(s.rows))}));
    return zip(files);
  }
  return {book};
})();
// ---------- diretta: i dati veri di LMU che il programma del PC manda al sito, per chi può vederli ----------
// Usa lo stesso collegamento delle altre pagine (RL): il pilota scelto qui è quello di tutto il sito.
const DR = {open: false};
const dv = v => typeof v === 'number' && isFinite(v);
const dn = (v, d, u) => dv(v) ? nf(v, d || 0) + (u || '') : '–';
function drOpen(){
  DR.open = true;
  if (!TM.ready){ drMsg('Mi collego al server…'); return; }
  if (!TM.on){ $('#drSel').innerHTML = ''; drMsg('La diretta funziona dal sito di LMU Lab, con il server acceso.'); return; }
  if (!TM.code){ $('#drSel').innerHTML = ''; drMsg('Entra con il tuo utente per vedere la diretta.'); return; }
  if (!TM.drv.length){ $('#drSel').innerHTML = ''; const n = tmNone(); drMsgH('<b>' + n[0] + '</b> ' + n[1]); return; }
  rlEnsure();
  drChips(); drDraw();
}
function drClose(){ DR.open = false; }
function drMsg(t){ $('#drBody').hidden = true; const m = $('#drMsg'); m.hidden = false; m.textContent = t; }
function drMsgH(h){ $('#drBody').hidden = true; const m = $('#drMsg'); m.hidden = false; m.innerHTML = h; }
function drChips(){
  $('#drSel').innerHTML = TM.drv.map(d => '<button type="button" class="chip" data-dr="' + d.id + '" aria-pressed="' + (d.id === RL.pid) + '"><i style="background:' + (d.live && d.live.connected ? '#30D158' : d.online ? '#FFD60A' : '#55585F') + '"></i>' + esc(d.name) + '</button>').join('');
}
const drBar = (v, col) => '<div class="hbar"><i style="width:' + (dv(v) ? Math.round(clamp(v, 0, 1) * 100) : 0) + '%;background:' + col + '"></i></div>';
const drSes = s => { const n = s.session; return typeof n !== 'number' ? (s.sessionName || '') : n === 0 ? 'Test' : n <= 4 ? 'Prove libere' : n <= 8 ? 'Qualifica' : n === 9 ? 'Warm-up' : n <= 13 ? 'Gara' : (s.sessionName || ''); };
// guida e delta: dai campioni del pilota, 10 volte al secondo
function drTick(){
  if (!DR.open || view !== 'diretta' || $('#drBody').hidden || !RL.s || !RL.s.connected) return;
  const s = RL.s, P = RL.ps, rpmF = dv(P.rpm) && dv(s.maxRpm) && s.maxRpm > 0 ? P.rpm / s.maxRpm : 0, st = dv(P.steer) ? P.steer : 0, w = Math.abs(st) * 50;
  setH($('#drDrive'), '<div class="drsp"><b class="big">' + gearS(P.gear) + '</b><span class="lb2">marcia</span><b class="big">' + dn(P.speed) + '</b><span class="lb2">km/h</span></div>' +
    '<div class="rb"><i style="clip-path:inset(0 ' + (100 - Math.round(clamp(rpmF, 0, 1) * 100)) + '% 0 0)"></i></div><span class="lb2 m">' + dn(P.rpm) + ' giri/min</span>' +
    '<div class="ped"><span class="lb2">Gas</span>' + drBar(P.thr, 'var(--grn)') + '<span class="lb2">Freno</span>' + drBar(P.brk, 'var(--red)') + '<span class="lb2">Sterzo</span><div class="hbar drst"><i style="' + (st < 0 ? 'left:' + (50 - w) + '%' : 'left:50%') + ';width:' + w + '%"></i></div></div>' +
    '<div class="drtags">' + (s.tcOn ? '<span>TC</span>' : '') + (s.absOn ? '<span>ABS</span>' : '') + (s.limiter ? '<span class="b">Limitatore</span>' : '') + '</div>');
  const db = s.best > 0 ? P.delta : NaN, el = $('#drDl');
  if (el){ el.textContent = dv(db) ? sg(db, 2) : '–'; el.style.color = !dv(db) ? '#fff' : db < 0 ? '#30D158' : '#FF453A'; }
  const lt2 = $('#drLapT'); if (lt2 && s.timeIntoLap > 0) lt2.textContent = lt(lapNow(s));
}
const drKV = (k, v, c) => '<div><span class="lb2">' + k + '</span><b' + (c ? ' style="color:' + c + '"' : '') + '>' + v + '</b></div>';
function drDraw(){
  if (!DR.open || view !== 'diretta' || !TM.code || !TM.drv.length) return;
  const d = TM.drv.find(x => x.id === RL.pid), name = d ? d.name : '';
  const s = RL.s;
  if (!RL.got){ drMsg((name ? name + ' · ' : '') + 'Mi collego alla diretta…'); return; }
  if (!RL.online){ drMsg((name ? name + ' · ' : '') + 'Il programma sul PC non è acceso o non è collegato.'); return; }
  if (!s || !s.connected){ drMsg((name ? name + ' · ' : '') + 'Programma acceso, in attesa del gioco'); return; }
  $('#drMsg').hidden = true; $('#drBody').hidden = false;
  const fl = s.underYellow ? 'Bandiera gialla' : '';
  $('#drHead').innerHTML = '<b>' + esc(name) + '</b><span>' + esc(s.model || s.car || '') + ' · ' + esc(s.cls || '') + '</span><span>' + esc(s.track || '') + ' · ' + esc(drSes(s)) + (dv(s.remaining) && s.remaining > 0 ? ' · ' + 'Fine tra' + ' ' + hms(s.remaining) : '') + '</span>' + (fl ? '<span class="drfl">' + fl + '</span>' : '') + (s.inPits ? '<span class="drfl box">Ai box</span>' : '');
  const db = s.best > 0 ? RL.ps.delta : NaN, dc = !dv(db) ? '#fff' : db < 0 ? '#30D158' : '#FF453A';
  const p0 = v => dv(v) && v > 0, s2 = p0(s.lastS2) && p0(s.lastS1) && s.lastS2 > s.lastS1 ? s.lastS2 - s.lastS1 : NaN, s3 = p0(s.last) && p0(s.lastS2) && s.last > s.lastS2 ? s.last - s.lastS2 : NaN;
  $('#drTimes').innerHTML = '<div class="drdl" id="drDl" style="color:' + dc + '">' + (dv(db) ? sg(db, 2) : '–') + '</div><span class="lb2">Delta sul migliore</span>' +
    '<div class="drg3">' + drKV('Giro ' + (s.lap + 1), '<span id="drLapT">' + (s.timeIntoLap > 0 ? lt(lapNow(s)) : '–') + '</span>') + drKV('Ultimo', lt(s.last)) + drKV('Migliore', lt(s.best), '#BF5AF2') + '</div>' +
    '<div class="drg3">' + drKV('S1', lt(s.lastS1)) + drKV('S2', lt(s2)) + drKV('S3', lt(s3)) + '</div>' +
    '<div class="drg3">' + drKV('Posizione', s.place ? 'P' + s.place : '–') + drKV('Davanti', dv(s.gapAhead) && s.gapAhead > 0 ? '+' + nf(s.gapAhead, 1) + ' s' : '–') + drKV('Dietro', dv(s.gapBehind) && s.gapBehind > 0 ? '−' + nf(s.gapBehind, 1) + ' s' : '–') + '</div>' +
    (s.lapInvalid ? '<p class="drw">Giro non valido' + (s.trackLimits ? ' · limiti della pista: ' + s.trackLimits : '') + '</p>' : '');
  drTick();
  const W = s.wheels || [];
  $('#drTyre').innerHTML = '<div class="drty">' + [0, 1, 2, 3].map(k => { const t = W[k] || {}, tt = t.temp || [], m = tt.length ? (tt[0] + tt[1] + tt[2]) / 3 : NaN;
    return '<div class="tq"><span class="lb2">' + TYN[k] + (dv(t.wear) ? ' · ' + Math.round(t.wear) + '%' : '') + '</span><b style="color:' + (dv(m) ? tcol(m) : '#fff') + '">' + dn(m, 0, '°') + '</b><div class="drz">' + tt.map(x => '<i style="background:' + tcol(x) + '">' + Math.round(x) + '</i>').join('') + '</div><span class="lb2">' + dn(t.press, 0, ' kPa') + (dv(t.brake) ? ' · freno ' + Math.round(t.brake) + '°' : '') + (t.flat ? ' · forata' : '') + '</span></div>'; }).join('') + '</div>' +
    '<span class="lb2">Mescole: ' + esc(s.compF || '–') + ' / ' + esc(s.compR || '–') + '</span>';
  const S = s.strategy || {};
  $('#drEn').innerHTML = '<div class="drg2">' + drKV('Benzina', dn(s.fuel, 1, ' L') + (dv(s.fuelCap) ? ' / ' + Math.round(s.fuelCap) : '')) + drKV('Energia virtuale', dn(s.ve, 1, '%')) + drKV('Batteria', dn(s.soc, 0, '%')) + drKV('Giri che restano', dn(S.lapsLeft, 1)) + '</div>' +
    '<div class="drg2">' + drKV('Al giro', dv(S.vePerLap) && S.vePerLap > 0 ? nf(S.vePerLap, 2) + '% energia' : dn(S.fuelPerLap, 2, ' L')) + drKV('Box al giro', S.pitLap ? String(S.pitLap) : '–') + drKV('Soste ancora', S.stops != null ? String(S.stops) : '–') + drKV('Da aggiungere', dn(S.fuelToAdd, 1, ' L')) + '</div>';
  $('#drEl').innerHTML = '<div class="drg3">' + drKV('TC', dv(s.tc) ? s.tc + (s.tcMax ? '/' + s.tcMax : '') : '–') + drKV('Taglio TC', dn(s.tcCut)) + drKV('ABS', dv(s.abs) ? s.abs + (s.absMax ? '/' + s.absMax : '') : '–') + drKV('Mappa', dn(s.map)) + drKV('Freni', dn(s.bias, 1, '%')) + drKV('Migrazione', dn(s.migration)) + '</div>' +
    '<div class="drg3">' + drKV('Acqua', dn(s.water, 0, '°'), s.overheat ? '#FF453A' : '') + drKV('Olio', dn(s.oil, 0, '°')) + drKV('Danni', (s.dents || []).filter(x => x > 0).length ? (s.dents.filter(x => x > 0).length + " zone") : "nessuno") + drKV('Aria', dn(s.ambient, 0, '°')) + drKV('Asfalto', dn(s.trackTemp, 0, '°')) + drKV('Pioggia', dn((s.rain || 0) * 100, 0, '%')) + '</div>';
  const st2 = RL.stand || [];
  $('#drStand').innerHTML = st2.length ? st2.slice(0, 40).map(r => '<li class="' + (r.me ? 'me' : '') + '"><span class="m">' + r.pos + '</span><span class="nm">' + esc(r.name) + ' <small>' + esc(r.cls || '') + '</small></span><span class="m g">' + (r.pit ? "box" : r.pos === 1 ? '' : r.lapsLeader > 0 ? '+' + r.lapsLeader + ' g' : dv(r.gapLeader) ? '+' + nf(r.gapLeader, 1) : '') + '</span><span class="m l">' + lt(r.last) + '</span></li>').join('') : '<li><span></span><span class="nm">Classifica non ancora arrivata</span></li>';
  const al = RL.msgs.slice(-6).reverse();
  $('#drAl').innerHTML = al.length ? al.map(a => '<li class="' + esc(a.k || '') + '"><span class="m">' + esc(a.t || '') + '</span>' + (a.k === 'radio' ? '<b class="rqi">' + 'Ingegnere' + (a.ok ? ' ✓' : ' …') + '</b> ' : '') + esc(a.tx || '') + '</li>').join('') : '<li>Nessun messaggio</li>';
}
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
  try { ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws/view?p=' + RL.pid); } catch (e) { return; }
  RL.ws = ws; RL.got = false;
  ws.onmessage = e => { if (RL.ws !== ws) return; let m; try { m = JSON.parse(e.data); } catch (x) { return; } rlMsg(m); };
  ws.onclose = async () => {
    if (RL.ws !== ws) return;
    RL.ws = null; RL.online = false; R = null; rlPaint();
    // senza risposta: forse l'accesso è finito o il pilota non si può più vedere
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
  tmApi('api/track', {name}).then(j => {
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
  tmApi('api/laps', {p: pid}).then(rows => {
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
    tmApi('api/trace', {id: lap.id}).then(j => {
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
  else if (!TM.code){ t = 'Nessun dato: entra con il tuo utente.'; h = ''; }
  else if (!TM.drv.length){ const n = tmNone(); t = n[0]; h = n[1]; }
  else if (!RL.got){ t = (p ? p.name + ' · ' : '') + 'Mi collego alla diretta…'; h = ''; }
  else if (!RL.online){ t = (p ? p.name + ': ' : '') + 'il programma sul PC non è acceso.'; h = 'Appena il pilota apre LMU Ingegnere, qui arrivano i suoi dati.' + (TM.drv.length > 1 ? ' ' + 'Per guardare un altro pilota vai su <a href="#diretta">Diretta dei piloti</a>.' : ''); }
  else if (!RL.s || !RL.s.connected){ t = (p ? p.name + ': ' : '') + 'programma acceso, in attesa del gioco.'; h = 'Appena il pilota entra in pista in LMU, qui arrivano i dati.'; }
  else { t = 'Sto disegnando la pista…'; h = 'Il programma la ricava dalle auto in pista: di solito basta meno di un giro.'; }
  setH(nd, '<b>' + t + '</b>' + (h ? '<p>' + h + '</p>' : ''));
}
// ---------- pagine con i dati veri ----------
const order = () => R.cars.slice().sort((a, b) => (a.pos || 999) - (b.pos || 999));
// distacco di b da a (b dietro a), dai tempi del gioco
function gapSec(a, b){ return (b.gapLeader || 0) - (a.gapLeader || 0); }
function gapLaps(a, b){ return (b.lapsLeader || 0) - (a.lapsLeader || 0); }
function gapStr(a, b){ const l = gapLaps(a, b); if (l >= 1) return '+' + giri(l); const g = gapSec(a, b); return g > 0 ? '+' + g.toFixed(3) : '–'; }
function gapS(a, b){ const l = Math.abs(gapLaps(a, b)); if (l >= 1) return giri(l); return nf(Math.abs(gapSec(a, b)), 1) + ' s'; }
const flagOf = () => R.done ? 'chk' : R.flag ? 'yel' : 'grn';
function updHead(){
  if (!R){ LV.hFlag.style.background = '#55585F'; LV.hTrk.textContent = TM.code ? 'In attesa dei dati' : 'Nessun dato'; LV.hPos.textContent = '–'; LV.hLeft.textContent = '–'; return; }
  const c = R.you, C = CLS[c.cls], s = R.s, oc = order().filter(x => x.cls === c.cls), fl = flagOf();
  LV.hFlag.style.background = FLC[fl];
  LV.hFlag.title = fl === 'chk' ? 'Bandiera a scacchi' : fl === 'yel' ? 'Bandiera gialla' : 'Bandiera verde';
  LV.hTrk.textContent = s.track + ' · ' + drSes(s);
  LV.hPos.innerHTML = 'P' + (oc.indexOf(c) + 1) + '<span class="hq3"> ' + C.n + '</span>';
  LV.hLeft.textContent = s.remaining > 0 ? hms(s.remaining) : R.done ? 'Finita' : '–';
}
function updPStand(){
  const me = R.you, list = order().filter(c => c.cls === me.cls), ul = $('#pStand'); if (!ul) return;
  const h = ul.clientHeight || 300, rows = clamp(Math.floor((h + 3) / 35), 4, 14);
  $('#pStT').textContent = 'Classifica · ' + CLS[me.cls].n;
  setH(ul, standRows(list, me, rows));
}
// delta lungo il giro in corso, dai campioni del pilota
const DT = {lap: -1, rid: -1, v: new Float32Array(160)};
function drawDTr(){
  const box = $('#dTr'); if (!box || !R) return;
  const n = DT.v.length, L = R.T.L, k = Math.min(n - 1, Math.floor(R.you.fi / R.T.N * n)); DT.v.fill(NaN);
  if (R.s.best > 0) for (const [d, dl] of RL.dq){ const q = Math.min(n - 1, Math.floor(d / L * n)); if (q >= 0 && q <= k && dl === dl && Math.abs(dl) < 30) DT.v[q] = dl; }
  const W = box.clientWidth, H = box.clientHeight, svg = box.firstElementChild; if (!W || !H) return;
  let mx = .3; for (const v of DT.v) if (v === v) mx = Math.max(mx, Math.abs(v));
  const X = q => (q / (n - 1) * W).toFixed(1), Y = v => (H / 2 + v / mx * (H / 2 - 4)).toFixed(1);
  let pa = '', pl = '', st = -1, last = -1;
  for (let q = 0; q < n; q++){ const v = DT.v[q]; if (v !== v) continue; last = q; if (st < 0){ st = q; pa = 'M' + X(q) + ' ' + Y(0); pl = 'M' + X(q) + ' ' + Y(v); } else pl += 'L' + X(q) + ' ' + Y(v); pa += 'L' + X(q) + ' ' + Y(v); }
  if (last >= 0) pa += 'L' + X(last) + ' ' + Y(0) + 'Z';
  const cx = X(k);
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
  svg.innerHTML = '<defs><clipPath id="dtU"><rect x="0" y="0" width="' + W + '" height="' + (H / 2) + '"/></clipPath><clipPath id="dtD"><rect x="0" y="' + (H / 2) + '" width="' + W + '" height="' + (H / 2) + '"/></clipPath></defs>' +
    '<line x1="0" x2="' + W + '" y1="' + (H / 2) + '" y2="' + (H / 2) + '" stroke="#3A3C42"/>' + (pa ? '<path d="' + pa + '" fill="#FF453A" fill-opacity=".28" clip-path="url(#dtD)"/><path d="' + pa + '" fill="#30D158" fill-opacity=".28" clip-path="url(#dtU)"/><path d="' + pl + '" fill="none" stroke="#fff" stroke-width="2"/>' : '') +
    '<line x1="' + cx + '" x2="' + cx + '" y1="0" y2="' + H + '" stroke="#fff" stroke-opacity=".35" stroke-dasharray="3 3"/><text x="4" y="14" font-size="12" fill="#9AA1AB">−' + nf(mx, 1) + ' s</text><text x="4" y="' + (H - 4) + '" font-size="12" fill="#9AA1AB">+' + nf(mx, 1) + ' s</text>';
}
const veCar = s => s.ve != null && s.ve === s.ve && s.ve > 0 && !/lmp2|lmp3/i.test(s.cls || '');
// tempo del giro in corso: quello del gioco più i secondi passati dall'ultimo messaggio
const lapNow = s => s.timeIntoLap > 0 ? s.timeIntoLap + Math.min(2, (performance.now() - RL.sAt) / 1000) : 0;
const gearS = g => g < 0 ? 'R' : g === 0 ? 'N' : String(g);
function energyNow(s){
  const S = s.strategy || {}, ve = veCar(s);
  const frac = ve ? s.ve / 100 : s.fuelCap > 0 ? s.fuel / s.fuelCap : 0;
  const per = ve ? S.vePerLap : S.fuelPerLap, lapsE = S.lapsLeft > 0 ? S.lapsLeft : per > 0 ? (ve ? s.ve : s.fuel) / per : NaN;
  return {ve, frac, per, lapsE, S};
}
function updPilota(){
  const c = R.you, s = R.s, P = RL.ps, C = CLS[c.cls], inPit = !!s.inPits, ord = order(), oc = ord.filter(x => x.cls === c.cls), pos = oc.indexOf(c);
  LV.cName.textContent = 'Delta sul miglior giro di ' + (c.drv || 'questo pilota');
  const delta = s.best > 0 && !inPit && P.delta === P.delta ? P.delta : null;
  drawDTr();
  if (delta == null){
    LV.dVal.textContent = '–'; LV.dVal.className = 'big dl'; LV.dBar.style.cssText = 'left:50%;width:0';
    LV.dState.className = 'dst'; LV.dState.textContent = R.done ? 'Arrivato' : inPit ? 'Ai box' : 'Ancora nessun giro di riferimento';
  } else {
    const dt = sg(delta, 2); LV.dVal.textContent = dt; LV.dVal.className = 'big dl ' + (delta < 0 ? 'f' : 's') + (dt.length > 5 ? ' l6' : '');
    const w = clamp(Math.abs(delta), 0, 1) * 50;
    LV.dBar.style.cssText = delta < 0 ? 'left:' + (50 - w) + '%;width:' + w + '%;background:#30D158' : 'left:50%;width:' + w + '%;background:#FF453A';
    LV.dState.className = 'dst ' + (delta < 0 ? 'f' : 's'); LV.dState.textContent = delta < 0 ? 'Più veloce' : 'Più lento';
  }
  LV.tCur.textContent = inPit ? 'Ai box' : lt(lapNow(s));
  LV.tLast.textContent = lt(s.last); LV.tBest.textContent = lt(s.best);
  // settori: quello in corso e quelli dell'ultimo giro, colorati sul migliore
  const cur = [s.s1 > 0 && s.sector !== 1 ? s.s1 : 0, s.s2 > 0 && s.s1 > 0 && s.sector === 0 ? s.s2 - s.s1 : 0, 0];
  const lastS = [s.lastS1 > 0 ? s.lastS1 : 0, s.lastS2 > s.lastS1 && s.lastS1 > 0 ? s.lastS2 - s.lastS1 : 0, s.last > s.lastS2 && s.lastS2 > 0 ? s.last - s.lastS2 : 0];
  const bestS = [0, 0, 0];
  for (const l of sesLaps()) if (cleanLap(l)) [l.s1, l.s2, l.s1 > 0 && l.s2 > 0 ? l.time - l.s1 - l.s2 : 0].forEach((v, k) => { if (v > 0 && (!bestS[k] || v < bestS[k])) bestS[k] = v; });
  if (!bestS[0] && s.bestS1 > 0) bestS[0] = s.bestS1;
  if (!bestS[1] && s.bestS2 > s.bestS1 && s.bestS1 > 0) bestS[1] = s.bestS2 - s.bestS1;
  let sh = '';
  for (let k = 0; k < 3; k++){
    let t = cur[k], old = false; if (!t){ t = lastS[k]; old = true; }
    const col = t && bestS[k] && t <= bestS[k] + 5e-4 ? 'grn' : t ? 'yel' : '';
    sh += '<div class="sec ' + col + (old ? ' old' : '') + '"><span>Settore ' + (k + 1) + '</span><b class="big">' + (t ? lt(t) : '–') + '</b></div>';
  }
  setH(LV.secs, sh);
  LV.pPos.textContent = 'P' + (pos + 1);
  LV.pCls.textContent = C.n + ' · P' + (s.place || ord.indexOf(c) + 1) + ' assoluta';
  const ah = oc[pos - 1], bh = oc[pos + 1];
  LV.pAh.textContent = ah ? gapS(ah, c) : '–';
  LV.pAhN.textContent = ah ? '#' + ah.num + ' ' + ah.drv + (ah.pit ? ' · ai box' : '') : 'In testa alla classe';
  LV.pBh.textContent = bh ? gapS(c, bh) : '–';
  LV.pBhN.textContent = bh ? '#' + bh.num + ' ' + bh.drv + (bh.pit ? ' · ai box' : '') : 'Nessuno dietro';
  // distacchi nel tempo: verde se il pilota guadagna, rosso se perde
  const ta = ah ? RL.trend[ah.id] : null, tb = bh ? RL.trend[bh.id] : null, cl = T => !T || Math.abs(T.lap) < .05 ? 'trd' : T.lap > 0 ? 'trd up' : 'trd dn';
  LV.pAhT.textContent = ah ? trendTxt(ah.id, true) : ''; LV.pAhT.className = cl(ta);
  LV.pBhT.textContent = bh ? trendTxt(bh.id, false) : ''; LV.pBhT.className = cl(tb);
  // giro previsto: il migliore più il delta di adesso
  LV.tPred.textContent = delta != null && s.best > 0 ? "previsto" + ' ' + lt(s.best + delta) : '';
  // energia o carburante, dalla strategia del programma
  const E = energyNow(s), S = E.S;
  LV.eLbl.textContent = E.ve ? 'Energia virtuale' : 'Carburante';
  LV.eBig.textContent = E.ve ? Math.round(s.ve) + '%' : nf(s.fuel, 1) + ' L';
  LV.eLaps.textContent = E.lapsE === E.lapsE ? nf(E.lapsE, 1) + ' giri' : '–';
  LV.eBar.style.width = (clamp(E.frac, 0, 1) * 100).toFixed(1) + '%'; LV.eBar.style.background = E.frac > .3 ? '#fff' : E.frac > .12 ? '#FFD60A' : '#FF453A';
  LV.eCons.textContent = E.per > 0 ? nf(E.per, 2) + (E.ve ? '%' : ' L') : '–';
  LV.eStops.textContent = S.stops != null ? String(S.stops) : '–';
  LV.eBox2.textContent = R.done ? 'Gara finita' : S.pitLap ? (S.pitLap <= s.lap + 1 ? 'Box a fine di questo giro' : 'Box a fine giro ' + S.pitLap + ', tra ' + (S.pitLap - s.lap - 1) + ' giri') : S.lapsToGo > 0 && E.lapsE >= S.lapsToGo ? 'Arrivi alla fine senza fermarti' : 'Servono un paio di giri per i calcoli';
  // guida
  LV.gS.textContent = Math.round(P.speed || 0); LV.gG.textContent = gearS(P.gear);
  LV.pT.style.width = (clamp(P.thr || 0, 0, 1) * 100) + '%'; LV.pB.style.width = (clamp(P.brk || 0, 0, 1) * 100) + '%';
  const rf = s.maxRpm > 0 ? clamp((P.rpm || 0) / s.maxRpm, 0, 1) : 0;
  LV.rB.style.clipPath = 'inset(0 ' + (100 - rf * 100).toFixed(1) + '% 0 0)';
  LV.rV.textContent = nf(Math.round((P.rpm || 0) / 10) * 10) + ' giri/min';
  // gomme
  const W = s.wheels || [], tt = [0, 1, 2, 3].map(k => W[k] && W[k].temp ? (W[k].temp[0] + W[k].temp[1] + W[k].temp[2]) / 3 : NaN), wr = [0, 1, 2, 3].map(k => W[k] ? W[k].wear : NaN);
  setH(LV.tyQ, [0, 1, 2, 3].map(q => '<div class="tq"><span class="lb2">' + TYN[q] + ' <span class="tw' + (W[q] && W[q].flat ? ' red">forata' : '">' + (wr[q] === wr[q] ? Math.round(wr[q]) + '%' : '–')) + '</span></span><b class="big" style="color:' + (tt[q] === tt[q] ? tcol(tt[q]) : '#fff') + '">' + (tt[q] === tt[q] ? Math.round(tt[q]) + '°' : '–') + '</b></div>').join(''));
  const aw = wr.filter(v => v === v), am = aw.length ? aw.reduce((a, b) => a + b, 0) / aw.length : NaN;
  LV.tyD.textContent = (s.compF || '') + (s.compR && s.compR !== s.compF ? ' / ' + s.compR : '') + (am === am ? ' · gomma rimasta ' + Math.round(am) + '%' : '');
}
function updStand(){
  const ord = order(), list = prefs.cls === 'all' ? ord : ord.filter(c => c.cls === prefs.cls);
  LV.sInfo.textContent = list.length + ' auto · giro ' + ((ord[0] ? ord[0].lap : 0) + 1) + ' del leader';
  LV.sBody.innerHTML = list.map((c, k) => {
    const C = CLS[c.cls], st = c.pit ? 'Ai box' : '';
    const gap = k === 0 ? 'In testa' : gapStr(list[0], c), iv = k === 0 ? '' : gapStr(list[k - 1], c);
    const T = RL.trend[c.id], rt = c.you ? '<span class="k">' + "pilota" + '</span>' : T ? '<span class="' + (Math.abs(T.lap) < .05 ? '' : T.lap > 0 ? 'grn' : 'red') + '">' + (T.lap > 0 ? '+' : '−') + nf(Math.abs(T.lap), 2) + '</span>' : '–';
    return '<tr class="' + (c.you ? 'you' : c.team ? 'tmc' : '') + '"><td class="m">' + (k + 1) + '</td><td class="ca"><div class="cn"><span class="cdot" style="background:' + C.col + '"></span><b>#' + esc(c.num) + '</b> ' + esc(c.drv) + '</div><small>' + esc(c.model) + '</small></td><td class="m r">' + (st ? '<span class="pitb">' + st + '</span>' : gap) + '</td><td class="m r hq">' + iv + '</td><td class="m r hq">' + lt(c.last) + '</td><td class="m r">' + rt + '</td><td class="m r hq2">' + (c.stops || 0) + '</td></tr>';
  }).join('');
}
function moveMap(){
  const T = R.T, s = MP.s;
  for (const c of R.cars){
    const g = MP.el[c.k]; if (!g) continue;
    let x, y;
    if (c.pit && c.x != null){ x = c.x * s + MP.ox; y = c.z * s + MP.oy; }
    else { const i = Math.floor(c.fi) % T.N, j = (i + 1) % T.N, f = c.fi - Math.floor(c.fi); x = (T.x[i] + (T.x[j] - T.x[i]) * f) * s + MP.ox; y = (T.z[i] + (T.z[j] - T.z[i]) * f) * s + MP.oy; }
    g.setAttribute('transform', 'translate(' + x.toFixed(1) + ',' + y.toFixed(1) + ')');
    g.classList.toggle('pit', !!c.pit);
  }
  if (MP.sec) MP.sec.forEach((p, k) => p.classList.toggle('y', !!(R.flag && (R.flag.all || R.flag.s === k))));
  ghostMap();
}
function updMapSide(){
  const c = R.you, T = R.T, N = T.N, s = R.s, ord = order(), fl = flagOf();
  LV.mFlag.textContent = fl === 'chk' ? 'Scacchi' : fl === 'yel' ? 'Gialla' : 'Verde';
  LV.mFlag.style.color = fl === 'yel' ? '#FFD60A' : fl === 'grn' ? '#30D158' : '#fff';
  const wet = s.rain > .05 ? 'pioggia ' + Math.round(s.rain * 100) + '%' : "asciutto";
  LV.mFlagT.textContent = (fl === 'yel' ? 'Bandiera gialla: rallenta, niente sorpassi' : fl === 'chk' ? 'Sessione finita' : 'Pista libera') + ' · ' + wet + ', aria ' + Math.round(s.ambient) + ' °C, asfalto ' + Math.round(s.trackTemp) + ' °C';
  const cpos = x => ord.filter(q => q.cls === x.cls).indexOf(x) + 1;
  const me = '<li class="me"><b>#' + esc(c.num) + ' ' + esc(c.drv) + '</b><small>' + CLS[c.cls].n + ' · P' + cpos(c) + ' di classe</small><span class="g">' + (c.pit ? 'box' : '0') + '</span></li>';
  if (c.pit){ LV.mNear.innerHTML = me; return; }
  const on = R.cars.filter(o => o !== c && !o.pit).map(o => { let d = ((o.fi - c.fi + N) % N) * T.ds; if (d > T.L / 2) d -= T.L; return {o, d}; });
  const v = Math.max(20, c.v || 0);
  const ah = on.filter(x => x.d > 0).sort((a, b) => a.d - b.d).slice(0, 2).reverse(), bh = on.filter(x => x.d <= 0).sort((a, b) => b.d - a.d).slice(0, 2);
  const row = x => { const o = x.o, C = CLS[o.cls]; return '<li><b><span class="cdot" style="background:' + C.col + '"></span>#' + esc(o.num) + ' ' + esc(o.drv) + '</b><small>' + C.n + ' · P' + cpos(o) + ' di classe' + (o.team ? ' · squadra' : '') + '</small><span class="g">' + (x.d > 0 ? '+' : '−') + nf(Math.abs(x.d) / v, 1) + ' s</span></li>'; };
  setH(LV.mNear, ah.map(row).join('') + me + bh.map(row).join(''));
}
function updTele(){
  const P = RL.ps, st = -(P.steer || 0), th = clamp(P.thr || 0, 0, 1), br = clamp(P.brk || 0, 0, 1);
  LV.iT.style.width = (th * 100).toFixed(0) + '%'; LV.iTv.textContent = Math.round(th * 100) + '%';
  LV.iB.style.width = (br * 100).toFixed(0) + '%'; LV.iBv.textContent = Math.round(br * 100) + '%';
  const w = Math.abs(st) * 50;
  LV.iS.style.cssText = st > 0 ? 'left:' + (50 - w).toFixed(1) + '%;width:' + w.toFixed(1) + '%' : 'left:50%;width:' + w.toFixed(1) + '%';
  LV.iSv.textContent = Math.abs(st) < .02 ? '0%' : Math.round(Math.abs(st) * 100) + '% ' + (st > 0 ? 'sx' : 'dx');
  LV.iV.textContent = Math.round(P.speed || 0); LV.iG.textContent = gearS(P.gear);
  const g = RL.g.length ? RL.g[RL.g.length - 1] : [0, 0], gm = RL.gm;
  setH(LV.gTxt, '<div><span class="k">In curva</span><b>' + nf(Math.abs(g[0]), 1) + ' G</b></div><div><span class="k">' + (g[1] < 0 ? 'In frenata' : 'In accelerazione') + '</span><b>' + nf(Math.abs(g[1]), 1) + ' G</b></div><div><span class="k">Max in curva nel giro</span><b>' + nf(gm.lat, 1) + ' G</b></div><div><span class="k">Max in frenata nel giro</span><b>' + nf(gm.brk, 1) + ' G</b></div>');
}
function drawG(){
  const bx = $('#gBox'), cv = $('#gCv'), W = bx.clientWidth; if (!W) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1), px = Math.round(W * dpr);
  if (cv.width !== px){ cv.width = px; cv.height = px; }
  const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, W);
  const cx = W / 2, cy = W / 2, R0 = W / 2 - 26, gm = 3.6, s = R0 / gm;
  x.strokeStyle = '#2C2D33'; x.lineWidth = 1; x.fillStyle = '#9AA1AB'; x.font = '14px Inter, sans-serif'; x.textAlign = 'left'; x.textBaseline = 'middle';
  for (let g = 1; g <= 3; g++){ x.beginPath(); x.arc(cx, cy, g * s, 0, Math.PI * 2); x.stroke(); x.fillText(g + ' G', cx + 4, cy - g * s + 10); }
  x.beginPath(); x.moveTo(cx - R0, cy); x.lineTo(cx + R0, cy); x.moveTo(cx, cy - R0); x.lineTo(cx, cy + R0); x.stroke();
  x.textAlign = 'center'; x.fillText('Frenata', cx, 11); x.fillText('Accelerazione', cx, W - 11);
  x.save(); x.translate(11, cy); x.rotate(-Math.PI / 2); x.fillText('Sinistra', 0, 0); x.restore();
  x.save(); x.translate(W - 11, cy); x.rotate(Math.PI / 2); x.fillText('Destra', 0, 0); x.restore();
  // destra a destra, frenata in alto
  const pt = q => [cx + clamp(q[0], -gm, gm) * s, cy + clamp(q[1], -gm, gm) * s], tr = RL.g;
  for (let k = 1; k < tr.length; k++){ const a = pt(tr[k - 1]), b = pt(tr[k]); x.strokeStyle = 'rgba(255,255,255,' + (k / tr.length * .75).toFixed(2) + ')'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke(); }
  const p = pt(tr[tr.length - 1] || [0, 0]);
  x.fillStyle = '#fff'; x.beginPath(); x.arc(p[0], p[1], 9, 0, Math.PI * 2); x.fill(); x.strokeStyle = '#000'; x.lineWidth = 3; x.stroke();
}
function renderRadio(){
  LV.rL.innerHTML = RL.msgs.slice(-14).reverse().map(m => '<li class="' + m.k + '"><span class="m">' + esc(m.t || '') + '</span><p>' + (m.k === 'radio' ? '<b class="rqi">' + 'Ingegnere' + (m.ok ? ' ✓' : ' …') + '</b> ' : '') + esc(m.tx) + '</p></li>').join('') || '<li class="info"><span class="m">–</span><p>Nessun messaggio.</p></li>';
}
function renderLaps(){
  const c = R.you, s = R.s, ve = veCar(s), all = sesLaps(), h = all.slice(-40).reverse(), cl = all.filter(cleanLap);
  LV.lpTitle.textContent = 'Giri di ' + (c.drv || '') + ' · ' + (s.model || s.car || '');
  LV.lTE.textContent = ve ? 'Energia' : 'Benzina';
  const best = cl.length ? Math.min(...cl.map(l => l.time)) : 0;
  const s3 = l => l.time > 0 && l.s1 > 0 && l.s2 > 0 ? l.time - l.s1 - l.s2 : 0;
  const sb = [Math.min(...cl.map(l => l.s1 || 1e9).concat([1e9])), Math.min(...cl.map(l => l.s2 || 1e9).concat([1e9])), Math.min(...cl.map(l => s3(l) || 1e9).concat([1e9]))];
  LV.lBody.innerHTML = h.map(l => {
    const nt = [l.pit ? 'Box' : '', l.invalid ? 'Non valido' : '', cleanLap(l) && l.time === best ? 'Migliore' : ''].filter(Boolean).join(', ');
    const ss = [l.s1, l.s2, s3(l)];
    return '<tr><td class="m">' + l.lap + '</td><td class="hm" style="white-space:nowrap">' + esc(c.drv) + '</td><td class="m r' + (cleanLap(l) && l.time === best ? ' pur' : '') + '">' + lt(l.time) + '</td><td class="m r">' + (cleanLap(l) && best ? sg(l.time - best) : '–') + '</td>' + ss.map((v, k) => '<td class="m r hm' + (cleanLap(l) && v > 0 && v <= sb[k] + 5e-4 ? ' grn' : '') + '">' + lt(v) + '</td>').join('') + '<td class="m r">' + (ve ? (l.ve > 0 ? nf(l.ve, 2) + '%' : '–') : (l.fuel > 0 ? nf(l.fuel, 2) + ' L' : '–')) + '</td><td>' + nt + '</td></tr>';
  }).join('') || '<tr><td colspan="9">Ancora nessun giro registrato in questa sessione.</td></tr>';
  const l5 = cl.slice(-5), mu = l5.length ? l5.reduce((a, l) => a + l.time, 0) / l5.length : 0;
  const sd = l5.length > 1 ? Math.sqrt(l5.reduce((a, l) => a + (l.time - mu) * (l.time - mu), 0) / l5.length) : 0;
  LV.lpSum.textContent = giri(all.length) + ' in questa sessione · ' + (s.stops || 0) + ((s.stops || 0) === 1 ? ' sosta' : ' soste');
  LV.lpK.innerHTML = [['Migliore', lt(best), ' pur'], ['Ultimo', lt(s.last), ''], ['Media ultimi ' + (l5.length || 5) + ' puliti', mu ? lt(mu) : '–', ''], ['Costanza', l5.length > 1 ? '± ' + nf(sd, 2) + ' s' : '–', '']].map(r => '<article class="tl"><span class="lb">' + r[0] + '</span><b class="big' + r[2] + '">' + r[1] + '</b></article>').join('');
}
// ---------- auto: gomme, danni, energia, motore ----------
const ZN = ['anteriore', 'anteriore sinistra', 'fiancata sinistra', 'posteriore sinistra', 'posteriore', 'posteriore destra', 'fiancata destra', 'anteriore destra'];
function drawAuto(){
  const c = R.you;
  $('#auSel').innerHTML = '<span class="chip" aria-pressed="true"><i style="background:' + CLS[c.cls].col + '"></i><span>#' + esc(c.num) + '<span class="hm"> ' + esc(c.model) + '</span> · ' + esc(c.drv) + '</span></span>';
  paintAuto(c);
}
const wheel = (s, k) => (s.wheels || [])[k] || {temp: [NaN, NaN, NaN], press: NaN, wear: NaN, brake: NaN};
const tAvg = w => w.temp ? (w.temp[0] + w.temp[1] + w.temp[2]) / 3 : NaN;
function coHtml(c, k, mode){
  const s = R.s, w = wheel(s, k), m = tAvg(w), left = k % 2 === 0, wr = w.wear;
  if (mode === 'dmg'){
    return '<div class="tn">' + TYN[k] + '</div><div class="tb2" style="color:' + (w.flat ? '#FF453A' : '#30D158') + '">' + (w.flat ? 'Forata' : 'OK') + '</div><div class="tk">' + (w.flat ? 'Gomma a terra: box' : 'Gomma integra') + '</div>';
  }
  const tz = w.temp || [m, m, m];
  let h = '<div class="tn">' + TYN[k] + ' · <b' + (wr < 45 ? ' class="yel"' : '') + '>' + (wr === wr ? Math.round(wr) + '%' : '–') + '</b></div><div class="tb2" style="color:' + (m === m ? tcol(m) : '#fff') + '">' + (m === m ? Math.round(m) + '°' : '–') + '</div>';
  h += '<div class="t3">' + (left ? [tz[0], tz[1], tz[2]] : [tz[2], tz[1], tz[0]]).map(t => '<i style="background:' + tcol(t) + '">' + Math.round(t) + '</i>').join('') + '</div>';
  h += '<div class="tk">' + (w.press === w.press ? Math.round(w.press) + ' kPa' : '') + (w.brake === w.brake ? '<br>Freno ' + Math.round(w.brake) + ' °C' : '') + '</div>';
  if (w.flat) h += '<div class="tk warn">Forata</div>';
  return h;
}
function paintCar(root, c, mode){
  if (!root) return;
  const key = c.k + '|' + R.rid + '|' + mode;
  if (root._k !== key){
    root.innerHTML = '<div class="cvg"><div class="co co0"></div><div class="co co1"></div><div class="co co2"></div><div class="co co3"></div><div class="csv">' + topSvg(c.cls, c.num, false, livOf(c), c.model) + '</div></div>';
    const svl = $('svg.tv', root);
    Object.assign(root, {_k: key, _z: $$('[data-z]', root), _t: $$('[data-t]', root), _to: $$('[data-to]', root), _w: $('[data-w]', root), _imp: $('[data-imp]', root), _co: $$('.co', root), _hw: +svl.dataset.hw, _hl: +svl.dataset.hl});
  }
  const s = R.s, dn = s.dents || [], dmg = mode === 'dmg';
  root._z.forEach(z => { const v = dmg ? dn[+z.dataset.z] || 0 : 0; z.setAttribute('fill', v >= 2 ? '#FF453A' : v === 1 ? '#FF9F0A' : 'transparent'); z.setAttribute('fill-opacity', v >= 2 ? '.7' : '.55'); });
  const w = root._w; w.setAttribute('fill', '#45484F'); w.setAttribute('stroke', 'none'); w.setAttribute('stroke-dasharray', '');
  root._t.forEach(r => { const k = +r.dataset.t, z = +r.dataset.s, wh = wheel(s, k), tz = wh.temp || [80, 80, 80]; r.setAttribute('fill', wh.flat ? '#5B1D1D' : dmg ? '#3A3C42' : tcol(z === 0 ? tz[k % 2 === 0 ? 0 : 2] : z === 1 ? tz[1] : tz[k % 2 === 0 ? 2 : 0])); });
  root._to.forEach(r => r.classList.toggle('fl', !!wheel(s, +r.dataset.to).flat));
  root._imp.style.display = 'none';
  root._co.forEach((el, k) => { el.innerHTML = coHtml(c, k, mode); });
}
function dmgHtml(){
  const s = R.s, dn = s.dents || [], tot = dn.reduce((a, b) => a + (b || 0), 0), ig = clamp(1 - tot / 16, 0, 1);
  const zs = dn.map((v, k) => v ? ZN[k] + (v >= 2 ? ', pesante' : ', leggero') : '').filter(Boolean), flat = (s.wheels || []).some(w => w.flat);
  const adv = !tot && !flat ? 'nessun danno, l\'auto è a posto.' : flat ? 'gomma forata: rientra ai box.' : dn.some(v => v >= 2) ? 'danni pesanti: valuta la riparazione alla prossima sosta.' : 'danni leggeri: di solito non conviene ripararli.';
  const igc = ig > .9 ? '#30D158' : ig > .7 ? '#FF9F0A' : '#FF453A';
  return '<div class="dint"><div class="dintn"><span class="lb">Integrità della carrozzeria</span><b style="color:' + igc + '">' + Math.round(ig * 100) + '%</b></div><div class="hbar"><i style="width:' + Math.round(ig * 100) + '%;background:' + igc + '"></i></div></div>' +
    '<div class="bx"><b>Consiglio dell\'ingegnere:</b> ' + adv + '</div>' +
    '<dl class="kv dkv">' + [['Zone colpite', zs.length ? zs.join('<br>') : 'nessuna'], ['Gomme', flat ? '<span class="warn2">forata</span>' : "integre"], ['Motore', s.overheat ? '<span class="warn2">surriscaldato</span>' : 'ok']].map(r => '<div><dt>' + r[0] + '</dt><dd>' + r[1] + '</dd></div>').join('') + '</dl>';
}
function impHtml(){
  const l = RL.msgs.filter(m => /urto|contatto|dann|forat/i.test(m.tx)).slice(-10).reverse();
  return l.length ? l.map(m => '<li><span class="m">' + esc(m.t || '') + '</span><p>' + esc(m.tx) + '</p></li>').join('') : '<li><span class="m">–</span><p>Nessun contatto segnalato.</p></li>';
}
function engHtml(){
  const s = R.s, C = CLS[R.you.cls];
  const bar = (v, a, b, ok, col) => '<div class="hbar"><i style="width:' + (clamp((v - a) / (b - a), 0, 1) * 100).toFixed(0) + '%;background:' + (col || (v > ok ? '#FF453A' : '#30D158')) + '"></i></div>';
  let h = '<div class="mrow"><span>Acqua</span><b>' + Math.round(s.water) + ' °C</b></div>' + bar(s.water, 60, 120, 105) + '<div class="mrow"><span>Olio</span><b>' + Math.round(s.oil) + ' °C</b></div>' + bar(s.oil, 70, 140, 125);
  if (s.soc > 0) h += '<h3 class="sub2">Ibrido</h3><div class="mrow"><span>Batteria</span><b>' + Math.round(s.soc) + '%</b></div>' + bar(s.soc / 100, 0, 1, 2, '#64D2FF');
  else if (!C.hy) h += '<p class="k" style="margin:14px 0 0">Le ' + C.n + ' non hanno il sistema ibrido.</p>';
  return h;
}
function elHtml(){
  const s = R.s, rows = [['Controllo trazione', s.tc, s.tcMax], ['Slittamento TC', s.tcSlip, 0], ['Taglio TC', s.tcCut, 0], ['ABS', s.abs, s.absMax], ['Mappa motore', s.map, s.mapMax], ['Migrazione freno', s.migration, 0], ['Barra antirollio ant.', s.arbF, 0], ['Barra antirollio post.', s.arbR, 0]];
  return '<div class="bbias"><span class="k">Ripartizione freni</span><b>' + (s.bias === s.bias ? nf(s.bias, 1) + '% ant.' : '–') + '</b></div><div class="elg">' + rows.map(r => '<div class="erow"><span>' + r[0] + '</span><span class="ev">' + (r[2] ? '<b>' + r[1] + '</b> su ' + r[2] : r[1] != null && r[1] === r[1] ? '<b>' + r[1] + '</b>' : 'non c\'è') + '</span>' + (r[2] ? '<span class="pips" style="--n:' + r[2] + '">' + Array.from({length: r[2]}, (_, k) => '<i' + (k < r[1] ? ' class="on"' : '') + '></i>').join('') + '</span>' : '') + '</div>').join('') + '</div>';
}
function brHtml(){
  const s = R.s;
  return '<table class="tb"><thead><tr><th></th><th class="r">Freno</th><th class="r">Pressione</th><th class="r">Gomma</th></tr></thead><tbody>' + [0, 1, 2, 3].map(k => { const w = wheel(s, k); return '<tr><td style="white-space:nowrap">' + TYN[k] + '</td><td class="m r">' + (w.brake === w.brake ? Math.round(w.brake) + '°' : '–') + '</td><td class="m r">' + (w.press === w.press ? Math.round(w.press) + ' kPa' : '–') + '</td><td class="m r">' + (w.wear === w.wear ? Math.round(w.wear) + '%' : '–') + '</td></tr>'; }).join('') + '</tbody></table>';
}
function paintEnergy(){
  const s = R.s, E = energyNow(s), S = E.S;
  const ring = (id, f) => { $('#' + id).style.strokeDashoffset = (314.16 * (1 - clamp(f, 0, 1))).toFixed(1); };
  ring('aRE', E.frac); $('#aVE').textContent = E.ve ? Math.round(s.ve) + '%' : nf(s.fuel, 1) + ' L'; $('#aLE').textContent = E.ve ? 'Energia virtuale' : 'Carburante';
  if (E.ve){ ring('aRF', s.fuelCap > 0 ? s.fuel / s.fuelCap : 0); $('#aVF').textContent = Math.round(s.fuel) + ' L'; $('#aLF').textContent = 'Carburante'; }
  else { ring('aRF', s.soc > 0 ? s.soc / 100 : 0); $('#aVF').textContent = s.soc > 0 ? Math.round(s.soc) + '%' : '–'; $('#aLF').textContent = 'Batteria'; }
  $('#aStint').textContent = 'Soste fatte: ' + (s.stops || 0);
  const rows = [['Consumo medio, ultimi giri', E.per > 0 ? (E.ve ? nf(E.per, 2) + '% al giro' : nf(E.per, 2) + ' L al giro') : '–'], ['Giri con quello che resta', E.lapsE === E.lapsE ? nf(E.lapsE, 1) : '–'], ['Giri alla fine, circa', S.lapsToGo > 0 ? String(Math.round(S.lapsToGo)) : '–'], ['Soste ancora da fare', S.stops != null ? String(S.stops) : '–']];
  if (E.ve) rows.push(['Carburante nel serbatoio', nf(s.fuel, 1) + ' L']);
  $('#aKv').innerHTML = rows.map(r => '<div><dt>' + r[0] + '</dt><dd>' + r[1] + '</dd></div>').join('');
  $('#aBox').textContent = S.pitLap ? 'Giro ' + S.pitLap : S.lapsToGo > 0 && E.lapsE >= S.lapsToGo ? 'Non serve' : '–';
  $('#aNext').innerHTML = R.done ? 'Sessione finita.' : S.pitLap ? '<b>' + (S.pitLap <= s.lap + 1 ? 'Rientra a fine giro.' : 'Tra ' + (S.pitLap - s.lap - 1) + ' giri.') + '</b> ' + (S.fuelToAdd > 0 ? 'Da aggiungere circa ' + nf(S.fuelToAdd, 1) + ' L per arrivare alla fine.' : '') : S.lapsToGo > 0 && E.lapsE >= S.lapsToGo ? 'Con quello che hai arrivi alla fine.' : 'Servono un paio di giri completi per i calcoli.';
}
function paintAuto(c){
  const s = R.s;
  if (tab === 'gomme'){
    $('#auSub').textContent = '#' + c.num + ' ' + c.model + ' · ' + c.drv + (s.inPits ? ' · ai box' : '');
    $('#auCmp').textContent = (s.compF || '–') + (s.compR && s.compR !== s.compF ? ' / ' + s.compR : '');
    paintCar($('#auCar'), c, 'big');
    const ws = [0, 1, 2, 3].map(k => wheel(s, k).wear).filter(v => v === v), aw = ws.length ? ws.reduce((a, b) => a + b, 0) / ws.length : NaN, ty = $('#tyAvg');
    ty.textContent = aw === aw ? Math.round(aw) + '%' : '–'; ty.style.color = aw > 60 ? '#fff' : aw > 40 ? '#FFD60A' : '#FF453A';
    const S = s.strategy || {};
    $('#tyAge').textContent = S.wearPerLap && S.wearPerLap.length ? 'Usura al giro ' + S.wearPerLap.map(v => nf(v, 1)).join(' · ') + '%' : 'Usura al giro: serve un giro completo';
    $('#auBr').innerHTML = brHtml();
  } else if (tab === 'danni'){
    const dn = s.dents || [], flat = (s.wheels || []).some(w => w.flat), st = !dn.some(Boolean) && !flat ? ['ok', 'Nessun danno'] : dn.some(v => v >= 2) || flat ? ['hv', 'Danni pesanti'] : ['lt', 'Danni leggeri'], el = $('#auStat');
    el.className = 'dstat ' + st[0]; el.textContent = st[1];
    paintCar($('#dmCar'), c, 'dmg');
    $('#auDmg').innerHTML = dmgHtml(); $('#auImp').innerHTML = impHtml();
  } else if (tab === 'energia') paintEnergy();
  else if (tab === 'motore'){ $('#auEng').innerHTML = engHtml(); $('#auEl').innerHTML = elHtml(); }
}
// ---------- volante, pedali e classifica ----------
function vCar(){ return R.you; }
function vDraw(){
  const x = vCanvas(), s = R.s, P = RL.ps, c = R.you, inP = !!s.inPits;
  const W = 800, H = 512;
  const F = (w, sz) => { x.font = w + ' ' + sz + 'px "Barlow Condensed", "Arial Narrow", Arial, sans-serif'; };
  const box = (bx, by, bw, bh, lab, val, col, bg, vs) => {
    x.fillStyle = bg || '#10141a'; x.fillRect(bx, by, bw, bh); if (!bg){ x.strokeStyle = '#2b333e'; x.lineWidth = 2; x.strokeRect(bx + 1, by + 1, bw - 2, bh - 2); }
    F(600, 25); x.fillStyle = bg ? 'rgba(0,0,0,.72)' : '#9aa7b6'; x.textAlign = 'left'; x.textBaseline = 'top'; x.fillText(lab, bx + 9, by + 6, bw - 16);
    F(700, vs || Math.min(50, bh - 30)); x.fillStyle = col || '#fff'; x.textAlign = 'right'; x.textBaseline = 'alphabetic'; x.fillText(val, bx + bw - 9, by + bh - 10, bw - 14);
  };
  x.fillStyle = '#04060a'; x.fillRect(0, 0, W, H);
  const q = v => v === v && v != null ? String(v) : '–';
  [['TC', s.tc], ['TAGLIO', s.tcCut], ['ABS', s.absMax ? s.abs : '–'], ['MAPPA', s.map], ['FRENI', s.bias === s.bias ? nf(s.bias, 1) : '–'], ['MIG', s.migration]].forEach((r, k) => box(6 + k * 132, 6, 126, 80, r[0], q(r[1]), '#fff', null, 48));
  ['AS', 'AD', 'PS', 'PD'].forEach((n, k) => { const w = wheel(s, k), t = tAvg(w), bx = 6 + (k % 2) * 130, by = 94 + Math.floor(k / 2) * 106; box(bx, by, 124, 100, n + ' ' + (w.press === w.press ? Math.round(w.press) : ''), t === t ? Math.round(t) + '°' : '–', t === t ? tcol(t) : '#fff', null, 52); });
  const E = energyNow(s);
  box(6, 306, 254, 98, E.ve ? 'ENERGIA' : 'BENZINA', (E.ve ? Math.round(s.ve) + '%' : Math.round(s.fuel) + ' L') + (E.lapsE === E.lapsE ? '  ' + nf(E.lapsE, 1) + ' g' : ''), E.frac > .3 ? '#fff' : E.frac > .12 ? '#FFD60A' : '#FF453A', null, 48);
  x.fillStyle = inP ? '#0A84FF' : '#f4f6f8'; x.fillRect(268, 94, 264, 216);
  F(700, 220); x.fillStyle = inP ? '#fff' : '#000'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillText(gearS(P.gear), 400, 280);
  box(268, 316, 264, 88, 'KM/H', String(Math.round(P.speed || 0)), '#fff', null, 58);
  const dl = s.best > 0 && !inP && P.delta === P.delta ? P.delta : null;
  box(540, 94, 254, 112, 'DELTA', dl == null ? '–' : sg(dl, 2), dl == null ? '#fff' : dl < 0 ? '#30D158' : '#FF453A', null, 66);
  box(540, 212, 254, 94, 'ULTIMO', lt(s.last), '#fff', null, 46);
  box(540, 312, 254, 92, 'MIGLIORE', lt(s.best), '#BF5AF2', null, 46);
  const oc = order().filter(o => o.cls === c.cls), pos = oc.indexOf(c);
  box(6, 412, 300, 94, 'GIRO ' + (s.lap + 1), R.done ? 'FINE' : lt(lapNow(s)), '#fff', null, 56);
  box(312, 412, 170, 94, 'POS', 'P' + (pos + 1), '#fff', null, 56);
  const ah = oc[pos - 1], S = s.strategy || {};
  let msg = ['DAVANTI', ah ? (gapLaps(ah, c) >= 1 ? '+' + gapLaps(ah, c) + (gapLaps(ah, c) === 1 ? ' GIRO' : ' GIRI') : '+' + nf(Math.max(0, gapSec(ah, c)), 1) + ' s') : 'IN TESTA', '#fff', null];
  if (s.limiter || inP) msg = ['BOX', 'LIMITATORE', '#fff', '#0A84FF'];
  else if (R.done) msg = ['SESSIONE', 'FINITA', '#000', '#f4f6f8'];
  else if (R.flag) msg = ['BANDIERA', 'GIALLA', '#000', '#FFD60A'];
  else if (s.lapInvalid) msg = ['GIRO', 'NON VALIDO', '#fff', '#FF453A'];
  else if (S.pitLap && S.pitLap <= s.lap + 1) msg = [E.ve ? 'ENERGIA' : 'BENZINA', 'BOX ADESSO', '#fff', '#FF453A'];
  box(488, 412, 306, 94, msg[0], msg[1], msg[2], msg[3], 50);
  if (VW.tex) VW.tex.needsUpdate = true;
}
function wLeds(c, now){
  const s = R.s, f = s.maxRpm > 0 ? clamp(((RL.ps.rpm || 0) - s.maxRpm * .55) / (s.maxRpm * .45), 0, 1) : 0, on = Math.round(f * 10), blink = s.limiter ? (Math.floor(now / 140) % 2 ? 2 : 1) : f > .97 ? (Math.floor(now / 70) % 2 ? 2 : 1) : 0;
  const col = k => blink === 1 ? '#0A84FF' : blink === 2 ? '#15171b' : k < on ? (k < 3 ? '#30D158' : k < 7 ? '#FF453A' : '#0A84FF') : '#1d1f23';
  const key = on + '|' + blink; if (key === WH.ledKey) return; WH.ledKey = key;
  if (WH.ledCtx){ const x = WH.ledCtx; x.fillStyle = '#08090b'; x.fillRect(0, 0, 512, 64); for (let k = 0; k < 10; k++){ x.beginPath(); x.arc(28 + k * 50.6, 32, 19, 0, Math.PI * 2); x.fillStyle = col(k); x.fill(); } WH.ledTex.needsUpdate = true; }
  WH.leds.forEach((m, k) => m.material.color.set(col(k)).convertSRGBToLinear());
}
function frameWheel(dt, now){
  if (!WH.ready || !WH.grp || !R) return;
  const st = -(RL.ps.steer || 0);
  const kk = 1 - Math.exp(-dt * 10), kv = 1 - Math.exp(-dt * 7);
  WH.ang += (st * 4.712 - WH.ang) * kk; WH.yaw += (WH.yawT - WH.yaw) * kv; WH.pitch += (WH.pitchT - WH.pitch) * kv;
  WH.grp.rotation.set(0, 0, WH.ang);
  const cam = WH.cam, a = cam.aspect || 1, hv = Math.tan(cam.fov * Math.PI / 360), dd = Math.max(WH.R / (hv * .96), .5 / (hv * a * .9)), pt = .1 + WH.pitch;
  cam.position.set(Math.sin(WH.yaw) * Math.cos(pt) * dd, Math.sin(pt) * dd, Math.cos(WH.yaw) * Math.cos(pt) * dd); cam.lookAt(0, 0, 0);
  wLeds(R.you, now);
  WH.rd.render(WH.sc, cam);
}
function updVInputs(){
  const s = R.s, P = RL.ps, th = clamp(P.thr || 0, 0, 1), br = clamp(P.brk || 0, 0, 1), st = -(P.steer || 0);
  $('#vpT').style.height = (th * 100).toFixed(1) + '%'; $('#vpTv').textContent = Math.round(th * 100) + '%';
  $('#vpB').style.height = (br * 100).toFixed(1) + '%'; $('#vpBv').textContent = Math.round(br * 100) + '%';
  const w = Math.abs(st) * 50; $('#vSt').style.cssText = st > 0 ? 'left:' + (50 - w).toFixed(1) + '%;width:' + w.toFixed(1) + '%' : 'left:50%;width:' + w.toFixed(1) + '%';
  $('#vStv').textContent = Math.abs(st) < .02 ? '0%' : Math.round(Math.abs(st) * 100) + '% ' + (st > 0 ? 'sx' : 'dx');
  const eb = $('#vErr');
  if (s.tcOn || s.absOn){ eb.hidden = false; eb.textContent = s.absOn ? 'ABS' : 'TC'; eb.style.background = s.absOn ? '#FF9F0A' : '#FFD60A'; } else eb.hidden = true;
}
function updVHud(){
  const c = R.you, s = R.s, C = CLS[c.cls], oc = order().filter(o => o.cls === c.cls);
  setH($('#h4Car'), '<b>#' + esc(c.num) + ' ' + esc(c.model) + '</b><span>' + esc(c.drv) + ' · P' + (oc.indexOf(c) + 1) + ' ' + C.n + '</span><span class="m">' + (s.inPits ? 'Ai box' : Math.round(RL.ps.speed || 0) + ' km/h · marcia ' + gearS(RL.ps.gear)) + '</span>');
}
function standRows(list, me, max){
  let rows = list.map((c, k) => ({c, k}));
  if (max && rows.length > max){ const mi = list.indexOf(me), a = clamp(mi - Math.floor(max / 2), 0, rows.length - max); rows = rows.filter(r => r.k < 3 || (r.k >= a + 3 && r.k < a + max)); }
  let prev = -1;
  return rows.map(({c, k}) => {
    const C = CLS[c.cls], gap = k === 0 ? 'In testa' : gapStr(list[k - 1], c), sep = prev >= 0 && k > prev + 1 ? ' sep' : ''; prev = k;
    return '<li class="' + (c === me ? 'me' : c.team ? 'tm' : '') + sep + '"><span class="m">' + (k + 1) + '</span><span class="nm"><i style="background:' + C.col + '"></i><b>#' + esc(c.num) + '</b> ' + esc(c.drv) + '</span><span class="m g">' + (c.pit ? 'box' : gap) + '</span><span class="m l">' + lt(c.last) + '</span></li>';
  }).join('');
}
// ---------- 3D: auto vere sulla pista disegnata dal gioco ----------
function placeCar(c){
  const m = c.m3, T = R.T, N = T.N;
  const i = Math.floor(c.fi) % N, j = (i + 1) % N, f = c.fi - Math.floor(c.fi), k2 = (i + 2) % N;
  if (c.pit && c.x != null){ m.position.set(c.x, 0, c.z); m.rotation.y = Math.atan2(-T.tz[i], T.tx[i]); return; }
  m.position.set(T.x[i] + (T.x[j] - T.x[i]) * f + T.nx[i] * c.lat, 0, T.z[i] + (T.z[j] - T.z[i]) * f + T.nz[i] * c.lat);
  m.rotation.y = Math.atan2(-(T.z[k2] - T.z[i]), T.x[k2] - T.x[i]);
}
function upd3DHud(){
  const G = G3; if (!G || !R) return;
  const h = $('#h3Car');
  if (G.cmp.on){ h.innerHTML = '<b>Confronto traiettorie</b><span><span class="lA">A</span> e <span class="lB">B</span> partono insieme dal traguardo</span>'; return; }
  const c = R.cars[G.focus] || R.you, C = CLS[c.cls], oc = order().filter(o => o.cls === c.cls);
  setH(h, '<b>#' + esc(c.num) + ' ' + esc(c.model) + '</b><span>' + esc(c.drv) + ' · P' + (oc.indexOf(c) + 1) + ' ' + C.n + '</span><span class="m">' + (c.pit ? 'Ai box' : Math.round(c.you ? RL.ps.speed || 0 : c.v * 3.6) + ' km/h' + (c.you ? ' · marcia ' + gearS(RL.ps.gear) + ' · ' + lt(lapNow(R.s)) : '')) + '</span>');
}
function updCList(){
  const G = G3, el = $('#cList'); if (!el || !R) return;
  const ord = order(), f = G ? G.focus : R.you.k;
  setH(el, ord.map((c, k) => '<button type="button" data-k="' + c.k + '" aria-pressed="' + (c.k === f) + '"><span class="m">P' + (k + 1) + '</span><span><span class="cn"><span class="cdot" style="background:' + CLS[c.cls].col + '"></span><b>#' + esc(c.num) + '</b> ' + esc(c.drv) + '</span><small>' + esc(c.model) + '</small></span><span class="m">' + (c.pit ? 'box' : k ? gapStr(ord[0], c) : '') + '</span></button>').join(''));
}
// la linea colorata: il giro vero più recente del pilota (velocità o pedali)
function buildLine3D(){
  const G = G3, T = R.T;
  if (G.line){ G.grp.remove(G.line); G.line.geometry.dispose(); G.line = null; }
  const lg = $('#lyLeg');
  if (!prefs.line || G.cmp.on){ lg.innerHTML = ''; return; }
  const c = R.cars[G.focus] || R.you, lap = c.you ? lastLapT() : null, p = lap ? lapProf(lap, () => { if (G3 && view === 'traiettorie') buildLine3D(); }) : null;
  if (!p){ lg.innerHTML = '<span class="k">' + (c.you ? 'La linea compare dopo il primo giro completo.' : 'La linea c\'è solo per i piloti collegati con il programma.') + '</span>'; return; }
  const N = T.N, idx = [];
  for (let i = 0; i <= N; i++) idx.push(i % N);
  const g = rib(T, idx, .065, i => p.n[i] - .24, i => p.n[i] + .24, 8);
  let v0 = 1e9, v1 = 0; for (let i = 0; i < N; i++){ v0 = Math.min(v0, p.v[i]); v1 = Math.max(v1, p.v[i]); }
  const ramp = RAMP.map(h => new THREE.Color(h)), cc = new THREE.Color(), cols = new Float32Array((N + 1) * 6);
  for (let k = 0; k <= N; k++){
    const i = k % N;
    if (prefs.col === 'ped') cc.set(p.brk[i] > .04 ? 0xFF453A : p.thr[i] > .9 ? 0x30D158 : 0xFFD60A);
    else { const f = clamp((p.v[i] - v0) / Math.max(1, v1 - v0), 0, 1) * 4, j = Math.min(3, Math.floor(f)); cc.copy(ramp[j]).lerp(ramp[j + 1], f - j); }
    cols.set([cc.r, cc.g, cc.b, cc.r, cc.g, cc.b], k * 6);
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  G.line = new THREE.Mesh(g, mats().line); G.grp.add(G.line);
  lg.innerHTML = (prefs.col === 'ped' ? '<div class="gradl" style="justify-content:flex-start;gap:14px"><span><i class="cdot" style="background:#30D158"></i>gas pieno</span><span><i class="cdot" style="background:#FFD60A"></i>parziale</span><span><i class="cdot" style="background:#FF453A"></i>freno</span></div>' : '<div class="grad" style="background:linear-gradient(90deg,' + RAMP.join(',') + ')"></div><div class="gradl"><span>' + Math.round(v0 * 3.6) + ' km/h</span><span>' + Math.round(v1 * 3.6) + ' km/h</span></div>') + '<span class="k">Giro ' + lap.lap + ' · ' + lt(lap.time) + '</span>';
}
// ---------- analisi dei giri veri: grafici, curve, settori e micro errori ----------
const AN = {a: '', b: '', opts: [], cache: {}, d: null, cur: -1};
const lapById = id => RL.laps.find(l => 'L' + l.id === id);
// i giri da confrontare: quelli del pilota guardato (con la traccia) e il migliore di ogni altro pilota che si può vedere
function lapOpts(){
  const o = [], me = TM.drv.find(d => d.id === RL.pid), myName = me ? me.name : R.you.drv, trk = R.s.track, t0 = Date.now() - (R.s.et || 0) * 1000 - 90000;
  const when = l => l.ts >= t0 ? '' : ' · ' + tmAgo(l.ts);
  const ls = lapsHere().filter(l => l.has_trace), cl = ls.filter(cleanLap);
  const best = cl.length ? cl.reduce((a, b) => b.time < a.time ? b : a) : null, grp = myName + ' · ' + trk;
  if (best) o.push({id: 'L' + best.id, grp, label: 'Migliore · ' + lt(best.time) + ' (giro ' + best.lap + when(best) + ')', lap: best, drv: myName, sh: 'giro ' + best.lap});
  ls.slice(-15).reverse().forEach(l => { if (l !== best) o.push({id: 'L' + l.id, grp, label: 'Giro ' + l.lap + ' · ' + lt(l.time) + (l.pit ? ' · box' : l.invalid ? ' · non valido' : '') + when(l), lap: l, drv: myName, sh: 'giro ' + l.lap}); });
  for (const d of TM.drv){
    if (d.id === RL.pid) continue;
    const cs = (SQ.laps[d.id] || []).filter(l => l.has_trace && l.track === trk && cleanLap(l));
    if (!cs.length) continue;
    const b = cs.reduce((a, x) => x.time < a.time ? x : a);
    o.push({id: 'L' + b.id, grp: 'Altri piloti · ' + trk, label: d.name + ', migliore · ' + lt(b.time) + ' · ' + carModel(b.car), lap: b, drv: d.name, sh: d.name});
  }
  return o;
}
function getLap(id){
  const o = AN.opts.find(x => x.id === id); if (!o) return null;
  const p = lapProf(o.lap, () => { if (R && view === 'analisi') drawAnalisi(); if (R && G3 && G3.cmp.on) setCmp(true); });
  return p ? {p, pace: 1, T: p.T, cls: mapCls(o.lap.cls), drv: o.drv, sh: o.sh, label: o.label, lap: o.lap} : null;
}
function anaPrep(){
  AN.opts = lapOpts();
  const has = id => AN.opts.some(o => o.id === id);
  if (!has(AN.a)) AN.a = (AN.opts[0] || {}).id || '';
  if (!has(AN.b) || AN.b === AN.a){ const ob = AN.opts.find(o => o.id !== AN.a); AN.b = ob ? ob.id : ''; }
  const html = sel => { const groups = []; AN.opts.forEach(o => { let g = groups.find(x => x.n === o.grp); if (!g) groups.push(g = {n: o.grp, o: []}); g.o.push(o); }); return groups.map(g => '<optgroup label="' + esc(g.n) + '">' + g.o.map(o => '<option value="' + esc(o.id) + '"' + (o.id === sel ? ' selected' : '') + '>' + esc(o.label) + '</option>').join('') + '</optgroup>').join(''); };
  $('#aA').innerHTML = html(AN.a); $('#aB').innerHTML = html(AN.b); $('#c3A').innerHTML = html(AN.a); $('#c3B').innerHTML = html(AN.b);
}
function drawAnalisi(){
  if (!R) return;
  anaPrep();
  const A = getLap(AN.a), B = getLap(AN.b), T = R.T;
  $('#aSub').textContent = R.s.track + ' · ' + CLS[R.you.cls].n + ' · ' + nf(T.L / 1000, 2) + ' km, ' + T.corners.length + ' curve';
  if (!A || !B){
    AN.d = null; ['#aKpi', '#aSec', '#aCor'].forEach(q => { $(q).innerHTML = ''; }); ['chD', 'chV', 'chT', 'chB', 'chG'].forEach(q => { const v = $('#' + q + ' svg'); v.innerHTML = ''; v._m = null; $('#rd' + q.slice(2)).textContent = ''; }); $('#aMap').innerHTML = '';
    $('#aFind').textContent = $('#aFind2').textContent = AN.opts.length < 2 ? 'Servono almeno due giri completi con la traccia, su questa pista: arrivano da soli mentre il pilota gira.' : 'Carico i giri…';
    return;
  }
  const N = T.N, st = 2, n = Math.floor(N / st) + 1, d = {n, st, x: new Float32Array(n), dl: new Float32Array(n), vA: new Float32Array(n), vB: new Float32Array(n), tA: new Float32Array(n), tB: new Float32Array(n), bA: new Float32Array(n), bB: new Float32Array(n), gA: new Float32Array(n), gB: new Float32Array(n), A, B};
  for (let k = 0; k < n; k++){
    const i = Math.min(N, k * st), j = i % N;
    d.x[k] = i * T.ds; d.dl[k] = B.p.t[i] - A.p.t[i];
    d.vA[k] = A.p.v[j] * 3.6; d.vB[k] = B.p.v[j] * 3.6;
    d.tA[k] = A.p.thr[j] * 100; d.tB[k] = B.p.thr[j] * 100; d.bA[k] = A.p.brk[j] * 100; d.bB[k] = B.p.brk[j] * 100; d.gA[k] = A.p.gear[j]; d.gB[k] = B.p.gear[j];
  }
  AN.d = d;
  const cor = T.corners.map(c => {
    const a = Math.round(c.apex / st), k0 = Math.max(0, a - 20), k1 = Math.min(n - 1, a + 12);
    let mA = 1e9, mB = 1e9; for (let k = Math.max(0, a - 4); k <= Math.min(n - 1, a + 4); k++){ mA = Math.min(mA, d.vA[k]); mB = Math.min(mB, d.vB[k]); }
    const bp = arr => { for (let k = a; k > Math.max(1, a - 40); k--) if (arr[k] > 5 && arr[k - 1] <= 5) return (a - k) * st * T.ds || null; return null; };
    return {c, dt: d.dl[k1] - d.dl[k0], mA, mB, pA: bp(d.bA), pB: bp(d.bB)};
  });
  const tot = d.dl[n - 1], bFast = tot < 0, nameA = 'A (' + A.sh + ')', nameB = 'B (' + B.sh + ')';
  const key = cor.slice().sort((x, y) => bFast ? x.dt - y.dt : y.dt - x.dt)[0];
  let tx = (bFast ? nameB : nameA) + ' è più veloce di ' + nf(Math.abs(tot), 3) + ' secondi.';
  if (key && Math.abs(key.dt) > .005){
    const w = bFast ? 'B' : 'A', why = [];
    const late = bFast ? (key.pA != null && key.pB != null ? key.pA - key.pB : 0) : (key.pA != null && key.pB != null ? key.pB - key.pA : 0);
    if (late > 3) why.push('frena ' + Math.round(late) + ' m più tardi');
    const dv = bFast ? key.mB - key.mA : key.mA - key.mB;
    if (dv > 1) why.push('porta ' + Math.round(dv) + ' km/h in più a centro curva');
    tx += ' La differenza più grande è in curva ' + key.c.n + ': ' + w + ' guadagna ' + nf(Math.abs(key.dt), 3) + ' s' + (why.length ? ' (' + why.join(' e ') + ')' : '') + '.';
  }
  $('#aFind').textContent = tx; $('#aFind2').textContent = tx;
  $('#aKpi').innerHTML = '<div class="kpi"><span class="k lA">Giro A</span><b>' + lt(A.T) + '</b></div><div class="kpi"><span class="k lB">Giro B</span><b>' + lt(B.T) + '</b></div><div class="kpi"><span class="k">Differenza B − A</span><b>' + sg(B.T - A.T) + '</b></div>';
  const secs = L => [L.p.tS[0], L.p.tS[1] - L.p.tS[0], L.T - L.p.tS[1]], sa = secs(A), sb = secs(B);
  $('#aSec').innerHTML = [0, 1, 2].map(k => { const dd = sb[k] - sa[k], bf = dd < 0; return '<article class="tl sct"><span class="lb">Settore ' + (k + 1) + '</span><b class="' + (bf ? 'lB' : 'lA') + '">' + sg(dd) + '</b><span class="lb2">' + (Math.abs(dd) < 5e-4 ? 'Uguali' : (bf ? 'B' : 'A') + ' più veloce') + '</span><div class="sab"><div><span class="lA">A</span><b>' + lt(sa[k]) + '</b></div><div><span class="lB">B</span><b>' + lt(sb[k]) + '</b></div></div></article>'; }).join('');
  const hot = cor.slice().sort((x, y) => Math.abs(y.dt) - Math.abs(x.dt)).slice(0, 3);
  $('#aCor').innerHTML = '<thead><tr><th>Curva</th><th class="r">Vel. minima A</th><th class="r">Vel. minima B</th><th class="r hm">Frenata A</th><th class="r hm">Frenata B</th><th class="r">Tempo B − A</th></tr></thead><tbody>' + cor.map(o => '<tr class="' + (hot.includes(o) ? 'hot' : '') + '"><td>Curva ' + o.c.n + ' <span class="k">' + (o.c.dir > 0 ? 'sinistra' : 'destra') + '</span></td><td class="m r">' + Math.round(o.mA) + '</td><td class="m r">' + Math.round(o.mB) + '</td><td class="m r hm">' + (o.pA != null ? Math.round(o.pA) + ' m' : '–') + '</td><td class="m r hm">' + (o.pB != null ? Math.round(o.pB) + ' m' : '–') + '</td><td class="m r ' + (o.dt < 0 ? 'lB' : 'lA') + '">' + sg(o.dt) + '</td></tr>').join('') + '</tbody>';
  drawCharts(); drawAMap(); setCur(AN.cur >= 0 && AN.cur < n ? AN.cur : Math.round(n * .3));
}
// ---------- micro errori: ogni giro confrontato con il migliore, curva per curva ----------
const ERRT = {
  lock: {n: 'Bloccaggio', s: 'FRENO', b: 'BLOCCAGGIO', c: '#FF453A', w: 'Freno al massimo e velocità che crolla: le ruote davanti si bloccano.', fix: 'Premi forte ma rilascia un poco appena senti il bloccaggio.'},
  late: {n: 'Frenata lunga', s: 'FRENO', b: 'TROPPO TARDI', c: '#FF9F0A', w: 'Frenata più tardi del tuo giro migliore: l\'auto allarga e esci più piano.', fix: 'Anticipa la frenata di qualche metro: esci più forte.'},
  early: {n: 'Frenata presto', s: 'FRENO', b: 'TROPPO PRESTO', c: '#0A84FF', w: 'Frenata prima del tuo giro migliore: perdi velocità sul rettilineo.', fix: 'Prova a frenare qualche metro più avanti, come nel giro migliore.'},
  spin: {n: 'Pattinamento', s: 'GAS', b: 'PATTINA', c: '#FFD60A', w: 'Gas aperto ma l\'auto accelera meno del giro migliore: le ruote dietro pattinano.', fix: 'Apri il gas più dolce finché lo sterzo non torna dritto.'},
  lift: {n: 'Gas alzato', s: 'GAS', b: 'ALZATO', c: '#64D2FF', w: 'Piede alzato dove nel giro migliore tenevi il gas: l\'auto perde velocità.', fix: 'Tieni un filo di gas costante fino all\'apice.'},
  steer: {n: 'Troppo sterzo', s: 'STERZO', b: 'SOTTOSTERZO', c: '#BF5AF2', w: 'Più sterzo del giro migliore e meno velocità a centro curva: le gomme davanti scivolano.', fix: 'Entra un poco più piano e gira meno il volante.'}
};
const ERRK = ['lock', 'late', 'early', 'spin', 'lift', 'steer'];
// gli errori di un giro rispetto al giro di riferimento
function findErrs(T, P, ref){
  const N = T.N, ix = i => ((i % N) + N) % N, out = [];
  T.corners.forEach((c, ci) => {
    if (c.r > 900) return;
    const ap = c.apex, a = ap - 45, b = ap + 25;
    const loss = (P.t[ix(b)] - P.t[ix(a)] + (ix(b) < ix(a) ? P.T : 0)) - (ref.t[ix(b)] - ref.t[ix(a)] + (ix(b) < ix(a) ? ref.T : 0));
    if (!(loss > .06)) return;
    const bp = Q => { for (let d = -60; d <= 0; d++) if (Q.brk[ix(ap + d)] > .2) return d; return null; };
    let mv = 1e9, mr = 1e9, sp = 0, sr = 0, thMin = 1, trMin = 1, bMax = 0;
    for (let d = -6; d <= 6; d++){ mv = Math.min(mv, P.v[ix(ap + d)]); mr = Math.min(mr, ref.v[ix(ap + d)]); }
    for (let d = -20; d <= 10; d++){ sp = Math.max(sp, Math.abs(P.str[ix(ap + d)] || 0)); sr = Math.max(sr, Math.abs(ref.str[ix(ap + d)] || 0)); }
    for (let d = -8; d <= 4; d++){ thMin = Math.min(thMin, P.thr[ix(ap + d)]); trMin = Math.min(trMin, ref.thr[ix(ap + d)]); }
    for (let d = -40; d <= 0; d++) bMax = Math.max(bMax, P.brk[ix(ap + d)]);
    const ex = P.v[ix(ap + 22)] - P.v[ix(ap + 4)], er = ref.v[ix(ap + 22)] - ref.v[ix(ap + 4)];
    let thE = 0, trE = 0; for (let d = 4; d <= 22; d++){ thE += P.thr[ix(ap + d)]; trE += ref.thr[ix(ap + d)]; }
    const bpP = bp(P), bpR = bp(ref);
    let k;
    if (bpP != null && bpR != null && bpP - bpR >= 4 && mv < mr - 1) k = 'late';
    else if (bpP != null && bpR != null && bpR - bpP >= 6) k = 'early';
    else if (bMax > .97 && mv < mr - 3) k = 'lock';
    else if (trMin > .35 && thMin < trMin - .3) k = 'lift';
    else if (thE >= trE - 1 && ex < er - 2) k = 'spin';
    else if (sp > sr * 1.2 && mv < mr) k = 'steer';
    else k = mv < mr - 1 ? (bpP != null ? 'late' : 'lift') : 'spin';
    const ia = k === 'late' || k === 'early' || k === 'lock' ? ap + (bpP || -20) : k === 'spin' ? ap + 4 : ap - 8, ib = k === 'spin' ? ap + 22 : ap + 6;
    out.push({k, ci, n: c.n, ap, a: ix(ia), b: ix(ib), i: ix(Math.round((ia + ib) / 2)), loss});
  });
  return out;
}
const ER = {scope: '10', sel: -1};
function errLaps(){
  const ref = refLap(), T = R.T; if (!ref) return [];
  const rp = lapProf(ref, () => { if (view === 'analisi' && tab === 'errori') drawErr(); }); if (!rp) return [];
  let ls = lapsHere().filter(l => l.has_trace && cleanLap(l) && l.id !== ref.id);
  if (ER.scope === 'a'){ const L = lapById(AN.a); ls = L && L.id !== ref.id ? [L] : []; }
  else if (ER.scope !== 'all') ls = ls.slice(-10);
  const out = [];
  for (const l of ls){
    const p = lapProf(l, () => { if (view === 'analisi' && tab === 'errori') drawErr(); }); if (!p) continue;
    if (p.errRef !== ref.id){ p.err = findErrs(T, p, rp); p.errRef = ref.id; }
    out.push({n: l.lap, err: p.err, cls: R.you.cls, drv: R.you.drv, mk: () => p, ref: rp});
  }
  return out;
}
function drawErrTrace(q){
  const box = $('#eTr'), svg = $('svg', box), W = box.clientWidth, H = box.clientHeight, T = R.T, N = T.N;
  if (!q || !W || !H){ svg.innerHTML = ''; $('#eTrS').textContent = ''; return; }
  const o = q.occ[q.occ.length - 1], p = o.L.mk(), e = o.e, ref = o.L.ref;
  $('#eTrS').textContent = 'Curva ' + q.n + ' · ' + ERRT[e.k].n + (o.L.n ? ' al giro ' + o.L.n : '') + ' · tratteggio: miglior giro';
  const i0 = e.ap - 46, n = 76, ml = 34, mr = 8, mt = 8, mb = 22, iw = W - ml - mr, ih = H - mt - mb, X = k => ml + k / (n - 1) * iw, Yv = v => mt + ih - v * ih;
  const line = (arr, col, w, dash) => { let s = ''; for (let k = 0; k < n; k++) s += (k ? 'L' : 'M') + X(k).toFixed(1) + ' ' + Yv(arr[((i0 + k) % N + N) % N]).toFixed(1); return '<path d="' + s + '" fill="none" stroke="' + col + '" stroke-width="' + w + '"' + (dash ? ' stroke-dasharray="5 4" stroke-opacity=".7"' : '') + ' stroke-linejoin="round"/>'; };
  const ka = ((e.a - i0) % N + N) % N, kb = ((e.b - i0) % N + N) % N;
  let h = '<rect x="' + X(Math.min(ka, n - 1)).toFixed(1) + '" y="' + mt + '" width="' + Math.max(2, X(Math.min(kb, n - 1)) - X(Math.min(ka, n - 1))).toFixed(1) + '" height="' + ih + '" fill="' + ERRT[e.k].c + '" fill-opacity=".16"/>';
  for (const v of [0, .5, 1]) h += '<line x1="' + ml + '" x2="' + (W - mr) + '" y1="' + Yv(v).toFixed(1) + '" y2="' + Yv(v).toFixed(1) + '" stroke="#26272C"/><text x="' + (ml - 6) + '" y="' + (Yv(v) + 4).toFixed(1) + '" text-anchor="end" font-size="12" fill="#9AA1AB">' + Math.round(v * 100) + '%</text>';
  const ax = X(((q.ap - i0) % N + N) % N); h += '<line x1="' + ax.toFixed(1) + '" x2="' + ax.toFixed(1) + '" y1="' + mt + '" y2="' + (mt + ih) + '" stroke="#55585F" stroke-dasharray="3 3"/><text x="' + ax.toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle" font-size="12" fill="#9AA1AB">apice</text>';
  h += line(ref.thr, '#30D158', 2, true) + line(ref.brk, '#FF453A', 2, true) + line(p.thr, '#30D158', 2.6) + line(p.brk, '#FF453A', 2.6);
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.innerHTML = h;
}
// ---------- strategia: il calcolo parte dai numeri veri ----------
function stratDefaults(){
  if (!R) return {h: 6, lap: 120, cons: 4, pit: 25, ref: 32, tyre: 13};
  const s = R.s, S = s.strategy || {}, E = energyNow(s), cl = lapsHere().filter(cleanLap).slice(-6);
  const lap = S.avgLap > 0 ? S.avgLap : cl.length ? cl.reduce((a, l) => a + l.time, 0) / cl.length : s.best > 0 ? s.best : 120;
  const cons = E.ve ? (S.vePerLap > 0 ? S.vePerLap : 4) : (S.fuelPerLap > 0 && s.fuelCap > 0 ? S.fuelPerLap / s.fuelCap * 100 : 4);
  const h = s.remaining > 0 ? Math.max(.5, Math.round((s.et + s.remaining) / 1800) / 2) : 6;
  return {h, lap, cons: +cons.toFixed(2), pit: 25, ref: 32, tyre: 13};
}
function updStratNow(){
  if (!R){ $('#sNowT').textContent = 'Nessun pilota in pista'; $('#sNow').innerHTML = '<p class="note" style="margin:0">' + 'I numeri di adesso arrivano quando uno dei tuoi piloti è in pista.' + '</p>'; return; }
  const s = R.s, S = s.strategy || {}, E = energyNow(s), c = R.you;
  $('#sNowT').textContent = '#' + c.num + ' ' + c.drv + ' · giro ' + (s.lap + 1);
  const tiles = [[E.ve ? 'Energia adesso' : 'Carburante adesso', E.ve ? Math.round(s.ve) + '%' : nf(s.fuel, 1) + ' L', E.lapsE === E.lapsE ? nf(E.lapsE, 1) + ' giri con quello che resta' : 'serve un giro per il consumo'],
    ['Box consigliato', S.pitLap ? 'Giro ' + S.pitLap : S.lapsToGo > 0 && E.lapsE >= S.lapsToGo ? 'Non serve' : '–', S.pitLap ? (S.pitLap <= s.lap + 1 ? 'a fine di questo giro' : 'tra ' + (S.pitLap - s.lap - 1) + ' giri') : 'dai consumi veri'],
    ['Soste ancora da fare', S.stops != null ? String(S.stops) : '–', 'secondo il ritmo di adesso'], ['Giri che restano', S.lapsToGo > 0 ? String(Math.round(S.lapsToGo)) : '–', 'circa, al ritmo di adesso'],
    ['Da aggiungere fino alla fine', S.fuelToAdd > 0 ? nf(S.fuelToAdd, 1) + ' L' : '–', 'di carburante'], ['Tempo che resta', s.remaining > 0 ? hms(s.remaining) : '–', s.track]];
  $('#sNow').innerHTML = tiles.map(r => '<article class="tl"><span class="lb">' + r[0] + '</span><b class="big">' + r[1] + '</b><span class="lb2">' + esc(r[2]) + '</span></article>').join('');
}
// ---------- squadra: i piloti che si possono vedere ----------
const SQ = {laps: {}, at: 0, busy: false};
function sqLoad(){
  if (SQ.busy || !TM.code || Date.now() - SQ.at < 30000) return;
  SQ.busy = true; SQ.at = Date.now();
  Promise.all(TM.drv.map(d => tmApi('api/laps', {p: d.id}).then(r => { SQ.laps[d.id] = r || []; }).catch(() => {}))).then(() => { SQ.busy = false; if (view === 'squadra') drawSquad(); if (R && view === 'analisi') drawAnalisi(); if (R && view === 'traiettorie' && G3 && G3.cmp.on) setCmp(true); });
}
function drawSquad(){
  sqLoad();
  $('#qSub').textContent = TM.code ? 'I piloti che puoi vedere e i loro tempi.' : 'Entra con il tuo utente per vedere i piloti.';
  $('#qOn').textContent = TM.drv.filter(d => d.online).length + ' online su ' + TM.drv.length;
  $('#qDrv').innerHTML = TM.drv.map(d => { const L = d.live, st = L && L.connected ? ['In pista · ' + (L.track || ''), 'on', 'In pista'] : d.online ? ['Programma acceso, in attesa del gioco', 'on', 'Online'] : ['Ultima volta: ' + tmAgo(d.lastSeen), '', 'Offline']; return '<a class="dr ' + st[1] + (d.id === RL.pid ? ' sel' : '') + '" href="#live-pilota" data-sq="' + d.id + '"><div class="av">' + esc(String(d.name).slice(0, 2).toUpperCase()) + '</div><div><b>' + esc(d.name) + '</b><small>' + esc(st[0]) + '</small></div><span class="st ' + st[1] + '">' + st[2] + '</span></a>'; }).join('') || '<p class="note">Nessun pilota ancora.</p>';
  // classifica interna: migliore di ognuno sulla pista e nella classe scelte
  const all = []; for (const d of TM.drv) for (const l of SQ.laps[d.id] || []) if (cleanLap(l)) all.push(Object.assign({drv: d.name}, l));
  const tracks = [...new Set(all.map(l => l.track))], trk = R && tracks.includes(R.s.track) ? R.s.track : tracks[0] || '';
  const cls = [...new Set(all.filter(l => l.track === trk).map(l => mapCls(l.cls)))];
  if (!cls.includes(prefs.qc)) prefs.qc = cls[0] || 'HY';
  $('#qCls').innerHTML = cls.map(k => '<button type="button" class="chip" data-q="' + k + '" aria-pressed="' + (prefs.qc === k) + '"><i style="background:' + CLS[k].col + '"></i>' + CLS[k].n + '</button>').join('');
  const rows = [];
  for (const d of TM.drv){
    const ls = (SQ.laps[d.id] || []).filter(l => cleanLap(l) && l.track === trk && mapCls(l.cls) === prefs.qc); if (!ls.length) continue;
    const b = ls.reduce((a, x) => x.time < a.time ? x : a), last = ls.slice(0, 10), mu = last.reduce((a, x) => a + x.time, 0) / last.length;
    const sd = Math.sqrt(last.reduce((a, x) => a + (x.time - mu) * (x.time - mu), 0) / last.length), s3 = b.s1 > 0 && b.s2 > 0 ? b.time - b.s1 - b.s2 : 0;
    rows.push({d: d.name, t: b.time, s: [b.s1 || 0, b.s2 || 0, s3], laps: ls.length, sd, car: b.car});
  }
  rows.sort((a, b) => a.t - b.t);
  const bs = [0, 1, 2].map(k => Math.min(...rows.map(r => r.s[k] || 1e9)));
  $('#qLbT').textContent = 'Classifica interna · ' + (trk || '–');
  $('#qLb').innerHTML = '<thead><tr><th>Pos</th><th>Pilota</th><th class="r">Migliore</th><th class="r">Distacco</th><th class="r hm">S1</th><th class="r hm">S2</th><th class="r hm">S3</th><th class="r hm">Ottimale</th><th class="r">Giri</th><th class="r hm">Costanza</th></tr></thead><tbody>' +
    (rows.map((r, k) => '<tr><td class="m">' + (k + 1) + '</td><td><b>' + esc(r.d) + '</b><small>' + esc(carModel(r.car)) + '</small></td><td class="m r">' + lt(r.t) + '</td><td class="m r">' + (k ? sg(r.t - rows[0].t) : '–') + '</td>' + r.s.map((v, q) => '<td class="m r hm' + (v > 0 && v <= bs[q] + 5e-4 ? ' pur' : '') + '">' + lt(v) + '</td>').join('') + '<td class="m r hm">' + (r.s.every(v => v > 0) ? lt(r.s[0] + r.s[1] + r.s[2]) : '–') + '</td><td class="m r">' + r.laps + '</td><td class="m r hm">± ' + nf(r.sd, 2) + ' s</td></tr>').join('') || '<tr><td colspan="10">Nessun giro registrato ancora.</td></tr>') + '</tbody>';
  // sessioni: ogni pilota, ogni pista
  const ses = [];
  for (const d of TM.drv){ const by = {}; for (const l of SQ.laps[d.id] || []){ const k = l.session_id || l.track + '|' + l.car; const q = by[k] || (by[k] = {d: d.name, track: l.track, car: l.car, n: 0, best: 0, ts: 0}); q.n++; if (cleanLap(l) && (!q.best || l.time < q.best)) q.best = l.time; q.ts = Math.max(q.ts, l.ts); } ses.push(...Object.values(by)); }
  ses.sort((a, b) => b.ts - a.ts);
  $('#qSes').innerHTML = ses.slice(0, 30).map(q => '<li><span><b>' + esc(q.d) + '</b> · ' + esc(q.track) + '<br><span class="k">' + esc(carModel(q.car)) + ' · ' + giri(q.n) + ' · ' + tmAgo(q.ts) + '</span></span><span class="m">' + lt(q.best) + '</span></li>').join('') || '<li><span>Nessuna sessione registrata ancora.</span></li>';
}
// ---------- radio verso il pilota: messaggi rapidi o scritti, letti a voce sul suo PC ----------
const RQ = [
  ['Box questo giro', 'Box box, rientra a fine giro.'],
  ['Spingi', 'Spingi, hai margine.'],
  ['Risparmia', 'Risparmia carburante ed energia.'],
  ['Tieni la posizione', 'Tieni la posizione, niente rischi.'],
  ['Auto veloce dietro', 'Auto più veloce dietro, lascia spazio.'],
  ['Bandiera gialla', 'Bandiera gialla, rallenta.'],
  ['Ottimo giro', 'Ottimo giro, continua così.'],
  ['Ultimo giro', 'Ultimo giro, portala a casa.']
];
const RQS = {busy: false, wait: 0, tm: 0, ok: new Set()};
const hhmmss = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()); };
function rqInit(){
  for (const box of $$('[data-rqbox]')){
    $('[data-rqin]', box).innerHTML = '<div class="rqb">' + RQ.map((q, k) => '<button type="button" class="chip" data-rq="' + k + '">' + q[0] + '</button>').join('') + '</div>' +
      '<form class="rqf"><input type="text" maxlength="140" autocomplete="off" enterkeyhint="send" placeholder="Scrivi al pilota…" aria-label="Messaggio al pilota"><button type="submit" class="btn">Invia</button></form><p class="rqs" role="status"></p>';
    box.addEventListener('click', e => { const b = e.target.closest('[data-rq]'); if (b) rqSend(RQ[+b.dataset.rq][1], box); });
    $('form', box).addEventListener('submit', e => { e.preventDefault(); const i = $('input', box), t = i.value.trim(); if (t) rqSend(t, box).then(ok => { if (ok) i.value = ''; }); });
  }
  rqPaint();
}
// a chi parla la radio: il pilota guardato
function rqPaint(){
  const p = TM.drv.find(d => d.id === RL.pid), on = !!(p && RL.online);
  for (const box of $$('[data-rqbox]')){
    const lb = $('.rqlb', box); if (lb) lb.textContent = p ? 'Parla con' + ' ' + p.name : 'Parla al pilota';
    $$('button, input', box).forEach(el => { el.disabled = !on; });
    const st = $('.rqs', box); if (!on && !st.dataset.keep) st.textContent = !TM.code ? 'Entra con il tuo utente per parlare con i piloti.' : !p ? 'Scegli un pilota.' : 'Il programma del pilota non è acceso.';
  }
}
function rqStatus(t, cls, keep){ for (const st of $$('[data-rqbox] .rqs')){ st.className = 'rqs' + (cls ? ' ' + cls : ''); st.textContent = t; if (keep) st.dataset.keep = '1'; else delete st.dataset.keep; } }
async function rqSend(text, box){
  if (RQS.busy || !TM.code || !RL.pid) return false;
  const p = TM.drv.find(d => d.id === RL.pid), name = p ? p.name : '';
  RQS.busy = true; rqStatus('Invio a' + ' ' + name + '…', '', true);
  try {
    const j = await tmApi('api/radio', {p: RL.pid, text, lang: LANG});
    clearTimeout(RQS.tm);
    // la conferma del PC può arrivare prima della risposta del server
    if (RQS.ok.has(j.id)){ rqDone(); return true; }
    RQS.wait = j.id;
    rqStatus('Inviato: aspetto la conferma dal PC…', '', true);
    RQS.tm = setTimeout(() => { if (RQS.wait === j.id) rqStatus('Nessuna conferma: sul PC serve il programma 2.5 o più nuovo.', 'warn', true); }, 6000);
    return true;
  } catch (e) {
    rqStatus(e.message || 'Messaggio non inviato.', 'warn', true);
    return false;
  } finally { RQS.busy = false; }
}
function rqDone(){
  RQS.wait = 0; clearTimeout(RQS.tm);
  const p = TM.drv.find(d => d.id === RL.pid);
  rqStatus('✓ ' + 'Arrivato al PC di' + ' ' + (p ? p.name : '') + ': lo sta leggendo a voce.', 'ok', true);
}
// dal server: un messaggio partito (anche da un altro ingegnere) e la conferma del PC
function rqMsg(m){
  if (m.t === 'radio'){
    RL.msgs.push({t: hhmmss(), k: 'radio', tx: m.text, id: m.id, ok: false, at: Date.now()}); if (RL.msgs.length > 40) RL.msgs.shift();
    UI.radioDirty = true;
  } else if (m.t === 'radio_ok'){
    const x = RL.msgs.find(q => q.k === 'radio' && q.id === m.id); if (x) x.ok = true;
    UI.radioDirty = true; RQS.ok.add(m.id);
    if (RQS.wait === m.id) rqDone();
  }
  if (view === 'diretta') drDraw();
}
// ---------- fantasma del giro migliore: un'auto trasparente che rifà il giro migliore mentre il pilota gira ----------
// Si sa dove sarebbe il pilota se ripetesse il giro migliore: tempo nel giro (dai campioni) -> punto della traccia di quel giro.
function lapStartAdd(t){
  const a = RL.lapStarts; if (!(t > 0)) return;
  for (const x of a) if (Math.abs(x - t) < 2) return;
  a.push(t); a.sort((x, y) => x - y); if (a.length > 30) a.shift();
}
// tempo nel giro nel punto mostrato adesso (con lo stesso ritardo della riproduzione); null se non si sa
function ghostT(){
  const a = smpAt(performance.now() - RL.delay); if (!a || !(a.gt === a.gt)) return null;
  let st = null; for (const x of RL.lapStarts) if (x <= a.gt + .05) st = x;
  return st == null ? null : a.gt - st;
}
function ghostPos(){
  if (!prefs.ghost || !R || R.you.pit || RL.s && RL.s.inPits) return null;
  const ref = refLap(); if (!ref) return null;
  const P = lapProf(ref, null); if (!P) return null;
  const t = ghostT(); if (t == null || t < .5 || t > P.T) return null;
  const N = R.T.N; let lo = 0, hi = N; while (hi - lo > 1){ const m = (lo + hi) >> 1; if (P.t[m] <= t) lo = m; else hi = m; }
  const f = clamp((t - P.t[lo]) / Math.max(1e-6, P.t[lo + 1] - P.t[lo]), 0, 1), i = lo % N, j = (lo + 1) % N, k2 = (lo + 2) % N;
  return {x: P.X[i] + (P.X[j] - P.X[i]) * f, z: P.Z[i] + (P.Z[j] - P.Z[i]) * f, h: Math.atan2(-(P.Z[k2] - P.Z[i]), P.X[k2] - P.X[i]), fi: lo + f, lap: ref};
}
// nel 3D: un'auto chiara e trasparente, senza ombra
function ghost3D(){
  const G = G3; if (!G || !G.grp) return;
  const p = G.cmp.on ? null : ghostPos();
  if (!p){ if (G.ghost) G.ghost.visible = false; return; }
  if (!G.ghost || G.ghost.parent !== G.grp){
    if (G.ghostM) G.ghostM.forEach(m => m.dispose());
    const g = carObj(R.you.cls, {m: '#E8F6FF', a: '#64D2FF'}, '★', '', false), ms = [];
    g.traverse(o => { if (o.isMesh){ o.castShadow = false; o.receiveShadow = false; o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = .3; o.material.depthWrite = false; ms.push(o.material); } });
    G.ghost = g; G.ghostM = ms; G.grp.add(g);
  }
  G.ghost.visible = true;
  G.ghost.position.set(p.x, 0, p.z); G.ghost.rotation.y = p.h;
}
// sulla mappa: un cerchio tratteggiato
function ghostMap(){
  const el = MP.gh; if (!el) return;
  const p = ghostPos();
  if (!p){ el.style.display = 'none'; return; }
  el.style.display = '';
  el.setAttribute('transform', 'translate(' + (p.x * MP.s + MP.ox).toFixed(1) + ',' + (p.z * MP.s + MP.oy).toFixed(1) + ')');
}
// ---------- app da installare ----------
// App: il sito si mette sulla schermata Home e si apre a tutto schermo, come un'app
const PWA = {ev: null,
  ios: /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
  app: () => { try { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (e) { return false; } }};
function pwaPaint(){
  const show = !PWA.app() && (!!PWA.ev || PWA.ios);
  $$('[data-inst]').forEach(b => {
    b.hidden = !show; const s = b.querySelector('small');
    if (s) s.textContent = PWA.ev ? 'LMU Lab sulla schermata Home, a tutto schermo' : 'In Safari: Condividi, poi «Aggiungi alla schermata Home»';
  });
}
function pwaInit(){
  const reg = () => { navigator.serviceWorker.register('sw.js').catch(() => {}); };
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname))){
    if (D.readyState === 'complete') reg(); else window.addEventListener('load', reg);
  }
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); PWA.ev = e; pwaPaint(); });
  window.addEventListener('appinstalled', () => { PWA.ev = null; pwaPaint(); });
  D.addEventListener('click', e => {
    const b = e.target.closest('[data-inst]'); if (!b || !PWA.ev) return;
    const ev = PWA.ev; PWA.ev = null;
    try { ev.prompt(); ev.userChoice.then(pwaPaint, pwaPaint); } catch (x) {}
    pwaPaint();
  });
  pwaPaint();
}

// ---------- lingua della pagina ----------
function trPage(){
  const h = D.documentElement;
  if (LANG === 'en'){
    h.lang = 'en';
    const T = PAGE_EN, key = v => v.replace(/\s+/g, ' ').trim(), tw = D.createTreeWalker(D.body, NodeFilter.SHOW_TEXT, null);
    let n; while ((n = tw.nextNode())){ const p = n.parentNode; if (!p || p.nodeName === 'SCRIPT' || p.nodeName === 'STYLE') continue; const k = key(n.nodeValue); if (k && T[k] != null) n.nodeValue = n.nodeValue.replace(/\S[\s\S]*\S|\S/, () => T[k]); }
    for (const el of $$('[aria-label],[title],[placeholder],[alt]')) for (const a of ['aria-label', 'title', 'placeholder', 'alt']){ const v = el.getAttribute(a); if (v){ const k = key(v); if (T[k] != null) el.setAttribute(a, T[k]); } }
  }
  h.classList.remove('tr');
  const b = $('#lngBtn'); if (!b) return;
  b.textContent = LANG === 'en' ? 'IT' : 'EN'; b.setAttribute('aria-label', LANG === 'en' ? 'Italiano' : 'English'); b.setAttribute('lang', LANG === 'en' ? 'it' : 'en');
  b.addEventListener('click', () => { try { localStorage.setItem('lmulab.lang', LANG === 'en' ? 'it' : 'en'); } catch (e) {} location.reload(); });
}

// ---------- avvio ----------
try { trPage(); } catch (e) { D.documentElement.classList.remove('tr'); }
try {
  initLive();
  bind();
  rqInit();
  pwaInit();
  route();
  tmInit();
  requestAnimationFrame(loop);
  setTimeout(() => { loadThree().catch(() => {}); }, 3500);
} catch (e) {
  console.error(e);
  const m = D.createElement('p'); m.className = 'note'; m.textContent = 'Qualcosa non è partito: ricarica la pagina.'; $('.wrap').prepend(m);
}
}
