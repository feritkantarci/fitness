#!/usr/bin/env node
/**
 * Read-only Firestore backup & manifest verification utility for Çelik Kodu v2.
 *
 * Strictly read-only: NEVER performs any write, update, or delete against Firestore.
 *
 * Usage:
 *   node scripts/backup-firestore.mjs --dry-run
 *   node scripts/backup-firestore.mjs --verify <manifest.json>
 *   GOOGLE_APPLICATION_CREDENTIALS=/path/to/sa.json node scripts/backup-firestore.mjs --out <local-dir>
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const FIRESTORE_PROJECT_ID = 'fitness-4f427';

export const REQUIRED_BACKUP_COLLECTIONS = Object.freeze([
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
]);

export const KNOWN_SUBCOLLECTIONS = Object.freeze([
  'workout_logs/*/items',
  'user_state/*/days',
]);

/**
 * Validate a Firestore backup manifest before allowing Phase 1 write tests.
 *
 * @param {unknown} manifest
 * @returns {{ valid: boolean; missingCollections: string[] }}
 */
export function validateBackupManifest(manifest) {
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
    return {
      valid: false,
      missingCollections: [...REQUIRED_BACKUP_COLLECTIONS],
    };
  }

  /** @type {Record<string, unknown>} */
  const record = /** @type {Record<string, unknown>} */ (manifest);

  const projectOk = record.projectId === FIRESTORE_PROJECT_ID;
  const exportedAtOk =
    typeof record.exportedAt === 'string' &&
    record.exportedAt.trim().length > 0 &&
    !Number.isNaN(Date.parse(record.exportedAt));

  const rawCollections = record.collections;
  if (!rawCollections || typeof rawCollections !== 'object' || Array.isArray(rawCollections)) {
    return {
      valid: false,
      missingCollections: [...REQUIRED_BACKUP_COLLECTIONS],
    };
  }

  /** @type {Record<string, unknown>} */
  const collections = /** @type {Record<string, unknown>} */ (rawCollections);
  /** @type {string[]} */
  const missingCollections = [];

  for (const name of REQUIRED_BACKUP_COLLECTIONS) {
    const entry = collections[name];
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      missingCollections.push(name);
      continue;
    }
    const docCount = /** @type {Record<string, unknown>} */ (entry).docCount;
    if (typeof docCount !== 'number' || !Number.isInteger(docCount) || docCount < 0) {
      missingCollections.push(name);
    }
  }

  return {
    valid: projectOk && exportedAtOk && missingCollections.length === 0,
    missingCollections,
  };
}

/**
 * Create a backup directory restricted to owner access (0o700) regardless of umask.
 *
 * @param {string} dirPath
 * @returns {string}
 */
export function ensureSecureBackupDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true, mode: 0o700 });
  fs.chmodSync(dirPath, 0o700);
  return dirPath;
}

/**
 * Write a backup JSON file restricted to owner read/write (0o600) regardless of umask.
 *
 * @param {string} filePath
 * @param {string} content
 * @returns {string}
 */
export function writeSecureBackupFile(filePath, content) {
  fs.writeFileSync(filePath, content, { encoding: 'utf8', mode: 0o600 });
  fs.chmodSync(filePath, 0o600);
  return filePath;
}

/**
 * Parse a service account JSON file without ever leaking file contents or key fragments in errors.
 *
 * @param {string} credPath
 * @returns {Record<string, unknown>}
 */
export function loadServiceAccountJson(credPath) {
  /** @type {string} */
  let raw;
  try {
    raw = fs.readFileSync(credPath, 'utf8');
  } catch {
    throw new Error('Service account JSON could not be read');
  }

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('invalid');
    }
    return /** @type {Record<string, unknown>} */ (parsed);
  } catch {
    throw new Error('Service account JSON could not be parsed');
  }
}

/**
 * Parse CLI flags from argv.
 *
 * @param {string[]} argv
 */
export function parseArgs(argv) {
  let dryRun = false;
  let verifyFlag = false;
  let verifyPath = '';
  let outFlag = false;
  let outDir = '';
  let error = '';

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--dry-run') {
      dryRun = true;
    } else if (arg === '--verify') {
      verifyFlag = true;
      const next = argv[i + 1];
      if (!next || next.startsWith('-')) {
        error = '--verify requires a manifest file path (missing value or flag given instead)';
        break;
      }
      verifyPath = next;
      i += 1;
    } else if (arg === '--out') {
      outFlag = true;
      const next = argv[i + 1];
      if (!next || next.startsWith('-')) {
        error = '--out requires a directory path (missing value or flag given instead)';
        break;
      }
      outDir = next;
      i += 1;
    }
  }

  return { dryRun, verifyFlag, verifyPath, outFlag, outDir, error };
}

function printDryRunPlan() {
  console.log(`[backup-firestore] DRY-RUN (strictly read-only, project: ${FIRESTORE_PROJECT_ID})`);
  console.log('[backup-firestore] Required top-level collections (12):');
  for (const col of REQUIRED_BACKUP_COLLECTIONS) {
    console.log(`  - ${col}`);
  }
  console.log('[backup-firestore] Known subcollections included in full export:');
  for (const sub of KNOWN_SUBCOLLECTIONS) {
    console.log(`  - ${sub}`);
  }
  console.log('[backup-firestore] No Firestore reads or writes executed.');
}

/**
 * @param {string} manifestPath
 * @returns {number}
 */
function runVerify(manifestPath) {
  if (!manifestPath) {
    console.error('[backup-firestore] ERROR: --verify requires a path to manifest.json');
    return 1;
  }
  const resolved = path.resolve(process.cwd(), manifestPath);
  if (!fs.existsSync(resolved)) {
    console.error(`[backup-firestore] ERROR: Manifest file not found: ${resolved}`);
    return 1;
  }
  /** @type {unknown} */
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(resolved, 'utf8'));
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[backup-firestore] ERROR: Invalid JSON in ${resolved}: ${message}`);
    return 1;
  }

  const result = validateBackupManifest(parsed);
  if (!result.valid) {
    console.error(
      `[backup-firestore] FAIL: Invalid or incomplete manifest. Missing/invalid collections: ${
        result.missingCollections.length > 0 ? result.missingCollections.join(', ') : '(invalid projectId or exportedAt)'
      }`
    );
    return 1;
  }

  console.log(`[backup-firestore] PASS: Manifest verified (${resolved}) — all 12 required collections present.`);
  return 0;
}

/**
 * Perform strictly read-only export using local GOOGLE_APPLICATION_CREDENTIALS.
 *
 * @param {string} outDirArg
 * @returns {Promise<number>}
 */
async function runLiveReadOnlyBackup(outDirArg) {
  const credPath = (process.env.GOOGLE_APPLICATION_CREDENTIALS ?? '').trim();
  if (!credPath) {
    console.error(
      '[backup-firestore] REFUSED: GOOGLE_APPLICATION_CREDENTIALS is not set. Live export requires a local read-only service account JSON path.'
    );
    return 1;
  }
  if (!fs.existsSync(credPath)) {
    console.error(`[backup-firestore] REFUSED: GOOGLE_APPLICATION_CREDENTIALS file does not exist: ${credPath}`);
    return 1;
  }

  /** @type {Record<string, unknown>} */
  let serviceAccount;
  try {
    serviceAccount = loadServiceAccountJson(credPath);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Service account JSON could not be parsed';
    console.error(`[backup-firestore] ERROR: ${message}`);
    return 1;
  }

  /** @type {any} */
  let adminAppMod;
  /** @type {any} */
  let adminFirestoreMod;
  try {
    adminAppMod = await import('firebase-admin/app');
    adminFirestoreMod = await import('firebase-admin/firestore');
  } catch {
    console.error(
      '[backup-firestore] ERROR: firebase-admin is not installed in this workspace. Install firebase-admin before running a live read-only export.'
    );
    return 1;
  }

  const app =
    adminAppMod.getApps().length > 0
      ? adminAppMod.getApps()[0]
      : adminAppMod.initializeApp({
          credential: adminAppMod.cert(serviceAccount),
          projectId: FIRESTORE_PROJECT_ID,
        });

  const db = adminFirestoreMod.getFirestore(app);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const targetDir = outDirArg
    ? path.resolve(process.cwd(), outDirArg)
    : path.join(ensureSecureBackupDir(path.join(os.tmpdir(), 'celik-kodu-firestore-backups')), `firestore-${stamp}`);
  ensureSecureBackupDir(targetDir);

  /** @type {Record<string, { docCount: number; subcollections?: Record<string, number> }>} */
  const collectionsSummary = {};

  for (const colName of REQUIRED_BACKUP_COLLECTIONS) {
    const snap = await db.collection(colName).get();
    /** @type {Array<{ id: string; data: unknown; subcollections?: Record<string, Array<{ id: string; data: unknown }>> }>} */
    const docs = [];
    let subDocCount = 0;

    for (const docSnap of snap.docs) {
      /** @type {{ id: string; data: unknown; subcollections?: Record<string, Array<{ id: string; data: unknown }>> }} */
      const entry = { id: docSnap.id, data: docSnap.data() };

      const subName = colName === 'workout_logs' ? 'items' : colName === 'user_state' ? 'days' : '';
      if (subName) {
        const subSnap = await docSnap.ref.collection(subName).get();
        entry.subcollections = {
          [subName]: subSnap.docs.map((/** @type {any} */ s) => ({ id: s.id, data: s.data() })),
        };
        subDocCount += subSnap.size;
      }

      docs.push(entry);
    }

    writeSecureBackupFile(path.join(targetDir, `${colName}.json`), JSON.stringify(docs, null, 2));
    collectionsSummary[colName] =
      colName === 'workout_logs'
        ? { docCount: snap.size, subcollections: { items: subDocCount } }
        : colName === 'user_state'
          ? { docCount: snap.size, subcollections: { days: subDocCount } }
          : { docCount: snap.size };
  }

  const manifest = {
    projectId: FIRESTORE_PROJECT_ID,
    exportedAt: new Date().toISOString(),
    readOnly: true,
    collections: collectionsSummary,
  };

  const manifestPath = path.join(targetDir, 'manifest.json');
  writeSecureBackupFile(manifestPath, JSON.stringify(manifest, null, 2));

  const check = validateBackupManifest(manifest);
  if (!check.valid) {
    console.error(`[backup-firestore] FAIL: Generated manifest failed verification: ${check.missingCollections.join(', ')}`);
    return 1;
  }

  console.log(`[backup-firestore] PASS: Read-only backup complete -> ${manifestPath}`);
  return 0;
}

async function main() {
  const { dryRun, verifyFlag, verifyPath, outDir, error } = parseArgs(process.argv.slice(2));

  if (error) {
    console.error(`[backup-firestore] ERROR: ${error}`);
    process.exit(1);
  }

  if (dryRun) {
    printDryRunPlan();
    process.exit(0);
  }

  if (verifyFlag) {
    process.exit(runVerify(verifyPath));
  }

  const code = await runLiveReadOnlyBackup(outDir);
  process.exit(code);
}

const isMainModule =
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMainModule) {
  await main();
}
