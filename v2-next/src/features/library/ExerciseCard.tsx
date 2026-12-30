'use client';

import React, { useEffect, useState } from 'react';
import {
  cleanExerciseMediaPath,
  formatExerciseEquipmentText,
  formatMainMusclesText,
  resolveExerciseVisualMedia,
  type CatalogExercise,
} from '@/domain/catalog/catalog';
import { getExerciseMetricMode } from '@/domain/catalog/unit-classifier';
import { resolveAssetUrl } from '@/lib/assets';

export interface ExerciseCardProps {
  exercise: CatalogExercise;
  isExcluded: boolean;
  isAdmin: boolean;
  isEdited?: boolean;
  onOpenDetail: (exercise: CatalogExercise) => void;
  onToggleExclude: (exerciseId: string) => void;
  onOpenAdminEdit?: (exercise: CatalogExercise) => void;
}

export function resolveSafeExerciseMediaUrl(diagram?: string): string | null {
  const raw = cleanExerciseMediaPath(diagram);
  if (!raw) return null;
  if (/^https:\/\//i.test(raw)) return raw;
  try {
    return resolveAssetUrl(raw);
  } catch {
    return null;
  }
}

export function MonochromeExerciseFallbackIcon({
  size = 28,
}: {
  size?: number;
}): React.ReactElement {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="#94A3B8"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10" />
    </svg>
  );
}

function getMetricModeLabel(exercise: CatalogExercise): string {
  const mode = getExerciseMetricMode(exercise);
  if (mode === 'cardio_min') return 'Dakika';
  if (mode === 'time_sec') return 'Süre (sn)';
  return 'Tekrar';
}

export function ExerciseCard({
  exercise,
  isExcluded,
  isAdmin,
  isEdited = false,
  onOpenDetail,
  onToggleExclude,
  onOpenAdminEdit,
}: ExerciseCardProps): React.ReactElement {
  const resolvedMedia = resolveExerciseVisualMedia(exercise);
  const mediaUrl = resolveSafeExerciseMediaUrl(
    resolvedMedia.still ?? resolvedMedia.formImage ?? undefined
  );
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [mediaUrl]);

  const primaryMuscleText =
    formatMainMusclesText(exercise.primaryMuscles) || exercise.muscle || 'Genel';
  const equipmentText = formatExerciseEquipmentText(exercise) || 'Vücut Ağırlığı';
  const unitLabel = getMetricModeLabel(exercise);

  return (
    <article
      data-lib-ex-id={exercise.id}
      className="overflow-hidden rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530]"
    >
      <button
        type="button"
        onClick={() => onOpenDetail(exercise)}
        aria-label={`${exercise.name} formunu aç`}
        className="flex h-[112px] w-full items-center justify-center border-0 border-b border-[rgba(255,255,255,0.06)] bg-[#121024] p-2 transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#8B5CF6]"
      >
        {mediaUrl && !imgFailed ? (
          <img
            src={mediaUrl}
            alt={exercise.name}
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-contain"
          />
        ) : (
          <MonochromeExerciseFallbackIcon size={30} />
        )}
      </button>

      <div className="px-3.5 py-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="m-0 min-w-0 truncate whitespace-nowrap text-[14px] font-semibold text-[#F8FAFC]">
            {exercise.name}
          </h3>
          {isExcluded ? (
            <span className="inline-flex shrink-0 items-center gap-1.5 text-[11px] font-medium whitespace-nowrap text-[#CBD5E1]">
              <span
                aria-hidden="true"
                className="inline-block h-[7px] w-[7px] rounded-full bg-[#94A3B8]"
              />
              Gizli
            </span>
          ) : isAdmin && isEdited ? (
            <span className="inline-flex shrink-0 items-center gap-1.5 text-[11px] font-medium whitespace-nowrap text-[#CBD5E1]">
              <span
                aria-hidden="true"
                className="inline-block h-[7px] w-[7px] rounded-full bg-[#8B5CF6]"
              />
              Düzenlendi
            </span>
          ) : null}
        </div>

        <div className="mt-2 flex flex-col border-t border-[rgba(255,255,255,0.06)] pt-2 text-[12px]">
          <div className="flex items-center justify-between gap-3 py-0.5">
            <span className="shrink-0 text-[#94A3B8]">Ana Kas</span>
            <span className="min-w-0 truncate text-right font-medium text-[#CBD5E1]">
              {primaryMuscleText}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3 py-0.5">
            <span className="shrink-0 text-[#94A3B8]">Ekipman</span>
            <span className="min-w-0 truncate text-right font-medium text-[#CBD5E1]">
              {equipmentText}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3 py-0.5">
            <span className="shrink-0 text-[#94A3B8]">Birim</span>
            <span className="shrink-0 font-medium text-[#F8FAFC]">{unitLabel}</span>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-[rgba(255,255,255,0.06)] px-3.5 py-2.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label={`${exercise.name} detayı`}
            onClick={() => onOpenDetail(exercise)}
            className="inline-flex h-[32px] w-[32px] items-center justify-center rounded-md border-0 bg-transparent p-0 text-[#94A3B8] transition-colors hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6]"
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="9.5" />
              <line x1="12" y1="10.5" x2="12" y2="16.5" />
              <line x1="12" y1="7.5" x2="12.01" y2="7.5" />
            </svg>
          </button>

          {isAdmin && onOpenAdminEdit ? (
            <button
              type="button"
              data-lib-edit-btn={exercise.id}
              aria-label={`${exercise.name} düzenle`}
              onClick={() => onOpenAdminEdit(exercise)}
              className="inline-flex h-[32px] w-[32px] items-center justify-center rounded-md border border-[rgba(167,139,250,0.18)] bg-[#121024] p-0 text-[#CBD5E1] transition-colors hover:border-[rgba(167,139,250,0.38)] hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6]"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
              </svg>
            </button>
          ) : null}
        </div>

        <button
          type="button"
          onClick={() => onToggleExclude(exercise.id)}
          className={
            isExcluded
              ? 'inline-flex h-[32px] items-center justify-center rounded-lg border-0 bg-[#6D28D9] px-3.5 text-[12px] font-semibold whitespace-nowrap text-[#FFFFFF] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6]'
              : 'inline-flex h-[32px] items-center justify-center rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#121024] px-3.5 text-[12px] font-medium whitespace-nowrap text-[#F8FAFC] transition-colors hover:border-[rgba(167,139,250,0.38)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6]'
          }
        >
          {isExcluded ? 'Geri Al' : 'Gizle'}
        </button>
      </div>
    </article>
  );
}
