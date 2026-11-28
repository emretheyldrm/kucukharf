---
baslik: yazım kılavuzu
tarih: 2026-11-28
taslak: true
ozet: bu yazı taslak olduğu için yalnızca önizlemede görünür, yayına çıkmaz. sitede kullanabileceğin her şeyin örneği burada.
---

bu dosya `taslak: true` olduğu için yalnızca `npm run dev` önizlemesinde görünür. silebilir ya da kopya çekmek için tutabilirsin.

## düz yazı

normal paragraflar boş bir satırla ayrılır. *italik* için yıldız, **kalın** için iki yıldız, ***ikisi birden*** için üç yıldız. "düz tırnaklar" kendiliğinden “türkçe tırnağa” dönüşür, kesme işareti de öyle: öklid'in. em dash'i — elle yazdığın gibi kalır.

bağlantı böyle: [küçükharf'in eski adresi](https://kucukharfurl.blogspot.com/).

## formüller

satır içinde dolar işaretleri arasına: kürenin eğriliği $K = 1/R^2$, düzlemin $K = 0$.

ayrı satırda iki dolar işaretiyle. küresel bir üçgenin açıları toplamı $\pi$'yi alanı kadar aşar:

$$
\alpha + \beta + \gamma = \pi + \frac{A}{R^2}
$$

## dipnot

bir cümlenin sonuna köşeli parantezle not düşebilirsin.[^1] not metni yazının herhangi bir yerinde durabilir, sayfanın sonunda toplanır.

[^1]: bu bir dipnot. lobachevsky bu geometriye önce “hayali geometri” demişti.

## şiir

`::: şiir` bloğunun içinde her satır kendi satırında kalır:

::: şiir
aşk gülümüz solsa bile
gözümüz yaş dolsa bile

zaman geçmiş olsa bile
kutuplarda buluşuruz
:::

satır başına boşluk koyarsan girinti olarak korunur:

::: şiir
artık kalmadı doğa sevgim
    mahvetmek istiyorum
        bu yüzden para çekerken
:::

`::: serbest` aynı kuralları düz yazı harfiyle uygular; diyaloglar ya da düzeni sana ait metinler için:

::: serbest
    neden korkarsınız bay gray?
—kendi varlığımın altında ezilmekten— dedi.
:::

## tikz

kod bloğunun başına `tikz` yaz, aynı satıra altyazıyı ekle. `tex/onsoz.tex` içindeki stiller (cizgi, dunya, hayal, etiket) ve renkler (murekkep, ikisi, kalem, gri, soluk, kagit) hazır. bu renkler koyu temada kendiliğinden değişir.

```tikz eğrilik ve iki komşu yol: kürede yeniden buluşur, düzlemde açılır, eyerde kaçar.
\begin{tikzpicture}[scale=1.1]
  % küre
  \draw[cizgi] plot[domain=0:2.6, samples=40, smooth, variable=\t] (\t, {0.45*sin(\t*69)});
  \draw[cizgi] plot[domain=0:2.6, samples=40, smooth, variable=\t] (\t, {-0.45*sin(\t*69)});
  \node[etiket] at (1.3,-1.1) {küre};
  % düzlem
  \begin{scope}[xshift=3.3cm]
    \draw[cizgi] (0,0) -- (2.6,0.5);
    \draw[cizgi] (0,0) -- (2.6,-0.5);
    \node[etiket] at (1.3,-1.1) {düzlem};
  \end{scope}
  % eyer
  \begin{scope}[xshift=6.6cm]
    \draw[cizgi] plot[domain=0:2.6, samples=40, smooth, variable=\t] (\t, {0.1*sinh(\t*1.05)});
    \draw[cizgi] plot[domain=0:2.6, samples=40, smooth, variable=\t] (\t, {-0.1*sinh(\t*1.05)});
    \node[etiket] at (1.3,-1.1) {eyer};
  \end{scope}
  \foreach \x in {0, 3.3, 6.6} \fill[murekkep] (\x,0) circle (1.4pt);
\end{tikzpicture}
```

## latex

`latex` bloğuna istediğin latex parçasını yazabilirsin; katex'in yapamadığı şeyler (tablolar, özel paketler) için:

```latex aynı noktadan θ açısıyla çıkan iki yolun t kadar sonra aralarındaki uzaklık
\[
d(t) \approx \theta \cdot
\begin{cases}
R\,\sin(t/R) & K > 0 \quad \text{küre}\\
t & K = 0 \quad \text{düzlem}\\
R\,\sinh(t/R) & K < 0 \quad \text{eyer}
\end{cases}
\]
```

## görsel

görseli `dosyalar/` klasörüne koy, sonra tek başına bir satıra yaz. tırnak içindeki kısım altyazı olur:

```
![kuşun fotoğrafı](baykus.jpg "gece üçte pencerede")
```

## sonlar

::: imza
(antep–istanbul, 2019–2026)
:::

::: not
küçük, gri, italik bir son not.
:::
