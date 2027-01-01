#!/usr/bin/env node
/**
 * ÇELİK KODU — 7 Şef Bekçisi, Köprü Gümrüğü & Hata Hafızası Denetçisi (Zero-Token Deterministic Watchdog)
 * Kullanım:
 *   node scripts/tab-watchdog.js --write-report
 *   node scripts/tab-watchdog.js
 */
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ROOT = path.resolve(__dirname, '..');
const INDEX_PATH = path.join(ROOT, 'index.html');
const DB_PATH = path.join(ROOT, 'js', 'exercises-db.js');
const REPORT_PATH = path.join(ROOT, 'docs', 'TAB_HEALTH.md');

const LOAD_ORDER_FILES = [
  { rel: 'js/chiefs/shared-core.js', owner: 'shared-core' },
  { rel: 'js/chiefs/bridge-customs.js', owner: 'bridge-customs' },
  { rel: 'js/chiefs/liaison-subchiefs.js', owner: 'liaison-subchiefs' },
  { rel: 'js/chiefs/profile-chief.js', owner: 'profile-guard' },
  { rel: 'js/chiefs/admin-portal.js', owner: 'profile-guard' },
  { rel: 'js/chiefs/library-chief.js', owner: 'library-guard' },
  { rel: 'js/chiefs/history-chief.js', owner: 'history-guard' },
  { rel: 'js/chiefs/analytics-chief.js', owner: 'analytics-guard' },
  { rel: 'js/chiefs/generator-chief.js', owner: 'generator-guard' },
  { rel: 'js/chiefs/workout-chief.js', owner: 'workout-guard' },
  { rel: 'js/app.js', owner: 'shared-core' },
  { rel: 'js/garmin-tredict-bridge.js', owner: 'garmin-tredict-guard' }
];

const TABS = [
  {
    id: 'generatorTab',
    agent: 'generator-guard',
    roomFile: 'js/chiefs/generator-chief.js',
    title: '1. Üretici Şefi',
    whatIsInside: 'Süre/ekipman seçimi, Günlük & Haftalık Program Üretici, Ardışık Gün Alt Kas Koruması, Alternatif Hareket Seçici',
    whatItDoes: 'Sana uygun antrenmanı kurar, ardışık günde doğrudan çalışmayan alt kasları seçer, gizli hareketi asla çıkarmaz',
    commonMistakes: 'Ardışık günde dünkü alt kası tekrar seçmesi, gizlenen hareketin çıkması, hareket değiştirirken ekranın zıplaması',
    entryFns: ['generateWorkout', 'handleGenerateWorkout', 'renderGeneratedWorkout', 'renderAiHybridHeroBanner', 'renderPendingWeeklyPlanPreview', 'swapSingleExercise', 'selectExerciseFromPicker'],
    keyPatterns: ['last_generated_workout', 'pending_ai_weekly', 'custom_gyms', 'last_location']
  },
  {
    id: 'activeWorkoutTab',
    agent: 'workout-guard',
    roomFile: 'js/chiefs/workout-chief.js',
    title: '2. Antrenman & Stüdyo Şefi',
    whatIsInside: 'Canlı Antrenman Ekranı, Helms Top-Set Ağırlık Hafızası, Dinlenme Sayacı, Haftalık Takvim, Kişisel Stüdyo',
    whatItDoes: 'Antrenman sırasında set/kilo/süre/dakika tutar, son ağır seti hatırlar, kendi özel programını kurdurur',
    commonMistakes: 'Back-off set kilosunu hatırlaması, süreli harekete 8-12 tekrar yazması, kardiyo dakikasını tekrara eklemesi',
    entryFns: ['renderActiveWorkout', 'openStudioAccordion', 'finishActiveWorkout', 'saveCompletedWorkout', 'startActiveWorkoutFromGenerated', 'renderCustomRoutine'],
    keyPatterns: ['active_state_', 'date_schedule_', 'date_overrides_', 'ai_program_', 'next_week_expanded_', 'incoming_prog_expanded_']
  },
  {
    id: 'libraryTab',
    agent: 'library-guard',
    roomFile: 'js/chiefs/library-chief.js',
    title: '3. Kütüphane Şefi',
    whatIsInside: 'Hazır Program Şablonları, Egzersiz Kataloğu, 3-Mod Birim Denetimi, "Havuzumdan Gizle" Butonu',
    whatItDoes: 'Tüm hareketlerin form/kas/birim kimliğini korur, istemediğin hareketi tüm sistemden gizler',
    commonMistakes: 'Süreli/dakikalı hareketi tekrarlı sanması, gizlenen hareketin sayacı bozması',
    entryFns: ['renderLibrary', 'renderLibraryExerciseCatalog', 'switchLibrarySubTab', 'toggleExcludeExercise'],
    keyPatterns: ['celik_excluded_exercises', 'custom_programs_']
  },
  {
    id: 'historyTab',
    agent: 'history-guard',
    roomFile: 'js/chiefs/history-chief.js',
    title: '4. Geçmiş Şefi',
    whatIsInside: 'Tamamlanan Antrenman Kartları, Köprü Gümrüğü Kayıt Onarımı, Seans Silme ve Düzenleme Modalı',
    whatItDoes: 'Tamamlanan seansları gümrükten geçirip saklar, bozuk veriyi engeller, düzenleme/silmeyi Analiz ile eşitler',
    commonMistakes: 'Bozuk/boş kaydın geçmişe sızması, kardiyo dakikasının tonaj şişirmesi, silinen kaydın Analizden düşmemesi',
    entryFns: ['renderHistory', 'deleteWorkoutLog', 'editWorkoutLog', 'computeEditLogDraftStats', 'setWorkoutLogs'],
    keyPatterns: ['history_']
  },
  {
    id: 'analyticsTab',
    agent: 'analytics-guard',
    roomFile: 'js/chiefs/analytics-chief.js',
    title: '5. Analiz Şefi',
    whatIsInside: 'Ön/Arka Vücut Kas Haritası, 31 Alt Kas Tablosu, Set Dayanıklılığı, Tekil Zirve Rekor, Haftalık Fitness/Kardiyo Puanları, Tartı & Mezura',
    whatItDoes: 'Kas yükünü, set dayanıklılığını, Epley zirve rekorunu, haftalık fitness/kardiyo puanını ve güncel kiloyu hesaplar',
    commonMistakes: 'Piramit/drop-seti güç düşüşü sanmak, çift Zirve Rekor basmak, 30 günlük eski tartı kiloyu sıfırlamak',
    entryFns: ['renderAnalytics', 'switchAnalyticsSubView', 'getExerciseCompartmentsForMuscle', 'analyzeIntraSessionFatigueAndDropOff', 'analyzeExerciseProgressionHistory', 'calculateWeeklyFitnessAndCardioScores', 'getAiDoctrineTelemetry', 'renderCombinedCoachReport'],
    keyPatterns: ['scale_', 'measurements_', 'mobility_tests_', 'coach_directive_', 'coach_dir_expanded_', 'last_weights_']
  },
  {
    id: 'profileTab',
    agent: 'profile-guard',
    roomFile: 'js/chiefs/profile-chief.js',
    title: '6. Profil Şefi',
    whatIsInside: 'Kullanıcı Hesabı, Bulut Senkronizasyonu, Parola/Anahtar İzolasyonu, WCAG Tema Kontrastı, Yedekleme',
    whatItDoes: 'Verilerini güvenle yedekler, şifre/API anahtarlarını buluttan izole eder ve tema okunabilirliğini korur',
    commonMistakes: 'Açık zeminde açık renk yazı kalması, dışa aktarımda gizli anahtar/şifre sızması',
    entryFns: ['updateProfileGeminiStatusUI', 'applyTheme', 'stripWatchBridgeSecretsFromObj', 'persistLastGeneratedWorkout'],
    keyPatterns: ['auth_users', 'session', 'active_user_id', 'logged_out', 'GEMINI', 'gcal_', 'emailjs_', 'bug_reports', 'system_telemetry_']
  },
  {
    id: 'garminTredictBridge',
    agent: 'garmin-tredict-guard',
    roomFile: 'js/garmin-tredict-bridge.js',
    title: '7. Garmin & Tredict Şefi',
    whatIsInside: 'Yeni Hareket Kas Denetçisi, İsimsiz+Notlu FIT Üretici, Orijinal Ad Koruyucu, Sağlık Verileri (Nabız/HRR/TUT)',
    whatItDoes: 'Yeni hareketlerin Garmin karşılığını library-guard kaslarıyla kıyaslar, olmayanları isimsiz+notlu gönderir, dönüşte saatin adını değil bizdeki orijinal adı koruyup sağlık verilerini ilgili şefe iletir',
    commonMistakes: 'Saatten gelen ham hareket adının olduğu gibi alınması, Garmin’de olmayan harekete zorlama isim verilmesi',
    entryFns: ['auditExerciseWithLibraryGuard', 'auditAllLibraryExercises', 'saveSentWorkoutManifest', 'analyzeActivityGroups', 'handoffCompletedActivitiesToTabChiefs', 'buildTredictPlanPayload'],
    keyPatterns: ['celik_garmin_sent_manifests_v1', 'celik_garmin_telemetry_v2', 'celik_garmin_resolved_sets_v1', 'celik_garmin_outbox_plans_v1']
  }
];

function getDynamicTabRanges(htmlLines) {
  const ranges = {};
  const tabStarts = [];
  htmlLines.forEach((line, idx) => {
    const m = line.match(/id="(generatorTab|activeWorkoutTab|libraryTab|historyTab|analyticsTab|profileTab)"/);
    if (m) tabStarts.push({ id: m[1], start: idx + 1 });
  });
  for (let i = 0; i < tabStarts.length; i++) {
    const cur = tabStarts[i];
    const next = tabStarts[i + 1];
    ranges[cur.id] = { start: cur.start, end: next ? next.start - 1 : cur.start + 300 };
  }
  const bridgeIdx = htmlLines.findIndex(l => l.includes('garmin-tredict-bridge.js'));
  ranges.garminTredictBridge = { start: bridgeIdx >= 0 ? bridgeIdx + 1 : 1, end: bridgeIdx >= 0 ? bridgeIdx + 1 : 1 };
  return ranges;
}

function extractFunctionsFromModule(jsLines, roomOwner, relFile) {
  const fns = [];
  let current = null;

  for (let i = 0; i < jsLines.length; i++) {
    const line = jsLines[i];
    const fnMatch = line.match(/^\s*(?:async\s+)?function\s+([a-zA-Z0-9_]+)\s*\(/);
    if (fnMatch) {
      if (current) {
        current.end = i;
        fns.push(current);
      }
      current = {
        name: fnMatch[1],
        roomOwner,
        relFile,
        start: i + 1,
        end: i + 1,
        reads: new Set(),
        writes: new Set(),
        scrollCalls: []
      };
    }
    if (current) {
      const getMatches = [...line.matchAll(/localStorage\.getItem\(([^)]+)\)/g)];
      getMatches.forEach(m => current.reads.add(m[1].trim()));
      const setMatches = [...line.matchAll(/localStorage\.(?:setItem|removeItem)\(([^,)]+)/g)];
      setMatches.forEach(m => current.writes.add(m[1].trim()));

      if (/\b(scrollIntoView|scrollTo)\s*\(/.test(line) && !line.trim().startsWith('//')) {
        const ctx = `${jsLines[i - 2] || ''} ${jsLines[i - 1] || ''} ${line}`;
        current.scrollCalls.push({ line: i + 1, code: line.trim(), guarded: /scrollToTop|savedScroll|anchorOffsetTop|savedY/.test(ctx) });
      }
    }
  }
  if (current) {
    current.end = jsLines.length;
    fns.push(current);
  }
  return fns;
}

function classifyFunctionOwner(fn) {
  if (fn.roomOwner && fn.roomOwner !== 'shared-core' && fn.roomOwner !== 'bridge-customs') {
    return fn.roomOwner;
  }
  for (const tab of TABS) {
    if (tab.entryFns.includes(fn.name)) return tab.agent;
  }
  return 'shared-core';
}

function checkRecIds(combinedAppText, dbText) {
  const exercises = (new Function(dbText + '; return EXERCISES_DB;'))();
  const dbIds = new Set();
  const duplicateIds = [];
  for (const ex of exercises) {
    if (!ex || !ex.id) continue;
    if (dbIds.has(ex.id)) duplicateIds.push(ex.id);
    dbIds.add(ex.id);
  }
  const recMatches = [...combinedAppText.matchAll(/\brecId\s*:\s*['"]([^'"]+)['"]/g)];
  const missing = [];
  for (const m of recMatches) {
    if (!dbIds.has(m[1])) missing.push(m[1]);
  }
  return { totalRecIds: recMatches.length, dbCount: dbIds.size, missing, duplicateIds };
}

function auditExerciseMedia(combinedAppText, dbText) {
  const exercises = (new Function(dbText + '; return EXERCISES_DB;'))();
  const ogMatch = combinedAppText.match(/window\.OPENGYM_GLOBAL_CATALOG = (\{[\s\S]*?\n        \});/);
  const opengym = ogMatch ? eval('(' + ogMatch[1] + ')') : {};
  const isGuideGlobal = /window\.exerciseGuideMap\s*=/.test(combinedAppText);

  const missingClipFiles = [];
  const staticOnlyExercises = [];
  for (const ex of exercises) {
    const og = opengym[ex.id];
    if (!og || !og.clip) {
      staticOnlyExercises.push(`${ex.id} (${ex.name})`);
    } else {
      const cleanClip = String(og.clip).split(/[?#]/)[0];
      if (!fs.existsSync(path.join(ROOT, cleanClip))) {
        missingClipFiles.push(`${ex.id} -> ${og.clip}`);
      }
    }
  }
  return {
    totalExercises: exercises.length,
    catalogParsed: Boolean(ogMatch),
    isGuideGlobal,
    missingClipFiles,
    staticOnlyExercises
  };
}

function createAppVmSandbox(moduleSources, dbText) {
  const store = new Map();
  const elCache = new Map();
  const defaultValuesById = {
    paramStyle: 'superset',
    paramGoal: 'hypertrophy',
    paramDuration: '45',
    logDuration: '45',
    logRpe: 'RPE 8 (İdeal)',
    logLocationType: 'salon'
  };
  const makeEl = (tag = 'div', id = '') => {
    const classes = new Set();
    return {
    id,
    tagName: String(tag).toUpperCase(),
    style: { setProperty() {}, removeProperty() {}, getPropertyValue: () => '' },
    classList: {
      add(...cls) { cls.forEach(c => { if (c) classes.add(c); }); },
      remove(...cls) { cls.forEach(c => classes.delete(c)); },
      toggle(c, force) {
        if (force === true) { classes.add(c); return true; }
        if (force === false) { classes.delete(c); return false; }
        if (classes.has(c)) { classes.delete(c); return false; }
        classes.add(c); return true;
      },
      contains: (c) => classes.has(c)
    },
    innerHTML: '',
    innerText: '',
    textContent: '',
    value: defaultValuesById[id] || '',
    options: [{ value: defaultValuesById[id] || '', text: defaultValuesById[id] || '' }],
    selectedIndex: 0,
    checked: false,
    disabled: false,
    dataset: {},
    children: [],
    childNodes: [],
    parentElement: null,
    scrollTop: 0,
    scrollHeight: 0,
    addEventListener() {},
    removeEventListener() {},
    setAttribute() {},
    getAttribute: () => null,
    removeAttribute() {},
    insertAdjacentHTML() {},
    appendChild(child) { return child; },
    removeChild(child) { return child; },
    remove() {},
    closest: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
    scrollIntoView() {},
    focus() {},
    click() {},
    getBoundingClientRect: () => ({ top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 })
    };
  };
  const getEl = (id) => {
    const k = String(id || '');
    if (!elCache.has(k)) elCache.set(k, makeEl('div', k));
    return elCache.get(k);
  };
  class MockStorage {
    get length() { return store.size; }
    key(i) { return Array.from(store.keys())[i] ?? null; }
    getItem(k) { return store.has(k) ? store.get(k) : null; }
    setItem(k, v) { store.set(k, String(v)); }
    removeItem(k) { store.delete(k); }
    clear() { store.clear(); }
  }
  const ls = new MockStorage();

  const sandbox = {
    Storage: MockStorage,
    MutationObserver: class { observe() {} disconnect() {} },
    console: { log() {}, warn() {}, error() {}, info() {} },
    Math, Date, JSON, Object, Array, String, Number, Boolean, RegExp, Map, Set, Promise, Error,
    Int32Array, Float32Array, Uint8Array,
    URL, URLSearchParams, Intl,
    parseInt, parseFloat, isNaN, isFinite, encodeURIComponent, decodeURIComponent,
    setTimeout: () => 0,
    clearTimeout: () => {},
    setInterval: () => 0,
    clearInterval: () => {},
    requestAnimationFrame: () => 0,
    addEventListener() {},
    removeEventListener() {},
    scrollTo() {},
    scrollBy() {},
    scrollY: 0,
    innerWidth: 390,
    innerHeight: 844,
    localStorage: ls,
    sessionStorage: ls,
    navigator: { userAgent: 'node', onLine: true, serviceWorker: { register: () => Promise.resolve(), addEventListener() {} } },
    location: { href: 'http://localhost:3000/', origin: 'http://localhost:3000', hostname: 'localhost', protocol: 'http:', pathname: '/', search: '', hash: '', reload() {} },
    history: { replaceState() {}, pushState() {} },
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    document: {
      visibilityState: 'visible',
      getElementById: getEl,
      querySelector: () => null,
      querySelectorAll: () => [],
      createElement: (t) => makeEl(t, ''),
      addEventListener() {},
      removeEventListener() {},
      body: makeEl('body', 'body'),
      documentElement: makeEl('html', 'html'),
      head: makeEl('head', 'head')
    },
    alert() {},
    confirm: () => true,
    prompt: () => '',
    fetch: () => Promise.resolve({ ok: false, status: 503, headers: { get: () => '' }, json: async () => ({}) })
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.self = sandbox;

  const uid = 'usr_exam';
  ls.setItem('celik_kodu_session', JSON.stringify({ userId: uid, authVerified: true, passwordPolicyVerified: true }));
  ls.setItem('celik_kodu_auth_users', JSON.stringify([{ id: uid, name: 'Test Sporcu', bodyweight: 85, telemetry: { currentWeight: 85 } }]));

  const ctx = vm.createContext(sandbox);
  vm.runInContext(dbText, ctx, { filename: 'js/exercises-db.js' });
  for (const mod of moduleSources) {
    vm.runInContext(mod.code, ctx, { filename: mod.rel });
  }

  ctx.__seedState = ({ history = [], scale = [], lastWeights = {}, bodyweight = 85 } = {}) => {
    store.clear();
    elCache.clear();
    ls.setItem('celik_kodu_session', JSON.stringify({ userId: uid, authVerified: true, passwordPolicyVerified: true }));
    ls.setItem('celik_kodu_auth_users', JSON.stringify([{ id: uid, name: 'Test Sporcu', bodyweight, telemetry: { currentWeight: bodyweight } }]));
    ls.setItem(`celik_kodu_history_${uid}`, JSON.stringify(history));
    ls.setItem(`celik_kodu_scale_${uid}`, JSON.stringify(scale));
    ls.setItem(`celik_kodu_last_weights_${uid}`, JSON.stringify(lastWeights));
    vm.runInContext(`
      activeWorkoutSession = null;
      activeWorkoutSetsData = {};
      currentGeneratedWorkout = null;
      selectedSplits = ['full_body'];
      selectedEquipments = [...ALL_EQUIPMENT_KEYS];
      if (window.CelikBridgeCustoms && typeof window.CelikBridgeCustoms.resetStats === 'function') {
        window.CelikBridgeCustoms.resetStats();
      }
      if (typeof getUserExcludedExerciseIds === 'function') getUserExcludedExerciseIds();
    `, ctx);
  };

  return ctx;
}

async function runAcademicMathSuite(moduleSources, dbText) {
  const ctx = createAppVmSandbox(moduleSources, dbText);
  const eng = ctx.window.CelikDomainEngine;
  const cases = [
    {
      id: 'T1',
      owner: 'analytics-guard',
      title: 'Artan piramit (Push Press 7.5→10→12.5 kg)',
      expected: 'category=pyramid & "Piramit Güç Artışı"',
      run: () => {
        ctx.__seedState();
        const item = eng.analyzeIntraSessionFatigueAndDropOff([{
          id: 't1', date: '2026-11-10', dateFormatted: '10 Kas',
          exercises: [{
            id: 'db_push_press', name: 'Dambıl Push Press',
            sets: [
              { weight: 7.5, reps: 12, completed: true },
              { weight: 10, reps: 12, completed: true },
              { weight: 12.5, reps: 10, completed: true }
            ]
          }]
        }]).items[0];
        const ok = Boolean(item && item.category === 'pyramid' && String(item.badgeText).includes('Piramit Güç Artışı'));
        return { ok, actual: item ? `${item.category} | ${item.badgeText}` : 'boş' };
      }
    },
    {
      id: 'T2',
      owner: 'analytics-guard',
      title: 'Isınma+Tepe+Back-Off vs Ağır Set -3 Çöküş',
      expected: 'A: drop_set ("Top-Set"); B: early_drop ("Ağır Set Düşüşü" & -3)',
      run: () => {
        ctx.__seedState();
        const resA = eng.analyzeIntraSessionFatigueAndDropOff([{
          id: 't2a', date: '2026-11-10',
          exercises: [{
            id: 'bb_incline_bench', name: 'Incline Barbell Bench',
            sets: [
              { weight: 25, reps: 12, completed: true },
              { weight: 35, reps: 10, completed: true },
              { weight: 25, reps: 10, completed: true }
            ]
          }]
        }]).items[0];
        const resB = eng.analyzeIntraSessionFatigueAndDropOff([{
          id: 't2b', date: '2026-11-13',
          exercises: [{
            id: 'bb_incline_bench', name: 'Incline Barbell Bench',
            sets: [
              { weight: 25, reps: 12, completed: true },
              { weight: 35, reps: 10, completed: true },
              { weight: 35, reps: 7, completed: true },
              { weight: 25, reps: 10, completed: true }
            ]
          }]
        }]).items[0];
        const ok = Boolean(
          resA && resA.category === 'drop_set' && String(resA.badgeText).includes('Top-Set')
          && resB && resB.category === 'early_drop' && String(resB.badgeText).includes('Ağır Set Düşüşü') && String(resB.badgeText).includes('-3')
        );
        return { ok, actual: `A:${resA?.category}(${resA?.badgeText}) | B:${resB?.category}(${resB?.badgeText})` };
      }
    },
    {
      id: 'T3',
      owner: 'analytics-guard',
      title: 'Kontrollü Drop-Set (45→40→35 kg × 10)',
      expected: 'category=drop_set & "Kontrollü Kilo Düşürme"',
      run: () => {
        ctx.__seedState();
        const item = eng.analyzeIntraSessionFatigueAndDropOff([{
          id: 't3', date: '2026-11-10',
          exercises: [{
            id: 'db_bench_press', name: 'Dambıl Bench Press',
            sets: [
              { weight: 45, reps: 10, completed: true },
              { weight: 40, reps: 10, completed: true },
              { weight: 35, reps: 10, completed: true }
            ]
          }]
        }]).items[0];
        const ok = Boolean(item && item.category === 'drop_set' && String(item.badgeText).includes('Kontrollü Kilo Düşürme'));
        return { ok, actual: item ? `${item.category} | ${item.badgeText}` : 'boş' };
      }
    },
    {
      id: 'T4',
      owner: 'analytics-guard',
      title: 'Willardson Sabit Kilo Normal Yorgunluk (-2 tekrar)',
      expected: 'category=normal_fatigue & "Doğal Kas Yorgunluğu (-2 tekrar)"',
      run: () => {
        ctx.__seedState();
        const item = eng.analyzeIntraSessionFatigueAndDropOff([{
          id: 't4', date: '2026-11-09',
          exercises: [{
            id: 'db_skullcrusher', name: 'Dambıl Skullcrusher',
            sets: [
              { weight: 7.5, reps: 8, completed: true },
              { weight: 7.5, reps: 8, completed: true },
              { weight: 7.5, reps: 6, completed: true }
            ]
          }]
        }]).items[0];
        const ok = Boolean(item && item.category === 'normal_fatigue' && String(item.badgeText).includes('Doğal Kas Yorgunluğu') && String(item.badgeText).includes('-2'));
        return { ok, actual: item ? `${item.category} | ${item.badgeText}` : 'boş' };
      }
    },
    {
      id: 'T5',
      owner: 'analytics-guard',
      title: 'Sabit Kilo Hızlı Güç Çöküşü (12→10→7 tekrar, -5)',
      expected: 'category=early_drop & "Hızlı Güç Düşüşü (-5 tekrar)"',
      run: () => {
        ctx.__seedState();
        const item = eng.analyzeIntraSessionFatigueAndDropOff([{
          id: 't5', date: '2026-11-13',
          exercises: [{
            id: 'db_bench_press', name: 'Dambıl Bench Press',
            sets: [
              { weight: 15, reps: 12, completed: true },
              { weight: 15, reps: 10, completed: true },
              { weight: 15, reps: 7, completed: true }
            ]
          }]
        }]).items[0];
        const ok = Boolean(item && item.category === 'early_drop' && String(item.badgeText).includes('Hızlı Güç Düşüşü') && String(item.badgeText).includes('-5'));
        return { ok, actual: item ? `${item.category} | ${item.badgeText}` : 'boş' };
      }
    },
    {
      id: 'T6',
      owner: 'library-guard',
      title: '3-Mod DB Denetimi (3 Cardio/5 Time/101 Rep), Emekli Katalog Koruması & Miras Hollow Body',
      expected: 'cardio=3, time=5, reps=101, func=55, retired(bw_butt_kicks+63)=purged; Hollow 12→10→8 normal_fatigue(sn), 40→20 early_drop',
      run: () => {
        ctx.__seedState();
        const counts = vm.runInContext(`(() => {
          const out = { cardio_min: 0, time_sec: 0, reps: 0 };
          EXERCISES_DB.forEach(e => { out[getExerciseMetricMode(e)]++; });
          return out;
        })()`, ctx);
        const hMode = eng.getExerciseMetricMode({ name: 'Hollow Body' });
        const h1 = eng.analyzeIntraSessionFatigueAndDropOff([{
          id: 't6a', date: '2026-10-16',
          exercises: [{
            name: 'Hollow Body',
            sets: [
              { weight: 0, reps: 12, completed: true },
              { weight: 0, reps: 10, completed: true },
              { weight: 0, reps: 8, completed: true }
            ]
          }]
        }]).items[0];
        const h2 = eng.analyzeIntraSessionFatigueAndDropOff([{
          id: 't6b', date: '2026-11-10',
          exercises: [{
            name: 'Hollow Body',
            sets: [
              { weight: 0, reps: 40, completed: true },
              { weight: 0, reps: 20, completed: true }
            ]
          }]
        }]).items[0];
        const latShuffle = vm.runInContext(`(() => {
          const ex = EXERCISES_DB.find(e => e.id === 'bw_lateral_shuffle');
          const funcItems = EXERCISES_DB.filter(e => typeof isFunctionalFitnessExercise === 'function' && isFunctionalFitnessExercise(e));
          const hasAllNew8 = ['db_dead_bug','db_alternating_twist_situp','db_bear_plank_pull_walkout','db_single_arm_straight_leg_toe_touch','db_jackknife_toe_reach','half_kneeling_plate_press','kneeling_plate_twist'].every(id => funcItems.some(e => e.id === id));
          const plateStepOk = ['half_kneeling_plate_press','kneeling_plate_twist'].every(id => {
            const item = EXERCISES_DB.find(e => e.id === id);
            return Boolean(item && item.isComplex === true && Array.isArray(item.primaryMuscles) && item.primaryMuscles.includes('quads') && item.primaryMuscles.includes('glutes'));
          }) && hasAllNew8;
          const absentFromDb = ['bw_butt_kicks', 'bw_pushup', 'db_cross_toe_touch', 'bb_back_squat'].every(id => !EXERCISES_DB.some(e => e.id === id));
          const prevMeta = window.CELIK_MASTER_CATALOG_META ? Object.assign({}, window.CELIK_MASTER_CATALOG_META) : null;
          const stalePayload = {
            version: 293,
            exercises: EXERCISES_DB.concat([{
              id: 'bw_butt_kicks',
              name: 'Topuk Kalçaya Koşu (Butt Kicks)',
              category: 'conditioning',
              equipment: 'bodyweight',
              primaryMuscles: ['hamstrings'],
              secondaryMuscles: []
            }]),
            opengymCatalog: { bw_butt_kicks: { id: '3037', clip: 'assets/opengym/clips/bw_butt_kicks.mp4' } },
            exerciseGuideMap: { bw_butt_kicks: { form: 'assets/exercises/bw_butt_kicks.webp', anatomi: null } }
          };
          localStorage.setItem('celik_kodu_cloud_master_catalog_v1', JSON.stringify(stalePayload));
          const applyRes = window.applyCloudMasterCatalogPayload(stalePayload, false);
          const bootRes = loadCachedCloudMasterCatalogOnBoot();
          const cleanedCacheObj = JSON.parse(localStorage.getItem('celik_kodu_cloud_master_catalog_v1') || '{}');
          const retiredPurged = absentFromDb
            && applyRes === true
            && bootRes === true
            && !EXERCISES_DB.some(e => e.id === 'bw_butt_kicks')
            && !(window.OPENGYM_GLOBAL_CATALOG && window.OPENGYM_GLOBAL_CATALOG.bw_butt_kicks)
            && !(window.exerciseGuideMap && window.exerciseGuideMap.bw_butt_kicks)
            && !String(cleanedCacheObj.exercisesJson || '').includes('bw_butt_kicks')
            && !String(cleanedCacheObj.opengymCatalogJson || '').includes('bw_butt_kicks')
            && !String(cleanedCacheObj.exerciseGuideMapJson || '').includes('bw_butt_kicks')
            && Array.isArray(cleanedCacheObj.retiredExerciseIds)
            && cleanedCacheObj.retiredExerciseIds.includes('bw_butt_kicks');
          localStorage.removeItem('celik_kodu_cloud_master_catalog_v1');
          if (prevMeta) window.CELIK_MASTER_CATALOG_META = prevMeta;
          else delete window.CELIK_MASTER_CATALOG_META;
          const libModeCounts = {};
          ['fitness', 'functional', 'cardio'].forEach(mode => {
            switchLibraryExerciseMode(mode);
            const badge = document.getElementById('libExCountBadge');
            libModeCounts[mode] = badge ? parseInt(String(badge.innerText || '0'), 10) : 0;
          });
          switchLibraryExerciseMode('fitness');
          return {
            equip: ex && ex.equipment,
            reqs: ex ? getExerciseRequiredEquipments(ex) : [],
            availWithoutBand: ex ? isExerciseEquipmentAvailable(ex, ['bodyweight', 'dumbbell']) : true,
            availWithBand: ex ? isExerciseEquipmentAvailable(ex, ['bodyweight', 'mini_band']) : false,
            funcCount: funcItems.length,
            funcNoCond: !funcItems.some(e => /^cond_/.test(e.id)),
            hasAllNew8: plateStepOk,
            retiredPurged,
            libModeCounts
          };
        })()`, ctx);
        const ok = counts.cardio_min === 3 && counts.time_sec === 4 && counts.reps === 110
          && latShuffle.retiredPurged === true
          && latShuffle.equip === 'mini_band'
          && latShuffle.reqs.includes('mini_band')
          && latShuffle.availWithoutBand === false
          && latShuffle.availWithBand === true
          && latShuffle.funcCount === 54
          && latShuffle.funcNoCond === true
          && latShuffle.hasAllNew8 === true
          && latShuffle.libModeCounts && latShuffle.libModeCounts.fitness === 60 && latShuffle.libModeCounts.functional === 54 && latShuffle.libModeCounts.cardio === 3
          && hMode === 'time_sec'
          && Boolean(h1 && h1.category === 'normal_fatigue' && String(h1.setChainText).includes('sn') && !String(h1.adviceText).includes('kiloya'))
          && Boolean(h2 && h2.category === 'early_drop' && String(h2.badgeText).includes('Süre Düşüşü'));
        return { ok, actual: `DB=${counts.cardio_min}/${counts.time_sec}/${counts.reps}, Func=${latShuffle.funcCount}, RetiredPurged=${latShuffle.retiredPurged}, LatShuffle=${latShuffle.equip}, H1=${h1?.category}, H2=${h2?.category}(${h2?.badgeText})` };
      }
    },
    {
      id: 'T7',
      owner: 'history-guard',
      title: 'Eşli Set Seçimi (10×12 + 15×8) & Geçmiş Kardiyo 0 Tonaj',
      expected: 'latest=15 kg × 8; editDraft cardio vol=0',
      run: () => {
        ctx.__seedState();
        const prog = eng.analyzeExerciseProgressionHistory([{
          id: 't7', date: '2026-11-10',
          exercises: [{
            id: 'db_bench_press', name: 'Dambıl Bench Press',
            sets: [
              { weight: 10, reps: 12, completed: true },
              { weight: 15, reps: 8, completed: true }
            ]
          }]
        }]).items[0];
        const editStats = ctx.computeEditLogDraftStats({
          exercises: [{
            id: 'cond_indoor_row', name: 'Kürek Çekme', category: 'conditioning',
            sets: [{ weight: 50, reps: 20, completed: true }]
          }]
        });
        const ok = Boolean(prog && prog.latestWeight === 15 && prog.latestReps === 8 && editStats.totalVolumeKg === 0);
        return { ok, actual: `latest=${prog?.latestWeight}kg×${prog?.latestReps}, editVol=${editStats.totalVolumeKg}` };
      }
    },
    {
      id: 'T8',
      owner: 'analytics-guard',
      title: 'Epley Zirve Rekoru (20×10) + Israetel 2 Seans Üst Üste Yorgunluk',
      expected: 'peak=20×10, twoSessionFatigue=true, status=dip',
      run: () => {
        ctx.__seedState();
        const mk = (id, d, w, r) => ({
          id, date: d, dateFormatted: d,
          exercises: [{ id: 'db_bench_press', name: 'Dambıl Bench Press', sets: [{ weight: w, reps: r, completed: true }] }]
        });
        const newestFirstLogs = [
          mk('s4', '2026-11-12', 17.5, 7),
          mk('s3', '2026-11-09', 17.5, 8),
          mk('s2', '2026-11-05', 20, 10),
          mk('s1', '2026-11-01', 15, 10)
        ];
        const p = eng.analyzeExerciseProgressionHistory(newestFirstLogs).items[0];
        const ok = Boolean(p && p.peakWeight === 20 && p.peakReps === 10 && p.twoSessionFatigue === true && p.status === 'dip' && String(p.badgeText).includes('2 Seansta Belirgin Yorgunluk'));
        return { ok, actual: p ? `peak=${p.peakWeight}×${p.peakReps}, 2s=${p.twoSessionFatigue}, status=${p.status}` : 'boş' };
      }
    },
    {
      id: 'T9',
      owner: 'workout-guard',
      title: 'Helms Top-Set Ağırlık Hafızası (35 kg) & Ağırlıksız BW ("")',
      expected: 'Incline=35 kg, Şınav="", Kürek=""',
      run: () => {
        ctx.__seedState({
          history: [{
            id: 'h9', date: '2026-11-10',
            exercises: [
              { id: 'bb_incline_bench', name: 'Incline Barbell Bench', sets: [{ weight: 25, reps: 12, completed: true }, { weight: 35, reps: 10, completed: true }, { weight: 25, reps: 10, completed: true }] },
              { id: 'bw_pushup', name: 'Şınav', equipment: 'bodyweight', sets: [{ weight: 0, reps: 12, completed: true }] },
              { id: 'cond_indoor_row', name: 'Kürek Çekme', category: 'conditioning', sets: [{ weight: 0, reps: 20, completed: true }] }
            ]
          }],
          lastWeights: { bb_incline_bench: 25, bw_pushup: 45, cond_indoor_row: 30 }
        });
        const wInc = eng.getExerciseRememberedWeight({ id: 'bb_incline_bench', name: 'Incline Barbell Bench' });
        const wPush = eng.getExerciseRememberedWeight({ id: 'bw_pushup', name: 'Şınav', equipment: 'bodyweight' });
        const wRow = eng.getExerciseRememberedWeight({ id: 'cond_indoor_row', name: 'Kürek Çekme' });
        const ok = wInc === 35 && wPush === '' && wRow === '';
        return { ok, actual: `Incline=${JSON.stringify(wInc)}, Şınav=${JSON.stringify(wPush)}, Kürek=${JSON.stringify(wRow)}` };
      }
    },
    {
      id: 'T10',
      owner: 'workout-guard',
      title: 'Süre/Dakika Açılış Varsayılanları ("8-12" Korumalı)',
      expected: 'Plank=30 sn (3 set), cond_indoor_row=20 dk (1 set)',
      run: () => {
        ctx.__seedState();
        vm.runInContext(`
          currentGeneratedWorkout = {
            title: 'Birim Sınavı',
            scheme: { sets: 3, reps: '8-12', rest: 45 },
            exercises: [
              { id: 'bw_plank', name: 'Plank', muscle: 'Core', category: 'core', equipment: 'bodyweight', targetSets: 3, targetReps: '8-12' },
              { id: 'cond_indoor_row', name: 'Kürek Çekme (Indoor Rowing)', muscle: 'Kondisyon', category: 'conditioning', equipment: 'cardio', targetSets: 3, targetReps: '8-12' }
            ]
          };
          startActiveWorkoutFromGenerated();
        `, ctx);
        const plankReps = vm.runInContext('activeWorkoutSetsData.bw_plank && activeWorkoutSetsData.bw_plank[0] && activeWorkoutSetsData.bw_plank[0].reps', ctx);
        const rowLen = vm.runInContext('activeWorkoutSetsData.cond_indoor_row && activeWorkoutSetsData.cond_indoor_row.length', ctx);
        const rowReps = vm.runInContext('activeWorkoutSetsData.cond_indoor_row && activeWorkoutSetsData.cond_indoor_row[0] && activeWorkoutSetsData.cond_indoor_row[0].reps', ctx);
        const ok = plankReps === 30 && rowLen === 1 && rowReps === 20;
        return { ok, actual: `Plank=${plankReps} sn, Kürek=${rowLen} set × ${rowReps} dk` };
      }
    },
    {
      id: 'T11',
      owner: 'analytics-guard',
      title: 'Kardiyo Puanı, 0 Tonaj & TUT Nabız Eşdeğer Dakika',
      expected: 'vol=0, strengthSets=0, rawMin=23 (20+3), eqMin=26 (20+6)',
      run: () => {
        const todayIso = ctx.toIsoDateKeyLocal(new Date());
        ctx.__seedState({
          history: [{
            id: 'h11',
            date: todayIso,
            dateFormatted: todayIso,
            exercises: [
              {
                id: 'cond_indoor_row',
                name: 'Kürek Çekme',
                category: 'conditioning',
                sets: [{ weight: 0, reps: 20, completed: true }],
                healthTelemetry: { avgHeartrate: 115 }
              },
              {
                id: 'bw_mountain_climber',
                name: 'Mountain Climber',
                category: 'conditioning',
                sets: [{ weight: 0, reps: 20, completed: true }],
                healthTelemetry: { totalTimeUnderTensionSec: 180, avgHeartrate: 150 }
              }
            ]
          }]
        });
        const cardVol = eng.calculateExerciseSetVolume({ id: 'cond_indoor_row', category: 'conditioning' }, 50, 20);
        const sc = eng.calculateWeeklyFitnessAndCardioScores(0);

        // Bug-Memory: Tüm antrenman süresi (durationSec: 2580 = 43 dk) Kettlebell Swing süresini ezmemeli
        ctx.__seedState({
          history: [{
            id: 'h11_kb',
            date: todayIso,
            dateFormatted: todayIso,
            healthSummary: { durationSec: 2580, heartrateAvg: 114, heartrateMax: 148 },
            exercises: [
              {
                id: 'kb_swing',
                name: 'Kettlebell Swing',
                category: 'legs_hinge',
                sets: [
                  { weight: 16, reps: 15, completed: true },
                  { weight: 16, reps: 15, completed: true },
                  { weight: 16, reps: 15, completed: true }
                ],
                healthTelemetry: { durationSec: 2580, timeUnderTensionSec: 180, avgHeartrate: 114 }
              }
            ]
          }]
        });
        const scKb = eng.calculateWeeklyFitnessAndCardioScores(0);
        const ok = cardVol === 0
          && sc.fitness.totalStrengthSetsDone === 0
          && sc.cardio.totalRawCardioMin === 23
          && sc.cardio.totalEqCardioMin === 26
          && scKb.cardio.totalRawCardioMin === 3
          && scKb.cardio.totalEqCardioMin === 3;
        return { ok, actual: `cardVol=${cardVol}, strSets=${sc.fitness.totalStrengthSetsDone}, rawMin=${sc.cardio.totalRawCardioMin}, eqMin=${sc.cardio.totalEqCardioMin}, kbRaw=${scKb.cardio.totalRawCardioMin}` };
      }
    },
    {
      id: 'T12',
      owner: 'analytics-guard',
      title: '45 Günlük Eski Tartı Kiloyu Aktif Tutma & BW Hacmi',
      expected: `bw=79.2 kg, pullup10=${(79.2 * 0.95 * 10).toFixed(1)}, telemetry=79.2`,
      run: () => {
        const isoDaysAgo = (d) => {
          const dt = new Date();
          dt.setDate(dt.getDate() - d);
          return ctx.toIsoDateKeyLocal(dt);
        };
        ctx.__seedState({
          bodyweight: 85,
          scale: [
            { id: 'sc_old', date: isoDaysAgo(90), weight: 81.0, timestamp: Date.now() - 90 * 86400000 },
            { id: 'sc_45', date: isoDaysAgo(45), weight: 79.2, timestamp: Date.now() - 45 * 86400000 }
          ]
        });
        const bw = eng.getUserActiveBodyweightKg();
        const vol = eng.calculateExerciseSetVolume({ id: 'bw_pullup', equipment: 'bodyweight', name: 'Barfiks' }, 0, 10);
        const tel = ctx.getAiDoctrineTelemetry();
        const expectedVol = Math.round(79.2 * 0.95 * 10 * 10) / 10;
        const ok = bw === 79.2 && Math.abs(vol - expectedVol) < 0.1 && tel && tel.currentWeight === 79.2;
        return { ok, actual: `bw=${bw}, pullupVol=${vol} (beklenen ${expectedVol}), tel=${tel?.currentWeight}` };
      }
    },
    {
      id: 'T13',
      owner: 'generator-guard',
      title: 'Gizli Hareket & Ev Ekipmanı İzolasyonu + 3-Mod Hedef Etiketi',
      expected: 'gizli=0, bar/makine=0, Plank="30 sn", Kürek="20 dk" (1 set)',
      run: () => {
        ctx.__seedState();
        const res = vm.runInContext(`(() => {
          toggleExcludeExercise('db_bench_press', { silent: true });
          selectedEquipments = ['dumbbell', 'bodyweight'];
          selectedSplits = ['full_body'];
          handleGenerateWorkout('bb_hybrid', '');
          const gen = currentGeneratedWorkout;
          const exs = (gen && gen.exercises) || [];
          const hasExcluded = exs.some(e => e.id === 'db_bench_press');
          const badEquip = exs.filter(e => !['dumbbell', 'bodyweight'].includes(e.equipment)).map(e => e.id);
          const stamped = assignAcademicBlockStructure([
            Object.assign({}, EXERCISES_DB.find(e => e.id === 'bw_plank')),
            Object.assign({}, EXERCISES_DB.find(e => e.id === 'cond_indoor_row'))
          ], 'straight', { sets: 3, reps: '8-12', rest: 60 });
          return {
            count: exs.length,
            hasExcluded,
            badEquipCount: badEquip.length,
            plankTarget: stamped[0]?.targetReps,
            rowTarget: stamped[1]?.targetReps,
            rowSets: stamped[1]?.targetSets
          };
        })()`, ctx);
        const ok = res.count >= 4
          && res.hasExcluded === false
          && res.badEquipCount === 0
          && res.plankTarget === '30 sn'
          && res.rowTarget === '20 dk'
          && res.rowSets === 1;
        return { ok, actual: `adet=${res.count}, gizli=${res.hasExcluded}, yabancıEkip=${res.badEquipCount}, Plank=${res.plankTarget}, Kürek=${res.rowSets}×${res.rowTarget}` };
      }
    },
    {
      id: 'T14',
      owner: 'generator-guard',
      title: 'Ardışık Gün Doğrudan Çalışmayan Alt Kas Seçimi (A3)',
      expected: 'Dünkü birincil 31 alt kasla çakışma = 0 (hem günlük hem haftalık ardışık günde)',
      run: () => {
        const yDt = new Date();
        yDt.setDate(yDt.getDate() - 1);
        yDt.setHours(18, 0, 0, 0);
        const yIso = ctx.toIsoDateKeyLocal(yDt);
        ctx.__seedState({
          history: [{
            id: 'h_yest',
            date: yIso,
            timestamp: yDt.getTime(),
            exercises: [
              { id: 'db_bench_press', name: 'Dambıl Bench Press', sets: [{ weight: 20, reps: 10, completed: true }] },
              { id: 'db_overhead_press', name: 'Dambıl Overhead Press', sets: [{ weight: 15, reps: 10, completed: true }] },
              { id: 'db_goblet_squat', name: 'Dambıl Goblet Squat', sets: [{ weight: 24, reps: 10, completed: true }] },
              { id: 'bw_pullup', name: 'Barfiks', sets: [{ weight: 0, reps: 8, completed: true }] },
              { id: 'bw_plank', name: 'Plank', sets: [{ weight: 0, reps: 40, completed: true }] }
            ]
          }]
        });
        const res = vm.runInContext(`(() => {
          selectedSplits = ['full_body'];
          selectedEquipments = [...ALL_EQUIPMENT_KEYS];
          handleGenerateWorkout('bb_hybrid', '');
          const gen = currentGeneratedWorkout;
          const blocked = new Set((gen && gen.historyContext && gen.historyContext.adjacentBlockedSubKeys31) || []);
          const overlaps = [];
          for (const ex of ((gen && gen.exercises) || [])) {
            const anat = getExerciseAnatomy(ex);
            const p31 = (anat && anat.primarySubKeys) || [];
            for (const pk of p31) {
              if (blocked.has(pk)) overlaps.push(ex.id + ':' + pk);
            }
          }
          // Haftalık ardışık gün testi (gerçek 24 saat aralıklı ardışık Cuma -> Cumartesi -> Pazar penceresi)
          const OrigDate = Date;
          const FRI_NOW = new OrigDate('2026-11-20T10:00:00+03:00').getTime();
          class FriMockDate extends OrigDate {
            constructor(...args) { super(args.length ? args[0] : FRI_NOW, ...(args.slice(1))); }
            static now() { return FRI_NOW; }
          }
          let wkDays = [];
          const wkOverlaps = [];
          let consecutivePairCount = 0;
          try {
            setWorkoutLogs([]);
            Date = FriMockDate;
            window.selectedAiWeeklyTemplate = 'full_body_abc';
            applyAiWeeklySchedule(null);
            wkDays = (window.pendingAiWeeklyPlan && window.pendingAiWeeklyPlan.days) || [];
            for (let i = 1; i < wkDays.length; i++) {
              const prevExs = (wkDays[i - 1] && wkDays[i - 1].workout && wkDays[i - 1].workout.exercises) || [];
              const curExs = (wkDays[i] && wkDays[i].workout && wkDays[i].workout.exercises) || [];
              const dPrev = new Set();
              prevExs.forEach(ex => {
                const anat = getExerciseAnatomy(ex);
                ((anat && anat.primarySubKeys) || []).forEach(pk => dPrev.add(pk));
              });
              consecutivePairCount++;
              curExs.forEach(ex => {
                const anat = getExerciseAnatomy(ex);
                ((anat && anat.primarySubKeys) || []).forEach(pk => {
                  if (dPrev.has(pk)) wkOverlaps.push(ex.id + ':' + pk);
                });
              });
            }
          } finally {
            Date = OrigDate;
          }
          return {
            blockedSize: blocked.size,
            dailyOverlapCount: overlaps.length,
            weeklyOverlapCount: wkOverlaps.length,
            consecutivePairCount,
            wkOverlaps: wkOverlaps.join(', '),
            d1: wkDays[0] && wkDays[0].workout ? wkDays[0].workout.exercises.map(e => e.id).join(',') : '',
            d2: wkDays[1] && wkDays[1].workout ? wkDays[1].workout.exercises.map(e => e.id).join(',') : '',
            genCount: ((gen && gen.exercises) || []).length
          };
        })()`, ctx);
        const ok = res.blockedSize >= 4 && res.genCount >= 4 && res.consecutivePairCount >= 2 && res.dailyOverlapCount === 0 && res.weeklyOverlapCount === 0;
        return { ok, actual: `korunanAltKas=${res.blockedSize}, günlükÇakışma=${res.dailyOverlapCount}, haftalıkArdışıkÇakışma=${res.weeklyOverlapCount}, ov=${res.wkOverlaps}` };
      }
    },
    {
      id: 'T15',
      owner: 'profile-guard',
      title: 'Şifre/API Anahtarı İzolasyonu & Açık Zemin Kontrast Denetimi',
      expected: '5 gizli alan sızıntısı = 0, açık zemin soluk yazı ihlali = 0',
      run: () => {
        ctx.__seedState();
        const leakCheck = vm.runInContext(`(() => {
          const dirty = {
            userId: 'usr_exam',
            password: '123',
            passwordHash: 'abc',
            salt: 'xyz',
            geminiApiKey: 'AIzaSecret',
            celik_gemini_api_key: 'AIzaSyPrefixedSecretKey1234',
            tredictToken: 'tok_secret',
            nested: { apiKey: 'k2', safeField: 'korundu' }
          };
          const c1 = window.CelikBridgeCustoms.sanitizeCloudExportBundle(dirty);
          const c2 = stripWatchBridgeSecretsFromObj(dirty, 0);
          const jsonStr = JSON.stringify({ c1, c2 });
          const leaked = ['password', 'passwordHash', 'salt', 'AIzaSecret', 'AIzaSyPrefixedSecretKey1234', 'tok_secret', 'k2'].filter(s => jsonStr.includes(s));
          return { leakedCount: leaked.length, safePreserved: c1?.nested?.safeField === 'korundu' };
        })()`, ctx);

        // Statik inline stil kontrast taraması: her bir CSS kural bloğunu ayrı incele (ternary kollarını birbirine karıştırmadan)
        let badContrastHits = 0;
        for (const m of moduleSources) {
          const lines = m.code.split('\n');
          for (const ln of lines) {
            const segments = ln.split(/['"`]/);
            for (const seg of segments) {
              if (/background(?:-color)?\s*:\s*#(?:FFFFFF|FFF\b|F8FAFC|F1F5F9|DCFCE7|FEF3C7)/i.test(seg)) {
                if (/(?:^|;|\s)color\s*:\s*#(?:FFFFFF|FFF\b|F3F6FA|F8FAFC|CBD5E1|B6F059|fde047|e9d5ff|a7f3d0)/i.test(seg)) {
                  badContrastHits++;
                }
              }
            }
          }
        }
        const ok = leakCheck.leakedCount === 0 && leakCheck.safePreserved === true && badContrastHits === 0;
        return { ok, actual: `sızıntı=${leakCheck.leakedCount}, güvenliAlan=${leakCheck.safePreserved}, kontrastİhlali=${badContrastHits}` };
      }
    },
    {
      id: 'T16',
      owner: 'garmin-tredict-guard',
      title: 'İsimsiz+Notlu Saat Gönderimi & Orijinal Hareket Adı + Nabız İadesi',
      expected: 'matchType=unmapped_noted, dönen ad="Dambıl Floor Press to Glute Bridge", nabız=148/166',
      run: () => {
        ctx.__seedState();
        const res = vm.runInContext(`(() => {
          localStorage.setItem('celik_garmin_enabled_usr_exam', 'true');
          const gt = window.GarminTredictChief;
          const audit = gt.auditExerciseWithLibraryGuard('db_plate_squat_halo');
          const dbEx = EXERCISES_DB.find(e => e.id === 'db_plate_squat_halo');
          gt.saveSentWorkoutManifest('Akşam İtiş', [Object.assign({}, dbEx, { sets: 2, targetReps: '10' })], 'act_watch_1');
          const groups = gt.analyzeActivityGroups({
            id: 'act_watch_1',
            title: 'Akşam İtiş',
            date: '2026-11-13T18:30:00Z',
            sportType: 'fitness_equipment',
            sportSubType: 'strength_training',
            summary: { duration: 600, heartrate: 148, heartrateMax: 166 },
            rounds: [
              { roundIndex: 0, type: 'active', exerciseCategory: 'BENCH_PRESS', exerciseName: 'BENCH_PRESS', repetitions: 10, weight: 20, duration: 42, heartrate: 146, heartrateMax: 162 },
              { roundIndex: 1, type: 'active', exerciseCategory: 'BENCH_PRESS', exerciseName: 'BENCH_PRESS', repetitions: 10, weight: 20, duration: 44, heartrate: 150, heartrateMax: 166 }
            ]
          });
          const g0 = groups && groups[0];
          return {
            auditStatus: audit && audit.matchType,
            resolvedId: g0 && g0.originalId,
            resolvedName: g0 && g0.originalName,
            avgHr: g0 && g0.healthTelemetry && g0.healthTelemetry.avgHeartrate,
            peakHr: g0 && g0.healthTelemetry && g0.healthTelemetry.maxHeartrate
          };
        })()`, ctx);
        const ok = res.auditStatus === 'unmapped_noted'
          && res.resolvedId === 'db_plate_squat_halo'
          && String(res.resolvedName || '').includes('Plaka Squat')
          && res.avgHr === 148
          && res.peakHr === 166;
        return { ok, actual: `audit=${res.auditStatus}, ad="${res.resolvedName}", nabız=${res.avgHr}/${res.peakHr}` };
      }
    },
    {
      id: 'T17',
      owner: 'history-guard',
      title: 'Köprü Gümrüğü (A2): Eksik Birim/Tarih Onarımı & Bozuk Kayıt Engeli',
      expected: 'bozuk/boş kayıt engellendi (>=2), kardiyo sahte tonajı 0 kg onarıldı (>=1)',
      run: () => {
        ctx.__seedState();
        const res = vm.runInContext(`(() => {
          window.CelikBridgeCustoms.resetStats();
          setWorkoutLogs([
            { id: 'bad_empty', exercises: [] },
            {
              id: 'repair_me',
              timestamp: 1763050000000,
              totalVolumeKg: 900,
              exercises: [
                { id: 'cond_indoor_row', weight: 45, exerciseVolume: 900, sets: [{ weight: 45, reps: 20, completed: true, volume: 900 }] }
              ]
            }
          ]);
          setScaleLogs([
            { id: 'bad_scale', weight: -12, date: '2026-11-10' },
            { weight: 82.4, timestamp: 1763050000000 }
          ]);
          const savedLogs = getWorkoutLogs();
          const savedScale = getScaleLogs();
          const st = window.CelikBridgeCustoms.getStats();
          return {
            logsLen: savedLogs.length,
            repairedIso: savedLogs[0]?.date,
            repairedVol: savedLogs[0]?.totalVolumeKg,
            repairedCardioFlag: savedLogs[0]?.exercises?.[0]?.isCardioMinutes,
            scaleLen: savedScale.length,
            repairedCount: st.repairedCount,
            rejectedCount: st.rejectedCount
          };
        })()`, ctx);
        const ok = res.logsLen === 1
          && /^\d{4}-\d{2}-\d{2}$/.test(String(res.repairedIso || ''))
          && res.repairedVol === 0
          && res.repairedCardioFlag === true
          && res.scaleLen === 1
          && res.repairedCount >= 2
          && res.rejectedCount >= 2;
        return { ok, actual: `kayıt=${res.logsLen}, tonaj=${res.repairedVol}kg, tartı=${res.scaleLen}, onarılan=${res.repairedCount}, engellenen=${res.rejectedCount}` };
      }
    },
    {
      id: 'T18',
      owner: 'analytics-guard',
      title: 'Hata Hafızası Sicili: Tekil "Zirve Rekor" & Kardiyo Dakika Tekrar Hariçliği',
      expected: 'Kart başına "Zirve Rekor" = 1 adet, tamamlanan seans tekrarında kardiyo dk = 0',
      run: () => {
        ctx.__seedState({
          history: [
            { id: 'p3', date: '2026-11-12', exercises: [{ id: 'db_bench_press', name: 'Dambıl Bench Press', sets: [{ weight: 20, reps: 10, completed: true }] }] },
            { id: 'p2', date: '2026-11-08', exercises: [{ id: 'db_bench_press', name: 'Dambıl Bench Press', sets: [{ weight: 25, reps: 10, completed: true }] }] },
            { id: 'p1', date: '2026-11-02', exercises: [{ id: 'db_bench_press', name: 'Dambıl Bench Press', sets: [{ weight: 17.5, reps: 10, completed: true }] }] }
          ]
        });
        const res = vm.runInContext(`(() => {
          const box = document.createElement('div');
          renderCombinedCoachReport(box);
          const peakCount = (String(box.innerHTML || '').match(/Zirve Rekor/g) || []).length;

          activeWorkoutSession = {
            title: 'Hata Hafızası Testi',
            exercises: [
              { id: 'db_bench_press', name: 'Dambıl Bench Press', category: 'push', equipment: 'dumbbell', muscle: 'Göğüs' },
              { id: 'cond_indoor_row', name: 'Kürek Çekme', category: 'conditioning', equipment: 'cardio', muscle: 'Kondisyon' }
            ]
          };
          activeWorkoutStartTime = Date.now() - 1800000;
          activeWorkoutSetsData = {
            db_bench_press: [{ setNo: 1, weight: 20, reps: 12, completed: true }],
            cond_indoor_row: [{ setNo: 1, weight: 0, reps: 25, completed: true }]
          };
          saveCompletedWorkout();
          const latest = getWorkoutLogs()[0];
          return { peakCount, totalReps: latest?.totalRepsCompleted };
        })()`, ctx);
        const ok = res.peakCount === 1 && res.totalReps === 12;
        return { ok, actual: `zirveRekorSayısı=${res.peakCount}, toplamTekrar=${res.totalReps} (25 dk kürek hariç)` };
      }
    },
    {
      id: 'T19',
      owner: 'library-guard',
      title: 'Bağlantı Alt Şefleri, Kutu Arıza Duvarı, Döngü Kilidi & Ekranda Bildirim',
      expected: 'Gizli hareket taslak+takvimden değişir, hatalı kutu karantinaya alınır, döngü=1, bildirim > 0',
      run: () => {
        ctx.__seedState();
        const res = vm.runInContext(`(() => {
          const L = window.CelikLiaisonSubChiefs;
          L.clearNotices();
          const uid = L.resolveCanonicalActiveUid();
          currentGeneratedWorkout = {
            id: 'g19',
            title: 'Test Taslak',
            exercises: [{ id: 'db_bench_press', name: 'Dambıl Bench Press', category: 'push', targetSets: 3, targetReps: '8-12' }]
          };
          const sched = getWeeklySchedule(uid);
          sched[2] = { id: 'tue19', title: 'Salı', rest: false, exercises: [{ id: 'db_bench_press', name: 'Dambıl Bench Press' }] };
          saveWeeklySchedule(sched, uid);
          toggleExcludeExercise('db_bench_press', { silent: true });

          const stillInDraft = currentGeneratedWorkout.exercises.some(e => e.id === 'db_bench_press');
          const stillInSched = (getWeeklySchedule(uid)[2]?.exercises || []).some(e => (e.id || e) === 'db_bench_press');

          const box1 = document.createElement('div');
          const box2 = document.createElement('div');
          const r1 = L.runWithFaultWall('Puan Kartı', box1, () => { throw new Error('test_err'); });
          const r2 = L.runWithFaultWall('Kas Haritası', box2, () => { box2.innerHTML = 'OK_MAP'; return true; });

          let depth = 0;
          const pingA = () => L.withLoopGuard('A<->B', () => { depth++; pingB(); });
          const pingB = () => L.withLoopGuard('A<->B', () => { depth++; pingA(); });
          pingA();

          return {
            stillInDraft,
            stillInSched,
            quarantined: !!(r1.quarantined && String(box1.innerHTML).includes('geçici koruma moduna alındı')),
            neighborSurvived: !!(r2.ok && box2.innerHTML === 'OK_MAP'),
            depth,
            loopBlocked: L.getLoopBlockedCount(),
            noticesCount: L.getNotices().length
          };
        })()`, ctx);
        const ok = !res.stillInDraft && !res.stillInSched && res.quarantined && res.neighborSurvived && res.depth === 1 && res.loopBlocked >= 1 && res.noticesCount >= 2;
        return { ok, actual: `taslakTemiz=${!res.stillInDraft}, takvimTemiz=${!res.stillInSched}, karantina=${res.quarantined}, komşuSağlam=${res.neighborSurvived}, bildirim=${res.noticesCount}` };
      }
    },
    {
      id: 'T20',
      owner: 'workout-guard',
      title: 'Hata Hafızası Sicili: Canlı Odak Dinlenme Ekranı, Çift Gelişim Eğrisi & Süperset Döngüsü',
      expected: 'Düz set dinlenme=aktif, çift eğri=kilo+tekrar, A1 bitişi=A2 önizleme, A2 bitişi=A1 tur 2',
      run: () => {
        ctx.__seedState();
        const res = vm.runInContext(`(() => {
          activeWorkoutSession = {
            title: 'T20 Dinlenme & Süperset Sınavı',
            scheme: { sets: 2, reps: 10, rest: 45 },
            exercises: [
              { id: 'db_bench_press', name: 'Dambıl Bench Press', category: 'push', targetSets: 2, targetReps: 10, blockType: 'straight', blockLabel: '1' },
              { id: 'lat_pulldown', name: 'Lat Pulldown', category: 'pull', targetSets: 2, targetReps: 10, blockType: 'superset', supersetRole: 1, blockLabel: 'A1', groupId: 'A' },
              { id: 'cable_row', name: 'Cable Row', category: 'pull', targetSets: 2, targetReps: 10, blockType: 'superset', supersetRole: 2, blockLabel: 'A2', groupId: 'A' }
            ]
          };
          activeWorkoutSetsData = {};
          activeWorkoutViewMode = 'focus';
          activeFocusExIndex = 0;
          activeFocusSetIndex = null;
          renderActiveWorkout();

          // 1. Düz set 1'i tamamla -> Dinlenme kartı ve çift eğri kontrolü
          completeSetAndStartRest('db_bench_press', 0);
          const c1 = document.getElementById('activeWorkoutContainer');
          const hasRestScreen = String(c1?.innerHTML || '').includes('daylight-rest-card');
          const hasDualCurve = String(c1?.innerHTML || '').includes('GELİŞİM EĞRİLERİ') && String(c1?.innerHTML || '').includes('KİLO') && String(c1?.innerHTML || '').includes('TEKRAR');

          // Dinlenmeyi kapat -> Sete dön
          dismissDaylightRest();

          // 2. Süperset A1'e geç ve Set 1'i tamamla -> Dinlenme ekranında A2 önizlemesi
          goToNextExercise();
          completeSetAndStartRest('lat_pulldown', 0);
          const hasA2Preview = String(c1?.innerHTML || '').includes('Cable Row') && String(c1?.innerHTML || '').includes('2. HAREKETE GEÇ');

          // Dinlenmeyi kapat -> Odak doğrudan A2'ye kaymalı
          dismissDaylightRest();
          const focusIsA2 = (activeFocusExIndex === 2);

          // 3. Süperset A2'yi tamamla -> Dinlenme ekranında A1 Tur 2 önizlemesi
          completeSetAndStartRest('cable_row', 0);
          const hasTur2Preview = String(c1?.innerHTML || '').includes('Lat Pulldown') && String(c1?.innerHTML || '').includes('SIRADAKİ TUR');

          // Dinlenmeyi kapat -> Odak tekrar A1'e dönmeli
          dismissDaylightRest();
          const focusIsA1Tur2 = (activeFocusExIndex === 1);

          return {
            hasRestScreen,
            hasDualCurve,
            hasA2Preview,
            focusIsA2,
            hasTur2Preview,
            focusIsA1Tur2
          };
        })()`, ctx);
        const ok = res.hasRestScreen && res.hasDualCurve && res.hasA2Preview && res.focusIsA2 && res.hasTur2Preview && res.focusIsA1Tur2;
        return { ok, actual: `dinlenmeKartı=${res.hasRestScreen}, çiftEğri=${res.hasDualCurve}, A2Önizleme=${res.hasA2Preview}, odakA2=${res.focusIsA2}, tur2Önizleme=${res.hasTur2Preview}, odakA1Tur2=${res.focusIsA1Tur2}` };
      }
    },
    {
      id: 'T21',
      owner: 'garmin-tredict-guard',
      title: 'Merkez Saat Kasası & Aynı Gün Bağımsız Yürüyüş İzolasyonu',
      expected: 'mühürlü saat kasası açık, açık metin sızıntısı 0, Defne Yürüyüşü (cond_walking) aynı gün kuvvet kaydını ezmeden bağımsız açıldı',
      run: () => {
        ctx.__seedState();
        const res = vm.runInContext(`(() => {
          const uid = 'usr_exam';
          localStorage.removeItem('celik_garmin_enabled_' + uid);
          localStorage.removeItem('celik_garmin_tredict_token_' + uid);
          localStorage.removeItem('celik_garmin_intervals_token_' + uid);

          setWorkoutLogs([
            {
              id: 'app_strength_nov14',
              date: '2026-11-14',
              timestamp: 1794650000000,
              program: 'Üst Vücut A',
              title: 'Üst Vücut A',
              totalVolumeKg: 200,
              exercises: [
                {
                  id: 'db_bench_press',
                  name: 'Dambıl Bench Press',
                  sets: [{ weight: 20, reps: 10, completed: true, volume: 200 }]
                }
              ]
            }
          ]);

          const sealRef = 'seal_exam_watch_vault_2026';
          const demoTr = 'trd_demo_vault_token_2026';
          const demoIcu = 'icu_demo_vault_key_2026';
          const vaultObj = {
            enabled: true,
            sealedTredict: window.CelikVaultCodec.sealWithKey(demoTr, sealRef),
            sealedIntervals: window.CelikVaultCodec.sealWithKey(demoIcu, sealRef),
            sealedGateway: '',
            sealRef,
            updatedAt: 1794675000000
          };
          const vaultKey = 'celik_garmin_watch_vault_v1_' + uid;
          localStorage.setItem(vaultKey, JSON.stringify(vaultObj));
          const rawVault = localStorage.getItem(vaultKey) || '';

          const walkAct = {
            id: 'tmd_walk_nov14',
            date: '2026-11-14T16:00:37.230Z',
            title: 'Defne Yürüyüş',
            sportType: 'walking',
            subSportType: 'generic',
            summary: {
              duration: 1276,
              durationTotal: 1286,
              distance: 2212.17,
              calories: 135,
              heartrate: 123,
              heartrateMax: 152,
              pace: 577,
              cadence: 121
            },
            rounds: []
          };
          localStorage.setItem('celik_garmin_telemetry_v2_' + uid, JSON.stringify([walkAct]));

          const gt = window.GarminTredictChief;
          gt.refreshFromCentralVault(uid);
          gt.handoffCompletedActivitiesToTabChiefs();

          const enabledAfterVault = gt.isGarminEnabledForCurrentUser();
          const finalLogs = getWorkoutLogs();
          const strengthLog = finalLogs.find(l => l && l.id === 'app_strength_nov14');
          const walkLog = finalLogs.find(l => l && l.garminActivityId === 'tmd_walk_nov14');

          const origLen = EXERCISES_DB.length;
          const origBackup = EXERCISES_DB.slice();
          const cloudExList = origBackup
            .map((e, idx) => idx === 0 ? Object.assign({}, e, { cue: 'CLOUD_VERIFIED_CUE' }) : e)
            .concat([{
              id: 'cloud_test_ex',
              name: 'Bulut Test Hareketi',
              category: 'conditioning',
              equipment: 'bodyweight',
              primaryMuscles: ['core'],
              secondaryMuscles: []
            }]);
          const appliedCatalog = window.applyCloudMasterCatalogPayload({
            version: 999,
            exerciseCount: cloudExList.length,
            exercises: cloudExList,
            opengymCatalog: {
              cloud_test_ex: { clip: 'assets/media/cloud_test.webp', still: 'assets/media/cloud_test.webp' }
            }
          }, true);
          const catalogUpdatedCue = EXERCISES_DB[0] && EXERCISES_DB[0].cue === 'CLOUD_VERIFIED_CUE';
          const catalogAddedEx = EXERCISES_DB.length === origLen + 1 && EXERCISES_DB.some(e => e.id === 'cloud_test_ex');
          const catalogMediaAdded = Boolean(window.OPENGYM_GLOBAL_CATALOG && window.OPENGYM_GLOBAL_CATALOG.cloud_test_ex);
          EXERCISES_DB.splice(0, EXERCISES_DB.length, ...origBackup);
          if (window.OPENGYM_GLOBAL_CATALOG) delete window.OPENGYM_GLOBAL_CATALOG.cloud_test_ex;

          return {
            enabledAfterVault,
            vaultSealedNoPlaintext: rawVault.includes('v1:') && !rawVault.includes(demoTr) && !rawVault.includes(demoIcu),
            logsLen: finalLogs.length,
            strengthIntact: Boolean(strengthLog && strengthLog.totalVolumeKg === 200 && strengthLog.exercises?.[0]?.id === 'db_bench_press'),
            walkExId: walkLog?.exercises?.[0]?.id || '',
            walkDate: walkLog?.date || '',
            walkIsCardio: Boolean(walkLog?.isCardioActivity),
            walkHrAvg: walkLog?.healthSummary?.heartrateAvg || 0,
            walkHrMax: walkLog?.healthSummary?.heartrateMax || 0,
            walkDist: walkLog?.healthSummary?.distanceMeters || 0,
            walkCals: walkLog?.healthSummary?.calories || 0,
            catalogSynced: Boolean(appliedCatalog && catalogUpdatedCue && catalogAddedEx && catalogMediaAdded)
          };
        })()`, ctx);
        const ok = res.enabledAfterVault
          && res.vaultSealedNoPlaintext
          && res.logsLen === 2
          && res.strengthIntact
          && res.walkExId === 'cond_walking'
          && res.walkDate === '2026-11-14'
          && res.walkIsCardio
          && res.walkHrAvg === 123
          && res.walkHrMax === 152
          && res.walkDist === 2212
          && res.walkCals === 135
          && res.catalogSynced;
        return {
          ok,
          actual: `kasa=${res.enabledAfterVault}/mühür=${res.vaultSealedNoPlaintext}, katalog=${res.catalogSynced}, kuvvet=${res.strengthIntact}, kayıt=${res.logsLen}, yürüyüş=${res.walkExId}(${res.walkDist}m,${res.walkHrAvg}/${res.walkHrMax}bpm,${res.walkCals}kcal)`
        };
      }
    },
    {
      id: 'T22',
      owner: 'garmin-tredict-guard',
      title: 'Çoklu Cihaz İsim Düzenleme Koruması & Saat/Geçmiş Senkronu',
      expected: 'eski saat önbelleği kullanıcı düzenlemesini ezemez, ilk bulut açılış kapısı erken push engeller, aynı gün kuvvet+yürüyüş korunur, saat paneli güncel başlığı gösterir',
      run: () => {
        ctx.__seedState();
        const res = vm.runInContext(`(() => {
          const uid = 'usr_exam';
          const NEW_TITLE = "Kan Şekeri Yükselmesi Sonrası (202 - 96'a Düştü)";
          const OLD_TITLE = 'Defne Yürüyüş';
          const EDITED_AT = 1794678124261;
          localStorage.setItem('celik_garmin_enabled_' + uid, 'true');

          const strengthLog = {
            id: 'app_strength_14',
            date: '2026-11-14',
            timestamp: 1794650000000,
            program: 'Üst Vücut A',
            title: 'Üst Vücut A',
            totalVolumeKg: 200,
            exercises: [{ id: 'db_bench_press', name: 'Dambıl Bench Press', sets: [{ weight: 20, reps: 10, completed: true, volume: 200 }] }]
          };
          const editedWalkLog = {
            id: 'garmin_tmd_nov14',
            garminActivityId: 'tmd_nov14',
            sourceChief: 'garmin-tredict-guard',
            isCardioActivity: true,
            date: '2026-11-14',
            timestamp: 1794672037230,
            program: NEW_TITLE,
            title: NEW_TITLE,
            userEditedAt: EDITED_AT,
            healthSummary: { heartrateAvg: 123, heartrateMax: 152, calories: 135, distanceMeters: 2212 },
            exercises: [{
              id: 'cond_walking',
              name: 'Tempo Yürüyüş',
              primaryMuscles: ['quads', 'calves'],
              sets: [{ setNo: 1, weight: 0, reps: 1, completed: true, durationSec: 1276 }]
            }]
          };
          const staleWalkLog = Object.assign({}, editedWalkLog, {
            program: OLD_TITLE,
            title: OLD_TITLE,
            userEditedAt: 0
          });
          const staleWatchAct = {
            id: 'tmd_nov14',
            date: '2026-11-14T16:00:37.230Z',
            title: OLD_TITLE,
            sportType: 'walking',
            subSportType: 'generic',
            summary: { duration: 1276, durationTotal: 1286, distance: 2212, calories: 135, heartrate: 123, heartrateMax: 152 },
            rounds: []
          };

          localStorage.setItem('celik_kodu_history_' + uid, JSON.stringify([editedWalkLog, strengthLog]));
          localStorage.setItem('celik_garmin_telemetry_v2_' + uid, JSON.stringify([Object.assign({}, staleWatchAct)]));

          // 1) Açılış kapısı: ilk bulut eşitlemesi bitmeden handoff buluta yazmamalı; düzenlenmiş başlığı saat önbelleğine aktarmalı
          const origSyncToCloud = window.syncWorkoutLogsToCloud;
          let prematureCloudPushCount = 0;
          window.syncWorkoutLogsToCloud = () => { prematureCloudPushCount++; };
          window._initialWorkoutLogsCloudSyncDone = false;

          const gt = window.GarminTredictChief;
          gt.handoffCompletedActivitiesToTabChiefs();
          const afterHandoffWatch = JSON.parse(localStorage.getItem('celik_garmin_telemetry_v2_' + uid) || '[]')[0] || {};
          const afterHandoffWalk = JSON.parse(localStorage.getItem('celik_kodu_history_' + uid) || '[]').find(l => l && l.id === 'garmin_tmd_nov14') || {};

          // 2) mergeWorkoutLogCollections: hem çekme (pull) hem eski cihazdan itme (push) yönünde yeni userEditedAt kazanmalı, aynı gün kuvvet+yürüyüş kalmalı
          const pullMerge = mergeWorkoutLogCollections([staleWalkLog, strengthLog], [editedWalkLog, strengthLog], uid);
          const pushMerge = mergeWorkoutLogCollections([editedWalkLog, strengthLog], [staleWalkLog, strengthLog], uid);
          const pullWalk = (pullMerge.mergedLogs || []).find(l => l && l.id === 'garmin_tmd_nov14') || {};
          const pushWalk = (pushMerge.mergedLogs || []).find(l => l && l.id === 'garmin_tmd_nov14') || {};

          // 3) Onay kapsülü hijyeni (puanlanmış walking bildirimi gizlenir) + pending kuvvet seansında saat başlığı yayılımı
          localStorage.setItem('celik_garmin_telemetry_v2_' + uid, JSON.stringify([Object.assign({}, staleWatchAct)]));
          gt.renderHistoryGarminSyncPanel();
          const walkPanelHtml = String(document.getElementById('garminHistorySyncContainer').innerHTML || '');

          const pendingStrAct = {
            id: 'tmd_str_pending',
            date: new Date().toISOString(),
            title: OLD_TITLE,
            sportType: 'training',
            subSportType: 'strength_training',
            summary: { duration: 2100, durationTotal: 2200, calories: 210, heartrate: 128, heartrateMax: 152 },
            rounds: [{ setType: 'active', exerciseCategory: 'chest', exerciseName: 'dumbbell_chest_press', repetitions: 10, weight: 20, duration: 40, heartrate: 125, heartrateMax: 138 }]
          };
          localStorage.setItem('celik_garmin_telemetry_v2_' + uid, JSON.stringify([pendingStrAct]));
          gt.propagateWorkoutLogTitleToWatch({ id: 'garmin_tmd_str_pending', garminActivityId: 'tmd_str_pending', program: NEW_TITLE, title: NEW_TITLE, userEditedAt: EDITED_AT });
          gt.renderHistoryGarminSyncPanel();
          const propagatedWatch = JSON.parse(localStorage.getItem('celik_garmin_telemetry_v2_' + uid) || '[]')[0] || {};
          const panelHtml = String(document.getElementById('garminHistorySyncContainer').innerHTML || '');

          window.syncWorkoutLogsToCloud = origSyncToCloud;
          window._initialWorkoutLogsCloudSyncDone = true;

          return {
            prematureCloudPushCount,
            handoffKeptTitle: afterHandoffWalk.program === NEW_TITLE,
            handoffUpdatedWatchTitle: afterHandoffWatch.title === NEW_TITLE,
            pullCount: (pullMerge.mergedLogs || []).length,
            pullWon: pullWalk.program === NEW_TITLE && Number(pullWalk.userEditedAt) === EDITED_AT,
            pushCount: (pushMerge.mergedLogs || []).length,
            pushWon: pushWalk.program === NEW_TITLE && Number(pushWalk.userEditedAt) === EDITED_AT,
            walkPanelHidden: walkPanelHtml === '',
            propagatedWatchTitle: propagatedWatch.title === NEW_TITLE,
            panelHasNewTitle: panelHtml.includes('Kan Şekeri Yükselmesi Sonrası'),
            panelDropsOldTitle: !panelHtml.includes(OLD_TITLE)
          };
        })()`, ctx);
        const ok = res.prematureCloudPushCount === 0
          && res.handoffKeptTitle
          && res.handoffUpdatedWatchTitle
          && res.pullCount === 2
          && res.pullWon
          && res.pushCount === 2
          && res.pushWon
          && res.walkPanelHidden
          && res.propagatedWatchTitle
          && res.panelHasNewTitle
          && res.panelDropsOldTitle;
        return {
          ok,
          actual: `erkenPush=${res.prematureCloudPushCount}, eldenÇıkış=${res.handoffKeptTitle}/${res.handoffUpdatedWatchTitle}, pull=${res.pullWon}(${res.pullCount}), push=${res.pushWon}(${res.pushCount}), walkPanelGizli=${res.walkPanelHidden}, panel=${res.panelHasNewTitle}/eskiYok=${res.panelDropsOldTitle}`
        };
      }
    },
    {
      id: 'T23',
      owner: 'garmin-tredict-guard',
      title: 'Kanonik Takvim Çözümlemesi & Sıfır Mükerrer Saat Gönderimi',
      expected: 'haftalık+tarih çakışmasında mükerrer gün = 0, override tekil geçerli, başlıkta kısa ay tarih öneki',
      run: () => {
        ctx.__seedState();
        const res = vm.runInContext(`(() => {
          const uid = 'usr_exam';
          localStorage.setItem('celik_garmin_enabled_' + uid, 'true');

          const now = new Date();
          const todayIso = toIsoDateKeyLocal(now);

          const weeklySched = {
            '1': { title: 'Pzt: İtiş', exercises: [{ id: 'bb_bench_press', name: 'Bench', sets: 3, reps: 10, weight: 60 }] },
            '3': { title: 'Çar: Çekiş', exercises: [{ id: 'bw_pullup', name: 'Barfiks', sets: 3, reps: 8, weight: 0 }] },
            '5': { title: 'Cum: Bacak', exercises: [{ id: 'db_goblet_squat', name: 'Squat', sets: 3, reps: 12, weight: 24 }] }
          };

          localStorage.setItem('celik_kodu_weekly_schedule_' + uid, JSON.stringify(weeklySched));
          const dateOverrides = {};
          dateOverrides[todayIso] = {
            title: 'Bugün: Özel İtiş',
            exercises: [{ id: 'bb_bench_press', name: 'Bench', sets: 4, reps: 10, weight: 65 }]
          };
          localStorage.setItem('celik_kodu_date_schedule_' + uid, JSON.stringify(dateOverrides));

          const planRes = window.resolveUnifiedScheduleForNextDays(7);
          const dates = planRes.multiDays.map(d => d.calendarDate);
          const uniqueDates = new Set(dates);
          const hasZeroDuplicates = dates.length === uniqueDates.size;

          const todayItem = planRes.multiDays.find(d => d.calendarDate === todayIso);
          const hasDatePrefix = Boolean(todayItem && /^\\d{1,2}\\s+[A-Za-zÇŞĞÖÜıİçşğöü]+\\s+•\\s+/.test(todayItem.title));
          const overrideApplied = Boolean(todayItem && todayItem.title.includes('Bugün: Özel İtiş') && todayItem.exercises[0].weight === 65 && hasDatePrefix);

          return {
            totalDays: planRes.multiDays.length,
            hasZeroDuplicates,
            overrideApplied,
            hasDatePrefix,
            todayTitle: todayItem ? todayItem.title : '',
            uniqueDateCount: uniqueDates.size
          };
        })()`, ctx);
        const ok = res.totalDays >= 1 && res.hasZeroDuplicates && res.overrideApplied && res.hasDatePrefix;
        return {
          ok,
          actual: `toplamGün=${res.totalDays}, mükerrersiz=${res.hasZeroDuplicates}, overrideTekil=${res.overrideApplied}, başlık="${res.todayTitle}"`
        };
      }
    },
    {
      id: 'T24',
      owner: 'profile-guard',
      title: 'Bulut Birleşmesinde Sıfır Boş (undefined) Alan',
      expected: 'saat/sağlık bilgisi olmayan eski kayıt birleşince undefined alan = 0, telefondaki yeni seans korunur',
      run: () => {
        ctx.__seedState();
        const res = vm.runInContext(`(() => {
          const oldLog = { id: 'log_old_1', date: '2026-10-01', timestamp: 1790000000000, program: 'Eski', exercises: [{ id: 'bb_bench_press', name: 'Bench', sets: [{ setNo: 1, weight: 60, reps: 10, completed: true }] }] };
          const phoneLog = { id: 'log_phone_today', date: '2026-11-16', timestamp: 1795000000000, program: 'Bugün', exercises: [{ id: 'db_rdl', name: 'RDL', sets: [{ setNo: 1, weight: 20, reps: 12, completed: true }] }] };
          const cloud = [JSON.parse(JSON.stringify(oldLog))];
          const local = [JSON.parse(JSON.stringify(phoneLog)), JSON.parse(JSON.stringify(oldLog))];
          const out = mergeWorkoutLogCollections(local, cloud, 'usr_exam').mergedLogs;
          const undefPaths = [];
          const walk = (o, p) => {
            if (o && typeof o === 'object') Object.keys(o).forEach(k => {
              if (o[k] === undefined) undefPaths.push(p + k); else walk(o[k], p + k + '.');
            });
          };
          walk(out, '');
          return { undefCount: undefPaths.length, sample: undefPaths.slice(0, 3).join(','), phoneKept: out.some(l => l.id === 'log_phone_today'), total: out.length };
        })()`, ctx);
        const ok = res.undefCount === 0 && res.phoneKept && res.total === 2;
        return {
          ok,
          actual: `undefined=${res.undefCount}${res.sample ? ' (' + res.sample + ')' : ''}, telefonSeansıKorundu=${res.phoneKept}, toplam=${res.total}`
        };
      }
    },
    {
      id: 'T25',
      owner: 'garmin-tredict-guard',
      title: 'Onay Bekleyen Kapsülde Sıfır Boş / Mükerrer Seans',
      expected: 'set verisi olmayan veya geçmişte kaydı olan saat seansı onaya düşmez; gerçek yeni seans düşer',
      run: () => {
        ctx.__seedState();
        const res = vm.runInContext(`(() => {
          const uid = 'usr_exam';
          localStorage.setItem('celik_garmin_enabled_' + uid, 'true');
          localStorage.removeItem('celik_garmin_approved_activities_v1_' + uid);
          localStorage.removeItem('celik_garmin_dismissed_activities_v1_' + uid);
          const mk = (id, iso, rounds) => ({ id, date: iso, title: 'Güç', sportType: 'training', subSportType: 'strength_training', summary: { duration: 2400, durationTotal: 2500, calories: 200, heartrate: 120, heartrateMax: 150 }, rounds });
          const act = (n) => ({ setType: 'active', exerciseCategory: 'chest', exerciseName: 'dumbbell_chest_press', repetitions: 10, weight: 20, duration: 40, heartrate: 120, heartrateMax: 130 });
          const emptyOld = mk('t25_empty', '2026-10-03T09:11:00.000Z', []);
          const doneInHistory = mk('t25_done', '2026-10-12T15:55:00.000Z', [act(1), act(2), act(3)]);
          const brandNew = mk('t25_new', '2026-11-16T17:00:00.000Z', [act(1), act(2), act(3)]);
          localStorage.setItem('celik_garmin_telemetry_v2_' + uid, JSON.stringify([emptyOld, doneInHistory, brandNew]));
          localStorage.setItem('celik_kodu_history_' + uid, JSON.stringify([{ id: 'garmin_t25_done', garminActivityId: 't25_done', date: '2026-10-12', timestamp: 1791823667191, program: 'Eski', exercises: [{ id: 'db_bench_press', name: 'Bench', sets: [{ weight: 20, reps: 10, completed: true }] }] }]));
          window.GarminTredictChief.renderHistoryGarminSyncPanel();
          const html = String(document.getElementById('garminHistorySyncContainer').innerHTML || '');
          const m = html.match(/(\\d+) Bildirim/);
          return { count: m ? Number(m[1]) : 0, hasNew: html.includes('t25_new') || html.includes(encodeURIComponent('t25_new')), hasEmpty: html.includes('t25_empty'), hasDone: html.includes('t25_done') };
        })()`, ctx);
        const ok = res.count === 1 && res.hasNew && !res.hasEmpty && !res.hasDone;
        return { ok, actual: `bildirim=${res.count}, yeniVar=${res.hasNew}, boşVar=${res.hasEmpty}, kayıtlıVar=${res.hasDone}` };
      }
    },
    {
      id: 'T26',
      owner: 'analytics-guard',
      title: 'Set Arası Plank = Kuvvet, Jumping Jack = Kardiyo',
      expected: 'set arası plank kuvvet seti sayılır, jumping jack kuvvet setine girmez ve kardiyo listesinde görünür',
      run: () => {
        ctx.__seedState();
        const res = vm.runInContext(`(() => {
          const uid = 'usr_exam';
          const today = toIsoDateKeyLocal(new Date());
          const baseEx = { id: 'db_lateral_raise', name: 'Dambıl Lateral Raise', category: 'push', muscle: 'Yan Omuz', equipment: 'dumbbell', completedSetsCount: 3, sets: [1,2,3].map(n => ({ setNo: n, weight: 7.5, reps: 12, completed: true, volume: 90 })) };
          const mk = (extras) => ({ id: 'log_t26', date: today, timestamp: Date.now(), program: 'T26', totalVolumeKg: 270, exercises: [baseEx].concat(extras) });
          const plank = { id: 'bw_plank', name: 'Plank (Set Arası)', category: 'core', muscle: 'Derin İç Karın, Ön Karın', equipment: 'bodyweight', isTimeBased: true, isInterSetExtra: true, completedSetsCount: 1, sets: [{ setNo: 1, weight: 0, reps: 45, completed: true, volume: 0 }] };
          const jack = { id: 'bw_jumping_jack', name: 'Jumping Jack (Set Arası)', category: 'conditioning', muscle: 'Üst Baldır, Alt Baldır, Yan Omuz', equipment: 'bodyweight', isInterSetExtra: true, completedSetsCount: 2, sets: [{ setNo: 1, weight: 0, reps: 30, completed: true, volume: 0 }, { setNo: 2, weight: 0, reps: 30, completed: true, volume: 0 }] };
          const run = (logs) => {
            localStorage.setItem('celik_kodu_history_' + uid, JSON.stringify(logs));
            const r = calculateWeeklyFitnessAndCardioScores(0);
            return { sets: r.fitness.totalStrengthSetsDone, cardio: JSON.stringify(r.cardio || {}) };
          };
          const base = run([mk([])]);
          const withPlank = run([mk([plank])]);
          const withJack = run([mk([jack])]);
          return { base: base.sets, plank: withPlank.sets, jack: withJack.sets, jackInCardio: withJack.cardio.includes('Jumping Jack') && !base.cardio.includes('Jumping Jack') };
        })()`, ctx);
        const ok = res.base === 3 && res.plank === 4 && res.jack === 3 && res.jackInCardio;
        return { ok, actual: `temel=${res.base}, plankİle=${res.plank} (beklenen 4), jackİle=${res.jack} (beklenen 3), jackKardiyoda=${res.jackInCardio}` };
      }
    },
    {
      id: 'T27',
      owner: 'workout-guard',
      title: 'Süreli Set Arası Sayaç & Odak Ekranı Ekleme',
      expected: 'süreli ara hareket otomatik yapıldı sayılmaz, sayaç açılır, süre bitince yapıldı olur; Odak dinlenme ekranında ekle düğmesi var',
      run: () => {
        ctx.__seedState();
        const res = vm.runInContext(`(() => {
          const ex = { id: 'db_lateral_raise', name: 'Lateral Raise', equipment: 'dumbbell', category: 'push', muscle: 'Yan Omuz' };
          activeWorkoutSession = { title: 'T27', exercises: [ex], scheme: { sets: 3, reps: '10', rest: 45 } };
          activeWorkoutSetsData = { db_lateral_raise: [1,2,3].map(n => ({ setNo: n, weight: 5, reps: 10, completed: n === 1, completedAt: null })) };
          activeInterSetContext = { exId: 'db_lateral_raise', setIdx: 0, selectedExercise: { id: 'bw_plank', name: 'Plank', muscle: 'Karın', category: 'core', equipment: 'bodyweight' }, metricType: 'time', value: 30 };
          saveInterSetExercise(false);
          const slot = activeWorkoutSetsData.db_lateral_raise[0].interSet;
          const notAutoDone = slot && slot.completed === false;
          const overlayOpen = interSetTimerState !== null && interSetTimerState.total === 30;
          completeInterSetFromTimer();
          const doneAfter = activeWorkoutSetsData.db_lateral_raise[0].interSet.completed === true;
          const overlayClosed = interSetTimerState === null;
          // tekrar bazlı: eskisi gibi hemen yapıldı
          activeWorkoutSetsData.db_lateral_raise[1].completed = true;
          activeInterSetContext = { exId: 'db_lateral_raise', setIdx: 1, selectedExercise: { id: 'bw_jumping_jack', name: 'Jumping Jack', muscle: 'Kondisyon', category: 'conditioning', equipment: 'bodyweight' }, metricType: 'reps', value: 20 };
          saveInterSetExercise(false);
          const repsDone = activeWorkoutSetsData.db_lateral_raise[1].interSet.completed === true;
          const noTimerForReps = interSetTimerState === null;
          // Odak dinlenme ekranı
          delete activeWorkoutSetsData.db_lateral_raise[1].interSet;
          const html = renderDaylightRestScreenHtml(ex, 0, activeWorkoutSession);
          const focusHasAdd = html.includes('Set arası hareket ekle');
          closeInterSetTimer();
          return { notAutoDone, overlayOpen, doneAfter, overlayClosed, repsDone, noTimerForReps, focusHasAdd };
        })()`, ctx);
        const ok = Object.values(res).every(Boolean);
        return { ok, actual: JSON.stringify(res) };
      }
    },
    {
      id: 'T28',
      owner: 'analytics-guard',
      title: 'Tek Hareketle Sahte İdeal Kas & Yan Etki Alt Kas Koruması (Schoenfeld/Pelland)',
      expected: 'varsayılan=week_done; sadece Russian Twist (8 set bile) Karını ideal yapmaz, Ön/Derin Karın yeşil yanmaz; Barda Dize Çekme eklenince ideal olur; Göğüste tek Bench=eksik bölge',
      run: () => {
        ctx.__seedState();
        const res = vm.runInContext(`(() => {
          const uid = 'usr_exam';
          const today = toIsoDateKeyLocal(new Date());
          const defaultSource = currentWeeklyMuscleSource;

          const mkLog = (exs) => ({ id: 'log_t28', date: today, timestamp: Date.now(), program: 'T28', totalVolumeKg: 0, exercises: exs });
          const rt8 = { id: 'db_russian_twist', name: 'Russian Twist', category: 'core', muscle: 'Yan Karın', equipment: 'dumbbell', completedSetsCount: 8, sets: Array.from({ length: 8 }, (_, i) => ({ setNo: i + 1, weight: 10, reps: 16, completed: true })) };
          const knee4 = { id: 'bw_hanging_knee_raise', name: 'Barda Dize Çekme', category: 'core', muscle: 'Ön Karın', equipment: 'bodyweight', completedSetsCount: 4, sets: Array.from({ length: 4 }, (_, i) => ({ setNo: i + 1, weight: 0, reps: 12, completed: true })) };
          const bench9 = { id: 'db_bench_press', name: 'Dambıl Bench Press', category: 'push', muscle: 'Orta Göğüs', equipment: 'dumbbell', completedSetsCount: 9, sets: Array.from({ length: 9 }, (_, i) => ({ setNo: i + 1, weight: 20, reps: 10, completed: true })) };

          // 1) Sadece Russian Twist (8 set) + Göğüs tek Bench (9 set)
          localStorage.setItem('celik_kodu_history_' + uid, JSON.stringify([mkLog([rt8, bench9])]));
          const a1 = calculateWeeklyMuscleSufficiency('week_done', 0);
          const core1 = a1.muscles.find(m => m.id === 'core');
          const chest1 = a1.muscles.find(m => m.id === 'chest');
          const coreComp1 = computeMuscleCompartmentMap(core1, 'week_done');
          const obliqSt = evaluateCompartmentState(coreComp1.obliques, 'week_done');
          const rectusSt = evaluateCompartmentState(coreComp1.rectus, 'week_done');
          const transSt = evaluateCompartmentState(coreComp1.transverse, 'week_done');

          // 2) Russian Twist + Barda Dize Çekme (2 farkli alt karin bolgesi)
          localStorage.setItem('celik_kodu_history_' + uid, JSON.stringify([mkLog([rt8, knee4])]));
          const a2 = calculateWeeklyMuscleSufficiency('week_done', 0);
          const core2 = a2.muscles.find(m => m.id === 'core');

          return {
            defaultSource,
            core1Status: core1 && core1.status,
            core1Covered: core1 && core1.coveredSubCount,
            chest1Status: chest1 && chest1.status,
            obliqWorked: obliqSt.isWorked,
            rectusWorked: rectusSt.isWorked,
            rectusPartial: rectusSt.isPartial,
            transWorked: transSt.isWorked,
            core2Status: core2 && core2.status,
            core2Covered: core2 && core2.coveredSubCount
          };
        })()`, ctx);
        const ok = res.defaultSource === 'week_done'
          && res.core1Status === 'insufficient'
          && res.core1Covered === 1
          && res.chest1Status === 'insufficient'
          && res.obliqWorked === true
          && res.rectusWorked === false
          && res.rectusPartial === true
          && res.transWorked === false
          && res.core2Status === 'optimal'
          && res.core2Covered >= 2;
        return { ok, actual: JSON.stringify(res) };
      }
    },
    {
      id: 'T29',
      owner: 'library-guard',
      title: 'Paralel Bar Dips (bw_dips) ve Sehpada Dips (bw_bench_dips) Ayrımı & Medya Bütünlüğü',
      expected: 'bw_dips=0251.mp4+chest_lower+dips_bar; bw_bench_dips=1399.mp4+triceps+bench (chest yok)',
      run: () => {
        ctx.__seedState();
        const res = vm.runInContext(`(() => {
          const dips = EXERCISES_DB.find(e => e.id === 'bw_dips');
          const benchDips = EXERCISES_DB.find(e => e.id === 'bw_bench_dips');
          const dipsMedia = getExerciseVisualMedia('bw_dips', 'push');
          const benchMedia = getExerciseVisualMedia('bw_bench_dips', 'push');
          const dipsReq = getExerciseRequiredEquipments(dips);
          const benchReq = getExerciseRequiredEquipments(benchDips);
          const dipsAnat = getExerciseAnatomy(dips);
          const benchAnat = getExerciseAnatomy(benchDips);
          // Eski bulut katalogu (bw_bench_dips eksik, bw_dips=1399) gelse bile yerel guncel medya ezilmez
          const stalePayload = {
            version: 294,
            exercises: EXERCISES_DB.filter(e => e.id !== 'bw_bench_dips'),
            opengymCatalog: { bw_dips: { id: '1399', clip: 'assets/opengym/clips/1399.mp4', still: 'assets/opengym/stills/1399.webp' } }
          };
          window.applyCloudMasterCatalogPayload(stalePayload, false);
          const dipsMediaAfterStale = getExerciseVisualMedia('bw_dips', 'push');
          return {
            hasDips: !!dips,
            hasBenchDips: !!benchDips,
            dipsClipOk: String(dipsMedia?.clip || '').includes('0251.mp4'),
            benchClipOk: String(benchMedia?.clip || '').includes('1399.mp4'),
            dipsHasLowerChest: Array.isArray(dipsAnat?.primarySubKeys) && dipsAnat.primarySubKeys.includes('chest_lower'),
            benchNoChest: Array.isArray(benchDips?.primaryMuscles) && benchDips.primaryMuscles.includes('triceps') && !benchDips.primaryMuscles.includes('chest') && !benchAnat?.primarySubKeys?.includes('chest_lower'),
            dipsReqBar: dipsReq.includes('dips_bar'),
            benchReqBench: benchReq.includes('bench') && !benchReq.includes('dips_bar'),
            staleCloudDidNotOverwrite: String(dipsMediaAfterStale?.clip || '').includes('0251.mp4')
          };
        })()`, ctx);
        const ok = Object.values(res).every(Boolean);
        return { ok, actual: JSON.stringify(res) };
      }
    },
    {
      id: 'T31',
      owner: 'generator-guard',
      title: '5-Kademe Sıra, B2 Sinerjist Matrisi, Gerçek Sırt Zorunluluğu & Çelik Akışı Uyarlaması',
      expected: '4 stilde 0 B2/sıra hatası, realBack>=2, Push/Pull<=1.35, functional jumping_jack sonda, bw Çelik Akışı başlıklı',
      run: () => {
        ctx.__seedState();
        const res = vm.runInContext(`(() => {
          const styles = ['straight', 'superset', 'superset_light', 'superset_intense'];
          const durEl = document.getElementById('paramDuration');
          const styleEl = document.getElementById('paramStyle');
          const prevDur = durEl ? durEl.value : '45';
          const prevStyle = styleEl ? styleEl.value : 'superset';
          let upperOkAll = true;
          let maxRatio = 0;
          let minRealBack = 99;
          let b2Errs = 0;
          let orderErrs = 0;
          let burnoutEarlyErrs = 0;
          let funcJumpOk = true;
          let flowTitleOk = false;
          let flowWarnOk = false;
          try {
            if (durEl) durEl.value = '60';
            selectedEquipments = [...ALL_EQUIPMENT_KEYS];
            for (const st of styles) {
              if (styleEl) styleEl.value = st;
              selectedSplits = ['upper'];
              localStorage.removeItem('celik_recent_generated_ids_usr_exam');
              handleGenerateWorkout('bb_hybrid', '');
              const exs = (currentGeneratedWorkout && currentGeneratedWorkout.exercises) || [];
              let seenNonComp = false;
              let realBack = 0;
              let pushC = 0;
              let pullC = 0;
              exs.forEach((ex, idx) => {
                const t = getExerciseOrderTier(ex, st);
                if (seenNonComp && t <= 2) orderErrs++;
                if (idx < 3 && isBurnoutOrFinisherExercise(ex)) burnoutEarlyErrs++;
                if (t >= 3) seenNonComp = true;
                for (let pi = 0; pi < idx; pi++) {
                  if (hasSynergistPreExhaustionViolation(exs[pi], ex, st)) b2Errs++;
                }
                if (isRealBackPullExercise(ex)) realBack++;
                const pk = getExercisePrimaryMuscleKeys(ex) || [];
                const ec = getEffectiveExerciseCategory(ex);
                const trapsOnly = pk.length > 0 && pk.every(k => k === 'traps');
                if (ec === 'push' || pk.some(k => k.startsWith('chest_') || k === 'shoulders_front' || k === 'shoulders_side' || k.startsWith('triceps_'))) pushC++;
                if (!trapsOnly && (ec === 'pull' || pk.some(k => k.startsWith('back_') || k === 'shoulders_rear' || k === 'biceps'))) pullC++;
              });
              const ratio = pullC > 0 ? (pushC / pullC) : 99;
              if (ratio > maxRatio) maxRatio = Number(ratio.toFixed(2));
              if (realBack < minRealBack) minRealBack = realBack;
              if (exs.length < 4 || realBack < 2 || ratio > 1.35) upperOkAll = false;
            }
            if (durEl) durEl.value = '45';
            if (styleEl) styleEl.value = 'superset';
            selectedSplits = ['functional'];
            handleGenerateWorkout('bb_hybrid', '');
            const fExs = (currentGeneratedWorkout && currentGeneratedWorkout.exercises) || [];
            const jumpIdx = fExs.findIndex(e => e.id === 'bw_jumping_jack');
            const lastCompIdx = fExs.reduce((mx, e, i) => (getExerciseOrderTier(e, 'superset') <= 2 ? i : mx), -1);
            if (jumpIdx !== -1 && lastCompIdx !== -1 && jumpIdx < lastCompIdx) funcJumpOk = false;

            selectedEquipments = ['bodyweight'];
            loadCelikAkisiWorkout(false);
            const flowW = currentGeneratedWorkout || {};
            flowTitleOk = String(flowW.title || '').includes('Vücut Ağırlığı Kompleksi') || String(flowW.title || '').includes('Ekipman Uyarlı Kompleks');
            flowWarnOk = Boolean(flowW.equipmentWarning && String(flowW.equipmentWarning).trim().length > 0);
          } finally {
            if (durEl) durEl.value = prevDur;
            if (styleEl) styleEl.value = prevStyle;
            selectedEquipments = [...ALL_EQUIPMENT_KEYS];
            selectedSplits = ['full_body'];
          }
          return { upperOkAll, minRealBack, maxRatio, b2Errs, orderErrs, burnoutEarlyErrs, funcJumpOk, flowTitleOk, flowWarnOk };
        })()`, ctx);
        const ok = res.upperOkAll && res.b2Errs === 0 && res.orderErrs === 0 && res.burnoutEarlyErrs === 0 && res.funcJumpOk && res.flowTitleOk && res.flowWarnOk;
        return { ok, actual: JSON.stringify(res) };
      }
    },
    {
      id: 'T32',
      owner: 'generator-guard',
      title: '34s/46s Kalibreli Yorgunluk Penceresi, +24s Sıfır Çakışma & 3-Gün Cooldown Kilidi',
      expected: '+24s 0 çakışma; +40s normal RPE7 toparlanır / 5set RPE9 yorgun kalır; +48s 3-gün tekrar yok',
      run: () => {
        ctx.__seedState();
        const res = vm.runInContext(`(() => {
          const t0 = new Date('2026-11-10T10:00:00Z').getTime();
          const day1Dt = new Date(t0);
          const day1Iso = toIsoDateKeyLocal(day1Dt);
          const makeSets = (n, rpe) => Array.from({ length: n }, (_, i) => ({ setNo: i + 1, weight: 20, reps: 10, rpe, completed: true }));
          const day1LogNormal = {
            id: 'log_d1_norm',
            date: day1Iso,
            timestamp: t0,
            rpe: 7,
            program: 'Üst Vücut',
            exercises: [
              { id: 'db_bench_press', name: 'Dambıl Bench Press', muscle: 'Göğüs', sets: makeSets(3, 7) },
              { id: 'bw_pullup', name: 'Barfiks', muscle: 'Sırt', sets: makeSets(3, 7) }
            ]
          };
          const day1LogOver = {
            id: 'log_d1_over',
            date: day1Iso,
            timestamp: t0,
            rpe: 9,
            program: 'Üst Vücut Ağır',
            exercises: [
              { id: 'db_bench_press', name: 'Dambıl Bench Press', muscle: 'Göğüs', sets: makeSets(5, 9) },
              { id: 'bw_pullup', name: 'Barfiks', muscle: 'Sırt', sets: makeSets(5, 9) }
            ]
          };
          let d2Collisions = 0;
          let normal40hRecovered = false;
          let over40hStillFatigued = false;
          let d3RepeatCount = 0;
          try {
            selectedEquipments = [...ALL_EQUIPMENT_KEYS];
            selectedSplits = ['upper'];
            setWorkoutLogs([day1LogNormal]);
            localStorage.removeItem('celik_recent_generated_ids_usr_exam');
            __mockNowMs = t0 + 24 * 3600 * 1000;
            handleGenerateWorkout('bb_hybrid', '');
            const d2Exs = (currentGeneratedWorkout && currentGeneratedWorkout.exercises) || [];
            const d1P31 = new Set();
            [EXERCISES_DB.find(e => e.id === 'db_bench_press'), EXERCISES_DB.find(e => e.id === 'bw_pullup')].forEach(ex => {
              const an = getExerciseAnatomy(ex);
              ((an && an.primarySubKeys) || []).forEach(k => d1P31.add(k));
            });
            d2Exs.forEach(ex => {
              const an = getExerciseAnatomy(ex);
              if (((an && an.primarySubKeys) || []).some(k => d1P31.has(k))) d2Collisions++;
            });

            __mockNowMs = t0 + 40 * 3600 * 1000;
            const ctxNorm40 = getRecentAndScheduledMuscleContext();
            normal40hRecovered = !ctxNorm40.adjacentPrevDaySubKeys31.has('chest_mid') && !ctxNorm40.adjacentPrevDaySubKeys31.has('back_lats') && !ctxNorm40.fatiguedMuscles48h.includes('Göğüs');

            setWorkoutLogs([day1LogOver]);
            const ctxOver40 = getRecentAndScheduledMuscleContext();
            over40hStillFatigued = ctxOver40.adjacentPrevDaySubKeys31.has('chest_mid') && ctxOver40.adjacentPrevDaySubKeys31.has('back_lats');

            const d2Dt = new Date(t0 + 24 * 3600 * 1000);
            const day2Log = {
              id: 'log_d2',
              date: toIsoDateKeyLocal(d2Dt),
              timestamp: t0 + 24 * 3600 * 1000,
              program: 'Alt Vücut',
              exercises: [
                { id: 'bb_back_squat', name: 'Barbell Back Squat', muscle: 'Bacak', sets: makeSets(3, 7) },
                { id: 'db_rdl', name: 'Dambıl RDL', muscle: 'Arka Bacak', sets: makeSets(3, 7) }
              ]
            };
            setWorkoutLogs([day1LogNormal, day2Log]);
            localStorage.removeItem('celik_recent_generated_ids_usr_exam');
            __mockNowMs = t0 + 48 * 3600 * 1000;
            selectedSplits = ['full_body'];
            handleGenerateWorkout('bb_hybrid', '');
            const d3Exs = (currentGeneratedWorkout && currentGeneratedWorkout.exercises) || [];
            const pastIds = new Set(['db_bench_press', 'bw_pullup', 'bb_back_squat', 'db_rdl']);
            d3RepeatCount = d3Exs.filter(e => pastIds.has(e.id)).length;
          } finally {
            __mockNowMs = 0;
            selectedSplits = ['full_body'];
          }
          return { d2Collisions, normal40hRecovered, over40hStillFatigued, d3RepeatCount };
        })()`, ctx);
        const ok = res.d2Collisions === 0 && res.normal40hRecovered && res.over40hStillFatigued && res.d3RepeatCount === 0;
        return { ok, actual: JSON.stringify(res) };
      }
    },
    {
      id: 'T33',
      owner: 'generator-guard',
      title: '10-Kas 0-Set Telafisi, "sırt ağrım var" Anahtar Dışlaması & Slot 0 Bileşik Zorunluluğu',
      expected: 'sırt dışlanır, 3-gün Göğüs sonrası 4. gün Full Body Sırt+Bacak telafi eder ve Slot 0 Tier<=2',
      run: () => {
        ctx.__seedState();
        const res = vm.runInContext(`(() => {
          const t0 = new Date('2026-11-10T10:00:00Z').getTime();
          let backFreeOk = false;
          let deficitHitsBack = false;
          let deficitHitsLegs = false;
          let slot0TierOk = false;
          try {
            selectedEquipments = [...ALL_EQUIPMENT_KEYS];
            selectedSplits = ['full_body'];
            setWorkoutLogs([]);
            localStorage.removeItem('celik_recent_generated_ids_usr_exam');
            __mockNowMs = t0;
            handleGenerateWorkout('bb_hybrid', 'sırt ağrım var');
            const wishExs = (currentGeneratedWorkout && currentGeneratedWorkout.exercises) || [];
            backFreeOk = wishExs.length >= 4 && wishExs.every(ex => {
              if (isRealBackPullExercise(ex)) return false;
              const an = getExerciseAnatomy(ex);
              const pk = (an && an.primarySubKeys) || getExercisePrimaryMuscleKeys(ex) || [];
              return !pk.some(k => k === 'back_lats' || k === 'back_mid' || k === 'back_lower');
            });

            const pushSets = [{ weight: 20, reps: 10, completed: true }, { weight: 20, reps: 10, completed: true }, { weight: 20, reps: 10, completed: true }];
            const logs3d = [0, 1, 2].map(dOff => ({
              id: 'push_' + dOff,
              date: toIsoDateKeyLocal(new Date(t0 + dOff * 24 * 3600 * 1000)),
              timestamp: t0 + dOff * 24 * 3600 * 1000,
              program: 'İtiş',
              exercises: [
                { id: 'db_bench_press', name: 'Dambıl Bench Press', muscle: 'Göğüs', sets: pushSets },
                { id: 'db_incline_press', name: 'Incline Dambıl Press', muscle: 'Üst Göğüs', sets: pushSets },
                { id: 'bw_dips', name: 'Paralel Bar Dips', muscle: 'Alt Göğüs', sets: pushSets }
              ]
            }));
            setWorkoutLogs(logs3d);
            localStorage.removeItem('celik_recent_generated_ids_usr_exam');
            __mockNowMs = t0 + 72 * 3600 * 1000;
            selectedSplits = ['full_body'];
            handleGenerateWorkout('bb_hybrid', '');
            const d4Exs = (currentGeneratedWorkout && currentGeneratedWorkout.exercises) || [];
            deficitHitsBack = d4Exs.some(e => isRealBackPullExercise(e));
            deficitHitsLegs = d4Exs.some(e => {
              const pk = getExercisePrimaryMuscleKeys(e) || [];
              return pk.some(k => k.startsWith('legs_quad') || k.startsWith('legs_ham') || k.startsWith('legs_glute'));
            });
            slot0TierOk = d4Exs.length > 0 && getExerciseOrderTier(d4Exs[0], 'superset') <= 2;
          } finally {
            __mockNowMs = 0;
            selectedSplits = ['full_body'];
          }
          return { backFreeOk, deficitHitsBack, deficitHitsLegs, slot0TierOk };
        })()`, ctx);
        const ok = res.backFreeOk && res.deficitHitsBack && res.deficitHitsLegs && res.slot0TierOk;
        return { ok, actual: JSON.stringify(res) };
      }
    },
    {
      id: 'T34',
      owner: 'generator-guard',
      title: 'Sıkı Havuz Tükenmesi: Kural Delinmez, Boş+Uyarılı Dönüş & Köprü Gümrüğü Kabülü',
      expected: 'iso_shoulders+(bw/barfiks/dips)=0 hrk + equipmentWarning; confirm=false iso_chest=0 çakışma + fatigueWarning',
      run: () => {
        ctx.__seedState();
        const res = vm.runInContext(`(() => {
          const origConfirm = confirm;
          const nowMs = new Date('2026-11-12T10:00:00Z').getTime();
          let shNonNull = false;
          let shEmpty = false;
          let shHasWarn = false;
          let shNoClimber = false;
          let customsOk = false;
          let chestZeroCollision = false;
          let chestHasFatigueWarn = false;
          try {
            __mockNowMs = nowMs;
            selectedSplits = ['iso_shoulders'];
            selectedEquipments = ['bodyweight', 'pullup_bar', 'dips_bar'];
            handleGenerateWorkout('bb_hybrid', '');
            const wSh = currentGeneratedWorkout;
            shNonNull = Boolean(wSh);
            shEmpty = Array.isArray(wSh && wSh.exercises) && wSh.exercises.length === 0;
            shHasWarn = Boolean(wSh && wSh.equipmentWarning && String(wSh.equipmentWarning).trim().length > 0);
            shNoClimber = !(wSh && Array.isArray(wSh.exercises) && wSh.exercises.some(e => e.id === 'bw_mountain_climber'));
            const sc = window.CelikBridgeCustoms.sanitizeGeneratedWorkoutPayload(wSh);
            customsOk = Boolean(sc && sc.isBlockedEmpty && Array.isArray(sc.exercises) && sc.exercises.length === 0);

            const heavySets = [1, 2, 3, 4, 5].map(n => ({ setNo: n, weight: 30, reps: 10, rpe: 9, completed: true }));
            const chestExIds = EXERCISES_DB.filter(e => {
              const pk = getExercisePrimaryMuscleKeys(e) || [];
              return pk.some(k => k.startsWith('chest_'));
            }).map(e => ({ id: e.id, name: e.name, muscle: e.muscle, sets: heavySets }));
            setWorkoutLogs([{
              id: 'heavy_chest_20h',
              date: toIsoDateKeyLocal(new Date(nowMs - 20 * 3600 * 1000)),
              timestamp: nowMs - 20 * 3600 * 1000,
              program: 'Göğüs İzole',
              exercises: chestExIds
            }]);
            confirm = () => false;
            selectedSplits = ['iso_chest'];
            selectedEquipments = ['dumbbell', 'bench', 'bodyweight'];
            handleGenerateWorkout('bb_hybrid', '');
            const wChest = currentGeneratedWorkout || {};
            const chExs = wChest.exercises || [];
            chestZeroCollision = chExs.length === 0 || chExs.every(ex => {
              const an = getExerciseAnatomy(ex);
              return !((an && an.primarySubKeys) || []).some(k => k.startsWith('chest_'));
            });
            chestHasFatigueWarn = Boolean(wChest.fatigueWarning && String(wChest.fatigueWarning).trim().length > 0);
          } finally {
            confirm = origConfirm;
            __mockNowMs = 0;
            selectedEquipments = [...ALL_EQUIPMENT_KEYS];
            selectedSplits = ['full_body'];
          }
          return { shNonNull, shEmpty, shHasWarn, shNoClimber, customsOk, chestZeroCollision, chestHasFatigueWarn };
        })()`, ctx);
        const ok = res.shNonNull && res.shEmpty && res.shHasWarn && res.shNoClimber && res.customsOk && res.chestZeroCollision && res.chestHasFatigueWarn;
        return { ok, actual: JSON.stringify(res) };
      }
    },
    {
      id: 'T35',
      owner: 'generator-guard',
      title: 'Haftalık Çevrimdışı Plan 31-Alt-Kas Ayrımı & Önizleme İzolasyonu',
      expected: 'Önizleme son üretilen kaydı ezmez; onayda ardışık gün alt-kas çakışması = 0',
      run: () => {
        ctx.__seedState();
        const res = vm.runInContext(`(() => {
          const OrigDate = Date;
          const FRI_NOW = new OrigDate('2026-11-20T10:00:00+03:00').getTime();
          class FriMockDate extends OrigDate {
            constructor(...args) { super(args.length ? args[0] : FRI_NOW, ...(args.slice(1))); }
            static now() { return FRI_NOW; }
          }
          const sentinel = { id: 'sentinel_1', title: 'Korunan Son Kayıt', exercises: [{ id: 'db_bench_press', name: 'Dambıl Bench Press' }] };
          localStorage.setItem('celik_kodu_last_generated_workout', JSON.stringify(sentinel));
          let sentinelPreserved = false;
          let daysLen = 0;
          let nextSchedSaved = false;
          let consecOverlap = 0;
          try {
            selectedEquipments = [...ALL_EQUIPMENT_KEYS];
            setWorkoutLogs([]);
            Date = FriMockDate;
            window.selectedAiWeeklyTemplate = 'full_body_abc';
            applyAiWeeklySchedule(null);
            const afterPreview = JSON.parse(localStorage.getItem('celik_kodu_last_generated_workout') || '{}');
            sentinelPreserved = afterPreview.title === 'Korunan Son Kayıt';
            const planDays = (window.pendingAiWeeklyPlan && window.pendingAiWeeklyPlan.days) || [];
            daysLen = planDays.length;
            confirmPendingAiWeeklyPlan('next');
            const nextRaw = localStorage.getItem('celik_kodu_next_weekly_schedule_usr_exam');
            const nextSched = nextRaw ? JSON.parse(nextRaw) : {};
            const dayOrder = [5, 6, 0, 1, 2, 3, 4];
            const activeEntries = dayOrder.map(d => nextSched[d]).filter(x => x && !x.rest && ((x.exercises && x.exercises.length) || (x.customWorkout && x.customWorkout.exercises && x.customWorkout.exercises.length)));
            nextSchedSaved = activeEntries.length >= 2;
            for (let i = 1; i < dayOrder.length; i++) {
              const prevE = nextSched[dayOrder[i - 1]];
              const curE = nextSched[dayOrder[i]];
              if (!prevE || !curE || prevE.rest || curE.rest) continue;
              const prevList = (prevE.customWorkout && prevE.customWorkout.exercises) || prevE.exercises || [];
              const curList = (curE.customWorkout && curE.customWorkout.exercises) || curE.exercises || [];
              const prevP = new Set();
              prevList.forEach(ex => {
                const dbRef = (EXERCISES_DB.find(d => d.id === ex.id) || ex);
                const an = getExerciseAnatomy(dbRef);
                ((an && an.primarySubKeys) || []).forEach(pk => prevP.add(pk));
              });
              curList.forEach(ex => {
                const dbRef = (EXERCISES_DB.find(d => d.id === ex.id) || ex);
                const an = getExerciseAnatomy(dbRef);
                if (((an && an.primarySubKeys) || []).some(pk => prevP.has(pk))) consecOverlap++;
              });
            }
          } finally {
            Date = OrigDate;
          }
          return { sentinelPreserved, daysLen, nextSchedSaved, consecOverlap };
        })()`, ctx);
        const ok = res.sentinelPreserved && res.daysLen >= 3 && res.nextSchedSaved && res.consecOverlap === 0;
        return { ok, actual: JSON.stringify(res) };
      }
    },
    {
      id: 'T36',
      owner: 'library-guard',
      title: 'Kapsamlı Dışlama Önbelleği (I/O Azaltımı) & Gerçek Geçmiş Akışı',
      expected: '1 üretimde celik_excluded_exercises okuma <= 5, toggle anında günceller, getWorkoutLogs geçmişi okunur',
      run: () => {
        ctx.__seedState();
        const res = vm.runInContext(`(() => {
          const t0 = new Date('2026-11-10T10:00:00Z').getTime();
          const twoDaysAgo = t0 - 48 * 3600 * 1000;
          setWorkoutLogs([{
            id: 'h_lib_1',
            date: toIsoDateKeyLocal(new Date(twoDaysAgo)),
            timestamp: twoDaysAgo,
            program: 'Test',
            exercises: [
              { id: 'db_bench_press', name: 'Dambıl Bench Press', sets: [{ weight: 20, reps: 10, completed: true }] },
              { id: 'db_bent_over_row', name: 'Dambıl Row', sets: [{ weight: 20, reps: 10, completed: true }] }
            ]
          }]);
          const origGetItem = localStorage.getItem.bind(localStorage);
          let exclReads = 0;
          let hasLastDone = false;
          let toggleAdded = false;
          let toggleRemoved = false;
          try {
            __mockNowMs = t0;
            selectedEquipments = [...ALL_EQUIPMENT_KEYS];
            selectedSplits = ['upper'];
            localStorage.getItem = function(k) {
              if (String(k || '').startsWith('celik_excluded_exercises')) exclReads++;
              return origGetItem(k);
            };
            handleGenerateWorkout('bb_hybrid', '');
            localStorage.getItem = origGetItem;
            const lastMap = getLastDoneMapFromHistory();
            const wkCtx = getRecentAndScheduledMuscleContext();
            hasLastDone = Boolean(lastMap && lastMap['db_bench_press'] && lastMap['db_bent_over_row'] && wkCtx && wkCtx.directPrimaryMuscleSets7d && wkCtx.directPrimaryMuscleSets7d['Göğüs'] > 0);
            toggleExcludeExercise('db_bench_press');
            toggleAdded = getUserExcludedExerciseIds().includes('db_bench_press');
            toggleExcludeExercise('db_bench_press');
            toggleRemoved = !getUserExcludedExerciseIds().includes('db_bench_press');
          } finally {
            localStorage.getItem = origGetItem;
            __mockNowMs = 0;
          }
          return { exclReads, hasLastDone, toggleAdded, toggleRemoved };
        })()`, ctx);
        const ok = res.exclReads <= 5 && res.hasLastDone && res.toggleAdded && res.toggleRemoved;
        return { ok, actual: JSON.stringify(res) };
      }
    },
    {
      id: 'T37',
      owner: 'analytics-guard',
      title: 'Kimlik Öncelikli Biyomekanik Çözümleme & Artan Ağırlık Piramidi Muafiyeti',
      expected: 'bb_overhead_press=Omuz; 20kgx12->25kgx10 piramidi +40s sonrasında sahte yorgunluk bloğu tetiklemez',
      run: () => {
        ctx.__seedState();
        const res = vm.runInContext(`(() => {
          const bio = resolveExerciseBiomechanics('Overhead Press', '', '', 'bb_overhead_press');
          const t0 = new Date('2026-11-10T10:00:00Z').getTime();
          let noPyramidOverload = false;
          try {
            setWorkoutLogs([{
              id: 'pyr_1',
              date: toIsoDateKeyLocal(new Date(t0)),
              timestamp: t0,
              rpe: 7,
              program: 'Göğüs Piramit',
              exercises: [{
                id: 'db_bench_press',
                name: 'Dambıl Bench Press',
                muscle: 'Göğüs',
                sets: [
                  { setNo: 1, weight: 20, reps: 12, completed: true },
                  { setNo: 2, weight: 22.5, reps: 11, completed: true },
                  { setNo: 3, weight: 25, reps: 10, completed: true }
                ]
              }]
            }]);
            __mockNowMs = t0 + 40 * 3600 * 1000;
            const ctx40 = getRecentAndScheduledMuscleContext();
            noPyramidOverload = !ctx40.adjacentPrevDaySubKeys31.has('chest_mid') && !ctx40.fatiguedMuscles48h.includes('Göğüs');
          } finally {
            __mockNowMs = 0;
          }
          return { primary: bio && bio.primary, noPyramidOverload };
        })()`, ctx);
        const ok = res.primary === 'Omuz' && res.noPyramidOverload === true;
        return { ok, actual: JSON.stringify(res) };
      }
    },
    {
      id: 'T38',
      owner: 'workout-guard',
      title: 'Üretici & Antrenman Sekmeleri Arası Arayüz ve Kart Düzeni Bütünlüğü',
      expected: 'Üretici, Takvim gün önizlemesi ve Canlı Odak ekranı .wk-carousel-wrap/.wk-card-media-box/.wk-carousel-dock kullanır; CSS Koyu Mor (#181530) tema aktif',
      run: () => {
        ctx.__seedState();
        const cssText = fs.readFileSync(path.join(ROOT, 'css', 'style.css'), 'utf8');
        const hasThemeCss = cssText.includes('.stitch-calendar-shell')
          && cssText.includes('#studioSectionInWorkout > .generator-card')
          && cssText.includes('#181530');
        const wkWrapBlockMatch = cssText.match(/\.wk-carousel-wrap\s*\{[^}]*\}/);
        const wkActionsBlockMatch = cssText.match(/#generatorTab\s+\.wk-card-actions-row\s*\{[^}]*\}/);
        const noCarouselDeadSpace = Boolean(
          wkWrapBlockMatch &&
          !wkWrapBlockMatch[0].includes('min-height: 480px') &&
          wkWrapBlockMatch[0].includes('height: auto;') &&
          wkActionsBlockMatch &&
          !wkActionsBlockMatch[0].includes('margin-top: auto')
        );

        const res = vm.runInContext(`(() => {
          const sampleExs = [
            { id: 'db_bench_press', name: 'Dambıl Bench Press', category: 'push', muscle: 'Göğüs', targetSets: 3, targetReps: '8-12' },
            { id: 'db_row', name: 'Dambıl Row', category: 'pull', muscle: 'Sırt', targetSets: 3, targetReps: '8-12' }
          ];
          window.generatedWorkoutViewMode = 'cards';
          const genHtml = buildWorkoutCardsCarouselHtml({ title: 'T38 Test', style: 'superset', scheme: { sets: 3, reps: '8-12', rest: 60 }, exercises: sampleExs }, 'generated');
          window.generatedWorkoutViewMode = 'list';

          const uid = 'usr_exam';
          const todayDt = new Date();
          const todayYMD = formatDateYMD(todayDt);
          const sched = getWeeklySchedule(uid);
          sched[todayDt.getDay()] = { id: 't38_day', title: 'T38 Gün Programı', rest: false, exercises: sampleExs };
          saveWeeklySchedule(sched, uid);
          calendarScreenState.viewMode = 'weekly';
          calendarScreenState.anchorDate = todayDt;
          calendarScreenState.selectedDayYMD = todayYMD;
          renderCalendarScreen();
          const calHtml = String((document.getElementById('calendarMainContainer') && document.getElementById('calendarMainContainer').innerHTML) || '');

          activeWorkoutSession = { title: 'T38 Canlı Test', style: 'superset', scheme: { sets: 3, reps: '8-12', rest: 60 }, exercises: sampleExs };
          activeWorkoutSetsData = {};
          activeWorkoutViewMode = 'focus';
          activeFocusExIndex = 0;
          activeFocusSetIndex = null;
          isDaylightRestActive = false;
          renderActiveWorkout();
          const liveHtml = String((document.getElementById('activeWorkoutContainer') && document.getElementById('activeWorkoutContainer').innerHTML) || '');

          const hasAll = (h) => ['wk-carousel-wrap', 'wk-carousel-topbar', 'wk-card-media-box', 'wk-carousel-dock'].every(cls => h.includes(cls));
          return {
            genUnified: hasAll(genHtml),
            calUnified: hasAll(calHtml),
            liveUnified: hasAll(liveHtml)
          };
        })()`, ctx);

        const ok = Boolean(hasThemeCss && noCarouselDeadSpace && res.genUnified && res.calUnified && res.liveUnified);
        return { ok, actual: JSON.stringify({ hasThemeCss, noCarouselDeadSpace, ...res }) };
      }
    },
    {
      id: 'T39',
      owner: 'workout-guard',
      title: 'Tarih Bazlı Hafta Bağımsızlığı: Eklenen Hareket Geçmiş ve Gelecek Haftalara Sızmaz',
      expected: 'Bu hafta/gelecek hafta Çarşambasına eklenen hareketler sadece kendi tarihine yazılır; -7g, +7g, +14g izoledir',
      run: () => {
        ctx.__seedState();
        const res = vm.runInContext(`(() => {
          const today = new Date();
          const dow = today.getDay();
          const diffToWed = 3 - (dow === 0 ? 7 : dow);
          const curWed = new Date(today.getFullYear(), today.getMonth(), today.getDate() + diffToWed);
          const prevWed = new Date(curWed.getFullYear(), curWed.getMonth(), curWed.getDate() - 7);
          const nextWed = new Date(curWed.getFullYear(), curWed.getMonth(), curWed.getDate() + 7);
          const twoWkWed = new Date(curWed.getFullYear(), curWed.getMonth(), curWed.getDate() + 14);
          const curWedYMD = formatDateYMD(curWed);
          const nextWedYMD = formatDateYMD(nextWed);

          const uid = 'usr_exam';
          localStorage.removeItem('celik_kodu_weekly_schedule_' + uid);
          localStorage.removeItem('celik_kodu_next_weekly_schedule_' + uid);
          localStorage.removeItem('celik_kodu_date_schedule_' + uid);

          const addCurOk = addExerciseToDaySchedule(3, 'db_lateral_raise', 3, '12', null, curWedYMD);
          const pCur = getPlanForDate(curWed);
          const pPrev = getPlanForDate(prevWed);
          const pNextBefore = getPlanForDate(nextWed);
          const pTwoWkBefore = getPlanForDate(twoWkWed);

          const hasEx = (plan, exId) => {
            if (!plan || plan.rest) return false;
            const list = (plan.customWorkout && Array.isArray(plan.customWorkout.exercises))
              ? plan.customWorkout.exercises
              : (Array.isArray(plan.exercises) ? plan.exercises : []);
            return list.some(e => e && (e.id === exId || e.exId === exId));
          };

          const addNextOk = addExerciseToDaySchedule(3, 'mach_face_pull', 3, '15', null, nextWedYMD);
          const pCurAfterNextAdd = getPlanForDate(curWed);
          const pNextAfter = getPlanForDate(nextWed);
          const pTwoWkAfter = getPlanForDate(twoWkWed);

          // Eski haftadan weeklySchedule yuvasına sızmış (ör. 10 gün önceki Pazar/Cumartesi) plan yeni haftaya ASLA taşınmaz
          const oldSun = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (today.getDay() === 0 ? 7 : today.getDay()));
          const oldSunYMD = formatDateYMD(oldSun);
          const oldSunTs = new Date(oldSun.getFullYear(), oldSun.getMonth(), oldSun.getDate(), 15, 12, 50).getTime();
          const curSun = new Date(curWed.getFullYear(), curWed.getMonth(), curWed.getDate() + 4);
          const curSunYMD = formatDateYMD(curSun);
          const curMonYMD = getMondayYMDForDate(today);
          localStorage.removeItem('celik_kodu_date_schedule_' + uid);
          localStorage.setItem('celik_kodu_weekly_schedule_' + uid, JSON.stringify({
            _weekMondayYMD: curMonYMD,
            0: { id: 'custom_' + oldSunTs, title: 'Yürüyüş Gamze ile', type: 'custom_saved', rest: false, createdAt: oldSunTs, updatedAt: oldSunTs + 2000, customWorkout: { id: 'custom_' + oldSunTs, title: 'Yürüyüş Gamze ile', createdAt: oldSunTs, exercises: [{ id: 'cond_walking', name: 'Tempolu Yürüyüş', targetSets: 1, targetReps: '20 dk' }] } }
          }));
          const leakedSunPlan = getPlanForDate(curSun);
          const cleanedWeeklySun = getWeeklySchedule(uid)[0];
          const archivedOldSun = (JSON.parse(localStorage.getItem('celik_kodu_date_schedule_' + uid) || '{}'))[oldSunYMD];
          const curWedAssigned = resolvePlanAssignedDateYMD(pCurAfterNextAdd, 3);
          const nextWedAssigned = resolvePlanAssignedDateYMD(pNextAfter, 3);

          return {
            addCurOk,
            addNextOk,
            curHasLateral: hasEx(pCur, 'db_lateral_raise'),
            prevIsRest: Boolean(pPrev && pPrev.rest && !hasEx(pPrev, 'db_lateral_raise')),
            nextBeforeIsRest: Boolean(pNextBefore && pNextBefore.rest && !hasEx(pNextBefore, 'db_lateral_raise')),
            twoWkBeforeIsRest: Boolean(pTwoWkBefore && pTwoWkBefore.rest && !hasEx(pTwoWkBefore, 'db_lateral_raise')),
            nextHasFacePullOnly: hasEx(pNextAfter, 'mach_face_pull') && !hasEx(pNextAfter, 'db_lateral_raise'),
            curUnaffectedByNext: hasEx(pCurAfterNextAdd, 'db_lateral_raise') && !hasEx(pCurAfterNextAdd, 'mach_face_pull'),
            twoWkStillRest: Boolean(pTwoWkAfter && pTwoWkAfter.rest),
            oldLeakBlockedOnCurSun: Boolean(leakedSunPlan && leakedSunPlan.rest && cleanedWeeklySun && cleanedWeeklySun.rest),
            oldSunArchivedToRealDate: Boolean(archivedOldSun && archivedOldSun.date === oldSunYMD && archivedOldSun.title === 'Yürüyüş Gamze ile'),
            strictDateStamped: curWedAssigned === curWedYMD && nextWedAssigned === nextWedYMD && curSunYMD !== oldSunYMD
          };
        })()`, ctx);
        const ok = Object.values(res).every(Boolean);
        return { ok, actual: JSON.stringify(res) };
      }
    },
    {
      id: 'T40',
      owner: 'garmin-tredict-guard',
      title: 'Zaman Penceresi Eşleşmesi, Eski Kayıt Filtresi & Aynı Gün 4 Antrenman Analizi',
      expected: 'aynı saat dilimindeki telefon+saat tek seansta birleşir (0 bildirim), eski 3 Ekim onaya düşmez, aynı gün 4 ayrı antrenman bulut birleşmesinde ve Analizde eksiksiz sayılır',
      run: () => {
        ctx.__seedState();
        const res = vm.runInContext(`(() => {
          const uid = 'usr_exam';
          localStorage.setItem('celik_garmin_enabled_' + uid, 'true');
          localStorage.removeItem('celik_garmin_approved_activities_v1_' + uid);
          localStorage.removeItem('celik_garmin_dismissed_activities_v1_' + uid);

          const nov16AppLog = {
            id: 'log_1794849864968',
            date: '2026-11-16',
            timestamp: Date.parse('2026-11-16T17:24:24.973Z'),
            duration: 54,
            durationSecs: 3241,
            program: 'Tüm Vücut Antrenmanı',
            title: 'Tüm Vücut Antrenmanı',
            totalVolumeKg: 2400,
            totalSetsCompleted: 3,
            exercises: [
              { id: 'db_bench_press', name: 'Dambıl Bench Press', sets: [{ setNo: 1, weight: 20, reps: 10, completed: true, volume: 200 }, { setNo: 2, weight: 20, reps: 10, completed: true, volume: 200 }, { setNo: 3, weight: 20, reps: 10, completed: true, volume: 200 }] }
            ]
          };
          const nov16WatchAct = {
            id: 'nov16_watch_1',
            date: '2026-11-16T16:31:00.000Z',
            title: 'Pazartesi: Üst Vücut',
            sportType: 'misc',
            subSportType: 'strength_training',
            summary: { duration: 3120, durationTotal: 3120, calories: 519, heartrate: 103, heartrateMax: 148 },
            rounds: [
              { setType: 'active', exerciseCategory: 'chest', exerciseName: 'dumbbell_chest_press', repetitions: 10, weight: 20, duration: 40, heartrate: 101, heartrateMax: 135, startTime: '2026-11-16T16:31:30.000Z' },
              { setType: 'active', exerciseCategory: 'chest', exerciseName: 'dumbbell_chest_press', repetitions: 10, weight: 20, duration: 40, heartrate: 103, heartrateMax: 144, startTime: '2026-11-16T16:33:00.000Z' },
              { setType: 'active', exerciseCategory: 'chest', exerciseName: 'dumbbell_chest_press', repetitions: 10, weight: 20, duration: 40, heartrate: 105, heartrateMax: 148, startTime: '2026-11-16T16:34:30.000Z' }
            ]
          };
          const oct03StaleWatchAct = {
            id: 'oct03_stale_watch',
            date: '2026-10-03T09:11:16.040Z',
            title: 'Güç',
            sportType: 'misc',
            subSportType: 'strength_training',
            summary: { duration: 2400, durationTotal: 2400, calories: 300, heartrate: 125, heartrateMax: 150 },
            rounds: [
              { setType: 'active', exerciseCategory: 'chest', exerciseName: 'dumbbell_chest_press', repetitions: 10, weight: 20, duration: 40, heartrate: 125, heartrateMax: 150 }
            ]
          };

          localStorage.setItem('celik_kodu_history_' + uid, JSON.stringify([nov16AppLog]));
          localStorage.setItem('celik_garmin_telemetry_v2_' + uid, JSON.stringify([nov16WatchAct, oct03StaleWatchAct]));

          const gt = window.GarminTredictChief;
          gt.handoffCompletedActivitiesToTabChiefs();
          gt.renderHistoryGarminSyncPanel();

          const afterNov16Logs = JSON.parse(localStorage.getItem('celik_kodu_history_' + uid) || '[]');
          const mergedNov16 = afterNov16Logs.find(l => l && l.id === 'log_1794849864968') || {};
          const panelHtml = String(document.getElementById('garminHistorySyncContainer').innerHTML || '');
          const hasPendingBadge = /\d+\s*Bildirim/.test(panelHtml);

          // Senaryo 2: Aynı gün 4 farklı antrenman (09:00, 13:00, 16:30, 20:00) bulut birleştirmesi + haftalık analiz
          const todayYMD = toIsoDateKeyLocal(new Date());
          const mkSet = (n, w, r) => ({ setNo: n, weight: w, reps: r, completed: true, volume: w * r });
          const s1 = {
            id: 'log_s1',
            date: todayYMD,
            timestamp: new Date(todayYMD + 'T09:45:00').getTime(),
            duration: 45,
            durationSecs: 2700,
            program: 'Sabah İtiş',
            title: 'Sabah İtiş',
            totalSetsCompleted: 3,
            totalVolumeKg: 600,
            exercises: [{ id: 'db_bench_press', name: 'Dambıl Bench Press', muscle: 'Göğüs', category: 'push', sets: [mkSet(1, 20, 10), mkSet(2, 20, 10), mkSet(3, 20, 10)], completedSetsCount: 3 }]
          };
          const s2 = {
            id: 'garmin_s2',
            garminActivityId: 's2',
            sourceChief: 'garmin-tredict-guard',
            date: todayYMD,
            timestamp: new Date(todayYMD + 'T13:00:00').getTime(),
            duration: 45,
            durationSecs: 2700,
            program: 'Öğle Çekiş',
            title: 'Öğle Çekiş',
            totalSetsCompleted: 4,
            totalVolumeKg: 1600,
            exercises: [{ id: 'mach_lat_pulldown', name: 'Lat Pulldown', muscle: 'Sırt', category: 'pull', sets: [mkSet(1, 40, 10), mkSet(2, 40, 10), mkSet(3, 40, 10), mkSet(4, 40, 10)], completedSetsCount: 4 }]
          };
          const s3 = {
            id: 'log_s3',
            date: todayYMD,
            timestamp: new Date(todayYMD + 'T17:15:00').getTime(),
            duration: 45,
            durationSecs: 2700,
            program: 'İkindi Bacak',
            title: 'İkindi Bacak',
            totalSetsCompleted: 5,
            totalVolumeKg: 1000,
            exercises: [{ id: 'db_goblet_squat', name: 'Dambıl Goblet Squat', muscle: 'Ön Bacak', category: 'legs_quad', sets: [mkSet(1, 20, 10), mkSet(2, 20, 10), mkSet(3, 20, 10), mkSet(4, 20, 10), mkSet(5, 20, 10)], completedSetsCount: 5 }]
          };
          const s4 = {
            id: 'garmin_s4',
            garminActivityId: 's4',
            sourceChief: 'garmin-tredict-guard',
            date: todayYMD,
            timestamp: new Date(todayYMD + 'T20:00:00').getTime(),
            duration: 45,
            durationSecs: 2700,
            program: 'Akşam Arka Zincir',
            title: 'Akşam Arka Zincir',
            totalSetsCompleted: 3,
            totalVolumeKg: 600,
            exercises: [{ id: 'db_rdl', name: 'Dambıl RDL', muscle: 'Arka Bacak', category: 'legs_hinge', sets: [mkSet(1, 20, 10), mkSet(2, 20, 10), mkSet(3, 20, 10)], completedSetsCount: 3 }]
          };

          const mergedFour = mergeWorkoutLogCollections([s1, s2], [s3, s4], uid).mergedLogs;
          localStorage.setItem('celik_kodu_history_' + uid, JSON.stringify(mergedFour));
          const fitnessReport = calculateWeeklyFitnessAndCardioScores(0);
          const muscleReport = calculateWeeklyMuscleSufficiency('week_done', 0);
          const mSets = (id) => {
            const m = (muscleReport.muscles || []).find(x => x.id === id);
            return m ? (m.effectiveDone || 0) : 0;
          };

          // Senaryo 3: Kardiyo bildirimi kapatılınca geçmiş kaydı silinmez
          const walkAct = {
            id: 'cardio_keep_14',
            date: '2026-11-14T16:00:00.000Z',
            title: 'Yürüyüş',
            sportType: 'walking',
            subSportType: 'walking',
            summary: { duration: 1200, durationTotal: 1200, distance: 1800, calories: 120, heartrate: 118, heartrateMax: 138 },
            rounds: []
          };
          const walkLog = {
            id: 'garmin_cardio_keep_14',
            garminActivityId: 'cardio_keep_14',
            sourceChief: 'garmin-tredict-guard',
            isCardioActivity: true,
            date: '2026-11-14',
            timestamp: Date.parse('2026-11-14T16:00:00.000Z'),
            program: 'Yürüyüş',
            title: 'Yürüyüş',
            exercises: [{ id: 'cond_walking', name: 'Tempo Yürüyüş', sets: [{ setNo: 1, weight: 0, reps: 20, completed: true }] }]
          };
          localStorage.setItem('celik_garmin_telemetry_v2_' + uid, JSON.stringify([walkAct]));
          localStorage.setItem('celik_kodu_history_' + uid, JSON.stringify([...mergedFour, walkLog]));
          gt.dismissGarminStrengthActivity('cardio_keep_14');
          const afterDismissLogs = JSON.parse(localStorage.getItem('celik_kodu_history_' + uid) || '[]');
          const walkStillInHistory = afterDismissLogs.some(l => l && l.id === 'garmin_cardio_keep_14');
          const panelAfterDismiss = String(document.getElementById('garminHistorySyncContainer').innerHTML || '');

          return {
            nov16Count: afterNov16Logs.length,
            nov16HrAvg: mergedNov16?.healthSummary?.heartrateAvg || 0,
            nov16HrMax: mergedNov16?.healthSummary?.heartrateMax || 0,
            nov16Cal: mergedNov16?.healthSummary?.calories || 0,
            nov16LinkedId: mergedNov16?.garminActivityId || '',
            zeroPendingNotifications: !hasPendingBadge && !panelHtml.includes('oct03_stale_watch') && !panelHtml.includes('nov16_watch_1'),
            fourSessionsSurvived: mergedFour.length === 4,
            weeklyStrengthSessions: (fitnessReport.fitness && fitnessReport.fitness.strengthSessionsList ? fitnessReport.fitness.strengthSessionsList.length : 0),
            weeklyStrengthSets: (fitnessReport.fitness && fitnessReport.fitness.totalStrengthSetsDone ? fitnessReport.fitness.totalStrengthSetsDone : 0),
            musclesCounted: mSets('chest') >= 2.5 && mSets('back') >= 3.5 && mSets('quads') >= 4.5 && mSets('hamstrings') >= 2.5,
            walkStillInHistory,
            cardioNotifClosed: !panelAfterDismiss.includes('cardio_keep_14')
          };
        })()`, ctx);
        const ok = res.nov16Count === 1
          && res.nov16HrAvg === 103
          && res.nov16HrMax === 148
          && res.nov16Cal === 519
          && res.nov16LinkedId === 'nov16_watch_1'
          && res.zeroPendingNotifications
          && res.fourSessionsSurvived
          && res.weeklyStrengthSessions === 4
          && res.weeklyStrengthSets === 15
          && res.musclesCounted
          && res.walkStillInHistory
          && res.cardioNotifClosed;
        return { ok, actual: JSON.stringify(res) };
      }
    },
    {
      id: 'T41',
      owner: 'profile-guard',
      title: '4 Kapılı Kara Kutu (K1-K4), Gizli Anahtar Maskeleme, 50 Kayıt Tamponu & Yönetici Sistem İzleme Sekmesi',
      expected: '4 kapı (error+warn) kaydedilir, 4 gizli anahtar sızıntısı=0, dedup repeatCount=3, max=50 kayıt, Yönetici rozeti+filtre+temizleme eksiksiz çalışır',
      run: () => {
        ctx.__seedState();
        const gatewayCode = fs.readFileSync(path.join(ROOT, 'api', 'tredict.mjs'), 'utf8');
        const rulesCode = fs.readFileSync(path.join(ROOT, 'config', 'firestore.rules'), 'utf8');
        const userStateFnMatch = rulesCode.match(/function isValidUserStatePayload\(data\)\s*\{([\s\S]*?)\n\s*\}/);
        const userStateBody = userStateFnMatch ? userStateFnMatch[1] : '';
        const helperCallsInUserState = (userStateBody.match(/\b(isValidOptionalMapOrNull|isValidOptionalListOrNull|hasNoSensitiveSecretsInField|hasNoSensitiveSecrets|hasNoWatchBridgeTokens|isValidCustomProgramSample|isValidOptionalTimestampOrIso|isValidOptionalSyncSeal|isValidOptionalString|hasOnlyAllowedFields)\s*\(/g) || []).length;
        const userStateRuleLeanOk = Boolean(userStateBody) && helperCallsInUserState <= 6;
        const hasGatewayGate = gatewayCode.includes("gate = 'K2'") || gatewayCode.includes("gate: 'K2'");
        const res = vm.runInContext(`(() => {
          const kk = window.CelikKaraKutu;
          if (!kk) return { missingKaraKutu: true };

          // 1) K1 gerçek Gümrük onarımı + reddi + Arıza Duvarı karantinası + K2/K3/K4 kapıları
          window.CelikBridgeCustoms.sanitizeScaleEntry({ id: 't41_sc_1', weight: 80 }); // K1 warn (eksik tarih onarıldı)
          window.CelikBridgeCustoms.sanitizeWorkoutLogEntry({ exercises: [] }); // K1 error (boş antrenman engellendi)
          window.CelikLiaisonSubChiefs.runWithFaultWall('T41Kutusu', { innerHTML: '' }, () => { throw new Error('T41 Kutu Hatası'); }, 'Yedek');

          kk.record({ gate: 'K2', severity: 'error', module: 'Saat Köprüsü', action: '/api/tredict/activities', inputSummary: '/api/tredict/activities', outcome: 'HTTP 502 Saat geçidi hatası' });
          kk.record({ gate: 'K3', severity: 'warn', module: 'Üretici Yapay Zeka', action: 'Model Yedek Geçişi', inputSummary: 'gemini-3-flash-preview', outcome: '429 nedeniyle yedek modele geçildi' });
          kk.record({ gate: 'K4', severity: 'error', module: 'Bulut Eşitleme', action: 'workout_logs Bulut Yazımı', inputSummary: 'usr_exam', outcome: 'Firestore yazım reddedildi' });

          const afterGates = kk.getEventsForUser('usr_exam');
          const gatesCovered = ['K1', 'K2', 'K3', 'K4'].every(g => afterGates.some(ev => ev.gate === g));
          const hasWarnAndError = afterGates.some(ev => ev.severity === 'warn') && afterGates.some(ev => ev.severity === 'error');

          // 2) Sıfır Gizli Bilgi Sızıntısı
          kk.record({
            gate: 'K2',
            severity: 'error',
            module: 'Saat Testi',
            action: 'Bağlantı',
            inputSummary: "password=Gizli1234&key=AIzaSyTestSecretKey999999",
            outcome: "Bearer eyJSecretToken12345 failed with tredictToken: 'trd_tok_99'"
          });

          // 3) Fırtına Koruması (repeatCount=3) & 50 Kayıt Tamponu
          for (let i = 0; i < 3; i++) {
            kk.record({
              gate: 'K3',
              severity: 'error',
              module: 'TekrarTest',
              action: 'AynıHata',
              inputSummary: 'modelA',
              outcome: 'Aynı API kesintisi'
            });
          }
          const headAfterRepeat = kk.getEventsForUser('usr_exam')[0];
          const repeatOk = Boolean(headAfterRepeat && headAfterRepeat.repeatCount === 3);

          for (let j = 0; j < 60; j++) {
            kk.record({
              gate: j % 2 === 0 ? 'K1' : 'K4',
              severity: j % 3 === 0 ? 'error' : 'warn',
              module: 'TamponTest',
              action: 'Adım_' + j,
              inputSummary: 'in_' + j,
              outcome: 'out_' + j
            });
          }
          const eventsAfterFlood = kk.getEventsForUser('usr_exam');
          const capOk = eventsAfterFlood.length === 50;

          // 4) Yönetici Oturumu, Rozet, Sekme, K2 Filtresi, Gizlilik ve Temizleme
          // K2 ve gizli maskeli kayıtların 50 tamponunda görünmesi için temiz bir senaryo seti ekle
          kk.clearAllEvents(['usr_exam', 'usr_admin']);
          const ignoredSw = kk.record({
            gate: 'K1',
            severity: 'error',
            module: 'Çalışma Zamanı',
            action: 'Asenkron İşlem Hatası',
            inputSummary: 'Promise',
            outcome: 'Script https://fitness.kantarci.io/sw.js?v=324 load failed',
            uid: 'usr_exam'
          });
          const swAbortIgnoredOk = ignoredSw === null && kk.getEventsForUser('usr_exam').length === 0;

          kk.record({
            gate: 'K1',
            severity: 'warn',
            module: 'Köprü Gümrüğü',
            action: 'scale',
            inputSummary: 's1',
            outcome: 'Tarih onarıldı',
            uid: 'usr_exam',
            userName: 'Test Sporcu'
          });
          kk.record({
            gate: 'K2',
            severity: 'error',
            module: 'Saat Köprüsü',
            action: 'Saat Bağlantısı',
            inputSummary: 'password=Gizli1234 key=AIzaSyTestSecretKey999999',
            outcome: "Bearer eyJSecretToken12345 tredictToken: 'trd_tok_99'",
            uid: 'usr_exam',
            userName: 'Test Sporcu'
          });
          kk.record({
            gate: 'K3',
            severity: 'error',
            module: 'Üretici Yapay Zeka',
            action: 'Koç Analizi',
            inputSummary: 'gemini-3-flash',
            outcome: 'Yanıt alınamadı',
            uid: 'usr_admin',
            userName: 'Yönetici'
          });
          kk.record({
            gate: 'K4',
            severity: 'warn',
            module: 'Bulut Eşitleme',
            action: 'Durum Bulut Yazımı',
            inputSummary: 'usr_exam',
            outcome: 'Çevrimdışı kuyruğa alındı',
            uid: 'usr_exam',
            userName: 'Test Sporcu'
          });

          localStorage.setItem('celik_kodu_auth_users', JSON.stringify([
            { id: 'usr_admin', username: 'admin', name: 'Yönetici', role: 'admin', status: 'approved' },
            { id: 'usr_exam', username: 'sporcu', name: 'Test Sporcu', role: 'athlete', status: 'approved' }
          ]));
          localStorage.setItem('celik_kodu_session', JSON.stringify({
            userId: 'usr_admin',
            role: 'admin',
            authVerified: true,
            passwordPolicyVerified: true
          }));

          updateAdminPendingBadges();
          openAdminModal('telemetry');
          setAdminTelemetryFilter('ALL', 'ALL');

          const headerBtn = document.getElementById('headerAdminTelemetryBtn');
          const headerBadge = document.getElementById('headerAdminTelemetryBadge');
          const tabBadge = document.getElementById('adminTelemetryTabBadge');
          const listEl = document.getElementById('adminTelemetryListContainer');
          const headerVisibleBeforeClear = headerBtn.style.display === 'inline-flex' && headerBadge.innerText === '2';
          const tabBadgeVisibleBeforeClear = tabBadge.style.display === 'inline-block' && tabBadge.innerText === '2';
          const allHtml = String(listEl.innerHTML || '');
          const promptText = String(buildAdminTelemetryAiPrompt() || '');

          setAdminTelemetryFilter('K2', 'ALL');
          const k2Html = String(listEl.innerHTML || '');
          const k2FilterOk = k2Html.includes('Saat Köprüsü') && !k2Html.includes('Koç Analizi');
          setAdminTelemetryFilter('ALL', 'ALL');

          localStorage.setItem('celik_kodu_session', JSON.stringify({
            userId: 'usr_exam',
            role: 'athlete',
            authVerified: true,
            passwordPolicyVerified: true
          }));
          updateAdminPendingBadges();
          const athleteHiddenOk = headerBtn.style.display === 'none' && tabBadge.style.display === 'none';

          localStorage.setItem('celik_kodu_session', JSON.stringify({
            userId: 'usr_admin',
            role: 'admin',
            authVerified: true,
            passwordPolicyVerified: true
          }));
          updateAdminPendingBadges();

          const storedEvents = kk.getAllLocalEventsAcrossUsers(['usr_exam', 'usr_admin']);
          const appVersionOk = storedEvents.length === 4 && storedEvents.every(ev => typeof ev.appVersion === 'string' && ev.appVersion.length > 0);
          const storedJson = JSON.stringify(storedEvents);
          const combinedCheck = storedJson + '\\n' + allHtml + '\\n' + promptText;
          const leakedSecrets = ['Gizli1234', 'AIzaSyTestSecretKey999999', 'eyJSecretToken12345', 'trd_tok_99'].filter(s => combinedCheck.includes(s));

          const resolvedK2Count = kk.resolveAction({ uid: 'usr_exam', gate: 'K2', inputMatch: 'Saat Bağlantısı' });
          const afterResolveCount = kk.getAllLocalEventsAcrossUsers(['usr_exam', 'usr_admin']).length;
          const autoResolveOk = resolvedK2Count === 1 && afterResolveCount === 3 && headerBadge.innerText === '1' && tabBadge.innerText === '1';

          clearAdminTelemetryEvents();
          const afterClearCount = kk.getAllLocalEventsAcrossUsers(['usr_exam', 'usr_admin']).length;

          return {
            gatesCovered,
            hasWarnAndError,
            repeatOk,
            capOk,
            swAbortIgnoredOk,
            headerVisible: headerVisibleBeforeClear,
            tabBadgeVisible: tabBadgeVisibleBeforeClear,
            athleteHiddenOk,
            k2FilterOk,
            promptReady: promptText.includes('SİSTEM İZLEME RAPORU') && promptText.includes('K2 Saat'),
            appVersionOk,
            autoResolveOk,
            leakCount: leakedSecrets.length,
            clearedOk: afterClearCount === 0 && headerBtn.style.display === 'none' && tabBadge.style.display === 'none'
          };
        })()`, ctx);

        const ok = hasGatewayGate
          && userStateRuleLeanOk
          && res.gatesCovered
          && res.hasWarnAndError
          && res.repeatOk
          && res.capOk
          && res.swAbortIgnoredOk
          && res.headerVisible
          && res.tabBadgeVisible
          && res.athleteHiddenOk
          && res.k2FilterOk
          && res.promptReady
          && res.appVersionOk
          && res.autoResolveOk
          && res.leakCount === 0
          && res.clearedOk;
        return { ok, actual: JSON.stringify({ hasGatewayGate, userStateRuleLeanOk, helperCallsInUserState, ...res }) };
      }
    },
    {
      id: 'T42',
      owner: 'garmin-tredict-guard',
      title: 'Yalnızca Antrenman Sekmesinden Manuel Garmin Gönderimi & Sıfır Harici Takvim (Google/Apple)',
      expected: 'index.html içinde Google/Apple Takvim modalları/butonları yok, otomatik Garmin takvim gönderimi kapalı, Antrenman sekmesinde manuel Garmin butonu var',
      run: () => {
        const htmlCode = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
        const bridgeCode = fs.readFileSync(path.join(ROOT, 'js', 'garmin-tredict-bridge.js'), 'utf8');
        const workoutCode = fs.readFileSync(path.join(ROOT, 'js', 'chiefs', 'workout-chief.js'), 'utf8');

        const noExternalCalHtml = !htmlCode.includes('id="calendarSyncModal"')
          && !htmlCode.includes('id="googleCalendarExportModal"')
          && !htmlCode.includes('openGoogleCalendarWeb()')
          && !htmlCode.includes('downloadFullScheduleICS()')
          && !htmlCode.includes('downloadSingleDayICS()');

        const hookMatch = bridgeCode.match(/function installCalendarAutoSyncHook\(\)\s*\{([\s\S]*?)\n  \}/);
        const hookBody = hookMatch ? hookMatch[1] : '';
        const noAutoCalendarHook = Boolean(hookBody)
          && !hookBody.includes('syncCanonicalCalendarToGarmin')
          && !hookBody.includes('deleteDatesFromGarminSilent');

        const manualBtnInWorkout = workoutCode.includes('sendScheduledWorkoutToGarminWatch(')
          && bridgeCode.includes('forceManual: true');

        const liveBarEmpty = vm.runInContext(`(() => getCalendarLiveBarHtml() === '')()`, ctx);

        const ok = noExternalCalHtml && noAutoCalendarHook && manualBtnInWorkout && liveBarEmpty;
        return { ok, actual: JSON.stringify({ noExternalCalHtml, noAutoCalendarHook, manualBtnInWorkout, liveBarEmpty }) };
      }
    },
    {
      id: 'T43',
      owner: 'generator-guard',
      title: 'Üretici Seçim Çubuğu Hover Kontrastı',
      expected: 'gen-mobile-picker-bar hover yüzeyi koyu kalır; seçim etiketi/açıklaması beyaz/açık gri yüksek kontrast kurallarına uyar',
      run: () => {
        const cssCode = fs.readFileSync(path.join(ROOT, 'css', 'style.css'), 'utf8');
        const hoverTitleRule = cssCode.includes('.gen-mobile-picker-bar:hover .picker-step-title');
        const hoverValueRule = cssCode.includes('.gen-mobile-picker-bar:hover .picker-selected-val');
        const hoverTitleContrast = cssCode.includes('color: #CBD5E1 !important');
        const hoverValueContrast = cssCode.includes('.gen-mobile-picker-bar:hover .picker-selected-val') &&
          cssCode.includes('color: #FFFFFF !important');
        const darkHoverExists = cssCode.includes('background: linear-gradient(145deg, #221D42 0%, #181530 100%) !important');
        const noWhiteHover = !cssCode.includes('.gen-mobile-picker-bar:hover {\n            border-color: #84CC16 !important;\n            background: #FFFFFF !important;\n        }');
        const ok = hoverTitleRule && hoverValueRule && hoverTitleContrast && hoverValueContrast && darkHoverExists && noWhiteHover;
        return { ok, actual: JSON.stringify({ hoverTitleRule, hoverValueRule, hoverTitleContrast, hoverValueContrast, darkHoverExists, noWhiteHover }) };
      }
    },
    {
      id: 'T44',
      owner: 'generator-guard',
      title: 'Üretici Parametre Kartları Koyu Tema Bütünlüğü',
      expected: '.param-group dış çerçevesi kaldırılmış düz başlık + tek katmanlı koyu .param-select ve #aiUnifiedWishInput yüzeyleri kullanılır',
      run: () => {
        const cssCode = fs.readFileSync(path.join(ROOT, 'css', 'style.css'), 'utf8');
        const flatParamGroupRule = cssCode.includes('#generatorTab .gen-collapsible-section .param-group,\n#generatorTab .ai-unified-wish-row {\n    background: transparent !important;\n    background-color: transparent !important;\n    border: none !important;');
        const mutedLabelRule = cssCode.includes('#generatorTab .gen-collapsible-section .param-group label,\n#generatorTab .ai-unified-wish-label {\n    color: #94A3B8 !important;');
        const singleDarkInputs = cssCode.includes('#generatorTab .param-select,\n#generatorTab select,\n#generatorTab input[type="text"],\n#generatorTab #aiUnifiedWishInput,\n#generatorTab .ai-unified-wish-input {\n    background: #121024 !important;');
        const darkBoxRule = cssCode.includes('.gen-collapsible-section .param-box {') && cssCode.includes('background: rgba(24, 21, 48, 0.82) !important');
        const ok = flatParamGroupRule && mutedLabelRule && singleDarkInputs && darkBoxRule;
        return { ok, actual: JSON.stringify({ flatParamGroupRule, mutedLabelRule, singleDarkInputs, darkBoxRule }) };
      }
    },
    {
      id: 'T45',
      owner: 'generator-guard',
      title: 'Üretici Ekipman Etiketleri Koyu Tema Bütünlüğü',
      expected: 'ekipman etiketleri ve seçili durumu koyu mor temaya uyumlu, metinleri okunaklı',
      run: () => {
        const cssCode = fs.readFileSync(path.join(ROOT, 'css', 'style.css'), 'utf8');
        const chipRule = cssCode.includes('#generatorTab #equipChipsWrap .equip-chip');
        const darkSurface = cssCode.includes('background: #181530 !important');
        const selectedRule = cssCode.includes('#generatorTab #equipChipsWrap .equip-chip.selected');
        const selectedContrast = cssCode.includes('color: #F3E8FF !important');
        const ok = chipRule && darkSurface && selectedRule && selectedContrast;
        return { ok, actual: JSON.stringify({ chipRule, darkSurface, selectedRule, selectedContrast }) };
      }
    },
    {
      id: 'T46',
      owner: 'workout-guard',
      title: 'Hareket Rehberi Koyu Tema Bütünlüğü',
      expected: 'rehber kabuğu, sekmeler ve gömülü açık gri paneller koyu tema ile okunaklı kalır',
      run: () => {
        const cssCode = fs.readFileSync(path.join(ROOT, 'css', 'style.css'), 'utf8');
        const darkGuideShell = cssCode.includes('.wk-ex-detail-drawer .pos-guide-content {\n    background: #100E22 !important');
        const darkGuideHeader = cssCode.includes('.wk-ex-detail-drawer .pos-guide-header {\n    background: #121024 !important');
        const darkGuideTabs = cssCode.includes('.wk-ex-detail-drawer .guide-toggle-tabs {\n    background: #121024 !important');
        const inlinePanelOverride = cssCode.includes('.wk-ex-detail-drawer .pos-guide-content [style*="background:#F8FAFC"]')
          && cssCode.includes('background: #181530 !important');
        const readableGuideText = cssCode.includes('.wk-ex-detail-drawer .pos-step-desc {\n    color: #CBD5E1 !important');
        const ok = darkGuideShell && darkGuideHeader && darkGuideTabs && inlinePanelOverride && readableGuideText;
        return { ok, actual: JSON.stringify({ darkGuideShell, darkGuideHeader, darkGuideTabs, inlinePanelOverride, readableGuideText }) };
      }
    },
    {
      id: 'T47',
      owner: 'generator-guard',
      title: 'İç Liste Akordiyonu Sıfır Kayma',
      expected: 'üretilen program ve haftalık önizlemede açılır satır iç liste kaydırmasını korur',
      run: () => {
        const generatorCode = fs.readFileSync(path.join(ROOT, 'js', 'chiefs', 'generator-chief.js'), 'utf8');
        const generatedToggle = generatorCode.match(/function toggleGeneratedExDetail\(exIdx\) \{([\s\S]*?)\n        \}/);
        const weeklyToggle = generatorCode.match(/function toggleWeeklyPreviewExDetail\(exIdx\) \{([\s\S]*?)\n        \}/);
        const generatedInnerScroll = Boolean(generatedToggle && generatedToggle[1].includes("querySelector('.wk-list-view')")
          && generatedToggle[1].includes('newListView.scrollTop = savedScrollTop')
          && generatedToggle[1].includes('newListView.scrollTop += delta')
          && !generatedToggle[1].includes('window.scrollBy'));
        const weeklyInnerScroll = Boolean(weeklyToggle && weeklyToggle[1].includes("querySelector('.wk-list-view')")
          && weeklyToggle[1].includes('newListView.scrollTop = savedScrollTop')
          && weeklyToggle[1].includes('newListView.scrollTop += delta')
          && !weeklyToggle[1].includes('window.scrollBy'));
        const ok = generatedInnerScroll && weeklyInnerScroll;
        return { ok, actual: JSON.stringify({ generatedInnerScroll, weeklyInnerScroll }) };
      }
    },
    {
      id: 'T48',
      owner: 'generator-guard',
      title: 'Video Penceresi Ekran Ortası',
      expected: 'video tam ekran penceresinde ortalanır ve pencere kaydırması sıfırlanır',
      run: () => {
        const generatorCode = fs.readFileSync(path.join(ROOT, 'js', 'chiefs', 'generator-chief.js'), 'utf8');
        const cssText = fs.readFileSync(path.join(ROOT, 'css', 'style.css'), 'utf8');
        const openFn = generatorCode.match(/function openImageLightbox\(src, title\) \{([\s\S]*?)\n        \}/);
        const centeredBody = cssText.includes('.lightbox-body.is-video') &&
          cssText.includes('justify-content: center') &&
          cssText.includes('#lightboxVideo');
        const centeredInlineAnimation = cssText.includes('.pos-animation-stage') &&
          cssText.includes('place-items: center') &&
          cssText.includes('.pos-animation-stage .pos-animation-video') &&
          generatorCode.includes('class="pos-animation-stage"') &&
          generatorCode.includes('class="pos-animation-video"');
        const resetScroll = Boolean(openFn && openFn[1].includes('lightboxBody.scrollTop = 0') &&
          openFn[1].includes('lightboxBody.scrollLeft = 0') &&
          openFn[1].includes("classList.add('is-video')"));
        const ok = centeredBody && centeredInlineAnimation && resetScroll;
        return { ok, actual: JSON.stringify({ centeredBody, centeredInlineAnimation, resetScroll }) };
      }
    },
    {
      id: 'T49',
      owner: 'generator-guard',
      title: 'Açılışta Video Görünürlük Merkezi',
      expected: 'hareket açılırken animasyon kutusu iç liste içinde merkeze taşınır',
      run: () => {
        const generatorCode = fs.readFileSync(path.join(ROOT, 'js', 'chiefs', 'generator-chief.js'), 'utf8');
        const hasHelper = generatorCode.includes('function centerOpenedExerciseAnimation') &&
          generatorCode.includes("querySelector('.pos-animation-stage')") &&
          generatorCode.includes('listView.scrollTop += targetTop');
        const bothTogglesCallHelper = (generatorCode.match(/centerOpenedExerciseAnimation\(container, idx\)/g) || []).length >= 2;
        const ok = hasHelper && bothTogglesCallHelper;
        return { ok, actual: JSON.stringify({ hasHelper, bothTogglesCallHelper }) };
      }
    },
    {
      id: 'T50',
      owner: 'generator-guard',
      title: 'Kondisyon Öncelik Ayrımı (Normalde 2. Plan, Kondisyonda 1. Sıra)',
      expected: 'hipertrofide conditioning=0; paced_conditioningde conditioning>=1',
      run: () => {
        ctx.__seedState();
        const res = vm.runInContext(`(() => {
          selectedEquipments = ['dumbbell', 'bodyweight'];
          selectedSplits = ['full_body'];
          const styleEl = document.getElementById('paramStyle');
          const goalEl = document.getElementById('paramGoal');
          if (styleEl) styleEl.value = 'superset';
          if (goalEl) goalEl.value = 'hypertrophy';
          handleGenerateWorkout('superset', '');
          const hypExs = (currentGeneratedWorkout && currentGeneratedWorkout.exercises) || [];
          const hypCond = hypExs.filter(e => e.category === 'conditioning').length;

          if (styleEl) styleEl.value = 'paced_conditioning';
          if (goalEl) goalEl.value = 'endurance';
          handleGenerateWorkout('paced_conditioning', '');
          const condExs = (currentGeneratedWorkout && currentGeneratedWorkout.exercises) || [];
          const condCount = condExs.filter(e => e.category === 'conditioning').length;
          return { hypTotal: hypExs.length, hypCond, condTotal: condExs.length, condCount };
        })()`, ctx);
        const ok = res.hypTotal > 0 && res.hypCond === 0 && res.condTotal > 0 && res.condCount >= 1;
        return { ok, actual: JSON.stringify(res) };
      }
    },
    {
      id: 'T51',
      owner: 'analytics-guard',
      title: 'Analiz Tek Parça Koyu Sunum, Tekrar Temizliği ve Tek Aksiyon Standardı',
      expected: 'tek parça koyu kabuk, odak kartında tek 3 / 8-18 Set çubuğu, hayalet başlık ve kutu boyaması yok, tek ana ekleme butonu',
      run: () => {
        const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
        const styleCss = fs.readFileSync(path.join(ROOT, 'css/style.css'), 'utf8');
        const shellDarkOk = indexHtml.includes('<meta name="theme-color" content="#0B0A14">') &&
          indexHtml.includes('<meta name="color-scheme" content="dark">') &&
          styleCss.includes('.modern-app-bar') &&
          styleCss.includes('.top-fc-score-strip') &&
          styleCss.includes('#analyticsTab > .generator-card');

        const todayIso = vm.runInContext(`toIsoDateKeyLocal(new Date())`, ctx);
        ctx.__seedState({
          history: [{
            id: 'h_t51',
            date: todayIso,
            timestamp: Date.now(),
            split: 'push',
            program: 'Göğüs Test',
            exercises: [{
              id: 'db_bench_press',
              name: 'Dumbbell Bench Press',
              sets: [
                { weight: 20, reps: 10, completed: true },
                { weight: 20, reps: 10, completed: true },
                { weight: 20, reps: 10, completed: true }
              ]
            }]
          }]
        });
        const res = vm.runInContext(`(() => {
          currentWeeklyMuscleSource = 'week_done';
          currentSelectedAnatomyMuscle = 'chest';
          currentWeeklyMuscleFilter = 'all';
          const mBox = document.createElement('div');
          renderMuscleAnalytics(mBox);
          const mobBox = document.createElement('div');
          renderMobilityAnalytics(mobBox);
          return {
            mHtml: mBox.innerHTML || '',
            mobHtml: mobBox.innerHTML || ''
          };
        })()`, ctx);

        const mHtml = res.mHtml;
        const mobHtml = res.mobHtml;
        const focusStart = mHtml.indexOf('id="anatomyFocusCard"');
        const focusEndMarker = mHtml.indexOf('Tonaj & Bölge Özeti', Math.max(0, focusStart));
        const focusEnd = focusEndMarker > focusStart ? focusEndMarker : mHtml.length;
        const focusHtml = focusStart >= 0 ? mHtml.slice(focusStart, focusEnd) : '';

        const focusForbidden = ['Az Çalıştı', 'Haftalık Tamamlanma', 'Haftalık hedefin altında kaldı', 'Şekildeki', 'Numaralı Alt Kaslar', 'HANGİ ALT BÖLGELER ÇALIŞTI'];
        const missingFocusTokens = focusForbidden.filter(t => focusHtml.includes(t));
        const quickAddMatches = focusHtml.match(/openQuickAddToDayModal/g) || [];
        const compactSetMatch = focusHtml.match(/(\d+(?:\.\d+)?\s*\/\s*\d+-\d+\s*Set)/);
        const focusOk = focusStart >= 0 &&
          focusHtml.includes('3 / 8-18 Set') &&
          missingFocusTokens.length === 0 &&
          quickAddMatches.length === 1;

        const combined = mHtml + '\n' + mobHtml;
        const globalForbidden = ['Şekildeki', 'Numaralı Alt Kaslar', 'ALT KAS AYRIMLI', 'HANGİ ALT BÖLGELER ÇALIŞTI', 'HANGİ YÖNLER ÇALIŞTI', 'Hangi Yön Açıldı', '#132E24', '#271C19', '#2A1421'];
        const foundGlobalForbidden = globalForbidden.filter(t => combined.includes(t));

        const ok = shellDarkOk && focusOk && foundGlobalForbidden.length === 0;
        return {
          ok,
          actual: JSON.stringify({
            shellDarkOk,
            focusStartFound: focusStart >= 0,
            compactSetShown: compactSetMatch ? compactSetMatch[1] : null,
            missingFocusTokens,
            quickAddCount: quickAddMatches.length,
            foundGlobalForbidden
          })
        };
      }
    },
    {
      id: 'T52',
      owner: 'analytics-guard',
      title: 'Analiz Sıfır Emoji, İçi Boş Bilgi İkonu, Hizalı Tonaj/Bölge, Düz Satır & Kardiyak Efor',
      expected: 'tüm alt ekranlarda sıfır emoji, analytics-info-btn ikonu, ortalı İTİŞ/ÇEKİŞ, #8B5CF6 oranlı çubuk, düz satır rekor (gün+ay, saatsiz), sade Kardiyak Efor kartı',
      run: () => {
        const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
        const stripStart = indexHtml.indexOf('id="topFitnessCardioScoreStrip"');
        const stripEnd = indexHtml.indexOf('<!-- NAVIGATION TABS', Math.max(0, stripStart));
        const stripHtml = stripStart >= 0 && stripEnd > stripStart ? indexHtml.slice(stripStart, stripEnd) : '';
        const stripEmojiFree = stripHtml.length > 0 && !/\p{Extended_Pictographic}/u.test(stripHtml);

        const todayIso = vm.runInContext(`toIsoDateKeyLocal(new Date())`, ctx);
        ctx.__seedState({
          history: [{
            id: 'h_t52',
            date: todayIso,
            dateFormatted: '16 Kas 2026 20:24',
            timestamp: Date.now(),
            split: 'upper_push',
            program: 'Üst Vücut Test',
            exercises: [
              {
                id: 'db_bench_press',
                name: 'Dumbbell Bench Press',
                maxWeight: 32.5,
                exerciseVolume: 975,
                sets: [
                  { weight: 32.5, reps: 10, completed: true },
                  { weight: 32.5, reps: 10, completed: true },
                  { weight: 32.5, reps: 10, completed: true }
                ]
              },
              {
                id: 'db_biceps_curl',
                name: 'Dambıl Biceps Curl',
                maxWeight: 12,
                exerciseVolume: 360,
                sets: [
                  { weight: 12, reps: 10, completed: true },
                  { weight: 12, reps: 10, completed: true },
                  { weight: 12, reps: 10, completed: true }
                ]
              }
            ]
          }],
          scale: [{
            id: 'sc_t52',
            date: todayIso,
            weight: 82.4,
            bodyFat: 15.2,
            muscleMass: 38.5
          }]
        });

        const res = vm.runInContext(`(() => {
          localStorage.setItem('celik_garmin_enabled_usr_exam', 'true');
          currentWeeklyMuscleSource = 'week_done';
          currentSelectedAnatomyMuscle = 'chest';
          currentWeeklyMuscleFilter = 'all';
          currentAnalyticsPeriodDays = 30;
          const muscleBox = document.createElement('div');
          const mobBox = document.createElement('div');
          const scaleBox = document.createElement('div');
          const coachBox = document.createElement('div');
          const scoreBox = document.createElement('div');
          const garminBox = document.getElementById('garminAnalyticsCoachContainer');
          renderMuscleAnalytics(muscleBox);
          renderMobilityAnalytics(mobBox);
          renderScaleAnalytics(scaleBox);
          renderCombinedCoachReport(coachBox);
          renderFitnessCardioScoreAnalytics(scoreBox);
          if (window.GarminTredictChief && typeof window.GarminTredictChief.renderAnalyticsGarminCoachPanel === 'function') {
            window.GarminTredictChief.renderAnalyticsGarminCoachPanel();
          }
          return {
            mHtml: muscleBox.innerHTML || '',
            mobHtml: mobBox.innerHTML || '',
            scaleHtml: scaleBox.innerHTML || '',
            coachHtml: coachBox.innerHTML || '',
            scoreHtml: scoreBox.innerHTML || '',
            garminHtml: (garminBox && garminBox.innerHTML) || ''
          };
        })()`, ctx);

        const allViews = [res.mHtml, res.mobHtml, res.scaleHtml, res.coachHtml, res.scoreHtml, res.garminHtml].join('\n');
        const emojiMatches = allViews.match(/\p{Extended_Pictographic}/gu) || [];
        const allViewsEmojiFree = emojiMatches.length === 0;

        const hasInfoBtn = res.mHtml.includes('class="analytics-info-btn"');
        const noWhiteLegacyInfo = !res.mHtml.includes('wk-ex-i-btn');
        const pushPullCentered = /justify-content:center;[^"]*">[\s\S]{0,80}İTİŞ \/ ÇEKİŞ/.test(res.mHtml);
        const topPillarBar90 = res.mHtml.includes('width:90%; background:#8B5CF6;');
        const verMatch = indexHtml.match(/id="appVersionBadge"[^>]*>v(\d+)</);
        const activeVer = verMatch ? Number(verMatch[1]) : 0;
        const verTag = `v=${activeVer}`;
        const cacheBustOk = activeVer >= 337 &&
          indexHtml.includes(`css/style.css?${verTag}`) &&
          indexHtml.includes(`js/chiefs/analytics-chief.js?${verTag}`) &&
          indexHtml.includes(`js/chiefs/generator-chief.js?${verTag}`) &&
          indexHtml.includes(`js/garmin-tredict-bridge.js?${verTag}`);
        const singleBarAccent = !res.mHtml.includes('background:#10b981') &&
          !res.mHtml.includes('background:#0284C7') &&
          !res.mHtml.includes('background:#D97706') &&
          !res.mHtml.includes('background:#E11D48');
        const noYellowPrStripe = !res.mHtml.includes('border-left:3px solid #FCD34D');
        const prDateShortOk = res.mHtml.includes('16 Kas') && !res.mHtml.includes('20:24');

        const garminCleanOk = res.garminHtml.includes('Kardiyak Efor') &&
          res.garminHtml.includes('Göster') &&
          !res.garminHtml.includes('7. Şef') &&
          !res.garminHtml.includes('fr945') &&
          !res.garminHtml.includes('#0C4A6E') &&
          !res.garminHtml.includes('#6D28D9');

        const ok = stripEmojiFree &&
          allViewsEmojiFree &&
          hasInfoBtn &&
          noWhiteLegacyInfo &&
          pushPullCentered &&
          topPillarBar90 &&
          cacheBustOk &&
          singleBarAccent &&
          noYellowPrStripe &&
          prDateShortOk &&
          garminCleanOk;

        return {
          ok,
          actual: JSON.stringify({
            stripEmojiFree,
            emojiCount: emojiMatches.length,
            hasInfoBtn,
            noWhiteLegacyInfo,
            pushPullCentered,
            topPillarBar90,
            cacheBustOk,
            singleBarAccent,
            noYellowPrStripe,
            prDateShortOk,
            garminCleanOk
          })
        };
      }
    },
    {
      id: 'T53',
      owner: 'generator-guard',
      title: 'Üretici Sekmesi Tam Koyu Kabuk, 3 Sade Seçim, Yalın Gelişmiş Ayarlar, Tek Süre & Sıfır Emoji',
      expected: 'Program Oluştur başlığı, 1-2-3 rozetler, kapalı Gelişmiş Ayarlar, Program Dengesi/Kendi Programını Kur kaldırılmış, tek gizli paramDuration, canlı #paramStyleDesc, Süreli Tur seçenekleri',
      run: () => {
        const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
        const cssCode = fs.readFileSync(path.join(ROOT, 'css', 'style.css'), 'utf8');
        const genHtml = indexHtml.slice(indexHtml.indexOf('id="generatorTab"'), indexHtml.indexOf('id="activeWorkoutTab"'));

        const heroHeaderClean = genHtml.includes('>Program Oluştur</h2>') &&
          !genHtml.includes('AI İLE HAZIRLA');
        const consistentStepBadges = /gen-step-badge">1</.test(genHtml) &&
          /gen-step-badge">2</.test(genHtml) &&
          /gen-step-badge">3</.test(genHtml) &&
          genHtml.includes('<span>HEDEF BÖLGE</span>') &&
          genHtml.includes('<span>SÜRE</span>') &&
          genHtml.includes('<span>MEVCUT EKİPMANLAR</span>') &&
          cssCode.includes('#generatorTab .gen-step-panel.gen-always-open .gen-step-badge') &&
          cssCode.includes('display: inline-flex !important;');
        const manualCalls = genHtml.match(/openManualBuilderInWorkout\(\)/g) || [];
        const advancedAccordionCollapsed = /id="genAdvancedAccordionBody"[^>]*style="display:none;"/.test(genHtml) &&
          genHtml.includes('Gelişmiş Ayarlar (Opsiyonel)') &&
          !indexHtml.includes('id="aiHybridArchitectModal"') &&
          !indexHtml.includes('id="daylightQuickWorkoutModal"') &&
          !genHtml.includes('openAiHybridArchitectModal()') &&
          !genHtml.includes('openQuickWorkoutModal()') &&
          !genHtml.includes('id="doctrineReadinessSection"') &&
          !genHtml.includes('id="doctrineSelectionGrid"') &&
          genHtml.includes('id="paramStyleDesc"') &&
          genHtml.includes('<input type="hidden" id="paramDuration"') &&
          !genHtml.includes('<select id="paramDuration"') &&
          genHtml.includes('<select id="paramGoal"') &&
          genHtml.includes('value="hypertrophy"') &&
          genHtml.includes('value="strength"') &&
          genHtml.includes('value="endurance"') &&
          genHtml.includes('Set Düzeni') &&
          genHtml.includes('Süreli Tur: Güç') &&
          genHtml.includes('Süreli Tur: Kas') &&
          genHtml.includes('Süreli Tur: Kondisyon') &&
          genHtml.includes('value="paced_strength"') &&
          genHtml.includes('value="paced_hypertrophy"') &&
          genHtml.includes('value="paced_conditioning"') &&
          genHtml.includes('id="genModeTabAi"') &&
          genHtml.includes('id="genModeTabClassic"') &&
          genHtml.includes('id="genClassicPanel"') &&
          manualCalls.length === 0;
        const noWishSvgIcon = /<label for="aiUnifiedWishInput" class="ai-unified-wish-label">KOÇA İSTEĞİNİ YAZ<\/label>/.test(genHtml);
        const htmlEmojis = genHtml.match(/\p{Extended_Pictographic}/gu) || [];

        const ctx = createAppVmSandbox(moduleSources, dbText);
        ctx.updateSelectedEquipLabel();
        ctx.updateSelectedParamLabel();
        const equipLabel = ctx.document.getElementById('selectedEquipLabel').innerText;
        const paramLabel = ctx.document.getElementById('selectedParamLabel').innerText;
        const vmEmojis = `${equipLabel}\n${paramLabel}`.match(/\p{Extended_Pictographic}/gu) || [];

        const darkWishCss = cssCode.includes('#generatorTab #aiUnifiedWishInput,\n#generatorTab .ai-unified-wish-input {\n    background: #121024 !important;') &&
          cssCode.includes('#mainAppWrapper,\n.app-container,\n.tab-content,\n#generatorTab {\n    background: transparent !important;');
        const manualCleanAndCenteredHint = !genHtml.includes('🛠️') &&
          /<div class="ai-primary-cta-col"[\s\S]*id="btnUnifiedAiGenerate"[\s\S]*id="aiQuickPreviewHint">Onaylamadan takvime eklenmez<\/div>/.test(genHtml) &&
          cssCode.includes('#generatorTab #aiQuickPreviewHint,\n#generatorTab .ai-prep-hint {\n    width: 100% !important;\n    text-align: center !important;');

        const ok = heroHeaderClean &&
          consistentStepBadges &&
          advancedAccordionCollapsed &&
          noWishSvgIcon &&
          htmlEmojis.length === 0 &&
          vmEmojis.length === 0 &&
          darkWishCss &&
          manualCleanAndCenteredHint;

        return {
          ok,
          actual: JSON.stringify({
            heroHeaderClean,
            consistentStepBadges,
            advancedAccordionCollapsed,
            manualCallCount: manualCalls.length,
            noWishSvgIcon,
            htmlEmojiCount: htmlEmojis.length,
            vmEmojiCount: vmEmojis.length,
            darkWishCss,
            manualCleanAndCenteredHint
          })
        };
      }
    },
    {
      id: 'T54',
      owner: 'generator-guard',
      title: 'Üretici Sonrası 3 Pencere (Planlama Kontrolü, Kart & Liste) Yalın Standart',
      expected: 'varsayılan Liste modu + sayaç/çubuk gizli, 1. pencerede çerçevesiz tek satır not & .is-selected vurgu, Kart ve Liste modlarında sıfır emoji + sade metin + tek Değiştir butonu',
      run: () => {
        const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
        const cssCode = fs.readFileSync(path.join(ROOT, 'css', 'style.css'), 'utf8');
        const ctx = createAppVmSandbox(moduleSources, dbText);

        const defaultIsList = ctx.window.generatedWorkoutViewMode === 'list';
        const sampleW = {
          title: 'Üst Vücut Dengeli',
          style: 'superset',
          duration: 45,
          scheme: { sets: 3, reps: '8-12', rest: 60 },
          exercises: [
            { id: 'db_bench_press', name: 'Dumbbell Bench Press', blockLabel: '1A', blockType: 'superset', supersetRole: 'A', muscle: 'Göğüs', primaryMuscles: ['chest'], targetSets: 3, targetReps: '8-12', customRest: 60 },
            { id: 'db_bent_row', name: 'Dumbbell Row', blockLabel: '1B', blockType: 'superset', supersetRole: 'B', muscle: 'Sırt', primaryMuscles: ['back'], targetSets: 3, targetReps: '8-12', customRest: 60 }
          ],
          finisher: { name: 'Kettlebell Swing', desc: '4 dk bitiş', exId: 'kb_swing' }
        };

        const listShellHtml = ctx.buildWorkoutCardsCarouselHtml(sampleW, 'generated');
        const listHidesStoryAndCounter = defaultIsList &&
          listShellHtml.includes('id="wkListView"') &&
          listShellHtml.includes('Programlarıma Kaydet') &&
          !listShellHtml.includes('id="wkStoryBarsWrap"') &&
          !listShellHtml.includes('id="wkCarouselCounter"');

        const precheckBlock = indexHtml.slice(indexHtml.indexOf('id="aiQuickPrecheckModal"'), indexHtml.indexOf('id="exerciseDetailModal"'));
        const precheckClean = !precheckBlock.includes('#38BDF8') &&
          !precheckBlock.includes('rgba(16,185,129') &&
          !cssCode.includes('button[data-val]:not([style*="linear-gradient"])') &&
          cssCode.includes('#aiQuickPrecheckModal .modal-box button[data-val].is-selected');

        ctx.window.generatedWorkoutViewMode = 'cards';
        const cardsHtml = ctx.buildWorkoutCardsCarouselHtml(sampleW, 'generated');
        const cardEmojis = cardsHtml.match(/\p{Extended_Pictographic}/gu) || [];
        const cardTrackStart = cardsHtml.indexOf('id="wkCarouselTrack"');
        const cardTrackHtml = cardTrackStart >= 0 ? cardsHtml.slice(cardTrackStart, cardsHtml.indexOf('class="wk-carousel-dock"')) : '';
        const cardsClean = cardEmojis.length === 0 &&
          !cardsHtml.includes('class="wk-card-chip"') &&
          cardsHtml.includes('class="wk-card-submeta"') &&
          />\s*Değiştir\s*</.test(cardsHtml) &&
          !cardsHtml.includes('Alternatif') &&
          !cardsHtml.includes('Rastgele') &&
          cardsHtml.includes('Programlarıma Kaydet') &&
          !cardsHtml.includes('onclick="saveGeneratedToLibrary()">\n                                    Kaydet') &&
          !cardTrackHtml.includes('wk-i-badge') &&
          cssCode.includes('#generatorTab .wk-carousel-wrap .wk-card-media-box');

        const timelineHtml = ctx.buildTimelineStationsHtml(sampleW.exercises, sampleW.scheme, {}, 'generated');
        const listEmojis = timelineHtml.match(/\p{Extended_Pictographic}/gu) || [];
        const listClean = listEmojis.length === 0 &&
          !timelineHtml.includes('#F1F5F9') &&
          !timelineHtml.includes('#FF5A36') &&
          !timelineHtml.includes('timeline-rest-pill') &&
          timelineHtml.includes('timeline-rest-text') &&
          timelineHtml.includes('wk-ex-expand-hint') &&
          timelineHtml.includes('class="wk-ex-row-title"') &&
          cssCode.includes('.wk-ex-row-clean .wk-ex-row-title {\n    color: #FFFFFF !important;') &&
          !cssCode.includes('.tab-content [style*="color:#F8FAFC"]:not(.btn-gold)') &&
          timelineHtml.includes('<svg') &&
          !timelineHtml.includes('wk-i-badge');

        const ok = listHidesStoryAndCounter && precheckClean && cardsClean && listClean;
        return {
          ok,
          actual: JSON.stringify({
            defaultIsList,
            listHidesStoryAndCounter,
            precheckClean,
            cardEmojiCount: cardEmojis.length,
            cardsClean,
            listEmojiCount: listEmojis.length,
            listClean
          })
        };
      }
    },
    {
      id: 'T55',
      owner: 'workout-guard',
      title: 'Antrenman Sekmesi, Üst Başlık ve Takvim/Stüdyo Yalın Koyu Standart',
      expected: 'Beyaz Çelik Kodu başlığı + mor/kehribar üst barlar, alt çizgisiz mor dinlenme bağlantıları, Kendi Programını Kur başlığı + tam kart tıklamalı Stüdyo + küçük aşağı ok ikonu (btnQuickStudioLaunch yok)',
      run: () => {
        const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
        const cssCode = fs.readFileSync(path.join(ROOT, 'css', 'style.css'), 'utf8');
        const localCtx = createAppVmSandbox(moduleSources, dbText);

        const brandAndBarsOk = cssCode.includes('-webkit-text-fill-color: #FFFFFF !important') &&
          !/webkit-text-fill-color:\s*#0F172A/i.test(cssCode) &&
          cssCode.includes('#8B5CF6') &&
          cssCode.includes('#F59E0B');

        const restLinkStart = cssCode.indexOf('.stitch-rest-link-btn {');
        const restLinkBlock = restLinkStart >= 0 ? cssCode.slice(restLinkStart, cssCode.indexOf('}', restLinkStart) + 1) : '';
        const restLinkCleanCss = restLinkBlock.includes('text-decoration: none !important') &&
          !restLinkBlock.includes('text-decoration: underline');

        const flatCalCssOk = cssCode.includes('#embeddedCalendarSection .stitch-day-strip') &&
          cssCode.includes('#embeddedCalendarSection .stitch-selected-day-card') &&
          cssCode.includes('border-top: 1px solid rgba(255, 255, 255, 0.06) !important') &&
          cssCode.includes('#studioSectionInWorkout .studio-accordion-chevron') &&
          restLinkCleanCss;

        const calSectionStart = indexHtml.indexOf('id="embeddedCalendarSection"');
        const studioStart = indexHtml.indexOf('id="studioSectionInWorkout"');
        const libStart = indexHtml.indexOf('id="libraryTab"');
        const calSlice = indexHtml.slice(calSectionStart, studioStart);
        const studioSlice = indexHtml.slice(studioStart, libStart);

        const htmlCleanOk = !calSlice.includes('openCalendarToolsModal') &&
          calSlice.includes('id="calJumpTodayBtn"') &&
          !studioSlice.includes('id="btnQuickStudioLaunch"') &&
          !studioSlice.includes('+ Anlık Seans') &&
          studioSlice.includes('Kendi Programını Kur') &&
          studioSlice.includes('id="studioCardShell"') &&
          studioSlice.includes('onclick="toggleStudioAccordion()"') &&
          studioSlice.includes('<svg') &&
          studioSlice.includes('class="studio-accordion-chevron"') &&
          !studioSlice.includes('btnToggleStudioAccordion') &&
          !studioSlice.includes('⚡') &&
          !studioSlice.includes('▼') &&
          !studioSlice.includes('▲');

        localCtx.__seedState();
        const vmRes = vm.runInContext(`(() => {
          const uid = 'usr_exam';
          const today = new Date();
          const todayYMD = formatDateYMD(today);
          const sched = getWeeklySchedule(uid);
          for (let i = 0; i < 7; i++) {
            sched[i] = { id: 'rest_' + i, title: 'Dinlenme', rest: true, type: 'rest', exercises: [] };
          }
          saveWeeklySchedule(sched, uid);

          calendarScreenState.viewMode = 'weekly';
          calendarScreenState.anchorDate = new Date(today);
          calendarScreenState.selectedDayYMD = todayYMD;
          renderCalendarScreen();

          const calHtml = String((document.getElementById('calendarMainContainer') && document.getElementById('calendarMainContainer').innerHTML) || '');
          const todayBtnEl = document.getElementById('calJumpTodayBtn');
          const hiddenOnToday = Boolean(todayBtnEl && todayBtnEl.style.display === 'none');
          const restActionable = !calHtml.includes('BUGÜN') &&
            calHtml.includes('Dinlenme ve Toparlanma Günü') &&
            calHtml.includes('Yine de çalışmak ister misin?') &&
            calHtml.includes('Program Üret') &&
            calHtml.includes('Seans Ekle');

          openScheduleDayModal(today.getDay(), todayYMD);
          const restModalHtml = String((document.getElementById('schedAssignedWorkoutSection') && document.getElementById('schedAssignedWorkoutSection').innerHTML) || '');
          const restModalTwoOptionsOk = restModalHtml.includes('Manuel Ekle') &&
            restModalHtml.includes('Otomatik Üret') &&
            !restModalHtml.includes('Başka Günden Buraya Taşı');
          closeScheduleDayModal();

          const assignedPlan = {
            id: 'custom_test_del',
            title: 'Test Silinecek Program',
            type: 'custom_saved',
            rest: false,
            exercises: [EXERCISES_DB[0]],
            customWorkout: { id: 'custom_test_del', title: 'Test Silinecek Program', exercises: [EXERCISES_DB[0]] }
          };
          syncDayPlanToDateAndWeek(today.getDay(), todayYMD, assignedPlan, uid, false);
          renderCalendarScreen();
          const assignedCalHtml = String((document.getElementById('calendarMainContainer') && document.getElementById('calendarMainContainer').innerHTML) || '');
          openScheduleDayModal(today.getDay(), todayYMD);
          const assignedModalHtml = String((document.getElementById('schedAssignedWorkoutSection') && document.getElementById('schedAssignedWorkoutSection').innerHTML) || '');
          const deleteBtnEverywhereOk = assignedCalHtml.includes('Programı Sil') && assignedModalHtml.includes('Programı Sil');
          setDayAsRest(today.getDay(), todayYMD);
          const deletedPlan = getPlanForDate(today);
          const deleteExecOk = Boolean(deletedPlan && deletedPlan.rest === true);

          const otherDate = new Date(today);
          const dow = otherDate.getDay();
          otherDate.setDate(otherDate.getDate() + (dow === 1 ? 1 : -1));
          const otherYMD = formatDateYMD(otherDate);
          selectCalendarStripDay(otherYMD);
          const shownAway = Boolean(todayBtnEl && todayBtnEl.style.display === 'inline-flex');

          jumpCalendarToToday();
          const hiddenAfterJump = Boolean(todayBtnEl && todayBtnEl.style.display === 'none');

          setCalendarViewMode('monthly');
          const monthHtml = String((document.getElementById('calendarMainContainer') && document.getElementById('calendarMainContainer').innerHTML) || '');
          const monthClean = !monthHtml.includes('BUGÜN') && !/[\u{1F300}-\u{1FAFF}]/u.test(monthHtml);

          const sBody = document.getElementById('studioAccordionBody');
          const sArrow = document.getElementById('studioAccordionArrow');
          toggleStudioAccordion(true);
          const studioOpened = Boolean(sBody && sBody.style.display === 'block' && sArrow && sArrow.dataset && sArrow.dataset.open === '1');
          toggleStudioAccordion(false);
          const studioClosed = Boolean(sBody && sBody.style.display === 'none' && sArrow && sArrow.dataset && sArrow.dataset.open === '0');

          return { hiddenOnToday, restActionable, restModalTwoOptionsOk, deleteBtnEverywhereOk, deleteExecOk, shownAway, hiddenAfterJump, monthClean, studioOpened, studioClosed };
        })()`, localCtx);

        const ok = Boolean(
          brandAndBarsOk &&
          flatCalCssOk &&
          htmlCleanOk &&
          vmRes.hiddenOnToday &&
          vmRes.restActionable &&
          vmRes.restModalTwoOptionsOk &&
          vmRes.deleteBtnEverywhereOk &&
          vmRes.deleteExecOk &&
          vmRes.shownAway &&
          vmRes.hiddenAfterJump &&
          vmRes.monthClean &&
          vmRes.studioOpened &&
          vmRes.studioClosed
        );
        return {
          ok,
          actual: JSON.stringify({ brandAndBarsOk, flatCalCssOk, htmlCleanOk, ...vmRes })
        };
      }
    },
    {
      id: 'T56',
      owner: 'history-guard',
      title: 'Geçmiş Sekmesi Kompakt Tek Satır Kartlar, Harf-Duyarsız Mekan & Başlık Tekilleştirme',
      expected: 'Tek satır başlık+tarih, ara çizgisiz/etiketsiz tek satır istatistik (7.023 kg · 27 Set (322 Tk) · 54 dk / 123 bpm · 135 kcal · 21 dk), Ev+EV tekilleştirme, Cuma: Cuma: teke indirme',
      run: () => {
        const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
        const cssCode = fs.readFileSync(path.join(ROOT, 'css', 'style.css'), 'utf8');
        const localCtx = createAppVmSandbox(moduleSources, dbText);

        const histStart = indexHtml.indexOf('id="historyTab"');
        const analyticsStart = indexHtml.indexOf('id="analyticsTab"');
        const histSlice = indexHtml.slice(histStart, analyticsStart);

        const htmlMenuOk = histSlice.includes('id="btnHistoryTopMenu"') &&
          histSlice.includes('id="historyTopDropdownMenu"') &&
          histSlice.includes('exportCSV()') &&
          histSlice.includes('exportData()') &&
          histSlice.includes('importData(event)') &&
          !histSlice.includes('>CSV<');

        const cssHistOk = cssCode.includes('.hide-scrollbar::-webkit-scrollbar') &&
          cssCode.includes('#historyTab .history-loc-chip.is-active') &&
          cssCode.includes('#historyTab .log-card-title') &&
          cssCode.includes('#historyTab .log-stats-inline') &&
          cssCode.includes('#statTotalWorkouts,\n#statWeekWorkouts,\n#statStreak {\n    color: #FFFFFF !important;\n}');

        localCtx.__seedState();
        const vmRes = vm.runInContext(`(() => {
          const uid = 'usr_exam';
          localStorage.setItem('celik_garmin_enabled_' + uid, 'true');
          localStorage.removeItem('celik_garmin_telemetry_v2_' + uid);
          localStorage.removeItem('celik_garmin_approved_activities_v1_' + uid);
          localStorage.removeItem('celik_garmin_dismissed_activities_v1_' + uid);

          const walkLog = {
            id: 'log_h_walk',
            isCardioActivity: true,
            date: '2026-11-14',
            program: '🏃 Sabah Yürüyüşü',
            locationType: 'ev',
            locationName: 'Ev',
            duration: 21,
            healthSummary: { heartrateAvg: 123, calories: 135 },
            exercises: [{ id: 'cond_walking', name: 'Tempo Yürüyüş', sets: [{ setNo: 1, weight: 0, reps: 21, completed: true }] }]
          };
          const homeUpperLog = {
            id: 'log_h_ev_upper',
            date: '2026-11-16',
            program: 'Ev Güç Seansı',
            locationType: 'ev',
            locationName: 'EV',
            duration: 30,
            totalVolumeKg: 1200,
            totalSetsCompleted: 9,
            totalRepsCompleted: 90,
            exercises: [{ id: 'db_goblet_squat', name: 'Dambıl Goblet Squat', sets: [{ setNo: 1, weight: 20, reps: 10, completed: true }] }]
          };
          const strengthLog = {
            id: 'log_h_str',
            date: '2026-11-19',
            dateFormatted: '19 Kas 2026 20:24',
            program: '⚔️ Cuma: Cuma: Tüm Vücut',
            locationType: 'salon',
            locationName: 'Spor Salonu',
            duration: 54,
            notes: '📝 Harika pompa yakalandı',
            totalVolumeKg: 7023,
            totalSetsCompleted: 27,
            totalRepsCompleted: 322,
            exercises: [{ id: 'db_bench_press', name: 'Dambıl Bench Press', sets: [{ setNo: 1, weight: 20, reps: 12, completed: true }] }]
          };
          localStorage.setItem('celik_kodu_history_' + uid, JSON.stringify([strengthLog, homeUpperLog, walkLog]));

          renderHistory();
          const containerEl = document.getElementById('logHistoryContainer');
          const html = String((containerEl && containerEl.innerHTML) || '');
          const emojis = html.match(/\\p{Extended_Pictographic}/gu) || [];
          const datesClean = html.includes('14 Kas 2026') &&
            html.includes('16 Kas 2026') &&
            html.includes('19 Kas 2026') &&
            !html.includes('2026-11-14') &&
            !html.includes('20:24');

          const titlesDeduped = html.includes('Cuma: Tüm Vücut') && !html.includes('Cuma: Cuma:');

          const labelsRemoved = !html.includes('Toplam Tonaj') &&
            !html.includes('Set / Tekrar') &&
            !html.includes('Ort. Nabız') &&
            !html.includes('Kalori') &&
            !html.includes('log-stats-grid') &&
            !html.includes('log-stats-bar') &&
            !html.includes('log-notes-box');

          const inlineMetricsOk = html.includes('7.023 kg · 27 Set (322 Tk) · 54 dk') &&
            html.includes('123 bpm · 135 kcal · 21 dk') &&
            html.includes('class="log-stats-inline') &&
            html.includes('class="log-note-inline"');

          const locMerged = html.includes('Ev (2)') && !html.includes('EV (');

          filterHistoryByLocation('Ev');
          const filteredHtml = String((containerEl && containerEl.innerHTML) || '');
          const filterActiveOk = /class="history-loc-chip is-active"[^>]*>\\s*Ev \\(2\\)/.test(filteredHtml) &&
            filteredHtml.includes('Sabah Yürüyüşü') &&
            filteredHtml.includes('Ev Güç Seansı') &&
            !filteredHtml.includes('Cuma: Tüm Vücut');

          const syncBox = document.getElementById('garminHistorySyncContainer');
          const syncHiddenWhenEmpty = Boolean(syncBox && syncBox.style.display === 'none' && syncBox.innerHTML === '');

          const pendingAct = {
            id: 't56_pending_str',
            date: new Date().toISOString(),
            title: '⌚ Cuma: Cuma: Güç Seansı',
            sportType: 'training',
            subSportType: 'strength_training',
            summary: { duration: 1800, calories: 190, heartrate: 132, heartrateMax: 158 },
            rounds: [{ setType: 'active', exerciseCategory: 'chest', exerciseName: 'dumbbell_chest_press', repetitions: 10, weight: 22.5, duration: 40, heartrate: 130, heartrateMax: 145 }]
          };
          localStorage.setItem('celik_garmin_telemetry_v2_' + uid, JSON.stringify([pendingAct]));
          window.GarminTredictChief.renderHistoryGarminSyncPanel();
          const syncHtml = String((syncBox && syncBox.innerHTML) || '');
          const syncEmojis = syncHtml.match(/\\p{Extended_Pictographic}/gu) || [];
          const syncClean = Boolean(syncBox && syncBox.style.display === 'block') &&
            syncEmojis.length === 0 &&
            !syncHtml.includes('injectMockGarminStrengthActivity') &&
            !syncHtml.includes('#F59E0B') &&
            !syncHtml.includes('#38BDF8') &&
            syncHtml.includes('Cuma: Güç Seansı') &&
            !syncHtml.includes('Cuma: Cuma:') &&
            syncHtml.includes('Onayla') &&
            syncHtml.includes('<svg');

          return {
            emojiCount: emojis.length,
            datesClean,
            titlesDeduped,
            labelsRemoved,
            inlineMetricsOk,
            locMerged,
            filterActiveOk,
            syncHiddenWhenEmpty,
            syncClean
          };
        })()`, localCtx);

        const ok = Boolean(
          htmlMenuOk &&
          cssHistOk &&
          vmRes.emojiCount === 0 &&
          vmRes.datesClean &&
          vmRes.titlesDeduped &&
          vmRes.labelsRemoved &&
          vmRes.inlineMetricsOk &&
          vmRes.locMerged &&
          vmRes.filterActiveOk &&
          vmRes.syncHiddenWhenEmpty &&
          vmRes.syncClean
        );
        return {
          ok,
          actual: JSON.stringify({ htmlMenuOk, cssHistOk, ...vmRes })
        };
      }
    },
    {
      id: 'T57',
      owner: 'library-guard',
      title: 'Programlarım Listesi Otomatik Kirlenme Koruması (Yalnızca Açık Kayıt)',
      expected: 'takvim atama/değiştirme/analiz/direktif sonrası Programlarım=0; açık Kaydet sonrası=2',
      run: () => {
        ctx.__seedState();
        const res = vm.runInContext(`(() => {
          const uid = 'usr_exam';
          const origPrompt = prompt;
          try {
            const w1 = {
              id: 'gen_t57_1',
              title: 'Üretici Test Seansı',
              type: 'custom_generated',
              isCustom: true,
              duration: 40,
              exercises: [EXERCISES_DB.find(e => e.id === 'db_bench_press'), EXERCISES_DB.find(e => e.id === 'db_goblet_squat')]
            };
            pendingWorkoutToAssign = w1;
            executeAssignWorkoutToDay(1, null, 'current');
            const c1 = getUserCustomPrograms(uid).length;

            pickerContext = { scope: 'day_schedule', dayIdx: 1, dateStr: null, scheduleExIndex: 0 };
            selectExerciseFromPicker('db_overhead_press');
            const c2 = getUserCustomPrograms(uid).length;

            addExerciseToDaySchedule(1, 'db_saw_row', 3, '8-12');
            const c3 = getUserCustomPrograms(uid).length;

            customRoutineState.editingDayIdx = 1;
            customRoutineState.editingProgramId = getWeeklySchedule()[1].id;
            customRoutineState.exercises = [
              { exId: 'db_overhead_press', sets: 3, reps: '10', weight: '' },
              { exId: 'db_rdl', sets: 3, reps: '10', weight: '' }
            ];
            document.getElementById('customWorkoutTitleInput').value = 'Pazartesi Takvim Revize';
            document.getElementById('customWorkoutRestSelect').value = '60';
            saveEditingRoutineToDay();
            const mondayTitleOk = Boolean(getWeeklySchedule()[1] && getWeeklySchedule()[1].title === 'Pazartesi Takvim Revize');
            const c4 = getUserCustomPrograms(uid).length;

            localStorage.setItem('celik_kodu_coach_directive_' + uid, JSON.stringify({
              title: 'Koç Direktifi',
              parsedWorkout: { id: 'dir_t57', title: 'Koç Seansı', duration: 30, exercises: [EXERCISES_DB.find(e => e.id === 'bw_decline_pushup')] }
            }));
            assignDirectiveWorkoutToToday(uid);
            const c5 = getUserCustomPrograms(uid).length;

            const schedMove = getWeeklySchedule();
            schedMove[2] = schedMove[1];
            saveWeeklySchedule(schedMove);
            reviseConsecutiveDayWorkoutWithAI(2, null, [{ dayIdx: 1, exercises: [EXERCISES_DB.find(e => e.id === 'db_overhead_press')] }], false, { fromDayIdx: 1, wasSwapped: false });
            const c6 = getUserCustomPrograms(uid).length;

            renderSavedProgramsPane();
            const btnTextBeforeSave = document.getElementById('libSubTabProgramsBtn').textContent;

            prompt = () => 'Manuel Kayıtlı Program';
            currentGeneratedWorkout = w1;
            saveGeneratedToLibrary();

            customRoutineState.editingDayIdx = null;
            customRoutineState.editingProgramId = null;
            customRoutineState.exercises = [{ exId: 'db_bench_press', sets: 3, reps: '10', weight: '' }];
            document.getElementById('customWorkoutTitleInput').value = 'Özel Stüdyo Şablonu';
            saveCustomRoutineToLibrary();

            renderSavedProgramsPane();
            const finalProgs = getUserCustomPrograms(uid);
            const btnTextAfterSave = document.getElementById('libSubTabProgramsBtn').textContent;
            const listHtmlAfterSave = document.getElementById('savedProgramsList').innerHTML;

            return {
              autoCounts: [c1, c2, c3, c4, c5, c6],
              mondayTitleOk,
              btnTextBeforeSave,
              finalCount: finalProgs.length,
              btnTextAfterSave,
              hasBothInDom: listHtmlAfterSave.includes('Manuel Kayıtlı Program') && listHtmlAfterSave.includes('Özel Stüdyo Şablonu')
            };
          } finally {
            prompt = origPrompt;
          }
        })()`, ctx);
        const ok = res.autoCounts.every(n => n === 0)
          && res.mondayTitleOk
          && res.btnTextBeforeSave === 'Programlarım'
          && res.finalCount === 2
          && res.btnTextAfterSave === 'Programlarım (2)'
          && res.hasBothInDom;
        return { ok, actual: JSON.stringify(res) };
      }
    },
    {
      id: 'T58',
      owner: 'generator-guard',
      title: 'Hata Hafızası Sicili: Üretici Alt Şefi Sıfır Sahte Alarm, Süre Birimi & 7 Günlük Taslak/Saat Önbellek Temizliği',
      expected: 'kondisyon üretiminde customs/liaison onarım=0, 8-12/15 tk/en-dash onarılır, >7 gün taslak & saat önbelleği silinir (geçmiş korunur)',
      run: () => {
        ctx.__seedState();
        const res = vm.runInContext(`(() => {
          const uid = 'usr_exam';
          selectedSplits = ['full_body'];
          selectedSplit = 'full_body';
          document.getElementById('paramStyle').value = 'paced_conditioning';
          document.getElementById('paramGoal').value = 'endurance';
          window.CelikBridgeCustoms.resetStats();
          window.CelikLiaisonSubChiefs.clearNotices();
          handleGenerateWorkout('bb_hybrid', 'kondisyon plank side plank');
          const condCustoms = window.CelikBridgeCustoms.getStats();
          const condLiaison = window.CelikLiaisonSubChiefs.getNotices();

          const badGen = window.CelikLiaisonSubChiefs.inspectGeneratedWorkoutForReceivers({
            id: 'gen_t58_edge',
            exercises: [
              { id: 'db_farmers_walk', name: "Çiftçi Yürüyüşü (Farmer's Walk / Carry)", targetSets: 3, targetReps: '8-12' },
              { id: 'bw_plank', name: 'Plank', targetSets: 3, targetReps: '15 tk' },
              { id: 'bw_side_plank', name: 'Side Plank', targetSets: 3, targetReps: '8–12' },
              { id: 'bw_hollow_body', name: 'Hollow Body', targetSets: 3, targetReps: '25' },
              { id: 'cond_indoor_row', name: 'Kürek', targetSets: 1, targetReps: '20 dk' }
            ]
          });

          const oldTs = Date.now() - 9 * 86400000;
          const oldIso = new Date(oldTs).toISOString().slice(0, 10);
          const freshIso = new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10);
          localStorage.setItem('celik_kodu_last_generated_workout_' + uid, JSON.stringify({ id: 'gen_' + oldTs, userId: uid, updatedAt: oldTs, exercises: [{ id: 'bw_plank', targetReps: '30 sn' }] }));
          localStorage.setItem('celik_kodu_last_generated_workout', JSON.stringify({ id: 'gen_' + oldTs, userId: uid, updatedAt: oldTs, exercises: [{ id: 'bw_plank', targetReps: '30 sn' }] }));
          localStorage.setItem('celik_garmin_telemetry_v2_' + uid, JSON.stringify([
            { id: 'old_w', date: oldIso + 'T10:00:00Z', title: 'Eski' },
            { id: 'fresh_w', date: freshIso + 'T10:00:00Z', title: 'Yeni' }
          ]));
          setWorkoutLogs([{ id: 'garmin_keep_old', date: oldIso, exercises: [{ id: 'db_bench_press', sets: [{ setNo: 1, weight: 20, reps: 10, completed: true }] }] }]);
          const pruneOut = window.pruneStaleWatchTelemetryAndDrafts(uid);
          const draftAfter = readActiveLastGeneratedWorkout(uid);
          const watchAfter = JSON.parse(localStorage.getItem('celik_garmin_telemetry_v2_' + uid) || '[]');
          const logsAfter = getWorkoutLogs();

          return {
            condCustomsRepairs: condCustoms.repairedCount,
            condLiaisonNotices: condLiaison.length,
            repairedReps: badGen.exercises.map(e => e.targetReps),
            cardioClean: badGen.exercises[4].isCardioMinutes === true && badGen.exercises[4].isTimeBased === false,
            pruneChanged: pruneOut.changed,
            draftNull: draftAfter === null,
            watchIds: watchAfter.map(w => w.id),
            historyKept: logsAfter.some(l => l && l.id === 'garmin_keep_old')
          };
        })()`, ctx);
        const ok = res.condCustomsRepairs === 0
          && res.condLiaisonNotices === 0
          && res.repairedReps[0] === '30 sn'
          && res.repairedReps[1] === '30 sn'
          && res.repairedReps[2] === '30 sn'
          && res.repairedReps[3] === '25 sn'
          && res.repairedReps[4] === '20 dk'
          && res.cardioClean
          && res.pruneChanged
          && res.draftNull
          && res.watchIds.length === 1 && res.watchIds[0] === 'fresh_w'
          && res.historyKept;
        return { ok, actual: JSON.stringify(res) };
      }
    },
    {
      id: 'T59',
      owner: 'history-guard',
      title: 'Hata Hafızası Sicili: Güncel Tartıyla Sessiz Vücut Ağırlığı Tonajı & Garmin Birim Doğruluğu',
      expected: 'tartı 75->78 olunca eski vücut ağırlığı tonajı sessiz güncellenir (alarm=0), Garmin plank+side_plank temiz doğar',
      run: () => {
        ctx.__seedState();
        const res = vm.runInContext(`(() => {
          const uid = 'usr_exam';
          setScaleLogs([{ id: 's75', weight: 75, date: '2026-11-09', timestamp: Date.now() - 86400000 }]);
          setWorkoutLogs([{
            id: 'bw_hist_1',
            date: '2026-11-09',
            timestamp: Date.now() - 86400000,
            totalVolumeKg: 2025,
            totalSetsCompleted: 3,
            totalRepsCompleted: 45,
            exercises: [{
              id: 'bw_mountain_climber',
              name: 'Mountain Climber',
              equipment: 'bodyweight',
              category: 'core',
              isBodyweight: true,
              sets: [
                { setNo: 1, weight: 0, reps: 15, completed: true, volume: 675 },
                { setNo: 2, weight: 0, reps: 15, completed: true, volume: 675 },
                { setNo: 3, weight: 0, reps: 15, completed: true, volume: 675 }
              ]
            }]
          }]);
          window.CelikLiaisonSubChiefs.clearNotices();
          setScaleLogs([
            { id: 's78', weight: 78, date: '2026-11-21', timestamp: Date.now() },
            { id: 's75', weight: 75, date: '2026-11-09', timestamp: Date.now() - 86400000 }
          ]);
          const vol78 = getWorkoutLogs()[0]?.totalVolumeKg;
          const setVol78 = getWorkoutLogs()[0]?.exercises?.[0]?.sets?.[0]?.volume;
          setWorkoutLogs(getWorkoutLogs());
          const scaleNotices = window.CelikLiaisonSubChiefs.getNotices().length;

          localStorage.setItem('celik_garmin_enabled_' + uid, 'true');
          const gt = window.GarminTredictChief;
          const exPlank = EXERCISES_DB.find(e => e.id === 'bw_plank');
          const exSidePlank = EXERCISES_DB.find(e => e.id === 'bw_side_plank');
          gt.saveSentWorkoutManifest('Saat Birim Testi', [
            Object.assign({}, exPlank, { sets: 1, targetReps: '30 sn' }),
            Object.assign({}, exSidePlank, { sets: 1, targetReps: '30 sn' })
          ], 'g_t59');
          localStorage.setItem('celik_garmin_telemetry_v2_' + uid, JSON.stringify([{
            id: 'g_t59',
            date: new Date().toISOString(),
            title: 'Saat Birim Testi',
            sportType: 'fitness_equipment',
            sportSubType: 'strength_training',
            summary: { duration: 600, durationTotal: 600, calories: 80, heartrate: 120, heartrateMax: 140 },
            rounds: [
              { roundIndex: 0, type: 'active', exerciseCategory: 'PLANK', exerciseName: 'PLANK', repetitions: 30, weight: 0, duration: 30, heartrate: 118, heartrateMax: 130 },
              { roundIndex: 1, type: 'active', exerciseCategory: 'PLANK', exerciseName: 'SIDE_PLANK', repetitions: 30, weight: 0, duration: 30, heartrate: 125, heartrateMax: 140 }
            ]
          }]));
          window.CelikLiaisonSubChiefs.clearNotices();
          gt.approveGarminStrengthActivity('g_t59');
          const gLog = getWorkoutLogs().find(l => l && l.id === 'garmin_g_t59');
          setWorkoutLogs(getWorkoutLogs());
          const garminNotices = window.CelikLiaisonSubChiefs.getNotices().length;

          return {
            vol78,
            setVol78,
            scaleNotices,
            gVol: gLog?.totalVolumeKg,
            gReps: gLog?.totalRepsCompleted,
            gIso: gLog?.totalIsometricSecsCompleted,
            garminNotices
          };
        })()`, ctx);
        const ok = res.vol78 === 2106
          && res.setVol78 === 702
          && res.scaleNotices === 0
          && res.gVol > 0
          && res.gReps === 0
          && res.gIso === 60
          && res.garminNotices === 0;
        return { ok, actual: JSON.stringify(res) };
      }
    },
    {
      id: 'T60',
      owner: 'workout-guard',
      title: 'Hata Hafızası Sicili: Liste/Kart Görünümü, Canlı Liste, Dinlenme, Resmi Plan & Saat Aktarımı 3-Modlu Birim Bütünlüğü',
      expected: 'Liste & Kart eşleşir (Plank=4x30 sn, Kürek=1x20 dk), Canlı Liste & Dinlenme=30 sn/20 dk, celik_kodu_day2 Farmer=30 sn',
      run: () => {
        ctx.__seedState();
        const res = vm.runInContext(`(() => {
          const w = {
            id: 't60_gen',
            title: 'Tüm Vücut Antrenmanı',
            scheme: { sets: 4, reps: '10 - 12', rest: 25 },
            exercises: [
              Object.assign({}, EXERCISES_DB.find(e => e.id === 'bw_plank'), { targetSets: 4, targetReps: '30 sn', customRest: 25 }),
              Object.assign({}, EXERCISES_DB.find(e => e.id === 'cond_indoor_row'), { targetSets: 1, targetReps: '20 dk', customRest: 25 }),
              Object.assign({}, EXERCISES_DB.find(e => e.id === 'bw_jumping_jack'), { targetSets: 4, targetReps: '10 - 12', customRest: 25 })
            ]
          };
          window.generatedWorkoutViewMode = 'list';
          const listHtml = buildTimelineStationsHtml(w.exercises, w.scheme, {}, 'generated');
          window.generatedWorkoutViewMode = 'cards';
          const cardHtml = buildWorkoutCardsCarouselHtml(w, 'generated');

          activeWorkoutSession = Object.assign({}, w, { id: 't60_act' });
          activeWorkoutSetsData = {
            bw_plank: [{ setNo: 1, weight: 0, reps: 30, completed: false }],
            cond_indoor_row: [{ setNo: 1, weight: '', reps: 20, completed: false }],
            bw_jumping_jack: [{ setNo: 1, weight: 0, reps: 10, completed: false }]
          };
          activeWorkoutViewMode = 'list';
          renderActiveWorkout();
          const activeHtml = document.getElementById('activeWorkoutContainer').innerHTML;

          const restTimeHtml = renderDaylightRestScreenHtml(w.exercises[0], 0, activeWorkoutSession);
          const restCardioHtml = renderDaylightRestScreenHtml(w.exercises[1], 1, activeWorkoutSession);

          const offPlan = getWorkoutDetailsForPlan({ id: 'celik_kodu_day2' });
          const farmerEx = offPlan && offPlan.exercises ? offPlan.exercises.find(e => e.id === 'db_farmers_walk') : null;
          const ev = window.GarminTredictChief.buildIntervalsWorkoutEvent('2026-11-21', 'Kondisyon', [
            { id: 'bw_plank', name: 'Plank', sets: 4, reps: '30 sn', rest: 25 },
            { id: 'cond_indoor_row', name: 'Kürek Çekme', sets: 1, reps: '20 dk', rest: 25 }
          ]);

          return {
            listSub: (listHtml.match(/<div class="wk-ex-row-submeta">[\\s\\S]*?<\\/div>/g) || []).map(s => s.replace(/\\s+/g, ' ').trim()),
            cardSub: (cardHtml.match(/<div class="wk-card-submeta">[\\s\\S]*?<\\/div>/g) || []).map(s => s.replace(/\\s+/g, ' ').trim()),
            activeTargets: activeHtml.match(/<span class="hevy-meta-item"><strong>.*?<\\/strong><\\/span>/g) || [],
            restTimeOk: restTimeHtml.includes('30 sn') && !restTimeHtml.includes('30 tekrar'),
            restCardioOk: restCardioHtml.includes('20 dk') && !restCardioHtml.includes('20 tekrar'),
            farmerReps: farmerEx ? farmerEx.targetReps : null,
            evDesc: ev ? ev.description : ''
          };
        })()`, ctx);
        const ok = res.listSub.length === 3
          && res.listSub[0].includes('4 Set × 30 sn')
          && res.listSub[1].includes('1 Set × 20 dk')
          && res.listSub[2].includes('4 Set × 10 - 12 Tekrar')
          && res.cardSub.length === 3
          && res.cardSub[0].includes('4 Set × 30 sn')
          && res.cardSub[1].includes('1 Set × 20 dk')
          && res.cardSub[2].includes('4 Set × 10 - 12 Tekrar')
          && res.activeTargets[0] === '<span class="hevy-meta-item"><strong>1 Set × 30 sn</strong></span>'
          && res.activeTargets[1] === '<span class="hevy-meta-item"><strong>1 Set × 20 dk</strong></span>'
          && res.activeTargets[2] === '<span class="hevy-meta-item"><strong>1 Set × 10 - 12 Tekrar</strong></span>'
          && res.restTimeOk
          && res.restCardioOk
          && res.farmerReps === '30 sn'
          && res.evDesc.includes('(30 sn)')
          && res.evDesc.includes('(20 dk)');
        return { ok, actual: JSON.stringify(res) };
      }
    },
    {
      id: 'T61',
      owner: 'profile-guard',
      title: 'v349 Güvenlik Kuralları, Marka/İsim/Emoji Temizliği, SW İzolasyonu & Demo Girişi',
      expected: '0 yasaklı marka/kişisel ad/EMOM/123456, 0 literal emoji, firestore.rules===config/firestore.rules + sıkı kurallar, sw.js v349 (admin-portal yok), #loginScreen kontrast & boş listede #btnEnterDemoMode',
      run: () => {
        const walkAssetFiles = (dir, out = []) => {
          for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            const p = path.join(dir, entry.name);
            if (entry.isDirectory()) walkAssetFiles(p, out);
            else if (/\.(html|js|css)$/.test(entry.name)) out.push(p);
          }
          return out;
        };
        const assetFiles = [path.join(ROOT, 'index.html'), ...walkAssetFiles(path.join(ROOT, 'css')), ...walkAssetFiles(path.join(ROOT, 'js'))];
        const forbiddenExactRe = /(?:Rodium|Ferit|FitLab|FİTLAB|la_forja|LA FORJA|Schumann|Telemetri|TELEMETRİ|EMOM|7\. Şef|123456)/;
        const forbiddenIcaseRe = /rodium|ferit|fitlab|la_forja|la forja|schumann|telemetri|\bemom\b|7\. şef|123456/i;
        const forbiddenHits = [];
        let literalEmojiCount = 0;

        for (const f of assetFiles) {
          const text = fs.readFileSync(f, 'utf8');
          const lines = text.split('\n');
          lines.forEach((line, idx) => {
            if (forbiddenExactRe.test(line) || forbiddenIcaseRe.test(line.replace(/DemoMode/g, ''))) {
              forbiddenHits.push(`${path.relative(ROOT, f)}:${idx + 1}`);
            }
            const scrubbed = line.replace(/\/\[?\\p\{Extended_Pictographic\}[^\n\/]*\/[gimsuy]*/g, '');
            const em = scrubbed.match(/\p{Extended_Pictographic}/gu);
            if (em) literalEmojiCount += em.length;
          });
        }

        const rulesCode = fs.readFileSync(path.join(ROOT, 'firestore.rules'), 'utf8');
        const configRulesCode = fs.readFileSync(path.join(ROOT, 'config', 'firestore.rules'), 'utf8');
        const rulesIdentical = rulesCode === configRulesCode;
        const noLegacyAdminLeak = !rulesCode.includes('isSafeNonAdminUsers') && !/ferit/i.test(rulesCode);

        const appSystemBlockMatch = rulesCode.match(/match \/app_system\/\{docId\}\s*\{([\s\S]*?)\n\s*\}/);
        const appSystemBlock = appSystemBlockMatch ? appSystemBlockMatch[1] : '';
        const appSystemRestrictedOk = Boolean(appSystemBlock) &&
          appSystemBlock.includes("docId == 'master_catalog'") &&
          appSystemBlock.includes("(docId == 'ai_config' && isAuthenticated())") &&
          /\|\|\s*isAdmin\(\);/.test(appSystemBlock) &&
          appSystemBlock.includes("allow create, update: if isAdmin()") &&
          appSystemBlock.includes("docId == 'users' && isValidUsersSystemPayload(request.resource.data)") &&
          appSystemBlock.includes("allow delete: if isAdmin();");

        const isOwnerMatch = rulesCode.match(/function isOwner\(uid\)\s*\{([\s\S]*?)\n\s*\}/);
        const userRolesMatch = rulesCode.match(/match \/user_roles\/\{authUid\}\s*\{([\s\S]*?)\n\s*\n\s*\/\/ Kullanıcı Profilleri/);
        const userProfilesMatch = rulesCode.match(/match \/user_profiles\/\{authUid\}\s*\{([\s\S]*?)\n\s*\}/);
        const emailVerifiedSyntheticOk = Boolean(
          isOwnerMatch &&
          isOwnerMatch[1].includes("isApprovedAuthUser()") &&
          isOwnerMatch[1].includes("request.auth.token.email_verified == true") &&
          isOwnerMatch[1].includes("@auth.celikkodu.app") &&
          rulesCode.includes("function isApprovedAuthUser()") &&
          userRolesMatch &&
          userRolesMatch[1].includes("request.auth.token.email_verified == true") &&
          userRolesMatch[1].includes("@auth.celikkodu.app") &&
          userProfilesMatch &&
          userProfilesMatch[1].includes("resource.data.status == 'rejected' && request.resource.data.status == 'pending'")
        );

        const bugReportsMatch = rulesCode.match(/match \/exercise_bug_reports\/\{docId\}\s*\{([\s\S]*?)\n\s*\}/);
        const bugReportsReadRestricted = Boolean(
          bugReportsMatch &&
          /allow read:\s*if isAuthenticated\(\) && \(isAdmin\(\) \|\| \('uid' in resource\.data && resource\.data\.uid == request\.auth\.uid\)\);/.test(bugReportsMatch[1])
        );

        const swCode = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
        const swOk = /celik-kodu-cache-v(349|3[5-9]\d|[4-9]\d{2})/.test(swCode) && !swCode.includes('admin-portal.js');

        const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
        const loginStart = indexHtml.indexOf('id="loginScreen"');
        const loginEnd = indexHtml.indexOf('id="mainAppWrapper"');
        const loginSlice = loginStart >= 0 && loginEnd > loginStart ? indexHtml.slice(loginStart, loginEnd) : '';
        const loginContrastOk = Boolean(loginSlice) &&
          loginSlice.includes('#CBD5E1') &&
          loginSlice.includes('#E2E8F0') &&
          loginSlice.includes('#C4B5FD') &&
          loginSlice.includes('#121024') &&
          loginSlice.includes('id="btnEnterDemoMode"') &&
          !/color:\s*#(?:334155|475569|15803D)/i.test(loginSlice);

        const localCtx = createAppVmSandbox(moduleSources, dbText);
        const demoRes = vm.runInContext(`(() => {
          localStorage.removeItem('celik_kodu_auth_users');
          localStorage.removeItem('celik_kodu_session');
          localStorage.removeItem('celik_kodu_active_user_id');
          currentSession = null;
          currentGeneratedWorkout = null;
          window.generatedWorkoutNeedsPreview = true;
          const usersBefore = initAuthDatabase();
          enterGuestDemoMode();
          const sess = getSession();
          const activeUser = getActiveUser();
          const startsAtGenerator = Boolean(
            currentGeneratedWorkout === null &&
            window.generatedWorkoutNeedsPreview === false &&
            document.getElementById('generatorTab').classList.contains('active') &&
            document.getElementById('aiHybridHeroBanner').style.display !== 'none' &&
            document.getElementById('generatedWorkoutOutput').innerHTML === ''
          );
          handleGenerateWorkout('bb_hybrid', '');
          const genExercises = (currentGeneratedWorkout && Array.isArray(currentGeneratedWorkout.exercises)) ? currentGeneratedWorkout.exercises.length : 0;
          const maskedEmail = encodeUsernameAuthEmail('Sporcu.Test@Example.com');
          const unmaskedEmail = decodeUsernameAuthEmail(maskedEmail);
          const legacyPlainEmail = decodeUsernameAuthEmail('legacy@example.com');
          const rejectedDoc = buildUserProfileDocPayload({ id: 'usr_rej1', username: 'rej1', status: 'rejected' }, 'auth_rej1');
          return {
            emptyAuthUsersOk: Array.isArray(usersBefore) && usersBefore.length === 0,
            isDemoGuest: Boolean(sess && sess.isDemoGuest === true && sess.userId === DEMO_GUEST_UID),
            isMisafirSporcu: Boolean(activeUser && activeUser.name === 'Misafir Sporcu'),
            startsAtGenerator,
            hasGenExercises: genExercises > 0,
            mainShown: document.getElementById('mainAppWrapper').style.display === 'block',
            notAdmin: !isVerifiedAdminSession(),
            usernameEmailMaskedOk: maskedEmail.startsWith('ck1:') && !maskedEmail.includes('@') && unmaskedEmail === 'sporcu.test@example.com' && legacyPlainEmail === 'legacy@example.com',
            rejectedPayloadOk: rejectedDoc && rejectedDoc.status === 'rejected'
          };
        })()`, localCtx);

        const profileChiefSrc = fs.readFileSync(path.join(ROOT, 'js', 'chiefs', 'profile-chief.js'), 'utf8');
        const adminPortalSrc = fs.readFileSync(path.join(ROOT, 'js', 'chiefs', 'admin-portal.js'), 'utf8');
        const resolvedStatusIdx = profileChiefSrc.indexOf('const resolvedStatus = hasAdminClaim');
        const evalResIdx = resolvedStatusIdx >= 0 ? profileChiefSrc.indexOf('const evalRes = evaluatePasswordSecurity', resolvedStatusIdx) : -1;
        const registrationSecurityOk = Boolean(
          resolvedStatusIdx >= 0 &&
          evalResIdx > resolvedStatusIdx &&
          /\|\|\s*'pending'/.test(profileChiefSrc.slice(resolvedStatusIdx, evalResIdx)) &&
          profileChiefSrc.includes('errorBox.innerText = "Kayıt başvurunuz bulut sunucusuna iletilemedi.') &&
          adminPortalSrc.includes("app_system').doc('email_config')") &&
          adminPortalSrc.includes("status: 'rejected'")
        );

        const demoModeOk = Object.values(demoRes).every(Boolean);
        const ok = forbiddenHits.length === 0 &&
          literalEmojiCount === 0 &&
          rulesIdentical &&
          noLegacyAdminLeak &&
          appSystemRestrictedOk &&
          emailVerifiedSyntheticOk &&
          bugReportsReadRestricted &&
          swOk &&
          loginContrastOk &&
          demoModeOk &&
          registrationSecurityOk;

        return {
          ok,
          actual: JSON.stringify({
            forbiddenHitCount: forbiddenHits.length,
            forbiddenSample: forbiddenHits.slice(0, 5),
            literalEmojiCount,
            rulesIdentical,
            noLegacyAdminLeak,
            appSystemRestrictedOk,
            emailVerifiedSyntheticOk,
            bugReportsReadRestricted,
            swOk,
            loginContrastOk,
            demoRes,
            registrationSecurityOk
          })
        };
      }
    },
    {
      id: 'T62',
      owner: 'profile-guard',
      title: 'Bulut Kota Tasarrufu: Zaman Aşımı≠Kota, Antrenman Sonu Eşitleme, Kara Kutu Aralığı, Tekil Okuma',
      expected: 'Timeout resource-exhausted sayılmaz (deadline-exceeded/queued/Bulut Yavaş), canlı antrenman bitiş/iptalde buluta gider, telemetri 60 sn/imza korumalı, rol/katalog/admin okumaları sınırlı',
      run: () => {
        const profileCode = fs.readFileSync(path.join(ROOT, 'js', 'chiefs', 'profile-chief.js'), 'utf8');
        const workoutCode = fs.readFileSync(path.join(ROOT, 'js', 'chiefs', 'workout-chief.js'), 'utf8');
        const sharedCode = fs.readFileSync(path.join(ROOT, 'js', 'chiefs', 'shared-core.js'), 'utf8');
        const adminCode = fs.readFileSync(path.join(ROOT, 'js', 'chiefs', 'admin-portal.js'), 'utf8');

        const noTimeoutAsQuota = !/tErr\.code\s*=\s*'resource-exhausted'/.test(profileCode);
        const hasTimeoutCircuitSplit =
          profileCode.includes('deadline-exceeded') &&
          profileCode.includes('getFirestoreCircuitBadgeText') &&
          profileCode.includes("'queued'");

        const deferInAllThree =
          profileCode.includes('deferUntilWorkoutEnd') &&
          workoutCode.includes('deferUntilWorkoutEnd') &&
          sharedCode.includes('deferUntilWorkoutEnd');

        const sliceFnBody = (src, fnName) => {
          const idx = src.indexOf(`function ${fnName}(`);
          if (idx < 0) return '';
          const nextIdx = src.indexOf('\n        function ', idx + 20);
          return nextIdx > idx ? src.slice(idx, nextIdx) : src.slice(idx, idx + 4500);
        };
        const hasSyncAfterActiveRemove = (body) => {
          const rmMatch = body.match(/localStorage\.removeItem\(`celik_kodu_active_state_\$\{uid\}`\);/);
          if (!rmMatch) return false;
          const afterRm = body.slice(rmMatch.index + rmMatch[0].length);
          return /scheduleUserStateCloudSync\(/.test(afterRm);
        };
        const finishSyncOk = hasSyncAfterActiveRemove(sliceFnBody(workoutCode, 'saveCompletedWorkout'));
        const cancelSyncOk = hasSyncAfterActiveRemove(sliceFnBody(workoutCode, 'cancelActiveWorkout'));

        const roleCallCount = (profileCode.match(/getUserRoleDocCached\(/g) || []).length;
        const telemetryRateLimitOk =
          profileCode.includes('TELEMETRY_SYNC_MIN_GAP_MS') &&
          profileCode.includes('system_telemetry:') &&
          profileCode.includes('celik_kodu_cloud_master_catalog_checked_at') &&
          profileCode.includes('_lastAdminTelemetryFetchAt') &&
          roleCallCount >= 3;

        const adminRateLimitOk = adminCode.includes('minGapMs');

        const ok =
          noTimeoutAsQuota &&
          hasTimeoutCircuitSplit &&
          deferInAllThree &&
          finishSyncOk &&
          cancelSyncOk &&
          telemetryRateLimitOk &&
          adminRateLimitOk;

        return {
          ok,
          actual: JSON.stringify({
            noTimeoutAsQuota,
            hasTimeoutCircuitSplit,
            deferInAllThree,
            finishSyncOk,
            cancelSyncOk,
            telemetryRateLimitOk,
            roleCallCount,
            adminRateLimitOk
          })
        };
      }
    },
    {
      id: 'T63',
      owner: 'profile-guard',
      title: 'Bulut Mimari v2 (Aşama 2): Belge Başına Antrenman/Takvim Yazımı, Mezar Taşı & Artımlı Çekme',
      expected: 'Değişmeyen antrenman/gün tekrar yazılmaz (0 upsert), yeni/değişen tek belge ayrılır, silme tombstones deleted:true üretir, artımlı çekme yereli günceller',
      run: () => {
        ctx.__seedState();
        const res = vm.runInContext(`(() => {
          const uid = 'usr_v2_test';
          const prefixes = [
            'celik_kodu_history_', 'celik_kodu_deleted_logs_', 'celik_kodu_cloud_pull_at_workout_',
            'celik_kodu_cloud_item_sigs_workout_', 'celik_kodu_date_schedule_',
            'celik_kodu_cloud_pull_at_days_', 'celik_kodu_cloud_item_sigs_days_'
          ];
          prefixes.forEach(p => localStorage.removeItem(p + uid));

          const mkLog = (id, date, title) => ({
            id,
            date,
            program: title,
            title,
            exercises: [{ id: 'db_bench_press', name: 'Dambıl Bench Press', sets: [{ setNo: 1, weight: 20, reps: 10, completed: true }] }],
            updatedAt: 1700000000000
          });

          applyIncrementalWorkoutItemsFromCloud(uid, [
            { id: 'w1', data: mkLog('w1', '2026-11-20', 'İtiş') },
            { id: 'w2', data: mkLog('w2', '2026-11-19', 'Çekiş') },
            { id: 'w3', data: mkLog('w3', '2026-11-18', 'Bacak') }
          ]);
          const diffSeeded = computeWorkoutLogsCloudDiff(getUserLogsById(uid), uid);

          const afterAdd = getUserLogsById(uid);
          afterAdd.unshift(mkLog('w4', '2026-11-21', 'Omuz'));
          localStorage.setItem('celik_kodu_history_' + uid, JSON.stringify(afterAdd));
          const diffAdded = computeWorkoutLogsCloudDiff(getUserLogsById(uid), uid);

          markWorkoutLogDeleted(uid, 'w2');
          localStorage.setItem('celik_kodu_history_' + uid, JSON.stringify(getUserLogsById(uid).filter(l => l && l.id !== 'w2')));
          const diffDeleted = computeWorkoutLogsCloudDiff(getUserLogsById(uid), uid);

          applyIncrementalWorkoutItemsFromCloud(uid, [
            { id: 'w5', data: mkLog('w5', '2026-11-22', 'Kol') },
            { id: 'w1', data: { id: 'w1', deleted: true, updatedAt: Date.now() + 1000 } }
          ]);
          const logsAfterPull = getUserLogsById(uid);
          const delLogsAfterPull = getDeletedWorkoutLogIds(uid);
          const workoutPullTs = Number(localStorage.getItem('celik_kodu_cloud_pull_at_workout_' + uid) || 0);

          const mkDay = (dt, title) => ({
            date: dt,
            type: 'custom',
            title,
            rest: false,
            updatedAt: 1700000000000
          });
          applyIncrementalCalendarDaysFromCloud(uid, [
            { id: '2026-11-20', data: mkDay('2026-11-20', 'Gün 1') },
            { id: '2026-11-21', data: mkDay('2026-11-21', 'Gün 2') },
            { id: '2026-11-22', data: mkDay('2026-11-22', 'Gün 3') }
          ]);
          const dayDiffSeeded = computeCalendarDaysCloudDiff(JSON.parse(localStorage.getItem('celik_kodu_date_schedule_' + uid) || '{}'), uid);

          const modSched = JSON.parse(localStorage.getItem('celik_kodu_date_schedule_' + uid) || '{}');
          modSched['2026-11-22'].title = 'Gün 3 Güncel';
          delete modSched['2026-11-20'];
          localStorage.setItem('celik_kodu_date_schedule_' + uid, JSON.stringify(modSched));
          const dayDiffEdited = computeCalendarDaysCloudDiff(modSched, uid);

          applyIncrementalCalendarDaysFromCloud(uid, [
            { id: '2026-11-23', data: mkDay('2026-11-23', 'Gün 4') },
            { id: '2026-11-21', data: { date: '2026-11-21', deleted: true, updatedAt: Date.now() + 1000 } }
          ]);
          const schedAfterPull = JSON.parse(localStorage.getItem('celik_kodu_date_schedule_' + uid) || '{}');
          const dayPullTs = Number(localStorage.getItem('celik_kodu_cloud_pull_at_days_' + uid) || 0);

          return {
            seedUnchanged: diffSeeded.upserts.length === 0 && diffSeeded.tombstones.length === 0 && diffSeeded.unchangedCount === 3,
            addOneOk: diffAdded.upserts.length === 1 && diffAdded.upserts[0].logId === 'w4' && diffAdded.unchangedCount === 3 && diffAdded.tombstones.length === 0,
            delTombstoneOk: diffDeleted.tombstones.length === 1 && diffDeleted.tombstones[0].logId === 'w2' && diffDeleted.tombstones[0].payload.deleted === true,
            pullWorkoutOk: logsAfterPull.some(l => l.id === 'w5') && !logsAfterPull.some(l => l.id === 'w1') && delLogsAfterPull.includes('w1') && workoutPullTs > 0,
            daySeedUnchanged: dayDiffSeeded.upserts.length === 0 && dayDiffSeeded.tombstones.length === 0 && dayDiffSeeded.unchangedCount === 3,
            dayEditOk: dayDiffEdited.upserts.length === 1 && dayDiffEdited.upserts[0].dateStr === '2026-11-22' && dayDiffEdited.tombstones.length === 1 && dayDiffEdited.tombstones[0].dateStr === '2026-11-20' && dayDiffEdited.tombstones[0].payload.deleted === true && dayDiffEdited.unchangedCount === 1,
            dayPullOk: Boolean(schedAfterPull['2026-11-23']) && !schedAfterPull['2026-11-21'] && dayPullTs > 0
          };
        })()`, ctx);

        const ok = Boolean(
          res.seedUnchanged &&
          res.addOneOk &&
          res.delTombstoneOk &&
          res.pullWorkoutOk &&
          res.daySeedUnchanged &&
          res.dayEditOk &&
          res.dayPullOk
        );
        return { ok, actual: JSON.stringify(res) };
      }
    },
    {
      id: 'T64',
      owner: 'workout-guard',
      title: 'Bulut Mimari v2 (Aşama 3): Takvim Tek Kopya (customWorkout) & 7 Günden Eski Günleri Özetleme',
      expected: 'Takvimde customWorkout yanında çift exercises kopyası yazılmaz, >7 gün eski günler primarySubKeys+extraCardioSessions korunarak <600 byte özetlenir, dünkü özet kas koruması çalışır',
      run: () => {
        ctx.__seedState();
        const res = vm.runInContext(`(() => {
          const uid = 'usr_exam';
          const nowMs = Date.now();
          const fmtYmd = (d) => formatDateYMD(d);
          const todayYMD = fmtYmd(new Date(nowMs));
          const oldYMD = fmtYmd(new Date(nowMs - 10 * 86400000));
          const recentYMD = fmtYmd(new Date(nowMs - 3 * 86400000));
          const futureYMD = fmtYmd(new Date(nowMs + 2 * 86400000));
          const yesterdayYMD = fmtYmd(new Date(nowMs - 86400000));

          localStorage.removeItem('celik_kodu_date_schedule_' + uid);
          localStorage.removeItem('celik_kodu_weekly_schedule_' + uid);
          localStorage.removeItem('celik_kodu_next_weekly_schedule_' + uid);

          const exBench = EXERCISES_DB.find(e => e.id === 'db_bench_press') || { id: 'db_bench_press', name: 'Dambıl Bench Press', muscle: 'Göğüs' };
          const exLat = EXERCISES_DB.find(e => e.id === 'db_lateral_raise') || { id: 'db_lateral_raise', name: 'Dambıl Lateral Raise', muscle: 'Omuz' };
          const mkBloated = (id, title, extraCardio) => ({
            id,
            title,
            type: 'custom_generated',
            desc: '2 Hareket • 45 Dk',
            rest: false,
            customWorkout: {
              id,
              title,
              duration: 45,
              exercises: [Object.assign({}, exBench, { targetSets: 3, targetReps: '8-12' }), Object.assign({}, exLat, { targetSets: 3, targetReps: '12-15' })]
            },
            exercises: [Object.assign({}, exBench, { targetSets: 3, targetReps: '8-12' }), Object.assign({}, exLat, { targetSets: 3, targetReps: '12-15' })],
            extraCardioSessions: extraCardio || [],
            updatedAt: nowMs - 1000
          });

          saveDateScheduleOverride(todayYMD, mkBloated('t64_today', 'Bugün İtiş'), uid);
          const afterToday = JSON.parse(localStorage.getItem('celik_kodu_date_schedule_' + uid) || '{}');
          const storedToday = afterToday[todayYMD];
          const todaySingleCopyOk = Boolean(
            storedToday &&
            storedToday.exercises === undefined &&
            storedToday.customWorkout &&
            Array.isArray(storedToday.customWorkout.exercises) &&
            storedToday.customWorkout.exercises.length === 2
          );
          const todayDetails = getWorkoutDetailsForPlan(storedToday);
          const todayDetailsOk = Boolean(todayDetails && Array.isArray(todayDetails.exercises) && todayDetails.exercises.length === 2);

          const seededMap = {};
          seededMap[oldYMD] = mkBloated('t64_old', 'Eski Gün', [{ id: 'cond_indoor_row', name: 'Kürek', duration: 20, addedAt: nowMs - 10 * 86400000 }]);
          seededMap[recentYMD] = mkBloated('t64_rec', 'Son 3 Gün');
          seededMap[futureYMD] = mkBloated('t64_fut', 'Gelecek Gün');
          localStorage.setItem('celik_kodu_date_schedule_' + uid, JSON.stringify(seededMap));

          const prune1 = window.pruneStaleWatchTelemetryAndDrafts(uid, { nowMs });
          const afterPrune = JSON.parse(localStorage.getItem('celik_kodu_date_schedule_' + uid) || '{}');
          const oldEntry = afterPrune[oldYMD];
          const recEntry = afterPrune[recentYMD];
          const futEntry = afterPrune[futureYMD];

          const oldSlimmedOk = Boolean(
            oldEntry &&
            oldEntry.customWorkout === undefined &&
            oldEntry.exercises === undefined &&
            Array.isArray(oldEntry.extraCardioSessions) && oldEntry.extraCardioSessions.length === 1 &&
            Array.isArray(oldEntry.primarySubKeys) &&
            oldEntry.primarySubKeys.includes('chest_mid') &&
            oldEntry.primarySubKeys.includes('shoulders_side') &&
            JSON.stringify(oldEntry).length < 600
          );
          const recentPreservedOk = Boolean(
            recEntry && recEntry.exercises === undefined &&
            recEntry.customWorkout && Array.isArray(recEntry.customWorkout.exercises) && recEntry.customWorkout.exercises.length === 2
          );
          const futurePreservedOk = Boolean(
            futEntry && futEntry.exercises === undefined &&
            futEntry.customWorkout && Array.isArray(futEntry.customWorkout.exercises) && futEntry.customWorkout.exercises.length === 2
          );

          const prune2 = window.pruneStaleWatchTelemetryAndDrafts(uid, { nowMs });
          const idempotentOk = prune2.prunedCalendar === false;

          const yMap = {};
          yMap[yesterdayYMD] = { type: 'custom_generated', title: 'Dün Göğüs', rest: false, primarySubKeys: ['chest_mid', 'shoulders_side'], updatedAt: nowMs - 86400000 };
          localStorage.setItem('celik_kodu_date_schedule_' + uid, JSON.stringify(yMap));
          const mCtx = getRecentAndScheduledMuscleContext({ referenceTimeMs: nowMs });
          const prevDayMuscleGuardOk = Boolean(
            mCtx && mCtx.adjacentPrevDaySubKeys31 &&
            mCtx.adjacentPrevDaySubKeys31.has('chest_mid') &&
            mCtx.adjacentPrevDaySubKeys31.has('shoulders_side')
          );

          return {
            todaySingleCopyOk,
            todayDetailsOk,
            prune1Ok: prune1.prunedCalendar === true && prune1.changed === true,
            oldSlimmedOk,
            recentPreservedOk,
            futurePreservedOk,
            idempotentOk,
            prevDayMuscleGuardOk
          };
        })()`, ctx);

        const ok = Object.values(res).every(Boolean);
        return { ok, actual: JSON.stringify(res) };
      }
    },
    {
      id: 'T65',
      owner: 'profile-guard',
      title: 'Bulut Mimari v2 (Aşama 4): Alt Koleksiyon (items & days) Güvenlik Kuralları, Sahip İzolasyonu & Şema Denetimi',
      expected: 'firestore.rules===config/firestore.rules, items ve days yalnız isOwner(uid)||isAdmin() + isValidAthleteId(uid) ile korunur, secret/deleted/updatedAt/syncSeal doğrulamaları aktif',
      run: () => {
        const rulesCode = fs.readFileSync(path.join(ROOT, 'firestore.rules'), 'utf8');
        const configRulesCode = fs.readFileSync(path.join(ROOT, 'config', 'firestore.rules'), 'utf8');
        const rulesIdentical = rulesCode === configRulesCode;

        const itemsMatch = rulesCode.match(/match \/workout_logs\/\{uid\}\/items\/\{logId\}\s*\{([\s\S]*?)\n\s*\}/);
        const itemsBody = itemsMatch ? itemsMatch[1] : '';
        const hasWorkoutItemsMatch = Boolean(
          itemsBody &&
          itemsBody.includes('(isOwner(uid) || isAdmin()) && isValidAthleteId(uid)') &&
          /isValidWorkoutLogItemPayload\(request\.resource\.data,\s*logId\)/.test(itemsBody) &&
          itemsBody.includes('isSealValidForCreate()') &&
          itemsBody.includes('isSealValidForWrite(uid)') &&
          itemsBody.includes('allow delete: if isAdmin();')
        );

        const daysMatch = rulesCode.match(/match \/user_state\/\{uid\}\/days\/\{dateStr\}\s*\{([\s\S]*?)\n\s*\}/);
        const daysBody = daysMatch ? daysMatch[1] : '';
        const hasCalendarDaysMatch = Boolean(
          daysBody &&
          daysBody.includes('(isOwner(uid) || isAdmin()) && isValidAthleteId(uid)') &&
          /isValidCalendarDayItemPayload\(request\.resource\.data,\s*dateStr\)/.test(daysBody) &&
          daysBody.includes('isSealValidForCreate()') &&
          daysBody.includes('isSealValidForWrite(uid)') &&
          daysBody.includes('allow delete: if isAdmin();')
        );

        const workoutValMatch = rulesCode.match(/function isValidWorkoutLogItemPayload\(data, logId\)\s*\{([\s\S]*?)\n\s*\}/);
        const workoutValBody = workoutValMatch ? workoutValMatch[1] : '';
        const workoutValidatorOk = Boolean(
          workoutValBody &&
          workoutValBody.includes('!data.keys().hasAny(secretKeys)') &&
          workoutValBody.includes("'deleted' in data") &&
          workoutValBody.includes('data.deleted is bool') &&
          workoutValBody.includes("'updatedAt' in data") &&
          workoutValBody.includes('(data.updatedAt is number && data.updatedAt >= 0)') &&
          workoutValBody.includes('isValidOptionalSyncSeal(data)')
        );

        const dayValMatch = rulesCode.match(/function isValidCalendarDayItemPayload\(data, dateStr\)\s*\{([\s\S]*?)\n\s*\}/);
        const dayValBody = dayValMatch ? dayValMatch[1] : '';
        const dayValidatorOk = Boolean(
          dayValBody &&
          dayValBody.includes('!data.keys().hasAny(secretKeys)') &&
          dayValBody.includes("dateStr.matches('^\\\\d{4}-\\\\d{2}-\\\\d{2}$')") &&
          dayValBody.includes('data.date == dateStr') &&
          dayValBody.includes("'deleted' in data") &&
          dayValBody.includes('data.deleted is bool') &&
          dayValBody.includes('isValidOptionalSyncSeal(data)')
        );

        const ok = rulesIdentical && hasWorkoutItemsMatch && hasCalendarDaysMatch && workoutValidatorOk && dayValidatorOk;
        return {
          ok,
          actual: JSON.stringify({
            rulesIdentical,
            hasWorkoutItemsMatch,
            hasCalendarDaysMatch,
            workoutValidatorOk,
            dayValidatorOk
          })
        };
      }
    },
    {
      id: 'T66',
      owner: 'profile-guard',
      title: 'Bulut Mimari v2 (Aşama 5): Kademeli Taşıma (Yönetici Öncelikli), 30 Günlük Yedek & Tek Adımda Geri Dönüş',
      expected: 'Önce yalnız yönetici taşınır (diğer sporcu kilitli), tek seferlik bölme 30 günlük yedek metası bırakır, commit sonrası 0 mükerrer yazım olur, rollback eski takvim yedeğini ve geçmişi geri yükler',
      run: () => {
        ctx.__seedState();
        const res = vm.runInContext(`(() => {
          const adminUid = 'usr_admin';
          const athleteUid = 'usr_sporcu2';
          const nowMs = Date.now();
          const fmtYmd = (d) => formatDateYMD(d);
          const oldDayYmd = fmtYmd(new Date(nowMs - 12 * 86400000));
          const todayYmd = fmtYmd(new Date(nowMs));

          const clearV2Keys = (u) => {
            [
              'celik_kodu_v2_subdoc_migrated_',
              'celik_kodu_v2_legacy_purged_',
              'celik_kodu_v2_legacy_backup_meta_',
              'celik_kodu_v2_legacy_datesched_backup_',
              'celik_kodu_cloud_pull_at_workout_',
              'celik_kodu_cloud_pull_at_days_',
              'celik_kodu_cloud_item_sigs_workout_',
              'celik_kodu_cloud_item_sigs_days_'
            ].forEach(p => localStorage.removeItem(p + u));
          };

          setV2SubcollectionRolloutAll(false);
          clearV2Keys(adminUid);
          clearV2Keys(athleteUid);

          const adminEnabledDefault = isSubcollectionMigrationEnabledForUser(adminUid);
          const athleteBlockedDefault = !isSubcollectionMigrationEnabledForUser(athleteUid);
          setV2SubcollectionRolloutAll(true);
          const athleteEnabledAfterToggle = isSubcollectionMigrationEnabledForUser(athleteUid);
          setV2SubcollectionRolloutAll(false);

          const mkLog = (id, date, title) => ({
            id,
            date,
            program: title,
            title,
            exercises: [{ id: 'db_bench_press', name: 'Dambıl Bench Press', sets: [{ setNo: 1, weight: 20, reps: 10, completed: true }] }],
            updatedAt: nowMs - 3600000
          });
          const logs = [
            mkLog('m_w1', todayYmd, 'İtiş 1'),
            mkLog('m_w2', oldDayYmd, 'İtiş 2'),
            mkLog('m_w3', oldDayYmd, 'Çekiş 3')
          ];
          localStorage.setItem('celik_kodu_history_' + adminUid, JSON.stringify(logs));
          localStorage.setItem('celik_kodu_deleted_logs_' + adminUid, JSON.stringify(['m_w_del']));
          localStorage.setItem('celik_kodu_cloud_item_sigs_workout_' + adminUid, JSON.stringify({ m_w1: 'legacy_sig' }));

          const exBench = EXERCISES_DB.find(e => e.id === 'db_bench_press') || { id: 'db_bench_press', name: 'Dambıl Bench Press', muscle: 'Göğüs' };
          const mkBloatedDay = (id, title) => ({
            id,
            title,
            type: 'custom_generated',
            desc: '1 Hareket • 40 Dk',
            rest: false,
            customWorkout: { id, title, duration: 40, exercises: [Object.assign({}, exBench, { targetSets: 3, targetReps: '8-12' })] },
            exercises: [Object.assign({}, exBench, { targetSets: 3, targetReps: '8-12' })],
            updatedAt: nowMs - 86400000
          });
          const preSched = {};
          preSched[oldDayYmd] = mkBloatedDay('d_old', 'Eski Gün');
          preSched[todayYmd] = mkBloatedDay('d_today', 'Bugün');
          localStorage.setItem('celik_kodu_date_schedule_' + adminUid, JSON.stringify(preSched));

          const plan = buildLegacyToSubcollectionMigrationPlan(adminUid, { nowMs });
          const planOk = Boolean(
            plan &&
            plan.workoutItems.length === 4 &&
            plan.calendarDayItems.length === 2 &&
            plan.backupMeta &&
            plan.backupMeta.legacyParentWorkoutDocPreserved === true &&
            plan.backupMeta.backupRetainUntil === nowMs + 30 * 86400000
          );

          const commitOk = commitSubcollectionMigrationSuccess(adminUid, plan);
          const migratedFlagOk = localStorage.getItem('celik_kodu_v2_subdoc_migrated_' + adminUid) === '1';

          const workoutDiffAfter = computeWorkoutLogsCloudDiff(getUserLogsById(adminUid), adminUid);
          const dayDiffAfter = computeCalendarDaysCloudDiff(
            JSON.parse(localStorage.getItem('celik_kodu_date_schedule_' + adminUid) || '{}'),
            adminUid
          );
          const zeroDirtyWritesAfterCommit = Boolean(
            workoutDiffAfter.upserts.length === 0 &&
            workoutDiffAfter.tombstones.length === 0 &&
            workoutDiffAfter.unchangedCount === 3 &&
            dayDiffAfter.upserts.length === 0 &&
            dayDiffAfter.tombstones.length === 0 &&
            dayDiffAfter.unchangedCount === 2
          );

          localStorage.setItem('celik_kodu_date_schedule_' + adminUid, JSON.stringify({}));
          const rb = rollbackUserSubcollectionMigration(adminUid);
          const restoredSched = JSON.parse(localStorage.getItem('celik_kodu_date_schedule_' + adminUid) || '{}');
          const rollbackOk = Boolean(
            rb &&
            rb.rolledBack === true &&
            rb.restoredDateScheduleBackup === true &&
            localStorage.getItem('celik_kodu_v2_subdoc_migrated_' + adminUid) === null &&
            Object.keys(restoredSched).length === 2 &&
            getUserLogsById(adminUid).length === 3
          );

          clearV2Keys(adminUid);
          localStorage.removeItem('celik_kodu_history_' + adminUid);
          localStorage.removeItem('celik_kodu_deleted_logs_' + adminUid);
          localStorage.removeItem('celik_kodu_date_schedule_' + adminUid);

          return {
            stagedGateOk: adminEnabledDefault && athleteBlockedDefault && athleteEnabledAfterToggle,
            planOk,
            commitOk,
            migratedFlagOk,
            zeroDirtyWritesAfterCommit,
            rollbackOk
          };
        })()`, ctx);

        const ok = Object.values(res).every(Boolean);
        return { ok, actual: JSON.stringify(res) };
      }
    },
    {
      id: 'T67',
      owner: 'profile-guard',
      title: 'Bulut Alt Şefi Karnesi + Faz 6 Uçtan Uca v2 Taşıma Veri Sağlaması',
      expected: 'Bulut Alt Şefi okuma/yazma/tasarruf/boyut/devre karnesi ve kopyalanabilir raporu çalışır; v2 zarflı yapı + 7 gün takvim sadeleştirmesi öncesi ve sonrası geçmiş tonaj, 10 ana/31 alt kas seti ve haftalık puanlar birebir eşit kalır',
      run: () => {
        ctx.__seedState();
        const res = vm.runInContext(`(() => {
          const uid = 'usr_admin';
          const nowMs = Date.now();
          const fmtYmd = (d) => formatDateYMD(d);
          const todayYmd = fmtYmd(new Date(nowMs));
          const yesterdayYmd = fmtYmd(new Date(nowMs - 86400000));
          const old14Ymd = fmtYmd(new Date(nowMs - 14 * 86400000));

          const clearKeys = () => {
            [
              'celik_kodu_v2_subdoc_migrated_',
              'celik_kodu_v2_legacy_purged_',
              'celik_kodu_v2_legacy_backup_meta_',
              'celik_kodu_v2_legacy_datesched_backup_',
              'celik_kodu_cloud_pull_at_workout_',
              'celik_kodu_cloud_pull_at_days_',
              'celik_kodu_cloud_item_sigs_workout_',
              'celik_kodu_cloud_item_sigs_days_'
            ].forEach(p => localStorage.removeItem(p + uid));
          };
          clearKeys();

          localStorage.setItem('celik_kodu_active_user_id', uid);
          localStorage.setItem('celik_kodu_session', JSON.stringify({ userId: uid, username: 'admin', role: 'admin', authVerified: true }));
          localStorage.setItem('celik_garmin_wellness_steps_v1_' + uid, JSON.stringify({
            [todayYmd]: { totalSteps: 9500, stepGoal: 8000 },
            [yesterdayYmd]: { totalSteps: 8200, stepGoal: 8000 }
          }));

          const exBench = EXERCISES_DB.find(e => e.id === 'db_bench_press') || { id: 'db_bench_press', name: 'Dambıl Bench Press', muscle: 'Göğüs', primaryMuscles: ['chest'] };
          const exRow = EXERCISES_DB.find(e => e.id === 'db_row') || { id: 'db_row', name: 'Tek Kol Dambıl Row', muscle: 'Sırt', primaryMuscles: ['back'] };
          const exRun = EXERCISES_DB.find(e => e.id === 'cardio_run') || { id: 'cardio_run', name: 'Koşu', muscle: 'Kardiyo', category: 'cardio', isCardioMinutes: true };

          const logsBefore = [
            {
              id: 'p6_w1',
              date: todayYmd,
              timestamp: nowMs - 3600000,
              program: 'Üst Gövde Güç',
              totalVolumeKg: 1200,
              totalSetsCompleted: 4,
              totalRepsCompleted: 40,
              exercises: [
                Object.assign({}, exBench, {
                  sets: [
                    { setNo: 1, weight: 30, reps: 10, completed: true, volume: 300 },
                    { setNo: 2, weight: 30, reps: 10, completed: true, volume: 300 },
                    { setNo: 3, weight: 30, reps: 10, completed: true, volume: 300 },
                    { setNo: 4, weight: 30, reps: 10, completed: true, volume: 300 }
                  ]
                })
              ]
            },
            {
              id: 'p6_w2',
              date: todayYmd,
              timestamp: nowMs - 7200000,
              program: 'Çekiş + Kardiyo',
              totalVolumeKg: 900,
              totalSetsCompleted: 4,
              totalRepsCompleted: 30,
              exercises: [
                Object.assign({}, exRow, {
                  sets: [
                    { setNo: 1, weight: 30, reps: 10, completed: true, volume: 300 },
                    { setNo: 2, weight: 30, reps: 10, completed: true, volume: 300 },
                    { setNo: 3, weight: 30, reps: 10, completed: true, volume: 300 }
                  ]
                }),
                Object.assign({}, exRun, {
                  sets: [{ setNo: 1, weight: 0, reps: 25, completed: true, volume: 0 }]
                })
              ]
            }
          ];
          localStorage.setItem('celik_kodu_history_' + uid, JSON.stringify(logsBefore));

          const mkBloatedDay = (id, title, ex) => ({
            id,
            title,
            type: 'custom_generated',
            desc: '1 Hareket • 35 Dk',
            rest: false,
            customWorkout: { id, title, duration: 35, exercises: [Object.assign({}, ex, { targetSets: 3, targetReps: '8-12' })] },
            exercises: [Object.assign({}, ex, { targetSets: 3, targetReps: '8-12' })],
            extraCardioSessions: [{ id: 'ec_1', name: 'Tempo Koşusu', durationMin: 20 }],
            updatedAt: nowMs - 7200000
          });
          const schedBefore = {};
          schedBefore[todayYmd] = mkBloatedDay('d_t', 'Bugün Planı', exBench);
          schedBefore[yesterdayYmd] = mkBloatedDay('d_y', 'Dün Planı', exRow);
          schedBefore[old14Ymd] = mkBloatedDay('d_old', 'Eski Plan', exBench);
          localStorage.setItem('celik_kodu_date_schedule_' + uid, JSON.stringify(schedBefore));

          const captureAnalyticsSnapshot = () => {
            const curLogs = getUserLogsById(uid);
            const totalVol = Math.round(curLogs.reduce((acc, l) => acc + (Number(l.totalVolumeKg) || 0), 0));
            const doneM = calculateWeeklyMuscleSufficiency('week_done', 0);
            const projM = calculateWeeklyMuscleSufficiency('week_projected', 0);
            const schedM = calculateWeeklyMuscleSufficiency('schedule_full', 0);
            const scores = calculateWeeklyFitnessAndCardioScores(0);
            const compSummary = (doneM.muscles || []).map(m => {
              const cm = computeMuscleCompartmentMap(m, 'week_done') || {};
              return {
                id: m.id,
                effDone: m.effectiveDone,
                effProj: ((projM.muscles || []).find(x => x.id === m.id) || {}).effectiveTotal || 0,
                schedTotal: ((schedM.muscles || []).find(x => x.id === m.id) || {}).effectiveTotal || 0,
                subs: Object.keys(cm).sort().map(k => ({ k, done: cm[k].done || 0, plan: cm[k].plan || 0 }))
              };
            });
            return {
              count: curLogs.length,
              totalVol,
              fitnessScore: scores.fitness ? scores.fitness.totalScore : 0,
              cardioScore: scores.cardio ? scores.cardio.totalScore : 0,
              compSummary
            };
          };

          const beforeSnap = captureAnalyticsSnapshot();

          // Aşama 3 + Aşama 5: Tam v2 taşıma ve takvim sadeleştirmesi uygula
          const plan = buildLegacyToSubcollectionMigrationPlan(uid, { nowMs });
          const commitOk = commitSubcollectionMigrationSuccess(uid, plan);

          // v2 bulut zarfından geri çekilse bile (applyIncrementalWorkoutItemsFromCloud + applyIncrementalCalendarDaysFromCloud) veri aynı kalmalı
          localStorage.setItem('celik_kodu_history_' + uid, JSON.stringify([]));
          localStorage.setItem('celik_kodu_date_schedule_' + uid, JSON.stringify({}));
          applyIncrementalWorkoutItemsFromCloud(uid, plan.workoutItems.map(i => ({ id: i.docId, data: i.payload })));
          applyIncrementalCalendarDaysFromCloud(uid, plan.calendarDayItems.map(d => ({ id: d.dateStr, data: d.payload })));

          const afterSnap = captureAnalyticsSnapshot();
          const parityOk = Boolean(
            commitOk &&
            beforeSnap.totalVol === 2100 &&
            beforeSnap.fitnessScore > 0 &&
            beforeSnap.cardioScore > 0 &&
            beforeSnap.count === afterSnap.count &&
            beforeSnap.totalVol === afterSnap.totalVol &&
            beforeSnap.fitnessScore === afterSnap.fitnessScore &&
            beforeSnap.cardioScore === afterSnap.cardioScore &&
            JSON.stringify(beforeSnap.compSummary) === JSON.stringify(afterSnap.compSummary)
          );

          // 14 günlük eski gün özetlenmiş olmalı ama primarySubKeys + extraCardioSessions korunmalı; bugün tam kopya tekil olmalı
          const afterSched = JSON.parse(localStorage.getItem('celik_kodu_date_schedule_' + uid) || '{}');
          const oldEntry = afterSched[old14Ymd] || {};
          const todayEntry = afterSched[todayYmd] || {};
          const scheduleCompactionOk = Boolean(
            !oldEntry.customWorkout &&
            !oldEntry.exercises &&
            Array.isArray(oldEntry.primarySubKeys) &&
            oldEntry.primarySubKeys.length > 0 &&
            Array.isArray(oldEntry.extraCardioSessions) &&
            oldEntry.extraCardioSessions.length === 1 &&
            todayEntry.customWorkout &&
            !todayEntry.exercises
          );

          // Eski tekil geçmiş yedeğini güvenli biçimde boşalt ve aktif veri paritesini koru
          purgeLegacyMonolithBackupForUser(uid);
          const afterPurgeSnap = captureAnalyticsSnapshot();
          const legacyDateschedCleared = localStorage.getItem('celik_kodu_v2_legacy_datesched_backup_' + uid) === null;
          const backupMetaAfterPurge = JSON.parse(localStorage.getItem('celik_kodu_v2_legacy_backup_meta_' + uid) || '{}');
          const purgeParityOk = Boolean(
            getUserLogsById(uid).length === 2 &&
            legacyDateschedCleared &&
            backupMetaAfterPurge.legacyParentWorkoutDocPreserved === false &&
            JSON.stringify(beforeSnap) === JSON.stringify(afterPurgeSnap)
          );

          // Bulut Alt Şefi doğrulaması
          const subApi = window.CelikLiaisonSubChiefs;
          const prevStats = subApi.getCloudSubChiefStats();
          subApi.noteCloudSubChiefEvent('read', 'workout_logs/items', 'Artımlı zarf çekimi', 2);
          subApi.noteCloudSubChiefEvent('write', 'workout_logs/items', 'p6_w1', 1);
          subApi.noteCloudSubChiefEvent('saved_write', 'user_state', 'Canlı set yazımı ertelendi', 3);
          subApi.noteCloudSubChiefEvent('saved_read', 'user_roles', '10dk önbellek', 1);
          const nextStats = subApi.getCloudSubChiefStats();

          // Key-order & updatedAt determinism + tombstone/orphan envelope count guard
          const sigObjA = {
            id: 'log_keyorder_1',
            date: todayYmd,
            program: 'Test',
            healthSummary: { calories: 250, heartrateAvg: 128, heartrateMax: 155 },
            exercises: [{ id: 'db_bench_press', name: 'Dambıl Bench Press', sets: [{ setNo: 1, weight: 20, reps: 10 }] }]
          };
          const sigObjB = {
            exercises: [{ sets: [{ reps: 10, weight: 20, setNo: 1 }], name: 'Dambıl Bench Press', id: 'db_bench_press' }],
            healthSummary: { heartrateMax: 155, heartrateAvg: 128, calories: 250 },
            program: 'Test',
            date: todayYmd,
            id: 'log_keyorder_1'
          };
          const workoutKeyOrderOk =
            computeCanonicalWorkoutLogSig(sigObjA) !== '' &&
            computeCanonicalWorkoutLogSig(sigObjA) === computeCanonicalWorkoutLogSig(sigObjB);

          const daySigA = computeCanonicalCalendarDaySig({
            date: todayYmd,
            title: 'Bugün Planı',
            type: 'custom_generated',
            rest: false,
            updatedAt: nowMs - 5000,
            customWorkout: { id: 'd_t', title: 'Bugün Planı', exercises: [{ id: 'db_bench_press', targetSets: 3 }] }
          }, todayYmd);
          const daySigB = computeCanonicalCalendarDaySig({
            customWorkout: { exercises: [{ targetSets: 3, id: 'db_bench_press' }], title: 'Bugün Planı', id: 'd_t' },
            rest: false,
            type: 'custom_generated',
            title: 'Bugün Planı',
            updatedAt: nowMs + 90000
          }, todayYmd);
          const daySigDeterminismOk = daySigA !== '' && daySigA === daySigB;

          const curWSigs = JSON.parse(localStorage.getItem('celik_kodu_cloud_item_sigs_workout_' + uid) || '{}');
          curWSigs['deleted_tombstone_1'] = '__DELETED__';
          curWSigs['orphan_ghost_1'] = '{"id":"orphan_ghost_1"}';
          localStorage.setItem('celik_kodu_cloud_item_sigs_workout_' + uid, JSON.stringify(curWSigs));

          const health = subApi.inspectCloudHealthSnapshot(uid);
          const reportText = subApi.buildCloudSubChiefDiagnosticReport(uid);
          const activeEnvelopeCountOk = health.v2WorkoutSigsCount === health.workoutCount;

          let cardRenderedOk = false;
          if (typeof CelikAdminPortal !== 'undefined' && typeof CelikAdminPortal.mountAdminPortalDOM === 'function') {
            localStorage.setItem('celik_kodu_session', JSON.stringify({ userId: 'usr_admin', username: 'admin', role: 'admin', authVerified: true }));
            window._celikVerifiedAdminClaim = true;
            CelikAdminPortal.mountAdminPortalDOM();
            if (typeof renderAdminSystemTelemetry === 'function') {
              renderAdminSystemTelemetry();
              const cardEl = document.getElementById('adminCloudSubChiefCard');
              const html = cardEl ? cardEl.innerHTML : '';
              cardRenderedOk = Boolean(
                html.includes('Bulut Alt Şefi Canlı Karnesi') &&
                html.includes('Oturum Trafiği') &&
                html.includes('1 MB Paket Sağlığı') &&
                !/telemetri/i.test(html)
              );
            }
          }

          const cloudSubChiefOk = Boolean(
            workoutKeyOrderOk &&
            daySigDeterminismOk &&
            activeEnvelopeCountOk &&
            nextStats.readsCount >= prevStats.readsCount + 2 &&
            nextStats.writesCount >= prevStats.writesCount + 1 &&
            nextStats.savedWritesCount >= prevStats.savedWritesCount + 3 &&
            nextStats.savedReadsCount >= prevStats.savedReadsCount + 1 &&
            health.v2Migrated === true &&
            health.v2LegacyPurged === true &&
            health.legacyMonolithBytes === 0 &&
            health.legacyMonolithWorkoutPct === 0 &&
            health.v2WorkoutSigsCount >= 2 &&
            health.v2CalendarDaySigsCount >= 3 &&
            health.parentStateLimitPct < 20 &&
            health.maxSingleWorkoutLimitPct < 5 &&
            typeof reportText === 'string' &&
            reportText.includes('CELIK KODU BULUT ALT SEFI DIAGNOSTIK RAPORU') &&
            reportText.includes('Eski Tekil Gecmis Toplami=0.0 KB (%0)') &&
            typeof copyCloudSubChiefReportToClipboard === 'function' &&
            cardRenderedOk
          );

          clearKeys();
          return { parityOk, scheduleCompactionOk, purgeParityOk, workoutKeyOrderOk, daySigDeterminismOk, activeEnvelopeCountOk, cloudSubChiefOk };
        })()`, ctx);

        const ok = Object.values(res).every(Boolean);
        return { ok, actual: JSON.stringify(res) };
      }
    },
    {
      id: 'T68',
      owner: 'profile-guard',
      title: 'Yerel file:// Snapshot Köprüsü, IS_LOCAL_DEV Bulut Kullanıcı Adı Çözümlemesi & Referer Blokaj Uyarısı',
      expected: 'file:// üzerinde ./data/local-cloud-snapshot.js script köprüsü mevcut, handleAuthLogin/sendForgotResetStage1 usernames ve user_profiles okumalarında !IS_LOCAL_DEV engeli yok, auth/requests-from-referer-null-are-blocked. yakalanıyor ve backfillUsernameMappingsForAuthUser tanımlı',
      run: () => {
        const profileCode = fs.readFileSync(path.join(ROOT, 'js', 'chiefs', 'profile-chief.js'), 'utf8');
        const gitignoreText = fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8');

        const loginStart = profileCode.indexOf('async function handleAuthLogin(e)');
        const loginEnd = profileCode.indexOf('function handleAuthLogout()', loginStart);
        const loginBody = (loginStart >= 0 && loginEnd > loginStart) ? profileCode.slice(loginStart, loginEnd) : '';

        const forgotStart = profileCode.indexOf('async function sendForgotResetStage1(');
        const forgotNextAsync = profileCode.indexOf('\n        async function ', forgotStart + 30);
        const forgotNextSync = profileCode.indexOf('\n        function ', forgotStart + 30);
        const forgotEnd = [forgotNextAsync, forgotNextSync].filter(i => i > forgotStart).sort((a, b) => a - b)[0] || (forgotStart + 6000);
        const forgotBody = forgotStart >= 0 ? profileCode.slice(forgotStart, forgotEnd) : '';

        const hasLocalScriptBridge =
          profileCode.includes('loadLocalDevSnapshotPayload') &&
          profileCode.includes('./data/local-cloud-snapshot.js') &&
          profileCode.includes('__CELIK_LOCAL_SNAPSHOT__') &&
          gitignoreText.includes('data/local-cloud-snapshot.js');

        const hasPreLoginHydration = loginBody.includes('hydrateLocalSnapshotIfDev');
        const loginUnameMatch = loginBody.match(/if\s*\(([^\n]+fbDb[^\n]*)\)\s*\{\s*\n\s*const unameDocKey/);
        const loginProfMatch = loginBody.match(/if\s*\(([^\n]+fbDb[^\n]*)\)\s*\{\s*\n\s*try\s*\{\s*\n[\s\S]{0,220}user_profiles/);
        const forgotUnameMatch = forgotBody.match(/if\s*\(([^\n]+fbDb[^\n]*)\)\s*\{\s*\n\s*const unameKey/);

        const noLocalDevGateOnLoginUname = Boolean(loginUnameMatch && !loginUnameMatch[1].includes('IS_LOCAL_DEV'));
        const noLocalDevGateOnLoginProf = Boolean(loginProfMatch && !loginProfMatch[1].includes('IS_LOCAL_DEV'));
        const noLocalDevGateOnForgotUname = Boolean(forgotUnameMatch && !forgotUnameMatch[1].includes('IS_LOCAL_DEV'));
        const hasRefererBlockHandling =
          loginBody.includes('auth/requests-from-referer-null-are-blocked.') &&
          loginBody.includes('fbRefererBlocked');
        const hasUsernameBackfill =
          profileCode.includes('function backfillUsernameMappingsForAuthUser') ||
          profileCode.includes('async function backfillUsernameMappingsForAuthUser');
        const backfillCalledInLogin = loginBody.includes('backfillUsernameMappingsForAuthUser(');

        const checks = {
          hasLocalScriptBridge,
          hasPreLoginHydration,
          noLocalDevGateOnLoginUname,
          noLocalDevGateOnLoginProf,
          noLocalDevGateOnForgotUname,
          hasRefererBlockHandling,
          hasUsernameBackfill,
          backfillCalledInLogin
        };
        const ok = Object.values(checks).every(Boolean);
        return { ok, actual: JSON.stringify(checks) };
      }
    },
    {
      id: 'T69',
      owner: 'garmin-tredict-guard',
      title: 'ÜRET Sekmesi Hızlı Kardiyo (Yürüyüş/Koşu/Kürek) & Süresiz Açık Program + Tam Saat Verisi',
      expected: 'ÜRET sekmesinde Hızlı Kardiyo şeridi+modal çalışır, mevcut ağırlık programı korunarak 3 branş (cond_walking/cond_running/cond_indoor_row) openDuration=true eklenir ve durationType=open (duration/distance=undefined) gider; bitimde tüm saat verileri alınır',
      run: () => {
        ctx.__seedState();
        const genHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
        const res = vm.runInContext(`(() => {
          const uid = 'usr_exam';
          localStorage.setItem('celik_garmin_enabled_' + uid, 'true');
          const gt = window.GarminTredictChief;

          // 0. ÜRET sekmesinde Hızlı Kardiyo pop-up akışı ve mevcut kuvvet antrenmanını koruma testi
          const nowDt = new Date();
          const todayIdx = nowDt.getDay();
          const todayYMD = toLocalYmdString(nowDt);
          const schedBefore = getWeeklySchedule();
          schedBefore[todayIdx] = {
            id: 'str_keep_t69',
            title: 'Göğüs & Sırt Güç',
            type: 'custom_saved',
            rest: false,
            customWorkout: {
              id: 'str_keep_t69',
              title: 'Göğüs & Sırt Güç',
              exercises: [{ id: 'db_bench_press', name: 'Dambıl Bench Press', targetSets: 3, targetReps: '8-12' }]
            }
          };
          saveWeeklySchedule(schedBefore);
          if (typeof saveDateScheduleOverride === 'function') saveDateScheduleOverride(todayYMD, schedBefore[todayIdx]);

          openGeneratorQuickCardioModal('cond_running', todayYMD);
          const modalOpenOk = Boolean(document.getElementById('generatorQuickCardioModal')?.classList.contains('active'));
          selectGeneratorQuickCardioType('cond_indoor_row');
          const rowTitleVal = document.getElementById('genQuickCardioTitleInput')?.value || '';
          document.getElementById('genQuickCardioTitleInput').value = 'Akşam Kürek Seansı';
          submitGeneratorQuickCardio(false);

          const todayPlanAfter = (typeof getPlanForDate === 'function') ? getPlanForDate(nowDt) : getWeeklySchedule()[todayIdx];
          const strengthPreserved = Boolean(todayPlanAfter && !todayPlanAfter.rest && todayPlanAfter.customWorkout?.exercises?.some(e => e.id === 'db_bench_press'));
          const addedCardio = (todayPlanAfter?.extraCardioSessions || []).find(c => c && c.id === 'cond_indoor_row');
          const cardioAddedOpen = Boolean(addedCardio && addedCardio.openDuration === true && addedCardio.durationMin === 0 && addedCardio.name === 'Akşam Kürek Seansı');

          // 1. Üç kardiyo branşı (Yürüyüş, Koşu, Kürek) da saate süresiz açık program olarak hazırlanmalı
          const cardioPlan = gt.buildTredictPlanPayload(
            'Üçlü Açık Kardiyo',
            [],
            [{
              dayNumber: 1,
              calendarDate: '2026-11-29',
              dateKey: 'date_2026-11-29',
              title: 'Üçlü Açık Kardiyo',
              exercises: [],
              extraCardioSessions: [
                { id: 'cond_walking', name: 'Sabah Tempolu Yürüyüş', openDuration: true, durationMin: 0, distanceMeters: 0 },
                { id: 'cond_running', name: 'Akşam Koşusu', openDuration: true, durationMin: 0, distanceMeters: 0 },
                { id: 'cond_indoor_row', name: 'Kürek Çekme', openDuration: true, durationMin: 0, distanceMeters: 0 }
              ]
            }],
            '2026-11-29'
          );
          const steps3 = (cardioPlan?.planTrainings || []).map(pt => ({
            sub: pt?.structuredWorkout?.subSportType,
            step: pt?.structuredWorkout?.steps?.[0]
          }));
          const allThreeOpen = steps3.length === 3 && steps3.every(x => x.step?.durationType === 'open' && x.step?.duration === undefined && x.step?.distance === undefined);
          const icuWalk = gt.buildIntervalsWorkoutEvent('2026-11-29', 'Sabah Tempolu Yürüyüş', [], [{ id: 'cond_walking', name: 'Tempolu Yürüyüş', openDuration: true, durationMin: 0 }]);
          const icuRun = gt.buildIntervalsWorkoutEvent('2026-11-29', 'Akşam Koşusu', [], [{ id: 'cond_running', name: 'Koşu', openDuration: true, durationMin: 0 }]);
          const icuRow = gt.buildIntervalsWorkoutEvent('2026-11-29', 'Kürek', [], [{ id: 'cond_indoor_row', name: 'Kürek', openDuration: true, durationMin: 0 }]);
          const icuAllOpen = [icuWalk, icuRun, icuRow].every(ev => ev && String(ev.description || '').includes('Press lap') && !/\d+s\s+70%/.test(String(ev.description || '')));

          // 2. Yürüyüş bittiğinde saatten gelen tüm veriler geçmişe ve detay modalına işlenmeli
          const completedWalkAct = {
            id: 'tmd_walk_full_nov29',
            date: '2026-11-29T08:15:00.000Z',
            title: 'Yürüyüş',
            plannedTitle: '29 Kas • Sabah Tempolu Yürüyüş',
            sportType: 'walking',
            subSportType: 'walking',
            summary: {
              duration: 2145,
              durationTotal: 2210,
              durationPaused: 65,
              distance: 3420,
              calories: 248,
              heartrate: 118,
              heartrateMax: 142,
              heartrateMin: 91,
              pace: 627,
              paceMax: 540,
              speed: 1.59,
              speedMax: 1.85,
              cadence: 116,
              cadenceMax: 128,
              steps: 4147,
              strideLength: 0.82,
              ascent: 48,
              descent: 44,
              power: 165,
              respirationRate: 24,
              temperature: 17.5,
              trainingLoad: 42,
              trainingEffectAerobic: 2.8,
              trainingEffectAnaerobic: 0.4
            },
            rounds: []
          };
          localStorage.setItem('celik_garmin_telemetry_v2_' + uid, JSON.stringify([completedWalkAct]));
          gt.handoffCompletedActivitiesToTabChiefs();

          const logs = getWorkoutLogs();
          const walkLog = logs.find(l => l && l.garminActivityId === 'tmd_walk_full_nov29');
          const hs = walkLog?.healthSummary || {};
          const ht = walkLog?.exercises?.[0]?.healthTelemetry || {};

          openWorkoutDetailsModal(walkLog.id);
          const statsHtml = String(document.getElementById('workoutDetailsStats')?.innerHTML || '');
          const cardHtml = String(document.getElementById('workoutDetailsActiveCard')?.innerHTML || '');
          closeWorkoutDetailsModal();

          // 3. Kardiyo X ile silindiğinde 0 artık garantisi (bu hafta, gelecek hafta şablonu, boş dinlenme zarfı, saat manifestosu & imza)
          localStorage.setItem('celik_garmin_last_pushed_sig_v281_' + uid, 'sig_cardio_test');
          gt.buildStandaloneCardioStructuredWorkout({ id: 'cond_indoor_row', name: 'Akşam Kürek Seansı', openDuration: true }, todayYMD);
          removeExtraCardioSessionFromDay(todayIdx, 'cond_indoor_row', todayYMD);
          const todayAfterDelete = (typeof getPlanForDate === 'function') ? getPlanForDate(nowDt) : getWeeklySchedule()[todayIdx];
          const deletePreservedStrengthOnly = Boolean(
            todayAfterDelete &&
            !todayAfterDelete.rest &&
            todayAfterDelete.customWorkout?.exercises?.some(e => e.id === 'db_bench_press') &&
            (!Array.isArray(todayAfterDelete.extraCardioSessions) || todayAfterDelete.extraCardioSessions.length === 0)
          );
          const manifestsAfterTodayDel = JSON.parse(localStorage.getItem('celik_garmin_sent_manifests_v1_' + uid) || '{}');
          const sigClearedOnDelete = localStorage.getItem('celik_garmin_last_pushed_sig_v281_' + uid) === null;

          const nextWkDt = new Date(nowDt.getFullYear(), nowDt.getMonth(), nowDt.getDate() + 7, 12, 0, 0);
          const nextWkIdx = nextWkDt.getDay();
          const nextWkYMD = toLocalYmdString(nextWkDt);
          const nextSchedSeed = getNextWeeklySchedule();
          nextSchedSeed[nextWkIdx] = { id: 'rest', title: 'Dinlenme', type: 'rest', rest: true };
          saveNextWeeklySchedule(nextSchedSeed);
          addExerciseToDaySchedule(nextWkIdx, 'cond_walking', 1, 'Program (Süresiz)', { openDuration: true, customTitle: 'Gelecek Hafta Yürüyüş' }, nextWkYMD);
          gt.buildStandaloneCardioStructuredWorkout({ id: 'cond_walking', name: 'Gelecek Hafta Yürüyüş', openDuration: true }, nextWkYMD);
          localStorage.setItem('celik_garmin_last_pushed_sig_v281_' + uid, 'sig_next_walk');
          removeExtraCardioSessionFromDay(nextWkIdx, 'cond_walking', nextWkYMD);
          const nextSchedAfter = getNextWeeklySchedule();
          const dateSchedAfter = getDateScheduleOverrides();
          const manifestsAfterNextDel = JSON.parse(localStorage.getItem('celik_garmin_sent_manifests_v1_' + uid) || '{}');
          const nextWeekZeroResidueOk = Boolean(
            (!Array.isArray(nextSchedAfter?.[nextWkIdx]?.extraCardioSessions) || nextSchedAfter[nextWkIdx].extraCardioSessions.length === 0) &&
            dateSchedAfter[nextWkYMD] === undefined &&
            !manifestsAfterTodayDel['cardio_date_' + todayYMD + '_cond_indoor_row'] &&
            !manifestsAfterNextDel['cardio_date_' + nextWkYMD + '_cond_walking'] &&
            !manifestsAfterNextDel['walk_date_' + nextWkYMD] &&
            localStorage.getItem('celik_garmin_last_pushed_sig_v281_' + uid) === null
          );
          const movePanelHtml = typeof buildSchedModalMoveDayPanelHtml === 'function'
            ? buildSchedModalMoveDayPanelHtml(todayIdx, todayYMD, 0)
            : '';
          const movePanelNoFutureToggle = Boolean(movePanelHtml) && !movePanelHtml.includes('switchSchedMoveWeekOffset') && !movePanelHtml.includes('Gelecek Hafta');

          return {
            modalOpenOk,
            rowTitleValOk: rowTitleVal === 'Kürek Programı',
            strengthPreserved,
            cardioAddedOpen,
            allThreeOpen,
            subSportsOk: steps3[0]?.sub === 'walking' && steps3[1]?.sub === 'treadmill' && steps3[2]?.sub === 'indoor_rowing',
            icuTypesOk: icuWalk?.type === 'Walk' && icuRun?.type === 'Run' && icuRow?.type === 'Rowing' && icuAllOpen,
            resolvedTitleOk: Boolean(walkLog && walkLog.program === 'Sabah Tempolu Yürüyüş'),
            durSecOk: walkLog?.durationSecs === 2210 && hs.durationSec === 2145,
            metricsOk: hs.distanceMeters === 3420 && hs.heartrateAvg === 118 && hs.heartrateMax === 142 && hs.heartrateMin === 91 && hs.calories === 248 && hs.paceSecPerKm === 627 && hs.speedKmh === 5.7 && hs.cadence === 116 && hs.steps === 4147 && hs.strideLengthMeters === 0.82 && hs.ascentMeters === 48 && hs.descentMeters === 44 && hs.powerWatts === 165 && hs.respirationRate === 24 && hs.trainingEffectAerobic === 2.8,
            telemetryMatchOk: ht.steps === 4147 && ht.distanceMeters === 3420 && ht.cadenceSpm === 116,
            modalRenderedAll: statsHtml.includes('3.42 km') && cardHtml.includes('4.147 adım') && cardHtml.includes('10:27 /km') && cardHtml.includes('5.7 km/s') && cardHtml.includes('+48 m çıkış'),
            deletePreservedStrengthOnly,
            sigClearedOnDelete,
            nextWeekZeroResidueOk,
            movePanelNoFutureToggle
          };
        })()`, ctx);
        const stripInHtml = genHtml.includes('id="genQuickCardioStrip"') &&
          genHtml.includes("openGeneratorQuickCardioModal('cond_walking')") &&
          genHtml.includes("openGeneratorQuickCardioModal('cond_running')") &&
          genHtml.includes("openGeneratorQuickCardioModal('cond_indoor_row')");
        const ok = stripInHtml && Object.values(res).every(Boolean);
        return { ok, actual: JSON.stringify({ stripInHtml, ...res }) };
      }
    },
    {
      id: 'T70',
      owner: 'profile-guard',
      title: 'Yeni Kullanıcı Sıfır Uydurma Telemetri, Gerçek Nabız Şartı & Çapraz Kullanıcı İzolasyonu',
      expected: '0 geçmişli yeni kullanıcıda bbRatio/funcRatio/avgRpe=null, saatsiz kondisyonda hasRealHr=false (1.0x), kullanıcı geçişinde eski Gemini anahtarı ve program taslağı sızmaz',
      run: () => {
        ctx.__seedState({ history: [], scale: [], measurements: [] });
        const res = vm.runInContext(`(() => {
          // 1. Sıfır geçmişli yeni kullanıcıda Telemetri asla sahte %82/%18/8.0 üretmemeli + renderInlineReadinessSummary null-safe olmalı
          const tel = getAiDoctrineTelemetry();
          let renderNullSafeOk = true;
          try { renderInlineReadinessSummary(tel); } catch (e) { renderNullSafeOk = false; }
          const noFakeTelemetry = (
            renderNullSafeOk &&
            tel.hasExerciseHistory === false &&
            tel.bbRatio === null &&
            tel.funcRatio === null &&
            tel.hasRpeHistory === false &&
            tel.avgRpe === null &&
            tel.totalLogsCount === 0
          );

          // 2. Saatsiz kullanıcı kondisyon yaptığında sahte 128/148 bpm üretilmemeli
          const uidA = 'usr_exam';
          const todayIso = toIsoDateKeyLocal(new Date());
          localStorage.setItem('celik_kodu_history_' + uidA, JSON.stringify([{
            id: 'log_nohr',
            date: todayIso,
            dateFormatted: todayIso,
            exercises: [{ id: 'bw_burpee', name: 'Burpee', category: 'conditioning', completedSetsCount: 3, sets: [{ setNo: 1, weight: 0, reps: 10, completed: true }] }]
          }]));
          const scNoHr = calculateWeeklyFitnessAndCardioScores(0);
          const cs0 = scNoHr.cardio.cardioSessionsList[0] || null;
          const noFakeHrOk = Boolean(
            cs0 &&
            cs0.hasRealHr === false &&
            cs0.avgHr === null &&
            cs0.maxHr === null &&
            cs0.multiplier === 1.0 &&
            String(cs0.zoneLabel || '').includes('Nabız verisi yok')
          );

          // 3. Kullanıcı A -> Kullanıcı B geçişinde Gemini anahtarı, bekleyen haftalık plan ve üretilen program sızmamalı
          setGeminiApiKey('AIza_SECRET_USER_A_KEY');
          localStorage.setItem('celik_kodu_last_generated_workout', JSON.stringify({ id: 'w_a', title: 'User A Program', exercises: [{ id: 'db_bench_press' }] }));
          window.currentGeneratedWorkout = { id: 'w_a', title: 'User A Program', exercises: [{ id: 'db_bench_press' }] };
          window.pendingAiWeeklyPlan = { days: [{ dayIdx: 1, label: 'A Plan' }] };

          const uidB = 'usr_brand_new_b';
          const users = getAuthUsers().filter(u => u && u.id !== uidB);
          users.push({ id: uidB, username: 'newb', role: 'athlete', status: 'approved', name: 'Yeni Sporcu B', weights: {} });
          localStorage.setItem('celik_kodu_auth_users', JSON.stringify(users));
          setSession({ userId: uidB, username: 'newb', role: 'athlete', name: 'Yeni Sporcu B', authVerified: true, passwordPolicyVerified: true, loginAt: Date.now() });

          const leakedKey = getGeminiApiKey();
          const leakedWorkout = typeof readActiveLastGeneratedWorkout === 'function' ? readActiveLastGeneratedWorkout(uidB) : null;
          const isolationOk = (
            leakedKey === '' &&
            leakedWorkout === null &&
            window.currentGeneratedWorkout === null &&
            window.pendingAiWeeklyPlan === null
          );

          return { noFakeTelemetry, noFakeHrOk, isolationOk };
        })()`, ctx);
        const ok = Boolean(res && res.noFakeTelemetry && res.noFakeHrOk && res.isolationOk);
        return { ok, actual: JSON.stringify(res) };
      }
    },
    {
      id: 'T71',
      owner: 'generator-guard',
      title: '161 Hareket Biyomekanik Süre Motoru, Düzenlenebilir Süre Modali, Süresiz Mod & Aşırı Yoğunluk Koruması',
      expected: '16 kullanıcı ayarı+3 açık kardiyo hariç tutma tam, override kalıcı/sıfırlanır, 20<30<45<60 dk artan hareket/süre, >=65 dk overload uyarısı ve sonraki seansa +8s uzamış koruma',
      run: () => {
        ctx.__seedState();
        const indexHtml = fs.readFileSync(INDEX_PATH, 'utf8');
        const htmlHasEditorAndUnlimited = indexHtml.includes('id="exerciseTimingEditorModal"') &&
          indexHtml.includes('id="btnOpenExerciseTimingModal"') &&
          indexHtml.includes('data-dur="unlimited"');

        const res = vm.runInContext(`(() => {
          const expectedTotals = {
            db_bench_press: 52, db_incline_press: 52, db_floor_press: 52,
            db_overhead_press: 52, db_standing_overhead_press: 52,
            db_russian_twist: 40, db_snatch: 80, kb_swing: 42,
            kb_clean: 79, kb_half_snatch: 94, kb_gorilla_row: 53,
            kb_turkish_getup: 370, kb_halo: 78
          };
          const editsOk = Object.entries(expectedTotals).every(([id, exp]) => getExerciseBiomechTimingProfile(id).oneSetTotalSec === exp);
          const cardioExcludedOk = ['cond_indoor_row', 'cond_walking', 'cond_running'].every(id => getExerciseBiomechTimingProfile(id).excludedFromDurationCalc === true);

          setUserExerciseTimingOverride('db_bench_press', { repSec: 4, defaultReps: 10, setupSec: 8 });
          const ovSec = getExerciseBiomechTimingProfile('db_bench_press').oneSetTotalSec;
          resetUserExerciseTimingOverrides('db_bench_press');
          const restSec = getExerciseBiomechTimingProfile('db_bench_press').oneSetTotalSec;
          const overrideOk = ovSec === 48 && restSec === 52;

          selectedEquipments = ['dumbbell', 'bench', 'kettlebell', 'bodyweight'];
          selectedSplits = ['full_body'];
          selectedSplit = 'full_body';
          const durEl = document.getElementById('paramDuration');
          const styleEl = document.getElementById('paramStyle');
          const prevDur = durEl ? durEl.value : '45';
          const prevStyle = styleEl ? styleEl.value : 'superset';

          const counts = {};
          const mins = {};
          let straightUnl = null;
          try {
            if (styleEl) styleEl.value = 'superset';
            ['20', '30', '45', '60'].forEach(d => {
              if (durEl) durEl.value = d;
              localStorage.removeItem('celik_recent_generated_ids_usr_exam');
              handleGenerateWorkout('bb_hybrid', '');
              counts[d] = currentGeneratedWorkout.exercises.length;
              mins[d] = currentGeneratedWorkout.estimatedDurationMin;
            });

            if (styleEl) styleEl.value = 'straight';
            if (durEl) durEl.value = 'unlimited';
            localStorage.removeItem('celik_recent_generated_ids_usr_exam');
            handleGenerateWorkout('bb_hybrid', '');
            straightUnl = {
              cnt: currentGeneratedWorkout.exercises.length,
              estMin: currentGeneratedWorkout.estimatedDurationMin,
              overload: Boolean(currentGeneratedWorkout.isHighIntensityOverload),
              hasWarn: Boolean(currentGeneratedWorkout.highIntensityWarning)
            };
          } finally {
            if (durEl) durEl.value = prevDur;
            if (styleEl) styleEl.value = prevStyle;
            selectedEquipments = [...ALL_EQUIPMENT_KEYS];
          }

          const nowMs = Date.now();
          setWorkoutLogs([{
            id: 't71_ov',
            date: toIsoDateKeyLocal(new Date(nowMs - 40 * 3600 * 1000)),
            timestamp: nowMs - 40 * 3600 * 1000,
            duration: 72,
            isHighIntensityOverload: true,
            totalSetsCompleted: 28,
            exercises: [{
              id: 'db_bench_press',
              name: 'Dambıl Bench Press',
              muscle: 'Göğüs',
              completedSetsCount: 5,
              sets: Array.from({ length: 5 }, (_, i) => ({ setNo: i + 1, weight: 25, reps: 12, completed: true }))
            }]
          }]);
          const wkCtx = getRecentAndScheduledMuscleContext({ referenceTimeMs: nowMs });
          const overloadProtected40h = wkCtx.adjacentPrevDaySubKeys31.has('chest_mid');

          return {
            editsOk,
            cardioExcludedOk,
            overrideOk,
            scalingOk: counts['20'] >= 4 && counts['30'] >= 5 && counts['45'] >= 6 && counts['60'] >= 8 && mins['20'] < mins['30'] && mins['30'] < mins['45'] && mins['45'] < mins['60'],
            unlimitedOverloadOk: Boolean(straightUnl && straightUnl.estMin >= 65 && straightUnl.overload && straightUnl.hasWarn),
            overloadProtected40h
          };
        })()`, ctx);

        const ok = htmlHasEditorAndUnlimited && Object.values(res).every(Boolean);
        return { ok, actual: JSON.stringify({ htmlHasEditorAndUnlimited, ...res }) };
      }
    },
    {
      id: 'T72',
      owner: 'workout-guard',
      title: 'Hata Hafızası Sicili: Canlı Set Düzeni Açıklaması, Fonksiyonel Not, Takvime Ata, Geri Dönüş, Liste Teması, Dinlenme Grafiği & Otomatik Geçiş',
      expected: '8 stil açıklaması benzersiz, fonksiyonel not >=50% fonksiyonel, Liste/Kartta Takvime Ata, ham <button yok, otomatik sonraki harekete geçiş, geri dönüş seansı korur, grafik en yeni 4+sahte Önceki yok',
      run: () => {
        ctx.__seedState({ history: [] });
        const cssCode = fs.readFileSync(path.join(ROOT, 'css', 'style.css'), 'utf8');
        const darkListCssOk = cssCode.includes('#activeWorkoutTab .hevy-exercise-card') &&
          cssCode.includes('#activeWorkoutTab .stitch-list-block-hdr') &&
          cssCode.includes('.wk-dock-assign-btn');

        const res = vm.runInContext(`(() => {
          // 1. 8 stil açıklaması benzersiz ve boş olmayan Türkçe
          const styleEl = document.getElementById('paramStyle');
          const descEl = document.getElementById('paramStyleDesc');
          const styles8 = ['superset', 'complex', 'superset_light', 'superset_intense', 'straight', 'paced_strength', 'paced_hypertrophy', 'paced_conditioning'];
          const descs = new Set();
          styles8.forEach(st => {
            if (styleEl) styleEl.value = st;
            updateSelectedParamLabel();
            if (descEl && descEl.textContent.trim().length > 12) descs.add(descEl.textContent.trim());
          });
          const styleDescsOk = descs.size === 8;

          // 2. Özel Not fonksiyonel fitness algılaması
          const wishRes = parseUserWishConstraints('bu antremanı fonksiyonel fitness ağırlıklı düzenle', EXERCISES_DB, null);
          selectedSplits = ['full_body'];
          selectedSplit = 'full_body';
          selectedEquipments = [...ALL_EQUIPMENT_KEYS];
          if (styleEl) styleEl.value = 'superset';
          localStorage.removeItem('celik_recent_generated_ids_usr_exam');
          handleGenerateWorkout('bb_hybrid', 'bu antremanı fonksiyonel fitness ağırlıklı düzenle');
          const genList = (currentGeneratedWorkout && currentGeneratedWorkout.exercises) || [];
          const funcRatioOk = genList.length >= 4 && (genList.filter(e => isExerciseFunctionalCategory(e)).length / genList.length) >= 0.5;
          const wishFuncOk = wishRes.preferredDoctrine === 'func_hybrid' && funcRatioOk;

          // 3. Liste ve Kart görünümlerinde Takvime Ata + Seansı Başlat
          window.generatedWorkoutViewMode = 'list';
          const listHtml = buildWorkoutCardsCarouselHtml(currentGeneratedWorkout, 'generated');
          window.generatedWorkoutViewMode = 'cards';
          const cardsHtml = buildWorkoutCardsCarouselHtml(currentGeneratedWorkout, 'generated');
          const assignButtonsOk = listHtml.includes('promptAssignGeneratedToAnyDay()') &&
            listHtml.includes('Seansı Başlat') &&
            cardsHtml.includes('promptAssignGeneratedToAnyDay()') &&
            cardsHtml.includes('Seansı Başlat');

          // 4. paced_hypertrophy blockHeader ham <button sızdırmaz
          if (styleEl) styleEl.value = 'paced_hypertrophy';
          handleGenerateWorkout('bb_hybrid', '');
          const pacedW = currentGeneratedWorkout;
          const noRawBtnInData = pacedW.exercises.every(e => !String(e.blockHeader || '').includes('<button'));
          activeWorkoutSession = JSON.parse(JSON.stringify(pacedW));
          activeWorkoutSession.source = 'generated';
          activeWorkoutSetsData = {};
          activeWorkoutViewMode = 'list';
          activeFocusExIndex = 0;
          renderActiveWorkout();
          const listDomHtml = String(document.getElementById('activeWorkoutContainer')?.innerHTML || '');
          const noEscapedBtnInDom = !listDomHtml.includes('&lt;button') && listDomHtml.includes('showPacedRoundInfoModal');

          // 5. Odak modunda son set bitince sonraki harekete otomatik geçiş & geri dönüş seansı korur
          activeWorkoutViewMode = 'focus';
          activeFocusExIndex = 0;
          const ex0 = activeWorkoutSession.exercises[0];
          const ex0Sets = activeWorkoutSetsData[ex0.id] || [];
          ex0Sets.forEach((_, sIdx) => { completeSetAndStartRest(ex0.id, sIdx); });
          dismissDaylightRest();
          const autoAdvancedOk = activeFocusExIndex === 1;

          returnToPreviousScreenFromActiveWorkout();
          const sameRunHtml = buildWorkoutCardsCarouselHtml(pacedW, 'generated');
          const diffW = Object.assign({}, pacedW, { exercises: [{ id: 'db_goblet_squat', name: 'Dambıl Goblet Squat' }] });
          const diffRunHtml = buildWorkoutCardsCarouselHtml(diffW, 'generated');
          const backPreservesSessionOk = Boolean(activeWorkoutSession && activeWorkoutSession.exercises.length > 0 && window.generatedWorkoutNeedsPreview === true && sameRunHtml.includes('Seansa Devam Et') && diffRunHtml.includes('Seansı Başlat'));

          // 6. Grafik en yeni 4 kaydı kronolojik döndürür ve 0 geçmişte sahte Önceki üretmez
          const fakeLogs = [];
          for (let d = 1; d <= 6; d++) {
            const iso = '2026-10-0' + d;
            fakeLogs.push({
              id: 't72_log_' + d,
              date: iso,
              timestamp: new Date(iso + 'T10:00:00Z').getTime(),
              exercises: [{ id: 'bb_bench_press', name: 'Barbell Bench', sets: [{ setNo: 1, weight: 20 + d * 2.5, reps: 8, completed: true }] }]
            });
          }
          setWorkoutLogs(fakeLogs);
          const pts4 = getAdaptiveHistoryDataForExercise('bb_bench_press', 'Barbell Bench', 'reps');
          const newest4ChronoOk = pts4.length === 4 && pts4[0].weight === 27.5 && pts4[3].weight === 35;
          const zeroHistSvg = renderDaylightAdaptiveChartSvg([], 27.5, 6, 'reps', 'Yeni Hareket');
          const noFakePrevOk = !zeroHistSvg.includes('Önceki');

          return {
            styleDescsOk,
            wishFuncOk,
            assignButtonsOk,
            noRawBtnInData,
            noEscapedBtnInDom,
            autoAdvancedOk,
            backPreservesSessionOk,
            newest4ChronoOk,
            noFakePrevOk
          };
        })()`, ctx);

        const ok = darkListCssOk && Object.values(res).every(Boolean);
        return { ok, actual: JSON.stringify({ darkListCssOk, ...res }) };
      }
    },
    {
      id: 'T73',
      owner: 'generator-guard',
      title: 'Hata Hafızası Sicili: Program Sonrası Sol Üst Geri Oku & Evrensel Oran-Ölçekli Özel Not Karışım Motoru',
      expected: 'Liste+Kartta geri oku & sağ üst X birlikte, "2 fonksiyonel fitness 1 izole" 20dk=2+1 & 45dk=4+2 (2:1), "2 sırt 1 kol" 45dk=4+2 (2:1)',
      run: () => {
        ctx.__seedState({ history: [] });
        const res = vm.runInContext(`(() => {
          selectedSplits = ['full_body'];
          selectedSplit = 'full_body';
          selectedEquipments = [...ALL_EQUIPMENT_KEYS];
          const styleEl = document.getElementById('paramStyle');
          const durEl = document.getElementById('paramDuration');
          if (styleEl) styleEl.value = 'superset';

          // 1. 20 dk -> tam 2 fonksiyonel + 1 izole (3 hareket)
          if (durEl) durEl.value = '20';
          localStorage.removeItem('celik_recent_generated_ids_usr_exam');
          handleGenerateWorkout('bb_hybrid', '2 fonksiyonel fitness 1 izole hareket olsun');
          const w20 = (currentGeneratedWorkout && currentGeneratedWorkout.exercises) || [];
          const f20 = w20.filter(e => isExerciseFunctionalCategory(e)).length;
          const i20 = w20.filter(e => !isExerciseFunctionalCategory(e) && e.mechanic === 'isolation').length;
          const mix20Ok = w20.length === 3 && f20 === 2 && i20 === 1;

          // 2. 45 dk -> 2:1 oran korunarak ölçeklenir (4+2 veya 6+3 gibi tam 2:1 paket)
          if (durEl) durEl.value = '45';
          localStorage.removeItem('celik_recent_generated_ids_usr_exam');
          handleGenerateWorkout('bb_hybrid', '2 fonksiyonel fitness 1 izole hareket olsun');
          const w45 = (currentGeneratedWorkout && currentGeneratedWorkout.exercises) || [];
          const f45 = w45.filter(e => isExerciseFunctionalCategory(e)).length;
          const i45 = w45.filter(e => !isExerciseFunctionalCategory(e) && e.mechanic === 'isolation').length;
          const mix45Ok = w45.length >= 6 && f45 >= 4 && i45 >= 2 && f45 === i45 * 2 && (f45 + i45) === w45.length;

          // 3. Evrensel kas oranı: "2 sırt 1 kol" 45 dk -> 2:1 sırt:kol oranı
          localStorage.removeItem('celik_recent_generated_ids_usr_exam');
          handleGenerateWorkout('bb_hybrid', '2 sırt 1 kol');
          const wBackArm = (currentGeneratedWorkout && currentGeneratedWorkout.exercises) || [];
          const backCnt = wBackArm.filter(e => e._wishBucket === 'back').length;
          const armCnt = wBackArm.filter(e => e._wishBucket === 'arms').length;
          const backArmValid = wBackArm.every(e => e._wishBucket === 'back'
            ? getExercisePrimaryMuscleKeys(e).some(k => k.startsWith('back_'))
            : getExercisePrimaryMuscleKeys(e).some(k => k === 'biceps' || k.startsWith('triceps_')));
          const backArmRatioOk = backCnt >= 4 && armCnt >= 2 && backCnt === armCnt * 2 && backArmValid;

          // 4. Program sonrası sol üst geri oku ve sağ üst X birlikte var (Liste + Kart)
          window.generatedWorkoutViewMode = 'list';
          const listHtml = buildWorkoutCardsCarouselHtml(currentGeneratedWorkout, 'generated');
          window.generatedWorkoutViewMode = 'cards';
          const cardsHtml = buildWorkoutCardsCarouselHtml(currentGeneratedWorkout, 'generated');
          const hasBackAndClose = (h) => (h.match(/dismissGeneratedWorkoutView\(\)/g) || []).length >= 2 && h.includes('aria-label="Önceki ekrana dön"') && h.includes('aria-label="Kapat"');
          const backButtonsOk = hasBackAndClose(listHtml) && hasBackAndClose(cardsHtml);

          return { mix20Ok, mix45Ok, backArmRatioOk, backButtonsOk, f20, i20, f45, i45, backCnt, armCnt };
        })()`, ctx);

        const ok = res.mix20Ok && res.mix45Ok && res.backArmRatioOk && res.backButtonsOk;
        return { ok, actual: JSON.stringify(res) };
      }
    },
    {
      id: 'T74',
      owner: 'generator-guard',
      title: 'Hata Hafızası Sicili: Gerçek Yapay Zekâ Program Doğrulama Kapısı & Dürüst Bağlantı Durumu',
      expected: 'sahte/gizli/yasaklı ID elenir, <2 harekette null döner, aiCoachNote veya aiUnavailableNotice + Anahtar Ekle render edilir, Profil rozeti Bağlantı Kapalı <-> Kişisel Yapay Zekâ Aktif olur',
      run: () => {
        ctx.__seedState({ history: [] });
        const res = vm.runInContext(`(() => {
          selectedEquipments = [...ALL_EQUIPMENT_KEYS];
          const validIds = EXERCISES_DB.slice(0, 4).map(e => e.id);
          // 1. Sahte/katalog dışı ID + gizli hareket + yasaklı kelime filtreleme kapısı
          const hiddenId = validIds[1];
          const excludedByWishId = validIds[2];
          toggleExcludeExercise(hiddenId, { silent: true });
          const aiBuilt = buildValidatedAiWorkoutFromSelection({
            title: 'AI Özel Akış',
            coachNote: 'Eklem notunuza göre seçildi.',
            exercises: [
              { id: 'sahte_uydurma_id_999', targetSets: 3, targetReps: '10', restSec: 60 },
              { id: hiddenId, targetSets: 3, targetReps: '10', restSec: 60 },
              { id: excludedByWishId, targetSets: 3, targetReps: '10', restSec: 60 },
              { id: validIds[0], targetSets: 4, targetReps: '8-10', restSec: 75 },
              { id: validIds[3], targetSets: 3, targetReps: '12', restSec: 60 }
            ]
          }, {
            userWish: 'özel akış',
            style: 'superset',
            goal: 'hypertrophy',
            wishParsed: { excludedIds: new Set([excludedByWishId]), excludedKeywords: [], appliedFilters: [] },
            catalog: EXERCISES_DB
          });
          toggleExcludeExercise(hiddenId, { silent: true });

          const builtIds = aiBuilt ? aiBuilt.exercises.map(e => e.id) : [];
          const gateFilteredOk = Boolean(
            aiBuilt &&
            aiBuilt.generationSource === 'gemini_ai' &&
            aiBuilt.aiCoachNote === 'Eklem notunuza göre seçildi.' &&
            builtIds.includes(validIds[0]) &&
            builtIds.includes(validIds[3]) &&
            !builtIds.includes('sahte_uydurma_id_999') &&
            !builtIds.includes(hiddenId) &&
            !builtIds.includes(excludedByWishId) &&
            builtIds.length === 2
          );

          // 2. Yetersiz geçerli hareket kalırsa null döner
          const tooFew = buildValidatedAiWorkoutFromSelection({
            exercises: [{ id: 'yok_1' }, { id: validIds[0] }]
          }, { catalog: EXERCISES_DB });
          const minGateOk = tooFew === null;

          // 3. Şeffaf banner: AI koç notu vs dürüst fallback uyarısı + Anahtar Ekle
          window.currentGeneratedWorkout = aiBuilt;
          currentGeneratedWorkout = aiBuilt;
          renderGeneratedWorkout();
          const outEl = document.getElementById('generatedWorkoutOutput');
          const aiBannerOk = Boolean(outEl && outEl.innerHTML.includes('Eklem notunuza göre seçildi.') && outEl.innerHTML.includes('YAPAY ZEKÂ KOÇ NOTU'));

          const fallbackW = Object.assign({}, aiBuilt, {
            generationSource: 'rule_fallback_no_ai',
            aiCoachNote: '',
            aiUnavailableNotice: 'Yapay zekâ bağlantısı kapalı. Standart kural motoru kullanıldı.'
          });
          window.currentGeneratedWorkout = fallbackW;
          currentGeneratedWorkout = fallbackW;
          renderGeneratedWorkout();
          const fallbackBannerOk = Boolean(outEl && outEl.innerHTML.includes('Yapay zekâ bağlantısı kapalı') && outEl.innerHTML.includes('openProfileAiKeySettings()') && outEl.innerHTML.includes('Anahtar Ekle'));

          // 4. Profil AI durum rozeti dürüstlüğü
          setGeminiApiKey('', false);
          window._centralAiBridgeAvailable = false;
          updateProfileGeminiStatusUI();
          const badge = document.getElementById('profileGeminiStatusBadge');
          const offlineBadgeText = badge ? badge.innerText.trim() : '';
          setGeminiApiKey('AIzaTestKey123456', false);
          updateProfileGeminiStatusUI();
          const keyBadgeText = badge ? badge.innerText.trim() : '';
          setGeminiApiKey('', false);
          window._centralAiBridgeAvailable = null;

          return {
            gateFilteredOk,
            minGateOk,
            aiBannerOk,
            fallbackBannerOk,
            offlineBadgeOk: offlineBadgeText === 'Bağlantı Kapalı',
            keyBadgeOk: keyBadgeText === 'Kişisel Yapay Zekâ Aktif',
            offlineBadgeText,
            keyBadgeText
          };
        })()`, ctx);

        const ok = res.gateFilteredOk && res.minGateOk && res.aiBannerOk && res.fallbackBannerOk && res.offlineBadgeOk && res.keyBadgeOk;
        return { ok, actual: JSON.stringify(res) };
      }
    },
    {
      id: 'T75',
      owner: 'generator-guard',
      title: 'Hata Hafızası Sicili: İki Sekmeli Konuşmalı Yapay Zekâ Koçu (0–5 Tur Teyit & Canlı Revize)',
      expected: 'Yapay Zekâ Koçu / Klasik Seçim geçişi çalışır, soru turu max 5 ile sınırlanır ve forceGenerate üretimi zorlar, Koçla Düzenle sohbeti ve programı koruyarak revizyona açar, bağlantısızken dürüst uyarı verir',
      run: () => {
        ctx.__seedState({ history: [] });
        const res = vm.runInContext(`(() => {
          selectedEquipments = [...ALL_EQUIPMENT_KEYS];
          if (typeof resetAiCoachThread === 'function') resetAiCoachThread();

          // 1. Mod geçişi (ai <-> classic) & bağlam senkronu
          setGeneratorUiMode('classic');
          const classicVisible = document.getElementById('genClassicPanel').style.display !== 'none' &&
            document.getElementById('genAiCoachPanel').style.display === 'none';
          setGeneratorUiMode('ai');
          const aiVisible = document.getElementById('genAiCoachPanel').style.display !== 'none' &&
            document.getElementById('genClassicPanel').style.display === 'none';
          setGeneratorDurationQuick('30');
          const durTextOk = document.getElementById('aiCoachDurBtn').textContent.trim() === '30 dk';
          const eqTextOk = document.getElementById('aiCoachEquipBtn').textContent.includes(String(ALL_EQUIPMENT_KEYS.length));

          // 2. Bağlantısız durumda dürüst kapalı şeridi
          setGeminiApiKey('', false);
          window._centralAiBridgeAvailable = false;
          syncAiCoachContextUI();
          const offlineStripOk = document.getElementById('aiCoachOfflineStrip').style.display !== 'none' &&
            document.getElementById('aiCoachStatusText').textContent.trim() === 'Bağlantı Kapalı';

          // 3. 0-5 tur ayrıştırma + 5/5 ve forceGenerate sert üretim sınırı
          const qAsk = parseAiCoachTurnResponse(JSON.stringify({
            action: 'ask',
            question: 'Omuz veya bilek hassasiyetin var mı?',
            quickOptions: ['Omuz hassas', 'Bilek hassas', 'İkisi de iyi']
          }), { questionCount: 0, maxQuestions: 5, forceGenerate: false });
          const askOk = qAsk && qAsk.action === 'ask' && qAsk.quickOptions.length === 3;

          const qCap5 = parseAiCoachTurnResponse(JSON.stringify({
            action: 'ask',
            question: '6. soru deneniyor',
            quickOptions: ['A', 'B']
          }), { questionCount: 5, maxQuestions: 5, forceGenerate: false });
          const cap5Ok = qCap5 && qCap5.action === 'generate';

          const qForce = parseAiCoachTurnResponse(JSON.stringify({
            action: 'ask',
            question: 'Hala soru sormak istiyor',
            quickOptions: ['A', 'B']
          }), { questionCount: 1, maxQuestions: 5, forceGenerate: true });
          const forceOk = qForce && qForce.action === 'generate';

          // 4. Program sonrası Koçla Düzenle butonu + revizyon korunumu + sıfırlama
          setGeminiApiKey('AIzaTestKey123456', false);
          const validIds = EXERCISES_DB.slice(0, 3).map(e => e.id);
          const aiW = buildValidatedAiWorkoutFromSelection({
            title: 'Koç Programı',
            coachNote: 'İsteğine göre dengeli kuruldu.',
            exercises: validIds.map(id => ({ id, targetSets: 3, targetReps: '10', restSec: 60 }))
          }, { catalog: EXERCISES_DB, requestedDurationMin: 30 });
          window.currentGeneratedWorkout = aiW;
          currentGeneratedWorkout = aiW;
          window.aiCoachState.messages = [
            { role: 'user', text: 'omuz dostu üst vücut' },
            { role: 'coach', kind: 'generated', text: 'Kuruldu.' }
          ];
          window.aiCoachState.status = 'generated';
          renderGeneratedWorkout();
          const outEl = document.getElementById('generatedWorkoutOutput');
          const hasRevBtn = Boolean(outEl && outEl.innerHTML.includes('id="btnOpenAiCoachRevision"') && outEl.innerHTML.includes('Koçla Düzenle'));

          openAiCoachRevisionFromWorkout();
          const revOpenedOk = document.getElementById('aiHybridHeroBanner').style.display !== 'none' &&
            window.aiCoachState.status === 'generated' &&
            window.aiCoachState.messages.length === 2 &&
            Boolean(document.getElementById('aiCoachRevisionBar'));

          resetAiCoachThread();
          const resetOk = window.aiCoachState.messages.length === 0 &&
            window.aiCoachState.status === 'idle' &&
            window.aiCoachState.questionCount === 0;

          setGeminiApiKey('', false);
          window._centralAiBridgeAvailable = null;
          setGeneratorDurationQuick('45');

          return {
            classicVisible,
            aiVisible,
            durTextOk,
            eqTextOk,
            offlineStripOk,
            askOk,
            cap5Ok,
            forceOk,
            hasRevBtn,
            revOpenedOk,
            resetOk
          };
        })()`, ctx);

        const ok = Object.values(res).every(Boolean);
        return { ok, actual: JSON.stringify(res) };
      }
    },
    {
      id: 'T76',
      owner: 'generator-guard',
      title: 'Hata Hafızası Sicili: Yapay Zekâ Koçu 12sn Zaman Aşımı, Canlı Vazgeç & Tekrar Dene / Standart Program Kurtarması',
      expected: 'Beklerken Vazgeç isteği keser ve notu/kapsamı korur, zaman aşımında mevcut program ezilmeden Tekrar Dene + Standart Program Kur sunulur, thought parçaları elenir',
      run: async () => {
        ctx.__seedState({ history: [] });
        const res = await vm.runInContext(`(async () => {
          selectedEquipments = [...ALL_EQUIPMENT_KEYS];
          if (typeof resetAiCoachThread === 'function') resetAiCoachThread();
          const origFetch = window.fetch;
          setGeminiApiKey('AIzaTestKey123456', false);
          window._centralAiBridgeAvailable = false;

          // 1. Subtest A: Canlı düşünme balonu + Vazgeç + endExcludedExercisesCacheScope sızıntı kontrolü
          window.fetch = () => new Promise(() => {});
          const pendingReq = sendAiCoachMessage('Omuz dostu üst vücut');
          await Promise.resolve();
          await Promise.resolve();
          const busyDuringCall = Boolean(window.aiCoachState && window.aiCoachState.busy === true);
          const listEl = document.getElementById('aiCoachMessagesList');
          const hasCancelBtn = Boolean(listEl && listEl.innerHTML.includes('id="btnCancelAiCoachRequest"') && listEl.innerHTML.includes('Vazgeç'));

          cancelAiCoachRequest();
          await pendingReq;
          const afterCancelIdle = Boolean(window.aiCoachState && window.aiCoachState.busy === false);
          const inputRestored = document.getElementById('aiUnifiedWishInput').value === 'Omuz dostu üst vücut';
          const btnUnlocked = document.getElementById('btnUnifiedAiGenerate').disabled === false;

          const probeId = EXERCISES_DB[0].id;
          const wasExcluded = isExerciseExcludedByUser(probeId);
          toggleExcludeExercise(probeId, { silent: true });
          const toggledExcluded = isExerciseExcludedByUser(probeId) === !wasExcluded;
          toggleExcludeExercise(probeId, { silent: true });

          // 2. Subtest B: Zaman aşımı/hatada sessiz ezme yok + Tekrar Dene + thought filtreleme + Standart Program Kur
          window.currentGeneratedWorkout = null;
          currentGeneratedWorkout = null;
          document.getElementById('aiUnifiedWishInput').value = '';
          window.fetch = () => Promise.reject(new Error('ai_timeout'));
          await sendAiCoachMessage('2 fonksiyonel 1 izole');

          const errorStateOk = Boolean(window.aiCoachState && window.aiCoachState.status === 'error');
          const noSilentOverwrite = window.currentGeneratedWorkout === null;
          const hasRetryAndFallback = Boolean(
            listEl &&
            listEl.innerHTML.includes('id="btnRetryAiCoachTurn"') &&
            listEl.innerHTML.includes('id="btnFallbackAiCoachStandard"')
          );

          const validIds = EXERCISES_DB.slice(0, 3).map(e => e.id);
          let capturedUrl = '';
          let capturedHeaders = null;
          let capturedBody = null;
          window.fetch = async (reqUrl, reqOpts) => {
            capturedUrl = String(reqUrl || '');
            capturedHeaders = (reqOpts && reqOpts.headers) ? reqOpts.headers : {};
            try {
              capturedBody = (reqOpts && reqOpts.body) ? JSON.parse(reqOpts.body) : null;
            } catch {
              capturedBody = null;
            }
            return {
              ok: true,
              status: 200,
              headers: { get: () => 'application/json' },
              json: async () => ({
                id: 'int_test_76',
                status: 'completed',
                steps: [
                  {
                    type: 'thought',
                    signature: 'sig_test',
                    summary: [{ type: 'text', text: 'Internal thought without JSON' }]
                  },
                  {
                    type: 'model_output',
                    content: [{
                      type: 'text',
                      text: JSON.stringify({
                        action: 'generate',
                        title: 'Hızlı Koç',
                        coachNote: 'Hazır.',
                        exercises: validIds.map(id => ({ id, targetSets: 3, targetReps: '10', restSec: 60 }))
                      })
                    }]
                  }
                ]
              })
            };
          };
          await retryLastAiCoachTurn();
          const interactionsEndpointOk = capturedUrl.includes('/v1beta/interactions?key=');
          const corsHeaderSafe = !('Api-Revision' in (capturedHeaders || {})) && !('api-revision' in (capturedHeaders || {}));
          const interactionsPayloadOk = Boolean(
            capturedBody &&
            capturedBody.model === 'gemini-3.5-flash-lite' &&
            capturedBody.generation_config &&
            capturedBody.generation_config.thinking_level === 'minimal' &&
            Number(capturedBody.generation_config.max_output_tokens) >= 32768 &&
            !('temperature' in capturedBody) &&
            !('temperature' in capturedBody.generation_config)
          );
          const retryGeneratedOk = Boolean(
            window.aiCoachState.status === 'generated' &&
            window.currentGeneratedWorkout &&
            window.currentGeneratedWorkout.generationSource === 'gemini_ai' &&
            window.currentGeneratedWorkout.title === 'Hızlı Koç'
          );
          const noDuplicateUserMsg = window.aiCoachState.messages.filter(m => m.role === 'user').length === 1;

          window.fetch = () => Promise.reject(new Error('ai_timeout'));
          await sendAiCoachMessage('Tekrar güncelle');
          fallbackAiCoachToStandardEngine();
          const manualFallbackOk = Boolean(
            window.currentGeneratedWorkout &&
            window.currentGeneratedWorkout.generationSource === 'rule_fallback_ai_error'
          );

          window.fetch = origFetch;
          setGeminiApiKey('', false);
          window._centralAiBridgeAvailable = null;
          resetAiCoachThread();

          return {
            busyDuringCall,
            hasCancelBtn,
            afterCancelIdle,
            inputRestored,
            btnUnlocked,
            toggledExcluded,
            errorStateOk,
            noSilentOverwrite,
            hasRetryAndFallback,
            interactionsEndpointOk,
            corsHeaderSafe,
            interactionsPayloadOk,
            retryGeneratedOk,
            noDuplicateUserMsg,
            manualFallbackOk
          };
        })()`, ctx);

        const genSrc = fs.readFileSync(path.join(ROOT, 'js/chiefs/generator-chief.js'), 'utf8');
        const bridgeSrc = fs.readFileSync(path.join(ROOT, 'api/tredict.mjs'), 'utf8');
        const noDeprecatedModelsInCoach = !/gemini-2\.0-flash|gemini-2\.5-flash/.test(genSrc.slice(genSrc.indexOf('async function callGeminiAPI'))) &&
          !/gemini-2\.0-flash|gemini-2\.5-flash/.test(bridgeSrc);

        const ok = Object.values(res).every(Boolean) && noDeprecatedModelsInCoach;
        return { ok, actual: JSON.stringify({ ...res, noDeprecatedModelsInCoach }) };
      }
    },
    {
      id: 'T77',
      owner: 'profile-guard',
      title: 'Hata Hafızası Sicili: Hafif SW Kabuk Önbelleği (<6MB), Medya İzolasyonu, Yenileme Kilidi & Async PDF/OCR',
      expected: 'sw.js ASSETS <=25 dosya ve <6MB (0 mp4/gif), MEDIA_CACHE_NAME ve 4.5sn AbortController zaman aşımı, app.js hadInitialController+swVer===domVer kilidi, index.html async pdf/tesseract',
      run: () => {
        const swSrc = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
        const htmlSrc = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
        const appSrc = fs.readFileSync(path.join(ROOT, 'js/app.js'), 'utf8');

        const assetsMatch = swSrc.match(/const\s+ASSETS\s*=\s*\[([\s\S]*?)\];/);
        const assetsBlock = assetsMatch ? assetsMatch[1] : '';
        const assetsList = assetsMatch ? Function(`return [${assetsBlock}]`)() : [];
        let totalBytes = 0;
        for (const p of assetsList) {
          const rel = String(p || '').replace(/^\.\//, '');
          if (!rel) continue;
          const abs = path.join(ROOT, rel);
          if (fs.existsSync(abs)) totalBytes += fs.statSync(abs).size;
        }

        const swLightweightOk = assetsList.length > 0 && assetsList.length <= 25 && !/\.(mp4|gif|webm)\b/i.test(assetsBlock) && totalBytes < 6 * 1024 * 1024;
        const swMediaAndTimeoutOk = swSrc.includes('MEDIA_CACHE_NAME') && swSrc.includes('AbortController') && swSrc.includes('fetchWithSwTimeout');
        const appCtrlGuardOk = appSrc.includes('hadInitialController') && appSrc.includes('swVer === domVer');
        const asyncPdfOcrOk = /pdf\.min\.js"[^>]*\basync\b/.test(htmlSrc) && /tesseract\.min\.js"[^>]*\basync\b/.test(htmlSrc);

        const ok = swLightweightOk && swMediaAndTimeoutOk && appCtrlGuardOk && asyncPdfOcrOk;
        return {
          ok,
          actual: JSON.stringify({
            assetsCount: assetsList.length,
            totalMB: Number((totalBytes / 1024 / 1024).toFixed(2)),
            swLightweightOk,
            swMediaAndTimeoutOk,
            appCtrlGuardOk,
            asyncPdfOcrOk
          })
        };
      }
    },
    {
      id: 'T78',
      owner: 'generator-guard',
      title: 'Hata Hafızası Sicili: Önceki Tamamlanan Antrenman Yasağı (0 Tekrar) & Eksik Kas + Zorunlu Karın Garantisi',
      expected: 'Geçmiş cümlesindeki fonksiyonel ifadesi yeni tarzı kilitlemez, tamamlanan son antrenman hareketleri 0 tekrar ile yasaklanır, eksik kaslar ve >=2 karın hareketi garantilenir',
      run: async () => {
        const prevFuncIds = ['db_clean_and_press', 'kb_swing', 'db_thruster', 'db_rotational_gorilla_row', 'bw_burpee'];
        const nowTs = Date.now();
        ctx.__seedState({
          history: [{
            id: 'log_prev_func',
            date: new Date(nowTs - 24 * 3600 * 1000).toISOString(),
            program: 'Fonksiyonel Fitness',
            rpe: '8',
            exercises: prevFuncIds.map(id => ({
              id,
              name: id,
              completedSetsCount: 3,
              sets: [{ weight: 12, reps: 10, completed: true }, { weight: 12, reps: 10, completed: true }, { weight: 12, reps: 10, completed: true }]
            }))
          }]
        });

        const res = await vm.runInContext(`(async () => {
          selectedEquipments = [...ALL_EQUIPMENT_KEYS];
          selectedSplits = ['full_body'];
          selectedSplit = 'full_body';
          const exactWish = 'fonksiyonel fitness hareketlerinde oluşan önceki antremanımı baz alarak bu antremanda eksik kasları çalıştıracak ama karın hareketlerine mutlaka yer vererek bir antreman programı oluştur.';

          // 1. Wish parser geçmiş cümlesini sıyırmalı
          const parsed = parseUserWishConstraints(exactWish, EXERCISES_DB, null);
          const wishParserOk = Boolean(
            parsed &&
            parsed.wantsMissingMuscles === true &&
            parsed.preferredDoctrine !== 'func_hybrid' &&
            parsed.preferredDoctrine !== 'func_pure' &&
            Array.isArray(parsed.explicitFocusMuscles) &&
            parsed.explicitFocusMuscles.includes('core')
          );

          // 2. AI Koç: Açık taslak olsa bile yeni program isteğinde revizyon moduna girmez; kötü AI cevabını onarır
          const prevSet = new Set(['db_clean_and_press', 'kb_swing', 'db_thruster', 'db_rotational_gorilla_row', 'bw_burpee']);
          window.currentGeneratedWorkout = {
            id: 'draft_old',
            title: 'Eski Taslak',
            exercises: [{ id: 'db_clean_and_press', name: 'Eski', targetSets: 3, targetReps: '10', restSec: 60 }]
          };
          currentGeneratedWorkout = window.currentGeneratedWorkout;
          window.aiCoachState = {
            uiMode: 'ai',
            status: 'generated',
            messages: [
              { role: 'user', text: 'fonksiyonel program yap' },
              { role: 'coach', kind: 'generated', text: 'Eski program hazır.' }
            ],
            questionCount: 1,
            maxQuestions: 5,
            pendingOptions: [],
            busy: false
          };

          const origFetch = window.fetch;
          setGeminiApiKey('AIzaTestKey123456', false);
          window._centralAiBridgeAvailable = false;
          let sentPrompt = '';
          window.fetch = async (_url, opts) => {
            try {
              const b = JSON.parse(opts && opts.body ? opts.body : '{}');
              sentPrompt = String(b.input || '');
            } catch {}
            return {
              ok: true,
              status: 200,
              headers: { get: () => 'application/json' },
              json: async () => ({
                id: 'int_t78',
                status: 'completed',
                steps: [{
                  type: 'model_output',
                  content: [{
                    type: 'text',
                    text: JSON.stringify({
                      action: 'generate',
                      title: 'Kötü Tekrar Denemesi',
                      coachNote: 'Test.',
                      exercises: [
                        { id: 'db_clean_and_press', targetSets: 3, targetReps: '10', restSec: 60 },
                        { id: 'kb_swing', targetSets: 3, targetReps: '12', restSec: 60 },
                        { id: 'db_thruster', targetSets: 3, targetReps: '10', restSec: 60 },
                        { id: 'db_bench_press', targetSets: 3, targetReps: '10', restSec: 60 }
                      ]
                    })
                  }]
                }]
              })
            };
          };

          await sendAiCoachMessage(exactWish);
          window.fetch = origFetch;
          setGeminiApiKey('', false);
          window._centralAiBridgeAvailable = null;

          const aiOut = window.currentGeneratedWorkout;
          const aiExs = (aiOut && Array.isArray(aiOut.exercises)) ? aiOut.exercises : [];
          const aiPromptCleanOk = Boolean(
            sentPrompt &&
            !sentPrompt.includes('REVİZYON MODU') &&
            sentPrompt.includes('Önceki Antrenmanda Çalışmayan / Eksik Kalan Kaslar') &&
            !sentPrompt.includes('db_clean_and_press|') &&
            !sentPrompt.includes('kb_swing|')
          );
          const aiZeroRepeatOk = aiExs.length >= 4 && aiExs.every(e => !prevSet.has(e.id));
          const aiCoreCount = aiExs.filter(e => {
            const pk = getExercisePrimaryMuscleKeys(e) || [];
            return getEffectiveExerciseCategory(e) === 'core' || pk.some(k => k.startsWith('core_'));
          }).length;
          const unworkedKeys = new Set(['chest_upper', 'biceps', 'triceps_long', 'triceps_lateral']);
          const aiMissingCount = aiExs.filter(e => (getExercisePrimaryMuscleKeys(e) || []).some(k => unworkedKeys.has(k))).length;

          // 3. Kural motoru sağlaması
          handleGenerateWorkout(null, exactWish);
          const ruleOut = window.currentGeneratedWorkout;
          const ruleExs = (ruleOut && Array.isArray(ruleOut.exercises)) ? ruleOut.exercises : [];
          const ruleZeroRepeatOk = ruleExs.length >= 4 && ruleExs.every(e => !prevSet.has(e.id));
          const ruleCoreCount = ruleExs.filter(e => {
            const pk = getExercisePrimaryMuscleKeys(e) || [];
            return getEffectiveExerciseCategory(e) === 'core' || pk.some(k => k.startsWith('core_'));
          }).length;
          const ruleMissingCount = ruleExs.filter(e => (getExercisePrimaryMuscleKeys(e) || []).some(k => unworkedKeys.has(k))).length;

          resetAiCoachThread();

          return {
            wishParserOk,
            aiPromptCleanOk,
            aiZeroRepeatOk,
            aiCoreOk: aiCoreCount >= 2,
            aiMissingOk: aiMissingCount >= 2,
            ruleZeroRepeatOk,
            ruleCoreOk: ruleCoreCount >= 2,
            ruleMissingOk: ruleMissingCount >= 1,
            aiCoreCount,
            aiMissingCount,
            ruleCoreCount,
            ruleMissingCount
          };
        })()`, ctx);

        const ok = Boolean(
          res.wishParserOk &&
          res.aiPromptCleanOk &&
          res.aiZeroRepeatOk &&
          res.aiCoreOk &&
          res.aiMissingOk &&
          res.ruleZeroRepeatOk &&
          res.ruleCoreOk &&
          res.ruleMissingOk
        );
        return { ok, actual: JSON.stringify(res) };
      }
    },
    {
      id: 'T79',
      owner: 'generator-guard',
      title: 'Hareket Seçici Aynı Bölge Sıkı Kas Eşleşmesi & Saf Kas Önceliği',
      expected: 'Triceps/Biceps/Chest için ilgisiz kaslar elenir ve saf kas hareketleri karma hareketlerin önünde sıralanır',
      run: () => {
        const res = vm.runInContext(`(() => {
          const tricepsEx = EXERCISES_DB.find(e => e.id === 'band_triceps_pushdown') || EXERCISES_DB.find(e => e.equipment !== 'dumbbell' && (e.primaryMuscles || []).includes('triceps') && e.primaryMuscles.length === 1);
          const bicepsEx = EXERCISES_DB.find(e => (e.primaryMuscles || []).includes('biceps') && e.primaryMuscles.length === 1);
          if (!tricepsEx || !bicepsEx) return { ok: false, reason: 'missing_seed' };

          currentGeneratedWorkout = {
            exercises: [
              { id: tricepsEx.id, name: tricepsEx.name, equipment: tricepsEx.equipment, primaryMuscles: tricepsEx.primaryMuscles, category: tricepsEx.category },
              { id: bicepsEx.id, name: bicepsEx.name, equipment: bicepsEx.equipment, primaryMuscles: bicepsEx.primaryMuscles, category: bicepsEx.category }
            ]
          };

          pickerContext = {
            mode: 'replace',
            scope: 'generated',
            targetExId: tricepsEx.id,
            studioIndex: null,
            dayIdx: null,
            dateStr: null,
            scheduleExIndex: null,
            currentTab: 'same_muscle',
            reasonFilter: 'all',
            sameEquipFilter: 'dumbbell',
            otherSelectedMuscle: 'chest',
            categoryFilter: 'all'
          };
          renderPickerList();
          const tricepsDbIds = Array.isArray(window._lastRenderedPickerIds) ? [...window._lastRenderedPickerIds] : [];
          const tricepsDbExs = tricepsDbIds.map(id => EXERCISES_DB.find(e => e.id === id)).filter(Boolean);
          const allHaveTriceps = tricepsDbExs.length > 0 && tricepsDbExs.every(e => (e.primaryMuscles || []).includes('triceps'));
          const firstTricepsIsPure = tricepsDbExs[0] && (tricepsDbExs[0].primaryMuscles || []).length === 1 && !tricepsDbExs[0].isComplex;
          const idxOverhead = tricepsDbIds.indexOf('db_triceps_overhead');
          const idxFloorPress = tricepsDbIds.indexOf('db_floor_press');
          const pureBeforeCompound = idxOverhead !== -1 && (idxFloorPress === -1 || idxOverhead < idxFloorPress);

          pickerContext.targetExId = bicepsEx.id;
          pickerContext.sameEquipFilter = 'all';
          renderPickerList();
          const bicepsIds = Array.isArray(window._lastRenderedPickerIds) ? [...window._lastRenderedPickerIds] : [];
          const bicepsExs = bicepsIds.map(id => EXERCISES_DB.find(e => e.id === id)).filter(Boolean);
          const allHaveBiceps = bicepsExs.length > 0 && bicepsExs.every(e => (e.primaryMuscles || []).includes('biceps'));

          return {
            tricepsCount: tricepsDbIds.length,
            allHaveTriceps,
            firstTricepsIsPure,
            pureBeforeCompound,
            bicepsCount: bicepsIds.length,
            allHaveBiceps,
            sampleTriceps: tricepsDbIds.slice(0, 5)
          };
        })()`, ctx);

        const ok = Boolean(
          res.allHaveTriceps &&
          res.firstTricepsIsPure &&
          res.pureBeforeCompound &&
          res.allHaveBiceps
        );
        return { ok, actual: JSON.stringify(res) };
      }
    },
    {
      id: 'T80',
      owner: 'library-guard',
      title: 'Kütüphane 6-Kart Sayfalama, Kalem İkonuyla Tekil Düzenleme Modalı & Çapraz Şef/Bulut Senkronu',
      expected: 'Normal=6 kart/sayfa + primer/alet satırı, sporcuda kalem yok, yöneticide kalem->modal -> Kütüphane/Üretici/Analiz + Bulut override korunumu',
      run: async () => {
        ctx.__seedState();
        const res = await vm.runInContext(`(async () => {
          switchLibraryExerciseMode('fitness');
          renderLibraryExerciseCatalog();

          const grid = document.getElementById('libExercisesCatalogGrid');
          const p1Html = String(grid ? grid.innerHTML : '');
          const p1Count = (p1Html.match(/class="lib-ex-card /g) || []).length;
          const badgeTotal = parseInt(String(document.getElementById('libExCountBadge')?.innerText || '0'), 10);
          const hasPrimaryAndEquip = p1Html.includes('lib-card-primary-muscle') && p1Html.includes('lib-card-equipment');

          setLibraryPage(2, { scrollToTop: false });
          const p2Html = String(grid ? grid.innerHTML : '');
          const p2Count = (p2Html.match(/class="lib-ex-card /g) || []).length;
          const p2Different = p1Html !== p2Html;

          setLibraryPage(1, { scrollToTop: false });
          const nonAdminNoPencil = !String(grid ? grid.innerHTML : '').includes('lib-card-edit-btn');
          const nonAdminModalBlocked = openLibExerciseEditModal('db_bench_press') === false;

          const prevSess = getSession();
          setSession({ userId: 'usr_admin', username: 'admin', name: 'Admin', role: 'admin', authVerified: true, status: 'approved' });
          syncLibraryViewModeAccess();
          renderLibraryExerciseCatalog();
          const adminHasPencil = String(grid ? grid.innerHTML : '').includes('data-lib-edit-btn="db_bench_press"');

          const modalOpened = openLibExerciseEditModal('db_bench_press') === true
            && Boolean(document.getElementById('libExerciseEditModal')?.classList?.contains('active'))
            && String(document.getElementById('libEditModalBody')?.innerHTML || '').includes('Kart Gösterimi');

          setLibEditDraftGroup('db_bench_press', 'functional');
          toggleLibEditDraftEquipment('db_bench_press', 'dumbbell'); // remove dumbbell
          toggleLibEditDraftEquipment('db_bench_press', 'kettlebell'); // add kettlebell -> [bench, kettlebell]
          toggleLibEditDraftMuscle('db_bench_press', 'primary', 'chest'); // remove chest
          toggleLibEditDraftMuscle('db_bench_press', 'primary', 'back');
          toggleLibEditDraftMuscle('db_bench_press', 'primary', 'shoulders');
          toggleLibEditDraftMuscle('db_bench_press', 'secondary', 'back'); // moves back from primary -> secondary
          toggleLibEditDraftMuscle('db_bench_press', 'primary', 'back'); // moves back from secondary -> primary
          toggleLibEditDraftMuscle('db_bench_press', 'secondary', 'core');
          await saveLibEditCard('db_bench_press');
          const modalClosedAfterSave = !document.getElementById('libExerciseEditModal')?.classList?.contains('active');

          const editedEx = EXERCISES_DB.find(e => e.id === 'db_bench_press');
          const modeOk = getExerciseLibraryMode(editedEx) === 'functional' && isFunctionalFitnessExercise(editedEx) === true;
          const reqs = getExerciseRequiredEquipments(editedEx);
          const equipOk = reqs.includes('kettlebell') && reqs.includes('bench') && !reqs.includes('dumbbell')
            && isExerciseEquipmentAvailable(editedEx, ['dumbbell', 'bench']) === false
            && isExerciseEquipmentAvailable(editedEx, ['kettlebell', 'bench']) === true;

          const spec = resolveExerciseBiomechanics(editedEx.name, editedEx.muscle, editedEx.category, editedEx.id);
          const anat = getExerciseAnatomy(editedEx);
          const allSpecPrimaries = spec ? [spec.primary, ...(Array.isArray(spec.extraPrimaries) ? spec.extraPrimaries : [])] : [];
          const analyticsOk = Boolean(
            spec && allSpecPrimaries.includes('Sırt') && allSpecPrimaries.includes('Omuz')
            && spec.sec && spec.sec['Karın/Core'] === 0.35
            && anat && Array.isArray(anat.primarySubKeys) && !anat.primarySubKeys.includes('chest_mid')
          );

          const savedOv = getStoredAdminCatalogOverrides();
          window.applyCloudMasterCatalogPayload({
            version: 999,
            exercises: EXERCISES_DB.slice(0, 10),
            exerciseOverridesJson: JSON.stringify(savedOv)
          }, false);
          const survivedCloudMerge = Boolean(
            EXERCISES_DB.find(e => e.id === 'db_bench_press')?.primaryMuscles?.includes('back')
          );

          await resetLibEditCard('db_bench_press');
          const restoredEx = EXERCISES_DB.find(e => e.id === 'db_bench_press');
          const resetOk = Boolean(
            restoredEx
            && restoredEx.primaryMuscles.includes('chest')
            && getExerciseLibraryMode(restoredEx) === 'fitness'
            && getExerciseRequiredEquipments(restoredEx).includes('dumbbell')
            && Object.keys(getStoredAdminCatalogOverrides()).length === 0
          );

          if (prevSess) setSession(prevSess);
          syncLibraryViewModeAccess();

          return {
            p1Count, p2Count, badgeTotal, hasPrimaryAndEquip, p2Different,
            nonAdminNoPencil, nonAdminModalBlocked, adminHasPencil, modalOpened, modalClosedAfterSave,
            modeOk, equipOk, analyticsOk, survivedCloudMerge, resetOk
          };
        })()`, ctx);

        const ok = Boolean(
          res.p1Count === 6 && res.p2Count === 6 && res.badgeTotal === 60
          && res.hasPrimaryAndEquip && res.p2Different
          && res.nonAdminNoPencil && res.nonAdminModalBlocked
          && res.adminHasPencil && res.modalOpened && res.modalClosedAfterSave
          && res.modeOk && res.equipOk && res.analyticsOk
          && res.survivedCloudMerge && res.resetOk
        );
        return { ok, actual: JSON.stringify(res) };
      }
    },
    {
      id: 'T81',
      owner: 'library-guard',
      title: 'Programlarım Kart İçi İçerik, Ekleme/Çıkarma/Sıralama, Üstüne Yaz & Farklı Kaydet',
      expected: 'Açılışta dirty=false, 3 modlu birim korunur, gizli hareket seçicide yok, 0 hareket engellenir, Farklı Kaydet orijinali korur, Üstüne Yaz aynı ID ve takvimi günceller, klasik şablon bozulmaz',
      run: () => {
        ctx.__seedState();
        const res = vm.runInContext(`(() => {
          const uid = 'usr_exam';
          const origEx = getUserExcludedExerciseIds();
          setUserExcludedExerciseIds(['db_incline_press']);

          const progId = 'saved_t81_orig';
          const origProg = {
            id: progId,
            title: 'T81 Orijinal',
            style: 'classic',
            scheme: { sets: 3, reps: '8-12', rest: 60 },
            exercises: [
              { id: 'db_bench_press', targetSets: 3, targetReps: '8-12' },
              { id: 'bw_hollow_body', targetSets: 3, targetReps: '30 sn' },
              { id: 'cond_indoor_row', targetSets: 1, targetReps: '20 dk' }
            ],
            duration: 25,
            updatedAt: Date.now(),
            isCustom: true
          };
          saveUserCustomPrograms([origProg], uid);

          const sched = getWeeklySchedule(uid);
          sched[0] = {
            id: progId,
            title: origProg.title,
            type: 'custom_saved',
            desc: '3 Hareket • 25 Dk',
            rest: false,
            customWorkout: JSON.parse(JSON.stringify(origProg)),
            updatedAt: origProg.updatedAt
          };
          saveWeeklySchedule(sched, uid);

          renderSavedProgramsPane();
          toggleLibraryProgramDrawer(progId, 'saved');
          const htmlOpen1 = String(document.getElementById('savedProgramsList')?.innerHTML || '');
          const cleanOnOpen = !htmlOpen1.includes('Kaydedilmedi') && htmlOpen1.includes('lib-prog-drawer');

          // Düzenle: set, sıra, çıkar, seçici kontrolü (gizli hareket hariç) ve yeni hareket ekle
          updateLibraryProgramExerciseSets(progId, 0, 4);
          updateLibraryProgramExerciseReps(progId, 1, '45 sn');
          moveLibraryProgramExercise(progId, 2, -1); // cond_indoor_row -> index 1
          removeLibraryProgramExercise(progId, 2); // bw_hollow_body çıkarıldı

          openLibProgramPickerModal(progId, 'add', null);
          const pickerHtml = String(document.getElementById('libProgramPickerList')?.innerHTML || '');
          const excludedHiddenInPicker = !pickerHtml.includes('db_incline_press');
          const addedOk = pickLibProgramExercise('db_goblet_squat') === true;
          closeLibProgramPickerModal();

          // 3 modlu birim kontrolü (db_bench_press=reps/4, cond_indoor_row=cardio_min/1/20 dk, db_goblet_squat=reps/3)
          const htmlDirty = String(document.getElementById('savedProgramsList')?.innerHTML || '');
          const dirtyShown = htmlDirty.includes('Kaydedilmedi') && htmlDirty.includes('Üstüne Yaz') && htmlDirty.includes('Farklı Kaydet');

          // Tüm hareketleri sil -> kaydetme engellenmeli
          removeLibraryProgramExercise(progId, 2);
          removeLibraryProgramExercise(progId, 1);
          removeLibraryProgramExercise(progId, 0);
          const zeroOverwriteBlocked = overwriteSavedProgramDraft(progId) === false;
          const zeroSaveAsBlocked = confirmSaveAsNewLibraryProgram(progId) === null;
          discardLibraryProgramDraft(progId);

          // Farklı Kaydet: orijinal değişmeden kalmalı, yeni kayıt eklenmeli, sayaç artmalı
          updateLibraryProgramExerciseSets(progId, 0, 5);
          openLibProgramPickerModal(progId, 'add', null);
          pickLibProgramExercise('bw_plank');
          closeLibProgramPickerModal();
          openSavedProgramSaveAsInline(progId);
          updateSavedProgramSaveAsTitle(progId, 'T81 Kopya');
          const createdCopy = confirmSaveAsNewLibraryProgram(progId);
          const afterCopyList = getUserCustomPrograms(uid);
          const origAfterCopy = afterCopyList.find(p => p.id === progId);
          const copyBtnText = String(document.getElementById('libSubTabProgramsBtn')?.textContent || '');
          const copyCardioOk = Boolean(createdCopy && createdCopy.exercises.find(e => e.id === 'cond_indoor_row' && e.targetSets === 1 && /dk/.test(e.targetReps)));
          const copyTimeOk = Boolean(createdCopy && createdCopy.exercises.find(e => e.id === 'bw_plank' && /sn/.test(e.targetReps)));
          const copyBenchOk = Boolean(createdCopy && createdCopy.exercises.find(e => e.id === 'db_bench_press' && e.targetSets === 5));
          const origUnchangedAfterCopy = Boolean(origAfterCopy && origAfterCopy.exercises.length === 3 && origAfterCopy.exercises[0].targetSets === 3);

          // Üstüne Yaz: aynı ID güncellenmeli ve haftalık takvim senkronlanmalı
          updateLibraryProgramExerciseSets(progId, 0, 4);
          removeLibraryProgramExercise(progId, 2); // cond_indoor_row çıkar
          const overwriteOk = overwriteSavedProgramDraft(progId) === true;
          const origAfterOverwrite = getUserCustomPrograms(uid).find(p => p.id === progId);
          const schedAfterOverwrite = getWeeklySchedule(uid)[0];
          const overwriteSynced = Boolean(
            overwriteOk && origAfterOverwrite
            && origAfterOverwrite.exercises.length === 2
            && origAfterOverwrite.exercises[0].targetSets === 4
            && schedAfterOverwrite && schedAfterOverwrite.id === progId
            && schedAfterOverwrite.customWorkout && schedAfterOverwrite.customWorkout.exercises.length === 2
            && schedAfterOverwrite.desc.includes('2 Hareket')
          );

          // Klasik şablon: yalnızca Farklı Kaydet ile kopyalanır, orijinal şablon bozulmaz
          toggleLibraryProgramDrawer('celik_kodu_day1', 'official');
          const offHtmlOpen = String(document.getElementById('officialProgramsList')?.innerHTML || '');
          const offCleanOnOpen = !offHtmlOpen.includes('Kaydedilmedi');
          removeLibraryProgramExercise('celik_kodu_day1', 0);
          const offHtmlDirty = String(document.getElementById('officialProgramsList')?.innerHTML || '');
          const offHasNoOverwrite = !offHtmlDirty.includes('Üstüne Yaz') && offHtmlDirty.includes('Farklı Kaydet');
          openSavedProgramSaveAsInline('celik_kodu_day1');
          updateSavedProgramSaveAsTitle('celik_kodu_day1', 'T81 Klasik Kopya');
          const offCopy = confirmSaveAsNewLibraryProgram('celik_kodu_day1');
          const offCopyOk = Boolean(offCopy && offCopy.exercises.length === 5 && offCopy.title === 'T81 Klasik Kopya');
          const offStillIntact = (() => {
            toggleLibraryProgramDrawer('celik_kodu_day1', 'official'); // close
            toggleLibraryProgramDrawer('celik_kodu_day1', 'official'); // reopen fresh
            const h = String(document.getElementById('officialProgramsList')?.innerHTML || '');
            return h.includes('6 Hareket') && !h.includes('Kaydedilmedi');
          })();

          // Emekli hareket kimliği içeren eski kayıtlı program açılışta otomatik iyileşmeli
          const legacyItem = normalizeSavedProgramExerciseItem({ id: 'bw_pushup', targetSets: 3, targetReps: '10' }, { sets: 3, reps: '8-12' });
          const legacyHealedOk = Boolean(legacyItem && legacyItem.id === 'bw_decline_pushup');

          // Değiştir modunda Aynı Bölge varsayılan gelmeli ve satırda alt bilgi (lib-prog-picker-sub) olmamalı
          openLibProgramPickerModal(progId, 'replace', 0);
          const replacePickerHtml = String(document.getElementById('libProgramPickerList')?.innerHTML || '');
          const replaceControlsHtml = String(document.getElementById('libProgramPickerControls')?.innerHTML || '');
          const replaceSameMuscleDefaultOk = replaceControlsHtml.includes('Aynı Bölge') && !replacePickerHtml.includes('lib-prog-picker-sub') && !replacePickerHtml.includes('cond_indoor_row');
          closeLibProgramPickerModal();

          const allShortNamesClean = EXERCISES_DB.every(e => !/[()]/.test(e.name));
          const cardioHasMediaOk = ['cond_indoor_row', 'cond_walking', 'cond_running'].every(id => {
            const item = EXERCISES_DB.find(x => x.id === id);
            const media = getExerciseVisualMedia(id, 'conditioning');
            const clip = String((media && media.clip) || '').split('?')[0].toLowerCase();
            const still = String((media && media.still) || '').split('?')[0].toLowerCase();
            return Boolean(item && item.diagram && clip.endsWith('.mp4') && (still.endsWith('.webp') || still.endsWith('.jpg')));
          });
          switchLibraryExerciseMode('cardio');
          renderLibraryExerciseCatalog();
          const cardioGridHtml = String(document.getElementById('libExercisesCatalogGrid')?.innerHTML || '');
          const cardioMediaWrapOk = cardioGridHtml.includes('lib-card-media-wrap');
          switchLibraryExerciseMode('fitness');

          // Kütüphane tepsisinden isim verip Güne Ata -> Programlarıma otomatik kaydetmez, yalnızca seçilen tek güne atar ve Evet/Hayır sorar
          customRoutineState.exercises = [
            { exId: 'db_bench_press', sets: 3, reps: '8-12', weight: '' },
            { exId: 'bw_hollow_body', sets: 3, reps: '30 sn', weight: '' }
          ];
          openLibraryProgramSummaryModal();
          const trayModalHtml = String(document.getElementById('addToProgModalBody')?.innerHTML || '');
          const trayHasDualButtons = trayModalHtml.includes('Programlarıma Kaydet') && trayModalHtml.includes('Güne Ata');
          const trayInput = document.getElementById('libTrayTitleInput');
          if (trayInput) trayInput.value = 'T81 Tepsi Programı';
          const trayAssignedProg = finishLibraryTrayAction('assign_day');
          const beforeAssignSaved = getUserCustomPrograms(uid).some(p => p.id === trayAssignedProg?.id);

          const todayDt = new Date();
          todayDt.setHours(0, 0, 0, 0);
          const twoWkLaterDt = new Date(todayDt.getFullYear(), todayDt.getMonth(), todayDt.getDate() + 14);
          const oneWkLaterDt = new Date(todayDt.getFullYear(), todayDt.getMonth(), todayDt.getDate() + 7);
          const threeWkLaterDt = new Date(todayDt.getFullYear(), todayDt.getMonth(), todayDt.getDate() + 21);
          const twoWkLaterYMD = formatDateYMD(twoWkLaterDt);
          const todayDow = todayDt.getDay();
          const prevTodayPlan = getPlanForDate(todayDt);
          executeAssignWorkoutToDay(todayDow, twoWkLaterYMD, 'current');

          const promptOpened = Boolean(
            document.getElementById('addToProgramOptionsModal')?.classList.contains('active') &&
            String(document.getElementById('addToProgModalBody')?.innerHTML || '').includes('Programlarıma da kaydedilsin mi?')
          );
          confirmPostAssignSaveToLibrary(false);
          const notSavedOnNo = !getUserCustomPrograms(uid).some(p => p.id === trayAssignedProg?.id);
          const assignedOnlyToTargetDay = Boolean(
            getPlanForDate(twoWkLaterDt)?.id === trayAssignedProg?.id &&
            getPlanForDate(todayDt)?.id !== trayAssignedProg?.id &&
            getPlanForDate(todayDt)?.id === prevTodayPlan?.id &&
            getPlanForDate(oneWkLaterDt)?.id !== trayAssignedProg?.id &&
            getPlanForDate(threeWkLaterDt)?.id !== trayAssignedProg?.id
          );

          customRoutineState.exercises = [
            { exId: 'db_goblet_squat', sets: 3, reps: '10', weight: '' }
          ];
          openLibraryProgramSummaryModal();
          const trayInput2 = document.getElementById('libTrayTitleInput');
          if (trayInput2) trayInput2.value = 'T81 Onaylı Program';
          const trayAssignedProg2 = finishLibraryTrayAction('assign_day');
          executeAssignWorkoutToDay(todayDow, formatDateYMD(threeWkLaterDt), 'current');
          confirmPostAssignSaveToLibrary(true);
          const savedOnYes = getUserCustomPrograms(uid).some(p => p.id === trayAssignedProg2?.id && p.title === 'T81 Onaylı Program');
          // Temizle ki sonraki copyBtnText/count kontrolleri etkilenmesin
          if (trayAssignedProg2?.id) removeUserCustomProgram(trayAssignedProg2.id, uid);

          const traySavedOk = Boolean(
            trayAssignedProg &&
            trayAssignedProg.title === 'T81 Tepsi Programı' &&
            !beforeAssignSaved &&
            promptOpened &&
            notSavedOnNo &&
            assignedOnlyToTargetDay &&
            savedOnYes &&
            Array.isArray(customRoutineState.exercises) && customRoutineState.exercises.length === 0
          );

          // Kayıtlı program isim değiştirme -> Üstüne Yaz (takvim başlığı dahil senkron) -> Değiştirip Farklı Kaydet ile türetme
          updateLibraryProgramDraftTitle(progId, 'T81 Yeni İsim');
          const dirtyAfterRenameOnly = Boolean(
            document.getElementById('savedProgramsList')?.innerHTML.includes('Kaydedilmedi') &&
            document.getElementById('savedProgramsList')?.innerHTML.includes('Üstüne Yaz')
          );
          const renameOverwriteOk = overwriteSavedProgramDraft(progId) === true;
          const renamedOrig = getUserCustomPrograms(uid).find(p => p && p.id === progId);
          const renamedSched = getWeeklySchedule(uid)[0];
          const renameSyncedOk = Boolean(
            renameOverwriteOk &&
            renamedOrig && renamedOrig.title === 'T81 Yeni İsim' &&
            renamedSched && renamedSched.id === progId && renamedSched.title === 'T81 Yeni İsim'
          );

          updateLibraryProgramDraftTitle(progId, 'T81 Türetilmiş Program');
          openLibProgramPickerModal(progId, 'add', null);
          pickLibProgramExercise('db_goblet_squat');
          closeLibProgramPickerModal();
          openSavedProgramSaveAsInline(progId);
          const derivedProg = confirmSaveAsNewLibraryProgram(progId);
          const allAfterDerive = getUserCustomPrograms(uid);
          const derivedOk = Boolean(
            derivedProg &&
            derivedProg.title === 'T81 Türetilmiş Program' &&
            derivedProg.exercises.length === 3 &&
            allAfterDerive.some(p => p.id === progId && p.title === 'T81 Yeni İsim' && p.exercises.length === 2)
          );

          // Klasik şablonda Güne Ata butonu bulunmalı
          const officialPaneHtml = String(document.getElementById('officialProgramsList')?.innerHTML || '');
          const officialHasAssignBtn = officialPaneHtml.includes('Güne Ata') && officialPaneHtml.includes('assignOfficialRoutineToCalendar');

          setUserExcludedExerciseIds(origEx);
          return {
            cleanOnOpen, excludedHiddenInPicker, addedOk, dirtyShown,
            zeroOverwriteBlocked, zeroSaveAsBlocked,
            countAfterCopy: afterCopyList.length, copyBtnText,
            copyCardioOk, copyTimeOk, copyBenchOk, origUnchangedAfterCopy,
            overwriteSynced, offCleanOnOpen, offHasNoOverwrite, offCopyOk, offStillIntact,
            legacyHealedOk, replaceSameMuscleDefaultOk,
            allShortNamesClean, cardioHasMediaOk, cardioMediaWrapOk,
            trayHasDualButtons, traySavedOk, dirtyAfterRenameOnly, renameSyncedOk, derivedOk, officialHasAssignBtn
          };
        })()`, ctx);

        const ok = Boolean(
          res.cleanOnOpen && res.excludedHiddenInPicker && res.addedOk && res.dirtyShown
          && res.zeroOverwriteBlocked && res.zeroSaveAsBlocked
          && res.countAfterCopy === 2 && res.copyBtnText === 'Programlarım (2)'
          && res.copyCardioOk && res.copyTimeOk && res.copyBenchOk && res.origUnchangedAfterCopy
          && res.overwriteSynced && res.offCleanOnOpen && res.offHasNoOverwrite && res.offCopyOk && res.offStillIntact
          && res.legacyHealedOk && res.replaceSameMuscleDefaultOk
          && res.allShortNamesClean && res.cardioHasMediaOk && res.cardioMediaWrapOk
          && res.trayHasDualButtons && res.traySavedOk && res.dirtyAfterRenameOnly && res.renameSyncedOk && res.derivedOk && res.officialHasAssignBtn
        );
        return { ok, actual: JSON.stringify(res) };
      }
    },
    {
      id: 'T82',
      owner: 'generator-guard',
      title: 'Sadeleştirilmiş Hedef Bölge (Tüm Vücut + 6 Saf Kas) & İtiş/Çekiş/Alt Vücut Kaldırma',
      expected: 'Üst İtiş/Üst Çekiş/Alt Vücut & ppl_3day kaldırılmış; saf Göğüs/Sırt/Kol/Karın/Göğüs+Kol sızıntısız çalışır',
      run: () => {
        const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
        const splitGridSlice = indexHtml.slice(indexHtml.indexOf('id="splitGrid"'), indexHtml.indexOf('id="genStepPanelDuration"'));
        const wkGridSlice = indexHtml.slice(indexHtml.indexOf('id="aiWeeklyTemplateGrid"'), indexHtml.indexOf('id="paramSection"'));

        const uiClean = splitGridSlice.includes('data-split-key="full_body"') &&
          !splitGridSlice.includes('data-split-key="upper_push"') &&
          !splitGridSlice.includes('data-split-key="upper_pull"') &&
          !splitGridSlice.includes('data-split-key="lower"') &&
          ['iso_chest', 'iso_back', 'iso_shoulders', 'iso_arms', 'iso_legs', 'iso_core'].every(k => splitGridSlice.includes(`data-iso-key="${k}"`)) &&
          !wkGridSlice.includes('data-wk-tpl="ppl_3day"');

        ctx.__seedState();
        const res = vm.runInContext(`(() => {
          const origEq = [...selectedEquipments];
          const origSplits = [...selectedSplits];
          try {
            selectedEquipments = ['dumbbell', 'bench', 'kettlebell', 'bodyweight'];

            const pplRemovedInMap = !AI_WEEKLY_TEMPLATES.ppl_3day;
            selectAiWeeklyTemplateCard('ppl_3day');
            const pplFallbackOk = window.selectedAiWeeklyTemplate === 'upper_lower_full';

            setAiGeneratorScope('single');
            selectedSplits = ['iso_chest'];
            selectedSplit = 'iso_chest';
            handleGenerateWorkout('bb_hybrid', '');
            const chestExs = (currentGeneratedWorkout && currentGeneratedWorkout.exercises) || [];
            const chestAllPure = chestExs.length >= 4 && chestExs.every(e => {
              const pk = getExercisePrimaryMuscleKeys(e);
              return pk.some(k => k.startsWith('chest_')) && !pk.some(k => k.startsWith('legs_'));
            });

            selectedSplits = ['iso_back'];
            selectedSplit = 'iso_back';
            handleGenerateWorkout('bb_hybrid', '');
            const backExs = (currentGeneratedWorkout && currentGeneratedWorkout.exercises) || [];
            const backAllPure = backExs.length >= 4 && backExs.every(e => {
              const pk = getExercisePrimaryMuscleKeys(e);
              return pk.some(k => k.startsWith('back_')) && !pk.includes('biceps') && e.id !== 'db_farmers_walk';
            });

            selectedSplits = ['iso_arms'];
            selectedSplit = 'iso_arms';
            handleGenerateWorkout('bb_hybrid', '');
            const armExs = (currentGeneratedWorkout && currentGeneratedWorkout.exercises) || [];
            const armAllPure = armExs.length >= 4 && armExs.every(e => {
              const pk = getExercisePrimaryMuscleKeys(e);
              return pk.some(k => k === 'biceps' || k.startsWith('triceps_') || k === 'brachialis') &&
                !pk.some(k => k.startsWith('chest_') || k.startsWith('legs_') || k.startsWith('core_'));
            });

            selectedSplits = ['iso_core'];
            selectedSplit = 'iso_core';
            handleGenerateWorkout('bb_hybrid', '');
            const coreExs = (currentGeneratedWorkout && currentGeneratedWorkout.exercises) || [];
            const coreAllPure = coreExs.length >= 3 && coreExs.every(e => {
              const pk = getExercisePrimaryMuscleKeys(e);
              return pk.some(k => k.startsWith('core_')) && !pk.some(k => k.startsWith('legs_') || k.startsWith('chest_'));
            });

            selectedSplits = ['iso_chest', 'iso_arms'];
            selectedSplit = 'iso_chest';
            handleGenerateWorkout('bb_hybrid', '');
            const caExs = (currentGeneratedWorkout && currentGeneratedWorkout.exercises) || [];
            const caHasChest = caExs.some(e => getExercisePrimaryMuscleKeys(e).some(k => k.startsWith('chest_')));
            const caHasArms = caExs.some(e => getExercisePrimaryMuscleKeys(e).some(k => k === 'biceps' || k.startsWith('triceps_')));
            const caNoLeak = caExs.length >= 4 && caExs.every(e => {
              const pk = getExercisePrimaryMuscleKeys(e);
              return (pk.some(k => k.startsWith('chest_')) || pk.some(k => k === 'biceps' || k.startsWith('triceps_'))) &&
                !pk.some(k => k.startsWith('legs_') || k.startsWith('back_'));
            });

            return {
              pplRemovedInMap,
              pplFallbackOk,
              chestCount: chestExs.length,
              chestAllPure,
              backCount: backExs.length,
              backAllPure,
              armCount: armExs.length,
              armAllPure,
              coreCount: coreExs.length,
              coreAllPure,
              caHasChest,
              caHasArms,
              caNoLeak
            };
          } finally {
            selectedEquipments = origEq;
            selectedSplits = origSplits;
            selectedSplit = origSplits[0] || 'full_body';
          }
        })()`, ctx);

        const ok = Boolean(
          uiClean &&
          res.pplRemovedInMap &&
          res.pplFallbackOk &&
          res.chestAllPure &&
          res.backAllPure &&
          res.armAllPure &&
          res.coreAllPure &&
          res.caHasChest &&
          res.caHasArms &&
          res.caNoLeak
        );
        return { ok, actual: JSON.stringify(res) };
      }
    },
    {
      id: 'T83',
      owner: 'analytics-guard',
      title: 'Çift & Çoklu Primer Eşitleme (Eğilerek Arka Omuz Açış + Evrensel Katalog Tutarlılığı)',
      expected: 'db_rear_delt_fly Omuz (Arka Omuz) ve Sırt (Orta Sırt) bölgelerine doğrudan ana set yazar; tüm çoklu primer hareketler ekstra primerle eşleşir',
      run: () => {
        ctx.__seedState();
        const res = vm.runInContext(`(() => {
          const uid = 'usr_exam';
          const today = toIsoDateKeyLocal(new Date());
          const rearEx = EXERCISES_DB.find(e => e.id === 'db_rear_delt_fly');
          const cardLabel = getLibExercisePrimaryMuscleText(rearEx);
          const rearSpec = resolveExerciseBiomechanics(rearEx.name, rearEx.muscle, rearEx.category, rearEx.id);

          localStorage.setItem('celik_kodu_history_' + uid, JSON.stringify([{
            id: 'log_t83',
            date: today,
            timestamp: Date.now(),
            program: 'T83 Çift Primer Testi',
            totalVolumeKg: 300,
            exercises: [{
              id: 'db_rear_delt_fly',
              name: rearEx.name,
              muscle: rearEx.muscle,
              category: rearEx.category,
              completedSetsCount: 3,
              sets: [
                { setNo: 1, weight: 8, reps: 15, completed: true },
                { setNo: 2, weight: 8, reps: 15, completed: true },
                { setNo: 3, weight: 8, reps: 15, completed: true }
              ]
            }]
          }]));

          const a = calculateWeeklyMuscleSufficiency('week_done', 0);
          const sh = a.muscles.find(m => m.id === 'shoulders');
          const bk = a.muscles.find(m => m.id === 'back');
          const shComp = computeMuscleCompartmentMap(sh, 'week_done');
          const bkComp = computeMuscleCompartmentMap(bk, 'week_done');
          const rearSt = evaluateCompartmentState(shComp.rear, 'week_done');
          const midBackSt = evaluateCompartmentState(bkComp.mid, 'week_done');

          const multiMismatchIds = [];
          EXERCISES_DB.forEach(ex => {
            if (!ex || ex.category === 'conditioning' || /^cond_/.test(String(ex.id || ''))) return;
            const normP = normalizeMainMuscleList(ex.primaryMuscles);
            if (normP.length <= 1) return;
            const sp = resolveExerciseBiomechanics(ex.name, ex.muscle, ex.category, ex.id);
            if (!sp || sp.type === 'CONDITIONING' || sp.pFactor === 0) return;
            const spPrimIds = [ACADEMIC_MUSCLE_TO_ID[sp.primary] || sp.primary, ...((sp.extraPrimaries || []).map(x => ACADEMIC_MUSCLE_TO_ID[x] || x))];
            const missing = normP.filter(p => !spPrimIds.includes(p));
            const dupInSec = Object.keys(sp.sec || {}).some(sk => {
              const sId = ACADEMIC_MUSCLE_TO_ID[sk] || sk;
              return normP.includes(sId);
            });
            if (missing.length > 0 || dupInSec) multiMismatchIds.push(ex.id);
          });

          return {
            cardLabel,
            specPrimary: rearSpec && rearSpec.primary,
            specExtra: rearSpec && rearSpec.extraPrimaries,
            secHasBack: Boolean(rearSpec && rearSpec.sec && rearSpec.sec['Sırt'] !== undefined),
            shDirect: sh && sh.doneDirectSets,
            bkDirect: bk && bk.doneDirectSets,
            bkSec: bk && bk.doneSecondarySets,
            rearWorked: rearSt.isWorked,
            midBackWorked: midBackSt.isWorked,
            multiMismatchCount: multiMismatchIds.length,
            multiMismatchIds
          };
        })()`, ctx);

        const ok = Boolean(
          res.cardLabel === 'Omuz, Sırt' &&
          res.specPrimary === 'Omuz' &&
          Array.isArray(res.specExtra) && res.specExtra.includes('Sırt') &&
          res.secHasBack === false &&
          res.shDirect >= 2.5 &&
          res.bkDirect >= 2.5 &&
          res.bkSec === 0 &&
          res.rearWorked === true &&
          res.midBackWorked === true &&
          res.multiMismatchCount === 0
        );
        return { ok, actual: JSON.stringify(res) };
      }
    },
    {
      id: 'T84',
      owner: 'generator-guard',
      title: 'Faz 3 Evrensel Güvenlik, Seviye, 3lu Hedef, Ev/Bant Havuzu, Sekme İzolasyonu & Haftalık Süresiz Koruması',
      expected: 'Aksansız/koruyucu ağrı filtreleri, başlangıç seviyesi ileri hareket engeli, 3lu paramGoal hedefi, ekipmansız göğüs/sırt/bant >=2 hareket, boş programda finisher null, flow_complex geri yükleme ve haftalık unlimited NaN olmaması',
      run: () => {
        const ctx = createAppVmSandbox(moduleSources, dbText);
        const res = vm.runInContext(`(() => {
          const w1 = parseUserWishConstraints('dizim agriyor');
          const w2 = parseUserWishConstraints('bel fitigim var');
          const w3 = parseUserWishConstraints('Sadece üst vücut omuz dostu hızlı bir süperset kur');
          const w4 = parseUserWishConstraints('Belimi yormadan tüm vücut dengeli antrenman hazırla');
          const w5 = parseUserWishConstraints('bilegim agriyor');

          // Açık notta kolay/yeni başlayan talebi testi
          selectedSplits = ['full_body'];
          selectedEquipments = ['dumbbell', 'bodyweight'];
          document.getElementById('paramDuration').value = '30';
          document.getElementById('paramStyle').value = 'straight';
          document.getElementById('paramGoal').value = 'strength';
          handleGenerateWorkout('bb_hybrid', 'kolay hareketler olsun');
          const begWorkout = currentGeneratedWorkout;
          const begHasAdvanced = (begWorkout && begWorkout.exercises || []).some(e => getExerciseDifficultyLevel(e) === 'advanced');
          const strengthSchemeSets = begWorkout && begWorkout.scheme ? begWorkout.scheme.sets : 0;

          // Ekipmansız Göğüs ve Sırt + Direnç Bandı testi
          selectedEquipments = ['bodyweight'];
          selectedSplits = ['iso_chest'];
          handleGenerateWorkout('bb_hybrid', '');
          const bwChestCount = (currentGeneratedWorkout && currentGeneratedWorkout.exercises || []).length;

          selectedSplits = ['iso_back'];
          handleGenerateWorkout('bb_hybrid', '');
          const bwBackCount = (currentGeneratedWorkout && currentGeneratedWorkout.exercises || []).length;

          selectedEquipments = ['resistance_band'];
          selectedSplits = ['full_body'];
          handleGenerateWorkout('bb_hybrid', '');
          const rbCount = (currentGeneratedWorkout && currentGeneratedWorkout.exercises || []).length;

          // Boş programda finisher null kontrolü (ör. ekipmansız omuz)
          selectedEquipments = ['barbell'];
          selectedSplits = ['iso_chest'];
          handleGenerateWorkout('bb_hybrid', '');
          const emptyFinisher = (currentGeneratedWorkout && currentGeneratedWorkout.exercises && currentGeneratedWorkout.exercises.length === 0)
            ? currentGeneratedWorkout.finisher
            : 'SKIP';

          // flow_complex geri yükleme kontrolü
          selectedEquipments = ['kettlebell', 'bodyweight'];
          document.getElementById('paramDuration').value = '45';
          document.getElementById('paramStyle').value = 'straight';
          setAiGeneratorScope('flow_complex');
          setAiGeneratorScope('single');
          const restoredEquipOk = selectedEquipments.includes('kettlebell') && selectedEquipments.includes('bodyweight');
          const restoredDur = document.getElementById('paramDuration').value;

          // Haftalık unlimited NaN kontrolü
          selectedEquipments = [...ALL_EQUIPMENT_KEYS];
          document.getElementById('paramDuration').value = 'unlimited';
          applyAiWeeklySchedule('upper_lower_full');
          const wkDurVal = document.getElementById('aiModalDurationSelect').value;

          return {
            dizExcl: w1.excludedIds.size,
            belExcl: w2.excludedIds.size,
            omuzDostuFocusHasOmuz: w3.focusMuscles.includes('omuz'),
            omuzDostuExcl: w3.excludedIds.size,
            belYormadanExcl: w4.excludedIds.size,
            bilekExcl: w5.excludedIds.size,
            begHasAdvanced,
            strengthSchemeSets,
            bwChestCount,
            bwBackCount,
            rbCount,
            emptyFinisher,
            restoredEquipOk,
            restoredDur,
            wkDurVal
          };
        })()`, ctx);

        const ok = Boolean(
          res.dizExcl >= 10 &&
          res.belExcl >= 10 &&
          res.omuzDostuFocusHasOmuz === false &&
          res.omuzDostuExcl >= 10 &&
          res.belYormadanExcl >= 10 &&
          res.bilekExcl >= 10 &&
          res.begHasAdvanced === false &&
          res.strengthSchemeSets === 4 &&
          res.bwChestCount >= 1 &&
          res.bwBackCount >= 2 &&
          res.rbCount >= 3 &&
          (res.emptyFinisher === null || res.emptyFinisher === 'SKIP') &&
          res.restoredEquipOk === true &&
          res.restoredDur === '45' &&
          res.wkDurVal !== 'NaN'
        );
        return { ok, actual: JSON.stringify(res) };
      }
    },
    {
      id: 'T85',
      owner: 'generator-guard',
      title: 'Yapay Zekâ Koçu Kapsam Sınırı, Haftalık Yönlendirme, Çoklu Ağrı Yayılımı & Ortam/Sağlık Kuralları',
      expected: 'Konu dışı sohbete sabit destek sınırı uyarısı, koçtan haftalık plan [1,3,5], "ve" ile diz+bel çoklu eleme, sessiz/denge/tansiyon/skolyoz elemeleri, dünkü tekrar izni, açık kardiyo ve katalog dışı uyarı',
      run: async () => {
        const ctx = createAppVmSandbox(moduleSources, dbText);
        const res = await vm.runInContext(`(async () => {
          const offWish = parseUserWishConstraints('Antrenman sonrası ne yemeliyim?');
          const mobWish = parseUserWishConstraints('Sadece 20 dk mobilite ve esneme programı yap');
          const wkWish = parseUserWishConstraints('Pazartesi Çarşamba Cuma 3 günlük haftalık program hazırla');
          const multiPain = parseUserWishConstraints('Dizim ve belim ağrıyor ama bacak çalışmak istiyorum');
          const quietWish = parseUserWishConstraints('Otel odasındayım sessiz olsun zıplama olmasın');
          const balWish = parseUserWishConstraints('65 yaşındayım dengem zayıf tek bacak hareket olmasın');
          const bpWish = parseUserWishConstraints('Yüksek tansiyonum var başım dönmesin ağır ıkınma olmasın');
          const scolWish = parseUserWishConstraints('Skolyozum var omurgaya asimetrik yük binmesin');
          const repWish = parseUserWishConstraints('Dünkü antrenmandaki hareketlerin aynısını tekrar yapmak istiyorum');
          const cardWish = parseUserWishConstraints('Sadece koşu ve kürek içeren 30 dk kardiyo programı kur');
          const missWish = parseUserWishConstraints('Hip Thrust ve Leg Press içeren bacak günü yap');

          resetAiCoachThread();
          await sendAiCoachMessage('Antrenman sonrası ne yemeliyim?');
          const offCoachMsgs = (window.aiCoachState && window.aiCoachState.messages) || [];
          const offReply = offCoachMsgs.length ? offCoachMsgs[offCoachMsgs.length - 1] : null;

          resetAiCoachThread();
          await sendAiCoachMessage('Pazartesi Çarşamba Cuma 3 günlük haftalık program hazırla');
          const wkPlanDays = (window.pendingAiWeeklyPlan && Array.isArray(window.pendingAiWeeklyPlan.days))
            ? window.pendingAiWeeklyPlan.days.map(d => d.dayIdx)
            : [];

          selectedEquipments = [...ALL_EQUIPMENT_KEYS];
          const cardioCat = buildCompactCatalogForAiPrompt(cardWish, 180);
          const hasRunningInCardio = cardioCat.some(e => e.id === 'cond_running');

          return {
            isOffTopic: offWish.isOffTopicQuery,
            offReplyText: offReply ? offReply.text : '',
            offReplyKind: offReply ? offReply.kind : '',
            wantsMob: mobWish.wantsMobilityOnly,
            wantsWk: wkWish.wantsWeeklyPlan,
            wkPlanDays,
            multiPainFilters: multiPain.appliedFilters.length,
            multiPainExcl: multiPain.excludedIds.size,
            quietExcl: quietWish.excludedIds.size,
            balExcl: balWish.excludedIds.size,
            bpExcl: bpWish.excludedIds.size,
            scolExcl: scolWish.excludedIds.size,
            repPrev: repWish.wantsRepeatPrevWorkout,
            hasRunningInCardio,
            missingReqs: missWish.missingCatalogRequests
          };
        })()`, ctx);

        const ok = Boolean(
          res.isOffTopic === true &&
          res.offReplyKind === 'decline' &&
          res.offReplyText === 'Ben sadece program hareketleri konusunda destek verebiliyorum.' &&
          res.wantsMob === true &&
          res.wantsWk === true &&
          JSON.stringify(res.wkPlanDays) === JSON.stringify([1, 3, 5]) &&
          res.multiPainFilters >= 2 &&
          res.multiPainExcl >= 25 &&
          res.quietExcl >= 5 &&
          res.balExcl >= 6 &&
          res.bpExcl >= 6 &&
          res.scolExcl >= 6 &&
          res.repPrev === true &&
          res.hasRunningInCardio === true &&
          Array.isArray(res.missingReqs) && res.missingReqs.includes('Hip Thrust') && res.missingReqs.includes('Leg Press')
        );
        return { ok, actual: JSON.stringify(res) };
      }
    },
    {
      id: 'T86',
      owner: 'generator-guard',
      title: 'Geçmiş Odaklı Yorgunluk Yükü Motoru (7+ Gün Zor Başlangıç, Sonraki Seansta Kas Yumuşatma) & %100 Fonksiyonel Fitness Butonu',
      expected: '8 gün önceki geçmişte isFreshStart=true + en az 1 high yüklü hareket; dün omuzda high yük varsa sonraki omuzda high seçilmez; Fonksiyonel Önceliklendir aktifken hem klasik hem koç kataloğu %100 fonksiyonel',
      run: () => {
        const ctx = createAppVmSandbox(moduleSources, dbText);
        const res = vm.runInContext(`(() => {
          const nowMs = new Date('2026-12-26T12:00:00Z').getTime();
          __mockNowMs = nowMs;
          selectedEquipments = [...ALL_EQUIPMENT_KEYS];
          document.getElementById('paramDuration').value = '45';
          document.getElementById('paramStyle').value = 'straight';
          document.getElementById('paramGoal').value = 'hypertrophy';

          // 1. 8 gün önceki antrenman -> isFreshStart=true ve high yüklü hareket gelmeli
          const eightDaysAgo = nowMs - (8 * 24 * 3600 * 1000);
          setWorkoutLogs([{
            id: 'log_old_8d',
            date: toIsoDateKeyLocal(new Date(eightDaysAgo)),
            timestamp: eightDaysAgo,
            program: 'Eski Omuz',
            exercises: [{ id: 'db_overhead_press', name: 'Dambıl Omuz Press', sets: [{ weight: 15, reps: 10, completed: true }] }]
          }]);
          const rec8d = getRecentLoadRecoveryProfile(nowMs);
          selectedSplits = ['iso_shoulders'];
          handleGenerateWorkout('bb_hybrid', '');
          const ex8d = (currentGeneratedWorkout && currentGeneratedWorkout.exercises) || [];
          const hasHighAfter8d = ex8d.some(e => getExerciseFatigueLoad(e) === 'high');

          // 2. Dün (24s önce) omuzda high yüklü hareket -> sonraki günde omuz için high yüklü hareket elenir
          const oneDayAgo = nowMs - (24 * 3600 * 1000);
          setWorkoutLogs([{
            id: 'log_yest_sh',
            date: toIsoDateKeyLocal(new Date(oneDayAgo)),
            timestamp: oneDayAgo,
            program: 'Dünkü Omuz',
            exercises: [{ id: 'db_overhead_press', name: 'Dambıl Omuz Press', sets: [{ weight: 15, reps: 10, completed: true }] }]
          }]);
          const rec1d = getRecentLoadRecoveryProfile(nowMs);
          selectedSplits = ['iso_shoulders'];
          handleGenerateWorkout('bb_hybrid', '');
          const ex1d = (currentGeneratedWorkout && currentGeneratedWorkout.exercises) || [];
          const anyHighOnSoftenedShoulders = ex1d.some(e => getExerciseFatigueLoad(e) === 'high');

          // 3. Fonksiyonel Fitness Önceliklendir açık -> %100 fonksiyonel
          setWorkoutLogs([]);
          toggleGeneratorFunctionalOnly(true);
          selectedSplits = ['full_body'];
          handleGenerateWorkout('bb_hybrid', '');
          const funcExs = (currentGeneratedWorkout && currentGeneratedWorkout.exercises) || [];
          const allGenFunc = funcExs.length >= 4 && funcExs.every(e => isFunctionalFitnessExercise(e));
          const aiCatFunc = buildCompactCatalogForAiPrompt(null, 180);
          const allAiCatFunc = aiCatFunc.length >= 10 && aiCatFunc.every(e => isFunctionalFitnessExercise(e));
          toggleGeneratorFunctionalOnly(false);

          return {
            fresh8d: rec8d.isFreshStart,
            hasHighAfter8d,
            fresh1d: rec1d.isFreshStart,
            softenHasShoulders: rec1d.softenMuscleGroups.has('shoulders'),
            ex1dCount: ex1d.length,
            anyHighOnSoftenedShoulders,
            allGenFunc,
            allAiCatFunc
          };
        })()`, ctx);

        const ok = Boolean(
          res.fresh8d === true &&
          res.hasHighAfter8d === true &&
          res.fresh1d === false &&
          res.softenHasShoulders === true &&
          res.ex1dCount >= 1 &&
          res.anyHighOnSoftenedShoulders === false &&
          res.allGenFunc === true &&
          res.allAiCatFunc === true
        );
        return { ok, actual: JSON.stringify(res) };
      }
    },
    {
      id: 'T87',
      owner: 'generator-guard',
      title: 'Evrensel Biyomekanik Profil, 12 Kurallı Katı Süperset, Otomatik Stüdyo/Kütüphane Sırası, Elle Sıra Kilidi & Sessiz AI Sıra Güvenlik Kapısı',
      expected: 'Doğru sınıflandırma (walking_lunge T2, chest_supported_row axial 0, glute_bridge_chest_press T2, db_snatch/thruster T1), 12 katı süperset kuralı, slot-0 çift kurtarma + set eşitleme, paced_conditioning doğru sıra, Stüdyo/Kütüphane oto-sıra, move/defer + bridge kilidi ve AI öneri kapısı kabul/reddi',
      run: () => {
        const ctx = createAppVmSandbox(moduleSources, dbText);
        const res = vm.runInContext(`(() => {
          const byId = (id) => EXERCISES_DB.find(e => e.id === id);

          // 1. Sınıflandırma doğruluğu
          const walkProf = getExerciseBiomechOrderProfile(byId('db_walking_lunge'));
          const csRowProf = getExerciseBiomechOrderProfile(byId('db_chest_supported_row'));
          const csRowVec = getExerciseAngleVector(byId('db_chest_supported_row'));
          const gbpProf = getExerciseBiomechOrderProfile(byId('db_glute_bridge_chest_press'));
          const snatchProf = getExerciseBiomechOrderProfile(byId('db_snatch'));
          const thrusterProf = getExerciseBiomechOrderProfile(byId('db_thruster'));
          const lungeTwistProf = getExerciseBiomechOrderProfile(byId('lunge_with_twist'));
          const classOk = (
            walkProf.tier === 2 && !walkProf.isCardioLike &&
            csRowProf.axialLoad === 0 && csRowVec === 'pull_horiz_supported_back' &&
            gbpProf.tier === 2 && gbpProf.majorGroup === 'chest' &&
            snatchProf.tier === 1 && thrusterProf.tier === 1 && lungeTwistProf.tier === 2
          );

          // 2. Katı 12 kurallı süperset matrisi (A1 kararı)
          const bannedPairs = [
            ['mach_cable_crossover', 'mach_pec_deck'],
            ['bb_bench_press', 'bb_bent_over_row'],
            ['db_overhead_press', 'mach_lat_pulldown'],
            ['db_rdl', 'db_saw_row'],
            ['db_bulgarian_squat', 'bw_hip_bridge'],
            ['db_russian_twist', 'bw_hollow_body'],
            ['bw_mountain_climber', 'bw_seated_leg_overs'],
            ['bb_bench_press', 'bb_incline_bench'],
            ['db_goblet_squat', 'db_rdl'],
            ['db_bench_press', 'bw_plank']
          ];
          const allowedPairs = [
            ['db_bench_press', 'bw_pullup'],
            ['db_saw_row', 'db_goblet_squat'],
            ['mach_leg_extension', 'mach_leg_curl'],
            ['db_russian_twist', 'bw_hanging_knee_raise']
          ];
          const bannedAllFalse = bannedPairs.every(([a, b]) => !isSupersetPairValid(byId(a), byId(b)));
          const allowedAllTrue = allowedPairs.every(([a, b]) => isSupersetPairValid(byId(a), byId(b)));

          // 3. Slot-0 çift kurtarma & set sayısı eşitleme
          const slot0Set = [
            Object.assign({}, byId('db_saw_row'), { targetSets: 4, targetReps: '10' }),
            Object.assign({}, byId('db_goblet_squat'), { targetSets: 3, targetReps: '10' }),
            Object.assign({}, byId('db_lateral_raise'), { targetSets: 3, targetReps: '12' }),
            Object.assign({}, byId('db_biceps_curl'), { targetSets: 3, targetReps: '12' }),
            Object.assign({}, byId('db_farmers_walk'), { targetSets: 3, targetReps: '40 sn' })
          ];
          const slot0Out = assignAcademicBlockStructure(slot0Set, 'superset', { sets: 3, reps: '10', rest: 60 });
          const slot0Pairs = slot0Out.filter(e => e.blockType === 'superset' && e.supersetRole === 1);
          const slot0SetEq = slot0Pairs.every(a => {
            const b = slot0Out[a.supersetPartnerIdx];
            return b && a.targetSets === b.targetSets;
          });

          // 4. paced_conditioning ağır hareketi kardiyo/karın önüne alır
          selectedEquipments = [...ALL_EQUIPMENT_KEYS];
          selectedSplits = ['full_body'];
          document.getElementById('paramDuration').value = '45';
          document.getElementById('paramStyle').value = 'paced_conditioning';
          handleGenerateWorkout('bb_hybrid', '');
          const pcExs = (currentGeneratedWorkout && currentGeneratedWorkout.exercises) || [];
          const pcMetrics = evaluateWorkoutOrderMetrics(pcExs, 'paced_conditioning');
          const pcOk = pcExs.length >= 3 && pcMetrics.tierInversions === 0 && pcMetrics.b2Violations === 0 && pcMetrics.coreCardioBeforeLift === 0;

          // 5. Canlı elle taşıma/erteleme korunumu + bridge-customs kilidi
          const manInit = ['bb_bench_press', 'bw_pullup', 'db_biceps_curl', 'bw_plank'].map(id => Object.assign({}, byId(id), { targetSets: 3, targetReps: '10' }));
          activeWorkoutSession = {
            id: 't87_man', title: 'M', style: 'superset', scheme: { sets: 3, reps: '10', rest: 60 },
            exercises: assignAcademicBlockStructure(manInit, 'superset', { sets: 3, reps: '10', rest: 60 })
          };
          deferExerciseToEnd('bb_bench_press');
          const deferOk = activeWorkoutSession.manualOrderLocked === true && activeWorkoutSession.exercises[activeWorkoutSession.exercises.length - 1].id === 'bb_bench_press';
          moveExerciseOrder('bw_plank', -1);
          const moveOk = activeWorkoutSession.exercises.findIndex(e => e.id === 'bw_plank') < activeWorkoutSession.exercises.findIndex(e => e.id === 'bb_bench_press');
          const bridgeManual = window.CelikBridgeCustoms.sanitizeGeneratedWorkoutPayload({
            id: 't87_bm', style: 'superset', manualOrderLocked: true,
            exercises: ['bw_plank', 'bb_bench_press'].map(id => Object.assign({}, byId(id), { targetSets: 3, targetReps: '10' }))
          });
          const bridgeAi = window.CelikBridgeCustoms.sanitizeGeneratedWorkoutPayload({
            id: 't87_ba', style: 'superset', aiOrderApplied: true,
            exercises: ['bw_plank', 'bb_bench_press'].map(id => Object.assign({}, byId(id), { targetSets: 3, targetReps: '10' }))
          });
          const bridgeUnlocked = window.CelikBridgeCustoms.sanitizeGeneratedWorkoutPayload({
            id: 't87_bu', style: 'superset',
            exercises: ['bw_plank', 'bb_bench_press'].map(id => Object.assign({}, byId(id), { targetSets: 3, targetReps: '10' }))
          });
          const bridgeLockOk = (
            bridgeManual.exercises[0].id === 'bw_plank' &&
            bridgeAi.exercises[0].id === 'bw_plank' &&
            bridgeUnlocked.exercises[0].id === 'bb_bench_press'
          );

          // 6. Stüdyo Başlat & Kütüphane Kaydet otomatik sıralama
          customRoutineState = {
            exercises: ['bw_plank', 'db_biceps_curl', 'db_bench_press'].map(id => ({ exId: id, sets: 3, reps: '10', weight: '' })),
            editingDayIdx: null, editingProgramId: null
          };
          startActiveWorkoutFromCustom();
          const studioAutoSorted = activeWorkoutSession.exercises[0].id === 'db_bench_press' && activeWorkoutSession.exercises[2].id === 'bw_plank';
          const libDraft = {
            style: 'straight', scheme: { sets: 3, reps: '10', rest: 60 },
            exercises: ['bw_plank', 'db_biceps_curl', 'db_bench_press'].map(id => Object.assign({}, byId(id), { targetSets: 3, targetReps: '10' }))
          };
          const libPersisted = buildPersistedProgramFromDraft({}, libDraft, 't87_lib', 'Test');
          const libAutoSorted = libPersisted.exercises[0].id === 'db_bench_press' && libPersisted.exercises[2].id === 'bw_plank';

          // 7. AI sıra/süperset güvenlik kapısı (kötü öneriyi reddet, iyi öneriyi kabul et)
          const aiBase = ['bb_bench_press', 'bw_pullup', 'db_goblet_squat', 'bw_plank'].map(id => Object.assign({}, byId(id), { targetSets: 3, targetReps: '10' }));
          const aiBadOrder = validateAiOrderingProposal(aiBase, 'superset', ['bw_plank', 'bb_bench_press', 'bw_pullup', 'db_goblet_squat'], null);
          const aiBadPair = validateAiOrderingProposal(aiBase, 'superset', ['bb_bench_press', 'bw_pullup', 'db_goblet_squat', 'bw_plank'], [['db_goblet_squat', 'bw_plank']]);
          const aiBadId = validateAiOrderingProposal(aiBase, 'superset', ['bb_bench_press', 'fake_id', 'db_goblet_squat', 'bw_plank'], null);
          const aiGood = validateAiOrderingProposal(aiBase, 'superset', ['bb_bench_press', 'bw_pullup', 'db_goblet_squat', 'bw_plank'], [['bb_bench_press', 'bw_pullup']]);
          const aiGateOk = !aiBadOrder.ok && !aiBadPair.ok && !aiBadId.ok && aiGood.ok && aiGood.explicitPairs.length === 1;

          // 8. Üretici superset+superset_intense+superset_light & official day1/day3 temizlik
          document.getElementById('paramStyle').value = 'superset';
          selectedSplits = ['full_body'];
          let genClean = true;
          for (const st of ['straight', 'superset', 'superset_light', 'superset_intense']) {
            document.getElementById('paramStyle').value = st;
            handleGenerateWorkout('bb_hybrid', '');
            const exs = (currentGeneratedWorkout && currentGeneratedWorkout.exercises) || [];
            const m = evaluateWorkoutOrderMetrics(exs, st);
            if (m.tierInversions > 0 || m.b2Violations > 0 || m.invalidPairs > 0 || m.calfBeforeOther > 0 || m.coreCardioBeforeLift > 0) {
              genClean = false;
            }
          }
          const d1Off = getWorkoutDetailsForPlan({ id: 'celik_kodu_day1', type: 'official' });
          const d1Metrics = evaluateWorkoutOrderMetrics(d1Off.exercises, d1Off.style);
          const d1Ok = d1Metrics.tierInversions === 0 && d1Metrics.invalidPairs === 0 && d1Metrics.b2Violations === 0;

          return { classOk, bannedAllFalse, allowedAllTrue, slot0PairsLen: slot0Pairs.length, slot0SetEq, pcOk, deferOk, moveOk, bridgeLockOk, studioAutoSorted, libAutoSorted, aiGateOk, genClean, d1Ok };
        })()`, ctx);
        const ok = Boolean(
          res.classOk && res.bannedAllFalse && res.allowedAllTrue &&
          res.slot0PairsLen >= 1 && res.slot0SetEq && res.pcOk &&
          res.deferOk && res.moveOk && res.bridgeLockOk &&
          res.studioAutoSorted && res.libAutoSorted && res.aiGateOk &&
          res.genClean && res.d1Ok
        );
        return { ok, actual: JSON.stringify(res) };
      }
    },
    {
      id: 'T88',
      owner: 'generator-guard',
      title: 'Varsayılan Yakın Zaman Kas Kilidi: Aynı Gün (6s) + Dünkü Birincil 31 Alt Kasın Şartlı İfade Aramadan Klasik ve AI Kapılarında Engellenmesi',
      expected: 'Aynı gün 6s önceki göğüs/omuz/triceps sonrası akşam full_body 0 alt kas çakışması; boş özel notla AI çıktısında dünkü göğüs/triceps otomatik elenir (0 çakışma) + fatigueWarning; AI kataloğundan düşer; açık tekrar isteğinde izin verilir',
      run: () => {
        const ctx = createAppVmSandbox(moduleSources, dbText);
        const res = vm.runInContext(`(() => {
          const byId = (id) => EXERCISES_DB.find(e => e.id === id);
          const getPrim31Set = (exs) => {
            const s = new Set();
            (exs || []).forEach(e => {
              const dbEx = byId(e.id) || e;
              const anat = getExerciseAnatomy(dbEx);
              (anat && Array.isArray(anat.primarySubKeys) ? anat.primarySubKeys : []).forEach(k => s.add(k));
            });
            return s;
          };
          const baseMs = new Date('2026-12-29T18:00:00+03:00').getTime();
          __mockNowMs = baseMs;
          selectedEquipments = [...ALL_EQUIPMENT_KEYS];
          selectedSplits = ['full_body'];
          document.getElementById('paramDuration').value = '45';
          document.getElementById('paramStyle').value = 'superset';

          // 1. Aynı gün 6 saat önce Göğüs+Omuz+Triceps
          const pushIds = ['bb_bench_press', 'db_incline_press', 'db_overhead_press', 'mach_triceps_pushdown'];
          const push31 = getPrim31Set(pushIds.map(byId));
          setWorkoutLogs([{
            id: 't88_today',
            date: '2026-12-29',
            timestamp: baseMs - 6 * 3600000,
            program: 'Sabah İtiş',
            exercises: pushIds.map(id => ({ id, name: byId(id).name, sets: [{ weight: 20, reps: 10, completed: true }, { weight: 20, reps: 10, completed: true }, { weight: 20, reps: 10, completed: true }] }))
          }]);
          handleGenerateWorkout('bb_hybrid', '');
          const sameDayExs = (currentGeneratedWorkout && currentGeneratedWorkout.exercises) || [];
          const sameDayOverlap = [...getPrim31Set(sameDayExs)].filter(k => push31.has(k));

          // 2. Dün Göğüs+Omuz+Triceps -> BOŞ notla (eksik kasları çalıştır DEMEDEN) AI doğrulama kapısı
          setWorkoutLogs([{
            id: 't88_yest',
            date: '2026-12-28',
            timestamp: baseMs - 24 * 3600000,
            program: 'Dün İtiş',
            exercises: pushIds.map(id => ({ id, name: byId(id).name, sets: [{ weight: 20, reps: 10, completed: true }, { weight: 20, reps: 10, completed: true }, { weight: 20, reps: 10, completed: true }] }))
          }]);
          const aiBadInput = [
            { id: 'db_bench_press', targetSets: 3, targetReps: '10' },
            { id: 'bw_classic_pushup', targetSets: 3, targetReps: '12' },
            { id: 'mach_pec_deck', targetSets: 3, targetReps: '12' },
            { id: 'db_triceps_overhead', targetSets: 3, targetReps: '12' },
            { id: 'db_goblet_squat', targetSets: 3, targetReps: '10' }
          ];
          const wAiDefault = buildValidatedAiWorkoutFromSelection(
            { title: 'AI Normal', exercises: aiBadInput },
            { style: 'superset', requestedDurationMin: 45, splits: ['full_body'], wishParsed: parseUserWishConstraints(''), catalog: EXERCISES_DB, isRevision: false }
          );
          const aiDefaultOverlap = [...getPrim31Set(wAiDefault ? wAiDefault.exercises : [])].filter(k => push31.has(k));

          // 3. AI katalog filtresi blockedSubKeys31 verildiğinde dünkü birincil kasları çıkarmalı
          const yCtx = getRecentAndScheduledMuscleContext({ referenceTimeMs: baseMs });
          const aiCat = buildCompactCatalogForAiPrompt(parseUserWishConstraints(''), 180, { blockedSubKeys31: yCtx.adjacentPrevDaySubKeys31 });
          const aiCatOverlap = [...getPrim31Set(aiCat)].filter(k => yCtx.adjacentPrevDaySubKeys31.has(k));

          // 4. Açıkça tekrar istenirse engellememeli
          const wRepeat = buildValidatedAiWorkoutFromSelection(
            { title: 'AI Tekrar', exercises: aiBadInput },
            { style: 'superset', requestedDurationMin: 45, splits: ['full_body'], wishParsed: parseUserWishConstraints('Dünkü antrenmandaki hareketlerin aynısını tekrar yapmak istiyorum'), catalog: EXERCISES_DB, isRevision: false }
          );
          const repeatKeptBench = Boolean(wRepeat && wRepeat.exercises.some(e => e.id === 'db_bench_press'));

          return {
            sameDayCount: sameDayExs.length,
            sameDayOverlapLen: sameDayOverlap.length,
            aiDefaultCount: wAiDefault ? wAiDefault.exercises.length : 0,
            aiDefaultOverlapLen: aiDefaultOverlap.length,
            aiDefaultWarn: Boolean(wAiDefault && wAiDefault.fatigueWarning),
            aiDefaultBlockedSaved: Boolean(wAiDefault && wAiDefault.historyContext && wAiDefault.historyContext.adjacentBlockedSubKeys31.length > 0),
            aiCatCount: aiCat.length,
            aiCatOverlapLen: aiCatOverlap.length,
            repeatKeptBench
          };
        })()`, ctx);
        const ok = Boolean(
          res.sameDayCount >= 4 && res.sameDayOverlapLen === 0 &&
          res.aiDefaultCount >= 4 && res.aiDefaultOverlapLen === 0 &&
          res.aiDefaultWarn && res.aiDefaultBlockedSaved &&
          res.aiCatCount >= 20 && res.aiCatOverlapLen === 0 &&
          res.repeatKeptBench === true
        );
        return { ok, actual: JSON.stringify(res) };
      }
    },
    {
      id: 'T89',
      owner: 'library-guard',
      title: 'Bar ve Plaka Alet Ayrımı, Çoklu İşaretleme ve Tekli Filtre İzolasyonu',
      expected: '11 barbell hareketi Bar+Plaka, 4 plaka hareketi (Plaka Squat & Halo, Dizden Adımlı Plaka Pres, Dizden Çömelmeli Plaka Dönüş, Plaka Step-Up & Omuz Presi) Plaka işaretli olur; Plaka filtresi barlıları dışlar; yönetici Bar ve Plaka bağımsız düzenler',
      run: async () => {
        ctx.__seedState();
        const res = await vm.runInContext(`(async () => {
          const keysOk = Array.isArray(ALL_EQUIPMENT_KEYS)
            && ALL_EQUIPMENT_KEYS.length === 11
            && ALL_EQUIPMENT_KEYS.includes('barbell')
            && ALL_EQUIPMENT_KEYS.includes('plate')
            && EQUIPMENT_DISPLAY_NAMES.barbell === 'Bar'
            && EQUIPMENT_DISPLAY_NAMES.plate === 'Plaka';

          const purePlateIds = [
            'db_plate_squat_halo',
            'half_kneeling_plate_press',
            'kneeling_plate_twist',
            'step_up_press'
          ];
          const barbellIds = [
            'bb_bench_press',
            'bb_incline_bench',
            'bb_overhead_press',
            'bb_rdl',
            'bb_bent_over_row',
            'bb_biceps_curl',
            'bb_close_grip_bench',
            'bb_thruster',
            'bb_hang_power_clean',
            'bb_push_press',
            'bb_landmine_squat_press'
          ];

          const purePlateReqsOk = purePlateIds.every(id => {
            const ex = EXERCISES_DB.find(e => e.id === id);
            const reqs = ex ? getExerciseRequiredEquipments(ex) : [];
            if (id === 'step_up_press') {
              return reqs.includes('plate') && reqs.includes('bench') && !reqs.includes('barbell') && formatExerciseEquipmentText(ex) === 'Plaka + Sehpa';
            }
            return reqs.length === 1 && reqs[0] === 'plate' && formatExerciseEquipmentText(ex) === 'Plaka';
          });

          const barbellReqsOk = barbellIds.every(id => {
            const ex = EXERCISES_DB.find(e => e.id === id);
            const reqs = ex ? getExerciseRequiredEquipments(ex) : [];
            const needsBench = ['bb_bench_press', 'bb_incline_bench', 'bb_overhead_press', 'bb_close_grip_bench'].includes(id);
            return reqs.includes('barbell') && reqs.includes('plate') && (!needsBench || reqs.includes('bench'));
          });

          const plateOnlyAllows3 = ['db_plate_squat_halo', 'half_kneeling_plate_press', 'kneeling_plate_twist']
            .every(id => isExerciseEquipmentAvailable(EXERCISES_DB.find(e => e.id === id), ['plate', 'bodyweight']));
          const stepUpNeedsBenchToo = !isExerciseEquipmentAvailable(EXERCISES_DB.find(e => e.id === 'step_up_press'), ['plate', 'bodyweight'])
            && isExerciseEquipmentAvailable(EXERCISES_DB.find(e => e.id === 'step_up_press'), ['plate', 'bench', 'bodyweight']);
          const plateOnlyBlocksAll11Bb = barbellIds.every(id => !isExerciseEquipmentAvailable(EXERCISES_DB.find(e => e.id === id), ['plate', 'bodyweight']));
          const barOnlyBlocksAll11Bb = barbellIds.every(id => !isExerciseEquipmentAvailable(EXERCISES_DB.find(e => e.id === id), ['barbell', 'bodyweight']));
          const barAndPlateAllowsAll11Bb = barbellIds.every(id => isExerciseEquipmentAvailable(EXERCISES_DB.find(e => e.id === id), ['barbell', 'plate', 'bench', 'bodyweight']));

          selectedEquipments = ['plate', 'bodyweight'];
          selectedSplits = ['full_body'];
          handleGenerateWorkout('bb_hybrid', '');
          const genPlateOnlyHasBb = Boolean(currentGeneratedWorkout && Array.isArray(currentGeneratedWorkout.exercises)
            && currentGeneratedWorkout.exercises.some(e => barbellIds.includes(e.id)));

          const plateFilterHits = EXERCISES_DB.filter(ex => matchesExerciseEquipmentFilter(ex, 'plate')).map(e => e.id);
          const barFilterHits = EXERCISES_DB.filter(ex => matchesExerciseEquipmentFilter(ex, 'barbell')).map(e => e.id);
          const plateFilterIsolated = purePlateIds.every(id => plateFilterHits.includes(id))
            && barbellIds.every(id => !plateFilterHits.includes(id))
            && !matchesExerciseEquipmentFilter(EXERCISES_DB.find(e => e.id === 'db_plate_squat_halo'), 'dumbbell')
            && !matchesExerciseEquipmentFilter(EXERCISES_DB.find(e => e.id === 'step_up_press'), 'dumbbell');
          const barFilterHasAll11 = barbellIds.every(id => barFilterHits.includes(id))
            && purePlateIds.every(id => !barFilterHits.includes(id));

          // Kütüphane ve seçicilerde filtre doğrulaması
          const libEquipSel = document.getElementById('libExEquipFilter');
          let libPlateCount = -1;
          let libPlateHasBb = false;
          if (libEquipSel) {
            switchLibraryExerciseMode('fitness');
            libEquipSel.value = 'plate';
            renderLibraryExerciseCatalog();
            const fitPlateHtml = String(document.getElementById('libExercisesCatalogGrid')?.innerHTML || '');
            switchLibraryExerciseMode('functional');
            renderLibraryExerciseCatalog();
            const funcPlateHtml = String(document.getElementById('libExercisesCatalogGrid')?.innerHTML || '');
            const combinedHtml = fitPlateHtml + funcPlateHtml;
            libPlateHasBb = barbellIds.some(id => combinedHtml.includes('data-lib-ex-id="' + id + '"'));
            libPlateCount = purePlateIds.filter(id => combinedHtml.includes('data-lib-ex-id="' + id + '"')).length;
            libEquipSel.value = 'all';
            switchLibraryExerciseMode('fitness');
            renderLibraryExerciseCatalog();
          }

          // Yönetici düzenleme penceresinde Bar ve Plaka bağımsız düzenleme + bulut birleştirme + sıfırlama
          const prevSess = getSession();
          setSession({ userId: 'usr_admin', username: 'admin', name: 'Admin', role: 'admin', authVerified: true, status: 'approved' });
          syncLibraryViewModeAccess();
          const modalOpened = openLibExerciseEditModal('bb_rdl') === true;
          const modalBodyHtml = String(document.getElementById('libEditModalBody')?.innerHTML || '');
          const modalHasBothChips = modalBodyHtml.includes("'barbell'") && modalBodyHtml.includes("'plate'");
          toggleLibEditDraftEquipment('bb_rdl', 'plate'); // remove plate, keep barbell only
          await saveLibEditCard('bb_rdl');
          const editedRdlReqs = getExerciseRequiredEquipments(EXERCISES_DB.find(e => e.id === 'bb_rdl'));
          const barOnlyEditOk = editedRdlReqs.includes('barbell') && !editedRdlReqs.includes('plate');

          const savedOv = getStoredAdminCatalogOverrides();
          window.applyCloudMasterCatalogPayload({
            version: 999,
            exercises: EXERCISES_DB.slice(0, 10),
            exerciseOverridesJson: JSON.stringify(savedOv)
          }, false);
          const survivedCloud = getExerciseRequiredEquipments(EXERCISES_DB.find(e => e.id === 'bb_rdl'));
          const survivedCloudOk = survivedCloud.includes('barbell') && !survivedCloud.includes('plate');

          await resetLibEditCard('bb_rdl');
          const restoredRdlReqs = getExerciseRequiredEquipments(EXERCISES_DB.find(e => e.id === 'bb_rdl'));
          const resetOk = restoredRdlReqs.includes('barbell') && restoredRdlReqs.includes('plate');

          if (prevSess) setSession(prevSess);
          syncLibraryViewModeAccess();
          selectedEquipments = [...ALL_EQUIPMENT_KEYS];

          return {
            keysOk, purePlateReqsOk, barbellReqsOk,
            plateOnlyAllows3, stepUpNeedsBenchToo, plateOnlyBlocksAll11Bb, barOnlyBlocksAll11Bb, barAndPlateAllowsAll11Bb,
            genPlateOnlyHasBb, plateFilterIsolated, barFilterHasAll11,
            libPlateCount, libPlateHasBb,
            modalOpened, modalHasBothChips, barOnlyEditOk, survivedCloudOk, resetOk
          };
        })()`, ctx);
        const ok = Boolean(
          res.keysOk && res.purePlateReqsOk && res.barbellReqsOk &&
          res.plateOnlyAllows3 && res.stepUpNeedsBenchToo && res.plateOnlyBlocksAll11Bb && res.barOnlyBlocksAll11Bb && res.barAndPlateAllowsAll11Bb &&
          res.genPlateOnlyHasBb === false && res.plateFilterIsolated && res.barFilterHasAll11 &&
          res.libPlateCount === 4 && res.libPlateHasBb === false &&
          res.modalOpened && res.modalHasBothChips && res.barOnlyEditOk && res.survivedCloudOk && res.resetOk
        );
        return { ok, actual: JSON.stringify(res) };
      }
    },
    {
      id: 'T90',
      owner: 'library-guard',
      title: '118 Hareket Görsel-Alet Uyumu ve Eski Önbellek Koruma Kapısı',
      expected: 'Dönüştürülen hareketlerin görsel/alet/isim uyumu tam olur ve v391 eski bulut paketi güncel görselleri ve isimleri ezemez',
      run: async () => {
        ctx.__seedState();
        const res = await vm.runInContext(`(() => {
          const byId = (id) => EXERCISES_DB.find(e => e.id === id);
          const frontRaise = byId('kneeling_plate_front_raise');
          const chop = byId('half_kneeling_plate_chop');
          const lungeTwist = byId('lunge_with_twist');
          const stepUp = byId('step_up_press');
          const bentRow = byId('db_chest_supported_row');

          const retaggedOk = Boolean(
            frontRaise && frontRaise.equipment === 'dumbbell' && !/plaka/i.test(frontRaise.name) &&
            chop && chop.equipment === 'dumbbell' && !/plaka/i.test(chop.name) &&
            lungeTwist && lungeTwist.equipment === 'kettlebell' && /kettlebell/i.test(lungeTwist.name) &&
            stepUp && stepUp.equipment === 'plate' && /plaka/i.test(stepUp.name) &&
            getExerciseRequiredEquipments(stepUp).includes('bench') &&
            bentRow && bentRow.equipment === 'dumbbell' && !getExerciseRequiredEquipments(bentRow).includes('bench')
          );

          const benchAddedOk = Boolean(
            getExerciseRequiredEquipments(byId('db_arnold_press')).includes('bench') &&
            getExerciseRequiredEquipments(byId('db_russian_twist')).includes('bench') &&
            getExerciseRequiredEquipments(byId('bb_overhead_press')).includes('bench')
          );

          const activeExercises = EXERCISES_DB.filter(x => x && !x.retired);
          const allActiveHaveVideoAndNonSvgStill = activeExercises.every(x => {
            const media = getExerciseVisualMedia(x.id, x.category);
            const clip = String((media && media.clip) || '').split('?')[0].toLowerCase();
            const still = String((media && media.still) || '').split('?')[0].toLowerCase();
            return Boolean(
              media &&
              clip.endsWith('.mp4') &&
              (still.endsWith('.webp') || still.endsWith('.jpg') || still.endsWith('.png')) &&
              !still.endsWith('.svg')
            );
          });
          const expectedIds = {
            db_swing: '3368',
            bb_landmine_squat_press: '2976',
            bw_decline_pushup: '0279',
            bw_incline_pushup: '5637',
            bw_superman_pull: '4939',
            bw_prone_y_raise: '8546',
            rb_face_pull: '5607',
            rb_biceps_curl: '4063',
            db_biceps_curl: '0294',
            db_triceps_kickback: '0333'
          };
          const exactUpgradedClipsOk = Object.entries(expectedIds).every(([id, code]) => {
            const media = getExerciseVisualMedia(id, byId(id)?.category || 'push');
            return Boolean(media && String(media.clip || '').includes(code + '.mp4') && String(media.still || '').includes(code + '.webp'));
          });
          const classicPushupMedia = getExerciseVisualMedia('bw_classic_pushup', 'push');
          const hipBridgeMedia = getExerciseVisualMedia('bw_hip_bridge', 'legs_hinge');
          const visualFixesOk = Boolean(
            allActiveHaveVideoAndNonSvgStill &&
            exactUpgradedClipsOk &&
            classicPushupMedia && String(classicPushupMedia.clip || '').includes('0662.mp4') &&
            hipBridgeMedia && String(hipBridgeMedia.clip || '').includes('3013.mp4')
          );

          // Eski v391 bulut/önbellek paketi güncel isimleri ve videoları ezmemeli
          window.applyCloudMasterCatalogPayload({
            version: 391,
            exercises: [
              Object.assign({}, frontRaise, { name: 'Diz Üstü Plaka Ön Omuz Kaldırış', equipment: 'barbell' }),
              Object.assign({}, bentRow, { name: 'Göğüs Destekli Row' })
            ],
            opengymCatalog: {
              db_swing: { id: '0549', clip: 'assets/opengym/clips/0549.mp4', still: 'assets/opengym/stills/0549.webp' },
              bb_landmine_squat_press: { id: '1540', clip: 'assets/opengym/clips/1540.mp4', still: 'assets/opengym/stills/1540.webp' },
              bw_decline_pushup: { id: '0662', clip: 'assets/opengym/clips/0662.mp4', still: 'assets/opengym/stills/0662.webp' }
            }
          }, false);

          const legacyBlockedOk = Boolean(
            byId('kneeling_plate_front_raise').equipment === 'dumbbell' &&
            !/plaka/i.test(byId('kneeling_plate_front_raise').name) &&
            byId('db_chest_supported_row').name === 'Eğilerek Dambıl Row' &&
            String(getExerciseVisualMedia('db_swing', 'legs_hinge').clip || '').includes('3368.mp4') &&
            String(getExerciseVisualMedia('bb_landmine_squat_press', 'push').clip || '').includes('2976.mp4') &&
            String(getExerciseVisualMedia('bw_decline_pushup', 'push').clip || '').includes('0279.mp4')
          );

          return { retaggedOk, benchAddedOk, visualFixesOk, legacyBlockedOk };
        })()`, ctx);
        const ok = Boolean(res.retaggedOk && res.benchAddedOk && res.visualFixesOk && res.legacyBlockedOk);
        return { ok, actual: JSON.stringify(res) };
      }
    }
  ];

  const results = [];
  for (const tc of cases) {
    try {
      const r = await tc.run();
      results.push({ ...tc, ok: !!r.ok, actual: r.actual });
    } catch (err) {
      results.push({ ...tc, ok: false, actual: `HATA: ${err && err.message ? err.message : String(err)}` });
    }
  }
  return results;
}

async function run() {
  const htmlText = fs.readFileSync(INDEX_PATH, 'utf8');
  const dbText = fs.readFileSync(DB_PATH, 'utf8');

  const missingRoomFiles = [];
  const moduleSources = [];
  for (const item of LOAD_ORDER_FILES) {
    const abs = path.join(ROOT, item.rel);
    if (!fs.existsSync(abs)) {
      missingRoomFiles.push(item.rel);
    } else {
      moduleSources.push({ ...item, code: fs.readFileSync(abs, 'utf8') });
    }
  }

  const combinedAppText = moduleSources.map(m => m.code).join('\n');
  const htmlLines = htmlText.split('\n');
  const htmlRanges = getDynamicTabRanges(htmlLines);

  const fns = moduleSources.flatMap(m => extractFunctionsFromModule(m.code.split('\n'), m.owner, m.rel));
  const recCheck = checkRecIds(combinedAppText, dbText);
  const mediaAudit = auditExerciseMedia(combinedAppText, dbText);
  const mathResults = missingRoomFiles.length === 0 ? await runAcademicMathSuite(moduleSources, dbText) : [];
  const mathPassed = mathResults.filter(r => r.ok).length;
  const mathTotal = mathResults.length;
  const mathByAgent = {};
  TABS.forEach(t => { mathByAgent[t.agent] = []; });
  mathResults.forEach(r => {
    if (!mathByAgent[r.owner]) mathByAgent[r.owner] = [];
    mathByAgent[r.owner].push(r);
  });

  const agentStats = {};
  TABS.forEach(t => {
    agentStats[t.agent] = {
      tab: t,
      fnCount: 0,
      reads: new Set(),
      writes: new Set(),
      scrollWarnings: []
    };
  });
  agentStats['shared-core'] = { fnCount: 0, reads: new Set(), writes: new Set(), scrollWarnings: [] };

  const criticalRenderFns = new Set(['renderGeneratedWorkout', 'renderPendingWeeklyPlanPreview', 'renderActiveWorkout', 'renderCustomRoutine']);

  for (const fn of fns) {
    const owner = classifyFunctionOwner(fn);
    const bucket = agentStats[owner] || agentStats['shared-core'];
    bucket.fnCount++;
    fn.reads.forEach(r => bucket.reads.add(r));
    fn.writes.forEach(w => bucket.writes.add(w));

    if (criticalRenderFns.has(fn.name)) {
      for (const sc of fn.scrollCalls) {
        if (!sc.guarded) {
          bucket.scrollWarnings.push(`${fn.relFile}:${sc.line} (${fn.name}) -> ${sc.code}`);
        }
      }
    }
  }

  const totalScrollWarnings = Object.values(agentStats).reduce((a, b) => a + b.scrollWarnings.length, 0);

  const bridges = [
    { key: 'celik_excluded_exercises', writer: 'library-guard', customs: 'Aktif (sanitizeExcludedExerciseIds + C3)', readers: ['generator-guard', 'analytics-guard', 'workout-guard'], risk: 'Gizlenen hareketin üreticide/tavsiyede çıkması' },
    { key: 'celik_kodu_last_generated_workout', writer: 'generator-guard', customs: 'Aktif (sanitizeGeneratedWorkoutPayload)', readers: ['workout-guard', 'profile-guard', 'garmin-tredict-guard'], risk: 'Üretilen antrenmanın aktif seansa/saate bozuk birimle gitmesi' },
    { key: 'celik_kodu_active_state_${uid}', writer: 'workout-guard', customs: 'Aktif (sanitizeActiveSession)', readers: ['profile-guard', 'generator-guard', 'garmin-tredict-guard'], risk: 'Canlı antrenman yarıda kalınca boş oturumun kaydı ezmesi' },
    { key: 'celik_kodu_date_schedule_${uid}', writer: 'workout-guard', customs: 'Aktif (Takvim + Ardışık Gün Alt Kas Köprüsü)', readers: ['analytics-guard', 'generator-guard'], risk: 'Takvimdeki planın Analizde ve ardışık gün korumasında görünmemesi' },
    { key: 'celik_kodu_history_${uid}', writer: 'workout-guard / history-guard / garmin-tredict-guard', customs: 'Aktif (sanitizeWorkoutLogsList)', readers: ['analytics-guard', 'profile-guard'], risk: 'Bozuk/boş seansın veya kardiyo sahte tonajının Analizi bozması' },
    { key: 'celik_garmin_sent_manifests_v1', writer: 'garmin-tredict-guard', customs: 'Aktif (Orijinal Ad & Kas Mühürü)', readers: ['garmin-tredict-guard', 'history-guard', 'analytics-guard'], risk: 'Saatten dönen antrenmanda bizdeki orijinal hareket adının kaybolması' },
    { key: 'celik_garmin_telemetry_v2', writer: 'garmin-tredict-guard', customs: 'Aktif (handoff + sanitizeWorkoutLogsList)', readers: ['analytics-guard', 'history-guard', 'generator-guard'], risk: 'Saatin sağlık verilerinin (Nabız, HRR, TUT, Kalori) orijinal harekete işlenmemesi' },
    { key: 'celik_kodu_scale_${uid} & measurements_${uid}', writer: 'analytics-guard', customs: 'Aktif (sanitizeScaleLogsList / sanitizeMeasurementLogsList)', readers: ['analytics-guard', 'workout-guard', 'profile-guard'], risk: 'Hatalı kilo/ölçüm kaydının vücut ağırlığı tonajını bozması' }
  ];

  const garminExams = mathByAgent['garmin-tredict-guard'] || [];
  const garminPassed = garminExams.filter(x => x.ok).length;
  const garminBridgeOk = garminExams.length > 0 && garminPassed === garminExams.length;
  const mediaFailed = !mediaAudit.catalogParsed || !mediaAudit.isGuideGlobal || mediaAudit.missingClipFiles.length > 0;

  const now = new Date().toISOString().replace('T', ' ').slice(0, 19);
  const md = `# 🛡️ ÇELİK KODU — 7 BAĞIMSIZ ŞEF ODASI, KÖPRÜ GÜMRÜĞÜ & HATA HAFIZASI PANELİ (TAB_HEALTH)

> **Son Otomatik Kontrol:** \`${now}\` | **Bağımsız Oda Dosyası:** \`${LOAD_ORDER_FILES.length - missingRoomFiles.length}/${LOAD_ORDER_FILES.length}\` | **Toplam Hareket:** \`${recCheck.dbCount}\` | **Kırık Bağlantı:** \`${recCheck.missing.length}\` | **Matematik & Gümrük Sınavı:** \`${mathPassed}/${mathTotal}\`

---

## 1. 7 Bağımsız Şef Odası: Misyon, Oda Dosyası ve Canlı Sınav Durumu

| Alan & Sorumlu Şef | Fiziksel Odası | Kabiliyeti (Ne Yapar?) | En Çok Nerede Hata Yapar? (Bekçinin Koruduğu Yer) | Ekran Kontrolü | Matematik & Gümrük Sınavı |
| :--- | :--- | :--- | :--- | :---: | :---: |
${TABS.map(t => {
  const st = agentStats[t.agent];
  const roomExists = fs.existsSync(path.join(ROOT, t.roomFile));
  const warn = st.scrollWarnings.length;
  const screenStatus = (!roomExists) ? '🔴 Oda Eksik' : (warn === 0 ? '🟢 Sorunsuz' : `🟡 ${warn} Uyarı`);
  const mList = mathByAgent[t.agent] || [];
  let mathStatus = '⚪ Sınav Yok';
  if (mList.length > 0) {
    const pCount = mList.filter(x => x.ok).length;
    mathStatus = pCount === mList.length ? `🟢 ${pCount}/${mList.length} Geçti` : `🔴 ${pCount}/${mList.length} HATA`;
  }
  return `| **${t.title}** (\`${t.agent}\`) | \`${t.roomFile}\` (${st.fnCount} fn) | ${t.whatItDoes} | ${t.commonMistakes} | ${screenStatus} | ${mathStatus} |`;
}).join('\n')}

---

## 2. Köprü Gümrüğü (8 Şefler Arası Veri Kapısı — \`js/chiefs/bridge-customs.js\`)

Şefler arası veri geçişinde eksik birim/tarih alanları otomatik onarılır, içi boş veya bozuk kayıtlar sessizce engellenir:

| Hangi Veri? | Veriyi Üreten Şef | Gümrük Denetimi | Veriyi Kullanan Şefler | Bağlantı Bozulursa Ne Olur? |
| :--- | :--- | :--- | :--- | :--- |
${bridges.map(b => `| \`${b.key}\` | \`${b.writer}\` | ${b.customs} | ${b.readers.map(r => `\`${r}\``).join(', ')} | ${b.risk} |`).join('\n')}

---

## 3. Otomatik Bekçi Raporu — A) Fiziksel Oda & Ekran Kontrolü
- **7 Bağımsız Oda + Ortak Çekirdek + Köprü Gümrüğü:** **${missingRoomFiles.length === 0 ? '✅ Tüm modül odaları diskte mevcut ve izole' : '❌ Eksik dosyalar: ' + missingRoomFiles.join(', ')}**
- **Tavsiye Edilen Hareketler Sağlam mı?:** ${recCheck.totalRecIds} tavsiye butonu kontrol edildi -> **${recCheck.missing.length === 0 ? '✅ Hepsi sağlam (0 hata)' : '❌ Bozuk olanlar: ' + recCheck.missing.join(', ')}**
- **Saat & Takvim Köprüsü (\`garmin-tredict-guard\`) Orijinal Ad & Sağlık Verisi Koruması:** ${garminBridgeOk ? `✅ Aktif (${garminPassed}/${garminExams.length} sınav geçti)` : `❌ HATA (${garminPassed}/${garminExams.length})`}
- **Sayfa Zıplama (Scroll) Koruması:** ${totalScrollWarnings === 0 ? '✅ Tüm odalarda ekran sabitleme aktif (0 uyarı)' : '⚠️ İnceleme gereken satırlar: ' + Object.values(agentStats).flatMap(s => s.scrollWarnings).join(' • ')}
- **Modal & Hareketli Görsel Denetimi (${mediaAudit.totalExercises} Ana Hareket):**
  - \`window.exerciseGuideMap\` Global Erişim: **${mediaAudit.isGuideGlobal ? '✅ Açık' : '❌ KAPALI'}**
  - Video Katalog Ayrıştırma: **${mediaAudit.catalogParsed ? '✅ Başarılı' : '❌ BOZUK'}**
  - Diskte Eksik Olan MP4 Dosyası: **${mediaAudit.missingClipFiles.length === 0 ? '✅ 0 Eksik' : '❌ ' + mediaAudit.missingClipFiles.join(', ')}**

---

## 4. Otomatik Bekçi Raporu — B) 7 Şef Matematik, Gümrük & Hata Hafızası Sınavı (${mathPassed}/${mathTotal})

| Test | Sorumlu Şef | Senaryo | Beklenen (Olması Gereken) | Gerçekleşen (Sistem Çıktısı) | Sonuç |
| :--- | :--- | :--- | :--- | :--- | :---: |
${mathResults.map(r => {
  const esc = s => String(s || '').replace(/\|/g, '•');
  return `| \`${r.id}\` | \`${r.owner}\` | ${esc(r.title)} | ${esc(r.expected)} | ${esc(r.actual)} | ${r.ok ? '✅ Geçti' : '❌ KALDI'} |`;
}).join('\n')}
`;

  if (process.argv.includes('--write-report')) {
    fs.writeFileSync(REPORT_PATH, md, 'utf8');
  }

  console.log(`✅ [TAB-WATCHDOG] Fiziksel Odalar: ${LOAD_ORDER_FILES.length - missingRoomFiles.length}/${LOAD_ORDER_FILES.length} dosya, ${fns.length} fonksiyon, ${recCheck.dbCount} egzersiz, ${recCheck.missing.length} kırık recId.`);
  console.log(`🎬 [TAB-WATCHDOG] Medya Kapısı: ${mediaAudit.totalExercises} hareket | katalog=${mediaAudit.catalogParsed ? 'ok' : 'BOZUK'} | rehber=${mediaAudit.isGuideGlobal ? 'açık' : 'KAPALI'} | eksik klip=${mediaAudit.missingClipFiles.length}`);
  if (recCheck.duplicateIds && recCheck.duplicateIds.length > 0) {
    console.error(`❌ [DUPLICATE IDS] Mükerrer egzersiz kimlikleri: ${recCheck.duplicateIds.join(', ')}`);
  }
  if (mediaFailed) {
    console.error(`❌ [MEDIA FAIL] Eksik klip veya bozuk rehber/katalog: ${mediaAudit.missingClipFiles.join(', ')}`);
  }
  console.log(`🧮 [TAB-WATCHDOG] 7 Şef Matematik & Gümrük Sınavı: ${mathPassed}/${mathTotal} senaryo geçti.`);
  TABS.forEach(t => {
    const st = agentStats[t.agent];
    const r = htmlRanges[t.id] || { start: 1, end: 1 };
    const mList = mathByAgent[t.agent] || [];
    const mStr = mList.length > 0 ? `${mList.filter(x => x.ok).length}/${mList.length}` : '0/0';
    console.log(`   • ${t.agent.padEnd(20)} | ${t.roomFile.padEnd(30)} | HTML L${r.start}-L${r.end} | ${String(st.fnCount).padStart(3)} fn | ScrollWarn:${st.scrollWarnings.length} | Sınav:${mStr}`);
  });
  mathResults.filter(r => !r.ok).forEach(r => {
    console.error(`   ❌ [EXAM FAIL] ${r.id} (${r.owner} — ${r.title}): beklenen="${r.expected}", çıkan="${r.actual}"`);
  });

  const allChiefsHaveExam = TABS.every(t => (mathByAgent[t.agent] || []).length > 0);
  if (
    missingRoomFiles.length > 0 ||
    recCheck.missing.length > 0 ||
    (recCheck.duplicateIds && recCheck.duplicateIds.length > 0) ||
    totalScrollWarnings > 0 ||
    !allChiefsHaveExam ||
    mathPassed < mathTotal ||
    mediaFailed
  ) {
    process.exitCode = 1;
  }
}

run().catch(err => {
  console.error('❌ [TAB-WATCHDOG FATAL]', err);
  process.exitCode = 1;
});
