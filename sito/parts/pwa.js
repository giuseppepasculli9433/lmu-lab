// ---------- link d'invito e app da installare ----------
// Link d'invito: https://…/#c=CODICE apre il sito già collegato a quel codice; poi il codice sparisce dall'indirizzo.
const INV = (() => {
  const m = /^#c=([A-Za-z0-9-]{3,14})$/.exec(location.hash || ''); if (!m) return '';
  try { history.replaceState(null, '', location.pathname + location.search + '#collega'); } catch (e) {}
  return m[1].toUpperCase();
})();
const tmLink = code => location.origin + '/#c=' + encodeURIComponent(code);
// la chiave da ingegnere di ogni codice usato su questo dispositivo: chi apre un altro codice e poi torna non perde i comandi
const tmOwners = () => { try { return JSON.parse(localStorage.getItem('lmulab.own') || '{}') || {}; } catch (e) { return {}; } };
function tmOwnSave(){
  if (!TM.code || !TM.owner) return;
  try { const o = tmOwners(); delete o[TM.code]; o[TM.code] = TM.owner; const k = Object.keys(o); while (k.length > 8) delete o[k.shift()]; localStorage.setItem('lmulab.own', JSON.stringify(o)); } catch (e) {}
}
// apre il codice del link al posto di quello salvato; vero se ci è riuscito
async function tmInvOpen(g){
  if (!INV || INV === String(g.code || '').toUpperCase()) return false;
  const pm = TM.mode, po = TM.owner;
  TM.owner = tmOwners()[INV] || ''; TM.mode = TM.owner ? 'ingegnere' : 'pilota';
  let ok = false; try { ok = await tmOpen(INV); } catch (e) {}
  if (ok) return true;
  TM.mode = pm; TM.owner = po; TM.msg = 'Il codice del link non vale più: chiedi quello nuovo all\'ingegnere.';
  try { if (g.code) localStorage.setItem('lmulab.g', JSON.stringify(g)); } catch (e) {}
  return false;
}
// arrivati dal link: se qualcuno sta guidando si va dritti alla diretta
function tmInvGo(){ if (INV && TM.code === INV && TM.drv.some(d => d.online)) location.hash = '#diretta'; }
// App: il sito si mette sulla schermata Home e si apre a tutto schermo, come un'app
const PWA = {ev: null,
  ios: /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
  app: () => { try { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (e) { return false; } }};
function pwaPaint(){
  const show = !PWA.app() && (!!PWA.ev || PWA.ios);
  $$('[data-inst]').forEach(b => {
    b.hidden = !show; const s = b.querySelector('small');
    if (s) s.textContent = PWA.ev ? 'LMU Lab sulla schermata Home, a tutto schermo' : 'In Safari: Condividi, poi «Aggiungi alla schermata Home»';
  });
}
function pwaInit(){
  const reg = () => { navigator.serviceWorker.register('sw.js').catch(() => {}); };
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname))){
    if (D.readyState === 'complete') reg(); else window.addEventListener('load', reg);
  }
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); PWA.ev = e; pwaPaint(); });
  window.addEventListener('appinstalled', () => { PWA.ev = null; pwaPaint(); });
  D.addEventListener('click', e => {
    const b = e.target.closest('[data-inst]'); if (!b || !PWA.ev) return;
    const ev = PWA.ev; PWA.ev = null;
    try { ev.prompt(); ev.userChoice.then(pwaPaint, pwaPaint); } catch (x) {}
    pwaPaint();
  });
  pwaPaint();
}
