"""Audio de cada Evangelio con la voz de Google Cloud (Chirp 3 HD, Iapetus, la misma del rosario).

Uso: GCP_TTS_KEY=... python3 pipeline/voz_evangelios.py [--desde AAAA-MM-DD] [--dias N] [--muestra]
Genera site/audio/ev/<clave>.mp3 para los Evangelios que aún no tienen audio, empezando por
los más próximos en el calendario, y marca "a": 1 en site/data/ev/<clave>.json.
Cada audio: «Lectura del santo Evangelio según san …» + texto + «Palabra del Señor.»
Se comprime a MP3 mono de 32 kbps (voz), que pesa poco y se oye bien.
"""
import argparse, base64, time, urllib.error, datetime as dt, json, os, re, subprocess, sys, tempfile, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EV, AUD = ROOT / 'site/data/ev', ROOT / 'site/audio/ev'
VOZ = 'es-ES-Chirp3-HD-Iapetus'
SAN = {'Mt': 'san Mateo', 'Mc': 'san Marcos', 'Lc': 'san Lucas', 'Jn': 'san Juan'}
ap = argparse.ArgumentParser()
ap.add_argument('--desde', default=dt.date.today().isoformat())
ap.add_argument('--dias', type=int, default=4000)
ap.add_argument('--muestra', action='store_true')
A = ap.parse_args()
KEY = os.environ['GCP_TTS_KEY']

def clave(t):
    h = 0x811c9dc5
    for ch in t.strip():
        h ^= ord(ch); h = (h * 0x01000193) & 0xffffffff
    return f'{h:08x}'

def tts(texto):
    body = json.dumps({'input': {'text': texto}, 'voice': {'languageCode': 'es-ES', 'name': VOZ},
                       'audioConfig': {'audioEncoding': 'MP3', 'speakingRate': 0.95}}).encode()
    req = urllib.request.Request('https://texttospeech.googleapis.com/v1/text:synthesize', body,
                                 {'content-type': 'application/json', 'x-goog-api-key': KEY})
    for intento in range(5):  # la red a veces corta: se reintenta
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                return base64.b64decode(json.load(r)['audioContent'])
        except (OSError, urllib.error.URLError) as e:
            if intento == 4 or getattr(e, 'code', 0) in (400, 403): raise
            time.sleep(3 * (intento + 1))

def trozos(texto, maxb=4200):
    """La API admite unos 5000 bytes por petición: se corta por frases."""
    frases = re.split(r'(?<=[.;:?!])\s+', texto)
    out, cur = [], ''
    for f in frases:
        if len((cur + ' ' + f).encode()) > maxb and cur:
            out.append(cur); cur = f
        else:
            cur = (cur + ' ' + f).strip()
    if cur: out.append(cur)
    return out

# Orden: por fecha de uso a partir de --desde
orden, vistos = [], set()
d0 = dt.date.fromisoformat(A.desde)
for f in sorted((ROOT / 'site/data/liturgia').glob('*.json')):
    for fecha, x in sorted(json.loads(f.read_text()).items()):
        if not (d0 <= dt.date.fromisoformat(fecha) < d0 + dt.timedelta(days=A.dias)): continue
        for k in ('ev', 'alt'):
            r = (x.get(k) or [None])[0]
            if r and r not in vistos and (EV / (clave(r) + '.json')).exists():
                vistos.add(r); orden.append(r)
if A.muestra: orden = orden[:1]

AUD.mkdir(parents=True, exist_ok=True)
hechos = caracteres = 0
for r in orden:
    k = clave(r); fj = EV / (k + '.json'); d = json.loads(fj.read_text())
    mp3 = AUD / (k + '.mp3')
    if mp3.exists() and d.get('a'): continue
    libro = r.split(' ')[0]
    cuerpo = ' '.join(t for _, _, t in d['v'])
    texto = f'Lectura del santo Evangelio según {SAN[libro]}. ' + cuerpo + ' Palabra del Señor.'
    partes = [tts(t) for t in trozos(texto)]
    caracteres += len(texto)
    with tempfile.TemporaryDirectory() as tmp:
        lista = Path(tmp) / 'l.txt'
        for i, b in enumerate(partes): (Path(tmp) / f'{i}.mp3').write_bytes(b)
        lista.write_text(''.join(f"file '{tmp}/{i}.mp3'\n" for i in range(len(partes))))
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', str(lista),
                        '-ac', '1', '-ar', '24000', '-b:a', '32k', str(mp3)], check=True)
    d['a'] = 1; fj.write_text(json.dumps(d, ensure_ascii=False))
    hechos += 1
    print(f'{hechos}/{len(orden)} {r} ({mp3.stat().st_size // 1024} KB)', file=sys.stderr, flush=True)
print('hechos', hechos, 'caracteres', caracteres, file=sys.stderr)
