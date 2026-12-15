// ---------- analisi dei giri veri: grafici, curve, settori e micro errori ----------
const AN = {a: '', b: '', opts: [], cache: {}, d: null, cur: -1};
const lapById = id => RL.laps.find(l => 'L' + l.id === id);
// i giri da confrontare: quelli del pilota guardato (con la traccia) e il migliore di ogni altro pilota con lo stesso codice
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
  if (!R){ $('#sNowT').textContent = 'Nessun pilota in pista'; $('#sNow').innerHTML = '<p class="note" style="margin:0">' + 'I numeri di adesso arrivano quando un pilota con il tuo codice è in pista.' + '</p>'; return; }
  const s = R.s, S = s.strategy || {}, E = energyNow(s), c = R.you;
  $('#sNowT').textContent = '#' + c.num + ' ' + c.drv + ' · giro ' + (s.lap + 1);
  const tiles = [[E.ve ? 'Energia adesso' : 'Carburante adesso', E.ve ? Math.round(s.ve) + '%' : nf(s.fuel, 1) + ' L', E.lapsE === E.lapsE ? nf(E.lapsE, 1) + ' giri con quello che resta' : 'serve un giro per il consumo'],
    ['Box consigliato', S.pitLap ? 'Giro ' + S.pitLap : S.lapsToGo > 0 && E.lapsE >= S.lapsToGo ? 'Non serve' : '–', S.pitLap ? (S.pitLap <= s.lap + 1 ? 'a fine di questo giro' : 'tra ' + (S.pitLap - s.lap - 1) + ' giri') : 'dai consumi veri'],
    ['Soste ancora da fare', S.stops != null ? String(S.stops) : '–', 'secondo il ritmo di adesso'], ['Giri che restano', S.lapsToGo > 0 ? String(Math.round(S.lapsToGo)) : '–', 'circa, al ritmo di adesso'],
    ['Da aggiungere fino alla fine', S.fuelToAdd > 0 ? nf(S.fuelToAdd, 1) + ' L' : '–', 'di carburante'], ['Tempo che resta', s.remaining > 0 ? hms(s.remaining) : '–', s.track]];
  $('#sNow').innerHTML = tiles.map(r => '<article class="tl"><span class="lb">' + r[0] + '</span><b class="big">' + r[1] + '</b><span class="lb2">' + esc(r[2]) + '</span></article>').join('');
}
// ---------- squadra: i piloti con lo stesso codice ----------
const SQ = {laps: {}, at: 0, busy: false};
function sqLoad(){
  if (SQ.busy || !TM.code || Date.now() - SQ.at < 30000) return;
  SQ.busy = true; SQ.at = Date.now();
  Promise.all(TM.drv.map(d => tmApi('api/laps', {code: TM.code, p: d.id}).then(r => { SQ.laps[d.id] = r || []; }).catch(() => {}))).then(() => { SQ.busy = false; if (view === 'squadra') drawSquad(); if (R && view === 'analisi') drawAnalisi(); if (R && view === 'traiettorie' && G3 && G3.cmp.on) setCmp(true); });
}
function drawSquad(){
  sqLoad();
  $('#qSub').textContent = TM.code ? 'I piloti collegati con il codice ' + TM.code + ' e i loro tempi.' : 'Scrivi il codice nella pagina Pilota e ingegnere per vedere i piloti.';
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
