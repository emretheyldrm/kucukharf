// ```tikz ve ```latex bloklarını derleyip satır içi svg'ye çevirir.
// xelatex -no-pdf → .xdv → dvisvgm → svg. sonuçlar .onbellek/tex/ altında saklanır,
// değişmeyen çizim bir daha derlenmez.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const run = promisify(execFile);
const KOK = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const ONBELLEK = path.join(KOK, '.onbellek', 'tex');
const ONSOZ = path.join(KOK, 'tex', 'onsoz.tex');
const FONTLAR = path.join(KOK, 'tex', 'fontlar') + '/';
const SURUM = '3'; // derleme hattı değişirse önbelleği geçersiz kılmak için

// tikz'deki renk isimleri → css sınıfları (renkleri temaya bağlamak için)
const RENKLER = {
  '#010203': 'murekkep',
  '#010204': 'ikisi',
  '#010205': 'kalem',
  '#010206': 'gri',
  '#010207': 'soluk',
  '#010208': 'kagit',
};

// 1 TeX punto = kaç em (sitedeki gövde yazısına göre). 10pt TeX = 1em.
const PT_EM = 0.1;

let araclarVar = null;
async function araclariDene() {
  if (araclarVar !== null) return araclarVar;
  try {
    await run('xelatex', ['--version']);
    await run('dvisvgm', ['--version']);
    araclarVar = true;
  } catch {
    araclarVar = false;
  }
  return araclarVar;
}

function kaynak(tur, kod) {
  const govde =
    tur === 'tikz' && !/\\begin\{tikzpicture\}/.test(kod)
      ? `\\begin{tikzpicture}\n${kod}\n\\end{tikzpicture}`
      : kod;
  const sinif =
    tur === 'tikz'
      ? '\\documentclass[border=1pt]{standalone}'
      : '\\documentclass[varwidth=32em, border=1pt]{standalone}';
  return [
    '\\def\\pgfsysdriver{pgfsys-dvisvgm.def}',
    sinif,
    '\\def\\fontyolu{./fontlar/}',
    '\\usepackage{tikz}',
    '\\input{onsoz}',
    '\\begin{document}',
    '\\color{murekkep}',
    govde,
    '\\end{document}',
    '',
  ].join('\n');
}

function hataOzeti(log) {
  const satirlar = log.split('\n');
  const i = satirlar.findIndex((s) => s.startsWith('!'));
  if (i < 0) return 'bilinmeyen bir latex hatası';
  return satirlar.slice(i, i + 6).join('\n').trim();
}

// dvisvgm çıktısını sayfaya gömülebilir hale getirir
function svgDuzenle(svg, kimlik, etiket) {
  svg = svg.replace(/<\?xml[^>]*>\s*/, '').replace(/<!--[\s\S]*?-->\s*/g, '');

  // aynı sayfada birden çok svg olacağı için id'leri çakışmasın
  const on = `t${kimlik}-`;
  svg = svg
    .replace(/\bid='([^']+)'/g, `id='${on}$1'`)
    .replace(/xlink:href='#([^']+)'/g, `xlink:href='#${on}$1'`)
    .replace(/url\(#([^)]+)\)/g, `url(#${on}$1)`);

  // renkleri temaya bağla: fill/stroke özniteliklerini sınıfa çevir
  svg = svg.replace(/<(\w+)((?:\s+[\w:-]+='[^']*')*)\s*(\/?)>/g, (tam, ad, oz, kapa) => {
    const siniflar = [];
    oz = oz.replace(/\s(fill|stroke)='(#[0-9a-fA-F]{6})'/g, (m, tip, renk) => {
      const isim = RENKLER[renk.toLowerCase()];
      if (!isim) return m;
      siniflar.push(`${tip === 'fill' ? 'f' : 's'}-${isim}`);
      return '';
    });
    if (siniflar.length) oz += ` class='${siniflar.join(' ')}'`;
    return `<${ad}${oz}${kapa ? '/' : ''}>`;
  });

  // boyutu em'e çevir: yazı büyüklüğüyle birlikte ölçeklensin
  svg = svg.replace(/<svg([^>]*)>/, (m, oz) => {
    const w = parseFloat((oz.match(/width='([\d.]+)pt'/) || [])[1] || '0');
    const h = parseFloat((oz.match(/height='([\d.]+)pt'/) || [])[1] || '0');
    oz = oz
      .replace(/width='[^']*'/, `width='${(w * PT_EM).toFixed(3)}em'`)
      .replace(/height='[^']*'/, `height='${(h * PT_EM).toFixed(3)}em'`);
    const aria = etiket ? ` role='img' aria-label='${etiket.replace(/'/g, '&#39;')}'` : ` aria-hidden='true'`;
    return `<svg${oz}${aria}>`;
  });
  return svg.trim();
}

/**
 * bir bloğu derler. döner: { svg } ya da { hata } ya da { bekliyor: true }
 */
export async function derle(tur, kod, etiket = '') {
  const onsoz = existsSync(ONSOZ) ? await fs.readFile(ONSOZ, 'utf8') : '';
  const ozet = createHash('sha1').update(SURUM + tur + kod + onsoz).digest('hex');
  const kimlik = ozet.slice(0, 8);
  const hazir = path.join(ONBELLEK, `${ozet}.svg`);

  if (existsSync(hazir)) {
    return { svg: svgDuzenle(await fs.readFile(hazir, 'utf8'), kimlik, etiket) };
  }
  if (!(await araclariDene())) return { bekliyor: true };

  const gecici = await fs.mkdtemp(path.join(os.tmpdir(), 'kh-'));
  try {
    await fs.writeFile(path.join(gecici, 'cizim.tex'), kaynak(tur, kod));
    // tex yalnızca kendi klasörünü okuyabilsin diye önsöz ve fontlar yanına konur
    await fs.copyFile(ONSOZ, path.join(gecici, 'onsoz.tex'));
    await fs.symlink(FONTLAR, path.join(gecici, 'fontlar'));
    try {
      await run('xelatex', ['-no-pdf', '-interaction=nonstopmode', '-halt-on-error', 'cizim.tex'], {
        cwd: gecici,
        timeout: 120000,
        env: { ...process.env, openin_any: 'p', openout_any: 'p', shell_escape: 'f' },
      });
    } catch {
      const log = await fs.readFile(path.join(gecici, 'cizim.log'), 'utf8').catch(() => '');
      return { hata: hataOzeti(log) };
    }
    await run('dvisvgm', ['--no-fonts', '--exact-bbox', '-o', 'cizim.svg', 'cizim.xdv'], { cwd: gecici });
    const svg = await fs.readFile(path.join(gecici, 'cizim.svg'), 'utf8');
    await fs.mkdir(ONBELLEK, { recursive: true });
    await fs.writeFile(hazir, svg);
    return { svg: svgDuzenle(svg, kimlik, etiket) };
  } finally {
    await fs.rm(gecici, { recursive: true, force: true });
  }
}
