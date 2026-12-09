// yazı masası: yazarların giriş yaptığı, yazdığı ve yayınladığı yer.
(() => {
  const kok = document.getElementById('masa');
  if (!kok) return;
  const SUNUCU = kok.dataset.sunucu.replace(/\/+$/, '');
  const KOK = kok.dataset.kok;
  const ETIKETLER = JSON.parse(kok.dataset.etiketler || '[]');
  const alan = kok.querySelector('.masa-icerik');
  const AYLAR = ['ocak', 'şubat', 'mart', 'nisan', 'mayıs', 'haziran', 'temmuz', 'ağustos', 'eylül', 'ekim', 'kasım', 'aralık'];

  // --- durum -------------------------------------------------------------------------
  let anahtar = null;
  try { anahtar = localStorage.getItem('kh-anahtar'); } catch {}
  let ben = null;
  let secim = null;
  try { secim = localStorage.getItem('kh-yazar'); } catch {}
  let kirli = false;

  // sunucudan dönüşler: #oturum=… (google/github girişi), #hata=…, #davet=… (editörün yolladığı link)
  let ilkMesaj = '';
  let davet = null;
  const donus = new URLSearchParams(location.hash.slice(1));
  const girisLinki = location.hash.match(/^#giris=([\w-]+)$/);
  if (donus.get('oturum')) {
    anahtar = donus.get('oturum');
    secim = null;
    try { localStorage.setItem('kh-anahtar', anahtar); localStorage.removeItem('kh-yazar'); } catch {}
  } else if (donus.get('hata')) {
    ilkMesaj = donus.get('hata');
  } else if (donus.get('davet')) {
    davet = donus.get('davet');
  } else if (girisLinki) {
    anahtar = girisLinki[1];
  }
  if (donus.get('oturum') || donus.get('hata') || donus.get('davet') || girisLinki) history.replaceState(null, '', location.pathname);
  const SAGLAYICI_AD = { google: 'google', github: 'github' };
  const saglayiciLinki = (s, dv) =>
    el('a', { sinif: 'dugme', href: `${SUNUCU}/oturum/${s}/basla${dv ? `?davet=${encodeURIComponent(dv)}` : ''}` }, `${SAGLAYICI_AD[s]} ile ${dv ? 'bağlan' : 'gir'}`);

  // --- yardımcılar ---------------------------------------------------------------------
  function el(etiket, oz = {}, ...cocuklar) {
    const e = document.createElement(etiket);
    for (const [k, v] of Object.entries(oz)) {
      if (v === undefined || v === null || v === false) continue;
      if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k === 'sinif') e.className = v;
      else if (k in e && k !== 'list') e[k] = v;
      else e.setAttribute(k, v === true ? '' : v);
    }
    e.append(...cocuklar.flat().filter((c) => c !== null && c !== undefined && c !== false));
    return e;
  }
  const satir = (kenar, metin, sinif = '') =>
    el('div', { sinif: `satir ${sinif}` }, el('div', { sinif: 'kenar' }, kenar), el('div', { sinif: 'metin' }, metin));
  const tarihYaz = (iso, saatli) => {
    const d = new Date(iso.length === 10 ? iso + 'T12:00:00' : iso);
    const s = `${d.getDate()} ${AYLAR[d.getMonth()]} ${d.getFullYear()}`;
    return saatli ? `${s}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : s;
  };
  const siteAdresi = (yol) => `${location.origin}${KOK}${yol}`;

  async function api(yol, { yontem = 'GET', govde } = {}) {
    let r;
    try {
      r = await fetch(SUNUCU + yol, {
        method: yontem,
        headers: { authorization: `Bearer ${anahtar}`, ...(secim ? { 'x-yazar': secim } : {}), ...(govde ? { 'content-type': 'application/json' } : {}) },
        body: govde ? JSON.stringify(govde) : undefined,
      });
    } catch {
      throw new Error('sunucuya ulaşılamadı. bağlantını kontrol edip tekrar dene.');
    }
    const j = await r.json().catch(() => ({}));
    if (r.status === 401 && yol !== '/giris') {
      cikis('oturumun sona ermiş. tekrar giriş yap.');
      throw new Error(j.hata || 'giriş gerekli.');
    }
    if (!r.ok) throw new Error(j.hata || 'bir şeyler ters gitti.');
    return j;
  }

  function goster(...dugumler) {
    alan.replaceChildren(...dugumler);
  }

  // --- giriş ---------------------------------------------------------------------------
  async function girisEkrani(mesaj = '') {
    const durum = el('p', { sinif: 'form-durum', role: 'status' }, mesaj);
    const dugmeler = el('div', { sinif: 'gonder' });
    const eskiYer = el('div');
    goster(el('div', { sinif: 'satir giris-formu' },
      el('p', { sinif: 'kenar' }, 'giriş'),
      el('div', { sinif: 'metin' },
        el('p', { sinif: 'masa-not' }, 'burası yazarların masası. ilk kez geliyorsan editörden davet linki iste (bir kahve ısmarlamak işleri hızlandırabilir).'),
        dugmeler, durum, eskiYer)));
    let d = { saglayicilar: [], eski: true };
    try {
      const r = await fetch(`${SUNUCU}/oturum/durum`);
      if (r.ok) d = await r.json();
    } catch {}
    dugmeler.replaceChildren(...d.saglayicilar.map((s) => saglayiciLinki(s)));
    if (!d.saglayicilar.length && !d.eski) durum.textContent ||= 'giriş şu an kapalı. editöre haber ver.';
    if (d.eski) eskiYer.replaceChildren(eskiGirisFormu(durum, !d.saglayicilar.length));
  }

  // ortak yazar şifresi / editör şifresi: herkes hesabını bağlayana kadar açık kalır
  function eskiGirisFormu(durum, acik) {
    const girdi = el('input', { name: 'anahtar', type: 'password', autocomplete: 'current-password', required: true });
    const form = el('form', {
      onsubmit: async (e) => {
        e.preventDefault();
        anahtar = girdi.value.trim();
        durum.textContent = 'kontrol ediliyor…';
        await girisYap(durum);
      },
    },
      el('label', { sinif: 'alan' }, el('span', {}, 'yazar veya editör şifresi'), girdi),
      el('div', { sinif: 'gonder' }, el('button', { type: 'submit', sinif: 'ikincil' }, 'şifreyle gir')));
    return acik ? form : el('details', { sinif: 'kilavuz eski-giris' }, el('summary', {}, 'eski şifreyle gir'), form);
  }

  async function davetEkrani(dv) {
    const durum = el('p', { sinif: 'form-durum', role: 'status' }, 'davet okunuyor…');
    const govde = el('div', { sinif: 'metin' }, durum);
    goster(el('div', { sinif: 'satir giris-formu' }, el('p', { sinif: 'kenar' }, 'davet'), govde));
    try {
      const [k, d] = await Promise.all([
        fetch(`${SUNUCU}/davet/${encodeURIComponent(dv)}`).then(async (r) => { const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.hata || 'davet okunamadı.'); return j; }),
        fetch(`${SUNUCU}/oturum/durum`).then((r) => r.json()).catch(() => ({ saglayicilar: [] })),
      ]);
      if (!d.saglayicilar.length) throw new Error('google ve github girişi henüz kurulmadı. editöre haber ver.');
      govde.replaceChildren(
        el('p', {}, `hoş geldin, ${k.ad}. masaya oturmak için bir hesabını bağla; bundan sonra hep onunla girersin.`),
        el('div', { sinif: 'gonder' }, ...d.saglayicilar.map((s) => saglayiciLinki(s, dv))),
        el('p', { sinif: 'masa-not' }, 'link tek kullanımlık. yalnızca kim olduğunu öğrenmek için hesabına bakıyoruz; başka hiçbir şeye dokunmuyoruz.'));
    } catch (e) {
      durum.textContent = e.message;
      govde.append(el('p', {}, el('a', { href: location.pathname, onclick: (ev) => { ev.preventDefault(); girisEkrani(); } }, 'giriş sayfasına dön')));
    }
  }

  async function girisYap(durum) {
    try {
      ben = await api('/giris', { yontem: 'POST' });
      if (ben.secim) {
        try { localStorage.setItem('kh-anahtar', anahtar); } catch {}
        const liste = ben.yazarlar;
        ben = null;
        return yazarSecEkrani(liste);
      }
      try { localStorage.setItem('kh-anahtar', anahtar); } catch {}
      yonlendir();
    } catch (e) {
      anahtar = null;
      if (durum) durum.textContent = e.message === 'giriş yapman gerekiyor.' ? 'bu anahtar bu kapıyı açmıyor. bir daha bak.' : e.message;
      else girisEkrani('oturumun sona ermiş ya da giriş linki geçersiz. tekrar giriş yap.');
    }
  }
  function yazarSecEkrani(liste) {
    const sec = (y) => {
      secim = y.id;
      try { localStorage.setItem('kh-yazar', y.id); } catch {}
      girisYap(null);
    };
    goster(
      satir(
        'kimsin?',
        el('div', { sinif: 'yazar-secimi' },
           liste.map((y) => el('button', { type: 'button', sinif: 'ikincil', onclick: () => sec(y) }, y.ad)),
           el('p', { sinif: 'masa-not' }, liste.length ? 'adın listede yoksa editöre yaz; yazarları o ekliyor.' : 'listede henüz yazar yok. editörden seni eklemesini iste.'),
           el('button', { type: 'button', sinif: 'yorum-sil', onclick: () => cikis() }, 'bi işim çıktı')
           ),
        'masa-alan'
        )
      );
  }
  
  function cikis(mesaj = 'kalem bırakıldı. kolay gelsin.') {
    if (anahtar && !ben?.eski) fetch(`${SUNUCU}/oturum/cikis`, { method: 'POST', headers: { authorization: `Bearer ${anahtar}` } }).catch(() => {});
    try { localStorage.removeItem('kh-anahtar'); localStorage.removeItem('kh-yazar'); } catch {}
    secim = null;
    anahtar = null;
    ben = null;
    history.replaceState(null, '', location.pathname);
    girisEkrani(mesaj);
  }

  // --- üst menü --------------------------------------------------------------------------
  function menu(aktif) {
    const oge = (ad, hedef) =>
      el('li', {}, el('a', { href: `#${hedef}`, 'aria-current': aktif === hedef ? 'page' : null }, ad));
    return satir(
      el('span', {}, `merhaba, ${ben.ad}`),
      el(
        'nav',
        { 'aria-label': 'masa' },
        el(
          'ul',
          { sinif: 'etiketler masa-menu' },
          oge('yazılarım', 'yazilar'),
          oge('yorumlar', 'yorumlar'),
          ben.rol === 'editor' && oge('yazarlar', 'yazarlar'),
          ben.ortak && el('li', {}, el('button', { type: 'button', sinif: 'yorum-sil', onclick: () => { secim = null; try { localStorage.removeItem('kh-yazar'); } catch {} girisYap(null); } }, 'ben değilim')),
          el('li', { sinif: 'ayrik' }, el('button', { type: 'button', sinif: 'yorum-sil', onclick: () => cikis() }, 'bi işim çıktı'))
        )
      ),
      'masa-ust'
    );
  }
  const eskiUyari = () =>
    ben.eski
      ? satir('', el('p', { sinif: 'masa-not' }, ben.kurucu
          ? 'eski editör şifresiyle girdin. yazarlar sayfasında kendine bir davet linki üretip google ya da github hesabını bağla.'
          : 'eski şifreyle girdin. yakında yalnızca google ya da github ile girilecek; editörden davet linki iste.'))
      : '';

  // --- yazılarım -------------------------------------------------------------------------
  async function yazilarEkrani() {
    goster(menu('yazilar'), satir('', el('p', {}, 'yükleniyor…')));
    let veri;
    try {
      veri = await api('/masa/yazilar');
    } catch (e) {
      return goster(menu('yazilar'), satir('', el('p', {}, e.message)));
    }
    const { taslaklar, yayinda } = veri;
    const sitedeki = new Set(yayinda.map((y) => y.dosya));
    const kopyalar = new Map(taslaklar.filter((t) => t.dosya).map((t) => [t.dosya, t]));
    const sadeceTaslak = taslaklar.filter((t) => !t.dosya);
    const yolda = taslaklar.filter((t) => t.dosya && !sitedeki.has(t.dosya));

    const bolum = (baslik, ogeler) =>
      ogeler.length ? [satir(el('span', { sinif: 'bolum-adi' }, baslik), ''), ...ogeler] : [];

    goster(
      menu('yazilar'),
      eskiUyari(),
      satir('', el('button', { type: 'button', onclick: () => (location.hash = 'yeni') }, 'yeni yazı'), 'masa-eylem'),
      ...bolum(
        'taslaklar',
        sadeceTaslak.map((t) =>
          satir(tarihYaz(t.guncellendi), el('a', { href: `#yazi-${t.id}`, sinif: 'masa-yazi' }, t.baslik || 'başlıksız taslak'), 'masa-oge')
        )
      ),
      ...bolum(
        'yayına gidiyor',
        yolda.map((t) =>
          satir('site birkaç dakikaya yenilenir', el('a', { href: `#yazi-${t.id}`, sinif: 'masa-yazi' }, t.baslik), 'masa-oge')
        )
      ),
      ...bolum(
        'yayında',
        yayinda.map((y) => {
          const kopya = kopyalar.get(y.dosya);
          const ac = async (e) => {
            e.preventDefault();
            try {
              const { id } = await api('/masa/ac', { yontem: 'POST', govde: { dosya: y.dosya } });
              location.hash = `yazi-${id}`;
            } catch (h) {
              alert(h.message);
            }
          };
          return satir(
            [tarihYaz(y.tarih), ben.rol === 'editor' && y.yazar && y.yazar !== ben.id ? el('span', { sinif: 'blok' }, y.yazar) : null],
            [
              el('a', { href: kopya ? `#yazi-${kopya.id}` : '#', sinif: 'masa-yazi', onclick: kopya ? null : ac }, y.baslik),
              el('a', { href: siteAdresi(`yazi/${y.slug}/`), sinif: 'masa-ikincil' }, 'sitede gör'),
            ],
            'masa-oge'
          );
        })
      ),
      !taslaklar.length && !yayinda.length ? satir('', el('p', { sinif: 'masa-not' }, 'masa boş, kâğıt beyaz. “yeni yazı” ile başla.')) : ''
    );
  }

  // --- düzenleyici -------------------------------------------------------------------------
  const yerelGorseller = new Map();

  async function yaziEkrani(id) {
    kirli = false;
    let t = { id: null, baslik: '', govde: '', etiketler: '[]', ozet: '', dosya: null };
    if (id) {
      goster(menu(''), satir('', el('p', {}, 'yükleniyor…')));
      try {
        t = (await api(`/masa/taslak/${id}`)).taslak;
      } catch (e) {
        return goster(menu(''), satir('', el('p', {}, e.message)));
      }
    }
    // tarayıcıda kalmış kaydedilmemiş bir kopya varsa onu öner
    const yedekAdi = `kh-yedek-${t.id || 'yeni'}`;
    let yedek = null;
    try { yedek = JSON.parse(localStorage.getItem(yedekAdi) || 'null'); } catch {}

    const secili = new Set(JSON.parse(t.etiketler || '[]'));
    const baslik = el('input', { sinif: 'baslik-alani', value: t.baslik, maxLength: 200, placeholder: 'başlık', 'aria-label': 'başlık' });
    const kutular = ETIKETLER.map((e) =>
      el('label', { sinif: 'kutu' }, el('input', { type: 'checkbox', value: e, checked: secili.has(e) }), ' ', e)
    );
    const baska = el('input', {
      value: [...secili].filter((e) => !ETIKETLER.includes(e)).join(', '),
      placeholder: 'başka etiketler, virgülle',
      'aria-label': 'başka etiketler',
    });
    const ozet = el('input', { value: t.ozet, maxLength: 400, placeholder: 'boş bırakırsan ilk paragraf kullanılır', 'aria-label': 'özet' });
    const metin = el('textarea', { sinif: 'yazi-alani', value: t.govde, 'aria-label': 'yazı', spellcheck: true, lang: 'tr' });
    const onizleme = el('div', { sinif: 'govde onizleme', hidden: true });
    const durum = el('p', { sinif: 'form-durum', role: 'status' }, t.dosya ? 'bu yazı yayında. değişiklikler “yayınla” deyince siteye gider.' : '');

    const etiketleriTopla = () => [
      ...kutular.map((k) => k.querySelector('input')).filter((i) => i.checked).map((i) => i.value),
      ...baska.value.split(',').map((s) => s.trim().toLocaleLowerCase('tr')).filter(Boolean),
    ];
    const veri = () => ({ id: t.id, baslik: baslik.value, govde: metin.value, ozet: ozet.value, etiketler: etiketleriTopla() });

    if (yedek && (yedek.govde !== t.govde || yedek.baslik !== t.baslik)) {
      durum.replaceChildren(
        'bu tarayıcıda kaydedilmemiş bir sürüm var. ',
        el('button', {
          type: 'button', sinif: 'yorum-sil',
          onclick: () => {
            baslik.value = yedek.baslik; metin.value = yedek.govde; ozet.value = yedek.ozet || '';
            kirli = true; durum.textContent = 'kaydedilmemiş sürüm geri getirildi.';
          },
        }, 'onu geri getir')
      );
    }

    const isaretle = () => {
      kirli = true;
      try { localStorage.setItem(yedekAdi, JSON.stringify(veri())); } catch {}
    };
    for (const g of [baslik, ozet, metin, baska]) g.addEventListener('input', isaretle);
    kutular.forEach((k) => k.addEventListener('change', isaretle));

    let kaydediliyor = null;
    async function kaydet(sessiz) {
      if (kaydediliyor) return kaydediliyor;
      kaydediliyor = (async () => {
        try {
          if (!sessiz) durum.textContent = 'kaydediliyor…';
          const r = await api('/masa/taslak', { yontem: 'POST', govde: veri() });
          const ilk = !t.id;
          t.id = r.taslak.id;
          kirli = false;
          try { localStorage.removeItem(yedekAdi); localStorage.removeItem('kh-yedek-yeni'); } catch {}
          durum.textContent = `kaydedildi, ${tarihYaz(r.taslak.guncellendi, true).split(', ')[1]}`;
          if (ilk) history.replaceState(null, '', `#yazi-${t.id}`);
          return true;
        } catch (e) {
          durum.textContent = `kaydedilemedi: ${e.message} (yazın bu tarayıcıda duruyor.)`;
          return false;
        } finally {
          kaydediliyor = null;
        }
      })();
      return kaydediliyor;
    }
    const otomatik = setInterval(() => kirli && document.body.contains(metin) && kaydet(true), 20000);
    const temizle = () => clearInterval(otomatik);
    window.addEventListener('hashchange', temizle, { once: true });

    async function yayinla() {
      if (!baslik.value.trim()) return (durum.textContent = 'yayınlamadan önce bir başlık yaz.');
      if (!(await kaydet())) return;
      durum.textContent = 'matbaaya gidiyor…';
      try {
        const r = await api('/masa/yayinla', { yontem: 'POST', govde: { id: t.id } });
        t.dosya = r.dosya;
        durum.replaceChildren('matbaaya gitti, birkaç dakika içinde sitede: ', el('a', { href: r.adres }, 'yazının adresi'));
        dugmeler();
      } catch (e) {
        durum.textContent = e.message;
      }
    }

    async function kaldir() {
      if (!confirm('yazı siteden kalkacak; bir kopyası taslaklarında kalır. devam edilsin mi?')) return;
      try {
        await api('/masa/kaldir', { yontem: 'POST', govde: { dosya: t.dosya } });
        t.dosya = null;
        durum.textContent = 'yazı yayından kaldırıldı; taslaklarında duruyor.';
        dugmeler();
      } catch (e) {
        durum.textContent = e.message;
      }
    }

    async function sil() {
      if (!t.id) return (location.hash = 'yazilar');
      if (!confirm('bu taslak geri dönülmez biçimde silinecek. emin misin?')) return;
      try {
        await api(`/masa/taslak/${t.id}`, { yontem: 'DELETE' });
        kirli = false;
        location.hash = 'yazilar';
      } catch (e) {
        durum.textContent = e.message;
      }
    }

    // görsel ekleme
    const dosyaSecici = el('input', {
      type: 'file', accept: 'image/jpeg,image/png,image/webp,image/gif', hidden: true,
      onchange: async () => {
        const f = dosyaSecici.files[0];
        dosyaSecici.value = '';
        if (!f) return;
        durum.textContent = 'görsel hazırlanıyor…';
        try {
          const { ad, veri } = await gorselHazirla(f);
          durum.textContent = 'görsel yükleniyor…';
          const r = await api('/masa/gorsel', { yontem: 'POST', govde: { ad, veri } });
          yerelGorseller.set(r.yol, URL.createObjectURL(f));
          const ek = `\n\n![${f.name.replace(/\.[^.]+$/, '').replace(/[[\]]/g, '')}](${r.yol} "")\n\n`;
          const i = metin.selectionStart ?? metin.value.length;
          metin.setRangeText(ek, i, metin.selectionEnd ?? i, 'end');
          isaretle();
          durum.textContent = 'görsel eklendi. tırnakların arasına altyazı yazabilirsin.';
        } catch (e) {
          durum.textContent = e.message;
        }
      },
    });

    const onizleDugmesi = el('button', {
      type: 'button', sinif: 'yorum-sil',
      onclick: async () => {
        const acik = onizleme.hidden;
        if (acik) {
          onizleDugmesi.textContent = 'hazırlanıyor…';
          try {
            onizleme.replaceChildren();
            onizleme.innerHTML = await onizle(metin.value);
          } catch {
            onizleme.textContent = 'önizleme hazırlanamadı.';
          }
        }
        onizleme.hidden = !acik;
        metin.hidden = acik;
        onizleDugmesi.textContent = acik ? 'yazmaya dön' : 'önizle';
      },
    }, 'önizle');

    const dugmeAlani = el('div', { sinif: 'gonder masa-dugmeler' });
    function dugmeler() {
      dugmeAlani.replaceChildren(
        el('button', { type: 'button', onclick: yayinla }, t.dosya ? 'değişiklikleri yayınla' : 'yayınla'),
        el('button', { type: 'button', sinif: 'ikincil', onclick: () => kaydet() }, 'taslağı kaydet'),
        t.dosya
          ? el('button', { type: 'button', sinif: 'yorum-sil', onclick: kaldir }, 'yayından kaldır')
          : el('button', { type: 'button', sinif: 'yorum-sil', onclick: sil }, 'taslağı sil')
      );
    }
    dugmeler();

    goster(
      menu(''),
      satir('başlık', baslik, 'masa-alan'),
      satir('etiketler', [el('div', { sinif: 'kutular' }, kutular), baska], 'masa-alan'),
      satir('özet', ozet, 'masa-alan'),
      satir(
        [
          el('span', { sinif: 'blok' }, 'yazı'),
          el('span', { sinif: 'blok' }, onizleDugmesi),
          el('span', { sinif: 'blok' }, el('button', { type: 'button', sinif: 'yorum-sil', onclick: () => dosyaSecici.click() }, 'görsel ekle')),
          dosyaSecici,
        ],
        [metin, onizleme, kilavuz()],
        'masa-alan masa-yazi-satiri'
      ),
      satir(el('a', { href: '#yazilar', onclick: (e) => { if (kirli && !confirm('kaydedilmemiş değişiklikler var. yine de çıkılsın mı?')) e.preventDefault(); } }, 'masaya dön'), [dugmeAlani, durum], 'masa-eylem')
    );
    if (!id) baslik.focus();
  }

  function kilavuz() {
    const ornek = (kod, aciklama) => el('tr', {}, el('td', {}, el('code', {}, kod)), el('td', {}, aciklama));
    return el(
      'details',
      { sinif: 'kilavuz' },
      el('summary', {}, 'nasıl yazılır'),
      el(
        'table',
        {},
        el(
          'tbody',
          {},
          ornek('*italik*  **kalın**', 'vurgu'),
          ornek('boş satır', 'yeni paragraf'),
          ornek('$K = 1/R^2$', 'satır içi formül'),
          ornek('$$ ... $$', 'ayrı satırda formül'),
          ornek('[metin](https://…)', 'bağlantı'),
          ornek('https://open.spotify.com/…', 'tek başına bir satırda: spotify oynatıcısı'),
          ornek('cümle.[^1]  ve  [^1]: not', 'dipnot (önizlemede görünmez, sitede görünür)'),
          ornek('::: şiir … :::', 'satırları ve baştaki boşlukları (girintileri) korur'),
          ornek('::: serbest … :::', 'şiir gibi ama düz yazı harfiyle; diyaloglar, serbest düzenler için'),
          ornek('::: imza … :::  ::: not … :::', 'sağa yaslı tarih-yer satırı; küçük son not'),
          ornek('```tikz altyazı … ```', 'tikz çizimi; sitede derlenir'),
          ornek('```latex altyazı … ```', 'latex parçası; sitede derlenir')
        )
      )
    );
  }

  // --- önizleme: sitedekiyle aynı kurallar ----------------------------------------------------
  let md = null;
  function betikYukle(ad) {
    return new Promise((tamam, hata) => {
      const s = el('script', { src: `${KOK}betik/vendor/${ad}`, onload: tamam, onerror: hata });
      document.head.append(s);
    });
  }
  async function onizle(kaynak) {
    if (!md) {
      await betikYukle('markdown-it.min.js');
      await betikYukle('katex.min.js');
      await betikYukle('texmath.js');
      md = window.markdownit({ html: false, typographer: true, quotes: '“”‘’' })
        .use(window.texmath, { engine: window.katex, delimiters: 'dollars', katexOptions: { throwOnError: false, strict: false } });
      md.disable(['replacements']);
      const eskiFence = md.renderer.rules.fence;
      md.renderer.rules.fence = (tk, i, o, e, s) => {
        const m = tk[i].info.trim().match(/^(tikz|latex)\b\s*(.*)$/);
        if (!m) return eskiFence(tk, i, o, e, s);
        const alt = m[2] ? `<figcaption>${md.utils.escapeHtml(m[2].replace(/^["“](.*)["”]$/, '$1'))}</figcaption>` : '';
        return `<figure class="tex-bekliyor"><p>${m[1]} çizimi yayında derlenip burada görünecek.</p>${alt}</figure>`;
      };
      md.renderer.rules.image = (tk, i) => {
        const t = tk[i];
        let src = t.attrGet('src') || '';
        if (!/^([a-z]+:)?\/\//i.test(src) && !src.startsWith('/')) src = yerelGorseller.get(src) || `${KOK}dosyalar/${src}`;
        const baslik = t.attrGet('title');
        const img = `<img src="${md.utils.escapeHtml(src)}" alt="${md.utils.escapeHtml(t.content || '')}">`;
        return baslik ? `<figure>${img}<figcaption>${md.utils.escapeHtml(baslik)}</figcaption></figure>` : img;
      };
    }
    // ::: blokları (şiir, not, imza)
    const parcalar = kaynak.replace(/\r\n?/g, '\n').split(/^:::[ \t]*(şiir|serbest|not|imza)[ \t]*\n([\s\S]*?)^:::[ \t]*$/m);
    let html = '';
    for (let i = 0; i < parcalar.length; i += 3) {
      html += md.render(parcalar[i] || '');
      if (parcalar[i + 1]) {
        const tur = parcalar[i + 1];
        let ic = parcalar[i + 2];
        if (tur === 'şiir' || tur === 'serbest') {
          ic = ic
            .replace(/\n+$/, '')
            .replace(/^([ \t\u00a0]+)(?=\S)/gm, (b) => '&emsp;'.repeat(b.replace(/\t/g, '    ').length))
            .replace(/\n(?!\n)/g, '\\\n');
        }
        html += `<div class="${{ şiir: 'siir', serbest: 'serbest', not: 'not', imza: 'imza' }[tur]}">${md.render(ic).replace(/(^|<p>|<br>\n?)(\u2003+)/gm, (_, o, g) => `${o}<span class="girinti" style="--g:${g.length}"></span>`)}</div>`;
      }
    }
    return html.replace(
      /<p>https:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(track|album|playlist|episode|show)\/([A-Za-z0-9]+)(?:\?[^<\s]*)?<\/p>/g,
      (_, tur, id) => `<figure class="spotify"><iframe src="https://open.spotify.com/embed/${tur}/${id}" height="${tur === 'track' || tur === 'episode' ? 152 : 352}" loading="lazy" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" title="spotify oynatıcısı"></iframe></figure>`
    );
  }

  async function gorselHazirla(f) {
    if (!/^image\/(jpeg|png|webp|gif)$/.test(f.type)) throw new Error('yalnızca jpg, png, webp ya da gif yüklenebilir.');
    const okuBase64 = (blob) =>
      new Promise((tamam, hata) => {
        const r = new FileReader();
        r.onload = () => tamam(String(r.result));
        r.onerror = hata;
        r.readAsDataURL(blob);
      });
    // gif'e dokunma; büyük fotoğrafları 2000 piksele küçült
    if (f.type === 'image/gif') {
      if (f.size > 4 * 1024 * 1024) throw new Error('gif 4 mb’tan büyük olamaz.');
      return { ad: f.name, veri: await okuBase64(f) };
    }
    const resim = await createImageBitmap(f);
    const oran = Math.min(1, 2000 / Math.max(resim.width, resim.height));
    if (oran === 1 && f.size < 1.5 * 1024 * 1024) return { ad: f.name, veri: await okuBase64(f) };
    const tuval = el('canvas', { width: Math.round(resim.width * oran), height: Math.round(resim.height * oran) });
    tuval.getContext('2d').drawImage(resim, 0, 0, tuval.width, tuval.height);
    const png = f.type === 'image/png' && f.size < 1024 * 1024;
    const blob = await new Promise((t) => tuval.toBlob(t, png ? 'image/png' : 'image/jpeg', 0.86));
    return { ad: f.name.replace(/\.[^.]+$/, png ? '.png' : '.jpg'), veri: await okuBase64(blob) };
  }

  // --- yorumlar ------------------------------------------------------------------------------
  async function yorumlarEkrani() {
    goster(menu('yorumlar'), satir('', el('p', {}, 'yükleniyor…')));
    let yorumlar;
    try {
      ({ yorumlar } = await api('/masa/yorumlar'));
    } catch (e) {
      return goster(menu('yorumlar'), satir('', el('p', {}, e.message)));
    }
    const durum = el('p', { sinif: 'masa-not', role: 'status' },
      yorumlar.length ? (ben.rol === 'editor' ? 'sitedeki bütün yorumlar, en yenisi üstte.' : 'yazılarına gelen yorumlar, en yenisi üstte.') : 'henüz yorum yok. okurlar okuyor ama susuyor.');
    goster(
      menu('yorumlar'),
      satir('', durum),
      ...yorumlar.map((y) => {
        const dugme = el('button', { type: 'button', sinif: 'yorum-sil' }, y.silindi ? 'geri getir' : 'sil');
        const s = el(
          'article',
          { sinif: `satir yorum${y.silindi ? ' yorum-silik' : ''}` },
          el('p', { sinif: 'kenar' },
            el('a', { href: siteAdresi(`yazi/${y.yazi}/#yorum-${y.id}`) }, y.yazi.replace(/-/g, ' ')),
            el('span', { sinif: 'yorum-ad' }, y.ad || 'anonim'),
            el('time', { dateTime: y.tarih }, tarihYaz(y.tarih, true)),
            dugme),
          el('div', { sinif: 'metin yorum-metin' }, el('p', {}, y.metin))
        );
        dugme.addEventListener('click', async () => {
          dugme.disabled = true;
          try {
            await api(`/masa/yorumlar/${y.id}${y.silindi ? '/geri' : ''}`, { yontem: y.silindi ? 'POST' : 'DELETE' });
            y.silindi = y.silindi ? 0 : 1;
            s.classList.toggle('yorum-silik', !!y.silindi);
            dugme.textContent = y.silindi ? 'geri getir' : 'sil';
            durum.textContent = y.silindi ? 'yorum silindi; sitede artık görünmüyor.' : 'yorum geri getirildi.';
          } catch (e) {
            durum.textContent = e.message;
          } finally {
            dugme.disabled = false;
          }
        });
        return s;
      })
    );
  }

  // --- yazarlar (editör) ------------------------------------------------------------------------
  async function yazarlarEkrani() {
    goster(menu('yazarlar'), satir('', el('p', {}, 'yükleniyor…')));
    let veri;
    try {
      veri = await api('/masa/yazarlar');
    } catch (e) {
      return goster(menu('yazarlar'), satir('', el('p', {}, e.message)));
    }
    const durum = el('p', { sinif: 'form-durum', role: 'status' });

    const linkKutusu = (ad, anahtar_) => {
      const link = siteAdresi(`masa/#davet=${anahtar_}`);
      const girdi = el('input', { value: link, readOnly: true, 'aria-label': `${ad} için davet linki`, onfocus: (e) => e.target.select() });
      return el('div', { sinif: 'link-kutusu' },
        el('p', { sinif: 'masa-not' }, `${ad} için davet linki. tek kullanımlık, 7 gün geçerli; yalnızca bir kez gösterilir. açan kişi google ya da github hesabını ${ad} olarak bağlar, o yüzden sadece ona gönder.`),
        el('div', { sinif: 'gonder' }, girdi,
          el('button', { type: 'button', onclick: async (e) => {
            try { await navigator.clipboard.writeText(link); e.target.textContent = 'kopyalandı'; } catch { girdi.select(); }
          } }, 'kopyala')));
    };

    async function davetUret(y, yer) {
      try {
        const r = await api(`/masa/yazarlar/${y.id}/davet`, { yontem: 'POST' });
        yer.replaceChildren(linkKutusu(y.ad, r.anahtar));
      } catch (e) {
        durum.textContent = e.message;
      }
    }
    const istek = async (yol, govde, soru) => {
      if (soru && !confirm(soru)) return;
      try {
        await api(yol, { yontem: 'POST', govde });
        listeyiCiz();
      } catch (h) { durum.textContent = h.message; }
    };

    // yeni yazar formu
    const ad = el('input', { maxLength: 80, required: true });
    const tanitim = el('textarea', { rows: 2, maxLength: 600 });
    const yeniLinkYeri = el('div');
    const yeniForm = el('form', {
      sinif: 'satir masa-alan',
      onsubmit: async (e) => {
        e.preventDefault();
        durum.textContent = 'ekleniyor…';
        try {
          const isim = ad.value.trim();
          const { id } = await api('/masa/yazarlar', { yontem: 'POST', govde: { ad: isim, tanitim: tanitim.value } });
          yeniForm.reset();
          durum.textContent = `${isim} aramıza katıldı. yazar sayfası ilk yazısı yayınlanınca sitede belirir.`;
          if (veri.saglayicilar.length) {
            const r = await api(`/masa/yazarlar/${id}/davet`, { yontem: 'POST' });
            yeniLinkYeri.replaceChildren(linkKutusu(isim, r.anahtar));
          }
          listeyiCiz();
        } catch (h) {
          durum.textContent = h.message;
        }
      },
    },
      el('p', { sinif: 'kenar' }, 'yeni yazar'),
      el('div', { sinif: 'metin' },
        el('label', { sinif: 'alan' }, el('span', {}, 'adı (sitede görünecek hâliyle)'), ad),
        el('label', { sinif: 'alan' }, el('span', {}, 'kısa tanıtım (isteğe bağlı)'), tanitim),
        el('div', { sinif: 'gonder' }, el('button', { type: 'submit' }, 'yazarı ekle'), durum),
        yeniLinkYeri));

    // eski şifreler: yalnızca kurucu görür
    const eskiYer = el('div');
    const eskiCiz = () => {
      if (!ben.kurucu) return eskiYer.replaceChildren();
      const bagsiz = veri.yazarlar.filter((y) => y.aktif && !y.hesaplar.length);
      eskiYer.replaceChildren(satir(el('span', { sinif: 'bolum-adi' }, 'eski şifreler'),
        veri.eski
          ? el('div', {},
              el('p', {}, 'ortak yazar şifresi ve editör şifresi hâlâ çalışıyor.'),
              el('p', { sinif: 'masa-not' }, bagsiz.length
                ? `hesabını bağlamamış olanlar: ${bagsiz.map((y) => y.ad).join(', ')}. kapatırsan bunlar davet linki olmadan giremez.`
                : 'herkes hesabını bağlamış; kapatabilirsin.'),
              el('div', { sinif: 'gonder' }, el('button', { type: 'button', sinif: bagsiz.length ? 'ikincil' : '', onclick: () =>
                istek('/masa/eski-giris', { kapali: true }, 'eski şifreler kapansın mı? bundan sonra yalnızca google ve github ile girilir.') }, 'eski şifreleri kapat')))
          : el('div', {},
              el('p', {}, 'kapalı. herkes google ya da github ile giriyor.'),
              el('div', { sinif: 'gonder' }, el('button', { type: 'button', sinif: 'yorum-sil', onclick: () =>
                istek('/masa/eski-giris', { kapali: false }, 'eski şifreler yeniden açılsın mı?') }, 'yeniden aç'))),
        'masa-alan'));
    };

    const liste = el('div');
    async function listeyiCiz() {
      try { veri = await api('/masa/yazarlar'); } catch {}
      eskiCiz();
      liste.replaceChildren(
        ...veri.yazarlar.map((y) => {
          const yer = el('div');
          const benimYetkim = y.id === ben.id || ben.kurucu || (y.rol !== 'editor' && !y.kurucu);
          const duzenle = () => {
            const a = el('input', { value: y.ad, maxLength: 80 });
            const t = el('textarea', { rows: 2, maxLength: 600, value: y.tanitim || '' });
            yer.replaceChildren(el('form', {
              onsubmit: async (e) => {
                e.preventDefault();
                try {
                  await api('/masa/yazarlar', { yontem: 'POST', govde: { id: y.id, ad: a.value, tanitim: t.value } });
                  listeyiCiz();
                } catch (h) { durum.textContent = h.message; }
              },
            },
              el('label', { sinif: 'alan' }, el('span', {}, 'adı'), a),
              el('label', { sinif: 'alan' }, el('span', {}, 'tanıtım'), t),
              el('div', { sinif: 'gonder' }, el('button', { type: 'submit' }, 'kaydet'),
                el('button', { type: 'button', sinif: 'yorum-sil', onclick: () => yer.replaceChildren() }, 'vazgeç'))));
          };
          const unvan = y.kurucu ? 'kurucu' : y.rol === 'editor' ? 'editör' : 'yazar';
          const hesap = y.hesaplar.length
            ? y.hesaplar.map((h) => `${h.saglayici}${h.gorunen ? ` (${h.gorunen})` : ''}`).join(', ')
            : 'hesap bağlı değil';
          return el('article', { sinif: `satir yorum${y.aktif ? '' : ' yorum-silik'}` },
            el('div', { sinif: 'kenar' },
              el('span', { sinif: 'yorum-ad' }, y.aktif ? unvan : 'devre dışı'),
              el('div', { sinif: 'yazar-eylemleri' },
              el('button', { type: 'button', sinif: 'yorum-sil', onclick: duzenle }, 'düzenle'),
              benimYetkim && y.aktif && veri.saglayicilar.length > 0 && el('button', { type: 'button', sinif: 'yorum-sil', onclick: () => davetUret(y, yer) }, 'davet linki'),
              ben.kurucu && !y.kurucu && y.aktif && el('button', { type: 'button', sinif: 'yorum-sil', onclick: () =>
                istek(`/masa/yazarlar/${y.id}/rol`, { rol: y.rol === 'editor' ? 'yazar' : 'editor' },
                  y.rol === 'editor' ? `${y.ad} editörlükten alınsın mı?` : `${y.ad} editör olsun mu? yazar ekleyebilir, herkesin yazısını ve yorumunu yönetebilir.`) },
                y.rol === 'editor' ? 'yazar yap' : 'editör yap'),
              benimYetkim && y.hesaplar.length > 0 && el('button', { type: 'button', sinif: 'yorum-sil', onclick: () =>
                istek(`/masa/yazarlar/${y.id}/hesaplari-coz`, {}, `${y.ad} adına bağlı hesaplar ayrılsın mı? tekrar girebilmesi için yeni bir davet linki gerekir.`) }, 'hesapları ayır'),
              y.id !== ben.id && benimYetkim && el('button', { type: 'button', sinif: 'yorum-sil', onclick: () =>
                istek(`/masa/yazarlar/${y.id}/durum`, { aktif: !y.aktif }) }, y.aktif ? 'devre dışı bırak' : 'etkinleştir'))),
            el('div', { sinif: 'metin' },
              el('p', { sinif: 'masa-yazi' }, y.ad),
              el('p', { sinif: 'masa-not' }, hesap),
              y.tanitim && el('p', { sinif: 'ozet' }, y.tanitim),
              yer));
        })
      );
    }
    goster(menu('yazarlar'), yeniForm, eskiYer,
      !veri.saglayicilar.length ? satir('', el('p', { sinif: 'masa-not' }, 'google ve github girişi henüz kurulmadı; kurulunca burada davet linki üretebileceksin.')) : '',
      satir(el('span', { sinif: 'bolum-adi' }, 'herkes'), ''), liste);
    listeyiCiz();
  }

  // --- yönlendirme ---------------------------------------------------------------------------------
  function yonlendir() {
    if (!ben) return girisEkrani();
    const h = location.hash.slice(1);
    const m = h.match(/^yazi-(\d+)$/);
    if (m) return yaziEkrani(+m[1]);
    if (h === 'yeni') return yaziEkrani(null);
    if (h === 'yorumlar') return yorumlarEkrani();
    if (h === 'yazarlar' && ben.rol === 'editor') return yazarlarEkrani();
    return yazilarEkrani();
  }
  window.addEventListener('hashchange', () => ben && yonlendir());
  window.addEventListener('beforeunload', (e) => {
    if (kirli) e.preventDefault();
  });

  if (anahtar) girisYap(null);
  else if (davet) davetEkrani(davet);
  else girisEkrani(ilkMesaj);
})();
