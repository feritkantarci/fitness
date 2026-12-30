#!/usr/bin/env node
/**
 * Deterministic v1 Exercise Catalog Extractor (Phase 2)
 *
 * Reads root v1 files read-only inside an isolated Node vm.createContext
 * and writes canonical sorted JSON to src/domain/catalog/catalog-data.generated.json.
 *
 * Usage:
 *   node scripts/extract-v1-catalog.mjs           # writes catalog-data.generated.json
 *   node scripts/extract-v1-catalog.mjs --check   # verifies byte-identical determinism
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const V2_ROOT = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(V2_ROOT, '..');
const OUTPUT_PATH = path.join(V2_ROOT, 'src', 'domain', 'catalog', 'catalog-data.generated.json');

const V1_MODULES = [
  'js/exercises-db.js',
  'js/chiefs/shared-core.js',
  'js/chiefs/profile-chief.js',
  'js/chiefs/library-chief.js',
  'js/chiefs/generator-chief.js',
];

function canonicalize(value, seen = new WeakSet()) {
  if (value === null || value === undefined) return undefined;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return null;
    return Object.is(value, -0) ? 0 : value;
  }
  if (typeof value === 'string' || typeof value === 'boolean') {
    return value;
  }
  if (value instanceof Set) {
    if (seen.has(value)) return undefined;
    seen.add(value);
    const arr = Array.from(value, (v) => canonicalize(v, seen))
      .filter((v) => v !== undefined)
      .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
    seen.delete(value);
    return arr;
  }
  if (Array.isArray(value)) {
    if (seen.has(value)) return [];
    seen.add(value);
    const arr = value.map((item) => {
      const c = canonicalize(item, seen);
      return c === undefined ? null : c;
    });
    seen.delete(value);
    return arr;
  }
  if (typeof value === 'object') {
    if (seen.has(value)) return undefined;
    seen.add(value);
    const out = {};
    for (const key of Object.keys(value).sort()) {
      const c = canonicalize(value[key], seen);
      if (c !== undefined) {
        out[key] = c;
      }
    }
    seen.delete(value);
    return out;
  }
  return undefined;
}

function createV1ExtractSandbox() {
  const store = new Map();
  const makeEl = (tag = 'div', id = '') => ({
    id,
    tagName: String(tag).toUpperCase(),
    style: { setProperty() {}, removeProperty() {}, getPropertyValue: () => '' },
    classList: { add() {}, remove() {}, toggle: () => false, contains: () => false },
    innerHTML: '',
    innerText: '',
    textContent: '',
    value: '',
    options: [],
    selectedIndex: 0,
    checked: false,
    disabled: false,
    dataset: {},
    children: [],
    childNodes: [],
    parentElement: null,
    scrollTop: 0,
    scrollHeight: 0,
    addEventListener() {},
    removeEventListener() {},
    setAttribute() {},
    getAttribute: () => null,
    removeAttribute() {},
    insertAdjacentHTML() {},
    appendChild(c) {
      return c;
    },
    removeChild(c) {
      return c;
    },
    remove() {},
    closest: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
    scrollIntoView() {},
    focus() {},
    click() {},
    getBoundingClientRect: () => ({ top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 }),
  });

  const ls = {
    get length() {
      return store.size;
    },
    key: (i) => Array.from(store.keys())[i] ?? null,
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => {
      store.set(k, String(v));
    },
    removeItem: (k) => {
      store.delete(k);
    },
    clear: () => {
      store.clear();
    },
  };

  const sandbox = {
    console: { log() {}, warn() {}, error() {}, info() {} },
    Math,
    Date,
    JSON,
    Object,
    Array,
    String,
    Number,
    Boolean,
    RegExp,
    Map,
    Set,
    Promise,
    Error,
    URL,
    URLSearchParams,
    Intl,
    parseInt,
    parseFloat,
    isNaN,
    isFinite,
    encodeURIComponent,
    decodeURIComponent,
    setTimeout: () => 0,
    clearTimeout: () => {},
    setInterval: () => 0,
    clearInterval: () => {},
    requestAnimationFrame: () => 0,
    addEventListener() {},
    removeEventListener() {},
    scrollTo() {},
    scrollBy() {},
    scrollY: 0,
    innerWidth: 390,
    innerHeight: 844,
    localStorage: ls,
    sessionStorage: ls,
    navigator: {
      userAgent: 'node-catalog-extract',
      onLine: true,
      serviceWorker: { register: () => Promise.resolve(), addEventListener() {} },
    },
    location: {
      href: 'http://localhost:3000/',
      origin: 'http://localhost:3000',
      hostname: 'localhost',
      protocol: 'http:',
      pathname: '/',
      search: '',
      hash: '',
      reload() {},
    },
    history: { replaceState() {}, pushState() {} },
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    document: {
      visibilityState: 'visible',
      getElementById: (id) => makeEl('div', id),
      querySelector: () => null,
      querySelectorAll: () => [],
      createElement: (t) => makeEl(t, ''),
      addEventListener() {},
      removeEventListener() {},
      body: makeEl('body', 'body'),
      documentElement: makeEl('html', 'html'),
      head: makeEl('head', 'head'),
    },
    alert() {},
    confirm: () => true,
    prompt: () => '',
    fetch: () => Promise.resolve({ ok: false, status: 503, headers: { get: () => '' }, json: async () => ({}) }),
  };

  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.self = sandbox;

  const ctx = vm.createContext(sandbox);
  for (const rel of V1_MODULES) {
    const code = fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
    vm.runInContext(code, ctx, { filename: rel });
  }
  return ctx;
}

function extractCatalogPayload() {
  const ctx = createV1ExtractSandbox();
  const raw = vm.runInContext(
    `(() => {
      const CANCELLED_SEQ_RE = /(?:^|\\/)diagrams\\/seq_[^/?#]+\\.svg(?:[?#].*)?$/i;
      const cleanVisualPath = (val) => {
        if (typeof val !== 'string') return '';
        const trimmed = val.trim();
        if (!trimmed || CANCELLED_SEQ_RE.test(trimmed)) return '';
        return trimmed;
      };
      const PRE_NEXT_SUPPLEMENT = {
        bw_classic_pushup: {
          clip: 'assets/opengym/clips/0662.mp4',
          still: 'assets/opengym/stills/0662.webp',
          form: 'assets/guides/guide_bw_pushup_form.jpg',
          anatomi: 'assets/guides/guide_bw_pushup_anatomi.jpg',
        },
        bw_hip_bridge: {
          clip: 'assets/opengym/clips/3013.mp4',
          still: 'assets/opengym/stills/3013.webp',
          form: 'assets/guides/guide_bw_glute_bridge_form.jpg',
          anatomi: 'assets/guides/guide_bw_glute_bridge_anatomi.jpg',
        },
        rb_biceps_curl: {
          still: 'assets/exercises/rb_bicep_curl.gif',
          form: 'assets/exercises/rb_bicep_curl.gif',
        },
        db_biceps_curl: {
          still: 'assets/guides/guide_db_biceps_curl_form.jpg',
          form: 'assets/guides/guide_db_biceps_curl_form.jpg',
          anatomi: 'assets/guides/guide_db_biceps_curl_anatomi.jpg',
        },
      };
      const ogCatalog = (typeof window !== 'undefined' && window.OPENGYM_GLOBAL_CATALOG) ? window.OPENGYM_GLOBAL_CATALOG : {};
      const guideMap = (typeof window !== 'undefined' && window.exerciseGuideMap) ? window.exerciseGuideMap : {};

      const retiredSet = new Set(Array.isArray(RETIRED_CATALOG_EXERCISE_IDS) ? RETIRED_CATALOG_EXERCISE_IDS : []);
      const exercises = (Array.isArray(EXERCISES_DB) ? EXERCISES_DB : [])
        .filter((ex) => ex && ex.id && !retiredSet.has(ex.id))
        .map((ex) => {
          const copy = JSON.parse(JSON.stringify(ex));
          delete copy._cachedSearchHaystack;

          const og = ogCatalog[copy.id] || null;
          const gm = guideMap[copy.id] || null;
          const supp = PRE_NEXT_SUPPLEMENT[copy.id] || null;

          const clip = cleanVisualPath((og && og.clip) || (supp && supp.clip));
          const rawDiagram = cleanVisualPath(copy.diagram);
          const guideForm = cleanVisualPath((gm && gm.form) || (supp && supp.form));
          const guideAnatomi = cleanVisualPath((gm && gm.anatomi) || (supp && supp.anatomi));
          const still = cleanVisualPath((og && og.still) || (supp && supp.still)) || guideForm || rawDiagram;
          const formImage = guideForm || rawDiagram || still;

          copy.diagram = still || formImage || '';
          if (clip) copy.clip = clip;
          else delete copy.clip;
          if (still) copy.still = still;
          else delete copy.still;
          if (formImage) copy.formImage = formImage;
          else delete copy.formImage;
          if (guideAnatomi) copy.anatomyImage = guideAnatomi;
          else delete copy.anatomyImage;

          return copy;
        })
        .sort((a, b) => String(a.id).localeCompare(String(b.id)));

      const retiredIds = Array.from(retiredSet).sort((a, b) => a.localeCompare(b));
      const replacementMap = Object.assign({}, RETIRED_EXERCISE_REPLACEMENT_MAP || {});
      const pickerShortNames = Object.assign({}, PICKER_SHORT_EXERCISE_NAMES || {});
      const searchSynonyms = Object.assign({}, EXERCISE_SEARCH_SYNONYMS || {});
      const equipmentDisplayNames = Object.assign({}, EQUIPMENT_DISPLAY_NAMES || {});
      const allEquipmentKeys = Array.isArray(ALL_EQUIPMENT_KEYS) ? ALL_EQUIPMENT_KEYS.slice() : [];
      const benchRequiredIds = Array.from(BENCH_REQUIRED_EX_IDS || []).sort((a, b) => a.localeCompare(b));
      const pullupBarRequiredIds = Array.from(PULLUP_BAR_REQUIRED_EX_IDS || []).sort((a, b) => a.localeCompare(b));
      const dipsBarRequiredIds = Array.from(DIPS_BAR_REQUIRED_EX_IDS || []).sort((a, b) => a.localeCompare(b));
      const plateOverrideIds = Array.from(PLATE_OVERRIDE_EX_IDS || []).sort((a, b) => a.localeCompare(b));
      const mainMuscleGroups = Array.isArray(LIB_MAIN_MUSCLE_GROUPS) ? JSON.parse(JSON.stringify(LIB_MAIN_MUSCLE_GROUPS)) : [];
      const classicPrograms = (Array.isArray(OFFICIAL_LIBRARY_ROUTINES) ? OFFICIAL_LIBRARY_ROUTINES : [])
        .map((r) => JSON.parse(JSON.stringify(r)))
        .sort((a, b) => String(a.id).localeCompare(String(b.id)));

      return {
        exercises,
        retiredIds,
        replacementMap,
        pickerShortNames,
        searchSynonyms,
        equipmentDisplayNames,
        allEquipmentKeys,
        benchRequiredIds,
        pullupBarRequiredIds,
        dipsBarRequiredIds,
        plateOverrideIds,
        mainMuscleGroups,
        classicPrograms,
      };
    })()`,
    ctx
  );

  return JSON.stringify(canonicalize(raw), null, 2) + '\n';
}

function main() {
  const isCheck = process.argv.includes('--check');
  const nextJson = extractCatalogPayload();

  if (isCheck) {
    if (!fs.existsSync(OUTPUT_PATH)) {
      console.error(`[extract-v1-catalog] FAIL: missing ${path.relative(V2_ROOT, OUTPUT_PATH)}`);
      process.exit(1);
    }
    const existing = fs.readFileSync(OUTPUT_PATH, 'utf8');
    if (existing !== nextJson) {
      console.error(
        `[extract-v1-catalog] FAIL: ${path.relative(V2_ROOT, OUTPUT_PATH)} differs from fresh v1 extraction`
      );
      process.exit(1);
    }
    console.log('[extract-v1-catalog] OK: catalog-data.generated.json matches v1 SSOT byte-for-byte.');
    return;
  }

  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
  fs.writeFileSync(OUTPUT_PATH, nextJson, 'utf8');
  const parsed = JSON.parse(nextJson);
  console.log(
    `[extract-v1-catalog] Wrote ${parsed.exercises.length} exercises, ${parsed.retiredIds.length} retired IDs, ${parsed.classicPrograms.length} classic programs to ${path.relative(V2_ROOT, OUTPUT_PATH)}`
  );
}

main();
