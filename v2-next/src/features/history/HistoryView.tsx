'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { InfoModal } from '@/components/shell/InfoModal';
import { metricsRepository } from '@/data/analytics/metrics-repository';
import { historyRepository } from '@/data/history/history-repository';
import { getUserActiveBodyweightKg } from '@/domain/analytics/analytics-engine';
import { getBaseExercises } from '@/domain/catalog/catalog';
import {
  getExerciseMetricMode,
  isExerciseCardioMinutes,
  normSearchText,
} from '@/domain/catalog/unit-classifier';
import {
  buildHistoryCardSummary,
  calculateStreakForLogs,
  computeWorkoutLogStats,
  exportWorkoutLogsCsv,
  getCanonicalHistoryLocation,
  recalculateWorkoutLogMetrics,
  stripHistoryEmojis,
  type WorkoutExerciseRecord,
  type WorkoutLogRecord,
  type WorkoutSetRecord,
} from '@/domain/history/history-engine';
import { useOptionalAuth } from '@/features/auth/AuthContext';

export interface HistoryViewProps {
  historyRepo?: Pick<
    typeof historyRepository,
    'listWorkoutLogs' | 'editWorkoutLog' | 'deleteWorkoutLog'
  >;
  metricsRepo?: Pick<typeof metricsRepository, 'listScaleLogs'>;
  nowMs?: number;
}

interface EditDraft {
  locationName: string;
  notes: string;
  exercises: WorkoutExerciseRecord[];
}

function getSetCompletedFlag(set: WorkoutSetRecord): boolean {
  return set.completed !== false;
}

function getCardioMinutesFromSet(set: WorkoutSetRecord): number {
  const r = Number(set.reps) || 0;
  if (r > 0) return r;
  return Number(set.durationMin) || 0;
}

function createEditDraft(log: WorkoutLogRecord): EditDraft {
  const loc = getCanonicalHistoryLocation(log);
  const exercises: WorkoutExerciseRecord[] = (log.exercises ?? []).map((ex) => {
    const setsArr: WorkoutSetRecord[] = Array.isArray(ex.sets)
      ? ex.sets.map((st, idx) => ({
          ...st,
          setNo: st.setNo ?? idx + 1,
          weight: Number(st.weight) || 0,
          reps:
            Number(st.reps) > 0
              ? Number(st.reps)
              : Number(st.durationMin) > 0
                ? Number(st.durationMin)
                : Number(st.durationSec) > 0
                  ? Number(st.durationSec)
                  : 0,
          completed: st.completed !== false,
        }))
      : [
          {
            setNo: 1,
            weight: Number(ex.maxWeight ?? ex.weight) || 0,
            reps: Number(ex.maxReps ?? ex.reps) || 0,
            completed: true,
          },
        ];
    return {
      ...ex,
      sets: setsArr,
    };
  });

  return {
    locationName: loc.label,
    notes: stripHistoryEmojis(log.notes),
    exercises,
  };
}

export function HistoryView({
  historyRepo = historyRepository,
  metricsRepo = metricsRepository,
  nowMs,
}: HistoryViewProps): React.ReactElement {
  const auth = useOptionalAuth();
  const isAuthLoading = auth?.status === 'loading';
  const isAuthenticated = auth?.status === 'authenticated' && Boolean(auth.user);
  const appUid = isAuthenticated ? (auth?.user?.appUid ?? '') : '';
  const isShadowMode = auth?.isShadowMode ?? true;

  const catalog = useMemo(() => getBaseExercises(), []);
  const effectiveNowMs = nowMs ?? Date.now();

  const [logs, setLogs] = useState<WorkoutLogRecord[]>([]);
  const [bodyweightKg, setBodyweightKg] = useState<number>(75);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [locationFilter, setLocationFilter] = useState<string>('all');

  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, EditDraft>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [savingId, setSavingId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setEditingId(null);
    setConfirmDeleteId(null);
    setStatusMessage(null);
    setErrorMessage(null);

    if (isAuthLoading) {
      setLoading(true);
      return () => {
        active = false;
      };
    }

    if (!appUid) {
      setLogs([]);
      setBodyweightKg(75);
      setLoading(false);
      return () => {
        active = false;
      };
    }

    setLoading(true);
    void Promise.all([
      historyRepo.listWorkoutLogs(appUid),
      metricsRepo.listScaleLogs(appUid).catch(() => []),
    ])
      .then(([loadedLogs, loadedScale]) => {
        if (!active) return;
        setLogs(loadedLogs);
        setBodyweightKg(getUserActiveBodyweightKg(loadedScale));
      })
      .catch(() => {
        if (!active) return;
        setLogs([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [appUid, historyRepo, isAuthLoading, metricsRepo]);

  const locationOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const log of logs) {
      const loc = getCanonicalHistoryLocation(log);
      if (!map.has(loc.key)) {
        map.set(loc.key, loc.label);
      }
    }
    return Array.from(map.entries()).map(([key, label]) => ({ key, label }));
  }, [logs]);

  const filteredLogs = useMemo(() => {
    const q = normSearchText(searchQuery);
    return logs.filter((log) => {
      const loc = getCanonicalHistoryLocation(log);
      if (locationFilter !== 'all' && loc.key !== locationFilter) {
        return false;
      }
      if (!q) return true;
      const titleMatch = normSearchText(log.program || log.title).includes(q);
      const exMatch = (log.exercises ?? []).some((ex) =>
        normSearchText(ex.name).includes(q)
      );
      return titleMatch || exMatch;
    });
  }, [logs, locationFilter, searchQuery]);

  const kpiSummary = useMemo(() => {
    const totalVol = filteredLogs.reduce(
      (sum, log) => sum + (Number(log.totalVolumeKg) || 0),
      0
    );
    const streak = calculateStreakForLogs(logs, effectiveNowMs);
    return {
      count: filteredLogs.length,
      totalVolumeKg: Math.round(totalVol),
      streakDays: streak,
    };
  }, [filteredLogs, logs, effectiveNowMs]);

  const toggleExpand = useCallback((logId: string) => {
    setExpandedIds((prev) => ({ ...prev, [logId]: !prev[logId] }));
    setConfirmDeleteId((curr) => (curr === logId ? null : curr));
    setEditingId((curr) => (curr === logId ? null : curr));
  }, []);

  const startEditing = useCallback((log: WorkoutLogRecord) => {
    setDrafts((prev) => ({ ...prev, [log.id]: createEditDraft(log) }));
    setEditingId(log.id);
    setConfirmDeleteId(null);
    setStatusMessage(null);
    setErrorMessage(null);
  }, []);

  const updateDraft = useCallback(
    (logId: string, updater: (prev: EditDraft) => EditDraft) => {
      setDrafts((prev) => {
        const curr = prev[logId];
        if (!curr) return prev;
        return { ...prev, [logId]: updater(curr) };
      });
    },
    []
  );

  const handleSaveEdit = useCallback(
    async (log: WorkoutLogRecord) => {
      if (!appUid || isShadowMode) return;
      const draft = drafts[log.id];
      if (!draft) return;

      setSavingId(log.id);
      setErrorMessage(null);
      setStatusMessage(null);
      try {
        const stats = computeWorkoutLogStats(
          { exercises: draft.exercises },
          bodyweightKg,
          catalog
        );
        const locTrimmed = draft.locationName.trim() || 'Spor Salonu';
        const locCanon = getCanonicalHistoryLocation({
          locationName: locTrimmed,
          locationType: log.locationType,
        });
        const candidate: WorkoutLogRecord = {
          ...log,
          locationName: locCanon.label,
          locationType:
            locCanon.key === 'ev'
              ? 'ev'
              : locCanon.key === 'acik hava'
                ? 'acik_hava'
                : 'salon',
          notes: stripHistoryEmojis(draft.notes),
          exercises: stats.exercises,
          totalVolumeKg: stats.totalVolumeKg,
          totalSetsCompleted: stats.totalSetsCompleted,
          totalRepsCompleted: stats.totalRepsCompleted,
          totalIsometricSecsCompleted: stats.totalIsometricSecsCompleted,
          muscleGroups: stats.muscleGroups,
        };
        const recalculated = recalculateWorkoutLogMetrics(
          candidate,
          bodyweightKg,
          catalog
        );

        const nextLogs = await historyRepo.editWorkoutLog(appUid, log.id, {
          locationName: recalculated.log.locationName,
          locationType: recalculated.log.locationType,
          notes: recalculated.log.notes,
          exercises: recalculated.log.exercises,
          totalVolumeKg: recalculated.log.totalVolumeKg,
          totalSetsCompleted: recalculated.log.totalSetsCompleted,
          totalRepsCompleted: recalculated.log.totalRepsCompleted,
          totalIsometricSecsCompleted:
            recalculated.log.totalIsometricSecsCompleted,
          muscleGroups: recalculated.log.muscleGroups,
        });
        setLogs(nextLogs);
        setEditingId(null);
        setStatusMessage('Antrenman kaydı güncellendi.');
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : 'Kayıt güncellenemedi.'
        );
      } finally {
        setSavingId(null);
      }
    },
    [appUid, bodyweightKg, catalog, drafts, historyRepo, isShadowMode]
  );

  const handleDeleteLog = useCallback(
    async (logId: string) => {
      if (!appUid || isShadowMode) return;
      setSavingId(logId);
      setErrorMessage(null);
      setStatusMessage(null);
      try {
        const nextLogs = await historyRepo.deleteWorkoutLog(appUid, logId);
        setLogs(nextLogs);
        setConfirmDeleteId(null);
        setEditingId(null);
        setStatusMessage('Antrenman kaydı silindi.');
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : 'Kayıt silinemedi.'
        );
      } finally {
        setSavingId(null);
      }
    },
    [appUid, historyRepo, isShadowMode]
  );

  const handleExportCsv = useCallback(() => {
    if (filteredLogs.length === 0 || typeof document === 'undefined') return;
    const csv = exportWorkoutLogsCsv(filteredLogs);
    if (typeof URL.createObjectURL !== 'function') return;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'celik_kodu_gecmis.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [filteredLogs]);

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
              Antrenman Geçmişi
            </h1>
            <InfoModal title="Antrenman Geçmişi" label="Geçmiş bilgisi">
              <p className="m-0 text-[13px] leading-relaxed text-[#CBD5E1]">
                Tamamlanan antrenmanlar burada kronolojik listelenir. Her
                oturumda setleri düzenleyebilir, mekanlara göre filtreleyebilir
                ve CSV olarak dışa aktarabilirsiniz.
              </p>
            </InfoModal>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredLogs.length === 0}
            className="inline-flex h-[32px] shrink-0 items-center justify-center rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#121024] px-3 text-[12px] font-medium whitespace-nowrap text-[#F8FAFC] transition-colors hover:border-[rgba(167,139,250,0.38)] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6]"
          >
            CSV İndir
          </button>
        </div>

        <div className="grid grid-cols-3 border-t border-[rgba(255,255,255,0.06)] pt-3 text-center">
          <div>
            <div className="text-[11px] text-[#94A3B8]">Seans</div>
            <div className="mt-0.5 text-[15px] font-semibold text-[#F8FAFC]">
              {kpiSummary.count}
            </div>
          </div>
          <div className="border-x border-[rgba(255,255,255,0.06)]">
            <div className="text-[11px] text-[#94A3B8]">Toplam Tonaj</div>
            <div className="mt-0.5 text-[15px] font-semibold text-[#F8FAFC]">
              {kpiSummary.totalVolumeKg.toLocaleString('tr-TR')} kg
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#94A3B8]">Seri</div>
            <div className="mt-0.5 text-[15px] font-semibold text-[#F8FAFC]">
              {kpiSummary.streakDays} gün
            </div>
          </div>
        </div>

        <div className="mt-3 border-t border-[rgba(255,255,255,0.06)] pt-3">
          <input
            type="search"
            aria-label="Geçmişte ara"
            placeholder="Program veya hareket ara..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-[36px] w-full rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#121024] px-3 text-[13px] text-[#F8FAFC] placeholder:text-[#94A3B8] focus:border-[#8B5CF6] focus:outline-none"
          />

          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setLocationFilter('all')}
              className={`inline-flex h-[30px] items-center rounded-md border px-2.5 text-[12px] font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6] ${
                locationFilter === 'all'
                  ? 'border-[#8B5CF6] bg-[#6D28D9] text-[#FFFFFF]'
                  : 'border-[rgba(167,139,250,0.18)] bg-[#121024] text-[#CBD5E1] hover:text-[#F8FAFC]'
              }`}
            >
              Tümü
            </button>
            {locationOptions.map((loc) => {
              const active = locationFilter === loc.key;
              return (
                <button
                  key={loc.key}
                  type="button"
                  onClick={() => setLocationFilter(loc.key)}
                  className={`inline-flex h-[30px] items-center rounded-md border px-2.5 text-[12px] font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6] ${
                    active
                      ? 'border-[#8B5CF6] bg-[#6D28D9] text-[#FFFFFF]'
                      : 'border-[rgba(167,139,250,0.18)] bg-[#121024] text-[#CBD5E1] hover:text-[#F8FAFC]'
                  }`}
                >
                  {loc.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {statusMessage ? (
        <div
          role="status"
          className="rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] px-4 py-2.5 text-[12px] text-[#CBD5E1]"
        >
          {statusMessage}
        </div>
      ) : null}

      {errorMessage ? (
        <div
          role="alert"
          className="rounded-xl border border-[rgba(239,68,68,0.35)] bg-[#181530] px-4 py-2.5 text-[12px] text-[#FCA5A5]"
        >
          {errorMessage}
        </div>
      ) : null}

      {loading ? (
        <section className="rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] px-4 py-4">
          <div className="text-[13px] text-[#CBD5E1]">Kayıtlar yükleniyor...</div>
        </section>
      ) : filteredLogs.length === 0 ? (
        <section className="rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] px-4 py-4">
          <div className="text-[13px] text-[#CBD5E1]">
            Gösterilecek antrenman kaydı bulunamadı.
          </div>
        </section>
      ) : (
        <div className="flex flex-col gap-3">
          {filteredLogs.map((log) => {
            const summary = buildHistoryCardSummary(log, bodyweightKg, catalog);
            const isExpanded = Boolean(expandedIds[log.id]);
            const isEditing = editingId === log.id;
            const draft = drafts[log.id];
            const statsLine = summary.isCardio
              ? summary.statsInlineText.includes('kg')
                ? summary.statsInlineText
                : `${summary.statsInlineText} · 0 kg`
              : summary.statsInlineText;

            return (
              <article
                key={log.id}
                data-testid={`history-card-${log.id}`}
                className="overflow-hidden rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530]"
              >
                <div className="flex items-start justify-between gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="inline-block h-[7px] w-[7px] shrink-0 rounded-full"
                        style={{
                          backgroundColor: summary.isCardio ? '#34D399' : '#8B5CF6',
                        }}
                      />
                      <h2 className="m-0 min-w-0 truncate whitespace-nowrap text-[14px] font-semibold text-[#F8FAFC]">
                        {summary.title}
                      </h2>
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[12px] text-[#94A3B8]">
                      <span>{summary.displayDate}</span>
                      <span aria-hidden="true">·</span>
                      <span>{summary.locationLabel}</span>
                    </div>

                    <div className="mt-1 text-[12px] font-medium text-[#CBD5E1]">
                      {statsLine}
                    </div>

                    {summary.cleanNote ? (
                      <p className="mt-1 mb-0 text-[12px] text-[#94A3B8]">
                        {summary.cleanNote}
                      </p>
                    ) : null}
                  </div>

                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => toggleExpand(log.id)}
                    className="inline-flex h-[32px] shrink-0 items-center justify-center rounded-md border-0 bg-transparent px-2 text-[12px] font-semibold whitespace-nowrap text-[#CBD5E1] transition-colors hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6]"
                  >
                    {isExpanded ? 'Gizle' : 'Göster'}
                  </button>
                </div>

                {isExpanded ? (
                  <div
                    data-testid={`history-drawer-${log.id}`}
                    className="border-t border-[rgba(255,255,255,0.06)] bg-[#121024] px-4 py-3"
                  >
                    {!isEditing ? (
                      <>
                        <div className="flex flex-col">
                          {(log.exercises ?? []).map((ex, exIdx) => {
                            const cleanName = stripHistoryEmojis(
                              ex.name || ex.id || 'Hareket'
                            );
                            const mode = getExerciseMetricMode(ex, catalog);
                            const isCardioEx =
                              mode === 'cardio_min' ||
                              isExerciseCardioMinutes(ex, catalog) ||
                              /^cond_/.test(String(ex.id || ex.exId || ''));
                            const setsArr = Array.isArray(ex.sets)
                              ? ex.sets.filter(getSetCompletedFlag)
                              : [];

                            let detailText = '';
                            if (isCardioEx) {
                              const totalMins =
                                setsArr.reduce(
                                  (sum, st) => sum + getCardioMinutesFromSet(st),
                                  0
                                ) ||
                                Number(ex.durationMinutes || ex.minutes) ||
                                0;
                              detailText = `${totalMins} dk · 0 kg`;
                            } else if (setsArr.length > 0) {
                              detailText = setsArr
                                .map((st) => {
                                  const w = Number(st.weight) || 0;
                                  const r = Number(st.reps) || 0;
                                  const unit = mode === 'time_sec' ? 'sn' : 'tk';
                                  return w > 0 ? `${w} kg × ${r} ${unit}` : `${r} ${unit}`;
                                })
                                .join(' · ');
                            } else {
                              detailText = `${Number(ex.completedSetsCount || 0)} Set`;
                            }

                            return (
                              <div
                                key={`${ex.id || cleanName}_${exIdx}`}
                                className={`flex flex-col gap-1 py-2 ${
                                  exIdx > 0
                                    ? 'border-t border-[rgba(255,255,255,0.06)]'
                                    : ''
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="min-w-0 truncate text-[13px] font-medium text-[#F8FAFC]">
                                    {cleanName}
                                  </span>
                                  <span className="shrink-0 text-[11px] text-[#94A3B8]">
                                    {isCardioEx
                                      ? 'dk'
                                      : mode === 'time_sec'
                                        ? 'sn'
                                        : 'tekrar'}
                                  </span>
                                </div>
                                <div className="text-[12px] text-[#CBD5E1]">
                                  {detailText}
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {isShadowMode ? (
                          <div className="mt-2 border-t border-[rgba(255,255,255,0.06)] pt-2 text-[12px] text-[#CBD5E1]">
                            Salt-Okunur Doğrulama Modu aktif — bulut kaydı kapalı.
                          </div>
                        ) : null}

                        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[rgba(255,255,255,0.06)] pt-3">
                          <button
                            type="button"
                            onClick={() => startEditing(log)}
                            className="inline-flex h-[34px] items-center justify-center rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#181530] px-3 text-[12px] font-medium text-[#F8FAFC] transition-colors hover:border-[rgba(167,139,250,0.38)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6]"
                          >
                            Düzenle
                          </button>

                          {confirmDeleteId === log.id ? (
                            <>
                              <button
                                type="button"
                                disabled={isShadowMode || savingId === log.id}
                                onClick={() => void handleDeleteLog(log.id)}
                                className="inline-flex h-[34px] items-center justify-center rounded-lg bg-[#B91C1C] px-3 text-[12px] font-semibold text-[#FFFFFF] disabled:cursor-not-allowed disabled:opacity-45"
                              >
                                Onayla
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="inline-flex h-[34px] items-center justify-center rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#181530] px-3 text-[12px] font-medium text-[#CBD5E1]"
                              >
                                İptal
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              disabled={isShadowMode || savingId === log.id}
                              onClick={() => setConfirmDeleteId(log.id)}
                              className="inline-flex h-[34px] items-center justify-center rounded-lg border border-[rgba(239,68,68,0.35)] bg-transparent px-3 text-[12px] font-medium text-[#FCA5A5] disabled:cursor-not-allowed disabled:opacity-45"
                            >
                              Sil
                            </button>
                          )}
                        </div>
                      </>
                    ) : draft ? (
                      <div className="flex flex-col gap-3">
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label
                              htmlFor={`loc-${log.id}`}
                              className="mb-1 block text-[11px] text-[#94A3B8]"
                            >
                              Mekan
                            </label>
                            <input
                              id={`loc-${log.id}`}
                              type="text"
                              value={draft.locationName}
                              onChange={(e) =>
                                updateDraft(log.id, (prev) => ({
                                  ...prev,
                                  locationName: e.target.value,
                                }))
                              }
                              className="h-[34px] w-full rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#181530] px-2.5 text-[12px] text-[#F8FAFC] focus:border-[#8B5CF6] focus:outline-none"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor={`notes-${log.id}`}
                              className="mb-1 block text-[11px] text-[#94A3B8]"
                            >
                              Notlar
                            </label>
                            <input
                              id={`notes-${log.id}`}
                              type="text"
                              value={draft.notes}
                              onChange={(e) =>
                                updateDraft(log.id, (prev) => ({
                                  ...prev,
                                  notes: e.target.value,
                                }))
                              }
                              className="h-[34px] w-full rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#181530] px-2.5 text-[12px] text-[#F8FAFC] focus:border-[#8B5CF6] focus:outline-none"
                            />
                          </div>
                        </div>

                        {draft.exercises.map((ex, exIdx) => {
                          const cleanExName = stripHistoryEmojis(
                            ex.name || ex.id || 'Hareket'
                          );
                          const mode = getExerciseMetricMode(ex, catalog);
                          const isCardioEx =
                            mode === 'cardio_min' ||
                            isExerciseCardioMinutes(ex, catalog);
                          const isTimeEx = mode === 'time_sec';
                          const setsArr = Array.isArray(ex.sets) ? ex.sets : [];

                          return (
                            <div
                              key={`${ex.id || cleanExName}_${exIdx}`}
                              className="border-t border-[rgba(255,255,255,0.06)] pt-2.5"
                            >
                              <div className="mb-2 flex items-center justify-between gap-2">
                                <span className="text-[13px] font-medium text-[#F8FAFC]">
                                  {cleanExName}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateDraft(log.id, (prev) => ({
                                      ...prev,
                                      exercises: prev.exercises.map((item, i) => {
                                        if (i !== exIdx) return item;
                                        const curSets = Array.isArray(item.sets)
                                          ? item.sets
                                          : [];
                                        const last = curSets[curSets.length - 1];
                                        return {
                                          ...item,
                                          sets: [
                                            ...curSets,
                                            {
                                              setNo: curSets.length + 1,
                                              weight: isCardioEx
                                                ? 0
                                                : Number(last?.weight) || 0,
                                              reps: Number(last?.reps) || 10,
                                              completed: true,
                                            },
                                          ],
                                        };
                                      }),
                                    }))
                                  }
                                  className="inline-flex h-[26px] items-center rounded-md border border-[rgba(167,139,250,0.18)] bg-[#181530] px-2 text-[11px] font-medium text-[#CBD5E1] hover:text-[#F8FAFC]"
                                >
                                  + Set Ekle
                                </button>
                              </div>

                              <div className="flex flex-col gap-1.5">
                                {setsArr.map((st, sIdx) => (
                                  <div
                                    key={sIdx}
                                    className="flex items-center gap-2 text-[12px]"
                                  >
                                    <span className="w-[44px] shrink-0 text-[#94A3B8]">
                                      {sIdx + 1}. Set
                                    </span>

                                    {!isCardioEx ? (
                                      <input
                                        type="number"
                                        min="0"
                                        step="0.5"
                                        aria-label={`${cleanExName} ${sIdx + 1}. Set Kilo`}
                                        value={Number(st.weight) || 0}
                                        onChange={(e) => {
                                          const val = Number.parseFloat(
                                            e.target.value
                                          );
                                          updateDraft(log.id, (prev) => ({
                                            ...prev,
                                            exercises: prev.exercises.map(
                                              (item, i) => {
                                                if (i !== exIdx) return item;
                                                const curSets = Array.isArray(
                                                  item.sets
                                                )
                                                  ? item.sets
                                                  : [];
                                                return {
                                                  ...item,
                                                  sets: curSets.map((s, si) =>
                                                    si === sIdx
                                                      ? {
                                                          ...s,
                                                          weight:
                                                            Number.isFinite(
                                                              val
                                                            ) && val >= 0
                                                              ? val
                                                              : 0,
                                                        }
                                                      : s
                                                  ),
                                                };
                                              }
                                            ),
                                          }));
                                        }}
                                        className="h-[32px] w-[72px] rounded-md border border-[rgba(167,139,250,0.18)] bg-[#181530] px-2 text-[12px] text-[#F8FAFC]"
                                      />
                                    ) : null}

                                    <input
                                      type="number"
                                      min="0"
                                      step="1"
                                      aria-label={`${cleanExName} ${sIdx + 1}. Set ${
                                        isCardioEx
                                          ? 'Dakika'
                                          : isTimeEx
                                            ? 'Süre'
                                            : 'Tekrar'
                                      }`}
                                      value={Number(st.reps) || 0}
                                      onChange={(e) => {
                                        const val = Number.parseInt(
                                          e.target.value,
                                          10
                                        );
                                        updateDraft(log.id, (prev) => ({
                                          ...prev,
                                          exercises: prev.exercises.map(
                                            (item, i) => {
                                              if (i !== exIdx) return item;
                                              const curSets = Array.isArray(
                                                item.sets
                                              )
                                                ? item.sets
                                                : [];
                                              return {
                                                ...item,
                                                sets: curSets.map((s, si) =>
                                                  si === sIdx
                                                    ? {
                                                        ...s,
                                                        reps:
                                                          Number.isFinite(val) &&
                                                          val >= 0
                                                            ? val
                                                            : 0,
                                                      }
                                                    : s
                                                ),
                                              };
                                            }
                                          ),
                                        }));
                                      }}
                                      className="h-[32px] w-[72px] rounded-md border border-[rgba(167,139,250,0.18)] bg-[#181530] px-2 text-[12px] text-[#F8FAFC]"
                                    />

                                    <span className="text-[11px] text-[#94A3B8]">
                                      {isCardioEx ? 'dk' : isTimeEx ? 'sn' : 'tk'}
                                    </span>

                                    <label className="ml-auto inline-flex items-center gap-1 text-[11px] text-[#CBD5E1]">
                                      <input
                                        type="checkbox"
                                        checked={st.completed !== false}
                                        onChange={(e) =>
                                          updateDraft(log.id, (prev) => ({
                                            ...prev,
                                            exercises: prev.exercises.map(
                                              (item, i) => {
                                                if (i !== exIdx) return item;
                                                const curSets = Array.isArray(
                                                  item.sets
                                                )
                                                  ? item.sets
                                                  : [];
                                                return {
                                                  ...item,
                                                  sets: curSets.map((s, si) =>
                                                    si === sIdx
                                                      ? {
                                                          ...s,
                                                          completed:
                                                            e.target.checked,
                                                        }
                                                      : s
                                                  ),
                                                };
                                              }
                                            ),
                                          }))
                                        }
                                      />
                                      Tamam
                                    </label>
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        })}

                        {isShadowMode ? (
                          <div
                            role="status"
                            className="border-t border-[rgba(255,255,255,0.06)] pt-2 text-[12px] text-[#CBD5E1]"
                          >
                            Salt-Okunur Doğrulama Modu aktif — bulut kaydı kapalı.
                          </div>
                        ) : null}

                        <div className="flex items-center gap-2 border-t border-[rgba(255,255,255,0.06)] pt-2.5">
                          <button
                            type="button"
                            disabled={isShadowMode || savingId === log.id}
                            onClick={() => void handleSaveEdit(log)}
                            className="inline-flex h-[36px] flex-1 items-center justify-center rounded-lg bg-[#6D28D9] px-4 text-[13px] font-semibold text-[#FFFFFF] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
                          >
                            {savingId === log.id ? 'Kaydediliyor...' : 'Kaydet'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="inline-flex h-[36px] items-center justify-center rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#181530] px-4 text-[13px] font-medium text-[#CBD5E1]"
                          >
                            Vazgeç
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
