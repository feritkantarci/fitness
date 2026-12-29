import { z } from 'zod';
import catalogData from './catalog-data.generated.json';

z.config({ jitless: true });
import {
  getBaseExercises,
  resolveActiveOrReplacementExerciseId,
  type CatalogExercise,
} from './catalog';
import {
  getExerciseMetricMode,
  isExerciseBodyweight,
  isExerciseCardioMinutes,
  isExerciseTimeBased,
  type MetricMode,
} from './unit-classifier';

export interface ProgramScheme {
  sets: number;
  reps: string;
  rest: number;
}

export interface ProgramExerciseItem {
  id: string;
  name: string;
  targetSets: number;
  targetReps: string;
  sets: number;
  metricMode: MetricMode;
  isCardioMinutes: boolean;
  isTimeBased: boolean;
  isBodyweight: boolean;
  equipment: string;
  primaryMuscles: string[];
  secondaryMuscles: string[];
}

export interface ClassicProgram {
  id: string;
  cardTitle: string;
  title: string;
  meta: string;
  split: string;
  style: string;
  duration: number;
  scheme: Readonly<ProgramScheme>;
  exercises: readonly ProgramExerciseItem[];
  isClassic: true;
}

export interface CustomProgram {
  id: string;
  title: string;
  split?: string;
  splitName?: string;
  style?: string;
  goal?: string;
  scheme?: ProgramScheme;
  exercises: ProgramExerciseItem[];
  duration?: number;
  updatedAt?: number;
  isCustom: true;
}

export const ProgramExerciseItemSchema = z.looseObject({
  id: z.string().min(1).max(120),
  name: z.string().min(1).max(160),
  targetSets: z.number().int().min(1).max(20),
  targetReps: z.string().min(1).max(60),
});

export const CustomProgramSchema = z.looseObject({
  id: z.string().min(1).max(120),
  title: z.string().min(1).max(160),
  exercises: z.array(ProgramExerciseItemSchema).min(1).max(30),
  isCustom: z.literal(true),
  updatedAt: z.number().finite().optional(),
});

export function normalizeProgramExerciseItem(
  rawItem: {
    id?: string;
    exId?: string;
    name?: string;
    targetSets?: number | string;
    sets?: number | string;
    targetReps?: string;
    reps?: string;
  },
  fallbackScheme: ProgramScheme = { sets: 3, reps: '8-12', rest: 60 },
  catalog: readonly CatalogExercise[] = getBaseExercises()
): ProgramExerciseItem | null {
  const rawId = String(rawItem.id || rawItem.exId || '').trim();
  const resolvedId = resolveActiveOrReplacementExerciseId(rawId);
  const dbEx = resolvedId ? catalog.find((e) => e.id === resolvedId) : undefined;
  const targetEx = dbEx || (rawId ? catalog.find((e) => e.id === rawId) : undefined);

  const id = targetEx?.id || resolvedId || rawId;
  if (!id) return null;

  const metricMode = getExerciseMetricMode(targetEx || { id, name: rawItem.name }, catalog);
  const cardioMin = isExerciseCardioMinutes(targetEx || { id, name: rawItem.name }, catalog);
  const timeBased = isExerciseTimeBased(targetEx || { id, name: rawItem.name }, catalog);
  const bodyweight = isExerciseBodyweight(targetEx || { id, name: rawItem.name }, catalog);

  const rawSets = Number(rawItem.targetSets ?? rawItem.sets ?? fallbackScheme.sets);
  const targetSets =
    metricMode === 'cardio_min'
      ? 1
      : Math.max(1, Number.isFinite(rawSets) ? Math.round(rawSets) : fallbackScheme.sets);

  const rawReps = String(rawItem.targetReps ?? rawItem.reps ?? '').trim();
  let targetReps = rawReps || fallbackScheme.reps;
  if (metricMode === 'cardio_min' && !/\bdk\b|min/i.test(targetReps)) {
    targetReps = '20 dk';
  } else if (metricMode === 'time_sec' && !/\bsn\b|sec/i.test(targetReps)) {
    targetReps = '30 sn';
  }

  return {
    id,
    name: targetEx?.name || String(rawItem.name || id),
    targetSets,
    targetReps,
    sets: metricMode === 'cardio_min' ? 1 : targetSets,
    metricMode,
    isCardioMinutes: cardioMin,
    isTimeBased: timeBased,
    isBodyweight: bodyweight,
    equipment: targetEx?.equipment || 'bodyweight',
    primaryMuscles: targetEx ? targetEx.primaryMuscles.slice() : [],
    secondaryMuscles: targetEx ? targetEx.secondaryMuscles.slice() : [],
  };
}

interface RawClassicProgramSpec {
  id: string;
  cardTitle: string;
  title: string;
  meta: string;
  split: string;
  style: string;
  duration: number;
  scheme: ProgramScheme;
  exerciseIds: string[];
}

const CLASSIC_PROGRAMS_CACHE: readonly ClassicProgram[] = Object.freeze(
  (catalogData.classicPrograms as RawClassicProgramSpec[])
    .slice()
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((tpl) => {
      const catalog = getBaseExercises();
      const exercises = tpl.exerciseIds
        .map((exId) =>
          normalizeProgramExerciseItem(
            {
              id: exId,
              targetSets: tpl.scheme.sets,
              targetReps: tpl.scheme.reps,
            },
            tpl.scheme,
            catalog
          )
        )
        .filter((item): item is ProgramExerciseItem => item !== null);

      return Object.freeze({
        id: tpl.id,
        cardTitle: tpl.cardTitle,
        title: tpl.title,
        meta: tpl.meta,
        split: tpl.split,
        style: tpl.style,
        duration: tpl.duration,
        scheme: Object.freeze({ ...tpl.scheme }),
        exercises: Object.freeze(exercises),
        isClassic: true as const,
      });
    })
);

export function getClassicPrograms(): readonly ClassicProgram[] {
  return CLASSIC_PROGRAMS_CACHE;
}

export function normalizeClassicProgramId(rawId: unknown): string {
  const trimmed = String(rawId ?? '').trim();
  if (!trimmed) return '';
  return trimmed.replace(/^(?!celik_kodu_day)[a-z]+_[a-z]+_day([123])$/, 'celik_kodu_day$1');
}

export function getClassicProgramById(rawId: unknown): ClassicProgram | null {
  const resolved = normalizeClassicProgramId(rawId);
  if (!resolved) return null;
  return CLASSIC_PROGRAMS_CACHE.find((p) => p.id === resolved) || null;
}

export function computeProgramSignature(
  exercises: readonly Pick<ProgramExerciseItem, 'id' | 'targetSets' | 'targetReps'>[]
): string {
  return exercises
    .map((e) => `${e.id}|${Number(e.targetSets || 3)}|${String(e.targetReps || '').replace(/\s+/g, '')}`)
    .join(';;');
}
