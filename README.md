# 🥗 Kalori Takip

Ne yediğini yaz, kalorisini ve kalan günlük hakkını gör.

> "domates çorbası 1 kase, salçalı bulgur pilavı 1 porsiyon, 3 adet cevizli baklava"
> → her yemek gram, kalori, protein, karbonhidrat ve yağ olarak ayrılır; **"Kalan hakkın: 941 kcal"**

Tamamen **ücretsiz ve çevrimdışı** çalışır: yapay zekâ, sunucu, hesap ya da internet gerekmez. Kayıtlar sadece telefonda tutulur.

<p align="center">
  <!-- Ekran görüntülerini docs/ klasörüne koyup yolları güncelleyin -->
  <img src="docs/screenshot-home.png" width="240" alt="Ana ekran" />
  <img src="docs/screenshot-result.png" width="240" alt="Hesaplama" />
</p>

## Özellikler

- **Serbest metinle giriş:** "1 porsiyon pilav", "yarım kase yoğurt", "ıspanak yedim 1 porsiyon", "200 gr tavuk göğsü", "az turşu"…
  - Miktarlar: sayı, `1,5`, `1/2`, yarım, çeyrek, bir buçuk, az, biraz
  - Birimler: porsiyon, kase, tabak, adet, dilim, avuç, bardak, fincan, yemek/tatlı/çay kaşığı, gram, kg…
  - Virgülsüz yazımı da ayırır; "cevizli", "salçalı" gibi sıfatları yemeğin parçası sayar; ufak yazım hatalarını tolere eder.
- **Sıfatlar kaloriye eklenir:** "salçalı", "tereyağlı", "kıymalı", "peynirli", "cevizli", "kızarmış"… 100 g yemeğe ilgili malzemeyi ekler. Tarifte zaten olan malzeme iki kez sayılmaz.
- **İsteğe bağlı yapay zekâ (ücretsiz):** Ayarlar'a [Google AI Studio](https://aistudio.google.com/apikey) anahtarı girilirse metin Gemini (`gemini-3.5-flash-lite`, yoğunsa başka ücretsiz Gemini modeli) ile çözümlenir; her içeriği ("ton balıklı salata") anlar. İnternet yoksa, kota dolarsa veya anahtar yoksa yerleşik sistem kullanılır. Ücretsiz katmanda metinler Google tarafından ürün geliştirmede kullanılabilir.
- **Kişisel hedef:** Boy, kilo, yaş, cinsiyet ve hareket düzeyinden bazal metabolizma (Mifflin-St Jeor) ve günlük ihtiyaç hesaplanır. Kilo verme hedefi (−500 kcal) bazal metabolizmanın altına inmez. Hedef elle de ayarlanabilir.
- **~200 yemek:** Türk mutfağı (mercimek çorbası, kuru fasulye, lahmacun, mantı, baklava…), temel gıdalar ve içecekler.
- **Belirsizlikte öneri:** "Bunu mu demek istedin?" ile alternatifler; tanınmayan yemek için arama.
- **Düzenlenebilir:** Gram değişince değerler anında güncellenir, yanlış satır silinebilir.
- **Günlük takip:** Hedefe göre ilerleme çubuğu, makro toplamları, geçmiş günler.
- **Açık/koyu tema:** Sistem ayarını izler.

## Veri nereden geliyor?

Besin değerleri [USDA FoodData Central](https://fdc.nal.usda.gov) **SR Legacy** veri setinden (kamu malı, CC0) alınır:

- Temel gıdalar doğrudan USDA kaydına bağlanır (ör. *Pilav* ← "Rice, white, long-grain, regular, enriched, cooked").
- USDA'da olmayan Türk yemekleri, USDA malzemelerinden **tarifle** hesaplanır (ör. *Mercimek çorbası* = kırmızı mercimek + soğan + havuç + tereyağı + su).
- Türkçe adlar, eş anlamlılar ve porsiyon gramları [`scripts/foods-tr.mjs`](scripts/foods-tr.mjs) dosyasındadır.

Değerler tahminidir; porsiyonlar ortalamadır. Tıbbi tavsiye değildir.

### Listeyi güncellemek / yemek eklemek

1. `scripts/foods-tr.mjs` dosyasına satır ekleyin (USDA açıklaması ya da tarif + birimler).
2. [SR Legacy CSV](https://fdc.nal.usda.gov/download-datasets) zip'ini indirip açın.
3. Çalıştırın:
   ```bash
   node scripts/build-foods.mjs <açılan-klasör>
   ```
   `src/data/foods.json` yeniden üretilir. Bulunamayan USDA kaydı veya çakışan ad varsa script hata verir.

## Teknolojiler

Expo SDK 58 · React Native · TypeScript · Expo Router · AsyncStorage · USDA FoodData Central · node:test

## Proje yapısı

```
src/app/          Ekranlar: index (Bugün), result (Hesaplama), history, settings
src/lib/parse.ts  Metni yemeklere/gramlara ayıran çözümleyici
src/lib/store.ts  Telefonda kayıt saklama
src/data/foods.json  Üretilmiş yemek veritabanı
scripts/          USDA → foods.json üretimi
tests/            Birim testleri
```

## Çalıştırma

```bash
npm install
npm start          # QR kodu Android'deki Expo Go ile okutun
npm test
npm run typecheck
```

## Telefona kurulabilir APK

```bash
npm i -g eas-cli
eas login
eas build -p android --profile apk
```

Derleme bitince verilen bağlantıdan `.apk` dosyasını telefona indirip kurun (ilk kurulumda "bilinmeyen kaynaklara izin ver" istenir).

## Lisans

MIT
