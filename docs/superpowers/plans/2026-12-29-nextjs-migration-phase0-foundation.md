# Çelik Kodu Next.js Güvenli Geçiş — Faz 0 (Güvenlik Kalkanı, Altın Referans & İzole İskelet) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the isolated, zero-risk `v2-next/` Next.js foundation, golden reference snapshot harness from live v1 engines, per-UID cloud write guard, non-destructive Firestore merge/legacy handoff utilities, and rollback-safe PWA shell—without modifying a single live v1 file.

**Architecture:** `v2-next/` lives inside the repository on branch `v2/nextjs-migration` as an independent Next.js (App Router + strict TypeScript) workspace targeting a separate Vercel project (`celik-kodu-v2`, Root Directory: `v2-next`, test domain `v2.fitness.kantarci.io`). Because it shares the repository read-only with v1, deterministic VM snapshot tooling captures exact v1 outputs for Phases 1–5 parity tests while root live files (`index.html`, `js/`, `css/`, `sw.js`, `api/tredict.mjs`, `vercel.json`, `CNAME`) remain 100% untouched.

**Tech Stack:** Next.js 15 (App Router), React 19, TypeScript (strict), Tailwind CSS v4, Zod, Vitest, Playwright, Node.js 24 (`vm` sandbox for v1 snapshot capture), Firebase Local Emulator Suite.

**Spec:** `docs/superpowers/specs/2026-12-29-nextjs-safe-migration-design.md`

---

## Program Scope & Multi-Plan Breakdown (Scope Check)

This migration covers 9 distinct phases (~91,709 lines of legacy code across 7 rooms + cutover + deferred modules). Per safe modular delivery, each phase gets its own self-contained, independently testable implementation plan once the prior phase passes its exit gate:

1. **Plan 0 (THIS PLAN) — Faz 0:** Güvenlik Kalkanı, Altın Referans (Golden Snapshots), İzole `v2-next/` İskeleti, Yazma Kilidi, Tahribatsız Merge, Legacy Devralma Okuyucusu, Yalın Koyu PWA Kabuğu & Emulator/Yedek Altyapısı.
2. **Plan 1 — Faz 1:** Giriş (+ Yönetici Onaylı Google ile Giriş), Profil (6. Oda), Yönetici Portalı & Köprü Gümrüğü (Zod).
3. **Plan 2 — Faz 2:** Arka Köprü (7. Oda — 9 Next.js API Route Handler + Firebase Admin doğrulama + dağıtık push kilidi) & Kütüphane (3. Oda + `app_system/master_catalog` hidrasyonu).
4. **Plan 3 — Faz 3:** Geçmiş (4. Oda) & Analiz (5. Oda) — Adım A (Motor %100 Golden Parity) + Adım B (Yeni Tasarım).
5. **Plan 4 — Faz 4:** Üretici (1. Oda — 5-kademe sıralama, katı süperset, 34s/46s, 31-alt-kas, hibrit AI) — Adım A + Adım B.
6. **Plan 5 — Faz 5:** Antrenman & Stüdyo (2. Oda — canlı set, Helms Top-Set, 30sn izometrik, çevrimdışı taslak, saat akışı) — Adım A + Adım B.
7. **Plan 6 — Faz 6:** 173 MB Medya Taşıma, 57+ Bekçi + Mobil E2E + Kontrast + 1–2 Hafta Paralel Pilot & Rollback Tatbikatı.
8. **Plan 7 — Faz 7:** Kontrollü Kesim (DNS Cutover) & 30 Gün Soğuk Yedek İzleme.
9. **Plan 8 — Faz 8 (Kesim Sonrası):** InBody/Tartı PDF & Fotoğraf Okuma (sunucu Gemini Vision), Google Takvim, Misafir Demo, Otomatik Onay E-Postaları, JSON Yedek, Mobilite, Hata Bildirimi & Kara Kutu.

---

## Global Constraints

- **Zero Live v1 Mutation:** Never edit root `index.html`, `css/`, `js/`, `sw.js`, `api/tredict.mjs`, `vercel.json`, `CNAME`, or `config/firestore.rules`.
- **Zero Unauthorized Production Deploy:** Never run `git push`, `npm run release`, `vercel --prod`, `firebase deploy`, or DNS changes without explicit user instruction.
- **Zero 173 MB Asset Duplication:** Never copy root `assets/` into `v2-next/public/`; `v2-next/public/` total size must remain strictly `< 6 MB`.
- **Strict Security Headers & Zero Wildcard CSP:** CSP must never contain `*`, `https://*`, or `'wasm-unsafe-eval'` (Phases 0–7); always send `X-Content-Type-Options: nosniff` and `Referrer-Policy: strict-origin-when-cross-origin`.
- **Strict Secret Isolation:** Never allow `password`, `passwordHash`, `salt`, `apiKey`, `gemini*Key`, `tredict*Token`, `intervals*Token`, `gcal*Token`, `access_token`, `refresh_token`, or `client_secret` into any cloud payload.
- **Non-Destructive Coexistence (`3A` + `1B`):** Never overwrite `user_state/{uid}` wholesale; preserve v1's `garminManifests.__watchVault` and deferred Phase 8 fields (`mobilityTests`, `coach_directives`, `exercise_bug_reports`, `app_system/email_config`, `system_telemetry`) untouched.
- **Visual Language Standard:** Dark unified surfaces (`#0B0A14` background, `#181530` card, `#121024` inset, `rgba(167,139,250,0.18)` border), single `#8B5CF6` accent, zero phone emojis (thin single-color stroke SVGs only), hollow gray `14–15px` `i` info icons opening `✕`-closable modals, no nested boxed cards, WCAG ≥ 4.5:1 contrast.
- **Scope Exclusions:** Android, iOS, and Desktop native wrappers are excluded from v2.

---

## Review Focus

1. **Non-pilot real UID attempting a write on `v2.fitness.kantarci.io` with malformed/whitespace allowlist env** → Must fail closed (block write and keep read-only shadow mode active) even if `CLOUD_WRITE_ALLOWLIST` is empty, missing, or contains whitespace/case mismatches. *(Pinned in Task 3)*
2. **Updating `garminManifests` in `user_state/{uid}` when legacy `__watchVault` exists** → Patch builder must preserve existing `__watchVault` untouched while rejecting any new v2 attempt to write watch tokens or secrets into Firestore. *(Pinned in Task 3)*
3. **Corrupt JSON or missing `localStorage` quota/access during Phase 7 legacy handoff** → `readLegacyClientHandoff` and `migrateLegacyKeysNonDestructively` must recover safely without throwing and must never delete or mutate any original `celik_*` v1 keys. *(Pinned in Task 4)*
4. **Malformed or malicious asset path passed to `resolveAssetUrl`** → Must strip directory traversal (`..`), reject `javascript:`/`data:` protocols, normalize leading/trailing slashes, and fall back safely without generating broken double-slash URLs. *(Pinned in Task 2)*
5. **Rollback to v1 after v2 `/sw.js` was installed on `fitness.kantarci.io`** → `/sw.js` must use `network-first` for HTML navigations, never precache media (`assets/guides|exercises|opengym`), and stay under `6 MB` precache budget so a rolled-back v1 `/sw.js` immediately regains control. *(Pinned in Task 5)*

---

## File Structure

All new files live strictly inside `v2-next/` (zero changes to root live files):

- `v2-next/package.json` — Scripts (`dev`, `build`, `lint`, `typecheck`, `test`, `test:e2e`, `capture:golden`, `verify:phase0`) and dependencies.
- `v2-next/.gitignore` — Excludes `node_modules/`, `.next/`, `.env*.local`, `playwright-report/`, `test-results/`, and local backup outputs.
- `v2-next/postcss.config.mjs` — Registers `@tailwindcss/postcss` for Tailwind CSS v4.
- `v2-next/tsconfig.json` — Strict TypeScript config with `@/*` alias (`src/*`).
- `v2-next/next.config.ts` — Security headers (strict zero-wildcard CSP, `nosniff`, `Referrer-Policy`) and `images.unoptimized: true` (external asset host).
- `v2-next/vitest.config.ts` — Unit/contract test runner config (`jsdom` + `node`).
- `v2-next/playwright.config.ts` — Mobile-first viewport (`390x844` + desktop `1280x800`) E2E config targeting local Next.js server.
- `v2-next/.env.example` — Documented environment variables (no secrets) for local dev and isolated `celik-kodu-v2` Vercel project.
- `v2-next/firebase.emulator.json` — Local Auth + Firestore emulator config pointing read-only at `../config/firestore.rules`.
- `v2-next/src/lib/security-headers.ts` — Pure CSP & security header builder (shared by `next.config.ts` and unit tests).
- `v2-next/src/lib/assets.ts` — `resolveAssetUrl`, `validateAssetBaseUrl`, and path sanitizer for external 173 MB media archive.
- `v2-next/src/lib/write-guard.ts` — Per-UID cloud write allowlist (`parseWriteAllowlist`, `canUidWriteToCloud`, `isReadOnlyShadowForUid`, `assertCloudWriteAllowed`).
- `v2-next/src/lib/non-destructive-merge.ts` — Secret stripper (`stripForbiddenCloudSecrets`), `__watchVault` preserver (`preserveLegacyWatchVault`), and safe `user_state/{uid}` merge patch builder (`buildSafeUserStatePatch`).
- `v2-next/src/lib/legacy-storage.ts` — Non-destructive v1 `localStorage` reader and `v2:` migrator using verified v1 key names (`celik_kodu_gemini_api_key_${uid}`, `celik_garmin_tredict_token`, `celik_garmin_intervals_token`, `celik_kodu_active_state_${uid}`, `celik_excluded_exercises`, `celik_kodu_last_generated_workout`).
- `v2-next/src/app/globals.css` — Yalın Koyu Görsel Dil CSS custom properties (`#0B0A14`, `#181530`, `#121024`, `#8B5CF6`, WCAG text tokens) and Tailwind import.
- `v2-next/src/app/layout.tsx` — Root HTML (`lang="tr"`, dark theme metadata, fonts, `AppShell`).
- `v2-next/src/app/page.tsx` — Phase 0 safe landing shell displaying isolated room status, Shadow Mode banner, and info modal (`i` hollow icon + `✕` close).
- `v2-next/src/app/manifest.ts` — Web App Manifest (`Çelik Kodu`, `#0B0A14`, standalone PWA).
- `v2-next/src/components/shell/AppShell.tsx` — Mobile-first single-row header (`34px` aligned actions, `nowrap` title), bottom navigation placeholder for 6 rooms, and `RoomErrorBoundary`.
- `v2-next/src/components/shell/RoomErrorBoundary.tsx` — Per-room React error boundary (Kutu Arıza Duvarı) isolating room crashes.
- `v2-next/src/components/shell/ShadowModeBanner.tsx` — Compact top indicator shown whenever `isReadOnlyShadowForUid` is true.
- `v2-next/src/components/shell/InfoModal.tsx` — Hollow `14–15px` `#94A3B8` `i` trigger and `✕`-closable accessible modal (zero phone emojis).
- `v2-next/public/sw.js` — Rollback-safe PWA Service Worker (`network-first` HTML navigations, `< 6 MB` shell cache, zero media precaching, legacy `celik-kodu-cache-v*` cleanup).
- `v2-next/scripts/capture-golden-snapshots.mjs` — Deterministic VM runner that reads root v1 `js/exercises-db.js` + `js/chiefs/*` read-only and emits `v2-next/tests/fixtures/golden-snapshots.v1.json`.
- `v2-next/scripts/backup-firestore.mjs` — Read-only Firestore snapshot export & schema integrity verifier (runs locally before any live write test).
- `v2-next/scripts/verify-phase0-gate.mjs` — Single-command Phase 0 exit gate verifying zero root v1 diffs, `< 6 MB` `v2-next/public/`, golden snapshot freshness, `typecheck`, `build`, `vitest`, and Playwright smoke tests.
- `v2-next/tests/**` — Unit, contract, golden snapshot, and Playwright smoke tests for Tasks 1–7.

---

### Task 1: Isolated `v2-next/` Next.js Workspace & Strict Security Headers

**Files:**
- Create: `v2-next/package.json`
- Create: `v2-next/.gitignore`
- Create: `v2-next/postcss.config.mjs`
- Create: `v2-next/tsconfig.json`
- Create: `v2-next/vitest.config.ts`
- Create: `v2-next/src/lib/security-headers.ts`
- Create: `v2-next/next.config.ts`
- Create: `v2-next/tests/security/headers.test.ts`

**Interfaces:**
- Consumes: None (bootstrap task).
- Produces:
  - `buildContentSecurityPolicy(options?: { assetBaseUrl?: string }): string`
  - `getSecurityHeaders(options?: { assetBaseUrl?: string }): Array<{ key: string; value: string }>`

- [ ] **Step 1: Create branch `v2/nextjs-migration` and bootstrap `v2-next/` package metadata**

Create branch `v2/nextjs-migration` (leaving `main` untouched), initialize `v2-next/package.json` with `"private": true`, `"type": "module"`, scripts (`dev`, `build`, `start`, `typecheck`, `test`, `test:e2e`, `capture:golden`, `verify:phase0`), dependencies (`next`, `react`, `react-dom`, `zod`), and devDependencies (`typescript`, `@types/node`, `@types/react`, `@types/react-dom`, `tailwindcss`, `@tailwindcss/postcss`, `vitest`, `@vitest/ui`, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom`, `@playwright/test`). Add `v2-next/tsconfig.json` (`strict: true`, `noUncheckedIndexedAccess: true`, `@/*` -> `./src/*`) and `v2-next/vitest.config.ts`. Install dependencies strictly inside `v2-next/`.

Run: `cd v2-next && npm install`
Expected: `v2-next/node_modules` and `v2-next/package-lock.json` created; root `package.json` untouched.

- [ ] **Step 2: Write the failing security header tests**

Create `v2-next/tests/security/headers.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { buildContentSecurityPolicy, getSecurityHeaders } from '@/lib/security-headers';

describe('security headers & CSP', () => {
  it('forbids wildcard hosts and wasm-unsafe-eval in Phases 0-7', () => {
    const csp = buildContentSecurityPolicy({ assetBaseUrl: 'https://media.fitness.kantarci.io' });
    expect(csp).not.toMatch(/https:\/\/\*/);
    expect(csp).not.toMatch(/\s\*\s/);
    expect(csp).not.toContain('wasm-unsafe-eval');
    expect(csp).toContain('https://media.fitness.kantarci.io');
    expect(csp).toContain('https://firestore.googleapis.com');
    expect(csp).toContain('https://identitytoolkit.googleapis.com');
    expect(csp).toContain('https://accounts.google.com');
  });

  it('includes nosniff and strict-origin-when-cross-origin headers', () => {
    const headers = getSecurityHeaders();
    const map = Object.fromEntries(headers.map((h) => [h.key.toLowerCase(), h.value]));
    expect(map['x-content-type-options']).toBe('nosniff');
    expect(map['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(map['content-security-policy']).toBeTruthy();
  });

  it('ignores non-https assetBaseUrl in img-src except localhost', () => {
    const csp = buildContentSecurityPolicy({ assetBaseUrl: 'javascript:alert(1)' });
    expect(csp).not.toContain('javascript:');
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `cd v2-next && npx vitest run tests/security/headers.test.ts`
Expected: FAIL — module `@/lib/security-headers` not found.

- [ ] **Step 4: Implement `v2-next/src/lib/security-headers.ts` and wire into `v2-next/next.config.ts`**

Implement `buildContentSecurityPolicy(options)` and `getSecurityHeaders(options)` with explicit allowlisted Firebase, Google Sign-In, Google Fonts, and validated `assetBaseUrl` origins (no wildcards, no `wasm-unsafe-eval`), plus `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `X-Frame-Options: SAMEORIGIN`. Wire `headers()` and `images: { unoptimized: true }` into `v2-next/next.config.ts`.

- [ ] **Step 5: Run test to verify it passes**

Run: `cd v2-next && npx vitest run tests/security/headers.test.ts`
Expected: PASS (3/3 tests).

- [ ] **Step 6: Commit**

```bash
git add v2-next/package.json v2-next/package-lock.json v2-next/.gitignore v2-next/postcss.config.mjs v2-next/tsconfig.json v2-next/vitest.config.ts v2-next/next.config.ts v2-next/src/lib/security-headers.ts v2-next/tests/security/headers.test.ts
git commit -m "feat(v2): bootstrap isolated Next.js workspace with strict security headers"
```

---

### Task 2: External 173 MB Media Resolver (`resolveAssetUrl`) & Bundle Guard

**Files:**
- Create: `v2-next/src/lib/assets.ts`
- Create: `v2-next/tests/lib/assets.test.ts`

**Interfaces:**
- Consumes: `process.env.NEXT_PUBLIC_ASSET_BASE_URL`
- Produces:
  - `validateAssetBaseUrl(raw?: string): string` (defaults to `https://fitness.kantarci.io/assets` if unset; throws on invalid non-http(s) scheme)
  - `resolveAssetUrl(relativePath: string, baseUrlOverride?: string): string`

- [ ] **Step 1: Write the failing tests (including Review Focus #4)**

Create `v2-next/tests/lib/assets.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { resolveAssetUrl, validateAssetBaseUrl } from '@/lib/assets';

describe('resolveAssetUrl', () => {
  it('normalizes trailing and leading slashes without double slashes', () => {
    expect(resolveAssetUrl('/exercises/db_press.webp', 'https://media.fitness.kantarci.io/')).toBe(
      'https://media.fitness.kantarci.io/exercises/db_press.webp'
    );
    expect(resolveAssetUrl('assets/diagrams/seq.svg', 'https://fitness.kantarci.io/assets')).toBe(
      'https://fitness.kantarci.io/assets/diagrams/seq.svg'
    );
  });

  it('rejects directory traversal and dangerous protocols (Review Focus #4)', () => {
    expect(() => resolveAssetUrl('../secret.env', 'https://media.fitness.kantarci.io')).toThrow();
    expect(() => resolveAssetUrl('javascript:alert(1)', 'https://media.fitness.kantarci.io')).toThrow();
    expect(() => resolveAssetUrl('data:text/html,hi', 'https://media.fitness.kantarci.io')).toThrow();
    expect(() => validateAssetBaseUrl('javascript:alert(1)')).toThrow();
  });

  it('allows http://localhost for local development and https:// in production', () => {
    expect(validateAssetBaseUrl('http://localhost:3000/assets')).toBe('http://localhost:3000/assets');
    expect(validateAssetBaseUrl('https://media.fitness.kantarci.io/')).toBe('https://media.fitness.kantarci.io');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd v2-next && npx vitest run tests/lib/assets.test.ts`
Expected: FAIL — module `@/lib/assets` not found.

- [ ] **Step 3: Implement `v2-next/src/lib/assets.ts`**

Implement `validateAssetBaseUrl(raw?: string): string` (accepts `https://` or `http://localhost` / `http://127.0.0.1`, strips trailing slashes) and `resolveAssetUrl(relativePath: string, baseUrlOverride?: string): string` (rejects empty paths, schemes like `javascript:`/`data:`/`file:`, and any `..` path segment; strips redundant leading `assets/` prefix when `baseUrl` already ends with `/assets`).

- [ ] **Step 4: Run test to verify it passes**

Run: `cd v2-next && npx vitest run tests/lib/assets.test.ts`
Expected: PASS (3/3 tests).

- [ ] **Step 5: Commit**

```bash
git add v2-next/src/lib/assets.ts v2-next/tests/lib/assets.test.ts
git commit -m "feat(v2): add external 173 MB media resolver with path validation"
```

---

### Task 3: Per-UID Cloud Write Allowlist & Non-Destructive Merge Engine

**Files:**
- Create: `v2-next/src/lib/write-guard.ts`
- Create: `v2-next/src/lib/non-destructive-merge.ts`
- Create: `v2-next/tests/lib/write-guard.test.ts`
- Create: `v2-next/tests/lib/non-destructive-merge.test.ts`

**Interfaces:**
- Consumes: `process.env.CLOUD_WRITE_ALLOWLIST` (server) / `process.env.NEXT_PUBLIC_CLOUD_WRITE_ALLOWLIST` (client display & preflight), `process.env.NEXT_PUBLIC_WRITE_GUARD_MODE` (`'allowlist' | 'open'`, defaults to `'allowlist'` fail-closed).
- Produces:
  - `parseWriteAllowlist(raw?: string): ReadonlySet<string>`
  - `canUidWriteToCloud(uid: string | null | undefined, config?: { mode?: string; allowlistRaw?: string }): boolean`
  - `isReadOnlyShadowForUid(uid: string | null | undefined, config?: { mode?: string; allowlistRaw?: string }): boolean`
  - `assertCloudWriteAllowed(uid: string | null | undefined, action: string, config?: { mode?: string; allowlistRaw?: string }): void`
  - `stripForbiddenCloudSecrets<T>(value: T): { sanitized: T; strippedKeys: string[] }`
  - `preserveLegacyWatchVault(existingManifests: Record<string, unknown> | undefined, nextManifests: Record<string, unknown>): Record<string, unknown>`
  - `buildSafeUserStatePatch(existingDoc: Record<string, unknown> | undefined, partialUpdate: Record<string, unknown>): { patch: Record<string, unknown>; strippedKeys: string[] }`

- [ ] **Step 1: Write the failing tests (including Review Focus #1 and #2)**

Create `v2-next/tests/lib/write-guard.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import {
  parseWriteAllowlist,
  canUidWriteToCloud,
  isReadOnlyShadowForUid,
  assertCloudWriteAllowed,
} from '@/lib/write-guard';

describe('per-UID cloud write allowlist (Review Focus #1)', () => {
  it('fails closed when allowlist is empty, whitespace, or missing', () => {
    expect(canUidWriteToCloud('usr_real_athlete', { mode: 'allowlist', allowlistRaw: '' })).toBe(false);
    expect(canUidWriteToCloud('usr_real_athlete', { mode: 'allowlist', allowlistRaw: '   ,  ' })).toBe(false);
    expect(canUidWriteToCloud('usr_real_athlete', {})).toBe(false);
    expect(isReadOnlyShadowForUid('usr_real_athlete', {})).toBe(true);
  });

  it('permits only exact allowlisted UIDs and blocks all others', () => {
    const cfg = { mode: 'allowlist', allowlistRaw: ' usr_v2_sandbox_qa , usr_pilot_1 ' };
    expect(parseWriteAllowlist(cfg.allowlistRaw).size).toBe(2);
    expect(canUidWriteToCloud('usr_v2_sandbox_qa', cfg)).toBe(true);
    expect(canUidWriteToCloud('usr_pilot_1', cfg)).toBe(true);
    expect(canUidWriteToCloud('usr_admin', cfg)).toBe(false);
    expect(() => assertCloudWriteAllowed('usr_admin', 'push-workout', cfg)).toThrow(/Salt-Okunur/i);
  });

  it('allows writes for any authenticated UID only when mode is explicitly open', () => {
    expect(canUidWriteToCloud('usr_real_athlete', { mode: 'open' })).toBe(true);
    expect(canUidWriteToCloud('', { mode: 'open' })).toBe(false);
  });
});
```

Create `v2-next/tests/lib/non-destructive-merge.test.ts`:

```ts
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
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd v2-next && npx vitest run tests/lib/write-guard.test.ts tests/lib/non-destructive-merge.test.ts`
Expected: FAIL — modules not found.

- [ ] **Step 3: Implement `v2-next/src/lib/write-guard.ts` and `v2-next/src/lib/non-destructive-merge.ts`**

- `write-guard.ts`: Fail-closed default (`mode !== 'open'` enforces allowlist). Trim CSV entries, discard blanks, require non-empty `uid`. Error message includes `"Salt-Okunur Doğrulama Modu"`.
- `non-destructive-merge.ts`: Reuse v1's exact secret regex (`/(password|passwd|pwd|(^|[_-])salt($|[_-])|api[_-]?key|gemini.*key|openai.*key|client[_-]?secret|private[_-]?key|access[_-]?token|refresh[_-]?token|tredict[_-]?token|intervals[_-]?token|gcal[_-]?token)/i`). `preserveLegacyWatchVault` strips any incoming `__watchVault` and re-attaches `existingManifests.__watchVault` only if present in `existingManifests`. `buildSafeUserStatePatch` emits only sanitized changed keys (never deleting untouched v1/Phase 8 fields like `mobilityTests`).

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd v2-next && npx vitest run tests/lib/write-guard.test.ts tests/lib/non-destructive-merge.test.ts`
Expected: PASS (6/6 tests).

- [ ] **Step 5: Commit**

```bash
git add v2-next/src/lib/write-guard.ts v2-next/src/lib/non-destructive-merge.ts v2-next/tests/lib/write-guard.test.ts v2-next/tests/lib/non-destructive-merge.test.ts
git commit -m "feat(v2): add per-UID cloud write guard and non-destructive merge layer"
```

---

### Task 4: Non-Destructive v1 `localStorage` Handoff Reader (`legacy-storage.ts`)

**Files:**
- Create: `v2-next/src/lib/legacy-storage.ts`
- Create: `v2-next/tests/lib/legacy-storage.test.ts`

**Interfaces:**
- Consumes: Browser `Storage` interface (injectable for deterministic testing).
- Produces:
  - `export interface LegacyClientHandoff { geminiApiKey: string | null; tredictToken: string | null; intervalsToken: string | null; activeWorkoutDraft: Record<string, unknown> | null; excludedExerciseIds: string[]; lastGeneratedWorkout: Record<string, unknown> | null; }`
  - `readLegacyClientHandoff(uid: string, storage: Pick<Storage, 'getItem'>): LegacyClientHandoff`
  - `migrateLegacyKeysNonDestructively(uid: string, storage: Pick<Storage, 'getItem' | 'setItem'>): LegacyClientHandoff`

- [ ] **Step 1: Write the failing tests (including Review Focus #3)**

Create `v2-next/tests/lib/legacy-storage.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { readLegacyClientHandoff, migrateLegacyKeysNonDestructively } from '@/lib/legacy-storage';

function createMemoryStorage(seed: Record<string, string>) {
  const store = new Map(Object.entries(seed));
  return {
    store,
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, v); },
    removeItem: (k: string) => { store.delete(k); },
  };
}

describe('non-destructive v1 localStorage handoff (Review Focus #3)', () => {
  it('reads verified v1 keys and copies to v2: namespace without deleting originals', () => {
    const uid = 'usr_123';
    const mem = createMemoryStorage({
      [`celik_kodu_gemini_api_key_${uid}`]: 'AIzaUserKey',
      celik_garmin_tredict_token: 'tr_tok',
      celik_garmin_intervals_token: 'iv_tok',
      [`celik_kodu_active_state_${uid}`]: JSON.stringify({ id: 'w1', sets: 3 }),
      celik_excluded_exercises: JSON.stringify(['bw_burpee']),
      celik_kodu_last_generated_workout: JSON.stringify({ title: 'Day 1' }),
    });

    const handoff = migrateLegacyKeysNonDestructively(uid, mem);
    expect(handoff.geminiApiKey).toBe('AIzaUserKey');
    expect(handoff.tredictToken).toBe('tr_tok');
    expect(handoff.intervalsToken).toBe('iv_tok');
    expect(handoff.activeWorkoutDraft).toEqual({ id: 'w1', sets: 3 });
    expect(handoff.excludedExerciseIds).toEqual(['bw_burpee']);
    expect(mem.getItem(`celik_kodu_gemini_api_key_${uid}`)).toBe('AIzaUserKey');
    expect(mem.getItem('celik_garmin_tredict_token')).toBe('tr_tok');
    expect(mem.getItem(`v2:gemini_api_key:${uid}`)).toBe('AIzaUserKey');
  });

  it('recovers cleanly from corrupt JSON and throwing storage without crashing', () => {
    const mem = createMemoryStorage({
      celik_kodu_active_state_usr_1: '{corrupt-json',
      celik_excluded_exercises: 'not-an-array',
    });
    const handoff = readLegacyClientHandoff('usr_1', mem);
    expect(handoff.activeWorkoutDraft).toBeNull();
    expect(handoff.excludedExerciseIds).toEqual([]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd v2-next && npx vitest run tests/lib/legacy-storage.test.ts`
Expected: FAIL — module `@/lib/legacy-storage` not found.

- [ ] **Step 3: Implement `v2-next/src/lib/legacy-storage.ts`**

Read verified v1 keys (`celik_kodu_gemini_api_key_${uid}`, `celik_garmin_tredict_token`, `celik_garmin_intervals_token`, `celik_kodu_active_state_${uid}`, `celik_excluded_exercises`, `celik_kodu_last_generated_workout`), safely parse JSON with object/array guards, and copy into `v2:` keys only when the `v2:` target key is not yet set—never calling `removeItem` on any v1 key.

- [ ] **Step 4: Run test to verify it passes**

Run: `cd v2-next && npx vitest run tests/lib/legacy-storage.test.ts`
Expected: PASS (2/2 tests).

- [ ] **Step 5: Commit**

```bash
git add v2-next/src/lib/legacy-storage.ts v2-next/tests/lib/legacy-storage.test.ts
git commit -m "feat(v2): add non-destructive v1 localStorage handoff reader"
```

---

### Task 5: Yalın Koyu Visual Shell, Room Error Boundary, Rollback-Safe `/sw.js` & Playwright Smoke Test

**Files:**
- Create: `v2-next/src/app/globals.css`
- Create: `v2-next/src/app/layout.tsx`
- Create: `v2-next/src/app/page.tsx`
- Create: `v2-next/src/app/manifest.ts`
- Create: `v2-next/src/components/shell/RoomErrorBoundary.tsx`
- Create: `v2-next/src/components/shell/ShadowModeBanner.tsx`
- Create: `v2-next/src/components/shell/InfoModal.tsx`
- Create: `v2-next/src/components/shell/AppShell.tsx`
- Create: `v2-next/public/sw.js`
- Create: `v2-next/playwright.config.ts`
- Create: `v2-next/tests/pwa/sw-contract.test.ts`
- Create: `v2-next/tests/e2e/phase0-shell.spec.ts`

**Interfaces:**
- Consumes: `isReadOnlyShadowForUid` from `@/lib/write-guard`.
- Produces:
  - `RoomErrorBoundary` (`props: { roomName: string; children: React.ReactNode }`)
  - `ShadowModeBanner` (`props: { visible: boolean }`)
  - `InfoModal` (`props: { title: string; label: string; children: React.ReactNode }`)
  - `AppShell` (`props: { activeTab: 'generator' | 'workout' | 'library' | 'history' | 'analytics' | 'profile'; isShadowMode: boolean; children: React.ReactNode }`)

- [ ] **Step 1: Write the failing Service Worker rollback contract test (Review Focus #5) and Playwright shell spec**

Create `v2-next/tests/pwa/sw-contract.test.ts`:

```ts
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';

describe('rollback-safe /sw.js contract (Review Focus #5)', () => {
  const swPath = path.resolve(process.cwd(), 'public/sw.js');

  it('uses network-first for navigation requests and never precaches media assets', () => {
    const src = fs.readFileSync(swPath, 'utf8');
    expect(src).toContain("request.mode === 'navigate'");
    expect(src).toContain('fetch(event.request)');
    expect(src).toContain('celik-kodu-cache-v');
    expect(src).not.toMatch(/assets\/(guides|exercises|opengym)/);
    expect(src).not.toMatch(/\.(mp4|gif|webp)/i);
  });
});
```

Create `v2-next/tests/e2e/phase0-shell.spec.ts`: asserts `/` renders dark surface `#0B0A14` (`rgb(11, 10, 20)`), shows single-line header (`ÇELİK KODU`), shows `Salt-Okunur Doğrulama Modu` banner when write guard is in allowlist mode, contains zero phone emojis (`/\p{Extended_Pictographic}/u` absent from visible UI text), opens and closes the hollow `i` info modal via `✕`, and serves `/manifest.webmanifest` and `/sw.js` with HTTP 200.

- [ ] **Step 2: Run contract test to verify it fails**

Run: `cd v2-next && npx vitest run tests/pwa/sw-contract.test.ts`
Expected: FAIL — `public/sw.js` does not exist.

- [ ] **Step 3: Implement Yalın Koyu Shell, Components, Manifest, and Rollback-Safe `/sw.js`**

- `globals.css`: Dark tokens (`--bg-canvas: #0B0A14`, `--bg-card: #181530`, `--bg-inset: #121024`, `--border-subtle: rgba(167,139,250,0.18)`, `--accent: #8B5CF6`, `--text-primary: #F8FAFC`, `--text-secondary: #CBD5E1`).
- `InfoModal.tsx`: Small `15px` `#94A3B8` hollow circular `i` SVG button; modal opens with accessible `role="dialog"` and closes via top-right `✕` or `Escape`.
- `AppShell.tsx`: Single-row header (`whitespace-nowrap`, `34px` equal-height actions), 6-tab navigation bar (thin stroke monochrome SVG icons, zero emojis), wraps room content in `RoomErrorBoundary`.
- `public/sw.js`: Cleans legacy `celik-kodu-cache-v*` caches on activate, handles `request.mode === 'navigate'` strictly `network-first` (so DNS rollback to v1 `/sw.js` is never trapped), skips precaching media, calls `skipWaiting()` and `clients.claim()`.
- `playwright.config.ts`: Runs `npm run dev -- --port 3100` (or production build `npm run start -- --port 3100`) on mobile viewport `390x844`.

- [ ] **Step 4: Run unit test, build, and Playwright smoke test**

Run: `cd v2-next && npx vitest run tests/pwa/sw-contract.test.ts && npm run build && npx playwright test tests/e2e/phase0-shell.spec.ts`
Expected: PASS (contract test PASS, Next.js build 0 errors, Playwright mobile E2E PASS).

- [ ] **Step 5: Commit**

```bash
git add v2-next/src/app v2-next/src/components v2-next/public/sw.js v2-next/playwright.config.ts v2-next/tests/pwa/sw-contract.test.ts v2-next/tests/e2e/phase0-shell.spec.ts
git commit -m "feat(v2): add dark visual shell, room error boundary, and rollback-safe PWA"
```

---

### Task 6: Deterministic v1 Golden Snapshot Capture & Phase 0 Exit Gate

**Files:**
- Create: `v2-next/scripts/capture-golden-snapshots.mjs`
- Create: `v2-next/scripts/verify-phase0-gate.mjs`
- Create: `v2-next/tests/fixtures/golden-snapshots.v1.json` (generated by script)
- Create: `v2-next/tests/parity/golden-snapshots.test.ts`

**Interfaces:**
- Consumes: Read-only root v1 files (`../js/exercises-db.js`, `../js/chiefs/shared-core.js`, `../js/chiefs/bridge-customs.js`, `../js/chiefs/analytics-chief.js`, `../js/chiefs/generator-chief.js`).
- Produces:
  - `v2-next/tests/fixtures/golden-snapshots.v1.json` containing:
    - `catalogSummary`: total exercise count, sorted IDs, canonical unit/metric classifications.
    - `bridgeCustomsCases`: fixed dirty/empty/secret inputs + exact v1 sanitized/rejected outputs.
    - `analyticsCases`: fixed realistic + edge-case workout/scale logs + exact v1 10-major / 31-sub-muscle counts, stamina, strength progress, weekly scores.
    - `biomechanicsCases`: fixed exercise ordering tiers, axial load flags, and superset legality matrix.
    - `generatorCases`: deterministic daily/weekly generator fixtures across equipment and recovery states.
  - `verify-phase0-gate.mjs` exit code `0` iff all Phase 0 gates pass.

- [ ] **Step 1: Write the failing Golden Snapshot integrity test**

Create `v2-next/tests/parity/golden-snapshots.test.ts`:

```ts
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';

describe('v1 golden reference snapshots', () => {
  const fixturePath = path.resolve(process.cwd(), 'tests/fixtures/golden-snapshots.v1.json');

  it('exists and contains non-empty catalog, customs, analytics, and biomechanics baselines', () => {
    const data = JSON.parse(fs.readFileSync(fixturePath, 'utf8'));
    expect(data.schemaVersion).toBe(1);
    expect(data.catalogSummary.totalExercises).toBeGreaterThan(100);
    expect(data.bridgeCustomsCases.length).toBeGreaterThanOrEqual(5);
    expect(data.analyticsCases.length).toBeGreaterThanOrEqual(3);
    expect(data.biomechanicsCases.length).toBeGreaterThanOrEqual(10);
    expect(data.generatorCases.length).toBeGreaterThanOrEqual(3);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd v2-next && npx vitest run tests/parity/golden-snapshots.test.ts`
Expected: FAIL — `golden-snapshots.v1.json` does not exist.

- [ ] **Step 3: Implement `capture-golden-snapshots.mjs` and `verify-phase0-gate.mjs`**

- `capture-golden-snapshots.mjs`: Loads root v1 files read-only inside Node `vm.createContext` (matching `scripts/tab-watchdog.js` load order), executes fixed deterministic test inputs (catalog inventory, Bridge Customs sanitization/rejection/secret stripping, 10/31 muscle analytics & scores, biomechanics tier/axial/superset rules), and writes sorted deterministic JSON to `v2-next/tests/fixtures/golden-snapshots.v1.json`.
- `verify-phase0-gate.mjs`:
  1. Verifies via `git diff --name-only HEAD -- index.html css js sw.js api vercel.json CNAME config/firestore.rules` (and unstaged check) that **0 live v1 files** were modified.
  2. Walks `v2-next/public/` and fails if total bytes `>= 6 * 1024 * 1024` or any `assets/` media copy exists.
  3. Runs `npm run typecheck`, `npm run test`, `npm run build`, and `npm run test:e2e`.

- [ ] **Step 4: Capture snapshots and run full Phase 0 gate**

Run: `cd v2-next && node scripts/capture-golden-snapshots.mjs && node scripts/verify-phase0-gate.mjs`
Expected: Golden snapshot written, all Vitest + TypeScript + Build + Playwright + Root-Isolation + `< 6 MB` public gates PASS with exit code 0.

- [ ] **Step 5: Commit**

```bash
git add v2-next/scripts/capture-golden-snapshots.mjs v2-next/scripts/verify-phase0-gate.mjs v2-next/tests/fixtures/golden-snapshots.v1.json v2-next/tests/parity/golden-snapshots.test.ts
git commit -m "feat(v2): add v1 golden snapshot capture and Phase 0 safety gate"
```

---

### Task 7: Local Firebase Emulator Config, Read-Only Firestore Backup Script & Vercel Env Template

**Files:**
- Create: `v2-next/firebase.emulator.json`
- Create: `v2-next/.env.example`
- Create: `v2-next/scripts/backup-firestore.mjs`
- Create: `v2-next/tests/scripts/backup-firestore.test.ts`

**Interfaces:**
- Consumes: `../config/firestore.rules` (read-only), local service account path via `GOOGLE_APPLICATION_CREDENTIALS` when user triggers manual backup.
- Produces:
  - `validateBackupManifest(manifest: unknown): { valid: boolean; missingCollections: string[] }` covering all 12 core Firestore collections (`user_roles`, `user_profiles`, `usernames`, `workout_logs`, `scale_logs`, `measurement_logs`, `user_state`, `coach_directives`, `custom_programs`, `exercise_bug_reports`, `app_system`, `system_telemetry`).
  - Ready-to-configure `v2-next/.env.example` documenting `NEXT_PUBLIC_FIREBASE_*`, `NEXT_PUBLIC_ASSET_BASE_URL`, `NEXT_PUBLIC_WRITE_GUARD_MODE=allowlist`, `NEXT_PUBLIC_CLOUD_WRITE_ALLOWLIST`, `CLOUD_WRITE_ALLOWLIST`, `FIREBASE_ADMIN_*`, and `GEMINI_API_KEY` (empty placeholders only).

- [ ] **Step 1: Write the failing backup manifest validation test**

Create `v2-next/tests/scripts/backup-firestore.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { REQUIRED_BACKUP_COLLECTIONS, validateBackupManifest } from '../../scripts/backup-firestore.mjs';

describe('Firestore backup manifest verifier', () => {
  it('requires all 12 live Firestore collections before allowing Phase 1 write tests', () => {
    expect(REQUIRED_BACKUP_COLLECTIONS).toHaveLength(12);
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
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd v2-next && npx vitest run tests/scripts/backup-firestore.test.ts`
Expected: FAIL — `backup-firestore.mjs` not found.

- [ ] **Step 3: Implement `firebase.emulator.json`, `.env.example`, and `backup-firestore.mjs`**

- `firebase.emulator.json`: Configures `auth` (port 9099), `firestore` (port 8080, `rules: "../config/firestore.rules"`), and `ui` (port 4000).
- `.env.example`: Lists every required env var with clear Turkish/English comments and empty values; `NEXT_PUBLIC_WRITE_GUARD_MODE=allowlist` default.
- `backup-firestore.mjs`: Exports `REQUIRED_BACKUP_COLLECTIONS` (all 12 collections) and `validateBackupManifest`, plus CLI mode (`--dry-run` / `--out <local-encrypted-dir>`) that performs strictly read-only export when `GOOGLE_APPLICATION_CREDENTIALS` is supplied locally (never writes to Firestore).

- [ ] **Step 4: Run tests and final Phase 0 Gate**

Run: `cd v2-next && npx vitest run tests/scripts/backup-firestore.test.ts && node scripts/verify-phase0-gate.mjs`
Expected: PASS (all unit, contract, parity fixture, TypeScript, Next.js build, Playwright smoke, root-isolation, and `< 6 MB` public gates pass).

- [ ] **Step 5: Commit**

```bash
git add v2-next/firebase.emulator.json v2-next/.env.example v2-next/scripts/backup-firestore.mjs v2-next/tests/scripts/backup-firestore.test.ts
git commit -m "feat(v2): add Firebase emulator config, read-only backup verifier, and env template"
```

---

## Manual Phase 0 Exit Gate Checklist (User-Triggered Only, Never Automated Without Approval)

Before starting Plan 1 (Faz 1), confirm these external console items once:
1. Run read-only local Firestore backup (`node v2-next/scripts/backup-firestore.mjs`) and archive safely offline.
2. Create isolated QA athlete account (`usr_v2_sandbox_qa`) in Firebase (`fitness-4f427`).
3. Create second isolated Vercel project (`celik-kodu-v2`, Root Directory: `v2-next`, connected to branch `v2/nextjs-migration`) pointing to `v2.fitness.kantarci.io` with `NEXT_PUBLIC_WRITE_GUARD_MODE=allowlist` and empty `CLOUD_WRITE_ALLOWLIST`.
4. Add `v2.fitness.kantarci.io` (and Vercel preview host) to Firebase Console → Authentication → Authorized Domains and verify Google Sign-In provider is enabled.
