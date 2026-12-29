import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import {
  REQUIRED_BACKUP_COLLECTIONS,
  validateBackupManifest,
  parseArgs,
  ensureSecureBackupDir,
  writeSecureBackupFile,
  loadServiceAccountJson,
} from '../../scripts/backup-firestore.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SCRIPT_PATH = path.resolve(__dirname, '../../scripts/backup-firestore.mjs');

const EXPECTED_COLLECTIONS = [
  'user_roles',
  'user_profiles',
  'usernames',
  'workout_logs',
  'scale_logs',
  'measurement_logs',
  'user_state',
  'coach_directives',
  'custom_programs',
  'exercise_bug_reports',
  'app_system',
  'system_telemetry',
] as const;

describe('Firestore backup manifest verifier', () => {
  it('requires all 12 live Firestore collections before allowing Phase 1 write tests', () => {
    expect(REQUIRED_BACKUP_COLLECTIONS).toHaveLength(12);
    expect([...REQUIRED_BACKUP_COLLECTIONS]).toEqual([...EXPECTED_COLLECTIONS]);

    const full = {
      projectId: 'fitness-4f427',
      exportedAt: '2026-12-29T00:00:00.000Z',
      collections: Object.fromEntries(REQUIRED_BACKUP_COLLECTIONS.map((c: string) => [c, { docCount: 1 }])),
    };
    expect(validateBackupManifest(full)).toEqual({ valid: true, missingCollections: [] });

    const incomplete = { ...full, collections: { user_profiles: { docCount: 1 } } };
    const res = validateBackupManifest(incomplete);
    expect(res.valid).toBe(false);
    expect(res.missingCollections).toContain('workout_logs');
    expect(res.missingCollections).toContain('app_system');
  });

  it('accepts docCount of 0 for empty collections when projectId and exportedAt are valid', () => {
    const emptyValid = {
      projectId: 'fitness-4f427',
      exportedAt: '2026-12-29T12:34:56.000Z',
      collections: Object.fromEntries(REQUIRED_BACKUP_COLLECTIONS.map((c: string) => [c, { docCount: 0 }])),
    };
    expect(validateBackupManifest(emptyValid)).toEqual({ valid: true, missingCollections: [] });
  });

  it('handles null, undefined, and malformed manifests safely without throwing', () => {
    for (const malformed of [null, undefined, '', 42, [], {}, { collections: null }]) {
      const res = validateBackupManifest(malformed);
      expect(res.valid).toBe(false);
      expect(res.missingCollections).toHaveLength(12);
    }
  });

  it('rejects manifests with wrong or missing projectId or invalid exportedAt', () => {
    const validCollections = Object.fromEntries(
      REQUIRED_BACKUP_COLLECTIONS.map((c: string) => [c, { docCount: 2 }])
    );

    const wrongProject = {
      projectId: 'other-project',
      exportedAt: '2026-12-29T00:00:00.000Z',
      collections: validCollections,
    };
    expect(validateBackupManifest(wrongProject).valid).toBe(false);

    const missingProject = {
      exportedAt: '2026-12-29T00:00:00.000Z',
      collections: validCollections,
    };
    expect(validateBackupManifest(missingProject).valid).toBe(false);

    for (const badDate of [undefined, null, '', 'not-a-timestamp', 12345]) {
      const invalidDate = {
        projectId: 'fitness-4f427',
        exportedAt: badDate,
        collections: validCollections,
      };
      expect(validateBackupManifest(invalidDate).valid).toBe(false);
    }
  });

  it('flags collections with missing or invalid numeric docCount', () => {
    const baseCollections = Object.fromEntries(
      REQUIRED_BACKUP_COLLECTIONS.map((c: string) => [c, { docCount: 3 }])
    );
    const badManifest = {
      projectId: 'fitness-4f427',
      exportedAt: '2026-12-29T00:00:00.000Z',
      collections: {
        ...baseCollections,
        workout_logs: { docCount: -1 },
        user_state: { docCount: '3' },
        app_system: {},
        system_telemetry: null,
      },
    };
    const res = validateBackupManifest(badManifest);
    expect(res.valid).toBe(false);
    expect(res.missingCollections).toEqual([
      'workout_logs',
      'user_state',
      'app_system',
      'system_telemetry',
    ]);
  });

  it('supports --dry-run CLI mode listing all 12 collections and known subcollections without credentials', () => {
    const out = execFileSync(process.execPath, [SCRIPT_PATH, '--dry-run'], {
      encoding: 'utf8',
      env: { ...process.env, GOOGLE_APPLICATION_CREDENTIALS: '' },
    });
    for (const col of EXPECTED_COLLECTIONS) {
      expect(out).toContain(col);
    }
    expect(out).toContain('workout_logs/*/items');
    expect(out).toContain('user_state/*/days');
  });

  it('supports --verify <manifest.json> for both valid and invalid manifests', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'backup-manifest-test-'));
    try {
      const validPath = path.join(tmpDir, 'valid.json');
      const invalidPath = path.join(tmpDir, 'invalid.json');

      fs.writeFileSync(
        validPath,
        JSON.stringify({
          projectId: 'fitness-4f427',
          exportedAt: '2026-12-29T00:00:00.000Z',
          collections: Object.fromEntries(REQUIRED_BACKUP_COLLECTIONS.map((c: string) => [c, { docCount: 5 }])),
        }),
        'utf8'
      );
      fs.writeFileSync(
        invalidPath,
        JSON.stringify({
          projectId: 'fitness-4f427',
          exportedAt: '2026-12-29T00:00:00.000Z',
          collections: { user_profiles: { docCount: 1 } },
        }),
        'utf8'
      );

      const okRes = spawnSync(process.execPath, [SCRIPT_PATH, '--verify', validPath], {
        encoding: 'utf8',
      });
      expect(okRes.status).toBe(0);

      const failRes = spawnSync(process.execPath, [SCRIPT_PATH, '--verify', invalidPath], {
        encoding: 'utf8',
      });
      expect(failRes.status).not.toBe(0);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('refuses live export clearly when GOOGLE_APPLICATION_CREDENTIALS is missing', () => {
    const env = { ...process.env };
    delete env.GOOGLE_APPLICATION_CREDENTIALS;
    const res = spawnSync(process.execPath, [SCRIPT_PATH], {
      encoding: 'utf8',
      env,
    });
    expect(res.status).not.toBe(0);
    expect(`${res.stdout}\n${res.stderr}`).toContain('GOOGLE_APPLICATION_CREDENTIALS');
  });

  it('rejects fractional numeric docCount values in validateBackupManifest', () => {
    const baseCollections = Object.fromEntries(
      REQUIRED_BACKUP_COLLECTIONS.map((c: string) => [c, { docCount: 2 }])
    );
    const fractionalManifest = {
      projectId: 'fitness-4f427',
      exportedAt: '2026-12-29T00:00:00.000Z',
      collections: {
        ...baseCollections,
        workout_logs: { docCount: 1.5 },
        scale_logs: { docCount: Number.NaN },
        measurement_logs: { docCount: Number.POSITIVE_INFINITY },
      },
    };
    const res = validateBackupManifest(fractionalManifest);
    expect(res.valid).toBe(false);
    expect(res.missingCollections).toEqual([
      'workout_logs',
      'scale_logs',
      'measurement_logs',
    ]);
  });

  it('rejects --verify or --out when value is missing or followed by another flag', () => {
    expect(parseArgs(['--verify', '--dry-run']).error).toBeTruthy();
    expect(parseArgs(['--out', '--dry-run']).error).toBeTruthy();
    expect(parseArgs(['--verify']).error).toBeTruthy();
    expect(parseArgs(['--out']).error).toBeTruthy();

    for (const args of [
      ['--verify', '--dry-run'],
      ['--out', '--dry-run'],
      ['--verify'],
      ['--out'],
    ]) {
      const res = spawnSync(process.execPath, [SCRIPT_PATH, ...args], {
        encoding: 'utf8',
      });
      expect(res.status).toBe(1);
      expect(res.stderr).toContain('[backup-firestore] ERROR:');
    }
  });

  it('reports a safe error on malformed service-account JSON without leaking secret fragments', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'backup-sa-test-'));
    try {
      const saPath = path.join(tmpDir, 'bad-sa.json');
      const secretFragment = 'BEGIN_FAKE_PRIVATE_KEY_LEAK_CANARY_98765';
      fs.writeFileSync(saPath, `{ "private_key": "${secretFragment}`, 'utf8');

      expect(() => loadServiceAccountJson(saPath)).toThrow('Service account JSON could not be parsed');
      try {
        loadServiceAccountJson(saPath);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        expect(msg).not.toContain(secretFragment);
        expect(msg).not.toContain('private_key');
      }

      const cliRes = spawnSync(process.execPath, [SCRIPT_PATH], {
        encoding: 'utf8',
        env: { ...process.env, GOOGLE_APPLICATION_CREDENTIALS: saPath },
      });
      expect(cliRes.status).toBe(1);
      expect(cliRes.stderr).toContain('Service account JSON could not be parsed');
      expect(`${cliRes.stdout}\n${cliRes.stderr}`).not.toContain(secretFragment);
      expect(`${cliRes.stdout}\n${cliRes.stderr}`).not.toContain('private_key');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('enforces 0o700 backup directories and 0o600 backup files even with permissive umask', () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'backup-perm-test-'));
    const prevUmask = process.umask(0o000);
    try {
      const backupDir = path.join(tmpRoot, 'secure-dir');
      const backupFile = path.join(backupDir, 'manifest.json');

      ensureSecureBackupDir(backupDir);
      writeSecureBackupFile(backupFile, JSON.stringify({ ok: true }));

      expect(fs.statSync(backupDir).mode & 0o777).toBe(0o700);
      expect(fs.statSync(backupFile).mode & 0o777).toBe(0o600);
    } finally {
      process.umask(prevUmask);
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });
});
