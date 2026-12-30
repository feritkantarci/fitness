'use client';

import React, { useEffect, useState } from 'react';
import {
  cleanExerciseMediaPath,
  resolveExerciseVisualMedia,
  type CatalogExercise,
  type ExerciseVisualMediaInput,
} from '@/domain/catalog/catalog';
import { resolveAssetUrl } from '@/lib/assets';

export function resolveSafeExerciseAssetUrl(rawPath?: string | null): string | null {
  const cleaned = cleanExerciseMediaPath(rawPath);
  if (!cleaned) return null;
  if (/^https:\/\//i.test(cleaned)) return cleaned;
  try {
    return resolveAssetUrl(cleaned);
  } catch {
    return null;
  }
}

export function MonochromeExerciseFallbackIcon({
  size = 24,
}: {
  size?: number;
}): React.ReactElement {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="text-[#94A3B8]"
      aria-hidden="true"
    >
      <path d="M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10" />
    </svg>
  );
}

export interface ExerciseMediaFrameProps {
  exercise?: ExerciseVisualMediaInput;
  catalog?: readonly CatalogExercise[];
  diagram?: string | null;
  alt: string;
  variant?: 'thumb' | 'card' | 'preview' | 'detail';
}

export function ExerciseMediaFrame({
  exercise,
  catalog,
  diagram,
  alt,
  variant = 'preview',
}: ExerciseMediaFrameProps): React.ReactElement {
  const [failedClip, setFailedClip] = useState<string | null>(null);
  const [failedImg, setFailedImg] = useState<string | null>(null);

  const mediaInput: ExerciseVisualMediaInput = exercise
    ? diagram && !exercise.diagram
      ? { ...exercise, diagram }
      : exercise
    : diagram
      ? { diagram }
      : null;

  const resolved = resolveExerciseVisualMedia(mediaInput, catalog);
  const clipUrl = resolveSafeExerciseAssetUrl(resolved.clip);
  const stillUrl = resolveSafeExerciseAssetUrl(resolved.still);
  const formUrl = resolveSafeExerciseAssetUrl(resolved.formImage);
  const imgUrl = stillUrl ?? formUrl;

  useEffect(() => {
    setFailedClip(null);
    setFailedImg(null);
  }, [clipUrl, imgUrl]);

  const isAnimatedVariant = variant === 'preview' || variant === 'detail';
  const showVideo = Boolean(isAnimatedVariant && clipUrl && failedClip !== clipUrl);
  const showImage = Boolean(!showVideo && imgUrl && failedImg !== imgUrl);

  const containerClass =
    variant === 'thumb'
      ? 'flex h-[40px] w-[40px] shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#121024]'
      : variant === 'card'
        ? 'flex h-full w-full items-center justify-center overflow-hidden'
        : variant === 'detail'
          ? 'flex h-[188px] w-full items-center justify-center overflow-hidden rounded-lg bg-[#121024] p-2'
          : 'mb-2.5 flex h-[156px] w-full items-center justify-center overflow-hidden rounded-lg bg-[#121024] p-2';

  const iconSize = variant === 'thumb' ? 18 : variant === 'detail' ? 36 : variant === 'card' ? 30 : 28;

  return (
    <div className={containerClass}>
      {showVideo && clipUrl ? (
        <video
          src={clipUrl}
          poster={stillUrl ?? undefined}
          autoPlay
          loop
          muted
          playsInline
          aria-label={alt}
          onError={() => setFailedClip(clipUrl)}
          className="h-full w-full rounded-md object-contain"
        />
      ) : showImage && imgUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imgUrl}
          alt={alt}
          loading="lazy"
          decoding="async"
          onError={() => setFailedImg(imgUrl)}
          className="h-full w-full rounded-md object-contain"
        />
      ) : variant === 'detail' ? (
        <div className="flex flex-col items-center gap-2 text-[#94A3B8]">
          <MonochromeExerciseFallbackIcon size={iconSize} />
          <span className="text-[12px]">Görsel önizleme bulunmuyor</span>
        </div>
      ) : (
        <MonochromeExerciseFallbackIcon size={iconSize} />
      )}
    </div>
  );
}
