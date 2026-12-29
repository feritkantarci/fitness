import { describe, expect, it, vi } from 'vitest';
import {
  clearDeviceKeys,
  readDeviceKeys,
  saveDeviceKeys,
  type DeviceKeysStorage,
} from '@/data/local/device-keys';

function createMemoryStorage(seed: Record<string, string> = {}) {
  const store = new Map(Object.entries(seed));
  const storage: DeviceKeysStorage & { store: Map<string, string> } = {
    store,
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
  };
  return storage;
}

describe('device-keys store (3A device-only v2: namespace)', () => {
  it('non-destructively inherits UID-scoped v1 keys on first read without deleting celik_* keys', () => {
    const uid = 'usr_alpha';
    const vault = JSON.stringify({ enabled: true, sealedTredict: 'v1:sealed' });
    const mem = createMemoryStorage({
      [`celik_kodu_gemini_api_key_${uid}`]: 'AIzaAlpha',
      [`celik_garmin_tredict_token_${uid}`]: 'tr_alpha',
      [`celik_garmin_intervals_token_${uid}`]: 'iv_alpha',
      [`celik_garmin_watch_vault_v1_${uid}`]: vault,
    });
    const removeSpy = vi.spyOn(mem, 'removeItem');

    const keys = readDeviceKeys(uid, mem);

    expect(keys).toEqual({
      geminiApiKey: 'AIzaAlpha',
      tredictToken: 'tr_alpha',
      intervalsToken: 'iv_alpha',
      hasLegacyWatchVault: true,
    });
    expect(removeSpy).not.toHaveBeenCalled();

    // Copied into v2: namespace.
    expect(mem.getItem(`v2:gemini_api_key:${uid}`)).toBe('AIzaAlpha');
    expect(mem.getItem(`v2:tredict_token:${uid}`)).toBe('tr_alpha');
    expect(mem.getItem(`v2:intervals_token:${uid}`)).toBe('iv_alpha');
    expect(JSON.parse(mem.getItem(`v2:legacy_watch_vault:${uid}`) ?? 'null')).toEqual({
      enabled: true,
      sealedTredict: 'v1:sealed',
    });

    // Originals remain untouched for v1 rollback.
    expect(mem.getItem(`celik_kodu_gemini_api_key_${uid}`)).toBe('AIzaAlpha');
    expect(mem.getItem(`celik_garmin_tredict_token_${uid}`)).toBe('tr_alpha');
    expect(mem.getItem(`celik_garmin_intervals_token_${uid}`)).toBe('iv_alpha');
    expect(mem.getItem(`celik_garmin_watch_vault_v1_${uid}`)).toBe(vault);
  });

  it('ignores unscoped legacy keys and other users credentials', () => {
    const mem = createMemoryStorage({
      celik_kodu_gemini_api_key: 'AIzaUnscoped',
      celik_garmin_tredict_token: 'tr_unscoped',
      celik_garmin_intervals_token: 'iv_unscoped',
      celik_kodu_gemini_api_key_usr_other: 'AIzaOther',
      celik_garmin_tredict_token_usr_other: 'tr_other',
      celik_garmin_intervals_token_usr_other: 'iv_other',
      celik_garmin_watch_vault_v1_usr_other: JSON.stringify({ sealedTredict: 'other' }),
    });

    expect(readDeviceKeys('usr_me', mem)).toEqual({
      geminiApiKey: '',
      tredictToken: '',
      intervalsToken: '',
      hasLegacyWatchVault: false,
    });
    expect(mem.store.has('v2:gemini_api_key:usr_me')).toBe(false);
    expect(mem.store.has('v2:tredict_token:usr_me')).toBe(false);
    expect(mem.store.has('v2:intervals_token:usr_me')).toBe(false);
    expect(mem.store.has('v2:legacy_watch_vault:usr_me')).toBe(false);
  });

  it('saveDeviceKeys writes strictly to v2: keys, trims values, and never touches celik_* keys', () => {
    const uid = 'usr_save';
    const mem = createMemoryStorage({
      [`celik_kodu_gemini_api_key_${uid}`]: 'AIzaOldV1',
      [`celik_garmin_tredict_token_${uid}`]: 'tr_old_v1',
      [`celik_garmin_intervals_token_${uid}`]: 'iv_old_v1',
    });
    const setSpy = vi.spyOn(mem, 'setItem');
    const removeSpy = vi.spyOn(mem, 'removeItem');

    saveDeviceKeys(
      uid,
      {
        geminiApiKey: '  AIzaNewV2  ',
        tredictToken: '   ',
      },
      mem
    );

    expect(mem.getItem(`v2:gemini_api_key:${uid}`)).toBe('AIzaNewV2');
    expect(mem.getItem(`v2:tredict_token:${uid}`)).toBeNull();
    expect(removeSpy).toHaveBeenCalledWith(`v2:tredict_token:${uid}`);

    // Neither setItem nor removeItem ever touched any celik_* key.
    for (const [k] of setSpy.mock.calls) {
      expect(k.startsWith('celik_')).toBe(false);
    }
    for (const [k] of removeSpy.mock.calls) {
      expect(k.startsWith('celik_')).toBe(false);
    }
    expect(mem.getItem(`celik_kodu_gemini_api_key_${uid}`)).toBe('AIzaOldV1');
    expect(mem.getItem(`celik_garmin_tredict_token_${uid}`)).toBe('tr_old_v1');
    expect(mem.getItem(`celik_garmin_intervals_token_${uid}`)).toBe('iv_old_v1');

    // Next read keeps cleared tredictToken empty (no re-import) while still inheriting intervalsToken.
    expect(readDeviceKeys(uid, mem)).toEqual({
      geminiApiKey: 'AIzaNewV2',
      tredictToken: '',
      intervalsToken: 'iv_old_v1',
      hasLegacyWatchVault: false,
    });

    // Re-saving a previously cleared key stores it and returns it on read.
    saveDeviceKeys(uid, { tredictToken: 'tr_fresh_v2' }, mem);
    expect(readDeviceKeys(uid, mem)).toEqual({
      geminiApiKey: 'AIzaNewV2',
      tredictToken: 'tr_fresh_v2',
      intervalsToken: 'iv_old_v1',
      hasLegacyWatchVault: false,
    });
  });

  it('clearDeviceKeys clears only v2: keys, preserves celik_* originals, and prevents legacy re-import', () => {
    const uid = 'usr_clear';
    const vault = JSON.stringify({ enabled: true, sealedTredict: 'v1:sealed' });
    const mem = createMemoryStorage({
      [`celik_kodu_gemini_api_key_${uid}`]: 'AIzaOldV1',
      [`celik_garmin_tredict_token_${uid}`]: 'tr_old_v1',
      [`celik_garmin_intervals_token_${uid}`]: 'iv_old_v1',
      [`celik_garmin_watch_vault_v1_${uid}`]: vault,
    });

    // First read copies to v2:
    expect(readDeviceKeys(uid, mem).geminiApiKey).toBe('AIzaOldV1');

    clearDeviceKeys(uid, mem);

    expect(mem.getItem(`v2:gemini_api_key:${uid}`)).toBeNull();
    expect(mem.getItem(`v2:tredict_token:${uid}`)).toBeNull();
    expect(mem.getItem(`v2:intervals_token:${uid}`)).toBeNull();
    expect(mem.getItem(`v2:legacy_watch_vault:${uid}`)).toBeNull();

    // Legacy v1 keys remain completely untouched for rollback.
    expect(mem.getItem(`celik_kodu_gemini_api_key_${uid}`)).toBe('AIzaOldV1');
    expect(mem.getItem(`celik_garmin_tredict_token_${uid}`)).toBe('tr_old_v1');
    expect(mem.getItem(`celik_garmin_intervals_token_${uid}`)).toBe('iv_old_v1');
    expect(mem.getItem(`celik_garmin_watch_vault_v1_${uid}`)).toBe(vault);

    // Subsequent read does NOT re-import legacy keys after explicit clear.
    expect(readDeviceKeys(uid, mem)).toEqual({
      geminiApiKey: '',
      tredictToken: '',
      intervalsToken: '',
      hasLegacyWatchVault: false,
    });

    // Saving one new key afterwards only surfaces that key; other cleared legacy keys stay cleared.
    saveDeviceKeys(uid, { intervalsToken: 'iv_brand_new' }, mem);
    expect(readDeviceKeys(uid, mem)).toEqual({
      geminiApiKey: '',
      tredictToken: '',
      intervalsToken: 'iv_brand_new',
      hasLegacyWatchVault: false,
    });
  });

  it('strictly isolates two users on the same browser', () => {
    const mem = createMemoryStorage({
      celik_kodu_gemini_api_key_usr_a: 'AIzaUserA',
      celik_garmin_tredict_token_usr_a: 'tr_a',
      celik_kodu_gemini_api_key_usr_b: 'AIzaUserB',
      celik_garmin_intervals_token_usr_b: 'iv_b',
    });

    saveDeviceKeys('usr_a', { geminiApiKey: 'AIzaUserA_v2' }, mem);
    expect(readDeviceKeys('usr_a', mem)).toEqual({
      geminiApiKey: 'AIzaUserA_v2',
      tredictToken: 'tr_a',
      intervalsToken: '',
      hasLegacyWatchVault: false,
    });
    expect(readDeviceKeys('usr_b', mem)).toEqual({
      geminiApiKey: 'AIzaUserB',
      tredictToken: '',
      intervalsToken: 'iv_b',
      hasLegacyWatchVault: false,
    });

    clearDeviceKeys('usr_a', mem);
    expect(readDeviceKeys('usr_a', mem)).toEqual({
      geminiApiKey: '',
      tredictToken: '',
      intervalsToken: '',
      hasLegacyWatchVault: false,
    });
    expect(readDeviceKeys('usr_b', mem)).toEqual({
      geminiApiKey: 'AIzaUserB',
      tredictToken: '',
      intervalsToken: 'iv_b',
      hasLegacyWatchVault: false,
    });
  });

  it('recovers safely for blank UIDs, missing storage, corrupt vault JSON, and throwing storage', () => {
    const mem = createMemoryStorage({
      'v2:legacy_watch_vault:usr_corrupt': '{not-json',
      'v2:gemini_api_key:usr_corrupt': '  AIzaOk  ',
    });
    expect(readDeviceKeys('   ', mem)).toEqual({
      geminiApiKey: '',
      tredictToken: '',
      intervalsToken: '',
      hasLegacyWatchVault: false,
    });
    expect(() => saveDeviceKeys('', { geminiApiKey: 'ignored' }, mem)).not.toThrow();
    expect(() => clearDeviceKeys('  ', mem)).not.toThrow();
    expect(mem.store.size).toBe(2);

    expect(readDeviceKeys('usr_corrupt', mem)).toEqual({
      geminiApiKey: 'AIzaOk',
      tredictToken: '',
      intervalsToken: '',
      hasLegacyWatchVault: false,
    });

    expect(readDeviceKeys('usr_none', null)).toEqual({
      geminiApiKey: '',
      tredictToken: '',
      intervalsToken: '',
      hasLegacyWatchVault: false,
    });
    expect(() => saveDeviceKeys('usr_none', { geminiApiKey: 'x' }, null)).not.toThrow();
    expect(() => clearDeviceKeys('usr_none', null)).not.toThrow();

    const throwing: DeviceKeysStorage = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {
        throw new Error('SecurityError');
      },
    };
    expect(readDeviceKeys('usr_throw', throwing)).toEqual({
      geminiApiKey: '',
      tredictToken: '',
      intervalsToken: '',
      hasLegacyWatchVault: false,
    });
    expect(() => saveDeviceKeys('usr_throw', { geminiApiKey: 'x' }, throwing)).not.toThrow();
    expect(() => clearDeviceKeys('usr_throw', throwing)).not.toThrow();
  });
});
