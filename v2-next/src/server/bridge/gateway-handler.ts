import { getApps } from 'firebase-admin/app';
import { maskGatewayErrorText } from './error-mask';
import {
  assertBridgeCloudWriteAllowed,
  getFirebaseAdminServices,
  verifyBridgeAuthContext,
  type BridgeAuthResult,
} from './server-auth';
import {
  createDistributedPushLock,
  createFirestoreLockStore,
  createInMemoryLockStore,
  type DistributedLockStore,
  type WithLockOptions,
} from './distributed-lock';
import {
  BridgeHttpError,
  addDaysToIsoDate,
  addTredictStrengthTrainingsToLiveCalendar,
  callIntervalsApi,
  createTredictClient,
  deleteTredictStrengthTrainingsByDates,
  extractCanonicalDate,
  getClientNowParts,
  hydrateRoundsWithPlannedWorkout,
  isSupportedWatchActivity,
  normalizeTredictActivitySummary,
  parsePlannedWorkoutListResponse,
  parseTzOffsetMinutes,
  unwrapMcpJsonEntity,
  type PlanTrainingItem,
} from './tredict-client';
import {
  generateWithGeminiBridge,
  resolveCentralGeminiApiKey,
  type GeminiBridgeEnv,
} from './gemini-bridge';

const MASTER_CATALOG_DOC_URL =
  'https://firestore.googleapis.com/v1/projects/fitness-4f427/databases/(default)/documents/app_system/master_catalog';

const MAX_JSON_BODY_BYTES = 1024 * 1024;

const EXACT_ALLOWED_ORIGINS = new Set([
  'https://fitness.kantarci.io',
  'https://v2.fitness.kantarci.io',
  'https://fitness-4f427.web.app',
  'https://fitness-4f427.firebaseapp.com',
]);

const LOCALHOST_ORIGIN_RE =
  /^(https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?|(capacitor|ionic):\/\/localhost)$/i;
const VERCEL_PROJECT_ORIGIN_RE = /^https:\/\/celik-kodu(-[a-z0-9-]+)?\.vercel\.app$/i;

export interface GatewayDeps {
  verifyAuth?: (request: Request) => Promise<BridgeAuthResult>;
  assertWriteAllowed?: (appUid: string | null | undefined, action: string) => void;
  pushLock?: {
    withLock<T>(lockKey: string, fn: () => Promise<T>, options?: WithLockOptions): Promise<T>;
  };
  fetchFn?: typeof fetch;
  env?: GeminiBridgeEnv;
}

export function isAllowedOrigin(origin: string | null | undefined): boolean {
  if (!origin || typeof origin !== 'string') return false;
  return (
    EXACT_ALLOWED_ORIGINS.has(origin) ||
    LOCALHOST_ORIGIN_RE.test(origin) ||
    VERCEL_PROJECT_ORIGIN_RE.test(origin)
  );
}

function buildCorsHeaders(origin: string | null, extra: Record<string, string> = {}): Headers {
  const headers = new Headers(extra);
  headers.set('Vary', 'Origin');
  headers.set('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  headers.set(
    'Access-Control-Allow-Headers',
    'Authorization, Content-Type, X-Tredict-Token, X-Intervals-Token, X-Client-Tz-Offset, X-Gemini-Key'
  );
  if (origin && isAllowedOrigin(origin)) {
    headers.set('Access-Control-Allow-Origin', origin);
  }
  return headers;
}

function jsonResponse(
  status: number,
  data: unknown,
  origin: string | null,
  extraHeaders: Record<string, string> = {}
): Response {
  const headers = buildCorsHeaders(origin, {
    'Content-Type': 'application/json; charset=utf-8',
    ...extraHeaders,
  });

  let payload = data;
  if (status >= 400 && data && typeof data === 'object' && !Array.isArray(data)) {
    const rec = { ...(data as Record<string, unknown>) };
    if (!rec.gate) rec.gate = 'K2';
    if (!rec.layer) {
      const errText = String(rec.error || '');
      if (/tredict/i.test(errText)) rec.layer = 'tredict-upstream';
      else if (/intervals/i.test(errText)) rec.layer = 'intervals-upstream';
      else if (/gemini|ai anahtarı/i.test(errText)) rec.layer = 'gemini-bridge';
      else rec.layer = 'vercel-gateway';
    }
    if (rec.error) {
      rec.error = maskGatewayErrorText(rec.error);
    }
    payload = rec;
  }

  return new Response(JSON.stringify(payload), { status, headers });
}

async function readJsonBody(
  request: Request,
  maxBytes = MAX_JSON_BODY_BYTES
): Promise<Record<string, unknown>> {
  const contentLengthRaw = request.headers.get('content-length');
  if (contentLengthRaw !== null) {
    const contentLength = Number(contentLengthRaw);
    if (Number.isFinite(contentLength) && contentLength > maxBytes) {
      throw new BridgeHttpError('İstek boyutu sınırı aşıldı (max 1 MB).', 413, 'vercel-gateway');
    }
  }

  if (!request.body) {
    return {};
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    totalBytes += value.byteLength;
    if (totalBytes > maxBytes) {
      await reader.cancel().catch(() => {});
      throw new BridgeHttpError('İstek boyutu sınırı aşıldı (max 1 MB).', 413, 'vercel-gateway');
    }
    chunks.push(value);
  }

  if (totalBytes === 0) return {};
  const str = Buffer.concat(chunks.map((c) => Buffer.from(c))).toString('utf8').trim();
  if (!str) return {};

  try {
    const parsed = JSON.parse(str) as unknown;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    throw new BridgeHttpError('Geçersiz JSON gövdesi.', 400, 'vercel-gateway');
  }
}

function resolveAction(url: URL): string {
  const qAction = url.searchParams.get('action');
  if (qAction) return qAction.replace(/^\/+|\/+$/g, '').toLowerCase();
  const path = url.pathname.replace(/^\/api\/tredict\/?/, '').replace(/^\/+|\/+$/g, '');
  if (!path || path === 'status') return 'health';
  return path.toLowerCase();
}

function parseFirestoreDocValue(val: unknown): unknown {
  if (!val || typeof val !== 'object') return null;
  const v = val as Record<string, unknown>;
  if ('nullValue' in v) return null;
  if ('booleanValue' in v) return Boolean(v.booleanValue);
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('stringValue' in v) return String(v.stringValue);
  if ('timestampValue' in v) return String(v.timestampValue);
  if ('arrayValue' in v) {
    const arr = v.arrayValue as { values?: unknown[] } | undefined;
    return (arr?.values || []).map(parseFirestoreDocValue);
  }
  if ('mapValue' in v) {
    const map = v.mapValue as { fields?: Record<string, unknown> } | undefined;
    const out: Record<string, unknown> = {};
    for (const [k, fieldVal] of Object.entries(map?.fields || {})) {
      out[k] = parseFirestoreDocValue(fieldVal);
    }
    return out;
  }
  return null;
}

async function fetchCentralMasterCatalogFromFirestore(
  fetchFn: typeof fetch
): Promise<Record<string, unknown>> {
  const res = await fetchFn(MASTER_CATALOG_DOC_URL, {
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    throw new BridgeHttpError(
      `Firestore master_catalog HTTP ${res.status}`,
      res.status,
      'vercel-gateway'
    );
  }
  const doc = (await res.json()) as { fields?: Record<string, unknown> } | null;
  const fields = doc?.fields || {};
  const parsed: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fields)) {
    parsed[k] = parseFirestoreDocValue(v);
  }

  return {
    version: Number(parsed.version || 0),
    updatedAt: Number(parsed.updatedAt || 0),
    exerciseCount: Number(parsed.exerciseCount || 0),
    totalCatalogIds: Number(parsed.totalCatalogIds || 0),
    opengymCount: Number(parsed.opengymCount || 0),
    guideCount: Number(parsed.guideCount || 0),
    exercises:
      typeof parsed.exercisesJson === 'string' && parsed.exercisesJson
        ? JSON.parse(parsed.exercisesJson)
        : [],
    exerciseOverrides:
      typeof parsed.exerciseOverridesJson === 'string' && parsed.exerciseOverridesJson
        ? JSON.parse(parsed.exerciseOverridesJson)
        : {},
    opengymCatalog:
      typeof parsed.opengymCatalogJson === 'string' && parsed.opengymCatalogJson
        ? JSON.parse(parsed.opengymCatalogJson)
        : {},
    exerciseGuideMap:
      typeof parsed.exerciseGuideMapJson === 'string' && parsed.exerciseGuideMapJson
        ? JSON.parse(parsed.exerciseGuideMapJson)
        : {},
  };
}

function isFirebaseAdminConfigured(): boolean {
  return Boolean(
    getApps().length > 0 ||
      (process.env.FIREBASE_ADMIN_CLIENT_EMAIL?.trim() &&
        process.env.FIREBASE_ADMIN_PRIVATE_KEY?.trim()) ||
      process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim() ||
      process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATOR === 'true' ||
      process.env.FIREBASE_AUTH_EMULATOR_HOST?.trim() ||
      process.env.FIRESTORE_EMULATOR_HOST?.trim()
  );
}

let defaultPushLock:
  | ReturnType<typeof createDistributedPushLock>
  | null = null;

function getDefaultPushLock() {
  if (defaultPushLock) return defaultPushLock;
  const fallbackStore = createInMemoryLockStore();

  const resolveConfiguredFirestoreStore = async (): Promise<DistributedLockStore> => {
    try {
      const { db } = await getFirebaseAdminServices();
      return createFirestoreLockStore(db);
    } catch {
      throw new BridgeHttpError(
        'Saat gönderim kilidi servisi başlatılamadı.',
        503,
        'push-lock'
      );
    }
  };

  const lazyStore: DistributedLockStore = {
    async tryAcquire(lockKey: string, ownerId: string, ttlMs: number): Promise<boolean> {
      if (!isFirebaseAdminConfigured()) {
        return fallbackStore.tryAcquire(lockKey, ownerId, ttlMs);
      }
      const firestoreStore = await resolveConfiguredFirestoreStore();
      try {
        return await firestoreStore.tryAcquire(lockKey, ownerId, ttlMs);
      } catch (err) {
        if (err instanceof BridgeHttpError) throw err;
        throw new BridgeHttpError(
          'Saat gönderim kilidi geçici olarak kullanılamıyor.',
          503,
          'push-lock'
        );
      }
    },
    async release(lockKey: string, ownerId: string): Promise<void> {
      if (!isFirebaseAdminConfigured()) {
        await fallbackStore.release(lockKey, ownerId);
        return;
      }
      const firestoreStore = await resolveConfiguredFirestoreStore();
      try {
        await firestoreStore.release(lockKey, ownerId);
      } catch (err) {
        if (err instanceof BridgeHttpError) throw err;
        throw new BridgeHttpError(
          'Saat gönderim kilidi serbest bırakılamadı.',
          503,
          'push-lock'
        );
      }
    },
  };

  defaultPushLock = createDistributedPushLock(lazyStore);
  return defaultPushLock;
}

export function createGatewayHandler(deps: GatewayDeps = {}) {
  const verifyAuth = deps.verifyAuth ?? verifyBridgeAuthContext;
  const assertWriteAllowed =
    deps.assertWriteAllowed ??
    ((appUid: string | null | undefined, action: string) =>
      assertBridgeCloudWriteAllowed(appUid, action));

  return async function handleGatewayRequest(request: Request): Promise<Response> {
    const fetchFn = deps.fetchFn ?? globalThis.fetch;
    const env = deps.env ?? process.env;
    const origin = request.headers.get('origin');

    if (origin && !isAllowedOrigin(origin)) {
      return jsonResponse(403, { ok: false, error: 'Origin not allowed' }, origin);
    }

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: buildCorsHeaders(origin),
      });
    }

    const url = new URL(request.url, 'https://v2.fitness.kantarci.io');
    const action = resolveAction(url);

    // 1. GET /api/tredict/master-catalog (public read-only catalog)
    if (request.method === 'GET' && action === 'master-catalog') {
      try {
        const catalog = await fetchCentralMasterCatalogFromFirestore(fetchFn);
        return jsonResponse(200, { ok: true, ...catalog }, origin, {
          'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=86400',
        });
      } catch (err) {
        const status = err instanceof BridgeHttpError ? err.statusCode : 502;
        return jsonResponse(
          status,
          { ok: false, error: err instanceof Error ? err.message : String(err) },
          origin
        );
      }
    }

    // 2. GET /api/tredict/ai-status
    if (request.method === 'GET' && action === 'ai-status') {
      const { apiKey } = await resolveCentralGeminiApiKey(request, env, fetchFn);
      return jsonResponse(200, { ok: true, configured: Boolean(apiKey) }, origin);
    }

    // 3. POST /api/tredict/ai-generate (authenticated + approved/admin)
    if (request.method === 'POST' && action === 'ai-generate') {
      const authResult = await verifyAuth(request);
      if (!authResult.ok) {
        return jsonResponse(
          authResult.status,
          { ok: false, layer: 'auth-gate', error: authResult.error },
          origin
        );
      }

      try {
        const body = await readJsonBody(request);
        const prompt = String(body.prompt || '').trim();
        const systemInstruction = String(body.systemInstruction || '').trim();
        const maxTokens = Number(body.maxTokens || 32_768);

        if (!prompt) {
          return jsonResponse(
            400,
            { ok: false, layer: 'gemini-bridge', error: 'Prompt gerekli.' },
            origin
          );
        }

        const { apiKey, source } = await resolveCentralGeminiApiKey(request, env, fetchFn);
        if (!apiKey) {
          return jsonResponse(
            503,
            { ok: false, layer: 'gemini-bridge', error: 'Merkez AI anahtarı tanımlı değil.' },
            origin
          );
        }

        const result = await generateWithGeminiBridge({
          prompt,
          systemInstruction,
          maxTokens,
          apiKey,
          source,
          fetchFn,
        });
        return jsonResponse(200, result, origin);
      } catch (err) {
        const status = err instanceof BridgeHttpError ? err.statusCode : 500;
        const layer = err instanceof BridgeHttpError ? err.layer : 'gemini-bridge';
        return jsonResponse(
          status,
          { ok: false, layer, error: err instanceof Error ? err.message : String(err) },
          origin
        );
      }
    }

    // Mutating watch routes require verified Firebase auth + server write guard BEFORE watch operations.
    const isMutatingWatchAction =
      request.method === 'POST' &&
      (action === 'push-workout' || action === 'delete-dates' || action === 'activity-update');

    let verifiedAppUid: string | null = null;
    if (isMutatingWatchAction) {
      const authResult = await verifyAuth(request);
      if (!authResult.ok) {
        return jsonResponse(
          authResult.status,
          { ok: false, layer: 'auth-gate', error: authResult.error },
          origin
        );
      }
      verifiedAppUid = authResult.user.appUid;

      try {
        assertWriteAllowed(verifiedAppUid, action);
      } catch (err) {
        return jsonResponse(
          403,
          {
            ok: false,
            layer: 'write-guard',
            error: err instanceof Error ? err.message : String(err),
          },
          origin
        );
      }
    }

    const tredictToken = (request.headers.get('x-tredict-token') || '').trim();
    const intervalsToken = (request.headers.get('x-intervals-token') || '').trim();
    const tzOffsetMinutes = parseTzOffsetMinutes(request.headers.get('x-client-tz-offset'));

    if (!tredictToken && !intervalsToken) {
      return jsonResponse(
        401,
        {
          ok: false,
          connected: false,
          reason: 'missing_token',
          error: 'Kullanıcı saat anahtarı eksik (X-Tredict-Token veya X-Intervals-Token).',
        },
        origin
      );
    }

    const tredict = tredictToken ? createTredictClient(tredictToken, fetchFn) : null;

    try {
      // 4. GET /api/tredict/health
      if (request.method === 'GET' && action === 'health') {
        if (tredict) {
          const body = await tredict.callTool('bodyvalues', {});
          const bodyvalues = Array.isArray(body?.bodyvalues) ? body.bodyvalues[0] ?? null : null;
          return jsonResponse(
            200,
            {
              ok: true,
              connected: true,
              provider: 'tredict',
              device: 'Garmin Watch',
              bodyvalues,
            },
            origin
          );
        }

        const athlete = (await callIntervalsApi(
          '/athlete/0',
          'GET',
          null,
          intervalsToken,
          fetchFn
        )) as Record<string, unknown>;
        return jsonResponse(
          200,
          {
            ok: true,
            connected: true,
            provider: 'intervals.icu',
            athleteId: athlete?.id,
            athleteName: athlete?.name,
            restingHr: athlete?.icu_resting_hr || null,
            weight: athlete?.icu_weight || null,
            device: 'Garmin Watch (Intervals.icu)',
          },
          origin
        );
      }

      // 5. GET /api/tredict/activities
      if (request.method === 'GET' && action === 'activities') {
        const days = Math.min(90, Math.max(7, Number(url.searchParams.get('days') || 14)));
        const { dateStr: todayStr } = getClientNowParts(tzOffsetMinutes);
        const oldest = addDaysToIsoDate(todayStr, -days);
        const newest = addDaysToIsoDate(todayStr, 1);

        if (tredict) {
          const plannedIdByExecutedId: Record<string, string> = {};
          const plannedTitleByExecutedId: Record<string, string> = {};
          try {
            const pwListRes = await tredict.callTool('planned-workout-list', {
              startDate: `${oldest}T00:00:00Z`,
              endDate: `${newest}T23:59:59Z`,
            });
            for (const pw of parsePlannedWorkoutListResponse(pwListRes)) {
              if (pw && pw.id && pw.activityId) {
                plannedIdByExecutedId[pw.activityId] = pw.id;
                if (pw.title) plannedTitleByExecutedId[pw.activityId] = pw.title;
              }
            }
          } catch {
            // non-fatal planned lookup failure
          }

          const listRes = await tredict.callTool('activity-list', {
            pageSize: 25,
            extendedSummary: 1,
          });
          let candidateIds: string[] = [];
          const rawCsvText = typeof listRes?.rawText === 'string' ? listRes.rawText : '';

          if (rawCsvText.includes('----')) {
            const csvPart = (rawCsvText.split('----').pop() ?? '').trim();
            const lines = csvPart.split(/\r?\n/).filter(Boolean);
            const headers = (lines[0] ?? '').split(',').map((h) => h.trim());
            const idIdx = headers.indexOf('id');
            const dateIdx =
              headers.indexOf('date') >= 0
                ? headers.indexOf('date')
                : headers.indexOf('activityStartDate');
            const sportIdx = headers.indexOf('sportType');
            const subIdx = headers.indexOf('subSportType');
            const titleIdx =
              headers.indexOf('title') >= 0 ? headers.indexOf('title') : headers.indexOf('name');

            for (let i = 1; i < lines.length; i++) {
              const cols = (lines[i] ?? '').split(',');
              const id = (cols[idIdx] ?? '').trim();
              const sp = (cols[sportIdx] ?? '').trim();
              const sub = (cols[subIdx] ?? '').trim();
              const titleVal = titleIdx >= 0 ? (cols[titleIdx] ?? '').trim() : '';
              if (!id) continue;
              if (dateIdx >= 0) {
                const canDate = extractCanonicalDate(cols[dateIdx], tzOffsetMinutes);
                if (canDate && canDate < oldest) continue;
              }
              if (isSupportedWatchActivity(sp, sub, titleVal, Boolean(plannedIdByExecutedId[id]))) {
                candidateIds.push(id);
              }
            }
          } else if (Array.isArray(listRes?.activities)) {
            candidateIds = (listRes.activities as Array<Record<string, unknown>>)
              .filter((a) => {
                const canDate = extractCanonicalDate(
                  a.date || a.activityStartDate,
                  tzOffsetMinutes
                );
                if (canDate && canDate < oldest) return false;
                const aid = String(a.id || a._id || '');
                return isSupportedWatchActivity(
                  a.sportType,
                  a.subSportType,
                  a.title || a.name,
                  Boolean(aid && plannedIdByExecutedId[aid])
                );
              })
              .map((a) => String(a.id || a._id || ''))
              .filter(Boolean);
          }

          const detailed: Array<Record<string, unknown>> = [];
          for (const actId of candidateIds.slice(0, 12)) {
            try {
              const detRes = await tredict.callTool('activity', { activityId: actId });
              const detObj = unwrapMcpJsonEntity(detRes);
              if (!detObj || (!detObj._id && !detObj.id)) continue;

              const actDate = detObj.date || detObj.activityStartDate;
              const canDetDate = extractCanonicalDate(actDate, tzOffsetMinutes);
              if (canDetDate && canDetDate < oldest) continue;

              const canonicalId = String(detObj._id || detObj.id);
              const resolvedPlannedId =
                (typeof detObj.plannedWorkoutId === 'string' && detObj.plannedWorkoutId) ||
                plannedIdByExecutedId[canonicalId] ||
                null;
              let plannedTitle: string | null = plannedTitleByExecutedId[canonicalId] || null;

              let rounds = Array.isArray(detObj.exerciseSets)
                ? (detObj.exerciseSets as Array<Record<string, unknown>>)
                : Array.isArray(detObj.rounds)
                  ? (detObj.rounds as Array<Record<string, unknown>>)
                  : [];
              const hasIdTags = rounds.some((r) =>
                /\[id:[a-z0-9_]+\]/i.test(String(r?.note || ''))
              );

              if (resolvedPlannedId && (!hasIdTags || !plannedTitle)) {
                try {
                  const pwRes = await tredict.callTool('planned-workout', {
                    workoutId: resolvedPlannedId,
                  });
                  const plannedObj = unwrapMcpJsonEntity(pwRes);
                  if (!plannedTitle) {
                    const swObj = plannedObj?.structuredWorkout as
                      | Record<string, unknown>
                      | undefined;
                    const ptSw = (plannedObj?.planTraining as Record<string, unknown> | undefined)
                      ?.structuredWorkout as Record<string, unknown> | undefined;
                    plannedTitle =
                      (typeof plannedObj?.title === 'string' && plannedObj.title) ||
                      (typeof swObj?.title === 'string' && swObj.title) ||
                      (typeof ptSw?.title === 'string' && ptSw.title) ||
                      null;
                  }
                  if (!hasIdTags) {
                    rounds = hydrateRoundsWithPlannedWorkout(rounds, plannedObj);
                  }
                } catch {
                  // non-fatal planned-workout hydration failure
                }
              }

              const rawSp = String(detObj.sportType || 'misc').toLowerCase();
              const rawSub = String(detObj.subSportType || '').toLowerCase();
              const rawTitleLow = String(detObj.title || plannedTitle || '').toLowerCase();
              const normSub =
                rawSp === 'walking' ||
                rawSp === 'hiking' ||
                /walking|hiking/.test(rawSub) ||
                (/yürüyüş|yuruyus|walk|hike/i.test(rawTitleLow) && rawSub !== 'strength_training')
                  ? 'walking'
                  : detObj.subSportType || 'strength_training';

              const normSummary = normalizeTredictActivitySummary(detObj);
              const actTitle = String(detObj.title || '').trim();
              const genericTitle =
                !actTitle ||
                /^(yürüyüş|yuruyus|walking|walk|hiking|garmin antrenmanı|koşu|kosu)$/i.test(
                  actTitle
                );

              detailed.push({
                id: canonicalId,
                plannedWorkoutId: resolvedPlannedId,
                plannedTitle: plannedTitle || null,
                sportType: detObj.sportType || 'misc',
                subSportType: normSub,
                title:
                  genericTitle && plannedTitle
                    ? plannedTitle
                    : actTitle || 'Garmin Antrenmanı',
                date: detObj.date || detObj.activityStartDate,
                device: detObj.attribution || detObj.device || 'Garmin Watch',
                summary: normSummary,
                rounds,
              });
            } catch {
              // ignore individual activity fetch errors
            }
          }

          if (detailed.length > 0 || !intervalsToken) {
            return jsonResponse(
              200,
              { ok: true, provider: 'tredict', activities: detailed },
              origin
            );
          }
        }

        if (intervalsToken) {
          const icuList = await callIntervalsApi(
            `/athlete/0/activities?oldest=${oldest}&newest=${newest}`,
            'GET',
            null,
            intervalsToken,
            fetchFn
          );
          const supportedTypes = new Set([
            'WeightTraining',
            'Workout',
            'Crossfit',
            'Other',
            'Run',
            'VirtualRun',
            'Treadmill',
            'Walk',
            'Hike',
            'Rowing',
            'IndoorRowing',
          ]);

          const strengthActs = (Array.isArray(icuList) ? icuList : [])
            .filter((a): a is Record<string, unknown> =>
              Boolean(a && typeof a === 'object' && supportedTypes.has(String((a as { type?: unknown }).type || '')))
            )
            .slice(0, 12)
            .map((a) => {
              const typeStr = String(a.type || '');
              const durSec = Number(a.moving_time || a.elapsed_time || 0);
              const totalSec = Number(a.elapsed_time || a.moving_time || durSec);
              const distM = Number(a.distance || 0);
              const avgCad = Number(a.average_cadence || 0) || null;
              const rawSpeedMs =
                Number(a.average_speed || 0) || (distM > 0 && durSec > 0 ? distM / durSec : 0);
              const maxSpeedMs = Number(a.max_speed || 0) || null;
              const paceSec =
                distM > 0 && durSec > 0
                  ? Math.round(durSec / (distM / 1000))
                  : Number(a.pace || 0) || null;
              const estSteps =
                Number(a.steps || 0) ||
                (avgCad && durSec > 0 ? Math.round((avgCad * durSec) / 60) : null);
              const strideM =
                Number(a.average_stride || 0) ||
                (distM > 0 && estSteps && estSteps > 0
                  ? Math.round((distM / estSteps) * 100) / 100
                  : null);

              return {
                id: String(a.id),
                pairedEventId: a.paired_event_id ? String(a.paired_event_id) : null,
                sportType: /run|treadmill/i.test(typeStr)
                  ? 'running'
                  : /walk|hike/i.test(typeStr)
                    ? 'walking'
                    : 'misc',
                subSportType: /row/i.test(typeStr)
                  ? 'indoor_rowing'
                  : /walk|hike/i.test(typeStr)
                    ? 'walking'
                    : /run|treadmill/i.test(typeStr)
                      ? 'treadmill'
                      : 'strength_training',
                title: a.name || 'Garmin Antrenmanı',
                date: a.start_date_local,
                device: 'Garmin Watch',
                summary: {
                  durationTotal: totalSec || 1800,
                  duration: durSec || 1800,
                  durationPaused: Math.max(0, totalSec - durSec),
                  durationSets: a.moving_time || 900,
                  durationRest: Math.max(0, Number(a.elapsed_time || 1800) - Number(a.moving_time || 900)),
                  calories: a.calories || 0,
                  heartrate: a.average_heartrate || 122,
                  heartrateMax: a.max_heartrate || 150,
                  heartrateMin: a.min_heartrate || null,
                  distance: distM || null,
                  pace: paceSec,
                  speed: rawSpeedMs || null,
                  speedMax: maxSpeedMs,
                  cadence: avgCad,
                  cadenceMax: Number(a.max_cadence || 0) || null,
                  steps: estSteps,
                  strideLength: strideM,
                  ascent: a.total_elevation_gain != null ? Number(a.total_elevation_gain) : null,
                  descent: a.total_elevation_loss != null ? Number(a.total_elevation_loss) : null,
                  power: a.average_watts || null,
                  powerMax: a.max_watts || null,
                  respirationRate: a.average_respiration_rate || null,
                  temperature: a.average_temp != null ? Number(a.average_temp) : null,
                  trainingLoad: a.icu_training_load || null,
                  trainingEffectAerobic: a.aerobic_training_effect || null,
                  trainingEffectAnaerobic: a.anaerobic_training_effect || null,
                  restingHr: a.icu_resting_hr || null,
                },
                rounds: [],
              };
            });

          return jsonResponse(
            200,
            { ok: true, provider: 'intervals.icu', activities: strengthActs },
            origin
          );
        }

        return jsonResponse(200, { ok: true, activities: [] }, origin);
      }

      // 6. GET /api/tredict/wellness
      if (request.method === 'GET' && action === 'wellness') {
        const days = Math.max(1, Math.min(35, Number(url.searchParams.get('days') || 14)));
        const { dateStr: newest } = getClientNowParts(tzOffsetMinutes);
        const oldest = addDaysToIsoDate(newest, -days);

        if (intervalsToken) {
          const wList = await callIntervalsApi(
            `/athlete/0/wellness?oldest=${oldest}&newest=${newest}`,
            'GET',
            null,
            intervalsToken,
            fetchFn
          );
          const daily = (Array.isArray(wList) ? wList : [])
            .map((w) => {
              const rec = (w && typeof w === 'object' ? w : {}) as Record<string, unknown>;
              return {
                date: String(rec.id || ''),
                steps: rec.steps != null ? Number(rec.steps) : null,
                floorsClimbed: Number(rec.floorsClimbed || 0),
                restingHR: rec.restingHR ? Number(rec.restingHR) : null,
                sleepScore: rec.sleepScore ? Number(rec.sleepScore) : null,
                sleepSecs: rec.sleepSecs ? Number(rec.sleepSecs) : null,
                updated: rec.updated || null,
              };
            })
            .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d.date));

          return jsonResponse(200, { ok: true, provider: 'intervals.icu', daily }, origin);
        }

        return jsonResponse(200, { ok: true, daily: [] }, origin);
      }

      // 7. POST /api/tredict/push-workout
      if (request.method === 'POST' && action === 'push-workout') {
        const body = await readJsonBody(request);
        const planPayload = body.planPayload as { planTrainings?: PlanTrainingItem[] } | undefined;
        const lockKey = `${verifiedAppUid || 'anon'}:${
          tredictToken
            ? `tr_${tredictToken.slice(-12)}`
            : `icu_${intervalsToken.slice(-12)}`
        }`;
        const lock = deps.pushLock ?? getDefaultPushLock();

        let pushResult: { status: number; body: Record<string, unknown> };
        try {
          pushResult = await lock.withLock(lockKey, async () => {
            if (
              tredict &&
              Array.isArray(planPayload?.planTrainings) &&
              planPayload.planTrainings.length > 0
            ) {
              const createdWorkouts = await addTredictStrengthTrainingsToLiveCalendar(
                tredict,
                planPayload.planTrainings,
                tzOffsetMinutes,
                fetchFn
              );
              return {
                status: 200,
                body: {
                  ok: true,
                  provider: 'tredict_live_calendar',
                  directCalendarSync: true,
                  count: createdWorkouts.length,
                  workouts: createdWorkouts,
                },
              };
            }

            if (
              intervalsToken &&
              Array.isArray(body.intervalsEvents) &&
              body.intervalsEvents.length > 0
            ) {
              const created = await callIntervalsApi(
                '/athlete/0/events/bulk?upsert=true',
                'POST',
                body.intervalsEvents,
                intervalsToken,
                fetchFn
              );
              return {
                status: 200,
                body: {
                  ok: true,
                  provider: 'intervals.icu',
                  directCalendarSync: true,
                  count: Array.isArray(created) ? created.length : 1,
                  events: created,
                },
              };
            }

            return {
              status: 400,
              body: { ok: false, error: 'Geçersiz antrenman planı veya eksik Tredict anahtarı.' },
            };
          }, { ttlMs: 120_000 });
        } catch (lockErr) {
          if (lockErr instanceof BridgeHttpError) {
            throw lockErr;
          }
          const msg = lockErr instanceof Error ? lockErr.message : String(lockErr);
          if (/kilidi zaman aşımına uğradı|lock.*timeout/i.test(msg)) {
            throw new BridgeHttpError(msg, 409, 'push-lock');
          }
          throw new BridgeHttpError(msg, 503, 'push-lock');
        }

        return jsonResponse(pushResult.status, pushResult.body, origin);
      }

      // 8. POST /api/tredict/delete-dates
      if (request.method === 'POST' && action === 'delete-dates') {
        if (!tredict) {
          return jsonResponse(
            401,
            { ok: false, reason: 'missing_token', error: 'Tredict anahtarı gerekli.' },
            origin
          );
        }
        const body = await readJsonBody(request);
        const dates = Array.isArray(body.dates) ? body.dates.map(String) : [];
        const deleteAll = Boolean(body.deleteAll);
        const subSportTypes = Array.isArray(body.subSportTypes)
          ? body.subSportTypes.map(String)
          : [];

        const deletedWorkoutIds = await deleteTredictStrengthTrainingsByDates(
          tredict,
          dates,
          deleteAll,
          subSportTypes,
          tzOffsetMinutes,
          fetchFn
        );

        return jsonResponse(
          200,
          {
            ok: true,
            provider: 'tredict_live_calendar',
            deletedCount: deletedWorkoutIds.length,
            deletedWorkoutIds,
          },
          origin
        );
      }

      // 9. POST /api/tredict/activity-update
      if (request.method === 'POST' && action === 'activity-update') {
        const body = await readJsonBody(request);
        const actId = (body.id || body.activityId) as string | number | undefined;
        if (!actId) {
          return jsonResponse(400, { ok: false, error: 'Aktivite ID gerekli.' }, origin);
        }

        const actIdStr = String(actId).trim();
        if (!/^[a-zA-Z0-9_-]+$/.test(actIdStr)) {
          return jsonResponse(400, { ok: false, error: 'Geçersiz aktivite kimliği' }, origin);
        }

        if (actIdStr.startsWith('i') && intervalsToken) {
          if (!/^i[a-zA-Z0-9_-]+$/.test(actIdStr)) {
            return jsonResponse(400, { ok: false, error: 'Geçersiz aktivite kimliği' }, origin);
          }
          const updated = await callIntervalsApi(
            `/activity/${encodeURIComponent(actIdStr)}`,
            'PUT',
            {
              name: body.title,
              description: body.notes,
            },
            intervalsToken,
            fetchFn
          );
          return jsonResponse(200, { ok: true, result: updated }, origin);
        }

        if (!tredict) {
          return jsonResponse(
            401,
            { ok: false, reason: 'missing_token', error: 'Tredict anahtarı gerekli.' },
            origin
          );
        }

        const updated = await tredict.callTool('activity-update', {
          id: actIdStr,
          activityId: actIdStr,
          title: body.title,
          notes: body.notes,
        });
        return jsonResponse(200, { ok: true, result: updated }, origin);
      }

      return jsonResponse(404, { ok: false, error: `Desteklenmeyen yol: ${action}` }, origin);
    } catch (err) {
      const status =
        err instanceof BridgeHttpError && err.statusCode >= 400 && err.statusCode < 600
          ? err.statusCode
          : 500;
      const layer = err instanceof BridgeHttpError ? err.layer : 'vercel-gateway';
      return jsonResponse(
        status,
        {
          ok: false,
          gate: 'K2',
          layer,
          error: err instanceof Error ? err.message : String(err),
        },
        origin
      );
    }
  };
}

export const gatewayHandler = createGatewayHandler();
