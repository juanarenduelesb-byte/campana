-- Comentarios y sugerencias que la gente envía desde el pie de la web
CREATE TABLE IF NOT EXISTS comentarios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tipo TEXT NOT NULL DEFAULT '', nombre TEXT NOT NULL DEFAULT '', email TEXT NOT NULL DEFAULT '',
  mensaje TEXT NOT NULL, pagina TEXT NOT NULL DEFAULT '',
  enviado INTEGER NOT NULL DEFAULT 0,   -- 1 si se mandó también por correo
  leido INTEGER NOT NULL DEFAULT 0,
  ip TEXT NOT NULL DEFAULT '', ua TEXT NOT NULL DEFAULT '',
  creado TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
