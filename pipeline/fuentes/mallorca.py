"""Bisbat de Mallorca: horaris de missa per àrea (https://www.bisbatdemallorca.org/ca/horaris-de-missa/).

La página pública muestra un formulario con seis áreas; al elegir una devuelve una ficha por parroquia con su
dirección y el horario de invierno (hivern) y de verano (estiu), un día y una hora por etiqueta:
  <span class='misa-area-badge'><strong>Diumenge</strong> · 10:00:00</span>
Se envía el mismo formulario que un visitante, área por área."""
import html, http.cookiejar, re, sys, os, time, urllib.parse, urllib.request
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from misas_lib import UA, empty_season
from norm import titulo
from fuentes._comun import registro, txt

URL = 'https://www.bisbatdemallorca.org/ca/horaris-de-missa/'
AREAS = ['Palma-Llevant', 'Palma-Ponent', 'Llevant', 'Migjorn', 'Pla-Nord', 'Tramuntana-Ponent']
DIA = {'dilluns': 0, 'dimarts': 1, 'dimecres': 2, 'dijous': 3, 'divendres': 4, 'dissabte': 5, 'diumenge': 6}
VIA = [(r'^CL\b', 'Carrer'), (r'^PL\b', 'Plaça'), (r'^AV\b', 'Avinguda'), (r'^PS\b', 'Passeig'), (r'^CM\b', 'Camí'),
       (r'^CR\b', 'Carretera'), (r'^RB\b', 'Rambla'), (r'^TR\b', 'Travessia'), (r'^UR\b', 'Urbanització'), (r'^PJ\b', 'Passatge')]


def _abre():
    op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
    op.addheaders = [('User-Agent', UA), ('Accept-Language', 'ca,es')]
    return op


def _lee(op, data=None, tries=3):
    last = None
    for i in range(tries):
        try:
            return op.open(URL, data=data, timeout=60).read().decode('utf8', 'ignore')
        except Exception as e:
            last = e; time.sleep(3 + 4 * i)
    raise last


def temporada(bloque):
    h = empty_season(); raros = []
    for dia, a, b in re.findall(r"<span class='misa-area-badge'><strong>([^<]*)</strong>\s*·\s*(\d{1,2}):(\d{2})", bloque):
        hora = '%02d:%s' % (int(a), b)
        d = DIA.get(txt(dia).lower())
        if d is None: raros.append(hora); continue
        l = h['lab'][d] if d < 5 else h['visp'] if d == 5 else h['fest']
        if hora not in l: l.append(hora)
    for l in h['lab'] + [h['visp'], h['fest']]: l.sort()
    return h, raros


def direccion(s):
    """'CL Joan Munar 14 07004 - PALMA' -> (calle, num, cp, localidad)."""
    s = txt(s)
    m = re.match(r'^(.*?)\s*(\d{5})?\s*-\s*(.+)$', s)
    via, cp, loc = (m.group(1), m.group(2) or '', m.group(3)) if m else (s, '', '')
    num = ''
    n = re.search(r'\s+(s/?n|\d+[A-Za-z]?)$', via, re.I)
    if n: num, via = n.group(1), via[:n.start()]
    for a, b in VIA: via = re.sub(a, b, via)
    via = re.sub(r'\b(\w)(\w*)', lambda m: m.group(1) + m.group(2).lower(), via) if via.isupper() else via
    return via.strip(), num, cp, titulo(loc.strip().lower()) if loc else ''


def run():
    op = _abre()
    p = _lee(op)
    nonce = re.search(r"name='bisbat_misas_por_area_nonce' value='([^']+)'", p).group(1)
    out, fallos = [], []
    for area in AREAS:
        data = urllib.parse.urlencode({'bisbat_misas_por_area_submit': '1', 'bisbat_misas_por_area_nonce': nonce, 'misa-area': area}).encode()
        try: s = _lee(op, data)
        except Exception as e: fallos.append(area + ': ' + str(e)[:80]); continue
        cards = re.findall(r"<article class='misa-area-card'>(.*?)</article>", s, re.S)
        if not cards: fallos.append(area + ': sin fichas'); continue
        for c in cards:
            nom = txt((re.search(r'<h5>(.*?)</h5>', c, re.S) or [None, ''])[1])
            if not nom: continue
            calle, num, cp, loc = direccion((re.search(r"<span class='misa-area-address'>(.*?)</span>", c, re.S) or [None, ''])[1])
            bl = dict(re.findall(r"<section class='misa-area-season-block' data-season='(\w+)'>(.*?)</section>", c, re.S))
            inv, r1 = temporada(bl.get('hivern', ''))
            ver, r2 = temporada(bl.get('estiu', '')) if 'estiu' in bl else (inv, [])
            obs = ''
            if r1 or r2: obs = 'Hay misas sin día indicado en la web del obispado (%s).' % ', '.join(sorted(set(r1 + r2)))
            x = registro('ma', nom + ' ' + loc + ' ' + calle, nom, loc or 'Mallorca', 'Illes Balears', 'Mallorca', 'Bisbat de Mallorca', URL,
                         {'inv': inv, 'ver': ver}, calle=calle, num=num, cp=cp, arciprestazgo=area.replace('-', ' '), obs=obs,
                         idiomas=['es', 'ca'])
            out.append(x)
    return out, fallos


if __name__ == '__main__':
    o, f = run(); print(len(o), 'parroquias; fallos', f)
    for x in o[:8]: print(x['nombre'], '|', x['localidad'], x['calle'], x['num'], x['cp'], '|', x['h']['inv']['lab'], x['h']['inv']['visp'], x['h']['inv']['fest'], '| ver', x['h']['ver']['fest'])
