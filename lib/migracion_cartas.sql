-- Cartas para los asistentes (estilo «palancas»): un buzón por persona con dos enlaces,
-- uno para escribir (se reparte a familia y amigos) y otro secreto para leer, que se abre al final del retiro.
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
