// ==================== EXERCISES & ASSETS DATABASE ====================
        // EXERCISE DATABASE
        const EXERCISES_DB = [
  {
    "category": "push",
    "cue": "Dirsekleri gövdeye 45° açıda tut, dambılları yukarıda çarpmadan göğüs kaslarını sıkarak kilitle.",
    "diagram": "assets/diagrams/seq_floor_press.svg",
    "equipment": "dumbbell",
    "id": "db_bench_press",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Orta Göğüs",
    "name": "Dambıl Bench Press",
    "positions": [
      {
        "badge": "setup",
        "desc": "Düz sehpaya uzan. Kürek kemiklerini arkada kilitle, ayak tabanları yere tam bassın. Dambıllar alt göğüs hizasında.",
        "phase": "1. Başlangıç (Sehpa Kurulumu)"
      },
      {
        "badge": "action",
        "desc": "Nefes vererek dirsekleri 45° açıyla açıp dambılları kontrollü ve güçlü şekilde yukarı doğru it.",
        "phase": "2. İtiş Fazı (45° Dirsek)"
      },
      {
        "badge": "finish",
        "desc": "Dambıllar tepe noktada göğüs hizasında buluşur (birbirine vurma). Göğüs kaslarını 1 saniye taş gibi sık.",
        "phase": "3. Tepe Kilitleme"
      }
    ],
    "primaryMuscles": [
      "chest"
    ],
    "secondaryMuscles": [
      "shoulders",
      "triceps"
    ],
    "tags": [
      "full_body",
      "upper_push",
      "upper"
    ],
    "weightKey": "press",
    "primarySubMuscles": "Orta Göğüs",
    "secondarySubMuscles": "Ön Omuz, Arka Kol Dış Baş, Arka Kol Alt Baş",
    "biomechanicalProof": "Düz sehpada dirsekleri 45° açıyla indirip itmek, göğsün tam orta kısmını en geniş açıda gerip sıkıştırır; kolları düzleştirirken triceps ve ön omuz da yardıma girer.",
    "fitCategory": "bench_press",
    "fitName": "dumbbell_bench_press",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "CHEST"
    ],
    "garminSecondaryMuscles": [
      "SHOULDERS",
      "TRICEPS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "push",
    "cue": "Sehpa açısını 30-45° yap, kürek kemiklerini sehpaya kilitle, tepe noktada üst göğsü sık.",
    "diagram": "assets/diagrams/seq_incline_press.svg",
    "equipment": "dumbbell",
    "id": "db_incline_press",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Üst Göğüs",
    "name": "Incline Dambıl Press",
    "positions": [
      {
        "badge": "setup",
        "desc": "Sehpayı 30-45 dereceye ayarla. Dambılları üst göğüs ve köprücük kemiği hizasında, avuçlar hafif içe dönük tut.",
        "phase": "1. Başlangıç (30-45° Sehpa)"
      },
      {
        "badge": "action",
        "desc": "Nefes vererek dambılları üst göğüs hizasından yukarıya doğru üçgen bir hatta yukarı it.",
        "phase": "2. Yukarı & İçe İtiş"
      },
      {
        "badge": "finish",
        "desc": "Kollar yukarıda düzleşir, üst göğüs liflerini kilitler. 3 saniyede kontrollü olarak köprücük hizasına indir.",
        "phase": "3. Üst Göğüs Sıkıştırma"
      }
    ],
    "primaryMuscles": [
      "chest"
    ],
    "secondaryMuscles": [
      "shoulders",
      "triceps"
    ],
    "tags": [
      "upper_push",
      "upper"
    ],
    "weightKey": "press",
    "primarySubMuscles": "Üst Göğüs",
    "secondarySubMuscles": "Orta Göğüs, Ön Omuz, Arka Kol Dış Baş, Arka Kol Alt Baş",
    "biomechanicalProof": "Sehpayı 30-45° yukarı kaldırmak itiş yönünü köprücük kemiğine taşır; böylece yük orta göğüsten doğrudan üst göğse ve ön omuza geçer.",
    "fitCategory": "bench_press",
    "fitName": "incline_dumbbell_bench_press",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "CHEST"
    ],
    "garminSecondaryMuscles": [
      "SHOULDERS",
      "TRICEPS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "push",
    "cue": "Sehpa açısını 80-85° dik konuma getir, sırtını sehpaya yapıştır, dambılları kulak hizasından baş üstüne dikey kilitle.",
    "diagram": "assets/diagrams/seq_db_press.svg",
    "equipment": "dumbbell",
    "id": "db_overhead_press",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Ön Omuz",
    "name": "Oturarak Dambıl Omuz Presi",
    "positions": [
      {
        "badge": "setup",
        "desc": "80-85° dik sehpaya otur, sırtını ve belini mindere tam yasla. Ayak tabanları yerde sabit, dambıllar kulak hizasında.",
        "phase": "1. Dik Sehpa Kurulumu"
      },
      {
        "badge": "action",
        "desc": "Sırtını sehpadan ayırmadan nefes vererek dambılları baş üstüne doğru dikey bir hatta güçlüce it.",
        "phase": "2. Destekli Dikey İtiş"
      },
      {
        "badge": "finish",
        "desc": "Kollar baş üstünde kilitlenir. Dambılları birbirine çarpmadan kontrollü şekilde kulak hizasına indir.",
        "phase": "3. Baş Üstü Kilit & Kontrol"
      }
    ],
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "triceps"
    ],
    "tags": [
      "full_body",
      "upper_push",
      "upper"
    ],
    "weightKey": "press",
    "primarySubMuscles": "Ön Omuz",
    "secondarySubMuscles": "Yan Omuz, Arka Kol Dış Baş, Arka Kol Alt Baş, Üst Sırt & Trapez",
    "biomechanicalProof": "Sırtı 80-85° dik sehpaya yaslayıp ağırlığı baş üstüne itmek bacaklardan hız almayı keser; ön omuzu ana hedef yaparken yan omuz ve arka kolu yardımcı çalıştırır.",
    "fitCategory": "shoulder_press",
    "fitName": "seated_dumbbell_shoulder_press",
    "fitNote": "Oturarak",
    "garminPrimaryMuscles": [
      "SHOULDERS"
    ],
    "garminSecondaryMuscles": [
      "CHEST",
      "TRICEPS",
      "TRAPS"
    ],
    "garminMatchType": "exact_verified",
    "searchAliases": "Oturarak Dambıl Omuz Presi (Seated)"
  },
  {
    "category": "push",
    "cue": "Avuçlar yüzüne bakarak başla, preslerken bilekleri 180° çevirip baş üstüne kilitle.",
    "diagram": "assets/diagrams/seq_db_press.svg",
    "equipment": "dumbbell",
    "id": "db_arnold_press",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Ön Omuz, Yan Omuz",
    "name": "Arnold Press",
    "positions": [
      {
        "badge": "setup",
        "desc": "Dambıllar çene/göğüs önünde, avuç içleri tamamen kendi yüzüne bakar. Dirsekler göğse yapışık.",
        "phase": "1. Başlangıç (Avuçlar Yüze Dönük)"
      },
      {
        "badge": "action",
        "desc": "Yukarı iterken dirsekleri dışa aç ve bilekleri 180 derece döndürerek avuçları karşıya çevir.",
        "phase": "2. 180° Rotasyonel İtiş"
      },
      {
        "badge": "finish",
        "desc": "Baş üstünde standart pres pozisyonunda kilitlen. İnişte aynı rotasyonu tersine yaparak çene önüne dön.",
        "phase": "3. Tepe Kilit ve Dönüş"
      }
    ],
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "triceps"
    ],
    "tags": [
      "upper_push",
      "upper"
    ],
    "weightKey": "press",
    "primarySubMuscles": "Ön Omuz, Yan Omuz",
    "secondarySubMuscles": "Arka Kol Dış Baş, Arka Kol Alt Baş, Üst Sırt & Trapez",
    "biomechanicalProof": "Avuç içleri sana bakarken başlayıp yukarı iterken dışa çevirmek, hareketin başında ön omzu, yukarı çıkarken ise yan omzu kesintisiz çalıştırır.",
    "fitCategory": "shoulder_press",
    "fitName": "arnold_press",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "SHOULDERS"
    ],
    "garminSecondaryMuscles": [
      "TRICEPS",
      "CHEST",
      "TRAPS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "push",
    "cue": "Dirsekleri hafif kırık tut, kolları omuz hizasına kadar sürahi döker gibi kaldır.",
    "diagram": "assets/diagrams/seq_lateral_raise.svg",
    "equipment": "dumbbell",
    "id": "db_lateral_raise",
    "isComplex": false,
    "mechanic": "isolation",
    "muscle": "Yan Omuz",
    "name": "Dambıl Lateral Raise",
    "positions": [
      {
        "badge": "setup",
        "desc": "Ayakta dik dur, dambıllar uylukların yanında hafif önde. Dirseklerde hafif doğal kavis, omuzlar aşağıda sabit.",
        "phase": "1. Dik Duruş & Kurulum"
      },
      {
        "badge": "action",
        "desc": "Dirsekleri lider yaparak dambılları yana doğru kaldır. Trapezleri boyna çekme, sadece yan omuzla çek.",
        "phase": "2. Yana Açılış (Dirsek Liderliği)"
      },
      {
        "badge": "finish",
        "desc": "Kollar yere paralel (omuz hizasında) olduğunda dur. Serçe parmak hafif yukarıda tut, 3 saniyede yavaşça indir.",
        "phase": "3. Paralel Seviye & Kontrol"
      }
    ],
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [],
    "tags": [
      "upper_push",
      "upper"
    ],
    "weightKey": "press",
    "primarySubMuscles": "Yan Omuz",
    "secondarySubMuscles": "Üst Sırt & Trapez",
    "biomechanicalProof": "Kolları yanlardan omuz hizasına doğru açmak, omuza genişlik veren yan omuz kasını doğrudan ve tek başına hedef alır.",
    "fitCategory": "lateral_raise",
    "fitName": "dumbbell_lateral_raise",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "SHOULDERS"
    ],
    "garminSecondaryMuscles": [
      "TRAPS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "push",
    "cue": "Dirsekleri başın iki yanında tavana bakacak şekilde sabit tut, sadece ön kolları büküp baş arkasından uzat.",
    "diagram": "assets/diagrams/seq_overhead_triceps.svg",
    "equipment": "dumbbell",
    "id": "db_triceps_overhead",
    "isComplex": false,
    "mechanic": "isolation",
    "muscle": "Arka Kol Uzun Baş",
    "name": "Dambıl Başüstü Triceps",
    "positions": [
      {
        "badge": "setup",
        "desc": "Tek dambılın üst plakasını iki elin avuçlarıyla elmas şeklinde tutarak baş üstüne dikey kaldır.",
        "phase": "1. Baş Üstü Tutuş"
      },
      {
        "badge": "action",
        "desc": "Dirsekleri kulakların yanında sabit tutarak dambılı enseye doğru yavaşça indir, triceps uzun başını esnet.",
        "phase": "2. Baş Arkasına İndiriş"
      },
      {
        "badge": "finish",
        "desc": "Sadece ön kolları uzatarak dambılı baş üstüne düzleştir, tepe noktada triceps kaslarını taş gibi sık.",
        "phase": "3. Dikey Kilitleme"
      }
    ],
    "primaryMuscles": [
      "triceps"
    ],
    "secondaryMuscles": [],
    "tags": [
      "upper_push",
      "upper"
    ],
    "weightKey": "",
    "primarySubMuscles": "Arka Kol Uzun Baş",
    "secondarySubMuscles": "Arka Kol Dış Baş, Arka Kol Alt Baş",
    "biomechanicalProof": "Arka kolun en büyük parçası olan iç/uzun kısım omuzdan başladığı için, ancak kol başın üstüne kaldırıldığında tam gerilir ve maksimum çalışır.",
    "fitCategory": "triceps_extension",
    "fitName": "overhead_dumbbell_triceps_extension",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "TRICEPS"
    ],
    "garminSecondaryMuscles": [],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "legs_quad",
    "cue": "Dambılı göğsüne dikey yapıştır, topuklar yerden kalkmadan dirsekler dizlerin içine değene kadar çömel.",
    "diagram": "assets/diagrams/seq_db_squat.svg",
    "equipment": "dumbbell",
    "id": "db_goblet_squat",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Dış Ön Bacak, İç Ön Bacak",
    "name": "Dambıl Goblet Squat",
    "positions": [
      {
        "badge": "setup",
        "desc": "Ayaklar omuz genişliğinde, uçlar hafif dışa açık. Dambılın üst plakasını iki elle göğse yapışık tut.",
        "phase": "1. Göğüste Dikey Kurulum"
      },
      {
        "badge": "action",
        "desc": "Göğsü dik tutarak kalçayı geriye ve topukların arasına batır. Dirsekler dizlerin iç kısmına kadar insin.",
        "phase": "2. Derin Çömelme (Full ROM)"
      },
      {
        "badge": "finish",
        "desc": "Bütün ayak tabanıyla yeri iterek doğrul, tepe noktada kalça ve ön bacakları taş gibi kilitle.",
        "phase": "3. Topuktan İtiş & Glute Kilit"
      }
    ],
    "primaryMuscles": [
      "quads"
    ],
    "secondaryMuscles": [
      "glutes",
      "core"
    ],
    "tags": [
      "full_body",
      "legs",
      "lower"
    ],
    "weightKey": "squat",
    "primarySubMuscles": "Dış Ön Bacak, İç Ön Bacak",
    "secondarySubMuscles": "Orta Ön Bacak, Ana Kalça, Derin İç Karın",
    "biomechanicalProof": "Ağırlığı göğüs önünde tutmak sırtı dik tutmayı kolaylaştırır ve derin çömelme sağlar; böylece ön bacağın dış, orta ve diz üstü iç kısmı tam çalışır.",
    "fitCategory": "squat",
    "fitName": "goblet_squat",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "GLUTES",
      "QUADS"
    ],
    "garminSecondaryMuscles": [
      "ABS",
      "HAMSTRINGS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "legs_quad",
    "cue": "Arka ayağın üstünü sehpa kenarına yerleştir, ön diz 90° olana kadar dik çök, ön topuktan patla.",
    "diagram": "assets/diagrams/seq_db_lunge.svg",
    "equipment": "dumbbell",
    "id": "db_bulgarian_squat",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "İç Ön Bacak, Dış Ön Bacak, Ana Kalça",
    "name": "Bulgar Split Squat",
    "positions": [
      {
        "badge": "setup",
        "desc": "Arka ayağın üstünü sehpa kenarına dayayın, ön ayak 2-3 adım önde sağlam bassın. Dambıllar yanlarda sarkıtılır.",
        "phase": "1. Sehpa Kurulumu"
      },
      {
        "badge": "action",
        "desc": "Gövdeyi hafifçe öne eğik tutarak ön diz 90 derece bükülene kadar alçal. Arka dize aşırı yük bindirme.",
        "phase": "2. 90° Derin Çöküş"
      },
      {
        "badge": "finish",
        "desc": "Yalnızca ön ayağın topuğundan kuvvet alarak yukarı fırla, tepe noktada ön bacak ve kalçayı sık.",
        "phase": "3. Ön Topuktan Doğrulma"
      }
    ],
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [],
    "tags": [
      "legs",
      "lower"
    ],
    "weightKey": "squat",
    "primarySubMuscles": "İç Ön Bacak, Dış Ön Bacak, Ana Kalça, Yan Kalça",
    "secondarySubMuscles": "Derin Kalça, Orta Ön Bacak",
    "biomechanicalProof": "Arka ayağı sehpaya koyup tek bacakla derin çömelmek, öndeki bacağın diz üstü iç kısmını ve ana kalçayı vururken, devrilmemek için yan kalça denge kasını çok yoğun çalıştırır.",
    "fitCategory": "lunge",
    "fitName": "dumbbell_bulgarian_split_squat",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "QUADS",
      "GLUTES"
    ],
    "garminSecondaryMuscles": [
      "HAMSTRINGS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "legs_quad",
    "cue": "Öne büyük adımlar at, arka diz yere 2 cm kalana kadar çök, ön topuktan kuvvet alarak diğer adıma geç.",
    "diagram": "assets/diagrams/seq_db_lunge.svg",
    "equipment": "dumbbell",
    "id": "db_walking_lunge",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "İç Ön Bacak, Dış Ön Bacak, Ana Kalça",
    "name": "Yürüyerek Lunge",
    "positions": [
      {
        "badge": "setup",
        "desc": "Dambıllar yanlarda sabit. Öne doğru geniş ve dengeli bir adım at, gövde dimdik kalsın.",
        "phase": "1. Dik Duruş & Adım"
      },
      {
        "badge": "action",
        "desc": "Ön diz 90 derece bükülürken arka diz yere hafifçe yaklaşır (yere vurma). Ön topuğa bas.",
        "phase": "2. Çift Diz 90° Çöküşü"
      },
      {
        "badge": "finish",
        "desc": "Ön topuktan patlayıcı şekilde güç alarak ayağa kalk ve arka bacağı öne getirerek kesintisiz diğer adıma geç.",
        "phase": "3. İleri İtiş ve Geçiş"
      }
    ],
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "calves"
    ],
    "tags": [
      "full_body",
      "legs",
      "lower",
      "functional_fitness"
    ],
    "weightKey": "squat",
    "primarySubMuscles": "İç Ön Bacak, Dış Ön Bacak, Ana Kalça",
    "secondarySubMuscles": "Yan Kalça, Orta Ön Bacak, Üst Baldır",
    "biomechanicalProof": "İleri adım atıp çömelmek ve öndeki bacakla kendini yukarı-ileri çekmek, ön bacak ile ana ve yan kalça kaslarını her adımda güçlü çalıştırır.",
    "fitCategory": "lunge",
    "fitName": "walking_dumbbell_lunge",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "QUADS",
      "GLUTES"
    ],
    "garminSecondaryMuscles": [
      "HAMSTRINGS"
    ],
    "garminMatchType": "exact_verified",
    "searchAliases": "Yürüyerek Lunge (Walking Lunge)"
  },
  {
    "category": "legs_quad",
    "cue": "Geriye adım atarak çök (diz tendonlarını korur), ön topuktan patlayıcı güçle başlangıç noktasına çekil.",
    "diagram": "assets/diagrams/seq_db_lunge.svg",
    "equipment": "dumbbell",
    "id": "db_reverse_lunge",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "İç Ön Bacak, Dış Ön Bacak, Ana Kalça",
    "name": "Reverse Lunge",
    "positions": [
      {
        "badge": "setup",
        "desc": "Ayaklar kalça genişliğinde yan yana, dambıllar iki yanda dikey sarkıtılmış, bakışlar karşıda.",
        "phase": "1. Başlangıç Duruşu"
      },
      {
        "badge": "action",
        "desc": "Bir bacakla geriye büyük adım at, ön diz 90 derecede kalırken arka dizi zemine yaklaştır.",
        "phase": "2. Geriye Adım & Çöküş"
      },
      {
        "badge": "finish",
        "desc": "Ön ayağın topuğuyla yeri ezerek patlayıcı şekilde doğrul ve ayakları başlangıç çizgisinde buluştur.",
        "phase": "3. Öne Doğrulma"
      }
    ],
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "core"
    ],
    "tags": [
      "legs",
      "lower"
    ],
    "weightKey": "squat",
    "primarySubMuscles": "İç Ön Bacak, Dış Ön Bacak, Ana Kalça",
    "secondarySubMuscles": "Yan Kalça, Orta Ön Bacak, Derin İç Karın",
    "biomechanicalProof": "Geriye doğru adım atmak dize binen baskıyı azaltır; öndeki bacağın ön kısmını ve ana kalça kasını diz dostu açıda çalıştırır.",
    "fitCategory": "lunge",
    "fitName": "dumbbell_reverse_lunge",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "QUADS",
      "GLUTES"
    ],
    "garminSecondaryMuscles": [
      "HAMSTRINGS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "legs_hinge",
    "cue": "Dizleri hafif kırık sabitle, kalçayı arkadaki duvara değdirir gibi geriye uzat, sırtı masa gibi düz tut.",
    "diagram": "assets/diagrams/seq_db_rdl.svg",
    "equipment": "dumbbell",
    "id": "db_rdl",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Arka Bacak, Arka Bacak & Kalça Bağı, Ana Kalça",
    "name": "Dambıl RDL",
    "positions": [
      {
        "badge": "setup",
        "desc": "Ayaklar kalça genişliğinde. Dambıllar uylukların önünde bacaklara temas eder. Omuzlar geride kilitli.",
        "phase": "1. Ayakta Kurulum"
      },
      {
        "badge": "action",
        "desc": "Diz açısını hiç değiştirmeden kalçayı geriye it. Dambıllar kaval kemiği boyunca bacaklara yapışık insin.",
        "phase": "2. Kalça Menteşesi (Hip Hinge)"
      },
      {
        "badge": "finish",
        "desc": "Arka bacakta yoğun esneme hissedildiğinde kalçayı öne sürerek doğrul ve tepe noktada kalçayı taş gibi kilitle.",
        "phase": "3. Hamstring Gerilimi & Kilit"
      }
    ],
    "primaryMuscles": [
      "hamstrings",
      "glutes"
    ],
    "secondaryMuscles": [
      "core"
    ],
    "tags": [
      "full_body",
      "legs",
      "lower"
    ],
    "weightKey": "hinge",
    "primarySubMuscles": "Arka Bacak, Arka Bacak & Kalça Bağı, Ana Kalça",
    "secondarySubMuscles": "Alt Sırt & Bel, Ön Kol & Dış Pazı",
    "biomechanicalProof": "Dizleri çok az kırıp kalçayı geriye iterek öne eğilmek, arka bacağın üst/uzun kısmını sonuna kadar esnetir ve doğrulurken ana kalça kasıyla birlikte kasar.",
    "fitCategory": "deadlift",
    "fitName": "romanian_deadlift",
    "fitNote": "DB RDL",
    "garminPrimaryMuscles": [
      "HAMSTRINGS",
      "GLUTES"
    ],
    "garminSecondaryMuscles": [
      "ADDUCTORS",
      "FOREARM",
      "LATS",
      "LOWER_BACK",
      "TRAPS",
      "TRAPS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "legs_hinge",
    "cue": "Destek ayağının dizini hafif bük, serbest bacağı arkaya cetvel gibi uzatırken dambılı kaval kemiğine indir.",
    "diagram": "assets/diagrams/seq_db_single_leg_rdl.svg",
    "equipment": "dumbbell",
    "id": "db_single_leg_rdl",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Arka Bacak, Ana Kalça, Yan Kalça",
    "name": "Tek Bacak RDL",
    "positions": [
      {
        "badge": "setup",
        "desc": "Ağırlığı bir bacağa ver, zıt eldeki dambılı uyluğun önünde tut. Merkez bölgeyi sık.",
        "phase": "1. Tek Ayak Üzerinde Denge"
      },
      {
        "badge": "action",
        "desc": "Destek ayağının kalçasını arkaya menteşelerken serbest bacağı arkaya cetvel gibi düz uzat.",
        "phase": "2. Arka Bacağı Uzatarak Eğilme"
      },
      {
        "badge": "finish",
        "desc": "Destek bacağının hamstring ve glute kasını sıkarak doğrul, yere basmadan dengede bitir.",
        "phase": "3. Kalçadan Doğrulma"
      }
    ],
    "primaryMuscles": [
      "hamstrings",
      "glutes"
    ],
    "secondaryMuscles": [
      "core",
      "calves"
    ],
    "tags": [
      "legs",
      "lower"
    ],
    "weightKey": "hinge",
    "primarySubMuscles": "Arka Bacak, Ana Kalça, Yan Kalça, Derin Kalça",
    "secondarySubMuscles": "Arka Bacak & Kalça Bağı, Alt Sırt & Bel, Yan Karın, Ön Kaval & Bilek",
    "biomechanicalProof": "Tek ayak üzerinde öne eğilip kalkmak arka bacak ve ana kalçayı çalıştırırken, kalçanın yana devrilmesini önlemek için yan kalça ve ayak bileği denge kaslarını yoğun çalıştırır.",
    "fitCategory": "deadlift",
    "fitName": "single_leg_romanian_deadlift_with_dumbbell",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "HAMSTRINGS",
      "LOWER_BACK"
    ],
    "garminSecondaryMuscles": [
      "TRAPS",
      "LATS",
      "GLUTES",
      "ADDUCTORS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "pull",
    "cue": "Bir diz ve el sehpada, sırt masa gibi düz. Dambılı dikey değil, yay çizerek kalça cebine doğru çek.",
    "diagram": "assets/diagrams/seq_db_row.svg",
    "equipment": "dumbbell",
    "id": "db_saw_row",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Kanatlar",
    "name": "Dambıl Saw Row",
    "positions": [
      {
        "badge": "setup",
        "desc": "Aynı taraftaki diz ve el sehpada, sırt yere paralel masa gibi düz. Serbest kol dambılla aşağı sarkar.",
        "phase": "1. Sehpa Destekli Kurulum"
      },
      {
        "badge": "action",
        "desc": "Dirseği lider yaparak dambılı düz yukarı değil, arkaya kalça cebine doğru yay çizerek çek.",
        "phase": "2. Kalça Cebine Çekiş"
      },
      {
        "badge": "finish",
        "desc": "Tepe noktada sırt kanat kasını 1 saniye taş gibi sık. Omuz düşmeden kontrollüce aşağı uzat.",
        "phase": "3. Kanat Sıkıştırma"
      }
    ],
    "primaryMuscles": [
      "back"
    ],
    "secondaryMuscles": [
      "shoulders",
      "biceps"
    ],
    "tags": [
      "full_body",
      "upper_pull",
      "upper"
    ],
    "weightKey": "pull",
    "primarySubMuscles": "Kanatlar",
    "secondarySubMuscles": "Orta Sırt, Arka Omuz, Pazı Dış Baş, Ön Kol & Dış Pazı",
    "biomechanicalProof": "Dirseği gövdeye yakın tutup dambılı göğse değil arka cebe doğru (testere gibi) çekmek, sırtı üçgenleştiren kanat kaslarını en alt ucuna kadar çalıştırır.",
    "fitCategory": "row",
    "fitName": "one_arm_bent_over_row",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "LATS",
      "TRAPS"
    ],
    "garminSecondaryMuscles": [
      "BICEPS",
      "LOWER_BACK",
      "SHOULDERS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "pull",
    "cue": "Göğsü 30-45° eğimli sehpaya yasla, belden hiç momentum almadan sadece kürek kemiklerini sıkarak çek.",
    "diagram": "assets/diagrams/seq_incline_row.svg",
    "equipment": "dumbbell",
    "id": "db_chest_supported_row",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Orta Sırt, Kanatlar",
    "name": "Göğüs Destekli Row",
    "positions": [
      {
        "badge": "setup",
        "desc": "30-45 derece eğimli sehpaya göğsünü tamamen yapıştır. Ayaklar yerde sağlam, kollar dambıllarla dikey sarkar.",
        "phase": "1. Sehpaya Yaslanma"
      },
      {
        "badge": "action",
        "desc": "Beli hiç oynatmadan dirsekleri geriye ve yukarı doğru çekerek kürek kemiklerini birbirine yaklaştır.",
        "phase": "2. Bel Yüksüz Sırt Çekişi"
      },
      {
        "badge": "finish",
        "desc": "Tepe noktada orta sırt ve kanat kaslarını tam sıkıştır. Dambılları yavaşça serbest bırak.",
        "phase": "3. Üst Sırt Kilit"
      }
    ],
    "primaryMuscles": [
      "back"
    ],
    "secondaryMuscles": [
      "shoulders",
      "biceps"
    ],
    "tags": [
      "upper_pull",
      "upper"
    ],
    "weightKey": "pull",
    "primarySubMuscles": "Orta Sırt, Kanatlar",
    "secondarySubMuscles": "Arka Omuz, Üst Sırt & Trapez, Pazı Dış Baş, Ön Kol & Dış Pazı",
    "biomechanicalProof": "Göğsü sehpaya dayamak belden hız almayı tamamen keser; kürek kemiklerini arkada birbirine sıkıştırarak çekmek orta sırt kalınlığını doğrudan vurur.",
    "fitCategory": "row",
    "fitName": "chest_supported_dumbbell_row",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "LATS",
      "TRAPS"
    ],
    "garminSecondaryMuscles": [
      "BICEPS",
      "LOWER_BACK",
      "SHOULDERS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "pull",
    "cue": "Sehpada sırtüstü uzan, dambılı iki elle başın arkasına dirsekleri kırmadan uzat, kanatlarla göğüs üstüne çek.",
    "diagram": "assets/diagrams/seq_pullover.svg",
    "equipment": "dumbbell",
    "id": "db_pullover",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Kanatlar",
    "name": "Dambıl Pullover",
    "positions": [
      {
        "badge": "setup",
        "desc": "Sehpaya sırtüstü uzan. Tek dambılı iki elinle iç plakasından elmas gibi kavra, göğsün üzerinde dikey tut.",
        "phase": "1. Sehpa Kurulumu"
      },
      {
        "badge": "action",
        "desc": "Dirseklerde hafif sabit bir kavisle dambılı başının arkasına doğru yavaşça indir, kanatları derin esnet.",
        "phase": "2. Baş Arkasına Yay Çizme"
      },
      {
        "badge": "finish",
        "desc": "Geniş sırt ve göğüs kaslarını sıkarak dambılı aynı yay üzerinden tekrar göğüs hizasına geri çek.",
        "phase": "3. Göğüs Üstüne Çekiş"
      }
    ],
    "primaryMuscles": [
      "back"
    ],
    "secondaryMuscles": [
      "chest",
      "triceps"
    ],
    "tags": [
      "upper_pull",
      "upper"
    ],
    "weightKey": "",
    "primarySubMuscles": "Kanatlar",
    "secondarySubMuscles": "Alt Göğüs, Orta Göğüs, Arka Kol Uzun Baş",
    "biomechanicalProof": "Sırtüstü yatarken kolları başın gerisinden yukarı çekmek, kanat kaslarını boydan boya esnetip çalıştırırken göğüs kafesini ve orta/alt göğsü de devreye sokar.",
    "fitCategory": "pull_up",
    "fitName": "ez_bar_pullover",
    "fitNote": "DB Pullover",
    "garminPrimaryMuscles": [
      "LATS",
      "TRICEPS"
    ],
    "garminSecondaryMuscles": [
      "CHEST",
      "ABS",
      "SHOULDERS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "pull",
    "cue": "Avuç içleri birbirine baksın (nötr tutuş), dirsekleri kaburgalara sabitle, sadece ön kolu kaldır.",
    "diagram": "assets/diagrams/seq_hammer_curl.svg",
    "equipment": "dumbbell",
    "id": "db_hammer_curl",
    "isComplex": false,
    "mechanic": "isolation",
    "muscle": "Ön Kol & Dış Pazı, Pazı Dış Baş",
    "name": "Hammer Curl",
    "positions": [
      {
        "badge": "setup",
        "desc": "Ayakta dik duruş. Dambıllar uylukların yanında, avuç içleri birbirine bakar şekilde nötr tutulur.",
        "phase": "1. Nötr Tutuş Başlangıcı"
      },
      {
        "badge": "action",
        "desc": "Dirsekleri gövdeden hiç ayırmadan dambılları çekiç sallar gibi omuz hizasına doğru bük.",
        "phase": "2. Dirsek Sabit Kaldırış"
      },
      {
        "badge": "finish",
        "desc": "Tepe noktada ön kol ve brachialis kasını 1 saniye sık. 3 saniyede kontrollü olarak aşağı indir.",
        "phase": "3. Tepe Kasılma & Negatif İniş"
      }
    ],
    "primaryMuscles": [
      "biceps"
    ],
    "secondaryMuscles": [],
    "tags": [
      "upper_pull",
      "upper"
    ],
    "weightKey": "",
    "primarySubMuscles": "Ön Kol & Dış Pazı, Pazı Dış Baş",
    "secondarySubMuscles": "Pazı İç Baş",
    "biomechanicalProof": "Avuç içleri birbirine bakacak şekilde (çekiç tutuşu) kaldırmak, yükü bicepsin altındaki kol kalınlaştırıcı kasa ve ön kolun üst kısmına kaydırır.",
    "fitCategory": "curl",
    "fitName": "dumbbell_hammer_curl",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "BICEPS"
    ],
    "garminSecondaryMuscles": [
      "FOREARM"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "pull",
    "cue": "Sehpayı 45-60° eğ, kollar arkada tamamen sarkıtılsın, omuzları oynatmadan biceps ile kıvır.",
    "diagram": "assets/diagrams/seq_biceps_curl.svg",
    "equipment": "dumbbell",
    "id": "db_incline_curl",
    "isComplex": false,
    "mechanic": "isolation",
    "muscle": "Pazı Dış Baş",
    "name": "Incline Dambıl Curl",
    "positions": [
      {
        "badge": "setup",
        "desc": "45-60 derece eğimli sehpaya sırtını yasla. Kollar arkaya doğru serbestçe sarkıtılarak biceps esnetilir.",
        "phase": "1. Eğimli Sehpa Oturuşu"
      },
      {
        "badge": "action",
        "desc": "Dirsekleri geride tutarak dambılları yukarı doğru bük, bilekleri yukarıda hafif dışa çevir (supinasyon).",
        "phase": "2. Maksimum Esnemeden Kıvırma"
      },
      {
        "badge": "finish",
        "desc": "Tepe noktada biceps uzun başını taş gibi sık. Yavaşça başlangıçtaki tam esneme pozisyonuna indir.",
        "phase": "3. Zirve Sıkıştırma"
      }
    ],
    "primaryMuscles": [
      "biceps"
    ],
    "secondaryMuscles": [],
    "tags": [
      "upper_pull",
      "upper"
    ],
    "weightKey": "",
    "primarySubMuscles": "Pazı Dış Baş",
    "secondarySubMuscles": "Pazı İç Baş, Ön Kol & Dış Pazı",
    "biomechanicalProof": "Eğimli sehpada otururken kolların gövdenin gerisinde kalması, pazının dış/tepe kısmını (uzun baş) hareketin en başında maksimum gerer ve tepe görünümünü büyütür.",
    "fitCategory": "curl",
    "fitName": "incline_dumbbell_biceps_curl",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "BICEPS"
    ],
    "garminSecondaryMuscles": [
      "FOREARM"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "core",
    "cue": "Ağır dambılları kaldır, omuzları geriye kilitle, karın duvarını taş gibi sık ve küçük kontrollü adımlarla yürü.",
    "diagram": "assets/diagrams/seq_farmers_walk.svg",
    "equipment": "dumbbell",
    "id": "db_farmers_walk",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Derin İç Karın, Üst Sırt & Trapez, Ön Kol & Dış Pazı",
    "name": "Çiftçi Yürüyüşü",
    "positions": [
      {
        "badge": "setup",
        "desc": "Ağır dambılları düz bir sırtla yerden kaldır. Omuzları geriye ve aşağı sabitle, göğsü dikleştir.",
        "phase": "1. Ağır Kaldırış & Postür"
      },
      {
        "badge": "action",
        "desc": "Dambılların bacaklara çarpmasını engelleyerek küçük ve kontrollü adımlarla düz bir hatta yürü.",
        "phase": "2. Küçük & Dengeli Adımlar"
      },
      {
        "badge": "finish",
        "desc": "Gövdenin sağa sola yatmasına izin verme. Mesafe tamamlanınca dambılları düz sırtla kontrollü yere bırak.",
        "phase": "3. Merkez Kilit & Bırakış"
      }
    ],
    "primaryMuscles": [
      "core",
      "back",
      "forearms"
    ],
    "secondaryMuscles": [
      "glutes",
      "calves"
    ],
    "tags": [
      "full_body",
      "core",
      "conditioning",
      "functional_fitness"
    ],
    "weightKey": "",
    "primarySubMuscles": "Derin İç Karın, Üst Sırt & Trapez, Ön Kol & Dış Pazı",
    "secondarySubMuscles": "Yan Karın, Yan Kalça, Alt Sırt & Bel, Üst Baldır",
    "biomechanicalProof": "İki elde ağır yükle dik yürümek; karnı içe tutan derin korse kasını, yan karınları, omuzları taşıyan üst trapezi ve el/bilek kavrama kaslarını aynı anda çalıştırır.",
    "fitCategory": "carry",
    "fitName": "farmers_walk",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "FOREARM"
    ],
    "garminSecondaryMuscles": [
      "HAMSTRINGS",
      "QUADS",
      "LOWER_BACK",
      "TRAPS",
      "SHOULDERS"
    ],
    "garminMatchType": "exact_verified",
    "searchAliases": "Çiftçi Yürüyüşü (Farmer's Walk / Carry)"
  },
  {
    "category": "core",
    "cue": "Yere otur, gövdeyi 45° yatır, ayakları kaldır. Dambılı sağ ve sol kalça yanına kontrollü döndür.",
    "diagram": "assets/diagrams/seq_russian_twist.svg",
    "equipment": "dumbbell",
    "id": "db_russian_twist",
    "isComplex": false,
    "mechanic": "isolation",
    "muscle": "Yan Karın",
    "name": "Russian Twist",
    "positions": [
      {
        "badge": "setup",
        "desc": "Mindere otur, dizleri bük. Gövdeyi 45 derece geriye yatır, ayakları yerden 10 cm kaldır. Dambılı göğüste tut.",
        "phase": "1. V-Oturuş Pozisyonu"
      },
      {
        "badge": "action",
        "desc": "Dambılı gövdeyle birlikte sol kalça yanına doğru çevir, hareketi omuzdan değil karından üret.",
        "phase": "2. Kalça Yanına Rotasyon"
      },
      {
        "badge": "finish",
        "desc": "Merkeze dönerek hemen sağ kalça yanına rotasyon yap, yan karın kaslarını her dönüşte tam sık.",
        "phase": "3. Zıt Tarafa Geçiş"
      }
    ],
    "primaryMuscles": [
      "core"
    ],
    "secondaryMuscles": [],
    "tags": [
      "core",
      "functional_fitness"
    ],
    "weightKey": "",
    "primarySubMuscles": "Yan Karın",
    "secondarySubMuscles": "Ön Karın, Derin İç Karın",
    "biomechanicalProof": "Yerde gövde hafif geriye yatıkken ağırlığı sağa sola döndürmek, belin yanlarındaki dönüş kaslarını (yan karın) doğrudan çalıştırır.",
    "fitCategory": "core",
    "fitName": "russian_twist",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "OBLIQUES"
    ],
    "garminSecondaryMuscles": [
      "ABS",
      "HIPS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "pull",
    "cue": "Dambılı bacak arasından patlayıcı kalça vuruşuyla tek hamlede baş üstüne kilitlenene kadar fırlat.",
    "diagram": "assets/diagrams/seq_db_snatch.svg",
    "equipment": "dumbbell",
    "id": "db_snatch",
    "isComplex": true,
    "mechanic": "compound",
    "muscle": "Ana Kalça, Arka Bacak, Ön Omuz",
    "name": "Dambıl Snatch",
    "positions": [
      {
        "badge": "setup",
        "desc": "Ayaklar omuzdan geniş. Dambıl bacak arasında, kalça geride, sırt düz ve göğüs karşıya açık.",
        "phase": "1. Kalça Menteşesi Kurulumu"
      },
      {
        "badge": "action",
        "desc": "Kalçayı patlayıcı şekilde öne fırlat, topuklardan sıçrar gibi güç üret ve dambılı vücuda yakın çek.",
        "phase": "2. Patlayıcı Kalça İtişi"
      },
      {
        "badge": "finish",
        "desc": "Dambılın altına hızla girerek kolu baş üstünde tek hamlede kilitli yakala. Kontrollü indir.",
        "phase": "3. Baş Üstü Kilitlenme"
      }
    ],
    "primaryMuscles": [
      "shoulders",
      "glutes",
      "hamstrings"
    ],
    "secondaryMuscles": [
      "quads",
      "triceps",
      "core"
    ],
    "tags": [
      "full_body",
      "power",
      "conditioning",
      "functional_fitness"
    ],
    "weightKey": "hinge",
    "primarySubMuscles": "Ana Kalça, Arka Bacak, Ön Omuz",
    "secondarySubMuscles": "Yan Omuz, Üst Sırt & Trapez, Alt Sırt & Bel, Dış Ön Bacak, Arka Kol Alt Baş, Derin İç Karın",
    "biomechanicalProof": "Yerdeki dambılı bacak ve kalça patlamasıyla tek hamlede baş üstüne çekip kilitlemek; kalça, arka/ön bacak, üst sırt ve omuzları patlayıcı çalıştırır.",
    "fitCategory": "olympic_lift",
    "fitName": "dumbbell_snatch",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "GLUTES",
      "SHOULDERS",
      "QUADS",
      "TRAPS"
    ],
    "garminSecondaryMuscles": [
      "ABS",
      "BICEPS",
      "HAMSTRINGS",
      "LOWER_BACK",
      "TRAPS",
      "TRICEPS",
      "ADDUCTORS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "legs_hinge",
    "cue": "Dambılın ucundan iki elle tut, squat yapma! Kalçayı geriye menteşele ve kalça vuruşuyla göğüs hizasına fırlat.",
    "diagram": "assets/diagrams/seq_db_swing.svg",
    "equipment": "dumbbell",
    "id": "db_swing",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Ana Kalça, Arka Bacak & Kalça Bağı, Arka Bacak",
    "name": "Dambıl Swing",
    "positions": [
      {
        "badge": "setup",
        "desc": "Dambılın kafasından iki elle sıkıca tut. Ayaklar omuzdan geniş, kalça geriye uzanmış, sırt masa gibi düz.",
        "phase": "1. Menteşe Kurulumu"
      },
      {
        "badge": "action",
        "desc": "Kolları hiç bükmeden, kalçayı patlayıcı şekilde öne kilitleyerek dambılı göğüs hizasına fırlat.",
        "phase": "2. Patlayıcı Kalça Vuruşu"
      },
      {
        "badge": "finish",
        "desc": "Tepe noktada kalça ve karın taş gibi kilitlenir. Dambılın iniş momentumunu kalçayla karşıla.",
        "phase": "3. Tepe Kilit & Geri Salınım"
      }
    ],
    "primaryMuscles": [
      "glutes",
      "hamstrings"
    ],
    "secondaryMuscles": [
      "core"
    ],
    "tags": [
      "full_body",
      "legs",
      "conditioning",
      "functional_fitness"
    ],
    "weightKey": "hinge",
    "primarySubMuscles": "Ana Kalça, Arka Bacak & Kalça Bağı, Arka Bacak",
    "secondarySubMuscles": "Alt Sırt & Bel, Derin İç Karın, Ön Kol & Dış Pazı",
    "biomechanicalProof": "Dambılı bacak arasından kalçayı ileri patlatarak savurmak, ana kalça kasını ve arka bacakları güçlü çalıştırırken en üst noktada karın ve beli kilitler.",
    "fitCategory": "hip_swing",
    "fitName": "single_arm_dumbbell_swing",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "QUADS",
      "SHOULDERS"
    ],
    "garminSecondaryMuscles": [
      "GLUTES",
      "HAMSTRINGS",
      "CALVES"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "legs_hinge",
    "cue": "Kolları halat gibi serbest tut, gülleyi sadece kalça menteşesi ve patlayıcı glute itişiyle fırlat.",
    "diagram": "assets/diagrams/seq_db_swing.svg",
    "equipment": "kettlebell",
    "id": "kb_swing",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Ana Kalça, Arka Bacak & Kalça Bağı, Arka Bacak",
    "name": "Kettlebell Swing",
    "positions": [
      {
        "badge": "setup",
        "desc": "Kettlebell önde yerde. Kalçayı geriye menteşele, boynuzdan tut ve gülleyi Amerikan futbolu gibi bacak arasına fırlat.",
        "phase": "1. Hike Pass (Bacak Arasına Alma)"
      },
      {
        "badge": "action",
        "desc": "Bacakları ve kalçayı patlayıcı bir şekilde kilitlerken gülleyi göğüs hizasına doğru fırlat.",
        "phase": "2. Patlayıcı Kalça Kilitlenmesi"
      },
      {
        "badge": "finish",
        "desc": "Tepe noktada vücut ayakta dik bir tahta gibidir. Kalça sıkı, karın kilitli. Gülleyi yerçekimiyle geri yakala.",
        "phase": "3. Tepe Tahta Duruşu (Plank)"
      }
    ],
    "primaryMuscles": [
      "glutes",
      "hamstrings"
    ],
    "secondaryMuscles": [
      "core"
    ],
    "tags": [
      "full_body",
      "legs",
      "conditioning",
      "functional_fitness"
    ],
    "weightKey": "hinge",
    "primarySubMuscles": "Ana Kalça, Arka Bacak & Kalça Bağı, Arka Bacak",
    "secondarySubMuscles": "Alt Sırt & Bel, Derin İç Karın, Ön Kol & Dış Pazı",
    "biomechanicalProof": "Kettlebell'i kollarla değil kalçanın ileri patlamasıyla savurmak, ana kalça, arka bacak ve alt sırt zincirinin tamamını çalıştırır.",
    "fitCategory": "hip_swing",
    "fitName": "single_arm_kettlebell_swing",
    "fitNote": "KB Swing",
    "garminPrimaryMuscles": [
      "QUADS",
      "SHOULDERS"
    ],
    "garminSecondaryMuscles": [
      "GLUTES",
      "HAMSTRINGS",
      "CALVES"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "legs_hinge",
    "cue": "Gülleyi bacak arasından çek, dirseği gövdeye yapıştırarak ön kola çarpmadan yumuşakça göğse al.",
    "diagram": "assets/diagrams/seq_db_clean_squat.svg",
    "equipment": "kettlebell",
    "id": "kb_clean",
    "isComplex": true,
    "mechanic": "compound",
    "muscle": "Ana Kalça, Arka Bacak, Üst Sırt & Trapez",
    "name": "Kettlebell Clean",
    "positions": [
      {
        "badge": "setup",
        "desc": "Kettlebell tek elle bacak arasında. Kalça geriye menteşelenmiş, sırt düz, göğüs açık.",
        "phase": "1. Salınım Kurulumu"
      },
      {
        "badge": "action",
        "desc": "Kalçayı patlat, gülleyi dikey hatta yukarı çekerken elini tutamağın etrafında nazikçe kaydır.",
        "phase": "2. Dikey Çekiş & El Geçişi"
      },
      {
        "badge": "finish",
        "desc": "Gülle ön kola çarpmadan başparmak köprücük kemiğinde, dirsek göğse yapışık şekilde kilitlenir.",
        "phase": "3. Rack Pozisyonunda Karşılama"
      }
    ],
    "primaryMuscles": [
      "glutes",
      "hamstrings",
      "back"
    ],
    "secondaryMuscles": [
      "biceps",
      "core"
    ],
    "tags": [
      "full_body",
      "power",
      "functional_fitness"
    ],
    "weightKey": "hinge",
    "primarySubMuscles": "Ana Kalça, Arka Bacak, Üst Sırt & Trapez, Orta Sırt",
    "secondarySubMuscles": "Alt Sırt & Bel, Ön Kol & Dış Pazı, Pazı Dış Baş, Derin İç Karın",
    "biomechanicalProof": "Ağırlığı kalça gücüyle yerden hızlandırıp dirseği bükerek omuz önüne (göğüs hizasına) almak; kalça, arka bacak, orta/üst sırt ve bicepsleri birlikte çalıştırır.",
    "fitCategory": "olympic_lift",
    "fitName": "clean",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "QUADS",
      "HAMSTRINGS",
      "GLUTES",
      "TRAPS"
    ],
    "garminSecondaryMuscles": [
      "CALVES",
      "SHOULDERS",
      "TRAPS",
      "BICEPS",
      "FOREARM",
      "LOWER_BACK",
      "ADDUCTORS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "push",
    "cue": "Rack pozisyonundan başla, bacaklardan hiç yaylanmadan sadece omuz gücüyle gülleyi baş üstüne kilitle.",
    "diagram": "assets/diagrams/seq_db_press.svg",
    "equipment": "kettlebell",
    "id": "kb_press",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Ön Omuz",
    "name": "Kettlebell Press",
    "positions": [
      {
        "badge": "setup",
        "desc": "Kettlebell göğüste, başparmak köprücük kemiğinde, dirsek kaburgaya yapışık. Kalça ve karın taş gibi kilitli.",
        "phase": "1. Sıkı Rack Pozisyonu"
      },
      {
        "badge": "action",
        "desc": "Dizleri hiç bükmeden nefes ver ve gülleyi kulak hizasından yukarıya doğru dikey presle.",
        "phase": "2. Skapular Pres"
      },
      {
        "badge": "finish",
        "desc": "Kol baş üstünde kulak hizasında kilitlenir. Kontrollü biçimde tekrar sıkı rack pozisyonuna indir.",
        "phase": "3. Baş Üstü Kilitleme"
      }
    ],
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "triceps",
      "core"
    ],
    "tags": [
      "upper_push",
      "upper",
      "functional_fitness"
    ],
    "weightKey": "press",
    "primarySubMuscles": "Ön Omuz",
    "secondarySubMuscles": "Yan Omuz, Arka Kol Dış Baş, Arka Kol Alt Baş, Üst Sırt & Trapez, Yan Karın",
    "biomechanicalProof": "Kettlebell'in topuzu elin dış kısmında durduğu için yukarı iterken omuzun iç denge kasları dambıla göre çok daha fazla çalışır; tek kolla yapılması yan karnı da devreye sokar.",
    "fitCategory": "shoulder_press",
    "fitName": "overhead_dumbbell_press",
    "fitNote": "KB Press",
    "garminPrimaryMuscles": [
      "SHOULDERS"
    ],
    "garminSecondaryMuscles": [
      "CHEST",
      "TRICEPS",
      "TRAPS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "pull",
    "cue": "Gülleyi tek hamlede baş üstüne fırlatıp kilitle, indirirken önce göğse (rack) alıp sonra bacak arasına bırak.",
    "diagram": "assets/diagrams/seq_db_snatch.svg",
    "equipment": "kettlebell",
    "id": "kb_half_snatch",
    "isComplex": true,
    "mechanic": "compound",
    "muscle": "Ana Kalça, Arka Bacak, Ön Omuz",
    "name": "Kettlebell Snatch",
    "positions": [
      {
        "badge": "setup",
        "desc": "Kettlebell tek elle bacak arasında, kalça menteşelenmiş, patlamaya hazır konumda.",
        "phase": "1. Salınım Fazı"
      },
      {
        "badge": "action",
        "desc": "Kalça itişiyle gülleyi yukarı fırlat, kolu baş üstünde tek hamlede kilitli yakala.",
        "phase": "2. Tek Hamle Baş Üstü Fırlatış"
      },
      {
        "badge": "finish",
        "desc": "Gülleyi baş üstünden önce yumuşakça göğse (rack) indir, ardından bacak arasına salarak bir sonraki tekrara geç.",
        "phase": "3. Rack İndirişi & Sıfırlama"
      }
    ],
    "primaryMuscles": [
      "shoulders",
      "glutes",
      "hamstrings"
    ],
    "secondaryMuscles": [
      "quads",
      "triceps",
      "core"
    ],
    "tags": [
      "full_body",
      "power",
      "conditioning",
      "functional_fitness"
    ],
    "weightKey": "hinge",
    "primarySubMuscles": "Ana Kalça, Arka Bacak, Ön Omuz",
    "secondarySubMuscles": "Yan Omuz, Üst Sırt & Trapez, Alt Sırt & Bel, Dış Ön Bacak, Arka Kol Alt Baş, Yan Karın",
    "biomechanicalProof": "Kettlebell'i bacak arasından tek hamlede baş üstüne fırlatıp kilitlemek; alt vücutta kalça ve arka bacağı, üstte ise sırt, omuz ve karın kaslarını çalıştırır.",
    "fitCategory": "olympic_lift",
    "fitName": "single_arm_kettlebell_snatch",
    "fitNote": "Yarım",
    "garminPrimaryMuscles": [
      "GLUTES",
      "SHOULDERS",
      "QUADS",
      "TRAPS"
    ],
    "garminSecondaryMuscles": [
      "ABS",
      "BICEPS",
      "HAMSTRINGS",
      "LOWER_BACK",
      "TRAPS",
      "TRICEPS",
      "ADDUCTORS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "core",
    "cue": "Gülleyi baş üstünde kilitli tut, gözlerini güllenden ayırmadan zıt ayak bileğine doğru gövdeyi döndürerek eğil.",
    "diagram": "assets/diagrams/seq_windmill.svg",
    "equipment": "kettlebell",
    "id": "kb_windmill",
    "isComplex": true,
    "mechanic": "compound",
    "muscle": "Yan Karın, Yan Kalça, Derin Kalça",
    "name": "Kettlebell Windmill",
    "positions": [
      {
        "badge": "setup",
        "desc": "Kettlebell sağ elde baş üstünde kilitli. Ayak uçları 45 derece sola dönük, sağ bacak dimdik.",
        "phase": "1. Baş Üstü Kilit & Ayak Açısı"
      },
      {
        "badge": "action",
        "desc": "Gözleri tavandaki gülleden ayırmadan kalçayı sağa doğru çıkart, sol elle sol ayak bileğine doğru alçal.",
        "phase": "2. Menteşe & Yere Uzayış"
      },
      {
        "badge": "finish",
        "desc": "Sol el yere yaklaştığında sağ yan karın ve kalça kaslarıyla yukarı doğrul, baş üstü kilidi koru.",
        "phase": "3. Yan Karından Doğrulma"
      }
    ],
    "primaryMuscles": [
      "core",
      "glutes"
    ],
    "secondaryMuscles": [
      "shoulders",
      "hamstrings"
    ],
    "tags": [
      "core",
      "mobility",
      "functional_fitness"
    ],
    "weightKey": "press",
    "primarySubMuscles": "Yan Karın, Yan Kalça, Derin Kalça",
    "secondarySubMuscles": "Ön Omuz, Arka Omuz, Arka Bacak, Derin İç Karın",
    "biomechanicalProof": "Ağırlık baş üstünde havadayken kalçayı yana itip yere doğru eğilmek, yan karın ve bel yanlarını çalıştırırken arka bacağı esnetir ve omzu dengede tutar.",
    "fitCategory": "core",
    "fitName": "kettlebell_windmill",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "ABS"
    ],
    "garminSecondaryMuscles": [],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "core",
    "cue": "Gözlerini tavandaki güllenden ayırma! Sırtüstünden ayağa kalkana kadar her eklem adımını sırayla kitle.",
    "diagram": "assets/exercises/kb_turkish_getup.gif",
    "equipment": "kettlebell",
    "id": "kb_turkish_getup",
    "isComplex": true,
    "mechanic": "compound",
    "muscle": "Derin İç Karın, Ön Karın, Yan Karın",
    "name": "Turkish Get-Up",
    "positions": [
      {
        "badge": "setup",
        "desc": "Yan yatıp ağırlığı iki elle göğse al, sırtüstü dönüp tavana bas; aynı taraf diz bükülü, boş kol ve bacak 45° açık.",
        "phase": "1. Güvenli Alış & Kilit"
      },
      {
        "badge": "action",
        "desc": "Gözler ağırlıkta kalırken sırasıyla boş dirseğe ve avuç içine yüksel, kalçayı yerden kaldır.",
        "phase": "2. Dirsek ➔ El ➔ Köprü"
      },
      {
        "badge": "action",
        "desc": "Düz bacağı kalça altından geriye çekip diz çök, gövdeyi dikleştirip ayağa kalk.",
        "phase": "3. Diz Geçişi & Ayağa Kalkış"
      },
      {
        "badge": "finish",
        "desc": "Kol kilidini bozmadan geri adımla diz çök, elini yere koyup bacağı öne çıkar, sırtüstü inip ağırlığı göğüsten yana bırak.",
        "phase": "4. Kontrollü Geri Yatış"
      }
    ],
    "primaryMuscles": [
      "core",
      "shoulders"
    ],
    "secondaryMuscles": [
      "glutes",
      "quads",
      "triceps"
    ],
    "tags": [
      "full_body",
      "core",
      "mobility",
      "functional_fitness"
    ],
    "weightKey": "",
    "primarySubMuscles": "Derin İç Karın, Ön Karın, Yan Karın, Ön Omuz",
    "secondarySubMuscles": "Yan Omuz, Ana Kalça, Yan Kalça, Dış Ön Bacak, Arka Kol Alt Baş",
    "biomechanicalProof": "Ağırlığı baş üstünde tutarak yerden adım adım ayağa kalkıp geri yatmak; omuz denge kaslarını, tüm karın/bel çevresini ve bacak/kalça kaslarını tek harekette birleştirir.",
    "fitCategory": "core",
    "fitName": "turkish_get_up",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "ABS",
      "SHOULDERS"
    ],
    "garminSecondaryMuscles": [
      "GLUTES",
      "OBLIQUES",
      "LOWER_BACK",
      "HIPS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "pull",
    "cue": "Gülleyi ters çevirip boynuzlardan tut, başını oynatmadan gülleyi başının etrafında haleler çizerek döndür.",
    "diagram": "assets/diagrams/seq_db_press.svg",
    "equipment": "kettlebell",
    "id": "kb_halo",
    "isComplex": false,
    "mechanic": "isolation",
    "muscle": "Arka Omuz, Yan Omuz",
    "name": "Kettlebell Halo",
    "positions": [
      {
        "badge": "setup",
        "desc": "Kettlebell ters (tabanı yukarıda) boynuzlardan göğüs önünde tutulur. Kalça ve karın kilitli.",
        "phase": "1. Göğüste Ters Tutuş"
      },
      {
        "badge": "action",
        "desc": "Boynu ve başı sabit tutarak gülleyi kulağın yanından başın arkasına doğru yumuşakça döndür.",
        "phase": "2. Baş Arkasında Daire"
      },
      {
        "badge": "finish",
        "desc": "Gülleyi diğer kulağın yanından göğse getir. 1 saniye duraklayıp ters yöne aynı daireyi çiz.",
        "phase": "3. Göğse Dönüş & Yön Değişimi"
      }
    ],
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "core"
    ],
    "tags": [
      "core",
      "mobility",
      "upper_pull",
      "functional_fitness"
    ],
    "weightKey": "",
    "primarySubMuscles": "Arka Omuz, Yan Omuz",
    "secondarySubMuscles": "Üst Sırt & Trapez, Orta Sırt, Derin İç Karın",
    "biomechanicalProof": "Ağırlığı başın etrafında tam tur döndürmek omuz eklemini her açıdan çalıştırır; özellikle arka/yan omuz, omuz iç denge kasları ve kürek kemiği çevresini açar.",
    "fitCategory": "shoulder_stability",
    "fitName": "shoulder_stability",
    "fitNote": "KB Halo",
    "garminPrimaryMuscles": [
      "SHOULDERS"
    ],
    "garminSecondaryMuscles": [],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "legs",
    "cue": "Plakayı iki yanından tutup geniş duruşla derin çömel, kalkışta gövdeyi sabit tutarak plakayı başının etrafında sağa ve sola döndür.",
    "diagram": "assets/diagrams/plate_squat_halo.webp",
    "equipment": "dumbbell",
    "id": "db_plate_squat_halo",
    "isComplex": true,
    "mechanic": "compound",
    "muscle": "Dış Ön Bacak, İç Ön Bacak, Ana Kalça, Arka Omuz, Yan Omuz, Ön Omuz",
    "name": "Plaka Squat & Halo",
    "positions": [
      {
        "badge": "setup",
        "desc": "Ayaklar omuz genişliğinden biraz açık, ağırlık plakası iki yanından kavranır; karın ve kalça sıkı.",
        "phase": "1. Geniş Duruş & Plaka Tutuş"
      },
      {
        "badge": "action",
        "desc": "Dizleri dışa açarak kalçayı geriye ve aşağı indir; plaka bacak arasında yere paralel konuma gelir.",
        "phase": "2. Derin Squat Çöküşü"
      },
      {
        "badge": "finish",
        "desc": "Topuklardan iterek ayağa kalk ve plakayı başın etrafında tam daire döndür; her tekrarda yön değiştir.",
        "phase": "3. Kalkış & Baş Çevresi Halo"
      }
    ],
    "primaryMuscles": [
      "quads",
      "shoulders",
      "glutes"
    ],
    "secondaryMuscles": [
      "core",
      "back",
      "biceps"
    ],
    "tags": [
      "full_body",
      "legs",
      "core",
      "mobility",
      "functional_fitness"
    ],
    "weightKey": "",
    "primarySubMuscles": "Dış Ön Bacak, İç Ön Bacak, Ana Kalça, Arka Omuz, Yan Omuz, Ön Omuz",
    "secondarySubMuscles": "Ön Karın, Yan Karın, Derin İç Karın, Üst Sırt & Trapez, Orta Sırt, Ön Kol & Bilek",
    "biomechanicalProof": "Geniş duruşlu squat ile baş çevresi halo dönüşünü birleştirmek alt vücut gücünü, omuz mobilitesini ve anti-rotasyon gövde stabilitesini tek akışta çalıştırır.",
    "fitCategory": "squat",
    "fitName": "",
    "fitNote": "Plaka Squat & Halo [id:db_plate_squat_halo]",
    "garminPrimaryMuscles": [
      "QUADS",
      "GLUTES",
      "SHOULDERS"
    ],
    "garminSecondaryMuscles": [
      "ABS",
      "OBLIQUES",
      "UPPER_BACK",
      "FOREARMS"
    ],
    "garminMatchType": "unmapped_noted"
  },
  {
    "category": "push",
    "cue": "Derin squat yap, kalkışın patlayıcı momentumunu hiç kesmeden doğrudan baş üstü pres ile birleştir.",
    "diagram": "assets/diagrams/seq_thruster.svg",
    "equipment": "kettlebell",
    "id": "kb_thruster",
    "isComplex": true,
    "mechanic": "compound",
    "muscle": "Dış Ön Bacak, İç Ön Bacak, Ana Kalça",
    "name": "Kettlebell Thruster",
    "positions": [
      {
        "badge": "setup",
        "desc": "Kettlebell göğüste sıkı rack pozisyonunda, ayaklar omuz genişliğinde çömelmeye hazır.",
        "phase": "1. Rack Pozisyonu Kurulumu"
      },
      {
        "badge": "action",
        "desc": "Gövdeyi dimdik tutarak kalçayı topukların arasına derin squat konumuna indir.",
        "phase": "2. Derin Çöküş"
      },
      {
        "badge": "finish",
        "desc": "Topuklardan patlayıcı kalkarken bacak gücünü doğrudan baş üstü itişe aktar ve kilitlen.",
        "phase": "3. Bacak Momentumlu Pres"
      }
    ],
    "primaryMuscles": [
      "quads",
      "glutes",
      "shoulders"
    ],
    "secondaryMuscles": [
      "triceps",
      "core"
    ],
    "tags": [
      "full_body",
      "legs",
      "conditioning",
      "functional_fitness"
    ],
    "weightKey": "press",
    "primarySubMuscles": "Dış Ön Bacak, İç Ön Bacak, Ana Kalça, Ön Omuz",
    "secondarySubMuscles": "Yan Omuz, Arka Kol Dış Baş, Arka Kol Alt Baş, Derin İç Karın, Üst Sırt & Trapez",
    "biomechanicalProof": "Kettlebell'lerle derin çömelip kalkarken baş üstüne pres yapmak; ön bacak, kalça ve omuz kaslarını yüksek nabızla çalıştırır.",
    "fitCategory": "squat",
    "fitName": "dumbbell_thrusters",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "QUADS",
      "GLUTES",
      "SHOULDERS"
    ],
    "garminSecondaryMuscles": [
      "ABS",
      "CALVES",
      "CHEST",
      "HAMSTRINGS",
      "HIPS",
      "LOWER_BACK",
      "TRAPS",
      "TRICEPS",
      "FOREARM"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "push",
    "cue": "Göz hizası barın altında, kürek kemiklerini sehpaya göm, barı alt göğse değdirip patlayıcı it.",
    "diagram": "assets/diagrams/seq_floor_press.svg",
    "equipment": "barbell",
    "id": "bb_bench_press",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Orta Göğüs",
    "name": "Barbell Bench",
    "positions": [
      {
        "badge": "setup",
        "desc": "Gözler barın altında kalacak şekilde sehpaya uzan. Omuz genişliğinden biraz geniş tut, kürek kemiklerini sehpaya kilitle.",
        "phase": "1. Sehpa & Bar Kurulumu"
      },
      {
        "badge": "action",
        "desc": "Nefes alarak dirsekleri 45° açıyla bük ve barı alt göğüs çizgisine kontrollü indir.",
        "phase": "2. Göğüs Ucuna Kontrollü İniş"
      },
      {
        "badge": "finish",
        "desc": "Ayakları yere basarak barı patlayıcı güçle yukarı it, tepe noktada göğsü sık.",
        "phase": "3. Patlayıcı İtiş & Kilit"
      }
    ],
    "primaryMuscles": [
      "chest"
    ],
    "secondaryMuscles": [
      "shoulders",
      "triceps"
    ],
    "tags": [
      "upper_push",
      "upper"
    ],
    "weightKey": "press",
    "primarySubMuscles": "Orta Göğüs",
    "secondarySubMuscles": "Ön Omuz, Arka Kol Dış Baş, Arka Kol Alt Baş",
    "biomechanicalProof": "Düz sehpada iki eli sabit barla birleştirerek ağır itiş yapmak, orta göğse en yüksek ağırlığı yüklerken kolları kilitleyen tricepsi ve ön omzu güçlü çalıştırır.",
    "fitCategory": "bench_press",
    "fitName": "barbell_bench_press",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "CHEST"
    ],
    "garminSecondaryMuscles": [
      "SHOULDERS",
      "TRICEPS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "push",
    "cue": "30° açılı sehpada barı köprücük kemiğinin hemen altına indir, üst göğüs lifleriyle yukarı presle.",
    "diagram": "assets/diagrams/seq_floor_press.svg",
    "equipment": "barbell",
    "id": "bb_incline_bench",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Üst Göğüs",
    "name": "Incline Barbell Bench",
    "positions": [
      {
        "badge": "setup",
        "desc": "30 derece açılı sehpaya uzan. Barı omuzdan geniş kavra, ayakları yere sağlam bas.",
        "phase": "1. 30° Sehpa Kurulumu"
      },
      {
        "badge": "action",
        "desc": "Barı üst göğüs / köprücük kemiği çizgisine yavaşça indir, dirsekleri aşırı açma.",
        "phase": "2. Köprücük Kemiğine İniş"
      },
      {
        "badge": "finish",
        "desc": "Üst göğüs kaslarını sıkarak barı yukarı it, kollar düzleştiğinde 1 saniye durakla.",
        "phase": "3. Üst Göğüsten Kilitleme"
      }
    ],
    "primaryMuscles": [
      "chest"
    ],
    "secondaryMuscles": [
      "shoulders",
      "triceps"
    ],
    "tags": [
      "upper_push",
      "upper"
    ],
    "weightKey": "press",
    "primarySubMuscles": "Üst Göğüs",
    "secondarySubMuscles": "Orta Göğüs, Ön Omuz, Arka Kol Dış Baş, Arka Kol Alt Baş",
    "biomechanicalProof": "Yukarı eğimli sehpada barı üst göğse indirip itmek, göğsün üst kısmını (köprücük kemiği altını) ve ön omuzları ana hedef yapar.",
    "fitCategory": "bench_press",
    "fitName": "incline_barbell_bench_press",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "CHEST"
    ],
    "garminSecondaryMuscles": [
      "SHOULDERS",
      "TRICEPS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "push",
    "cue": "Barı köprücük kemiğinde tut, başını hafif geriye çekip barı yukarı iterken başını barın altından öne sok.",
    "diagram": "assets/diagrams/seq_db_press.svg",
    "equipment": "barbell",
    "id": "bb_overhead_press",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Ön Omuz",
    "name": "Barbell Omuz Presi",
    "positions": [
      {
        "badge": "setup",
        "desc": "Barı omuz genişliğinde tut, ön kollar yere dik. Bar köprücük kemiği üzerinde dinlenir, kalça sıkı.",
        "phase": "1. Köprücük Kemiği Kurulumu"
      },
      {
        "badge": "action",
        "desc": "Çeneyi hafif geriye alıp barı dikey hatta yukarı it. Bar alnı geçince başı doğal konuma öne al.",
        "phase": "2. Dikey İtiş & Baş Geçişi"
      },
      {
        "badge": "finish",
        "desc": "Bar kafanın tam üzerinde trapezlerle kilitlenir. Kontrollü biçimde köprücük kemiğine indir.",
        "phase": "3. Baş Üstü Kilitlenme"
      }
    ],
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "triceps",
      "core"
    ],
    "tags": [
      "upper_push",
      "upper"
    ],
    "weightKey": "press",
    "primarySubMuscles": "Ön Omuz",
    "secondarySubMuscles": "Yan Omuz, Arka Kol Dış Baş, Arka Kol Alt Baş, Üst Sırt & Trapez, Derin İç Karın",
    "biomechanicalProof": "Ayakta düz barı baş üstüne ağır şekilde itmek ön ve yan omuzları büyütürken, barı dengede tutmak için karın, alt bel ve üst sırtı taş gibi sıkar.",
    "fitCategory": "shoulder_press",
    "fitName": "overhead_barbell_press",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "SHOULDERS"
    ],
    "garminSecondaryMuscles": [
      "CHEST",
      "TRICEPS",
      "TRAPS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "legs_hinge",
    "cue": "Dizleri hafif kırık sabitle, barı kaval kemiği boyunca indirerek kalçayı arkaya menteşele.",
    "diagram": "assets/diagrams/seq_db_rdl.svg",
    "equipment": "barbell",
    "id": "bb_rdl",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Arka Bacak, Arka Bacak & Kalça Bağı, Ana Kalça",
    "name": "Barbell RDL",
    "positions": [
      {
        "badge": "setup",
        "desc": "Ayakta dik duruş, bar uylukların önünde. Kürek kemikleri geride kilitli.",
        "phase": "1. Ayakta Düz Sırt"
      },
      {
        "badge": "action",
        "desc": "Diz açısını sabit tutarak kalçayı geriye it. Bar bacaklara yapışık şekilde kaval kemiği ortasına insin.",
        "phase": "2. Kalçayı Arkaya İtme"
      },
      {
        "badge": "finish",
        "desc": "Arka bacaklardaki gerilimi kullanarak öne doğrul ve kalçayı tepe noktada tam sık.",
        "phase": "3. Hamstring Gücüyle Doğrulma"
      }
    ],
    "primaryMuscles": [
      "hamstrings",
      "glutes"
    ],
    "secondaryMuscles": [
      "core"
    ],
    "tags": [
      "legs",
      "lower"
    ],
    "weightKey": "hinge",
    "primarySubMuscles": "Arka Bacak, Arka Bacak & Kalça Bağı, Ana Kalça",
    "secondarySubMuscles": "Alt Sırt & Bel, Üst Sırt & Trapez, Ön Kol & Dış Pazı",
    "biomechanicalProof": "Ağır barı bacaklara sürterek kalçayı geriye itmek, arka bacak kaslarının tamamında ve ana kalça kasında en yüksek gerilimi üretir.",
    "fitCategory": "deadlift",
    "fitName": "romanian_deadlift",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "HAMSTRINGS",
      "GLUTES"
    ],
    "garminSecondaryMuscles": [
      "ADDUCTORS",
      "FOREARM",
      "LATS",
      "LOWER_BACK",
      "TRAPS",
      "TRAPS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "pull",
    "cue": "Gövdeyi 45° öne eğ, omurgayı düz tut, barı göbek deliğine doğru kürek kemiklerini birbirine yapıştırarak çek.",
    "diagram": "assets/diagrams/seq_incline_row.svg",
    "equipment": "barbell",
    "id": "bb_bent_over_row",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Orta Sırt, Kanatlar",
    "name": "Barbell Row",
    "positions": [
      {
        "badge": "setup",
        "desc": "Ayaklar kalça genişliğinde. Gövdeyi 45 derece öne eğ, dizler hafif kırık, omurga dümdüz nötr.",
        "phase": "1. 45° Eğimli Kurulum"
      },
      {
        "badge": "action",
        "desc": "Dirsekleri geriye ve yukarı doğru çekerek barı göbek deliği hizasına doğru getir.",
        "phase": "2. Göbek Deliğine Çekiş"
      },
      {
        "badge": "finish",
        "desc": "Tepe noktada kürek kemiklerini birbirine yapıştır. 1 saniye sık ve kontrollü aşağı bırak.",
        "phase": "3. Kürek Kemiklerini Sıkıştırma"
      }
    ],
    "primaryMuscles": [
      "back"
    ],
    "secondaryMuscles": [
      "shoulders",
      "biceps"
    ],
    "tags": [
      "upper_pull",
      "upper"
    ],
    "weightKey": "pull",
    "primarySubMuscles": "Orta Sırt, Kanatlar",
    "secondarySubMuscles": "Alt Sırt & Bel, Üst Sırt & Trapez, Arka Omuz, Pazı Dış Baş, Ön Kol & Dış Pazı",
    "biomechanicalProof": "Kalçadan öne eğilerek ağır barı karna çekmek orta sırt ve kanatları büyütürken, eğik gövdeyi sabit tutmak için alt sırt ve bel kaslarını da güçlü çalıştırır.",
    "fitCategory": "row",
    "fitName": "bent_over_row_with_barbell",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "LATS",
      "TRAPS"
    ],
    "garminSecondaryMuscles": [
      "BICEPS",
      "LOWER_BACK",
      "SHOULDERS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "pull",
    "cue": "Dirsekleri gövdeye yapıştır, belden savurma yapmadan sadece ön kolları bükerek barı göğse doğru kıvır.",
    "diagram": "assets/diagrams/seq_biceps_curl.svg",
    "equipment": "barbell",
    "id": "bb_biceps_curl",
    "isComplex": false,
    "mechanic": "isolation",
    "muscle": "Pazı İç Baş, Pazı Dış Baş",
    "name": "Barbell Curl",
    "positions": [
      {
        "badge": "setup",
        "desc": "Barı omuz genişliğinde alttan tut. Dirsekler gövdeye yapışık, omuzlar geride ve sabit.",
        "phase": "1. Dik Duruş & Tutuş"
      },
      {
        "badge": "action",
        "desc": "Belden hiç momentum almadan sadece ön kolları bükerek barı göğüs hizasına doğru kaldır.",
        "phase": "2. Dirsek Sabit Kıvırma"
      },
      {
        "badge": "finish",
        "desc": "Tepe noktada biceps kaslarını taş gibi sık. 3 saniyede yavaşça başlangıç pozisyonuna indir.",
        "phase": "3. Tepe Biceps Sıkıştırma"
      }
    ],
    "primaryMuscles": [
      "biceps"
    ],
    "secondaryMuscles": [],
    "tags": [
      "upper_pull",
      "upper"
    ],
    "weightKey": "",
    "primarySubMuscles": "Pazı İç Baş, Pazı Dış Baş",
    "secondarySubMuscles": "Ön Kol & Dış Pazı",
    "biomechanicalProof": "Düz barla avuç içleri tam yukarı bakarak iki elle ağır kaldırmak, özellikle kolun ön/iç dolgunluğunu veren biceps iç ve dış kısmına en yüksek yükü bindirir.",
    "fitCategory": "curl",
    "fitName": "barbell_biceps_curl",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "BICEPS"
    ],
    "garminSecondaryMuscles": [
      "FOREARM"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "push",
    "cue": "Elleri omuz genişliğinde dar tut, inişte dirsekleri gövdeye yapışık tutarak ağırlığı triceps ile presle.",
    "diagram": "assets/diagrams/seq_floor_press.svg",
    "equipment": "barbell",
    "id": "bb_close_grip_bench",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Arka Kol Dış Baş, Arka Kol Alt Baş",
    "name": "Dar Tutuş Bench",
    "positions": [
      {
        "badge": "setup",
        "desc": "Sehpaya uzan. Barı omuz genişliğinde (bilekleri kırmayacak makul darlıkta) kavra, kürek kemiklerini sabitle.",
        "phase": "1. Dar Tutuş Kurulumu"
      },
      {
        "badge": "action",
        "desc": "Dirsekleri dışa açmadan gövdeye sürtünürcesine yapışık tutarak barı alt göğse indir.",
        "phase": "2. Gövdeye Yapışık İniş"
      },
      {
        "badge": "finish",
        "desc": "Triceps kaslarıyla patlayıcı itiş yap ve tepe noktada kolları düzleştirerek kilitlen.",
        "phase": "3. Triceps Kilitlemesi"
      }
    ],
    "primaryMuscles": [
      "triceps"
    ],
    "secondaryMuscles": [
      "chest",
      "shoulders"
    ],
    "tags": [
      "upper_push",
      "upper"
    ],
    "weightKey": "press",
    "primarySubMuscles": "Arka Kol Dış Baş, Arka Kol Alt Baş",
    "secondarySubMuscles": "Orta Göğüs, Ön Omuz, Arka Kol Uzun Baş",
    "biomechanicalProof": "Barı dar tutup dirsekleri gövdeye yakın indirip itmek, göğsün yükünü azaltır ve arka kolun dış ile alt kısmına çok yüksek itiş gücü bindirir.",
    "fitCategory": "bench_press",
    "fitName": "close_grip_barbell_bench_press",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "TRICEPS"
    ],
    "garminSecondaryMuscles": [
      "CHEST",
      "SHOULDERS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "pull",
    "cue": "Bacak pedine sıkıca otur, barı üst göğse doğru dirsekleri kaburgalara çekerek indir, arkaya aşırı yatma.",
    "diagram": "assets/diagrams/seq_incline_row.svg",
    "equipment": "machine",
    "id": "mach_lat_pulldown",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Kanatlar",
    "name": "Lat Pulldown",
    "positions": [
      {
        "badge": "setup",
        "desc": "Dizleri pedin altına sabitle. Barı omuzdan geniş tutuşla kavra, göğsü dik tut.",
        "phase": "1. Makineye Yerleşim"
      },
      {
        "badge": "action",
        "desc": "Dirsekleri aşağı ve geriye doğru yönlendirerek barı köprücük kemiğinin hemen altına çek.",
        "phase": "2. Üst Göğse Çekiş"
      },
      {
        "badge": "finish",
        "desc": "Tepe noktada kanat kaslarını tam sık. Ağırlığı kontrollü biçimde yukarı serbest bırak.",
        "phase": "3. Kanat Sıkıştırma"
      }
    ],
    "primaryMuscles": [
      "back"
    ],
    "secondaryMuscles": [
      "shoulders",
      "biceps"
    ],
    "tags": [
      "upper_pull",
      "upper"
    ],
    "weightKey": "pull",
    "primarySubMuscles": "Kanatlar",
    "secondarySubMuscles": "Orta Sırt, Arka Omuz, Pazı Dış Baş, Ön Kol & Dış Pazı",
    "biomechanicalProof": "Yukarıdaki barı göğse doğru çekmek, sırta genişlik (V görünümü) veren kanat kaslarını doğrudan çalıştırır; çekiş sırasında biceps ve ön kollar yardımcı olur.",
    "fitCategory": "pull_up",
    "fitName": "lat_pulldown",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "LATS"
    ],
    "garminSecondaryMuscles": [
      "BICEPS",
      "TRAPS",
      "SHOULDERS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "pull",
    "cue": "Ayakları platforma bas, sırtı dik tut, tutacağı göbek deliğine doğru kürek kemiklerini birbirine yapıştırarak çek.",
    "diagram": "assets/diagrams/seq_incline_row.svg",
    "equipment": "machine",
    "id": "mach_cable_row",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Orta Sırt, Kanatlar",
    "name": "Kablo Row",
    "positions": [
      {
        "badge": "setup",
        "desc": "Sehpaya otur, ayakları platforma sağlam bas, dizler hafif kırık. V-tutacağı kavra, omurga dimdik.",
        "phase": "1. Oturak & Platform Kurulumu"
      },
      {
        "badge": "action",
        "desc": "Gövdeyi geriye savurmadan dirsekleri geriye çekerek tutacağı alt karına getir.",
        "phase": "2. Göbek Deliğine Çekiş"
      },
      {
        "badge": "finish",
        "desc": "Kürek kemiklerini arkada yapıştır, 1 saniye sık ve kontrollü olarak kolları uzat.",
        "phase": "3. Sırt Kaslarını Kilitleme"
      }
    ],
    "primaryMuscles": [
      "back"
    ],
    "secondaryMuscles": [
      "shoulders",
      "biceps"
    ],
    "tags": [
      "upper_pull",
      "upper"
    ],
    "weightKey": "pull",
    "primarySubMuscles": "Orta Sırt, Kanatlar",
    "secondarySubMuscles": "Arka Omuz, Pazı Dış Baş, Ön Kol & Dış Pazı",
    "biomechanicalProof": "Oturarak kabloyu karnına doğru çekerken omuzları geriye alıp kürek kemiklerini birbirine yaklaştırmak, orta sırt kalınlığını ve kanatları birlikte çalıştırır.",
    "fitCategory": "row",
    "fitName": "cable_row_standing",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "LATS",
      "TRAPS"
    ],
    "garminSecondaryMuscles": [
      "BICEPS",
      "LOWER_BACK",
      "SHOULDERS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "pull",
    "cue": "Halatı göz hizasından tut, dirsekleri yüksekte dışa açarak halatın ortasını alnına doğru çek ve arka omuzu sık.",
    "diagram": "assets/diagrams/seq_lateral_raise.svg",
    "equipment": "machine",
    "id": "mach_face_pull",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Arka Omuz",
    "name": "Face Pull",
    "positions": [
      {
        "badge": "setup",
        "desc": "Halatı göz hizasında kavra, başparmaklar arkaya baksın. Geriye bir adım at, dizler hafif kırık.",
        "phase": "1. Halat Tutuş & Adım"
      },
      {
        "badge": "action",
        "desc": "Dirsekleri yüksek ve geriye çekerek halatın ortasını burnuna/alnına doğru yaklaştır.",
        "phase": "2. Dirsekler Yüksek Çekiş"
      },
      {
        "badge": "finish",
        "desc": "Dip noktada elleri kulak yanına aç, arka omuz ve kürek kemiklerini taş gibi sık.",
        "phase": "3. Dış Rotasyon & Kilit"
      }
    ],
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "back"
    ],
    "tags": [
      "upper_pull",
      "upper",
      "posture"
    ],
    "weightKey": "",
    "primarySubMuscles": "Arka Omuz",
    "secondarySubMuscles": "Orta Sırt, Üst Sırt & Trapez",
    "biomechanicalProof": "Halatı yüzüne doğru çekip elleri iki yana açmak, duruşu dikleştiren arka omuzları, kürek kemiği çevresini ve omuz eklemini koruyan iç denge kaslarını doğrudan çalıştırır.",
    "fitCategory": "row",
    "fitName": "face_pull",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "SHOULDERS",
      "TRAPS"
    ],
    "garminSecondaryMuscles": [
      "BICEPS",
      "LATS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "push",
    "cue": "Dirseklerde hafif sabit açı tut, kolları büyük bir ağaca sarılır gibi göğsün önünde birleştir.",
    "diagram": "assets/diagrams/seq_floor_press.svg",
    "equipment": "machine",
    "id": "mach_cable_crossover",
    "isComplex": false,
    "mechanic": "isolation",
    "muscle": "Orta Göğüs, Alt Göğüs",
    "name": "Kablo Crossover",
    "positions": [
      {
        "badge": "setup",
        "desc": "Yüksek makaralardan tutacakları al, öne bir adım atarak gövdeyi hafif eğik sabitle.",
        "phase": "1. Kablo Arasında Duruş"
      },
      {
        "badge": "action",
        "desc": "Dirsek açısını hiç bozmadan kolları öne ve aşağı doğru geniş bir yay çizerek kapat.",
        "phase": "2. Ağaca Sarılma Hareketi"
      },
      {
        "badge": "finish",
        "desc": "Eller göğüs önünde buluştuğunda göğüs kaslarını 1-2 saniye sık, yavaşça geriye aç.",
        "phase": "3. Göğüs Zirve Sıkışması"
      }
    ],
    "primaryMuscles": [
      "chest"
    ],
    "secondaryMuscles": [
      "shoulders"
    ],
    "tags": [
      "upper_push",
      "upper"
    ],
    "weightKey": "",
    "primarySubMuscles": "Orta Göğüs",
    "secondarySubMuscles": "Ön Omuz",
    "biomechanicalProof": "Dirsekleri büküp açmadan kolları önde birbirine kavuşturmak (sarılmak gibi), tricepsi devre dışı bırakır ve doğrudan orta ile iç göğüs liflerini sıkıştırır.",
    "fitCategory": "flye",
    "fitName": "cable_crossover",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "CHEST"
    ],
    "garminSecondaryMuscles": [
      "SHOULDERS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "push",
    "cue": "Dirsekleri pedlere veya tutacaklara yerleştir, omuzları geride tutarak göğüs kaslarınla kolları önde kapat.",
    "diagram": "assets/diagrams/seq_floor_press.svg",
    "equipment": "machine",
    "id": "mach_pec_deck",
    "isComplex": false,
    "mechanic": "isolation",
    "muscle": "Orta Göğüs",
    "name": "Pec Deck Kelebek",
    "positions": [
      {
        "badge": "setup",
        "desc": "Koltuk yüksekliğini dirsekler omuz hizasından hafif aşağıda olacak şekilde ayarla. Sırtı mindere yapıştır.",
        "phase": "1. Makineye Yerleşim"
      },
      {
        "badge": "action",
        "desc": "Göğüs kaslarını kullanarak kolları önde birleştir, omuzların öne yuvarlanmasına izin verme.",
        "phase": "2. Önde Kapatma"
      },
      {
        "badge": "finish",
        "desc": "Önde 1 saniye göğsü tam kasılmayla sık. Yavaşça göğüs kasları esneyene kadar başlangıca dön.",
        "phase": "3. Zirve Kasılma & Esneme"
      }
    ],
    "primaryMuscles": [
      "chest"
    ],
    "secondaryMuscles": [
      "shoulders"
    ],
    "tags": [
      "upper_push",
      "upper"
    ],
    "weightKey": "",
    "primarySubMuscles": "Orta Göğüs",
    "secondarySubMuscles": "Ön Omuz",
    "biomechanicalProof": "Makinede oturarak kolları önde birleştirmek, kol kaslarını yormadan sadece orta ve iç göğsü izole şekilde çalıştırır.",
    "fitCategory": "flye",
    "fitName": "cable_crossover",
    "fitNote": "Pec Deck",
    "garminPrimaryMuscles": [
      "CHEST"
    ],
    "garminSecondaryMuscles": [
      "SHOULDERS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "push",
    "cue": "Dirsekleri gövdeye yapıştır, halatı aşağı iterken dip noktada uçlarını yana doğru açarak triceps kaslarını kilitle.",
    "diagram": "assets/diagrams/seq_skull_crusher.svg",
    "equipment": "machine",
    "id": "mach_triceps_pushdown",
    "isComplex": false,
    "mechanic": "isolation",
    "muscle": "Arka Kol Dış Baş, Arka Kol Alt Baş",
    "name": "Halat Triceps Pushdown",
    "positions": [
      {
        "badge": "setup",
        "desc": "Halatı göğüs hizasında tut. Dirsekleri kaburgalara yapıştır, gövdeyi hafifçe öne eğ.",
        "phase": "1. Halat Tutuş & Dirsek Kilidi"
      },
      {
        "badge": "action",
        "desc": "Dirsekleri hiç oynatmadan sadece ön kolları aşağı doğru it.",
        "phase": "2. Aşağı İtiş"
      },
      {
        "badge": "finish",
        "desc": "Dip noktada halatın uçlarını yana doğru ayırarak triceps kaslarını taş gibi sık.",
        "phase": "3. Halat Uçlarını Açma & Kilit"
      }
    ],
    "primaryMuscles": [
      "triceps"
    ],
    "secondaryMuscles": [],
    "tags": [
      "upper_push",
      "upper"
    ],
    "weightKey": "",
    "primarySubMuscles": "Arka Kol Dış Baş, Arka Kol Alt Baş",
    "secondarySubMuscles": "Arka Kol Uzun Baş",
    "biomechanicalProof": "Dirsekleri bel yanında sabit tutup halatı aşağı itmek ve en altta iki yana açmak, arka kolun dış (at nalı) kısmını ve alt kısmını tam sıkıştırır.",
    "fitCategory": "triceps_extension",
    "fitName": "triceps_pressdown",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "TRICEPS"
    ],
    "garminSecondaryMuscles": [],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "pull",
    "cue": "Düşük makarada düz barı tut, dirsekleri sabit tutarak kablonun sürekli geriliminde biceps kaslarını sık.",
    "diagram": "assets/diagrams/seq_biceps_curl.svg",
    "equipment": "machine",
    "id": "mach_cable_biceps",
    "isComplex": false,
    "mechanic": "isolation",
    "muscle": "Pazı İç Baş, Pazı Dış Baş",
    "name": "Kablo Biceps Curl",
    "positions": [
      {
        "badge": "setup",
        "desc": "Alt makaradaki barı alttan tut, 1 adım geriye çekil. Dirsekler gövdeye yapışık, dik dur.",
        "phase": "1. Düşük Makara Kurulumu"
      },
      {
        "badge": "action",
        "desc": "Kablo direncine karşı dirsekleri oynatmadan barı göğüs hizasına doğru kaldır.",
        "phase": "2. Sürekli Gerilimle Kıvırma"
      },
      {
        "badge": "finish",
        "desc": "Tepe noktada biceps kaslarını tam sık. Negatif fazda ağırlığı yavaşça aşağı bırak.",
        "phase": "3. Tepe Kasılma"
      }
    ],
    "primaryMuscles": [
      "biceps"
    ],
    "secondaryMuscles": [],
    "tags": [
      "upper_pull",
      "upper"
    ],
    "weightKey": "",
    "primarySubMuscles": "Pazı İç Baş, Pazı Dış Baş",
    "secondarySubMuscles": "Ön Kol & Dış Pazı",
    "biomechanicalProof": "Kablo makarası hareketin en altında da en üstünde de yükü hiç boşaltmadığı için bicepsin iç ve dış kısmında kesintisiz yanma ve gerilim sağlar.",
    "fitCategory": "curl",
    "fitName": "cable_biceps_curl",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "BICEPS"
    ],
    "garminSecondaryMuscles": [
      "FOREARM"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "legs_quad",
    "cue": "Diz eklemini makinenin dönme noktasıyla hizala, bacakları yukarı uzatıp tepe noktada kuadrisepsi taş gibi sık.",
    "diagram": "assets/diagrams/seq_leg_extension.svg",
    "equipment": "machine",
    "id": "mach_leg_extension",
    "isComplex": false,
    "mechanic": "isolation",
    "muscle": "Orta Ön Bacak, Dış Ön Bacak, İç Ön Bacak",
    "name": "Leg Extension",
    "positions": [
      {
        "badge": "setup",
        "desc": "Pedi kaval kemiğinin alt kısmına ayarla. Sırtı mindere yasla, yan tutacakları sıkıca kavra.",
        "phase": "1. Makine Ayarı"
      },
      {
        "badge": "action",
        "desc": "Sadece diz eklemini kullanarak bacakları yukarı doğru düzleştir.",
        "phase": "2. Bacakları Yukarı Uzatma"
      },
      {
        "badge": "finish",
        "desc": "Tepe noktada ön bacak kaslarını 1-2 saniye taş gibi sık, yavaşça kontrollü aşağı indir.",
        "phase": "3. Zirve Kuadriseps Kilidi"
      }
    ],
    "primaryMuscles": [
      "quads"
    ],
    "secondaryMuscles": [],
    "tags": [
      "legs",
      "lower"
    ],
    "weightKey": "",
    "primarySubMuscles": "Orta Ön Bacak, Dış Ön Bacak, İç Ön Bacak",
    "secondarySubMuscles": "",
    "biomechanicalProof": "Oturarak sadece dizleri düzleştirmek, başka hiçbir kası karıştırmadan ön bacağın orta, dış ve diz üstü iç kısmını tek başına izole eder.",
    "fitCategory": "banded_exercises",
    "fitName": "leg_extension",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "QUADS"
    ],
    "garminSecondaryMuscles": [],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "legs_hinge",
    "cue": "Pedi aşil tendonunun hemen üzerine ayarla, topukları kalçaya doğru bükerek hamstring kaslarını sık.",
    "diagram": "assets/diagrams/seq_leg_curl.svg",
    "equipment": "machine",
    "id": "mach_leg_curl",
    "isComplex": false,
    "mechanic": "isolation",
    "muscle": "Diz Büken Arka Bacak",
    "name": "Leg Curl",
    "positions": [
      {
        "badge": "setup",
        "desc": "Minderde yerleş, döner pedi aşil tendonunun hemen üzerine oturt. Tutacakları kavra.",
        "phase": "1. Minder & Ped Kurulumu"
      },
      {
        "badge": "action",
        "desc": "Kalçayı mindere yapışık tutarak ayakları geriye ve kalçaya doğru güçlüce bük.",
        "phase": "2. Kalçaya Doğru Büküş"
      },
      {
        "badge": "finish",
        "desc": "Tepe noktada arka bacakları tam sıkıştır. Ağırlığı 3 saniyede kontrollü olarak serbest bırak.",
        "phase": "3. Hamstring Sıkıştırma"
      }
    ],
    "primaryMuscles": [
      "hamstrings"
    ],
    "secondaryMuscles": [
      "calves"
    ],
    "tags": [
      "legs",
      "lower"
    ],
    "weightKey": "",
    "primarySubMuscles": "Diz Büken Arka Bacak",
    "secondarySubMuscles": "Arka Bacak, Üst Baldır",
    "biomechanicalProof": "Makinede sadece dizleri bükmek, eğilme hareketlerinde (RDL) tam çalışmayan arka bacağın diz üstü alt kısmını da doğrudan ve izole çalıştırır.",
    "fitCategory": "leg_curl",
    "fitName": "leg_curl",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "HAMSTRINGS"
    ],
    "garminSecondaryMuscles": [],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "core",
    "cue": "Yüksek makaradan tutacağı çift elle kavra, kolları düz tutarak gövde rotasyonuyla zıt diz yönüne çapraz çek.",
    "diagram": "assets/diagrams/seq_russian_twist.svg",
    "equipment": "machine",
    "id": "mach_cable_woodchopper",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Yan Karın, Derin İç Karın",
    "name": "Kablo Woodchopper",
    "positions": [
      {
        "badge": "setup",
        "desc": "Makaraya yan dur, tutacağı çift elle yukarıda kavra. Ayaklar omuz genişliği, karın kilitli.",
        "phase": "1. Yüksek Makara & Çapraz Duruş"
      },
      {
        "badge": "action",
        "desc": "Kolları neredeyse düz tutarak kabloyu yukarıdan aşağıya ve zıt dize doğru çapraz çek.",
        "phase": "2. Çapraz Eksen Rotasyonu"
      },
      {
        "badge": "finish",
        "desc": "Dip noktada oblik kaslarını sık, kontrollü bir şekilde başlangıç noktasına geri dön.",
        "phase": "3. Yan Karın Kilidi"
      }
    ],
    "primaryMuscles": [
      "core"
    ],
    "secondaryMuscles": [
      "shoulders",
      "glutes"
    ],
    "tags": [
      "core",
      "conditioning",
      "functional_fitness"
    ],
    "weightKey": "",
    "primarySubMuscles": "Yan Karın, Derin İç Karın",
    "secondarySubMuscles": "Ön Karın, Ön Omuz, Yan Kalça",
    "biomechanicalProof": "Kabloyu odun keser gibi çapraz çekip gövdeyi döndürmek, sağ ve sol yan karın kaslarını ile derin iç karın kasını güçlü şekilde çalıştırır.",
    "fitCategory": "chop",
    "fitName": "kneeling_woodchopper",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "OBLIQUES"
    ],
    "garminSecondaryMuscles": [
      "ABS",
      "SHOULDERS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "push",
    "cue": "Ayakları sehpa veya kutu üzerine koy, vücut eğimini koruyarak üst göğüs odaklı şınav çek.",
    "diagram": "assets/diagrams/seq_pushup.svg",
    "equipment": "bodyweight",
    "id": "bw_decline_pushup",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Üst Göğüs",
    "name": "Decline Şınav",
    "positions": [
      {
        "badge": "setup",
        "desc": "Ayakları sehpaya koy, eller yerde omuz genişliğinde. Gövde baştan topuğa düz, karın kilitli.",
        "phase": "1. Ayaklar Yüksekte Kurulum"
      },
      {
        "badge": "action",
        "desc": "Gövde açısını bozmadan başı ve göğsü ellerin arasına doğru kontrollü yaklaştır.",
        "phase": "2. Üst Göğse İniş"
      },
      {
        "badge": "finish",
        "desc": "Üst göğüs ve ön omuz kaslarıyla yeri iterek başlangıç pozisyonuna yüksel.",
        "phase": "3. Üst Göğüsten İtiş"
      }
    ],
    "primaryMuscles": [
      "chest"
    ],
    "secondaryMuscles": [
      "shoulders",
      "triceps",
      "core"
    ],
    "tags": [
      "upper_push"
    ],
    "weightKey": "",
    "primarySubMuscles": "Üst Göğüs",
    "secondarySubMuscles": "Orta Göğüs, Ön Omuz, Arka Kol Dış Baş, Arka Kol Alt Baş, Derin İç Karın",
    "biomechanicalProof": "Ayakları sehpaya koyup eller yerde şınav çekmek, vücut açısını yukarı eğimli (incline) prese çevirir ve yükü üst göğüs ile ön omuza bindirir.",
    "fitCategory": "push_up",
    "fitName": "decline_push_up",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "CHEST",
      "SHOULDERS"
    ],
    "garminSecondaryMuscles": [
      "ABS",
      "TRICEPS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "push",
    "cue": "Başparmak ve işaret parmaklarını göğüs altında elmas şeklinde birleştir, dirsekleri gövdeye yapışık tutarak it.",
    "diagram": "assets/diagrams/seq_diamond_pushup.svg",
    "equipment": "bodyweight",
    "id": "bw_diamond_pushup",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Arka Kol Dış Baş, Arka Kol Alt Baş",
    "name": "Elmas Şınav",
    "positions": [
      {
        "badge": "setup",
        "desc": "Elleri göğsün tam altında başparmak ve işaret parmakları birbirine değecek şekilde elmas yap.",
        "phase": "1. Elmas El Pozisyonu"
      },
      {
        "badge": "action",
        "desc": "Dirsekleri dışa açmadan gövdeye paralel bükerek göğsü ellerin üzerine indir.",
        "phase": "2. Dirsekler Gövdeye Bitişik İniş"
      },
      {
        "badge": "finish",
        "desc": "Triceps kaslarını sıkarak gövdeyi yukarı it ve tepe noktada kolları kilitle.",
        "phase": "3. Triceps Patlaması"
      }
    ],
    "primaryMuscles": [
      "triceps"
    ],
    "secondaryMuscles": [
      "chest",
      "shoulders",
      "core"
    ],
    "tags": [
      "upper_push"
    ],
    "weightKey": "",
    "primarySubMuscles": "Arka Kol Dış Baş, Arka Kol Alt Baş",
    "secondarySubMuscles": "Orta Göğüs, Ön Omuz, Derin İç Karın",
    "biomechanicalProof": "Eller göğüs altında birbirine yakın (elmas şeklinde) şınav çekildiğinde dirsekler tamamen bükülüp açılır; arka kolu en sert çalıştıran vücut ağırlığı hareketidir.",
    "fitCategory": "push_up",
    "fitName": "diamond_push_up",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "CHEST",
      "TRICEPS"
    ],
    "garminSecondaryMuscles": [
      "ABS",
      "SHOULDERS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "push",
    "cue": "Paralel barlarda gövdeyi 30° öne eğ, dirsekler 90° olana kadar kontrollü in ve tepeye kilitlen.",
    "diagram": "assets/exercises/bw_dips.gif",
    "equipment": "bodyweight",
    "id": "bw_dips",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Alt Göğüs, Arka Kol Dış Baş, Arka Kol Alt Baş",
    "name": "Dips",
    "positions": [
      {
        "badge": "setup",
        "desc": "Paralel barlara asıl, kollar düz. Omuzları aşağı bastır, gövdeyi hafifçe öne eğ (30 derece).",
        "phase": "1. Barlarda Kilitlenme"
      },
      {
        "badge": "action",
        "desc": "Dirsekleri 90 derece bükülene kadar kontrollü alçal. Dirseklerin dışa fazla açılmasına izin verme.",
        "phase": "2. 90° Derin İniş"
      },
      {
        "badge": "finish",
        "desc": "Barları güçlüce aşağı iterek tepe noktaya yüksel, kolları düzleştir ve göğsü sık.",
        "phase": "3. Göğüs & Triceps İtişi"
      }
    ],
    "primaryMuscles": [
      "chest",
      "triceps"
    ],
    "secondaryMuscles": [
      "shoulders"
    ],
    "tags": [
      "upper_push",
      "upper"
    ],
    "weightKey": "",
    "primarySubMuscles": "Alt Göğüs, Arka Kol Dış Baş, Arka Kol Alt Baş",
    "secondarySubMuscles": "Orta Göğüs, Ön Omuz",
    "biomechanicalProof": "Gövdeyi hafif öne eğerek paralel barda kendini yukarı itmek, göğsün alt çizgisini (alt göğüs) ve arka kolun dış/alt kısmını çok yoğun çalıştırır.",
    "fitCategory": "triceps_extension",
    "fitName": "body_weight_dip",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "TRICEPS"
    ],
    "garminSecondaryMuscles": [
      "CHEST",
      "SHOULDERS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "push",
    "cue": "Eller omuz genişliğinde arkadaki sehpada, bacaklar öne uzatılmış. Sırtı sehpaya yakın tutarak dirsekleri 90° bük ve arka kolla it.",
    "diagram": "assets/opengym/stills/1399.webp",
    "equipment": "bodyweight",
    "id": "bw_bench_dips",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Arka Kol Dış Baş, Arka Kol Alt Baş",
    "name": "Sehpada Dips",
    "positions": [
      {
        "badge": "setup",
        "desc": "Avuç içleri öne bakacak şekilde sehpanın kenarını kavra, topuklar yerde bacaklar düz veya hafif bükülü.",
        "phase": "1. Sehpa Duruşu"
      },
      {
        "badge": "action",
        "desc": "Kalçayı sehpanın önüne yakın tutarak dirsekler 90 derece olana dek kontrollü in; omuzları öne düşürme.",
        "phase": "2. Kontrollü 90° İniş"
      },
      {
        "badge": "finish",
        "desc": "Avuç içleriyle sehpayı iterek arka kolları sıkıp başlangıca yüksel.",
        "phase": "3. Arka Kol İtişi"
      }
    ],
    "primaryMuscles": [
      "triceps"
    ],
    "secondaryMuscles": [
      "shoulders"
    ],
    "tags": [
      "upper_push",
      "upper"
    ],
    "weightKey": "",
    "primarySubMuscles": "Arka Kol Dış Baş, Arka Kol Alt Baş",
    "secondarySubMuscles": "Ön Omuz",
    "biomechanicalProof": "Eller sırt arkasında sehpadayken gövde dik kalır; yük alt göğüs yerine doğrudan arka kol (triceps) ve ön omuz üzerine biner.",
    "fitCategory": "triceps_extension",
    "fitName": "bench_dip",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "TRICEPS"
    ],
    "garminSecondaryMuscles": [
      "SHOULDERS"
    ],
    "garminMatchType": "exact_verified",
    "searchAliases": "Sehpada Dips (Bench Dips)"
  },
  {
    "category": "pull",
    "cue": "Barı omuzdan geniş kavra, sallanmadan göğsü bara doğru yükselt, çene barı geçince kanatları sık.",
    "diagram": "assets/diagrams/seq_chinup.svg",
    "equipment": "bodyweight",
    "id": "bw_pullup",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Kanatlar",
    "name": "Barfiks",
    "positions": [
      {
        "badge": "setup",
        "desc": "Barı omuzdan geniş tutuşla kavra. Kürek kemiklerini aşağı bastırarak omuzları kilitle, bacaklar sabit.",
        "phase": "1. Asılma & Skapular Kilit"
      },
      {
        "badge": "action",
        "desc": "Dirsekleri kaburgalara doğru çekerek göğsü bara yükselt. Bacakları savurma veya sallanma.",
        "phase": "2. Göğsü Bara Çekiş"
      },
      {
        "badge": "finish",
        "desc": "Çene barın üzerine çıktığında kanat kaslarını 1 saniye taş gibi sık. Kontrollü biçimde tam uzanışa in.",
        "phase": "3. Çene Üstte & Kanat Kilit"
      }
    ],
    "primaryMuscles": [
      "back"
    ],
    "secondaryMuscles": [
      "shoulders",
      "biceps",
      "core"
    ],
    "tags": [
      "upper_pull",
      "upper"
    ],
    "weightKey": "",
    "primarySubMuscles": "Kanatlar",
    "secondarySubMuscles": "Orta Sırt, Arka Omuz, Pazı Dış Baş, Ön Kol & Dış Pazı, Ön Karın",
    "biomechanicalProof": "Avuç içleri karşıya bakacak şekilde geniş tutuşla barfiks çekmek, bicepsin yardımını azaltıp bütün yükü üst ve dış kanat kaslarına bindirir.",
    "fitCategory": "pull_up",
    "fitName": "pull_up",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "LATS",
      "TRAPS"
    ],
    "garminSecondaryMuscles": [
      "BICEPS",
      "FOREARM",
      "SHOULDERS"
    ],
    "garminMatchType": "exact_verified",
    "searchAliases": "Barfiks (Pull-Up)"
  },
  {
    "category": "legs_quad",
    "cue": "Kolları önde dengede tut, topuklar yerden ayrılmadan kalçayı diz seviyesinin altına kadar derin indir.",
    "diagram": "assets/diagrams/seq_db_squat.svg",
    "equipment": "bodyweight",
    "id": "bw_air_squat",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Dış Ön Bacak, İç Ön Bacak",
    "name": "Air Squat",
    "positions": [
      {
        "badge": "setup",
        "desc": "Ayaklar omuz genişliğinde, uçlar 20 derece dışa dönük. Kollar önde dengede, göğüs dik.",
        "phase": "1. Ayakta Denge Kurulumu"
      },
      {
        "badge": "action",
        "desc": "Kalçayı geriye ve aşağı batırarak paralel seviyenin altına in, dizleri ayak uçları yönünde aç.",
        "phase": "2. Derin Çömelme (Full ROM)"
      },
      {
        "badge": "finish",
        "desc": "Tüm tabanla yeri iterek doğrul, tepe noktada kalçayı ve ön bacakları sık.",
        "phase": "3. Tabanla Yeri İtiş"
      }
    ],
    "primaryMuscles": [
      "quads"
    ],
    "secondaryMuscles": [
      "glutes",
      "core"
    ],
    "tags": [
      "legs",
      "lower"
    ],
    "weightKey": "",
    "primarySubMuscles": "Dış Ön Bacak, İç Ön Bacak",
    "secondarySubMuscles": "Ana Kalça, Derin İç Karın",
    "biomechanicalProof": "Kendi vücut ağırlığınla tam çömelip kalkmak, ön bacak ve kalça kaslarını doğal hareket açıklığında çalıştırır.",
    "fitCategory": "squat",
    "fitName": "air_squat",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "QUADS",
      "GLUTES"
    ],
    "garminSecondaryMuscles": [
      "HAMSTRINGS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "core",
    "cue": "Barfiks barında asılıyken gövdeyi sallamadan dizleri göğse doğru çek, pelvisi yukarı yuvarlayarak alt karını sık.",
    "diagram": "assets/diagrams/seq_leg_raise.svg",
    "equipment": "bodyweight",
    "id": "bw_hanging_knee_raise",
    "isComplex": false,
    "mechanic": "isolation",
    "muscle": "Ön Karın",
    "name": "Barda Dize Çekme",
    "positions": [
      {
        "badge": "setup",
        "desc": "Barfiks barına iki elle asıl. Omuzları aşağı bastırarak skapular kilit sağla, bacaklar düz.",
        "phase": "1. Barda Asılma"
      },
      {
        "badge": "action",
        "desc": "Gövdeyi sallamadan dizleri göğse doğru patlayıcı biçimde çek, pelvisi hafifçe yukarı yuvarla.",
        "phase": "2. Dizleri Göğse Çekiş"
      },
      {
        "badge": "finish",
        "desc": "Tepe noktada alt karını 1 saniye sık. Bacakları savurmadan kontrollüce başlangıca indir.",
        "phase": "3. Tepe Alt Karın Kilidi"
      }
    ],
    "primaryMuscles": [
      "core"
    ],
    "secondaryMuscles": [
      "quads",
      "biceps",
      "back"
    ],
    "tags": [
      "core"
    ],
    "weightKey": "",
    "primarySubMuscles": "Ön Karın",
    "secondarySubMuscles": "Derin İç Karın, Orta Ön Bacak, Ön Kol & Dış Pazı, Kanatlar",
    "biomechanicalProof": "Barda asılıyken dizleri göğse doğru çekip kalçayı yukarı kıvırmak, özellikle göbek deliğinin altındaki alt karın kaslarını doğrudan çalıştırır.",
    "fitCategory": "leg_raise",
    "fitName": "hanging_knee_raise",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "ABS",
      "QUADS"
    ],
    "garminSecondaryMuscles": [
      "HIPS",
      "FOREARM",
      "SHOULDERS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "core",
    "cue": "Sırtüstü yat, bel boşluğunu zemine sıfır boşlukla yapıştır, kolları ve bacakları hafif kaldırarak muz şeklinde kilitlen.",
    "diagram": "assets/diagrams/seq_plank_pull_through.svg",
    "equipment": "bodyweight",
    "id": "bw_hollow_body",
    "isComplex": false,
    "mechanic": "isolation",
    "muscle": "Ön Karın, Derin İç Karın",
    "name": "Hollow Body",
    "positions": [
      {
        "badge": "setup",
        "desc": "Sırtüstü uzan. Bel çukurunu mindere tamamen yapıştır (aradan kağıt bile geçmemeli).",
        "phase": "1. Bel Boşluğunu Sıfırlama"
      },
      {
        "badge": "action",
        "desc": "Kolları baş gerisinde, bacakları 15 cm yukarıda tutarak vücudu sığ bir muz şekline getir.",
        "phase": "2. Kollar & Bacaklar Havada"
      },
      {
        "badge": "finish",
        "desc": "Tüm karın duvarını taş gibi sıkarak nefes alıp verişi bozmadan belirlenen süre boyunca sabit kal.",
        "phase": "3. Statik Karın Zırhı"
      }
    ],
    "primaryMuscles": [
      "core"
    ],
    "secondaryMuscles": [
      "quads"
    ],
    "tags": [
      "core",
      "functional_fitness"
    ],
    "weightKey": "",
    "primarySubMuscles": "Ön Karın, Derin İç Karın",
    "secondarySubMuscles": "Yan Karın, Orta Ön Bacak",
    "biomechanicalProof": "Sırtüstü yatarken beli yere tam yapıştırıp kol ve bacakları yerden kesmek, ön karın (üst ve alt) ile derin iç karın kaslarını en zorlu açıda çalıştırır.",
    "fitCategory": "crunch",
    "fitName": "hollow_rock",
    "fitNote": "Hollow Hold",
    "garminPrimaryMuscles": [
      "ABS"
    ],
    "garminSecondaryMuscles": [
      "LOWER_BACK"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "core",
    "cue": "Dirsekler ve ayak parmak uçlarında vücudu cetvel gibi düz tut, karnı ve kalçayı taş gibi sıkarak beli koru.",
    "diagram": "assets/diagrams/seq_plank_pull_through.svg",
    "equipment": "bodyweight",
    "id": "bw_plank",
    "isComplex": false,
    "mechanic": "isolation",
    "muscle": "Derin İç Karın, Ön Karın",
    "name": "Plank",
    "positions": [
      {
        "badge": "setup",
        "desc": "Dirsekler omuzların tam altında yerde. Parmak uçlarında yüksel, boyun nötr, bakışlar yerde.",
        "phase": "1. Dirsek Kurulumu"
      },
      {
        "badge": "action",
        "desc": "Karın, kalça ve bacakları taş gibi sık. Belin aşağı çökmesine veya kalçanın yukarı dikilmesine ASLA izin verme.",
        "phase": "2. Cetvel Gibi Düz Hat"
      },
      {
        "badge": "finish",
        "desc": "Kürek kemiklerini tavana doğru hafifçe iterek sabit kal. Sakin ve derin diyafram nefesi al.",
        "phase": "3. Statik Direnç & Nefes"
      }
    ],
    "primaryMuscles": [
      "core"
    ],
    "secondaryMuscles": [
      "shoulders"
    ],
    "tags": [
      "core",
      "functional_fitness"
    ],
    "weightKey": "",
    "primarySubMuscles": "Derin İç Karın, Ön Karın",
    "secondarySubMuscles": "Yan Karın, Ön Omuz",
    "biomechanicalProof": "Dirsekler üzerinde vücudu düz tutarken belin çukurlaşmasına direnmek, karnı içe çeken derin korse kasını ve ön karın kaslarını baştan sona kilitler.",
    "fitCategory": "plank",
    "fitName": "plank",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "ABS"
    ],
    "garminSecondaryMuscles": [
      "SHOULDERS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "conditioning",
    "cue": "Hızla çömel, ayakları geriye atıp göğsü yere dokundur, ayakları geri çekip tavana doğru alkışla sıçra.",
    "diagram": "assets/diagrams/seq_escalera.svg",
    "equipment": "bodyweight",
    "id": "bw_burpee",
    "isComplex": true,
    "mechanic": "compound",
    "muscle": "Dış Ön Bacak, Ana Kalça, Orta Göğüs",
    "name": "Burpee",
    "positions": [
      {
        "badge": "setup",
        "desc": "Ayakta duruş. Hızlıca çömelerek elleri ayakların hemen önüne yere sağlam bas.",
        "phase": "1. Çömelme & El Basışı"
      },
      {
        "badge": "action",
        "desc": "Ayakları geriye fırlatıp şınav pozisyonuna geç, göğsü ve uylukları zemine hafifçe dokundur.",
        "phase": "2. Geriye Fırlayış & Göğüs Yere"
      },
      {
        "badge": "finish",
        "desc": "Yeri itip ayakları ellerin yanına çek, hemen tavana doğru eller baş üstünde sıçra.",
        "phase": "3. Toplanış & Havada Sıçrama"
      }
    ],
    "primaryMuscles": [
      "quads",
      "glutes",
      "chest"
    ],
    "secondaryMuscles": [
      "shoulders",
      "triceps",
      "core",
      "calves"
    ],
    "tags": [
      "full_body",
      "conditioning",
      "functional_fitness"
    ],
    "weightKey": "",
    "primarySubMuscles": "Dış Ön Bacak, Ana Kalça, Orta Göğüs",
    "secondarySubMuscles": "Ön Omuz, Arka Kol Alt Baş, Ön Karın, Üst Baldır",
    "biomechanicalProof": "Yere inip şınav çekmek göğüs, omuz ve tricepsi; ayakları karna çekip yukarı sıçramak ise karın, ön bacak, kalça ve kalfları çalıştırır.",
    "fitCategory": "total_body",
    "fitName": "burpee",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "ABS",
      "CHEST",
      "CALVES",
      "GLUTES",
      "HIPS",
      "QUADS"
    ],
    "garminSecondaryMuscles": [
      "SHOULDERS",
      "TRICEPS",
      "HAMSTRINGS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "core",
    "cue": "Yüksek şınav pozisyonunda kalçayı kaldırmadan dizleri sırayla koşar adım göğse çek.",
    "diagram": "assets/diagrams/seq_plank_pull_through.svg",
    "equipment": "bodyweight",
    "id": "bw_mountain_climber",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Ön Karın, Derin İç Karın",
    "name": "Mountain Climber",
    "positions": [
      {
        "badge": "setup",
        "desc": "Eller omuzların altında yüksek plank pozisyonu al. Gövde düz, kalça omuz hizasında sabit.",
        "phase": "1. Yüksek Şınav Kurulumu"
      },
      {
        "badge": "action",
        "desc": "Bir dizi göğse doğru patlayıcı şekilde çek, ayak ucunu yere değdirmeden geri gönder.",
        "phase": "2. Patlayıcı Diz Çekişi"
      },
      {
        "badge": "finish",
        "desc": "Hemen diğer dizi göğse çekerek ritmik ve seri bir koşu temposu yakala. Kalçayı havaya dikme.",
        "phase": "3. Ritmik Koşu Temposu"
      }
    ],
    "primaryMuscles": [
      "core"
    ],
    "secondaryMuscles": [
      "quads",
      "shoulders"
    ],
    "tags": [
      "core",
      "conditioning",
      "functional_fitness"
    ],
    "weightKey": "",
    "primarySubMuscles": "Ön Karın, Derin İç Karın",
    "secondarySubMuscles": "Orta Ön Bacak, Ön Omuz, Yan Karın",
    "biomechanicalProof": "Şınav duruşunda gövdeyi bozmadan dizleri hızla karna çekmek, ön/alt karın ve ön kalça kaslarını çalıştırırken nabzı hızla yükseltir.",
    "fitCategory": "plank",
    "fitName": "mountain_climber",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "ABS"
    ],
    "garminSecondaryMuscles": [
      "HIPS",
      "SHOULDERS",
      "TRICEPS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "push",
    "cue": "Dizler üzerinde dik dur, ağırlık plakasını iki elle kollarını bükmeden tut. Bacaklardan hiç savurmadan sadece omuz gücüyle omuz hizasına (paralel) kadar kaldır ve kontrollü indir.",
    "diagram": "assets/diagrams/seq_kneeling_plate_front_raise.svg",
    "equipment": "barbell",
    "id": "kneeling_plate_front_raise",
    "isComplex": false,
    "mechanic": "isolation",
    "muscle": "Ön Omuz",
    "name": "Diz Üstü Plaka Ön Omuz Kaldırış",
    "positions": [
      {
        "badge": "setup",
        "desc": "Dizlerinin üzerine dik otur/dur. Gövdeyi dik tut, kalçayı ve karnı sık. Ağırlık plakasını iki elle uylukların önünde kollar düz sarkıtarak kavra.",
        "phase": "1. Diz Üstü Dik Kurulum"
      },
      {
        "badge": "action",
        "desc": "Kolları dirsekten bükmeden, gövdeyi geriye savurmadan plakayı kontrollü şekilde öne ve yukarı doğru kaldır.",
        "phase": "2. Düz Kol Kaldırışı"
      },
      {
        "badge": "finish",
        "desc": "Plaka tam omuz hizasına (yere paralel) geldiğinde 1 saniye bekle, ön omuzlarını sık. Ardından 3 saniyede yavaşça başlangıca indir.",
        "phase": "3. Omuz Hizası Zirve & Kontrol"
      }
    ],
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "chest",
      "core"
    ],
    "tags": [
      "upper_push",
      "upper"
    ],
    "weightKey": "press",
    "primarySubMuscles": "Ön Omuz",
    "secondarySubMuscles": "Üst Göğüs, Derin İç Karın",
    "biomechanicalProof": "İki diz üstünde durmak belden hız almayı keser; plakayı önden yüz hizasına kaldırmak doğrudan ön omuz ve üst göğsü çalıştırır.",
    "fitCategory": "shoulder_press",
    "fitName": "weight_plate_front_raise",
    "fitNote": "Diz Üstü",
    "garminPrimaryMuscles": [
      "SHOULDERS",
      "CHEST"
    ],
    "garminSecondaryMuscles": [
      "TRAPS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "core",
    "cue": "Yarım diz üstü duruş al (bir diz yerde, diğer bacak 90° önde). Plakayı yerde olan dizinin kalça yanından başlatıp iki elle çapraz şekilde zıt omzun üstüne doğru fırlatır gibi savur, gövdeyi ve yan karnı sıkarak kilitle.",
    "diagram": "assets/diagrams/seq_half_kneeling_plate_chop.svg",
    "equipment": "barbell",
    "id": "half_kneeling_plate_chop",
    "isComplex": true,
    "mechanic": "compound",
    "muscle": "Yan Karın, Derin İç Karın",
    "name": "Diz Üstü Plaka Oduncu",
    "positions": [
      {
        "badge": "setup",
        "desc": "Bir dizin üzerinde dik dur, diğer ayak 90 derece bükülü olarak önde sağlam bassın (yarım diz üstü). Plakayı iki elle direksiyon gibi tutarak yerde olan dizinin kalça yanına doğru indir.",
        "phase": "1. Yarım Diz Üstü Kurulum (Alt Çapraz)"
      },
      {
        "badge": "action",
        "desc": "Kalçayı sabit tutarak yalnızca üst gövdeyi döndür; kolları dirsekten hafif gergin tutarak plakayı göğüs önünden zıt omza doğru çapraz bir hat boyunca yukarı çek.",
        "phase": "2. Çapraz Torasik Rotasyon"
      },
      {
        "badge": "finish",
        "desc": "Plaka zıt omuz hizasının yukarısına ulaştığında yan karın kaslarını taş gibi sık, 1 saniye bekle ve yavaşça başladığın kalça yanına indir.",
        "phase": "3. Zirve Çapraz Kilit"
      }
    ],
    "primaryMuscles": [
      "core"
    ],
    "secondaryMuscles": [
      "shoulders",
      "glutes"
    ],
    "tags": [
      "core",
      "upper_push",
      "conditioning",
      "functional_fitness"
    ],
    "weightKey": "",
    "primarySubMuscles": "Yan Karın, Derin İç Karın",
    "secondarySubMuscles": "Ön Karın, Ön Omuz, Yan Kalça",
    "biomechanicalProof": "Tek diz yerde durmak bacaklardan hız almayı engeller; plakayı çapraz savurup durdurmak sadece yan karın ve derin kor kaslarının gücüyle yapılır.",
    "fitCategory": "chop",
    "fitName": "half_kneeling_rotational_chop",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "OBLIQUES"
    ],
    "garminSecondaryMuscles": [
      "ABS"
    ],
    "garminMatchType": "exact_verified",
    "searchAliases": "Yarım Diz Üstü Plaka Oduncu (Woodchopper)"
  },
  {
    "category": "push",
    "cue": "Dambılları omuzda tutarak derin squat yap, kalkarken bacakların patlayıcı gücünü hiç kesmeden ağırlığı baş üstüne kilitle.",
    "diagram": "assets/diagrams/seq_thruster.svg",
    "equipment": "dumbbell",
    "id": "db_thruster",
    "isComplex": true,
    "mechanic": "compound",
    "muscle": "Dış Ön Bacak, İç Ön Bacak, Ana Kalça",
    "name": "Dambıl Thruster",
    "positions": [
      {
        "badge": "setup",
        "desc": "Ayaklar omuz genişliğinde, dambıllar omuz hizasında rack pozisyonunda, göğüs dik.",
        "phase": "1. Ön Rack Kurulumu"
      },
      {
        "badge": "action",
        "desc": "Kalçayı paralel altına indirerek derin squat yap, topuklardan patlayıcı kalkış başlat.",
        "phase": "2. Derin Squat & Patlama"
      },
      {
        "badge": "finish",
        "desc": "Bacakların momentumunu kollara aktararak dambılları baş üstünde kilitli durdur.",
        "phase": "3. Baş Üstü Kilit"
      }
    ],
    "primaryMuscles": [
      "quads",
      "glutes",
      "shoulders"
    ],
    "secondaryMuscles": [
      "triceps",
      "core"
    ],
    "tags": [
      "full_body",
      "legs",
      "conditioning",
      "functional_fitness"
    ],
    "weightKey": "press",
    "primarySubMuscles": "Dış Ön Bacak, İç Ön Bacak, Ana Kalça, Ön Omuz",
    "secondarySubMuscles": "Yan Omuz, Arka Kol Dış Baş, Arka Kol Alt Baş, Derin İç Karın, Üst Sırt & Trapez",
    "biomechanicalProof": "Dambıllarla tam çömelip kalkarken kazandığın hızla ağırlığı kesintisiz baş üstüne itmek; ön bacak, kalça, ön/yan omuz ve tricepsi aynı anda çalıştırır.",
    "fitCategory": "squat",
    "fitName": "dumbbell_thrusters",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "QUADS",
      "GLUTES",
      "SHOULDERS"
    ],
    "garminSecondaryMuscles": [
      "ABS",
      "CALVES",
      "CHEST",
      "HAMSTRINGS",
      "HIPS",
      "LOWER_BACK",
      "TRAPS",
      "TRICEPS",
      "FOREARM"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "push",
    "cue": "Dambıllar omuzdayken dizleri 20° hafifçe büküp yaylan, bacaklardan aldığın yaylanma gücüyle dambılları baş üstüne fırlat.",
    "diagram": "assets/diagrams/seq_db_press.svg",
    "equipment": "dumbbell",
    "id": "db_push_press",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Ön Omuz",
    "name": "Dambıl Push Press",
    "positions": [
      {
        "badge": "setup",
        "desc": "Ayaklar kalça genişliğinde dik dur, dambıllar omuz başlarında paralel, dirsekler önde.",
        "phase": "1. Omuz Kurulumu"
      },
      {
        "badge": "action",
        "desc": "Dizleri hafifçe büküp yaylan (dip), hemen ardından bacakları patlatarak dikey kuvvet üret.",
        "phase": "2. Bacak Yaylanması (Dip & Drive)"
      },
      {
        "badge": "finish",
        "desc": "Dambılları baş üstünde kollar dik olana kadar presle ve kilitlen.",
        "phase": "3. Dikey Kilitlenme"
      }
    ],
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "triceps",
      "quads",
      "core"
    ],
    "tags": [
      "upper_push",
      "upper",
      "functional_fitness"
    ],
    "weightKey": "press",
    "primarySubMuscles": "Ön Omuz",
    "secondarySubMuscles": "Yan Omuz, Arka Kol Dış Baş, Arka Kol Alt Baş, Dış Ön Bacak, Derin İç Karın",
    "biomechanicalProof": "Bacak itişiyle hız kazandırıp dambılları baş üstüne kilitlemek; ön/yan omuz, triceps ve bacak itiş gücünü aynı anda çalıştırır.",
    "fitCategory": "shoulder_press",
    "fitName": "dumbbell_push_press",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "SHOULDERS"
    ],
    "garminSecondaryMuscles": [
      "HIPS",
      "CHEST",
      "TRICEPS",
      "TRAPS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "push",
    "cue": "Dambıllar üzerinde tam şınav yapıp doğrul, kalçayı hiç sallamadan tek kolla dambılı kaburgana çek, ardından diğer kola geç.",
    "diagram": "assets/diagrams/seq_renegade_row.svg",
    "equipment": "dumbbell",
    "id": "db_renegade_pushup",
    "isComplex": true,
    "mechanic": "compound",
    "muscle": "Orta Göğüs, Kanatlar, Orta Sırt",
    "name": "Renegade Row + Şınav",
    "positions": [
      {
        "badge": "setup",
        "desc": "Eller köşeli dambıllarda yüksek plank pozisyonu, ayaklar omuzdan geniş.",
        "phase": "1. Yüksek Plank Duruşu"
      },
      {
        "badge": "action",
        "desc": "Göğsü yere yaklaştırarak tam şınav yap, yeri itip kalktıktan sonra bir dambılı kalçaya çek.",
        "phase": "2. Şınav & Tek Kol Row"
      },
      {
        "badge": "finish",
        "desc": "Dambılı yere indirip diğer kolla row yap. Gövdeyi asla yana yatırma.",
        "phase": "3. Karşı Kol Çekiş & Sıfırlama"
      }
    ],
    "primaryMuscles": [
      "back",
      "chest",
      "core"
    ],
    "secondaryMuscles": [
      "triceps",
      "shoulders",
      "biceps"
    ],
    "tags": [
      "upper_push",
      "upper_pull",
      "core",
      "functional_fitness"
    ],
    "weightKey": "press",
    "primarySubMuscles": "Orta Göğüs, Kanatlar, Orta Sırt, Yan Karın",
    "secondarySubMuscles": "Arka Kol Dış Baş, Arka Kol Alt Baş, Ön Omuz, Pazı Dış Baş, Derin İç Karın",
    "biomechanicalProof": "Şınav kısmında orta göğüs ve triceps iterken, tek kolla dambılı çektiğin kısımda kanat ve orta sırt çalışır; tek el üstünde dengede kalmak yan karın kaslarını ateşler.",
    "fitCategory": "push_up",
    "fitName": "push_up_and_row",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "CHEST",
      "LATS"
    ],
    "garminSecondaryMuscles": [
      "ABS",
      "SHOULDERS",
      "TRICEPS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "pull",
    "cue": "Dambılları kalça menteşesiyle bacak arasından patlayıcı çekerek omuza al (clean), ardından doğrudan baş üstüne presle.",
    "diagram": "assets/diagrams/seq_db_snatch.svg",
    "equipment": "dumbbell",
    "id": "db_clean_and_press",
    "isComplex": true,
    "mechanic": "compound",
    "muscle": "Ana Kalça, Arka Bacak, Ön Omuz",
    "name": "Dambıl Clean & Press",
    "positions": [
      {
        "badge": "setup",
        "desc": "Ayaklar omuz genişliğinde, dambıllar uyluk önünde, kalça geriye menteşeli.",
        "phase": "1. Kalça Menteşesi"
      },
      {
        "badge": "action",
        "desc": "Kalçayı patlatarak dambılları dikey çek, dirsekleri çevirip omuz hizasında yakala (clean).",
        "phase": "2. Patlayıcı Clean"
      },
      {
        "badge": "finish",
        "desc": "Beklemeden dambılları baş üstüne presle, kollar kilitlendiğinde yavaşça indir.",
        "phase": "3. Baş Üstü Pres"
      }
    ],
    "primaryMuscles": [
      "shoulders",
      "glutes",
      "hamstrings"
    ],
    "secondaryMuscles": [
      "triceps",
      "core"
    ],
    "tags": [
      "full_body",
      "power",
      "functional_fitness"
    ],
    "weightKey": "press",
    "primarySubMuscles": "Ana Kalça, Arka Bacak, Ön Omuz",
    "secondarySubMuscles": "Yan Omuz, Üst Sırt & Trapez, Orta Sırt, Arka Kol Dış Baş, Arka Kol Alt Baş, Ön Kol & Dış Pazı, Derin İç Karın",
    "biomechanicalProof": "İlk kısımda kalça ve sırt gücüyle omuza alınan dambıllar, ikinci kısımda omuz ve triceps gücüyle baş üstüne itilir.",
    "fitCategory": "olympic_lift",
    "fitName": "clean_and_press",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "QUADS",
      "HAMSTRINGS",
      "GLUTES",
      "TRAPS",
      "SHOULDERS"
    ],
    "garminSecondaryMuscles": [
      "CALVES",
      "SHOULDERS",
      "TRAPS",
      "BICEPS",
      "FOREARM",
      "LOWER_BACK",
      "ADDUCTORS",
      "TRICEPS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "legs_quad",
    "cue": "Öne derin lunge adımı at. İnişte elindeki plakayı öndeki bacağının yönüne doğru gövdeden çevir, toparlanırken merkeze dön.",
    "diagram": "assets/diagrams/seq_db_lunge.svg",
    "equipment": "barbell",
    "id": "lunge_with_twist",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "İç Ön Bacak, Dış Ön Bacak, Ana Kalça",
    "name": "Lunge + Gövde Rotasyonu",
    "positions": [
      {
        "badge": "setup",
        "desc": "Ayakta dik dur, ağırlık plakasını göğüs önünde iki elle tut.",
        "phase": "1. Dik Başlangıç"
      },
      {
        "badge": "action",
        "desc": "Öne doğru lunge adımı at, dizler 90 derecedeyken gövdeyi öndeki bacağın tarafına çevir.",
        "phase": "2. Lunge & Yan Rotasyon"
      },
      {
        "badge": "finish",
        "desc": "Gövdeyi merkeze döndür, ön topuktan patlayarak ayağa kalk ve diğer bacağa geç.",
        "phase": "3. Doğrulma & Değişim"
      }
    ],
    "primaryMuscles": [
      "quads",
      "glutes",
      "core"
    ],
    "secondaryMuscles": [],
    "tags": [
      "legs",
      "core",
      "lower",
      "functional_fitness"
    ],
    "weightKey": "squat",
    "primarySubMuscles": "İç Ön Bacak, Dış Ön Bacak, Ana Kalça, Yan Karın",
    "secondarySubMuscles": "Yan Kalça, Orta Ön Bacak, Derin İç Karın",
    "biomechanicalProof": "Öne adım atıp çömelirken gövdeyi öndeki bacak yönüne çevirmek; alt vücutta ön bacak ve kalçayı, üst vücutta ise yan karın kaslarını çalıştırır.",
    "fitCategory": "lunge",
    "fitName": "reverse_lunge_with_twist_and_overhead_reach",
    "fitNote": "Lunge+Twist",
    "garminPrimaryMuscles": [
      "QUADS",
      "GLUTES"
    ],
    "garminSecondaryMuscles": [
      "HAMSTRINGS",
      "SHOULDERS",
      "OBLIQUES"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "legs_quad",
    "cue": "Kutuya tek ayakla çıkarken ön topuktan güç al, tepe noktada doğrulurken zıt elindeki dambılı baş üstüne presle.",
    "diagram": "assets/diagrams/seq_db_lunge.svg",
    "equipment": "dumbbell",
    "id": "step_up_press",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "İç Ön Bacak, Dış Ön Bacak, Ana Kalça",
    "name": "Step-Up + Omuz Presi",
    "positions": [
      {
        "badge": "setup",
        "desc": "Bir ayak kutunun üzerinde sağlam, zıt eldeki dambıl omuz hizasında hazır.",
        "phase": "1. Kutuda Kurulum"
      },
      {
        "badge": "action",
        "desc": "Kutudaki topuktan güç alarak yukarı yüksel, aynı anda dambılı baş üstüne güçlüce presle.",
        "phase": "2. Yükseliş & Pres"
      },
      {
        "badge": "finish",
        "desc": "Kutunun üzerinde dik kilitlen, ardından yavaşça başlangıç pozisyonuna in.",
        "phase": "3. Kilit ve Kontrollü İniş"
      }
    ],
    "primaryMuscles": [
      "quads",
      "glutes",
      "shoulders"
    ],
    "secondaryMuscles": [
      "triceps",
      "core"
    ],
    "tags": [
      "legs",
      "upper_push",
      "lower",
      "functional_fitness"
    ],
    "weightKey": "squat",
    "primarySubMuscles": "İç Ön Bacak, Dış Ön Bacak, Ana Kalça, Ön Omuz",
    "secondarySubMuscles": "Yan Kalça, Yan Omuz, Arka Kol Alt Baş, Yan Karın",
    "biomechanicalProof": "Yüksek kutuya tek ayakla çıkarken ön bacak ve ana/yan kalça tüm vücudu yukarı kaldırır; tepede ağırlığı baş üstüne itmek ön ve yan omzu çalıştırır.",
    "fitCategory": "shoulder_press",
    "fitName": "single_arm_step_up_and_press",
    "fitNote": "Kombine",
    "garminPrimaryMuscles": [
      "QUADS",
      "GLUTES",
      "SHOULDERS"
    ],
    "garminSecondaryMuscles": [
      "HAMSTRINGS",
      "CHEST",
      "TRICEPS",
      "TRAPS",
      "HIPS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "push",
    "cue": "Barı köprücük kemiğinde (front rack) tutarak tam squat yap, kalkış momentumunu hiç kesmeden barı baş üstüne güçlüce presle.",
    "diagram": "assets/diagrams/seq_thruster.svg",
    "equipment": "barbell",
    "id": "bb_thruster",
    "isComplex": true,
    "mechanic": "compound",
    "muscle": "Dış Ön Bacak, İç Ön Bacak, Ana Kalça",
    "name": "Barbell Thruster",
    "positions": [
      {
        "badge": "setup",
        "desc": "Barı omuz ve köprücük kemiğinde dinlendir, dirsekler yüksekte. Göğsü dik tutarak kalçayı paralel altına indir.",
        "phase": "1. Front Rack & Çöküş"
      },
      {
        "badge": "action",
        "desc": "Topuklardan yeri iterek patlayıcı şekilde doğrul, kalça tam kilitlendiğinde dikey momentumu bara aktar.",
        "phase": "2. Patlayıcı Kalkış (Drive)"
      },
      {
        "badge": "finish",
        "desc": "Barı başın üzerinde tam kilitli tut, başı kolların arasından hafifçe öne alarak dikey çizgiyi tamamla.",
        "phase": "3. Baş Üstü Kilit (Lockout)"
      }
    ],
    "primaryMuscles": [
      "quads",
      "glutes",
      "shoulders"
    ],
    "secondaryMuscles": [
      "triceps",
      "core"
    ],
    "tags": [
      "full_body",
      "legs",
      "conditioning",
      "power",
      "functional_fitness"
    ],
    "weightKey": "press",
    "primarySubMuscles": "Dış Ön Bacak, İç Ön Bacak, Ana Kalça, Ön Omuz",
    "secondarySubMuscles": "Yan Omuz, Arka Kol Dış Baş, Arka Kol Alt Baş, Derin İç Karın, Üst Sırt & Trapez",
    "biomechanicalProof": "Omuzda barla tam çömelme (Front Squat) ve kalkarken baş üstü itiş; ön bacak, kalça, omuz ve tricepsi ağır yük altında birleştirir.",
    "fitCategory": "squat",
    "fitName": "thrusters",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "QUADS",
      "GLUTES",
      "SHOULDERS"
    ],
    "garminSecondaryMuscles": [
      "ABS",
      "CALVES",
      "CHEST",
      "HAMSTRINGS",
      "HIPS",
      "LOWER_BACK",
      "TRAPS",
      "TRICEPS",
      "FOREARM"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "pull",
    "cue": "Barı diz kapağı hizasından başlat, kalçayı kırbaç gibi öne patlat (triple extension) ve barı omuzlarda dirsekleri öne fırlatarak yakala.",
    "diagram": "assets/diagrams/seq_db_snatch.svg",
    "equipment": "barbell",
    "id": "bb_hang_power_clean",
    "isComplex": true,
    "mechanic": "compound",
    "muscle": "Ana Kalça, Arka Bacak, Üst Sırt & Trapez",
    "name": "Barbell Hang Power Clean",
    "positions": [
      {
        "badge": "setup",
        "desc": "Ayaklar kalça genişliğinde, kalça geriye menteşeli (hinge), bar dizlerin hemen üstünde asılı, sırt kilitli.",
        "phase": "1. Diz Üstü Kurulum (Hang)"
      },
      {
        "badge": "action",
        "desc": "Kalça ve dizleri patlayıcı şekilde aç, ayak uçlarına yükselirken omuzları yukarı silk (shrug).",
        "phase": "2. Üçlü Eklem Patlaması (Jump & Shrug)"
      },
      {
        "badge": "finish",
        "desc": "Hızla barın altına çeyrek squat ile gir, dirsekleri öne fırlatarak barı omuz başında yumuşakça yakala.",
        "phase": "3. Ön Rack Yakalama (Catch)"
      }
    ],
    "primaryMuscles": [
      "glutes",
      "hamstrings",
      "back"
    ],
    "secondaryMuscles": [
      "quads",
      "calves",
      "biceps",
      "core"
    ],
    "tags": [
      "full_body",
      "upper_pull",
      "power",
      "conditioning",
      "functional_fitness"
    ],
    "weightKey": "pull",
    "primarySubMuscles": "Ana Kalça, Arka Bacak, Üst Sırt & Trapez, Orta Sırt",
    "secondarySubMuscles": "Dış Ön Bacak, Alt Sırt & Bel, Üst Baldır, Ön Kol & Dış Pazı, Derin İç Karın",
    "biomechanicalProof": "Diz üstünden barı kalça patlaması ve omuz çekişiyle bir anda ön omuzlara almak; kalça, arka bacak ve üst sırt (trapez) kaslarında patlayıcı güç üretir.",
    "fitCategory": "olympic_lift",
    "fitName": "barbell_hang_power_clean",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "QUADS",
      "HAMSTRINGS",
      "GLUTES",
      "TRAPS"
    ],
    "garminSecondaryMuscles": [
      "CALVES",
      "SHOULDERS",
      "FOREARM",
      "BICEPS",
      "LOWER_BACK",
      "ADDUCTORS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "push",
    "cue": "Bar köprücük kemiğinde dinlenirken dizleri 10-15 cm bükerek yaylan (dip), bacaklardan gelen yay kuvvetiyle barı baş üstüne patlat.",
    "diagram": "assets/diagrams/seq_db_press.svg",
    "equipment": "barbell",
    "id": "bb_push_press",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Ön Omuz",
    "name": "Barbell Push Press",
    "positions": [
      {
        "badge": "setup",
        "desc": "Bar köprücük kemiğinde ve ön omuzda, dirsekler barın hafifçe önünde, core taş gibi sıkı.",
        "phase": "1. Front Rack & Dik Duruş"
      },
      {
        "badge": "action",
        "desc": "Gövdeyi öne eğmeden, kalçayı doğrudan aşağı indirerek dizleri hafifçe bük (sığ yaylanma / dip).",
        "phase": "2. Bacak Yaylanması (Dip)"
      },
      {
        "badge": "finish",
        "desc": "Bacakları patlayıcı uzatarak barı yukarı fırlat, tepe noktada kolları baş üstünde kilitle.",
        "phase": "3. Dikey Sürüş & Kilit (Drive & Press)"
      }
    ],
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "triceps",
      "quads",
      "core"
    ],
    "tags": [
      "upper_push",
      "upper",
      "power",
      "functional_fitness"
    ],
    "weightKey": "press",
    "primarySubMuscles": "Ön Omuz",
    "secondarySubMuscles": "Yan Omuz, Arka Kol Dış Baş, Arka Kol Alt Baş, Dış Ön Bacak, Derin İç Karın",
    "biomechanicalProof": "Dizleri hafif büküp bacaklardan patlayıcı güç alarak barı baş üstüne fırlatmak, normalden daha ağır kilolarla ön/yan omuz ve tricepsi çalıştırmanı sağlar.",
    "fitCategory": "shoulder_press",
    "fitName": "barbell_push_press",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "SHOULDERS"
    ],
    "garminSecondaryMuscles": [
      "HIPS",
      "CHEST",
      "TRICEPS",
      "TRAPS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "push",
    "cue": "Barın ucunu göğüs hizasında iki elle tut. Derin squat yap, kalkış momentumuyla barı 45 derecelik açıyla ileri ve yukarı presle.",
    "diagram": "assets/diagrams/seq_thruster.svg",
    "equipment": "barbell",
    "id": "bb_landmine_squat_press",
    "isComplex": true,
    "mechanic": "compound",
    "muscle": "Dış Ön Bacak, İç Ön Bacak, Ön Omuz",
    "name": "Landmine Squat to Press",
    "positions": [
      {
        "badge": "setup",
        "desc": "Ayaklar omuz genişliğinde, barın ucunu iki elle göğsün hemen önünde parmaklar kenetli kavra.",
        "phase": "1. Landmine Göğüs Tutuşu"
      },
      {
        "badge": "action",
        "desc": "Gövdeyi hafifçe barın açısına doğru yönlendirerek derin squata in, dirsekleri göğse yakın tut.",
        "phase": "2. Açılı Squat"
      },
      {
        "badge": "finish",
        "desc": "Bacaklarla patlayıcı kalkarken barı 45° açıyla çapraz tavana doğru iki kolla it ve kilitlen.",
        "phase": "3. İleri-Yukarı Patlayıcı Pres"
      }
    ],
    "primaryMuscles": [
      "quads",
      "shoulders",
      "chest"
    ],
    "secondaryMuscles": [
      "glutes",
      "triceps",
      "core"
    ],
    "tags": [
      "full_body",
      "legs",
      "upper_push",
      "conditioning",
      "functional_fitness"
    ],
    "weightKey": "press",
    "primarySubMuscles": "Dış Ön Bacak, İç Ön Bacak, Ön Omuz, Üst Göğüs",
    "secondarySubMuscles": "Ana Kalça, Arka Kol Dış Baş, Arka Kol Alt Baş, Derin İç Karın",
    "biomechanicalProof": "Barın ucunu göğüste tutup çömelmek ön bacak ve kalçayı, kalkarken ileri-yukarı doğru itmek ise ön omuz ve üst göğsü omuzları zorlamadan çalıştırır.",
    "fitCategory": "shoulder_press",
    "fitName": "barbell_front_squat_to_push_press",
    "fitNote": "Landmine",
    "garminPrimaryMuscles": [
      "QUADS",
      "GLUTES",
      "SHOULDERS"
    ],
    "garminSecondaryMuscles": [
      "ABS",
      "CALVES",
      "CHEST",
      "HAMSTRINGS",
      "HIPS",
      "LOWER_BACK",
      "TRAPS",
      "TRICEPS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "legs_quad",
    "cue": "Topukları yerden maksimum yüksekliğe kaldırarak TAMAMEN AYAK PARMAK UÇLARINDA YÜKSEL. Tepe noktada baldır kaslarını (kalf) 2 saniye kilitli tut, topukları yere çarpmadan 3 saniyede kontrollü indir.",
    "diagram": "assets/diagrams/seq_calf_raise.svg",
    "equipment": "dumbbell",
    "id": "db_standing_calf_raise",
    "isComplex": false,
    "mechanic": "isolation",
    "muscle": "Üst Baldır, Alt Baldır",
    "name": "Dambıl Ayakta Kalf Yükseltme",
    "positions": [
      {
        "badge": "setup",
        "desc": "İki elde dambıllarla dik duruş. Ayak parmak kökleri düz zemine veya basamak kenarına basar, topuklar gergin.",
        "phase": "1. Düz Taban & Kurulum"
      },
      {
        "badge": "action",
        "desc": "Ayak parmak köklerine tüm gücünle basarak topukları göğe dik. Vücut ağırlığını ve dambılları tamamen parmak uçlarında taşıyarak kalf kaslarını zirvede 2 sn boyunca taş gibi sıkıştır.",
        "phase": "2. Parmak Ucunda Maksimum Zirve"
      },
      {
        "badge": "lock",
        "desc": "Topukları yere çarpmadan veya yaylanmadan, 3 saniyede kontrollü olarak tabana indirerek aşil tendonunu ve baldırı derinlemesine esnet.",
        "phase": "3. 3 Sn Kontrollü Negatif İniş"
      }
    ],
    "primaryMuscles": [
      "calves"
    ],
    "secondaryMuscles": [],
    "tags": [
      "legs",
      "calves",
      "isolation",
      "hypertrophy"
    ],
    "weightKey": "calves",
    "primarySubMuscles": "Üst Baldır, Alt Baldır",
    "secondarySubMuscles": "Ön Kaval & Bilek",
    "biomechanicalProof": "Elde dambılla ayakta parmak ucuna yükselip tepe noktada sıkıştırmak, üst ve alt kalf kaslarını doğrudan çalıştırır.",
    "fitCategory": "calf_raise",
    "fitName": "standing_dumbbell_calf_raise",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "CALVES"
    ],
    "garminSecondaryMuscles": [],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "pull",
    "cue": "Mindere sırtüstü uzanıp pullover esnemesini yapın; dambılı göğse çekerken karından oturur konuma doğrulup baş çevresinde akıcı 360° halo ile çevirin.",
    "diagram": "assets/diagrams/seq_pullover.svg",
    "equipment": "dumbbell",
    "id": "db_pullover_to_halo",
    "isComplex": true,
    "mechanic": "compound",
    "muscle": "Kanatlar, Arka Omuz, Yan Omuz",
    "name": "Dambıl Pullover & Halo",
    "positions": [
      {
        "badge": "setup",
        "desc": "Mindere sırtüstü uzan, dizler bükülü, ayak tabanları yerde. Dambılı iki elle tutarak baş arkasına uzatıp kanatları derin esnet.",
        "phase": "1. Sırtüstü Pullover Esnemesi"
      },
      {
        "badge": "action",
        "desc": "Dambılı göğse doğru çekerken karın kaslarını sıkarak ayak tabanlarını yerden kaldırmadan oturur konuma doğrul.",
        "phase": "2. Sit-Up ile Doğrulma"
      },
      {
        "badge": "finish",
        "desc": "Dik oturuşta dambılı başın etrafında yatay 360° dairesel yörüngede (halo) çevirip göğse getir ve kontrollüce geriye yat.",
        "phase": "3. 360° Halo & Geri Yatış"
      }
    ],
    "primaryMuscles": [
      "back",
      "shoulders",
      "core"
    ],
    "secondaryMuscles": [
      "chest",
      "triceps"
    ],
    "tags": [
      "complex",
      "flow",
      "upper_pull",
      "mobility",
      "dumbbell",
      "functional_fitness"
    ],
    "weightKey": "",
    "primarySubMuscles": "Kanatlar, Arka Omuz, Yan Omuz, Ön Karın",
    "secondarySubMuscles": "Orta Göğüs, Arka Kol Uzun Baş, Üst Sırt & Trapez, Derin İç Karın",
    "biomechanicalProof": "Yatarken ağırlığı baş gerisinden çekmek kanat ve göğüs kafesini çalıştırır; ardından baş etrafında döndürmek (Halo) arka/yan omuz ve omuz iç kaslarını açar.",
    "fitCategory": "pull_up",
    "fitName": "ez_bar_pullover",
    "fitNote": "Pullover+Halo",
    "garminPrimaryMuscles": [
      "LATS",
      "TRICEPS"
    ],
    "garminSecondaryMuscles": [
      "CHEST",
      "ABS",
      "SHOULDERS"
    ],
    "garminMatchType": "exact_verified",
    "searchAliases": "Dambıl Pullover to Halo (Torasik & Omuz Akışı)"
  },
  {
    "category": "pull",
    "cue": "Geniş sumo menteşesinde bir dambılı yere bastırırken diğerini gövdeyi döndürerek kaburgaya patlayıcı çek.",
    "diagram": "assets/diagrams/seq_db_row.svg",
    "equipment": "dumbbell",
    "id": "db_rotational_gorilla_row",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Kanatlar, Orta Sırt",
    "name": "Rotasyonel Gorilla Row",
    "positions": [
      {
        "badge": "setup",
        "desc": "Ayaklar geniş sumo duruşunda, kalça geride, omurga 45°. İki dambıl bacak arasında yerde, eller dambıllarda.",
        "phase": "1. Başlangıç (Geniş Sumo Menteşesi)"
      },
      {
        "badge": "action",
        "desc": "Sol dambılı yere bastırırken sağ dirseği kaburga hizasını geçecek şekilde yukarı patlat, göğsü 25° sağa döndür.",
        "phase": "2. İtiş-Çekiş & Torasik Dönüş"
      },
      {
        "badge": "finish",
        "desc": "Dambılı sessizce yere koy, push desteğini aktarıp beklemeden diğer kolla çekişe geç.",
        "phase": "3. Zemin Sıfırlaması & Değişim"
      }
    ],
    "primaryMuscles": [
      "back"
    ],
    "secondaryMuscles": [
      "core",
      "shoulders",
      "biceps"
    ],
    "tags": [
      "upper_pull",
      "back",
      "core",
      "dumbbell",
      "functional_fitness"
    ],
    "weightKey": "pull",
    "primarySubMuscles": "Kanatlar, Orta Sırt",
    "secondarySubMuscles": "Yan Karın, Arka Omuz, Alt Sırt & Bel, Pazı Dış Baş, Ön Kol & Dış Pazı",
    "biomechanicalProof": "Eğik duruşta dambılı çekerken gövdeyi de hafifçe döndürmek, kanat ve orta sırt çekişine yan karın (oblik) ve arka omuz kaslarını dahil eder.",
    "fitCategory": "row",
    "fitName": "kettlebell_row",
    "fitNote": "Rot Gorilla",
    "garminPrimaryMuscles": [
      "LATS",
      "TRAPS"
    ],
    "garminSecondaryMuscles": [
      "BICEPS",
      "LOWER_BACK",
      "SHOULDERS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "pull",
    "cue": "Kalçadan 45-60° öne eğil, sırtını düz tut ve iki dambılı dirsekleri hafif bükülü şekilde yana yukarı aç.",
    "diagram": "assets/exercises/db_rear_delt_fly.gif",
    "equipment": "dumbbell",
    "id": "db_rear_delt_fly",
    "isComplex": false,
    "mechanic": "isolation",
    "muscle": "Arka Omuz, Orta Sırt",
    "name": "Eğilerek Arka Omuz Açış",
    "positions": [
      {
        "badge": "setup",
        "desc": "Ayaklar omuz genişliğinde, dizler hafif bükülü. Gövde kalçadan 45-60° öne eğik, sırt düz ve dambıllar göğüs altında serbest.",
        "phase": "1. Başlangıç (Öne Eğik Duruş)"
      },
      {
        "badge": "action",
        "desc": "Dirseklerdeki hafif açıyı bozmadan iki dambılı aynı anda geniş bir yay çizerek yana ve yukarı kaldır.",
        "phase": "2. Yana Yukarı Açış"
      },
      {
        "badge": "finish",
        "desc": "Kollar omuz hizasına (T pozisyonu) ulaşınca kürek kemiklerini ve arka omuzu 1 saniye sık, sonra kontrollü indir.",
        "phase": "3. Tepe Sıkıştırma"
      }
    ],
    "primaryMuscles": [
      "shoulders",
      "back"
    ],
    "secondaryMuscles": [
      "traps"
    ],
    "tags": [
      "upper_pull",
      "shoulders",
      "back",
      "isolation",
      "dumbbell"
    ],
    "weightKey": "pull",
    "primarySubMuscles": "Arka Omuz, Orta Sırt",
    "secondarySubMuscles": "Üst Sırt & Trapez",
    "biomechanicalProof": "Öne eğik pozisyonda kolları yana yukarı açmak arka omuzları, kürek kemikleri arasındaki orta sırt (rhomboid) ve orta trapez kaslarını doğrudan çalıştırır.",
    "fitCategory": "lateral_raise",
    "fitName": "bent_over_dumbbell_lateral_raise",
    "fitNote": "Dumbbell Rear Delt Fly",
    "garminPrimaryMuscles": [
      "SHOULDERS",
      "TRAPS"
    ],
    "garminSecondaryMuscles": [
      "LATS"
    ],
    "garminMatchType": "exact_verified",
    "searchAliases": "Dambıl Rear Delt Fly (Eğilerek Ters Açış)"
  },
  {
    "category": "conditioning",
    "cue": "Önce ayakların bitişikken dikey sıçra ve havadayken kollarını-bacaklarını X formunda aç; inişlerde dizlerini hafifçe bükerek yaylan, topuklarını yere sert vurma.",
    "diagram": "assets/exercises/bw_jumping_jack.gif",
    "equipment": "bodyweight",
    "id": "bw_jumping_jack",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Üst Baldır, Alt Baldır, Yan Omuz",
    "name": "Yıldız Sıçrama",
    "positions": [
      {
        "badge": "setup",
        "phase": "1. Zemin Kurulum & Diz Yaylanması",
        "desc": "Ayaklar bitişik, kollar gövde yanında dik dur. Sıçramadan hemen önce ayak tabanlarını yerden kesmeden dizlerini hafifçe dışa bükerek yaylan ve kalf/uyluk kaslarını yükle."
      },
      {
        "badge": "action",
        "phase": "2. Bitişik Dikey Sıçrama & Havada X Açılışı",
        "desc": "Önce bacakların henüz bitişikken yerden dikey olarak havalan; yerden kesildikten sonra havadayken bacaklarını omuz genişliğinden genişe, kollarını ise baş üstünde V formuna aç."
      },
      {
        "badge": "action",
        "phase": "3. Geniş İniş & İkinci Yaylanma",
        "desc": "Ön ayak parmak uçlarınla geniş duruşta yumuşakça yere kon, dizlerini dışa doğru bükerek darbeyi sönümle ve bekletmeden zemini tekrar yukarı it."
      },
      {
        "badge": "finish",
        "phase": "4. Havada Kapanış & Yumuşak Konuş",
        "desc": "İkinci sıçramayla tekrar havalanırken bacaklarını havada merkezde birleştir, kollarını yanlara indir ve dizlerini esneterek başlangıç duruşuna yumuşakça kon."
      }
    ],
    "primaryMuscles": [
      "calves",
      "shoulders",
      "glutes"
    ],
    "secondaryMuscles": [
      "core"
    ],
    "tags": [
      "full_body",
      "conditioning",
      "bodyweight",
      "aerobic",
      "functional_fitness"
    ],
    "weightKey": "",
    "primarySubMuscles": "Üst Baldır, Alt Baldır, Yan Omuz, Yan Kalça",
    "secondarySubMuscles": "Üst Sırt & Trapez, Derin İç Karın",
    "biomechanicalProof": "Zıplayarak bacakları ve kolları açıp kapamak; parmak ucunda sıçrama ile kalfları, kolları yukarı kaldırma ile yan omuzları, bacak açma ile yan kalça ve iç bacağı çalıştırır.",
    "fitCategory": "cardio",
    "fitName": "jumping_jacks",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "QUADS",
      "GLUTES",
      "ADDUCTORS",
      "ABDUCTORS"
    ],
    "garminSecondaryMuscles": [
      "CALVES",
      "SHOULDERS"
    ],
    "garminMatchType": "exact_verified",
    "searchAliases": "Jumping Jack (Yıldız Sıçrama)"
  },
  {
    "category": "conditioning",
    "cue": "Gövdeyi geriye yatırma, dizlerini 90 derece kalça hizasına patlayıcı çek ve zıt kolla ritmi hızlandır.",
    "diagram": "assets/diagrams/seq_escalera.svg",
    "equipment": "bodyweight",
    "id": "bw_high_knees",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Ön Karın, Orta Ön Bacak, Üst Baldır",
    "name": "Diz Çekerek Koşu",
    "positions": [
      {
        "badge": "setup",
        "desc": "Ayakta dik duruş, ağırlık parmak ucunda, dirsekler 90° koşu modunda.",
        "phase": "1. Atletik Kurulum"
      },
      {
        "badge": "action",
        "desc": "Sağ dizi 90° kalça hizasına patlayıcı çek, sol kolu öne fırlat.",
        "phase": "2. Sağ Dize Patlayıcı Çekiş"
      },
      {
        "badge": "finish",
        "desc": "Hızla bacak değiştirip sol dizi kalçaya çek, gövdeyi dik tutarak seri devam et.",
        "phase": "3. Sol Dize Geçiş & Süreklilik"
      }
    ],
    "primaryMuscles": [
      "core",
      "quads",
      "calves"
    ],
    "secondaryMuscles": [
      "glutes"
    ],
    "tags": [
      "full_body",
      "conditioning",
      "bodyweight",
      "cardio",
      "functional_fitness"
    ],
    "weightKey": "",
    "primarySubMuscles": "Ön Karın, Orta Ön Bacak, Üst Baldır",
    "secondarySubMuscles": "Alt Baldır, Yan Kalça",
    "biomechanicalProof": "Olduğun yerde dizleri hızla bel hizasına çekerek koşmak; bacağı yukarı çeken ön kalça ve alt karın kasları ile yerden sıçrayan kalfları çalıştırır.",
    "fitCategory": "plyo",
    "fitName": "front_knee_strike",
    "fitNote": "High Knees",
    "garminPrimaryMuscles": [
      "ABS"
    ],
    "garminSecondaryMuscles": [
      "QUADS",
      "HIPS"
    ],
    "garminMatchType": "exact_verified",
    "searchAliases": "High Knees (Dize Çekerek Koşu)"
  },
  {
    "category": "conditioning",
    "cue": "Topukları yere vurma, sadece ayak parmak ucunda minik yaylanmalar yap, bilekleri ritmik çevir.",
    "diagram": "assets/diagrams/seq_escalera.svg",
    "equipment": "bodyweight",
    "id": "bw_jump_rope",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Üst Baldır, Alt Baldır, Ön Kaval & Bilek",
    "name": "İp Atlama",
    "positions": [
      {
        "badge": "setup",
        "desc": "Ayaklar yan yana, dirsekler kaburgalara yakın, eller bel hizasında hazır.",
        "phase": "1. Hazırlık & Duruş"
      },
      {
        "badge": "action",
        "desc": "Parmak ucunda 2-3 cm elastik sıçrama yaparken bileklerle dairesel ip çevir.",
        "phase": "2. Elastik Sıçrama & İp Çevirme"
      },
      {
        "badge": "finish",
        "desc": "Dizleri hafif kırık tutarak yumuşak in, zeminle temas süresini minimumda tut.",
        "phase": "3. Reaktif İniş & Devamlılık"
      }
    ],
    "primaryMuscles": [
      "calves"
    ],
    "secondaryMuscles": [
      "core",
      "shoulders"
    ],
    "tags": [
      "conditioning",
      "bodyweight",
      "aerobic",
      "calves",
      "functional_fitness"
    ],
    "weightKey": "",
    "primarySubMuscles": "Üst Baldır, Alt Baldır, Ön Kaval & Bilek",
    "secondarySubMuscles": "Ön Kol & Dış Pazı, Yan Omuz, Derin İç Karın",
    "biomechanicalProof": "Parmak ucunda ritmik sıçramak doğrudan üst ve alt kalf (baldır) ile ayak bileği kaslarını, ip çevirme hareketi ise ön kol ve omuzları çalıştırır.",
    "fitCategory": "cardio",
    "fitName": "jump_rope",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "CALVES"
    ],
    "garminSecondaryMuscles": [
      "HAMSTRINGS",
      "GLUTES"
    ],
    "garminMatchType": "exact_verified",
    "searchAliases": "İp Atlama (Gölge İp / Jump Rope)"
  },
  {
    "category": "conditioning",
    "cue": "Kısa direnç bandını ayak bileklerinin veya dizlerinin etrafına geçir; alçak atletik pozisyonda bant gerginliğini kaybetmeden yana seri adımlarla kay.",
    "diagram": "assets/exercises/bw_lateral_shuffle.webp",
    "equipment": "mini_band",
    "id": "bw_lateral_shuffle",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Yan Kalça, Dış Ön Bacak, İç Ön Bacak",
    "name": "Kısa Bant Yanal Adım",
    "positions": [
      {
        "badge": "setup",
        "desc": "Kısa direnç bandı bileklerde gergin, çeyrek squat derinliğinde alçak atletik duruş.",
        "phase": "1. Bant Kurulumu & Duruş"
      },
      {
        "badge": "action",
        "desc": "Bandın tamamen gevşemesine izin vermeden sağa doğru seri yanal adımlarla kay.",
        "phase": "2. Bantlı Yanal Kayma"
      },
      {
        "badge": "finish",
        "desc": "Dıştaki ayakla zemine fren basıp hemen sola doğru aynı gerginlikle kaymaya geç.",
        "phase": "3. Fren & Yön Değiştirme"
      }
    ],
    "primaryMuscles": [
      "glutes",
      "quads"
    ],
    "secondaryMuscles": [
      "calves",
      "core"
    ],
    "tags": [
      "legs",
      "conditioning",
      "mini_band",
      "agility",
      "functional_fitness"
    ],
    "weightKey": "",
    "primarySubMuscles": "Yan Kalça, Dış Ön Bacak, İç Ön Bacak",
    "secondarySubMuscles": "Üst Baldır, Ön Kaval & Bilek, Derin İç Karın",
    "biomechanicalProof": "Ayak bileklerindeki kısa direnç bandına karşı alçak atletik duruşta sağa sola hızlı adımlamak; yan kalça (gluteus medius) ve dış ön bacak kaslarını sürekli elastik gerilim altında çalıştırır.",
    "fitCategory": "plyo",
    "fitName": "side_to_side_shuffle_jump",
    "fitNote": "Mini Band Lateral Shuffle",
    "garminPrimaryMuscles": [
      "QUADS",
      "CALVES"
    ],
    "garminSecondaryMuscles": [
      "GLUTES",
      "HAMSTRINGS",
      "ABDUCTORS",
      "ADDUCTORS"
    ],
    "garminMatchType": "exact_verified",
    "searchAliases": "Lateral Shuffle (Kısa Bantlı Yanal Adımlama)"
  },
  {
    "category": "conditioning",
    "cue": "İtişi önce bacaklarla başlat, ardından gövdeyi hafif geriye yaslayıp kolları alt kaburgaya çek; dönüşte önce kolları uzat sonra dizleri bük.",
    "diagram": "",
    "equipment": "machine",
    "id": "cond_indoor_row",
    "isComplex": false,
    "isCardioMinutes": true,
    "trackingType": "time",
    "mechanic": "compound",
    "muscle": "Kanatlar, Orta Sırt, Dış Ön Bacak",
    "name": "Kürek Çekme",
    "positions": [
      {
        "badge": "setup",
        "phase": "1. Yakalama (Catch) Pozisyonu",
        "desc": "Dizler bükülü, kaval kemikleri yere dik, kollar ileride düz, omuzlar gevşek ve omurga dik şekilde koltuğun önünde kurul."
      },
      {
        "badge": "action",
        "phase": "2. Bacak İtişi & Sırt Çekişi (Drive)",
        "desc": "Topuklardan güçlüce iterek bacakları aç, kalça menteşesiyle gövdeyi 11 yönüne yasla ve elciği alt göğüs/üst karın hizasına çek."
      },
      {
        "badge": "finish",
        "phase": "3. Kontrollü Dönüş (Recovery)",
        "desc": "Önce kollarını ileri uzat, gövdeni kalçadan öne eğ ve en son dizlerini bükerek akıcı ritimle başlangıca dön."
      }
    ],
    "primaryMuscles": [
      "back",
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "shoulders",
      "biceps",
      "hamstrings",
      "core"
    ],
    "tags": [
      "full_body",
      "conditioning",
      "machine",
      "aerobic",
      "rowing"
    ],
    "weightKey": "",
    "primarySubMuscles": "Kanatlar, Orta Sırt, Dış Ön Bacak, Ana Kalça",
    "secondarySubMuscles": "Arka Omuz, Pazı Dış Baş, Ön Kol & Dış Pazı, Arka Bacak, Ön Karın",
    "biomechanicalProof": "Kürek ergometresinde itiş fazının %60'ı bacak ve kalça itişinden, %20'si gövde menteşesinden, %20'si ise kanat, orta sırt ve kol çekişinden üretilir.",
    "fitCategory": "row",
    "fitName": "indoor_row",
    "fitNote": "Indoor Row",
    "garminPrimaryMuscles": [
      "LATS",
      "TRAPS",
      "QUADS"
    ],
    "garminSecondaryMuscles": [
      "BICEPS",
      "LOWER_BACK",
      "SHOULDERS"
    ],
    "garminMatchType": "exact_verified",
    "searchAliases": "Kürek Çekme (Indoor Rowing / Ergometre)"
  },
  {
    "category": "conditioning",
    "cue": "Göğsü dik tut, bakışlar ileride olsun; topuktan parmak ucuna yuvarlanan adımlarla ve doğal kol salınımıyla ritmik tempoyu koru.",
    "diagram": "",
    "equipment": "bodyweight",
    "id": "cond_walking",
    "isComplex": false,
    "isCardioMinutes": true,
    "trackingType": "time",
    "mechanic": "compound",
    "muscle": "Üst Baldır, Alt Baldır, Dış Ön Bacak",
    "name": "Tempolu Yürüyüş",
    "positions": [
      {
        "badge": "setup",
        "phase": "1. Dik Postür & Core Aktivasyonu",
        "desc": "Omuzları kulaklardan uzaklaştırıp geriye al, göğsü dik tut ve karın duvarını hafifçe aktif tutarak yürüyüşe başla."
      },
      {
        "badge": "action",
        "phase": "2. Topuk-Taban-Parmak Ucu Yuvarlanması",
        "desc": "Yere yumuşakça topuk dış kenarıyla bas, ağırlığı ayak tabanından öne aktar ve başparmak kökünden yeri iterek ilerle."
      },
      {
        "badge": "finish",
        "phase": "3. Ritmik Kol Salınımı & Nefes",
        "desc": "Dirsekleri 90° civarında bükülü tutarak bacaklarla çapraz senkronda salla; burundan derin ve ritmik nefes alışverişini sürdür."
      }
    ],
    "primaryMuscles": [
      "calves",
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "core"
    ],
    "tags": [
      "legs",
      "conditioning",
      "bodyweight",
      "aerobic",
      "walking"
    ],
    "weightKey": "",
    "primarySubMuscles": "Üst Baldır, Alt Baldır, Dış Ön Bacak, Ana Kalça",
    "secondarySubMuscles": "Yan Kalça, Ön Kaval & Bilek, Arka Bacak, Derin İç Karın",
    "biomechanicalProof": "Tempolu ve eğimli yürüyüş; her adımda ayak bileği itişiyle kalfları, diz ve kalça açılımıyla ön bacak ile kalça kaslarını aerobik dayanıklılık altında çalıştırır.",
    "fitCategory": "run",
    "fitName": "walk",
    "fitNote": "Walking",
    "garminPrimaryMuscles": [
      "QUADS",
      "HIPS",
      "HAMSTRINGS",
      "GLUTES",
      "CALVES"
    ],
    "garminSecondaryMuscles": [
      "ABS"
    ],
    "garminMatchType": "exact_verified",
    "searchAliases": "Tempolu Yürüyüş & Doğa Yürüyüşü (Walking)"
  },
  {
    "category": "conditioning",
    "cue": "Gövdeyi ayak bileğinden hafif öne eğ, adımlarını ağırlık merkezinin tam altına indir; yüksek kadans ve elastik ayak bileği yaylanmasıyla koş.",
    "diagram": "",
    "equipment": "bodyweight",
    "id": "cond_running",
    "isComplex": false,
    "isCardioMinutes": true,
    "trackingType": "time",
    "mechanic": "compound",
    "muscle": "Üst Baldır, Alt Baldır, Arka Bacak",
    "name": "Koşu",
    "positions": [
      {
        "badge": "setup",
        "phase": "1. Atletik Koşu Postürü",
        "desc": "Baş dik, omuzlar rahat, gövde belden değil ayak bileklerinden 3-5° hafif öne eğimli; kollar 90° açıyla gövde yanında."
      },
      {
        "badge": "action",
        "phase": "2. Orta Taban Basışı (Midfoot Strike)",
        "desc": "Ayağını vücudun çok önüne uzatmadan (overstride yapmadan) kalça izdüşümünün hemen altına orta tabanla elastik şekilde bas."
      },
      {
        "badge": "finish",
        "phase": "3. Üçlü İtiş & Diz Çekişi",
        "desc": "Kalça, diz ve ayak bileği üçlü açılımıyla yeri geriye it; topuğu kalçaya doğru doğal döngüyle toplayarak kadansı koru."
      }
    ],
    "primaryMuscles": [
      "calves",
      "hamstrings",
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "core"
    ],
    "tags": [
      "legs",
      "conditioning",
      "bodyweight",
      "aerobic",
      "running"
    ],
    "weightKey": "",
    "primarySubMuscles": "Üst Baldır, Alt Baldır, Arka Bacak, Dış Ön Bacak, Ana Kalça",
    "secondarySubMuscles": "Orta Ön Bacak, Yan Kalça, Ön Kaval & Bilek, Derin İç Karın",
    "biomechanicalProof": "Koşu sırasında yere temas ve itiş fazı kalf, arka bacak ve kalçayı yüksek elastik gerilimle yüklerken, tek ayak üzerindeki denge fazı yan kalça ve core kaslarını çalıştırır.",
    "fitCategory": "run",
    "fitName": "run",
    "fitNote": "Running / Treadmill",
    "garminPrimaryMuscles": [
      "QUADS",
      "HIPS",
      "HAMSTRINGS",
      "GLUTES",
      "CALVES"
    ],
    "garminSecondaryMuscles": [
      "ABS"
    ],
    "garminMatchType": "exact_verified",
    "searchAliases": "Koşu & Koşu Bandı (Running / Treadmill)"
  },
  {
    "id": "mb_monster_walk",
    "name": "Kısa Bant Yan Yürüyüş",
    "category": "legs_hinge",
    "equipment": "mini_band",
    "mechanic": "isolation",
    "isComplex": false,
    "muscle": "Yan Kalça (Gluteus Medius), Dış Ön Bacak",
    "primaryMuscles": [
      "glutes",
      "quads"
    ],
    "secondaryMuscles": [
      "core"
    ],
    "primarySubMuscles": "Yan Kalça, Dış Ön Bacak",
    "secondarySubMuscles": "Derin İç Karın",
    "cue": "Mini bandı dizlerin veya bileklerin etrafına geçir, yarım squat pozisyonunda gerginliği bozmadan yana adımla.",
    "diagram": "assets/exercises/mb_monster_walk.gif",
    "positions": [
      {
        "badge": "setup",
        "phase": "1. Başlangıç",
        "desc": "Mini bant diz üstünde gergin, kalça hafif geride yarım atletik çömelme pozisyonunda."
      },
      {
        "badge": "action",
        "phase": "2. Yana Adım",
        "desc": "Dizi içe düşürmeden yana kontrollü adım at, ardından diğer ayağı bant gevşemeden yaklaştır."
      }
    ],
    "tags": [
      "legs",
      "glutes",
      "mini_band",
      "activation",
      "functional_fitness"
    ],
    "weightKey": "",
    "fitCategory": "squat",
    "fitName": "lateral_band_walk",
    "fitNote": "Mini Band Monster Walk",
    "garminPrimaryMuscles": [
      "GLUTES",
      "QUADS"
    ],
    "garminSecondaryMuscles": [
      "ABS"
    ],
    "garminMatchType": "exact_verified",
    "searchAliases": "Mini Bant Yan Yürüyüş (Monster Walk)"
  },
  {
    "id": "mb_banded_squat",
    "name": "Kısa Bantlı Squat",
    "category": "legs_quad",
    "equipment": "mini_band",
    "mechanic": "compound",
    "isComplex": false,
    "muscle": "Ön Bacak (Quad), Yan Kalça, Ana Kalça",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "core"
    ],
    "primarySubMuscles": "Dış Ön Bacak, Orta Ön Bacak, Yan Kalça, Ana Kalça",
    "secondarySubMuscles": "Derin İç Karın",
    "cue": "Mini bandı dizlerin üzerine tak, çömelirken dizlerini banda karşı dışa doğru iterek hizayı koru.",
    "diagram": "assets/exercises/mb_banded_squat.gif",
    "positions": [
      {
        "badge": "setup",
        "phase": "1. Duruş",
        "desc": "Ayaklar omuz genişliğinde, bant diz üstünde gergin."
      },
      {
        "badge": "action",
        "phase": "2. Çömelme & İtiş",
        "desc": "Dizleri dışa iterek paralel seviyeye in ve topuklardan patlayıcı kalk."
      }
    ],
    "tags": [
      "legs",
      "quads",
      "mini_band"
    ],
    "weightKey": "",
    "fitCategory": "squat",
    "fitName": "squat",
    "fitNote": "Mini Band Squat",
    "garminPrimaryMuscles": [
      "QUADS",
      "GLUTES"
    ],
    "garminSecondaryMuscles": [
      "ABS"
    ],
    "garminMatchType": "exact_verified",
    "searchAliases": "Mini Bantlı Squat (Diz Açışı)"
  },
  {
    "id": "mb_external_rotation",
    "name": "Kısa Bant Dış Rotasyon",
    "category": "pull",
    "equipment": "mini_band",
    "mechanic": "isolation",
    "isComplex": false,
    "muscle": "Arka Omuz, Yan Omuz, Rotator Cuff",
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [],
    "primarySubMuscles": "Arka Omuz, Yan Omuz",
    "secondarySubMuscles": "Orta Sırt",
    "cue": "Dirsekleri 90° büküp kaburgaya sabitle; mini bandı ön kollarla dışa doğru açıp omuz dış rotatorlarını sık.",
    "diagram": "assets/exercises/mb_external_rotation.gif",
    "positions": [
      {
        "badge": "setup",
        "phase": "1. Sabitleme",
        "desc": "Mini bant iki elin bilek veya el sırtında, dirsekler gövdeye yapışık."
      },
      {
        "badge": "action",
        "phase": "2. Dışa Açış",
        "desc": "Dirsekleri vücuttan ayırmadan elleri dışa doğru aç ve 2 sn tut."
      }
    ],
    "tags": [
      "shoulders",
      "rear_delt",
      "mini_band",
      "rehab"
    ],
    "weightKey": "",
    "fitCategory": "shoulder_raise",
    "fitName": "external_rotation",
    "fitNote": "Mini Band External Rotation",
    "garminPrimaryMuscles": [
      "SHOULDERS"
    ],
    "garminSecondaryMuscles": [
      "BACK"
    ],
    "garminMatchType": "exact_verified",
    "searchAliases": "Mini Bant Omuz Dış Rotasyon"
  },
  {
    "id": "mb_clamshell",
    "name": "Kısa Bant Clamshell",
    "category": "legs_hinge",
    "equipment": "mini_band",
    "mechanic": "isolation",
    "isComplex": false,
    "muscle": "Yan Kalça (Gluteus Medius)",
    "primaryMuscles": [
      "glutes"
    ],
    "secondaryMuscles": [
      "core"
    ],
    "primarySubMuscles": "Yan Kalça",
    "secondarySubMuscles": "Derin İç Karın",
    "cue": "Yan yatıp dizleri 45° bük; ayak tabanlarını birleşik tutarak üstteki dizi banda karşı tavana aç.",
    "diagram": "assets/exercises/mb_clamshell.gif",
    "positions": [
      {
        "badge": "setup",
        "phase": "1. Yan Yatış",
        "desc": "Kalça ve omuzlar tek çizgide, bant diz üstünde."
      },
      {
        "badge": "action",
        "phase": "2. Dizi Açış",
        "desc": "Beli geriye devirmeden üstteki dizi yukarı aç ve yan kalçada yanmayı hisset."
      }
    ],
    "tags": [
      "glutes",
      "mini_band",
      "isolation"
    ],
    "weightKey": "",
    "fitCategory": "hip_raise",
    "fitName": "clamshell",
    "fitNote": "Mini Band Clamshell",
    "garminPrimaryMuscles": [
      "GLUTES"
    ],
    "garminSecondaryMuscles": [
      "ABS"
    ],
    "garminMatchType": "exact_verified",
    "searchAliases": "Mini Bant Clamshell (İstiridye Açışı)"
  },
  {
    "id": "rb_seated_row",
    "name": "Uzun Bant Oturarak Çekiş",
    "category": "pull",
    "equipment": "resistance_band",
    "mechanic": "compound",
    "isComplex": false,
    "muscle": "Orta Sırt, Kanat, Biceps",
    "primaryMuscles": [
      "back",
      "lats"
    ],
    "secondaryMuscles": [
      "biceps",
      "shoulders"
    ],
    "primarySubMuscles": "Orta Sırt, Kanat (Lat)",
    "secondarySubMuscles": "Pazu (Biceps), Arka Omuz",
    "cue": "Yerde oturup bandı ayak tabanlarından geçir; sırtı dik tutup dirsekleri geriye çekerek kürek kemiklerini sık.",
    "diagram": "assets/exercises/rb_seated_row.gif",
    "positions": [
      {
        "badge": "setup",
        "phase": "1. Dik Oturuş",
        "desc": "Bacaklar hafif bükülü, bant ayak tabanında gergin."
      },
      {
        "badge": "action",
        "phase": "2. Sırt Çekişi",
        "desc": "Beli yuvarlamadan bandı göbek hizasına çekip 1 sn tut."
      }
    ],
    "tags": [
      "pull",
      "back",
      "resistance_band"
    ],
    "weightKey": "",
    "fitCategory": "row",
    "fitName": "seated_row",
    "fitNote": "Resistance Band Seated Row",
    "garminPrimaryMuscles": [
      "BACK",
      "LATS"
    ],
    "garminSecondaryMuscles": [
      "BICEPS"
    ],
    "garminMatchType": "exact_verified",
    "searchAliases": "Uzun Bant Oturarak Çekiş (Seated Row)"
  },
  {
    "category": "push",
    "cue": "Kalçayı yukarıda sabitleyip gövdeyi aşağı eğimli açıya getir; dambılları alt göğüs hizasından it.",
    "diagram": "assets/exercises/db_glute_bridge_chest_press.gif",
    "equipment": "dumbbell",
    "id": "db_glute_bridge_chest_press",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Alt Göğüs, Arka Kol Dış Baş, Arka Kol Alt Baş",
    "name": "Kalça Köprüsü Dambıl Presi",
    "positions": [
      {
        "badge": "setup",
        "desc": "Yere sırtüstü uzan, dizler bükülü ve ayak tabanları yerde. Kalçayı tavana kaldırıp köprü pozisyonunu sabitle.",
        "phase": "1. Köprü Kurulumu"
      },
      {
        "badge": "action",
        "desc": "Gövde aşağı eğimli açıdayken dirsekleri yere hafifçe değdirip dambılları alt göğüs hizasında tut.",
        "phase": "2. Kontrollü İniş"
      },
      {
        "badge": "finish",
        "desc": "Kalçayı düşürmeden dambılları alt göğsü sıkarak yukarı it ve tepe noktada kilitle.",
        "phase": "3. Alt Göğüs İtişi"
      }
    ],
    "primaryMuscles": [
      "chest",
      "triceps"
    ],
    "secondaryMuscles": [
      "shoulders",
      "glutes"
    ],
    "tags": [
      "full_body",
      "upper_push",
      "upper"
    ],
    "weightKey": "press",
    "primarySubMuscles": "Alt Göğüs, Arka Kol Dış Baş, Arka Kol Alt Baş",
    "secondarySubMuscles": "Orta Göğüs, Ön Omuz, Ana Kalça",
    "biomechanicalProof": "Yerde kalça köprüsü kurulduğunda gövde aşağı eğimli açıya geçer; dambılları alt göğüs hizasına indirip itmek sehpa olmadan alt göğüs liflerini doğrudan hedefler.",
    "fitCategory": "bench_press",
    "fitName": "dumbbell_floor_press",
    "fitNote": "Kalça Köprüsü Dambıl Presi [id:db_glute_bridge_chest_press]",
    "garminPrimaryMuscles": [
      "CHEST"
    ],
    "garminSecondaryMuscles": [
      "TRICEPS",
      "SHOULDERS",
      "GLUTES"
    ]
  },
  {
    "category": "push",
    "cue": "Koltuğu tutacaklar alt göğüs hizasına gelecek şekilde ayarla ve omuzları geride tutarak ileri it.",
    "diagram": "assets/exercises/mach_decline_chest_press.gif",
    "equipment": "machine",
    "id": "mach_decline_chest_press",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Alt Göğüs, Arka Kol Dış Baş, Arka Kol Alt Baş",
    "name": "Makine Alt Göğüs Presi",
    "positions": [
      {
        "badge": "setup",
        "desc": "Koltuğu tutacaklar göğsün alt çizgisine denk gelecek yükseklikte ayarla, sırtı ve kürek kemiklerini mindere yasla.",
        "phase": "1. Makine Kurulumu"
      },
      {
        "badge": "action",
        "desc": "Nefes vererek kolları öne ve hafif aşağı açıda güçlüce it, omuzları öne düşürme.",
        "phase": "2. Kontrollü Aşağı İtiş"
      },
      {
        "badge": "finish",
        "desc": "Dirsekleri tamamen kilitlemeden alt göğsü sık ve ağırlığı çarptırmadan başlangıca indir.",
        "phase": "3. Tam Kasılma & Dönüş"
      }
    ],
    "primaryMuscles": [
      "chest",
      "triceps"
    ],
    "secondaryMuscles": [
      "shoulders"
    ],
    "tags": [
      "full_body",
      "upper_push",
      "upper"
    ],
    "weightKey": "press",
    "primarySubMuscles": "Alt Göğüs, Arka Kol Dış Baş, Arka Kol Alt Baş",
    "secondarySubMuscles": "Orta Göğüs, Ön Omuz",
    "biomechanicalProof": "Makine rayının sabit aşağı açılı itiş yolu, denge ihtiyacını ortadan kaldırarak alt göğse yüksek mekanik gerilim yükler.",
    "fitCategory": "bench_press",
    "fitName": "leverage_decline_chest_press",
    "fitNote": "Makinede Aşağı İtiş [id:mach_decline_chest_press]",
    "garminPrimaryMuscles": [
      "CHEST"
    ],
    "garminSecondaryMuscles": [
      "TRICEPS",
      "SHOULDERS"
    ],
    "searchAliases": "Makinede Aşağı İtiş (Decline Chest Press)"
  },
  {
    "category": "core",
    "cue": "Beli yere tam yapıştır, zıt kol ve bacağı yere değdirmeden kontrollü açıp kapat.",
    "diagram": "assets/opengym/stills/0276.webp",
    "equipment": "bodyweight",
    "id": "bw_dead_bug",
    "isComplex": false,
    "mechanic": "isolation",
    "muscle": "Derin İç Karın, Ön Karın",
    "name": "Dead Bug",
    "positions": [
      {
        "badge": "setup",
        "desc": "Sırtüstü yat, kolları tavana uzat ve dizleri 90 derece bükerek havada tut.",
        "phase": "1. Başlangıç Duruşu"
      },
      {
        "badge": "action",
        "desc": "Beli yerden kaldırmadan sağ kolu geriye, sol bacağı öne doğru yere paralel uzat.",
        "phase": "2. Çapraz Uzatma"
      },
      {
        "badge": "finish",
        "desc": "Nefes vererek merkeze dön ve diğer çaprazla tekrarla.",
        "phase": "3. Merkeze Dönüş"
      }
    ],
    "primaryMuscles": [
      "core"
    ],
    "secondaryMuscles": [
      "quads"
    ],
    "tags": [
      "core",
      "bodyweight",
      "functional_fitness"
    ],
    "weightKey": "",
    "primarySubMuscles": "Derin İç Karın, Ön Karın",
    "secondarySubMuscles": "Yan Karın",
    "biomechanicalProof": "Uzuvlar yere yaklaşırken bel boşluğunu sıfırda tutmak, omurgayı koruyan derin karın kaslarını doğrudan çalıştırır.",
    "fitCategory": "crunch",
    "fitName": "dead_bug",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "ABS"
    ],
    "garminSecondaryMuscles": [
      "HIPS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "core",
    "cue": "Omuzları yerden kaldır, zıt dirseği dize götürürken diğer bacağı düz uzat.",
    "diagram": "assets/opengym/stills/0443.webp",
    "equipment": "bodyweight",
    "id": "bw_bicycle_crunch",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Yan Karın, Ön Karın",
    "name": "Bisiklet Mekik",
    "positions": [
      {
        "badge": "setup",
        "desc": "Sırtüstü yat, eller başın arkasında hafifçe dursun, bacakları yerden kes.",
        "phase": "1. Hazır Pozisyon"
      },
      {
        "badge": "action",
        "desc": "Sağ dirseği sol dize yaklaştırırken sağ bacağı öne düz uzat.",
        "phase": "2. Çapraz Dönüş"
      },
      {
        "badge": "finish",
        "desc": "Boynu çekmeden akıcı bisiklet ritmiyle diğer tarafa dön.",
        "phase": "3. Akıcı Değişim"
      }
    ],
    "primaryMuscles": [
      "core"
    ],
    "secondaryMuscles": [
      "quads"
    ],
    "tags": [
      "core",
      "bodyweight"
    ],
    "weightKey": "",
    "primarySubMuscles": "Yan Karın, Ön Karın",
    "secondarySubMuscles": "Derin İç Karın",
    "biomechanicalProof": "Gövde rotasyonu ile bacak pedalını birleştirmek hem ön karnı hem yan karın kaslarını aynı anda yüksek gerilime sokar.",
    "fitCategory": "crunch",
    "fitName": "bicycle_crunch",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "ABS"
    ],
    "garminSecondaryMuscles": [
      "HIPS"
    ],
    "garminMatchType": "exact_verified",
    "searchAliases": "Bicycle Crunch (Bisiklet Mekik)"
  },
  {
    "category": "core",
    "cue": "Omuzlar hafif kalkıkken gövdeyi yana bükerek sırayla topuklara dokun.",
    "diagram": "assets/opengym/stills/0006.webp",
    "equipment": "bodyweight",
    "id": "bw_heel_touches",
    "isComplex": false,
    "mechanic": "isolation",
    "muscle": "Yan Karın, Ön Karın",
    "name": "Topuk Dokunuşu",
    "positions": [
      {
        "badge": "setup",
        "desc": "Dizler bükülü sırtüstü yat, kolları iki yana uzat ve omuzları hafifçe kaldır.",
        "phase": "1. Başlangıç Gerilimi"
      },
      {
        "badge": "action",
        "desc": "Gövdeyi sağa bükerek sağ elinle sağ topuğuna uzanıp dokun.",
        "phase": "2. Yanal Sıkıştırma"
      },
      {
        "badge": "finish",
        "desc": "Omuzları yere indirmeden sol tarafa bükülüp sol topuğa dokun.",
        "phase": "3. Çift Yönlü Akış"
      }
    ],
    "primaryMuscles": [
      "core"
    ],
    "secondaryMuscles": [],
    "tags": [
      "core",
      "bodyweight"
    ],
    "weightKey": "",
    "primarySubMuscles": "Yan Karın, Ön Karın",
    "secondarySubMuscles": "Derin İç Karın",
    "biomechanicalProof": "Üst gövde havadayken yana eğilmek, yan karın kaslarını doğrudan sıkıştırır.",
    "fitCategory": "crunch",
    "fitName": "heel_touches",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "ABS"
    ],
    "garminSecondaryMuscles": [],
    "garminMatchType": "exact_verified",
    "searchAliases": "Heel Touches (Topuk Dokunuşu)"
  },
  {
    "category": "core",
    "cue": "Yan dirsek üzerinde kalçayı yukarı iterek baştan topuğa düz bir hat koru.",
    "diagram": "assets/opengym/stills/0705.webp",
    "equipment": "bodyweight",
    "id": "bw_side_plank",
    "isComplex": false,
    "mechanic": "isolation",
    "muscle": "Yan Karın, Derin İç Karın",
    "name": "Yan Plank",
    "positions": [
      {
        "badge": "setup",
        "desc": "Yan yat, alt dirseği omuzun tam altına yerleştir ve ayakları üst üste koy.",
        "phase": "1. Yan Dirsek Kurulumu"
      },
      {
        "badge": "action",
        "desc": "Kalçayı yerden kaldırıp gövdeyi düz bir çizgiye getir.",
        "phase": "2. Yan Çizgi Kilidi"
      },
      {
        "badge": "finish",
        "desc": "Kalçayı düşürmeden yan karnı sıkılı tutup nefesle süreyi tamamla.",
        "phase": "3. Statik Yan Direnç"
      }
    ],
    "primaryMuscles": [
      "core"
    ],
    "secondaryMuscles": [
      "shoulders",
      "glutes"
    ],
    "tags": [
      "core",
      "bodyweight",
      "functional_fitness"
    ],
    "weightKey": "",
    "primarySubMuscles": "Yan Karın, Derin İç Karın",
    "secondarySubMuscles": "Yan Kalça, Yan Omuz",
    "biomechanicalProof": "Yerçekimine karşı yan gövdeyi sabit tutmak, yan karın ve omurga yan destek kaslarını izometrik olarak güçlendirir.",
    "fitCategory": "plank",
    "fitName": "side_plank",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "ABS"
    ],
    "garminSecondaryMuscles": [
      "GLUTES",
      "SHOULDERS"
    ],
    "garminMatchType": "exact_verified",
    "searchAliases": "Side Plank (Yan Plank)"
  },
  {
    "category": "core",
    "cue": "Dizler bükülü sırtüstü yatarken elleri ileri uzatıp diz kapaklarına dokunarak üst karnı sık.",
    "diagram": "assets/opengym/stills/3640.webp",
    "equipment": "bodyweight",
    "id": "bw_knee_touch_crunch",
    "isComplex": false,
    "mechanic": "isolation",
    "muscle": "Ön Karın",
    "name": "Dize Dokunarak Mekik",
    "positions": [
      {
        "badge": "setup",
        "desc": "Dizler bükülü ve ayaklar yerde sırtüstü yat, avuç içlerini uylukların üzerine koy.",
        "phase": "1. Başlangıç Duruşu"
      },
      {
        "badge": "action",
        "desc": "Nefes vererek ellerini bacakların üzerinden kaydırıp diz kapaklarına dokun.",
        "phase": "2. Dize Uzanma"
      },
      {
        "badge": "finish",
        "desc": "Tepe noktada kısa sıkıştır, boynu zorlamadan kontrollü in.",
        "phase": "3. Kontrollü Dönüş"
      }
    ],
    "primaryMuscles": [
      "core"
    ],
    "secondaryMuscles": [],
    "tags": [
      "core",
      "bodyweight"
    ],
    "weightKey": "",
    "primarySubMuscles": "Ön Karın",
    "secondarySubMuscles": "Derin İç Karın",
    "biomechanicalProof": "Ellerin dizlere kadar kaydırılması üst karın kasılma mesafesini sabitler ve boyun çekmesini önler.",
    "fitCategory": "crunch",
    "fitName": "knee_touch_crunch",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "ABS"
    ],
    "garminSecondaryMuscles": [],
    "garminMatchType": "exact_verified",
    "searchAliases": "Knee Touch Crunch (Dize Dokunarak Mekik)"
  },
  {
    "category": "core",
    "cue": "Eller kalça yanında yerde, bitişik düz bacakları ortadaki noktanın bir sağından bir solundan aşır.",
    "diagram": "assets/opengym/stills/bw_seated_leg_overs.webp",
    "equipment": "bodyweight",
    "id": "bw_seated_leg_overs",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Ön Karın, Yan Karın",
    "name": "Oturarak Bacak Aşırma",
    "positions": [
      {
        "badge": "setup",
        "desc": "Yerde hafif geriye yaslanıp elleri kalça yanına koy, düz bacakları bitişik tut.",
        "phase": "1. Oturma Kurulumu"
      },
      {
        "badge": "action",
        "desc": "Bacakları yerden kesip ortadaki hayali bir engelin üzerinden sağa doğru yay çizerek geçir.",
        "phase": "2. Sağdan Aşırma"
      },
      {
        "badge": "finish",
        "desc": "Ayakları yere değdirmeden aynı yayla sola doğru aşırarak alt ve yan karnı sık.",
        "phase": "3. Soldan Dönüş"
      }
    ],
    "primaryMuscles": [
      "core"
    ],
    "secondaryMuscles": [
      "quads"
    ],
    "tags": [
      "core",
      "bodyweight",
      "functional_fitness"
    ],
    "weightKey": "",
    "primarySubMuscles": "Ön Karın, Yan Karın",
    "secondarySubMuscles": "Derin İç Karın, Orta Ön Bacak",
    "biomechanicalProof": "Oturur pozisyonda düz bacakları sağa sola yay çizerek aşırmak alt karın, yan karın ve kalça fleksörlerini yüksek gerilimde çalıştırır.",
    "fitCategory": "leg_raise",
    "fitName": "seated_leg_overs",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "ABS"
    ],
    "garminSecondaryMuscles": [
      "HIPS"
    ],
    "garminMatchType": "exact_verified",
    "searchAliases": "Seated Leg Overs (Oturarak Bacak Aşırma)"
  },
  {
    "category": "core",
    "cue": "Eller arkada destekliyken bitişik dizleri bir sağa bir sola çevirerek göğse çek.",
    "diagram": "assets/opengym/stills/bw_seated_oblique_knee_tucks.webp",
    "equipment": "bodyweight",
    "id": "bw_seated_oblique_knee_tucks",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Yan Karın, Ön Karın",
    "name": "Oturarak Yana Diz Çekme",
    "positions": [
      {
        "badge": "setup",
        "desc": "Kalça gerisinde ellerden destek alarak otur, ayakları bitişik şekilde yerden kaldır.",
        "phase": "1. Başlangıç Dengesi"
      },
      {
        "badge": "action",
        "desc": "Kalçayı hafif yana yatırıp bitişik dizleri sağ omza doğru göğse çek.",
        "phase": "2. Sağ Yana Diz Çekişi"
      },
      {
        "badge": "finish",
        "desc": "Bacakları ileri uzatıp hemen sol tarafa çevirerek aynı çekişi tekrarla.",
        "phase": "3. Sol Yana Geçiş"
      }
    ],
    "primaryMuscles": [
      "core"
    ],
    "secondaryMuscles": [
      "quads"
    ],
    "tags": [
      "core",
      "bodyweight",
      "functional_fitness"
    ],
    "weightKey": "",
    "primarySubMuscles": "Yan Karın, Ön Karın",
    "secondarySubMuscles": "Derin İç Karın",
    "biomechanicalProof": "Otururken bitişik dizleri sağa ve sola döndürerek karna çekmek, yan karın ve alt karın kaslarını aynı anda sıkıştırır.",
    "fitCategory": "crunch",
    "fitName": "seated_oblique_knee_tucks",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "ABS"
    ],
    "garminSecondaryMuscles": [
      "HIPS"
    ],
    "garminMatchType": "exact_verified",
    "searchAliases": "Seated Oblique Knee Tucks (Oturarak Yana Diz Çekme)"
  },
  {
    "category": "core",
    "cue": "Sırtüstü yatışta ayakları yerden kes, dambıllarla ters kol ve ters bacağı belini yerden kaldırmadan uzat.",
    "diagram": "assets/opengym/stills/db_dead_bug.webp",
    "equipment": "dumbbell",
    "id": "db_dead_bug",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Ön Karın, Derin İç Karın",
    "name": "Dambıl Dead Bug",
    "positions": [
      {
        "badge": "setup",
        "desc": "Sırtüstü yat, iki elde birer dambıl göğüs üzerinde ve dizler 90 derece havada sabit.",
        "phase": "1. Masa Kurulumu"
      },
      {
        "badge": "action",
        "desc": "Belini mattan kaldırmadan sağ kolu dambılla baş arkasına uzatırken sol bacağı ileri düz aç.",
        "phase": "2. Ters Kol & Bacak Açılışı"
      },
      {
        "badge": "finish",
        "desc": "Karın merkezini sıkarak başlangıca dön ve hemen diğer kol ile bacağa geç.",
        "phase": "3. Kontrollü Dönüş"
      }
    ],
    "primaryMuscles": [
      "core"
    ],
    "secondaryMuscles": [],
    "tags": [
      "core",
      "functional_fitness"
    ],
    "weightKey": "",
    "primarySubMuscles": "Ön Karın, Derin İç Karın",
    "secondarySubMuscles": "Yan Karın",
    "biomechanicalProof": "Sırtüstü bel yeri kavrarken iki eldeki dambıllarla ters kol ve bacak açmak, omurgayı sabit tutmak için derin iç karın ve ön karın kaslarını sürekli gerilimde çalıştırır.",
    "fitCategory": "crunch",
    "fitName": "dumbbell_dead_bug",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "ABS"
    ],
    "garminSecondaryMuscles": [],
    "garminMatchType": "exact_verified",
    "searchAliases": "Dumbbell Dead Bug (Dambıl Dead Bug)"
  },
  {
    "category": "core",
    "cue": "Dizler bükülü yatıştan tek dambılı düz kollarla yukarı tutarak kalk ve gövdeyi sırayla sağa sola çevir.",
    "diagram": "assets/opengym/stills/4251.webp",
    "equipment": "dumbbell",
    "id": "db_alternating_twist_situp",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Yan Karın, Ön Karın",
    "name": "Dambıllı Döner Mekik",
    "positions": [
      {
        "badge": "setup",
        "desc": "Dizler bükülü sırtüstü yat, tek dambılı iki elinle göğüs hizasında düz kollarla tut.",
        "phase": "1. Başlangıç Yatışı"
      },
      {
        "badge": "action",
        "desc": "Gövdeyi yukarı kaldırırken dambılı sağa doğru çevirerek yan karın kaslarını sık.",
        "phase": "2. Kalkış & Dönüş"
      },
      {
        "badge": "finish",
        "desc": "Kontrollü biçimde yere inip sonraki tekrarda gövdeyi sol tarafa çevirerek kalk.",
        "phase": "3. Ters Yana Geçiş"
      }
    ],
    "primaryMuscles": [
      "core"
    ],
    "secondaryMuscles": [],
    "tags": [
      "core",
      "functional_fitness"
    ],
    "weightKey": "",
    "primarySubMuscles": "Yan Karın, Ön Karın",
    "secondarySubMuscles": "Derin İç Karın",
    "biomechanicalProof": "Düz kollarla tutulan dambılı kalkış anında sağa ve sola döndürmek, ön karın fleksiyonu ile yan karın rotasyonunu aynı anda yüksek dirençte birleştirir.",
    "fitCategory": "sit_up",
    "fitName": "dumbbell_alternating_twist_sit_up",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "OBLIQUES",
      "ABS"
    ],
    "garminSecondaryMuscles": [],
    "garminMatchType": "exact_verified",
    "searchAliases": "Alternating Twist Sit-Up (Dambıllı Döner Mekik)"
  },
  {
    "category": "core",
    "cue": "Dizler havada ayı duruşunda dambılı alttan karşıya çek, ardından ayaklarla geriye plank adım at.",
    "diagram": "assets/opengym/stills/db_bear_plank_pull_walkout.webp",
    "equipment": "dumbbell",
    "id": "db_bear_plank_pull_walkout",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Derin İç Karın, Yan Karın, Ön Karın",
    "name": "Ayı Duruşu Dambıl Çekiş",
    "positions": [
      {
        "badge": "setup",
        "desc": "Eller omuz altında, dizler yerden 3-5 cm havada ayı duruşuna geç; dambıl gövdenin yanında.",
        "phase": "1. Asılı Ayı Duruşu"
      },
      {
        "badge": "action",
        "desc": "Kalçayı sallamadan karşı elinle dambılı gövde altından diğer yana çek ve eli yere sabitle.",
        "phase": "2. Dambıl Altından Çekiş"
      },
      {
        "badge": "finish",
        "desc": "Ayakları sırayla geriye uzatarak düz planka açıl ve tekrar dizleri öne toplayıp ayı duruşuna dön.",
        "phase": "3. Plank Adımlama & Dönüş"
      }
    ],
    "primaryMuscles": [
      "core"
    ],
    "secondaryMuscles": [
      "shoulders",
      "quads"
    ],
    "tags": [
      "core",
      "conditioning",
      "functional_fitness"
    ],
    "weightKey": "",
    "primarySubMuscles": "Derin İç Karın, Yan Karın, Ön Karın",
    "secondarySubMuscles": "Ön Omuz, Orta Ön Bacak",
    "biomechanicalProof": "Asılı ayı duruşunda dambılı alttan çekip ardından düz planka adım atmak, anti-rotasyon ve anti-ekstansiyon yükünü kesintisiz birleştirir.",
    "fitCategory": "core",
    "fitName": "bear_plank_db_pull_through_walk_out",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "ABS",
      "OBLIQUES"
    ],
    "garminSecondaryMuscles": [
      "SHOULDERS"
    ],
    "garminMatchType": "exact_verified",
    "searchAliases": "Bear Plank DB Pull-Through Walk-Out (Ayı Duruşu Dambıl Çekiş & Adımlama)"
  },
  {
    "category": "core",
    "cue": "Bir diz bükülü yerde sabitken tek eldeki dambılla düz kalkan karşı ayak parmak ucuna uzan.",
    "diagram": "assets/opengym/stills/db_single_arm_straight_leg_toe_touch.webp",
    "equipment": "dumbbell",
    "id": "db_single_arm_straight_leg_toe_touch",
    "isComplex": false,
    "mechanic": "isolation",
    "muscle": "Ön Karın, Yan Karın",
    "name": "Tek Kol Ayak Ucu Uzanış",
    "positions": [
      {
        "badge": "setup",
        "desc": "Sırtüstü yat, bir bacağı dizden büküp yere bas; diğer bacak düz, karşı elde dambıl yukarıda.",
        "phase": "1. Tek Bacak Kurulumu"
      },
      {
        "badge": "action",
        "desc": "Düz bacağı yukarı kaldırırken tek eldeki dambılı karşı ayak ucuna doğru çapraz uzat.",
        "phase": "2. Çapraz Ayak Ucuna Dokunuş"
      },
      {
        "badge": "finish",
        "desc": "Belin kontrolünü bozmadan yavaşça başlangıca in ve set bitiminde diğer tarafa geç.",
        "phase": "3. Kontrollü İniş"
      }
    ],
    "primaryMuscles": [
      "core"
    ],
    "secondaryMuscles": [],
    "tags": [
      "core",
      "functional_fitness"
    ],
    "weightKey": "",
    "primarySubMuscles": "Ön Karın, Yan Karın",
    "secondarySubMuscles": "Derin İç Karın",
    "biomechanicalProof": "Tek taraflı dambıl yüküyle karşı düz bacağa çapraz kalkış yapmak, ön karın ve yan karın kaslarında yüksek asimetrik gerilim oluşturur.",
    "fitCategory": "crunch",
    "fitName": "single_arm_dumbbell_straight_leg_toe_touch",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "ABS",
      "OBLIQUES"
    ],
    "garminSecondaryMuscles": [],
    "garminMatchType": "exact_verified",
    "searchAliases": "Single-Arm Dumbbell Straight-Leg Toe Touch (Tek Kol Dambıl Tek Düz Bacak Uzanış)"
  },
  {
    "category": "core",
    "cue": "Sırtüstü uzanıp dambılı iki elle tut; kolları baş arkasına, bacakları ileri açıp ortada ayak ucunda buluş.",
    "diagram": "assets/opengym/stills/db_jackknife_toe_reach.webp",
    "equipment": "dumbbell",
    "id": "db_jackknife_toe_reach",
    "isComplex": false,
    "mechanic": "compound",
    "muscle": "Ön Karın, Derin İç Karın",
    "name": "Dambıl Çakı Uzanış",
    "positions": [
      {
        "badge": "setup",
        "desc": "Sırtüstü yat, iki elle tek dambılı baş arkasına uzatırken düz bacakları yerden hafif kaldır.",
        "phase": "1. Açık V Kurulumu"
      },
      {
        "badge": "action",
        "desc": "Omuzları ve düz bacakları aynı anda yukarı kaldırarak dambılı ayak parmak uçlarına doğru uzat.",
        "phase": "2. Ortada Kapanış"
      },
      {
        "badge": "finish",
        "desc": "Bel kontrolünü koruyarak kolları baş arkasına, bacakları ileri yavaşça geri aç.",
        "phase": "3. Kontrollü Açılış"
      }
    ],
    "primaryMuscles": [
      "core"
    ],
    "secondaryMuscles": [
      "quads"
    ],
    "tags": [
      "core",
      "functional_fitness"
    ],
    "weightKey": "",
    "primarySubMuscles": "Ön Karın, Derin İç Karın",
    "secondarySubMuscles": "Yan Karın, Orta Ön Bacak",
    "biomechanicalProof": "Açık vücut pozisyonundan kol ve bacakların ağırlıkla merkezde buluşması, üst ve alt ön karın liflerini tam hareket açıklığında kasar.",
    "fitCategory": "sit_up",
    "fitName": "dumbbell_jackknife_toe_reach",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "ABS"
    ],
    "garminSecondaryMuscles": [
      "HIPS"
    ],
    "garminMatchType": "exact_verified",
    "searchAliases": "Dumbbell Jackknife Toe Reach (Dambıl Jackknife / Dinamik Ayak Ucu Crunch)"
  },
  {
    "category": "pull",
    "cue": "Kalçayı geriye menteşele, dambılı bacak arasından patlayıcı biçimde göğüs hizasına savur ve tepe noktada havada el değiştir.",
    "diagram": "assets/exercises/db_alt_dumbbell_swing.gif",
    "equipment": "dumbbell",
    "id": "db_alt_dumbbell_swing",
    "isComplex": true,
    "mechanic": "compound",
    "muscle": "Arka Bacak, Ana Kalça, Ön Karın, Ön Omuz",
    "name": "Tek Kol Dambıl Swing",
    "positions": [
      {
        "badge": "setup",
        "desc": "Ayaklar omuz genişliğinden biraz açık, tek dambıl iki bacak arasında; sırt düz ve kalça geriye menteşeli.",
        "phase": "1. Menteşe & Başlangıç"
      },
      {
        "badge": "action",
        "desc": "Kalçayı sertçe ileri iterek dambılı göğüs hizasına savur; ağırlıksız tepe anda diğer elle kavra.",
        "phase": "2. Kalça İtişi & El Değişim"
      },
      {
        "badge": "finish",
        "desc": "Dambılın inişini kalçayı tekrar geriye kırarak sönümle ve ritmi bozmadan sıradaki tekrara geç.",
        "phase": "3. Sönümleme & Akış"
      }
    ],
    "primaryMuscles": [
      "glutes",
      "hamstrings"
    ],
    "secondaryMuscles": [
      "core",
      "shoulders",
      "back",
      "forearms"
    ],
    "tags": [
      "hinge",
      "full_body",
      "conditioning",
      "functional_fitness"
    ],
    "weightKey": "hinge",
    "primarySubMuscles": "Ana Kalça, Arka Bacak",
    "secondarySubMuscles": "Ön Karın, Derin İç Karın, Ön Omuz, Bel (Erektör), Ön Kol & Bilek",
    "biomechanicalProof": "Tek kol savuruş ve tepe noktada el değişimi, kalça patlayıcılığını anti-rotasyon gövde kontrolüyle birleştirir.",
    "fitCategory": "hip_swing",
    "fitName": "single_arm_dumbbell_swing",
    "fitNote": "El Değiştirmeli Tek Kol Dambıl Swing [id:db_alt_dumbbell_swing]",
    "garminPrimaryMuscles": [
      "GLUTES",
      "HAMSTRINGS"
    ],
    "garminSecondaryMuscles": [
      "ABS",
      "LOWER_BACK",
      "SHOULDERS",
      "FOREARMS"
    ],
    "garminMatchType": "exact_verified",
    "searchAliases": "El Değiştirmeli Tek Kol Dambıl Swing"
  },
  {
    "category": "legs",
    "cue": "Çift dambılı omuz hizasında tutarak derin squat yap, kalkarken dengeni koruyarak bir dizini sırayla göğse çek.",
    "diagram": "assets/exercises/db_front_squat_knee_drive.gif",
    "equipment": "dumbbell",
    "id": "db_front_squat_knee_drive",
    "isComplex": true,
    "mechanic": "compound",
    "muscle": "Dış Ön Bacak, İç Ön Bacak, Ana Kalça, Ön Karın",
    "name": "Dambıl Ön Squat & Diz Çekiş",
    "positions": [
      {
        "badge": "setup",
        "desc": "Çift dambıl omuz önünde (front rack), dirsekler yukarıda ve gövde dik.",
        "phase": "1. Ön Raf Duruşu"
      },
      {
        "badge": "action",
        "desc": "Kalçayı topuklara doğru derin squat konumuna indir, ardından topuklardan iterek yüksel.",
        "phase": "2. Derin Ön Squat"
      },
      {
        "badge": "finish",
        "desc": "Tam dik duruşa geçerken tek dizini patlayıcı biçimde göğse çek; her tekrarda bacak değiştir.",
        "phase": "3. Tek Bacak Diz Çekişi"
      }
    ],
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "core",
      "hamstrings",
      "shoulders"
    ],
    "tags": [
      "squat",
      "legs",
      "core",
      "functional_fitness"
    ],
    "weightKey": "squat",
    "primarySubMuscles": "Dış Ön Bacak, İç Ön Bacak, Orta Ön Bacak, Ana Kalça",
    "secondarySubMuscles": "Ön Karın, Derin İç Karın, Arka Bacak, Ön Omuz",
    "biomechanicalProof": "Ön raf squat sonrası tek bacak diz çekişi, bacak kuvvetini tek ayakta kalça fleksör gücü ve gövde dengesiyle birleştirir.",
    "fitCategory": "squat",
    "fitName": "dumbbell_front_squat",
    "fitNote": "Dambıl Ön Squat & Diz Çekiş [id:db_front_squat_knee_drive]",
    "garminPrimaryMuscles": [
      "QUADS",
      "GLUTES"
    ],
    "garminSecondaryMuscles": [
      "ABS",
      "HAMSTRINGS",
      "SHOULDERS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "legs",
    "cue": "Geriye kontrollü lunge adımı at, öndeki topuktan yükselirken dambılları yanlardan geniş yay çizerek baş üstünde birleştir.",
    "diagram": "assets/exercises/db_reverse_lunge_overhead_arc.gif",
    "equipment": "dumbbell",
    "id": "db_reverse_lunge_overhead_arc",
    "isComplex": true,
    "mechanic": "compound",
    "muscle": "Dış Ön Bacak, Ana Kalça, Yan Omuz, Ön Omuz",
    "name": "Dambıl Reverse Lunge & Başüstü Açış",
    "positions": [
      {
        "badge": "setup",
        "desc": "Ayaklar kalça genişliğinde, iki elde dambıllar yanlarda veya hafif önde, gövde dik.",
        "phase": "1. Dik Başlangıç"
      },
      {
        "badge": "action",
        "desc": "Bir bacakla geriye uzun adım atıp arka dizi yere yaklaştırarak lunge pozisyonuna in.",
        "phase": "2. Geriye Lunge İnişi"
      },
      {
        "badge": "finish",
        "desc": "Öndeki bacakla yukarı itilirken kolları yanlardan geniş yay çizerek baş üstüne kaldır.",
        "phase": "3. Yükseliş & Başüstü Yay"
      }
    ],
    "primaryMuscles": [
      "quads",
      "glutes",
      "shoulders"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "core",
      "triceps"
    ],
    "tags": [
      "lunge",
      "legs",
      "shoulders",
      "full_body",
      "functional_fitness"
    ],
    "weightKey": "squat",
    "primarySubMuscles": "Dış Ön Bacak, İç Ön Bacak, Ana Kalça, Yan Omuz, Ön Omuz",
    "secondarySubMuscles": "Arka Bacak, Ön Karın, Derin İç Karın, Triceps",
    "biomechanicalProof": "Geriye lunge kalkışını geniş omuz arkıyla birleştirmek alt vücut itişini omuz stabilitesi ve kalp-damar nabzıyla senkronize eder.",
    "fitCategory": "lunge",
    "fitName": "dumbbell_reverse_lunge",
    "fitNote": "Dambıl Reverse Lunge & Başüstü Açış [id:db_reverse_lunge_overhead_arc]",
    "garminPrimaryMuscles": [
      "QUADS",
      "GLUTES",
      "SHOULDERS"
    ],
    "garminSecondaryMuscles": [
      "HAMSTRINGS",
      "ABS",
      "TRICEPS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "legs",
    "cue": "Diz üstünden kalçayı patlayıcı açarak dambılları omuza al ve vakit kaybetmeden derin front squat ile yakala.",
    "diagram": "assets/exercises/db_hang_clean_to_squat.gif",
    "equipment": "dumbbell",
    "id": "db_hang_clean_to_squat",
    "isComplex": true,
    "mechanic": "compound",
    "muscle": "Dış Ön Bacak, Ana Kalça, Üst Sırt & Trapez",
    "name": "Dambıl Hang Squat Clean",
    "positions": [
      {
        "badge": "setup",
        "desc": "Dizler hafif bükülü, kalça geride ve dambıllar diz hizasında sarkık (hang pozisyonu).",
        "phase": "1. Hang Menteşe Pozu"
      },
      {
        "badge": "action",
        "desc": "Kalçayı hızla ileri vurup omuzları silkerek dambılları omuz başına çevir ve doğrudan squat'a in.",
        "phase": "2. Clean & Derin Yakalama"
      },
      {
        "badge": "finish",
        "desc": "Squat dibinden güçlüce ayağa kalk ve dambılları kontrollüce diz hizasına geri indir.",
        "phase": "3. Squat Kalkışı"
      }
    ],
    "primaryMuscles": [
      "quads",
      "glutes",
      "back"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "shoulders",
      "core",
      "forearms"
    ],
    "tags": [
      "full_body",
      "squat",
      "hinge",
      "functional_fitness"
    ],
    "weightKey": "squat",
    "primarySubMuscles": "Dış Ön Bacak, İç Ön Bacak, Ana Kalça, Üst Sırt & Trapez",
    "secondarySubMuscles": "Arka Bacak, Ön Omuz, Ön Karın, Bel (Erektör), Ön Kol & Bilek",
    "biomechanicalProof": "Hang pozisyonundan patlayıcı çekişi derin ön squat yakalamasıyla bağlamak güç üretim hızını (RFD) ve tam vücut koordinasyonunu zirveye taşır.",
    "fitCategory": "squat",
    "fitName": "dumbbell_front_squat",
    "fitNote": "Dambıl Hang Squat Clean [id:db_hang_clean_to_squat]",
    "garminPrimaryMuscles": [
      "QUADS",
      "GLUTES",
      "UPPER_BACK"
    ],
    "garminSecondaryMuscles": [
      "HAMSTRINGS",
      "SHOULDERS",
      "ABS",
      "FOREARMS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "legs",
    "cue": "Geriye lunge konumuna inerken dirsekleri gövde yanında sabitleyip dambılları bükerek biceps curl yap.",
    "diagram": "assets/exercises/db_reverse_lunge_bicep_curl.gif",
    "equipment": "dumbbell",
    "id": "db_reverse_lunge_bicep_curl",
    "isComplex": true,
    "mechanic": "compound",
    "muscle": "Dış Ön Bacak, Ana Kalça, Biceps",
    "name": "Dambıl Reverse Lunge & Biceps Curl",
    "positions": [
      {
        "badge": "setup",
        "desc": "Dik duruş, iki elde dambıllar gövde yanında serbest, karın sıkı.",
        "phase": "1. Dik Başlangıç"
      },
      {
        "badge": "action",
        "desc": "Bir bacakla geriye lunge adımı atarken aynı anda iki dambılı kontrollü biçimde omuzlara bük.",
        "phase": "2. Lunge & Biceps Curl"
      },
      {
        "badge": "finish",
        "desc": "Öndeki topuktan iterek başlangıç duruşuna dön ve dambılları kontrollüce yanlara indir.",
        "phase": "3. Dönüş & Açılış"
      }
    ],
    "primaryMuscles": [
      "quads",
      "glutes",
      "biceps"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "core",
      "forearms"
    ],
    "tags": [
      "lunge",
      "legs",
      "biceps",
      "functional_fitness"
    ],
    "weightKey": "squat",
    "primarySubMuscles": "Dış Ön Bacak, İç Ön Bacak, Ana Kalça, Biceps",
    "secondarySubMuscles": "Arka Bacak, Ön Karın, Ön Kol & Bilek",
    "biomechanicalProof": "Alt vücut lunge yüklenmesi sırasında izole dirsek fleksiyonu yapmak zaman verimli üst-alt vücut kombinasyonu ve gövde stabilitesi sağlar.",
    "fitCategory": "lunge",
    "fitName": "dumbbell_reverse_lunge",
    "fitNote": "Dambıl Reverse Lunge & Biceps Curl [id:db_reverse_lunge_bicep_curl]",
    "garminPrimaryMuscles": [
      "QUADS",
      "GLUTES",
      "BICEPS"
    ],
    "garminSecondaryMuscles": [
      "HAMSTRINGS",
      "ABS",
      "FOREARMS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "push",
    "cue": "Dambılları bacak yanından patlayıcı biçimde omuza al, ardından ayakları makaslayarak (split) baş üstüne kilitle.",
    "diagram": "assets/exercises/db_split_clean_push_press.gif",
    "equipment": "dumbbell",
    "id": "db_split_clean_push_press",
    "isComplex": true,
    "mechanic": "compound",
    "muscle": "Ön Omuz, Yan Omuz, Dış Ön Bacak, Ana Kalça",
    "name": "Dambıl Split Lunge Clean & Pres",
    "positions": [
      {
        "badge": "setup",
        "desc": "Hafif öne eğik atletik duruş, dambıllar gövde yanında veya kalça hizasında.",
        "phase": "1. Atletik Hazırlık"
      },
      {
        "badge": "action",
        "desc": "Kalçayı patlayıcı açarak dambılları omuz hizasına (clean) çek.",
        "phase": "2. Omuza Çekiş (Clean)"
      },
      {
        "badge": "finish",
        "desc": "Bacakları ön-arka makas (split) pozisyonuna açarak dambılları aynı anda baş üstüne güçlüce bas.",
        "phase": "3. Split Makas & Başüstü Pres"
      }
    ],
    "primaryMuscles": [
      "shoulders",
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "triceps",
      "core",
      "hamstrings"
    ],
    "tags": [
      "full_body",
      "shoulders",
      "lunge",
      "functional_fitness"
    ],
    "weightKey": "overhead",
    "primarySubMuscles": "Ön Omuz, Yan Omuz, Dış Ön Bacak, Ana Kalça",
    "secondarySubMuscles": "Triceps, Ön Karın, Derin İç Karın, Arka Bacak",
    "biomechanicalProof": "Clean çekişini split duruşlu başüstü presle birleştirmek bacaklardan kollara kesintisiz kuvvet aktarımı ve omuz-kalça stabilitesi geliştirir.",
    "fitCategory": "shoulder_press",
    "fitName": "dumbbell_push_press",
    "fitNote": "Dambıl Split Lunge Clean & Pres [id:db_split_clean_push_press]",
    "garminPrimaryMuscles": [
      "SHOULDERS",
      "QUADS",
      "GLUTES"
    ],
    "garminSecondaryMuscles": [
      "TRICEPS",
      "ABS",
      "HAMSTRINGS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "push",
    "cue": "İki dizin üzerinde başla; bir ayağını 90 derece öne adım atarak yarım diz üstüne geçerken plakayı başının üzerine it, tekrar iki diz üstüne dönüp diğer bacakla tekrarla.",
    "diagram": "assets/exercises/half_kneeling_plate_press.gif?v=8",
    "equipment": "barbell",
    "id": "half_kneeling_plate_press",
    "isComplex": true,
    "mechanic": "compound",
    "muscle": "Omuz, Ön Bacak, Kalça",
    "name": "Dizden Adımlı Plaka Pres",
    "positions": [
      {
        "badge": "setup",
        "desc": "İki dizin üzerinde omuz genişliğinde dik dur, karnını ve kalçanı sık. Ağırlık plakasını alt göğüs/karın önünde iki elle kavra.",
        "phase": "1. İki Diz Üstü Başlangıç"
      },
      {
        "badge": "action",
        "desc": "Sağ ayağını 90 derece öne sağlam basıp yarım diz üstüne geçerken plakayı aynı anda yüz önünden başının üzerine doğru dikey it.",
        "phase": "2. Öne Adım & Başüstü Pres"
      },
      {
        "badge": "finish",
        "desc": "Tepe kilitten sonra plakayı göğüs önüne indirirken öndeki ayağını geriye çekip iki diz üstüne dön; sıradaki tekrarı sol ayakla öne adım atarak yap.",
        "phase": "3. Dize Dönüş & Bacak Değişimi"
      }
    ],
    "primaryMuscles": [
      "shoulders",
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "triceps",
      "core"
    ],
    "tags": [
      "full_body",
      "upper_push",
      "shoulders",
      "lunge",
      "core",
      "functional_fitness"
    ],
    "weightKey": "overhead",
    "primarySubMuscles": "Ön Omuz, Yan Omuz, Dış Ön Bacak, Ana Kalça",
    "secondarySubMuscles": "Triceps, Ön Karın, Derin İç Karın",
    "biomechanicalProof": "İki diz üstünden her tekrarda öne adım atarak başüstü pres yapmak kalça fleksörlerini, tek bacak dengesini ve omuz itiş gücünü tek akışta birleştirir.",
    "fitCategory": "shoulder_press",
    "fitName": "half_kneeling_plate_press",
    "fitNote": "Dizden Adımlı Plaka Pres",
    "garminPrimaryMuscles": [
      "SHOULDERS",
      "QUADS",
      "GLUTES"
    ],
    "garminSecondaryMuscles": [
      "TRICEPS",
      "ABS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "core",
    "cue": "İki dizin üzerinde plakayı göğüs önünde tutup bir yana dön; merkeze gelince sırayla ayaklarını basıp alçak çömelmeye kalk, tekrar iki dize inip diğer yöne tekrarla.",
    "diagram": "assets/exercises/kneeling_plate_twist.gif?v=8",
    "equipment": "barbell",
    "id": "kneeling_plate_twist",
    "isComplex": true,
    "mechanic": "compound",
    "muscle": "Yan Karın, Ön Bacak, Kalça",
    "name": "Dizden Çömelmeli Plaka Dönüş",
    "positions": [
      {
        "badge": "setup",
        "desc": "İki dizin üzerinde dik dur, plakayı göğüs önünde tut. Kalçanı sabit tutarak üst gövdeni bir yana çevirip tekrar merkeze dön.",
        "phase": "1. Diz Üstü Yana Dönüş"
      },
      {
        "badge": "action",
        "desc": "Plakayı göğüs önünde sabit tutarak önce bir ayağını, ardından diğer ayağını yere basıp kalçayı yükseltmeden alçak çömelme pozisyonuna kalk.",
        "phase": "2. Alçak Çömelmeye Kalkış"
      },
      {
        "badge": "finish",
        "desc": "Gövde kontrolünü bozmadan sırayla dizlerini tekrar yere koyup başlangıca in; diğer yana dönüp sıradaki kalkışı zıt bacakla başlat.",
        "phase": "3. Dize İniş & Ters Yön"
      }
    ],
    "primaryMuscles": [
      "core",
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "shoulders"
    ],
    "tags": [
      "full_body",
      "core",
      "squat",
      "conditioning",
      "functional_fitness"
    ],
    "weightKey": "",
    "primarySubMuscles": "Yan Karın, Ön Karın, Dış Ön Bacak, Ana Kalça",
    "secondarySubMuscles": "Derin İç Karın, Ön Omuz",
    "biomechanicalProof": "Diz üstü gövde dönüşünü alçak çömelmeye kalkışla (surrender squat) birleştirmek yan karın direncini, kalça-diz kontrolünü ve bacak dayanıklılığını aynı anda çalıştırır.",
    "fitCategory": "twist",
    "fitName": "kneeling_plate_twist",
    "fitNote": "Dizden Çömelmeli Plaka Dönüş",
    "garminPrimaryMuscles": [
      "OBLIQUES",
      "ABS",
      "QUADS"
    ],
    "garminSecondaryMuscles": [
      "GLUTES",
      "SHOULDERS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "push",
    "cue": "Vücudu baş-topuk düz çizgide tut, dirsekleri 45° geriye bükerek göğsü yere yaklaştır ve güçlüce it.",
    "diagram": "assets/diagrams/seq_pushup.svg",
    "equipment": "bodyweight",
    "id": "bw_classic_pushup",
    "isComplex": false,
    "mechanic": "compound",
    "difficulty": "beginner",
    "muscle": "Orta Göğüs",
    "name": "Klasik Şınav",
    "positions": [
      {
        "badge": "setup",
        "desc": "Eller omuz genişliğinden biraz açık, kalça ve karın sıkı, vücut düz bir plank hattında.",
        "phase": "1. Başlangıç (Plank Kurulumu)"
      },
      {
        "badge": "action",
        "desc": "Nefes alarak dirsekleri gövdeye 45° açıyla indir ve göğsü yere 2-3 cm kalana kadar yaklaştır.",
        "phase": "2. Kontrollü İniş"
      },
      {
        "badge": "finish",
        "desc": "Nefes vererek avuç içleriyle yeri it, kolları kilitle ve göğsü sık.",
        "phase": "3. Tepe İtiş"
      }
    ],
    "primaryMuscles": [
      "chest"
    ],
    "secondaryMuscles": [
      "triceps",
      "shoulders",
      "core"
    ],
    "tags": [
      "full_body",
      "upper_push",
      "upper"
    ],
    "weightKey": "",
    "primarySubMuscles": "Orta Göğüs",
    "secondarySubMuscles": "Ön Omuz, Arka Kol Dış Baş, Ön Karın",
    "biomechanicalProof": "Yatay düzlemde vücut ağırlığını 45° dirsek açısıyla itmek orta ve alt göğsü dengeli çalıştırırken karın duvarını izometrik korur.",
    "fitCategory": "push_up",
    "fitName": "push_up",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "CHEST"
    ],
    "garminSecondaryMuscles": [
      "TRICEPS",
      "SHOULDERS",
      "ABS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "push",
    "cue": "Elleri sağlam bir yükseltiye koy, beli çukurlaştırmadan göğsü kenara indirip it.",
    "diagram": "assets/diagrams/seq_pushup.svg",
    "equipment": "bodyweight",
    "id": "bw_incline_pushup",
    "isComplex": false,
    "mechanic": "compound",
    "difficulty": "beginner",
    "muscle": "Alt Göğüs",
    "name": "Eğimli Şınav",
    "positions": [
      {
        "badge": "setup",
        "desc": "Elleri masa veya sağlam yükselti üzerine omuz genişliğinde yerleştir, gövde düz.",
        "phase": "1. Yüksek Destek Kurulumu"
      },
      {
        "badge": "action",
        "desc": "Dirsekleri 45° açıyla büküp göğsü destek kenarına kontrollü indir.",
        "phase": "2. Kontrollü İniş"
      },
      {
        "badge": "finish",
        "desc": "Nefes vererek gövde bütünlüğünü bozmadan başlangıca it.",
        "phase": "3. Tepe İtiş"
      }
    ],
    "primaryMuscles": [
      "chest"
    ],
    "secondaryMuscles": [
      "triceps",
      "shoulders"
    ],
    "tags": [
      "full_body",
      "upper_push",
      "upper"
    ],
    "weightKey": "",
    "primarySubMuscles": "Alt Göğüs",
    "secondarySubMuscles": "Ön Omuz, Arka Kol Dış Baş",
    "biomechanicalProof": "Gövde açısını yükseltmek eklem ve omuz yükünü azaltarak başlangıç seviyesinde göğüs itişini güvenli kılar.",
    "fitCategory": "push_up",
    "fitName": "incline_push_up",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "CHEST"
    ],
    "garminSecondaryMuscles": [
      "TRICEPS",
      "SHOULDERS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "legs_hinge",
    "cue": "Topuklardan yere bas, beli aşırı bükmeden kalçayı yukarı kaldır ve tepede 1 saniye sık.",
    "diagram": "assets/diagrams/seq_db_rdl.svg",
    "equipment": "bodyweight",
    "id": "bw_hip_bridge",
    "isComplex": false,
    "mechanic": "compound",
    "difficulty": "beginner",
    "muscle": "Ana Kalça",
    "name": "Kalça Köprüsü",
    "positions": [
      {
        "badge": "setup",
        "desc": "Sırtüstü uzan, dizler bükülü ve ayak tabanları kalça genişliğinde yere tam basılı.",
        "phase": "1. Sırtüstü Kurulum"
      },
      {
        "badge": "action",
        "desc": "Topuklarla yeri iterek kalçayı diz-kalça-omuz düz hattına kadar yukarı kaldır.",
        "phase": "2. Kalça İtişi"
      },
      {
        "badge": "finish",
        "desc": "Tepede kalçayı 1 saniye sık, belini çukurlaştırmadan kontrollü yere indir.",
        "phase": "3. Tepe Sıkıştırma"
      }
    ],
    "primaryMuscles": [
      "glutes",
      "hamstrings"
    ],
    "secondaryMuscles": [
      "core"
    ],
    "tags": [
      "full_body",
      "legs_hinge",
      "lower"
    ],
    "weightKey": "",
    "primarySubMuscles": "Ana Kalça, Arka Bacak",
    "secondarySubMuscles": "Ön Karın, Derin İç Karın",
    "biomechanicalProof": "Sırtüstü kalça ekstansiyonu omurgaya dikey yük bindirmeden kalça ve arka bacağı güvenli şekilde aktive eder.",
    "fitCategory": "hip_raise",
    "fitName": "glute_bridge",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "GLUTES",
      "HAMSTRINGS"
    ],
    "garminSecondaryMuscles": [
      "ABS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "pull",
    "cue": "Yüzüstü uzan, göğsü yerden hafifçe kaldırıp dirsekleri kaburgaya doğru çekerek kürek kemiklerini sık.",
    "diagram": "assets/diagrams/seq_db_row.svg",
    "equipment": "bodyweight",
    "id": "bw_superman_pull",
    "isComplex": false,
    "mechanic": "compound",
    "difficulty": "beginner",
    "muscle": "Orta Sırt",
    "name": "Yüzüstü Sırt Çekiş",
    "positions": [
      {
        "badge": "setup",
        "desc": "Yüzüstü uzan, kolları baş üstüne uzat, boyun nötr ve bakışlar yere dönük.",
        "phase": "1. Yüzüstü Kurulum"
      },
      {
        "badge": "action",
        "desc": "Göğsü yerden hafifçe kaldırırken dirsekleri gövde yanına doğru çekip W formu oluştur.",
        "phase": "2. Kürek Kemiği Çekişi"
      },
      {
        "badge": "finish",
        "desc": "Orta sırtı 1 saniye sıkıp kolları kontrollü ileri uzat.",
        "phase": "3. Tepe Sıkıştırma"
      }
    ],
    "primaryMuscles": [
      "back"
    ],
    "secondaryMuscles": [
      "shoulders",
      "glutes"
    ],
    "tags": [
      "full_body",
      "upper_pull",
      "upper"
    ],
    "weightKey": "",
    "primarySubMuscles": "Orta Sırt, Kanatlar",
    "secondarySubMuscles": "Arka Omuz, Ana Kalça",
    "biomechanicalProof": "Ekipmansız ortamda yerçekimine karşı skapular retraksiyon ile orta sırt ve kanat kaslarını çalıştırır.",
    "fitCategory": "back_extension",
    "fitName": "superman",
    "fitNote": "Yüzüstü Sırt Çekiş",
    "garminPrimaryMuscles": [
      "LATS",
      "MIDDLE_BACK"
    ],
    "garminSecondaryMuscles": [
      "SHOULDERS",
      "GLUTES"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "pull",
    "cue": "Başparmaklar tavana dönük şekilde kolları Y ve T açılarında yukarı kaldırıp kürek kemiklerini birleştir.",
    "diagram": "assets/diagrams/seq_db_row.svg",
    "equipment": "bodyweight",
    "id": "bw_prone_y_raise",
    "isComplex": false,
    "mechanic": "isolation",
    "difficulty": "beginner",
    "muscle": "Orta Sırt",
    "name": "Yüzüstü Y-T Sırt Açışı",
    "positions": [
      {
        "badge": "setup",
        "desc": "Yüzüstü uzan, alın yere yakın ve boyun rahat, kollar Y açısında ileri uzatılı.",
        "phase": "1. Başlangıç (Y Pozisyonu)"
      },
      {
        "badge": "action",
        "desc": "Omuzları kulaklardan uzak tutarak kolları yukarı kaldır ve sonra T açısına aç.",
        "phase": "2. Y-T Kaldırış"
      },
      {
        "badge": "finish",
        "desc": "Tepede arka omuz ve orta sırtı 1 saniye sıkıp yavaşça indir.",
        "phase": "3. Kontrollü İniş"
      }
    ],
    "primaryMuscles": [
      "back"
    ],
    "secondaryMuscles": [
      "shoulders",
      "traps"
    ],
    "tags": [
      "full_body",
      "upper_pull",
      "upper"
    ],
    "weightKey": "",
    "primarySubMuscles": "Orta Sırt",
    "secondarySubMuscles": "Üst Sırt & Trapez",
    "biomechanicalProof": "Düşük eklem stresiyle alt trapez ve arka omuzu izole ederek postür dengesini güçlendirir.",
    "fitCategory": "shoulder_raise",
    "fitName": "prone_y_raise",
    "fitNote": "Yüzüstü Y-T Sırt Açışı",
    "garminPrimaryMuscles": [
      "MIDDLE_BACK",
      "SHOULDERS"
    ],
    "garminSecondaryMuscles": [
      "TRAPS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "push",
    "cue": "Bandı sırt arkasına sabitle, dirsekleri 45° açıda tutarak elleri göğüs hizasından ileri it.",
    "diagram": "assets/diagrams/seq_floor_press.svg",
    "equipment": "resistance_band",
    "id": "rb_chest_press",
    "isComplex": false,
    "mechanic": "compound",
    "difficulty": "beginner",
    "muscle": "Orta Göğüs",
    "name": "Direnç Bandı Göğüs Presi",
    "positions": [
      {
        "badge": "setup",
        "desc": "Bandı kürek kemiklerinin altından geçirip iki ucunu avuçla, dirsekler göğüs hizasında.",
        "phase": "1. Bant Kurulumu"
      },
      {
        "badge": "action",
        "desc": "Nefes vererek elleri göğüs önünde birbirine yaklaştıracak şekilde ileri it.",
        "phase": "2. İleri İtiş"
      },
      {
        "badge": "finish",
        "desc": "Tepede göğsü 1 saniye sık ve gerginliği bırakmadan geri getir.",
        "phase": "3. Tepe Sıkıştırma"
      }
    ],
    "primaryMuscles": [
      "chest"
    ],
    "secondaryMuscles": [
      "triceps",
      "shoulders"
    ],
    "tags": [
      "full_body",
      "upper_push",
      "upper"
    ],
    "weightKey": "",
    "primarySubMuscles": "Orta Göğüs",
    "secondarySubMuscles": "Ön Omuz, Arka Kol Dış Baş",
    "biomechanicalProof": "Artan bant direnciyle itişin sonunda göğüs kasında yüksek kasılma sağlar ve ekleme nazik yük bindirir.",
    "fitCategory": "bench_press",
    "fitName": "band_chest_press",
    "fitNote": "Direnç Bandı Göğüs Presi",
    "garminPrimaryMuscles": [
      "CHEST"
    ],
    "garminSecondaryMuscles": [
      "TRICEPS",
      "SHOULDERS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "pull",
    "cue": "Bandı göz hizasına sabitle, dirsekleri yukarıda tutarak bandı alnına doğru çek ve dışa döndür.",
    "diagram": "assets/diagrams/seq_db_row.svg",
    "equipment": "resistance_band",
    "id": "rb_face_pull",
    "isComplex": false,
    "mechanic": "isolation",
    "difficulty": "beginner",
    "muscle": "Arka Omuz & Sırt",
    "name": "Direnç Bandı Face Pull",
    "positions": [
      {
        "badge": "setup",
        "desc": "Bandı sabit noktaya geçir, kollar önde gergin, ayaklar dengeli.",
        "phase": "1. Sabit Kurulum"
      },
      {
        "badge": "action",
        "desc": "Dirsekleri omuz hizasında tutarak bandı yüzüne doğru çek ve elleri iki yana aç.",
        "phase": "2. Yüz Hizası Çekiş"
      },
      {
        "badge": "finish",
        "desc": "Kürek kemiklerini ve arka omuzu 1 saniye sıkıp kontrollü uzat.",
        "phase": "3. Dış Rotasyon Sıkışı"
      }
    ],
    "primaryMuscles": [
      "back",
      "shoulders"
    ],
    "secondaryMuscles": [
      "biceps"
    ],
    "tags": [
      "full_body",
      "upper_pull",
      "upper"
    ],
    "weightKey": "",
    "primarySubMuscles": "Arka Omuz, Orta Sırt",
    "secondarySubMuscles": "Pazı Dış Baş",
    "biomechanicalProof": "Direnç bandıyla dış rotasyon ve yatay çekişi birleştirerek omuz sağlığını ve postürü korur.",
    "fitCategory": "row",
    "fitName": "band_face_pull",
    "fitNote": "Direnç Bandı Face Pull",
    "garminPrimaryMuscles": [
      "SHOULDERS",
      "MIDDLE_BACK"
    ],
    "garminSecondaryMuscles": [
      "BICEPS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "pull",
    "cue": "Bandın ortasına bas, dirsekleri gövde yanında kilitleyip avuçlar yukarı bakacak şekilde bük.",
    "diagram": "assets/diagrams/seq_biceps_curl.svg",
    "equipment": "resistance_band",
    "id": "rb_biceps_curl",
    "isComplex": false,
    "mechanic": "isolation",
    "difficulty": "beginner",
    "muscle": "Ön Kol",
    "name": "Direnç Bandı Biceps Curl",
    "positions": [
      {
        "badge": "setup",
        "desc": "İki ayakla bandın ortasına bas, dirsekler yanlarda sabit, sırt dik.",
        "phase": "1. Başlangıç (Gergin Bant)"
      },
      {
        "badge": "action",
        "desc": "Üst kolları oynatmadan bandı omuzlara doğru bük.",
        "phase": "2. Yukarı Büküş"
      },
      {
        "badge": "finish",
        "desc": "Tepede pazıyı 1 saniye sıkıp kontrollü indir.",
        "phase": "3. Tepe Sıkıştırma"
      }
    ],
    "primaryMuscles": [
      "biceps"
    ],
    "secondaryMuscles": [
      "forearms"
    ],
    "tags": [
      "upper_pull",
      "upper"
    ],
    "weightKey": "",
    "primarySubMuscles": "Pazı İç Baş, Pazı Dış Baş",
    "secondarySubMuscles": "Ön Kol & Dış Pazı",
    "biomechanicalProof": "Bant gerilimi hareketin tepe noktasında direnci artırarak ön kol ve pazıyı sürekli gerilim altında tutar.",
    "fitCategory": "curl",
    "fitName": "band_biceps_curl",
    "fitNote": "Direnç Bandı Biceps Curl",
    "garminPrimaryMuscles": [
      "BICEPS"
    ],
    "garminSecondaryMuscles": [
      "FOREARMS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "pull",
    "cue": "Dirsekleri bel yanında sabitle, belden savurma yapmadan dambılları kontrollü yukarı bük.",
    "diagram": "assets/diagrams/seq_biceps_curl.svg",
    "equipment": "dumbbell",
    "id": "db_biceps_curl",
    "isComplex": false,
    "mechanic": "isolation",
    "difficulty": "beginner",
    "muscle": "Ön Kol",
    "name": "Dambıl Biceps Curl",
    "positions": [
      {
        "badge": "setup",
        "desc": "Ayakta dik dur, avuç içleri karşıya dönük, dirsekler gövde yanında sabit.",
        "phase": "1. Başlangıç Duruşu"
      },
      {
        "badge": "action",
        "desc": "Sadece dirsek ekleminden bükerek dambılları omuz hizasına kaldır.",
        "phase": "2. Kontrollü Büküş"
      },
      {
        "badge": "finish",
        "desc": "Tepede 1 saniye sıkıp 2-3 saniyede yavaşça başlangıca indir.",
        "phase": "3. Eksantrik İniş"
      }
    ],
    "primaryMuscles": [
      "biceps"
    ],
    "secondaryMuscles": [
      "forearms"
    ],
    "tags": [
      "upper_pull",
      "upper"
    ],
    "weightKey": "curl",
    "primarySubMuscles": "Pazı İç Baş, Pazı Dış Baş",
    "secondarySubMuscles": "Ön Kol & Dış Pazı",
    "biomechanicalProof": "Avuç içleri yukarı dönük (supine) büküş pazının her iki başını doğrudan ve izole çalıştırır.",
    "fitCategory": "curl",
    "fitName": "dumbbell_biceps_curl",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "BICEPS"
    ],
    "garminSecondaryMuscles": [
      "FOREARMS"
    ],
    "garminMatchType": "exact_verified"
  },
  {
    "category": "push",
    "cue": "Gövdeyi öne eğ, üst kolu yere paralel sabitle ve yalnızca ön kolu geriye doğru düzleştir.",
    "diagram": "assets/diagrams/seq_overhead_triceps.svg",
    "equipment": "dumbbell",
    "id": "db_triceps_kickback",
    "isComplex": false,
    "mechanic": "isolation",
    "difficulty": "beginner",
    "muscle": "Arka Kol",
    "name": "Dambıl Triceps Kickback",
    "positions": [
      {
        "badge": "setup",
        "desc": "Dizler hafif bükülü, gövde düz ve öne eğik, dirsekler gövde yanında yukarıda sabit.",
        "phase": "1. Menteşe Kurulumu"
      },
      {
        "badge": "action",
        "desc": "Dirseği düşürmeden ön kolu geriye doğru tam düz olana kadar it.",
        "phase": "2. Geriye Kilitleme"
      },
      {
        "badge": "finish",
        "desc": "Arka kolda 1 saniye sıkıştırma yapıp 90° açıya geri dön.",
        "phase": "3. Tepe Sıkıştırma"
      }
    ],
    "primaryMuscles": [
      "triceps"
    ],
    "secondaryMuscles": [
      "shoulders"
    ],
    "tags": [
      "upper_push",
      "upper"
    ],
    "weightKey": "triceps",
    "primarySubMuscles": "Arka Kol Dış Baş, Arka Kol Uzun Baş",
    "secondarySubMuscles": "Arka Omuz",
    "biomechanicalProof": "Üst kol gövde arkasında sabitken dirseği tam düzleştirmek arka kolun uzun ve dış başını zirve gerilimde çalıştırır.",
    "fitCategory": "triceps_extension",
    "fitName": "dumbbell_kickback",
    "fitNote": "",
    "garminPrimaryMuscles": [
      "TRICEPS"
    ],
    "garminSecondaryMuscles": [
      "SHOULDERS"
    ],
    "garminMatchType": "exact_verified"
  }
];
