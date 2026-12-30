import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import {
  normSearchText,
  getExerciseMetricMode,
  isExerciseTimeBased,
  isExerciseCardioMinutes,
  isExerciseBodyweight,
  getLibraryGroup,
  formatCleanPickerExerciseName,
} from '@/domain/catalog/unit-classifier';
import {
  RETIRED_CATALOG_EXERCISE_IDS,
  RETIRED_EXERCISE_REPLACEMENT_MAP,
  getBaseExercises,
  getExerciseRequiredEquipments,
  isCancelledSeqDiagram,
  resolveActiveOrReplacementExerciseId,
  resolveCanonicalExercise,
  resolveExerciseVisualMedia,
  applyExerciseOverrides,
  filterExercises,
  paginateExercises,
} from '@/domain/catalog/catalog';
import { getClassicPrograms, getClassicProgramById } from '@/domain/catalog/classic-programs';

interface CatalogClassification {
  id: string;
  name: string;
  category: string;
  equipment: string;
  mechanic: string;
  metricMode: 'reps' | 'time_sec' | 'cardio_min';
  isTimeBased: boolean;
  isCardioMinutes: boolean;
  isBodyweight: boolean;
  primaryMuscles: string[];
  secondaryMuscles: string[];
}

interface GoldenFixture {
  catalogSummary: {
    totalExercises: number;
    exerciseIds: string[];
    metricModeCounts: Record<'reps' | 'time_sec' | 'cardio_min', number>;
    bodyweightCount: number;
    classifications: CatalogClassification[];
  };
}

const FIXTURE_PATH = path.join(process.cwd(), 'tests', 'fixtures', 'golden-snapshots.v1.json');
const fixture = JSON.parse(fs.readFileSync(FIXTURE_PATH, 'utf8')) as GoldenFixture;
const { catalogSummary } = fixture;

describe('Room 3 Exercise Catalog SSOT & 117/117 Golden Parity', () => {
  it('matches v1 golden snapshot 117/117 on totalExercises, sorted exerciseIds, and every unit/bodyweight classification', () => {
    const base = getBaseExercises();
    expect(base).toHaveLength(catalogSummary.totalExercises);
    expect(base).toHaveLength(117);

    const sortedIds = base.map((ex) => ex.id).sort((a, b) => a.localeCompare(b));
    expect(sortedIds).toEqual(catalogSummary.exerciseIds);

    const byId = new Map(base.map((ex) => [ex.id, ex]));
    const modeCounts = { reps: 0, time_sec: 0, cardio_min: 0 };
    let bodyweightCount = 0;

    for (const expected of catalogSummary.classifications) {
      const ex = byId.get(expected.id);
      expect(ex, `missing exercise ${expected.id}`).toBeDefined();
      if (!ex) continue;

      const metricMode = getExerciseMetricMode(ex);
      const timeBased = isExerciseTimeBased(ex);
      const cardioMin = isExerciseCardioMinutes(ex);
      const bodyweight = isExerciseBodyweight(ex);

      expect(metricMode, `${expected.id} metricMode`).toBe(expected.metricMode);
      expect(timeBased, `${expected.id} isTimeBased`).toBe(expected.isTimeBased);
      expect(cardioMin, `${expected.id} isCardioMinutes`).toBe(expected.isCardioMinutes);
      expect(bodyweight, `${expected.id} isBodyweight`).toBe(expected.isBodyweight);
      expect(ex.equipment, `${expected.id} equipment`).toBe(expected.equipment);

      modeCounts[metricMode] += 1;
      if (bodyweight) bodyweightCount += 1;
    }

    expect(modeCounts).toEqual(catalogSummary.metricModeCounts);
    expect(bodyweightCount).toBe(catalogSummary.bodyweightCount);
  });

  it('enforces T6 edge cases: Hollow Body -> time_sec, Kapalı Alan Kürek -> cardio_min, Farmers Walk -> time_sec, bw_lateral_shuffle -> mini_band', () => {
    const base = getBaseExercises();
    const byId = new Map(base.map((ex) => [ex.id, ex]));

    const hollow = byId.get('bw_hollow_body');
    expect(hollow).toBeDefined();
    expect(getExerciseMetricMode(hollow)).toBe('time_sec');
    expect(getExerciseMetricMode({ name: 'Hollow Body' })).toBe('time_sec');

    const indoorRow = byId.get('cond_indoor_row');
    expect(indoorRow).toBeDefined();
    expect(getExerciseMetricMode(indoorRow)).toBe('cardio_min');
    expect(getExerciseMetricMode({ id: 'cond_indoor_row', name: 'Kapalı Alan Kürek' })).toBe(
      'cardio_min'
    );
    expect(getExerciseMetricMode({ name: 'Kapalı Alan Kürek' })).toBe('cardio_min');

    const farmers = byId.get('db_farmers_walk');
    expect(farmers).toBeDefined();
    expect(getExerciseMetricMode(farmers)).toBe('time_sec');
    expect(getExerciseMetricMode({ name: 'Farmers Walk' })).toBe('time_sec');

    const shuffle = byId.get('bw_lateral_shuffle');
    expect(shuffle).toBeDefined();
    expect(shuffle?.equipment).toBe('mini_band');
    expect(isExerciseBodyweight(shuffle)).toBe(false);
    expect(getExerciseRequiredEquipments(shuffle!)).toContain('mini_band');
  });

  it('enforces T29 dips distinction (bw_dips vs bw_bench_dips) and strips RETIRED_CATALOG_EXERCISE_IDS everywhere', () => {
    const base = getBaseExercises();
    const byId = new Map(base.map((ex) => [ex.id, ex]));

    const dips = byId.get('bw_dips');
    const benchDips = byId.get('bw_bench_dips');
    expect(dips).toBeDefined();
    expect(benchDips).toBeDefined();
    expect(dips?.name).toBe('Dips');
    expect(benchDips?.name).toBe('Sehpada Dips');
    expect(dips?.primaryMuscles).toEqual(['chest', 'triceps']);
    expect(benchDips?.primaryMuscles).toEqual(['triceps']);
    expect(getExerciseRequiredEquipments(dips!)).toContain('dips_bar');
    expect(getExerciseRequiredEquipments(benchDips!)).toContain('bench');

    expect(RETIRED_CATALOG_EXERCISE_IDS.length).toBeGreaterThan(50);
    for (const retiredId of RETIRED_CATALOG_EXERCISE_IDS) {
      expect(byId.has(retiredId), `retired ID ${retiredId} leaked into base catalog`).toBe(false);
    }

    // Even if retired IDs are injected into base or overrides JSON, applyExerciseOverrides must strip them
    const poisonedBase = [
      ...base,
      { ...base[0]!, id: 'bw_pushup', name: 'Retired Pushup' },
    ];
    const overrides = {
      bw_pushup: {
        primaryMuscles: ['chest'],
        secondaryMuscles: ['triceps'],
        requiredEquipments: ['bodyweight'],
        libraryGroup: 'fitness' as const,
      },
      db_bench_press: {
        primaryMuscles: ['chest', 'triceps'],
        secondaryMuscles: ['shoulders'],
        requiredEquipments: ['dumbbell', 'bench'],
        libraryGroup: 'functional' as const,
      },
    };

    const overridden = applyExerciseOverrides(poisonedBase, JSON.stringify(overrides));
    expect(overridden).toHaveLength(117);
    expect(overridden.some((e) => e.id === 'bw_pushup')).toBe(false);

    const editedBench = overridden.find((e) => e.id === 'db_bench_press');
    expect(editedBench?.libraryGroup).toBe('functional');
    expect(editedBench?.primaryMuscles).toEqual(['chest', 'triceps']);
    // Base SSOT remains immutable
    expect(byId.get('db_bench_press')?.primaryMuscles).toEqual(['chest']);

    expect(RETIRED_EXERCISE_REPLACEMENT_MAP.bw_pushup).toBe('bw_decline_pushup');
    expect(resolveActiveOrReplacementExerciseId('bw_pushup')).toBe('bw_decline_pushup');
    expect(resolveCanonicalExercise('db_bench_press')?.id).toBe('db_bench_press');
  });

  it('normalizes Turkish/English search text (normSearchText), clean picker names, 3-group classification, and 6-per-page pagination', () => {
    expect(normSearchText('İtiş / Lat Pulldown')).toBe('itiş / lat pulldown');
    expect(normSearchText('  IĞDIR Şınav İ  ')).toBe('iğdir şinav i');

    expect(formatCleanPickerExerciseName({ id: 'db_overhead_press', name: 'Oturarak Dambıl Omuz Presi (Seated)' })).toBe(
      'Oturarak Dambıl Omuz Presi'
    );
    expect(formatCleanPickerExerciseName('Incline Press (30° Sehpa)')).toBe('Incline Press');

    const base = getBaseExercises();
    const byId = new Map(base.map((ex) => [ex.id, ex]));

    expect(getLibraryGroup(byId.get('cond_indoor_row'))).toBe('cardio');
    expect(getLibraryGroup(byId.get('cond_running'))).toBe('cardio');
    expect(getLibraryGroup(byId.get('cond_walking'))).toBe('cardio');
    expect(getLibraryGroup(byId.get('bw_burpee'))).toBe('functional');
    expect(getLibraryGroup(byId.get('bw_lateral_shuffle'))).toBe('functional');
    expect(getLibraryGroup(byId.get('db_bench_press'))).toBe('fitness');

    const cardioList = filterExercises(base, { group: 'cardio' });
    const functionalList = filterExercises(base, { group: 'functional' });
    const fitnessList = filterExercises(base, { group: 'fitness' });
    expect(cardioList.map((e) => e.id).sort()).toEqual([
      'cond_indoor_row',
      'cond_running',
      'cond_walking',
    ]);
    expect(functionalList.length).toBeGreaterThan(0);
    expect(fitnessList.length).toBeGreaterThan(0);
    expect(cardioList.length + functionalList.length + fitnessList.length).toBe(117);

    // Search + hidden filtering
    const latSearch = filterExercises(base, { group: 'fitness', search: 'İtiş / Lat Pulldown'.includes('Lat') ? 'Lat Pulldown' : '' });
    expect(latSearch.some((e) => e.id === 'mach_lat_pulldown')).toBe(true);
    const hiddenOnly = filterExercises(base, {
      group: 'fitness',
      excludedIds: ['db_bench_press'],
      showHiddenOnly: true,
    });
    expect(hiddenOnly.map((e) => e.id)).toEqual(['db_bench_press']);

    // 6-per-page pagination (T80)
    const page1 = paginateExercises(fitnessList, 1);
    expect(page1.items).toHaveLength(6);
    expect(page1.page).toBe(1);
    expect(page1.totalItems).toBe(fitnessList.length);
    expect(page1.totalPages).toBe(Math.ceil(fitnessList.length / 6));

    const clampedHigh = paginateExercises(fitnessList, 999);
    expect(clampedHigh.page).toBe(page1.totalPages);
    expect(paginateExercises([], 1)).toEqual({
      items: [],
      page: 1,
      totalPages: 1,
      totalItems: 0,
    });
  });

  it('returns 3 valid classic programs (celik_kodu_day1..3) with zero retired or broken exercise IDs', () => {
    const programs = getClassicPrograms();
    expect(programs).toHaveLength(3);
    expect(programs.map((p) => p.id)).toEqual([
      'celik_kodu_day1',
      'celik_kodu_day2',
      'celik_kodu_day3',
    ]);

    const activeIds = new Set(getBaseExercises().map((e) => e.id));
    const retiredSet = new Set(RETIRED_CATALOG_EXERCISE_IDS);

    for (const prog of programs) {
      expect(prog.isClassic).toBe(true);
      expect(prog.exercises.length).toBeGreaterThanOrEqual(5);
      for (const ex of prog.exercises) {
        expect(retiredSet.has(ex.id), `${prog.id} contains retired ${ex.id}`).toBe(false);
        expect(activeIds.has(ex.id), `${prog.id} contains unknown ${ex.id}`).toBe(true);
      }
    }

    expect(getClassicProgramById('celik_kodu_day2')?.id).toBe('celik_kodu_day2');
    expect(getClassicProgramById('legacy_prefix_day1')?.id).toBe('celik_kodu_day1');
    expect(getClassicProgramById('non_existent')).toBeNull();
  });

  it('excludes all cancelled seq_*.svg diagrams and resolves real pre-Next.js OpenGym clips/stills', () => {
    const base = getBaseExercises();
    for (const ex of base) {
      expect(isCancelledSeqDiagram(ex.diagram), `${ex.id} diagram`).toBe(false);
      expect(isCancelledSeqDiagram(ex.clip), `${ex.id} clip`).toBe(false);
      expect(isCancelledSeqDiagram(ex.still), `${ex.id} still`).toBe(false);
      expect(isCancelledSeqDiagram(ex.formImage), `${ex.id} formImage`).toBe(false);
      expect(isCancelledSeqDiagram(ex.anatomyImage), `${ex.id} anatomyImage`).toBe(false);
    }

    const expectedOpenGym: Record<string, { clip: string; still: string }> = {
      bb_bench_press: {
        clip: 'assets/opengym/clips/0025.mp4',
        still: 'assets/opengym/stills/0025.webp',
      },
      db_bulgarian_squat: {
        clip: 'assets/opengym/clips/7590.mp4',
        still: 'assets/opengym/stills/7590.webp',
      },
      db_single_leg_rdl: {
        clip: 'assets/opengym/clips/1757.mp4',
        still: 'assets/opengym/stills/1757.webp',
      },
      mach_leg_curl: {
        clip: 'assets/opengym/clips/3195.mp4',
        still: 'assets/opengym/stills/3195.webp',
      },
    };

    for (const [id, expected] of Object.entries(expectedOpenGym)) {
      const resolved = resolveExerciseVisualMedia({
        id,
        diagram: 'assets/diagrams/seq_leg_curl.svg',
      });
      expect(resolved.clip, `${id} clip`).toBe(expected.clip);
      expect(resolved.still, `${id} still`).toBe(expected.still);
    }
  });
});
