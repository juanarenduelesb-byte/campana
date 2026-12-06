"""Quita de las capas de OpenStreetMap ya publicadas las iglesias que ahora tiene una diócesis oficial.

osm.py ya lo hace al descargar (una vez por semana); esto sirve para aplicarlo al momento cuando se añade una
diócesis, sin volver a descargar OpenStreetMap. Las iglesias añadidas a mano (extras.json, id x-...) se respetan.
Uso: python3 pipeline/dedupe_osm.py"""
import json, os
import osm

DATA = osm.DATA


def main():
    OF = osm.oficiales()
    idx = json.load(open(os.path.join(DATA, 'indice.json'), encoding='utf8'))
    quitadas = 0
    for c in idx['osm']['capas']:
        f = os.path.join(DATA, c['id'] + '.js'); t = open(f, encoding='utf8').read()
        L = json.loads(t[t.index(']=') + 2:t.rindex(';')])
        N = [x for x in L if x['id'].startswith('x-') or not osm.cerca_oficial(x['lat'], x['lon'], OF, x['nombre'])]
        c['ok'] = sum(1 for x in N if x.get('interpretado'))   # recuento siempre (manual.py no lo actualiza)
        if len(N) == len(L): continue
        quitadas += len(L) - len(N)
        open(f, 'w', encoding='utf8').write("(window.CAMPANA_DATA=window.CAMPANA_DATA||{})[%s]=%s;\n" % (json.dumps(c['id']), json.dumps(N, ensure_ascii=False, separators=(',', ':'))))
        la = [x['lat'] for x in N] or [0]; lo = [x['lon'] for x in N] or [0]
        c.update(n=len(N), ok=sum(1 for x in N if x.get('interpretado')), bbox=[round(min(la), 3), round(min(lo), 3), round(max(la), 3), round(max(lo), 3)])
    idx['osm']['n'] = sum(c['n'] for c in idx['osm']['capas']); idx['osm']['ok'] = sum(c['ok'] for c in idx['osm']['capas'])
    open(os.path.join(DATA, 'indice.json'), 'w', encoding='utf8').write(json.dumps(idx, ensure_ascii=False))
    open(os.path.join(DATA, 'indice.js'), 'w', encoding='utf8').write('window.CAMPANA_IDX=' + json.dumps(idx, ensure_ascii=False, separators=(',', ':')) + ';\n')
    import app_feed; app_feed.genera()
    print('Quitadas de OpenStreetMap por estar ya en una diócesis oficial:', quitadas)


if __name__ == '__main__':
    main()
