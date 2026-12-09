// ---------- auto 3D: modelli generici per classe, disegnati per LMU Lab ----------
// x in avanti, y in alto, z di lato. Ogni pezzo è una sezione a superellisse fatta scorrere lungo l'auto.
function loftG(S, o){
  o = o || {};
  const seg = o.seg || 24, nS = o.n || 3, nT = o.nT || nS, nB = o.nB || nS, yf = o.yb == null ? .45 : o.yb, cz = o.cz || 0, tp = o.taper || 0, gr = o.grow || 1;
  const patch = o.j0 != null, j0 = patch ? o.j0 : 0, j1 = patch ? o.j1 : seg, nj = j1 - j0;
  const ns = S.length, xa = S[ns - 1][0], xb = S[0][0], pos = [], uv = [], idx = [];
  const sp = (c, e) => Math.sign(c) * Math.pow(Math.abs(c), 2 / e);
  const ring = s => { const x = s[0], w = s[1], y0 = s[2], y1 = s[3], yb = y0 + (y1 - y0) * yf, out = []; for (let j = j0; j <= j1; j++){ const t = -Math.PI / 2 + j / seg * Math.PI * 2, ct = Math.cos(t), st = Math.sin(t), up = st >= 0, y = up ? yb + (y1 - yb) * sp(st, nT) : yb + (yb - y0) * sp(st, nB), z = w * (1 - (up ? tp * st : 0)) * sp(ct, up ? nT : nB); out.push([x, yb + (y - yb) * gr, cz + z * gr]); } return out; };
  const RR = S.map(ring);
  for (let i = 0; i < ns; i++) for (let j = 0; j <= nj; j++){ const p = RR[i][j]; pos.push(p[0], p[1], p[2]); uv.push((p[0] - xa) / (xb - xa || 1), j / (nj || 1)); }
  for (let i = 0; i < ns - 1; i++) for (let j = 0; j < nj; j++){ const a = i * (nj + 1) + j, b = a + nj + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  if (!patch) for (const f of [1, -1]){
    const i = f > 0 ? 0 : ns - 1, s = S[i], c0 = pos.length / 3;
    pos.push(s[0], s[2] + (s[3] - s[2]) * yf, cz); uv.push(0, 0);
    for (let j = 0; j <= nj; j++){ const p = RR[i][j]; pos.push(p[0], p[1], p[2]); uv.push(0, 0); }
    for (let j = 0; j < nj; j++) if (f > 0) idx.push(c0, c0 + 2 + j, c0 + 1 + j); else idx.push(c0, c0 + 1 + j, c0 + 2 + j);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// lastra sottile dal profilo laterale (ali, pinna, paratie)
function plateG(pts, d, z){ const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (let k = 1; k < pts.length; k++) s.lineTo(pts[k][0], pts[k][1]); s.closePath(); const g = new THREE.ExtrudeGeometry(s, {depth: d, bevelEnabled: true, bevelThickness: .006, bevelSize: .006, bevelSegments: 1, steps: 1, curveSegments: 2}); g.translate(0, 0, (z || 0) - d / 2); return g; }
const boxG3 = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
function wheelsG(out, xs, z, r, w){
  const pr = [[r - .13, -w / 2], [r - .03, -w / 2], [r - .006, -w / 2 + .03], [r, -w / 2 + .07], [r, w / 2 - .07], [r - .006, w / 2 - .03], [r - .03, w / 2], [r - .13, w / 2]].map(p => new THREE.Vector2(p[0], p[1]));
  for (const x of xs) for (const s of [1, -1]){
    out.tyre.push(new THREE.LatheGeometry(pr, 28).rotateX(Math.PI / 2).translate(x, r, s * z));
    out.rim.push(new THREE.CylinderGeometry(r - .125, r - .125, w - .03, 24).rotateX(Math.PI / 2).translate(x, r, s * z));
    out.nut.push(new THREE.CylinderGeometry(.06, .06, w + .02, 10).rotateX(Math.PI / 2).translate(x, r, s * z));
  }
}
// riquadri del numero: lati, pinna o tetto
function platesG(list){ return list.map(q => { const g = new THREE.PlaneGeometry(q[3], q[4]); if (q[5] === 'top') g.rotateX(-Math.PI / 2); else if (q[5] === 'l') g.rotateY(Math.PI); return g.translate(q[0], q[1], q[2]); }); }
function protoGeo(){
  const o = {paint: [], acc: [], carbon: [], glass: [], tyre: [], rim: [], nut: [], lf: [], lr: [], plates: []};
  const tub = [[2.52, .2, .12, .17], [2.44, .42, .09, .24], [2.25, .56, .08, .3], [1.95, .56, .08, .35], [1.55, .54, .08, .41], [1.15, .56, .08, .49], [.75, .62, .08, .57], [.25, .68, .08, .62], [-.55, .7, .08, .64], [-1.15, .66, .09, .67], [-1.75, .6, .12, .68], [-2.2, .58, .16, .64], [-2.47, .54, .22, .56]], to = {n: 3, nT: 2.6, nB: 6};
  o.paint.push(loftG(tub, to));
  o.paint.push(loftG([[1.2, .74, .07, .32], [1.04, .98, .07, .52], [.4, 1, .07, .6], [-.5, 1, .07, .6], [-1.06, .98, .07, .54], [-1.22, .74, .07, .36]], {n: 5, nT: 3, nB: 8, yb: .45}));
  const cab = [[.98, .18, .5, .55], [.72, .4, .52, .8], [.42, .48, .55, .97], [.05, .5, .58, 1.06], [-.35, .48, .6, 1.05], [-.75, .42, .62, .96], [-1.1, .3, .64, .82], [-1.42, .14, .66, .71]], co = {n: 2.4, nT: 2.2, nB: 4};
  o.paint.push(loftG(cab, co));
  o.glass.push(loftG(cab.slice(0, 4), Object.assign({j0: 4, j1: 20, grow: 1.01}, co)));
  o.glass.push(loftG(cab.slice(3, 5), Object.assign({j0: 7, j1: 9, grow: 1.01}, co)), loftG(cab.slice(3, 5), Object.assign({j0: 15, j1: 17, grow: 1.01}, co)));
  o.acc.push(loftG(tub.slice(0, 8), Object.assign({j0: 11, j1: 13, grow: 1.008}, to)));
  o.paint.push(plateG([[-.55, 1.02], [-2.25, 1.1], [-2.4, 1.06], [-2.4, .62], [-1, .62]], .03));
  const po = {n: 3.6, nT: 3, nB: 5, yb: .42};
  for (const s of [1, -1]){
    o.acc.push(loftG([[2.44, .2, .22, .34], [2.3, .27, .21, .52], [2.05, .3, .26, .66], [1.55, .31, .34, .74], [1.1, .3, .36, .7], [.8, .26, .3, .62], [.55, .2, .2, .58]], Object.assign({cz: s * .76}, po)));
    o.acc.push(loftG([[-.62, .2, .2, .58], [-.9, .28, .3, .68], [-1.25, .31, .36, .78], [-1.58, .32, .36, .8], [-2, .31, .33, .75], [-2.3, .28, .32, .66], [-2.48, .24, .34, .56]], Object.assign({cz: s * .8}, po)));
    o.acc.push(plateG([[-2.1, .6], [-2.1, 1.02], [-2.26, 1.24], [-2.64, 1.24], [-2.64, .7], [-2.48, .58]], .025, s * .95));
    o.carbon.push(plateG([[-1.98, .62], [-2.06, .62], [-2.36, 1.09], [-2.3, 1.1], [-2.16, .96]], .03, s * .28));
    o.paint.push(boxG3(.1, .07, .16, .6, .74, s * .93)); o.carbon.push(boxG3(.04, .12, .03, .6, .66, s * .86));
    o.lf.push(boxG3(.05, .04, .2, 2.29, .46, s * .79), boxG3(.03, .015, .3, 2.405, .28, s * .62));
  }
  o.carbon.push(plateG([[-2.18, 1.095], [-2.22, 1.118], [-2.3, 1.128], [-2.42, 1.126], [-2.52, 1.133], [-2.52, 1.118], [-2.42, 1.1], [-2.3, 1.088], [-2.22, 1.085]], 1.88));
  o.carbon.push(plateG([[-2.44, 1.15], [-2.49, 1.165], [-2.58, 1.2], [-2.585, 1.188], [-2.5, 1.148]], 1.88));
  o.carbon.push(boxG3(.3, .02, 1.84, 2.38, .07, 0), boxG3(.24, .15, 1.3, -2.36, .14, 0), boxG3(.24, .14, .02, -2.4, .15, .32), boxG3(.24, .14, .02, -2.4, .15, -.32));
  o.lr.push(boxG3(.025, .03, 1.9, -2.5, .5, 0), boxG3(.03, .07, .1, -2.5, .33, 0));
  wheelsG(o, [1.55], .8, .355, .3); wheelsG(o, [-1.58], .8, .36, .34);
  o.plates = platesG([[-.05, .32, 1.008, .44, .28], [-.05, .32, -1.008, .44, .28, 'l'], [-1.7, .92, .028, .44, .27], [-1.7, .92, -.028, .44, .27, 'l'], [-.32, 1.064, 0, .32, .24, 'top']]);
  return o;
}
function gtGeo(){
  const o = {paint: [], acc: [], carbon: [], glass: [], tyre: [], rim: [], nut: [], lf: [], lr: [], plates: []};
  const mid = [[2.37, .84, .17, .45], [2.3, .95, .13, .56], [2.12, 1, .12, .63], [1.9, 1.05, .26, .69], [1.66, 1.08, .42, .73], [1.42, 1.08, .46, .75], [1.18, 1.08, .42, .77], [.96, 1.04, .26, .79], [.76, 1, .11, .81], [0, .99, .11, .86], [-.76, 1, .11, .88], [-.96, 1.04, .27, .9], [-1.18, 1.09, .43, .92], [-1.42, 1.1, .47, .93], [-1.66, 1.09, .43, .93], [-1.9, 1.05, .28, .93], [-2.12, 1, .15, .91], [-2.3, .95, .16, .86], [-2.37, .86, .2, .78]], mo = {n: 5, nT: 3.6, nB: 8, yb: .5, taper: .1};
  o.paint.push(loftG(mid, mo));
  for (const s of [1, -1]){
    o.acc.push(plateG([[-1.92, 1.1], [-1.92, 1.3], [-2.02, 1.36], [-2.38, 1.36], [-2.38, 1.12]], .025, s * .9));
    o.carbon.push(plateG([[-1.95, .9], [-2.05, .9], [-2.16, 1.23], [-2.08, 1.23]], .03, s * .42));
    o.paint.push(boxG3(.12, .08, .16, .5, .98, s * 1)); o.carbon.push(boxG3(.05, .1, .05, .5, .91, s * .94));
    o.lf.push(boxG3(.06, .07, .26, 2.28, .53, s * .74));
    o.lr.push(boxG3(.03, .06, .34, -2.36, .74, s * .7));
  }
  const cab = [[.64, .7, .82, .88], [.3, .68, .83, 1.04], [0, .66, .84, 1.14], [-.5, .64, .86, 1.2], [-1, .62, .88, 1.15], [-1.4, .6, .9, 1.04], [-1.78, .54, .91, .95]], co = {n: 3, nT: 2.6, nB: 6, taper: .22, yb: .3};
  o.paint.push(loftG(cab, co));
  o.glass.push(loftG(cab.slice(0, 3), Object.assign({j0: 7, j1: 17, grow: 1.01}, co)));
  o.glass.push(loftG(cab.slice(2, 5), Object.assign({j0: 6, j1: 9, grow: 1.01}, co)), loftG(cab.slice(2, 5), Object.assign({j0: 15, j1: 18, grow: 1.01}, co)));
  o.glass.push(loftG(cab.slice(4), Object.assign({j0: 8, j1: 16, grow: 1.01}, co)));
  o.acc.push(loftG(mid.slice(0, 9), Object.assign({j0: 11, j1: 13, grow: 1.008}, mo)), loftG(cab.slice(1, 6), Object.assign({j0: 11, j1: 13, grow: 1.014}, co)), loftG(mid.slice(14), Object.assign({j0: 11, j1: 13, grow: 1.008}, mo)));
  o.carbon.push(plateG([[-1.98, 1.235], [-2.02, 1.255], [-2.1, 1.265], [-2.2, 1.262], [-2.28, 1.27], [-2.28, 1.256], [-2.2, 1.242], [-2.1, 1.228], [-2.02, 1.226]], 1.78));
  o.carbon.push(plateG([[-2.2, 1.285], [-2.25, 1.3], [-2.33, 1.33], [-2.335, 1.318], [-2.26, 1.282]], 1.78));
  o.carbon.push(boxG3(.3, .025, 2, 2.3, .07, 0), boxG3(.02, .13, .86, 2.375, .3, 0), boxG3(.22, .16, 1.4, -2.33, .14, 0), boxG3(.22, .14, .02, -2.37, .15, .38), boxG3(.22, .14, .02, -2.37, .15, -.38), boxG3(.9, .3, 1.2, 1.42, .47, 0), boxG3(.9, .3, 1.2, -1.42, .5, 0));
  wheelsG(o, [1.42], .84, .345, .31); wheelsG(o, [-1.42], .84, .35, .33);
  o.plates = platesG([[-.05, .5, 1.0, .5, .34], [-.05, .5, -1.0, .5, .34, 'l'], [-.55, 1.226, 0, .4, .3, 'top']]);
  return o;
}
function carGeo(sh){
  if (CGEO[sh]) return CGEO[sh];
  const src = sh === 'gt' ? gtGeo() : protoGeo(), g = {};
  for (const k in src) if (src[k].length){ g[k] = mergeGeo(src[k]); SHARED.add(g[k]); }
  return (CGEO[sh] = g);
}
function rrect(x, a, b, w, h, r){ x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
const ctex = (cv, an) => { const t = new THREE.CanvasTexture(cv); t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = an || 1; return t; };
function plateTex(num, col){
  const cv = D.createElement('canvas'); cv.width = 256; cv.height = 176; const x = cv.getContext('2d');
  rrect(x, 4, 4, 248, 168, 28); x.fillStyle = col; x.fill();
  x.lineWidth = 9; x.strokeStyle = '#fff'; rrect(x, 16, 16, 224, 144, 18); x.stroke();
  x.fillStyle = '#fff'; x.font = '800 ' + (num.length > 2 ? 92 : 116) + 'px Inter, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(num, 128, 94);
  return ctex(cv, 4);
}
function labTex(num, name, col, hi){
  const cv = D.createElement('canvas'); cv.width = 512; cv.height = 112; const x = cv.getContext('2d');
  rrect(x, 4, 8, 504, 96, 28); x.fillStyle = hi ? 'rgba(255,255,255,.97)' : 'rgba(0,0,0,.84)'; x.fill();
  rrect(x, 14, 18, 116, 76, 18); x.fillStyle = col; x.fill();
  x.fillStyle = '#fff'; x.font = '800 ' + (num.length > 2 ? 42 : 50) + 'px Inter, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(num, 72, 58);
  x.textAlign = 'left'; x.fillStyle = hi ? '#000' : '#fff'; x.font = '700 44px Inter, Arial, sans-serif'; x.fillText(name, 146, 58, 350);
  return ctex(cv);
}
function pinTex(num, col, hi, tm){
  const cv = D.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d');
  x.beginPath(); x.arc(64, 64, 54, 0, Math.PI * 2); x.fillStyle = hi ? '#fff' : col; x.fill();
  x.lineWidth = 9; x.strokeStyle = hi ? '#000' : tm ? '#fff' : 'rgba(0,0,0,.55)'; x.stroke();
  x.fillStyle = hi ? '#000' : '#fff'; x.font = '800 ' + (num.length > 2 ? 44 : 56) + 'px Inter, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(num, 64, 68);
  return ctex(cv);
}
// colori di carrozzeria: la squadra bianca e rossa, gli altri da una tavolozza fissa
const LIV = [['#1F4FD1', '#F2F4F7'], ['#C8102E', '#15171B'], ['#15171B', '#FFD60A'], ['#0E7C4A', '#F2F4F7'], ['#F28C28', '#15171B'], ['#6D28D9', '#F2F4F7'], ['#0891B2', '#15171B'], ['#C9CED6', '#C8102E'], ['#FFD60A', '#1F4FD1'], ['#2B2F36', '#30D158'], ['#9B111E', '#F2F4F7'], ['#0B2545', '#64D2FF']];
const livOf = c => c.team ? {m: '#E4E7EC', a: '#D3261C'} : (q => ({m: q[0], a: q[1]}))(LIV[hstr(c.model + '#' + c.num) % LIV.length]);
const LBS = .05, PNS = .062;
let BLOBG = null;
function carObj(cls, liv, num, name, hi, tm){
  const C = CLS[cls], gg = carGeo(C.sh === 'gt' ? 'gt' : 'proto'), M = mats(), g = new THREE.Group();
  const mk = (geo, mat, cs) => { if (!geo) return null; const m = new THREE.Mesh(geo, mat); if (cs){ m.castShadow = true; m.receiveShadow = true; } g.add(m); return m; };
  mk(gg.paint, paintMat(liv.m), 1); mk(gg.acc, paintMat(liv.a), 1); mk(gg.carbon, M.carbon, 1); mk(gg.glass, M.glassC); mk(gg.tyre, M.tyreC, 1); mk(gg.rim, M.rimC); mk(gg.nut, M.nutC); mk(gg.lf, M.lf); mk(gg.lr, M.lr);
  const pl = mk(gg.plates, new THREE.MeshStandardMaterial({map: plateTex(String(num), C.col), roughness: .45, metalness: 0})); if (pl) pl.userData.own = true;
  if (!BLOBG){ BLOBG = new THREE.PlaneGeometry(5.6, 2.5).rotateX(-Math.PI / 2).translate(0, .06, 0); SHARED.add(BLOBG); }
  const bl = new THREE.Mesh(BLOBG, M.blob); bl.renderOrder = 1; g.add(bl);
  if (cls === 'P3') g.scale.setScalar(.94); else if (cls === 'P2') g.scale.setScalar(.98);
  const sprite = (map, sx, sy, y, ro) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({map, depthTest: false, depthWrite: false, transparent: true, sizeAttenuation: false})); s.userData = {own: true, sx, sy}; s.center.set(.5, 0); s.position.y = y; s.renderOrder = ro; s.scale.set(sx, sy, 1); g.add(s); return s; };
  g.userData.lab = sprite(labTex(String(num), name, C.col, hi), LBS * 512 / 112, LBS, 2.15, 10);
  g.userData.pin = sprite(pinTex(String(num), C.col, hi, tm), PNS, PNS, 1.7, 11);
  g.userData.lab.visible = prefs.names; g.userData.pin.visible = false;
  return g;
}
function relabel(c){ const sp = c.m3 && c.m3.userData.lab; if (!sp) return; sp.material.map.dispose(); sp.material.map = labTex(String(c.num), c.drv, CLS[c.cls].col, c.you); sp.material.needsUpdate = true; c.relabel = false; }
// riflessi: un piccolo cielo con il sole, filtrato una volta sola
function makeEnv(rd){
  const sc = new THREE.Scene(), g = new THREE.SphereGeometry(50, 32, 16), p = g.attributes.position, cols = [], top = new THREE.Color(0x3f78c0), hor = new THREE.Color(0xdde7f1), gnd = new THREE.Color(0x46523a), c = new THREE.Color();
  for (let k = 0; k < p.count; k++){ const y = p.getY(k) / 50; c.copy(hor).lerp(y > 0 ? top : gnd, y > 0 ? Math.pow(y, .5) : Math.min(1, -y * 3)); cols.push(c.r, c.g, c.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  sc.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({vertexColors: true, side: THREE.BackSide})));
  const sun = new THREE.Mesh(new THREE.SphereGeometry(3.5, 16, 8), new THREE.MeshBasicMaterial({color: new THREE.Color(12, 11, 9.5)})); sun.position.set(24, 34, 18); sc.add(sun);
  const bar = new THREE.Mesh(new THREE.PlaneGeometry(46, 5), new THREE.MeshBasicMaterial({color: new THREE.Color(2.4, 2.4, 2.5), side: THREE.DoubleSide})); bar.position.set(0, 42, -8); bar.rotation.x = Math.PI / 2; sc.add(bar);
  const pm = new THREE.PMREMGenerator(rd), t = pm.fromScene(sc, .02, .1, 200).texture; pm.dispose(); g.dispose();
  return t;
}
function paintMat(col){ const M = mats(); return M.paint[col] || (M.paint[col] = new THREE.MeshPhysicalMaterial({color: new THREE.Color(col), metalness: .1, roughness: .42, clearcoat: .7, clearcoatRoughness: .12, envMapIntensity: .5})); }
function blobTex(){ const cv = D.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d'), gr = x.createRadialGradient(64, 64, 6, 64, 64, 63); gr.addColorStop(0, 'rgba(0,0,0,.62)'); gr.addColorStop(.55, 'rgba(0,0,0,.34)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(cv); }
// vicino: nome del pilota; lontano: tondo col numero, così le auto si vedono anche dalla vista della pista
function updMarks(){
  const G = G3; if (!G || !G.grp) return;
  const cp = G.cam.position, far = G.mode === 'pista', kf = 2 * Math.tan(G.cam.fov * Math.PI / 360), list = G.cmp.on ? G.cmp.gh : R.cars.map(c => c.m3);
  const maxD = far ? 1e9 : G.mode === 'libera' || G.mode === 'alto' ? 2500 : 420;
  for (const m of list){ if (!m || !m.visible) continue; const u = m.userData, d = Math.max(1, m.position.distanceTo(cp)), pin = far || 5 / (d * kf) < .06, near = d < maxD; u.pin.visible = pin && near; u.lab.visible = prefs.names && !pin && near; }
}
