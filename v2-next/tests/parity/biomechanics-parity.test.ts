import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { getBaseExercises, type CatalogExercise } from '@/domain/catalog/catalog';
import {
  assignAcademicBlockStructure,
  enforceUniversalBiomechanicalOrder,
  estimateWorkoutMainDurationSec,
  getExerciseAnatomy,
  getExerciseBiomechOrderProfile,
  getExerciseBiomechTimingProfile,
  getExerciseMovementFamily,
  getExerciseOrderTier,
  getSupersetCompatibilityScore,
  hasSynergistPreExhaustionViolation,
  isSupersetPairValid,
  normalizeExerciseTargetSpec,
  validateAiOrderingProposal,
  type BiomechExerciseLike,
} from '@/domain/biomechanics/biomechanics-engine';

interface GoldenBiomechanicsCase {
  id: string;
  tier: number;
  tierComplex: number;
  subPriority: number;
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
  movementFamily: string | null;
  primarySubKeys: string[];
  secondarySubKeys: string[];
}

interface GoldenSupersetCase {
  exA: string;
  exB: string;
  valid: boolean;
  compatibilityScore: number;
}

interface GoldenFixture {
  biomechanicsCases: GoldenBiomechanicsCase[];
  supersetLegalityCases: GoldenSupersetCase[];
}

const FIXTURE_PATH = path.join(process.cwd(), 'tests', 'fixtures', 'golden-snapshots.v1.json');
const fixture = JSON.parse(fs.readFileSync(FIXTURE_PATH, 'utf8')) as GoldenFixture;

const catalog = getBaseExercises();
const byId = new Map<string, CatalogExercise>(catalog.map((e) => [e.id, e]));

describe('Biomechanics Engine — 17/17 Golden Profile & 10/10 Superset Parity', () => {
  it('matches all 17 biomechanicsCases in golden-snapshots.v1.json identically', () => {
    expect(fixture.biomechanicsCases).toHaveLength(17);

    for (const expected of fixture.biomechanicsCases) {
      const ex = byId.get(expected.id);
      expect(ex, `Missing exercise ${expected.id} in catalog`).toBeDefined();
      if (!ex) continue;

      const prof = getExerciseBiomechOrderProfile(ex, catalog);
      const anat = getExerciseAnatomy(ex, catalog);
      const tierComplex = getExerciseOrderTier(ex, 'complex', catalog);
      const movementFamily = getExerciseMovementFamily(ex) || null;
      const primarySubKeys = [...(anat?.primarySubKeys ?? [])].sort();
      const secondarySubKeys = [...(anat?.secondarySubKeys ?? [])].sort();

      expect(
        {
          id: ex.id,
          tier: prof.tier,
          tierComplex,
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
          movementFamily,
          primarySubKeys,
          secondarySubKeys,
        },
        `Mismatch on biomechanicsCase ${expected.id}`
      ).toEqual(expected);
    }
  });

  it('matches all 10 supersetLegalityCases in golden-snapshots.v1.json identically', () => {
    expect(fixture.supersetLegalityCases).toHaveLength(10);

    for (const expected of fixture.supersetLegalityCases) {
      const exA = byId.get(expected.exA);
      const exB = byId.get(expected.exB);
      expect(exA, `Missing exA ${expected.exA}`).toBeDefined();
      expect(exB, `Missing exB ${expected.exB}`).toBeDefined();
      if (!exA || !exB) continue;

      const valid = isSupersetPairValid(exA, exB, catalog);
      const compatibilityScore = getSupersetCompatibilityScore(exA, exB, catalog);

      expect(
        {
          exA: expected.exA,
          exB: expected.exB,
          valid,
          compatibilityScore,
        },
        `Mismatch on superset pair ${expected.exA} + ${expected.exB}`
      ).toEqual(expected);
    }
  });

  it('enforces 5-tier universal ordering and prevents synergist pre-exhaustion (B2)', () => {
    const plank = byId.get('bw_plank')!;
    const triceps = byId.get('mach_triceps_pushdown')!;
    const bench = byId.get('bb_bench_press')!;
    const row = byId.get('bb_bent_over_row')!;
    const shrug: BiomechExerciseLike = {
      ...byId.get('db_farmers_walk')!,
      id: 'db_dumbbell_shrug_burnout',
      name: 'Dambıl Trapez Silkme (Burnout)',
      mechanic: 'isolation',
      muscle: 'Trapez',
      isBurnout: true,
    };

    expect(plank).toBeDefined();
    expect(triceps).toBeDefined();
    expect(bench).toBeDefined();
    expect(row).toBeDefined();

    expect(hasSynergistPreExhaustionViolation(triceps, bench, 'superset', catalog)).toBe(true);
    expect(hasSynergistPreExhaustionViolation(bench, triceps, 'superset', catalog)).toBe(false);
    expect(hasSynergistPreExhaustionViolation(plank, bench, 'superset', catalog)).toBe(true);

    const ordered = enforceUniversalBiomechanicalOrder(
      [shrug, plank, triceps, row, bench],
      'superset',
      catalog
    );
    const orderedIds = ordered.map((e) => e.id);
    expect(orderedIds.indexOf('bb_bench_press')).toBeLessThan(orderedIds.indexOf('mach_triceps_pushdown'));
    expect(orderedIds.indexOf('bb_bent_over_row')).toBeLessThan(orderedIds.indexOf('mach_triceps_pushdown'));
    expect(orderedIds.indexOf('mach_triceps_pushdown')).toBeLessThan(orderedIds.indexOf('bw_plank'));
    expect(orderedIds[orderedIds.length - 1]).toBe('db_dumbbell_shrug_burnout');
  });

  it('validates AI ordering proposals and rejects tier inversions or invalid superset pairs', () => {
    const bench = byId.get('db_bench_press')!;
    const row = byId.get('db_chest_supported_row')!;
    const squat = byId.get('db_goblet_squat')!;
    const plank = byId.get('bw_plank')!;

    const base = [bench, row, squat, plank];

    // Invalid: putting plank (Tier 4) before bench (Tier 1)
    const badOrder = validateAiOrderingProposal(
      base,
      'superset',
      ['bw_plank', 'db_bench_press', 'db_chest_supported_row', 'db_goblet_squat'],
      null,
      catalog
    );
    expect(badOrder.ok).toBe(false);

    // Invalid superset pair: bench + plank
    const badPair = validateAiOrderingProposal(
      base,
      'superset',
      ['db_bench_press', 'bw_plank', 'db_chest_supported_row', 'db_goblet_squat'],
      [['db_bench_press', 'bw_plank']],
      catalog
    );
    expect(badPair.ok).toBe(false);

    // Valid antagonist pair: bench + chest_supported_row
    const goodPair = validateAiOrderingProposal(
      base,
      'superset',
      ['db_bench_press', 'db_chest_supported_row', 'db_goblet_squat', 'bw_plank'],
      [['db_bench_press', 'db_chest_supported_row']],
      catalog
    );
    expect(goodPair.ok).toBe(true);
  });

  it('computes 3-mode target normalization and duration estimation cleanly', () => {
    const plank = byId.get('bw_plank')!;
    const indoorRow = byId.get('cond_indoor_row')!;
    const bench = byId.get('db_bench_press')!;

    const stamped = assignAcademicBlockStructure(
      [{ ...plank }, { ...indoorRow }],
      'straight',
      { sets: 3, reps: '8-12', rest: 60 },
      {},
      catalog
    );
    expect(stamped[0]?.targetReps).toBe('30 sn');
    expect(stamped[1]?.targetReps).toBe('20 dk');
    expect(stamped[1]?.targetSets).toBe(1);

    const benchSpec = normalizeExerciseTargetSpec(bench, 3, '8-12', catalog);
    expect(benchSpec.metricMode).toBe('reps');
    expect(benchSpec.reps).toBe('8-12');

    const timingBench = getExerciseBiomechTimingProfile(bench, undefined, catalog);
    expect(timingBench.oneSetTotalSec).toBeGreaterThan(30);

    const est = estimateWorkoutMainDurationSec([bench, plank], 'straight', {
      sets: 3,
      reps: '12',
      rest: 60,
      straightRest: 75,
    });
    expect(est.totalSets).toBe(6);
    expect(est.totalMinutes).toBeGreaterThan(5);
  });
});
