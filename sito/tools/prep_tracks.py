import json, math, sys
src = sys.argv[1]; out = sys.argv[2]
T = [  # id, file, expected direction (cw/ccw)
 ('spa','be-1925','cw'),('monza','it-1922','cw'),('portimao','pt-2008','cw'),('bahrain','bh-2002','cw'),
 ('imola','it-1953','ccw'),('cota','us-2012','ccw'),('interlagos','br-1940','ccw'),('lusail','qa-2004','cw'),
 ('silverstone','gb-1948','cw'),('paulricard','fr-1969','cw'),('barcellona','es-1991','cw'),('watkins','us-1956','cw')]
res = {}
for tid, f, want in T:
    d = json.load(open(f"{src}/{f}.geojson"))
    ft = d['features'][0]; g = ft['geometry']; p = ft['properties']
    c = g['coordinates']
    if g['type'] == 'MultiLineString': c = [q for part in c for q in part]
    if abs(c[0][0]-c[-1][0]) < 1e-7 and abs(c[0][1]-c[-1][1]) < 1e-7: c = c[:-1]
    lat0 = sum(q[1] for q in c)/len(c); lon0 = sum(q[0] for q in c)/len(c)
    k = math.cos(math.radians(lat0))
    P = [((q[0]-lon0)*k*111320.0, (q[1]-lat0)*110574.0) for q in c]   # x east, y north
    A = 0.5*sum(P[i][0]*P[(i+1)%len(P)][1]-P[(i+1)%len(P)][0]*P[i][1] for i in range(len(P)))
    orient = 'ccw' if A > 0 else 'cw'
    if orient != want: P = [P[0]] + P[1:][::-1]
    L = sum(math.dist(P[i], P[(i+1)%len(P)]) for i in range(len(P)))
    # heading change over first/last 150 m to judge if start is on a straight
    def turn(i0, sgn):
        acc = 0; i = i0; ang = 0; prev = None
        while acc < 150:
            j = (i+sgn) % len(P); a = math.atan2(P[j][1]-P[i][1], P[j][0]-P[i][0])
            if prev is not None: ang += abs((a-prev+math.pi) % (2*math.pi) - math.pi)
            prev = a; acc += math.dist(P[i], P[j]); i = j
        return round(math.degrees(ang))
    flat = []
    for x, y in P: flat += [round(x, 1), round(-y, 1)]   # z = -north
    res[tid] = {'n': p.get('Name'), 'len': p.get('length'), 'geo': round(L), 'pts': flat}
    print(tid, len(P), 'official', p.get('length'), 'geo', round(L), 'orient', orient, '->', want, 'turn+150', turn(0, 1), 'turn-150', turn(0, -1))
json.dump(res, open(out, 'w'), separators=(',', ':'))
print('bytes', len(open(out).read()))
