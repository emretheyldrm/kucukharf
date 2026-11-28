// sitenin bütün ayarları burada. değiştirdikten sonra commit'le, site kendini yeniden kurar.
export default {
  baslik: 'küçükharfblog',
  slogan: 'yazmasam deli olacaktım',
  aciklama: 'hikayeler, şiirler, düşünseller; hepsi küçük harfle.',

  // sitenin yayındaki tam adresi. rss ve paylaşım kartları bunu kullanır.
  // github pages için: https://KULLANICI-ADIN.github.io/DEPO-ADI/
  // kendi alan adın varsa: https://alanadin.com/
  adres: 'https://kullanici-adin.github.io/kucukharf/',

  // kendi alan adını bağladıysan buraya yaz (örn. 'kucukharf.com'), yoksa boş bırak
  alanAdi: '',

  // üst menüde görünecek etiketler ve sıraları. yazısı olmayan etiket menüde gizlenir.
  etiketler: ['hikaye', 'şiir', 'düşünsel', 'günlüksel', 'foto', 'fantastik'],

  // alt bilgideki yıl aralığının başı
  baslangicYili: 2019,

  // yorumları ve yazı masasını çalıştıran sunucu. kurulumu README'nin "sunucu" bölümünde.
  // boş kalırsa yorumlar ve yazı masası görünmez; site yine çalışır.
  sunucu: '',      // örn. 'https://kucukharf-sunucu.KULLANICI.workers.dev'
  turnstile: '',   // cloudflare turnstile'daki "site key" (yorumlarda bot koruması)
};
