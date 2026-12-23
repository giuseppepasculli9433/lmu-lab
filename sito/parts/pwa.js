// ---------- app da installare ----------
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
