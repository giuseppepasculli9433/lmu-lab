// ---------- fantasma del giro migliore: un'auto trasparente che rifà il giro migliore mentre il pilota gira ----------
// Si sa dove sarebbe il pilota se ripetesse il giro migliore: tempo nel giro (dai campioni) -> punto della traccia di quel giro.
function lapStartAdd(t){
  const a = RL.lapStarts; if (!(t > 0)) return;
  for (const x of a) if (Math.abs(x - t) < 2) return;
  a.push(t); a.sort((x, y) => x - y); if (a.length > 30) a.shift();
}
// tempo nel giro nel punto mostrato adesso (con lo stesso ritardo della riproduzione); null se non si sa
function ghostT(){
  const a = smpAt(performance.now() - RL.delay); if (!a || !(a.gt === a.gt)) return null;
  let st = null; for (const x of RL.lapStarts) if (x <= a.gt + .05) st = x;
  return st == null ? null : a.gt - st;
}
function ghostPos(){
  if (!prefs.ghost || !R || R.you.pit || RL.s && RL.s.inPits) return null;
  const ref = refLap(); if (!ref) return null;
  const P = lapProf(ref, null); if (!P) return null;
  const t = ghostT(); if (t == null || t < .5 || t > P.T) return null;
  const N = R.T.N; let lo = 0, hi = N; while (hi - lo > 1){ const m = (lo + hi) >> 1; if (P.t[m] <= t) lo = m; else hi = m; }
  const f = clamp((t - P.t[lo]) / Math.max(1e-6, P.t[lo + 1] - P.t[lo]), 0, 1), i = lo % N, j = (lo + 1) % N, k2 = (lo + 2) % N;
  return {x: P.X[i] + (P.X[j] - P.X[i]) * f, z: P.Z[i] + (P.Z[j] - P.Z[i]) * f, h: Math.atan2(-(P.Z[k2] - P.Z[i]), P.X[k2] - P.X[i]), fi: lo + f, lap: ref};
}
// nel 3D: un'auto chiara e trasparente, senza ombra
function ghost3D(){
  const G = G3; if (!G || !G.grp) return;
  const p = G.cmp.on ? null : ghostPos();
  if (!p){ if (G.ghost) G.ghost.visible = false; return; }
  if (!G.ghost || G.ghost.parent !== G.grp){
    if (G.ghostM) G.ghostM.forEach(m => m.dispose());
    const g = carObj(R.you.cls, {m: '#E8F6FF', a: '#64D2FF'}, '★', '', false), ms = [];
    g.traverse(o => { if (o.isMesh){ o.castShadow = false; o.receiveShadow = false; o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = .3; o.material.depthWrite = false; ms.push(o.material); } });
    G.ghost = g; G.ghostM = ms; G.grp.add(g);
  }
  G.ghost.visible = true;
  G.ghost.position.set(p.x, 0, p.z); G.ghost.rotation.y = p.h;
}
// sulla mappa: un cerchio tratteggiato
function ghostMap(){
  const el = MP.gh; if (!el) return;
  const p = ghostPos();
  if (!p){ el.style.display = 'none'; return; }
  el.style.display = '';
  el.setAttribute('transform', 'translate(' + (p.x * MP.s + MP.ox).toFixed(1) + ',' + (p.z * MP.s + MP.oy).toFixed(1) + ')');
}
