---
baslik: "belki buluşuruz farklı geometrilerde"
tarih: 2026-07-15T18:37:00Z
yazar: "emre-yildirim"
etiket: ["düşünsel"]
pdf: "belki-bulusuruz-farkli-geometrilerde.pdf"
---

öklid, milattan önce üçüncü yüzyılda, beş önerme üzerine bütün geometriyi kurmuştu. dördü tartışmasızdı. bir noktadan bir öklid, milattan önce üçüncü yüzyılda, beş önerme üzerine bütün geometriyi kurmuştu. dördü tartışmasızdı. bir noktadan bir noktaya doğru çizilebilir, her doğru parçası uzatılabilir, gibi gibi… beşincisi de onlar gibi ispatsız kabul edilmiş bir "postülat"tı ama ötekiler kadar apaçık değildi. bugün bilinen hâliyle: bir doğrunun dışındaki bir noktadan, o doğruya paralel yalnızca bir doğru geçer.kabul edilmiş bir cümleydi: bir doğrunun dışındaki bir noktadan, o doğruya paralel yalnızca bir doğru geçer.

```tikz öklid: P’den geçen sayısız doğrudan yalnızca biri ℓ’ye hiç değmez.
\begin{tikzpicture}[scale=1.25]
  \draw[dunya] (0,0) -- (3.0,1.2);
  \draw[dunya] (5,0) -- (2.0,1.2);
  \fill[gri] (0,0) circle (0.9pt) (5,0) circle (0.9pt);
  \draw[cizgi] (-0.5,0) -- (5.5,0) node[right, etiket, color=ikisi] {ℓ};
  \draw[cizgi] (-0.5,1) -- (5.5,1);
  \fill[murekkep] (2.5,1) circle (1.3pt) node[above=1.5pt, etiket, color=murekkep] {P};
\end{tikzpicture}
```

yani o noktadan geçip, ne kadar uzatılırsa uzatılsın o doğruyla asla kesişmeyen doğru bir tanedir; ikincisi yoktur.

basit bir cümle ama matematikçileri iki bin yıl uğraştırdı. herkes bu önermenin diğer dördünden çıkarılabileceğini düşündü, kimse başaramadı. on dokuzuncu yüzyılda üç kişi — *gauss, bolyai, lobachevsky* — birbirlerinden habersiz aynı rahatsız edici sonuca vardı: bu önerme ispatlanamaz, çünkü ispatlanacak bir şey değil. bir **seçim** bu. hangi uzayda durduğunuza bağlı.

iki insan için de böyle konuşulur çoğu zaman, değil mi? "biz zaten hiç kesişemedik." "yanlış zaman." "paralel hayatlar yaşıyoruz." türkçe burada elimize fazladan bir imkân veriyor üstelik: *doğru* hem matematiksel bir obje hem de *haklı, dürüst, uygun* demek. yani "doğru insan, yanlış zaman" derken aslında biraz daha teknik bir şey söylüyoruz belki de: doğru insan(lar), yanlış geometri. iki taraf da gayet doğru olabilir ama durdukları geometri yanlışsa, iki doğru yine de kesişmeyebilir; doğruluk kesişmeyi garanti etmez, sadece geometri eder. bu cümleler de tıpkı beşinci postülat gibi söylenir sanki ispatlanmış, sorgulanamaz bir gerçekmişçesine. oysa büyük ihtimalle sadece hangi geometride durduğunuzun bir tarifi bunlar, hangi kaderin değil.

```tikz küre: ekvatora ikisi de dik iner; kutupta yine de buluşurlar.
\def\eg{20}
\begin{tikzpicture}[scale=2.1]
  \draw[hayal] plot[domain=90:270, samples=60, smooth, variable=\l] ({sin(\l)}, {-cos(\l)*sin(\eg)});
  \foreach \lon/\gec in {35/-66.0, -35/-66.0, 65/-49.2, -65/-49.2}{
    \draw[hayal] plot[domain=-90:\gec, samples=30, smooth, variable=\p]
      ({cos(\p)*sin(\lon)}, {sin(\p)*cos(\eg) - cos(\p)*cos(\lon)*sin(\eg)});
  }
  \draw[dunya] (0,0) circle (1);
  \foreach \lon/\gec in {65/-49.2, -65/-49.2}{
    \draw[line width=0.45pt, color=soluk] plot[domain=\gec:90, samples=50, smooth, variable=\p]
      ({cos(\p)*sin(\lon)}, {sin(\p)*cos(\eg) - cos(\p)*cos(\lon)*sin(\eg)});
  }
  \draw[dunya] plot[domain=-90:90, samples=60, smooth, variable=\l] ({sin(\l)}, {-cos(\l)*sin(\eg)});
  \foreach \lon in {35,-35}{
    \draw[cizgi] plot[domain=-66.0:90, samples=70, smooth, variable=\p]
      ({cos(\p)*sin(\lon)}, {sin(\p)*cos(\eg) - cos(\p)*cos(\lon)*sin(\eg)});
    \fill[ikisi] ({sin(\lon)}, {-cos(\lon)*sin(\eg)}) circle (0.8pt);
  }
  \fill[murekkep] (0,{cos(\eg)}) circle (1.3pt);
  \node[etiket, color=murekkep, above=2pt] at (0,{cos(\eg)}) {kutup};
  \node[etiket, anchor=west] at (1.03,-0.22) {ekvator};
\end{tikzpicture}
```

::: şiir
aşk gülümüz solsa bile
gözümüz yaş dolsa bile
zaman geçmiş olsa bile
kutuplarda buluşuruz
:::

küre yüzeyine çıkın mesela. orada "doğru" dediğimiz şey büyük dairelerdir, meridyenler gibi. iki meridyen ekvatorda birbirine tam paraleldir, ikisi de ekvatora doksan derece açıyla iner. öklid'in kurallarına göre bir daha hiç buluşmamaları gerekir. ama küre eğridir, ve bu eğrilik bir garanti sunar: o iki meridyen, ekvatorda ne kadar uzak dursalar da, kutupta mutlaka kesişir. kürede paralellik diye bir şey aslında yoktur — ***her doğru, er ya da geç, her doğruyla buluşur.***

bunu ilişkilere uygularsanız iş tuhaflaşır biraz. bazen iki insan gayet paralel gider — *ayrı şehirler, ayrı meslekler, ayrı saatler* — hiçbiri diğerine dönmez. ama üzerinde durdukları uzay eğrilirse — *ortak bir arkadaş, ortak bir kayıp, ortak bir saçmalık* — o paralellik kendiliğinden bozulur. buna **kader** demeyi severiz ama belki bütün mesele pozitif eğrilikli bir uzayda durmuş olmaktır; niyetin, çabanın, *doğru zamanlamanın* bir katkısı bile yoktur çoğu zaman.

```tikz poincaré diski → hiperbolik. P’den geçen bu doğruların hiçbiri ℓ’ye değmez.
\begin{tikzpicture}[scale=2.1]
  \begin{scope}
    \clip (0,0) circle (1.005);
    \foreach \a in {-25,-12,12,25}{ \draw[dunya] (\a:1) -- (\a+180:1); }
    \foreach \a in {-40,40}{ \draw[hayal, color=gri] (\a:1) -- (\a+180:1); }
    \draw[cizgi] (0:1) -- (180:1);
    \draw[cizgi] (0,-1.5557) ++(50:1.1918) arc (50:130:1.1918);
  \end{scope}
  \draw[dunya] (0,0) circle (1);
  \fill[murekkep] (0,0) circle (1.3pt);
  \node[etiket, color=murekkep] at (0.1,0.14) {P};
  \node[etiket, color=ikisi] at (0,-0.5) {ℓ};
\end{tikzpicture}
```

madalyonun öbür yüzü de var elbette. matematikçilerin *negatif eğrilik* dediği türden eyer biçimli bir yüzeyde işler tam tersine döner. orada bir doğruya paralel olabilecek doğru sayısı bir değil, sonsuzdur; üstelik başlangıçta ne kadar yakın madalyonun öbür yüzü de var elbette. matematikçilerin *negatif eğrilik* dediği türden eyer biçimli bir yüzeyde işler tam tersine döner. orada bir doğruya paralel olabilecek doğru sayısı bir değil, sonsuzdur; üstelik başlangıçta ne kadar yakın dururlarsa dursunlar, bu doğruların çoğu birbirinden sürekli uzaklaşır. lobachevsky bu geometriyi keşfettiğinde sezgisine aykırılığından adını bile koyamamış, önce **hayali geometri** demişti.aykırılığından adını bile koyamamış, önce **hayali geometri** demişti.

bazı ilişkiler de tam olarak böyle bir uzayda yaşar. iki insan, aynı noktadan, neredeyse aynı yöne bakarak çıkar yola ve yine de, uzayın kendi eğriliği yüzünden, aralarındaki mesafe her adımda biraz daha açılır. kimsenin kusuru değildir bu; sadece durdukları zeminin geometrisi böyledir.

peki hangi geometride olduğunuzu nasıl anlarsınız? açıkçası bilmiyorum, kimse de tam bilmiyor sanırım. einstein bu matematiği ödünç alıp kütleçekimini anlatırken işini kolaylaştıran bir şey buldu: uzay-zaman, içindeki kütleyle birlikte eğilir. düz gitmeye çalışan her şey, aslında o eğriliğin çizdiği yolu izler — *buna jeodezik deniyor*, gündelik dilde ise *kader* ya da *çekim*. belki iki insanın birbirine yaklaşması da, tıpkı bir gezegenin yörüngesi gibi, iradeden çok aradaki uzayın ne kadar büküldüğüyle ilgilidir.

```tikz uzay-zamanda iki yol ve tek bir ortak nokta.
\begin{tikzpicture}[scale=0.85]
  \draw[dunya, -{Stealth[length=4pt]}] (0,0) -- (5.4,0) node[right, etiket] {uzay};
  \draw[dunya, -{Stealth[length=4pt]}] (0,0) -- (0,5.6) node[above, etiket] {zaman};
  \draw[hayal, color=gri] (1.7,3.1) -- (3.3,4.7);
  \draw[hayal, color=gri] (3.3,3.1) -- (1.7,4.7);
  \draw[cizgi] plot[smooth, tension=0.6] coordinates {(0.8,0) (1.4,1.1) (1.2,2.2) (1.9,3.1) (2.5,3.9) (3.1,4.9)};
  \draw[cizgi] plot[smooth, tension=0.6] coordinates {(4.3,0) (3.6,0.9) (3.9,1.9) (3.3,2.9) (2.5,3.9) (1.9,4.9)};
  \fill[murekkep] (2.5,3.9) circle (2.2pt);
  \draw[gri, line width=0.35pt] (2.62,3.9) -- (4.05,3.9);
  \node[etiket, color=murekkep, anchor=west] at (4.05,3.9) {aynı yer, aynı an};
\end{tikzpicture}
```

fizikçiler her nesnenin zaman içindeki yolculuğuna *world-line* der: dört boyutlu uzay-zamanda çizilen bir çizgi bu, ve iki insanın karşılaşması da aslında iki world-line'ın *aynı noktada, aynı anda* kesişmesinden başka bir şey değildir. yıllarca birbirinden habersiz, apayrı yönlerde ilerleyen iki çizgi, uzayın bir köşesinde birdenbire aynı koordinata düşebilir — *aynı kafe, aynı kampüs, yanlışlıkla çevrilen aynı numara*. buna tesadüf deriz genelde, ama world-line'lar için bu sadece geometrinin bir gereğidir: ***yeterince uzun çizersen, evrenin yeterince eğri bir köşesinde, her çizgi bir gün başka bir çizgiyle kesişebilir.***

**bunu bilmek, tabii, kimseye hangi mesajı ne zaman atacağını söylemiyor. geometri iyi bir teselli; iyi bir tavsiye değil.**

yine de paralel iki doğru olmak son söz değilmiş demek ki. hangi uzayda durduğunuza bağlı her şey. bazı geometrilerde iki doğru, ne yaparlarsa yapsın, hiç buluşmaz. bazılarında ise buluşmamak neredeyse imkânsızdır. belki de mesele doğru doğruyu bulmak değil, doğru geometriyi bulmaktır, kim bilir.

::: imza
(antep–istanbul, 2019–2026)
:::

::: not
{em dashleri ai'a kaybediyor oluşumuzdan rahatsızım, bu yüzden metne birkaç em dash iliştirdim}
:::
