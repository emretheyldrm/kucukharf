// küçükharf sitesini kurar.
//   node insa.mjs           → _site/ klasörüne yayın sürümünü yazar
//   node insa.mjs --izle    → http://localhost:8080 adresinde önizler, değişince yeniler
import fs from 'node:fs/promises';
import { existsSync, watch } from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { createRequire } from 'node:module';
import matter from 'gray-matter';
import ayarlar from './ayarlar.mjs';
import { yeniMarkdown, bloklariHazirla, spotifyGom } from './lib/markdown.mjs';
import { derle } from './lib/tex.mjs';
import * as sablon from './lib/sablon.mjs';

const require = createRequire(import.meta.url);
const KOK_DIZIN = path.dirname(new URL(import.meta.url).pathname);
const CIKTI = path.join(KOK_DIZIN, '_site');
const IZLE = process.argv.includes('--izle');
const CI = !!process.env.CI;

const slug = (s) =>
  s
    .toLocaleLowerCase('tr')
    .replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u')
    .replace(/â/g, 'a').replace(/î/g, 'i').replace(/û/g, 'u')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const isoGun = (d) => d.toISOString().slice(0, 10);

function tarihCoz(t, dosya) {
  if (t instanceof Date) return t;
  const d = new Date(`${t}T12:00:00Z`);
  if (isNaN(d)) throw new Error(`${dosya}: "tarih" anlaşılamadı (beklenen biçim: 2026-07-15)`);
  return d;
}

function ozetCikar(icerik) {
  // şiir: ilk dörtlüğün satırları "/" ile
  const siir = icerik.match(/^\s*:::[ \t]*şiir[ \t]*\n([\s\S]*?)^:::/m);
  if (siir && icerik.trim().startsWith(':::')) {
    const satirlar = siir[1].split(/\n\s*\n/)[0].split('\n').map((x) => x.trim()).filter(Boolean);
    return satirlar.slice(0, 4).join(' / ') + (satirlar.length > 4 ? ' …' : '');
  }
  // serbest bloklar: kapları at, içini düz yazı gibi oku
  icerik = icerik.replace(/^:::.*$/gm, '').replace(/^[ \t]+/gm, '');
  const paragraf = icerik
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .find((p) => p && !/^(```|:::|!\[|\$\$|<|#|>|\|)/.test(p));
  if (!paragraf) return '';
  const duz = paragraf
    .replace(/\$[^$]*\$/g, '')
    .replace(/\[\^[^\]]*\]/g, '')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`~]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/"([^"]*)"/g, '“$1”')
    .replace(/'/g, '’')
    .trim();
  const kelimeler = duz.split(' ');
  return kelimeler.length > 32 ? kelimeler.slice(0, 32).join(' ') + '…' : duz;
}

async function yazarlariOku() {
  const p = path.join(KOK_DIZIN, 'yazarlar.json');
  const liste = existsSync(p) ? JSON.parse(await fs.readFile(p, 'utf8')) : [];
  return new Map(liste.map((y) => [y.id, { id: y.id, ad: y.ad || y.id, tanitim: y.tanitim || '' }]));
}

async function yazilariOku(md, texIsleri, yazarlar) {
  const dizin = path.join(KOK_DIZIN, 'yazilar');
  const dosyalar = (await fs.readdir(dizin)).filter((f) => f.endsWith('.md')).sort();
  const yazilar = [];
  for (const dosya of dosyalar) {
    const ham = await fs.readFile(path.join(dizin, dosya), 'utf8');
    const { data: on, content } = matter(ham);
    if (on.taslak && !IZLE) continue;
    if (!on.baslik) throw new Error(`${dosya}: "baslik" eksik`);
    if (!on.tarih) throw new Error(`${dosya}: "tarih" eksik`);
    const etiketAdlari = [].concat(on.etiket || on.etiketler || []).map((e) => String(e).toLocaleLowerCase('tr'));
    const ilkIs = texIsleri.length;
    const html = spotifyGom(md.render(bloklariHazirla(content), { dosya })).replace(/(^|<p>|<br>\n?)(\u2003+)/gm, (_, o, g) => `${o}<span class="girinti" style="--g:${g.length}"></span>`);
    let yazar = null;
    if (on.yazar) {
      const id = String(on.yazar);
      if (!yazarlar.has(id)) yazarlar.set(id, { id, ad: id, tanitim: '' });
      yazar = yazarlar.get(id);
    }
    yazilar.push({
      dosya,
      yazar,
      sayi: on.sayi ? String(on.sayi) : null,
      slug: on.adres || slug(dosya.replace(/\.md$/, '').replace(/^\d{4}-\d{2}-\d{2}-/, '')),
      baslik: String(on.baslik),
      tarih: tarihCoz(on.tarih, dosya),
      etiketler: etiketAdlari.map((ad) => ({ ad, slug: slug(ad) })),
      ozet: on.ozet || ozetCikar(content),
      pdf: on.pdf || null,
      kapak: on.kapak || null,
      taslak: !!on.taslak,
      html,
      texAraligi: [ilkIs, texIsleri.length],
    });
  }
  return yazilar.sort((a, b) => b.tarih - a.tarih);
}

async function texleriYerlestir(yazilar, texIsleri) {
  let bekleyen = 0;
  const hatalar = [];
  const sonuclar = [];
  for (const is of texIsleri) sonuclar.push(await derle(is.tur, is.kod, is.altyazi));

  for (const y of yazilar) {
    y.html = y.html.replace(/<!--TEX:(\d+)-->/g, (_, n) => {
      const is = texIsleri[+n];
      const s = sonuclar[+n];
      const altyazi = is.altyazi ? `<figcaption>${sablon.kacis(is.altyazi)}</figcaption>` : '';
      if (s.svg) return `<figure class="tex tex-${is.tur}">${s.svg}${altyazi}</figure>`;
      if (s.bekliyor) {
        bekleyen++;
        return `<figure class="tex-bekliyor"><p>bu ${is.tur} bloğu yayında derlenecek. bilgisayarında xelatex ve dvisvgm olmadığı için burada gösterilemiyor.</p>${altyazi}</figure>`;
      }
      hatalar.push(`${is.kaynak}:\n${s.hata}`);
      return `<figure class="tex-hata"><p>bu ${is.tur} bloğu derlenemedi:</p><pre>${sablon.kacis(s.hata)}</pre></figure>`;
    });
    y.matematik = /class="katex/.test(y.html);
  }
  if (bekleyen) console.log(`· ${bekleyen} çizim tex araçları olmadığı için atlandı`);
  if (hatalar.length) {
    console.error('\nlatex hataları:\n\n' + hatalar.join('\n\n') + '\n');
    if (CI) throw new Error('çizimlerden biri derlenemedi; yukarıdaki hatayı düzelt.');
  }
}

async function kopyala(kaynak, hedef) {
  if (!existsSync(kaynak)) return;
  await fs.cp(kaynak, hedef, { recursive: true });
}

async function yaz(goreli, icerik) {
  const p = path.join(CIKTI, goreli);
  await fs.mkdir(path.dirname(p), { recursive: true });
  await fs.writeFile(p, icerik);
}

export async function insaEt() {
  const basla = Date.now();
  const kok = IZLE ? '/' : new URL(ayarlar.adres).pathname.replace(/\/?$/, '/');
  const ayar = { ...ayarlar, adres: ayarlar.adres.replace(/\/?$/, '/') };
  if (IZLE && process.env.SUNUCU) Object.assign(ayar, { sunucu: process.env.SUNUCU, turnstile: '' });
  const texIsleri = [];
  const md = yeniMarkdown({ kok, texIsleri });

  const yazarlar = await yazarlariOku();
  const yazilar = await yazilariOku(md, texIsleri, yazarlar);
  await texleriYerlestir(yazilar, texIsleri);

  // menü: ayarlardaki sıra, ardından ayarlarda olmayan ama kullanılan etiketler
  const kullanilan = new Map();
  for (const y of yazilar) for (const e of y.etiketler) kullanilan.set(e.ad, e);
  const sira = ayar.etiketler.map((a) => a.toLocaleLowerCase('tr'));
  const etiketler = [
    ...sira.map((a) => kullanilan.get(a) || { ad: a, slug: slug(a) }),
    ...[...kullanilan.values()].filter((e) => !sira.includes(e.ad)),
  ];

  const yil = Math.max(new Date().getUTCFullYear(), ...yazilar.map((y) => y.tarih.getUTCFullYear()));
  const ortak = { ayar, kok, etiketler, yil };

  await fs.rm(CIKTI, { recursive: true, force: true });
  await fs.mkdir(CIKTI, { recursive: true });

  await yaz('index.html', sablon.anaSayfa({ ...ortak, yazilar }));
  await yaz('404.html', sablon.bulunamadi(ortak));
  await yaz('rss.xml', sablon.rss({ ayar, yazilar: yazilar.filter((y) => !y.taslak) }));
  for (const e of etiketler) {
    const ys = yazilar.filter((y) => y.etiketler.some((x) => x.ad === e.ad));
    await yaz(`etiket/${e.slug}/index.html`, sablon.etiketSayfasi({ ...ortak, etiket: e, yazilar: ys }));
  }
  for (let i = 0; i < yazilar.length; i++) {
    await yaz(
      `yazi/${yazilar[i].slug}/index.html`,
      sablon.yaziSayfasi({ ...ortak, yazi: yazilar[i], sonraki: yazilar[i - 1], onceki: yazilar[i + 1] })
    );
  }

  // yazarlar
  const yazarListesi = [...yazarlar.values()]
    .map((z) => ({ ...z, yazilar: yazilar.filter((y) => y.yazar?.id === z.id) }))
    .filter((z) => z.yazilar.length)
    .map((z) => ({ ...z, sayi: z.yazilar.length }))
    .sort((a, b) => b.yazilar[0].tarih - a.yazilar[0].tarih);
  await yaz('yazarlar/index.html', sablon.yazarlarSayfasi({ ...ortak, yazarListesi }));
  for (const z of yazarListesi) await yaz(`yazar/${z.id}/index.html`, sablon.yazarSayfasi({ ...ortak, yazar: z, yazilar: z.yazilar }));

  // sayılar (fanzin)
  const sayilar = [...new Set(yazilar.map((y) => y.sayi).filter(Boolean))];
  for (const n of sayilar) {
    const ys = yazilar.filter((y) => y.sayi === n).sort((a, b) => a.tarih - b.tarih);
    await yaz(`sayi/${slug(n)}/index.html`, sablon.sayiSayfasi({ ...ortak, sayi: n, yazilar: ys }));
  }

  // yazı masası ve sunucunun okuduğu yazı listesi
  if (ayar.sunucu) await yaz('masa/index.html', sablon.masaSayfasi(ortak));
  if (ayar.sunucu) await yaz('gizlilik/index.html', sablon.gizlilikSayfasi(ortak));
  await yaz(
    'veri/yazilar.json',
    JSON.stringify(
      yazilar.filter((y) => !y.taslak).map((y) => ({
        slug: y.slug, baslik: y.baslik, tarih: isoGun(y.tarih), yazar: y.yazar?.id || null, dosya: `yazilar/${y.dosya}`,
      }))
    )
  );

  await kopyala(path.join(KOK_DIZIN, 'stil'), path.join(CIKTI, 'stil'));
  await kopyala(path.join(KOK_DIZIN, 'betik'), path.join(CIKTI, 'betik'));
  // yazı masasının önizlemesi için tarayıcı kütüphaneleri
  const kutuphane = (p) => require.resolve(p);
  await kopyala(kutuphane('markdown-it/dist/markdown-it.min.js'), path.join(CIKTI, 'betik', 'vendor', 'markdown-it.min.js'));
  await kopyala(path.join(path.dirname(kutuphane('katex/dist/katex.min.css')), 'katex.min.js'), path.join(CIKTI, 'betik', 'vendor', 'katex.min.js'));
  await kopyala(kutuphane('markdown-it-texmath/texmath.js'), path.join(CIKTI, 'betik', 'vendor', 'texmath.js'));
  await kopyala(path.join(KOK_DIZIN, 'fontlar'), path.join(CIKTI, 'fontlar'));
  await kopyala(path.join(KOK_DIZIN, 'dosyalar'), path.join(CIKTI, 'dosyalar'));
  const katexDizin = path.dirname(require.resolve('katex/dist/katex.min.css'));
  await kopyala(path.join(katexDizin, 'katex.min.css'), path.join(CIKTI, 'katex', 'katex.min.css'));
  await kopyala(path.join(katexDizin, 'fonts'), path.join(CIKTI, 'katex', 'fonts'));
  if (ayar.alanAdi) await yaz('CNAME', ayar.alanAdi + '\n');
  await yaz('.nojekyll', '');

  console.log(`✓ ${yazilar.length} yazı, ${texIsleri.length} çizim — ${Date.now() - basla} ms`);
}

// --- önizleme sunucusu -------------------------------------------------------
const TURLER = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.pdf': 'application/pdf', '.xml': 'application/xml',
};

async function sun() {
  http
    .createServer(async (istek, yanit) => {
      let p = decodeURIComponent(new URL(istek.url, 'http://x').pathname);
      if (p.endsWith('/')) p += 'index.html';
      const dosya = path.join(CIKTI, p);
      try {
        const veri = await fs.readFile(dosya);
        yanit.writeHead(200, { 'content-type': TURLER[path.extname(dosya)] || 'application/octet-stream' });
        yanit.end(veri);
      } catch {
        yanit.writeHead(404, { 'content-type': 'text/html; charset=utf-8' });
        yanit.end(await fs.readFile(path.join(CIKTI, '404.html')).catch(() => 'yok'));
      }
    })
    .listen(8080, () => console.log('önizleme: http://localhost:8080  (durdurmak için ctrl+c)'));

  let zamanlayici;
  for (const d of ['yazilar', 'stil', 'betik', 'dosyalar', 'tex']) {
    if (!existsSync(d)) continue;
    watch(d, { recursive: true }, () => {
      clearTimeout(zamanlayici);
      zamanlayici = setTimeout(() => insaEt().catch((e) => console.error('✗', e.message)), 150);
    });
  }
}

try {
  await insaEt();
  if (IZLE) await sun();
} catch (e) {
  console.error('✗', e.message);
  if (!IZLE) process.exit(1);
}
