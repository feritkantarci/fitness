import { describe, it, expect } from 'vitest';
import {
  buildHistoryCardSummary,
  calculateExerciseSetVolume,
  calculateStreakForLogs,
  cleanHistorySessionTitle,
  computeWorkoutLogStats,
  exportWorkoutLogsCsv,
  formatHistoryDateShortTR,
  getCanonicalHistoryLocation,
  mergeWorkoutLogCollections,
  pickBestPairedSet,
  recalculateWorkoutLogMetrics,
  sanitizeCsvCell,
} from '@/domain/history/history-engine';
import { createBridgeCustoms } from '@/domain/customs/bridge-customs';
import { getBaseExercises, resolveCanonicalExercise } from '@/domain/catalog/catalog';
import {
  getExerciseMetricMode,
  isExerciseBodyweight,
} from '@/domain/catalog/unit-classifier';

describe('History Pure Domain Engine (T7, T17, T40, T56, T59)', () => {
  it('T7 & cardio_min -> 0 kg: pickBestPairedSet picks Epley-best working set and cardio_min yields 0 volume', () => {
    const sets = [
      { setNo: 1, weight: 10, reps: 12, completed: true },
      { setNo: 2, weight: 15, reps: 8, completed: true },
    ];
    const best = pickBestPairedSet({ id: 'db_bench_press', name: 'Dambıl Bench Press' }, sets, 80);
    expect(best?.weight).toBe(15);
    expect(best?.reps).toBe(8);

    const cardioVol = calculateExerciseSetVolume(
      { id: 'cond_indoor_row', name: 'Kürek Çekme', category: 'conditioning' },
      50,
      20,
      80
    );
    expect(cardioVol).toBe(0);

    const stats = computeWorkoutLogStats(
      {
        exercises: [
          {
            id: 'cond_indoor_row',
            name: 'Kürek Çekme',
            category: 'conditioning',
            sets: [{ setNo: 1, weight: 50, reps: 20, completed: true }],
          },
          {
            id: 'db_bench_press',
            name: 'Dambıl Bench Press',
            category: 'push',
            sets,
          },
        ],
      },
      80
    );
    expect(stats.totalVolumeKg).toBe(240); // 10*12 + 15*8 = 240, cardio excluded
    expect(stats.totalRepsCompleted).toBe(20); // 12 + 8, cardio minutes excluded (T18)
    expect(stats.exercises[0]?.exerciseVolume).toBe(0);
    expect(stats.exercises[0]?.maxWeight).toBe(0);
  });

  it('T17: BridgeCustoms repairs cardio volume inflation and invalid dates on workout logs', () => {
    const catalog = getBaseExercises();
    const customs = createBridgeCustoms({
      now: () => Date.parse('2026-11-11T12:00:00.000Z'),
      resolveExercise: (ex) => resolveCanonicalExercise(ex as never) as unknown as Record<string, unknown> | null,
      getMetricMode: (ex) => getExerciseMetricMode(ex as never, catalog),
      isBodyweight: (ex) => isExerciseBodyweight(ex as never, catalog),
      calculateSetVolume: (ex, w, r) => calculateExerciseSetVolume(ex as never, w, r, 75, catalog),
    });

    const cleaned = customs.sanitizeWorkoutLogsList([
      { id: 'bad_empty', exercises: [] },
      {
        id: 'repair_me',
        timestamp: 1763050000000,
        totalVolumeKg: 900,
        exercises: [
          {
            id: 'cond_indoor_row',
            weight: 45,
            exerciseVolume: 900,
            sets: [{ weight: 45, reps: 20, completed: true, volume: 900 }],
          },
        ],
      },
    ]);

    expect(cleaned).toHaveLength(1);
    expect(cleaned[0]?.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(cleaned[0]?.totalVolumeKg).toBe(0);
    expect((cleaned[0]?.exercises as Array<Record<string, unknown>>)[0]?.isCardioMinutes).toBe(true);
    expect(customs.getStats().rejectedCount).toBeGreaterThanOrEqual(1);
    expect(customs.getStats().repairedCount).toBeGreaterThanOrEqual(1);
  });

  it('T40: merges same-day time-window phone+watch sessions and preserves 4 separate sessions on the same day', () => {
    const mkSet = (n: number, w: number, r: number) => ({
      setNo: n,
      weight: w,
      reps: r,
      completed: true,
      volume: w * r,
    });
    const todayYMD = '2026-11-11';
    const s1 = {
      id: 'log_s1',
      date: todayYMD,
      timestamp: Date.parse(`${todayYMD}T09:45:00Z`),
      duration: 45,
      durationSecs: 2700,
      program: 'Sabah İtiş',
      title: 'Sabah İtiş',
      totalSetsCompleted: 3,
      totalVolumeKg: 600,
      exercises: [
        {
          id: 'db_bench_press',
          name: 'Dambıl Bench Press',
          sets: [mkSet(1, 20, 10), mkSet(2, 20, 10), mkSet(3, 20, 10)],
        },
      ],
    };
    const s2 = {
      id: 'garmin_s2',
      garminActivityId: 's2',
      sourceChief: 'garmin-tredict-guard',
      date: todayYMD,
      timestamp: Date.parse(`${todayYMD}T13:00:00Z`),
      duration: 45,
      durationSecs: 2700,
      program: 'Öğle Çekiş',
      title: 'Öğle Çekiş',
      totalSetsCompleted: 4,
      totalVolumeKg: 1600,
      exercises: [
        {
          id: 'mach_lat_pulldown',
          name: 'Lat Pulldown',
          sets: [mkSet(1, 40, 10), mkSet(2, 40, 10), mkSet(3, 40, 10), mkSet(4, 40, 10)],
        },
      ],
    };
    const s3 = {
      id: 'log_s3',
      date: todayYMD,
      timestamp: Date.parse(`${todayYMD}T17:15:00Z`),
      duration: 45,
      durationSecs: 2700,
      program: 'İkindi Bacak',
      title: 'İkindi Bacak',
      totalSetsCompleted: 5,
      totalVolumeKg: 1000,
      exercises: [
        {
          id: 'db_goblet_squat',
          name: 'Dambıl Goblet Squat',
          sets: [mkSet(1, 20, 10), mkSet(2, 20, 10), mkSet(3, 20, 10), mkSet(4, 20, 10), mkSet(5, 20, 10)],
        },
      ],
    };
    const s4 = {
      id: 'garmin_s4',
      garminActivityId: 's4',
      sourceChief: 'garmin-tredict-guard',
      date: todayYMD,
      timestamp: Date.parse(`${todayYMD}T20:00:00Z`),
      duration: 45,
      durationSecs: 2700,
      program: 'Akşam Arka Zincir',
      title: 'Akşam Arka Zincir',
      totalSetsCompleted: 3,
      totalVolumeKg: 600,
      exercises: [
        {
          id: 'db_rdl',
          name: 'Dambıl RDL',
          sets: [mkSet(1, 20, 10), mkSet(2, 20, 10), mkSet(3, 20, 10)],
        },
      ],
    };

    const res4 = mergeWorkoutLogCollections([s1, s2], [s3, s4]);
    expect(res4.mergedLogs).toHaveLength(4);

    // Same-window duplicate Garmin strength log collapses into app log
    const phoneApp = {
      id: 'log_phone_1',
      date: '2026-11-16',
      timestamp: Date.parse('2026-11-16T17:24:24.973Z'),
      durationSecs: 3241,
      exercises: [{ id: 'db_bench_press', sets: [mkSet(1, 20, 10)] }],
    };
    const watchOverlap = {
      id: 'garmin_watch_1',
      garminActivityId: 'watch_1',
      sourceChief: 'garmin-tredict-guard',
      date: '2026-11-16',
      timestamp: Date.parse('2026-11-16T16:31:00.000Z'),
      durationSecs: 3120,
      healthSummary: { heartrateAvg: 103, calories: 519 },
      exercises: [{ id: 'db_bench_press', sets: [mkSet(1, 20, 10)] }],
    };
    const resOverlap = mergeWorkoutLogCollections([phoneApp], [watchOverlap]);
    expect(resOverlap.mergedLogs).toHaveLength(1);
    expect(resOverlap.mergedLogs[0]?.id).toBe('log_phone_1');
    expect(resOverlap.mergedLogs[0]?.garminActivityId).toBe('watch_1');
  });

  it('T56: formats short Turkish dates without HH:MM, deduplicates titles, normalizes location keys, and builds compact card summaries', () => {
    expect(formatHistoryDateShortTR('2026-11-14')).toBe('14 Kas 2026');
    expect(formatHistoryDateShortTR('19 Kas 2026 20:24')).toBe('19 Kas 2026');
    expect(cleanHistorySessionTitle('⚔️ Cuma: Cuma: Tüm Vücut (Hibrit)')).toBe('Cuma: Tüm Vücut');

    expect(getCanonicalHistoryLocation({ locationType: 'ev', locationName: 'EV' })).toEqual({
      key: 'ev',
      label: 'Ev',
    });

    const walkSummary = buildHistoryCardSummary({
      id: 'log_h_walk',
      isCardioActivity: true,
      date: '2026-11-14',
      program: '🏃 Sabah Yürüyüşü',
      locationType: 'ev',
      locationName: 'Ev',
      duration: 21,
      healthSummary: { heartrateAvg: 123, calories: 135 },
      exercises: [{ id: 'cond_walking', name: 'Tempo Yürüyüş', sets: [{ setNo: 1, weight: 0, reps: 21, completed: true }] }],
    });
    expect(walkSummary.title).toBe('Sabah Yürüyüşü');
    expect(walkSummary.displayDate).toBe('14 Kas 2026');
    expect(walkSummary.statsInlineText).toBe('123 bpm · 135 kcal · 21 dk');

    const strengthSummary = buildHistoryCardSummary({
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
      exercises: [{ id: 'db_bench_press', name: 'Dambıl Bench Press', sets: [{ setNo: 1, weight: 20, reps: 12, completed: true }] }],
    });
    expect(strengthSummary.title).toBe('Cuma: Tüm Vücut');
    expect(strengthSummary.displayDate).toBe('19 Kas 2026');
    expect(strengthSummary.statsInlineText).toBe('7.023 kg · 27 Set (322 Tk) · 54 dk');
    expect(strengthSummary.cleanNote).toBe('Harika pompa yakalandı');
  });

  it('T59: silently updates bodyweight exercise volumes when scale bodyweight changes (75 -> 78 kg)', () => {
    const log = {
      id: 'bw_hist_1',
      date: '2026-11-09',
      totalVolumeKg: 2025,
      totalSetsCompleted: 3,
      totalRepsCompleted: 45,
      exercises: [
        {
          id: 'bw_mountain_climber',
          name: 'Mountain Climber',
          equipment: 'bodyweight',
          category: 'core',
          isBodyweight: true,
          sets: [
            { setNo: 1, weight: 0, reps: 15, completed: true, volume: 675 },
            { setNo: 2, weight: 0, reps: 15, completed: true, volume: 675 },
            { setNo: 3, weight: 0, reps: 15, completed: true, volume: 675 },
          ],
        },
      ],
    };

    const rec = recalculateWorkoutLogMetrics(log, 78);
    expect(rec.bodyweightVolumeUpdated).toBe(true);
    expect(rec.unitCorruptionFixed).toBe(false);
    expect(rec.log.totalVolumeKg).toBe(2106);
    const sets = rec.log.exercises?.[0]?.sets;
    expect(Array.isArray(sets) ? sets[0]?.volume : undefined).toBe(702);
  });

  it('sanitizeCsvCell & exportWorkoutLogsCsv prevent CSV formula injection (=, +, -, @, tab, cr)', () => {
    expect(sanitizeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(sanitizeCsvCell('+1+1')).toBe('"\'+1+1"');
    expect(sanitizeCsvCell('-SUM(A1)')).toBe('"\'-SUM(A1)"');
    expect(sanitizeCsvCell('@HYPERLINK')).toBe('"\'@HYPERLINK"');
    expect(sanitizeCsvCell('\tbad')).toBe('"\'\tbad"');
    expect(sanitizeCsvCell('Normal "Title"')).toBe('"Normal ""Title"""');

    const csv = exportWorkoutLogsCsv([
      {
        id: 'csv_1',
        date: '2026-11-11',
        program: '=EVIL()',
        locationType: 'salon',
        locationName: 'Spor Salonu',
        duration: 45,
        rpe: 'RPE 8',
        totalVolumeKg: 300,
        exercises: [
          {
            id: 'db_bench_press',
            name: 'Dambıl Bench Press',
            equipment: 'dumbbell',
            muscle: 'Göğüs',
            sets: [{ setNo: 1, weight: 30, reps: 10, completed: true }],
          },
        ],
      },
    ]);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('"\'=EVIL()"');
  });

  it('calculates consecutive workout streaks cleanly', () => {
    const nowMs = Date.parse('2026-11-11T12:00:00.000Z');
    const streak = calculateStreakForLogs(
      [{ date: '2026-11-11' }, { date: '2026-11-10' }, { date: '2026-11-08' }],
      nowMs
    );
    expect(streak).toBe(2);
  });
});
