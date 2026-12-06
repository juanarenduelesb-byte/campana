"""Diócesis de Canarias (Gran Canaria, Lanzarote, Fuerteventura y La Graciosa): https://www.diocesisdecanarias.es/horarios-misa

Una ficha por templo con «Horario:» en texto libre, «Zona:» (municipio) y un mapa de Google con sus coordenadas.
Criterio prudente: solo se interpreta lo que es claramente semanal; si el texto habla de semanas concretas del mes,
de otros templos, de celebraciones de la Palabra o de horarios que cambian dentro de la frase, la ficha queda
con el texto original en observaciones y sin horario interpretado."""
import html, re, sys, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from misas_lib import get, empty_season
from texto import interpreta, _plano
from fuentes._comun import registro

URL = 'https://www.diocesisdecanarias.es/horarios-misa'
RARO = (r'\d\s*(º|er|o|ª)\b|primer|segundo|tercer|cuarto|ultimo|cada mes|del mes|de mes|quincenal|cuando hay|palabra|ermita|hermita|'
        r'iglesia de|capilla|en la |en el |/|asociacion|bateria|invierno|verano|alterno|semanas|cita previa')
NO_MISA = r'exposicion|adoracion|despacho|archivo|confesion|rosario|oficina|atencion'


def t(x): return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', x or ''))).strip()


def run():
    s = get(URL)
    out, fallos = [], []
    for p in re.findall(r'<div class="parroquia">(.*?)<div class="modal fade', s, re.S):
        nom = t((re.search(r'parroquia-titulo">(.*?)</div>', p, re.S) or [None, ''])[1]).replace(' Ver localización', '').strip(' ,-')
        hor = t((re.search(r'<span>Horario:</span>(.*?)</div>', p, re.S) or [None, ''])[1])
        zona = t((re.search(r'<span>Zona:</span>(.*?)</div>', p, re.S) or [None, ''])[1])
        tel = t((re.search(r'<span>Teléfono:</span>(.*?)</div>', p, re.S) or [None, ''])[1])
        mid = re.search(r'data-target="#(mapaParroquia\d+)"', p)
        lat = lon = None
        if mid:
            m = re.search(r'id="%s".*?!2d(-?\d+\.\d+)!3d(-?\d+\.\d+)' % mid.group(1), s[s.find('id="%s"' % mid.group(1)) - 10:][:6000], re.S)
            if m: lon, lat = float(m.group(1)), float(m.group(2))
        if not nom or not hor: continue
        h = {'inv': empty_season(), 'ver': empty_season()}; obs = ''
        limpio = re.sub(r'(?i)(\b[a-záéíóú]+\s+)?\d{1,2}[.:]\d{2}\s*[-–a]\s*\d{1,2}[.:]\d{2}\s*(h\.?|horas)?\s*(exposici|adoraci|despacho|archivo|confesi|oficina|atenci)[^;]*', ' ', hor)
        partes = [x.strip() for x in re.split(r';| - |\.\s+(?=[A-ZÁÉÍÓÚ])', limpio) if x.strip()]
        partes = [x for x in partes if not re.search(NO_MISA, _plano(x))]
        if re.search(RARO, _plano(' '.join(partes))) or not partes:
            obs = 'Horario publicado por la diócesis: ' + hor
        else:
            H, ver, ok, resto = interpreta(partes)
            if ok and not resto:
                h = {'inv': H['inv'], 'ver': H['ver']} if isinstance(H, dict) and 'inv' in H else {'inv': H, 'ver': H}
            else:
                obs = 'Horario publicado por la diócesis: ' + hor
        isla = re.search(r'(Lanzarote|Fuerteventura|La Graciosa|Gran Canaria)', nom + ' ' + zona)
        loc = zona or (nom.split(',')[1].strip() if ',' in nom else 'Gran Canaria')
        nombre = re.sub(r',\s*(Lanzarote|Fuerteventura|Gran Canaria|La Graciosa)$', '', nom)
        x = registro('lp', nom, nombre, loc, 'Las Palmas', 'Canarias', 'Diócesis de Canarias', URL, h, tel=tel, obs=obs, texto=hor,
                     arciprestazgo=isla.group(1) if isla else '')
        if lat and 27.5 < lat < 29.5 and -18.5 < lon < -13.0: x['lat'], x['lon'], x['aprox'] = lat, lon, False
        out.append(x)
    return out, fallos


if __name__ == '__main__':
    o, f = run()
    con = [x for x in o if any(any(x['h']['inv']['lab']) or x['h']['inv']['visp'] or x['h']['inv']['fest'] for _ in [0])]
    print(len(o), 'templos;', len(con), 'con horario;', sum('lat' in x for x in o), 'con coordenadas')
    for x in o[:6]: print(x['nombre'], '|', x['localidad'], '|', x['h']['inv']['lab'], x['h']['inv']['visp'], x['h']['inv']['fest'], '|', x['obs'][:70])
