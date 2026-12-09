import re
# tokenizer JS minimo: stringhe, template, commenti, regex
def tokens(src):
    i, n, out = 0, len(src), []
    prev = ''
    while i < n:
        c = src[i]
        if c in ' \t\r\n': i += 1; continue
        if src.startswith('//', i): j = src.find('\n', i); i = n if j < 0 else j; continue
        if src.startswith('/*', i): j = src.find('*/', i + 2); i = n if j < 0 else j + 2; continue
        if c in '\'"':
            j = i + 1
            while j < n and src[j] != c:
                j += 2 if src[j] == '\\' else 1
            out.append(('str', i, j + 1, src[i:j + 1])); prev = 'str'; i = j + 1; continue
        if c == '`':
            j = i + 1; depth = 0
            while j < n:
                if src[j] == '\\': j += 2; continue
                if src[j] == '`' and depth == 0: break
                if src.startswith('${', j): depth += 1; j += 2; continue
                if src[j] == '}' and depth: depth -= 1
                j += 1
            out.append(('tpl', i, j + 1, src[i:j + 1])); prev = 'tpl'; i = j + 1; continue
        if c == '/':
            # regex se il token prima non è un valore
            if prev in ('', 'op') or prev in ('kw_return', 'kw_typeof'):
                j = i + 1; cls = False
                while j < n:
                    if src[j] == '\\': j += 2; continue
                    if src[j] == '[': cls = True
                    elif src[j] == ']': cls = False
                    elif src[j] == '/' and not cls: break
                    j += 1
                j += 1
                while j < n and src[j].isalpha(): j += 1
                out.append(('re', i, j, src[i:j])); prev = 're'; i = j; continue
        m = re.match(r'[A-Za-z_$][\w$]*', src[i:i + 80])
        if m:
            w = m.group(0); out.append(('id', i, i + len(w), w)); prev = 'kw_' + w if w in ('return', 'typeof', 'case', 'in', 'of') else 'id'; i += len(w); continue
        m = re.match(r'\d[\d.eE_xXa-fA-F]*', src[i:i + 40])
        if m: out.append(('num', i, i + len(m.group(0)), m.group(0))); prev = 'num'; i += len(m.group(0)); continue
        for op in ('===', '!==', '>>>', '...', '=>', '==', '!=', '<=', '>=', '&&', '||', '??', '++', '--', '+=', '-=', '*=', '/=', '**'):
            if src.startswith(op, i): out.append(('op', i, i + len(op), op)); prev = 'op'; i += len(op); break
        else:
            out.append(('op', i, i + 1, c)); prev = 'val' if c in ')]}' else 'op'; i += 1
    return out
def unq(lit):
    q = lit[0]; body = lit[1:-1]
    return re.sub(r'\\(.)', lambda m: {'n': '\n', 't': '\t'}.get(m.group(1), m.group(1)), body), q
def enq(s, q):
    return q + s.replace('\\', '\\\\').replace(q, '\\' + q).replace('\n', '\\n') + q
TAG = re.compile(r'(<[^<>]*>|^[^<>]*>|<[^<>]*$)')
ATTR = re.compile(r'((?:aria-label|title|placeholder|alt)=")([^"]*)(")')
def segs(s):
    """parti di testo traducibili di una stringa (fuori dai tag) e valori di attributi"""
    out = []
    for part in TAG.split(s):
        if part.startswith('<') or part.endswith('>'):
            for m in ATTR.finditer(part): out.append(m.group(2).strip())
        else:
            out.append(part.strip())
    return [x for x in out if x]
def tr_str(s, D):
    def tx(t):
        core = t.strip()
        if not core or core not in D: return t
        a = t[:len(t) - len(t.lstrip())]; b = t[len(t.rstrip()):]
        e = D[core]
        if e.startswith('~'): a, e = '', e[1:]
        if e.endswith('~'): b, e = '', e[:-1]
        return a + e + b
    res = []
    for part in TAG.split(s):
        if part.startswith('<') or part.endswith('>'):
            res.append(ATTR.sub(lambda m: m.group(1) + tx(m.group(2)) + m.group(3), part))
        else:
            res.append(tx(part))
    return ''.join(res)
