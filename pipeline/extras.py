"""Iglesias añadidas a mano que no están en OpenStreetMap como templo católico (pipeline/static/extras.json).

osm.py las mete en la capa osm-NN de su provincia (campo prov) cada vez que regenera las capas.
Ejecutado directamente, las (re)inserta en las capas ya publicadas:  python pipeline/extras.py
"""
import json, os
import manual

AQUI = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(AQUI, '..', 'site', 'data')


def lista():
    L = json.load(open(os.path.join(AQUI, 'static', 'extras.json'), encoding='utf8'))['iglesias']
    out = []
    for x in L:
        x = {k: v for k, v in x.items()}
        manual.aplica([x])
        out.append(x)
    return out


def en_grupos(grupos):
    """Para osm.py: añade los extras a sus grupos por provincia."""
    for x in lista():
        k = x.pop('prov')
        grupos.setdefault(k, []).append(x)


if __name__ == '__main__':
    idx = json.load(open(os.path.join(DATA, 'indice.json'), encoding='utf8'))
    por = {}
    for x in lista(): por.setdefault('osm-%02d' % x.pop('prov'), []).append(x)
    for c in idx['osm']['capas']:
        if c['id'] not in por: continue
        f = os.path.join(DATA, c['id'] + '.js'); t = open(f, encoding='utf8').read()
        L = json.loads(t[t.index('=', t.index(']')) + 1:].rstrip().rstrip(';'))
        nuevos = por.pop(c['id']); ids = {x['id'] for x in nuevos}
        L = [x for x in L if x['id'] not in ids] + nuevos
        L.sort(key=lambda x: (x['localidad'], x['nombre']))
        open(f, 'w', encoding='utf8').write("(window.CAMPANA_DATA=window.CAMPANA_DATA||{})[%s]=%s;\n" % (json.dumps(c['id']), json.dumps(L, ensure_ascii=False, separators=(',', ':'))))
        la = [x['lat'] for x in L]; lo = [x['lon'] for x in L]
        c['n'] = len(L); c['ok'] = sum(1 for x in L if x['interpretado'])
        c['bbox'] = [round(min(la), 3), round(min(lo), 3), round(max(la), 3), round(max(lo), 3)]
        print(c['id'], ':', len(nuevos), 'extras')
    if por: print('Capas que no existen:', list(por))
    idx['osm']['n'] = sum(c['n'] for c in idx['osm']['capas']); idx['osm']['ok'] = sum(c['ok'] for c in idx['osm']['capas'])
    open(os.path.join(DATA, 'indice.json'), 'w', encoding='utf8').write(json.dumps(idx, ensure_ascii=False))
    open(os.path.join(DATA, 'indice.js'), 'w', encoding='utf8').write('window.CAMPANA_IDX=' + json.dumps(idx, ensure_ascii=False, separators=(',', ':')) + ';\n')
    import app_feed; app_feed.genera()  # la app lee data/app/v1: se rehace siempre
