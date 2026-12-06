"""Bisbat de Vic: horaris de misses (https://www.bisbatvic.org/ca/misses, 29 páginas).

Cada ficha trae la dirección y bloques «Horari de tot l'any», «d'hivern» o «d'estiu», con filas
«Laborables», «Vigílies» y «Diumenges i festius» y el texto de las horas.
Criterio: lo semanal entra en el horario; lo mensual, anual u ocasional va a las observaciones."""
import html, re, sys, os, time
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from misas_lib import get, empty_season
from texto import horas, _plano
from fuentes._comun import registro

BASE = 'https://www.bisbatvic.org'
URL = BASE + '/ca/misses'
CAT = {'laborables': 'lab', 'vigilies': 'visp', 'diumenges i festius': 'fest'}
NO_SEMANAL = r'primer|segon|tercer|quart|\b\dr\b|\dt\b|de cada mes|\bmes\b|ocasional|tancat|no se celebren|festes anuals|de (gener|febrer|marc|abril|maig|juny|juliol|agost|setembre|octubre|novembre|desembre)\b(?! al)|pentacosta|veure horaris|tots sants|nadal'
ESTIU = r'juliol i agost|d.abril al \d+ d.octubre|^\s*\(?estiu'
DIES = {'dl': 0, 'dm': 1, 'dc': 2, 'dj': 3, 'dv': 4, 'dilluns': 0, 'dimarts': 1, 'dimecres': 2, 'dijous': 3, 'divendres': 4}


def t(s): return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', s or ''))).strip()


def fila(cat, texto):
    """-> (horas, días de laborables o None, solo_estiu, nota) ; horas vacío si no es semanal."""
    p = _plano(texto)
    hs = horas(re.sub(r'(\d{1,2})\.(\d{2})', r'\1:\2', texto) + ' ')
    hs += [h for h in ['%02d:00' % int(m) for m in re.findall(r'(?<![\d:.])(\d{1,2})\s*h\b', texto)] if h not in hs]
    hs = sorted(h for h in set(hs) if '06:00' <= h <= '22:30')
    nota = re.findall(r'\(([^)]*)\)', texto)
    if re.search(NO_SEMANAL, re.sub(r'excepte [^)]*', '', p)) or not hs:
        return [], None, False, texto
    estiu = bool(re.search(ESTIU, p))
    d = None
    if cat == 'lab':
        m = [DIES[x] for x in re.findall(r'\b(dl|dm|dc|dj|dv|dilluns|dimarts|dimecres|dijous|divendres)\b', p)]
        if m: d = set(m)
        if "no n'hi ha" in p: d = set(range(5)) - set(m)
    extra = ' '.join(n for n in nota if not re.search(ESTIU + r'|^(dl|dm|dc|dj|dv|ds|,| |i)+$|divendres|dilluns|dimarts|dimecres|dijous', _plano(n)))
    if re.search(r'esglesia|santuari|casal|castella', p): extra = texto
    return hs, d, estiu, extra


def ficha(bloque):
    nom = t((re.search(r'<h1[^>]*>(.*?)</h1>', bloque, re.S) or [None, ''])[1])
    info = re.search(r'Informació i contacte</div></h2>(.*?)</p>', bloque, re.S)
    lin = [t(x) for x in re.split(r'<br\s*/?>', info.group(1) if info else '') if t(x) and not x.strip().startswith('<a')]
    calle = cp = loc = tel = ''
    for l in lin:
        m = re.match(r'^(\d{5})\s+(.+)$', l)
        if m: cp, loc = m.groups(); continue
        if l.lower().startswith('tel'): tel = re.sub(r'^tel\.?\s*', '', l, flags=re.I); continue
        if not cp and not re.match(r'^(Mn\.|Capellà|Diaca|Rector|Rectoria$)', l) and not calle: calle = l
    h = {'inv': empty_season(), 'ver': empty_season()}; obs = []
    hor = (re.search(r'<div class="misses misses-detall">(.*?)<div class="mapa"', bloque, re.S) or [None, bloque])[1]
    eps = [(m.start(), m.group(1)) for m in re.finditer(r'<div class="wrapper (totany|hivern|estiu)">', hor)]
    for m in re.finditer(r'class="label-inline label">([^<]*)</div><div class="field">(.*?)</div>', hor, re.S):
        ep = next((e for pos, e in reversed(eps) if pos < m.start()), 'totany'); lab, campo = m.groups()
        cat = CAT.get(_plano(t(lab)))
        if not cat: continue
        for parr in [x for x in re.split(r'</p>|<br\s*/?>', campo) if t(x)]:
            texto = t(parr)
            if re.search(r'(esglesia|santuari|capella|ermita|casal|nostra senyora|mare de deu|sant |santa |lurdes|residencia)', _plano(texto)) and not re.search(r'castell', _plano(texto)):
                obs.append('%s: %s' % (t(lab), texto)); continue      # misa en otro templo: solo como nota
            hs, d, estiu, nota = fila(cat, texto)
            if not hs:
                if not re.search(r'tancat|no se celebren|veure horaris', _plano(texto)): obs.append('%s: %s' % (t(lab), texto))
                continue
            temps = ['ver'] if (ep == 'estiu' or estiu) else ['inv'] if ep == 'hivern' else ['inv', 'ver']
            for se in temps:
                for hh in hs:
                    if cat == 'lab':
                        for x in (d if d is not None else range(5)):
                            if hh not in h[se]['lab'][x]: h[se]['lab'][x].append(hh)
                    elif hh not in h[se][cat]: h[se][cat].append(hh)
            if nota and nota != texto: obs.append('%s %s: %s' % (t(lab), ', '.join(hs), nota))
            elif nota: obs.append('%s: %s' % (t(lab), nota))
    for s in h.values():
        for l in s['lab'] + [s['visp'], s['fest']]: l.sort()
    hor = (re.search(r'<div class="misses misses-detall">(.*?)<div class="mapa"', bloque, re.S) or [None, ''])[1]
    cerrado = bool(re.search(r'tancat provisionalment|no se celebren misses', _plano(t(hor))))
    return nom, calle, cp, loc, tel, h, obs, cerrado


def run():
    """Las fichas salen del sitemap (el listado paginado repite y salta fichas porque no tiene un orden estable)."""
    mapa = get(BASE + '/sitemap.xml')
    urls = sorted(set(re.findall(r'<loc>(https://www\.bisbatvic\.org/ca/(?:parroquia|santuari|esglesia|capella)/[^<]+)</loc>', mapa)))
    out, fallos = [], []
    for url in urls:
        try: s = get(url)
        except Exception as e: fallos.append(url.rsplit('/', 1)[-1] + ': ' + str(e)[:60]); continue
        time.sleep(0.3)
        nom, calle, cp, loc, tel, h, obs, cerrado = ficha(s)
        if not nom or cerrado: continue
        if not any(any(x['lab']) or x['visp'] or x['fest'] for x in h.values()): continue
        prov = {'08': 'Barcelona', '17': 'Girona', '25': 'Lleida'}.get(cp[:2], 'Barcelona')
        out.append(registro('vi', url.rsplit('/', 1)[-1], nom, loc or nom, prov, 'Vic', 'Bisbat de Vic', url, h,
                            calle=calle, cp=cp, tel=tel, obs=(' · '.join(obs))[:400], idiomas=['es', 'ca']))
    return out, fallos


if __name__ == '__main__':
    o, f = run(); print(len(o), 'iglesias; fallos', f)
    for x in o[:15]: print(x['nombre'], '|', x['localidad'], x['calle'], '|', x['h']['inv']['lab'][2], x['h']['inv']['visp'], x['h']['inv']['fest'], '| ver', x['h']['ver']['fest'], '|', x['obs'][:80])
