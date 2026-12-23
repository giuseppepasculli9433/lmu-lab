// ---------- account: ognuno entra con il suo utente e la sua password ----------
// L'accesso si chiede solo quando il sito è servito dal server di LMU Lab (risponde api/status).
// Pilota: vede i suoi dati. Ingegnere: i piloti che l'amministratore gli assegna. Amministratore: tutto.
// TM.code è il nome utente di chi è entrato ('' = nessuno): le altre pagine lo usano per sapere se c'è qualcuno.
const TM = {ready: false, on: false, code: '', me: null, mine: 0, drv: [], msg: '', ok: '', busy: false, setup: false, out: 0};
// messaggi del server (in italiano): le chiavi restano, i testi seguono la lingua della pagina
const TM_ERR = {
  'Entra con il tuo utente e la password.': 'Entra con il tuo utente e la password.',
  'Utente o password sbagliati.': 'Utente o password sbagliati.',
  'Troppi tentativi: riprova tra qualche minuto.': 'Troppi tentativi: riprova tra qualche minuto.',
  "Link non valido o scaduto: chiedi un link nuovo all'amministratore.": "Link non valido o scaduto: chiedi un link nuovo all'amministratore.",
  "Solo l'amministratore.": "Solo l'amministratore.",
  'Pilota non trovato.': 'Pilota non trovato.',
  'Password: almeno 8 caratteri, senza il nome utente dentro e non troppo semplice.': 'Password: almeno 8 caratteri, senza il nome utente dentro e non troppo semplice.',
  "Il tuo account è bloccato: chiedi all'amministratore.": "Il tuo account è bloccato: chiedi all'amministratore.",
  "L'account non è ancora attivo: apri il link che ti ha mandato l'amministratore.": "L'account non è ancora attivo: apri il link che ti ha mandato l'amministratore.",
  'Scrivi il tuo nome.': 'Scrivi il tuo nome.',
  'Nome utente: da 3 a 24 caratteri, solo lettere minuscole, numeri, punto, trattino.': 'Nome utente: da 3 a 24 caratteri, solo lettere minuscole, numeri, punto, trattino.',
  'Troppe richieste in attesa: riprova domani.': 'Troppe richieste in attesa: riprova domani.',
  'La password attuale non è giusta.': 'La password attuale non è giusta.',
  'Giro non trovato.': 'Giro non trovato.',
  'Traccia non disponibile per questo giro.': 'Traccia non disponibile per questo giro.',
  'Pista non ancora disegnata.': 'Pista non ancora disegnata.',
  "La radio la usa l'ingegnere.": "La radio la usa l'ingegnere.",
  'Scrivi il messaggio.': 'Scrivi il messaggio.',
  'Un attimo: un messaggio alla volta.': 'Un attimo: un messaggio alla volta.',
  'Troppi messaggi: aspetta un minuto.': 'Troppi messaggi: aspetta un minuto.',
  'Il programma del pilota non è acceso.': 'Il programma del pilota non è acceso.',
  'Scrivi il nome della persona.': 'Scrivi il nome della persona.',
  'Scegli pilota o ingegnere.': 'Scegli pilota o ingegnere.',
  'Questo nome utente esiste già.': 'Questo nome utente esiste già.',
  'Troppi account.': 'Troppi account.',
  'Account non trovato.': 'Account non trovato.',
  'Questa operazione non si fa sul tuo account.': 'Questa operazione non si fa sul tuo account.',
  "L'amministratore non si cambia da qui.": "L'amministratore non si cambia da qui.",
  'Ruolo non valido.': 'Ruolo non valido.',
  'Scrivi il nome.': 'Scrivi il nome.',
  'Si assegnano piloti solo agli ingegneri.': 'Si assegnano piloti solo agli ingegneri.',
  'Operazione sconosciuta.': 'Operazione sconosciuta.',
  'Richiesta non valida.': 'Richiesta non valida.',
  'Percorso sconosciuto.': 'Percorso sconosciuto.'
};
async function tmReq(path, opt){
  const r = await fetch(path, Object.assign({cache: 'no-store', credentials: 'same-origin'}, opt || {}));
  let j = null; try { j = await r.json(); } catch (e) {}
  // accesso finito (scaduto, uscito da un altro dispositivo, password cambiata): si torna alla schermata d'accesso
  if (r.status === 401 && TM.me && !/api\/(login|password|invite)/.test(path)) tmGone('Accesso scaduto: entra di nuovo.');
  if (!r.ok){ const e = new Error(j && j.error ? (TM_ERR[j.error] || j.error) : 'Il server non risponde (' + r.status + ').'); e.status = r.status; throw e; }
  return j;
}
const tmApi = (path, body) => tmReq(path, {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(body || {})});
const tmGet = path => tmReq(path);
async function tmInit(){
  RL.pid = prefs.pid || 0; RL.manual = !!RL.pid;
  await tmStart();
  TM.ready = true;
  rlEnsure();
  if (view) onView(view, tab);
}
async function tmStart(){
  try { const r = await fetch('api/status', {cache: 'no-store'}); if (!r.ok) return; const j = await r.json(); if (!j || j.app !== 'lmulab') return; TM.on = true; } catch (e) { return; }
  await tmMe();
  if (INVT) await authInvite();
  else if (AU.mode === 'setup' && !TM.setup && !AU.force) AU.mode = 'login';
  authPaint(); tmDraw();
  setInterval(() => {
    if (!TM.code || TM.busy || D.hidden) return;
    tmLoad().then(() => { rlEnsure(); if (view === 'collega') tmDraw(); else if (view === 'diretta') drOpen(); else if (view === 'squadra') drawSquad(); });
  }, 10000);
}
async function tmMe(){
  try { tmSet(await tmGet('api/me')); } catch (e) { AU.msg = e.message; }
}
function tmSet(j){
  if (j && j.user){ TM.me = j.user; TM.code = j.user.login; TM.drv = j.pilots || []; TM.mine = j.mine || 0; TM.setup = false; }
  else { TM.me = null; TM.code = ''; TM.drv = []; TM.mine = 0; TM.setup = !!(j && j.setup); }
  D.body.dataset.role = TM.me ? TM.me.role : '';
}
async function tmLoad(){
  try { TM.drv = await tmGet('api/pilots'); } catch (e) {}
}
// accesso finito: via i dati di prima, di nuovo la schermata d'accesso
function tmGone(msg){
  TM.me = null; TM.code = ''; TM.drv = []; TM.mine = 0; D.body.dataset.role = '';
  prefs.pid = 0; save(); rlStop();
  AU.mode = 'login'; AU.msg = msg || ''; authPaint(); tmDraw();
}
const tmAgo = t => { if (!t) return "mai"; const m = Math.round((Date.now() - t) / 60000); return m < 1 ? "adesso" : m < 60 ? m + ' min fa' : m < 1440 ? Math.round(m / 60) + ' ore fa' : Math.round(m / 1440) + ' giorni fa'; };
const tmDl = () => location.origin + '/download/LMU_Ingegnere.exe';
// stato del PC di un pilota, in parole
const tmState = d => { const L = d.live; return L && L.connected ? 'In pista' + ': ' + esc(L.track || '') + ' · ' + esc(L.car || '') + ' · ' + "giro" + ' ' + ((L.lap || 0) + 1) + (L.best > 0 ? ' · ' + "migliore" + ' ' + lt(L.best) : '') : d.online ? 'Programma acceso, in attesa del gioco' : !d.lastSeen ? 'PC mai collegato' : 'PC non collegato' + ' · ' + 'ultima volta' + ' ' + tmAgo(d.lastSeen); };
// nessun pilota da vedere: cosa fare, secondo il ruolo [titolo, spiegazione in HTML]
function tmNone(){
  const r = TM.me ? TM.me.role : '';
  if (r === 'admin') return ['Nessun pilota ancora.', 'Crea gli account dei piloti in <a href="#admin">Amministrazione</a>: ognuno collega il suo PC con utente e password.'];
  if (r === 'ingegnere') return ['Nessun pilota assegnato a te.', 'L\'amministratore ti assegna i piloti da seguire.'];
  return ['Il tuo PC non è ancora collegato.', 'Apri LMU Ingegnere sul PC, premi «Collega» e scrivi il tuo nome utente e la password: <a href="#collega">come si fa</a>.'];
}
const ROLE_N = {admin: 'Amministratore', ingegnere: 'Ingegnere', pilota: 'Pilota'};
const tmList = () => TM.drv.length
  ? '<ul class="tml">' + TM.drv.map(d => {
      const on = d.online;
      return '<li><div class="tmn"><i class="' + (on ? 'on' : '') + '"></i><b>' + esc(d.name) + '</b>' + (d.account ? '' : ' <span class="pill y">' + 'senza account' + '</span>') + (on ? '<a class="btn" href="#diretta" data-drv="' + d.id + '">Diretta</a>' : '') + '</div>' +
        '<small>' + tmState(d) + '</small></li>';
    }).join('') + '</ul>'
  : '<p class="note" style="margin:0">' + tmNone()[1] + '</p>';
// pagina Account: chi sei, il tuo PC, i piloti che vedi, la password
const AC = {uid: 0};
function tmDraw(){
  const box = $('#tmBox'), st = $('#srvSt'); if (!box || !TM.on) return;
  box.hidden = false;
  st.textContent = 'Attivo'; st.className = 'grn';
  const u = TM.me;
  if (!u){ AC.uid = 0; box.innerHTML = '<p class="note" style="margin:0">' + 'Entra con il tuo utente per vedere il tuo account.' + '</p>'; return; }
  // la parte fissa (con il modulo della password) si scrive una volta sola, così non si cancella mentre si scrive
  if (AC.uid !== u.id || !$('#acDyn', box)){
    AC.uid = u.id;
    box.innerHTML =
      '<div class="row sb"><div class="acw"><span class="lb">' + esc(u.name) + '</span><small>' + 'Utente' + ' <b class="tmc1">' + esc(u.login) + '</b> · ' + ROLE_N[u.role] + '</small></div>' +
      '<button type="button" class="btn" id="tmOut">Esci</button></div>' +
      '<div id="acMsg"></div>' +
      (u.role === 'admin' ? '<a class="btn pri tmbig" href="#admin">Amministrazione</a>' : '') +
      '<div id="acDyn"></div>' +
      '<span class="lb2">Il tuo PC</span>' +
      '<ol class="tmsteps">' +
      '<li>' + 'Scarica LMU Ingegnere sul PC dove giochi.' + ' <a class="btn pri" href="download/LMU_Ingegnere.exe" download>Scarica per Windows</a></li>' +
      '<li>' + 'In LMU: Impostazioni, Gameplay, «Enable Plugins» su ON.' + '</li>' +
      '<li>' + 'Apri il programma, premi «Collega» e scrivi il tuo nome utente e la password.' + ' ' + 'Il programma tiene solo un suo accesso, non la password.' + '</li>' +
      '</ol>' +
      '<details class="acpw"><summary>Cambia la password</summary>' +
      '<form class="tmf" id="tmPw"><input type="text" name="username" value="' + esc(u.login) + '" autocomplete="username" hidden>' +
      '<label class="fl">Password attuale<input type="password" name="old" required autocomplete="current-password" maxlength="128"></label>' +
      '<label class="fl">Nuova password<input type="password" name="pass" required minlength="8" maxlength="128" autocomplete="new-password"></label>' +
      '<label class="fl">Ripeti la nuova password<input type="password" name="pass2" required minlength="8" maxlength="128" autocomplete="new-password"></label>' +
      '<p class="note" style="margin:0">' + 'Almeno 8 caratteri, senza il nome utente dentro.' + '</p>' +
      '<button class="btn pri" type="submit">Cambia la password</button></form></details>' +
      '<p class="note" style="margin:0"><button type="button" class="lnk" id="tmOthers">Esci dagli altri dispositivi</button> · ' + 'Il telefono o il PC perso non entrano più.' + '</p>';
  }
  const mine = TM.drv.find(d => d.id === TM.mine);
  setH($('#acDyn', box),
    (mine ? '<div class="tmpc"><i class="' + (mine.online ? 'on' : '') + '"></i><div><b>' + 'Il tuo PC' + '</b><small>' + tmState(mine) + '</small></div></div>' : '') +
    (u.role !== 'pilota' ? '<span class="lb2">' + (u.role === 'admin' ? 'Tutti i piloti' : 'I tuoi piloti') + '</span>' + tmList() : ''));
  setH($('#acMsg', box), (TM.msg ? '<p class="tmm bad" role="alert">' + esc(TM.msg) + '</p>' : '') + (TM.ok ? '<p class="tmm good" role="status">' + esc(TM.ok) + '</p>' : ''));
  const ob = $('#tmOut', box); if (ob){ ob.textContent = TM.out ? 'Conferma: esci' : 'Esci'; ob.classList.toggle('red', !!TM.out); }
}
async function tmDo(fn){
  if (TM.busy) return; TM.busy = true; TM.msg = ''; TM.ok = '';
  try { await fn(); } catch (e) { TM.msg = e.message || String(e); }
  TM.busy = false; tmDraw();
}
function tmCopyFallback(txt){ const i = document.createElement('textarea'); i.value = txt; i.setAttribute('readonly', ''); i.style.position = 'fixed'; i.style.opacity = '0'; document.body.appendChild(i); i.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) {} i.remove(); return ok; }
function tmCopy(txt, done){ try { navigator.clipboard.writeText(txt).then(done, () => { if (tmCopyFallback(txt)) done(); }); } catch (x) { if (tmCopyFallback(txt)) done(); } }
// esce da questo dispositivo
async function tmLogout(){
  try { await tmApi('api/logout', {}); } catch (e) {}
  tmGone('Sei uscito.');
}
function tmBind(){
  authBind(); adBind();
  const box = $('#tmBox'); if (!box) return;
  box.addEventListener('submit', e => {
    e.preventDefault(); const f = e.target, v = n => (f.elements[n] ? f.elements[n].value : '');
    if (f.id === 'tmPw') tmDo(async () => {
      if (v('pass') !== v('pass2')) throw new Error('Le due password nuove non sono uguali.');
      await tmApi('api/password', {old: v('old'), pass: v('pass')});
      f.reset(); f.closest('details').open = false;
      TM.ok = 'Password cambiata. Gli altri dispositivi devono entrare di nuovo.';
    });
  });
  box.addEventListener('click', e => {
    const a = e.target.closest('a[data-drv]'); if (a){ rlSelect(+a.dataset.drv, true); return; }
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'tmOut'){
      if (!TM.out){ TM.out = 1; tmDraw(); setTimeout(() => { if (TM.out){ TM.out = 0; tmDraw(); } }, 5000); return; }
      TM.out = 0; tmLogout(); return;
    }
    if (b.id === 'tmOthers') return tmDo(async () => { const j = await tmApi('api/logout-others', {}); TM.ok = j.n ? 'Fatto: gli altri dispositivi devono entrare di nuovo.' : 'Nessun altro dispositivo era entrato.'; });
  });
}

// ---------- schermata d'accesso, link d'invito, primo amministratore ----------
const AU = {mode: 'login', msg: '', busy: false, inv: null, t: '', claim: '', force: false};
// link d'invito: https://…/#invito=… porta alla scelta della password; poi il link sparisce dall'indirizzo
const INVT = (() => {
  const h = location.hash || '';
  if (h === '#admin-nuovo'){ AU.mode = 'setup'; AU.force = true; try { history.replaceState(null, '', location.pathname + location.search + '#live'); } catch (e) {} return ''; }
  const m = /^#invito=([a-f0-9]{48})$/.exec(h); if (!m) return '';
  try { history.replaceState(null, '', location.pathname + location.search + '#collega'); } catch (e) {}
  return m[1];
})();
async function authInvite(){
  AU.t = INVT;
  try { AU.inv = await tmGet('api/invite?t=' + INVT); AU.mode = 'invite'; AU.msg = ''; }
  catch (e) { AU.inv = null; AU.mode = 'login'; AU.msg = e.message; }
}
const auLogo = () => { const s = $('.brand svg'); return '<div class="aulogo">' + (s ? s.outerHTML : '') + '<b>LMU Lab</b></div>'; };
function authPaint(){
  const el = $('#auth'); if (!el) return;
  const show = TM.on && (!TM.me || AU.mode === 'invite');
  el.hidden = !show; D.body.classList.toggle('locked', show);
  if (!show){ el.innerHTML = ''; return; }
  const msg = '<p class="aum bad" role="alert"' + (AU.msg ? '' : ' hidden') + '>' + esc(AU.msg) + '</p>';
  const pw2 = '<label class="fl">Password<input type="password" name="pass" required minlength="8" maxlength="128" autocomplete="new-password"></label>' +
    '<label class="fl">Ripeti la password<input type="password" name="pass2" required minlength="8" maxlength="128" autocomplete="new-password"></label>' +
    '<p class="note" style="margin:0">' + 'Almeno 8 caratteri, senza il nome utente dentro.' + '</p>';
  let h = auLogo();
  if (AU.mode === 'invite' && AU.inv){
    const i = AU.inv;
    h += '<h1>' + (i.reset ? 'Scegli la nuova password' : 'Benvenuto' + ', ' + esc(i.name)) + '</h1>' +
      '<p class="aus">' + 'Il tuo nome utente è' + ' <b class="tmc1">' + esc(i.login) + '</b> (' + ROLE_N[i.role] + '). ' + 'Scegli la tua password: ti serve per entrare dal telefono, dal PC e nel programma. Non la vede nessun altro.' + '</p>' +
      (TM.me && TM.me.login !== i.login ? '<p class="note" style="margin:0">' + 'Su questo dispositivo adesso sei' + ' ' + esc(TM.me.name) + ': ' + 'se continui, entri come' + ' ' + esc(i.name) + '.</p>' : '') + msg +
      '<form id="auInv" class="auf"><input type="text" name="username" value="' + esc(i.login) + '" autocomplete="username" hidden>' + pw2 +
      '<button class="btn pri" type="submit">Salva ed entra</button></form>' +
      (TM.me ? '<p class="note" style="margin:0"><button type="button" class="lnk" data-au="login">Annulla</button></p>' : '');
  } else if (AU.mode === 'setup'){
    h += '<h1>Primo accesso dell\'amministratore</h1>' +
      '<p class="aus">' + 'Scegli nome, utente e password. La richiesta si conferma una volta sola, da chi gestisce il sito: poi sei tu a creare gli account di tutti.' + '</p>' + msg +
      '<form id="auSetup" class="auf"><label class="fl">Il tuo nome<input name="name" required maxlength="32" autocomplete="name"></label>' +
      '<label class="fl">Nome utente<input name="user" required maxlength="24" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="giuseppe"></label>' + pw2 +
      '<button class="btn pri" type="submit">Invia la richiesta</button></form>' +
      '<p class="note" style="margin:0"><button type="button" class="lnk" data-au="login">Torna all\'accesso</button></p>';
  } else if (AU.mode === 'claim'){
    h += '<h1>Richiesta inviata</h1><p class="aus">' + 'Codice di conferma' + ':</p><div class="tmcode">' + esc(AU.claim) + '</div>' +
      '<p class="aus">' + 'Manda questo codice a chi gestisce il sito. Quando è confermato, entri con il nome utente e la password che hai scelto.' + '</p>' +
      '<button type="button" class="btn" data-au="login">Vai all\'accesso</button>';
  } else {
    h += '<h1>Entra</h1>' + msg +
      '<form id="auLogin" class="auf"><label class="fl">Nome utente<input name="user" required maxlength="24" autocomplete="username" autocapitalize="none" spellcheck="false"></label>' +
      '<label class="fl">Password<input type="password" name="pass" required maxlength="128" autocomplete="current-password"></label>' +
      '<button class="btn pri" type="submit">Entra</button></form>' +
      '<p class="note" style="margin:0">' + 'Non hai un account? Chiedilo all\'amministratore: ti manda un link per scegliere la password.' + '</p>' +
      (TM.setup ? '<p class="note" style="margin:0"><button type="button" class="lnk" data-au="setup">Primo accesso dell\'amministratore</button></p>' : '');
  }
  const lb = $('#lngBtn');
  if (lb) h += '<p class="note" style="margin:0"><button type="button" class="lnk" data-lang lang="' + esc(lb.getAttribute('lang') || '') + '">' + esc(lb.getAttribute('aria-label') || '') + '</button></p>';
  el.innerHTML = '<div class="aubox" role="dialog" aria-modal="true" aria-label="LMU Lab">' + h + '</div>';
}
// messaggio senza riscrivere il modulo (così quello che si è scritto resta)
function auMsg(t){ const m = $('#auth .aum'); if (!m){ AU.msg = t; authPaint(); return; } m.textContent = t; m.hidden = !t; }
function authIn(j, fresh){
  tmSet(j); AU.msg = ''; AU.mode = 'login'; AU.inv = null; AU.t = '';
  authPaint(); AC.uid = 0; TM.msg = ''; TM.ok = ''; tmDraw();
  RL.pid = 0; RL.manual = false; rlReset(); rlEnsure();
  if (fresh) location.hash = '#collega';
  else if (view) onView(view, tab);
}
function authBind(){
  const el = $('#auth'); if (!el) return;
  el.addEventListener('submit', async e => {
    e.preventDefault(); if (AU.busy) return;
    const f = e.target, v = n => (f.elements[n] ? f.elements[n].value : ''), btn = f.querySelector('button[type=submit]');
    AU.busy = true; if (btn) btn.disabled = true; auMsg('');
    try {
      if (f.id === 'auLogin') authIn(await tmApi('api/login', {user: v('user').trim(), pass: v('pass')}));
      else if (f.id === 'auInv'){
        if (v('pass') !== v('pass2')) throw new Error('Le due password non sono uguali.');
        authIn(await tmApi('api/invite', {t: AU.t, pass: v('pass')}), true);
      } else if (f.id === 'auSetup'){
        if (v('pass') !== v('pass2')) throw new Error('Le due password non sono uguali.');
        const j = await tmApi('api/setup', {name: v('name').trim(), user: v('user').trim().toLowerCase(), pass: v('pass')});
        AU.claim = j.claim; AU.mode = 'claim'; AU.msg = ''; authPaint();
      }
    } catch (x) { auMsg(x.message); }
    AU.busy = false; if (btn && btn.isConnected) btn.disabled = false;
  });
  el.addEventListener('click', e => {
    if (e.target.closest('[data-lang]')){ const lb = $('#lngBtn'); if (lb) lb.click(); return; }
    const b = e.target.closest('[data-au]'); if (!b) return;
    AU.mode = b.dataset.au; AU.msg = ''; AU.inv = AU.mode === 'invite' ? AU.inv : null; authPaint();
    const i = $('#auth input:not([hidden])'); if (i) i.focus();
  });
}
