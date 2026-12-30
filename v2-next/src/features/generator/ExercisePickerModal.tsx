'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  getExerciseMovementFamily,
  hasBiomechAngleAndMuscleConflict,
  isExerciseEquipmentAvailable,
  type BiomechExerciseLike,
} from '@/domain/biomechanics/biomechanics-engine';
import {
  ALL_EQUIPMENT_KEYS,
  EQUIPMENT_DISPLAY_NAMES,
  formatExerciseEquipmentText,
  formatMainMusclesText,
  getExerciseRequiredEquipments,
  normalizeMainMuscleList,
  resolveExerciseVisualMedia,
  type CatalogExercise,
  type EquipmentKey,
} from '@/domain/catalog/catalog';
import { normalizeSearchTextTR } from '@/domain/catalog/unit-classifier';
import { resolveAssetUrl } from '@/lib/assets';

export const PICKER_SHORT_EXERCISE_NAMES: Readonly<Record<string, string>> = Object.freeze({
  db_overhead_press: 'Oturarak Dambıl Omuz Presi',
  bw_pullup: 'Barfiks',
  db_walking_lunge: 'Yürüyerek Lunge',
  db_farmers_walk: 'Çiftçi Yürüyüşü',
  cross_body_carry: 'Çapraz Dambıl Taşıma',
  half_kneeling_plate_chop: 'Diz Üstü Plaka Oduncu',
  db_pullover_to_halo: 'Dambıl Pullover ve Halo',
  db_rear_delt_fly: 'Eğilerek Arka Omuz Açış',
  bw_jumping_jack: 'Yıldız Sıçrama',
  bw_high_knees: 'Diz Çekerek Koşu',
  bw_jump_rope: 'İp Atlama',
  bw_lateral_shuffle: 'Kısa Bant Yanal Adım',
  cond_indoor_row: 'Kürek Çekme',
  cond_walking: 'Tempolu Yürüyüş',
  cond_running: 'Koşu',
  mb_monster_walk: 'Kısa Bant Yan Yürüyüş',
  mb_banded_squat: 'Kısa Bantlı Squat',
  mb_clamshell: 'Kısa Bant Clamshell',
  rb_seated_row: 'Uzun Bant Oturarak Çekiş',
  mach_decline_chest_press: 'Makine Alt Göğüs Presi',
  bw_bicycle_crunch: 'Bisiklet Mekik',
  bw_heel_touches: 'Topuk Dokunuşu',
  bw_side_plank: 'Yan Plank',
  bw_knee_touch_crunch: 'Dize Dokunarak Mekik',
  bw_seated_leg_overs: 'Oturarak Bacak Aşırma',
  bw_seated_oblique_knee_tucks: 'Oturarak Yana Diz Çekme',
  db_dead_bug: 'Dambıl Dead Bug',
  db_alternating_twist_situp: 'Dambıllı Döner Mekik',
  db_bear_plank_pull_walkout: 'Ayı Duruşu Dambıl Çekiş',
  db_single_arm_straight_leg_toe_touch: 'Tek Kol Ayak Ucu Uzanış',
  db_jackknife_toe_reach: 'Dambıl Çakı Uzanış',
  db_alt_dumbbell_swing: 'Tek Kol Dambıl Swing',
});

export function formatCleanPickerExerciseName(
  exOrName: Pick<CatalogExercise, 'id' | 'name'> | { id?: string; exId?: string; name?: string } | string | null | undefined
): string {
  if (!exOrName) return '';
  if (typeof exOrName === 'object') {
    const id = String(exOrName.id || ('exId' in exOrName ? exOrName.exId : '') || '').trim();
    if (id && PICKER_SHORT_EXERCISE_NAMES[id]) {
      return PICKER_SHORT_EXERCISE_NAMES[id];
    }
    const rawName = String(exOrName.name || '');
    return rawName.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
  }
  const rawStr = String(exOrName).trim();
  if (PICKER_SHORT_EXERCISE_NAMES[rawStr]) {
    return PICKER_SHORT_EXERCISE_NAMES[rawStr];
  }
  return rawStr.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
}

function resolveSafePickerAssetUrl(diagram?: string): string | null {
  const raw = typeof diagram === 'string' ? diagram.trim() : '';
  if (!raw) return null;
  try {
    return resolveAssetUrl(raw);
  } catch {
    return null;
  }
}

function PickerFallbackIcon(): React.ReactElement {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10" />
    </svg>
  );
}

function PickerThumbnail({
  exercise,
  catalog,
  alt,
}: {
  exercise: CatalogExercise;
  catalog: readonly CatalogExercise[];
  alt: string;
}): React.ReactElement {
  const media = resolveExerciseVisualMedia(exercise, catalog);
  const url = resolveSafePickerAssetUrl(media.still ?? media.formImage ?? undefined);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [url]);

  return (
    <div className="flex h-[36px] w-[36px] shrink-0 items-center justify-center overflow-hidden rounded-md border border-[rgba(167,139,250,0.18)] bg-[#121024] text-[#94A3B8]">
      {url && !failed ? (
        <img
          src={url}
          alt={alt}
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-contain"
        />
      ) : (
        <PickerFallbackIcon />
      )}
    </div>
  );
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

const PICKER_EQUIPMENT_CHIPS: ReadonlyArray<{ key: 'all' | EquipmentKey; label: string }> = [
  { key: 'all', label: 'Tümü' },
  ...ALL_EQUIPMENT_KEYS.map((key) => ({
    key,
    label: EQUIPMENT_DISPLAY_NAMES[key] || key,
  })),
];

export interface ExercisePickerModalProps {
  open: boolean;
  mode: 'replace' | 'add';
  currentExercise: BiomechExerciseLike | null;
  catalog: readonly CatalogExercise[];
  excludedIds: ReadonlySet<string>;
  existingWorkoutExerciseIds: readonly string[];
  otherExercisesInWorkout?: readonly BiomechExerciseLike[];
  preferredEquipments?: readonly string[];
  onSelect: (exercise: CatalogExercise) => void;
  onClose: () => void;
}

export function ExercisePickerModal({
  open,
  mode,
  currentExercise,
  catalog,
  excludedIds,
  existingWorkoutExerciseIds,
  otherExercisesInWorkout = [],
  preferredEquipments = ALL_EQUIPMENT_KEYS,
  onSelect,
  onClose,
}: ExercisePickerModalProps): React.ReactElement | null {
  const titleId = useId();
  const boxRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const [activeTab, setActiveTab] = useState<'same_muscle' | 'all'>(
    mode === 'replace' && currentExercise ? 'same_muscle' : 'all'
  );
  const [equipmentFilter, setEquipmentFilter] = useState<'all' | EquipmentKey>('all');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (!open) return;
    setActiveTab(mode === 'replace' && currentExercise ? 'same_muscle' : 'all');
    setEquipmentFilter('all');
    setSearchQuery('');
  }, [open, mode, currentExercise]);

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

  const existingSet = useMemo(() => {
    const s = new Set(existingWorkoutExerciseIds);
    if (mode === 'replace' && currentExercise?.id) {
      s.add(currentExercise.id);
    }
    return s;
  }, [existingWorkoutExerciseIds, mode, currentExercise]);

  const filteredExercises = useMemo(() => {
    const searchTokens = searchQuery.trim()
      ? normalizeSearchTextTR(searchQuery).split(' ').filter(Boolean)
      : [];

    const matchesEquipment = (ex: CatalogExercise): boolean => {
      if (equipmentFilter === 'all') return true;
      return getExerciseRequiredEquipments(ex).includes(equipmentFilter);
    };

    const matchesSearch = (ex: CatalogExercise): boolean => {
      if (searchTokens.length === 0) return true;
      const haystack = normalizeSearchTextTR(
        [
          ex.name,
          formatCleanPickerExerciseName(ex),
          ex.searchAliases || '',
          ex.muscle || '',
          formatExerciseEquipmentText(ex),
          ex.id,
        ].join(' ')
      );
      return searchTokens.every((tok) => haystack.includes(tok));
    };

    if (activeTab === 'same_muscle' && currentExercise) {
      const targetPrimary = normalizeMainMuscleList(currentExercise.primaryMuscles);
      const targetPrimarySet = new Set<string>(targetPrimary);
      const cat = currentExercise.category;

      const isHinge =
        cat === 'legs_hinge' ||
        (targetPrimary.includes('hamstrings') && !targetPrimary.includes('quads'));
      const isQuad = cat === 'legs_quad' || targetPrimary.includes('quads');
      const isCore = cat === 'core';

      const list = catalog.filter((ex) => {
        if (!ex || !ex.id) return false;
        if (excludedIds.has(ex.id)) return false;
        if (existingSet.has(ex.id)) return false;
        if (!matchesEquipment(ex)) return false;
        if (!matchesSearch(ex)) return false;

        const exPri = normalizeMainMuscleList(ex.primaryMuscles);
        const hasPrimaryOverlap =
          targetPrimarySet.size > 0
            ? exPri.some((m) => targetPrimarySet.has(m))
            : Boolean(cat && ex.category === cat);

        if (isHinge) {
          if (ex.category === 'core' || ex.category === 'legs_quad') return false;
          return hasPrimaryOverlap;
        }
        if (isQuad) {
          if (ex.category === 'core' || ex.category === 'legs_hinge') return false;
          return hasPrimaryOverlap;
        }
        if (isCore) {
          return ex.category === 'core' || exPri.includes('core');
        }
        return hasPrimaryOverlap;
      });

      const otherFams = new Set(
        otherExercisesInWorkout
          .map((e) => getExerciseMovementFamily(e))
          .filter(Boolean)
      );

      const getPurityScore = (ex: CatalogExercise): number => {
        const exPri = normalizeMainMuscleList(ex.primaryMuscles);
        if (targetPrimarySet.size === 0) return ex.isComplex ? 0 : 100;
        const isPure =
          exPri.length > 0 &&
          exPri.every((m) => targetPrimarySet.has(m)) &&
          !ex.isComplex;
        if (isPure) return 300;
        const isPrimaryFirst =
          exPri.length > 0 && targetPrimarySet.has(exPri[0]!) && !ex.isComplex;
        if (isPrimaryFirst) return 150;
        return ex.isComplex ? 0 : 50;
      };

      return list.sort((a, b) => {
        let scoreA = 0;
        let scoreB = 0;

        if (isExerciseEquipmentAvailable(a, preferredEquipments)) scoreA += 1000;
        if (isExerciseEquipmentAvailable(b, preferredEquipments)) scoreB += 1000;

        scoreA += getPurityScore(a);
        scoreB += getPurityScore(b);

        if (a.category === cat) scoreA += 40;
        if (b.category === cat) scoreB += 40;

        if (otherExercisesInWorkout.length > 0) {
          const aConflict =
            otherFams.has(getExerciseMovementFamily(a)) ||
            hasBiomechAngleAndMuscleConflict(a, otherExercisesInWorkout, catalog);
          const bConflict =
            otherFams.has(getExerciseMovementFamily(b)) ||
            hasBiomechAngleAndMuscleConflict(b, otherExercisesInWorkout, catalog);
          if (!aConflict) scoreA += 15;
          if (!bConflict) scoreB += 15;
        }

        return scoreB - scoreA;
      });
    }

    // 'all' tab: full catalog excluding hidden & already selected exercises
    return catalog.filter((ex) => {
      if (!ex || !ex.id) return false;
      if (excludedIds.has(ex.id)) return false;
      if (existingSet.has(ex.id)) return false;
      if (!matchesEquipment(ex)) return false;
      if (!matchesSearch(ex)) return false;
      return true;
    });
  }, [
    activeTab,
    catalog,
    currentExercise,
    equipmentFilter,
    excludedIds,
    existingSet,
    otherExercisesInWorkout,
    preferredEquipments,
    searchQuery,
  ]);

  if (!open || typeof document === 'undefined') {
    return null;
  }

  const modalTitle =
    mode === 'replace' && currentExercise
      ? formatCleanPickerExerciseName(currentExercise) || currentExercise.name
      : 'Hareket Ekle';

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
        className="modal-box flex max-h-[86vh] w-full max-w-[440px] flex-col overflow-hidden rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] text-[#F8FAFC] focus:outline-none"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[rgba(255,255,255,0.06)] px-4 py-3">
          <h2
            id={titleId}
            className="m-0 min-w-0 truncate whitespace-nowrap text-[14px] font-semibold text-[#F8FAFC]"
          >
            {modalTitle}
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

        {/* Tabs & Filters */}
        <div className="flex flex-col gap-2.5 border-b border-[rgba(255,255,255,0.06)] px-4 py-2.5">
          <div
            role="tablist"
            aria-label="Alternatif Seçimi"
            className="grid grid-cols-2 gap-1 rounded-lg bg-[#121024] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'same_muscle'}
              disabled={!currentExercise}
              onClick={() => setActiveTab('same_muscle')}
              className={`h-[32px] rounded-md px-2 text-[12px] font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6] disabled:cursor-not-allowed disabled:opacity-45 ${
                activeTab === 'same_muscle'
                  ? 'bg-[#6D28D9] text-[#FFFFFF]'
                  : 'bg-transparent text-[#CBD5E1] hover:text-[#F8FAFC]'
              }`}
            >
              Aynı Bölge
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'all'}
              onClick={() => setActiveTab('all')}
              className={`h-[32px] rounded-md px-2 text-[12px] font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6] ${
                activeTab === 'all'
                  ? 'bg-[#6D28D9] text-[#FFFFFF]'
                  : 'bg-transparent text-[#CBD5E1] hover:text-[#F8FAFC]'
              }`}
            >
              Tümü
            </button>
          </div>

          {activeTab === 'all' ? (
            <input
              type="search"
              aria-label="Hareket ara"
              placeholder="Hareket ara..."
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              className="h-[36px] w-full rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#121024] px-3 text-[13px] text-[#F8FAFC] placeholder:text-[#94A3B8] focus:border-[#8B5CF6] focus:outline-none"
            />
          ) : null}

          <div
            role="group"
            aria-label="Ekipman Filtresi"
            className="flex min-w-0 items-center gap-1.5 overflow-x-auto pb-0.5"
          >
            {PICKER_EQUIPMENT_CHIPS.map((chip) => {
              const selected = equipmentFilter === chip.key;
              return (
                <button
                  key={chip.key}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setEquipmentFilter(chip.key)}
                  className={`h-[30px] shrink-0 rounded-full border px-3 text-[11px] font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6] ${
                    selected
                      ? 'border-[#8B5CF6] bg-[#6D28D9] text-[#FFFFFF]'
                      : 'border-[rgba(167,139,250,0.18)] bg-[#121024] text-[#CBD5E1] hover:border-[rgba(167,139,250,0.38)]'
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Exercise List */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-1">
          {filteredExercises.length === 0 ? (
            <div className="flex flex-col items-center gap-2.5 py-8 text-center">
              <p className="m-0 text-[13px] font-medium text-[#F8FAFC]">
                Bu filtrede uygun hareket yok
              </p>
              <div className="flex items-center gap-2">
                {equipmentFilter !== 'all' ? (
                  <button
                    type="button"
                    onClick={() => setEquipmentFilter('all')}
                    className="h-[34px] rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#121024] px-3 text-[12px] font-medium text-[#F8FAFC] hover:border-[rgba(167,139,250,0.38)]"
                  >
                    Ekipmanı Sıfırla
                  </button>
                ) : null}
                {activeTab === 'same_muscle' ? (
                  <button
                    type="button"
                    onClick={() => setActiveTab('all')}
                    className="h-[34px] rounded-lg border-0 bg-[#6D28D9] px-3 text-[12px] font-semibold text-[#FFFFFF] hover:opacity-90"
                  >
                    Tümünü Aç
                  </button>
                ) : null}
              </div>
            </div>
          ) : (
            <div className="flex flex-col">
              {filteredExercises.map((ex, index) => {
                const cleanName = formatCleanPickerExerciseName(ex) || ex.name;
                const muscleLabel =
                  formatMainMusclesText(ex.primaryMuscles) || ex.muscle || 'Genel';
                const equipLabel = formatExerciseEquipmentText(ex) || 'Vücut Ağırlığı';
                return (
                  <div
                    key={ex.id}
                    data-picker-ex-id={ex.id}
                    className={`flex items-center justify-between gap-2.5 py-2.5 ${
                      index < filteredExercises.length - 1
                        ? 'border-b border-[rgba(255,255,255,0.06)]'
                        : ''
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                      <PickerThumbnail exercise={ex} catalog={catalog} alt={cleanName} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate whitespace-nowrap text-[13px] font-semibold text-[#F8FAFC]">
                          {cleanName}
                        </div>
                        <div className="truncate whitespace-nowrap text-[11px] text-[#94A3B8]">
                          {muscleLabel} • {equipLabel}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelect(ex)}
                      className="inline-flex h-[32px] shrink-0 items-center justify-center rounded-lg border-0 bg-[#6D28D9] px-3 text-[12px] font-semibold whitespace-nowrap text-[#FFFFFF] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6]"
                    >
                      {mode === 'replace' ? 'Seç' : 'Ekle'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
