// ---------- volante 3D e vista dal pilota ----------
// Volante disegnato per LMU Lab, senza marchi: display, luci di cambiata, pulsanti e manettini. Gira con lo sterzo dell'auto.
const VW = {k: -1, ang: 0, ctx: null, tex: null, leds: [], flg: [], knobs: [], hd: null, tab: 'abitacolo', hid: null};
function vCar(){ let c = R.cars[VW.k]; if (!c || !c.team) c = R.you; VW.k = c.k; return c; }
// il display è una tela normale: va sul volante 3D e, grande, nel riquadro accanto (funziona anche senza 3D)
function vCanvas(){
  if (VW.ctx) return VW.ctx;
  const cv = D.createElement('canvas'); cv.width = 800; cv.height = 480; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Display del volante con i dati dell\'auto');
  VW.ctx = cv.getContext('2d');
  const h = $('#vDisp'); if (h) h.appendChild(cv);
  return VW.ctx;
}
function wheelBuild(){
  const G = G3; if (G.ws) return;
  const ws = new THREE.Scene(), wcam = new THREE.PerspectiveCamera(55, 1, .02, 20);
  ws.add(new THREE.HemisphereLight(0xffffff, 0x2a2c30, .55));
  const dl = new THREE.DirectionalLight(0xffffff, .9); dl.position.set(.5, 1.2, 1.4); ws.add(dl);
  if (G.sc.environment) ws.environment = G.sc.environment;
  ws.add(wcam);
  // trama del carbonio
  const wv = D.createElement('canvas'); wv.width = wv.height = 64; const q = wv.getContext('2d');
  for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++){ const g = q.createLinearGradient(a * 8, b * 8, a * 8 + ((a + b) % 2 ? 8 : 0), b * 8 + ((a + b) % 2 ? 0 : 8)); g.addColorStop(0, '#1b1e23'); g.addColorStop(.5, '#2a2e35'); g.addColorStop(1, '#16181c'); q.fillStyle = g; q.fillRect(a * 8, b * 8, 8, 8); }
  const wt = new THREE.CanvasTexture(wv); wt.wrapS = wt.wrapT = THREE.RepeatWrapping; wt.repeat.set(38, 38); wt.anisotropy = Math.min(8, G.rd.capabilities.getMaxAnisotropy());
  const S = o => new THREE.MeshStandardMaterial(o), B = c => new THREE.MeshBasicMaterial({color: c});
  const carbon = G.small ? S({map: wt, metalness: .4, roughness: .38}) : new THREE.MeshPhysicalMaterial({map: wt, metalness: .35, roughness: .42, clearcoat: 1, clearcoatRoughness: .08, envMapIntensity: .8});
  const grip = S({color: 0x2a2b30, metalness: 0, roughness: .97}), knob = S({color: 0x2a2d33, metalness: .25, roughness: .6}), kmet = S({color: 0x30343b, metalness: .8, roughness: .32}), alu = S({color: 0x9aa1aa, metalness: .9, roughness: .25});
  const wg = new THREE.Group();
  // piastra a farfalla con le due aperture per le dita
  const sh = new THREE.Shape();
  sh.moveTo(-.13, .108); sh.quadraticCurveTo(0, .122, .13, .108); sh.quadraticCurveTo(.186, .1, .192, .05); sh.lineTo(.196, -.035); sh.quadraticCurveTo(.192, -.09, .13, -.1); sh.quadraticCurveTo(0, -.118, -.13, -.1); sh.quadraticCurveTo(-.192, -.09, -.196, -.035); sh.lineTo(-.192, .05); sh.quadraticCurveTo(-.186, .1, -.13, .108);
  for (const s of [1, -1]){ const h = new THREE.Path(), a = s * .128, b = s * .152; h.moveTo(a, .05); h.quadraticCurveTo(a, .062, (a + b) / 2, .062); h.quadraticCurveTo(b, .062, b, .05); h.lineTo(b, -.052); h.quadraticCurveTo(b, -.064, (a + b) / 2, -.064); h.quadraticCurveTo(a, -.064, a, -.052); h.closePath(); sh.holes.push(h); }
  const plate = new THREE.ExtrudeGeometry(sh, {depth: .02, bevelEnabled: true, bevelThickness: .004, bevelSize: .004, bevelSegments: 2, curveSegments: 12}); plate.translate(0, 0, -.02);
  wg.add(new THREE.Mesh(plate, carbon));
  // impugnature
  for (const s of [1, -1]){
    const g = mergeGeo([new THREE.CylinderGeometry(.022, .022, .12, 18), new THREE.SphereGeometry(.022, 18, 10).translate(0, .06, 0), new THREE.SphereGeometry(.022, 18, 10).translate(0, -.06, 0)]);
    g.scale(.9, 1, 1.15); const m = new THREE.Mesh(g, grip); m.position.set(s * .172, -.005, -.006); m.rotation.z = s * .06; wg.add(m);
  }
  // display con cornice
  const tex = new THREE.CanvasTexture(vCanvas().canvas); tex.anisotropy = Math.min(8, G.rd.capabilities.getMaxAnisotropy()); VW.tex = tex;
  const bez = new THREE.Mesh(new THREE.PlaneGeometry(.166, .104), B(0x050608)); bez.position.set(0, .03, .0042); wg.add(bez);
  const disp = new THREE.Mesh(new THREE.PlaneGeometry(.155, .093), new THREE.MeshBasicMaterial({map: tex})); disp.position.set(0, .03, .0046); wg.add(disp);
  // luci di cambiata in alto e luci delle bandiere ai lati
  const ledG = new THREE.SphereGeometry(.0042, 12, 8).scale(1, 1, .5);
  VW.leds = []; for (let k = 0; k < 15; k++){ const m = new THREE.Mesh(ledG, B(0x1d1f23)); m.position.set(-.084 + k * .012, .092, .0045); wg.add(m); VW.leds.push(m); }
  VW.flg = []; for (const s of [1, -1]) for (let k = 0; k < 3; k++){ const m = new THREE.Mesh(ledG, B(0x1d1f23)); m.position.set(s * (.096 + k * .012), .081, .0045); wg.add(m); VW.flg.push(m); }
  // pulsanti con anello colorato e scritta sopra
  const BTN = [[-.106, .056, 0x30d158, 'RAD'], [-.106, .027, 0xffd60a, 'PIT'], [-.106, -.002, 0x64d2ff, 'FLASH'], [-.106, -.031, 0xbf5af2, 'OK'], [.106, .056, 0xff9f0a, 'WIP'], [.106, .027, 0x0a84ff, 'DRINK'], [.106, -.002, 0xffffff, 'MARK'], [.106, -.031, 0xff453a, 'N']];
  const capG = new THREE.CylinderGeometry(.0098, .0098, .008, 22).rotateX(Math.PI / 2), ringG = new THREE.TorusGeometry(.0112, .0017, 8, 26);
  for (const b of BTN){ const c = new THREE.Mesh(capG, knob); c.position.set(b[0], b[1], .004); wg.add(c); const r = new THREE.Mesh(ringG, B(b[2])); r.position.set(b[0], b[1], .0062); wg.add(r); }
  // manettini in basso: controllo trazione, ABS, mappa motore, ripartizione freni
  const ROT = [[-.057, -.066, 0xff453a, 'TC'], [-.019, -.075, 0x30d158, 'ABS'], [.019, -.075, 0x64d2ff, 'MAP'], [.057, -.066, 0xffffff, 'BB']];
  const kG = new THREE.CylinderGeometry(.0128, .0135, .014, 24).rotateX(Math.PI / 2), krG = new THREE.TorusGeometry(.0158, .0019, 8, 28), kpG = new THREE.BoxGeometry(.0028, .009, .002);
  VW.knobs = [];
  for (const q of ROT){ const k = new THREE.Group(); k.position.set(q[0], q[1], .005); k.add(new THREE.Mesh(kG, kmet)); const p = new THREE.Mesh(kpG, B(0xffffff)); p.position.set(0, .0065, .0072); k.add(p); wg.add(k); VW.knobs.push(k); const r = new THREE.Mesh(krG, B(q[2])); r.position.set(q[0], q[1], .0032); wg.add(r); }
  // scritte: sui tasti e sotto i manettini
  const lc = D.createElement('canvas'); lc.width = 1200; lc.height = 760; const x = lc.getContext('2d'), PX = v => (v + .18) / .36 * 1200, PY = v => (.114 - v) / .228 * 760;
  const labs = () => {
    const FN = 'px "Barlow Condensed", "Arial Narrow", Arial, sans-serif';
    x.clearRect(0, 0, 1200, 760); x.fillStyle = '#f2f4f7'; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (const b of BTN){ x.font = '700 ' + (b[3].length > 3 ? 21 : 26) + FN; x.fillText(b[3], PX(b[0]), PY(b[1]) + 1); }
    x.font = '700 26' + FN; for (const q of ROT) x.fillText(q[3], PX(q[0]), PY(q[1] - .024));
    x.font = '700 21' + FN; x.fillStyle = '#8d96a3'; x.fillText('LMU LAB', PX(0), PY(-.036));
  };
  labs();
  const lt3 = new THREE.CanvasTexture(lc); lt3.anisotropy = 4; VW.ltex = lt3;
  const lab = new THREE.Mesh(new THREE.PlaneGeometry(.36, .228), new THREE.MeshBasicMaterial({map: lt3, transparent: true, depthWrite: false})); lab.position.set(0, 0, .0088); lab.renderOrder = 3; wg.add(lab);
  // palette del cambio e piantone
  for (const s of [1, -1]) wg.add(new THREE.Mesh(plateG([[s * .08, .085], [s * .215, .06], [s * .222, -.01], [s * .1, -.02]], .005, -.034), carbon));
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(.034, .04, .1, 24).rotateX(Math.PI / 2), alu); hub.position.set(0, 0, -.075); wg.add(hub);
  ws.add(wg);
  // abitacolo: tetto, montanti e cruscotto, disegnati in unità dello schermo
  const fs = new THREE.Shape(); fs.moveTo(-1.6, -1.6); fs.lineTo(1.6, -1.6); fs.lineTo(1.6, 1.6); fs.lineTo(-1.6, 1.6); fs.closePath();
  const wn = new THREE.Path(); wn.moveTo(-1.45, -.08); wn.lineTo(-.92, .6); wn.quadraticCurveTo(0, .84, .92, .6); wn.lineTo(1.45, -.08); wn.lineTo(1.45, -.66); wn.quadraticCurveTo(0, -.3, -1.45, -.66); wn.closePath(); fs.holes.push(wn);
  const cf = new THREE.Mesh(new THREE.ShapeGeometry(fs, 24), new THREE.MeshBasicMaterial({color: 0x0b0c0f})); cf.position.z = -2; wcam.add(cf);
  // velo scuro dietro il volante nella vista da vicino
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshBasicMaterial({color: 0x000000, transparent: true, opacity: .64, depthWrite: false})); veil.position.z = -3; wcam.add(veil);
  Object.assign(G, {ws, wcam, wg, veil, cf});
  // le scritte si ridisegnano quando il carattere è pronto
  try { if (D.fonts && D.fonts.load) D.fonts.load('700 26px "Barlow Condensed"').then(() => { labs(); lt3.needsUpdate = true; }).catch(() => {}); } catch (e) {}
}
// display del volante: quello che il pilota legge durante il giro
function vDraw(c){
  const x = vCanvas();
  const W = 800, H = 480, T = R.T, C = CLS[c.cls], p = c.lp || c.prof, inP = c.pit > 0 || c.fin, i = Math.min(T.N - 1, Math.floor(c.fi)), e = c.el;
  const F = (w, s) => { x.font = w + ' ' + s + 'px "Barlow Condensed", "Arial Narrow", Arial, sans-serif'; };
  const box = (bx, by, bw, bh, lab, val, col, bg, vs) => {
    x.fillStyle = bg || '#10141a'; x.fillRect(bx, by, bw, bh); if (!bg){ x.strokeStyle = '#2b333e'; x.lineWidth = 2; x.strokeRect(bx + 1, by + 1, bw - 2, bh - 2); }
    F(600, 25); x.fillStyle = bg ? 'rgba(0,0,0,.72)' : '#9aa7b6'; x.textAlign = 'left'; x.textBaseline = 'top'; x.fillText(lab, bx + 9, by + 6);
    F(700, vs || Math.min(50, bh - 28)); x.fillStyle = col || '#fff'; x.textAlign = 'right'; x.textBaseline = 'alphabetic'; x.fillText(val, bx + bw - 9, by + bh - 9, bw - 14);
  };
  x.fillStyle = '#04060a'; x.fillRect(0, 0, W, H);
  // riga in alto: elettronica
  [['TC', e.tc], ['TAGLIO', e.cut], ['ABS', e.absMax ? e.abs : '–'], ['MAPPA', e.map], ['FRENI', nf(e.bias * 100, 1)], ['MIG', e.migMax ? e.mig : '–']].forEach((q, k) => box(6 + k * 132, 6, 126, 74, q[0], String(q[1]), '#fff'));
  // gomme: temperatura e pressione
  const tt = c.tt || [80, 80, 80, 80];
  ['AS', 'AD', 'PS', 'PD'].forEach((n, k) => { const bx = 6 + (k % 2) * 130, by = 88 + Math.floor(k / 2) * 96; box(bx, by, 124, 90, n + ' ' + Math.round(150 + .25 * tt[k]), Math.round(tt[k]) + '°', tcol(tt[k]), null, 50); });
  // energia o benzina
  const need = needOf(c), lapsE = c.e / need;
  box(6, 280, 254, 92, C.ve ? 'ENERGIA' : 'BENZINA', Math.round(c.e * 100) + '%  ' + nf(lapsE, 1) + ' g', c.e > .3 ? '#fff' : c.e > .12 ? '#FFD60A' : '#FF453A', null, 46);
  // marcia al centro, velocità sotto
  x.fillStyle = inP ? '#0A84FF' : '#f4f6f8'; x.fillRect(268, 88, 264, 204);
  F(700, 210); x.fillStyle = inP ? '#fff' : '#000'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillText(inP ? 'N' : String(p.gear[i]), 400, 268);
  box(268, 298, 264, 74, 'KM/H', String(inP ? 0 : Math.round(p.v[i] * 3.6 / c.pace)), '#fff', null, 54);
  // a destra: delta, ultimo e migliore
  const d = c.db[c.drv]; let dl = null; if (d && d.lp && !inP && !c.outLap) dl = tAtF(p, c.fi) * c.pace - tAtF(d.lp, c.fi) * d.pace;
  box(540, 88, 254, 104, 'DELTA', dl == null ? '–' : sg(dl, 2), dl == null ? '#fff' : dl < 0 ? '#30D158' : '#FF453A', null, 62);
  box(540, 198, 254, 84, 'ULTIMO', lt(c.last), '#fff', null, 44);
  box(540, 288, 254, 84, 'MIGLIORE', d ? lt(d.t) : '–', '#BF5AF2', null, 44);
  // riga in basso: giro, posizione, avvisi
  const oc = order().filter(o => o.cls === c.cls), pos = oc.indexOf(c);
  box(6, 380, 300, 94, 'GIRO ' + (c.lap + 1), c.fin ? 'FINE' : lt(R.t - c.lapStart), '#fff', null, 56);
  box(312, 380, 170, 94, 'POS', 'P' + (pos + 1), '#fff', null, 56);
  const k = boxIn(c), lapsRace = Math.max(0, (R.dur - R.t) / lapEst(c)), ah = oc[pos - 1];
  let gap = 'IN TESTA'; if (ah){ const dd = dist(ah) - dist(c); gap = dd >= 1 ? '+' + Math.floor(dd) + (Math.floor(dd) === 1 ? ' GIRO' : ' GIRI') : '+' + nf(dd * lapEst(c), 1) + ' s'; }
  let msg = ['DAVANTI', gap, '#fff', null];
  if (c.pit > 0) msg = ['BOX', 'LIMITATORE', '#fff', '#0A84FF'];
  else if (c.fin) msg = ['GARA', 'FINITA', '#000', '#f4f6f8'];
  else if (R.flag && R.t < R.dur) msg = ['BANDIERA', 'GIALLA S' + (R.flag.s + 1), '#000', '#FFD60A'];
  else if (lapsRace > k + .3 && k <= 1) msg = [C.ve ? 'ENERGIA' : 'BENZINA', 'BOX ADESSO', '#fff', '#FF453A'];
  box(488, 380, 306, 94, msg[0], msg[1], msg[2], msg[3], 50);
  if (VW.tex) VW.tex.needsUpdate = true;
}
function vLeds(c, now){
  const T = R.T, C = CLS[c.cls], p = c.lp || c.prof, inP = c.pit > 0 || c.fin, i = Math.min(T.N - 1, Math.floor(c.fi));
  const rpm = inP ? 2600 : p.rpm[i], f = clamp((rpm - C.rpm[1] * .55) / (C.rpm[1] * .45), 0, 1), on = Math.round(f * 15), blink = f > .97 && Math.floor(now / 70) % 2 === 0;
  VW.leds.forEach((m, k) => m.material.color.setHex(blink ? 0x0a84ff : k < on ? (k < 5 ? 0x30d158 : k < 10 ? 0xff453a : 0x0a84ff) : 0x1d1f23));
  const fl = R.flag && R.t < R.dur, bl = Math.floor(now / 300) % 2 === 0;
  VW.flg.forEach(m => m.material.color.setHex(fl && bl ? 0xffd60a : c.pit > 0 ? 0x0a84ff : 0x1d1f23));
  const e = c.el; [e.tc / Math.max(1, e.tcMax), e.absMax ? e.abs / e.absMax : 0, e.map / Math.max(1, e.mapMax), (e.bias - .5) * 5].forEach((v, k) => { if (VW.knobs[k]) VW.knobs[k].rotation.z = -(v - .5) * 4.2; });
}
// telecamera negli occhi del pilota e volante davanti
function frameCockpit(dt, now){
  const G = G3, T = R.T; if (!G || !G.grp) return;
  if (G.rid !== R.rid) build3D();
  if (G.cmp.on) setCmp(false);
  if (G.ctl && G.ctl.enabled) G.ctl.enabled = false;
  if (G.rd.domElement.style.touchAction !== 'pan-y') G.rd.domElement.style.touchAction = 'pan-y';
  overtake(dt); for (const c of R.cars){ if (c.relabel) relabel(c); placeCar(c); }
  wheelBuild();
  const c = vCar(), m = c.m3, gt = CLS[c.cls].sh === 'gt', inP = c.pit > 0 || c.fin, i = Math.floor(c.fi) % T.N, sc = m.scale.x;
  // sul proprio tetto non si guarda: si nasconde la presa d'aria sopra la testa
  if (VW.hid !== m){ if (VW.hid && VW.hid.userData.roof) VW.hid.userData.roof.visible = true; if (m.userData.roof) m.userData.roof.visible = false; VW.hid = m; }
  let da = m.rotation.y - (VW.hd == null ? m.rotation.y : VW.hd); da = ((da + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  VW.hd = VW.hd == null || G.vsnap ? m.rotation.y : VW.hd + da * (1 - Math.exp(-dt * 10));
  const fx = Math.cos(VW.hd), fz = -Math.sin(VW.hd), rx = Math.sin(VW.hd), rz = Math.cos(VW.hd);
  const ex = (gt ? -.42 : -.08) * sc, ey = (gt ? 1.02 : .87) * sc, ez = (gt ? -.32 : 0) * sc;
  G.cam.position.set(m.position.x + fx * ex + rx * ez, ey, m.position.z + fz * ex + rz * ez);
  G.look.set(G.cam.position.x + fx * 30, ey - 1.1, G.cam.position.z + fz * 30); G.cam.lookAt(G.look);
  const a = G.cam.aspect || 1, vf = clamp(2 * Math.atan(Math.tan(36 * Math.PI / 180) / Math.min(a, 1.25)) * 180 / Math.PI, 50, 96);
  if (Math.abs(G.cam.fov - vf) > .01){ G.cam.fov = vf; G.cam.updateProjectionMatrix(); }
  if (G.labFov !== G.cam.fov){ G.labFov = G.cam.fov; const kk = Math.tan(G.cam.fov * Math.PI / 360) / Math.tan(55 * Math.PI / 360); G.grp.traverse(o => { if (o.isSprite && o.userData.sy) o.scale.set(o.userData.sx * kk, o.userData.sy * kk, 1); }); }
  G.ring.visible = false; if (G.line) G.line.visible = false;
  G.sun.target.position.set(m.position.x, 0, m.position.z); G.sun.position.set(m.position.x + 160, 300, m.position.z + 120);
  G.sky.position.copy(G.cam.position);
  // volante: sterza come l'auto (fino a 270 gradi, come nella telemetria), un po' smorzato
  const st = inP ? 0 : clamp(Math.atan(3 * T.kap[i]) * 5, -1, 1);
  VW.ang = G.vsnap ? st * 4.712 : VW.ang + (st * 4.712 - VW.ang) * (1 - Math.exp(-dt * 9));
  const wc = G.wcam, near = VW.tab === 'vicino';
  wc.fov = near ? 40 : G.cam.fov; wc.aspect = a; wc.updateProjectionMatrix();
  const hv = Math.tan(wc.fov * Math.PI / 360), hh = hv * a;
  // in verticale il volante occupa quasi tutta la larghezza
  if (near){ const fw = a < 1 ? .97 : .84, dd = Math.max(.2 / (hh * fw), .125 / (hv * .78)); G.wg.position.set(0, 0, -dd); G.wg.rotation.set(0, 0, VW.ang); }
  else { const dd = clamp(.2 / (hh * (a < 1 ? .8 : .62)), .3, .9); G.wg.position.set(0, -dd * hv * .5, -dd); G.wg.rotation.set(-.32, 0, VW.ang); }
  G.veil.visible = near; G.cf.visible = !near; G.cf.scale.set(2 * hh, 2 * hv, 1);
  vLeds(c, now);
  G.vsnap = false;
  const rd = G.rd; rd.autoClear = false; rd.clear(); rd.render(G.sc, G.cam); rd.clearDepth(); rd.render(G.ws, wc); rd.autoClear = true;
}
// uscendo dalla vista del pilota la mappa 3D torna com'era
function leaveCockpit(){
  const G = G3; if (!G) return;
  if (VW.hid && VW.hid.userData.roof) VW.hid.userData.roof.visible = true; VW.hid = null;
  if (G.line) G.line.visible = true;
  G.snap = true; G.labFov = 0;
  if (G.grp) setCam(G.mode);
}
function updVHud(){
  const c = vCar(), C = CLS[c.cls], oc = order().filter(o => o.cls === c.cls), p = c.lp || c.prof, i = Math.floor(c.fi) % R.T.N, inP = c.pit > 0 || c.fin;
  $('#h4Car').innerHTML = '<b>#' + c.num + ' ' + esc(c.model) + '</b><span>' + esc(c.drv) + ' · P' + (oc.indexOf(c) + 1) + ' ' + C.n + '</span><span class="m">' + (inP ? (c.fin ? 'Arrivato' : 'Ai box') : Math.round(p.v[i] * 3.6 / c.pace) + ' km/h · marcia ' + p.gear[i]) + '</span>';
}
function drawVSel(){
  const c = vCar();
  $('#vSel').innerHTML = R.cars.filter(x => x.team).map(x => '<button type="button" class="chip" data-vk="' + x.k + '" aria-pressed="' + (x.k === c.k) + '"><i style="background:' + CLS[x.cls].col + '"></i>#' + x.num + ' ' + esc(x.drv) + '</button>').join('');
}
// marcatori nella vista dal pilota: nessuna etichetta sulla propria auto
function updVMarks(){
  const G = G3; if (!G || !G.grp) return;
  const me = vCar(), cp = G.cam.position, kf = 2 * Math.tan(G.cam.fov * Math.PI / 360);
  for (const c of R.cars){ const m = c.m3; if (!m) continue; const u = m.userData; if (c === me){ u.pin.visible = false; u.lab.visible = false; continue; } const d = Math.max(1, m.position.distanceTo(cp)), pin = 5 / (d * kf) < .06, near = d < 420; u.pin.visible = pin && near; u.lab.visible = prefs.names && !pin && near; }
}
// la tela del 3D passa da una sezione all'altra
function moveCanvas(to){
  const cv = $('#c3'), st = $(to); if (!cv || !st || cv.parentElement === st) return;
  st.insertBefore(cv, st.firstChild);
  const ck = to === '#stage2';
  cv.setAttribute('aria-label', ck ? 'Vista dall\'abitacolo con il volante che gira con lo sterzo' : 'Vista 3D del circuito con le auto in gara');
  cv.style.touchAction = ck ? 'pan-y' : 'none';
  if (G3 && G3.rs) G3.rs();
}
