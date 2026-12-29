# Çelik Kodu — Sıfır Riskli Next.js Paralel Geçiş ve Tasarım Yenileme Mimarisi

**Tarih:** 2026-12-29  
**Durum:** Kullanıcı tarafından onaylandı (uygulama planı aşamasında; canlıya hiçbir müdahale yok)

---

## 1. Amaç ve Neden

Mevcut Çelik Kodu PWA uygulaması yaklaşık **91.709 satırlık** derlemesiz saf HTML/CSS/JavaScript yapısıyla çalışmakta ve 6 ana sekme, Yönetici Portalı, 7. Oda (Garmin/Tredict & Yapay Zekâ Köprüsü), Köprü Gümrüğü ve 57 maddelik bekçi sınavı ile olgun bir ürün haline gelmiştir. Mevcut mimari büyümeyi yavaşlatan yapısal sınırlara dayanmıştır:

- **Çift Yayın ve İki Ayrı Ortam:** Ön yüz `fitness.kantarci.io` (GitHub Pages), arka köprü `celik-kodu.vercel.app` (Vercel — `api/tredict.mjs`) üzerinde ayrı yaşamakta; CORS izinleri, sürüm eşitleme ve güvenlik politikaları iki ayrı kanalda sürdürülmektedir.
- **Manuel DOM ve Durum Senkronu:** Bir sekmede değişen verinin diğer ekranlara ve kaydırma konumuna yansıtılması el ile yönetilmektedir.
- **Derleme Öncesi Hata Yakalama Yokluğu:** Tip güvenliği ve şema sözleşmeleri derleme aşamasında değil, çalışma anında veya sonradan koşulan testlerle yakalanabilmektedir.
- **Modern Arayüz Ekosistemine Kapalılık:** Derlemesiz yapıda yalnızca sınırlı eski uyumluluk kütüphaneleri kullanılabilmekte; modern erişilebilir çekmeceler, etkileşimli grafikler, tarih seçiciler ve bileşen kütüphaneleri doğrudan entegre edilememektedir.

**Amaç:** Mevcut canlı web sitesine (`fitness.kantarci.io`), canlı bulut köprüsüne (`celik-kodu.vercel.app`) ve Google Firebase (`fitness-4f427`) sporcu verilerine **sıfır kesinti ve sıfır veri riski** ile dokunmadan; tek çatı altında çalışan, modern bileşenlerle tasarımı yenilenmiş, anında geri dönülebilir yeni bir Next.js (v2) sürümüne güvenli geçiş yol haritasını tanımlamaktır.

---

## 2. Hedefler, Kapsam Dışı ve Anti-Hedefler

### Hedefler
- **Sıfır Kesinti ve Anında Geri Dönüş (Rollback):** Eski canlı sistem geçiş tamamlanana kadar tek bir satır değişmeden çalışır; kesim (cutover) sonrası kritik sorun çıkarsa DNS değişikliği ile 1–5 dakika içinde sıfır veri kaybıyla eski sisteme dönülür.
- **Tek Çatı Mimari:** Web arayüzü ve mevcut `api/tredict.mjs` (9 aksiyon) aynı Next.js projesinde ve aynı alan adında birleşir.
- **Motor-Önce / Tasarım-Sonra Çift Kilidi:** Tasarımı yenilerken hesaplama doğruluğunu riske atmamak için her sekmede önce saf TypeScript domain motoru eski sistemin çıktılarıyla **%100 sayısal/kural eşleşmesi** (`Golden Parity Harness`) ile kilitlenir; ardından yeni modern arayüz giydirilir.
- **%100 Geriye Dönük ve Tahribatsız Firebase Uyumu:** Google Firebase Firestore'daki mevcut tüm koleksiyonlar (`user_roles`, `user_profiles`, `usernames`, `workout_logs` + `items`, `scale_logs`, `measurement_logs`, `user_state` + `days`, `coach_directives`, `custom_programs`, `exercise_bug_reports`, `app_system` [`master_catalog`, `email_config`, `ai_config`], `system_telemetry`) ve `config/firestore.rules` kırılmadan korunur. Tüm `user_state/{uid}` yazımları tahribatsız birleştirme (`merge`) ile yapılır; v1'e ait hiçbir alan silinmez.
- **7 Oda & Köprü Gümrüğü Disiplini:** 7 şef izolasyonu, Köprü Gümrüğü (otomatik onarım, bozuk kayıt reddi, parola/API anahtarı sızıntı kalkanı), Kutu Arıza Duvarı ve 57+ bekçi kuralı TypeScript + Zod + Vitest/Playwright kapılarına eksiksiz taşınır.
- **Çekirdek Öncelikli Hızlı Kesim (1B):** İlk canlı geçişte **6 ana sekme + Yönetici Portalı + 7. Oda (Garmin/Tredict & Yapay Zekâ) + Google ile Giriş** eksiksiz açılır; ikincil yan modüller (InBody/tartı PDF & fotoğraf okuma, Google Takvim canlı eşitleme, misafir demo modu, otomatik onay e-postası, JSON yedek indir/yükle, mobilite testleri, hata bildirimi ve sistem kara kutusu) kesim sonrası **Faz 8**'de mevcut verileri korunarak eklenir.
- **Mobil-Öncelikli PWA ve Çevrimdışı Dayanıklılık:** Spor salonunda internet kesilse bile oturumu açık cihazda aktif antrenman ve set girişi kesintisiz çalışır, bağlantı gelince senkron olur.

### Kapsam Dışı
- **Android (`android-app/`), iOS (`ios-app/`) ve Masaüstü (`desktop-app/`) Yerel Paketleri:** Kullanıcı aktif mobil paket kullanmadığını kesinleştirmiştir; v2 kapsamına dahil edilmez.
- **Firestore Veri Migrasyonu veya Şema Kırılımı:** Mevcut belge adlarının, koleksiyon yollarının veya zorunlu alan isimlerinin değiştirilmesi kesinlikle kapsam dışıdır.
- **Mevcut Canlı Ortama Müdahale & İzinsiz Canlı Yayın:** Kullanıcı açıkça canlıya alma onayı vermeden `fitness.kantarci.io` (GitHub Pages), `celik-kodu.vercel.app` (mevcut Vercel projesi) veya üretim `firestore.rules` değiştirilmez.

### Anti-Hedefler
- Mevcut kök dizindeki çalışan dosyaları (`index.html`, `js/`, `css/`, `api/tredict.mjs`, `vercel.json`, `CNAME`) değiştirip canlı köprüyü veya GitHub Pages'i bozmak.
- Gerçek sporcu hesapları üzerinde yazma/silme veya canlı Garmin/Tredict push testi çalıştırmak.
- `user_state/{uid}` yazımında tam belge ezmesi (overwrite) yaparak v1'in `garminManifests.__watchVault` veya Faz 8'e ertelenen `mobilityTests` gibi alanlarını silmek.
- `assets/` altındaki **173 MB** medya arşivini doğrudan Next.js/Vercel paketine gömüp dağıtım/kota sınırlarına çarpmak.
- Yeni tasarımda **Yalın Koyu Görsel Dil** ve **WCAG kontrast** kurallarını (sıfır telefon emojisi, kutu içinde kutu yasağı, tek parça koyu zemin, küçük çizgisel `i` ikonu) bozmak.

---

## 3. Değerlendirilen Yaklaşımlar ve Kullanıcı Kararları (Approaches)

### A. Geçiş Stratejisi
1. **Paralel Sıfır-Risk Geçişi (SEÇİLEN):** Eski canlı site (GitHub Pages) ve eski bulut köprüsü (Vercel) hiç dokunulmadan yaşamaya devam eder. Yeni Next.js uygulaması izole bir dizinde (`v2-next/`) ve ayrı bir Vercel test adresinde (`v2.fitness.kantarci.io`) kurulur; tüm çekirdek sekmeler doğrulanınca ana alan adı yeni sisteme çevrilir.
2. **Hibrit Aşamalı Geçiş (Elendi):** Aynı pencerede eski ve yeni düzenin birlikte yaşama karmaşası ve canlı köprüye doğrudan temas riski nedeniyle elendi.
3. **Mevcut Yapıyı Koru (Elendi):** Modern bileşen ekosistemi, derleme öncesi tip koruması ve otomatik durum senkronu hedeflerini karşılamadığı için elendi.

### B. Görsel Tasarım Stratejisi
1. **Önce Birebir Taşıma (Elendi):** Kullanıcı geçişle birlikte modern bileşen tabanlı yeni tasarımı istedi.
2. **Taşırken Tasarımı da Yenile — Motor-Önce Çift Kilidi ile (SEÇİLEN):** Her sekme önce saf domain motoru ile eski sistemle %100 sayısal/kural eşleşmesine (`Adım A`) kilitlenir, ardından yeni modern arayüz (`Adım B`) giydirilir.

### C. Denetim Sonrası Kesinleşen 4 Ürün Kararı
1. **Kesim Kapsamı (`1B` — Çekirdek Öncelikli):** İlk canlı geçişte 6 ana sekme + Yönetici Portalı + 7. Oda (Garmin/Tredict & AI) açılır. InBody/tartı PDF & fotoğraf okuma, Google Takvim canlı eşitleme, misafir demo modu, otomatik onay e-postası (`app_system/email_config`), JSON yedek indir/yükle, mobilite testleri, hata bildirimi ve sistem kara kutusu mevcut Firestore verilerine dokunulmadan **Faz 8**'e planlanır.
2. **Eski Site Değişiklik Dondurması (`2A`):** Geçiş boyunca mevcut canlı sitede (`main`) yalnızca acil kritik hata düzeltmeleri yapılır; yeni hareket, kural ve özellikler doğrudan yeni sisteme (`v2-next/`) eklenir. Acil bir düzeltme yapılırsa aynı gün `v2/nextjs-migration` dalına senkronlanır.
3. **Saat Bağlantı Anahtarları (`3A` — Cihazda İzole + Eski Kayda Dokunmama):** v2'de kullanıcı saat tokenları (`Tredict` / `Intervals.icu`) yalnızca cihazda yerel depoda saklanır ve Firestore'a yazılmaz; ancak v2 `user_state/{uid}` yazarken v1'in mevcut `garminManifests.__watchVault` alanını **silmeden korur** (`preserve-on-write`), böylece paralel kullanımda ve acil geri dönüşte v1 cihazlarının saat bağlantısı bozulmaz.
4. **Giriş Ekranı (`4B` — Mevcut Giriş + Google ile Giriş):** Mevcut kullanıcı adı/e-posta + şifre, şifre sıfırlama, zayıf şifre yükseltme ve yönetici onay akışı birebir korunur; buna ek olarak yeni **Google ile Giriş** (`GoogleAuthProvider`) eklenir. Yeni Google kullanıcıları `firestore.rules` kurallarına tam uyumlu şekilde `user_profiles/{authUid}` (`status: 'pending'`), `user_roles/{authUid}` (`role: 'athlete'`) ve benzersiz `usernames/{uname}` kaydıyla yönetici onay kuyruğuna düşer; mevcut onaylı hesaplarla e-posta eşleşmesinde güvenli hesap bağlama akışı uygulanır.

---

## 4. Güvenlik Kalkanı ve İzolasyon Topolojisi

### 4.1 Fiziksel Kod ve Yayın İzolasyonu
- **Klasör ve Branch Ayrımı (Teknik Kararımız):** Yeni Next.js uygulaması mevcut depo içinde ayrı bir alt dizinde (`v2-next/`) ve ayrı bir geliştirme dalında (`v2/nextjs-migration`) geliştirilir. Kök dizindeki mevcut çalışan siteye (`index.html`, `css/`, `js/`, `sw.js`, `api/tredict.mjs`, `vercel.json`, `CNAME`) **sıfır değişiklik** yapılır.
- **İkinci İzole Vercel Projesi:** Mevcut `celik-kodu.vercel.app` projesi (Root Directory: `.`) dokunulmaz kalır. Vercel'de ikinci bir proje (`celik-kodu-v2`, Root Directory: `v2-next`) tanımlanır ve `v2.fitness.kantarci.io` test alan adına bağlanır.
- **Firebase Auth Domain İzni:** Faz 0'da Firebase Console → Authentication → Authorized Domains listesine `v2.fitness.kantarci.io` ve Vercel önizleme domaini eklenir; Google Sign-In sağlayıcısı Firebase Authentication içinde doğrulanır.

### 4.2 Google Firebase Veri Güvenliği ve Kullanıcı Bazlı Yazma Kilidi
- **Tahribatsız Yazma Sözleşmesi (`Non-Destructive Merge`):** v2 tüm `user_state/{uid}` yazımlarında tam belge ezmesi yerine alan-bazlı birleştirme (`merge: true` / açık alan listesiyle `updateDoc`) kullanır. Böylece v1'in `__watchVault` alanı ile Faz 8'e ertelenen `mobilityTests` gibi alanlar asla silinmez.
- **3 Katmanlı Veri Koruması (Teknik Kararımız):**
  1. **Faz 0 Tam Yedek:** İlk yazma testi öncesinde Firestore koleksiyonlarının tam yedeği alınır ve kurtarma testi doğrulanır.
  2. **Firebase Emulator + QA Test Hesabı:** Günlük geliştirme ve CI/E2E testleri yerel Firebase Emulator Suite üzerinde çalışır; canlı Firebase yazma testleri yalnızca özel test hesabında (`usr_v2_sandbox_qa`) yürütülür.
  3. **Kullanıcı Bazlı Yazma İzni Kilidi (`Write Allowlist` — Tek Test Adresinde Çift Güvenlik):** Global tek bir bayrak yerine `v2.fitness.kantarci.io` ortamında **UID bazlı yazma izin listesi** (hem istemci veri katmanında hem Next.js sunucu API rotalarında zorunlu) uygulanır:
     - **Faz 1–4:** İzin listesi boştur (veya yalnızca `usr_v2_sandbox_qa`); tüm gerçek sporcu hesapları otomatik **bulut salt-okunur** modda açılır. Gerçek sporcu kendi verisiyle ekranları karşılaştırıp tarayıcı içinde yerel simülasyon yapabilir, ancak Firestore'a ve saat/Tredict servisine hiçbir yazma isteği çıkmaz ve üstte net `Salt-Okunur Doğrulama Modu` bandı görünür.
     - **Faz 5:** İzin listesine `usr_v2_sandbox_qa` eklenir; uçtan uca canlı yazma testleri koşulur.
     - **Faz 6:** İzin listesine yönetici ve seçili pilot kullanıcı UID'leri eklenir; 1–2 haftalık gerçek antrenman pilotu yürütülür; diğer tüm sporcular hâlâ salt-okunur korunur.
     - **Faz 7 (Kesim):** İzin listesi kilidi üretim profilinde kaldırılır.

### 4.3 173 MB Medya Arşivi Stratejisi
- `assets/` dizini (**173 MB**: `guides` 105 MB, `exercises` 51 MB, `opengym` 15 MB, `diagrams` 2.2 MB) `v2-next/public/` içine **kopyalanmaz**.
- Tüm egzersiz görselleri, animasyonlar ve rehberler tek bir yardımcı (`resolveAssetUrl(path)`) ve `NEXT_PUBLIC_ASSET_BASE_URL` üzerinden çözülür:
  - **Faz 0–5:** Yerel geliştirmede kök `assets/` statik servisinden; `v2.fitness.kantarci.io` üzerinde mevcut `https://fitness.kantarci.io/assets` adresinden okunur.
  - **Faz 6 (Kesim Öncesi):** 173 MB medya arşivi kalıcı statik medya deposuna (önerilen: Cloudflare R2 üzerinde `media.fitness.kantarci.io` — sıfır çıkış ücreti — veya ayrı GitHub Pages medya alt alan adı) taşınır; yalnızca `NEXT_PUBLIC_ASSET_BASE_URL` güncellenir ve tüm katalog öğeleri için HTTP 200 kırık-link taraması yapılır.

### 4.4 Kesim Günü Telefon Sürekliliği ve Rollback Güvenli PWA (Teknik Kararımız)
- **Tahribatsız Yerel Veri Devralma:** Kesim günü `fitness.kantarci.io` açıldığında v2, aynı origin altında duran mevcut v1 yerel verilerini (kişisel Gemini API anahtarı, yerel saat anahtarları, aktif yarım antrenman taslağı, `syncSeal` önbelleği) **silmeden** okur ve yeni anahtarlara kopyalar. Böylece olası DNS geri dönüşünde v1 açıldığında kullanıcı verisi hâlâ yerindedir.
- **Açık Oturum Sürekliliği:** v2, Firebase Auth'ta mevcut v1 ile aynı `indexedDBLocalPersistence` kalıcılığını kullanır; kullanıcılar kesim günü tekrar şifre girmek zorunda kalmaz.
- **Rollback-Güvenli Service Worker (`/sw.js`):** Next.js PWA Service Worker'ı `/sw.js` yolunda yayınlanır, eski `celik-kodu-cache-v*` önbelleklerini temizler (yalnızca `< 6 MB` kabuk ön-önbelleği, medya hariç) ve HTML belge isteklerinde `network-first` stratejisi uygular. DNS geri dönüşünde eski v1'in `/sw.js` dosyası tarayıcı tarafından algılanıp kontrolü temizce geri alır; telefonlar asla v2 önbelleğinde kilitli kalmaz.
- **Çevrimdışı Çalışma:** Halihazırda oturumu açık cihazlarda Firestore `persistentLocalCache` + yerel taslak koruması sayesinde spor salonunda internet kopsa bile tam antrenman yapılır ve bağlantı gelince senkron olur. (Güvenlik nedeniyle v1'in eski yerel parola hash kasası yeni kayıt üretmez.)

---

## 5. Hedef Next.js Mimari Tasarımı

### 5.1 Katmanlı Yapı ve 7 Oda İzolasyonu
Proje 4 keskin katmana ayrılır; UI bileşenleri doğrudan Firestore'a veya harici API'lere yazmaz:

1. **Domain Motoru (`v2-next/src/domain/` — Saf TypeScript, Sıfır React/DOM Bağımlılığı):**
   - `catalog/`: `EXERCISES_DB` (yerleşik SSOT) + Firestore `app_system/master_catalog` 24 saatlik çalışma anı güncellemesi (hidrasyon) + Yönetici buluta katalog yayınlama + 3 modlu kanonik birim/tonaj sınıflandırıcı + kişisel gizleme filtresi (3. Oda).
   - `biomechanics/`: Tek kaynak biyomekanik profil, 5-kademe sıralama, katı süperset kuralları, 10 ana / 31 alt kas haritası, TR/EN normalizasyonu (`normSearchText`).
   - `generator/`: Günlük/haftalık program üretici, 34s/46s toparlanma, 10-kas telafisi, ardışık gün 31-alt-kas koruması, hazır programlar, 20 dk Çelik Akışı (1. Oda).
   - `workout/`: Canlı set yönetimi, Helms Top-Set akıllı ağırlık hafızası, saf vücut ağırlığına hayalet kilo engeli, izometrik en az 30 sn kuralı, yarıda kalan set koruması (2. Oda).
   - `history/`: Antrenman kaydı düzenleme/silme, dakikalık kardiyoya `0 kg` tonaj, tutarlılık onarımı (4. Oda).
   - `analytics/`: Kas haritası sayaçları, Set Dayanıklılığı, Güç Gelişimi, Haftalık Fitness/Kardiyo Puanları, Willardson/Helms/Israetel/Epley kuralları, Tartı/Ölçü özeti (5. Oda).
   - `garmin/`: Garmin kas doğrulaması, karşılıksız harekete isimsiz+notlu gönderim, saatten dönüşte orijinal hareket kimliğiyle sağlık verisi eşleştirme (7. Oda).
   - `customs/`: **Köprü Gümrüğü** — Zod şema doğrulama, eksik birim/tarih/kategori onarımı, boş veya geçersiz kayıt reddi (`<= 20 kg` veya `> 350 kg` tartı engeli vb.), parola/salt/API anahtarı/saat tokenı sızıntı sıyırma kalkanı (`__watchVault` yalnızca mevcut dokümanda dokunulmadan korunur, v2 tarafından yeni token yazılmaz).

2. **Veri ve Eşitleme Katmanı (`v2-next/src/data/`):**
   - Modüler Firebase SDK v10+ (tree-shaken, compat yok).
   - Firestore `persistentLocalCache` + aktif antrenman taslağı için yerel kurtarma deposu.
   - Tüm yazma işlemleri merkezi `customs` (Köprü Gümrüğü), `Write Allowlist` ve `Non-Destructive Merge` kapısından geçer.

3. **Sunucu API Katmanı (`v2-next/src/app/api/` — Next.js Route Handlers):**
   - Mevcut `api/tredict.mjs` içindeki 9 aksiyon aynı sözleşmeyle taşınır: `master-catalog`, `ai-status`, `ai-generate`, `health`, `activities`, `wellness`, `push-workout`, `delete-dates`, `activity-update`.
   - **Firebase Admin Sunucu Doğrulaması (Teknik Kararımız):** `celik-kodu-v2` projesinde Firebase Admin hizmet hesabı tanımlanır. `ai-generate` ve gelecekteki yönetici onaylı bulut kota uç noktaları sunucuda Firebase ID Token + `user_profiles.status === 'approved'` doğrulamasını zorunlu kılar. Kendi `X-Gemini-Key` anahtarını gönderen onaylı kullanıcılar ortak bulut kotasını tüketmeden kendi anahtarlarıyla çağrı yapar.
   - **Dağıtık Saat Gönderim Kilidi (Teknik Kararımız):** Sunucusuz ortamda bellek içi kilit (`userPushLockMap`) birden fazla örnek arasında yarış durumuna açık olduğu için, eşzamanlı `push-workout` koruması Firestore kısa ömürlü atomik kilit belgesi veya Vercel KV üzerinden dağıtık kilit olarak uygulanır.
   - **Güvenlik Başlıkları:** Sıkı CSP (sıfır joker `*`; Faz 0–7'de `pdf.js`/`tesseract.js` olmadığı için `'wasm-unsafe-eval'` gerekmez), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` ve hata metinlerinde hassas anahtar maskeleme korunur.

4. **Yenilenen Arayüz Katmanı (`v2-next/src/features/` — 6 Oda + Yönetici Portalı):**
   - Her sekme kendi izole klasöründe (`generator`, `workout`, `library`, `history`, `analytics`, `profile`, `admin`) ve kendi **Kutu Arıza Duvarı** (`ErrorBoundary`) içinde çalışır.
   - **Tasarım Sistemi ve Kalıcı Görsel Kurallar:** Modern erişilebilir bileşen primitifleri üzerine projenin **Yalın Koyu Görsel Dil** standardı uygulanır: tek parça koyu yüzeyler (`#0B0A14` / `#181530` / `#121024`), tek vurgu rengi (`#8B5CF6`), `%90` oranlı dağıtım çubukları, sıfır telefon emojisi (yalnızca tek renk çizgisel SVG), başlık yanında küçük (`14–15px`) içi boş gri `i` ikonu + modal pencere, kutu içinde kutu yasağı (ince yatay çizgili düz satırlar), tek satır parantezsiz başlıklar, sıfır kaydırma sıçraması ve WCAG ≥ 4.5:1 kontrast.
   - **Akıllı Yükleme (Code Splitting):** Her sekme ve Yönetici Portalı tembel yüklenir.

---

## 6. Adım Adım Güvenli Geçiş Yol Haritası (Faz 0–7 Kesim + Faz 8 Ek Modüller)

Her fazın **zorunlu çıkış kapısı** vardır; kapı %100 geçmeden sonraki faza geçilmez.

| Faz | Kapsam | Zorunlu Çıkış Kapısı (Güvenlik Kilidi) |
| :--- | :--- | :--- |
| **Faz 0: Güvenlik Kalkanı & Altın Referans** | Firestore tam yedeği, QA test hesabı (`usr_v2_sandbox_qa`), Firebase Emulator, eski sistemden **Golden Snapshots** üretimi (57 bekçi testi + 630 program üretimi + kas haritası/puan çıktıları), `v2-next/` iskeleti, tasarım tokenları, CSP, Firebase Admin + Authorized Domains ve `v2.fitness.kantarci.io` Vercel test projesi. | Yedek doğrulandı; `v2.fitness.kantarci.io` güvenli kabukla açılıyor; eski `fitness.kantarci.io` ve `celik-kodu.vercel.app` 0 değişiklikle çalışıyor. |
| **Faz 1: Giriş (+ Google ile Giriş), Profil (6. Oda), Yönetici Portalı & Köprü Gümrüğü** | Mevcut kullanıcı adı/e-posta + şifre, şifre sıfırlama, zayıf şifre yükseltme, yönetici onay akışı **ve yeni Google ile Giriş** (`status: 'pending'` onay kuyruğu + mevcut hesap eşleştirme). Köprü Gümrüğü (Zod + sır temizleme), Kullanıcı Bazlı Yazma Kilidi (`Write Allowlist`), Tahribatsız Merge katmanı, v1 yerel anahtar devralma okuyucusu, yenilenmiş Profil ve Yönetici Portalı (`SİZ` 1. sırada, tek hedefli düzenleme, autocomplete kapalı). | Tüm roller + Google ile yeni/mevcut giriş çalışır; parola/API anahtarı/saat tokenı buluta sızmaz; `__watchVault` ve Faz 8 alanları yazma sırasında silinmez; izin listesi dışındaki hesaplar 0 kaçakla salt-okunur kalır. |
| **Faz 2: Arka Köprü (7. Oda) & Kütüphane (3. Oda)** | 9 bulut köprü aksiyonunun Next.js sunucu rotalarına taşınması (Firebase Admin doğrulama + dağıtık push kilidi); `EXERCISES_DB` + `app_system/master_catalog` çalışma anı güncelleme + Yönetici buluta katalog yayını + 3 modlu birim motoru + kişisel gizleme/açma; yenilenmiş Kütüphane ve Hazır Programlar. | Bulut köprü sözleşme sınavı %100 geçer; ana katalog değişmez; gizlenen hareketler ve bulut katalog güncellemeleri eski ve yeni sistemde birebir aynı çalışır. |
| **Faz 3: Geçmiş (4. Oda) & Analiz (5. Oda)** | **Adım A (Motor):** 10 ana / 31 alt kas haritası, Set Dayanıklılığı, Güç Gelişimi, Haftalık Puanlar, Tartı/Ölçü ve Geçmiş motorlarının Golden Snapshots ile %100 eşleştirilmesi.<br>**Adım B (Tasarım):** Yenilenmiş etkileşimli grafikler, düz satırlı alt kas görünümü, anatomik SVG harita ve Geçmiş düzenleme ekranı. | Gerçek sporcu hesabında eski site ve `v2.fitness.kantarci.io` (salt-okunur) yan yana açıldığında tüm kas sayıları, puanlar, zirve rekorlar ve geçmiş tonajları **virgülüne kadar** eşit çıkar. |
| **Faz 4: Üretici (1. Oda)** | **Adım A (Motor):** Günlük/haftalık program üretimi, 5-kademe biyomekanik sıralama, katı süperset kuralları, 34s/46s toparlanma, 10-kas telafisi, 31-alt-kas koruması ve hibrit AI incelemesi.<br>**Adım B (Tasarım):** Yenilenmiş Üretici, kaydırmasız pop-up akışı ve Haftalık Plan. | 630+ üretim ve süperset senaryosu Golden Parity sınavından %100 geçer; üretilen plan eski sistemin takvim şemasıyla tam uyumludur. |
| **Faz 5: Antrenman & Stüdyo (2. Oda)** | **Adım A (Motor):** Canlı set girişi, Helms Top-Set hafızası, izometrik 30 sn kuralı, yarıda kalan set koruması, sesli dinlenme sayacı, çevrimdışı taslak kurtarma, saat gönderim/dönüş akışı.<br>**Adım B (Tasarım):** Tek elle hatasız spor salonu arayüzü ve sıfır kaydırma sıçraması. | `usr_v2_sandbox_qa` ile uçtan uca senaryo (Üret → Canlı başlat → İnterneti kes/aç → Bitir → Geçmişte düzenle → Analizde gör → Saate gönder/çek) sıfır hatayla tamamlanır. |
| **Faz 6: Medya Taşıma, Tam Bekçi & Paralel Pilot** | 173 MB medya arşivinin kalıcı medya deposuna (`media.fitness.kantarci.io`) taşınması ve 0 kırık bağlantı taraması. Rollback-güvenli `/sw.js` doğrulaması. Tüm 57+ bekçi + Playwright mobil E2E + WCAG kontrast + güvenlik denetimi. Yönetici ve seçili pilot kullanıcılar (allowlist ile) **1–2 hafta gerçek antrenman kullanımı** yapar. | 0 TypeScript/derleme hatası, %100 birim/E2E/kontrast başarısı, 0 kırık medya, 1–2 haftalık gerçek kullanımda 0 veri/saat tutarsızlığı, v1'e geri dönüş tatbikatı başarılı. |
| **Faz 7: Kontrollü Geçiş (Cutover) & 30 Gün Soğuk Yedek** | Kullanıcıdan **açık canlıya çıkış onayı** alınır. Düşük DNS TTL (60–300 sn) önceden ayarlanır; `fitness.kantarci.io` DNS kaydı GitHub Pages'ten yeni Vercel Next.js projesine çevrilir ve allowlist kaldırılır. | Canlı adres tüm çekirdek özellikleriyle + açık telefon oturumlarının kopmamasıyla doğrulanır; eski GitHub Pages sitesi ve `celik-kodu.vercel.app` **30 gün soğuk yedekte** tutulur. |
| **Faz 8 (Kesim Sonrası): Ertelenen Yan Modüller** | InBody/tartı PDF & fotoğraf okuma (sunucu tarafı güvenli Gemini Vision rotası + gerekirse istemci PDF/OCR), Google Takvim canlı eşitleme, misafir demo modu, otomatik onay e-postaları (`app_system/email_config`), JSON yedek indir/yükle, mobilite testleri (`mobilityTests`), egzersiz hata bildirimi (`exercise_bug_reports`) ve sistem kara kutusu (`system_telemetry`). | Her modül mevcut korunan Firestore verileriyle sıfır kayıpla devreye alınır ve kendi E2E/güvenlik testlerinden geçer. |

---

## 7. Acil Geri Dönüş (Rollback) Protokolü

Kesim (Faz 7) sonrasında beklenmedik kritik bir sorun tespit edilirse:
1. **DNS Geri Alma (1–5 Dakika):** `fitness.kantarci.io` DNS kaydı eski GitHub Pages hedefine geri çevrilir.
2. **Service Worker ve Telefon Kurtarma:** v2'nin `/sw.js` dosyası `network-first` belge stratejisiyle kurulduğu için telefonlar eski v1'in `/sw.js` sürümünü otomatik devralır; v1'in yerel anahtarları silinmeden korunduğu için oturum ve yerel ayarlar bozulmaz.
3. **Eski Köprü Zaten Hazır:** Eski `celik-kodu.vercel.app` projesi 30 gün boyunca açık tutulduğu için saat ve yapay zeka köprüleri anında çalışmaya devam eder.
4. **Sıfır Veri Kaybı:** Tahribatsız birleştirme (`merge`) ve geriye dönük tam şema uyumu sayesinde v2'de kaydedilen yeni antrenmanlar eski sitede de eksiksiz görüntülenir; v1'in `__watchVault` ve Faz 8 alanları hiç silinmemiştir.

---

## 8. Karar Özeti ve Builder'a Bırakılanlar

### Kullanıcının Kesinleştirdiği Kararlar
- **Geçiş Stratejisi:** 1. Paralel Sıfır-Risk Geçişi.
- **Platform Kapsamı:** Yalnızca Web/PWA (Android/iOS yerel paketleri kapsam dışı).
- **Görsel Kapsam:** 2. Taşırken Tasarımı da Yenile (Motor-Önce / Tasarım-Sonra çift kilidi ile).
- **Kesim Kapsamı (`1B`):** İlk geçişte 6 ana sekme + Yönetici Portalı + 7. Oda; ek yan özellikler verileri korunarak Faz 8'de.
- **Eski Site Dondurma (`2A`):** Geçiş boyunca eski sitede yalnızca acil hata düzeltmesi.
- **Saat Anahtarları (`3A`):** v2'de yalnızca cihazda, eski sistemin bulut kaydına dokunulmadan koruma.
- **Giriş Ekranı (`4B`):** Mevcut giriş + yönetici onaylı yeni Google ile Giriş.

### Bizim Belirlediğimiz Teknik Güvenlik Kararları (Kontrol İçin Özet)
1. **Kullanıcı Bazlı Yazma Kilidi:** Test adresinde yalnızca izin verilen test/pilot hesapları yazabilir; diğer tüm gerçek hesaplar otomatik salt-okunur kalır.
2. **Kesim Günü Telefon Sürekliliği:** Açık oturumlar ve yerel kişisel anahtarlar silinmeden devralınır; geri dönüşte telefonlar eski önbelleğe takılmaz.
3. **Sunucu Tarafında Gerçek Yetki ve Dağıtık Kilit:** Yapay zekâ ve saat köprüsü sunucuda gerçek Firebase kimlik doğrulaması ve çakışma önleyici dağıtık kilitle korunur.
4. **Fiziksel İzolasyon ve Ayrı Medya Deposu:** Yeni sürüm ayrı alt klasörde (`v2-next/`) ve ayrı Vercel projesinde (`v2.fitness.kantarci.io`) yaşar; 173 MB medya pakete gömülmez.
5. **Tahribatsız Yazma & Görsel Çizgi:** Eski sisteme ait alanlar asla ezilmez; yenilenen tasarımda Yalın Koyu Görsel Dil ve WCAG kontrast standartları korunur.

### Builder'a Bırakılan Uygulama Detayları
- Next.js, Tailwind CSS, ESLint/Prettier ve paketlerin kesin sürüm numaraları.
- Grafik kütüphanesi (Recharts / Visx / ECharts), headless UI primitifleri (Radix UI / Base UI) ve dağıtık kilit deposu (Firestore atomik kilit belgesi vs. Vercel KV) seçimi.
- `v2-next/src/` içindeki alt dosya ve bileşen kırılımları.
- Golden Snapshots dosya biçimi ve Vitest/Playwright koşucu ayarları.
