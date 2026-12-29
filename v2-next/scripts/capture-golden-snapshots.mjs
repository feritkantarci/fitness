#!/usr/bin/env node
/**
 * Deterministic v1 Golden Snapshot Capture (Phase 0)
 *
 * Loads root v1 files read-only inside an isolated Node vm.createContext
 * with frozen Date/Date.now and seeded Math.random/window.__seededRandFn
 * so repeated invocations produce byte-identical golden-snapshots.v1.json.
 *
 * Usage:
 *   node scripts/capture-golden-snapshots.mjs           # writes tests/fixtures/golden-snapshots.v1.json
 *   node scripts/capture-golden-snapshots.mjs --check   # verifies existing fixture matches byte-for-byte
 */
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

// Enforce UTC before V8 caches local timezone so Date(y, m, d) and setHours()
// produce byte-identical snapshots across developer machines and CI runners.
if (process.env.TZ !== 'UTC') {
  const reexec = spawnSync(process.execPath, process.argv.slice(1), {
    stdio: 'inherit',
    env: { ...process.env, TZ: 'UTC' },
  });
  process.exit(reexec.status ?? 1);
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const V2_ROOT = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(V2_ROOT, '..');
const FIXTURE_PATH = path.join(V2_ROOT, 'tests', 'fixtures', 'golden-snapshots.v1.json');

const FROZEN_NOW_ISO = '2026-11-11T12:00:00.000Z';
const FROZEN_NOW_MS = Date.parse(FROZEN_NOW_ISO);
const DEFAULT_SEED = 0x51a2b3c4;
const TEST_UID = 'usr_golden_v1';

const V1_MODULE_ORDER = [
  'js/chiefs/shared-core.js',
  'js/chiefs/bridge-customs.js',
  'js/chiefs/liaison-subchiefs.js',
  'js/chiefs/profile-chief.js',
  'js/chiefs/library-chief.js',
  'js/chiefs/history-chief.js',
  'js/chiefs/analytics-chief.js',
  'js/chiefs/generator-chief.js',
  'js/chiefs/workout-chief.js',
];

function createMulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createFrozenDateClass(RealDate, getNowMs) {
  function FrozenDate(...args) {
    if (!new.target) {
      return new RealDate(getNowMs()).toString();
    }
    if (args.length === 0) {
      return new RealDate(getNowMs());
    }
    return new RealDate(...args);
  }
  FrozenDate.prototype = RealDate.prototype;
  Object.setPrototypeOf(FrozenDate, RealDate);
  FrozenDate.now = () => getNowMs();
  FrozenDate.UTC = (...args) => RealDate.UTC(...args);
  FrozenDate.parse = (str) => RealDate.parse(str);
  return FrozenDate;
}

function canonicalize(value, seen = new WeakSet()) {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return null;
    return Object.is(value, -0) ? 0 : value;
  }
  if (typeof value === 'string' || typeof value === 'boolean') {
    return value;
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString();
  }
  if (typeof value === 'bigint') {
    return value.toString();
  }
  if (typeof value === 'function' || typeof value === 'symbol') {
    return undefined;
  }
  if (seen.has(value)) {
    return '[Circular]';
  }
  if (value instanceof Set) {
    seen.add(value);
    const arr = Array.from(value, (v) => canonicalize(v, seen)).sort((a, b) =>
      JSON.stringify(a).localeCompare(JSON.stringify(b))
    );
    seen.delete(value);
    return arr;
  }
  if (Array.isArray(value)) {
    seen.add(value);
    const arr = value.map((item) => {
      const c = canonicalize(item, seen);
      return c === undefined ? null : c;
    });
    seen.delete(value);
    return arr;
  }
  seen.add(value);
  const out = {};
  for (const key of Object.keys(value).sort()) {
    const c = canonicalize(value[key], seen);
    if (c !== undefined) {
      out[key] = c;
    }
  }
  seen.delete(value);
  return out;
}

function canonicalJson(value) {
  return JSON.stringify(canonicalize(value), null, 2) + '\n';
}

function createV1Sandbox() {
  const dbText = fs.readFileSync(path.join(REPO_ROOT, 'js', 'exercises-db.js'), 'utf8');
  const moduleSources = V1_MODULE_ORDER.map((rel) => ({
    rel,
    code: fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8'),
  }));

  let currentNowMs = FROZEN_NOW_MS;
  let rng = createMulberry32(DEFAULT_SEED);
  const seededRand = () => rng();

  const sandboxMath = Object.create(Math);
  sandboxMath.random = seededRand;

  const RealDate = Date;
  const FrozenDate = createFrozenDateClass(RealDate, () => currentNowMs);

  const store = new Map();
  const elCache = new Map();
  const defaultValuesById = {
    paramStyle: 'superset',
    paramGoal: 'hypertrophy',
    paramDuration: '45',
    logDuration: '45',
    logRpe: 'RPE 8 (İdeal)',
    logLocationType: 'salon',
  };

  const makeEl = (tag = 'div', id = '') => {
    const classes = new Set();
    return {
      id,
      tagName: String(tag).toUpperCase(),
      style: { setProperty() {}, removeProperty() {}, getPropertyValue: () => '' },
      classList: {
        add(...cls) {
          cls.forEach((c) => {
            if (c) classes.add(c);
          });
        },
        remove(...cls) {
          cls.forEach((c) => classes.delete(c));
        },
        toggle(c, force) {
          if (force === true) {
            classes.add(c);
            return true;
          }
          if (force === false) {
            classes.delete(c);
            return false;
          }
          if (classes.has(c)) {
            classes.delete(c);
            return false;
          }
          classes.add(c);
          return true;
        },
        contains: (c) => classes.has(c),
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
      appendChild(child) {
        return child;
      },
      removeChild(child) {
        return child;
      },
      remove() {},
      closest: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
      scrollIntoView() {},
      focus() {},
      click() {},
      getBoundingClientRect: () => ({ top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 }),
    };
  };

  const getEl = (id) => {
    const k = String(id || '');
    if (!elCache.has(k)) elCache.set(k, makeEl('div', k));
    return elCache.get(k);
  };

  class MockStorage {
    get length() {
      return store.size;
    }
    key(i) {
      return Array.from(store.keys())[i] ?? null;
    }
    getItem(k) {
      return store.has(k) ? store.get(k) : null;
    }
    setItem(k, v) {
      store.set(k, String(v));
    }
    removeItem(k) {
      store.delete(k);
    }
    clear() {
      store.clear();
    }
  }

  const ls = new MockStorage();

  const sandbox = {
    Storage: MockStorage,
    MutationObserver: class {
      observe() {}
      disconnect() {}
    },
    console: { log() {}, warn() {}, error() {}, info() {} },
    Math: sandboxMath,
    Date: FrozenDate,
    JSON,
    Object,
    Array,
    String,
    Number,
    Boolean,
    RegExp,
    Map,
    Set,
    Promise,
    Error,
    Int32Array,
    Float32Array,
    Uint8Array,
    URL,
    URLSearchParams,
    Intl,
    parseInt,
    parseFloat,
    isNaN,
    isFinite,
    encodeURIComponent,
    decodeURIComponent,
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
    navigator: {
      userAgent: 'node-golden-capture',
      onLine: true,
      serviceWorker: { register: () => Promise.resolve(), addEventListener() {} },
    },
    location: {
      href: 'http://localhost:3000/',
      origin: 'http://localhost:3000',
      hostname: 'localhost',
      protocol: 'http:',
      pathname: '/',
      search: '',
      hash: '',
      reload() {},
    },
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
      head: makeEl('head', 'head'),
    },
    alert() {},
    confirm: () => true,
    prompt: () => '',
    fetch: () => Promise.resolve({ ok: false, status: 503, headers: { get: () => '' }, json: async () => ({}) }),
    __seededRandFn: seededRand,
    __celikNowMs: () => currentNowMs,
  };

  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.self = sandbox;

  const ctx = vm.createContext(sandbox);
  vm.runInContext(dbText, ctx, { filename: 'js/exercises-db.js' });
  for (const mod of moduleSources) {
    vm.runInContext(mod.code, ctx, { filename: mod.rel });
  }

  function resetState({
    seed = DEFAULT_SEED,
    nowMs = FROZEN_NOW_MS,
    history = [],
    scale = [],
    measurements = [],
    lastWeights = {},
    excludedIds = [],
    wellnessSteps = null,
    bodyweight = 85,
    style = 'superset',
    goal = 'hypertrophy',
    duration = '45',
  } = {}) {
    currentNowMs = nowMs;
    rng = createMulberry32(seed);
    store.clear();
    elCache.clear();
    ls.setItem(
      'celik_kodu_session',
      JSON.stringify({ userId: TEST_UID, authVerified: true, passwordPolicyVerified: true })
    );
    ls.setItem(
      'celik_kodu_auth_users',
      JSON.stringify([
        {
          id: TEST_UID,
          name: 'Golden Sporcu',
          bodyweight,
          telemetry: { currentWeight: bodyweight },
        },
      ])
    );
    ls.setItem(`celik_kodu_history_${TEST_UID}`, JSON.stringify(history));
    ls.setItem(`celik_kodu_scale_${TEST_UID}`, JSON.stringify(scale));
    ls.setItem(`celik_kodu_measurements_${TEST_UID}`, JSON.stringify(measurements));
    ls.setItem(`celik_kodu_last_weights_${TEST_UID}`, JSON.stringify(lastWeights));
    if (excludedIds.length > 0) {
      ls.setItem(`celik_excluded_exercises_${TEST_UID}`, JSON.stringify(excludedIds));
      ls.setItem(`celik_kodu_excluded_exercises_${TEST_UID}`, JSON.stringify(excludedIds));
    }

    getEl('paramStyle').value = style;
    getEl('paramGoal').value = goal;
    getEl('paramDuration').value = duration;

    if (wellnessSteps && typeof wellnessSteps === 'object') {
      const clonedSteps = JSON.parse(JSON.stringify(wellnessSteps));
      sandbox.window.GarminTredictChief = {
        getStoredWellnessStepsMap: () => clonedSteps,
        getStoredActivities: () => [],
      };
    } else {
      delete sandbox.window.GarminTredictChief;
    }

    vm.runInContext(
      `
      activeWorkoutSession = null;
      activeWorkoutSetsData = {};
      currentGeneratedWorkout = null;
      selectedSplits = ['full_body'];
      selectedEquipments = [...ALL_EQUIPMENT_KEYS];
      window.generatorFunctionalOnly = false;
      window.lastGeminiWishAnalysis = null;
      window.aiCoachState = null;
      if (window.CelikBridgeCustoms && typeof window.CelikBridgeCustoms.resetStats === 'function') {
        window.CelikBridgeCustoms.resetStats();
      }
      if (typeof getUserExcludedExerciseIds === 'function') getUserExcludedExerciseIds();
      `,
      ctx
    );
  }

  return { ctx, resetState, getEl, ls };
}

function captureCatalogSummary(env) {
  env.resetState({ seed: 1001 });
  return vm.runInContext(
    `(() => {
      const sorted = [...EXERCISES_DB].sort((a, b) => String(a.id).localeCompare(String(b.id)));
      const counts = { reps: 0, time_sec: 0, cardio_min: 0 };
      let bodyweightCount = 0;
      const classifications = sorted.map((ex) => {
        const metricMode = getExerciseMetricMode(ex);
        const isTimeBased = isExerciseTimeBased(ex);
        const isCardioMinutes = isExerciseCardioMinutes(ex);
        const isBodyweight = isExerciseBodyweight(ex);
        counts[metricMode] = (counts[metricMode] || 0) + 1;
        if (isBodyweight) bodyweightCount++;
        return {
          id: ex.id,
          name: ex.name,
          category: ex.category || '',
          equipment: ex.equipment || '',
          mechanic: ex.mechanic || '',
          metricMode,
          isTimeBased,
          isCardioMinutes,
          isBodyweight,
          primaryMuscles: [...(ex.primaryMuscles || [])].sort(),
          secondaryMuscles: [...(ex.secondaryMuscles || [])].sort(),
        };
      });
      return {
        totalExercises: sorted.length,
        exerciseIds: sorted.map((e) => e.id),
        metricModeCounts: counts,
        bodyweightCount,
        classifications,
      };
    })()`,
    env.ctx
  );
}

function captureBridgeCustomsCases(env) {
  const caseSpecs = [
    {
      id: 'bc_empty_workout_rejected',
      kind: 'workout_entry_empty',
      seed: 2001,
      run: () =>
        env.ctx.window.CelikBridgeCustoms.sanitizeWorkoutLogEntry({
          date: '2026-11-10',
          exercises: [],
        }),
    },
    {
      id: 'bc_dirty_workout_repaired',
      kind: 'workout_entry_dirty',
      seed: 2002,
      run: () =>
        env.ctx.window.CelikBridgeCustoms.sanitizeWorkoutLogEntry({
          title: 'Kirli Seans',
          timestamp: FROZEN_NOW_MS,
          exercises: [
            { id: '', name: '' },
            {
              id: 'db_bench_press',
              sets: [
                { weight: '30', reps: '10', completed: true },
                { weight: -10, reps: 8, completed: true },
              ],
            },
            {
              id: 'cond_indoor_row',
              sets: [{ durationMin: 15, reps: 10, completed: true }],
            },
            {
              id: 'bw_plank',
              sets: [{ durationSec: 45, completed: true }],
            },
          ],
        }),
    },
    {
      id: 'bc_workout_list_mixed',
      kind: 'workout_list_mixed',
      seed: 2003,
      run: () =>
        env.ctx.window.CelikBridgeCustoms.sanitizeWorkoutLogsList([
          null,
          { exercises: [] },
          { date: 'invalid-date', exercises: [{ id: 'db_bench_press', sets: [{ weight: 20, reps: 10, completed: true }] }] },
          {
            id: 'log_fixed_01',
            date: '2026-11-10',
            exercises: [
              { id: 'db_goblet_squat', sets: [{ weight: 24, reps: 12, completed: true }] },
            ],
          },
        ]),
    },
    {
      id: 'bc_generated_payload_normalized',
      kind: 'generated_payload',
      seed: 2004,
      run: () =>
        env.ctx.window.CelikBridgeCustoms.sanitizeGeneratedWorkoutPayload({
          title: 'Hibrit Seans',
          style: 'superset',
          exercises: [
            { id: 'db_bench_press', targetSets: 3, targetReps: '8-12' },
            { id: 'bw_plank', targetSets: 3, targetReps: '8-12' },
            { id: 'cond_indoor_row', targetSets: 4, targetReps: '8-12' },
            { name: '', id: '' },
          ],
        }),
    },
    {
      id: 'bc_scale_logs_repaired_and_rejected',
      kind: 'scale_logs',
      seed: 2005,
      run: () =>
        env.ctx.window.CelikBridgeCustoms.sanitizeScaleLogsList([
          { weight: '84.5' },
          { weight: 0 },
          { weight: 999 },
          { date: '2026-11-10', weight: 83.2 },
          null,
        ]),
    },
    {
      id: 'bc_measurement_logs_sanitized',
      kind: 'measurement_logs',
      seed: 2006,
      run: () =>
        env.ctx.window.CelikBridgeCustoms.sanitizeMeasurementLogsList([
          { date: '2026-11-10', waist: '88.5', chest: 102, bogusField: 123 },
          { date: 'not-a-date', waist: 88 },
          { date: '2026-11-10', waist: -5 },
        ]),
    },
    {
      id: 'bc_cloud_export_secrets_stripped',
      kind: 'cloud_export_secrets',
      seed: 2007,
      run: () => {
        const dirty = {
          user: {
            name: 'Golden Sporcu',
            password: 'super-secret-password',
            passwordHash: 'sha256:fakehashvalue',
            salt: 'fakesalt123',
            geminiApiKey: 'AIzaSyFakeKeyForGoldenTest123456',
            customOpenAi: 'sk-fakeSecretOpenAiToken123456789',
            safeField: 'preserved',
          },
          tokens: {
            accessToken: 'tok_access_123',
            refreshToken: 'tok_refresh_456',
            tredictToken: 'tok_tredict_789',
          },
          telemetry: {
            weight: 84,
          },
        };
        return env.ctx.window.CelikBridgeCustoms.sanitizeCloudExportBundle(dirty);
      },
    },
    {
      id: 'bc_active_session_sanitized',
      kind: 'active_session',
      seed: 2008,
      run: () =>
        env.ctx.window.CelikBridgeCustoms.sanitizeActiveSession({
          workoutTitle: 'Canlı Seans',
          exercises: [
            {
              id: 'db_bench_press',
              sets: [{ weight: 30, reps: 10, completed: true }],
            },
            null,
          ],
        }),
    },
  ];

  return caseSpecs.map((spec) => {
    env.resetState({ seed: spec.seed });
    const output = spec.run();
    const st = env.ctx.window.CelikBridgeCustoms.getStats();
    return {
      id: spec.id,
      kind: spec.kind,
      output: output === undefined ? null : output,
      stats: {
        repairedCount: st.repairedCount,
        rejectedCount: st.rejectedCount,
      },
    };
  });
}

function captureAnalyticsCases(env) {
  const fixtureBundles = [
    {
      id: 'analytics_empty_baseline',
      bodyweight: 85,
      history: [],
      scale: [],
    },
    {
      id: 'analytics_pyramid_topset_dropset_cardio',
      bodyweight: 84,
      scale: [
        { date: '2026-11-09', weight: 84.4 },
        { date: '2026-11-11', weight: 84.0 },
      ],
      history: [
        {
          id: 'log_prev_week',
          date: '2026-11-02',
          dateFormatted: '2 Kas',
          timestamp: Date.parse('2026-11-02T12:00:00.000Z'),
          durationMin: 45,
          exercises: [
            {
              id: 'db_bench_press',
              name: 'Dambıl Bench Press',
              category: 'push',
              sets: [
                { weight: 40, reps: 10, completed: true },
                { weight: 40, reps: 10, completed: true },
                { weight: 40, reps: 9, completed: true },
              ],
            },
          ],
        },
        {
          id: 'log_wk_mon',
          date: '2026-11-09',
          dateFormatted: '9 Kas',
          timestamp: Date.parse('2026-11-09T12:00:00.000Z'),
          durationMin: 50,
          exercises: [
            {
              id: 'db_push_press',
              name: 'Dambıl Push Press',
              category: 'push',
              sets: [
                { weight: 7.5, reps: 12, completed: true },
                { weight: 10, reps: 12, completed: true },
                { weight: 12.5, reps: 10, completed: true },
              ],
            },
            {
              id: 'bb_incline_bench',
              name: 'Incline Barbell Bench',
              category: 'push',
              sets: [
                { weight: 25, reps: 12, completed: true },
                { weight: 35, reps: 10, completed: true },
                { weight: 25, reps: 10, completed: true },
              ],
            },
            {
              id: 'db_bench_press',
              name: 'Dambıl Bench Press',
              category: 'push',
              sets: [
                { weight: 45, reps: 10, completed: true },
                { weight: 40, reps: 10, completed: true },
                { weight: 35, reps: 10, completed: true },
              ],
            },
            {
              id: 'bw_plank',
              name: 'Plank',
              category: 'core',
              sets: [
                { weight: 0, reps: 0, durationSec: 45, completed: true },
                { weight: 0, reps: 0, durationSec: 45, completed: true },
              ],
            },
          ],
        },
        {
          id: 'log_wk_tue',
          date: '2026-11-10',
          dateFormatted: '10 Kas',
          timestamp: Date.parse('2026-11-10T12:00:00.000Z'),
          durationMin: 40,
          exercises: [
            {
              id: 'bw_pullup',
              name: 'Barfiks',
              category: 'pull',
              sets: [
                { weight: 0, reps: 8, completed: true },
                { weight: 0, reps: 8, completed: true },
                { weight: 0, reps: 6, completed: true },
              ],
            },
            {
              id: 'db_chest_supported_row',
              name: 'Göğüs Destekli Dambıl Row',
              category: 'pull',
              sets: [
                { weight: 20, reps: 12, completed: true },
                { weight: 20, reps: 10, completed: true },
                { weight: 20, reps: 10, completed: true },
              ],
            },
            {
              id: 'cond_indoor_row',
              name: 'Kürek Ergometresi',
              category: 'conditioning',
              sets: [{ durationMin: 20, weight: 0, reps: 0, completed: true }],
            },
          ],
        },
      ],
    },
    {
      id: 'analytics_fatigue_dropoff_and_legs',
      bodyweight: 85,
      scale: [{ date: '2026-11-10', weight: 85.0 }],
      history: [
        {
          id: 'log_fatigue_a',
          date: '2026-11-09',
          dateFormatted: '9 Kas',
          timestamp: Date.parse('2026-11-09T12:00:00.000Z'),
          durationMin: 45,
          exercises: [
            {
              id: 'bb_incline_bench',
              name: 'Incline Barbell Bench',
              category: 'push',
              sets: [
                { weight: 25, reps: 12, completed: true },
                { weight: 35, reps: 10, completed: true },
                { weight: 35, reps: 7, completed: true },
                { weight: 25, reps: 10, completed: true },
              ],
            },
            {
              id: 'db_goblet_squat',
              name: 'Goblet Squat',
              category: 'legs_quad',
              sets: [
                { weight: 24, reps: 12, completed: true },
                { weight: 24, reps: 12, completed: true },
                { weight: 24, reps: 10, completed: true },
              ],
            },
            {
              id: 'bb_rdl',
              name: 'Barbell RDL',
              category: 'legs_hinge',
              sets: [
                { weight: 60, reps: 10, completed: true },
                { weight: 60, reps: 10, completed: true },
                { weight: 60, reps: 8, completed: true },
              ],
            },
          ],
        },
      ],
    },
    {
      id: 'analytics_edge_old_scale_and_mixed_cardio',
      bodyweight: 82,
      scale: [{ date: '2026-10-12', weight: 82.0 }],
      history: [
        {
          id: 'log_edge_1',
          date: '2026-11-10',
          dateFormatted: '10 Kas',
          timestamp: Date.parse('2026-11-10T12:00:00.000Z'),
          durationMin: 35,
          exercises: [
            {
              id: 'cond_running',
              name: 'Koşu',
              category: 'conditioning',
              sets: [{ durationMin: 30, weight: 0, reps: 0, completed: true }],
            },
            {
              id: 'db_lateral_raise',
              name: 'Lateral Raise',
              category: 'push',
              sets: [
                { weight: 7.5, reps: 15, completed: true },
                { weight: 7.5, reps: 15, completed: true },
              ],
            },
            {
              id: 'db_biceps_curl',
              name: 'Dambıl Biceps Curl',
              category: 'pull',
              sets: [
                { weight: 12.5, reps: 12, completed: true },
                { weight: 12.5, reps: 12, completed: true },
              ],
            },
          ],
        },
      ],
    },
    {
      id: 'analytics_full_telemetry_volume_steps_hr',
      bodyweight: 84,
      scale: [
        { date: '2026-11-09', weight: 84.2 },
        { date: '2026-11-11', weight: 83.9 },
      ],
      wellnessSteps: {
        '2026-11-09': { steps: 9400, floorsClimbed: 10, restingHR: 54 },
        '2026-11-10': { steps: 8200, floorsClimbed: 7, restingHR: 53 },
        '2026-11-11': { steps: 6500, floorsClimbed: 5, restingHR: 55 },
      },
      history: [
        {
          id: 'log_tel_mon',
          date: '2026-11-09',
          dateFormatted: '9 Kas',
          timestamp: Date.parse('2026-11-09T12:00:00.000Z'),
          durationMin: 50,
          totalVolumeKg: 4850,
          healthSummary: {
            heartrateAvg: 136,
            heartrateMax: 162,
            durationSec: 3000,
            steps: 1450,
          },
          exercises: [
            {
              id: 'bb_bench_press',
              name: 'Barbell Bench Press',
              category: 'push',
              sets: [
                { weight: 60, reps: 10, completed: true },
                { weight: 60, reps: 10, completed: true },
                { weight: 60, reps: 9, completed: true },
              ],
            },
            {
              id: 'bb_bent_over_row',
              name: 'Barbell Bent-Over Row',
              category: 'pull',
              sets: [
                { weight: 55, reps: 10, completed: true },
                { weight: 55, reps: 10, completed: true },
                { weight: 55, reps: 9, completed: true },
              ],
            },
            {
              id: 'cond_indoor_row',
              name: 'Kürek Ergometresi',
              category: 'conditioning',
              healthTelemetry: {
                avgHeartrate: 152,
                maxHeartrate: 174,
                totalTimeUnderTensionSec: 1200,
                distanceMeters: 4800,
                cadenceSpm: 28,
                powerWatts: 215,
              },
              sets: [{ durationMin: 20, weight: 0, reps: 20, completed: true }],
            },
          ],
        },
        {
          id: 'log_tel_wed',
          date: '2026-11-11',
          dateFormatted: '11 Kas',
          timestamp: Date.parse('2026-11-11T12:00:00.000Z'),
          durationMin: 45,
          totalVolumeKg: 3200,
          healthSummary: {
            heartrateAvg: 134,
            heartrateMax: 151,
            durationSec: 2700,
            distanceMeters: 5200,
            steps: 4950,
            cadence: 165,
          },
          exercises: [
            {
              id: 'db_goblet_squat',
              name: 'Goblet Squat',
              category: 'legs_quad',
              sets: [
                { weight: 28, reps: 12, completed: true },
                { weight: 28, reps: 12, completed: true },
                { weight: 28, reps: 10, completed: true },
              ],
            },
            {
              id: 'bb_rdl',
              name: 'Barbell RDL',
              category: 'legs_hinge',
              sets: [
                { weight: 70, reps: 10, completed: true },
                { weight: 70, reps: 10, completed: true },
                { weight: 70, reps: 8, completed: true },
              ],
            },
            {
              id: 'cond_running',
              name: 'Koşu',
              category: 'conditioning',
              healthTelemetry: {
                avgHeartrate: 134,
                maxHeartrate: 151,
                totalTimeUnderTensionSec: 1800,
                distanceMeters: 5200,
                steps: 4950,
                cadenceSpm: 165,
              },
              sets: [{ durationMin: 30, weight: 0, reps: 30, completed: true }],
            },
          ],
        },
      ],
    },
  ];

  return fixtureBundles.map((bundle, idx) => {
    env.resetState({
      seed: 3000 + idx,
      history: bundle.history,
      scale: bundle.scale,
      wellnessSteps: bundle.wellnessSteps || null,
      bodyweight: bundle.bodyweight,
    });
    const res = vm.runInContext(
      `(() => {
        const subMuscleCount = Object.values(MUSCLE_DIAGRAM_DEFS).reduce(
          (acc, def) => acc + ((def && Array.isArray(def.columns)) ? def.columns.length : 0),
          0
        );
        const suff = calculateWeeklyMuscleSufficiency('week_done', 0);
        const compartmentsByMuscle = {};
        for (const m of suff.muscles) {
          const cmap = computeMuscleCompartmentMap(m, 'week_done');
          const cols = {};
          if (cmap) {
            for (const [k, v] of Object.entries(cmap)) {
              cols[k] = {
                directSets: Math.round((Number(v.directSets) || 0) * 100) / 100,
                earnedSets: Math.round((Number(v.earnedSets) || 0) * 100) / 100,
              };
            }
          }
          compartmentsByMuscle[m.id] = cols;
        }
        const logs = getWorkoutLogs();
        const fatigue = window.CelikDomainEngine.analyzeIntraSessionFatigueAndDropOff(logs);
        const progression = window.CelikDomainEngine.analyzeExerciseProgressionHistory(logs);
        const weeklyScores = window.CelikDomainEngine.calculateWeeklyFitnessAndCardioScores(0);
        return {
          majorMuscleCount: suff.muscles.length,
          subMuscleCount,
          muscleSufficiency: {
            summary: suff.summary,
            totalDoneSessions: suff.totalDoneSessions,
            totalPlannedSessions: suff.totalPlannedSessions,
            muscles: suff.muscles.map((m) => ({
              id: m.id,
              name: m.name,
              optimalMin: m.optimalMin,
              optimalMax: m.optimalMax,
              doneDirectSets: m.doneDirectSets,
              doneSecondarySets: m.doneSecondarySets,
              effectiveDone: m.effectiveDone,
              coveredSubCount: m.coveredSubCount,
              totalSubCount: m.totalSubCount,
              requiredSubCount: m.requiredSubCount,
              missingSubCols: [...(m.missingSubCols || [])].sort(),
              status: m.status,
              compartments: compartmentsByMuscle[m.id] || {},
            })),
          },
          fatigueAnalysis: {
            avgRetention: fatigue.avgRetention ?? 100,
            earlyDropCount: fatigue.earlyDropCount ?? 0,
            normalFatigueCount: fatigue.normalFatigueCount ?? 0,
            rockSolidCount: fatigue.rockSolidCount ?? 0,
            pyramidCount: fatigue.pyramidCount ?? 0,
            dropSetCount: fatigue.dropSetCount ?? 0,
            items: (fatigue.items || []).map((item) => ({
              key: item.key || null,
              name: item.name || null,
              category: item.category || null,
              badgeText: item.badgeText || null,
              setsCount: item.setsCount ?? 0,
              firstReps: item.firstReps ?? 0,
              lastReps: item.lastReps ?? 0,
              firstWeight: item.firstWeight ?? 0,
              lastWeight: item.lastWeight ?? 0,
              maxWeight: item.maxWeight ?? 0,
              repDelta: item.repDelta ?? 0,
              weightDelta: item.weightDelta ?? 0,
              retentionPct: item.retentionPct ?? 0,
              unitLabel: item.unitLabel || '',
              isTimeBased: Boolean(item.isTimeBased),
              isBodyweight: Boolean(item.isBodyweight),
            })),
          },
          progressionAnalysis: progression,
          weeklyScores,
        };
      })()`,
      env.ctx
    );
    return { id: bundle.id, ...res };
  });
}

function captureBiomechanicsAndSupersetCases(env) {
  env.resetState({ seed: 4001 });
  const targetIds = [
    'db_walking_lunge',
    'db_glute_bridge_chest_press',
    'db_chest_supported_row',
    'db_snatch',
    'bb_rdl',
    'bb_bent_over_row',
    'bb_hang_power_clean',
    'bb_overhead_press',
    'bw_burpee',
    'bw_plank',
    'cond_indoor_row',
    'mach_pec_deck',
    'mach_face_pull',
    'db_farmers_walk',
    'db_bench_press',
    'db_push_press',
    'kb_swing',
  ];

  const supersetPairs = [
    ['db_bench_press', 'db_chest_supported_row'],
    ['bb_rdl', 'bb_bent_over_row'],
    ['bb_rdl', 'db_farmers_walk'],
    ['mach_pec_deck', 'db_chest_supported_row'],
    ['db_bench_press', 'bw_plank'],
    ['bw_burpee', 'db_bench_press'],
    ['db_bench_press', 'bb_incline_bench'],
    ['db_goblet_squat', 'db_bulgarian_squat'],
    ['db_bench_press', 'db_bench_press'],
    ['db_overhead_press', 'db_chest_supported_row'],
  ];

  return vm.runInContext(
    `(() => {
      const targetIds = ${JSON.stringify(targetIds)};
      const supersetPairs = ${JSON.stringify(supersetPairs)};
      const byId = new Map(EXERCISES_DB.map((e) => [e.id, e]));

      const biomechanicsCases = targetIds.map((id) => {
        const ex = byId.get(id);
        if (!ex) throw new Error('Missing exercise in EXERCISES_DB: ' + id);
        const prof = getExerciseBiomechOrderProfile(ex);
        const anat = getExerciseAnatomy(ex);
        return {
          id,
          tier: prof.tier,
          tierComplex: getExerciseOrderTier(ex, 'complex'),
          subPriority: prof.subPriority,
          axialLoad: prof.axialLoad,
          gripLoad: prof.gripLoad,
          majorGroup: prof.majorGroup,
          posture: prof.posture,
          stationGroup: prof.stationGroup,
          metricMode: prof.metricMode,
          isCardioLike: prof.isCardioLike,
          isBurnout: prof.isBurnout,
          isUnilateral: prof.isUnilateral,
          isPower: prof.isPower,
          movementFamily: getExerciseMovementFamily(ex) || null,
          primarySubKeys: [...((anat && anat.primarySubKeys) || [])].sort(),
          secondarySubKeys: [...((anat && anat.secondarySubKeys) || [])].sort(),
        };
      });

      const supersetLegalityCases = supersetPairs.map(([idA, idB]) => {
        const exA = byId.get(idA);
        const exB = byId.get(idB);
        if (!exA || !exB) throw new Error('Missing superset pair exercise: ' + idA + ', ' + idB);
        return {
          exA: idA,
          exB: idB,
          valid: Boolean(isSupersetPairValid(exA, exB)),
          compatibilityScore: getSupersetCompatibilityScore(exA, exB),
        };
      });

      return { biomechanicsCases, supersetLegalityCases };
    })()`,
    env.ctx
  );
}

function captureGeneratorCases(env) {
  const specs = [
    {
      id: 'gen_full_gym_fresh',
      seed: 5001,
      doctrine: 'bb_hybrid',
      wish: '',
      equipments: null, // ALL_EQUIPMENT_KEYS
      splits: ['full_body'],
      style: 'superset',
      goal: 'hypertrophy',
      duration: '45',
      excludedIds: [],
      history: [],
    },
    {
      id: 'gen_home_db_bw_excluded',
      seed: 5002,
      doctrine: 'bb_hybrid',
      wish: '',
      equipments: ['dumbbell', 'bodyweight'],
      splits: ['full_body'],
      style: 'superset',
      goal: 'hypertrophy',
      duration: '45',
      excludedIds: ['db_bench_press'],
      history: [],
    },
    {
      id: 'gen_consecutive_day_recovery',
      seed: 5003,
      doctrine: 'bb_hybrid',
      wish: '',
      equipments: ['dumbbell', 'bodyweight', 'kettlebell'],
      splits: ['full_body'],
      style: 'superset',
      goal: 'hypertrophy',
      duration: '45',
      excludedIds: [],
      history: [
        {
          id: 'log_yesterday',
          date: '2026-11-10',
          dateFormatted: '10 Kas',
          timestamp: Date.parse('2026-11-10T12:00:00.000Z'),
          durationMin: 45,
          exercises: [
            {
              id: 'db_bench_press',
              name: 'Dambıl Bench Press',
              category: 'push',
              sets: [
                { weight: 30, reps: 10, completed: true },
                { weight: 30, reps: 10, completed: true },
                { weight: 30, reps: 10, completed: true },
              ],
            },
            {
              id: 'db_chest_supported_row',
              name: 'Göğüs Destekli Dambıl Row',
              category: 'pull',
              sets: [
                { weight: 20, reps: 12, completed: true },
                { weight: 20, reps: 12, completed: true },
                { weight: 20, reps: 12, completed: true },
              ],
            },
            {
              id: 'db_goblet_squat',
              name: 'Goblet Squat',
              category: 'legs_quad',
              sets: [
                { weight: 24, reps: 12, completed: true },
                { weight: 24, reps: 12, completed: true },
                { weight: 24, reps: 12, completed: true },
              ],
            },
          ],
        },
      ],
    },
    {
      id: 'gen_conditioning_flow',
      seed: 5004,
      doctrine: 'bb_hybrid',
      wish: 'kondisyon plank side plank',
      equipments: ['dumbbell', 'bodyweight', 'kettlebell'],
      splits: ['full_body'],
      style: 'paced_conditioning',
      goal: 'conditioning',
      duration: '40',
      excludedIds: [],
      history: [],
    },
  ];

  return specs.map((spec) => {
    env.resetState({
      seed: spec.seed,
      history: spec.history,
      style: spec.style,
      goal: spec.goal,
      duration: spec.duration,
    });
    const out = vm.runInContext(
      `(() => {
        const spec = ${JSON.stringify(spec)};
        selectedEquipments = spec.equipments ? [...spec.equipments] : [...ALL_EQUIPMENT_KEYS];
        selectedSplits = [...spec.splits];
        for (const exId of spec.excludedIds) {
          toggleExcludeExercise(exId, { silent: true });
        }
        handleGenerateWorkout(spec.doctrine, spec.wish);
        const gen = currentGeneratedWorkout;
        const exs = (gen && Array.isArray(gen.exercises)) ? gen.exercises : [];
        return {
          id: spec.id,
          doctrine: spec.doctrine,
          style: gen ? (gen.style || spec.style) : spec.style,
          goal: spec.goal,
          equipments: [...selectedEquipments].sort(),
          splits: [...selectedSplits].sort(),
          excludedIds: [...spec.excludedIds].sort(),
          blockCount: new Set(exs.map((e) => e.blockLabel || e.block || '')).size,
          exerciseIds: exs.map((e) => e.id),
          exercises: exs.map((e) => ({
            id: e.id,
            blockLabel: e.blockLabel || e.block || '',
            blockType: e.blockType || '',
            supersetGroupId: e.supersetGroupId || null,
            targetSets: Number(e.targetSets ?? e.sets ?? 0),
            targetReps: String(e.targetReps ?? e.reps ?? ''),
            metricMode: getExerciseMetricMode(e),
            isBodyweight: isExerciseBodyweight(e),
            equipment: e.equipment || '',
            tier: getExerciseOrderTier(e, spec.style),
          })),
        };
      })()`,
      env.ctx
    );
    return out;
  });
}

function buildSnapshot() {
  const env = createV1Sandbox();
  const catalogSummary = captureCatalogSummary(env);
  const bridgeCustomsCases = captureBridgeCustomsCases(env);
  const analyticsCases = captureAnalyticsCases(env);
  const { biomechanicsCases, supersetLegalityCases } = captureBiomechanicsAndSupersetCases(env);
  const generatorCases = captureGeneratorCases(env);

  return {
    schemaVersion: 1,
    frozenNowIso: FROZEN_NOW_ISO,
    defaultSeed: DEFAULT_SEED,
    catalogSummary,
    bridgeCustomsCases,
    analyticsCases,
    biomechanicsCases,
    supersetLegalityCases,
    generatorCases,
  };
}

const isCheckMode = process.argv.includes('--check');
const snapshot = buildSnapshot();
const payload = canonicalJson(snapshot);
const digest = crypto.createHash('sha256').update(payload).digest('hex');

if (isCheckMode) {
  if (!fs.existsSync(FIXTURE_PATH)) {
    console.error(`[golden-check] FAIL: missing fixture ${FIXTURE_PATH}`);
    process.exit(1);
  }
  const existing = fs.readFileSync(FIXTURE_PATH, 'utf8');
  if (existing !== payload) {
    const existingDigest = crypto.createHash('sha256').update(existing).digest('hex');
    console.error(
      `[golden-check] FAIL: non-deterministic or stale fixture (existing=${existingDigest}, fresh=${digest})`
    );
    process.exit(1);
  }
  console.log(`[golden-check] PASS: deterministic match sha256=${digest} (${payload.length} bytes)`);
  process.exit(0);
}

fs.mkdirSync(path.dirname(FIXTURE_PATH), { recursive: true });
fs.writeFileSync(FIXTURE_PATH, payload, 'utf8');
console.log(
  `[golden-capture] WROTE ${FIXTURE_PATH} | sha256=${digest} | bytes=${payload.length} | exercises=${snapshot.catalogSummary.totalExercises} | customs=${snapshot.bridgeCustomsCases.length} | analytics=${snapshot.analyticsCases.length} | biomech=${snapshot.biomechanicsCases.length} | supersets=${snapshot.supersetLegalityCases.length} | generators=${snapshot.generatorCases.length}`
);
