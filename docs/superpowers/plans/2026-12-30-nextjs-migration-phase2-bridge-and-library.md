# Çelik Kodu Next.js Güvenli Geçiş — Faz 2 (Arka Bulut Köprüsü 7. Oda & Kütüphane 3. Oda) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver Phase 2 inside `v2-next/` on an isolated branch (`v2/nextjs-phase2-bridge-library`): migrate all 9 `api/tredict.mjs` cloud gateway actions into Next.js App Router Route Handlers with server-side Firebase Admin token verification + distributed push locking, port Room 7's pure Garmin/Tredict domain rules (`T16`, `T22`, `T40`, `T58`, `T69`), port Room 3's Exercise Catalog (`EXERCISES_DB` SSOT with 117/117 golden parity, `T6` 3-mode unit classifier, `T29` dips separation, `T36` personal hide/unhide, `app_system/master_catalog` 24h cloud hydration & admin publish), build the redesigned Yalın Koyu `/library` room (`T80` 6-per-page cards + `T81` Programs flush drawer + lazy admin edit modal), and pass a single-command `verify:phase2` gate—with zero mutations to live v1 root files.

**Architecture:** Clean 4-layer vertical slice inside `v2-next/`:
1. **Server Bridge (`src/server/bridge/` + `src/app/api/tredict/[[...action]]/route.ts`):** Stateless Next.js Route Handlers replacing all 9 actions of `api/tredict.mjs` with `firebase-admin` ID token + approved-user gate, server-side `assertCloudWriteAllowed`, distributed push lock, and strict error/secret masking.
2. **Pure Domain Engines (`src/domain/garmin/`, `src/domain/catalog/`):** Zero React/DOM/Firebase dependencies; verified against Phase 0's `golden-snapshots.v1.json` (117/117 catalog parity) and all `library-guard` / `garmin-tredict-guard` laws.
3. **Catalog & Programs Data Layer (`src/data/catalog/`):** 24h cloud master catalog hydration (`app_system/master_catalog`) with retired-ID filtering, personal hide/unhide (`excludedExercises`, inheriting legacy `celik_excluded_exercises` non-destructively), and `customPrograms` CRUD via `buildSafeUserStatePatch` (`merge: true`, `T24` zero-`undefined`).
4. **Redesigned Library Room (`src/features/library/` + `src/app/library/page.tsx`):** Yalın Koyu dark UI with `Fitness` / `Fonksiyonel` / `Kardiyo` / `Programlar` switching, 6-per-page wide cards using external `resolveAssetUrl` (zero copied 173 MB assets), flush program drawers, and `next/dynamic` lazy Admin Exercise Editor.

**Tech Stack:** Next.js 16 (App Router + Route Handlers), React 19, TypeScript (strict), Tailwind CSS v4, Zod v4 (`^4.6.7`), `firebase` v13+, `firebase-admin`, Vitest v5, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-29-nextjs-safe-migration-design.md` (User-approved; Phases 0–8 roadmap, choices `1B`, `2A`, `3A`, `4B`).

---

## Global Constraints

- **Zero Live v1 Mutation:** Never edit root `index.html`, `css/`, `js/`, `sw.js`, `api/` (entire directory including `api/tredict.mjs`), `vercel.json`, `CNAME`, `config/firestore.rules`, `package.json`, `manifest.json`, `server.js`, or `assets/`.
- **Zero Unauthorized Production Deploy:** Never run `git push`, `npm run release`, `vercel --prod`, `firebase deploy`, or DNS changes without explicit user instruction.
- **Zero 173 MB Asset Duplication:** `v2-next/public/` stays strictly `< 6 MiB` with 0 symlinks and 0 media archives; every exercise image/animation URL goes through `resolveAssetUrl` (`NEXT_PUBLIC_ASSET_BASE_URL`).
- **Node Engine Floor:** Declare `"engines": { "node": ">=24.12.0" }` in `v2-next/package.json` (closes Phase 1 review note for Firebase 13).
- **Strict Security Headers & Emulator CSP:** Zero wildcard `*` or `'wasm-unsafe-eval'` in CSP; allow `http://127.0.0.1:9099` and `http://127.0.0.1:8080` in `connect-src` ONLY when `NEXT_PUBLIC_USE_FIREBASE_EMULATOR === 'true'` (closes Phase 1 review note).
- **Strict Secret Isolation & `3A` Device-Only Keys:** Watch tokens (`X-Tredict-Token`, `X-Intervals-Token`) and personal Gemini keys (`X-Gemini-Key`) are passed per-request over HTTPS headers, never stored in Firestore or server memory, and masked in every error response (`maskGatewayErrorText`).
- **Server Auth & Write Guard:** `POST /api/tredict/ai-generate` requires a verified Firebase ID Token of an approved athlete or verified admin (verified via `firebase-admin`); mutating watch routes (`push-workout`, `delete-dates`, `activity-update`) also check server `assertCloudWriteAllowed` when authenticated (`WRITE_GUARD_MODE` takes strict precedence over `NEXT_PUBLIC_WRITE_GUARD_MODE`).
- **Catalog Immutability & Retired-ID Shield (`T6`, `T36`):** Users can only personally hide/unhide exercises—never delete from SSOT. `RETIRED_CATALOG_EXERCISE_IDS` strips retired IDs from bundle, cloud payload, and cache; `RETIRED_EXERCISE_REPLACEMENT_MAP` maps legacy saved-program IDs cleanly.
- **Garmin Original Identity Law (`T16`, `T22`, `T40`, `T69`):** Unmapped exercises are sent with `exerciseName: undefined` and Turkish `note` (`[id:<exId>]`); returning watch activities NEVER overwrite our exercise identity—only physiological health telemetry is injected; standalone cardio (`cond_walking`, `cond_running`, `cond_indoor_row`) uses `durationType: 'open'`; watch titles use `DD Ay • [Program Adı]`.
- **Visual Language Standard (Yalın Koyu):** `#0B0A14` canvas, `#181530` card, `#121024` inset, `#8B5CF6` / `#6D28D9` accent, zero phone emojis (monochrome stroke SVGs only), hollow `14–15px` `#94A3B8` `i` icons + `✕` modals, flat hairline dividers (no nested boxed cards / flush drawers), single-line `whitespace-nowrap` titles, zero scroll-jump, WCAG ≥ 4.5:1 contrast.

---

## Review Focus

1. **Unauthenticated or pending/rejected user calling `POST /api/tredict/ai-generate` or attempting to abuse central `GEMINI_API_KEY`** → Must be rejected with HTTP `401`/`403` before any Gemini call; even with a valid token, errors must mask every `AIza...`, `sk-...`, `Bearer ...`, and token query parameter. *(Pinned in Task 1 & Task 2)*
2. **Concurrent `POST /api/tredict/push-workout` requests for the same athlete across serverless instances or rapid double-taps** → Distributed lock (`distributed-lock.ts`) must serialize concurrent pushes, release on error (`finally`), and safely reclaim expired stale locks without deadlocking. *(Pinned in Task 1 & Task 2)*
3. **Returning watch activity whose exercise names were invented/blanked by Garmin, or whose timestamp overlaps an existing phone session (`<= 45 min`)** → `mergeWatchHealthWithManifest` must restore 100% original Çelik Kodu `id`/`name`, group unexpected extra laps as `"Plan Dışı İlave Set"`, inject only health telemetry, and merge `<= 45 min` overlapping sessions instead of duplicating them. *(Pinned in Task 3)*
4. **Cloud `app_system/master_catalog` payload containing retired exercise IDs, missing unit flags, or invalid overrides** → `applyCloudMasterCatalogPayload` must strip all `RETIRED_CATALOG_EXERCISE_IDS`, resolve canonical 3-mode units (`T6` `Hollow Body -> time_sec`, `Kapalı Alan Kürek -> cardio_min`, `Farmers Walk -> time_sec`, `bw_lateral_shuffle -> mini_band`), and never corrupt the immutable base catalog. *(Pinned in Task 4 & Task 5)*
5. **Non-admin user opening `/library` or editing a classic template in `Programlar`** → Admin exercise edit pencil & chunk (`AdminExerciseEditModal`) must never render or download for non-admins; classic templates allow ONLY `Farklı Kaydet` (never `Üstüne Yaz`); Shadow Mode blocks all cloud saves while still allowing browsing, filtering, and local inspection. *(Pinned in Task 6 & Task 7)*

---

## File Structure

All new/modified files live strictly inside `v2-next/`:

- `v2-next/package.json` — Add `firebase-admin`, `"engines": { "node": ">=24.12.0" }`, `"verify:phase2": "node scripts/verify-phase2-gate.mjs"`, `"sync:catalog": "node scripts/extract-v1-catalog.mjs"`.
- `v2-next/src/lib/security-headers.ts` — Allow local Firebase Emulator origins in `connect-src` strictly when `useEmulator: true` (env `NEXT_PUBLIC_USE_FIREBASE_EMULATOR === 'true'`).
- `v2-next/src/server/bridge/error-mask.ts` — `maskGatewayErrorText` (zero leaked API keys/tokens/Bearer headers).
- `v2-next/src/server/bridge/server-auth.ts` — Firebase Admin singleton + `verifyBridgeAuthContext(request)` validating Firebase ID Token, `user_profiles.status === 'approved'` OR verified admin (`claims.admin === true || claims.role === 'admin' || user_roles.role === 'admin'`), and server `assertCloudWriteAllowed`.
- `v2-next/src/server/bridge/distributed-lock.ts` — `createDistributedPushLock(store)` with Firestore atomic TTL lease implementation (`app_system/push_lock_<hash>`) and deterministic in-memory fallback for local/tests.
- `v2-next/src/server/bridge/tredict-client.ts` — Tredict MCP v2 JSON-RPC client, `intervals.icu` API helper, live-calendar 3-step chain (`planned-workout-list -> calendar-change-ui -> confirm -> add-plan-training` + `Unknown exerciseName` fallback), `delete-dates`, `activities` + `normalizeTredictActivitySummary`, `wellness`, `activity-update`.
- `v2-next/src/server/bridge/gemini-bridge.ts` — Server-side Gemini Interactions API caller (`gemini-3.5-flash-lite`, `gemini-4-hydrogen`, `gemini-3.1-flash-lite`, 11.5s deadline, BYOK `X-Gemini-Key` or `process.env.GEMINI_API_KEY` after verified auth).
- `v2-next/src/server/bridge/gateway-handler.ts` — Pure injectable dispatcher handling all 9 actions (`master-catalog`, `ai-status`, `ai-generate`, `health`, `activities`, `wellness`, `push-workout`, `delete-dates`, `activity-update`) for unit/contract testing.
- `v2-next/src/app/api/tredict/[[...action]]/route.ts` — Next.js App Router Route Handler (`GET`, `POST`, `OPTIONS`) delegating to `gateway-handler.ts` (zero wildcard CORS, strict origin allowlist, `runtime = 'nodejs'`).
- `v2-next/src/domain/garmin/garmin-matcher.ts` — Pure Room 7 engine: Garmin match classification (`exact_verified` / `unmapped_noted`), unmapped anonymous+noted step builder, `DD Ay • [Program Adı]` & `stripWorkoutTitleDate`, open-duration cardio builder (`T69`), `mergeWatchHealthWithManifest` (`T16`, `T40`, `T58/T59`), and `resolveUnifiedScheduleForNextDays` (`T22`).
- `v2-next/scripts/extract-v1-catalog.mjs` — Read-only script extracting root `js/exercises-db.js`, `RETIRED_CATALOG_EXERCISE_IDS`, `RETIRED_EXERCISE_REPLACEMENT_MAP`, and classic templates (`celik_kodu_day1..3`) into deterministic `v2-next/src/domain/catalog/catalog-data.generated.json` (plus `--check` drift verifier!).
- `v2-next/src/domain/catalog/unit-classifier.ts` — Pure `normSearchText`, `getExerciseMetricMode` (`reps | time_sec | cardio_min` — `T6`, `T29`), `isExerciseBodyweight`, `getLibraryGroup` (`fitness | functional | cardio`), `formatCleanPickerExerciseName`.
- `v2-next/src/domain/catalog/catalog.ts` — Immutable SSOT catalog loader (`getBaseExercises`, `resolveCanonicalExercise`, `resolveActiveOrReplacementExerciseId`, `applyExerciseOverrides`, `filterExercisesByLibraryCriteria`, `paginateExercises`).
- `v2-next/src/domain/catalog/classic-programs.ts` — Classic preset programs (`celik_kodu_day1..3`) with automatic retired-ID replacement and `CustomProgram` schema/builders (`T81`).
- `v2-next/src/data/catalog/master-catalog-repository.ts` — 24h cached `app_system/master_catalog` runtime hydration + admin-only `publishMasterCatalogOverrides` (`assertCloudWriteAllowed` + `dropUndefinedKeys` + `stripForbiddenCloudSecrets`).
- `v2-next/src/data/catalog/excluded-exercises-repository.ts` — Personal hide/unhide (`excludedExercises`) reading v1 `celik_excluded_exercises` non-destructively into `v2:` and syncing via `buildSafeUserStatePatch`.
- `v2-next/src/data/catalog/custom-programs-repository.ts` — `customPrograms` & `deletedCustomProgramIds` read/save (`overwrite` / `save_as`) / delete via `buildSafeUserStatePatch`.
- `v2-next/src/features/library/LibraryView.tsx` — Redesigned Room 3 UI (`Fitness` / `Fonksiyonel` / `Kardiyo` / `Programlar` modes, search, equipment filter, 6-per-page pagination, personal hide/unhide, hidden view, `InfoModal`).
- `v2-next/src/features/library/ExerciseCard.tsx` & `ExerciseDetailModal.tsx` — Wide dark card (primary muscle + equipment subtitle, external `resolveAssetUrl` media with safe SVG fallback, tap for animation/positions modal, zero phone emojis).
- `v2-next/src/features/library/ProgramsPanel.tsx` — Flush-drawer `Programlarım` & `Klasik Şablonlar` viewer/editor (`T81` rename, add/remove/reorder exercises, set/rep/unit editing, `Üstüne Yaz` vs `Farklı Kaydet`).
- `v2-next/src/features/library/AdminExerciseEditModal.tsx` — Lazy-loaded (`next/dynamic`, `isAdmin === true` only) single-exercise editor (group, equipment, 10 primary/secondary muscles -> `app_system/master_catalog`).
- `v2-next/src/app/library/page.tsx` — App Router `/library` page rendering `LibraryView` inside `AppShell(activeTab="library")` + `RoomErrorBoundary(roomName="Kütüphane")`.
- `v2-next/scripts/verify-phase2-gate.mjs` — Single-command Phase 2 safety gate.

---

### Task 1: Server Auth Gate (`firebase-admin`), Distributed Push Lock, Error Masking & Emulator CSP

**Files:**
- Modify: `v2-next/package.json` & `v2-next/package-lock.json` (install `firebase-admin`, add `"engines": { "node": ">=24.12.0" }`, verify `npm audit --omit=dev --audit-level=high` = 0 vulns)
- Modify: `v2-next/src/lib/security-headers.ts` & `v2-next/tests/security/headers.test.ts` (emulator `connect-src` opt-in)
- Create: `v2-next/src/server/bridge/error-mask.ts`
- Create: `v2-next/src/server/bridge/server-auth.ts`
- Create: `v2-next/src/server/bridge/distributed-lock.ts`
- Create: `v2-next/tests/server/bridge-security.test.ts`

**Interfaces:**
- Consumes: `assertCloudWriteAllowed`, `canUidWriteToCloud` (`@/lib/write-guard`).
- Produces:
  - `maskGatewayErrorText(raw: unknown): string`
  - `export interface VerifiedBridgeUser { authUid: string; appUid: string; role: 'athlete' | 'admin'; status: 'approved'; email: string | null; }`
  - `createBridgeAuthenticator(deps)` / `verifyBridgeAuthContext(request: Request): Promise<{ ok: true; user: VerifiedBridgeUser } | { ok: false; status: 401 | 403 | 503; error: string }>`
  - `createDistributedPushLock(store?: DistributedLockStore)` returning `withLock<T>(lockKey: string, fn: () => Promise<T>, options?: { ttlMs?: number; maxWaitMs?: number }): Promise<T>`

- [ ] **Step 1: Install `firebase-admin` inside `v2-next/`, add Node engine floor, and audit**

Run: `cd v2-next && npm install firebase-admin && npm audit --omit=dev --audit-level=high`
Expected: `firebase-admin` installed cleanly inside `v2-next/`, 0 high/critical runtime vulnerabilities.

- [ ] **Step 2: Write failing tests (covering Review Focus #1 and #2)**

Create `v2-next/tests/server/bridge-security.test.ts` and update `v2-next/tests/security/headers.test.ts`:
- `maskGatewayErrorText`: redacts `AIza...`, `sk-...`, `Bearer ...`, `Basic ...`, `?key=...`, `&token=...`, `password=...`.
- `verifyBridgeAuthContext`: rejects missing/malformed `Authorization: Bearer ...` with `401`; rejects `pending`/`rejected` non-admin profiles with `403`; approves `status === 'approved'` athletes AND verified admins (`claims.admin === true || claims.role === 'admin' || user_roles.role === 'admin'`) even without a `user_profiles` doc!
- `createDistributedPushLock`: serializes two concurrent callers on the same `lockKey` strictly in order (no overlap), releases lock even when `fn()` throws, and reclaims an expired stale lease (`expiresAt <= now`).
- `buildContentSecurityPolicy({ useEmulator: true })` includes `http://127.0.0.1:9099` and `http://127.0.0.1:8080`, while default (`useEmulator: false`) omits them.

- [ ] **Step 3: Run tests to verify RED**

Run: `cd v2-next && npx vitest run tests/server/bridge-security.test.ts tests/security/headers.test.ts`
Expected: FAIL.

- [ ] **Step 4: Implement `error-mask.ts`, `server-auth.ts`, `distributed-lock.ts`, and `security-headers.ts` update**

Keep all server modules strictly server-side (`import 'server-only'` or pure Node/ESM without client imports; use safe dynamic/singleton `firebase-admin/app`, `firebase-admin/auth`, `firebase-admin/firestore` initialization supporting `FIREBASE_ADMIN_*` env vars or `GOOGLE_APPLICATION_CREDENTIALS`).

- [ ] **Step 5: Run tests and typecheck to verify PASS**

Run: `cd v2-next && npx vitest run tests/server/bridge-security.test.ts tests/security/headers.test.ts && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add v2-next/package.json v2-next/package-lock.json v2-next/src/lib/security-headers.ts v2-next/tests/security/headers.test.ts v2-next/src/server/bridge v2-next/tests/server/bridge-security.test.ts
git commit -m "feat(v2-phase2): add server Firebase auth gate, distributed push lock, error masker, and emulator CSP"
```

---

### Task 2: All 9 Cloud Bridge Actions as Next.js Route Handlers (`/api/tredict/[[...action]]`)

**Files:**
- Create: `v2-next/src/server/bridge/tredict-client.ts`
- Create: `v2-next/src/server/bridge/gemini-bridge.ts`
- Create: `v2-next/src/server/bridge/gateway-handler.ts`
- Create: `v2-next/src/app/api/tredict/[[...action]]/route.ts`
- Create: `v2-next/tests/api/tredict-bridge.test.ts`

**Interfaces:**
- Consumes: `maskGatewayErrorText`, `verifyBridgeAuthContext`, `createDistributedPushLock` (Task 1), `assertCloudWriteAllowed` (`@/lib/write-guard`).
- Produces:
  - `createGatewayHandler(deps)` handling all 9 actions with exact v1 response shapes:
    1. `GET /api/tredict/master-catalog`
    2. `GET /api/tredict/ai-status`
    3. `POST /api/tredict/ai-generate` (enforces `verifyBridgeAuthContext` -> `401`/`403` for unauthenticated/unapproved; supports approved BYOK `X-Gemini-Key` or `process.env.GEMINI_API_KEY`; 3 candidate models + 11.5s deadline)
    4. `GET /api/tredict/health`
    5. `GET /api/tredict/activities`
    6. `GET /api/tredict/wellness`
    7. `POST /api/tredict/push-workout` (enforces verified auth + `assertCloudWriteAllowed` + `distributedPushLock` + Tredict 3-step live calendar chain + `Unknown exerciseName` automatic retry without `exerciseName`!)
    8. `POST /api/tredict/delete-dates` (enforces verified auth + `assertCloudWriteAllowed`)
    9. `POST /api/tredict/activity-update` (enforces verified auth + `assertCloudWriteAllowed`)
  - Next.js `GET`, `POST`, `OPTIONS` route exports at `v2-next/src/app/api/tredict/[[...action]]/route.ts` with `export const runtime = 'nodejs'` and `export const dynamic = 'force-dynamic'`.

- [ ] **Step 1: Write failing contract tests for all 9 actions (mirroring `scripts/cloud-bridge-verify.mjs`)**

Create `v2-next/tests/api/tredict-bridge.test.ts` testing:
- `OPTIONS` origin allowlist (allows `https://fitness.kantarci.io`, `https://v2.fitness.kantarci.io`, `https://celik-kodu-v2.vercel.app`, localhost; rejects `https://evil.com` with no `Access-Control-Allow-Origin`).
- `GET master-catalog` & `GET ai-status`.
- `POST ai-generate`: rejects missing auth (`401`), rejects pending user (`403`), rejects empty prompt (`400`), returns `{ ok: true, text, model, source }` for approved user, masks any upstream Gemini key leak on error!
- `GET health`, `GET activities`, `GET wellness`: returns `401 missing_token` without watch headers; returns normalized Tredict/Intervals responses with mocked upstream fetch.
- `POST push-workout`: rejects non-allowlisted UID with `403` (`Salt-Okunur Doğrulama Modu`); runs Tredict 3-step live-calendar chain (`planned-workout-list` -> `calendar-change-ui` -> `confirm` -> `add-plan-training`); retries cleanly stripping `exerciseName` on `Unknown exerciseName`; serializes concurrent calls via `distributedPushLock`.
- `POST delete-dates` & `POST activity-update`: enforces write-guard + executes Tredict/Intervals mutations cleanly.

- [ ] **Step 2: Run tests to verify RED**

Run: `cd v2-next && npx vitest run tests/api/tredict-bridge.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `tredict-client.ts`, `gemini-bridge.ts`, `gateway-handler.ts`, and `app/api/tredict/[[...action]]/route.ts`**

Read `../api/tredict.mjs` read-only for exact Tredict MCP v2 tool names (`bodyvalues`, `planned-workout-list`, `calendar-change-ui`, `add-plan-training`, `activity-list`, `activity-detail`, `activity-update`), `normalizeTredictActivitySummary`, and `isSupportedWatchActivity` parity. Enforce `1 MiB` JSON body cap (`readJsonBody`).

- [ ] **Step 4: Run tests, typecheck, and build to verify PASS**

Run: `cd v2-next && npx vitest run tests/api/tredict-bridge.test.ts && npx tsc --noEmit && npm run build`
Expected: PASS (route `/api/tredict/[[...action]]` appears in Next.js build output).

- [ ] **Step 5: Commit**

```bash
git add v2-next/src/server/bridge v2-next/src/app/api/tredict v2-next/tests/api/tredict-bridge.test.ts
git commit -m "feat(v2-phase2): migrate all 9 cloud bridge actions into Next.js Route Handlers"
```

---

### Task 3: Room 7 — Pure Garmin & Tredict Domain Engine (`T16`, `T22`, `T40`, `T58`, `T69`)

**Files:**
- Create: `v2-next/src/domain/garmin/garmin-matcher.ts`
- Create: `v2-next/tests/domain/garmin/garmin-matcher.test.ts`

**Interfaces:**
- Consumes: Pure TypeScript (zero DOM/Firebase dependencies).
- Produces:
  - `formatWatchWorkoutTitle(rawTitle: string, isoDate: string): string` (`DD Ay • [Program Adı]`) & `stripWatchTitleDate(title: string): string`
  - `classifyGarminExerciseMatch(exercise): { matchType: 'exact_verified' | 'unmapped_noted'; fitCategory: string; fitName?: string; note: string }` (`T16`: unmapped leaves `fitName: undefined`, sets Turkish note with `[id:<id>]`)
  - `buildTredictStrengthStep(exercise, targetSets, targetReps, targetWeightKg): TredictWorkoutStep`
  - `buildOpenCardioWorkoutPayload(cardioType: 'cond_walking' | 'cond_running' | 'cond_indoor_row', isoDate: string, title?: string)` (`T69`: `durationType: 'open'`, zero fixed duration/distance barrier)
  - `mergeWatchHealthWithManifest(watchActivity, manifest, existingDaySessions)` (`T16` original identity + health-only injection, extra laps -> `"Plan Dışı İlave Set"`, `T40` `<= 45 min` overlap merge vs `> 45 min` distinct session, `T58` canonical set volume & isometric time, ignores activities older than 7 days)
  - `pruneStaleWatchManifests(manifests, nowMs, maxAgeDays?: number)` (`T58/T59`: 7-day cutoff, preserving `__watchVault` untouched!)
  - `resolveUnifiedScheduleForNextDays(params: { dateSchedule; weeklySchedule; nextWeeklySchedule; startIsoDate; days?: number })` (`T22`: max 1 primary strength workout per calendar day, `dateSchedule` overrides `weeklySchedule`)

- [ ] **Step 1: Write failing tests (covering Review Focus #3 and `T16`/`T22`/`T40`/`T58`/`T69`)**

Create `v2-next/tests/domain/garmin/garmin-matcher.test.ts` covering:
- `formatWatchWorkoutTitle('Göğüs & Sırt', '2026-11-16') === '16 Kas • Göğüs & Sırt'` and `stripWatchTitleDate` round-trip.
- Exact mapped exercise (`db_bench_press`) carries `fitName`, while unmapped exercise (`db_floor_press_to_bridge`) sets `fitName: undefined` and `note` containing original Turkish name + `[id:db_floor_press_to_bridge]`.
- Open cardio payload (`cond_walking`, `cond_running`, `cond_indoor_row`) sets `durationType: 'open'` with no fixed duration/distance.
- `mergeWatchHealthWithManifest` replaces Garmin's invented exercise names with manifest's original `id`/`name`, injects ONLY health metrics (`avgHr`, `maxHr`, `hrr`, `durationSec`, `calories`), flags extra laps as `"Plan Dışı İlave Set"`, merges `<= 45 min` overlapping phone session instead of creating a duplicate, keeps `> 45 min` second session separate, and skips activities older than 7 days.
- `pruneStaleWatchManifests` removes > 7-day manifests while preserving `__watchVault` verbatim.
- `resolveUnifiedScheduleForNextDays` emits at most 1 strength workout per date with `dateSchedule` overriding `weeklySchedule`.

- [ ] **Step 2: Run tests to verify RED**

Run: `cd v2-next && npx vitest run tests/domain/garmin/garmin-matcher.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `v2-next/src/domain/garmin/garmin-matcher.ts`**

Read `../js/garmin-tredict-bridge.js` relevant helper functions read-only to align Turkish month abbreviations, manifest matching, and 45-min overlap rules verbatim.

- [ ] **Step 4: Run tests and typecheck to verify PASS**

Run: `cd v2-next && npx vitest run tests/domain/garmin/garmin-matcher.test.ts && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add v2-next/src/domain/garmin v2-next/tests/domain/garmin
git commit -m "feat(v2-phase2): port pure Room 7 Garmin/Tredict matcher, manifest merge, and unified schedule"
```

---

### Task 4: Room 3 — Exercise Catalog SSOT, 3-Mode Unit Classifier (`T6`/`T29`), Classic Programs & 117/117 Golden Parity

**Files:**
- Create: `v2-next/scripts/extract-v1-catalog.mjs`
- Create: `v2-next/src/domain/catalog/catalog-data.generated.json` (generated by script)
- Create: `v2-next/src/domain/catalog/unit-classifier.ts`
- Create: `v2-next/src/domain/catalog/catalog.ts`
- Create: `v2-next/src/domain/catalog/classic-programs.ts`
- Create: `v2-next/tests/parity/catalog-parity.test.ts`

**Interfaces:**
- Consumes: Read-only root `../js/exercises-db.js`, `../js/chiefs/profile-chief.js` (`RETIRED_CATALOG_EXERCISE_IDS`), `../js/chiefs/shared-core.js` (`RETIRED_EXERCISE_REPLACEMENT_MAP`), `../js/chiefs/library-chief.js` (`celik_kodu_day1..3`), and `v2-next/tests/fixtures/golden-snapshots.v1.json` (`catalogSummary`).
- Produces:
  - `normSearchText(raw: string): string` (TR/EN `İ/I/ı` safe)
  - `getExerciseMetricMode(ex): 'reps' | 'time_sec' | 'cardio_min'` (`T6`, `T29`)
  - `isExerciseBodyweight(ex): boolean`
  - `getLibraryGroup(ex): 'fitness' | 'functional' | 'cardio'`
  - `formatCleanPickerExerciseName(rawName: string): string`
  - `getBaseExercises(): readonly CatalogExercise[]` (immutable SSOT, retired IDs filtered)
  - `resolveActiveOrReplacementExerciseId(rawId: string): string`
  - `resolveCanonicalExercise(rawEx, overrides?): CatalogExercise | null`
  - `applyExerciseOverrides(baseExercises, overridesJson?): CatalogExercise[]`
  - `filterExercises(exercises, filters: { group?; search?; equipment?; excludedIds?; showHiddenOnly? }): CatalogExercise[]`
  - `paginateExercises<T>(items: readonly T[], page: number, pageSize?: number): { items: T[]; page: number; totalPages: number; totalItems: number }` (default `pageSize = 6` per `T80`)
  - `getClassicPrograms(): readonly ClassicProgram[]` (`celik_kodu_day1..3`, retired IDs auto-replaced)

- [ ] **Step 1: Write failing 117/117 Golden Parity & `T6`/`T29`/`T80` tests (Review Focus #4)**

Create `v2-next/tests/parity/catalog-parity.test.ts`:
- Loads `v2-next/tests/fixtures/golden-snapshots.v1.json` (`catalogSummary`, all 117 exercises) and asserts **exact 117/117 match** on `totalExercises`, sorted `exerciseIds`, `metricMode`, `isTimeBased`, `isCardioMinutes`, and `isBodyweight`!
- Asserts `T6` edge cases: `Hollow Body -> time_sec`, `Kapalı Alan Kürek (cond_indoor_row) -> cardio_min`, `Farmers Walk -> time_sec`, `bw_lateral_shuffle -> equipment === 'mini_band'`.
- Asserts `T29` dips distinction and `RETIRED_CATALOG_EXERCISE_IDS` stripped even when injected via `applyExerciseOverrides`.
- Asserts `normSearchText('İtiş / Lat Pulldown')`, 3-group classification (`fitness | functional | cardio`), 6-per-page pagination, and `getClassicPrograms()` returning 3 valid programs with zero retired/broken IDs.

- [ ] **Step 2: Run test to verify RED**

Run: `cd v2-next && npx vitest run tests/parity/catalog-parity.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `extract-v1-catalog.mjs` (with `--check` determinism), run extraction, and implement `unit-classifier.ts`, `catalog.ts`, `classic-programs.ts`**

Ensure `extract-v1-catalog.mjs` runs strictly read-only on root v1 files and produces byte-identical sorted JSON (`--check` exits 0). Add `"sync:catalog": "node scripts/extract-v1-catalog.mjs"` to `v2-next/package.json`.

- [ ] **Step 4: Run extractor `--check`, parity tests, and typecheck to verify PASS**

Run: `cd v2-next && node scripts/extract-v1-catalog.mjs --check && npx vitest run tests/parity/catalog-parity.test.ts && npx tsc --noEmit`
Expected: PASS (117/117 exact match, 0 TS errors).

- [ ] **Step 5: Commit**

```bash
git add v2-next/package.json v2-next/scripts/extract-v1-catalog.mjs v2-next/src/domain/catalog v2-next/tests/parity/catalog-parity.test.ts
git commit -m "feat(v2-phase2): port Room 3 Exercise Catalog SSOT, 3-mode classifier, and 117/117 golden parity"
```

---

### Task 5: Cloud Master Catalog Hydration, Personal Exclusions (`T36`) & Custom Programs (`T81`) Repositories

**Files:**
- Create: `v2-next/src/data/catalog/master-catalog-repository.ts`
- Create: `v2-next/src/data/catalog/excluded-exercises-repository.ts`
- Create: `v2-next/src/data/catalog/custom-programs-repository.ts`
- Create: `v2-next/tests/data/catalog-repositories.test.ts`

**Interfaces:**
- Consumes: `assertCloudWriteAllowed` (`@/lib/write-guard`), `buildSafeUserStatePatch` / `stripForbiddenCloudSecrets` (`@/lib/non-destructive-merge`), `dropUndefinedKeys` (`@/domain/customs/drop-undefined`), `migrateLegacyKeysNonDestructively` (`@/lib/legacy-storage`), `@/domain/catalog/*`.
- Produces:
  - `createMasterCatalogRepository(deps)` / `masterCatalogRepository`:
    - `loadHydratedCatalog(options?: { forceRefresh?: boolean }): Promise<{ exercises: CatalogExercise[]; overrides: Record<string, ExerciseOverride>; version: number; source: 'base' | 'cache' | 'cloud' }>` (24h local cache TTL `T62`, strips `RETIRED_CATALOG_EXERCISE_IDS`)
    - `publishExerciseOverride(adminAppUid: string, exerciseId: string, override: ExerciseOverride): Promise<void>` (verifies admin + `assertCloudWriteAllowed` + `dropUndefinedKeys` + `stripForbiddenCloudSecrets` -> writes `app_system/master_catalog` with `merge: true`)
  - `createExcludedExercisesRepository(deps)` / `excludedExercisesRepository`:
    - `readExcludedIds(appUid: string, storage?): string[]` (inherits legacy `celik_excluded_exercises` non-destructively into `v2:excluded_exercises:${uid}`)
    - `toggleExcludedExercise(appUid: string, exerciseId: string, options?: { syncCloud?: boolean; storage? }): Promise<string[]>` (updates local `v2:` immediately; syncs `user_state/{appUid}.excludedExercises` via `buildSafeUserStatePatch` when write-allowed, preserving `__watchVault` and Phase 8 fields!)
  - `createCustomProgramsRepository(deps)` / `customProgramsRepository`:
    - `listCustomPrograms(appUid: string): Promise<CustomProgram[]>`
    - `saveCustomProgram(appUid: string, program: CustomProgram, mode: 'overwrite' | 'save_as'): Promise<CustomProgram[]>` (enforces `assertCloudWriteAllowed`, `buildSafeUserStatePatch`, `dropUndefinedKeys`, zero secrets, max 200 programs per `firestore.rules`)
    - `deleteCustomProgram(appUid: string, programId: string): Promise<CustomProgram[]>` (records tombstone in `deletedCustomProgramIds`, preserving untouched `user_state` fields)

- [ ] **Step 1: Write failing tests (covering Review Focus #4, `T36`, `T62`, `T81`, and non-destructive merge)**

Create `v2-next/tests/data/catalog-repositories.test.ts` testing:
- 24h cache hit avoids redundant Firestore reads; retired IDs in cloud payload are stripped; non-admin or non-allowlisted UID cannot publish to `app_system/master_catalog`.
- `excludedExercisesRepository` inherits legacy `celik_excluded_exercises` without deleting it, hides/unhides locally, and syncs to `user_state/{uid}` via `buildSafeUserStatePatch` while preserving `__watchVault` and `mobilityTests`.
- `customProgramsRepository` supports `overwrite` (same ID) and `save_as` (new ID, original preserved), blocks writes in Shadow Mode (`assertCloudWriteAllowed`), strips `undefined`/secrets, and records `deletedCustomProgramIds` tombstones.

- [ ] **Step 2: Run tests to verify RED**

Run: `cd v2-next && npx vitest run tests/data/catalog-repositories.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement the 3 catalog repositories**

Use clean injectable DI factories matching Phase 1's `auth-repository.ts` / `admin-repository.ts` pattern.

- [ ] **Step 4: Run tests and typecheck to verify PASS**

Run: `cd v2-next && npx vitest run tests/data/catalog-repositories.test.ts && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add v2-next/src/data/catalog v2-next/tests/data/catalog-repositories.test.ts
git commit -m "feat(v2-phase2): add 24h master catalog hydration, personal exclusions, and custom programs repos"
```

---

### Task 6: Redesigned Library Room (`/library`, Room 3), Programs Flush Drawer (`T81`) & Lazy Admin Editor (`T80`)

**Files:**
- Create: `v2-next/src/features/library/ExerciseCard.tsx`
- Create: `v2-next/src/features/library/ExerciseDetailModal.tsx`
- Create: `v2-next/src/features/library/ProgramsPanel.tsx`
- Create: `v2-next/src/features/library/AdminExerciseEditModal.tsx`
- Create: `v2-next/src/features/library/LibraryView.tsx`
- Modify: `v2-next/src/app/library/page.tsx`
- Create: `v2-next/tests/features/library-view.test.tsx`

**Interfaces:**
- Consumes: `useAuth` (`@/features/auth/AuthContext`), `resolveAssetUrl` (`@/lib/assets`), `@/domain/catalog/*`, `@/data/catalog/*`, `AppShell`, `InfoModal`, `RoomErrorBoundary`.
- Produces:
  - Full `/library` room wrapped in `AppShell(activeTab="library")` + `RoomErrorBoundary(roomName="Kütüphane")`:
    - 4 top segmented modes: **`Fitness`** / **`Fonksiyonel`** / **`Kardiyo`** / **`Programlar`**.
    - Clean search box, horizontal single-row equipment filter chips, **"Gizlenenler"** toggle (`T36`), and **6-per-page wide cards (`T80`)** with primary muscle + equipment subtitle, external `resolveAssetUrl` media thumbnail (clean monochrome SVG fallback on image error), tap to open `ExerciseDetailModal` (animated preview + 3 setup/action/finish phases + biomechanical note + Hide/Unhide button).
    - **`ProgramsPanel` (`T81`):** `Programlarım` + `Klasik Şablonlar` with flush expandable drawer (NO nested boxed cards — hairline dividers!), exercise add/remove/reorder/set-rep editing, `Üstüne Yaz` (only on custom programs) and `Farklı Kaydet` (custom + classic templates), disabled cloud saves in Shadow Mode with clear note.
    - **`AdminExerciseEditModal` (`T80`):** Dynamically imported via `next/dynamic(() => import('@/features/library/AdminExerciseEditModal'), { ssr: false })` and mounted ONLY when `isAdmin === true && editingExercise !== null`. Allows verified admins to edit card group (`Fitness`/`Fonksiyonel`/`Kardiyo`), equipment, and 10 major primary/secondary muscle groups -> `masterCatalogRepository.publishExerciseOverride`.

- [ ] **Step 1: Write failing React tests for Library Room, Programs Panel & Lazy Admin Editor (Review Focus #5)**

Create `v2-next/tests/features/library-view.test.tsx` (`// @vitest-environment jsdom`):
- Renders 6 cards per page (`T80`) with working pagination (`Sonraki`/`Önceki`), switches cleanly between `Fitness`, `Fonksiyonel`, and `Kardiyo` modes (`T6`), filters by Turkish search (`normSearchText`) and equipment (`mini_band` includes `bw_lateral_shuffle`).
- Hide/unhide toggles (`T36`) move an exercise into `Gizlenenler` and restore it without removing it from SSOT.
- `Programlar` tab expands a classic template (`celik_kodu_day1`) in a flush drawer showing ONLY `Farklı Kaydet` (never `Üstüne Yaz`), while a custom program exposes both `Üstüne Yaz` and `Farklı Kaydet` (and disables cloud save in Shadow Mode).
- Admin pencil icon and `AdminExerciseEditModal` are completely absent for athletes/signed-out users and visible ONLY for `isAdmin === true`.
- Zero phone emojis (`/\p{Extended_Pictographic}/u`) anywhere in rendered DOM.

- [ ] **Step 2: Run test to verify RED**

Run: `cd v2-next && npx vitest run tests/features/library-view.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement Library components and `/library/page.tsx`**

Apply Yalın Koyu strictly (`#0B0A14` / `#181530` / `#121024`, `#8B5CF6` / `#6D28D9`, flat hairline dividers, zero nested boxes, zero phone emojis, portaled accessible modals with focus trap & scroll lock, `min-w-0 truncate` single-line headings, WCAG ≥ 4.5:1 contrast). Note: `/library` should remain browsable (read-only catalog + classic programs) even before login so unauthenticated visitors/E2E can browse the catalog cleanly while personal cloud saves and admin edits stay strictly gated by auth + Shadow Mode!

- [ ] **Step 4: Run tests, build, and typecheck to verify PASS**

Run: `cd v2-next && npx vitest run tests/features/library-view.test.tsx && npm run build && npx tsc --noEmit`
Expected: PASS (confirm `AdminExerciseEditModal` is split into a lazy chunk absent from `library.html`!).

- [ ] **Step 5: Commit**

```bash
git add v2-next/src/features/library v2-next/src/app/library/page.tsx v2-next/tests/features/library-view.test.tsx
git commit -m "feat(v2-phase2): add redesigned Library room, flush Programs drawer, and lazy Admin exercise editor"
```

---

### Task 7: Phase 2 Dual-Viewport E2E Suite & Single-Command Phase 2 Safety Gate

**Files:**
- Modify: `v2-next/package.json` (add `"verify:phase2": "node scripts/verify-phase2-gate.mjs"`)
- Create: `v2-next/tests/e2e/phase2-bridge-and-library.spec.ts`
- Create: `v2-next/scripts/verify-phase2-gate.mjs`

**Interfaces:**
- Consumes: All Phase 0 + Phase 1 + Phase 2 routes, API handlers, scripts, and tests.
- Produces:
  - `verify-phase2-gate.mjs` exit code `0` iff ALL gates pass:
    1. **0 live v1 files modified** across entire root live paths (including entire `api/` directory!).
    2. **`v2-next/public/` `< 6 MiB`**, 0 symlinks, 0 `assets/`, 0 media archives.
    3. **`npm audit --omit=dev --audit-level=high`** = 0 vulnerabilities.
    4. **Catalog sync determinism** (`node scripts/extract-v1-catalog.mjs --check`) & **Golden Snapshot determinism** (`node scripts/capture-golden-snapshots.mjs --check`).
    5. **`npm run build` + `npm run typecheck` + `npm run test`** (all Phase 0 + Phase 1 + Phase 2 suites: 8/8 Bridge Customs + 117/117 Catalog parity + 9/9 Cloud Bridge + Garmin + Library) + **`npm run test:e2e`** (mobile `390x844` + desktop `1280x800`, 0 console/CSP errors, 0 emojis, lazy admin chunk isolation).

- [ ] **Step 1: Write Phase 2 Playwright E2E spec (`phase2-bridge-and-library.spec.ts`)**

Tests on BOTH `mobile-390x844` and `desktop-1280x800` against production build (port `3106`, `reuseExistingServer: false`):
- Live Route Handler smoke checks via Playwright `request`:
  - `GET /api/tredict/ai-status` -> HTTP `200`, `{ ok: true, configured: ... }`
  - `GET /api/tredict/health` without watch headers -> HTTP `401`, `reason: 'missing_token'`
  - `POST /api/tredict/ai-generate` without `Authorization: Bearer` -> HTTP `401`
  - `POST /api/tredict/push-workout` without `Authorization: Bearer` -> HTTP `401`
- Live `/library` UI checks:
  - Loads with HTTP `200`, 6 exercise cards on page 1, zero horizontal overflow, zero phone emojis, zero console/page/CSP errors.
  - Switches `Fitness` -> `Fonksiyonel` -> `Kardiyo` -> `Programlar` cleanly; opens `celik_kodu_day1` flush drawer showing ONLY `Farklı Kaydet` (never `Üstüne Yaz`).
  - Filters via search (`bench`), opens `ExerciseDetailModal`, closes via `✕`/`Escape`, and hides/unhides an exercise locally without mutating legacy `celik_*` keys.
  - Verifies unauthenticated `/library` NEVER renders admin edit buttons and NEVER downloads the lazy `AdminExerciseEditModal` chunk!

- [ ] **Step 2: Implement `verify-phase2-gate.mjs` and wire `package.json`**

Ensure `LIVE_V1_PATHS` includes the entire `'api'` directory (closing Phase 1 review note!) alongside `index.html`, `css`, `js`, `sw.js`, `vercel.json`, `CNAME`, `config/firestore.rules`, `package.json`, `manifest.json`, `server.js`, and `assets`.

- [ ] **Step 3: Run the complete Phase 2 safety gate**

Run: `cd v2-next && npm run verify:phase2`
Expected: PASS — exit code `0` across every single gate!

- [ ] **Step 4: Commit**

```bash
git add v2-next/package.json v2-next/tests/e2e/phase2-bridge-and-library.spec.ts v2-next/scripts/verify-phase2-gate.mjs
git commit -m "feat(v2-phase2): add Phase 2 bridge+library E2E suite and Phase 2 safety gate"
```
