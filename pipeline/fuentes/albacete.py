"""Diócesis de Albacete: buscador de horarios de misa (https://diocesisalbacete.org/horarios-de-misa/).

La página pública carga sus datos de un archivo propio (parroquias.json, enlazado en la misma página):
por parroquia, nombre, localidad, dirección, coordenadas y horas de laborables (lab), sábado/vísperas (vis) y
domingo (dom), cada hora con una nota ('Invierno', 'De junio a septiembre', 'Los jueves en verano'...).

Criterio: una hora entra en el horario semanal si su nota está vacía o solo dice la temporada o el día;
lo mensual, quincenal o celebrado en otro lugar va a las observaciones, para no dar como semanal lo que no lo es."""
import json, re, sys, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from misas_lib import get, empty_season
from texto import dias, _plano
from fuentes._comun import registro

PAGINA = 'https://diocesisalbacete.org/horarios-de-misa/'
INV = r'invierno|inverno|de octubre a|desde septiembre a junio|de septiembre a junio|del 21 de septiembre al 21 de junio|despues de feria hasta|desde el ultimo domingo de octubre|desde el 2.? domingo de septiembre hasta marzo'
VER = r'verano|de junio a septiembre|de abril a septiembre|de julio a septiembre|julio y agosto|^agosto|del 21 de junio al 21 de septiembre|de mayo hasta acabar feria|desde el cambio de hora de marzo|de abril hasta 2.? domingo de septiembre'
RARO = r'primer|segundo|tercer|cuarto|ultimo|quincenal|mes\b|residencia|balneario|santuario|ermita|colegio|hospital|convento|primavera|otono|marzo a junio|cada \d|alterno'


def clasifica(nota):
    """-> (temporadas, días de la nota o None) ; None si la hora no es semanal."""
    t = _plano(nota or '').strip(' .')
    if not t: return ('inv', 'ver'), None
    if re.search(RARO, t): return None
    temp = ('inv',) if re.search(INV, t) else ('ver',) if re.search(VER, t) else ('inv', 'ver')
    d, *_ = dias(t)
    resto = re.sub(INV + '|' + VER + r'|excepto|los|las|el|y|,|\.|lunes|martes|miercoles|jueves|viernes|sabados?|domingos?|con exposicion.*$', ' ', t).strip()
    if resto and temp == ('inv', 'ver') and not d: return None   # nota que no entendemos: mejor a observaciones
    if 'excepto' in t: d = set(range(5)) - d
    return temp, (d or None)


def run():
    pag = get(PAGINA)
    url = re.search(r'https://diocesisalbacete\.org/wp-content/uploads/buscador-misas/parroquias\.json[^"\']*', pag).group(0).replace('&#038;', '&')
    datos = json.loads(get(url))['items']
    out, fallos = [], []
    for p in datos:
        h = {'inv': empty_season(), 'ver': empty_season()}; obs = []
        for cat, nombre_cat in (('lab', 'laborables'), ('vis', 'sábados'), ('dom', 'domingos')):
            for hora, nota, _ in p['h'].get(cat, []):
                if not re.match(r'^([01]\d|2[0-3]):[0-5]\d$', hora or ''): continue
                c = clasifica(nota)
                if c is None:
                    obs.append('%s %s (%s)' % (nombre_cat.capitalize(), hora, nota.strip(' .'))); continue
                temp, d = c
                for s in temp:
                    if cat == 'lab':
                        for x in (d & set(range(5)) if d else range(5)):
                            if hora not in h[s]['lab'][x]: h[s]['lab'][x].append(hora)
                    else:
                        l = h[s]['visp' if cat == 'vis' else 'fest']
                        if hora not in l: l.append(hora)
        for s in h.values():
            for l in s['lab'] + [s['visp'], s['fest']]: l.sort()
        loc = p.get('t') or ''
        loc = re.sub(r'^(.*) \((La|El|Las|Los)\)$', r'\2 \1', loc).title().replace(' De La ', ' de la ').replace(' De Los ', ' de los ').replace(' De ', ' de ').replace(' Del ', ' del ')
        m = re.match(r'^(.*?)\.?\s*(\d{5})\s', p.get('d') or '')
        calle = (m.group(1) if m else '').strip(' .,')
        x = registro('ab', str(p['id']), p['n'], loc, 'Albacete', 'Albacete', 'Diócesis de Albacete', p.get('u') or PAGINA, h,
                     calle=calle, cp=m.group(2) if m else '', tel=p.get('tel') or '', arciprestazgo=', '.join(p.get('a') or []),
                     obs=('Otras misas: ' + '; '.join(obs) + '.') if obs else '')
        if p.get('ll'): x['lat'], x['lon'], x['aprox'] = p['ll'][0], p['ll'][1], False
        tiene = any(any(s['lab']) or s['visp'] or s['fest'] for s in h.values())
        if not tiene and not obs: continue      # sin horario publicado: la iglesia sigue en el mapa por OpenStreetMap
        out.append(x)
    return out, fallos


if __name__ == '__main__':
    o, f = run(); print(len(o), 'parroquias')
    con = [x for x in o if any(any(x['h'][s][k]) if k == 'lab' else x['h'][s][k] for s in ('inv', 'ver') for k in ('lab', 'visp', 'fest'))]
    print(len(con), 'con horario')
    for x in con[:12]: print(x['nombre'], '|', x['localidad'], '|', x['h']['inv']['lab'], x['h']['inv']['visp'], x['h']['inv']['fest'], '| ver', x['h']['ver']['lab'][0], x['h']['ver']['visp'], '|', x['obs'][:90])
