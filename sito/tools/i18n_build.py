import re, json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from i18n_lib import tokens, unq, enq, tr_str, segs
# parole minuscole sole che sono solo testo (le altre minuscole sono chiavi del codice e restano come sono)
WHITE = {'fine', 'sx', 'dx', 'sosta', 'soste', 'carburante', 'benzina', 'sinistra', 'destra', 'anteriore', 'posteriore', 'contatto', 'nessuna', 'integra', 'fermo', 'nuove', 'restano', 'staccata', 'circa', 'parziale', 'assoluta', 'puliti'}
BARE = re.compile(r'[a-z][a-z0-9_-]*')
def transform(app, page, base):
    D = json.load(open(os.path.join(base, 'i18n', 'en.json'), encoding='utf-8'))
    tk = tokens(app); out = []; last = 0; IT = []; EN = []; idx = {}
    for k, t in enumerate(tk):
        if t[0] != 'str': continue
        s, q = unq(t[3]); pv = tk[k - 1][3] if k else ''; nx = tk[k + 1][3] if k + 1 < len(tk) else ''
        if nx == ':' and pv in ('{', ','): continue
        if BARE.fullmatch(s) and q == "'" and s not in WHITE: continue
        en = tr_str(s, D)
        if en == s: continue
        if s not in idx: idx[s] = len(IT); IT.append(s); EN.append(en)
        out.append(app[last:t[1]]); out.append('L_[%d]' % idx[s]); last = t[2]
    out.append(app[last:])
    src = ''.join(out)
    # testi fissi della pagina
    P = {}
    from html.parser import HTMLParser
    class H(HTMLParser):
        def __init__(s): super().__init__(); s.skip = 0
        def handle_starttag(s, tag, attrs):
            if tag in ('style', 'script'): s.skip += 1
            for a, v in attrs:
                if a in ('aria-label', 'title', 'placeholder', 'alt') and v:
                    kk = ' '.join(v.split())
                    if kk in D: P[kk] = D[kk]
        def handle_endtag(s, tag):
            if tag in ('style', 'script'): s.skip -= 1
        def handle_data(s, d):
            if s.skip: return
            kk = ' '.join(d.split())
            if kk in D: P[kk] = D[kk]
    H().feed(page)
    head = "const LANG = (() => { try { return localStorage.getItem('lmulab.lang') === 'en' ? 'en' : 'it'; } catch (e) { return 'it'; } })(), LOC = LANG === 'en' ? 'en-GB' : 'it-IT';\n"
    head += 'const L_ = LANG === "en" ? ' + json.dumps(EN, ensure_ascii=False) + ' : ' + json.dumps(IT, ensure_ascii=False) + ';\n'
    head += 'const PAGE_EN = ' + json.dumps(P, ensure_ascii=False) + ';\n'
    a = "'use strict';\n"
    assert src.startswith('{\n' + a), src[:40]
    src = '{\n' + a + head + src[len('{\n' + a):]
    return src, len(IT)
