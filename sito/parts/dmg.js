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
    c.btT[k] += ((inP ? 250 : 280 + br * (front ? 780 : 560) + v * 1.2) - c.btT[k]) * k2;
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
function topSvg(cls, num, plain){
  const dm = TVD[cls] || TVD.HY, W = dm[0], L = dm[1], hw = W / 2, hl = L / 2, pr = dm[2], col = CLS[cls].col, id = 'tv' + (++UID);
  const P = a => a.map(v => typeof v === 'number' ? +v.toFixed(1) : v).join(' ');
  let body, det, ext = '', wing, nb;
  if (pr){
    body = P(['M', -hw + 14, -hl + 2, 'Q', 0, -hl - 12, hw - 14, -hl + 2, 'L', hw, -hl + 18, 'L', hw, -hl + 130, 'Q', hw, -hl + 146, hw - 8, -hl + 154, 'L', hw - 14, -hl + 190, 'L', hw - 16, hl - 180, 'Q', hw - 16, hl - 162, hw - 4, hl - 154, 'L', hw, hl - 140, 'L', hw, hl - 36, 'Q', hw - 2, hl - 14, hw - 20, hl - 8,
      'L', -hw + 20, hl - 8, 'Q', -hw + 2, hl - 14, -hw, hl - 36, 'L', -hw, hl - 140, 'L', -hw + 4, hl - 154, 'Q', -hw + 16, hl - 162, -hw + 16, hl - 180, 'L', -hw + 14, -hl + 190, 'L', -hw + 8, -hl + 154, 'Q', -hw, -hl + 146, -hw, -hl + 130, 'L', -hw, -hl + 18, 'Z']);
    det = '<path class="cov" d="' + P(['M', -32, -hl + 6, 'L', 32, -hl + 6, 'L', 26, -hl + 118, 'L', -26, -hl + 118, 'Z']) + '"/>' +
      '<path class="cov" d="' + P(['M', -30, hl - 182, 'L', -16, hl - 40, 'L', 16, hl - 40, 'L', 30, hl - 182, 'Z']) + '"/>' +
      '<path class="gls" d="' + P(['M', -hw + 18, -hl + 200, 'L', -hw + 30, -hl + 200, 'L', -hw + 28, -hl + 250, 'L', -hw + 18, -hl + 250, 'Z', 'M', hw - 18, -hl + 200, 'L', hw - 30, -hl + 200, 'L', hw - 28, -hl + 250, 'L', hw - 18, -hl + 250, 'Z']) + '"/>' +
      '<path class="cab" d="' + P(['M', -36, -hl + 190, 'C', -40, -hl + 152, 40, -hl + 152, 36, -hl + 190, 'L', 40, hl - 212, 'Q', 40, hl - 180, 0, hl - 176, 'Q', -40, hl - 180, -40, hl - 212, 'Z']) + '"/>' +
      '<path class="gls" d="' + P(['M', -31, -hl + 192, 'C', -34, -hl + 163, 34, -hl + 163, 31, -hl + 192, 'L', 33, -hl + 228, 'Q', 0, -hl + 238, -33, -hl + 228, 'Z']) + '"/>' +
      '<line class="fin" x1="0" y1="' + (hl - 176) + '" x2="0" y2="' + (hl - 42) + '"/>';
    wing = '<rect data-w x="' + (-hw + 1) + '" y="' + (hl - 32) + '" width="' + (W - 2) + '" height="22" rx="4" fill="#3B4658"/><rect x="' + (-hw - 1) + '" y="' + (hl - 40) + '" width="5" height="36" rx="2" fill="#4A566D"/><rect x="' + (hw - 4) + '" y="' + (hl - 40) + '" width="5" height="36" rx="2" fill="#4A566D"/>';
    nb = hl - 112;
  } else {
    body = P(['M', -hw + 22, -hl + 3, 'Q', 0, -hl - 8, hw - 22, -hl + 3, 'Q', hw - 4, -hl + 10, hw, -hl + 36, 'L', hw, -hl + 116, 'Q', hw, -hl + 134, hw - 8, -hl + 142, 'L', hw - 10, hl - 164, 'Q', hw - 10, hl - 150, hw, hl - 136, 'L', hw, hl - 40, 'Q', hw - 2, hl - 10, hw - 26, hl - 3,
      'L', -hw + 26, hl - 3, 'Q', -hw + 2, hl - 10, -hw, hl - 40, 'L', -hw, hl - 136, 'Q', -hw + 10, hl - 150, -hw + 10, hl - 164, 'L', -hw + 8, -hl + 142, 'Q', -hw, -hl + 134, -hw, -hl + 116, 'L', -hw, -hl + 36, 'Q', -hw + 4, -hl + 10, -hw + 22, -hl + 3, 'Z']);
    det = '<path class="vent" d="' + P(['M', -40, -hl + 46, 'L', -32, -hl + 118, 'M', 40, -hl + 46, 'L', 32, -hl + 118]) + '"/>' +
      '<path class="gls" d="' + P(['M', -hw + 30, -hl + 170, 'L', hw - 30, -hl + 170, 'L', hw - 36, -hl + 218, 'L', -hw + 36, -hl + 218, 'Z']) + '"/>' +
      '<path class="cab" d="' + P(['M', -hw + 36, -hl + 218, 'L', hw - 36, -hl + 218, 'L', hw - 38, -hl + 300, 'L', -hw + 38, -hl + 300, 'Z']) + '"/>' +
      '<path class="gls" d="' + P(['M', -hw + 38, -hl + 300, 'L', hw - 38, -hl + 300, 'L', hw - 48, -hl + 346, 'L', -hw + 48, -hl + 346, 'Z']) + '"/>';
    ext = '<rect class="cov" x="' + (hw - 3) + '" y="' + (-hl + 174) + '" width="13" height="9" rx="3"/><rect class="cov" x="' + (-hw - 10) + '" y="' + (-hl + 174) + '" width="13" height="9" rx="3"/>';
    wing = '<rect x="-34" y="' + (hl - 58) + '" width="5" height="16" fill="#4A566D"/><rect x="29" y="' + (hl - 58) + '" width="5" height="16" fill="#4A566D"/><rect data-w x="' + (-hw + 12) + '" y="' + (hl - 46) + '" width="' + (W - 24) + '" height="18" rx="3" fill="#3B4658"/>';
    nb = -hl + 90;
  }
  const xa = -W / 6, xb = W / 6, ya = -L / 6, yb = L / 6, X0 = -hw - 30, X1 = hw + 30, Y0 = -hl - 30, Y1 = hl + 30;
  const Z = [[xa, Y0, xb, ya], [X0, Y0, xa, ya], [X0, ya, xa, yb], [X0, yb, xa, Y1], [xa, yb, xb, Y1], [xb, yb, X1, Y1], [xb, ya, X1, yb], [xb, Y0, X1, ya]];
  const tyl = pr ? 76 : 70, tw = 34, cyF = -hl + (pr ? 74 : 72), cyR = hl - (pr ? 88 : 86);
  let ty = '';
  for (let k = 0; k < 4; k++){
    const left = k % 2 === 0, cy = k < 2 ? cyF : cyR, x0 = left ? -hw - 6 - tw : hw + 6, y0 = cy - tyl / 2;
    ty += '<rect x="' + (left ? -hw - 7 : hw - 1) + '" y="' + (cy - 4) + '" width="8" height="8" fill="#3B4658"/><clipPath id="' + id + 't' + k + '"><rect x="' + x0 + '" y="' + y0 + '" width="' + tw + '" height="' + tyl + '" rx="7"/></clipPath><g clip-path="url(#' + id + 't' + k + ')">';
    for (let q = 0; q < 3; q++) ty += '<rect data-t="' + k + '" data-s="' + (left ? q : 2 - q) + '" x="' + (x0 + q * tw / 3).toFixed(1) + '" y="' + y0 + '" width="' + (tw / 3 + .6).toFixed(1) + '" height="' + tyl + '" fill="#2B3546"/>';
    ty += '</g><rect class="tyo" data-to="' + k + '" x="' + x0 + '" y="' + y0 + '" width="' + tw + '" height="' + tyl + '" rx="7"/>';
  }
  const f = v => v.toFixed(1);
  return '<svg class="tv" viewBox="' + (-hw - 48) + ' ' + (-hl - 12) + ' ' + (W + 96) + ' ' + (L + 24) + '" role="img" aria-label="Sagoma vista dall\'alto, classe ' + CLS[cls].n + '"><defs><clipPath id="' + id + '"><path d="' + body + '"/></clipPath></defs>' + ty +
    '<path class="bd" d="' + body + '"/><g clip-path="url(#' + id + ')"><rect x="-6" y="' + (-hl + 4) + '" width="12" height="' + (L - 8) + '" fill="' + col + '"/>' + det +
    Z.map((z, k) => '<rect data-z="' + k + '" x="' + f(z[0]) + '" y="' + f(z[1]) + '" width="' + f(z[2] - z[0]) + '" height="' + f(z[3] - z[1]) + '" fill="transparent"/>').join('') +
    '<path class="gl2" d="M' + f(xa) + ' ' + Y0 + 'V' + Y1 + 'M' + f(xb) + ' ' + Y0 + 'V' + Y1 + 'M' + X0 + ' ' + f(ya) + 'H' + X1 + 'M' + X0 + ' ' + f(yb) + 'H' + X1 + '"/></g>' + ext + wing +
    (plain ? '' : '<circle cx="0" cy="' + nb + '" r="17" fill="' + (plain === false ? '#fff' : '#fff') + '"/><text class="num" x="0" y="' + nb + '">' + esc(num) + '</text>') +
    '<g class="imp" data-imp style="display:none"><circle r="9" fill="#EF4444"/><circle class="ring" r="9" fill="none" stroke="#EF4444" stroke-width="3"/></g></svg>';
}
function coHtml(c, k, big){
  const m = c.tt ? c.tt[k] : 80, left = k % 2 === 0, o = m - 3, i = m + 4, wr = Math.round(c.wear[k] * 100), d = c.dm;
  let h = '<div class="tn">' + TYN[k] + ' · <b' + (wr < 45 ? ' class="yel"' : '') + '>' + wr + '%</b></div><div class="tb2" style="color:' + tcol(m) + '">' + Math.round(m) + '°</div>';
  if (big) h += '<div class="t3">' + (left ? [o, m, i] : [i, m, o]).map(t => '<i style="background:' + tcol(t) + '">' + Math.round(t) + '</i>').join('') + '</div>';
  h += '<div class="tk">' + Math.round(150 + .25 * m) + ' kPa' + (big && c.btT ? '<br>Freno ' + Math.round(c.btT[k]) + ' °C<br>Pastiglie ' + Math.round(c.bw[k] * 100) + '%' : '') + '</div>';
  if (d.flat[k]) h += '<div class="tk warn">Forata</div>';
  else if (big && d.susp[k] > .004) h += '<div class="tk ' + (d.susp[k] > .1 ? 'warn' : 'yel') + '">Sospensione −' + Math.max(1, Math.round(d.susp[k] * 100)) + '%</div>';
  return h;
}
function paintCar(root, c, big){
  if (!root) return;
  const key = c.k + '|' + R.rid + '|' + big;
  if (root._k !== key){
    root.innerHTML = '<div class="cvg' + (big ? '' : ' sm') + '"><div class="co co0"></div><div class="co co1"></div><div class="co co2"></div><div class="co co3"></div><div class="csv">' + topSvg(c.cls, c.num) + '</div></div>';
    const dm = TVD[c.cls] || TVD.HY;
    Object.assign(root, {_k: key, _z: $$('[data-z]', root), _t: $$('[data-t]', root), _to: $$('[data-to]', root), _w: $('[data-w]', root), _imp: $('[data-imp]', root), _co: $$('.co', root), _hw: dm[0] / 2, _hl: dm[1] / 2});
  }
  const d = c.dm, tt = c.tt || [80, 80, 80, 80];
  root._z.forEach(z => { const s = d.dent[+z.dataset.z]; z.setAttribute('fill', s === 2 ? '#EF4444' : s === 1 ? '#F59E0B' : 'transparent'); z.setAttribute('fill-opacity', s === 2 ? '.72' : '.58'); });
  const w = root._w; w.setAttribute('fill', d.wing ? 'none' : d.aero > .1 ? '#EF4444' : d.aero > .025 ? '#F59E0B' : '#3B4658'); w.setAttribute('stroke', d.wing ? '#EF4444' : 'none'); w.setAttribute('stroke-width', '3'); w.setAttribute('stroke-dasharray', d.wing ? '7 5' : '');
  root._t.forEach(r => { const k = +r.dataset.t, s = +r.dataset.s, m = tt[k]; r.setAttribute('fill', d.flat[k] ? '#5B1D1D' : tcol(s === 0 ? m - 3 : s === 1 ? m : m + 4)); });
  root._to.forEach(r => r.classList.toggle('fl', !!d.flat[+r.dataset.to]));
  const im = root._imp, age = d.imp ? R.t - d.imp.t : 1e9;
  if (age >= 0 && age < 900){ im.style.display = ''; im.setAttribute('transform', 'translate(' + (d.imp.x * root._hw).toFixed(1) + ',' + (d.imp.y * root._hl).toFixed(1) + ')'); im.style.opacity = String(clamp(1 - age / 900, .4, 1)); }
  else im.style.display = 'none';
  root._co.forEach((el, k) => { el.innerHTML = coHtml(c, k, big); });
}
function clsBand(){
  return ['HY', 'P2', 'P3', 'GT3', 'GTE'].map(k => { const g = CC.find(x => x[0] === k), n = g ? g[1].length : 0; return '<div class="tvc">' + topSvg(k, '', true) + '<b>' + CLS[k].n + '</b><span class="k">' + n + (n === 1 ? ' auto nel gioco' : ' auto nel gioco') + '</span></div>'; }).join('');
}

// ---------- pagina auto e danni ----------
const AU = {k: -1};
function auCar(){ let c = R.cars[AU.k]; if (!c || !c.team) c = R.you; AU.k = c.k; return c; }
function drawAuto(){
  const c = auCar();
  $('#auSel').innerHTML = R.cars.filter(x => x.team).map(x => '<button type="button" class="chip" data-au="' + x.k + '" aria-pressed="' + (x.k === c.k) + '"><i style="background:' + CLS[x.cls].col + '"></i>#' + x.num + ' ' + esc(x.model) + '</button>').join('');
  const cb = $('#auCls'); if (!cb.innerHTML) cb.innerHTML = clsBand();
  carTick(c, .1); paintAuto(c);
}
function dmgHtml(c){
  const d = c.dm, ig = integ(d), est = repairEst(d), lE = lapEst(c), l1 = dmgPen(d) * lE, left = Math.max(0, (R.dur - R.t) / lE), tot = l1 * left;
  const zs = d.dent.map((s, k) => s ? ZN[k] + (s === 2 ? ', pesante' : ', leggero') : '').filter(Boolean);
  const su = d.susp.map((s, k) => s > .004 ? TYN[k] + ' −' + Math.max(1, Math.round(s * 100)) + '%' : '').filter(Boolean);
  let adv;
  if (!hasDmg(d)) adv = 'nessun danno, l\'auto è a posto.';
  else if (d.wing || d.flat.some(Boolean)) adv = 'rientra ai box a fine giro: ' + (d.wing ? 'senza ala posteriore' : 'con una gomma forata') + ' perdi troppo tempo.';
  else if (tot > est * 1.1) adv = 'conviene riparare alla prossima sosta. I danni costano circa ' + nf(l1, 2) + ' s al giro, ' + Math.round(tot) + ' s fino alla fine; la riparazione circa ' + est + ' s.';
  else adv = 'non conviene riparare. I danni costano circa ' + nf(l1, 2) + ' s al giro, ' + Math.round(tot) + ' s fino alla fine: meno dei ' + est + ' s della riparazione.';
  const igc = ig > .9 ? '#22C55E' : ig > .7 ? '#F59E0B' : '#EF4444';
  return '<div class="dint"><div class="dintn"><span class="k">Integrità della carrozzeria</span><b style="color:' + igc + '">' + Math.round(ig * 100) + '%</b></div><div class="hbar"><i style="width:' + Math.round(ig * 100) + '%;background:' + igc + '"></i></div></div>' +
    '<dl class="kv dkv">' + [['Zone colpite', zs.length ? zs.join('<br>') : 'nessuna'], ['Aerodinamica', d.aero > .004 ? '−' + Math.max(1, Math.round(d.aero * 100)) + '%' : 'integra'], ['Ala posteriore', d.wing ? '<span class="warn2">staccata</span>' : 'al suo posto'], ['Sospensioni', su.length ? su.join('<br>') : 'nessun danno'], ['Gomme forate', d.flat.some(Boolean) ? '<span class="warn2">' + d.flat.map((x, k) => x ? TYN[k] : '').filter(Boolean).join(', ') + '</span>' : 'nessuna'], ['Riparazione ai box', est ? 'circa ' + est + ' s' : 'non serve']].map(r => '<div><dt>' + r[0] + '</dt><dd>' + r[1] + '</dd></div>').join('') + '</dl>' +
    '<div class="bx"><b>Consiglio dell\'ingegnere:</b> ' + adv + '</div>';
}
function impHtml(c){
  const l = c.dm.log.slice().reverse();
  return l.length ? l.map(m => '<li><span class="m">' + hms(m.t) + '</span><p><i class="cdot" style="background:' + (m.sev === 2 ? '#EF4444' : '#F59E0B') + '"></i>' + (m.sev === 2 ? 'Urto forte' : 'Contatto leggero') + ' in zona ' + ZN[m.zone] + '</p></li>').join('') : '<li><span class="m">–</span><p>Nessun contatto in questa gara.</p></li>';
}
function engHtml(c){
  const C = CLS[c.cls], e = c.eng, h = c.hy;
  const bar = (v, a, b, ok, col) => '<div class="hbar"><i style="width:' + (clamp((v - a) / (b - a), 0, 1) * 100).toFixed(0) + '%;background:' + (col || (v > ok ? '#EF4444' : '#22C55E')) + '"></i></div>';
  let s = '<div class="mrow"><span>Acqua</span><b>' + Math.round(e.w) + ' °C</b></div>' + bar(e.w, 60, 120, 105) + '<div class="mrow"><span>Olio</span><b>' + Math.round(e.o) + ' °C</b></div>' + bar(e.o, 70, 140, 125);
  if (C.hy) s += '<h3 class="sub">Ibrido</h3><div class="mrow"><span>Batteria</span><b>' + Math.round(h.soc * 100) + '%</b></div>' + bar(h.soc, 0, 1, 2, '#38BDF8') +
    '<div class="mrow"><span>Motore elettrico</span><b class="' + (h.st === 2 ? 'grn' : h.st === 3 ? 'cyn' : '') + '">' + ['non disponibile', 'fermo', 'in spinta', 'in recupero'][h.st] + '</b></div><div class="mrow"><span>Coppia</span><b class="m">' + h.tq + ' Nm</b></div><div class="mrow"><span>Recupero</span><b class="m">' + h.kw + ' kW</b></div><div class="mrow"><span>Temperatura</span><b class="m">' + Math.round(h.mt) + ' °C</b></div>';
  else s += '<p class="k" style="margin:12px 0 0">Le ' + C.n + ' non hanno il sistema ibrido.</p>';
  return s;
}
function elHtml(c){
  const e = c.el, rows = [['Controllo trazione', e.tc, e.tcMax], ['Slittamento TC', e.slip, e.slipMax], ['Taglio TC', e.cut, e.cutMax], ['ABS', e.abs, e.absMax], ['Mappa motore', e.map, e.mapMax], ['Migrazione freno', e.mig, e.migMax], ['Barra antirollio ant.', e.arbF, e.arbMax], ['Barra antirollio post.', e.arbR, e.arbMax]];
  return '<div class="bbias"><span class="k">Ripartizione freni</span><b>' + nf(e.bias * 100, 1) + '% ant.</b></div>' + rows.map(r => '<div class="erow"><span>' + r[0] + '</span><span class="ev">' + (r[2] ? '<b>' + r[1] + '</b> su ' + r[2] : 'non c\'è') + '</span>' + (r[2] ? '<span class="pips" style="--n:' + r[2] + '">' + Array.from({length: r[2]}, (_, k) => '<i' + (k < r[1] ? ' class="on"' : '') + '></i>').join('') + '</span>' : '') + '</div>').join('');
}
function brHtml(c){
  return '<table class="tb"><thead><tr><th></th><th class="r">Freno</th><th class="r">Pastiglie</th><th class="r">Gomma</th><th class="r">Sosp.</th></tr></thead><tbody>' + [0, 1, 2, 3].map(k => '<tr><td style="white-space:nowrap">' + TYN[k] + '</td><td class="m r">' + Math.round(c.btT[k]) + '°</td><td class="m r">' + Math.round(c.bw[k] * 100) + '%</td><td class="m r">' + Math.round(c.wear[k] * 100) + '%</td><td class="m r">' + (c.dm.susp[k] > .004 ? '−' + Math.max(1, Math.round(c.dm.susp[k] * 100)) + '%' : 'ok') + '</td></tr>').join('') + '</tbody></table>';
}
function paintAuto(c){
  const C = CLS[c.cls], d = c.dm, st = !hasDmg(d) ? ['ok', 'Nessun danno'] : heavy(d) ? ['hv', 'Danni pesanti'] : ['lt', 'Danni leggeri'];
  $('#auSub').textContent = '#' + c.num + ' ' + c.model + ' · ' + C.n + ' · alla guida ' + c.drv + (c.pit > 0 ? ' · ai box' : '') + '. Stato in diretta, dati simulati.';
  const s = $('#auStat'); s.className = 'dstat ' + st[0]; s.textContent = st[1];
  paintCar($('#auCar'), c, true);
  $('#auDmg').innerHTML = dmgHtml(c); $('#auImp').innerHTML = impHtml(c); $('#auEng').innerHTML = engHtml(c); $('#auEl').innerHTML = elHtml(c); $('#auBr').innerHTML = brHtml(c);
  $('#auCmp').textContent = 'Mescola media · ' + (c.tyreAge ? giri(c.tyreAge) : 'nuove');
  const g = c.g || {lat: 0, lon: 0};
  $('#gTxt').innerHTML = '<div><span class="k">In curva</span><b>' + nf(Math.abs(g.lat), 1) + ' g</b></div><div><span class="k">' + (g.lon < 0 ? 'In frenata' : 'In accelerazione') + '</span><b>' + nf(Math.abs(g.lon), 1) + ' g</b></div><div><span class="k">Max in curva, questo giro</span><b>' + nf(c.gm.lat, 1) + ' g</b></div><div><span class="k">Max in frenata, questo giro</span><b>' + nf(c.gm.brk, 1) + ' g</b></div>';
}
function drawG(c){
  const bx = $('#gBox'), cv = $('#gCv'), W = bx.clientWidth; if (!W || !c.gt) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1), px = Math.round(W * dpr);
  if (cv.width !== px){ cv.width = px; cv.height = px; }
  const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, W);
  const cx = W / 2, cy = W / 2, R0 = W / 2 - 24, gm = 3.6, s = R0 / gm;
  x.strokeStyle = '#2B3546'; x.lineWidth = 1; x.fillStyle = '#8A94A3'; x.font = '13px Inter, sans-serif'; x.textAlign = 'left'; x.textBaseline = 'middle';
  for (let g = 1; g <= 3; g++){ x.beginPath(); x.arc(cx, cy, g * s, 0, Math.PI * 2); x.stroke(); x.fillText(g + ' g', cx + 4, cy - g * s + 9); }
  x.beginPath(); x.moveTo(cx - R0, cy); x.lineTo(cx + R0, cy); x.moveTo(cx, cy - R0); x.lineTo(cx, cy + R0); x.stroke();
  x.textAlign = 'center'; x.fillText('Frenata', cx, 10); x.fillText('Accelerazione', cx, W - 10);
  x.save(); x.translate(10, cy); x.rotate(-Math.PI / 2); x.fillText('Sinistra', 0, 0); x.restore();
  x.save(); x.translate(W - 10, cy); x.rotate(Math.PI / 2); x.fillText('Destra', 0, 0); x.restore();
  const pt = q => [cx - clamp(q[0], -gm, gm) * s, cy + clamp(q[1], -gm, gm) * s];
  const tr = c.gt;
  for (let k = 1; k < tr.length; k++){ const a = pt(tr[k - 1]), b = pt(tr[k]); x.strokeStyle = 'rgba(255,179,0,' + (k / tr.length * .7).toFixed(2) + ')'; x.lineWidth = 2; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke(); }
  const p = pt(tr[tr.length - 1] || [0, 0]);
  x.fillStyle = '#FFB300'; x.beginPath(); x.arc(p[0], p[1], 7, 0, Math.PI * 2); x.fill(); x.strokeStyle = '#0B0E13'; x.lineWidth = 2; x.stroke();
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
function drawTrace(){
  const bx = $('#trBox'), cv = $('#trCv'), W = bx.clientWidth, H = bx.clientHeight; if (!W || !H) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)){ cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
  const n = TRC.n, ml = 38, iw = W - ml - 4, top = 6, ih = H - 12, X = k => ml + k / (n - 1) * iw, vmax = CLS[R.you.cls].vTop;
  x.strokeStyle = '#222A36'; x.lineWidth = 1; x.fillStyle = '#8A94A3'; x.font = '13px Inter, sans-serif'; x.textAlign = 'right'; x.textBaseline = 'middle';
  for (const v of [100, 200, 300]){ if (v >= vmax) continue; const y = top + ih - v / vmax * ih; x.beginPath(); x.moveTo(ml, y); x.lineTo(W - 4, y); x.stroke(); x.fillText(String(v), ml - 6, y); }
  const line = (arr, f, col, w, fill) => { x.beginPath(); for (let k = 0; k < n; k++){ const y = f(arr[(TRC.h + 1 + k) % n]); if (k) x.lineTo(X(k), y); else x.moveTo(X(k), y); } if (fill){ x.lineTo(X(n - 1), top + ih); x.lineTo(X(0), top + ih); x.closePath(); x.fillStyle = fill; x.fill(); } else { x.strokeStyle = col; x.lineWidth = w; x.lineJoin = 'round'; x.stroke(); } };
  const yP = v => top + ih - v * ih;
  line(TRC.br, yP, '', 0, 'rgba(239,68,68,.28)'); line(TRC.br, yP, '#EF4444', 1.5);
  line(TRC.th, yP, '#22C55E', 1.5);
  line(TRC.st, v => top + ih / 2 - v * ih * .45, '#38BDF8', 1.2);
  line(TRC.v, v => top + ih - v / vmax * ih, '#E6EAF0', 2.2);
}
