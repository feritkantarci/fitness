'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  formatExerciseEquipmentText,
  formatMainMusclesText,
  type CatalogExercise,
} from '@/domain/catalog/catalog';
import { getExerciseMetricMode } from '@/domain/catalog/unit-classifier';
import {
  MonochromeExerciseFallbackIcon,
  resolveSafeExerciseMediaUrl,
} from './ExerciseCard';

export interface ExerciseDetailModalProps {
  exercise: CatalogExercise | null;
  isExcluded: boolean;
  onClose: () => void;
  onToggleExclude: (exerciseId: string) => void;
}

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

function getPhaseDotColor(badge: string): string {
  if (badge === 'finish') return '#34D399';
  if (badge === 'action') return '#8B5CF6';
  return '#CBD5E1';
}

export function ExerciseDetailModal({
  exercise,
  isExcluded,
  onClose,
  onToggleExclude,
}: ExerciseDetailModalProps): React.ReactElement | null {
  const titleId = useId();
  const boxRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const mediaUrl = resolveSafeExerciseMediaUrl(exercise?.diagram);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [mediaUrl, exercise?.id]);

  useEffect(() => {
    if (!exercise) return;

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
  }, [exercise]);

  if (!exercise || typeof document === 'undefined') {
    return null;
  }

  const primaryText =
    formatMainMusclesText(exercise.primaryMuscles) || exercise.muscle || 'Genel';
  const secondaryText = formatMainMusclesText(exercise.secondaryMuscles);
  const equipmentText = formatExerciseEquipmentText(exercise) || 'Vücut Ağırlığı';
  const metricMode = getExerciseMetricMode(exercise);
  const unitLabel =
    metricMode === 'cardio_min'
      ? 'Dakika'
      : metricMode === 'time_sec'
        ? 'Süre (sn)'
        : 'Tekrar';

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
        className="modal-box max-h-[86vh] w-full max-w-[440px] overflow-y-auto rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] text-[#F8FAFC] focus:outline-none"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[rgba(255,255,255,0.06)] px-4 py-3">
          <h2
            id={titleId}
            className="m-0 min-w-0 truncate whitespace-nowrap text-[14px] font-semibold text-[#F8FAFC]"
          >
            {exercise.name}
          </h2>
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

        <div className="px-4 py-3">
          <div className="flex h-[180px] w-full items-center justify-center rounded-lg bg-[#121024] p-2">
            {mediaUrl && !imgFailed ? (
              <img
                src={mediaUrl}
                alt={exercise.name}
                onError={() => setImgFailed(true)}
                className="h-full w-full object-contain"
              />
            ) : (
              <div className="flex flex-col items-center gap-2 text-[#94A3B8]">
                <MonochromeExerciseFallbackIcon size={36} />
                <span className="text-[12px]">Görsel önizleme bulunmuyor</span>
              </div>
            )}
          </div>

          <div className="mt-3 flex flex-col text-[12px]">
            <div className="flex items-center justify-between gap-4 border-t border-[rgba(255,255,255,0.06)] py-2">
              <span className="text-[#94A3B8]">Ana Kas</span>
              <span className="text-right font-medium text-[#F8FAFC]">{primaryText}</span>
            </div>
            {secondaryText ? (
              <div className="flex items-center justify-between gap-4 border-t border-[rgba(255,255,255,0.06)] py-2">
                <span className="text-[#94A3B8]">Yardımcı Kas</span>
                <span className="text-right font-medium text-[#CBD5E1]">{secondaryText}</span>
              </div>
            ) : null}
            <div className="flex items-center justify-between gap-4 border-t border-[rgba(255,255,255,0.06)] py-2">
              <span className="text-[#94A3B8]">Ekipman</span>
              <span className="text-right font-medium text-[#CBD5E1]">{equipmentText}</span>
            </div>
            <div className="flex items-center justify-between gap-4 border-t border-[rgba(255,255,255,0.06)] py-2">
              <span className="text-[#94A3B8]">Ölçüm Birimi</span>
              <span className="font-medium text-[#F8FAFC]">{unitLabel}</span>
            </div>
          </div>

          {exercise.cue || exercise.biomechanicalProof ? (
            <div className="border-t border-[rgba(255,255,255,0.06)] py-2.5 text-[12px] leading-relaxed text-[#CBD5E1]">
              <div className="mb-1 text-[11px] font-semibold tracking-wide text-[#94A3B8] uppercase">
                Biyomekanik İpucu
              </div>
              <p className="m-0">{exercise.biomechanicalProof || exercise.cue}</p>
            </div>
          ) : null}

          {Array.isArray(exercise.positions) && exercise.positions.length > 0 ? (
            <div className="border-t border-[rgba(255,255,255,0.06)] pt-2.5">
              <div className="mb-1.5 text-[11px] font-semibold tracking-wide text-[#94A3B8] uppercase">
                3 Aşamalı Form Akışı
              </div>
              <div className="flex flex-col">
                {exercise.positions.map((pos, index) => (
                  <div
                    key={`${pos.phase}_${index}`}
                    className="border-t border-[rgba(255,255,255,0.06)] py-2 first:border-t-0"
                  >
                    <div className="flex items-center gap-2 text-[12px] font-semibold text-[#F8FAFC]">
                      <span
                        aria-hidden="true"
                        className="inline-block h-[7px] w-[7px] shrink-0 rounded-full"
                        style={{ backgroundColor: getPhaseDotColor(pos.badge) }}
                      />
                      <span>{pos.phase}</span>
                    </div>
                    <p className="mt-1 mb-0 text-[12px] leading-relaxed text-[#CBD5E1]">
                      {pos.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          <div className="mt-3 flex items-center justify-end gap-2 border-t border-[rgba(255,255,255,0.06)] pt-3">
            <button
              type="button"
              onClick={() => onToggleExclude(exercise.id)}
              className={
                isExcluded
                  ? 'inline-flex h-[36px] items-center justify-center rounded-lg border-0 bg-[#6D28D9] px-4 text-[13px] font-semibold text-[#FFFFFF] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6]'
                  : 'inline-flex h-[36px] items-center justify-center rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#121024] px-4 text-[13px] font-medium text-[#F8FAFC] transition-colors hover:border-[rgba(167,139,250,0.38)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6]'
              }
            >
              {isExcluded ? 'Listeye Geri Al' : 'Hareketi Gizle'}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
