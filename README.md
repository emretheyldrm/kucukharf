# küçükharfblog

yazmasam deli olacaktım.

birden çok yazarlı, sade bir yazı sitesi: hikaye, şiir, bilim, mizah, ne varsa. formülleri ve tikz çizimlerini kendisi derler, okurlar üyeliksiz yorum yapabilir, yazarlar sitedeki **yazı masası**ndan yazıp hemen yayınlar. ileride sayılar hâlinde bir fanzine dönüşebilecek şekilde kuruldu.

## nasıl çalışıyor

- **site** github pages'te yaşar, ücretsiz. her değişiklikte github siteyi yeniden kurar (3-4 dakika).
- **sunucu** cloudflare'in ücretsiz katmanında yaşar. iki iş yapar: yorumları saklar, yazı masasından gelen yazıları github'a yazar.
- **roller**: editör (sen) yazarları ekler ve çıkarır. yazarlar kendilerine özel giriş linkiyle girer, kendi yazılarını yazar, düzeltir, kaldırır ve yazılarına gelen yorumları yönetir. okurlar okur ve anonim yorum yapar.

## bir kerelik kurulum

### 1. site

1. [github.com](https://github.com)'da hesap aç. **+ → new repository**, adı `kucukharf`, **public**.
2. bu klasörü depoya yükle. en kolayı [github desktop](https://desktop.github.com): **add → add existing repository** → **publish repository**. *(tarayıcıdan sürüklersen gizli `.github` klasörü gitmeyebilir; o olmadan hiçbir şey kurulmaz.)*
3. depoda **settings → pages → source: github actions**.
4. `ayarlar.mjs` içinde `adres`'i kendi adresinle değiştir: `https://KULLANICI-ADIN.github.io/kucukharf/`
5. **actions** sekmesinde "yayınla" bitince site yayında.

### 2. sunucu (yorumlar ve yazı masası)

hepsi ücretsiz; yaklaşık 15 dakika.

1. **cloudflare hesabı**: [dash.cloudflare.com](https://dash.cloudflare.com)'da hesap aç. sol menüde **workers & pages**'e bir kez gir; senden bir `workers.dev` alt alan adı seçmeni ister, seç.
2. **cloudflare anahtarı**: sağ üstte profil → **api tokens → create token → "edit cloudflare workers" şablonu**. izinlere bir satır ekle: **account → d1 → edit**. oluştur, çıkan anahtarı bir yere not et. ana sayfadaki **account id**'yi de not et.
3. **bot koruması**: cloudflare'de **turnstile → add widget**. hostname olarak `KULLANICI-ADIN.github.io` (ve denemeler için `localhost`) yaz, tür **managed**. çıkan **site key** ve **secret key**'i not et.
4. **github anahtarı** (sunucunun yazıları depoya yazabilmesi için): github → sağ üst profil → **settings → developer settings → personal access tokens → fine-grained tokens → generate new token**. **repository access: only select repositories → kucukharf**. **permissions → contents: read and write**. süreyi en uzun seç; süresi dolunca yenisini üretip 5. adımdaki `YAZI_TOKENI`'ni güncellemen yeterli.
5. **depoya gizli değerleri gir**: depoda **settings → secrets and variables → actions → new repository secret**. beş tane:

   | ad | değer |
   | --- | --- |
   | `CLOUDFLARE_API_TOKEN` | 2. adımdaki anahtar |
   | `CLOUDFLARE_ACCOUNT_ID` | 2. adımdaki account id |
   | `TURNSTILE_SECRET` | 3. adımdaki secret key |
   | `YAZI_TOKENI` | 4. adımdaki github anahtarı |
   | `YONETIM_SIFRESI` | editör şifren. uzun ve tahmin edilmez olsun; kimseyle paylaşma |

6. **actions → sunucu → run workflow**. bitince günlüğün "sunucuyu yayınla" adımında sunucunun adresi yazar: `https://kucukharf-sunucu.ALT-ALAN-ADIN.workers.dev`
7. `ayarlar.mjs`'te `sunucu` satırına bu adresi, `turnstile` satırına 3. adımdaki **site key**'i yaz, kaydet.

artık yazıların altında yorumlar, sitenin altında "yazı masası" bağlantısı var.

### 3. yazarları eklemek

1. sitede **yazı masası**'na git, editör şifrenle gir.
2. **yazarlar → yeni yazar**: adını ve istersen kısa bir tanıtım yaz, **yazarı ekle**.
3. çıkan giriş linkini yalnızca o kişiye gönder. link bir kez gösterilir; kaybolursa **giriş linki üret** ile yenisini al (eskisi çalışmaz olur). birini çıkarmak için **devre dışı bırak**.

## yazmak

**yazarlar** yazı masasında yazar: başlık, etiketler, metin. **önizle** formülleri olduğu gibi gösterir; tikz çizimleri yayında derlenir. **yayınla** dendiğinde yazı birkaç dakika içinde sitede. yayındaki yazılar aynı yerden düzeltilir ya da kaldırılır. yazı masası taslakları otomatik kaydeder.

**editör** istersen eskisi gibi doğrudan `yazilar/` klasörüne `.md` dosyası da ekleyebilir. dosyanın başı:

```
---
baslik: belki buluşuruz farklı geometrilerde
tarih: 2026-07-15
yazar: kucukharf
etiket: düşünsel
---
```

isteğe bağlı alanlar: `etiket: [şiir, mizah]` (birden çok), `ozet`, `pdf` ve `kapak` (`dosyalar/` içinden), `sayi: 1` (fanzin sayısı), `taslak: true` (yalnızca önizlemede görünür), `adres` (yazının adresini elle belirler).

yazının içinde:

- `*italik*`, `**kalın**`; düz tırnaklar kendiliğinden “türkçe tırnağa” döner.
- formül: `$K = 1/R^2$` satır içinde, `$$ … $$` ayrı satırda.
- tikz: ` ```tikz altyazı ` ile başlayan blok. renkler ve stiller `tex/onsoz.tex`'te; koyu temada kendiliğinden değişir.
- latex: ` ```latex altyazı ` ile istediğin latex parçası.
- dipnot: `cümle.[^1]` ve bir yerde `[^1]: not`.
- görsel: yazı masasında **görsel ekle**; elle yazarken dosyayı `dosyalar/`'a koyup `![açıklama](dosya.jpg "altyazı")`.
- `::: şiir` her satırı ve satır başındaki boşlukları (girintileri) korur; `::: serbest` aynısını düz yazı harfiyle yapar (diyaloglar, serbest düzenler). `::: not` ve `::: imza` da var; hepsi `:::` ile kapanır.

hepsinin örneği `yazilar/2026-11-28-yazim-kilavuzu.md` dosyasında.

## fanzin

yazılara `sayi: 1` eklediğinde sitede `/sayi/1/` adresinde o sayının içindekiler sayfası oluşur. yazılar zaten latex'ten geçtiği için bir sayının baskıya hazır a5 pdf'ini çıkarmak bir sonraki adım.

## yorumlar

okurlar adlarını yazarak ya da anonim yorum yapar; yorum hemen görünür. botları cloudflare turnstile bulmacasız eler; aynı kişiden 10 dakikada en fazla 3, günde en fazla 20 yorum gelir. ip adresleri saklanmaz, yalnızca spam sınırı için tuzlanmış bir özeti tutulur. yazarlar yazılarına gelen yorumları, editör bütün yorumları yazı masasındaki **yorumlar**'dan siler ya da geri getirir. yazı masasına giriş yapmış biri yorum yazınca adı otomatik gelir; yazının kendi yazarıysa “yazar” işareti görünür.

## blogger'dan taşımak

1. blogger'da **ayarlar → yönet ve yedekle → içeriği yedekle**; bir `.xml` iner.
2. bilgisayarına [node.js](https://nodejs.org) (22+) kur, bu klasörde bir terminal aç:

```
npm install
npm run tasi -- indirdigin-dosya.xml
```

yazılar yazarları, etiketleri ve tarihleriyle `yazilar/`'a gelir; yazarlar `yazarlar.json`'a eklenir. sonra github desktop ile yükle. eski yazarlara yazı masasından giriş linki üretebilirsin; kendi eski yazılarını da düzeltebilirler.

## maliyet

github pages, cloudflare workers, d1 ve turnstile'ın ücretsiz katmanları bu sitenin ihtiyacını rahatça karşılar. tek isteğe bağlı masraf kendi alan adın. alırsan: `ayarlar.mjs`'te `alanAdi`'yi doldur, `adres`'i güncelle, alan adının dns'ine [github'ın kayıtlarını](https://docs.github.com/pages/configuring-a-custom-domain-for-your-github-pages-site) ekle, **settings → pages → custom domain**'e yaz. turnstile'a yeni alan adını eklemeyi unutma.

## bilgisayarında denemek (isteğe bağlı)

yalnızca site: `npm install` ve `npm run dev` → `http://localhost:8080`

her şeyiyle (yorumlar ve yazı masası dahil), üç terminalde:

```
cd sunucu && npm install && cp .dev.vars.ornek .dev.vars && npm run sahte-github
cd sunucu && npm run dev
SUNUCU=http://localhost:8787 npm run dev
```

yazı masasına `deneme` şifresiyle editör olarak girilir; yayınlanan yazılar doğrudan bu klasöre yazılır. tikz için bilgisayarında `xelatex` ve `dvisvgm` olmalı (tex live ya da mactex ile gelir).

## klasörler

| | |
| --- | --- |
| `yazilar/` | yazılar |
| `dosyalar/` | görseller, pdf'ler (yazı masasından yüklenenler yazarın adıyla bir alt klasöre) |
| `yazarlar.json` | yazarların adı ve tanıtımı; yazı masası bunu kendisi günceller |
| `ayarlar.mjs` | site adı, slogan, adres, etiketler, sunucu adresi |
| `stil/site.css` | bütün görünüş; renkler en üstte |
| `betik/` | yorumlar ve yazı masası |
| `tex/onsoz.tex` | tikz ve latex bloklarının ortak paketleri, renkleri, stilleri |
| `sunucu/` | cloudflare sunucusu (yorumlar, yazı masası, yazarlar) |
| `insa.mjs`, `lib/` | siteyi kuran kod |
| `tasi-blogger.mjs` | blogger taşıma betiği |
| `.github/workflows/` | siteyi (`yayinla.yml`) ve sunucuyu (`sunucu.yml`) kuran akışlar |
