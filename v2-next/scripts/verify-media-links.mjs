#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const v2Root = path.resolve(__dirname, '..');
const repoRoot = path.resolve(v2Root, '..');
const catalogPath = path.join(v2Root, 'src/domain/catalog/catalog-data.generated.json');

const raw = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
const exercises = Array.isArray(raw.exercises) ? raw.exercises : [];

const CANCELLED_SEQ_RE = /(?:^|\/)diagrams\/seq_[^/?#]+\.svg(?:[?#].*)?$/i;

const missing = [];
const cancelled = [];
let checked = 0;

for (const ex of exercises) {
  const candidates = [
    ex.diagram,
    ex.clip,
    ex.still,
    ex.formImage,
    ex.anatomyImage,
    ex.media,
    ex.gif,
    ex.video,
  ].filter(
    (v) => typeof v === 'string' && v.trim().length > 0 && !/^https?:\/\//i.test(v)
  );
  for (const rel of candidates) {
    if (CANCELLED_SEQ_RE.test(rel.trim())) {
      cancelled.push({ id: ex.id, path: rel.trim() });
      continue;
    }
    const normalized = rel.split(/[?#]/)[0].replace(/^\.\//, '').replace(/^\//, '');
    const fullPath = path.join(repoRoot, normalized);
    checked += 1;
    if (!fs.existsSync(fullPath)) {
      missing.push({ id: ex.id, path: normalized });
    }
  }
}

if (cancelled.length > 0) {
  console.error(`[media-links] FAIL: ${cancelled.length} cancelled seq_*.svg reference(s):`);
  for (const c of cancelled.slice(0, 20)) {
    console.error(`  - ${c.id}: ${c.path}`);
  }
  process.exit(1);
}

if (missing.length > 0) {
  console.error(`[media-links] FAIL: ${missing.length} missing media file(s):`);
  for (const m of missing.slice(0, 20)) {
    console.error(`  - ${m.id}: ${m.path}`);
  }
  process.exit(1);
}

console.log(
  `[media-links] PASS: ${checked} media references across ${exercises.length} exercises verified in root assets/ (0 missing)`
);
