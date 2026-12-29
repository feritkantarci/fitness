const DAY_MS = 86_400_000;
const OVERLAP_MERGE_WINDOW_MS = 45 * 60 * 1000;
const DEFAULT_MAX_AGE_DAYS = 7;
const DEFAULT_USER_BODYWEIGHT_KG = 75;
const WATCH_VAULT_KEY = '__watchVault';

export const TR_MONTHS_SHORT = [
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

function normMetricKey(str: unknown): string {
  return String(str ?? '')
    .replace(/[İIı]/g, 'i')
    .toLowerCase()
    .replace(/\u0307/g, '')
    .trim();
}

const RAW_ACADEMIC_BODYWEIGHT_RATIOS: Readonly<Record<string, number>> = {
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
};

const ACADEMIC_BODYWEIGHT_RATIOS: ReadonlyArray<readonly [string, number]> = Object.entries(
  RAW_ACADEMIC_BODYWEIGHT_RATIOS
).map(([key, ratio]) => [normMetricKey(key), ratio] as const);

const CARDIO_MINUTES_KEYWORDS = [
  'indoor_row',
  'indoor row',
  'ergometre',
  'kürek çekme',
  'tempolu yürüyüş',
  'doğa yürüyüşü',
  'koşu bandı',
  'treadmill',
  'cardio_bike',
  'bisiklet',
].map(normMetricKey);

const TIME_EXCLUSION_NAME_KEYWORDS = [
  'dambıl geçiş',
  'dambıl çekiş',
  'pull-through',
  'pass-through',
  'walk-out',
].map(normMetricKey);

const TIME_BASED_KEYWORDS = [
  'plank',
  'hollow',
  'carry',
  'farmers_walk',
  'suitcase_carry',
  'waiter',
  'cross_body_carry',
  'taşıma',
  'çiftçi yürüyüşü',
  'bavul',
  'dead hang',
  'wall sit',
  'l-sit',
  'izometrik',
].map(normMetricKey);

const BODYWEIGHT_KEYWORDS = [
  'şınav',
  'push-up',
  'pushup',
  'barfiks',
  'pull-up',
  'pullup',
  'chin-up',
  'chinup',
  'dips',
  'air squat',
  'jump squat',
  'glute bridge',
  'hollow body',
  'plank',
  'burpee',
  'mountain climber',
  'hanging knee',
  'barda dize',
  'sissy squat',
].map(normMetricKey);

export type MetricMode = 'reps' | 'time_sec' | 'cardio_min';
export type OpenCardioType = 'cond_walking' | 'cond_running' | 'cond_indoor_row';

export interface GarminClassifiableExercise {
  id: string;
  name: string;
  primaryMuscles?: readonly string[];
  secondaryMuscles?: readonly string[];
  fitCategory?: string;
  fitName?: string;
  fitNote?: string;
  garminMatchType?: string;
  equipment?: string;
  isTimeBased?: boolean;
  isCardioMinutes?: boolean;
  trackingType?: string;
  metricUnit?: string;
  tags?: readonly string[];
}

export interface GarminExerciseMatchClassification {
  matchType: 'exact_verified' | 'unmapped_noted';
  fitCategory: string;
  fitName?: string;
  note: string;
}

export interface TredictStrengthStep {
  intensityType: 'active';
  durationType: 'repetitions' | 'time';
  duration: number;
  exerciseCategory: string;
  exerciseName?: string;
  exerciseRepetitions?: number;
  exerciseWeight?: number;
  targets: {
    heartrate: {
      value: number;
    };
  };
  note: string;
}

export interface OpenCardioWorkoutStep {
  intensityType: 'active';
  durationType: 'open';
  duration?: undefined;
  distance?: undefined;
  note: string;
}

export interface OpenCardioWorkoutPayload {
  calendarDate: string;
  title: string;
  trainingType: 'planned';
  sportType: 'walking' | 'running' | 'misc';
  subSportType: 'walking' | 'treadmill' | 'indoor_rowing';
  notes: string;
  steps: OpenCardioWorkoutStep[];
}

export interface WatchHealthTelemetry {
  avgHr: number | null;
  maxHr: number | null;
  hrr: number | null;
  durationSec: number | null;
  calories: number | null;
}

export interface WatchRoundInput {
  roundIndex?: number;
  setType?: string;
  type?: string;
  startTime?: string | null;
  exerciseCategory?: string;
  exerciseName?: string;
  note?: string;
  repetitions?: number;
  weight?: number;
  duration?: number;
  heartrate?: number;
  heartrateMax?: number;
  heartrateRecovery?: number;
}

export interface WatchSummaryInput {
  duration?: number;
  durationMoving?: number;
  durationSets?: number;
  durationTotal?: number;
  calories?: number;
  heartrate?: number;
  averageHR?: number;
  heartrateMax?: number;
  maxHR?: number;
  distance?: number;
  exerciseSetCount?: number;
}

export interface WatchActivityInput {
  id: string;
  date: string;
  title?: string;
  sportType?: string;
  subSportType?: string;
  summary?: WatchSummaryInput;
  rounds?: readonly WatchRoundInput[];
}

export interface ManifestPlannedExercise {
  originalId: string;
  originalName: string;
  primaryMuscles?: readonly string[];
  secondaryMuscles?: readonly string[];
  plannedSets: number;
  plannedReps: number;
  plannedWeight?: number;
  equipment?: string;
  isTimeBased?: boolean;
  isBodyweight?: boolean;
  isCardioMinutes?: boolean;
  metricMode?: MetricMode;
  fitCategory?: string;
  fitName?: string;
  fitNote?: string;
}

export interface WatchWorkoutManifest {
  manifestId?: string;
  activityId?: string | null;
  title?: string;
  sentAt?: string;
  plannedExercises: readonly ManifestPlannedExercise[];
}

export interface SessionSetRecord {
  setNo: number;
  weight: number;
  reps: number;
  completed: boolean;
  volume: number;
  isBodyweight?: boolean;
  isTimeBased?: boolean;
  isCardioMinutes?: boolean;
  durationSec?: number;
  heartrate?: number;
  heartrateMax?: number;
  watchStartTime?: string | null;
}

export interface SessionExerciseRecord {
  id: string;
  name: string;
  primaryMuscles?: readonly string[];
  secondaryMuscles?: readonly string[];
  metricMode?: MetricMode;
  isBodyweight?: boolean;
  isTimeBased?: boolean;
  isCardioMinutes?: boolean;
  isExtraUnplanned?: boolean;
  sets: SessionSetRecord[];
  completedSets?: number;
  completedSetsCount?: number;
  maxWeight?: number;
  exerciseVolume?: number;
  healthTelemetry?: WatchHealthTelemetry;
}

export interface ExistingWorkoutSession {
  id: string;
  date: string;
  timestamp?: number;
  startTimeMs?: number;
  endTimeMs?: number;
  duration?: number;
  durationSecs?: number;
  program?: string;
  title?: string;
  garminActivityId?: string;
  sourceChief?: string;
  isCardioActivity?: boolean;
  totalVolumeKg?: number;
  totalSetsCompleted?: number;
  totalRepsCompleted?: number;
  totalIsometricSecsCompleted?: number;
  healthSummary?: WatchHealthTelemetry;
  exercises: SessionExerciseRecord[];
}

export interface MergeWatchHealthOptions {
  nowMs?: number;
  maxAgeDays?: number;
  userBodyweightKg?: number;
}

export interface MergeWatchHealthResult {
  status: 'skipped_stale' | 'merged_existing' | 'created_new';
  reason?: string;
  sessions: ExistingWorkoutSession[];
  mergedSession: ExistingWorkoutSession | null;
  extraLapsCount: number;
}

export interface PruneManifestsResult {
  manifests: Record<string, unknown>;
  removedKeys: string[];
  changed: boolean;
}

export interface ScheduleExerciseEntry {
  id?: string;
  exerciseId?: string;
  name?: string;
  sets?: number;
  targetSets?: number;
  reps?: number | string;
  targetReps?: number | string;
  weight?: number;
  targetWeight?: number;
  rest?: number;
  restSec?: number;
  openDuration?: boolean;
  durationMin?: number;
  distanceMeters?: number;
  targetHeartrate?: number;
}

export interface ScheduleSlotEntry {
  id?: string;
  title?: string;
  rest?: boolean;
  assignedDate?: string;
  assignedDateYMD?: string;
  exercises?: readonly ScheduleExerciseEntry[];
  customWorkout?: {
    id?: string;
    title?: string;
    exercises?: readonly ScheduleExerciseEntry[];
  };
  extraCardioSessions?: readonly ScheduleExerciseEntry[];
}

export interface UnifiedScheduleDay {
  dayNumber: number;
  calendarDate: string;
  dateKey: string;
  title: string;
  exercises: ScheduleExerciseEntry[];
  extraCardioSessions: ScheduleExerciseEntry[];
  source: 'dateSchedule' | 'weeklySchedule' | 'nextWeeklySchedule';
}

export interface ResolveUnifiedScheduleParams {
  dateSchedule?: Readonly<Record<string, ScheduleSlotEntry | null | undefined>>;
  weeklySchedule?: Readonly<Record<string, ScheduleSlotEntry | null | undefined>>;
  nextWeeklySchedule?: Readonly<Record<string, ScheduleSlotEntry | null | undefined>>;
  startIsoDate: string;
  days?: number;
}

export interface ResolveUnifiedScheduleResult {
  multiDays: UnifiedScheduleDay[];
  cancelledDates: string[];
}

interface ActiveRoundNormalized {
  roundIndex: number;
  startTime: string | null;
  startTimeMs: number | null;
  endTimeMs: number | null;
  exerciseCategory: string;
  exerciseName?: string;
  note: string;
  repetitions: number;
  weight: number;
  duration: number;
  heartrate: number | null;
  heartrateMax: number | null;
  hrRecovery: number | null;
}

function roundToOneDecimal(val: number): number {
  return Math.round(val * 10) / 10;
}

function positiveRoundedOrNull(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(val);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n);
}

function cloneDeep<T>(value: T): T {
  if (value === null || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => cloneDeep(item)) as unknown as T;
  }
  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    out[key] = cloneDeep(val);
  }
  return out as T;
}

function inferCategoryFromPrimaryMuscle(primaryMuscles?: readonly string[]): string {
  const p = primaryMuscles?.[0] ?? '';
  switch (p) {
    case 'chest':
      return 'bench_press';
    case 'back':
      return 'row';
    case 'shoulders':
      return 'shoulder_press';
    case 'biceps':
      return 'curl';
    case 'triceps':
      return 'triceps_extension';
    case 'quads':
      return 'squat';
    case 'hamstrings':
      return 'deadlift';
    case 'glutes':
      return 'hip_raise';
    case 'calves':
    case 'calves_grip':
      return 'calf_raise';
    case 'core':
      return 'core';
    default:
      return 'total_body';
  }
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

function isExerciseCardioMinutes(ex: {
  id?: string;
  name?: string;
  metricMode?: MetricMode;
  isCardioMinutes?: boolean;
  metricUnit?: string;
  trackingType?: string;
}): boolean {
  if (ex.metricMode === 'cardio_min' || ex.isCardioMinutes === true) return true;
  const metricUnit = normMetricKey(ex.metricUnit);
  const trackingType = normMetricKey(ex.trackingType);
  if (metricUnit === 'min' || trackingType === 'cardio_min' || trackingType === 'minutes') {
    return true;
  }
  const id = normMetricKey(ex.id);
  const name = normMetricKey(ex.name);
  if (
    id.startsWith('bw_') ||
    id.includes('farmers_walk') ||
    id.includes('walking_lunge') ||
    id.includes('high_knee') ||
    id.includes('jump_rope') ||
    id.includes('jumping_jack') ||
    name.includes(normMetricKey('çiftçi yürüyüşü')) ||
    name.includes(normMetricKey('walking lunge'))
  ) {
    return false;
  }
  if (/^cond_/.test(id)) return true;
  return CARDIO_MINUTES_KEYWORDS.some((kw) => id.includes(kw) || name.includes(kw));
}

function isExerciseTimeBased(ex: {
  id?: string;
  name?: string;
  metricMode?: MetricMode;
  isTimeBased?: boolean;
  isCardioMinutes?: boolean;
  metricUnit?: string;
  trackingType?: string;
}): boolean {
  if (ex.metricMode === 'time_sec') return true;
  if (ex.metricMode === 'reps' || isExerciseCardioMinutes(ex)) return false;
  if (ex.isTimeBased === true || ex.trackingType === 'time' || ex.trackingType === 'duration') {
    return true;
  }
  const id = normMetricKey(ex.id);
  const name = normMetricKey(ex.name);
  if (id.includes('plank_jack') || name.includes('plank jack') || name.includes('aç-kapa')) {
    return false;
  }
  if (
    /(pull_walkout|pass_through|pull_through)/.test(id) ||
    TIME_EXCLUSION_NAME_KEYWORDS.some((kw) => name.includes(kw))
  ) {
    return false;
  }
  return TIME_BASED_KEYWORDS.some((kw) => id.includes(kw) || name.includes(kw));
}

function resolveMetricMode(ex: {
  id?: string;
  name?: string;
  metricMode?: MetricMode;
  isTimeBased?: boolean;
  isCardioMinutes?: boolean;
  metricUnit?: string;
  trackingType?: string;
}): MetricMode {
  if (isExerciseCardioMinutes(ex)) return 'cardio_min';
  if (isExerciseTimeBased(ex)) return 'time_sec';
  return 'reps';
}

function resolveIsBodyweight(ex: {
  id?: string;
  name?: string;
  equipment?: string;
  isBodyweight?: boolean;
  trackingType?: string;
  tags?: readonly string[];
}): boolean {
  if (ex.isBodyweight === true) return true;
  if (ex.equipment && ex.equipment !== 'bodyweight') return false;
  if (ex.equipment === 'bodyweight' || ex.trackingType === 'bodyweight') return true;
  if (ex.tags?.includes('bodyweight')) return true;
  const id = normMetricKey(ex.id);
  if (id.startsWith('bw_')) return true;
  const name = normMetricKey(ex.name);
  return BODYWEIGHT_KEYWORDS.some((kw) => id.includes(kw) || name.includes(kw));
}

function resolveBwRatio(id: string, name: string): number {
  const nId = normMetricKey(id);
  const nName = normMetricKey(name);
  for (const [key, ratio] of ACADEMIC_BODYWEIGHT_RATIOS) {
    if (nId.includes(key) || nName.includes(key)) {
      return ratio;
    }
  }
  return 0.6;
}

function calculateCanonicalSetVolume(
  ex: {
    id: string;
    name: string;
    equipment?: string;
    isBodyweight?: boolean;
    isTimeBased?: boolean;
    isCardioMinutes?: boolean;
    metricMode?: MetricMode;
  },
  weight: number,
  repsOrSecs: number,
  userBodyweightKg: number
): number {
  const mode = resolveMetricMode(ex);
  if (mode === 'cardio_min' || repsOrSecs <= 0) return 0;

  const isBw = resolveIsBodyweight(ex);
  const effectiveLoad = isBw ? userBodyweightKg * resolveBwRatio(ex.id, ex.name) + weight : weight;

  if (mode === 'time_sec') {
    const eqReps = repsOrSecs / 3.5;
    return roundToOneDecimal(effectiveLoad * eqReps);
  }
  return roundToOneDecimal(effectiveLoad * repsOrSecs);
}

/**
 * Strips leading or trailing date prefixes/suffixes (e.g. `16 Kas • `, `2026-11-16 - `, `(16 Kas)`)
 * from a watch workout title.
 */
export function stripWatchTitleDate(title: string): string {
  if (!title) return '';
  let t = String(title).trim();
  const prefixRegex =
    /^(\d{1,2}\s+(?:Oca|Şub|Mar|Nis|May|Haz|Tem|Ağu|Eyl|Eki|Kas|Ara)|\d{1,2}[./]\d{1,2}(?:[./]\d{2,4})?|\d{4}-\d{2}-\d{2})\s*([•\-\–:]\s*)?/i;
  t = t.replace(prefixRegex, '').trim();
  t = t.replace(/\s*\(\s*\d{4}-\d{2}-\d{2}\s*\)\s*$/g, '');
  t = t.replace(
    /\s*\(\s*\d{1,2}\s+(?:Oca|Şub|Mar|Nis|May|Haz|Tem|Ağu|Eyl|Eki|Kas|Ara)\s*\)\s*$/gi,
    ''
  );
  t = t.replace(/\s*\(\s*\d{1,2}[./]\d{1,2}(?:[./]\d{2,4})?\s*\)\s*$/g, '');
  return t.trim();
}

/**
 * Formats a workout title with Turkish short date prefix (`DD Ay • [Program Adı]`).
 */
export function formatWatchWorkoutTitle(rawTitle: string, isoDate: string): string {
  let title = String(rawTitle || 'Çelik Kodu Antrenmanı').trim();
  if (!isoDate) return title;

  const isoMatch = String(isoDate).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!isoMatch?.[2] || !isoMatch[3]) {
    return title;
  }

  const m = Number.parseInt(isoMatch[2], 10);
  const d = Number.parseInt(isoMatch[3], 10);
  const monthName = TR_MONTHS_SHORT[(m || 1) - 1] ?? '';
  const datePrefix = `${d} ${monthName}`;

  title = stripWatchTitleDate(title);
  if (!title || title.toLowerCase() === 'çelik kodu') {
    title = 'Güç Seansı';
  }

  return `${datePrefix} • ${title}`;
}

/**
 * Classifies an exercise for Garmin/Tredict push: verified mapped exercises carry `fitName`,
 * while unmapped exercises omit `fitName` (`undefined`) and preserve the original Turkish name + `[id:...]` note.
 */
export function classifyGarminExerciseMatch(
  exercise: GarminClassifiableExercise
): GarminExerciseMatchClassification {
  const fitCategory = exercise.fitCategory || inferCategoryFromPrimaryMuscle(exercise.primaryMuscles);
  const hasExact = Boolean(exercise.fitName && exercise.garminMatchType !== 'unmapped_noted');
  const idTag = `[id:${exercise.id}]`;
  const trimmedFitNote = String(exercise.fitNote ?? '').trim();

  let note: string;
  if (trimmedFitNote) {
    const withName = trimmedFitNote.includes(exercise.name)
      ? trimmedFitNote
      : `${exercise.name} (${trimmedFitNote})`;
    note = withName.includes(idTag) ? withName : `${withName} ${idTag}`;
  } else {
    note = `${exercise.name} ${idTag}`;
  }

  if (!hasExact) {
    return {
      matchType: 'unmapped_noted',
      fitCategory,
      fitName: undefined,
      note,
    };
  }

  return {
    matchType: 'exact_verified',
    fitCategory,
    fitName: exercise.fitName,
    note,
  };
}

/**
 * Builds a single Tredict active strength step from a Çelik Kodu exercise.
 */
export function buildTredictStrengthStep(
  exercise: GarminClassifiableExercise,
  _targetSets: number,
  targetReps: number | string,
  targetWeightKg = 0
): TredictStrengthStep {
  const classified = classifyGarminExerciseMatch(exercise);
  const rawRepsStr = String(targetReps ?? '10');
  const repsVal = parseSingleRepCount(rawRepsStr, 10);
  const isTimeEx = isExerciseTimeBased(exercise) || /dk|sn|sec|min/i.test(rawRepsStr);
  const activeDurationSec = isTimeEx
    ? /dk|min/i.test(rawRepsStr)
      ? repsVal * 60
      : /sn|sec/i.test(rawRepsStr) || repsVal >= 20
        ? repsVal
        : repsVal * 60
    : Math.max(20, repsVal * 3);

  const step: TredictStrengthStep = {
    intensityType: 'active',
    durationType: isTimeEx ? 'time' : 'repetitions',
    duration: activeDurationSec,
    exerciseCategory: classified.fitCategory,
    targets: {
      heartrate: {
        value: isTimeEx ? 136 : 132,
      },
    },
    note: classified.note.slice(0, 200),
  };

  if (!isTimeEx) {
    step.exerciseRepetitions = repsVal;
  }

  if (classified.matchType === 'exact_verified' && classified.fitName) {
    step.exerciseName = classified.fitName;
  }

  const weightVal = Number(targetWeightKg || 0);
  if (weightVal > 0 && !resolveIsBodyweight(exercise)) {
    step.exerciseWeight = weightVal;
  }

  return step;
}

/**
 * Builds an open-duration (`durationType: 'open'`) standalone cardio workout payload with zero
 * fixed duration or distance barriers (`T69`).
 */
export function buildOpenCardioWorkoutPayload(
  cardioType: OpenCardioType,
  isoDate: string,
  title?: string
): OpenCardioWorkoutPayload {
  let sportType: OpenCardioWorkoutPayload['sportType'] = 'misc';
  let subSportType: OpenCardioWorkoutPayload['subSportType'] = 'indoor_rowing';
  let defaultTitle = 'Kürek Programı';

  if (cardioType === 'cond_walking') {
    sportType = 'walking';
    subSportType = 'walking';
    defaultTitle = 'Tempolu Yürüyüş';
  } else if (cardioType === 'cond_running') {
    sportType = 'running';
    subSportType = 'treadmill';
    defaultTitle = 'Koşu Programı';
  }

  const chosenTitle = String(title ?? '').trim() || defaultTitle;
  const formattedTitle = isoDate
    ? formatWatchWorkoutTitle(chosenTitle, isoDate).slice(0, 120)
    : chosenTitle.slice(0, 120);

  return {
    calendarDate: isoDate,
    title: formattedTitle,
    trainingType: 'planned',
    sportType,
    subSportType,
    notes: `Çelik Kodu Açık Kardiyo Programı (Açık Program (Süresiz)) [id:${cardioType}] — Süresiz program; bitiminde tüm saat verileri otomatik alınır.`,
    steps: [
      {
        intensityType: 'active',
        durationType: 'open',
        note: `${formattedTitle} (Açık Program (Süresiz)) [id:${cardioType}|minDur:0|minDist:0|minHr:0]`.slice(
          0,
          200
        ),
      },
    ],
  };
}

function toIsoDatePart(val: unknown): string {
  const s = String(val ?? '').trim();
  const match = s.match(/^(\d{4}-\d{2}-\d{2})/);
  return match?.[1] ?? '';
}

function parseTimestampMs(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  const s = String(val ?? '').trim();
  if (!s) return Number.NaN;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    return Date.parse(`${s}T12:00:00Z`);
  }
  return Date.parse(s);
}

function isStandaloneCardioWatchActivity(activity: WatchActivityInput): boolean {
  const sp = String(activity.sportType ?? '').toLowerCase().trim();
  const sub = String(activity.subSportType ?? '').toLowerCase().trim();
  if (
    sp === 'strength_training' ||
    sp === 'training' ||
    sub === 'strength_training' ||
    sub === 'strength'
  ) {
    return false;
  }
  const rounds = activity.rounds ?? [];
  const hasStrengthRound = rounds.some(
    (r) =>
      Number(r.weight || 0) > 0 ||
      /\[id:(?!cond_)[a-z0-9_]+\]/i.test(String(r.note ?? '')) ||
      (r.exerciseCategory &&
        !['cardio', 'run', 'row'].includes(String(r.exerciseCategory).toLowerCase()))
  );
  if (hasStrengthRound) return false;
  return (
    sp === 'walking' ||
    sp === 'hiking' ||
    sp === 'running' ||
    sp === 'rowing' ||
    sub === 'walking' ||
    sub === 'hiking' ||
    sub === 'treadmill' ||
    sub === 'running' ||
    sub === 'indoor_rowing' ||
    sub === 'rowing'
  );
}

function getWatchActivityWindow(activity: WatchActivityInput): {
  dateStr: string;
  startMs: number;
  endMs: number;
} {
  const dateStr = toIsoDatePart(activity.date);
  const durSec = Number(
    activity.summary?.durationTotal ||
      activity.summary?.duration ||
      activity.summary?.durationSets ||
      2700
  );
  const durMs = Math.max(600, Number.isFinite(durSec) && durSec > 0 ? durSec : 2700) * 1000;
  const firstRoundStart = activity.rounds?.[0]?.startTime
    ? Date.parse(activity.rounds[0].startTime)
    : Number.NaN;
  const dateIsoMs =
    typeof activity.date === 'string' && activity.date.includes('T')
      ? Date.parse(activity.date)
      : Number.NaN;
  const startMs = Number.isFinite(firstRoundStart) ? firstRoundStart : dateIsoMs;
  const endMs = Number.isFinite(startMs) ? startMs + durMs : Number.NaN;
  return { dateStr, startMs, endMs };
}

function getExistingSessionWindow(session: ExistingWorkoutSession): {
  dateStr: string;
  startMs: number;
  endMs: number;
} {
  const dateStr = toIsoDatePart(session.date);
  if (
    typeof session.startTimeMs === 'number' &&
    Number.isFinite(session.startTimeMs) &&
    typeof session.endTimeMs === 'number' &&
    Number.isFinite(session.endTimeMs)
  ) {
    return { dateStr, startMs: session.startTimeMs, endMs: session.endTimeMs };
  }
  const durSec = Number(session.durationSecs || (session.duration ? session.duration * 60 : 2700));
  const durMs = Math.max(600, Number.isFinite(durSec) && durSec > 0 ? durSec : 2700) * 1000;
  let endMs = Number(session.timestamp ?? Number.NaN);
  if (!(Number.isFinite(endMs) && endMs > 1e11)) {
    const idMatch = String(session.id || '').match(/^log_(\d{10,})$/);
    if (idMatch?.[1]) endMs = Number(idMatch[1]);
  }
  if (!(Number.isFinite(endMs) && endMs > 1e11) && String(session.date).includes('T')) {
    endMs = Date.parse(session.date);
  }
  const startMs = Number.isFinite(endMs) && endMs > 1e11 ? endMs - durMs : Number.NaN;
  return { dateStr, startMs, endMs };
}

function sessionsOverlapWithin45Min(
  watch: WatchActivityInput,
  existing: ExistingWorkoutSession
): boolean {
  if (existing.garminActivityId && existing.garminActivityId === watch.id) {
    return true;
  }
  if (isStandaloneCardioWatchActivity(watch) || existing.isCardioActivity) {
    return false;
  }
  const wWatch = getWatchActivityWindow(watch);
  const wExisting = getExistingSessionWindow(existing);
  if (!wWatch.dateStr || !wExisting.dateStr || wWatch.dateStr !== wExisting.dateStr) {
    return false;
  }
  if (
    Number.isFinite(wWatch.startMs) &&
    Number.isFinite(wWatch.endMs) &&
    Number.isFinite(wExisting.startMs) &&
    Number.isFinite(wExisting.endMs)
  ) {
    const gapOrOverlapMs =
      Math.max(wWatch.startMs, wExisting.startMs) - Math.min(wWatch.endMs, wExisting.endMs);
    return gapOrOverlapMs <= OVERLAP_MERGE_WINDOW_MS;
  }
  return false;
}

function normalizeWatchRounds(activity: WatchActivityInput): {
  activeSets: ActiveRoundNormalized[];
  hrrValues: number[];
} {
  const rounds = activity.rounds ?? [];
  const activeSets: ActiveRoundNormalized[] = [];
  const hrrValues: number[] = [];
  let pendingHrr: number | null = null;

  rounds.forEach((r, idx) => {
    const rType = String(r.setType ?? r.type ?? '').toLowerCase();
    if (rType === 'rest') {
      const hrrVal = positiveRoundedOrNull(r.heartrateRecovery);
      if (hrrVal !== null) {
        hrrValues.push(hrrVal);
        pendingHrr = hrrVal;
      }
      return;
    }

    if (
      rType === 'active' ||
      r.exerciseCategory !== undefined ||
      r.repetitions !== undefined ||
      r.weight !== undefined
    ) {
      const durSec = Number(r.duration || 30);
      const startMs = r.startTime ? Date.parse(r.startTime) : Number.NaN;
      activeSets.push({
        roundIndex: r.roundIndex ?? idx,
        startTime: r.startTime ?? null,
        startTimeMs: Number.isFinite(startMs) ? startMs : null,
        endTimeMs: Number.isFinite(startMs) ? startMs + Math.round(durSec * 1000) : null,
        exerciseCategory: String(r.exerciseCategory || 'total_body'),
        exerciseName: r.exerciseName || undefined,
        note: String(r.note ?? ''),
        repetitions: Number(r.repetitions ?? 0),
        weight: Number(r.weight ?? 0),
        duration: durSec,
        heartrate: positiveRoundedOrNull(r.heartrate ?? activity.summary?.heartrate),
        heartrateMax: positiveRoundedOrNull(r.heartrateMax ?? activity.summary?.heartrateMax),
        hrRecovery: pendingHrr,
      });
      pendingHrr = null;
    }
  });

  return { activeSets, hrrValues };
}

function buildWatchHealthSummary(
  activity: WatchActivityInput,
  activeSets: readonly ActiveRoundNormalized[],
  hrrValues: readonly number[]
): WatchHealthTelemetry {
  const s = activity.summary ?? {};
  const setHrs = activeSets.map((x) => x.heartrate).filter((v): v is number => v !== null);
  const setMaxHrs = activeSets.map((x) => x.heartrateMax).filter((v): v is number => v !== null);

  const avgHr =
    positiveRoundedOrNull(s.heartrate ?? s.averageHR) ??
    (setHrs.length ? Math.round(setHrs.reduce((a, b) => a + b, 0) / setHrs.length) : null);
  const maxHr =
    positiveRoundedOrNull(s.heartrateMax ?? s.maxHR) ??
    (setMaxHrs.length ? Math.max(...setMaxHrs) : null);
  const hrr = hrrValues.length
    ? Math.round(hrrValues.reduce((a, b) => a + b, 0) / hrrValues.length)
    : null;
  const activeDurSum = activeSets.reduce((sum, x) => sum + x.duration, 0);
  const durationSec =
    positiveRoundedOrNull(s.durationTotal ?? s.duration ?? s.durationMoving ?? s.durationSets) ??
    (activeDurSum > 0 ? Math.round(activeDurSum) : null);
  const calories = positiveRoundedOrNull(s.calories);

  return {
    avgHr,
    maxHr,
    hrr,
    durationSec,
    calories,
  };
}

function buildTelemetryForSubset(
  subset: readonly ActiveRoundNormalized[],
  sessionHealth: WatchHealthTelemetry,
  totalSetsCount: number
): WatchHealthTelemetry {
  const hrs = subset.map((s) => s.heartrate).filter((v): v is number => v !== null);
  const maxHrs = subset.map((s) => s.heartrateMax).filter((v): v is number => v !== null);
  const hrrs = subset.map((s) => s.hrRecovery).filter((v): v is number => v !== null);
  const durSum = Math.round(subset.reduce((sum, s) => sum + s.duration, 0));

  return {
    avgHr: hrs.length
      ? Math.round(hrs.reduce((a, b) => a + b, 0) / hrs.length)
      : sessionHealth.avgHr,
    maxHr: maxHrs.length ? Math.max(...maxHrs) : sessionHealth.maxHr,
    hrr: hrrs.length
      ? Math.round(hrrs.reduce((a, b) => a + b, 0) / hrrs.length)
      : sessionHealth.hrr,
    durationSec: durSum > 0 ? durSum : sessionHealth.durationSec,
    calories:
      sessionHealth.calories !== null && totalSetsCount > 0
        ? Math.max(1, Math.round((sessionHealth.calories * subset.length) / totalSetsCount))
        : sessionHealth.calories,
  };
}

function injectHealthIntoExistingSession(
  existing: ExistingWorkoutSession,
  watch: WatchActivityInput,
  sessionHealth: WatchHealthTelemetry,
  activeSets: readonly ActiveRoundNormalized[]
): ExistingWorkoutSession {
  const cloned = cloneDeep(existing);
  cloned.garminActivityId = watch.id;
  cloned.healthSummary = { ...sessionHealth };

  const totalSets = Math.max(1, activeSets.length);
  let cursor = 0;

  cloned.exercises.forEach((ex) => {
    const count = Math.max(1, ex.sets.length);
    const slice = activeSets.slice(cursor, cursor + count);
    cursor += slice.length;
    const effectiveSlice = slice.length > 0 ? slice : activeSets;
    if (effectiveSlice.length > 0) {
      ex.healthTelemetry = buildTelemetryForSubset(effectiveSlice, sessionHealth, totalSets);
      ex.sets.forEach((st, idx) => {
        const round = effectiveSlice[Math.min(idx, effectiveSlice.length - 1)];
        if (!round) return;
        if (round.heartrate !== null) st.heartrate = round.heartrate;
        if (round.heartrateMax !== null) st.heartrateMax = round.heartrateMax;
        if (round.duration > 0) st.durationSec = Math.round(round.duration);
        if (round.startTime) st.watchStartTime = round.startTime;
      });
    } else {
      ex.healthTelemetry = { ...sessionHealth };
    }
  });

  return cloned;
}

/**
 * Merges incoming watch activity telemetry with our sent manifest and existing day sessions (`T16`, `T40`, `T58`).
 * - Skips activities older than `maxAgeDays` (default 7 days).
 * - Preserves 100% original Çelik Kodu `id`/`name` from manifest (never Garmin's invented names).
 * - Injects ONLY physiological health metrics (`avgHr`, `maxHr`, `hrr`, `durationSec`, `calories`).
 * - Flags extra watch laps beyond the manifest as `"Plan Dışı İlave Set"`.
 * - Merges `<= 45 min` overlapping phone sessions; keeps `> 45 min` second sessions separate.
 * - Computes canonical set volume & isometric time (`T58`).
 */
export function mergeWatchHealthWithManifest(
  watchActivity: WatchActivityInput,
  manifest: WatchWorkoutManifest | null | undefined,
  existingDaySessions: readonly ExistingWorkoutSession[] = [],
  options: MergeWatchHealthOptions = {}
): MergeWatchHealthResult {
  const maxAgeDays = Math.max(1, Number(options.maxAgeDays ?? DEFAULT_MAX_AGE_DAYS));
  const userBodyweightKg = Number(options.userBodyweightKg ?? DEFAULT_USER_BODYWEIGHT_KG);

  const sessionTimestamps = existingDaySessions
    .map((s) => parseTimestampMs(s.timestamp ?? s.date))
    .filter((ms) => Number.isFinite(ms));
  const maxExistingMs = sessionTimestamps.length ? Math.max(...sessionTimestamps) : undefined;
  const refMs = options.nowMs ?? maxExistingMs ?? Date.now();
  const actMs = parseTimestampMs(watchActivity.date);

  const baseSessions = existingDaySessions.map((s) => cloneDeep(s));
  if (Number.isFinite(actMs) && refMs - actMs > maxAgeDays * DAY_MS) {
    return {
      status: 'skipped_stale',
      reason: 'stale_over_7_days',
      sessions: baseSessions,
      mergedSession: null,
      extraLapsCount: 0,
    };
  }

  const { activeSets, hrrValues } = normalizeWatchRounds(watchActivity);
  const sessionHealth = buildWatchHealthSummary(watchActivity, activeSets, hrrValues);

  const overlappingIdx = baseSessions.findIndex((existing) =>
    sessionsOverlapWithin45Min(watchActivity, existing)
  );
  if (overlappingIdx >= 0) {
    const target = baseSessions[overlappingIdx]!;
    const merged = injectHealthIntoExistingSession(target, watchActivity, sessionHealth, activeSets);
    baseSessions[overlappingIdx] = merged;
    return {
      status: 'merged_existing',
      sessions: baseSessions,
      mergedSession: merged,
      extraLapsCount: 0,
    };
  }

  const plannedQueue = manifest?.plannedExercises ?? [];
  const totalSetsCount = Math.max(1, activeSets.length);
  const exercises: SessionExerciseRecord[] = [];
  let cursor = 0;

  plannedQueue.forEach((pStep) => {
    const targetCount = Math.max(1, Number(pStep.plannedSets || 1));
    const slice = activeSets.slice(cursor, cursor + targetCount);
    cursor += slice.length;

    const effectiveRounds: ActiveRoundNormalized[] =
      slice.length > 0
        ? slice
        : Array.from({ length: targetCount }, (_, i) => ({
            roundIndex: i,
            startTime: null,
            startTimeMs: null,
            endTimeMs: null,
            exerciseCategory: pStep.fitCategory || 'total_body',
            note: pStep.fitNote || `[id:${pStep.originalId}]`,
            repetitions: pStep.plannedReps,
            weight: Number(pStep.plannedWeight ?? 0),
            duration: pStep.isTimeBased ? pStep.plannedReps : Math.max(20, pStep.plannedReps * 3),
            heartrate: sessionHealth.avgHr,
            heartrateMax: sessionHealth.maxHr,
            hrRecovery: sessionHealth.hrr,
          }));

    const mode = resolveMetricMode({
      id: pStep.originalId,
      name: pStep.originalName,
      metricMode: pStep.metricMode,
      isTimeBased: pStep.isTimeBased,
      isCardioMinutes: pStep.isCardioMinutes,
    });
    const isBw = resolveIsBodyweight({
      id: pStep.originalId,
      name: pStep.originalName,
      equipment: pStep.equipment,
      isBodyweight: pStep.isBodyweight,
    });
    const isTimeEx = mode === 'time_sec';
    const isCardioEx = mode === 'cardio_min';

    const sets: SessionSetRecord[] = effectiveRounds.map((rnd, idx) => {
      const weight = isCardioEx
        ? 0
        : isBw
          ? Number(rnd.weight ?? pStep.plannedWeight ?? 0)
          : Number(rnd.weight || pStep.plannedWeight || 0);
      const repsOrSecs = isTimeEx
        ? rnd.duration > 0 && rnd.repetitions <= 1
          ? Math.round(rnd.duration)
          : Math.round(rnd.repetitions || rnd.duration || pStep.plannedReps || 30)
        : Math.max(0, Math.round(rnd.repetitions || pStep.plannedReps || 10));
      const volume = calculateCanonicalSetVolume(
        {
          id: pStep.originalId,
          name: pStep.originalName,
          equipment: pStep.equipment,
          isBodyweight: isBw,
          isTimeBased: isTimeEx,
          isCardioMinutes: isCardioEx,
          metricMode: mode,
        },
        weight,
        repsOrSecs,
        userBodyweightKg
      );
      const st: SessionSetRecord = {
        setNo: idx + 1,
        weight,
        reps: repsOrSecs,
        completed: true,
        volume,
        isBodyweight: isBw,
        isTimeBased: isTimeEx,
        isCardioMinutes: isCardioEx,
        durationSec: Math.round(rnd.duration),
      };
      if (rnd.heartrate !== null) st.heartrate = rnd.heartrate;
      if (rnd.heartrateMax !== null) st.heartrateMax = rnd.heartrateMax;
      return st;
    });

    const exVol = roundToOneDecimal(sets.reduce((sum, st) => sum + st.volume, 0));
    exercises.push({
      id: pStep.originalId,
      name: pStep.originalName,
      primaryMuscles: pStep.primaryMuscles ? [...pStep.primaryMuscles] : [],
      secondaryMuscles: pStep.secondaryMuscles ? [...pStep.secondaryMuscles] : [],
      metricMode: mode,
      isBodyweight: isBw,
      isTimeBased: isTimeEx,
      isCardioMinutes: isCardioEx,
      sets,
      completedSets: sets.length,
      completedSetsCount: sets.length,
      maxWeight: isCardioEx ? 0 : Math.max(0, ...sets.map((s) => s.weight)),
      exerciseVolume: exVol,
      healthTelemetry: buildTelemetryForSubset(effectiveRounds, sessionHealth, totalSetsCount),
    });
  });

  const extraRounds = activeSets.slice(cursor);
  if (extraRounds.length > 0) {
    const extraSets: SessionSetRecord[] = extraRounds.map((rnd, idx) => {
      const weight = Math.max(0, Number(rnd.weight || 0));
      const reps = Math.max(1, Math.round(rnd.repetitions || 10));
      const volume = roundToOneDecimal(weight * reps);
      const st: SessionSetRecord = {
        setNo: idx + 1,
        weight,
        reps,
        completed: true,
        volume,
        durationSec: Math.round(rnd.duration),
      };
      if (rnd.heartrate !== null) st.heartrate = rnd.heartrate;
      if (rnd.heartrateMax !== null) st.heartrateMax = rnd.heartrateMax;
      return st;
    });
    const extraVol = roundToOneDecimal(extraSets.reduce((sum, st) => sum + st.volume, 0));
    exercises.push({
      id: 'unplanned_extra',
      name: 'Plan Dışı İlave Set',
      isExtraUnplanned: true,
      sets: extraSets,
      completedSets: extraSets.length,
      completedSetsCount: extraSets.length,
      maxWeight: Math.max(0, ...extraSets.map((s) => s.weight)),
      exerciseVolume: extraVol,
      healthTelemetry: buildTelemetryForSubset(extraRounds, sessionHealth, totalSetsCount),
    });
  }

  let totalVolumeKg = 0;
  let totalSetsCompleted = 0;
  let totalRepsCompleted = 0;
  let totalIsometricSecsCompleted = 0;

  exercises.forEach((ex) => {
    totalSetsCompleted += ex.sets.length;
    ex.sets.forEach((st) => {
      totalVolumeKg += st.volume;
      if (ex.isCardioMinutes) return;
      if (ex.isTimeBased) {
        totalIsometricSecsCompleted += st.reps;
      } else {
        totalRepsCompleted += st.reps;
      }
    });
  });

  const logDate = toIsoDatePart(watchActivity.date) || '1970-01-01';
  const sessionTitle =
    stripWatchTitleDate(manifest?.title || watchActivity.title || '') || 'Garmin Kuvvet Seansı';
  const durationSec = sessionHealth.durationSec ?? 0;

  const newSession: ExistingWorkoutSession = {
    id: `garmin_${watchActivity.id}`,
    garminActivityId: watchActivity.id,
    sourceChief: 'garmin-tredict-guard',
    isCardioActivity: isStandaloneCardioWatchActivity(watchActivity),
    date: logDate,
    timestamp: Number.isFinite(actMs) ? actMs : refMs,
    program: sessionTitle,
    title: sessionTitle,
    duration: durationSec > 0 ? Math.max(1, Math.round(durationSec / 60)) : 1,
    durationSecs: durationSec,
    totalVolumeKg: roundToOneDecimal(totalVolumeKg),
    totalSetsCompleted,
    totalRepsCompleted,
    totalIsometricSecsCompleted,
    healthSummary: sessionHealth,
    exercises,
  };

  return {
    status: 'created_new',
    sessions: [...baseSessions, newSession],
    mergedSession: newSession,
    extraLapsCount: extraRounds.length,
  };
}

/**
 * Removes watch manifests older than `maxAgeDays` (default 7 days) while preserving `__watchVault` verbatim (`T58/T59`).
 */
export function pruneStaleWatchManifests(
  manifests: Readonly<Record<string, unknown>> | null | undefined,
  nowMs: number,
  maxAgeDays = DEFAULT_MAX_AGE_DAYS
): PruneManifestsResult {
  if (!manifests || typeof manifests !== 'object' || Array.isArray(manifests)) {
    return { manifests: {}, removedKeys: [], changed: false };
  }

  const maxAgeMs = Math.max(1, Number(maxAgeDays || DEFAULT_MAX_AGE_DAYS)) * DAY_MS;
  const out: Record<string, unknown> = {};
  const removedKeys: string[] = [];

  for (const [key, value] of Object.entries(manifests)) {
    if (key === WATCH_VAULT_KEY) {
      out[WATCH_VAULT_KEY] = cloneDeep(value);
      continue;
    }

    if (!value || typeof value !== 'object') {
      removedKeys.push(key);
      continue;
    }

    const rec = value as Record<string, unknown>;
    const dateKeyMatch = key.match(/^(?:(?:cardio|walk)_)?date_(\d{4}-\d{2}-\d{2})/);
    const dateSource = dateKeyMatch?.[1] ?? rec.sentAt ?? rec.calendarDate;

    if (dateSource) {
      const entryMs = parseTimestampMs(dateSource);
      if (Number.isFinite(entryMs) && nowMs - entryMs > maxAgeMs) {
        removedKeys.push(key);
        continue;
      }
    }

    out[key] = cloneDeep(value);
  }

  return {
    manifests: out,
    removedKeys,
    changed: removedKeys.length > 0,
  };
}

function addDaysUtcIso(isoDate: string, offsetDays: number): string {
  const [y, m, d] = isoDate.split('-').map((part) => Number.parseInt(part, 10));
  const dt = new Date(Date.UTC(y || 1970, (m || 1) - 1, (d || 1) + offsetDays, 12, 0, 0));
  return dt.toISOString().slice(0, 10);
}

function getUtcDayOfWeek(isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map((part) => Number.parseInt(part, 10));
  return new Date(Date.UTC(y || 1970, (m || 1) - 1, d || 1, 12, 0, 0)).getUTCDay();
}

function extractSlotExercises(slot: ScheduleSlotEntry | null | undefined): ScheduleExerciseEntry[] {
  if (!slot || slot.rest) return [];
  if (Array.isArray(slot.exercises) && slot.exercises.length > 0) {
    return slot.exercises.map((item) => ({ ...item }));
  }
  if (slot.customWorkout && Array.isArray(slot.customWorkout.exercises) && slot.customWorkout.exercises.length > 0) {
    return slot.customWorkout.exercises.map((item) => ({ ...item }));
  }
  return [];
}

/**
 * Resolves the canonical unified schedule for the next `days` calendar dates (`T22`),
 * guaranteeing at most 1 strength workout per date with `dateSchedule` overriding `weeklySchedule`.
 */
export function resolveUnifiedScheduleForNextDays(
  params: ResolveUnifiedScheduleParams
): ResolveUnifiedScheduleResult {
  const days = Math.max(1, Number(params.days ?? 7));
  const startIsoDate = toIsoDatePart(params.startIsoDate);
  const dateSchedule = params.dateSchedule ?? {};
  const weeklySchedule = params.weeklySchedule ?? {};
  const nextWeeklySchedule = params.nextWeeklySchedule ?? {};

  const multiDays: UnifiedScheduleDay[] = [];
  const cancelledDates: string[] = [];

  if (!startIsoDate) {
    return { multiDays, cancelledDates };
  }

  const startDow = getUtcDayOfWeek(startIsoDate);
  const startDayIso = startDow === 0 ? 7 : startDow;

  for (let offset = 0; offset < days; offset++) {
    const dStr = addDaysUtcIso(startIsoDate, offset);
    const dow = getUtcDayOfWeek(dStr);
    const dayKey = String(dow);
    const dNum = dow === 0 ? 7 : dow;
    const isNextWeek = startDayIso + offset > 7;
    const targetWeekly = isNextWeek ? nextWeeklySchedule : weeklySchedule;

    const ovEntry = dateSchedule[dStr] ?? null;
    const rawWkEntry = targetWeekly[dayKey] ?? null;
    let wkEntry = rawWkEntry;
    if (wkEntry && !wkEntry.rest) {
      const assignedDate = wkEntry.assignedDateYMD ?? wkEntry.assignedDate;
      if (assignedDate && toIsoDatePart(assignedDate) !== dStr) {
        wkEntry = null;
      }
    }

    if (ovEntry) {
      const ovExercises = extractSlotExercises(ovEntry);
      const ovCardio = Array.isArray(ovEntry.extraCardioSessions)
        ? ovEntry.extraCardioSessions.map((c) => ({ ...c }))
        : [];
      if (ovEntry.rest === true || (ovExercises.length === 0 && ovCardio.length === 0)) {
        cancelledDates.push(dStr);
        continue;
      }
      const rawTitle = ovEntry.title || ovEntry.customWorkout?.title || 'Çelik Kodu';
      multiDays.push({
        dayNumber: multiDays.length + 1,
        calendarDate: dStr,
        dateKey: `date_${dStr}`,
        title: formatWatchWorkoutTitle(rawTitle, dStr),
        exercises: ovExercises,
        extraCardioSessions: ovCardio,
        source: 'dateSchedule',
      });
      continue;
    }

    if (wkEntry && !wkEntry.rest) {
      const wkExercises = extractSlotExercises(wkEntry);
      const wkCardio = Array.isArray(wkEntry.extraCardioSessions)
        ? wkEntry.extraCardioSessions.map((c) => ({ ...c }))
        : [];
      if (wkExercises.length === 0 && wkCardio.length === 0) {
        continue;
      }
      const rawTitle = wkEntry.title || wkEntry.customWorkout?.title || `Çelik Kodu Gün ${dNum}`;
      multiDays.push({
        dayNumber: multiDays.length + 1,
        calendarDate: dStr,
        dateKey: `date_${dStr}`,
        title: formatWatchWorkoutTitle(rawTitle, dStr),
        exercises: wkExercises,
        extraCardioSessions: wkCardio,
        source: isNextWeek ? 'nextWeeklySchedule' : 'weeklySchedule',
      });
    }
  }

  return { multiDays, cancelledDates };
}
