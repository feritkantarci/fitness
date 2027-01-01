// ==================== ORTAK ÇEKİRDEK & BİLİMSEL METRİK MOTORU (SHARED CORE) ====================
// ==================== APPLICATION CORE LOGIC ====================
        // ==================== CANVA MINIMALIST VECTOR ICON SYSTEM (DAHYNZmpUlM) ====================
        const CANVA_ICONS = {
            crosshair: `<svg class="cv-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="8" cy="8" r="4.5"/><circle cx="8" cy="8" r="1.2" fill="currentColor"/><path d="M8 1.5v2.2M8 12.3v2.2M1.5 8h2.2M12.3 8h2.2"/></svg>`,
            sparkle: `<svg class="cv-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M8 1.5L9.6 6.4L14.5 8L9.6 9.6L8 14.5L6.4 9.6L1.5 8L6.4 6.4L8 1.5Z"/><path d="M13 2v2M12 3h2M3 12v2M2 13h2"/></svg>`,
            calendar: `<svg class="cv-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="2" y="3" width="12" height="11" rx="2"/><path d="M5 1.5v2.5M11 1.5v2.5M2 6.5h12"/><rect x="4.5" y="8.8" width="1.5" height="1.5" rx="0.3"/><rect x="7.2" y="8.8" width="1.5" height="1.5" rx="0.3"/><rect x="10" y="8.8" width="1.5" height="1.5" rx="0.3"/></svg>`,
            bolt: `<svg class="cv-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M9 1.5L3 9h4.5L6.8 14.5L13 7H8.5L9 1.5Z"/></svg>`,
            refresh: `<svg class="cv-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M13.5 8a5.5 5.5 0 0 1-9.4 3.9M2.5 8a5.5 5.5 0 0 1 9.4-3.9"/><path d="M10 1.8l2.2 2.3L9.8 6M6 14.2L3.8 11.9 6.2 10"/></svg>`,
            sliders: `<svg class="cv-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M2 4h3.5M8.5 4H14M2 8h6.5M11.5 8H14M2 12h2.5M7.5 12H14"/><circle cx="7" cy="4" r="1.5"/><circle cx="10" cy="8" r="1.5"/><circle cx="6" cy="12" r="1.5"/></svg>`,
            play: `<svg class="cv-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4.5 2.8L12.8 8L4.5 13.2V2.8Z"/></svg>`,
            note: `<svg class="cv-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M2.5 3.5A1.5 1.5 0 0 1 4 2h8a1.5 1.5 0 0 1 1.5 1.5v6A1.5 1.5 0 0 1 12 11H6.5L3.8 13.5V11H4a1.5 1.5 0 0 1-1.5-1.5v-6Z"/><path d="M5.5 5.5h5M5.5 8h3.5"/></svg>`
        };
        window.CANVA_ICONS = CANVA_ICONS;

        function normSearchText(s) {
            return String(s || '')
                .replace(/İ/g, 'i')
                .replace(/I/g, 'i')
                .replace(/ı/g, 'i')
                .toLowerCase()
                .replace(/\u0307/g, '')
                .replace(/ı/g, 'i')
                .trim();
        }
        window.normSearchText = normSearchText;

        window.__celikNowMs = function() {
            return (typeof window.__mockNowMs === 'number' && Number.isFinite(window.__mockNowMs) && window.__mockNowMs > 0)
                ? window.__mockNowMs
                : Date.now();
        };


        // ==================== MUSCLE RADAR & REGION DEFINITIONS ====================
        
        // STUDIO_REGION_MAP hoisted above

        const TARGET_REGIONS = {
            chest: { name: "Göğüs" },
            back: { name: "Sırt" },
            shoulders: { name: "Omuz" },
            biceps: { name: "Biceps" },
            triceps: { name: "Triceps" },
            quads: { name: "Ön Bacak" },
            hamstrings: { name: "Arka Bacak" },
            glutes: { name: "Kalça" },
            core: { name: "Karın & Core" },
            calves: { name: "Kalf" },
            calves_grip: { name: "Kalf & Kavrama" },
            full_body: { name: "Tüm Vücut" },
            legs: { name: "Bacak" },
            arms: { name: "Kol" }
        };

        const MUSCLE_DEFS = {
            chest: { name: "Göğüs", icon: "", desc: "Üst, Orta ve Alt Göğüs", color: "#38bdf8" },
            back: { name: "Sırt & Kanat", icon: "", desc: "Kanat, Orta ve Üst Sırt", color: "#818cf8" },
            shoulders: { name: "Omuz", icon: "", desc: "Ön, Yan ve Arka Omuz", color: "#f59e0b" },
            biceps: { name: "Ön Kol (Pazı)", icon: "", desc: "Pazı & Kol Çekiş Gücü", color: "#ec4899" },
            triceps: { name: "Arka Kol", icon: "", desc: "Arka Kol & Kol İtiş Gücü", color: "#10b981" },
            quads: { name: "Ön Bacak", icon: "", desc: "Ön Bacak & Çömelme Gücü", color: "#06b6d4" },
            hamstrings: { name: "Arka Bacak", icon: "", desc: "Arka Bacak & Eğilme Gücü", color: "#f97316" },
            glutes: { name: "Kalça", icon: "", desc: "Kalça & Denge Gücü", color: "#a855f7" },
            core: { name: "Karın & Bel", icon: "", desc: "Ön Karın, Yan Karın & Bel Çevresi", color: "#eab308" },
            calves_grip: { name: "Baldır & Tutuş", icon: "", desc: "Baldır, Ayak Bileği & El Tutuşu", color: "#94a3b8" }
        };

        // ==================== BÖLGESEL KAS HARİTASI (SSOT) ====================
        const EXERCISE_ANATOMY_MAP = {
          "db_bench_press": {
                    "primary": "Orta Göğüs",
                    "secondary": "Ön Omuz, Arka Kol Dış Baş, Arka Kol Alt Baş",
                    "subKey": "chest_mid",
                    "primarySubKeys": [
                              "chest_mid"
                    ],
                    "secondarySubKeys": [
                              "shoulders_front",
                              "triceps_lateral",
                              "triceps_medial"
                    ],
                    "allSubKeys": [
                              "chest_mid"
                    ],
                    "isComplex": false,
                    "proof": "Düz sehpada dirsekleri 45° açıyla indirip itmek, göğsün tam orta kısmını en geniş açıda gerip sıkıştırır; kolları düzleştirirken triceps ve ön omuz da yardıma girer."
          },
          "db_incline_press": {
                    "primary": "Üst Göğüs",
                    "secondary": "Orta Göğüs, Ön Omuz, Arka Kol Dış Baş, Arka Kol Alt Baş",
                    "subKey": "chest_upper",
                    "primarySubKeys": [
                              "chest_upper"
                    ],
                    "secondarySubKeys": [
                              "chest_mid",
                              "shoulders_front",
                              "triceps_lateral",
                              "triceps_medial"
                    ],
                    "allSubKeys": [
                              "chest_upper"
                    ],
                    "isComplex": false,
                    "proof": "Sehpayı 30-45° yukarı kaldırmak itiş yönünü köprücük kemiğine taşır; böylece yük orta göğüsten doğrudan üst göğse ve ön omuza geçer."
          },
          "db_floor_press": {
                    "primary": "Orta Göğüs, Arka Kol Dış Baş, Arka Kol Alt Baş",
                    "secondary": "Ön Omuz",
                    "subKey": "chest_mid",
                    "primarySubKeys": [
                              "chest_mid",
                              "triceps_lateral",
                              "triceps_medial"
                    ],
                    "secondarySubKeys": [
                              "shoulders_front"
                    ],
                    "allSubKeys": [
                              "chest_mid",
                              "triceps_lateral",
                              "triceps_medial"
                    ],
                    "isComplex": false,
                    "proof": "Yerde yatarken dirseklerin zemine değmesi kolun fazla geriye gitmesini önler; dipten hız almadan yapılan itiş orta göğsü ve özellikle tricepsin kol kilitleme gücünü vurur."
          },
          "bb_bench_press": {
                    "primary": "Orta Göğüs",
                    "secondary": "Ön Omuz, Arka Kol Dış Baş, Arka Kol Alt Baş",
                    "subKey": "chest_mid",
                    "primarySubKeys": [
                              "chest_mid"
                    ],
                    "secondarySubKeys": [
                              "shoulders_front",
                              "triceps_lateral",
                              "triceps_medial"
                    ],
                    "allSubKeys": [
                              "chest_mid"
                    ],
                    "isComplex": false,
                    "proof": "Düz sehpada iki eli sabit barla birleştirerek ağır itiş yapmak, orta göğse en yüksek ağırlığı yüklerken kolları kilitleyen tricepsi ve ön omzu güçlü çalıştırır."
          },
          "bb_incline_bench": {
                    "primary": "Üst Göğüs",
                    "secondary": "Orta Göğüs, Ön Omuz, Arka Kol Dış Baş, Arka Kol Alt Baş",
                    "subKey": "chest_upper",
                    "primarySubKeys": [
                              "chest_upper"
                    ],
                    "secondarySubKeys": [
                              "chest_mid",
                              "shoulders_front",
                              "triceps_lateral",
                              "triceps_medial"
                    ],
                    "allSubKeys": [
                              "chest_upper"
                    ],
                    "isComplex": false,
                    "proof": "Yukarı eğimli sehpada barı üst göğse indirip itmek, göğsün üst kısmını (köprücük kemiği altını) ve ön omuzları ana hedef yapar."
          },
          "bb_close_grip_bench": {
                    "primary": "Arka Kol Dış Baş, Arka Kol Alt Baş",
                    "secondary": "Orta Göğüs, Ön Omuz, Arka Kol Uzun Baş",
                    "subKey": "triceps_lateral",
                    "primarySubKeys": [
                              "triceps_lateral",
                              "triceps_medial"
                    ],
                    "secondarySubKeys": [
                              "chest_mid",
                              "shoulders_front",
                              "triceps_long"
                    ],
                    "allSubKeys": [
                              "triceps_lateral",
                              "triceps_medial"
                    ],
                    "isComplex": false,
                    "proof": "Barı dar tutup dirsekleri gövdeye yakın indirip itmek, göğsün yükünü azaltır ve arka kolun dış ile alt kısmına çok yüksek itiş gücü bindirir."
          },
          "mach_cable_crossover": {
                    "primary": "Orta Göğüs, Alt Göğüs",
                    "secondary": "Ön Omuz",
                    "subKey": "chest_mid",
                    "primarySubKeys": [
                              "chest_mid",
                              "chest_lower"
                    ],
                    "secondarySubKeys": [
                              "shoulders_front"
                    ],
                    "allSubKeys": [
                              "chest_mid",
                              "chest_lower"
                    ],
                    "isComplex": false,
                    "proof": "Dirsekleri büküp açmadan kolları önde birbirine kavuşturmak (sarılmak gibi), tricepsi devre dışı bırakır ve doğrudan orta ile iç göğüs liflerini sıkıştırır."
          },
          "mach_pec_deck": {
                    "primary": "Orta Göğüs",
                    "secondary": "Ön Omuz",
                    "subKey": "chest_mid",
                    "primarySubKeys": [
                              "chest_mid"
                    ],
                    "secondarySubKeys": [
                              "shoulders_front"
                    ],
                    "allSubKeys": [
                              "chest_mid"
                    ],
                    "isComplex": false,
                    "proof": "Makinede oturarak kolları önde birleştirmek, kol kaslarını yormadan sadece orta ve iç göğsü izole şekilde çalıştırır."
          },
          "bw_pushup": {
                    "primary": "Orta Göğüs",
                    "secondary": "Ön Omuz, Arka Kol Dış Baş, Arka Kol Alt Baş, Derin İç Karın",
                    "subKey": "chest_mid",
                    "primarySubKeys": [
                              "chest_mid"
                    ],
                    "secondarySubKeys": [
                              "shoulders_front",
                              "triceps_lateral",
                              "triceps_medial",
                              "core_deep"
                    ],
                    "allSubKeys": [
                              "chest_mid"
                    ],
                    "isComplex": false,
                    "proof": "Yerde vücudu düz bir tahta gibi tutarak kendini yukarı itmek orta göğsü ve tricepsi çalıştırırken, belin sarkmasını önlemek için karın (core) kaslarını sürekli sıkar."
          },
          "bw_decline_pushup": {
                    "primary": "Üst Göğüs",
                    "secondary": "Orta Göğüs, Ön Omuz, Arka Kol Dış Baş, Arka Kol Alt Baş, Derin İç Karın",
                    "subKey": "chest_upper",
                    "primarySubKeys": [
                              "chest_upper"
                    ],
                    "secondarySubKeys": [
                              "chest_mid",
                              "shoulders_front",
                              "triceps_lateral",
                              "triceps_medial",
                              "core_deep"
                    ],
                    "allSubKeys": [
                              "chest_upper"
                    ],
                    "isComplex": false,
                    "proof": "Ayakları sehpaya koyup eller yerde şınav çekmek, vücut açısını yukarı eğimli (incline) prese çevirir ve yükü üst göğüs ile ön omuza bindirir."
          },
          "bw_diamond_pushup": {
                    "primary": "Arka Kol Dış Baş, Arka Kol Alt Baş",
                    "secondary": "Orta Göğüs, Ön Omuz, Derin İç Karın",
                    "subKey": "triceps_lateral",
                    "primarySubKeys": [
                              "triceps_lateral",
                              "triceps_medial"
                    ],
                    "secondarySubKeys": [
                              "chest_mid",
                              "shoulders_front",
                              "core_deep"
                    ],
                    "allSubKeys": [
                              "triceps_lateral",
                              "triceps_medial"
                    ],
                    "isComplex": false,
                    "proof": "Eller göğüs altında birbirine yakın (elmas şeklinde) şınav çekildiğinde dirsekler tamamen bükülüp açılır; arka kolu en sert çalıştıran vücut ağırlığı hareketidir."
          },
          "bw_dips": {
                    "primary": "Alt Göğüs, Arka Kol Dış Baş, Arka Kol Alt Baş",
                    "secondary": "Orta Göğüs, Ön Omuz",
                    "subKey": "chest_lower",
                    "primarySubKeys": [
                              "chest_lower",
                              "triceps_lateral",
                              "triceps_medial"
                    ],
                    "secondarySubKeys": [
                              "chest_mid",
                              "shoulders_front"
                    ],
                    "allSubKeys": [
                              "chest_lower",
                              "triceps_lateral",
                              "triceps_medial"
                    ],
                    "isComplex": false,
                    "proof": "Gövdeyi hafif öne eğerek paralel barda kendini yukarı itmek, göğsün alt çizgisini (alt göğüs) ve arka kolun dış/alt kısmını çok yoğun çalıştırır."
          },
          "bw_bench_dips": {
                    "primary": "Arka Kol Dış Baş, Arka Kol Alt Baş",
                    "secondary": "Ön Omuz",
                    "subKey": "triceps_medial",
                    "primarySubKeys": [
                              "triceps_lateral",
                              "triceps_medial"
                    ],
                    "secondarySubKeys": [
                              "shoulders_front"
                    ],
                    "allSubKeys": [
                              "triceps_lateral",
                              "triceps_medial"
                    ],
                    "isComplex": false,
                    "proof": "Eller sırt arkasında sehpadayken gövde dik kaldığı için yük alt göğse değil doğrudan arka kolun dış ve alt kısmına biner."
          },
          "db_renegade_pushup": {
                    "primary": "Orta Göğüs, Kanatlar, Orta Sırt, Yan Karın",
                    "secondary": "Arka Kol Dış Baş, Arka Kol Alt Baş, Ön Omuz, Pazı Dış Baş, Derin İç Karın",
                    "subKey": "chest_mid",
                    "primarySubKeys": [
                              "chest_mid",
                              "back_lats",
                              "back_mid",
                              "core_obliques"
                    ],
                    "secondarySubKeys": [
                              "triceps_lateral",
                              "triceps_medial",
                              "shoulders_front",
                              "biceps_long",
                              "core_deep"
                    ],
                    "allSubKeys": [
                              "chest_mid",
                              "back_lats",
                              "back_mid",
                              "core_obliques"
                    ],
                    "isComplex": true,
                    "proof": "Şınav kısmında orta göğüs ve triceps iterken, tek kolla dambılı çektiğin kısımda kanat ve orta sırt çalışır; tek el üstünde dengede kalmak yan karın kaslarını ateşler."
          },
          "db_overhead_press": {
                    "primary": "Ön Omuz",
                    "secondary": "Yan Omuz, Arka Kol Dış Baş, Arka Kol Alt Baş, Üst Sırt & Trapez",
                    "subKey": "shoulders_front",
                    "primarySubKeys": [
                              "shoulders_front"
                    ],
                    "secondarySubKeys": [
                              "shoulders_side",
                              "triceps_lateral",
                              "triceps_medial",
                              "traps"
                    ],
                    "allSubKeys": [
                              "shoulders_front"
                    ],
                    "isComplex": false,
                    "proof": "Sırtı 80-85° dik sehpaya yaslayıp ağırlığı baş üstüne itmek bacaklardan hız almayı keser; ön omuzu ana hedef yaparken yan omuz ve arka kolu yardımcı çalıştırır."
          },
          "db_standing_overhead_press": {
                    "primary": "Ön Omuz",
                    "secondary": "Yan Omuz, Arka Kol Dış Baş, Arka Kol Alt Baş, Üst Sırt & Trapez, Derin İç Karın",
                    "subKey": "shoulders_front",
                    "primarySubKeys": [
                              "shoulders_front"
                    ],
                    "secondarySubKeys": [
                              "shoulders_side",
                              "triceps_lateral",
                              "triceps_medial",
                              "traps",
                              "core_deep"
                    ],
                    "allSubKeys": [
                              "shoulders_front"
                    ],
                    "isComplex": false,
                    "proof": "Ayakta dambılları baş üstüne iterken ön ve yan omuz ana işi yapar; ağırlık tepedeyken sağa sola sallanmamak için tüm karın (core) ve kalça kasları kilitlenir."
          },
          "db_arnold_press": {
                    "primary": "Ön Omuz, Yan Omuz",
                    "secondary": "Arka Kol Dış Baş, Arka Kol Alt Baş, Üst Sırt & Trapez",
                    "subKey": "shoulders_front",
                    "primarySubKeys": [
                              "shoulders_front",
                              "shoulders_side"
                    ],
                    "secondarySubKeys": [
                              "triceps_lateral",
                              "triceps_medial",
                              "traps"
                    ],
                    "allSubKeys": [
                              "shoulders_front",
                              "shoulders_side"
                    ],
                    "isComplex": false,
                    "proof": "Avuç içleri sana bakarken başlayıp yukarı iterken dışa çevirmek, hareketin başında ön omzu, yukarı çıkarken ise yan omzu kesintisiz çalıştırır."
          },
          "db_lateral_raise": {
                    "primary": "Yan Omuz",
                    "secondary": "Üst Sırt & Trapez",
                    "subKey": "shoulders_side",
                    "primarySubKeys": [
                              "shoulders_side"
                    ],
                    "secondarySubKeys": [
                              "traps"
                    ],
                    "allSubKeys": [
                              "shoulders_side"
                    ],
                    "isComplex": false,
                    "proof": "Kolları yanlardan omuz hizasına doğru açmak, omuza genişlik veren yan omuz kasını doğrudan ve tek başına hedef alır."
          },
          "mach_cable_lateral": {
                    "primary": "Yan Omuz",
                    "secondary": "Üst Sırt & Trapez",
                    "subKey": "shoulders_side",
                    "primarySubKeys": [
                              "shoulders_side"
                    ],
                    "secondarySubKeys": [
                              "traps"
                    ],
                    "allSubKeys": [
                              "shoulders_side"
                    ],
                    "isComplex": false,
                    "proof": "Dambılda kol aşağıdayken yük sıfırlanır ama kablo makarası hareketin en alt noktasından en üst noktasına kadar yan omuza sürekli yük bindirir."
          },
          "mach_face_pull": {
                    "primary": "Arka Omuz",
                    "secondary": "Orta Sırt, Üst Sırt & Trapez",
                    "subKey": "shoulders_rear",
                    "primarySubKeys": [
                              "shoulders_rear"
                    ],
                    "secondarySubKeys": [
                              "back_mid",
                              "traps"
                    ],
                    "allSubKeys": [
                              "shoulders_rear"
                    ],
                    "isComplex": false,
                    "proof": "Halatı yüzüne doğru çekip elleri iki yana açmak, duruşu dikleştiren arka omuzları, kürek kemiği çevresini ve omuz eklemini koruyan iç denge kaslarını doğrudan çalıştırır."
          },
          "kneeling_plate_front_raise": {
                    "primary": "Ön Omuz",
                    "secondary": "Üst Göğüs, Derin İç Karın",
                    "subKey": "shoulders_front",
                    "primarySubKeys": [
                              "shoulders_front"
                    ],
                    "secondarySubKeys": [
                              "chest_upper",
                              "core_deep"
                    ],
                    "allSubKeys": [
                              "shoulders_front"
                    ],
                    "isComplex": false,
                    "proof": "İki diz üstünde durmak belden hız almayı keser; plakayı önden yüz hizasına kaldırmak doğrudan ön omuz ve üst göğsü çalıştırır."
          },
          "kb_press": {
                    "primary": "Ön Omuz",
                    "secondary": "Yan Omuz, Arka Kol Dış Baş, Arka Kol Alt Baş, Üst Sırt & Trapez, Yan Karın",
                    "subKey": "shoulders_front",
                    "primarySubKeys": [
                              "shoulders_front"
                    ],
                    "secondarySubKeys": [
                              "shoulders_side",
                              "triceps_lateral",
                              "triceps_medial",
                              "traps",
                              "core_obliques"
                    ],
                    "allSubKeys": [
                              "shoulders_front"
                    ],
                    "isComplex": false,
                    "proof": "Kettlebell'in topuzu elin dış kısmında durduğu için yukarı iterken omuzun iç denge kasları dambıla göre çok daha fazla çalışır; tek kolla yapılması yan karnı da devreye sokar."
          },
          "bb_overhead_press": {
                    "primary": "Ön Omuz",
                    "secondary": "Yan Omuz, Arka Kol Dış Baş, Arka Kol Alt Baş, Üst Sırt & Trapez, Derin İç Karın",
                    "subKey": "shoulders_front",
                    "primarySubKeys": [
                              "shoulders_front"
                    ],
                    "secondarySubKeys": [
                              "shoulders_side",
                              "triceps_lateral",
                              "triceps_medial",
                              "traps",
                              "core_deep"
                    ],
                    "allSubKeys": [
                              "shoulders_front"
                    ],
                    "isComplex": false,
                    "proof": "Ayakta düz barı baş üstüne ağır şekilde itmek ön ve yan omuzları büyütürken, barı dengede tutmak için karın, alt bel ve üst sırtı taş gibi sıkar."
          },
          "bb_push_press": {
                    "primary": "Ön Omuz",
                    "secondary": "Yan Omuz, Arka Kol Dış Baş, Arka Kol Alt Baş, Dış Ön Bacak, Derin İç Karın",
                    "subKey": "shoulders_front",
                    "primarySubKeys": [
                              "shoulders_front"
                    ],
                    "secondarySubKeys": [
                              "shoulders_side",
                              "triceps_lateral",
                              "triceps_medial",
                              "legs_quad_outer",
                              "core_deep"
                    ],
                    "allSubKeys": [
                              "shoulders_front"
                    ],
                    "isComplex": false,
                    "proof": "Dizleri hafif büküp bacaklardan patlayıcı güç alarak barı baş üstüne fırlatmak, normalden daha ağır kilolarla ön/yan omuz ve tricepsi çalıştırmanı sağlar."
          },
          "db_push_press": {
                    "primary": "Ön Omuz",
                    "secondary": "Yan Omuz, Arka Kol Dış Baş, Arka Kol Alt Baş, Dış Ön Bacak, Derin İç Karın",
                    "subKey": "shoulders_front",
                    "primarySubKeys": [
                              "shoulders_front"
                    ],
                    "secondarySubKeys": [
                              "shoulders_side",
                              "triceps_lateral",
                              "triceps_medial",
                              "legs_quad_outer",
                              "core_deep"
                    ],
                    "allSubKeys": [
                              "shoulders_front"
                    ],
                    "isComplex": false,
                    "proof": "Bacak itişiyle hız kazandırıp dambılları baş üstüne kilitlemek; ön/yan omuz, triceps ve bacak itiş gücünü aynı anda çalıştırır."
          },
          "kb_halo": {
                    "primary": "Arka Omuz, Yan Omuz",
                    "secondary": "Üst Sırt & Trapez, Orta Sırt, Derin İç Karın",
                    "subKey": "shoulders_rear",
                    "primarySubKeys": [
                              "shoulders_rear",
                              "shoulders_side"
                    ],
                    "secondarySubKeys": [
                              "traps",
                              "back_mid",
                              "core_deep"
                    ],
                    "allSubKeys": [
                              "shoulders_rear",
                              "shoulders_side"
                    ],
                    "isComplex": false,
                    "proof": "Ağırlığı başın etrafında tam tur döndürmek omuz eklemini her açıdan çalıştırır; özellikle arka/yan omuz, omuz iç denge kasları ve kürek kemiği çevresini açar."
          },
          "waiters_carry": {
                    "primary": "Yan Karın, Derin İç Karın, Ön Omuz",
                    "secondary": "Yan Omuz, Üst Sırt & Trapez, Arka Kol Alt Baş",
                    "subKey": "core_obliques",
                    "primarySubKeys": [
                              "core_obliques",
                              "core_deep",
                              "shoulders_front"
                    ],
                    "secondarySubKeys": [
                              "shoulders_side",
                              "traps",
                              "triceps_medial"
                    ],
                    "allSubKeys": [
                              "core_obliques",
                              "core_front",
                              "shoulders_front",
                              "core_deep"
                    ],
                    "isComplex": false,
                    "proof": "Ağırlığı tek elle garson tepsisi gibi baş üstünde tutarak yürümek, omuz iç denge kaslarını ve gövdenin yana yatmasını önleyen yan karın kaslarını aralıksız çalıştırır."
          },
          "db_saw_row": {
                    "primary": "Kanatlar",
                    "secondary": "Orta Sırt, Arka Omuz, Pazı Dış Baş, Ön Kol & Dış Pazı",
                    "subKey": "back_lats",
                    "primarySubKeys": [
                              "back_lats"
                    ],
                    "secondarySubKeys": [
                              "back_mid",
                              "shoulders_rear",
                              "biceps_long",
                              "brachialis"
                    ],
                    "allSubKeys": [
                              "back_lats"
                    ],
                    "isComplex": false,
                    "proof": "Dirseği gövdeye yakın tutup dambılı göğse değil arka cebe doğru (testere gibi) çekmek, sırtı üçgenleştiren kanat kaslarını en alt ucuna kadar çalıştırır."
          },
          "db_chest_supported_row": {
                    "primary": "Orta Sırt, Kanatlar",
                    "secondary": "Arka Omuz, Üst Sırt & Trapez, Pazı Dış Baş, Ön Kol & Dış Pazı",
                    "subKey": "back_mid",
                    "primarySubKeys": [
                              "back_mid",
                              "back_lats"
                    ],
                    "secondarySubKeys": [
                              "shoulders_rear",
                              "traps",
                              "biceps_long",
                              "brachialis"
                    ],
                    "allSubKeys": [
                              "back_mid",
                              "back_lats"
                    ],
                    "isComplex": false,
                    "proof": "Göğsü sehpaya dayamak belden hız almayı tamamen keser; kürek kemiklerini arkada birbirine sıkıştırarak çekmek orta sırt kalınlığını doğrudan vurur."
          },
          "db_renegade_row": {
                    "primary": "Orta Sırt, Kanatlar, Yan Karın, Derin İç Karın",
                    "secondary": "Orta Göğüs, Ön Omuz, Arka Kol Alt Baş, Pazı Dış Baş, Ön Kol & Dış Pazı",
                    "subKey": "back_mid",
                    "primarySubKeys": [
                              "back_mid",
                              "back_lats",
                              "core_obliques",
                              "core_deep"
                    ],
                    "secondarySubKeys": [
                              "chest_mid",
                              "shoulders_front",
                              "triceps_medial",
                              "biceps_long",
                              "brachialis"
                    ],
                    "allSubKeys": [
                              "back_mid",
                              "back_lats",
                              "core_obliques",
                              "core_front",
                              "core_deep"
                    ],
                    "isComplex": false,
                    "proof": "Şınav duruşunda tek kolla yerden dambıl çekerken gövdenin dönmemesi için kendini sıkmak, orta sırt/kanatlarla birlikte yan karın kaslarını çok sert çalıştırır."
          },
          "db_pullover": {
                    "primary": "Kanatlar",
                    "secondary": "Alt Göğüs, Orta Göğüs, Arka Kol Uzun Baş",
                    "subKey": "back_lats",
                    "primarySubKeys": [
                              "back_lats"
                    ],
                    "secondarySubKeys": [
                              "chest_lower",
                              "chest_mid",
                              "triceps_long"
                    ],
                    "allSubKeys": [
                              "back_lats"
                    ],
                    "isComplex": false,
                    "proof": "Sırtüstü yatarken kolları başın gerisinden yukarı çekmek, kanat kaslarını boydan boya esnetip çalıştırırken göğüs kafesini ve orta/alt göğsü de devreye sokar."
          },
          "mach_lat_pulldown": {
                    "primary": "Kanatlar",
                    "secondary": "Orta Sırt, Arka Omuz, Pazı Dış Baş, Ön Kol & Dış Pazı",
                    "subKey": "back_lats",
                    "primarySubKeys": [
                              "back_lats"
                    ],
                    "secondarySubKeys": [
                              "back_mid",
                              "shoulders_rear",
                              "biceps_long",
                              "brachialis"
                    ],
                    "allSubKeys": [
                              "back_lats"
                    ],
                    "isComplex": false,
                    "proof": "Yukarıdaki barı göğse doğru çekmek, sırta genişlik (V görünümü) veren kanat kaslarını doğrudan çalıştırır; çekiş sırasında biceps ve ön kollar yardımcı olur."
          },
          "mach_cable_row": {
                    "primary": "Orta Sırt, Kanatlar",
                    "secondary": "Arka Omuz, Pazı Dış Baş, Ön Kol & Dış Pazı",
                    "subKey": "back_mid",
                    "primarySubKeys": [
                              "back_mid",
                              "back_lats"
                    ],
                    "secondarySubKeys": [
                              "shoulders_rear",
                              "biceps_long",
                              "brachialis"
                    ],
                    "allSubKeys": [
                              "back_mid",
                              "back_lats"
                    ],
                    "isComplex": false,
                    "proof": "Oturarak kabloyu karnına doğru çekerken omuzları geriye alıp kürek kemiklerini birbirine yaklaştırmak, orta sırt kalınlığını ve kanatları birlikte çalıştırır."
          },
          "bw_pullup": {
                    "primary": "Kanatlar",
                    "secondary": "Orta Sırt, Arka Omuz, Pazı Dış Baş, Ön Kol & Dış Pazı, Ön Karın",
                    "subKey": "back_lats",
                    "primarySubKeys": [
                              "back_lats"
                    ],
                    "secondarySubKeys": [
                              "back_mid",
                              "shoulders_rear",
                              "biceps_long",
                              "brachialis",
                              "core_front"
                    ],
                    "allSubKeys": [
                              "back_lats"
                    ],
                    "isComplex": false,
                    "proof": "Avuç içleri karşıya bakacak şekilde geniş tutuşla barfiks çekmek, bicepsin yardımını azaltıp bütün yükü üst ve dış kanat kaslarına bindirir."
          },
          "bw_chinup": {
                    "primary": "Kanatlar, Pazı İç Baş, Pazı Dış Baş",
                    "secondary": "Orta Sırt, Ön Kol & Dış Pazı, Arka Omuz, Ön Karın",
                    "subKey": "back_lats",
                    "primarySubKeys": [
                              "back_lats",
                              "biceps_short",
                              "biceps_long"
                    ],
                    "secondarySubKeys": [
                              "back_mid",
                              "brachialis",
                              "shoulders_rear",
                              "core_front"
                    ],
                    "allSubKeys": [
                              "back_lats",
                              "biceps",
                              "biceps_short",
                              "biceps_long"
                    ],
                    "isComplex": false,
                    "proof": "Avuç içleri sana bakacak şekilde omuz genişliğinde barfiks çekmek, hem kanat kaslarını tam boyda çalıştırır hem de bicepsleri en güçlü açısında kasar."
          },
          "bw_inverted_row": {
                    "primary": "Orta Sırt, Kanatlar",
                    "secondary": "Arka Omuz, Pazı Dış Baş, Ön Kol & Dış Pazı, Derin İç Karın",
                    "subKey": "back_mid",
                    "primarySubKeys": [
                              "back_mid",
                              "back_lats"
                    ],
                    "secondarySubKeys": [
                              "shoulders_rear",
                              "biceps_long",
                              "brachialis",
                              "core_deep"
                    ],
                    "allSubKeys": [
                              "back_mid",
                              "back_lats"
                    ],
                    "isComplex": false,
                    "proof": "Alçak barın altına girip göğsü bara çekmek, bele hiç yük bindirmeden kürek kemiklerini birbirine kenetler ve orta sırt ile arka omzu çalıştırır."
          },
          "bb_bent_over_row": {
                    "primary": "Orta Sırt, Kanatlar",
                    "secondary": "Alt Sırt & Bel, Üst Sırt & Trapez, Arka Omuz, Pazı Dış Baş, Ön Kol & Dış Pazı",
                    "subKey": "back_mid",
                    "primarySubKeys": [
                              "back_mid",
                              "back_lats"
                    ],
                    "secondarySubKeys": [
                              "back_lower",
                              "traps",
                              "shoulders_rear",
                              "biceps_long",
                              "brachialis"
                    ],
                    "allSubKeys": [
                              "back_mid",
                              "back_lats"
                    ],
                    "isComplex": false,
                    "proof": "Kalçadan öne eğilerek ağır barı karna çekmek orta sırt ve kanatları büyütürken, eğik gövdeyi sabit tutmak için alt sırt ve bel kaslarını da güçlü çalıştırır."
          },
          "bb_pendlay_row": {
                    "primary": "Orta Sırt, Kanatlar, Üst Sırt & Trapez",
                    "secondary": "Alt Sırt & Bel, Arka Omuz, Pazı Dış Baş, Ön Kol & Dış Pazı",
                    "subKey": "back_mid",
                    "primarySubKeys": [
                              "back_mid",
                              "back_lats",
                              "traps"
                    ],
                    "secondarySubKeys": [
                              "back_lower",
                              "shoulders_rear",
                              "biceps_long",
                              "brachialis"
                    ],
                    "allSubKeys": [
                              "back_mid",
                              "back_lats",
                              "traps"
                    ],
                    "isComplex": false,
                    "proof": "Gövde yere paralelken her tekrarda yerdeki barı patlayıcı şekilde karnına çekmek, üst/orta sırt ve kanatlarda saf çekiş gücü üretir."
          },
          "kb_gorilla_row": {
                    "primary": "Kanatlar, Orta Sırt",
                    "secondary": "Alt Sırt & Bel, Yan Karın, Arka Omuz, Pazı Dış Baş, Ön Kol & Dış Pazı",
                    "subKey": "back_lats",
                    "primarySubKeys": [
                              "back_lats",
                              "back_mid"
                    ],
                    "secondarySubKeys": [
                              "back_lower",
                              "core_obliques",
                              "shoulders_rear",
                              "biceps_long",
                              "brachialis"
                    ],
                    "allSubKeys": [
                              "back_lats",
                              "back_mid"
                    ],
                    "isComplex": false,
                    "proof": "Geniş çömelme duruşunda yerdeki iki ağırlığı sırayla çekmek, kanat ve orta sırtı çalıştırırken gövdenin dönmesini önleyen yan karın ve bacakları da aktif tutar."
          },
          "mach_straight_arm_pulldown": {
                    "primary": "Kanatlar",
                    "secondary": "Arka Kol Uzun Baş, Ön Karın",
                    "subKey": "back_lats",
                    "primarySubKeys": [
                              "back_lats"
                    ],
                    "secondarySubKeys": [
                              "triceps_long",
                              "core_front"
                    ],
                    "allSubKeys": [
                              "back_lats"
                    ],
                    "isComplex": false,
                    "proof": "Dirsekleri hiç bükmeden düz kollarla barı yukarıdan bacaklarına indirmek, bicepsi tamamen devre dışı bırakır ve sadece kanat kaslarını (özellikle alt kanadı) çalıştırır."
          },
          "bw_hyperextension": {
                    "primary": "Alt Sırt & Bel, Ana Kalça",
                    "secondary": "Arka Bacak & Kalça Bağı, Arka Bacak",
                    "subKey": "back_mid",
                    "primarySubKeys": [
                              "back_lower",
                              "legs_glutes_max"
                    ],
                    "secondarySubKeys": [
                              "legs_ham_chain",
                              "legs_ham_hinge"
                    ],
                    "allSubKeys": [
                              "back_mid",
                              "legs_glutes",
                              "back_lower",
                              "legs_glutes_max"
                    ],
                    "isComplex": false,
                    "proof": "Sehpada öne eğilip kalça ve bel gücüyle doğrulmak, omurgayı dik tutan alt sırt/bel kaslarını, ana kalça kasını ve arka bacakları doğrudan güçlendirir."
          },
          "db_goblet_squat": {
                    "primary": "Dış Ön Bacak, İç Ön Bacak",
                    "secondary": "Orta Ön Bacak, Ana Kalça, Derin İç Karın",
                    "subKey": "legs_quad",
                    "primarySubKeys": [
                              "legs_quad_outer",
                              "legs_quad_inner"
                    ],
                    "secondarySubKeys": [
                              "legs_quad_mid",
                              "legs_glutes_max",
                              "core_deep"
                    ],
                    "allSubKeys": [
                              "legs_quad",
                              "legs_quad_outer",
                              "legs_quad_inner"
                    ],
                    "isComplex": false,
                    "proof": "Ağırlığı göğüs önünde tutmak sırtı dik tutmayı kolaylaştırır ve derin çömelme sağlar; böylece ön bacağın dış, orta ve diz üstü iç kısmı tam çalışır."
          },
          "db_front_squat": {
                    "primary": "Dış Ön Bacak, İç Ön Bacak",
                    "secondary": "Orta Ön Bacak, Ana Kalça, Orta Sırt, Derin İç Karın",
                    "subKey": "legs_quad",
                    "primarySubKeys": [
                              "legs_quad_outer",
                              "legs_quad_inner"
                    ],
                    "secondarySubKeys": [
                              "legs_quad_mid",
                              "legs_glutes_max",
                              "back_mid",
                              "core_deep"
                    ],
                    "allSubKeys": [
                              "legs_quad",
                              "legs_quad_outer",
                              "legs_quad_inner"
                    ],
                    "isComplex": false,
                    "proof": "İki dambılı omuz önünde tutarak dik gövdeyle çömelmek, yükü kalçadan çok dizlere ve ön bacak kaslarına odaklar."
          },
          "db_bulgarian_squat": {
                    "primary": "İç Ön Bacak, Dış Ön Bacak, Ana Kalça, Yan Kalça",
                    "secondary": "Derin Kalça, Orta Ön Bacak",
                    "subKey": "legs_quad",
                    "primarySubKeys": [
                              "legs_quad_inner",
                              "legs_quad_outer",
                              "legs_glutes_max",
                              "legs_glutes_med"
                    ],
                    "secondarySubKeys": [
                              "legs_glutes_min",
                              "legs_quad_mid"
                    ],
                    "allSubKeys": [
                              "legs_quad",
                              "legs_glutes",
                              "legs_quad_inner",
                              "legs_quad_outer",
                              "legs_glutes_max",
                              "legs_glutes_med"
                    ],
                    "isComplex": false,
                    "proof": "Arka ayağı sehpaya koyup tek bacakla derin çömelmek, öndeki bacağın diz üstü iç kısmını ve ana kalçayı vururken, devrilmemek için yan kalça denge kasını çok yoğun çalıştırır."
          },
          "db_walking_lunge": {
                    "primary": "İç Ön Bacak, Dış Ön Bacak, Ana Kalça",
                    "secondary": "Yan Kalça, Orta Ön Bacak, Üst Baldır",
                    "subKey": "legs_quad",
                    "primarySubKeys": [
                              "legs_quad_inner",
                              "legs_quad_outer",
                              "legs_glutes_max"
                    ],
                    "secondarySubKeys": [
                              "legs_glutes_med",
                              "legs_quad_mid",
                              "calves_gastroc"
                    ],
                    "allSubKeys": [
                              "legs_quad",
                              "legs_glutes",
                              "legs_quad_inner",
                              "legs_quad_outer",
                              "legs_glutes_max"
                    ],
                    "isComplex": false,
                    "proof": "İleri adım atıp çömelmek ve öndeki bacakla kendini yukarı-ileri çekmek, ön bacak ile ana ve yan kalça kaslarını her adımda güçlü çalıştırır."
          },
          "db_reverse_lunge": {
                    "primary": "İç Ön Bacak, Dış Ön Bacak, Ana Kalça",
                    "secondary": "Yan Kalça, Orta Ön Bacak, Derin İç Karın",
                    "subKey": "legs_quad",
                    "primarySubKeys": [
                              "legs_quad_inner",
                              "legs_quad_outer",
                              "legs_glutes_max"
                    ],
                    "secondarySubKeys": [
                              "legs_glutes_med",
                              "legs_quad_mid",
                              "core_deep"
                    ],
                    "allSubKeys": [
                              "legs_quad",
                              "legs_glutes",
                              "legs_quad_inner",
                              "legs_quad_outer",
                              "legs_glutes_max"
                    ],
                    "isComplex": false,
                    "proof": "Geriye doğru adım atmak dize binen baskıyı azaltır; öndeki bacağın ön kısmını ve ana kalça kasını diz dostu açıda çalıştırır."
          },
          "kb_goblet_squat": {
                    "primary": "Dış Ön Bacak, İç Ön Bacak",
                    "secondary": "Orta Ön Bacak, Ana Kalça, Derin İç Karın",
                    "subKey": "legs_quad",
                    "primarySubKeys": [
                              "legs_quad_outer",
                              "legs_quad_inner"
                    ],
                    "secondarySubKeys": [
                              "legs_quad_mid",
                              "legs_glutes_max",
                              "core_deep"
                    ],
                    "allSubKeys": [
                              "legs_quad",
                              "legs_quad_outer",
                              "legs_quad_inner"
                    ],
                    "isComplex": false,
                    "proof": "Kettlebell'i göğüs önünde tutarak en dibe kadar çömelmek, ön bacak kaslarını, ana kalçayı ve kasık/iç bacak kaslarını tam açıda çalıştırır."
          },
          "bb_back_squat": {
                    "primary": "Dış Ön Bacak, İç Ön Bacak, Ana Kalça",
                    "secondary": "Orta Ön Bacak, Alt Sırt & Bel, Derin İç Karın",
                    "subKey": "legs_quad",
                    "primarySubKeys": [
                              "legs_quad_outer",
                              "legs_quad_inner",
                              "legs_glutes_max"
                    ],
                    "secondarySubKeys": [
                              "legs_quad_mid",
                              "back_lower",
                              "core_deep"
                    ],
                    "allSubKeys": [
                              "legs_quad",
                              "legs_glutes",
                              "legs_quad_outer",
                              "legs_quad_inner",
                              "legs_glutes_max"
                    ],
                    "isComplex": false,
                    "proof": "Sırtta ağır barla çömelip kalkmak, tüm ön bacak kaslarını, ana kalçayı ve dip noktadan çıkarken iç bacak kaslarını en yüksek ağırlıkla çalıştırır."
          },
          "bb_front_squat": {
                    "primary": "Dış Ön Bacak, İç Ön Bacak",
                    "secondary": "Orta Ön Bacak, Ana Kalça, Orta Sırt, Derin İç Karın",
                    "subKey": "legs_quad",
                    "primarySubKeys": [
                              "legs_quad_outer",
                              "legs_quad_inner"
                    ],
                    "secondarySubKeys": [
                              "legs_quad_mid",
                              "legs_glutes_max",
                              "back_mid",
                              "core_deep"
                    ],
                    "allSubKeys": [
                              "legs_quad",
                              "legs_quad_outer",
                              "legs_quad_inner"
                    ],
                    "isComplex": false,
                    "proof": "Barı ön omuzda taşımak gövdeyi dimdik tutmaya zorlar; bu da ön bacak kaslarını ve sırtın üst/orta kısmını normal squat'tan daha fazla çalıştırır."
          },
          "bb_zercher_squat": {
                    "primary": "Dış Ön Bacak, İç Ön Bacak, Ana Kalça",
                    "secondary": "Orta Sırt, Üst Sırt & Trapez, Derin İç Karın, Pazı İç Baş, Ön Kol & Dış Pazı",
                    "subKey": "legs_quad",
                    "primarySubKeys": [
                              "legs_quad_outer",
                              "legs_quad_inner",
                              "legs_glutes_max"
                    ],
                    "secondarySubKeys": [
                              "back_mid",
                              "traps",
                              "core_deep",
                              "biceps_short",
                              "brachialis"
                    ],
                    "allSubKeys": [
                              "legs_quad",
                              "legs_glutes",
                              "legs_quad_outer",
                              "legs_quad_inner",
                              "legs_glutes_max"
                    ],
                    "isComplex": false,
                    "proof": "Barı dirseklerin iç kısmında kucaklayarak çömelmek; ön bacak ve kalçanın yanı sıra gövdeyi öne yıkılmaktan koruyan üst sırt, karın (core) ve bicepsleri çok sert çalıştırır."
          },
          "mach_leg_press": {
                    "primary": "Dış Ön Bacak, İç Ön Bacak",
                    "secondary": "Orta Ön Bacak, Ana Kalça",
                    "subKey": "legs_quad",
                    "primarySubKeys": [
                              "legs_quad_outer",
                              "legs_quad_inner"
                    ],
                    "secondarySubKeys": [
                              "legs_quad_mid",
                              "legs_glutes_max"
                    ],
                    "allSubKeys": [
                              "legs_quad",
                              "legs_quad_outer",
                              "legs_quad_inner"
                    ],
                    "isComplex": false,
                    "proof": "Sırt ve bel koltukta sabitken bacaklarla ağır platformu itmek, beli hiç yormadan tüm yükü ön bacak ve kalça kaslarına verir."
          },
          "mach_leg_extension": {
                    "primary": "Orta Ön Bacak, Dış Ön Bacak, İç Ön Bacak",
                    "secondary": "",
                    "subKey": "legs_quad",
                    "primarySubKeys": [
                              "legs_quad_mid",
                              "legs_quad_outer",
                              "legs_quad_inner"
                    ],
                    "secondarySubKeys": [],
                    "allSubKeys": [
                              "legs_quad",
                              "legs_quad_mid",
                              "legs_quad_outer",
                              "legs_quad_inner"
                    ],
                    "isComplex": false,
                    "proof": "Oturarak sadece dizleri düzleştirmek, başka hiçbir kası karıştırmadan ön bacağın orta, dış ve diz üstü iç kısmını tek başına izole eder."
          },
          "bw_air_squat": {
                    "primary": "Dış Ön Bacak, İç Ön Bacak",
                    "secondary": "Ana Kalça, Derin İç Karın",
                    "subKey": "legs_quad",
                    "primarySubKeys": [
                              "legs_quad_outer",
                              "legs_quad_inner"
                    ],
                    "secondarySubKeys": [
                              "legs_glutes_max",
                              "core_deep"
                    ],
                    "allSubKeys": [
                              "legs_quad",
                              "legs_quad_outer",
                              "legs_quad_inner"
                    ],
                    "isComplex": false,
                    "proof": "Kendi vücut ağırlığınla tam çömelip kalkmak, ön bacak ve kalça kaslarını doğal hareket açıklığında çalıştırır."
          },
          "bw_jump_squat": {
                    "primary": "Dış Ön Bacak, Orta Ön Bacak, Ana Kalça",
                    "secondary": "İç Ön Bacak, Üst Baldır, Alt Baldır, Derin İç Karın",
                    "subKey": "legs_quad",
                    "primarySubKeys": [
                              "legs_quad_outer",
                              "legs_quad_mid",
                              "legs_glutes_max"
                    ],
                    "secondarySubKeys": [
                              "legs_quad_inner",
                              "calves_gastroc",
                              "calves_soleus",
                              "core_deep"
                    ],
                    "allSubKeys": [
                              "legs_quad",
                              "legs_glutes",
                              "legs_calves",
                              "legs_quad_outer",
                              "legs_quad_mid",
                              "legs_glutes_max",
                              "calves_gastroc"
                    ],
                    "isComplex": false,
                    "proof": "Çömelip yukarı doğru patlayıcı sıçramak; ön bacak, ana kalça ve parmak ucundan itiş yapan kalf (baldır) kaslarının patlayıcı liflerini ateşler."
          },
          "lunge_with_twist": {
                    "primary": "İç Ön Bacak, Dış Ön Bacak, Ana Kalça, Yan Karın",
                    "secondary": "Yan Kalça, Orta Ön Bacak, Derin İç Karın",
                    "subKey": "legs_quad",
                    "primarySubKeys": [
                              "legs_quad_inner",
                              "legs_quad_outer",
                              "legs_glutes_max",
                              "core_obliques"
                    ],
                    "secondarySubKeys": [
                              "legs_glutes_med",
                              "legs_quad_mid",
                              "core_deep"
                    ],
                    "allSubKeys": [
                              "legs_quad",
                              "legs_glutes",
                              "core_obliques",
                              "legs_quad_inner",
                              "legs_quad_outer",
                              "legs_glutes_max"
                    ],
                    "isComplex": false,
                    "proof": "Öne adım atıp çömelirken gövdeyi öndeki bacak yönüne çevirmek; alt vücutta ön bacak ve kalçayı, üst vücutta ise yan karın kaslarını çalıştırır."
          },
          "step_up_press": {
                    "primary": "İç Ön Bacak, Dış Ön Bacak, Ana Kalça, Ön Omuz",
                    "secondary": "Yan Kalça, Yan Omuz, Arka Kol Alt Baş, Yan Karın",
                    "subKey": "legs_quad",
                    "primarySubKeys": [
                              "legs_quad_inner",
                              "legs_quad_outer",
                              "legs_glutes_max",
                              "shoulders_front"
                    ],
                    "secondarySubKeys": [
                              "legs_glutes_med",
                              "shoulders_side",
                              "triceps_medial",
                              "core_obliques"
                    ],
                    "allSubKeys": [
                              "legs_quad",
                              "legs_glutes",
                              "shoulders_front",
                              "legs_quad_inner",
                              "legs_quad_outer",
                              "legs_glutes_max"
                    ],
                    "isComplex": false,
                    "proof": "Yüksek kutuya tek ayakla çıkarken ön bacak ve ana/yan kalça tüm vücudu yukarı kaldırır; tepede ağırlığı baş üstüne itmek ön ve yan omzu çalıştırır."
          },
          "db_rdl": {
                    "primary": "Arka Bacak, Arka Bacak & Kalça Bağı, Ana Kalça",
                    "secondary": "Alt Sırt & Bel, Ön Kol & Dış Pazı",
                    "subKey": "legs_hamstrings",
                    "primarySubKeys": [
                              "legs_ham_hinge",
                              "legs_ham_chain",
                              "legs_glutes_max"
                    ],
                    "secondarySubKeys": [
                              "back_lower",
                              "brachialis"
                    ],
                    "allSubKeys": [
                              "legs_hamstrings",
                              "legs_glutes",
                              "legs_ham_hinge",
                              "legs_ham_chain",
                              "legs_glutes_max"
                    ],
                    "isComplex": false,
                    "proof": "Dizleri çok az kırıp kalçayı geriye iterek öne eğilmek, arka bacağın üst/uzun kısmını sonuna kadar esnetir ve doğrulurken ana kalça kasıyla birlikte kasar."
          },
          "db_single_leg_rdl": {
                    "primary": "Arka Bacak, Ana Kalça, Yan Kalça, Derin Kalça",
                    "secondary": "Arka Bacak & Kalça Bağı, Alt Sırt & Bel, Yan Karın, Ön Kaval & Bilek",
                    "subKey": "legs_hamstrings",
                    "primarySubKeys": [
                              "legs_ham_hinge",
                              "legs_glutes_max",
                              "legs_glutes_med",
                              "legs_glutes_min"
                    ],
                    "secondarySubKeys": [
                              "legs_ham_chain",
                              "back_lower",
                              "core_obliques",
                              "calves_tibialis"
                    ],
                    "allSubKeys": [
                              "legs_hamstrings",
                              "legs_glutes",
                              "legs_ham_hinge",
                              "legs_glutes_max",
                              "legs_glutes_med",
                              "legs_glutes_min"
                    ],
                    "isComplex": false,
                    "proof": "Tek ayak üzerinde öne eğilip kalkmak arka bacak ve ana kalçayı çalıştırırken, kalçanın yana devrilmesini önlemek için yan kalça ve ayak bileği denge kaslarını yoğun çalıştırır."
          },
          "bb_rdl": {
                    "primary": "Arka Bacak, Arka Bacak & Kalça Bağı, Ana Kalça",
                    "secondary": "Alt Sırt & Bel, Üst Sırt & Trapez, Ön Kol & Dış Pazı",
                    "subKey": "legs_hamstrings",
                    "primarySubKeys": [
                              "legs_ham_hinge",
                              "legs_ham_chain",
                              "legs_glutes_max"
                    ],
                    "secondarySubKeys": [
                              "back_lower",
                              "traps",
                              "brachialis"
                    ],
                    "allSubKeys": [
                              "legs_hamstrings",
                              "legs_glutes",
                              "legs_ham_hinge",
                              "legs_ham_chain",
                              "legs_glutes_max"
                    ],
                    "isComplex": false,
                    "proof": "Ağır barı bacaklara sürterek kalçayı geriye itmek, arka bacak kaslarının tamamında ve ana kalça kasında en yüksek gerilimi üretir."
          },
          "mach_leg_curl": {
                    "primary": "Diz Büken Arka Bacak",
                    "secondary": "Arka Bacak, Üst Baldır",
                    "subKey": "legs_hamstrings",
                    "primarySubKeys": [
                              "legs_ham_curl"
                    ],
                    "secondarySubKeys": [
                              "legs_ham_hinge",
                              "calves_gastroc"
                    ],
                    "allSubKeys": [
                              "legs_hamstrings",
                              "legs_ham_curl"
                    ],
                    "isComplex": false,
                    "proof": "Makinede sadece dizleri bükmek, eğilme hareketlerinde (RDL) tam çalışmayan arka bacağın diz üstü alt kısmını da doğrudan ve izole çalıştırır."
          },
          "bb_deadlift": {
                    "primary": "Ana Kalça, Arka Bacak, Arka Bacak & Kalça Bağı, Alt Sırt & Bel",
                    "secondary": "Dış Ön Bacak, Üst Sırt & Trapez, Orta Sırt, Ön Kol & Dış Pazı, Derin İç Karın",
                    "subKey": "legs_glutes",
                    "primarySubKeys": [
                              "legs_glutes_max",
                              "legs_ham_hinge",
                              "legs_ham_chain",
                              "back_lower"
                    ],
                    "secondarySubKeys": [
                              "legs_quad_outer",
                              "traps",
                              "back_mid",
                              "brachialis",
                              "core_deep"
                    ],
                    "allSubKeys": [
                              "legs_glutes",
                              "legs_hamstrings",
                              "back_mid",
                              "legs_glutes_max",
                              "legs_ham_hinge",
                              "legs_ham_chain",
                              "back_lower"
                    ],
                    "isComplex": false,
                    "proof": "Yerdeki ağır barı ayağa kalkarak kaldırmak; yerden keserken ön bacağı, doğrulurken arka bacak ve ana kalçayı, omurgayı düz tutarken de alt/üst tüm sırtı çalıştırır."
          },
          "bb_hip_thrust": {
                    "primary": "Ana Kalça",
                    "secondary": "Yan Kalça, Arka Bacak & Kalça Bağı",
                    "subKey": "legs_glutes",
                    "primarySubKeys": [
                              "legs_glutes_max"
                    ],
                    "secondarySubKeys": [
                              "legs_glutes_med",
                              "legs_ham_chain"
                    ],
                    "allSubKeys": [
                              "legs_glutes",
                              "legs_glutes_max"
                    ],
                    "isComplex": false,
                    "proof": "Sırt sehpada ve dizler bükülüyken barı kalçayla yukarı itmek, arka bacağın yük çalmasını engeller ve bütün gücü doğrudan ana kalça kasına verir."
          },
          "bw_glute_bridge": {
                    "primary": "Ana Kalça",
                    "secondary": "Yan Kalça, Arka Bacak & Kalça Bağı",
                    "subKey": "legs_glutes",
                    "primarySubKeys": [
                              "legs_glutes_max"
                    ],
                    "secondarySubKeys": [
                              "legs_glutes_med",
                              "legs_ham_chain"
                    ],
                    "allSubKeys": [
                              "legs_glutes",
                              "legs_glutes_max"
                    ],
                    "isComplex": false,
                    "proof": "Sırtüstü yatarken dizler bükülü şekilde kalçayı yukarı kaldırıp sıkmak, bele yük bindirmeden doğrudan ana kalça kasını çalıştırır."
          },
          "mach_calf_raise": {
                    "primary": "Üst Baldır, Alt Baldır",
                    "secondary": "Ön Kaval & Bilek",
                    "subKey": "legs_calves",
                    "primarySubKeys": [
                              "calves_gastroc",
                              "calves_soleus"
                    ],
                    "secondarySubKeys": [
                              "calves_tibialis"
                    ],
                    "allSubKeys": [
                              "legs_calves",
                              "calves_gastroc",
                              "calves_soleus"
                    ],
                    "isComplex": false,
                    "proof": "Ayakta kalf makinesinde omuz pedleriyle sabit yük altında tam esneme ve zirve sıkıştırma yapmak, üst ve alt baldır kaslarını en güvenli ve yüksek yükle çalıştırır."
          },
          "db_standing_calf_raise": {
                    "primary": "Üst Baldır, Alt Baldır",
                    "secondary": "Ön Kaval & Bilek",
                    "subKey": "legs_calves",
                    "primarySubKeys": [
                              "calves_gastroc",
                              "calves_soleus"
                    ],
                    "secondarySubKeys": [
                              "calves_tibialis"
                    ],
                    "allSubKeys": [
                              "legs_calves",
                              "calves_gastroc",
                              "calves_soleus"
                    ],
                    "isComplex": false,
                    "proof": "Elde dambılla ayakta parmak ucuna yükselip tepe noktada sıkıştırmak, üst ve alt kalf kaslarını doğrudan çalıştırır."
          },
          "db_lying_leg_curl": {
                    "primary": "Diz Büken Arka Bacak",
                    "secondary": "Arka Bacak, Üst Baldır",
                    "subKey": "legs_hamstrings",
                    "primarySubKeys": [
                              "legs_ham_curl"
                    ],
                    "secondarySubKeys": [
                              "legs_ham_hinge",
                              "calves_gastroc"
                    ],
                    "allSubKeys": [
                              "legs_hamstrings",
                              "legs_ham_curl"
                    ],
                    "isComplex": false,
                    "proof": "Yüzüstü yatarken iki ayak arasındaki dambılı kalçaya doğru bükmek, arka bacağın diz büken alt/dış kısmını ve iç kısmını doğrudan çalıştırır."
          },
          "bw_sissy_squat": {
                    "primary": "Orta Ön Bacak, İç Ön Bacak",
                    "secondary": "Dış Ön Bacak, Ön Karın, Üst Baldır",
                    "subKey": "legs_quad",
                    "primarySubKeys": [
                              "legs_quad_mid",
                              "legs_quad_inner"
                    ],
                    "secondarySubKeys": [
                              "legs_quad_outer",
                              "core_front",
                              "calves_gastroc"
                    ],
                    "allSubKeys": [
                              "legs_quad",
                              "legs_quad_mid",
                              "legs_quad_inner"
                    ],
                    "isComplex": false,
                    "proof": "Kalçayı hiç kırmadan dizleri öne verip gövdeyi geriye yatırmak, ön bacağın kalçaya kadar uzanan tam orta kasını maksimum gererek çalıştırır."
          },
          "db_triceps_overhead": {
                    "primary": "Arka Kol Uzun Baş",
                    "secondary": "Arka Kol Dış Baş, Arka Kol Alt Baş",
                    "subKey": "triceps_long",
                    "primarySubKeys": [
                              "triceps_long"
                    ],
                    "secondarySubKeys": [
                              "triceps_lateral",
                              "triceps_medial"
                    ],
                    "allSubKeys": [
                              "triceps_long"
                    ],
                    "isComplex": false,
                    "proof": "Arka kolun en büyük parçası olan iç/uzun kısım omuzdan başladığı için, ancak kol başın üstüne kaldırıldığında tam gerilir ve maksimum çalışır."
          },
          "db_skullcrusher": {
                    "primary": "Arka Kol Uzun Baş, Arka Kol Dış Baş",
                    "secondary": "Arka Kol Alt Baş",
                    "subKey": "triceps_long",
                    "primarySubKeys": [
                              "triceps_long",
                              "triceps_lateral"
                    ],
                    "secondarySubKeys": [
                              "triceps_medial"
                    ],
                    "allSubKeys": [
                              "triceps_long",
                              "triceps_lateral"
                    ],
                    "isComplex": false,
                    "proof": "Sırtüstü yatarken dambılları alnına/baş gerisine indirip kaldırmak, arka kolun hem uzun iç kısmını hem de dış kısmını aynı anda yoğun çalıştırır."
          },
          "mach_triceps_pushdown": {
                    "primary": "Arka Kol Dış Baş, Arka Kol Alt Baş",
                    "secondary": "Arka Kol Uzun Baş",
                    "subKey": "triceps_lateral",
                    "primarySubKeys": [
                              "triceps_lateral",
                              "triceps_medial"
                    ],
                    "secondarySubKeys": [
                              "triceps_long"
                    ],
                    "allSubKeys": [
                              "triceps_lateral",
                              "triceps_medial"
                    ],
                    "isComplex": false,
                    "proof": "Dirsekleri bel yanında sabit tutup halatı aşağı itmek ve en altta iki yana açmak, arka kolun dış (at nalı) kısmını ve alt kısmını tam sıkıştırır."
          },
          "db_biceps_curl": {
                    "primary": "Pazı İç Baş, Pazı Dış Baş",
                    "secondary": "Ön Kol & Dış Pazı",
                    "subKey": "biceps",
                    "primarySubKeys": [
                              "biceps_short",
                              "biceps_long"
                    ],
                    "secondarySubKeys": [
                              "brachialis"
                    ],
                    "allSubKeys": [
                              "biceps",
                              "biceps_short",
                              "biceps_long"
                    ],
                    "proof": ""
          },
          "db_hammer_curl": {
                    "primary": "Ön Kol & Dış Pazı, Pazı Dış Baş",
                    "secondary": "Pazı İç Baş",
                    "subKey": "biceps",
                    "primarySubKeys": [
                              "brachialis",
                              "biceps_long"
                    ],
                    "secondarySubKeys": [
                              "biceps_short"
                    ],
                    "allSubKeys": [
                              "biceps",
                              "brachialis",
                              "biceps_long"
                    ],
                    "isComplex": false,
                    "proof": "Avuç içleri birbirine bakacak şekilde (çekiç tutuşu) kaldırmak, yükü bicepsin altındaki kol kalınlaştırıcı kasa ve ön kolun üst kısmına kaydırır."
          },
          "db_incline_curl": {
                    "primary": "Pazı Dış Baş",
                    "secondary": "Pazı İç Baş, Ön Kol & Dış Pazı",
                    "subKey": "biceps",
                    "primarySubKeys": [
                              "biceps_long"
                    ],
                    "secondarySubKeys": [
                              "biceps_short",
                              "brachialis"
                    ],
                    "allSubKeys": [
                              "biceps",
                              "biceps_long"
                    ],
                    "isComplex": false,
                    "proof": "Eğimli sehpada otururken kolların gövdenin gerisinde kalması, pazının dış/tepe kısmını (uzun baş) hareketin en başında maksimum gerer ve tepe görünümünü büyütür."
          },
          "bb_biceps_curl": {
                    "primary": "Pazı İç Baş, Pazı Dış Baş",
                    "secondary": "Ön Kol & Dış Pazı",
                    "subKey": "biceps",
                    "primarySubKeys": [
                              "biceps_short",
                              "biceps_long"
                    ],
                    "secondarySubKeys": [
                              "brachialis"
                    ],
                    "allSubKeys": [
                              "biceps",
                              "biceps_short",
                              "biceps_long"
                    ],
                    "isComplex": false,
                    "proof": "Düz barla avuç içleri tam yukarı bakarak iki elle ağır kaldırmak, özellikle kolun ön/iç dolgunluğunu veren biceps iç ve dış kısmına en yüksek yükü bindirir."
          },
          "mach_cable_biceps": {
                    "primary": "Pazı İç Baş, Pazı Dış Baş",
                    "secondary": "Ön Kol & Dış Pazı",
                    "subKey": "biceps",
                    "primarySubKeys": [
                              "biceps_short",
                              "biceps_long"
                    ],
                    "secondarySubKeys": [
                              "brachialis"
                    ],
                    "allSubKeys": [
                              "biceps",
                              "biceps_short",
                              "biceps_long"
                    ],
                    "isComplex": false,
                    "proof": "Kablo makarası hareketin en altında da en üstünde de yükü hiç boşaltmadığı için bicepsin iç ve dış kısmında kesintisiz yanma ve gerilim sağlar."
          },
          "db_suitcase_carry": {
                    "primary": "Yan Karın, Derin İç Karın",
                    "secondary": "Yan Kalça, Üst Sırt & Trapez, Ön Kol & Dış Pazı",
                    "subKey": "core_obliques",
                    "primarySubKeys": [
                              "core_obliques",
                              "core_deep"
                    ],
                    "secondarySubKeys": [
                              "legs_glutes_med",
                              "traps",
                              "brachialis"
                    ],
                    "allSubKeys": [
                              "core_obliques",
                              "core_front",
                              "core_deep"
                    ],
                    "isComplex": false,
                    "proof": "Sadece tek elde ağır dambıl taşırken vücudun o tarafa yatmasını engellemek, ağırlığın tam tersi taraftaki yan karın ve bel yanı kaslarını çok güçlü çalıştırır."
          },
          "db_farmers_walk": {
                    "primary": "Derin İç Karın, Üst Sırt & Trapez, Ön Kol & Dış Pazı",
                    "secondary": "Yan Karın, Yan Kalça, Alt Sırt & Bel, Üst Baldır",
                    "subKey": "core_front",
                    "primarySubKeys": [
                              "core_deep",
                              "traps",
                              "brachialis"
                    ],
                    "secondarySubKeys": [
                              "core_obliques",
                              "legs_glutes_med",
                              "back_lower",
                              "calves_gastroc"
                    ],
                    "allSubKeys": [
                              "core_front",
                              "back_mid",
                              "biceps",
                              "core_deep",
                              "traps",
                              "brachialis"
                    ],
                    "isComplex": false,
                    "proof": "İki elde ağır yükle dik yürümek; karnı içe tutan derin korse kasını, yan karınları, omuzları taşıyan üst trapezi ve el/bilek kavrama kaslarını aynı anda çalıştırır."
          },
          "db_russian_twist": {
                    "primary": "Yan Karın",
                    "secondary": "Ön Karın, Derin İç Karın",
                    "subKey": "core_obliques",
                    "primarySubKeys": [
                              "core_obliques"
                    ],
                    "secondarySubKeys": [
                              "core_front",
                              "core_deep"
                    ],
                    "allSubKeys": [
                              "core_obliques"
                    ],
                    "isComplex": false,
                    "proof": "Yerde gövde hafif geriye yatıkken ağırlığı sağa sola döndürmek, belin yanlarındaki dönüş kaslarını (yan karın) doğrudan çalıştırır."
          },
          "mach_cable_woodchopper": {
                    "primary": "Yan Karın, Derin İç Karın",
                    "secondary": "Ön Karın, Ön Omuz, Yan Kalça",
                    "subKey": "core_obliques",
                    "primarySubKeys": [
                              "core_obliques",
                              "core_deep"
                    ],
                    "secondarySubKeys": [
                              "core_front",
                              "shoulders_front",
                              "legs_glutes_med"
                    ],
                    "allSubKeys": [
                              "core_obliques",
                              "core_front",
                              "core_deep"
                    ],
                    "isComplex": false,
                    "proof": "Kabloyu odun keser gibi çapraz çekip gövdeyi döndürmek, sağ ve sol yan karın kaslarını ile derin iç karın kasını güçlü şekilde çalıştırır."
          },
          "half_kneeling_plate_chop": {
                    "primary": "Yan Karın, Derin İç Karın",
                    "secondary": "Ön Karın, Ön Omuz, Yan Kalça",
                    "subKey": "core_obliques",
                    "primarySubKeys": [
                              "core_obliques",
                              "core_deep"
                    ],
                    "secondarySubKeys": [
                              "core_front",
                              "shoulders_front",
                              "legs_glutes_med"
                    ],
                    "allSubKeys": [
                              "core_obliques",
                              "core_front",
                              "core_deep"
                    ],
                    "isComplex": true,
                    "proof": "Tek diz yerde durmak bacaklardan hız almayı engeller; plakayı çapraz savurup durdurmak sadece yan karın ve derin kor kaslarının gücüyle yapılır."
          },
          "bw_plank": {
                    "primary": "Derin İç Karın, Ön Karın",
                    "secondary": "Yan Karın, Ön Omuz",
                    "subKey": "core_front",
                    "primarySubKeys": [
                              "core_deep",
                              "core_front"
                    ],
                    "secondarySubKeys": [
                              "core_obliques",
                              "shoulders_front"
                    ],
                    "allSubKeys": [
                              "core_front",
                              "core_deep"
                    ],
                    "isComplex": false,
                    "proof": "Dirsekler üzerinde vücudu düz tutarken belin çukurlaşmasına direnmek, karnı içe çeken derin korse kasını ve ön karın kaslarını baştan sona kilitler."
          },
          "bw_hollow_body": {
                    "primary": "Ön Karın, Derin İç Karın",
                    "secondary": "Yan Karın, Orta Ön Bacak",
                    "subKey": "core_front",
                    "primarySubKeys": [
                              "core_front",
                              "core_deep"
                    ],
                    "secondarySubKeys": [
                              "core_obliques",
                              "legs_quad_mid"
                    ],
                    "allSubKeys": [
                              "core_front",
                              "core_deep"
                    ],
                    "isComplex": false,
                    "proof": "Sırtüstü yatarken beli yere tam yapıştırıp kol ve bacakları yerden kesmek, ön karın (üst ve alt) ile derin iç karın kaslarını en zorlu açıda çalıştırır."
          },
          "bw_hanging_knee_raise": {
                    "primary": "Ön Karın",
                    "secondary": "Derin İç Karın, Orta Ön Bacak, Ön Kol & Dış Pazı, Kanatlar",
                    "subKey": "core_front",
                    "primarySubKeys": [
                              "core_front"
                    ],
                    "secondarySubKeys": [
                              "core_deep",
                              "legs_quad_mid",
                              "brachialis",
                              "back_lats"
                    ],
                    "allSubKeys": [
                              "core_front"
                    ],
                    "isComplex": false,
                    "proof": "Barda asılıyken dizleri göğse doğru çekip kalçayı yukarı kıvırmak, özellikle göbek deliğinin altındaki alt karın kaslarını doğrudan çalıştırır."
          },
          "bw_mountain_climber": {
                    "primary": "Ön Karın, Derin İç Karın",
                    "secondary": "Orta Ön Bacak, Ön Omuz, Yan Karın",
                    "subKey": "core_front",
                    "primarySubKeys": [
                              "core_front",
                              "core_deep"
                    ],
                    "secondarySubKeys": [
                              "legs_quad_mid",
                              "shoulders_front",
                              "core_obliques"
                    ],
                    "allSubKeys": [
                              "core_front",
                              "core_deep"
                    ],
                    "isComplex": false,
                    "proof": "Şınav duruşunda gövdeyi bozmadan dizleri hızla karna çekmek, ön/alt karın ve ön kalça kaslarını çalıştırırken nabzı hızla yükseltir."
          },
          "bear_crawl_pull_through": {
                    "primary": "Derin İç Karın, Yan Karın",
                    "secondary": "Ön Karın, Ön Omuz, Kanatlar, Orta Ön Bacak",
                    "subKey": "core_front",
                    "primarySubKeys": [
                              "core_deep",
                              "core_obliques"
                    ],
                    "secondarySubKeys": [
                              "core_front",
                              "shoulders_front",
                              "back_lats",
                              "legs_quad_mid"
                    ],
                    "allSubKeys": [
                              "core_front",
                              "core_obliques",
                              "core_deep"
                    ],
                    "isComplex": false,
                    "proof": "Dizler yerden 2-3 parmak havadayken tek elle ağırlığı alttan çekmek, gövdenin sağa sola devrilmesini önleyen derin iç karın ve yan karın kaslarını yoğun çalıştırır."
          },
          "cross_body_carry": {
                    "primary": "Yan Karın, Derin İç Karın, Ön Omuz",
                    "secondary": "Yan Omuz, Üst Sırt & Trapez, Ön Kol & Dış Pazı, Yan Kalça",
                    "subKey": "core_obliques",
                    "primarySubKeys": [
                              "core_obliques",
                              "core_deep",
                              "shoulders_front"
                    ],
                    "secondarySubKeys": [
                              "shoulders_side",
                              "traps",
                              "brachialis",
                              "legs_glutes_med"
                    ],
                    "allSubKeys": [
                              "core_obliques",
                              "core_front",
                              "shoulders_front",
                              "core_deep"
                    ],
                    "isComplex": false,
                    "proof": "Bir dambılı baş üstünde, diğerini yanda tutarak yürümek; hem üstteki omuz denge kaslarını hem de çapraz yan karın ve bel kaslarını çalıştırır."
          },
          "db_swing": {
                    "primary": "Ana Kalça, Arka Bacak & Kalça Bağı, Arka Bacak",
                    "secondary": "Alt Sırt & Bel, Derin İç Karın, Ön Kol & Dış Pazı",
                    "subKey": "legs_glutes",
                    "primarySubKeys": [
                              "legs_glutes_max",
                              "legs_ham_chain",
                              "legs_ham_hinge"
                    ],
                    "secondarySubKeys": [
                              "back_lower",
                              "core_deep",
                              "brachialis"
                    ],
                    "allSubKeys": [
                              "legs_glutes",
                              "legs_hamstrings",
                              "legs_glutes_max",
                              "legs_ham_chain",
                              "legs_ham_hinge"
                    ],
                    "isComplex": false,
                    "proof": "Dambılı bacak arasından kalçayı ileri patlatarak savurmak, ana kalça kasını ve arka bacakları güçlü çalıştırırken en üst noktada karın ve beli kilitler."
          },
          "kb_swing": {
                    "primary": "Ana Kalça, Arka Bacak & Kalça Bağı, Arka Bacak",
                    "secondary": "Alt Sırt & Bel, Derin İç Karın, Ön Kol & Dış Pazı",
                    "subKey": "legs_glutes",
                    "primarySubKeys": [
                              "legs_glutes_max",
                              "legs_ham_chain",
                              "legs_ham_hinge"
                    ],
                    "secondarySubKeys": [
                              "back_lower",
                              "core_deep",
                              "brachialis"
                    ],
                    "allSubKeys": [
                              "legs_glutes",
                              "legs_hamstrings",
                              "legs_glutes_max",
                              "legs_ham_chain",
                              "legs_ham_hinge"
                    ],
                    "isComplex": false,
                    "proof": "Kettlebell'i kollarla değil kalçanın ileri patlamasıyla savurmak, ana kalça, arka bacak ve alt sırt zincirinin tamamını çalıştırır."
          },
          "kb_clean": {
                    "primary": "Ana Kalça, Arka Bacak, Üst Sırt & Trapez, Orta Sırt",
                    "secondary": "Alt Sırt & Bel, Ön Kol & Dış Pazı, Pazı Dış Baş, Derin İç Karın",
                    "subKey": "legs_glutes",
                    "primarySubKeys": [
                              "legs_glutes_max",
                              "legs_ham_hinge",
                              "traps",
                              "back_mid"
                    ],
                    "secondarySubKeys": [
                              "back_lower",
                              "brachialis",
                              "biceps_long",
                              "core_deep"
                    ],
                    "allSubKeys": [
                              "legs_glutes",
                              "legs_hamstrings",
                              "back_mid",
                              "legs_glutes_max",
                              "legs_ham_hinge",
                              "traps"
                    ],
                    "isComplex": true,
                    "proof": "Ağırlığı kalça gücüyle yerden hızlandırıp dirseği bükerek omuz önüne (göğüs hizasına) almak; kalça, arka bacak, orta/üst sırt ve bicepsleri birlikte çalıştırır."
          },
          "kb_half_snatch": {
                    "primary": "Ana Kalça, Arka Bacak, Ön Omuz",
                    "secondary": "Yan Omuz, Üst Sırt & Trapez, Alt Sırt & Bel, Dış Ön Bacak, Arka Kol Alt Baş, Yan Karın",
                    "subKey": "legs_glutes",
                    "primarySubKeys": [
                              "legs_glutes_max",
                              "legs_ham_hinge",
                              "shoulders_front"
                    ],
                    "secondarySubKeys": [
                              "shoulders_side",
                              "traps",
                              "back_lower",
                              "legs_quad_outer",
                              "triceps_medial",
                              "core_obliques"
                    ],
                    "allSubKeys": [
                              "legs_glutes",
                              "legs_hamstrings",
                              "shoulders_front",
                              "legs_glutes_max",
                              "legs_ham_hinge"
                    ],
                    "isComplex": true,
                    "proof": "Kettlebell'i bacak arasından tek hamlede baş üstüne fırlatıp kilitlemek; alt vücutta kalça ve arka bacağı, üstte ise sırt, omuz ve karın kaslarını çalıştırır."
          },
          "db_snatch": {
                    "primary": "Ana Kalça, Arka Bacak, Ön Omuz",
                    "secondary": "Yan Omuz, Üst Sırt & Trapez, Alt Sırt & Bel, Dış Ön Bacak, Arka Kol Alt Baş, Derin İç Karın",
                    "subKey": "legs_glutes",
                    "primarySubKeys": [
                              "legs_glutes_max",
                              "legs_ham_hinge",
                              "shoulders_front"
                    ],
                    "secondarySubKeys": [
                              "shoulders_side",
                              "traps",
                              "back_lower",
                              "legs_quad_outer",
                              "triceps_medial",
                              "core_deep"
                    ],
                    "allSubKeys": [
                              "legs_glutes",
                              "legs_hamstrings",
                              "shoulders_front",
                              "legs_glutes_max",
                              "legs_ham_hinge"
                    ],
                    "isComplex": true,
                    "proof": "Yerdeki dambılı bacak ve kalça patlamasıyla tek hamlede baş üstüne çekip kilitlemek; kalça, arka/ön bacak, üst sırt ve omuzları patlayıcı çalıştırır."
          },
          "kb_windmill": {
                    "primary": "Yan Karın, Yan Kalça, Derin Kalça",
                    "secondary": "Ön Omuz, Arka Omuz, Arka Bacak, Derin İç Karın",
                    "subKey": "core_obliques",
                    "primarySubKeys": [
                              "core_obliques",
                              "legs_glutes_med",
                              "legs_glutes_min"
                    ],
                    "secondarySubKeys": [
                              "shoulders_front",
                              "shoulders_rear",
                              "legs_ham_hinge",
                              "core_deep"
                    ],
                    "allSubKeys": [
                              "core_obliques",
                              "legs_glutes",
                              "legs_glutes_med",
                              "legs_glutes_min"
                    ],
                    "isComplex": true,
                    "proof": "Ağırlık baş üstünde havadayken kalçayı yana itip yere doğru eğilmek, yan karın ve bel yanlarını çalıştırırken arka bacağı esnetir ve omzu dengede tutar."
          },
          "kb_turkish_getup": {
                    "primary": "Derin İç Karın, Ön Karın, Yan Karın, Ön Omuz",
                    "secondary": "Yan Omuz, Ana Kalça, Yan Kalça, Dış Ön Bacak, Arka Kol Alt Baş",
                    "subKey": "core_front",
                    "primarySubKeys": [
                              "core_deep",
                              "core_front",
                              "core_obliques",
                              "shoulders_front"
                    ],
                    "secondarySubKeys": [
                              "shoulders_side",
                              "legs_glutes_max",
                              "legs_glutes_med",
                              "legs_quad_outer",
                              "triceps_medial"
                    ],
                    "allSubKeys": [
                              "core_front",
                              "core_obliques",
                              "shoulders_front",
                              "core_deep"
                    ],
                    "isComplex": true,
                    "proof": "Ağırlığı baş üstünde tutarak yerden adım adım ayağa kalkıp geri yatmak; omuz denge kaslarını, tüm karın/bel çevresini ve bacak/kalça kaslarını tek harekette birleştirir."
          },
          "db_thruster": {
                    "primary": "Dış Ön Bacak, İç Ön Bacak, Ana Kalça, Ön Omuz",
                    "secondary": "Yan Omuz, Arka Kol Dış Baş, Arka Kol Alt Baş, Derin İç Karın, Üst Sırt & Trapez",
                    "subKey": "legs_quad",
                    "primarySubKeys": [
                              "legs_quad_outer",
                              "legs_quad_inner",
                              "legs_glutes_max",
                              "shoulders_front"
                    ],
                    "secondarySubKeys": [
                              "shoulders_side",
                              "triceps_lateral",
                              "triceps_medial",
                              "core_deep",
                              "traps"
                    ],
                    "allSubKeys": [
                              "legs_quad",
                              "legs_glutes",
                              "shoulders_front",
                              "legs_quad_outer",
                              "legs_quad_inner",
                              "legs_glutes_max"
                    ],
                    "isComplex": true,
                    "proof": "Dambıllarla tam çömelip kalkarken kazandığın hızla ağırlığı kesintisiz baş üstüne itmek; ön bacak, kalça, ön/yan omuz ve tricepsi aynı anda çalıştırır."
          },
          "kb_thruster": {
                    "primary": "Dış Ön Bacak, İç Ön Bacak, Ana Kalça, Ön Omuz",
                    "secondary": "Yan Omuz, Arka Kol Dış Baş, Arka Kol Alt Baş, Derin İç Karın, Üst Sırt & Trapez",
                    "subKey": "legs_quad",
                    "primarySubKeys": [
                              "legs_quad_outer",
                              "legs_quad_inner",
                              "legs_glutes_max",
                              "shoulders_front"
                    ],
                    "secondarySubKeys": [
                              "shoulders_side",
                              "triceps_lateral",
                              "triceps_medial",
                              "core_deep",
                              "traps"
                    ],
                    "allSubKeys": [
                              "legs_quad",
                              "legs_glutes",
                              "shoulders_front",
                              "legs_quad_outer",
                              "legs_quad_inner",
                              "legs_glutes_max"
                    ],
                    "isComplex": true,
                    "proof": "Kettlebell'lerle derin çömelip kalkarken baş üstüne pres yapmak; ön bacak, kalça ve omuz kaslarını yüksek nabızla çalıştırır."
          },
          "bb_thruster": {
                    "primary": "Dış Ön Bacak, İç Ön Bacak, Ana Kalça, Ön Omuz",
                    "secondary": "Yan Omuz, Arka Kol Dış Baş, Arka Kol Alt Baş, Derin İç Karın, Üst Sırt & Trapez",
                    "subKey": "legs_quad",
                    "primarySubKeys": [
                              "legs_quad_outer",
                              "legs_quad_inner",
                              "legs_glutes_max",
                              "shoulders_front"
                    ],
                    "secondarySubKeys": [
                              "shoulders_side",
                              "triceps_lateral",
                              "triceps_medial",
                              "core_deep",
                              "traps"
                    ],
                    "allSubKeys": [
                              "legs_quad",
                              "legs_glutes",
                              "shoulders_front",
                              "legs_quad_outer",
                              "legs_quad_inner",
                              "legs_glutes_max"
                    ],
                    "isComplex": true,
                    "proof": "Omuzda barla tam çömelme (Front Squat) ve kalkarken baş üstü itiş; ön bacak, kalça, omuz ve tricepsi ağır yük altında birleştirir."
          },
          "db_clean_and_press": {
                    "primary": "Ana Kalça, Arka Bacak, Ön Omuz",
                    "secondary": "Yan Omuz, Üst Sırt & Trapez, Orta Sırt, Arka Kol Dış Baş, Arka Kol Alt Baş, Ön Kol & Dış Pazı, Derin İç Karın",
                    "subKey": "legs_glutes",
                    "primarySubKeys": [
                              "legs_glutes_max",
                              "legs_ham_hinge",
                              "shoulders_front"
                    ],
                    "secondarySubKeys": [
                              "shoulders_side",
                              "traps",
                              "back_mid",
                              "triceps_lateral",
                              "triceps_medial",
                              "brachialis",
                              "core_deep"
                    ],
                    "allSubKeys": [
                              "legs_glutes",
                              "legs_hamstrings",
                              "shoulders_front",
                              "legs_glutes_max",
                              "legs_ham_hinge"
                    ],
                    "isComplex": true,
                    "proof": "İlk kısımda kalça ve sırt gücüyle omuza alınan dambıllar, ikinci kısımda omuz ve triceps gücüyle baş üstüne itilir."
          },
          "db_manmaker": {
                    "primary": "Orta Göğüs, Kanatlar, Dış Ön Bacak, Ana Kalça, Ön Omuz",
                    "secondary": "Orta Sırt, Yan Omuz, Arka Kol Alt Baş, Yan Karın, Derin İç Karın",
                    "subKey": "chest_mid",
                    "primarySubKeys": [
                              "chest_mid",
                              "back_lats",
                              "legs_quad_outer",
                              "legs_glutes_max",
                              "shoulders_front"
                    ],
                    "secondarySubKeys": [
                              "back_mid",
                              "shoulders_side",
                              "triceps_medial",
                              "core_obliques",
                              "core_deep"
                    ],
                    "allSubKeys": [
                              "chest_mid",
                              "back_lats",
                              "legs_quad",
                              "legs_glutes",
                              "shoulders_front",
                              "legs_quad_outer",
                              "legs_glutes_max"
                    ],
                    "isComplex": true,
                    "proof": "Şınav + sağ/sol sırt çekişi + çömelerek omuza alma + baş üstü pres birleşimi; göğüs, sırt, bacak, kalça, omuz ve karın kaslarının tamamını çalıştırır."
          },
          "bb_hang_power_clean": {
                    "primary": "Ana Kalça, Arka Bacak, Üst Sırt & Trapez, Orta Sırt",
                    "secondary": "Dış Ön Bacak, Alt Sırt & Bel, Üst Baldır, Ön Kol & Dış Pazı, Derin İç Karın",
                    "subKey": "legs_glutes",
                    "primarySubKeys": [
                              "legs_glutes_max",
                              "legs_ham_hinge",
                              "traps",
                              "back_mid"
                    ],
                    "secondarySubKeys": [
                              "legs_quad_outer",
                              "back_lower",
                              "calves_gastroc",
                              "brachialis",
                              "core_deep"
                    ],
                    "allSubKeys": [
                              "legs_glutes",
                              "legs_hamstrings",
                              "back_mid",
                              "legs_glutes_max",
                              "legs_ham_hinge",
                              "traps"
                    ],
                    "isComplex": true,
                    "proof": "Diz üstünden barı kalça patlaması ve omuz çekişiyle bir anda ön omuzlara almak; kalça, arka bacak ve üst sırt (trapez) kaslarında patlayıcı güç üretir."
          },
          "bb_landmine_squat_press": {
                    "primary": "Dış Ön Bacak, İç Ön Bacak, Ön Omuz, Üst Göğüs",
                    "secondary": "Ana Kalça, Arka Kol Dış Baş, Arka Kol Alt Baş, Derin İç Karın",
                    "subKey": "legs_quad",
                    "primarySubKeys": [
                              "legs_quad_outer",
                              "legs_quad_inner",
                              "shoulders_front",
                              "chest_upper"
                    ],
                    "secondarySubKeys": [
                              "legs_glutes_max",
                              "triceps_lateral",
                              "triceps_medial",
                              "core_deep"
                    ],
                    "allSubKeys": [
                              "legs_quad",
                              "shoulders_front",
                              "chest_upper",
                              "legs_quad_outer",
                              "legs_quad_inner"
                    ],
                    "isComplex": true,
                    "proof": "Barın ucunu göğüste tutup çömelmek ön bacak ve kalçayı, kalkarken ileri-yukarı doğru itmek ise ön omuz ve üst göğsü omuzları zorlamadan çalıştırır."
          },
          "bw_burpee": {
                    "primary": "Dış Ön Bacak, Ana Kalça, Orta Göğüs",
                    "secondary": "Ön Omuz, Arka Kol Alt Baş, Ön Karın, Üst Baldır",
                    "subKey": "legs_quad",
                    "primarySubKeys": [
                              "legs_quad_outer",
                              "legs_glutes_max",
                              "chest_mid"
                    ],
                    "secondarySubKeys": [
                              "shoulders_front",
                              "triceps_medial",
                              "core_front",
                              "calves_gastroc"
                    ],
                    "allSubKeys": [
                              "legs_quad",
                              "legs_glutes",
                              "chest_mid",
                              "legs_quad_outer",
                              "legs_glutes_max"
                    ],
                    "isComplex": true,
                    "proof": "Yere inip şınav çekmek göğüs, omuz ve tricepsi; ayakları karna çekip yukarı sıçramak ise karın, ön bacak, kalça ve kalfları çalıştırır."
          },
          "db_pullover_to_halo": {
                    "primary": "Kanatlar, Arka Omuz, Yan Omuz, Ön Karın",
                    "secondary": "Orta Göğüs, Arka Kol Uzun Baş, Üst Sırt & Trapez, Derin İç Karın",
                    "subKey": "back_lats",
                    "primarySubKeys": [
                              "back_lats",
                              "shoulders_rear",
                              "shoulders_side",
                              "core_front"
                    ],
                    "secondarySubKeys": [
                              "chest_mid",
                              "triceps_long",
                              "traps",
                              "core_deep"
                    ],
                    "allSubKeys": [
                              "back_lats",
                              "shoulders_rear",
                              "shoulders_side",
                              "core_front"
                    ],
                    "isComplex": true,
                    "proof": "Yatarken ağırlığı baş gerisinden çekmek kanat ve göğüs kafesini çalıştırır; ardından baş etrafında döndürmek (Halo) arka/yan omuz ve omuz iç kaslarını açar."
          },
          "db_seesaw_lunge": {
                    "primary": "İç Ön Bacak, Dış Ön Bacak, Ana Kalça, Yan Kalça",
                    "secondary": "Orta Ön Bacak, Derin İç Karın",
                    "subKey": "legs_quad",
                    "primarySubKeys": [
                              "legs_quad_inner",
                              "legs_quad_outer",
                              "legs_glutes_max",
                              "legs_glutes_med"
                    ],
                    "secondarySubKeys": [
                              "legs_quad_mid",
                              "core_deep"
                    ],
                    "allSubKeys": [
                              "legs_quad",
                              "legs_glutes",
                              "legs_quad_inner",
                              "legs_quad_outer",
                              "legs_glutes_max",
                              "legs_glutes_med"
                    ],
                    "isComplex": true,
                    "proof": "Bir ayak yerde sabitken diğer ayakla hiç durmadan bir ileri bir geri lunge yapmak, sabit kalan bacağın ön kısmını ve kalçasını aralıksız çalıştırır."
          },
          "db_clean_squat_press": {
                    "primary": "Dış Ön Bacak, İç Ön Bacak, Ana Kalça, Ön Omuz",
                    "secondary": "Yan Omuz, Arka Bacak, Üst Sırt & Trapez, Arka Kol Alt Baş, Derin İç Karın",
                    "subKey": "legs_quad",
                    "primarySubKeys": [
                              "legs_quad_outer",
                              "legs_quad_inner",
                              "legs_glutes_max",
                              "shoulders_front"
                    ],
                    "secondarySubKeys": [
                              "shoulders_side",
                              "legs_ham_hinge",
                              "traps",
                              "triceps_medial",
                              "core_deep"
                    ],
                    "allSubKeys": [
                              "legs_quad",
                              "legs_glutes",
                              "shoulders_front",
                              "legs_quad_outer",
                              "legs_quad_inner",
                              "legs_glutes_max"
                    ],
                    "isComplex": true,
                    "proof": "Clean aşamasında arka bacak ve kalça patlayıcı gücü üretir; Front Squat aşamasında ön bacak ve kalça çömelmeyi yönetir; Push Press aşamasında ise omuzlar ana itişi yaparken karın/bel, trapez, triceps, ön kol ve kalflar hareketi destekler."
          },
          "db_rdl_to_high_pull": {
                    "primary": "Arka Bacak, Ana Kalça, Üst Sırt & Trapez, Yan Omuz",
                    "secondary": "Arka Bacak & Kalça Bağı, Orta Sırt, Arka Omuz, Alt Sırt & Bel, Ön Kol & Dış Pazı",
                    "subKey": "legs_hamstrings",
                    "primarySubKeys": [
                              "legs_ham_hinge",
                              "legs_glutes_max",
                              "traps",
                              "shoulders_side"
                    ],
                    "secondarySubKeys": [
                              "legs_ham_chain",
                              "back_mid",
                              "shoulders_rear",
                              "back_lower",
                              "brachialis"
                    ],
                    "allSubKeys": [
                              "legs_hamstrings",
                              "legs_glutes",
                              "back_mid",
                              "shoulders_side",
                              "legs_ham_hinge",
                              "legs_glutes_max",
                              "traps"
                    ],
                    "isComplex": true,
                    "proof": "RDL (öne eğilme) fazında arka bacak ve ana kalça kası yükü çekerken; High Pull (yukarı çekiş) fazında omuz silkme ile trapezler ve yan/ön omuzlar ağırlığı göğüs/çene hizasına ivmelendirir."
          },
          "db_swing_to_goblet_squat": {
                    "primary": "Ana Kalça, Arka Bacak & Kalça Bağı, Dış Ön Bacak, İç Ön Bacak",
                    "secondary": "Arka Bacak, Alt Sırt & Bel, Derin İç Karın, Ön Kol & Dış Pazı",
                    "subKey": "legs_glutes",
                    "primarySubKeys": [
                              "legs_glutes_max",
                              "legs_ham_chain",
                              "legs_quad_outer",
                              "legs_quad_inner"
                    ],
                    "secondarySubKeys": [
                              "legs_ham_hinge",
                              "back_lower",
                              "core_deep",
                              "brachialis"
                    ],
                    "allSubKeys": [
                              "legs_glutes",
                              "legs_hamstrings",
                              "legs_quad",
                              "legs_glutes_max",
                              "legs_ham_chain",
                              "legs_quad_outer",
                              "legs_quad_inner"
                    ],
                    "isComplex": true,
                    "proof": "İlk savuruşta (Swing) kalça ve arka bacak çalışır; ağırlığı göğüste yakalayıp çömeldiğinde (Goblet Squat) ise ön bacak devreye girer."
          },
          "db_lunge_to_curl_press": {
                    "primary": "İç Ön Bacak, Dış Ön Bacak, Ana Kalça, Ön Kol & Dış Pazı, Pazı Dış Baş, Ön Omuz",
                    "secondary": "Yan Omuz, Yan Kalça, Arka Kol Alt Baş, Derin İç Karın",
                    "subKey": "legs_quad",
                    "primarySubKeys": [
                              "legs_quad_inner",
                              "legs_quad_outer",
                              "legs_glutes_max",
                              "brachialis",
                              "biceps_long",
                              "shoulders_front"
                    ],
                    "secondarySubKeys": [
                              "shoulders_side",
                              "legs_glutes_med",
                              "triceps_medial",
                              "core_deep"
                    ],
                    "allSubKeys": [
                              "legs_quad",
                              "legs_glutes",
                              "biceps",
                              "shoulders_front",
                              "legs_quad_inner",
                              "legs_quad_outer",
                              "legs_glutes_max",
                              "brachialis",
                              "biceps_long"
                    ],
                    "isComplex": true,
                    "proof": "Adım alıp çömelirken ön bacak ve kalça, kalkarken dambılı büktüğünde biceps, baş üstüne ittiğinde ise ön/yan omuz ve triceps sırasıyla çalışır."
          },
          "db_gorilla_row_to_clean": {
                    "primary": "Kanatlar, Orta Sırt, Üst Sırt & Trapez, Ana Kalça",
                    "secondary": "Arka Bacak, Alt Sırt & Bel, Pazı Dış Baş, Ön Kol & Dış Pazı, Derin İç Karın",
                    "subKey": "back_lats",
                    "primarySubKeys": [
                              "back_lats",
                              "back_mid",
                              "traps",
                              "legs_glutes_max"
                    ],
                    "secondarySubKeys": [
                              "legs_ham_hinge",
                              "back_lower",
                              "biceps_long",
                              "brachialis",
                              "core_deep"
                    ],
                    "allSubKeys": [
                              "back_lats",
                              "back_mid",
                              "legs_glutes",
                              "traps",
                              "legs_glutes_max"
                    ],
                    "isComplex": true,
                    "proof": "Row aşamasında kanatlar ve üst sırt/kürek kemikleri dambılı yerden çeker; Clean aşamasında ise kalça patlaması ve trapez silkmesiyle ağırlık omuz hizasına alınır."
          },
          "db_floor_press_to_bridge": {
                    "primary": "Orta Göğüs, Ana Kalça, Arka Kol Dış Baş, Arka Kol Alt Baş",
                    "secondary": "Ön Omuz, Arka Bacak & Kalça Bağı, Derin İç Karın",
                    "subKey": "chest_mid",
                    "primarySubKeys": [
                              "chest_mid",
                              "legs_glutes_max",
                              "triceps_lateral",
                              "triceps_medial"
                    ],
                    "secondarySubKeys": [
                              "shoulders_front",
                              "legs_ham_chain",
                              "core_deep"
                    ],
                    "allSubKeys": [
                              "chest_mid",
                              "legs_glutes",
                              "triceps_lateral",
                              "legs_glutes_max",
                              "triceps_medial"
                    ],
                    "isComplex": true,
                    "proof": "Kalçayı yukarı kaldırıp sıkarak (ana kalça) tutarken aynı anda dambılları yukarı preslemek (orta göğüs ve triceps) alt ve üst vücudu birlikte çalıştırır."
          },
          "db_step_back_lunge_to_knee_drive": {
                    "primary": "İç Ön Bacak, Dış Ön Bacak, Ana Kalça, Ön Omuz",
                    "secondary": "Orta Ön Bacak, Yan Kalça, Yan Karın, Arka Kol Alt Baş",
                    "subKey": "legs_quad",
                    "primarySubKeys": [
                              "legs_quad_inner",
                              "legs_quad_outer",
                              "legs_glutes_max",
                              "shoulders_front"
                    ],
                    "secondarySubKeys": [
                              "legs_quad_mid",
                              "legs_glutes_med",
                              "core_obliques",
                              "triceps_medial"
                    ],
                    "allSubKeys": [
                              "legs_quad",
                              "legs_glutes",
                              "shoulders_front",
                              "legs_quad_inner",
                              "legs_quad_outer",
                              "legs_glutes_max"
                    ],
                    "isComplex": true,
                    "proof": "Geri lunge'dan tek ayak üzerinde yükselip arka dizi yukarı çekerken aynı anda tek kol omuz presi yapmak; ön bacak, kalça, ön kalça ve omzu birlikte çalıştırır."
          },
          "bw_inchworm_to_pushup": {
                    "primary": "Orta Göğüs, Ön Karın, Derin İç Karın",
                    "secondary": "Ön Omuz, Arka Kol Dış Baş, Arka Kol Alt Baş, Arka Bacak",
                    "subKey": "chest_mid",
                    "primarySubKeys": [
                              "chest_mid",
                              "core_front",
                              "core_deep"
                    ],
                    "secondarySubKeys": [
                              "shoulders_front",
                              "triceps_lateral",
                              "triceps_medial",
                              "legs_ham_hinge"
                    ],
                    "allSubKeys": [
                              "chest_mid",
                              "core_front",
                              "core_deep"
                    ],
                    "isComplex": true,
                    "proof": "Eller üzerinde yürürken ve şınav çekerken göğüs, ön omuz, triceps ve karın (core) ana işi üstlenir; başlangıç ve bitişteki eğilme/yürüme fazında arka bacaklar esner, bel/kalça ve üst sırt/kanatlar duruşu korur."
          },
          "db_rotational_lunge_chop": {
                    "primary": "İç Ön Bacak, Dış Ön Bacak, Ana Kalça, Yan Karın",
                    "secondary": "Ön Omuz, Yan Kalça, Derin İç Karın",
                    "subKey": "legs_quad",
                    "primarySubKeys": [
                              "legs_quad_inner",
                              "legs_quad_outer",
                              "legs_glutes_max",
                              "core_obliques"
                    ],
                    "secondarySubKeys": [
                              "shoulders_front",
                              "legs_glutes_med",
                              "core_deep"
                    ],
                    "allSubKeys": [
                              "legs_quad",
                              "legs_glutes",
                              "core_obliques",
                              "legs_quad_inner",
                              "legs_quad_outer",
                              "legs_glutes_max"
                    ],
                    "isComplex": true,
                    "proof": "Ters lunge adımından doğrulurken gövdeyi 180° çevirip dambılı çapraz yukarı savurmak; ön bacak ve ana kalçayla birlikte yan karın kaslarını patlayıcı çalıştırır."
          },
          "db_rotational_gorilla_row": {
                    "primary": "Kanatlar, Orta Sırt",
                    "secondary": "Yan Karın, Arka Omuz, Alt Sırt & Bel, Pazı Dış Baş, Ön Kol & Dış Pazı",
                    "subKey": "back_lats",
                    "primarySubKeys": [
                              "back_lats",
                              "back_mid"
                    ],
                    "secondarySubKeys": [
                              "core_obliques",
                              "shoulders_rear",
                              "back_lower",
                              "biceps_long",
                              "brachialis"
                    ],
                    "allSubKeys": [
                              "back_lats",
                              "back_mid"
                    ],
                    "isComplex": false,
                    "proof": "Eğik duruşta dambılı çekerken gövdeyi de hafifçe döndürmek, kanat ve orta sırt çekişine yan karın (oblik) ve arka omuz kaslarını dahil eder."
          },
          "db_single_arm_rear_delt_row": {
                    "primary": "Arka Omuz",
                    "secondary": "Orta Sırt, Ön Kol & Dış Pazı",
                    "subKey": "shoulders_rear",
                    "primarySubKeys": [
                              "shoulders_rear"
                    ],
                    "secondarySubKeys": [
                              "back_mid",
                              "brachialis"
                    ],
                    "allSubKeys": [
                              "shoulders_rear"
                    ],
                    "isComplex": false,
                    "proof": "Öne eğilip dirseği vücuda yapıştırmak yerine yana doğru geniş açıyla çekmek, yükü kanatlardan alıp doğrudan arka omuza ve kürek kemiği çevresine verir."
          },
          "db_rear_delt_fly": {
                    "primary": "Arka Omuz, Orta Sırt",
                    "secondary": "Üst Sırt & Trapez",
                    "subKey": "shoulders_rear",
                    "primarySubKeys": [
                              "shoulders_rear",
                              "back_mid"
                    ],
                    "secondarySubKeys": [
                              "traps"
                    ],
                    "allSubKeys": [
                              "shoulders_rear",
                              "back_mid"
                    ],
                    "isComplex": false,
                    "proof": "Öne eğik pozisyonda iki kolu yana yukarı açmak arka omuzları ve kürek kemikleri arasındaki orta sırt (rhomboid) kaslarını aynı anda hedefler."
          },
          "db_high_pull_cuban_rotation": {
                    "primary": "Arka Omuz, Orta Sırt, Üst Sırt & Trapez",
                    "secondary": "Yan Omuz, Alt Sırt & Bel, Ön Kol & Dış Pazı",
                    "subKey": "shoulders_rear",
                    "primarySubKeys": [
                              "shoulders_rear",
                              "back_mid",
                              "traps"
                    ],
                    "secondarySubKeys": [
                              "shoulders_side",
                              "back_lower",
                              "brachialis"
                    ],
                    "allSubKeys": [
                              "shoulders_rear",
                              "back_mid",
                              "traps"
                    ],
                    "isComplex": true,
                    "proof": "Eğilerek yapılan yüksek çekiş ve kolları yukarı döndürme (Cuban rotasyon) hareketinde omuz iç denge kasları (rotator manşet), arka omuz, trapez ve kürek kemiği kasları ana yükü çeker; eğik duruşta bel, karın ve arka bacak/kalça vücudu sabit tutar."
          },
          "db_dumbbell_shrug_burnout": {
                    "primary": "Üst Sırt & Trapez",
                    "secondary": "Orta Sırt, Ön Kol & Dış Pazı",
                    "subKey": "traps",
                    "primarySubKeys": [
                              "traps"
                    ],
                    "secondarySubKeys": [
                              "back_mid",
                              "brachialis"
                    ],
                    "allSubKeys": [
                              "traps"
                    ],
                    "isComplex": false,
                    "proof": "Kolları bükmeden omuzları kulaklara doğru yukarı çekip sıkmak, doğrudan boyun iki yanındaki üst trapez kaslarını çalıştırır."
          },
          "db_quadruped_external_rotation": {
                    "primary": "Arka Omuz",
                    "secondary": "Orta Sırt, Derin İç Karın",
                    "subKey": "shoulders_rear",
                    "primarySubKeys": [
                              "shoulders_rear"
                    ],
                    "secondarySubKeys": [
                              "back_mid",
                              "core_deep"
                    ],
                    "allSubKeys": [
                              "shoulders_rear"
                    ],
                    "isComplex": false,
                    "proof": "Dört ayak üzerinde tek kolu yana açıp döndürmek arka omuz ve omuz iç kaslarını çalıştırırken, üç uzuv üstünde düz kalmak karın ve kürek kemiği kaslarını dengeler."
          },
          "bw_jumping_jack": {
                    "primary": "Üst Baldır, Alt Baldır, Yan Omuz, Yan Kalça",
                    "secondary": "Üst Sırt & Trapez, Derin İç Karın",
                    "subKey": "legs_calves",
                    "primarySubKeys": [
                              "calves_gastroc",
                              "calves_soleus",
                              "shoulders_side",
                              "legs_glutes_med"
                    ],
                    "secondarySubKeys": [
                              "traps",
                              "core_deep"
                    ],
                    "allSubKeys": [
                              "legs_calves",
                              "shoulders_side",
                              "legs_glutes",
                              "calves_gastroc",
                              "calves_soleus",
                              "legs_glutes_med"
                    ],
                    "isComplex": false,
                    "proof": "Zıplayarak bacakları ve kolları açıp kapamak; parmak ucunda sıçrama ile kalfları, kolları yukarı kaldırma ile yan omuzları, bacak açma ile yan kalça ve iç bacağı çalıştırır."
          },
          "bw_high_knees": {
                    "primary": "Ön Karın, Orta Ön Bacak, Üst Baldır",
                    "secondary": "Alt Baldır, Yan Kalça",
                    "subKey": "core_front",
                    "primarySubKeys": [
                              "core_front",
                              "legs_quad_mid",
                              "calves_gastroc"
                    ],
                    "secondarySubKeys": [
                              "calves_soleus",
                              "legs_glutes_med"
                    ],
                    "allSubKeys": [
                              "core_front",
                              "legs_quad",
                              "legs_calves",
                              "legs_quad_mid",
                              "calves_gastroc"
                    ],
                    "isComplex": false,
                    "proof": "Olduğun yerde dizleri hızla bel hizasına çekerek koşmak; bacağı yukarı çeken ön kalça ve alt karın kasları ile yerden sıçrayan kalfları çalıştırır."
          },
          "bw_jump_rope": {
                    "primary": "Üst Baldır, Alt Baldır, Ön Kaval & Bilek",
                    "secondary": "Ön Kol & Dış Pazı, Yan Omuz, Derin İç Karın",
                    "subKey": "legs_calves",
                    "primarySubKeys": [
                              "calves_gastroc",
                              "calves_soleus",
                              "calves_tibialis"
                    ],
                    "secondarySubKeys": [
                              "brachialis",
                              "shoulders_side",
                              "core_deep"
                    ],
                    "allSubKeys": [
                              "legs_calves",
                              "calves_gastroc",
                              "calves_soleus",
                              "calves_tibialis"
                    ],
                    "isComplex": false,
                    "proof": "Parmak ucunda ritmik sıçramak doğrudan üst ve alt kalf (baldır) ile ayak bileği kaslarını, ip çevirme hareketi ise ön kol ve omuzları çalıştırır."
          },
          "bw_skater_jumps": {
                    "primary": "Yan Kalça, Ana Kalça, Dış Ön Bacak",
                    "secondary": "Üst Baldır, Ön Kaval & Bilek, Yan Karın",
                    "subKey": "legs_glutes",
                    "primarySubKeys": [
                              "legs_glutes_med",
                              "legs_glutes_max",
                              "legs_quad_outer"
                    ],
                    "secondarySubKeys": [
                              "calves_gastroc",
                              "calves_tibialis",
                              "core_obliques"
                    ],
                    "allSubKeys": [
                              "legs_glutes",
                              "legs_quad",
                              "legs_glutes_med",
                              "legs_glutes_max",
                              "legs_quad_outer"
                    ],
                    "isComplex": false,
                    "proof": "Buz patencisi gibi sağa ve sola tek ayak üstüne sıçramak; yana itiş yapan yan kalça, ana kalça ve ön bacak kaslarını patlayıcı çalıştırır."
          },
          "bw_plank_jacks": {
                    "primary": "Derin İç Karın, Ön Karın",
                    "secondary": "Yan Kalça, Ön Omuz, Üst Baldır",
                    "subKey": "core_front",
                    "primarySubKeys": [
                              "core_deep",
                              "core_front"
                    ],
                    "secondarySubKeys": [
                              "legs_glutes_med",
                              "shoulders_front",
                              "calves_gastroc"
                    ],
                    "allSubKeys": [
                              "core_front",
                              "core_deep"
                    ],
                    "isComplex": false,
                    "proof": "Şınav/Plank duruşunda beli düşürmeden ayakları zıplayarak açıp kapamak; ön/derin karın kaslarını, omuzları ve yan kalça/iç bacak kaslarını çalıştırır."
          },
          "bw_squat_thrust": {
                    "primary": "Dış Ön Bacak, Ana Kalça, Ön Karın, Derin İç Karın",
                    "secondary": "Ön Omuz, Orta Göğüs, Üst Baldır",
                    "subKey": "legs_quad",
                    "primarySubKeys": [
                              "legs_quad_outer",
                              "legs_glutes_max",
                              "core_front",
                              "core_deep"
                    ],
                    "secondarySubKeys": [
                              "shoulders_front",
                              "chest_mid",
                              "calves_gastroc"
                    ],
                    "allSubKeys": [
                              "legs_quad",
                              "legs_glutes",
                              "core_front",
                              "legs_quad_outer",
                              "legs_glutes_max",
                              "core_deep"
                    ],
                    "isComplex": false,
                    "proof": "Çömelip elleri yere koyarak ayakları geriye fırlatmak ve tekrar toplayıp ayağa kalkmak; ön bacak, kalça ve karın (core) kaslarını birlikte çalıştırır."
          },
          "bw_lateral_shuffle": {
                    "primary": "Yan Kalça, Dış Ön Bacak, İç Ön Bacak",
                    "secondary": "Üst Baldır, Ön Kaval & Bilek, Derin İç Karın",
                    "subKey": "legs_glutes",
                    "primarySubKeys": [
                              "legs_glutes_med",
                              "legs_quad_outer",
                              "legs_quad_inner"
                    ],
                    "secondarySubKeys": [
                              "calves_gastroc",
                              "calves_tibialis",
                              "core_deep"
                    ],
                    "allSubKeys": [
                              "legs_glutes",
                              "legs_quad",
                              "legs_glutes_med",
                              "legs_quad_outer",
                              "legs_quad_inner"
                    ],
                    "isComplex": false,
                    "proof": "Ayak bileklerindeki kısa direnç bandına karşı alçak atletik duruşta sağa sola hızlı adımlamak; yan kalça (gluteus medius) ve dış ön bacak kaslarını sürekli elastik gerilim altında çalıştırır."
          },
          "cond_indoor_row": {
                    "primary": "Kanatlar, Orta Sırt, Dış Ön Bacak, Ana Kalça",
                    "secondary": "Arka Omuz, Pazı Dış Baş, Ön Kol & Dış Pazı, Arka Bacak, Ön Karın",
                    "subKey": "back_lats",
                    "primarySubKeys": [
                              "back_lats",
                              "back_mid",
                              "legs_quad_outer",
                              "legs_glutes_max"
                    ],
                    "secondarySubKeys": [
                              "shoulders_rear",
                              "biceps_long",
                              "brachialis",
                              "legs_ham_hinge",
                              "core_front"
                    ],
                    "allSubKeys": [
                              "back_lats",
                              "back_mid",
                              "legs_quad",
                              "legs_glutes",
                              "legs_quad_outer",
                              "legs_glutes_max"
                    ],
                    "isComplex": false,
                    "proof": "Kürek ergometresinde itiş fazının %60'ı bacak ve kalça itişinden, %20'si gövde menteşesinden, %20'si ise kanat, orta sırt ve kol çekişinden üretilir."
          },
          "cond_walking": {
                    "primary": "Üst Baldır, Alt Baldır, Dış Ön Bacak, Ana Kalça",
                    "secondary": "Yan Kalça, Ön Kaval & Bilek, Arka Bacak, Derin İç Karın",
                    "subKey": "legs_calves",
                    "primarySubKeys": [
                              "calves_gastroc",
                              "calves_soleus",
                              "legs_quad_outer",
                              "legs_glutes_max"
                    ],
                    "secondarySubKeys": [
                              "legs_glutes_med",
                              "calves_tibialis",
                              "legs_ham_hinge",
                              "core_deep"
                    ],
                    "allSubKeys": [
                              "legs_calves",
                              "legs_quad",
                              "legs_glutes",
                              "calves_gastroc",
                              "calves_soleus",
                              "legs_quad_outer",
                              "legs_glutes_max"
                    ],
                    "isComplex": false,
                    "proof": "Tempolu ve eğimli yürüyüş; her adımda ayak bileği itişiyle kalfları, diz ve kalça açılımıyla ön bacak ile kalça kaslarını aerobik dayanıklılık altında çalıştırır."
          },
          "cond_running": {
                    "primary": "Üst Baldır, Alt Baldır, Arka Bacak, Dış Ön Bacak, Ana Kalça",
                    "secondary": "Orta Ön Bacak, Yan Kalça, Ön Kaval & Bilek, Derin İç Karın",
                    "subKey": "legs_calves",
                    "primarySubKeys": [
                              "calves_gastroc",
                              "calves_soleus",
                              "legs_ham_hinge",
                              "legs_quad_outer",
                              "legs_glutes_max"
                    ],
                    "secondarySubKeys": [
                              "legs_quad_mid",
                              "legs_glutes_med",
                              "calves_tibialis",
                              "core_deep"
                    ],
                    "allSubKeys": [
                              "legs_calves",
                              "legs_hamstrings",
                              "legs_quad",
                              "legs_glutes",
                              "calves_gastroc",
                              "calves_soleus",
                              "legs_ham_hinge",
                              "legs_quad_outer",
                              "legs_glutes_max"
                    ],
                    "isComplex": false,
                    "proof": "Koşu sırasında yere temas ve itiş fazı kalf, arka bacak ve kalçayı yüksek elastik gerilimle yüklerken, tek ayak üzerindeki denge fazı yan kalça ve core kaslarını çalıştırır."
          },
          "mb_monster_walk": {
                    "primary": "Yan Kalça, Küçük Kalça, Dış Ön Bacak",
                    "secondary": "Ana Kalça, Derin İç Karın",
                    "subKey": "legs_glutes_med",
                    "primarySubKeys": ["legs_glutes_med", "legs_glutes_min", "legs_quad_outer"],
                    "secondarySubKeys": ["legs_glutes_max", "core_deep"],
                    "allSubKeys": ["legs_glutes", "legs_quad", "legs_glutes_med", "legs_glutes_min", "legs_quad_outer"],
                    "isComplex": false,
                    "proof": "Diz üstü veya ayak bileğindeki kısa bandı yan adımlarla germek özellikle yan kalça (gluteus medius) ve dış uyluk stabilizatörlerini izole eder."
          },
          "mb_glute_bridge_abduction": {
                    "primary": "Ana Kalça, Yan Kalça, Arka Bacak",
                    "secondary": "Alt Bel, Derin İç Karın",
                    "subKey": "legs_glutes_max",
                    "primarySubKeys": ["legs_glutes_max", "legs_glutes_med", "legs_ham_hinge"],
                    "secondarySubKeys": ["back_lower", "core_deep"],
                    "allSubKeys": ["legs_glutes", "legs_hamstrings", "legs_glutes_max", "legs_glutes_med", "legs_ham_hinge"],
                    "isComplex": false,
                    "proof": "Tepe noktada kalça ekstansiyonu ile dizleri dışa açmak hem ana kalça hem yan kalça kas liflerini aynı anda maksimum kasılmaya sokar."
          },
          "mb_banded_squat": {
                    "primary": "Dış Ön Bacak, Orta Ön Bacak, Ana Kalça, Yan Kalça",
                    "secondary": "İç Ön Bacak, Derin İç Karın",
                    "subKey": "legs_quad_outer",
                    "primarySubKeys": ["legs_quad_outer", "legs_quad_mid", "legs_glutes_max", "legs_glutes_med"],
                    "secondarySubKeys": ["legs_quad_inner", "core_deep"],
                    "allSubKeys": ["legs_quad", "legs_glutes", "legs_quad_outer", "legs_quad_mid", "legs_glutes_max", "legs_glutes_med"],
                    "isComplex": false,
                    "proof": "Diz üstündeki kısa bandı dışa iterek çömelmek; çömelme boyunca diz valgusunu önleyerek ön bacakla birlikte yan kalça aktivasyonunu artırır."
          },
          "mb_external_rotation": {
                    "primary": "Arka Omuz, Yan Omuz",
                    "secondary": "Orta Sırt",
                    "subKey": "shoulders_rear",
                    "primarySubKeys": ["shoulders_rear", "shoulders_side"],
                    "secondarySubKeys": ["back_mid"],
                    "allSubKeys": ["shoulders_rear", "shoulders_side", "back_mid"],
                    "isComplex": false,
                    "proof": "Bilekteki kısa bandı dirsekler sabitken dışa açmak arka omuz ve rotator manşet dış rotatörlerini eklem dostu şekilde güçlendirir."
          },
          "mb_clamshell": {
                    "primary": "Yan Kalça, Küçük Kalça",
                    "secondary": "Ana Kalça, Derin İç Karın",
                    "subKey": "legs_glutes_med",
                    "primarySubKeys": ["legs_glutes_med", "legs_glutes_min"],
                    "secondarySubKeys": ["legs_glutes_max", "core_deep"],
                    "allSubKeys": ["legs_glutes", "legs_glutes_med", "legs_glutes_min"],
                    "isComplex": false,
                    "proof": "Yan yatışta kalçayı sabit tutup dizi yukarı açmak doğrudan gluteus medius ve minimus dış rotasyon liflerini hedefler."
          },
          "rb_pull_apart": {
                    "primary": "Arka Omuz, Orta Sırt",
                    "secondary": "Üst Trapez, Yan Omuz",
                    "subKey": "shoulders_rear",
                    "primarySubKeys": ["shoulders_rear", "back_mid"],
                    "secondarySubKeys": ["traps", "shoulders_side"],
                    "allSubKeys": ["shoulders_rear", "back_mid", "traps"],
                    "isComplex": false,
                    "proof": "Kollar düzken uzun bandı göğüs hizasına açmak yatay omuz abduksiyonu ile arka omuz ve kürek arası (rhomboid) kaslarını doğrudan sıkıştırır."
          },
          "rb_lat_pulldown": {
                    "primary": "Kanat (Latissimus), Orta Sırt",
                    "secondary": "Pazı (Uzun & Kısa Baş), Arka Omuz",
                    "subKey": "back_lats",
                    "primarySubKeys": ["back_lats", "back_mid"],
                    "secondarySubKeys": ["biceps_long", "biceps_short", "shoulders_rear"],
                    "allSubKeys": ["back_lats", "back_mid", "biceps_long"],
                    "isComplex": false,
                    "proof": "Yukarıdan aşağıya yapılan dirsek çekişi omuz adduksiyonuyla kanat (latissimus) genişliğini ve orta sırt kontrolünü çalıştırır."
          },
          "rb_seated_row": {
                    "primary": "Orta Sırt, Kanat (Latissimus)",
                    "secondary": "Pazı (Biceps), Arka Omuz, Üst Trapez",
                    "subKey": "back_mid",
                    "primarySubKeys": ["back_mid", "back_lats"],
                    "secondarySubKeys": ["biceps_long", "shoulders_rear", "traps"],
                    "allSubKeys": ["back_mid", "back_lats", "shoulders_rear"],
                    "isComplex": false,
                    "proof": "Yatay çekiş açısıyla kürek kemiklerini geriye toplamak orta sırt kalınlığını ve alt latissimus liflerini yüksek gerilim altında hedefler."
          },
          "rb_chest_press": {
                    "primary": "Orta Göğüs, Üst Göğüs",
                    "secondary": "Ön Omuz, Arka Kol Yan Baş",
                    "subKey": "chest_mid",
                    "primarySubKeys": ["chest_mid", "chest_upper"],
                    "secondarySubKeys": ["shoulders_front", "triceps_lateral"],
                    "allSubKeys": ["chest_mid", "chest_upper", "shoulders_front", "triceps_lateral"],
                    "isComplex": false,
                    "proof": "Artan bant direnciyle öne itiş yapmak göğüs liflerini tepe kasılma noktasında ekstra yüklerken ön omuz ve triceps sinerji sağlar."
          },
          "rb_bicep_curl": {
                    "primary": "Pazı (Kısa & Uzun Baş), Brachialis",
                    "secondary": "Ön Kol",
                    "subKey": "biceps_short",
                    "primarySubKeys": ["biceps_long", "biceps_short", "brachialis"],
                    "secondarySubKeys": [],
                    "allSubKeys": ["biceps_long", "biceps_short", "brachialis"],
                    "isComplex": false,
                    "proof": "Dirsekler sabitken bandı yukarı bükmek; tepe noktaya çıkıldıkça artan elastik dirençle pazının iki başını da tam kasılmaya zorlar."
          },
          "rb_triceps_pushdown": {
                    "primary": "Arka Kol (Yan, İç & Uzun Baş)",
                    "secondary": "Ön Kol",
                    "subKey": "triceps_lateral",
                    "primarySubKeys": ["triceps_lateral", "triceps_medial", "triceps_long"],
                    "secondarySubKeys": [],
                    "allSubKeys": ["triceps_lateral", "triceps_medial", "triceps_long"],
                    "isComplex": false,
                    "proof": "Üstten sabitlenen bandı dirseği açarak aşağı bastırmak arka kolun özellikle yan ve iç başlarında tam kilitlenme gerilimi üretir."
          },
          "rb_good_morning": {
                    "primary": "Arka Bacak (Menteşe), Ana Kalça",
                    "secondary": "Alt Bel, Derin İç Karın",
                    "subKey": "legs_ham_hinge",
                    "primarySubKeys": ["legs_ham_hinge", "legs_glutes_max"],
                    "secondarySubKeys": ["back_lower", "core_deep"],
                    "allSubKeys": ["legs_hamstrings", "legs_glutes", "legs_ham_hinge", "legs_glutes_max", "back_lower"],
                    "isComplex": false,
                    "proof": "Kalça menteşesi mekaniğiyle arka bacakları esnetip bant gerilimine karşı doğrulmak; posterior zincir (hamstring, glute, alt bel) kuvvetini artırır."
          }
};

        const STUDIO_SUB_REGIONS = {
            chest: [
                { key: 'chest_upper', name: 'Üst Göğüs' },
                { key: 'chest_mid', name: 'Orta Göğüs' },
                { key: 'chest_lower', name: 'Alt Göğüs' }
            ],
            shoulders: [
                { key: 'shoulders_front', name: 'Ön Omuz' },
                { key: 'shoulders_side', name: 'Yan Omuz' },
                { key: 'shoulders_rear', name: 'Arka Omuz' }
            ],
            back: [
                { key: 'back_lats', name: 'Kanat (Genişlik)' },
                { key: 'back_mid', name: 'Orta Sırt (Kalınlık)' }
            ],
            quads: [
                { key: 'legs_quad', name: 'Ön Bacak' }
            ],
            hamstrings: [
                { key: 'legs_hamstrings', name: 'Arka Bacak' }
            ],
            glutes: [
                { key: 'legs_glutes', name: 'Kalça' }
            ],
            triceps: [
                { key: 'triceps_long', name: 'Arka Kol (Uzun Kısım)' },
                { key: 'triceps_lateral', name: 'Arka Kol (Dış Kısım)' }
            ],
            biceps: [
                { key: 'biceps', name: 'Pazı & Ön Kol' }
            ],
            core: [
                { key: 'core_front', name: 'Ön Karın' },
                { key: 'core_obliques', name: 'Yan Karın' }
            ],
            calves: [
                { key: 'legs_calves', name: 'Baldır' }
            ]
        };

        const LIB_MAIN_MUSCLE_GROUPS = Object.freeze([
            { key: 'chest', label: 'Göğüs' },
            { key: 'back', label: 'Sırt' },
            { key: 'shoulders', label: 'Omuz' },
            { key: 'biceps', label: 'Pazı' },
            { key: 'triceps', label: 'Arka Kol' },
            { key: 'quads', label: 'Ön Bacak' },
            { key: 'hamstrings', label: 'Arka Bacak' },
            { key: 'glutes', label: 'Kalça' },
            { key: 'core', label: 'Karın' },
            { key: 'calves', label: 'Baldır' }
        ]);
        const LIB_MAIN_MUSCLE_KEY_SET = new Set(LIB_MAIN_MUSCLE_GROUPS.map(m => m.key));
        const LIB_MAIN_MUSCLE_LABELS = LIB_MAIN_MUSCLE_GROUPS.reduce((acc, m) => {
            acc[m.key] = m.label;
            return acc;
        }, {});

        function normalizeMainMuscleKey(key) {
            const raw = String(key || '').trim().toLowerCase();
            if (!raw) return null;
            if (raw === 'lats' || raw === 'traps' || raw === 'lower_back') return 'back';
            if (raw === 'forearms') return 'biceps';
            if (raw === 'calves_grip') return 'calves';
            return LIB_MAIN_MUSCLE_KEY_SET.has(raw) ? raw : null;
        }

        function normalizeMainMuscleList(arr) {
            if (!Array.isArray(arr)) return [];
            const out = [];
            arr.forEach(item => {
                const k = normalizeMainMuscleKey(item);
                if (k && !out.includes(k)) out.push(k);
            });
            return out;
        }

        function formatMainMusclesText(arr) {
            const keys = normalizeMainMuscleList(arr);
            return keys.map(k => LIB_MAIN_MUSCLE_LABELS[k] || k).join(', ');
        }

        function getSubKeyMainMuscle(subKey) {
            const sk = String(subKey || '').trim().toLowerCase();
            if (!sk) return null;
            if (sk.startsWith('chest')) return 'chest';
            if (sk.startsWith('back') || sk === 'traps') return 'back';
            if (sk.startsWith('shoulders')) return 'shoulders';
            if (sk.startsWith('biceps') || sk === 'brachialis') return 'biceps';
            if (sk.startsWith('triceps')) return 'triceps';
            if (sk.startsWith('legs_quad')) return 'quads';
            if (sk.startsWith('legs_ham')) return 'hamstrings';
            if (sk.startsWith('legs_glutes')) return 'glutes';
            if (sk.startsWith('core')) return 'core';
            if (sk.startsWith('calves') || sk === 'legs_calves') return 'calves';
            return null;
        }

        function getExerciseAnatomy(ex) {
            if (!ex) return { primary: 'Kas Grubu', secondary: '', subKey: '' };
            const id = ex.id || ex.exId;
            const dbEx = (typeof EXERCISES_DB !== 'undefined' && Array.isArray(EXERCISES_DB) && id)
                ? EXERCISES_DB.find(e => e && e.id === id)
                : null;
            const src = (ex && typeof ex === 'object' && ex.adminEditedAt > 0) ? ex : (dbEx || ex);
            const baseAnat = id ? EXERCISE_ANATOMY_MAP[id] : null;

            if (src && Number(src.adminEditedAt) > 0) {
                const pMain = normalizeMainMuscleList(src.primaryMuscles);
                const pSet = new Set(pMain);
                const sMain = normalizeMainMuscleList(src.secondaryMuscles).filter(k => !pSet.has(k));
                const sSet = new Set(sMain);
                const allExistingSubKeys = [];
                if (baseAnat) {
                    (Array.isArray(baseAnat.primarySubKeys) ? baseAnat.primarySubKeys : []).forEach(sk => {
                        if (sk && !allExistingSubKeys.includes(sk)) allExistingSubKeys.push(sk);
                    });
                    (Array.isArray(baseAnat.secondarySubKeys) ? baseAnat.secondarySubKeys : []).forEach(sk => {
                        if (sk && !allExistingSubKeys.includes(sk)) allExistingSubKeys.push(sk);
                    });
                }
                const keptPrimarySubKeys = allExistingSubKeys.filter(sk => pSet.has(getSubKeyMainMuscle(sk)));
                const keptPriSet = new Set(keptPrimarySubKeys);
                const keptSecondarySubKeys = allExistingSubKeys.filter(sk => !keptPriSet.has(sk) && sSet.has(getSubKeyMainMuscle(sk)));
                return Object.assign({}, baseAnat || {}, {
                    primary: formatMainMusclesText(pMain) || 'Kas Grubu',
                    secondary: formatMainMusclesText(sMain),
                    subKey: keptPrimarySubKeys[0] || pMain[0] || 'general',
                    primarySubKeys: keptPrimarySubKeys,
                    secondarySubKeys: keptSecondarySubKeys,
                    allSubKeys: keptPrimarySubKeys.slice()
                });
            }

            if (baseAnat) {
                return baseAnat;
            }
            const pNames = (ex.primaryMuscles || []).map(m => (typeof STUDIO_REGION_MAP !== 'undefined' && STUDIO_REGION_MAP[m]?.name) || LIB_MAIN_MUSCLE_LABELS[normalizeMainMuscleKey(m)] || m).join(', ');
            const sNames = (ex.secondaryMuscles || []).map(m => (typeof STUDIO_REGION_MAP !== 'undefined' && STUDIO_REGION_MAP[m]?.name) || LIB_MAIN_MUSCLE_LABELS[normalizeMainMuscleKey(m)] || m).join(', ');
            return {
                primary: pNames || ex.muscle || 'Kas Grubu',
                secondary: sNames || '',
                subKey: (ex.primaryMuscles && ex.primaryMuscles[0]) || 'general'
            };
        }

        function extractPrimarySubKeysFromExercises(exList) {
            if (!Array.isArray(exList) || exList.length === 0) return [];
            const keys = new Set();
            for (const rawEx of exList) {
                if (!rawEx) continue;
                const resolved = (typeof resolveCanonicalDbExercise === 'function') ? resolveCanonicalDbExercise(rawEx) : rawEx;
                const anat = (typeof getExerciseAnatomy === 'function') ? getExerciseAnatomy(resolved || rawEx) : null;
                if (anat && Array.isArray(anat.primarySubKeys)) {
                    anat.primarySubKeys.forEach(pk => { if (pk) keys.add(String(pk)); });
                } else if (anat && anat.subKey && anat.subKey !== 'general') {
                    keys.add(String(anat.subKey));
                }
            }
            return Array.from(keys);
        }

        function normalizeScheduleSlotSingleCopy(slot) {
            if (!slot || typeof slot !== 'object' || Array.isArray(slot)) return slot;
            const copy = Object.assign({}, slot);
            if (copy.customWorkout && typeof copy.customWorkout === 'object' && Array.isArray(copy.customWorkout.exercises)) {
                delete copy.exercises;
            }
            return copy;
        }

        function slimStaleCalendarDayEntry(dateStr, entry, refDayMs = Date.now()) {
            if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return entry;
            const clean = normalizeScheduleSlotSingleCopy(entry);
            if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || ''))) return clean;

            const refNum = Number(refDayMs) || Date.now();
            const refDt = new Date(refNum);
            const refIso = `${refDt.getFullYear()}-${String(refDt.getMonth() + 1).padStart(2, '0')}-${String(refDt.getDate()).padStart(2, '0')}`;
            const refNoonUtcMs = Date.parse(`${refIso}T12:00:00Z`);
            const dayNoonUtcMs = Date.parse(`${dateStr}T12:00:00Z`);
            const isOlderThan7d = Number.isFinite(refNoonUtcMs) && Number.isFinite(dayNoonUtcMs) && (refNoonUtcMs - dayNoonUtcMs) > (7 * 86400000);
            if (!isOlderThan7d) return clean;

            const hadHeavyPayload = Boolean(entry.customWorkout || entry.exercises);
            const rawExList = (entry.customWorkout && Array.isArray(entry.customWorkout.exercises))
                ? entry.customWorkout.exercises
                : (Array.isArray(entry.exercises) ? entry.exercises : []);
            const primarySubKeys = (Array.isArray(clean.primarySubKeys) && clean.primarySubKeys.length > 0)
                ? Array.from(new Set(clean.primarySubKeys.map(String).filter(Boolean)))
                : extractPrimarySubKeysFromExercises(rawExList);
            const prevTs = Number(clean.updatedAt || 0);

            const slim = {
                type: String(clean.type || (clean.rest ? 'rest' : 'custom_generated')),
                title: String(clean.title || (entry.customWorkout && entry.customWorkout.title) || (clean.rest ? 'Dinlenme' : 'Antrenman')),
                rest: Boolean(clean.rest),
                desc: String(clean.desc || ''),
                updatedAt: hadHeavyPayload
                    ? Math.max(refNum, prevTs + 1)
                    : (prevTs || refNum)
            };
            if (clean.id) slim.id = String(clean.id);
            if (Array.isArray(clean.extraCardioSessions) && clean.extraCardioSessions.length > 0) {
                slim.extraCardioSessions = clean.extraCardioSessions;
            }
            if (Array.isArray(primarySubKeys) && primarySubKeys.length > 0) {
                slim.primarySubKeys = primarySubKeys;
            }
            return slim;
        }

        function compactDateScheduleMap(dateSchedMap, refDayMs = Date.now()) {
            if (!dateSchedMap || typeof dateSchedMap !== 'object' || Array.isArray(dateSchedMap)) {
                return { map: {}, changed: false };
            }
            const out = {};
            let changed = false;
            for (const [dateStr, entry] of Object.entries(dateSchedMap)) {
                if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr) || !entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
                const compacted = slimStaleCalendarDayEntry(dateStr, entry, refDayMs);
                out[dateStr] = compacted;
                if (
                    !changed &&
                    (Boolean(entry.customWorkout) !== Boolean(compacted.customWorkout) ||
                        Boolean(entry.exercises) !== Boolean(compacted.exercises) ||
                        JSON.stringify(entry) !== JSON.stringify(compacted))
                ) {
                    changed = true;
                }
            }
            return { map: out, changed };
        }

        if (typeof window !== 'undefined') {
            window.extractPrimarySubKeysFromExercises = extractPrimarySubKeysFromExercises;
            window.normalizeScheduleSlotSingleCopy = normalizeScheduleSlotSingleCopy;
            window.slimStaleCalendarDayEntry = slimStaleCalendarDayEntry;
            window.compactDateScheduleMap = compactDateScheduleMap;
        }

        // CUSTOM ROUTINE BUILDER STATE
        let customRoutineState = {
            title: "Özel Çelik Programım",
            rest: 60,
            exercises: [] // Array of { exId, sets: 3, reps: '8-12', weight: '' }
        };

        let studioState = {
            mode: 'full_body', // 'full_body' or 'split'
            splitSubtype: 'push', // push, pull, legs, upper, arms, core
            currentInspectExId: null
        };


        // GLOBAL APP STATE
        let selectedSplits = ['full_body'];
        let selectedSplit = 'full_body';
        let selectedEquipments = ['dumbbell', 'bench', 'kettlebell', 'bodyweight'];
        let currentGeneratedWorkout = null;

        const ALL_EQUIPMENT_KEYS = ['dumbbell', 'bench', 'kettlebell', 'barbell', 'plate', 'pullup_bar', 'dips_bar', 'machine', 'mini_band', 'resistance_band', 'bodyweight'];
        const EQUIP_DISPLAY_ORDER = ['dumbbell', 'kettlebell', 'barbell', 'plate', 'machine', 'mini_band', 'resistance_band', 'bodyweight', 'bench', 'pullup_bar', 'dips_bar'];
        const EQUIPMENT_DISPLAY_NAMES = {
            dumbbell: 'Dambıl',
            bench: 'Sehpa',
            kettlebell: 'Kettlebell',
            barbell: 'Bar',
            plate: 'Plaka',
            pullup_bar: 'Barfiks Barı',
            dips_bar: 'Dips Barı',
            machine: 'Makine / Kablo',
            mini_band: 'Kısa Bant (Mini Band)',
            resistance_band: 'Uzun Direnç Bandı',
            bodyweight: 'Vücut Ağırlığı'
        };

        const BENCH_REQUIRED_EX_IDS = new Set([
            'db_bench_press',
            'db_incline_press',
            'db_overhead_press',
            'db_arnold_press',
            'db_russian_twist',
            'db_skullcrusher',
            'db_bulgarian_squat',
            'db_saw_row',
            'db_pullover',
            'db_incline_curl',
            'step_up_press',
            'db_lying_leg_curl',
            'bb_bench_press',
            'bb_incline_bench',
            'bb_overhead_press',
            'bb_hip_thrust',
            'bb_close_grip_bench',
            'bw_decline_pushup',
            'bw_incline_pushup',
            'bw_bench_dips',
            'db_triceps_kickback'
        ]);

        const PULLUP_BAR_REQUIRED_EX_IDS = new Set([
            'bw_pullup',
            'bw_chinup',
            'bw_inverted_row',
            'bw_hanging_knee_raise',
            'bw_hyperextension'
        ]);

        const DIPS_BAR_REQUIRED_EX_IDS = new Set([
            'bw_dips'
        ]);

        const PLATE_OVERRIDE_EX_IDS = new Set([
            'db_plate_squat_halo',
            'step_up_press',
            'half_kneeling_plate_press',
            'kneeling_plate_twist',
            'bear_crawl_pull_through'
        ]);
        if (typeof window !== 'undefined') {
            window.PLATE_ONLY_EX_IDS = PLATE_OVERRIDE_EX_IDS;
        }

        function sortRequiredEquipmentKeys(list) {
            const unique = [];
            (Array.isArray(list) ? list : []).forEach(k => {
                if (ALL_EQUIPMENT_KEYS.includes(k) && !unique.includes(k)) unique.push(k);
            });
            return unique.sort((a, b) => {
                const ia = EQUIP_DISPLAY_ORDER.indexOf(a);
                const ib = EQUIP_DISPLAY_ORDER.indexOf(b);
                return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
            });
        }

        function getExerciseRequiredEquipments(ex) {
            if (!ex) return [];
            const id = String(ex.id || '');
            if (Array.isArray(ex.requiredEquipments) && ex.requiredEquipments.length > 0) {
                const customReqs = sortRequiredEquipmentKeys(ex.requiredEquipments);
                if (customReqs.length > 0) return customReqs;
            }
            const reqs = [];
            if (PLATE_OVERRIDE_EX_IDS.has(id) || ex.equipment === 'plate') {
                reqs.push('plate');
            } else if (ex.equipment === 'barbell') {
                reqs.push('barbell', 'plate');
            } else if (ex.equipment && ALL_EQUIPMENT_KEYS.includes(ex.equipment)) {
                reqs.push(ex.equipment);
            }
            if (BENCH_REQUIRED_EX_IDS.has(id) && !reqs.includes('bench')) {
                reqs.push('bench');
            }
            if (PULLUP_BAR_REQUIRED_EX_IDS.has(id) && !reqs.includes('pullup_bar')) {
                reqs.push('pullup_bar');
            }
            if (DIPS_BAR_REQUIRED_EX_IDS.has(id) && !reqs.includes('dips_bar')) {
                reqs.push('dips_bar');
            }
            return sortRequiredEquipmentKeys(reqs);
        }
        window.getExerciseRequiredEquipments = getExerciseRequiredEquipments;

        function getExerciseEquipmentLabels(ex) {
            return getExerciseRequiredEquipments(ex).map(k => EQUIPMENT_DISPLAY_NAMES[k] || k);
        }
        window.getExerciseEquipmentLabels = getExerciseEquipmentLabels;

        function formatExerciseEquipmentText(ex) {
            return getExerciseEquipmentLabels(ex).join(' + ');
        }
        window.formatExerciseEquipmentText = formatExerciseEquipmentText;

        function isExerciseEquipmentAvailable(ex, allowedList = selectedEquipments) {
            if (!ex) return false;
            const reqs = getExerciseRequiredEquipments(ex);
            if (reqs.length === 0) return true;
            const list = Array.isArray(allowedList) ? allowedList : selectedEquipments;
            return reqs.every(r => list.includes(r));
        }
        window.isExerciseEquipmentAvailable = isExerciseEquipmentAvailable;

        function matchesExerciseEquipmentFilter(ex, filterKey) {
            if (!filterKey || filterKey === 'all') return true;
            if (!ex) return false;
            const reqs = getExerciseRequiredEquipments(ex);
            if (filterKey === 'plate') {
                return reqs.includes('plate') && !reqs.includes('barbell');
            }
            return reqs.includes(filterKey);
        }
        window.matchesExerciseEquipmentFilter = matchesExerciseEquipmentFilter;

        function getExerciseDifficultyLevel(exOrId) {
            const ex = (typeof exOrId === 'string' && typeof EXERCISES_DB !== 'undefined' && Array.isArray(EXERCISES_DB))
                ? (EXERCISES_DB.find(e => e.id === exOrId) || { id: exOrId })
                : (exOrId || {});
            const explicit = String(ex.difficulty || ex.level || '').toLowerCase().trim();
            if (explicit === 'beginner' || explicit === 'intermediate' || explicit === 'advanced') {
                return explicit;
            }
            const id = String(ex.id || '').toLowerCase();
            if (
                ex.isComplex === true ||
                /(snatch|clean|turkish_getup|pistol|burpee|windmill|gorilla_row|single_leg_rdl|bulgarian|dragon|handstand|thruster|bb_deadlift|bb_back_squat|bw_dips|bw_pullup|bw_diamond_pushup)/.test(id)
            ) {
                return 'advanced';
            }
            if (
                ex.equipment === 'machine' ||
                ex.equipment === 'resistance_band' ||
                ex.equipment === 'mini_band' ||
                /^(bw_air_squat|bw_classic_pushup|bw_incline_pushup|bw_hip_bridge|bw_plank|bw_superman_pull|bw_prone_y_raise|db_goblet_squat|db_biceps_curl|db_hammer_curl|db_lateral_raise|db_bench_press|db_chest_supported_row|db_triceps_kickback|db_calf_raise|cond_walking|cond_indoor_row)$/.test(id)
            ) {
                return 'beginner';
            }
            return 'intermediate';
        }
        window.getExerciseDifficultyLevel = getExerciseDifficultyLevel;

        function getExerciseFatigueLoad(exOrId) {
            const ex = (typeof exOrId === 'string' && typeof EXERCISES_DB !== 'undefined' && Array.isArray(EXERCISES_DB))
                ? (EXERCISES_DB.find(e => e.id === exOrId) || { id: exOrId })
                : (exOrId || {});
            const id = String(ex.id || ex.exId || '').toLowerCase();
            if (
                ex.isComplex === true ||
                /(bb_deadlift|bb_back_squat|bb_bench_press|bb_incline_bench|bb_overhead|bb_bent_over_row|bb_pendlay_row|snatch|clean|thruster|turkish_getup|pistol|burpee|windmill|gorilla_row|single_leg_rdl|bulgarian|handstand|bw_dips|bw_pullup|bw_diamond_pushup|db_overhead_press|db_standing_overhead_press|db_arnold_press|kb_press|kb_swing|db_swing|db_manmaker|db_rdl)/.test(id)
            ) {
                return 'high';
            }
            if (
                ex.mechanic === 'isolation' ||
                ex.equipment === 'resistance_band' ||
                ex.equipment === 'mini_band' ||
                /^(bw_plank|bw_side_plank|bw_hollow_body|bw_hip_bridge|bw_incline_pushup|bw_prone_y_raise|mach_face_pull|db_lateral_raise|db_rear_delt_fly|db_biceps_curl|db_hammer_curl|db_triceps_kickback|db_calf_raise|mach_pec_deck|mach_cable_crossover|mach_leg_extension|mach_leg_curl)$/.test(id)
            ) {
                return 'low';
            }
            return 'medium';
        }
        window.getExerciseFatigueLoad = getExerciseFatigueLoad;

        function getRecentLoadRecoveryProfile(nowMs = null) {
            const refNow = (typeof nowMs === 'number' && Number.isFinite(nowMs))
                ? nowMs
                : ((typeof window !== 'undefined' && typeof window.__celikNowMs === 'function') ? window.__celikNowMs() : Date.now());
            const SEVEN_DAYS_MS = 7 * 24 * 3600 * 1000;
            const WINDOW_72H_MS = 72 * 3600 * 1000;
            const logs = (typeof getWorkoutLogs === 'function') ? (getWorkoutLogs() || []) : [];
            const strengthLogs = logs
                .filter(l => l && Array.isArray(l.exercises) && l.exercises.length > 0 && !l.isCardioOnly)
                .map(l => {
                    let ts = Number(l.timestamp);
                    if (!Number.isFinite(ts) || ts <= 0) {
                        ts = l.date ? new Date(String(l.date).slice(0, 10) + 'T12:00:00').getTime() : 0;
                    }
                    return { log: l, ts };
                })
                .filter(item => Number.isFinite(item.ts) && item.ts > 0 && item.ts <= refNow + 3600000)
                .sort((a, b) => b.ts - a.ts);

            if (strengthLogs.length === 0) {
                return { isFreshStart: true, hoursSinceLast: Infinity, softenMuscleGroups: new Set(), recentHighLoadIds: new Set(), reason: 'fresh_or_over_7d' };
            }

            const lastTs = strengthLogs[0].ts;
            const diffMs = Math.max(0, refNow - lastTs);
            const hoursSinceLast = Math.round((diffMs / 3600000) * 10) / 10;
            if (diffMs >= SEVEN_DAYS_MS) {
                return { isFreshStart: true, hoursSinceLast, softenMuscleGroups: new Set(), recentHighLoadIds: new Set(), reason: 'fresh_or_over_7d' };
            }

            const softenMuscleGroups = new Set();
            const recentHighLoadIds = new Set();
            const db = (typeof EXERCISES_DB !== 'undefined' && Array.isArray(EXERCISES_DB)) ? EXERCISES_DB : [];
            const mapKeyToGroup = (k) => {
                const s = String(k || '').toLowerCase();
                if (s.startsWith('chest')) return 'chest';
                if (s.startsWith('back') || s === 'traps') return 'back';
                if (s.startsWith('shoulder')) return 'shoulders';
                if (s === 'biceps' || s.startsWith('triceps') || s === 'forearms' || s === 'brachialis') return 'arms';
                if (s.startsWith('legs') || s === 'quads' || s === 'hamstrings' || s === 'glutes' || s === 'calves') return 'legs';
                if (s.startsWith('core') || s === 'abs' || s === 'obliques') return 'core';
                return '';
            };

            strengthLogs.slice(0, 2).forEach(({ log, ts }) => {
                if ((refNow - ts) > WINDOW_72H_MS) return;
                (log.exercises || []).forEach(exEntry => {
                    const dbEx = db.find(e => (exEntry.id && e.id === exEntry.id) || (exEntry.name && e.name === exEntry.name)) || exEntry;
                    if (getExerciseFatigueLoad(dbEx) === 'high') {
                        if (dbEx.id) recentHighLoadIds.add(dbEx.id);
                        const pMuscles = Array.isArray(dbEx.primaryMuscles) && dbEx.primaryMuscles.length > 0
                            ? dbEx.primaryMuscles
                            : (typeof getExercisePrimaryMuscleKeys === 'function' ? getExercisePrimaryMuscleKeys(dbEx) : []);
                        pMuscles.forEach(pm => {
                            const grp = mapKeyToGroup(pm);
                            if (grp) softenMuscleGroups.add(grp);
                        });
                    }
                });
            });

            return {
                isFreshStart: false,
                hoursSinceLast,
                softenMuscleGroups,
                recentHighLoadIds,
                reason: softenMuscleGroups.size > 0 ? 'recent_high_load_soften' : 'recent_moderate'
            };
        }
        window.getRecentLoadRecoveryProfile = getRecentLoadRecoveryProfile;

        function getActiveUserExperienceLevel(wishParsed = null) {
            if (wishParsed && (wishParsed.preferredLevel === 'beginner' || wishParsed.preferredLevel === 'intermediate' || wishParsed.preferredLevel === 'advanced')) {
                return wishParsed.preferredLevel;
            }
            return 'intermediate';
        }
        window.getActiveUserExperienceLevel = getActiveUserExperienceLevel;
        let activeWorkoutSession = null;
        if (typeof window !== 'undefined') {
            try {
                const _defineStateBridge = (prop, getter, setter) => {
                    const desc = Object.getOwnPropertyDescriptor(window, prop);
                    if (!desc || desc.configurable) {
                        Object.defineProperty(window, prop, { get: getter, set: setter, configurable: true, enumerable: true });
                    }
                };
                _defineStateBridge('selectedSplits', () => selectedSplits, v => { if (Array.isArray(v)) selectedSplits = v; });
                _defineStateBridge('selectedSplit', () => selectedSplit, v => { selectedSplit = v; });
                _defineStateBridge('selectedEquipments', () => selectedEquipments, v => { if (Array.isArray(v)) selectedEquipments = v; });
                _defineStateBridge('currentGeneratedWorkout', () => currentGeneratedWorkout, v => { currentGeneratedWorkout = v; });
                _defineStateBridge('activeWorkoutSession', () => activeWorkoutSession, v => { activeWorkoutSession = v; });
            } catch (e) {}
        }
        let activeWorkoutStartTime = null;
        let activeWorkoutIsPaused = false;
        let activeWorkoutPausedAt = null;
        let activeWorkoutTotalPausedMs = 0;
        let activeWorkoutSetsData = {};
        let workoutTimerInterval = null;
        let activeWorkoutViewMode = 'focus'; // 'focus' | 'list'
        let activeFocusExIndex = 0;
        let activeFocusSetIndex = null;
        let wakeLockSentinel = null;
        let isWakeLockEnabled = true;

        // REST TIMER STATE
        let timerInterval = null;
        let timerRemaining = 45;
        let isTimerRunning = false;

        // AUTH & ATHLETE SESSION
        let currentSession = null;
        let selectedNewAvatar = 'SP';
        let selectedAvatar = 'SP';
        let selectedTheme = 'gold';

        const THEMES = {
            gold: { gold: '#B45309', goldLight: '#9A3412', glow: 'rgba(180, 83, 9, 0.16)' },
            cyan: { gold: '#0369A1', goldLight: '#075985', glow: 'rgba(3, 105, 161, 0.16)' },
            green: { gold: '#15803D', goldLight: '#166534', glow: 'rgba(21, 128, 61, 0.16)' },
            red: { gold: '#BE123C', goldLight: '#9F1239', glow: 'rgba(190, 18, 60, 0.16)' },
            purple: { gold: '#7E22CE', goldLight: '#581C87', glow: 'rgba(126, 34, 206, 0.16)' }
        };

        // TAB SWITCHING & BOTTOM NAV CONTROL
        function switchTab(tabId) {
            let requestedStudio = false;
            if (tabId === 'studioTab') {
                tabId = 'activeWorkoutTab';
                requestedStudio = true;
            } else if (tabId === 'calendarTab') {
                tabId = 'activeWorkoutTab';
            }

            if (tabId !== 'generatorTab' && typeof window !== 'undefined' && window._activeAiCoachCancelToken && typeof cancelAiCoachRequest === 'function') {
                try { cancelAiCoachRequest(true); } catch (e) {}
            }

            document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
            document.querySelectorAll('.tab-content').forEach(c => {
                if (c.id !== tabId) {
                    c.querySelectorAll('video').forEach(v => {
                        try { v.pause(); } catch(e) {}
                    });
                }
                c.classList.remove('active');
            });

            const targetBtn = Array.from(document.querySelectorAll('.tab-btn')).find(b => b.getAttribute('onclick') && b.getAttribute('onclick').includes(tabId));
            if (targetBtn) targetBtn.classList.add('active');

            // Sync bottom navigation items
            document.querySelectorAll('.bottom-nav-item').forEach(item => {
                item.classList.toggle('active', item.dataset.tab === tabId);
            });

            // Sync Stitch header active section label
            const headerTabLabel = document.getElementById('headerActiveTabLabel');
            if (headerTabLabel) {
                const tabLabels = {
                    generatorTab: 'ÜRETİCİ',
                    activeWorkoutTab: 'ANTRENMAN',
                    libraryTab: 'KÜTÜPHANE',
                    historyTab: 'GEÇMİŞ',
                    analyticsTab: 'ANALİZ',
                    profileTab: 'PROFİL & AYARLAR'
                };
                headerTabLabel.textContent = tabLabels[tabId] || 'ANTRENMAN';
            }

            // Close more sheet if open
            closeMoreSheet();

            const targetContent = document.getElementById(tabId);
            if (targetContent) targetContent.classList.add('active');

            if (tabId === 'activeWorkoutTab') {
                if (typeof window !== 'undefined') window.isActiveWorkoutMinimized = false;
                renderActiveWorkout();
                if (activeWorkoutSession) {
                    requestWakeLock();
                } else if (requestedStudio) {
                    setTimeout(() => {
                        openStudioAccordion();
                    }, 120);
                }
                if (window.GarminTredictChief && typeof window.GarminTredictChief.syncGarminActivitiesSilent === 'function') {
                    try { window.GarminTredictChief.syncGarminActivitiesSilent(); } catch (e) {}
                }
            }

            if (tabId === 'generatorTab') {
                renderAiHybridHeroBanner();
                if (window.generatedWorkoutNeedsPreview !== true) {
                    const generatedOutput = document.getElementById('generatedWorkoutOutput');
                    if (generatedOutput) generatedOutput.innerHTML = '';
                    const heroBanner = document.getElementById('aiHybridHeroBanner');
                    if (heroBanner) heroBanner.style.display = '';
                }
            }
            if (typeof syncGeneratedWorkoutFullscreenClass === 'function') syncGeneratedWorkoutFullscreenClass();
            if (tabId === 'libraryTab') renderLibrary();
            if (tabId === 'historyTab') {
                renderHistory();
                if (window.GarminTredictChief && typeof window.GarminTredictChief.renderHistoryGarminSyncPanel === 'function') {
                    try { window.GarminTredictChief.renderHistoryGarminSyncPanel(); } catch (e) {}
                }
                if (window.GarminTredictChief && typeof window.GarminTredictChief.syncGarminActivitiesSilent === 'function') {
                    try { window.GarminTredictChief.syncGarminActivitiesSilent(); } catch (e) {}
                }
                if (typeof window.syncUserWorkoutLogsFromCloud === 'function' && typeof getActiveUserId === 'function') {
                    try {
                        const activeUid = getActiveUserId();
                        if (activeUid) window.syncUserWorkoutLogsFromCloud(activeUid, { throttleMs: 2500 });
                    } catch (e) {}
                }
            }
            if (tabId === 'analyticsTab') {
                renderAnalytics();
                if (window.GarminTredictChief && typeof window.GarminTredictChief.syncGarminActivitiesSilent === 'function') {
                    try { window.GarminTredictChief.syncGarminActivitiesSilent(); } catch (e) {}
                }
            }
            if (tabId === 'profileTab') updateProfileGeminiStatusUI();
            if (typeof refreshTopFitnessCardioScoreBars === 'function') refreshTopFitnessCardioScoreBars();

            if (!requestedStudio) {
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
        }

        // ==================== BOTTOM BAR & SHEET LOGIC ====================
        function toggleBottomBar() {
            showBottomBar();
        }

        function hideBottomBar() {
            showBottomBar();
        }

        function showBottomBar() {
            const w = document.getElementById('bottomNavWrapper');
            const pill = document.getElementById('bottomRestorePill');
            if (w) w.classList.remove('hidden');
            if (pill) pill.classList.remove('visible');
        }

        function openMoreSheet() {
            const overlay = document.getElementById('moreSheetOverlay');
            const sheet = document.getElementById('moreBottomSheet');
            if (overlay) overlay.classList.add('open');
            if (sheet) sheet.classList.add('open');
        }

        function closeMoreSheet() {
            const overlay = document.getElementById('moreSheetOverlay');
            const sheet = document.getElementById('moreBottomSheet');
            if (overlay) overlay.classList.remove('open');
            if (sheet) sheet.classList.remove('open');
        }


        const GEMINI_API_STORAGE_KEY = 'celik_kodu_gemini_api_key';

        const DAY_NAMES_TR = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
        const DAY_SHORT_TR = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];

        function escapeHTML(str) {
            if (!str) return '';
            return String(str)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#039;');
        }


        // ==================== AKADEMİK BİYOMEKANİK, VÜCUT AĞIRLIĞI & TUT (SÜRE) YÖNETİCİSİ ====================
        // Brad Schoenfeld, Ebben et al. (2011) & Oranchuk et al. (2019) Biyomekanik Modeli
        const ACADEMIC_BODYWEIGHT_RATIOS = {
            'bw_pushup': 0.65,
            'bw_decline_pushup': 0.74,
            'bw_diamond_pushup': 0.68,
            'push-up': 0.65,
            'şınav': 0.65,
            'bw_pullup': 0.95,
            'bw_chinup': 0.95,
            'bw_inverted_row': 0.60,
            'bw_dips': 0.90,
            'bw_bench_dips': 0.52,
            'barfiks': 0.95,
            'dips': 0.90,
            'bench dips': 0.52,
            'sehpada dips': 0.52,
            'bw_air_squat': 0.68,
            'bw_jump_squat': 0.75,
            'bw_sissy_squat': 0.70,
            'bw_glute_bridge': 0.40,
            'air squat': 0.68,
            'jump squat': 0.75,
            'glute bridge': 0.40,
            'bw_plank': 0.50,
            'bw_hollow_body': 0.55,
            'bw_hanging_knee_raise': 0.25,
            'plank': 0.50,
            'hollow body': 0.55,
            'default': 0.60
        };

        function _normMetricKey(str) {
            return String(str || '').replace(/[İIı]/g, 'i').toLowerCase().replace(/\u0307/g, '').trim();
        }

        function _findCanonicalDbExerciseRaw(ex) {
            if (!ex) return null;
            const idStr = typeof ex === 'string' ? ex : (ex.id || ex.exId || '');
            const nameStr = typeof ex === 'string' ? ex : (ex.name || '');
            const normId = _normMetricKey(idStr);
            const normName = _normMetricKey(nameStr);
            if (typeof EXERCISES_DB !== 'undefined' && Array.isArray(EXERCISES_DB)) {
                const byId = normId ? EXERCISES_DB.find(e => e && _normMetricKey(e.id) === normId) : null;
                if (byId) return byId;
                if (normName) {
                    const exactName = EXERCISES_DB.find(e => e && _normMetricKey(e.name) === normName);
                    if (exactName) return exactName;
                    const baseName = normName.replace(/\s*\([^)]*\)/g, '').trim();
                    if (baseName) {
                        const byPrefix = EXERCISES_DB.find(e => e && _normMetricKey(e.name).replace(/\s*\([^)]*\)/g, '').trim() === baseName);
                        if (byPrefix) return byPrefix;
                    }
                }
            }
            try {
                if (typeof INTER_SET_QUICK_PRESETS !== 'undefined' && Array.isArray(INTER_SET_QUICK_PRESETS)) {
                    const preset = INTER_SET_QUICK_PRESETS.find(p => (normId && _normMetricKey(p.id) === normId) || (normName && _normMetricKey(p.name) === normName));
                    if (preset) return preset;
                }
            } catch (e) {}
            return null;
        }

        function resolveCanonicalDbExercise(ex) {
            if (!ex) return null;
            const dbEx = _findCanonicalDbExerciseRaw(ex);
            if (typeof ex === 'string') {
                return dbEx ? { ...dbEx } : { id: ex, name: ex };
            }
            if (!dbEx) return ex;
            return {
                ...dbEx,
                ...ex,
                id: ex.id || dbEx.id,
                name: ex.name || dbEx.name,
                equipment: ex.equipment || dbEx.equipment,
                category: ex.category || dbEx.category,
                metricUnit: ex.metricUnit || dbEx.metricUnit,
                trackingType: ex.trackingType || dbEx.trackingType
            };
        }

        function isExerciseCardioMinutes(ex) {
            if (!ex) return false;
            const dbEx = _findCanonicalDbExerciseRaw(ex);
            const targets = [typeof ex === 'object' ? ex : { id: ex, name: ex }, dbEx].filter(Boolean);
            for (const t of targets) {
                const metricUnit = _normMetricKey(t.metricUnit);
                const trackingType = _normMetricKey(t.trackingType);
                if (metricUnit === 'min' || trackingType === 'cardio_min' || trackingType === 'minutes') return true;
            }
            for (const t of targets) {
                const id = _normMetricKey(t.id || t.exId);
                const name = _normMetricKey(t.name);
                if (id.startsWith('bw_')
                    || id.includes('farmers_walk')
                    || id.includes('walking_lunge')
                    || id.includes('high_knee')
                    || id.includes('jump_rope')
                    || id.includes('jumping_jack')
                    || name.includes('çiftçi yürüyüşü')
                    || name.includes('walking lunge')
                    || name.includes('yürüyüş lunge')
                    || name.includes('ip atlama')
                    || name.includes('yildiz siçrama')
                    || name.includes('yıldız sıçrama')) {
                    return false;
                }
            }
            for (const t of targets) {
                const id = _normMetricKey(t.id || t.exId);
                const name = _normMetricKey(t.name);

                if (/^cond_/.test(id)) return true;
                const cardioKeywords = ['indoor_row', 'indoor row', 'ergometre', 'kürek çekme', 'tempolu yürüyüş', 'doğa yürüyüşü', 'koşu bandı', 'treadmill', 'cardio_bike', 'bisiklet'];
                if (cardioKeywords.some(kw => id.includes(_normMetricKey(kw)) || name.includes(_normMetricKey(kw)))) return true;
                const isResistanceOrDyn = /(barbell|plate|plaka|dambil|dumbbell|kettlebell|kablo|cable|mach_|db_|bb_|kb_|mb_|rb_|mini.?band|resistance.?band|bant|monster|gorilla|pendlay|saw|renegade|inverted|bent|supported|farmers|lunge)/.test(`${id} ${name}`);
                if (!isResistanceOrDyn && /(^|\s)(kürek|koşu|yürüyüş|rowing|running|walking|cycling)(\s|\(|$)/.test(`${id} ${name}`)) {
                    return true;
                }
            }
            return false;
        }

        function isExerciseTimeBased(ex) {
            if (!ex) return false;
            if (isExerciseCardioMinutes(ex)) return false;
            const dbEx = _findCanonicalDbExerciseRaw(ex);
            const targets = [typeof ex === 'object' ? ex : { id: ex, name: ex }, dbEx].filter(Boolean);
            for (const t of targets) {
                const id = _normMetricKey(t.id || t.exId);
                const name = _normMetricKey(t.name);
                if (id.includes('plank_jack') || name.includes('plank jack') || name.includes('aç-kapa')) return false;
                if (/(pull_walkout|pass_through|pull_through)/.test(id) || /(dambıl geçiş|dambıl çekiş|pull-through|pass-through|walk-out)/.test(name)) return false;
            }
            const timeKeywords = ['plank', 'hollow', 'carry', 'farmers_walk', 'suitcase_carry', 'waiter', 'cross_body_carry', 'taşıma', 'çiftçi yürüyüşü', 'bavul', 'dead hang', 'wall sit', 'l-sit', 'izometrik'];
            for (const t of targets) {
                const id = _normMetricKey(t.id || t.exId);
                const name = _normMetricKey(t.name);
                if (timeKeywords.some(kw => id.includes(kw) || name.includes(kw))) return true;
                if (t.trackingType === 'time' || t.trackingType === 'duration' || t.isTimeBased === true) return true;
            }
            return false;
        }

        function getExerciseMetricMode(ex) {
            if (isExerciseCardioMinutes(ex)) return 'cardio_min';
            if (isExerciseTimeBased(ex)) return 'time_sec';
            return 'reps';
        }

        function isExerciseBodyweight(ex) {
            if (!ex) return false;
            const dbEx = _findCanonicalDbExerciseRaw(ex);
            const targets = [typeof ex === 'object' ? ex : { id: ex, name: ex }, dbEx].filter(Boolean);
            for (const t of targets) {
                if (t.equipment && t.equipment !== 'bodyweight') return false;
            }
            const bwKeywords = ['şınav', 'push-up', 'pushup', 'barfiks', 'pull-up', 'pullup', 'chin-up', 'chinup', 'dips', 'air squat', 'jump squat', 'glute bridge', 'hollow body', 'plank', 'burpee', 'mountain climber', 'hanging knee', 'barda dize', 'sissy squat'];
            for (const t of targets) {
                if (t.equipment === 'bodyweight' || t.trackingType === 'bodyweight' || t.isBodyweight === true) return true;
                if (Array.isArray(t.tags) && t.tags.includes('bodyweight')) return true;
                const id = _normMetricKey(t.id || t.exId);
                const name = _normMetricKey(t.name);
                if (id.startsWith('bw_')) return true;
                if (bwKeywords.some(kw => id.includes(kw) || name.includes(kw))) return true;
            }
            return false;
        }

        function getExerciseLibraryMode(ex) {
            if (!ex) return 'fitness';
            const dbEx = _findCanonicalDbExerciseRaw(ex);
            const directGroup = (typeof ex === 'object' && ex.libraryGroup) || (dbEx && dbEx.libraryGroup) || '';
            if (directGroup === 'fitness' || directGroup === 'functional' || directGroup === 'cardio') {
                return directGroup;
            }
            const id = String((typeof ex === 'object' ? (ex.id || ex.exId) : ex) || (dbEx && dbEx.id) || '');
            if (/^cond_/.test(id)) return 'cardio';
            if (isFunctionalFitnessExercise(ex)) return 'functional';
            return 'fitness';
        }

        function isFunctionalFitnessExercise(ex) {
            if (!ex) return false;
            const dbEx = _findCanonicalDbExerciseRaw(ex);
            const targets = [typeof ex === 'object' ? ex : { id: ex, name: ex }, dbEx].filter(Boolean);
            for (const t of targets) {
                if (t.libraryGroup === 'functional') return true;
                if (t.libraryGroup === 'fitness' || t.libraryGroup === 'cardio') return false;
            }
            return targets.some(t => Array.isArray(t.tags) && t.tags.includes('functional_fitness'));
        }

        function hasUserRecordedBodyweight() {
            try {
                if (typeof getScaleLogs === 'function') {
                    const scaleLogs = getScaleLogs();
                    if (Array.isArray(scaleLogs) && scaleLogs.some(s => s && parseFloat(s.weight) > 30)) {
                        return true;
                    }
                }
                const u = typeof getActiveUser === 'function' ? getActiveUser() : null;
                if (u && u.telemetry && parseFloat(u.telemetry.currentWeight) > 30) return true;
                if (u && parseFloat(u.bodyweight) > 30) return true;
            } catch(e) {}
            return false;
        }

        function getUserActiveBodyweightKg() {
            try {
                if (typeof getScaleLogs === 'function') {
                    const scaleLogs = getScaleLogs();
                    if (Array.isArray(scaleLogs) && scaleLogs.length > 0) {
                        const validScale = scaleLogs.find(s => s && parseFloat(s.weight) > 30);
                        if (validScale) return parseFloat(validScale.weight);
                    }
                }
                const u = typeof getActiveUser === 'function' ? getActiveUser() : null;
                if (u && u.telemetry && parseFloat(u.telemetry.currentWeight) > 30) {
                    return parseFloat(u.telemetry.currentWeight);
                }
                if (u && parseFloat(u.bodyweight) > 30) {
                    return parseFloat(u.bodyweight);
                }
            } catch(e) {}
            return 75; // Standart akademik referans vücut ağırlığı (kg)
        }

        function resolveDefaultExerciseSetTarget(ex, fallbackRepsSpec = '') {
            const mode = getExerciseMetricMode(ex);
            const dbEx = _findCanonicalDbExerciseRaw(ex);
            const specStr = String((ex && ex.targetReps) || (dbEx && dbEx.targetReps) || fallbackRepsSpec || '').trim();
            if (mode === 'cardio_min') {
                const rawMin = Number((ex && (ex.targetDurationMin || ex.targetMinutes)) || (dbEx && (dbEx.targetDurationMin || dbEx.targetMinutes)) || 0);
                if (rawMin > 0) return rawMin;
                if (specStr && !specStr.includes('-') && /^\d+\s*(dk|dak|min)?$/i.test(specStr)) {
                    const parsedMin = parseInt(specStr, 10);
                    if (parsedMin >= 3) return parsedMin;
                }
                return 20;
            }
            if (mode === 'time_sec') {
                const rawSec = Number((ex && (ex.targetDurationSec || ex.defaultVal)) || (dbEx && (dbEx.targetDurationSec || dbEx.defaultVal)) || 0);
                if (rawSec >= 10) return rawSec;
                if (specStr && /(\bsn\b|\bs\b|saniye|sec)/i.test(specStr)) {
                    const parsedSec = parseInt(specStr, 10);
                    if (parsedSec >= 10) return parsedSec;
                }
                return 30;
            }
            if (specStr) {
                const firstPart = specStr.split('-')[0].trim();
                const parsed = parseInt(firstPart, 10);
                if (!isNaN(parsed) && parsed > 0) return parsed;
            }
            return 10;
        }

        function _resolveAcademicBwRatio(ex) {
            const dbEx = _findCanonicalDbExerciseRaw(ex);
            const exId = _normMetricKey((ex && (ex.id || ex.exId)) || (dbEx && dbEx.id) || '');
            const exName = _normMetricKey((ex && ex.name) || (dbEx && dbEx.name) || '');
            let bwRatio = ACADEMIC_BODYWEIGHT_RATIOS['default'];
            for (const [k, ratio] of Object.entries(ACADEMIC_BODYWEIGHT_RATIOS)) {
                if (k === 'default') continue;
                if (exId.includes(k) || exName.includes(k)) {
                    bwRatio = ratio;
                    break;
                }
            }
            return bwRatio;
        }

        function computeSetEpleyE1RM(ex, weight, repsOrSecs) {
            const mode = getExerciseMetricMode(ex);
            const w = (weight !== '' && weight !== null && weight !== undefined && !isNaN(weight)) ? Math.max(0, parseFloat(weight)) : 0;
            const r = (repsOrSecs !== '' && repsOrSecs !== null && repsOrSecs !== undefined && !isNaN(repsOrSecs)) ? Math.max(0, parseFloat(repsOrSecs)) : 0;
            if (mode === 'cardio_min') return r;
            if (r <= 0 && w <= 0) return 0;

            const isBw = isExerciseBodyweight(ex);
            let effectiveLoad = w;
            if (isBw) {
                effectiveLoad = (getUserActiveBodyweightKg() * _resolveAcademicBwRatio(ex)) + w;
            } else if (effectiveLoad <= 0) {
                return r;
            }
            if (mode === 'time_sec') {
                const eqReps = r / 3.5;
                return effectiveLoad * (1 + eqReps / 30);
            }
            if (r <= 1) return effectiveLoad;
            return Math.round((effectiveLoad * (1 + r / 30)) * 100) / 100;
        }

        function pickSessionTopWorkingSet(ex, completedSets = []) {
            const list = Array.isArray(completedSets)
                ? completedSets.filter(s => s && (s.completed || (parseFloat(s.weight) || 0) > 0 || (parseInt(s.reps, 10) || 0) > 0))
                : [];
            if (list.length === 0) return null;
            const mode = getExerciseMetricMode(ex);
            if (mode === 'cardio_min') {
                return list.reduce((best, cur) => ((parseInt(cur.reps, 10) || 0) > (parseInt(best.reps, 10) || 0) ? cur : best), list[0]);
            }
            if (mode === 'time_sec') {
                return list.reduce((best, cur) => {
                    const cw = parseFloat(cur.weight) || 0;
                    const bw = parseFloat(best.weight) || 0;
                    if (cw > bw) return cur;
                    if (cw === bw && (parseInt(cur.reps, 10) || 0) > (parseInt(best.reps, 10) || 0)) return cur;
                    return best;
                }, list[0]);
            }
            return list.reduce((best, cur) => {
                const cw = parseFloat(cur.weight) || 0;
                const bw = parseFloat(best.weight) || 0;
                if (cw > bw) return cur;
                if (cw === bw && (parseInt(cur.reps, 10) || 0) > (parseInt(best.reps, 10) || 0)) return cur;
                return best;
            }, list[0]);
        }

        function pickBestPairedSet(ex, completedSets = []) {
            const list = Array.isArray(completedSets)
                ? completedSets.filter(s => s && (s.completed || (parseFloat(s.weight) || 0) > 0 || (parseInt(s.reps, 10) || 0) > 0))
                : [];
            if (list.length === 0) return null;
            const mode = getExerciseMetricMode(ex);
            if (mode === 'cardio_min') {
                return pickSessionTopWorkingSet(ex, list);
            }
            if (mode === 'time_sec') {
                const hasAddedLoad = list.some(s => (parseFloat(s.weight) || 0) > 0);
                if (!hasAddedLoad) {
                    return list.reduce((best, cur) => ((parseInt(cur.reps, 10) || 0) > (parseInt(best.reps, 10) || 0) ? cur : best), list[0]);
                }
            }
            return list.reduce((best, cur) => {
                const ce = computeSetEpleyE1RM(ex, cur.weight, cur.reps);
                const be = computeSetEpleyE1RM(ex, best.weight, best.reps);
                if (ce > be) return cur;
                if (ce === be) {
                    const cw = parseFloat(cur.weight) || 0;
                    const bw = parseFloat(best.weight) || 0;
                    if (cw > bw) return cur;
                    if (cw === bw && (parseInt(cur.reps, 10) || 0) > (parseInt(best.reps, 10) || 0)) return cur;
                }
                return best;
            }, list[0]);
        }

        function calculateExerciseSetVolume(ex, weight, repsOrSecs) {
            const mode = getExerciseMetricMode(ex);
            if (mode === 'cardio_min') return 0; // Kardiyo dakika kayıtları ağırlık tonajı olarak toplanmaz
            const isTime = mode === 'time_sec';
            const isBw = isExerciseBodyweight(ex);
            const userBw = getUserActiveBodyweightKg();
            const w = (weight !== '' && weight !== null && !isNaN(weight)) ? parseFloat(weight) : 0;
            const r = (repsOrSecs !== '' && repsOrSecs !== null && !isNaN(repsOrSecs)) ? parseFloat(repsOrSecs) : 0;
            if (r <= 0) return 0;

            let effectiveLoad = w;
            if (isBw) {
                const bwRatio = _resolveAcademicBwRatio(ex);
                effectiveLoad = (userBw * bwRatio) + w; // Güncel tartı kilosu oranı + ek yük
            }

            if (isTime) {
                // Akademik TUT & Dinamik Eşdeğerlik (Oranchuk 2019, Burd 2012):
                // 1 dinamik tekrar ortalama 3.5 sn TUT üretir.
                const eqReps = r / 3.5;
                return effectiveLoad * eqReps;
            }

            return effectiveLoad * r;
        }

        function formatSetWeightDisplay(isBw, weight) {
            if (isBw) {
                const numW = parseFloat(weight);
                if (!isNaN(numW) && numW > 0) {
                    return `BW +${numW}k`;
                }
                return 'BW';
            }
            if (weight !== '' && weight !== null && weight !== undefined && !isNaN(weight)) {
                return `${weight} kg`;
            }
            return '- kg';
        }

        function _resolveMetricModeFromArg(exOrModeOrIsTime) {
            if (exOrModeOrIsTime === true || exOrModeOrIsTime === 'time_sec') return 'time_sec';
            if (exOrModeOrIsTime === 'cardio_min') return 'cardio_min';
            if (exOrModeOrIsTime === false || exOrModeOrIsTime === null || exOrModeOrIsTime === undefined || exOrModeOrIsTime === 'reps') return 'reps';
            if (typeof exOrModeOrIsTime === 'object' || typeof exOrModeOrIsTime === 'string') {
                return getExerciseMetricMode(exOrModeOrIsTime);
            }
            return 'reps';
        }

        function formatSetMetricDisplay(exOrIsTime, reps) {
            const mode = _resolveMetricModeFromArg(exOrIsTime);
            if (mode === 'cardio_min') {
                const numMin = parseInt(reps, 10);
                return `${!isNaN(numMin) && numMin > 0 ? numMin : 20} dk`;
            }
            if (mode === 'time_sec') {
                const numSecs = parseInt(reps, 10);
                return `${!isNaN(numSecs) && numSecs > 0 ? numSecs : 30} sn`;
            }
            if (reps !== '' && reps !== null && reps !== undefined && !isNaN(reps)) {
                return `${reps} tk`;
            }
            return '- tk';
        }

        function formatPerformancePill(ex, weight, reps) {
            const mode = getExerciseMetricMode(ex);
            const isTime = mode === 'time_sec';
            const isCardio = mode === 'cardio_min';
            const isBw = isExerciseBodyweight(ex);
            const w = (weight !== '' && weight !== null && !isNaN(weight)) ? parseFloat(weight) : 0;
            const defaultMetric = isCardio ? 20 : (isTime ? 30 : 10);
            const r = (reps !== '' && reps !== null && !isNaN(reps) && parseInt(reps, 10) > 0) ? parseInt(reps, 10) : defaultMetric;

            if (isCardio) {
                return `${r}dk`;
            }
            let loadPart = '';
            if (isBw) {
                loadPart = w > 0 ? `BW(+${w}k)` : 'BW';
            } else {
                loadPart = `${w}kg`;
            }
            const metricPart = isTime ? `${r}sn` : `${r}tk`;
            return `${loadPart} × ${metricPart}`;
        }

        function rememberExerciseWeight(exId, exName, weightVal) {
            const probeEx = _findCanonicalDbExerciseRaw(exId || exName) || { id: exId, name: exName };
            if (isExerciseCardioMinutes(probeEx)) return;
            const parsedW = parseFloat(weightVal);
            if (isNaN(parsedW) || parsedW <= 0) return;
            const uid = typeof getActiveUserId === 'function' ? getActiveUserId() : 'default';
            const storageKey = `celik_kodu_last_weights_${uid}`;
            try {
                const map = JSON.parse(localStorage.getItem(storageKey) || '{}') || {};
                if (exId) map[exId] = parsedW;
                if (exName) map[String(exName).trim().toLowerCase()] = parsedW;
                localStorage.setItem(storageKey, JSON.stringify(map));

                const user = typeof getActiveUser === 'function' ? getActiveUser() : null;
                if (user) {
                    user.lastExerciseWeights = Object.assign({}, user.lastExerciseWeights || {}, map);
                }
                if (typeof window.scheduleUserStateCloudSync === 'function') {
                    window.scheduleUserStateCloudSync(uid, { deferUntilWorkoutEnd: true });
                }
            } catch (e) {}
        }

        function getExerciseRememberedWeight(ex) {
            if (!ex) return '';
            const exObj = resolveCanonicalDbExercise(ex);
            const mode = getExerciseMetricMode(exObj);
            if (mode === 'cardio_min') return '';

            // 1. Önce antrenman geçmişindeki son çalışma setlerinin en ağır yüküne bak (Helms Top-Set Kuralı)
            const perf = (exObj.id && getLastExercisePerformance(exObj.id)) || (exObj.name && getLastExercisePerformance(exObj.name));
            if (perf) {
                if (perf.lastWeight !== '' && perf.lastWeight !== null && perf.lastWeight !== undefined && !isNaN(perf.lastWeight) && Number(perf.lastWeight) > 0) {
                    return Number(perf.lastWeight);
                }
                if (perf.isBodyweight) {
                    return '';
                }
            }

            // 2. Hafızadaki hızlı son ağırlık önbelleğine bak
            const uid = typeof getActiveUserId === 'function' ? getActiveUserId() : 'default';
            try {
                const map = JSON.parse(localStorage.getItem(`celik_kodu_last_weights_${uid}`) || '{}') || {};
                if (exObj.id && map[exObj.id] > 0) return Number(map[exObj.id]);
                if (exObj.name) {
                    const normName = String(exObj.name).trim().toLowerCase();
                    if (map[normName] > 0) return Number(map[normName]);
                }
                const user = typeof getActiveUser === 'function' ? getActiveUser() : null;
                if (user && user.lastExerciseWeights) {
                    if (exObj.id && user.lastExerciseWeights[exObj.id] > 0) return Number(user.lastExerciseWeights[exObj.id]);
                    if (exObj.name) {
                        const normName = String(exObj.name).trim().toLowerCase();
                        if (user.lastExerciseWeights[normName] > 0) return Number(user.lastExerciseWeights[normName]);
                    }
                }
            } catch (e) {}

            return '';
        }

        function getLastExercisePerformance(exIdOrName) {
            if (!exIdOrName) return null;
            let history = [];
            try {
                if (typeof getWorkoutLogs === 'function') {
                    history = getWorkoutLogs() || [];
                } else {
                    const uid = getActiveUserId();
                    const raw = localStorage.getItem(`celik_kodu_history_${uid}`);
                    if (raw) history = JSON.parse(raw) || [];
                }
            } catch(e) {}

            const reqNormName = _normMetricKey(exIdOrName);
            const canonicalReq = _findCanonicalDbExerciseRaw(exIdOrName);

            for (const log of history) {
                if (!log) continue;
                const exList = log.detailedExercises || log.exercises;
                if (!exList || !Array.isArray(exList)) continue;
                const found = exList.find(e => {
                    if (!e) return false;
                    const idMatch = (e.id && (e.id === exIdOrName || (canonicalReq && e.id === canonicalReq.id))) || (e.name && _normMetricKey(e.name) === reqNormName);
                    if (!idMatch) return false;
                    return e.completedSetsCount > 0 || e.completedCount > 0 || (Array.isArray(e.sets) && e.sets.some(s => s && (s.completed || (parseFloat(s.weight) || 0) > 0)));
                });
                if (found && Array.isArray(found.sets)) {
                    const completedSets = found.sets.filter(s => s && (s.completed || (parseFloat(s.weight) || 0) > 0));
                    if (completedSets.length > 0) {
                        const mergedEx = resolveCanonicalDbExercise({ ...(canonicalReq || {}), ...found });
                        const mode = getExerciseMetricMode(mergedEx);
                        const isTime = mode === 'time_sec';
                        const isCardio = mode === 'cardio_min';
                        const isBw = isExerciseBodyweight(mergedEx);

                        const topWorkingSet = pickSessionTopWorkingSet(mergedEx, completedSets);
                        const bestPairedSet = pickBestPairedSet(mergedEx, completedSets) || topWorkingSet;
                        const topW = (topWorkingSet && topWorkingSet.weight !== '' && topWorkingSet.weight !== null && !isNaN(topWorkingSet.weight))
                            ? parseFloat(topWorkingSet.weight)
                            : 0;

                        const rememberedWeight = (!isCardio && topW > 0) ? topW : '';
                        const defaultMetric = isCardio ? 20 : (isTime ? 30 : 10);
                        const chosenReps = (topWorkingSet && parseInt(topWorkingSet.reps, 10) > 0)
                            ? parseInt(topWorkingSet.reps, 10)
                            : ((bestPairedSet && parseInt(bestPairedSet.reps, 10) > 0) ? parseInt(bestPairedSet.reps, 10) : defaultMetric);

                        return {
                            weight: isCardio ? '' : (rememberedWeight !== '' ? rememberedWeight : (isBw ? 0 : '')),
                            lastWeight: rememberedWeight,
                            reps: chosenReps,
                            topSet: topWorkingSet,
                            bestPairedSet: bestPairedSet,
                            metricMode: mode,
                            isCardioMinutes: isCardio,
                            isTimeBased: isTime,
                            isBodyweight: isBw,
                            dateFormatted: log.dateFormatted || log.date || 'Önceki seans'
                        };
                    }
                }
            }
            return null;
        }

        function normalizeExerciseTargetSpec(ex, fallbackSets = 3, fallbackReps = '8-12') {
            if (!ex) {
                return {
                    sets: Number(fallbackSets) || 3,
                    reps: String(fallbackReps || '8-12'),
                    metricMode: 'reps',
                    isCardioMinutes: false,
                    isTimeBased: false,
                    isBodyweight: false,
                    repsCorrected: false,
                    setsCorrected: false
                };
            }
            const exMode = getExerciseMetricMode(ex);
            const isCardio = exMode === 'cardio_min';
            const isTime = exMode === 'time_sec';
            const isBw = isExerciseBodyweight(ex);
            const rawSets = Number(ex.targetSets || ex.sets || fallbackSets) || 3;
            let sets = rawSets;
            let setsCorrected = false;
            const hasRawReps = ex.targetReps !== undefined && ex.targetReps !== null && String(ex.targetReps).trim() !== '';
            let reps = String(hasRawReps ? ex.targetReps : (ex.reps || fallbackReps || '8-12')).trim();
            let repsCorrected = false;

            if (isCardio) {
                const defMin = resolveDefaultExerciseSetTarget(ex, '') || 20;
                if (ex.targetSets !== undefined && Number(ex.targetSets) !== 1) {
                    setsCorrected = true;
                }
                sets = 1;
                const numM = parseFloat(reps);
                const hasMinUnit = /\b(dk|dak|min)\b/i.test(reps);
                const hasInvalidForCardio = /^\d+\s*[-–—]\s*\d+$/.test(reps) || /\b(sn|saniye|sec|tk|tekrar|rep)\b/i.test(reps);
                if (!reps || hasInvalidForCardio || !hasMinUnit || isNaN(numM) || numM < 3) {
                    reps = `${defMin} dk`;
                    repsCorrected = true;
                }
            } else if (isTime) {
                const defSec = resolveDefaultExerciseSetTarget(ex, '') || 30;
                const numS = parseFloat(reps);
                const hasSecUnit = /\b(sn|saniye|sec)\b/i.test(reps);
                const hasInvalidForTime = /\b(dk|dak|min|maks|max|tk|tekrar|rep)\b/i.test(reps) || /^\d+\s*[-–—]\s*\d+$/.test(reps);
                if (!reps || hasInvalidForTime) {
                    reps = `${defSec} sn`;
                    repsCorrected = true;
                } else if (!hasSecUnit) {
                    if (/^\d+(?:\.\d+)?$/.test(reps) && !isNaN(numS) && numS >= 15) {
                        reps = `${Math.round(numS)} sn`;
                    } else {
                        reps = `${defSec} sn`;
                    }
                    repsCorrected = true;
                }
            } else {
                if (/\b(sn|saniye|sec|dk|dak|min)\b/i.test(reps)) {
                    reps = (fallbackReps && !/\b(sn|saniye|sec|dk|dak|min)\b/i.test(String(fallbackReps))) ? String(fallbackReps) : '8-12';
                    repsCorrected = true;
                }
            }

            return {
                sets,
                reps,
                metricMode: exMode,
                isCardioMinutes: isCardio,
                isTimeBased: isTime,
                isBodyweight: isBw,
                repsCorrected,
                setsCorrected
            };
        }
        window.normalizeExerciseTargetSpec = normalizeExerciseTargetSpec;

        /** Hareketin kart/liste/önizleme gösterimi için kanonik set, hedef metin ve dinlenme bilgisi üretir. */
        function resolveExerciseDisplayTarget(ex, fallbackScheme = null) {
            const fbSets = (fallbackScheme && Number(fallbackScheme.sets)) || 3;
            const fbReps = (fallbackScheme && fallbackScheme.reps) || '8-12';
            const fbRest = (fallbackScheme && Number(fallbackScheme.rest)) || 60;
            const norm = normalizeExerciseTargetSpec(ex, fbSets, fbReps);
            const repsStr = String(norm.reps || fbReps || '8-12');
            const repsSuffix = /sn|dk|metre|tur|ad[ıi]m|tekrar/i.test(repsStr) ? '' : ' Tekrar';
            const rest = (ex && ex.customRest !== undefined && ex.customRest !== null) ? ex.customRest : fbRest;
            return {
                sets: norm.sets,
                reps: repsStr,
                repsLabel: `${repsStr}${repsSuffix}`,
                rest,
                metricMode: norm.metricMode,
                isTimeBased: norm.isTimeBased,
                isCardioMinutes: norm.isCardioMinutes,
                isBodyweight: norm.isBodyweight
            };
        }
        window.resolveExerciseDisplayTarget = resolveExerciseDisplayTarget;

        function recalculateWorkoutLogMetrics(rawLog) {
            if (!rawLog || typeof rawLog !== 'object' || !Array.isArray(rawLog.exercises)) {
                return { log: rawLog, changed: false, unitCorruptionFixed: false, bodyweightVolumeUpdated: false };
            }
            let changed = false;
            let unitCorruptionFixed = false;
            let bodyweightVolumeUpdated = false;
            let totalVolumeKg = 0;
            let totalRepsCompleted = 0;
            let totalIsometricSecsCompleted = 0;
            let totalSetsCompleted = 0;
            let hasExplicitSetArray = false;

            for (const ex of rawLog.exercises) {
                if (!ex || typeof ex !== 'object') continue;
                const canonicalEx = resolveCanonicalDbExercise(ex);
                const mode = getExerciseMetricMode(canonicalEx);
                const isCardio = mode === 'cardio_min';
                const isTime = mode === 'time_sec';
                const isBw = isExerciseBodyweight(canonicalEx);

                if (ex.metricMode !== mode) { ex.metricMode = mode; changed = true; }
                if (ex.isCardioMinutes !== isCardio) { ex.isCardioMinutes = isCardio; changed = true; }
                if (ex.isTimeBased !== isTime) { ex.isTimeBased = isTime; changed = true; }
                if (ex.isBodyweight !== isBw) { ex.isBodyweight = isBw; changed = true; }

                if (Array.isArray(ex.sets)) {
                    hasExplicitSetArray = true;
                    let exVol = 0;
                    let exCompletedSets = 0;
                    for (const st of ex.sets) {
                        if (!st || typeof st !== 'object') continue;
                        const isDone = st.completed !== false;
                        if (isCardio) {
                            if ((Number(st.weight) || 0) > 0 || (Number(st.volume) || 0) > 0) {
                                unitCorruptionFixed = true;
                                changed = true;
                            }
                            st.weight = 0;
                            st.volume = 0;
                            if (st.isCardioMinutes !== true) { st.isCardioMinutes = true; changed = true; }
                            if (st.isTimeBased !== false) { st.isTimeBased = false; changed = true; }
                            if (st.isBodyweight !== isBw) { st.isBodyweight = isBw; changed = true; }
                            if (isDone) {
                                exCompletedSets++;
                                totalSetsCompleted++;
                            }
                        } else if (isDone) {
                            exCompletedSets++;
                            totalSetsCompleted++;
                            const w = Math.max(0, Number(st.weight) || 0);
                            const r = Math.max(0, parseInt(st.reps, 10) || 0);
                            const prevStVol = Number(st.volume);
                            const setVol = Math.round(calculateExerciseSetVolume(canonicalEx, w, r) * 10) / 10;

                            if (!isNaN(prevStVol) && Math.abs(prevStVol - setVol) > 0.6) {
                                if (isBw && prevStVol > 0) {
                                    bodyweightVolumeUpdated = true;
                                    changed = true;
                                } else if (isBw && prevStVol === 0 && r > 0) {
                                    unitCorruptionFixed = true;
                                    changed = true;
                                } else if (!isBw) {
                                    unitCorruptionFixed = true;
                                    changed = true;
                                }
                            } else if ((st.volume === undefined || st.volume === null) && setVol > 0) {
                                if (isBw) bodyweightVolumeUpdated = true;
                                changed = true;
                            }

                            st.volume = setVol;
                            if (st.isBodyweight !== isBw) { st.isBodyweight = isBw; changed = true; }
                            if (st.isTimeBased !== isTime) { st.isTimeBased = isTime; changed = true; }
                            if (st.isCardioMinutes !== false) { st.isCardioMinutes = false; changed = true; }

                            exVol += setVol;
                            totalVolumeKg += setVol;
                            if (isTime) {
                                totalIsometricSecsCompleted += r;
                            } else {
                                totalRepsCompleted += r;
                            }
                        } else {
                            if ((Number(st.volume) || 0) !== 0) {
                                st.volume = 0;
                                changed = true;
                            }
                        }
                    }
                    const nextExVol = Math.round(exVol * 10) / 10;
                    const prevExVol = Number(ex.exerciseVolume);
                    if (isNaN(prevExVol) || Math.abs(prevExVol - nextExVol) > 0.6) {
                        ex.exerciseVolume = nextExVol;
                        changed = true;
                    }
                    if (ex.completedSetsCount !== exCompletedSets) {
                        ex.completedSetsCount = exCompletedSets;
                        changed = true;
                    }
                    if (isCardio) {
                        if ((Number(ex.maxWeight) || 0) > 0 || (Number(ex.weight) || 0) > 0) {
                            unitCorruptionFixed = true;
                            changed = true;
                        }
                        ex.maxWeight = 0;
                        if (ex.weight !== undefined) ex.weight = 0;
                    }
                } else {
                    if (isCardio) {
                        if ((Number(ex.exerciseVolume) || 0) > 0 || (Number(ex.maxWeight) || 0) > 0 || (Number(ex.weight) || 0) > 0) {
                            unitCorruptionFixed = true;
                            ex.exerciseVolume = 0;
                            ex.maxWeight = 0;
                            if (ex.weight !== undefined) ex.weight = 0;
                            changed = true;
                        }
                    } else if (Number(ex.exerciseVolume) > 0) {
                        totalVolumeKg += Number(ex.exerciseVolume);
                    }
                }
            }

            if (hasExplicitSetArray) {
                const nextTotalVol = Math.round(totalVolumeKg * 10) / 10;
                const prevTotalVol = Number(rawLog.totalVolumeKg);
                const prevReps = rawLog.totalRepsCompleted;
                const prevIso = rawLog.totalIsometricSecsCompleted;

                if (prevReps !== undefined && prevReps !== totalRepsCompleted) {
                    unitCorruptionFixed = true;
                    changed = true;
                }
                if (rawLog.totalRepsCompleted !== totalRepsCompleted) {
                    rawLog.totalRepsCompleted = totalRepsCompleted;
                    changed = true;
                }
                if (prevIso !== totalIsometricSecsCompleted) {
                    rawLog.totalIsometricSecsCompleted = totalIsometricSecsCompleted;
                    changed = true;
                }
                if (isNaN(prevTotalVol) || Math.round(prevTotalVol) !== Math.round(nextTotalVol)) {
                    if (!isNaN(prevTotalVol) && !bodyweightVolumeUpdated) {
                        unitCorruptionFixed = true;
                    }
                    rawLog.totalVolumeKg = nextTotalVol;
                    changed = true;
                }
                if (rawLog.totalSetsCompleted === undefined || rawLog.totalSetsCompleted === null) {
                    rawLog.totalSetsCompleted = totalSetsCompleted;
                    changed = true;
                }
            }

            return { log: rawLog, changed, unitCorruptionFixed, bodyweightVolumeUpdated };
        }
        window.recalculateWorkoutLogMetrics = recalculateWorkoutLogMetrics;

        // ==================== BİYOMEKANİK EGZERSİZ SÜRE MOTORU (161 HAREKET) ====================
        const EXERCISE_TIMING_OVERRIDES_STORAGE_KEY = 'celik_kodu_exercise_timing_overrides_v1';
        const DURATION_EXCLUDED_CARDIO_IDS = new Set(['cond_indoor_row', 'cond_walking', 'cond_running']);

        const EXERCISE_TIMING_GROUP_SPECS = [
            { ids: ['kb_turkish_getup'], group: 'Çok Aşamalı Kalkış', mode: 'reps', repSec: 15, sideMultiplier: 2, defaultReps: 12, setupSec: 10 },
            { ids: ['db_manmaker', 'bw_inchworm_to_pushup', 'db_renegade_pushup', 'db_bear_plank_pull_walkout'], group: '4 Fazlı Kompleks', mode: 'reps', repSec: 7.5, sideMultiplier: 1, defaultReps: 12, setupSec: 8 },
            { ids: ['db_clean_squat_press'], group: '3 Fazlı Kompleks', mode: 'reps', repSec: 6.5, sideMultiplier: 1, defaultReps: 12, setupSec: 8 },
            { ids: ['db_gorilla_row_to_clean', 'db_high_pull_cuban_rotation', 'db_pullover_to_halo', 'bear_crawl_pull_through'], group: '3 Fazlı Kompleks', mode: 'reps', repSec: 6.0, sideMultiplier: 1, defaultReps: 12, setupSec: 8 },
            { ids: ['db_lunge_to_curl_press', 'db_step_back_lunge_to_knee_drive', 'db_seesaw_lunge', 'db_rotational_lunge_chop'], group: '3 Fazlı Tek Taraflı Kompleks', mode: 'reps', repSec: 5.5, sideMultiplier: 2, defaultReps: 12, setupSec: 8 },
            { ids: ['bw_burpee'], group: '2 Fazlı Akış Kompleksi', mode: 'reps', repSec: 4.5, sideMultiplier: 1, defaultReps: 12, setupSec: 7 },
            { ids: ['db_floor_press_to_bridge', 'db_rdl_to_high_pull', 'db_swing_to_goblet_squat', 'db_clean_and_press', 'db_plate_squat_halo'], group: '2 Fazlı Akış Kompleksi', mode: 'reps', repSec: 5.0, sideMultiplier: 1, defaultReps: 12, setupSec: 7 },
            { ids: ['db_thruster', 'kb_thruster', 'bb_thruster', 'bb_landmine_squat_press'], group: 'Patlayıcı Hibrit İtiş', mode: 'reps', repSec: 4.2, sideMultiplier: 1, defaultReps: 12, setupSec: 10 },
            { ids: ['step_up_press', 'lunge_with_twist', 'half_kneeling_plate_chop'], group: 'Tek Taraflı Hibrit', mode: 'reps', repSec: 3.8, sideMultiplier: 2, defaultReps: 12, setupSec: 8 },
            { ids: ['bb_back_squat', 'bb_front_squat', 'bb_zercher_squat', 'bb_deadlift', 'bb_rdl'], group: 'Barbell Ağır Bileşik', mode: 'reps', repSec: 4.0, sideMultiplier: 1, defaultReps: 12, setupSec: 12 },
            { ids: ['bb_push_press', 'bb_hang_power_clean'], group: 'Barbell Ağır Bileşik', mode: 'reps', repSec: 3.5, sideMultiplier: 1, defaultReps: 12, setupSec: 12 },
            { ids: ['bb_hip_thrust', 'bb_bench_press', 'bb_incline_bench', 'bb_close_grip_bench', 'bb_overhead_press', 'bb_bent_over_row', 'bb_pendlay_row'], group: 'Barbell Ağır Bileşik', mode: 'reps', repSec: 3.8, sideMultiplier: 1, defaultReps: 12, setupSec: 12 },
            { ids: ['db_bench_press', 'db_incline_press', 'db_floor_press', 'db_overhead_press', 'db_standing_overhead_press'], group: 'Dambıl/KB Bileşik', mode: 'reps', repSec: 3.5, sideMultiplier: 1, defaultReps: 12, setupSec: 10 },
            { ids: ['db_arnold_press', 'db_front_squat', 'db_rdl'], group: 'Dambıl/KB Bileşik', mode: 'reps', repSec: 3.8, sideMultiplier: 1, defaultReps: 12, setupSec: 9 },
            { ids: ['db_glute_bridge_chest_press', 'db_push_press', 'db_goblet_squat', 'kb_goblet_squat', 'db_chest_supported_row', 'db_pullover'], group: 'Dambıl/KB Bileşik', mode: 'reps', repSec: 3.5, sideMultiplier: 1, defaultReps: 12, setupSec: 9 },
            { ids: ['mach_lat_pulldown', 'mach_cable_row', 'mach_leg_press', 'mach_decline_cable_press', 'mach_decline_chest_press'], group: 'Makine/Kablo Bileşik', mode: 'reps', repSec: 3.5, sideMultiplier: 1, defaultReps: 12, setupSec: 8 },
            { ids: ['bw_pullup', 'bw_chinup', 'bw_dips', 'bw_hyperextension'], group: 'Vücut Ağırlığı Bileşik', mode: 'reps', repSec: 3.5, sideMultiplier: 1, defaultReps: 12, setupSec: 6 },
            { ids: ['bw_pushup', 'bw_decline_pushup', 'bw_air_squat'], group: 'Vücut Ağırlığı Bileşik', mode: 'reps', repSec: 2.8, sideMultiplier: 1, defaultReps: 12, setupSec: 6 },
            { ids: ['bw_inverted_row', 'bw_diamond_pushup', 'bw_bench_dips', 'bw_glute_bridge'], group: 'Vücut Ağırlığı Bileşik', mode: 'reps', repSec: 3.2, sideMultiplier: 1, defaultReps: 12, setupSec: 6 },
            { ids: ['rb_lat_pulldown', 'rb_seated_row', 'rb_chest_press', 'rb_good_morning', 'mb_banded_squat', 'mb_glute_bridge_abduction'], group: 'Bant Bileşik', mode: 'reps', repSec: 3.2, sideMultiplier: 1, defaultReps: 12, setupSec: 7 },
            { ids: ['db_bulgarian_squat', 'db_single_leg_rdl'], group: 'Tek Taraflı Bacak', mode: 'reps', repSec: 3.8, sideMultiplier: 2, defaultReps: 12, setupSec: 12 },
            { ids: ['db_reverse_lunge', 'db_walking_lunge'], group: 'Tek Taraflı Bacak', mode: 'reps', repSec: 3.5, sideMultiplier: 2, defaultReps: 12, setupSec: 12 },
            { ids: ['kb_windmill'], group: 'Tek Taraflı Üst/KB', mode: 'reps', repSec: 4.5, sideMultiplier: 2, defaultReps: 12, setupSec: 10 },
            { ids: ['db_saw_row'], group: 'Tek Taraflı Üst/KB', mode: 'reps', repSec: 3.0, sideMultiplier: 2, defaultReps: 12, setupSec: 10 },
            { ids: ['db_snatch'], group: 'Tek Taraflı Üst/KB', mode: 'reps', repSec: 2.8, sideMultiplier: 2, defaultReps: 12, setupSec: 13 },
            { ids: ['kb_clean'], group: 'Tek Taraflı Üst/KB', mode: 'reps', repSec: 2.8, sideMultiplier: 2, defaultReps: 12, setupSec: 12 },
            { ids: ['kb_half_snatch'], group: 'Tek Taraflı Üst/KB', mode: 'reps', repSec: 3.5, sideMultiplier: 2, defaultReps: 12, setupSec: 10 },
            { ids: ['kb_press', 'mach_cable_woodchopper'], group: 'Tek Taraflı Üst/KB', mode: 'reps', repSec: 3.2, sideMultiplier: 2, defaultReps: 12, setupSec: 10 },
            { ids: ['db_single_arm_rear_delt_row', 'db_quadruped_external_rotation', 'mach_single_arm_decline_cable_fly', 'mb_clamshell', 'mb_external_rotation', 'bw_cross_body_crunch', 'db_single_arm_straight_leg_toe_touch', 'db_cross_toe_touch'], group: 'Tek Taraflı İzolasyon/Core', mode: 'reps', repSec: 2.6, sideMultiplier: 2, defaultReps: 12, setupSec: 8 },
            { ids: ['kb_gorilla_row'], group: 'Sıralı Sağ-Sol Çekiş', mode: 'reps', repSec: 2.5, sideMultiplier: 1.5, defaultReps: 12, setupSec: 8 },
            { ids: ['db_renegade_row', 'db_rotational_gorilla_row', 'db_plank_pass_through'], group: 'Sıralı Sağ-Sol Çekiş', mode: 'reps', repSec: 3.5, sideMultiplier: 1.5, defaultReps: 12, setupSec: 8 },
            { ids: ['kb_halo'], group: 'Üst Vücut İzolasyon', mode: 'reps', repSec: 3.0, sideMultiplier: 2, defaultReps: 12, setupSec: 6 },
            { ids: ['db_incline_curl'], group: 'Üst Vücut İzolasyon', mode: 'reps', repSec: 3.0, sideMultiplier: 1, defaultReps: 12, setupSec: 6 },
            { ids: ['db_dumbbell_shrug_burnout'], group: 'Üst Vücut İzolasyon', mode: 'reps', repSec: 2.0, sideMultiplier: 1, defaultReps: 12, setupSec: 6 },
            { ids: ['db_lateral_raise', 'db_triceps_overhead', 'db_skullcrusher', 'db_hammer_curl', 'bb_biceps_curl', 'mach_face_pull', 'mach_cable_crossover', 'mach_pec_deck', 'mach_triceps_pushdown', 'mach_cable_biceps', 'mach_cable_lateral', 'mach_straight_arm_pulldown', 'kneeling_plate_front_raise', 'db_rear_delt_fly', 'rb_pull_apart', 'rb_bicep_curl', 'rb_triceps_pushdown'], group: 'Üst Vücut İzolasyon', mode: 'reps', repSec: 2.7, sideMultiplier: 1, defaultReps: 12, setupSec: 6 },
            { ids: ['bw_sissy_squat', 'db_lying_leg_curl'], group: 'Alt Vücut İzolasyon', mode: 'reps', repSec: 3.2, sideMultiplier: 1, defaultReps: 12, setupSec: 6 },
            { ids: ['mach_calf_raise', 'db_standing_calf_raise'], group: 'Alt Vücut İzolasyon', mode: 'reps', repSec: 2.4, sideMultiplier: 1, defaultReps: 12, setupSec: 6 },
            { ids: ['mach_leg_extension', 'mach_leg_curl', 'mb_monster_walk'], group: 'Alt Vücut İzolasyon', mode: 'reps', repSec: 2.8, sideMultiplier: 1, defaultReps: 12, setupSec: 6 },
            { ids: ['db_russian_twist'], group: 'Dinamik Core', mode: 'reps', repSec: 2.5, sideMultiplier: 1, defaultReps: 12, setupSec: 10 },
            { ids: ['bw_dead_bug', 'db_dead_bug', 'db_alternating_twist_situp', 'bw_hanging_knee_raise'], group: 'Dinamik Core', mode: 'reps', repSec: 3.0, sideMultiplier: 1, defaultReps: 12, setupSec: 5 },
            { ids: ['bw_bicycle_crunch', 'bw_heel_touches'], group: 'Dinamik Core', mode: 'reps', repSec: 2.0, sideMultiplier: 1, defaultReps: 12, setupSec: 5 },
            { ids: ['bw_reverse_crunch', 'bw_crunch', 'bw_v_up', 'bw_knee_touch_crunch', 'bw_tuck_crunch', 'bw_seated_leg_overs', 'bw_seated_oblique_knee_tucks', 'db_toe_touch_crunch', 'db_jackknife_toe_reach'], group: 'Dinamik Core', mode: 'reps', repSec: 2.5, sideMultiplier: 1, defaultReps: 12, setupSec: 5 },
            { ids: ['db_swing'], group: 'Balistik / Patlayıcı', mode: 'reps', repSec: 2.0, sideMultiplier: 1, defaultReps: 12, setupSec: 6 },
            { ids: ['kb_swing'], group: 'Balistik / Patlayıcı', mode: 'reps', repSec: 3.0, sideMultiplier: 1, defaultReps: 12, setupSec: 6 },
            { ids: ['bw_jump_squat'], group: 'Balistik / Patlayıcı', mode: 'reps', repSec: 2.2, sideMultiplier: 1, defaultReps: 12, setupSec: 6 },
            { ids: ['bw_squat_thrust'], group: 'Balistik / Patlayıcı', mode: 'reps', repSec: 2.8, sideMultiplier: 1, defaultReps: 12, setupSec: 6 },
            { ids: ['bw_skater_jumps', 'bw_lateral_shuffle'], group: 'Hızlı Kondisyon', mode: 'reps', repSec: 2.0, sideMultiplier: 1, defaultReps: 12, setupSec: 4 },
            { ids: ['bw_high_knees', 'bw_jump_rope'], group: 'Hızlı Kondisyon', mode: 'reps', repSec: 1.2, sideMultiplier: 1, defaultReps: 12, setupSec: 4 },
            { ids: ['bw_mountain_climber', 'bw_jumping_jack', 'bw_plank_jacks'], group: 'Hızlı Kondisyon', mode: 'reps', repSec: 1.5, sideMultiplier: 1, defaultReps: 12, setupSec: 4 },
            { ids: ['bw_plank'], group: 'Süreli / Taşıma', mode: 'time_sec', repSec: 1, sideMultiplier: 1, defaultReps: 45, setupSec: 5 },
            { ids: ['bw_hollow_body'], group: 'Süreli / Taşıma', mode: 'time_sec', repSec: 1, sideMultiplier: 1, defaultReps: 30, setupSec: 5 },
            { ids: ['db_farmers_walk'], group: 'Süreli / Taşıma', mode: 'time_sec', repSec: 1, sideMultiplier: 1, defaultReps: 40, setupSec: 8 },
            { ids: ['bw_side_plank', 'db_suitcase_carry', 'waiters_carry'], group: 'Süreli / Taşıma', mode: 'time_sec', repSec: 1, sideMultiplier: 2, defaultReps: 30, setupSec: 8 },
            { ids: ['cross_body_carry'], group: 'Süreli / Taşıma', mode: 'time_sec', repSec: 1, sideMultiplier: 2, defaultReps: 30, setupSec: 10 }
        ];

        const EXERCISE_TIMING_LOOKUP_MAP = (() => {
            const map = {};
            EXERCISE_TIMING_GROUP_SPECS.forEach(spec => {
                spec.ids.forEach(id => {
                    map[id] = {
                        id,
                        group: spec.group,
                        mode: spec.mode,
                        repSec: spec.repSec,
                        sideMultiplier: spec.sideMultiplier,
                        defaultReps: spec.defaultReps,
                        setupSec: spec.setupSec,
                        excludedFromDurationCalc: false
                    };
                });
            });
            return map;
        })();

        function getDefaultExerciseTimingSpec(exOrId) {
            const exObj = (exOrId && typeof exOrId === 'object') ? resolveCanonicalDbExercise(exOrId) : resolveCanonicalDbExercise(String(exOrId || ''));
            const exId = (exObj && exObj.id) ? exObj.id : String(typeof exOrId === 'string' ? exOrId : (exOrId && exOrId.id) || '');
            if (DURATION_EXCLUDED_CARDIO_IDS.has(exId)) {
                return {
                    id: exId,
                    group: 'Açık Kardiyo (Süre Dışı)',
                    mode: 'cardio_min',
                    repSec: 60,
                    sideMultiplier: 1,
                    defaultReps: 20,
                    setupSec: 0,
                    excludedFromDurationCalc: true
                };
            }
            if (exId && EXERCISE_TIMING_LOOKUP_MAP[exId]) {
                return Object.assign({}, EXERCISE_TIMING_LOOKUP_MAP[exId]);
            }
            const metricMode = getExerciseMetricMode(exObj || { id: exId });
            if (metricMode === 'cardio_min') {
                return {
                    id: exId,
                    group: 'Açık Kardiyo (Süre Dışı)',
                    mode: 'cardio_min',
                    repSec: 60,
                    sideMultiplier: 1,
                    defaultReps: 20,
                    setupSec: 0,
                    excludedFromDurationCalc: true
                };
            }
            if (metricMode === 'time_sec') {
                const isUni = /side|suitcase|waiter|cross_body|tek/i.test(exId + ' ' + ((exObj && exObj.name) || ''));
                return {
                    id: exId,
                    group: 'Süreli / Taşıma',
                    mode: 'time_sec',
                    repSec: 1,
                    sideMultiplier: isUni ? 2 : 1,
                    defaultReps: 30,
                    setupSec: 8,
                    excludedFromDurationCalc: false
                };
            }
            const eq = (exObj && exObj.equipment) || '';
            const isComp = Boolean(exObj && exObj.isComplex);
            const isCompound = Boolean(exObj && exObj.mechanic === 'compound');
            return {
                id: exId,
                group: isComp ? 'Kompleks' : (isCompound ? 'Bileşik' : 'İzolasyon'),
                mode: 'reps',
                repSec: isComp ? 5.0 : (isCompound ? 3.5 : 2.7),
                sideMultiplier: 1,
                defaultReps: 12,
                setupSec: eq === 'barbell' ? 12 : (isCompound ? 9 : 6),
                excludedFromDurationCalc: false
            };
        }
        window.getDefaultExerciseTimingSpec = getDefaultExerciseTimingSpec;

        function getUserExerciseTimingOverrides() {
            try {
                const raw = localStorage.getItem(EXERCISE_TIMING_OVERRIDES_STORAGE_KEY);
                const parsed = raw ? JSON.parse(raw) : {};
                return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
            } catch (e) {
                return {};
            }
        }
        window.getUserExerciseTimingOverrides = getUserExerciseTimingOverrides;

        function setUserExerciseTimingOverride(exId, patch) {
            const cleanId = String(exId || '').trim();
            if (!cleanId || !patch || typeof patch !== 'object') return false;
            const overrides = getUserExerciseTimingOverrides();
            const cur = Object.assign({}, overrides[cleanId] || {});
            ['repSec', 'defaultReps', 'sideMultiplier', 'setupSec'].forEach(k => {
                if (patch[k] !== undefined && patch[k] !== null && patch[k] !== '') {
                    const num = Number(patch[k]);
                    if (Number.isFinite(num) && num >= 0) {
                        cur[k] = k === 'repSec' || k === 'sideMultiplier' ? Math.round(num * 10) / 10 : Math.round(num);
                    }
                }
            });
            overrides[cleanId] = cur;
            try {
                localStorage.setItem(EXERCISE_TIMING_OVERRIDES_STORAGE_KEY, JSON.stringify(overrides));
                return true;
            } catch (e) {
                return false;
            }
        }
        window.setUserExerciseTimingOverride = setUserExerciseTimingOverride;

        function resetUserExerciseTimingOverrides(exId = null) {
            if (!exId) {
                try { localStorage.removeItem(EXERCISE_TIMING_OVERRIDES_STORAGE_KEY); } catch (e) {}
                return true;
            }
            const overrides = getUserExerciseTimingOverrides();
            delete overrides[String(exId)];
            try {
                localStorage.setItem(EXERCISE_TIMING_OVERRIDES_STORAGE_KEY, JSON.stringify(overrides));
                return true;
            } catch (e) {
                return false;
            }
        }
        window.resetUserExerciseTimingOverrides = resetUserExerciseTimingOverrides;

        function getExerciseBiomechTimingProfile(exOrId) {
            const base = getDefaultExerciseTimingSpec(exOrId);
            const overrides = getUserExerciseTimingOverrides();
            const ed = (base.id && overrides[base.id]) ? overrides[base.id] : {};
            const repSec = (ed.repSec !== undefined && Number(ed.repSec) > 0) ? Number(ed.repSec) : base.repSec;
            const defaultReps = (ed.defaultReps !== undefined && Number(ed.defaultReps) >= 1) ? Number(ed.defaultReps) : base.defaultReps;
            const sideMultiplier = (ed.sideMultiplier !== undefined && Number(ed.sideMultiplier) >= 1) ? Number(ed.sideMultiplier) : base.sideMultiplier;
            const setupSec = (ed.setupSec !== undefined && Number(ed.setupSec) >= 0) ? Number(ed.setupSec) : base.setupSec;
            const isModified = Boolean(
                ed.repSec !== undefined && Number(ed.repSec) !== base.repSec ||
                ed.defaultReps !== undefined && Number(ed.defaultReps) !== base.defaultReps ||
                ed.sideMultiplier !== undefined && Number(ed.sideMultiplier) !== base.sideMultiplier ||
                ed.setupSec !== undefined && Number(ed.setupSec) !== base.setupSec
            );
            const oneSetActiveSec = base.excludedFromDurationCalc
                ? 0
                : Math.round(repSec * defaultReps * sideMultiplier);
            const oneSetTotalSec = base.excludedFromDurationCalc
                ? 0
                : oneSetActiveSec + Math.round(setupSec);
            return Object.assign({}, base, {
                repSec,
                defaultReps,
                sideMultiplier,
                setupSec,
                isModified,
                oneSetActiveSec,
                oneSetTotalSec
            });
        }
        window.getExerciseBiomechTimingProfile = getExerciseBiomechTimingProfile;

        function parseTargetRepsCount(repsSpec, fallbackDefaultReps = 12) {
            if (typeof repsSpec === 'number' && Number.isFinite(repsSpec) && repsSpec > 0) {
                return repsSpec;
            }
            const str = String(repsSpec || '').trim();
            if (!str) return Number(fallbackDefaultReps) || 12;
            const rangeMatch = str.match(/(\d+(?:\.\d+)?)\s*[-–—]\s*(\d+(?:\.\d+)?)/);
            if (rangeMatch) {
                const lo = parseFloat(rangeMatch[1]);
                const hi = parseFloat(rangeMatch[2]);
                const fb = Number(fallbackDefaultReps) || 12;
                if (fb >= lo && fb <= hi) return fb;
                return Math.round(((lo + hi) / 2) * 10) / 10;
            }
            const singleMatch = str.match(/(\d+(?:\.\d+)?)/);
            if (singleMatch) return parseFloat(singleMatch[1]);
            return Number(fallbackDefaultReps) || 12;
        }
        window.parseTargetRepsCount = parseTargetRepsCount;

        function estimateSingleExerciseSetWorkSec(ex, repsSpec = null) {
            if (!ex) return 0;
            const profile = getExerciseBiomechTimingProfile(ex);
            if (profile.excludedFromDurationCalc || profile.mode === 'cardio_min') return 0;
            const rawReps = (repsSpec !== null && repsSpec !== undefined)
                ? repsSpec
                : (ex.targetReps !== undefined ? ex.targetReps : ex.reps);
            const effectiveTarget = parseTargetRepsCount(rawReps, profile.defaultReps);
            if (profile.mode === 'time_sec') {
                return Math.round(effectiveTarget * profile.sideMultiplier) + Math.round(profile.setupSec);
            }
            return Math.round(profile.repSec * effectiveTarget * profile.sideMultiplier) + Math.round(profile.setupSec);
        }
        window.estimateSingleExerciseSetWorkSec = estimateSingleExerciseSetWorkSec;

        function estimateWorkoutMainDurationSec(exercises, rawStyle = 'superset', scheme = null) {
            const list = Array.isArray(exercises) ? exercises.filter(Boolean) : [];
            if (list.length === 0) {
                return { totalSec: 0, totalMinutes: 0, totalSets: 0, perExerciseSec: [] };
            }
            const style = String(rawStyle || 'superset').trim().toLowerCase();
            const defaultSets = (scheme && Number(scheme.sets)) || 3;
            const defaultRest = (scheme && Number(scheme.rest)) || 60;
            const straightRest = (scheme && Number(scheme.straightRest)) || defaultRest || 75;
            const supersetRest = (scheme && Number(scheme.supersetRest)) || defaultRest || 45;

            let totalSec = 0;
            let totalSets = 0;
            const perExerciseSec = [];

            const getSetsCount = (ex) => Math.max(1, Number(ex.targetSets || ex.sets || defaultSets) || 3);
            const getWorkSec = (ex) => estimateSingleExerciseSetWorkSec(ex, ex.targetReps || ex.reps || (scheme && scheme.reps));

            if (style === 'complex' || style === 'flow') {
                const rounds = getSetsCount(list[0]);
                let roundWork = 0;
                list.forEach((ex, idx) => {
                    const ws = getWorkSec(ex);
                    roundWork += ws;
                    totalSets += getSetsCount(ex);
                    perExerciseSec.push({ id: ex.id, sets: getSetsCount(ex), setWorkSec: ws, blockSec: ws * rounds });
                    if (idx < list.length - 1) roundWork += 4;
                });
                const restBetweenRounds = Math.max(45, (list[list.length - 1] && Number(list[list.length - 1].customRest)) || 90);
                totalSec = (rounds * roundWork) + (Math.max(0, rounds - 1) * restBetweenRounds);
                return {
                    totalSec: Math.round(totalSec),
                    totalMinutes: Math.max(1, Math.round(totalSec / 60)),
                    totalSets,
                    perExerciseSec
                };
            }

            if (style.startsWith('paced')) {
                list.forEach(ex => {
                    const sets = getSetsCount(ex);
                    const ws = getWorkSec(ex);
                    const rest = (ex.customRest !== undefined && ex.customRest !== null) ? Number(ex.customRest) : defaultRest;
                    const blockSec = (sets * Math.max(60, ws + rest)) + 15;
                    totalSec += blockSec;
                    totalSets += sets;
                    perExerciseSec.push({ id: ex.id, sets, setWorkSec: ws, blockSec });
                });
                return {
                    totalSec: Math.round(totalSec),
                    totalMinutes: Math.max(1, Math.round(totalSec / 60)),
                    totalSets,
                    perExerciseSec
                };
            }

            const hasPreAssignedSupersets = list.some(ex => ex.blockType === 'superset');
            let i = 0;
            while (i < list.length) {
                const cur = list[i];
                const next = (i + 1 < list.length) ? list[i + 1] : null;
                let isPairedSuperset = false;

                if (hasPreAssignedSupersets) {
                    if (cur.blockType === 'superset' && next && next.blockType === 'superset') {
                        const cLbl = String(cur.blockLabel || '');
                        const nLbl = String(next.blockLabel || '');
                        if (!cLbl || !nLbl || cLbl[0] === nLbl[0]) {
                            isPairedSuperset = true;
                        }
                    }
                } else if (next) {
                    if (style === 'superset_intense') {
                        isPairedSuperset = (i % 2 === 0);
                    } else if (style === 'superset') {
                        isPairedSuperset = (i === 1 && list.length >= 3) || (i === 4 && list.length >= 6);
                    } else if (style === 'superset_light') {
                        isPairedSuperset = (list.length >= 3 && i === list.length - 2);
                    }
                }

                if (isPairedSuperset && next) {
                    const sets1 = getSetsCount(cur);
                    const sets2 = getSetsCount(next);
                    const rounds = Math.max(sets1, sets2);
                    const ws1 = getWorkSec(cur);
                    const ws2 = getWorkSec(next);
                    const roundRest = Number(next.customRest !== undefined ? next.customRest : (cur.customRest || supersetRest)) || supersetRest;
                    const blockTransition = (i + 2 < list.length) ? 25 : 0;
                    const roundActive = ws1 + 10 + ws2;
                    const blockSec = (rounds * roundActive) + (Math.max(0, rounds - 1) * roundRest) + blockTransition;
                    totalSec += blockSec;
                    totalSets += sets1 + sets2;
                    perExerciseSec.push({ id: cur.id, sets: sets1, setWorkSec: ws1, blockSec: Math.round(blockSec / 2) });
                    perExerciseSec.push({ id: next.id, sets: sets2, setWorkSec: ws2, blockSec: Math.round(blockSec / 2) });
                    i += 2;
                } else {
                    const sets = getSetsCount(cur);
                    const ws = getWorkSec(cur);
                    const rest = (cur.customRest !== undefined && cur.customRest !== null) ? Number(cur.customRest) : straightRest;
                    const blockTransition = (i + 1 < list.length) ? 25 : 0;
                    const blockSec = (sets * ws) + (Math.max(0, sets - 1) * rest) + blockTransition;
                    totalSec += blockSec;
                    totalSets += sets;
                    perExerciseSec.push({ id: cur.id, sets, setWorkSec: ws, blockSec });
                    i += 1;
                }
            }

            return {
                totalSec: Math.round(totalSec),
                totalMinutes: Math.max(1, Math.round(totalSec / 60)),
                totalSets,
                perExerciseSec
            };
        }
        window.estimateWorkoutMainDurationSec = estimateWorkoutMainDurationSec;
        window.DURATION_EXCLUDED_CARDIO_IDS = DURATION_EXCLUDED_CARDIO_IDS;

        // ==================== ADMIN KATALOG DÜZENLEME OVERRIDE KATMANI (SSOT) ====================
        const ADMIN_CATALOG_OVERRIDES_KEY = 'celik_kodu_admin_catalog_overrides_v1';
        const _BUNDLED_EXERCISE_DEFAULTS_MAP = new Map();

        function captureBundledExerciseDefaults() {
            if (_BUNDLED_EXERCISE_DEFAULTS_MAP.size > 0) return;
            if (typeof EXERCISES_DB === 'undefined' || !Array.isArray(EXERCISES_DB)) return;
            EXERCISES_DB.forEach(ex => {
                if (!ex || !ex.id) return;
                _BUNDLED_EXERCISE_DEFAULTS_MAP.set(ex.id, {
                    primaryMuscles: Array.isArray(ex.primaryMuscles) ? ex.primaryMuscles.slice() : [],
                    secondaryMuscles: Array.isArray(ex.secondaryMuscles) ? ex.secondaryMuscles.slice() : [],
                    muscle: ex.muscle || '',
                    equipment: ex.equipment || 'bodyweight',
                    requiredEquipments: getExerciseRequiredEquipments(ex),
                    tags: Array.isArray(ex.tags) ? ex.tags.slice() : [],
                    libraryGroup: getExerciseLibraryMode(ex)
                });
            });
        }
        captureBundledExerciseDefaults();

        function getStoredAdminCatalogOverrides() {
            try {
                const raw = localStorage.getItem(ADMIN_CATALOG_OVERRIDES_KEY);
                if (!raw) return {};
                const parsed = JSON.parse(raw);
                return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
            } catch (e) {
                return {};
            }
        }

        function saveStoredAdminCatalogOverrides(mapObj) {
            try {
                const clean = (mapObj && typeof mapObj === 'object' && !Array.isArray(mapObj)) ? mapObj : {};
                if (Object.keys(clean).length === 0) {
                    localStorage.removeItem(ADMIN_CATALOG_OVERRIDES_KEY);
                } else {
                    localStorage.setItem(ADMIN_CATALOG_OVERRIDES_KEY, JSON.stringify(clean));
                }
                return true;
            } catch (e) {
                return false;
            }
        }

        function normalizeOverrideEquipments(exId, rawReqs, isSchemaV2) {
            const reqs = sortRequiredEquipmentKeys(rawReqs);
            if (!isSchemaV2 && reqs.includes('barbell')) {
                if (PLATE_OVERRIDE_EX_IDS.has(exId)) {
                    return sortRequiredEquipmentKeys(reqs.map(k => (k === 'barbell' ? 'plate' : k)));
                }
                if (!reqs.includes('plate')) {
                    return sortRequiredEquipmentKeys([...reqs, 'plate']);
                }
            }
            return reqs;
        }

        function applySingleExerciseOverrideInMemory(ex, ov) {
            if (!ex || !ov || typeof ov !== 'object') return false;
            captureBundledExerciseDefaults();
            const pMain = normalizeMainMuscleList(Array.isArray(ov.primaryMuscles) ? ov.primaryMuscles : ex.primaryMuscles);
            const pSet = new Set(pMain);
            const sMain = normalizeMainMuscleList(Array.isArray(ov.secondaryMuscles) ? ov.secondaryMuscles : ex.secondaryMuscles)
                .filter(k => !pSet.has(k));

            const rawReqs = Array.isArray(ov.requiredEquipments) ? ov.requiredEquipments : getExerciseRequiredEquipments(ex);
            const reqs = normalizeOverrideEquipments(ex.id, rawReqs, Boolean(ov.equipSchemaV2));
            if (reqs.length === 0) reqs.push(ex.equipment && ALL_EQUIPMENT_KEYS.includes(ex.equipment) ? ex.equipment : 'bodyweight');

            const libGroup = (ov.libraryGroup === 'fitness' || ov.libraryGroup === 'functional' || ov.libraryGroup === 'cardio')
                ? ov.libraryGroup
                : getExerciseLibraryMode(ex);

            ex.primaryMuscles = pMain;
            ex.secondaryMuscles = sMain;
            const formattedPri = formatMainMusclesText(pMain);
            if (formattedPri) ex.muscle = formattedPri;
            ex.requiredEquipments = reqs;
            ex.equipment = (reqs.includes('barbell') ? 'barbell' : null)
                || reqs.find(k => !['bench', 'pullup_bar', 'dips_bar', 'bodyweight'].includes(k))
                || reqs.find(k => !['bench', 'pullup_bar', 'dips_bar'].includes(k))
                || reqs[0]
                || 'bodyweight';
            ex.libraryGroup = libGroup;

            const nextTags = Array.isArray(ex.tags) ? ex.tags.filter(t => t !== 'functional_fitness') : [];
            if (libGroup === 'functional') nextTags.push('functional_fitness');
            ex.tags = nextTags;
            ex.adminEditedAt = Number(ov.adminEditedAt) || Date.now();
            delete ex._cachedSearchHaystack;
            return true;
        }

        function applyExerciseCatalogOverrides(overridesMap, options = {}) {
            if (!overridesMap || typeof overridesMap !== 'object' || Array.isArray(overridesMap)) return 0;
            captureBundledExerciseDefaults();
            const retiredSet = (typeof window !== 'undefined' && Array.isArray(window.RETIRED_CATALOG_EXERCISE_IDS))
                ? new Set(window.RETIRED_CATALOG_EXERCISE_IDS)
                : new Set();
            const cleanOverrides = options.replaceExisting ? {} : Object.assign({}, getStoredAdminCatalogOverrides());
            let appliedCount = 0;

            Object.entries(overridesMap).forEach(([exId, ov]) => {
                if (!exId || retiredSet.has(exId) || !ov || typeof ov !== 'object') return;
                const isSchemaV2 = Boolean(ov.equipSchemaV2);
                const cleanOv = {
                    primaryMuscles: normalizeMainMuscleList(ov.primaryMuscles),
                    secondaryMuscles: normalizeMainMuscleList(ov.secondaryMuscles),
                    requiredEquipments: normalizeOverrideEquipments(
                        exId,
                        Array.isArray(ov.requiredEquipments) ? ov.requiredEquipments : [],
                        isSchemaV2
                    ),
                    equipSchemaV2: true,
                    libraryGroup: (ov.libraryGroup === 'fitness' || ov.libraryGroup === 'functional' || ov.libraryGroup === 'cardio') ? ov.libraryGroup : 'fitness',
                    adminEditedAt: Number(ov.adminEditedAt) || Date.now()
                };
                cleanOverrides[exId] = cleanOv;
                if (typeof EXERCISES_DB !== 'undefined' && Array.isArray(EXERCISES_DB)) {
                    const ex = EXERCISES_DB.find(e => e && e.id === exId);
                    if (ex && applySingleExerciseOverrideInMemory(ex, cleanOv)) {
                        appliedCount++;
                    }
                }
            });

            if (options.persistLocal !== false) {
                saveStoredAdminCatalogOverrides(cleanOverrides);
            }
            return appliedCount;
        }

        function saveSingleExerciseCatalogOverride(exId, overrideData) {
            if (!exId || !overrideData || typeof overrideData !== 'object') return null;
            captureBundledExerciseDefaults();
            const ex = (typeof EXERCISES_DB !== 'undefined' && Array.isArray(EXERCISES_DB))
                ? EXERCISES_DB.find(e => e && e.id === exId)
                : null;
            if (!ex) return null;
            const pMain = normalizeMainMuscleList(overrideData.primaryMuscles);
            const pSet = new Set(pMain);
            const sMain = normalizeMainMuscleList(overrideData.secondaryMuscles).filter(k => !pSet.has(k));
            const reqs = sortRequiredEquipmentKeys(Array.isArray(overrideData.requiredEquipments) ? overrideData.requiredEquipments : []);
            if (reqs.length === 0) reqs.push('bodyweight');
            const libGroup = (overrideData.libraryGroup === 'fitness' || overrideData.libraryGroup === 'functional' || overrideData.libraryGroup === 'cardio')
                ? overrideData.libraryGroup
                : getExerciseLibraryMode(ex);
            const cleanOv = {
                primaryMuscles: pMain,
                secondaryMuscles: sMain,
                requiredEquipments: reqs,
                equipSchemaV2: true,
                libraryGroup: libGroup,
                adminEditedAt: Date.now()
            };
            const map = getStoredAdminCatalogOverrides();
            map[exId] = cleanOv;
            saveStoredAdminCatalogOverrides(map);
            applySingleExerciseOverrideInMemory(ex, cleanOv);
            return ex;
        }

        function resetSingleExerciseCatalogOverride(exId) {
            if (!exId) return null;
            captureBundledExerciseDefaults();
            const map = getStoredAdminCatalogOverrides();
            if (Object.prototype.hasOwnProperty.call(map, exId)) {
                delete map[exId];
                saveStoredAdminCatalogOverrides(map);
            }
            const ex = (typeof EXERCISES_DB !== 'undefined' && Array.isArray(EXERCISES_DB))
                ? EXERCISES_DB.find(e => e && e.id === exId)
                : null;
            const def = _BUNDLED_EXERCISE_DEFAULTS_MAP.get(exId);
            if (ex && def) {
                ex.primaryMuscles = def.primaryMuscles.slice();
                ex.secondaryMuscles = def.secondaryMuscles.slice();
                ex.muscle = def.muscle;
                ex.equipment = def.equipment;
                ex.tags = def.tags.slice();
                delete ex.requiredEquipments;
                delete ex.libraryGroup;
                delete ex.adminEditedAt;
                delete ex._cachedSearchHaystack;
            }
            return ex;
        }

        applyExerciseCatalogOverrides(getStoredAdminCatalogOverrides(), { persistLocal: false });

        const RETIRED_EXERCISE_REPLACEMENT_MAP = Object.freeze({
            bw_pushup: 'bw_decline_pushup',
            db_floor_press_to_bridge: 'db_glute_bridge_chest_press',
            db_floor_press: 'db_bench_press',
            mach_decline_cable_press: 'mach_decline_chest_press',
            rb_chest_press: 'db_bench_press',
            mach_single_arm_decline_cable_fly: 'mach_cable_crossover',
            db_gorilla_row_to_clean: 'db_rotational_gorilla_row',
            bb_pendlay_row: 'bb_bent_over_row',
            db_renegade_row: 'db_renegade_pushup',
            kb_gorilla_row: 'db_rotational_gorilla_row',
            mach_straight_arm_pulldown: 'mach_lat_pulldown',
            rb_lat_pulldown: 'rb_seated_row',
            bw_chinup: 'bw_pullup',
            bw_inverted_row: 'bw_pullup',
            bw_hyperextension: 'db_rdl',
            db_dumbbell_shrug_burnout: 'db_farmers_walk',
            db_standing_overhead_press: 'db_overhead_press',
            db_high_pull_cuban_rotation: 'db_rear_delt_fly',
            db_single_arm_rear_delt_row: 'db_rear_delt_fly',
            db_quadruped_external_rotation: 'db_rear_delt_fly',
            mach_cable_lateral: 'db_lateral_raise',
            rb_pull_apart: 'mb_external_rotation',
            db_step_back_lunge_to_knee_drive: 'db_reverse_lunge_overhead_arc',
            db_lunge_to_curl_press: 'db_reverse_lunge_bicep_curl',
            db_seesaw_lunge: 'db_walking_lunge',
            db_rotational_lunge_chop: 'lunge_with_twist',
            bb_back_squat: 'db_goblet_squat',
            bb_front_squat: 'db_goblet_squat',
            bb_zercher_squat: 'db_goblet_squat',
            db_front_squat: 'db_goblet_squat',
            db_clean_squat_press: 'db_clean_and_press',
            db_swing_to_goblet_squat: 'db_goblet_squat',
            kb_goblet_squat: 'db_goblet_squat',
            mach_leg_press: 'db_goblet_squat',
            bw_jump_squat: 'bw_air_squat',
            bw_sissy_squat: 'bw_air_squat',
            bb_hip_thrust: 'db_swing',
            mb_glute_bridge_abduction: 'mb_clamshell',
            bw_glute_bridge: 'mb_clamshell',
            bb_deadlift: 'bb_rdl',
            db_rdl_to_high_pull: 'db_rdl',
            rb_good_morning: 'db_rdl',
            mach_calf_raise: 'db_standing_calf_raise',
            db_lying_leg_curl: 'mach_leg_curl',
            db_skullcrusher: 'db_triceps_overhead',
            rb_bicep_curl: 'db_hammer_curl',
            rb_triceps_pushdown: 'mach_triceps_pushdown',
            bear_crawl_pull_through: 'db_bear_plank_pull_walkout',
            waiters_carry: 'cross_body_carry',
            db_suitcase_carry: 'db_farmers_walk',
            db_cross_toe_touch: 'db_single_arm_straight_leg_toe_touch',
            db_toe_touch_crunch: 'db_jackknife_toe_reach',
            bw_crunch: 'bw_knee_touch_crunch',
            bw_cross_body_crunch: 'bw_bicycle_crunch',
            bw_reverse_crunch: 'bw_seated_leg_overs',
            bw_tuck_crunch: 'bw_knee_touch_crunch',
            db_plank_pass_through: 'db_bear_plank_pull_walkout',
            bw_plank_jacks: 'bw_mountain_climber',
            bw_v_up: 'db_jackknife_toe_reach',
            bw_squat_thrust: 'bw_burpee',
            bw_inchworm_to_pushup: 'bw_burpee',
            db_manmaker: 'db_thruster',
            bw_skater_jumps: 'bw_jumping_jack'
        });

        function resolveActiveOrReplacementExerciseId(exId) {
            const raw = String(exId || '').trim();
            if (!raw) return '';
            if (typeof EXERCISES_DB !== 'undefined' && Array.isArray(EXERCISES_DB) && EXERCISES_DB.some(e => e && e.id === raw)) {
                return raw;
            }
            const mapped = RETIRED_EXERCISE_REPLACEMENT_MAP[raw];
            if (mapped && typeof EXERCISES_DB !== 'undefined' && Array.isArray(EXERCISES_DB) && EXERCISES_DB.some(e => e && e.id === mapped)) {
                return mapped;
            }
            return mapped || raw;
        }

        const PICKER_SHORT_EXERCISE_NAMES = Object.freeze({
            db_overhead_press: 'Oturarak Dambıl Omuz Presi',
            bw_pullup: 'Barfiks',
            db_walking_lunge: 'Yürüyerek Lunge',
            db_farmers_walk: 'Çiftçi Yürüyüşü',
            cross_body_carry: 'Çapraz Dambıl Taşıma',
            half_kneeling_plate_chop: 'Diz Üstü Plaka Oduncu',
            db_pullover_to_halo: 'Dambıl Pullover & Halo',
            db_rear_delt_fly: 'Eğilerek Arka Omuz Açış',
            bw_jumping_jack: 'Yıldız Sıçrama',
            bw_high_knees: 'Diz Çekerek Koşu',
            bw_jump_rope: 'İp Atlama',
            bw_lateral_shuffle: 'Kısa Bant Yanal Adım',
            cond_indoor_row: 'Kürek Çekme',
            cond_walking: 'Tempolu Yürüyüş',
            cond_running: 'Koşu',
            mb_monster_walk: 'Kısa Bant Yan Yürüyüş',
            mb_banded_squat: 'Kısa Bantlı Squat',
            mb_clamshell: 'Kısa Bant Clamshell',
            rb_seated_row: 'Uzun Bant Oturarak Çekiş',
            mach_decline_chest_press: 'Makine Alt Göğüs Presi',
            bw_bicycle_crunch: 'Bisiklet Mekik',
            bw_heel_touches: 'Topuk Dokunuşu',
            bw_side_plank: 'Yan Plank',
            bw_knee_touch_crunch: 'Dize Dokunarak Mekik',
            bw_seated_leg_overs: 'Oturarak Bacak Aşırma',
            bw_seated_oblique_knee_tucks: 'Oturarak Yana Diz Çekme',
            db_dead_bug: 'Dambıl Dead Bug',
            db_alternating_twist_situp: 'Dambıllı Döner Mekik',
            db_bear_plank_pull_walkout: 'Ayı Duruşu Dambıl Çekiş',
            db_single_arm_straight_leg_toe_touch: 'Tek Kol Ayak Ucu Uzanış',
            db_jackknife_toe_reach: 'Dambıl Çakı Uzanış',
            db_alt_dumbbell_swing: 'Tek Kol Dambıl Swing'
        });

        function formatCleanPickerExerciseName(exOrName) {
            if (!exOrName) return '';
            if (typeof exOrName === 'object') {
                const id = String(exOrName.id || exOrName.exId || '').trim();
                if (id && PICKER_SHORT_EXERCISE_NAMES[id]) return PICKER_SHORT_EXERCISE_NAMES[id];
                const rawName = String(exOrName.name || '');
                return rawName.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
            }
            const rawStr = String(exOrName).trim();
            if (PICKER_SHORT_EXERCISE_NAMES[rawStr]) return PICKER_SHORT_EXERCISE_NAMES[rawStr];
            return rawStr.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
        }

        if (typeof window !== 'undefined') {
            window.RETIRED_EXERCISE_REPLACEMENT_MAP = RETIRED_EXERCISE_REPLACEMENT_MAP;
            window.resolveActiveOrReplacementExerciseId = resolveActiveOrReplacementExerciseId;
            window.formatCleanPickerExerciseName = formatCleanPickerExerciseName;
            window.LIB_MAIN_MUSCLE_GROUPS = LIB_MAIN_MUSCLE_GROUPS;
            window.LIB_MAIN_MUSCLE_LABELS = LIB_MAIN_MUSCLE_LABELS;
            window.normalizeMainMuscleKey = normalizeMainMuscleKey;
            window.normalizeMainMuscleList = normalizeMainMuscleList;
            window.formatMainMusclesText = formatMainMusclesText;
            window.getSubKeyMainMuscle = getSubKeyMainMuscle;
            window.getExerciseLibraryMode = getExerciseLibraryMode;
            window.isFunctionalFitnessExercise = isFunctionalFitnessExercise;
            window.getExerciseAnatomy = getExerciseAnatomy;
            window.getStoredAdminCatalogOverrides = getStoredAdminCatalogOverrides;
            window.saveStoredAdminCatalogOverrides = saveStoredAdminCatalogOverrides;
            window.applyExerciseCatalogOverrides = applyExerciseCatalogOverrides;
            window.saveSingleExerciseCatalogOverride = saveSingleExerciseCatalogOverride;
            window.resetSingleExerciseCatalogOverride = resetSingleExerciseCatalogOverride;
        }


