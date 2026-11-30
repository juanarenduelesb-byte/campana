CREATE TABLE IF NOT EXISTS cambios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  iglesia TEXT NOT NULL,
  nombre_iglesia TEXT NOT NULL,
  tipo TEXT NOT NULL,
  h TEXT NOT NULL,
  obs TEXT NOT NULL DEFAULT '',
  base TEXT NOT NULL DEFAULT '',
  autor TEXT NOT NULL,
  email TEXT NOT NULL,
  rol TEXT NOT NULL,
  motivo TEXT NOT NULL,
  ip TEXT NOT NULL,
  ua TEXT NOT NULL DEFAULT '',
  creado TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  estado TEXT NOT NULL DEFAULT 'activo',
  nota_admin TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS i_cambios_iglesia ON cambios(iglesia, estado, id);
CREATE INDEX IF NOT EXISTS i_cambios_ip ON cambios(ip, creado);
