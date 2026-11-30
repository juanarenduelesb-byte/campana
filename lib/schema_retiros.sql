-- Retiros: cuentas, retiros, inscripciones, curas, espacios, reservas y mensajes
CREATE TABLE IF NOT EXISTS usuarios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  nombre TEXT NOT NULL,
  pass TEXT NOT NULL,              -- pbkdf2$iter$sal$hash
  rol TEXT NOT NULL,               -- asistente | organizador | cura | espacio
  nacimiento TEXT NOT NULL,
  ciudad TEXT NOT NULL DEFAULT '',
  diocesis TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  verificado INTEGER NOT NULL DEFAULT 0,
  bloqueado INTEGER NOT NULL DEFAULT 0,
  ics TEXT NOT NULL,               -- token del calendario personal
  creado TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
CREATE TABLE IF NOT EXISTS sesiones (
  token TEXT PRIMARY KEY, usuario INTEGER NOT NULL, expira TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS intentos (ip TEXT NOT NULL, creado TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')));
CREATE INDEX IF NOT EXISTS i_intentos ON intentos(ip, creado);

CREATE TABLE IF NOT EXISTS retiros (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  organizador INTEGER NOT NULL,
  titulo TEXT NOT NULL,
  descripcion TEXT NOT NULL DEFAULT '',
  publico TEXT NOT NULL DEFAULT '',
  inicio TEXT NOT NULL,            -- 2026-12-12T18:00 (hora local de España)
  fin TEXT NOT NULL,
  lugar TEXT NOT NULL DEFAULT '',
  ciudad TEXT NOT NULL DEFAULT '',
  espacio INTEGER,
  plazas INTEGER NOT NULL,
  precio TEXT NOT NULL DEFAULT '',
  cura INTEGER,
  estado TEXT NOT NULL DEFAULT 'publicado',   -- publicado | cancelado
  creado TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
CREATE INDEX IF NOT EXISTS i_retiros_inicio ON retiros(estado, inicio);
CREATE TABLE IF NOT EXISTS inscripciones (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  retiro INTEGER NOT NULL, usuario INTEGER NOT NULL,
  asistente TEXT NOT NULL,         -- nombre de quien va (el propio usuario o un menor a su cargo)
  creado TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  UNIQUE(retiro, usuario, asistente)
);
CREATE TABLE IF NOT EXISTS peticiones (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  retiro INTEGER NOT NULL, cura INTEGER NOT NULL,
  origen TEXT NOT NULL,            -- organizador (invitación) | cura (se ofrece)
  estado TEXT NOT NULL DEFAULT 'pendiente', -- pendiente | aceptada | rechazada | cancelada
  creado TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
CREATE TABLE IF NOT EXISTS disponibilidad (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cura INTEGER NOT NULL, inicio TEXT NOT NULL, fin TEXT NOT NULL,
  tipo TEXT NOT NULL,              -- libre | ocupado
  nota TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS i_disp ON disponibilidad(cura, inicio);

CREATE TABLE IF NOT EXISTS espacios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  propietario INTEGER NOT NULL,
  nombre TEXT NOT NULL, descripcion TEXT NOT NULL DEFAULT '',
  ciudad TEXT NOT NULL DEFAULT '', direccion TEXT NOT NULL DEFAULT '',
  capacidad INTEGER NOT NULL DEFAULT 0,
  precio TEXT NOT NULL DEFAULT '',  -- texto libre: «25 €/persona y noche», «1.200 € el fin de semana»
  servicios TEXT NOT NULL DEFAULT '',
  activo INTEGER NOT NULL DEFAULT 1,
  creado TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
CREATE TABLE IF NOT EXISTS fotos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  espacio INTEGER NOT NULL, tipo TEXT NOT NULL, datos BLOB NOT NULL, orden INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS reservas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  espacio INTEGER NOT NULL, usuario INTEGER NOT NULL,
  retiro INTEGER,
  inicio TEXT NOT NULL, fin TEXT NOT NULL,   -- días: inicio incluido, fin incluido (2026-12-10 .. 2026-12-13)
  estado TEXT NOT NULL,            -- pendiente | confirmada | rechazada | cancelada | bloqueo
  mensaje TEXT NOT NULL DEFAULT '',
  creado TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
CREATE INDEX IF NOT EXISTS i_reservas ON reservas(espacio, estado, inicio);

CREATE TABLE IF NOT EXISTS conversaciones (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  a INTEGER NOT NULL, b INTEGER NOT NULL,     -- a < b
  actualizado TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  UNIQUE(a, b)
);
CREATE TABLE IF NOT EXISTS mensajes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  conv INTEGER NOT NULL, autor INTEGER NOT NULL, texto TEXT NOT NULL,
  creado TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
CREATE INDEX IF NOT EXISTS i_mensajes ON mensajes(conv, id);
CREATE TABLE IF NOT EXISTS leidos (conv INTEGER NOT NULL, usuario INTEGER NOT NULL, ultimo INTEGER NOT NULL, PRIMARY KEY(conv, usuario));

-- Cartas (buzones con enlace para escribir y enlace secreto para leer)
CREATE TABLE IF NOT EXISTS buzones (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  retiro INTEGER NOT NULL,
  inscripcion INTEGER,             -- inscripción de la persona (puede quedar vacía si se anula)
  para TEXT NOT NULL,              -- nombre de quien recibe las cartas
  escribir TEXT NOT NULL UNIQUE,   -- token del enlace para escribir
  leer TEXT NOT NULL UNIQUE,       -- token del enlace para leer
  abierto INTEGER NOT NULL DEFAULT 0,   -- 1 = el organizador ya las ha abierto (si no, se abren solas al terminar el retiro)
  creado TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
CREATE INDEX IF NOT EXISTS i_buzones ON buzones(retiro);
CREATE TABLE IF NOT EXISTS cartas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  buzon INTEGER NOT NULL,
  de TEXT NOT NULL,
  texto TEXT NOT NULL,
  creado TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
CREATE INDEX IF NOT EXISTS i_cartas ON cartas(buzon, id);
