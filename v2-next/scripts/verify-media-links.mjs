#!/usr/bin/env node
/**
 * Read-only Media Link Verifier
 *
 * Ensures every exercise media/diagram path in catalog-data.generated.json
 * resolves to an existing non-empty file inside the root ../assets/ directory.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const V2_ROOT = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(V2_ROOT, '..');
const CATALOG_PATH = path.join(V2_ROOT, 'src', 'domain', 'catalog', 'catalog-data.generated.json');

const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
const exercises = Array.isArray(catalog.exercises) ? catalog.exercises : [];

if (exercises.length === 0) {
  console.error('[media-check] FAIL: no exercises found in catalog-data.generated.json');
  process.exit(1);
}

const missing = [];
const empty = [];
let checked = 0;

const ALLOW_EMPTY_DIAGRAM_IDS = new Set(['cond_indoor_row', 'cond_running', 'cond_walking']);

for (const ex of exercises) {
  const relRaw = typeof ex.diagram === 'string' ? ex.diagram.trim() : '';
  if (!relRaw) {
    if (!ALLOW_EMPTY_DIAGRAM_IDS.has(ex.id)) {
      missing.push({ id: ex.id, diagram: '(empty)' });
    }
    continue;
  }
  const normalized = relRaw.split('?')[0].replace(/^\/+/, '');
  const fullPath = path.resolve(REPO_ROOT, normalized);
  if (!fullPath.startsWith(path.join(REPO_ROOT, 'assets') + path.sep)) {
    missing.push({ id: ex.id, diagram: relRaw });
    continue;
  }
  checked += 1;
  if (!fs.existsSync(fullPath)) {
    missing.push({ id: ex.id, diagram: relRaw });
    continue;
  }
  const stat = fs.statSync(fullPath);
  if (!stat.isFile() || stat.size <= 0) {
    empty.push({ id: ex.id, diagram: relRaw });
  }
}

if (missing.length > 0 || empty.length > 0) {
  console.error('[media-check] FAIL:', { missing, empty });
  process.exit(1);
}

console.log(
  `[media-check] PASS: ${checked}/${exercises.length} catalog exercise media paths verified in root assets/ (0 broken, 0 empty)`
);
