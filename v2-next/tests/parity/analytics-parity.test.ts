import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import {
  analyzeExerciseProgressionHistory,
  analyzeIntraSessionFatigueAndDropOff,
  calculateWeeklyFitnessAndCardioScores,
  calculateWeeklyMuscleSufficiency,
  computeMuscleCompartmentMap,
  computeMuscleMapSnapshot,
  computeScaleAndMeasurementKpis,
  computeTonnageAndPillarSummary,
  evaluateCompartmentState,
  getUserActiveBodyweightKg,
  resolveExerciseBiomechanics,
} from '@/domain/analytics/analytics-engine';
import {
  MUSCLE_DIAGRAM_DEFS,
  WEEKLY_MUSCLE_CONFIG,
} from '@/domain/analytics/anatomy-data';
import { getBaseExercises, normalizeMainMuscleList } from '@/domain/catalog/catalog';
import { calculateExerciseSetVolume } from '@/domain/history/history-engine';

interface GoldenAnalyticsCase {
  id: string;
  majorMuscleCount: number;
  subMuscleCount: number;
  muscleSufficiency: {
    summary: {
      totalMuscles: number;
      workedCount: number;
      optimalCount: number;
      insufficientCount: number;
      unworkedCount: number;
      highCount: number;
    };
    totalDoneSessions: number;
    totalPlannedSessions: number;
    muscles: Array<{
      id: string;
      name: string;
      optimalMin: number;
      optimalMax: number;
      doneDirectSets: number;
      doneSecondarySets: number;
      effectiveDone: number;
      coveredSubCount: number;
      totalSubCount: number;
      requiredSubCount: number;
      missingSubCols: Array<{ key: string; label: string; recId: string; recName: string }>;
      status: string;
      compartments: Record<string, { directSets: number; earnedSets: number }>;
    }>;
  };
  fatigueAnalysis: {
    avgRetention: number;
    earlyDropCount: number;
    normalFatigueCount: number;
    rockSolidCount: number;
    pyramidCount: number;
    dropSetCount: number;
    items: Array<Record<string, unknown>>;
  };
  progressionAnalysis: {
    items: Array<Record<string, unknown>>;
    progressedCount: number;
    plateauCount: number;
    baselineCount: number;
    twoSessionFatigueCount: number;
  };
  weeklyScores: {
    weekOffset: number;
    fitness: Record<string, unknown>;
    cardio: Record<string, unknown>;
  };
}

interface GoldenFixture {
  frozenNowIso: string;
  analyticsCases: GoldenAnalyticsCase[];
}

const FIXTURE_PATH = path.join(process.cwd(), 'tests', 'fixtures', 'golden-snapshots.v1.json');
const fixture = JSON.parse(fs.readFileSync(FIXTURE_PATH, 'utf8')) as GoldenFixture;
const FROZEN_NOW_MS = Date.parse(fixture.frozenNowIso);

interface AnalyticsFixtureBundle {
  id: string;
  bodyweight: number;
  scale: Array<{ date: string; weight: number }>;
  wellnessSteps?: Record<string, { steps: number; floorsClimbed?: number; restingHR?: number }>;
  history: Array<Record<string, unknown>>;
}

// Mirror exact input bundles from scripts/capture-golden-snapshots.mjs (oldest-first vs newest-first matching v1 getWorkoutLogs sort)
const ANALYTICS_FIXTURE_BUNDLES: AnalyticsFixtureBundle[] = [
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
    ],
  },
];

describe('Analytics Engine 5/5 v1 Golden Parity', () => {
  it('defines exactly 10 major muscle groups and 31 anatomical sub-muscles', () => {
    expect(WEEKLY_MUSCLE_CONFIG).toHaveLength(10);
    const totalSubMuscles = Object.values(MUSCLE_DIAGRAM_DEFS).reduce(
      (sum, def) => sum + def.columns.length,
      0
    );
    expect(totalSubMuscles).toBe(31);
    expect(fixture.analyticsCases).toHaveLength(5);
  });

  for (const bundle of ANALYTICS_FIXTURE_BUNDLES) {
    it(`matches v1 golden parity 100% for case: ${bundle.id}`, () => {
      const golden = fixture.analyticsCases.find((c) => c.id === bundle.id);
      expect(golden).toBeDefined();
      if (!golden) return;

      const bwKg = getUserActiveBodyweightKg(bundle.scale as never, {
        bodyweight: bundle.bodyweight,
      });

      const snapshot = computeMuscleMapSnapshot({
        logs: bundle.history as never,
        sourceMode: 'week_done',
        weekOffset: 0,
        nowMs: FROZEN_NOW_MS,
      });

      expect(snapshot.majorMuscleCount).toBe(golden.majorMuscleCount);
      expect(snapshot.subMuscleCount).toBe(golden.subMuscleCount);
      expect(snapshot.muscleSufficiency.summary).toEqual(golden.muscleSufficiency.summary);
      expect(snapshot.muscleSufficiency.totalDoneSessions).toBe(
        golden.muscleSufficiency.totalDoneSessions
      );
      expect(snapshot.muscleSufficiency.totalPlannedSessions).toBe(
        golden.muscleSufficiency.totalPlannedSessions
      );

      for (const expectedM of golden.muscleSufficiency.muscles) {
        const actualM = snapshot.muscleSufficiency.muscles.find((m) => m.id === expectedM.id);
        expect(actualM, `missing muscle ${expectedM.id}`).toBeDefined();
        if (!actualM) continue;

        expect(actualM.name).toBe(expectedM.name);
        expect(actualM.optimalMin).toBe(expectedM.optimalMin);
        expect(actualM.optimalMax).toBe(expectedM.optimalMax);
        expect(actualM.doneDirectSets).toBe(expectedM.doneDirectSets);
        expect(actualM.doneSecondarySets).toBe(expectedM.doneSecondarySets);
        expect(actualM.effectiveDone).toBe(expectedM.effectiveDone);
        expect(actualM.coveredSubCount).toBe(expectedM.coveredSubCount);
        expect(actualM.totalSubCount).toBe(expectedM.totalSubCount);
        expect(actualM.requiredSubCount).toBe(expectedM.requiredSubCount);
        expect(actualM.status).toBe(expectedM.status);
        expect(actualM.missingSubCols.map((c) => c.key)).toEqual(
          expectedM.missingSubCols.map((c) => c.key)
        );
        expect(snapshot.compartmentsByMuscle[expectedM.id]).toEqual(expectedM.compartments);
      }

      const fatigue = analyzeIntraSessionFatigueAndDropOff(bundle.history as never, bwKg);
      expect({
        avgRetention: fatigue.avgRetention,
        earlyDropCount: fatigue.earlyDropCount,
        normalFatigueCount: fatigue.normalFatigueCount,
        rockSolidCount: fatigue.rockSolidCount,
        pyramidCount: fatigue.pyramidCount,
        dropSetCount: fatigue.dropSetCount,
      }).toEqual({
        avgRetention: golden.fatigueAnalysis.avgRetention,
        earlyDropCount: golden.fatigueAnalysis.earlyDropCount,
        normalFatigueCount: golden.fatigueAnalysis.normalFatigueCount,
        rockSolidCount: golden.fatigueAnalysis.rockSolidCount,
        pyramidCount: golden.fatigueAnalysis.pyramidCount,
        dropSetCount: golden.fatigueAnalysis.dropSetCount,
      });

      const projectedFatigueItems = fatigue.items.map((item) => ({
        key: item.key,
        name: item.name,
        category: item.category,
        badgeText: item.badgeText,
        setsCount: item.setsCount,
        firstReps: item.firstReps,
        lastReps: item.lastReps,
        firstWeight: item.firstWeight,
        lastWeight: item.lastWeight,
        maxWeight: item.maxWeight,
        repDelta: item.repDelta,
        weightDelta: item.weightDelta,
        retentionPct: item.retentionPct,
        unitLabel: item.unitLabel,
        isTimeBased: item.isTimeBased,
        isBodyweight: item.isBodyweight,
      }));
      expect(projectedFatigueItems).toEqual(golden.fatigueAnalysis.items);

      const progression = analyzeExerciseProgressionHistory(bundle.history as never, bwKg);
      expect(progression).toEqual(golden.progressionAnalysis);

      const scores = calculateWeeklyFitnessAndCardioScores({
        logs: bundle.history as never,
        wellnessStepsMap: bundle.wellnessSteps,
        weekOffset: 0,
        nowMs: FROZEN_NOW_MS,
      });
      expect({
        ...scores,
        bounds: {
          ...scores.bounds,
          monday: scores.bounds.monday.toISOString(),
          sunday: scores.bounds.sunday.toISOString(),
        },
      }).toEqual(golden.weeklyScores);
    });
  }
});

describe('Analytics Engine Scientific Watchdog Rules (T1..T5, T8, T11, T12, T18, T28, T70, T83)', () => {
  it('T1..T5: classifies pyramid, top-set/back-off, drop-set, Willardson normal fatigue, and early drop', () => {
    const t1 = analyzeIntraSessionFatigueAndDropOff([
      {
        id: 't1',
        date: '2026-11-10',
        exercises: [
          {
            id: 'db_push_press',
            name: 'Dambıl Push Press',
            sets: [
              { weight: 7.5, reps: 12, completed: true },
              { weight: 10, reps: 12, completed: true },
              { weight: 12.5, reps: 10, completed: true },
            ],
          },
        ],
      },
    ]).items[0];
    expect(t1?.category).toBe('pyramid');
    expect(t1?.badgeText).toContain('Piramit Güç Artışı');

    const t2a = analyzeIntraSessionFatigueAndDropOff([
      {
        id: 't2a',
        date: '2026-11-10',
        exercises: [
          {
            id: 'bb_incline_bench',
            name: 'Incline Barbell Bench',
            sets: [
              { weight: 25, reps: 12, completed: true },
              { weight: 35, reps: 10, completed: true },
              { weight: 25, reps: 10, completed: true },
            ],
          },
        ],
      },
    ]).items[0];
    expect(t2a?.category).toBe('drop_set');
    expect(t2a?.badgeText).toContain('Top-Set');

    const t2b = analyzeIntraSessionFatigueAndDropOff([
      {
        id: 't2b',
        date: '2026-11-13',
        exercises: [
          {
            id: 'bb_incline_bench',
            name: 'Incline Barbell Bench',
            sets: [
              { weight: 25, reps: 12, completed: true },
              { weight: 35, reps: 10, completed: true },
              { weight: 35, reps: 7, completed: true },
              { weight: 25, reps: 10, completed: true },
            ],
          },
        ],
      },
    ]).items[0];
    expect(t2b?.category).toBe('early_drop');
    expect(t2b?.badgeText).toContain('Ağır Set Düşüşü');
    expect(t2b?.badgeText).toContain('-3');

    const t3 = analyzeIntraSessionFatigueAndDropOff([
      {
        id: 't3',
        date: '2026-11-10',
        exercises: [
          {
            id: 'db_bench_press',
            name: 'Dambıl Bench Press',
            sets: [
              { weight: 45, reps: 10, completed: true },
              { weight: 40, reps: 10, completed: true },
              { weight: 35, reps: 10, completed: true },
            ],
          },
        ],
      },
    ]).items[0];
    expect(t3?.category).toBe('drop_set');
    expect(t3?.badgeText).toContain('Kontrollü Kilo Düşürme');

    const t4 = analyzeIntraSessionFatigueAndDropOff([
      {
        id: 't4',
        date: '2026-11-09',
        exercises: [
          {
            id: 'db_skullcrusher',
            name: 'Dambıl Skullcrusher',
            sets: [
              { weight: 7.5, reps: 8, completed: true },
              { weight: 7.5, reps: 8, completed: true },
              { weight: 7.5, reps: 6, completed: true },
            ],
          },
        ],
      },
    ]).items[0];
    expect(t4?.category).toBe('normal_fatigue');
    expect(t4?.badgeText).toContain('Doğal Kas Yorgunluğu');
    expect(t4?.badgeText).toContain('-2');

    const t5 = analyzeIntraSessionFatigueAndDropOff([
      {
        id: 't5',
        date: '2026-11-13',
        exercises: [
          {
            id: 'db_bench_press',
            name: 'Dambıl Bench Press',
            sets: [
              { weight: 15, reps: 12, completed: true },
              { weight: 15, reps: 10, completed: true },
              { weight: 15, reps: 7, completed: true },
            ],
          },
        ],
      },
    ]).items[0];
    expect(t5?.category).toBe('early_drop');
    expect(t5?.badgeText).toContain('Hızlı Güç Düşüşü');
    expect(t5?.badgeText).toContain('-5');
  });

  it('T8 & T18: detects Epley peak (20x10), two-session fatigue dip, and single peak badge without duplicates', () => {
    const mk = (id: string, d: string, w: number, r: number) => ({
      id,
      date: d,
      dateFormatted: d,
      exercises: [
        {
          id: 'db_bench_press',
          name: 'Dambıl Bench Press',
          sets: [{ weight: w, reps: r, completed: true }],
        },
      ],
    });
    const prog = analyzeExerciseProgressionHistory([
      mk('s4', '2026-11-12', 17.5, 7),
      mk('s3', '2026-11-09', 17.5, 8),
      mk('s2', '2026-11-05', 20, 10),
      mk('s1', '2026-11-01', 15, 10),
    ]);
    const p = prog.items[0];
    expect(p?.peakWeight).toBe(20);
    expect(p?.peakReps).toBe(10);
    expect(p?.twoSessionFatigue).toBe(true);
    expect(p?.status).toBe('dip');
    expect(p?.badgeText).toContain('2 Seansta Belirgin Yorgunluk');
    expect(p?.hasHigherPeak).toBe(true);
    expect(prog.twoSessionFatigueCount).toBe(1);
  });

  it('T11 & T70: computes TUT + HR zone multipliers cleanly and never fabricates HR when watch is absent', () => {
    const cardioVol = calculateExerciseSetVolume(
      { id: 'cond_indoor_row', category: 'conditioning' },
      50,
      20
    );
    expect(cardioVol).toBe(0);

    const sc = calculateWeeklyFitnessAndCardioScores({
      nowMs: FROZEN_NOW_MS,
      logs: [
        {
          id: 'h11',
          date: '2026-11-11',
          exercises: [
            {
              id: 'cond_indoor_row',
              name: 'Kürek Çekme',
              category: 'conditioning',
              sets: [{ weight: 0, reps: 20, completed: true }],
              healthTelemetry: { avgHeartrate: 115 },
            },
            {
              id: 'bw_mountain_climber',
              name: 'Mountain Climber',
              category: 'conditioning',
              sets: [{ weight: 0, reps: 20, completed: true }],
              healthTelemetry: { totalTimeUnderTensionSec: 180, avgHeartrate: 150 },
            },
          ],
        },
      ],
    });
    expect(sc.fitness.totalStrengthSetsDone).toBe(0);
    expect(sc.cardio.totalRawCardioMin).toBe(23);
    expect(sc.cardio.totalEqCardioMin).toBe(26);

    const scKb = calculateWeeklyFitnessAndCardioScores({
      nowMs: FROZEN_NOW_MS,
      logs: [
        {
          id: 'h11_kb',
          date: '2026-11-11',
          healthSummary: { durationSec: 2580, heartrateAvg: 114, heartrateMax: 148 },
          exercises: [
            {
              id: 'kb_swing',
              name: 'Kettlebell Swing',
              category: 'legs_hinge',
              sets: [
                { weight: 16, reps: 15, completed: true },
                { weight: 16, reps: 15, completed: true },
                { weight: 16, reps: 15, completed: true },
              ],
              healthTelemetry: {
                durationSec: 2580,
                timeUnderTensionSec: 180,
                avgHeartrate: 114,
              },
            },
          ],
        },
      ],
    });
    expect(scKb.cardio.totalRawCardioMin).toBe(3);
    expect(scKb.cardio.totalEqCardioMin).toBe(3);

    const scNoHr = calculateWeeklyFitnessAndCardioScores({
      nowMs: FROZEN_NOW_MS,
      logs: [
        {
          id: 'log_nohr',
          date: '2026-11-11',
          exercises: [
            {
              id: 'bw_burpee',
              name: 'Burpee',
              category: 'conditioning',
              completedSetsCount: 3,
              sets: [{ setNo: 1, weight: 0, reps: 10, completed: true }],
            },
          ],
        },
      ],
    });
    const cs0 = scNoHr.cardio.cardioSessionsList[0];
    expect(cs0?.hasRealHr).toBe(false);
    expect(cs0?.avgHr).toBeNull();
    expect(cs0?.maxHr).toBeNull();
    expect(cs0?.multiplier).toBe(1.0);
    expect(cs0?.zoneLabel).toContain('Nabız verisi yok');
  });

  it('T12: keeps 45-day old scale weight active (79.2 kg) over fallback user bodyweight (85 kg)', () => {
    const bw = getUserActiveBodyweightKg(
      [
        { id: 'sc_45', date: '2026-09-27', weight: 79.2, timestamp: FROZEN_NOW_MS - 45 * 86400000 },
        { id: 'sc_90', date: '2026-08-13', weight: 81.0, timestamp: FROZEN_NOW_MS - 90 * 86400000 },
      ],
      { bodyweight: 85 }
    );
    expect(bw).toBe(79.2);
    const vol = calculateExerciseSetVolume(
      { id: 'bw_pullup', equipment: 'bodyweight', name: 'Barfiks' },
      0,
      10,
      bw
    );
    expect(vol).toBeCloseTo(79.2 * 0.95 * 10, 1);
  });

  it('T28: blocks false optimal status from single-exercise/secondary-bleed subregions', () => {
    const rt8 = {
      id: 'db_russian_twist',
      name: 'Russian Twist',
      category: 'core',
      muscle: 'Yan Karın',
      equipment: 'dumbbell',
      completedSetsCount: 8,
      sets: Array.from({ length: 8 }, (_, i) => ({
        setNo: i + 1,
        weight: 10,
        reps: 16,
        completed: true,
      })),
    };
    const knee4 = {
      id: 'bw_hanging_knee_raise',
      name: 'Barda Dize Çekme',
      category: 'core',
      muscle: 'Ön Karın',
      equipment: 'bodyweight',
      completedSetsCount: 4,
      sets: Array.from({ length: 4 }, (_, i) => ({
        setNo: i + 1,
        weight: 0,
        reps: 12,
        completed: true,
      })),
    };
    const bench9 = {
      id: 'db_bench_press',
      name: 'Dambıl Bench Press',
      category: 'push',
      muscle: 'Orta Göğüs',
      equipment: 'dumbbell',
      completedSetsCount: 9,
      sets: Array.from({ length: 9 }, (_, i) => ({
        setNo: i + 1,
        weight: 20,
        reps: 10,
        completed: true,
      })),
    };

    const a1 = calculateWeeklyMuscleSufficiency({
      logs: [{ id: 'log_t28_1', date: '2026-11-11', exercises: [rt8, bench9] }],
      sourceMode: 'week_done',
      weekOffset: 0,
      nowMs: FROZEN_NOW_MS,
    });
    const core1 = a1.muscles.find((m) => m.id === 'core')!;
    const chest1 = a1.muscles.find((m) => m.id === 'chest')!;
    const coreComp1 = computeMuscleCompartmentMap(core1, 'week_done')!;
    const obliqSt = evaluateCompartmentState(coreComp1.obliques, 'week_done');
    const rectusSt = evaluateCompartmentState(coreComp1.rectus, 'week_done');
    const transSt = evaluateCompartmentState(coreComp1.transverse, 'week_done');

    expect(core1.status).toBe('insufficient');
    expect(core1.coveredSubCount).toBe(1);
    expect(chest1.status).toBe('insufficient');
    expect(obliqSt.isWorked).toBe(true);
    expect(rectusSt.isWorked).toBe(false);
    expect(rectusSt.isPartial).toBe(true);
    expect(transSt.isWorked).toBe(false);

    const a2 = calculateWeeklyMuscleSufficiency({
      logs: [{ id: 'log_t28_2', date: '2026-11-11', exercises: [rt8, knee4] }],
      sourceMode: 'week_done',
      weekOffset: 0,
      nowMs: FROZEN_NOW_MS,
    });
    const core2 = a2.muscles.find((m) => m.id === 'core')!;
    expect(core2.status).toBe('optimal');
    expect(core2.coveredSubCount).toBeGreaterThanOrEqual(2);
  });

  it('T83: aligns multi-primary exercises across the entire catalog (e.g. db_rear_delt_fly -> shoulders + back direct)', () => {
    const base = getBaseExercises();
    const rearEx = base.find((e) => e.id === 'db_rear_delt_fly')!;
    const rearSpec = resolveExerciseBiomechanics(
      rearEx.name,
      rearEx.muscle,
      rearEx.category,
      rearEx.id
    );
    expect(rearSpec.primary).toBe('Omuz');
    expect(rearSpec.extraPrimaries).toContain('Sırt');
    expect(rearSpec.sec['Sırt']).toBeUndefined();

    const a = calculateWeeklyMuscleSufficiency({
      logs: [
        {
          id: 'log_t83',
          date: '2026-11-11',
          exercises: [
            {
              id: 'db_rear_delt_fly',
              name: rearEx.name,
              muscle: rearEx.muscle,
              category: rearEx.category,
              completedSetsCount: 3,
              sets: [
                { setNo: 1, weight: 8, reps: 15, completed: true },
                { setNo: 2, weight: 8, reps: 15, completed: true },
                { setNo: 3, weight: 8, reps: 15, completed: true },
              ],
            },
          ],
        },
      ],
      sourceMode: 'week_done',
      weekOffset: 0,
      nowMs: FROZEN_NOW_MS,
    });

    const sh = a.muscles.find((m) => m.id === 'shoulders')!;
    const bk = a.muscles.find((m) => m.id === 'back')!;
    const shComp = computeMuscleCompartmentMap(sh, 'week_done')!;
    const bkComp = computeMuscleCompartmentMap(bk, 'week_done')!;
    expect(sh.doneDirectSets).toBeGreaterThanOrEqual(2.5);
    expect(bk.doneDirectSets).toBeGreaterThanOrEqual(2.5);
    expect(bk.doneSecondarySets).toBe(0);
    expect(evaluateCompartmentState(shComp.rear, 'week_done').isWorked).toBe(true);
    expect(evaluateCompartmentState(bkComp.mid, 'week_done').isWorked).toBe(true);

    const mismatches: string[] = [];
    for (const ex of base) {
      if (ex.category === 'conditioning' || ex.id.startsWith('cond_')) continue;
      const normP = normalizeMainMuscleList(ex.primaryMuscles);
      if (normP.length <= 1) continue;
      const sp = resolveExerciseBiomechanics(ex.name, ex.muscle, ex.category, ex.id);
      if (sp.type === 'CONDITIONING' || sp.pFactor === 0) continue;
      const spPrimIds = [
        sp.primaryId,
        ...(sp.extraPrimaryIds ?? []),
      ].filter(Boolean);
      const missing = normP.filter((p) => !spPrimIds.includes(p));
      const dupInSec = (sp.secondaryIds ?? []).some((sId) => normP.includes(sId as never));
      if (missing.length > 0 || dupInSec) mismatches.push(ex.id);
    }
    expect(mismatches).toEqual([]);
  });

  it('computes tonnage, push/pull ratio, PRs, and scale/measurement KPI summaries accurately', () => {
    const tonnage = computeTonnageAndPillarSummary(
      ANALYTICS_FIXTURE_BUNDLES[4]!.history as never,
      30,
      84,
      FROZEN_NOW_MS
    );
    expect(tonnage.sessionsCount).toBe(2);
    expect(tonnage.totalVolumeKg).toBe(8050);
    expect(tonnage.avgSessionVolKg).toBe(4025);
    expect(tonnage.prs.some((p) => p.name === 'Barbell RDL' && p.weight === 70)).toBe(true);

    const kpis = computeScaleAndMeasurementKpis(
      [
        { id: 's2', date: '2026-11-11', weight: 83.9, bodyFat: 15.2, muscleMass: 37.5, timestamp: FROZEN_NOW_MS },
        { id: 's1', date: '2026-11-01', weight: 85.0, bodyFat: 16.0, muscleMass: 37.0, timestamp: FROZEN_NOW_MS - 10 * 86400000 },
      ],
      [
        { id: 'm2', date: '2026-11-11', waist: 86.0, arms: 38.5, timestamp: FROZEN_NOW_MS },
        { id: 'm1', date: '2026-11-01', waist: 88.0, arms: 38.0, timestamp: FROZEN_NOW_MS - 10 * 86400000 },
      ],
      FROZEN_NOW_MS
    );
    expect(kpis.latestWeight).toBe(83.9);
    expect(kpis.deltaWeight).toBe('-1.1');
    expect(kpis.deltaFat).toBe('-0.8');
    expect(kpis.deltaMuscle).toBe('0.5');
    expect(kpis.deltaWaist).toBe('-2.0');
    expect(kpis.freshnessDays).toBe(0);
    expect(kpis.unifiedLogs).toHaveLength(2);
  });
});
