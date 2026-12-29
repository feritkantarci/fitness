'use client';

import React, { useEffect, useId, useRef, useState } from 'react';

export interface InfoModalProps {
  title: string;
  label: string;
  children: React.ReactNode;
}

export function InfoModal({ title, label, children }: InfoModalProps): React.ReactElement {
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (!open) {
      if (wasOpenRef.current) {
        triggerRef.current?.focus();
      }
      wasOpenRef.current = false;
      return;
    }

    wasOpenRef.current = true;
    if (boxRef.current) {
      boxRef.current.scrollTop = 0;
    }

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className="inline-flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-md border-0 bg-transparent p-0 text-[#94A3B8] transition-colors hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6]"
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

      {open ? (
        <div
          className="modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setOpen(false);
            }
          }}
        >
          <div
            ref={boxRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="modal-box max-h-[85vh] w-full max-w-[380px] overflow-y-auto rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] text-[#F8FAFC]"
          >
            <div className="flex items-center justify-between gap-3 border-b border-[rgba(255,255,255,0.06)] px-4 py-3">
              <h2
                id={titleId}
                className="m-0 whitespace-nowrap text-[14px] font-semibold text-[#F8FAFC]"
              >
                {title}
              </h2>
              <button
                type="button"
                aria-label="Kapat"
                onClick={() => setOpen(false)}
                className="inline-flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-md border-0 bg-transparent text-[15px] leading-none text-[#CBD5E1] transition-colors hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6]"
              >
                ✕
              </button>
            </div>
            <div className="px-4 py-3 text-[13px] leading-relaxed text-[#CBD5E1]">{children}</div>
          </div>
        </div>
      ) : null}
    </>
  );
}
