# BÜYÜ BURADA — 2027 açılış animasyonu (Blender)

**Ana mesaj:** Teknoloji imkânları yaratır. Geleceği insan ve teknoloji birlikte şekillendirir.
**Süre:** 2:25 (145 sn) · 25 fps · 1920×1080 · Blender 5.x / Cycles

Görsel dil, verilen referanslardan geliyor: koyu petrol → turkuaz zemin, sol altta turuncu/bakır
parıltı, içinde "mikro dünyalar" taşıyan ince film yansımalı cam baloncuklar (stil görseli), bakır
vurgular (Eczacıbaşı logosu) ve laboratuvar, kapsül ve dijital sağlık görselleri (yer tutucu olarak).

## Dosyalar

| Dosya | Ne işe yarar |
|---|---|
| `buyu_burada.blend` | Hazır sahne. Blender 5.x ile açın; kamera, ışık, animasyon ve işaretleyiciler içinde |
| `build.py` | Sahnenin tamamını sıfırdan kuran betik (zamanlamalar en üstteki `T` sözlüğünde) |
| `render.py` | Komut satırından render (önizleme / tam kalite / tek kare / aralık) |
| `tools/make_assets.py` | Yer tutucu görselleri ve şeffaf logoyu üretir |
| `tools/mix_audio.py` | Müzik + efekt + dış ses miksini kurar → `audio/buyu_burada_mix.wav` |
| `tools/make_video.sh` | PNG kareler + ses → MP4 (tam sürüm + operatör için A/B bölümleri) |
| `audio/src/` | Dış ses, müzik bölümleri ve efektler (ElevenLabs ile üretildi) |
| `onizleme/` | Önizleme videoları (768x432, 16 örnek): tam sürüm + operatör için A (0–125 sn) ve B (125–145 sn) |
| `footage/` | **Gerçek çalışan görüntülerini buraya koyun** (aşağıya bakın) |

## Gerçek çalışan görüntülerini eklemek

`footage/` klasörüne şu adlarla dosya koyup sahneyi yeniden kurun. Uzantı `.mp4 .mov .m4v .mkv .png .jpg`
olabilir. Olmayan dosyaların yerine `assets/gen/` altındaki "ÖRNEK GÖRSEL" yer tutucuları kullanılır.

| Dosya adı | Sahne 3 akışındaki yeri | Ekranda | Önerilen süre |
|---|---|---|---|
| `01_laboratuvar` | Laboratuvarda çalışan ekip | 36,6 – 43,1 sn | 8 sn |
| `02_uretim` | Üretim hattında bir çalışan | 43,1 – 49,6 sn | 8 sn |
| `03_kalite_kontrol` | Kalite kontrol süreci | 49,6 – 56,1 sn | 8 sn |
| `04_saha` | Sahada sağlık profesyonelleriyle iletişim | 56,1 – 62,6 sn | 8 sn |
| `05_dijital_donusum` | Teknoloji ve dijital dönüşüm projeleri | 62,6 – 69,1 sn | 8 sn |
| `06_merkez_ofis` | Merkez ofiste ekiplerin birlikte çalışması | 69,1 – 76,0 sn | 8 sn |
| `yuz_01` … `yuz_15` | Yan yana gelen çalışan yüzleri (yuvarlak, kare kırpılmış portre önerilir) | 76 – 124 sn | foto veya 3–5 sn video |

Videolar 16:9 olmalı (yüzler için 1:1). Videolar panel görününce baştan oynar ve döngüye girer.

```bash
blender -b -P build.py
```

## Render

Tam kalite (GPU varsa `--device OPTIX` / `CUDA` / `HIP` / `METAL`):

```bash
blender -b buyu_burada.blend -P render.py -- --out render/kare_ --device OPTIX
```

Kareleri ses ile birleştirme:

```bash
tools/make_video.sh render/kare_ cikti 18
```

Hızlı önizleme (yarım çözünürlük, düşük örnek):

```bash
blender -b buyu_burada.blend -P render.py -- --preview --out render/onizleme_
```

`bpy` Python modülü kuruluysa (`pip install bpy`) aynı komutlar `python build.py` ve
`python render.py ...` olarak da çalışır.

Bu depodaki önizleme 768×432 çözünürlükte ve 16 örnekle CPU'da render edildi. Sahne kurgusu,
zamanlama ve ses birebir aynı; LED ekran için çıktıyı 1920×1080, 64+ örnekle yeniden alın. LED
ekran farklı bir en-boy oranındaysa `build.py` içindeki `RES` değerini değiştirin. HUD yazıları
16:9'a göre yerleştirildi; çok geniş ekranlarda kontrol edin.

## Kurgu ve sahne akışı (cue sheet)

Zamanlar videonun başından itibaren. Blender'da zaman çizelgesi üzerinde aynı adlı işaretleyiciler var.

| Zaman | Sahne | Ekranda | Ses | Salon / canlı yayın |
|---|---|---|---|---|
| 0:00 | **1 · Beklenmedik başlangıç** | Tam siyah ekran, yanıp sönen imleç | Alçak elektronik uğultu | **Salon ışıkları kararır** |
| 0:01,5 | | `2027 BAŞLATILIYOR...` harf harf yazılır | Dijital tuş sesleri, müzik başlar | |
| 0:04 – 0:12,4 | | Cam tüp ilerleme çubuğu bakır ışıkla dolar: %10, %25, %48, %76 … %92, %97, %99 (giderek hızlanır) | Müzik hızlanarak yükselir | |
| 0:12,6 | | %99'da **donar** | **Müzik kesilir**, sistem donma sesi | |
| 0:15 | **2 · Eksik olan ne?** | `BAŞLATMA TAMAMLANAMADI.` (glitch, kırmızı/camgöbeği ayrışma) | Hata sesi | |
| 0:18,6 | | `EKSİK BİR ŞEY VAR.` | Sessizlik → alçak uğultu | |
| 0:21,4 | | Tarama çizgisi + `SİSTEM EKSİK PARÇAYI ARIYOR...` | Tarama sesi | |
| 0:23 – 0:27 | | `TEKNOLOJİ ✓ ALTYAPI ✓ BİLGİ BİRİKİMİ ✓ HEDEFLER ✓`; her tikte bir cam baloncuğun içindeki mikro dünya yanar | Her tikte onay sesi | |
| 0:28,4 | | Boş, bakır nabızla atan büyük baloncuk + `İNSAN KATILIMI BEKLENİYOR...` | Kalp atışı | |
| 0:32 – 0:35 | | Kamera boş baloncuğun içine dalar → bakır ışık patlaması | Whoosh | |
| 0:35 | **3 · İnsan ve teknoloji ortaklığı** | Turkuaz/turuncu dünya açılır; bakır akış çizgisi panelleri birbirine bağlar | **Müzik sıcak ve güçlü ritimle yeniden başlar** | |
| 0:36,6 – 1:16 | | 01 Laboratuvar → 02 Üretim → 03 Kalite kontrol → 04 Saha → 05 Dijital dönüşüm → 06 Merkez ofis | | |
| | | Solda: `BİLGİMİZLE.` (0:37) · `EMEĞİMİZLE.` (0:44) · `CESARETİMİZLE.` (0:57) · `BİRLİKTE.` (1:10) | | |
| 1:16 | | 15 çalışan yüzü cam baloncuklar içinde yan yana gelir, giderek hızlanarak | Müzik yoğunlaşır | |
| 1:24,4 | | `GELECEĞİ TEKNOLOJİYLE MÜMKÜN KILIYORUZ.` | | |
| 1:28,6 | | `İNSANLA GERÇEĞE DÖNÜŞTÜRÜYORUZ.` | Müzik açılır, söner | |
| 1:35 | **4 · Beklenmedik davet** | Görüntüler yavaşlar, kararır; ilerleme çubuğu yeniden: **%99** | Sakin altlık müzik | |
| 1:38 – 1:45,5 | | (çubuk nefes alır gibi parlar) | **Dış ses:** "2027 için her şey hazır. Ama geleceği birlikte şekillendirmek için bir şey daha gerekiyor." | |
| 1:46 – 1:48,6 | | — | **Kısa sessizlik** | |
| 1:48,6 | | `SİZ HAZIR MISINIZ?` | Müzik geri gelir | |
| 1:53,4 – 2:05 | | `ÖYLEYSE,` / `2027'YE BİRLİKTE AYAĞA KALKALIM.` (yavaşça parlayıp söner) | Müzik devam eder | **Salon hafifçe aydınlanır (tam açılmaz). ~10 sn ayağa kalkma alanı. Canlı yayındaki çalışanlar da aynı anda davet edilir.** |
| 2:05 | **5 · Büyü burada** | Çubuk yeniden hareketlenir: %99 … | Yükselen müzik (riser) | İlk çalışanlar ayağa kalktığında |
| 2:07,2 | | **%100** (bakır parlama) | Onay sesi | |
| 2:07,8 | | `2027 HAZIR.` | İkinci yükseliş | |
| 2:11,2 – 2:13,6 | | Cam baloncuklar kameraya hücum eder → ekranı dolduran bakır/beyaz flaş | Baloncuk whoosh + büyük vuruş | |
| 2:13,6 – 2:25 | | **`BÜYÜ BURADA.`** (3B bakır yazı, ışık süpürmesi) + Eczacıbaşı logosu + `ECZACIBAŞI SAĞLIK · 2027` | **Müzik zirve**, final akoru | Sunucu: *"Geleceği birlikte şekillendirmeye hazır mıyız?"* … *"Öyleyse, yeni bir başlangıç için hep birlikte ayağa kalkalım."* |

### Canlı anlar için operatör notu

İlerleme çubuğundaki %100, salondaki gerçek ayağa kalkma sayısını algılamıyor; ortak katılım anını
temsil eden, önceden hazırlanmış bir animasyon. Akış iki şekilde oynatılabilir:

1. **Kesintisiz** (`BUYU_BURADA_tam.mp4`): Davet ekranı 1:53,4 – 2:05 arasında ~11,6 sn kalır, sonra
   %100'e geçer.
2. **Tetiklemeli** (önerilen): `BUYU_BURADA_A_0-125.mp4` oynar ve son karesinde ("AYAĞA KALKALIM")
   beklemede tutulur. Salon ayağa kalkmaya başladığında operatör `BUYU_BURADA_B_125-145.mp4`'ü tetikler.
   Böylece ayağa kalkma süresi salona göre uzayıp kısalabilir.

## Ses

`audio/buyu_burada_mix.wav`: 48 kHz stereo, ~-13 LUFS, tepe -0,7 dBFS. Bileşenler `audio/src/` altında;
seviyeler ve zamanlar `tools/mix_audio.py` içindeki `CUES` listesinde. Dış ses ElevenLabs "Eda Atlas"
(Türkçe) sesiyle üretildi. Profesyonel seslendirme alınırsa aynı adla (`vo_2027.mp3`) değiştirip miksi
yeniden kurun:

```bash
python3 tools/mix_audio.py
```

Müzik ve efektler ElevenLabs ile üretildi. Etkinlikte kullanmadan önce hesabınızın lisans koşullarını
(ticari kullanım / abonelik planı) kontrol edin.

## Notlar

- Fontlar: Inter ve DejaVu Sans (açık lisanslı, `assets/fonts/`). Ayrıca `.blend` dosyasının içine gömülüdür.
- Logo `assets/ref/eczacibasi_logo.png` dosyasından şeffaf hale getirildi (`assets/gen/logo_beyaz.png`;
  koyu zemin için yazı kısmı beyaz). Kurumsal marka kılavuzunda koyu zemin için resmi bir logo
  varyantı varsa onu `assets/gen/logo_beyaz.png` yerine koyun.
- Yer tutucu görsellerde stok/AI görselleri kullanıldı ("ÖRNEK GÖRSEL" etiketli). Etkinlikten önce
  gerçek çalışan görüntüleriyle değiştirilmeleri gerekiyor.
