ALTER TABLE retiros ADD COLUMN cartas_abiertas INTEGER NOT NULL DEFAULT 0;
ALTER TABLE inscripciones ADD COLUMN cartas_token TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS u_cartas_token ON inscripciones(cartas_token);
CREATE TABLE IF NOT EXISTS cartas (id INTEGER PRIMARY KEY AUTOINCREMENT, insc INTEGER NOT NULL, retiro INTEGER NOT NULL, nombre TEXT NOT NULL, texto TEXT NOT NULL DEFAULT '', archivo BLOB, archivo_nombre TEXT, archivo_tipo TEXT, archivo_bytes INTEGER NOT NULL DEFAULT 0, oculta INTEGER NOT NULL DEFAULT 0, ip TEXT NOT NULL DEFAULT '', creado TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')));
CREATE INDEX IF NOT EXISTS i_cartas_insc ON cartas(insc, id);
CREATE INDEX IF NOT EXISTS i_cartas_retiro ON cartas(retiro);
