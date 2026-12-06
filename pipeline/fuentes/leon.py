"""Diócesis de León: horario de misas de la ciudad de León (https://diocesisdeleon.org/horario-de-misas/).

Bloques por templo: nombre en mayúsculas (Parroquia, Iglesia, Basílica, Capilla, Monasterio...), dirección y
encabezados FESTIVOS / LABORABLES / SÁBADOS/VÍSPERAS / TODOS LOS DÍAS seguidos de horas «11,00 – 12,00 h.».
Las notas con asterisco (cambios de verano, misas que se suspenden) van a observaciones; los templos cuyo
horario cambia de invierno a verano dentro del texto quedan con el texto original en observaciones."""
import html, re, sys, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from misas_lib import get, empty_season
from texto import _plano
from fuentes._comun import registro

URL = 'https://diocesisdeleon.org/horario-de-misas/'
INICIO = re.compile(r'^(Parroquia|PARROQUIA|IGLESIA|Iglesia|BASÍLICA|Basílica|CAPILLA|Capilla|Monasterio|MONASTERIO|SANTA IGLESIA CATEDRAL|Santuario|SANTUARIO|Convento|CONVENTO)\b')
CAB = [(r'^todos los dias', ('lab', 'visp', 'fest')), (r'^(domingos?\s*y\s*)?festivos|^domingos', ('fest',)),
       (r'^laborables\s*(y|/)\s*sabados', ('lab', 'visp')), (r'^laborables', ('lab',)), (r'^/?\s*sabados', ('visp',)), (r'^y sabados', ('visp',))]


def lineas(s):
    s = re.sub(r'<(script|style)[^>]*>.*?</\1>', '', s, flags=re.S)
    t = html.unescape(re.sub(r'<[^>]+>', '\n', s))
    return [re.sub(r'\s+', ' ', l).strip() for l in t.splitlines() if l.strip()]


def horas(l):
    return ['%02d:%s' % (int(a), b) for a, b in re.findall(r'(?<!\d)(\d{1,2})[,.:](\d{2})(?!\d)', l) if 6 <= int(a) <= 22]


def run():
    L = lineas(get(URL))
    i0 = next(i for i, l in enumerate(L) if l.startswith('SANTA IGLESIA CATEDRAL'))
    bloques, cur = [], None
    for l in L[i0:]:
        if re.match(r'^(Diócesis de León|©|Aviso legal|Política de|Compartir|HOSPITALES|Datos de contacto)', l): break
        if INICIO.match(l):
            if cur: bloques.append(cur)
            cur = [l]; continue
        if cur is not None: cur.append(l)
    if cur: bloques.append(cur)
    out = []
    for b in bloques:
        nombre = re.sub(r'\s*[–-]\s*(La Virgen del Camino\s*[–-]\s*)?(León|Virgen del Camino \(León\))\s*$', '', b[0]).strip()
        nombre = ' '.join(w.capitalize() if w.isupper() and len(w) > 2 else w for w in nombre.split())
        nombre = re.sub(r'\b(DE|LA|EL|DEL|Del|De|La|El|Y)\b', lambda m: m.group(1).lower(), nombre); nombre = nombre[0].upper() + nombre[1:]
        dire = next((l for l in b[1:3] if re.search(r'\d{5}|C/|Avda|Plaza|Pol\.', l)), '')
        cp = (re.search(r'\b(24\d{3})\b', dire) or [None, ''])[1]
        calle = (re.search(r'((?:C/|Avda\.?|Plaza|Pol\.)[^–]*)', dire) or [None, ''])[1].strip(' –')
        texto = ' / '.join(b[1:])
        h = empty_season(); obs = []; cats = None; solo_cab = False; en_nota = False; complejo = bool(re.search(r'invierno|verano', _plano(texto)) and not re.search(r'^\*', texto))
        for l in b[1:]:
            p = _plano(l)
            if l.startswith('*') or re.match(r'^(junio|julio|agosto|en |\(|excepto)', p):
                obs.append(l.strip('* ')); en_nota = True; continue
            if en_nota and not any(re.match(r, p) for r, _ in CAB):
                obs.append(l); continue
            en_nota = False
            c = next((v for r, v in CAB if re.match(r, p)), None)
            if c:
                cats = (cats or ()) + c if (cats and solo_cab and re.match(r'^(sabados|/|y sabados)', p)) else c
                hs = horas(l); solo_cab = not hs
            else:
                hs = horas(l) if cats else []
                if hs: solo_cab = False
            if re.match(r'^solo festivos', p): obs.append(l); continue
            for hh in hs:
                for c2 in cats or ():
                    if c2 == 'lab':
                        for x in range(5):
                            if hh not in h['lab'][x]: h['lab'][x].append(hh)
                    elif hh not in h[c2]: h[c2].append(hh)
        for l2 in h['lab'] + [h['visp'], h['fest']]: l2.sort()
        if re.search(r'en invierno|en verano|horario oficial de (invierno|verano)|meses de (verano|invierno)', _plano(texto)):
            h = empty_season(); obs = ['Horario publicado por la diócesis: ' + texto]
        if not (any(h['lab']) or h['visp'] or h['fest']) and not obs: continue
        out.append(registro('le', nombre, nombre, 'León', 'León', 'León', 'Diócesis de León', URL, {'inv': h, 'ver': h},
                            calle=calle, cp=cp, texto=texto, obs=' '.join(obs)[:400]))
    return out, []


if __name__ == '__main__':
    o, f = run(); print(len(o))
    for x in o: print(x['nombre'], '|', x['calle'], '|', x['h']['inv']['lab'][0], x['h']['inv']['visp'], x['h']['inv']['fest'], '|', x['obs'][:70])
