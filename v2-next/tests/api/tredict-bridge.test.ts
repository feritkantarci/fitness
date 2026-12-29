import { describe, it, expect, vi } from 'vitest';
import { createGatewayHandler, type GatewayDeps } from '@/server/bridge/gateway-handler';
import { getCanonicalSportCategory } from '@/server/bridge/tredict-client';
import {
  createDistributedPushLock,
  createInMemoryLockStore,
} from '@/server/bridge/distributed-lock';
import {
  GET as routeGet,
  POST as routePost,
  OPTIONS as routeOptions,
  runtime as routeRuntime,
  dynamic as routeDynamic,
} from '@/app/api/tredict/[[...action]]/route';

function makeJsonResponse(
  data: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...extraHeaders },
  });
}

function makeApprovedAuth(appUid = 'usr_pilot_1', role: 'athlete' | 'admin' = 'athlete'): GatewayDeps['verifyAuth'] {
  return async (request: Request) => {
    const auth = request.headers.get('authorization') || '';
    if (!auth.startsWith('Bearer ')) {
      return { ok: false, status: 401, error: 'Oturum doğrulaması gerekli.' };
    }
    const token = auth.slice(7).trim();
    if (token === 'pending-token') {
      return { ok: false, status: 403, error: 'Onay bekliyor.' };
    }
    if (token !== 'approved-token') {
      return { ok: false, status: 401, error: 'Geçersiz jeton.' };
    }
    return {
      ok: true,
      user: {
        authUid: 'auth_1',
        appUid,
        role,
        status: 'approved',
        email: 'pilot@example.com',
      },
    };
  };
}

function createTestGateway(overrides: Partial<GatewayDeps> = {}) {
  const lock = createDistributedPushLock(createInMemoryLockStore(), { pollIntervalMs: 5 });
  return createGatewayHandler({
    verifyAuth: makeApprovedAuth('usr_allowed'),
    assertWriteAllowed: (appUid) => {
      if (appUid !== 'usr_allowed') {
        throw new Error('Salt-Okunur Doğrulama Modu: yazma işlemi engellendi.');
      }
    },
    pushLock: lock,
    env: {
      GEMINI_API_KEY: 'AIzaSyTEST_CENTRAL_KEY_1234567890',
    },
    ...overrides,
  });
}

describe('Next.js Route Handler metadata & exports', () => {
  it('exports nodejs runtime, force-dynamic, and GET/POST/OPTIONS handlers', () => {
    expect(routeRuntime).toBe('nodejs');
    expect(routeDynamic).toBe('force-dynamic');
    expect(typeof routeGet).toBe('function');
    expect(typeof routePost).toBe('function');
    expect(typeof routeOptions).toBe('function');
  });
});

describe('CORS & OPTIONS origin allowlist', () => {
  const allowedOrigins = [
    'https://fitness.kantarci.io',
    'https://v2.fitness.kantarci.io',
    'https://celik-kodu-v2.vercel.app',
    'http://localhost:3000',
    'http://127.0.0.1:3106',
  ];

  it.each(allowedOrigins)('allows OPTIONS from %s with matching Access-Control-Allow-Origin', async (origin) => {
    const gw = createTestGateway();
    const res = await gw(
      new Request('https://v2.fitness.kantarci.io/api/tredict/health', {
        method: 'OPTIONS',
        headers: { Origin: origin },
      })
    );

    expect(res.status).toBe(204);
    expect(res.headers.get('access-control-allow-origin')).toBe(origin);
    expect(res.headers.get('access-control-allow-headers')).toContain('Authorization');
    expect(res.headers.get('access-control-allow-headers')).toContain('X-Tredict-Token');
  });

  it('rejects https://evil.com and omits Access-Control-Allow-Origin', async () => {
    const gw = createTestGateway();
    const res = await gw(
      new Request('https://v2.fitness.kantarci.io/api/tredict/health', {
        method: 'OPTIONS',
        headers: { Origin: 'https://evil.com' },
      })
    );

    expect(res.status).toBe(403);
    expect(res.headers.get('access-control-allow-origin')).toBeNull();
  });
});

describe('GET master-catalog & GET ai-status', () => {
  it('returns parsed Firestore master-catalog payload with cache headers', async () => {
    const fetchFn = vi.fn(async (url: string | URL | Request) => {
      const urlStr = typeof url === 'string' ? url : url instanceof URL ? url.toString() : url.url;
      expect(urlStr).toContain('/documents/app_system/master_catalog');
      return makeJsonResponse({
        fields: {
          version: { integerValue: '42' },
          updatedAt: { integerValue: '1700000000000' },
          exerciseCount: { integerValue: '1' },
          totalCatalogIds: { integerValue: '1' },
          opengymCount: { integerValue: '0' },
          guideCount: { integerValue: '1' },
          exercisesJson: { stringValue: JSON.stringify([{ id: 'db_bench_press', name: 'Dambıl Bench Press' }]) },
          exerciseOverridesJson: { stringValue: JSON.stringify({ db_bench_press: { equipment: 'dumbbell' } }) },
          opengymCatalogJson: { stringValue: JSON.stringify({}) },
          exerciseGuideMapJson: { stringValue: JSON.stringify({ db_bench_press: { setup: 'Sırt üstü uzan' } }) },
        },
      });
    });

    const gw = createTestGateway({ fetchFn: fetchFn as typeof fetch });
    const res = await gw(
      new Request('https://v2.fitness.kantarci.io/api/tredict/master-catalog', {
        method: 'GET',
        headers: { Origin: 'https://v2.fitness.kantarci.io' },
      })
    );

    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toContain('s-maxage=300');
    const data = await res.json();
    expect(data).toMatchObject({
      ok: true,
      version: 42,
      exerciseCount: 1,
      exercises: [{ id: 'db_bench_press', name: 'Dambıl Bench Press' }],
      exerciseOverrides: { db_bench_press: { equipment: 'dumbbell' } },
    });
  });

  it('returns configured status for GET ai-status', async () => {
    const gwConfigured = createTestGateway({
      env: { GEMINI_API_KEY: 'AIzaSyTEST_KEY_123456' },
    });
    const r1 = await gwConfigured(new Request('https://v2.fitness.kantarci.io/api/tredict/ai-status'));
    expect(r1.status).toBe(200);
    expect(await r1.json()).toEqual({ ok: true, configured: true });

    const fetchMissing = vi.fn(async () => makeJsonResponse({ error: 'Not found' }, 404));
    const gwMissing = createTestGateway({
      env: {},
      fetchFn: fetchMissing as typeof fetch,
    });
    const r2 = await gwMissing(new Request('https://v2.fitness.kantarci.io/api/tredict/ai-status'));
    expect(r2.status).toBe(200);
    expect(await r2.json()).toEqual({ ok: true, configured: false });
  });
});

describe('POST ai-generate', () => {
  it('rejects missing auth with 401 and pending user with 403 before calling Gemini', async () => {
    const fetchFn = vi.fn();
    const gw = createTestGateway({ fetchFn: fetchFn as typeof fetch });

    const r401 = await gw(
      new Request('https://v2.fitness.kantarci.io/api/tredict/ai-generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: 'Program öner' }),
      })
    );
    expect(r401.status).toBe(401);

    const r403 = await gw(
      new Request('https://v2.fitness.kantarci.io/api/tredict/ai-generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer pending-token',
        },
        body: JSON.stringify({ prompt: 'Program öner' }),
      })
    );
    expect(r403.status).toBe(403);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('rejects empty prompt with 400', async () => {
    const fetchFn = vi.fn();
    const gw = createTestGateway({ fetchFn: fetchFn as typeof fetch });

    const res = await gw(
      new Request('https://v2.fitness.kantarci.io/api/tredict/ai-generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer approved-token',
        },
        body: JSON.stringify({ prompt: '   ' }),
      })
    );
    expect(res.status).toBe(400);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('returns { ok: true, text, model, source } for approved user via Interactions API', async () => {
    const fetchFn = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const urlStr = typeof url === 'string' ? url : url instanceof URL ? url.toString() : url.url;
      expect(urlStr).toBe('https://generativelanguage.googleapis.com/v1beta/interactions');
      const headers = new Headers(init?.headers);
      expect(headers.get('x-goog-api-key')).toBe('AIzaSyTEST_CENTRAL_KEY_1234567890');
      return makeJsonResponse({
        output_text: 'Çelik Kodu AI önerisi hazır.',
      });
    });

    const gw = createTestGateway({ fetchFn: fetchFn as typeof fetch });
    const res = await gw(
      new Request('https://v2.fitness.kantarci.io/api/tredict/ai-generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer approved-token',
        },
        body: JSON.stringify({ prompt: 'Göğüs antrenmanı öner' }),
      })
    );

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data).toEqual({
      ok: true,
      text: 'Çelik Kodu AI önerisi hazır.',
      model: 'gemini-3.5-flash-lite',
      source: 'central_ai_bridge',
    });
  });

  it('uses approved user BYOK X-Gemini-Key and masks any upstream key leak on error', async () => {
    const secretByok = 'AIzaSyUSER_BYOK_LEAK_TEST_99999';
    const fetchFn = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      const sentKey = headers.get('x-goog-api-key') || '';
      return makeJsonResponse(
        {
          error: {
            message: `Invalid key ${sentKey} Bearer secret_bearer_token_abc at https://generativelanguage.googleapis.com/v1beta/interactions?key=${sentKey}`,
          },
        },
        403
      );
    });

    const gw = createTestGateway({ fetchFn: fetchFn as typeof fetch });
    const res = await gw(
      new Request('https://v2.fitness.kantarci.io/api/tredict/ai-generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer approved-token',
          'X-Gemini-Key': secretByok,
        },
        body: JSON.stringify({ prompt: 'Test prompt' }),
      })
    );

    expect(res.status).toBe(403);
    const text = await res.text();
    expect(text).not.toContain(secretByok);
    expect(text).not.toContain('secret_bearer_token_abc');
    const parsed = JSON.parse(text);
    expect(parsed.ok).toBe(false);
    expect(parsed.error).toContain('[GEMINI_ANAHTARI_GİZLİ]');
  });
});

describe('GET health, GET activities, GET wellness', () => {
  it('returns 401 missing_token without watch headers', async () => {
    const gw = createTestGateway();
    for (const path of ['health', 'activities?days=7', 'wellness?days=7']) {
      const res = await gw(new Request(`https://v2.fitness.kantarci.io/api/tredict/${path}`));
      expect(res.status).toBe(401);
      const data = await res.json();
      expect(data).toMatchObject({ ok: false, connected: false, reason: 'missing_token' });
    }
  });

  it('returns normalized Tredict health and activities responses', async () => {
    const today = new Date().toISOString().slice(0, 10);
    const fetchFn = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      const rpc = JSON.parse(String(init?.body || '{}'));
      const tool = rpc?.params?.name;
      const wrap = (obj: unknown) =>
        makeJsonResponse(
          {
            jsonrpc: '2.0',
            id: rpc.id,
            result: {
              content: [{ type: 'text', text: JSON.stringify(obj) }],
              structuredContent: obj,
            },
          },
          200,
          { 'mcp-session-id': 'sess_tr_1' }
        );

      if (tool === 'bodyvalues') {
        return wrap({ bodyvalues: [{ weight: 82.4, restingHeartrate: 52, date: today }] });
      }
      if (tool === 'planned-workout-list') {
        return wrap({
          plannedWorkouts: [
            {
              id: 'pw_1',
              date: `${today}T18:00:00Z`,
              sportType: 'misc',
              subSportType: 'strength_training',
              title: '16 Kas • İtiş Günü',
              notes: '',
              activityId: 'tr_act_1',
            },
          ],
        });
      }
      if (tool === 'activity-list') {
        return wrap({
          activities: [
            {
              id: 'tr_act_1',
              date: `${today}T18:05:00Z`,
              sportType: 'misc',
              subSportType: 'strength_training',
              title: 'Strength',
            },
          ],
        });
      }
      if (tool === 'activity') {
        return wrap({
          _id: 'tr_act_1',
          sportType: 'misc',
          subSportType: 'strength_training',
          title: 'Strength',
          date: `${today}T18:05:00Z`,
          summary: { durationTotal: 2500, duration: 2400, calories: 390, heartrate: 129, heartrateMax: 158 },
          exerciseSets: [{ exerciseCategory: 'BENCH_PRESS', repetitions: 10, weight: 60000, note: '[id:db_bench_press]' }],
        });
      }
      return wrap({ ok: true });
    });

    const gw = createTestGateway({ fetchFn: fetchFn as typeof fetch });

    const rHealth = await gw(
      new Request('https://v2.fitness.kantarci.io/api/tredict/health', {
        headers: { 'X-Tredict-Token': 'tr_secret_tok' },
      })
    );
    expect(rHealth.status).toBe(200);
    expect(await rHealth.json()).toMatchObject({
      ok: true,
      connected: true,
      provider: 'tredict',
      bodyvalues: { weight: 82.4, restingHeartrate: 52 },
    });

    const rActs = await gw(
      new Request('https://v2.fitness.kantarci.io/api/tredict/activities?days=14', {
        headers: { 'X-Tredict-Token': 'tr_secret_tok' },
      })
    );
    expect(rActs.status).toBe(200);
    const actsData = await rActs.json();
    expect(actsData.ok).toBe(true);
    expect(actsData.provider).toBe('tredict');
    expect(actsData.activities).toHaveLength(1);
    expect(actsData.activities[0]).toMatchObject({
      id: 'tr_act_1',
      plannedWorkoutId: 'pw_1',
      plannedTitle: '16 Kas • İtiş Günü',
      subSportType: 'strength_training',
      summary: {
        duration: 2400,
        durationTotal: 2500,
        durationPaused: 100,
        calories: 390,
        heartrate: 129,
        heartrateMax: 158,
      },
    });
  });

  it('returns normalized Intervals.icu health, activities, and wellness responses', async () => {
    const today = new Date().toISOString().slice(0, 10);
    const fetchFn = vi.fn(async (url: string | URL | Request) => {
      const urlStr = typeof url === 'string' ? url : url instanceof URL ? url.toString() : url.url;
      if (urlStr.endsWith('/athlete/0')) {
        return makeJsonResponse({ id: 'i_1', name: 'Sporcu', icu_resting_hr: 50, icu_weight: 81 });
      }
      if (urlStr.includes('/athlete/0/activities')) {
        return makeJsonResponse([
          {
            id: 'i100',
            type: 'WeightTraining',
            name: 'Üst Vücut',
            start_date_local: `${today}T18:00:00`,
            elapsed_time: 2700,
            moving_time: 1900,
            calories: 420,
            average_heartrate: 131,
            max_heartrate: 162,
          },
        ]);
      }
      if (urlStr.includes('/athlete/0/wellness')) {
        return makeJsonResponse([
          { id: today, steps: 10250, floorsClimbed: 12, restingHR: 50, sleepScore: 86, sleepSecs: 27600 },
        ]);
      }
      return makeJsonResponse({}, 404);
    });

    const gw = createTestGateway({ fetchFn: fetchFn as typeof fetch });

    const rWell = await gw(
      new Request('https://v2.fitness.kantarci.io/api/tredict/wellness?days=7', {
        headers: { 'X-Intervals-Token': 'icu_tok' },
      })
    );
    expect(rWell.status).toBe(200);
    expect(await rWell.json()).toEqual({
      ok: true,
      provider: 'intervals.icu',
      daily: [
        {
          date: today,
          steps: 10250,
          floorsClimbed: 12,
          restingHR: 50,
          sleepScore: 86,
          sleepSecs: 27600,
          updated: null,
        },
      ],
    });

    const rActs = await gw(
      new Request('https://v2.fitness.kantarci.io/api/tredict/activities?days=7', {
        headers: { 'X-Intervals-Token': 'icu_tok' },
      })
    );
    expect(rActs.status).toBe(200);
    const acts = await rActs.json();
    expect(acts.provider).toBe('intervals.icu');
    expect(acts.activities[0]).toMatchObject({
      id: 'i100',
      subSportType: 'strength_training',
      summary: { heartrate: 131, calories: 420 },
    });
  });
});

describe('POST push-workout', () => {
  it('rejects unauthenticated with 401 and non-allowlisted UID with 403', async () => {
    const gwUnauth = createTestGateway();
    const r401 = await gwUnauth(
      new Request('https://v2.fitness.kantarci.io/api/tredict/push-workout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Tredict-Token': 'tr_tok' },
        body: JSON.stringify({ planPayload: {} }),
      })
    );
    expect(r401.status).toBe(401);

    const gwShadow = createTestGateway({ verifyAuth: makeApprovedAuth('usr_shadow_blocked') });
    const r403 = await gwShadow(
      new Request('https://v2.fitness.kantarci.io/api/tredict/push-workout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer approved-token',
          'X-Tredict-Token': 'tr_tok',
        },
        body: JSON.stringify({ planPayload: {} }),
      })
    );
    expect(r403.status).toBe(403);
    expect((await r403.json()).error).toContain('Salt-Okunur');
  });

  it('runs Tredict 3-step live-calendar chain and retries stripping Unknown exerciseName', async () => {
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const toolSequence: string[] = [];
    const addAttempts: Array<Record<string, unknown>> = [];

    const fetchFn = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const urlStr = typeof url === 'string' ? url : url instanceof URL ? url.toString() : url.url;
      if (urlStr === 'https://www.tredict.com/api/decision') {
        const body = JSON.parse(String(init?.body || '{}'));
        return makeJsonResponse({ allowedToken: `allow_${body.requestToken}` });
      }

      const rpc = JSON.parse(String(init?.body || '{}'));
      const tool = rpc?.params?.name as string;
      const args = rpc?.params?.arguments || {};
      toolSequence.push(tool);

      const wrap = (obj: unknown, isError = false, rawText?: string) =>
        makeJsonResponse({
          jsonrpc: '2.0',
          id: rpc.id,
          result: {
            isError,
            content: [{ type: 'text', text: rawText ?? JSON.stringify(obj) }],
            structuredContent: obj,
          },
        });

      if (tool === 'planned-workout-list') {
        return wrap({ plannedWorkouts: [] });
      }
      if (tool === 'calendar-change-ui') {
        const changes = (args.addTrainings || []).map((a: { calendarDate: string; title: string }) => ({
          action: 'add',
          requestToken: `req_${a.calendarDate}`,
          calendarDate: a.calendarDate,
          title: a.title,
        }));
        return wrap({ decisionUrl: 'https://www.tredict.com/api/decision', changes });
      }
      if (tool === 'add-plan-training') {
        addAttempts.push(args);
        const step = args.planTraining?.structuredWorkout?.steps?.[0]?.steps?.[0];
        if (step?.exerciseName === 'BAD_EXERCISE_ENUM') {
          return wrap(null, true, "Unknown exerciseName 'BAD_EXERCISE_ENUM'");
        }
        return wrap({
          id: 'pw_new_1',
          calendarDate: args.calendarDate,
          title: args.planTraining?.structuredWorkout?.title,
        });
      }
      return wrap({ ok: true });
    });

    const gw = createTestGateway({ fetchFn: fetchFn as typeof fetch });
    const res = await gw(
      new Request('https://v2.fitness.kantarci.io/api/tredict/push-workout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer approved-token',
          'X-Tredict-Token': 'tr_tok',
        },
        body: JSON.stringify({
          planPayload: {
            planTrainings: [
              {
                calendarDate: tomorrow,
                structuredWorkout: {
                  sportType: 'misc',
                  subSportType: 'strength_training',
                  title: 'Güç Günü',
                  steps: [
                    {
                      type: 'WorkoutRepeatStep',
                      repeatValue: 3,
                      steps: [{ exerciseCategory: 'PRESS', exerciseName: 'BAD_EXERCISE_ENUM', note: 'Test [id:ex_1]' }],
                    },
                  ],
                },
              },
            ],
          },
        }),
      })
    );

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data).toMatchObject({
      ok: true,
      provider: 'tredict_live_calendar',
      directCalendarSync: true,
      count: 1,
    });
    expect(toolSequence).toEqual([
      'planned-workout-list',
      'calendar-change-ui',
      'add-plan-training',
      'calendar-change-ui',
      'add-plan-training',
    ]);
    expect(addAttempts).toHaveLength(2);
    const retryStep = (addAttempts[1] as { planTraining: { structuredWorkout: { steps: Array<{ steps: Array<{ exerciseName?: string }> }> } } }).planTraining.structuredWorkout.steps[0]?.steps[0];
    expect(retryStep?.exerciseName).toBeUndefined();
  });

  it('serializes concurrent push-workout calls for the same athlete via distributedPushLock', async () => {
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    let activePushes = 0;
    let maxConcurrent = 0;

    const fetchFn = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const urlStr = typeof url === 'string' ? url : url instanceof URL ? url.toString() : url.url;
      if (urlStr === 'https://www.tredict.com/api/decision') {
        return makeJsonResponse({ allowedToken: 'allow_1' });
      }
      const rpc = JSON.parse(String(init?.body || '{}'));
      const tool = rpc?.params?.name as string;
      const wrap = (obj: unknown) =>
        makeJsonResponse({
          jsonrpc: '2.0',
          id: rpc.id,
          result: { content: [{ type: 'text', text: JSON.stringify(obj) }], structuredContent: obj },
        });
      if (tool === 'planned-workout-list') {
        activePushes += 1;
        maxConcurrent = Math.max(maxConcurrent, activePushes);
        await new Promise((r) => setTimeout(r, 25));
        return wrap({ plannedWorkouts: [] });
      }
      if (tool === 'calendar-change-ui') {
        return wrap({
          decisionUrl: 'https://www.tredict.com/api/decision',
          changes: [{ action: 'add', requestToken: 'req_1', calendarDate: tomorrow, title: 'T' }],
        });
      }
      if (tool === 'add-plan-training') {
        activePushes -= 1;
        return wrap({ id: 'pw_concurrent' });
      }
      return wrap({ ok: true });
    });

    const gw = createTestGateway({ fetchFn: fetchFn as typeof fetch });
    const makePushReq = () =>
      gw(
        new Request('https://v2.fitness.kantarci.io/api/tredict/push-workout', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: 'Bearer approved-token',
            'X-Tredict-Token': 'tr_same_athlete_token',
          },
          body: JSON.stringify({
            planPayload: {
              planTrainings: [
                {
                  calendarDate: tomorrow,
                  structuredWorkout: { sportType: 'misc', subSportType: 'strength_training', title: 'Test', steps: [] },
                },
              ],
            },
          }),
        })
      );

    const [r1, r2] = await Promise.all([makePushReq(), makePushReq()]);
    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(maxConcurrent).toBe(1);
  });
});

describe('POST delete-dates, POST activity-update & 1 MiB body cap', () => {
  it('enforces auth + write-guard and executes delete-dates cleanly', async () => {
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const deletedIds: string[] = [];

    const fetchFn = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const urlStr = typeof url === 'string' ? url : url instanceof URL ? url.toString() : url.url;
      if (urlStr === 'https://www.tredict.com/api/decision') {
        const body = JSON.parse(String(init?.body || '{}'));
        return makeJsonResponse({ allowedToken: `allow_${body.requestToken}` });
      }
      const rpc = JSON.parse(String(init?.body || '{}'));
      const tool = rpc?.params?.name as string;
      const args = rpc?.params?.arguments || {};
      const wrap = (obj: unknown) =>
        makeJsonResponse({
          jsonrpc: '2.0',
          id: rpc.id,
          result: { content: [{ type: 'text', text: JSON.stringify(obj) }], structuredContent: obj },
        });
      if (tool === 'planned-workout-list') {
        return wrap({
          plannedWorkouts: [
            { id: 'pw_del_99', date: `${tomorrow}T18:00:00Z`, sportType: 'misc', subSportType: 'strength_training', title: 'Silinecek' },
          ],
        });
      }
      if (tool === 'calendar-change-ui') {
        return wrap({
          decisionUrl: 'https://www.tredict.com/api/decision',
          changes: [{ action: 'delete', requestToken: 'req_del', workoutId: 'pw_del_99' }],
        });
      }
      if (tool === 'delete-calendar-training') {
        deletedIds.push(args.workoutId);
        return wrap({ ok: true });
      }
      return wrap({ ok: true });
    });

    const gwShadow = createTestGateway({
      verifyAuth: makeApprovedAuth('usr_blocked'),
      fetchFn: fetchFn as typeof fetch,
    });
    const r403 = await gwShadow(
      new Request('https://v2.fitness.kantarci.io/api/tredict/delete-dates', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer approved-token',
          'X-Tredict-Token': 'tr_tok',
        },
        body: JSON.stringify({ dates: [tomorrow] }),
      })
    );
    expect(r403.status).toBe(403);

    const gw = createTestGateway({ fetchFn: fetchFn as typeof fetch });
    const r200 = await gw(
      new Request('https://v2.fitness.kantarci.io/api/tredict/delete-dates', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer approved-token',
          'X-Tredict-Token': 'tr_tok',
        },
        body: JSON.stringify({ dates: [tomorrow] }),
      })
    );
    expect(r200.status).toBe(200);
    expect(await r200.json()).toEqual({
      ok: true,
      provider: 'tredict_live_calendar',
      deletedCount: 1,
      deletedWorkoutIds: ['pw_del_99'],
    });
    expect(deletedIds).toEqual(['pw_del_99']);
  });

  it('enforces auth + write-guard and executes activity-update for Tredict and Intervals', async () => {
    const updatedCalls: Array<{ target: string; body: unknown }> = [];
    const fetchFn = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const urlStr = typeof url === 'string' ? url : url instanceof URL ? url.toString() : url.url;
      if (urlStr.includes('intervals.icu')) {
        const body = JSON.parse(String(init?.body || '{}'));
        updatedCalls.push({ target: 'intervals', body });
        return makeJsonResponse({ id: 'i777', ...body });
      }
      const rpc = JSON.parse(String(init?.body || '{}'));
      updatedCalls.push({ target: 'tredict', body: rpc?.params?.arguments });
      return makeJsonResponse({
        jsonrpc: '2.0',
        id: rpc.id,
        result: { content: [{ type: 'text', text: JSON.stringify({ ok: true }) }], structuredContent: { ok: true } },
      });
    });

    const gwShadow = createTestGateway({
      verifyAuth: makeApprovedAuth('usr_blocked'),
      fetchFn: fetchFn as typeof fetch,
    });
    const r403 = await gwShadow(
      new Request('https://v2.fitness.kantarci.io/api/tredict/activity-update', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer approved-token',
          'X-Tredict-Token': 'tr_tok',
        },
        body: JSON.stringify({ id: 'tr_1', title: 'Yeni' }),
      })
    );
    expect(r403.status).toBe(403);

    const gw = createTestGateway({ fetchFn: fetchFn as typeof fetch });
    const rIcu = await gw(
      new Request('https://v2.fitness.kantarci.io/api/tredict/activity-update', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer approved-token',
          'X-Intervals-Token': 'icu_tok',
        },
        body: JSON.stringify({ id: 'i777', title: 'ICU Yeni', notes: 'Not' }),
      })
    );
    expect(rIcu.status).toBe(200);

    const rTr = await gw(
      new Request('https://v2.fitness.kantarci.io/api/tredict/activity-update', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer approved-token',
          'X-Tredict-Token': 'tr_tok',
        },
        body: JSON.stringify({ id: 'tr_1', title: 'TR Yeni', notes: 'Not' }),
      })
    );
    expect(rTr.status).toBe(200);
    expect(updatedCalls).toEqual([
      { target: 'intervals', body: { name: 'ICU Yeni', description: 'Not' } },
      { target: 'tredict', body: { id: 'tr_1', activityId: 'tr_1', title: 'TR Yeni', notes: 'Not' } },
    ]);
  });

  it('rejects > 1 MiB JSON body with HTTP 413', async () => {
    const gw = createTestGateway();
    const oversizedPrompt = 'x'.repeat(1024 * 1024 + 512);

    const res = await gw(
      new Request('https://v2.fitness.kantarci.io/api/tredict/ai-generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer approved-token',
        },
        body: JSON.stringify({ prompt: oversizedPrompt }),
      })
    );

    expect(res.status).toBe(413);
    const data = await res.json();
    expect(data.ok).toBe(false);
  });

  it('rejects > 1 MiB ReadableStream without Content-Length and with spoofed small Content-Length with HTTP 413', async () => {
    const gw = createTestGateway();
    const makeOversizedStream = () =>
      new ReadableStream<Uint8Array>({
        start(controller) {
          const chunk = new Uint8Array(64 * 1024).fill(120); // 'x'
          for (let i = 0; i < 18; i++) {
            controller.enqueue(chunk);
          }
          controller.close();
        },
      });

    const reqWithoutLength = new Request('https://v2.fitness.kantarci.io/api/tredict/ai-generate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer approved-token',
      },
      body: makeOversizedStream(),
      duplex: 'half',
    } as RequestInit & { duplex: 'half' });

    const rNoLen = await gw(reqWithoutLength);
    expect(rNoLen.status).toBe(413);

    const reqSpoofedLength = new Request('https://v2.fitness.kantarci.io/api/tredict/ai-generate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': '10',
        Authorization: 'Bearer approved-token',
      },
      body: makeOversizedStream(),
      duplex: 'half',
    } as RequestInit & { duplex: 'half' });

    const rSpoofed = await gw(reqSpoofedLength);
    expect(rSpoofed.status).toBe(413);
  });

  it('rejects malformed JSON body with HTTP 400', async () => {
    const gw = createTestGateway();
    const res = await gw(
      new Request('https://v2.fitness.kantarci.io/api/tredict/ai-generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer approved-token',
        },
        body: '{not-valid-json',
      })
    );

    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ ok: false });
  });

  it('rejects invalid activity-update ID (e.g. path traversal) with HTTP 400 without calling upstream', async () => {
    const fetchFn = vi.fn();
    const gw = createTestGateway({ fetchFn: fetchFn as typeof fetch });

    const res = await gw(
      new Request('https://v2.fitness.kantarci.io/api/tredict/activity-update', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer approved-token',
          'X-Intervals-Token': 'icu_tok',
        },
        body: JSON.stringify({ id: 'i1/../../athlete/0', title: 'Hijack' }),
      })
    );

    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({
      ok: false,
      error: 'Geçersiz aktivite kimliği',
    });
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('maps push-workout lock timeout to HTTP 409', async () => {
    const store = createInMemoryLockStore();
    await store.tryAcquire('usr_allowed:tr_123456789012', 'other-instance', 60_000);
    const busyLock = createDistributedPushLock(store, {
      defaultMaxWaitMs: 30,
      pollIntervalMs: 5,
    });

    const fetchFn = vi.fn();
    const gw = createTestGateway({
      pushLock: busyLock,
      fetchFn: fetchFn as typeof fetch,
    });

    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const res = await gw(
      new Request('https://v2.fitness.kantarci.io/api/tredict/push-workout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer approved-token',
          'X-Tredict-Token': 'tr_123456789012',
        },
        body: JSON.stringify({
          planPayload: {
            planTrainings: [
              {
                calendarDate: tomorrow,
                structuredWorkout: { sportType: 'misc', subSportType: 'strength_training', title: 'Test', steps: [] },
              },
            ],
          },
        }),
      })
    );

    expect(res.status).toBe(409);
    const data = await res.json();
    expect(data).toMatchObject({ ok: false, layer: 'push-lock' });
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('fails closed with HTTP 503 when Firebase Admin is configured and default Firestore lock fails', async () => {
    const prevEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
    const prevKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY;

    try {
      process.env.FIREBASE_ADMIN_CLIENT_EMAIL = 'bad@test.iam.gserviceaccount.com';
      process.env.FIREBASE_ADMIN_PRIVATE_KEY = 'not-a-valid-pem-key';

      const fetchFn = vi.fn();
      const gw = createTestGateway({
        pushLock: undefined,
        fetchFn: fetchFn as typeof fetch,
      });

      const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
      const res = await gw(
        new Request('https://v2.fitness.kantarci.io/api/tredict/push-workout', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: 'Bearer approved-token',
            'X-Tredict-Token': 'tr_tok',
          },
          body: JSON.stringify({
            planPayload: {
              planTrainings: [
                {
                  calendarDate: tomorrow,
                  structuredWorkout: { sportType: 'misc', subSportType: 'strength_training', title: 'Test', steps: [] },
                },
              ],
            },
          }),
        })
      );

      expect(res.status).toBe(503);
      expect(await res.json()).toMatchObject({ ok: false, layer: 'push-lock' });
      expect(fetchFn).not.toHaveBeenCalled();
    } finally {
      if (prevEmail === undefined) delete process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
      else process.env.FIREBASE_ADMIN_CLIENT_EMAIL = prevEmail;
      if (prevKey === undefined) delete process.env.FIREBASE_ADMIN_PRIVATE_KEY;
      else process.env.FIREBASE_ADMIN_PRIVATE_KEY = prevKey;
    }
  });

  it('passes ttlMs: 120_000 to distributedPushLock on push-workout', async () => {
    const withLockSpy = vi.fn(
      async (_key: string, fn: () => Promise<unknown>, _options?: unknown) => fn()
    );
    const gw = createTestGateway({
      pushLock: {
        withLock: withLockSpy as NonNullable<GatewayDeps['pushLock']>['withLock'],
      },
    });

    const res = await gw(
      new Request('https://v2.fitness.kantarci.io/api/tredict/push-workout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer approved-token',
          'X-Tredict-Token': 'tr_tok',
        },
        body: JSON.stringify({ planPayload: {} }),
      })
    );

    expect(res.status).toBe(400);
    expect(withLockSpy).toHaveBeenCalledTimes(1);
    expect(withLockSpy.mock.calls[0]?.[2]).toEqual({ ttlMs: 120_000 });
  });

  it('keeps strength workouts like "Dambıl Row" and "Renegade Row" as strength instead of indoor_rowing', () => {
    expect(getCanonicalSportCategory('misc', 'strength_training', 'Dambıl Row')).toBe('strength');
    expect(getCanonicalSportCategory('misc', '', 'Dambıl Row')).toBe('strength');
    expect(getCanonicalSportCategory('misc', '', 'Renegade Row & Core')).toBe('strength');
    expect(getCanonicalSportCategory('misc', 'strength_training', 'Kapalı Alan Kürek Isınma')).toBe('strength');
    expect(getCanonicalSportCategory('misc', '', 'Kapalı Alan Kürek')).toBe('indoor_rowing');
    expect(getCanonicalSportCategory('misc', 'indoor_rowing', 'Indoor Rowing')).toBe('indoor_rowing');
  });
});
