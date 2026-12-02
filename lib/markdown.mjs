import MarkdownIt from 'markdown-it';
import container from 'markdown-it-container';
import footnote from 'markdown-it-footnote';
import texmath from 'markdown-it-texmath';
import katex from 'katex';

const kacis = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * kok: sitenin kök yolu ("/" ya da "/kucukharf/")
 * texIsleri: ```tikz / ```latex blokları buraya toplanır, sonra derlenip yerlerine konur
 */
/**
 * ::: şiir ve ::: serbest bloklarında satır başındaki boşlukları korur:
 * her iki boşluk bir girinti (em) olur. markdown normalde bunları siler.
 */
export function bloklariHazirla(kaynak) {
  return kaynak.replace(/^(:::[ \t]*(?:şiir|serbest)[ \t]*\n)([\s\S]*?)(^:::[ \t]*$)/gm, (_, ac, ic, kapa) =>
    ac + ic.replace(/^([ \t\u00a0]+)(?=\S)/gm, (b) => '&emsp;'.repeat(b.replace(/\t/g, '    ').length)) + kapa
  );
}

export function yeniMarkdown({ kok, texIsleri }) {
  const md = new MarkdownIt({
    html: false, // yazarların yazılarında ham html çalışmasın
    typographer: true,
    quotes: '“”‘’',
  })
    .use(texmath, {
      engine: katex,
      delimiters: 'dollars',
      katexOptions: { throwOnError: false, strict: false },
    })
    .use(footnote);

  // typographer "--" ve "---"yü tireye çeviriyor; metindeki — ve – zaten elle yazılı
  md.disable(['replacements']);

  // --- ::: şiir / ::: not / ::: imza -----------------------------------------
  for (const ad of ['şiir', 'serbest', 'not', 'imza']) {
    const sinif = { şiir: 'siir', serbest: 'serbest', not: 'not', imza: 'imza' }[ad];
    md.use(container, ad, {
      validate: (p) => p.trim() === ad,
      render: (tokens, i) => (tokens[i].nesting === 1 ? `<div class="${sinif}">\n` : '</div>\n'),
    });
  }
  // şiir ve serbest bloklarında her satır sonu gerçek satır sonu olsun
  md.core.ruler.push('siir_satirlari', (state) => {
    let icinde = 0;
    for (const t of state.tokens) {
      if (t.type === 'container_şiir_open' || t.type === 'container_serbest_open') icinde++;
      else if (t.type === 'container_şiir_close' || t.type === 'container_serbest_close') icinde--;
      else if (icinde && t.type === 'inline') {
        for (const c of t.children || []) if (c.type === 'softbreak') c.type = 'hardbreak';
      }
    }
  });

  // --- tek başına duran görsel → <figure> ------------------------------------
  md.core.ruler.push('figurler', (state) => {
    const t = state.tokens;
    for (let i = 1; i < t.length - 1; i++) {
      const ic = t[i];
      if (
        ic.type === 'inline' &&
        t[i - 1].type === 'paragraph_open' &&
        t[i + 1].type === 'paragraph_close' &&
        ic.children?.length === 1 &&
        ic.children[0].type === 'image'
      ) {
        t[i - 1].hidden = t[i + 1].hidden = true;
        ic.children[0].meta = { figur: true };
      }
    }
  });
  md.renderer.rules.image = (tokens, i) => {
    const t = tokens[i];
    let src = t.attrGet('src') || '';
    if (!/^([a-z]+:)?\/\//i.test(src) && !src.startsWith('/')) src = `${kok}dosyalar/${src}`;
    const alt = t.children?.map((c) => c.content).join('') || t.content || '';
    const baslik = t.attrGet('title');
    const img = `<img src="${kacis(src)}" alt="${kacis(alt)}" loading="lazy" decoding="async">`;
    if (!t.meta?.figur) return img;
    return `<figure>${img}${baslik ? `<figcaption>${md.renderInline(baslik)}</figcaption>` : ''}</figure>\n`;
  };

  // --- ```tikz ve ```latex ---------------------------------------------------
  const eskiFence = md.renderer.rules.fence;
  md.renderer.rules.fence = (tokens, i, opts, env, self) => {
    const t = tokens[i];
    const bilgi = t.info.trim();
    const m = bilgi.match(/^(tikz|latex)\b\s*(.*)$/);
    if (!m) return eskiFence(tokens, i, opts, env, self);
    const altyazi = m[2].replace(/^["“](.*)["”]$/, '$1').trim();
    const no = texIsleri.length;
    texIsleri.push({ tur: m[1], kod: t.content, altyazi, kaynak: env?.dosya });
    return `<!--TEX:${no}-->\n`;
  };

  // dipnotlar: türkçe ve sade
  md.renderer.rules.footnote_block_open = () => '<section class="dipnotlar" aria-label="dipnotlar">\n<ol>\n';
  md.renderer.rules.footnote_block_close = () => '</ol>\n</section>\n';
  md.renderer.rules.footnote_caption = (tokens, i) => String(tokens[i].meta.id + 1);
  md.renderer.rules.footnote_anchor = (tokens, i, opts, env, self) => {
    const id = self.rules.footnote_anchor_name(tokens, i, opts, env, self);
    const ek = tokens[i].meta.subId > 0 ? `:${tokens[i].meta.subId}` : '';
    return ` <a href="#fnref${id}${ek}" class="dipnot-geri" aria-label="metne dön">↑</a>`;
  };

  return md;
}

/**
* tek başına bir paragraf olan spotify bağlantısını oynatıcıya çevirir.
* şarkı ve bölüm kısa, albüm ve çalma listesi uzun oynatıcı olur.
*/
export function spotifyGom(html) {
  return html.replace(
    /<p>https:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(track|album|playlist|episode|show)\/([A-Za-z0-9]+)(?:\?[^<\s]*)?<\/p>/g,
    (_, tur, id) =>
      `<figure class="spotify"><iframe src="https://open.spotify.com/embed/${tur}/${id}" height="${tur === 'track' || tur === 'episode' ? 152 : 352}" loading="lazy" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" title="spotify oynatıcısı"></iframe></figure>`
    );
}
