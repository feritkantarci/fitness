'use client';

import React, { useMemo, useState } from 'react';
import { ExerciseMediaFrame } from '@/components/ExerciseMediaFrame';
import type { CatalogExercise } from '@/domain/catalog/catalog';
import {
  normalizeProgramExerciseItem,
  type ClassicProgram,
  type CustomProgram,
  type ProgramExerciseItem,
  type ProgramScheme,
} from '@/domain/catalog/classic-programs';

export interface ProgramsPanelProps {
  catalog: readonly CatalogExercise[];
  customPrograms: readonly CustomProgram[];
  classicPrograms: readonly ClassicProgram[];
  isAuthenticated: boolean;
  isShadowMode: boolean;
  savingProgramId: string | null;
  statusMessage: string | null;
  errorMessage: string | null;
  onSaveProgram: (
    program: CustomProgram,
    mode: 'overwrite' | 'save_as'
  ) => Promise<void>;
  onDeleteProgram: (programId: string) => Promise<void>;
}

interface ProgramDraft {
  id: string;
  title: string;
  split: string;
  style: string;
  scheme: ProgramScheme;
  duration: number;
  exercises: ProgramExerciseItem[];
  isClassic: boolean;
}

function createDraftFromProgram(
  prog: CustomProgram | ClassicProgram
): ProgramDraft {
  const isClassic = 'isClassic' in prog && prog.isClassic === true;
  return {
    id: prog.id,
    title: prog.title,
    split: prog.split ?? 'custom',
    style: prog.style ?? 'superset',
    scheme: prog.scheme ? { ...prog.scheme } : { sets: 3, reps: '8-12', rest: 60 },
    duration: prog.duration ?? 45,
    exercises: prog.exercises.map((item) => ({
      ...item,
      primaryMuscles: [...item.primaryMuscles],
      secondaryMuscles: [...item.secondaryMuscles],
    })),
    isClassic,
  };
}

function buildCustomProgramFromDraft(draft: ProgramDraft): CustomProgram {
  return {
    id: draft.id,
    title: draft.title.trim() || 'Kayıtlı Program',
    split: draft.split,
    style: draft.style,
    scheme: { ...draft.scheme },
    duration: Math.max(10, draft.exercises.length * 7),
    exercises: draft.exercises.map((item) => ({
      ...item,
      sets: item.metricMode === 'cardio_min' ? 1 : item.targetSets,
    })),
    isCustom: true,
    updatedAt: Date.now(),
  };
}

function getUnitTag(item: ProgramExerciseItem): string {
  if (item.metricMode === 'cardio_min') return 'dk';
  if (item.metricMode === 'time_sec') return 'sn';
  return 'tekrar';
}

export function ProgramsPanel({
  catalog,
  customPrograms,
  classicPrograms,
  isAuthenticated,
  isShadowMode,
  savingProgramId,
  statusMessage,
  errorMessage,
  onSaveProgram,
  onDeleteProgram,
}: ProgramsPanelProps): React.ReactElement {
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [drafts, setDrafts] = useState<Record<string, ProgramDraft>>({});
  const [addSelections, setAddSelections] = useState<Record<string, string>>({});

  const defaultCatalogExId = catalog[0]?.id ?? '';

  const sortedCatalog = useMemo(
    () => [...catalog].sort((a, b) => a.name.localeCompare(b.name, 'tr')),
    [catalog]
  );

  const toggleExpand = (prog: CustomProgram | ClassicProgram): void => {
    setExpandedIds((prev) => {
      const nextOpen = !prev[prog.id];
      if (nextOpen) {
        setDrafts((curr) =>
          curr[prog.id]
            ? curr
            : { ...curr, [prog.id]: createDraftFromProgram(prog) }
        );
      }
      return { ...prev, [prog.id]: nextOpen };
    });
  };

  const updateDraft = (
    prog: CustomProgram | ClassicProgram,
    updater: (draft: ProgramDraft) => ProgramDraft
  ): void => {
    setDrafts((curr) => {
      const base = curr[prog.id] ?? createDraftFromProgram(prog);
      return { ...curr, [prog.id]: updater(base) };
    });
  };

  const moveExercise = (
    prog: CustomProgram | ClassicProgram,
    index: number,
    delta: -1 | 1
  ): void => {
    updateDraft(prog, (draft) => {
      const nextIdx = index + delta;
      if (nextIdx < 0 || nextIdx >= draft.exercises.length) return draft;
      const nextExercises = [...draft.exercises];
      const [moved] = nextExercises.splice(index, 1);
      if (!moved) return draft;
      nextExercises.splice(nextIdx, 0, moved);
      return { ...draft, exercises: nextExercises };
    });
  };

  const removeExercise = (
    prog: CustomProgram | ClassicProgram,
    index: number
  ): void => {
    updateDraft(prog, (draft) => ({
      ...draft,
      exercises: draft.exercises.filter((_, idx) => idx !== index),
    }));
  };

  const addExercise = (prog: CustomProgram | ClassicProgram): void => {
    const selectedId = addSelections[prog.id] || defaultCatalogExId;
    if (!selectedId) return;
    updateDraft(prog, (draft) => {
      const item = normalizeProgramExerciseItem(
        {
          id: selectedId,
          targetSets: draft.scheme.sets,
          targetReps: draft.scheme.reps,
        },
        draft.scheme,
        catalog
      );
      if (!item) return draft;
      return { ...draft, exercises: [...draft.exercises, item] };
    });
  };

  const renderProgramCard = (prog: CustomProgram | ClassicProgram): React.ReactElement => {
    const isClassic = 'isClassic' in prog && prog.isClassic === true;
    const isExpanded = Boolean(expandedIds[prog.id]);
    const draft = drafts[prog.id] ?? createDraftFromProgram(prog);
    const isSaving = savingProgramId === prog.id;
    const cloudWriteBlocked = !isAuthenticated || isShadowMode;
    const canSave = !cloudWriteBlocked && !isSaving && draft.exercises.length > 0 && draft.title.trim().length > 0;

    return (
      <article
        key={prog.id}
        data-testid={`lib-prog-card-${prog.id}`}
        className="overflow-hidden rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530]"
      >
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="inline-block h-[7px] w-[7px] shrink-0 rounded-full"
                style={{ backgroundColor: isClassic ? '#94A3B8' : '#8B5CF6' }}
              />
              <h3 className="m-0 min-w-0 truncate whitespace-nowrap text-[14px] font-semibold text-[#F8FAFC]">
                {prog.title}
              </h3>
            </div>
            <div className="mt-1 text-[12px] text-[#94A3B8]">
              {prog.exercises.length} Hareket • {prog.duration ?? 45} Dk
            </div>
          </div>

          <button
            type="button"
            aria-expanded={isExpanded}
            onClick={() => toggleExpand(prog)}
            className="inline-flex h-[32px] shrink-0 items-center justify-center rounded-md border-0 bg-transparent px-2 text-[12px] font-semibold whitespace-nowrap text-[#CBD5E1] transition-colors hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6]"
          >
            {isExpanded ? 'Gizle' : 'Göster'}
          </button>
        </div>

        {isExpanded ? (
          <div
            data-testid={`lib-prog-drawer-${prog.id}`}
            className="border-t border-[rgba(255,255,255,0.06)] bg-[#121024] px-4 py-3"
          >
            <div className="pb-3">
              <label
                htmlFor={`prog-title-${prog.id}`}
                className="mb-1.5 block text-[11px] font-medium text-[#94A3B8]"
              >
                Program Adı
              </label>
              <input
                id={`prog-title-${prog.id}`}
                type="text"
                aria-label="Program Adı"
                maxLength={160}
                value={draft.title}
                onChange={(e) =>
                  updateDraft(prog, (d) => ({ ...d, title: e.target.value }))
                }
                className="h-[36px] w-full rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#181530] px-3 text-[13px] text-[#F8FAFC] focus:border-[#8B5CF6] focus:outline-none"
              />
            </div>

            <div className="flex flex-col">
              {draft.exercises.map((item, idx) => (
                <div
                  key={`${item.id}_${idx}`}
                  className="flex flex-col gap-2 border-t border-[rgba(255,255,255,0.06)] py-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                      <ExerciseMediaFrame
                        exercise={item}
                        catalog={catalog}
                        alt={item.name}
                        variant="thumb"
                      />
                      <span className="min-w-0 truncate text-[13px] font-medium text-[#F8FAFC]">
                        {idx + 1}. {item.name}
                      </span>
                    </div>
                    <span className="shrink-0 text-[11px] text-[#94A3B8]">
                      {getUnitTag(item)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={1}
                        max={20}
                        aria-label={`${item.name} set sayısı`}
                        disabled={item.metricMode === 'cardio_min'}
                        value={item.metricMode === 'cardio_min' ? 1 : item.targetSets}
                        onChange={(e) => {
                          const parsed = Math.max(
                            1,
                            Math.min(20, Math.round(Number(e.target.value) || 1))
                          );
                          updateDraft(prog, (d) => ({
                            ...d,
                            exercises: d.exercises.map((ex, i) =>
                              i === idx ? { ...ex, targetSets: parsed, sets: parsed } : ex
                            ),
                          }));
                        }}
                        className="h-[30px] w-[54px] rounded-md border border-[rgba(167,139,250,0.18)] bg-[#181530] px-2 text-center text-[12px] text-[#F8FAFC] disabled:opacity-50"
                      />
                      <span className="text-[11px] text-[#94A3B8]">set</span>
                      <input
                        type="text"
                        maxLength={32}
                        aria-label={`${item.name} hedef`}
                        value={item.targetReps}
                        onChange={(e) => {
                          const val = e.target.value;
                          updateDraft(prog, (d) => ({
                            ...d,
                            exercises: d.exercises.map((ex, i) =>
                              i === idx ? { ...ex, targetReps: val } : ex
                            ),
                          }));
                        }}
                        className="h-[30px] w-[86px] rounded-md border border-[rgba(167,139,250,0.18)] bg-[#181530] px-2 text-[12px] text-[#F8FAFC]"
                      />
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`${item.name} yukarı taşı`}
                        disabled={idx === 0}
                        onClick={() => moveExercise(prog, idx, -1)}
                        className="inline-flex h-[28px] items-center justify-center rounded-md border border-[rgba(167,139,250,0.18)] bg-[#181530] px-2 text-[11px] text-[#CBD5E1] disabled:opacity-40"
                      >
                        Yukarı
                      </button>
                      <button
                        type="button"
                        aria-label={`${item.name} aşağı taşı`}
                        disabled={idx === draft.exercises.length - 1}
                        onClick={() => moveExercise(prog, idx, 1)}
                        className="inline-flex h-[28px] items-center justify-center rounded-md border border-[rgba(167,139,250,0.18)] bg-[#181530] px-2 text-[11px] text-[#CBD5E1] disabled:opacity-40"
                      >
                        Aşağı
                      </button>
                      <button
                        type="button"
                        aria-label={`${item.name} çıkar`}
                        onClick={() => removeExercise(prog, idx)}
                        className="inline-flex h-[28px] items-center justify-center rounded-md border border-[rgba(248,113,113,0.3)] bg-[#181530] px-2 text-[11px] text-[#FCA5A5]"
                      >
                        Çıkar
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-1 flex items-center gap-2 border-t border-[rgba(255,255,255,0.06)] pt-3">
              <select
                aria-label="Egzersiz Ekle"
                value={addSelections[prog.id] ?? defaultCatalogExId}
                onChange={(e) =>
                  setAddSelections((curr) => ({ ...curr, [prog.id]: e.target.value }))
                }
                className="h-[34px] min-w-0 flex-1 rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#181530] px-2.5 text-[12px] text-[#F8FAFC]"
              >
                {sortedCatalog.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => addExercise(prog)}
                className="inline-flex h-[34px] shrink-0 items-center justify-center rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#181530] px-3 text-[12px] font-medium whitespace-nowrap text-[#F8FAFC] hover:border-[rgba(167,139,250,0.38)]"
              >
                + Ekle
              </button>
            </div>

            {!isAuthenticated ? (
              <p className="mt-3 mb-0 border-t border-[rgba(255,255,255,0.06)] pt-2.5 text-[12px] text-[#CBD5E1]">
                Bulut kaydı için giriş yapın.
              </p>
            ) : isShadowMode ? (
              <p className="mt-3 mb-0 border-t border-[rgba(255,255,255,0.06)] pt-2.5 text-[12px] text-[#CBD5E1]">
                Salt-Okunur Doğrulama Modu aktif — bulut kaydı kapalı.
              </p>
            ) : null}

            <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-[rgba(255,255,255,0.06)] pt-3">
              {!isClassic ? (
                <>
                  <button
                    type="button"
                    disabled={cloudWriteBlocked || isSaving}
                    onClick={() => void onDeleteProgram(prog.id)}
                    className="inline-flex h-[34px] items-center justify-center rounded-lg border border-[rgba(248,113,113,0.3)] bg-[#181530] px-3 text-[12px] font-medium whitespace-nowrap text-[#FCA5A5] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    Sil
                  </button>
                  <button
                    type="button"
                    disabled={!canSave}
                    onClick={() =>
                      void onSaveProgram(buildCustomProgramFromDraft(draft), 'overwrite')
                    }
                    className="inline-flex h-[34px] items-center justify-center rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#181530] px-3.5 text-[12px] font-semibold whitespace-nowrap text-[#F8FAFC] hover:border-[rgba(167,139,250,0.38)] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    Üstüne Yaz
                  </button>
                </>
              ) : null}

              <button
                type="button"
                disabled={!canSave}
                onClick={() =>
                  void onSaveProgram(buildCustomProgramFromDraft(draft), 'save_as')
                }
                className="inline-flex h-[34px] items-center justify-center rounded-lg border-0 bg-[#6D28D9] px-3.5 text-[12px] font-semibold whitespace-nowrap text-[#FFFFFF] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
              >
                Farklı Kaydet
              </button>
            </div>
          </div>
        ) : null}
      </article>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      {errorMessage ? (
        <div
          role="alert"
          className="rounded-xl border border-[rgba(248,113,113,0.35)] bg-[#181530] px-4 py-2.5 text-[12px] text-[#FCA5A5]"
        >
          {errorMessage}
        </div>
      ) : null}
      {statusMessage ? (
        <div
          role="status"
          className="rounded-xl border border-[rgba(167,139,250,0.28)] bg-[#181530] px-4 py-2.5 text-[12px] text-[#F8FAFC]"
        >
          {statusMessage}
        </div>
      ) : null}

      <section className="flex flex-col gap-2.5">
        <h2 className="m-0 whitespace-nowrap text-[13px] font-semibold text-[#CBD5E1]">
          Programlarım
        </h2>
        {customPrograms.length > 0 ? (
          customPrograms.map((prog) => renderProgramCard(prog))
        ) : (
          <div className="rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] px-4 py-3 text-[12px] text-[#94A3B8]">
            Kayıtlı özel programınız yok. Klasik şablonlardan Farklı Kaydet ile oluşturabilirsiniz.
          </div>
        )}
      </section>

      <section className="flex flex-col gap-2.5">
        <h2 className="m-0 whitespace-nowrap text-[13px] font-semibold text-[#CBD5E1]">
          Klasik Şablonlar
        </h2>
        {classicPrograms.map((tpl) => renderProgramCard(tpl))}
      </section>
    </div>
  );
}
