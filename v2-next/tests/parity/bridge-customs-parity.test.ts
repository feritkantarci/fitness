import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { describe, it, expect } from 'vitest';
import {
  ActiveSessionSchema,
  MeasurementEntrySchema,
  ScaleEntrySchema,
  WorkoutLogEntrySchema,
  createBridgeCustoms,
  type BridgeCustomsOptions,
} from '@/domain/customs/bridge-customs';
import { stripForbiddenCloudSecrets } from '@/lib/non-destructive-merge';

interface BridgeCustomsCase {
  id: string;
  kind: string;
  output: unknown;
  stats: { repairedCount: number; rejectedCount: number };
}

interface GoldenFixture {
  frozenNowIso: string;
  bridgeCustomsCases: BridgeCustomsCase[];
}

const V2_ROOT = process.cwd();
const REPO_ROOT = path.resolve(V2_ROOT, '..');
const FIXTURE_PATH = path.join(V2_ROOT, 'tests', 'fixtures', 'golden-snapshots.v1.json');

const fixture = JSON.parse(fs.readFileSync(FIXTURE_PATH, 'utf8')) as GoldenFixture;
const FROZEN_NOW_MS = Date.parse(fixture.frozenNowIso);

function getGoldenCase(id: string): BridgeCustomsCase {
  const found = fixture.bridgeCustomsCases.find((c) => c.id === id);
  if (!found) {
    throw new Error(`Missing golden case: ${id}`);
  }
  return found;
}

/**
 * Loads root v1 catalog + helper functions read-only in an isolated VM context
 * so parity tests delegate collaborator hooks identically to capture-golden-snapshots.mjs
 * without duplicating v1 exercise rows or hardcoding expected outputs.
 */
function loadV1Collaborators(): Pick<
  BridgeCustomsOptions,
  | 'resolveExercise'
  | 'getMetricMode'
  | 'isBodyweight'
  | 'calculateSetVolume'
  | 'resolveDefaultTarget'
  | 'enforceOrder'
  | 'assignBlocks'
> {
  const dbText = fs.readFileSync(path.join(REPO_ROOT, 'js', 'exercises-db.js'), 'utf8');
  const sharedCoreText = fs.readFileSync(path.join(REPO_ROOT, 'js', 'chiefs', 'shared-core.js'), 'utf8');
  const generatorText = fs.readFileSync(path.join(REPO_ROOT, 'js', 'chiefs', 'generator-chief.js'), 'utf8');

  const store = new Map<string, string>();
  const ls = {
    get length() {
      return store.size;
    },
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, String(v));
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => {
      store.clear();
    },
  };
  const makeEl = () => ({
    style: { setProperty() {}, removeProperty() {}, getPropertyValue: () => '' },
    classList: { add() {}, remove() {}, toggle: () => false, contains: () => false },
    innerHTML: '',
    innerText: '',
    textContent: '',
    value: '',
    options: [],
    dataset: {},
    children: [],
    addEventListener() {},
    removeEventListener() {},
    setAttribute() {},
    getAttribute: () => null,
    removeAttribute() {},
    closest: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
    getBoundingClientRect: () => ({ top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 }),
  });

  const sandbox: Record<string, unknown> = {
    console: { log() {}, warn() {}, error() {}, info() {} },
    Math,
    Date,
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
    localStorage: ls,
    sessionStorage: ls,
    navigator: { userAgent: 'vitest-parity', onLine: true },
    location: { href: 'http://localhost:3000/', origin: 'http://localhost:3000', hostname: 'localhost', pathname: '/' },
    document: {
      visibilityState: 'visible',
      getElementById: () => makeEl(),
      querySelector: () => null,
      querySelectorAll: () => [],
      createElement: () => makeEl(),
      addEventListener() {},
      removeEventListener() {},
      body: makeEl(),
      documentElement: makeEl(),
      head: makeEl(),
    },
    alert() {},
    confirm: () => true,
    prompt: () => '',
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.self = sandbox;

  const ctx = vm.createContext(sandbox);
  vm.runInContext(dbText, ctx, { filename: 'js/exercises-db.js' });
  vm.runInContext(sharedCoreText, ctx, { filename: 'js/chiefs/shared-core.js' });
  vm.runInContext(generatorText, ctx, { filename: 'js/chiefs/generator-chief.js' });

  const clonePlain = <T,>(v: T): T => (v === undefined ? v : (JSON.parse(JSON.stringify(v)) as T));

  return {
    resolveExercise: (ex) => {
      const fn = ctx.resolveCanonicalDbExercise as ((x: unknown) => Record<string, unknown> | null) | undefined;
      const resolved = fn ? fn(ex) : null;
      return resolved ? clonePlain(resolved) : null;
    },
    getMetricMode: (ex) => {
      const fn = ctx.getExerciseMetricMode as ((x: unknown) => 'reps' | 'time_sec' | 'cardio_min') | undefined;
      return fn ? fn(ex) : 'reps';
    },
    isBodyweight: (ex) => {
      const fn = ctx.isExerciseBodyweight as ((x: unknown) => boolean) | undefined;
      return fn ? fn(ex) : Boolean(ex.isBodyweight);
    },
    calculateSetVolume: (ex, weight, reps) => {
      const fn = ctx.calculateExerciseSetVolume as ((e: unknown, w: unknown, r: unknown) => number) | undefined;
      return fn ? fn(ex, weight, reps) : 0;
    },
    resolveDefaultTarget: (ex) => {
      const fn = ctx.resolveDefaultExerciseSetTarget as ((e: unknown, goal: string) => number) | undefined;
      return fn ? fn(ex, '') : 20;
    },
    enforceOrder: (exercises, style) => {
      const fn = ctx.enforceUniversalBiomechanicalOrder as
        | ((exs: Record<string, unknown>[], st: string) => Record<string, unknown>[])
        | undefined;
      return fn ? fn(exercises, style) : exercises;
    },
    assignBlocks: (exercises, style, scheme, opts) => {
      const fn = ctx.assignAcademicBlockStructure as
        | ((
            exs: Record<string, unknown>[],
            st: string,
            sc: unknown,
            o?: { preserveOrder?: boolean }
          ) => Record<string, unknown>[])
        | undefined;
      return fn ? clonePlain(fn(exercises, style, scheme, opts)) : exercises;
    },
  };
}

const v1Collaborators = loadV1Collaborators();

function makeCustoms() {
  return createBridgeCustoms({
    now: () => FROZEN_NOW_MS,
    ...v1Collaborators,
  });
}

describe('Bridge Customs 8/8 v1 Golden Parity', () => {
  it('has exactly 8 golden cases in bridgeCustomsCases', () => {
    expect(fixture.bridgeCustomsCases).toHaveLength(8);
  });

  it('case 1: bc_empty_workout_rejected', () => {
    const golden = getGoldenCase('bc_empty_workout_rejected');
    const customs = makeCustoms();

    const actual = customs.sanitizeWorkoutLogEntry({
      date: '2026-11-10',
      exercises: [],
    });
    const st = customs.getStats();

    expect(actual).toEqual(golden.output);
    expect({ repairedCount: st.repairedCount, rejectedCount: st.rejectedCount }).toEqual(golden.stats);
  });

  it('case 2: bc_dirty_workout_repaired (empty exercise dropped, cardio zeroed, date repaired)', () => {
    const golden = getGoldenCase('bc_dirty_workout_repaired');
    const customs = makeCustoms();

    const actual = customs.sanitizeWorkoutLogEntry({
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
    });
    const st = customs.getStats();
    const expected = golden.output as Record<string, unknown>;

    expect(actual).not.toBeNull();
    expect(String(actual?.id)).toMatch(/^log_1794398400000_[a-z0-9]{4}$/);
    expect({ ...actual, id: expected.id }).toEqual(expected);
    expect({ repairedCount: st.repairedCount, rejectedCount: st.rejectedCount }).toEqual(golden.stats);
  });

  it('case 3: bc_workout_list_mixed (rejects null, empty, invalid date; repairs valid entry)', () => {
    const golden = getGoldenCase('bc_workout_list_mixed');
    const customs = makeCustoms();

    const actual = customs.sanitizeWorkoutLogsList([
      null,
      { exercises: [] },
      { date: 'invalid-date', exercises: [{ id: 'db_bench_press', sets: [{ weight: 20, reps: 10, completed: true }] }] },
      {
        id: 'log_fixed_01',
        date: '2026-11-10',
        exercises: [{ id: 'db_goblet_squat', sets: [{ weight: 24, reps: 12, completed: true }] }],
      },
    ]);
    const st = customs.getStats();

    expect(actual).toEqual(golden.output);
    expect({ repairedCount: st.repairedCount, rejectedCount: st.rejectedCount }).toEqual(golden.stats);
  });

  it('case 4: bc_generated_payload_normalized', () => {
    const golden = getGoldenCase('bc_generated_payload_normalized');
    const customs = makeCustoms();

    const actual = customs.sanitizeGeneratedWorkoutPayload({
      title: 'Hibrit Seans',
      style: 'superset',
      exercises: [
        { id: 'db_bench_press', targetSets: 3, targetReps: '8-12' },
        { id: 'bw_plank', targetSets: 3, targetReps: '8-12' },
        { id: 'cond_indoor_row', targetSets: 4, targetReps: '8-12' },
        { name: '', id: '' },
      ],
    });
    const st = customs.getStats();

    // v1 resolveCanonicalDbExercise emits metricUnit/trackingType as `undefined` when absent
    // on EXERCISES_DB, and capture-golden-snapshots.mjs canonicalize() serializes `undefined` as `null`.
    // v2 dropUndefinedKeys intentionally omits `undefined` keys for Firestore compatibility.
    const expectedRaw = golden.output as Record<string, unknown>;
    const expectedNormalized = {
      ...expectedRaw,
      exercises: (expectedRaw.exercises as Array<Record<string, unknown>>).map((ex) => {
        const cleaned = { ...ex };
        if (cleaned.metricUnit === null) delete cleaned.metricUnit;
        if (cleaned.trackingType === null) delete cleaned.trackingType;
        return cleaned;
      }),
    };

    const actualExercises = actual?.exercises as Array<Record<string, unknown>>;
    for (const ex of actualExercises) {
      expect(Object.prototype.hasOwnProperty.call(ex, 'metricUnit')).toBe(false);
    }
    expect(actualExercises[2]?.trackingType).toBe('time');
    expect(actual).toEqual(expectedNormalized);
    expect({ repairedCount: st.repairedCount, rejectedCount: st.rejectedCount }).toEqual(golden.stats);
  });

  it('case 5: bc_scale_logs_repaired_and_rejected (<25 and >300 rejected)', () => {
    const golden = getGoldenCase('bc_scale_logs_repaired_and_rejected');
    const customs = makeCustoms();

    const actual = customs.sanitizeScaleLogsList([
      { weight: '84.5' },
      { weight: 0 },
      { weight: 999 },
      { date: '2026-11-10', weight: 83.2 },
      null,
    ]);
    const st = customs.getStats();

    expect(actual).toEqual(golden.output);
    expect({ repairedCount: st.repairedCount, rejectedCount: st.rejectedCount }).toEqual(golden.stats);
  });

  it('case 6: bc_measurement_logs_sanitized (10..250 cm bounds across 7 fields)', () => {
    const golden = getGoldenCase('bc_measurement_logs_sanitized');
    const customs = makeCustoms();

    const actual = customs.sanitizeMeasurementLogsList([
      { date: '2026-11-10', waist: '88.5', chest: 102, bogusField: 123 },
      { date: 'not-a-date', waist: 88 },
      { date: '2026-11-10', waist: -5 },
    ]);
    const st = customs.getStats();

    expect(actual).toEqual(golden.output);
    expect({ repairedCount: st.repairedCount, rejectedCount: st.rejectedCount }).toEqual(golden.stats);
  });

  it('case 7: bc_cloud_export_secrets_stripped (reuses stripForbiddenCloudSecrets)', () => {
    const golden = getGoldenCase('bc_cloud_export_secrets_stripped');
    const customs = makeCustoms();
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

    const actual = customs.sanitizeCloudExportBundle(dirty);
    const { strippedKeys } = stripForbiddenCloudSecrets(dirty);
    const st = customs.getStats();

    expect(actual).toEqual(golden.output);
    expect(strippedKeys).toEqual([
      'user.password',
      'user.passwordHash',
      'user.salt',
      'user.geminiApiKey',
      'user.customOpenAi',
      'tokens.accessToken',
      'tokens.refreshToken',
      'tokens.tredictToken',
    ]);
    expect({ repairedCount: st.repairedCount, rejectedCount: st.rejectedCount }).toEqual(golden.stats);
  });

  it('case 8: bc_active_session_sanitized (preserves valid session verbatim)', () => {
    const golden = getGoldenCase('bc_active_session_sanitized');
    const customs = makeCustoms();

    const actual = customs.sanitizeActiveSession({
      workoutTitle: 'Canlı Seans',
      exercises: [
        {
          id: 'db_bench_press',
          sets: [{ weight: 30, reps: 10, completed: true }],
        },
        null,
      ],
    });
    const st = customs.getStats();

    expect(actual).toEqual(golden.output);
    expect({ repairedCount: st.repairedCount, rejectedCount: st.rejectedCount }).toEqual(golden.stats);
  });
});

describe('Bridge Customs standalone guards, edge cases, and Zod v4 schemas', () => {
  it('repairs cardio weight/volume inflation on exercises and log totalVolumeKg', () => {
    const customs = makeCustoms();
    const repairedLog = customs.sanitizeWorkoutLogEntry({
      id: 'log_cardio_inflated',
      date: '2026-11-11',
      totalVolumeKg: 5000,
      exercises: [
        {
          id: 'db_bench_press',
          sets: [{ weight: 40, reps: 10, completed: true }],
        },
        {
          id: 'cond_indoor_row',
          weight: 50,
          maxWeight: 50,
          exerciseVolume: 1500,
          sets: [{ durationMin: 15, weight: 50, volume: 750, completed: true }],
        },
      ],
    });

    expect(repairedLog).not.toBeNull();
    const exercises = repairedLog?.exercises as Array<Record<string, unknown>>;
    expect(exercises[1]?.weight).toBe(0);
    expect(exercises[1]?.maxWeight).toBe(0);
    expect(exercises[1]?.exerciseVolume).toBe(0);
    const cardioSets = exercises[1]?.sets as Array<Record<string, unknown>>;
    expect(cardioSets[0]?.weight).toBe(0);
    expect(cardioSets[0]?.volume).toBe(0);
    expect(repairedLog?.totalVolumeKg).toBe(400);
  });

  it('rejects scale weights outside 25..300 and accepts boundary values', () => {
    const customs = createBridgeCustoms({ now: () => FROZEN_NOW_MS });
    expect(customs.sanitizeScaleEntry({ weight: 24.99, date: '2026-11-11' })).toBeNull();
    expect(customs.sanitizeScaleEntry({ weight: 300.01, date: '2026-11-11' })).toBeNull();
    expect(customs.sanitizeScaleEntry({ weight: Number.NaN, date: '2026-11-11' })).toBeNull();
    expect(customs.sanitizeScaleEntry({ weight: 25, date: '2026-11-11' })?.weight).toBe(25);
    expect(customs.sanitizeScaleEntry({ weight: 300, date: '2026-11-11' })?.weight).toBe(300);
    expect(customs.sanitizeScaleEntry({ weight: 80, date: 'not-a-date' })).toBeNull();
  });

  it('enforces 10..250 cm measurement bounds across all 7 fields and rejects empty/bad dates', () => {
    const customs = createBridgeCustoms({ now: () => FROZEN_NOW_MS });
    const entry = customs.sanitizeMeasurementEntry({
      date: '2026-11-11',
      waist: 9.9,
      chest: 10,
      shoulder: 250,
      arms: 250.1,
      thigh: 58.34,
      hips: '',
      neck: null,
      note: undefined,
    });

    expect(entry).toEqual({
      id: `meas_${FROZEN_NOW_MS}`,
      date: '2026-11-11',
      timestamp: Date.parse('2026-11-11T09:00:00.000Z'),
      waist: null,
      chest: 10,
      shoulder: 250,
      arms: null,
      thigh: 58.3,
      hips: null,
      neck: null,
    });
    expect(Object.prototype.hasOwnProperty.call(entry as object, 'note')).toBe(false);
    expect(customs.sanitizeMeasurementEntry({ date: '2026-11-11', waist: 9, arms: 251 })).toBeNull();
    expect(customs.sanitizeMeasurementEntry({ date: '2026-11-11' })).toBeNull();
  });

  it('rejects invalid active sessions and accepts valid ones without undefined keys', () => {
    const customs = createBridgeCustoms({ now: () => FROZEN_NOW_MS });
    expect(customs.sanitizeActiveSession(null)).toBeNull();
    expect(customs.sanitizeActiveSession({})).toBeNull();
    expect(customs.sanitizeActiveSession({ exercises: [] })).toBeNull();
    expect(
      customs.sanitizeActiveSession({ exercises: [{ id: 'db_bench_press', note: undefined }] })
    ).toEqual({ exercises: [{ id: 'db_bench_press' }] });
    expect(customs.sanitizeActiveSession({ exercises: [undefined] })).toBeNull();
    expect(customs.getStats().rejectedCount).toBe(4);
    customs.resetStats();
    expect(customs.getStats()).toEqual({ repairedCount: 0, rejectedCount: 0, lastEvents: [] });
  });

  it('guards non-finite numeric sets, weight, and reps against empty arrays or Infinity volume', () => {
    const customs = createBridgeCustoms({ now: () => FROZEN_NOW_MS });

    const nanSets = customs.sanitizeWorkoutLogExercise({
      id: 'db_bench_press',
      name: 'Bench',
      sets: Number.NaN,
      weight: Number.POSITIVE_INFINITY,
      reps: Number.POSITIVE_INFINITY,
    });
    expect(nanSets?.sets).toEqual([
      { setNo: 1, weight: 0, reps: 10, completed: true, volume: 0 },
    ]);

    const infSets = customs.sanitizeWorkoutLogExercise({
      id: 'db_squat',
      name: 'Squat',
      sets: Number.POSITIVE_INFINITY,
      weight: Number.NaN,
      reps: Number.NaN,
    });
    expect(infSets?.sets).toEqual([
      { setNo: 1, weight: 0, reps: 10, completed: true, volume: 0 },
    ]);
  });

  it('exposes working Zod v4 structural schemas', () => {
    expect(ScaleEntrySchema.safeParse({ weight: 80 }).success).toBe(true);
    expect(ScaleEntrySchema.safeParse({}).success).toBe(false);
    expect(MeasurementEntrySchema.safeParse({ waist: 88, extra: true }).success).toBe(true);
    expect(ActiveSessionSchema.safeParse({ exercises: [{ id: 'a' }] }).success).toBe(true);
    expect(ActiveSessionSchema.safeParse({ exercises: [] }).success).toBe(false);
    expect(WorkoutLogEntrySchema.safeParse({ exercises: [{ id: 'a' }] }).success).toBe(true);
    expect(WorkoutLogEntrySchema.safeParse({ detailedExercises: [{ id: 'a' }] }).success).toBe(true);
    expect(WorkoutLogEntrySchema.safeParse({ exercises: [] }).success).toBe(false);
  });

  it('normalizes cardio/time targets standalone without v1 generator callbacks and expands numeric sets', () => {
    const customs = createBridgeCustoms({
      now: () => FROZEN_NOW_MS,
      getMetricMode: (ex) => {
        if (ex.id === 'cond_indoor_row') return 'cardio_min';
        if (ex.id === 'bw_plank') return 'time_sec';
        return 'reps';
      },
    });

    const ex = customs.sanitizeWorkoutLogExercise({
      id: 'db_bench_press',
      name: 'Bench',
      sets: 3,
      weight: -5,
      reps: 10,
    });
    expect(ex?.sets).toEqual([
      { setNo: 1, weight: 0, reps: 10, completed: true, volume: 0 },
      { setNo: 2, weight: 0, reps: 10, completed: true, volume: 0 },
      { setNo: 3, weight: 0, reps: 10, completed: true, volume: 0 },
    ]);

    const gen = customs.sanitizeGeneratedWorkoutPayload({
      exercises: [
        { id: 'cond_indoor_row', name: 'Row', targetSets: 4, targetReps: '8-12' },
        { id: 'bw_plank', name: 'Plank', targetSets: 3, targetReps: '8-12' },
      ],
    });
    const genExs = gen?.exercises as Array<Record<string, unknown>>;
    expect(genExs[0]?.targetSets).toBe(1);
    expect(genExs[0]?.sets).toBe(1);
    expect(genExs[0]?.targetReps).toBe('20 dk');
    expect(genExs[1]?.targetReps).toBe('30 sn');

    const blocked = customs.sanitizeGeneratedWorkoutPayload({
      equipmentWarning: 'Eksik ekipman',
      exercises: [],
    });
    expect(blocked?.isBlockedEmpty).toBe(true);
    expect(customs.sanitizeGeneratedWorkoutPayload({ exercises: [] })).toBeNull();
  });
});
