// ---------- pilota e ingegnere: solo un codice, niente squadre, nomi o PIN ----------
// Si accende solo quando il sito è servito dal server di LMU Lab (risponde api/status).
// Ingegnere: con un tocco riceve un codice (es. K7M-42X) e lo manda ai piloti.
// Pilota: scrive il codice nel programma sul PC. Chi ha il codice vede i piloti in diretta.
const TM = {ready: false, on: false, code: '', owner: '', mode: 'pilota', drv: [], own: false, msg: '', ok: '', busy: false, del: -1, out: 0, nc: 0};
const tmSave = () => { try { if (TM.code) localStorage.setItem('lmulab.g', JSON.stringify({code: TM.code, owner: TM.owner, mode: TM.mode})); else localStorage.removeItem('lmulab.g'); } catch (e) {} };
const tmRead = () => { try { return JSON.parse(localStorage.getItem('lmulab.g') || 'null') || {}; } catch (e) { return {}; } };
// messaggi del server (in italiano): le chiavi restano, i testi seguono la lingua della pagina
const TM_ERR = {
  'Codice sbagliato: controlla di averlo scritto bene.': 'Codice sbagliato: controlla di averlo scritto bene.',
  'Troppi tentativi: riprova tra qualche minuto.': 'Troppi tentativi: riprova tra qualche minuto.',
  "Solo l'ingegnere che ha creato il codice.": "Solo l'ingegnere che ha creato il codice.",
  'Troppi codici attivi sul server: riprova più tardi.': 'Troppi codici attivi sul server: riprova più tardi.',
  'Pilota non trovato.': 'Pilota non trovato.'
};
async function tmApi(path, body){
  const r = await fetch(path, {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(body || {}), cache: 'no-store'});
  let j = null; try { j = await r.json(); } catch (e) {}
  if (!r.ok){ const e = new Error(j && j.error ? (TM_ERR[j.error] || j.error) : 'Il server non risponde (' + r.status + ').'); e.status = r.status; throw e; }
  return j;
}
async function tmInit(){
  await tmStart();
  TM.ready = true;
  if (view === 'diretta') drOpen();
}
// apre il codice salvato (o appena scritto): torna falso se il codice non vale più
async function tmOpen(code){
  try {
    const j = await tmApi('api/garage/open', {code, owner: TM.owner || undefined});
    TM.code = j.code; TM.own = !!j.owner; TM.drv = j.pilots || []; tmSave(); return true;
  } catch (e) {
    if (e.status === 401){ TM.code = ''; TM.owner = ''; TM.own = false; TM.drv = []; tmSave(); return false; }
    throw e;
  }
}
async function tmStart(){
  try { const r = await fetch('api/status', {cache: 'no-store'}); if (!r.ok) return; const j = await r.json(); if (!j || j.app !== 'lmulab') return; TM.on = true; } catch (e) { return; }
  const g = tmRead();
  TM.mode = g.mode === 'ingegnere' ? 'ingegnere' : 'pilota'; TM.owner = g.owner || '';
  if (g.code){ try { if (!(await tmOpen(g.code))) TM.msg = 'Il codice non vale più: chiedi quello nuovo all\'ingegnere.'; } catch (e) { TM.code = g.code; TM.msg = e.message; } }
  tmDraw();
  setInterval(() => {
    if (!TM.code || TM.busy || !(view === 'collega' || view === 'diretta')) return;
    tmLoad().then(() => { if (view === 'collega') tmDraw(); else if (view === 'diretta'){ if (!TM.code || (!DR.did && TM.drv.length)) drOpen(); else drChips(); } });
  }, 10000);
}
async function tmLoad(){
  try { TM.drv = await tmApi('api/pilots', {code: TM.code}); }
  catch (e) { if (e.status === 401){ TM.code = ''; TM.own = false; TM.drv = []; tmSave(); TM.msg = 'Il codice non vale più: chiedi quello nuovo all\'ingegnere.'; } }
}
const tmAgo = t => { if (!t) return "mai"; const m = Math.round((Date.now() - t) / 60000); return m < 1 ? "adesso" : m < 60 ? m + ' min fa' : m < 1440 ? Math.round(m / 60) + ' ore fa' : Math.round(m / 1440) + ' giorni fa'; };
const tmDl = () => location.origin + '/download/LMU_Ingegnere.exe';
// stato del PC di un pilota, in parole
const tmState = d => { const L = d.live; return L && L.connected ? 'In pista' + ': ' + esc(L.track || '') + ' · ' + esc(L.car || '') + ' · ' + "giro" + ' ' + ((L.lap || 0) + 1) + (L.best > 0 ? ' · ' + "migliore" + ' ' + lt(L.best) : '') : d.online ? 'Programma acceso, in attesa del gioco' : !d.lastSeen ? 'PC mai collegato' : 'PC non collegato' + ' · ' + 'ultima volta' + ' ' + tmAgo(d.lastSeen); };
// il messaggio che l'ingegnere manda ai piloti insieme al codice
const tmInvite = code => 'Ciao! Il codice LMU Lab è' + ' ' + code + '.\n' +
  '1. ' + 'Scarica il programma per il PC' + ': ' + tmDl() + '\n' +
  '2. ' + 'In LMU: Impostazioni, Gameplay, «Enable Plugins» su ON.' + '\n' +
  '3. ' + 'Apri il programma, premi «Collega» e scrivi il codice.' + '\n' +
  'Per vedere la diretta' + ': ' + location.origin + '/#collega';
const tmList = canDel => TM.drv.length
  ? '<ul class="tml">' + TM.drv.map(d => {
      const on = d.online;
      return '<li><div class="tmn"><i class="' + (on ? 'on' : '') + '"></i><b>' + esc(d.name) + '</b>' + (on ? '<a class="btn" href="#diretta" data-drv="' + d.id + '">Diretta</a>' : '') + '</div>' +
        '<small>' + tmState(d) + '</small>' +
        (canDel ? '<div class="tma"><button type="button" class="btn ' + (TM.del === d.id ? 'red' : '') + '" data-act="del" data-id="' + d.id + '">' + (TM.del === d.id ? 'Conferma: togli' : 'Togli') + '</button></div>' : '') + '</li>';
    }).join('') + '</ul>'
  : '<p class="note" style="margin:0">Nessun pilota ancora: appena un pilota scrive il codice nel programma, compare qui.</p>';
function tmDraw(){
  const box = $('#tmBox'), st = $('#srvSt'); if (!box || !TM.on) return;
  box.hidden = false;
  st.textContent = 'Attivo'; st.className = 'grn';
  let h = '';
  const note = (TM.msg ? '<p class="tmm bad" role="alert">' + esc(TM.msg) + '</p>' : '') + (TM.ok ? '<p class="tmm good" role="status">' + esc(TM.ok) + '</p>' : '');
  const out = '<button type="button" class="btn ' + (TM.out ? 'red' : '') + '" id="tmOut">' + (TM.out ? 'Conferma: esci' : 'Esci') + '</button>';
  if (!TM.code){
    h = '<span class="lb">Pilota o ingegnere</span>' +
      '<div class="tmmode" role="group" aria-label="Modalità"><button type="button" data-mode="pilota" aria-pressed="' + (TM.mode === 'pilota') + '">Sono il pilota</button><button type="button" data-mode="ingegnere" aria-pressed="' + (TM.mode === 'ingegnere') + '">Sono l\'ingegnere</button></div>' + note;
    h += TM.mode === 'pilota'
      ? '<form class="tmf" id="tmJoin"><label class="fl">Codice che ti ha dato l\'ingegnere<input name="code" class="tmcin" required maxlength="12" placeholder="K7M-42X" autocomplete="off" autocapitalize="characters" spellcheck="false"></label><button class="btn pri" type="submit">Entra</button></form>'
      : '<button type="button" class="btn pri tmbig" id="tmNewG">Crea il mio codice</button>' +
        '<form class="tmf tmadd" id="tmJoin"><label class="fl">Hai già un codice?<input name="code" class="tmcin sm" required maxlength="12" placeholder="K7M-42X" autocomplete="off" autocapitalize="characters" spellcheck="false"></label><button class="btn" type="submit">Apri</button></form>';
  } else if (TM.mode === 'ingegnere'){
    h = '<div class="row sb"><span class="lb">Modalità ingegnere</span>' + out + '</div>' + note +
      (TM.out && TM.own ? '<p class="note" style="margin:0">Se esci, su questo dispositivo non potrai più cambiare il codice o togliere piloti.</p>' : '') +
      '<div class="tmcode" aria-label="' + esc('Il tuo codice') + '">' + esc(TM.code) + '</div>' +
      '<div class="row"><button type="button" class="btn pri" data-share="' + esc(tmInvite(TM.code)) + '">Invia ai piloti</button><button type="button" class="btn" data-copy="' + esc(TM.code) + '">Copia il codice</button></div>' +
      '<p class="note" style="margin:0">I piloti scrivono questo codice nel programma sul PC, pulsante «Collega». Lo stesso codice va bene per tutti.</p>' +
      '<span class="lb2">Piloti</span>' + tmList(TM.own) +
      (TM.own
        ? '<p class="note" style="margin:0">Il codice è finito in mani sbagliate? <button type="button" class="lnk ' + (TM.nc ? 'red' : '') + '" id="tmNewC">' + (TM.nc ? 'Conferma: cambia il codice' : 'Cambia il codice') + '</button>' + (TM.nc ? ' · ' + 'Quello vecchio smette di valere; i PC già collegati restano collegati.' : '') + '</p>'
        : '<p class="note" style="margin:0">Per cambiare il codice o togliere piloti usa il dispositivo con cui hai creato il codice.</p>');
  } else {
    h = '<div class="row sb"><span class="lb">Modalità pilota</span>' + out + '</div>' + note +
      '<ol class="tmsteps">' +
      '<li>' + 'Scarica LMU Ingegnere sul PC dove giochi.' + ' <a class="btn pri" href="download/LMU_Ingegnere.exe" download>Scarica per Windows</a></li>' +
      '<li>' + 'In LMU: Impostazioni, Gameplay, «Enable Plugins» su ON.' + '</li>' +
      '<li>' + 'Apri il programma, premi «Collega» e scrivi il codice' + ': <b class="tmc1">' + esc(TM.code) + '</b></li>' +
      '</ol>' +
      '<span class="lb2">Piloti con questo codice</span>' + tmList(false);
  }
  box.innerHTML = h;
}
async function tmDo(fn){
  if (TM.busy) return; TM.busy = true; TM.msg = ''; TM.ok = '';
  try { await fn(); } catch (e) { TM.msg = e.message || String(e); }
  TM.busy = false; tmDraw();
}
function tmCopyFallback(txt){ const i = document.createElement('textarea'); i.value = txt; i.setAttribute('readonly', ''); i.style.position = 'fixed'; i.style.opacity = '0'; document.body.appendChild(i); i.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) {} i.remove(); return ok; }
function tmCopy(txt, done){ try { navigator.clipboard.writeText(txt).then(done, () => { if (tmCopyFallback(txt)) done(); }); } catch (x) { if (tmCopyFallback(txt)) done(); } }
function tmBind(){
  const box = $('#tmBox'); if (!box) return;
  box.addEventListener('submit', e => {
    e.preventDefault(); const f = e.target, v = n => (f.elements[n] ? f.elements[n].value.trim() : '');
    if (f.id === 'tmJoin') tmDo(async () => { TM.owner = ''; if (!(await tmOpen(v('code')))) TM.msg = 'Codice sbagliato: controlla di averlo scritto bene.'; });
  });
  box.addEventListener('click', e => {
    const a = e.target.closest('a[data-drv]'); if (a){ DR.did = +a.dataset.drv; return; }
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.mode){ TM.mode = b.dataset.mode; TM.msg = ''; tmDraw(); const i = box.querySelector('form input'); if (i && TM.mode === 'pilota') i.focus(); return; }
    if (b.dataset.share != null){
      const txt = b.dataset.share;
      if (navigator.share){ navigator.share({title: 'LMU Lab', text: txt}).catch(() => {}); return; }
      tmCopy(txt, () => { b.textContent = 'Messaggio copiato'; });
      return;
    }
    if (b.dataset.copy != null){ tmCopy(b.dataset.copy, () => { b.textContent = 'Copiato'; }); return; }
    if (b.id === 'tmNewG') return tmDo(async () => { const j = await tmApi('api/garage'); TM.code = j.code; TM.owner = j.owner; TM.own = true; TM.drv = []; TM.mode = 'ingegnere'; tmSave(); });
    if (b.id === 'tmOut'){
      if (!TM.out){ TM.out = 1; tmDraw(); setTimeout(() => { if (TM.out){ TM.out = 0; tmDraw(); } }, 5000); return; }
      TM.out = 0; TM.code = ''; TM.owner = ''; TM.own = false; TM.drv = []; DR.did = 0; tmSave(); tmDraw(); return;
    }
    if (b.id === 'tmNewC'){
      if (!TM.nc){ TM.nc = 1; tmDraw(); setTimeout(() => { if (TM.nc){ TM.nc = 0; tmDraw(); } }, 6000); return; }
      TM.nc = 0; return tmDo(async () => { const j = await tmApi('api/garage/code', {code: TM.code, owner: TM.owner}); TM.code = j.code; tmSave(); TM.ok = 'Nuovo codice pronto: mandalo ai piloti.'; });
    }
    const id = +b.dataset.id, act = b.dataset.act; if (act !== 'del') return;
    const d = TM.drv.find(x => x.id === id); if (!d) return;
    if (TM.del !== id){ TM.del = id; tmDraw(); setTimeout(() => { if (TM.del === id){ TM.del = -1; tmDraw(); } }, 5000); return; }
    TM.del = -1; return tmDo(async () => {
      const r = await fetch('api/pilots/' + id, {method: 'DELETE', headers: {'content-type': 'application/json'}, body: JSON.stringify({code: TM.code, owner: TM.owner})});
      if (!r.ok) throw new Error('Il server non risponde (' + r.status + ').');
      TM.ok = d.name + ' ' + 'tolto, con i suoi giri.'; await tmLoad();
    });
  });
}
