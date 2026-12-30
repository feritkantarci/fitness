import {
  normalizeExerciseTargetSpec,
  resolveDefaultExerciseSetTarget,
  type BiomechExerciseLike,
  type NormalizedTargetSpec,
} from '@/domain/biomechanics/biomechanics-engine';
import {
  getBaseExercises,
  resolveCanonicalExercise,
  type CatalogExercise,
} from '@/domain/catalog/catalog';
import {
  getExerciseMetricMode,
  isExerciseBodyweight,
  isExerciseCardioMinutes,
  isExerciseTimeBased,
  normSearchText,
  type ClassifiableExerciseInput,
  type MetricMode,
} from '@/domain/catalog/unit-classifier';
import {
  buildOpenCardioWorkoutPayload,
  buildTredictStrengthStep,
  classifyGarminExerciseMatch,
  formatWatchWorkoutTitle,
  type ManifestPlannedExercise,
  type OpenCardioType,
  type WatchWorkoutManifest,
} from '@/domain/garmin/garmin-matcher';
import {
  calculateExerciseSetVolume,
  computeSetEpleyE1RM,
  pickBestPairedSet,
  pickSessionTopWorkingSet,
  sortWorkoutLogsDesc,
  toLocalYmdString,
  type WorkoutExerciseRecord,
  type WorkoutLogRecord,
  type WorkoutSetRecord,
} from '@/domain/history/history-engine';

export type WorkoutViewMode = 'focus' | 'list';

export interface InterSetExtraEntry {
  id: string;
  name: string;
  equipment?: string;
  category?: string;
  muscle?: string;
  metricType: 'time' | 'reps';
  value: number;
  completed: boolean;
  completedAt?: number | null;
}

export interface WorkoutSetEntry {
  setNo: number;
  weight: number | '';
  reps: number;
  completed: boolean;
  completedAt: number | null;
  interSet?: InterSetExtraEntry | null;
}

export interface WorkoutExerciseItem {
  id: string;
  exId?: string;
  name: string;
  equipment?: string;
  category?: string;
  muscle?: string;
  cue?: string;
  primaryMuscles?: string[];
  secondaryMuscles?: string[];
  metricMode?: MetricMode;
  isBodyweight?: boolean;
  isTimeBased?: boolean;
  isCardioMinutes?: boolean;
  trackingType?: string;
  metricUnit?: string;
  targetSets?: number;
  sets?: number;
  targetReps?: string | number;
  reps?: string | number;
  targetDurationMin?: number;
  targetMinutes?: number;
  targetDurationSec?: number;
  defaultVal?: number;
  customRest?: number | null;
  roundRest?: number | null;
  interRest?: number | null;
  transitionRest?: number | null;
  blockType?: string;
  blockLabel?: string;
  blockHeader?: string | null;
  supersetGroupId?: string;
  supersetRole?: 1 | 2;
  supersetPartnerIdx?: number;
  supersetPartnerName?: string;
  fitCategory?: string;
  fitName?: string;
  fitNote?: string;
  garminMatchType?: string;
  weight?: number;
  targetWeight?: number;
}

export interface WorkoutScheme {
  sets?: number;
  reps?: string | number;
  rest?: number;
  straightRest?: number;
  supersetRest?: number;
}

export interface ActiveWorkoutSession {
  id: string;
  title: string;
  source?: 'generated' | 'calendar' | 'studio' | 'quick';
  style?: string;
  scheme?: WorkoutScheme;
  exercises: WorkoutExerciseItem[];
  estimatedDurationMin?: number;
  duration?: number;
  isHighIntensityOverload?: boolean;
  scheduledDateStr?: string;
  scheduledDayIdx?: number | null;
  manualOrderLocked?: boolean;
}

export interface RestTimerState {
  remainingSec: number;
  initialSec: number;
  isRunning: boolean;
  isDaylightRestActive: boolean;
}

export interface ActiveWorkoutDraftState {
  session: ActiveWorkoutSession;
  startTime: number;
  isPaused: boolean;
  pausedAt: number | null;
  totalPausedMs: number;
  setsData: Record<string, WorkoutSetEntry[]>;
  viewMode: WorkoutViewMode;
  focusIndex: number;
  focusSetIndex: number | null;
  restTimer: RestTimerState;
}

export interface SupersetPairInfo {
  firstEx: WorkoutExerciseItem;
  secondEx: WorkoutExerciseItem;
  firstIdx: number;
  secondIdx: number;
  groupId: string;
  roundRest: number;
  interRest?: number | null;
}

export interface LastExercisePerformance {
  weight: number | '';
  lastWeight: number | '';
  reps: number;
  topSet: WorkoutSetRecord | null;
  bestPairedSet: WorkoutSetRecord | null;
  metricMode: MetricMode;
  isCardioMinutes: boolean;
  isTimeBased: boolean;
  isBodyweight: boolean;
  dateFormatted: string;
}

export interface WorkoutPRSummary {
  exerciseId: string;
  name: string;
  metricType: 'weight' | 'reps' | 'time';
  newVal: string;
  oldVal: string;
  diff: string;
  bestSet: WorkoutSetRecord;
}

export interface WorkoutCompletionStatus {
  totalSets: number;
  completedSets: number;
  unfinishedSets: number;
  hasCompletedAnySet: boolean;
  isFullyCompleted: boolean;
}

export interface FinalizeWorkoutMeta {
  programName?: string;
  durationMin?: number;
  durationSecs?: number;
  locationType?: string;
  locationName?: string;
  rpe?: string;
  notes?: string;
  nowMs?: number;
  logId?: string;
  allowEmpty?: boolean;
}

export interface WatchPushManifestBundle {
  manifest: WatchWorkoutManifest;
  planPayload: {
    llmDescription: string;
    plan: {
      title: string;
      description: string;
      categories: string[];
      targetgroups: string[];
      zonetypes: string[];
      language: string;
    };
    planTrainings: Array<{
      day: number;
      calendarDate: string;
      structuredWorkout: Record<string, unknown>;
    }>;
  };
  intervalsEvents: Array<Record<string, unknown>>;
}

const DEFAULT_REST_SEC = 45;
const DEFAULT_BODYWEIGHT_KG = 75;

function parseFiniteNonNegNumber(raw: unknown): number {
  if (raw === '' || raw === null || raw === undefined) return 0;
  const n = typeof raw === 'number' ? raw : Number.parseFloat(String(raw));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function parseFiniteNonNegInt(raw: unknown): number {
  if (raw === '' || raw === null || raw === undefined) return 0;
  const n = typeof raw === 'number' ? Math.trunc(raw) : Number.parseInt(String(raw), 10);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function parseSingleRepCount(rawReps: unknown, fallback = 10): number {
  const s = String(rawReps ?? '').trim();
  const rangeMatch = s.match(/(\d+)\s*[-–]\s*(\d+)/);
  if (rangeMatch?.[1] && rangeMatch[2]) {
    const a = Number.parseInt(rangeMatch[1], 10);
    const b = Number.parseInt(rangeMatch[2], 10);
    if (a > 0 && b > 0) return Math.round((a + b) / 2);
  }
  const firstMatch = s.match(/\d+/);
  if (firstMatch?.[0]) {
    const val = Number.parseInt(firstMatch[0], 10);
    if (val > 0 && val <= 600) return val;
  }
  return fallback;
}

function resolveCanonicalWorkoutExercise(
  rawEx: ClassifiableExerciseInput | string | null | undefined,
  catalog: readonly CatalogExercise[]
): WorkoutExerciseItem | null {
  if (!rawEx) return null;
  const found = resolveCanonicalExercise(rawEx);
  if (typeof rawEx === 'string') {
    const catMatch =
      found ??
      catalog.find(
        (c) => c.id === rawEx || normSearchText(c.name) === normSearchText(rawEx)
      );
    if (catMatch) return { ...(catMatch as unknown as WorkoutExerciseItem) };
    return { id: rawEx, name: rawEx, equipment: 'bodyweight' };
  }
  const byId = rawEx.id ? catalog.find((c) => c.id === rawEx.id) : undefined;
  const base = byId ?? found;
  if (!base) return { ...(rawEx as WorkoutExerciseItem) };
  return {
    ...(base as unknown as WorkoutExerciseItem),
    ...(rawEx as WorkoutExerciseItem),
    id: rawEx.id || base.id,
    name: rawEx.name || base.name,
    equipment: rawEx.equipment || base.equipment,
    category: rawEx.category || base.category,
  };
}

export function getWorkoutMetricUnitLabel(
  ex: ClassifiableExerciseInput | string | null | undefined,
  catalog: readonly CatalogExercise[] = getBaseExercises()
): 'dk' | 'sn' | 'tk' {
  const mode = getExerciseMetricMode(ex, catalog);
  if (mode === 'cardio_min') return 'dk';
  if (mode === 'time_sec') return 'sn';
  return 'tk';
}

export function resolveDefaultWorkoutSetTarget(
  ex: WorkoutExerciseItem | BiomechExerciseLike | null | undefined,
  fallbackRepsSpec = '',
  catalog: readonly CatalogExercise[] = getBaseExercises()
): number {
  return resolveDefaultExerciseSetTarget(ex as BiomechExerciseLike | null | undefined, fallbackRepsSpec, catalog);
}

export function normalizeWorkoutExerciseTargetSpec(
  ex: WorkoutExerciseItem | BiomechExerciseLike | null | undefined,
  fallbackSets = 3,
  fallbackReps = '8-12',
  catalog: readonly CatalogExercise[] = getBaseExercises()
): NormalizedTargetSpec {
  return normalizeExerciseTargetSpec(ex as BiomechExerciseLike | null | undefined, fallbackSets, fallbackReps, catalog);
}

export function formatWorkoutSetTargetDisplay(
  ex: ClassifiableExerciseInput | string | null | undefined,
  value: unknown,
  catalog: readonly CatalogExercise[] = getBaseExercises()
): string {
  const mode = getExerciseMetricMode(ex, catalog);
  const num = parseFiniteNonNegInt(value);
  if (mode === 'cardio_min') {
    return `${num > 0 ? num : 20} dk`;
  }
  if (mode === 'time_sec') {
    return `${num > 0 ? num : 30} sn`;
  }
  return num > 0 ? `${num} tk` : '- tk';
}

export function formatSecondsToHMS(totalSecs: number): string {
  const safe = Math.max(0, Math.floor(Number(totalSecs) || 0));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getLastExercisePerformance(
  exIdOrName: ClassifiableExerciseInput | string | null | undefined,
  historyLogs: readonly WorkoutLogRecord[] = [],
  catalog: readonly CatalogExercise[] = getBaseExercises()
): LastExercisePerformance | null {
  if (!exIdOrName || !Array.isArray(historyLogs) || historyLogs.length === 0) {
    return null;
  }

  const reqObj = resolveCanonicalWorkoutExercise(exIdOrName, catalog);
  const reqId = typeof exIdOrName === 'string' ? exIdOrName : exIdOrName.id || exIdOrName.exId || '';
  const reqName = typeof exIdOrName === 'string' ? exIdOrName : exIdOrName.name || '';
  const reqNormId = normSearchText(reqObj?.id || reqId);
  const reqNormName = normSearchText(reqObj?.name || reqName);

  const sorted = sortWorkoutLogsDesc(historyLogs);
  for (const log of sorted) {
    if (!log || log.deleted) continue;
    const exList: WorkoutExerciseRecord[] = Array.isArray(log.detailedExercises)
      ? log.detailedExercises
      : Array.isArray(log.exercises)
        ? log.exercises
        : [];
    if (exList.length === 0) continue;

    const found = exList.find((e: WorkoutExerciseRecord) => {
      if (!e) return false;
      const eIdNorm = normSearchText(e.id || e.exId);
      const eNameNorm = normSearchText(e.name);
      const matches =
        (reqNormId && eIdNorm === reqNormId) ||
        (reqNormName && eNameNorm === reqNormName);
      if (!matches) return false;

      if (Array.isArray(e.sets)) {
        return e.sets.some(
          (s: WorkoutSetRecord) =>
            s &&
            (s.completed === true ||
              (s.completed !== false && parseFiniteNonNegNumber(s.weight) > 0))
        );
      }
      return (e.completedSetsCount || e.completedCount || 0) > 0;
    });

    if (!found || !Array.isArray(found.sets)) continue;

    const completedSets = found.sets.filter(
      (s: WorkoutSetRecord) =>
        s &&
        (s.completed === true ||
          (s.completed !== false && parseFiniteNonNegNumber(s.weight) > 0))
    );
    if (completedSets.length === 0) continue;

    const mergedEx = resolveCanonicalWorkoutExercise(
      { ...(reqObj ?? {}), ...found },
      catalog
    ) ?? { id: reqId || 'ex', name: reqName || 'Egzersiz' };

    const mode = getExerciseMetricMode(mergedEx, catalog);
    const isTime = mode === 'time_sec';
    const isCardio = mode === 'cardio_min';
    const isBw = isExerciseBodyweight(mergedEx, catalog);

    const topWorkingSet = pickSessionTopWorkingSet(mergedEx, completedSets, catalog);
    const bestPairedSet =
      pickBestPairedSet(mergedEx, completedSets, DEFAULT_BODYWEIGHT_KG, catalog) ??
      topWorkingSet;

    const topW = topWorkingSet ? parseFiniteNonNegNumber(topWorkingSet.weight) : 0;
    const rememberedWeight: number | '' = !isCardio && topW > 0 ? topW : '';
    const defaultMetric = isCardio ? 20 : isTime ? 30 : 10;
    const topReps = topWorkingSet ? parseFiniteNonNegInt(topWorkingSet.reps) : 0;
    const bestReps = bestPairedSet ? parseFiniteNonNegInt(bestPairedSet.reps) : 0;
    const chosenReps = topReps > 0 ? topReps : bestReps > 0 ? bestReps : defaultMetric;

    return {
      weight: isCardio ? '' : rememberedWeight !== '' ? rememberedWeight : isBw ? 0 : '',
      lastWeight: rememberedWeight,
      reps: chosenReps,
      topSet: topWorkingSet,
      bestPairedSet,
      metricMode: mode,
      isCardioMinutes: isCardio,
      isTimeBased: isTime,
      isBodyweight: isBw,
      dateFormatted: log.dateFormatted || log.date || 'Önceki seans',
    };
  }

  return null;
}

export function getSmartRememberedWeight(
  ex: ClassifiableExerciseInput | string | null | undefined,
  historyLogs: readonly WorkoutLogRecord[] = [],
  lastWeightsMap: Readonly<Record<string, number>> = {},
  catalog: readonly CatalogExercise[] = getBaseExercises()
): number | '' {
  if (!ex) return '';
  const canonical = resolveCanonicalWorkoutExercise(ex, catalog);
  if (!canonical) return '';

  const mode = getExerciseMetricMode(canonical, catalog);
  if (mode === 'cardio_min') return '';

  const perf = getLastExercisePerformance(canonical, historyLogs, catalog);
  if (perf) {
    if (typeof perf.lastWeight === 'number' && perf.lastWeight > 0) {
      return perf.lastWeight;
    }
    // Pure bodyweight ghost-kg blocker: never fall through to stale cache if latest session had 0 added kg.
    if (perf.isBodyweight) {
      return '';
    }
  }

  // Even without history, a pure bodyweight exercise must not pull ghost kg unless explicitly > 0.
  // If a stale ghost map has a value for pure bodyweight exercises when history exists, perf.isBodyweight above blocks it.
  // When no history exists for pure bodyweight, return '' so pure bodyweight initializes at BW (0 added kg).
  if (isExerciseBodyweight(canonical, catalog)) {
    return '';
  }

  if (lastWeightsMap && typeof lastWeightsMap === 'object') {
    if (canonical.id && Number(lastWeightsMap[canonical.id]) > 0) {
      return Number(lastWeightsMap[canonical.id]);
    }
    if (canonical.name) {
      const lowerName = canonical.name.trim().toLowerCase();
      if (Number(lastWeightsMap[lowerName]) > 0) {
        return Number(lastWeightsMap[lowerName]);
      }
    }
  }

  return '';
}

export function rememberExerciseWeightInMap(
  currentMap: Readonly<Record<string, number>>,
  ex: ClassifiableExerciseInput | string | null | undefined,
  weightVal: unknown,
  catalog: readonly CatalogExercise[] = getBaseExercises()
): Record<string, number> {
  const next = { ...(currentMap || {}) };
  if (!ex) return next;
  const canonical = resolveCanonicalWorkoutExercise(ex, catalog);
  if (!canonical || isExerciseCardioMinutes(canonical, catalog)) return next;

  const parsed = parseFiniteNonNegNumber(weightVal);
  if (parsed <= 0) return next;

  if (canonical.id) next[canonical.id] = parsed;
  if (canonical.name) next[canonical.name.trim().toLowerCase()] = parsed;
  return next;
}

export function getSupersetPairInfo(
  exercises: readonly WorkoutExerciseItem[],
  exIndex: number
): SupersetPairInfo | null {
  if (!Array.isArray(exercises) || exIndex < 0 || exIndex >= exercises.length) return null;
  const ex = exercises[exIndex];
  if (!ex || ex.blockType !== 'superset') return null;

  let firstIdx =
    ex.supersetRole === 1
      ? exIndex
      : ex.supersetRole === 2 && typeof ex.supersetPartnerIdx === 'number'
        ? ex.supersetPartnerIdx
        : -1;

  if (!Number.isInteger(firstIdx) || firstIdx < 0 || firstIdx >= exercises.length) {
    firstIdx = ex.blockLabel && /1$/.test(ex.blockLabel) ? exIndex : exIndex - 1;
  }

  const firstEx = exercises[firstIdx];
  const secondEx = exercises[firstIdx + 1];
  if (
    !firstEx ||
    !secondEx ||
    firstEx.blockType !== 'superset' ||
    secondEx.blockType !== 'superset'
  ) {
    return null;
  }
  if (
    firstEx.supersetGroupId &&
    secondEx.supersetGroupId &&
    firstEx.supersetGroupId !== secondEx.supersetGroupId
  ) {
    return null;
  }

  return {
    firstEx,
    secondEx,
    firstIdx,
    secondIdx: firstIdx + 1,
    groupId: firstEx.supersetGroupId || (firstEx.blockLabel || 'A1').slice(0, -1),
    roundRest: Number(secondEx.roundRest ?? secondEx.customRest ?? 60) || 60,
    interRest: firstEx.interRest ?? firstEx.customRest ?? null,
  };
}

export function findNextIncompleteExerciseIndex(
  exercises: readonly WorkoutExerciseItem[],
  setsData: Readonly<Record<string, readonly WorkoutSetEntry[]>>,
  startIdx = 0
): number {
  if (!Array.isArray(exercises) || exercises.length === 0) return -1;
  const hasIncomplete = (exItem: WorkoutExerciseItem | undefined): boolean => {
    if (!exItem || !exItem.id) return false;
    const exSets = setsData[exItem.id] || [];
    return exSets.some((st) => st && !st.completed);
  };
  const safeStart = Math.max(0, startIdx);
  for (let i = safeStart; i < exercises.length; i++) {
    if (hasIncomplete(exercises[i])) return i;
  }
  for (let i = 0; i < Math.min(safeStart, exercises.length); i++) {
    if (hasIncomplete(exercises[i])) return i;
  }
  return -1;
}

export function advanceFocusAfterRest(
  session: ActiveWorkoutSession | null | undefined,
  setsData: Readonly<Record<string, readonly WorkoutSetEntry[]>>,
  activeFocusExIndex: number,
  activeFocusSetIndex: number | null
): { focusIndex: number; focusSetIndex: number | null } {
  if (!session || !Array.isArray(session.exercises) || session.exercises.length === 0) {
    return { focusIndex: activeFocusExIndex, focusSetIndex: activeFocusSetIndex };
  }
  const exercises = session.exercises;
  const curEx = exercises[activeFocusExIndex];
  if (!curEx) {
    return { focusIndex: activeFocusExIndex, focusSetIndex: activeFocusSetIndex };
  }

  const pair = getSupersetPairInfo(exercises, activeFocusExIndex);
  if (pair && curEx.supersetRole === 1) {
    return { focusIndex: pair.secondIdx, focusSetIndex: null };
  }

  if (pair && curEx.supersetRole === 2) {
    const firstSets = setsData[pair.firstEx.id] || [];
    const nextFirstIdx = firstSets.findIndex((st) => !st.completed);
    if (nextFirstIdx !== -1) {
      return { focusIndex: pair.firstIdx, focusSetIndex: nextFirstIdx };
    }
    const secondSets = setsData[pair.secondEx.id] || [];
    const nextSecondIdx = secondSets.findIndex((st) => !st.completed);
    if (nextSecondIdx !== -1) {
      return { focusIndex: pair.secondIdx, focusSetIndex: nextSecondIdx };
    }
    const nextAfterPair = findNextIncompleteExerciseIndex(
      exercises,
      setsData,
      pair.secondIdx + 1
    );
    return {
      focusIndex: nextAfterPair !== -1 ? nextAfterPair : activeFocusExIndex,
      focusSetIndex: null,
    };
  }

  const curSets = setsData[curEx.id] || [];
  const hasMoreSetsInCur = curSets.some((st) => !st.completed);
  if (!hasMoreSetsInCur) {
    const nextIdx = findNextIncompleteExerciseIndex(
      exercises,
      setsData,
      activeFocusExIndex + 1
    );
    if (nextIdx !== -1) {
      return { focusIndex: nextIdx, focusSetIndex: null };
    }
  }

  return { focusIndex: activeFocusExIndex, focusSetIndex: null };
}

export function createRestTimerState(initialSec = DEFAULT_REST_SEC): RestTimerState {
  const safe = Math.max(0, Math.round(Number(initialSec) || 0));
  return {
    remainingSec: safe,
    initialSec: safe,
    isRunning: false,
    isDaylightRestActive: false,
  };
}

export function startRestTimer(
  state: RestTimerState,
  overrideSec?: number
): RestTimerState {
  const nextSec =
    overrideSec !== undefined
      ? Math.max(0, Math.round(Number(overrideSec) || 0))
      : Math.max(0, Math.round(state.remainingSec));
  const nextInitial =
    overrideSec !== undefined ? nextSec : state.initialSec || nextSec;
  return {
    remainingSec: nextSec,
    initialSec: nextInitial,
    isRunning: nextSec > 0,
    isDaylightRestActive: nextSec > 0,
  };
}

export function pauseRestTimer(state: RestTimerState): RestTimerState {
  return {
    ...state,
    isRunning: false,
  };
}

export function adjustRestTimer(
  state: RestTimerState,
  deltaSec: number
): RestTimerState {
  const nextSec = Math.max(0, Math.round(state.remainingSec + deltaSec));
  return {
    ...state,
    remainingSec: nextSec,
    isRunning: nextSec > 0 ? true : false,
    isDaylightRestActive: nextSec > 0 ? state.isDaylightRestActive || true : false,
  };
}

export function tickRestTimer(state: RestTimerState): {
  state: RestTimerState;
  finished: boolean;
} {
  if (!state.isRunning) {
    return { state, finished: false };
  }
  if (state.remainingSec > 1) {
    return {
      state: { ...state, remainingSec: state.remainingSec - 1 },
      finished: false,
    };
  }
  return {
    state: {
      ...state,
      remainingSec: 0,
      isRunning: false,
      isDaylightRestActive: false,
    },
    finished: true,
  };
}

export function dismissRestTimer(state: RestTimerState): RestTimerState {
  return {
    ...state,
    remainingSec: 0,
    isRunning: false,
    isDaylightRestActive: false,
  };
}

export interface InitializeWorkoutOptions {
  historyLogs?: readonly WorkoutLogRecord[];
  lastWeightsMap?: Readonly<Record<string, number>>;
  nowMs?: number;
  catalog?: readonly CatalogExercise[];
}

export function initializeActiveWorkoutSession(
  rawSession: ActiveWorkoutSession,
  options: InitializeWorkoutOptions = {}
): ActiveWorkoutDraftState {
  const catalog = options.catalog ?? getBaseExercises();
  const historyLogs = options.historyLogs ?? [];
  const lastWeightsMap = options.lastWeightsMap ?? {};
  const nowMs = options.nowMs ?? Date.now();

  const scheme: WorkoutScheme = {
    sets: rawSession.scheme?.sets ?? 3,
    reps: rawSession.scheme?.reps ?? '8-12',
    rest: rawSession.scheme?.rest ?? DEFAULT_REST_SEC,
    ...(rawSession.scheme?.straightRest !== undefined
      ? { straightRest: rawSession.scheme.straightRest }
      : {}),
    ...(rawSession.scheme?.supersetRest !== undefined
      ? { supersetRest: rawSession.scheme.supersetRest }
      : {}),
  };

  const normalizedExercises: WorkoutExerciseItem[] = (rawSession.exercises ?? [])
    .filter(Boolean)
    .map((rawEx) => {
      const merged =
        resolveCanonicalWorkoutExercise(rawEx, catalog) ?? ({ ...rawEx } as WorkoutExerciseItem);
      const norm = normalizeExerciseTargetSpec(
        merged as BiomechExerciseLike,
        Number(merged.targetSets ?? merged.sets ?? scheme.sets ?? 3),
        String(merged.targetReps ?? merged.reps ?? scheme.reps ?? '8-12'),
        catalog
      );
      return {
        ...merged,
        targetSets: norm.sets,
        sets: norm.sets,
        targetReps: norm.reps,
        metricMode: norm.metricMode,
        isCardioMinutes: norm.isCardioMinutes,
        isTimeBased: norm.isTimeBased,
        isBodyweight: norm.isBodyweight,
      };
    });

  const setsData: Record<string, WorkoutSetEntry[]> = {};
  for (const ex of normalizedExercises) {
    if (!ex.id) continue;
    const isCardio = isExerciseCardioMinutes(ex, catalog);
    const isBw = isExerciseBodyweight(ex, catalog);
    const numSets = isCardio ? 1 : Math.max(1, Number(ex.targetSets ?? scheme.sets ?? 3));
    const repsSpec = String(ex.targetReps ?? scheme.reps ?? '8-12');
    const defaultReps = resolveDefaultExerciseSetTarget(ex as BiomechExerciseLike, repsSpec, catalog);
    const rememberedW = isCardio
      ? ''
      : getSmartRememberedWeight(ex, historyLogs, lastWeightsMap, catalog);
    const defaultWeight: number | '' =
      rememberedW !== '' ? rememberedW : isBw && !isCardio ? 0 : '';

    setsData[ex.id] = Array.from({ length: numSets }, (_, idx) => ({
      setNo: idx + 1,
      weight: defaultWeight,
      reps: defaultReps,
      completed: false,
      completedAt: null,
    }));
  }

  return {
    session: {
      ...rawSession,
      scheme,
      exercises: normalizedExercises,
    },
    startTime: nowMs,
    isPaused: false,
    pausedAt: null,
    totalPausedMs: 0,
    setsData,
    viewMode: 'focus',
    focusIndex: 0,
    focusSetIndex: null,
    restTimer: createRestTimerState(Number(scheme.rest ?? DEFAULT_REST_SEC)),
  };
}

export function completeWorkoutSet(
  draft: ActiveWorkoutDraftState,
  exId: string,
  setIdx: number,
  override?: { weight?: number | ''; reps?: number },
  nowMs = Date.now(),
  catalog: readonly CatalogExercise[] = getBaseExercises()
): ActiveWorkoutDraftState {
  const existingSets = draft.setsData[exId];
  if (!existingSets || !existingSets[setIdx]) return draft;

  const curExIdx = draft.session.exercises.findIndex((e) => e.id === exId);
  const curEx = curExIdx >= 0 ? draft.session.exercises[curExIdx] : undefined;
  const isCardio = curEx ? isExerciseCardioMinutes(curEx, catalog) : false;

  const prevSet = setIdx > 0 ? existingSets[setIdx - 1] : undefined;
  const target = existingSets[setIdx]!;

  let nextWeight: number | '' =
    override?.weight !== undefined ? override.weight : target.weight;
  if (isCardio) {
    nextWeight = '';
  } else if (nextWeight === '' || nextWeight === null || nextWeight === undefined) {
    nextWeight =
      prevSet && prevSet.weight !== '' && prevSet.weight !== null && prevSet.weight !== undefined
        ? prevSet.weight
        : 0;
  }

  let nextReps = override?.reps !== undefined ? override.reps : target.reps;
  if (!nextReps || nextReps <= 0) {
    nextReps = prevSet && prevSet.reps > 0 ? prevSet.reps : isCardio ? 20 : 10;
  }

  const nextSets: WorkoutSetEntry[] = existingSets.map((st, idx) => {
    if (idx === setIdx) {
      return {
        ...st,
        weight: nextWeight,
        reps: nextReps,
        completed: true,
        completedAt: nowMs,
      };
    }
    if (
      idx > setIdx &&
      !st.completed &&
      !isCardio &&
      nextWeight !== '' &&
      !Number.isNaN(Number(nextWeight))
    ) {
      return {
        ...st,
        weight: nextWeight,
      };
    }
    return st;
  });

  const pair = curExIdx >= 0 ? getSupersetPairInfo(draft.session.exercises, curExIdx) : null;
  let restSecs = Number(
    curEx?.customRest ?? draft.session.scheme?.rest ?? DEFAULT_REST_SEC
  );
  if (pair && curEx?.supersetRole === 1) {
    restSecs = Number(pair.interRest ?? curEx.customRest ?? 15);
  } else if (pair && curEx?.supersetRole === 2) {
    restSecs = Number(pair.roundRest ?? curEx.roundRest ?? curEx.customRest ?? 60);
  }

  return {
    ...draft,
    setsData: {
      ...draft.setsData,
      [exId]: nextSets,
    },
    focusSetIndex: null,
    restTimer:
      restSecs > 0
        ? startRestTimer(draft.restTimer, restSecs)
        : dismissRestTimer(draft.restTimer),
  };
}

export function toggleWorkoutSetCompleted(
  draft: ActiveWorkoutDraftState,
  exId: string,
  setIdx: number,
  nowMs = Date.now()
): ActiveWorkoutDraftState {
  const existingSets = draft.setsData[exId];
  if (!existingSets || !existingSets[setIdx]) return draft;

  const target = existingSets[setIdx]!;
  const nextCompleted = !target.completed;
  const nextSets = existingSets.map((st, idx) =>
    idx === setIdx
      ? {
          ...st,
          completed: nextCompleted,
          completedAt: nextCompleted ? nowMs : null,
        }
      : st
  );

  return {
    ...draft,
    setsData: {
      ...draft.setsData,
      [exId]: nextSets,
    },
    restTimer: {
      ...draft.restTimer,
      isDaylightRestActive: false,
    },
  };
}

export function addSetToExerciseInDraft(
  draft: ActiveWorkoutDraftState,
  exId: string,
  catalog: readonly CatalogExercise[] = getBaseExercises()
): ActiveWorkoutDraftState {
  const existingSets = draft.setsData[exId] ?? [];
  const ex =
    draft.session.exercises.find((e) => e.id === exId) ??
    resolveCanonicalWorkoutExercise(exId, catalog);
  const isCardio = ex ? isExerciseCardioMinutes(ex, catalog) : false;
  const isTime = ex ? isExerciseTimeBased(ex, catalog) : false;
  const isBw = ex ? isExerciseBodyweight(ex, catalog) : false;

  const last = existingSets[existingSets.length - 1];
  const lastWeight: number | '' = last ? last.weight : isCardio ? '' : isBw ? 0 : '';
  const lastReps = last ? last.reps : isCardio ? 20 : isTime ? 30 : 10;

  return {
    ...draft,
    setsData: {
      ...draft.setsData,
      [exId]: [
        ...existingSets,
        {
          setNo: existingSets.length + 1,
          weight: lastWeight,
          reps: lastReps,
          completed: false,
          completedAt: null,
        },
      ],
    },
  };
}

export function removeSetFromExerciseInDraft(
  draft: ActiveWorkoutDraftState,
  exId: string
): ActiveWorkoutDraftState {
  const existingSets = draft.setsData[exId] ?? [];
  if (existingSets.length <= 1) return draft;
  const nextSets = existingSets.slice(0, -1);
  return {
    ...draft,
    setsData: {
      ...draft.setsData,
      [exId]: nextSets,
    },
    focusSetIndex:
      draft.focusSetIndex !== null && draft.focusSetIndex >= nextSets.length
        ? nextSets.length - 1
        : draft.focusSetIndex,
  };
}

export function countWorkoutCompletionStatus(
  session: ActiveWorkoutSession | null | undefined,
  setsData: Readonly<Record<string, readonly WorkoutSetEntry[]>>
): WorkoutCompletionStatus {
  if (!session || !Array.isArray(session.exercises)) {
    return {
      totalSets: 0,
      completedSets: 0,
      unfinishedSets: 0,
      hasCompletedAnySet: false,
      isFullyCompleted: false,
    };
  }

  let totalSets = 0;
  let completedSets = 0;
  for (const ex of session.exercises) {
    const sets = setsData[ex.id] || [];
    totalSets += sets.length;
    completedSets += sets.filter((s) => Boolean(s?.completed)).length;
  }

  const unfinishedSets = Math.max(0, totalSets - completedSets);
  return {
    totalSets,
    completedSets,
    unfinishedSets,
    hasCompletedAnySet: completedSets > 0,
    isFullyCompleted: totalSets > 0 && unfinishedSets === 0,
  };
}

export function calculateWorkoutPRs(
  exerciseSummaries: readonly WorkoutExerciseRecord[],
  historyLogs: readonly WorkoutLogRecord[] = [],
  bodyweightKg = DEFAULT_BODYWEIGHT_KG,
  catalog: readonly CatalogExercise[] = getBaseExercises()
): WorkoutPRSummary[] {
  const prs: WorkoutPRSummary[] = [];

  for (const ex of exerciseSummaries) {
    if (!ex) continue;
    const rawSets = Array.isArray(ex.sets) ? ex.sets : [];
    const completedSets = rawSets.filter((s) => Boolean(s?.completed));
    if (completedSets.length === 0) continue;

    const canonical = resolveCanonicalWorkoutExercise(ex as ClassifiableExerciseInput, catalog) ?? {
      id: ex.id || ex.exId || '',
      name: ex.name || '',
    };
    const mode = getExerciseMetricMode(canonical, catalog);
    if (mode === 'cardio_min') continue;

    const isTime = mode === 'time_sec';
    const isBw = isExerciseBodyweight(canonical, catalog);
    const currentBest = pickBestPairedSet(canonical, completedSets, bodyweightKg, catalog);
    if (!currentBest) continue;

    const reqIdNorm = normSearchText(canonical.id);
    const reqNameNorm = normSearchText(canonical.name);

    const prevCompletedSets: WorkoutSetRecord[] = [];
    for (const log of historyLogs) {
      if (!log || log.deleted) continue;
      const list = Array.isArray(log.detailedExercises)
        ? log.detailedExercises
        : Array.isArray(log.exercises)
          ? log.exercises
          : [];
      const prevEx = list.find(
        (e) =>
          (reqIdNorm && normSearchText(e.id || e.exId) === reqIdNorm) ||
          (reqNameNorm && normSearchText(e.name) === reqNameNorm)
      );
      if (prevEx && Array.isArray(prevEx.sets)) {
        for (const st of prevEx.sets) {
          if (st && st.completed !== false) {
            prevCompletedSets.push(st);
          }
        }
      }
    }

    if (prevCompletedSets.length === 0) continue;
    const prevBest = pickBestPairedSet(canonical, prevCompletedSets, bodyweightKg, catalog);
    if (!prevBest) continue;

    if (isTime && !isBw) {
      const curSecs = Math.max(
        parseFiniteNonNegInt(currentBest.reps),
        ...completedSets.map((s) => parseFiniteNonNegInt(s.reps))
      );
      const prevSecs = Math.max(
        parseFiniteNonNegInt(prevBest.reps),
        ...prevCompletedSets.map((s) => parseFiniteNonNegInt(s.reps))
      );
      if (prevSecs > 0 && curSecs > prevSecs) {
        prs.push({
          exerciseId: canonical.id,
          name: canonical.name,
          metricType: 'time',
          newVal: `${curSecs} sn`,
          oldVal: `${prevSecs} sn`,
          diff: `+${curSecs - prevSecs} sn`,
          bestSet: currentBest,
        });
      }
    } else if (isTime && isBw) {
      const curSecs = parseFiniteNonNegInt(currentBest.reps);
      const prevSecs = parseFiniteNonNegInt(prevBest.reps);
      if (prevSecs > 0 && curSecs > prevSecs) {
        prs.push({
          exerciseId: canonical.id,
          name: canonical.name,
          metricType: 'time',
          newVal: `${curSecs} sn`,
          oldVal: `${prevSecs} sn`,
          diff: `+${curSecs - prevSecs} sn`,
          bestSet: currentBest,
        });
      }
    } else if (isBw) {
      const curW = parseFiniteNonNegNumber(currentBest.weight);
      const prevW = Math.max(
        parseFiniteNonNegNumber(prevBest.weight),
        ...prevCompletedSets.map((s) => parseFiniteNonNegNumber(s.weight))
      );
      const curR = parseFiniteNonNegInt(currentBest.reps);
      const prevR = Math.max(
        parseFiniteNonNegInt(prevBest.reps),
        ...prevCompletedSets.map((s) => parseFiniteNonNegInt(s.reps))
      );

      if (curW > 0 && curW > prevW) {
        const diff = Math.round((curW - prevW) * 10) / 10;
        prs.push({
          exerciseId: canonical.id,
          name: canonical.name,
          metricType: 'weight',
          newVal: `BW +${curW} kg`,
          oldVal: prevW > 0 ? `BW +${prevW} kg` : 'BW (Ek Yüksüz)',
          diff: `+${diff} kg`,
          bestSet: currentBest,
        });
      } else if (prevR > 0 && curR > prevR && curW >= prevW) {
        prs.push({
          exerciseId: canonical.id,
          name: canonical.name,
          metricType: 'reps',
          newVal: `${curR} Tekrar`,
          oldVal: `${prevR} Tekrar`,
          diff: `+${curR - prevR} Tk`,
          bestSet: currentBest,
        });
      }
    } else {
      const curW = parseFiniteNonNegNumber(currentBest.weight);
      const prevMaxW = Math.max(
        parseFiniteNonNegNumber(prevBest.weight),
        ...prevCompletedSets.map((s) => parseFiniteNonNegNumber(s.weight))
      );
      const curE1rm = computeSetEpleyE1RM(
        canonical,
        currentBest.weight,
        currentBest.reps,
        bodyweightKg,
        catalog
      );
      const prevE1rm = computeSetEpleyE1RM(
        canonical,
        prevBest.weight,
        prevBest.reps,
        bodyweightKg,
        catalog
      );

      if (prevMaxW > 0 && curW > prevMaxW) {
        const diff = Math.round((curW - prevMaxW) * 10) / 10;
        prs.push({
          exerciseId: canonical.id,
          name: canonical.name,
          metricType: 'weight',
          newVal: `${curW} kg`,
          oldVal: `${prevMaxW} kg`,
          diff: `+${diff} kg`,
          bestSet: currentBest,
        });
      } else if (prevE1rm > 0 && curE1rm > prevE1rm && curW >= prevMaxW) {
        const curR = parseFiniteNonNegInt(currentBest.reps);
        const prevR = parseFiniteNonNegInt(prevBest.reps);
        if (curR > prevR) {
          prs.push({
            exerciseId: canonical.id,
            name: canonical.name,
            metricType: 'reps',
            newVal: `${curW} kg × ${curR} Tk`,
            oldVal: `${parseFiniteNonNegNumber(prevBest.weight)} kg × ${prevR} Tk`,
            diff: `+${curR - prevR} Tk`,
            bestSet: currentBest,
          });
        }
      }
    }
  }

  return prs;
}

export function finalizeWorkoutDraftToLog(
  session: ActiveWorkoutSession,
  setsData: Readonly<Record<string, readonly WorkoutSetEntry[]>>,
  meta: FinalizeWorkoutMeta = {},
  options: { bodyweightKg?: number; catalog?: readonly CatalogExercise[] } = {}
): WorkoutLogRecord {
  const catalog = options.catalog ?? getBaseExercises();
  const bodyweightKg = options.bodyweightKg ?? DEFAULT_BODYWEIGHT_KG;
  const nowMs = meta.nowMs ?? Date.now();

  const status = countWorkoutCompletionStatus(session, setsData);
  if (!meta.allowEmpty && !status.hasCompletedAnySet) {
    throw new Error('Tamamlanmış set bulunmadığı için antrenman günlüğe kaydedilemedi.');
  }

  let totalVolume = 0;
  let totalCompletedSets = 0;
  let totalCompletedReps = 0;
  let totalIsometricSeconds = 0;
  const allMuscles: string[] = [];

  const detailedExercises: WorkoutExerciseRecord[] = (session.exercises ?? []).map((ex) => {
    const mode = getExerciseMetricMode(ex, catalog);
    const isBw = isExerciseBodyweight(ex, catalog);
    const isTime = mode === 'time_sec';
    const isCardio = mode === 'cardio_min';

    const rawSets = setsData[ex.id] || [];
    const sets: WorkoutSetRecord[] = rawSets.map((st, idx) => {
      const isDone = Boolean(st?.completed);
      const w = isDone && !isCardio ? parseFiniteNonNegNumber(st.weight) : 0;
      const r = isDone ? parseFiniteNonNegInt(st.reps) : 0;
      const setVol = isDone
        ? calculateExerciseSetVolume(ex, w, r, bodyweightKg, catalog)
        : 0;

      if (isDone) {
        totalCompletedSets++;
        if (isTime) totalIsometricSeconds += r;
        else if (!isCardio) totalCompletedReps += r;
        totalVolume += setVol;
      }

      return {
        setNo: st?.setNo || idx + 1,
        weight: isDone ? w : 0,
        reps: isDone ? r : 0,
        isBodyweight: isBw,
        isTimeBased: isTime,
        isCardioMinutes: isCardio,
        completed: isDone,
        ...(isDone && st.completedAt ? { completedAt: st.completedAt } : {}),
        volume: isDone ? Math.round(setVol) : 0,
      };
    });

    const completedSets = sets.filter((s) => s.completed);

    // Unfinished set protection: credit muscle groups ONLY if at least 1 set was completed.
    if (completedSets.length > 0 && ex.muscle) {
      for (const m of ex.muscle.split(',')) {
        const trimmed = m.trim();
        if (trimmed && !allMuscles.includes(trimmed)) {
          allMuscles.push(trimmed);
        }
      }
    }

    const pairedBest = pickBestPairedSet(ex, completedSets, bodyweightKg, catalog);
    const maxWeight =
      !isCardio && pairedBest ? parseFiniteNonNegNumber(pairedBest.weight) : 0;
    const maxReps = pairedBest ? parseFiniteNonNegInt(pairedBest.reps) : 0;
    const exVolume = completedSets.reduce((sum, st) => sum + (Number(st.volume) || 0), 0);

    return {
      id: ex.id,
      name: ex.name,
      equipment: ex.equipment,
      category: ex.category,
      muscle: ex.muscle,
      cue: ex.cue || '',
      metricMode: mode,
      isBodyweight: isBw,
      isTimeBased: isTime,
      isCardioMinutes: isCardio,
      sets,
      completedSetsCount: completedSets.length,
      completedSets: completedSets.length,
      maxWeight,
      maxReps,
      exerciseVolume: Math.round(exVolume),
    };
  });

  const isCardioOnlySession =
    detailedExercises.length > 0 &&
    detailedExercises.every(
      (ex) => Boolean(ex.isCardioMinutes) || /^cond_/.test(String(ex.id || ''))
    );

  const elapsedSecs = Math.max(0, Math.round(Number(meta.durationSecs ?? 0)));
  const duration = Math.max(
    1,
    Math.round(Number(meta.durationMin ?? (elapsedSecs > 0 ? elapsedSecs / 60 : 1)))
  );

  const programName =
    (meta.programName && meta.programName.trim()) ||
    session.title ||
    'Çelik Kodu Antrenmanı';

  return {
    id: meta.logId || `log_${nowMs}`,
    isCardioActivity: isCardioOnlySession,
    date: toLocalYmdString(nowMs),
    program: programName,
    title: programName,
    locationType: meta.locationType || 'salon',
    locationName: meta.locationName || 'Spor Salonu',
    duration,
    durationFormatted: formatSecondsToHMS(elapsedSecs || duration * 60),
    durationSecs: elapsedSecs || duration * 60,
    ...(meta.rpe !== undefined ? { rpe: meta.rpe } : {}),
    ...(meta.notes !== undefined ? { notes: meta.notes } : {}),
    totalVolumeKg: isCardioOnlySession ? 0 : Math.round(totalVolume * 10) / 10,
    totalSetsCompleted: totalCompletedSets,
    totalRepsCompleted: totalCompletedReps,
    totalIsometricSecsCompleted: totalIsometricSeconds,
    muscleGroups: allMuscles,
    exercises: detailedExercises,
    timestamp: nowMs,
  };
}

export interface BuildWatchPushManifestParams {
  title: string;
  isoDate: string;
  exercises: readonly WorkoutExerciseItem[];
  historyLogs?: readonly WorkoutLogRecord[];
  lastWeightsMap?: Readonly<Record<string, number>>;
  catalog?: readonly CatalogExercise[];
  nowMs?: number;
}

function resolveOpenCardioType(ex: WorkoutExerciseItem): OpenCardioType {
  const id = String(ex.id || ex.exId || '').toLowerCase();
  const name = String(ex.name || '').toLowerCase();
  if (id === 'cond_walking' || /yürüyüş|yuruyus|walk|hike/.test(name)) {
    return 'cond_walking';
  }
  if (id === 'cond_running' || /koşu|kosu|run|treadmill/.test(name)) {
    return 'cond_running';
  }
  return 'cond_indoor_row';
}

export function buildWatchPushManifest(
  params: BuildWatchPushManifestParams
): WatchPushManifestBundle {
  const catalog = params.catalog ?? getBaseExercises();
  const historyLogs = params.historyLogs ?? [];
  const lastWeightsMap = params.lastWeightsMap ?? {};
  const nowMs = params.nowMs ?? Date.now();
  const isoDate = params.isoDate || toLocalYmdString(nowMs);
  const formattedTitle = formatWatchWorkoutTitle(
    params.title || 'Çelik Kodu Güç Seansı',
    isoDate
  ).slice(0, 120);

  const rawExercises = (params.exercises ?? []).filter(Boolean).map((ex) =>
    resolveCanonicalWorkoutExercise(ex, catalog) ?? ex
  );

  const strengthExercises = rawExercises.filter(
    (ex) => !isExerciseCardioMinutes(ex, catalog)
  );
  const cardioExercises = rawExercises.filter((ex) =>
    isExerciseCardioMinutes(ex, catalog)
  );

  const plannedExercises: ManifestPlannedExercise[] = [];
  const strengthSteps: ReturnType<typeof buildTredictStrengthStep>[] = [];

  for (const ex of strengthExercises) {
    const mode = getExerciseMetricMode(ex, catalog);
    const isBw = isExerciseBodyweight(ex, catalog);
    const isTime = mode === 'time_sec';
    const targetSets = Math.max(1, Number(ex.targetSets ?? ex.sets ?? 3));
    const targetRepsRaw = ex.targetReps ?? ex.reps ?? (isTime ? '30 sn' : '10');
    const plannedReps =
      isTime
        ? resolveDefaultExerciseSetTarget(ex as BiomechExerciseLike, String(targetRepsRaw), catalog)
        : parseSingleRepCount(targetRepsRaw, 10);

    const rememberedW = getSmartRememberedWeight(ex, historyLogs, lastWeightsMap, catalog);
    const explicitW = parseFiniteNonNegNumber(ex.weight ?? ex.targetWeight);
    const plannedWeight = isBw ? 0 : explicitW > 0 ? explicitW : Number(rememberedW || 0);

    const classified = classifyGarminExerciseMatch(ex);
    plannedExercises.push({
      originalId: ex.id,
      originalName: ex.name,
      primaryMuscles: ex.primaryMuscles ? [...ex.primaryMuscles] : [],
      secondaryMuscles: ex.secondaryMuscles ? [...ex.secondaryMuscles] : [],
      plannedSets: targetSets,
      plannedReps,
      plannedWeight,
      equipment: ex.equipment,
      isTimeBased: isTime,
      isBodyweight: isBw,
      isCardioMinutes: false,
      metricMode: mode,
      fitCategory: classified.fitCategory,
      fitName: classified.fitName,
      fitNote: classified.note,
    });

    strengthSteps.push(
      buildTredictStrengthStep(ex, targetSets, targetRepsRaw, plannedWeight)
    );
  }

  const planTrainings: WatchPushManifestBundle['planPayload']['planTrainings'] = [];

  if (strengthSteps.length > 0) {
    planTrainings.push({
      day: 1,
      calendarDate: isoDate,
      structuredWorkout: {
        title: formattedTitle,
        trainingType: 'planned',
        sportType: 'misc',
        subSportType: 'strength_training',
        notes:
          'Orijinal Çelik Kodu hareket kimlikleri korunur; saatten yalnızca sağlık verileri (Nabız, HRR, TUT, Kalori) alınır.',
        steps: strengthSteps,
      },
    });
  }

  for (const cardioEx of cardioExercises) {
    const cardioType = resolveOpenCardioType(cardioEx);
    const cardioPayload = buildOpenCardioWorkoutPayload(
      cardioType,
      isoDate,
      strengthSteps.length === 0 ? params.title : cardioEx.name
    );
    planTrainings.push({
      day: 1,
      calendarDate: isoDate,
      structuredWorkout: {
        title: cardioPayload.title,
        trainingType: cardioPayload.trainingType,
        sportType: cardioPayload.sportType,
        subSportType: cardioPayload.subSportType,
        notes: cardioPayload.notes,
        steps: cardioPayload.steps,
      },
    });
  }

  const intervalsBlocks: string[] = [];
  for (const ex of rawExercises) {
    const mode = getExerciseMetricMode(ex, catalog);
    if (mode === 'cardio_min') {
      intervalsBlocks.push(`${ex.name}\n- ${ex.name} Press lap 70% HR`);
      continue;
    }
    const setsCount = Math.max(1, Number(ex.targetSets ?? ex.sets ?? 3));
    const repsVal =
      mode === 'time_sec'
        ? resolveDefaultExerciseSetTarget(ex as BiomechExerciseLike, String(ex.targetReps ?? ex.reps ?? ''), catalog)
        : parseSingleRepCount(ex.targetReps ?? ex.reps, 10);
    const rememberedW = getSmartRememberedWeight(ex, historyLogs, lastWeightsMap, catalog);
    const weightVal = isExerciseBodyweight(ex, catalog)
      ? 0
      : Number(ex.weight ?? ex.targetWeight ?? rememberedW ?? 0);
    const restSec = Math.max(15, Number(ex.customRest ?? 60));
    const activeSec = mode === 'time_sec' ? Math.max(15, repsVal) : Math.max(25, repsVal * 4);
    const loadSuffix =
      mode === 'time_sec'
        ? `${repsVal} sn`
        : weightVal > 0
          ? `${repsVal}x${weightVal}kg`
          : `${repsVal} Tekrar`;

    intervalsBlocks.push(
      `${ex.name}\n${setsCount}x\n- ${ex.name} (${loadSuffix}) ${activeSec}s 70% HR\n- Dinlenme ${restSec}s 55% HR`
    );
  }

  const hasStrength = strengthExercises.length > 0;
  const firstCardioType = cardioExercises[0]
    ? resolveOpenCardioType(cardioExercises[0])
    : null;
  const icuType =
    !hasStrength && firstCardioType === 'cond_walking'
      ? 'Walk'
      : !hasStrength && firstCardioType === 'cond_running'
        ? 'Run'
        : !hasStrength && firstCardioType === 'cond_indoor_row'
          ? 'Rowing'
          : 'WeightTraining';

  const intervalsEvents =
    rawExercises.length > 0
      ? [
          {
            category: 'WORKOUT',
            type: icuType,
            start_date_local: `${isoDate}T18:00:00`,
            external_id: `celik_kodu_${isoDate}`,
            name: formattedTitle,
            description: intervalsBlocks.join('\n\n'),
          },
        ]
      : [];

  const manifest: WatchWorkoutManifest = {
    manifestId: `manifest_${nowMs}`,
    activityId: `date_${isoDate}`,
    title: formattedTitle,
    sentAt: new Date(nowMs).toISOString(),
    plannedExercises,
  };

  return {
    manifest,
    planPayload: {
      llmDescription: 'Celik Kodu PWA — Saat ve Takvim Koprusu',
      plan: {
        title: formattedTitle,
        description: 'Antrenman Takvimine eklenen programdan otomatik üretildi.',
        categories: ['general'],
        targetgroups: ['intermediate'],
        zonetypes: ['heartrate'],
        language: 'en',
      },
      planTrainings,
    },
    intervalsEvents,
  };
}
