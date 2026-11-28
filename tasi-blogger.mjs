// blogger yedeğini (.xml) yazilar/ klasörüne markdown olarak taşır.
//   npm run tasi -- blog-yedegi.xml
//   npm run tasi -- blog-yedegi.xml --uzerine-yaz   (var olan dosyaların üzerine yazar)
//
// yedeği almak için: blogger → ayarlar → yönet ve yedekle → içeriği yedekle
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { XMLParser } from 'fast-xml-parser';
import TurndownService from 'turndown';

const [dosya] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const UZERINE = process.argv.includes('--uzerine-yaz');
if (!dosya) {
  console.error('kullanım: npm run tasi -- blog-yedegi.xml');
  process.exit(1);
}

const dizi = (x) => (x === undefined ? [] : Array.isArray(x) ? x : [x]);
const metin = (x) => (x === undefined || x === null ? '' : typeof x === 'object' ? String(x['#text'] ?? '') : String(x));

const xml = await fs.readFile(dosya, 'utf8');
const ag = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text',
  htmlEntities: true,
  parseTagValue: false,
}).parse(xml);
const girdiler = dizi(ag.feed?.entry);
if (!girdiler.length) {
  console.error('bu dosyada yazı bulunamadı. blogger yedeği olduğundan emin misin?');
  process.exit(1);
}

// --- html → markdown -----------------------------------------------------------
const td = new TurndownService({ headingStyle: 'atx', emDelimiter: '*', strongDelimiter: '**', hr: '* * *' });
const eskiKacis = td.escape.bind(td);
td.escape = (s) => eskiKacis(s).replace(/\$/g, '\\$'); // $ formül sanılmasın

// blogger görselleri küçük boyutla gelir; büyüğünü iste
const buyukGorsel = (src) =>
  src.replace(/\/s\d+(-[a-z0-9-]+)?\//i, '/s1600/').replace(/=(w\d+-h\d+|s\d+)[^/]*$/i, '=s1600');

td.addRule('gorsel', {
  filter: 'img',
  replacement: (_, n) => {
    const src = buyukGorsel(n.getAttribute('src') || '');
    const alt = (n.getAttribute('alt') || '').replace(/[[\]]/g, '');
    return src ? `\n\n![${alt}](${src})\n\n` : '';
  },
});
td.addRule('gorselBaglantisi', {
  filter: (n) => n.nodeName === 'A' && n.querySelector?.('img') && !n.textContent.trim(),
  replacement: (icerik) => icerik,
});
td.addRule('bosDiv', {
  filter: (n) => n.nodeName === 'DIV' && !n.textContent.trim() && !n.querySelector?.('img'),
  replacement: () => '\n',
});
td.remove(['script', 'style', 'iframe']);

// --- girdileri ayıkla --------------------------------------------------------------
const slugYap = (s) =>
  s.toLocaleLowerCase('tr')
    .replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'yazi';

const hedef = path.join(path.dirname(new URL(import.meta.url).pathname), 'yazilar');
await fs.mkdir(hedef, { recursive: true });
let yazildi = 0, atlandi = 0, taslak = 0;
const yeniYazarlar = new Map();

for (const g of girdiler) {
  const kategoriler = dizi(g.category);
  const turTerimi = kategoriler.find((k) => /#kind$/.test(k['@_scheme'] || ''))?.['@_term'] || '';
  const tur = metin(g['blogger:type']) || (turTerimi.endsWith('#post') ? 'POST' : turTerimi ? 'OTHER' : '');
  if (tur !== 'POST') continue;

  const durum = metin(g['blogger:status']).toUpperCase();
  if (durum === 'DELETED') continue;
  const taslakMi = durum === 'DRAFT' || metin(g['app:control']?.['app:draft']) === 'yes';

  const baslik = metin(g.title).trim() || 'başlıksız';
  const tarih = (metin(g.published) || metin(g.updated)).slice(0, 10);
  const etiketler = kategoriler
    .filter((k) => !/#kind$/.test(k['@_scheme'] || ''))
    .map((k) => String(k['@_term'] || '').trim())
    .filter(Boolean);

  // blogger'daki adresin son parçasını koru: /2026/07/korku.html → korku
  const bag = dizi(g.link).find((l) => l['@_rel'] === 'alternate')?.['@_href'] || metin(g['blogger:filename']);
  const slug = bag ? slugYap(bag.split('/').pop().replace(/\.html?$/, '')) : slugYap(baslik);

  const html = metin(g.content);
  const govde = td
    .turndown(html)
    .replace(/\u00a0/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const yazarAdi = metin(dizi(g.author)[0]?.name).trim();
  const yazarId = yazarAdi && !/^(unknown|anonymous)$/i.test(yazarAdi) ? slugYap(yazarAdi).slice(0, 30) : null;
  if (yazarId) yeniYazarlar.set(yazarId, yazarAdi);

  const on = [
    '---',
    `baslik: ${JSON.stringify(baslik)}`,
    `tarih: ${tarih}`,
    yazarId ? `yazar: ${JSON.stringify(yazarId)}` : null,
    etiketler.length === 1 ? `etiket: ${JSON.stringify(etiketler[0])}` : etiketler.length ? `etiket: [${etiketler.map((e) => JSON.stringify(e)).join(', ')}]` : null,
    taslakMi ? 'taslak: true' : null,
    '---',
  ].filter(Boolean).join('\n');

  const yol = path.join(hedef, `${tarih}-${slug}.md`);
  if (existsSync(yol) && !UZERINE) {
    console.log(`· atlandı (zaten var): ${path.basename(yol)}`);
    atlandi++;
    continue;
  }
  await fs.writeFile(yol, `${on}\n\n${govde}\n`);
  console.log(`✓ ${path.basename(yol)}${taslakMi ? '  (taslak)' : ''}`);
  yazildi++;
  if (taslakMi) taslak++;
}

// yazarları yazarlar.json'a ekle (olanlara dokunmadan)
const yazarDosyasi = path.join(path.dirname(hedef), 'yazarlar.json');
const yazarlar = existsSync(yazarDosyasi) ? JSON.parse(await fs.readFile(yazarDosyasi, 'utf8')) : [];
let eklenen = 0;
for (const [id, ad] of yeniYazarlar) {
  if (yazarlar.some((y) => y.id === id)) continue;
  yazarlar.push({ id, ad: ad.toLocaleLowerCase('tr'), tanitim: '' });
  eklenen++;
}
if (eklenen) await fs.writeFile(yazarDosyasi, JSON.stringify(yazarlar, null, 2) + '\n');

console.log(`\n${yazildi} yazı taşındı${taslak ? `, ${taslak} tanesi taslak` : ''}${atlandi ? `, ${atlandi} tanesi zaten vardı` : ''}.`);
if (eklenen) console.log(`${eklenen} yazar yazarlar.json'a eklendi. adlarını ve tanıtımlarını yazı masasındaki "yazarlar" bölümünden düzenleyebilirsin.`);
console.log('görseller blogger sunucularında kalmaya devam ediyor; yazılar onlara bağlantı veriyor.');
console.log('şiirlerin satır sonlarını kontrol et: istersen ::: şiir bloğuna alabilirsin.');
