import catalogData from './catalog-data.generated.json';

export type MetricMode = 'reps' | 'time_sec' | 'cardio_min';
export type LibraryGroup = 'fitness' | 'functional' | 'cardio';

export interface ClassifiableExerciseInput {
  id?: string;
  exId?: string;
  name?: string;
  equipment?: string;
  requiredEquipments?: readonly string[];
  category?: string;
  mechanic?: string;
  metricUnit?: string;
  trackingType?: string;
  isTimeBased?: boolean;
  isCardioMinutes?: boolean;
  isBodyweight?: boolean;
  libraryGroup?: string;
  tags?: readonly string[];
}

const CARDIO_KEYWORDS_RAW = [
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
] as const;

const TIME_BASED_KEYWORDS_RAW = [
  'plank',
  'hollow',
  'carry',
  'farmers_walk',
  'farmers walk',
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
] as const;

const BODYWEIGHT_KEYWORDS_RAW = [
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
] as const;

const PICKER_SHORT_NAMES: Readonly<Record<string, string>> = catalogData.pickerShortNames;

/**
 * Normalizes Turkish and English search strings safely (no İ -> i\u0307 dot bug).
 */
export function normSearchText(raw: unknown): string {
  return String(raw ?? '')
    .replace(/[İIı]/g, 'i')
    .toLowerCase()
    .replace(/\u0307/g, '')
    .replace(/ı/g, 'i')
    .trim();
}

/**
 * Accent-folding Turkish/English search normalizer for token matching in Library filters.
 */
export function normalizeSearchTextTR(raw: unknown): string {
  if (!raw) return '';
  return normSearchText(raw)
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’`\-_\/()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normMetricKey(str: unknown): string {
  return String(str ?? '')
    .replace(/[İIı]/g, 'i')
    .toLowerCase()
    .replace(/\u0307/g, '')
    .trim();
}

const CARDIO_KEYWORDS = CARDIO_KEYWORDS_RAW.map(normMetricKey);
const TIME_BASED_KEYWORDS = TIME_BASED_KEYWORDS_RAW.map(normMetricKey);
const BODYWEIGHT_KEYWORDS = BODYWEIGHT_KEYWORDS_RAW.map(normMetricKey);

function getDefaultBaseList(): readonly ClassifiableExerciseInput[] {
  return catalogData.exercises as readonly ClassifiableExerciseInput[];
}

function findCanonicalRaw(
  ex: ClassifiableExerciseInput | string | null | undefined,
  baseExercises?: readonly ClassifiableExerciseInput[]
): ClassifiableExerciseInput | null {
  if (!ex) return null;
  const list = baseExercises ?? getDefaultBaseList();
  const idStr = typeof ex === 'string' ? ex : ex.id || ex.exId || '';
  const nameStr = typeof ex === 'string' ? ex : ex.name || '';
  const normId = normMetricKey(idStr);
  const normName = normMetricKey(nameStr);

  if (normId) {
    const byId = list.find((e) => e && normMetricKey(e.id) === normId);
    if (byId) return byId;
  }
  if (normName) {
    const exactName = list.find((e) => e && normMetricKey(e.name) === normName);
    if (exactName) return exactName;
    const baseName = normName.replace(/\s*\([^)]*\)/g, '').trim();
    if (baseName) {
      const byPrefix = list.find(
        (e) =>
          e &&
          normMetricKey(e.name)
            .replace(/\s*\([^)]*\)/g, '')
            .trim() === baseName
      );
      if (byPrefix) return byPrefix;
    }
  }
  return null;
}

function toTargetList(
  ex: ClassifiableExerciseInput | string | null | undefined,
  baseExercises?: readonly ClassifiableExerciseInput[]
): ClassifiableExerciseInput[] {
  if (!ex) return [];
  const dbEx = findCanonicalRaw(ex, baseExercises);
  const primary: ClassifiableExerciseInput =
    typeof ex === 'object' ? ex : { id: ex, name: ex };
  return dbEx ? [primary, dbEx] : [primary];
}

export function isExerciseCardioMinutes(
  ex: ClassifiableExerciseInput | string | null | undefined,
  baseExercises?: readonly ClassifiableExerciseInput[]
): boolean {
  if (!ex) return false;
  const targets = toTargetList(ex, baseExercises);

  for (const t of targets) {
    const metricUnit = normMetricKey(t.metricUnit);
    const trackingType = normMetricKey(t.trackingType);
    if (metricUnit === 'min' || trackingType === 'cardio_min' || trackingType === 'minutes') {
      return true;
    }
  }

  for (const t of targets) {
    const id = normMetricKey(t.id || t.exId);
    const name = normMetricKey(t.name);
    if (
      id.startsWith('bw_') ||
      id.includes('farmers_walk') ||
      id.includes('walking_lunge') ||
      id.includes('high_knee') ||
      id.includes('jump_rope') ||
      id.includes('jumping_jack') ||
      name.includes('çiftçi yürüyüşü') ||
      name.includes('walking lunge') ||
      name.includes('yürüyüş lunge') ||
      name.includes('ip atlama') ||
      name.includes('yildiz siçrama') ||
      name.includes('yıldız sıçrama')
    ) {
      return false;
    }
  }

  for (const t of targets) {
    const id = normMetricKey(t.id || t.exId);
    const name = normMetricKey(t.name);

    if (/^cond_/.test(id)) return true;
    if (CARDIO_KEYWORDS.some((kw) => id.includes(kw) || name.includes(kw))) return true;

    const combined = `${id} ${name}`;
    const isResistanceOrDyn =
      /(barbell|plate|plaka|dambil|dumbbell|kettlebell|kablo|cable|mach_|db_|bb_|kb_|mb_|rb_|mini.?band|resistance.?band|bant|monster|gorilla|pendlay|saw|renegade|inverted|bent|supported|farmers|lunge)/.test(
        combined
      );
    if (
      !isResistanceOrDyn &&
      /(^|\s)(kürek|koşu|yürüyüş|rowing|running|walking|cycling)(\s|\(|$)/.test(combined)
    ) {
      return true;
    }
  }

  return false;
}

export function isExerciseTimeBased(
  ex: ClassifiableExerciseInput | string | null | undefined,
  baseExercises?: readonly ClassifiableExerciseInput[]
): boolean {
  if (!ex) return false;
  if (isExerciseCardioMinutes(ex, baseExercises)) return false;

  const targets = toTargetList(ex, baseExercises);

  for (const t of targets) {
    const id = normMetricKey(t.id || t.exId);
    const name = normMetricKey(t.name);
    if (
      id.includes('plank_jack') ||
      name.includes('plank jack') ||
      name.includes('aç-kapa')
    ) {
      return false;
    }
    if (
      /(pull_walkout|pass_through|pull_through)/.test(id) ||
      /(dambıl geçiş|dambıl çekiş|pull-through|pass-through|walk-out)/.test(name)
    ) {
      return false;
    }
  }

  for (const t of targets) {
    const id = normMetricKey(t.id || t.exId);
    const name = normMetricKey(t.name);
    if (TIME_BASED_KEYWORDS.some((kw) => id.includes(kw) || name.includes(kw))) {
      return true;
    }
    if (t.trackingType === 'time' || t.trackingType === 'duration' || t.isTimeBased === true) {
      return true;
    }
  }

  return false;
}

export function getExerciseMetricMode(
  ex: ClassifiableExerciseInput | string | null | undefined,
  baseExercises?: readonly ClassifiableExerciseInput[]
): MetricMode {
  if (isExerciseCardioMinutes(ex, baseExercises)) return 'cardio_min';
  if (isExerciseTimeBased(ex, baseExercises)) return 'time_sec';
  return 'reps';
}

export function isExerciseBodyweight(
  ex: ClassifiableExerciseInput | string | null | undefined,
  baseExercises?: readonly ClassifiableExerciseInput[]
): boolean {
  if (!ex) return false;
  const targets = toTargetList(ex, baseExercises);

  for (const t of targets) {
    if (t.equipment && t.equipment !== 'bodyweight') return false;
  }

  for (const t of targets) {
    if (
      t.equipment === 'bodyweight' ||
      t.trackingType === 'bodyweight' ||
      t.isBodyweight === true
    ) {
      return true;
    }
    if (Array.isArray(t.tags) && t.tags.includes('bodyweight')) return true;
    const id = normMetricKey(t.id || t.exId);
    const name = normMetricKey(t.name);
    if (id.startsWith('bw_')) return true;
    if (BODYWEIGHT_KEYWORDS.some((kw) => id.includes(kw) || name.includes(kw))) return true;
  }

  return false;
}

export function isFunctionalFitnessExercise(
  ex: ClassifiableExerciseInput | string | null | undefined,
  baseExercises?: readonly ClassifiableExerciseInput[]
): boolean {
  if (!ex) return false;
  const targets = toTargetList(ex, baseExercises);

  for (const t of targets) {
    if (t.libraryGroup === 'functional') return true;
    if (t.libraryGroup === 'fitness' || t.libraryGroup === 'cardio') return false;
  }

  return targets.some(
    (t) => Array.isArray(t.tags) && t.tags.includes('functional_fitness')
  );
}

export function getLibraryGroup(
  ex: ClassifiableExerciseInput | string | null | undefined,
  baseExercises?: readonly ClassifiableExerciseInput[]
): LibraryGroup {
  if (!ex) return 'fitness';
  const dbEx = findCanonicalRaw(ex, baseExercises);
  const directGroup =
    (typeof ex === 'object' ? ex.libraryGroup : '') || (dbEx?.libraryGroup ?? '');
  if (directGroup === 'fitness' || directGroup === 'functional' || directGroup === 'cardio') {
    return directGroup;
  }
  const id = String(
    (typeof ex === 'object' ? ex.id || ex.exId : ex) || dbEx?.id || ''
  );
  if (/^cond_/.test(id)) return 'cardio';
  if (isFunctionalFitnessExercise(ex, baseExercises)) return 'functional';
  return 'fitness';
}

export function formatCleanPickerExerciseName(
  exOrName: ClassifiableExerciseInput | string | null | undefined
): string {
  if (!exOrName) return '';
  if (typeof exOrName === 'object') {
    const id = String(exOrName.id || exOrName.exId || '').trim();
    if (id && PICKER_SHORT_NAMES[id]) return PICKER_SHORT_NAMES[id];
    const rawName = String(exOrName.name || '');
    return rawName
      .replace(/\s*\([^)]*\)\s*/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }
  const rawStr = String(exOrName).trim();
  if (PICKER_SHORT_NAMES[rawStr]) return PICKER_SHORT_NAMES[rawStr];
  return rawStr
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
