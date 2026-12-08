"""Diócesis de Barbastro-Monzón: «Misas. Localidades y horarios» (https://www.diocesisbarbastromonzon.org/misas-localidades-y-horarios/).

La página lleva la tabla dentro (var DATA=[{Unidad pastoral, Localidad, Parroquia, Día, Hora}, ...]).
Lo quincenal o mensual («1º martes de mes», «Sábado (quincenal)») y lo de un grupo concreto va a observaciones."""
import json, re, sys, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from misas_lib import get, empty_season
from texto import dias, _plano
from fuentes._comun import registro

URL = 'https://www.diocesisbarbastromonzon.org/misas-localidades-y-horarios/'


def run():
    s = get(URL)
    D = json.loads(re.search(r'var DATA=(\[.*?\]);', s, re.S).group(1))
    T = {}
    for d in D:
        k = (d['Localidad'].strip(), d['Parroquia'].strip())
        if k[1].lower().startswith('residencia'): continue   # misas de residencias: no abiertas al público en general
        x = T.setdefault(k, {'h': {'inv': empty_season(), 'ver': empty_season()}, 'obs': [], 'up': d.get('Unidad pastoral', '')})
        dia, hora = d['Día'].strip(), d['Hora'].strip()
        m = re.match(r'^(\d{2}:\d{2})\s*(?:\((.*)\))?$', hora)
        if not m: x['obs'].append(('%s %s' % (dia, hora)).strip()); continue
        hh, nota = m.group(1), _plano(m.group(2) or '')
        pd = _plano(dia)
        if re.search(r'\d\s*º|quincenal|primer|mes|altern', pd) or (nota and not re.search(r'^(oct|nov)-(may|jun)$|^(jun|jul)-(sep|ago)$', nota)):
            x['obs'].append('%s %s' % (dia, hora)); continue
        temps = ['inv'] if re.match(r'^(oct|nov)', nota) else ['ver'] if re.match(r'^(jun|jul)', nota) else ['inv', 'ver']
        ds, *_ = dias(pd)
        if not ds: x['obs'].append('%s %s' % (dia, hora)); continue
        for se in temps:
            h = x['h'][se]
            for n in ds:
                l = h['lab'][n] if n < 5 else h['visp'] if n == 5 else h['fest']
                if hh not in l: l.append(hh)
    out = []
    for (loc, par), x in T.items():
        for se in x['h'].values():
            for l in se['lab'] + [se['visp'], se['fest']]: l.sort()
        nombre = par if par != loc else 'Parroquia de ' + loc
        semanal = any(any(se['lab']) or se['visp'] or se['fest'] for se in x['h'].values())
        if not semanal and all(re.search(r'despoblado|capilla particular|grupo de campo', o, re.I) for o in x['obs']): continue
        if not semanal:
            out.append(registro('bm', loc + ' ' + par, nombre, loc, 'Huesca', 'Barbastro-Monzón', 'Diócesis de Barbastro-Monzón', URL, x['h'],
                                arciprestazgo=x['up'], obs='Sin misa semanal: ' + '; '.join(x['obs']) + '.'))
            continue
        out.append(registro('bm', loc + ' ' + par, nombre, loc, 'Huesca', 'Barbastro-Monzón', 'Diócesis de Barbastro-Monzón', URL, x['h'],
                            arciprestazgo=x['up'], obs=('Otras misas: ' + '; '.join(x['obs']) + '.') if x['obs'] else ''))
    return out, []


if __name__ == '__main__':
    o, f = run(); print(len(o))
    for x in o[:12]: print(x['nombre'], '|', x['localidad'], '|', x['h']['inv']['lab'], x['h']['inv']['visp'], x['h']['inv']['fest'], '|', x['obs'])
