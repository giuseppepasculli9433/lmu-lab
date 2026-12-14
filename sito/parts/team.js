// ---------- server della squadra: modalità pilota e ingegnere, codice pilota, piloti ----------
// Si accende solo quando il sito è servito dal server della squadra (risponde api/status).
// Ingegnere: crea la squadra, aggiunge i piloti e dà a ognuno un codice corto (es. K7M-42X).
// Pilota: entra con quel codice, lo scrive nel programma sul PC e vede la sua diretta.
const TM = {ready: false, on: false, st: null, tok: '', me: null, team: '', drv: [], msg: '', ok: '', out: null, busy: false, del: -1, mode: 'pilota', code: ''};
const tmCodeKeep = v => { try { if (v === undefined) return localStorage.getItem('lmulab.code') || ''; if (v) localStorage.setItem('lmulab.code', v); else localStorage.removeItem('lmulab.code'); } catch (e) {} return v || ''; };
const tmTok = v => { try { if (v === undefined) return localStorage.getItem('lmulab.tok') || ''; if (v) localStorage.setItem('lmulab.tok', v); else localStorage.removeItem('lmulab.tok'); } catch (e) {} return v || ''; };
// messaggi del server (in italiano): le chiavi restano, i testi seguono la lingua della pagina
const TM_ERR = {
  'Codice sbagliato: controlla di averlo scritto bene.': 'Codice sbagliato: controlla di averlo scritto bene.',
  'Troppi tentativi: riprova tra qualche minuto.': 'Troppi tentativi: riprova tra qualche minuto.',
  'Nome o PIN sbagliati.': 'Nome o PIN sbagliati.',
  'Accesso scaduto: entra di nuovo.': 'Accesso scaduto: entra di nuovo.',
  'Esiste già un pilota con questo nome.': 'Esiste già un pilota con questo nome.',
  'Scrivi il nome del pilota.': 'Scrivi il nome del pilota.',
  'Scrivi il tuo nome.': 'Scrivi il tuo nome.',
  'Il PIN deve avere da 4 a 8 cifre.': 'Il PIN deve avere da 4 a 8 cifre.',
  'Il server è già configurato.': 'Il server è già configurato.',
  'Non puoi eliminare te stesso.': 'Non puoi eliminare te stesso.',
  'Solo l\'amministratore.': 'Solo l\'ingegnere.'
};
async function tmApi(path, opt){
  const o = opt || {}, h = {'content-type': 'application/json'};
  if (TM.tok) h.authorization = 'Bearer ' + TM.tok;
  const r = await fetch(path, {method: o.method || (o.body ? 'POST' : 'GET'), headers: h, body: o.body ? JSON.stringify(o.body) : undefined, cache: 'no-store'});
  let j = null; try { j = await r.json(); } catch (e) {}
  if (r.status === 401 && TM.me){ TM.tok = tmTok(''); TM.me = null; }
  if (!r.ok) throw new Error(j && j.error ? (TM_ERR[j.error] || j.error) : 'Il server non risponde (' + r.status + ').');
  return j;
}
async function tmInit(){
  await tmStart();
  TM.ready = true;
  if (view === 'diretta') drOpen();
}
async function tmStart(){
  try { const r = await fetch('api/status', {cache: 'no-store'}); if (!r.ok) return; const j = await r.json(); if (!j || typeof j.setup !== 'boolean') return; TM.on = true; TM.st = j; TM.team = j.team || ''; } catch (e) { return; }
  TM.tok = tmTok();
  if (TM.tok && TM.st.setup){ try { const j = await tmApi('api/me'); TM.me = j.me; TM.team = j.team; TM.code = TM.me.role === 'admin' ? '' : tmCodeKeep(); } catch (e) { TM.tok = tmTok(''); TM.me = null; } }
  if (!TM.st.setup) TM.mode = 'ingegnere';
  if (TM.me) await tmLoad();
  tmDraw();
  setInterval(() => {
    if (!TM.me || TM.busy) return;
    if (view === 'collega') tmLoad().then(tmDraw);
    else if (view === 'diretta') tmLoad().then(() => { if (view === 'diretta') drChips(); });
  }, 10000);
}
async function tmLoad(){ try { TM.drv = await tmApi('api/drivers'); } catch (e) { TM.msg = e.message; } }
const tmAdm = () => !!(TM.me && TM.me.role === 'admin');
const tmAgo = t => { if (!t) return "mai"; const m = Math.round((Date.now() - t) / 60000); return m < 1 ? "adesso" : m < 60 ? m + ' min fa' : m < 1440 ? Math.round(m / 60) + ' ore fa' : Math.round(m / 1440) + ' giorni fa'; };
const tmDl = () => location.origin + '/download/LMU_Ingegnere.exe';
// stato del PC di un pilota, in parole
const tmState = d => { const L = d.live; return L && L.connected ? 'In pista' + ': ' + esc(L.track || '') + ' · ' + esc(L.car || '') + ' · ' + "giro" + ' ' + ((L.lap || 0) + 1) + (L.best > 0 ? ' · ' + "migliore" + ' ' + lt(L.best) : '') : d.online ? 'Programma acceso, in attesa del gioco' : !d.lastSeen ? 'PC mai collegato' : 'PC non collegato' + ' · ' + 'ultima volta' + ' ' + tmAgo(d.lastSeen); };
// il messaggio che l'ingegnere manda al pilota insieme al codice
const tmInvite = (name, code) => 'Ciao' + ' ' + name + '! ' + 'Il tuo codice pilota LMU Lab è' + ' ' + code + '.\n' +
  '1. ' + 'Scarica il programma per il PC' + ': ' + tmDl() + '\n' +
  '2. ' + 'In LMU: Impostazioni, Gameplay, «Enable Plugins» su ON.' + '\n' +
  '3. ' + 'Apri il programma, premi «Squadra» e scrivi il codice.' + '\n' +
  'La tua diretta' + ': ' + location.origin + '/#collega';
function tmCodeBox(name, code, lead){
  return '<div class="tmout"><p>' + lead + '</p><div class="tmcode" aria-label="' + esc('Codice pilota') + '">' + esc(code) + '</div>' +
    '<div class="row"><button type="button" class="btn pri" data-share="' + esc(tmInvite(name, code)) + '">Invia al pilota</button><button type="button" class="btn" data-copy="' + esc(code) + '">Copia il codice</button></div></div>';
}
function tmDraw(){
  const box = $('#tmBox'), st = $('#srvSt'); if (!box || !TM.on) return;
  box.hidden = false;
  st.textContent = TM.st.setup ? 'Attivo' : 'Attivo, squadra da creare'; st.className = 'grn';
  let h = '';
  const note = (TM.msg ? '<p class="tmm bad" role="alert">' + esc(TM.msg) + '</p>' : '') + (TM.ok ? '<p class="tmm good" role="status">' + esc(TM.ok) + '</p>' : '');
  const modes = '<div class="tmmode" role="group" aria-label="Modalità"><button type="button" data-mode="pilota" aria-pressed="' + (TM.mode === 'pilota') + '">Sono il pilota</button><button type="button" data-mode="ingegnere" aria-pressed="' + (TM.mode === 'ingegnere') + '">Sono l\'ingegnere</button></div>';
  if (!TM.me){
    h = '<span class="lb">' + (TM.team ? 'Squadra' + ' ' + esc(TM.team) : 'Entra nella squadra') + '</span>' + modes;
    if (TM.mode === 'pilota'){
      h += TM.st.setup
        ? '<form class="tmf" id="tmJoin"><label class="fl">Codice pilota che ti ha dato l\'ingegnere<input name="code" class="tmcin" required maxlength="12" placeholder="K7M-42X" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>' + note + '<button class="btn pri" type="submit">Entra</button></form>'
        : '<p class="note" style="margin:0">La squadra non è ancora stata creata: chiedi all\'ingegnere il tuo codice pilota.</p>';
    } else if (!TM.st.setup){
      const cs = TM.st.codeSet;
      h += '<p class="note" style="margin:0">' + (cs ? 'Il codice di attivazione è il segreto SETUP_CODE che hai messo su Cloudflare. Serve una volta sola: chi crea la squadra ne è l\'ingegnere.' : 'Crea la squadra: ne diventi l\'ingegnere e dai un codice a ogni pilota.') + '</p>' +
        '<form class="tmf" id="tmSetup">' + (cs ? '<label class="fl">Codice di attivazione<input name="code" required autocomplete="off" autocapitalize="characters"></label>' : '') +
        '<label class="fl">Nome della squadra<input name="team" required maxlength="32" autocomplete="organization"></label>' +
        '<label class="fl">Il tuo nome<input name="name" required maxlength="32" autocomplete="name"></label>' +
        '<label class="fl">PIN, da 4 a 8 cifre<input name="pin" required type="password" inputmode="numeric" pattern="[0-9]{4,8}" autocomplete="new-password"></label>' +
        note + '<button class="btn pri" type="submit">Crea la squadra</button></form>';
    } else {
      h += '<form class="tmf" id="tmLogin"><label class="fl">Nome<input name="name" required maxlength="32" autocomplete="username"></label>' +
        '<label class="fl">PIN<input name="pin" required type="password" inputmode="numeric" pattern="[0-9]{4,8}" autocomplete="current-password"></label>' +
        note + '<button class="btn pri" type="submit">Entra</button></form>';
    }
  } else if (!tmAdm()){
    // ---- modalità pilota ----
    const d = TM.drv.find(x => x.id === TM.me.id) || TM.me;
    const on = !!d.online, L = d.live;
    h = '<div class="row sb"><span class="lb">Modalità pilota</span><button type="button" class="btn" id="tmOut">Esci</button></div>' +
      '<p class="tmwho"><b>' + esc(TM.me.name) + '</b> · ' + "squadra" + ' ' + esc(TM.team) + '</p>' + note +
      '<div class="tmpc"><i class="' + (on ? 'on' : '') + '"></i><div><b>' + (L && L.connected ? 'Sei in pista' : on ? 'Il tuo PC è collegato' : 'Il tuo PC non è ancora collegato') + '</b><small>' + tmState(d) + '</small></div></div>' +
      '<ol class="tmsteps">' +
      '<li>' + 'Scarica LMU Ingegnere sul PC dove giochi.' + ' <a class="btn pri" href="download/LMU_Ingegnere.exe" download>Scarica per Windows</a></li>' +
      '<li>' + 'In LMU: Impostazioni, Gameplay, «Enable Plugins» su ON.' + '</li>' +
      '<li>' + 'Apri il programma, premi «Squadra» e scrivi il tuo codice pilota' + (TM.code ? ': <b class="tmc1">' + esc(TM.code) + '</b>' : '.') + '</li>' +
      '</ol>' +
      '<a class="btn pri" href="#diretta">La mia diretta</a>';
  } else {
    // ---- modalità ingegnere ----
    h = '<div class="row sb"><span class="lb">Modalità ingegnere</span><button type="button" class="btn" id="tmOut">Esci</button></div>' +
      '<p class="tmwho"><b>' + esc(TM.me.name) + '</b> · ' + "squadra" + ' ' + esc(TM.team) + '</p>' + note +
      '<form class="tmf tmadd" id="tmAdd"><label class="fl">Nuovo pilota<input name="name" required maxlength="32" placeholder="Nome del pilota" autocomplete="off"></label><button class="btn pri" type="submit">Crea il codice</button></form>' +
      (TM.out ? TM.out : '') +
      '<span class="lb2">I tuoi piloti</span><ul class="tml">' + TM.drv.filter(d => d.id !== TM.me.id || d.online).map(d => {
        const on = d.online;
        return '<li><div class="tmn"><i class="' + (on ? 'on' : '') + '"></i><b>' + esc(d.name) + '</b>' + (d.role === 'admin' ? ' <small>' + "ingegnere" + '</small>' : '') + (on ? '<a class="btn" href="#diretta" data-drv="' + d.id + '">Diretta</a>' : '') + '</div>' +
          '<small>' + tmState(d) + '</small>' +
          (d.id !== TM.me.id ? '<div class="tma"><button type="button" class="btn" data-act="code" data-id="' + d.id + '">Nuovo codice</button><button type="button" class="btn ' + (TM.del === d.id ? 'red' : '') + '" data-act="del" data-id="' + d.id + '">' + (TM.del === d.id ? 'Conferma: elimina' : 'Elimina') + '</button></div>' : '') + '</li>';
      }).join('') + '</ul>' +
      (TM.drv.some(d => d.id !== TM.me.id) ? '' : '<p class="note" style="margin:0">Nessun pilota ancora: scrivi il nome qui sopra e premi «Crea il codice».</p>') +
      '<p class="note" style="margin:0">Guidi anche tu? <button type="button" class="lnk" id="tmMine">Crea il tuo codice pilota</button></p>';
  }
  box.innerHTML = h;
}
async function tmDo(fn){
  if (TM.busy) return; TM.busy = true; TM.msg = ''; TM.ok = '';
  try { await fn(); } catch (e) { TM.msg = e.message || String(e); }
  TM.busy = false; tmDraw();
}
function tmCopyFallback(b){ const i = document.createElement('textarea'); i.value = b.dataset.copy || b.dataset.share || ''; i.setAttribute('readonly', ''); i.style.position = 'fixed'; i.style.opacity = '0'; document.body.appendChild(i); i.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) {} i.remove(); return ok; }
function tmBind(){
  const box = $('#tmBox'); if (!box) return;
  box.addEventListener('submit', e => {
    e.preventDefault(); const f = e.target, v = n => (f.elements[n] ? f.elements[n].value.trim() : '');
    if (f.id === 'tmSetup') tmDo(async () => { const j = await tmApi('api/setup', {body: {code: v('code'), team: v('team'), name: v('name'), pin: v('pin')}}); TM.tok = tmTok(j.token); TM.me = j.me; TM.st.setup = true; TM.team = v('team'); TM.ok = 'Squadra creata. Ora crea il codice per ogni pilota.'; await tmLoad(); });
    if (f.id === 'tmLogin') tmDo(async () => { const j = await tmApi('api/login', {body: {name: v('name'), pin: v('pin')}}); TM.tok = tmTok(j.token); TM.me = j.me; await tmLoad(); });
    if (f.id === 'tmJoin') tmDo(async () => { const j = await tmApi('api/join', {body: {code: v('code')}}); TM.tok = tmTok(j.token); TM.me = j.me; TM.team = j.team || TM.team; TM.code = tmCodeKeep(v('code').toUpperCase()); await tmLoad(); });
    if (f.id === 'tmAdd') tmDo(async () => { const j = await tmApi('api/drivers', {body: {name: v('name')}}); TM.out = tmCodeBox(j.driver.name, j.code, '<b>' + esc(j.driver.name) + '</b> ' + 'aggiunto. Mandagli il codice: lo scrive nel programma sul PC e qui nel sito, in «Sono il pilota». Il codice si vede solo adesso: se lo perde, premi «Nuovo codice».'); await tmLoad(); });
  });
  box.addEventListener('click', e => {
    const a = e.target.closest('a[data-drv]'); if (a){ DR.did = +a.dataset.drv; return; }
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.mode){ TM.mode = b.dataset.mode; TM.msg = ''; tmDraw(); const i = box.querySelector('form input'); if (i) i.focus(); return; }
    if (b.dataset.share != null){
      const txt = b.dataset.share;
      if (navigator.share){ navigator.share({title: 'LMU Lab', text: txt}).catch(() => {}); return; }
      const done = () => { b.textContent = 'Messaggio copiato'; };
      try { navigator.clipboard.writeText(txt).then(done, () => { if (tmCopyFallback(b)) done(); }); } catch (x) { if (tmCopyFallback(b)) done(); }
      return;
    }
    if (b.dataset.copy != null){ const done = () => { b.textContent = 'Copiato'; }; try { navigator.clipboard.writeText(b.dataset.copy).then(done, () => { if (tmCopyFallback(b)) done(); }); } catch (x) { if (tmCopyFallback(b)) done(); } return; }
    if (b.id === 'tmOut'){ TM.tok = tmTok(''); TM.me = null; TM.out = null; TM.drv = []; TM.code = tmCodeKeep(''); DR.did = 0; tmDraw(); return; }
    if (b.id === 'tmMine') return tmDo(async () => { const j = await tmApi('api/drivers/' + TM.me.id + '/code', {method: 'POST'}); TM.out = tmCodeBox(TM.me.name, j.code, 'Il tuo codice pilota: scrivilo nel programma sul tuo PC. Quello vecchio non vale più.'); });
    const id = +b.dataset.id, act = b.dataset.act; if (!act) return;
    const d = TM.drv.find(x => x.id === id); if (!d) return;
    if (act === 'del'){
      if (TM.del !== id){ TM.del = id; tmDraw(); setTimeout(() => { if (TM.del === id){ TM.del = -1; tmDraw(); } }, 5000); return; }
      TM.del = -1; return tmDo(async () => { await tmApi('api/drivers/' + id, {method: 'DELETE'}); TM.out = null; TM.ok = d.name + ' ' + 'eliminato, con i suoi giri.'; await tmLoad(); });
    }
    if (act === 'code') return tmDo(async () => { const j = await tmApi('api/drivers/' + id + '/code', {method: 'POST'}); TM.out = tmCodeBox(d.name, j.code, 'Nuovo codice per' + ' <b>' + esc(d.name) + '</b>: ' + 'quello vecchio non vale più. Il PC già collegato resta collegato.'); });
  });
}
