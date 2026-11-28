// yerelde denemek için github'ın "contents" api'sini taklit eder:
// sunucunun yazdığı dosyalar doğrudan bu deponun klasörlerine yazılır.
//   node sahte-github.mjs   →  http://localhost:8790
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';

const DEPO = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const sha = (b) => createHash('sha1').update(b).digest('hex');

http.createServer(async (istek, yanit) => {
  const gonder = (durum, veri) => {
    yanit.writeHead(durum, { 'content-type': 'application/json' });
    yanit.end(JSON.stringify(veri));
  };
  const m = new URL(istek.url, 'http://x').pathname.match(/^\/repos\/[^/]+\/[^/]+\/contents\/(.+)$/);
  if (!m) return gonder(404, { message: 'Not Found' });
  const goreli = decodeURIComponent(m[1]);
  const dosya = path.join(DEPO, goreli);
  if (!dosya.startsWith(DEPO + path.sep)) return gonder(400, { message: 'bad path' });
  let govde = '';
  for await (const p of istek) govde += p;
  const g = govde ? JSON.parse(govde) : {};
  const mevcut = await fs.readFile(dosya).catch(() => null);

  if (istek.method === 'GET') {
    if (!mevcut) return gonder(404, { message: 'Not Found' });
    return gonder(200, { sha: sha(mevcut), content: mevcut.toString('base64') });
  }
  if (istek.method === 'PUT') {
    if (mevcut && g.sha !== sha(mevcut)) return gonder(409, { message: 'sha does not match' });
    const veri = Buffer.from(g.content, 'base64');
    await fs.mkdir(path.dirname(dosya), { recursive: true });
    await fs.writeFile(dosya, veri);
    console.log(`yazıldı: ${goreli}  (${g.message})`);
    return gonder(mevcut ? 200 : 201, { content: { sha: sha(veri) } });
  }
  if (istek.method === 'DELETE') {
    if (!mevcut) return gonder(404, { message: 'Not Found' });
    await fs.rm(dosya);
    console.log(`silindi: ${goreli}  (${g.message})`);
    return gonder(200, {});
  }
  gonder(405, { message: 'method' });
}).listen(8790, () => console.log('sahte github: http://localhost:8790'));
