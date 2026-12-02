"""Los cuatro evangelios de la Biblia de Torres Amat (1823-1825, dominio público), versículo a versículo.

Fuente: la edición con ortografía actual de github.com/danloi2/itercatholicum
(src/shared/data/bibles/1823_torres_amat_es/47..50-*-ta-es.json). Se comprobó contra un escaneo
de la edición original (github.com/iguridi/bible): es Torres Amat, no otra traducción.

Uso: python3 pipeline/torres_amat.py <carpeta con 47-mt-ta-es.json … 50-jn-ta-es.json> <salida.json>
"""
import json, re, sys
from pathlib import Path

SRC, OUT = Path(sys.argv[1]), Path(sys.argv[2])
LIBROS = {'Mt': '47-mt', 'Mc': '48-mc', 'Lc': '49-lc', 'Jn': '50-jn'}

def limpia(t):
    t = re.sub(r'\s+', ' ', t).strip()
    t = re.sub(r'\s+([,;:.?!»)])', r'\1', t)          # «Jesús ,» → «Jesús,»
    t = re.sub(r'([¿¡«(])\s+', r'\1', t)
    t = re.sub(r'(?<![\wáéíóúñ])á(?![\wáéíóúñ])', 'a', t)  # «á» preposición de la época
    return t

corpus = {}
for k, f in LIBROS.items():
    d = json.loads((SRC / f'{f}-ta-es.json').read_text(encoding='utf-8'))
    corpus[k] = {c['numerus']: {int(v): limpia(t) for v, t in sorted(c['versus'].items(), key=lambda x: int(x[0]))} for c in d['capitula']}
    print(k, len(corpus[k]), 'capítulos', sum(len(c) for c in corpus[k].values()), 'versículos', file=sys.stderr)

# Erratas de la fuente digital, corregidas con el escaneo de la edición original.
ERRATAS = {('Mt', 15, 32): ('desfallezcan el camino', 'desfallezcan en el camino'),
           ('Mt', 6, 2): ('les digo', 'os digo'), ('Mt', 6, 5): ('les digo', 'os digo'), ('Mt', 6, 16): ('les digo', 'os digo')}
for (k, c, v), (a, b) in ERRATAS.items():
    corpus[k][c][v] = corpus[k][c][v].replace(a, b)

OUT.write_text(json.dumps(corpus, ensure_ascii=False))
