'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { InfoModal } from '@/components/shell/InfoModal';
import { metricsRepository } from '@/data/analytics/metrics-repository';
import { historyRepository } from '@/data/history/history-repository';
import {
  analyzeExerciseProgressionHistory,
  analyzeIntraSessionFatigueAndDropOff,
  calculateWeeklyFitnessAndCardioScores,
  calculateWeeklyMuscleSufficiency,
  computeMuscleCompartmentMap,
  computeScaleAndMeasurementKpis,
  computeTonnageAndPillarSummary,
  evaluateCompartmentState,
  getUserActiveBodyweightKg,
  type MeasurementLogEntry,
  type MuscleSourceMode,
  type ScaleLogEntry,
} from '@/domain/analytics/analytics-engine';
import { MUSCLE_DIAGRAM_DEFS } from '@/domain/analytics/anatomy-data';
import { getBaseExercises, type MainMuscleKey } from '@/domain/catalog/catalog';
import {
  formatHistoryDateShortTR,
  stripHistoryEmojis,
  toLocalYmdString,
  type WorkoutLogRecord,
} from '@/domain/history/history-engine';
import { useOptionalAuth } from '@/features/auth/AuthContext';
import { AnatomyMapSvg } from './AnatomyMapSvg';

export interface AnalyticsScheduleData {
  weeklySchedule?: Readonly<Record<string, Record<string, unknown> | null | undefined>>;
  nextWeeklySchedule?: Readonly<Record<string, Record<string, unknown> | null | undefined>>;
  dateSchedule?: Readonly<Record<string, Record<string, unknown> | null | undefined>>;
  wellnessStepsMap?: Readonly<
    Record<string, { steps?: number; floorsClimbed?: number; restingHR?: number | null }>
  >;
  garminActivities?: readonly Record<string, unknown>[];
}

export interface AnalyticsViewProps {
  historyRepo?: Pick<typeof historyRepository, 'listWorkoutLogs'>;
  metricsRepo?: Pick<
    typeof metricsRepository,
    | 'listScaleLogs'
    | 'addScaleLog'
    | 'deleteScaleLog'
    | 'listMeasurementLogs'
    | 'addMeasurementLog'
    | 'deleteMeasurementLog'
  >;
  scheduleData?: AnalyticsScheduleData;
  nowMs?: number;
}

type StatusFilter = 'all' | 'optimal' | 'partial' | 'unworked';

const SOURCE_MODES: ReadonlyArray<{ id: MuscleSourceMode; label: string }> = [
  { id: 'week_done', label: 'Bu Hafta' },
  { id: 'week_projected', label: 'Hedef Dahil' },
  { id: 'schedule_full', label: 'Şablon' },
];

const PERIOD_OPTIONS: ReadonlyArray<{ days: number; label: string }> = [
  { days: 30, label: '30 Gün' },
  { days: 90, label: '90 Gün' },
  { days: 0, label: 'Tümü' },
];

/**
 * Safely parses `<strong>` and `<span>` tags produced by domain formatters
 * without `dangerouslySetInnerHTML`, stripping any unapproved tags and emojis.
 */
function renderSafeRichText(raw: string): React.ReactNode {
  const clean = stripHistoryEmojis(raw);
  const parts: React.ReactNode[] = [];
  const tokenRe = /<(strong|span)(?:\s[^>]*)?>([\s\S]*?)<\/\1>/gi;
  let lastIdx = 0;
  let match: RegExpExecArray | null = null;
  let keyIdx = 0;

  while ((match = tokenRe.exec(clean)) !== null) {
    if (match.index > lastIdx) {
      const plainBefore = clean.slice(lastIdx, match.index).replace(/<[^>]*>/g, '');
      if (plainBefore) {
        parts.push(<React.Fragment key={`t_${keyIdx++}`}>{plainBefore}</React.Fragment>);
      }
    }
    const tag = (match[1] ?? '').toLowerCase();
    const innerText = (match[2] ?? '').replace(/<[^>]*>/g, '');
    if (tag === 'strong') {
      parts.push(
        <strong key={`s_${keyIdx++}`} className="font-semibold text-[#F8FAFC]">
          {innerText}
        </strong>
      );
    } else {
      parts.push(
        <span key={`sp_${keyIdx++}`} className="text-[#CBD5E1]">
          {innerText}
        </span>
      );
    }
    lastIdx = tokenRe.lastIndex;
  }

  if (lastIdx < clean.length) {
    const tail = clean.slice(lastIdx).replace(/<[^>]*>/g, '');
    if (tail) {
      parts.push(<React.Fragment key={`e_${keyIdx++}`}>{tail}</React.Fragment>);
    }
  }

  return parts.length > 0 ? parts : clean.replace(/<[^>]*>/g, '');
}

function getMuscleDotColor(status: string): string {
  if (status === 'optimal') return '#10B981';
  if (status === 'high') return '#8B5CF6';
  if (status === 'insufficient') return '#F59E0B';
  return '#EF4444';
}

function getFatigueDotColor(category: string): string {
  if (category === 'rock_solid' || category === 'pyramid') return '#10B981';
  if (category === 'normal_fatigue' || category === 'drop_set') return '#F59E0B';
  return '#EF4444';
}

function getProgressionDotColor(status: string): string {
  if (status === 'progressed') return '#10B981';
  if (status === 'plateau' || status === 'dip') return '#F59E0B';
  return '#8B5CF6';
}

export function AnalyticsView({
  historyRepo = historyRepository,
  metricsRepo = metricsRepository,
  scheduleData = {},
  nowMs,
}: AnalyticsViewProps): React.ReactElement {
  const auth = useOptionalAuth();
  const isAuthLoading = auth?.status === 'loading';
  const isAuthenticated = auth?.status === 'authenticated' && Boolean(auth.user);
  const appUid = isAuthenticated ? (auth?.user?.appUid ?? '') : '';
  const isShadowMode = auth?.isShadowMode ?? true;

  const catalog = useMemo(() => getBaseExercises(), []);
  const effectiveNowMs = nowMs ?? Date.now();

  const [logs, setLogs] = useState<WorkoutLogRecord[]>([]);
  const [scaleLogs, setScaleLogs] = useState<ScaleLogEntry[]>([]);
  const [measurementLogs, setMeasurementLogs] = useState<MeasurementLogEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const [sourceMode, setSourceMode] = useState<MuscleSourceMode>('week_done');
  const [weekOffset, setWeekOffset] = useState<number>(0);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [selectedMuscleId, setSelectedMuscleId] = useState<MainMuscleKey | null>('chest');
  const [selectedSubKey, setSelectedSubKey] = useState<string | null>(null);
  const [periodDays, setPeriodDays] = useState<number>(30);

  // Secondary blocks collapsed by default
  const [lineageOpenMap, setLineageOpenMap] = useState<Record<string, boolean>>({});
  const [cardiacDetailsOpen, setCardiacDetailsOpen] = useState<boolean>(false);

  // Add metric modal state
  const [metricModalOpen, setMetricModalOpen] = useState<boolean>(false);
  const [metricDate, setMetricDate] = useState<string>(() => toLocalYmdString(effectiveNowMs));
  const [weightInput, setWeightInput] = useState<string>('');
  const [bodyFatInput, setBodyFatInput] = useState<string>('');
  const [muscleMassInput, setMuscleMassInput] = useState<string>('');
  const [waistInput, setWaistInput] = useState<string>('');
  const [chestInput, setChestInput] = useState<string>('');
  const [armsInput, setArmsInput] = useState<string>('');
  const [metricNotes, setMetricNotes] = useState<string>('');
  const [savingMetric, setSavingMetric] = useState<boolean>(false);
  const [metricError, setMetricError] = useState<string | null>(null);

  const modalBoxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    setMetricModalOpen(false);
    setMetricError(null);

    if (isAuthLoading) {
      setLoading(true);
      return () => {
        active = false;
      };
    }

    if (!appUid) {
      setLogs([]);
      setScaleLogs([]);
      setMeasurementLogs([]);
      setLoading(false);
      return () => {
        active = false;
      };
    }

    setLoading(true);
    void Promise.all([
      historyRepo.listWorkoutLogs(appUid),
      metricsRepo.listScaleLogs(appUid),
      metricsRepo.listMeasurementLogs(appUid),
    ])
      .then(([loadedLogs, loadedScale, loadedMeas]) => {
        if (!active) return;
        setLogs(loadedLogs);
        setScaleLogs(loadedScale);
        setMeasurementLogs(loadedMeas);
      })
      .catch(() => {
        if (!active) return;
        setLogs([]);
        setScaleLogs([]);
        setMeasurementLogs([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [appUid, historyRepo, isAuthLoading, metricsRepo]);

  useEffect(() => {
    if (!metricModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (modalBoxRef.current) {
      modalBoxRef.current.scrollTop = 0;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setMetricModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [metricModalOpen]);

  const bodyweightKg = useMemo(
    () => getUserActiveBodyweightKg(scaleLogs),
    [scaleLogs]
  );

  const muscleSufficiency = useMemo(
    () =>
      calculateWeeklyMuscleSufficiency({
        logs,
        weeklySchedule: scheduleData.weeklySchedule,
        nextWeeklySchedule: scheduleData.nextWeeklySchedule,
        dateSchedule: scheduleData.dateSchedule,
        sourceMode,
        weekOffset,
        nowMs: effectiveNowMs,
        catalog,
      }),
    [logs, scheduleData, sourceMode, weekOffset, effectiveNowMs, catalog]
  );

  const muscleFilterCounters = useMemo(() => {
    let subOptimal = 0;
    let subPartial = 0;
    let subUnworked = 0;

    for (const m of muscleSufficiency.muscles) {
      const def = MUSCLE_DIAGRAM_DEFS[m.id];
      const compMap = computeMuscleCompartmentMap(m, sourceMode, catalog);
      if (!def || !compMap) continue;
      for (const col of def.columns) {
        const st = evaluateCompartmentState(compMap[col.key], sourceMode);
        if (st.isWorked) subOptimal++;
        else if (st.isPartial || st.isPlanned) subPartial++;
        else subUnworked++;
      }
    }

    const majorOptimal =
      muscleSufficiency.summary.optimalCount + muscleSufficiency.summary.highCount;
    const majorPartial = muscleSufficiency.summary.insufficientCount;
    const majorUnworked = muscleSufficiency.summary.unworkedCount;

    return {
      allTotal:
        muscleSufficiency.summary.totalMuscles +
        subOptimal +
        subPartial +
        subUnworked,
      optimalTotal: majorOptimal + subOptimal,
      partialTotal: majorPartial + subPartial,
      unworkedTotal: majorUnworked + subUnworked,
    };
  }, [muscleSufficiency, sourceMode, catalog]);

  const displayedMuscles = useMemo(() => {
    const filtered = muscleSufficiency.muscles.filter((m) => {
      if (statusFilter === 'all') return true;
      if (statusFilter === 'optimal') {
        return m.status === 'optimal' || m.status === 'high';
      }
      if (statusFilter === 'partial') {
        return m.status === 'insufficient';
      }
      return m.status === 'unworked';
    });

    if (!selectedMuscleId) return filtered;
    const idx = filtered.findIndex((m) => m.id === selectedMuscleId);
    if (idx <= 0) return filtered;
    const selected = filtered[idx]!;
    return [selected, ...filtered.slice(0, idx), ...filtered.slice(idx + 1)];
  }, [muscleSufficiency.muscles, statusFilter, selectedMuscleId]);

  const weeklyScores = useMemo(
    () =>
      calculateWeeklyFitnessAndCardioScores({
        logs,
        wellnessStepsMap: scheduleData.wellnessStepsMap,
        garminActivities: scheduleData.garminActivities,
        weeklySchedule: scheduleData.weeklySchedule,
        nextWeeklySchedule: scheduleData.nextWeeklySchedule,
        dateSchedule: scheduleData.dateSchedule,
        weekOffset,
        nowMs: effectiveNowMs,
        catalog,
      }),
    [logs, scheduleData, weekOffset, effectiveNowMs, catalog]
  );

  const tonnageSummary = useMemo(
    () =>
      computeTonnageAndPillarSummary(
        logs,
        periodDays,
        bodyweightKg,
        effectiveNowMs,
        catalog
      ),
    [logs, periodDays, bodyweightKg, effectiveNowMs, catalog]
  );

  const fatigueResult = useMemo(
    () => analyzeIntraSessionFatigueAndDropOff(logs, bodyweightKg, catalog),
    [logs, bodyweightKg, catalog]
  );

  const progressionResult = useMemo(
    () => analyzeExerciseProgressionHistory(logs, bodyweightKg, catalog),
    [logs, bodyweightKg, catalog]
  );

  const bodyKpis = useMemo(
    () =>
      computeScaleAndMeasurementKpis(
        scaleLogs,
        measurementLogs,
        effectiveNowMs
      ),
    [scaleLogs, measurementLogs, effectiveNowMs]
  );

  const handleSelectMuscle = useCallback(
    (muscleId: MainMuscleKey, subKey?: string | null) => {
      setSelectedMuscleId(muscleId);
      setSelectedSubKey(subKey ?? null);
    },
    []
  );

  const handleOpenMetricModal = useCallback(() => {
    setMetricDate(toLocalYmdString(effectiveNowMs));
    setWeightInput('');
    setBodyFatInput('');
    setMuscleMassInput('');
    setWaistInput('');
    setChestInput('');
    setArmsInput('');
    setMetricNotes('');
    setMetricError(null);
    setMetricModalOpen(true);
  }, [effectiveNowMs]);

  const handleSaveMetrics = useCallback(
    async (event: React.FormEvent) => {
      event.preventDefault();
      if (!appUid || isShadowMode) return;

      const weightVal = Number.parseFloat(weightInput);
      const fatVal = Number.parseFloat(bodyFatInput);
      const muscleVal = Number.parseFloat(muscleMassInput);
      const waistVal = Number.parseFloat(waistInput);
      const chestVal = Number.parseFloat(chestInput);
      const armsVal = Number.parseFloat(armsInput);

      const hasScale = Number.isFinite(weightVal) && weightVal > 20;
      const hasMeas =
        (Number.isFinite(waistVal) && waistVal > 20) ||
        (Number.isFinite(chestVal) && chestVal > 20) ||
        (Number.isFinite(armsVal) && armsVal > 10);

      if (!hasScale && !hasMeas) {
        setMetricError('Lütfen en az bir geçerli tartı veya ölçü değeri girin.');
        return;
      }

      setSavingMetric(true);
      setMetricError(null);
      try {
        if (hasScale) {
          const nextScale = await metricsRepo.addScaleLog(appUid, {
            id: `scale_${metricDate}`,
            date: metricDate,
            weight: weightVal,
            bodyFat: Number.isFinite(fatVal) ? fatVal : null,
            muscleMass: Number.isFinite(muscleVal) ? muscleVal : null,
            notes: stripHistoryEmojis(metricNotes),
            timestamp: effectiveNowMs,
          });
          setScaleLogs(nextScale);
        }

        if (hasMeas) {
          const nextMeas = await metricsRepo.addMeasurementLog(appUid, {
            id: `meas_${metricDate}`,
            date: metricDate,
            waist: Number.isFinite(waistVal) ? waistVal : null,
            chest: Number.isFinite(chestVal) ? chestVal : null,
            arms: Number.isFinite(armsVal) ? armsVal : null,
            notes: stripHistoryEmojis(metricNotes),
            timestamp: effectiveNowMs,
          });
          setMeasurementLogs(nextMeas);
        }

        setMetricModalOpen(false);
      } catch (err) {
        setMetricError(
          err instanceof Error ? err.message : 'Ölçüm kaydedilemedi.'
        );
      } finally {
        setSavingMetric(false);
      }
    },
    [
      appUid,
      armsInput,
      bodyFatInput,
      chestInput,
      effectiveNowMs,
      isShadowMode,
      metricDate,
      metricNotes,
      metricsRepo,
      muscleMassInput,
      waistInput,
      weightInput,
    ]
  );

  const modalNode =
    metricModalOpen && typeof document !== 'undefined'
      ? createPortal(
          <div
            className="modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setMetricModalOpen(false);
            }}
          >
            <div
              ref={modalBoxRef}
              role="dialog"
              aria-modal="true"
              aria-label="Tartı ve Ölçü Ekle"
              tabIndex={-1}
              className="modal-box max-h-[86vh] w-full max-w-[420px] overflow-y-auto rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] text-[#F8FAFC] focus:outline-none"
            >
              <div className="flex items-center justify-between gap-3 border-b border-[rgba(255,255,255,0.06)] px-4 py-3">
                <h2 className="m-0 whitespace-nowrap text-[14px] font-semibold text-[#F8FAFC]">
                  Tartı ve Ölçü Ekle
                </h2>
                <button
                  type="button"
                  aria-label="Kapat"
                  onClick={() => setMetricModalOpen(false)}
                  className="inline-flex h-[32px] w-[32px] items-center justify-center rounded-md border-0 bg-transparent text-[15px] text-[#CBD5E1] hover:text-[#F8FAFC]"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleSaveMetrics} className="flex flex-col gap-3 px-4 py-3">
                <div>
                  <label
                    htmlFor="metric-date"
                    className="mb-1 block text-[11px] text-[#94A3B8]"
                  >
                    Tarih
                  </label>
                  <input
                    id="metric-date"
                    type="date"
                    value={metricDate}
                    onChange={(e) => setMetricDate(e.target.value)}
                    className="h-[36px] w-full rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#121024] px-3 text-[13px] text-[#F8FAFC]"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label
                      htmlFor="metric-weight"
                      className="mb-1 block text-[11px] text-[#94A3B8]"
                    >
                      Kilo (kg)
                    </label>
                    <input
                      id="metric-weight"
                      type="number"
                      step="0.1"
                      placeholder="78.4"
                      value={weightInput}
                      onChange={(e) => setWeightInput(e.target.value)}
                      className="h-[36px] w-full rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#121024] px-2.5 text-[13px] text-[#F8FAFC]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="metric-fat"
                      className="mb-1 block text-[11px] text-[#94A3B8]"
                    >
                      Yağ (%)
                    </label>
                    <input
                      id="metric-fat"
                      type="number"
                      step="0.1"
                      placeholder="17.5"
                      value={bodyFatInput}
                      onChange={(e) => setBodyFatInput(e.target.value)}
                      className="h-[36px] w-full rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#121024] px-2.5 text-[13px] text-[#F8FAFC]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="metric-muscle"
                      className="mb-1 block text-[11px] text-[#94A3B8]"
                    >
                      Kas (kg)
                    </label>
                    <input
                      id="metric-muscle"
                      type="number"
                      step="0.1"
                      placeholder="36.2"
                      value={muscleMassInput}
                      onChange={(e) => setMuscleMassInput(e.target.value)}
                      className="h-[36px] w-full rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#121024] px-2.5 text-[13px] text-[#F8FAFC]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label
                      htmlFor="metric-waist"
                      className="mb-1 block text-[11px] text-[#94A3B8]"
                    >
                      Bel (cm)
                    </label>
                    <input
                      id="metric-waist"
                      type="number"
                      step="0.5"
                      placeholder="82.0"
                      value={waistInput}
                      onChange={(e) => setWaistInput(e.target.value)}
                      className="h-[36px] w-full rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#121024] px-2.5 text-[13px] text-[#F8FAFC]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="metric-chest"
                      className="mb-1 block text-[11px] text-[#94A3B8]"
                    >
                      Göğüs (cm)
                    </label>
                    <input
                      id="metric-chest"
                      type="number"
                      step="0.5"
                      placeholder="101"
                      value={chestInput}
                      onChange={(e) => setChestInput(e.target.value)}
                      className="h-[36px] w-full rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#121024] px-2.5 text-[13px] text-[#F8FAFC]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="metric-arms"
                      className="mb-1 block text-[11px] text-[#94A3B8]"
                    >
                      Kol (cm)
                    </label>
                    <input
                      id="metric-arms"
                      type="number"
                      step="0.5"
                      placeholder="35.5"
                      value={armsInput}
                      onChange={(e) => setArmsInput(e.target.value)}
                      className="h-[36px] w-full rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#121024] px-2.5 text-[13px] text-[#F8FAFC]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="metric-notes"
                    className="mb-1 block text-[11px] text-[#94A3B8]"
                  >
                    Not
                  </label>
                  <input
                    id="metric-notes"
                    type="text"
                    value={metricNotes}
                    onChange={(e) => setMetricNotes(e.target.value)}
                    className="h-[36px] w-full rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#121024] px-3 text-[13px] text-[#F8FAFC]"
                  />
                </div>

                {metricError ? (
                  <div role="alert" className="text-[12px] text-[#FCA5A5]">
                    {metricError}
                  </div>
                ) : null}

                <button
                  type="submit"
                  disabled={isShadowMode || savingMetric}
                  className="inline-flex h-[38px] w-full items-center justify-center rounded-lg bg-[#6D28D9] px-4 text-[13px] font-semibold text-[#FFFFFF] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {savingMetric ? 'Kaydediliyor...' : 'Kaydet'}
                </button>
              </form>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <div className="flex flex-col gap-3.5">
      <section className="rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] px-4 py-3.5">
        <div className="flex items-center justify-between gap-2 pb-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <span
              aria-hidden="true"
              className="inline-block h-[7px] w-[7px] shrink-0 rounded-full bg-[#8B5CF6]"
            />
            <h1 className="m-0 whitespace-nowrap text-[14px] font-semibold text-[#F8FAFC]">
              Performans Analizi
            </h1>
            <InfoModal title="Performans Analizi" label="Analiz bilgisi">
              <p className="m-0 text-[13px] leading-relaxed text-[#CBD5E1]">
                Haftalık kas haritası 10 ana kas ve 31 alt bölgeyi izler. Bölgesel
                yük dağılımı, set dayanıklılığı, güç gelişimi ve vücut ölçüleri
                tek merkezde hesaplanır.
              </p>
            </InfoModal>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[rgba(255,255,255,0.06)] pt-2.5">
          <div className="flex flex-wrap gap-1.5">
            {SOURCE_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setSourceMode(m.id)}
                className={`inline-flex h-[30px] items-center rounded-md border px-2.5 text-[12px] font-medium whitespace-nowrap ${
                  sourceMode === m.id
                    ? 'border-[#8B5CF6] bg-[#6D28D9] text-[#FFFFFF]'
                    : 'border-[rgba(167,139,250,0.18)] bg-[#121024] text-[#CBD5E1]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 text-[11px] text-[#CBD5E1]">
            <button
              type="button"
              aria-label="Önceki hafta"
              onClick={() => setWeekOffset((w) => w - 1)}
              className="inline-flex h-[28px] w-[28px] items-center justify-center rounded-md border border-[rgba(167,139,250,0.18)] bg-[#121024] text-[#F8FAFC]"
            >
              ‹
            </button>
            <span className="whitespace-nowrap">{muscleSufficiency.bounds.label}</span>
            <button
              type="button"
              aria-label="Sonraki hafta"
              onClick={() => setWeekOffset((w) => w + 1)}
              className="inline-flex h-[28px] w-[28px] items-center justify-center rounded-md border border-[rgba(167,139,250,0.18)] bg-[#121024] text-[#F8FAFC]"
            >
              ›
            </button>
          </div>
        </div>
      </section>

      {loading ? (
        <section className="rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] px-4 py-4">
          <div className="text-[13px] text-[#CBD5E1]">Analiz verileri yükleniyor...</div>
        </section>
      ) : (
        <>
          <section className="rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] px-4 py-3.5">
            <div className="flex items-center justify-between gap-2 pb-2.5">
              <div className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="inline-block h-[7px] w-[7px] shrink-0 rounded-full bg-[#8B5CF6]"
                />
                <h2 className="m-0 whitespace-nowrap text-[14px] font-semibold text-[#F8FAFC]">
                  Kas Haritası
                </h2>
              </div>
              <span className="text-[11px] text-[#94A3B8]">
                10 Ana · 31 Alt Bölge
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5 border-t border-[rgba(255,255,255,0.06)] py-2.5">
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className={`inline-flex h-[30px] items-center rounded-md border px-2.5 text-[11px] font-medium whitespace-nowrap ${
                  statusFilter === 'all'
                    ? 'border-[#8B5CF6] bg-[#6D28D9] text-[#FFFFFF]'
                    : 'border-[rgba(167,139,250,0.18)] bg-[#121024] text-[#CBD5E1]'
                }`}
              >
                Tüm Kaslar ({muscleFilterCounters.allTotal})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('optimal')}
                className={`inline-flex h-[30px] items-center gap-1.5 rounded-md border px-2.5 text-[11px] font-medium whitespace-nowrap ${
                  statusFilter === 'optimal'
                    ? 'border-[#8B5CF6] bg-[#6D28D9] text-[#FFFFFF]'
                    : 'border-[rgba(167,139,250,0.18)] bg-[#121024] text-[#CBD5E1]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="inline-block h-[7px] w-[7px] rounded-full bg-[#10B981]"
                />
                İyi Çalışan ({muscleFilterCounters.optimalTotal})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('partial')}
                className={`inline-flex h-[30px] items-center gap-1.5 rounded-md border px-2.5 text-[11px] font-medium whitespace-nowrap ${
                  statusFilter === 'partial'
                    ? 'border-[#8B5CF6] bg-[#6D28D9] text-[#FFFFFF]'
                    : 'border-[rgba(167,139,250,0.18)] bg-[#121024] text-[#CBD5E1]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="inline-block h-[7px] w-[7px] rounded-full bg-[#F59E0B]"
                />
                Az / Planda ({muscleFilterCounters.partialTotal})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('unworked')}
                className={`inline-flex h-[30px] items-center gap-1.5 rounded-md border px-2.5 text-[11px] font-medium whitespace-nowrap ${
                  statusFilter === 'unworked'
                    ? 'border-[#8B5CF6] bg-[#6D28D9] text-[#FFFFFF]'
                    : 'border-[rgba(167,139,250,0.18)] bg-[#121024] text-[#CBD5E1]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="inline-block h-[7px] w-[7px] rounded-full bg-[#EF4444]"
                />
                Çalışmayan ({muscleFilterCounters.unworkedTotal})
              </button>
            </div>

            <AnatomyMapSvg
              muscles={muscleSufficiency.muscles}
              sourceMode={sourceMode}
              selectedMuscleId={selectedMuscleId}
              selectedSubKey={selectedSubKey}
              catalog={catalog}
              onSelectMuscle={handleSelectMuscle}
            />
          </section>

          <div className="flex flex-col gap-3">
            {displayedMuscles.map((m) => {
              const def = MUSCLE_DIAGRAM_DEFS[m.id];
              const compMap = computeMuscleCompartmentMap(m, sourceMode, catalog);
              const pct = Math.min(
                100,
                Math.round((m.effectiveTotal / Math.max(1, m.optimalMax)) * 100)
              );
              const lineageOpen = Boolean(lineageOpenMap[m.id]);

              return (
                <article
                  key={m.id}
                  data-testid={`muscle-card-${m.id}`}
                  className="rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] px-4 py-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="inline-block h-[7px] w-[7px] shrink-0 rounded-full"
                        style={{ backgroundColor: getMuscleDotColor(m.status) }}
                      />
                      <h3 className="m-0 min-w-0 truncate whitespace-nowrap text-[14px] font-semibold text-[#F8FAFC]">
                        {m.name}
                      </h3>
                    </div>
                    <span className="shrink-0 text-[12px] font-medium text-[#CBD5E1]">
                      {m.effectiveTotal.toFixed(1)} / {m.optimalMin}-{m.optimalMax} Set
                    </span>
                  </div>

                  <div className="mt-2 h-[6px] w-full overflow-hidden rounded-full bg-[#121024]">
                    <div
                      className="h-full rounded-full bg-[#8B5CF6]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="mt-2.5 flex flex-col">
                    {def.columns.map((col, idx) => {
                      const cData = compMap ? compMap[col.key] : null;
                      const st = evaluateCompartmentState(cData, sourceMode);
                      const dotColor = st.isWorked
                        ? '#10B981'
                        : st.isPartial || st.isPlanned
                          ? '#F59E0B'
                          : '#EF4444';
                      const earned = cData ? cData.earnedSets : 0;
                      const statusText = st.isWorked
                        ? 'Çalıştı'
                        : st.isPartial
                          ? 'Az Set'
                          : st.isPlanned
                            ? 'Planda'
                            : 'Boşta';

                      return (
                        <div
                          key={col.key}
                          data-submuscle-row={`${m.id}:${col.key}`}
                          className="flex items-center justify-between gap-3 border-t border-[rgba(255,255,255,0.06)] py-2 text-[12px]"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <span
                              aria-hidden="true"
                              className="inline-block h-[6px] w-[6px] shrink-0 rounded-full"
                              style={{ backgroundColor: dotColor }}
                            />
                            <span className="truncate text-[#F8FAFC]">
                              {idx + 1}. {col.label}
                            </span>
                          </div>
                          <span className="shrink-0 text-[#CBD5E1]">
                            {earned.toFixed(1)} Set · {statusText}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="mt-1 flex items-center justify-between border-t border-[rgba(255,255,255,0.06)] pt-2">
                    <span className="text-[11px] text-[#94A3B8]">
                      {m.contributions.length} katkı kaydı
                    </span>
                    <button
                      type="button"
                      aria-expanded={lineageOpen}
                      aria-label={`Hangi Seans & Hareketten Geldi? ${m.name}`}
                      onClick={() =>
                        setLineageOpenMap((prev) => ({
                          ...prev,
                          [m.id]: !prev[m.id],
                        }))
                      }
                      className="border-0 bg-transparent p-0 text-[12px] font-medium text-[#CBD5E1] hover:text-[#F8FAFC]"
                    >
                      {lineageOpen
                        ? 'Hangi Seans & Hareketten Geldi? Gizle'
                        : 'Hangi Seans & Hareketten Geldi? Göster'}
                    </button>
                  </div>

                  {lineageOpen ? (
                    <div
                      data-testid={`lineage-list-${m.id}`}
                      className="mt-2 flex flex-col border-t border-[rgba(255,255,255,0.06)] pt-1"
                    >
                      {m.contributions.length === 0 ? (
                        <div className="py-1.5 text-[12px] text-[#94A3B8]">
                          Bu hafta katkı kaydı yok.
                        </div>
                      ) : (
                        m.contributions.map((c, idx) => (
                          <div
                            key={`${c.exercise}_${idx}`}
                            className="flex items-center justify-between gap-3 border-t border-[rgba(255,255,255,0.06)] py-1.5 text-[12px] first:border-t-0"
                          >
                            <span className="min-w-0 truncate text-[#CBD5E1]">
                              {stripHistoryEmojis(c.exercise)} · {c.role}
                            </span>
                            <span className="shrink-0 text-[#F8FAFC]">
                              {c.earnedSets.toFixed(1)} Set
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>

          <section className="rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] px-4 py-3.5">
            <div className="flex items-center justify-between gap-2 pb-2.5">
              <div className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="inline-block h-[7px] w-[7px] shrink-0 rounded-full bg-[#8B5CF6]"
                />
                <h2 className="m-0 whitespace-nowrap text-[14px] font-semibold text-[#F8FAFC]">
                  Haftalık Puanlar
                </h2>
              </div>
              <button
                type="button"
                aria-expanded={cardiacDetailsOpen}
                onClick={() => setCardiacDetailsOpen((prev) => !prev)}
                className="border-0 bg-transparent p-0 text-[12px] font-medium text-[#CBD5E1] hover:text-[#F8FAFC]"
              >
                Kardiyak Efor {cardiacDetailsOpen ? 'Gizle' : 'Göster'}
              </button>
            </div>

            <div className="grid grid-cols-2 border-t border-[rgba(255,255,255,0.06)] pt-3 text-center">
              <div>
                <div className="text-[11px] text-[#94A3B8]">Fitness Puanı</div>
                <div className="mt-0.5 text-[18px] font-semibold text-[#F8FAFC]">
                  {weeklyScores.fitness.totalScore}/100
                </div>
              </div>
              <div className="border-l border-[rgba(255,255,255,0.06)]">
                <div className="text-[11px] text-[#94A3B8]">Kardiyo Puanı</div>
                <div className="mt-0.5 text-[18px] font-semibold text-[#F8FAFC]">
                  {weeklyScores.cardio.totalScore}/100
                </div>
              </div>
            </div>

            {cardiacDetailsOpen ? (
              <div
                data-testid="cardiac-effort-details"
                className="mt-3 flex flex-col border-t border-[rgba(255,255,255,0.06)] pt-2 text-[12px]"
              >
                <div className="flex items-center justify-between py-1.5">
                  <span className="text-[#94A3B8]">Haftalık Adım</span>
                  <span className="text-[#F8FAFC]">
                    {weeklyScores.cardio.weeklyStepsTotal.toLocaleString('tr-TR')}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-[rgba(255,255,255,0.06)] py-1.5">
                  <span className="text-[#94A3B8]">Ham Kardiyo Süresi</span>
                  <span className="text-[#F8FAFC]">
                    {weeklyScores.cardio.totalRawCardioMin} dk
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-[rgba(255,255,255,0.06)] py-1.5">
                  <span className="text-[#94A3B8]">Eşdeğer Efor</span>
                  <span className="text-[#F8FAFC]">
                    {weeklyScores.cardio.totalEqCardioMin} /{' '}
                    {weeklyScores.cardio.targetEqCardioMin} dk
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-[rgba(255,255,255,0.06)] py-1.5">
                  <span className="text-[#94A3B8]">Aktif Kardiyo Günü</span>
                  <span className="text-[#F8FAFC]">
                    {weeklyScores.cardio.activeCardioDaysCount} gün
                  </span>
                </div>
              </div>
            ) : null}
          </section>

          <section
            data-testid="region-distribution-section"
            className="rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] px-4 py-3.5"
          >
            <div className="flex items-center justify-between gap-2 pb-2.5">
              <div className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="inline-block h-[7px] w-[7px] shrink-0 rounded-full bg-[#8B5CF6]"
                />
                <h2 className="m-0 whitespace-nowrap text-[14px] font-semibold text-[#F8FAFC]">
                  Bölgesel Yük Dağılımı
                </h2>
              </div>

              <div className="flex gap-1">
                {PERIOD_OPTIONS.map((opt) => (
                  <button
                    key={opt.days}
                    type="button"
                    onClick={() => setPeriodDays(opt.days)}
                    className={`inline-flex h-[26px] items-center rounded-md border px-2 text-[11px] font-medium whitespace-nowrap ${
                      periodDays === opt.days
                        ? 'border-[#8B5CF6] bg-[#6D28D9] text-[#FFFFFF]'
                        : 'border-[rgba(167,139,250,0.18)] bg-[#121024] text-[#CBD5E1]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 border-t border-[rgba(255,255,255,0.06)] py-2.5 text-center">
              <div>
                <div className="text-[11px] text-[#94A3B8]">Hacim</div>
                <div className="text-[13px] font-semibold text-[#F8FAFC]">
                  {tonnageSummary.totalVolumeKg.toLocaleString('tr-TR')} kg
                </div>
              </div>
              <div className="border-x border-[rgba(255,255,255,0.06)]">
                <div className="text-[11px] text-[#94A3B8]">Seans</div>
                <div className="text-[13px] font-semibold text-[#F8FAFC]">
                  {tonnageSummary.sessionsCount}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#94A3B8]">Çekiş / İtiş</div>
                <div className="text-[13px] font-semibold text-[#F8FAFC]">
                  {tonnageSummary.pushPullRatio}
                </div>
              </div>
            </div>

            <div className="flex flex-col">
              {tonnageSummary.pillars.map((pillar) => (
                <div
                  key={pillar.key}
                  className="border-t border-[rgba(255,255,255,0.06)] py-2"
                >
                  <div className="mb-1 flex items-center justify-between text-[12px]">
                    <span className="text-[#F8FAFC]">{pillar.label}</span>
                    <span className="text-[#CBD5E1]">
                      {pillar.volumeKg.toLocaleString('tr-TR')} kg · %{pillar.pct}
                    </span>
                  </div>
                  <div className="h-[6px] w-full overflow-hidden rounded-full bg-[#121024]">
                    <div
                      data-pillar-bar={pillar.key}
                      className="h-full rounded-full"
                      style={{
                        width: `${pillar.barWidthPct}%`,
                        backgroundColor: '#8B5CF6',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {tonnageSummary.prs.length > 0 ? (
              <div className="mt-2 border-t border-[rgba(255,255,255,0.06)] pt-2">
                <div className="mb-1 text-[11px] font-medium text-[#94A3B8]">
                  Kişisel Rekorlar
                </div>
                {tonnageSummary.prs.map((pr) => (
                  <div
                    key={pr.name}
                    className="flex items-center justify-between gap-3 border-t border-[rgba(255,255,255,0.06)] py-1.5 text-[12px] first:border-t-0"
                  >
                    <span className="min-w-0 truncate text-[#F8FAFC]">
                      {stripHistoryEmojis(pr.name)}
                    </span>
                    <span className="shrink-0 text-[#CBD5E1]">
                      {pr.weight} kg ·{' '}
                      {formatHistoryDateShortTR(pr.isoDate || pr.date)}
                    </span>
                  </div>
                ))}
              </div>
            ) : null}
          </section>

          <section
            data-testid="fatigue-section"
            className="rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] px-4 py-3.5"
          >
            <div className="flex items-center justify-between gap-2 pb-2.5">
              <div className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="inline-block h-[7px] w-[7px] shrink-0 rounded-full bg-[#8B5CF6]"
                />
                <h2 className="m-0 whitespace-nowrap text-[14px] font-semibold text-[#F8FAFC]">
                  Set Dayanıklılığı
                </h2>
              </div>
              <span className="text-[12px] text-[#CBD5E1]">
                Ort. %{fatigueResult.avgRetention}
              </span>
            </div>

            {fatigueResult.items.length === 0 ? (
              <div className="border-t border-[rgba(255,255,255,0.06)] pt-2.5 text-[12px] text-[#94A3B8]">
                Çoklu set kaydı bulunmuyor.
              </div>
            ) : (
              <div className="flex flex-col">
                {fatigueResult.items.slice(0, 6).map((item) => (
                  <div
                    key={item.key}
                    className="border-t border-[rgba(255,255,255,0.06)] py-2.5 text-[12px]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          aria-hidden="true"
                          className="inline-block h-[7px] w-[7px] shrink-0 rounded-full"
                          style={{
                            backgroundColor: getFatigueDotColor(item.category),
                          }}
                        />
                        <span className="truncate font-medium text-[#F8FAFC]">
                          {stripHistoryEmojis(item.name)}
                        </span>
                      </div>
                      <span className="shrink-0 text-[#CBD5E1]">
                        {stripHistoryEmojis(item.badgeText)}
                      </span>
                    </div>
                    <div className="mt-1 text-[#CBD5E1]">
                      {renderSafeRichText(item.setChainText)}
                    </div>
                    <div className="mt-1 text-[#94A3B8]">
                      {renderSafeRichText(item.reasonText)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section
            data-testid="progression-section"
            className="rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] px-4 py-3.5"
          >
            <div className="flex items-center justify-between gap-2 pb-2.5">
              <div className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="inline-block h-[7px] w-[7px] shrink-0 rounded-full bg-[#8B5CF6]"
                />
                <h2 className="m-0 whitespace-nowrap text-[14px] font-semibold text-[#F8FAFC]">
                  Güç Gelişimi
                </h2>
              </div>
              <span className="text-[12px] text-[#CBD5E1]">
                {progressionResult.progressedCount} Artış
              </span>
            </div>

            {progressionResult.items.length === 0 ? (
              <div className="border-t border-[rgba(255,255,255,0.06)] pt-2.5 text-[12px] text-[#94A3B8]">
                Gelişim kaydı bulunmuyor.
              </div>
            ) : (
              <div className="flex flex-col">
                {progressionResult.items.slice(0, 6).map((item) => (
                  <div
                    key={item.key}
                    className="border-t border-[rgba(255,255,255,0.06)] py-2.5 text-[12px]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          aria-hidden="true"
                          className="inline-block h-[7px] w-[7px] shrink-0 rounded-full"
                          style={{
                            backgroundColor: getProgressionDotColor(item.status),
                          }}
                        />
                        <span className="truncate font-medium text-[#F8FAFC]">
                          {stripHistoryEmojis(item.name)}
                        </span>
                      </div>
                      <span className="shrink-0 text-[#CBD5E1]">
                        {stripHistoryEmojis(item.badgeText)}
                      </span>
                    </div>
                    <div className="mt-1 text-[#CBD5E1]">
                      {stripHistoryEmojis(item.changeHeadline)}
                    </div>
                    <div className="mt-1 text-[#94A3B8]">
                      {renderSafeRichText(item.coachNote)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section
            data-testid="body-metrics-section"
            className="rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] px-4 py-3.5"
          >
            <div className="flex items-center justify-between gap-2 pb-2.5">
              <div className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="inline-block h-[7px] w-[7px] shrink-0 rounded-full bg-[#8B5CF6]"
                />
                <h2 className="m-0 whitespace-nowrap text-[14px] font-semibold text-[#F8FAFC]">
                  Tartı ve Ölçü
                </h2>
              </div>

              <button
                type="button"
                disabled={isShadowMode || !appUid}
                onClick={handleOpenMetricModal}
                className="inline-flex h-[30px] items-center justify-center rounded-lg bg-[#6D28D9] px-3 text-[12px] font-semibold whitespace-nowrap text-[#FFFFFF] disabled:cursor-not-allowed disabled:opacity-45"
              >
                + Kayıt Ekle
              </button>
            </div>

            <div className="grid grid-cols-3 border-t border-[rgba(255,255,255,0.06)] py-3 text-center">
              <div>
                <div className="text-[11px] text-[#94A3B8]">Son Kilo</div>
                <div className="mt-0.5 text-[14px] font-semibold text-[#F8FAFC]">
                  {bodyKpis.latestWeight !== null ? `${bodyKpis.latestWeight} kg` : '-'}
                </div>
              </div>
              <div className="border-x border-[rgba(255,255,255,0.06)]">
                <div className="text-[11px] text-[#94A3B8]">Yağ Oranı</div>
                <div className="mt-0.5 text-[14px] font-semibold text-[#F8FAFC]">
                  {bodyKpis.latestBodyFat !== null ? `%${bodyKpis.latestBodyFat}` : '-'}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#94A3B8]">Bel</div>
                <div className="mt-0.5 text-[14px] font-semibold text-[#F8FAFC]">
                  {bodyKpis.latestWaist !== null ? `${bodyKpis.latestWaist} cm` : '-'}
                </div>
              </div>
            </div>

            {isShadowMode ? (
              <div
                role="status"
                className="border-t border-[rgba(255,255,255,0.06)] pt-2 text-[12px] text-[#CBD5E1]"
              >
                Salt-Okunur Doğrulama Modu aktif — bulut kaydı kapalı.
              </div>
            ) : null}

            {bodyKpis.unifiedLogs.length > 0 ? (
              <div className="mt-1 flex flex-col">
                {bodyKpis.unifiedLogs.slice(0, 5).map((entry) => (
                  <div
                    key={`${entry.date}_${entry.id}`}
                    className="flex items-center justify-between gap-3 border-t border-[rgba(255,255,255,0.06)] py-2 text-[12px]"
                  >
                    <span className="text-[#CBD5E1]">
                      {formatHistoryDateShortTR(entry.date)}
                    </span>
                    <span className="text-[#F8FAFC]">
                      {[
                        entry.weight != null ? `${entry.weight} kg` : null,
                        entry.waist != null ? `Bel ${entry.waist} cm` : null,
                        entry.arms != null ? `Kol ${entry.arms} cm` : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </div>
                ))}
              </div>
            ) : null}
          </section>
        </>
      )}

      {modalNode}
    </div>
  );
}
