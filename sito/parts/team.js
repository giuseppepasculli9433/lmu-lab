// ---------- server della squadra: crea la squadra, entra, piloti e codice per il PC ----------
// Si accende solo quando il sito è servito dal server della squadra (risponde api/status).
const TM = {ready: false, on: false, st: null, tok: '', me: null, team: '', drv: [], msg: '', ok: '', out: null, busy: false, del: -1};
const tmTok = v => { try { if (v === undefined) return localStorage.getItem('lmulab.tok') || ''; if (v) localStorage.setItem('lmulab.tok', v); else localStorage.removeItem('lmulab.tok'); } catch (e) {} return v || ''; };
async function tmApi(path, opt){
  const o = opt || {}, h = {'content-type': 'application/json'};
  if (TM.tok) h.authorization = 'Bearer ' + TM.tok;
  const r = await fetch(path, {method: o.method || (o.body ? 'POST' : 'GET'), headers: h, body: o.body ? JSON.stringify(o.body) : undefined, cache: 'no-store'});
  let j = null; try { j = await r.json(); } catch (e) {}
  if (r.status === 401 && TM.me){ TM.tok = tmTok(''); TM.me = null; }
  if (!r.ok) throw new Error(j && j.error ? j.error : 'Il server non risponde (' + r.status + ').');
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
  if (TM.tok && TM.st.setup){ try { const j = await tmApi('api/me'); TM.me = j.me; TM.team = j.team; } catch (e) { TM.tok = tmTok(''); TM.me = null; } }
  if (TM.me) await tmLoad();
  tmDraw();
  setInterval(() => {
    if (!TM.me || TM.busy) return;
    if (view === 'collega') tmLoad().then(tmDraw);
    else if (view === 'diretta') tmLoad().then(() => { if (view === 'diretta') drChips(); });
  }, 10000);
}
async function tmLoad(){ try { TM.drv = await tmApi('api/drivers'); } catch (e) { TM.msg = e.message; } }
const tmAgo = t => { if (!t) return "mai"; const m = Math.round((Date.now() - t) / 60000); return m < 1 ? "adesso" : m < 60 ? m + ' min fa' : m < 1440 ? Math.round(m / 60) + ' ore fa' : Math.round(m / 1440) + ' giorni fa'; };
const tmCopy = (lab, val) => '<div class="tmc"><span class="lb2">' + lab + '</span><div class="tmcr"><input readonly value="' + esc(val) + '" aria-label="' + esc(lab) + '"><button type="button" class="btn" data-copy="' + esc(val) + '">Copia</button></div></div>';
function tmDraw(){
  const box = $('#tmBox'), st = $('#srvSt'); if (!box || !TM.on) return;
  box.hidden = false;
  st.textContent = TM.st.setup ? 'Attivo' : 'Attivo, squadra da creare'; st.className = 'grn';
  let h = '';
  const note = (TM.msg ? '<p class="tmm bad" role="alert">' + esc(TM.msg) + '</p>' : '') + (TM.ok ? '<p class="tmm good" role="status">' + esc(TM.ok) + '</p>' : '');
  if (!TM.st.setup){
    const cs = TM.st.codeSet;
    h = '<span class="lb">Crea la squadra</span><p class="note" style="margin:0">' + (cs ? 'Il codice di attivazione è il segreto SETUP_CODE che hai messo su Cloudflare. Serve una volta sola: chi crea la squadra ne è l\'amministratore.' : 'Chi crea la squadra ne diventa l\'amministratore.') + '</p>' +
      '<form class="tmf" id="tmSetup">' + (cs ? '<label class="fl">Codice di attivazione<input name="code" required autocomplete="off" autocapitalize="characters"></label>' : '') +
      '<label class="fl">Nome della squadra<input name="team" required maxlength="32" autocomplete="organization"></label>' +
      '<label class="fl">Il tuo nome<input name="name" required maxlength="32" autocomplete="name"></label>' +
      '<label class="fl">PIN, da 4 a 8 cifre<input name="pin" required type="password" inputmode="numeric" pattern="[0-9]{4,8}" autocomplete="new-password"></label>' +
      note + '<button class="btn pri" type="submit">Crea la squadra</button></form>';
  } else if (!TM.me){
    h = '<span class="lb">Entra nella squadra ' + esc(TM.team) + '</span>' +
      '<form class="tmf" id="tmLogin"><label class="fl">Nome<input name="name" required maxlength="32" autocomplete="username"></label>' +
      '<label class="fl">PIN<input name="pin" required type="password" inputmode="numeric" pattern="[0-9]{4,8}" autocomplete="current-password"></label>' +
      note + '<button class="btn pri" type="submit">Entra</button></form>';
  } else {
    const adm = TM.me.role === 'admin';
    h = '<div class="row sb"><span class="lb">Squadra ' + esc(TM.team) + '</span><button type="button" class="btn" id="tmOut">Esci</button></div>' +
      '<p class="tmwho"><b>' + esc(TM.me.name) + '</b> · ' + (adm ? "amministratore" : "pilota") + '</p>' + note +
      (TM.out ? TM.out : '') +
      '<p class="note" style="margin:0">Sul PC: scarica LMU Ingegnere, aprilo, premi «Squadra» e scrivi il tuo nome e il PIN. Poi guarda tutto in <a href="#diretta">Diretta</a>.</p>' +
      '<div class="row"><a class="btn pri" href="download/LMU_Ingegnere.exe" download>Scarica LMU Ingegnere</a><button type="button" class="btn" id="tmPc">Il mio codice per il PC</button></div>' +
      '<span class="lb2">Piloti</span><ul class="tml">' + TM.drv.map(d => {
        const L = d.live, on = d.online;
        return '<li><div class="tmn"><i class="' + (on ? 'on' : '') + '"></i><b>' + esc(d.name) + '</b>' + (d.role === 'admin' ? ' <small>amministratore</small>' : '') + (on ? '<a class="btn" href="#diretta" data-drv="' + d.id + '">Diretta</a>' : '') + '</div>' +
          '<small>' + (L ? esc(L.track || '') + ' · ' + esc(L.car || '') + ' · giro ' + (L.lap || 0) + (L.best ? ' · migliore ' + lt(L.best) : '') : on ? 'Programma acceso, in attesa del gioco' : 'Ultima volta: ' + tmAgo(d.lastSeen)) + '</small>' +
          (adm && d.id !== TM.me.id ? '<div class="tma"><button type="button" class="btn" data-act="pin" data-id="' + d.id + '">Nuovo PIN</button><button type="button" class="btn" data-act="pc-code" data-id="' + d.id + '">Codice PC</button><button type="button" class="btn ' + (TM.del === d.id ? 'red' : '') + '" data-act="del" data-id="' + d.id + '">' + (TM.del === d.id ? 'Conferma: elimina' : 'Elimina') + '</button></div>' : '') + '</li>';
      }).join('') + '</ul>' +
      (adm ? '<form class="tmf tmadd" id="tmAdd"><label class="fl">Aggiungi un pilota<input name="name" required maxlength="32" placeholder="Nome del pilota" autocomplete="off"></label><button class="btn pri" type="submit">Aggiungi</button></form>' : '');
  }
  box.innerHTML = h;
}
async function tmDo(fn){
  if (TM.busy) return; TM.busy = true; TM.msg = ''; TM.ok = '';
  try { await fn(); } catch (e) { TM.msg = e.message || String(e); }
  TM.busy = false; tmDraw();
}
function tmBind(){
  const box = $('#tmBox'); if (!box) return;
  box.addEventListener('submit', e => {
    e.preventDefault(); const f = e.target, v = n => (f.elements[n] ? f.elements[n].value.trim() : '');
    if (f.id === 'tmSetup') tmDo(async () => { const j = await tmApi('api/setup', {body: {code: v('code'), team: v('team'), name: v('name'), pin: v('pin')}}); TM.tok = tmTok(j.token); TM.me = j.me; TM.st.setup = true; TM.team = v('team'); TM.ok = 'Squadra creata. Ora aggiungi i piloti.'; await tmLoad(); });
    if (f.id === 'tmLogin') tmDo(async () => { const j = await tmApi('api/login', {body: {name: v('name'), pin: v('pin')}}); TM.tok = tmTok(j.token); TM.me = j.me; await tmLoad(); });
    if (f.id === 'tmAdd') tmDo(async () => { const j = await tmApi('api/drivers', {body: {name: v('name')}}); TM.out = '<div class="tmout"><p><b>' + esc(j.driver.name) + '</b> aggiunto. Mandagli nome e PIN: li scrive nel programma sul PC (pulsante «Squadra») e qui nel sito per entrare. Il PIN si vede solo adesso.</p>' + tmCopy('PIN', j.pin) + tmCopy('Oppure il codice per il PC', j.pc.code) + '</div>'; await tmLoad(); });
  });
  box.addEventListener('click', e => {
    const a = e.target.closest('a[data-drv]'); if (a){ DR.did = +a.dataset.drv; return; }
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.copy != null){ const val = b.dataset.copy; try { navigator.clipboard.writeText(val).then(() => { b.textContent = 'Copiato'; }, () => { const i = b.previousElementSibling; if (i){ i.focus(); i.select(); } }); } catch (x) { const i = b.previousElementSibling; if (i){ i.focus(); i.select(); } } return; }
    if (b.id === 'tmOut'){ TM.tok = tmTok(''); TM.me = null; TM.out = null; TM.drv = []; tmDraw(); return; }
    if (b.id === 'tmPc') return tmDo(async () => { const j = await tmApi('api/pc-code'); TM.out = '<div class="tmout"><p>Nel programma sul PC premi «Squadra»: scrivi nome e PIN, oppure incolla questo codice. Non darlo ad altri.</p>' + tmCopy('Codice per il PC', j.code) + '</div>'; });
    const id = +b.dataset.id, act = b.dataset.act; if (!act) return;
    const d = TM.drv.find(x => x.id === id); if (!d) return;
    if (act === 'del'){
      if (TM.del !== id){ TM.del = id; tmDraw(); setTimeout(() => { if (TM.del === id){ TM.del = -1; tmDraw(); } }, 5000); return; }
      TM.del = -1; return tmDo(async () => { await tmApi('api/drivers/' + id, {method: 'DELETE'}); TM.ok = d.name + ' eliminato, con i suoi giri.'; await tmLoad(); });
    }
    if (act === 'pin') return tmDo(async () => { const j = await tmApi('api/drivers/' + id + '/pin', {method: 'POST'}); TM.out = '<div class="tmout"><p>Nuovo PIN per <b>' + esc(d.name) + '</b>: quello vecchio non vale più.</p>' + tmCopy('PIN', j.pin) + '</div>'; });
    if (act === 'pc-code') return tmDo(async () => { const j = await tmApi('api/drivers/' + id + '/pc-code', {method: 'POST'}); TM.out = '<div class="tmout"><p>Codice per il PC di <b>' + esc(d.name) + '</b>.</p>' + tmCopy('Codice per il PC', j.code) + '</div>'; });
  });
}
