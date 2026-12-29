# Çelik Kodu Next.js Güvenli Geçiş — Faz 1 (Giriş, Google ile Giriş, Profil, Yönetici Portalı & Köprü Gümrüğü) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver Phase 1 inside `v2-next/` on an isolated branch (`v2/nextjs-phase1-auth-profile`): 100% v1-parity Bridge Customs (`Zod v4`), real Firebase modular Auth + Firestore (`indexedDBLocalPersistence`, `persistentLocalCache`, Emulator-ready), username/email+password login + registration + forced weak-password upgrade + new admin-approved **Google Sign-In**, redesigned **Profile (Room 6)** with device-only Gemini/Watch keys, lazy-loaded **Admin Portal** adhering strictly to multi-user anti-confusion rules (`SİZ` first, single-target edit, `autoComplete="off"`, semantic collision blocking), and a single-command Phase 1 safety gate—with zero mutations to live v1 root files.

**Architecture:** Clean 4-layer separation inside `v2-next/`:
1. Pure TypeScript domain (`src/domain/customs/`, `src/domain/auth/`) with zero React/Firebase dependencies, verified against Phase 0's `golden-snapshots.v1.json` and v1's exact `ck1:` username codec and password policy.
2. Modular Firebase v11+ & device-local data layer (`src/data/firebase/`, `src/data/local/`) gated centrally by server-aware `write-guard.ts`, `non-destructive-merge.ts`, and `dropUndefinedKeys` (`T24`).
3. Redesigned Yalın Koyu UI (`src/features/auth/`, `src/features/profile/`, `src/features/admin/`) wired into App Router pages (`/login`, `/profile`, and linked 6-tab navigation in `AppShell`), with Admin Portal lazy-loaded via `next/dynamic` strictly for `role === 'admin'`.
4. Full automated TDD + Vitest + Playwright mobile (`390x844`) & desktop (`1280x800`) E2E + `verify-phase1-gate.mjs`.

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS v4, Zod v4 (`^4.6.7`), Firebase Modular Web SDK (`firebase` v11+), Vitest v5, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-29-nextjs-safe-migration-design.md` (User-approved; Phases 0–8 roadmap, choices `1B`, `2A`, `3A`, `4B`).

---

## Global Constraints

- **Zero Live v1 Mutation:** Never edit root `index.html`, `css/`, `js/`, `sw.js`, `api/tredict.mjs`, `vercel.json`, `CNAME`, `config/firestore.rules`, or root `package.json`.
- **Zero Unauthorized Production Deploy:** Never run `git push`, `npm run release`, `vercel --prod`, `firebase deploy`, or DNS changes without explicit user instruction.
- **Zero 173 MB Asset Duplication:** `v2-next/public/` must remain strictly `< 6 MB` with zero symlinks and zero media archives.
- **Strict Security Headers & Zero Wildcard CSP:** No `*`, `https://*`, or `'wasm-unsafe-eval'`; preserve `X-Content-Type-Options: nosniff` and `Referrer-Policy: strict-origin-when-cross-origin`.
- **Strict Secret Isolation & `3A` Device-Only Keys:** Personal Gemini API keys and Tredict/Intervals.icu watch tokens stay strictly in device-local `v2:` storage (non-destructively inherited from v1 via `legacy-storage.ts` on login); never written to Firestore. `password`, `passwordHash`, `salt`, `sealedTredict`, `sealedIntervals`, `sealedGateway`, `sealedAiKey`, and API/watch tokens are stripped from every cloud payload, while legitimate `user_profiles` metadata (`passwordStrengthLevel`, `passwordUpdatedAt`, `mustChangePassword`) is preserved.
- **Zero `undefined` Cloud Writes (`T24`) & Non-Destructive Merge:** Every Firestore write strips `undefined` recursively and uses `merge: true` (preserving v1 `__watchVault` and deferred Phase 8 fields like `mobilityTests`, `app_system/email_config`, `exercise_bug_reports`, `system_telemetry`).
- **Firestore Rules Compatibility (`config/firestore.rules`):** New self-registered users (email/password AND Google Sign-In `4B`) MUST write `user_roles/{authUid}` (`role: 'athlete'`, `appUid: 'usr_' + authUid`), `user_profiles/{authUid}` (`id: 'usr_' + authUid`, `authUid`, `role: 'athlete'`, `status: 'pending'`), and `usernames/{uname}` (`uname` matching `^[a-z0-9._-]{2,40}$` != `'admin'`, `authEmail` encoded with v1 `ck1:` codec).
- **Per-UID Cloud Write Allowlist:** Every Firestore write passes through `assertCloudWriteAllowed`; non-allowlisted UIDs run in fail-closed Read-Only Shadow Mode with visible top banner and disabled write CTAs.
- **Multi-User List Anti-Confusion Standard (Rule 17):** In Admin Portal, signed-in admin is always 1st with a clear `SİZ` badge; identical deterministic user sort order across all admin tabs; single-target inline edit form (only 1 row open at a time, target full name in form title, `autoComplete="off"` on all other-user identity/email inputs); semantic cross-user email/username collision check blocks cross-registration.
- **Visual Language Standard (Yalın Koyu):** `#0B0A14` canvas, `#181530` card, `#121024` inset, `rgba(167,139,250,0.18)` border, single `#8B5CF6` accent, zero phone emojis (thin monochrome stroke SVGs only), hollow gray `14–15px` `i` icons with `✕`-closable accessible modals, flat hairline dividers (no nested boxed cards), WCAG ≥ 4.5:1 contrast.
- **Phase 1 Deferred Items (`1B`):** EmailJS auto-mail (`app_system/email_config`), Guest Demo mode, JSON export/import, Mobility Tests, Bug Reports, and System Telemetry UI remain deferred to Phase 8 (their Firestore fields are never deleted or overwritten).

---

## Review Focus

1. **Existing v1 athlete logging in with a Turkish/mixed-case username whose `usernames/{uname}.authEmail` is `ck1:`-masked** → Must normalize `İ/I/ı/ç/ğ/ö/ş/ü`, decode `ck1:` accurately to lowercase email, and authenticate identically to v1. *(Pinned in Task 2 & Task 3)*
2. **First-time Google Sign-In athlete vs. returning pending/rejected/approved Google athlete vs. email collision with an existing password account** → New Google user must create `firestore.rules`-compliant `user_roles` (`athlete`), `user_profiles` (`status: 'pending'`, `id: 'usr_' + authUid`), and unique `usernames/{uname}` and land on the Pending Approval gate (never entering the app unapproved); rejected user may re-apply (`rejected -> pending`); email collision shows a clear safe link instruction without overwriting existing profiles. *(Pinned in Task 2 & Task 3)*
3. **Admin editing another athlete's email in Admin Portal while browser autofill or human slip inserts the admin's own or another user's email/username** → Only one row's edit box can open at once, inputs carry `autoComplete="off"` + non-standard names, form header explicitly names the target athlete, and `validateAdminIdentityUpdate` blocks duplicate or cross-user semantic collisions (`email` matching another user's email or username). *(Pinned in Task 2 & Task 6)*
4. **Switching accounts or logging out after entering device keys or profile edits (`T70`)** → `AuthContext` must wipe all in-memory user/admin/profile state immediately on UID change or logout so zero state leaks to the next user, while never deleting v1 `celik_*` keys on disk. *(Pinned in Task 4)*
5. **Cloud write attempted by a non-allowlisted real athlete or with an `undefined` field (`T24`)** → `assertCloudWriteAllowed` blocks the write before any Firestore call (even if `NEXT_PUBLIC_WRITE_GUARD_MODE=open` was set client-side while server `WRITE_GUARD_MODE=allowlist`), and `dropUndefinedKeys` guarantees zero `undefined` values ever reach Firestore. *(Pinned in Task 1 & Task 3)*

---

## File Structure

All new/modified files live strictly inside `v2-next/`:

- `v2-next/src/domain/customs/drop-undefined.ts` — Pure recursive `dropUndefinedKeys` (`T24`) preserving Dates/Timestamps/non-plain sentinels without mutating inputs.
- `v2-next/src/domain/customs/bridge-customs.ts` — Zod v4 schemas + v1-parity sanitizers (`sanitizeWorkoutLogExercise`, `sanitizeWorkoutLogEntry`, `sanitizeWorkoutLogsList`, `sanitizeActiveSession`, `sanitizeScaleEntry`, `sanitizeScaleLogsList`, `sanitizeMeasurementEntry`, `sanitizeMeasurementLogsList`, `sanitizeCloudExportBundle`, stats tracker).
- `v2-next/src/domain/auth/username-codec.ts` — v1-compatible `normalizeAuthString`, `toUsernameDocId`, `encodeUsernameAuthEmail`, `decodeUsernameAuthEmail` (`ck1:` XOR/base64url codec).
- `v2-next/src/domain/auth/password-policy.ts` — v1-compatible `evaluatePasswordSecurity` (8+ chars, letter+number, common weak password / repeat / 4-char sequential / personal-info checks, strength tier).
- `v2-next/src/domain/auth/user-list-rules.ts` — Rule 17 `sortUsersWithSelfFirst`, `validateAdminIdentityUpdate` (format, uniqueness, semantic cross-user username/email collision detection).
- `v2-next/src/domain/auth/google-onboarding.ts` — Pure state machine `resolveGoogleSignInOutcome`, `deriveUniqueUsernameCandidate`, `buildNewAthleteFirestoreDocs` (`firestore.rules`-verified payloads).
- `v2-next/src/lib/write-guard.ts` — Add server-only `WRITE_GUARD_MODE` precedence over `NEXT_PUBLIC_WRITE_GUARD_MODE` (closes Phase 0 review note).
- `v2-next/src/data/firebase/config.ts` — Public Firebase web config reader (env-driven with `fitness-4f427` fallback, emulator flags).
- `v2-next/src/data/firebase/client.ts` — Singleton modular Firebase App, Auth (`indexedDBLocalPersistence`), Firestore (`persistentLocalCache` + `ignoreUndefinedProperties: true`), optional Emulator connector.
- `v2-next/src/data/firebase/auth-repository.ts` — Login (username/email+password), registration (`pending`), Google Sign-In (`GoogleAuthProvider`), password reset, password upgrade, 10-min cached `user_roles/{authUid}` read (`T62`), safe `user_profiles/{authUid}` update.
- `v2-next/src/data/firebase/admin-repository.ts` — Admin-gated athlete listing (60s/10m throttle `T62`), approve/reject (`status`, `approvedAt`), identity update (`user_profiles` + `usernames`), role update (`user_roles` + `user_profiles`), delete guard (blocks self-delete and `usr_admin` delete).
- `v2-next/src/data/local/device-keys.ts` — Device-only `v2:` storage for personal Gemini API key and Tredict/Intervals.icu watch tokens (`3A`), invoking `migrateLegacyKeysNonDestructively` on first login per UID.
- `v2-next/src/features/auth/AuthContext.tsx` — React session provider (`loading | signed_out | pending_approval | rejected | needs_password_upgrade | authenticated`), live `isShadowMode` from `isReadOnlyShadowForUid(user.appUid)`, and full cross-user state reset (`T70`) with zero production auth backdoors.
- `v2-next/src/features/auth/LoginView.tsx` — Redesigned Yalın Koyu login, registration, forgot-password, Google Sign-In button, forced password upgrade form, and pending/rejected gate cards.
- `v2-next/src/features/profile/ProfileView.tsx` — Room 6 redesigned UI: athlete summary, collapsible profile editor, password update drawer, device-only Gemini & Watch key sections (with hollow `i` InfoModals), shadow-mode write lock, logout button, and Admin Portal entry button (visible strictly when `role === 'admin'`).
- `v2-next/src/features/admin/AdminPortalModal.tsx` — Lazy-loaded (`next/dynamic`) Admin Portal modal with `Durumlar` and `Hesaplar` tabs sharing `sortUsersWithSelfFirst`, `SİZ` 1st-row badge, pending approvals banner, single-target inline edit panel (`autoComplete="off"`, target full name in title, semantic collision blocking), and role/status actions.
- `v2-next/src/app/login/page.tsx`, `v2-next/src/app/profile/page.tsx`, `v2-next/src/app/workout/page.tsx`, `v2-next/src/app/library/page.tsx`, `v2-next/src/app/history/page.tsx`, `v2-next/src/app/analytics/page.tsx` — App Router routes wired to `AppShell` real `<Link>` navigation and `AuthGate`.
- `v2-next/scripts/verify-phase1-gate.mjs` — Single-command Phase 1 exit gate (extends Phase 0 gate + `npm audit --omit=dev` 0 vulns + Bridge Customs 8/8 parity + all Phase 1 Vitest & Playwright E2E).

---

### Task 1: Bridge Customs Domain Module (`Zod v4` + `dropUndefinedKeys`) & 8/8 v1 Golden Parity

**Files:**
- Create: `v2-next/src/domain/customs/drop-undefined.ts`
- Create: `v2-next/src/domain/customs/bridge-customs.ts`
- Create: `v2-next/tests/domain/customs/drop-undefined.test.ts`
- Create: `v2-next/tests/parity/bridge-customs-parity.test.ts`

**Interfaces:**
- Consumes: `stripForbiddenCloudSecrets` from `@/lib/non-destructive-merge`, `v2-next/tests/fixtures/golden-snapshots.v1.json` (`bridgeCustomsCases`).
- Produces:
  - `dropUndefinedKeys<T>(value: T): T`
  - `createBridgeCustoms(options?: { now?: () => number; resolveExercise?: (ex: Record<string, unknown>) => Record<string, unknown> | null; getMetricMode?: (ex: Record<string, unknown>) => 'reps' | 'time_sec' | 'cardio_min'; isBodyweight?: (ex: Record<string, unknown>) => boolean })` returning:
    - `sanitizeWorkoutLogExercise`, `sanitizeWorkoutLogEntry`, `sanitizeWorkoutLogsList`, `sanitizeActiveSession`, `sanitizeScaleEntry`, `sanitizeScaleLogsList`, `sanitizeMeasurementEntry`, `sanitizeMeasurementLogsList`, `sanitizeCloudExportBundle`, `getStats`, `resetStats`.
  - Zod v4 schemas (`ScaleEntrySchema`, `MeasurementEntrySchema`, `ActiveSessionSchema`, `WorkoutLogEntrySchema`).

- [ ] **Step 1: Write failing unit & Golden Parity tests (including Review Focus #5 `dropUndefinedKeys`)**

Create `v2-next/tests/domain/customs/drop-undefined.test.ts`: asserts nested `undefined` object keys are removed recursively without mutating inputs, `null`/`0`/`false`/`""` are preserved, array elements strip `undefined` inside objects, and circular references / class instances (`Date`) do not throw.

Create `v2-next/tests/parity/bridge-customs-parity.test.ts`: loads `v2-next/tests/fixtures/golden-snapshots.v1.json` (`bridgeCustomsCases`, all 8 v1 cases), builds `createBridgeCustoms({ now: () => fixtureNow, ... })`, runs every single one of the 8 golden cases (dirty workout log with cardio weight inflation, empty workout rejected, invalid date rejected, scale `< 25` / `> 300` rejected, valid scale repaired, measurement bounds `10..250`, active session empty vs valid, cloud export bundle secret stripping), and asserts **exact deep equality** on sanitized/rejected results and stripped secret keys!

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd v2-next && npx vitest run tests/domain/customs/drop-undefined.test.ts tests/parity/bridge-customs-parity.test.ts`
Expected: FAIL — modules not found.

- [ ] **Step 3: Implement `drop-undefined.ts` and `bridge-customs.ts`**

- `drop-undefined.ts`: pure recursive copy stripping `value === undefined` keys on plain objects (max depth 20, ancestor cycle protection, keeps `Date` and non-plain instances opaque).
- `bridge-customs.ts`: mirrors `js/chiefs/bridge-customs.js` exact validation/repair rules (scale `25..300 kg`, measurements `10..250 cm` across `waist/chest/shoulder/arms/thigh/hips/neck`, `toIsoDateFallback`, cardio `0 kg` weight/volume repair, empty workout/session rejection, secret stripping via `stripForbiddenCloudSecrets`) backed by Zod v4 structural guards.

- [ ] **Step 4: Run tests and typecheck to verify PASS**

Run: `cd v2-next && npx vitest run tests/domain/customs/drop-undefined.test.ts tests/parity/bridge-customs-parity.test.ts && npx tsc --noEmit`
Expected: PASS (all tests including 8/8 v1 Golden Parity cases pass, 0 TS errors).

- [ ] **Step 5: Commit**

```bash
git add v2-next/src/domain/customs v2-next/tests/domain/customs v2-next/tests/parity/bridge-customs-parity.test.ts
git commit -m "feat(v2-phase1): port Bridge Customs with Zod v4, dropUndefinedKeys, and 8/8 golden parity"
```

---

### Task 2: Auth, Password Policy, Rule 17 User-List & Google Onboarding Domain Engine

**Files:**
- Create: `v2-next/src/domain/auth/username-codec.ts`
- Create: `v2-next/src/domain/auth/password-policy.ts`
- Create: `v2-next/src/domain/auth/user-list-rules.ts`
- Create: `v2-next/src/domain/auth/google-onboarding.ts`
- Create: `v2-next/tests/domain/auth/username-codec.test.ts`
- Create: `v2-next/tests/domain/auth/password-policy.test.ts`
- Create: `v2-next/tests/domain/auth/user-list-rules.test.ts`
- Create: `v2-next/tests/domain/auth/google-onboarding.test.ts`

**Interfaces:**
- Consumes: Pure TypeScript (no Firebase/React imports).
- Produces:
  - `normalizeAuthString(raw: string): string`, `toUsernameDocId(rawUname: string): string`, `isValidUsernameDocId(uname: string): boolean`, `encodeUsernameAuthEmail(email: string): string`, `decodeUsernameAuthEmail(raw: string): string` (100% byte-compatible with v1 `ck1:` mask `[0x5A, 0x3C, 0x71, 0x19, 0x4E, 0x6B, 0x2D, 0x83]`).
  - `evaluatePasswordSecurity(password: string, context?: { username?: string; name?: string; email?: string }): { isValid: boolean; reason: string; strengthLevel: 'weak' | 'medium' | 'strong' }`
  - `export interface AdminUserRecord { id: string; authUid?: string; username: string; name: string; email?: string | null; role: 'athlete' | 'admin'; status: 'pending' | 'approved' | 'rejected'; level?: string; gender?: string; avatar?: string; createdAt?: number | string | null; approvedAt?: number | string | null; }`
  - `sortUsersWithSelfFirst<T extends AdminUserRecord>(users: readonly T[], selfUserId: string): T[]` (self always index 0, then `pending`, then `approved`, then `rejected`, tie-broken deterministically by normalized Turkish `name` then `username` then `id`).
  - `validateAdminIdentityUpdate(targetUserId: string, draft: { username: string; name: string; email: string }, allUsers: readonly AdminUserRecord[]): { valid: boolean; error?: string; normalized: { username: string; name: string; email: string } }` (blocks invalid format, duplicate username, duplicate email, AND semantic cross-user collision where email local-part matches another user's username or normalized full name!).
  - `resolveGoogleSignInOutcome(params: { authUid: string; email: string; displayName?: string | null; existingProfile: Record<string, unknown> | null; existingRoleDoc: Record<string, unknown> | null; emailBelongsToOtherProfile?: boolean }): GoogleSignInOutcome`
  - `deriveUniqueUsernameCandidate(email: string, displayName: string | null | undefined, takenUsernames: ReadonlySet<string>): string`
  - `buildNewAthleteFirestoreDocs(params: { authUid: string; email: string; name: string; username: string; level?: string; gender?: string; avatar?: string; nowIso: string }): { roleDoc: Record<string, unknown>; profileDoc: Record<string, unknown>; usernameDoc: Record<string, unknown>; appUid: string }`

- [ ] **Step 1: Write failing domain tests (covering Review Focus #1, #2, #3)**

- `username-codec.test.ts`: verifies exact v1 `ck1:` round-trip and known vector encoded with v1 mask, Turkish normalization (`İ/I/ı/ç/ğ/ö/ş/ü`), and rejection of `'admin'` / invalid lengths.
- `password-policy.test.ts`: verifies `< 8` chars, missing digit/letter, common weak passwords (`12345678`, `password1`), repeated char runs (`aaaaa123`), 4-char sequences (`abcd1234`, `1234abcd`), personal info substring (username/email local-part), and valid strong passwords.
- `user-list-rules.test.ts`: verifies signed-in user is ALWAYS index 0 regardless of input order/name, identical output across repeated calls, duplicate email/username rejection, and semantic cross-user collision (e.g. assigning `ahmet@gmail.com` to `mehmet` when another user has username `ahmet` is blocked with clear Turkish warning!).
- `google-onboarding.test.ts`: verifies all 5 Google Sign-In paths (`approved`, `pending`, `rejected` with re-apply, `email_collision` with safe password-link guidance, and `new_pending_registration` producing `id: 'usr_' + cleanUid`, `role: 'athlete'`, `status: 'pending'`, valid `uname` != `'admin'`, `ck1:` encoded `authEmail`, zero secret keys, `weights: {}`).

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd v2-next && npx vitest run tests/domain/auth`
Expected: FAIL — modules not found.

- [ ] **Step 3: Implement the 4 auth domain modules**

Write clean, zero-dependency strict TypeScript modules matching exact signatures above.

- [ ] **Step 4: Run tests and typecheck to verify PASS**

Run: `cd v2-next && npx vitest run tests/domain/auth && npx tsc --noEmit`
Expected: PASS (all auth domain suites pass, 0 TS errors).

- [ ] **Step 5: Commit**

```bash
git add v2-next/src/domain/auth v2-next/tests/domain/auth
git commit -m "feat(v2-phase1): add v1-compatible auth codec, password policy, Rule 17 user rules, and Google onboarding"
```

---

### Task 3: Modular Firebase Client, Server-Override Write Guard & Auth/Admin Repositories

**Files:**
- Modify: `v2-next/package.json` & `v2-next/package-lock.json` (install `firebase` modular SDK; verify `npm audit --omit=dev` = 0 vulnerabilities)
- Modify: `v2-next/src/lib/write-guard.ts` & `v2-next/tests/lib/write-guard.test.ts` (server-only `WRITE_GUARD_MODE` precedence over `NEXT_PUBLIC_WRITE_GUARD_MODE`)
- Create: `v2-next/src/data/firebase/config.ts`
- Create: `v2-next/src/data/firebase/client.ts`
- Create: `v2-next/src/data/firebase/auth-repository.ts`
- Create: `v2-next/src/data/firebase/admin-repository.ts`
- Create: `v2-next/tests/data/auth-repository.test.ts`
- Create: `v2-next/tests/data/admin-repository.test.ts`

**Interfaces:**
- Consumes: `assertCloudWriteAllowed`, `canUidWriteToCloud` (`@/lib/write-guard`), `stripForbiddenCloudSecrets` (`@/lib/non-destructive-merge`), `dropUndefinedKeys` (`@/domain/customs/drop-undefined`), `@/domain/auth/*`.
- Produces:
  - `getFirebaseServices(): { app, auth, db } | null` (uses `indexedDBLocalPersistence` + `persistentLocalCache` + `ignoreUndefinedProperties: true`, connects to local Auth/Firestore emulator when `NEXT_PUBLIC_USE_FIREBASE_EMULATOR === 'true'`).
  - `createAuthRepository(deps)` / default `authRepository`:
    - `resolveIdentifierToEmail(rawInput: string): Promise<string>`
    - `signInWithCredentials(rawInput: string, password: string): Promise<AuthResolutionResult>`
    - `signInWithGoogle(): Promise<AuthResolutionResult>`
    - `registerAthleteApplication(input): Promise<{ ok: boolean; status?: 'pending'; error?: string }>`
    - `requestPasswordReset(rawInput: string): Promise<{ ok: boolean; error?: string }>`
    - `upgradeCurrentPassword(newPassword: string, context): Promise<{ ok: boolean; error?: string }>`
    - `getUserRoleCached(authUid: string): Promise<{ role: 'athlete' | 'admin'; appUid: string | null } | null>` (10-min TTL cache `T62`)
    - `updateOwnProfile(authUid: string, appUid: string, patch): Promise<{ ok: boolean; error?: string }>` (gated by `assertCloudWriteAllowed` + `stripForbiddenCloudSecrets` + `dropUndefinedKeys` + `merge: true`)
    - `signOutCurrentUser(): Promise<void>`
  - `createAdminRepository(deps)` / default `adminRepository`:
    - `listAllUsersForAdmin(adminAppUid: string, options?: { force?: boolean }): Promise<AdminUserRecord[]>` (60s/10m throttle `T62`)
    - `setUserApprovalStatus(adminAppUid: string, targetAuthUid: string, status: 'approved' | 'rejected'): Promise<void>`
    - `updateAthleteIdentity(adminAppUid: string, targetUser: AdminUserRecord, draft, allUsers): Promise<void>` (runs `validateAdminIdentityUpdate` + updates `user_profiles` and `usernames` cleanly)
    - `setUserRole(adminAppUid: string, targetAuthUid: string, role: 'athlete' | 'admin'): Promise<void>` (blocks demoting self or `usr_admin`)

- [ ] **Step 1: Install modular `firebase` SDK inside `v2-next/` and audit**

Run: `cd v2-next && npm install firebase && npm audit --omit=dev`
Expected: `firebase` installed strictly inside `v2-next/`, `npm audit --omit=dev` reports `found 0 vulnerabilities`.

- [ ] **Step 2: Write failing tests for server-only `WRITE_GUARD_MODE` override (Review Focus #5) and Auth/Admin repositories**

- Update `v2-next/tests/lib/write-guard.test.ts`: assert that when `process.env.WRITE_GUARD_MODE = 'allowlist'` and `process.env.NEXT_PUBLIC_WRITE_GUARD_MODE = 'open'`, `canUidWriteToCloud` STILL enforces allowlist (server env wins!).
- Create `v2-next/tests/data/auth-repository.test.ts`: tests `ck1:` username resolution, pending/rejected account blocking (`isApproved` guard), Google Sign-In creating `firestore.rules`-valid `pending` docs, 10-min `user_roles` cache hit, non-allowlisted UID write rejection before Firestore call, and zero `undefined` / zero secret keys in profile updates.
- Create `v2-next/tests/data/admin-repository.test.ts`: tests non-admin rejection, allowlist write guard enforcement, approve/reject updates (`status`, `approvedAt`), semantic collision blocking on `updateAthleteIdentity`, self-demotion/self-delete guard, and 60s throttle cache.

- [ ] **Step 3: Run tests to verify they fail**

Run: `cd v2-next && npx vitest run tests/lib/write-guard.test.ts tests/data/auth-repository.test.ts tests/data/admin-repository.test.ts`
Expected: FAIL.

- [ ] **Step 4: Implement server-override in `write-guard.ts` and the Firebase data layer (`config.ts`, `client.ts`, `auth-repository.ts`, `admin-repository.ts`)**

Wire injectable dependency factories (`createAuthRepository(deps)`, `createAdminRepository(deps)`) so every behavior is unit-tested deterministically without mocking module internals, and export default instances bound to `getFirebaseServices()`.

- [ ] **Step 5: Run tests and typecheck to verify PASS**

Run: `cd v2-next && npx vitest run tests/lib/write-guard.test.ts tests/data/auth-repository.test.ts tests/data/admin-repository.test.ts && npx tsc --noEmit`
Expected: PASS (0 TS errors).

- [ ] **Step 6: Commit**

```bash
git add v2-next/package.json v2-next/package-lock.json v2-next/src/lib/write-guard.ts v2-next/tests/lib/write-guard.test.ts v2-next/src/data v2-next/tests/data
git commit -m "feat(v2-phase1): add modular Firebase client, server write-guard override, and Auth/Admin repositories"
```

---

### Task 4: Device-Only Local Keys Store (`3A`) & Session Provider with Cross-User Reset (`T70`)

**Files:**
- Create: `v2-next/src/data/local/device-keys.ts`
- Create: `v2-next/src/features/auth/AuthContext.tsx`
- Create: `v2-next/tests/data/device-keys.test.ts`
- Create: `v2-next/tests/features/auth-context.test.tsx`

**Interfaces:**
- Consumes: `migrateLegacyKeysNonDestructively` (`@/lib/legacy-storage`), `isReadOnlyShadowForUid` (`@/lib/write-guard`), `authRepository` (`@/data/firebase/auth-repository`).
- Produces:
  - `readDeviceKeys(uid: string, storage?): { geminiApiKey: string; tredictToken: string; intervalsToken: string; hasLegacyWatchVault: boolean }`
  - `saveDeviceKeys(uid: string, keys: Partial<{ geminiApiKey: string; tredictToken: string; intervalsToken: string }>, storage?): void` (writes strictly to `v2:` keys, never deletes v1 `celik_*` keys, never touches Firestore)
  - `clearDeviceKeys(uid: string, storage?): void` (clears only `v2:` keys, never deletes v1 `celik_*` keys)
  - `AuthProvider` & `useAuth()`: exposes `{ status, user, isAdmin, isShadowMode, deviceKeys, signIn, signInWithGoogle, register, requestPasswordReset, upgradePassword, updateProfile, saveLocalDeviceKeys, clearLocalDeviceKeys, signOut, refreshSession }`.

- [ ] **Step 1: Write failing tests (covering Review Focus #4 — cross-user state wipe `T70` and `3A` device-only keys)**

- `tests/data/device-keys.test.ts`: verifies non-destructive inheritance from v1 UID-scoped keys on first read, saving/clearing strictly within `v2:` namespace without mutating or deleting original `celik_*` keys, and strict UID isolation between two users on the same browser.
- `tests/features/auth-context.test.tsx` (`// @vitest-environment jsdom`): verifies `AuthProvider` switches from User A to signed-out / User B and immediately wipes User A's profile, `isAdmin`, and `deviceKeys` from React state (`T70`), accurately computes `isShadowMode` per UID (`isReadOnlyShadowForUid`), and routes `pending_approval` / `rejected` / `needs_password_upgrade` states cleanly.

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd v2-next && npx vitest run tests/data/device-keys.test.ts tests/features/auth-context.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `device-keys.ts` and `AuthContext.tsx`**

Ensure zero secrets leak into logs or cloud calls, and handle SSR safely (`typeof window !== 'undefined'`).

- [ ] **Step 4: Run tests and typecheck to verify PASS**

Run: `cd v2-next && npx vitest run tests/data/device-keys.test.ts tests/features/auth-context.test.tsx && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add v2-next/src/data/local v2-next/src/features/auth/AuthContext.tsx v2-next/tests/data/device-keys.test.ts v2-next/tests/features/auth-context.test.tsx
git commit -m "feat(v2-phase1): add device-only key store and AuthProvider with T70 cross-user reset"
```

---

### Task 5: Redesigned Login / Registration / Google Sign-In / Approval Gate & Wired 6-Tab Navigation

**Files:**
- Create: `v2-next/src/features/auth/LoginView.tsx`
- Create: `v2-next/src/features/auth/AuthGate.tsx`
- Create: `v2-next/src/app/login/page.tsx`
- Create: `v2-next/src/app/workout/page.tsx`
- Create: `v2-next/src/app/library/page.tsx`
- Create: `v2-next/src/app/history/page.tsx`
- Create: `v2-next/src/app/analytics/page.tsx`
- Modify: `v2-next/src/app/layout.tsx` (wrap children with `AuthProvider`)
- Modify: `v2-next/src/components/shell/AppShell.tsx` (wire bottom 6 tabs to real `<Link>` routes, bind `isShadowMode` from `useAuth()`, show compact admin badge or profile link without parenthetical suffixes/emojis)
- Modify: `v2-next/src/app/page.tsx` (Phase 1 generator shell inside `AppShell` + live shadow status)
- Create: `v2-next/tests/features/login-view.test.tsx`

**Interfaces:**
- Consumes: `useAuth` (`@/features/auth/AuthContext`), `AppShell`, `InfoModal`, `ShadowModeBanner`.
- Produces:
  - `/login` route with Giriş Yap, Kayıt Ol, Şifremi Unuttum, **Google ile Giriş Yap** (`4B`), Zorunlu Şifre Yükseltme, Onay Bekleniyor, and Başvuru Reddedildi screens.
  - Interactive 6-tab bottom bar routing cleanly across `/`, `/workout`, `/library`, `/history`, `/analytics`, `/profile`.

- [ ] **Step 1: Write failing UI tests for `LoginView`**

Create `v2-next/tests/features/login-view.test.tsx` (`// @vitest-environment jsdom`): verifies Giriş / Kayıt tab switching, Google ile Giriş button triggers `signInWithGoogle`, weak password validation feedback on registration before submit, `pending_approval` gate blocks app entry with Turkish notice, `needs_password_upgrade` renders mandatory upgrade form, and zero phone emojis appear anywhere in rendered text.

- [ ] **Step 2: Run test to verify it fails**

Run: `cd v2-next && npx vitest run tests/features/login-view.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `LoginView.tsx`, `AuthGate.tsx`, routes, and live `<Link>` navigation in `AppShell.tsx`**

Follow Yalın Koyu Visual Language strictly (`#0B0A14`, `#181530`, `#121024`, `#8B5CF6`, hairline borders, single-line nowrap headings, WCAG ≥ 4.5:1 contrast, zero phone emojis, accessible labels). Keep Phase 0 `/` shell test-compatible (unauthenticated visitors on `/` can either navigate to `/login` or view the safe read-only shell until auth is configured, with clear `Giriş Yap` CTA in header/profile!).

- [ ] **Step 4: Run tests, build, and typecheck**

Run: `cd v2-next && npx vitest run tests/features/login-view.test.tsx && npm run build && npx tsc --noEmit`
Expected: PASS (0 errors).

- [ ] **Step 5: Commit**

```bash
git add v2-next/src/features/auth v2-next/src/app v2-next/src/components/shell/AppShell.tsx v2-next/tests/features/login-view.test.tsx
git commit -m "feat(v2-phase1): add redesigned login, Google Sign-In, approval gates, and 6-tab routing"
```

---

### Task 6: Redesigned Profile Room (Room 6) & Lazy-Loaded Admin Portal (Rule 17 Compliant)

**Files:**
- Create: `v2-next/src/features/profile/ProfileView.tsx`
- Create: `v2-next/src/features/admin/AdminPortalModal.tsx`
- Create: `v2-next/src/app/profile/page.tsx`
- Create: `v2-next/tests/features/profile-view.test.tsx`
- Create: `v2-next/tests/features/admin-portal.test.tsx`

**Interfaces:**
- Consumes: `useAuth`, `adminRepository`, `sortUsersWithSelfFirst`, `validateAdminIdentityUpdate`, `InfoModal`, `RoomErrorBoundary`.
- Produces:
  - `/profile` route rendering `ProfileView` inside `AppShell(activeTab="profile")` + `RoomErrorBoundary(roomName="Profil")`.
  - Lazy-loaded `AdminPortalModal` (`next/dynamic(() => import('@/features/admin/AdminPortalModal'), { ssr: false })`) mounted ONLY when `isAdmin === true` and user opens Admin Portal.

- [ ] **Step 1: Write failing tests for Profile Room & Rule 17 Admin Portal (covering Review Focus #3)**

- `tests/features/profile-view.test.tsx` (`// @vitest-environment jsdom`): verifies athlete profile display, collapsible profile editor, device-only Gemini & Watch key save/clear (never calling Firestore), shadow-mode disables cloud profile writes with clear indicator, Admin Portal button is hidden for `role === 'athlete'` and shown for `role === 'admin'`, and zero phone emojis exist.
- `tests/features/admin-portal.test.tsx` (`// @vitest-environment jsdom`): verifies:
  1. Signed-in admin ALWAYS renders at index 0 with exact `SİZ` badge on BOTH `Durumlar` and `Hesaplar` tabs (identical user order!).
  2. All inline edit boxes are closed by default; clicking `Düzenle` on User B opens ONLY User B's edit form with User B's full name in the form heading; clicking `Düzenle` on User C closes User B's form (single-target editing!).
  3. Other users' email/username inputs carry `autoComplete="off"`.
  4. Submitting an email matching another user's email or username is blocked with a clear Turkish error and does NOT call `updateAthleteIdentity`.
  5. Pending user (including Google Sign-In applicant) can be Approved or Rejected cleanly; admin cannot delete or demote self.

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd v2-next && npx vitest run tests/features/profile-view.test.tsx tests/features/admin-portal.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `ProfileView.tsx`, `AdminPortalModal.tsx`, and `v2-next/src/app/profile/page.tsx`**

Apply Yalın Koyu Visual Language (flat hairline rows, no nested boxed cards, hollow `i` info modals for Gemini & Watch key privacy explanation, portal-rendered `AdminPortalModal` with focus trap & scroll lock, zero phone emojis, WCAG ≥ 4.5:1 contrast).

- [ ] **Step 4: Run tests, build, and typecheck**

Run: `cd v2-next && npx vitest run tests/features/profile-view.test.tsx tests/features/admin-portal.test.tsx && npm run build && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add v2-next/src/features/profile v2-next/src/features/admin v2-next/src/app/profile v2-next/tests/features/profile-view.test.tsx v2-next/tests/features/admin-portal.test.tsx
git commit -m "feat(v2-phase1): add redesigned Profile room and lazy Rule-17 Admin Portal"
```

---

### Task 7: Phase 1 Mobile/Desktop E2E Suite & Single-Command Phase 1 Safety Gate

**Files:**
- Modify: `v2-next/playwright.config.ts` (add desktop `1280x800` project alongside mobile `390x844` — closes Phase 0 review note)
- Modify: `v2-next/package.json` (add `"verify:phase1": "node scripts/verify-phase1-gate.mjs"`)
- Create: `v2-next/tests/e2e/phase1-auth-profile-admin.spec.ts`
- Create: `v2-next/scripts/verify-phase1-gate.mjs`

**Interfaces:**
- Consumes: All Phase 0 + Phase 1 routes, scripts, and tests.
- Produces:
  - `verify-phase1-gate.mjs` exit code `0` iff:
    1. 0 live v1 files modified across branch + working tree.
    2. `v2-next/public/` `< 6 MiB`, 0 symlinks, 0 `assets/`, 0 media archives.
    3. `npm audit --omit=dev` = 0 high/critical vulnerabilities.
    4. Golden snapshot determinism (`--check`) passes.
    5. `npm run build` + `npm run typecheck` + `npm run test` (including 8/8 Bridge Customs parity + auth/profile/admin suites) + `npm run test:e2e` (mobile `390x844` + desktop `1280x800`, 0 console/page/CSP errors, 0 phone emojis) ALL pass!

- [ ] **Step 1: Write failing Phase 1 E2E spec (`phase1-auth-profile-admin.spec.ts`)**

Tests on both mobile (`390x844`) and desktop (`1280x800`) against the real production Next.js server (zero auth backdoors):
- Navigating via bottom 6-tab bar across `/`, `/workout`, `/library`, `/history`, `/analytics`, `/profile`, and `/login` with zero horizontal overflow, zero console/page/CSP errors, and zero phone emojis.
- `/login`: Giriş / Kayıt / Şifremi Unuttum / Google ile Giriş button visibility, weak password error on registration before any network call, WCAG contrast & single-line header.
- `/profile` (unauthenticated state): Shadow-Mode banner active, clean `Giriş Yap` prompt card, hollow `i` privacy modal opens/closes cleanly via `✕`/`Escape`, and zero legacy `celik_*` keys mutated.
- Network/DOM isolation check: unauthenticated visitors never see Admin Portal UI and never load the lazy admin bundle chunk. (Authenticated Profile + Rule 17 Admin Portal + device-key persistence + `T70` cross-user wipe are verified in full React DOM tests in Tasks 4 & 6.)

- [ ] **Step 2: Implement `verify-phase1-gate.mjs` and update `playwright.config.ts` & `package.json`**

Ensure `verify-phase1-gate.mjs` checks all 5 gate conditions cleanly and works both on a feature branch and after local merge into `main` (accepting `PHASE_BASE_COMMIT` env override or auto-detecting `git merge-base origin/main HEAD`).

- [ ] **Step 3: Run the complete Phase 1 safety gate**

Run: `cd v2-next && npm run verify:phase1`
Expected: PASS — all unit, 8/8 Bridge Customs parity, build, typecheck, `npm audit --omit=dev` (0 vulns), root v1 isolation (0 live files), `< 6 MiB` public budget, and mobile + desktop Playwright E2E tests pass with exit code `0`.

- [ ] **Step 4: Commit**

```bash
git add v2-next/playwright.config.ts v2-next/package.json v2-next/tests/e2e/phase1-auth-profile-admin.spec.ts v2-next/scripts/verify-phase1-gate.mjs
git commit -m "feat(v2-phase1): add mobile+desktop Phase 1 E2E suite and Phase 1 safety gate"
```
