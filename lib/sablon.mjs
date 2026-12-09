// sayfa şablonları. her satır iki sütunlu: solda kenar boşluğu notu, sağda metin.
const AYLAR = ['ocak', 'şubat', 'mart', 'nisan', 'mayıs', 'haziran', 'temmuz', 'ağustos', 'eylül', 'ekim', 'kasım', 'aralık'];

export const kacis = (s = '') =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const gunAy = (d) => `${d.getUTCDate()} ${AYLAR[d.getUTCMonth()]}`;
export const tamTarih = (d) => `${gunAy(d)} ${d.getUTCFullYear()}`;
export const isoTarih = (d) => d.toISOString().slice(0, 10);

const FAVICON =
  'data:image/svg+xml,' +
  encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' rx='6' fill='#120e0c'/><path d='M14 11.5h12M14 18.5h12M14 25.5h8' stroke='#e3d9cf' stroke-width='1.6' stroke-linecap='round'/><path d='M8.5 4v24' stroke='#cdb072' stroke-width='2.2'/></svg>`
  );

function bas({ ayar, kok, baslik, aciklama, url, gorsel, tur = 'website', matematik, gizli, betikler = [] }) {
  const tamBaslik = baslik ? `${baslik} | ${ayar.baslik}` : ayar.baslik;
  return `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<script>try{var t=localStorage.getItem('kh-tema');if(t)document.documentElement.setAttribute('data-theme',t)}catch(e){}</script><script src="${kok}betik/tema.js" defer></script>
<title>${kacis(tamBaslik)}</title>
<meta name="description" content="${kacis(aciklama || ayar.aciklama)}">
<link rel="preload" href="${kok}fontlar/ebgaramond-regular.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${kok}stil/site.css">
${matematik ? `<link rel="stylesheet" href="${kok}katex/katex.min.css">\n` : ''}<link rel="alternate" type="application/rss+xml" title="${kacis(ayar.baslik)}" href="${kok}rss.xml">
<link rel="icon" href="${FAVICON}">
${gizli ? '<meta name="robots" content="noindex, nofollow">\n' : ''}${betikler.map((b) => `<script src="${kok}betik/${b}" defer></script>\n`).join('')}<meta name="theme-color" content="#f3f3f1" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#120e0c" media="(prefers-color-scheme: dark)">
<meta property="og:site_name" content="${kacis(ayar.baslik)}">
<meta property="og:title" content="${kacis(baslik || ayar.baslik)}">
<meta property="og:description" content="${kacis(aciklama || ayar.aciklama)}">
<meta property="og:type" content="${tur}">
${url ? `<meta property="og:url" content="${kacis(url)}">\n<link rel="canonical" href="${kacis(url)}">\n` : ''}${
    gorsel ? `<meta property="og:image" content="${kacis(gorsel)}">\n<meta name="twitter:card" content="summary_large_image">\n` : '<meta name="twitter:card" content="summary">\n'
  }</head>
<body>
<a class="atla" href="#icerik">içeriğe atla</a>
<div class="sayfa">`;
}

function ust({ ayar, kok, etiketler, aktif, kucuk }) {
  const oge = (href, ad) => `<li><a href="${href}"${ad === aktif ? ' aria-current="page"' : ''}>${kacis(ad)}</a></li>`;
  return `
<header class="satir ust${kucuk ? ' ust-kucuk' : ''}">
  <p class="kenar ust-kenar"><span class="slogan">${kacis(ayar.slogan)}</span><button type="button" class="tema-dugmesi" hidden></button></p>
  <div class="metin">
    <p class="isim"><a href="${kok}">${kacis(ayar.baslik)}</a></p>
    <nav aria-label="bölümler"><ul class="etiketler">${etiketler.map((e) => oge(`${kok}etiket/${e.slug}/`, e.ad)).join('')}${oge(`${kok}yazarlar/`, 'yazarlar').replace('<li>', '<li class="ayrik">')}</ul></nav>
  </div>
</header>`;
}

function alt({ ayar, kok, yil }) {
  return `
<footer class="satir alt">
  <p class="kenar"><a href="${kok}rss.xml">rss</a>${ayar.sunucu ? ` <a href="${kok}masa/">yazı masası</a> <a href="${kok}gizlilik/">gizlilik</a>` : ''}</p>
  <p class="metin">${kacis(ayar.baslik)}, ${ayar.baslangicYili}–${yil}</p>
</footer>
</div>
</body>
</html>
`;
}

const yazarBagi = (y, kok) => (y.yazar ? `<a class="yazar" href="${kok}yazar/${y.yazar.id}/">${kacis(y.yazar.ad)}</a>` : '');
const etiketBaglari = (y, kok) => y.etiketler.map((e) => `<a class="etiket" href="${kok}etiket/${e.slug}/">${kacis(e.ad)}</a>`).join('');

function liste(yazilar, kok, { yazarGizle } = {}) {
  const yillar = new Map();
  for (const y of yazilar) {
    const yil = y.tarih.getUTCFullYear();
    if (!yillar.has(yil)) yillar.set(yil, []);
    yillar.get(yil).push(y);
  }
  return [...yillar]
    .map(
      ([yil, ys]) => `
<section class="yil" aria-labelledby="yil-${yil}">
  <div class="satir"><h2 class="kenar yil-no" id="yil-${yil}">${yil}</h2></div>
  ${ys
    .map(
      (y) => `
  <article class="satir giris">
    <p class="kenar"><time datetime="${isoTarih(y.tarih)}">${gunAy(y.tarih)}</time>${yazarGizle ? '' : yazarBagi(y, kok)}${etiketBaglari(y, kok)}</p>
    <div class="metin">
      <h3 class="giris-baslik"><a href="${kok}yazi/${y.slug}/">${kacis(y.baslik)}</a></h3>
      <p class="ozet">${kacis(y.ozet)}</p>
    </div>
  </article>`
    )
    .join('')}
</section>`
    )
    .join('');
}

export function anaSayfa(c) {
  return (
    bas({ ...c, url: c.ayar.adres }) +
    ust(c) +
    `
<main id="icerik">
${c.yazilar.length ? liste(c.yazilar, c.kok) : `<div class="satir"><p class="metin">defter henüz boş. ilk sayfayı birinin açması lazım.</p></div>`}
</main>` +
    alt(c)
  );
}

export function etiketSayfasi(c) {
  return (
    bas({ ...c, baslik: c.etiket.ad, url: `${c.ayar.adres}etiket/${c.etiket.slug}/` }) +
    ust({ ...c, aktif: c.etiket.ad }) +
    `
<main id="icerik">
  <div class="satir etiket-bas">
    <p class="kenar">${c.yazilar.length} yazı</p>
    <h1 class="metin etiket-adi">${kacis(c.etiket.ad)}</h1>
  </div>
${c.yazilar.length ? liste(c.yazilar, c.kok) : '<div class="satir"><p class="metin bos-sayfa">defterin bu kısmı henüz boş. ilk sayfayı dolduran sen ol.</p></div>'}
</main>` +
    alt(c)
  );
}

export function yazarSayfasi(c) {
  const { yazar: z } = c;
  return (
    bas({ ...c, baslik: z.ad, aciklama: z.tanitim || `${z.ad} — ${c.ayar.baslik}`, url: `${c.ayar.adres}yazar/${z.id}/` }) +
    ust({ ...c, aktif: 'yazarlar' }) +
    `
<main id="icerik">
  <div class="satir etiket-bas">
    <p class="kenar">${c.yazilar.length} yazı</p>
    <div class="metin"><h1 class="etiket-adi">${kacis(z.ad)}</h1>${z.tanitim ? `<p class="tanitim">${kacis(z.tanitim)}</p>` : ''}</div>
  </div>
${liste(c.yazilar, c.kok, { yazarGizle: true })}
</main>` +
    alt(c)
  );
}

export function yazarlarSayfasi(c) {
  return (
    bas({ ...c, baslik: 'yazarlar', url: `${c.ayar.adres}yazarlar/` }) +
    ust({ ...c, aktif: 'yazarlar' }) +
    `
<main id="icerik">
  <div class="satir etiket-bas">
    <p class="kenar">${c.yazarListesi.length} kişi</p>
    <h1 class="metin etiket-adi">yazarlar</h1>
  </div>
  ${c.yazarListesi
    .map(
      (z) => `
  <article class="satir giris">
    <p class="kenar">${z.sayi} yazı</p>
    <div class="metin">
      <h2 class="giris-baslik"><a href="${c.kok}yazar/${z.id}/">${kacis(z.ad)}</a></h2>
      ${z.tanitim ? `<p class="ozet">${kacis(z.tanitim)}</p>` : ''}
    </div>
  </article>`
    )
    .join('')}
</main>` +
    alt(c)
  );
}

export function sayiSayfasi(c) {
  return (
    bas({ ...c, baslik: `sayı ${c.sayi}`, url: `${c.ayar.adres}sayi/${c.sayi}/` }) +
    ust(c) +
    `
<main id="icerik">
  <div class="satir etiket-bas">
    <p class="kenar">${c.yazilar.length} yazı</p>
    <h1 class="metin etiket-adi">sayı ${c.sayi}</h1>
  </div>
  ${c.yazilar
    .map(
      (y) => `
  <article class="satir giris">
    <p class="kenar">${yazarBagi(y, c.kok)}${etiketBaglari(y, c.kok)}</p>
    <div class="metin"><h2 class="giris-baslik"><a href="${c.kok}yazi/${y.slug}/">${kacis(y.baslik)}</a></h2></div>
  </article>`
    )
    .join('')}
</main>` +
    alt(c)
  );
}

function yorumBolumu({ ayar, yazi }) {
  if (!ayar.sunucu) return '';
  return `
<section class="yorumlar" id="yorumlar" aria-labelledby="yorumlar-baslik" data-sunucu="${kacis(ayar.sunucu)}" data-yazi="${kacis(yazi.slug)}" data-yazar="${kacis(yazi.yazar?.id || '')}" data-turnstile="${kacis(ayar.turnstile || '')}">
  <div class="satir yorumlar-bas">
    <h2 class="kenar" id="yorumlar-baslik">yorumlar</h2>
    <p class="metin yorum-ozet" aria-live="polite">yorumlar yükleniyor…</p>
  </div>
  <div class="yorum-listesi"></div>
  <form class="satir yorum-formu" novalidate>
    <p class="kenar">sen de yaz</p>
    <div class="metin">
      <label class="alan"><span>adın</span><input name="ad" maxlength="60" autocomplete="nickname" placeholder="boş bırakırsan anonim kalırsın"></label>
      <label class="alan"><span>yorumun</span><textarea name="metin" rows="4" maxlength="3000" required></textarea></label>
      <label class="tuzak" aria-hidden="true">bunu boş bırak <input name="tuzak" tabindex="-1" autocomplete="off"></label>
      <div class="dogrulama"></div>
      <div class="gonder"><button type="submit">yorumu gönder</button><p class="form-durum" role="status"></p></div>
    </div>
  </form>
  <noscript><div class="satir"><p class="metin">yorumlar javascript’le çalışıyor; tarayıcında açarsan burada belirirler.</p></div></noscript>
</section>`;
}

export function yaziSayfasi(c) {
  const { yazi: y, kok, ayar, onceki, sonraki } = c;
  const url = `${ayar.adres}yazi/${y.slug}/`;
  const gorsel = y.kapak ? new URL(`dosyalar/${y.kapak}`, ayar.adres).href : null;
  const komsu = (ad, k) =>
    k ? `<div class="satir"><p class="kenar">${ad}</p><p class="metin"><a href="${kok}yazi/${k.slug}/">${kacis(k.baslik)}</a></p></div>` : '';
  return (
    bas({
      ...c, baslik: y.baslik, aciklama: y.ozet, url, gorsel, tur: 'article', matematik: y.matematik,
      betikler: ayar.sunucu ? ['yorumlar.js'] : [],
    }) +
    ust({ ...c, kucuk: true }) +
    `
<main id="icerik">
<article class="yazi">
  <header class="satir yazi-bas">
    <p class="kenar"><time datetime="${isoTarih(y.tarih)}">${tamTarih(y.tarih)}</time>${yazarBagi(y, kok)}${etiketBaglari(y, kok)}${
      y.sayi ? `<a class="sayi" href="${kok}sayi/${y.sayi}/">sayı ${y.sayi}</a>` : ''
    }${y.pdf ? `<a class="pdf" href="${kok}dosyalar/${encodeURI(y.pdf)}">pdf olarak oku</a>` : ''}</p>
    <h1 class="metin yazi-baslik">${kacis(y.baslik)}</h1>
  </header>
  <div class="satir"><div class="metin govde">
${y.html}
  </div></div>
</article>
${yorumBolumu({ ayar, yazi: y })}
${onceki || sonraki ? `<nav class="komsular" aria-label="diğer yazılar">${komsu('daha yeni', sonraki)}${komsu('daha eski', onceki)}</nav>` : ''}
</main>` +
    alt(c)
  );
}

export function masaSayfasi(c) {
  return (
    bas({ ...c, baslik: 'yazı masası', gizli: true, matematik: true, betikler: ['masa.js'] }) +
    ust({ ...c, kucuk: true }) +
    `
<main id="icerik">
<div id="masa" data-sunucu="${kacis(c.ayar.sunucu)}" data-kok="${c.kok}" data-adres="${kacis(c.ayar.adres)}" data-etiketler="${kacis(JSON.stringify(c.ayar.etiketler))}">
  <div class="satir etiket-bas">
    <p class="kenar">yazarlar için</p>
    <h1 class="metin etiket-adi">yazı masası</h1>
  </div>
  <div class="masa-icerik" aria-live="polite">
    <div class="satir"><p class="metin">yükleniyor…</p></div>
  </div>
  <noscript><div class="satir"><p class="metin">yazı masası javascript’le çalışıyor; tarayıcında açman gerekiyor.</p></div></noscript>
</div>
</main>` +
    alt(c)
  );
}

export function gizlilikSayfasi(c) {
  const p = (kenar, metin) => `<div class="satir" style="margin-top: 1.1rem"><p class="kenar">${kenar}</p><div class="metin govde">${metin}</div></div>`;
  return (
    bas({ ...c, baslik: 'gizlilik' }) +
    ust({ ...c, kucuk: true }) +
    `
<main id="icerik">
  <div class="satir etiket-bas">
    <p class="kenar">kısaca</p>
    <h1 class="metin etiket-adi">gizlilik</h1>
  </div>
  ${p('okurken', '<p>reklam yok, istatistik aracı yok, takip çerezi yok. tema seçimin ve yazı masasındaki oturumun yalnızca kendi tarayıcında saklanır.</p>')}
  ${p('yorum yazınca', '<p>yazdığın yorum ve istersen verdiğin ad herkese açık olarak saklanır. bot olmadığını anlamak için cloudflare turnstile kullanılır. aynı kişiden çok kısa sürede çok yorum gelmesin diye ip adresinin geri çevrilemeyen bir özeti tutulur; ip adresinin kendisi saklanmaz.</p>')}
  ${p('yazarlar', '<p>yazı masasına google hesabıyla girilir. google’dan yalnızca hesabın değişmeyen kimlik numarasını ve e-posta adresini alırız; bunları sadece kim olduğunu tanımak için kullanırız. e-posta adresini yalnızca editörler görür, kimseyle paylaşılmaz. takvimine, dosyalarına ya da başka hiçbir şeyine erişmeyiz.</p>')}
  ${p('nerede', '<p>site github pages’te, yorumlar ve yazar hesapları cloudflare’in sunucularında durur.</p>')}
  ${p('silmek için', `<p>bir yorumunun ya da hesabının silinmesini istersen <a href="mailto:${kacis(c.ayar.iletisim)}">${kacis(c.ayar.iletisim)}</a> adresine yaz; bağlı google hesabını ve oturumlarını kaldırırız.</p>`)}
</main>` +
    alt(c)
  );
}

export function bulunamadi(c) {
  return (
    bas({ ...c, baslik: 'bulunamadı' }) +
    ust({ ...c, kucuk: true }) +
    `
<main id="icerik">
  <div class="satir etiket-bas">
    <p class="kenar">404</p>
    <h1 class="metin etiket-adi">vakit geç, ufuk boş: bu adreste bir yazı yok.</h1>
  </div>
  <div class="satir"><p class="metin">adres yanlış yazılmış olabilir. yazı daha yeni yayınlandıysa henüz matbaadan çıkmamıştır; birkaç dakika sonra tekrar dene. <a href="${c.kok}">bütün yazılar ana sayfada.</a></p></div>
</main>` +
    alt(c)
  );
}

export function rss({ ayar, yazilar }) {
  const x = (s) => kacis(s).replace(/'/g, '&apos;');
  return `<?xml version="1.0" encoding="utf-8"?>
<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
<channel>
<title>${x(ayar.baslik)}</title>
<link>${x(ayar.adres)}</link>
<atom:link href="${x(ayar.adres)}rss.xml" rel="self" type="application/rss+xml"/>
<description>${x(ayar.aciklama)}</description>
<language>tr</language>
${yazilar
  .slice(0, 30)
  .map(
    (y) => `<item>
<title>${x(y.baslik)}</title>
<link>${x(ayar.adres)}yazi/${y.slug}/</link>
<guid>${x(ayar.adres)}yazi/${y.slug}/</guid>
<pubDate>${y.tarih.toUTCString()}</pubDate>
${y.yazar ? `<dc:creator>${x(y.yazar.ad)}</dc:creator>` : ''}
${y.etiketler.map((e) => `<category>${x(e.ad)}</category>`).join('')}
<description>${x(y.ozet)}</description>
<content:encoded><![CDATA[${y.html.replace(/]]>/g, ']]&gt;')}]]></content:encoded>
</item>`
  )
  .join('\n')}
</channel>
</rss>
`;
}
