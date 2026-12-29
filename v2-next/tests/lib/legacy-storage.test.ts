import { describe, it, expect, vi } from 'vitest';
import {
  readLegacyClientHandoff,
  migrateLegacyKeysNonDestructively,
} from '@/lib/legacy-storage';

function createMemoryStorage(seed: Record<string, string>) {
  const store = new Map(Object.entries(seed));
  return {
    store,
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
  };
}

describe('non-destructive v1 localStorage handoff (Review Focus #3)', () => {
  it('reads real UID-scoped v1 keys (including watchVault and syncSeal) and copies to v2: namespace without deleting originals', () => {
    const uid = 'usr_123';
    const watchVault = {
      enabled: true,
      sealedTredict: 'v1:sealedT',
      sealedIntervals: 'v1:sealedI',
      sealedGateway: 'v1:sealedG',
      sealRef: 'seal_ref_12345',
      updatedAt: 1700000000000,
    };
    const mem = createMemoryStorage({
      [`celik_kodu_gemini_api_key_${uid}`]: 'AIzaUserKey',
      [`celik_garmin_watch_vault_v1_${uid}`]: JSON.stringify(watchVault),
      [`celik_garmin_tredict_token_${uid}`]: 'tr_tok',
      [`celik_garmin_intervals_token_${uid}`]: 'iv_tok',
      [`celik_kodu_cloud_seal_user_state_${uid}`]: 'seal_state_12345',
      [`celik_kodu_cloud_seal_${uid}`]: 'seal_user_fallback',
      [`celik_kodu_active_state_${uid}`]: JSON.stringify({ id: 'w1', sets: 3 }),
      celik_excluded_exercises: JSON.stringify(['bw_burpee']),
      celik_kodu_last_generated_workout: JSON.stringify({ title: 'Day 1' }),
    });
    const removeSpy = vi.spyOn(mem, 'removeItem');

    const handoff = migrateLegacyKeysNonDestructively(uid, mem);
    expect(handoff.geminiApiKey).toBe('AIzaUserKey');
    expect(handoff.watchVault).toEqual(watchVault);
    expect(handoff.tredictToken).toBe('tr_tok');
    expect(handoff.intervalsToken).toBe('iv_tok');
    expect(handoff.syncSeal).toBe('seal_state_12345');
    expect(handoff.activeWorkoutDraft).toEqual({ id: 'w1', sets: 3 });
    expect(handoff.excludedExerciseIds).toEqual(['bw_burpee']);
    expect(handoff.lastGeneratedWorkout).toEqual({ title: 'Day 1' });

    // Originals remain untouched and removeItem is never invoked.
    expect(removeSpy).not.toHaveBeenCalled();
    expect(mem.getItem(`celik_kodu_gemini_api_key_${uid}`)).toBe('AIzaUserKey');
    expect(mem.getItem(`celik_garmin_watch_vault_v1_${uid}`)).toBe(JSON.stringify(watchVault));
    expect(mem.getItem(`celik_garmin_tredict_token_${uid}`)).toBe('tr_tok');
    expect(mem.getItem(`celik_garmin_intervals_token_${uid}`)).toBe('iv_tok');
    expect(mem.getItem(`celik_kodu_cloud_seal_user_state_${uid}`)).toBe('seal_state_12345');
    expect(mem.getItem(`celik_kodu_cloud_seal_${uid}`)).toBe('seal_user_fallback');
    expect(mem.getItem(`celik_kodu_active_state_${uid}`)).toBe(
      JSON.stringify({ id: 'w1', sets: 3 })
    );
    expect(mem.getItem('celik_excluded_exercises')).toBe(JSON.stringify(['bw_burpee']));
    expect(mem.getItem('celik_kodu_last_generated_workout')).toBe(
      JSON.stringify({ title: 'Day 1' })
    );

    // Copied into v2: namespace.
    expect(mem.getItem(`v2:gemini_api_key:${uid}`)).toBe('AIzaUserKey');
    expect(JSON.parse(mem.getItem(`v2:legacy_watch_vault:${uid}`) ?? 'null')).toEqual(watchVault);
    expect(mem.getItem(`v2:tredict_token:${uid}`)).toBe('tr_tok');
    expect(mem.getItem(`v2:intervals_token:${uid}`)).toBe('iv_tok');
    expect(mem.getItem(`v2:sync_seal:${uid}`)).toBe('seal_state_12345');
    expect(JSON.parse(mem.getItem(`v2:active_state:${uid}`) ?? 'null')).toEqual({
      id: 'w1',
      sets: 3,
    });
    expect(JSON.parse(mem.getItem(`v2:excluded_exercises:${uid}`) ?? 'null')).toEqual([
      'bw_burpee',
    ]);
    expect(JSON.parse(mem.getItem(`v2:last_generated_workout:${uid}`) ?? 'null')).toEqual({
      title: 'Day 1',
    });
  });

  it('ignores unscoped legacy watch tokens and unscoped Gemini keys to prevent cross-account leakage', () => {
    const mem = createMemoryStorage({
      celik_kodu_gemini_api_key: 'AIzaUnscopedShouldIgnore',
      celik_garmin_tredict_token: 'tr_unscoped_should_ignore',
      celik_garmin_intervals_token: 'iv_unscoped_should_ignore',
      celik_garmin_watch_vault_v1_usr_other: JSON.stringify({ sealedTredict: 'other_user' }),
      celik_kodu_gemini_api_key_usr_other: 'AIzaOtherUserKey',
      celik_garmin_tredict_token_usr_other: 'tr_other_user',
      celik_garmin_intervals_token_usr_other: 'iv_other_user',
      celik_kodu_cloud_seal_user_state_usr_other: 'seal_other_user',
      celik_kodu_cloud_seal_usr_other: 'seal_other_fallback',
    });

    const handoff = migrateLegacyKeysNonDestructively('usr_me', mem);
    expect(handoff.geminiApiKey).toBeNull();
    expect(handoff.watchVault).toBeNull();
    expect(handoff.tredictToken).toBeNull();
    expect(handoff.intervalsToken).toBeNull();
    expect(handoff.syncSeal).toBeNull();
    expect(mem.store.has('v2:gemini_api_key:usr_me')).toBe(false);
    expect(mem.store.has('v2:legacy_watch_vault:usr_me')).toBe(false);
    expect(mem.store.has('v2:tredict_token:usr_me')).toBe(false);
    expect(mem.store.has('v2:intervals_token:usr_me')).toBe(false);
    expect(mem.store.has('v2:sync_seal:usr_me')).toBe(false);
  });

  it('falls back from celik_kodu_cloud_seal_user_state_${uid} to celik_kodu_cloud_seal_${uid}', () => {
    const uid = 'usr_seal';
    const mem = createMemoryStorage({
      [`celik_kodu_cloud_seal_user_state_${uid}`]: '   ',
      [`celik_kodu_cloud_seal_${uid}`]: 'seal_fallback_12345',
    });

    const handoff = migrateLegacyKeysNonDestructively(uid, mem);
    expect(handoff.syncSeal).toBe('seal_fallback_12345');
    expect(mem.getItem(`v2:sync_seal:${uid}`)).toBe('seal_fallback_12345');
  });

  it('recovers cleanly from corrupt JSON and non-object/non-array values without crashing', () => {
    const mem = createMemoryStorage({
      celik_garmin_watch_vault_v1_usr_1: '{corrupt-vault',
      celik_kodu_active_state_usr_1: '{corrupt-json',
      celik_excluded_exercises: 'not-an-array',
      celik_kodu_last_generated_workout: '[1, 2, 3]',
      celik_kodu_gemini_api_key_usr_1: '   ',
      celik_garmin_tredict_token_usr_1: '',
      celik_kodu_cloud_seal_user_state_usr_1: '   ',
    });
    const handoff = readLegacyClientHandoff('usr_1', mem);
    expect(handoff.geminiApiKey).toBeNull();
    expect(handoff.watchVault).toBeNull();
    expect(handoff.tredictToken).toBeNull();
    expect(handoff.intervalsToken).toBeNull();
    expect(handoff.syncSeal).toBeNull();
    expect(handoff.activeWorkoutDraft).toBeNull();
    expect(handoff.excludedExerciseIds).toEqual([]);
    expect(handoff.lastGeneratedWorkout).toBeNull();
  });

  it('rejects JSON primitives, arrays for object fields, objects for array fields, and invalid array items', () => {
    const uid = 'usr_types';
    const mem = createMemoryStorage({
      [`celik_garmin_watch_vault_v1_${uid}`]: JSON.stringify(['not-an-object']),
      [`celik_kodu_active_state_${uid}`]: JSON.stringify(['array-not-object']),
      celik_kodu_last_generated_workout: JSON.stringify(42),
      celik_excluded_exercises: JSON.stringify({ bw_burpee: true }),
    });
    expect(readLegacyClientHandoff(uid, mem)).toEqual({
      geminiApiKey: null,
      watchVault: null,
      tredictToken: null,
      intervalsToken: null,
      syncSeal: null,
      activeWorkoutDraft: null,
      excludedExerciseIds: [],
      lastGeneratedWorkout: null,
    });

    const mixed = createMemoryStorage({
      celik_excluded_exercises: JSON.stringify([
        'bw_burpee',
        123,
        null,
        '',
        '   ',
        { id: 'x' },
        'kb_swing',
        'bw_burpee',
      ]),
    });
    expect(readLegacyClientHandoff(uid, mixed).excludedExerciseIds).toEqual([
      'bw_burpee',
      'kb_swing',
    ]);
  });

  it('preserves existing v2: values on subsequent reads and never overwrites them or mutates celik_* keys', () => {
    const uid = 'usr_repeat';
    const mem = createMemoryStorage({
      [`celik_kodu_gemini_api_key_${uid}`]: 'AIzaOldV1',
      [`celik_garmin_watch_vault_v1_${uid}`]: JSON.stringify({ enabled: true, sealedTredict: 'v1:old' }),
      [`celik_garmin_tredict_token_${uid}`]: 'tr_v1',
      [`celik_garmin_intervals_token_${uid}`]: 'iv_v1',
      [`celik_kodu_cloud_seal_user_state_${uid}`]: 'seal_v1_old',
      [`celik_kodu_active_state_${uid}`]: JSON.stringify({ id: 'v1_draft' }),
      celik_excluded_exercises: JSON.stringify(['bw_burpee']),
      celik_kodu_last_generated_workout: JSON.stringify({ title: 'V1 Plan' }),
      // Existing v2 values already modified by user:
      [`v2:gemini_api_key:${uid}`]: 'AIzaNewV2',
      [`v2:tredict_token:${uid}`]: 'tr_v2',
      [`v2:excluded_exercises:${uid}`]: JSON.stringify(['kb_snatch']),
      [`v2:last_generated_workout:${uid}`]: JSON.stringify({ title: 'V2 Plan' }),
    });
    const setSpy = vi.spyOn(mem, 'setItem');

    const handoff = migrateLegacyKeysNonDestructively(uid, mem);

    // Existing v2 values remain untouched.
    expect(mem.getItem(`v2:gemini_api_key:${uid}`)).toBe('AIzaNewV2');
    expect(mem.getItem(`v2:tredict_token:${uid}`)).toBe('tr_v2');
    expect(JSON.parse(mem.getItem(`v2:excluded_exercises:${uid}`) ?? 'null')).toEqual([
      'kb_snatch',
    ]);
    expect(JSON.parse(mem.getItem(`v2:last_generated_workout:${uid}`) ?? 'null')).toEqual({
      title: 'V2 Plan',
    });

    // Only missing v2 keys were copied; no celik_* key was written.
    const writtenKeys = setSpy.mock.calls.map(([k]) => k);
    expect(writtenKeys).toEqual([
      `v2:legacy_watch_vault:${uid}`,
      `v2:intervals_token:${uid}`,
      `v2:sync_seal:${uid}`,
      `v2:active_state:${uid}`,
    ]);
    expect(writtenKeys.some((k) => k.startsWith('celik_'))).toBe(false);

    // Returned handoff respects preserved v2 values where already set.
    expect(handoff.geminiApiKey).toBe('AIzaNewV2');
    expect(handoff.watchVault).toEqual({ enabled: true, sealedTredict: 'v1:old' });
    expect(handoff.tredictToken).toBe('tr_v2');
    expect(handoff.intervalsToken).toBe('iv_v1');
    expect(handoff.syncSeal).toBe('seal_v1_old');
    expect(handoff.activeWorkoutDraft).toEqual({ id: 'v1_draft' });
    expect(handoff.excludedExerciseIds).toEqual(['kb_snatch']);
    expect(handoff.lastGeneratedWorkout).toEqual({ title: 'V2 Plan' });
  });

  it('recovers safely when storage.getItem or storage.setItem throws SecurityError or QuotaExceededError', () => {
    const uid = 'usr_err';
    const throwingReadStorage = {
      getItem: () => {
        throw new DOMException('Blocked by sandbox', 'SecurityError');
      },
      setItem: () => {
        throw new DOMException('Blocked by sandbox', 'SecurityError');
      },
    };

    expect(() => readLegacyClientHandoff(uid, throwingReadStorage)).not.toThrow();
    expect(readLegacyClientHandoff(uid, throwingReadStorage)).toEqual({
      geminiApiKey: null,
      watchVault: null,
      tredictToken: null,
      intervalsToken: null,
      syncSeal: null,
      activeWorkoutDraft: null,
      excludedExerciseIds: [],
      lastGeneratedWorkout: null,
    });
    expect(() => migrateLegacyKeysNonDestructively(uid, throwingReadStorage)).not.toThrow();

    const quotaStorage = {
      getItem: (k: string) =>
        k === `celik_kodu_gemini_api_key_${uid}` ? 'AIzaQuotaKey' : null,
      setItem: () => {
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      },
    };
    const res = migrateLegacyKeysNonDestructively(uid, quotaStorage);
    expect(res.geminiApiKey).toBe('AIzaQuotaKey');
  });

  it('supports uid-scoped v1 excluded exercises and last generated workout keys with unscoped fallback', () => {
    const uid = 'usr_scoped';
    const mem = createMemoryStorage({
      [`celik_excluded_exercises_${uid}`]: JSON.stringify(['db_row']),
      celik_excluded_exercises: JSON.stringify(['bw_burpee']),
      [`celik_kodu_last_generated_workout_${uid}`]: JSON.stringify({ title: 'Scoped Day' }),
      celik_kodu_last_generated_workout: JSON.stringify({ title: 'Global Day' }),
    });

    const handoff = readLegacyClientHandoff(uid, mem);
    expect(handoff.excludedExerciseIds).toEqual(['db_row']);
    expect(handoff.lastGeneratedWorkout).toEqual({ title: 'Scoped Day' });
  });

  it('handles blank uid safely without reading or writing malformed scoped keys', () => {
    const mem = createMemoryStorage({
      celik_kodu_gemini_api_key_: 'should_not_read',
      celik_garmin_watch_vault_v1_: JSON.stringify({ bad: true }),
      celik_garmin_tredict_token_: 'should_not_read',
      celik_garmin_intervals_token_: 'should_not_read',
      celik_kodu_cloud_seal_user_state_: 'should_not_read',
      celik_kodu_active_state_: JSON.stringify({ bad: true }),
      celik_garmin_tredict_token: 'tr_global',
      celik_garmin_intervals_token: 'iv_global',
    });

    const handoff = migrateLegacyKeysNonDestructively('   ', mem);
    expect(handoff.geminiApiKey).toBeNull();
    expect(handoff.watchVault).toBeNull();
    expect(handoff.tredictToken).toBeNull();
    expect(handoff.intervalsToken).toBeNull();
    expect(handoff.syncSeal).toBeNull();
    expect(handoff.activeWorkoutDraft).toBeNull();
    expect(mem.store.has('v2:tredict_token:')).toBe(false);
    expect(mem.store.has('v2:tredict_token:   ')).toBe(false);
    expect(mem.store.has('v2:legacy_watch_vault:')).toBe(false);
    expect(mem.store.has('v2:sync_seal:')).toBe(false);
  });

  it('strips prototype-pollution keys from parsed JSON objects and recovers from corrupt existing v2 keys', () => {
    const uid = 'usr_proto';
    const mem = createMemoryStorage({
      [`celik_garmin_watch_vault_v1_${uid}`]:
        '{"enabled":true,"__proto__":{"vaultPolluted":true}}',
      [`celik_kodu_active_state_${uid}`]:
        '{"id":"w2","__proto__":{"polluted":true},"nested":{"constructor":"x"}}',
      [`v2:last_generated_workout:${uid}`]: '{corrupt-v2',
      celik_kodu_last_generated_workout: JSON.stringify({ title: 'Fallback V1' }),
    });

    const handoff = migrateLegacyKeysNonDestructively(uid, mem);
    expect(handoff.watchVault).toEqual({ enabled: true });
    expect(
      Object.prototype.hasOwnProperty.call(handoff.watchVault, '__proto__')
    ).toBe(false);
    expect(({} as Record<string, unknown>).vaultPolluted).toBeUndefined();
    expect(handoff.activeWorkoutDraft).toEqual({ id: 'w2', nested: {} });
    expect(
      Object.prototype.hasOwnProperty.call(handoff.activeWorkoutDraft, '__proto__')
    ).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(handoff.lastGeneratedWorkout).toBeNull();
    // Existing corrupt v2 key is not overwritten automatically.
    expect(mem.getItem(`v2:last_generated_workout:${uid}`)).toBe('{corrupt-v2');
  });
});
