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
