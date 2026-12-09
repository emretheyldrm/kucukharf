// sitenin bütün ayarları burada. değiştirdikten sonra commit'le, site kendini yeniden kurar.
export default {
  baslik: 'küçükharfblog',
  slogan: 'yazmasam deli olacaktım',
  aciklama: 'hikayeler, şiirler, düşünseller; hepsi küçük harfle.',

  // sitenin yayındaki tam adresi. rss ve paylaşım kartları bunu kullanır.
  // github pages için: https://KULLANICI-ADIN.github.io/DEPO-ADI/
  // kendi alan adın varsa: https://alanadin.com/
  adres: 'https://emretheyldrm.github.io/kucukharf/',

  // kendi alan adını bağladıysan buraya yaz (örn. 'kucukharf.com'), yoksa boş bırak
  alanAdi: '',

  // üst menüdeki kategoriler ve sıraları. henüz yazısı olmayanlar da görünür.
  etiketler: ['hikaye', 'şiir', 'düşünsel', 'günlüksel', 'fotoğraflı hikayeler', 'fantastik'],

  // alt bilgideki yıl aralığının başı
  baslangicYili: 2019,

  // yorumları ve yazı masasını çalıştıran sunucu. kurulumu README'nin "sunucu" bölümünde.
  // boş kalırsa yorumlar ve yazı masası görünmez; site yine çalışır.
  sunucu: 'https://kucukharf-sunucu.emreyldrmofficial.workers.dev',
  turnstile: '0x4AAAAAAGWj3gKl4zwTqgMW', // cloudflare turnstile'daki site key
  iletisim: 'emreyldrmofficial@gmail.com', // gizlilik sayfasında silme istekleri için
};
