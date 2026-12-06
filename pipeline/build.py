"""Genera los datos de Campana: un archivo por diócesis (site/data/<id>.js) y un índice de cobertura (site/data/indice.js).

Cada diócesis es una fuente independiente (pipeline/fuentes/<diocesis>.py) y SOLO usa la web oficial de esa diócesis
(más pipeline/static/locales.json, el cartel de horarios de la parroquia de Guadiaro).
Si una diócesis falla o devuelve mucho menos que la vez anterior, se conserva su archivo anterior y el índice lo marca como «antiguo».
Los nombres de las fuentes se pueden limitar con:  python build.py cadiz sevilla"""
import json, os, re, sys, datetime, importlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import geocode, manual
from misas_lib import season_empty

AQUI = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(AQUI, '..', 'site', 'data')
FUENTES = [  # (id, módulo, nombre, web oficial)
    ('cadiz', 'cadiz', 'Cádiz y Ceuta', 'https://www.obispadocadizyceuta.es/parroquias/'),
    ('malaga', 'malaga', 'Málaga', 'https://diocesismalaga.es/parroquias'),
    ('sevilla', 'sevilla', 'Sevilla', 'https://www.archisevilla.org/iglesia/'),
    ('madrid', 'madrid', 'Madrid', 'https://www.archimadrid.org/index.php/component/archimadrid/?view=parroquias&Itemid=1236'),
    ('alcala', 'alcala', 'Alcalá de Henares', 'https://diocesisdealcala.es/parroquias/'),
    ('barcelona', 'barcelona', 'Barcelona', 'https://esglesia.barcelona/parroquia/'),
    ('granada', 'granada', 'Granada', 'https://archidiocesisgranada.es/horarios-de-misas-en-granada/'),
    ('valladolid', 'valladolid', 'Valladolid', 'https://www.archivalladolid.org/horario-de-misas'),
    ('orihuela', 'orihuela', 'Orihuela-Alicante', 'https://diocesisoa.org/parroquias'),
    ('salamanca', 'salamanca', 'Salamanca', 'https://www.diocesisdesalamanca.com/horario-de-misas/'),
    ('pamplona', 'pamplona', 'Pamplona y Tudela', 'https://iglesianavarra.org/'),
    ('tarragona', 'tarragona', 'Tarragona', 'https://horarismissa.arqtgn.cat/'),
    ('lleida', 'lleida', 'Lleida', 'https://www.bisbatlleida.org/ca/content/horaris-missa'),
    ('lugo', 'lugo', 'Lugo', 'https://www.diocesisdelugo.org/horarios-de-misa/'),
    ('zamora', 'zamora', 'Zamora', 'https://www.diocesisdezamora.es/parroquias_horarios'),
    ('guadalajara', 'guadalajara', 'Sigüenza-Guadalajara', 'https://www.siguenza-guadalajara.org/index.php/destacados/3800-horarios-misas-guadalajara'),
    ('coria', 'coria', 'Coria-Cáceres', 'https://diocesiscoriacaceres.es/misas/'),
    ('zaragoza', 'zaragoza', 'Zaragoza', 'https://www.archizaragoza.org/misas'),
    ('vitoria', 'vitoria', 'Vitoria', 'https://diocesisvitoria.org/horario-misas-vitoria-gasteiz/'),
    ('menorca', 'menorca', 'Menorca', 'https://bisbatdemenorca.org/horaris-de-misses/'),
    ('huesca', 'huesca', 'Huesca', 'https://diocesisdehuesca.org/diocesis/horarios-misas'),
    ('segovia', 'segovia', 'Segovia', 'https://diocesisdesegovia.es/horarios-de-misas/'),
    ('palencia', 'palencia', 'Palencia', 'https://www.diocesispalencia.org/index.php/la-diocesis/horarios-de-misas'),
    ('merida', 'merida', 'Mérida-Badajoz', 'https://www.meridabadajoz.net/horario-de-misas/'),
    ('cordoba', 'cordoba', 'Córdoba', 'https://www.diocesisdecordoba.es/horarios-de-misas/'),
    ('plasencia', 'plasencia', 'Plasencia', 'https://diocesisplasencia.org/horario-de-misas/'),
    ('astorga', 'astorga', 'Astorga', 'https://www.diocesisastorga.es/actualidad/horario-de-misas'),
    ('ibiza', 'ibiza', 'Ibiza', 'https://www.obispadodeibiza.es/horarios-de-misas/'),
    ('albacete', 'albacete', 'Albacete', 'https://diocesisalbacete.org/horarios-de-misa/'),
    ('vic', 'vic', 'Vic', 'https://www.bisbatvic.org/ca/misses'),
    ('canarias', 'canarias', 'Canarias (Las Palmas)', 'https://www.diocesisdecanarias.es/horarios-misa'),
    ('barbastro', 'barbastro', 'Barbastro-Monzón', 'https://www.diocesisbarbastromonzon.org/misas-localidades-y-horarios/'),
    ('leon', 'leon', 'León (ciudad)', 'https://diocesisdeleon.org/horario-de-misas/'),
    ('mallorca', 'mallorca', 'Mallorca', 'https://www.bisbatdemallorca.org/ca/horaris-de-missa/'),
    ('tenerife', 'tenerife', 'Tenerife', 'https://www.obispadodetenerife.com/horarios-misas-tenerife/'),
]
# Zona aproximada de cada diócesis (lat_min, lon_min, lat_max, lon_max): una coordenada fuera de ella es un error de geocodificación
ZONA = {'cadiz': (35.8, -6.5, 36.9, -5.0), 'malaga': (36.3, -5.7, 37.4, -3.7), 'sevilla': (36.8, -6.6, 38.3, -4.6), 'madrid': (39.8, -4.6, 41.2, -3.0),
        'alcala': (39.9, -3.8, 40.9, -2.9), 'barcelona': (41.2, 1.9, 41.8, 2.6), 'granada': (36.6, -4.3, 37.6, -2.9), 'valladolid': (41.0, -5.7, 42.4, -4.0),
        'orihuela': (37.8, -1.2, 38.9, 0.3), 'salamanca': (40.8, -5.8, 41.1, -5.5), 'tenerife': (27.6, -18.2, 28.9, -16.0), 'pamplona': (42.6, -1.9, 43.0, -1.4), 'tarragona': (40.8, 0.3, 41.8, 1.8), 'lleida': (41.2, 0.2, 42.2, 1.3), 'lugo': (42.3, -8.3, 43.4, -6.8), 'zamora': (41.3, -6.9, 42.2, -5.2), 'guadalajara': (40.0, -3.6, 41.4, -1.5), 'coria': (39.0, -7.4, 40.5, -5.6), 'zaragoza': (40.6, -2.0, 42.3, 0.5), 'vitoria': (42.4, -3.3, 43.2, -2.2), 'menorca': (39.7, 3.7, 40.15, 4.4), 'huesca': (42.05, -0.5, 42.25, -0.3), 'segovia': (40.85, -4.2, 41.0, -4.0), 'palencia': (41.95, -4.6, 42.1, -4.45), 'merida': (38.8, -7.1, 39.0, -6.2), 'cordoba': (37.75, -4.95, 38.05, -4.6), 'plasencia': (39.98, -6.15, 40.08, -6.0), 'astorga': (42.2, -7.1, 42.8, -5.8), 'ibiza': (38.6, 1.1, 39.15, 1.65), 'mallorca': (39.25, 2.3, 39.97, 3.5), 'albacete': (38.0, -2.95, 39.5, -0.9), 'vic': (41.4, 1.4, 42.35, 2.65), 'canarias': (27.6, -15.9, 29.5, -13.3), 'barbastro': (41.5, -0.45, 42.75, 0.8), 'leon': (42.4, -5.8, 42.8, -5.3)}
PENDIENTES = json.load(open(os.path.join(AQUI, 'static', 'pendientes.json'), encoding='utf8'))
MIN_RATIO = 0.6   # si una diócesis devuelve menos de este % de lo anterior, se descarta lo nuevo
CAMPOS = ('id', 'nombre', 'localidad', 'calle', 'num', 'cp', 'tel', 'parroco', 'rol', 'arciprestazgo', 'diocesis', 'url', 'fuente',
          'actualizado', 'lat', 'lon', 'aprox', 'verano', 'idiomas')

def locales_cadiz():
    loc = json.load(open(os.path.join(AQUI, 'static', 'locales.json'), encoding='utf8'))
    out = []
    for l in loc['iglesias']:
        h = l['h']; h.setdefault('ver', h['inv'])
        out.append({**{k: l.get(k, '') for k in ('id', 'nombre', 'localidad', 'calle', 'num', 'cp', 'tel', 'arciprestazgo', 'diocesis', 'obs')},
                    'prov': 'Cádiz', 'parroco': l.get('parroco', ''), 'rol': '', 'url': loc['fuente_url'], 'h': h, 'texto': '', 'verano': [6, 1, 9, 30],
                    'fuente': loc.get('fuente', 'Parroquia de Guadiaro'), 'actualizado': loc['verificado'], 'idiomas': l.get('idiomas', ['es']),
                    'res': bool(l.get('residencia')), 'reemplaza': l.get('reemplaza'),
                    **({'lat': l['lat'], 'lon': l['lon'], 'aprox': False} if 'lat' in l else {})})
    return out

def preparar(lista, id_):
    """Coordenadas, duplicados y formato final de una diócesis."""
    if id_ == 'cadiz':
        loc = locales_cadiz()
        reemplazos = {x['reemplaza'] for x in loc}
        lista = [x for x in lista if x['id'] not in reemplazos] + loc
    sin = []; res = []
    for x in lista:
        if 'lat' not in x:
            g = geocode.localiza(x['id'], x['calle'], x['num'], x['localidad'], x['prov'], x['nombre'], x['cp'])
            z = ZONA.get(id_)
            if g and z and not (z[0] < g[0] < z[2] and z[1] < g[1] < z[3]):
                g = geocode.localiza(x['id'] + '#loc', '', '', x['localidad'], x['prov'], x['localidad'], '')
                g = (g[0], g[1], True) if g and z[0] < g[0] < z[2] and z[1] < g[1] < z[3] else None
            if not g: sin.append(x['id']); continue
            x['lat'], x['lon'], x['aprox'] = g[0], g[1], bool(g[2])
        res.append(x)
    ids = {}
    for x in res:   # ids únicos dentro de la diócesis
        n = ids.get(x['id'], 0); ids[x['id']] = n + 1
        if n: x['id'] = '%s-%d' % (x['id'], n + 1)
    vistos = set(); fin = []
    for x in res:
        k = (x['nombre'].lower(), x['localidad'].lower(), x['calle'].lower(), x['url'])
        if k in vistos: continue
        vistos.add(k); fin.append(x)
    fin.sort(key=lambda x: (x['localidad'], x['nombre']))
    out = []
    for x in fin:
        o = {k: x[k] for k in CAMPOS}
        o['res'] = bool(x.get('res'))
        x.pop('_raros', None)
        o['h'] = {'inv': x['h']['inv'], 'ver': x['h']['ver']}
        o['obs'] = x.get('obs_raw') or x.get('obs', ''); o['texto'] = x.get('texto', '')
        o['interpretado'] = not (season_empty(x['h']['inv']) and season_empty(x['h']['ver']))
        out.append(o)
    return out, sin

def main(solo=None):
    ahora = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=1))).strftime('%Y-%m-%dT%H:%M')
    try: prev_idx = json.loads(open(os.path.join(DATA, 'indice.json'), encoding='utf8').read())
    except Exception: prev_idx = {}
    idx = []; problemas = []
    for id_, mod, nombre, web in FUENTES:
        if solo and id_ not in solo:
            e = next((d for d in prev_idx.get('dioc', []) if d['id'] == id_), None)
            if e: idx.append(e)
            continue
        print('==', nombre, flush=True)
        previo = leer_shard(id_)
        try:
            m = importlib.import_module('fuentes.' + mod)
            lista, fallos = m.run()
            nuevo, sin = preparar(lista, id_)
        except Exception as e:
            print('  ERROR', repr(e)[:200]); nuevo, fallos, sin = [], [str(e)[:100]], []
        estado = 'ok'
        if previo is not None and len(nuevo) < MIN_RATIO * len(previo) or not nuevo:
            problemas.append(f'{nombre}: {len(nuevo)} iglesias (antes {len(previo or [])})')
            estado = 'antiguo'
            if previo is None: continue
            nuevo = previo
        elif len(nuevo) < 10:
            problemas.append(f'{nombre}: demasiado pocas ({len(nuevo)})'); continue
        if estado == 'ok':
            escribir_shard(id_, nuevo)
        ant = next((d for d in prev_idx.get('dioc', []) if d['id'] == id_), {})
        la = [x['lat'] for x in nuevo]; lo = [x['lon'] for x in nuevo]
        idx.append({'id': id_, 'nombre': nombre, 'web': web, 'n': len(nuevo), 'ok': sum(1 for x in nuevo if x['interpretado']),
                    'bbox': [round(min(la), 3), round(min(lo), 3), round(max(la), 3), round(max(lo), 3)], 'estado': estado,
                    'actualizado': ahora if estado == 'ok' else ant.get('actualizado', ''), 'sinCoord': len(sin), 'fallos': len(fallos)})
        print('  %d iglesias, %d con horario, %d sin coordenadas, %d fallos' % (len(nuevo), idx[-1]['ok'], len(sin), len(fallos)), flush=True)
    try: ult = json.loads(open(os.path.join(DATA, 'indice.json'), encoding='utf8').read()).get('dioc', [])
    except Exception: ult = []
    hechos = {e['id'] for e in idx}
    idx += [e for e in ult if e['id'] not in hechos]          # lo que otro proceso haya escrito mientras tanto
    orden = [f[0] for f in FUENTES]; idx.sort(key=lambda e: orden.index(e['id']) if e['id'] in orden else 99)
    datos = {'built': ahora, 'dioc': idx, 'pendientes': PENDIENTES}
    try:
        o = json.loads(open(os.path.join(DATA, 'indice.json'), encoding='utf8').read()).get('osm')
        if o: datos['osm'] = o   # la capa de OpenStreetMap la rehace osm.py
    except Exception: pass
    os.makedirs(DATA, exist_ok=True)
    open(os.path.join(DATA, 'indice.json'), 'w', encoding='utf8').write(json.dumps(datos, ensure_ascii=False))
    open(os.path.join(DATA, 'indice.js'), 'w', encoding='utf8').write('window.CAMPANA_IDX=' + json.dumps(datos, ensure_ascii=False, separators=(',', ':')) + ';\n')
    print('Índice: %d diócesis; problemas: %s' % (len(idx), problemas))
    return 1 if (problemas and not idx) else 0

def escribir_shard(id_, lista):
    manual.aplica(lista)
    os.makedirs(DATA, exist_ok=True)
    open(os.path.join(DATA, id_ + '.js'), 'w', encoding='utf8').write(
        "(window.CAMPANA_DATA=window.CAMPANA_DATA||{})[%s]=%s;\n" % (json.dumps(id_), json.dumps(lista, ensure_ascii=False, separators=(',', ':'))))

def leer_shard(id_):
    try:
        t = open(os.path.join(DATA, id_ + '.js'), encoding='utf8').read()
        return json.loads(t[t.index(']=') + 2:t.rindex(';')])
    except Exception:
        return None

if __name__ == '__main__':
    sys.exit(main(set(sys.argv[1:]) or None))
