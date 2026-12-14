{
'use strict';
const D = document;
const $ = (s, r) => (r || D).querySelector(s);
const $$ = (s, r) => Array.from((r || D).querySelectorAll(s));
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const esc = s => String(s).replace(/[&<>"']/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[ch]);
const nf = (x, d) => Number(x).toLocaleString(LOC, {minimumFractionDigits: d || 0, maximumFractionDigits: d || 0});
const rng = seed => { let s = Math.abs(Math.floor(seed)) % 2147483646 + 1; return () => (s = s * 16807 % 2147483647) / 2147483647; };
const gauss = r => Math.sqrt(-2 * Math.log(Math.max(1e-9, r()))) * Math.cos(2 * Math.PI * r());
const hstr = s => { let h = 7; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
function lt(t){ if (!(t > 0) || !isFinite(t)) return '–'; const ms = Math.round(t * 1000), m = Math.floor(ms / 60000), q = ms - m * 60000, s = Math.floor(q / 1000), f = q % 1000; return (m ? m + ':' + String(s).padStart(2, '0') : String(s)) + '.' + String(f).padStart(3, '0'); }
function hms(t){ t = Math.max(0, Math.round(t)); return Math.floor(t / 3600) + ':' + String(Math.floor(t % 3600 / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); }
const sg = (x, d) => { const k = d == null ? 3 : d, lim = .5 * Math.pow(10, -k); return (x >= lim ? '+' : x <= -lim ? '−' : '±') + Math.abs(x).toFixed(k); };
const giri = n => n + (n === 1 ? ' giro' : ' giri');

// ---------- preferenze (solo comodità di chi guarda) ----------
const PK = 'lmulab.v1';
const prefs = {trk: 'spa', cam: 'segui', line: true, col: 'vel', names: true, voice: false, speed: 1, cls: 'all', cf: 'tutti', q: '', qc: '', tabs: {}};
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
const TMETA = {
  spa: {n: 'Spa-Francorchamps', race: '6 Ore di Spa', h: 6, ser: 'WEC', lap: 124.6, w: 13, pit: 27},
  monza: {n: 'Monza', race: '6 Ore di Monza', h: 6, ser: 'WEC', lap: 96.8, w: 12, pit: 25},
  imola: {n: 'Imola', race: '6 Ore di Imola', h: 6, ser: 'WEC', lap: 91.3, w: 12, pit: 26},
  portimao: {n: 'Algarve (Portimão)', race: '6 Ore di Portimão', h: 6, ser: 'WEC', lap: 92.2, w: 13, pit: 24},
  bahrain: {n: 'Bahrain', race: '8 Ore del Bahrain', h: 8, ser: 'WEC', lap: 109.4, w: 14, pit: 26},
  lusail: {n: 'Lusail', race: '1812 km del Qatar', h: 10, ser: 'WEC', lap: 101.2, w: 13, pit: 26},
  cota: {n: 'Circuit of the Americas', race: '6 Ore di Austin', h: 6, ser: 'WEC', lap: 113.6, w: 14, pit: 27},
  interlagos: {n: 'Interlagos', race: '6 Ore di San Paolo', h: 6, ser: 'WEC', lap: 84.6, w: 13, pit: 24},
  watkins: {n: 'Watkins Glen', race: '6 Ore di Watkins Glen', h: 6, ser: 'WEC', lap: 93.5, w: 11, pit: 24},
  silverstone: {n: 'Silverstone', race: '4 Ore di Silverstone', h: 4, ser: 'ELMS', lap: 101.5, w: 14, pit: 25},
  paulricard: {n: 'Paul Ricard', race: '4 Ore di Le Castellet', h: 4, ser: 'ELMS', lap: 103, w: 13, pit: 25},
  barcellona: {n: 'Barcellona-Catalogna', race: '4 Ore di Barcellona', h: 4, ser: 'ELMS', lap: 90.5, w: 13, pit: 24}
};
const FIELD = {
  WEC: [['HY', 'Ferrari 499P', 27, 1], ['HY', 'Toyota GR010 Hybrid', 14], ['HY', 'Porsche 963', 41], ['HY', 'Cadillac V-Series.R', 33], ['HY', 'Peugeot 9X8 2024', 39], ['HY', 'BMW M Hybrid V8', 22], ['HY', 'Alpine A424', 31], ['HY', 'Aston Martin Valkyrie AMR-LMH', 10],
    ['P2', 'Oreca 07 Gibson', 28], ['P2', 'Oreca 07 Gibson', 34], ['P2', 'Oreca 07 Gibson', 65],
    ['GT3', 'Ferrari 296 LMGT3', 71, 2], ['GT3', 'Porsche 911 LMGT3 R (992)', 19], ['GT3', 'BMW M4 LMGT3', 44], ['GT3', 'Chevrolet Corvette Z06 LMGT3.R', 70], ['GT3', 'Aston Martin Vantage AMR LMGT3 Evo', 58], ['GT3', 'McLaren 720S LMGT3 Evo', 57], ['GT3', 'Lexus RC F LMGT3', 78]],
  ELMS: [['P2', 'Oreca 07 Gibson', 27, 1], ['P2', 'Oreca 07 Gibson', 14], ['P2', 'Oreca 07 Gibson', 41], ['P2', 'Oreca 07 Gibson', 33], ['P2', 'Oreca 07 Gibson', 22],
    ['P3', 'Ligier JS P325', 15], ['P3', 'Ligier JS P325', 35], ['P3', 'Ginetta G61-LT-P325 Evo', 17], ['P3', 'Duqueine D09', 4], ['P3', 'Adess AD25', 13],
    ['GT3', 'Ferrari 296 LMGT3', 71, 2], ['GT3', 'Porsche 911 LMGT3 R (992)', 19], ['GT3', 'Aston Martin Vantage AMR LMGT3 Evo', 58], ['GT3', 'Lamborghini Huracán LMGT3 Evo2', 63], ['GT3', 'Mercedes-AMG LMGT3', 74]]
};
const DRV = {
  'Marco R.': {si: 0, sk: 1.0012, ini: 'MR', you: true},
  'Luca B.': {si: 2, sk: 1.0004, ini: 'LB'},
  'Giulia F.': {si: 1, sk: 1.0028, ini: 'GF'},
  'Andrea M.': {si: 0, sk: 1.0046, ini: 'AM'},
  'Simone T.': {si: 1, sk: 1.0031, ini: 'ST'},
  'Federica C.': {si: 2, sk: 1.0019, ini: 'FC'}
};
const TEAM = {1: ['Marco R.', 'Luca B.'], 2: ['Giulia F.', 'Andrea M.']};
const OPP = ['K. Weber', 'J. Dupont', 'T. Smith', 'H. Sato', 'P. Costa', 'L. Martin', 'S. Novak', 'A. Moreau', 'R. Jensen', 'D. Silva', 'M. Kowalski', 'E. García', 'N. Petrov', 'O. Lindqvist', 'B. Laurent', 'C. Müller', 'I. Hansen', 'Y. Tanaka'];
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
const TYL = ['Anteriore sinistra', 'Anteriore destra', 'Posteriore sinistra', 'Posteriore destra'];
const tcol = t => t < 75 ? '#64A8FF' : t <= 104 ? '#30D158' : t <= 110 ? '#FFD60A' : '#FF453A';

// ---------- circuito: dai dati aperti a una linea liscia ogni 4 m ----------
const TRK = JSON.parse($('#trk-data').textContent);
const TC = {};
function box(a, r){ const N = a.length, o = new Float64Array(N), w = 2 * r + 1; let s = 0; for (let k = -r; k <= r; k++) s += a[((k % N) + N) % N]; for (let i = 0; i < N; i++){ o[i] = s / w; s += a[(i + r + 1) % N] - a[(i - r + N) % N]; } return o; }
const gsm = (a, sig) => { const r = Math.max(1, Math.round(sig)); return box(box(box(a, r), r), r); };
function curv(X, Z, k){ const N = X.length, K = new Float64Array(N); for (let i = 0; i < N; i++){ const a = (i - k + N) % N, b = (i + k) % N; const ax = X[i] - X[a], az = Z[i] - Z[a], bx = X[b] - X[i], bz = Z[b] - Z[i], cx = X[b] - X[a], cz = Z[b] - Z[a]; const d = Math.hypot(ax, az) * Math.hypot(bx, bz) * Math.hypot(cx, cz); K[i] = d > 1e-9 ? -2 * (ax * bz - az * bx) / d : 0; } return K; }
function buildTrack(id){
  if (TC[id]) return TC[id];
  const M = TMETA[id], raw = TRK[id].pts, P = [];
  for (let i = 0; i + 1 < raw.length; i += 2) P.push([raw[i], raw[i + 1]]);
  const n0 = P.length, dense = [];
  const tj = (a, b) => Math.max(1e-3, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])));
  for (let i = 0; i < n0; i++){
    const p0 = P[(i - 1 + n0) % n0], p1 = P[i], p2 = P[(i + 1) % n0], p3 = P[(i + 2) % n0];
    const t1 = tj(p0, p1), t2 = t1 + tj(p1, p2), t3 = t2 + tj(p2, p3);
    const m = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 1.5));
    for (let k = 0; k < m; k++){
      const u = t1 + (t2 - t1) * k / m, q = [0, 0];
      for (let c = 0; c < 2; c++){
        const A1 = ((t1 - u) * p0[c] + u * p1[c]) / t1;
        const A2 = ((t2 - u) * p1[c] + (u - t1) * p2[c]) / (t2 - t1);
        const A3 = ((t3 - u) * p2[c] + (u - t2) * p3[c]) / (t3 - t2);
        const B1 = ((t2 - u) * A1 + u * A2) / t2;
        const B2 = ((t3 - u) * A2 + (u - t1) * A3) / (t3 - t1);
        q[c] = ((t2 - u) * B1 + (u - t1) * B2) / (t2 - t1);
      }
      dense.push(q);
    }
  }
  const nd = dense.length, cum = new Float64Array(nd + 1);
  for (let i = 0; i < nd; i++){ const a = dense[i], b = dense[(i + 1) % nd]; cum[i + 1] = cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1]); }
  const N = Math.round(cum[nd] / 4);
  let x = new Float64Array(N), z = new Float64Array(N), j = 0;
  for (let i = 0; i < N; i++){
    const s = i * cum[nd] / N;
    while (j < nd - 1 && cum[j + 1] < s) j++;
    const a = dense[j], b = dense[(j + 1) % nd], f = clamp((s - cum[j]) / Math.max(1e-6, cum[j + 1] - cum[j]), 0, 1);
    x[i] = a[0] + (b[0] - a[0]) * f; z[i] = a[1] + (b[1] - a[1]) * f;
  }
  x = gsm(x, 1); z = gsm(z, 1);
  let L = 0; for (let i = 0; i < N; i++){ const k = (i + 1) % N; L += Math.hypot(x[k] - x[i], z[k] - z[i]); }
  const ks0 = TRK[id].len ? TRK[id].len / L : 1;
  for (let i = 0; i < N; i++){ x[i] *= ks0; z[i] *= ks0; }
  L *= ks0;
  const ds = L / N, tx = new Float64Array(N), tz = new Float64Array(N), nx = new Float64Array(N), nz = new Float64Array(N);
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
const STY = [{m: 1.15, sc: [26, 13, 6, 3], sh: 0}, {m: 1.6, sc: [22, 11, 5, 2], sh: -2}, {m: 1.3, sc: [30, 15, 7, 3], sh: 3}];
function rline(T, st){
  const N = T.N, lim = T.w / 2 - st.m, X = new Float64Array(N), Z = new Float64Array(N);
  let n = new Float64Array(N);
  for (const k of st.sc){
    for (let it = 0; it < 34; it++){
      for (let i = 0; i < N; i++){ X[i] = T.x[i] + T.nx[i] * n[i]; Z[i] = T.z[i] + T.nz[i] * n[i]; }
      for (let i = 0; i < N; i++){
        const a = (i - k + N) % N, b = (i + k) % N;
        const tg = ((X[a] + X[b]) / 2 - T.x[i]) * T.nx[i] + ((Z[a] + Z[b]) / 2 - T.z[i]) * T.nz[i];
        const v = n[i] + .7 * (tg - n[i]);
        n[i] = v > lim ? lim : v < -lim ? -lim : v;
      }
    }
  }
  n = gsm(n, 2);
  if (st.sh){ const o = new Float64Array(N); for (let i = 0; i < N; i++) o[i] = n[(i - st.sh + N) % N]; n = o; }
  for (let i = 0; i < N; i++) n[i] = clamp(n[i], -lim, lim);
  return n;
}
function lineArr(T, n){
  const N = T.N, X = new Float32Array(N), Z = new Float32Array(N), seg = new Float64Array(N);
  for (let i = 0; i < N; i++){ X[i] = T.x[i] + T.nx[i] * n[i]; Z[i] = T.z[i] + T.nz[i] * n[i]; }
  for (let i = 0; i < N; i++){ const j = (i + 1) % N; seg[i] = Math.hypot(X[j] - X[i], Z[j] - Z[i]) || 1e-3; }
  return {X, Z, seg};
}
function vprof(K, seg, C, g){
  const N = K.length, vc = new Float64Array(N), vf = new Float64Array(N), vb = new Float64Array(N), v = new Float64Array(N), vT = C.vTop / 3.6;
  for (let i = 0; i < N; i++) vc[i] = Math.min(vT, Math.sqrt(C.aLat * g / Math.max(Math.abs(K[i]), 1e-6)));
  let m = 0; for (let i = 1; i < N; i++) if (vc[i] < vc[m]) m = i;
  vf[m] = vc[m];
  for (let k = 1; k <= N; k++){ const i = (m + k - 1) % N, j = (m + k) % N, w = vf[i], a = C.acc * g * Math.max(.1, 1 - Math.pow(w / vT, 2.2)); vf[j] = Math.min(vc[j], Math.sqrt(w * w + 2 * a * seg[i])); }
  vb[m] = vc[m];
  for (let k = 1; k <= N; k++){ const i = (m - k + 1 + N) % N, j = (m - k + N) % N, w = vb[i], b = C.brk * g * (.55 + .45 * Math.pow(w / vT, 2)); vb[j] = Math.min(vc[j], Math.sqrt(w * w + 2 * b * seg[j])); }
  for (let i = 0; i < N; i++) v[i] = Math.min(vf[i], vb[i]);
  return v;
}
const ltime = (v, seg) => { let t = 0; const N = v.length; for (let i = 0; i < N; i++) t += seg[i] / ((v[i] + v[(i + 1) % N]) / 2); return t; };
function getLine(T, si){
  if (T.ln[si]) return T.ln[si];
  const n = rline(T, STY[si]), a = lineArr(T, n);
  a.n = n; a.K = gsm(curv(a.X, a.Z, 2), 2);
  return (T.ln[si] = a);
}
function calib(T, cls){
  if (T.g[cls]) return T.g[cls];
  const C = CLS[cls], L0 = getLine(T, 0), target = T.M.lap * C.r;
  let lo = .25, hi = 3.2;
  for (let it = 0; it < 26; it++){ const g = (lo + hi) / 2; if (ltime(vprof(L0.K, L0.seg, C, g), L0.seg) > target) lo = g; else hi = g; }
  return (T.g[cls] = (lo + hi) / 2);
}
function derive(T, p){
  const C = CLS[p.cls], N = T.N, v = p.v, seg = p.seg, vT = C.vTop / 3.6, g = p.g, t = new Float64Array(N + 1);
  for (let i = 0; i < N; i++) t[i + 1] = t[i] + seg[i] / ((v[i] + v[(i + 1) % N]) / 2);
  const thr = new Float32Array(N), brk = new Float32Array(N), gear = new Uint8Array(N), rpm = new Float32Array(N);
  for (let i = 0; i < N; i++){
    const j = (i + 1) % N, a = (v[j] * v[j] - v[i] * v[i]) / (2 * seg[i]), q = v[i] / vT;
    const am = C.acc * g * Math.max(.1, 1 - Math.pow(Math.min(q, 1), 2.2)), bm = C.brk * g * (.55 + .45 * q * q);
    let th, br = 0;
    if (q > .993) th = 1;
    else if (a > .3) th = clamp(.42 + .58 * a / am, 0, 1);
    else if (a < -1.2){ th = 0; br = clamp(-a / bm, 0, 1); }
    else th = clamp(.2 + .5 * q * q, 0, .8);
    thr[i] = th; brk[i] = br;
    const kmh = v[i] * 3.6; let gr = 1;
    for (let k = 1; k < C.gears.length; k++) if (kmh >= C.gears[k]) gr = k + 1;
    gear[i] = gr;
    const lo = C.gears[gr - 1], hi = gr < C.gears.length ? C.gears[gr] : C.vTop;
    rpm[i] = C.rpm[0] + (C.rpm[1] - C.rpm[0]) * clamp((kmh - lo) / Math.max(1, hi - lo), 0, 1);
  }
  Object.assign(p, {t, T: t[N], tS: [t[T.sec[0]], t[T.sec[1]]], thr: Float32Array.from(gsm(thr, 1.5)), brk: Float32Array.from(gsm(brk, 1)), gear, rpm});
  return p;
}
function mkProf(T, cls, si){
  const key = cls + si;
  if (T.pf[key]) return T.pf[key];
  const g = calib(T, cls), Ln = getLine(T, si);
  return (T.pf[key] = derive(T, {cls, si, g, n: Ln.n, X: Ln.X, Z: Ln.Z, seg: Ln.seg, v: vprof(Ln.K, Ln.seg, CLS[cls], g)}));
}
function variant(T, base, seed, sig){
  const r = rng(seed), N = T.N, v = Float64Array.from(base.v), n = Float64Array.from(base.n), lim = T.w / 2 - .9;
  for (const c of T.corners){
    const av = gauss(r) * sig, an = gauss(r) * .5, ctr = c.apex - 5, w = 11;
    for (let d = -33; d <= 33; d++){ const i = (ctr + d + N) % N, e = Math.exp(-(d * d) / (w * w)); v[i] *= 1 + av * e; n[i] += an * e; }
  }
  for (let i = 0; i < N; i++) n[i] = clamp(n[i], -lim, lim);
  const er = addErrs(T, base, v, seed, sig), a = lineArr(T, n);
  return errInputs(derive(T, {cls: base.cls, si: base.si, g: base.g, n, X: a.X, Z: a.Z, seg: a.seg, v}), er);
}
function idxAt(p, tn, h){
  const t = p.t, N = p.v.length;
  let i = h.hi | 0;
  if (i >= N || t[i] > tn) i = 0;
  while (i < N - 1 && t[i + 1] <= tn) i++;
  h.hi = i;
  return i + clamp((tn - t[i]) / Math.max(1e-6, t[i + 1] - t[i]), 0, 1);
}
const tAtF = (p, fi) => { const i = Math.min(p.v.length - 1, Math.floor(fi)); return p.t[i] + (fi - i) * (p.t[i + 1] - p.t[i]); };

// ---------- gara simulata ----------
let R = null;
function startRace(id, seed){
  const T = buildTrack(id), M = T.M, r = rng(seed), cars = [];
  const opp = OPP.slice();
  for (let k = opp.length - 1; k > 0; k--){ const j = Math.floor(r() * (k + 1)); const s = opp[k]; opp[k] = opp[j]; opp[j] = s; }
  let oi = 0;
  FIELD[M.ser].forEach((d, k) => {
    const cls = d[0], C = CLS[cls], drvs = d[3] ? TEAM[d[3]] : [opp[oi++ % opp.length]], dv = DRV[drvs[0]];
    const c = {k, cls, model: d[1], num: d[2], team: !!d[3], you: d[3] === 1, drvs, di: 0, drv: drvs[0],
      si: dv ? dv.si : Math.floor(r() * 3), skill: dv ? dv.sk : 1.0009 + gauss(r) * .0034, cons: d[3] ? .0021 : .0014 + r() * .0018,
      lapT: -k * .35, lapStart: 0, lap: 0, sec: 0, sp: [0, 0], last: 0, lastS: null, best: 0, db: {},
      e: 1, fuel: C.tank, wear: [1, 1, 1, 1], tyreAge: 0, tset: 0, tyreSt: d[3] === 1 ? 2 : (r() < .5 ? 1 : 2), stint: 1, stintLaps: 0, stintT0: 0, stops: 0,
      pit: 0, fin: false, finT: 0, fi: 0, hi: 0, lat: 0, latT: 0, hist: [], seed: 0, outLap: false, pace: 1, lp: null, dm: newDmg(), bw: [1, 1, 1, 1], el: mkEl(cls)};
    c.prof = mkProf(T, cls, c.si);
    cars.push(c);
  });
  R = {T, M, cars, t: 0, dur: M.h * 3600, rnd: r, seed, msgs: [], lastMsg: -99, cb: {}, flag: null, nextFlag: 700 + r() * 900, done: false, doneT: 0, ff: true,
    lastTraffic: -99, lastTyre: -99, lastGapLap: 0, rid: (R ? R.rid : 0) + 1, you: cars.find(c => c.you), mate: cars.find(c => c.team && !c.you), air: 19, trkT: 27, lapsSeen: 0};
  cars.forEach(c => newLap(c, 0));
  const target = R.dur * (.36 + r() * .04);
  let forced = false;
  while (R.t < target){ stepRace(.5); if (!forced && R.t > target - 420){ forced = true; contact(R.you, 1, 1); } }
  R.ff = false;
  R.msgs = R.msgs.slice(-6);
  say('info', 'Collegato alla ' + M.race + ': sei in gara con la #' + R.you.num + '. Dati simulati.', true);
}
function say(k, tx, force){
  if (!force && R.t - R.lastMsg < 7) return;
  R.lastMsg = R.t;
  R.msgs.push({t: R.t, k, tx});
  if (R.msgs.length > 40) R.msgs.splice(0, R.msgs.length - 40);
  if (!R.ff){ UI.radioDirty = true; speak(tx); }
}
const needOf = c => CLS[c.cls].cons / 100 * R.T.L / 7004;
const lapEst = c => c.prof.T * c.skill;
function boxIn(c){ const need = needOf(c); let e = c.e, k = 0; do { e -= need; k++; } while (e >= need * 1.12 && k < 99); return k; }
function newLap(c, tc){
  c.lapStart = tc; c.sec = 0; c.sp = [0, 0]; c.hi = 0;
  let p = c.skill * (1 + .0006 * c.tyreAge) * (1 - .00016 * c.stintLaps) * (1 + gauss(R.rnd) * c.cons);
  if (c.outLap) p *= 1.011;
  if (CLS[c.cls].r <= 1.035) p *= 1 + Math.abs(gauss(R.rnd)) * .0011;
  if (R.flag) p *= 1.003;
  p *= 1 + dmgPen(c.dm);
  if (c.dm.flat.some(Boolean)) p *= 1.2;
  c.pace = p;
  c.seed = Math.floor(R.rnd() * 1e9);
  c.lp = c.team ? variant(R.T, c.prof, c.seed, .011) : null;
}
function lapDone(c, tc){
  const C = CLS[c.cls], T = R.T, kL = T.L / 7004, rr = R.rnd;
  const ltm = tc - c.lapStart, s1 = c.sp[0], s2 = c.sp[1] - c.sp[0], s3 = ltm - c.sp[1];
  const wasOut = c.outLap; c.outLap = false;
  c.lap++;
  const clean = !wasOut && c.lap > 1;
  c.last = ltm; c.lastS = [s1, s2, s3];
  let pb = false;
  if (clean){
    if (!c.best || ltm < c.best) c.best = ltm;
    const d = c.db[c.drv] || (c.db[c.drv] = {t: 0, s: [0, 0, 0], lp: null, pace: 1, n: 0});
    if (!d.t || ltm < d.t){ d.t = ltm; d.lp = c.lp || c.prof; d.pace = c.pace; d.n = c.lap; pb = true; }
    for (let k = 0; k < 3; k++) if (!d.s[k] || c.lastS[k] < d.s[k]) d.s[k] = c.lastS[k];
    const cb = R.cb[c.cls] || (R.cb[c.cls] = {t: 0, by: '', num: 0, s: [0, 0, 0]});
    if (!cb.t || ltm < cb.t){
      if (c.you && !R.ff && cb.t) say('good', 'Giro più veloce della classe: ' + lt(ltm) + '. Grande!', true);
      cb.t = ltm; cb.by = c.drv; cb.num = c.num;
    }
    for (let k = 0; k < 3; k++) if (!cb.s[k] || c.lastS[k] < cb.s[k]) cb.s[k] = c.lastS[k];
  }
  const used = C.cons / 100 * kL * (1 + gauss(rr) * .015), fu = C.fuelL * kL * (1 + gauss(rr) * .015);
  c.e = Math.max(0, c.e - used); c.fuel = Math.max(0, c.fuel - fu);
  const wr = T.side < 0 ? [1.9, 1.5, 1.45, 1.25] : [1.5, 1.9, 1.25, 1.45];
  for (let k = 0; k < 4; k++) c.wear[k] = Math.max(.05, c.wear[k] - wr[k] / 100 * kL * (1 + gauss(rr) * .08));
  for (let k = 0; k < 4; k++) c.bw[k] = Math.max(.05, c.bw[k] - (k < 2 ? .0032 : .0024) * kL * (1 + (k % 2 === 0 ? .06 : -.04) * (T.side < 0 ? 1 : -1)));
  if (c.team){ if (rr() < .06) c.el.bias = clamp(c.el.bias + (rr() < .5 ? -.002 : .002), .5, .6); if (rr() < .04) c.el.tc = clamp(c.el.tc + (rr() < .5 ? -1 : 1), 1, c.el.tcMax); }
  c.tyreAge++; c.stintLaps++;
  if (c.team) c.hist.push({n: c.lap, t: ltm, s: c.lastS.slice(), drv: c.drv, si: c.si, seed: c.seed, pace: c.pace, out: wasOut, clean, used, fu, wear: (c.wear[0] + c.wear[1] + c.wear[2] + c.wear[3]) / 4, box: false, pb, err: c.lp && c.lp.err ? c.lp.err : null});
  if (c.you) UI.lapsDirty = true;
  if (tc >= R.dur){
    c.fin = true; c.finT = tc;
    if (c.you && !R.ff){ const oc = order().filter(o => o.cls === c.cls); say('good', 'Bandiera a scacchi! Chiudi ' + (oc.indexOf(c) + 1) + 'º di classe. Grazie ragazzi.', true); }
    return;
  }
  if (c.you) radioLap(c, ltm, pb, wasOut);
  const lapsLeft = (R.dur - tc) / lapEst(c), need = needOf(c);
  if ((c.e < need * 1.12 || c.fuel < C.fuelL * kL * 1.1 || c.dm.wing || c.dm.flat.some(Boolean)) && lapsLeft > .9) pitIn(c, tc);
  newLap(c, tc);
}
function pitIn(c, tc){
  const C = CLS[c.cls], kL = R.T.L / 7004, need = needOf(c), rr = R.rnd;
  const lapsLeft = Math.max(0, (R.dur - tc) / lapEst(c)) + 1;
  const tgt = Math.min(1, lapsLeft * need * 1.03 + need * .4), add = Math.max(0, tgt - c.e);
  c.tset++;
  const dmg = c.dm, est = repairEst(dmg), fix = hasDmg(dmg) && (heavy(dmg) || dmgPen(dmg) * lapEst(c) * Math.max(0, lapsLeft - 1) > est * 1.1);
  const tyres = c.tset >= c.tyreSt || Math.min(c.wear[0], c.wear[1], c.wear[2], c.wear[3]) < .4 || dmg.flat.some(Boolean);
  const swap = c.team && c.stint % 2 === 0;
  const stat = 4.5 + add * 32 + (tyres ? 13 : 0) + (swap ? 5 : 0) + (fix ? est : 0) + rr() * 1.5;
  c.pit = R.M.pit + stat;
  c.pitInfo = {tyres, add, swap, stat, fix: fix ? est : 0};
  if (fix) c.dm = Object.assign(newDmg(), {log: dmg.log});
  else if (tyres) dmg.flat = [false, false, false, false];
  c.e = Math.min(1, c.e + add); c.fuel = Math.min(C.tank, c.fuel + add / need * C.fuelL * kL);
  if (tyres){ c.wear = [1, 1, 1, 1]; c.tyreAge = 0; c.tset = 0; }
  c.stops++; c.stint++; c.stintLaps = 0; c.outLap = true;
  if (c.hist.length) c.hist[c.hist.length - 1].box = true;
  if (swap){
    c.di = (c.di + 1) % c.drvs.length; c.drv = c.drvs[c.di];
    const dv = DRV[c.drv]; c.si = dv.si; c.skill = dv.sk; c.prof = mkProf(R.T, c.cls, c.si); c.relabel = true;
  }
  if (c.you && !R.ff) say('box', 'Box, box. ' + (tyres ? 'Gomme nuove, ' : 'Stesse gomme, ') + (C.ve ? "energia" : 'carburante') + ' al ' + Math.round(c.e * 100) + '%' + (c.pitInfo.fix ? ', ripariamo i danni (+' + c.pitInfo.fix + ' s)' : '') + (swap ? ', cambio pilota: entra ' + c.drv : '') + '.', true);
}
function pitOut(c){
  c.stintT0 = R.t;
  if (c.you && !R.ff && c.pitInfo) say('good', 'Sosta fatta: ' + nf(c.pitInfo.stat, 1) + ' secondi da fermi. In pista ' + c.drv + ', spingi.', true);
}
function radioLap(c, ltm, pb, wasOut){
  if (R.ff && R.t < R.dur * .3) return;
  const C = CLS[c.cls], k = boxIn(c), lapsLeft = (R.dur - R.t) / lapEst(c);
  if (pb && !wasOut && c.lap > 2) say('good', 'Giro ' + c.lap + ' in ' + lt(ltm) + ': è il tuo migliore. Continua così.');
  if (lapsLeft > k + .5){
    if (k === 3) say('box', (C.ve ? 'Energia' : 'Carburante') + ' per 3 giri: box alla fine del giro ' + (c.lap + 3) + '.', true);
    else if (k === 1) say('box', 'Box, box: rientra alla fine di questo giro.', true);
  }
  if (hasDmg(c.dm) && !heavy(c.dm) && c.lap - (R.lastDmgLap || 0) >= 8){ R.lastDmgLap = c.lap; const est = repairEst(c.dm), l1 = dmgPen(c.dm) * lapEst(c); say('info', 'I danni ci costano circa ' + nf(l1, 2) + ' secondi al giro. ' + (l1 * lapsLeft > est * 1.1 ? 'Li ripariamo alla prossima sosta: circa ' + est + ' secondi.' : 'Non conviene ripararli: la riparazione costa ' + est + ' secondi.')); }
  if (c.lap - R.lastGapLap >= 6 && !R.ff){
    R.lastGapLap = c.lap;
    const oc = order().filter(o => o.cls === c.cls), i = oc.indexOf(c), ah = oc[i - 1], bh = oc[i + 1];
    let tx = 'Sei ' + (i + 1) + 'º di classe.';
    if (ah) tx += ' Davanti la #' + ah.num + ' a ' + nf(gapSec(ah, c), 1) + ' secondi.';
    if (bh) tx += ' Dietro la #' + bh.num + ' a ' + nf(gapSec(c, bh), 1) + '.';
    say('info', tx);
  }
}
function stepRace(dt){
  R.t += dt;
  for (const c of R.cars){
    if (c.fin) continue;
    if (c.pit > 0){
      c.pit -= dt;
      if (c.pit > 0) continue;
      c.lapT = -c.pit; c.pit = 0; pitOut(c);
    } else c.lapT += dt;
    let p = c.lp || c.prof;
    if (c.lapT >= p.T * c.pace){
      const over = c.lapT - p.T * c.pace;
      lapDone(c, R.t - over);
      if (c.fin){ c.fi = 0; continue; }
      if (c.pit > 0){ c.lapT = 0; c.fi = 0; continue; }
      c.lapT = over; p = c.lp || c.prof;
    }
    const tn = Math.max(0, c.lapT) / c.pace;
    while (c.sec < 2 && tn >= p.tS[c.sec]){ c.sp[c.sec] = R.t - (tn - p.tS[c.sec]) * c.pace - c.lapStart; c.sec++; }
    c.fi = idxAt(p, tn, c);
  }
  if (R.t > 90) for (const c of R.cars){ if (c.pit > 0 || c.fin) continue; if (R.rnd() < (CLS[c.cls].r > 1.05 ? .85 : .55) / 3600 * dt) contact(c, pickZ(), R.rnd() < .22 ? 2 : 1); }
  if (R.flag && R.t > R.flag.until){ R.flag = null; say('info', 'Pista libera: bandiera verde in tutti i settori.', true); }
  if (!R.flag && R.t > R.nextFlag && R.t < R.dur - 400){
    const s = Math.floor(R.rnd() * 3), why = ['un\'auto ferma a bordo pista', 'detriti in traiettoria', 'un testacoda'][Math.floor(R.rnd() * 3)];
    R.flag = {s, until: R.t + 30 + R.rnd() * 45}; R.nextFlag = R.t + 900 + R.rnd() * 1300;
    say('flag', 'Bandiera gialla nel settore ' + (s + 1) + ' per ' + why + ': rallenta e niente sorpassi.', true);
  }
  if (!R.done && R.t > R.dur && R.cars.every(c => c.fin)){ R.done = true; R.doneT = R.t; }
}
const dist = c => c.lap + (c.pit > 0 || c.fin ? 0 : c.fi / R.T.N);
const order = () => R.cars.slice().sort((a, b) => (dist(b) - dist(a)) || ((a.finT || 0) - (b.finT || 0)));
const gapSec = (a, b) => (dist(a) - dist(b)) * lapEst(b);
function gapStr(a, b){ const d = dist(a) - dist(b); if (d >= 1){ const n = Math.floor(d); return '+' + giri(n); } return '+' + (d * lapEst(b)).toFixed(3); }
function liveChecks(){
  const c = R.you, T = R.T; if (c.pit > 0 || c.fin) return;
  // micro errori appena fatti: l'ingegnere li dice via radio
  const lp = c.lp; if (lp && lp.err) for (const e of lp.err){ if (e.said || !(c.fi > e.b && c.fi - e.b < 260)) continue; e.said = true; say('info', ERRT[e.k].n + ' in curva ' + e.n + ': ' + nf(e.loss, 2) + ' s persi. ' + ERRT[e.k].fix); break; }
  if (R.t - R.lastTraffic > 55){
    const sl = R.cars.filter(o => o !== c && o.pit <= 0 && !o.fin && CLS[o.cls].r > CLS[c.cls].r + .02 && ((o.fi - c.fi + T.N) % T.N) * T.ds < 400);
    if (sl.length){ R.lastTraffic = R.t; const by = {}; sl.forEach(o => { const n = CLS[o.cls].n; by[n] = (by[n] || 0) + 1; }); say('warn', 'Traffico nei prossimi 400 metri: ' + Object.keys(by).map(n => by[n] + ' ' + n).join(' e ') + '. Scegli bene dove passare.'); }
  }
  if (c.tt && R.t - R.lastTyre > 160){ const k = c.tt.findIndex(t => t > 103); if (k >= 0){ R.lastTyre = R.t; say('warn', TYL[k] + ' a ' + Math.round(c.tt[k]) + ' gradi: alleggerisci in ingresso curva per un giro.'); } }
}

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
  LV.sBody = $('#sT tbody'); LV.lBody = $('#lT tbody');
}
function scol(c, k, t){ const cb = R.cb[c.cls], d = c.db[c.drv]; if (cb && cb.s[k] && t <= cb.s[k] + 5e-4) return 'pur'; if (d && d.s[k] && t <= d.s[k] + 5e-4) return 'grn'; return 'yel'; }
const flagOf = () => R.t >= R.dur ? 'chk' : R.flag ? 'yel' : 'grn';
const FLC = {grn: '#30D158', yel: '#FFD60A', chk: 'repeating-conic-gradient(#fff 0 25%, #000 0 50%) 50% / 6px 6px'};
function updHead(){
  const c = R.you, C = CLS[c.cls], oc = order().filter(x => x.cls === c.cls), fl = flagOf();
  R.air = 18.5 + 3 * Math.sin(R.t / 9000 * Math.PI); R.trkT = R.air + 7 + 3 * Math.sin(R.t / 7000 * Math.PI + 1);
  LV.hFlag.style.background = FLC[fl];
  LV.hFlag.title = fl === 'chk' ? 'Bandiera a scacchi' : fl === 'yel' ? 'Bandiera gialla' : 'Bandiera verde';
  LV.hTrk.textContent = R.M.race;
  LV.hPos.innerHTML = 'P' + (oc.indexOf(c) + 1) + '<span class="hq3"> ' + C.n + '</span>';
  LV.hLeft.textContent = R.t >= R.dur ? (R.done ? 'Finita' : 'Ultimo giro') : hms(R.dur - R.t);
}
function gapS(a, b){ const d = dist(a) - dist(b); return d >= 1 ? giri(Math.floor(d)) : nf(d * lapEst(b), 1) + ' s'; }
// classifica di classe nella dashboard del pilota: i primi tre e le auto intorno
function updPStand(){
  const me = R.you, list = order().filter(c => c.cls === me.cls), ul = $('#pStand'); if (!ul) return;
  const h = ul.clientHeight || 300, rows = clamp(Math.floor((h + 3) / 35), 4, 14);
  $('#pStT').textContent = 'Classifica · ' + CLS[me.cls].n;
  ul.innerHTML = standRows(list, me, rows);
}
// andamento del delta lungo il giro in corso: sopra lo zero si perde, sotto si guadagna
const DT = {lap: -1, rid: -1, v: new Float32Array(160)};
function drawDTr(c, delta){
  const box = $('#dTr'); if (!box) return;
  // il delta si ricava dai profili del giro: tutta la parte già fatta, anche aprendo la pagina a metà giro
  const n = DT.v.length, N = R.T.N, k = Math.min(n - 1, Math.floor(c.fi / N * n)), p = c.lp || c.prof, d = c.db[c.drv];
  DT.v.fill(NaN);
  if (delta != null && d && d.lp) for (let q = 0; q <= k; q++){ const fi = Math.min(c.fi, q / (n - 1) * N); DT.v[q] = tAtF(p, fi) * c.pace - tAtF(d.lp, fi) * d.pace; }
  const W = box.clientWidth, H = box.clientHeight, svg = box.firstElementChild; if (!W || !H) return;
  let mx = .3; for (const v of DT.v) if (v === v) mx = Math.max(mx, Math.abs(v));
  const X = q => (q / (n - 1) * W).toFixed(1), Y = v => (H / 2 + v / mx * (H / 2 - 4)).toFixed(1);
  let pa = '', pl = '', st = -1;
  for (let q = 0; q < n; q++){ const v = DT.v[q]; if (v !== v) continue; if (st < 0){ st = q; pa = 'M' + X(q) + ' ' + Y(0); pl = 'M' + X(q) + ' ' + Y(v); } else pl += 'L' + X(q) + ' ' + Y(v); pa += 'L' + X(q) + ' ' + Y(v); }
  let last = -1; for (let q = n - 1; q >= 0; q--) if (DT.v[q] === DT.v[q]){ last = q; break; }
  if (last >= 0) pa += 'L' + X(last) + ' ' + Y(0) + 'Z';
  const cx = X(k);
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
  svg.innerHTML = '<defs><clipPath id="dtU"><rect x="0" y="0" width="' + W + '" height="' + (H / 2) + '"/></clipPath><clipPath id="dtD"><rect x="0" y="' + (H / 2) + '" width="' + W + '" height="' + (H / 2) + '"/></clipPath></defs>' +
    '<line x1="0" x2="' + W + '" y1="' + (H / 2) + '" y2="' + (H / 2) + '" stroke="#3A3C42"/>' + (pa ? '<path d="' + pa + '" fill="#FF453A" fill-opacity=".28" clip-path="url(#dtD)"/><path d="' + pa + '" fill="#30D158" fill-opacity=".28" clip-path="url(#dtU)"/><path d="' + pl + '" fill="none" stroke="#fff" stroke-width="2"/>' : '') +
    '<line x1="' + cx + '" x2="' + cx + '" y1="0" y2="' + H + '" stroke="#fff" stroke-opacity=".35" stroke-dasharray="3 3"/><text x="4" y="14" font-size="12" fill="#9AA1AB">−' + nf(mx, 1) + ' s</text><text x="4" y="' + (H - 4) + '" font-size="12" fill="#9AA1AB">+' + nf(mx, 1) + ' s</text>';
}
function updPilota(){
  const c = R.you, T = R.T, C = CLS[c.cls], p = c.lp || c.prof, inPit = c.pit > 0 || c.fin;
  const i = Math.min(T.N - 1, Math.floor(c.fi)), f = c.fi - i, ord = order(), oc = ord.filter(x => x.cls === c.cls), pos = oc.indexOf(c);
  const el = R.t - c.lapStart, d = c.db[c.drv];
  LV.cName.textContent = 'Delta sul migliore di ' + c.drv;
  let delta = null;
  if (d && d.lp && !inPit && !c.outLap) delta = tAtF(p, c.fi) * c.pace - tAtF(d.lp, c.fi) * d.pace;
  drawDTr(c, delta);
  if (delta == null){
    LV.dVal.textContent = '–'; LV.dVal.className = 'big dl'; LV.dBar.style.cssText = 'left:50%;width:0';
    LV.dState.className = 'dst'; LV.dState.textContent = c.fin ? 'Arrivato' : inPit ? 'Ai box' : c.outLap ? 'Giro di uscita dai box' : 'Ancora nessun giro di riferimento';
  } else {
    const dt = sg(delta, 2); LV.dVal.textContent = dt; LV.dVal.className = 'big dl ' + (delta < 0 ? 'f' : 's') + (dt.length > 5 ? ' l6' : '');
    const w = clamp(Math.abs(delta), 0, 1) * 50;
    LV.dBar.style.cssText = delta < 0 ? 'left:' + (50 - w) + '%;width:' + w + '%;background:#30D158' : 'left:50%;width:' + w + '%;background:#FF453A';
    LV.dState.className = 'dst ' + (delta < 0 ? 'f' : 's'); LV.dState.textContent = delta < 0 ? 'Più veloce' : 'Più lento';
  }
  LV.tCur.textContent = c.fin ? 'Arrivato' : c.pit > 0 ? 'Box ' + nf(c.pit, 0) + ' s' : lt(el);
  LV.tLast.textContent = lt(c.last); LV.tBest.textContent = d ? lt(d.t) : '–';
  let sh = '';
  for (let k = 0; k < 3; k++){
    let t = 0, old = false;
    if (!inPit && k < 2 && c.sec > k) t = k === 0 ? c.sp[0] : c.sp[1] - c.sp[0];
    if (!t){ t = c.lastS ? c.lastS[k] : 0; old = true; }
    sh += '<div class="sec ' + (t ? scol(c, k, t) : '') + (old ? ' old' : '') + '"><span>Settore ' + (k + 1) + '</span><b class="big">' + (t ? lt(t) : '–') + '</b></div>';
  }
  LV.secs.innerHTML = sh;
  // posizione e distacchi nella classe
  LV.pPos.textContent = 'P' + (pos + 1);
  LV.pCls.textContent = C.n + ' · P' + (ord.indexOf(c) + 1) + ' assoluta';
  const ah = oc[pos - 1], bh = oc[pos + 1];
  LV.pAh.textContent = ah ? gapS(ah, c) : '–';
  LV.pAhN.textContent = ah ? '#' + ah.num + ' ' + ah.drv + (ah.pit > 0 ? ' · ai box' : '') : 'Sei in testa alla classe';
  LV.pBh.textContent = bh ? gapS(c, bh) : '–';
  LV.pBhN.textContent = bh ? '#' + bh.num + ' ' + bh.drv + (bh.pit > 0 ? ' · ai box' : '') : 'Nessuno dietro';
  // energia
  const need = needOf(c), lapsE = c.e / need, lapsRace = Math.max(0, (R.dur - R.t) / lapEst(c)), k = boxIn(c);
  LV.eLbl.textContent = C.ve ? 'Energia virtuale' : 'Carburante';
  LV.eBig.textContent = Math.round(c.e * 100) + '%';
  LV.eLaps.textContent = nf(lapsE, 1) + ' giri';
  LV.eBar.style.width = (c.e * 100).toFixed(1) + '%'; LV.eBar.style.background = c.e > .3 ? '#fff' : c.e > .12 ? '#FFD60A' : '#FF453A';
  const h5 = c.hist.filter(x => !x.out).slice(-5), avgU = h5.length ? h5.reduce((a, x) => a + (C.ve ? x.used * 100 : x.fu), 0) / h5.length : (C.ve ? need * 100 : C.fuelL * T.L / 7004);
  LV.eCons.textContent = nf(avgU, 2) + (C.ve ? '%' : ' L');
  LV.eStops.textContent = c.fin ? '0' : String(Math.max(0, Math.ceil((lapsRace - lapsE) / Math.floor(1 / need) - .02)));
  LV.eBox2.textContent = c.fin ? 'Gara finita' : lapsRace <= k + .3 ? 'Arrivi alla fine senza fermarti' : k <= 1 ? 'Box a fine di questo giro' : 'Box a fine giro ' + (c.lap + k) + ', tra ' + k + ' giri';
  // guida
  const v = inPit ? 0 : p.v[i] * 3.6 / c.pace;
  LV.gS.textContent = Math.round(v); LV.gG.textContent = inPit ? 'N' : p.gear[i];
  LV.pT.style.width = (inPit ? 0 : p.thr[i] * 100) + '%'; LV.pB.style.width = (inPit ? 0 : p.brk[i] * 100) + '%';
  const rpm = inPit ? 2600 : p.rpm[i] + (f - .5) * 60;
  LV.rB.style.clipPath = 'inset(0 ' + (100 - clamp((rpm - 2500) / (C.rpm[1] - 2500), 0, 1) * 100).toFixed(1) + '% 0 0)';
  LV.rV.textContent = nf(Math.round(rpm / 10) * 10) + ' giri/min';
  // gomme
  const tt = c.tt || [80, 80, 80, 80], aw = (c.wear[0] + c.wear[1] + c.wear[2] + c.wear[3]) / 4;
  LV.tyQ.innerHTML = [0, 1, 2, 3].map(q => '<div class="tq"><span class="lb2">' + TYN[q] + ' <span class="tw' + (c.dm.flat[q] ? ' red">forata' : '">' + Math.round(c.wear[q] * 100) + '%') + '</span></span><b class="big" style="color:' + tcol(tt[q]) + '">' + Math.round(tt[q]) + '°</b></div>').join('');
  LV.tyD.textContent = (c.tyreAge ? 'Gomme da ' + giri(c.tyreAge) : 'Gomme nuove') + ' · gomma rimasta ' + Math.round(aw * 100) + '%';
}
function buildChips(){
  const cl = [...new Set(R.cars.map(c => c.cls))];
  if (prefs.cls !== 'all' && !cl.includes(prefs.cls)) prefs.cls = 'all';
  LV.sChips.innerHTML = [['all', 'Tutte', '']].concat(cl.map(k => [k, CLS[k].n, CLS[k].col])).map(a => '<button type="button" class="chip" data-c="' + a[0] + '" aria-pressed="' + (prefs.cls === a[0]) + '">' + (a[2] ? '<i style="background:' + a[2] + '"></i>' : '') + a[1] + '</button>').join('');
  LV.mLeg.innerHTML = cl.map(k => '<span><i style="background:' + CLS[k].col + '"></i>' + CLS[k].n + '</span>').join('') + '<span><i style="background:#fff"></i>Tu</span>';
}
function updStand(){
  const ord = order(), list = prefs.cls === 'all' ? ord : ord.filter(c => c.cls === prefs.cls);
  LV.sInfo.textContent = list.length + ' auto · giro ' + (ord[0].lap + (ord[0].fin ? 0 : 1)) + ' del leader';
  LV.sBody.innerHTML = list.map((c, k) => {
    const C = CLS[c.cls], st = c.fin ? 'Arrivato' : c.pit > 0 ? 'Ai box' : '';
    const gap = k === 0 ? (c.fin ? 'Vince' : 'In testa') : gapStr(list[0], c), iv = k === 0 ? '' : gapStr(list[k - 1], c);
    return '<tr class="' + (c.you ? 'you' : c.team ? 'tmc' : '') + '"><td class="m">' + (k + 1) + '</td><td class="ca"><div class="cn"><span class="cdot" style="background:' + C.col + '"></span><b>#' + c.num + '</b> ' + esc(c.drv) + (c.you ? ' (tu)' : '') + '</div><small>' + esc(c.model) + '</small></td><td class="m r">' + (st ? '<span class="pitb">' + st + '</span>' : gap) + '</td><td class="m r hq">' + iv + '</td><td class="m r hq">' + lt(c.last) + '</td><td class="m r hq2">' + c.stops + '</td></tr>';
  }).join('');
}
function updMapSide(){
  const c = R.you, T = R.T, N = T.N, ord = order(), fl = flagOf();
  LV.mFlag.textContent = fl === 'chk' ? 'Scacchi' : fl === 'yel' ? 'Gialla' : 'Verde';
  LV.mFlag.style.color = fl === 'yel' ? '#FFD60A' : fl === 'grn' ? '#30D158' : '#fff';
  LV.mFlagT.textContent = (fl === 'yel' ? 'Settore ' + (R.flag.s + 1) + ': rallenta, niente sorpassi' : fl === 'chk' ? 'Gara finita' : 'Pista libera in tutti i settori') + ' · asciutto, aria ' + Math.round(R.air) + ' °C, asfalto ' + Math.round(R.trkT) + ' °C';
  const cpos = x => ord.filter(q => q.cls === x.cls).indexOf(x) + 1;
  const me = '<li class="me"><b>#' + c.num + ' ' + esc(c.drv) + ' (tu)</b><small>' + CLS[c.cls].n + ' · P' + cpos(c) + ' di classe</small><span class="g">' + (c.fin ? '–' : c.pit > 0 ? 'box' : '0') + '</span></li>';
  if (c.pit > 0 || c.fin){ LV.mNear.innerHTML = me; return; }
  const v = T.L / lapEst(c);
  const on = R.cars.filter(o => o !== c && o.pit <= 0 && !o.fin).map(o => { let d = ((o.fi - c.fi + N) % N) * T.ds; if (d > T.L / 2) d -= T.L; return {o, d}; });
  const ah = on.filter(x => x.d > 0).sort((a, b) => a.d - b.d).slice(0, 2).reverse(), bh = on.filter(x => x.d <= 0).sort((a, b) => b.d - a.d).slice(0, 2);
  const row = x => { const o = x.o, C = CLS[o.cls]; return '<li><b><span class="cdot" style="background:' + C.col + '"></span>#' + o.num + ' ' + esc(o.drv) + '</b><small>' + C.n + ' · P' + cpos(o) + ' di classe' + (o.team ? ' · squadra' : '') + '</small><span class="g">' + (x.d > 0 ? '+' : '−') + nf(Math.abs(x.d) / v, 1) + ' s</span></li>'; };
  LV.mNear.innerHTML = ah.map(row).join('') + me + bh.map(row).join('');
}
function updTele(){
  const c = R.you, T = R.T, p = c.lp || c.prof, inP = c.pit > 0 || c.fin, i = Math.min(T.N - 1, Math.floor(c.fi));
  const th = inP ? 0 : p.thr[i], br = inP ? 0 : p.brk[i], st = inP ? 0 : clamp(Math.atan(3 * T.kap[i]) * 5, -1, 1), v = inP ? 0 : p.v[i] * 3.6 / c.pace;
  LV.iT.style.width = (th * 100).toFixed(0) + '%'; LV.iTv.textContent = Math.round(th * 100) + '%';
  LV.iB.style.width = (br * 100).toFixed(0) + '%'; LV.iBv.textContent = Math.round(br * 100) + '%';
  const w = Math.abs(st) * 50;
  LV.iS.style.cssText = st > 0 ? 'left:' + (50 - w).toFixed(1) + '%;width:' + w.toFixed(1) + '%' : 'left:50%;width:' + w.toFixed(1) + '%';
  LV.iSv.textContent = Math.abs(st) < .02 ? '0°' : Math.round(Math.abs(st) * 270) + '° ' + (st > 0 ? 'sx' : 'dx');
  LV.iV.textContent = Math.round(v); LV.iG.textContent = inP ? 'N' : p.gear[i];
  const g = c.g || {lat: 0, lon: 0}, gm = c.gm || {lat: 0, brk: 0};
  LV.gTxt.innerHTML = '<div><span class="k">In curva</span><b>' + nf(Math.abs(g.lat), 1) + ' g</b></div><div><span class="k">' + (g.lon < 0 ? 'In frenata' : 'In accelerazione') + '</span><b>' + nf(Math.abs(g.lon), 1) + ' g</b></div><div><span class="k">Max in curva nel giro</span><b>' + nf(gm.lat, 1) + ' g</b></div><div><span class="k">Max in frenata nel giro</span><b>' + nf(gm.brk, 1) + ' g</b></div>';
}
function renderRadio(){
  LV.rL.innerHTML = R.msgs.slice(-14).reverse().map(m => '<li class="' + m.k + '"><span class="m">' + hms(m.t) + '</span><p>' + esc(m.tx) + '</p></li>').join('') || '<li class="info"><span class="m">–</span><p>Nessun messaggio.</p></li>';
}
function renderLaps(){
  const c = R.you, C = CLS[c.cls], h = c.hist.slice(-40).reverse();
  LV.lpTitle.textContent = 'Giri della #' + c.num + ' ' + c.model;
  LV.lTE.textContent = C.ve ? 'Energia' : 'Benzina';
  const sb = [0, 1, 2].map(k => Math.min(...c.hist.filter(x => x.clean).map(x => x.s[k]).concat([1e9])));
  LV.lBody.innerHTML = h.map(x => {
    const nt = [x.out ? 'Uscita box' : '', x.box ? 'Entra ai box' : '', x.pb ? 'Migliore' : ''].filter(Boolean).join(', ');
    return '<tr><td class="m">' + x.n + '</td><td class="hm" style="white-space:nowrap">' + esc(x.drv) + '</td><td class="m r' + (x.t === c.best ? ' pur' : '') + '">' + lt(x.t) + '</td><td class="m r">' + (x.clean && c.best ? sg(x.t - c.best) : '–') + '</td>' + x.s.map((s, k) => '<td class="m r hm' + (x.clean && s <= sb[k] + 5e-4 ? ' grn' : '') + '">' + lt(s) + '</td>').join('') + '<td class="m r">' + (C.ve ? nf(x.used * 100, 2) + '%' : nf(x.fu, 2) + ' L') + '</td><td>' + nt + '</td></tr>';
  }).join('') || '<tr><td colspan="9">Ancora nessun giro.</td></tr>';
  const cl = c.hist.filter(x => x.clean).slice(-5), mu = cl.length ? cl.reduce((a, x) => a + x.t, 0) / cl.length : 0;
  const sd = cl.length > 1 ? Math.sqrt(cl.reduce((a, x) => a + (x.t - mu) * (x.t - mu), 0) / cl.length) : 0;
  LV.lpSum.textContent = giri(c.lap) + ' completati · ' + c.stops + (c.stops === 1 ? ' sosta' : ' soste');
  LV.lpK.innerHTML = [['Migliore', lt(c.best), ' pur'], ['Ultimo', lt(c.last), ''], ['Media ultimi ' + (cl.length || 5) + ' puliti', mu ? lt(mu) : '–', ''], ['Costanza', cl.length > 1 ? '± ' + nf(sd, 2) + ' s' : '–', '']].map(r => '<article class="tl"><span class="lb">' + r[0] + '</span><b class="big' + r[2] + '">' + r[1] + '</b></article>').join('');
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
    '<g>' + cars.map(c => '<g class="mk' + (c.you ? ' you' : c.team ? ' tm' : '') + '" data-k="' + c.k + '"><circle r="' + (c.you ? 13 : c.team ? 11 : 6.5) + '" fill="' + CLS[c.cls].col + '"/>' + (c.team ? '<text>' + c.num + '</text>' : '') + '</g>').join('') + '</g>';
  MP.el = []; $$('.mk', svg).forEach(g => { MP.el[+g.dataset.k] = g; });
  MP.sec = $$('.ms', svg);
  moveMap();
}
function moveMap(){
  const T = R.T, s = MP.s;
  for (const c of R.cars){
    const g = MP.el[c.k]; if (!g) continue;
    const inP = c.pit > 0 || c.fin;
    let x, y;
    if (inP){ const i = (T.N - 8 - c.k * 2) % T.N; x = T.x[i] * s + MP.ox + T.nx[i] * T.side * 14; y = T.z[i] * s + MP.oy + T.nz[i] * T.side * 14; }
    else { const i = Math.floor(c.fi) % T.N, j = (i + 1) % T.N, f = c.fi - Math.floor(c.fi); x = (T.x[i] + (T.x[j] - T.x[i]) * f) * s + MP.ox; y = (T.z[i] + (T.z[j] - T.z[i]) * f) * s + MP.oy; }
    g.setAttribute('transform', 'translate(' + x.toFixed(1) + ',' + y.toFixed(1) + ')');
    g.classList.toggle('pit', inP);
  }
  if (MP.sec) MP.sec.forEach((p, k) => p.classList.toggle('y', !!(R.flag && R.flag.s === k)));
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
    G3 = {rd, sc, cam, sun, sky, ctl, small, grp: null, look: new THREE.Vector3(), hd: 0, focus: R.you.k, mode: prefs.cam, snap: true, tv: [], tvi: -1, line: null, cmp: {on: pendingCmp, t: 0, play: true, sp: 1, ha: {hi: 0}, hb: {hi: 0}, gh: [], ln: []}, vA: new THREE.Vector3(), vB: new THREE.Vector3(), lastT: new THREE.Vector3(), rid: 0};
    const rs = () => { const p = cv.parentElement, w = p ? p.clientWidth : 0, h = p ? p.clientHeight : 0; if (!w || !h) return; rd.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
    G3.rs = rs; const ro3 = new ResizeObserver(rs); ro3.observe(st); if ($('#stage2')) ro3.observe($('#stage2')); rs();
    st.addEventListener('pointerdown', e => { if (e.target.closest('.hud')) return; if (G3 && G3.ctl && (G3.mode === 'segui' || G3.mode === 'alto' || G3.mode === 'tv' || G3.mode === 'vicino')) setCam('libera'); }, true);
    build3D();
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
function relabel(c){ const sp = c.m3 && c.m3.userData.lab; if (!sp) return; sp.material.map.dispose(); sp.material.map = labTex(String(c.num), c.drv, CLS[c.cls].col, c.you); sp.material.needsUpdate = true; c.relabel = false; }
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
function vCar(){ let c = R.cars[VW.k]; if (!c || !c.team) c = R.you; VW.k = c.k; return c; }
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
// display del volante: quello che il pilota legge durante il giro (800 x 512)
function vDraw(c){
  const x = vCanvas();
  const W = 800, H = 512, T = R.T, C = CLS[c.cls], p = c.lp || c.prof, inP = c.pit > 0 || c.fin, i = Math.min(T.N - 1, Math.floor(c.fi)), e = c.el;
  const F = (w, s) => { x.font = w + ' ' + s + 'px "Barlow Condensed", "Arial Narrow", Arial, sans-serif'; };
  const box = (bx, by, bw, bh, lab, val, col, bg, vs) => {
    x.fillStyle = bg || '#10141a'; x.fillRect(bx, by, bw, bh); if (!bg){ x.strokeStyle = '#2b333e'; x.lineWidth = 2; x.strokeRect(bx + 1, by + 1, bw - 2, bh - 2); }
    F(600, 25); x.fillStyle = bg ? 'rgba(0,0,0,.72)' : '#9aa7b6'; x.textAlign = 'left'; x.textBaseline = 'top'; x.fillText(lab, bx + 9, by + 6, bw - 16);
    F(700, vs || Math.min(50, bh - 30)); x.fillStyle = col || '#fff'; x.textAlign = 'right'; x.textBaseline = 'alphabetic'; x.fillText(val, bx + bw - 9, by + bh - 10, bw - 14);
  };
  x.fillStyle = '#04060a'; x.fillRect(0, 0, W, H);
  [['TC', e.tc], ['TAGLIO', e.cut], ['ABS', e.absMax ? e.abs : '–'], ['MAPPA', e.map], ['FRENI', nf(e.bias * 100, 1)], ['MIG', e.migMax ? e.mig : '–']].forEach((q, k) => box(6 + k * 132, 6, 126, 80, q[0], String(q[1]), '#fff', null, 48));
  const tt = c.tt || [80, 80, 80, 80];
  ['AS', 'AD', 'PS', 'PD'].forEach((n, k) => { const bx = 6 + (k % 2) * 130, by = 94 + Math.floor(k / 2) * 106; box(bx, by, 124, 100, n + ' ' + Math.round(150 + .25 * tt[k]), Math.round(tt[k]) + '°', tcol(tt[k]), null, 52); });
  const need = needOf(c), lapsE = c.e / need;
  box(6, 306, 254, 98, C.ve ? 'ENERGIA' : 'BENZINA', Math.round(c.e * 100) + '%  ' + nf(lapsE, 1) + ' g', c.e > .3 ? '#fff' : c.e > .12 ? '#FFD60A' : '#FF453A', null, 48);
  x.fillStyle = inP ? '#0A84FF' : '#f4f6f8'; x.fillRect(268, 94, 264, 216);
  F(700, 220); x.fillStyle = inP ? '#fff' : '#000'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillText(inP ? 'N' : String(p.gear[i]), 400, 280);
  box(268, 316, 264, 88, 'KM/H', String(inP ? 0 : Math.round(p.v[i] * 3.6 / c.pace)), '#fff', null, 58);
  const d = c.db[c.drv]; let dl = null; if (d && d.lp && !inP && !c.outLap) dl = tAtF(p, c.fi) * c.pace - tAtF(d.lp, c.fi) * d.pace;
  box(540, 94, 254, 112, 'DELTA', dl == null ? '–' : sg(dl, 2), dl == null ? '#fff' : dl < 0 ? '#30D158' : '#FF453A', null, 66);
  box(540, 212, 254, 94, 'ULTIMO', lt(c.last), '#fff', null, 46);
  box(540, 312, 254, 92, 'MIGLIORE', d ? lt(d.t) : '–', '#BF5AF2', null, 46);
  const oc = order().filter(o => o.cls === c.cls), pos = oc.indexOf(c);
  box(6, 412, 300, 94, 'GIRO ' + (c.lap + 1), c.fin ? 'FINE' : lt(R.t - c.lapStart), '#fff', null, 56);
  box(312, 412, 170, 94, 'POS', 'P' + (pos + 1), '#fff', null, 56);
  const k = boxIn(c), lapsRace = Math.max(0, (R.dur - R.t) / lapEst(c)), ah = oc[pos - 1];
  let gap = 'IN TESTA'; if (ah){ const dd = dist(ah) - dist(c); gap = dd >= 1 ? '+' + Math.floor(dd) + (Math.floor(dd) === 1 ? ' GIRO' : ' GIRI') : '+' + nf(dd * lapEst(c), 1) + ' s'; }
  let msg = ['DAVANTI', gap, '#fff', null];
  const er = errAt(p, i);
  if (c.pit > 0) msg = ['BOX', 'LIMITATORE', '#fff', '#0A84FF'];
  else if (c.fin) msg = ['GARA', 'FINITA', '#000', '#f4f6f8'];
  else if (R.flag && R.t < R.dur) msg = ['BANDIERA', 'GIALLA S' + (R.flag.s + 1), '#000', '#FFD60A'];
  else if (er) msg = [ERRT[er.k].s, ERRT[er.k].b, '#fff', '#FF9F0A'];
  else if (lapsRace > k + .3 && k <= 1) msg = [C.ve ? 'ENERGIA' : 'BENZINA', 'BOX ADESSO', '#fff', '#FF453A'];
  box(488, 412, 306, 94, msg[0], msg[1], msg[2], msg[3], 50);
  if (VW.tex) VW.tex.needsUpdate = true;
}
// luci di cambiata: 10 luci, verdi, rosse e blu; tutte blu che lampeggiano al limitatore
function wLeds(c, now){
  const T = R.T, C = CLS[c.cls], p = c.lp || c.prof, inP = c.pit > 0 || c.fin, i = Math.min(T.N - 1, Math.floor(c.fi));
  const rpm = inP ? 2600 : p.rpm[i], f = clamp((rpm - C.rpm[1] * .55) / (C.rpm[1] * .45), 0, 1), on = Math.round(f * 10), blink = f > .97 ? (Math.floor(now / 70) % 2 ? 2 : 1) : 0;
  const col = k => blink === 1 ? '#0A84FF' : blink === 2 ? '#15171b' : k < on ? (k < 3 ? '#30D158' : k < 7 ? '#FF453A' : '#0A84FF') : '#1d1f23';
  const key = on + '|' + blink; if (key === WH.ledKey) return; WH.ledKey = key;
  if (WH.ledCtx){ const x = WH.ledCtx; x.fillStyle = '#08090b'; x.fillRect(0, 0, 512, 64); for (let k = 0; k < 10; k++){ x.beginPath(); x.arc(28 + k * 50.6, 32, 19, 0, Math.PI * 2); x.fillStyle = col(k); x.fill(); } WH.ledTex.needsUpdate = true; }
  WH.leds.forEach((m, k) => m.material.color.set(col(k)).convertSRGBToLinear());
}
function frameWheel(dt, now){
  if (!WH.ready || !WH.grp) return;
  const c = vCar(), T = R.T, inP = c.pit > 0 || c.fin, i = Math.min(T.N - 1, Math.floor(c.fi));
  const st = inP ? 0 : clamp(Math.atan(3 * T.kap[i]) * 5, -1, 1);
  const kk = 1 - Math.exp(-dt * 10), kv = 1 - Math.exp(-dt * 7);
  WH.ang += (st * 4.712 - WH.ang) * kk; WH.yaw += (WH.yawT - WH.yaw) * kv; WH.pitch += (WH.pitchT - WH.pitch) * kv;
  WH.grp.rotation.set(0, 0, WH.ang);
  // telecamera: il volante, anche girato, resta tutto nel riquadro
  const cam = WH.cam, a = cam.aspect || 1, hv = Math.tan(cam.fov * Math.PI / 360), dd = Math.max(WH.R / (hv * .96), .5 / (hv * a * .9)), pt = .1 + WH.pitch;
  cam.position.set(Math.sin(WH.yaw) * Math.cos(pt) * dd, Math.sin(pt) * dd, Math.cos(WH.yaw) * Math.cos(pt) * dd); cam.lookAt(0, 0, 0);
  wLeds(c, now);
  WH.rd.render(WH.sc, cam);
}
// pedali e sterzo sopra il volante
function updVInputs(){
  const c = vCar(), T = R.T, p = c.lp || c.prof, inP = c.pit > 0 || c.fin, i = Math.min(T.N - 1, Math.floor(c.fi));
  const th = inP ? 0 : p.thr[i], br = inP ? 0 : p.brk[i], st = inP ? 0 : clamp(Math.atan(3 * T.kap[i]) * 5, -1, 1);
  $('#vpT').style.height = (th * 100).toFixed(1) + '%'; $('#vpTv').textContent = Math.round(th * 100) + '%';
  $('#vpB').style.height = (br * 100).toFixed(1) + '%'; $('#vpBv').textContent = Math.round(br * 100) + '%';
  const w = Math.abs(st) * 50; $('#vSt').style.cssText = st > 0 ? 'left:' + (50 - w).toFixed(1) + '%;width:' + w.toFixed(1) + '%' : 'left:50%;width:' + w.toFixed(1) + '%';
  $('#vStv').textContent = Math.abs(st) < .02 ? '0°' : Math.round(Math.abs(st) * 270) + '° ' + (st > 0 ? 'sx' : 'dx');
  const er = inP ? null : errAt(p, i), eb = $('#vErr');
  if (er){ eb.hidden = false; eb.textContent = ERRT[er.k].n; eb.style.background = ERRT[er.k].c; } else eb.hidden = true;
}
function updVHud(){
  const c = vCar(), C = CLS[c.cls], oc = order().filter(o => o.cls === c.cls), p = c.lp || c.prof, i = Math.floor(c.fi) % R.T.N, inP = c.pit > 0 || c.fin;
  $('#h4Car').innerHTML = '<b>#' + c.num + ' ' + esc(c.model) + '</b><span>' + esc(c.drv) + ' · P' + (oc.indexOf(c) + 1) + ' ' + C.n + '</span><span class="m">' + (inP ? (c.fin ? 'Arrivato' : 'Ai box') : Math.round(p.v[i] * 3.6 / c.pace) + ' km/h · marcia ' + p.gear[i]) + '</span>';
}
function drawVSel(){
  const c = vCar();
  $('#vSel').innerHTML = R.cars.filter(x => x.team).map(x => '<button type="button" class="chip" data-vk="' + x.k + '" aria-pressed="' + (x.k === c.k) + '"><i style="background:' + CLS[x.cls].col + '"></i>#' + x.num + ' ' + esc(x.drv) + '</button>').join('');
}
// classifica compatta: di classe o assoluta, con l'auto scelta evidenziata
function standRows(list, me, max){
  let rows = list.map((c, k) => ({c, k}));
  if (max && rows.length > max){ const mi = list.indexOf(me), a = clamp(mi - Math.floor(max / 2), 0, rows.length - max); rows = rows.filter(r => r.k < 3 || (r.k >= a + 3 && r.k < a + max)); }
  let prev = -1;
  return rows.map(({c, k}) => {
    const C = CLS[c.cls], gap = k === 0 ? (c.fin ? 'Vince' : 'In testa') : gapStr(list[k - 1], c), sep = prev >= 0 && k > prev + 1 ? ' sep' : ''; prev = k;
    return '<li class="' + (c === me ? 'me' : c.team ? 'tm' : '') + sep + '"><span class="m">' + (k + 1) + '</span><span class="nm"><i style="background:' + C.col + '"></i><b>#' + c.num + '</b> ' + esc(c.drv) + '</span><span class="m g">' + (c.pit > 0 ? 'box' : c.fin ? 'fine' : gap) + '</span><span class="m l">' + lt(c.last) + '</span></li>';
  }).join('');
}
function drawVStand(){
  const me = vCar(), ord = order(), list = VW.scl === 'cls' ? ord.filter(c => c.cls === me.cls) : ord;
  const ul = $('#vStand'); ul.innerHTML = standRows(list, me, 0);
  const mi = $('li.me', ul); if (mi && ul.scrollHeight > ul.clientHeight + 2) ul.scrollTop = Math.max(0, mi.offsetTop - ul.offsetTop - ul.clientHeight / 2 + mi.offsetHeight / 2);
  $$('#vScl button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.s === VW.scl)));
}

// ---------- micro errori: dove si esagera con freno, gas e sterzo ----------
const ERRT = {
  lock: {n: 'Bloccaggio', s: 'FRENO', b: 'BLOCCAGGIO', c: '#FF453A', w: 'Troppo freno all\'attacco della frenata: le ruote davanti si bloccano.', fix: 'Premi forte ma rilascia un poco appena senti il bloccaggio.'},
  late: {n: 'Frenata lunga', s: 'FRENO', b: 'TROPPO TARDI', c: '#FF9F0A', w: 'Frenata in ritardo: l\'auto allarga e manca l\'apice.', fix: 'Anticipa la frenata di qualche metro: esci più forte.'},
  spin: {n: 'Pattinamento', s: 'GAS', b: 'PATTINA', c: '#FFD60A', w: 'Gas troppo presto e troppo deciso in uscita: le ruote dietro pattinano e il controllo trazione taglia.', fix: 'Apri il gas più dolce finché lo sterzo non torna dritto.'},
  lift: {n: 'Gas alzato', s: 'GAS', b: 'ALZATO', c: '#64D2FF', w: 'Piede alzato a metà curva: l\'auto si scompone e perde velocità.', fix: 'Tieni un filo di gas costante fino all\'apice.'},
  steer: {n: 'Troppo sterzo', s: 'STERZO', b: 'SOTTOSTERZO', c: '#BF5AF2', w: 'Troppo angolo di sterzo: le gomme davanti scivolano.', fix: 'Entra un poco più piano e gira meno il volante.'}
};
const ERRK = ['lock', 'late', 'spin', 'lift', 'steer'], ERRW = [.28, .17, .28, .13, .14];
function errAt(p, i){ if (!p || !p.err) return null; for (const e of p.err) if (e.a <= e.b ? i >= e.a && i <= e.b : i >= e.a || i <= e.b) return e; return null; }
// errori di un giro: velocità persa intorno alla curva e pedali che lo mostrano (stessa sequenza casuale, quindi lo stesso giro li ha sempre)
function addErrs(T, base, v, seed, sig){
  const N = T.N, re = rng((seed ^ 0x5bd1e995) >>> 0), seg = base.seg, out = [];
  const W = (ctr, w, amt) => { let dt = 0; for (let d = -3 * w; d <= 3 * w; d++){ const i = ((ctr + d) % N + N) % N, o = v[i]; v[i] = Math.max(8, o * (1 + amt * Math.exp(-(d * d) / (w * w)))); dt += seg[i] * (1 / v[i] - 1 / o); } return dt; };
  const brakes = ap => { let m = 0; for (let d = -40; d <= 0; d++) m = Math.max(m, base.brk[((ap + d) % N + N) % N]); return m > .3; };
  T.corners.forEach((c, ci) => {
    if (c.r > 900 || re() > sig * 9) return;
    let u = re(), k = 0; while (k < ERRK.length - 1 && u > ERRW[k]){ u -= ERRW[k]; k++; }
    let ty = ERRK[k]; const ap = c.apex, m = .7 + re() * .6;
    if ((ty === 'lock' || ty === 'late') && !brakes(ap)) ty = re() < .5 ? 'lift' : 'steer';
    let loss = 0, a, b;
    if (ty === 'lock'){ loss += W(ap - 8, 7, -.05 * m) + W(ap + 4, 8, -.02 * m); a = ap - 26; b = ap - 6; }
    else if (ty === 'late'){ loss += W(ap - 16, 6, .012 * m) + W(ap + 5, 9, -.045 * m); a = ap - 14; b = ap + 6; }
    else if (ty === 'spin'){ loss += W(ap + 14, 11, -.035 * m); a = ap + 2; b = ap + 18; }
    else if (ty === 'lift'){ loss += W(ap + 1, 8, -.03 * m); a = ap - 6; b = ap + 4; }
    else { loss += W(ap - 5, 6, .008 * m) + W(ap + 7, 10, -.03 * m); a = ap - 6; b = ap + 10; }
    out.push({k: ty, ci, n: c.n, ap, a: (a % N + N) % N, b: (b % N + N) % N, i: ((Math.round((a + b) / 2)) % N + N) % N, loss: Math.max(.01, loss)});
  });
  return out;
}
// i pedali del giro mostrano l'errore: freno al 100%, gas aperto di colpo, piede alzato
function errInputs(p, list){
  const N = p.v.length, ix = i => ((i % N) + N) % N;
  for (const e of list){
    const ap = e.ap;
    if (e.k === 'lock'){ let s = ap - 22; for (let d = -34; d <= -4; d++) if (p.brk[ix(ap + d)] > .2){ s = ap + d; break; } for (let d = 0; d < 7; d++) p.brk[ix(s + d)] = 1; for (let d = 7; d < 12; d++) p.brk[ix(s + d)] *= .78; e.a = ix(s); e.b = ix(s + 14); }
    else if (e.k === 'late'){ let s = ap - 18; for (let d = -34; d <= -4; d++) if (p.brk[ix(ap + d)] > .2){ s = ap + d; break; } for (let d = 0; d < 4; d++){ p.brk[ix(s + d)] = 0; p.thr[ix(s + d)] = 1; } for (let d = 4; d < 13; d++) p.brk[ix(s + d)] = 1; e.a = ix(s + 2); e.b = ix(ap + 6); }
    else if (e.k === 'spin'){ for (let d = 2; d < 9; d++) p.thr[ix(ap + d)] = 1; for (let d = 9; d < 14; d++) p.thr[ix(ap + d)] = .32; }
    else if (e.k === 'lift'){ for (let d = -5; d < 4; d++) p.thr[ix(ap + d)] = .04; }
    else { for (let d = 0; d < 8; d++) p.thr[ix(ap + d)] = Math.min(p.thr[ix(ap + d)], .12); }
  }
  p.err = list;
  return p;
}

// ---------- analisi: mappa e lista dei micro errori ----------
const ER = {scope: '10', sel: -1};
function errLaps(){
  if (ER.scope === 'a'){ const L = getLap(AN.a); return L && L.p.err ? [{n: 0, err: L.p.err, cls: L.cls, drv: L.drv, mk: () => L.p}] : []; }
  const c = R.you, hs = c.hist.filter(h => h.err && !h.out), pick = ER.scope === 'all' ? hs : hs.slice(-10);
  return pick.map(h => ({n: h.n, err: h.err, cls: c.cls, drv: h.drv, mk: () => variant(R.T, mkProf(R.T, c.cls, h.si), h.seed, .011)}));
}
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
// gas e freno nel punto scelto: il giro con l'errore contro il miglior giro
function drawErrTrace(q){
  const box = $('#eTr'), svg = $('svg', box), W = box.clientWidth, H = box.clientHeight, T = R.T, N = T.N;
  if (!q || !W || !H){ svg.innerHTML = ''; $('#eTrS').textContent = ''; return; }
  const o = q.occ[q.occ.length - 1], p = o.L.mk(), e = o.e, c = R.you, ref = (c.db[o.L.drv] && c.db[o.L.drv].lp) || mkProf(T, o.L.cls, 0);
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
function buildLine3D(){
  const G = G3, T = R.T;
  if (G.line){ G.grp.remove(G.line); G.line.geometry.dispose(); G.line = null; }
  const lg = $('#lyLeg');
  if (!prefs.line || G.cmp.on){ lg.innerHTML = ''; return; }
  const c = R.cars[G.focus], p = c.prof, N = T.N, idx = [];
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
  lg.innerHTML = prefs.col === 'ped' ? '<div class="gradl" style="justify-content:flex-start;gap:14px"><span><i class="cdot" style="background:#30D158"></i>gas pieno</span><span><i class="cdot" style="background:#FFD60A"></i>parziale</span><span><i class="cdot" style="background:#FF453A"></i>freno</span></div>' : '<div class="grad" style="background:linear-gradient(90deg,' + RAMP.join(',') + ')"></div><div class="gradl"><span>' + Math.round(v0 * 3.6 / c.skill) + ' km/h</span><span>' + Math.round(v1 * 3.6 / c.skill) + ' km/h</span></div>';
}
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
function placeCar(c){
  const m = c.m3, T = R.T, N = T.N, hw = T.w / 2;
  if (c.pit > 0 || c.fin){ const i = G3.pitI[c.k]; m.position.set(T.x[i] + T.nx[i] * T.side * (hw + 13), 0, T.z[i] + T.nz[i] * T.side * (hw + 13)); m.rotation.y = Math.atan2(-T.tz[i], T.tx[i]); return; }
  const p = c.lp || c.prof, i = Math.floor(c.fi) % N, j = (i + 1) % N, f = c.fi - Math.floor(c.fi);
  const x = p.X[i] + (p.X[j] - p.X[i]) * f + T.nx[i] * c.lat, z = p.Z[i] + (p.Z[j] - p.Z[i]) * f + T.nz[i] * c.lat, k2 = (i + 2) % N;
  m.position.set(x, 0, z); m.rotation.y = Math.atan2(-(p.Z[k2] - p.Z[i]), p.X[k2] - p.X[i]);
}
function overtake(dt){
  const T = R.T, N = T.N, hw = T.w / 2, sp = c => (c.lp || c.prof).v[Math.floor(c.fi) % N] / c.pace;
  for (const a of R.cars){
    a.latT = 0;
    if (a.pit > 0 || a.fin) continue;
    const oa = (a.lp || a.prof).n[Math.floor(a.fi) % N];
    for (const b of R.cars){
      if (a === b || b.pit > 0 || b.fin) continue;
      const d = ((b.fi - a.fi + N) % N) * T.ds;
      if (d > 0 && d < 28 && sp(a) > sp(b) + 1.5){ const ob = (b.lp || b.prof).n[Math.floor(b.fi) % N] + b.lat, tgt = clamp(ob + (ob > 0 ? -3.6 : 3.6), -hw + 1, hw - 1); a.latT = tgt - oa; break; }
    }
    a.lat += (a.latT - a.lat) * (1 - Math.exp(-dt * 2.2));
  }
}
function frame3D(dt){
  const G = G3, T = R.T; if (!G || !G.grp) return;
  if (G.rid !== R.rid) build3D();
  const cmp = G.cmp.on;
  if (!cmp){ overtake(dt); for (const c of R.cars){ if (c.relabel) relabel(c); placeCar(c); } }
  else cmpStep(dt);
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
function upd3DHud(){
  const G = G3; if (!G) return;
  const h = $('#h3Car');
  if (G.cmp.on){ h.innerHTML = '<b>Confronto traiettorie</b><span><span class="lA">A</span> e <span class="lB">B</span> partono insieme dal traguardo</span>'; return; }
  const c = R.cars[G.focus] || R.you, C = CLS[c.cls], p = c.lp || c.prof, i = Math.floor(c.fi) % R.T.N, inP = c.pit > 0 || c.fin;
  const oc = order().filter(o => o.cls === c.cls);
  h.innerHTML = '<b>#' + c.num + ' ' + esc(c.model) + '</b><span>' + esc(c.drv) + ' · P' + (oc.indexOf(c) + 1) + ' ' + C.n + '</span><span class="m">' + (inP ? (c.fin ? 'Arrivato' : 'Ai box') : Math.round(p.v[i] * 3.6 / c.pace) + ' km/h · marcia ' + p.gear[i] + ' · ' + lt(R.t - c.lapStart)) + '</span>';
}
function updCList(){
  const G = G3, el = $('#cList'); if (!el || !R) return;
  const ord = order(), f = G ? G.focus : R.you.k;
  el.innerHTML = ord.map((c, k) => '<button type="button" data-k="' + c.k + '" aria-pressed="' + (c.k === f) + '"><span class="m">P' + (k + 1) + '</span><span><span class="cn"><span class="cdot" style="background:' + CLS[c.cls].col + '"></span><b>#' + c.num + '</b> ' + esc(c.drv) + (c.you ? ' (tu)' : '') + '</span><small>' + esc(c.model) + '</small></span><span class="m">' + (c.pit > 0 ? 'box' : k ? gapStr(ord[0], c) : '') + '</span></button>').join('');
}
// confronto traiettorie in 3D
let pendingCmp = false;
function setCmp(on){
  const G = G3;
  $('#m3g').hidden = on; $('#m3c').hidden = !on; $('#m3l').hidden = on;
  if (!G){ pendingCmp = on; return; }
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
const AN = {a: '', b: '', opts: [], cache: {}, d: null, cur: -1};
function lapOpts(){
  const o = [], T = R.T;
  for (const c of R.cars.filter(x => x.team)){
    const cl = c.hist.filter(h => h.clean), best = {}, grp = CLS[c.cls].n + ' · #' + c.num + ' ' + c.model;
    for (const h of cl) if (!best[h.drv] || h.t < best[h.drv].t) best[h.drv] = h;
    for (const d of c.drvs){ const h = best[d]; if (h) o.push(optR('b' + c.num + d, grp, (DRV[d].you ? 'Tuo migliore' : d + ', migliore') + ' · ' + lt(h.t) + ' (giro ' + h.n + ')', c, h)); }
    if (c.you) cl.slice(-10).reverse().forEach(h => { if (h !== best[h.drv]) o.push(optR('l' + c.num + '_' + h.n, grp, 'Giro ' + h.n + ' · ' + h.drv + ' · ' + lt(h.t), c, h)); });
  }
  const yc = R.you.cls;
  for (const d of ['Simone T.', 'Federica C.']){
    const dv = DRV[d], seed = hstr(T.id + d), pace = dv.sk * 1.0006, p = variant(T, mkProf(T, yc, dv.si), seed, .009);
    o.push({id: 'x' + d, grp: 'Sessioni di ieri (esempio) · ' + CLS[yc].n, label: d + ', migliore · ' + lt(p.T * pace), cls: yc, drv: d, mk: () => ({p, pace})});
  }
  return o;
}
function optR(id, grp, label, c, h){ return {id, grp, label, cls: c.cls, drv: h.drv, mk: () => ({p: variant(R.T, mkProf(R.T, c.cls, h.si), h.seed, .011), pace: h.pace})}; }
function getLap(id){
  const o = AN.opts.find(x => x.id === id); if (!o) return null;
  const key = R.rid + '|' + id;
  if (!AN.cache[key]){ const L = o.mk(); AN.cache[key] = {p: L.p, pace: L.pace, T: L.p.T * L.pace, cls: o.cls, drv: o.drv, label: o.label}; }
  return AN.cache[key];
}
function anaPrep(){
  AN.opts = lapOpts();
  const has = id => AN.opts.some(o => o.id === id), yb = 'b' + R.you.num + R.you.drvs[0];
  if (!has(AN.a)) AN.a = has(yb) ? yb : (AN.opts[0] || {}).id || '';
  const oa = AN.opts.find(o => o.id === AN.a);
  if (!has(AN.b) || AN.b === AN.a){ const ob = AN.opts.find(o => o.id !== AN.a && oa && o.cls === oa.cls && o.drv !== oa.drv) || AN.opts.find(o => o.id !== AN.a); AN.b = ob ? ob.id : ''; }
  const html = sel => { const groups = []; AN.opts.forEach(o => { let g = groups.find(x => x.n === o.grp); if (!g) groups.push(g = {n: o.grp, o: []}); g.o.push(o); }); return groups.map(g => '<optgroup label="' + esc(g.n) + '">' + g.o.map(o => '<option value="' + esc(o.id) + '"' + (o.id === sel ? ' selected' : '') + '>' + esc(o.label) + '</option>').join('') + '</optgroup>').join(''); };
  $('#aA').innerHTML = html(AN.a); $('#aB').innerHTML = html(AN.b); $('#c3A').innerHTML = html(AN.a); $('#c3B').innerHTML = html(AN.b);
}
function drawAnalisi(){
  anaPrep();
  const A = getLap(AN.a), B = getLap(AN.b), T = R.T;
  $('#aSub').textContent = T.M.n + ' · ' + (A ? CLS[A.cls].n : '') + ' · ' + nf(T.L / 1000, 2) + ' km, ' + T.corners.length + ' curve';
  if (!A || !B){ $('#aFind').textContent = $('#aFind2').textContent = 'Servono almeno due giri puliti: aspetta qualche giro della simulazione.'; return; }
  const N = T.N, st = 2, n = Math.floor(N / st) + 1, d = {n, st, x: new Float32Array(n), dl: new Float32Array(n), vA: new Float32Array(n), vB: new Float32Array(n), tA: new Float32Array(n), tB: new Float32Array(n), bA: new Float32Array(n), bB: new Float32Array(n), gA: new Float32Array(n), gB: new Float32Array(n), A, B};
  for (let k = 0; k < n; k++){
    const i = Math.min(N, k * st), j = i % N;
    d.x[k] = i * T.ds; d.dl[k] = B.p.t[i] * B.pace - A.p.t[i] * A.pace;
    d.vA[k] = A.p.v[j] * 3.6 / A.pace; d.vB[k] = B.p.v[j] * 3.6 / B.pace;
    d.tA[k] = A.p.thr[j] * 100; d.tB[k] = B.p.thr[j] * 100; d.bA[k] = A.p.brk[j] * 100; d.bB[k] = B.p.brk[j] * 100; d.gA[k] = A.p.gear[j]; d.gB[k] = B.p.gear[j];
  }
  AN.d = d;
  // curve
  const cor = T.corners.map(c => {
    const a = Math.round(c.apex / st), k0 = Math.max(0, a - 20), k1 = Math.min(n - 1, a + 12);
    let mA = 1e9, mB = 1e9; for (let k = Math.max(0, a - 4); k <= Math.min(n - 1, a + 4); k++){ mA = Math.min(mA, d.vA[k]); mB = Math.min(mB, d.vB[k]); }
    const bp = arr => { for (let k = a; k > Math.max(1, a - 40); k--) if (arr[k] > 5 && arr[k - 1] <= 5) return (a - k) * st * T.ds || null; return null; };
    return {c, dt: d.dl[k1] - d.dl[k0], mA, mB, pA: bp(d.bA), pB: bp(d.bB)};
  });
  const tot = d.dl[n - 1], bFast = tot < 0, nameA = A.drv === R.you.drvs[0] && AN.a.startsWith('b') ? 'Il tuo giro migliore' : 'A (' + A.drv + ')', nameB = 'B (' + B.drv + ')';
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
  $('#aKpi').innerHTML = '<div class="kpi"><span class="k lA">Giro A</span><b>' + lt(A.T) + '</b></div><div class="kpi"><span class="k lB">Giro B</span><b>' + lt(B.T) + '</b></div><div class="kpi"><span class="k">Differenza B − A</span><b>' + sg(tot) + '</b></div>';
  // settori
  const sa = [A.p.t[T.sec[0]] * A.pace, (A.p.t[T.sec[1]] - A.p.t[T.sec[0]]) * A.pace, (A.p.T - A.p.t[T.sec[1]]) * A.pace];
  const sb = [B.p.t[T.sec[0]] * B.pace, (B.p.t[T.sec[1]] - B.p.t[T.sec[0]]) * B.pace, (B.p.T - B.p.t[T.sec[1]]) * B.pace];
  $('#aSec').innerHTML = [0, 1, 2].map(k => { const dd = sb[k] - sa[k], bf = dd < 0; return '<article class="tl sct"><span class="lb">Settore ' + (k + 1) + '</span><b class="' + (bf ? 'lB' : 'lA') + '">' + sg(dd) + '</b><span class="lb2">' + (Math.abs(dd) < 5e-4 ? 'Uguali' : (bf ? 'B' : 'A') + ' più veloce') + '</span><div class="sab"><div><span class="lA">A</span><b>' + lt(sa[k]) + '</b></div><div><span class="lB">B</span><b>' + lt(sb[k]) + '</b></div></div></article>'; }).join('');
  const hot = cor.slice().sort((x, y) => Math.abs(y.dt) - Math.abs(x.dt)).slice(0, 3);
  $('#aCor').innerHTML = '<thead><tr><th>Curva</th><th class="r">Vel. minima A</th><th class="r">Vel. minima B</th><th class="r hm">Frenata A</th><th class="r hm">Frenata B</th><th class="r">Tempo B − A</th></tr></thead><tbody>' + cor.map(o => '<tr class="' + (hot.includes(o) ? 'hot' : '') + '"><td>Curva ' + o.c.n + ' <span class="k">' + (o.c.dir > 0 ? 'sinistra' : 'destra') + '</span></td><td class="m r">' + Math.round(o.mA) + '</td><td class="m r">' + Math.round(o.mB) + '</td><td class="m r hm">' + (o.pA != null ? Math.round(o.pA) + ' m' : '–') + '</td><td class="m r hm">' + (o.pB != null ? Math.round(o.pB) + ' m' : '–') + '</td><td class="m r ' + (o.dt < 0 ? 'lB' : 'lA') + '">' + sg(o.dt) + '</td></tr>').join('') + '</tbody>';
  drawCharts(); drawAMap(); setCur(AN.cur >= 0 && AN.cur < n ? AN.cur : Math.round(n * .3));
}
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
function stratDefaults(){
  const c = R.you, cl = c.hist.filter(h => h.clean).slice(-6);
  return {h: R.M.h, lap: cl.length ? cl.reduce((a, h) => a + h.t, 0) / cl.length : lapEst(c), cons: +(needOf(c) * 100).toFixed(2), pit: R.M.pit, ref: 32, tyre: 13};
}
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
  const sel = SG.sel >= 0 ? SG.sel : bi, P = S[sel].r, drv = R.you.drvs;
  $('#sBestT').textContent = sel === bi ? 'Piano consigliato' : 'Piano scelto';
  $('#sBestN').textContent = S[sel].n;
  $('#sStops').textContent = P.stops; $('#sLaps').textContent = P.laps;
  $('#sPitT').textContent = Math.floor(P.pitT / 60) + ':' + String(Math.round(P.pitT % 60)).padStart(2, '0');
  $('#sTl').innerHTML = P.stints.map((s, k) => '<div class="tls d' + (Math.floor(k / 2) % 2) + '" style="flex:' + Math.max(1, s.t1 - s.t0).toFixed(0) + ' 1 0" title="Stint ' + (k + 1) + ': ' + giri(s.laps) + '"><b>' + s.laps + '</b>' + (P.stints.length <= 10 ? '<span>giri</span>' : '') + '</div>' + (k < P.stints.length - 1 ? '<div class="tlp" style="flex:' + Math.max(1, P.stints[k + 1].t0 - s.t1).toFixed(0) + ' 1 0"></div>' : '')).join('');
  $('#sTlEnd').textContent = 'Arrivo dopo ' + hms(P.end);
  $('#sTleg').innerHTML = '<span><i style="background:#64D2FF"></i>' + esc(drv[0]) + '</span><span><i style="background:#FF9F0A"></i>' + esc(drv[1] || drv[0]) + '</span><span><i style="background:#000;border:1px solid #4A4B52"></i>sosta</span><span>Cambio pilota ogni due stint</span>';
  $('#sCmp').innerHTML = '<thead><tr><th>Strategia</th><th class="r">Soste</th><th class="r">Giri</th><th class="r hm">Ai box</th><th class="r">Arrivo</th></tr></thead><tbody>' + S.map((s, k) => '<tr data-k="' + k + '" class="' + (k === sel ? 'sel' : '') + '"><td>' + s.n + (k === bi ? '<span class="best">Migliore</span>' : '') + '</td><td class="m r">' + s.r.stops + '</td><td class="m r">' + s.r.laps + '</td><td class="m r hm">' + Math.round(s.r.pitT) + ' s</td><td class="m r">' + hms(s.r.end) + '</td></tr>').join('') + '</tbody>';
  $('#sStick').innerHTML = '<span>' + P.stops + ' soste · ' + P.laps + ' giri</span><span class="k">' + S[sel].n + '</span>';
  updStratNow();
}
function updStratNow(){
  const c = R.you, C = CLS[c.cls], need = needOf(c), k = boxIn(c), lapsRace = Math.max(0, (R.dur - R.t) / lapEst(c)), lapsE = c.e / need;
  const stops = c.fin ? 0 : Math.max(0, Math.ceil((lapsRace - lapsE) / Math.floor(1 / need) - .02));
  $('#sNowT').textContent = '#' + c.num + ' ' + c.drv + ' · giro ' + (c.lap + 1);
  const tiles = [[C.ve ? 'Energia adesso' : 'Carburante adesso', Math.round(c.e * 100) + '%', nf(lapsE, 1) + ' giri con quello che resta'], ['Box consigliato', c.fin ? '–' : lapsRace <= k + .3 ? 'Non serve' : 'Giro ' + (c.lap + k), c.fin ? 'gara finita' : lapsRace <= k + .3 ? 'arrivi alla fine' : k <= 1 ? 'a fine di questo giro' : 'tra ' + k + ' giri'], ['Soste ancora da fare', String(stops), stops === 1 ? 'sosta' : 'soste'], ['Giri che restano', String(Math.round(lapsRace)), 'circa, al ritmo di adesso'], ['Alla prossima sosta metti', Math.round(Math.min(1, (lapsRace - k + 1) * need * 1.03 + need * .4) * 100) + '%', C.ve ? 'di energia virtuale' : 'di carburante'], ['Tempo che resta', R.t >= R.dur ? '0:00:00' : hms(R.dur - R.t), R.M.race]];
  $('#sNow').innerHTML = tiles.map(r => '<article class="tl"><span class="lb">' + r[0] + '</span><b class="big">' + r[1] + '</b><span class="lb2">' + r[2] + '</span></article>').join('');
}

// ---------- squadra ----------
function drawSquad(){
  const T = R.T, you = R.you, mate = R.mate, yc = you.cls, mc = mate ? mate.cls : yc;
  if (!prefs.qc || (prefs.qc !== yc && prefs.qc !== mc)) prefs.qc = yc;
  $('#qSub').textContent = 'Chi è online, chi va più forte a ' + T.M.n + ' e i setup condivisi.';
  const stat = d => {
    for (const c of [you, mate]) if (c && c.drvs.includes(d)){ if (c.drv === d) return [c.pit > 0 ? 'Ai box ora · #' + c.num : 'In pista ora · #' + c.num + ' ' + c.model, 'on', 'In pista']; return ['Prossimo turno sulla #' + c.num, 'on', 'Online']; }
    return d === 'Simone T.' ? ['Ultimo accesso 3 ore fa', '', 'Offline'] : ['Nel menu di gioco', 'on', 'Online'];
  };
  const names = Object.keys(DRV);
  $('#qOn').textContent = names.filter(n => stat(n)[1]).length + ' online su ' + names.length;
  $('#qDrv').innerHTML = names.map(n => { const s = stat(n); return '<div class="dr ' + s[1] + '"><div class="av">' + DRV[n].ini + '</div><div><b>' + esc(n) + (DRV[n].you ? ' (tu)' : '') + '</b><small>' + esc(s[0]) + '</small></div><span class="st ' + s[1] + '">' + s[2] + '</span></div>'; }).join('');
  const cl = [...new Set([yc, mc])];
  $('#qCls').innerHTML = cl.map(k => '<button type="button" class="chip" data-q="' + k + '" aria-pressed="' + (prefs.qc === k) + '"><i style="background:' + CLS[k].col + '"></i>' + CLS[k].n + '</button>').join('');
  const K = prefs.qc, rows = [];
  for (const c of R.cars.filter(x => x.team && x.cls === K)) for (const d of c.drvs){
    const b = c.db[d]; if (!b || !b.t) continue;
    const l = c.hist.filter(h => h.clean && h.drv === d), last = l.slice(-10), mu = last.reduce((a, h) => a + h.t, 0) / Math.max(1, last.length);
    const sd = Math.sqrt(last.reduce((a, h) => a + (h.t - mu) * (h.t - mu), 0) / Math.max(1, last.length));
    rows.push({d, t: b.t, s: b.s.slice(), laps: c.hist.filter(h => h.drv === d).length, sd, src: 'gara di oggi'});
  }
  if (K === yc) for (const d of ['Simone T.', 'Federica C.']){
    const dv = DRV[d], p = variant(T, mkProf(T, K, dv.si), hstr(T.id + d), .009), pace = dv.sk * 1.0006;
    rows.push({d, t: p.T * pace, s: [p.tS[0] * pace, (p.tS[1] - p.tS[0]) * pace, (p.T - p.tS[1]) * pace], laps: 18 + hstr(d) % 20, sd: .18 + (hstr(d) % 9) / 40, src: 'ieri'});
  }
  rows.sort((a, b) => a.t - b.t);
  const bs = [0, 1, 2].map(k => Math.min(...rows.map(r => r.s[k])));
  $('#qLbT').textContent = 'Classifica interna · ' + T.M.n;
  $('#qLb').innerHTML = '<thead><tr><th>Pos</th><th>Pilota</th><th class="r">Migliore</th><th class="r">Distacco</th><th class="r hm">S1</th><th class="r hm">S2</th><th class="r hm">S3</th><th class="r hm">Ottimale</th><th class="r">Giri</th><th class="r hm">Costanza</th></tr></thead><tbody>' +
    (rows.map((r, k) => '<tr class="' + (DRV[r.d].you ? 'you' : '') + '"><td class="m">' + (k + 1) + '</td><td><b>' + esc(r.d) + '</b><small>' + r.src + '</small></td><td class="m r">' + lt(r.t) + '</td><td class="m r">' + (k ? sg(r.t - rows[0].t) : '–') + '</td>' + r.s.map((s, q) => '<td class="m r hm' + (s <= bs[q] + 5e-4 ? ' pur' : '') + '">' + lt(s) + '</td>').join('') + '<td class="m r hm">' + lt(r.s[0] + r.s[1] + r.s[2]) + '</td><td class="m r">' + r.laps + '</td><td class="m r hm">± ' + nf(r.sd, 2) + ' s</td></tr>').join('') || '<tr><td colspan="10">Nessun giro ancora in questa classe.</td></tr>') + '</tbody>';
  const ses = [['2 ore fa', 'Luca B.', 'monza', 'HY', 31], ['5 ore fa', 'Giulia F.', 'spa', 'GT3', 24], ['ieri', 'Simone T.', 'imola', 'HY', 40], ['ieri', 'Federica C.', 'portimao', 'HY', 18], ['2 giorni fa', 'Andrea M.', 'bahrain', 'GT3', 35], ['3 giorni fa', 'Marco R.', 'cota', 'HY', 27]];
  $('#qSes').innerHTML = ses.map(s => { const m = TMETA[s[2]], best = m.lap * CLS[s[3]].r * (DRV[s[1]].sk + .0024); return '<li><span><b>' + esc(s[1]) + '</b> · ' + m.n + '<br><span class="k">' + (s[3] === 'HY' ? 'Ferrari 499P' : 'Ferrari 296 LMGT3') + ' · ' + giri(s[4]) + ' · ' + s[0] + '</span></span><span class="m">' + lt(best) + '</span></li>'; }).join('');
  const mod = c => c ? c.model : '';
  const sets = [['Gara asciutto v3', 'Luca B.', mod(you), 'Ala posteriore 4 · pressioni a caldo 172 kPa · ripartizione freni 54,0%'], ['Qualifica', 'Marco R.', mod(you), 'Ala 3 · altezze −2 mm · controllo trazione 3'], ['Gara notte', 'Giulia F.', mod(mate), 'Ala 6 · pressioni a caldo 168 kPa · ABS 5']];
  $('#qSet').innerHTML = sets.map(s => '<div><b>' + esc(s[0]) + '</b> <span class="k">· ' + esc(s[1]) + ' · ' + esc(s[2]) + ' · ' + T.M.n + '</span><p>' + esc(s[3]) + '</p></div>').join('');
}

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
  $('#cT').innerHTML = tr.map(t => '<article class="tc"><div class="tcm' + (t[5] ? '' : ' no') + '">' + (t[5] ? miniMap(t[5]) : 'Mappa 3D dal primo giro registrato in gioco') + '</div><div class="tch"><h3>' + esc(t[0]) + '</h3>' + bdg(t[3], t[4]) + '</div><p class="k">' + esc(t[1]) + ' · ' + nf(t[6], 3) + ' km</p><p>' + esc(t[2]) + '</p>' + (t[5] ? '<button type="button" class="use" data-t="' + t[5] + '" aria-pressed="' + (R.T.id === t[5]) + '">' + (R.T.id === t[5] ? 'In uso nella simulazione' : 'Usa nella simulazione') + '</button>' : '') + '</article>').join('');
  $('#cTn').hidden = tr.length > 0;
  let nC = 0;
  const cbd = $('#cCls'); if (cbd && !cbd.innerHTML) cbd.innerHTML = clsBand();
  $('#cC').innerHTML = CC.map(([k, list]) => { const l = list.filter(c => keep(PKG[c[2]][3], c.join(' ') + ' ' + CLS[k].n)); nC += l.length; if (!l.length) return ''; return '<div class="cgh"><i style="background:' + CLS[k].col + '"></i><b>' + CLS[k].n + '</b><span class="k">' + l.length + ' auto</span></div><div class="ccs">' + l.map(c => '<div class="cc">' + silh(k) + '<div><b>' + esc(c[0]) + '</b><span class="k">' + esc(c[1]) + '</span></div>' + bdg(c[2], c[3]) + '</div>').join('') + '</div>'; }).join('');
  $('#cCn').hidden = nC > 0;
  $('#cSum').textContent = tr.length + (tr.length === 1 ? ' circuito · ' : ' circuiti · ') + nC + ' auto';
}

// ---------- danni, ibrido, elettronica ----------
// Zone di carrozzeria nell'ordine di LMU (mDentSeverity): 0 anteriore, 1 ant. sinistra, 2 fiancata sx, 3 post. sinistra, 4 posteriore, 5 post. destra, 6 fiancata dx, 7 ant. destra
const ZN = ['anteriore', 'anteriore sinistra', 'fiancata sinistra', 'posteriore sinistra', 'posteriore', 'posteriore destra', 'fiancata destra', 'anteriore destra'];
const ZW = [[0, 1], [0], [0, 2], [2], [2, 3], [3], [1, 3], [1]];
const ZP = [[0, -.86], [-.62, -.74], [-.78, 0], [-.62, .74], [0, .86], [.62, .74], [.78, 0], [.62, -.74]];
const ZWT = [3, 2, 1.2, 1, 1.6, 1, 1.2, 2];
function newDmg(){ return {dent: [0, 0, 0, 0, 0, 0, 0, 0], wing: false, aero: 0, susp: [0, 0, 0, 0], flat: [false, false, false, false], imp: null, log: []}; }
const integ = d => clamp(1 - d.dent.reduce((a, b) => a + b, 0) / 16 - (d.wing ? .5 : 0), 0, 1);
const repairEst = d => Math.round(d.dent.reduce((a, b) => a + (b === 2 ? 11 : b ? 4 : 0), 0) + (d.wing ? 25 : 0) + d.susp.reduce((a, b) => a + b, 0) * 55);
const dmgPen = d => d.aero * .07 + (d.susp[0] + d.susp[1] + d.susp[2] + d.susp[3]) / 4 * .05 + (d.wing ? .03 : 0);
const hasDmg = d => d.dent.some(Boolean) || d.wing || d.flat.some(Boolean) || d.aero > .004 || d.susp.some(x => x > .004);
const heavy = d => d.wing || d.flat.some(Boolean) || d.dent.includes(2);
function pickZ(){ let x = R.rnd() * ZWT.reduce((a, b) => a + b, 0); for (let k = 0; k < 8; k++){ x -= ZWT[k]; if (x <= 0) return k; } return 0; }
function mkEl(cls){ const gt = cls === 'GT3' || cls === 'GTE'; return {tc: gt ? 5 : 4, tcMax: gt ? 12 : 11, slip: 3, slipMax: 9, cut: 2, cutMax: 9, abs: gt ? 6 : 0, absMax: gt ? 12 : 0, map: gt ? 1 : 3, mapMax: gt ? 3 : 5, mig: gt ? 0 : 2, migMax: gt ? 0 : 5, arbF: 3, arbR: 2, arbMax: 5, bias: gt ? .565 : .542}; }
function contact(c, zone, sev){
  const d = c.dm, r = R.rnd;
  d.dent[zone] = Math.max(d.dent[zone], sev);
  if (zone === 4 && sev === 2 && r() < .35) d.wing = true;
  d.aero = clamp(d.aero + (sev === 2 ? .08 : .028) * (zone === 0 || zone === 4 ? 1.3 : 1) + r() * .012, 0, .6);
  const ws = ZW[zone], w = ws[Math.floor(r() * ws.length)];
  if (sev === 2 || r() < .45) d.susp[w] = clamp(d.susp[w] + (sev === 2 ? .1 : .025) + r() * .035, 0, 1);
  const flat = sev === 2 && r() < .2;
  if (flat) d.flat[w] = true;
  const zp = ZP[zone];
  d.imp = {t: R.t, zone, sev, x: zp[0] + (r() - .5) * .25, y: zp[1] + (r() - .5) * .2};
  d.log.push(d.imp); if (d.log.length > 10) d.log.shift();
  if (c.you || (c.team && !R.ff)){
    const what = sev === 2 ? 'urto forte' : 'contatto';
    let tx = (c.you ? what.charAt(0).toUpperCase() + what.slice(1) : 'Compagno di squadra #' + c.num + ': ' + what) + ' in zona ' + ZN[zone] + '.';
    if (d.wing) tx += ' Ala posteriore staccata: box, box!';
    else if (flat) tx += ' Gomma ' + TYL[w].toLowerCase() + ' forata: rientra ai box.';
    else tx += ' Aerodinamica −' + Math.round(d.aero * 100) + '%' + (c.you ? ', l\'auto è guidabile.' : '.');
    say(sev === 2 ? 'warn' : 'info', tx, true);
  }
}
function carTick(c, dts){
  const T = R.T, C = CLS[c.cls], p = c.lp || c.prof, inP = c.pit > 0 || c.fin, N = T.N, i = Math.min(N - 1, Math.floor(c.fi)), j = (i + 1) % N;
  const v = inP ? 0 : p.v[i] / c.pace, vk = v * 3.6, lat = inP ? 0 : v * v * T.kap[i] / 9.81;
  const lon = inP ? 0 : clamp((p.v[j] * p.v[j] - p.v[i] * p.v[i]) / (2 * p.seg[i]) / (c.pace * c.pace) / 9.81, -4.5, 2);
  const br = inP ? 0 : p.brk[i], th = inP ? 0 : p.thr[i];
  if (!c.tt){ c.tt = [84, 83, 83, 82]; c.btT = [380, 380, 300, 300]; c.hy = {soc: .62, st: 1, tq: 0, kw: 0, mt: 58}; c.eng = {w: 90, o: 106}; c.gt = []; c.gm = {lat: 0, brk: 0, lap: -1}; }
  const k1 = 1 - Math.exp(-dts / 3.5), k2 = 1 - Math.exp(-dts / 1.2), k3 = 1 - Math.exp(-dts / 10);
  for (let k = 0; k < 4; k++){
    const left = k % 2 === 0, front = k < 2, load = left ? Math.max(0, -lat) : Math.max(0, lat);
    const tg = inP ? 72 : 80 + (R.trkT - 26) * .4 + 4.2 * load + (front ? 5 * br + 2 : 0) + .14 * c.tyreAge + (1 - c.wear[k]) * 6 + (c.dm.flat[k] ? 22 : 0);
    c.tt[k] += (tg - c.tt[k]) * k1;
    c.btT[k] += ((inP ? 250 : (front ? 300 : 255) + br * (front ? 780 : 560) + v * (front ? 1.25 : 1.05) + (left ? 6 : -4) * (T.side < 0 ? 1 : -1)) - c.btT[k]) * k2;
  }
  c.eng.w += ((inP ? 84 : 86 + vk / 40 + (R.air - 18) * .3 + c.dm.dent[0] * 3) - c.eng.w) * k3;
  c.eng.o += ((inP ? 98 : 99 + vk / 25 + (R.air - 18) * .4) - c.eng.o) * k3;
  if (C.hy){
    const h = c.hy;
    if (!inP && br > .1){ h.st = 3; h.kw = Math.round(30 + 170 * br); h.tq = -Math.round(260 * br); h.soc = Math.min(.95, h.soc + br * dts * .012); }
    else if (!inP && th > .9 && vk > 190){ h.st = 2; h.kw = 0; h.tq = Math.round(240 + 30 * Math.sin(R.t * 1.7)); h.soc = Math.max(.12, h.soc - dts * .006); }
    else { h.st = 1; h.kw = 0; h.tq = 0; }
    h.mt += ((inP ? 46 : 52 + (h.st > 1 ? 16 : 0)) - h.mt) * k3;
  }
  c.g = {lat, lon};
  c.gt.push([lat, lon]); if (c.gt.length > 40) c.gt.shift();
  if (c.gm.lap !== c.lap) c.gm = {lat: 0, brk: 0, lap: c.lap};
  c.gm.lat = Math.max(c.gm.lat, Math.abs(lat)); c.gm.brk = Math.max(c.gm.brk, -lon);
}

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
function coHtml(c, k, mode){
  const m = c.tt ? c.tt[k] : 80, left = k % 2 === 0, o = m - 3, i = m + 4, wr = Math.round(c.wear[k] * 100), d = c.dm;
  if (mode === 'dmg'){
    const s = d.susp[k], bad = s > .004, col = d.flat[k] || s > .1 ? '#FF453A' : bad ? '#FFD60A' : '#30D158';
    return '<div class="tn">' + TYN[k] + '</div><div class="tb2" style="color:' + col + '">' + (d.flat[k] ? 'Forata' : bad ? '−' + Math.max(1, Math.round(s * 100)) + '%' : 'OK') + '</div><div class="tk">' + (d.flat[k] ? 'Gomma a terra: box' : bad ? 'Sospensione danneggiata' : 'Sospensione integra') + '</div>';
  }
  let h = '<div class="tn">' + TYN[k] + ' · <b' + (wr < 45 ? ' class="yel"' : '') + '>' + wr + '%</b></div><div class="tb2" style="color:' + tcol(m) + '">' + Math.round(m) + '°</div>';
  h += '<div class="t3">' + (left ? [o, m, i] : [i, m, o]).map(t => '<i style="background:' + tcol(t) + '">' + Math.round(t) + '</i>').join('') + '</div>';
  h += '<div class="tk">' + Math.round(150 + .25 * m) + ' kPa' + (c.btT ? '<br>Freno ' + Math.round(c.btT[k]) + ' °C' : '') + '</div>';
  if (d.flat[k]) h += '<div class="tk warn">Forata</div>';
  else if (d.susp[k] > .004) h += '<div class="tk ' + (d.susp[k] > .1 ? 'warn' : 'yel') + '">Sospensione −' + Math.max(1, Math.round(d.susp[k] * 100)) + '%</div>';
  return h;
}
function paintCar(root, c, mode){
  if (!root) return;
  const key = c.k + '|' + R.rid + '|' + mode;
  if (root._k !== key){
    root.innerHTML = '<div class="cvg"><div class="co co0"></div><div class="co co1"></div><div class="co co2"></div><div class="co co3"></div><div class="csv">' + topSvg(c.cls, c.num, false, livOf(c), c.model) + '</div></div>';
    const sv = $('svg.tv', root);
    Object.assign(root, {_k: key, _z: $$('[data-z]', root), _t: $$('[data-t]', root), _to: $$('[data-to]', root), _w: $('[data-w]', root), _imp: $('[data-imp]', root), _co: $$('.co', root), _hw: +sv.dataset.hw, _hl: +sv.dataset.hl});
  }
  const d = c.dm, tt = c.tt || [80, 80, 80, 80], dmg = mode === 'dmg';
  root._z.forEach(z => { const s = dmg ? d.dent[+z.dataset.z] : 0; z.setAttribute('fill', s === 2 ? '#FF453A' : s === 1 ? '#FF9F0A' : 'transparent'); z.setAttribute('fill-opacity', s === 2 ? '.7' : '.55'); });
  const w = root._w, wg = dmg && d.wing; w.setAttribute('fill', wg ? 'none' : dmg && d.aero > .1 ? '#FF453A' : dmg && d.aero > .025 ? '#FF9F0A' : '#45484F'); w.setAttribute('stroke', wg ? '#FF453A' : 'none'); w.setAttribute('stroke-width', '3'); w.setAttribute('stroke-dasharray', wg ? '7 5' : '');
  root._t.forEach(r => { const k = +r.dataset.t, s = +r.dataset.s, m = tt[k]; r.setAttribute('fill', d.flat[k] ? '#5B1D1D' : dmg ? (d.susp[k] > .1 ? '#FF453A' : d.susp[k] > .004 ? '#FFD60A' : '#3A3C42') : tcol(s === 0 ? m - 3 : s === 1 ? m : m + 4)); });
  root._to.forEach(r => r.classList.toggle('fl', !!d.flat[+r.dataset.to]));
  const im = root._imp, age = dmg && d.imp ? R.t - d.imp.t : 1e9;
  if (age >= 0 && age < 900){ im.style.display = ''; im.setAttribute('transform', 'translate(' + (d.imp.x * root._hw).toFixed(1) + ',' + (d.imp.y * root._hl).toFixed(1) + ')'); im.style.opacity = String(clamp(1 - age / 900, .4, 1)); }
  else im.style.display = 'none';
  root._co.forEach((el, k) => { el.innerHTML = coHtml(c, k, mode); });
}
function clsBand(){
  return ['HY', 'P2', 'P3', 'GT3', 'GTE'].map(k => { const g = CC.find(x => x[0] === k), n = g ? g[1].length : 0; return '<div class="tvc">' + topSvg(k, '', true) + '<b>' + CLS[k].n + '</b><span>' + n + (n === 1 ? ' auto nel gioco' : ' auto nel gioco') + '</span></div>'; }).join('');
}

// ---------- pagina auto ----------
const AU = {k: -1};
function auCar(){ let c = R.cars[AU.k]; if (!c || !c.team) c = R.you; AU.k = c.k; return c; }
function drawAuto(){
  const c = auCar();
  $('#auSel').innerHTML = R.cars.filter(x => x.team).map(x => '<button type="button" class="chip" data-au="' + x.k + '" aria-pressed="' + (x.k === c.k) + '"><i style="background:' + CLS[x.cls].col + '"></i><span>#' + x.num + '<span class="hm"> ' + esc(x.model) + '</span> · ' + esc(x.drv) + '</span></button>').join('');
  if (!c.tt) carTick(c, .1);
  paintAuto(c);
}
function dmgHtml(c){
  const d = c.dm, ig = integ(d), est = repairEst(d), lE = lapEst(c), l1 = dmgPen(d) * lE, left = Math.max(0, (R.dur - R.t) / lE), tot = l1 * left;
  const zs = d.dent.map((s, k) => s ? ZN[k] + (s === 2 ? ', pesante' : ', leggero') : '').filter(Boolean);
  let adv;
  if (!hasDmg(d)) adv = 'nessun danno, l\'auto è a posto.';
  else if (d.wing || d.flat.some(Boolean)) adv = 'rientra ai box a fine giro: ' + (d.wing ? 'senza ala posteriore' : 'con una gomma forata') + ' perdi troppo tempo.';
  else if (tot > est * 1.1) adv = 'conviene riparare alla prossima sosta. I danni costano circa ' + nf(l1, 2) + ' s al giro, ' + Math.round(tot) + ' s fino alla fine; la riparazione circa ' + est + ' s.';
  else adv = 'non conviene riparare. I danni costano circa ' + nf(l1, 2) + ' s al giro, ' + Math.round(tot) + ' s fino alla fine: meno dei ' + est + ' s della riparazione.';
  const igc = ig > .9 ? '#30D158' : ig > .7 ? '#FF9F0A' : '#FF453A';
  return '<div class="dint"><div class="dintn"><span class="lb">Integrità della carrozzeria</span><b style="color:' + igc + '">' + Math.round(ig * 100) + '%</b></div><div class="hbar"><i style="width:' + Math.round(ig * 100) + '%;background:' + igc + '"></i></div></div>' +
    '<div class="bx"><b>Consiglio dell\'ingegnere:</b> ' + adv + '</div>' +
    '<dl class="kv dkv">' + [['Zone colpite', zs.length ? zs.join('<br>') : 'nessuna'], ['Aerodinamica', d.aero > .004 ? '−' + Math.max(1, Math.round(d.aero * 100)) + '%' : 'integra'], ['Ala posteriore', d.wing ? '<span class="warn2">staccata</span>' : 'al suo posto'], ['Riparazione ai box', est ? 'circa ' + est + ' s' : 'non serve']].map(r => '<div><dt>' + r[0] + '</dt><dd>' + r[1] + '</dd></div>').join('') + '</dl>';
}
function impHtml(c){
  const l = c.dm.log.slice().reverse();
  return l.length ? l.map(m => '<li><span class="m">' + hms(m.t) + '</span><p><i class="cdot" style="background:' + (m.sev === 2 ? '#FF453A' : '#FF9F0A') + '"></i>' + (m.sev === 2 ? 'Urto forte' : 'Contatto leggero') + ' in zona ' + ZN[m.zone] + '</p></li>').join('') : '<li><span class="m">–</span><p>Nessun contatto in questa gara.</p></li>';
}
function engHtml(c){
  const C = CLS[c.cls], e = c.eng, h = c.hy;
  const bar = (v, a, b, ok, col) => '<div class="hbar"><i style="width:' + (clamp((v - a) / (b - a), 0, 1) * 100).toFixed(0) + '%;background:' + (col || (v > ok ? '#FF453A' : '#30D158')) + '"></i></div>';
  let s = '<div class="mrow"><span>Acqua</span><b>' + Math.round(e.w) + ' °C</b></div>' + bar(e.w, 60, 120, 105) + '<div class="mrow"><span>Olio</span><b>' + Math.round(e.o) + ' °C</b></div>' + bar(e.o, 70, 140, 125);
  if (C.hy) s += '<h3 class="sub2">Ibrido</h3><div class="mrow"><span>Batteria</span><b>' + Math.round(h.soc * 100) + '%</b></div>' + bar(h.soc, 0, 1, 2, '#64D2FF') +
    '<div class="mrow"><span>Motore elettrico</span><b class="' + (h.st === 2 ? 'grn' : h.st === 3 ? 'cyn' : '') + '">' + ['non disponibile', 'fermo', 'in spinta', 'in recupero'][h.st] + '</b></div><div class="mrow"><span>Coppia</span><b class="m">' + h.tq + ' Nm</b></div><div class="mrow"><span>Recupero</span><b class="m">' + h.kw + ' kW</b></div><div class="mrow"><span>Temperatura</span><b class="m">' + Math.round(h.mt) + ' °C</b></div>';
  else s += '<p class="k" style="margin:14px 0 0">Le ' + C.n + ' non hanno il sistema ibrido.</p>';
  return s;
}
function elHtml(c){
  const e = c.el, rows = [['Controllo trazione', e.tc, e.tcMax], ['Slittamento TC', e.slip, e.slipMax], ['Taglio TC', e.cut, e.cutMax], ['ABS', e.abs, e.absMax], ['Mappa motore', e.map, e.mapMax], ['Migrazione freno', e.mig, e.migMax], ['Barra antirollio ant.', e.arbF, e.arbMax], ['Barra antirollio post.', e.arbR, e.arbMax]];
  return '<div class="bbias"><span class="k">Ripartizione freni</span><b>' + nf(e.bias * 100, 1) + '% ant.</b></div><div class="elg">' + rows.map(r => '<div class="erow"><span>' + r[0] + '</span><span class="ev">' + (r[2] ? '<b>' + r[1] + '</b> su ' + r[2] : 'non c\'è') + '</span>' + (r[2] ? '<span class="pips" style="--n:' + r[2] + '">' + Array.from({length: r[2]}, (_, k) => '<i' + (k < r[1] ? ' class="on"' : '') + '></i>').join('') + '</span>' : '') + '</div>').join('') + '</div>';
}
function brHtml(c){
  return '<table class="tb"><thead><tr><th></th><th class="r">Freno</th><th class="r">Pastiglie</th><th class="r">Sosp.</th></tr></thead><tbody>' + [0, 1, 2, 3].map(k => '<tr><td style="white-space:nowrap">' + TYN[k] + '</td><td class="m r">' + Math.round(c.btT[k]) + '°</td><td class="m r">' + Math.round(c.bw[k] * 100) + '%</td><td class="m r">' + (c.dm.susp[k] > .004 ? '<span class="red">−' + Math.max(1, Math.round(c.dm.susp[k] * 100)) + '%</span>' : 'ok') + '</td></tr>').join('') + '</tbody></table>';
}
function paintEnergy(c){
  const C = CLS[c.cls], need = needOf(c), lapsE = c.e / need, lapsRace = Math.max(0, (R.dur - R.t) / lapEst(c)), k = boxIn(c), kL = R.T.L / 7004;
  const ring = (id, f) => { $('#' + id).style.strokeDashoffset = (314.16 * (1 - clamp(f, 0, 1))).toFixed(1); };
  ring('aRE', c.e); $('#aVE').textContent = Math.round(c.e * 100) + '%'; $('#aLE').textContent = C.ve ? 'Energia virtuale' : 'Carburante';
  if (C.ve){ ring('aRF', c.fuel / C.tank); $('#aVF').textContent = Math.round(c.fuel) + ' L'; $('#aLF').textContent = 'Carburante'; }
  else { const tot = c.stintLaps + lapsE; ring('aRF', c.stintLaps / Math.max(1, tot)); $('#aVF').textContent = c.stintLaps; $('#aLF').textContent = 'giri di stint su ' + Math.round(tot); }
  $('#aStint').textContent = 'Stint ' + c.stint + ' · ' + Math.round((R.t - c.stintT0) / 60) + ' min';
  const h5 = c.hist.filter(x => !x.out).slice(-5), avgU = h5.length ? h5.reduce((a, x) => a + x.used, 0) / h5.length : need, avgF = h5.length ? h5.reduce((a, x) => a + x.fu, 0) / h5.length : C.fuelL * kL;
  const stops = c.fin ? 0 : Math.max(0, Math.ceil((lapsRace - lapsE) / Math.floor(1 / need) - .02));
  const rows = [['Consumo medio, ultimi giri', C.ve ? nf(avgU * 100, 2) + '% al giro' : nf(avgF, 2) + ' L al giro'], ['Giri con quello che resta', nf(lapsE, 1)], ['Giri alla fine, circa', String(Math.round(lapsRace))], ['Soste ancora da fare', String(stops)]];
  if (C.ve) rows.push(['Carburante nel serbatoio', nf(c.fuel, 1) + ' L']);
  $('#aKv').innerHTML = rows.map(r => '<div><dt>' + r[0] + '</dt><dd>' + r[1] + '</dd></div>').join('');
  const nt = c.tset + 1 >= c.tyreSt, sw = c.team && c.stint % 2 === 0;
  $('#aBox').textContent = c.fin ? '–' : lapsRace <= k + .3 ? 'Non serve' : 'Giro ' + (c.lap + k);
  $('#aNext').innerHTML = c.fin ? 'Gara finita.' : lapsRace <= k + .3 ? 'Con questa ' + (C.ve ? "energia" : 'benzina') + ' arrivi alla bandiera a scacchi.' : ('<b>' + (k <= 1 ? 'Rientra a fine giro.' : 'Tra ' + k + ' giri.') + '</b> ' + (nt ? 'Gomme nuove' : 'Stesse gomme') + ', ' + (C.ve ? "energia" : 'carburante') + ' fino al ' + Math.round(Math.min(1, (lapsRace - k + 1) * need * 1.03 + need * .4) * 100) + '%' + ((sw ? ', entra ' + c.drvs[(c.di + 1) % c.drvs.length] : ', resta ' + c.drv) + '.').replace(/\.\.$/, '.'));
}
function paintAuto(c){
  const C = CLS[c.cls], d = c.dm;
  if (tab === 'gomme'){
    $('#auSub').textContent = '#' + c.num + ' ' + c.model + ' · ' + c.drv + (c.pit > 0 ? ' · ai box' : '') + ' · dati simulati';
    $('#auCmp').textContent = 'Mescola media · ' + (c.tyreAge ? giri(c.tyreAge) : 'nuove');
    paintCar($('#auCar'), c, 'big');
    const aw = (c.wear[0] + c.wear[1] + c.wear[2] + c.wear[3]) / 4, ty = $('#tyAvg');
    ty.textContent = Math.round(aw * 100) + '%'; ty.style.color = aw > .6 ? '#fff' : aw > .4 ? '#FFD60A' : '#FF453A';
    $('#tyAge').textContent = (c.tyreAge ? giri(c.tyreAge) + ' su queste gomme' : 'Gomme nuove') + ' · alla prossima sosta ' + (c.tset + 1 >= c.tyreSt ? 'si cambiano' : 'restano');
    $('#auBr').innerHTML = brHtml(c);
  } else if (tab === 'danni'){
    const st = !hasDmg(d) ? ['ok', 'Nessun danno'] : heavy(d) ? ['hv', 'Danni pesanti'] : ['lt', 'Danni leggeri'], s = $('#auStat');
    s.className = 'dstat ' + st[0]; s.textContent = st[1];
    paintCar($('#dmCar'), c, 'dmg');
    $('#auDmg').innerHTML = dmgHtml(c); $('#auImp').innerHTML = impHtml(c);
  } else if (tab === 'energia') paintEnergy(c);
  else if (tab === 'motore'){ $('#auEng').innerHTML = engHtml(c); $('#auEl').innerHTML = elHtml(c); }
}
function drawG(c){
  const bx = $('#gBox'), cv = $('#gCv'), W = bx.clientWidth; if (!W || !c.gt) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1), px = Math.round(W * dpr);
  if (cv.width !== px){ cv.width = px; cv.height = px; }
  const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, W);
  const cx = W / 2, cy = W / 2, R0 = W / 2 - 26, gm = 3.6, s = R0 / gm;
  x.strokeStyle = '#2C2D33'; x.lineWidth = 1; x.fillStyle = '#9AA1AB'; x.font = '14px Inter, sans-serif'; x.textAlign = 'left'; x.textBaseline = 'middle';
  for (let g = 1; g <= 3; g++){ x.beginPath(); x.arc(cx, cy, g * s, 0, Math.PI * 2); x.stroke(); x.fillText(g + ' g', cx + 4, cy - g * s + 10); }
  x.beginPath(); x.moveTo(cx - R0, cy); x.lineTo(cx + R0, cy); x.moveTo(cx, cy - R0); x.lineTo(cx, cy + R0); x.stroke();
  x.textAlign = 'center'; x.fillText('Frenata', cx, 11); x.fillText('Accelerazione', cx, W - 11);
  x.save(); x.translate(11, cy); x.rotate(-Math.PI / 2); x.fillText('Sinistra', 0, 0); x.restore();
  x.save(); x.translate(W - 11, cy); x.rotate(Math.PI / 2); x.fillText('Destra', 0, 0); x.restore();
  const pt = q => [cx - clamp(q[0], -gm, gm) * s, cy + clamp(q[1], -gm, gm) * s];
  const tr = c.gt;
  for (let k = 1; k < tr.length; k++){ const a = pt(tr[k - 1]), b = pt(tr[k]); x.strokeStyle = 'rgba(255,255,255,' + (k / tr.length * .75).toFixed(2) + ')'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke(); }
  const p = pt(tr[tr.length - 1] || [0, 0]);
  x.fillStyle = '#fff'; x.beginPath(); x.arc(p[0], p[1], 9, 0, Math.PI * 2); x.fill(); x.strokeStyle = '#000'; x.lineWidth = 3; x.stroke();
}

// ---------- telemetria in diretta (ultimi 20 secondi) ----------
const TRC = {n: 400, v: new Float32Array(400), th: new Float32Array(400), br: new Float32Array(400), st: new Float32Array(400), h: 0, acc: 0};
function sampleTrace(dt){
  TRC.acc = Math.min(1, TRC.acc + dt); if (TRC.acc < .05) return;
  const c = R.you, T = R.T, p = c.lp || c.prof, inP = c.pit > 0 || c.fin, i = Math.min(T.N - 1, Math.floor(c.fi));
  while (TRC.acc >= .05){
    TRC.acc -= .05; const h = TRC.h = (TRC.h + 1) % TRC.n;
    TRC.v[h] = inP ? 0 : p.v[i] * 3.6 / c.pace; TRC.th[h] = inP ? 0 : p.thr[i]; TRC.br[h] = inP ? 0 : p.brk[i]; TRC.st[h] = inP ? 0 : clamp(Math.atan(3 * T.kap[i]) * 5, -1, 1);
  }
}
function prefillTrace(){
  const c = R.you, T = R.T, p = c.lp || c.prof, h = {hi: 0};
  for (let k = 0; k < TRC.n; k++){
    let tn = (Math.max(0, c.lapT) - (TRC.n - 1 - k) * .05) / c.pace; tn = ((tn % p.T) + p.T) % p.T;
    const i = Math.min(T.N - 1, Math.floor(idxAt(p, tn, h)));
    TRC.v[k] = p.v[i] * 3.6 / c.pace; TRC.th[k] = p.thr[i]; TRC.br[k] = p.brk[i]; TRC.st[k] = clamp(Math.atan(3 * T.kap[i]) * 5, -1, 1);
  }
  TRC.h = TRC.n - 1; TRC.acc = 0;
}
function drawTrace(){
  const bx = $('#trBox'), cv = $('#trCv'), W = bx.clientWidth, H = bx.clientHeight; if (!W || !H) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)){ cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
  const n = TRC.n, ml = 38, iw = W - ml - 4, top = 6, ih = H - 12, X = k => ml + k / (n - 1) * iw, vmax = CLS[R.you.cls].vTop;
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
  squadra: [['piloti', 'Piloti'], ['classifica', 'Classifica'], ['sessioni', 'Sessioni'], ['setup', 'Setup']],
  circuiti: [['piste', 'Circuiti'], ['auto', 'Auto'], ['classi', 'Classi']],
  collega: [],
  diretta: []
};
const VT = {collega: 'Pilota e ingegnere', volante: 'Volante, pedali e classifica', diretta: 'Diretta della squadra'};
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
    const mb = $('#moreBtn'); if (mb) mb.classList.toggle('on', ['squadra', 'circuiti', 'collega', 'diretta'].includes(v));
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
  if (v === 'live'){
    if (t === 'pilota'){ updPilota(); updPStand(); }
    if (t === 'classifica') updStand();
    if (t === 'mappa'){ drawMap(); updMapSide(); }
    if (t === 'telemetria'){ drawTrace(); updTele(); drawG(R.you); }
    if (t === 'radio'){ renderRadio(); UI.radioDirty = false; }
    if (t === 'giri'){ renderLaps(); UI.lapsDirty = false; }
  }
  if (v === 'auto') drawAuto();
  if (v === 'traiettorie'){ updCList(); open3D(); setCmp(t === 'confronto'); }
  if (v === 'volante'){ drawVSel(); updVHud(); vDraw(vCar()); drawVStand(); updVInputs(); openWheel(); }
  if (v === 'analisi'){ drawAnalisi(); if (t === 'errori') drawErr(); }
  if (v === 'strategia') drawStrat(false);
  if (v === 'squadra') drawSquad();
  if (v === 'circuiti'){ drawCat(); $('#cFlt').hidden = t === 'classi'; }
  if (v === 'diretta') drOpen();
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
function afterRace(){
  $('#trkSel').value = R.T.id;
  setHead(); buildChips(); UI.radioDirty = true; UI.lapsDirty = true;
  AN.cache = {}; SG.inp = null;
  carTick(R.you, .1);
  prefillTrace();
  updHead();
  if (view) onView(view, tab);
  if (G3) build3D();
}
function setTrack(id){
  if (!TMETA[id] || !TRK[id]) return;
  prefs.trk = id; save();
  startRace(id, 20261207 + hstr(id) % 1000);
  afterRace();
}

// ---------- eventi ----------
function bind(){
  $$('.tab').forEach(x => x.setAttribute('role', 'tabpanel'));
  const ts = $('#trkSel');
  ts.innerHTML = Object.keys(TMETA).filter(k => TRK[k]).map(k => '<option value="' + k + '">' + TMETA[k].n + '</option>').join('');
  ts.addEventListener('change', () => setTrack(ts.value));
  $$('.dsp button').forEach(b => b.addEventListener('click', () => { prefs.speed = +b.dataset.x; save(); $$('.dsp button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); }));
  $$('.dsp button').forEach(x => x.setAttribute('aria-pressed', String(+x.dataset.x === prefs.speed)));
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
  vb.addEventListener('click', () => { prefs.voice = !prefs.voice; save(); vb.setAttribute('aria-pressed', String(prefs.voice)); if (prefs.voice){ if (!window.speechSynthesis) { say('info', 'Questo dispositivo non ha la voce: i messaggi restano scritti qui.', true); prefs.voice = false; vb.setAttribute('aria-pressed', 'false'); } else speak('Voce attiva. Ti parlo io durante la gara.'); } else if (window.speechSynthesis) speechSynthesis.cancel(); });
  $$('.cams').forEach(el => el.addEventListener('click', e => { const b = e.target.closest('[data-cam]'); if (b) setCam(b.dataset.cam); }));
  $$('.cams button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cam === prefs.cam)));
  $('#cList').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (!b || !G3) return; G3.focus = +b.dataset.k; G3.snap = true; G3.tvi = -1; buildLine3D(); updCList(); if (G3.mode === 'libera') setCam('libera'); });
  const ly = $('#lyLine'), ln = $('#lyNames');
  ly.checked = prefs.line; ln.checked = prefs.names;
  ly.addEventListener('change', () => { prefs.line = ly.checked; save(); if (G3) buildLine3D(); });
  ln.addEventListener('change', () => { prefs.names = ln.checked; save(); updMarks(); });
  $$('#lyCol button').forEach(b => { b.setAttribute('aria-pressed', String(b.dataset.c === prefs.col)); b.addEventListener('click', () => { prefs.col = b.dataset.c; save(); $$('#lyCol button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); if (G3) buildLine3D(); }); });
  const pick = (a, b) => { AN.a = a; AN.b = b; if (view === 'analisi') drawAnalisi(); if (G3 && G3.cmp.on) setCmp(true); else anaPrep(); };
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
  $('#qCls').addEventListener('click', e => { const b = e.target.closest('[data-q]'); if (!b) return; prefs.qc = b.dataset.q; save(); drawSquad(); });
  const cq = $('#cQ'); cq.value = prefs.q;
  cq.addEventListener('input', () => { prefs.q = cq.value; save(); drawCat(); });
  $('#cF').addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (!b) return; prefs.cf = b.dataset.f; save(); drawCat(); });
  $('#cT').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (!b) return; if (R.T.id !== b.dataset.t) setTrack(b.dataset.t); location.hash = '#live-mappa'; });
  $('#auSel').addEventListener('click', e => { const b = e.target.closest('[data-au]'); if (!b) return; AU.k = +b.dataset.au; drawAuto(); });
  tmBind();
  $('#drSel').addEventListener('click', e => { const b = e.target.closest('[data-dr]'); if (!b) return; DR.did = +b.dataset.dr; drChips(); drConnect(); });
  $('#vSel').addEventListener('click', e => { const b = e.target.closest('[data-vk]'); if (!b) return; VW.k = +b.dataset.vk; drawVSel(); updVHud(); vDraw(vCar()); drawVStand(); });
  $('#vScl').addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (!b) return; VW.scl = b.dataset.s; drawVStand(); });
  $('#eScope').addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (!b) return; ER.scope = b.dataset.s; ER.sel = -1; drawErr(); });
  $('#eList').addEventListener('click', e => { const b = e.target.closest('[data-ci]'); if (!b) return; ER.sel = +b.dataset.ci; drawErr(); });
  $('#eMap').addEventListener('click', e => { const g = e.target.closest('[data-ci]'); if (!g) return; ER.sel = +g.dataset.ci; drawErr(); });
  let et = 0; const ero = new ResizeObserver(() => { clearTimeout(et); et = setTimeout(() => { if (view === 'analisi' && tab === 'errori') drawErr(); }, 120); }); ero.observe($('#eMapB')); ero.observe($('#eTr'));
  const sh = $('#more'), mb = $('#moreBtn');
  const openSh = o => { sh.hidden = !o; mb.setAttribute('aria-expanded', String(o)); if (o){ const a = $('a', sh); if (a) a.focus(); } };
  mb.addEventListener('click', () => openSh(sh.hidden));
  sh.addEventListener('click', e => { if (e.target.closest('[data-close]') || e.target.closest('a')) openSh(false); });
  D.addEventListener('keydown', e => { if (e.key === 'Escape' && !sh.hidden) openSh(false); });
  window.addEventListener('hashchange', route);
  new ResizeObserver(fitBars).observe($('.sub'));
  new ResizeObserver(() => { if (view === 'live' && tab === 'telemetria') drawTrace(); }).observe($('#trBox'));
  new ResizeObserver(() => { if (view === 'live' && tab === 'mappa') drawMap(); }).observe($('#mBox'));
  let rt = 0; const ro = new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(() => { if (view === 'analisi' && AN.d){ if (tab === 'grafici') drawCharts(); if (tab === 'curve') drawAMap(); setCur(AN.cur); } }, 120); });
  ro.observe($('#aCh')); ro.observe($('#aMapB'));
}

// ---------- ciclo principale ----------
let last = 0, tUi = 0, tSt = 0, tChk = 0, t3 = 0, t3f = 0, tTr = 0, tAp = 0, tHd = 0, tCt = 0, tV = 0;
function loop(now){
  try {
    if (!last) last = now;
    let dt = (now - last) / 1000; last = now; if (dt > .25) dt = .25;
    const sim = dt * prefs.speed;
    let left = sim; while (left > 1e-6){ const h = Math.min(.1, left); stepRace(h); left -= h; }
    tChk += sim; if (tChk > 2){ tChk = 0; liveChecks(); }
    if (R.done && R.t - R.doneT > 25){ startRace(R.T.id, R.seed + 101); afterRace(); }
    tUi += dt; tSt += dt; t3 += dt; tTr += dt; tHd += dt; tCt += dt;
    sampleTrace(dt);
    if (tCt > .1){ const s = tCt * prefs.speed; carTick(R.you, s); if (view === 'auto'){ const ac = auCar(); if (ac !== R.you) carTick(ac, s); } if (view === 'volante'){ const vc = vCar(); if (vc !== R.you) carTick(vc, s); } tCt = 0; }
    if (tHd > .5){ updHead(); tHd = 0; }
    if (view === 'live'){
      if (tab === 'pilota'){ if (tUi > .1){ updPilota(); tUi = 0; } if (tSt > 1){ updPStand(); tSt = 0; } }
      else if (tab === 'classifica' && tSt > .5){ updStand(); tSt = 0; }
      else if (tab === 'mappa'){ moveMap(); if (tSt > .5){ updMapSide(); tSt = 0; } }
      else if (tab === 'telemetria'){ if (tTr > .05){ drawTrace(); tTr = 0; } if (tUi > .1){ updTele(); drawG(R.you); tUi = 0; } }
      else if (tab === 'radio' && UI.radioDirty){ renderRadio(); UI.radioDirty = false; }
      else if (tab === 'giri' && UI.lapsDirty){ renderLaps(); UI.lapsDirty = false; }
    }
    if (view === 'auto'){ tAp += dt; if (tAp > .3){ paintAuto(auCar()); tAp = 0; } }
    if (view === 'traiettorie' && G3){
      t3f += dt; if (!G3.small || t3f >= 1 / 32){ frame3D(t3f); t3f = 0; }
      if (t3 > .25){ upd3DHud(); updCmpUi(); updMarks(); t3 = 0; }
      if (tSt > 1){ updCList(); tSt = 0; }
    }
    if (view === 'volante'){
      if (WH.ready){ t3f += dt; if (!WH.small || t3f >= 1 / 32){ frameWheel(t3f, now); t3f = 0; } }
      tV += dt; if (tV > .1){ vDraw(vCar()); updVInputs(); tV = 0; }
      if (t3 > .5){ updVHud(); drawVStand(); t3 = 0; }
    }
    if (view === 'strategia' && tab === 'adesso' && tSt > 1){ updStratNow(); tSt = 0; }
  } catch (e) { console.error(e); }
  requestAnimationFrame(loop);
}

// ---------- server della squadra: modalità pilota e ingegnere, codice pilota, piloti ----------
// Si accende solo quando il sito è servito dal server della squadra (risponde api/status).
// Ingegnere: crea la squadra, aggiunge i piloti e dà a ognuno un codice corto (es. K7M-42X).
// Pilota: entra con quel codice, lo scrive nel programma sul PC e vede la sua diretta.
const TM = {ready: false, on: false, st: null, tok: '', me: null, team: '', drv: [], msg: '', ok: '', out: null, busy: false, del: -1, mode: 'pilota', code: ''};
const tmCodeKeep = v => { try { if (v === undefined) return localStorage.getItem('lmulab.code') || ''; if (v) localStorage.setItem('lmulab.code', v); else localStorage.removeItem('lmulab.code'); } catch (e) {} return v || ''; };
const tmTok = v => { try { if (v === undefined) return localStorage.getItem('lmulab.tok') || ''; if (v) localStorage.setItem('lmulab.tok', v); else localStorage.removeItem('lmulab.tok'); } catch (e) {} return v || ''; };
// messaggi del server (in italiano): le chiavi restano, i testi seguono la lingua della pagina
const TM_ERR = {
  'Codice sbagliato: controlla di averlo scritto bene.': 'Codice sbagliato: controlla di averlo scritto bene.',
  'Troppi tentativi: riprova tra qualche minuto.': 'Troppi tentativi: riprova tra qualche minuto.',
  'Nome o PIN sbagliati.': 'Nome o PIN sbagliati.',
  'Accesso scaduto: entra di nuovo.': 'Accesso scaduto: entra di nuovo.',
  'Esiste già un pilota con questo nome.': 'Esiste già un pilota con questo nome.',
  'Scrivi il nome del pilota.': 'Scrivi il nome del pilota.',
  'Scrivi il tuo nome.': 'Scrivi il tuo nome.',
  'Il PIN deve avere da 4 a 8 cifre.': 'Il PIN deve avere da 4 a 8 cifre.',
  'Il server è già configurato.': 'Il server è già configurato.',
  'Non puoi eliminare te stesso.': 'Non puoi eliminare te stesso.',
  'Solo l\'amministratore.': 'Solo l\'ingegnere.'
};
async function tmApi(path, opt){
  const o = opt || {}, h = {'content-type': 'application/json'};
  if (TM.tok) h.authorization = 'Bearer ' + TM.tok;
  const r = await fetch(path, {method: o.method || (o.body ? 'POST' : 'GET'), headers: h, body: o.body ? JSON.stringify(o.body) : undefined, cache: 'no-store'});
  let j = null; try { j = await r.json(); } catch (e) {}
  if (r.status === 401 && TM.me){ TM.tok = tmTok(''); TM.me = null; }
  if (!r.ok) throw new Error(j && j.error ? (TM_ERR[j.error] || j.error) : 'Il server non risponde (' + r.status + ').');
  return j;
}
async function tmInit(){
  await tmStart();
  TM.ready = true;
  if (view === 'diretta') drOpen();
}
async function tmStart(){
  try { const r = await fetch('api/status', {cache: 'no-store'}); if (!r.ok) return; const j = await r.json(); if (!j || typeof j.setup !== 'boolean') return; TM.on = true; TM.st = j; TM.team = j.team || ''; } catch (e) { return; }
  TM.tok = tmTok();
  if (TM.tok && TM.st.setup){ try { const j = await tmApi('api/me'); TM.me = j.me; TM.team = j.team; TM.code = TM.me.role === 'admin' ? '' : tmCodeKeep(); } catch (e) { TM.tok = tmTok(''); TM.me = null; } }
  if (!TM.st.setup) TM.mode = 'ingegnere';
  if (TM.me) await tmLoad();
  tmDraw();
  setInterval(() => {
    if (!TM.me || TM.busy) return;
    if (view === 'collega') tmLoad().then(tmDraw);
    else if (view === 'diretta') tmLoad().then(() => { if (view === 'diretta') drChips(); });
  }, 10000);
}
async function tmLoad(){ try { TM.drv = await tmApi('api/drivers'); } catch (e) { TM.msg = e.message; } }
const tmAdm = () => !!(TM.me && TM.me.role === 'admin');
const tmAgo = t => { if (!t) return "mai"; const m = Math.round((Date.now() - t) / 60000); return m < 1 ? "adesso" : m < 60 ? m + ' min fa' : m < 1440 ? Math.round(m / 60) + ' ore fa' : Math.round(m / 1440) + ' giorni fa'; };
const tmDl = () => location.origin + '/download/LMU_Ingegnere.exe';
// stato del PC di un pilota, in parole
const tmState = d => { const L = d.live; return L && L.connected ? 'In pista' + ': ' + esc(L.track || '') + ' · ' + esc(L.car || '') + ' · ' + "giro" + ' ' + ((L.lap || 0) + 1) + (L.best > 0 ? ' · ' + "migliore" + ' ' + lt(L.best) : '') : d.online ? 'Programma acceso, in attesa del gioco' : !d.lastSeen ? 'PC mai collegato' : 'PC non collegato' + ' · ' + 'ultima volta' + ' ' + tmAgo(d.lastSeen); };
// il messaggio che l'ingegnere manda al pilota insieme al codice
const tmInvite = (name, code) => 'Ciao' + ' ' + name + '! ' + 'Il tuo codice pilota LMU Lab è' + ' ' + code + '.\n' +
  '1. ' + 'Scarica il programma per il PC' + ': ' + tmDl() + '\n' +
  '2. ' + 'In LMU: Impostazioni, Gameplay, «Enable Plugins» su ON.' + '\n' +
  '3. ' + 'Apri il programma, premi «Squadra» e scrivi il codice.' + '\n' +
  'La tua diretta' + ': ' + location.origin + '/#collega';
function tmCodeBox(name, code, lead){
  return '<div class="tmout"><p>' + lead + '</p><div class="tmcode" aria-label="' + esc('Codice pilota') + '">' + esc(code) + '</div>' +
    '<div class="row"><button type="button" class="btn pri" data-share="' + esc(tmInvite(name, code)) + '">Invia al pilota</button><button type="button" class="btn" data-copy="' + esc(code) + '">Copia il codice</button></div></div>';
}
function tmDraw(){
  const box = $('#tmBox'), st = $('#srvSt'); if (!box || !TM.on) return;
  box.hidden = false;
  st.textContent = TM.st.setup ? 'Attivo' : 'Attivo, squadra da creare'; st.className = 'grn';
  let h = '';
  const note = (TM.msg ? '<p class="tmm bad" role="alert">' + esc(TM.msg) + '</p>' : '') + (TM.ok ? '<p class="tmm good" role="status">' + esc(TM.ok) + '</p>' : '');
  const modes = '<div class="tmmode" role="group" aria-label="Modalità"><button type="button" data-mode="pilota" aria-pressed="' + (TM.mode === 'pilota') + '">Sono il pilota</button><button type="button" data-mode="ingegnere" aria-pressed="' + (TM.mode === 'ingegnere') + '">Sono l\'ingegnere</button></div>';
  if (!TM.me){
    h = '<span class="lb">' + (TM.team ? 'Squadra' + ' ' + esc(TM.team) : 'Entra nella squadra') + '</span>' + modes;
    if (TM.mode === 'pilota'){
      h += TM.st.setup
        ? '<form class="tmf" id="tmJoin"><label class="fl">Codice pilota che ti ha dato l\'ingegnere<input name="code" class="tmcin" required maxlength="12" placeholder="K7M-42X" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>' + note + '<button class="btn pri" type="submit">Entra</button></form>'
        : '<p class="note" style="margin:0">La squadra non è ancora stata creata: chiedi all\'ingegnere il tuo codice pilota.</p>';
    } else if (!TM.st.setup){
      const cs = TM.st.codeSet;
      h += '<p class="note" style="margin:0">' + (cs ? 'Il codice di attivazione è il segreto SETUP_CODE che hai messo su Cloudflare. Serve una volta sola: chi crea la squadra ne è l\'ingegnere.' : 'Crea la squadra: ne diventi l\'ingegnere e dai un codice a ogni pilota.') + '</p>' +
        '<form class="tmf" id="tmSetup">' + (cs ? '<label class="fl">Codice di attivazione<input name="code" required autocomplete="off" autocapitalize="characters"></label>' : '') +
        '<label class="fl">Nome della squadra<input name="team" required maxlength="32" autocomplete="organization"></label>' +
        '<label class="fl">Il tuo nome<input name="name" required maxlength="32" autocomplete="name"></label>' +
        '<label class="fl">PIN, da 4 a 8 cifre<input name="pin" required type="password" inputmode="numeric" pattern="[0-9]{4,8}" autocomplete="new-password"></label>' +
        note + '<button class="btn pri" type="submit">Crea la squadra</button></form>';
    } else {
      h += '<form class="tmf" id="tmLogin"><label class="fl">Nome<input name="name" required maxlength="32" autocomplete="username"></label>' +
        '<label class="fl">PIN<input name="pin" required type="password" inputmode="numeric" pattern="[0-9]{4,8}" autocomplete="current-password"></label>' +
        note + '<button class="btn pri" type="submit">Entra</button></form>';
    }
  } else if (!tmAdm()){
    // ---- modalità pilota ----
    const d = TM.drv.find(x => x.id === TM.me.id) || TM.me;
    const on = !!d.online, L = d.live;
    h = '<div class="row sb"><span class="lb">Modalità pilota</span><button type="button" class="btn" id="tmOut">Esci</button></div>' +
      '<p class="tmwho"><b>' + esc(TM.me.name) + '</b> · ' + "squadra" + ' ' + esc(TM.team) + '</p>' + note +
      '<div class="tmpc"><i class="' + (on ? 'on' : '') + '"></i><div><b>' + (L && L.connected ? 'Sei in pista' : on ? 'Il tuo PC è collegato' : 'Il tuo PC non è ancora collegato') + '</b><small>' + tmState(d) + '</small></div></div>' +
      '<ol class="tmsteps">' +
      '<li>' + 'Scarica LMU Ingegnere sul PC dove giochi.' + ' <a class="btn pri" href="download/LMU_Ingegnere.exe" download>Scarica per Windows</a></li>' +
      '<li>' + 'In LMU: Impostazioni, Gameplay, «Enable Plugins» su ON.' + '</li>' +
      '<li>' + 'Apri il programma, premi «Squadra» e scrivi il tuo codice pilota' + (TM.code ? ': <b class="tmc1">' + esc(TM.code) + '</b>' : '.') + '</li>' +
      '</ol>' +
      '<a class="btn pri" href="#diretta">La mia diretta</a>';
  } else {
    // ---- modalità ingegnere ----
    h = '<div class="row sb"><span class="lb">Modalità ingegnere</span><button type="button" class="btn" id="tmOut">Esci</button></div>' +
      '<p class="tmwho"><b>' + esc(TM.me.name) + '</b> · ' + "squadra" + ' ' + esc(TM.team) + '</p>' + note +
      '<form class="tmf tmadd" id="tmAdd"><label class="fl">Nuovo pilota<input name="name" required maxlength="32" placeholder="Nome del pilota" autocomplete="off"></label><button class="btn pri" type="submit">Crea il codice</button></form>' +
      (TM.out ? TM.out : '') +
      '<span class="lb2">I tuoi piloti</span><ul class="tml">' + TM.drv.filter(d => d.id !== TM.me.id || d.online).map(d => {
        const on = d.online;
        return '<li><div class="tmn"><i class="' + (on ? 'on' : '') + '"></i><b>' + esc(d.name) + '</b>' + (d.role === 'admin' ? ' <small>' + "ingegnere" + '</small>' : '') + (on ? '<a class="btn" href="#diretta" data-drv="' + d.id + '">Diretta</a>' : '') + '</div>' +
          '<small>' + tmState(d) + '</small>' +
          (d.id !== TM.me.id ? '<div class="tma"><button type="button" class="btn" data-act="code" data-id="' + d.id + '">Nuovo codice</button><button type="button" class="btn ' + (TM.del === d.id ? 'red' : '') + '" data-act="del" data-id="' + d.id + '">' + (TM.del === d.id ? 'Conferma: elimina' : 'Elimina') + '</button></div>' : '') + '</li>';
      }).join('') + '</ul>' +
      (TM.drv.some(d => d.id !== TM.me.id) ? '' : '<p class="note" style="margin:0">Nessun pilota ancora: scrivi il nome qui sopra e premi «Crea il codice».</p>') +
      '<p class="note" style="margin:0">Guidi anche tu? <button type="button" class="lnk" id="tmMine">Crea il tuo codice pilota</button></p>';
  }
  box.innerHTML = h;
}
async function tmDo(fn){
  if (TM.busy) return; TM.busy = true; TM.msg = ''; TM.ok = '';
  try { await fn(); } catch (e) { TM.msg = e.message || String(e); }
  TM.busy = false; tmDraw();
}
function tmCopyFallback(b){ const i = document.createElement('textarea'); i.value = b.dataset.copy || b.dataset.share || ''; i.setAttribute('readonly', ''); i.style.position = 'fixed'; i.style.opacity = '0'; document.body.appendChild(i); i.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) {} i.remove(); return ok; }
function tmBind(){
  const box = $('#tmBox'); if (!box) return;
  box.addEventListener('submit', e => {
    e.preventDefault(); const f = e.target, v = n => (f.elements[n] ? f.elements[n].value.trim() : '');
    if (f.id === 'tmSetup') tmDo(async () => { const j = await tmApi('api/setup', {body: {code: v('code'), team: v('team'), name: v('name'), pin: v('pin')}}); TM.tok = tmTok(j.token); TM.me = j.me; TM.st.setup = true; TM.team = v('team'); TM.ok = 'Squadra creata. Ora crea il codice per ogni pilota.'; await tmLoad(); });
    if (f.id === 'tmLogin') tmDo(async () => { const j = await tmApi('api/login', {body: {name: v('name'), pin: v('pin')}}); TM.tok = tmTok(j.token); TM.me = j.me; await tmLoad(); });
    if (f.id === 'tmJoin') tmDo(async () => { const j = await tmApi('api/join', {body: {code: v('code')}}); TM.tok = tmTok(j.token); TM.me = j.me; TM.team = j.team || TM.team; TM.code = tmCodeKeep(v('code').toUpperCase()); await tmLoad(); });
    if (f.id === 'tmAdd') tmDo(async () => { const j = await tmApi('api/drivers', {body: {name: v('name')}}); TM.out = tmCodeBox(j.driver.name, j.code, '<b>' + esc(j.driver.name) + '</b> ' + 'aggiunto. Mandagli il codice: lo scrive nel programma sul PC e qui nel sito, in «Sono il pilota». Il codice si vede solo adesso: se lo perde, premi «Nuovo codice».'); await tmLoad(); });
  });
  box.addEventListener('click', e => {
    const a = e.target.closest('a[data-drv]'); if (a){ DR.did = +a.dataset.drv; return; }
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.mode){ TM.mode = b.dataset.mode; TM.msg = ''; tmDraw(); const i = box.querySelector('form input'); if (i) i.focus(); return; }
    if (b.dataset.share != null){
      const txt = b.dataset.share;
      if (navigator.share){ navigator.share({title: 'LMU Lab', text: txt}).catch(() => {}); return; }
      const done = () => { b.textContent = 'Messaggio copiato'; };
      try { navigator.clipboard.writeText(txt).then(done, () => { if (tmCopyFallback(b)) done(); }); } catch (x) { if (tmCopyFallback(b)) done(); }
      return;
    }
    if (b.dataset.copy != null){ const done = () => { b.textContent = 'Copiato'; }; try { navigator.clipboard.writeText(b.dataset.copy).then(done, () => { if (tmCopyFallback(b)) done(); }); } catch (x) { if (tmCopyFallback(b)) done(); } return; }
    if (b.id === 'tmOut'){ TM.tok = tmTok(''); TM.me = null; TM.out = null; TM.drv = []; TM.code = tmCodeKeep(''); DR.did = 0; tmDraw(); return; }
    if (b.id === 'tmMine') return tmDo(async () => { const j = await tmApi('api/drivers/' + TM.me.id + '/code', {method: 'POST'}); TM.out = tmCodeBox(TM.me.name, j.code, 'Il tuo codice pilota: scrivilo nel programma sul tuo PC. Quello vecchio non vale più.'); });
    const id = +b.dataset.id, act = b.dataset.act; if (!act) return;
    const d = TM.drv.find(x => x.id === id); if (!d) return;
    if (act === 'del'){
      if (TM.del !== id){ TM.del = id; tmDraw(); setTimeout(() => { if (TM.del === id){ TM.del = -1; tmDraw(); } }, 5000); return; }
      TM.del = -1; return tmDo(async () => { await tmApi('api/drivers/' + id, {method: 'DELETE'}); TM.out = null; TM.ok = d.name + ' ' + 'eliminato, con i suoi giri.'; await tmLoad(); });
    }
    if (act === 'code') return tmDo(async () => { const j = await tmApi('api/drivers/' + id + '/code', {method: 'POST'}); TM.out = tmCodeBox(d.name, j.code, 'Nuovo codice per' + ' <b>' + esc(d.name) + '</b>: ' + 'quello vecchio non vale più. Il PC già collegato resta collegato.'); });
  });
}
// ---------- diretta: i dati veri di LMU che il programma del PC manda al server della squadra ----------
const DR = {ws: null, did: 0, s: null, stand: null, online: false, ts: 0, wait: 1000, timer: 0, open: false, got: false};
const dv = v => typeof v === 'number' && isFinite(v);
const dn = (v, d, u) => dv(v) ? nf(v, d || 0) + (u || '') : '–';
function drOpen(){
  DR.open = true;
  if (!TM.ready){ drMsg('Mi collego al server della squadra…'); return; }
  if (!TM.on){ $('#drSel').innerHTML = ''; drMsg('La diretta funziona dal sito della squadra, con il server acceso.'); return; }
  if (!TM.me){ $('#drSel').innerHTML = ''; drMsgH('Per vedere la diretta entra nella pagina <a href="#collega">Pilota e ingegnere</a>: il pilota con il suo codice, l\'ingegnere con nome e PIN.'); return; }
  // il pilota vede solo sé stesso; l'ingegnere sceglie chi guardare
  if (!tmAdm()) DR.did = TM.me.id;
  else if (!DR.did || !TM.drv.some(d => d.id === DR.did)){ const l = TM.drv.find(d => d.live && d.live.connected) || TM.drv.find(d => d.online) || TM.me; DR.did = l ? l.id : TM.me.id; }
  drChips(); drConnect();
}
function drClose(){ DR.open = false; clearTimeout(DR.timer); if (DR.ws){ try { DR.ws.onclose = null; DR.ws.close(); } catch (e) {} DR.ws = null; } }
function drMsg(t){ $('#drBody').hidden = true; const m = $('#drMsg'); m.hidden = false; m.textContent = t; }
function drMsgH(h){ $('#drBody').hidden = true; const m = $('#drMsg'); m.hidden = false; m.innerHTML = h; }
function drChips(){
  if (!tmAdm()){ $('#drSel').innerHTML = ''; return; }
  $('#drSel').innerHTML = TM.drv.map(d => '<button type="button" class="chip" data-dr="' + d.id + '" aria-pressed="' + (d.id === DR.did) + '"><i style="background:' + (d.live ? '#30D158' : d.online ? '#FFD60A' : '#55585F') + '"></i>' + esc(d.name) + '</button>').join('');
}
function drConnect(){
  clearTimeout(DR.timer);
  if (DR.ws){ try { DR.ws.onclose = null; DR.ws.close(); } catch (e) {} }
  DR.s = null; DR.stand = null; DR.online = false; DR.got = false;
  drMsg('Mi collego alla diretta…');
  let ws;
  try { ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws/view?t=' + encodeURIComponent(TM.tok) + '&driver=' + DR.did); } catch (e) { drMsg('Il browser non riesce ad aprire la diretta.'); return; }
  DR.ws = ws;
  ws.onmessage = e => {
    let m; try { m = JSON.parse(e.data); } catch (x) { return; }
    if (m.t === 'hello'){ DR.got = true; DR.online = m.online; DR.s = m.s; DR.stand = m.stand; DR.wait = 1000; drDraw(); }
    else if (m.t === 'live' && m.d === DR.did){ DR.online = true; DR.s = m.s; if (m.stand) DR.stand = m.stand; DR.ts = Date.now(); drDraw(); }
    else if (m.t === 'agent' && m.d === DR.did){ DR.online = m.on; if (!m.on) DR.s = null; drDraw(); }
  };
  ws.onclose = async () => {
    DR.ws = null; if (!DR.open) return;
    if (!DR.got){ try { await tmApi('api/me'); } catch (e) { if (!TM.me){ drOpen(); return; } } }
    drMsg('Diretta interrotta: mi ricollego…'); DR.timer = setTimeout(drConnect, DR.wait); DR.wait = Math.min(DR.wait * 2, 20000);
  };
}
const drBar = (v, col) => '<div class="hbar"><i style="width:' + (dv(v) ? Math.round(clamp(v, 0, 1) * 100) : 0) + '%;background:' + col + '"></i></div>';
const drSes = s => { const n = s.session; return typeof n !== 'number' ? (s.sessionName || '') : n === 0 ? 'Test' : n <= 4 ? 'Prove libere' : n <= 8 ? 'Qualifica' : n === 9 ? 'Warm-up' : n <= 13 ? 'Gara' : (s.sessionName || ''); };
const drKV = (k, v, c) => '<div><span class="lb2">' + k + '</span><b' + (c ? ' style="color:' + c + '"' : '') + '>' + v + '</b></div>';
function drDraw(){
  if (!DR.open || view !== 'diretta') return;
  const d = TM.drv.find(x => x.id === DR.did), name = d ? d.name : '';
  const s = DR.s;
  if (!DR.online){ drMsg((name ? name + ' · ' : '') + 'Il programma sul PC non è acceso o non è collegato alla squadra.'); return; }
  if (!s || !s.connected){ drMsg((name ? name + ' · ' : '') + 'Programma acceso, in attesa del gioco'); return; }
  $('#drMsg').hidden = true; $('#drBody').hidden = false;
  const fl = s.underYellow ? 'Bandiera gialla' : '';
  $('#drHead').innerHTML = '<b>' + esc(name) + '</b><span>' + esc(s.model || s.car || '') + ' · ' + esc(s.cls || '') + '</span><span>' + esc(s.track || '') + ' · ' + esc(drSes(s)) + (dv(s.remaining) && s.remaining > 0 ? ' · ' + 'Fine tra' + ' ' + hms(s.remaining) : '') + '</span>' + (fl ? '<span class="drfl">' + fl + '</span>' : '') + (s.inPits ? '<span class="drfl box">Ai box</span>' : '');
  const db = s.deltaBest, dc = !dv(db) ? '#fff' : db < 0 ? '#30D158' : '#FF453A';
  const p0 = v => dv(v) && v > 0, s2 = p0(s.lastS2) && p0(s.lastS1) && s.lastS2 > s.lastS1 ? s.lastS2 - s.lastS1 : NaN, s3 = p0(s.last) && p0(s.lastS2) && s.last > s.lastS2 ? s.last - s.lastS2 : NaN;
  $('#drTimes').innerHTML = '<div class="drdl" style="color:' + dc + '">' + (dv(db) ? sg(db, 2) : '–') + '</div><span class="lb2">Delta sul migliore</span>' +
    '<div class="drg3">' + drKV('Giro ' + (s.lap + 1), dv(s.timeIntoLap) && s.timeIntoLap > 0 ? lt(s.timeIntoLap) : '–') + drKV('Ultimo', lt(s.last)) + drKV('Migliore', lt(s.best), '#BF5AF2') + '</div>' +
    '<div class="drg3">' + drKV('S1', lt(s.lastS1)) + drKV('S2', lt(s2)) + drKV('S3', lt(s3)) + '</div>' +
    '<div class="drg3">' + drKV('Posizione', s.place ? 'P' + s.place : '–') + drKV('Davanti', dv(s.gapAhead) && s.gapAhead > 0 ? '+' + nf(s.gapAhead, 1) + ' s' : '–') + drKV('Dietro', dv(s.gapBehind) && s.gapBehind > 0 ? '−' + nf(s.gapBehind, 1) + ' s' : '–') + '</div>' +
    (s.lapInvalid ? '<p class="drw">Giro non valido' + (s.trackLimits ? ' · limiti della pista: ' + s.trackLimits : '') + '</p>' : '');
  const rpmF = dv(s.rpm) && dv(s.maxRpm) && s.maxRpm > 0 ? s.rpm / s.maxRpm : 0, st = dv(s.steer) ? s.steer : 0, w = Math.abs(st) * 50;
  $('#drDrive').innerHTML = '<div class="drsp"><b class="big">' + (s.gear < 0 ? 'R' : s.gear === 0 ? 'N' : s.gear) + '</b><span class="lb2">marcia</span><b class="big">' + dn(s.speed) + '</b><span class="lb2">km/h</span></div>' +
    '<div class="rb"><i style="clip-path:inset(0 ' + (100 - Math.round(rpmF * 100)) + '% 0 0)"></i></div><span class="lb2 m">' + dn(s.rpm) + ' giri/min</span>' +
    '<div class="ped"><span class="lb2">Gas</span>' + drBar(s.thr, 'var(--grn)') + '<span class="lb2">Freno</span>' + drBar(s.brk, 'var(--red)') + '<span class="lb2">Sterzo</span><div class="hbar drst"><i style="' + (st < 0 ? 'left:' + (50 - w) + '%' : 'left:50%') + ';width:' + w + '%"></i></div></div>' +
    '<div class="drtags">' + (s.tcOn ? '<span>TC</span>' : '') + (s.absOn ? '<span>ABS</span>' : '') + (s.limiter ? '<span class="b">Limitatore</span>' : '') + '</div>';
  const W = s.wheels || [], TN = ['Ant. sx', 'Ant. dx', 'Post. sx', 'Post. dx'];
  $('#drTyre').innerHTML = '<div class="drty">' + [0, 1, 2, 3].map(k => { const t = W[k] || {}, tt = t.temp || [], m = tt.length ? (tt[0] + tt[1] + tt[2]) / 3 : NaN;
    return '<div class="tq"><span class="lb2">' + TN[k] + (dv(t.wear) ? ' · ' + Math.round(t.wear) + '%' : '') + '</span><b style="color:' + (dv(m) ? tcol(m) : '#fff') + '">' + dn(m, 0, '°') + '</b><div class="drz">' + tt.map(x => '<i style="background:' + tcol(x) + '">' + Math.round(x) + '</i>').join('') + '</div><span class="lb2">' + dn(t.press, 0, ' kPa') + (dv(t.brake) ? ' · freno ' + Math.round(t.brake) + '°' : '') + (t.flat ? ' · forata' : '') + '</span></div>'; }).join('') + '</div>' +
    '<span class="lb2">Mescole: ' + esc(s.compF || '–') + ' / ' + esc(s.compR || '–') + '</span>';
  const S = s.strategy || {};
  $('#drEn').innerHTML = '<div class="drg2">' + drKV('Benzina', dn(s.fuel, 1, ' L') + (dv(s.fuelCap) ? ' / ' + Math.round(s.fuelCap) : '')) + drKV('Energia virtuale', dn(s.ve, 1, '%')) + drKV('Batteria', dn(s.soc, 0, '%')) + drKV('Giri che restano', dn(S.lapsLeft, 1)) + '</div>' +
    '<div class="drg2">' + drKV('Al giro', dv(S.vePerLap) && S.vePerLap > 0 ? nf(S.vePerLap, 2) + '% energia' : dn(S.fuelPerLap, 2, ' L')) + drKV('Box al giro', S.pitLap ? String(S.pitLap) : '–') + drKV('Soste ancora', S.stops != null ? String(S.stops) : '–') + drKV('Da aggiungere', dn(S.fuelToAdd, 1, ' L')) + '</div>';
  $('#drEl').innerHTML = '<div class="drg3">' + drKV('TC', dv(s.tc) ? s.tc + (s.tcMax ? '/' + s.tcMax : '') : '–') + drKV('Taglio TC', dn(s.tcCut)) + drKV('ABS', dv(s.abs) ? s.abs + (s.absMax ? '/' + s.absMax : '') : '–') + drKV('Mappa', dn(s.map)) + drKV('Freni', dn(s.bias, 1, '%')) + drKV('Migrazione', dn(s.migration)) + '</div>' +
    '<div class="drg3">' + drKV('Acqua', dn(s.water, 0, '°'), s.overheat ? '#FF453A' : '') + drKV('Olio', dn(s.oil, 0, '°')) + drKV('Danni', (s.dents || []).filter(x => x > 0).length ? (s.dents.filter(x => x > 0).length + " zone") : "nessuno") + drKV('Aria', dn(s.ambient, 0, '°')) + drKV('Asfalto', dn(s.trackTemp, 0, '°')) + drKV('Pioggia', dn((s.rain || 0) * 100, 0, '%')) + '</div>';
  const st2 = DR.stand || [];
  $('#drStand').innerHTML = st2.length ? st2.slice(0, 40).map(r => '<li class="' + (r.me ? 'me' : '') + '"><span class="m">' + r.pos + '</span><span class="nm">' + esc(r.name) + ' <small>' + esc(r.cls || '') + '</small></span><span class="m g">' + (r.pit ? "box" : r.pos === 1 ? '' : r.lapsLeader > 0 ? '+' + r.lapsLeader + ' g' : dv(r.gapLeader) ? '+' + nf(r.gapLeader, 1) : '') + '</span><span class="m l">' + lt(r.last) + '</span></li>').join('') : '<li><span></span><span class="nm">Classifica non ancora arrivata</span></li>';
  const al = (s.alerts || []).slice(-6).reverse();
  $('#drAl').innerHTML = al.length ? al.map(a => '<li class="' + esc(a.level || '') + '"><span class="m">' + esc(a.t || '') + '</span>' + esc(a.text || '') + '</li>').join('') : '<li>Nessun messaggio</li>';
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
  setTrack(TMETA[prefs.trk] && TRK[prefs.trk] ? prefs.trk : 'spa');
  route();
  tmInit();
  requestAnimationFrame(loop);
  setTimeout(() => { loadThree().catch(() => {}); }, 3500);
} catch (e) {
  console.error(e);
  const m = D.createElement('p'); m.className = 'note'; m.textContent = 'Qualcosa non è partito: ricarica la pagina.'; $('.wrap').prepend(m);
}
}
