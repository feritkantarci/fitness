'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export interface InfoModalProps {
  title: string;
  label: string;
  children: React.ReactNode;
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

export function InfoModal({ title, label, children }: InfoModalProps): React.ReactElement {
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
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
        setOpen(false);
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
    };
  }, [open]);

  const modalNode =
    open && typeof document !== 'undefined'
      ? createPortal(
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
              tabIndex={-1}
              className="modal-box max-h-[85vh] w-full max-w-[380px] overflow-y-auto rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] text-[#F8FAFC] focus:outline-none"
            >
              <div className="flex items-center justify-between gap-3 border-b border-[rgba(255,255,255,0.06)] px-4 py-3">
                <h2
                  id={titleId}
                  className="m-0 whitespace-nowrap text-[14px] font-semibold text-[#F8FAFC]"
                >
                  {title}
                </h2>
                <button
                  ref={closeButtonRef}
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
          </div>,
          document.body
        )
      : null;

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
      {modalNode}
    </>
  );
}
