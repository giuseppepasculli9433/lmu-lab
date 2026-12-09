const bxr = (w, h, d, x, y, z, rx, ry, rz) => { const g = new THREE.BoxGeometry(w, h, d); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); if (rx) g.rotateX(rx); return g.translate(x, y, z); };
function wheelsG(out, xs, z, r, w, spk){
  const pr = [[r - .13, -w / 2], [r - .03, -w / 2], [r - .006, -w / 2 + .03], [r, -w / 2 + .07], [r, w / 2 - .07], [r - .006, w / 2 - .03], [r - .03, w / 2], [r - .13, w / 2]].map(p => new THREE.Vector2(p[0], p[1]));
  const n = spk || 10, ri = r - .125, len = ri - .07;
  for (const x of xs) for (const s of [1, -1]){
    out.tyre.push(new THREE.LatheGeometry(pr, 28).rotateX(Math.PI / 2).translate(x, r, s * z));
    out.rim.push(new THREE.CylinderGeometry(ri, ri, w - .03, 24).rotateX(Math.PI / 2).translate(x, r, s * z));
    out.nut.push(new THREE.CylinderGeometry(.06, .06, w + .02, 10).rotateX(Math.PI / 2).translate(x, r, s * z));
    // razze sul lato esterno, ferme: la ruota non gira ma si legge come un cerchio vero
    const zf = s * (z + (w - .03) / 2 + .006);
    for (let k = 0; k < n; k++){ const a = k / n * Math.PI * 2, c = .065 + len / 2; out.spoke.push(bxr(len, .03, .014, x + Math.cos(a) * c, r + Math.sin(a) * c, zf, 0, 0, a)); }
    out.spoke.push(new THREE.TorusGeometry(ri - .012, .012, 6, 28).translate(x, r, zf));
  }
}
// prototipi: "hy" per le Hypercar, "lmp" per LMP2 e LMP3 (parafanghi più alti e fari grandi, come le LMP2 di oggi)
function protoGeo(kind){
  const lmp = kind === 'lmp', o = {paint: [], acc: [], str: [], roof: [], carbon: [], glass: [], tyre: [], rim: [], spoke: [], nut: [], lf: [], lr: [], plates: []};
  const tub = lmp ? [[2.55, .18, .1, .15], [2.46, .36, .08, .22], [2.25, .48, .07, .29], [1.95, .5, .07, .35], [1.55, .5, .07, .42], [1.15, .54, .07, .5], [.75, .6, .07, .57], [.25, .66, .07, .62], [-.55, .68, .07, .64], [-1.15, .64, .08, .66], [-1.75, .58, .11, .68], [-2.2, .56, .15, .64], [-2.47, .52, .21, .56]]
    : [[2.52, .2, .12, .17], [2.44, .42, .09, .24], [2.25, .56, .08, .3], [1.95, .56, .08, .35], [1.55, .54, .08, .41], [1.15, .56, .08, .49], [.75, .62, .08, .57], [.25, .68, .08, .62], [-.55, .7, .08, .64], [-1.15, .66, .09, .67], [-1.75, .6, .12, .68], [-2.2, .58, .16, .64], [-2.47, .54, .22, .56]], to = {n: 3, nT: 2.6, nB: 6};
  o.paint.push(loftG(tub, to));
  o.paint.push(loftG([[1.2, .74, .07, .32], [1.04, .98, .07, .52], [.4, 1, .07, .6], [-.5, 1, .07, .6], [-1.06, .98, .07, .54], [-1.22, .74, .07, .36]], {n: 5, nT: 3, nB: 8, yb: .45}));
  const cab = lmp ? [[1.02, .2, .5, .56], [.75, .43, .52, .84], [.42, .5, .55, 1.0], [.05, .52, .58, 1.07], [-.35, .5, .6, 1.06], [-.75, .43, .62, .97], [-1.1, .3, .64, .83], [-1.42, .14, .66, .72]]
    : [[.98, .18, .5, .55], [.72, .4, .52, .8], [.42, .48, .55, .97], [.05, .5, .58, 1.06], [-.35, .48, .6, 1.05], [-.75, .42, .62, .96], [-1.1, .3, .64, .82], [-1.42, .14, .66, .71]], co = {n: 2.4, nT: 2.2, nB: 4};
  o.paint.push(loftG(cab, co));
  o.glass.push(loftG(cab.slice(0, 4), Object.assign({j0: 4, j1: 20, grow: 1.01}, co)));
  o.glass.push(loftG(cab.slice(3, 5), Object.assign({j0: 7, j1: 9, grow: 1.01}, co)), loftG(cab.slice(3, 5), Object.assign({j0: 15, j1: 17, grow: 1.01}, co)));
  o.str.push(loftG(tub.slice(0, 8), Object.assign({j0: 11, j1: 13, grow: 1.008}, to)));
  // presa d'aria sul tetto e antenne (il tetto si nasconde nella vista dal pilota)
  o.roof.push(loftG([[.32, .05, 1.0, 1.04], [.18, .1, 1.0, 1.11], [-.1, .11, 1.0, 1.12], [-.32, .08, 1.0, 1.08]], {n: 4, nT: 3, nB: 6}));
  o.roof.push(boxG3(.012, .1, .1, .19, 1.075, 0));
  o.carbon.push(bxr(.008, .34, .008, -.62, 1.15, .06, 0, 0, .25)); if (lmp) o.carbon.push(bxr(.008, .26, .008, -.7, 1.12, -.08, 0, 0, .3));
  // pinna: più alta sulle LMP2
  o.paint.push(plateG(lmp ? [[-.55, 1.04], [-2.25, 1.15], [-2.4, 1.11], [-2.4, .62], [-1, .62]] : [[-.55, 1.02], [-2.25, 1.1], [-2.4, 1.06], [-2.4, .62], [-1, .62]], .03));
  const po = {n: 3.6, nT: 3, nB: 5, yb: .42};
  for (const s of [1, -1]){
    o.acc.push(loftG(lmp ? [[2.46, .22, .22, .4], [2.3, .29, .21, .6], [2.02, .31, .25, .72], [1.55, .31, .32, .77], [1.1, .29, .35, .71], [.8, .24, .3, .62], [.55, .2, .2, .58]]
      : [[2.44, .2, .22, .34], [2.3, .27, .21, .52], [2.05, .3, .26, .66], [1.55, .31, .34, .74], [1.1, .3, .36, .7], [.8, .26, .3, .62], [.55, .2, .2, .58]], Object.assign({cz: s * .76}, po)));
    o.acc.push(loftG([[-.62, .2, .2, .58], [-.9, .28, .3, .68], [-1.25, .31, .36, .78], [-1.58, .32, .36, .8], [-2, .31, .33, .75], [-2.3, .28, .32, .66], [-2.48, .24, .34, .56]], Object.assign({cz: s * .8}, po)));
    o.str.push(plateG([[-2.1, .6], [-2.1, 1.02], [-2.26, 1.24], [-2.64, 1.24], [-2.64, .7], [-2.48, .58]], .025, s * .95));
    o.carbon.push(plateG([[-1.98, .62], [-2.06, .62], [-2.36, 1.09], [-2.3, 1.1], [-2.16, .96]], .03, s * .28));
    // prese d'aria sulle pance e feritoie sopra i parafanghi
    o.carbon.push(boxG3(.05, .2, .2, .98, .34, s * .94));
    for (let k = 0; k < 5; k++){ o.carbon.push(bxr(.026, .012, .3, 1.42 - k * .075, (lmp ? .765 : .735) - k * .006, s * .76)); o.carbon.push(bxr(.026, .012, .3, -1.42 - k * .075, .79 - k * .004, s * .8)); }
    // alette anteriori: una sulle Hypercar, due sulle LMP2
    o.carbon.push(bxr(.24, .012, .17, 2.28, .36, s * .97, 0, 0, -.18));
    if (lmp) o.carbon.push(bxr(.2, .012, .14, 2.2, .47, s * .98, 0, 0, -.22));
    // specchietti: sulle LMP2 su un braccio sopra il parafango
    if (lmp){ o.paint.push(boxG3(.1, .07, .17, .74, .88, s * .82)); o.carbon.push(bxr(.03, .16, .025, .76, .79, s * .8, 0, 0, .3)); }
    else { o.paint.push(boxG3(.1, .07, .16, .6, .74, s * .93)); o.carbon.push(boxG3(.04, .12, .03, .6, .66, s * .86)); }
    // fari
    if (lmp){ o.glass.push(boxG3(.06, .16, .22, 2.27, .5, s * .78)); o.lf.push(boxG3(.02, .022, .2, 2.305, .57, s * .78), boxG3(.02, .05, .05, 2.305, .47, s * .72), boxG3(.02, .05, .05, 2.305, .47, s * .84)); }
    else o.lf.push(boxG3(.05, .04, .2, 2.29, .46, s * .79), boxG3(.03, .015, .3, 2.405, .28, s * .62));
  }
  o.carbon.push(plateG([[-2.18, 1.095], [-2.22, 1.118], [-2.3, 1.128], [-2.42, 1.126], [-2.52, 1.133], [-2.52, 1.118], [-2.42, 1.1], [-2.3, 1.088], [-2.22, 1.085]], 1.88));
  o.carbon.push(plateG([[-2.44, 1.15], [-2.49, 1.165], [-2.58, 1.2], [-2.585, 1.188], [-2.5, 1.148]], 1.88));
  o.carbon.push(boxG3(.3, .02, 1.84, 2.38, .07, 0), boxG3(.24, .15, 1.3, -2.36, .14, 0), boxG3(.24, .14, .02, -2.4, .15, .32), boxG3(.24, .14, .02, -2.4, .15, -.32));
  o.lr.push(boxG3(.025, .03, 1.9, -2.5, .5, 0), boxG3(.03, .07, .1, -2.5, .33, 0));
  wheelsG(o, [1.55], .8, .355, .3, lmp ? 12 : 10); wheelsG(o, [-1.58], .8, .36, .34, lmp ? 12 : 10);
  o.plates = platesG([[-.05, .32, 1.008, .44, .28], [-.05, .32, -1.008, .44, .28, 'l'], [-1.7, .92, .028, .44, .27], [-1.7, .92, -.028, .44, .27, 'l'], [-.32, 1.064, 0, .32, .24, 'top']]);
  return o;
}
