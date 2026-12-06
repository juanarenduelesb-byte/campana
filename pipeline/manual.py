"""Horarios comunicados a mano (pipeline/static/manual.json).

Se aplican al generar los datos (osm.py y build.py llaman a aplica) y, ejecutado
directamente, sobre los ficheros ya publicados en site/data:  python pipeline/manual.py
"""
import json, os, re

AQUI = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(AQUI, '..', 'site', 'data')
M = {k: v for k, v in json.load(open(os.path.join(AQUI, 'static', 'manual.json'), encoding='utf8')).items() if not k.startswith('_')}


def aplica(lista):
    n = 0
    for c in lista:
        m = M.get(c.get('id'))
        if m:
            c.update({k: v for k, v in m.items() if k != 'nota'})
            n += 1
    return n


if __name__ == '__main__':
    for f in sorted(os.listdir(DATA)):
        if not f.endswith('.js') or f.startswith('indice'):
            continue
        p = os.path.join(DATA, f)
        s = open(p, encoding='utf8').read()
        m = re.match(r'(\(window\.CAMPANA_DATA=window\.CAMPANA_DATA\|\|\{\}\)\[("[^"]+")\]=)(.*);\n?$', s, re.S)
        if not m:
            continue
        L = json.loads(m.group(3))
        if aplica(L):
            open(p, 'w', encoding='utf8').write(m.group(1) + json.dumps(L, ensure_ascii=False, separators=(',', ':')) + ';\n')
            print('aplicado en', f)
    import app_feed; app_feed.genera()  # la app lee data/app/v1: se rehace siempre
