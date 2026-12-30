#!/usr/bin/env node
/**
 * Full Local Readiness Gate (Phases 0–6)
 *
 * Verifies:
 *   1. Zero live v1 root files modified vs origin/main (including entire api/ dir).
 *   2. v2-next/public/ total size < 6 MiB, 0 symlinks, 0 assets/ dirs, 0 media archives.
 *   3. npm audit --omit=dev --audit-level=high reports 0 vulnerabilities.
 *   4. Catalog determinism (--check), Golden Snapshot determinism (--check), and Media Link check.
 *   5. build -> typecheck -> test (all Vitest suites) -> test:e2e (mobile 390x844 + desktop 1280x800).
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
  console.error(`[verify-all] FAIL (${step}): ${message}`);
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
  console.log(`[verify-all] RUN ${label}: ${cmd} ${args.join(' ')}`);
  const res = spawnSync(cmd, args, {
    cwd,
    stdio: 'inherit',
    env: customEnv ?? process.env,
  });
  if (res.error) fail(label, res.error.message);
  if (res.status !== 0) fail(label, `exited with status ${res.status}`);
}

function gitLines(args) {
  const res = spawnSync('git', args, {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    env: process.env,
  });
  if (res.error || res.status !== 0) {
    fail('git-isolation', `git ${args.join(' ')} failed: ${res.stderr || res.status}`);
  }
  return res.stdout
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
}

function checkRootV1Isolation() {
  const hasOriginMain =
    spawnSync('git', ['rev-parse', '--verify', 'origin/main'], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
    }).status === 0;
  const baseCommit = hasOriginMain ? 'origin/main' : 'HEAD~1';

  const branchDiff = gitLines(['diff', '--name-only', `${baseCommit}..HEAD`, '--', ...LIVE_V1_PATHS]);
  const unstaged = gitLines(['diff', '--name-only', '--', ...LIVE_V1_PATHS]);
  const staged = gitLines(['diff', '--cached', '--name-only', '--', ...LIVE_V1_PATHS]);
  const untracked = gitLines(['ls-files', '--others', '--exclude-standard', '--', ...LIVE_V1_PATHS]);

  const dirty = Array.from(new Set([...branchDiff, ...unstaged, ...staged, ...untracked]));
  if (dirty.length > 0) {
    fail('root-v1-isolation', `live v1 files modified: ${dirty.join(', ')}`);
  }
  console.log(`[verify-all] PASS (root-v1-isolation): 0 live v1 files modified vs ${baseCommit}`);
}

function checkPublicBudgetAndMedia() {
  if (!fs.existsSync(PUBLIC_DIR)) fail('public-budget', 'v2-next/public/ missing');
  if (fs.lstatSync(PUBLIC_DIR).isSymbolicLink()) fail('public-budget', 'v2-next/public/ is a symlink');

  let totalBytes = 0;
  const stack = [PUBLIC_DIR];
  while (stack.length > 0) {
    const dir = stack.pop();
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      const stat = fs.lstatSync(fullPath);
      if (stat.isSymbolicLink()) fail('public-budget', `forbidden symlink: ${fullPath}`);
      if (stat.isDirectory()) {
        if (entry.name === 'assets') fail('public-budget', `forbidden assets/ dir: ${fullPath}`);
        stack.push(fullPath);
      } else if (stat.isFile()) {
        if (FORBIDDEN_MEDIA_EXTS.has(path.extname(entry.name).toLowerCase())) {
          fail('public-budget', `forbidden media file: ${fullPath}`);
        }
        totalBytes += stat.size;
      }
    }
  }
  if (totalBytes >= PUBLIC_BUDGET_BYTES) {
    fail('public-budget', `${totalBytes} bytes exceeds 6 MiB`);
  }
  console.log(`[verify-all] PASS (public-budget): ${totalBytes} / ${PUBLIC_BUDGET_BYTES} bytes, 0 symlinks/media`);
}

function main() {
  checkRootV1Isolation();
  checkPublicBudgetAndMedia();
  runCmd('npm', ['audit', '--omit=dev', '--audit-level=high'], V2_ROOT, 'npm-audit');
  runCmd(process.execPath, [path.join(V2_ROOT, 'scripts', 'extract-v1-catalog.mjs'), '--check'], V2_ROOT, 'catalog-determinism');
  if (!fs.existsSync(FIXTURE_PATH)) fail('golden-determinism', 'golden-snapshots.v1.json missing');
  runCmd(process.execPath, [path.join(V2_ROOT, 'scripts', 'capture-golden-snapshots.mjs'), '--check'], V2_ROOT, 'golden-determinism');
  runCmd(process.execPath, [path.join(V2_ROOT, 'scripts', 'verify-media-links.mjs')], V2_ROOT, 'media-links');

  runCmd('npm', ['run', 'build'], V2_ROOT, 'build');
  runCmd('npm', ['run', 'typecheck'], V2_ROOT, 'typecheck');
  runCmd('npm', ['run', 'test'], V2_ROOT, 'test');
  runCmd('npm', ['run', 'test:e2e'], V2_ROOT, 'test:e2e', envWithoutLocalProxy());

  console.log('[verify-all] ALL PHASES (0-6) VERIFIED 100%');
}

main();
