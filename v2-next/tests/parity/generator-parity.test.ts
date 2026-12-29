import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { getBaseExercises, type CatalogExercise } from '@/domain/catalog/catalog';
import {
  assignAcademicBlockStructure,
  getExerciseAnatomy,
  getExerciseMovementFamily,
  getExerciseOrderTier,
  getExercisePrimaryMuscleKeys,
  getEffectiveExerciseCategory,
  hasBiomechAngleAndMuscleConflict,
  hasSynergistPreExhaustionViolation,
  isBurnoutOrFinisherExercise,
  isRealBackPullExercise,
  type WorkoutStyle,
} from '@/domain/biomechanics/biomechanics-engine';
import {
  buildValidatedAiWorkoutFromSelection,
  createMulberry32,
  generateWeeklyPlan,
  generateWorkout,
  getRecentAndScheduledMuscleContext,
  parseUserWishConstraints,
  selectAiWeeklyTemplate,
  swapSingleExercise,
  type WorkoutGoal,
} from '@/domain/generator/generator-engine';
import type { WorkoutLogRecord } from '@/domain/history/history-engine';

interface GoldenGeneratorExercise {
  id: string;
  blockLabel: string;
  blockType: string;
  supersetGroupId: string | null;
  targetSets: number;
  targetReps: string;
  metricMode: 'reps' | 'time_sec' | 'cardio_min';
  isBodyweight: boolean;
  equipment: string;
  tier: number;
}

interface GoldenGeneratorCase {
  id: string;
  doctrine: string;
  style: WorkoutStyle;
  goal: WorkoutGoal;
  equipments: string[];
  splits: string[];
  excludedIds: string[];
  blockCount: number;
  exerciseIds: string[];
  exercises: GoldenGeneratorExercise[];
}

interface GoldenFixture {
  frozenNowIso: string;
  defaultSeed: number;
  generatorCases: GoldenGeneratorCase[];
}

const FIXTURE_PATH = path.join(process.cwd(), 'tests', 'fixtures', 'golden-snapshots.v1.json');
const fixture = JSON.parse(fs.readFileSync(FIXTURE_PATH, 'utf8')) as GoldenFixture;
const FROZEN_NOW_MS = Date.parse(fixture.frozenNowIso);

const catalog = getBaseExercises();
const byId = new Map<string, CatalogExercise>(catalog.map((e) => [e.id, e]));

function toIsoDateKeyLocal(dt: Date): string {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// Mirror exact input specs from scripts/capture-golden-snapshots.mjs
const GENERATOR_CASE_SPECS: Record<
  string,
  { seed: number; duration: string; wish: string; history: WorkoutLogRecord[] }
> = {
  gen_full_gym_fresh: {
    seed: 5001,
    duration: '45',
    wish: '',
    history: [],
  },
  gen_home_db_bw_excluded: {
    seed: 5002,
    duration: '45',
    wish: '',
    history: [],
  },
  gen_consecutive_day_recovery: {
    seed: 5003,
    duration: '45',
    wish: '',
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
  gen_conditioning_flow: {
    seed: 5004,
    duration: '40',
    wish: 'kondisyon plank side plank',
    history: [],
  },
};

describe('Generator Engine — 4/4 Golden Parity + Watchdog T13/T14/T31/T32/T33/T78/T82/T88', () => {
  it('matches all 4 generatorCases in golden-snapshots.v1.json byte-for-byte on exerciseIds, blocks, sets/reps, and tiers', () => {
    expect(fixture.generatorCases).toHaveLength(4);

    for (const expected of fixture.generatorCases) {
      const spec = GENERATOR_CASE_SPECS[expected.id];
      expect(spec, `Missing spec for ${expected.id}`).toBeDefined();
      if (!spec) continue;

      const generated = generateWorkout({
        doctrine: expected.doctrine as never,
        customWish: spec.wish,
        equipments: expected.equipments,
        splits: expected.splits,
        style: expected.style,
        goal: expected.goal,
        duration: spec.duration,
        excludedIds: expected.excludedIds,
        history: spec.history,
        nowMs: FROZEN_NOW_MS,
        random: createMulberry32(spec.seed),
      });

      const actualSummary = {
        id: expected.id,
        doctrine: generated.doctrine,
        style: generated.style,
        goal: expected.goal,
        equipments: [...expected.equipments].sort(),
        splits: [...expected.splits].sort(),
        excludedIds: [...expected.excludedIds].sort(),
        blockCount: new Set(generated.exercises.map((e) => e.blockLabel || '')).size,
        exerciseIds: generated.exercises.map((e) => e.id),
        exercises: generated.exercises.map((e) => ({
          id: e.id,
          blockLabel: e.blockLabel || '',
          blockType: e.blockType || '',
          supersetGroupId: e.supersetGroupId || null,
          targetSets: Number(e.targetSets ?? 0),
          targetReps: String(e.targetReps ?? ''),
          metricMode: e.metricMode ?? 'reps',
          isBodyweight: Boolean(e.isBodyweight),
          equipment: e.equipment || '',
          tier: getExerciseOrderTier(e, expected.style, catalog),
        })),
      };

      expect(actualSummary, `Mismatch on generatorCase ${expected.id}`).toEqual(expected);
    }
  });

  it('T13: isolates excludedExercises & home equipment and stamps 3-mode targets cleanly', () => {
    const generated = generateWorkout({
      doctrine: 'bb_hybrid',
      equipments: ['dumbbell', 'bodyweight'],
      splits: ['full_body'],
      excludedIds: ['db_bench_press'],
      nowMs: FROZEN_NOW_MS,
      random: createMulberry32(1301),
    });

    expect(generated.exercises.length).toBeGreaterThanOrEqual(4);
    expect(generated.exercises.some((e) => e.id === 'db_bench_press')).toBe(false);
    expect(
      generated.exercises.filter((e) => !['dumbbell', 'bodyweight'].includes(e.equipment))
    ).toHaveLength(0);

    const stamped = assignAcademicBlockStructure(
      [{ ...byId.get('bw_plank')! }, { ...byId.get('cond_indoor_row')! }],
      'straight',
      { sets: 3, reps: '8-12', rest: 60 },
      {},
      catalog
    );
    expect(stamped[0]?.targetReps).toBe('30 sn');
    expect(stamped[1]?.targetReps).toBe('20 dk');
    expect(stamped[1]?.targetSets).toBe(1);
  });

  it('T14: enforces consecutive-day non-overlapping 31-submuscle selection (A3) in both daily and weekly plans', () => {
    const yesterdayMs = FROZEN_NOW_MS - 24 * 3600 * 1000;
    const yesterdayIso = toIsoDateKeyLocal(new Date(yesterdayMs));
    const daily = generateWorkout({
      doctrine: 'bb_hybrid',
      splits: ['full_body'],
      nowMs: FROZEN_NOW_MS,
      random: createMulberry32(1401),
      history: [
        {
          id: 'h_yest',
          date: yesterdayIso,
          timestamp: yesterdayMs,
          exercises: [
            { id: 'db_bench_press', name: 'Dambıl Bench Press', sets: [{ weight: 20, reps: 10, completed: true }] },
            { id: 'db_overhead_press', name: 'Dambıl Overhead Press', sets: [{ weight: 15, reps: 10, completed: true }] },
            { id: 'db_goblet_squat', name: 'Dambıl Goblet Squat', sets: [{ weight: 24, reps: 10, completed: true }] },
            { id: 'bw_pullup', name: 'Barfiks', sets: [{ weight: 0, reps: 8, completed: true }] },
            { id: 'bw_plank', name: 'Plank', sets: [{ weight: 0, reps: 40, completed: true }] },
          ],
        },
      ],
    });

    const blocked = new Set(daily.historyContext.adjacentBlockedSubKeys31);
    expect(blocked.size).toBeGreaterThan(0);
    for (const ex of daily.exercises) {
      const anat = getExerciseAnatomy(ex, catalog);
      for (const pk of anat.primarySubKeys ?? []) {
        expect(blocked.has(pk), `Unexpected consecutive-day overlap ${ex.id}:${pk}`).toBe(false);
      }
    }

    // Weekly consecutive-day test: Friday 2026-11-20 -> Fri/Sat/Sun full_body_abc
    const friNow = Date.parse('2026-11-20T07:00:00.000Z');
    const weekly = generateWeeklyPlan({
      templateKey: 'fullbody_3day',
      history: [],
      nowMs: friNow,
      random: createMulberry32(1402),
    });

    expect(weekly.days.length).toBeGreaterThanOrEqual(2);
    for (let i = 1; i < weekly.days.length; i++) {
      const prevExs = weekly.days[i - 1]!.workout.exercises;
      const curExs = weekly.days[i]!.workout.exercises;
      const prevP31 = new Set<string>();
      for (const ex of prevExs) {
        const anat = getExerciseAnatomy(ex, catalog);
        for (const pk of anat.primarySubKeys ?? []) prevP31.add(pk);
      }
      for (const ex of curExs) {
        const anat = getExerciseAnatomy(ex, catalog);
        for (const pk of anat.primarySubKeys ?? []) {
          expect(prevP31.has(pk), `Weekly consecutive day overlap ${ex.id}:${pk}`).toBe(false);
        }
      }
    }
  });

  it('T31: maintains 5-tier order, 0 B2 violations, realBack>=2, Push/Pull<=1.35 across 4 styles, and functional cardio tail', () => {
    const styles: WorkoutStyle[] = ['straight', 'superset', 'superset_light', 'superset_intense'];

    for (const st of styles) {
      const w = generateWorkout({
        doctrine: 'bb_hybrid',
        splits: ['upper'],
        style: st,
        duration: '60',
        nowMs: FROZEN_NOW_MS,
        random: createMulberry32(3101),
      });

      let seenNonComp = false;
      let realBack = 0;
      let pushC = 0;
      let pullC = 0;

      w.exercises.forEach((ex, idx) => {
        const t = getExerciseOrderTier(ex, st, catalog);
        expect(seenNonComp && t <= 2, `Tier inversion in ${st} at ${ex.id}`).toBe(false);
        if (idx < 3) {
          expect(isBurnoutOrFinisherExercise(ex), `Early burnout ${ex.id}`).toBe(false);
        }
        if (t >= 3) seenNonComp = true;

        for (let pi = 0; pi < idx; pi++) {
          expect(
            hasSynergistPreExhaustionViolation(w.exercises[pi]!, ex, st, catalog),
            `B2 violation ${w.exercises[pi]!.id} -> ${ex.id} in ${st}`
          ).toBe(false);
        }
        if (isRealBackPullExercise(ex, catalog)) realBack++;

        const pk = getExercisePrimaryMuscleKeys(ex, catalog);
        const ec = getEffectiveExerciseCategory(ex);
        const trapsOnly = pk.length > 0 && pk.every((k) => k === 'traps');
        if (
          ec === 'push' ||
          pk.some(
            (k) =>
              k.startsWith('chest_') ||
              k === 'shoulders_front' ||
              k === 'shoulders_side' ||
              k.startsWith('triceps_')
          )
        ) {
          pushC++;
        }
        if (
          !trapsOnly &&
          (ec === 'pull' ||
            pk.some((k) => k.startsWith('back_') || k === 'shoulders_rear' || k === 'biceps'))
        ) {
          pullC++;
        }
      });

      expect(w.exercises.length).toBeGreaterThanOrEqual(4);
      expect(realBack).toBeGreaterThanOrEqual(2);
      expect(pullC > 0 ? pushC / pullC : 99).toBeLessThanOrEqual(1.35);
    }

    const funcW = generateWorkout({
      doctrine: 'bb_hybrid',
      splits: ['functional'],
      style: 'superset',
      duration: '45',
      nowMs: FROZEN_NOW_MS,
      random: createMulberry32(3102),
    });
    const jumpIdx = funcW.exercises.findIndex((e) => e.id === 'bw_jumping_jack');
    const lastCompIdx = funcW.exercises.reduce(
      (mx, e, i) => (getExerciseOrderTier(e, 'superset', catalog) <= 2 ? i : mx),
      -1
    );
    if (jumpIdx !== -1 && lastCompIdx !== -1) {
      expect(jumpIdx).toBeGreaterThan(lastCompIdx);
    }
  });

  it('T32: enforces 34h/46h calibrated fatigue window, +24h zero collisions, and 3-day cooldown lock', () => {
    const t0 = Date.parse('2026-11-10T10:00:00.000Z');
    const day1Iso = toIsoDateKeyLocal(new Date(t0));
    const makeSets = (n: number, rpe: number) =>
      Array.from({ length: n }, (_, i) => ({
        setNo: i + 1,
        weight: 20,
        reps: 10,
        rpe,
        completed: true,
      }));

    const day1Normal: WorkoutLogRecord = {
      id: 'log_d1_norm',
      date: day1Iso,
      timestamp: t0,
      rpe: '7',
      program: 'Üst Vücut',
      exercises: [
        { id: 'db_bench_press', name: 'Dambıl Bench Press', muscle: 'Göğüs', sets: makeSets(3, 7) },
        { id: 'bw_pullup', name: 'Barfiks', muscle: 'Sırt', sets: makeSets(3, 7) },
      ],
    };

    const day1Over: WorkoutLogRecord = {
      id: 'log_d1_over',
      date: day1Iso,
      timestamp: t0,
      rpe: '9',
      program: 'Üst Vücut Ağır',
      exercises: [
        { id: 'db_bench_press', name: 'Dambıl Bench Press', muscle: 'Göğüs', sets: makeSets(5, 9) },
        { id: 'bw_pullup', name: 'Barfiks', muscle: 'Sırt', sets: makeSets(5, 9) },
      ],
    };

    // +24h upper generation has 0 primary 31-subkey collision
    const d2W = generateWorkout({
      doctrine: 'bb_hybrid',
      splits: ['upper'],
      history: [day1Normal],
      nowMs: t0 + 24 * 3600 * 1000,
      random: createMulberry32(3201),
    });
    const d1P31 = new Set<string>([
      ...(getExerciseAnatomy(byId.get('db_bench_press')!, catalog).primarySubKeys ?? []),
      ...(getExerciseAnatomy(byId.get('bw_pullup')!, catalog).primarySubKeys ?? []),
    ]);
    for (const ex of d2W.exercises) {
      const p31 = getExerciseAnatomy(ex, catalog).primarySubKeys ?? [];
      expect(p31.some((k) => d1P31.has(k))).toBe(false);
    }

    // +40h: normal RPE7 recovered, 5-set RPE9 still fatigued
    const ctxNorm40 = getRecentAndScheduledMuscleContext({
      history: [day1Normal],
      referenceTimeMs: t0 + 40 * 3600 * 1000,
      catalog,
    });
    expect(ctxNorm40.adjacentPrevDaySubKeys31.has('chest_mid')).toBe(false);
    expect(ctxNorm40.adjacentPrevDaySubKeys31.has('back_lats')).toBe(false);
    expect(ctxNorm40.fatiguedMuscles48h.includes('Göğüs')).toBe(false);

    const ctxOver40 = getRecentAndScheduledMuscleContext({
      history: [day1Over],
      referenceTimeMs: t0 + 40 * 3600 * 1000,
      catalog,
    });
    expect(ctxOver40.adjacentPrevDaySubKeys31.has('chest_mid')).toBe(true);
    expect(ctxOver40.adjacentPrevDaySubKeys31.has('back_lats')).toBe(true);

    // +48h 3-day cooldown lock
    const day2Log: WorkoutLogRecord = {
      id: 'log_d2',
      date: toIsoDateKeyLocal(new Date(t0 + 24 * 3600 * 1000)),
      timestamp: t0 + 24 * 3600 * 1000,
      program: 'Alt Vücut',
      exercises: [
        { id: 'bb_back_squat', name: 'Barbell Back Squat', muscle: 'Bacak', sets: makeSets(3, 7) },
        { id: 'db_rdl', name: 'Dambıl RDL', muscle: 'Arka Bacak', sets: makeSets(3, 7) },
      ],
    };
    const d3W = generateWorkout({
      doctrine: 'bb_hybrid',
      splits: ['full_body'],
      history: [day1Normal, day2Log],
      nowMs: t0 + 48 * 3600 * 1000,
      random: createMulberry32(3202),
    });
    const pastIds = new Set(['db_bench_press', 'bw_pullup', 'bb_back_squat', 'db_rdl']);
    expect(d3W.exercises.filter((e) => pastIds.has(e.id))).toHaveLength(0);
  });

  it('T33: excludes back on "sırt ağrım var", compensates 0-set back/legs after 3-day push, and enforces Slot 0 Tier<=2', () => {
    const t0 = Date.parse('2026-11-10T10:00:00.000Z');
    const wishW = generateWorkout({
      doctrine: 'bb_hybrid',
      customWish: 'sırt ağrım var',
      splits: ['full_body'],
      history: [],
      nowMs: t0,
      random: createMulberry32(3301),
    });

    expect(wishW.exercises.length).toBeGreaterThanOrEqual(4);
    for (const ex of wishW.exercises) {
      expect(isRealBackPullExercise(ex, catalog)).toBe(false);
      const pk = getExerciseAnatomy(ex, catalog).primarySubKeys ?? getExercisePrimaryMuscleKeys(ex, catalog);
      expect(pk.some((k) => k === 'back_lats' || k === 'back_mid' || k === 'back_lower')).toBe(false);
    }

    const pushSets = [
      { weight: 20, reps: 10, completed: true },
      { weight: 20, reps: 10, completed: true },
      { weight: 20, reps: 10, completed: true },
    ];
    const logs3d: WorkoutLogRecord[] = [0, 1, 2].map((dOff) => ({
      id: `push_${dOff}`,
      date: toIsoDateKeyLocal(new Date(t0 + dOff * 24 * 3600 * 1000)),
      timestamp: t0 + dOff * 24 * 3600 * 1000,
      program: 'İtiş',
      exercises: [
        { id: 'db_bench_press', name: 'Dambıl Bench Press', muscle: 'Göğüs', sets: pushSets },
        { id: 'db_incline_press', name: 'Incline Dambıl Press', muscle: 'Üst Göğüs', sets: pushSets },
        { id: 'bw_dips', name: 'Paralel Bar Dips', muscle: 'Alt Göğüs', sets: pushSets },
      ],
    }));

    const d4W = generateWorkout({
      doctrine: 'bb_hybrid',
      splits: ['full_body'],
      history: logs3d,
      nowMs: t0 + 72 * 3600 * 1000,
      random: createMulberry32(3302),
    });
    expect(d4W.exercises.some((e) => isRealBackPullExercise(e, catalog))).toBe(true);
    expect(
      d4W.exercises.some((e) =>
        getExercisePrimaryMuscleKeys(e, catalog).some(
          (k) => k.startsWith('legs_quad') || k.startsWith('legs_ham') || k.startsWith('legs_glute')
        )
      )
    ).toBe(true);
    expect(getExerciseOrderTier(d4W.exercises[0]!, 'superset', catalog)).toBeLessThanOrEqual(2);
  });

  it('T78: strips past-workout clause in wish parser, bans previous completed exercises, and guarantees >=2 core exercises in AI gate', () => {
    const prevFuncIds = [
      'db_clean_and_press',
      'kb_swing',
      'db_thruster',
      'db_rotational_gorilla_row',
      'bw_burpee',
    ];
    const history: WorkoutLogRecord[] = [
      {
        id: 'log_prev_func',
        date: toIsoDateKeyLocal(new Date(FROZEN_NOW_MS - 24 * 3600 * 1000)),
        timestamp: FROZEN_NOW_MS - 24 * 3600 * 1000,
        program: 'Fonksiyonel Fitness',
        rpe: '8',
        exercises: prevFuncIds.map((id) => ({
          id,
          name: id,
          completedSetsCount: 3,
          sets: [
            { weight: 12, reps: 10, completed: true },
            { weight: 12, reps: 10, completed: true },
            { weight: 12, reps: 10, completed: true },
          ],
        })),
      },
    ];

    const exactWish =
      'fonksiyonel fitness hareketlerinde oluşan önceki antremanımı baz alarak bu antremanda eksik kasları çalıştıracak ama karın hareketlerine mutlaka yer vererek bir antreman programı oluştur.';

    const parsed = parseUserWishConstraints(exactWish, catalog, null);
    expect(parsed.wantsMissingMuscles).toBe(true);
    expect(parsed.preferredDoctrine).not.toBe('func_hybrid');
    expect(parsed.preferredDoctrine).not.toBe('func_pure');
    expect(parsed.explicitFocusMuscles).toContain('core');

    const prevSet = new Set(prevFuncIds);
    const aiOut = buildValidatedAiWorkoutFromSelection(
      {
        title: 'Kötü Tekrar Denemesi',
        coachNote: 'Test.',
        exercises: [
          { id: 'db_clean_and_press', targetSets: 3, targetReps: '10', restSec: 60 },
          { id: 'kb_swing', targetSets: 3, targetReps: '12', restSec: 60 },
          { id: 'db_thruster', targetSets: 3, targetReps: '10', restSec: 60 },
          { id: 'db_bench_press', targetSets: 3, targetReps: '10', restSec: 60 },
        ],
      },
      {
        style: 'superset',
        requestedDurationMin: 45,
        splits: ['full_body'],
        wishParsed: parsed,
        catalog,
        history,
        nowMs: FROZEN_NOW_MS,
        isRevision: false,
      }
    );

    expect(aiOut).not.toBeNull();
    expect(aiOut!.exercises.length).toBeGreaterThanOrEqual(4);
    expect(aiOut!.exercises.some((e) => prevSet.has(e.id))).toBe(false);
    const coreCount = aiOut!.exercises.filter((e) =>
      getExercisePrimaryMuscleKeys(e, catalog).some((k) => k.startsWith('core_'))
    ).length;
    expect(coreCount).toBeGreaterThanOrEqual(2);
  });

  it('T82: enforces pure isolated splits (chest, back, arms, core, chest+arms) with zero muscle leakage', () => {
    expect(selectAiWeeklyTemplate('ppl_3day')).toBe('upper_lower_full');

    const equipments = ['dumbbell', 'bench', 'kettlebell', 'bodyweight'];

    const chestW = generateWorkout({
      splits: ['iso_chest'],
      equipments,
      nowMs: FROZEN_NOW_MS,
      random: createMulberry32(8201),
    });
    expect(chestW.exercises.length).toBeGreaterThanOrEqual(4);
    expect(
      chestW.exercises.every((e) => {
        const pk = getExercisePrimaryMuscleKeys(e, catalog);
        return pk.some((k) => k.startsWith('chest_')) && !pk.some((k) => k.startsWith('legs_'));
      })
    ).toBe(true);

    const backW = generateWorkout({
      splits: ['iso_back'],
      equipments,
      nowMs: FROZEN_NOW_MS,
      random: createMulberry32(8202),
    });
    expect(backW.exercises.length).toBeGreaterThanOrEqual(4);
    expect(
      backW.exercises.every((e) => {
        const pk = getExercisePrimaryMuscleKeys(e, catalog);
        return (
          pk.some((k) => k.startsWith('back_')) &&
          !pk.includes('biceps') &&
          e.id !== 'db_farmers_walk'
        );
      })
    ).toBe(true);

    const armsW = generateWorkout({
      splits: ['iso_arms'],
      equipments,
      nowMs: FROZEN_NOW_MS,
      random: createMulberry32(8203),
    });
    expect(armsW.exercises.length).toBeGreaterThanOrEqual(4);
    expect(
      armsW.exercises.every((e) => {
        const pk = getExercisePrimaryMuscleKeys(e, catalog);
        return (
          pk.some((k) => k === 'biceps' || k.startsWith('triceps_') || k === 'brachialis') &&
          !pk.some((k) => k.startsWith('chest_') || k.startsWith('legs_') || k.startsWith('core_'))
        );
      })
    ).toBe(true);

    const coreW = generateWorkout({
      splits: ['iso_core'],
      equipments,
      nowMs: FROZEN_NOW_MS,
      random: createMulberry32(8204),
    });
    expect(coreW.exercises.length).toBeGreaterThanOrEqual(3);
    expect(
      coreW.exercises.every((e) => {
        const pk = getExercisePrimaryMuscleKeys(e, catalog);
        return (
          pk.some((k) => k.startsWith('core_')) &&
          !pk.some((k) => k.startsWith('legs_') || k.startsWith('chest_'))
        );
      })
    ).toBe(true);

    const chestArmsW = generateWorkout({
      splits: ['iso_chest', 'iso_arms'],
      equipments,
      nowMs: FROZEN_NOW_MS,
      random: createMulberry32(8205),
    });
    expect(chestArmsW.exercises.length).toBeGreaterThanOrEqual(4);
    expect(
      chestArmsW.exercises.some((e) =>
        getExercisePrimaryMuscleKeys(e, catalog).some((k) => k.startsWith('chest_'))
      )
    ).toBe(true);
    expect(
      chestArmsW.exercises.some((e) =>
        getExercisePrimaryMuscleKeys(e, catalog).some(
          (k) => k === 'biceps' || k.startsWith('triceps_')
        )
      )
    ).toBe(true);
    expect(
      chestArmsW.exercises.every((e) => {
        const pk = getExercisePrimaryMuscleKeys(e, catalog);
        return (
          (pk.some((k) => k.startsWith('chest_')) ||
            pk.some((k) => k === 'biceps' || k.startsWith('triceps_'))) &&
          !pk.some((k) => k.startsWith('legs_') || k.startsWith('back_'))
        );
      })
    ).toBe(true);
  });

  it('T88: locks recent same-day (6h) and yesterday 31-subkeys automatically by default, while allowing explicit repeat requests', () => {
    const baseMs = Date.parse('2026-12-29T15:00:00.000Z');
    const pushIds = ['bb_bench_press', 'db_incline_press', 'db_overhead_press', 'mach_triceps_pushdown'];
    const push31 = new Set<string>();
    for (const id of pushIds) {
      const ex = byId.get(id)!;
      for (const pk of getExerciseAnatomy(ex, catalog).primarySubKeys ?? []) {
        push31.add(pk);
      }
    }

    const sameDayHistory: WorkoutLogRecord[] = [
      {
        id: 't88_today',
        date: '2026-12-29',
        timestamp: baseMs - 6 * 3600 * 1000,
        program: 'Sabah İtiş',
        exercises: pushIds.map((id) => ({
          id,
          name: byId.get(id)!.name,
          sets: [
            { weight: 20, reps: 10, completed: true },
            { weight: 20, reps: 10, completed: true },
            { weight: 20, reps: 10, completed: true },
          ],
        })),
      },
    ];

    const sameDayW = generateWorkout({
      doctrine: 'bb_hybrid',
      splits: ['full_body'],
      style: 'superset',
      duration: '45',
      history: sameDayHistory,
      nowMs: baseMs,
      random: createMulberry32(8801),
    });
    expect(sameDayW.exercises.length).toBeGreaterThanOrEqual(4);
    for (const ex of sameDayW.exercises) {
      const p31 = getExerciseAnatomy(ex, catalog).primarySubKeys ?? [];
      expect(p31.some((k) => push31.has(k))).toBe(false);
    }

    // Yesterday push -> empty wish in AI gate auto-replaces chest/triceps
    const yestHistory: WorkoutLogRecord[] = [
      {
        id: 't88_yest',
        date: '2026-12-28',
        timestamp: baseMs - 24 * 3600 * 1000,
        program: 'Dün İtiş',
        exercises: pushIds.map((id) => ({
          id,
          name: byId.get(id)!.name,
          sets: [
            { weight: 20, reps: 10, completed: true },
            { weight: 20, reps: 10, completed: true },
            { weight: 20, reps: 10, completed: true },
          ],
        })),
      },
    ];

    const aiBadInput = [
      { id: 'db_bench_press', targetSets: 3, targetReps: '10' },
      { id: 'bw_classic_pushup', targetSets: 3, targetReps: '12' },
      { id: 'mach_pec_deck', targetSets: 3, targetReps: '12' },
      { id: 'db_triceps_overhead', targetSets: 3, targetReps: '12' },
      { id: 'db_goblet_squat', targetSets: 3, targetReps: '10' },
    ];

    const wAiDefault = buildValidatedAiWorkoutFromSelection(
      { title: 'AI Normal', exercises: aiBadInput },
      {
        style: 'superset',
        requestedDurationMin: 45,
        splits: ['full_body'],
        wishParsed: parseUserWishConstraints('', catalog),
        catalog,
        history: yestHistory,
        nowMs: baseMs,
        isRevision: false,
      }
    );
    expect(wAiDefault).not.toBeNull();
    expect(wAiDefault!.exercises.length).toBeGreaterThanOrEqual(4);
    expect(Boolean(wAiDefault!.fatigueWarning)).toBe(true);
    expect(wAiDefault!.historyContext.adjacentBlockedSubKeys31.length).toBeGreaterThan(0);
    for (const ex of wAiDefault!.exercises) {
      const p31 = getExerciseAnatomy(ex, catalog).primarySubKeys ?? [];
      expect(p31.some((k) => push31.has(k))).toBe(false);
    }

    // Explicit repeat wish preserves db_bench_press
    const wRepeat = buildValidatedAiWorkoutFromSelection(
      { title: 'AI Tekrar', exercises: aiBadInput },
      {
        style: 'superset',
        requestedDurationMin: 45,
        splits: ['full_body'],
        wishParsed: parseUserWishConstraints(
          'Dünkü antrenmandaki hareketlerin aynısını tekrar yapmak istiyorum',
          catalog
        ),
        catalog,
        history: yestHistory,
        nowMs: baseMs,
        isRevision: false,
      }
    );
    expect(wRepeat).not.toBeNull();
    expect(wRepeat!.exercises.some((e) => e.id === 'db_bench_press')).toBe(true);
  });

  it('swapSingleExercise replaces safely while respecting excludedIds, biomechanics, and adjacentBlockedSubKeys31', () => {
    const baseWorkout = generateWorkout({
      doctrine: 'bb_hybrid',
      splits: ['full_body'],
      equipments: ['dumbbell', 'bench', 'kettlebell', 'bodyweight', 'barbell'],
      excludedIds: ['db_incline_press'],
      nowMs: FROZEN_NOW_MS,
      random: createMulberry32(9001),
    });

    const target = baseWorkout.exercises[0]!;
    const swapped = swapSingleExercise({
      workout: baseWorkout,
      currentExId: target.id,
      equipments: ['dumbbell', 'bench', 'kettlebell', 'bodyweight', 'barbell'],
      excludedIds: ['db_incline_press'],
      catalog,
      random: createMulberry32(9002),
    });

    expect(swapped.replaced).toBe(true);
    expect(swapped.replacement).not.toBeNull();
    const newId = swapped.replacement!.id;
    expect(newId).not.toBe(target.id);
    expect(newId).not.toBe('db_incline_press');

    const newIdx = swapped.workout.exercises.findIndex((e) => e.id === newId);
    expect(newIdx).toBe(0);
    const others = swapped.workout.exercises.filter((_, i) => i !== newIdx);
    const otherFamilies = new Set(others.map((o) => getExerciseMovementFamily(o)));
    expect(otherFamilies.has(getExerciseMovementFamily(swapped.replacement!))).toBe(false);
    expect(hasBiomechAngleAndMuscleConflict(swapped.replacement!, others, catalog)).toBe(false);
  });
});
