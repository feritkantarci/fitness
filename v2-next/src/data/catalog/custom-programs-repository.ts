import { doc, getDoc, setDoc } from 'firebase/firestore';
import { getFirebaseServices } from '@/data/firebase/client';
import { getBaseExercises } from '@/domain/catalog/catalog';
import {
  normalizeClassicProgramId,
  normalizeProgramExerciseItem,
  type CustomProgram,
  type ProgramExerciseItem,
} from '@/domain/catalog/classic-programs';
import { dropUndefinedKeys } from '@/domain/customs/drop-undefined';
import {
  buildSafeUserStatePatch,
  stripForbiddenCloudSecrets,
} from '@/lib/non-destructive-merge';
import {
  assertCloudWriteAllowed,
  type WriteGuardConfig,
} from '@/lib/write-guard';

export const MAX_CUSTOM_PROGRAMS = 200;
export const MAX_DELETED_CUSTOM_PROGRAM_IDS = 500;
export const V2_CUSTOM_PROGRAMS_PREFIX = 'v2:custom_programs:';
export const V2_DELETED_CUSTOM_PROGRAMS_PREFIX = 'v2:deleted_custom_programs:';

const V1_CUSTOM_PROGRAMS_PREFIX = 'celik_kodu_custom_programs_';
const V1_DELETED_PROGRAMS_PREFIX = 'celik_kodu_deleted_programs_';
const CLASSIC_TEMPLATE_ID_RE = /^celik_kodu_day[123]$/i;
const PROTO_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export type StorageLike = Pick<Storage, 'getItem'> & Partial<Pick<Storage, 'setItem'>>;

export interface CustomProgramsRepositoryDeps {
  storage?: StorageLike | null;
  now?: () => number;
  getUserStateDoc(appUid: string): Promise<Record<string, unknown> | null>;
  setUserStateDoc(
    appUid: string,
    patch: Record<string, unknown>,
    options?: { merge?: boolean }
  ): Promise<void>;
  writeGuardConfig?: WriteGuardConfig;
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

function normalizeUid(appUid: unknown): string {
  return typeof appUid === 'string' ? appUid.trim() : '';
}

function safeParseJson<T>(raw: string | null | undefined): T | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function sanitizeDeletedIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (out.length >= MAX_DELETED_CUSTOM_PROGRAM_IDS) break;
    if (typeof item !== 'string') continue;
    const clean = item.trim();
    if (!clean || clean.length > 120 || PROTO_KEYS.has(clean) || seen.has(clean)) {
      continue;
    }
    seen.add(clean);
    out.push(clean);
  }
  return out;
}

function sanitizeProgramEntry(
  raw: unknown,
  fallbackTs: number
): CustomProgram | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const { sanitized } = stripForbiddenCloudSecrets(raw as Record<string, unknown>);
  const id = typeof sanitized.id === 'string' ? sanitized.id.trim() : '';
  const title = typeof sanitized.title === 'string' ? sanitized.title.trim() : '';
  if (!id || id.length > 120 || PROTO_KEYS.has(id) || !title) {
    return null;
  }

  const catalog = getBaseExercises();
  const rawExercises = Array.isArray(sanitized.exercises) ? sanitized.exercises : [];
  const fallbackScheme =
    sanitized.scheme &&
    typeof sanitized.scheme === 'object' &&
    !Array.isArray(sanitized.scheme)
      ? {
          sets: Number((sanitized.scheme as Record<string, unknown>).sets) || 3,
          reps: String((sanitized.scheme as Record<string, unknown>).reps || '8-12'),
          rest: Number((sanitized.scheme as Record<string, unknown>).rest) || 60,
        }
      : { sets: 3, reps: '8-12', rest: 60 };

  const exercises: ProgramExerciseItem[] = [];
  for (const item of rawExercises.slice(0, 30)) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const normalized = normalizeProgramExerciseItem(
      item as Record<string, unknown>,
      fallbackScheme,
      catalog
    );
    if (normalized) {
      exercises.push(normalized);
    }
  }
  if (exercises.length === 0) return null;

  const rawUpdated = Number(sanitized.updatedAt);
  const updatedAt =
    Number.isFinite(rawUpdated) && rawUpdated > 0 ? rawUpdated : fallbackTs;

  const candidate: CustomProgram = {
    id,
    title: title.slice(0, 160),
    exercises,
    updatedAt,
    isCustom: true,
    ...(typeof sanitized.split === 'string' && sanitized.split.trim()
      ? { split: sanitized.split.trim() }
      : {}),
    ...(typeof sanitized.splitName === 'string' && sanitized.splitName.trim()
      ? { splitName: sanitized.splitName.trim() }
      : {}),
    ...(typeof sanitized.style === 'string' && sanitized.style.trim()
      ? { style: sanitized.style.trim() }
      : {}),
    ...(typeof sanitized.goal === 'string' && sanitized.goal.trim()
      ? { goal: sanitized.goal.trim() }
      : {}),
    ...(sanitized.scheme &&
    typeof sanitized.scheme === 'object' &&
    !Array.isArray(sanitized.scheme)
      ? { scheme: fallbackScheme }
      : {}),
    ...(typeof sanitized.duration === 'number' && Number.isFinite(sanitized.duration)
      ? { duration: sanitized.duration }
      : {}),
  };

  return dropUndefinedKeys(candidate);
}

function sanitizeProgramsList(raw: unknown, fallbackTs: number): CustomProgram[] {
  if (!Array.isArray(raw)) return [];
  const byId = new Map<string, CustomProgram>();
  for (const item of raw) {
    const clean = sanitizeProgramEntry(item, fallbackTs);
    if (!clean) continue;
    const prev = byId.get(clean.id);
    if (!prev || (clean.updatedAt ?? 0) >= (prev.updatedAt ?? 0)) {
      byId.set(clean.id, clean);
    }
  }
  return Array.from(byId.values())
    .sort((a, b) => Number(b.updatedAt ?? 0) - Number(a.updatedAt ?? 0))
    .slice(0, MAX_CUSTOM_PROGRAMS);
}

function readLocalProgramsAndTombstones(
  storage: StorageLike | null,
  appUid: string,
  fallbackTs: number
): { programs: CustomProgram[]; deletedIds: string[] } {
  if (!storage) return { programs: [], deletedIds: [] };

  const v2ProgKey = `${V2_CUSTOM_PROGRAMS_PREFIX}${appUid}`;
  const v2DelKey = `${V2_DELETED_CUSTOM_PROGRAMS_PREFIX}${appUid}`;

  let rawProgs = storage.getItem(v2ProgKey);
  if (rawProgs === null) {
    const legacyRaw = storage.getItem(`${V1_CUSTOM_PROGRAMS_PREFIX}${appUid}`);
    if (legacyRaw !== null) {
      rawProgs = legacyRaw;
      if (typeof storage.setItem === 'function') {
        try {
          storage.setItem(v2ProgKey, legacyRaw);
        } catch {
          // Ignore storage write errors.
        }
      }
    }
  }

  let rawDeleted = storage.getItem(v2DelKey);
  if (rawDeleted === null) {
    const legacyDel = storage.getItem(`${V1_DELETED_PROGRAMS_PREFIX}${appUid}`);
    if (legacyDel !== null) {
      rawDeleted = legacyDel;
      if (typeof storage.setItem === 'function') {
        try {
          storage.setItem(v2DelKey, legacyDel);
        } catch {
          // Ignore storage write errors.
        }
      }
    }
  }

  const deletedIds = sanitizeDeletedIds(safeParseJson(rawDeleted));
  const deletedSet = new Set(deletedIds);
  const programs = sanitizeProgramsList(safeParseJson(rawProgs), fallbackTs).filter(
    (p) => !deletedSet.has(p.id)
  );
  return { programs, deletedIds };
}

function writeLocalProgramsAndTombstones(
  storage: StorageLike | null,
  appUid: string,
  programs: readonly CustomProgram[],
  deletedIds?: readonly string[]
): void {
  if (!storage || typeof storage.setItem !== 'function') return;
  try {
    storage.setItem(`${V2_CUSTOM_PROGRAMS_PREFIX}${appUid}`, JSON.stringify(programs));
    if (deletedIds !== undefined) {
      storage.setItem(
        `${V2_DELETED_CUSTOM_PROGRAMS_PREFIX}${appUid}`,
        JSON.stringify(deletedIds)
      );
    }
  } catch {
    // Ignore storage quota errors.
  }
}

function mergeProgramsAndTombstones(
  cloudDoc: Record<string, unknown> | null,
  localState: { programs: CustomProgram[]; deletedIds: string[] },
  fallbackTs: number
): { programs: CustomProgram[]; deletedIds: string[] } {
  const cloudDeleted = cloudDoc
    ? sanitizeDeletedIds(cloudDoc.deletedCustomProgramIds)
    : [];
  const mergedDeletedIds = sanitizeDeletedIds([
    ...cloudDeleted,
    ...localState.deletedIds,
  ]);
  const deletedSet = new Set(mergedDeletedIds);

  const cloudPrograms = cloudDoc
    ? sanitizeProgramsList(cloudDoc.customPrograms, fallbackTs)
    : [];

  const mergedById = new Map<string, CustomProgram>();
  for (const prog of cloudPrograms) {
    if (!deletedSet.has(prog.id)) {
      mergedById.set(prog.id, prog);
    }
  }
  for (const prog of localState.programs) {
    if (deletedSet.has(prog.id)) continue;
    const prev = mergedById.get(prog.id);
    if (!prev || (prog.updatedAt ?? 0) > (prev.updatedAt ?? 0)) {
      mergedById.set(prog.id, prog);
    }
  }

  const programs = Array.from(mergedById.values())
    .sort((a, b) => Number(b.updatedAt ?? 0) - Number(a.updatedAt ?? 0))
    .slice(0, MAX_CUSTOM_PROGRAMS);

  return { programs, deletedIds: mergedDeletedIds };
}

function createUniqueProgramId(
  ts: number,
  takenIds: ReadonlySet<string>
): string {
  let suffix = 1;
  let candidate = `prog_${ts}_${suffix}`;
  while (takenIds.has(candidate)) {
    suffix += 1;
    candidate = `prog_${ts}_${suffix}`;
  }
  return candidate;
}

export function createCustomProgramsRepository(
  deps: CustomProgramsRepositoryDeps
) {
  const now = deps.now ?? (() => Date.now());

  async function listCustomPrograms(
    appUid: string,
    options: { storage?: StorageLike | null } = {}
  ): Promise<CustomProgram[]> {
    const cleanUid = normalizeUid(appUid);
    if (!cleanUid) return [];

    const ts = now();
    const storage = getBrowserStorage(options.storage ?? deps.storage);
    const localState = readLocalProgramsAndTombstones(storage, cleanUid, ts);

    let cloudDoc: Record<string, unknown> | null = null;
    try {
      cloudDoc = await deps.getUserStateDoc(cleanUid);
    } catch {
      cloudDoc = null;
    }

    const merged = mergeProgramsAndTombstones(cloudDoc, localState, ts);
    writeLocalProgramsAndTombstones(storage, cleanUid, merged.programs, merged.deletedIds);
    return merged.programs;
  }

  async function saveCustomProgram(
    appUid: string,
    program: CustomProgram,
    mode: 'overwrite' | 'save_as',
    options: { storage?: StorageLike | null } = {}
  ): Promise<CustomProgram[]> {
    const cleanUid = normalizeUid(appUid);
    if (!cleanUid) {
      throw new Error('Program kaydetmek için geçerli sporcu kimliği gerekli.');
    }

    assertCloudWriteAllowed(cleanUid, 'custom-program-save', deps.writeGuardConfig);

    const ts = now();
    const storage = getBrowserStorage(options.storage ?? deps.storage);
    const localState = readLocalProgramsAndTombstones(storage, cleanUid, ts);
    const existingDoc = await deps.getUserStateDoc(cleanUid);
    const merged = mergeProgramsAndTombstones(existingDoc, localState, ts);

    const normalizedId = normalizeClassicProgramId(program.id);
    if (mode === 'overwrite' && CLASSIC_TEMPLATE_ID_RE.test(normalizedId)) {
      throw new Error('Klasik şablonların üzerine yazılamaz; Farklı Kaydet kullanın.');
    }

    const takenIds = new Set<string>([
      ...merged.programs.map((p) => p.id),
      ...merged.deletedIds,
    ]);

    const targetId =
      mode === 'save_as'
        ? createUniqueProgramId(ts, takenIds)
        : String(program.id || '').trim();

    if (!targetId) {
      throw new Error('Kaydedilecek program kimliği geçersiz.');
    }

    const cleanedProgram = sanitizeProgramEntry(
      {
        ...(program as unknown as Record<string, unknown>),
        id: targetId,
        isCustom: true,
        updatedAt: ts,
      },
      ts
    );
    if (!cleanedProgram) {
      throw new Error('En az bir geçerli egzersiz ve program adı gerekli.');
    }

    const existsInCurrent = merged.programs.some((p) => p.id === cleanedProgram.id);
    if (!existsInCurrent && merged.programs.length >= MAX_CUSTOM_PROGRAMS) {
      throw new Error(`En fazla ${MAX_CUSTOM_PROGRAMS} özel program kaydedilebilir.`);
    }

    const nextPrograms = [
      cleanedProgram,
      ...merged.programs.filter((p) => p.id !== cleanedProgram.id),
    ].sort((a, b) => Number(b.updatedAt ?? 0) - Number(a.updatedAt ?? 0));

    const { patch } = buildSafeUserStatePatch(existingDoc ?? undefined, {
      customPrograms: nextPrograms,
      updatedAt: ts,
      clientUpdatedAt: ts,
    });
    const cleanPatch = dropUndefinedKeys(patch);

    await deps.setUserStateDoc(cleanUid, cleanPatch, { merge: true });
    writeLocalProgramsAndTombstones(storage, cleanUid, nextPrograms);

    return nextPrograms;
  }

  async function deleteCustomProgram(
    appUid: string,
    programId: string,
    options: { storage?: StorageLike | null } = {}
  ): Promise<CustomProgram[]> {
    const cleanUid = normalizeUid(appUid);
    const cleanProgramId = typeof programId === 'string' ? programId.trim() : '';
    if (!cleanUid || !cleanProgramId || PROTO_KEYS.has(cleanProgramId)) {
      throw new Error('Silinecek program kimliği geçersiz.');
    }

    assertCloudWriteAllowed(cleanUid, 'custom-program-delete', deps.writeGuardConfig);

    const ts = now();
    const storage = getBrowserStorage(options.storage ?? deps.storage);
    const localState = readLocalProgramsAndTombstones(storage, cleanUid, ts);
    const existingDoc = await deps.getUserStateDoc(cleanUid);
    const merged = mergeProgramsAndTombstones(existingDoc, localState, ts);

    const nextPrograms = merged.programs.filter((p) => p.id !== cleanProgramId);
    const nextDeletedIds = sanitizeDeletedIds([
      cleanProgramId,
      ...merged.deletedIds,
    ]);

    const { patch } = buildSafeUserStatePatch(existingDoc ?? undefined, {
      customPrograms: nextPrograms,
      deletedCustomProgramIds: nextDeletedIds,
      updatedAt: ts,
      clientUpdatedAt: ts,
    });
    const cleanPatch = dropUndefinedKeys(patch);

    await deps.setUserStateDoc(cleanUid, cleanPatch, { merge: true });
    writeLocalProgramsAndTombstones(storage, cleanUid, nextPrograms, nextDeletedIds);

    return nextPrograms;
  }

  return {
    listCustomPrograms,
    saveCustomProgram,
    deleteCustomProgram,
  };
}

function createDefaultProgramsDeps(): CustomProgramsRepositoryDeps {
  return {
    async getUserStateDoc(appUid: string) {
      const services = getFirebaseServices();
      if (!services) return null;
      const snap = await getDoc(doc(services.db, 'user_state', appUid));
      return snap.exists() ? (snap.data() as Record<string, unknown>) : null;
    },
    async setUserStateDoc(appUid, patch, options) {
      const services = getFirebaseServices();
      if (!services) {
        throw new Error('Firebase istemcisi tarayıcı dışında başlatılamaz.');
      }
      await setDoc(doc(services.db, 'user_state', appUid), patch, {
        merge: options?.merge ?? true,
      });
    },
  };
}

export const customProgramsRepository = createCustomProgramsRepository(
  createDefaultProgramsDeps()
);
