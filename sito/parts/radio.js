// ---------- radio verso il pilota: messaggi rapidi o scritti, letti a voce sul suo PC ----------
const RQ = [
  ['Box questo giro', 'Box box, rientra a fine giro.'],
  ['Spingi', 'Spingi, hai margine.'],
  ['Risparmia', 'Risparmia carburante ed energia.'],
  ['Tieni la posizione', 'Tieni la posizione, niente rischi.'],
  ['Auto veloce dietro', 'Auto più veloce dietro, lascia spazio.'],
  ['Bandiera gialla', 'Bandiera gialla, rallenta.'],
  ['Ottimo giro', 'Ottimo giro, continua così.'],
  ['Ultimo giro', 'Ultimo giro, portala a casa.']
];
const RQS = {busy: false, wait: 0, tm: 0, ok: new Set()};
const hhmmss = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()); };
function rqInit(){
  for (const box of $$('[data-rqbox]')){
    $('[data-rqin]', box).innerHTML = '<div class="rqb">' + RQ.map((q, k) => '<button type="button" class="chip" data-rq="' + k + '">' + q[0] + '</button>').join('') + '</div>' +
      '<form class="rqf"><input type="text" maxlength="140" autocomplete="off" enterkeyhint="send" placeholder="Scrivi al pilota…" aria-label="Messaggio al pilota"><button type="submit" class="btn">Invia</button></form><p class="rqs" role="status"></p>';
    box.addEventListener('click', e => { const b = e.target.closest('[data-rq]'); if (b) rqSend(RQ[+b.dataset.rq][1], box); });
    $('form', box).addEventListener('submit', e => { e.preventDefault(); const i = $('input', box), t = i.value.trim(); if (t) rqSend(t, box).then(ok => { if (ok) i.value = ''; }); });
  }
  rqPaint();
}
// a chi parla la radio: il pilota guardato
function rqPaint(){
  const p = TM.drv.find(d => d.id === RL.pid), on = !!(p && RL.online);
  for (const box of $$('[data-rqbox]')){
    const lb = $('.rqlb', box); if (lb) lb.textContent = p ? 'Parla con' + ' ' + p.name : 'Parla al pilota';
    $$('button, input', box).forEach(el => { el.disabled = !on; });
    const st = $('.rqs', box); if (!on && !st.dataset.keep) st.textContent = !TM.code ? 'Serve il codice per parlare con i piloti.' : !p ? 'Scegli un pilota.' : 'Il programma del pilota non è acceso.';
  }
}
function rqStatus(t, cls, keep){ for (const st of $$('[data-rqbox] .rqs')){ st.className = 'rqs' + (cls ? ' ' + cls : ''); st.textContent = t; if (keep) st.dataset.keep = '1'; else delete st.dataset.keep; } }
async function rqSend(text, box){
  if (RQS.busy || !TM.code || !RL.pid) return false;
  const p = TM.drv.find(d => d.id === RL.pid), name = p ? p.name : '';
  RQS.busy = true; rqStatus('Invio a' + ' ' + name + '…', '', true);
  try {
    const j = await tmApi('api/radio', {code: TM.code, p: RL.pid, text, lang: LANG});
    clearTimeout(RQS.tm);
    // la conferma del PC può arrivare prima della risposta del server
    if (RQS.ok.has(j.id)){ rqDone(); return true; }
    RQS.wait = j.id;
    rqStatus('Inviato: aspetto la conferma dal PC…', '', true);
    RQS.tm = setTimeout(() => { if (RQS.wait === j.id) rqStatus('Nessuna conferma: sul PC serve il programma 2.5 o più nuovo.', 'warn', true); }, 6000);
    return true;
  } catch (e) {
    rqStatus(e.message || 'Messaggio non inviato.', 'warn', true);
    return false;
  } finally { RQS.busy = false; }
}
function rqDone(){
  RQS.wait = 0; clearTimeout(RQS.tm);
  const p = TM.drv.find(d => d.id === RL.pid);
  rqStatus('✓ ' + 'Arrivato al PC di' + ' ' + (p ? p.name : '') + ': lo sta leggendo a voce.', 'ok', true);
}
// dal server: un messaggio partito (anche da un altro ingegnere) e la conferma del PC
function rqMsg(m){
  if (m.t === 'radio'){
    RL.msgs.push({t: hhmmss(), k: 'radio', tx: m.text, id: m.id, ok: false, at: Date.now()}); if (RL.msgs.length > 40) RL.msgs.shift();
    UI.radioDirty = true;
  } else if (m.t === 'radio_ok'){
    const x = RL.msgs.find(q => q.k === 'radio' && q.id === m.id); if (x) x.ok = true;
    UI.radioDirty = true; RQS.ok.add(m.id);
    if (RQS.wait === m.id) rqDone();
  }
  if (view === 'diretta') drDraw();
}
