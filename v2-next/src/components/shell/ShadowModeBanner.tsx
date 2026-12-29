import React from 'react';

export interface ShadowModeBannerProps {
  visible: boolean;
}

export function ShadowModeBanner({ visible }: ShadowModeBannerProps): React.ReactElement | null {
  if (!visible) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="border-b border-[rgba(255,255,255,0.06)] bg-[#121024]"
    >
      <div className="mx-auto flex w-full max-w-[480px] items-center gap-2 px-4 py-2">
        <span
          aria-hidden="true"
          className="inline-block h-[7px] w-[7px] shrink-0 rounded-full bg-[#8B5CF6]"
        />
        <span className="text-[12px] font-medium text-[#CBD5E1]">
          Salt-Okunur Doğrulama Modu
        </span>
      </div>
    </div>
  );
}
