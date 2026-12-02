-- Misas y oraciones de alabanza aportadas por la gente (y unas pocas iniciales comprobadas en la web de cada parroquia)
CREATE TABLE IF NOT EXISTS alabanza (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  iglesia TEXT NOT NULL,            -- id de la iglesia en site/data
  nombre_iglesia TEXT NOT NULL,
  localidad TEXT NOT NULL DEFAULT '',
  lat REAL NOT NULL, lon REAL NOT NULL,
  tipo TEXT NOT NULL DEFAULT 'misa', -- misa | oracion | otra
  dia INTEGER NOT NULL,             -- 0 lunes … 6 domingo
  frec TEXT NOT NULL DEFAULT 'semanal', -- semanal | 1 | 2 | 3 | 4 | ultimo | varia
  hora TEXT NOT NULL,
  nota TEXT NOT NULL DEFAULT '',
  autor TEXT NOT NULL, email TEXT NOT NULL DEFAULT '', rol TEXT NOT NULL DEFAULT '', motivo TEXT NOT NULL DEFAULT '',
  sustituye INTEGER,                -- id de la entrada que corrige
  estado TEXT NOT NULL DEFAULT 'activo', -- activo | sustituido | retirado | revertido
  nota_admin TEXT NOT NULL DEFAULT '',
  ip TEXT NOT NULL DEFAULT '', ua TEXT NOT NULL DEFAULT '',
  creado TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
CREATE INDEX IF NOT EXISTS alabanza_estado ON alabanza(estado);
CREATE INDEX IF NOT EXISTS alabanza_ip ON alabanza(ip, creado);
