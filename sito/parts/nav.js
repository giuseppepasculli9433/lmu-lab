// ---------- navigazione: sezioni e schede ----------
const TABS = {
  live: [['pilota', 'Pilota'], ['classifica', 'Classifica'], ['mappa', 'Mappa'], ['telemetria', 'Telemetria'], ['radio', 'Radio'], ['giri', 'Giri']],
  auto: [['gomme', 'Gomme e freni'], ['danni', 'Danni'], ['energia', 'Energia'], ['motore', 'Motore ed elettronica']],
  traiettorie: [['gara', 'Auto in pista'], ['confronto', 'Confronto giri']],
  analisi: [['grafici', 'Grafici'], ['curve', 'Curva per curva'], ['settori', 'Settori']],
  strategia: [['piano', 'Piano'], ['dati', 'Dati'], ['adesso', 'Adesso']],
  squadra: [['piloti', 'Piloti'], ['classifica', 'Classifica'], ['sessioni', 'Sessioni'], ['setup', 'Setup']],
  circuiti: [['piste', 'Circuiti'], ['auto', 'Auto'], ['classi', 'Classi']],
  collega: []
};
const VT = {collega: 'Collega il PC'};
let view = '', tab = '';
function parseHash(){
  let h = ''; try { h = decodeURIComponent((location.hash || '').slice(1)); } catch (e) {}
  const i = h.indexOf('-');
  let v = i < 0 ? h : h.slice(0, i), t = i < 0 ? '' : h.slice(i + 1);
  if (!TABS[v]){ v = 'live'; t = ''; }
  const ts = TABS[v], ok = x => ts.some(q => q[0] === x);
  if (!ts.length) t = '';
  else if (!ok(t)) t = ok(prefs.tabs[v]) ? prefs.tabs[v] : ts[0][0];
  return [v, t];
}
function buildTabs(v){
  const ts = TABS[v];
  $('#tabsx').innerHTML = ts.length ? ts.map(t => '<a role="tab" href="#' + v + '-' + t[0] + '" data-tab="' + t[0] + '" aria-selected="false">' + t[1] + '</a>').join('') : '<span class="stt">' + VT[v] + '</span>';
}
function route(){
  const ht = parseHash(), v = ht[0], t = ht[1];
  if (v === view && t === tab) return;
  const vc = v !== view;
  view = v; tab = t;
  if (t){ prefs.tabs[v] = t; save(); }
  if (vc){
    $$('.view').forEach(x => x.classList.toggle('on', x.id === 'v-' + v));
    $$('a[data-v]').forEach(a => { if (a.dataset.v === v) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    const mb = $('#moreBtn'); if (mb) mb.classList.toggle('on', ['squadra', 'circuiti', 'collega'].includes(v));
    buildTabs(v); updTools();
  }
  $$('.tab', $('#v-' + v)).forEach(x => x.classList.toggle('on', x.dataset.t === t));
  const bar = $('#tabsx');
  $$('a', bar).forEach(a => {
    const on = a.dataset.tab === t;
    a.setAttribute('aria-selected', String(on)); a.tabIndex = on ? 0 : -1;
    if (on){ const r = a.getBoundingClientRect(), rb = bar.getBoundingClientRect(); if (r.left < rb.left) bar.scrollLeft += r.left - rb.left - 16; else if (r.right > rb.right) bar.scrollLeft += r.right - rb.right + 16; }
  });
  const sh = $('#more'); if (sh) sh.hidden = true;
  window.scrollTo(0, 0);
  try { onView(v, t); } catch (e) { console.error(e); }
}
function onView(v, t){
  if (v === 'live'){
    if (t === 'pilota') updPilota();
    if (t === 'classifica') updStand();
    if (t === 'mappa'){ drawMap(); updMapSide(); }
    if (t === 'telemetria'){ drawTrace(); updTele(); drawG(R.you); }
    if (t === 'radio'){ renderRadio(); UI.radioDirty = false; }
    if (t === 'giri'){ renderLaps(); UI.lapsDirty = false; }
  }
  if (v === 'auto') drawAuto();
  if (v === 'traiettorie'){ updCList(); open3D(); setCmp(t === 'confronto'); }
  if (v === 'analisi') drawAnalisi();
  if (v === 'strategia') drawStrat(false);
  if (v === 'squadra') drawSquad();
  if (v === 'circuiti'){ drawCat(); $('#cFlt').hidden = t === 'classi'; }
}
// schermo intero e schermo sempre acceso, utili sul tablet accanto al volante
const FS = !!(D.fullscreenEnabled && D.documentElement.requestFullscreen);
const WL = {s: null, on: false, no: !('wakeLock' in navigator)};
function updTools(){
  const big = ['live', 'auto', 'traiettorie'].includes(view);
  $('#fsBtn').hidden = !(FS && big);
  $('#wlBtn').hidden = !(!WL.no && big);
}
function updWl(){ $('#wlBtn').setAttribute('aria-pressed', String(!!WL.s)); }
function wake(on){
  WL.on = on;
  if (!on){ if (WL.s){ try { WL.s.release(); } catch (e) {} WL.s = null; } updWl(); return; }
  const fail = () => { WL.on = false; WL.no = true; WL.s = null; updWl(); updTools(); };
  try { navigator.wakeLock.request('screen').then(s => { WL.s = s; s.addEventListener('release', () => { WL.s = null; updWl(); }); updWl(); }).catch(fail); } catch (e) { fail(); }
}
function afterRace(){
  $('#trkSel').value = R.T.id;
  setHead(); buildChips(); UI.radioDirty = true; UI.lapsDirty = true;
  AN.cache = {}; SG.inp = null;
  carTick(R.you, .1);
  prefillTrace();
  updHead();
  if (view) onView(view, tab);
  if (G3) build3D();
}
function setTrack(id){
  if (!TMETA[id] || !TRK[id]) return;
  prefs.trk = id; save();
  startRace(id, 20261207 + hstr(id) % 1000);
  afterRace();
}

// ---------- eventi ----------
function bind(){
  $$('.tab').forEach(x => x.setAttribute('role', 'tabpanel'));
  const ts = $('#trkSel');
  ts.innerHTML = Object.keys(TMETA).filter(k => TRK[k]).map(k => '<option value="' + k + '">' + TMETA[k].n + '</option>').join('');
  ts.addEventListener('change', () => setTrack(ts.value));
  $$('.dsp button').forEach(b => b.addEventListener('click', () => { prefs.speed = +b.dataset.x; save(); $$('.dsp button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); }));
  $$('.dsp button').forEach(x => x.setAttribute('aria-pressed', String(+x.dataset.x === prefs.speed)));
  $('#tabsx').addEventListener('keydown', e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const a = $$('#tabsx a'), i = a.indexOf(D.activeElement); if (i < 0) return;
    const j = (i + (e.key === 'ArrowRight' ? 1 : -1) + a.length) % a.length; a[j].focus(); a[j].click(); e.preventDefault();
  });
  const fb = $('#fsBtn');
  fb.addEventListener('click', () => { try { if (D.fullscreenElement) D.exitFullscreen(); else { const p = D.documentElement.requestFullscreen(); if (p && p.catch) p.catch(() => { fb.hidden = true; }); } } catch (e) { fb.hidden = true; } });
  D.addEventListener('fullscreenchange', () => { fb.textContent = D.fullscreenElement ? 'Esci da schermo intero' : 'Schermo intero'; });
  $('#wlBtn').addEventListener('click', () => wake(!WL.s));
  D.addEventListener('visibilitychange', () => { if (D.visibilityState === 'visible' && WL.on && !WL.s) wake(true); });
  $('#sChips').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; prefs.cls = b.dataset.c; save(); $$('#sChips .chip').forEach(x => x.setAttribute('aria-pressed', String(x === b))); updStand(); });
  const vb = $('#vBtn');
  vb.setAttribute('aria-pressed', String(prefs.voice));
  vb.addEventListener('click', () => { prefs.voice = !prefs.voice; save(); vb.setAttribute('aria-pressed', String(prefs.voice)); if (prefs.voice){ if (!window.speechSynthesis) { say('info', 'Questo dispositivo non ha la voce: i messaggi restano scritti qui.', true); prefs.voice = false; vb.setAttribute('aria-pressed', 'false'); } else speak('Voce attiva. Ti parlo io durante la gara.'); } else if (window.speechSynthesis) speechSynthesis.cancel(); });
  $('#camSeg').addEventListener('click', e => { const b = e.target.closest('[data-cam]'); if (b) setCam(b.dataset.cam); });
  $$('#camSeg button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cam === prefs.cam)));
  $('#cList').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (!b || !G3) return; G3.focus = +b.dataset.k; G3.snap = true; G3.tvi = -1; buildLine3D(); updCList(); if (G3.mode === 'libera') setCam('libera'); });
  const ly = $('#lyLine'), ln = $('#lyNames');
  ly.checked = prefs.line; ln.checked = prefs.names;
  ly.addEventListener('change', () => { prefs.line = ly.checked; save(); if (G3) buildLine3D(); });
  ln.addEventListener('change', () => { prefs.names = ln.checked; save(); if (G3 && G3.grp) G3.grp.traverse(o => { if (o.isSprite) o.visible = prefs.names; }); });
  $$('#lyCol button').forEach(b => { b.setAttribute('aria-pressed', String(b.dataset.c === prefs.col)); b.addEventListener('click', () => { prefs.col = b.dataset.c; save(); $$('#lyCol button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); if (G3) buildLine3D(); }); });
  const pick = (a, b) => { AN.a = a; AN.b = b; if (view === 'analisi') drawAnalisi(); if (G3 && G3.cmp.on) setCmp(true); else anaPrep(); };
  $('#aA').addEventListener('change', e => pick(e.target.value, AN.b)); $('#aB').addEventListener('change', e => pick(AN.a, e.target.value));
  $('#c3A').addEventListener('change', e => pick(e.target.value, AN.b)); $('#c3B').addEventListener('change', e => pick(AN.a, e.target.value));
  $('#c3P').addEventListener('click', () => { if (!G3) return; const c = G3.cmp; c.play = !c.play; $('#c3P').setAttribute('aria-label', c.play ? 'Pausa' : 'Riproduci'); $('#c3P').innerHTML = c.play ? '<svg viewBox="0 0 18 18"><rect x="3" y="2" width="4" height="14" rx="1"/><rect x="11" y="2" width="4" height="14" rx="1"/></svg>' : '<svg viewBox="0 0 18 18"><path d="M4 2.5v13l11-6.5z"/></svg>'; });
  $('#c3S').addEventListener('input', e => { if (!G3 || !G3.cmp.A) return; const c = G3.cmp; c.t = +e.target.value / 1000 * Math.max(c.A.T, c.B.T); c.ha.hi = 0; c.hb.hi = 0; cmpStep(0); updCmpUi(); });
  $('#c3V').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (!b || !G3) return; G3.cmp.sp = +b.dataset.v; $$('#c3V button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); });
  const ach = $('#aCh'), mv = e => { if (!AN.d) return; const sv = e.target.closest && e.target.closest('svg'), el = sv && sv._m ? sv : $('#chV svg'), m = el._m; if (!m) return; const rc = el.getBoundingClientRect(), s = clamp((e.clientX - rc.left - m.ml) / m.iw, 0, 1) * R.T.L; setCur(Math.round(s / R.T.ds / AN.d.st)); };
  ach.addEventListener('pointermove', mv); ach.addEventListener('pointerdown', mv);
  $('#sForm').addEventListener('input', () => { SG.sel = -1; drawStrat(false); });
  $('#sForm').addEventListener('submit', e => e.preventDefault());
  $('#sDur').addEventListener('click', e => { const b = e.target.closest('[data-h]'); if (!b) return; $('#stH').value = b.dataset.h; SG.sel = -1; drawStrat(false); });
  $('#sReset').addEventListener('click', () => drawStrat(true));
  $('#sCmp').addEventListener('click', e => { const tr = e.target.closest('tr[data-k]'); if (!tr) return; SG.sel = +tr.dataset.k; drawStrat(false); });
  $('#qCls').addEventListener('click', e => { const b = e.target.closest('[data-q]'); if (!b) return; prefs.qc = b.dataset.q; save(); drawSquad(); });
  const cq = $('#cQ'); cq.value = prefs.q;
  cq.addEventListener('input', () => { prefs.q = cq.value; save(); drawCat(); });
  $('#cF').addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (!b) return; prefs.cf = b.dataset.f; save(); drawCat(); });
  $('#cT').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (!b) return; if (R.T.id !== b.dataset.t) setTrack(b.dataset.t); location.hash = '#live-mappa'; });
  $('#auSel').addEventListener('click', e => { const b = e.target.closest('[data-au]'); if (!b) return; AU.k = +b.dataset.au; drawAuto(); });
  const sh = $('#more'), mb = $('#moreBtn');
  const openSh = o => { sh.hidden = !o; mb.setAttribute('aria-expanded', String(o)); if (o){ const a = $('a', sh); if (a) a.focus(); } };
  mb.addEventListener('click', () => openSh(sh.hidden));
  sh.addEventListener('click', e => { if (e.target.closest('[data-close]') || e.target.closest('a')) openSh(false); });
  D.addEventListener('keydown', e => { if (e.key === 'Escape' && !sh.hidden) openSh(false); });
  window.addEventListener('hashchange', route);
  new ResizeObserver(() => { if (view === 'live' && tab === 'telemetria') drawTrace(); }).observe($('#trBox'));
  new ResizeObserver(() => { if (view === 'live' && tab === 'mappa') drawMap(); }).observe($('#mBox'));
  let rt = 0; const ro = new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(() => { if (view === 'analisi' && AN.d){ if (tab === 'grafici') drawCharts(); if (tab === 'curve') drawAMap(); setCur(AN.cur); } }, 120); });
  ro.observe($('#aCh')); ro.observe($('#aMapB'));
}

// ---------- ciclo principale ----------
let last = 0, tUi = 0, tSt = 0, tChk = 0, t3 = 0, tTr = 0, tAp = 0, tHd = 0, tCt = 0;
function loop(now){
  try {
    if (!last) last = now;
    let dt = (now - last) / 1000; last = now; if (dt > .25) dt = .25;
    const sim = dt * prefs.speed;
    let left = sim; while (left > 1e-6){ const h = Math.min(.1, left); stepRace(h); left -= h; }
    tChk += sim; if (tChk > 2){ tChk = 0; liveChecks(); }
    if (R.done && R.t - R.doneT > 25){ startRace(R.T.id, R.seed + 101); afterRace(); }
    tUi += dt; tSt += dt; t3 += dt; tTr += dt; tHd += dt; tCt += dt;
    sampleTrace(dt);
    if (tCt > .1){ const s = tCt * prefs.speed; carTick(R.you, s); if (view === 'auto'){ const ac = auCar(); if (ac !== R.you) carTick(ac, s); } tCt = 0; }
    if (tHd > .5){ updHead(); tHd = 0; }
    if (view === 'live'){
      if (tab === 'pilota' && tUi > .1){ updPilota(); tUi = 0; }
      else if (tab === 'classifica' && tSt > .5){ updStand(); tSt = 0; }
      else if (tab === 'mappa'){ moveMap(); if (tSt > .5){ updMapSide(); tSt = 0; } }
      else if (tab === 'telemetria'){ if (tTr > .05){ drawTrace(); tTr = 0; } if (tUi > .1){ updTele(); drawG(R.you); tUi = 0; } }
      else if (tab === 'radio' && UI.radioDirty){ renderRadio(); UI.radioDirty = false; }
      else if (tab === 'giri' && UI.lapsDirty){ renderLaps(); UI.lapsDirty = false; }
    }
    if (view === 'auto'){ tAp += dt; if (tAp > .3){ paintAuto(auCar()); tAp = 0; } }
    if (view === 'traiettorie' && G3){
      frame3D(dt);
      if (t3 > .25){ upd3DHud(); updCmpUi(); t3 = 0; }
      if (tSt > 1){ updCList(); tSt = 0; }
    }
    if (view === 'strategia' && tab === 'adesso' && tSt > 1){ updStratNow(); tSt = 0; }
  } catch (e) { console.error(e); }
  requestAnimationFrame(loop);
}

// ---------- avvio ----------
try {
  initLive();
  bind();
  setTrack(TMETA[prefs.trk] && TRK[prefs.trk] ? prefs.trk : 'spa');
  route();
  requestAnimationFrame(loop);
  setTimeout(() => { loadThree().catch(() => {}); }, 3500);
} catch (e) {
  console.error(e);
  const m = D.createElement('p'); m.className = 'note'; m.textContent = 'Qualcosa non è partito: ricarica la pagina.'; $('.wrap').prepend(m);
}
}
