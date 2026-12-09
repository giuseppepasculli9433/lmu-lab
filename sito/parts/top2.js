// sagome viste dall'alto prese dai modelli 3D: stessa forma e stessi colori dell'auto usata (x in avanti, z di lato, in metri)
const TOPS = {
  hy: {tub: [[2.52, .2], [2.44, .42], [2.25, .56], [1.95, .56], [1.55, .54], [1.15, .56], [.75, .62], [.25, .68], [-.55, .7], [-1.15, .66], [-1.75, .6], [-2.2, .58], [-2.47, .54]],
    ff: [[2.44, .2], [2.3, .27], [2.05, .3], [1.55, .31], [1.1, .3], [.8, .26], [.55, .2]], fz: .76, rf: [[-.62, .2], [-.9, .28], [-1.25, .31], [-1.58, .32], [-2, .31], [-2.3, .28], [-2.48, .24]], rz: .8,
    cab: [[.98, .18], [.72, .4], [.42, .48], [.05, .5], [-.35, .48], [-.75, .42], [-1.1, .3], [-1.42, .14]], gl: [0, 4], wf: [1.55, .8, .355, .3], wr: [-1.58, .8, .36, .34], wing: [-2.18, -2.52, .94], ep: [-2.1, -2.64, .95], fin: [-.55, -2.4], num: -.32, str: [2.5, .25]},
  lmp: {tub: [[2.55, .18], [2.46, .36], [2.25, .48], [1.95, .5], [1.55, .5], [1.15, .54], [.75, .6], [.25, .66], [-.55, .68], [-1.15, .64], [-1.75, .58], [-2.2, .56], [-2.47, .52]],
    ff: [[2.46, .22], [2.3, .29], [2.02, .31], [1.55, .31], [1.1, .29], [.8, .24], [.55, .2]], fz: .76, rf: [[-.62, .2], [-.9, .28], [-1.25, .31], [-1.58, .32], [-2, .31], [-2.3, .28], [-2.48, .24]], rz: .8,
    cab: [[1.02, .2], [.75, .43], [.42, .5], [.05, .52], [-.35, .5], [-.75, .43], [-1.1, .3], [-1.42, .14]], gl: [0, 4], wf: [1.55, .8, .355, .3], wr: [-1.58, .8, .36, .34], wing: [-2.18, -2.52, .94], ep: [-2.1, -2.64, .95], fin: [-.55, -2.4], num: -.32, str: [2.52, .25]},
  gt: {tub: [[2.37, .84], [2.3, .95], [2.12, 1], [1.9, 1.05], [1.66, 1.08], [1.42, 1.08], [1.18, 1.08], [.96, 1.04], [.76, 1], [0, .99], [-.76, 1], [-.96, 1.04], [-1.18, 1.09], [-1.42, 1.1], [-1.66, 1.09], [-1.9, 1.05], [-2.12, 1], [-2.3, .95], [-2.37, .86]],
    cab: [[.64, .7], [.3, .68], [0, .66], [-.5, .64], [-1, .62], [-1.4, .6], [-1.78, .54]], gl: [0, 2], rgl: [4, 6], wf: [1.42, .84, .345, .31], wr: [-1.42, .84, .35, .33], wing: [-1.98, -2.33, .89], ep: [-1.92, -2.38, .9], num: -.55, str: [2.3, -2.3], mir: .5}
};
const TOPK = cls => CLS[cls].sh === 'gt' ? 'gt' : cls === 'HY' ? 'hy' : 'lmp';
// curva morbida chiusa che passa per i punti (Catmull-Rom)
function smoothP(pts){
  const n = pts.length, f = v => v.toFixed(1); let d = 'M' + f(pts[0][0]) + ' ' + f(pts[0][1]);
  for (let i = 0; i < n; i++){ const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n]; d += 'C' + f(p1[0] + (p2[0] - p0[0]) / 6) + ' ' + f(p1[1] + (p2[1] - p0[1]) / 6) + ' ' + f(p2[0] - (p3[0] - p1[0]) / 6) + ' ' + f(p2[1] - (p3[1] - p1[1]) / 6) + ' ' + f(p2[0]) + ' ' + f(p2[1]); }
  return d + 'Z';
}
// contorno di un pezzo: lato destro dal muso alla coda, poi il sinistro a ritroso
const outl = (sec, cz, S, sc, kw) => { const r = sec.map(q => [(cz + q[1] * (kw || 1)) * S * sc, -q[0] * S * sc]), l = sec.slice().reverse().map(q => [(cz - q[1] * (kw || 1)) * S * sc, -q[0] * S * sc]); return smoothP(r.concat(l)); };
function topSvg(cls, num, plain, liv, model){
  const G = TOPS[TOPK(cls)], S = 100, sc = cls === 'P3' ? .94 : cls === 'P2' ? .98 : 1, id = 'tv' + (++UID), col = CLS[cls].col, gt = !G.ff;
  const L = liv || {m: '#3A3D44', a: '#2E3036'}, st = L.s || L.a, f = v => v.toFixed(1);
  const xs = G.tub.map(q => q[0]), xF = Math.max(...xs) * S * sc, xR = Math.min(...xs, G.ep[1]) * S * sc;
  const zMax = Math.max(...G.tub.map(q => q[1]), G.ff ? G.fz + Math.max(...G.ff.map(q => q[1])) : 0, G.rf ? G.rz + Math.max(...G.rf.map(q => q[1])) : 0, G.ep[2]) * S * sc;
  const hw = zMax, hl = Math.max(xF, -xR), tw = 30;
  let parts = outl(G.tub, 0, S, sc);
  const fend = [];
  if (G.ff) for (const s of [1, -1]){ fend.push(outl(G.ff, s * G.fz, S, sc), outl(G.rf, s * G.rz, S, sc)); }
  const clip = '<path d="' + parts + '"/>' + fend.map(d => '<path d="' + d + '"/>').join('');
  // gomme fuori dalla sagoma, con le tre fasce di temperatura
  let ty = '';
  [G.wf, G.wf, G.wr, G.wr].forEach((w, k) => {
    const left = k % 2 === 0, cy = -w[0] * S * sc, tyl = w[2] * 2 * S * sc * .92, x0 = left ? -hw - 8 - tw : hw + 8, y0 = cy - tyl / 2;
    ty += '<rect x="' + f(left ? -hw - 9 : hw - 1) + '" y="' + f(cy - 4) + '" width="10" height="8" fill="#45484F"/><clipPath id="' + id + 't' + k + '"><rect x="' + f(x0) + '" y="' + f(y0) + '" width="' + tw + '" height="' + f(tyl) + '" rx="7"/></clipPath><g clip-path="url(#' + id + 't' + k + ')">';
    for (let q = 0; q < 3; q++) ty += '<rect data-t="' + k + '" data-s="' + (left ? q : 2 - q) + '" x="' + f(x0 + q * tw / 3) + '" y="' + f(y0) + '" width="' + f(tw / 3 + .6) + '" height="' + f(tyl) + '" fill="#2A2C31"/>';
    ty += '</g><rect class="tyo" data-to="' + k + '" x="' + f(x0) + '" y="' + f(y0) + '" width="' + tw + '" height="' + f(tyl) + '" rx="7"/>';
  });
  // carrozzeria con i colori della livrea
  let body = '<path d="' + parts + '" fill="' + L.m + '"/>';
  if (G.str){ const a = -G.str[0] * S * sc, b = -G.str[1] * S * sc; body += '<rect x="-7" y="' + f(a) + '" width="14" height="' + f(b - a) + '" rx="4" fill="' + st + '"/>'; }
  body += fend.map(d => '<path d="' + d + '" fill="' + L.a + '" stroke="rgba(0,0,0,.35)" stroke-width="1.5"/>').join('');
  if (gt && G.mir) for (const s of [1, -1]) body += '<rect x="' + f(s > 0 ? hw - 4 : -hw - 8) + '" y="' + f(-G.mir * S * sc - 6) + '" width="12" height="12" rx="3" fill="' + L.m + '" stroke="rgba(0,0,0,.4)"/>';
  body += '<path d="' + outl(G.cab, 0, S, sc) + '" fill="' + L.m + '" stroke="rgba(0,0,0,.35)" stroke-width="1.5"/>';
  const gl = (a, b, k) => '<path class="gls" d="' + outl(G.cab.slice(a, b + 1), 0, S, sc, k) + '"/>';
  body += gl(G.gl[0], G.gl[1], .86) + (G.rgl ? gl(G.rgl[0], G.rgl[1], .8) : '');
  if (G.fin) body += '<line class="fin" x1="0" y1="' + f(-G.fin[0] * S * sc) + '" x2="0" y2="' + f(-G.fin[1] * S * sc) + '"/>';
  // ombra ai lati per dare volume
  const shade = '<rect x="' + f(-hw - 2) + '" y="' + f(-hl - 2) + '" width="' + f(2 * hw + 4) + '" height="' + f(2 * hl + 4) + '" fill="url(#' + id + 'g)"/>';
  // ala posteriore e paratie
  const wy0 = -G.wing[0] * S * sc, wy1 = -G.wing[1] * S * sc, ww = G.wing[2] * S * sc, ey0 = -G.ep[0] * S * sc, ey1 = -G.ep[1] * S * sc, ex = G.ep[2] * S * sc;
  const wing = '<rect x="' + f(-ex - 3) + '" y="' + f(ey0) + '" width="6" height="' + f(ey1 - ey0) + '" rx="2" fill="' + st + '"/><rect x="' + f(ex - 3) + '" y="' + f(ey0) + '" width="6" height="' + f(ey1 - ey0) + '" rx="2" fill="' + st + '"/><rect data-w x="' + f(-ww) + '" y="' + f(wy0) + '" width="' + f(2 * ww) + '" height="' + f(wy1 - wy0) + '" rx="4" fill="#45484F"/>';
  const xa = -hw / 3, xb = hw / 3, ya = -hl / 3, yb = hl / 3, X0 = -hw - 30, X1 = hw + 30, Y0 = -hl - 30, Y1 = hl + 30;
  const Z = [[xa, Y0, xb, ya], [X0, Y0, xa, ya], [X0, ya, xa, yb], [X0, yb, xa, Y1], [xa, yb, xb, Y1], [xb, yb, X1, Y1], [xb, ya, X1, yb], [xb, Y0, X1, ya]];
  const nb = -G.num * S * sc;
  return '<svg class="tv" data-hw="' + f(hw) + '" data-hl="' + f(hl) + '" viewBox="' + f(-hw - 48) + ' ' + f(-hl - 14) + ' ' + f(2 * hw + 96) + ' ' + f(2 * hl + 28) + '" role="img" aria-label="Vista dall\'alto: ' + esc(model || CLS[cls].n) + '"><defs><clipPath id="' + id + '">' + clip + '</clipPath><linearGradient id="' + id + 'g" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".45"/><stop offset=".3" stop-color="#000" stop-opacity="0"/><stop offset=".7" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></linearGradient></defs>' + ty +
    body + '<g clip-path="url(#' + id + ')">' + shade +
    Z.map((z, k) => '<rect data-z="' + k + '" x="' + f(z[0]) + '" y="' + f(z[1]) + '" width="' + f(z[2] - z[0]) + '" height="' + f(z[3] - z[1]) + '" fill="transparent"/>').join('') +
    '<path class="gl2" d="M' + f(xa) + ' ' + f(Y0) + 'V' + f(Y1) + 'M' + f(xb) + ' ' + f(Y0) + 'V' + f(Y1) + 'M' + f(X0) + ' ' + f(ya) + 'H' + f(X1) + 'M' + f(X0) + ' ' + f(yb) + 'H' + f(X1) + '"/></g>' + wing +
    (plain ? '' : '<circle cx="0" cy="' + f(nb) + '" r="17" fill="#fff" stroke="' + col + '" stroke-width="3"/><text class="num" x="0" y="' + f(nb) + '">' + esc(num) + '</text>') +
    '<g class="imp" data-imp style="display:none"><circle r="9" fill="#FF453A"/><circle class="ring" r="9" fill="none" stroke="#FF453A" stroke-width="3"/></g></svg>';
}
