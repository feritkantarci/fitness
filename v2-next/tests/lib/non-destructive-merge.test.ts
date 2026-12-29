import { describe, it, expect } from 'vitest';
import {
  stripForbiddenCloudSecrets,
  preserveLegacyWatchVault,
  buildSafeUserStatePatch,
} from '@/lib/non-destructive-merge';

describe('non-destructive Firestore merge & secret isolation (Review Focus #2)', () => {
  it('strips all forbidden credentials, API keys, and watch tokens recursively', () => {
    const input = {
      theme: 'dark',
      password: 'plain',
      passwordHash: 'abc',
      salt: 'xyz',
      geminiApiKey: 'AIzaTest',
      nested: { tredictToken: 't1', intervalsToken: 'i1', safeField: 42 },
    };
    const { sanitized, strippedKeys } = stripForbiddenCloudSecrets(input);
    expect(sanitized).toEqual({ theme: 'dark', nested: { safeField: 42 } });
    expect(strippedKeys.length).toBeGreaterThanOrEqual(6);
  });

  it('preserves existing v1 __watchVault untouched while rejecting new watchVault writes', () => {
    const existing = {
      plan_1: { id: 'p1' },
      __watchVault: { sealedTredict: 'legacy_xor', sealRef: 'ref1' },
    };
    const next = {
      plan_2: { id: 'p2' },
      __watchVault: { sealedTredict: 'v2_should_not_write' },
    };
    const merged = preserveLegacyWatchVault(existing, next);
    expect(merged.plan_2).toEqual({ id: 'p2' });
    expect(merged.__watchVault).toEqual(existing.__watchVault);
  });

  it('preserves deferred Phase 8 fields (mobilityTests) and __watchVault in user_state patch', () => {
    const existingDoc = {
      mobilityTests: { ankle: 10 },
      garminManifests: { __watchVault: { sealedTredict: 'keep_me' }, old: { a: 1 } },
      aiDoctrine: 'classic',
    };
    const { patch } = buildSafeUserStatePatch(existingDoc, {
      aiDoctrine: 'hybrid',
      garminManifests: { newPlan: { b: 2 } },
      gemini_api_key: 'AIzaShouldStrip',
    });
    expect(patch.aiDoctrine).toBe('hybrid');
    expect(patch).not.toHaveProperty('gemini_api_key');
    expect(patch).not.toHaveProperty('mobilityTests'); // untouched on merge write
    expect((patch.garminManifests as Record<string, unknown>).__watchVault).toEqual({
      sealedTredict: 'keep_me',
    });
  });

  it('strips secret-shaped values, additional secret keys, and prototype keys without mutating input', () => {
    const input = JSON.parse(
      '{"theme":"dark","unsalted":true,"passwd":"p","pwd":"q","user_salt":"s","salt_v2":"s2","openaiKey":"k","client_secret":"c","privateKey":"pk","access_token":"at","refreshToken":"rt","gcal_token":"gt","note":"AIzaSyD1234567890abcdef123","notes":["ok","sk-1234567890abcdef1234"],"__proto__":{"polluted":true}}'
    ) as Record<string, unknown>;
    const snapshot = JSON.stringify(input);

    const { sanitized, strippedKeys } = stripForbiddenCloudSecrets(input);

    expect(JSON.stringify(input)).toBe(snapshot);
    expect(sanitized).toEqual({ theme: 'dark', unsalted: true, notes: ['ok'] });
    expect(Object.prototype.hasOwnProperty.call(sanitized, '__proto__')).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(strippedKeys).toEqual(
      expect.arrayContaining([
        'passwd',
        'pwd',
        'user_salt',
        'salt_v2',
        'openaiKey',
        'client_secret',
        'privateKey',
        'access_token',
        'refreshToken',
        'gcal_token',
        'note',
        'notes[1]',
      ])
    );
  });

  it('handles circular references safely without throwing', () => {
    const cyclic: Record<string, unknown> = { ok: 1 };
    cyclic.self = cyclic;
    const { sanitized } = stripForbiddenCloudSecrets(cyclic);
    expect(sanitized.ok).toBe(1);
    expect(sanitized.self).toBeUndefined();
  });

  it('does not invent __watchVault when absent and avoids mutating inputs', () => {
    const existing = { plan_1: { id: 'p1' } };
    const next = { plan_2: { id: 'p2' }, __watchVault: { sealedTredict: 'reject_me' } };
    const merged = preserveLegacyWatchVault(existing, next);

    expect(merged).toEqual({ plan_2: { id: 'p2' } });
    expect(merged).not.toHaveProperty('__watchVault');
    expect(next.__watchVault).toEqual({ sealedTredict: 'reject_me' });
  });

  it('clones preserved __watchVault without mutating existingManifests and blocks non-object overwrite', () => {
    const existingDoc = {
      aiDoctrine: 'classic',
      profileMeta: { unit: 'kg' },
      garminManifests: { __watchVault: { sealedTredict: 'keep_me', sealRef: 'r1' } },
    };

    const { patch, strippedKeys } = buildSafeUserStatePatch(existingDoc, {
      aiDoctrine: 'classic', // unchanged -> omitted
      profileMeta: { geminiApiKey: 'AIzaTest' }, // secret-only object -> must not clobber profileMeta
      garminManifests: null, // malformed overwrite -> must not wipe legacy __watchVault
    });

    expect(patch).toEqual({});
    expect(strippedKeys).toContain('profileMeta.geminiApiKey');

    const { patch: patch2, strippedKeys: stripped2 } = buildSafeUserStatePatch(existingDoc, {
      garminManifests: { plan_a: { id: 'a' }, __watchVault: { sealedTredict: 'evil' } },
    });
    const manifestsOut = patch2.garminManifests as Record<string, unknown>;
    expect(manifestsOut.__watchVault).toEqual({ sealedTredict: 'keep_me', sealRef: 'r1' });
    expect(manifestsOut.__watchVault).not.toBe(existingDoc.garminManifests.__watchVault);
    expect(stripped2).toContain('garminManifests.__watchVault');
  });

  it('strips secrets from plain objects spoofing Firestore sentinel fields (_methodName, toDate)', () => {
    const spoofMethod = { _methodName: 'spoof', geminiApiKey: 'AIzaSyTest1234567890' };
    const toDateFn = () => new Date('2026-01-01T00:00:00Z');
    const spoofTimestamp = { toDate: toDateFn, password: 'secret' };

    const resMethod = stripForbiddenCloudSecrets(spoofMethod);
    expect(resMethod.sanitized).toEqual({ _methodName: 'spoof' });
    expect(resMethod.strippedKeys).toContain('geminiApiKey');
    expect(spoofMethod.geminiApiKey).toBe('AIzaSyTest1234567890');

    const resTimestamp = stripForbiddenCloudSecrets(spoofTimestamp);
    expect(resTimestamp.sanitized).toEqual({ toDate: toDateFn });
    expect(resTimestamp.strippedKeys).toContain('password');
    expect(spoofTimestamp.password).toBe('secret');

    const { patch, strippedKeys } = buildSafeUserStatePatch(undefined, {
      fakeSentinel: { _methodName: 'spoof', geminiApiKey: 'AIzaSyTest1234567890' },
      fakeTs: { toDate: toDateFn, password: 'secret' },
    });
    expect(patch.fakeSentinel).toEqual({ _methodName: 'spoof' });
    expect(patch.fakeTs).toEqual({ toDate: toDateFn });
    expect(strippedKeys).toEqual(
      expect.arrayContaining(['fakeSentinel.geminiApiKey', 'fakeTs.password'])
    );
  });

  it('keeps real class-instance sentinels opaque while stripping plain objects', () => {
    class MockFieldValue {
      readonly _methodName: string;
      constructor(methodName: string) {
        this._methodName = methodName;
      }
    }
    const sentinel = new MockFieldValue('serverTimestamp');
    const { sanitized, strippedKeys } = stripForbiddenCloudSecrets({ updatedAt: sentinel });
    expect(sanitized.updatedAt).toBe(sentinel);
    expect(strippedKeys).toEqual([]);
  });

  it('omits garminManifests from patch when all incoming keys were stripped (secret or __watchVault)', () => {
    const existingDoc = {
      garminManifests: {
        existingPlan: { id: 'p_keep' },
        __watchVault: { sealedTredict: 'keep_me' },
      },
    };

    const secretOnly = buildSafeUserStatePatch(existingDoc, {
      garminManifests: { tredictToken: 'bad' },
    });
    expect(secretOnly.patch).not.toHaveProperty('garminManifests');
    expect(secretOnly.strippedKeys).toContain('garminManifests.tredictToken');

    const vaultOnly = buildSafeUserStatePatch(existingDoc, {
      garminManifests: { __watchVault: { sealedTredict: 'evil' } },
    });
    expect(vaultOnly.patch).not.toHaveProperty('garminManifests');
    expect(vaultOnly.strippedKeys).toContain('garminManifests.__watchVault');

    const vaultOnlyNoExisting = buildSafeUserStatePatch(undefined, {
      garminManifests: { __watchVault: { sealedTredict: 'evil' } },
    });
    expect(vaultOnlyNoExisting.patch).not.toHaveProperty('garminManifests');
    expect(vaultOnlyNoExisting.strippedKeys).toContain('garminManifests.__watchVault');
  });

  it('strips v1 sealed secret fields and middle-word token keys while leaving legacy __watchVault untouched', () => {
    const input = {
      theme: 'dark',
      sealedTredict: 'v1:t',
      sealedIntervals: 'v1:i',
      sealedGateway: 'v1:g',
      sealedAiKey: 'v1:ai',
      tredictApiToken: 'ta',
      intervals_api_token: 'ia',
      gcalAccessToken: 'ga',
      bearerToken: 'bt',
      auth_bearer_token: 'abt',
      idToken: 'it',
      firebase_id_token: 'fit',
    };
    const { sanitized, strippedKeys } = stripForbiddenCloudSecrets(input);
    expect(sanitized).toEqual({ theme: 'dark' });
    expect(strippedKeys).toEqual(
      expect.arrayContaining([
        'sealedTredict',
        'sealedIntervals',
        'sealedGateway',
        'sealedAiKey',
        'tredictApiToken',
        'intervals_api_token',
        'gcalAccessToken',
        'bearerToken',
        'auth_bearer_token',
        'idToken',
        'firebase_id_token',
      ])
    );

    const existingDoc = {
      garminManifests: {
        __watchVault: {
          sealedTredict: 'v1:legacy_t',
          sealedIntervals: 'v1:legacy_i',
          sealedGateway: 'v1:legacy_g',
          sealRef: 'ref1234567',
        },
        oldPlan: { id: 'p0' },
      },
    };
    const { patch, strippedKeys: patchStripped } = buildSafeUserStatePatch(existingDoc, {
      sealedTredict: 'incoming_should_strip',
      tredictApiToken: 'incoming_token_should_strip',
      garminManifests: {
        newPlan: { id: 'p1' },
        sealedTredict: 'nested_incoming_should_strip',
      },
    });
    expect(patch).not.toHaveProperty('sealedTredict');
    expect(patch).not.toHaveProperty('tredictApiToken');
    const manifests = patch.garminManifests as Record<string, unknown>;
    expect(manifests).not.toHaveProperty('sealedTredict');
    expect(manifests.newPlan).toEqual({ id: 'p1' });
    expect(manifests.__watchVault).toEqual(existingDoc.garminManifests.__watchVault);
    expect(patchStripped).toEqual(
      expect.arrayContaining([
        'sealedTredict',
        'tredictApiToken',
        'garminManifests.sealedTredict',
      ])
    );
  });

  it('preserves allowlisted non-secret user_profiles password metadata while still stripping real password/hash/salt fields', () => {
    const profileUpdate = {
      passwordStrengthLevel: 'strong',
      passwordUpdatedAt: '2026-12-29T10:00:00.000Z',
      mustChangePassword: false,
      password: 'plaintext_password',
      passwordHash: 'sha256_hash',
      passwd: 'p',
      pwd: 'q',
      salt: 'random_salt',
      user_salt: 'user_salt_val',
    };
    const { sanitized, strippedKeys } = stripForbiddenCloudSecrets(profileUpdate);
    expect(sanitized).toEqual({
      passwordStrengthLevel: 'strong',
      passwordUpdatedAt: '2026-12-29T10:00:00.000Z',
      mustChangePassword: false,
    });
    expect(strippedKeys).toEqual(
      expect.arrayContaining(['password', 'passwordHash', 'passwd', 'pwd', 'salt', 'user_salt'])
    );

    // Value-level secret detection still blocks secret-shaped values placed inside metadata keys.
    const spoofed = stripForbiddenCloudSecrets({
      passwordStrengthLevel: 'AIzaSyD1234567890abcdef123',
      passwordUpdatedAt: '2026-12-29T10:00:00.000Z',
    });
    expect(spoofed.sanitized).toEqual({ passwordUpdatedAt: '2026-12-29T10:00:00.000Z' });
    expect(spoofed.strippedKeys).toEqual(['passwordStrengthLevel']);
  });
});
