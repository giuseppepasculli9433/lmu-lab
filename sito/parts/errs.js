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
  $('#eKpi').innerHTML = '<div class="kpi"><span class="lb2">Giri guardati</span><b>' + laps.length + '</b></div><div class="kpi"><span class="lb2">Errori a giro</span><b>' + nf(cnt / nl, 1) + '</b></div><div class="kpi"><span class="lb2">Tempo perso a giro</span><b class="' + (tot / nl > .3 ? 'red' : '') + '">' + nf(tot / nl, 2) + ' s</b></div><div class="kpi"><span class="lb2">Punto peggiore</span><b>' + (w ? 'Curva ' + w.n : '–') + '</b></div>';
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
