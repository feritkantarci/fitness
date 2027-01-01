import { doc, getDoc, setDoc } from 'firebase/firestore';
import { authRepository, type UserRoleInfo } from '@/data/firebase/auth-repository';
import { getFirebaseServices } from '@/data/firebase/client';
import {
  applyExerciseOverrides,
  cleanExerciseMediaPath,
  getBaseExercises,
  LIB_MAIN_MUSCLE_KEY_SET,
  RETIRED_CATALOG_EXERCISE_IDS,
  type CatalogExercise,
  type ExerciseOverride,
} from '@/domain/catalog/catalog';
import {
  getLibraryGroup,
  isExerciseBodyweight,
  isExerciseCardioMinutes,
  isExerciseTimeBased,
} from '@/domain/catalog/unit-classifier';
import { dropUndefinedKeys } from '@/domain/customs/drop-undefined';
import { stripForbiddenCloudSecrets } from '@/lib/non-destructive-merge';
import {
  assertCloudWriteAllowed,
  type WriteGuardConfig,
} from '@/lib/write-guard';

export const MASTER_CATALOG_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
export const V2_MASTER_CATALOG_CACHE_KEY = 'v2:master_catalog_cache_v1';
export const BUNDLED_CATALOG_MIN_VERSION = 392;

const PROTO_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const RETIRED_ID_SET = new Set<string>(RETIRED_CATALOG_EXERCISE_IDS);
const VALID_EQUIPMENTS = new Set([
  'dumbbell',
  'bench',
  'kettlebell',
  'barbell',
  'plate',
  'pullup_bar',
  'dips_bar',
  'machine',
  'mini_band',
  'resistance_band',
  'bodyweight',
]);

export type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

export interface HydratedCatalogResult {
  exercises: CatalogExercise[];
  overrides: Record<string, ExerciseOverride>;
  version: number;
  source: 'base' | 'cache' | 'cloud';
}

export interface MasterCatalogRepositoryDeps {
  storage?: StorageLike | null;
  now?: () => number;
  getCurrentAuthUser(): { uid: string; email: string | null } | null;
  getAdminRole(authUid: string): Promise<UserRoleInfo | null>;
  getMasterCatalogDoc(): Promise<Record<string, unknown> | null>;
  setMasterCatalogDoc(
    data: Record<string, unknown>,
    options?: { merge?: boolean }
  ): Promise<void>;
  writeGuardConfig?: WriteGuardConfig;
}

interface CachedMasterCatalogRecord {
  version: number;
  updatedAt: number;
  checkedAt: number;
  exercises?: CatalogExercise[];
  overrides: Record<string, ExerciseOverride>;
}

function getBrowserStorage(explicit?: StorageLike | null): StorageLike | null {
  if (explicit !== undefined) return explicit;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function safeReadCache(storage: StorageLike | null): CachedMasterCatalogRecord | null {
  if (!storage || typeof storage.getItem !== 'function') return null;
  try {
    const raw = storage.getItem(V2_MASTER_CATALOG_CACHE_KEY);
    if (!raw || !raw.trim()) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const rec = parsed as Record<string, unknown>;
    const version = Number(rec.version || 0);
    const updatedAt = Number(rec.updatedAt || 0);
    const checkedAt = Number(rec.checkedAt || 0);
    const overrides = sanitizeOverridesMap(rec.overrides);
    const exercises = Array.isArray(rec.exercises)
      ? sanitizeCloudExercisesList(rec.exercises)
      : undefined;
    return {
      version: Number.isFinite(version) ? version : 0,
      updatedAt: Number.isFinite(updatedAt) ? updatedAt : 0,
      checkedAt: Number.isFinite(checkedAt) ? checkedAt : 0,
      ...(exercises ? { exercises } : {}),
      overrides,
    };
  } catch {
    return null;
  }
}

function safeWriteCache(
  storage: StorageLike | null,
  record: CachedMasterCatalogRecord
): void {
  if (!storage || typeof storage.setItem !== 'function') return;
  try {
    storage.setItem(V2_MASTER_CATALOG_CACHE_KEY, JSON.stringify(dropUndefinedKeys(record)));
  } catch {
    // Ignore quota or storage errors in restricted environments.
  }
}

function parseJsonOrObject<T>(objVal: unknown, jsonVal: unknown): T | null {
  if (objVal && typeof objVal === 'object') {
    return objVal as T;
  }
  if (typeof jsonVal === 'string' && jsonVal.trim()) {
    try {
      const parsed: unknown = JSON.parse(jsonVal);
      if (parsed && typeof parsed === 'object') {
        return parsed as T;
      }
    } catch {
      return null;
    }
  }
  return null;
}

function sanitizeOverrideEntry(raw: unknown): ExerciseOverride | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const { sanitized } = stripForbiddenCloudSecrets(raw as Record<string, unknown>);
  const out: ExerciseOverride = {};

  if (Array.isArray(sanitized.primaryMuscles)) {
    const clean = sanitized.primaryMuscles
      .map((m) => String(m ?? '').trim().toLowerCase())
      .filter((m) => LIB_MAIN_MUSCLE_KEY_SET.has(m));
    if (clean.length > 0) out.primaryMuscles = [...new Set(clean)];
  }
  if (Array.isArray(sanitized.secondaryMuscles)) {
    const priSet = new Set(out.primaryMuscles ?? []);
    const clean = sanitized.secondaryMuscles
      .map((m) => String(m ?? '').trim().toLowerCase())
      .filter((m) => LIB_MAIN_MUSCLE_KEY_SET.has(m) && !priSet.has(m));
    out.secondaryMuscles = [...new Set(clean)];
  }
  if (Array.isArray(sanitized.requiredEquipments)) {
    const clean = sanitized.requiredEquipments
      .map((eq) => String(eq ?? '').trim())
      .filter((eq) => VALID_EQUIPMENTS.has(eq));
    if (clean.length > 0) out.requiredEquipments = [...new Set(clean)];
  }
  if (sanitized.equipSchemaV2 === true) {
    out.equipSchemaV2 = true;
  }
  if (
    sanitized.libraryGroup === 'fitness' ||
    sanitized.libraryGroup === 'functional' ||
    sanitized.libraryGroup === 'cardio'
  ) {
    out.libraryGroup = sanitized.libraryGroup;
  }
  if (
    typeof sanitized.adminEditedAt === 'number' &&
    Number.isFinite(sanitized.adminEditedAt) &&
    sanitized.adminEditedAt > 0
  ) {
    out.adminEditedAt = sanitized.adminEditedAt;
  }

  return Object.keys(out).length > 0 ? out : null;
}

function sanitizeOverridesMap(raw: unknown): Record<string, ExerciseOverride> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, ExerciseOverride> = {};
  for (const key of Object.keys(raw as Record<string, unknown>)) {
    if (PROTO_KEYS.has(key) || RETIRED_ID_SET.has(key)) continue;
    const cleanId = key.trim();
    if (!cleanId || RETIRED_ID_SET.has(cleanId)) continue;
    const cleaned = sanitizeOverrideEntry((raw as Record<string, unknown>)[key]);
    if (cleaned) {
      out[cleanId] = cleaned;
    }
  }
  return out;
}

function sanitizeCloudExercisesList(
  raw: unknown,
  cloudOpengymMap?: Record<string, unknown> | null,
  cloudGuideMap?: Record<string, unknown> | null
): CatalogExercise[] {
  if (!Array.isArray(raw)) return [];
  const baseById = new Map<string, CatalogExercise>(
    getBaseExercises().map((ex) => [ex.id, ex])
  );
  const out: CatalogExercise[] = [];
  const seen = new Set<string>();

  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const { sanitized } = stripForbiddenCloudSecrets(item as Record<string, unknown>);
    const id = typeof sanitized.id === 'string' ? sanitized.id.trim() : '';
    if (!id || PROTO_KEYS.has(id) || RETIRED_ID_SET.has(id) || seen.has(id)) {
      continue;
    }
    seen.add(id);

    const baseEx = baseById.get(id);
    const mergedRaw = baseEx
      ? { ...baseEx, ...sanitized, id: baseEx.id }
      : (sanitized as unknown as CatalogExercise);

    const ogRaw =
      cloudOpengymMap &&
      typeof cloudOpengymMap === 'object' &&
      !Array.isArray(cloudOpengymMap) &&
      cloudOpengymMap[id] &&
      typeof cloudOpengymMap[id] === 'object'
        ? (cloudOpengymMap[id] as Record<string, unknown>)
        : null;
    const gmRaw =
      cloudGuideMap &&
      typeof cloudGuideMap === 'object' &&
      !Array.isArray(cloudGuideMap) &&
      cloudGuideMap[id] &&
      typeof cloudGuideMap[id] === 'object'
        ? (cloudGuideMap[id] as Record<string, unknown>)
        : null;

    const clip =
      cleanExerciseMediaPath(typeof sanitized.clip === 'string' ? sanitized.clip : null) ||
      cleanExerciseMediaPath(typeof ogRaw?.clip === 'string' ? ogRaw.clip : null) ||
      cleanExerciseMediaPath(baseEx?.clip);
    const sanitizedDiagram = cleanExerciseMediaPath(
      typeof sanitized.diagram === 'string' ? sanitized.diagram : null
    );
    const baseDiagram = cleanExerciseMediaPath(baseEx?.diagram);
    const guideForm =
      cleanExerciseMediaPath(typeof sanitized.formImage === 'string' ? sanitized.formImage : null) ||
      cleanExerciseMediaPath(typeof gmRaw?.form === 'string' ? gmRaw.form : null) ||
      cleanExerciseMediaPath(baseEx?.formImage);
    const anatomyImage =
      cleanExerciseMediaPath(
        typeof sanitized.anatomyImage === 'string' ? sanitized.anatomyImage : null
      ) ||
      cleanExerciseMediaPath(typeof gmRaw?.anatomi === 'string' ? gmRaw.anatomi : null) ||
      cleanExerciseMediaPath(baseEx?.anatomyImage);
    const still =
      cleanExerciseMediaPath(typeof sanitized.still === 'string' ? sanitized.still : null) ||
      cleanExerciseMediaPath(typeof ogRaw?.still === 'string' ? ogRaw.still : null) ||
      cleanExerciseMediaPath(baseEx?.still) ||
      guideForm ||
      sanitizedDiagram ||
      baseDiagram;
    const formImage = guideForm || sanitizedDiagram || baseDiagram || still;
    const diagram = still || formImage || '';

    const primaryMuscles = Array.isArray(mergedRaw.primaryMuscles)
      ? mergedRaw.primaryMuscles.map((m) => String(m))
      : [];
    const secondaryMuscles = Array.isArray(mergedRaw.secondaryMuscles)
      ? mergedRaw.secondaryMuscles.map((m) => String(m))
      : [];
    const tags = Array.isArray(mergedRaw.tags)
      ? mergedRaw.tags.map((t) => String(t))
      : [];

    const normalized: CatalogExercise = {
      ...mergedRaw,
      id,
      name: typeof mergedRaw.name === 'string' && mergedRaw.name.trim() ? mergedRaw.name : id,
      category: typeof mergedRaw.category === 'string' ? mergedRaw.category : 'strength',
      equipment: typeof mergedRaw.equipment === 'string' ? mergedRaw.equipment : 'bodyweight',
      mechanic: typeof mergedRaw.mechanic === 'string' ? mergedRaw.mechanic : 'compound',
      muscle: typeof mergedRaw.muscle === 'string' ? mergedRaw.muscle : '',
      cue: typeof mergedRaw.cue === 'string' ? mergedRaw.cue : '',
      diagram,
      ...(clip ? { clip } : {}),
      ...(still ? { still } : {}),
      ...(formImage ? { formImage } : {}),
      ...(anatomyImage ? { anatomyImage } : {}),
      isComplex: Boolean(mergedRaw.isComplex),
      primaryMuscles,
      secondaryMuscles,
      tags,
    };

    normalized.isCardioMinutes = isExerciseCardioMinutes(normalized);
    normalized.isTimeBased = isExerciseTimeBased(normalized);
    normalized.isBodyweight = isExerciseBodyweight(normalized);
    normalized.libraryGroup = getLibraryGroup(normalized);

    if (baseEx?.requiredEquipments && (!Array.isArray(normalized.requiredEquipments) || normalized.requiredEquipments.length === 0)) {
      normalized.requiredEquipments = baseEx.requiredEquipments.slice();
    }

    out.push(normalized);
  }

  return out;
}

function mergeWithBaseCatalog(cloudExercises: CatalogExercise[] | null): CatalogExercise[] {
  const base = getBaseExercises();
  if (!cloudExercises || cloudExercises.length === 0) {
    return applyExerciseOverrides(base, null);
  }

  const mergedMap = new Map<string, CatalogExercise>();
  for (const ex of base) {
    if (!RETIRED_ID_SET.has(ex.id)) {
      mergedMap.set(ex.id, ex);
    }
  }
  for (const ex of cloudExercises) {
    if (!RETIRED_ID_SET.has(ex.id)) {
      mergedMap.set(ex.id, ex);
    }
  }
  return Array.from(mergedMap.values());
}

export function createMasterCatalogRepository(deps: MasterCatalogRepositoryDeps) {
  const now = deps.now ?? (() => Date.now());

  function hydrateFromPayload(
    payload: Record<string, unknown>
  ): {
    exercises: CatalogExercise[];
    overrides: Record<string, ExerciseOverride>;
    version: number;
    updatedAt: number;
    cloudExercises?: CatalogExercise[];
  } {
    const rawExercises = parseJsonOrObject<unknown[]>(
      payload.exercises,
      payload.exercisesJson
    );
    const rawOpengym = parseJsonOrObject<Record<string, unknown>>(
      payload.opengymCatalog,
      payload.opengymCatalogJson
    );
    const rawGuideMap = parseJsonOrObject<Record<string, unknown>>(
      payload.exerciseGuideMap,
      payload.exerciseGuideMapJson
    );
    const rawOverrides = parseJsonOrObject<Record<string, unknown>>(
      payload.exerciseOverrides,
      payload.exerciseOverridesJson
    );

    const rawVersionNum = Number(payload.version || 0);
    const versionNum = Number.isFinite(rawVersionNum) ? rawVersionNum : 0;
    const isLegacyPayload = versionNum > 0 && versionNum < BUNDLED_CATALOG_MIN_VERSION;
    const baseIds = new Set(getBaseExercises().map((ex) => ex.id));

    let cloudExercises = rawExercises
      ? sanitizeCloudExercisesList(rawExercises, rawOpengym, rawGuideMap)
      : undefined;
    if (isLegacyPayload && cloudExercises) {
      cloudExercises = cloudExercises.filter((ex) => !baseIds.has(ex.id));
    }
    const overrides = sanitizeOverridesMap(rawOverrides);
    const mergedBase = mergeWithBaseCatalog(cloudExercises ?? null);
    const exercises = applyExerciseOverrides(mergedBase, overrides);
    const updatedAtNum = Number(payload.updatedAt || now());

    return {
      exercises,
      overrides,
      version: versionNum,
      updatedAt: Number.isFinite(updatedAtNum) ? updatedAtNum : now(),
      ...(cloudExercises ? { cloudExercises } : {}),
    };
  }

  async function loadHydratedCatalog(
    options: { forceRefresh?: boolean } = {}
  ): Promise<HydratedCatalogResult> {
    const storage = getBrowserStorage(deps.storage);
    const cached = safeReadCache(storage);

    if (
      !options.forceRefresh &&
      cached &&
      cached.checkedAt > 0 &&
      now() - cached.checkedAt < MASTER_CATALOG_CACHE_TTL_MS
    ) {
      const isLegacyCache = cached.version > 0 && cached.version < BUNDLED_CATALOG_MIN_VERSION;
      const baseIds = isLegacyCache ? new Set(getBaseExercises().map((ex) => ex.id)) : null;
      const cachedExercises =
        isLegacyCache && cached.exercises && baseIds
          ? cached.exercises.filter((ex) => !baseIds.has(ex.id))
          : cached.exercises ?? null;
      const mergedBase = mergeWithBaseCatalog(cachedExercises);
      const exercises = applyExerciseOverrides(mergedBase, cached.overrides);
      return {
        exercises,
        overrides: cached.overrides,
        version: cached.version,
        source: 'cache',
      };
    }

    let cloudPayload: Record<string, unknown> | null = null;
    try {
      cloudPayload = await deps.getMasterCatalogDoc();
    } catch {
      cloudPayload = null;
    }

    if (cloudPayload) {
      const hydrated = hydrateFromPayload(cloudPayload);
      safeWriteCache(storage, {
        version: hydrated.version,
        updatedAt: hydrated.updatedAt,
        checkedAt: now(),
        ...(hydrated.cloudExercises ? { exercises: hydrated.cloudExercises } : {}),
        overrides: hydrated.overrides,
      });
      return {
        exercises: hydrated.exercises,
        overrides: hydrated.overrides,
        version: hydrated.version,
        source: 'cloud',
      };
    }

    if (cached) {
      const isLegacyCache = cached.version > 0 && cached.version < BUNDLED_CATALOG_MIN_VERSION;
      const baseIds = isLegacyCache ? new Set(getBaseExercises().map((ex) => ex.id)) : null;
      const cachedExercises =
        isLegacyCache && cached.exercises && baseIds
          ? cached.exercises.filter((ex) => !baseIds.has(ex.id))
          : cached.exercises ?? null;
      const mergedBase = mergeWithBaseCatalog(cachedExercises);
      return {
        exercises: applyExerciseOverrides(mergedBase, cached.overrides),
        overrides: cached.overrides,
        version: cached.version,
        source: 'cache',
      };
    }

    return {
      exercises: applyExerciseOverrides(getBaseExercises(), null),
      overrides: {},
      version: 0,
      source: 'base',
    };
  }

  async function publishExerciseOverride(
    adminAppUid: string,
    exerciseId: string,
    override: ExerciseOverride
  ): Promise<void> {
    const cleanExerciseId = String(exerciseId ?? '').trim();
    if (!cleanExerciseId || PROTO_KEYS.has(cleanExerciseId) || RETIRED_ID_SET.has(cleanExerciseId)) {
      throw new Error('Geçersiz veya emekli edilmiş egzersiz kimliği güncellenemez.');
    }

    const currentUser = deps.getCurrentAuthUser();
    if (!currentUser?.uid) {
      throw new Error('Bu işlem için yönetici oturumu gerekli.');
    }
    const roleInfo = await deps.getAdminRole(currentUser.uid);
    if (!roleInfo || roleInfo.role !== 'admin') {
      throw new Error('Bu işlem için yönetici yetkisi gerekli.');
    }

    const actorUid = roleInfo.appUid || adminAppUid;
    assertCloudWriteAllowed(actorUid, 'master-catalog-publish', deps.writeGuardConfig);

    const cleanedOverride = sanitizeOverrideEntry({
      ...(override as Record<string, unknown>),
      equipSchemaV2: true,
      adminEditedAt:
        typeof override.adminEditedAt === 'number' && Number.isFinite(override.adminEditedAt)
          ? override.adminEditedAt
          : now(),
    });
    if (!cleanedOverride) {
      throw new Error('Kaydedilecek geçerli bir düzenleme bulunamadı.');
    }

    const storage = getBrowserStorage(deps.storage);
    const cached = safeReadCache(storage);
    const cloudDoc = await deps.getMasterCatalogDoc();

    const existingCloudOverrides = cloudDoc
      ? sanitizeOverridesMap(
          parseJsonOrObject<Record<string, unknown>>(
            cloudDoc.exerciseOverrides,
            cloudDoc.exerciseOverridesJson
          )
        )
      : {};

    const nextOverrides: Record<string, ExerciseOverride> = {
      ...(cached?.overrides ?? {}),
      ...existingCloudOverrides,
      [cleanExerciseId]: cleanedOverride,
    };

    const currentVersion = Math.max(
      Number(cloudDoc?.version || 0),
      Number(cached?.version || 0)
    );
    const nextVersion = currentVersion > 0 ? currentVersion + 1 : 1;
    const ts = now();
    const baseExercises = getBaseExercises();

    const rawPayload: Record<string, unknown> = {
      version: nextVersion,
      updatedAt: ts,
      exerciseCount: baseExercises.length,
      totalCatalogIds: baseExercises.length,
      retiredExerciseIds: [...RETIRED_CATALOG_EXERCISE_IDS],
      exerciseOverridesJson: JSON.stringify(dropUndefinedKeys(nextOverrides)),
    };

    const { sanitized } = stripForbiddenCloudSecrets(rawPayload);
    const cleanPayload = dropUndefinedKeys(sanitized);

    await deps.setMasterCatalogDoc(cleanPayload, { merge: true });

    safeWriteCache(storage, {
      version: nextVersion,
      updatedAt: ts,
      checkedAt: ts,
      ...(cached?.exercises ? { exercises: cached.exercises } : {}),
      overrides: nextOverrides,
    });
  }

  return {
    loadHydratedCatalog,
    publishExerciseOverride,
  };
}

function createDefaultMasterCatalogDeps(): MasterCatalogRepositoryDeps {
  return {
    getCurrentAuthUser() {
      const services = getFirebaseServices();
      const user = services?.auth.currentUser;
      if (!user) return null;
      return { uid: user.uid, email: user.email };
    },
    async getAdminRole(authUid: string) {
      return authRepository.getUserRoleCached(authUid);
    },
    async getMasterCatalogDoc() {
      const services = getFirebaseServices();
      if (!services) return null;
      const snap = await getDoc(doc(services.db, 'app_system', 'master_catalog'));
      return snap.exists() ? (snap.data() as Record<string, unknown>) : null;
    },
    async setMasterCatalogDoc(data, options) {
      const services = getFirebaseServices();
      if (!services) {
        throw new Error('Firebase istemcisi tarayıcı dışında başlatılamaz.');
      }
      await setDoc(doc(services.db, 'app_system', 'master_catalog'), data, {
        merge: options?.merge ?? true,
      });
    },
  };
}

export const masterCatalogRepository = createMasterCatalogRepository(
  createDefaultMasterCatalogDeps()
);
