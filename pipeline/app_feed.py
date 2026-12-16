"""Fuente de datos estable para la app del móvil: site/data/app/v1/.

La web carga los horarios como scripts (window.CAMPANA_DATA[...] = [...]); eso es un detalle interno que
puede cambiar. La app lee en cambio JSON puro con este contrato, que solo cambia subiendo de versión (v2):

  data/app/v1/indice.json
    { "v": 1, "built": "AAAA-MM-DDTHH:MM",
      "espejos": [base, ...],                    # dónde pedir los archivos si la primera falla
      "cambios": url, "alabanza": url,           # horarios corregidos por usuarios y misas de alabanza
      "capas": [ { "id", "tipo": "diocesis"|"osm", "nombre", "n", "ok", "bbox": [s, o, n, e],
                   "archivo": "capas/<id>.json", "hash" } ] }
  data/app/v1/capas/<id>.json
    { "id", "hash", "iglesias": [ {id, nombre, lat, lon, localidad, calle, ..., h: {inv, ver}, ...} ] }

«hash» cambia solo si cambia el contenido de la capa: la app guarda las capas y descarga solo las que cambian.
Se regenera en cada publicación (workflows) y check.py falla si se queda desfasado respecto al índice.
Uso: python3 pipeline/app_feed.py
"""
import hashlib, json, os, shutil

DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site', 'data')
OUT = os.path.join(DATA, 'app', 'v1')
ESPEJOS = ['https://hoyhaymisa.es', 'https://campana-bii.pages.dev', 'https://juanarenduelesb-byte.github.io/campana']


def capa(id_):
    t = open(os.path.join(DATA, id_ + '.js'), encoding='utf8').read()
    return json.loads(t[t.index(']=') + 2:t.rindex(';')])


def genera():
    idx = json.load(open(os.path.join(DATA, 'indice.json'), encoding='utf8'))
    fuentes = [('diocesis', d['id'], d['nombre'], d) for d in idx['dioc']]
    fuentes += [('osm', c['id'], 'Otras iglesias (' + c['id'] + ')', c) for c in idx.get('osm', {}).get('capas', [])]
    if os.path.isdir(OUT): shutil.rmtree(OUT)
    os.makedirs(os.path.join(OUT, 'capas'))
    capas = []
    for tipo, id_, nombre, meta in fuentes:
        I = capa(id_)
        cuerpo = json.dumps(I, ensure_ascii=False, separators=(',', ':'), sort_keys=True)
        h = hashlib.sha1(cuerpo.encode('utf8')).hexdigest()[:12]
        with open(os.path.join(OUT, 'capas', id_ + '.json'), 'w', encoding='utf8') as f:
            f.write('{"id":%s,"hash":"%s","iglesias":%s}' % (json.dumps(id_), h, cuerpo))
        capas.append({'id': id_, 'tipo': tipo, 'nombre': nombre, 'n': len(I),
                      'ok': sum(1 for x in I if x.get('interpretado')), 'bbox': meta.get('bbox'),
                      'archivo': 'capas/' + id_ + '.json', 'hash': h})
    sella_versiones(idx, {c['id']: c['hash'] for c in capas})
    out = {'v': 1, 'built': idx['built'], 'espejos': ESPEJOS,
           'cambios': 'https://hoyhaymisa.es/api/cambios', 'alabanza': 'https://hoyhaymisa.es/api/alabanza',
           'n': sum(c['n'] for c in capas), 'ok': sum(c['ok'] for c in capas), 'capas': capas}
    with open(os.path.join(OUT, 'indice.json'), 'w', encoding='utf8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
    return out


def sella_versiones(idx, hashes):
    """La app de iOS (≥1.0.3) lee data/indice.json y vuelve a descargar una capa solo cuando cambia su
    «actualizado» (o «built» si no lo tiene). Las ediciones a mano (manual.py, extras.py) cambian el contenido
    sin tocar esas fechas, así que aquí se guarda el hash de cada capa y, si cambia, se pone «actualizado» a ahora.
    La primera vez que una capa no tiene hash solo se guarda, sin cambiar su fecha (no fuerza descargas)."""
    import datetime
    ahora = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M')
    cambio = False
    for meta in idx['dioc'] + idx.get('osm', {}).get('capas', []):
        h = hashes.get(meta['id'])
        if not h or meta.get('hash') == h: continue
        if meta.get('hash'): meta['actualizado'] = ahora
        elif 'actualizado' not in meta: meta['actualizado'] = idx['built']
        meta['hash'] = h
        cambio = True
    if cambio:
        open(os.path.join(DATA, 'indice.json'), 'w', encoding='utf8').write(json.dumps(idx, ensure_ascii=False))
        open(os.path.join(DATA, 'indice.js'), 'w', encoding='utf8').write(
            'window.CAMPANA_IDX=' + json.dumps(idx, ensure_ascii=False, separators=(',', ':')) + ';\n')


def al_dia():
    """True si el feed corresponde al índice y a las capas actuales."""
    try:
        f = json.load(open(os.path.join(OUT, 'indice.json'), encoding='utf8'))
        for c in f['capas']:
            cuerpo = json.dumps(capa(c['id']), ensure_ascii=False, separators=(',', ':'), sort_keys=True)
            if hashlib.sha1(cuerpo.encode('utf8')).hexdigest()[:12] != c['hash']: return False
        idx = json.load(open(os.path.join(DATA, 'indice.json'), encoding='utf8'))
        ids = {d['id'] for d in idx['dioc']} | {c['id'] for c in idx.get('osm', {}).get('capas', [])}
        return f['built'] == idx['built'] and ids == {c['id'] for c in f['capas']}
    except Exception:
        return False


if __name__ == '__main__':
    o = genera()
    print('Feed de la app: %d capas, %d iglesias, %d con horario' % (len(o['capas']), o['n'], o['ok']))
