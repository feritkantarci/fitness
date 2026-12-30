#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const v2Root = path.resolve(__dirname, '..');
const repoRoot = path.resolve(v2Root, '..');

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

function runStep(label, cmd, args, cwd = v2Root) {
  console.log(`[verify-all] RUN ${label}: ${cmd} ${args.join(' ')}`);
  const res = spawnSync(cmd, args, { cwd, stdio: 'inherit', env: process.env });
  if (res.status !== 0) {
    console.error(`[verify-all] FAIL (${label}): exited with status ${res.status}`);
    process.exit(res.status || 1);
  }
}

function checkRootV1Isolation() {
  const diffRes = spawnSync(
    'git',
    ['diff', '--name-only', 'origin/main..HEAD', '--', ...LIVE_V1_PATHS],
    { cwd: repoRoot, encoding: 'utf8' }
  );
  if (diffRes.status !== 0) {
    console.error('[verify-all] FAIL (root-v1-isolation): git diff failed');
    process.exit(1);
  }
  const changed = diffRes.stdout
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
  if (changed.length > 0) {
    console.error(`[verify-all] FAIL (root-v1-isolation): modified live v1 files:\n${changed.join('\n')}`);
    process.exit(1);
  }
  console.log('[verify-all] PASS (root-v1-isolation): 0 live v1 files modified vs origin/main');
}

function checkPublicBudget() {
  const pubDir = path.join(v2Root, 'public');
  const maxBytes = 6 * 1024 * 1024;
  let total = 0;
  let symlinks = 0;
  const bad = [];

  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      const lstat = fs.lstatSync(full);
      if (lstat.isSymbolicLink()) {
        symlinks += 1;
        continue;
      }
      if (entry.isDirectory()) {
        if (entry.name === 'assets') bad.push(full);
        walk(full);
      } else {
        if (/\.(mp4|gif|webp)$/i.test(entry.name)) bad.push(full);
        total += lstat.size;
      }
    }
  }
  if (fs.existsSync(pubDir)) walk(pubDir);
  if (symlinks > 0 || bad.length > 0 || total >= maxBytes) {
    console.error(`[verify-all] FAIL (public-budget): total=${total}, symlinks=${symlinks}, bad=${bad.join(',')}`);
    process.exit(1);
  }
  console.log(`[verify-all] PASS (public-budget): ${total} / ${maxBytes} bytes, 0 symlinks, 0 media archives`);
}

checkRootV1Isolation();
checkPublicBudget();
runStep('npm-audit', 'npm', ['audit', '--omit=dev', '--audit-level=high']);
runStep('catalog-determinism', process.execPath, ['scripts/extract-v1-catalog.mjs', '--check']);
runStep('golden-determinism', process.execPath, ['scripts/capture-golden-snapshots.mjs', '--check']);
runStep('media-links', process.execPath, ['scripts/verify-media-links.mjs']);
runStep('build', 'npm', ['run', 'build']);
runStep('typecheck', 'npm', ['run', 'typecheck']);
runStep('test', 'npm', ['run', 'test']);
runStep('test:e2e', 'npm', ['run', 'test:e2e']);
console.log('[verify-all] ALL PHASES PASSED 100%');
