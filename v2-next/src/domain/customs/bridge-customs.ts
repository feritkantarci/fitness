import { z } from 'zod';
import { stripForbiddenCloudSecrets } from '@/lib/non-destructive-merge';
import { dropUndefinedKeys } from './drop-undefined';

z.config({ jitless: true });

export type MetricMode = 'reps' | 'time_sec' | 'cardio_min';

export interface BridgeCustomsEvent {
  type: 'repaired' | 'rejected';
  bridge: string;
  detail: string;
  at: number;
}

export interface BridgeCustomsStats {
  repairedCount: number;
  rejectedCount: number;
  lastEvents: BridgeCustomsEvent[];
}

export interface NormalizedTargetSpec {
  setsCorrected?: boolean;
  repsCorrected?: boolean;
  reps: string;
}

export interface BridgeCustomsOptions {
  now?: () => number;
  random?: () => number;
  resolveExercise?: (ex: Record<string, unknown>) => Record<string, unknown> | null;
  getMetricMode?: (ex: Record<string, unknown>) => MetricMode;
  isBodyweight?: (ex: Record<string, unknown>) => boolean;
  isExcluded?: (exerciseId: string) => boolean;
  calculateSetVolume?: (ex: Record<string, unknown>, weight: unknown, reps: unknown) => number;
  resolveDefaultTarget?: (ex: Record<string, unknown>, goal: string) => number;
  normalizeTargetSpec?: (
    ex: Record<string, unknown>,
    sets: unknown,
    reps: unknown
  ) => NormalizedTargetSpec;
  enforceOrder?: (exercises: Record<string, unknown>[], style: string) => Record<string, unknown>[];
  assignBlocks?: (
    exercises: Record<string, unknown>[],
    style: string,
    scheme: unknown,
    opts?: { preserveOrder?: boolean }
  ) => Record<string, unknown>[];
}

export const ScaleEntrySchema = z.looseObject({
  weight: z.union([z.number(), z.string()]),
});

export const MeasurementEntrySchema = z.looseObject({});

export const ActiveSessionSchema = z.looseObject({
  exercises: z.array(z.unknown()).min(1),
});

export const WorkoutLogEntrySchema = z
  .looseObject({
    exercises: z.array(z.unknown()).min(1).optional(),
    detailedExercises: z.array(z.unknown()).min(1).optional(),
  })
  .refine(
    (entry) => Array.isArray(entry.exercises) || Array.isArray(entry.detailedExercises),
    { message: 'Hareket listesi boş' }
  );

const MEAS_FIELDS = ['waist', 'chest', 'shoulder', 'arms', 'thigh', 'hips', 'neck'] as const;
const MAX_LAST_EVENTS = 50;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function parseFiniteFloat(value: unknown): number {
  if (typeof value === 'number') {
    return value;
  }
  if (typeof value === 'string') {
    return Number.parseFloat(value);
  }
  return Number.NaN;
}

function formatUtcIsoDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function isValidIsoCalendarDate(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    return false;
  }
  const parsed = new Date(`${iso}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && formatUtcIsoDate(parsed) === iso;
}

function parentContainerPath(keyPath: string): string {
  const dotIdx = keyPath.lastIndexOf('.');
  const bracketIdx = keyPath.lastIndexOf('[');
  const cut = Math.max(dotIdx, bracketIdx);
  return cut === -1 ? '' : keyPath.slice(0, cut);
}

function toStringValue(value: unknown): string {
  if (value === undefined || value === null) {
    return '';
  }
  return String(value);
}

export function createBridgeCustoms(options: BridgeCustomsOptions = {}) {
  const now = options.now ?? (() => Date.now());
  const random = options.random ?? (() => Math.random());

  const stats: BridgeCustomsStats = {
    repairedCount: 0,
    rejectedCount: 0,
    lastEvents: [],
  };

  function recordCustomsEvent(type: 'repaired' | 'rejected', bridge: string, detail: string): void {
    if (type === 'repaired') {
      stats.repairedCount++;
    } else {
      stats.rejectedCount++;
    }
    stats.lastEvents.push({
      type,
      bridge,
      detail: String(detail || '').slice(0, 120),
      at: now(),
    });
    if (stats.lastEvents.length > MAX_LAST_EVENTS) {
      stats.lastEvents.splice(0, stats.lastEvents.length - MAX_LAST_EVENTS);
    }
  }

  function toIsoDateFallback(
    rawDate: unknown,
    rawTs: unknown
  ): { iso: string | null; repaired: boolean } {
    const s = toStringValue(rawDate).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
      if (!isValidIsoCalendarDate(s)) {
        return { iso: null, repaired: false };
      }
      return { iso: s, repaired: false };
    }
    if (s) {
      const parsed = new Date(s);
      if (!Number.isNaN(parsed.getTime())) {
        return { iso: formatUtcIsoDate(parsed), repaired: true };
      }
      const tsCandidate = Number(rawTs);
      if (rawTs === undefined || rawTs === null || Number.isNaN(tsCandidate) || tsCandidate <= 0) {
        return { iso: null, repaired: false };
      }
    }
    const tsNum = Number(rawTs);
    const dObj = !Number.isNaN(tsNum) && tsNum > 0 ? new Date(tsNum) : new Date(now());
    if (Number.isNaN(dObj.getTime())) {
      return { iso: null, repaired: false };
    }
    return { iso: formatUtcIsoDate(dObj), repaired: true };
  }

  function sanitizeWorkoutLogExercise(rawEx: unknown): Record<string, unknown> | null {
    if (!isRecord(rawEx)) {
      recordCustomsEvent('rejected', 'history.exercise', 'Geçersiz egzersiz nesnesi');
      return null;
    }
    const rawId = toStringValue(rawEx.id || rawEx.exId).trim();
    const rawName = toStringValue(rawEx.name).trim();
    if (!rawId && !rawName) {
      recordCustomsEvent('rejected', 'history.exercise', 'İsimsiz ve kimliksiz boş egzersiz');
      return null;
    }

    let repaired = false;
    const canonical = options.resolveExercise ? options.resolveExercise(rawEx) : rawEx;
    const ex: Record<string, unknown> = { ...rawEx };

    if (!ex.id && canonical?.id) {
      ex.id = canonical.id;
      repaired = true;
    }
    if (!ex.name && canonical?.name) {
      ex.name = canonical.name;
      repaired = true;
    }
    if (!ex.category && canonical?.category) {
      ex.category = canonical.category;
      repaired = true;
    }
    if (!ex.equipment && canonical?.equipment) {
      ex.equipment = canonical.equipment;
      repaired = true;
    }

    const mode: MetricMode = options.getMetricMode ? options.getMetricMode(ex) : 'reps';
    const isCardio = mode === 'cardio_min';
    const isTime = mode === 'time_sec';
    const isBw = options.isBodyweight ? options.isBodyweight(ex) : Boolean(ex.isBodyweight);

    if (ex.metricMode !== mode) {
      ex.metricMode = mode;
      repaired = true;
    }
    if (ex.isCardioMinutes !== isCardio) {
      ex.isCardioMinutes = isCardio;
      repaired = true;
    }
    if (ex.isTimeBased !== isTime) {
      ex.isTimeBased = isTime;
      repaired = true;
    }
    if (ex.isBodyweight !== isBw) {
      ex.isBodyweight = isBw;
    }

    if (typeof ex.sets === 'number') {
      const safeSets = Number.isFinite(ex.sets) ? ex.sets : 1;
      const cnt = Math.max(1, Math.min(20, Math.round(safeSets)));
      const rawReps = Number(ex.reps);
      const defaultReps = isCardio ? 20 : isTime ? 30 : 10;
      const repVal =
        Number.isFinite(rawReps) && rawReps > 0 ? Math.max(1, rawReps) : defaultReps;
      const rawWeight = Number(ex.weight);
      const wVal = isCardio ? 0 : Number.isFinite(rawWeight) && rawWeight > 0 ? rawWeight : 0;
      ex.sets = Array.from({ length: cnt }, (_, idx) => ({
        setNo: idx + 1,
        weight: wVal,
        reps: repVal,
        completed: true,
        volume: isCardio ? 0 : wVal * repVal,
      }));
      repaired = true;
    } else if (Array.isArray(ex.sets)) {
      ex.sets = ex.sets.filter(isRecord).map((st, idx) => {
        const stClone: Record<string, unknown> = { ...st };
        if (!stClone.setNo) {
          stClone.setNo = idx + 1;
        }
        if (isCardio && ((Number(stClone.weight) || 0) > 0 || (Number(stClone.volume) || 0) > 0)) {
          stClone.weight = 0;
          stClone.volume = 0;
          repaired = true;
        }
        return stClone;
      });
    }

    if (isCardio) {
      if (
        (Number(ex.exerciseVolume) || 0) > 0 ||
        (Number(ex.maxWeight) || 0) > 0 ||
        (Number(ex.weight) || 0) > 0
      ) {
        repaired = true;
      }
      ex.exerciseVolume = 0;
      ex.maxWeight = 0;
      if (ex.weight !== undefined) {
        ex.weight = 0;
      }
    }

    if (repaired) {
      recordCustomsEvent('repaired', 'history.exercise', toStringValue(ex.id || ex.name));
    }
    return dropUndefinedKeys(ex);
  }

  function sanitizeWorkoutLogEntry(rawLog: unknown): Record<string, unknown> | null {
    if (!isRecord(rawLog)) {
      recordCustomsEvent('rejected', 'history', 'Geçersiz kayıt türü');
      return null;
    }
    const parsed = WorkoutLogEntrySchema.safeParse(rawLog);
    if (!parsed.success) {
      recordCustomsEvent('rejected', 'history', 'Hareket listesi boş antrenman engellendi');
      return null;
    }

    const rawExercises = Array.isArray(parsed.data.exercises)
      ? parsed.data.exercises
      : parsed.data.detailedExercises;
    if (!rawExercises || rawExercises.length === 0) {
      recordCustomsEvent('rejected', 'history', 'Hareket listesi boş antrenman engellendi');
      return null;
    }

    const dateCheck = toIsoDateFallback(rawLog.date, rawLog.timestamp ?? rawLog.completedAt);
    if (!dateCheck.iso) {
      recordCustomsEvent('rejected', 'history', 'Bozuk tarih bilgisi engellendi');
      return null;
    }

    const cleanExercises = rawExercises
      .map((item) => sanitizeWorkoutLogExercise(item))
      .filter((item): item is Record<string, unknown> => item !== null);
    if (cleanExercises.length === 0) {
      recordCustomsEvent('rejected', 'history', 'Geçerli hareket içermeyen kayıt engellendi');
      return null;
    }

    const repairReasons = new Set<string>();
    if (dateCheck.repaired) {
      repairReasons.add('tarih düzeltildi');
    }
    if (cleanExercises.length !== rawExercises.length) {
      repairReasons.add('bozuk hareket çıkarıldı');
    }
    let repaired = repairReasons.size > 0;
    const log: Record<string, unknown> = { ...rawLog };

    if (!log.id) {
      const tsBase = Number(rawLog.timestamp) || now();
      log.id = `log_${tsBase}_${random().toString(36).slice(2, 6)}`;
      repaired = true;
      repairReasons.add('eksik kimlik eklendi');
    }
    if (log.date !== dateCheck.iso) {
      log.date = dateCheck.iso;
      repaired = true;
      repairReasons.add('tarih biçimi düzeltildi');
    }
    const tsNum = Number(log.timestamp);
    if (!log.timestamp || Number.isNaN(tsNum) || tsNum <= 0) {
      const parsedD = new Date(`${dateCheck.iso}T18:00:00.000Z`);
      log.timestamp = !Number.isNaN(parsedD.getTime()) ? parsedD.getTime() : now();
      repaired = true;
      repairReasons.add('zaman damgası eklendi');
    }

    log.exercises = cleanExercises;
    if (Array.isArray(log.detailedExercises)) {
      log.detailedExercises = cleanExercises;
    }

    const hasCardio = cleanExercises.some((e) => e.isCardioMinutes === true);
    if (hasCardio && options.calculateSetVolume) {
      let recomputedVol = 0;
      let hasExplicitSets = false;
      for (const e of cleanExercises) {
        if (Array.isArray(e.sets) && e.sets.length > 0) {
          hasExplicitSets = true;
        }
        if (e.isCardioMinutes === true) {
          continue;
        }
        if (Array.isArray(e.sets) && e.sets.length > 0) {
          for (const st of e.sets) {
            if (isRecord(st) && st.completed !== false) {
              recomputedVol += options.calculateSetVolume(e, st.weight, st.reps);
            }
          }
        } else if (Number(e.exerciseVolume) > 0) {
          recomputedVol += Number(e.exerciseVolume);
        }
      }
      if (hasExplicitSets && Number(log.totalVolumeKg) > Math.round(recomputedVol) + 1) {
        log.totalVolumeKg = Math.round(recomputedVol);
        repaired = true;
        repairReasons.add('kardiyo tonaj şişmesi düzeltildi');
      }
    }

    if (repaired) {
      const reasonText =
        repairReasons.size > 0 ? ` (${Array.from(repairReasons).join(', ')})` : '';
      recordCustomsEvent('repaired', 'history', `${toStringValue(log.id)}${reasonText}`);
    }
    return dropUndefinedKeys(log);
  }

  function sanitizeWorkoutLogsList(logs: unknown): Record<string, unknown>[] {
    if (!Array.isArray(logs)) {
      if (logs !== null && logs !== undefined) {
        recordCustomsEvent('rejected', 'history.list', 'Dizi olmayan geçmiş verisi');
      }
      return [];
    }
    return logs
      .map((entry) => sanitizeWorkoutLogEntry(entry))
      .filter((entry): entry is Record<string, unknown> => entry !== null);
  }

  function sanitizeGeneratedWorkoutPayload(workout: unknown): Record<string, unknown> | null {
    if (!isRecord(workout)) {
      recordCustomsEvent('rejected', 'generator', 'Geçersiz program nesnesi');
      return null;
    }
    if (!Array.isArray(workout.exercises) || workout.exercises.length === 0) {
      if (workout.equipmentWarning || workout.fatigueWarning) {
        const blockedCopy: Record<string, unknown> = {
          ...workout,
          exercises: [],
          isBlockedEmpty: true,
        };
        if (!blockedCopy.id) {
          blockedCopy.id = `gen_${now()}`;
        }
        return dropUndefinedKeys(blockedCopy);
      }
      recordCustomsEvent('rejected', 'generator', 'Hareket listesi boş program engellendi');
      return null;
    }

    let repaired = false;
    const repairReasons = new Set<string>();
    let droppedExercises = false;
    const cleanWorkout: Record<string, unknown> = { ...workout };
    const filteredExercises: Record<string, unknown>[] = [];

    for (const rawEx of workout.exercises) {
      if (!isRecord(rawEx)) {
        repaired = true;
        droppedExercises = true;
        repairReasons.add('geçersiz hareket çıkarıldı');
        continue;
      }
      const canonical = options.resolveExercise ? options.resolveExercise(rawEx) : null;
      const ex: Record<string, unknown> = canonical ? { ...canonical, ...rawEx } : { ...rawEx };
      if (!ex.id && !ex.name) {
        repaired = true;
        droppedExercises = true;
        repairReasons.add('kimliksiz hareket çıkarıldı');
        continue;
      }
      if (ex.id && options.isExcluded && options.isExcluded(toStringValue(ex.id))) {
        repaired = true;
        droppedExercises = true;
        repairReasons.add('gizli hareket çıkarıldı');
        continue;
      }

      const mode: MetricMode = options.getMetricMode ? options.getMetricMode(ex) : 'reps';
      ex.metricMode = mode;
      ex.isCardioMinutes = mode === 'cardio_min';
      ex.isTimeBased = mode === 'time_sec';
      if (options.isBodyweight) {
        ex.isBodyweight = options.isBodyweight(ex);
      }

      if (options.normalizeTargetSpec) {
        const norm = options.normalizeTargetSpec(
          ex,
          ex.targetSets || ex.sets || 3,
          ex.targetReps || ex.reps || '8-12'
        );
        if (mode === 'cardio_min') {
          if (norm.setsCorrected) {
            repaired = true;
            repairReasons.add('kardiyo seti 1 yapıldı');
          }
          ex.targetSets = 1;
          ex.sets = 1;
          if (norm.repsCorrected) {
            ex.targetReps = norm.reps;
            repaired = true;
            repairReasons.add('kardiyo süresi düzeltildi');
          }
        } else if (mode === 'time_sec') {
          if (norm.repsCorrected) {
            ex.targetReps = norm.reps;
            repaired = true;
            repairReasons.add('süre birimi düzeltildi');
          }
        } else if (norm.repsCorrected) {
          ex.targetReps = norm.reps;
          repaired = true;
          repairReasons.add('tekrar birimi düzeltildi');
        }
      } else if (mode === 'cardio_min') {
        const defMin = options.resolveDefaultTarget ? options.resolveDefaultTarget(ex, '') : 20;
        if (Number(ex.targetSets) !== 1 && ex.targetSets !== undefined) {
          repaired = true;
          repairReasons.add('kardiyo seti 1 yapıldı');
        }
        ex.targetSets = 1;
        ex.sets = 1;
        if (!ex.targetReps || !/\b(dk|dak|min)\b/i.test(toStringValue(ex.targetReps))) {
          ex.targetReps = `${defMin} dk`;
          repaired = true;
          repairReasons.add('kardiyo süresi düzeltildi');
        }
      } else if (mode === 'time_sec') {
        const defSec = options.resolveDefaultTarget ? options.resolveDefaultTarget(ex, '') : 30;
        const rawRepsStr = toStringValue(ex.targetReps).trim();
        const numS = Number.parseFloat(rawRepsStr);
        if (
          !rawRepsStr ||
          /^\d+\s*[-–—]\s*\d+$/.test(rawRepsStr) ||
          /\b(dk|dak|min|maks|max|tk|tekrar|rep)\b/i.test(rawRepsStr) ||
          (!/\b(sn|saniye|sec)\b/i.test(rawRepsStr) && (Number.isNaN(numS) || numS < 15))
        ) {
          ex.targetReps = `${defSec} sn`;
          repaired = true;
          repairReasons.add('süre birimi düzeltildi');
        }
      }

      filteredExercises.push(ex);
    }

    if (filteredExercises.length === 0) {
      if (cleanWorkout.equipmentWarning || cleanWorkout.fatigueWarning) {
        cleanWorkout.exercises = [];
        cleanWorkout.isBlockedEmpty = true;
        if (!cleanWorkout.id) {
          cleanWorkout.id = `gen_${now()}`;
        }
        return dropUndefinedKeys(cleanWorkout);
      }
      recordCustomsEvent('rejected', 'generator', 'Tüm hareketleri geçersiz/gizli program engellendi');
      return null;
    }

    const styleStr = toStringValue(cleanWorkout.style || 'superset') || 'superset';
    const isOrderLocked =
      cleanWorkout.manualOrderLocked === true || cleanWorkout.aiOrderApplied === true;

    if (options.enforceOrder && filteredExercises.length >= 2) {
      if (isOrderLocked) {
        cleanWorkout.exercises = options.assignBlocks
          ? options.assignBlocks(filteredExercises, styleStr, cleanWorkout.scheme ?? null, {
              preserveOrder: true,
            })
          : filteredExercises;
      } else {
        const ordered = options.enforceOrder(filteredExercises, styleStr);
        const changedOrder = ordered.some((e, i) => e !== filteredExercises[i]);
        if ((changedOrder || droppedExercises) && options.assignBlocks) {
          cleanWorkout.exercises = options.assignBlocks(
            ordered,
            styleStr,
            cleanWorkout.scheme ?? null
          );
          if (changedOrder) {
            repaired = true;
            repairReasons.add('biyomekanik sıra düzenlendi');
          }
        } else {
          cleanWorkout.exercises = ordered;
        }
      }
    } else {
      cleanWorkout.exercises = filteredExercises;
    }

    if (!cleanWorkout.id) {
      cleanWorkout.id = `gen_${now()}`;
      repaired = true;
      repairReasons.add('eksik kimlik eklendi');
    }

    if (repaired) {
      const reasonText =
        repairReasons.size > 0 ? ` (${Array.from(repairReasons).join(', ')})` : '';
      recordCustomsEvent('repaired', 'generator', `${toStringValue(cleanWorkout.id)}${reasonText}`);
    }
    return dropUndefinedKeys(cleanWorkout);
  }

  function sanitizeActiveSession(session: unknown): Record<string, unknown> | null {
    const parsed = ActiveSessionSchema.safeParse(session);
    if (!parsed.success) {
      recordCustomsEvent('rejected', 'active_workout', 'Boş aktif antrenman oturumu engellendi');
      return null;
    }
    const cleaned = dropUndefinedKeys(parsed.data);
    if (!Array.isArray(cleaned.exercises) || cleaned.exercises.length === 0) {
      recordCustomsEvent('rejected', 'active_workout', 'Boş aktif antrenman oturumu engellendi');
      return null;
    }
    return cleaned;
  }

  function sanitizeScaleEntry(entry: unknown): Record<string, unknown> | null {
    if (!isRecord(entry)) {
      recordCustomsEvent('rejected', 'scale', 'Geçersiz tartı kaydı');
      return null;
    }
    const parsed = ScaleEntrySchema.safeParse(entry);
    if (!parsed.success) {
      recordCustomsEvent('rejected', 'scale', `Geçersiz kilo değeri (${toStringValue(entry.weight)})`);
      return null;
    }
    const w = parseFiniteFloat(parsed.data.weight);
    if (Number.isNaN(w) || !Number.isFinite(w) || w < 25 || w > 300) {
      recordCustomsEvent('rejected', 'scale', `Geçersiz kilo değeri (${toStringValue(entry.weight)})`);
      return null;
    }
    const dateCheck = toIsoDateFallback(entry.date, entry.timestamp);
    if (!dateCheck.iso) {
      recordCustomsEvent('rejected', 'scale', 'Geçersiz tartı tarihi');
      return null;
    }

    let repaired = dateCheck.repaired;
    const clean: Record<string, unknown> = { ...entry };
    clean.weight = Math.round(w * 100) / 100;
    if (!clean.id) {
      clean.id = `scale_${Number(entry.timestamp) || now()}`;
      repaired = true;
    }
    if (clean.date !== dateCheck.iso) {
      clean.date = dateCheck.iso;
      repaired = true;
    }
    const tsNum = Number(clean.timestamp);
    if (!clean.timestamp || Number.isNaN(tsNum) || tsNum <= 0) {
      const dObj = new Date(`${dateCheck.iso}T09:00:00.000Z`);
      clean.timestamp = !Number.isNaN(dObj.getTime()) ? dObj.getTime() : now();
      repaired = true;
    }
    if (repaired) {
      recordCustomsEvent('repaired', 'scale', toStringValue(clean.id));
    }
    return dropUndefinedKeys(clean);
  }

  function sanitizeScaleLogsList(logs: unknown): Record<string, unknown>[] {
    if (!Array.isArray(logs)) {
      return [];
    }
    return logs
      .map((entry) => sanitizeScaleEntry(entry))
      .filter((entry): entry is Record<string, unknown> => entry !== null);
  }

  function sanitizeMeasurementEntry(entry: unknown): Record<string, unknown> | null {
    if (!isRecord(entry)) {
      recordCustomsEvent('rejected', 'measurements', 'Geçersiz mezura kaydı');
      return null;
    }
    const parsed = MeasurementEntrySchema.safeParse(entry);
    if (!parsed.success) {
      recordCustomsEvent('rejected', 'measurements', 'Geçersiz mezura kaydı');
      return null;
    }

    let validCount = 0;
    let repaired = false;
    const clean: Record<string, unknown> = { ...parsed.data };

    for (const field of MEAS_FIELDS) {
      const val = clean[field];
      if (val === null || val === undefined || val === '') {
        clean[field] = null;
        continue;
      }
      const v = parseFiniteFloat(val);
      if (!Number.isNaN(v) && Number.isFinite(v) && v >= 10 && v <= 250) {
        clean[field] = Math.round(v * 10) / 10;
        validCount++;
      } else {
        clean[field] = null;
        repaired = true;
      }
    }

    if (validCount === 0) {
      recordCustomsEvent(
        'rejected',
        'measurements',
        'Tüm ölçü alanları boş/geçersiz mezura kaydı'
      );
      return null;
    }

    const dateCheck = toIsoDateFallback(entry.date, entry.timestamp);
    if (!dateCheck.iso) {
      recordCustomsEvent('rejected', 'measurements', 'Geçersiz mezura tarihi');
      return null;
    }
    if (dateCheck.repaired || clean.date !== dateCheck.iso) {
      clean.date = dateCheck.iso;
      repaired = true;
    }
    if (!clean.id) {
      clean.id = `meas_${Number(entry.timestamp) || now()}`;
      repaired = true;
    }
    const tsNum = Number(clean.timestamp);
    if (!clean.timestamp || Number.isNaN(tsNum) || tsNum <= 0) {
      const dObj = new Date(`${dateCheck.iso}T09:00:00.000Z`);
      clean.timestamp = !Number.isNaN(dObj.getTime()) ? dObj.getTime() : now();
      repaired = true;
    }
    if (repaired) {
      recordCustomsEvent('repaired', 'measurements', toStringValue(clean.id));
    }
    return dropUndefinedKeys(clean);
  }

  function sanitizeMeasurementLogsList(logs: unknown): Record<string, unknown>[] {
    if (!Array.isArray(logs)) {
      return [];
    }
    return logs
      .map((entry) => sanitizeMeasurementEntry(entry))
      .filter((entry): entry is Record<string, unknown> => entry !== null);
  }

  function sanitizeCloudExportBundle<T>(bundle: T): T {
    const { sanitized, strippedKeys } = stripForbiddenCloudSecrets(bundle);
    if (strippedKeys.length > 0) {
      // Mirror v1 per-container repair counting (e.g. user + tokens => 2 events).
      const containers = new Set(strippedKeys.map(parentContainerPath));
      for (let i = 0; i < containers.size; i++) {
        recordCustomsEvent('repaired', 'cloud_security', 'Gizli anahtar/parola alanı temizlendi');
      }
    }
    return dropUndefinedKeys(sanitized);
  }

  function getStats(): BridgeCustomsStats {
    return {
      repairedCount: stats.repairedCount,
      rejectedCount: stats.rejectedCount,
      lastEvents: stats.lastEvents.slice(),
    };
  }

  function resetStats(): void {
    stats.repairedCount = 0;
    stats.rejectedCount = 0;
    stats.lastEvents = [];
  }

  return {
    sanitizeWorkoutLogExercise,
    sanitizeWorkoutLogEntry,
    sanitizeWorkoutLogsList,
    sanitizeGeneratedWorkoutPayload,
    sanitizeActiveSession,
    sanitizeScaleEntry,
    sanitizeScaleLogsList,
    sanitizeMeasurementEntry,
    sanitizeMeasurementLogsList,
    sanitizeCloudExportBundle,
    getStats,
    resetStats,
  };
}

export type BridgeCustoms = ReturnType<typeof createBridgeCustoms>;
