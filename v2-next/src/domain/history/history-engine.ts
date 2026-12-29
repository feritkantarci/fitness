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
import { dropUndefinedKeys } from '@/domain/customs/drop-undefined';

export interface WorkoutSetRecord {
  setNo?: number;
  weight?: number | string;
  reps?: number | string;
  durationSec?: number;
  durationMin?: number;
  completed?: boolean;
  volume?: number;
  isBodyweight?: boolean;
  isTimeBased?: boolean;
  isCardioMinutes?: boolean;
  completedAt?: string | number;
  watchStartTime?: string | null;
  heartrate?: number;
  heartrateMax?: number;
}

export interface WorkoutHealthTelemetry {
  avgHeartrate?: number | null;
  heartrateAvg?: number | null;
  maxHeartrate?: number | null;
  totalTimeUnderTensionSec?: number | null;
  timeUnderTensionSec?: number | null;
  durationSec?: number | null;
  distanceMeters?: number | null;
  cadenceSpm?: number | null;
  steps?: number | null;
  speedKmh?: number | null;
  paceSecPerKm?: number | null;
  ascentMeters?: number | null;
  powerWatts?: number | null;
}

export interface WorkoutExerciseRecord {
  id?: string;
  exId?: string;
  name?: string;
  equipment?: string;
  category?: string;
  muscle?: string;
  cue?: string;
  metricMode?: MetricMode;
  isBodyweight?: boolean;
  isTimeBased?: boolean;
  isCardioMinutes?: boolean;
  isCardio?: boolean;
  isInterSetExtra?: boolean;
  sets?: WorkoutSetRecord[] | number;
  completedSetsCount?: number;
  completedSets?: number;
  completedCount?: number;
  maxWeight?: number;
  maxReps?: number;
  weight?: number;
  reps?: number | string;
  targetReps?: number | string;
  durationMinutes?: number;
  minutes?: number;
  exerciseVolume?: number;
  healthTelemetry?: WorkoutHealthTelemetry;
  adminEditedAt?: number;
  primaryMuscles?: string[];
  secondaryMuscles?: string[];
}

export interface WorkoutHealthSummary {
  heartrateAvg?: number | null;
  heartrate?: number | null;
  heartrateMax?: number | null;
  calories?: number | null;
  durationSec?: number | null;
  distanceMeters?: number | null;
  steps?: number | null;
  cadence?: number | null;
  speedKmh?: number | null;
  paceSecPerKm?: number | null;
  ascentMeters?: number | null;
}

export interface WorkoutLogRecord {
  id: string;
  date: string;
  dateFormatted?: string;
  timestamp?: number;
  completedAt?: string | number;
  duration?: number;
  durationMin?: number;
  durationSecs?: number;
  durationFormatted?: string;
  program?: string;
  programName?: string;
  title?: string;
  workoutName?: string;
  rpe?: string;
  notes?: string;
  locationType?: string;
  locationName?: string;
  totalVolumeKg?: number;
  totalSetsCompleted?: number;
  completedSetsCount?: number;
  totalRepsCompleted?: number;
  completedRepsCount?: number;
  totalIsometricSecsCompleted?: number;
  muscleGroups?: string[];
  exercises?: WorkoutExerciseRecord[];
  detailedExercises?: WorkoutExerciseRecord[];
  garminActivityId?: string;
  sourceChief?: string;
  isCardioActivity?: boolean;
  isCardioOnly?: boolean;
  avgHeartrate?: number;
  calories?: number;
  healthSummary?: WorkoutHealthSummary;
  summary?: WorkoutHealthSummary;
  userEditedAt?: number;
  updatedAt?: number;
  clientUpdatedAt?: number;
  deleted?: boolean;
  syncSeal?: string;
  serverUpdatedAt?: unknown;
}

export interface ComputedWorkoutStats {
  exercises: WorkoutExerciseRecord[];
  totalVolumeKg: number;
  totalSetsCompleted: number;
  totalRepsCompleted: number;
  totalIsometricSecsCompleted: number;
  muscleGroups: string[];
}

export interface RecalculateLogResult {
  log: WorkoutLogRecord;
  changed: boolean;
  unitCorruptionFixed: boolean;
  bodyweightVolumeUpdated: boolean;
}

export interface MergeWorkoutLogsResult {
  mergedLogs: WorkoutLogRecord[];
  filteredCloudDeletion: boolean;
}

export interface WorkoutCloudItemPayload {
  docId: string;
  logId: string;
  sig: string;
  payload: Record<string, unknown>;
}

export interface WorkoutCloudDiffResult {
  upserts: WorkoutCloudItemPayload[];
  tombstones: WorkoutCloudItemPayload[];
  unchangedCount: number;
  cleanLogs: WorkoutLogRecord[];
}

export interface ApplyIncrementalCloudResult {
  mergedLogs: WorkoutLogRecord[];
  appliedUpserts: number;
  appliedDeletions: number;
  nextPullAt: number;
  filteredCloudDeletion: boolean;
  normalizedCloudLogs: boolean;
}

export interface HistoryLocationSummary {
  key: string;
  label: string;
}

export interface HistoryCardSummary {
  id: string;
  title: string;
  displayDate: string;
  locationKey: string;
  locationLabel: string;
  isCardio: boolean;
  totalVolumeKg: number;
  statsInlineText: string;
  cleanNote: string;
}

const DEFAULT_BODYWEIGHT_KG = 75;
const OVERLAP_WINDOW_MS = 45 * 60 * 1000;

const HISTORY_MONTHS_SHORT_TR = [
  'Oca',
  'Şub',
  'Mar',
  'Nis',
  'May',
  'Haz',
  'Tem',
  'Ağu',
  'Eyl',
  'Eki',
  'Kas',
  'Ara',
] as const;

const HISTORY_MONTH_FULL_TO_SHORT_TR: Readonly<Record<string, string>> = {
  ocak: 'Oca',
  subat: 'Şub',
  şubat: 'Şub',
  mart: 'Mar',
  nisan: 'Nis',
  mayis: 'May',
  mayıs: 'May',
  haziran: 'Haz',
  temmuz: 'Tem',
  agustos: 'Ağu',
  ağustos: 'Ağu',
  eylul: 'Eyl',
  eylül: 'Eyl',
  ekim: 'Eki',
  kasim: 'Kas',
  kasım: 'Kas',
  aralik: 'Ara',
  aralık: 'Ara',
};

const ACADEMIC_BODYWEIGHT_RATIOS: ReadonlyArray<readonly [string, number]> = Object.entries({
  bw_pushup: 0.65,
  bw_decline_pushup: 0.74,
  bw_diamond_pushup: 0.68,
  'push-up': 0.65,
  şınav: 0.65,
  bw_pullup: 0.95,
  bw_chinup: 0.95,
  bw_inverted_row: 0.6,
  bw_dips: 0.9,
  bw_bench_dips: 0.52,
  barfiks: 0.95,
  dips: 0.9,
  'bench dips': 0.52,
  'sehpada dips': 0.52,
  bw_air_squat: 0.68,
  bw_jump_squat: 0.75,
  bw_sissy_squat: 0.7,
  bw_glute_bridge: 0.4,
  'air squat': 0.68,
  'jump squat': 0.75,
  'glute bridge': 0.4,
  bw_plank: 0.5,
  bw_hollow_body: 0.55,
  bw_hanging_knee_raise: 0.25,
  plank: 0.5,
  'hollow body': 0.55,
}).map(([k, v]) => [normSearchText(k), v] as const);

function resolveCanonical(
  ex: ClassifiableExerciseInput | string | null | undefined,
  catalog: readonly CatalogExercise[]
): ClassifiableExerciseInput {
  if (!ex) return {};
  const found = resolveCanonicalExercise(ex);
  if (typeof ex === 'string') {
    const byCat = catalog.find((c) => c.id === ex || normSearchText(c.name) === normSearchText(ex));
    return byCat ?? found ?? { id: ex, name: ex };
  }
  const byCat =
    (ex.id ? catalog.find((c) => c.id === ex.id) : undefined) ??
    found;
  if (!byCat) return ex;
  return {
    ...byCat,
    ...ex,
    id: ex.id || byCat.id,
    name: ex.name || byCat.name,
    equipment: ex.equipment || byCat.equipment,
    category: ex.category || byCat.category,
    metricUnit: ex.metricUnit || byCat.metricUnit,
    trackingType: ex.trackingType || byCat.trackingType,
  };
}

function resolveAcademicBwRatio(
  ex: ClassifiableExerciseInput | string | null | undefined,
  catalog: readonly CatalogExercise[]
): number {
  const canonical = resolveCanonical(ex, catalog);
  const exId = normSearchText(canonical.id || canonical.exId || '');
  const exName = normSearchText(canonical.name || '');
  for (const [key, ratio] of ACADEMIC_BODYWEIGHT_RATIOS) {
    if ((exId && exId.includes(key)) || (exName && exName.includes(key))) {
      return ratio;
    }
  }
  return 0.6;
}

function parseNonNegNumber(val: unknown): number {
  if (val === '' || val === null || val === undefined) return 0;
  const n = typeof val === 'number' ? val : Number.parseFloat(String(val));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function parseNonNegInt(val: unknown): number {
  if (val === '' || val === null || val === undefined) return 0;
  const n = typeof val === 'number' ? Math.trunc(val) : Number.parseInt(String(val), 10);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function toLocalYmdString(dateInput: Date | number | string = new Date()): string {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseWorkoutLogDateLocal(
  lg: Partial<WorkoutLogRecord> | null | undefined,
  nowMs = Date.now()
): Date | null {
  if (!lg) return null;
  const rawD = String(lg.date || '').trim();
  const isoDayMatch = rawD.match(/^(\d{4})-(\d{2})-(\d{2})$/);

  let candidateTs: Date | null = null;
  if (lg.timestamp !== undefined && lg.timestamp !== null && !Number.isNaN(Number(lg.timestamp)) && Number(lg.timestamp) > 0) {
    const tsDate = new Date(Number(lg.timestamp));
    if (!Number.isNaN(tsDate.getTime())) candidateTs = tsDate;
  }
  if (!candidateTs && lg.completedAt) {
    const cDate = new Date(lg.completedAt);
    if (!Number.isNaN(cDate.getTime())) candidateTs = cDate;
  }
  if (!candidateTs && Array.isArray(lg.exercises)) {
    let latestSetMs = 0;
    for (const ex of lg.exercises) {
      if (!ex || !Array.isArray(ex.sets)) continue;
      for (const st of ex.sets) {
        const rawSt = st && (st.completedAt || st.watchStartTime);
        if (!rawSt) continue;
        const d = new Date(rawSt);
        if (!Number.isNaN(d.getTime()) && d.getTime() > latestSetMs) {
          latestSetMs = d.getTime();
        }
      }
    }
    if (latestSetMs > 0) candidateTs = new Date(latestSetMs);
  }

  if (isoDayMatch?.[1] && isoDayMatch[2] && isoDayMatch[3]) {
    const y = Number.parseInt(isoDayMatch[1], 10);
    const m = Number.parseInt(isoDayMatch[2], 10) - 1;
    const d = Number.parseInt(isoDayMatch[3], 10);
    const dayNoonMs = Date.UTC(y, m, d, 12, 0, 0, 0);
    if (candidateTs && Math.abs(candidateTs.getTime() - dayNoonMs) <= 36 * 60 * 60 * 1000) {
      return candidateTs;
    }
    const fmtMatch = String(lg.dateFormatted || '').match(/(\d{1,2}):(\d{2})/);
    if (fmtMatch?.[1] && fmtMatch[2]) {
      const hh = Math.min(23, Number.parseInt(fmtMatch[1], 10));
      const mm = Math.min(59, Number.parseInt(fmtMatch[2], 10));
      return new Date(Date.UTC(y, m, d, hh, mm, 0, 0));
    }
    const now = new Date(nowMs);
    if (now.getUTCFullYear() === y && now.getUTCMonth() === m && now.getUTCDate() === d) {
      return new Date(now.getTime() - 60 * 60 * 1000);
    }
    return new Date(Date.UTC(y, m, d, 18, 0, 0, 0));
  }

  if (candidateTs) return candidateTs;
  if (!rawD) return null;
  const parsed = new Date(rawD);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function getWorkoutLogTimestampMs(
  lg: Partial<WorkoutLogRecord> | null | undefined,
  nowMs = Date.now()
): number {
  const d = parseWorkoutLogDateLocal(lg, nowMs);
  return d && !Number.isNaN(d.getTime()) ? d.getTime() : 0;
}

export function sortWorkoutLogsDesc<T extends Partial<WorkoutLogRecord>>(
  logs: readonly T[],
  nowMs = Date.now()
): T[] {
  if (!Array.isArray(logs)) return [];
  return [...logs].sort((a, b) => {
    const tb = getWorkoutLogTimestampMs(b, nowMs);
    const ta = getWorkoutLogTimestampMs(a, nowMs);
    if (tb !== ta) return tb - ta;
    return (Number(b?.timestamp) || 0) - (Number(a?.timestamp) || 0);
  });
}

export function computeSetEpleyE1RM(
  ex: ClassifiableExerciseInput | string | null | undefined,
  weight: unknown,
  repsOrSecs: unknown,
  bodyweightKg = DEFAULT_BODYWEIGHT_KG,
  catalog: readonly CatalogExercise[] = getBaseExercises()
): number {
  const canonical = resolveCanonical(ex, catalog);
  const mode = getExerciseMetricMode(canonical, catalog);
  const w = parseNonNegNumber(weight);
  const r = parseNonNegNumber(repsOrSecs);
  if (mode === 'cardio_min') return r;
  if (r <= 0 && w <= 0) return 0;

  const isBw = isExerciseBodyweight(canonical, catalog);
  let effectiveLoad = w;
  if (isBw) {
    const activeBw = bodyweightKg > 30 ? bodyweightKg : DEFAULT_BODYWEIGHT_KG;
    effectiveLoad = activeBw * resolveAcademicBwRatio(canonical, catalog) + w;
  } else if (effectiveLoad <= 0) {
    return r;
  }

  if (mode === 'time_sec') {
    const eqReps = r / 3.5;
    return effectiveLoad * (1 + eqReps / 30);
  }
  if (r <= 1) return effectiveLoad;
  return Math.round(effectiveLoad * (1 + r / 30) * 100) / 100;
}

export function pickSessionTopWorkingSet(
  ex: ClassifiableExerciseInput | string | null | undefined,
  completedSets: readonly WorkoutSetRecord[] = [],
  catalog: readonly CatalogExercise[] = getBaseExercises()
): WorkoutSetRecord | null {
  const list = Array.isArray(completedSets)
    ? completedSets.filter(
        (s) =>
          s &&
          (s.completed || parseNonNegNumber(s.weight) > 0 || parseNonNegInt(s.reps) > 0)
      )
    : [];
  if (list.length === 0) return null;
  const canonical = resolveCanonical(ex, catalog);
  const mode = getExerciseMetricMode(canonical, catalog);
  if (mode === 'cardio_min') {
    return list.reduce(
      (best, cur) => (parseNonNegInt(cur.reps) > parseNonNegInt(best.reps) ? cur : best),
      list[0]!
    );
  }
  return list.reduce((best, cur) => {
    const cw = parseNonNegNumber(cur.weight);
    const bw = parseNonNegNumber(best.weight);
    if (cw > bw) return cur;
    if (cw === bw && parseNonNegInt(cur.reps) > parseNonNegInt(best.reps)) return cur;
    return best;
  }, list[0]!);
}

export function pickBestPairedSet(
  ex: ClassifiableExerciseInput | string | null | undefined,
  completedSets: readonly WorkoutSetRecord[] = [],
  bodyweightKg = DEFAULT_BODYWEIGHT_KG,
  catalog: readonly CatalogExercise[] = getBaseExercises()
): WorkoutSetRecord | null {
  const list = Array.isArray(completedSets)
    ? completedSets.filter(
        (s) =>
          s &&
          (s.completed || parseNonNegNumber(s.weight) > 0 || parseNonNegInt(s.reps) > 0)
      )
    : [];
  if (list.length === 0) return null;
  const canonical = resolveCanonical(ex, catalog);
  const mode = getExerciseMetricMode(canonical, catalog);
  if (mode === 'cardio_min') {
    return pickSessionTopWorkingSet(canonical, list, catalog);
  }
  if (mode === 'time_sec') {
    const hasAddedLoad = list.some((s) => parseNonNegNumber(s.weight) > 0);
    if (!hasAddedLoad) {
      return list.reduce(
        (best, cur) => (parseNonNegInt(cur.reps) > parseNonNegInt(best.reps) ? cur : best),
        list[0]!
      );
    }
  }
  return list.reduce((best, cur) => {
    const ce = computeSetEpleyE1RM(canonical, cur.weight, cur.reps, bodyweightKg, catalog);
    const be = computeSetEpleyE1RM(canonical, best.weight, best.reps, bodyweightKg, catalog);
    if (ce > be) return cur;
    if (ce === be) {
      const cw = parseNonNegNumber(cur.weight);
      const bw = parseNonNegNumber(best.weight);
      if (cw > bw) return cur;
      if (cw === bw && parseNonNegInt(cur.reps) > parseNonNegInt(best.reps)) return cur;
    }
    return best;
  }, list[0]!);
}

export function calculateExerciseSetVolume(
  ex: ClassifiableExerciseInput | string | null | undefined,
  weight: unknown,
  repsOrSecs: unknown,
  bodyweightKg = DEFAULT_BODYWEIGHT_KG,
  catalog: readonly CatalogExercise[] = getBaseExercises()
): number {
  const canonical = resolveCanonical(ex, catalog);
  const mode = getExerciseMetricMode(canonical, catalog);
  if (mode === 'cardio_min') return 0;

  const isTime = mode === 'time_sec';
  const isBw = isExerciseBodyweight(canonical, catalog);
  const userBw = bodyweightKg > 30 ? bodyweightKg : DEFAULT_BODYWEIGHT_KG;
  const w = parseNonNegNumber(weight);
  const r = parseNonNegNumber(repsOrSecs);
  if (r <= 0) return 0;

  const effectiveLoad = isBw ? userBw * resolveAcademicBwRatio(canonical, catalog) + w : w;
  if (isTime) {
    const eqReps = r / 3.5;
    return effectiveLoad * eqReps;
  }
  return effectiveLoad * r;
}

export function computeWorkoutLogStats(
  draft: { exercises?: readonly WorkoutExerciseRecord[] },
  bodyweightKg = DEFAULT_BODYWEIGHT_KG,
  catalog: readonly CatalogExercise[] = getBaseExercises()
): ComputedWorkoutStats {
  let totalVolumeKg = 0;
  let totalSetsCompleted = 0;
  let totalRepsCompleted = 0;
  let totalIsometricSecsCompleted = 0;
  const musclesSet = new Set<string>();

  const exercises = (Array.isArray(draft.exercises) ? draft.exercises : []).map((ex) => {
    const canonicalEx = resolveCanonical(ex, catalog);
    const mode = getExerciseMetricMode(canonicalEx, catalog);
    const isTime = mode === 'time_sec';
    const isCardio = mode === 'cardio_min';
    const isBw = isExerciseBodyweight(canonicalEx, catalog);
    let exVol = 0;
    let completedCount = 0;

    const rawSets: WorkoutSetRecord[] = Array.isArray(ex.sets) ? (ex.sets as WorkoutSetRecord[]) : [];
    const nextSets: WorkoutSetRecord[] = rawSets.map((st: WorkoutSetRecord, sIdx: number) => {
      const isDone = Boolean(st.completed);
      const w = isCardio ? 0 : parseNonNegNumber(st.weight);
      const r = parseNonNegInt(st.reps);
      const setVol = isDone
        ? Math.round(calculateExerciseSetVolume(canonicalEx, w, r, bodyweightKg, catalog) * 10) / 10
        : 0;
      if (isDone) {
        completedCount++;
        totalSetsCompleted++;
        if (isTime) totalIsometricSecsCompleted += r;
        else if (!isCardio) totalRepsCompleted += r;
        exVol += setVol;
        totalVolumeKg += setVol;
      }
      return {
        ...st,
        setNo: sIdx + 1,
        weight: w,
        reps: r,
        isBodyweight: isBw,
        isTimeBased: isTime,
        isCardioMinutes: isCardio,
        completed: isDone,
        volume: setVol,
      };
    });

    const pairedBest = pickBestPairedSet(
      canonicalEx,
      nextSets.filter((s) => s.completed),
      bodyweightKg,
      catalog
    );
    const maxWeight = !isCardio && pairedBest ? parseNonNegNumber(pairedBest.weight) : 0;
    const maxReps = pairedBest ? parseNonNegInt(pairedBest.reps) : 0;

    if (completedCount > 0 && ex.muscle) {
      ex.muscle.split(',').forEach((m: string) => {
        const t = m.trim();
        if (t) musclesSet.add(t);
      });
    }

    return {
      ...ex,
      metricMode: mode,
      isBodyweight: isBw,
      isTimeBased: isTime,
      isCardioMinutes: isCardio,
      sets: nextSets,
      completedSetsCount: completedCount,
      completedSets: completedCount,
      maxWeight,
      maxReps,
      exerciseVolume: Math.round(exVol * 10) / 10,
    };
  });

  return {
    exercises,
    totalVolumeKg: Math.round(totalVolumeKg * 10) / 10,
    totalSetsCompleted,
    totalRepsCompleted,
    totalIsometricSecsCompleted,
    muscleGroups: Array.from(musclesSet),
  };
}

export function recalculateWorkoutLogMetrics(
  rawLog: WorkoutLogRecord,
  bodyweightKg = DEFAULT_BODYWEIGHT_KG,
  catalog: readonly CatalogExercise[] = getBaseExercises()
): RecalculateLogResult {
  if (!rawLog || typeof rawLog !== 'object' || !Array.isArray(rawLog.exercises)) {
    return { log: rawLog, changed: false, unitCorruptionFixed: false, bodyweightVolumeUpdated: false };
  }

  const log: WorkoutLogRecord = JSON.parse(JSON.stringify(rawLog)) as WorkoutLogRecord;
  let changed = false;
  let unitCorruptionFixed = false;
  let bodyweightVolumeUpdated = false;
  let totalVolumeKg = 0;
  let totalRepsCompleted = 0;
  let totalIsometricSecsCompleted = 0;
  let totalSetsCompleted = 0;
  let hasExplicitSetArray = false;

  for (const ex of log.exercises ?? []) {
    if (!ex || typeof ex !== 'object') continue;
    const canonicalEx = resolveCanonical(ex, catalog);
    const mode = getExerciseMetricMode(canonicalEx, catalog);
    const isCardio = mode === 'cardio_min';
    const isTime = mode === 'time_sec';
    const isBw = isExerciseBodyweight(canonicalEx, catalog);

    if (ex.metricMode !== mode) {
      ex.metricMode = mode;
      changed = true;
    }
    if (ex.isCardioMinutes !== isCardio) {
      ex.isCardioMinutes = isCardio;
      changed = true;
    }
    if (ex.isTimeBased !== isTime) {
      ex.isTimeBased = isTime;
      changed = true;
    }
    if (ex.isBodyweight !== isBw) {
      ex.isBodyweight = isBw;
      changed = true;
    }

    if (Array.isArray(ex.sets)) {
      hasExplicitSetArray = true;
      let exVol = 0;
      let exCompletedSets = 0;
      for (const st of ex.sets) {
        if (!st || typeof st !== 'object') continue;
        const isDone = st.completed !== false;
        if (isCardio) {
          if ((Number(st.weight) || 0) > 0 || (Number(st.volume) || 0) > 0) {
            unitCorruptionFixed = true;
            changed = true;
          }
          st.weight = 0;
          st.volume = 0;
          if (st.isCardioMinutes !== true) {
            st.isCardioMinutes = true;
            changed = true;
          }
          if (st.isTimeBased !== false) {
            st.isTimeBased = false;
            changed = true;
          }
          if (st.isBodyweight !== isBw) {
            st.isBodyweight = isBw;
            changed = true;
          }
          if (isDone) {
            exCompletedSets++;
            totalSetsCompleted++;
          }
        } else if (isDone) {
          exCompletedSets++;
          totalSetsCompleted++;
          const w = parseNonNegNumber(st.weight);
          const r = parseNonNegInt(st.reps);
          const prevStVol = Number(st.volume);
          const setVol =
            Math.round(calculateExerciseSetVolume(canonicalEx, w, r, bodyweightKg, catalog) * 10) / 10;

          if (!Number.isNaN(prevStVol) && Math.abs(prevStVol - setVol) > 0.6) {
            if (isBw && prevStVol > 0) {
              bodyweightVolumeUpdated = true;
              changed = true;
            } else {
              unitCorruptionFixed = true;
              changed = true;
            }
          } else if ((st.volume === undefined || st.volume === null) && setVol > 0) {
            if (isBw) bodyweightVolumeUpdated = true;
            changed = true;
          }

          st.volume = setVol;
          if (st.isBodyweight !== isBw) {
            st.isBodyweight = isBw;
            changed = true;
          }
          if (st.isTimeBased !== isTime) {
            st.isTimeBased = isTime;
            changed = true;
          }
          if (st.isCardioMinutes !== false) {
            st.isCardioMinutes = false;
            changed = true;
          }

          exVol += setVol;
          totalVolumeKg += setVol;
          if (isTime) totalIsometricSecsCompleted += r;
          else totalRepsCompleted += r;
        } else if ((Number(st.volume) || 0) !== 0) {
          st.volume = 0;
          changed = true;
        }
      }

      const nextExVol = Math.round(exVol * 10) / 10;
      const prevExVol = Number(ex.exerciseVolume);
      if (Number.isNaN(prevExVol) || Math.abs(prevExVol - nextExVol) > 0.6) {
        ex.exerciseVolume = nextExVol;
        changed = true;
      }
      if (ex.completedSetsCount !== exCompletedSets) {
        ex.completedSetsCount = exCompletedSets;
        changed = true;
      }
      if (isCardio) {
        if ((Number(ex.maxWeight) || 0) > 0 || (Number(ex.weight) || 0) > 0) {
          unitCorruptionFixed = true;
          changed = true;
        }
        ex.maxWeight = 0;
        if (ex.weight !== undefined) ex.weight = 0;
      }
    } else if (isCardio) {
      if ((Number(ex.exerciseVolume) || 0) > 0 || (Number(ex.maxWeight) || 0) > 0 || (Number(ex.weight) || 0) > 0) {
        unitCorruptionFixed = true;
        ex.exerciseVolume = 0;
        ex.maxWeight = 0;
        if (ex.weight !== undefined) ex.weight = 0;
        changed = true;
      }
    } else if (Number(ex.exerciseVolume) > 0) {
      totalVolumeKg += Number(ex.exerciseVolume);
    }
  }

  if (hasExplicitSetArray) {
    const nextTotalVol = Math.round(totalVolumeKg * 10) / 10;
    const prevTotalVol = Number(log.totalVolumeKg);
    const prevReps = log.totalRepsCompleted;
    const prevIso = log.totalIsometricSecsCompleted;

    if (prevReps !== undefined && prevReps !== totalRepsCompleted) {
      unitCorruptionFixed = true;
      changed = true;
    }
    if (log.totalRepsCompleted !== totalRepsCompleted) {
      log.totalRepsCompleted = totalRepsCompleted;
      changed = true;
    }
    if (prevIso !== totalIsometricSecsCompleted) {
      log.totalIsometricSecsCompleted = totalIsometricSecsCompleted;
      changed = true;
    }
    if (Number.isNaN(prevTotalVol) || Math.round(prevTotalVol) !== Math.round(nextTotalVol)) {
      if (!Number.isNaN(prevTotalVol) && !bodyweightVolumeUpdated) {
        unitCorruptionFixed = true;
      }
      log.totalVolumeKg = nextTotalVol;
      changed = true;
    }
    if (log.totalSetsCompleted === undefined || log.totalSetsCompleted === null) {
      log.totalSetsCompleted = totalSetsCompleted;
      changed = true;
    }
  }

  return { log, changed, unitCorruptionFixed, bodyweightVolumeUpdated };
}

function toIsoDatePart(raw: unknown): string {
  const s = String(raw ?? '').trim();
  const m = s.match(/^(\d{4}-\d{2}-\d{2})/);
  return m?.[1] ?? '';
}

function extractWatchActivityId(item: Partial<WorkoutLogRecord>): string {
  if (item.garminActivityId) return String(item.garminActivityId).trim();
  const lid = String(item.id || '').trim();
  if (lid.startsWith('garmin_')) return lid.slice('garmin_'.length);
  return '';
}

function getWatchOrLogTimeWindowMs(
  item: Partial<WorkoutLogRecord>
): { startMs: number; endMs: number } | null {
  if (!item || typeof item !== 'object') return null;
  const lid = String(item.id || '').trim();
  const isAppLog = !lid.startsWith('garmin_') && item.sourceChief !== 'garmin-tredict-guard';
  const durSec = Number(
    item.summary?.durationSec ||
      item.durationSecs ||
      Number(item.duration || 0) * 60 ||
      2700
  );
  const durMs = Math.max(600, Number.isFinite(durSec) && durSec > 0 ? durSec : 2700) * 1000;

  if (isAppLog) {
    let endMs = Number(item.timestamp || 0);
    if (!(Number.isFinite(endMs) && endMs > 1e11)) {
      const idMatch = lid.match(/^log_(\d{10,})$/);
      if (idMatch?.[1]) endMs = Number(idMatch[1]);
    }
    if (!(Number.isFinite(endMs) && endMs > 1e11) && typeof item.date === 'string' && item.date.includes('T')) {
      const dtMs = Date.parse(item.date);
      if (Number.isFinite(dtMs)) endMs = dtMs;
    }
    const startMs = Number.isFinite(endMs) && endMs > 1e11 ? endMs - durMs : Number.NaN;
    return {
      startMs,
      endMs: Number.isFinite(endMs) && endMs > 1e11 ? endMs : Number.NaN,
    };
  }

  const firstSets = item.exercises?.[0]?.sets;
  const exWatchStart = Array.isArray(firstSets) ? firstSets[0]?.watchStartTime : undefined;
  const exWatchStartMs = exWatchStart ? Date.parse(exWatchStart) : Number.NaN;
  const isoDateMs =
    typeof item.date === 'string' && item.date.includes('T') ? Date.parse(item.date) : Number.NaN;
  const tsMs = Number(item.timestamp || 0);
  const startMs = Number.isFinite(isoDateMs)
    ? isoDateMs
    : Number.isFinite(exWatchStartMs)
      ? exWatchStartMs
      : Number.isFinite(tsMs) && tsMs > 1e11
        ? tsMs
        : Number.NaN;
  const endMs = Number.isFinite(startMs) ? startMs + durMs : Number.NaN;
  return { startMs, endMs };
}

export function areSameDaySessionTimeWindow(
  itemA: Partial<WorkoutLogRecord>,
  itemB: Partial<WorkoutLogRecord>
): boolean {
  if (!itemA || !itemB) return false;
  if (isHistoryCardioSession(itemA) || isHistoryCardioSession(itemB)) return false;

  const dA = toIsoDatePart(itemA.date);
  const dB = toIsoDatePart(itemB.date);
  if (!dA || !dB || dA !== dB) return false;

  const aidA = extractWatchActivityId(itemA);
  const aidB = extractWatchActivityId(itemB);
  if (aidA && aidB) {
    return aidA === aidB;
  }

  const wA = getWatchOrLogTimeWindowMs(itemA);
  const wB = getWatchOrLogTimeWindowMs(itemB);
  if (
    wA &&
    wB &&
    Number.isFinite(wA.startMs) &&
    Number.isFinite(wA.endMs) &&
    Number.isFinite(wB.startMs) &&
    Number.isFinite(wB.endMs)
  ) {
    const gapOrOverlapMs = Math.max(wA.startMs, wB.startMs) - Math.min(wA.endMs, wB.endMs);
    return gapOrOverlapMs <= OVERLAP_WINDOW_MS;
  }
  return false;
}

export function mergeWorkoutLogCollections(
  baseLogs: readonly WorkoutLogRecord[],
  incomingLogs: readonly WorkoutLogRecord[],
  deletedIds: readonly string[] | ReadonlySet<string> = [],
  nowMs = Date.now()
): MergeWorkoutLogsResult {
  const deletedSet = deletedIds instanceof Set ? deletedIds : new Set(deletedIds);
  const logMap = new Map<string, WorkoutLogRecord>();
  let filteredCloudDeletion = false;

  const pickTitle = (winner?: Partial<WorkoutLogRecord> | null, other?: Partial<WorkoutLogRecord> | null) => {
    const w = String(winner?.program || winner?.title || '').trim();
    const o = String(other?.program || other?.title || '').trim();
    return w || o || '';
  };

  const normalizeCopy = (rawLog: WorkoutLogRecord): WorkoutLogRecord => {
    const copy: WorkoutLogRecord = { ...rawLog };
    const resolvedTitle = pickTitle(copy, null);
    if (resolvedTitle) {
      if (!copy.program) copy.program = resolvedTitle;
      if (!copy.title) copy.title = resolvedTitle;
    }
    return dropUndefinedKeys(copy);
  };

  const hasTelemetry = (exList?: readonly WorkoutExerciseRecord[]) =>
    Array.isArray(exList) && exList.some((e) => Boolean(e && e.healthTelemetry));

  const upsertLog = (l: WorkoutLogRecord) => {
    if (!l || !l.id) return;
    const lid = String(l.id);
    const gid = l.garminActivityId ? String(l.garminActivityId) : '';
    if (deletedSet.has(lid) || (gid && deletedSet.has(gid))) {
      filteredCloudDeletion = true;
      return;
    }
    const prev = logMap.get(lid);
    if (!prev) {
      logMap.set(lid, normalizeCopy(l));
      return;
    }
    const prevEd = Number(prev.userEditedAt || 0);
    const nextEd = Number(l.userEditedAt || 0);
    if (prevEd > nextEd) {
      const winnerTitle = pickTitle(prev, l);
      logMap.set(
        lid,
        dropUndefinedKeys({
          ...prev,
          program: winnerTitle || prev.program,
          title: winnerTitle || prev.title,
          garminActivityId: prev.garminActivityId || l.garminActivityId,
          healthSummary: prev.healthSummary || l.healthSummary,
          isCardioActivity: Boolean(prev.isCardioActivity || l.isCardioActivity),
        })
      );
    } else {
      const winnerTitle = pickTitle(l, prev);
      const merged: WorkoutLogRecord = {
        ...prev,
        ...l,
        program: winnerTitle || l.program || prev.program,
        title: winnerTitle || l.title || prev.title,
        garminActivityId: l.garminActivityId || prev.garminActivityId,
        healthSummary: l.healthSummary || prev.healthSummary,
        isCardioActivity: Boolean(l.isCardioActivity || prev.isCardioActivity),
        exercises:
          nextEd > prevEd
            ? l.exercises
            : hasTelemetry(l.exercises)
              ? l.exercises
              : hasTelemetry(prev.exercises)
                ? prev.exercises
                : l.exercises,
      };
      if (nextEd > prevEd) merged.userEditedAt = nextEd;
      else if (prevEd > 0 && !merged.userEditedAt) merged.userEditedAt = prevEd;
      logMap.set(lid, dropUndefinedKeys(merged));
    }
  };

  (Array.isArray(baseLogs) ? baseLogs : []).forEach(upsertLog);
  (Array.isArray(incomingLogs) ? incomingLogs : []).forEach(upsertLog);

  const appStrengthLogs: WorkoutLogRecord[] = [];
  for (const item of logMap.values()) {
    if (
      item &&
      !String(item.id || '').startsWith('garmin_') &&
      item.sourceChief !== 'garmin-tredict-guard' &&
      !item.isCardioActivity &&
      item.date
    ) {
      appStrengthLogs.push(item);
    }
  }

  for (const [k, item] of Array.from(logMap.entries())) {
    if (
      String(k).startsWith('garmin_') &&
      item &&
      item.date &&
      !item.isCardioActivity &&
      !item.userEditedAt
    ) {
      const matchedApp = appStrengthLogs.find((appItem) =>
        areSameDaySessionTimeWindow(item, appItem)
      );
      if (matchedApp) {
        if (!matchedApp.garminActivityId && item.garminActivityId) {
          matchedApp.garminActivityId = item.garminActivityId;
        }
        if (!matchedApp.healthSummary && item.healthSummary) {
          matchedApp.healthSummary = item.healthSummary;
        }
        logMap.delete(k);
      }
    }
  }

  return {
    mergedLogs: sortWorkoutLogsDesc(Array.from(logMap.values()), nowMs),
    filteredCloudDeletion,
  };
}

export function toSafeCloudSubDocId(rawId: unknown): string {
  const s = String(rawId || '')
    .trim()
    .replace(/[\/\\]/g, '_')
    .slice(0, 128);
  return !s || s === '.' || s === '..' ? '' : s;
}

export function stripWorkoutLogCloudEnvelope(rawLog: unknown): WorkoutLogRecord | null {
  if (!rawLog || typeof rawLog !== 'object' || Array.isArray(rawLog)) return null;
  const copy = { ...(rawLog as Record<string, unknown>) };
  delete copy.deleted;
  delete copy.syncSeal;
  delete copy.serverUpdatedAt;
  delete copy.clientUpdatedAt;
  delete copy.updatedAt;
  return dropUndefinedKeys(copy) as unknown as WorkoutLogRecord;
}

function toCanonicalSortedValue(val: unknown, depth = 0): unknown {
  if (val === null || val === undefined || typeof val !== 'object') return val;
  if (depth > 20) return val;
  if (Array.isArray(val)) {
    return val.map((item) => (item === undefined ? null : toCanonicalSortedValue(item, depth + 1)));
  }
  const sortedObj: Record<string, unknown> = {};
  for (const k of Object.keys(val as Record<string, unknown>).sort()) {
    const v = (val as Record<string, unknown>)[k];
    if (v === undefined) continue;
    const normalized = toCanonicalSortedValue(v, depth + 1);
    if (normalized !== undefined) sortedObj[k] = normalized;
  }
  return sortedObj;
}

export function computeCanonicalWorkoutLogSig(logObj: unknown): string {
  const clean = stripWorkoutLogCloudEnvelope(logObj);
  if (!clean) return '';
  try {
    return JSON.stringify(toCanonicalSortedValue(clean, 0)) || '';
  } catch {
    return '';
  }
}

export function computeWorkoutLogsCloudDiff(
  logs: readonly WorkoutLogRecord[],
  knownSigs: Readonly<Record<string, string>>,
  deletedIds: readonly string[] | ReadonlySet<string> = [],
  nowMs = Date.now()
): WorkoutCloudDiffResult {
  const cleanLogs = (Array.isArray(logs) ? logs : []).map((l) => dropUndefinedKeys({ ...l }));
  const activeDocIds = new Set<string>();
  const upserts: WorkoutCloudItemPayload[] = [];
  let unchangedCount = 0;

  for (const log of cleanLogs) {
    if (!log || !log.id) continue;
    const docId = toSafeCloudSubDocId(log.id);
    if (!docId) continue;
    activeDocIds.add(docId);
    const sig = computeCanonicalWorkoutLogSig(log);
    if (sig && knownSigs[docId] === sig) {
      unchangedCount++;
    } else {
      const ts = Math.max(nowMs, Number(log.userEditedAt || log.updatedAt || log.timestamp || 0));
      const envelope = stripWorkoutLogCloudEnvelope(log) || {};
      upserts.push({
        docId,
        logId: String(log.id),
        sig,
        payload: dropUndefinedKeys({
          ...envelope,
          id: String(log.id),
          updatedAt: ts,
          deleted: false,
        }),
      });
    }
  }

  const tombstones: WorkoutCloudItemPayload[] = [];
  const delList = deletedIds instanceof Set ? Array.from(deletedIds) : deletedIds;
  for (const rawDelId of delList) {
    const docId = toSafeCloudSubDocId(rawDelId);
    if (!docId || activeDocIds.has(docId)) continue;
    if (knownSigs[docId] === '__DELETED__') continue;
    tombstones.push({
      docId,
      logId: String(rawDelId),
      sig: '__DELETED__',
      payload: { id: String(rawDelId), deleted: true, updatedAt: nowMs },
    });
  }

  return { upserts, tombstones, unchangedCount, cleanLogs };
}

export function applyIncrementalWorkoutItemsFromCloud(
  localLogs: readonly WorkoutLogRecord[],
  itemDocs: readonly { id?: string; data?: Record<string, unknown> }[],
  knownSigsInput: Readonly<Record<string, string>>,
  deletedIdsInput: readonly string[] | ReadonlySet<string> = [],
  options: {
    nowMs?: number;
    bodyweightKg?: number;
    lastPullAt?: number;
    sanitizeLogs?: (logs: unknown) => WorkoutLogRecord[];
  } = {}
): ApplyIncrementalCloudResult & {
  nextKnownSigs: Record<string, string>;
  nextDeletedIds: string[];
} {
  const nowMs = options.nowMs ?? Date.now();
  const bwKg = options.bodyweightKg ?? DEFAULT_BODYWEIGHT_KG;
  const knownSigs: Record<string, string> = { ...knownSigsInput };
  const deletedSet = new Set<string>(
    deletedIdsInput instanceof Set ? deletedIdsInput : deletedIdsInput
  );
  const incomingLogs: WorkoutLogRecord[] = [];
  let appliedDeletions = 0;
  let maxUpdatedAt = Number(options.lastPullAt || 0);

  for (const entry of itemDocs) {
    const data =
      entry && entry.data && typeof entry.data === 'object'
        ? entry.data
        : (entry as Record<string, unknown>);
    if (!data) continue;
    const rawId = String(data.id || entry.id || '').trim();
    const docId = toSafeCloudSubDocId(rawId);
    if (!docId) continue;
    const itemTs = Number(data.updatedAt || data.clientUpdatedAt || 0);
    if (itemTs > maxUpdatedAt) maxUpdatedAt = itemTs;

    if (data.deleted === true) {
      deletedSet.add(rawId);
      if (data.garminActivityId) deletedSet.add(String(data.garminActivityId));
      knownSigs[docId] = '__DELETED__';
      appliedDeletions++;
    } else {
      const cleanLog = stripWorkoutLogCloudEnvelope({ ...data, id: rawId });
      if (cleanLog && cleanLog.id) {
        incomingLogs.push(cleanLog);
        knownSigs[docId] = computeCanonicalWorkoutLogSig(cleanLog);
      }
    }
  }

  const mergeRes = mergeWorkoutLogCollections(localLogs, incomingLogs, deletedSet, nowMs);
  let mergedLogs = options.sanitizeLogs
    ? options.sanitizeLogs(mergeRes.mergedLogs)
    : mergeRes.mergedLogs;

  let normalizedCloudLogs = false;
  mergedLogs = mergedLogs.map((logItem) => {
    const rec = recalculateWorkoutLogMetrics(logItem, bwKg);
    if (rec.unitCorruptionFixed) normalizedCloudLogs = true;
    return rec.log;
  });

  const mergedActiveDocIds = new Set<string>();
  mergedLogs.forEach((m) => {
    const docId = m?.id ? toSafeCloudSubDocId(m.id) : '';
    if (docId) mergedActiveDocIds.add(docId);
  });
  const incomingIdSet = new Set(incomingLogs.map((l) => toSafeCloudSubDocId(l.id)));

  if (!normalizedCloudLogs) {
    mergedLogs.forEach((m) => {
      const docId = m?.id ? toSafeCloudSubDocId(m.id) : '';
      if (docId && incomingIdSet.has(docId)) {
        knownSigs[docId] = computeCanonicalWorkoutLogSig(m);
      }
    });
  }
  for (const existingDocId of Object.keys(knownSigs)) {
    if (knownSigs[existingDocId] === '__DELETED__') continue;
    if (!mergedActiveDocIds.has(existingDocId)) {
      delete knownSigs[existingDocId];
    }
  }

  const nextPullAt = Math.max(maxUpdatedAt, nowMs);
  return {
    mergedLogs,
    appliedUpserts: incomingLogs.length,
    appliedDeletions,
    nextPullAt,
    filteredCloudDeletion: mergeRes.filteredCloudDeletion,
    normalizedCloudLogs,
    nextKnownSigs: knownSigs,
    nextDeletedIds: Array.from(deletedSet).slice(-250),
  };
}

export function sanitizeCsvCell(val: unknown): string {
  let str = String(val === null || val === undefined ? '' : val);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = "'" + str;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export function exportWorkoutLogsCsv(logs: readonly WorkoutLogRecord[]): string {
  const headers = [
    'Tarih',
    'Program',
    'Mekan_Tipi',
    'Salon_Adi',
    'Sure_Dk',
    'RPE',
    'Toplam_Tonaj_Kg',
    'Egzersiz',
    'Ekipman',
    'Kas_Grubu',
    'Set_No',
    'Kilo_Kg',
    'Tekrar',
    'Hacim_Kg',
    'Durum',
  ];
  const rows = [headers.join(',')];

  for (const l of logs) {
    const date = sanitizeCsvCell(l.dateFormatted || l.date);
    const prog = sanitizeCsvCell(l.program || l.title || '');
    const locType = sanitizeCsvCell(
      l.locationType === 'salon'
        ? 'Spor Salonu'
        : l.locationType === 'ev'
          ? 'Ev'
          : l.locationType === 'acik_hava'
            ? 'Açık Hava'
            : 'Diğer'
    );
    const locName = sanitizeCsvCell(
      l.locationName || (l.locationType === 'ev' ? 'Ev' : 'Salon')
    );
    const dur = sanitizeCsvCell(l.duration ?? '');
    const rpe = sanitizeCsvCell(l.rpe ?? '');
    const totalVol = Number(l.totalVolumeKg) || 0;

    if (l.exercises && l.exercises.length > 0) {
      for (const ex of l.exercises) {
        const exName = sanitizeCsvCell(ex.name || '');
        const equip = sanitizeCsvCell(ex.equipment || '');
        const muscle = sanitizeCsvCell(ex.muscle || '');
        const setsArr = Array.isArray(ex.sets) ? ex.sets : [];
        if (setsArr.length > 0) {
          for (const st of setsArr) {
            const setNo = Number(st.setNo) || 1;
            const isDone = Boolean(st.completed);
            const w = isDone ? Number(st.weight) || 0 : 0;
            const r = isDone ? Number(st.reps) || 0 : 0;
            const v = isDone ? w * r : 0;
            const status = isDone ? '"Tamamlandı"' : '"Atlandı"';
            rows.push(
              [date, prog, locType, locName, dur, rpe, totalVol, exName, equip, muscle, setNo, w, r, v, status].join(
                ','
              )
            );
          }
        } else {
          rows.push(
            [date, prog, locType, locName, dur, rpe, totalVol, exName, equip, muscle, 1, 0, 0, 0, '"Atlandı"'].join(
              ','
            )
          );
        }
      }
    } else {
      rows.push(
        [date, prog, locType, locName, dur, rpe, totalVol, sanitizeCsvCell('Genel'), '""', '""', 1, 0, 0, 0, '"Tamamlandı"'].join(
          ','
        )
      );
    }
  }

  return '\uFEFF' + rows.join('\r\n');
}

export function calculateStreakForLogs(
  logs: readonly Partial<WorkoutLogRecord>[],
  nowMs = Date.now()
): number {
  let streak = 0;
  const uniqueDates = Array.from(
    new Set(logs.map((l) => toIsoDatePart(l.date)).filter(Boolean))
  );
  const dateSet = new Set(uniqueDates);
  const checkDate = new Date(nowMs);
  for (let i = 0; i < 30; i++) {
    const dateStr = toLocalYmdString(checkDate);
    if (dateSet.has(dateStr)) {
      streak++;
    } else if (i > 0) {
      break;
    }
    checkDate.setUTCDate(checkDate.getUTCDate() - 1);
  }
  return streak;
}

export function stripHistoryEmojis(str: unknown): string {
  return String(str || '')
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function formatHistoryDateShortTR(rawDate: unknown, fallbackTs?: unknown): string {
  const rawStr = stripHistoryEmojis(rawDate);
  if (rawStr) {
    const ymdMatch = rawStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (ymdMatch?.[1] && ymdMatch[2] && ymdMatch[3]) {
      const mIdx = Number(ymdMatch[2]) - 1;
      const mName = HISTORY_MONTHS_SHORT_TR[mIdx];
      if (mName) {
        return `${Number(ymdMatch[3])} ${mName} ${ymdMatch[1]}`;
      }
    }
    if (/^\d{4}-\d{2}-\d{2}T/.test(rawStr)) {
      const isoDt = new Date(rawStr);
      if (!Number.isNaN(isoDt.getTime())) {
        const mName = HISTORY_MONTHS_SHORT_TR[isoDt.getUTCMonth()] ?? '';
        return `${isoDt.getUTCDate()} ${mName} ${isoDt.getUTCFullYear()}`;
      }
    }
    const dotMatch = rawStr.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})/);
    if (dotMatch?.[1] && dotMatch[2] && dotMatch[3]) {
      const mIdx = Number(dotMatch[2]) - 1;
      const mName = HISTORY_MONTHS_SHORT_TR[mIdx];
      if (mName) {
        return `${Number(dotMatch[1])} ${mName} ${dotMatch[3]}`;
      }
    }
    const trNoTime = rawStr.replace(/\s*[•·,-]?\s*\d{1,2}:\d{2}(:\d{2})?.*$/, '').trim();
    const trTextMatch = trNoTime.match(/^(\d{1,2})\s+([A-Za-zÇŞĞÖÜıİçşğöü]+)\s+(\d{4})$/);
    if (trTextMatch?.[1] && trTextMatch[2] && trTextMatch[3]) {
      const mKey = trTextMatch[2].replace(/[İIı]/g, 'i').toLowerCase();
      const shortM = HISTORY_MONTH_FULL_TO_SHORT_TR[mKey] || trTextMatch[2];
      return `${Number(trTextMatch[1])} ${shortM} ${trTextMatch[3]}`;
    }
    const parsedDt = new Date(rawStr);
    if (!Number.isNaN(parsedDt.getTime())) {
      const mName = HISTORY_MONTHS_SHORT_TR[parsedDt.getUTCMonth()] ?? '';
      return `${parsedDt.getUTCDate()} ${mName} ${parsedDt.getUTCFullYear()}`;
    }
  }
  const tsNum = Number(fallbackTs);
  if (Number.isFinite(tsNum) && tsNum > 0) {
    const tsDt = new Date(tsNum);
    if (!Number.isNaN(tsDt.getTime())) {
      const mName = HISTORY_MONTHS_SHORT_TR[tsDt.getUTCMonth()] ?? '';
      return `${tsDt.getUTCDate()} ${mName} ${tsDt.getUTCFullYear()}`;
    }
  }
  return rawStr || '';
}

function normalizeHistoryTextKey(str: unknown): string {
  return String(str || '')
    .replace(/[İIı]/g, 'i')
    .toLowerCase()
    .replace(/\u0307/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function cleanHistorySessionTitle(rawTitle: unknown): string {
  let s = stripHistoryEmojis(String(rawTitle || '').replace(/\s*\([^)]*\)/g, ''));
  const colonParts = s.split(/\s*:\s*/);
  if (colonParts.length >= 2) {
    const deduped: string[] = [];
    for (const part of colonParts) {
      const t = part.trim();
      if (!t) continue;
      const prevNorm = deduped.length ? normalizeHistoryTextKey(deduped[deduped.length - 1]) : '';
      if (normalizeHistoryTextKey(t) !== prevNorm) deduped.push(t);
    }
    s = deduped.join(': ');
  }
  return s.replace(/\s+/g, ' ').trim() || 'Antrenman Seansı';
}

export function getCanonicalHistoryLocation(
  log: Partial<WorkoutLogRecord> | null | undefined
): HistoryLocationSummary {
  const raw =
    stripHistoryEmojis(
      log &&
        (log.locationName ||
          (log.locationType === 'ev'
            ? 'Ev'
            : log.locationType === 'acik_hava'
              ? 'Açık Hava'
              : 'Spor Salonu'))
    ) || 'Spor Salonu';
  const key = normalizeHistoryTextKey(raw) || 'spor salonu';
  let label = raw;
  if (key === 'ev') label = 'Ev';
  else if (key === 'spor salonu' || key === 'salon') label = 'Spor Salonu';
  else if (
    key === 'acik hava' ||
    key === 'acik hava / park' ||
    key === 'açık hava' ||
    key === 'açık hava / park'
  ) {
    label = 'Açık Hava';
  } else {
    label = raw
      .split(' ')
      .map((w) =>
        w ? w.charAt(0).toLocaleUpperCase('tr-TR') + w.slice(1).toLocaleLowerCase('tr-TR') : ''
      )
      .join(' ');
  }
  return { key, label };
}

export function isHistoryCardioSession(
  log: Partial<WorkoutLogRecord> | null | undefined,
  computedVolKg?: number,
  catalog: readonly CatalogExercise[] = getBaseExercises()
): boolean {
  if (!log || typeof log !== 'object') return false;
  if (log.isCardioActivity === true) return true;
  const exs = Array.isArray(log.exercises) ? log.exercises : [];
  if (
    exs.length > 0 &&
    exs.every(
      (ex) =>
        ex &&
        (isExerciseCardioMinutes(ex, catalog) || /^cond_/.test(String(ex.id || ex.exId || '')))
    )
  ) {
    return true;
  }
  const vol = Number(computedVolKg ?? log.totalVolumeKg ?? 0) || 0;
  const reps = Number(log.totalRepsCompleted) || 0;
  if (
    vol === 0 &&
    reps === 0 &&
    /yürüyüş|koşu|kürek|kardiyo|walking|running|rowing|bisiklet/i.test(
      String(log.program || log.title || '')
    )
  ) {
    return true;
  }
  return false;
}

export function formatHistoryCompactMinutes(
  log: Partial<WorkoutLogRecord> | null | undefined,
  catalog: readonly CatalogExercise[] = getBaseExercises()
): string {
  if (!log || typeof log !== 'object') return '';
  const durMinNum = Number(log.duration ?? log.durationMin);
  if (Number.isFinite(durMinNum) && durMinNum > 0) {
    return `${Math.round(durMinNum)} dk`;
  }
  const durSecNum = Number(log.durationSecs);
  if (Number.isFinite(durSecNum) && durSecNum > 0) {
    return `${Math.max(1, Math.round(durSecNum / 60))} dk`;
  }
  const rawFmt = String(log.durationFormatted || '').trim();
  if (rawFmt) {
    const hmsMatch = rawFmt.match(/^(\d+):(\d{2}):(\d{2})$/);
    if (hmsMatch) {
      const mins =
        Number(hmsMatch[1]) * 60 + Number(hmsMatch[2]) + (Number(hmsMatch[3]) >= 30 ? 1 : 0);
      if (mins > 0) return `${mins} dk`;
    }
    const msMatch = rawFmt.match(/^(\d+):(\d{2})$/);
    if (msMatch) {
      const mins = Number(msMatch[1]) + (Number(msMatch[2]) >= 30 ? 1 : 0);
      return `${Math.max(1, mins)} dk`;
    }
  }
  if (Array.isArray(log.exercises)) {
    let cardioMinsSum = 0;
    for (const ex of log.exercises) {
      const isCardioEx =
        isExerciseCardioMinutes(ex, catalog) || /^cond_/.test(String(ex?.id || ex?.exId || ''));
      if (isCardioEx && Array.isArray(ex.sets)) {
        for (const st of ex.sets) {
          if (st.completed !== false) cardioMinsSum += Number(st.reps) || 0;
        }
      }
    }
    if (cardioMinsSum > 0) return `${Math.round(cardioMinsSum)} dk`;
  }
  return '';
}

export function buildHistoryCardSummary(
  log: WorkoutLogRecord,
  bodyweightKg = DEFAULT_BODYWEIGHT_KG,
  catalog: readonly CatalogExercise[] = getBaseExercises()
): HistoryCardSummary {
  let logVol = Number(log.totalVolumeKg) || 0;
  if (logVol === 0 && Array.isArray(log.exercises)) {
    for (const ex of log.exercises) {
      if (Array.isArray(ex.sets)) {
        for (const st of ex.sets) {
          if (st.completed || parseNonNegInt(st.reps) > 0) {
            logVol += calculateExerciseSetVolume(ex, st.weight, st.reps, bodyweightKg, catalog);
          }
        }
      }
    }
  }

  const durCompact = formatHistoryCompactMinutes(log, catalog);
  const isCardio = isHistoryCardioSession(log, logVol, catalog);
  const inlineParts: string[] = [];

  if (isCardio) {
    const hs = log.healthSummary || log.summary || {};
    let avgHr = Number(hs.heartrateAvg || hs.heartrate || log.avgHeartrate || 0);
    if (avgHr === 0 && Array.isArray(log.exercises)) {
      const hrVals = log.exercises
        .map((ex) => Number(ex?.healthTelemetry?.avgHeartrate || 0))
        .filter((v) => v > 0);
      if (hrVals.length > 0) avgHr = hrVals.reduce((a, b) => a + b, 0) / hrVals.length;
    }
    const calVal = Number(hs.calories || log.calories || 0);
    const distM = Number(hs.distanceMeters || 0);
    const stepsVal = Number(hs.steps || 0);
    if (avgHr > 0) inlineParts.push(`${Math.round(avgHr)} bpm`);
    if (calVal > 0) inlineParts.push(`${Math.round(calVal)} kcal`);
    if (durCompact) inlineParts.push(durCompact);
    if (distM > 0) {
      inlineParts.push(distM >= 1000 ? `${(distM / 1000).toFixed(2)} km` : `${Math.round(distM)} m`);
    }
    if (stepsVal > 0) inlineParts.push(`${Math.round(stepsVal).toLocaleString('tr-TR')} adım`);
    if (inlineParts.length === 0) inlineParts.push('Kardiyo');
  } else {
    inlineParts.push(
      logVol > 0 ? `${Math.round(logVol).toLocaleString('tr-TR')} kg` : 'Vücut Ağırlığı'
    );
    const setsCnt = Number(log.totalSetsCompleted || 0);
    const repsCnt = Number(log.totalRepsCompleted || 0);
    if (setsCnt > 0) {
      inlineParts.push(repsCnt > 0 ? `${setsCnt} Set (${repsCnt} Tk)` : `${setsCnt} Set`);
    }
    if (durCompact) inlineParts.push(durCompact);
  }

  const loc = getCanonicalHistoryLocation(log);
  return {
    id: log.id,
    title: cleanHistorySessionTitle(log.program || log.title || 'Antrenman Seansı'),
    displayDate: formatHistoryDateShortTR(log.date || log.dateFormatted, log.timestamp),
    locationKey: loc.key,
    locationLabel: loc.label,
    isCardio,
    totalVolumeKg: Math.round(logVol),
    statsInlineText: inlineParts.join(' · '),
    cleanNote: stripHistoryEmojis(log.notes),
  };
}

export function formatSetWeightDisplay(isBw: boolean, weight: unknown): string {
  if (isBw) {
    const numW = Number.parseFloat(String(weight ?? ''));
    if (!Number.isNaN(numW) && numW > 0) {
      return `BW +${numW}k`;
    }
    return 'BW';
  }
  if (weight !== '' && weight !== null && weight !== undefined && !Number.isNaN(Number(weight))) {
    return `${weight} kg`;
  }
  return '- kg';
}

export function formatSetMetricDisplay(
  exOrMode: ClassifiableExerciseInput | MetricMode | boolean | string | null | undefined,
  reps: unknown,
  catalog: readonly CatalogExercise[] = getBaseExercises()
): string {
  let mode: MetricMode = 'reps';
  if (exOrMode === true || exOrMode === 'time_sec') mode = 'time_sec';
  else if (exOrMode === 'cardio_min') mode = 'cardio_min';
  else if (
    exOrMode !== false &&
    exOrMode !== null &&
    exOrMode !== undefined &&
    exOrMode !== 'reps'
  ) {
    mode = getExerciseMetricMode(exOrMode as ClassifiableExerciseInput | string, catalog);
  }

  if (mode === 'cardio_min') {
    const numMin = Number.parseInt(String(reps ?? ''), 10);
    return `${!Number.isNaN(numMin) && numMin > 0 ? numMin : 20} dk`;
  }
  if (mode === 'time_sec') {
    const numSecs = Number.parseInt(String(reps ?? ''), 10);
    return `${!Number.isNaN(numSecs) && numSecs > 0 ? numSecs : 30} sn`;
  }
  if (reps !== '' && reps !== null && reps !== undefined && !Number.isNaN(Number(reps))) {
    return `${reps} tk`;
  }
  return '- tk';
}

export function formatPerformancePill(
  ex: ClassifiableExerciseInput | string | null | undefined,
  weight: unknown,
  reps: unknown,
  catalog: readonly CatalogExercise[] = getBaseExercises()
): string {
  const mode = getExerciseMetricMode(ex, catalog);
  const isTime = mode === 'time_sec';
  const isCardio = mode === 'cardio_min';
  const isBw = isExerciseBodyweight(ex, catalog);
  const w = parseNonNegNumber(weight);
  const defaultMetric = isCardio ? 20 : isTime ? 30 : 10;
  const parsedR = Number.parseInt(String(reps ?? ''), 10);
  const r = !Number.isNaN(parsedR) && parsedR > 0 ? parsedR : defaultMetric;

  if (isCardio) return `${r}dk`;
  const loadPart = isBw ? (w > 0 ? `BW(+${w}k)` : 'BW') : `${w}kg`;
  const metricPart = isTime ? `${r}sn` : `${r}tk`;
  return `${loadPart} × ${metricPart}`;
}
