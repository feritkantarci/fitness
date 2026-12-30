#!/usr/bin/env node
/**
 * Phase 5 Exit Safety Gate
 *
 * Extends Phase 4 checks and enforces Phase 5 Workout & Studio verification:
 *   1. Zero live v1 root files modified across entire root live paths (including entire api/ dir).
 *   2. v2-next/public/ total size < 6 MiB, 0 symlinks (including public/ itself), 0 assets/ dirs, 0 media archives.
 *   3. npm audit --omit=dev --audit-level=high reports 0 high/critical runtime vulnerabilities.
 *   4. Catalog sync determinism (`extract-v1-catalog.mjs --check`) & Golden Snapshot determinism (`capture-golden-snapshots.mjs --check`).
 *   5. Required Phase 3, Phase 4 & Phase 5 test suites (`analytics-parity.test.ts`, `biomechanics-parity.test.ts`, `generator-parity.test.ts`, `phase3-history-analytics.spec.ts`, `phase4-generator.spec.ts`, `workout-engine.test.ts`, `workout-repository.test.ts`, `workout-view.test.tsx`, `phase5-workout-studio.spec.ts`) exist.
 *   6. build -> typecheck -> test -> analytics-parity -> biomechanics-parity -> generator-parity -> workout-suites -> test:e2e -> phase5-workout-studio.spec.ts (mobile 390x844 + desktop 1280x800) all exit 0.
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

const PHASE3_PARITY_TEST = path.join(V2_ROOT, 'tests', 'parity', 'analytics-parity.test.ts');
const PHASE3_E2E_SPEC = path.join(V2_ROOT, 'tests', 'e2e', 'phase3-history-analytics.spec.ts');
const PHASE4_BIOMECH_PARITY_TEST = path.join(
  V2_ROOT,
  'tests',
  'parity',
  'biomechanics-parity.test.ts'
);
const PHASE4_GENERATOR_PARITY_TEST = path.join(
  V2_ROOT,
  'tests',
  'parity',
  'generator-parity.test.ts'
);
const PHASE4_E2E_SPEC = path.join(V2_ROOT, 'tests', 'e2e', 'phase4-generator.spec.ts');
const PHASE5_ENGINE_TEST = path.join(V2_ROOT, 'tests', 'domain', 'workout', 'workout-engine.test.ts');
const PHASE5_REPO_TEST = path.join(V2_ROOT, 'tests', 'data', 'workout-repository.test.ts');
const PHASE5_VIEW_TEST = path.join(V2_ROOT, 'tests', 'features', 'workout-view.test.tsx');
const PHASE5_E2E_SPEC = path.join(V2_ROOT, 'tests', 'e2e', 'phase5-workout-studio.spec.ts');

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
  'manifest.json',
  'server.js',
  'assets',
];

function fail(step, message) {
  console.error(`[phase5-gate] FAIL (${step}): ${message}`);
  process.exit(1);
}

function envWithoutLocalProxy() {
  const next = { ...process.env };
  delete next.HTTP_PROXY;
  delete next.HTTPS_PROXY;
  delete next.http_proxy;
  delete next.https_proxy;
  return next;
}

function runCmd(cmd, args, cwd, label, customEnv) {
  console.log(`[phase5-gate] RUN ${label}: ${cmd} ${args.join(' ')}`);
  const res = spawnSync(cmd, args, {
    cwd,
    stdio: 'inherit',
    env: customEnv ?? process.env,
  });
  if (res.error) {
    fail(label, res.error.message);
  }
  if (res.status !== 0) {
    fail(label, `exited with status ${res.status}`);
  }
}

function gitRaw(args) {
  return spawnSync('git', args, {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    env: process.env,
  });
}

function gitLines(args) {
  const res = gitRaw(args);
  if (res.error || res.status !== 0) {
    fail(
      'git-isolation',
      `git ${args.join(' ')} failed: ${res.stderr || res.error?.message || res.status}`
    );
  }
  return res.stdout
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

function resolveBaseCommit() {
  const envBase = process.env.PHASE_BASE_COMMIT?.trim();
  if (envBase) {
    const check = gitRaw(['cat-file', '-t', envBase]);
    if (check.status !== 0 || check.stdout.trim() !== 'commit') {
      fail('root-v1-isolation', `PHASE_BASE_COMMIT=${envBase} is not a valid commit`);
    }
    return { commit: envBase, source: 'PHASE_BASE_COMMIT' };
  }

  const mergeBase = gitRaw(['merge-base', 'origin/main', 'HEAD']);
  if (mergeBase.status === 0 && mergeBase.stdout.trim()) {
    const sha = mergeBase.stdout.trim();
    const check = gitRaw(['cat-file', '-t', sha]);
    if (check.status === 0 && check.stdout.trim() === 'commit') {
      return { commit: sha, source: 'git merge-base origin/main HEAD' };
    }
  }

  const prev = gitRaw(['rev-parse', '--verify', 'HEAD~1']);
  if (prev.status === 0 && prev.stdout.trim()) {
    return { commit: prev.stdout.trim(), source: 'HEAD~1' };
  }

  fail(
    'root-v1-isolation',
    'unable to determine base commit (set PHASE_BASE_COMMIT or ensure origin/main or HEAD~1 exists)'
  );
}

function checkRootV1Isolation() {
  const { commit: baseCommit, source } = resolveBaseCommit();

  const branchTouched = gitLines([
    'diff',
    '--name-only',
    `${baseCommit}..HEAD`,
    '--',
    ...LIVE_V1_PATHS,
  ]);
  const unstagedTouched = gitLines(['diff', '--name-only', '--', ...LIVE_V1_PATHS]);
  const stagedTouched = gitLines(['diff', '--cached', '--name-only', '--', ...LIVE_V1_PATHS]);
  const statusTouched = gitLines(['status', '--porcelain', '-uall', '--', ...LIVE_V1_PATHS]);

  const violations = [];
  if (branchTouched.length) violations.push(`branch diff: ${branchTouched.join(', ')}`);
  if (unstagedTouched.length) violations.push(`unstaged: ${unstagedTouched.join(', ')}`);
  if (stagedTouched.length) violations.push(`staged: ${stagedTouched.join(', ')}`);
  if (statusTouched.length) violations.push(`status: ${statusTouched.join(', ')}`);

  if (violations.length > 0) {
    fail('root-v1-isolation', `live v1 root files touched -> ${violations.join(' | ')}`);
  }
  console.log(
    `[phase5-gate] PASS (root-v1-isolation): 0 live v1 files modified across entire root live paths including api/ (base=${baseCommit.slice(0, 12)} via ${source})`
  );
}

function checkPublicBudgetAndMedia() {
  let rootStat;
  try {
    rootStat = fs.lstatSync(PUBLIC_DIR);
  } catch {
    fail('public-budget', `missing directory ${PUBLIC_DIR}`);
  }
  if (rootStat.isSymbolicLink()) {
    fail('public-budget', `v2-next/public/ itself must not be a symlink`);
  }
  if (!rootStat.isDirectory()) {
    fail('public-budget', `${PUBLIC_DIR} is not a directory`);
  }

  let totalBytes = 0;
  const forbiddenLinks = [];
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
    `[phase5-gate] PASS (public-budget): ${totalBytes} / ${PUBLIC_BUDGET_BYTES} bytes, 0 symlinks, 0 assets/ dirs, 0 media archives`
  );
}

function checkRuntimeDependencyAudit() {
  runCmd('npm', ['audit', '--omit=dev', '--audit-level=high'], V2_ROOT, 'npm-audit');
}

function checkCatalogAndGoldenDeterminism() {
  runCmd(
    process.execPath,
    ['scripts/extract-v1-catalog.mjs', '--check'],
    V2_ROOT,
    'catalog-determinism'
  );
  if (!fs.existsSync(FIXTURE_PATH)) {
    fail('golden-snapshot', `missing ${FIXTURE_PATH}`);
  }
  const parsed = JSON.parse(fs.readFileSync(FIXTURE_PATH, 'utf8'));
  if (parsed.schemaVersion !== 1) {
    fail('golden-snapshot', `unexpected schemaVersion=${parsed.schemaVersion}`);
  }
  runCmd(
    process.execPath,
    ['scripts/capture-golden-snapshots.mjs', '--check'],
    V2_ROOT,
    'golden-determinism'
  );
}

function checkPhase5SuitesPresent() {
  const required = [
    PHASE3_PARITY_TEST,
    PHASE3_E2E_SPEC,
    PHASE4_BIOMECH_PARITY_TEST,
    PHASE4_GENERATOR_PARITY_TEST,
    PHASE4_E2E_SPEC,
    PHASE5_ENGINE_TEST,
    PHASE5_REPO_TEST,
    PHASE5_VIEW_TEST,
    PHASE5_E2E_SPEC,
  ];
  for (const filePath of required) {
    if (!fs.existsSync(filePath)) {
      fail('phase5-suites', `missing ${filePath}`);
    }
  }
  console.log(
    '[phase5-gate] PASS (phase5-suites): all Phase 3, Phase 4, and Phase 5 test suites present (including workout-engine.test.ts, workout-repository.test.ts, workout-view.test.tsx, phase5-workout-studio.spec.ts)'
  );
}

function main() {
  checkRootV1Isolation();
  checkPublicBudgetAndMedia();
  checkRuntimeDependencyAudit();
  checkCatalogAndGoldenDeterminism();
  checkPhase5SuitesPresent();

  // Order matters on fresh checkouts: `next build` emits gitignored `next-env.d.ts` before `tsc --noEmit`.
  runCmd('npm', ['run', 'build'], V2_ROOT, 'build');
  runCmd('npm', ['run', 'typecheck'], V2_ROOT, 'typecheck');
  runCmd('npm', ['run', 'test'], V2_ROOT, 'test');
  runCmd(
    'npm',
    ['exec', '--', 'vitest', 'run', 'tests/parity/analytics-parity.test.ts'],
    V2_ROOT,
    'analytics-parity'
  );
  runCmd(
    'npm',
    ['exec', '--', 'vitest', 'run', 'tests/parity/biomechanics-parity.test.ts'],
    V2_ROOT,
    'biomechanics-parity'
  );
  runCmd(
    'npm',
    ['exec', '--', 'vitest', 'run', 'tests/parity/generator-parity.test.ts'],
    V2_ROOT,
    'generator-parity'
  );
  runCmd(
    'npm',
    [
      'exec',
      '--',
      'vitest',
      'run',
      'tests/domain/workout/workout-engine.test.ts',
      'tests/data/workout-repository.test.ts',
      'tests/features/workout-view.test.tsx',
    ],
    V2_ROOT,
    'workout-suites'
  );
  const e2eEnv = envWithoutLocalProxy();
  runCmd('npm', ['run', 'test:e2e'], V2_ROOT, 'test:e2e', e2eEnv);
  runCmd(
    'npm',
    ['exec', '--', 'playwright', 'test', 'tests/e2e/phase5-workout-studio.spec.ts'],
    V2_ROOT,
    'phase5-e2e',
    e2eEnv
  );

  console.log('[phase5-gate] ALL PHASE 5 GATES PASSED');
}

main();
