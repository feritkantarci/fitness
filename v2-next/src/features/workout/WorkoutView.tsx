'use client';

import Link from 'next/link';
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ExerciseMediaFrame } from '@/components/ExerciseMediaFrame';
import { InfoModal } from '@/components/shell/InfoModal';
import { getFirebaseServices } from '@/data/firebase/client';
import { metricsRepository } from '@/data/analytics/metrics-repository';
import { excludedExercisesRepository } from '@/data/catalog/excluded-exercises-repository';
import { masterCatalogRepository } from '@/data/catalog/master-catalog-repository';
import {
  scheduleRepository,
  type ScheduleSlot,
} from '@/data/generator/schedule-repository';
import { historyRepository, V2_HISTORY_PREFIX } from '@/data/history/history-repository';
import { workoutRepository } from '@/data/workout/workout-repository';
import { getUserActiveBodyweightKg } from '@/domain/analytics/analytics-engine';
import {
  applyExerciseOverrides,
  formatMainMusclesText,
  getBaseExercises,
  type CatalogExercise,
} from '@/domain/catalog/catalog';
import {
  getExerciseMetricMode,
  isExerciseBodyweight,
  isExerciseCardioMinutes,
  isExerciseTimeBased,
} from '@/domain/catalog/unit-classifier';
import {
  sortWorkoutLogsDesc,
  toLocalYmdString,
  type WorkoutLogRecord,
} from '@/domain/history/history-engine';
import {
  addSetToExerciseInDraft,
  adjustRestTimer,
  advanceFocusAfterRest,
  calculateWorkoutPRs,
  completeWorkoutSet,
  countWorkoutCompletionStatus,
  dismissRestTimer,
  finalizeWorkoutDraftToLog,
  formatSecondsToHMS,
  getLastExercisePerformance,
  getSmartRememberedWeight,
  getWorkoutMetricUnitLabel,
  initializeActiveWorkoutSession,
  pauseRestTimer,
  removeSetFromExerciseInDraft,
  startRestTimer,
  tickRestTimer,
  toggleWorkoutSetCompleted,
  type ActiveWorkoutDraftState,
  type ActiveWorkoutSession,
  type WorkoutExerciseItem,
  type WorkoutPRSummary,
} from '@/domain/workout/workout-engine';
import { useOptionalAuth } from '@/features/auth/AuthContext';
import {
  ExercisePickerModal,
  formatCleanPickerExerciseName,
} from '@/features/generator/ExercisePickerModal';
import { WatchSyncModal } from './WatchSyncModal';

const GUEST_UID = 'guest';
const RPE_OPTIONS = ['6', '7', '8', '9', '10'] as const;
const LOCATION_OPTIONS = ['Spor Salonu', 'Ev', 'Açık Hava'] as const;

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => el.getClientRects().length > 0
  );
}

async function defaultGetIdToken(): Promise<string | null> {
  try {
    const services = getFirebaseServices();
    const user = services?.auth.currentUser;
    if (!user) return null;
    return await user.getIdToken();
  } catch {
    return null;
  }
}

function computeElapsedSeconds(
  currentDraft: ActiveWorkoutDraftState | null,
  currentNowMs: number
): number {
  if (!currentDraft) return 0;
  const pauseDelta =
    currentDraft.isPaused && currentDraft.pausedAt !== null
      ? Math.max(0, currentNowMs - currentDraft.pausedAt)
      : 0;
  const activeMs = Math.max(
    0,
    currentNowMs - currentDraft.startTime - currentDraft.totalPausedMs - pauseDelta
  );
  return Math.floor(activeMs / 1000);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function buildSessionFromStoredRecord(
  raw: Record<string, unknown>,
  source: ActiveWorkoutSession['source']
): ActiveWorkoutSession | null {
  const rawExercises = Array.isArray(raw.exercises)
    ? raw.exercises
    : isRecord(raw.customWorkout) && Array.isArray(raw.customWorkout.exercises)
      ? raw.customWorkout.exercises
      : null;

  if (!rawExercises || rawExercises.length === 0) {
    return null;
  }

  const exercises: WorkoutExerciseItem[] = rawExercises
    .filter((item): item is Record<string, unknown> => isRecord(item))
    .map((item, idx) => ({
      ...(item as unknown as WorkoutExerciseItem),
      id: String(item.id || item.exId || `ex_${idx + 1}`),
      name: String(item.name || item.id || `Hareket ${idx + 1}`),
    }));

  if (exercises.length === 0) return null;

  const titleRaw =
    typeof raw.title === 'string' && raw.title.trim()
      ? raw.title.trim()
      : isRecord(raw.customWorkout) && typeof raw.customWorkout.title === 'string'
        ? raw.customWorkout.title.trim()
        : 'Çelik Kodu Antrenmanı';

  return {
    id: String(raw.id || `sess_${Date.now()}`),
    title: titleRaw,
    source,
    style: typeof raw.style === 'string' ? raw.style : undefined,
    scheme: isRecord(raw.scheme)
      ? {
          sets: Number(raw.scheme.sets ?? 3),
          reps:
            typeof raw.scheme.reps === 'string' || typeof raw.scheme.reps === 'number'
              ? raw.scheme.reps
              : '8-12',
          rest: Number(raw.scheme.rest ?? 45),
        }
      : { sets: 3, reps: '8-12', rest: 45 },
    exercises,
    estimatedDurationMin: Number(raw.estimatedDurationMin ?? raw.duration ?? 45),
  };
}

function pickTodayScheduleSlot(
  dateSchedule: Record<string, ScheduleSlot>,
  weeklySchedule: Record<string, ScheduleSlot>,
  nowMs: number
): ActiveWorkoutSession | null {
  const todayYmd = toLocalYmdString(nowMs);
  const dateSlot = dateSchedule[todayYmd];
  if (dateSlot && !dateSlot.rest) {
    const sess = buildSessionFromStoredRecord(
      dateSlot as unknown as Record<string, unknown>,
      'calendar'
    );
    if (sess) return sess;
  }
  const jsDay = new Date(nowMs).getDay();
  const monDayIdx = (jsDay + 6) % 7;
  const weekSlot = weeklySchedule[String(monDayIdx)];
  if (weekSlot && !weekSlot.rest) {
    const sess = buildSessionFromStoredRecord(
      weekSlot as unknown as Record<string, unknown>,
      'calendar'
    );
    if (sess) return sess;
  }
  return null;
}

function buildCatalogWorkoutItem(
  ex: CatalogExercise,
  catalog: readonly CatalogExercise[]
): WorkoutExerciseItem {
  const mode = getExerciseMetricMode(ex, catalog);
  const isCardio = mode === 'cardio_min';
  const isTime = mode === 'time_sec';
  const isBw = isExerciseBodyweight(ex, catalog);

  return {
    id: ex.id,
    name: ex.name,
    equipment: ex.equipment,
    category: ex.category,
    muscle: ex.muscle || formatMainMusclesText(ex.primaryMuscles),
    cue: ex.cue,
    primaryMuscles: [...(ex.primaryMuscles ?? [])],
    secondaryMuscles: [...(ex.secondaryMuscles ?? [])],
    metricMode: mode,
    isCardioMinutes: isCardio,
    isTimeBased: isTime,
    isBodyweight: isBw,
    targetSets: isCardio ? 1 : 3,
    sets: isCardio ? 1 : 3,
    targetReps: isCardio ? '20 dk' : isTime ? '30 sn' : '8-12',
    customRest: 45,
  };
}

function CheckIcon(): React.ReactElement {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function WatchIcon(): React.ReactElement {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="6" />
      <polyline points="12 9 12 12 14 13" />
      <path d="M9 3h6M9 21h6" />
    </svg>
  );
}

interface FinishWorkoutModalProps {
  open: boolean;
  onClose: () => void;
  defaultTitle: string;
  unfinishedSets: number;
  hasCompletedAnySet: boolean;
  isAuthenticated: boolean;
  isShadowMode: boolean;
  saving: boolean;
  errorMessage: string | null;
  onConfirm: (meta: {
    programName: string;
    locationName: string;
    rpe: string;
    notes: string;
  }) => void;
}

function FinishWorkoutModal({
  open,
  onClose,
  defaultTitle,
  unfinishedSets,
  hasCompletedAnySet,
  isAuthenticated,
  isShadowMode,
  saving,
  errorMessage,
  onConfirm,
}: FinishWorkoutModalProps): React.ReactElement | null {
  const titleId = useId();
  const boxRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const [programName, setProgramName] = useState(defaultTitle);
  const [locationName, setLocationName] = useState<string>('Spor Salonu');
  const [rpe, setRpe] = useState<string>('8');
  const [notes, setNotes] = useState<string>('');

  useEffect(() => {
    if (!open) return;
    setProgramName(defaultTitle);
    setLocationName('Spor Salonu');
    setRpe('8');
    setNotes('');
  }, [open, defaultTitle]);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (boxRef.current) {
      boxRef.current.scrollTop = 0;
    }
    if (closeButtonRef.current) {
      closeButtonRef.current.focus();
    } else {
      boxRef.current?.focus();
    }

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        const openDialogs = document.querySelectorAll('[role="dialog"]');
        const topDialog = openDialogs[openDialogs.length - 1];
        if (topDialog && boxRef.current && topDialog !== boxRef.current) {
          return;
        }
        event.preventDefault();
        onCloseRef.current();
        return;
      }

      if (event.key === 'Tab' && boxRef.current) {
        const focusables = getFocusableElements(boxRef.current);
        if (focusables.length === 0) {
          event.preventDefault();
          boxRef.current.focus();
          return;
        }
        const first = focusables[0]!;
        const last = focusables[focusables.length - 1]!;
        const active = document.activeElement;

        if (event.shiftKey) {
          if (!boxRef.current.contains(active) || active === first) {
            event.preventDefault();
            last.focus();
          }
        } else if (!boxRef.current.contains(active) || active === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      previousFocusRef.current?.focus();
    };
  }, [open]);

  if (!open || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      className="modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={boxRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="modal-box flex max-h-[86vh] w-full max-w-[420px] flex-col overflow-hidden rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] text-[#F8FAFC] focus:outline-none"
      >
        <div className="flex items-center justify-between gap-2 border-b border-[rgba(255,255,255,0.06)] px-4 py-3">
          <h2
            id={titleId}
            className="m-0 whitespace-nowrap text-[14px] font-semibold text-[#F8FAFC]"
          >
            Antrenmanı Tamamla
          </h2>
          <button
            ref={closeButtonRef}
            type="button"
            aria-label="Kapat"
            onClick={onClose}
            className="inline-flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-md border-0 bg-transparent text-[15px] leading-none text-[#CBD5E1] transition-colors hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6]"
          >
            ✕
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          {!hasCompletedAnySet ? (
            <p role="alert" className="m-0 pb-3 text-[13px] font-medium text-[#FCA5A5]">
              Tamamlanmış set bulunmuyor. En az bir seti tamamlayın.
            </p>
          ) : unfinishedSets > 0 ? (
            <p role="status" className="m-0 pb-3 text-[12px] text-[#CBD5E1]">
              {unfinishedSets} tamamlanmamış set var. Tamamlanmayan setler hesaba katılmaz.
            </p>
          ) : null}

          {!isAuthenticated ? (
            <p className="m-0 pb-3 text-[12px] text-[#94A3B8]">
              Oturum kapalı; kayıt yalnızca yerel demo belleğine alınır.
            </p>
          ) : isShadowMode ? (
            <p className="m-0 pb-3 text-[12px] text-[#CBD5E1]">
              Salt-Okunur Doğrulama Modu aktif; kayıt yerelde saklanır, buluta yazılmaz.
            </p>
          ) : null}

          <div className="flex flex-col gap-3">
            <label className="flex flex-col gap-1 text-[12px] text-[#94A3B8]">
              <span>Program Adı</span>
              <input
                type="text"
                value={programName}
                onChange={(e) => setProgramName(e.target.value)}
                maxLength={120}
                className="h-[36px] w-full rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#121024] px-3 text-[13px] text-[#F8FAFC] focus:border-[#8B5CF6] focus:outline-none"
              />
            </label>

            <div className="flex flex-col gap-1 text-[12px] text-[#94A3B8]">
              <span>Çalışma Alanı</span>
              <div className="grid grid-cols-3 gap-1.5">
                {LOCATION_OPTIONS.map((loc) => {
                  const selected = locationName === loc;
                  return (
                    <button
                      key={loc}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setLocationName(loc)}
                      className={`h-[34px] rounded-lg border text-[12px] font-medium whitespace-nowrap transition-colors ${
                        selected
                          ? 'border-[#8B5CF6] bg-[#6D28D9] text-[#FFFFFF]'
                          : 'border-[rgba(167,139,250,0.18)] bg-[#121024] text-[#CBD5E1]'
                      }`}
                    >
                      {loc}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-1 text-[12px] text-[#94A3B8]">
              <span>Zorluk (RPE)</span>
              <div className="grid grid-cols-5 gap-1.5">
                {RPE_OPTIONS.map((val) => {
                  const selected = rpe === val;
                  return (
                    <button
                      key={val}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setRpe(val)}
                      className={`h-[34px] rounded-lg border text-[12px] font-semibold transition-colors ${
                        selected
                          ? 'border-[#8B5CF6] bg-[#6D28D9] text-[#FFFFFF]'
                          : 'border-[rgba(167,139,250,0.18)] bg-[#121024] text-[#CBD5E1]'
                      }`}
                    >
                      {val}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="flex flex-col gap-1 text-[12px] text-[#94A3B8]">
              <span>Seans Notu</span>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="İsteğe bağlı kısa not..."
                maxLength={500}
                className="w-full rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#121024] px-3 py-2 text-[13px] text-[#F8FAFC] placeholder:text-[#94A3B8] focus:border-[#8B5CF6] focus:outline-none"
              />
            </label>

            {errorMessage ? (
              <p role="alert" className="m-0 text-[12px] font-medium text-[#FCA5A5]">
                {errorMessage}
              </p>
            ) : null}

            <button
              type="button"
              disabled={!hasCompletedAnySet || saving}
              onClick={() =>
                onConfirm({
                  programName: programName.trim() || defaultTitle,
                  locationName,
                  rpe,
                  notes: notes.trim(),
                })
              }
              className="mt-1 inline-flex h-[40px] w-full items-center justify-center rounded-lg border-0 bg-[#6D28D9] px-4 text-[13px] font-semibold text-[#FFFFFF] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {saving ? 'Kaydediliyor...' : 'Kaydet ve Bitir'}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

export interface WorkoutViewProps {
  workoutRepo?: Pick<
    typeof workoutRepository,
    | 'readActiveWorkoutDraft'
    | 'saveActiveWorkoutDraft'
    | 'clearActiveWorkoutDraft'
    | 'readLastExerciseWeights'
    | 'completeWorkoutSession'
    | 'pushWorkoutToWatch'
    | 'pullWatchActivities'
  >;
  scheduleRepo?: Pick<
    typeof scheduleRepository,
    'readLocalScheduleState' | 'loadScheduleState' | 'clearLastGeneratedWorkoutLocal'
  >;
  catalogRepo?: Pick<typeof masterCatalogRepository, 'loadHydratedCatalog'>;
  excludedRepo?: Pick<
    typeof excludedExercisesRepository,
    'readExcludedIds' | 'hydrateExcludedIdsFromCloud'
  >;
  historyRepo?: Pick<typeof historyRepository, 'listWorkoutLogs'>;
  metricsRepo?: Pick<typeof metricsRepository, 'listScaleLogs'>;
  getIdToken?: () => Promise<string | null>;
  nowMs?: number;
}

interface CompletionSummaryState {
  log: WorkoutLogRecord;
  prs: WorkoutPRSummary[];
  syncNote: string;
}

export function WorkoutView({
  workoutRepo = workoutRepository,
  scheduleRepo = scheduleRepository,
  catalogRepo = masterCatalogRepository,
  excludedRepo = excludedExercisesRepository,
  historyRepo = historyRepository,
  metricsRepo = metricsRepository,
  getIdToken = defaultGetIdToken,
  nowMs,
}: WorkoutViewProps): React.ReactElement {
  const auth = useOptionalAuth();
  const isAuthLoading = auth?.status === 'loading';
  const isAuthenticated = auth?.status === 'authenticated' && Boolean(auth.user);
  const appUid = isAuthenticated ? (auth?.user?.appUid ?? '') : '';
  const effectiveUid = appUid || GUEST_UID;
  const isShadowMode = auth?.isShadowMode ?? true;
  const tredictToken = auth?.deviceKeys?.tredictToken ?? '';
  const intervalsToken = auth?.deviceKeys?.intervalsToken ?? '';

  const [catalog, setCatalog] = useState<CatalogExercise[]>(() =>
    applyExerciseOverrides(getBaseExercises(), null)
  );
  const [excludedIds, setExcludedIds] = useState<string[]>([]);
  const [historyLogs, setHistoryLogs] = useState<WorkoutLogRecord[]>([]);
  const [bodyweightKg, setBodyweightKg] = useState<number>(75);
  const [lastWeightsMap, setLastWeightsMap] = useState<Record<string, number>>({});
  const [todayScheduledSession, setTodayScheduledSession] =
    useState<ActiveWorkoutSession | null>(null);

  const [draft, setDraft] = useState<ActiveWorkoutDraftState | null>(null);
  const [recoveredDraftBanner, setRecoveredDraftBanner] = useState(false);
  const [studioTitleInput, setStudioTitleInput] = useState('Stüdyo Antrenmanı');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const [pickerState, setPickerState] = useState<{
    open: boolean;
    mode: 'replace' | 'add';
    targetIndex: number | null;
  }>({ open: false, mode: 'add', targetIndex: null });

  const [watchModalOpen, setWatchModalOpen] = useState(false);
  const [finishModalOpen, setFinishModalOpen] = useState(false);
  const [savingFinish, setSavingFinish] = useState(false);
  const [finishError, setFinishError] = useState<string | null>(null);
  const [completionSummary, setCompletionSummary] =
    useState<CompletionSummaryState | null>(null);
  const [sessionTelemetryNote, setSessionTelemetryNote] = useState<string | null>(null);

  const catalogRef = useRef(catalog);
  catalogRef.current = catalog;
  const draftRef = useRef<ActiveWorkoutDraftState | null>(draft);
  draftRef.current = draft;

  const excludedSet = useMemo(() => new Set(excludedIds), [excludedIds]);

  // Hydrate catalog when authenticated
  useEffect(() => {
    if (isAuthLoading || !isAuthenticated) {
      return;
    }
    let active = true;
    void catalogRepo
      .loadHydratedCatalog()
      .then((res) => {
        if (active && Array.isArray(res.exercises) && res.exercises.length > 0) {
          setCatalog(res.exercises);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [catalogRepo, isAuthLoading, isAuthenticated]);

  // Hydrate active workout draft / generated session + user context once auth status resolves
  useEffect(() => {
    if (isAuthLoading) {
      return;
    }
    let active = true;
    const baseNow = nowMs ?? Date.now();

    const localExcl = excludedRepo.readExcludedIds(effectiveUid);
    setExcludedIds(localExcl);

    const localWeights = workoutRepo.readLastExerciseWeights(effectiveUid);
    setLastWeightsMap(localWeights);

    const localSched = scheduleRepo.readLocalScheduleState(effectiveUid);
    const todaySlot = pickTodayScheduleSlot(
      localSched.dateSchedule,
      localSched.weeklySchedule,
      baseNow
    );
    setTodayScheduledSession(todaySlot);

    const existingDraft = workoutRepo.readActiveWorkoutDraft(effectiveUid);
    if (existingDraft) {
      setDraft(existingDraft);
      setRecoveredDraftBanner(true);
      setCompletionSummary(null);
      setElapsedSeconds(computeElapsedSeconds(existingDraft, baseNow));
    } else if (localSched.lastGeneratedWorkout) {
      const genSession = buildSessionFromStoredRecord(
        localSched.lastGeneratedWorkout,
        'generated'
      );
      if (genSession) {
        const initialized = initializeActiveWorkoutSession(genSession, {
          historyLogs: [],
          lastWeightsMap: localWeights,
          nowMs: baseNow,
          catalog: catalogRef.current,
        });
        setDraft(initialized);
        setRecoveredDraftBanner(false);
        setCompletionSummary(null);
        setElapsedSeconds(0);
      } else {
        setDraft(null);
        setRecoveredDraftBanner(false);
      }
    } else {
      setDraft(null);
      setRecoveredDraftBanner(false);
    }

    if (!appUid) {
      setHistoryLogs([]);
      setBodyweightKg(75);
      return () => {
        active = false;
      };
    }

    void excludedRepo
      .hydrateExcludedIdsFromCloud(appUid)
      .then((ids) => {
        if (active) setExcludedIds(ids);
      })
      .catch(() => {});

    void historyRepo
      .listWorkoutLogs(appUid)
      .then((logs) => {
        if (active) setHistoryLogs(logs);
      })
      .catch(() => {
        if (active) setHistoryLogs([]);
      });

    void metricsRepo
      .listScaleLogs(appUid)
      .then((scale) => {
        if (active) setBodyweightKg(getUserActiveBodyweightKg(scale));
      })
      .catch(() => {});

    void scheduleRepo
      .loadScheduleState(appUid)
      .then((snap) => {
        if (!active) return;
        const cloudToday = pickTodayScheduleSlot(
          snap.dateSchedule,
          snap.weeklySchedule,
          baseNow
        );
        if (cloudToday) setTodayScheduledSession(cloudToday);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [
    appUid,
    effectiveUid,
    excludedRepo,
    historyRepo,
    isAuthLoading,
    metricsRepo,
    nowMs,
    scheduleRepo,
    workoutRepo,
  ]);

  // Rest timer & elapsed timer tick
  useEffect(() => {
    if (!draft) return;
    const id = window.setInterval(() => {
      const prev = draftRef.current;
      if (!prev) return;
      const currentNow = Date.now();
      setElapsedSeconds(computeElapsedSeconds(prev, currentNow));
      if (!prev.restTimer.isRunning) {
        return;
      }
      const { state: nextTimer, finished } = tickRestTimer(prev.restTimer);
      if (!finished) {
        const updated: ActiveWorkoutDraftState = {
          ...prev,
          restTimer: nextTimer,
        };
        draftRef.current = updated;
        setDraft(updated);
        return;
      }
      const advanced = advanceFocusAfterRest(
        prev.session,
        prev.setsData,
        prev.focusIndex,
        prev.focusSetIndex
      );
      const updated: ActiveWorkoutDraftState = {
        ...prev,
        restTimer: nextTimer,
        focusIndex: advanced.focusIndex,
        focusSetIndex: advanced.focusSetIndex,
      };
      draftRef.current = updated;
      setDraft(updated);
      workoutRepo.saveActiveWorkoutDraft(effectiveUid, updated);
    }, 1000);

    return () => window.clearInterval(id);
  }, [draft !== null, effectiveUid, workoutRepo]);

  const persistDraftUpdate = useCallback(
    (updater: (prev: ActiveWorkoutDraftState) => ActiveWorkoutDraftState) => {
      const current = draftRef.current;
      if (!current) return;
      const next = updater(current);
      draftRef.current = next;
      setDraft(next);
      workoutRepo.saveActiveWorkoutDraft(effectiveUid, next);
    },
    [effectiveUid, workoutRepo]
  );

  const handleStartStudioSession = useCallback(
    (sessionOverride?: ActiveWorkoutSession) => {
      const ts = nowMs ?? Date.now();
      const baseSession: ActiveWorkoutSession = sessionOverride ?? {
        id: `studio_${ts}`,
        title: studioTitleInput.trim() || 'Stüdyo Antrenmanı',
        source: 'studio',
        style: 'straight',
        scheme: { sets: 3, reps: '8-12', rest: 45 },
        exercises: [],
        estimatedDurationMin: 45,
      };
      const initialized = initializeActiveWorkoutSession(baseSession, {
        historyLogs,
        lastWeightsMap,
        nowMs: ts,
        catalog,
      });
      workoutRepo.saveActiveWorkoutDraft(effectiveUid, initialized);
      setDraft(initialized);
      setRecoveredDraftBanner(false);
      setCompletionSummary(null);
      setElapsedSeconds(0);
    },
    [
      catalog,
      effectiveUid,
      historyLogs,
      lastWeightsMap,
      nowMs,
      studioTitleInput,
      workoutRepo,
    ]
  );

  const handleClearRecoveredDraft = useCallback(() => {
    workoutRepo.clearActiveWorkoutDraft(effectiveUid);
    scheduleRepo.clearLastGeneratedWorkoutLocal(effectiveUid);
    draftRef.current = null;
    setDraft(null);
    setRecoveredDraftBanner(false);
    setSessionTelemetryNote(null);
  }, [effectiveUid, scheduleRepo, workoutRepo]);

  const handleTogglePauseSession = useCallback(() => {
    const ts = nowMs ?? Date.now();
    persistDraftUpdate((prev) => {
      if (prev.isPaused) {
        const addedPause =
          prev.pausedAt !== null ? Math.max(0, ts - prev.pausedAt) : 0;
        return {
          ...prev,
          isPaused: false,
          pausedAt: null,
          totalPausedMs: prev.totalPausedMs + addedPause,
        };
      }
      return {
        ...prev,
        isPaused: true,
        pausedAt: ts,
      };
    });
  }, [nowMs, persistDraftUpdate]);

  const handleSetWeightChange = useCallback(
    (exId: string, setIdx: number, rawValue: string) => {
      persistDraftUpdate((prev) => {
        const sets = prev.setsData[exId] ?? [];
        const parsed: number | '' =
          rawValue.trim() === '' ? '' : Math.max(0, Number.parseFloat(rawValue) || 0);
        const nextSets = sets.map((st, idx) =>
          idx === setIdx ? { ...st, weight: parsed } : st
        );
        return {
          ...prev,
          setsData: { ...prev.setsData, [exId]: nextSets },
        };
      });
    },
    [persistDraftUpdate]
  );

  const handleSetRepsChange = useCallback(
    (exId: string, setIdx: number, rawValue: string) => {
      persistDraftUpdate((prev) => {
        const sets = prev.setsData[exId] ?? [];
        const parsed = Math.max(0, Number.parseInt(rawValue || '0', 10) || 0);
        const nextSets = sets.map((st, idx) =>
          idx === setIdx ? { ...st, reps: parsed } : st
        );
        return {
          ...prev,
          setsData: { ...prev.setsData, [exId]: nextSets },
        };
      });
    },
    [persistDraftUpdate]
  );

  const handleToggleSetCompletion = useCallback(
    (exId: string, setIdx: number) => {
      const ts = nowMs ?? Date.now();
      persistDraftUpdate((prev) => {
        const target = prev.setsData[exId]?.[setIdx];
        if (!target) return prev;

        if (target.completed) {
          return toggleWorkoutSetCompleted(prev, exId, setIdx, ts);
        }

        const completedDraft = completeWorkoutSet(prev, exId, setIdx, undefined, ts, catalog);
        const exIdx = completedDraft.session.exercises.findIndex((e) => e.id === exId);
        const curSets = completedDraft.setsData[exId] ?? [];
        const allCurSetsDone = curSets.length > 0 && curSets.every((st) => st.completed);
        const curEx = exIdx >= 0 ? completedDraft.session.exercises[exIdx] : undefined;

        if (allCurSetsDone || curEx?.supersetRole === 1) {
          const advanced = advanceFocusAfterRest(
            completedDraft.session,
            completedDraft.setsData,
            exIdx >= 0 ? exIdx : completedDraft.focusIndex,
            setIdx
          );
          return {
            ...completedDraft,
            focusIndex: advanced.focusIndex,
            focusSetIndex: advanced.focusSetIndex,
          };
        }

        return completedDraft;
      });
    },
    [catalog, nowMs, persistDraftUpdate]
  );

  const handlePickerSelect = useCallback(
    (pickedEx: CatalogExercise) => {
      const ts = nowMs ?? Date.now();
      persistDraftUpdate((prev) => {
        const mode = getExerciseMetricMode(pickedEx, catalog);
        const isCardio = mode === 'cardio_min';
        const isTime = mode === 'time_sec';
        const isBw = isExerciseBodyweight(pickedEx, catalog);
        const newItem = buildCatalogWorkoutItem(pickedEx, catalog);
        const defaultWeight: number | '' = isCardio
          ? ''
          : getSmartRememberedWeight(newItem, historyLogs, lastWeightsMap, catalog);
        const resolvedWeight: number | '' =
          defaultWeight !== '' ? defaultWeight : isBw && !isCardio ? 0 : '';
        const defaultReps = isCardio ? 20 : isTime ? 30 : 10;
        const numSets = isCardio ? 1 : 3;

        const nextSets = Array.from({ length: numSets }, (_, idx) => ({
          setNo: idx + 1,
          weight: resolvedWeight,
          reps: defaultReps,
          completed: false,
          completedAt: null,
        }));

        if (pickerState.mode === 'replace' && pickerState.targetIndex !== null) {
          const idx = pickerState.targetIndex;
          const oldEx = prev.session.exercises[idx];
          if (!oldEx) return prev;
          const nextExercises = prev.session.exercises.map((item, i) =>
            i === idx ? newItem : item
          );
          const nextSetsData = { ...prev.setsData };
          if (oldEx.id !== newItem.id) {
            delete nextSetsData[oldEx.id];
          }
          nextSetsData[newItem.id] = nextSets;
          return {
            ...prev,
            session: { ...prev.session, exercises: nextExercises },
            setsData: nextSetsData,
          };
        }

        const nextExercises = [...prev.session.exercises, newItem];
        return {
          ...prev,
          session: { ...prev.session, exercises: nextExercises },
          setsData: { ...prev.setsData, [newItem.id]: nextSets },
          focusIndex: nextExercises.length - 1,
          focusSetIndex: null,
          startTime: prev.startTime || ts,
        };
      });

      setPickerState({ open: false, mode: 'add', targetIndex: null });
    },
    [
      catalog,
      historyLogs,
      lastWeightsMap,
      nowMs,
      persistDraftUpdate,
      pickerState.mode,
      pickerState.targetIndex,
    ]
  );

  const handleRemoveExercise = useCallback(
    (exIndex: number) => {
      persistDraftUpdate((prev) => {
        const target = prev.session.exercises[exIndex];
        if (!target) return prev;
        const nextExercises = prev.session.exercises.filter((_, i) => i !== exIndex);
        const nextSetsData = { ...prev.setsData };
        delete nextSetsData[target.id];
        const nextFocus =
          nextExercises.length === 0
            ? 0
            : Math.min(prev.focusIndex, nextExercises.length - 1);
        return {
          ...prev,
          session: { ...prev.session, exercises: nextExercises },
          setsData: nextSetsData,
          focusIndex: nextFocus,
          focusSetIndex: null,
        };
      });
    },
    [persistDraftUpdate]
  );

  const handleConfirmFinish = useCallback(
    async (meta: {
      programName: string;
      locationName: string;
      rpe: string;
      notes: string;
    }) => {
      if (!draft || savingFinish) return;
      setSavingFinish(true);
      setFinishError(null);
      const ts = nowMs ?? Date.now();
      const totalSecs = Math.max(60, elapsedSeconds || computeElapsedSeconds(draft, ts));
      const combinedNotes = [meta.notes, sessionTelemetryNote].filter(Boolean).join(' | ');

      try {
        if (!isAuthenticated) {
          // Local-only guest/demo completion without attempting unauthenticated Firestore write
          const localLog = finalizeWorkoutDraftToLog(
            draft.session,
            draft.setsData,
            {
              programName: meta.programName,
              locationName: meta.locationName,
              rpe: meta.rpe,
              notes: combinedNotes || undefined,
              durationSecs: totalSecs,
              durationMin: Math.max(1, Math.round(totalSecs / 60)),
              nowMs: ts,
            },
            { bodyweightKg, catalog }
          );
          if (typeof window !== 'undefined') {
            try {
              const key = `${V2_HISTORY_PREFIX}${effectiveUid}`;
              const prevRaw = window.localStorage.getItem(key);
              const prevList = prevRaw ? (JSON.parse(prevRaw) as WorkoutLogRecord[]) : [];
              const merged = sortWorkoutLogsDesc(
                [localLog, ...(Array.isArray(prevList) ? prevList : [])],
                ts
              );
              window.localStorage.setItem(key, JSON.stringify(merged));
            } catch {
              // Ignore localStorage failures.
            }
          }
          workoutRepo.clearActiveWorkoutDraft(effectiveUid);
          scheduleRepo.clearLastGeneratedWorkoutLocal(effectiveUid);
          const prs = calculateWorkoutPRs(
            localLog.exercises ?? [],
            historyLogs,
            bodyweightKg,
            catalog
          );
          draftRef.current = null;
          setDraft(null);
          setRecoveredDraftBanner(false);
          setFinishModalOpen(false);
          setCompletionSummary({
            log: localLog,
            prs,
            syncNote: 'Yerel demo olarak kaydedildi.',
          });
          return;
        }

        const res = await workoutRepo.completeWorkoutSession(
          appUid,
          draft,
          {
            programName: meta.programName,
            locationName: meta.locationName,
            rpe: meta.rpe,
            notes: combinedNotes || undefined,
            durationSecs: totalSecs,
            durationMin: Math.max(1, Math.round(totalSecs / 60)),
            nowMs: ts,
          },
          { bodyweightKg }
        );
        scheduleRepo.clearLastGeneratedWorkoutLocal(effectiveUid);

        const prs = calculateWorkoutPRs(
          res.log.exercises ?? [],
          historyLogs,
          bodyweightKg,
          catalog
        );

        setHistoryLogs(res.logs);
        draftRef.current = null;
        setDraft(null);
        setRecoveredDraftBanner(false);
        setFinishModalOpen(false);
        setCompletionSummary({
          log: res.log,
          prs,
          syncNote: res.shadowBlocked
            ? 'Yerelde kaydedildi (Salt-Okunur Doğrulama Modu: bulut yazımı engellendi).'
            : 'Bulut ve yerelde kaydedildi.',
        });
      } catch (err) {
        setFinishError(
          err instanceof Error ? err.message : 'Antrenman tamamlanırken hata oluştu.'
        );
      } finally {
        setSavingFinish(false);
      }
    },
    [
      appUid,
      bodyweightKg,
      catalog,
      draft,
      effectiveUid,
      elapsedSeconds,
      historyLogs,
      isAuthenticated,
      nowMs,
      savingFinish,
      scheduleRepo,
      sessionTelemetryNote,
      workoutRepo,
    ]
  );

  const completionStatus = useMemo(
    () =>
      draft
        ? countWorkoutCompletionStatus(draft.session, draft.setsData)
        : {
            totalSets: 0,
            completedSets: 0,
            unfinishedSets: 0,
            hasCompletedAnySet: false,
            isFullyCompleted: false,
          },
    [draft]
  );

  const pickerCurrentExercise =
    pickerState.mode === 'replace' &&
    pickerState.targetIndex !== null &&
    draft?.session.exercises[pickerState.targetIndex]
      ? (draft.session.exercises[pickerState.targetIndex] as CatalogExercise)
      : null;

  const pickerExistingIds = useMemo(
    () => (draft?.session.exercises ?? []).map((e) => e.id),
    [draft]
  );

  const pickerOtherExercises = useMemo(() => {
    if (!draft) return [];
    const list =
      pickerState.mode === 'replace' && pickerState.targetIndex !== null
        ? draft.session.exercises.filter((_, i) => i !== pickerState.targetIndex)
        : draft.session.exercises;
    return list.map((ex) => ({
      id: ex.id,
      exId: ex.exId,
      name: ex.name,
      category: ex.category || 'general',
      equipment: ex.equipment || 'bodyweight',
      muscle: ex.muscle,
      cue: ex.cue,
      primaryMuscles: ex.primaryMuscles,
      secondaryMuscles: ex.secondaryMuscles,
      metricMode: ex.metricMode,
      isTimeBased: ex.isTimeBased,
      isCardioMinutes: ex.isCardioMinutes,
      isBodyweight: ex.isBodyweight,
      targetSets: ex.targetSets,
      sets: ex.sets,
      targetReps: ex.targetReps,
      reps: ex.reps,
      customRest: ex.customRest ?? undefined,
    }));
  }, [draft, pickerState.mode, pickerState.targetIndex]);

  const renderExerciseCard = (ex: WorkoutExerciseItem, exIdx: number): React.ReactElement => {
    if (!draft) return <React.Fragment key={ex.id} />;
    const sets = draft.setsData[ex.id] ?? [];
    const metricMode = getExerciseMetricMode(ex, catalog);
    const isCardio = metricMode === 'cardio_min';
    const isTime = metricMode === 'time_sec';
    const isBw = isExerciseBodyweight(ex, catalog);
    const unitLabel = getWorkoutMetricUnitLabel(ex, catalog);
    const cleanName = formatCleanPickerExerciseName(ex) || ex.name;
    const exDiagram = catalog.find((item) => item.id === ex.id)?.diagram ?? null;
    const lastPerf = getLastExercisePerformance(ex, historyLogs, catalog);
    const unitFullLabel = isCardio
      ? 'Dakika (dk)'
      : isTime
        ? 'Süre (sn)'
        : 'Tekrar';

    let lastPerfText = '';
    if (lastPerf) {
      if (lastPerf.isCardioMinutes) {
        lastPerfText = `Son: ${lastPerf.reps} dk`;
      } else if (lastPerf.isTimeBased) {
        lastPerfText = `Son: ${lastPerf.reps} sn`;
      } else if (lastPerf.isBodyweight) {
        lastPerfText = `Son: BW x ${lastPerf.reps} tk`;
      } else if (typeof lastPerf.lastWeight === 'number' && lastPerf.lastWeight > 0) {
        lastPerfText = `Son: ${lastPerf.lastWeight} kg x ${lastPerf.reps} tk`;
      } else {
        lastPerfText = `Son: ${lastPerf.reps} tk`;
      }
    }

    return (
      <article
        key={`${ex.id}_${exIdx}`}
        data-testid={`workout-exercise-card-${ex.id}`}
        className="rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] px-4 py-3.5"
      >
        <div className="flex items-center justify-between gap-2 pb-2">
          <div className="flex min-w-0 items-center gap-2">
            {ex.blockLabel ? (
              <span className="shrink-0 text-[11px] font-semibold text-[#A78BFA]">
                {ex.blockLabel}
              </span>
            ) : (
              <span
                aria-hidden="true"
                className="inline-block h-[7px] w-[7px] shrink-0 rounded-full bg-[#8B5CF6]"
              />
            )}
            <h2 className="m-0 truncate whitespace-nowrap text-[14px] font-semibold text-[#F8FAFC]">
              {cleanName}
            </h2>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setPickerState({ open: true, mode: 'replace', targetIndex: exIdx })
              }
              className="inline-flex h-[30px] items-center justify-center rounded-md border border-[rgba(167,139,250,0.18)] bg-[#121024] px-2.5 text-[11px] font-medium whitespace-nowrap text-[#CBD5E1] transition-colors hover:border-[rgba(167,139,250,0.38)] hover:text-[#F8FAFC]"
            >
              Değiştir
            </button>
            <button
              type="button"
              aria-label={`${cleanName} Kaldır`}
              onClick={() => handleRemoveExercise(exIdx)}
              className="inline-flex h-[30px] items-center justify-center rounded-md border border-[rgba(167,139,250,0.18)] bg-[#121024] px-2.5 text-[11px] font-medium whitespace-nowrap text-[#94A3B8] transition-colors hover:text-[#FCA5A5]"
            >
              Kaldır
            </button>
          </div>
        </div>

        <ExerciseMediaFrame diagram={exDiagram} alt={cleanName} variant="preview" />

        <div className="flex items-center justify-between gap-2 pb-2.5 text-[12px] text-[#94A3B8]">
          <span className="truncate whitespace-nowrap">
            {ex.muscle || formatMainMusclesText(ex.primaryMuscles) || 'Genel'}
          </span>
          {lastPerfText ? (
            <span className="shrink-0 whitespace-nowrap text-[#CBD5E1]">
              {lastPerfText}
            </span>
          ) : null}
        </div>

        {/* Set Rows (flat hairline rows) */}
        <div className="flex flex-col border-t border-[rgba(255,255,255,0.06)]">
          {sets.map((st, setIdx) => (
            <div
              key={`${ex.id}_set_${st.setNo}`}
              className="flex items-center justify-between gap-2 border-b border-[rgba(255,255,255,0.06)] py-2.5"
            >
              <span className="w-[24px] shrink-0 text-[12px] font-semibold text-[#94A3B8]">
                {st.setNo}
              </span>

              <div className="flex min-w-0 flex-1 items-center gap-2">
                {isCardio ? null : isBw ? (
                  <span className="inline-flex h-[36px] min-w-[48px] items-center justify-center rounded-lg border border-[rgba(255,255,255,0.06)] bg-[#121024] px-2.5 text-[12px] font-semibold text-[#CBD5E1]">
                    BW
                  </span>
                ) : (
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.5"
                      min="0"
                      aria-label={`Set ${st.setNo} Ağırlık (kg)`}
                      value={st.weight === '' ? '' : String(st.weight)}
                      onChange={(e) =>
                        handleSetWeightChange(ex.id, setIdx, e.target.value)
                      }
                      className="h-[36px] w-[70px] rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#121024] px-2 text-center text-[13px] font-semibold text-[#F8FAFC] focus:border-[#8B5CF6] focus:outline-none"
                    />
                    <span className="text-[11px] font-medium text-[#94A3B8]">kg</span>
                  </div>
                )}

                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    aria-label={`Set ${st.setNo} ${unitFullLabel}`}
                    value={String(st.reps)}
                    onChange={(e) => handleSetRepsChange(ex.id, setIdx, e.target.value)}
                    className="h-[36px] w-[66px] rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#121024] px-2 text-center text-[13px] font-semibold text-[#F8FAFC] focus:border-[#8B5CF6] focus:outline-none"
                  />
                  <span className="text-[11px] font-medium text-[#94A3B8]">
                    {unitLabel}
                  </span>
                </div>
              </div>

              <button
                type="button"
                aria-label={`Set ${st.setNo} Tamamla`}
                aria-pressed={st.completed}
                onClick={() => handleToggleSetCompletion(ex.id, setIdx)}
                className={`inline-flex h-[36px] w-[38px] shrink-0 items-center justify-center rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6] ${
                  st.completed
                    ? 'border-[#8B5CF6] bg-[#6D28D9] text-[#FFFFFF]'
                    : 'border-[rgba(167,139,250,0.18)] bg-[#121024] text-[#94A3B8] hover:border-[rgba(167,139,250,0.38)] hover:text-[#F8FAFC]'
                }`}
              >
                <CheckIcon />
              </button>
            </div>
          ))}
        </div>

        {/* Add / Remove Set Row */}
        <div className="flex items-center justify-between gap-2 pt-2.5">
          <button
            type="button"
            onClick={() =>
              persistDraftUpdate((prev) => addSetToExerciseInDraft(prev, ex.id, catalog))
            }
            className="inline-flex h-[32px] items-center justify-center rounded-md border border-[rgba(167,139,250,0.18)] bg-[#121024] px-3 text-[12px] font-medium whitespace-nowrap text-[#CBD5E1] hover:border-[rgba(167,139,250,0.38)] hover:text-[#F8FAFC]"
          >
            Set Ekle
          </button>
          <button
            type="button"
            disabled={sets.length <= 1}
            onClick={() =>
              persistDraftUpdate((prev) => removeSetFromExerciseInDraft(prev, ex.id))
            }
            className="inline-flex h-[32px] items-center justify-center rounded-md border border-[rgba(167,139,250,0.18)] bg-[#121024] px-3 text-[12px] font-medium whitespace-nowrap text-[#94A3B8] hover:text-[#F8FAFC] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Set Sil
          </button>
        </div>
      </article>
    );
  };

  // 0. Auth loading state (prevents premature guest fallback before session resolves)
  if (isAuthLoading) {
    return (
      <section className="rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] px-4 py-4">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="inline-block h-[7px] w-[7px] shrink-0 rounded-full bg-[#8B5CF6]"
          />
          <span className="text-[13px] font-medium text-[#CBD5E1]">
            Stüdyo hazırlanıyor...
          </span>
        </div>
      </section>
    );
  }

  // 1. Completion Summary View
  if (completionSummary && !draft) {
    return (
      <div className="flex flex-col gap-3">
        <section className="rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] px-4 py-4">
          <div className="flex items-center justify-between gap-2 pb-2.5">
            <div className="flex min-w-0 items-center gap-2">
              <span
                aria-hidden="true"
                className="inline-block h-[7px] w-[7px] shrink-0 rounded-full bg-[#8B5CF6]"
              />
              <h1 className="m-0 truncate whitespace-nowrap text-[14px] font-semibold text-[#F8FAFC]">
                Antrenman Tamamlandı
              </h1>
            </div>
            <span className="shrink-0 text-[12px] font-medium text-[#CBD5E1]">
              {completionSummary.log.durationFormatted || `${completionSummary.log.duration} dk`}
            </span>
          </div>

          <p role="status" className="m-0 border-t border-[rgba(255,255,255,0.06)] py-2.5 text-[13px] text-[#CBD5E1]">
            {completionSummary.syncNote}
          </p>

          <div className="flex flex-col border-t border-[rgba(255,255,255,0.06)]">
            <div className="flex items-center justify-between gap-3 border-b border-[rgba(255,255,255,0.06)] py-2 text-[13px]">
              <span className="text-[#94A3B8]">Program</span>
              <span className="truncate font-medium text-[#F8FAFC]">
                {completionSummary.log.program}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 border-b border-[rgba(255,255,255,0.06)] py-2 text-[13px]">
              <span className="text-[#94A3B8]">Tamamlanan Set</span>
              <span className="font-medium text-[#F8FAFC]">
                {completionSummary.log.totalSetsCompleted ?? 0}
              </span>
            </div>
            {!completionSummary.log.isCardioActivity ? (
              <div className="flex items-center justify-between gap-3 border-b border-[rgba(255,255,255,0.06)] py-2 text-[13px]">
                <span className="text-[#94A3B8]">Toplam Hacim</span>
                <span className="font-medium text-[#F8FAFC]">
                  {Math.round(Number(completionSummary.log.totalVolumeKg) || 0)} kg
                </span>
              </div>
            ) : null}
          </div>

          {completionSummary.prs.length > 0 ? (
            <div className="pt-2.5">
              <div className="pb-1 text-[12px] font-semibold text-[#CBD5E1]">
                Yeni Rekorlar
              </div>
              {completionSummary.prs.map((pr) => (
                <div
                  key={pr.exerciseId}
                  className="flex items-center justify-between gap-2 border-b border-[rgba(255,255,255,0.06)] py-1.5 text-[12px]"
                >
                  <span className="truncate text-[#F8FAFC]">{pr.name}</span>
                  <span className="shrink-0 font-semibold text-[#A78BFA]">
                    {pr.newVal} ({pr.diff})
                  </span>
                </div>
              ))}
            </div>
          ) : null}

          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setCompletionSummary(null)}
              className="inline-flex h-[38px] items-center justify-center rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#121024] px-3 text-[13px] font-medium whitespace-nowrap text-[#F8FAFC] hover:border-[rgba(167,139,250,0.38)]"
            >
              Stüdyoya Dön
            </button>
            <Link
              href="/history"
              className="inline-flex h-[38px] items-center justify-center rounded-lg border-0 bg-[#6D28D9] px-3 text-[13px] font-semibold whitespace-nowrap text-[#FFFFFF] no-underline hover:opacity-90"
            >
              Geçmişi Gör
            </Link>
          </div>
        </section>
      </div>
    );
  }

  // 2. Studio Launchpad (when no active draft or generated workout exists)
  if (!draft) {
    return (
      <div className="flex flex-col gap-3">
        <section className="rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] px-4 py-4">
          <div className="flex items-center justify-between gap-2 pb-3">
            <div className="flex min-w-0 items-center gap-2">
              <span
                aria-hidden="true"
                className="inline-block h-[7px] w-[7px] shrink-0 rounded-full bg-[#8B5CF6]"
              />
              <h1 className="m-0 truncate whitespace-nowrap text-[14px] font-semibold text-[#F8FAFC]">
                Antrenman Stüdyosu
              </h1>
              <InfoModal title="Stüdyo Bilgisi" label="Stüdyo bilgisi">
                <p className="m-0 text-[13px] leading-relaxed text-[#CBD5E1]">
                  Kendi hareketlerinizi seçerek sıfırdan antrenman kurabilir veya
                  Üretici sekmesinden gönderilen programı tek dokunuşla yönetebilirsiniz.
                </p>
              </InfoModal>
            </div>

            <button
              type="button"
              onClick={() => setWatchModalOpen(true)}
              className="inline-flex h-[32px] shrink-0 items-center gap-1.5 rounded-md border border-[rgba(167,139,250,0.18)] bg-[#121024] px-2.5 text-[12px] font-medium whitespace-nowrap text-[#CBD5E1] transition-colors hover:border-[rgba(167,139,250,0.38)] hover:text-[#F8FAFC]"
            >
              <WatchIcon />
              <span>Saat Senkronu</span>
            </button>
          </div>

          <div className="flex flex-col border-t border-[rgba(255,255,255,0.06)]">
            <div className="flex items-center justify-between gap-3 border-b border-[rgba(255,255,255,0.06)] py-2.5 text-[13px]">
              <span className="text-[#94A3B8]">Durum</span>
              <span className="font-medium text-[#F8FAFC]">Hazır</span>
            </div>
            <div className="flex items-center justify-between gap-3 border-b border-[rgba(255,255,255,0.06)] py-2.5 text-[13px]">
              <span className="text-[#94A3B8]">Kayıt Modu</span>
              <span className="font-medium text-[#F8FAFC]">
                {!isAuthenticated
                  ? 'Yerel Demo'
                  : isShadowMode
                    ? 'Yerel Taslak'
                    : 'Canlı Senkron'}
              </span>
            </div>
          </div>

          <div className="mt-3 flex flex-col gap-2.5">
            <label className="flex flex-col gap-1 text-[12px] text-[#94A3B8]">
              <span>Oturum Başlığı</span>
              <input
                type="text"
                value={studioTitleInput}
                onChange={(e) => setStudioTitleInput(e.target.value)}
                maxLength={80}
                className="h-[38px] w-full rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#121024] px-3 text-[13px] text-[#F8FAFC] focus:border-[#8B5CF6] focus:outline-none"
              />
            </label>

            <button
              type="button"
              onClick={() => handleStartStudioSession()}
              className="inline-flex h-[40px] w-full items-center justify-center rounded-lg border-0 bg-[#6D28D9] px-4 text-[13px] font-semibold whitespace-nowrap text-[#FFFFFF] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6]"
            >
              Kendi Programını Kur
            </button>

            {todayScheduledSession ? (
              <button
                type="button"
                onClick={() => handleStartStudioSession(todayScheduledSession)}
                className="inline-flex h-[38px] w-full items-center justify-center rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#121024] px-4 text-[13px] font-medium whitespace-nowrap text-[#F8FAFC] hover:border-[rgba(167,139,250,0.38)]"
              >
                Bugünkü Programı Başlat
              </button>
            ) : null}
          </div>
        </section>

        <WatchSyncModal
          open={watchModalOpen}
          onClose={() => setWatchModalOpen(false)}
          appUid={appUid}
          isAuthenticated={isAuthenticated}
          isShadowMode={isShadowMode}
          tredictToken={tredictToken}
          intervalsToken={intervalsToken}
          sessionTitle={studioTitleInput}
          exercises={todayScheduledSession?.exercises ?? []}
          historyLogs={historyLogs}
          lastWeightsMap={lastWeightsMap}
          workoutRepo={workoutRepo}
          getIdToken={getIdToken}
          nowMs={nowMs}
        />
      </div>
    );
  }

  // 3. Active Workout View
  const activeExercises = draft.session.exercises;
  const focusedEx = activeExercises[draft.focusIndex] ?? activeExercises[0] ?? null;
  const showRestBar =
    draft.restTimer.isRunning || draft.restTimer.isDaylightRestActive;

  return (
    <div className="flex flex-col gap-3">
      {recoveredDraftBanner ? (
        <section
          role="status"
          className="flex items-center justify-between gap-2 rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] px-4 py-2.5"
        >
          <div className="flex min-w-0 items-center gap-2">
            <span
              aria-hidden="true"
              className="inline-block h-[7px] w-[7px] shrink-0 rounded-full bg-[#8B5CF6]"
            />
            <span className="truncate whitespace-nowrap text-[12px] font-medium text-[#CBD5E1]">
              Çevrimdışı taslak kurtarıldı
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={handleClearRecoveredDraft}
              className="inline-flex h-[28px] items-center justify-center rounded-md border border-[rgba(167,139,250,0.18)] bg-[#121024] px-2.5 text-[11px] font-medium whitespace-nowrap text-[#CBD5E1] hover:text-[#F8FAFC]"
            >
              Taslağı Sil
            </button>
            <button
              type="button"
              aria-label="Taslak bildirimini gizle"
              onClick={() => setRecoveredDraftBanner(false)}
              className="inline-flex h-[28px] w-[28px] items-center justify-center rounded-md border-0 bg-transparent text-[13px] text-[#94A3B8] hover:text-[#F8FAFC]"
            >
              ✕
            </button>
          </div>
        </section>
      ) : null}

      {/* Top Session Control Card */}
      <section className="rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] px-4 py-3.5">
        <div className="flex items-center justify-between gap-2 pb-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <span
              aria-hidden="true"
              className="inline-block h-[7px] w-[7px] shrink-0 rounded-full bg-[#8B5CF6]"
            />
            <h1 className="m-0 truncate whitespace-nowrap text-[14px] font-semibold text-[#F8FAFC]">
              {draft.session.title}
            </h1>
            <InfoModal title="Aktif Antrenman" label="Antrenman bilgisi">
              <div className="flex flex-col">
                <div className="flex items-center justify-between gap-4 border-b border-[rgba(255,255,255,0.06)] py-2">
                  <span className="text-[#94A3B8]">Hareket Sayısı</span>
                  <span className="font-medium text-[#F8FAFC]">
                    {activeExercises.length}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4 pt-2">
                  <span className="text-[#94A3B8]">İlerleme</span>
                  <span className="font-medium text-[#F8FAFC]">
                    {completionStatus.completedSets} / {completionStatus.totalSets} Set
                  </span>
                </div>
              </div>
            </InfoModal>
          </div>

          <button
            type="button"
            onClick={() => setWatchModalOpen(true)}
            className="inline-flex h-[32px] shrink-0 items-center gap-1.5 rounded-md border border-[rgba(167,139,250,0.18)] bg-[#121024] px-2.5 text-[12px] font-medium whitespace-nowrap text-[#CBD5E1] transition-colors hover:border-[rgba(167,139,250,0.38)] hover:text-[#F8FAFC]"
          >
            <WatchIcon />
            <span>Saat Senkronu</span>
          </button>
        </div>

        {/* Status & View Mode Strip */}
        <div className="flex items-center justify-between gap-2 border-t border-[rgba(255,255,255,0.06)] py-2.5">
          <div className="flex items-center gap-2 text-[12px]">
            <span className="font-semibold tabular-nums text-[#F8FAFC]">
              {formatSecondsToHMS(elapsedSeconds)}
            </span>
            <button
              type="button"
              onClick={handleTogglePauseSession}
              className="inline-flex h-[28px] items-center justify-center rounded-md border border-[rgba(167,139,250,0.18)] bg-[#121024] px-2 text-[11px] font-medium whitespace-nowrap text-[#CBD5E1]"
            >
              {draft.isPaused ? 'Devam Et' : 'Duraklat'}
            </button>
            <span className="whitespace-nowrap text-[#94A3B8]">
              {completionStatus.completedSets} / {completionStatus.totalSets} Set
            </span>
          </div>

          <div
            role="tablist"
            aria-label="Görünüm Modu"
            className="grid grid-cols-2 gap-1 rounded-lg bg-[#121024] p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={draft.viewMode === 'focus'}
              onClick={() =>
                persistDraftUpdate((prev) => ({ ...prev, viewMode: 'focus' }))
              }
              className={`h-[28px] rounded-md px-2.5 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                draft.viewMode === 'focus'
                  ? 'bg-[#6D28D9] text-[#FFFFFF]'
                  : 'bg-transparent text-[#CBD5E1]'
              }`}
            >
              Odak
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={draft.viewMode === 'list'}
              onClick={() =>
                persistDraftUpdate((prev) => ({ ...prev, viewMode: 'list' }))
              }
              className={`h-[28px] rounded-md px-2.5 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                draft.viewMode === 'list'
                  ? 'bg-[#6D28D9] text-[#FFFFFF]'
                  : 'bg-transparent text-[#CBD5E1]'
              }`}
            >
              Liste
            </button>
          </div>
        </div>

        {/* Action Row */}
        <div className="grid grid-cols-2 gap-2 border-t border-[rgba(255,255,255,0.06)] pt-2.5">
          <button
            type="button"
            onClick={() =>
              setPickerState({ open: true, mode: 'add', targetIndex: null })
            }
            className="inline-flex h-[36px] items-center justify-center rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#121024] px-3 text-[12px] font-medium whitespace-nowrap text-[#F8FAFC] hover:border-[rgba(167,139,250,0.38)]"
          >
            Hareket Ekle
          </button>
          <button
            type="button"
            onClick={() => {
              setFinishError(null);
              setFinishModalOpen(true);
            }}
            className="inline-flex h-[36px] items-center justify-center rounded-lg border-0 bg-[#6D28D9] px-3 text-[12px] font-semibold whitespace-nowrap text-[#FFFFFF] hover:opacity-90"
          >
            Antrenmanı Bitir
          </button>
        </div>

        {sessionTelemetryNote ? (
          <div className="mt-2.5 border-t border-[rgba(255,255,255,0.06)] pt-2 text-[11px] text-[#CBD5E1]">
            Saat Verisi: {sessionTelemetryNote}
          </div>
        ) : null}
      </section>

      {/* Rest Timer Strip */}
      {showRestBar ? (
        <section
          aria-label="Dinlenme Sayacı"
          className="rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] px-4 py-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="inline-block h-[7px] w-[7px] shrink-0 rounded-full bg-[#8B5CF6]"
              />
              <span className="text-[12px] font-semibold text-[#CBD5E1]">
                Dinlenme
              </span>
              <span className="text-[15px] font-bold tabular-nums text-[#F8FAFC]">
                {formatSecondsToHMS(draft.restTimer.remainingSec)}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  persistDraftUpdate((prev) => ({
                    ...prev,
                    restTimer: adjustRestTimer(prev.restTimer, -15),
                  }))
                }
                className="h-[28px] rounded-md border border-[rgba(167,139,250,0.18)] bg-[#121024] px-2 text-[11px] font-medium text-[#CBD5E1]"
              >
                -15 sn
              </button>
              <button
                type="button"
                onClick={() =>
                  persistDraftUpdate((prev) => ({
                    ...prev,
                    restTimer: adjustRestTimer(prev.restTimer, 15),
                  }))
                }
                className="h-[28px] rounded-md border border-[rgba(167,139,250,0.18)] bg-[#121024] px-2 text-[11px] font-medium text-[#CBD5E1]"
              >
                +15 sn
              </button>
              <button
                type="button"
                onClick={() =>
                  persistDraftUpdate((prev) => ({
                    ...prev,
                    restTimer: prev.restTimer.isRunning
                      ? pauseRestTimer(prev.restTimer)
                      : startRestTimer(prev.restTimer),
                  }))
                }
                className="h-[28px] rounded-md border border-[rgba(167,139,250,0.18)] bg-[#121024] px-2 text-[11px] font-medium text-[#F8FAFC]"
              >
                {draft.restTimer.isRunning ? 'Durdur' : 'Sürdür'}
              </button>
              <button
                type="button"
                onClick={() =>
                  persistDraftUpdate((prev) => ({
                    ...prev,
                    restTimer: dismissRestTimer(prev.restTimer),
                  }))
                }
                className="h-[28px] rounded-md border-0 bg-[#6D28D9] px-2.5 text-[11px] font-semibold text-[#FFFFFF]"
              >
                Atla
              </button>
            </div>
          </div>
        </section>
      ) : null}

      {/* Exercise Cards */}
      {activeExercises.length === 0 ? (
        <section className="rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] px-4 py-6 text-center">
          <p className="m-0 pb-3 text-[13px] font-medium text-[#CBD5E1]">
            Henüz hareket eklenmedi
          </p>
          <button
            type="button"
            onClick={() =>
              setPickerState({ open: true, mode: 'add', targetIndex: null })
            }
            className="inline-flex h-[36px] items-center justify-center rounded-lg border-0 bg-[#6D28D9] px-4 text-[13px] font-semibold text-[#FFFFFF] hover:opacity-90"
          >
            İlk Hareketi Ekle
          </button>
        </section>
      ) : draft.viewMode === 'focus' ? (
        <div className="flex flex-col gap-3">
          {activeExercises.length > 1 ? (
            <div
              role="tablist"
              aria-label="Hareket Seçimi"
              className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
            >
              {activeExercises.map((item, idx) => {
                const selected = idx === draft.focusIndex;
                const sets = draft.setsData[item.id] ?? [];
                const done = sets.length > 0 && sets.every((st) => st.completed);
                const shortName = formatCleanPickerExerciseName(item) || item.name;
                return (
                  <button
                    key={`${item.id}_tab_${idx}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() =>
                      persistDraftUpdate((prev) => ({
                        ...prev,
                        focusIndex: idx,
                        focusSetIndex: null,
                      }))
                    }
                    className={`inline-flex h-[30px] max-w-[140px] shrink-0 items-center gap-1.5 rounded-full border px-3 text-[11px] font-medium whitespace-nowrap transition-colors ${
                      selected
                        ? 'border-[#8B5CF6] bg-[#6D28D9] text-[#FFFFFF]'
                        : 'border-[rgba(167,139,250,0.18)] bg-[#121024] text-[#CBD5E1]'
                    }`}
                  >
                    <span>{idx + 1}.</span>
                    <span className="truncate">{shortName}</span>
                    {done ? <CheckIcon /> : null}
                  </button>
                );
              })}
            </div>
          ) : null}

          {focusedEx ? renderExerciseCard(focusedEx, draft.focusIndex) : null}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {activeExercises.map((ex, idx) => renderExerciseCard(ex, idx))}
        </div>
      )}

      <ExercisePickerModal
        open={pickerState.open}
        mode={pickerState.mode}
        currentExercise={pickerCurrentExercise}
        catalog={catalog}
        excludedIds={excludedSet}
        existingWorkoutExerciseIds={pickerExistingIds}
        otherExercisesInWorkout={pickerOtherExercises}
        onSelect={handlePickerSelect}
        onClose={() => setPickerState({ open: false, mode: 'add', targetIndex: null })}
      />

      <WatchSyncModal
        open={watchModalOpen}
        onClose={() => setWatchModalOpen(false)}
        appUid={appUid}
        isAuthenticated={isAuthenticated}
        isShadowMode={isShadowMode}
        tredictToken={tredictToken}
        intervalsToken={intervalsToken}
        sessionTitle={draft.session.title}
        exercises={activeExercises}
        historyLogs={historyLogs}
        lastWeightsMap={lastWeightsMap}
        workoutRepo={workoutRepo}
        getIdToken={getIdToken}
        onApplyWatchTelemetry={(summaryText) => {
          setSessionTelemetryNote(summaryText || 'Saat verisi eklendi');
          setWatchModalOpen(false);
        }}
        nowMs={nowMs}
      />

      <FinishWorkoutModal
        open={finishModalOpen}
        onClose={() => setFinishModalOpen(false)}
        defaultTitle={draft.session.title}
        unfinishedSets={completionStatus.unfinishedSets}
        hasCompletedAnySet={completionStatus.hasCompletedAnySet}
        isAuthenticated={isAuthenticated}
        isShadowMode={isShadowMode}
        saving={savingFinish}
        errorMessage={finishError}
        onConfirm={(meta) => void handleConfirmFinish(meta)}
      />
    </div>
  );
}
