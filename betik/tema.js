// ışığı aç / kapat: açık ve koyu tema arasında geçiş. seçim bu tarayıcıda hatırlanır.
(() => {
  const kok = document.documentElement;
  const karanlik = matchMedia('(prefers-color-scheme: dark)');
  const simdiki = () => kok.dataset.theme || (karanlik.matches ? 'dark' : 'light');
  const renk = { light: '#ffffff', dark: '#141826' };
  function ciz() {
    const t = simdiki();
    for (const d of document.querySelectorAll('.tema-dugmesi')) {
      d.hidden = false;
      d.textContent = t === 'dark' ? 'ışığı aç' : 'ışığı kapat';
      d.setAttribute('aria-label', t === 'dark' ? 'açık temaya geç' : 'koyu temaya geç');
    }
    for (const m of document.querySelectorAll('meta[name="theme-color"]')) m.setAttribute('content', renk[t]);
  }
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.tema-dugmesi')) return;
    const yeni = simdiki() === 'dark' ? 'light' : 'dark';
    kok.dataset.theme = yeni;
    try { localStorage.setItem('kh-tema', yeni); } catch {}
    ciz();
  });
  karanlik.addEventListener('change', ciz);
  ciz();
})();
