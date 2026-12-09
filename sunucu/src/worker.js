// küçükharf sunucusu: anonim yorumlar + yazarların yazı masası.
//
// herkese açık
//   GET    /yorumlar?yazi=slug
//   POST   /yorumlar
// hesaplar (google / github)
//   GET    /oturum/durum                    hangi giriş yolları açık
//   GET    /oturum/:saglayici/basla?davet=  sağlayıcıya yönlendirir
//   GET    /oturum/:saglayici/donus         sağlayıcı buraya döner → masa/#oturum=<anahtar>
//   POST   /oturum/cikis
//   GET    /davet/:anahtar                  davet kimin için
// giriş gerektiren (Authorization: Bearer <oturum anahtarı>; eski giriş açıksa şifreler de)
//   POST   /giris
//   GET    /masa/yazilar                    benim taslaklarım ve yayındaki yazılarım
//   GET    /masa/taslak/:id
//   POST   /masa/taslak                     kaydet (id varsa günceller)
//   DELETE /masa/taslak/:id
//   POST   /masa/ac          {dosya}        yayındaki bir yazıyı düzenlemek için aç
//   POST   /masa/yayinla     {id}           taslağı github'a yaz → site kendini kurar
//   POST   /masa/kaldir      {dosya}        yazıyı yayından kaldır
//   POST   /masa/gorsel      {ad, veri}     görsel yükle (base64)
//   GET    /masa/yorumlar                   yazılarıma gelen yorumlar
//   DELETE /masa/yorumlar/:id   POST /masa/yorumlar/:id/geri
// yalnızca editör
//   GET    /masa/yazarlar    POST /masa/yazarlar
//   POST   /masa/yazarlar/:id/davet         tek kullanımlık davet linki (7 gün)
//   POST   /masa/yazarlar/:id/durum {aktif}
//   POST   /masa/yazarlar/:id/hesaplari-coz bağlı google/github hesaplarını ayır
// yalnızca kurucu (EDITOR_ID)
//   POST   /masa/yazarlar/:id/rol {rol}     editör yap / yazar yap
//   POST   /masa/eski-giris {kapali}        ortak yazar şifresini ve editör şifresini kapat
//
// gizli değerler: YONETIM_SIFRESI (eski editör şifresi), YAZAR_SIFRESI (eski ortak şifre), TURNSTILE_SECRET,
//   YAZI_TOKENI (github), GITHUB_ISTEMCI_ID / GITHUB_ISTEMCI_SIRRI, GOOGLE_ISTEMCI_ID / GOOGLE_ISTEMCI_SIRRI
// yerelde: .dev.vars içine GELISTIRME=1 ve GITHUB_API=http://localhost:8790 (sahte-github.mjs)

const SINIR = { ad: 60, yorum: 3000, onDakikada: 3, gunde: 20, baslik: 200, yazi: 300000, gorsel: 4 * 1024 * 1024 };
const SLUG = /^[a-z0-9][a-z0-9-]{0,150}$/;
const KIMLIK = /^[a-z0-9][a-z0-9-]{0,40}$/;

export default {
  async fetch(istek, env) {
    const url = new URL(istek.url);
    const koken = istek.headers.get('origin') || '';
    const cors = {
      'access-control-allow-origin': [env.SITE, 'http://localhost:8080'].includes(koken) ? koken : env.SITE,
      'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS',
      'access-control-allow-headers': 'content-type, authorization, x-yazar',
      'access-control-max-age': '86400',
      vary: 'origin',
    };
    const cevap = (veri, durum = 200) =>
      new Response(JSON.stringify(veri), {
        status: durum,
        headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...cors },
      });
    if (istek.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

    try {
      const yol = url.pathname.replace(/\/+$/, '') || '/';
      const yontem = istek.method;
      const govde = yontem === 'POST' ? await istek.json().catch(() => ({})) : {};
      const kim0 = await kimlik(istek, env);
      const kim = kim0?.rol === 'secici' && yol !== '/giris' ? null : kim0;
      const c = { env, istek, kim, govde, url };

      for (const [y, p, f] of YOLLAR) {
        if (y !== yontem) continue;
        const m = yol.match(p);
        if (m) {
          const sonuc = await f(c, ...m.slice(1));
          return sonuc instanceof Response ? sonuc : cevap(sonuc);
        }
      }
      throw new Hata('bulunamadı.', 404);
    } catch (e) {
      if (e instanceof Hata) return cevap({ hata: e.message, ...(e.ek || {}) }, e.durum);
      console.error(e);
      return cevap({ hata: 'sunucu bir anlığına kendini kaybetti. biraz sonra tekrar dene.' }, 500);
    }
  },
};

class Hata extends Error {
  constructor(mesaj, durum = 400, ek = null) {
    super(mesaj);
    this.durum = durum;
    this.ek = ek;
  }
}
const girisGerek = (kim) => {
  if (!kim) throw new Hata('giriş yapman gerekiyor.', 401);
  return kim;
};
const editorGerek = (kim) => {
  if (girisGerek(kim).rol !== 'editor') throw new Hata('bunu yalnızca editör yapabilir.', 403);
  return kim;
};
const kurucuGerek = (kim) => {
  if (!editorGerek(kim).kurucu) throw new Hata('bunu yalnızca kurucu yapabilir.', 403);
  return kim;
};
// bir editör başka bir editöre ya da kurucuya dokunamaz; yalnızca kurucu ya da kişinin kendisi
async function hedefDenetle(env, kim, id) {
  const y = await env.VT.prepare('SELECT id, ad, rol, aktif FROM yazarlar WHERE id = ?').bind(id).first();
  if (!y) throw new Hata('yazar bulunamadı.', 404);
  if (id === env.EDITOR_ID && !kim.kurucu) throw new Hata('kurucunun hesabına yalnızca kurucu dokunabilir.', 403);
  if (y.rol === 'editor' && id !== kim.id && !kim.kurucu) throw new Hata('başka bir editörün hesabını yalnızca kurucu yönetebilir.', 403);
  return y;
}

// ===========================================================================
const YOLLAR = [
  // --- yorumlar (herkese açık) --------------------------------------------
  ['GET', /^\/yorumlar$/, async ({ env, url }) => {
    const yazi = url.searchParams.get('yazi') || '';
    if (!SLUG.test(yazi)) throw new Hata('yazı adı geçersiz.');
    const { results } = await env.VT.prepare(
      'SELECT id, ad, metin, tarih, yazar FROM yorumlar WHERE yazi = ? AND silindi = 0 ORDER BY id'
    ).bind(yazi).all();
    return { yorumlar: results };
  }],

  ['POST', /^\/yorumlar$/, async ({ env, istek, kim, govde: g }) => {
    if (g.tuzak) return { tamam: true };
    const yazi = String(g.yazi || '');
    const ad = kim ? kim.ad : String(g.ad || '').replace(/\s+/g, ' ').trim().slice(0, SINIR.ad);
    const metin = String(g.metin || '').replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    if (!SLUG.test(yazi)) throw new Hata('yazı adı geçersiz.');
    if (metin.length < 2) throw new Hata('yorum boş görünüyor; bir şeyler yazıp tekrar gönder.');
    if (metin.length > SINIR.yorum) throw new Hata(`yorum en fazla ${SINIR.yorum} karakter olabilir.`);

    const iz = await izCikar(istek, env);
    if (!kim) {
      const bot = await botDegil(g.dogrulama, istek, env);
      if (!bot.tamam) throw new Hata('insan olduğundan şüphemiz yok ama bot doğrulaması takıldı. sayfayı yenileyip tekrar dene.', 403, { sebep: bot.sebep });
      const son = await env.VT.prepare(
        `SELECT SUM(tarih > strftime('%Y-%m-%dT%H:%M:%fZ','now','-10 minutes')) AS on_dk, COUNT(*) AS gun
         FROM yorumlar WHERE iz = ? AND tarih > strftime('%Y-%m-%dT%H:%M:%fZ','now','-1 day')`
      ).bind(iz).first();
      if ((son?.on_dk || 0) >= SINIR.onDakikada) throw new Hata('bir soluklan: kısa sürede çok yorum geldi. birkaç dakika sonra tekrar dene.', 429);
      if ((son?.gun || 0) >= SINIR.gunde) throw new Hata('bugünlük bu kadar, yorum sınırı doldu. yarın yine bekleriz.', 429);
    }
    if (env.GELISTIRME !== '1' && !(await siteYazilari(env)).some((y) => y.slug === yazi)) throw new Hata('böyle bir yazı yok.', 404);

    const yorum = await env.VT.prepare(
      'INSERT INTO yorumlar (yazi, ad, metin, iz, yazar) VALUES (?, ?, ?, ?, ?) RETURNING id, ad, metin, tarih, yazar'
    ).bind(yazi, ad || null, metin, iz, kim ? kim.id : null).first();
    return { yorum };
  }],

  // --- hesaplar ------------------------------------------------------------------
  ['GET', /^\/oturum\/durum$/, async ({ env }) => ({
    saglayicilar: Object.keys(SAGLAYICILAR).filter((s) => saglayiciHazir(env, s)),
    eski: await eskiGirisAcik(env),
  })],

  ['GET', /^\/oturum\/(github|google)\/basla$/, async ({ env, url }, s) => {
    if (!saglayiciHazir(env, s)) return masayaDon(env, { hata: `${s} ile giriş henüz kurulmadı.` });
    const davet = url.searchParams.get('davet') || null;
    await env.VT.prepare("DELETE FROM durumlar WHERE bitis < strftime('%Y-%m-%dT%H:%M:%fZ','now')").run();
    const durum = rastgele();
    await env.VT.prepare(
      "INSERT INTO durumlar (ozet, saglayici, davet, bitis) VALUES (?, ?, ?, strftime('%Y-%m-%dT%H:%M:%fZ','now','+10 minutes'))"
    ).bind(await ozet(durum), s, davet ? await ozet(davet) : null).run();
    return Response.redirect(SAGLAYICILAR[s].yetki(env, donusAdresi(url, s), durum), 302);
  }],

  ['GET', /^\/oturum\/(github|google)\/donus$/, async ({ env, url }, s) => {
    try {
      const d = await env.VT.prepare(
        "DELETE FROM durumlar WHERE ozet = ? AND saglayici = ? AND bitis > strftime('%Y-%m-%dT%H:%M:%fZ','now') RETURNING davet"
      ).bind(await ozet(url.searchParams.get('state') || ''), s).first();
      if (!d) throw new Hata('giriş yarıda kaldı ya da çok uzun sürdü. baştan dene.');
      if (url.searchParams.get('error')) throw new Hata('giriş iptal edildi.');
      const kod = url.searchParams.get('code');
      if (!kod) throw new Hata('sağlayıcıdan kod gelmedi. baştan dene.');
      const kisi = await SAGLAYICILAR[s].kim(env, kod, donusAdresi(url, s));

      let yazarId;
      if (d.davet) {
        const dv = await env.VT.prepare(
          "SELECT yazar FROM davetler WHERE ozet = ? AND kullanildi IS NULL AND bitis > strftime('%Y-%m-%dT%H:%M:%fZ','now')"
        ).bind(d.davet).first();
        if (!dv) throw new Hata('bu davet linki kullanılmış ya da süresi dolmuş. editörden yenisini iste.');
        const bagli = await env.VT.prepare('SELECT yazar FROM hesaplar WHERE saglayici = ? AND dis_id = ?').bind(s, kisi.id).first();
        if (bagli && bagli.yazar !== dv.yazar) throw new Hata(`bu ${s} hesabı zaten başka bir yazara bağlı.`);
        await env.VT.batch([
          env.VT.prepare('INSERT OR REPLACE INTO hesaplar (saglayici, dis_id, yazar, gorunen) VALUES (?, ?, ?, ?)').bind(s, kisi.id, dv.yazar, kisi.gorunen),
          env.VT.prepare("UPDATE davetler SET kullanildi = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE ozet = ?").bind(d.davet),
        ]);
        yazarId = dv.yazar;
      } else {
        const h = await env.VT.prepare('SELECT yazar FROM hesaplar WHERE saglayici = ? AND dis_id = ?').bind(s, kisi.id).first();
        if (!h) throw new Hata(`bu ${s} hesabı henüz bir yazara bağlı değil. editörden davet linki iste.`);
        yazarId = h.yazar;
        await env.VT.prepare('UPDATE hesaplar SET gorunen = ? WHERE saglayici = ? AND dis_id = ?').bind(kisi.gorunen, s, kisi.id).run();
      }
      const y = await env.VT.prepare('SELECT aktif FROM yazarlar WHERE id = ?').bind(yazarId).first();
      if (!y?.aktif) throw new Hata('bu yazar devre dışı bırakılmış. editöre yaz.');

      const anahtar = rastgele();
      await env.VT.batch([
        env.VT.prepare("DELETE FROM oturumlar WHERE bitis < strftime('%Y-%m-%dT%H:%M:%fZ','now')"),
        env.VT.prepare("INSERT INTO oturumlar (ozet, yazar, bitis) VALUES (?, ?, strftime('%Y-%m-%dT%H:%M:%fZ','now','+60 days'))").bind(await ozet(anahtar), yazarId),
      ]);
      return masayaDon(env, { oturum: anahtar });
    } catch (e) {
      if (!(e instanceof Hata)) console.error(e);
      return masayaDon(env, { hata: e instanceof Hata ? e.message : 'giriş sırasında bir şeyler ters gitti. biraz sonra tekrar dene.' });
    }
  }],

  ['POST', /^\/oturum\/cikis$/, async ({ env, istek }) => {
    const t = (istek.headers.get('authorization') || '').replace(/^Bearer\s+/, '').trim();
    if (t) await env.VT.prepare('DELETE FROM oturumlar WHERE ozet = ?').bind(await ozet(t)).run();
    return { tamam: true };
  }],

  ['GET', /^\/davet\/([\w-]{20,60})$/, async ({ env }, anahtar) => {
    const d = await env.VT.prepare(
      `SELECT y.ad FROM davetler d JOIN yazarlar y ON y.id = d.yazar
       WHERE d.ozet = ? AND d.kullanildi IS NULL AND d.bitis > strftime('%Y-%m-%dT%H:%M:%fZ','now') AND y.aktif = 1`
    ).bind(await ozet(anahtar)).first();
    if (!d) throw new Hata('bu davet linki kullanılmış ya da süresi dolmuş. editörden yenisini iste.', 404);
    return { ad: d.ad };
  }],

  // --- giriş -------------------------------------------------------------------
  ['POST', /^\/giris$/, async ({ env, kim }) => {
    girisGerek(kim);
    if (kim.rol === 'secici') {
      // listeyi depodaki yazarlar.json'la eşitle (editör henüz yazarlar bölümünü açmamış olabilir)
      const f = await gh(env).oku('yazarlar.json').catch(() => null);
      for (const y of f ? JSON.parse(f.metin) : []) {
        if (KIMLIK.test(y.id)) await env.VT.prepare('INSERT OR IGNORE INTO yazarlar (id, ad, tanitim, aktif) VALUES (?, ?, ?, 1)').bind(y.id, String(y.ad || y.id), y.tanitim || null).run();
      }
      const { results } = await env.VT.prepare("SELECT id, ad FROM yazarlar WHERE aktif = 1 AND rol != 'editor' AND id != ? ORDER BY ad").bind(env.EDITOR_ID || '').all();
      return { secim: true, yazarlar: results };
    }
    return { id: kim.id, ad: kim.ad, rol: kim.rol, kurucu: !!kim.kurucu, ortak: !!kim.ortak, eski: !!kim.eski };
  }],

  // --- yazılar -------------------------------------------------------------------
  ['GET', /^\/masa\/yazilar$/, async ({ env, kim }) => {
    girisGerek(kim);
    const editor = kim.rol === 'editor';
    const { results: taslaklar } = await env.VT.prepare(
      'SELECT id, baslik, dosya, yayinlandi, guncellendi FROM taslaklar WHERE yazar = ? ORDER BY guncellendi DESC'
    ).bind(kim.id).all();
    const site = await siteYazilari(env, true);
    const yayinda = site.filter((y) => editor || y.yazar === kim.id);
    return { taslaklar, yayinda };
  }],

  ['GET', /^\/masa\/taslak\/(\d+)$/, async ({ env, kim }, id) => {
    girisGerek(kim);
    return { taslak: await taslakGetir(env, kim, +id) };
  }],

  ['POST', /^\/masa\/taslak$/, async ({ env, kim, govde: g }) => {
    girisGerek(kim);
    const alanlar = taslakAlanlari(g);
    if (g.id) {
      await taslakGetir(env, kim, +g.id);
      const t = await env.VT.prepare(
        `UPDATE taslaklar SET baslik = ?, govde = ?, etiketler = ?, ozet = ?, guncellendi = strftime('%Y-%m-%dT%H:%M:%fZ','now')
         WHERE id = ? RETURNING id, guncellendi`
      ).bind(alanlar.baslik, alanlar.govde, alanlar.etiketler, alanlar.ozet, +g.id).first();
      return { taslak: t };
    }
    const t = await env.VT.prepare(
      'INSERT INTO taslaklar (yazar, baslik, govde, etiketler, ozet) VALUES (?, ?, ?, ?, ?) RETURNING id, guncellendi'
    ).bind(kim.id, alanlar.baslik, alanlar.govde, alanlar.etiketler, alanlar.ozet).first();
    return { taslak: t };
  }],

  ['DELETE', /^\/masa\/taslak\/(\d+)$/, async ({ env, kim }, id) => {
    girisGerek(kim);
    await taslakGetir(env, kim, +id);
    await env.VT.prepare('DELETE FROM taslaklar WHERE id = ?').bind(+id).run();
    return { tamam: true };
  }],

  ['POST', /^\/masa\/ac$/, async ({ env, kim, govde: g }) => {
    girisGerek(kim);
    const dosya = yaziYolu(g.dosya);
    const var_ = await env.VT.prepare('SELECT id FROM taslaklar WHERE yazar = ? AND dosya = ?').bind(kim.id, dosya).first();
    if (var_) return { id: var_.id };
    const f = await gh(env).oku(dosya);
    if (!f) throw new Hata('bu yazı depoda bulunamadı.', 404);
    const { on, govde } = onbilgiAyir(f.metin);
    sahiplikDenetle(kim, on);
    const etiketler = [].concat(on.etiket ?? on.etiketler ?? []).map(String);
    const { baslik, ozet = '' } = on;
    for (const k of ['baslik', 'etiket', 'etiketler', 'ozet']) delete on[k];
    const t = await env.VT.prepare(
      `INSERT INTO taslaklar (yazar, baslik, govde, etiketler, ozet, dosya, onbilgi, yayinlandi)
       VALUES (?, ?, ?, ?, ?, ?, ?, strftime('%Y-%m-%dT%H:%M:%fZ','now')) RETURNING id`
    ).bind(kim.id, String(baslik || ''), govde, JSON.stringify(etiketler), String(ozet), dosya, JSON.stringify(on)).first();
    return { id: t.id };
  }],

  ['POST', /^\/masa\/yayinla$/, async ({ env, kim, govde: g }) => {
    girisGerek(kim);
    const t = await taslakGetir(env, kim, +g.id);
    if (!t.baslik.trim()) throw new Hata('başlıksız yazı da olur ama burada olmaz; yayınlamadan önce bir başlık yaz.');
    if (t.govde.trim().length < 2) throw new Hata('yazı henüz boş; beyaz sayfa yayınlanmıyor.');
    const on = JSON.parse(t.onbilgi || '{}');
    const github = gh(env);
    let dosya = t.dosya;
    let sha;
    if (dosya) {
      const f = await github.oku(dosya);
      if (f) {
        sahiplikDenetle(kim, onbilgiAyir(f.metin).on);
        sha = f.sha;
      }
    } else {
      const tarih = bugun();
      const kok = slugYap(t.baslik) || 'yazi';
      dosya = `yazilar/${tarih}-${kok}.md`;
      for (let n = 2; await github.oku(dosya); n++) dosya = `yazilar/${tarih}-${kok}-${n}.md`;
      on.tarih = tarih;
      on.yazar = kim.id;
    }
    on.tarih ||= bugun();
    on.yazar ||= kim.id;
    const icerik = onbilgiYaz({
      baslik: t.baslik.trim(),
      tarih: on.tarih,
      yazar: on.yazar,
      etiket: JSON.parse(t.etiketler || '[]'),
      ozet: t.ozet.trim() || undefined,
      ...Object.fromEntries(Object.entries(on).filter(([k]) => !['tarih', 'yazar'].includes(k))),
    }) + '\n' + t.govde.replace(/\r\n?/g, '\n').trim() + '\n';
    await github.yaz(dosya, utf8(icerik), `${sha ? 'düzeltme' : 'yeni yazı'}: ${t.baslik.trim()} (${kim.ad})`, sha);
    await env.VT.prepare(
      `UPDATE taslaklar SET dosya = ?, onbilgi = ?, yayinlandi = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?`
    ).bind(dosya, JSON.stringify(on), t.id).run();
    const slug = on.adres || dosya.replace(/^yazilar\//, '').replace(/\.md$/, '').replace(/^\d{4}-\d{2}-\d{2}-/, '');
    return { dosya, adres: `${env.SITE_ADRES}yazi/${slug}/` };
  }],

  ['POST', /^\/masa\/kaldir$/, async ({ env, kim, govde: g }) => {
    girisGerek(kim);
    const dosya = yaziYolu(g.dosya);
    const github = gh(env);
    const f = await github.oku(dosya);
    if (!f) throw new Hata('bu yazı zaten yayında değil.', 404);
    sahiplikDenetle(kim, onbilgiAyir(f.metin).on);
    await github.sil(dosya, f.sha, `yayından kaldırıldı: ${dosya} (${kim.ad})`);
    // düzenleme kopyası taslak olarak kalsın, yazı kaybolmasın
    await env.VT.prepare('UPDATE taslaklar SET dosya = NULL, yayinlandi = NULL WHERE dosya = ?').bind(dosya).run();
    return { tamam: true };
  }],

  ['POST', /^\/masa\/gorsel$/, async ({ env, kim, govde: g }) => {
    girisGerek(kim);
    const uzanti = (String(g.ad || '').match(/\.(jpe?g|png|webp|gif)$/i) || [])[1]?.toLowerCase();
    if (!uzanti) throw new Hata('yalnızca jpg, png, webp ya da gif yüklenebilir.');
    const veri = String(g.veri || '').replace(/^data:[^,]*,/, '');
    if (veri.length * 0.75 > SINIR.gorsel) throw new Hata('görsel 4 mb’tan büyük olamaz.');
    const ad = slugYap(String(g.ad).replace(/\.[^.]+$/, '')).slice(0, 40) || 'gorsel';
    const dosya = `${kim.id}/${Date.now().toString(36)}-${ad}.${uzanti === 'jpeg' ? 'jpg' : uzanti}`;
    await gh(env).yaz(`dosyalar/${dosya}`, veri, `görsel: ${dosya}`, undefined, true);
    return { yol: dosya };
  }],

  // --- yorum yönetimi ----------------------------------------------------------------
  ['GET', /^\/masa\/yorumlar$/, async ({ env, kim }) => {
    girisGerek(kim);
    const site = await siteYazilari(env);
    const benim = kim.rol === 'editor' ? null : site.filter((y) => y.yazar === kim.id).map((y) => y.slug).slice(0, 90);
    if (benim && !benim.length) return { yorumlar: [] };
    const kosul = benim ? `WHERE yazi IN (${benim.map(() => '?').join(',')})` : '';
    const { results } = await env.VT.prepare(
      `SELECT id, yazi, ad, metin, tarih, yazar, silindi FROM yorumlar ${kosul} ORDER BY id DESC LIMIT 300`
    ).bind(...(benim || [])).all();
    return { yorumlar: results };
  }],

  ['DELETE', /^\/masa\/yorumlar\/(\d+)$/, async (c, id) => yorumDurumu(c, +id, 1)],
  ['POST', /^\/masa\/yorumlar\/(\d+)\/geri$/, async (c, id) => yorumDurumu(c, +id, 0)],

  // --- yazarlar (editör) ----------------------------------------------------------------
  ['GET', /^\/masa\/yazarlar$/, async ({ env, kim }) => {
    editorGerek(kim);
    // depodaki yazarlar.json'da olup burada olmayanları ekle (blogger'dan taşınanlar gibi)
    const f = await gh(env).oku('yazarlar.json').catch(() => null);
    for (const y of f ? JSON.parse(f.metin) : []) {
      if (KIMLIK.test(y.id)) {
        await env.VT.prepare('INSERT OR IGNORE INTO yazarlar (id, ad, tanitim, aktif) VALUES (?, ?, ?, 1)')
          .bind(y.id, String(y.ad || y.id), y.tanitim || null).run();
        if (y.id === kim.id) await env.VT.prepare('UPDATE yazarlar SET ad = ?, tanitim = ? WHERE id = ? AND ad = id').bind(String(y.ad || y.id), y.tanitim || null, y.id).run();
      }
    }
    const { results } = await env.VT.prepare(
      `SELECT y.id, y.ad, y.tanitim, y.rol, y.aktif,
              (SELECT group_concat(h.saglayici || ':' || coalesce(h.gorunen, ''), '|') FROM hesaplar h WHERE h.yazar = y.id) AS hesaplar
       FROM yazarlar y ORDER BY y.id = ? DESC, y.rol = 'editor' DESC, y.ad`
    ).bind(env.EDITOR_ID || '').all();
    for (const y of results) {
      y.hesaplar = y.hesaplar ? y.hesaplar.split('|').map((h) => { const [saglayici, ...g] = h.split(':'); return { saglayici, gorunen: g.join(':') }; }) : [];
      y.kurucu = y.id === env.EDITOR_ID;
    }
    return { yazarlar: results, eski: await eskiGirisAcik(env), saglayicilar: Object.keys(SAGLAYICILAR).filter((s) => saglayiciHazir(env, s)) };
  }],

  ['POST', /^\/masa\/yazarlar$/, async ({ env, kim, govde: g }) => {
    editorGerek(kim);
    const ad = String(g.ad || '').replace(/\s+/g, ' ').trim().slice(0, 80);
    const tanitim = String(g.tanitim || '').trim().slice(0, 600) || null;
    if (!ad) throw new Hata('yazarın adını yaz.');
    let id = g.id ? String(g.id) : null;
    if (id) {
      const r = await env.VT.prepare('UPDATE yazarlar SET ad = ?, tanitim = ? WHERE id = ?').bind(ad, tanitim, id).run();
      if (!r.meta.changes) throw new Hata('yazar bulunamadı.', 404);
    } else {
      const kok = slugYap(ad).slice(0, 30) || 'yazar';
      id = kok;
      for (let n = 2; await env.VT.prepare('SELECT 1 FROM yazarlar WHERE id = ?').bind(id).first(); n++) id = `${kok}-${n}`;
      await env.VT.prepare('INSERT INTO yazarlar (id, ad, tanitim) VALUES (?, ?, ?)').bind(id, ad, tanitim).run();
    }
    await yazarlarDosyasi(env, kim);
    return { id };
  }],

  ['POST', /^\/masa\/yazarlar\/([a-z0-9-]+)\/davet$/, async ({ env, kim }, id) => {
    editorGerek(kim);
    const y = await hedefDenetle(env, kim, id);
    if (!y.aktif) throw new Hata('devre dışı bir yazara davet gönderilemez; önce etkinleştir.');
    const anahtar = rastgele();
    await env.VT.batch([
      env.VT.prepare('DELETE FROM davetler WHERE yazar = ? AND kullanildi IS NULL').bind(id),
      env.VT.prepare("INSERT INTO davetler (ozet, yazar, bitis) VALUES (?, ?, strftime('%Y-%m-%dT%H:%M:%fZ','now','+7 days'))").bind(await ozet(anahtar), id),
    ]);
    return { anahtar };
  }],

  ['POST', /^\/masa\/yazarlar\/([a-z0-9-]+)\/durum$/, async ({ env, kim, govde: g }, id) => {
    editorGerek(kim);
    if (id === kim.id) throw new Hata('kendini devre dışı bırakamazsın; editörsüz defter olmaz.');
    await hedefDenetle(env, kim, id);
    const ops = [env.VT.prepare('UPDATE yazarlar SET aktif = ? WHERE id = ?').bind(g.aktif ? 1 : 0, id)];
    if (!g.aktif) ops.push(env.VT.prepare('DELETE FROM oturumlar WHERE yazar = ?').bind(id), env.VT.prepare('DELETE FROM davetler WHERE yazar = ?').bind(id));
    await env.VT.batch(ops);
    return { tamam: true };
  }],

  ['POST', /^\/masa\/yazarlar\/([a-z0-9-]+)\/hesaplari-coz$/, async ({ env, kim }, id) => {
    editorGerek(kim);
    await hedefDenetle(env, kim, id);
    await env.VT.batch([
      env.VT.prepare('DELETE FROM hesaplar WHERE yazar = ?').bind(id),
      env.VT.prepare('DELETE FROM oturumlar WHERE yazar = ?').bind(id),
    ]);
    return { tamam: true };
  }],

  ['POST', /^\/masa\/yazarlar\/([a-z0-9-]+)\/rol$/, async ({ env, kim, govde: g }, id) => {
    kurucuGerek(kim);
    if (id === env.EDITOR_ID) throw new Hata('kurucu her zaman editördür.');
    const rol = g.rol === 'editor' ? 'editor' : 'yazar';
    const r = await env.VT.prepare('UPDATE yazarlar SET rol = ? WHERE id = ?').bind(rol, id).run();
    if (!r.meta.changes) throw new Hata('yazar bulunamadı.', 404);
    return { tamam: true };
  }],

  ['POST', /^\/masa\/eski-giris$/, async ({ env, kim, govde: g }) => {
    kurucuGerek(kim);
    if (g.kapali) {
      const ben = await env.VT.prepare('SELECT 1 FROM hesaplar WHERE yazar = ?').bind(kim.id).first();
      if (!ben) throw new Hata('önce kendi google ya da github hesabını bağla; yoksa kapıyı kendine de kapatırsın.');
      await env.VT.prepare("INSERT OR REPLACE INTO ayarlar (ad, deger) VALUES ('eski_giris', 'kapali')").run();
    } else {
      await env.VT.prepare("DELETE FROM ayarlar WHERE ad = 'eski_giris'").run();
    }
    return { eski: !g.kapali };
  }],
];

// ===========================================================================
// kimlik

async function kimlik(istek, env) {
  const b = istek.headers.get('authorization') || '';
  if (!b.startsWith('Bearer ')) return null;
  const t = b.slice(7).trim();
  if (!t) return null;
  const kurucu = env.EDITOR_ID || 'editor';
  const o = await env.VT.prepare(
    `SELECT y.id, y.ad, y.rol FROM oturumlar o JOIN yazarlar y ON y.id = o.yazar
     WHERE o.ozet = ? AND o.bitis > strftime('%Y-%m-%dT%H:%M:%fZ','now') AND y.aktif = 1`
  ).bind(await ozet(t)).first();
  if (o) return { ...o, rol: o.id === kurucu ? 'editor' : o.rol, kurucu: o.id === kurucu };
  if (!(await eskiGirisAcik(env))) return null;
  return eskiKimlik(istek, env, t);
}

// ortak yazar şifresi, editör şifresi ve kişisel giriş linkleri: herkes hesabını bağlayınca kurucu kapatır
async function eskiKimlik(istek, env, t) {
  if (env.YONETIM_SIFRESI && (await esit(t, env.YONETIM_SIFRESI))) {
    const id = env.EDITOR_ID || 'editor';
    await env.VT.prepare("INSERT OR IGNORE INTO yazarlar (id, ad, rol) VALUES (?, ?, 'editor')").bind(id, id).run();
    await env.VT.prepare("UPDATE yazarlar SET rol = 'editor', aktif = 1 WHERE id = ?").bind(id).run();
    const y = await env.VT.prepare('SELECT id, ad FROM yazarlar WHERE id = ?').bind(id).first();
    return { ...y, rol: 'editor', kurucu: true, sifreyle: true, eski: true };
  }
  if (env.YAZAR_SIFRESI && (await esit(t, env.YAZAR_SIFRESI))) {
    const secilen = istek.headers.get('x-yazar') || '';
    const y = KIMLIK.test(secilen) ? await env.VT.prepare("SELECT id, ad FROM yazarlar WHERE id = ? AND aktif = 1 AND rol != 'editor'").bind(secilen).first() : null;
    return y ? { ...y, rol: 'yazar', ortak: true, eski: true } : { rol: 'secici' };
  }
  const y = await env.VT.prepare('SELECT id, ad, rol FROM yazarlar WHERE anahtar = ? AND aktif = 1').bind(await ozet(t)).first();
  return y ? { ...y, kurucu: y.id === env.EDITOR_ID, rol: y.id === env.EDITOR_ID ? 'editor' : y.rol, eski: true } : null;
}

async function eskiGirisAcik(env) {
  const a = await env.VT.prepare("SELECT deger FROM ayarlar WHERE ad = 'eski_giris'").first();
  return a?.deger !== 'kapali';
}

// ===========================================================================
// google / github ile giriş (oauth). adresler yerelde denemek için değiştirilebilir.

const SAGLAYICILAR = {
  github: {
    yetki: (env, donus, durum) =>
      `${env.GITHUB_OAUTH || 'https://github.com'}/login/oauth/authorize?` +
      new URLSearchParams({ client_id: env.GITHUB_ISTEMCI_ID, redirect_uri: donus, state: durum, scope: 'read:user', allow_signup: 'true' }),
    async kim(env, kod, donus) {
      const r = await fetch(`${env.GITHUB_OAUTH || 'https://github.com'}/login/oauth/access_token`, {
        method: 'POST',
        headers: { accept: 'application/json', 'content-type': 'application/json', 'user-agent': 'kucukharf-sunucu' },
        body: JSON.stringify({ client_id: env.GITHUB_ISTEMCI_ID, client_secret: env.GITHUB_ISTEMCI_SIRRI, code: kod, redirect_uri: donus }),
      });
      const j = await r.json().catch(() => ({}));
      if (!j.access_token) { console.error('github token', r.status, j.error); throw new Hata('github girişi onaylanmadı. baştan dene.'); }
      const u = await fetch(`${env.GITHUB_API || 'https://api.github.com'}/user`, {
        headers: { authorization: `Bearer ${j.access_token}`, accept: 'application/vnd.github+json', 'user-agent': 'kucukharf-sunucu' },
      });
      const k = await u.json().catch(() => ({}));
      if (!u.ok || !k.id) throw new Hata('github hesabın okunamadı. baştan dene.');
      return { id: String(k.id), gorunen: k.login || null };
    },
  },
  google: {
    yetki: (env, donus, durum) =>
      `${env.GOOGLE_OAUTH || 'https://accounts.google.com'}/o/oauth2/v2/auth?` +
      new URLSearchParams({ client_id: env.GOOGLE_ISTEMCI_ID, redirect_uri: donus, state: durum, response_type: 'code', scope: 'openid email', prompt: 'select_account' }),
    async kim(env, kod, donus) {
      const r = await fetch(env.GOOGLE_TOKEN || 'https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ client_id: env.GOOGLE_ISTEMCI_ID, client_secret: env.GOOGLE_ISTEMCI_SIRRI, code: kod, redirect_uri: donus, grant_type: 'authorization_code' }),
      });
      const j = await r.json().catch(() => ({}));
      if (!j.access_token) { console.error('google token', r.status, j.error); throw new Hata('google girişi onaylanmadı. baştan dene.'); }
      const u = await fetch(env.GOOGLE_KULLANICI || 'https://openidconnect.googleapis.com/v1/userinfo', { headers: { authorization: `Bearer ${j.access_token}` } });
      const k = await u.json().catch(() => ({}));
      if (!u.ok || !k.sub) throw new Hata('google hesabın okunamadı. baştan dene.');
      return { id: String(k.sub), gorunen: k.email || null };
    },
  },
};
const saglayiciHazir = (env, s) => !!(env[`${s.toUpperCase()}_ISTEMCI_ID`] && env[`${s.toUpperCase()}_ISTEMCI_SIRRI`]);
const donusAdresi = (url, s) => `${url.origin}/oturum/${s}/donus`;
function masayaDon(env, veri) {
  const h = new URLSearchParams(veri).toString();
  return new Response(null, { status: 302, headers: { location: `${env.SITE_ADRES}masa/#${h}`, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } });
}

function sahiplikDenetle(kim, on) {
  if (kim.rol === 'editor') return;
  if (on.yazar !== kim.id) throw new Hata('bu yazı senin değil; yalnızca yazarı ya da editör değiştirebilir.', 403);
}

async function taslakGetir(env, kim, id) {
  const t = await env.VT.prepare('SELECT * FROM taslaklar WHERE id = ?').bind(id).first();
  if (!t || t.yazar !== kim.id) throw new Hata('taslak bulunamadı.', 404);
  return t;
}

function taslakAlanlari(g) {
  const baslik = String(g.baslik || '').replace(/\s+/g, ' ').trim().slice(0, SINIR.baslik);
  const govde = String(g.govde || '');
  if (govde.length > SINIR.yazi) throw new Hata('bu yazı romana dönüşmüş; parçalara bölmeyi dene.');
  const etiketler = JSON.stringify(
    [].concat(g.etiketler || []).map((e) => String(e).trim().toLocaleLowerCase('tr').slice(0, 30)).filter(Boolean).slice(0, 8)
  );
  return { baslik, govde, etiketler, ozet: String(g.ozet || '').trim().slice(0, 400) };
}

async function yorumDurumu({ env, kim }, id, silindi) {
  girisGerek(kim);
  const y = await env.VT.prepare('SELECT yazi FROM yorumlar WHERE id = ?').bind(id).first();
  if (!y) throw new Hata('yorum bulunamadı.', 404);
  if (kim.rol !== 'editor') {
    const yazi = (await siteYazilari(env)).find((s) => s.slug === y.yazi);
    if (yazi?.yazar !== kim.id) throw new Hata('yalnızca kendi yazılarına gelen yorumları yönetebilirsin.', 403);
  }
  await env.VT.prepare('UPDATE yorumlar SET silindi = ? WHERE id = ?').bind(silindi, id).run();
  return { tamam: true };
}

async function yazarlarDosyasi(env, kim) {
  const { results } = await env.VT.prepare('SELECT id, ad, tanitim FROM yazarlar ORDER BY eklendi').all();
  const icerik = JSON.stringify(results.map((y) => ({ id: y.id, ad: y.ad, tanitim: y.tanitim || '' })), null, 2) + '\n';
  const github = gh(env);
  const f = await github.oku('yazarlar.json');
  if (f?.metin === icerik) return;
  await github.yaz('yazarlar.json', utf8(icerik), `yazarlar güncellendi (${kim.ad})`, f?.sha);
}

// sitenin kurulumda ürettiği yazı listesi: kim neyi yazmış
let onbellek = { zaman: 0, veri: [] };
async function siteYazilari(env, taze = false) {
  if (!taze && Date.now() - onbellek.zaman < 60_000) return onbellek.veri;
  const r = await fetch(`${env.SITE_ADRES}veri/yazilar.json`, { cf: { cacheTtl: 30 } }).catch(() => null);
  if (r?.ok) onbellek = { zaman: Date.now(), veri: await r.json() };
  return onbellek.veri;
}

// ===========================================================================
// github

function gh(env) {
  const api = env.GITHUB_API || 'https://api.github.com';
  const dal = env.GITHUB_DAL || 'main';
  const h = {
    authorization: `Bearer ${env.YAZI_TOKENI}`,
    accept: 'application/vnd.github+json',
    'user-agent': 'kucukharf-sunucu',
    'x-github-api-version': '2022-11-28',
    'content-type': 'application/json',
  };
  const adres = (yol) => `${api}/repos/${env.GITHUB_REPO}/contents/${yol.split('/').map(encodeURIComponent).join('/')}`;
  const denetle = async (r) => {
    if (r.ok) return r;
    const metin = await r.text();
    console.error('github', r.status, metin);
    if (r.status === 401 || r.status === 403) throw new Hata('github erişim anahtarı (YAZI_TOKENI) geçersiz ya da süresi dolmuş. editöre haber ver.', 502);
    if (r.status === 409) throw new Hata('aynı anda başka bir değişiklik yapıldı. birkaç saniye sonra tekrar dene.', 409);
    throw new Hata('yazı github’a kaydedilemedi. biraz sonra tekrar dene.', 502);
  };
  return {
    async oku(yol) {
      const r = await fetch(`${adres(yol)}?ref=${dal}`, { headers: h });
      if (r.status === 404) return null;
      const j = await (await denetle(r)).json();
      return { sha: j.sha, metin: new TextDecoder().decode(b64coz(j.content || '')) };
    },
    async yaz(yol, icerik, mesaj, sha, zatenBase64 = false) {
      await denetle(
        await fetch(adres(yol), {
          method: 'PUT',
          headers: h,
          body: JSON.stringify({ message: mesaj, branch: dal, content: zatenBase64 ? icerik : b64(icerik), ...(sha ? { sha } : {}) }),
        })
      );
    },
    async sil(yol, sha, mesaj) {
      await denetle(await fetch(adres(yol), { method: 'DELETE', headers: h, body: JSON.stringify({ message: mesaj, sha, branch: dal }) }));
    },
  };
}

const yaziYolu = (d) => {
  const s = String(d || '');
  if (!/^yazilar\/[a-z0-9-]+\.md$/.test(s)) throw new Hata('dosya adı geçersiz.');
  return s;
};

// ===========================================================================
// ön bilgi (front matter): düz "anahtar: değer" satırları

function onbilgiAyir(metin) {
  metin = metin.replace(/\r\n?/g, '\n');
  const m = metin.match(/^---\n([\s\S]*?)\n---\n?/);
  if (!m) return { on: {}, govde: metin };
  const on = {};
  for (const satir of m[1].split('\n')) {
    const k = satir.match(/^([\p{L}_][\p{L}\p{N}_]*):\s*(.*)$/u);
    if (!k) continue;
    let v = k[2].trim();
    if (v.startsWith('"')) {
      try { v = JSON.parse(v); } catch {}
    } else if (v.startsWith('[') && v.endsWith(']')) {
      try { v = JSON.parse(v); } catch {
        v = v.slice(1, -1).split(',').map((x) => x.trim().replace(/^['"]|['"]$/g, '')).filter(Boolean);
      }
    } else if (v === 'true' || v === 'false') v = v === 'true';
    else if (/^\d+$/.test(v) && k[1] !== 'tarih') v = +v;
    else v = v.replace(/^'(.*)'$/, '$1');
    on[k[1]] = v;
  }
  return { on, govde: metin.slice(m[0].length).replace(/^\n+/, '') };
}

function onbilgiYaz(on) {
  const satirlar = ['---'];
  for (const [k, v] of Object.entries(on)) {
    if (v === undefined || v === null || (Array.isArray(v) && !v.length)) continue;
    if (k === 'tarih') satirlar.push(`tarih: ${v}`);
    else if (typeof v === 'boolean' || typeof v === 'number') satirlar.push(`${k}: ${v}`);
    else satirlar.push(`${k}: ${JSON.stringify(v)}`);
  }
  satirlar.push('---', '');
  return satirlar.join('\n');
}

// ===========================================================================
// küçük yardımcılar

const utf8 = (s) => new TextEncoder().encode(s);
function b64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
const b64coz = (s) => Uint8Array.from(atob(s.replace(/\s/g, '')), (c) => c.charCodeAt(0));

function bugun() {
  // istanbul saatiyle bugünün tarihi
  return new Date(Date.now() + 3 * 3600 * 1000).toISOString().slice(0, 10);
}

const slugYap = (s) =>
  String(s)
    .toLocaleLowerCase('tr')
    .replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u')
    .replace(/â/g, 'a').replace(/î/g, 'i').replace(/û/g, 'u')
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    .slice(0, 80).replace(/-$/, '');

function rastgele() {
  const b = crypto.getRandomValues(new Uint8Array(24));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function ozet(s) {
  const t = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(t)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

async function esit(a, b) {
  const [x, y] = await Promise.all([ozet(a), ozet(b)]);
  let fark = 0;
  for (let i = 0; i < x.length; i++) fark |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return fark === 0;
}

async function izCikar(istek, env) {
  const ip = istek.headers.get('cf-connecting-ip') || 'yerel';
  return (await ozet(`${ip}|${env.YONETIM_SIFRESI || ''}`)).slice(0, 24);
}

async function botDegil(jeton, istek, env) {
  if (env.GELISTIRME === '1') return { tamam: true };
  // yapıştırırken araya kaçan boşluk, tırnak, satır sonu gibi şeyleri at
  const gizli = String(env.TURNSTILE_SECRET || '').trim().replace(/^["']|["']$/g, '').trim();
  if (!gizli) return { tamam: false, sebep: 'sunucuda-gizli-anahtar-yok' };
  // site key (herkese açık olan) yanlışlıkla gizli anahtar yerine girilmişse bunu söyle
  if (gizli.length < 30) return { tamam: false, sebep: 'gizli-anahtar-yerine-site-key-girilmis-olabilir' };
  if (!jeton) return { tamam: false, sebep: 'jeton-gelmedi' };
  const f = new FormData();
  f.append('secret', gizli);
  f.append('response', String(jeton));
  const ip = istek.headers.get('cf-connecting-ip');
  if (ip) f.append('remoteip', ip);
  const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: f });
  const sonuc = await r.json();
  const sebep = (sonuc['error-codes'] || []).join(',');
  if (sonuc.success !== true) console.error('turnstile reddetti:', sebep);
  return { tamam: sonuc.success === true, sebep };
}
