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
    root.innerHTML = '<div class="cvg"><div class="co co0"></div><div class="co co1"></div><div class="co co2"></div><div class="co co3"></div><div class="csv">' + topSvg(c.cls, c.num) + '</div></div>';
    const dm = TVD[c.cls] || TVD.HY;
    Object.assign(root, {_k: key, _z: $$('[data-z]', root), _t: $$('[data-t]', root), _to: $$('[data-to]', root), _w: $('[data-w]', root), _imp: $('[data-imp]', root), _co: $$('.co', root), _hw: dm[0] / 2, _hl: dm[1] / 2});
  }
  const d = c.dm, tt = c.tt || [80, 80, 80, 80], dmg = mode === 'dmg';
  root._z.forEach(z => { const s = d.dent[+z.dataset.z]; z.setAttribute('fill', s === 2 ? '#FF453A' : s === 1 ? '#FF9F0A' : 'transparent'); z.setAttribute('fill-opacity', s === 2 ? '.7' : '.55'); });
  const w = root._w; w.setAttribute('fill', d.wing ? 'none' : d.aero > .1 ? '#FF453A' : d.aero > .025 ? '#FF9F0A' : '#45484F'); w.setAttribute('stroke', d.wing ? '#FF453A' : 'none'); w.setAttribute('stroke-width', '3'); w.setAttribute('stroke-dasharray', d.wing ? '7 5' : '');
  root._t.forEach(r => { const k = +r.dataset.t, s = +r.dataset.s, m = tt[k]; r.setAttribute('fill', d.flat[k] ? '#5B1D1D' : dmg ? (d.susp[k] > .1 ? '#FF453A' : d.susp[k] > .004 ? '#FFD60A' : '#3A3C42') : tcol(s === 0 ? m - 3 : s === 1 ? m : m + 4)); });
  root._to.forEach(r => r.classList.toggle('fl', !!d.flat[+r.dataset.to]));
  const im = root._imp, age = d.imp ? R.t - d.imp.t : 1e9;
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
  $('#auSel').innerHTML = R.cars.filter(x => x.team).map(x => '<button type="button" class="chip" data-au="' + x.k + '" aria-pressed="' + (x.k === c.k) + '"><i style="background:' + CLS[x.cls].col + '"></i>#' + x.num + ' ' + esc(x.model) + ' · ' + esc(x.drv) + '</button>').join('');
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
  return '<div class="bbias"><span class="k">Ripartizione freni</span><b>' + nf(e.bias * 100, 1) + '% ant.</b></div>' + rows.map(r => '<div class="erow"><span>' + r[0] + '</span><span class="ev">' + (r[2] ? '<b>' + r[1] + '</b> su ' + r[2] : 'non c\'è') + '</span>' + (r[2] ? '<span class="pips" style="--n:' + r[2] + '">' + Array.from({length: r[2]}, (_, k) => '<i' + (k < r[1] ? ' class="on"' : '') + '></i>').join('') + '</span>' : '') + '</div>').join('');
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
  $('#aNext').innerHTML = c.fin ? 'Gara finita.' : lapsRace <= k + .3 ? 'Con questa ' + (C.ve ? 'energia' : 'benzina') + ' arrivi alla bandiera a scacchi.' : ('<b>' + (k <= 1 ? 'Rientra a fine giro.' : 'Tra ' + k + ' giri.') + '</b> ' + (nt ? 'Gomme nuove' : 'Stesse gomme') + ', ' + (C.ve ? 'energia' : 'carburante') + ' fino al ' + Math.round(Math.min(1, (lapsRace - k + 1) * need * 1.03 + need * .4) * 100) + '%' + (sw ? ', entra ' + c.drvs[(c.di + 1) % c.drvs.length] : ', resta ' + c.drv) + '.');
}
function paintAuto(c){
  const C = CLS[c.cls], d = c.dm;
  if (tab === 'gomme'){
    $('#auSub').textContent = '#' + c.num + ' ' + c.model + ' · ' + c.drv + (c.pit > 0 ? ' · ai box' : '');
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

