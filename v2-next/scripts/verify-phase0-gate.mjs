#!/usr/bin/env node
/**
 * Phase 0 Exit Safety Gate
 *
 * Verifies:
 *   1. Zero live v1 root files modified (branch diff, staged, unstaged, status on explicit live v1 paths).
 *   2. v2-next/public/ total size < 6 MiB with zero assets/ copy or .mp4/.gif/.webp media archive.
 *   3. Deterministic golden snapshot matches fresh capture byte-for-byte.
 *   4. build -> typecheck -> test -> test:e2e all exit 0.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const V2_ROOT = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(V2_ROOT, '..');
const PUBLIC_DIR = path.join(V2_ROOT, 'public');
const FIXTURE_PATH = path.join(V2_ROOT, 'tests', 'fixtures', 'golden-snapshots.v1.json');

const BASE_COMMIT = 'b924623048f096aa55db02c18cbed3cb587b0705';
const PUBLIC_BUDGET_BYTES = 6 * 1024 * 1024;
const FORBIDDEN_MEDIA_EXTS = new Set(['.mp4', '.gif', '.webp']);
const LIVE_V1_PATHS = [
  'index.html',
  'css',
  'js',
  'sw.js',
  'api',
  'vercel.json',
  'CNAME',
  'config/firestore.rules',
  'package.json',
];

function fail(step, message) {
  console.error(`[phase0-gate] FAIL (${step}): ${message}`);
  process.exit(1);
}

function runCmd(cmd, args, cwd, label) {
  console.log(`[phase0-gate] RUN ${label}: ${cmd} ${args.join(' ')}`);
  const res = spawnSync(cmd, args, {
    cwd,
    stdio: 'inherit',
    env: process.env,
  });
  if (res.error) {
    fail(label, res.error.message);
  }
  if (res.status !== 0) {
    fail(label, `exited with status ${res.status}`);
  }
}

function gitLines(args) {
  const res = spawnSync('git', args, {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    env: process.env,
  });
  if (res.error || res.status !== 0) {
    fail('git-isolation', `git ${args.join(' ')} failed: ${res.stderr || res.error?.message || res.status}`);
  }
  return res.stdout
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

function checkRootV1Isolation() {
  const hasBase = spawnSync('git', ['cat-file', '-t', BASE_COMMIT], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  });
  if (hasBase.status !== 0 || hasBase.stdout.trim() !== 'commit') {
    fail('root-v1-isolation', `base commit ${BASE_COMMIT} not found`);
  }

  const branchTouched = gitLines(['diff', '--name-only', `${BASE_COMMIT}..HEAD`, '--', ...LIVE_V1_PATHS]);
  const unstagedTouched = gitLines(['diff', '--name-only', '--', ...LIVE_V1_PATHS]);
  const stagedTouched = gitLines(['diff', '--cached', '--name-only', '--', ...LIVE_V1_PATHS]);
  const statusTouched = gitLines(['status', '--porcelain', '--', ...LIVE_V1_PATHS]);

  const violations = [];
  if (branchTouched.length) violations.push(`branch diff: ${branchTouched.join(', ')}`);
  if (unstagedTouched.length) violations.push(`unstaged: ${unstagedTouched.join(', ')}`);
  if (stagedTouched.length) violations.push(`staged: ${stagedTouched.join(', ')}`);
  if (statusTouched.length) violations.push(`status: ${statusTouched.join(', ')}`);

  if (violations.length > 0) {
    fail('root-v1-isolation', `live v1 root files touched -> ${violations.join(' | ')}`);
  }
  console.log('[phase0-gate] PASS (root-v1-isolation): 0 live v1 files modified');
}

function checkPublicBudgetAndMedia() {
  if (!fs.existsSync(PUBLIC_DIR)) {
    fail('public-budget', `missing directory ${PUBLIC_DIR}`);
  }
  let totalBytes = 0;
  const forbiddenDirs = [];
  const forbiddenFiles = [];

  function walk(dir) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      const relPath = path.relative(PUBLIC_DIR, fullPath);
      if (entry.isSymbolicLink()) {
        forbiddenLinks.push(relPath);
        continue;
      }
      if (entry.isDirectory()) {
        if (entry.name.toLowerCase() === 'assets') {
          forbiddenDirs.push(relPath);
        }
        walk(fullPath);
      } else if (entry.isFile()) {
        const stat = fs.statSync(fullPath);
        totalBytes += stat.size;
        const ext = path.extname(entry.name).toLowerCase();
        if (FORBIDDEN_MEDIA_EXTS.has(ext)) {
          forbiddenFiles.push(relPath);
        }
      }
    }
  }

  const forbiddenLinks = [];
  walk(PUBLIC_DIR);

  if (forbiddenLinks.length > 0) {
    fail('public-budget', `forbidden symlink(s) inside v2-next/public/: ${forbiddenLinks.join(', ')}`);
  }
  if (forbiddenDirs.length > 0) {
    fail('public-budget', `forbidden assets/ directory inside v2-next/public/: ${forbiddenDirs.join(', ')}`);
  }
  if (forbiddenFiles.length > 0) {
    fail('public-budget', `forbidden media archive files inside v2-next/public/: ${forbiddenFiles.join(', ')}`);
  }
  if (totalBytes >= PUBLIC_BUDGET_BYTES) {
    fail('public-budget', `v2-next/public/ size ${totalBytes} bytes >= limit ${PUBLIC_BUDGET_BYTES} bytes`);
  }
  console.log(
    `[phase0-gate] PASS (public-budget): ${totalBytes} / ${PUBLIC_BUDGET_BYTES} bytes, 0 symlinks, 0 assets/ dirs, 0 media archives`
  );
}

function checkGoldenFixture() {
  if (!fs.existsSync(FIXTURE_PATH)) {
    fail('golden-snapshot', `missing ${FIXTURE_PATH}`);
  }
  const parsed = JSON.parse(fs.readFileSync(FIXTURE_PATH, 'utf8'));
  if (parsed.schemaVersion !== 1) {
    fail('golden-snapshot', `unexpected schemaVersion=${parsed.schemaVersion}`);
  }
  runCmd(process.execPath, ['scripts/capture-golden-snapshots.mjs', '--check'], V2_ROOT, 'golden-determinism');
}

function main() {
  checkRootV1Isolation();
  checkPublicBudgetAndMedia();
  checkGoldenFixture();

  // Order matters on fresh checkouts: `next build` emits gitignored `next-env.d.ts` before `tsc --noEmit`.
  runCmd('npm', ['run', 'build'], V2_ROOT, 'build');
  runCmd('npm', ['run', 'typecheck'], V2_ROOT, 'typecheck');
  runCmd('npm', ['run', 'test'], V2_ROOT, 'test');
  runCmd('npm', ['run', 'test:e2e'], V2_ROOT, 'test:e2e');

  console.log('[phase0-gate] ALL PHASE 0 GATES PASSED');
}

main();
