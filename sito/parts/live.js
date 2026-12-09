// ---------- live ----------
const UI = {radioDirty: true, lapsDirty: true};
const LV = {};
function initLive(){
  ['hFlag', 'hTrk', 'hPos', 'hLeft', 'cName', 'dVal', 'dBar', 'dState', 'tCur', 'tLast', 'tBest', 'secs', 'pPos', 'pCls', 'pAh', 'pAhN', 'pBh', 'pBhN', 'eLbl', 'eBig', 'eLaps', 'eBar', 'eBox2', 'gG', 'gS', 'pT', 'pB', 'rB', 'rV', 'tyQ', 'tyD', 'sChips', 'sInfo', 'mapInfo', 'mLeg', 'mFlag', 'mFlagT', 'mNear', 'iT', 'iTv', 'iB', 'iBv', 'iS', 'iSv', 'iV', 'iG', 'gTxt', 'rL', 'lpK', 'lpSum', 'lpTitle', 'lTE'].forEach(id => { LV[id] = $('#' + id); });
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
function updPilota(){
  const c = R.you, T = R.T, C = CLS[c.cls], p = c.lp || c.prof, inPit = c.pit > 0 || c.fin;
  const i = Math.min(T.N - 1, Math.floor(c.fi)), f = c.fi - i, ord = order(), oc = ord.filter(x => x.cls === c.cls), pos = oc.indexOf(c);
  const el = R.t - c.lapStart, d = c.db[c.drv];
  LV.cName.textContent = 'Delta sul migliore di ' + c.drv;
  let delta = null;
  if (d && d.lp && !inPit && !c.outLap) delta = tAtF(p, c.fi) * c.pace - tAtF(d.lp, c.fi) * d.pace;
  if (delta == null){
    LV.dVal.textContent = '–'; LV.dVal.className = 'big dl'; LV.dBar.style.cssText = 'left:50%;width:0';
    LV.dState.textContent = c.fin ? 'Arrivato' : inPit ? 'Ai box' : c.outLap ? 'Giro di uscita dai box' : 'Ancora nessun giro di riferimento';
  } else {
    LV.dVal.textContent = sg(delta, 2); LV.dVal.className = 'big dl ' + (delta < 0 ? 'f' : 's');
    const w = clamp(Math.abs(delta), 0, 1) * 50;
    LV.dBar.style.cssText = delta < 0 ? 'left:' + (50 - w) + '%;width:' + w + '%;background:#30D158' : 'left:50%;width:' + w + '%;background:#FF453A';
    LV.dState.textContent = delta < 0 ? 'Più veloce' : 'Più lento';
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
  LV.tyQ.innerHTML = [0, 1, 2, 3].map(q => '<div class="tq"><span class="lb2">' + TYN[q] + '</span><b class="big" style="color:' + tcol(tt[q]) + '">' + Math.round(tt[q]) + '°</b><span class="lb2">' + (c.dm.flat[q] ? '<span class="red">forata</span>' : Math.round(c.wear[q] * 100) + '%') + '</span></div>').join('');
  LV.tyD.textContent = 'Gradi e gomma rimasta · ' + (c.tyreAge ? giri(c.tyreAge) + ' su queste gomme' : 'gomme nuove') + ', media ' + Math.round(aw * 100) + '%';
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
    return '<tr class="' + (c.you ? 'you' : c.team ? 'tmc' : '') + '"><td class="m">' + (k + 1) + '</td><td class="ca"><div class="cn"><span class="cdot" style="background:' + C.col + '"></span><b>#' + c.num + '</b> ' + esc(c.drv) + (c.you ? ' (tu)' : '') + '</div><small>' + esc(c.model) + '</small></td><td class="m r">' + (st ? '<span class="pitb">' + st + '</span>' : gap) + '</td><td class="m r hq">' + iv + '</td><td class="m r hq2">' + lt(c.last) + '</td><td class="m r">' + c.stops + '</td></tr>';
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
  LV.iV.textContent = Math.round(v) + ' km/h'; LV.iG.textContent = inP ? 'N' : p.gear[i];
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

