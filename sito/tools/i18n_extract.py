import re, sys, json, collections
sys.path.insert(0, sys.argv[1] + '/tools')
from i18n_lib import tokens, unq, segs
from html.parser import HTMLParser
base = sys.argv[1]
src = open(base + '/app.js', encoding='utf-8').read()
tk = tokens(src)
IT = re.compile(r'[A-Za-zÀ-ÿ]')
cand = collections.OrderedDict(); keys = collections.Counter(); tpl = []
sig = [t for t in tk]
for k, t in enumerate(sig):
    if t[0] == 'tpl' and IT.search(t[3]): tpl.append(t[3][:80])
    if t[0] != 'str': continue
    s, q = unq(t[3]); pv = sig[k - 1][3] if k else ''; nx = sig[k + 1][3] if k + 1 < len(sig) else ''
    if nx == ':' and pv in ('{', ','): keys[s] += 1; continue
    if pv in ('===', '!==', '==', '!=', 'case') or nx in ('===', '!==', '==', '!='): keys[s] += 1; continue
    for g in segs(s):
        if not IT.search(g): continue
        cand.setdefault(g, 0); cand[g] += 1
# testi della pagina
class H(HTMLParser):
    def __init__(s): super().__init__(); s.skip = 0; s.out = collections.OrderedDict()
    def handle_starttag(s, tag, attrs):
        if tag in ('style', 'script'): s.skip += 1
        for a, v in attrs:
            if a in ('aria-label', 'title', 'placeholder', 'alt') and v and IT.search(v): s.out.setdefault(v.strip(), 0)
    def handle_endtag(s, tag):
        if tag in ('style', 'script'): s.skip -= 1
    def handle_data(s, d):
        if s.skip: return
        d = ' '.join(d.split())
        if d and IT.search(d): s.out.setdefault(d, 0)
h = H(); h.feed(open(base + '/template.html', encoding='utf-8').read())
json.dump({'app': list(cand.keys()), 'page': list(h.out.keys()), 'tpl': tpl}, open(base + '/i18n/cand.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print('app', len(cand), 'page', len(h.out), 'tpl', len(tpl), 'chars', sum(len(x) for x in cand) + sum(len(x) for x in h.out))
