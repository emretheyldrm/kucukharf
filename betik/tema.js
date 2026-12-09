// ışığı aç / kapat: açık ve koyu tema arasında geçiş. seçim bu tarayıcıda hatırlanır.
// düğmede küçük bir okuma lambası var: ışık açıkken altından ışık süzülür.
(() => {
  const kok = document.documentElement;
  const karanlik = matchMedia('(prefers-color-scheme: dark)');
  const simdiki = () => kok.dataset.theme || (karanlik.matches ? 'dark' : 'light');
  const renk = { light: '#f3f3f1', dark: '#120e0c' };
  const lamba = (yanik) =>
    '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M4 21.5h9"/><path d="M8.5 21.5 6 13.2 12.9 7.1"/><circle cx="6" cy="13.2" r=".7" fill="currentColor"/>' +
    '<path d="M13.4 6.6a2.7 2.7 0 0 1 5.2 0L20.3 10.6H11.7Z"/><path d="M14.7 10.6a1.3 1.3 0 0 0 2.6 0"/>' +
    (yanik ? '<path d="M13.4 13.3l-.7 1.9M16 13.6v2.1M18.6 13.3l.7 1.9" stroke-width="1.1"/>' : '') +
    '</svg>';
  function ciz() {
    const t = simdiki();
    const ad = t === 'dark' ? 'ışığı aç' : 'ışığı kapat';
    for (const d of document.querySelectorAll('.tema-dugmesi')) {
      d.hidden = false;
      d.innerHTML = lamba(t !== 'dark');
      d.setAttribute('aria-label', ad);
      d.title = ad;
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
