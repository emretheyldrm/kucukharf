CREATE TABLE IF NOT EXISTS yazarlar (
  id      TEXT PRIMARY KEY,
  ad      TEXT NOT NULL,
  tanitim TEXT,
  anahtar TEXT UNIQUE,
  rol     TEXT NOT NULL DEFAULT 'yazar',
  aktif   INTEGER NOT NULL DEFAULT 1,
  eklendi TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE TABLE IF NOT EXISTS taslaklar (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  yazar       TEXT NOT NULL,
  baslik      TEXT NOT NULL DEFAULT '',
  govde       TEXT NOT NULL DEFAULT '',
  etiketler   TEXT NOT NULL DEFAULT '[]',
  ozet        TEXT NOT NULL DEFAULT '',
  dosya       TEXT,
  onbilgi     TEXT NOT NULL DEFAULT '{}',
  yayinlandi  TEXT,
  guncellendi TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS taslaklar_yazar ON taslaklar (yazar, guncellendi);
CREATE TABLE IF NOT EXISTS yorumlar (
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  yazi    TEXT    NOT NULL,
  ad      TEXT,
  metin   TEXT    NOT NULL,
  tarih   TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  iz      TEXT,
  yazar   TEXT,
  silindi INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS yorumlar_yazi ON yorumlar (yazi, silindi, id);
CREATE INDEX IF NOT EXISTS yorumlar_iz   ON yorumlar (iz, tarih);
