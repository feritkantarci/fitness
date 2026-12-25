---
name: library-guard
description: Çelik Kodu Kütüphane sekmesini (#libraryTab, js/chiefs/library-chief.js) ve egzersiz ana veri tabanını (EXERCISES_DB) yöneten Kısım Şefi becerisi. Hareket ekleme, sınıflandırma, gizleme/açma ve kas haritası eşleştirmesinde uygulanır.
---

# 📚 3. Oda — Kütüphane & Ana Havuz Şefi (`library-guard`)

- **Fiziksel Oda Dosyası:** `js/chiefs/library-chief.js` (ve kanonik sınıflandırıcı çekirdek: `js/chiefs/shared-core.js`)
- **Zorunlu Sınav Maddeleri:** `T6` (3 modlu birim sınıflandırması: `Hollow Body -> sn`, `Kapalı Alan Kürek -> dk`, `Farmers Walk -> sn`), `T29` (Dips ayrımı), `T36` (Kapsamlı dışlama önbelleği), `T80` (6'lı sayfalı geniş kart normal görünümü, yalnızca yöneticiye açık 10 ana kas/alet/kart grubu düzenleme görünümü ve Kütüphane/Üretici/Analiz/Bulut senkronizasyonu)

## Görev Kapsamı (`#libraryTab`)
1. `EXERCISES_DB` ve `ACADEMIC_EXERCISE_SPEC` içindeki tüm egzersizlerin Tek Doğruluk Kaynağı (SSOT) bütünlüğünü korur.
2. Hazır program kataloğunu, hareket rehberlerini, görsel/video eşleşmelerini, sayfa başına 6 hareketlik geniş kart normal görünümünü (isim altında primer kas ve aletler, dokununca animasyon) ve kişisel havuz gizleme/geri açma (`toggleExcludeExercise` / `setUserExcludedExerciseIds`) filtresini yönetir.
3. Yalnızca doğrulanmış yönetici hesabında (`isVerifiedAdminSession`) her hareket kartında görünen kalem ikonu (`openLibExerciseEditModal`) ile açılan tekil düzenleme penceresinden kart grubu (`Fitness` / `Fonksiyonel` / `Kardiyo`), gerekli aletler ve 10 ana kas grubu üzerinden primer/sekonder atamaları `app_system/master_catalog` (`exerciseOverridesJson`) üzerinden kalıcı olarak güncellenir; eski kayıtlarda eksik olan bayraklar (`isTimeBased`, `isBodyweight`, `category`, `metricUnit`) kanonik çözümleyici (`resolveCanonicalDbExercise`) ile tamamlanır.

## Kırmızı Çizgiler ve Kurallar
- **Ana Havuz Dokunulmazlığı & Emeklilik İstisnası:** Kullanıcı bir hareketi kapattığında kaynak koddan silinmez; yalnızca kişisel yerel ayarında gizlenir. Yalnızca yönetici tarafından kalıcı olarak emekli edilen kimlikler (`RETIRED_CATALOG_EXERCISE_IDS`) yerel paketten, buluttan ve yerel önbellekten arındırılır; bayat önbellekten geri dirilemeyeceği `T6` ile doğrulanır.
- **TR/EN Metin Normalizasyonu:** Türkçe (`İ`, `ı`) ve İngilizce (`I`, `i`) kas/hareket eşleştirmelerinde `normSearchText` kullanılır; `'lat'` gibi kısa dizgiler kelime sınırı olmadan eşleştirilmez.
- **Birim, Ekipman & Kategori Tutarlılığı:** Süreli izometrikler (`plank`, `hollow`, `carry`), dakikalık kardiyolar (`cond_*`, `indoor_row`) ve kondisyon hareketleri (`conditioning`) tek merkezden sınıflandırılır; önerilen tüm `recId` kimlikleri `EXERCISES_DB` içinde mevcuttur. Animasyonunda kısa direnç bandı kullanılan `bw_lateral_shuffle` (`Lateral Shuffle (Kısa Bantlı Yanal Adımlama)`) hareketi `equipment: "mini_band"` (`Kısa Bant`) olarak tanımlanır ve kısa bant seçili olmadığında ekipman filtresinden elenir.
- **Fonksiyonel Fitness Ayrımı (Mevcut & Yeni Tüm Hareketler):** Çok eklemli, eklem açıcı, mobilite, kettlebell/plaka akışı veya gövde stabilitesi odaklı tüm mevcut ve yeni eklenen hareketler `tags` içinde `functional_fitness` ile işaretlenir. Kütüphane sekmesi (`#libraryTab`) bunları üst mod geçişiyle **Fitness** (klasik kas geliştirme), **Fonksiyonel** (`functional_fitness`) ve **Kardiyo** (`cond_*`) olarak üç ayrı listede sunar; `T6` sınavı eksik etiketli hareket olmamasını denetler.
- **Hata Hafızası Sicili:** Kullanıcının kütüphane veya egzersiz sınıflandırmasında yakaladığı her hata `scripts/tab-watchdog.js` sınavına kalıcı madde olarak eklenir.
