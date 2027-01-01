import catalogData from './catalog-data.generated.json';
import {
  getLibraryGroup,
  normalizeSearchTextTR,
  type ClassifiableExerciseInput,
  type LibraryGroup,
} from './unit-classifier';

export type EquipmentKey =
  | 'dumbbell'
  | 'bench'
  | 'kettlebell'
  | 'barbell'
  | 'plate'
  | 'pullup_bar'
  | 'dips_bar'
  | 'machine'
  | 'mini_band'
  | 'resistance_band'
  | 'bodyweight';

export type MainMuscleKey =
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'quads'
  | 'hamstrings'
  | 'glutes'
  | 'core'
  | 'calves';

export interface ExercisePositionPhase {
  badge: string;
  phase: string;
  desc: string;
}

export interface CatalogExercise {
  id: string;
  name: string;
  category: string;
  equipment: string;
  mechanic: string;
  muscle: string;
  cue: string;
  diagram: string;
  clip?: string;
  still?: string;
  formImage?: string;
  anatomyImage?: string;
  isComplex: boolean;
  isCardioMinutes?: boolean;
  isTimeBased?: boolean;
  isBodyweight?: boolean;
  trackingType?: string;
  metricUnit?: string;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  tags: string[];
  weightKey?: string;
  primarySubMuscles?: string;
  secondarySubMuscles?: string;
  biomechanicalProof?: string;
  fitCategory?: string;
  fitName?: string;
  fitNote?: string;
  garminPrimaryMuscles?: string[];
  garminSecondaryMuscles?: string[];
  garminMatchType?: string;
  positions?: ExercisePositionPhase[];
  searchAliases?: string;
  requiredEquipments?: string[];
  libraryGroup?: LibraryGroup;
  adminEditedAt?: number;
}

export interface ExerciseOverride {
  primaryMuscles?: readonly string[];
  secondaryMuscles?: readonly string[];
  requiredEquipments?: readonly string[];
  equipSchemaV2?: boolean;
  libraryGroup?: LibraryGroup;
  adminEditedAt?: number;
}

export interface LibraryFilterCriteria {
  group?: LibraryGroup | 'all';
  search?: string;
  equipment?: string;
  muscle?: string;
  excludedIds?: readonly string[] | ReadonlySet<string>;
  showHiddenOnly?: boolean;
}

export interface PaginatedResult<T> {
  items: T[];
  page: number;
  totalPages: number;
  totalItems: number;
}

export const ALL_EQUIPMENT_KEYS: readonly EquipmentKey[] =
  catalogData.allEquipmentKeys as readonly EquipmentKey[];

const ALL_EQUIPMENT_SET = new Set<string>(ALL_EQUIPMENT_KEYS);

export const EQUIPMENT_DISPLAY_NAMES: Readonly<Record<string, string>> =
  Object.freeze({ ...catalogData.equipmentDisplayNames });

export const LIB_MAIN_MUSCLE_GROUPS: ReadonlyArray<{
  key: MainMuscleKey;
  label: string;
}> = Object.freeze(
  catalogData.mainMuscleGroups.map((m) =>
    Object.freeze({ key: m.key as MainMuscleKey, label: m.label })
  )
);

export const LIB_MAIN_MUSCLE_KEY_SET: ReadonlySet<string> = new Set(
  LIB_MAIN_MUSCLE_GROUPS.map((m) => m.key)
);

export const LIB_MAIN_MUSCLE_LABELS: Readonly<Record<string, string>> =
  Object.freeze(
    LIB_MAIN_MUSCLE_GROUPS.reduce<Record<string, string>>((acc, m) => {
      acc[m.key] = m.label;
      return acc;
    }, {})
  );

export const RETIRED_CATALOG_EXERCISE_IDS: readonly string[] = Object.freeze([
  ...catalogData.retiredIds,
]);

const RETIRED_EXERCISE_SET = new Set<string>(RETIRED_CATALOG_EXERCISE_IDS);

export const RETIRED_EXERCISE_REPLACEMENT_MAP: Readonly<Record<string, string>> =
  Object.freeze({ ...catalogData.replacementMap });

const BENCH_REQUIRED_SET = new Set<string>(catalogData.benchRequiredIds);
const PULLUP_BAR_REQUIRED_SET = new Set<string>(catalogData.pullupBarRequiredIds);
const DIPS_BAR_REQUIRED_SET = new Set<string>(catalogData.dipsBarRequiredIds);
const PLATE_OVERRIDE_SET = new Set<string>(catalogData.plateOverrideIds);
const SEARCH_SYNONYMS: Readonly<Record<string, string>> = catalogData.searchSynonyms;

const SUPPORT_EQUIPMENTS = new Set(['bench', 'pullup_bar', 'dips_bar']);
const EQUIP_DISPLAY_ORDER: readonly EquipmentKey[] = [
  'dumbbell',
  'kettlebell',
  'barbell',
  'plate',
  'machine',
  'mini_band',
  'resistance_band',
  'bodyweight',
  'bench',
  'pullup_bar',
  'dips_bar',
];

function sortRequiredEquipmentKeys(list: readonly string[]): EquipmentKey[] {
  const unique: EquipmentKey[] = [];
  for (const k of list) {
    if (ALL_EQUIPMENT_SET.has(k) && !unique.includes(k as EquipmentKey)) {
      unique.push(k as EquipmentKey);
    }
  }
  return unique.sort((a, b) => {
    const ia = EQUIP_DISPLAY_ORDER.indexOf(a);
    const ib = EQUIP_DISPLAY_ORDER.indexOf(b);
    return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
  });
}

function cloneExercise(ex: CatalogExercise): CatalogExercise {
  return {
    ...ex,
    primaryMuscles: Array.isArray(ex.primaryMuscles) ? ex.primaryMuscles.slice() : [],
    secondaryMuscles: Array.isArray(ex.secondaryMuscles) ? ex.secondaryMuscles.slice() : [],
    tags: Array.isArray(ex.tags) ? ex.tags.slice() : [],
    ...(Array.isArray(ex.garminPrimaryMuscles)
      ? { garminPrimaryMuscles: ex.garminPrimaryMuscles.slice() }
      : {}),
    ...(Array.isArray(ex.garminSecondaryMuscles)
      ? { garminSecondaryMuscles: ex.garminSecondaryMuscles.slice() }
      : {}),
    ...(Array.isArray(ex.positions)
      ? { positions: ex.positions.map((p) => ({ ...p })) }
      : {}),
    ...(Array.isArray(ex.requiredEquipments)
      ? { requiredEquipments: ex.requiredEquipments.slice() }
      : {}),
  };
}

function deepFreezeExercise(ex: CatalogExercise): CatalogExercise {
  Object.freeze(ex.primaryMuscles);
  Object.freeze(ex.secondaryMuscles);
  Object.freeze(ex.tags);
  if (ex.garminPrimaryMuscles) Object.freeze(ex.garminPrimaryMuscles);
  if (ex.garminSecondaryMuscles) Object.freeze(ex.garminSecondaryMuscles);
  if (ex.positions) {
    ex.positions.forEach((p) => Object.freeze(p));
    Object.freeze(ex.positions);
  }
  if (ex.requiredEquipments) Object.freeze(ex.requiredEquipments);
  return Object.freeze(ex);
}

const BASE_EXERCISES_SSOT: readonly CatalogExercise[] = Object.freeze(
  (catalogData.exercises as CatalogExercise[])
    .filter((ex) => ex && ex.id && !RETIRED_EXERCISE_SET.has(ex.id))
    .map((ex) => deepFreezeExercise(cloneExercise(ex)))
);

const CANCELLED_SEQ_DIAGRAM_RE = /(?:^|\/)diagrams\/seq_[^/?#]+\.svg(?:[?#].*)?$/i;

export function isCancelledSeqDiagram(path?: string | null): boolean {
  if (typeof path !== 'string') return false;
  return CANCELLED_SEQ_DIAGRAM_RE.test(path.trim());
}

export function cleanExerciseMediaPath(path?: string | null): string {
  if (typeof path !== 'string') return '';
  const trimmed = path.trim();
  if (!trimmed || CANCELLED_SEQ_DIAGRAM_RE.test(trimmed)) return '';
  return trimmed;
}

export interface ResolvedExerciseVisualMedia {
  clip: string | null;
  still: string | null;
  formImage: string | null;
  anatomyImage: string | null;
}

export type ExerciseVisualMediaInput =
  | Partial<CatalogExercise>
  | {
      id?: string;
      exId?: string;
      diagram?: string | null;
      clip?: string | null;
      still?: string | null;
      formImage?: string | null;
      anatomyImage?: string | null;
    }
  | null
  | undefined;

export function resolveExerciseVisualMedia(
  exInput?: ExerciseVisualMediaInput,
  catalog?: readonly CatalogExercise[]
): ResolvedExerciseVisualMedia {
  if (!exInput || typeof exInput !== 'object') {
    return { clip: null, still: null, formImage: null, anatomyImage: null };
  }

  const rawId = String(exInput.id || ('exId' in exInput ? exInput.exId : '') || '').trim();
  const lookupCatalog = catalog && catalog.length > 0 ? catalog : BASE_EXERCISES_SSOT;
  const catalogMatch = rawId ? lookupCatalog.find((item) => item.id === rawId) : undefined;

  const clip =
    cleanExerciseMediaPath(exInput.clip) ||
    cleanExerciseMediaPath(catalogMatch?.clip) ||
    null;

  const cleanDiagram =
    cleanExerciseMediaPath(exInput.diagram) ||
    cleanExerciseMediaPath(catalogMatch?.diagram);

  const still =
    cleanExerciseMediaPath(exInput.still) ||
    cleanExerciseMediaPath(catalogMatch?.still) ||
    cleanExerciseMediaPath(exInput.formImage) ||
    cleanExerciseMediaPath(catalogMatch?.formImage) ||
    cleanDiagram ||
    null;

  const formImage =
    cleanExerciseMediaPath(exInput.formImage) ||
    cleanExerciseMediaPath(catalogMatch?.formImage) ||
    cleanDiagram ||
    still ||
    null;

  const anatomyImage =
    cleanExerciseMediaPath(exInput.anatomyImage) ||
    cleanExerciseMediaPath(catalogMatch?.anatomyImage) ||
    null;

  return { clip, still, formImage, anatomyImage };
}

export function getBaseExercises(): readonly CatalogExercise[] {
  return BASE_EXERCISES_SSOT;
}

export function normalizeMainMuscleKey(key: unknown): MainMuscleKey | null {
  const raw = String(key ?? '')
    .trim()
    .toLowerCase();
  if (!raw) return null;
  if (raw === 'lats' || raw === 'traps' || raw === 'lower_back') return 'back';
  if (raw === 'forearms') return 'biceps';
  if (raw === 'calves_grip') return 'calves';
  return LIB_MAIN_MUSCLE_KEY_SET.has(raw) ? (raw as MainMuscleKey) : null;
}

export function normalizeMainMuscleList(arr: unknown): MainMuscleKey[] {
  if (!Array.isArray(arr)) return [];
  const out: MainMuscleKey[] = [];
  for (const item of arr) {
    const k = normalizeMainMuscleKey(item);
    if (k && !out.includes(k)) out.push(k);
  }
  return out;
}

export function formatMainMusclesText(arr: unknown): string {
  const keys = normalizeMainMuscleList(arr);
  return keys.map((k) => LIB_MAIN_MUSCLE_LABELS[k] || k).join(', ');
}

export function getExerciseRequiredEquipments(
  ex: Pick<CatalogExercise, 'id' | 'equipment' | 'requiredEquipments'> | null | undefined
): EquipmentKey[] {
  if (!ex) return [];
  const id = String(ex.id || '');
  if (Array.isArray(ex.requiredEquipments) && ex.requiredEquipments.length > 0) {
    const customReqs = sortRequiredEquipmentKeys(ex.requiredEquipments);
    if (customReqs.length > 0) return customReqs;
  }

  const reqs: EquipmentKey[] = [];
  if (PLATE_OVERRIDE_SET.has(id) || ex.equipment === 'plate') {
    reqs.push('plate');
  } else if (ex.equipment === 'barbell') {
    reqs.push('barbell', 'plate');
  } else if (ex.equipment && ALL_EQUIPMENT_SET.has(ex.equipment)) {
    reqs.push(ex.equipment as EquipmentKey);
  }
  if (BENCH_REQUIRED_SET.has(id) && !reqs.includes('bench')) {
    reqs.push('bench');
  }
  if (PULLUP_BAR_REQUIRED_SET.has(id) && !reqs.includes('pullup_bar')) {
    reqs.push('pullup_bar');
  }
  if (DIPS_BAR_REQUIRED_SET.has(id) && !reqs.includes('dips_bar')) {
    reqs.push('dips_bar');
  }
  return sortRequiredEquipmentKeys(reqs);
}

export function matchesExerciseEquipmentFilter(
  ex: Pick<CatalogExercise, 'id' | 'equipment' | 'requiredEquipments'> | null | undefined,
  filterKey?: string | null
): boolean {
  if (!filterKey || filterKey === 'all') return true;
  if (!ex) return false;
  const reqs = getExerciseRequiredEquipments(ex);
  if (filterKey === 'plate') {
    return reqs.includes('plate') && !reqs.includes('barbell');
  }
  return reqs.includes(filterKey as EquipmentKey);
}

export function getExerciseEquipmentLabels(
  ex: Pick<CatalogExercise, 'id' | 'equipment' | 'requiredEquipments'> | null | undefined
): string[] {
  return getExerciseRequiredEquipments(ex).map((k) => EQUIPMENT_DISPLAY_NAMES[k] || k);
}

export function formatExerciseEquipmentText(
  ex: Pick<CatalogExercise, 'id' | 'equipment' | 'requiredEquipments'> | null | undefined
): string {
  return getExerciseEquipmentLabels(ex).join(' + ');
}

export function resolveActiveOrReplacementExerciseId(rawId: unknown): string {
  const raw = String(rawId ?? '').trim();
  if (!raw) return '';
  if (BASE_EXERCISES_SSOT.some((e) => e.id === raw)) {
    return raw;
  }
  const mapped = RETIRED_EXERCISE_REPLACEMENT_MAP[raw];
  if (mapped && BASE_EXERCISES_SSOT.some((e) => e.id === mapped)) {
    return mapped;
  }
  return mapped || raw;
}

function normLookupKey(str: unknown): string {
  return String(str ?? '')
    .replace(/[İIı]/g, 'i')
    .toLowerCase()
    .replace(/\u0307/g, '')
    .trim();
}

export function resolveCanonicalExercise(
  rawEx: ClassifiableExerciseInput | string | null | undefined,
  overrides?: Readonly<Record<string, ExerciseOverride>> | null
): CatalogExercise | null {
  if (!rawEx) return null;
  const catalog = overrides
    ? applyExerciseOverrides(BASE_EXERCISES_SSOT, overrides)
    : BASE_EXERCISES_SSOT;

  const idStr = typeof rawEx === 'string' ? rawEx : rawEx.id || rawEx.exId || '';
  const nameStr = typeof rawEx === 'string' ? rawEx : rawEx.name || '';
  const normId = normLookupKey(idStr);
  const normName = normLookupKey(nameStr);

  let found: CatalogExercise | undefined;
  if (normId) {
    found = catalog.find((e) => normLookupKey(e.id) === normId);
  }
  if (!found && normName) {
    found = catalog.find((e) => normLookupKey(e.name) === normName);
    if (!found) {
      const baseName = normName.replace(/\s*\([^)]*\)/g, '').trim();
      if (baseName) {
        found = catalog.find(
          (e) =>
            normLookupKey(e.name)
              .replace(/\s*\([^)]*\)/g, '')
              .trim() === baseName
        );
      }
    }
  }

  if (!found) return null;
  return cloneExercise(found);
}

function parseOverridesInput(
  overridesInput?: string | Readonly<Record<string, ExerciseOverride>> | null
): Record<string, ExerciseOverride> {
  if (!overridesInput) return {};
  let parsed: unknown = overridesInput;
  if (typeof overridesInput === 'string') {
    const trimmed = overridesInput.trim();
    if (!trimmed) return {};
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return {};
    }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {};
  }
  return parsed as Record<string, ExerciseOverride>;
}

export function applyExerciseOverrides(
  baseExercises: readonly CatalogExercise[],
  overridesJson?: string | Readonly<Record<string, ExerciseOverride>> | null
): CatalogExercise[] {
  const overrides = parseOverridesInput(overridesJson);

  return baseExercises
    .filter((ex) => Boolean(ex && ex.id && !RETIRED_EXERCISE_SET.has(ex.id)))
    .map((ex) => {
      const copy = cloneExercise(ex);
      const ov = overrides[copy.id];
      if (!ov || typeof ov !== 'object') {
        return copy;
      }

      const pMain = normalizeMainMuscleList(
        Array.isArray(ov.primaryMuscles) ? ov.primaryMuscles : copy.primaryMuscles
      );
      const pSet = new Set<string>(pMain);
      const sMain = normalizeMainMuscleList(
        Array.isArray(ov.secondaryMuscles) ? ov.secondaryMuscles : copy.secondaryMuscles
      ).filter((k) => !pSet.has(k));

      const rawReqs = Array.isArray(ov.requiredEquipments)
        ? ov.requiredEquipments
        : getExerciseRequiredEquipments(copy);
      let reqs = sortRequiredEquipmentKeys(rawReqs);
      if (!ov.equipSchemaV2 && Array.isArray(ov.requiredEquipments) && reqs.includes('barbell')) {
        if (PLATE_OVERRIDE_SET.has(copy.id)) {
          reqs = sortRequiredEquipmentKeys(reqs.map((k) => (k === 'barbell' ? 'plate' : k)));
        } else if (!reqs.includes('plate')) {
          reqs = sortRequiredEquipmentKeys([...reqs, 'plate']);
        }
      }
      if (reqs.length === 0) {
        reqs.push(
          copy.equipment && ALL_EQUIPMENT_SET.has(copy.equipment)
            ? (copy.equipment as EquipmentKey)
            : 'bodyweight'
        );
      }

      const libGroup: LibraryGroup =
        ov.libraryGroup === 'fitness' ||
        ov.libraryGroup === 'functional' ||
        ov.libraryGroup === 'cardio'
          ? ov.libraryGroup
          : getLibraryGroup(copy);

      copy.primaryMuscles = pMain;
      copy.secondaryMuscles = sMain;
      const formattedPri = formatMainMusclesText(pMain);
      if (formattedPri) copy.muscle = formattedPri;
      copy.requiredEquipments = reqs;
      copy.equipment =
        (reqs.includes('barbell') ? 'barbell' : undefined) ||
        reqs.find((k) => !SUPPORT_EQUIPMENTS.has(k) && k !== 'bodyweight') ||
        reqs.find((k) => !SUPPORT_EQUIPMENTS.has(k)) ||
        reqs[0] ||
        'bodyweight';
      copy.libraryGroup = libGroup;

      const nextTags = Array.isArray(copy.tags)
        ? copy.tags.filter((t) => t !== 'functional_fitness')
        : [];
      if (libGroup === 'functional') nextTags.push('functional_fitness');
      copy.tags = nextTags;
      copy.adminEditedAt = Number(ov.adminEditedAt) || copy.adminEditedAt || 1;
      return copy;
    });
}

function buildSearchHaystack(ex: CatalogExercise): string {
  const eqLabel = EQUIPMENT_DISPLAY_NAMES[ex.equipment] || '';
  const syn = SEARCH_SYNONYMS[ex.id] || '';
  const isFunctional =
    getLibraryGroup(ex) === 'functional' ? 'fonksiyonel fitness functional ' : '';
  return normalizeSearchTextTR(
    [
      ex.name,
      ex.searchAliases || '',
      ex.id,
      ex.muscle,
      ex.cue,
      ex.equipment,
      eqLabel,
      ex.category,
      isFunctional,
      syn,
    ].join(' ')
  );
}

function matchesMuscleFilter(ex: CatalogExercise, muscle: string, exMode: LibraryGroup): boolean {
  if (!muscle || muscle === 'all') return true;
  const rawP = Array.isArray(ex.primaryMuscles) ? ex.primaryMuscles : [];
  const p = normalizeMainMuscleList(rawP);

  if (muscle === 'chest') return p.includes('chest');
  if (muscle === 'back') return p.includes('back') || rawP.includes('lats');
  if (muscle === 'shoulders') return p.includes('shoulders');
  if (muscle === 'legs') {
    return p.some((m) => m === 'quads' || m === 'hamstrings' || m === 'glutes' || m === 'calves');
  }
  if (muscle === 'core') return p.includes('core');
  if (muscle === 'arms') {
    return p.some((m) => m === 'biceps' || m === 'triceps') || rawP.includes('forearms');
  }
  if (muscle === 'conditioning') {
    return (
      ex.category === 'conditioning' ||
      (Array.isArray(ex.tags) && ex.tags.includes('conditioning')) ||
      ex.isComplex
    );
  }
  if (muscle === 'functional_fitness') {
    return exMode === 'functional';
  }
  return true;
}

export function filterExercisesByLibraryCriteria(
  exercises: readonly CatalogExercise[],
  filters: LibraryFilterCriteria = {}
): CatalogExercise[] {
  const {
    group = 'all',
    search = '',
    equipment = 'all',
    muscle = 'all',
    excludedIds,
    showHiddenOnly = false,
  } = filters;

  const excludedSet: ReadonlySet<string> =
    excludedIds instanceof Set
      ? excludedIds
      : new Set(Array.isArray(excludedIds) ? excludedIds : []);

  const tokens = search
    ? normalizeSearchTextTR(search).split(' ').filter(Boolean)
    : [];

  const filtered = exercises.filter((ex) => {
    if (!ex || !ex.id || RETIRED_EXERCISE_SET.has(ex.id)) return false;

    const exMode = getLibraryGroup(ex);
    if (group !== 'all' && exMode !== group) return false;

    const isExcluded = excludedSet.has(ex.id);
    if (showHiddenOnly ? !isExcluded : isExcluded) return false;

    if (equipment && equipment !== 'all') {
      if (!matchesExerciseEquipmentFilter(ex, equipment)) {
        return false;
      }
    }

    if (!matchesMuscleFilter(ex, muscle, exMode)) return false;

    if (tokens.length > 0) {
      const haystack = buildSearchHaystack(ex);
      if (!tokens.every((tok) => haystack.includes(tok))) return false;
    }

    return true;
  });

  if (group === 'cardio') {
    filtered.sort(
      (a, b) => (/^cond_/.test(b.id) ? 1 : 0) - (/^cond_/.test(a.id) ? 1 : 0)
    );
  }

  return filtered;
}

export const filterExercises = filterExercisesByLibraryCriteria;

export function paginateExercises<T>(
  items: readonly T[],
  page: number,
  pageSize = 6
): PaginatedResult<T> {
  const safeSize = Math.max(1, Math.floor(Number(pageSize) || 6));
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safeSize));
  const safePage = Math.min(totalPages, Math.max(1, Math.floor(Number(page) || 1)));
  const startIdx = (safePage - 1) * safeSize;
  return {
    items: items.slice(startIdx, startIdx + safeSize),
    page: safePage,
    totalPages,
    totalItems,
  };
}
