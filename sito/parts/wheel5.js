// ---------- volante 3D, pedali e classifica ----------
// Modello: "Race Steering wheel - Lamborghini Essenza SCV12" di SDC PERFORMANCE (@Lambo_SC04), Sketchfab, CC BY 4.0.
// Modificato per LMU Lab: alleggerito, logo e schermo originali tolti, display e luci con i dati dal vivo.
const VW = {k: -1, ctx: null, tex: null, scl: 'cls'};
const WH = {rd: null, sc: null, cam: null, pivot: null, grp: null, ledCtx: null, ledTex: null, ledKey: '', leds: [], ready: false, loading: false, err: '', yaw: 0, pitch: 0, yawT: 0, pitchT: 0, ang: 0, drag: null, small: false, R: .54};
const W_GLTF = 'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js', W_MOPT = 'https://cdn.jsdelivr.net/npm/meshoptimizer@0.21.0/meshopt_decoder.js';
const jsP = {};
function loadJs(u){ return jsP[u] || (jsP[u] = new Promise((res, rej) => { const s = D.createElement('script'); s.src = u; s.onload = () => res(); s.onerror = () => { delete jsP[u]; rej(new Error(u)); }; D.head.appendChild(s); })); }
function vCar(){ let c = R.cars[VW.k]; if (!c || !c.team) c = R.you; VW.k = c.k; return c; }
// il display è una tela normale: va sul volante 3D e, grande, nel riquadro accanto (funziona anche senza 3D)
function vCanvas(){
  if (VW.ctx) return VW.ctx;
  const cv = D.createElement('canvas'); cv.width = 800; cv.height = 512; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Display del volante con i dati dell\'auto');
  VW.ctx = cv.getContext('2d');
  const h = $('#vDisp'); if (h) h.appendChild(cv);
  return VW.ctx;
}
const wMsg = tx => { const l = $('#l4'); if (!l) return; l.hidden = !tx; if (tx) l.textContent = tx; };
function openWheel(){
  if (WH.ready){ wMsg(''); return; }
  if (WH.loading) return;
  if (WH.err){ wMsg(WH.err); return; }
  WH.loading = true; wMsg('Carico il volante 3D…');
  loadThree().then(() => { initWheel(); return Promise.all([loadJs(W_GLTF), loadJs(W_MOPT)]); })
    .then(() => fetch('wheel.json')).then(r => { if (!r.ok) throw new Error('wheel'); return r.json(); })
    .then(j => new Promise((res, rej) => { const bin = Uint8Array.from(atob(j.glb), ch => ch.charCodeAt(0)), ld = new THREE.GLTFLoader(); if (window.MeshoptDecoder) ld.setMeshoptDecoder(window.MeshoptDecoder); ld.parse(bin.buffer, '', res, rej); }))
    .then(g => useModel(g.scene))
    .catch(() => { if (WH.rd && !WH.ready){ try { useProc(); } catch (e) { WH.err = 'Il volante 3D non si è caricato. Il display qui accanto funziona lo stesso.'; wMsg(WH.err); } } else if (!WH.rd){ WH.err = 'Questo dispositivo non riesce ad aprire il volante 3D. Il display qui accanto funziona lo stesso.'; wMsg(WH.err); } })
    .then(() => { WH.loading = false; });
}
// riflessi da studio fotografico: pannelli luminosi intorno al volante
function studioEnv(rd){
  const s = new THREE.Scene(), add = (w, h, x, y, z, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({color: new THREE.Color(i, i, i), side: THREE.DoubleSide})); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  s.background = new THREE.Color(0x0d0e11);
  add(9, 3, 0, 7, 5, 4); add(3, 7, -8, 1, 3, 2); add(3, 7, 8, 2, -2, 1.5); add(14, 1.6, 0, -5, 6, .7); add(5, 5, 0, 2, -9, 1);
  const pm = new THREE.PMREMGenerator(rd), t = pm.fromScene(s, .03).texture; pm.dispose(); return t;
}
function initWheel(){
  if (WH.rd) return;
  const cv = $('#c4'), st = $('#stage2');
  const rd = new THREE.WebGLRenderer({canvas: cv, antialias: true, alpha: true});
  const small = Math.min(innerWidth, innerHeight) < 700 || (navigator.hardwareConcurrency || 8) <= 4;
  rd.setPixelRatio(Math.min(small ? 1.5 : 2, window.devicePixelRatio || 1)); rd.setClearColor(0x000000, 0);
  rd.outputEncoding = THREE.sRGBEncoding; rd.toneMapping = THREE.ACESFilmicToneMapping; rd.toneMappingExposure = 1.2;
  const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, .05, 60);
  try { sc.environment = studioEnv(rd); } catch (e) {}
  sc.add(new THREE.HemisphereLight(0xffffff, 0x1c1e22, .4));
  const k = new THREE.DirectionalLight(0xffffff, 1.2); k.position.set(2, 4, 6); sc.add(k);
  const f = new THREE.DirectionalLight(0xaec4ff, .4); f.position.set(-5, 1, 3); sc.add(f);
  const pivot = new THREE.Group(); sc.add(pivot);
  Object.assign(WH, {rd, sc, cam, pivot, small});
  const rs = () => { const w = st.clientWidth, h = st.clientHeight; if (!w || !h) return; rd.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  WH.rs = rs; new ResizeObserver(rs).observe(st); rs();
  // trascinando si gira intorno al volante; doppio clic: di nuovo di fronte
  cv.addEventListener('pointerdown', e => { WH.drag = {x: e.clientX, y: e.clientY, yaw: WH.yawT, pitch: WH.pitchT}; });
  window.addEventListener('pointermove', e => { const d = WH.drag; if (!d) return; WH.yawT = clamp(d.yaw + (e.clientX - d.x) * .006, -1, 1); WH.pitchT = clamp(d.pitch + (e.clientY - d.y) * .004, -.4, .55); });
  const up = () => { WH.drag = null; }; window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  cv.addEventListener('dblclick', () => { WH.yawT = 0; WH.pitchT = 0; });
}
// coordinate di tessitura piane, per la striscia di luci del modello
function planarUV(g){
  const p = g.attributes.position, n = p.count, uv = new Float32Array(n * 2); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (let k = 0; k < n; k++){ const x = p.getX(k), y = p.getY(k); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  for (let k = 0; k < n; k++){ uv[k * 2] = (p.getX(k) - x0) / (x1 - x0 || 1); uv[k * 2 + 1] = (p.getY(k) - y0) / (y1 - y0 || 1); }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}
function dispTex(){ const t = new THREE.CanvasTexture(vCanvas().canvas); t.encoding = THREE.sRGBEncoding; t.anisotropy = Math.min(8, WH.rd.capabilities.getMaxAnisotropy()); VW.tex = t; return t; }
function useModel(root){
  const bb = new THREE.Box3().setFromObject(root), c = bb.getCenter(new THREE.Vector3()), k = 1 / Math.max(1e-6, bb.max.x - bb.min.x);
  const g = new THREE.Group(); g.add(root); root.scale.setScalar(k); root.position.set(-c.x * k, -(bb.min.y + (bb.max.y - bb.min.y) * .52) * k, -c.z * k);
  const lc = D.createElement('canvas'); lc.width = 512; lc.height = 64; WH.ledCtx = lc.getContext('2d'); WH.ledTex = new THREE.CanvasTexture(lc); WH.ledTex.encoding = THREE.sRGBEncoding;
  const dt = dispTex(); dt.flipY = false;
  root.traverse(o => {
    if (!o.isMesh) return;
    const m = o.material, n = m.name || '';
    if (n === 'disp'){ o.material = new THREE.MeshBasicMaterial({map: dt, toneMapped: false}); return; }
    if (n === 'ledbar'){ planarUV(o.geometry); o.material = new THREE.MeshBasicMaterial({map: WH.ledTex, toneMapped: false}); return; }
    if (n === 'carbon' && !WH.small && m.map){ o.material = new THREE.MeshPhysicalMaterial({map: m.map, color: 0xa7abb2, metalness: .3, roughness: .4, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1.2}); return; }
    if (/^Material\.01[0-6]$/.test(n)){ m.emissive = m.color.clone().multiplyScalar(.5); m.roughness = .28; }
    if (m.isMeshStandardMaterial) m.envMapIntensity = 1;
  });
  WH.pivot.add(g); WH.grp = g; WH.model = true; WH.R = .55; WH.ready = true; wMsg('');
}
// volante di riserva disegnato per LMU Lab, se il modello non arriva
function useProc(){
  // colori in sRGB come nel resto della scena
  const S = o => { const m = new THREE.MeshStandardMaterial(o); m.color.convertSRGBToLinear(); m.envMapIntensity = .45; return m; }, B = c => new THREE.MeshBasicMaterial({color: new THREE.Color(c).convertSRGBToLinear(), toneMapped: false});
  const carbon = S({color: 0x1b1e23, metalness: .45, roughness: .36}), grip = S({color: 0x2a2b30, metalness: 0, roughness: .97}), knob = S({color: 0x2a2d33, metalness: .25, roughness: .6});
  const wg = new THREE.Group(), sh = new THREE.Shape();
  sh.moveTo(-.13, .108); sh.quadraticCurveTo(0, .122, .13, .108); sh.quadraticCurveTo(.186, .1, .192, .05); sh.lineTo(.196, -.035); sh.quadraticCurveTo(.192, -.09, .13, -.1); sh.quadraticCurveTo(0, -.118, -.13, -.1); sh.quadraticCurveTo(-.192, -.09, -.196, -.035); sh.lineTo(-.192, .05); sh.quadraticCurveTo(-.186, .1, -.13, .108);
  for (const s of [1, -1]){ const h = new THREE.Path(), a = s * .128, b = s * .152; h.moveTo(a, .05); h.quadraticCurveTo(a, .062, (a + b) / 2, .062); h.quadraticCurveTo(b, .062, b, .05); h.lineTo(b, -.052); h.quadraticCurveTo(b, -.064, (a + b) / 2, -.064); h.quadraticCurveTo(a, -.064, a, -.052); h.closePath(); sh.holes.push(h); }
  const plate = new THREE.ExtrudeGeometry(sh, {depth: .02, bevelEnabled: true, bevelThickness: .004, bevelSize: .004, bevelSegments: 2, curveSegments: 12}); plate.translate(0, 0, -.02);
  wg.add(new THREE.Mesh(plate, carbon));
  for (const s of [1, -1]){ const g = mergeGeo([new THREE.CylinderGeometry(.022, .022, .12, 18), new THREE.SphereGeometry(.022, 18, 10).translate(0, .06, 0), new THREE.SphereGeometry(.022, 18, 10).translate(0, -.06, 0)]); g.scale(.9, 1, 1.15); const m = new THREE.Mesh(g, grip); m.position.set(s * .172, -.005, -.006); wg.add(m); }
  const disp = new THREE.Mesh(new THREE.PlaneGeometry(.145, .093), new THREE.MeshBasicMaterial({map: dispTex(), toneMapped: false})); disp.position.set(0, .03, .0046); wg.add(disp);
  const ledG = new THREE.SphereGeometry(.0042, 12, 8).scale(1, 1, .5);
  WH.leds = []; for (let k = 0; k < 10; k++){ const m = new THREE.Mesh(ledG, B(0x1d1f23)); m.position.set(-.063 + k * .014, .092, .0045); wg.add(m); WH.leds.push(m); }
  const capG = new THREE.CylinderGeometry(.0098, .0098, .008, 22).rotateX(Math.PI / 2), ringG = new THREE.TorusGeometry(.0112, .0017, 8, 26);
  for (const b of [[-.106, .056, 0x30d158], [-.106, .027, 0xffd60a], [-.106, -.002, 0x64d2ff], [-.106, -.031, 0xbf5af2], [.106, .056, 0xff9f0a], [.106, .027, 0x0a84ff], [.106, -.002, 0xffffff], [.106, -.031, 0xff453a]]){ const c = new THREE.Mesh(capG, knob); c.position.set(b[0], b[1], .004); wg.add(c); const r = new THREE.Mesh(ringG, B(b[2])); r.position.set(b[0], b[1], .0062); wg.add(r); }
  wg.scale.setScalar(1 / .4);
  WH.pivot.add(wg); WH.grp = wg; WH.model = false; WH.R = .55; WH.ready = true; wMsg('');
}
// display del volante: quello che il pilota legge durante il giro (800 x 512)
function vDraw(c){
  const x = vCanvas();
  const W = 800, H = 512, T = R.T, C = CLS[c.cls], p = c.lp || c.prof, inP = c.pit > 0 || c.fin, i = Math.min(T.N - 1, Math.floor(c.fi)), e = c.el;
  const F = (w, s) => { x.font = w + ' ' + s + 'px "Barlow Condensed", "Arial Narrow", Arial, sans-serif'; };
  const box = (bx, by, bw, bh, lab, val, col, bg, vs) => {
    x.fillStyle = bg || '#10141a'; x.fillRect(bx, by, bw, bh); if (!bg){ x.strokeStyle = '#2b333e'; x.lineWidth = 2; x.strokeRect(bx + 1, by + 1, bw - 2, bh - 2); }
    F(600, 25); x.fillStyle = bg ? 'rgba(0,0,0,.72)' : '#9aa7b6'; x.textAlign = 'left'; x.textBaseline = 'top'; x.fillText(lab, bx + 9, by + 6, bw - 16);
    F(700, vs || Math.min(50, bh - 30)); x.fillStyle = col || '#fff'; x.textAlign = 'right'; x.textBaseline = 'alphabetic'; x.fillText(val, bx + bw - 9, by + bh - 10, bw - 14);
  };
  x.fillStyle = '#04060a'; x.fillRect(0, 0, W, H);
  [['TC', e.tc], ['TAGLIO', e.cut], ['ABS', e.absMax ? e.abs : '–'], ['MAPPA', e.map], ['FRENI', nf(e.bias * 100, 1)], ['MIG', e.migMax ? e.mig : '–']].forEach((q, k) => box(6 + k * 132, 6, 126, 80, q[0], String(q[1]), '#fff', null, 48));
  const tt = c.tt || [80, 80, 80, 80];
  ['AS', 'AD', 'PS', 'PD'].forEach((n, k) => { const bx = 6 + (k % 2) * 130, by = 94 + Math.floor(k / 2) * 106; box(bx, by, 124, 100, n + ' ' + Math.round(150 + .25 * tt[k]), Math.round(tt[k]) + '°', tcol(tt[k]), null, 52); });
  const need = needOf(c), lapsE = c.e / need;
  box(6, 306, 254, 98, C.ve ? 'ENERGIA' : 'BENZINA', Math.round(c.e * 100) + '%  ' + nf(lapsE, 1) + ' g', c.e > .3 ? '#fff' : c.e > .12 ? '#FFD60A' : '#FF453A', null, 48);
  x.fillStyle = inP ? '#0A84FF' : '#f4f6f8'; x.fillRect(268, 94, 264, 216);
  F(700, 220); x.fillStyle = inP ? '#fff' : '#000'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillText(inP ? 'N' : String(p.gear[i]), 400, 280);
  box(268, 316, 264, 88, 'KM/H', String(inP ? 0 : Math.round(p.v[i] * 3.6 / c.pace)), '#fff', null, 58);
  const d = c.db[c.drv]; let dl = null; if (d && d.lp && !inP && !c.outLap) dl = tAtF(p, c.fi) * c.pace - tAtF(d.lp, c.fi) * d.pace;
  box(540, 94, 254, 112, 'DELTA', dl == null ? '–' : sg(dl, 2), dl == null ? '#fff' : dl < 0 ? '#30D158' : '#FF453A', null, 66);
  box(540, 212, 254, 94, 'ULTIMO', lt(c.last), '#fff', null, 46);
  box(540, 312, 254, 92, 'MIGLIORE', d ? lt(d.t) : '–', '#BF5AF2', null, 46);
  const oc = order().filter(o => o.cls === c.cls), pos = oc.indexOf(c);
  box(6, 412, 300, 94, 'GIRO ' + (c.lap + 1), c.fin ? 'FINE' : lt(R.t - c.lapStart), '#fff', null, 56);
  box(312, 412, 170, 94, 'POS', 'P' + (pos + 1), '#fff', null, 56);
  const k = boxIn(c), lapsRace = Math.max(0, (R.dur - R.t) / lapEst(c)), ah = oc[pos - 1];
  let gap = 'IN TESTA'; if (ah){ const dd = dist(ah) - dist(c); gap = dd >= 1 ? '+' + Math.floor(dd) + (Math.floor(dd) === 1 ? ' GIRO' : ' GIRI') : '+' + nf(dd * lapEst(c), 1) + ' s'; }
  let msg = ['DAVANTI', gap, '#fff', null];
  const er = errAt(p, i);
  if (c.pit > 0) msg = ['BOX', 'LIMITATORE', '#fff', '#0A84FF'];
  else if (c.fin) msg = ['GARA', 'FINITA', '#000', '#f4f6f8'];
  else if (R.flag && R.t < R.dur) msg = ['BANDIERA', 'GIALLA S' + (R.flag.s + 1), '#000', '#FFD60A'];
  else if (er) msg = [ERRT[er.k].s, ERRT[er.k].b, '#fff', '#FF9F0A'];
  else if (lapsRace > k + .3 && k <= 1) msg = [C.ve ? 'ENERGIA' : 'BENZINA', 'BOX ADESSO', '#fff', '#FF453A'];
  box(488, 412, 306, 94, msg[0], msg[1], msg[2], msg[3], 50);
  if (VW.tex) VW.tex.needsUpdate = true;
}
// luci di cambiata: 10 luci, verdi, rosse e blu; tutte blu che lampeggiano al limitatore
function wLeds(c, now){
  const T = R.T, C = CLS[c.cls], p = c.lp || c.prof, inP = c.pit > 0 || c.fin, i = Math.min(T.N - 1, Math.floor(c.fi));
  const rpm = inP ? 2600 : p.rpm[i], f = clamp((rpm - C.rpm[1] * .55) / (C.rpm[1] * .45), 0, 1), on = Math.round(f * 10), blink = f > .97 ? (Math.floor(now / 70) % 2 ? 2 : 1) : 0;
  const col = k => blink === 1 ? '#0A84FF' : blink === 2 ? '#15171b' : k < on ? (k < 3 ? '#30D158' : k < 7 ? '#FF453A' : '#0A84FF') : '#1d1f23';
  const key = on + '|' + blink; if (key === WH.ledKey) return; WH.ledKey = key;
  if (WH.ledCtx){ const x = WH.ledCtx; x.fillStyle = '#08090b'; x.fillRect(0, 0, 512, 64); for (let k = 0; k < 10; k++){ x.beginPath(); x.arc(28 + k * 50.6, 32, 19, 0, Math.PI * 2); x.fillStyle = col(k); x.fill(); } WH.ledTex.needsUpdate = true; }
  WH.leds.forEach((m, k) => m.material.color.set(col(k)).convertSRGBToLinear());
}
function frameWheel(dt, now){
  if (!WH.ready || !WH.grp) return;
  const c = vCar(), T = R.T, inP = c.pit > 0 || c.fin, i = Math.min(T.N - 1, Math.floor(c.fi));
  const st = inP ? 0 : clamp(Math.atan(3 * T.kap[i]) * 5, -1, 1);
  const kk = 1 - Math.exp(-dt * 10), kv = 1 - Math.exp(-dt * 7);
  WH.ang += (st * 4.712 - WH.ang) * kk; WH.yaw += (WH.yawT - WH.yaw) * kv; WH.pitch += (WH.pitchT - WH.pitch) * kv;
  WH.grp.rotation.set(0, 0, WH.ang);
  // telecamera: il volante, anche girato, resta tutto nel riquadro
  const cam = WH.cam, a = cam.aspect || 1, hv = Math.tan(cam.fov * Math.PI / 360), dd = Math.max(WH.R / (hv * .96), .5 / (hv * a * .9)), pt = .1 + WH.pitch;
  cam.position.set(Math.sin(WH.yaw) * Math.cos(pt) * dd, Math.sin(pt) * dd, Math.cos(WH.yaw) * Math.cos(pt) * dd); cam.lookAt(0, 0, 0);
  wLeds(c, now);
  WH.rd.render(WH.sc, cam);
}
// pedali e sterzo sopra il volante
function updVInputs(){
  const c = vCar(), T = R.T, p = c.lp || c.prof, inP = c.pit > 0 || c.fin, i = Math.min(T.N - 1, Math.floor(c.fi));
  const th = inP ? 0 : p.thr[i], br = inP ? 0 : p.brk[i], st = inP ? 0 : clamp(Math.atan(3 * T.kap[i]) * 5, -1, 1);
  $('#vpT').style.height = (th * 100).toFixed(1) + '%'; $('#vpTv').textContent = Math.round(th * 100) + '%';
  $('#vpB').style.height = (br * 100).toFixed(1) + '%'; $('#vpBv').textContent = Math.round(br * 100) + '%';
  const w = Math.abs(st) * 50; $('#vSt').style.cssText = st > 0 ? 'left:' + (50 - w).toFixed(1) + '%;width:' + w.toFixed(1) + '%' : 'left:50%;width:' + w.toFixed(1) + '%';
  $('#vStv').textContent = Math.abs(st) < .02 ? '0°' : Math.round(Math.abs(st) * 270) + '° ' + (st > 0 ? 'sx' : 'dx');
  const er = inP ? null : errAt(p, i), eb = $('#vErr');
  if (er){ eb.hidden = false; eb.textContent = ERRT[er.k].n; eb.style.background = ERRT[er.k].c; } else eb.hidden = true;
}
function updVHud(){
  const c = vCar(), C = CLS[c.cls], oc = order().filter(o => o.cls === c.cls), p = c.lp || c.prof, i = Math.floor(c.fi) % R.T.N, inP = c.pit > 0 || c.fin;
  $('#h4Car').innerHTML = '<b>#' + c.num + ' ' + esc(c.model) + '</b><span>' + esc(c.drv) + ' · P' + (oc.indexOf(c) + 1) + ' ' + C.n + '</span><span class="m">' + (inP ? (c.fin ? 'Arrivato' : 'Ai box') : Math.round(p.v[i] * 3.6 / c.pace) + ' km/h · marcia ' + p.gear[i]) + '</span>';
}
function drawVSel(){
  const c = vCar();
  $('#vSel').innerHTML = R.cars.filter(x => x.team).map(x => '<button type="button" class="chip" data-vk="' + x.k + '" aria-pressed="' + (x.k === c.k) + '"><i style="background:' + CLS[x.cls].col + '"></i>#' + x.num + ' ' + esc(x.drv) + '</button>').join('');
}
// classifica compatta: di classe o assoluta, con l'auto scelta evidenziata
function standRows(list, me, max){
  let rows = list.map((c, k) => ({c, k}));
  if (max && rows.length > max){ const mi = list.indexOf(me), a = clamp(mi - Math.floor(max / 2), 0, rows.length - max); rows = rows.filter(r => r.k < 3 || (r.k >= a + 3 && r.k < a + max)); }
  let prev = -1;
  return rows.map(({c, k}) => {
    const C = CLS[c.cls], gap = k === 0 ? (c.fin ? 'Vince' : 'In testa') : gapStr(list[k - 1], c), sep = prev >= 0 && k > prev + 1 ? ' sep' : ''; prev = k;
    return '<li class="' + (c === me ? 'me' : c.team ? 'tm' : '') + sep + '"><span class="m">' + (k + 1) + '</span><span class="nm"><i style="background:' + C.col + '"></i><b>#' + c.num + '</b> ' + esc(c.drv) + '</span><span class="m g">' + (c.pit > 0 ? 'box' : c.fin ? 'fine' : gap) + '</span><span class="m l">' + lt(c.last) + '</span></li>';
  }).join('');
}
function drawVStand(){
  const me = vCar(), ord = order(), list = VW.scl === 'cls' ? ord.filter(c => c.cls === me.cls) : ord;
  const ul = $('#vStand'); ul.innerHTML = standRows(list, me, 0);
  const mi = $('li.me', ul); if (mi && ul.scrollHeight > ul.clientHeight + 2) ul.scrollTop = Math.max(0, mi.offsetTop - ul.offsetTop - ul.clientHeight / 2 + mi.offsetHeight / 2);
  $$('#vScl button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.s === VW.scl)));
}
