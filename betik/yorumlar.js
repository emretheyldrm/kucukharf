// yazıların altındaki yorum bölümü. üyelik yok, çerez yok.
(() => {
  const bolum = document.getElementById('yorumlar');
  if (!bolum) return;

  const SUNUCU = bolum.dataset.sunucu.replace(/\/+$/, '');
  const YAZI = bolum.dataset.yazi;
  const SITE_ANAHTARI = bolum.dataset.turnstile;
  const AYLAR = ['ocak', 'şubat', 'mart', 'nisan', 'mayıs', 'haziran', 'temmuz', 'ağustos', 'eylül', 'ekim', 'kasım', 'aralık'];

  const liste = bolum.querySelector('.yorum-listesi');
  const ozet = bolum.querySelector('.yorum-ozet');
  const form = bolum.querySelector('.yorum-formu');
  const durum = form.querySelector('.form-durum');
  const dugme = form.querySelector('button[type="submit"]');
  const dogrulamaYeri = form.querySelector('.dogrulama');

  // bu tarayıcıda yazı masasına giriş yapıldıysa yazar olarak yorum yazılır
  const YAZININ_YAZARI = bolum.dataset.yazar;
  let sifre = null;
  try { sifre = localStorage.getItem('kh-anahtar'); } catch {}
  let yazarId = null;
  try { yazarId = localStorage.getItem('kh-yazar'); } catch {}
  const yetki = () => (sifre ? { authorization: `Bearer ${sifre}`, ...(yazarId ? { 'x-yazar': yazarId } : {}) } : {});

  let sayi = 0;
  const ozetYaz = () => {
    ozet.textContent = sayi ? `${sayi} yorum` : 'henüz kimse bir şey demedi. sessizliği bozmak sana kalmış.';
  };

  const tarihYaz = (iso) => {
    const d = new Date(iso);
    return `${d.getDate()} ${AYLAR[d.getMonth()]} ${d.getFullYear()}`;
  };

  function yorumSatiri(y) {
    const satir = document.createElement('article');
    satir.className = 'satir yorum' + (y.yazar ? ' yorum-yazar' : '');
    satir.id = `yorum-${y.id}`;

    const kenar = document.createElement('p');
    kenar.className = 'kenar';
    const ad = document.createElement('span');
    ad.className = 'yorum-ad';
    ad.textContent = y.ad || 'anonim';
    const zaman = document.createElement('time');
    zaman.dateTime = y.tarih;
    zaman.textContent = tarihYaz(y.tarih);
    kenar.append(ad, zaman);
    if (y.yazar && y.yazar === YAZININ_YAZARI) {
      const isaret = document.createElement('span');
      isaret.className = 'yorum-isaret';
      isaret.textContent = 'yazar';
      kenar.append(isaret);
    }
    if (sifre) {
      const sil = document.createElement('button');
      sil.type = 'button';
      sil.className = 'yorum-sil';
      sil.textContent = 'sil';
      sil.addEventListener('click', () => yorumSil(y, satir, sil));
      kenar.append(sil);
    }

    const metin = document.createElement('div');
    metin.className = 'metin yorum-metin';
    for (const paragraf of y.metin.split(/\n{2,}/)) {
      const p = document.createElement('p');
      paragraf.split('\n').forEach((s, i) => {
        if (i) p.append(document.createElement('br'));
        p.append(s);
      });
      metin.append(p);
    }
    satir.append(kenar, metin);
    return satir;
  }

  async function yorumSil(y, satir, dugme) {
    dugme.disabled = true;
    const r = await fetch(`${SUNUCU}/masa/yorumlar/${y.id}`, { method: 'DELETE', headers: yetki() }).catch(() => null);
    if (r?.ok) {
      satir.remove();
      sayi--;
      ozetYaz();
      durum.textContent = 'yorum silindi. geri getirmek için yazı masasındaki yorumlar bölümüne bak.';
    } else {
      dugme.disabled = false;
      durum.textContent = (await r?.json().catch(() => null))?.hata || 'yorum silinemedi. bağlantını kontrol edip tekrar dene.';
    }
  }

  async function yukle() {
    try {
      const r = await fetch(`${SUNUCU}/yorumlar?yazi=${encodeURIComponent(YAZI)}`);
      if (!r.ok) throw new Error();
      const { yorumlar } = await r.json();
      liste.replaceChildren(...yorumlar.map(yorumSatiri));
      sayi = yorumlar.length;
      ozetYaz();
      if (location.hash.startsWith('#yorum-')) document.querySelector(location.hash)?.scrollIntoView();
    } catch {
      ozet.textContent = 'yorumlar yolda kayboldu. sayfayı biraz sonra yenile.';
    }
  }

  // --- bot doğrulaması: yalnızca form görünür olunca yüklenir ---------------------
  let jeton = null;
  let parcacik = null;
  function dogrulamayiKur() {
    if (!SITE_ANAHTARI || sifre || parcacik !== null) return;
    parcacik = false;
    window.khTurnstileHazir = () => {
      parcacik = window.turnstile.render(dogrulamaYeri, {
        sitekey: SITE_ANAHTARI,
        appearance: 'interaction-only',
        theme: 'auto',
        language: 'tr',
        callback: (t) => (jeton = t),
        'expired-callback': () => (jeton = null),
        'error-callback': () => (jeton = null),
      });
    };
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=khTurnstileHazir';
    s.async = true;
    document.head.append(s);
  }
  if ('IntersectionObserver' in window) {
    const g = new IntersectionObserver((e) => {
      if (e.some((x) => x.isIntersecting)) {
        dogrulamayiKur();
        g.disconnect();
      }
    }, { rootMargin: '400px' });
    g.observe(form);
  } else {
    dogrulamayiKur();
  }
  form.addEventListener('focusin', dogrulamayiKur);

  // --- gönder ------------------------------------------------------------------------
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const veri = new FormData(form);
    const metin = String(veri.get('metin') || '').trim();
    if (metin.length < 2) {
      durum.textContent = 'boş kâğıt da bir şeydir ama önce bir şey yaz.';
      form.metin.focus();
      return;
    }
    if (SITE_ANAHTARI && !sifre && !jeton) {
      durum.textContent = 'insan olduğunu doğrulamak bir saniye sürüyor; bekleyip tekrar gönder.';
      return;
    }

    dugme.disabled = true;
    durum.textContent = 'gönderiliyor…';
    try {
      const r = await fetch(`${SUNUCU}/yorumlar`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...yetki() },
        body: JSON.stringify({
          yazi: YAZI,
          ad: veri.get('ad'),
          metin,
          tuzak: veri.get('tuzak'),
          dogrulama: jeton,
        }),
      });
      const s = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(s.hata || 'yorum gönderilemedi. tekrar dene.');
      if (s.yorum) {
        const satir = yorumSatiri(s.yorum);
        liste.append(satir);
        sayi++;
        ozetYaz();
      }
      form.metin.value = '';
      durum.textContent = 'yorumun deftere yazıldı.';
    } catch (hata) {
      durum.textContent = hata.message === 'Failed to fetch' ? 'sunucuya ulaşılamadı. bağlantını kontrol edip tekrar dene.' : hata.message;
    } finally {
      dugme.disabled = false;
      jeton = null;
      if (parcacik) window.turnstile?.reset(parcacik);
    }
  });

  yukle();
})();
