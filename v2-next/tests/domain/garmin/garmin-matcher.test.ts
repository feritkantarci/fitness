import { describe, expect, it } from 'vitest';
import {
  buildOpenCardioWorkoutPayload,
  buildTredictStrengthStep,
  classifyGarminExerciseMatch,
  formatWatchWorkoutTitle,
  mergeWatchHealthWithManifest,
  pruneStaleWatchManifests,
  resolveUnifiedScheduleForNextDays,
  stripWatchTitleDate,
  type GarminClassifiableExercise,
  type WatchActivityInput,
  type WatchWorkoutManifest,
} from '@/domain/garmin/garmin-matcher';

const DB_BENCH_PRESS: GarminClassifiableExercise = {
  id: 'db_bench_press',
  name: 'Dambıl Bench Press',
  equipment: 'dumbbell',
  primaryMuscles: ['chest'],
  secondaryMuscles: ['shoulders', 'triceps'],
  fitCategory: 'bench_press',
  fitName: 'dumbbell_bench_press',
  fitNote: '',
  garminMatchType: 'exact_verified',
};

const DB_FLOOR_PRESS_TO_BRIDGE: GarminClassifiableExercise = {
  id: 'db_floor_press_to_bridge',
  name: 'Dambıl Floor Press to Glute Bridge',
  equipment: 'dumbbell',
  primaryMuscles: ['chest', 'glutes', 'triceps'],
  secondaryMuscles: ['shoulders', 'hamstrings', 'core'],
  fitCategory: 'bench_press',
  fitName: '',
  garminMatchType: 'unmapped_noted',
};

const BW_PLANK: GarminClassifiableExercise = {
  id: 'bw_plank',
  name: 'Plank',
  equipment: 'bodyweight',
  primaryMuscles: ['core'],
  secondaryMuscles: ['shoulders'],
  isTimeBased: true,
  fitCategory: 'core',
  fitName: 'plank',
  garminMatchType: 'exact_verified',
};

describe('Room 7 — Garmin & Tredict Pure Domain Engine', () => {
  describe('formatWatchWorkoutTitle & stripWatchTitleDate', () => {
    it('formats DD Ay • [Program Adı] and round-trips via stripWatchTitleDate', () => {
      const formatted = formatWatchWorkoutTitle('Göğüs & Sırt', '2026-11-16');
      expect(formatted).toBe('16 Kas • Göğüs & Sırt');
      expect(stripWatchTitleDate(formatted)).toBe('Göğüs & Sırt');
    });

    it('handles all Turkish months and strips legacy date formats', () => {
      expect(formatWatchWorkoutTitle('Üst Vücut', '2026-01-05')).toBe('5 Oca • Üst Vücut');
      expect(formatWatchWorkoutTitle('Bacak Günü', '2026-02-14')).toBe('14 Şub • Bacak Günü');
      expect(formatWatchWorkoutTitle('Alt Vücut', '2026-08-21')).toBe('21 Ağu • Alt Vücut');
      expect(formatWatchWorkoutTitle('09 Eyl • Eski Başlık', '2026-12-03')).toBe(
        '3 Ara • Eski Başlık'
      );
      expect(stripWatchTitleDate('2026-11-16 - Kuvvet Seansı')).toBe('Kuvvet Seansı');
      expect(stripWatchTitleDate('Kuvvet Seansı (16 Kas)')).toBe('Kuvvet Seansı');
    });
  });

  describe('classifyGarminExerciseMatch (T16)', () => {
    it('carries fitName for exact mapped exercise (db_bench_press)', () => {
      const result = classifyGarminExerciseMatch(DB_BENCH_PRESS);
      expect(result.matchType).toBe('exact_verified');
      expect(result.fitCategory).toBe('bench_press');
      expect(result.fitName).toBe('dumbbell_bench_press');
      expect(result.note).toContain('Dambıl Bench Press');
      expect(result.note).toContain('[id:db_bench_press]');
    });

    it('sets fitName: undefined and Turkish note with [id:db_floor_press_to_bridge] for unmapped exercise', () => {
      const result = classifyGarminExerciseMatch(DB_FLOOR_PRESS_TO_BRIDGE);
      expect(result.matchType).toBe('unmapped_noted');
      expect(result.fitName).toBeUndefined();
      expect(result.fitCategory).toBe('bench_press');
      expect(result.note).toContain('Dambıl Floor Press to Glute Bridge');
      expect(result.note).toContain('[id:db_floor_press_to_bridge]');
    });
  });

  describe('buildTredictStrengthStep', () => {
    it('formats exact mapped strength step with exerciseCategory, exerciseName, Turkish note, exerciseRepetitions, exerciseWeight', () => {
      const step = buildTredictStrengthStep(DB_BENCH_PRESS, 4, '8-12', 24);
      expect(step.exerciseCategory).toBe('bench_press');
      expect(step.exerciseName).toBe('dumbbell_bench_press');
      expect(step.note).toContain('Dambıl Bench Press');
      expect(step.note).toContain('[id:db_bench_press]');
      expect(step.exerciseRepetitions).toBe(10);
      expect(step.exerciseWeight).toBe(24);
      expect(step.durationType).toBe('repetitions');
    });

    it('omits exerciseName for unmapped exercise and omits exerciseWeight for bodyweight', () => {
      const unmappedStep = buildTredictStrengthStep(DB_FLOOR_PRESS_TO_BRIDGE, 3, 12, 16);
      expect(unmappedStep.exerciseCategory).toBe('bench_press');
      expect(unmappedStep.exerciseName).toBeUndefined();
      expect(unmappedStep.note).toContain('Dambıl Floor Press to Glute Bridge');
      expect(unmappedStep.note).toContain('[id:db_floor_press_to_bridge]');
      expect(unmappedStep.exerciseRepetitions).toBe(12);
      expect(unmappedStep.exerciseWeight).toBe(16);

      const plankStep = buildTredictStrengthStep(BW_PLANK, 3, '45 sn', 0);
      expect(plankStep.durationType).toBe('time');
      expect(plankStep.duration).toBe(45);
      expect(plankStep.exerciseRepetitions).toBeUndefined();
      expect(plankStep.exerciseWeight).toBeUndefined();
    });
  });

  describe('buildOpenCardioWorkoutPayload (T69)', () => {
    it.each([
      ['cond_walking', 'walking', 'walking', 'Tempolu Yürüyüş'],
      ['cond_running', 'running', 'treadmill', 'Akşam Koşusu'],
      ['cond_indoor_row', 'misc', 'indoor_rowing', 'Kürek Seansı'],
    ] as const)(
      'builds open-duration payload with zero duration/distance barrier for %s',
      (cardioType, expectedSport, expectedSubSport, customTitle) => {
        const payload = buildOpenCardioWorkoutPayload(cardioType, '2026-11-29', customTitle);
        expect(payload.sportType).toBe(expectedSport);
        expect(payload.subSportType).toBe(expectedSubSport);
        expect(payload.title).toBe(`29 Kas • ${customTitle}`);
        expect(payload.steps).toHaveLength(1);
        const step = payload.steps[0]!;
        expect(step.durationType).toBe('open');
        expect(step.duration).toBeUndefined();
        expect(step.distance).toBeUndefined();
        expect(step.note).toContain(`[id:${cardioType}`);
      }
    );
  });

  describe('mergeWatchHealthWithManifest (T16, T40, T58)', () => {
    const nowMs = Date.parse('2026-11-18T12:00:00Z');

    it('restores manifest original id/name over Garmin invented names, injects ONLY health metrics, and flags extra laps as "Plan Dışı İlave Set"', () => {
      const manifest: WatchWorkoutManifest = {
        manifestId: 'm_16',
        title: '16 Kas • Üst Vücut Hibrit',
        sentAt: '2026-11-16T10:00:00Z',
        plannedExercises: [
          {
            originalId: 'db_floor_press_to_bridge',
            originalName: 'Dambıl Floor Press to Glute Bridge',
            primaryMuscles: ['chest', 'glutes', 'triceps'],
            secondaryMuscles: ['shoulders', 'hamstrings', 'core'],
            plannedSets: 2,
            plannedReps: 10,
            plannedWeight: 20,
            equipment: 'dumbbell',
          },
          {
            originalId: 'bw_plank',
            originalName: 'Plank',
            primaryMuscles: ['core'],
            secondaryMuscles: ['shoulders'],
            plannedSets: 1,
            plannedReps: 35,
            plannedWeight: 0,
            equipment: 'bodyweight',
            isTimeBased: true,
            isBodyweight: true,
          },
        ],
      };

      const watchActivity: WatchActivityInput = {
        id: 'garmin_act_16',
        date: '2026-11-16T18:30:00Z',
        title: 'Güç',
        sportType: 'training',
        subSportType: 'strength_training',
        summary: {
          duration: 2400,
          durationTotal: 2500,
          calories: 320,
          heartrate: 142,
          heartrateMax: 168,
        },
        rounds: [
          {
            setType: 'active',
            exerciseCategory: 'CURL',
            exerciseName: 'GARMIN_INVENTED_BICEPS_CURL',
            repetitions: 10,
            weight: 20,
            duration: 38,
            heartrate: 138,
            heartrateMax: 155,
          },
          { setType: 'rest', duration: 60, heartrateRecovery: 22 },
          {
            setType: 'active',
            exerciseCategory: 'ROW',
            exerciseName: 'GARMIN_INVENTED_ROW',
            repetitions: 10,
            weight: 20,
            duration: 40,
            heartrate: 144,
            heartrateMax: 162,
          },
          { setType: 'rest', duration: 60, heartrateRecovery: 24 },
          {
            setType: 'active',
            exerciseCategory: 'CORE',
            exerciseName: 'GARMIN_INVENTED_CRUNCH',
            repetitions: 35,
            weight: 0,
            duration: 35,
            heartrate: 140,
            heartrateMax: 158,
          },
          { setType: 'rest', duration: 60, heartrateRecovery: 26 },
          // Extra lap beyond plannedExercises
          {
            setType: 'active',
            exerciseCategory: 'LATERAL_RAISE',
            exerciseName: 'GARMIN_INVENTED_EXTRA',
            repetitions: 12,
            weight: 8,
            duration: 30,
            heartrate: 148,
            heartrateMax: 168,
          },
        ],
      };

      const result = mergeWatchHealthWithManifest(watchActivity, manifest, [], {
        nowMs,
        userBodyweightKg: 80,
      });

      expect(result.status).toBe('created_new');
      expect(result.sessions).toHaveLength(1);
      expect(result.extraLapsCount).toBe(1);

      const session = result.mergedSession!;
      expect(session.healthSummary).toEqual({
        avgHr: 142,
        maxHr: 168,
        hrr: 24,
        durationSec: 2500,
        calories: 320,
      });

      expect(session.exercises).toHaveLength(3);
      // 1st exercise: manifest original identity restored, Garmin invented name discarded
      expect(session.exercises[0]!.id).toBe('db_floor_press_to_bridge');
      expect(session.exercises[0]!.name).toBe('Dambıl Floor Press to Glute Bridge');
      expect(JSON.stringify(session.exercises[0])).not.toContain('GARMIN_INVENTED');

      // 2nd exercise: isometric time + bodyweight canonical volume (T58)
      // 80 kg * 0.50 (plank ratio) = 40 kg effective load; 35s / 3.5 = 10 eqReps => 400 kg volume
      const plankEx = session.exercises[1]!;
      expect(plankEx.id).toBe('bw_plank');
      expect(plankEx.name).toBe('Plank');
      expect(plankEx.sets[0]!.volume).toBe(400);
      expect(session.totalIsometricSecsCompleted).toBe(35);
      // Canonical total volume = 2*10*20 (400) + 400 (plank) + 12*8 (96 extra) = 896
      expect(session.totalVolumeKg).toBe(896);

      // 3rd exercise: extra lap flagged as "Plan Dışı İlave Set"
      expect(session.exercises[2]!.name).toBe('Plan Dışı İlave Set');
      expect(session.exercises[2]!.isExtraUnplanned).toBe(true);
    });

    it('merges <= 45 min overlapping phone session instead of creating a duplicate (T40)', () => {
      const phoneSession = {
        id: 'log_1794849864968',
        date: '2026-11-16',
        timestamp: Date.parse('2026-11-16T17:24:24.973Z'),
        duration: 54,
        durationSecs: 3241,
        program: 'Tüm Vücut Antrenmanı',
        title: 'Tüm Vücut Antrenmanı',
        totalVolumeKg: 600,
        totalSetsCompleted: 3,
        exercises: [
          {
            id: 'db_bench_press',
            name: 'Dambıl Bench Press',
            sets: [
              { setNo: 1, weight: 20, reps: 10, completed: true, volume: 200 },
              { setNo: 2, weight: 20, reps: 10, completed: true, volume: 200 },
              { setNo: 3, weight: 20, reps: 10, completed: true, volume: 200 },
            ],
          },
        ],
      };

      const overlappingWatch: WatchActivityInput = {
        id: 'nov16_watch_1',
        date: '2026-11-16T16:31:00.000Z',
        title: 'Pazartesi: Üst Vücut',
        sportType: 'misc',
        subSportType: 'strength_training',
        summary: {
          duration: 3120,
          durationTotal: 3120,
          calories: 519,
          heartrate: 103,
          heartrateMax: 148,
        },
        rounds: [
          {
            setType: 'active',
            exerciseCategory: 'curl',
            exerciseName: 'dumbbell_biceps_curl',
            repetitions: 8,
            weight: 10,
            duration: 40,
            heartrate: 101,
            heartrateMax: 135,
            startTime: '2026-11-16T16:31:30.000Z',
          },
          { setType: 'rest', duration: 60, heartrateRecovery: 19 },
          {
            setType: 'active',
            exerciseCategory: 'curl',
            exerciseName: 'dumbbell_biceps_curl',
            repetitions: 8,
            weight: 10,
            duration: 40,
            heartrate: 103,
            heartrateMax: 144,
            startTime: '2026-11-16T16:33:00.000Z',
          },
          { setType: 'rest', duration: 60, heartrateRecovery: 21 },
          {
            setType: 'active',
            exerciseCategory: 'curl',
            exerciseName: 'dumbbell_biceps_curl',
            repetitions: 8,
            weight: 10,
            duration: 40,
            heartrate: 105,
            heartrateMax: 148,
            startTime: '2026-11-16T16:34:30.000Z',
          },
        ],
      };

      const result = mergeWatchHealthWithManifest(overlappingWatch, null, [phoneSession], {
        nowMs,
      });

      expect(result.status).toBe('merged_existing');
      expect(result.sessions).toHaveLength(1);
      const merged = result.sessions[0]!;
      expect(merged.id).toBe('log_1794849864968');
      expect(merged.garminActivityId).toBe('nov16_watch_1');
      // Original phone exercise identity & weight/reps untouched
      expect(merged.exercises[0]!.id).toBe('db_bench_press');
      expect(merged.exercises[0]!.name).toBe('Dambıl Bench Press');
      expect(merged.exercises[0]!.sets[0]!.weight).toBe(20);
      expect(merged.exercises[0]!.sets[0]!.reps).toBe(10);
      // Only health telemetry injected
      expect(merged.healthSummary).toEqual({
        avgHr: 103,
        maxHr: 148,
        hrr: 20,
        durationSec: 3120,
        calories: 519,
      });
    });

    it('keeps > 45 min second session separate on the same calendar day (T40)', () => {
      // Morning phone session: 09:00 - 09:45
      const morningPhone = {
        id: 'log_morning',
        date: '2026-11-16',
        timestamp: Date.parse('2026-11-16T09:45:00.000Z'),
        duration: 45,
        durationSecs: 2700,
        program: 'Sabah İtiş',
        title: 'Sabah İtiş',
        exercises: [
          {
            id: 'db_bench_press',
            name: 'Dambıl Bench Press',
            sets: [{ setNo: 1, weight: 20, reps: 10, completed: true, volume: 200 }],
          },
        ],
      };

      // Afternoon watch session: starts at 10:31 (> 45 min gap after 09:45)
      const afternoonWatch: WatchActivityInput = {
        id: 'watch_afternoon',
        date: '2026-11-16T10:31:00.000Z',
        title: 'Öğle Çekiş',
        sportType: 'training',
        subSportType: 'strength_training',
        summary: {
          duration: 1800,
          durationTotal: 1800,
          calories: 210,
          heartrate: 132,
          heartrateMax: 158,
        },
        rounds: [
          {
            setType: 'active',
            exerciseCategory: 'row',
            exerciseName: 'one_arm_bent_over_row',
            repetitions: 10,
            weight: 22,
            duration: 40,
            heartrate: 132,
            heartrateMax: 158,
            startTime: '2026-11-16T10:31:00.000Z',
          },
        ],
      };

      const afternoonManifest: WatchWorkoutManifest = {
        title: 'Öğle Çekiş',
        sentAt: '2026-11-16T10:00:00Z',
        plannedExercises: [
          {
            originalId: 'db_one_arm_row',
            originalName: 'Tek Kol Dambıl Row',
            plannedSets: 1,
            plannedReps: 10,
            plannedWeight: 22,
          },
        ],
      };

      const result = mergeWatchHealthWithManifest(
        afternoonWatch,
        afternoonManifest,
        [morningPhone],
        { nowMs }
      );

      expect(result.status).toBe('created_new');
      expect(result.sessions).toHaveLength(2);
      expect(result.sessions.map((s) => s.id)).toEqual(['log_morning', 'garmin_watch_afternoon']);
    });

    it('skips watch activities older than 7 days', () => {
      const staleWatch: WatchActivityInput = {
        id: 'oct03_stale_watch',
        date: '2026-10-03T09:11:16.040Z',
        title: 'Güç',
        sportType: 'misc',
        subSportType: 'strength_training',
        summary: { duration: 2400, calories: 300, heartrate: 125, heartrateMax: 150 },
        rounds: [
          { setType: 'active', exerciseCategory: 'chest', repetitions: 10, weight: 20, duration: 40 },
        ],
      };

      const result = mergeWatchHealthWithManifest(staleWatch, null, [], { nowMs });
      expect(result.status).toBe('skipped_stale');
      expect(result.mergedSession).toBeNull();
      expect(result.sessions).toHaveLength(0);
    });
  });

  describe('pruneStaleWatchManifests (T58/T59)', () => {
    it('removes > 7-day manifests while preserving __watchVault verbatim', () => {
      const nowMs = Date.parse('2026-11-20T12:00:00Z');
      const vault = {
        enabled: true,
        sealedTredict: 'v1:sealed_keep_me',
        sealedIntervals: 'v1:sealed_icu',
        sealRef: 'ref_123',
        updatedAt: Date.parse('2026-09-01T10:00:00Z'), // old timestamp on vault must NEVER be pruned
      };
      const input = {
        __watchVault: vault,
        'date_2026-11-05': { manifestId: 'm_old', sentAt: '2026-11-05T10:00:00Z', plannedExercises: [] },
        'walk_date_2026-11-10': { manifestId: 'm_old_walk', sentAt: '2026-11-10T10:00:00Z', plannedExercises: [] },
        'date_2026-11-15': { manifestId: 'm_fresh', sentAt: '2026-11-15T10:00:00Z', plannedExercises: [] },
        'cardio_date_2026-11-19_cond_walking': {
          manifestId: 'm_fresh_walk',
          sentAt: '2026-11-19T08:00:00Z',
          plannedExercises: [],
        },
      };

      const pruned = pruneStaleWatchManifests(input, nowMs);

      expect(pruned.changed).toBe(true);
      expect(pruned.removedKeys.sort()).toEqual(['date_2026-11-05', 'walk_date_2026-11-10']);
      expect(pruned.manifests.__watchVault).toEqual(vault);
      expect(pruned.manifests.__watchVault).not.toBe(vault);
      expect(pruned.manifests['date_2026-11-15']).toBeDefined();
      expect(pruned.manifests['cardio_date_2026-11-19_cond_walking']).toBeDefined();
      // Input not mutated
      expect(Object.keys(input)).toContain('date_2026-11-05');
    });
  });

  describe('resolveUnifiedScheduleForNextDays (T22)', () => {
    it('emits at most 1 strength workout per date with dateSchedule overriding weeklySchedule and rest overrides cancelling', () => {
      // 2026-11-16 is Monday (dayKey = '1'), 17 is Tue ('2'), 18 is Wed ('3'), 23 is next Monday ('1')
      const result = resolveUnifiedScheduleForNextDays({
        startIsoDate: '2026-11-16',
        days: 10,
        weeklySchedule: {
          '1': {
            title: 'Pazartesi Haftalık',
            exercises: [{ id: 'db_bench_press', name: 'Dambıl Bench Press', sets: 3, reps: '10' }],
          },
          '2': {
            title: 'Salı Haftalık',
            exercises: [{ id: 'db_goblet_squat', name: 'Goblet Squat', sets: 3, reps: '10' }],
          },
          '3': {
            title: 'Çarşamba Haftalık',
            exercises: [{ id: 'db_rdl', name: 'RDL', sets: 3, reps: '10' }],
          },
        },
        nextWeeklySchedule: {
          '1': {
            title: 'Gelecek Pazartesi',
            exercises: [{ id: 'db_overhead_press', name: 'Omuz Presi', sets: 4, reps: '8' }],
          },
        },
        dateSchedule: {
          '2026-11-16': {
            title: 'Özel Göğüs & Sırt',
            exercises: [
              { id: 'db_incline_press', name: 'Incline Press', sets: 4, reps: '8-12' },
            ],
            extraCardioSessions: [{ id: 'cond_walking', name: 'Akşam Yürüyüşü', openDuration: true }],
          },
          '2026-11-18': {
            rest: true,
          },
        },
      });

      const dates = result.multiDays.map((d) => d.calendarDate);
      // Uniqueness: at most 1 entry per date
      expect(new Set(dates).size).toBe(dates.length);
      expect(dates).toEqual(['2026-11-16', '2026-11-17', '2026-11-23']);

      const mon = result.multiDays.find((d) => d.calendarDate === '2026-11-16')!;
      expect(mon.title).toBe('16 Kas • Özel Göğüs & Sırt');
      expect(mon.exercises.map((e) => e.id)).toEqual(['db_incline_press']);
      expect(mon.extraCardioSessions).toHaveLength(1);
      expect(mon.source).toBe('dateSchedule');

      const tue = result.multiDays.find((d) => d.calendarDate === '2026-11-17')!;
      expect(tue.title).toBe('17 Kas • Salı Haftalık');
      expect(tue.source).toBe('weeklySchedule');

      const nextMon = result.multiDays.find((d) => d.calendarDate === '2026-11-23')!;
      expect(nextMon.title).toBe('23 Kas • Gelecek Pazartesi');
      expect(nextMon.source).toBe('nextWeeklySchedule');

      expect(result.cancelledDates).toEqual(['2026-11-18']);
    });
  });

  describe('Turkish ı/İ keyword normalization regression', () => {
    it("resolves Turkish 'Şınav' as bodyweight with 0.65 ratio and 'Taşıma' as time-based metric", () => {
      const carryExercise: GarminClassifiableExercise = {
        id: 'custom_tasima',
        name: 'Tek Kol Ağırlık Taşıma',
        equipment: 'dumbbell',
        primaryMuscles: ['core'],
      };
      const carryStep = buildTredictStrengthStep(carryExercise, 3, '35', 24);
      expect(carryStep.durationType).toBe('time');
      expect(carryStep.duration).toBe(35);
      expect(carryStep.exerciseRepetitions).toBeUndefined();
      expect(carryStep.exerciseWeight).toBe(24);

      const sinavStep = buildTredictStrengthStep(
        { id: 'custom_sinav', name: 'Şınav', primaryMuscles: ['chest'] },
        3,
        10,
        0
      );
      expect(sinavStep.durationType).toBe('repetitions');
      expect(sinavStep.exerciseWeight).toBeUndefined();

      const nowMs = Date.parse('2026-11-18T12:00:00Z');
      const manifest: WatchWorkoutManifest = {
        title: 'Türkçe Birim Testi',
        sentAt: '2026-11-18T09:00:00Z',
        plannedExercises: [
          {
            originalId: 'custom_sinav',
            originalName: 'Şınav',
            plannedSets: 1,
            plannedReps: 10,
            plannedWeight: 0,
          },
          {
            originalId: 'custom_tasima',
            originalName: 'Tek Kol Ağırlık Taşıma',
            equipment: 'dumbbell',
            plannedSets: 1,
            plannedReps: 35,
            plannedWeight: 28,
          },
        ],
      };
      const watchActivity: WatchActivityInput = {
        id: 'watch_tr_norm',
        date: '2026-11-18T10:00:00Z',
        summary: { duration: 900, calories: 140, heartrate: 130, heartrateMax: 152 },
        rounds: [
          { setType: 'active', repetitions: 10, weight: 0, duration: 25, heartrate: 128 },
          { setType: 'active', repetitions: 35, weight: 28, duration: 35, heartrate: 132 },
        ],
      };

      const merged = mergeWatchHealthWithManifest(watchActivity, manifest, [], {
        nowMs,
        userBodyweightKg: 100,
      });

      const session = merged.mergedSession!;
      const sinavEx = session.exercises[0]!;
      expect(sinavEx.isBodyweight).toBe(true);
      expect(sinavEx.metricMode).toBe('reps');
      // 100 kg * 0.65 (Şınav ratio) * 10 reps = 650
      expect(sinavEx.sets[0]!.volume).toBe(650);

      const tasimaEx = session.exercises[1]!;
      expect(tasimaEx.isTimeBased).toBe(true);
      expect(tasimaEx.metricMode).toBe('time_sec');
      // 28 kg * (35s / 3.5) = 280
      expect(tasimaEx.sets[0]!.volume).toBe(280);
      expect(session.totalIsometricSecsCompleted).toBe(35);
      expect(session.totalRepsCompleted).toBe(10);
    });
  });
});
