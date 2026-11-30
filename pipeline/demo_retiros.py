"""Crea (o borra) los contenidos de ejemplo de Retiros: python pipeline/demo_retiros.py URL CLAVE [--borrar]
Las fotos son ilustraciones generadas aquí (no fotos reales) y todo se marca como «Ejemplo» en la web."""
import sys, io, json, base64, random, math, urllib.request
from PIL import Image, ImageDraw, ImageFilter

W, H = 1200, 800
def grad(d, top, bot):
    for y in range(H):
        t = y / H
        d.line([(0, y), (W, y)], fill=tuple(int(top[i] + (bot[i] - top[i]) * t) for i in range(3)))

def casa(seed, cielo, piedra, tejado, hora):
    random.seed(seed)
    im = Image.new('RGB', (W, H)); d = ImageDraw.Draw(im)
    grad(d, cielo[0], cielo[1])
    if hora == 'tarde': d.ellipse([820, 120, 980, 280], fill=(255, 214, 150))
    for k, col in enumerate([(120, 150, 130), (95, 128, 105)]):
        pts = [(0, 520 - k * 30)] + [(x, 500 - k * 40 + 40 * math.sin(x / (180 + 60 * k) + seed)) for x in range(0, W + 40, 40)] + [(W, H), (0, H)]
        d.polygon(pts, fill=col)
    d.rectangle([0, 600, W, H], fill=(110, 140, 95))
    # edificio
    x0, x1, y0 = 300, 900, 360
    d.rectangle([x0, y0, x1, 640], fill=piedra)
    d.polygon([(x0 - 30, y0), ((x0 + x1) // 2, y0 - 120), (x1 + 30, y0)], fill=tejado)
    # torre
    d.rectangle([x1 - 150, y0 - 170, x1 - 60, 640], fill=tuple(max(0, c - 12) for c in piedra))
    d.polygon([(x1 - 165, y0 - 170), (x1 - 105, y0 - 260), (x1 - 45, y0 - 170)], fill=tejado)
    d.rectangle([x1 - 108, y0 - 300, x1 - 102, y0 - 255], fill=(60, 50, 45)); d.rectangle([x1 - 120, y0 - 288, x1 - 90, y0 - 282], fill=(60, 50, 45))
    d.ellipse([x1 - 125, y0 - 140, x1 - 85, y0 - 100], fill=(70, 60, 55))
    for i in range(6):
        for j in range(2):
            wx, wy = x0 + 40 + i * 70, y0 + 50 + j * 100
            if wx > x1 - 170: continue
            d.rounded_rectangle([wx, wy, wx + 34, wy + 56], 14, fill=(250, 226, 160) if hora == 'tarde' else (70, 90, 110))
    d.rounded_rectangle([(x0 + x1) // 2 - 45, 540, (x0 + x1) // 2 + 20, 640], 30, fill=(90, 60, 45))
    for _ in range(14):
        tx = random.choice([random.randint(20, 270), random.randint(930, 1180)]); ty = random.randint(560, 660)
        d.rectangle([tx - 5, ty, tx + 5, ty + 50], fill=(80, 60, 45)); d.ellipse([tx - 38, ty - 70, tx + 38, ty + 10], fill=(60 + random.randint(0, 30), 105 + random.randint(0, 30), 70))
    return im.filter(ImageFilter.SMOOTH)

def capilla(seed, madera, luz):
    im = Image.new('RGB', (W, H)); d = ImageDraw.Draw(im)
    grad(d, (238, 230, 214), (205, 190, 168))
    for k in range(5):
        x = 140 + k * 230
        d.rectangle([x, 120, x + 40, 620], fill=(225, 214, 196)); d.pieslice([x - 95, 20, x + 135, 240], 180, 360, fill=(232, 222, 205))
    d.rounded_rectangle([540, 120, 660, 360], 60, fill=luz)
    d.rectangle([597, 170, 603, 320], fill=(120, 90, 50)); d.rectangle([565, 210, 635, 216], fill=(120, 90, 50))
    d.rectangle([470, 470, 730, 540], fill=(245, 242, 235)); d.rectangle([470, 540, 730, 560], fill=madera)
    d.rectangle([592, 430, 608, 470], fill=(200, 170, 90)); d.ellipse([588, 420, 612, 436], fill=(255, 230, 150))
    d.rectangle([0, 620, W, H], fill=(170, 140, 110))
    for r in range(4):
        y = 640 + r * 40
        d.rectangle([100 + r * 20, y, 520 - r * 10, y + 16], fill=madera); d.rectangle([680 + r * 10, y, 1100 - r * 20, y + 16], fill=madera)
    return im.filter(ImageFilter.SMOOTH)

def comedor(seed, pared, mantel):
    im = Image.new('RGB', (W, H)); d = ImageDraw.Draw(im)
    grad(d, pared, tuple(max(0, c - 30) for c in pared))
    for i in range(4):
        d.rounded_rectangle([120 + i * 260, 110, 300 + i * 260, 330], 20, fill=(200, 225, 240))
        d.rectangle([207 + i * 260, 110, 213 + i * 260, 330], fill=(235, 235, 230))
    d.rectangle([0, 520, W, H], fill=(160, 125, 95))
    for j in range(2):
        y = 470 + j * 150
        d.rectangle([90, y, 1110, y + 40], fill=mantel)
        for k in range(9):
            cx = 140 + k * 115
            d.ellipse([cx - 22, y + 6, cx + 22, y + 30], fill=(250, 250, 248)); d.rectangle([cx - 20, y + 45, cx + 20, y + 90], fill=(120, 85, 60))
    return im.filter(ImageFilter.SMOOTH)

def b64(im):
    b = io.BytesIO(); im.save(b, 'WEBP', quality=78); return base64.b64encode(b.getvalue()).decode()

olivos = [casa(1, ((150, 190, 225), (225, 235, 240)), (226, 214, 190), (150, 70, 55), 'dia'), capilla(1, (130, 95, 60), (180, 210, 235)), comedor(1, (240, 232, 215), (235, 225, 200))]
sereno = [casa(4, ((240, 170, 120), (250, 225, 190)), (205, 190, 170), (110, 70, 60), 'tarde'), capilla(2, (110, 80, 55), (240, 200, 150)), comedor(2, (228, 236, 230), (215, 230, 220))]

PROG1 = "Viernes\n18:00 Llegada y acogida · 19:30 Misa · 21:00 Cena · 22:00 Adoración\n\nSábado\n9:00 Laudes · 10:00 Primera charla · 12:00 Tiempo de silencio · 14:00 Comida · 17:00 Confesiones · 21:30 Velada\n\nDomingo\n10:00 Última charla · 12:30 Misa de envío · 14:00 Comida y despedida"
data = {
  'usuarios': [
    {'k': 'org1', 'nombre': 'Equipo de Retiros San Andrés', 'rol': 'organizador', 'ciudad': 'Madrid'},
    {'k': 'org2', 'nombre': 'Parroquia de Santa Clara', 'rol': 'organizador', 'ciudad': 'Ávila'},
    {'k': 'cura1', 'nombre': 'P. Javier Montes', 'rol': 'cura', 'ciudad': 'Madrid', 'diocesis': 'Archidiócesis de Madrid', 'bio': 'Acompaño retiros de jóvenes y universitarios desde hace diez años. Ejercicios ignacianos, charlas y confesiones. Hablo inglés.'},
    {'k': 'cura2', 'nombre': 'P. Luis Herrero', 'rol': 'cura', 'ciudad': 'Segovia', 'diocesis': 'Diócesis de Segovia', 'bio': 'Párroco rural. Retiros para matrimonios y familias, y convivencias de confirmación.'},
    {'k': 'esp1', 'nombre': 'Comunidad de Los Olivos', 'rol': 'espacio', 'ciudad': 'Segovia'},
    {'k': 'esp2', 'nombre': 'Asociación Monte Sereno', 'rol': 'espacio', 'ciudad': 'Ávila'},
  ],
  'espacios': [
    {'k': 's1', 'prop': 'esp1', 'nombre': 'Casa de Espiritualidad Los Olivos', 'ciudad': 'La Granja de San Ildefonso (Segovia)', 'direccion': 'Camino del Pinar, s/n',
     'descripcion': 'Casa de retiros a los pies de la sierra, rodeada de pinares. Capilla con capacidad para 90 personas, sala de conferencias, comedor y jardín. A 1 hora de Madrid en coche o autobús.',
     'capacidad': 90, 'habitaciones': 42, 'camas': 88, 'precioPersona': 38, 'precio': 'Pensión completa incluida (desayuno, comida y cena). Ropa de cama incluida; toallas, no.',
     'servicios': 'Capilla, sala de conferencias, comedor, cocina propia, jardín, wifi, aparcamiento, accesible en silla de ruedas', 'entrada': '17:00', 'salida': '16:00',
     'normas': 'Silencio en los pasillos desde las 23:00. No se permite fumar dentro de la casa. Los grupos de menores deben venir con responsables adultos.', 'fotos': [b64(x) for x in olivos], 'ocupado': [[12, 14], [40, 42]]},
    {'k': 's2', 'prop': 'esp2', 'nombre': 'Albergue Monte Sereno', 'ciudad': 'Ávila', 'direccion': 'Carretera de la Sierra, km 4',
     'descripcion': 'Albergue sencillo y acogedor para convivencias y retiros de grupos. Habitaciones de 4 y 6 literas, oratorio y gran salón con chimenea. Ideal para jóvenes y familias.',
     'capacidad': 60, 'habitaciones': 12, 'camas': 60, 'precioNoche': 950, 'precio': 'Precio por noche la casa entera. Cocina equipada para que cocine el grupo, o catering opcional.',
     'servicios': 'Oratorio, salón con chimenea, cocina equipada, zona de juegos, barbacoa, aparcamiento para autobús', 'entrada': '16:00', 'salida': '13:00',
     'normas': 'El grupo deja la casa recogida. Fianza de 200 €.', 'fotos': [b64(x) for x in sereno], 'ocupado': [[26, 28]]},
  ],
  'disponibilidad': [
    {'cura': 'cura1', 'de': 30, 'a': 33, 'tipo': 'libre', 'nota': 'Fin de semana libre'},
    {'cura': 'cura1', 'de': 44, 'a': 47, 'tipo': 'libre', 'nota': 'Fin de semana libre'},
    {'cura': 'cura2', 'de': 18, 'a': 40, 'tipo': 'libre', 'nota': 'Preferiblemente Segovia y Ávila'},
    {'cura': 'cura2', 'de': 8, 'a': 10, 'tipo': 'ocupado', 'nota': ''},
  ],
  'retiros': [
    {'org': 'org1', 'titulo': 'Retiro de Adviento para jóvenes', 'descripcion': 'Un fin de semana para parar, rezar y prepararse para la Navidad. Charlas, adoración, confesiones y buena compañía.',
     'publico': 'Jóvenes y universitarios', 'de': 12, 'a': 14, 'hIni': '18:00', 'hFin': '17:00', 'ciudad': 'Segovia', 'espacio': 's1', 'plazas': 60, 'precio': '95 € (alojamiento y comidas)', 'cura': 'cura1',
     'edadMin': 18, 'edadMax': 35, 'limiteDias': 9, 'programa': PROG1, 'encuentro': 'Autobús desde Plaza de Castilla (Madrid) el viernes a las 16:30. Si vas en coche, aparcamiento en la casa.',
     'llevar': 'Saco de dormir o sábanas, toalla, Biblia y libreta, ropa de abrigo, DNI y tarjeta sanitaria.', 'normas': 'Móviles apagados durante las charlas y la adoración. Respetar el silencio de la noche.',
     'cancelacion': 'Se devuelve el importe íntegro hasta 7 días antes. Después, solo si alguien de la lista de espera ocupa tu plaza.', 'inscritosFicticios': 41},
    {'org': 'org2', 'titulo': 'Fin de semana para matrimonios', 'descripcion': 'Retiro para matrimonios con charlas en pareja, tiempo de oración y espacio para hablar con calma. Hay servicio de cuidado de niños.',
     'publico': 'Matrimonios', 'de': 26, 'a': 28, 'hIni': '17:00', 'hFin': '14:00', 'ciudad': 'Ávila', 'espacio': 's2', 'plazas': 30, 'precio': '140 € por pareja',
     'llevar': 'Ropa cómoda, algo de abrigo y ganas de descansar.', 'encuentro': 'Llegada directa al albergue a partir de las 17:00.', 'cancelacion': 'Devolución íntegra hasta 10 días antes.', 'inscritosFicticios': 12},
  ],
}
if __name__ == '__main__':
    url, clave = sys.argv[1].rstrip('/'), sys.argv[2]
    body = {'borrar': True} if '--borrar' in sys.argv else data
    req = urllib.request.Request(url + '/api/r/admin/demo', data=json.dumps(body).encode(), method='POST', headers={'content-type': 'application/json', 'authorization': 'Bearer ' + clave, 'origin': url, 'user-agent': 'hoyhaymisa-demo/1.0'})
    import ssl
    ctx = ssl.create_default_context() if url.startswith('https://') and 'localhost' not in url else ssl._create_unverified_context()
    print(urllib.request.urlopen(req, context=ctx).read().decode())
    if '--png' in sys.argv:
        for i, im in enumerate(olivos + sereno): im.save(f'/tmp/demo_{i}.png')
