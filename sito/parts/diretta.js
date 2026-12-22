// ---------- diretta: i dati veri di LMU che il programma del PC manda al sito, per chi ha il codice ----------
// Usa lo stesso collegamento delle altre pagine (RL): il pilota scelto qui è quello di tutto il sito.
const DR = {open: false};
const dv = v => typeof v === 'number' && isFinite(v);
const dn = (v, d, u) => dv(v) ? nf(v, d || 0) + (u || '') : '–';
function drOpen(){
  DR.open = true;
  if (!TM.ready){ drMsg('Mi collego al server…'); return; }
  if (!TM.on){ $('#drSel').innerHTML = ''; drMsg('La diretta funziona dal sito di LMU Lab, con il server acceso.'); return; }
  if (!TM.code){ $('#drSel').innerHTML = ''; drMsgH('Per vedere la diretta scrivi il codice nella pagina <a href="#collega">Pilota e ingegnere</a>.'); return; }
  if (!TM.drv.length){ $('#drSel').innerHTML = ''; drMsg('Nessun pilota ancora: appena un pilota scrive il codice nel programma, compare qui.'); return; }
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
