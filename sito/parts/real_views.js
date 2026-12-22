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
