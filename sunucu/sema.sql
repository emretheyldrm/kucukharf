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

-- hesaplar: google / github kimliğini bir yazara bağlar
CREATE TABLE IF NOT EXISTS hesaplar (
  saglayici TEXT NOT NULL,              -- 'github' | 'google'
  dis_id    TEXT NOT NULL,              -- sağlayıcının değişmeyen kullanıcı numarası
  yazar     TEXT NOT NULL,
  gorunen   TEXT,                       -- github kullanıcı adı ya da e-posta (yalnızca editör görür)
  eklendi   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (saglayici, dis_id)
);
CREATE INDEX IF NOT EXISTS hesaplar_yazar ON hesaplar (yazar);
-- oturumlar: giriş yapınca verilen anahtarın özeti
CREATE TABLE IF NOT EXISTS oturumlar (
  ozet  TEXT PRIMARY KEY,
  yazar TEXT NOT NULL,
  bitis TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS oturumlar_yazar ON oturumlar (yazar);
-- davetler: tek kullanımlık, süreli linkler
CREATE TABLE IF NOT EXISTS davetler (
  ozet       TEXT PRIMARY KEY,
  yazar      TEXT NOT NULL,
  bitis      TEXT NOT NULL,
  kullanildi TEXT
);
-- oauth gidiş-dönüş durumu (10 dakika yaşar)
CREATE TABLE IF NOT EXISTS durumlar (
  ozet      TEXT PRIMARY KEY,
  saglayici TEXT NOT NULL,
  davet     TEXT,
  bitis     TEXT NOT NULL
);
-- küçük ayarlar: eski_giris = 'kapali'
CREATE TABLE IF NOT EXISTS ayarlar (
  ad    TEXT PRIMARY KEY,
  deger TEXT
);
