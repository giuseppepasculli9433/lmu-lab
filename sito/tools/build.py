import sys, json, base64, os
base = sys.argv[1]
t = open(base + '/template.html', encoding='utf-8').read()
app = open(base + '/app.js', encoding='utf-8').read()
trk = open(base + '/tools/tracks.json', encoding='utf-8').read()
assert '</script' not in app.lower() and '</script' not in trk.lower()
sys.path.insert(0, os.path.join(base, 'tools'))
import i18n_build
app, nstr = i18n_build.transform(app, t, base)
print('stringhe tradotte', nstr)
assert '</script' not in app.lower()
json.loads(trk)
# caratteri incorporati nella pagina (licenza OFL-1.1): niente dipendenze esterne per le scritte
FONTS = [('Barlow Condensed', 600, 'barlow-condensed-latin-600-normal'), ('Barlow Condensed', 700, 'barlow-condensed-latin-700-normal'),
         ('Inter', 400, 'inter-latin-400-normal'), ('Inter', 600, 'inter-latin-600-normal'), ('Inter', 700, 'inter-latin-700-normal'),
         ('JetBrains Mono', 400, 'jetbrains-mono-latin-400-normal'), ('JetBrains Mono', 700, 'jetbrains-mono-latin-700-normal')]
ff = ''
for fam, w, fn in FONTS:
    b64 = base64.b64encode(open(os.path.join(base, 'fonts', fn + '.woff2'), 'rb').read()).decode()
    ff += '@font-face{font-family:"%s";font-style:normal;font-weight:%d;font-display:swap;src:url(data:font/woff2;base64,%s) format("woff2")}\n' % (fam, w, b64)
assert '/*__FONTS__*/' in t
out = t.replace('/*__FONTS__*/', ff).replace('/*__TRACKS__*/', trk).replace('/*__APP__*/', app)
open(base + '/index.html', 'w', encoding='utf-8').write(out)
print('index.html', len(out.encode('utf-8')), 'bytes')
