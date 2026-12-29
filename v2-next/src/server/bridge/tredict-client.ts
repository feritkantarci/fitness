const TREDICT_MCP_URL = 'https://www.tredict.com/api/mcp/v2';
const INTERVALS_BASE_URL = 'https://intervals.icu/api/v1';

const TR_MONTHS_SHORT = [
  'Oca',
  'Şub',
  'Mar',
  'Nis',
  'May',
  'Haz',
  'Tem',
  'Ağu',
  'Eyl',
  'Eki',
  'Kas',
  'Ara',
] as const;

export class BridgeHttpError extends Error {
  statusCode: number;
  layer: string;

  constructor(message: string, statusCode = 500, layer = 'vercel-gateway') {
    super(message);
    this.name = 'BridgeHttpError';
    this.statusCode = statusCode;
    this.layer = layer;
  }
}

export interface TredictClient {
  callTool(toolName: string, args?: Record<string, unknown>): Promise<Record<string, unknown>>;
}

export interface PlannedWorkoutEntry {
  id: string;
  date: string;
  sportType: string;
  subSportType: string;
  title: string;
  notes: string;
  activityId: string | null;
}

export interface PlanTrainingItem {
  calendarDate?: string;
  structuredWorkout?: Record<string, unknown>;
}

export function parseTzOffsetMinutes(raw: string | null | undefined): number {
  if (raw === null || raw === undefined || raw === '') return -180;
  const n = Number(raw);
  if (!Number.isFinite(n)) return -180;
  return Math.max(-840, Math.min(840, Math.round(n)));
}

export function getClientNowParts(tzOffsetMinutes = -180): { dateStr: string; minutes: number } {
  const shifted = new Date(Date.now() - tzOffsetMinutes * 60_000);
  const dateStr = shifted.toISOString().slice(0, 10);
  const minutes = shifted.getUTCHours() * 60 + shifted.getUTCMinutes();
  return { dateStr, minutes };
}

export function addDaysToIsoDate(isoDate: string, deltaDays: number): string {
  const [y, m, d] = String(isoDate).split('-').map(Number);
  const dt = new Date(Date.UTC(y || 1970, (m || 1) - 1, d || 1) + deltaDays * 86_400_000);
  return dt.toISOString().slice(0, 10);
}

export function extractCanonicalDate(pwDate: unknown, tzOffsetMinutes = -180): string {
  if (!pwDate) return '';
  const str = String(pwDate).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  if (str.includes('T')) {
    const dt = new Date(str);
    if (!Number.isNaN(dt.getTime())) {
      const localDt = new Date(dt.getTime() - tzOffsetMinutes * 60_000);
      return localDt.toISOString().slice(0, 10);
    }
  }
  return str.slice(0, 10);
}

export function stripWorkoutTitleDate(title: unknown): string {
  if (!title) return '';
  let t = String(title).trim();
  const prefixRegex =
    /^(\d{1,2}\s+(?:Oca|Şub|Mar|Nis|May|Haz|Tem|Ağu|Eyl|Eki|Kas|Ara)|\d{1,2}[./]\d{1,2}(?:[./]\d{2,4})?|\d{4}-\d{2}-\d{2})\s*([•\-\–:]\s*)?/i;
  t = t.replace(prefixRegex, '').trim();
  t = t.replace(/\s*\(\s*\d{4}-\d{2}-\d{2}\s*\)\s*$/g, '');
  t = t.replace(
    /\s*\(\s*\d{1,2}\s+(?:Oca|Şub|Mar|Nis|May|Haz|Tem|Ağu|Eyl|Eki|Kas|Ara)\s*\)\s*$/gi,
    ''
  );
  t = t.replace(/\s*\(\s*\d{1,2}[./]\d{1,2}(?:[./]\d{2,4})?\s*\)\s*$/g, '');
  return t.trim();
}

export function formatWorkoutTitleWithDate(rawTitle: unknown, dateStr?: unknown): string {
  let title = String(rawTitle || 'Çelik Kodu Antrenmanı').trim();
  if (!dateStr) return title;

  let m = 1;
  let d = 1;
  if (typeof dateStr === 'string' && /^\d{4}-\d{2}-\d{2}/.test(dateStr)) {
    const parts = dateStr.slice(0, 10).split('-');
    m = parseInt(parts[1] ?? '1', 10);
    d = parseInt(parts[2] ?? '1', 10);
  } else if (dateStr instanceof Date && !Number.isNaN(dateStr.getTime())) {
    m = dateStr.getMonth() + 1;
    d = dateStr.getDate();
  } else {
    return title;
  }

  const monthName = TR_MONTHS_SHORT[(m || 1) - 1] ?? '';
  const datePrefix = `${d} ${monthName}`;

  title = stripWorkoutTitleDate(title);
  if (!title || title.toLowerCase() === 'çelik kodu') {
    title = 'Güç Seansı';
  }

  return `${datePrefix} • ${title}`;
}

export function getCanonicalSportCategory(
  sportType: unknown,
  subSportType: unknown,
  title = '',
  notes = ''
): 'walking' | 'indoor_rowing' | 'treadmill' | 'strength' {
  const sp = String(sportType || '').toLowerCase();
  const sub = String(subSportType || '').toLowerCase();
  const text = `${title} ${notes}`.toLowerCase();
  if (sub === 'strength_training') {
    return 'strength';
  }
  if (sub === 'walking' || sp === 'walking' || /yürüyüş|yuruyus|walk/i.test(text)) {
    return 'walking';
  }
  if (
    sub === 'indoor_rowing' ||
    sub === 'rowing' ||
    sp === 'rowing' ||
    /\b(indoor[_\s-]*rowing?|kürek|kurek|cond_indoor_row)\b/i.test(text)
  ) {
    return 'indoor_rowing';
  }
  if (sub === 'treadmill' || sp === 'running' || /koşu|kosu|run|treadmill/i.test(text)) {
    return 'treadmill';
  }
  return 'strength';
}

function getIntervalsAuthHeader(token: string): string {
  return 'Basic ' + Buffer.from(`API_KEY:${token}`).toString('base64');
}

export async function callIntervalsApi(
  endpoint: string,
  method = 'GET',
  bodyObj: unknown = null,
  token = '',
  fetchFn: typeof fetch = globalThis.fetch
): Promise<unknown> {
  if (!token) {
    throw new BridgeHttpError('Intervals.icu API anahtarı bulunamadı.', 401, 'intervals-upstream');
  }

  const headers: Record<string, string> = {
    Authorization: getIntervalsAuthHeader(token),
    Accept: 'application/json',
  };
  const opts: RequestInit = {
    method,
    headers,
    signal: AbortSignal.timeout(20_000),
  };

  if (bodyObj !== null) {
    headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(bodyObj);
  }

  const res = await fetchFn(`${INTERVALS_BASE_URL}${endpoint}`, opts);
  const text = await res.text();
  if (!res.ok) {
    throw new BridgeHttpError(
      `Intervals.icu HTTP ${res.status}: ${text.slice(0, 240)}`,
      res.status,
      'intervals-upstream'
    );
  }

  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return { raw: text };
  }
}

function unwrapMcpPayload(payload: Record<string, unknown> | undefined): Record<string, unknown> {
  const rpcErr = payload?.error as { message?: string } | undefined;
  if (rpcErr) {
    throw new BridgeHttpError(rpcErr.message || 'Tredict MCP error', 502, 'tredict-upstream');
  }

  const result = (payload?.result ?? payload ?? {}) as Record<string, unknown>;
  const content = Array.isArray(result.content) ? result.content : [];
  const firstContent = content[0] as { text?: unknown } | undefined;
  const contentText = typeof firstContent?.text === 'string' ? firstContent.text : undefined;
  const sc = result.structuredContent;
  const isErr = Boolean(result.isError);

  if (typeof contentText === 'string') {
    try {
      const parsed = JSON.parse(contentText) as Record<string, unknown> | null;
      if (parsed && typeof parsed === 'object') {
        if (sc !== undefined) parsed.structuredContent = sc;
        if (isErr) parsed.isError = true;
        return parsed;
      }
      return { rawText: contentText, structuredContent: sc, isError: isErr };
    } catch {
      return { rawText: contentText, structuredContent: sc, isError: isErr };
    }
  }

  return result;
}

export function createTredictClient(
  token: string,
  fetchFn: typeof fetch = globalThis.fetch
): TredictClient {
  let sessionId: string | null = null;
  let rpcSeq = 1;

  const callOnce = async (
    toolName: string,
    args: Record<string, unknown> = {}
  ): Promise<Record<string, unknown>> => {
    const id = rpcSeq++;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      Authorization: `Bearer ${token}`,
    };
    if (sessionId) {
      headers['mcp-session-id'] = sessionId;
    }

    const res = await fetchFn(TREDICT_MCP_URL, {
      method: 'POST',
      headers,
      signal: AbortSignal.timeout(25_000),
      body: JSON.stringify({
        jsonrpc: '2.0',
        id,
        method: 'tools/call',
        params: { name: toolName, arguments: args },
      }),
    });

    const sid = res.headers.get('mcp-session-id');
    if (sid) sessionId = sid;

    const text = await res.text();
    if (!res.ok) {
      const status = res.status === 401 || res.status === 403 ? res.status : 502;
      throw new BridgeHttpError(
        `Tredict HTTP ${res.status}: ${text.slice(0, 240)}`,
        status,
        'tredict-upstream'
      );
    }

    const ct = res.headers.get('content-type') || '';
    let payload: Record<string, unknown> | undefined;

    if (ct.includes('text/event-stream')) {
      const payloads: Array<Record<string, unknown>> = [];
      for (const line of text.split(/\r?\n/)) {
        if (line.startsWith('data:')) {
          const s = line.slice(5).trim();
          if (s) {
            try {
              payloads.push(JSON.parse(s) as Record<string, unknown>);
            } catch {
              // ignore non-JSON SSE frames
            }
          }
        }
      }
      payload = payloads.find((p) => p.id === id) ?? payloads[payloads.length - 1];
    } else {
      payload = JSON.parse(text) as Record<string, unknown>;
    }

    return unwrapMcpPayload(payload);
  };

  return {
    async callTool(toolName: string, args: Record<string, unknown> = {}) {
      if (!token) {
        throw new BridgeHttpError('Tredict API anahtarı bulunamadı.', 401, 'tredict-upstream');
      }
      try {
        return await callOnce(toolName, args);
      } catch (err) {
        if (err instanceof BridgeHttpError && (err.statusCode === 401 || err.statusCode === 403)) {
          throw err;
        }
        sessionId = null;
        return await callOnce(toolName, args);
      }
    },
  };
}

export function parsePlannedWorkoutListResponse(pwList: unknown): PlannedWorkoutEntry[] {
  const obj = (pwList && typeof pwList === 'object' ? pwList : {}) as Record<string, unknown>;
  const directArray =
    (Array.isArray(obj.plannedWorkouts) && obj.plannedWorkouts) ||
    (Array.isArray(pwList) && pwList) ||
    (Array.isArray(obj.trainings) && obj.trainings) ||
    (Array.isArray(obj.workouts) && obj.workouts) ||
    (Array.isArray(obj.items) && obj.items) ||
    null;

  if (directArray) {
    return directArray as PlannedWorkoutEntry[];
  }

  const rawText = typeof obj.rawText === 'string' ? obj.rawText : '';
  const textToParse = (
    rawText.includes('----') ? (rawText.split('----').pop() ?? '') : rawText
  ).trim();
  const lines = textToParse
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const headerLine = lines[0] ?? '';
  const headers = headerLine.split(',').map((h) => h.trim());
  const idxMap: Record<string, number> = {};
  headers.forEach((h, i) => {
    idxMap[h] = i;
  });

  const results: PlannedWorkoutEntry[] = [];
  for (let i = 1; i < lines.length; i++) {
    const row = lines[i] ?? '';
    const cols = row.split(',');
    const id = (cols[idxMap.id ?? 0] ?? '').trim();
    const date = (cols[idxMap.date ?? 1] ?? '').trim();
    const sportType = (cols[idxMap.sportType ?? 4] ?? 'misc').trim();
    const title = (cols[idxMap.title ?? 5] ?? '').trim();
    const notesStart = idxMap.notes ?? 6;
    const execIdx = idxMap.executedTrainingId;
    const notesEnd = execIdx !== undefined && execIdx > notesStart ? execIdx : cols.length;
    const notes = cols.slice(notesStart, notesEnd).join(',').trim();
    const executedTrainingId = execIdx !== undefined ? (cols[execIdx] ?? '').trim() : '';

    if (!id || !date) continue;

    const textBlob = `${title} ${notes}`;
    let subSportType = 'strength_training';
    if (/\b(indoor[_\s-]*rowing?|kürek|kurek|cond_indoor_row)\b/i.test(textBlob)) {
      subSportType = 'indoor_rowing';
    } else if (/yürüyüş|yuruyus|walk|cond_walking/i.test(textBlob)) {
      subSportType = 'walking';
    } else if (sportType === 'running' || /koşu|kosu|run|treadmill|cond_running/i.test(textBlob)) {
      subSportType = 'treadmill';
    }

    results.push({
      id,
      date,
      sportType,
      subSportType,
      title,
      notes,
      activityId: executedTrainingId || null,
    });
  }
  return results;
}

export function unwrapMcpJsonEntity(resObj: Record<string, unknown>): Record<string, unknown> {
  let obj: Record<string, unknown> = resObj;
  if (typeof resObj?.rawText === 'string' && resObj.rawText.includes('----')) {
    const jsonPart = (resObj.rawText.split('----').pop() ?? '').trim();
    try {
      const parsed = JSON.parse(jsonPart) as Record<string, unknown> | null;
      if (parsed && typeof parsed === 'object') {
        obj = parsed;
      }
    } catch {
      // keep original obj
    }
  }
  if (
    obj?.structuredContent &&
    typeof obj.structuredContent === 'object' &&
    !obj._id &&
    !obj.id
  ) {
    return obj.structuredContent as Record<string, unknown>;
  }
  return obj;
}

interface PlannedStepFlat {
  note: string;
  exerciseCategory: string | null;
  exerciseName: string | null;
  plannedReps: number | null;
  plannedWeight: number;
}

function expandPlannedWorkoutActiveSteps(plannedObj: Record<string, unknown>): PlannedStepFlat[] {
  const sw =
    (plannedObj.structuredWorkout as Record<string, unknown> | undefined) ??
    ((plannedObj.planTraining as Record<string, unknown> | undefined)?.structuredWorkout as
      | Record<string, unknown>
      | undefined) ??
    plannedObj;
  const groups = Array.isArray(sw?.steps) ? sw.steps : [];
  const flat: PlannedStepFlat[] = [];

  const collectStep = (st: unknown, repsFallback = 1) => {
    if (!st || typeof st !== 'object') return;
    const rec = st as Record<string, unknown>;
    const isRepeat = rec.type === 'WorkoutRepeatStep' || rec.stepType === 'repeat';
    const hasChildSteps = Array.isArray(rec.steps);
    if (
      (isRepeat || (hasChildSteps && !rec.exerciseCategory && !rec.note && !rec.description)) &&
      hasChildSteps
    ) {
      const count = Math.max(1, Number(rec.repeatValue || rec.repetitions || repsFallback || 1));
      for (let r = 0; r < count; r++) {
        (rec.steps as unknown[]).forEach((inner) => collectStep(inner, 1));
      }
      return;
    }

    const intensity = String(rec.intensity || '').toUpperCase();
    if (intensity === 'REST' || rec.stepType === 'rest' || rec.stepType === 'recovery') return;

    const stepNote = String(rec.description || rec.note || '').trim();
    if (stepNote || rec.exerciseCategory || rec.exerciseName) {
      flat.push({
        note: stepNote,
        exerciseCategory: rec.exerciseCategory
          ? String(rec.exerciseCategory).toLowerCase()
          : null,
        exerciseName: rec.exerciseName ? String(rec.exerciseName).toLowerCase() : null,
        plannedReps: Number(rec.durationValue || rec.exerciseRepetitions || rec.duration || 0) || null,
        plannedWeight: Number(rec.weightValue || rec.exerciseWeight || 0) || 0,
      });
    }
  };

  groups.forEach((g) => collectStep(g, 1));
  return flat;
}

export function hydrateRoundsWithPlannedWorkout(
  rounds: Array<Record<string, unknown>>,
  plannedObj: Record<string, unknown> | null | undefined
): Array<Record<string, unknown>> {
  if (!Array.isArray(rounds) || rounds.length === 0 || !plannedObj) return rounds;
  const hasIdTags = rounds.some((r) => /\[id:[a-z0-9_]+\]/i.test(String(r?.note || '')));
  if (hasIdTags) return rounds;

  const plannedSteps = expandPlannedWorkoutActiveSteps(plannedObj);
  if (!plannedSteps.length) return rounds;

  const activeIndices: number[] = [];
  rounds.forEach((r, idx) => {
    if (!r || typeof r !== 'object') return;
    if (r.setType === 'rest') return;
    if (r.setType === 'active' || r.exerciseCategory || r.repetitions || r.weight) {
      activeIndices.push(idx);
    }
  });
  if (!activeIndices.length) return rounds;

  const cloned = rounds.map((r) => (r && typeof r === 'object' ? { ...r } : r));
  let pCursor = 0;

  activeIndices.forEach((roundIdx, aIdx) => {
    const r = cloned[roundIdx];
    if (!r) return;
    const rName = r.exerciseName ? String(r.exerciseName).toLowerCase() : '';
    const rCat = r.exerciseCategory ? String(r.exerciseCategory).toLowerCase() : '';
    let mapped: PlannedStepFlat | null = null;

    if (rName) {
      for (let j = pCursor; j < plannedSteps.length; j++) {
        const candidate = plannedSteps[j];
        if (candidate && candidate.exerciseName === rName) {
          mapped = candidate;
          pCursor = j + 1;
          break;
        }
      }
    }

    if (!mapped && pCursor < plannedSteps.length && aIdx < plannedSteps.length) {
      const candidate = plannedSteps[aIdx];
      const isTinyTrailingTap = Number(r.duration || 0) < 4 && !r.repetitions && !r.weight;
      if (
        candidate &&
        !isTinyTrailingTap &&
        (!rName || !candidate.exerciseName || candidate.exerciseCategory === rCat)
      ) {
        mapped = candidate;
        pCursor = Math.max(pCursor, aIdx + 1);
      }
    }

    if (mapped && mapped.note && !/\[id:[a-z0-9_]+\]/i.test(String(r.note || ''))) {
      r.note = mapped.note;
      if (!r.exerciseCategory && mapped.exerciseCategory) {
        r.exerciseCategory = mapped.exerciseCategory;
      }
      if (!r.exerciseName && mapped.exerciseName) {
        r.exerciseName = mapped.exerciseName;
      }
    }
  });

  return cloned;
}

interface DecisionChange {
  action?: string;
  requestToken?: string;
  workoutId?: string;
}

function isValidDecisionUrl(rawUrl: unknown): rawUrl is string {
  if (typeof rawUrl !== 'string' || !rawUrl) return false;
  try {
    const parsed = new URL(rawUrl);
    return (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'www.tredict.com' || parsed.hostname === 'tredict.com')
    );
  } catch {
    return false;
  }
}

export async function confirmAndDeleteCalendarBatch(
  tredict: TredictClient,
  deleteIds: string[],
  fetchFn: typeof fetch = globalThis.fetch
): Promise<string[]> {
  const deleted: string[] = [];
  for (let i = 0; i < deleteIds.length; i += 3) {
    const batch = deleteIds.slice(i, i + 3);
    const uiRes = await tredict.callTool('calendar-change-ui', {
      addTrainings: [],
      deleteWorkoutIds: batch,
    });
    const sc = uiRes?.structuredContent as
      | { decisionUrl?: string; changes?: DecisionChange[] }
      | undefined;
    if (!sc?.decisionUrl || !Array.isArray(sc.changes)) continue;
    if (!isValidDecisionUrl(sc.decisionUrl)) {
      throw new BridgeHttpError('Geçersiz Tredict karar adresi.', 502, 'tredict-upstream');
    }

    for (const chg of sc.changes) {
      if (chg.action !== 'delete' || !chg.requestToken || !chg.workoutId) continue;
      const decRes = await fetchFn(sc.decisionUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(15_000),
        body: JSON.stringify({ requestToken: chg.requestToken, decision: 'confirm' }),
      });
      if (!decRes.ok) {
        const errText = await decRes.text().catch(() => '');
        throw new BridgeHttpError(
          `Tredict karar servisi HTTP ${decRes.status}: ${errText.slice(0, 160)}`,
          502,
          'tredict-upstream'
        );
      }
      const dec = (await decRes.json()) as { allowedToken?: string } | null;
      if (dec?.allowedToken) {
        await tredict.callTool('delete-calendar-training', {
          workoutId: chg.workoutId,
          allowedToken: dec.allowedToken,
        });
        deleted.push(chg.workoutId);
      }
    }
  }
  return deleted;
}

function stripExerciseNameFromSteps(steps: unknown[], targetName: string): void {
  for (const step of steps) {
    if (!step || typeof step !== 'object') continue;
    const rec = step as Record<string, unknown>;
    if (rec.exerciseName === targetName) {
      delete rec.exerciseName;
    }
    if (Array.isArray(rec.steps)) {
      stripExerciseNameFromSteps(rec.steps, targetName);
    }
  }
}

export async function addTredictStrengthTrainingsToLiveCalendar(
  tredict: TredictClient,
  planTrainings: PlanTrainingItem[],
  tzOffsetMinutes: number,
  fetchFn: typeof fetch = globalThis.fetch
): Promise<unknown[]> {
  const validItems = (Array.isArray(planTrainings) ? planTrainings : []).filter(
    (t): t is Required<Pick<PlanTrainingItem, 'structuredWorkout'>> & PlanTrainingItem =>
      Boolean(t && t.structuredWorkout)
  );
  if (!validItems.length) return [];

  const { dateStr: todayStr, minutes: nowMinutes } = getClientNowParts(tzOffsetMinutes);
  const byDateAndType = new Map<
    string,
    { calendarDate: string; category: string; structuredWorkout: Record<string, unknown> }
  >();

  for (const item of validItems) {
    const calDate =
      item.calendarDate && /^\d{4}-\d{2}-\d{2}$/.test(item.calendarDate)
        ? item.calendarDate
        : todayStr;
    if (calDate < todayStr) continue;
    const sw = item.structuredWorkout;
    const cat = getCanonicalSportCategory(
      sw.sportType,
      sw.subSportType,
      String(sw.title || ''),
      String(sw.notes || '')
    );
    byDateAndType.set(`${calDate}__${cat}`, {
      calendarDate: calDate,
      category: cat,
      structuredWorkout: sw,
    });
  }

  const normalizedItems = Array.from(byDateAndType.values());
  if (!normalizedItems.length) return [];

  const existingByDate: Record<string, string[]> = {};
  try {
    const startIso = `${todayStr}T00:00:00Z`;
    const endD = `${addDaysToIsoDate(todayStr, 21)}T23:59:59Z`;
    const pwList = await tredict.callTool('planned-workout-list', {
      startDate: startIso,
      endDate: endD,
    });
    for (const pw of parsePlannedWorkoutListResponse(pwList)) {
      if (pw && pw.id && pw.date && !pw.activityId) {
        const dKey = extractCanonicalDate(pw.date, tzOffsetMinutes);
        const cat = getCanonicalSportCategory(pw.sportType, pw.subSportType, pw.title, pw.notes);
        const typeKey = `${dKey}__${cat}`;
        if (!existingByDate[typeKey]) existingByDate[typeKey] = [];
        existingByDate[typeKey].push(pw.id);
      }
    }
  } catch {
    // Non-fatal pre-cleanup listing failure
  }

  const pushSingleTraining = async (
    calDate: string,
    sw: Record<string, unknown>,
    deleteIds: string[] = [],
    retryStripExercise = ''
  ): Promise<unknown> => {
    const workoutClone = JSON.parse(JSON.stringify(sw)) as Record<string, unknown>;
    if (calDate && workoutClone.title) {
      workoutClone.title = formatWorkoutTitleWithDate(workoutClone.title, calDate);
    }
    if (retryStripExercise && Array.isArray(workoutClone.steps)) {
      stripExerciseNameFromSteps(workoutClone.steps, retryStripExercise);
    }

    if (deleteIds.length > 0) {
      try {
        await confirmAndDeleteCalendarBatch(tredict, deleteIds, fetchFn);
      } catch {
        // Continue pushing even if cleanup of old planned workout fails
      }
    }

    const uiRes = await tredict.callTool('calendar-change-ui', {
      addTrainings: [{ calendarDate: calDate, title: workoutClone.title }],
      deleteWorkoutIds: [],
    });
    const sc = uiRes?.structuredContent as
      | { decisionUrl?: string; changes?: DecisionChange[] }
      | undefined;

    if (!sc || !isValidDecisionUrl(sc.decisionUrl) || !Array.isArray(sc.changes) || !sc.changes.length) {
      throw new BridgeHttpError(
        typeof uiRes?.rawText === 'string' && uiRes.rawText
          ? uiRes.rawText
          : 'Tredict takvim onay jetonu alınamadı.',
        502,
        'tredict-upstream'
      );
    }

    const tokens: Array<{ action?: string; allowedToken: string; workoutId?: string }> = [];
    for (const chg of sc.changes) {
      if (!chg.requestToken) continue;
      const decResp = await fetchFn(sc.decisionUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(15_000),
        body: JSON.stringify({ requestToken: chg.requestToken, decision: 'confirm' }),
      });
      if (!decResp.ok) {
        const errText = await decResp.text().catch(() => '');
        throw new BridgeHttpError(
          `Tredict karar servisi HTTP ${decResp.status}: ${errText.slice(0, 160)}`,
          502,
          'tredict-upstream'
        );
      }
      const decRes = (await decResp.json()) as { allowedToken?: string } | null;
      if (decRes?.allowedToken) {
        tokens.push({
          action: chg.action,
          allowedToken: decRes.allowedToken,
          workoutId: chg.workoutId,
        });
      }
    }

    const addTokenObj = tokens.find((t) => t.action === 'add');
    if (!addTokenObj) {
      throw new BridgeHttpError(
        'Tredict takvim ekleme onay kodu üretilemedi.',
        502,
        'tredict-upstream'
      );
    }

    const defaultTime = workoutClone.subSportType === 'strength_training' ? 1080 : 1140;
    const safePlanTime =
      calDate === todayStr ? Math.min(1435, Math.max(defaultTime, nowMinutes + 15)) : defaultTime;

    const addRes = await tredict.callTool('add-plan-training', {
      calendarDate: calDate,
      allowedToken: addTokenObj.allowedToken,
      planTraining: {
        time: safePlanTime,
        structuredWorkout: workoutClone,
      },
    });

    if (addRes?.isError && typeof addRes?.rawText === 'string') {
      const badExMatch = addRes.rawText.match(/Unknown exerciseName '([^']+)'/);
      if (badExMatch?.[1] && !retryStripExercise) {
        return pushSingleTraining(calDate, workoutClone, [], badExMatch[1]);
      }
      throw new BridgeHttpError(addRes.rawText, 502, 'tredict-upstream');
    }

    return addRes?.structuredContent ?? addRes;
  };

  const createdWorkouts: unknown[] = [];
  for (const item of normalizedItems) {
    const typeKey = `${item.calendarDate}__${item.category}`;
    const delIds = existingByDate[typeKey] ?? [];
    const resItem = await pushSingleTraining(item.calendarDate, item.structuredWorkout, delIds);
    createdWorkouts.push(resItem);
  }
  return createdWorkouts;
}

export async function deleteTredictStrengthTrainingsByDates(
  tredict: TredictClient,
  dates: string[] = [],
  deleteAllFuture = false,
  subSportTypes: string[] = [],
  tzOffsetMinutes = -180,
  fetchFn: typeof fetch = globalThis.fetch
): Promise<string[]> {
  const { dateStr: todayStr } = getClientNowParts(tzOffsetMinutes);
  const startIso = `${todayStr}T00:00:00Z`;
  const endIso = `${addDaysToIsoDate(todayStr, 28)}T23:59:59Z`;
  const dateSet = new Set((dates || []).map((d) => String(d).slice(0, 10)));
  const subTypeSet = new Set(
    Array.isArray(subSportTypes) ? subSportTypes.map((s) => String(s).toLowerCase()) : []
  );

  const pwList = await tredict.callTool('planned-workout-list', {
    startDate: startIso,
    endDate: endIso,
  });
  const targetWorkoutIds: string[] = [];

  for (const pw of parsePlannedWorkoutListResponse(pwList)) {
    if (!pw || !pw.id || !pw.date || pw.activityId) continue;
    const dKey = extractCanonicalDate(pw.date, tzOffsetMinutes);
    const matchesDate = deleteAllFuture ? dKey >= todayStr : dateSet.has(dKey);
    const pwCat = getCanonicalSportCategory(pw.sportType, pw.subSportType, pw.title, pw.notes);
    const matchesSubType =
      subTypeSet.size === 0 ||
      subTypeSet.has(pwCat) ||
      subTypeSet.has(String(pw.subSportType || '').toLowerCase());
    if (matchesDate && matchesSubType && dKey >= todayStr) {
      targetWorkoutIds.push(pw.id);
    }
  }

  if (!targetWorkoutIds.length) return [];
  return confirmAndDeleteCalendarBatch(tredict, targetWorkoutIds, fetchFn);
}

function pickNum(...vals: unknown[]): number | null {
  for (const v of vals) {
    if (v === null || v === undefined || v === '') continue;
    const n = Number(v);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

export function normalizeTredictActivitySummary(
  detObj: Record<string, unknown>
): Record<string, unknown> {
  const s =
    detObj && detObj.summary && typeof detObj.summary === 'object'
      ? (detObj.summary as Record<string, unknown>)
      : {};
  const d = detObj && typeof detObj === 'object' ? detObj : {};

  const duration = pickNum(s.duration, s.durationMoving, d.duration, d.movingDuration);
  const durationTotal = pickNum(s.durationTotal, d.durationTotal, d.elapsedDuration, duration);
  const durationPaused = pickNum(
    s.durationPaused,
    d.durationPaused,
    durationTotal !== null && duration !== null && durationTotal > duration
      ? durationTotal - duration
      : null
  );
  const distance = pickNum(s.distance, s.totalDistance, d.distance);
  const pace = pickNum(s.pace, s.averagePace, s.avgPace, d.pace);
  const paceMax = pickNum(s.paceMax, s.maxPace, s.bestPace, d.paceMax);
  const rawSpeed = pickNum(s.speed, s.averageSpeed, s.avgSpeed, d.speed);
  const rawSpeedMax = pickNum(s.speedMax, s.maxSpeed, d.speedMax);
  const cadence = pickNum(
    s.cadence,
    s.averageCadence,
    s.avgCadence,
    s.averageRunCadenceInStepsPerMinute,
    d.cadence
  );
  const cadenceMax = pickNum(
    s.cadenceMax,
    s.maxCadence,
    s.maxRunCadenceInStepsPerMinute,
    d.cadenceMax
  );
  const rawSteps = pickNum(s.steps, s.totalSteps, d.steps, d.totalSteps);
  const computedSteps =
    rawSteps !== null
      ? Math.round(rawSteps)
      : cadence && duration
        ? Math.round((cadence * duration) / 60)
        : null;
  const rawStride = pickNum(s.strideLength, s.avgStrideLength, d.strideLength);
  const computedStride =
    rawStride !== null
      ? rawStride
      : distance && computedSteps && computedSteps > 0
        ? Math.round((distance / computedSteps) * 100) / 100
        : null;

  const out: Record<string, unknown> = { ...s };
  if (duration !== null) out.duration = duration;
  if (durationTotal !== null) out.durationTotal = durationTotal;
  if (durationPaused !== null) out.durationPaused = durationPaused;
  if (distance !== null) out.distance = distance;

  const cal = pickNum(s.calories, d.calories);
  if (cal !== null) out.calories = cal;
  const hrAvg = pickNum(s.heartrate, s.averageHR, s.avgHeartrate, d.heartrate);
  if (hrAvg !== null) out.heartrate = hrAvg;
  const hrMax = pickNum(s.heartrateMax, s.maxHR, d.heartrateMax);
  if (hrMax !== null) out.heartrateMax = hrMax;
  const hrMin = pickNum(s.heartrateMin, s.minHR, d.heartrateMin);
  if (hrMin !== null) out.heartrateMin = hrMin;
  const hrRest = pickNum(s.heartrateResting, s.restingHr, d.heartrateResting);
  if (hrRest !== null) out.heartrateResting = hrRest;
  if (pace !== null) out.pace = pace;
  if (paceMax !== null) out.paceMax = paceMax;
  if (rawSpeed !== null) out.speed = rawSpeed;
  if (rawSpeedMax !== null) out.speedMax = rawSpeedMax;
  if (cadence !== null) out.cadence = cadence;
  if (cadenceMax !== null) out.cadenceMax = cadenceMax;
  if (computedSteps !== null) out.steps = computedSteps;
  if (computedStride !== null) out.strideLength = computedStride;

  const ascent = pickNum(s.ascent, s.elevationGain, s.totalAscent, d.ascent, d.elevationGain);
  if (ascent !== null) out.ascent = ascent;
  const descent = pickNum(s.descent, s.elevationLoss, s.totalDescent, d.descent, d.elevationLoss);
  if (descent !== null) out.descent = descent;
  const altMin = pickNum(s.altitudeMin, s.minElevation, d.altitudeMin);
  if (altMin !== null) out.altitudeMin = altMin;
  const altMax = pickNum(s.altitudeMax, s.maxElevation, d.altitudeMax);
  if (altMax !== null) out.altitudeMax = altMax;
  const power = pickNum(s.power, s.avgPower, d.power);
  if (power !== null) out.power = power;
  const powerMax = pickNum(s.powerMax, s.maxPower, d.powerMax);
  if (powerMax !== null) out.powerMax = powerMax;
  const resp = pickNum(s.respirationRate, s.avgRespirationRate, d.respirationRate);
  if (resp !== null) out.respirationRate = resp;
  const temp = pickNum(s.temperature, s.avgTemperature, d.temperature);
  if (temp !== null) out.temperature = temp;
  const load = pickNum(s.trainingLoad, s.activityTrainingLoad, d.trainingLoad);
  if (load !== null) out.trainingLoad = load;
  const teAero = pickNum(s.trainingEffectAerobic, s.aerobicTrainingEffect, d.trainingEffectAerobic);
  if (teAero !== null) out.trainingEffectAerobic = teAero;
  const teAnaero = pickNum(
    s.trainingEffectAnaerobic,
    s.anaerobicTrainingEffect,
    d.trainingEffectAnaerobic
  );
  if (teAnaero !== null) out.trainingEffectAnaerobic = teAnaero;
  const vo2 = pickNum(s.vo2max, s.vO2MaxValue, d.vo2max);
  if (vo2 !== null) out.vo2max = vo2;

  return out;
}

export function isSupportedWatchActivity(
  sp: unknown,
  sub: unknown,
  title: unknown = '',
  hasPlannedMatch = false
): boolean {
  if (hasPlannedMatch) return true;
  const spLow = String(sp || '').toLowerCase();
  const subLow = String(sub || '').toLowerCase();
  const titleLow = String(title || '').toLowerCase();
  return (
    subLow === 'strength_training' ||
    subLow === 'indoor_rowing' ||
    subLow === 'rowing' ||
    subLow === 'walking' ||
    subLow === 'hiking' ||
    subLow === 'casual_walking' ||
    subLow === 'speed_walking' ||
    spLow === 'walking' ||
    spLow === 'hiking' ||
    spLow === 'running' ||
    /yürüyüş|yuruyus|walk|hike|koşu|kosu|kürek|kurek/i.test(titleLow)
  );
}
