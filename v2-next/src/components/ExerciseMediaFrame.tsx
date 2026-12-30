'use client';

import React, { useState } from 'react';
import { resolveAssetUrl } from '@/lib/assets';

function resolveSafeExerciseMedia(diagram?: string | null): string | null {
  if (!diagram || typeof diagram !== 'string') return null;
  const trimmed = diagram.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  try {
    return resolveAssetUrl(trimmed);
  } catch {
    return null;
  }
}

export interface ExerciseMediaFrameProps {
  diagram?: string | null;
  alt: string;
  variant?: 'thumb' | 'preview';
}

export function ExerciseMediaFrame({
  diagram,
  alt,
  variant = 'preview',
}: ExerciseMediaFrameProps): React.ReactElement {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const src = resolveSafeExerciseMedia(diagram);
  const showImage = Boolean(src && failedSrc !== src);

  const containerClass =
    variant === 'thumb'
      ? 'flex h-[40px] w-[40px] shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#121024]'
      : 'mb-2.5 flex h-[156px] w-full items-center justify-center overflow-hidden rounded-lg bg-[#121024] p-2';

  const imgClass =
    variant === 'thumb'
      ? 'h-full w-full object-contain'
      : 'h-full w-full object-contain';

  return (
    <div className={containerClass}>
      {showImage && src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          onError={() => setFailedSrc(src)}
          className={imgClass}
        />
      ) : (
        <svg
          width={variant === 'thumb' ? 18 : 28}
          height={variant === 'thumb' ? 18 : 28}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="text-[#94A3B8]"
          aria-hidden="true"
        >
          <path d="M6.5 6.5h11v11h-11z" />
          <path d="M9.5 14.5l2-2 2 2 3-3" />
          <circle cx="9.5" cy="9.5" r="1" />
        </svg>
      )}
    </div>
  );
}
