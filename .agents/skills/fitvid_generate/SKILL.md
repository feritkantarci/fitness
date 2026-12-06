---
name: fitvid_generate
description: >-
  Video linklerinden (YouTube, YouTube Shorts, Instagram Reel, MP4) fitness koç ajanları aracılığıyla
  egzersizleri analiz eden, biyomekanik 5 aşamalı durak akışını tanımlayan, yapay zeka ile görsel şeritler
  (Keyframe/WebP/MP4) üreten ve etkileşimli geri bildirim paneli ile canlıya aktaran uçtan uca orkestrasyon becerisi.
  Yalnızca spor/fitness egzersiz videolarında çalışır; konu dışı videolarda işlemi anında durdurur.
---

# 🎬 fitvid_generate (Video-to-Exercise Pipeline)

Bu beceri; kullanıcı bir video bağlantısı (**YouTube Shorts, YouTube videosu, Instagram Reels, TikTok** veya yerel video dosyası) paylaştığında, ham videodan başlayarak **Çelik Kodu** standartlarında eksiksiz, bilimsel ve üretime hazır egzersiz kartları üreten ana orkestratördür.

> [!TIP]
> **🎯 TEMEL MİSYON: FONKSİYONEL HİBRİT & KOMBO HAREKET AVCISI**
> Bu becerinin birincil varoluş amacı:
> - Sosyal medyada ve antrenör videolarında görülen **yüksek metabolik değerli, yaratıcı ve fonksiyonel birleşik hareketleri (hibrit komboları / complex flow)** tersine mühendislikle videodan çekip almak (çalmak).
> - Hareketin kinetik zincirini, geçiş pivotlarını ve kasılma açılarını çözmek.
> - Çıkarılan bu hibritleri **kendi oluşturacağımız fonksiyonel antrenman programlarına (Çelik Kodu Dev Setleri, Circuit, Kettlebell/Dambıl Flow, A1/A2 blokları)** anında dahil edilebilecek eksiksiz bir programlama kartına dönüştürmektir.

> [!IMPORTANT]
> **🛑 1. KURAL: SPOR & FITNESS UYGUNLUK KAPISI (RELEVANCE GUARD)**
> Gelen video fitness, spor salonu, antrenman, kalisteniks, serbest ağırlık, kettlebell/dambıl veya insan biyomekaniği/egzersiz hareketi **İÇERMİYORSA İŞLEM YAPILMAZ!**
> - Görsel üretimi başlatılmaz, alt ajanlar tetiklenmez, işlem anında durdurulur.
>
> **🛑 2. KURAL: MÜKERRER & BENZER HAREKET GÖRSEL YASAĞI (SIMILARITY GATE)**
> Kütüphanemizde (`js/exercises-db.js`, 115+ egzersiz) **zaten mevcut olan veya biyomekanik olarak %75+ benzerlik gösteren** hareketler için **ASLA YENİ GÖRSEL ÜRETİLMEZ!**
> - Sistem derhal uyarı verir: *"⚠️ [Hareket Adı] kütüphanemizdeki [Mevcut ID - Adı] hareketiyle birebir aynı/benzerdir. Mükerrer görsel üretilmedi; mevcut kart referans gösterildi."*
> - Yalnızca kütüphanede bulunmayan **tamamen yeni/özgün** varyasyonlar görsel üretim aşamasına geçebilir.
>
> **🛑 3. KURAL: FONKSİYONEL HİBRİT & DEV SET BÜTÜNLÜĞÜ (CIRCUIT & HYBRID FLOW)**
> - **6 Hareket = 1 Dev Set:** Videodaki 6 hareketlik akış bir "Dev Set / Circuit" turudur. Her hareket peş peşe 1'er kez yapılarak 1 tam tur (set) tamamlanır.
> - **2 Fazlı Hibritler ASLA Bölünmez:** Fonksiyonel fitness hareketleri genellikle 2 hareketin kesintisiz kinetik zinciridir (örn: *Dambıl Squat to Overhead Press*, *Rotational Lunge to Chop*, *Row to High Pull & Cuban Rotation*).
> - Bu hareketler asla 2 ayrı egzersize parçalanmaz! Kinetik zincir boyunca tek bir bileşik hareket (`isComplex: true`, `mechanic: "compound"`) olarak tanımlanır.
> - 5 Aşamalı durak yapısı bu hibritleri eksiksiz modellemek için tasarlanmıştır:
>   - **Durak 1:** 1. Faz Başlangıcı (örn. Squat / Lunge tabanı)
>   - **Durak 2:** 1. Faz İvmesi (örn. Doğrulma)
>   - **Durak 3:** İki Faz Arası Pivot / Geçiş (örn. Omuza dambıl aktarımı, gövde rotasyonu)
>   - **Durak 4:** 2. Faz Zirvesi (örn. Baş üstü pres kilitlenmesi)
>   - **Durak 5:** Eksantrik Kontrol & Reset (örn. Başlangıç pozisyonuna sıfırlanma)
> - **Benzerlik Koruma Ayrımı:** Bir hibrit hareket (örn. *Squat to Press*), sırf içinde "Squat" geçiyor diye tek başına kütüphanedeki "Squat" ile eşleştirilip engellenemez. Yalnızca kütüphanede **aynı hibrit kombinasyon** varsa benzer sayılır.

İçerisinde 3 uzman beceriyi ve yerleşik otomasyon betiklerini tam uyumla çalıştırır:
1. **`@skill:instagram-video-analyzer`**: Videoyu indirir, 10 fps karelere böler, hareket zaman aralıklarını çıkarır.
2. **`@skill:fitness-coach`**: Egzersiz formunu, primer/sekonder kasları, güvenlik sınırlarını ve 5 aşamalı biyomekanik durak haritasını çıkarır.
3. **`@skill:exercise-visual-pipeline`**: Videodaki gerçek durak karelerini `1024x1024` birebir iskelet şablonu (`extract_pose_plates.py`) olarak keser, her pozu bağımsız `1:1` karede `master_3q_dumbbell.png` stiliyle üretir ve çoklu zemin + gövde kilidiyle (`compile_studio_exercise.py --strict-qa`) GIF/WebP/MP4 derler (**16:9 yan yana panoramik şerit üretimi KESİNLİKLE YASAKTIR**).

---

## 🏗️ Mimari & İş Akışı (Workflow)

```mermaid
flowchart TD
    A["🎥 1. Video Girişi (Reel / MP4 / Shorts)"] --> B["📹 2. Video İnceleme & Kare Ayıklama\n(@skill:instagram-video-analyzer)"]
    B --> C{"🏋️ 3. Egzersiz / Spor Videosu mu?"}
    C -- "HAYIR (Konu Dışı)" --> STOP["🛑 İşlem Durdurulur & Kullanıcıya Bildirilir"]
    C -- "EVET" --> D["🧠 4. Biyomekanik Analiz & Hareket Tanımı\n(@skill:fitness-coach)"]
    D --> E{"🔍 5. Kütüphanede Benzeri / Aynısı Var mı?\n(check_similarity.cjs)"}
    E -- "EVET (Mevcut / Benzer)" --> WARN["⚠️ Uyarı Ver: Görsel Üretilmez!\nMevcut Kart Referans Gösterilir"]
    E -- "HAYIR (Yeni / Özgün)" --> F["🎨 6. Stüdyo Görsel Üretimi (16:9)\n(image-generator / Canva)"]
    F --> G["⚙️ 7. Dilimleme & Medya Optimizasyonu\n(compile_progression.py)"]
    G --> H["🖥️ 8. Etkileşimli İnceleme Paneli\n(preview.html & Bireysel Kutular)"]
    H -- "Revizyon Notu (Chat'e Yapıştırma)" --> F
    H -- "Kullanıcı Onayı" --> I["💾 9. Otomatik Üretim Kaydı\n(register_exercises.cjs)"]
```

---

## 📋 Operasyon Protokolü

### 0. Aşama: Fitness & Spor Uygunluk Doğrulaması (Pre-Flight Filter)
Video indirildikten ve ilk kareler incelendikten sonra ilk olarak içerik kontrolü yapılır:
- Videoda bir insan fiziksel bir egzersiz, antrenman manevrası, esneme veya biyomekanik hareket yapıyor mu?
- **Eğer hayır ise:** İşlem derhal sonlandırılır, hiçbir görsel üretilmez veya alt ajan çağrılmaz.
- **Eğer evet ise:** 1. Aşamaya geçilir.

### 1. Aşama: Video Ayrıştırma & Hareket Tespiti
Kullanıcı bir video bağlantısı paylaştığında:
1. `instagram-video-analyzer` betiğini çalıştırarak videoyu `/tmp/` dizinine indirin ve kareleri çıkarın:
   ```bash
   python3 .agents/skills/instagram-video-analyzer/scripts/extract_reel.py "<VIDEO_URL>"
   ```
2. Video içerisindeki her bir egzersizin saniye aralıklarını (örn. 00:00-00:05 Lunge, 00:06-00:11 Gorilla Row vb.) tespit edin.

---

### 2. Aşama: Biyomekanik Tanım & 5 Aşamalı Durak Haritası
`fitness-coach` prensiplerine göre her hareket için şu şablonu doldurun:

```json
{
  "id": "db_movement_id",
  "name": "Türkçe Hareket Adı",
  "category": "legs_quad | pull | push | posterior_chain | core | full_body",
  "mechanic": "compound",
  "isComplex": true,
  "program_role": "Metabolik Finisher | Dev Set İstasyonu | Rotasyonel Güç | Ana Kompleks",
  "kinetic_flow": "1. Faz (Lunge/Squat) -> Pivot Aktarım -> 2. Faz (Chop/Press)",
  "superset_partner": "Antagonist veya zıt zincir hareket eşleşmesi",
  "primary_muscles": ["quads", "glutes"],
  "secondary_muscles": ["core", "shoulders"],
  "protocol": "3-4 Tur Dev Set x 8-10 Tekrar | RPE 8 | 60-90 sn Dinlenme",
  "cue": "Kısa, vurucu koç ipucu",
  "stages": [
    {"stage": 1, "short_name": "1. Kurulum", "desc": "1. Faz başlangıç eklem açıları, el tutuşu, omurga nötr."},
    {"stage": 2, "short_name": "2. Geçiş 1-2", "desc": "1. Faz ivmesi, primer kasın sürüşü."},
    {"stage": 3, "short_name": "3. Pivot / Zirve", "desc": "1. ve 2. faz arasındaki kinetik aktarım / rotasyonel pivot."},
    {"stage": 4, "short_name": "4. Geçiş 2-3", "desc": "2. Fazın zirve kasılması (pres, çekiş veya savuruş kilidi)."},
    {"stage": 5, "short_name": "5. Bitiş / Reset", "desc": "Eksantrik kontrollü iniş ve başlangıç pozisyonuna sıfırlanış."}
  ]
}
```

---

### 2.5. Aşama: Egzersiz Tekillik & Benzerlik Denetimi (Duplicate / Similarity Gatekeeper)
Görsel üretim istemi hazırlamadan önce, tespit edilen hareketler projedeki 115+ egzersizlik ana katalogla taranır:

```bash
node .agents/skills/fitvid_generate/scripts/check_similarity.cjs "<spec.json | 'hareket_adi'>"
```

- **🛑 DUPLICATE (Tam Eşleşme / Mükerrer):** Hareket zaten kütüphanede vardır. Görsel üretilmez, mevcut kart referans gösterilir.
- **⚠️ SIMILAR (%75+ Kuvvetli Benzerlik):** Benzer biyomekanik mekanizma tespit edilmiştir. Görsel üretimi durdurulur ve kullanıcıya fark bildirilir.
- **✅ UNIQUE (Özgün / Yeni):** Kütüphanede benzeri yoktur; 3. Aşamaya (Görsel Üretim) geçmesine izin verilir.

---

### 3. Aşama: Video İskelet Şablonlu `1:1` Stüdyo Görsel Üretimi (Panoramik 16:9 Şerit YASAK!)
`exercise-visual-pipeline` v4 protokolü uyarınca **asla 16:9 yan yana çoklu figür çizdirilmez ve metinle ezbere poz uydurulmaz**:

1. **Gerçek Durak Plakalarını Kes (`extract_pose_plates.py`):**
   - Videonun ilgili hareket aralığı `4 fps` taranır; bacak değişimi olup olmadığı, oturuş rotasyonu ve dizin yerden kalkış ara karesi tespit edilir.
   - En az **6–8 gerçek durak karesi** `1024x1024` poz plakalarına (`plate_XX.jpg`) çıkarılır.
2. **Çift Referanslı Paralel `1:1` Üretim (`image-generator`):**
   - Her durak ayrı bir `1024x1024` (`1:1`) çağrı olarak paralel gönderilir.
   - Her çağrıya hem **`plate_XX.jpg` (birebir iskelet/eklem/zemin şablonu)** hem **`.agents/skills/exercise-visual-pipeline/resources/master_3q_dumbbell.png` (saf beyaz zemin, gri kas çizgileri, `#ea580c` aktif kas stili)** referans verilir.
3. **Çoklu Zemin & Gövde Kilitli Derleme (`compile_studio_exercise.py --strict-qa`):**
   - Ön ayak, arka diz ve parmak ucu aynı zemin çizgisine ayrı temas gölgeleriyle oturtulur (`max_contact_gap_px <= 28px`).
   - `verify_sheet.jpg` içinde gerçek video kareleri ile üretilen çizimler yan yana `read_file` ile doğrulanmadan kullanıcıya sunulmaz.

---

### 4. Aşama: Otomatik Dilimleme ve Medya Paketleme
Görseller üretildikten sonra yerleşik derleme betiği çalıştırılır:

```bash
# Tek bir hareket için:
python3 .agents/skills/fitvid_generate/scripts/compile_progression.py \
  --dir "review_staging/exercise_cards_review/01_movement_id" \
  --image "/path/to/generated_strip.jpg"

# Veya tüm hareketleri içeren JSON şartnamesi ile toplu işlem:
python3 .agents/skills/fitvid_generate/scripts/compile_progression.py \
  --spec "review_staging/exercise_cards_review/specifications.json"
```

Bu betik otomatik olarak:
- Figürleri dikey piksel yoğunluğuna göre algılar ve ayırır.
- Her figürü 768x768 kare tuvalin merkezine (`x=384`) yerleştirir.
- `ai_progression_strip.jpg` (3840x768 birleşik şerit) oluşturur.
- Çift yönlü döngülü (`1->2->3->4->5->4->3->2`) optimize `ai_animation.webp` üretir (**< 150 KB**).
- `ffmpeg` ile H.264 Baseline `ai_clip.mp4` video klibi üretir (**< 300 KB**).

---

### 5. Aşama: Etkileşimli İnceleme Paneli (`preview.html`)
Kullanıcının her hareketi tek ekranda inceleyebilmesi ve geri bildirim verebilmesi için staging galerisi üretilir:

```bash
python3 .agents/skills/fitvid_generate/scripts/generate_review_board.py \
  --spec "review_staging/exercise_cards_review/specifications.json" \
  --out "review_staging/exercise_cards_review/preview.html"
```

**Galeri Özellikleri:**
- Canlı WebP animasyonu ve MP4 video oynatıcı geçiş butonu.
- 5 aşamalı tıklanabilir durak sekmeleri ve detaylı biyomekanik açıklamalar.
- Tam boy 5 aşamalı ilerleme şeridi.
- **Her hareket için bağımsız geri bildirim metin kutusu ve kopyalama butonu.**
- **Toplu Rapor Toplayıcı:** Tek tıkla tüm kutulardaki notları yapılandırılmış markdown raporuna dönüştürür.

---

### 6. Aşama: Revizyon Döngüsü & Üretim Kaydı

#### Revizyon Geldiğinde:
- Onaylanan hareketlere tekrar dokunulmaz.
- Yalnızca revizyon istenen hareket için prompt güncellenir ve yeniden üretilir.
- `preview.html` içindeki "Bu Turda Yapılan Biyomekanik Düzeltmeler" (changelog) kutusuna yapılan düzeltme maddeleri eklenir.

#### Tam Onay Geldiğinde (`"onayladım, kaydet"`):
Kullanıcı onay verdiği an otomatik kayıt betiği çalıştırılır:

```bash
node .agents/skills/fitvid_generate/scripts/register_exercises.cjs \
  "review_staging/exercise_cards_review/specifications.json" \
  "review_staging/exercise_cards_review"
```

Bu betik sırasıyla:
1. `ai_animation.webp` dosyasını `assets/exercises/{id}.webp` yoluna taşır.
2. `ai_clip.mp4` dosyasını `assets/opengym/clips/{id}.mp4` yoluna taşır.
3. `ai_still.webp` dosyasını `assets/opengym/stills/{id}.webp` yoluna taşır.
4. `js/exercises-db.js` içine `EXERCISES_DB`, `guideLibrary` ve `exerciseGuideMap` kayıtlarını ekler.
5. `js/app.js` içine `EXERCISE_MUSCLE_BREAKDOWN` ve `OPENGYM_PREVIEWS` objelerini ekler.
6. `sw.js` içine yeni varlıkları önbellek listesine yazar.
7. Tüm dosyalarda `node -c` çalıştırarak **sözdizimi hatası olmadığını doğrular**.

> [!CAUTION]
> **KATI KURAL:** Asla `git push` çalıştırılmaz! Canlıya alma işlemi yalnızca kullanıcı doğrudan talimat verdiğinde `GEMINI.md` Canlıya Çıkış Protokolü uyarınca yapılır.
