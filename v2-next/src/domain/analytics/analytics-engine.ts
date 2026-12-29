import {
  getBaseExercises,
  type CatalogExercise,
  type MainMuscleKey,
} from '@/domain/catalog/catalog';
import {
  getExerciseMetricMode,
  getLibraryGroup,
  isExerciseBodyweight,
  isExerciseCardioMinutes,
  normSearchText,
} from '@/domain/catalog/unit-classifier';
import {
  calculateExerciseSetVolume,
  computeSetEpleyE1RM,
  pickBestPairedSet,
  sortWorkoutLogsDesc,
  type WorkoutExerciseRecord,
  type WorkoutLogRecord,
  type WorkoutSetRecord,
} from '@/domain/history/history-engine';
import {
  ACADEMIC_EXERCISE_SPEC,
  ACADEMIC_MUSCLE_TO_ID,
  ACADEMIC_SPECS_BY_ID,
  EXERCISE_ANATOMY_MAP,
  ID_TO_ACADEMIC_NAME,
  MUSCLE_DIAGRAM_DEFS,
  SUBREGION_MIN_EFFECTIVE_SETS,
  WEEKLY_MUSCLE_CONFIG,
  type AcademicBiomechSpec,
  type MuscleColumnDef,
} from './anatomy-data';

export type MuscleSourceMode = 'week_done' | 'week_projected' | 'schedule_full';
export type MuscleSufficiencyStatus = 'optimal' | 'high' | 'insufficient' | 'unworked';

export interface ScaleLogEntry {
  id: string;
  date: string;
  weight: number;
  bodyFat?: number | null;
  muscleMass?: number | null;
  waterPct?: number | null;
  visceralFat?: number | null;
  bmr?: number | null;
  notes?: string;
  timestamp?: number;
  uniqueHealth?: Record<string, unknown> | null;
}

export interface MeasurementLogEntry {
  id: string;
  date: string;
  waist?: number | null;
  chest?: number | null;
  shoulder?: number | null;
  arms?: number | null;
  thigh?: number | null;
  hips?: number | null;
  neck?: number | null;
  notes?: string;
  timestamp?: number;
}

export interface WeeklyBounds {
  monday: Date;
  sunday: Date;
  label: string;
  isCurrentWeek: boolean;
}

export interface ResolvedBiomechanicsSpec extends AcademicBiomechSpec {
  primaryId: MainMuscleKey | null;
  extraPrimaryIds: MainMuscleKey[];
  secondaryIds: MainMuscleKey[];
}

export interface MuscleContribution {
  date: string;
  sessionTitle: string;
  exercise: string;
  rawSets: number;
  role: 'Ana Hedef' | 'Yardımcı Kas';
  factor: number;
  earnedSets: number;
}

export interface PlannedMuscleExercise {
  name: string;
  dayIdx: number;
  dayName: string;
  sets: number;
  role?: 'Yardımcı Kas';
}

export interface MuscleSufficiencyItem {
  id: MainMuscleKey;
  name: string;
  icon: string;
  desc: string;
  optimalMin: number;
  optimalMax: number;
  doneDirectSets: number;
  doneSecondarySets: number;
  effectiveDone: number;
  planDirectSets: number;
  planSecondarySets: number;
  effectivePlan: number;
  projectedSets: number;
  scheduledTotalSets: number;
  effectiveTotal: number;
  evalDirectVolume: number;
  minRequiredDirect: number;
  coveredSubCount: number;
  totalSubCount: number;
  requiredSubCount: number;
  missingSubCols: MuscleColumnDef[];
  status: MuscleSufficiencyStatus;
  statusBadge: string;
  statusColor: string;
  statusBg: string;
  statusDesc: string;
  doneExercises: string[];
  plannedExercises: PlannedMuscleExercise[];
  contributions: MuscleContribution[];
}

export interface WeeklyMuscleSufficiencyResult {
  bounds: WeeklyBounds;
  sourceMode: MuscleSourceMode;
  weekOffset: number;
  totalDoneSessions: number;
  totalPlannedSessions: number;
  summary: {
    totalMuscles: number;
    workedCount: number;
    optimalCount: number;
    insufficientCount: number;
    unworkedCount: number;
    highCount: number;
  };
  unworkedNames: string[];
  insufficientNames: string[];
  optimalNames: string[];
  muscles: MuscleSufficiencyItem[];
}

export interface CompartmentAccumulator {
  col: MuscleColumnDef;
  directSets: number;
  earnedSets: number;
  plannedDirectSets: number;
  plannedTotalSets: number;
  plannedCount: number;
  doneExs: Set<string>;
  directExs: Set<string>;
  plannedExs: Set<string>;
}

export interface CompartmentEvalState {
  state: 'worked' | 'partial' | 'planned' | 'unworked';
  isWorked: boolean;
  isPartial: boolean;
  isPlanned: boolean;
  isProjectedCovered: boolean;
}

export interface MuscleMapSnapshot {
  majorMuscleCount: number;
  subMuscleCount: number;
  muscleSufficiency: WeeklyMuscleSufficiencyResult;
  compartmentsByMuscle: Record<string, Record<string, { directSets: number; earnedSets: number }>>;
}

export interface FatigueAnalysisItem {
  key: string;
  name: string;
  dateFormatted: string;
  setsCount: number;
  firstReps: number;
  lastReps: number;
  firstWeight: number;
  lastWeight: number;
  maxWeight: number;
  repDelta: number;
  weightDelta: number;
  retentionPct: number;
  unitLabel: string;
  isTimeBased: boolean;
  isBodyweight: boolean;
  setChainText: string;
  category: 'early_drop' | 'normal_fatigue' | 'rock_solid' | 'pyramid' | 'drop_set';
  badgeText: string;
  badgeStyle: string;
  reasonText: string;
  adviceText: string;
  sortPriority: number;
}

export interface FatigueAnalysisResult {
  items: FatigueAnalysisItem[];
  avgRetention: number;
  earlyDropCount: number;
  normalFatigueCount: number;
  rockSolidCount: number;
  pyramidCount: number;
  dropSetCount: number;
}

export interface ProgressionAnalysisItem {
  key: string;
  id: string;
  name: string;
  sessionsCount: number;
  firstWeight: number;
  firstReps: number;
  latestWeight: number;
  latestReps: number;
  peakWeight: number;
  peakReps: number;
  firstPerfText: string;
  latestPerfText: string;
  peakPerfText: string;
  firstDate: string;
  latestDate: string;
  peakDate: string;
  hasHigherPeak: boolean;
  twoSessionFatigue: boolean;
  status: 'progressed' | 'plateau' | 'dip' | 'baseline';
  badgeText: string;
  badgeStyle: string;
  changeHeadline: string;
  coachNote: string;
  sortOrder: number;
}

export interface ProgressionAnalysisResult {
  items: ProgressionAnalysisItem[];
  progressedCount: number;
  plateauCount: number;
  baselineCount: number;
  twoSessionFatigueCount: number;
}

export interface WeeklyScoresInput {
  logs?: readonly WorkoutLogRecord[];
  wellnessStepsMap?: Readonly<
    Record<string, { steps?: number; floorsClimbed?: number; restingHR?: number | null }>
  >;
  garminActivities?: readonly Record<string, unknown>[];
  weeklySchedule?: Readonly<Record<string, Record<string, unknown> | null | undefined>>;
  nextWeeklySchedule?: Readonly<Record<string, Record<string, unknown> | null | undefined>>;
  dateSchedule?: Readonly<Record<string, Record<string, unknown> | null | undefined>>;
  weekOffset?: number;
  nowMs?: number;
  catalog?: readonly CatalogExercise[];
}

export interface WeeklyMuscleInput {
  logs?: readonly WorkoutLogRecord[];
  weeklySchedule?: Readonly<Record<string, Record<string, unknown> | null | undefined>>;
  nextWeeklySchedule?: Readonly<Record<string, Record<string, unknown> | null | undefined>>;
  dateSchedule?: Readonly<Record<string, Record<string, unknown> | null | undefined>>;
  sourceMode?: MuscleSourceMode;
  weekOffset?: number;
  nowMs?: number;
  catalog?: readonly CatalogExercise[];
}

const MONTHS_TR = [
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

const DAYS_SHORT_TR = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'] as const;
const DAY_NAMES_TR = [
  'Pazar',
  'Pazartesi',
  'Salı',
  'Çarşamba',
  'Perşembe',
  'Cuma',
  'Cumartesi',
] as const;

const MAIN_MUSCLE_KEY_SET = new Set<string>([
  'chest',
  'back',
  'shoulders',
  'biceps',
  'triceps',
  'quads',
  'hamstrings',
  'glutes',
  'core',
  'calves',
]);

function normalizeMainMuscleKeyLocal(key: unknown): MainMuscleKey | null {
  const raw = String(key ?? '')
    .trim()
    .toLowerCase();
  if (!raw) return null;
  if (raw === 'lats' || raw === 'traps' || raw === 'lower_back') return 'back';
  if (raw === 'forearms') return 'biceps';
  if (raw === 'calves_grip') return 'calves';
  return MAIN_MUSCLE_KEY_SET.has(raw) ? (raw as MainMuscleKey) : null;
}

function normalizeMainMuscleListLocal(arr: unknown): MainMuscleKey[] {
  if (!Array.isArray(arr)) return [];
  const out: MainMuscleKey[] = [];
  for (const item of arr) {
    const k = normalizeMainMuscleKeyLocal(item);
    if (k && !out.includes(k)) out.push(k);
  }
  return out;
}

function toIsoDateKeyUtc(dt: Date): string {
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getSubKeyMainMuscle(subKey: unknown): MainMuscleKey | null {
  const sk = String(subKey || '')
    .trim()
    .toLowerCase();
  if (!sk) return null;
  if (sk.startsWith('chest')) return 'chest';
  if (sk.startsWith('back') || sk === 'traps') return 'back';
  if (sk.startsWith('shoulders')) return 'shoulders';
  if (sk.startsWith('biceps') || sk === 'brachialis') return 'biceps';
  if (sk.startsWith('triceps')) return 'triceps';
  if (sk.startsWith('legs_quad')) return 'quads';
  if (sk.startsWith('legs_ham')) return 'hamstrings';
  if (sk.startsWith('legs_glutes')) return 'glutes';
  if (sk.startsWith('core')) return 'core';
  if (sk.startsWith('calves') || sk === 'legs_calves') return 'calves';
  return null;
}

function getExerciseAnatomyForCompartments(
  ex: CatalogExercise,
  catalog: readonly CatalogExercise[]
) {
  const baseAnat = EXERCISE_ANATOMY_MAP[ex.id] ?? null;
  if (Number(ex.adminEditedAt) > 0) {
    const pMain = normalizeMainMuscleListLocal(ex.primaryMuscles);
    const pSet = new Set<string>(pMain);
    const sMain = normalizeMainMuscleListLocal(ex.secondaryMuscles).filter((k) => !pSet.has(k));
    const sSet = new Set<string>(sMain);
    const allExistingSubKeys: string[] = [];
    if (baseAnat) {
      (baseAnat.primarySubKeys ?? []).forEach((sk) => {
        if (sk && !allExistingSubKeys.includes(sk)) allExistingSubKeys.push(sk);
      });
      (baseAnat.secondarySubKeys ?? []).forEach((sk) => {
        if (sk && !allExistingSubKeys.includes(sk)) allExistingSubKeys.push(sk);
      });
    }
    const keptPrimarySubKeys = allExistingSubKeys.filter((sk) => {
      const m = getSubKeyMainMuscle(sk);
      return m ? pSet.has(m) : false;
    });
    const keptPriSet = new Set(keptPrimarySubKeys);
    const keptSecondarySubKeys = allExistingSubKeys.filter((sk) => {
      const m = getSubKeyMainMuscle(sk);
      return !keptPriSet.has(sk) && Boolean(m && sSet.has(m));
    });
    return {
      ...(baseAnat ?? { primary: '', secondary: '', subKey: '' }),
      primarySubKeys: keptPrimarySubKeys,
      secondarySubKeys: keptSecondarySubKeys,
    };
  }
  void catalog;
  return baseAnat;
}

function resolveCanonicalWorkoutExercise(
  ex: WorkoutExerciseRecord,
  catalog: readonly CatalogExercise[]
): WorkoutExerciseRecord {
  const dbEx = findDbExercise(ex.name || '', catalog, ex.id || ex.exId || '');
  if (!dbEx) return ex;
  return {
    ...(dbEx as unknown as WorkoutExerciseRecord),
    ...ex,
    id: ex.id || dbEx.id,
    name: ex.name || dbEx.name,
    equipment: ex.equipment || dbEx.equipment,
    category: ex.category || dbEx.category,
  };
}

function getExerciseSetArray(sets: WorkoutExerciseRecord['sets']): WorkoutSetRecord[] {
  return Array.isArray(sets) ? (sets as WorkoutSetRecord[]) : [];
}

function findDbExercise(
  nameOrId: string,
  catalog: readonly CatalogExercise[],
  exIdHint = ''
): CatalogExercise | null {
  const cleanExId = String(exIdHint || '').trim();
  if (cleanExId) {
    const byId = catalog.find(
      (e) => e.id === cleanExId || normSearchText(e.id) === normSearchText(cleanExId)
    );
    if (byId) return byId;
  }
  const rawQ = normSearchText(nameOrId);
  if (!rawQ) return null;
  const cleanQ = rawQ.split('(')[0]?.trim() ?? '';

  return (
    catalog.find((e) => normSearchText(e.id) === rawQ || normSearchText(e.name) === rawQ) ??
    catalog.find(
      (e) =>
        cleanQ.length >= 4 && normSearchText((e.name || '').split('(')[0]?.trim()) === cleanQ
    ) ??
    catalog.find((e) => {
      if (!e.name) return false;
      const eLower = normSearchText(e.name);
      const eBase = eLower.split('(')[0]?.trim() ?? '';
      return (
        cleanQ.length >= 4 &&
        (eLower.includes(cleanQ) || (eBase.length >= 4 && rawQ.includes(eBase)))
      );
    }) ??
    null
  );
}

export function getUserActiveBodyweightKg(
  scaleLogs?: readonly ScaleLogEntry[] | null,
  fallbackUser?: { bodyweight?: number; telemetry?: { currentWeight?: number } } | null
): number {
  if (Array.isArray(scaleLogs) && scaleLogs.length > 0) {
    const sorted = [...scaleLogs].sort((a, b) => {
      const ta = new Date(a?.date || a?.timestamp || 0).getTime() || 0;
      const tb = new Date(b?.date || b?.timestamp || 0).getTime() || 0;
      return tb !== ta ? tb - ta : (Number(b?.timestamp) || 0) - (Number(a?.timestamp) || 0);
    });
    const validScale = sorted.find((s) => s && Number.parseFloat(String(s.weight)) > 30);
    if (validScale) return Number.parseFloat(String(validScale.weight));
  }
  if (fallbackUser?.telemetry && Number(fallbackUser.telemetry.currentWeight) > 30) {
    return Number(fallbackUser.telemetry.currentWeight);
  }
  if (fallbackUser && Number(fallbackUser.bodyweight) > 30) {
    return Number(fallbackUser.bodyweight);
  }
  return 75;
}

export function getWeeklyMuscleBounds(weekOffset = 0, nowMs = Date.now()): WeeklyBounds {
  const d = new Date(nowMs);
  d.setUTCDate(d.getUTCDate() + weekOffset * 7);
  const day = d.getUTCDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;

  const monday = new Date(d);
  monday.setUTCDate(d.getUTCDate() + diffToMonday);
  monday.setUTCHours(0, 0, 0, 0);

  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);
  sunday.setUTCHours(23, 59, 59, 999);

  const label = `${monday.getUTCDate()} ${MONTHS_TR[monday.getUTCMonth()] ?? ''} - ${sunday.getUTCDate()} ${MONTHS_TR[sunday.getUTCMonth()] ?? ''} ${sunday.getUTCFullYear()}`;
  return { monday, sunday, label, isCurrentWeek: weekOffset === 0 };
}

export function formatDateTr(rawDate: unknown): string {
  if (!rawDate) return '-';
  const dt = new Date(String(rawDate));
  if (Number.isNaN(dt.getTime())) return String(rawDate);
  return `${dt.getUTCDate()} ${MONTHS_TR[dt.getUTCMonth()] ?? ''} ${DAYS_SHORT_TR[dt.getUTCDay()] ?? ''}`;
}

function finalizeSpec(spec: AcademicBiomechSpec): ResolvedBiomechanicsSpec {
  const primaryId = spec.primary ? (ACADEMIC_MUSCLE_TO_ID[spec.primary] ?? null) : null;
  const extraPrimaryIds = (spec.extraPrimaries ?? [])
    .map((n) => ACADEMIC_MUSCLE_TO_ID[n])
    .filter((id): id is MainMuscleKey => Boolean(id));
  const secondaryIds = Object.entries(spec.sec || {})
    .filter(([, factor]) => factor > 0)
    .map(([name]) => ACADEMIC_MUSCLE_TO_ID[name])
    .filter((id): id is MainMuscleKey => Boolean(id));
  return {
    ...spec,
    primaryId,
    extraPrimaryIds,
    secondaryIds,
  };
}

function alignBiomechanicsSpecWithCanonicalDb(
  baseSpec: AcademicBiomechSpec,
  dbEx: CatalogExercise | null
): AcademicBiomechSpec {
  if (!baseSpec || !dbEx) return baseSpec;
  if (baseSpec.type === 'CONDITIONING' || baseSpec.pFactor === 0) return baseSpec;
  if (dbEx.category === 'conditioning' || /^cond_/.test(String(dbEx.id || ''))) return baseSpec;

  const normP = normalizeMainMuscleListLocal(dbEx.primaryMuscles);
  if (normP.length <= 1) return baseSpec;

  const primaryNames = Array.from(
    new Set(normP.map((m) => ID_TO_ACADEMIC_NAME[m]).filter((x): x is string => Boolean(x)))
  );
  if (primaryNames.length <= 1) return baseSpec;

  const primName =
    baseSpec.primary && primaryNames.includes(baseSpec.primary)
      ? baseSpec.primary
      : (primaryNames[0] ?? baseSpec.primary);
  const extraPrimaries = primaryNames.filter((n) => n !== primName);
  const secObj: Record<string, number> = {};
  if (baseSpec.sec && typeof baseSpec.sec === 'object') {
    for (const [k, v] of Object.entries(baseSpec.sec)) {
      if (!primaryNames.includes(k)) secObj[k] = v;
    }
  }
  const pSet = new Set<string>(normP);
  const normS = normalizeMainMuscleListLocal(dbEx.secondaryMuscles).filter((m) => !pSet.has(m));
  for (const mId of normS) {
    const mName = ID_TO_ACADEMIC_NAME[mId];
    if (mName && !primaryNames.includes(mName) && secObj[mName] === undefined) {
      secObj[mName] = 0.35;
    }
  }
  return {
    ...baseSpec,
    primary: primName,
    extraPrimaries,
    sec: secObj,
  };
}

export function resolveExerciseBiomechanics(
  name = '',
  rawMuscle = '',
  category = '',
  exId = '',
  catalog: readonly CatalogExercise[] = getBaseExercises()
): ResolvedBiomechanicsSpec {
  const cleanExId = String(exId || '').trim();
  const cleanName = normSearchText(name);
  const dbEx = findDbExercise(name, catalog, cleanExId);

  if (dbEx && Number(dbEx.adminEditedAt) > 0) {
    const libMode = getLibraryGroup(dbEx, catalog);
    const normP = normalizeMainMuscleListLocal(dbEx.primaryMuscles);
    if (libMode === 'cardio' && normP.length === 0) {
      return finalizeSpec({
        primary: null,
        pFactor: 0,
        sec: {},
        type: 'CONDITIONING',
        sfr: 'N/A',
        lengthened: false,
      });
    }
    if (normP.length > 0) {
      const pSet = new Set<string>(normP);
      const normS = normalizeMainMuscleListLocal(dbEx.secondaryMuscles).filter((m) => !pSet.has(m));
      const primaryNames = Array.from(
        new Set(normP.map((m) => ID_TO_ACADEMIC_NAME[m]).filter((x): x is string => Boolean(x)))
      );
      const primName = primaryNames[0] || 'Göğüs';
      const extraPrimaries = primaryNames.slice(1);
      const secObj: Record<string, number> = {};
      for (const mId of normS) {
        const mName = ID_TO_ACADEMIC_NAME[mId];
        if (mName && mName !== primName && !extraPrimaries.includes(mName)) {
          secObj[mName] = 0.35;
        }
      }
      return finalizeSpec({
        primary: primName,
        extraPrimaries,
        pFactor: primaryNames.length > 1 ? 0.85 : 1.0,
        sec: secObj,
        type: dbEx.equipment === 'bodyweight' ? 'BODYWEIGHT_STRENGTH' : 'HEAVY_COMPOUND',
        sfr: 'HIGH',
        lengthened: true,
      });
    }
  }

  if (cleanExId && ACADEMIC_SPECS_BY_ID[cleanExId]) {
    return finalizeSpec(
      alignBiomechanicsSpecWithCanonicalDb(ACADEMIC_SPECS_BY_ID[cleanExId]!, dbEx)
    );
  }
  if (dbEx && ACADEMIC_SPECS_BY_ID[dbEx.id]) {
    return finalizeSpec(alignBiomechanicsSpecWithCanonicalDb(ACADEMIC_SPECS_BY_ID[dbEx.id]!, dbEx));
  }
  if (ACADEMIC_SPECS_BY_ID[name]) {
    return finalizeSpec(alignBiomechanicsSpecWithCanonicalDb(ACADEMIC_SPECS_BY_ID[name]!, dbEx));
  }
  if (dbEx && dbEx.category === 'conditioning') {
    return finalizeSpec({
      primary: null,
      pFactor: 0,
      sec: {},
      type: 'CONDITIONING',
      sfr: 'N/A',
      lengthened: false,
    });
  }

  for (const [key, val] of Object.entries(ACADEMIC_EXERCISE_SPEC)) {
    if (cleanName === normSearchText(key)) {
      return finalizeSpec(alignBiomechanicsSpecWithCanonicalDb(val, dbEx));
    }
  }
  const sortedEntries = Object.entries(ACADEMIC_EXERCISE_SPEC).sort(
    (a, b) => b[0].length - a[0].length
  );
  for (const [key, val] of sortedEntries) {
    const nk = normSearchText(key);
    if (cleanName && (cleanName.includes(nk) || nk.includes(cleanName))) {
      return finalizeSpec(alignBiomechanicsSpecWithCanonicalDb(val, dbEx));
    }
  }

  if (dbEx && Array.isArray(dbEx.primaryMuscles) && dbEx.primaryMuscles.length > 0) {
    const normP = normalizeMainMuscleListLocal(dbEx.primaryMuscles);
    const primaryNames = Array.from(
      new Set(normP.map((m) => ID_TO_ACADEMIC_NAME[m]).filter((x): x is string => Boolean(x)))
    );
    const primName =
      primaryNames[0] ||
      (dbEx.primaryMuscles[0] ? ID_TO_ACADEMIC_NAME[dbEx.primaryMuscles[0]] : undefined) ||
      'Göğüs';
    const extraPrimaries = primaryNames.slice(1);
    const pSet = new Set<string>(normP);
    const normS = normalizeMainMuscleListLocal(dbEx.secondaryMuscles).filter((m) => !pSet.has(m));
    const secObj: Record<string, number> = {};
    for (const mId of normS) {
      const mName = ID_TO_ACADEMIC_NAME[mId];
      if (mName && mName !== primName && !extraPrimaries.includes(mName) && !secObj[mName]) {
        secObj[mName] = 0.35;
      }
    }
    return finalizeSpec({
      primary: primName,
      extraPrimaries,
      pFactor: primaryNames.length > 1 ? 0.85 : 1.0,
      sec: secObj,
      type: dbEx.equipment === 'bodyweight' ? 'BODYWEIGHT_STRENGTH' : 'HEAVY_COMPOUND',
      sfr: 'HIGH',
      lengthened: true,
    });
  }

  const text = normSearchText(`${name} ${rawMuscle} ${category}`);
  if (
    text.includes('burpee') ||
    text.includes('climber') ||
    text.includes('cardio') ||
    text.includes('kondisyon') ||
    text.includes('jumping') ||
    text.includes('manmaker') ||
    text.includes('ip atlama') ||
    text.includes('lateral shuffle') ||
    text.includes('high knees') ||
    text.includes('skater') ||
    text.includes('plank jack')
  ) {
    return finalizeSpec({
      primary: null,
      pFactor: 0,
      sec: {},
      type: 'CONDITIONING',
      sfr: 'N/A',
      lengthened: false,
    });
  }

  let primary = 'Göğüs';
  let pFactor = 1.0;
  let sec: Record<string, number> = {};
  let type = 'HEAVY_COMPOUND';
  const sfr = 'HIGH';
  let lengthened = false;

  if (
    text.includes('bench') ||
    (text.includes('press') &&
      !text.includes('omuz') &&
      !text.includes('overhead') &&
      !text.includes('leg'))
  ) {
    primary = 'Göğüs';
    sec = { Omuz: 0.35, Triceps: 0.35 };
    lengthened = true;
  } else if (text.includes('sinav') || text.includes('push-up') || text.includes('pushup')) {
    primary = 'Göğüs';
    pFactor = 0.65;
    sec = { Omuz: 0.25, Triceps: 0.25 };
    type = 'BODYWEIGHT_STRENGTH';
  } else if (
    text.includes('arka omuz') ||
    text.includes('rear delt') ||
    text.includes('cuban')
  ) {
    primary = 'Omuz';
    sec = { Sırt: 0.45, Biceps: 0.25 };
    lengthened = true;
  } else if (
    text.includes('row') ||
    text.includes('pulldown') ||
    text.includes('lats') ||
    text.includes('kanat') ||
    text.includes('barfiks') ||
    text.includes('pull-up') ||
    text.includes('cekis') ||
    text.includes('sirt') ||
    text.includes('trapez') ||
    text.includes('shrug')
  ) {
    primary = 'Sırt';
    sec = { Biceps: 0.4 };
    lengthened = true;
  } else if (
    text.includes('omuz') ||
    text.includes('overhead') ||
    text.includes('arnold') ||
    text.includes('deltoid') ||
    text.includes('lateral raise')
  ) {
    primary = 'Omuz';
    sec = { Triceps: 0.35 };
    lengthened = true;
  } else if (
    text.includes('squat') ||
    text.includes('lunge') ||
    text.includes('on bacak') ||
    text.includes('kuadriseps') ||
    text.includes('quad')
  ) {
    primary = 'Ön Bacak';
    sec = { Glute: 0.4 };
    lengthened = true;
  } else if (
    text.includes('rdl') ||
    text.includes('deadlift') ||
    text.includes('hamstring') ||
    text.includes('leg curl') ||
    text.includes('arka bacak')
  ) {
    primary = 'Arka Bacak';
    sec = { Glute: 0.5 };
    lengthened = true;
  } else if (
    text.includes('swing') ||
    text.includes('glute') ||
    text.includes('kalca') ||
    text.includes('hip thrust')
  ) {
    primary = 'Glute';
    sec = { 'Arka Bacak': 0.4 };
    pFactor = 0.6;
    type = 'BALLISTIC_POWER';
  } else if (text.includes('curl') || text.includes('biceps')) {
    primary = 'Biceps';
    type = 'ISOLATION';
    lengthened = text.includes('incline');
  } else if (
    text.includes('triceps') ||
    text.includes('arka kol') ||
    text.includes('pushdown')
  ) {
    primary = 'Triceps';
    type = 'ISOLATION';
    lengthened = text.includes('basustu') || text.includes('overhead');
  } else if (text.includes('kalf') || text.includes('calf') || text.includes('baldir')) {
    primary = 'Kalf';
    type = 'ISOLATION';
    lengthened = true;
  } else if (text.includes('core') || text.includes('karin') || text.includes('twist') || text.includes('carry')) {
    primary = 'Karın/Core';
    pFactor = 0.6;
    type = 'CORE';
  }

  return finalizeSpec({ primary, pFactor, sec, type, sfr, lengthened });
}

export interface CompartmentWeightItem {
  key: string;
  weight: number;
  tier: 'primary' | 'secondary' | 'fallback';
}

export function getExerciseCompartmentWeightsForMuscle(
  muscleId: MainMuscleKey,
  exNameOrId: string,
  allowFallback = true,
  catalog: readonly CatalogExercise[] = getBaseExercises()
): CompartmentWeightItem[] {
  const def = MUSCLE_DIAGRAM_DEFS[muscleId];
  if (!def) return [];

  const dbEx = findDbExercise(exNameOrId, catalog);
  const exId = dbEx ? dbEx.id : exNameOrId;
  const isAdminEdited = Boolean(dbEx && Number(dbEx.adminEditedAt) > 0);
  const anat =
    isAdminEdited && dbEx
      ? getExerciseAnatomyForCompartments(dbEx, catalog)
      : (EXERCISE_ANATOMY_MAP[exId] ?? null);

  if (isAdminEdited && dbEx) {
    const normP = normalizeMainMuscleListLocal(dbEx.primaryMuscles);
    const normS = normalizeMainMuscleListLocal(dbEx.secondaryMuscles);
    const isPri = normP.includes(muscleId);
    const isSec = !isPri && normS.includes(muscleId);
    if (!isPri && !isSec) return [];
    if (anat && Array.isArray(anat.primarySubKeys)) {
      const pSet = new Set(anat.primarySubKeys);
      const sSet = new Set(anat.secondarySubKeys ?? []);
      const primCols: string[] = [];
      const secCols: string[] = [];
      for (const col of def.columns) {
        if (col.subKeys.some((sk) => pSet.has(sk))) primCols.push(col.key);
        else if (col.subKeys.some((sk) => sSet.has(sk))) secCols.push(col.key);
      }
      if (isPri && primCols.length > 0) {
        return [
          ...primCols.map((key) => ({ key, weight: 1.0, tier: 'primary' as const })),
          ...secCols.map((key) => ({ key, weight: 0.35, tier: 'secondary' as const })),
        ];
      }
      if (isSec && secCols.length > 0) {
        return secCols.map((key) => ({ key, weight: 1.0, tier: 'secondary' as const }));
      }
    }
    return [{ key: def.columns[0]!.key, weight: 1.0, tier: isPri ? 'primary' : 'secondary' }];
  }

  if (anat && Array.isArray(anat.primarySubKeys)) {
    const pSet = new Set(anat.primarySubKeys);
    const sSet = new Set(anat.secondarySubKeys ?? []);
    const primCols: string[] = [];
    const secCols: string[] = [];

    for (const col of def.columns) {
      if (col.subKeys.some((sk) => pSet.has(sk))) primCols.push(col.key);
      else if (col.subKeys.some((sk) => sSet.has(sk))) secCols.push(col.key);
    }

    if (primCols.length > 0) {
      return [
        ...primCols.map((key) => ({ key, weight: 1.0, tier: 'primary' as const })),
        ...secCols.map((key) => ({ key, weight: 0.35, tier: 'secondary' as const })),
      ];
    }
    if (secCols.length > 0) {
      return secCols.map((key) => ({ key, weight: 1.0, tier: 'secondary' as const }));
    }
    if (allowFallback) {
      return [{ key: def.columns[0]!.key, weight: 1.0, tier: 'fallback' }];
    }
    return [];
  }

  const nameAndPrimaryText = normSearchText(
    [
      exNameOrId || '',
      dbEx ? dbEx.name : '',
      dbEx ? dbEx.primarySubMuscles || '' : '',
      anat ? anat.primary || '' : '',
    ].join(' ')
  );
  const secondaryOnlyText = normSearchText(
    [dbEx ? dbEx.secondarySubMuscles || '' : '', anat ? anat.secondary || '' : ''].join(' ')
  );

  const matched = new Set<string>();
  for (const col of def.columns) {
    for (const kw of col.keywords) {
      if (nameAndPrimaryText.includes(normSearchText(kw))) {
        matched.add(col.key);
        break;
      }
    }
  }
  if (matched.size === 0) {
    for (const col of def.columns) {
      for (const kw of col.keywords) {
        if (secondaryOnlyText.includes(normSearchText(kw))) {
          matched.add(col.key);
          break;
        }
      }
    }
  }
  if (matched.size === 0 && allowFallback) {
    matched.add(def.columns[0]!.key);
  }
  return Array.from(matched).map((key) => ({ key, weight: 1.0, tier: 'primary' as const }));
}

export function getExerciseCompartmentsForMuscle(
  muscleId: MainMuscleKey,
  exNameOrId: string,
  allowFallback = true,
  catalog: readonly CatalogExercise[] = getBaseExercises()
): string[] {
  return getExerciseCompartmentWeightsForMuscle(muscleId, exNameOrId, allowFallback, catalog).map(
    (i) => i.key
  );
}

export function evaluateCompartmentState(
  compData: CompartmentAccumulator | null | undefined,
  mode: MuscleSourceMode = 'week_done'
): CompartmentEvalState {
  if (!compData) {
    return {
      state: 'unworked',
      isWorked: false,
      isPartial: false,
      isPlanned: false,
      isProjectedCovered: false,
    };
  }
  const direct = Number(compData.directSets) || 0;
  const earned = Number(compData.earnedSets) || 0;
  const planDirect = Number(compData.plannedDirectSets) || 0;
  const planTotal = Number(compData.plannedTotalSets) || 0;

  const isWorked = direct > 0 && earned >= SUBREGION_MIN_EFFECTIVE_SETS;
  const isPartial = !isWorked && earned > 0;
  const isPlanned = !isWorked && !isPartial && Boolean(compData.plannedExs?.size > 0);
  const isProjectedCovered =
    isWorked ||
    (mode === 'week_projected' &&
      direct + planDirect > 0 &&
      earned + planTotal >= SUBREGION_MIN_EFFECTIVE_SETS);
  const state = isWorked ? 'worked' : isPartial ? 'partial' : isPlanned ? 'planned' : 'unworked';
  return { state, isWorked, isPartial, isPlanned, isProjectedCovered };
}

export function computeMuscleCompartmentMap(
  m: Pick<MuscleSufficiencyItem, 'id' | 'contributions' | 'plannedExercises' | 'doneExercises'>,
  sourceModeOverride: MuscleSourceMode = 'week_done',
  catalog: readonly CatalogExercise[] = getBaseExercises()
): Record<string, CompartmentAccumulator> | null {
  const def = MUSCLE_DIAGRAM_DEFS[m.id];
  if (!def) return null;

  const compMap: Record<string, CompartmentAccumulator> = {};
  for (const col of def.columns) {
    compMap[col.key] = {
      col,
      directSets: 0,
      earnedSets: 0,
      plannedDirectSets: 0,
      plannedTotalSets: 0,
      plannedCount: 0,
      doneExs: new Set(),
      directExs: new Set(),
      plannedExs: new Set(),
    };
  }

  const mode = sourceModeOverride;
  const isTemplateMode = mode === 'schedule_full';
  const includeDone = !isTemplateMode;
  const includePlan = mode !== 'week_done';

  if (includeDone) {
    for (const c of m.contributions || []) {
      const weightedCols = getExerciseCompartmentWeightsForMuscle(m.id, c.exercise, true, catalog);
      for (const item of weightedCols) {
        const target = compMap[item.key];
        if (!target) continue;
        const isPrimaryRole = c.role !== 'Yardımcı Kas';
        const factor = isPrimaryRole ? item.weight : 1.0;
        const added = (Number(c.earnedSets) || 0) * factor;
        target.earnedSets += added;
        target.doneExs.add(c.exercise);
        if (isPrimaryRole && (item.tier === 'primary' || item.tier === 'fallback')) {
          target.directSets += added;
          target.directExs.add(c.exercise);
        }
      }
    }

    if ((m.contributions?.length ?? 0) === 0 && Array.isArray(m.doneExercises)) {
      for (const exName of m.doneExercises) {
        const weightedCols = getExerciseCompartmentWeightsForMuscle(m.id, exName, true, catalog);
        for (const item of weightedCols) {
          const target = compMap[item.key];
          if (!target) continue;
          target.doneExs.add(exName);
          if (target.earnedSets === 0) target.earnedSets = item.weight;
          if ((item.tier === 'primary' || item.tier === 'fallback') && target.directSets === 0) {
            target.directSets = item.weight;
            target.directExs.add(exName);
          }
        }
      }
    }
  }

  if (includePlan) {
    for (const pe of m.plannedExercises || []) {
      const weightedCols = getExerciseCompartmentWeightsForMuscle(m.id, pe.name, true, catalog);
      for (const item of weightedCols) {
        const target = compMap[item.key];
        if (!target) continue;
        const isPrimaryRole = pe.role !== 'Yardımcı Kas';
        const factor = isPrimaryRole ? item.weight : 1.0;
        const added = (Number(pe.sets) || 3) * factor;
        if (isTemplateMode) {
          target.earnedSets += added;
          target.doneExs.add(pe.name);
          if (isPrimaryRole && (item.tier === 'primary' || item.tier === 'fallback')) {
            target.directSets += added;
            target.directExs.add(pe.name);
          }
        } else {
          target.plannedTotalSets += added;
          if (isPrimaryRole && (item.tier === 'primary' || item.tier === 'fallback')) {
            target.plannedDirectSets += added;
          }
          target.plannedCount += 1;
          target.plannedExs.add(pe.name);
        }
      }
    }
  }

  return compMap;
}

function getPlanExercises(plan: Record<string, unknown> | null | undefined): Record<string, unknown>[] {
  if (!plan || plan.rest) return [];
  const custom = plan.customWorkout as Record<string, unknown> | undefined;
  if (custom && Array.isArray(custom.exercises)) {
    return custom.exercises as Record<string, unknown>[];
  }
  if (Array.isArray(plan.exercises)) {
    return plan.exercises as Record<string, unknown>[];
  }
  return [];
}

export function calculateWeeklyMuscleSufficiency(
  input: WeeklyMuscleInput = {}
): WeeklyMuscleSufficiencyResult {
  const sourceMode = input.sourceMode ?? 'week_done';
  const weekOffset = input.weekOffset ?? 0;
  const nowMs = input.nowMs ?? Date.now();
  const catalog = input.catalog ?? getBaseExercises();
  const bounds = getWeeklyMuscleBounds(weekOffset, nowMs);
  const allLogs = sortWorkoutLogsDesc(input.logs ?? [], nowMs);

  const weekLogs = allLogs.filter((l) => {
    if (!l || !l.date) return false;
    const dt = new Date(l.date);
    return dt >= bounds.monday && dt <= bounds.sunday;
  });

  const loggedDays = new Set(weekLogs.map((l) => new Date(l.date).getUTCDay()));
  const todayDay = new Date(nowMs).getUTCDay();
  const getIsoDay = (d: number) => (d === 0 ? 7 : d);
  const todayIso = getIsoDay(todayDay);
  const schedule = input.weeklySchedule ?? {};
  const nextSchedule = input.nextWeeklySchedule ?? {};
  const dateSchedule = input.dateSchedule ?? {};

  const map: Record<
    string,
    {
      id: MainMuscleKey;
      name: string;
      icon: string;
      desc: string;
      optimalMin: number;
      optimalMax: number;
      doneDirectSets: number;
      doneSecondarySets: number;
      planDirectSets: number;
      planSecondarySets: number;
      scheduledTotalSets: number;
      scheduledSecondarySets: number;
      doneExercises: Set<string>;
      plannedExercises: Map<string, PlannedMuscleExercise>;
      contributions: MuscleContribution[];
    }
  > = {};

  for (const m of WEEKLY_MUSCLE_CONFIG) {
    map[m.id] = {
      id: m.id,
      name: m.name,
      icon: m.icon,
      desc: m.desc,
      optimalMin: m.optimalMin,
      optimalMax: m.optimalMax,
      doneDirectSets: 0,
      doneSecondarySets: 0,
      planDirectSets: 0,
      planSecondarySets: 0,
      scheduledTotalSets: 0,
      scheduledSecondarySets: 0,
      doneExercises: new Set(),
      plannedExercises: new Map(),
      contributions: [],
    };
  }

  for (const log of weekLogs) {
    if (!Array.isArray(log.exercises)) continue;
    const dateStr = log.dateFormatted || formatDateTr(log.date);
    const sessionTitle = log.title || log.workoutName || 'Antrenman Seansı';

    for (const ex of log.exercises) {
      const cSets =
        ex.completedSetsCount !== undefined && ex.completedSetsCount !== null
          ? Number(ex.completedSetsCount)
          : Array.isArray(ex.sets)
            ? ex.sets.filter((s) => s && s.completed).length
            : Number(ex.sets) || 0;
      if (cSets <= 0) continue;

      const spec = resolveExerciseBiomechanics(
        ex.name || '',
        ex.muscle || '',
        ex.category || '',
        String(ex.id || ex.exId || ''),
        catalog
      );
      if (!spec || spec.type === 'CONDITIONING' || spec.pFactor === 0) continue;

      const exName = ex.name || ex.id || 'Hareket';
      const primId = spec.primary ? ACADEMIC_MUSCLE_TO_ID[spec.primary] : undefined;
      if (primId && map[primId] && spec.pFactor > 0) {
        const directAdd = cSets * spec.pFactor;
        map[primId]!.doneDirectSets += directAdd;
        map[primId]!.doneExercises.add(exName);
        map[primId]!.contributions.push({
          date: dateStr,
          sessionTitle,
          exercise: exName,
          rawSets: cSets,
          role: 'Ana Hedef',
          factor: spec.pFactor,
          earnedSets: Math.round(directAdd * 10) / 10,
        });
      }
      if (Array.isArray(spec.extraPrimaries) && spec.extraPrimaries.length > 0 && spec.pFactor > 0) {
        for (const extraName of spec.extraPrimaries) {
          const extraId = ACADEMIC_MUSCLE_TO_ID[extraName];
          if (extraId && map[extraId] && extraId !== primId) {
            const extraAdd = cSets * spec.pFactor;
            map[extraId]!.doneDirectSets += extraAdd;
            map[extraId]!.doneExercises.add(exName);
            map[extraId]!.contributions.push({
              date: dateStr,
              sessionTitle,
              exercise: exName,
              rawSets: cSets,
              role: 'Ana Hedef',
              factor: spec.pFactor,
              earnedSets: Math.round(extraAdd * 10) / 10,
            });
          }
        }
      }

      if (spec.sec && typeof spec.sec === 'object') {
        for (const [secName, secFactor] of Object.entries(spec.sec)) {
          const secId = ACADEMIC_MUSCLE_TO_ID[secName];
          if (secId && map[secId] && secFactor > 0) {
            const secAdd = cSets * secFactor;
            map[secId]!.doneSecondarySets += secAdd;
            map[secId]!.contributions.push({
              date: dateStr,
              sessionTitle,
              exercise: exName,
              rawSets: cSets,
              role: 'Yardımcı Kas',
              factor: secFactor,
              earnedSets: Math.round(secAdd * 10) / 10,
            });
          }
        }
      }
    }
  }

  const dayKeys = [1, 2, 3, 4, 5, 6, 0];
  let totalPlannedSessions = 0;

  for (const dKey of dayKeys) {
    const offsetFromMon = dKey === 0 ? 6 : dKey - 1;
    const dayDate = new Date(bounds.monday);
    dayDate.setUTCDate(bounds.monday.getUTCDate() + offsetFromMon);
    const isoYmd = toIsoDateKeyUtc(dayDate);

    const plan =
      dateSchedule[isoYmd] ??
      (weekOffset > 0 ? nextSchedule[String(dKey)] : undefined) ??
      schedule[String(dKey)] ??
      null;
    if (!plan || plan.rest) continue;

    const planIso = getIsoDay(dKey);
    const isCompleted = loggedDays.has(dKey);
    const isRemaining = bounds.isCurrentWeek
      ? !isCompleted && planIso >= todayIso
      : !bounds.isCurrentWeek && weekOffset > 0;

    totalPlannedSessions++;
    const exercises = getPlanExercises(plan);
    const schemeSets = Number((plan.scheme as Record<string, unknown> | undefined)?.sets) || 3;

    for (const ex of exercises) {
      const exName = String(ex.name || ex.id || '');
      const pSets = Number(ex.targetSets || ex.sets) || schemeSets;
      const spec = resolveExerciseBiomechanics(
        exName,
        String(ex.muscle || ''),
        String(ex.category || ''),
        String(ex.id || ex.exId || ''),
        catalog
      );
      if (!spec || spec.type === 'CONDITIONING' || spec.pFactor === 0) continue;

      const primId = spec.primary ? ACADEMIC_MUSCLE_TO_ID[spec.primary] : undefined;
      if (primId && map[primId] && spec.pFactor > 0) {
        const directPlan = pSets * spec.pFactor;
        map[primId]!.scheduledTotalSets += directPlan;
        if (isRemaining || sourceMode === 'schedule_full') {
          map[primId]!.planDirectSets += directPlan;
          map[primId]!.plannedExercises.set(`${exName}_${dKey}`, {
            name: exName,
            dayIdx: dKey,
            dayName: DAY_NAMES_TR[dKey] ?? `Gün ${dKey}`,
            sets: directPlan,
          });
        }
      }

      if (Array.isArray(spec.extraPrimaries) && spec.extraPrimaries.length > 0 && spec.pFactor > 0) {
        for (const extraName of spec.extraPrimaries) {
          const extraId = ACADEMIC_MUSCLE_TO_ID[extraName];
          if (extraId && map[extraId] && extraId !== primId) {
            const extraPlan = pSets * spec.pFactor;
            map[extraId]!.scheduledTotalSets += extraPlan;
            if (isRemaining || sourceMode === 'schedule_full') {
              map[extraId]!.planDirectSets += extraPlan;
              map[extraId]!.plannedExercises.set(`${exName}_${dKey}`, {
                name: exName,
                dayIdx: dKey,
                dayName: DAY_NAMES_TR[dKey] ?? `Gün ${dKey}`,
                sets: extraPlan,
              });
            }
          }
        }
      }

      if (spec.sec && typeof spec.sec === 'object') {
        for (const [secName, secFactor] of Object.entries(spec.sec)) {
          const secId = ACADEMIC_MUSCLE_TO_ID[secName];
          if (secId && map[secId] && secFactor > 0) {
            const secPlan = pSets * secFactor;
            map[secId]!.scheduledSecondarySets += secPlan;
            if (isRemaining || sourceMode === 'schedule_full') {
              map[secId]!.planSecondarySets += secPlan;
              if (!map[secId]!.plannedExercises.has(`${exName}_${dKey}`)) {
                map[secId]!.plannedExercises.set(`${exName}_${dKey}`, {
                  name: exName,
                  dayIdx: dKey,
                  dayName: DAY_NAMES_TR[dKey] ?? `Gün ${dKey}`,
                  sets: secPlan,
                  role: 'Yardımcı Kas',
                });
              }
            }
          }
        }
      }
    }
  }

  const summary = {
    totalMuscles: WEEKLY_MUSCLE_CONFIG.length,
    workedCount: 0,
    optimalCount: 0,
    insufficientCount: 0,
    unworkedCount: 0,
    highCount: 0,
  };

  const unworkedNames: string[] = [];
  const insufficientNames: string[] = [];
  const optimalNames: string[] = [];

  const muscles: MuscleSufficiencyItem[] = WEEKLY_MUSCLE_CONFIG.map((cfg) => {
    const data = map[cfg.id]!;
    const effectiveDone = Math.round((data.doneDirectSets + data.doneSecondarySets) * 10) / 10;
    const effectivePlan = Math.round((data.planDirectSets + data.planSecondarySets) * 10) / 10;
    const effectiveProjected = Math.round((effectiveDone + effectivePlan) * 10) / 10;
    const effectiveScheduledTotal =
      Math.round((data.scheduledTotalSets + data.scheduledSecondarySets) * 10) / 10;

    let evalVolume = effectiveProjected;
    let evalDirectVolume = data.doneDirectSets + data.planDirectSets;
    if (sourceMode === 'week_done') {
      evalVolume = effectiveDone;
      evalDirectVolume = data.doneDirectSets;
    } else if (sourceMode === 'schedule_full') {
      evalVolume = effectiveScheduledTotal;
      evalDirectVolume = data.scheduledTotalSets;
    }

    if (effectiveDone > 0) summary.workedCount++;

    const prelimMuscle = {
      id: cfg.id,
      contributions: data.contributions,
      plannedExercises: Array.from(data.plannedExercises.values()),
      doneExercises: Array.from(data.doneExercises),
    };
    const compMap = computeMuscleCompartmentMap(prelimMuscle, sourceMode, catalog);
    const diagramCols = MUSCLE_DIAGRAM_DEFS[cfg.id].columns;
    const totalSubCount = diagramCols.length;
    const requiredSubCount = totalSubCount > 0 ? Math.ceil(totalSubCount * 0.6) : 0;
    const minRequiredDirect = Math.round(Math.max(2, cfg.optimalMin * 0.5) * 10) / 10;

    let coveredSubCount = 0;
    const missingSubCols: MuscleColumnDef[] = [];
    if (compMap && diagramCols.length > 0) {
      for (const col of diagramCols) {
        const cData = compMap[col.key];
        const st = evaluateCompartmentState(cData, sourceMode);
        const covered = sourceMode === 'week_projected' ? st.isProjectedCovered : st.isWorked;
        if (covered) coveredSubCount++;
        else missingSubCols.push(col);
      }
    }

    let status: MuscleSufficiencyStatus = 'unworked';
    let statusBadge = 'Hiç Çalıştırılmadı';
    let statusColor = '#ef4444';
    let statusBg = 'rgba(239, 68, 68, 0.12)';
    let statusDesc = 'Bu kas grubu için antrenman hacmi bulunmuyor.';

    if (evalVolume === 0) {
      status = 'unworked';
      summary.unworkedCount++;
      unworkedNames.push(cfg.name);
      if (effectiveScheduledTotal > 0 && sourceMode === 'week_done') {
        statusDesc = `Planda ${effectiveScheduledTotal.toFixed(1)} set var ancak henüz seans yapılmadı.`;
      }
    } else if (evalDirectVolume === 0) {
      status = 'insufficient';
      statusBadge = 'Sadece Yardımcı Çalıştı';
      statusColor = '#f59e0b';
      statusBg = 'rgba(245, 158, 11, 0.12)';
      statusDesc = `Bu kas için doğrudan bir hareket yapılmadı (diğer hareketlerden ${evalVolume.toFixed(1)} set yardımcı etki aldı).`;
      summary.insufficientCount++;
      insufficientNames.push(cfg.name);
    } else if (evalVolume < cfg.optimalMin) {
      status = 'insufficient';
      statusBadge = 'Az Çalıştı';
      statusColor = '#f59e0b';
      statusBg = 'rgba(245, 158, 11, 0.12)';
      statusDesc = `Haftalık hedefin altında kaldı (${evalVolume.toFixed(1)}/${cfg.optimalMin} set).`;
      summary.insufficientCount++;
      insufficientNames.push(cfg.name);
    } else if (evalDirectVolume < minRequiredDirect) {
      status = 'insufficient';
      statusBadge = 'Doğrudan Set Az';
      statusColor = '#f59e0b';
      statusBg = 'rgba(245, 158, 11, 0.12)';
      statusDesc = `Toplam ${evalVolume.toFixed(1)} setin çoğu yan etkiden geldi; en az ${minRequiredDirect.toFixed(0)} doğrudan set gerekir.`;
      summary.insufficientCount++;
      insufficientNames.push(cfg.name);
    } else if (requiredSubCount > 0 && coveredSubCount < requiredSubCount) {
      status = 'insufficient';
      statusBadge = `Eksik Bölge (${coveredSubCount}/${totalSubCount})`;
      statusColor = '#f59e0b';
      statusBg = 'rgba(245, 158, 11, 0.12)';
      const missingLabels = missingSubCols
        .map((c) => c.label.split('(')[0]?.trim() ?? c.label)
        .slice(0, 2)
        .join(', ');
      statusDesc = `Toplam ${evalVolume.toFixed(1)} set var ancak yalnızca ${coveredSubCount}/${totalSubCount} alt bölge doğrudan çalıştı (${missingLabels} eksik).`;
      summary.insufficientCount++;
      insufficientNames.push(cfg.name);
    } else if (evalVolume <= cfg.optimalMax) {
      status = 'optimal';
      statusBadge = 'İdeal Seviye';
      statusColor = '#10b981';
      statusBg = 'rgba(16, 185, 129, 0.12)';
      statusDesc = `İdeal çalışma aralığında (${evalVolume.toFixed(1)} set • ${coveredSubCount}/${totalSubCount} alt bölge).`;
      summary.optimalCount++;
      optimalNames.push(cfg.name);
    } else {
      status = 'high';
      statusBadge = 'Çok Yoğun Çalıştı';
      statusColor = '#818cf8';
      statusBg = 'rgba(129, 140, 248, 0.12)';
      statusDesc = `Çok yoğun çalıştı (${evalVolume.toFixed(1)} set); dinlenmeye özen gösterin.`;
      summary.highCount++;
      optimalNames.push(cfg.name);
    }

    return {
      id: cfg.id,
      name: cfg.name,
      icon: cfg.icon,
      desc: cfg.desc,
      optimalMin: cfg.optimalMin,
      optimalMax: cfg.optimalMax,
      doneDirectSets: Math.round(data.doneDirectSets * 10) / 10,
      doneSecondarySets: Math.round(data.doneSecondarySets * 10) / 10,
      effectiveDone,
      planDirectSets: Math.round(data.planDirectSets * 10) / 10,
      planSecondarySets: Math.round(data.planSecondarySets * 10) / 10,
      effectivePlan,
      projectedSets: effectiveProjected,
      scheduledTotalSets: effectiveScheduledTotal,
      effectiveTotal: evalVolume,
      evalDirectVolume: Math.round(evalDirectVolume * 10) / 10,
      minRequiredDirect,
      coveredSubCount,
      totalSubCount,
      requiredSubCount,
      missingSubCols,
      status,
      statusBadge,
      statusColor,
      statusBg,
      statusDesc,
      doneExercises: Array.from(data.doneExercises),
      plannedExercises: Array.from(data.plannedExercises.values()),
      contributions: data.contributions,
    };
  });

  return {
    bounds,
    sourceMode,
    weekOffset,
    totalDoneSessions: weekLogs.length,
    totalPlannedSessions,
    summary,
    unworkedNames,
    insufficientNames,
    optimalNames,
    muscles,
  };
}

export function computeMuscleMapSnapshot(input: WeeklyMuscleInput = {}): MuscleMapSnapshot {
  const catalog = input.catalog ?? getBaseExercises();
  const sourceMode = input.sourceMode ?? 'week_done';
  const suff = calculateWeeklyMuscleSufficiency(input);
  const subMuscleCount = Object.values(MUSCLE_DIAGRAM_DEFS).reduce(
    (acc, def) => acc + def.columns.length,
    0
  );
  const compartmentsByMuscle: Record<
    string,
    Record<string, { directSets: number; earnedSets: number }>
  > = {};

  for (const m of suff.muscles) {
    const cmap = computeMuscleCompartmentMap(m, sourceMode, catalog);
    const cols: Record<string, { directSets: number; earnedSets: number }> = {};
    if (cmap) {
      for (const [k, v] of Object.entries(cmap)) {
        cols[k] = {
          directSets: Math.round((Number(v.directSets) || 0) * 100) / 100,
          earnedSets: Math.round((Number(v.earnedSets) || 0) * 100) / 100,
        };
      }
    }
    compartmentsByMuscle[m.id] = cols;
  }

  return {
    majorMuscleCount: suff.muscles.length,
    subMuscleCount,
    muscleSufficiency: suff,
    compartmentsByMuscle,
  };
}

export function analyzeIntraSessionFatigueAndDropOff(
  workoutLogs: readonly WorkoutLogRecord[],
  bodyweightKg = 75,
  catalog: readonly CatalogExercise[] = getBaseExercises()
): FatigueAnalysisResult {
  const logs = sortWorkoutLogsDesc(Array.isArray(workoutLogs) ? workoutLogs : []);
  const latestByEx = new Map<string, FatigueAnalysisItem>();

  for (const log of logs) {
    if (!log || !Array.isArray(log.exercises)) continue;
    for (const ex of log.exercises) {
      if (!ex || ex.isInterSetExtra) continue;
      const canonicalEx = resolveCanonicalWorkoutExercise(ex, catalog);
      const mode = getExerciseMetricMode(canonicalEx, catalog);
      if (mode === 'cardio_min') continue;

      const key = String(canonicalEx.id || canonicalEx.name || ex.id || ex.name || '');
      if (!key || latestByEx.has(key)) continue;

      const completedSets = getExerciseSetArray(ex.sets).filter(
        (st) => st && st.completed && (Number(st.reps) > 0 || Number(st.weight) > 0)
      );
      if (completedSets.length < 2) continue;

      const isTime = mode === 'time_sec';
      const isBw = isExerciseBodyweight(canonicalEx, catalog);
      const unitLabel = isTime ? 'sn' : 'tekrar';

      const weights = completedSets.map((st) => {
        const val = Number.parseFloat(String(st.weight ?? ''));
        return !Number.isNaN(val) && val > 0 ? val : 0;
      });
      const repsArr = completedSets.map((st) =>
        Math.max(0, Number.parseInt(String(st.reps ?? 0), 10) || 0)
      );
      const e1rms = completedSets.map((st) =>
        computeSetEpleyE1RM(canonicalEx, st.weight, st.reps, bodyweightKg, catalog)
      );

      const firstReps = repsArr[0]!;
      const lastReps = repsArr[repsArr.length - 1]!;
      const firstWeight = weights[0]!;
      const lastWeight = weights[weights.length - 1]!;
      const minWeight = Math.min(...weights);
      const maxWeight = Math.max(...weights);
      const hasAddedLoad = maxWeight > 0;

      const repDelta = lastReps - firstReps;
      const weightDelta = Math.round((lastWeight - firstWeight) * 10) / 10;

      const firstE1RM = e1rms[0]!;
      const lastE1RM = e1rms[e1rms.length - 1]!;
      const avgReps = repsArr.reduce((s: number, r: number) => s + r, 0) / repsArr.length;
      let retentionPct =
        firstReps > 0 ? Math.min(100, Math.round((avgReps / firstReps) * 100)) : 100;

      const setChainText = completedSets
        .map((st, idx) => {
          const wVal = weights[idx]!;
          let wStr = '';
          if (isBw) wStr = wVal > 0 ? `BW(+${wVal}kg) × ` : '';
          else if (wVal > 0) wStr = `${wVal}kg × `;
          return `${idx + 1}. Set: <strong>${wStr}${st.reps} ${unitLabel}</strong>`;
        })
        .join(' <span style="color:#CBD5E1;">➔</span> ');

      let category: FatigueAnalysisItem['category'] = 'normal_fatigue';
      let badgeText = '';
      let badgeStyle = '';
      let reasonText = '';
      let adviceText = '';
      let sortPriority = 2;

      if (isTime) {
        const peakTimeSets = hasAddedLoad
          ? completedSets.filter((_, idx) => weights[idx] === maxWeight)
          : completedSets;
        const refFirst =
          peakTimeSets.length >= 2
            ? Number.parseInt(String(peakTimeSets[0]?.reps ?? 0), 10) || 0
            : firstReps;
        const refLast =
          peakTimeSets.length >= 2
            ? Number.parseInt(String(peakTimeSets[peakTimeSets.length - 1]?.reps ?? 0), 10) || 0
            : lastReps;
        const secDelta = refLast - refFirst;
        const secDrop = refFirst - refLast;
        const secDropPct = refFirst > 0 ? Math.round((secDrop / refFirst) * 100) : 0;

        if (maxWeight > minWeight && lastWeight > firstWeight && lastE1RM >= firstE1RM) {
          category = 'pyramid';
          sortPriority = 3;
          retentionPct = 100;
          badgeText = `Piramit Güç Artışı (+${weightDelta} kg)`;
          badgeStyle = 'background:#2C2550; color:#F3E8FF; border:1px solid #A78BFA;';
          reasonText = `Ek ağırlığı <strong>${firstWeight} kg'dan ${lastWeight} kg'a</strong> çıkararak yükü artırdın; bu bir yorgunluk kaybı değil kademeli yüklenmedir.`;
          adviceText = `Sonraki seansta zirve ağırlığında (<strong>${lastWeight} kg</strong>) <strong>+5 sn</strong> daha uzun tutmaya odaklan.`;
        } else if (secDrop >= 10 && secDropPct >= 25) {
          category = 'early_drop';
          sortPriority = 1;
          badgeText = `Süre Düşüşü (-${secDrop} sn)`;
          badgeStyle = 'background:#7F1D1D; color:#FECACA; border:1px solid #EF4444;';
          reasonText = `İlk çalışma setinde <strong>${refFirst} sn</strong> tuttuktan sonra son sette <strong>${refLast} sn</strong> seviyesine (-${secDrop} sn, %${secDropPct}) düştün.`;
          adviceText =
            !isBw || hasAddedLoad
              ? `İlk sette kasını son saniyeye kadar tüketme ve set arası dinlenmeyi <strong>+30 sn</strong> uzat.`
              : `Vücut ağırlığında ilk sette kendini erken tüketme (<strong>${Math.max(10, refFirst - 5)} sn</strong> bırak) ve set arası dinlenmeni <strong>+30 sn</strong> uzat.`;
        } else if (secDelta < 0) {
          category = 'normal_fatigue';
          sortPriority = 2;
          badgeText = `Doğal İzometrik Yorgunluk (${secDelta} sn)`;
          badgeStyle = 'background:#0C4A6E; color:#BAE6FD; border:1px solid #0284C7;';
          reasonText = `İzometrik tutuşta <strong>${refFirst} sn</strong>'den <strong>${refLast} sn</strong>'ye ufak iniş (%${secDropPct}) sinir-kas yorgunluğu sınırları içinde ve sağlıklıdır.`;
          adviceText =
            isBw && !hasAddedLoad
              ? `Ağırlık eklemene gerek yok; sonraki seansta tüm setlerde <strong>${refFirst} sn</strong> tutuşu korumayı hedefle.`
              : `Mevcut yükle devam et; tüm setlerde <strong>${refFirst} sn</strong>'ye ulaştığında süreyi artır.`;
        } else {
          category = 'rock_solid';
          sortPriority = 3;
          const gainLabel = secDelta > 0 ? `+${secDelta} sn Artış` : 'Sıfır Kayıp';
          badgeText = `Tam Dayanıklılık (${gainLabel})`;
          badgeStyle = 'background:#14532D; color:#BBF7D0; border:1px solid #22C55E;';
          reasonText = `Tüm setlerde tutuş süreni korudun (${refFirst} ➔ ${refLast} sn). Core ve izometrik dayanıklılığın bu süreye tamamen hazır.`;
          adviceText =
            isBw && !hasAddedLoad
              ? `Harika! Sonraki antrenmanda her sete <strong>+5 sn</strong> ekleyebilir veya bir üst zorlukta vücut ağırlığı varyasyonuna geçebilirsin.`
              : `Harika! Sonraki antrenmanda süreyi <strong>+5 sn</strong> artırabilirsin.`;
        }
      } else if (maxWeight > minWeight) {
        let isNonDecreasing = true;
        let isNonIncreasing = true;
        for (let i = 1; i < weights.length; i++) {
          if (weights[i]! < weights[i - 1]!) isNonDecreasing = false;
          if (weights[i]! > weights[i - 1]!) isNonIncreasing = false;
        }
        const peakSetsIndices = weights.reduce<number[]>(
          (arr, w, idx) => (w === maxWeight ? arr.concat(idx) : arr),
          []
        );
        const hasTopSetCollapse =
          peakSetsIndices.length >= 2 &&
          repsArr[peakSetsIndices[0]!]! - repsArr[peakSetsIndices[peakSetsIndices.length - 1]!]! >= 3;

        if (hasTopSetCollapse) {
          const topFirstR = repsArr[peakSetsIndices[0]!]!;
          const topLastR = repsArr[peakSetsIndices[peakSetsIndices.length - 1]!]!;
          const topDelta = topLastR - topFirstR;
          const avgPeakReps =
            peakSetsIndices.reduce((s, idx) => s + repsArr[idx]!, 0) / peakSetsIndices.length;
          retentionPct =
            topFirstR > 0 ? Math.min(100, Math.round((avgPeakReps / topFirstR) * 100)) : retentionPct;

          category = 'early_drop';
          sortPriority = 1;
          badgeText = `Ağır Set Düşüşü (${topDelta} ${unitLabel})`;
          badgeStyle = 'background:#7F1D1D; color:#FECACA; border:1px solid #EF4444;';
          reasonText = `En ağır çalışma kilon olan <strong>${maxWeight} kg</strong> setlerinde <strong>${topFirstR} ${unitLabel}</strong>'dan <strong>${topLastR} ${unitLabel}</strong>'a (${topDelta}) düşüş oldu.`;
          adviceText = `İlk <strong>${maxWeight} kg</strong> setinde cepte 1-2 tekrar bırak ve ağır setler arasında <strong>2-3 dakika</strong> dinlen.`;
        } else if (isNonDecreasing && lastWeight > firstWeight) {
          if (lastE1RM >= firstE1RM * 0.99) {
            const e1rmGainPct = Math.max(
              1,
              Math.round(((lastE1RM - firstE1RM) / Math.max(1, firstE1RM)) * 100)
            );
            category = 'pyramid';
            sortPriority = 3;
            retentionPct = 100;
            badgeText = `Piramit Güç Artışı (+${weightDelta} kg)`;
            badgeStyle = 'background:#2C2550; color:#F3E8FF; border:1px solid #A78BFA;';
            reasonText = `Ağırlığı <strong>${firstWeight} kg'dan ${lastWeight} kg'a</strong> yükselttin. Ağır kiloda tekrarı (${lastReps} ${unitLabel}) tutabilmen kuvvet artışıdır (tahmini güç +%${e1rmGainPct}).`;
            adviceText = `Artan piramit planın gayet dengeli. Sonraki seansta zirve kilon olan <strong>${lastWeight} kg</strong> ile <strong>+1 ${unitLabel}</strong> fazla hedeflenebilir.`;
          } else {
            category = 'normal_fatigue';
            sortPriority = 2;
            badgeText = `Ağır Set Geçişi (+${weightDelta} kg)`;
            badgeStyle = 'background:#0C4A6E; color:#BAE6FD; border:1px solid #0284C7;';
            reasonText = `Setlerde kilo artırınca (${firstWeight} ➔ ${lastWeight} kg) tekrar sayısı ${firstReps}'ten ${lastReps}'e indi.`;
            adviceText = `Yeni ağırlık atlayışında <strong>${lastWeight} kg</strong> ile en az 6-8 tekrar çıkarabileceğin basamak seç.`;
          }
        } else if (isNonIncreasing && lastWeight < firstWeight && repDelta <= -3) {
          category = 'early_drop';
          sortPriority = 1;
          badgeText = `Güç & Kilo Düşüşü (${weightDelta} kg / ${repDelta} ${unitLabel})`;
          badgeStyle = 'background:#7F1D1D; color:#FECACA; border:1px solid #EF4444;';
          reasonText = `1. sette <strong>${firstWeight} kg × ${firstReps} ${unitLabel}</strong> sonrası yorgunlukla hem kilo (${lastWeight} kg) hem tekrar (${lastReps} ${unitLabel}) düştü.`;
          adviceText = `Gelecek seansta çalışmaya <strong>${Math.round(((firstWeight + lastWeight) / 2) * 2) / 2} kg</strong> bandında başla ve tüm setlerde tekrarı koru.`;
        } else {
          const isBackOffPattern = peakSetsIndices[0]! > 0 && lastWeight < maxWeight;
          category = 'drop_set';
          sortPriority = 2;
          retentionPct = Math.min(100, Math.round((lastE1RM / Math.max(0.5, firstE1RM)) * 100));
          badgeText = isBackOffPattern
            ? `Top-Set & Kontrollü İniş`
            : `Kontrollü Kilo Düşürme (${weightDelta} kg)`;
          badgeStyle = 'background:#7C2D12; color:#FDE68A; border:1px solid #F59E0B;';
          reasonText = isBackOffPattern
            ? `Isınma sonrası <strong>${maxWeight} kg</strong> ana sete çıkıp ardından <strong>${lastWeight} kg × ${lastReps} ${unitLabel}</strong> kontrollü destek (back-off) seti uyguladın.`
            : `Yorgunluğa rağmen kilonu kontrollü indirip (${firstWeight} ➔ ${lastWeight} kg) son sette <strong>${lastReps} ${unitLabel}</strong> hacmini korudun (drop-set).`;
          adviceText = isBackOffPattern
            ? `Sonraki antrenmanda ana çalışma setin olan <strong>${maxWeight} kg</strong> yükünü tekrar veya +1-2 kg artırmaya odaklan.`
            : `Temel güç seviyesini ölçmek için gelecek seansta tüm setleri sabit <strong>${firstWeight} kg</strong> veya bir alt sabit kiloda yapmayı deneyebilirsin.`;
        }
      } else if (repDelta <= -3) {
        category = 'early_drop';
        sortPriority = 1;
        const repDropPct = firstReps > 0 ? Math.round(((firstReps - lastReps) / firstReps) * 100) : 0;
        badgeText = `Hızlı Güç Düşüşü (${repDelta} ${unitLabel})`;
        badgeStyle = 'background:#7F1D1D; color:#FECACA; border:1px solid #EF4444;';
        reasonText = `Aynı yükte 1. sette <strong>${firstReps} ${unitLabel}</strong> çıkarıp son sette <strong>${lastReps} ${unitLabel}</strong> seviyesine (%${repDropPct} düşüş) indin. İlk sette cepte tekrar bırakmamış veya kısa dinlenmiş olabilirsin.`;
        adviceText = `Bir sonraki seansta 1. sette <strong>${Math.max(1, firstReps - 1)} ${unitLabel}</strong> yapıp cepte 1-2 tekrar bırak ve set arası dinlenmeni <strong>+30 saniye</strong> uzat.`;
      } else if (repDelta === -1 || repDelta === -2) {
        category = 'normal_fatigue';
        sortPriority = 2;
        badgeText = `Doğal Kas Yorgunluğu (${repDelta} ${unitLabel})`;
        badgeStyle = 'background:#0C4A6E; color:#BAE6FD; border:1px solid #0284C7;';
        reasonText = `1. sette <strong>${firstReps} ${unitLabel}</strong> yapıp sonraki setlerde <strong>${lastReps} ${unitLabel}</strong> seviyesinde kalman bilimsel olarak sağlıklı gelişim aralığıdır.`;
        adviceText =
          isBw && !hasAddedLoad
            ? `Aynı hareketle devam et; tüm setlerde düşmeden <strong>${firstReps} ${unitLabel}</strong> çıkardığında +1-2 tekrar artırabilirsin.`
            : `Kilonu değiştirme; tüm setlerde düşmeden <strong>${firstReps} ${unitLabel}</strong> çıkardığında bir üst kiloya geçme vaktin gelmiştir.`;
      } else {
        category = 'rock_solid';
        sortPriority = 3;
        const gainLabel = repDelta > 0 ? `+${repDelta} ${unitLabel} Artış` : 'Sıfır Kayıp';
        badgeText = `Tam Dayanıklılık (${gainLabel})`;
        badgeStyle = 'background:#14532D; color:#BBF7D0; border:1px solid #22C55E;';
        reasonText = `İlk setten son sete kadar gücün hiç düşmedi (${firstReps} ➔ ${lastReps} ${unitLabel}). Kasların bu yükte tamamen rahatlamış durumda.`;
        adviceText =
          isBw && !hasAddedLoad
            ? `Bu seviyeye hakimsin. Sonraki antrenmanda her sete <strong>+1-2 ${unitLabel}</strong> ekleyebilir veya zorluğu artırabilirsin.`
            : `Bu kilo artık senin için rahatlamış. Bir sonraki antrenmanda ağırlığı <strong>+1 ile +2.5 kg</strong> artırabilir veya her sete <strong>+1-2 ${unitLabel}</strong> ekleyebilirsin.`;
      }

      latestByEx.set(key, {
        key,
        name: canonicalEx.name || ex.name || key,
        dateFormatted: log.dateFormatted || log.date || '',
        setsCount: completedSets.length,
        firstReps,
        lastReps,
        firstWeight,
        lastWeight,
        maxWeight,
        repDelta,
        weightDelta,
        retentionPct,
        unitLabel,
        isTimeBased: isTime,
        isBodyweight: isBw,
        setChainText,
        category,
        badgeText,
        badgeStyle,
        reasonText,
        adviceText,
        sortPriority,
      });
    }
  }

  const items = Array.from(latestByEx.values()).sort((a, b) => a.sortPriority - b.sortPriority);
  const avgRetention =
    items.length > 0 ? Math.round(items.reduce((s, it) => s + it.retentionPct, 0) / items.length) : 100;

  return {
    items,
    avgRetention,
    earlyDropCount: items.filter((i) => i.category === 'early_drop').length,
    normalFatigueCount: items.filter((i) => i.category === 'normal_fatigue').length,
    rockSolidCount: items.filter((i) => i.category === 'rock_solid').length,
    pyramidCount: items.filter((i) => i.category === 'pyramid').length,
    dropSetCount: items.filter((i) => i.category === 'drop_set').length,
  };
}

export function analyzeExerciseProgressionHistory(
  workoutLogs: readonly WorkoutLogRecord[],
  bodyweightKg = 75,
  catalog: readonly CatalogExercise[] = getBaseExercises()
): ProgressionAnalysisResult {
  const logs = sortWorkoutLogsDesc(Array.isArray(workoutLogs) ? workoutLogs : []);
  const chronological = [...logs].reverse();
  const historyMap = new Map<
    string,
    {
      key: string;
      id: string;
      name: string;
      isBodyweight: boolean;
      isTimeBased: boolean;
      entries: Array<{
        date: string;
        dateFormatted: string;
        setsCount: number;
        maxWeight: number;
        maxReps: number;
        e1rm: number;
        totalReps: number;
        avgReps: number;
        volume: number;
      }>;
    }
  >();

  for (const log of chronological) {
    if (!log || !Array.isArray(log.exercises)) continue;
    for (const ex of log.exercises) {
      if (!ex || ex.isInterSetExtra) continue;
      const canonicalEx = resolveCanonicalWorkoutExercise(ex, catalog);
      const mode = getExerciseMetricMode(canonicalEx, catalog);
      if (mode === 'cardio_min') continue;

      const completedSets = getExerciseSetArray(ex.sets).filter(
        (st) => st && st.completed && (Number(st.reps) > 0 || Number(st.weight) > 0)
      );
      if (completedSets.length === 0 && (!ex.completedSetsCount || ex.completedSetsCount === 0)) continue;

      const key = String(canonicalEx.id || canonicalEx.name || ex.id || ex.name || '');
      if (!key) continue;

      const pairedBest = pickBestPairedSet(canonicalEx, completedSets, bodyweightKg, catalog);
      const maxWeight = pairedBest ? Number(pairedBest.weight) || 0 : Number(ex.maxWeight) || 0;
      const maxReps = pairedBest
        ? Number.parseInt(String(pairedBest.reps ?? 0), 10) || 0
        : Number(ex.maxReps) || 0;
      const e1rm = computeSetEpleyE1RM(canonicalEx, maxWeight, maxReps, bodyweightKg, catalog);
      const totalReps =
        completedSets.length > 0
          ? completedSets.reduce((s: number, st: WorkoutSetRecord) => s + (Number(st.reps) || 0), 0)
          : maxReps;
      const avgReps =
        completedSets.length > 0
          ? Math.round((totalReps / completedSets.length) * 10) / 10
          : maxReps;
      const volume = Number(ex.exerciseVolume) || 0;

      if (!historyMap.has(key)) {
        historyMap.set(key, {
          key,
          id: canonicalEx.id || ex.id || '',
          name: canonicalEx.name || ex.name || key,
          isBodyweight: isExerciseBodyweight(canonicalEx, catalog),
          isTimeBased: mode === 'time_sec',
          entries: [],
        });
      }

      historyMap.get(key)!.entries.push({
        date: log.date || '',
        dateFormatted: log.dateFormatted || log.date || '',
        setsCount: completedSets.length || ex.completedSetsCount || 1,
        maxWeight,
        maxReps,
        e1rm,
        totalReps,
        avgReps,
        volume,
      });
    }
  }

  const results: ProgressionAnalysisItem[] = [];
  historyMap.forEach((item) => {
    const entries = item.entries;
    const count = entries.length;
    const first = entries[0]!;
    const latest = entries[count - 1]!;
    const unit = item.isTimeBased ? 'sn' : 'tekrar';

    const peak = entries.reduce((best, cur) => {
      if (cur.e1rm > best.e1rm) return cur;
      if (cur.e1rm === best.e1rm && cur.maxWeight > best.maxWeight) return cur;
      if (
        cur.e1rm === best.e1rm &&
        cur.maxWeight === best.maxWeight &&
        cur.maxReps >= best.maxReps
      )
        return cur;
      return best;
    }, entries[0]!);

    const formatPerf = (snap: (typeof entries)[number]) => {
      if (item.isBodyweight) {
        return snap.maxWeight > 0
          ? `BW(+${snap.maxWeight} kg) × ${snap.maxReps} ${unit}`
          : `${snap.maxReps} ${unit} (${snap.setsCount} set, toplam ${snap.totalReps} ${unit})`;
      }
      if (snap.maxWeight > 0) return `${snap.maxWeight} kg × ${snap.maxReps} ${unit}`;
      return `${snap.maxReps} ${unit} (${snap.setsCount} set, toplam ${snap.totalReps} ${unit})`;
    };

    const hasAddedLoadLatest = latest.maxWeight > 0;
    const isPureBwOrTimeLatest = (item.isBodyweight || item.isTimeBased) && !hasAddedLoadLatest;
    const hasHigherPeak =
      count >= 2 &&
      peak.e1rm > latest.e1rm + 0.05 &&
      (peak.maxWeight > latest.maxWeight ||
        (peak.maxWeight === latest.maxWeight && peak.maxReps > latest.maxReps));

    let twoSessionFatigue = false;
    if (count >= 3) {
      const prev = entries[count - 2]!;
      const prev2 = entries[count - 3]!;
      if (
        hasHigherPeak &&
        prev.e1rm < peak.e1rm - 0.5 &&
        latest.e1rm < peak.e1rm - 0.5 &&
        latest.e1rm <= prev.e1rm + 0.25 &&
        prev.e1rm < prev2.e1rm + 0.01
      ) {
        twoSessionFatigue = true;
      }
    }

    let status: ProgressionAnalysisItem['status'] = 'baseline';
    let badgeText = 'İlk Kayıt Alındı';
    let badgeStyle =
      'background:#2C2550; color:#F3E8FF; border:1px solid rgba(167, 139, 250, 0.45);';
    let changeHeadline = 'Başlangıç seviyen kaydedildi';
    let coachNote = isPureBwOrTimeLatest
      ? `Bir sonraki antrenmanda <strong>${item.isTimeBased ? `${latest.maxReps + 5} sn` : `${latest.maxReps + 1} ${unit}`}</strong> hedefleyerek ilk gelişim adımını at!`
      : `Bir sonraki antrenmanda <strong>${latest.maxWeight > 0 ? `${latest.maxWeight} kg ile ${latest.maxReps + 1} ${unit}` : `${latest.maxReps + 1} ${unit}`}</strong> hedefleyerek ilk gelişim adımını at!`;
    let sortOrder = 3;

    if (count >= 2) {
      const weightDiff = Math.round((latest.maxWeight - first.maxWeight) * 10) / 10;
      const maxRepsDiff = latest.maxReps - first.maxReps;
      const totalRepsDiff = latest.totalReps - first.totalReps;
      const e1rmDiff = Math.round((latest.e1rm - first.e1rm) * 100) / 100;
      const volDiffPct =
        first.volume > 0 ? Math.round(((latest.volume - first.volume) / first.volume) * 100) : 0;

      if (twoSessionFatigue) {
        status = 'dip';
        sortOrder = 2;
        badgeText = '2 Seansta Belirgin Yorgunluk';
        badgeStyle = 'background:#7F1D1D; color:#FECACA; border:1px solid #EF4444;';
        changeHeadline = `Zirve rekorun (${formatPerf(peak)}) sonrası son 2 antrenmandır üst üste performans düşüşü var`;
        coachNote = `Kasların ve sinir sistemin toparlanmaya ihtiyaç duyuyor olabilir. Bir sonraki seansta hafifleme (deload) yap veya uyku/beslenmeni gözden geçirip <strong>${formatPerf(peak)}</strong> zirvene dön.`;
      } else if (hasHigherPeak && peak.e1rm > latest.e1rm * 1.03 && e1rmDiff <= 0) {
        status = 'dip';
        sortOrder = 2;
        badgeText = 'Geçici Dalgalanma';
        badgeStyle = 'background:#7C2D12; color:#FDE68A; border:1px solid #F59E0B;';
        changeHeadline = `Zirve rekorun ${formatPerf(peak)}; son seansta (${formatPerf(latest)}) geçici bir düşüş oldu`;
        coachNote = `Tek günlük dalgalanma normaldir (yorgunluk veya sıralama farkı). Gelecek seansta zirven olan <strong>${formatPerf(peak)}</strong> seviyesini hedefle.`;
      } else if (hasHigherPeak && e1rmDiff > 0 && latest.e1rm < peak.e1rm * 0.92) {
        status = 'dip';
        sortOrder = 2;
        badgeText = 'Zirve Altında Tek Günlük Düşüş';
        badgeStyle = 'background:#7C2D12; color:#FDE68A; border:1px solid #F59E0B;';
        changeHeadline = `Başlangıcın önündesin ama zirven olan ${formatPerf(peak)} altında kaldın`;
        coachNote = `Bir sonraki antrenmanda tempoyu koruyup tekrar zirven olan <strong>${formatPerf(peak)}</strong> seviyesine odaklan.`;
      } else if (weightDiff > 0 && e1rmDiff >= 0) {
        status = 'progressed';
        sortOrder = 1;
        badgeText = `+${weightDiff} kg Güç Artışı`;
        badgeStyle = 'background:#14532D; color:#BBF7D0; border:1px solid #22C55E;';
        changeHeadline = `Ağırlık ${first.maxWeight} kg'dan ${latest.maxWeight} kg'a (${formatPerf(latest)}) yükseldi!`;
        coachNote = `Harika ilerleme! Bu yeni yükte (${latest.maxWeight} kg) tüm çalışma setlerinde hedef tekrarını sağlamlaştır.`;
      } else if (
        (weightDiff === 0 && (maxRepsDiff > 0 || totalRepsDiff >= 2)) ||
        (e1rmDiff > 0 && weightDiff >= 0)
      ) {
        status = 'progressed';
        sortOrder = 1;
        const gainStr =
          maxRepsDiff > 0
            ? `+${maxRepsDiff} ${unit}`
            : e1rmDiff > 0
              ? `+${Math.round(((latest.e1rm - first.e1rm) / Math.max(1, first.e1rm)) * 100)}% Güç`
              : `Toplam +${totalRepsDiff} ${unit}`;
        badgeText = `${gainStr} Gelişim`;
        badgeStyle = 'background:#14532D; color:#BBF7D0; border:1px solid #22C55E;';
        changeHeadline =
          maxRepsDiff > 0
            ? `En iyi setin ${first.maxReps} ${unit} ➔ ${latest.maxReps} ${unit} seviyesine çıktı!`
            : `Performansın ${formatPerf(first)} ➔ ${formatPerf(latest)} seviyesine yükseldi!`;
        coachNote = isPureBwOrTimeLatest
          ? `Dayanıklılığın net biçimde artıyor. Sonraki seansta her sette ${item.isTimeBased ? '+5 sn süre' : '+1-2 tekrar'} eklemeye devam et.`
          : `Kas dayanıklılığın ve gücün artıyor. Tüm setlerde 12 ${unit} barajını geçtiğinde ağırlığı +1 ile +2.5 kg artırabilirsin.`;
      } else if (volDiffPct >= 8) {
        status = 'progressed';
        sortOrder = 1;
        badgeText = `+%${volDiffPct} Kapasite Artışı`;
        badgeStyle = 'background:#14532D; color:#BBF7D0; border:1px solid #22C55E;';
        changeHeadline = `Toplam çalışma hacmin %${volDiffPct} büyüdü!`;
        coachNote = `Hareket üzerindeki kontrolün ve iş kapasiten net biçimde yukarı gidiyor.`;
      } else if (weightDiff === 0 && maxRepsDiff === 0 && totalRepsDiff === 0) {
        status = 'plateau';
        sortOrder = 2;
        badgeText = `${count} Seanstır Sabit`;
        badgeStyle = 'background:#7C2D12; color:#FDE68A; border:1px solid #F59E0B;';
        changeHeadline = `${count} antrenmandır aynı seviyedesin (${formatPerf(latest)})`;
        coachNote = `Bu takılmayı kırmak için gelecek antrenmanda sadece <strong>1. sette ${item.isTimeBased ? '+5 sn' : '+1 ' + unit}</strong> artırmayı dene!`;
      } else {
        status = 'dip';
        sortOrder = 2;
        badgeText = 'Geçici Dalgalanma';
        badgeStyle = 'background:#7C2D12; color:#FDE68A; border:1px solid #F59E0B;';
        changeHeadline = `${hasHigherPeak ? `Zirve rekorun ${formatPerf(peak)}; son` : `İlk kayda göre son`} seansta hafif düşüş var (${formatPerf(latest)})`;
        coachNote = `Tek günlük yorgunluk veya antrenman sırası kaynaklı olabilir. Gelecek seansta <strong>${formatPerf(peak)}</strong> seviyesini hedefle.`;
      }
    }

    results.push({
      key: item.key,
      id: item.id,
      name: item.name,
      sessionsCount: count,
      firstWeight: first.maxWeight,
      firstReps: first.maxReps,
      latestWeight: latest.maxWeight,
      latestReps: latest.maxReps,
      peakWeight: peak.maxWeight,
      peakReps: peak.maxReps,
      firstPerfText: formatPerf(first),
      latestPerfText: formatPerf(latest),
      peakPerfText: formatPerf(peak),
      firstDate: first.dateFormatted,
      latestDate: latest.dateFormatted,
      peakDate: peak.dateFormatted,
      hasHigherPeak,
      twoSessionFatigue,
      status,
      badgeText,
      badgeStyle,
      changeHeadline,
      coachNote,
      sortOrder,
    });
  });

  results.sort((a, b) => a.sortOrder - b.sortOrder || b.sessionsCount - a.sessionsCount);

  return {
    items: results,
    progressedCount: results.filter((r) => r.status === 'progressed').length,
    plateauCount: results.filter((r) => r.status === 'plateau' || r.status === 'dip').length,
    baselineCount: results.filter((r) => r.status === 'baseline').length,
    twoSessionFatigueCount: results.filter((r) => r.twoSessionFatigue).length,
  };
}

export function calculateWeeklyFitnessAndCardioScores(input: WeeklyScoresInput = {}) {
  const weekOffset = input.weekOffset ?? 0;
  const nowMs = input.nowMs ?? Date.now();
  const catalog = input.catalog ?? getBaseExercises();
  const bounds = getWeeklyMuscleBounds(weekOffset, nowMs);
  const allLogs = sortWorkoutLogsDesc(input.logs ?? [], nowMs);
  const weekLogs = allLogs.filter((l) => {
    if (!l || !l.date) return false;
    const dt = new Date(l.date);
    return dt >= bounds.monday && dt <= bounds.sunday;
  });

  const muscleDoneAnalysis = calculateWeeklyMuscleSufficiency({
    logs: allLogs,
    weeklySchedule: input.weeklySchedule,
    nextWeeklySchedule: input.nextWeeklySchedule,
    dateSchedule: input.dateSchedule,
    sourceMode: 'week_done',
    weekOffset,
    nowMs,
    catalog,
  });
  const muscleProjAnalysis = calculateWeeklyMuscleSufficiency({
    logs: allLogs,
    weeklySchedule: input.weeklySchedule,
    nextWeeklySchedule: input.nextWeeklySchedule,
    dateSchedule: input.dateSchedule,
    sourceMode: 'week_projected',
    weekOffset,
    nowMs,
    catalog,
  });

  let muscleScoreDone = 0;
  let muscleScoreProjected = 0;
  const muscleBreakdown = muscleDoneAnalysis.muscles.map((m, idx) => {
    const projM = muscleProjAnalysis.muscles[idx] ?? m;
    let doneRatio = Math.min(1, Math.max(0, (m.effectiveDone || 0) / Math.max(1, m.optimalMin || 6)));
    let projRatio = Math.min(1, Math.max(0, (projM.effectiveTotal || 0) / Math.max(1, m.optimalMin || 6)));
    const capIncomplete = (ratio: number, obj: MuscleSufficiencyItem) => {
      if (!obj || obj.status !== 'insufficient' || ratio <= 0.6) return ratio;
      const covRatio = obj.requiredSubCount > 0 ? obj.coveredSubCount / obj.requiredSubCount : 1;
      const dirRatio = obj.minRequiredDirect > 0 ? obj.evalDirectVolume / obj.minRequiredDirect : 1;
      return Math.min(ratio, Math.max(0.35, Math.min(covRatio, dirRatio) * 0.75));
    };
    doneRatio = capIncomplete(doneRatio, m);
    projRatio = capIncomplete(projRatio, projM);
    const ptsDone = Math.round(doneRatio * 4.5 * 10) / 10;
    const ptsProj = Math.round(projRatio * 4.5 * 10) / 10;
    muscleScoreDone += doneRatio * 4.5;
    muscleScoreProjected += projRatio * 4.5;
    return {
      id: m.id,
      name: m.name,
      doneSets: m.effectiveDone || 0,
      projectedSets: projM.effectiveTotal || 0,
      targetSets: m.optimalMin || 6,
      ptsDone,
      ptsProj,
    };
  });
  muscleScoreDone = Math.min(45, Math.round(muscleScoreDone * 10) / 10);
  muscleScoreProjected = Math.min(45, Math.round(muscleScoreProjected * 10) / 10);

  let totalStrengthSetsDone = 0;
  let compoundSetsDone = 0;
  let totalVolumeKgDone = 0;
  const strengthSessionsList: Array<{
    date: string;
    title: string;
    sets: number;
    volumeKg: number;
  }> = [];

  for (const log of weekLogs) {
    if (!Array.isArray(log.exercises)) continue;
    let sessionStrengthSets = 0;
    for (const ex of log.exercises) {
      const exId = String(ex.id || ex.exId || '');
      const dbEx = findDbExercise(ex.name || '', catalog, exId);
      const spec = resolveExerciseBiomechanics(ex.name || '', ex.muscle || '', ex.category || '', exId, catalog);
      const catNorm = normSearchText(ex.category || dbEx?.category || '');
      const isCardioEx =
        isExerciseCardioMinutes(ex, catalog) ||
        catNorm === 'conditioning' ||
        /^cond_/.test(exId) ||
        spec.type === 'CONDITIONING';
      if (isCardioEx) continue;

      const cSets =
        ex.completedSetsCount !== undefined && ex.completedSetsCount !== null
          ? Number(ex.completedSetsCount)
          : Array.isArray(ex.sets)
            ? ex.sets.filter((s) => s && (s.completed || Number.parseInt(String(s.reps ?? 0), 10) > 0))
                .length
            : Number(ex.completedSets || ex.sets) || 0;
      if (cSets <= 0) continue;

      totalStrengthSetsDone += cSets;
      sessionStrengthSets += cSets;

      const isCompound =
        dbEx?.mechanic === 'compound' ||
        spec.type === 'HEAVY_COMPOUND' ||
        spec.type === 'BALLISTIC_POWER' ||
        spec.type === 'BODYWEIGHT_STRENGTH';
      if (isCompound) compoundSetsDone += cSets;
    }
    if (sessionStrengthSets > 0) {
      totalVolumeKgDone += Number(log.totalVolumeKg || 0);
      strengthSessionsList.push({
        date: log.dateFormatted || formatDateTr(log.date),
        title: log.title || log.program || 'Kuvvet Seansı',
        sets: sessionStrengthSets,
        volumeKg: Math.round(Number(log.totalVolumeKg || 0)),
      });
    }
  }

  const setVolumeScoreDone = Math.min(35, Math.round((totalStrengthSetsDone / 40) * 35 * 10) / 10);
  const compoundRatio = totalStrengthSetsDone > 0 ? compoundSetsDone / totalStrengthSetsDone : 0;
  const compoundFactor = totalStrengthSetsDone > 0 ? Math.min(1, compoundRatio / 0.6) : 0;
  const compoundGate = Math.min(1, totalStrengthSetsDone / 12);
  const compoundScoreDone = Math.min(
    20,
    Math.round(compoundFactor * compoundGate * 20 * 10) / 10
  );
  const fitnessScore = Math.min(
    100,
    Math.round(muscleScoreDone + setVolumeScoreDone + compoundScoreDone)
  );

  const wellnessMap = input.wellnessStepsMap ?? {};
  const todayIsoStr = toIsoDateKeyUtc(new Date(nowMs));
  const dayLabelsTr = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'] as const;
  const dailyStepsList: Array<{
    isoDate: string;
    dayLabel: string;
    steps: number;
    floors: number;
    restingHR: number | null;
    isLocked0001: boolean;
    isFuture: boolean;
  }> = [];
  let weeklyStepsTotal = 0;

  for (let i = 0; i < 7; i++) {
    const d = new Date(bounds.monday);
    d.setUTCDate(bounds.monday.getUTCDate() + i);
    const isoKey = toIsoDateKeyUtc(d);
    const entry = wellnessMap[isoKey];
    const stepsVal = entry && Number(entry.steps) > 0 ? Number(entry.steps) : 0;
    const isLocked0001 = isoKey < todayIsoStr;
    weeklyStepsTotal += stepsVal;
    dailyStepsList.push({
      isoDate: isoKey,
      dayLabel: `${dayLabelsTr[i]} (${d.getUTCDate()}/${d.getUTCMonth() + 1})`,
      steps: stepsVal,
      floors: entry ? Number(entry.floorsClimbed || 0) : 0,
      restingHR: entry && entry.restingHR !== undefined ? entry.restingHR : null,
      isLocked0001,
      isFuture: isoKey > todayIsoStr,
    });
  }

  const stepsTargetWeekly = 56000;
  const stepsScore = Math.min(40, Math.round((weeklyStepsTotal / stepsTargetWeekly) * 40 * 10) / 10);

  const cardioSessionsMap = new Map<
    string,
    {
      date: string;
      isoDate: string;
      name: string;
      rawMin: number;
      hasRealHr: boolean;
      avgHr: number | null;
      maxHr: number | null;
      multiplier: number;
      zoneLabel: string;
      eqMin: number;
      distanceMeters: number | null;
      cadenceSpm: number | null;
      steps: number | null;
      speedKmh: number | null;
      paceSecPerKm: number | null;
      ascentMeters: number | null;
      powerWatts: number | null;
    }
  >();
  const activeCardioDaysSet = new Set<string>();

  for (const log of weekLogs) {
    if (!log) continue;
    const logDateIso = toIsoDateKeyUtc(new Date(log.date));
    const logHrAvg = Number(log.healthSummary?.heartrateAvg || 0);
    const logHrMax = Number(log.healthSummary?.heartrateMax || 0);

    if (Array.isArray(log.exercises)) {
      for (const ex of log.exercises) {
        const exId = String(ex.id || ex.exId || '');
        const dbEx = findDbExercise(ex.name || '', catalog, exId);
        const spec = resolveExerciseBiomechanics(ex.name || '', ex.muscle || '', ex.category || '', exId, catalog);
        const catNorm = normSearchText(ex.category || dbEx?.category || '');
        const isCardioMinEx = isExerciseCardioMinutes(ex, catalog);
        const isCardioEx =
          isCardioMinEx ||
          catNorm === 'conditioning' ||
          /^cond_/.test(exId) ||
          spec.type === 'CONDITIONING' ||
          spec.type === 'BALLISTIC_POWER';
        if (!isCardioEx) continue;

        const cSets =
          ex.completedSetsCount !== undefined && ex.completedSetsCount !== null
            ? Number(ex.completedSetsCount)
            : Array.isArray(ex.sets)
              ? ex.sets.filter((s) => s && (s.completed || Number.parseInt(String(s.reps ?? 0), 10) > 0))
                  .length
              : Number(ex.completedSets || ex.sets) || 1;
        if (cSets <= 0) continue;

        const loggedCardioMins = isCardioMinEx
          ? Array.isArray(ex.sets) && ex.sets.length > 0
            ? ex.sets.reduce(
                (sum, st) => sum + (st && st.completed ? Number.parseFloat(String(st.reps ?? 0)) || 0 : 0),
                0
              )
            : 0
          : 0;
        const explicitDurMin = Number(ex.durationMinutes || ex.minutes || 0);
        const exTutSec = Number(
          ex.healthTelemetry?.totalTimeUnderTensionSec || ex.healthTelemetry?.timeUnderTensionSec || 0
        );
        const logWatchDurSec = Number(
          ex.healthTelemetry?.durationSec || log.healthSummary?.durationSec || log.durationSecs || 0
        );

        let rawMin = 0;
        if (exTutSec >= 60) {
          rawMin = Math.round(exTutSec / 60);
        } else if (loggedCardioMins > 0) {
          rawMin = loggedCardioMins;
        } else if (explicitDurMin > 0) {
          rawMin = explicitDurMin;
        } else if (exTutSec > 0) {
          rawMin = Math.max(1, Math.round(exTutSec / 60));
        } else if (isCardioMinEx) {
          if (logWatchDurSec >= 60) {
            rawMin = Math.round(logWatchDurSec / 60);
          } else {
            const repNum =
              Number.parseInt(
                String(ex.maxReps || ex.reps || ex.targetReps || '15').replace(/[^\d]/g, ''),
                10
              ) || 15;
            rawMin = repNum >= 5 ? repNum : cSets * 8;
          }
        } else {
          rawMin = Math.max(2, cSets * 2);
        }

        const rawHrAvg = Number(
          ex.healthTelemetry?.avgHeartrate || ex.healthTelemetry?.heartrateAvg || logHrAvg || 0
        );
        const rawHrMax = Number(ex.healthTelemetry?.maxHeartrate || logHrMax || 0);
        const hasRealHr = rawHrAvg > 0;
        const hrAvg = hasRealHr ? rawHrAvg : null;
        const hrMax = rawHrMax > 0 ? rawHrMax : null;
        const mult = hasRealHr ? (rawHrAvg >= 145 ? 2.0 : rawHrAvg >= 125 ? 1.5 : 1.0) : 1.0;
        const zoneLabel = hasRealHr
          ? rawHrAvg >= 145
            ? 'Zone 4+ (2.0x)'
            : rawHrAvg >= 125
              ? 'Zone 3 (1.5x)'
              : 'Zone 1-2 (1.0x)'
          : 'Nabız verisi yok (1.0x)';
        const eqMin = Math.round(rawMin * mult * 10) / 10;

        const key = `${log.garminActivityId || log.id}_${exId || ex.name}`;
        if (!cardioSessionsMap.has(key)) {
          cardioSessionsMap.set(key, {
            date: log.dateFormatted || formatDateTr(log.date),
            isoDate: logDateIso,
            name: ex.name || 'Kardiyo Egzersizi',
            rawMin,
            hasRealHr,
            avgHr: hrAvg,
            maxHr: hrMax,
            multiplier: mult,
            zoneLabel,
            eqMin,
            distanceMeters:
              ex.healthTelemetry?.distanceMeters ?? log.healthSummary?.distanceMeters ?? null,
            cadenceSpm: ex.healthTelemetry?.cadenceSpm ?? log.healthSummary?.cadence ?? null,
            steps: ex.healthTelemetry?.steps ?? log.healthSummary?.steps ?? null,
            speedKmh: ex.healthTelemetry?.speedKmh ?? log.healthSummary?.speedKmh ?? null,
            paceSecPerKm: ex.healthTelemetry?.paceSecPerKm ?? log.healthSummary?.paceSecPerKm ?? null,
            ascentMeters: ex.healthTelemetry?.ascentMeters ?? log.healthSummary?.ascentMeters ?? null,
            powerWatts: ex.healthTelemetry?.powerWatts ?? null,
          });
          activeCardioDaysSet.add(logDateIso);
        }
      }
    }
  }

  for (const act of input.garminActivities ?? []) {
    if (!act || !act.date) continue;
    const dt = new Date(String(act.date));
    if (dt < bounds.monday || dt > bounds.sunday) continue;
    const sub = String(act.subSportType || '').toLowerCase();
    const sp = String(act.sportType || '').toLowerCase();
    const isCardioAct =
      sub === 'indoor_rowing' ||
      sub === 'rowing' ||
      sub === 'walking' ||
      sub === 'hiking' ||
      sub === 'treadmill' ||
      sp === 'running';
    if (!isCardioAct) continue;
    const actId = String(act.id || '');
    if (Array.from(cardioSessionsMap.keys()).some((k) => k.startsWith(`${actId}_`))) continue;

    const summary = (act.summary as Record<string, unknown> | undefined) ?? {};
    const isoDate = toIsoDateKeyUtc(dt);
    const durSec = Number(summary.duration || summary.durationTotal || 900);
    const rawMin = Math.max(1, Math.round(durSec / 60));
    const rawHrAvg = Number(summary.heartrate || 0);
    const rawHrMax = Number(summary.heartrateMax || 0);
    const hasRealHr = rawHrAvg > 0;
    const hrAvg = hasRealHr ? rawHrAvg : null;
    const hrMax = rawHrMax > 0 ? rawHrMax : null;
    const mult = hasRealHr ? (rawHrAvg >= 145 ? 2.0 : rawHrAvg >= 125 ? 1.5 : 1.0) : 1.0;
    const zoneLabel = hasRealHr
      ? rawHrAvg >= 145
        ? 'Zone 4+ (2.0x)'
        : rawHrAvg >= 125
          ? 'Zone 3 (1.5x)'
          : 'Zone 1-2 (1.0x)'
      : 'Nabız verisi yok (1.0x)';
    const eqMin = Math.round(rawMin * mult * 10) / 10;

    cardioSessionsMap.set(`${actId}_garmin_cardio`, {
      date: formatDateTr(act.date),
      isoDate,
      name: String(act.title || 'Garmin Kardiyo Seansı'),
      rawMin,
      hasRealHr,
      avgHr: hrAvg,
      maxHr: hrMax,
      multiplier: mult,
      zoneLabel,
      eqMin,
      distanceMeters: summary.distance ? Math.round(Number(summary.distance)) : null,
      cadenceSpm: summary.cadence ? Math.round(Number(summary.cadence)) : null,
      steps: null,
      speedKmh: null,
      paceSecPerKm: null,
      ascentMeters: null,
      powerWatts: summary.power ? Math.round(Number(summary.power)) : null,
    });
    activeCardioDaysSet.add(isoDate);
  }

  for (const d of dailyStepsList) {
    if (d.steps >= 6000) activeCardioDaysSet.add(d.isoDate);
  }

  const cardioSessionsList = Array.from(cardioSessionsMap.values());
  const totalRawCardioMin = cardioSessionsList.reduce((s, c) => s + c.rawMin, 0);
  const totalEqCardioMin =
    Math.round(cardioSessionsList.reduce((s, c) => s + c.eqMin, 0) * 10) / 10;
  const targetEqCardioMin = 150;
  const cardioEffortScore = Math.min(
    45,
    Math.round((totalEqCardioMin / targetEqCardioMin) * 45 * 10) / 10
  );
  const activeCardioDaysCount = activeCardioDaysSet.size;
  const cardioFreqScore = Math.min(15, activeCardioDaysCount * 5);
  const cardioScore = Math.min(100, Math.round(stepsScore + cardioEffortScore + cardioFreqScore));

  return {
    bounds,
    weekOffset,
    fitness: {
      totalScore: fitnessScore,
      muscleScoreDone,
      muscleScoreProjected,
      setVolumeScoreDone,
      compoundScoreDone,
      totalStrengthSetsDone,
      compoundSetsDone,
      compoundPct: totalStrengthSetsDone > 0 ? Math.round(compoundRatio * 100) : 0,
      totalVolumeKgDone: Math.round(totalVolumeKgDone),
      muscleBreakdown,
      strengthSessionsList,
    },
    cardio: {
      totalScore: cardioScore,
      stepsScore,
      weeklyStepsTotal,
      stepsTargetWeekly,
      dailyAvgSteps: Math.round(weeklyStepsTotal / 7),
      dailyStepsList,
      cardioEffortScore,
      totalRawCardioMin,
      totalEqCardioMin,
      targetEqCardioMin,
      cardioSessionsList,
      cardioFreqScore,
      activeCardioDaysCount,
    },
  };
}

export interface TonnagePillarItem {
  key: 'legs' | 'back' | 'chest' | 'arms' | 'core';
  label: string;
  volumeKg: number;
  sets: number;
  pct: number;
  barWidthPct: number;
}

export interface PersonalRecordItem {
  name: string;
  weight: number;
  date: string;
  isoDate: string;
  muscle: string;
}

export interface TonnagePillarSummary {
  sessionsCount: number;
  totalVolumeKg: number;
  avgSessionVolKg: number;
  totalSets: number;
  totalReps: number;
  pushPullRatio: string;
  pillars: TonnagePillarItem[];
  prs: PersonalRecordItem[];
}

export function computeTonnageAndPillarSummary(
  logs: readonly WorkoutLogRecord[],
  periodDays = 30,
  bodyweightKg = 75,
  nowMs = Date.now(),
  catalog: readonly CatalogExercise[] = getBaseExercises()
): TonnagePillarSummary {
  const cutoff = periodDays > 0 ? new Date(nowMs - periodDays * 24 * 60 * 60 * 1000) : null;
  const filteredLogs = cutoff ? logs.filter((l) => l.date && new Date(l.date) >= cutoff) : [...logs];

  let totalVolume = 0;
  let totalSets = 0;
  let totalReps = 0;

  const pillarsMap = {
    legs: { key: 'legs' as const, label: 'Bacak & Kalça', volume: 0, sets: 0 },
    back: { key: 'back' as const, label: 'Sırt & Çekiş', volume: 0, sets: 0 },
    chest: { key: 'chest' as const, label: 'Göğüs & Omuz', volume: 0, sets: 0 },
    arms: { key: 'arms' as const, label: 'Kollar', volume: 0, sets: 0 },
    core: { key: 'core' as const, label: 'Karın & Bel', volume: 0, sets: 0 },
  };
  const prMap: Record<string, PersonalRecordItem> = {};

  for (const log of filteredLogs) {
    let logVol = log.totalVolumeKg || 0;
    let computedLogVol = 0;
    let computedLogSets = 0;
    let computedLogReps = 0;

    for (const ex of log.exercises ?? []) {
      let exVol = ex.exerciseVolume || 0;
      const cSets =
        ex.completedSetsCount !== undefined && ex.completedSetsCount !== null
          ? Number(ex.completedSetsCount)
          : Array.isArray(ex.sets)
            ? ex.sets.filter((s) => s && s.completed).length
            : Number(ex.sets) || 0;
      if (cSets <= 0) continue;

      computedLogSets += cSets;
      if (Array.isArray(ex.sets)) {
        for (const st of ex.sets) {
          if (st && st.completed) computedLogReps += Number(st.reps) || 0;
        }
      } else if (ex.reps) {
        computedLogReps += cSets * (Number.parseInt(String(ex.reps), 10) || 10);
      }

      if (exVol === 0 && Array.isArray(ex.sets)) {
        for (const st of ex.sets) {
          if (st && st.completed) {
            exVol += calculateExerciseSetVolume(ex, st.weight, st.reps, bodyweightKg, catalog);
          }
        }
      }
      computedLogVol += exVol;

      const spec = resolveExerciseBiomechanics(
        ex.name || '',
        ex.muscle || '',
        ex.category || '',
        ex.id || ex.exId || '',
        catalog
      );
      const normExName = normSearchText(ex.name || '');
      const isRearOrPullShoulder =
        /face pull|rear delt|arka omuz|ters fly|reverse fly|pull apart|halo|high pull|snatch|cuban/.test(
          normExName
        );
      const shares: Array<{ muscle: string; factor: number }> = [];
      if (spec.primary && spec.pFactor > 0) shares.push({ muscle: spec.primary, factor: spec.pFactor });
      for (const ep of spec.extraPrimaries ?? []) {
        if (ep && spec.pFactor > 0 && !shares.some((s) => s.muscle === ep)) {
          shares.push({ muscle: ep, factor: spec.pFactor });
        }
      }
      for (const [mName, factor] of Object.entries(spec.sec || {})) {
        if (factor > 0) shares.push({ muscle: mName, factor });
      }
      const sumFactor = shares.reduce((acc, s) => acc + s.factor, 0);

      if (sumFactor > 0) {
        for (const s of shares) {
          const ratio = s.factor / sumFactor;
          const mId = ACADEMIC_MUSCLE_TO_ID[s.muscle] ?? s.muscle;
          let target: (typeof pillarsMap)[keyof typeof pillarsMap] | null = null;
          if (['quads', 'hamstrings', 'glutes', 'calves'].includes(mId)) target = pillarsMap.legs;
          else if (mId === 'back') target = pillarsMap.back;
          else if (mId === 'shoulders' && isRearOrPullShoulder) target = pillarsMap.back;
          else if (['chest', 'shoulders'].includes(mId)) target = pillarsMap.chest;
          else if (['biceps', 'triceps'].includes(mId)) target = pillarsMap.arms;
          else if (mId === 'core') target = pillarsMap.core;

          if (target) {
            target.volume += exVol * ratio;
            target.sets += Math.round(cSets * ratio * 10) / 10;
          }
        }
      } else if (spec.type === 'CONDITIONING') {
        const list = Object.values(pillarsMap);
        for (const p of list) {
          p.volume += exVol / list.length;
          p.sets += Math.round((cSets / list.length) * 10) / 10;
        }
      }

      const bestWorkingSet = Array.isArray(ex.sets)
        ? pickBestPairedSet(
            ex,
            ex.sets.filter((s) => s && s.completed),
            bodyweightKg,
            catalog
          )
        : null;
      const exMaxW = Number(ex.maxWeight) || (bestWorkingSet ? Number(bestWorkingSet.weight) || 0 : 0);
      const exLabel = ex.name || ex.id || 'Hareket';
      if (exMaxW > 0) {
        const prevPr = prMap[exLabel];
        if (!prevPr || exMaxW > prevPr.weight) {
          prMap[exLabel] = {
            name: exLabel,
            weight: exMaxW,
            date: log.dateFormatted || log.date,
            isoDate: log.date || '',
            muscle: ex.muscle || spec.primary || '',
          };
        }
      }
    }

    if (logVol === 0 && computedLogVol > 0) logVol = computedLogVol;
    totalVolume += logVol;
    totalSets += log.totalSetsCompleted || computedLogSets || 0;
    totalReps += log.totalRepsCompleted || computedLogReps || 0;
  }

  const sessionsCount = filteredLogs.length;
  const avgSessionVolKg = sessionsCount > 0 ? Math.round(totalVolume / sessionsCount) : 0;
  const pillarValues = Object.values(pillarsMap);
  const totalPillarsVol = pillarValues.reduce((sum, p) => sum + p.volume, 0) || 1;
  const maxPillarVol = Math.max(...pillarValues.map((p) => p.volume), 0);

  const pushTotal = pillarsMap.chest.volume + pillarsMap.arms.volume * 0.4;
  const pullTotal = pillarsMap.back.volume + pillarsMap.arms.volume * 0.6;
  const pushPullRatio = pushTotal > 0 ? (pullTotal / pushTotal).toFixed(2) : '1.00';

  const pillars: TonnagePillarItem[] = pillarValues.map((p) => ({
    key: p.key,
    label: p.label,
    volumeKg: Math.round(p.volume),
    sets: Math.round(p.sets * 10) / 10,
    pct: Math.round((p.volume / totalPillarsVol) * 100),
    barWidthPct:
      p.volume > 0 && maxPillarVol > 0 ? Math.max(4, Math.round((p.volume / maxPillarVol) * 90)) : 0,
  }));

  const prs = Object.values(prMap)
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 6);

  return {
    sessionsCount,
    totalVolumeKg: Math.round(totalVolume),
    avgSessionVolKg,
    totalSets,
    totalReps,
    pushPullRatio,
    pillars,
    prs,
  };
}

export interface UnifiedBodyLog {
  date: string;
  id: string;
  timestamp: number;
  weight?: number;
  bodyFat?: number | null;
  muscleMass?: number | null;
  waterPct?: number | null;
  visceralFat?: number | null;
  bmr?: number | null;
  uniqueHealth?: Record<string, unknown> | null;
  waist?: number | null;
  chest?: number | null;
  shoulder?: number | null;
  arms?: number | null;
  thigh?: number | null;
  hips?: number | null;
  neck?: number | null;
  notes: string;
  scaleId?: string;
  measId?: string;
}

export interface ScaleMeasurementKpiSummary {
  latestWeight: number | null;
  latestBodyFat: number | null;
  latestMuscleMass: number | null;
  latestWaist: number | null;
  latestArms: number | null;
  deltaWeight: string | null;
  deltaFat: string | null;
  deltaMuscle: string | null;
  deltaWaist: string | null;
  deltaArms: string | null;
  freshnessDays: number | null;
  unifiedLogs: UnifiedBodyLog[];
}

export function computeScaleAndMeasurementKpis(
  scaleLogsInput: readonly ScaleLogEntry[],
  measurementLogsInput: readonly MeasurementLogEntry[],
  nowMs = Date.now()
): ScaleMeasurementKpiSummary {
  const sortDesc = <T extends { date?: string; timestamp?: number }>(arr: readonly T[]) =>
    [...arr].sort((a, b) => {
      const ta = new Date(a?.date || a?.timestamp || 0).getTime() || 0;
      const tb = new Date(b?.date || b?.timestamp || 0).getTime() || 0;
      return tb !== ta ? tb - ta : (Number(b?.timestamp) || 0) - (Number(a?.timestamp) || 0);
    });

  const scaleLogs = sortDesc(scaleLogsInput);
  const measLogs = sortDesc(measurementLogsInput);
  const map = new Map<string, UnifiedBodyLog>();

  for (const s of scaleLogs) {
    map.set(s.date, {
      date: s.date,
      id: s.id,
      timestamp: s.timestamp || new Date(s.date).getTime(),
      weight: s.weight,
      bodyFat: s.bodyFat ?? null,
      muscleMass: s.muscleMass ?? null,
      waterPct: s.waterPct ?? null,
      visceralFat: s.visceralFat ?? null,
      bmr: s.bmr ?? null,
      uniqueHealth: s.uniqueHealth ?? null,
      notes: s.notes || '',
      scaleId: s.id,
    });
  }

  for (const m of measLogs) {
    const existing = map.get(m.date);
    if (existing) {
      existing.measId = m.id;
      existing.waist = m.waist ?? null;
      existing.chest = m.chest ?? null;
      existing.shoulder = m.shoulder ?? null;
      existing.arms = m.arms ?? null;
      existing.thigh = m.thigh ?? null;
      existing.hips = m.hips ?? null;
      existing.neck = m.neck ?? null;
      if (m.notes && !existing.notes) existing.notes = m.notes;
      else if (m.notes && existing.notes && !existing.notes.includes(m.notes)) {
        existing.notes += ` | ${m.notes}`;
      }
    } else {
      map.set(m.date, {
        date: m.date,
        id: m.id,
        timestamp: m.timestamp || new Date(m.date).getTime(),
        waist: m.waist ?? null,
        chest: m.chest ?? null,
        shoulder: m.shoulder ?? null,
        arms: m.arms ?? null,
        thigh: m.thigh ?? null,
        hips: m.hips ?? null,
        neck: m.neck ?? null,
        notes: m.notes || '',
        measId: m.id,
      });
    }
  }

  const unifiedLogs = Array.from(map.values()).sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );

  const latestScale = scaleLogs[0] ?? null;
  const earliestScale = scaleLogs[scaleLogs.length - 1] ?? null;
  const latestMeas = measLogs[0] ?? null;
  const earliestMeas = measLogs[measLogs.length - 1] ?? null;

  const deltaWeight =
    scaleLogs.length > 1 && latestScale && earliestScale
      ? (latestScale.weight - earliestScale.weight).toFixed(1)
      : null;
  const deltaFat =
    scaleLogs.length > 1 && latestScale?.bodyFat != null && earliestScale?.bodyFat != null
      ? (latestScale.bodyFat - earliestScale.bodyFat).toFixed(1)
      : null;
  const deltaMuscle =
    scaleLogs.length > 1 && latestScale?.muscleMass != null && earliestScale?.muscleMass != null
      ? (latestScale.muscleMass - earliestScale.muscleMass).toFixed(1)
      : null;
  const deltaWaist =
    measLogs.length > 1 && latestMeas?.waist != null && earliestMeas?.waist != null
      ? (latestMeas.waist - earliestMeas.waist).toFixed(1)
      : null;
  const deltaArms =
    measLogs.length > 1 && latestMeas?.arms != null && earliestMeas?.arms != null
      ? (latestMeas.arms - earliestMeas.arms).toFixed(1)
      : null;

  const freshnessDays = latestScale
    ? Math.max(0, Math.floor((nowMs - new Date(latestScale.date).getTime()) / 86_400_000))
    : null;

  return {
    latestWeight: latestScale?.weight ?? null,
    latestBodyFat: latestScale?.bodyFat ?? null,
    latestMuscleMass: latestScale?.muscleMass ?? null,
    latestWaist: latestMeas?.waist ?? null,
    latestArms: latestMeas?.arms ?? null,
    deltaWeight,
    deltaFat,
    deltaMuscle,
    deltaWaist,
    deltaArms,
    freshnessDays,
    unifiedLogs,
  };
}
