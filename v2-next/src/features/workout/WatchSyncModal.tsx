'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { workoutRepository } from '@/data/workout/workout-repository';
import type { WatchActivityInput } from '@/domain/garmin/garmin-matcher';
import { toLocalYmdString, type WorkoutLogRecord } from '@/domain/history/history-engine';
import {
  buildWatchPushManifest,
  formatSecondsToHMS,
  type WorkoutExerciseItem,
} from '@/domain/workout/workout-engine';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => el.getClientRects().length > 0
  );
}

export interface WatchSyncModalProps {
  open: boolean;
  onClose: () => void;
  appUid: string;
  isAuthenticated: boolean;
  isShadowMode: boolean;
  tredictToken: string;
  intervalsToken: string;
  sessionTitle: string;
  exercises: readonly WorkoutExerciseItem[];
  historyLogs: readonly WorkoutLogRecord[];
  lastWeightsMap: Readonly<Record<string, number>>;
  workoutRepo: Pick<
    typeof workoutRepository,
    'pushWorkoutToWatch' | 'pullWatchActivities'
  >;
  getIdToken?: () => Promise<string | null>;
  onApplyWatchTelemetry?: (summaryText: string, activity: WatchActivityInput) => void;
  nowMs?: number;
}

export function WatchSyncModal({
  open,
  onClose,
  appUid,
  isAuthenticated,
  isShadowMode,
  tredictToken,
  intervalsToken,
  sessionTitle,
  exercises,
  historyLogs,
  lastWeightsMap,
  workoutRepo,
  getIdToken,
  onApplyWatchTelemetry,
  nowMs,
}: WatchSyncModalProps): React.ReactElement | null {
  const titleId = useId();
  const boxRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const [busyAction, setBusyAction] = useState<'push' | 'pull' | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pulledActivities, setPulledActivities] = useState<WatchActivityInput[]>([]);
  const [hasPulledOnce, setHasPulledOnce] = useState(false);

  const hasTredict = Boolean(tredictToken.trim());
  const hasIntervals = Boolean(intervalsToken.trim());
  const hasWatchToken = hasTredict || hasIntervals;
  const canSyncWatch = isAuthenticated && !isShadowMode && hasWatchToken && Boolean(appUid);
  const canPushWorkout = canSyncWatch && exercises.length > 0;

  useEffect(() => {
    if (!open) return;
    setStatusMessage(null);
    setErrorMessage(null);
  }, [open]);

  useEffect(() => {
    if (!open) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    if (boxRef.current) {
      boxRef.current.scrollTop = 0;
    }

    if (closeButtonRef.current) {
      closeButtonRef.current.focus();
    } else {
      boxRef.current?.focus();
    }

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        const openDialogs = document.querySelectorAll('[role="dialog"]');
        const topDialog = openDialogs[openDialogs.length - 1];
        if (topDialog && boxRef.current && topDialog !== boxRef.current) {
          return;
        }
        event.preventDefault();
        onCloseRef.current();
        return;
      }

      if (event.key === 'Tab' && boxRef.current) {
        const focusables = getFocusableElements(boxRef.current);
        if (focusables.length === 0) {
          event.preventDefault();
          boxRef.current.focus();
          return;
        }
        const first = focusables[0]!;
        const last = focusables[focusables.length - 1]!;
        const active = document.activeElement;

        if (event.shiftKey) {
          if (!boxRef.current.contains(active) || active === first) {
            event.preventDefault();
            last.focus();
          }
        } else if (!boxRef.current.contains(active) || active === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      previousFocusRef.current?.focus();
    };
  }, [open]);

  if (!open || typeof document === 'undefined') {
    return null;
  }

  const connectionLabel =
    hasTredict && hasIntervals
      ? 'Tredict ve Intervals Bağlı'
      : hasTredict
        ? 'Tredict Bağlı'
        : hasIntervals
          ? 'Intervals Bağlı'
          : 'Bağlı Değil';

  const guardNotice = !isAuthenticated
    ? 'Saat senkronu için giriş yapmalısınız.'
    : isShadowMode
      ? 'Salt-Okunur Doğrulama Modu aktif; saat işlemleri kapalı.'
      : !hasWatchToken
        ? 'Profil sekmesinden saat bağlantı anahtarı ekleyin.'
        : null;

  const handlePushToWatch = async (): Promise<void> => {
    if (!canPushWorkout || busyAction) return;
    setBusyAction('push');
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const effectiveNow = nowMs ?? Date.now();
      const isoDate = toLocalYmdString(effectiveNow);
      const bundle = buildWatchPushManifest({
        title: sessionTitle || 'Çelik Kodu Antrenmanı',
        isoDate,
        exercises,
        historyLogs,
        lastWeightsMap,
        nowMs: effectiveNow,
      });
      const idToken = getIdToken ? await getIdToken().catch(() => null) : null;
      const res = await workoutRepo.pushWorkoutToWatch(appUid, {
        bundle,
        idToken,
        tredictToken,
        intervalsToken,
        dateKey: isoDate,
        saveManifestToCloud: true,
      });
      if (!res.ok) {
        setErrorMessage(res.error || 'Saate gönderilemedi.');
        return;
      }
      setStatusMessage('Antrenman saate gönderildi.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Saat gönderimi başarısız.');
    } finally {
      setBusyAction(null);
    }
  };

  const handlePullFromWatch = async (): Promise<void> => {
    if (!canSyncWatch || busyAction) return;
    setBusyAction('pull');
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const idToken = getIdToken ? await getIdToken().catch(() => null) : null;
      const res = await workoutRepo.pullWatchActivities(appUid, {
        idToken,
        tredictToken,
        intervalsToken,
        days: 14,
      });
      if (!res.ok) {
        setErrorMessage(res.error || 'Saat aktiviteleri alınamadı.');
        return;
      }
      setPulledActivities(res.activities);
      setHasPulledOnce(true);
      setStatusMessage(`${res.activities.length} saat aktivitesi çekildi.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Saat verisi çekilemedi.');
    } finally {
      setBusyAction(null);
    }
  };

  return createPortal(
    <div
      className="modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={boxRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="modal-box flex max-h-[86vh] w-full max-w-[420px] flex-col overflow-hidden rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] text-[#F8FAFC] focus:outline-none"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-2 border-b border-[rgba(255,255,255,0.06)] px-4 py-3">
          <div className="flex min-w-0 items-center gap-1.5">
            <span
              aria-hidden="true"
              className="inline-block h-[7px] w-[7px] shrink-0 rounded-full bg-[#8B5CF6]"
            />
            <h2
              id={titleId}
              className="m-0 truncate whitespace-nowrap text-[14px] font-semibold text-[#F8FAFC]"
            >
              Saat Senkronu
            </h2>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            aria-label="Kapat"
            onClick={onClose}
            className="inline-flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-md border-0 bg-transparent text-[15px] leading-none text-[#CBD5E1] transition-colors hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6]"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          <p className="m-0 border-b border-[rgba(255,255,255,0.06)] pb-2.5 text-[12px] leading-relaxed text-[#94A3B8]">
            Hareket kimlikleri korunur; saatten yalnızca nabız, süre ve kalori verisi
            alınır.
          </p>
          <div className="flex flex-col">
            <div className="flex items-center justify-between gap-3 border-b border-[rgba(255,255,255,0.06)] py-2 text-[13px]">
              <span className="text-[#94A3B8]">Bağlantı</span>
              <span className="font-medium text-[#F8FAFC]">{connectionLabel}</span>
            </div>
            <div className="flex items-center justify-between gap-3 border-b border-[rgba(255,255,255,0.06)] py-2 text-[13px]">
              <span className="text-[#94A3B8]">Aktif Program</span>
              <span className="truncate whitespace-nowrap font-medium text-[#F8FAFC]">
                {exercises.length > 0 ? `${exercises.length} Hareket` : 'Seçilmedi'}
              </span>
            </div>
          </div>

          {guardNotice ? (
            <div
              role="status"
              className="mt-3 flex items-center gap-2 border-b border-[rgba(255,255,255,0.06)] pb-2.5 text-[12px] text-[#CBD5E1]"
            >
              <span
                aria-hidden="true"
                className="inline-block h-[6px] w-[6px] shrink-0 rounded-full bg-[#94A3B8]"
              />
              <span>{guardNotice}</span>
            </div>
          ) : null}

          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!canPushWorkout || busyAction !== null}
              onClick={() => void handlePushToWatch()}
              className="inline-flex h-[38px] items-center justify-center rounded-lg border-0 bg-[#6D28D9] px-3 text-[13px] font-semibold whitespace-nowrap text-[#FFFFFF] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {busyAction === 'push' ? 'Gönderiliyor...' : 'Saate Gönder'}
            </button>

            <button
              type="button"
              disabled={!canSyncWatch || busyAction !== null}
              onClick={() => void handlePullFromWatch()}
              className="inline-flex h-[38px] items-center justify-center rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#121024] px-3 text-[13px] font-semibold whitespace-nowrap text-[#F8FAFC] transition-colors hover:border-[rgba(167,139,250,0.38)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {busyAction === 'pull' ? 'Çekiliyor...' : 'Saatten Çek'}
            </button>
          </div>

          {statusMessage ? (
            <p role="status" className="mt-2.5 mb-0 text-[12px] font-medium text-[#CBD5E1]">
              {statusMessage}
            </p>
          ) : null}

          {errorMessage ? (
            <p role="alert" className="mt-2.5 mb-0 text-[12px] font-medium text-[#FCA5A5]">
              {errorMessage}
            </p>
          ) : null}

          {hasPulledOnce ? (
            <div className="mt-3 border-t border-[rgba(255,255,255,0.06)] pt-2.5">
              <div className="pb-1.5 text-[12px] font-semibold text-[#CBD5E1]">
                Son Saat Aktiviteleri
              </div>
              {pulledActivities.length === 0 ? (
                <p className="m-0 py-2 text-[12px] text-[#94A3B8]">
                  Kayıtlı saat aktivitesi bulunamadı.
                </p>
              ) : (
                <div className="flex flex-col">
                  {pulledActivities.slice(0, 5).map((act, idx) => {
                    const avgHr = act.summary?.averageHR ?? act.summary?.heartrate;
                    const maxHr = act.summary?.maxHR ?? act.summary?.heartrateMax;
                    const durSec = Number(act.summary?.duration ?? act.summary?.durationMoving ?? 0);
                    const dateLabel = String(act.date || '').slice(0, 10);
                    const telemetryParts = [
                      durSec > 0 ? formatSecondsToHMS(durSec) : '',
                      avgHr ? `Ort ${Math.round(avgHr)} bpm` : '',
                      maxHr ? `Zirve ${Math.round(maxHr)} bpm` : '',
                    ].filter(Boolean);
                    const summaryParts = [dateLabel, ...telemetryParts].filter(Boolean);
                    const telemetryText = telemetryParts.join(' • ');

                    return (
                      <div
                        key={act.id || `watch_act_${idx}`}
                        className={`flex items-center justify-between gap-2 py-2 ${
                          idx < Math.min(pulledActivities.length, 5) - 1
                            ? 'border-b border-[rgba(255,255,255,0.06)]'
                            : ''
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="truncate whitespace-nowrap text-[13px] font-medium text-[#F8FAFC]">
                            {act.title || 'Saat Antrenmanı'}
                          </div>
                          <div className="truncate whitespace-nowrap text-[11px] text-[#94A3B8]">
                            {summaryParts.join(' • ')}
                          </div>
                        </div>
                        {onApplyWatchTelemetry ? (
                          <button
                            type="button"
                            onClick={() => {
                              onApplyWatchTelemetry(telemetryText, act);
                            }}
                            className="inline-flex h-[30px] shrink-0 items-center justify-center rounded-md border border-[rgba(167,139,250,0.18)] bg-[#121024] px-2.5 text-[11px] font-medium whitespace-nowrap text-[#F8FAFC] hover:border-[rgba(167,139,250,0.38)]"
                          >
                            Seansa İşle
                          </button>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>,
    document.body
  );
}
