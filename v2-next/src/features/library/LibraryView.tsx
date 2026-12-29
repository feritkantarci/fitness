'use client';

import dynamic from 'next/dynamic';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { InfoModal } from '@/components/shell/InfoModal';
import { customProgramsRepository } from '@/data/catalog/custom-programs-repository';
import { excludedExercisesRepository } from '@/data/catalog/excluded-exercises-repository';
import { masterCatalogRepository } from '@/data/catalog/master-catalog-repository';
import {
  ALL_EQUIPMENT_KEYS,
  applyExerciseOverrides,
  EQUIPMENT_DISPLAY_NAMES,
  filterExercisesByLibraryCriteria,
  getBaseExercises,
  paginateExercises,
  type CatalogExercise,
  type ExerciseOverride,
} from '@/domain/catalog/catalog';
import {
  getClassicPrograms,
  type CustomProgram,
} from '@/domain/catalog/classic-programs';
import type { LibraryGroup } from '@/domain/catalog/unit-classifier';
import { useOptionalAuth } from '@/features/auth/AuthContext';
import type { AdminExerciseEditModalProps } from './AdminExerciseEditModal';
import { ExerciseCard } from './ExerciseCard';
import { ExerciseDetailModal } from './ExerciseDetailModal';
import { ProgramsPanel } from './ProgramsPanel';

const LazyAdminExerciseEditModal = dynamic<AdminExerciseEditModalProps>(
  () => import('@/features/library/AdminExerciseEditModal'),
  { ssr: false }
);

export type LibraryTopTab = LibraryGroup | 'programs';

const TOP_TABS: ReadonlyArray<{ id: LibraryTopTab; label: string }> = [
  { id: 'fitness', label: 'Fitness' },
  { id: 'functional', label: 'Fonksiyonel' },
  { id: 'cardio', label: 'Kardiyo' },
  { id: 'programs', label: 'Programlar' },
];

const PAGE_SIZE = 6;
const GUEST_EXCLUSION_UID = 'guest';

export interface LibraryViewProps {
  masterCatalogRepo?: Pick<
    typeof masterCatalogRepository,
    'loadHydratedCatalog' | 'publishExerciseOverride'
  >;
  excludedRepo?: Pick<
    typeof excludedExercisesRepository,
    'readExcludedIds' | 'hydrateExcludedIdsFromCloud' | 'toggleExcludedExercise'
  >;
  programsRepo?: Pick<
    typeof customProgramsRepository,
    'listCustomPrograms' | 'saveCustomProgram' | 'deleteCustomProgram'
  >;
  AdminEditModalComponent?: React.ComponentType<AdminExerciseEditModalProps>;
  initialTab?: LibraryTopTab;
}

export function LibraryView({
  masterCatalogRepo = masterCatalogRepository,
  excludedRepo = excludedExercisesRepository,
  programsRepo = customProgramsRepository,
  AdminEditModalComponent,
  initialTab = 'fitness',
}: LibraryViewProps): React.ReactElement {
  const auth = useOptionalAuth();
  const isAuthenticated = auth?.status === 'authenticated' && Boolean(auth.user);
  const appUid = isAuthenticated ? (auth?.user?.appUid ?? '') : '';
  const effectiveExclusionUid = appUid || GUEST_EXCLUSION_UID;
  const isAdmin = Boolean(auth?.isAdmin && isAuthenticated);
  const isShadowMode = auth?.isShadowMode ?? true;

  const [activeTab, setActiveTab] = useState<LibraryTopTab>(initialTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [equipmentFilter, setEquipmentFilter] = useState<string>('all');
  const [showHiddenOnly, setShowHiddenOnly] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  const [catalog, setCatalog] = useState<CatalogExercise[]>(() =>
    applyExerciseOverrides(getBaseExercises(), null)
  );
  const [overridesMap, setOverridesMap] = useState<Record<string, ExerciseOverride>>({});
  const [excludedIds, setExcludedIds] = useState<string[]>(() =>
    excludedRepo.readExcludedIds(effectiveExclusionUid)
  );

  const [customPrograms, setCustomPrograms] = useState<CustomProgram[]>([]);
  const [savingProgramId, setSavingProgramId] = useState<string | null>(null);
  const [programStatusMessage, setProgramStatusMessage] = useState<string | null>(null);
  const [programErrorMessage, setProgramErrorMessage] = useState<string | null>(null);

  const [detailExercise, setDetailExercise] = useState<CatalogExercise | null>(null);
  const [editingExercise, setEditingExercise] = useState<CatalogExercise | null>(null);

  const classicPrograms = useMemo(() => getClassicPrograms(), []);

  // Hydrate master catalog (24h cached cloud overrides)
  useEffect(() => {
    let active = true;
    void masterCatalogRepo
      .loadHydratedCatalog()
      .then((res) => {
        if (!active) return;
        setCatalog(res.exercises);
        setOverridesMap(res.overrides);
      })
      .catch(() => {
        // Keep immutable SSOT catalog cleanly on transient errors.
      });
    return () => {
      active = false;
    };
  }, [masterCatalogRepo]);

  // Sync exclusions & custom programs when active user identity changes (T70)
  useEffect(() => {
    let active = true;
    setEditingExercise(null);
    setProgramStatusMessage(null);
    setProgramErrorMessage(null);

    const localIds = excludedRepo.readExcludedIds(effectiveExclusionUid);
    setExcludedIds(localIds);

    if (!appUid) {
      setCustomPrograms([]);
      return () => {
        active = false;
      };
    }

    void excludedRepo
      .hydrateExcludedIdsFromCloud(appUid)
      .then((hydratedIds) => {
        if (active) setExcludedIds(hydratedIds);
      })
      .catch(() => {});

    void programsRepo
      .listCustomPrograms(appUid)
      .then((list) => {
        if (active) setCustomPrograms(list);
      })
      .catch(() => {
        if (active) setCustomPrograms([]);
      });

    return () => {
      active = false;
    };
  }, [appUid, effectiveExclusionUid, excludedRepo, programsRepo]);

  // Close admin editor immediately if admin status is revoked
  useEffect(() => {
    if (!isAdmin) {
      setEditingExercise(null);
    }
  }, [isAdmin]);

  const handleTabChange = (tab: LibraryTopTab): void => {
    setActiveTab(tab);
    setCurrentPage(1);
  };

  const handleSearchChange = (value: string): void => {
    setSearchQuery(value);
    setCurrentPage(1);
  };

  const handleEquipmentChange = (eq: string): void => {
    setEquipmentFilter(eq);
    setCurrentPage(1);
  };

  const handleToggleHiddenFilter = (): void => {
    setShowHiddenOnly((prev) => !prev);
    setCurrentPage(1);
  };

  const handleResetFilters = (): void => {
    setSearchQuery('');
    setEquipmentFilter('all');
    setShowHiddenOnly(false);
    setCurrentPage(1);
  };

  const handleToggleExclude = useCallback(
    async (exerciseId: string): Promise<void> => {
      const next = await excludedRepo.toggleExcludedExercise(
        effectiveExclusionUid,
        exerciseId,
        {
          syncCloud: Boolean(appUid) && !isShadowMode,
        }
      );
      setExcludedIds(next);
    },
    [appUid, effectiveExclusionUid, excludedRepo, isShadowMode]
  );

  const handleSaveProgram = useCallback(
    async (program: CustomProgram, mode: 'overwrite' | 'save_as'): Promise<void> => {
      if (!appUid || isShadowMode) return;
      setSavingProgramId(program.id);
      setProgramErrorMessage(null);
      setProgramStatusMessage(null);
      try {
        const nextList = await programsRepo.saveCustomProgram(appUid, program, mode);
        setCustomPrograms(nextList);
        setProgramStatusMessage(
          mode === 'save_as'
            ? 'Program yeni kopya olarak kaydedildi.'
            : 'Program güncellendi.'
        );
      } catch (err) {
        setProgramErrorMessage(
          err instanceof Error ? err.message : 'Program kaydedilemedi.'
        );
      } finally {
        setSavingProgramId(null);
      }
    },
    [appUid, isShadowMode, programsRepo]
  );

  const handleDeleteProgram = useCallback(
    async (programId: string): Promise<void> => {
      if (!appUid || isShadowMode) return;
      setSavingProgramId(programId);
      setProgramErrorMessage(null);
      setProgramStatusMessage(null);
      try {
        const nextList = await programsRepo.deleteCustomProgram(appUid, programId);
        setCustomPrograms(nextList);
        setProgramStatusMessage('Program silindi.');
      } catch (err) {
        setProgramErrorMessage(
          err instanceof Error ? err.message : 'Program silinemedi.'
        );
      } finally {
        setSavingProgramId(null);
      }
    },
    [appUid, isShadowMode, programsRepo]
  );

  const handleSaveAdminEdit = useCallback(
    async (exerciseId: string, override: ExerciseOverride): Promise<void> => {
      if (!isAdmin || !appUid) return;
      await masterCatalogRepo.publishExerciseOverride(appUid, exerciseId, override);
      const refreshed = await masterCatalogRepo.loadHydratedCatalog({
        forceRefresh: true,
      });
      setCatalog(refreshed.exercises);
      setOverridesMap(refreshed.overrides);
    },
    [appUid, isAdmin, masterCatalogRepo]
  );

  const excludedSet = useMemo(() => new Set(excludedIds), [excludedIds]);

  const filteredExercises = useMemo(() => {
    if (activeTab === 'programs') return [];
    return filterExercisesByLibraryCriteria(catalog, {
      group: activeTab,
      search: searchQuery,
      equipment: equipmentFilter,
      excludedIds: excludedSet,
      showHiddenOnly,
    });
  }, [activeTab, catalog, equipmentFilter, excludedSet, searchQuery, showHiddenOnly]);

  const paginated = useMemo(
    () => paginateExercises(filteredExercises, currentPage, PAGE_SIZE),
    [currentPage, filteredExercises]
  );

  const EditModalComponent = AdminEditModalComponent ?? LazyAdminExerciseEditModal;

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            aria-hidden="true"
            className="inline-block h-[7px] w-[7px] shrink-0 rounded-full bg-[#8B5CF6]"
          />
          <h1 className="m-0 truncate whitespace-nowrap text-[15px] font-semibold text-[#F8FAFC]">
            Egzersiz Kütüphanesi
          </h1>
        </div>
        <InfoModal title="Egzersiz Kütüphanesi" label="Kütüphane bilgisi">
          <div className="flex flex-col">
            <div className="border-b border-[rgba(255,255,255,0.06)] py-2">
              <strong className="text-[#F8FAFC]">Gruplar:</strong> Fitness, Fonksiyonel ve Kardiyo
              sekmeleri arasında geçiş yapın.
            </div>
            <div className="border-b border-[rgba(255,255,255,0.06)] py-2">
              <strong className="text-[#F8FAFC]">Gizle / Geri Al:</strong> İstenmeyen hareketleri
              kişisel listenizden gizleyip istediğiniz an geri açabilirsiniz.
            </div>
            <div className="pt-2">
              <strong className="text-[#F8FAFC]">Programlar:</strong> Klasik şablonları Farklı
              Kaydet ile düzenleyip kaydedebilirsiniz.
            </div>
          </div>
        </InfoModal>
      </div>

      <div
        role="tablist"
        aria-label="Kütüphane bölümleri"
        className="grid grid-cols-4 gap-1 rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#121024] p-1"
      >
        {TOP_TABS.map((tab) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => handleTabChange(tab.id)}
              className={
                isSelected
                  ? 'h-[34px] rounded-lg border-0 bg-[#6D28D9] px-1 text-[12px] font-semibold whitespace-nowrap text-[#FFFFFF] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#8B5CF6]'
                  : 'h-[34px] rounded-lg border-0 bg-transparent px-1 text-[12px] font-medium whitespace-nowrap text-[#CBD5E1] hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#8B5CF6]'
              }
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'programs' ? (
        <ProgramsPanel
          catalog={catalog}
          customPrograms={customPrograms}
          classicPrograms={classicPrograms}
          isAuthenticated={isAuthenticated}
          isShadowMode={isShadowMode}
          savingProgramId={savingProgramId}
          statusMessage={programStatusMessage}
          errorMessage={programErrorMessage}
          onSaveProgram={handleSaveProgram}
          onDeleteProgram={handleDeleteProgram}
        />
      ) : (
        <>
          <div className="flex flex-col gap-2.5 rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] p-3">
            <div className="flex items-center gap-2">
              <input
                type="search"
                aria-label="Egzersiz ara"
                placeholder="Hareket, kas veya ekipman ara"
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                className="h-[38px] min-w-0 flex-1 rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#121024] px-3 text-[13px] text-[#F8FAFC] placeholder:text-[#94A3B8] focus:border-[#8B5CF6] focus:outline-none"
              />
              <button
                type="button"
                aria-pressed={showHiddenOnly}
                onClick={handleToggleHiddenFilter}
                className={
                  showHiddenOnly
                    ? 'inline-flex h-[38px] shrink-0 items-center justify-center rounded-lg border-0 bg-[#6D28D9] px-3 text-[12px] font-semibold whitespace-nowrap text-[#FFFFFF]'
                    : 'inline-flex h-[38px] shrink-0 items-center justify-center rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#121024] px-3 text-[12px] font-medium whitespace-nowrap text-[#CBD5E1] hover:border-[rgba(167,139,250,0.38)]'
                }
              >
                {excludedIds.length > 0
                  ? `Gizlenenler (${excludedIds.length})`
                  : 'Gizlenenler'}
              </button>
            </div>

            <div
              role="group"
              aria-label="Ekipman filtresi"
              className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
            >
              <button
                type="button"
                aria-pressed={equipmentFilter === 'all'}
                onClick={() => handleEquipmentChange('all')}
                className={
                  equipmentFilter === 'all'
                    ? 'inline-flex h-[30px] shrink-0 items-center justify-center rounded-md border-0 bg-[#6D28D9] px-2.5 text-[11px] font-semibold whitespace-nowrap text-[#FFFFFF]'
                    : 'inline-flex h-[30px] shrink-0 items-center justify-center rounded-md border border-[rgba(167,139,250,0.18)] bg-[#121024] px-2.5 text-[11px] font-medium whitespace-nowrap text-[#CBD5E1]'
                }
              >
                Tümü
              </button>
              {ALL_EQUIPMENT_KEYS.map((eqKey) => {
                const active = equipmentFilter === eqKey;
                return (
                  <button
                    key={eqKey}
                    type="button"
                    data-equipment={eqKey}
                    aria-pressed={active}
                    onClick={() => handleEquipmentChange(eqKey)}
                    className={
                      active
                        ? 'inline-flex h-[30px] shrink-0 items-center justify-center rounded-md border-0 bg-[#6D28D9] px-2.5 text-[11px] font-semibold whitespace-nowrap text-[#FFFFFF]'
                        : 'inline-flex h-[30px] shrink-0 items-center justify-center rounded-md border border-[rgba(167,139,250,0.18)] bg-[#121024] px-2.5 text-[11px] font-medium whitespace-nowrap text-[#CBD5E1]'
                    }
                  >
                    {EQUIPMENT_DISPLAY_NAMES[eqKey] ?? eqKey}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 px-0.5 text-[12px] text-[#94A3B8]">
            <span>{paginated.totalItems} hareket</span>
            <span>
              Sayfa {paginated.page} / {paginated.totalPages}
            </span>
          </div>

          {paginated.items.length > 0 ? (
            <div className="flex flex-col gap-3">
              {paginated.items.map((ex) => (
                <ExerciseCard
                  key={ex.id}
                  exercise={ex}
                  isExcluded={excludedSet.has(ex.id)}
                  isAdmin={isAdmin}
                  isEdited={Boolean(isAdmin && overridesMap[ex.id])}
                  onOpenDetail={setDetailExercise}
                  onToggleExclude={(id) => void handleToggleExclude(id)}
                  onOpenAdminEdit={isAdmin ? setEditingExercise : undefined}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] px-4 py-5 text-center">
              <p className="m-0 text-[13px] text-[#CBD5E1]">
                {showHiddenOnly
                  ? 'Gizlenen hareket bulunmuyor.'
                  : 'Aramanıza uygun hareket bulunamadı.'}
              </p>
              {!showHiddenOnly ? (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="mt-3 inline-flex h-[34px] items-center justify-center rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#121024] px-3.5 text-[12px] font-medium text-[#F8FAFC]"
                >
                  Filtreleri Sıfırla
                </button>
              ) : null}
            </div>
          )}

          <div className="flex items-center justify-between gap-3 pt-1">
            <button
              type="button"
              disabled={paginated.page <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="inline-flex h-[36px] min-w-[92px] items-center justify-center rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#181530] px-3.5 text-[12px] font-medium text-[#F8FAFC] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Önceki
            </button>
            <span className="text-[12px] font-medium text-[#CBD5E1]">
              {paginated.page} / {paginated.totalPages}
            </span>
            <button
              type="button"
              disabled={paginated.page >= paginated.totalPages}
              onClick={() =>
                setCurrentPage((p) => Math.min(paginated.totalPages, p + 1))
              }
              className="inline-flex h-[36px] min-w-[92px] items-center justify-center rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#181530] px-3.5 text-[12px] font-medium text-[#F8FAFC] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Sonraki
            </button>
          </div>
        </>
      )}

      <ExerciseDetailModal
        exercise={detailExercise}
        isExcluded={detailExercise ? excludedSet.has(detailExercise.id) : false}
        onClose={() => setDetailExercise(null)}
        onToggleExclude={(id) => void handleToggleExclude(id)}
      />

      {isAdmin && editingExercise ? (
        <EditModalComponent
          exercise={editingExercise}
          isShadowMode={isShadowMode}
          onClose={() => setEditingExercise(null)}
          onSave={handleSaveAdminEdit}
        />
      ) : null}
    </div>
  );
}
