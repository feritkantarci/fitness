import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';

interface CatalogSummary {
  totalExercises: number;
  exerciseIds: string[];
  classifications: Array<{
    id: string;
    metricMode: 'reps' | 'time_sec' | 'cardio_min';
    isTimeBased: boolean;
    isCardioMinutes: boolean;
    isBodyweight: boolean;
    equipment: string;
    category: string;
  }>;
}

interface GoldenSnapshotsV1 {
  schemaVersion: number;
  frozenNowIso: string;
  catalogSummary: CatalogSummary;
  bridgeCustomsCases: Array<{
    id: string;
    kind: string;
    output: unknown;
    stats: { repairedCount: number; rejectedCount: number };
  }>;
  analyticsCases: Array<{
    id: string;
    majorMuscleCount: number;
    subMuscleCount: number;
    muscleSufficiency: unknown;
    fatigueAnalysis: unknown;
    progressionAnalysis: unknown;
    weeklyScores: {
      fitness: {
        totalScore: number;
        totalVolumeKgDone: number;
      };
      cardio: {
        totalScore: number;
        stepsScore: number;
        weeklyStepsTotal: number;
        dailyStepsList: Array<{ restingHR: number | null; steps: number }>;
        cardioSessionsList: Array<{ avgHr: number | null; maxHr: number | null; multiplier: number }>;
      };
    };
  }>;
  biomechanicsCases: Array<{
    id: string;
    tier: number;
    axialLoad: number;
    gripLoad: number;
    majorGroup: string;
    posture: string;
    stationGroup: string;
    metricMode: string;
    isCardioLike: boolean;
    isBurnout: boolean;
    isUnilateral: boolean;
    isPower: boolean;
    primarySubKeys: string[];
    secondarySubKeys: string[];
  }>;
  supersetLegalityCases: Array<{
    exA: string;
    exB: string;
    valid: boolean;
    compatibilityScore: number;
  }>;
  generatorCases: Array<{
    id: string;
    doctrine: string;
    equipments: string[];
    splits: string[];
    blockCount: number;
    exerciseIds: string[];
    exercises: Array<{
      id: string;
      blockLabel: string;
      targetSets: number;
      targetReps: string;
      metricMode: string;
    }>;
  }>;
}

describe('v1 golden reference snapshots', () => {
  const fixturePath = path.resolve(process.cwd(), 'tests/fixtures/golden-snapshots.v1.json');

  it('exists and contains non-empty catalog, customs, analytics, and biomechanics baselines', () => {
    const data = JSON.parse(fs.readFileSync(fixturePath, 'utf8')) as GoldenSnapshotsV1;
    expect(data.schemaVersion).toBe(1);
    expect(data.catalogSummary.totalExercises).toBeGreaterThan(100);
    expect(data.bridgeCustomsCases.length).toBeGreaterThanOrEqual(5);
    expect(data.analyticsCases.length).toBeGreaterThanOrEqual(3);
    expect(data.biomechanicsCases.length).toBeGreaterThanOrEqual(10);
    expect(data.generatorCases.length).toBeGreaterThanOrEqual(3);
  });

  it('preserves sorted unique catalog IDs and valid 3-mode classifications', () => {
    const data = JSON.parse(fs.readFileSync(fixturePath, 'utf8')) as GoldenSnapshotsV1;
    const ids = data.catalogSummary.exerciseIds;
    expect(ids.length).toBe(data.catalogSummary.totalExercises);
    expect([...ids].sort()).toEqual(ids);
    expect(new Set(ids).size).toBe(ids.length);
    expect(data.catalogSummary.classifications.length).toBe(ids.length);
    for (const c of data.catalogSummary.classifications) {
      expect(['reps', 'time_sec', 'cardio_min']).toContain(c.metricMode);
      expect(typeof c.isBodyweight).toBe('boolean');
      expect(typeof c.isTimeBased).toBe('boolean');
    }
  });

  it('strips sensitive secrets from Bridge Customs cloud export output', () => {
    const data = JSON.parse(fs.readFileSync(fixturePath, 'utf8')) as GoldenSnapshotsV1;
    const secretCase = data.bridgeCustomsCases.find((c) => c.kind === 'cloud_export_secrets');
    expect(secretCase).toBeDefined();
    const serialized = JSON.stringify(secretCase?.output ?? {});
    expect(serialized).not.toContain('AIzaSyFakeKeyForGoldenTest123456');
    expect(serialized).not.toContain('sk-fakeSecretOpenAiToken123456789');
    expect(serialized).not.toContain('passwordHash');
    expect(serialized).not.toContain('salt');
    expect(serialized).not.toContain('super-secret-password');
  });

  it('captures 10 major and 31 sub-muscle baselines plus known biomechanics edge cases', () => {
    const data = JSON.parse(fs.readFileSync(fixturePath, 'utf8')) as GoldenSnapshotsV1;
    for (const ac of data.analyticsCases) {
      expect(ac.majorMuscleCount).toBe(10);
      expect(ac.subMuscleCount).toBe(31);
    }

    const bioIds = new Set(data.biomechanicsCases.map((b) => b.id));
    for (const required of [
      'db_walking_lunge',
      'db_glute_bridge_chest_press',
      'db_chest_supported_row',
      'db_snatch',
      'bb_rdl',
      'bb_bent_over_row',
      'bb_hang_power_clean',
      'bw_burpee',
      'mach_pec_deck',
      'bw_plank',
      'cond_indoor_row',
      'db_farmers_walk',
    ]) {
      expect(bioIds.has(required)).toBe(true);
    }
    expect(data.supersetLegalityCases.length).toBeGreaterThanOrEqual(4);
  });

  it('exercises non-zero volume, steps, restingHR, and HR-zone multiplier paths in analyticsCases', () => {
    const data = JSON.parse(fs.readFileSync(fixturePath, 'utf8')) as GoldenSnapshotsV1;
    const rich = data.analyticsCases.find(
      (ac) => ac.weeklyScores.fitness.totalVolumeKgDone > 0
    );
    expect(rich).toBeDefined();
    expect(rich!.weeklyScores.cardio.stepsScore).toBeGreaterThan(0);
    expect(rich!.weeklyScores.cardio.weeklyStepsTotal).toBeGreaterThan(0);
    expect(
      rich!.weeklyScores.cardio.dailyStepsList.some((d) => d.restingHR !== null && d.restingHR > 0)
    ).toBe(true);
    const multipliers = rich!.weeklyScores.cardio.cardioSessionsList.map((s) => s.multiplier);
    expect(multipliers.some((m) => m === 1.5)).toBe(true);
    expect(multipliers.some((m) => m === 2)).toBe(true);
    expect(
      rich!.weeklyScores.cardio.cardioSessionsList.every(
        (s) => s.avgHr !== null && s.avgHr > 0 && s.maxHr !== null && s.maxHr > 0
      )
    ).toBe(true);
  });

  it('captures deterministic generator outputs whose exercise IDs exist in catalogSummary', () => {
    const data = JSON.parse(fs.readFileSync(fixturePath, 'utf8')) as GoldenSnapshotsV1;
    const catalogIds = new Set(data.catalogSummary.exerciseIds);
    for (const gc of data.generatorCases) {
      expect(gc.exerciseIds.length).toBeGreaterThan(0);
      for (const exId of gc.exerciseIds) {
        expect(catalogIds.has(exId)).toBe(true);
      }
    }
  });
});
