"""Texto completo de cada Evangelio del calendario (Torres Amat), un archivo por cita.

Uso: python3 pipeline/evangelios_texto.py <evangelios.json de torres_amat.py>
Lee site/data/liturgia/*.json, saca todas las citas de Evangelio (también las alternativas)
y escribe site/data/ev/<clave>.json = {"r": cita, "v": [[capítulo, versículo, texto], …]}.
La clave es el mismo hash FNV-1a que usa la web (evangelio.js) sobre la cita.
"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CORPUS = json.loads(Path(sys.argv[1]).read_text(encoding='utf-8'))
OUT = ROOT / 'site/data/ev'

def clave(t):
    h = 0x811c9dc5
    for ch in t.strip():
        h ^= ord(ch); h = (h * 0x01000193) & 0xffffffff
    return f'{h:08x}'

def versos(ref):
    """«Mt 9, 35-10, 1.6-8» → [(9,35),(9,36)…(10,1),(10,6),(10,7),(10,8)]"""
    ref = {'Mt 18, 21; 19, 1': 'Mt 18, 21-19, 1'}.get(ref, ref)  # en el leccionario es un solo pasaje
    m = re.match(r'^(Mt|Mc|Lc|Jn)\s+(.*)$', ref.strip())
    libro, s = m.group(1), m.group(2)
    s = re.sub(r'[–—]', '-', s)
    s = re.sub(r'\s*-\s*', '-', s)
    s = re.sub(r'\s+', ' ', s).replace(';', '.')
    caps = CORPUS[libro]
    out, cap = [], None
    # trozos separados por «.»; un trozo «N, …» cambia de capítulo
    for trozo in s.split('.'):
        trozo = trozo.strip()
        if not trozo: continue
        mc = re.match(r'^(\d+),\s*(.*)$', trozo)
        if mc: cap, trozo = int(mc.group(1)), mc.group(2)
        mr = re.match(r'^(\d+)[a-d]?(?:-(?:(\d+),\s*)?(\d+)[a-d]?)?$', trozo)
        if not mr: raise ValueError(f'No entiendo «{trozo}» en {ref}')
        a = int(mr.group(1))
        if mr.group(3) is None:
            out.append((cap, a)); continue
        c2 = int(mr.group(2)) if mr.group(2) else cap
        b = int(mr.group(3))
        c, v = cap, a
        while (c, v) <= (c2, b):
            if str(v) in caps.get(str(c), {}):
                out.append((c, v)); v += 1
            else:
                c, v = c + 1, 1
                if str(c) not in caps: break
        cap = c2
    return libro, out

refs = set()
for f in sorted((ROOT / 'site/data/liturgia').glob('*.json')):
    for x in json.loads(f.read_text(encoding='utf-8')).values():
        for k in ('ev', 'alt'):
            if x.get(k) and re.match(r'^(Mt|Mc|Lc|Jn) ', x[k][0]): refs.add(x[k][0])

OUT.mkdir(parents=True, exist_ok=True)
malos, n = [], 0
for ref in sorted(refs):
    try:
        libro, vs = versos(ref)
    except Exception as e:
        malos.append(str(e)); continue
    texto = [[c, v, CORPUS[libro][str(c)][str(v)]] for c, v in vs if str(v) in CORPUS[libro].get(str(c), {})]
    if len(texto) != len(vs) or not texto:
        malos.append(f'{ref}: faltan versículos'); continue
    (OUT / (clave(ref) + '.json')).write_text(json.dumps({'r': ref, 'v': texto}, ensure_ascii=False), encoding='utf-8')
    n += 1
print(n, 'evangelios escritos;', len(malos), 'con problemas', file=sys.stderr)
for m in malos: print('  ', m, file=sys.stderr)
