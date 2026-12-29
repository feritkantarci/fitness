'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ALL_EQUIPMENT_KEYS,
  EQUIPMENT_DISPLAY_NAMES,
  getExerciseRequiredEquipments,
  LIB_MAIN_MUSCLE_GROUPS,
  normalizeMainMuscleList,
  type CatalogExercise,
  type EquipmentKey,
  type ExerciseOverride,
  type MainMuscleKey,
} from '@/domain/catalog/catalog';
import { getLibraryGroup, type LibraryGroup } from '@/domain/catalog/unit-classifier';

export interface AdminExerciseEditModalProps {
  exercise: CatalogExercise;
  isShadowMode: boolean;
  onClose: () => void;
  onSave: (exerciseId: string, override: ExerciseOverride) => Promise<void>;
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

const GROUP_OPTIONS: ReadonlyArray<{ value: LibraryGroup; label: string }> = [
  { value: 'fitness', label: 'Fitness' },
  { value: 'functional', label: 'Fonksiyonel' },
  { value: 'cardio', label: 'Kardiyo' },
];

export function AdminExerciseEditModal({
  exercise,
  isShadowMode,
  onClose,
  onSave,
}: AdminExerciseEditModalProps): React.ReactElement | null {
  const titleId = useId();
  const boxRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const [libraryGroup, setLibraryGroup] = useState<LibraryGroup>(() =>
    getLibraryGroup(exercise)
  );
  const [requiredEquipments, setRequiredEquipments] = useState<EquipmentKey[]>(() =>
    getExerciseRequiredEquipments(exercise)
  );
  const [primaryMuscles, setPrimaryMuscles] = useState<MainMuscleKey[]>(() =>
    normalizeMainMuscleList(exercise.primaryMuscles)
  );
  const [secondaryMuscles, setSecondaryMuscles] = useState<MainMuscleKey[]>(() => {
    const pSet = new Set(normalizeMainMuscleList(exercise.primaryMuscles));
    return normalizeMainMuscleList(exercise.secondaryMuscles).filter(
      (k) => !pSet.has(k)
    );
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const nextPri = normalizeMainMuscleList(exercise.primaryMuscles);
    const pSet = new Set(nextPri);
    setLibraryGroup(getLibraryGroup(exercise));
    setRequiredEquipments(getExerciseRequiredEquipments(exercise));
    setPrimaryMuscles(nextPri);
    setSecondaryMuscles(
      normalizeMainMuscleList(exercise.secondaryMuscles).filter((k) => !pSet.has(k))
    );
    setError(null);
  }, [exercise]);

  useEffect(() => {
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
  }, []);

  if (typeof document === 'undefined') {
    return null;
  }

  const toggleEquipment = (eqKey: EquipmentKey): void => {
    setRequiredEquipments((curr) =>
      curr.includes(eqKey) ? curr.filter((k) => k !== eqKey) : [...curr, eqKey]
    );
  };

  const togglePrimaryMuscle = (mKey: MainMuscleKey): void => {
    setPrimaryMuscles((curr) => {
      if (curr.includes(mKey)) {
        return curr.filter((k) => k !== mKey);
      }
      setSecondaryMuscles((sec) => sec.filter((k) => k !== mKey));
      return [...curr, mKey];
    });
  };

  const toggleSecondaryMuscle = (mKey: MainMuscleKey): void => {
    if (primaryMuscles.includes(mKey)) return;
    setSecondaryMuscles((curr) =>
      curr.includes(mKey) ? curr.filter((k) => k !== mKey) : [...curr, mKey]
    );
  };

  const handleSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    if (isShadowMode) return;
    if (requiredEquipments.length === 0) {
      setError('En az bir ekipman seçilmelidir.');
      return;
    }
    if (primaryMuscles.length === 0) {
      setError('En az bir ana kas grubu seçilmelidir.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSave(exercise.id, {
        libraryGroup,
        requiredEquipments,
        primaryMuscles,
        secondaryMuscles,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Değişiklik kaydedilemedi.');
    } finally {
      setSaving(false);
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

        <form onSubmit={(e) => void handleSubmit(e)} className="px-4 py-3">
          <div>
            <div className="mb-2 text-[12px] font-semibold text-[#CBD5E1]">
              Kütüphane Grubu
            </div>
            <div className="grid grid-cols-3 gap-2">
              {GROUP_OPTIONS.map((opt) => {
                const active = libraryGroup === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setLibraryGroup(opt.value)}
                    className={
                      active
                        ? 'h-[34px] rounded-lg border-0 bg-[#6D28D9] text-[12px] font-semibold text-[#FFFFFF]'
                        : 'h-[34px] rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#121024] text-[12px] font-medium text-[#CBD5E1]'
                    }
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-4 border-t border-[rgba(255,255,255,0.06)] pt-3">
            <div className="mb-2 text-[12px] font-semibold text-[#CBD5E1]">
              Gerekli Ekipmanlar
            </div>
            <div className="flex flex-wrap gap-1.5">
              {ALL_EQUIPMENT_KEYS.map((eqKey) => {
                const selected = requiredEquipments.includes(eqKey);
                return (
                  <button
                    key={eqKey}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleEquipment(eqKey)}
                    className={
                      selected
                        ? 'h-[30px] rounded-md border-0 bg-[#6D28D9] px-2.5 text-[11px] font-semibold text-[#FFFFFF]'
                        : 'h-[30px] rounded-md border border-[rgba(167,139,250,0.18)] bg-[#121024] px-2.5 text-[11px] font-medium text-[#CBD5E1]'
                    }
                  >
                    {EQUIPMENT_DISPLAY_NAMES[eqKey] ?? eqKey}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-4 border-t border-[rgba(255,255,255,0.06)] pt-3">
            <div className="mb-2 text-[12px] font-semibold text-[#CBD5E1]">
              Ana Kas Grupları
            </div>
            <div className="flex flex-wrap gap-1.5">
              {LIB_MAIN_MUSCLE_GROUPS.map((m) => {
                const selected = primaryMuscles.includes(m.key);
                return (
                  <button
                    key={m.key}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => togglePrimaryMuscle(m.key)}
                    className={
                      selected
                        ? 'h-[30px] rounded-md border-0 bg-[#6D28D9] px-2.5 text-[11px] font-semibold text-[#FFFFFF]'
                        : 'h-[30px] rounded-md border border-[rgba(167,139,250,0.18)] bg-[#121024] px-2.5 text-[11px] font-medium text-[#CBD5E1]'
                    }
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-4 border-t border-[rgba(255,255,255,0.06)] pt-3">
            <div className="mb-2 text-[12px] font-semibold text-[#CBD5E1]">
              Yardımcı Kas Grupları
            </div>
            <div className="flex flex-wrap gap-1.5">
              {LIB_MAIN_MUSCLE_GROUPS.map((m) => {
                const isPrimary = primaryMuscles.includes(m.key);
                const selected = secondaryMuscles.includes(m.key);
                return (
                  <button
                    key={m.key}
                    type="button"
                    disabled={isPrimary}
                    aria-pressed={selected}
                    onClick={() => toggleSecondaryMuscle(m.key)}
                    className={
                      selected
                        ? 'h-[30px] rounded-md border-0 bg-[#6D28D9] px-2.5 text-[11px] font-semibold text-[#FFFFFF]'
                        : 'h-[30px] rounded-md border border-[rgba(167,139,250,0.18)] bg-[#121024] px-2.5 text-[11px] font-medium text-[#CBD5E1] disabled:cursor-not-allowed disabled:opacity-35'
                    }
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          {isShadowMode ? (
            <p className="mt-3 mb-0 border-t border-[rgba(255,255,255,0.06)] pt-2.5 text-[12px] text-[#CBD5E1]">
              Salt-Okunur Doğrulama Modu aktif — bulut kaydı kapalı.
            </p>
          ) : null}

          {error ? (
            <p role="alert" className="mt-2.5 mb-0 text-[12px] text-[#FCA5A5]">
              {error}
            </p>
          ) : null}

          <div className="mt-4 flex items-center justify-end gap-2 border-t border-[rgba(255,255,255,0.06)] pt-3">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-[36px] items-center justify-center rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#121024] px-4 text-[13px] font-medium text-[#F8FAFC]"
            >
              İptal
            </button>
            <button
              type="submit"
              disabled={isShadowMode || saving}
              className="inline-flex h-[36px] items-center justify-center rounded-lg border-0 bg-[#6D28D9] px-4 text-[13px] font-semibold text-[#FFFFFF] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {saving ? 'Kaydediliyor...' : 'Kaydet'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}

export default AdminExerciseEditModal;
