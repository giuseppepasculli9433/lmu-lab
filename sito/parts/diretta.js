// ---------- diretta: i dati veri di LMU che il programma del PC manda al sito, per chi ha il codice ----------
const DR = {ws: null, did: 0, s: null, stand: null, online: false, ts: 0, wait: 1000, timer: 0, open: false, got: false};
const dv = v => typeof v === 'number' && isFinite(v);
const dn = (v, d, u) => dv(v) ? nf(v, d || 0) + (u || '') : '–';
function drOpen(){
  DR.open = true;
  if (!TM.ready){ drMsg('Mi collego al server…'); return; }
  if (!TM.on){ $('#drSel').innerHTML = ''; drMsg('La diretta funziona dal sito di LMU Lab, con il server acceso.'); return; }
  if (!TM.code){ $('#drSel').innerHTML = ''; drMsgH('Per vedere la diretta scrivi il codice nella pagina <a href="#collega">Pilota e ingegnere</a>.'); return; }
  if (!TM.drv.length){ DR.did = 0; $('#drSel').innerHTML = ''; drMsg('Nessun pilota ancora: appena un pilota scrive il codice nel programma, compare qui.'); return; }
  // chi guardare: quello scelto, se no chi è in pista, se no chi ha il PC acceso
  if (!DR.did || !TM.drv.some(d => d.id === DR.did)){ const l = TM.drv.find(d => d.live && d.live.connected) || TM.drv.find(d => d.online) || TM.drv[0]; DR.did = l.id; }
  drChips(); drConnect();
}
function drClose(){ DR.open = false; clearTimeout(DR.timer); if (DR.ws){ try { DR.ws.onclose = null; DR.ws.close(); } catch (e) {} DR.ws = null; } }
function drMsg(t){ $('#drBody').hidden = true; const m = $('#drMsg'); m.hidden = false; m.textContent = t; }
function drMsgH(h){ $('#drBody').hidden = true; const m = $('#drMsg'); m.hidden = false; m.innerHTML = h; }
function drChips(){
  $('#drSel').innerHTML = TM.drv.map(d => '<button type="button" class="chip" data-dr="' + d.id + '" aria-pressed="' + (d.id === DR.did) + '"><i style="background:' + (d.live ? '#30D158' : d.online ? '#FFD60A' : '#55585F') + '"></i>' + esc(d.name) + '</button>').join('');
}
function drConnect(){
  clearTimeout(DR.timer);
  if (DR.ws){ try { DR.ws.onclose = null; DR.ws.close(); } catch (e) {} }
  DR.s = null; DR.stand = null; DR.online = false; DR.got = false;
  drMsg('Mi collego alla diretta…');
  let ws;
  try { ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws/view?c=' + encodeURIComponent(TM.code) + '&p=' + DR.did); } catch (e) { drMsg('Il browser non riesce ad aprire la diretta.'); return; }
  DR.ws = ws;
  ws.onmessage = e => {
    let m; try { m = JSON.parse(e.data); } catch (x) { return; }
    if (m.t === 'hello'){ DR.got = true; DR.online = m.online; DR.s = m.s; DR.stand = m.stand; DR.wait = 1000; drDraw(); }
    else if (m.t === 'live' && m.d === DR.did){ DR.online = true; DR.s = m.s; if (m.stand) DR.stand = m.stand; DR.ts = Date.now(); drDraw(); }
    else if (m.t === 'agent' && m.d === DR.did){ DR.online = m.on; if (!m.on) DR.s = null; drDraw(); }
  };
  ws.onclose = async () => {
    DR.ws = null; if (!DR.open) return;
    // senza risposta: forse il codice è cambiato o il pilota è stato tolto
    if (!DR.got){ await tmLoad(); if (!TM.code || !TM.drv.some(d => d.id === DR.did)){ drOpen(); return; } }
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
