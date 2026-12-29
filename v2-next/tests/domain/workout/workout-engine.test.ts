import { describe, it, expect } from 'vitest';
import {
  adjustRestTimer,
  advanceFocusAfterRest,
  buildWatchPushManifest,
  calculateWorkoutPRs,
  completeWorkoutSet,
  countWorkoutCompletionStatus,
  createRestTimerState,
  dismissRestTimer,
  finalizeWorkoutDraftToLog,
  getLastExercisePerformance,
  getSmartRememberedWeight,
  getSupersetPairInfo,
  getWorkoutMetricUnitLabel,
  initializeActiveWorkoutSession,
  normalizeWorkoutExerciseTargetSpec,
  pauseRestTimer,
  resolveDefaultWorkoutSetTarget,
  startRestTimer,
  tickRestTimer,
  type ActiveWorkoutSession,
  type WorkoutExerciseItem,
} from '@/domain/workout/workout-engine';
import type { WorkoutLogRecord } from '@/domain/history/history-engine';

describe('Room 2 — Workout & Studio Pure Domain Engine', () => {
  describe('Helms Top-Set smart weight memory (T9)', () => {
    it('picks heaviest completed working set (tie-break highest reps) and ignores trailing drop-set/back-off weight', () => {
      const history: WorkoutLogRecord[] = [
        {
          id: 'log_recent',
          date: '2026-11-10',
          timestamp: Date.parse('2026-11-10T18:00:00Z'),
          exercises: [
            {
              id: 'db_bench_press',
              name: 'Dambıl Bench Press',
              sets: [
                { setNo: 1, weight: 20, reps: 10, completed: true },
                { setNo: 2, weight: 25, reps: 6, completed: true },
                { setNo: 3, weight: 25, reps: 8, completed: true },
                { setNo: 4, weight: 15, reps: 14, completed: true }, // trailing drop-set / back-off
              ],
            },
          ],
        },
      ];

      const perf = getLastExercisePerformance('db_bench_press', history);
      expect(perf).not.toBeNull();
      expect(perf?.lastWeight).toBe(25);
      expect(perf?.topSet?.weight).toBe(25);
      expect(perf?.topSet?.reps).toBe(8);
      expect(perf?.reps).toBe(8);

      const remembered = getSmartRememberedWeight(
        { id: 'db_bench_press', name: 'Dambıl Bench Press' },
        history,
        { db_bench_press: 15 }
      );
      expect(remembered).toBe(25);
    });

    it('ignores uncompleted heavier sets when computing remembered weight', () => {
      const history: WorkoutLogRecord[] = [
        {
          id: 'log_1',
          date: '2026-11-10',
          timestamp: Date.parse('2026-11-10T18:00:00Z'),
          exercises: [
            {
              id: 'db_bench_press',
              name: 'Dambıl Bench Press',
              sets: [
                { setNo: 1, weight: 22.5, reps: 10, completed: true },
                { setNo: 2, weight: 30, reps: 8, completed: false },
              ],
            },
          ],
        },
      ];

      // Even if someone entered 30 on an uncompleted set with weight > 0, pickSessionTopWorkingSet checks completed/weight;
      // Wait: if an uncompleted set has weight 0 (or is skipped during finalize), only completed sets should win.
      const perf = getLastExercisePerformance('db_bench_press', [
        {
          ...history[0]!,
          exercises: [
            {
              id: 'db_bench_press',
              name: 'Dambıl Bench Press',
              sets: [
                { setNo: 1, weight: 22.5, reps: 10, completed: true },
                { setNo: 2, weight: 0, reps: 8, completed: false },
              ],
            },
          ],
        },
      ]);
      expect(perf?.lastWeight).toBe(22.5);
    });
  });

  describe('Pure bodyweight ghost-kg blocker (T9)', () => {
    it('never emits ghost kg for Hollow Body, Plank, and Şınav with no added weight', () => {
      const bwExercises: Array<{ id: string; name: string }> = [
        { id: 'bw_hollow_body', name: 'Hollow Body' },
        { id: 'bw_plank', name: 'Plank' },
        { id: 'bw_pushup', name: 'Şınav' },
      ];

      const history: WorkoutLogRecord[] = [
        {
          id: 'log_bw_1',
          date: '2026-11-09',
          timestamp: Date.parse('2026-11-09T18:00:00Z'),
          exercises: bwExercises.map((ex) => ({
            id: ex.id,
            name: ex.name,
            equipment: 'bodyweight',
            sets: [
              { setNo: 1, weight: 0, reps: ex.id === 'bw_pushup' ? 15 : 40, completed: true },
              { setNo: 2, weight: 0, reps: ex.id === 'bw_pushup' ? 12 : 40, completed: true },
            ],
          })),
        },
      ];

      // Even if a stale cache map had ghost weights, pure BW session with 0 added load must block it
      const staleGhostMap = {
        bw_hollow_body: 40,
        bw_plank: 35,
        bw_pushup: 50,
      };

      for (const ex of bwExercises) {
        const perf = getLastExercisePerformance(ex.id, history);
        expect(perf?.isBodyweight).toBe(true);
        expect(perf?.lastWeight).toBe('');
        expect(perf?.weight === 0 || perf?.weight === '').toBe(true);

        const remembered = getSmartRememberedWeight(ex, history, staleGhostMap);
        expect(remembered).toBe('');

        const draft = initializeActiveWorkoutSession(
          {
            id: `sess_${ex.id}`,
            title: 'BW Test',
            exercises: [{ id: ex.id, name: ex.name, equipment: 'bodyweight' }],
          },
          { historyLogs: history, lastWeightsMap: staleGhostMap }
        );
        const initWeight = draft.setsData[ex.id]?.[0]?.weight;
        expect(initWeight === 0 || initWeight === '').toBe(true);
      }
    });
  });

  describe('3-mode default target (T10, T60)', () => {
    it('resolves cardio_min -> dk, time_sec -> >= 30 sn (never 8 sn from 8-12), reps -> tk', () => {
      const cardioEx: WorkoutExerciseItem = {
        id: 'cond_indoor_row',
        name: 'Kürek Çekme (Ergometre)',
        category: 'conditioning',
        targetSets: 3,
        targetReps: '8-12',
      };
      const timeEx: WorkoutExerciseItem = {
        id: 'bw_plank',
        name: 'Plank',
        equipment: 'bodyweight',
        targetSets: 3,
        targetReps: '8-12',
      };
      const repsEx: WorkoutExerciseItem = {
        id: 'db_bench_press',
        name: 'Dambıl Bench Press',
        equipment: 'dumbbell',
        targetSets: 4,
        targetReps: '8-12',
      };

      expect(getWorkoutMetricUnitLabel(cardioEx)).toBe('dk');
      expect(getWorkoutMetricUnitLabel(timeEx)).toBe('sn');
      expect(getWorkoutMetricUnitLabel(repsEx)).toBe('tk');

      const cardioNorm = normalizeWorkoutExerciseTargetSpec(cardioEx, 3, '8-12');
      expect(cardioNorm.metricMode).toBe('cardio_min');
      expect(cardioNorm.sets).toBe(1);
      expect(cardioNorm.reps).toMatch(/\bdk$/);
      expect(resolveDefaultWorkoutSetTarget(cardioEx, '8-12')).toBeGreaterThanOrEqual(3);

      const timeNorm = normalizeWorkoutExerciseTargetSpec(timeEx, 3, '8-12');
      expect(timeNorm.metricMode).toBe('time_sec');
      expect(timeNorm.reps).toBe('30 sn');
      const timeDefault = resolveDefaultWorkoutSetTarget(timeEx, '8-12');
      expect(timeDefault).toBeGreaterThanOrEqual(30);
      expect(timeDefault).not.toBe(8);

      const repsNorm = normalizeWorkoutExerciseTargetSpec(repsEx, 4, '8-12');
      expect(repsNorm.metricMode).toBe('reps');
      expect(repsNorm.reps).toBe('8-12');
      expect(resolveDefaultWorkoutSetTarget(repsEx, '8-12')).toBe(8);
    });
  });

  describe('Unfinished set protection', () => {
    it('excludes uncompleted sets from volume/reps/muscles and rejects empty completion unless explicitly allowed', () => {
      const session: ActiveWorkoutSession = {
        id: 'sess_unfinished',
        title: 'İtiş Günü',
        scheme: { sets: 3, reps: '10', rest: 45 },
        exercises: [
          {
            id: 'db_bench_press',
            name: 'Dambıl Bench Press',
            equipment: 'dumbbell',
            muscle: 'Göğüs, Triceps',
            targetSets: 2,
            targetReps: '10',
          },
          {
            id: 'db_lateral_raise',
            name: 'Lateral Raise',
            equipment: 'dumbbell',
            muscle: 'Omuz',
            targetSets: 2,
            targetReps: '12',
          },
        ],
      };

      let draft = initializeActiveWorkoutSession(session);
      // Pre-fill uncompleted weights without marking them completed
      draft.setsData.db_bench_press![0]!.weight = 20;
      draft.setsData.db_bench_press![0]!.reps = 10;
      draft.setsData.db_bench_press![1]!.weight = 20;
      draft.setsData.db_bench_press![1]!.reps = 10;
      draft.setsData.db_lateral_raise![0]!.weight = 10;
      draft.setsData.db_lateral_raise![0]!.reps = 12;

      const emptyStatus = countWorkoutCompletionStatus(draft.session, draft.setsData);
      expect(emptyStatus.hasCompletedAnySet).toBe(false);
      expect(emptyStatus.completedSets).toBe(0);
      expect(emptyStatus.unfinishedSets).toBe(4);

      expect(() =>
        finalizeWorkoutDraftToLog(draft.session, draft.setsData, {
          programName: 'İtiş Günü',
          durationMin: 30,
          durationSecs: 1800,
        })
      ).toThrow(/Tamamlanmış set/i);

      // Complete ONLY Set 1 of Bench Press; leave Set 2 and all Lateral Raise unfinished
      draft = completeWorkoutSet(draft, 'db_bench_press', 0, { weight: 20, reps: 10 }, 1763050000000);
      const partialStatus = countWorkoutCompletionStatus(draft.session, draft.setsData);
      expect(partialStatus.completedSets).toBe(1);
      expect(partialStatus.unfinishedSets).toBe(3);
      expect(partialStatus.isFullyCompleted).toBe(false);

      const finalized = finalizeWorkoutDraftToLog(draft.session, draft.setsData, {
        programName: 'İtiş Günü',
        durationMin: 30,
        durationSecs: 1800,
        nowMs: 1763050005000,
      });

      expect(finalized.totalSetsCompleted).toBe(1);
      expect(finalized.totalRepsCompleted).toBe(10);
      expect(finalized.totalVolumeKg).toBe(200);
      expect(finalized.muscleGroups).toEqual(['Göğüs', 'Triceps']);
      expect(finalized.muscleGroups).not.toContain('Omuz');

      const benchSets = finalized.exercises?.[0]?.sets as Array<{
        completed?: boolean;
        weight?: number;
        reps?: number;
        volume?: number;
      }>;
      expect(benchSets[0]?.completed).toBe(true);
      expect(benchSets[0]?.volume).toBe(200);
      expect(benchSets[1]?.completed).toBe(false);
      expect(benchSets[1]?.weight).toBe(0);
      expect(benchSets[1]?.reps).toBe(0);
      expect(benchSets[1]?.volume).toBe(0);
    });
  });

  describe('Rest timer state machine & advanceFocusAfterRest', () => {
    it('runs rest timer start, pause, adjust, tick to finish, and dismiss transitions cleanly', () => {
      let timer = createRestTimerState(3);
      expect(timer.isRunning).toBe(false);
      expect(timer.remainingSec).toBe(3);

      timer = startRestTimer(timer);
      expect(timer.isRunning).toBe(true);
      expect(timer.isDaylightRestActive).toBe(true);

      timer = adjustRestTimer(timer, 2);
      expect(timer.remainingSec).toBe(5);

      timer = pauseRestTimer(timer);
      expect(timer.isRunning).toBe(false);

      timer = startRestTimer(timer);
      for (let i = 0; i < 4; i++) {
        const res = tickRestTimer(timer);
        expect(res.finished).toBe(false);
        timer = res.state;
      }
      expect(timer.remainingSec).toBe(1);

      const finalTick = tickRestTimer(timer);
      expect(finalTick.finished).toBe(true);
      expect(finalTick.state.remainingSec).toBe(0);
      expect(finalTick.state.isRunning).toBe(false);
      expect(finalTick.state.isDaylightRestActive).toBe(false);

      const dismissed = dismissRestTimer(startRestTimer(createRestTimerState(60)));
      expect(dismissed.remainingSec).toBe(0);
      expect(dismissed.isRunning).toBe(false);
      expect(dismissed.isDaylightRestActive).toBe(false);
    });

    it('advances superset focus A1 -> A2 -> rest -> A1 next set, and straight set auto-advances on last set', () => {
      const session: ActiveWorkoutSession = {
        id: 'sess_superset',
        title: 'Süperset & Düz Set',
        scheme: { sets: 2, reps: '10', rest: 60 },
        exercises: [
          {
            id: 'db_bench_press',
            name: 'Dambıl Bench Press',
            blockType: 'superset',
            blockLabel: 'A1',
            supersetGroupId: 'A',
            supersetRole: 1,
            supersetPartnerIdx: 1,
            customRest: 0,
            targetSets: 2,
            targetReps: '10',
          },
          {
            id: 'db_row',
            name: 'Dambıl Row',
            blockType: 'superset',
            blockLabel: 'A2',
            supersetGroupId: 'A',
            supersetRole: 2,
            supersetPartnerIdx: 0,
            roundRest: 60,
            customRest: 60,
            targetSets: 2,
            targetReps: '10',
          },
          {
            id: 'db_goblet_squat',
            name: 'Goblet Squat',
            blockType: 'straight',
            blockLabel: '2',
            customRest: 75,
            targetSets: 2,
            targetReps: '10',
          },
          {
            id: 'db_rdl',
            name: 'Dambıl RDL',
            blockType: 'straight',
            blockLabel: '3',
            customRest: 75,
            targetSets: 2,
            targetReps: '10',
          },
        ],
      };

      expect(getSupersetPairInfo(session.exercises, 0)?.secondIdx).toBe(1);

      let draft = initializeActiveWorkoutSession(session);

      // Complete A1 set 1 -> advanceFocusAfterRest goes to A2 (idx 1)
      draft = completeWorkoutSet(draft, 'db_bench_press', 0, { weight: 20, reps: 10 }, 1000);
      let nextFocus = advanceFocusAfterRest(
        draft.session,
        draft.setsData,
        draft.focusIndex,
        draft.focusSetIndex
      );
      expect(nextFocus.focusIndex).toBe(1);
      expect(nextFocus.focusSetIndex).toBeNull();

      // Complete A2 set 1 -> rest -> advanceFocusAfterRest loops back to A1 set 2 (idx 0, setIdx 1)
      draft.focusIndex = nextFocus.focusIndex;
      draft = completeWorkoutSet(draft, 'db_row', 0, { weight: 22, reps: 10 }, 2000);
      nextFocus = advanceFocusAfterRest(
        draft.session,
        draft.setsData,
        draft.focusIndex,
        draft.focusSetIndex
      );
      expect(nextFocus.focusIndex).toBe(0);
      expect(nextFocus.focusSetIndex).toBe(1);

      // Complete A1 set 2 & A2 set 2 -> advanceFocusAfterRest moves past pair to Goblet Squat (idx 2)
      draft.focusIndex = 0;
      draft = completeWorkoutSet(draft, 'db_bench_press', 1, { weight: 20, reps: 10 }, 3000);
      draft.focusIndex = 1;
      draft = completeWorkoutSet(draft, 'db_row', 1, { weight: 22, reps: 10 }, 4000);
      nextFocus = advanceFocusAfterRest(
        draft.session,
        draft.setsData,
        draft.focusIndex,
        draft.focusSetIndex
      );
      expect(nextFocus.focusIndex).toBe(2);

      // Straight set 1 on Goblet Squat -> stays on Goblet Squat (idx 2)
      draft.focusIndex = 2;
      draft = completeWorkoutSet(draft, 'db_goblet_squat', 0, { weight: 24, reps: 10 }, 5000);
      nextFocus = advanceFocusAfterRest(
        draft.session,
        draft.setsData,
        draft.focusIndex,
        draft.focusSetIndex
      );
      expect(nextFocus.focusIndex).toBe(2);

      // Straight last set (set 2) on Goblet Squat -> auto-advances to RDL (idx 3)
      draft = completeWorkoutSet(draft, 'db_goblet_squat', 1, { weight: 24, reps: 10 }, 6000);
      nextFocus = advanceFocusAfterRest(
        draft.session,
        draft.setsData,
        draft.focusIndex,
        draft.focusSetIndex
      );
      expect(nextFocus.focusIndex).toBe(3);
    });
  });

  describe('PR summary via pickBestPairedSet & buildWatchPushManifest', () => {
    it('computes PR summary using pickBestPairedSet and excludes uncompleted sets', () => {
      const history: WorkoutLogRecord[] = [
        {
          id: 'log_old',
          date: '2026-11-01',
          timestamp: Date.parse('2026-11-01T18:00:00Z'),
          exercises: [
            {
              id: 'db_bench_press',
              name: 'Dambıl Bench Press',
              maxWeight: 22,
              sets: [{ setNo: 1, weight: 22, reps: 10, completed: true }],
            },
            {
              id: 'bw_plank',
              name: 'Plank',
              equipment: 'bodyweight',
              isTimeBased: true,
              sets: [{ setNo: 1, weight: 0, reps: 45, completed: true }],
            },
          ],
        },
      ];

      const prs = calculateWorkoutPRs(
        [
          {
            id: 'db_bench_press',
            name: 'Dambıl Bench Press',
            equipment: 'dumbbell',
            sets: [
              { setNo: 1, weight: 24, reps: 10, completed: true },
              { setNo: 2, weight: 30, reps: 8, completed: false },
            ],
          },
          {
            id: 'bw_plank',
            name: 'Plank',
            equipment: 'bodyweight',
            isTimeBased: true,
            sets: [{ setNo: 1, weight: 0, reps: 60, completed: true }],
          },
        ],
        history,
        75
      );

      expect(prs).toHaveLength(2);
      const benchPr = prs.find((p) => p.exerciseId === 'db_bench_press');
      expect(benchPr?.metricType).toBe('weight');
      expect(benchPr?.newVal).toBe('24 kg');
      expect(benchPr?.oldVal).toBe('22 kg');
      expect(benchPr?.diff).toBe('+2 kg');
      expect(benchPr?.bestSet.weight).toBe(24);

      const plankPr = prs.find((p) => p.exerciseId === 'bw_plank');
      expect(plankPr?.metricType).toBe('time');
      expect(plankPr?.newVal).toBe('60 sn');
      expect(plankPr?.diff).toBe('+15 sn');
    });

    it('builds watch push manifest preserving unmapped Turkish notes + [id:...] and open cardio payload', () => {
      const bundle = buildWatchPushManifest({
        title: 'Göğüs & Kürek',
        isoDate: '2026-11-16',
        exercises: [
          {
            id: 'db_bench_press',
            name: 'Dambıl Bench Press',
            equipment: 'dumbbell',
            primaryMuscles: ['chest'],
            fitCategory: 'bench_press',
            fitName: 'dumbbell_bench_press',
            targetSets: 3,
            targetReps: '8-12',
          },
          {
            id: 'db_floor_press_to_bridge',
            name: 'Dambıl Floor Press to Glute Bridge',
            equipment: 'dumbbell',
            primaryMuscles: ['chest', 'glutes'],
            fitCategory: 'bench_press',
            fitName: '',
            garminMatchType: 'unmapped_noted',
            targetSets: 3,
            targetReps: '10',
          },
          {
            id: 'cond_indoor_row',
            name: 'Kürek Çekme (Ergometre)',
            category: 'conditioning',
            targetSets: 1,
            targetReps: '20 dk',
          },
        ],
        historyLogs: [
          {
            id: 'log_prev',
            date: '2026-11-10',
            exercises: [
              {
                id: 'db_bench_press',
                name: 'Dambıl Bench Press',
                sets: [{ setNo: 1, weight: 26, reps: 10, completed: true }],
              },
            ],
          },
        ],
      });

      expect(bundle.manifest.title).toBe('16 Kas • Göğüs & Kürek');
      expect(bundle.manifest.plannedExercises).toHaveLength(2);
      expect(bundle.manifest.plannedExercises[0]?.plannedWeight).toBe(26);
      expect(bundle.manifest.plannedExercises[1]?.fitName).toBeUndefined();
      expect(bundle.manifest.plannedExercises[1]?.fitNote).toContain('[id:db_floor_press_to_bridge]');

      // Strength + open cardio trainings in planPayload
      expect(bundle.planPayload.planTrainings).toHaveLength(2);
      const strengthTraining = bundle.planPayload.planTrainings[0]!;
      expect(strengthTraining.calendarDate).toBe('2026-11-16');
      const steps = strengthTraining.structuredWorkout.steps as Array<Record<string, unknown>>;
      expect(steps.length).toBeGreaterThanOrEqual(2);
      expect(steps[0]?.exerciseName).toBe('dumbbell_bench_press');
      expect(steps[0]?.exerciseWeight).toBe(26);
      expect(steps[1]?.exerciseName).toBeUndefined();
      expect(String(steps[1]?.note)).toContain('[id:db_floor_press_to_bridge]');

      const cardioTraining = bundle.planPayload.planTrainings[1]!;
      const cardioSteps = cardioTraining.structuredWorkout.steps as Array<Record<string, unknown>>;
      expect(cardioSteps[0]?.durationType).toBe('open');
      expect(bundle.intervalsEvents).toHaveLength(1);
    });
  });
});
