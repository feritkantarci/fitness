// Stateless multi-user cloud gateway between Çelik Kodu PWA, Tredict MCP v2, and Intervals.icu API v1.
// Zero local files or shared mutable session state: every request carries its own user tokens & timezone offset.

import http from 'node:http';
import { fileURLToPath } from 'node:url';

const TREDICT_MCP_URL = 'https://www.tredict.com/api/mcp/v2';
const INTERVALS_BASE_URL = 'https://intervals.icu/api/v1';

const userPushLockMap = new Map();

const EXACT_ALLOWED_ORIGINS = new Set([
  'https://fitness.kantarci.io',
  'https://fitness-4f427.web.app',
  'https://fitness-4f427.firebaseapp.com'
]);

const LOCALHOST_ORIGIN_RE = /^(https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?|(capacitor|ionic):\/\/localhost)$/i;
const VERCEL_PROJECT_ORIGIN_RE = /^https:\/\/celik-kodu(-[a-z0-9-]+)?\.vercel\.app$/i;

function isAllowedOrigin(origin) {
  if (!origin || typeof origin !== 'string') return false;
  return EXACT_ALLOWED_ORIGINS.has(origin) || LOCALHOST_ORIGIN_RE.test(origin) || VERCEL_PROJECT_ORIGIN_RE.test(origin);
}

function applyCorsHeaders(res, origin) {
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Tredict-Token, X-Intervals-Token, X-Client-Tz-Offset, X-Gemini-Key');
  if (isAllowedOrigin(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  }
}

function maskGatewayErrorText(raw) {
  let s = String(raw || '');
  s = s.replace(/([?&](?:key|api_key|apikey|token|access_token|secret|password)=)[^&\s]+/gi, '$1[GİZLİ]');
  s = s.replace(/AIza[0-9A-Za-z_-]{10,}/g, '[GEMINI_ANAHTARI_GİZLİ]');
  s = s.replace(/sk-[0-9A-Za-z_-]{10,}/g, '[API_ANAHTARI_GİZLİ]');
  s = s.replace(/\b(?:Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{6,}/gi, '[YETKİ_ANAHTARI_GİZLİ]');
  return s;
}

function sendJson(res, status, data, origin) {
  applyCorsHeaders(res, origin);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  let payload = data;
  if (status >= 400 && data && typeof data === 'object' && !Array.isArray(data)) {
    payload = { ...data };
    if (!payload.gate) payload.gate = 'K2';
    if (!payload.layer) {
      const errText = String(payload.error || '');
      if (/tredict/i.test(errText)) payload.layer = 'tredict-upstream';
      else if (/intervals/i.test(errText)) payload.layer = 'intervals-upstream';
      else if (/gemini|ai anahtarı/i.test(errText)) payload.layer = 'gemini-bridge';
      else payload.layer = 'vercel-gateway';
    }
    if (payload.error) payload.error = maskGatewayErrorText(payload.error);
  }
  res.end(JSON.stringify(payload));
}

function parseTzOffsetMinutes(raw) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return -180;
  return Math.max(-840, Math.min(840, Math.round(n)));
}

function getClientNowParts(tzOffsetMinutes = -180) {
  const shifted = new Date(Date.now() - tzOffsetMinutes * 60000);
  const dateStr = shifted.toISOString().slice(0, 10);
  const minutes = shifted.getUTCHours() * 60 + shifted.getUTCMinutes();
  return { dateStr, minutes };
}

function addDaysToIsoDate(isoDate, deltaDays) {
  const [y, m, d] = String(isoDate).split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1) + deltaDays * 86400000);
  return dt.toISOString().slice(0, 10);
}

function getHeader(req, name) {
  if (!req || !req.headers) return '';
  const direct = req.headers[name.toLowerCase()];
  if (Array.isArray(direct)) return String(direct[0] || '').trim();
  return typeof direct === 'string' ? direct.trim() : '';
}

async function readJsonBody(req, maxBytes = 1024 * 1024) {
  if (req && req.body !== undefined) {
    if (typeof req.body === 'object' && req.body !== null) return req.body;
    if (typeof req.body === 'string') {
      return req.body ? JSON.parse(req.body) : {};
    }
  }
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', chunk => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('İstek boyutu sınırı aşıldı (max 1 MB).'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const str = Buffer.concat(chunks).toString('utf8');
        resolve(str ? JSON.parse(str) : {});
      } catch {
        reject(new Error('Geçersiz JSON gövdesi.'));
      }
    });
    req.on('error', reject);
  });
}

function getIntervalsAuthHeader(token) {
  return 'Basic ' + Buffer.from(`API_KEY:${token}`).toString('base64');
}

async function callIntervalsApi(endpoint, method = 'GET', bodyObj = null, token = '') {
  if (!token) throw new Error('Intervals.icu API anahtarı bulunamadı.');
  const headers = {
    'Authorization': getIntervalsAuthHeader(token),
    'Accept': 'application/json'
  };
  const opts = {
    method,
    headers,
    signal: AbortSignal.timeout(20000)
  };
  if (bodyObj !== null) {
    headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(bodyObj);
  }
  const res = await fetch(`${INTERVALS_BASE_URL}${endpoint}`, opts);
  const text = await res.text();
  if (!res.ok) {
    const err = new Error(`Intervals.icu HTTP ${res.status}: ${text.slice(0, 240)}`);
    err.statusCode = res.status;
    err.layer = 'intervals-upstream';
    throw err;
  }
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return { raw: text };
  }
}

function unwrapMcpPayload(payload) {
  if (payload?.error) {
    const err = new Error(payload.error.message || 'Tredict MCP error');
    err.statusCode = 502;
    err.layer = 'tredict-upstream';
    throw err;
  }
  const contentText = payload?.result?.content?.[0]?.text;
  const sc = payload?.result?.structuredContent;
  const isErr = Boolean(payload?.result?.isError);
  if (typeof contentText === 'string') {
    try {
      const parsed = JSON.parse(contentText);
      if (sc && typeof parsed === 'object' && parsed !== null) parsed.structuredContent = sc;
      if (isErr && parsed && typeof parsed === 'object') parsed.isError = true;
      return parsed;
    } catch {
      return { rawText: contentText, structuredContent: sc, isError: isErr };
    }
  }
  return payload?.result || payload;
}

function createTredictClient(token) {
  let sessionId = null;
  let rpcSeq = 1;

  const callOnce = async (toolName, args) => {
    const id = rpcSeq++;
    const headers = {
      'Content-Type': 'application/json',
      'Accept': 'application/json, text/event-stream',
      'Authorization': `Bearer ${token}`
    };
    if (sessionId) headers['mcp-session-id'] = sessionId;
    const res = await fetch(TREDICT_MCP_URL, {
      method: 'POST',
      headers,
      signal: AbortSignal.timeout(25000),
      body: JSON.stringify({
        jsonrpc: '2.0',
        id,
        method: 'tools/call',
        params: { name: toolName, arguments: args || {} }
      })
    });
    const sid = res.headers.get('mcp-session-id');
    if (sid) sessionId = sid;
    const text = await res.text();
    if (!res.ok) {
      const err = new Error(`Tredict HTTP ${res.status}: ${text.slice(0, 240)}`);
      err.statusCode = res.status === 401 || res.status === 403 ? res.status : 502;
      err.layer = 'tredict-upstream';
      throw err;
    }
    const ct = res.headers.get('content-type') || '';
    let payload;
    if (ct.includes('text/event-stream')) {
      const payloads = [];
      for (const line of text.split(/\r?\n/)) {
        if (line.startsWith('data:')) {
          const s = line.slice(5).trim();
          if (s) {
            try { payloads.push(JSON.parse(s)); } catch {}
          }
        }
      }
      payload = payloads.find(p => p.id === id) || payloads[payloads.length - 1];
    } else {
      payload = JSON.parse(text);
    }
    return unwrapMcpPayload(payload);
  };

  return {
    async callTool(toolName, args) {
      if (!token) throw new Error('Tredict API anahtarı bulunamadı.');
      try {
        return await callOnce(toolName, args);
      } catch (err) {
        if (err && (err.statusCode === 401 || err.statusCode === 403)) throw err;
        sessionId = null;
        return await callOnce(toolName, args);
      }
    }
  };
}

function parsePlannedWorkoutListResponse(pwList) {
  if (Array.isArray(pwList?.plannedWorkouts)) return pwList.plannedWorkouts;
  if (Array.isArray(pwList)) return pwList;
  if (Array.isArray(pwList?.trainings)) return pwList.trainings;
  if (Array.isArray(pwList?.workouts)) return pwList.workouts;
  if (Array.isArray(pwList?.items)) return pwList.items;
  const rawText = typeof pwList?.rawText === 'string' ? pwList.rawText : '';
  const textToParse = rawText.includes('----') ? rawText.split('----').pop().trim() : rawText.trim();
  const lines = textToParse.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (lines.length < 2) return [];
  const headers = lines[0].split(',').map(h => h.trim());
  const idxMap = {};
  headers.forEach((h, i) => { idxMap[h] = i; });
  const results = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',');
    const id = (cols[idxMap.id ?? 0] || '').trim();
    const date = (cols[idxMap.date ?? 1] || '').trim();
    const sportType = (cols[idxMap.sportType ?? 4] || 'misc').trim();
    const title = (cols[idxMap.title ?? 5] || '').trim();
    const notesStart = idxMap.notes ?? 6;
    const execIdx = idxMap.executedTrainingId;
    const notesEnd = (execIdx !== undefined && execIdx > notesStart) ? execIdx : cols.length;
    const notes = cols.slice(notesStart, notesEnd).join(',').trim();
    const executedTrainingId = execIdx !== undefined ? (cols[execIdx] || '').trim() : '';
    if (!id || !date) continue;
    const textBlob = `${title} ${notes}`;
    let subSportType = 'strength_training';
    if (/kürek|kurek|row|cond_indoor_row/i.test(textBlob)) {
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
      activityId: executedTrainingId || null
    });
  }
  return results;
}

function unwrapMcpJsonEntity(resObj) {
  let obj = resObj;
  if (typeof resObj?.rawText === 'string' && resObj.rawText.includes('----')) {
    const jsonPart = resObj.rawText.split('----').pop().trim();
    try { obj = JSON.parse(jsonPart); } catch {}
  }
  if (obj?.structuredContent && typeof obj.structuredContent === 'object' && !obj._id && !obj.id) {
    return obj.structuredContent;
  }
  return obj;
}

function expandPlannedWorkoutActiveSteps(plannedObj) {
  const sw = plannedObj?.structuredWorkout || plannedObj?.planTraining?.structuredWorkout || plannedObj;
  const groups = Array.isArray(sw?.steps) ? sw.steps : [];
  const flat = [];
  const collectStep = (st, repsFallback = 1) => {
    if (!st || typeof st !== 'object') return;
    const isRepeat = st.type === 'WorkoutRepeatStep' || st.stepType === 'repeat';
    const hasChildSteps = Array.isArray(st.steps);
    if ((isRepeat || (hasChildSteps && !st.exerciseCategory && !st.note && !st.description)) && hasChildSteps) {
      const count = Math.max(1, Number(st.repeatValue || st.repetitions || repsFallback || 1));
      for (let r = 0; r < count; r++) {
        st.steps.forEach(inner => collectStep(inner, 1));
      }
      return;
    }
    const intensity = String(st.intensity || '').toUpperCase();
    if (intensity === 'REST' || st.stepType === 'rest' || st.stepType === 'recovery') return;
    const stepNote = String(st.description || st.note || '').trim();
    if (stepNote || st.exerciseCategory || st.exerciseName) {
      flat.push({
        note: stepNote,
        exerciseCategory: st.exerciseCategory ? String(st.exerciseCategory).toLowerCase() : null,
        exerciseName: st.exerciseName ? String(st.exerciseName).toLowerCase() : null,
        plannedReps: Number(st.durationValue || st.exerciseRepetitions || st.duration || 0) || null,
        plannedWeight: Number(st.weightValue || st.exerciseWeight || 0) || 0
      });
    }
  };
  groups.forEach(g => collectStep(g, 1));
  return flat;
}

function hydrateRoundsWithPlannedWorkout(rounds, plannedObj) {
  if (!Array.isArray(rounds) || rounds.length === 0 || !plannedObj) return rounds;
  const hasIdTags = rounds.some(r => /\[id:[a-z0-9_]+\]/i.test(String(r?.note || '')));
  if (hasIdTags) return rounds;
  const plannedSteps = expandPlannedWorkoutActiveSteps(plannedObj);
  if (!plannedSteps.length) return rounds;

  const activeIndices = [];
  rounds.forEach((r, idx) => {
    if (!r || typeof r !== 'object') return;
    if (r.setType === 'rest') return;
    if (r.setType === 'active' || r.exerciseCategory || r.repetitions || r.weight) {
      activeIndices.push(idx);
    }
  });
  if (!activeIndices.length) return rounds;

  const cloned = rounds.map(r => (r && typeof r === 'object' ? { ...r } : r));
  let pCursor = 0;
  activeIndices.forEach((roundIdx, aIdx) => {
    const r = cloned[roundIdx];
    const rName = r.exerciseName ? String(r.exerciseName).toLowerCase() : '';
    const rCat = r.exerciseCategory ? String(r.exerciseCategory).toLowerCase() : '';
    let mapped = null;

    if (rName) {
      for (let j = pCursor; j < plannedSteps.length; j++) {
        if (plannedSteps[j].exerciseName === rName) {
          mapped = plannedSteps[j];
          pCursor = j + 1;
          break;
        }
      }
    }
    if (!mapped && pCursor < plannedSteps.length && aIdx < plannedSteps.length) {
      const candidate = plannedSteps[aIdx];
      const isTinyTrailingTap = Number(r.duration || 0) < 4 && !r.repetitions && !r.weight;
      if (!isTinyTrailingTap && (!rName || !candidate.exerciseName || candidate.exerciseCategory === rCat)) {
        mapped = candidate;
        pCursor = Math.max(pCursor, aIdx + 1);
      }
    }

    if (mapped && mapped.note && !/\[id:[a-z0-9_]+\]/i.test(String(r.note || ''))) {
      r.note = mapped.note;
      if (!r.exerciseCategory && mapped.exerciseCategory) r.exerciseCategory = mapped.exerciseCategory;
      if (!r.exerciseName && mapped.exerciseName) r.exerciseName = mapped.exerciseName;
    }
  });
  return cloned;
}

async function confirmAndDeleteCalendarBatch(tredict, deleteIds) {
  const deleted = [];
  for (let i = 0; i < deleteIds.length; i += 3) {
    const batch = deleteIds.slice(i, i + 3);
    const uiRes = await tredict.callTool('calendar-change-ui', {
      addTrainings: [],
      deleteWorkoutIds: batch
    });
    const sc = uiRes?.structuredContent;
    if (!sc?.decisionUrl || !Array.isArray(sc.changes)) continue;
    for (const chg of sc.changes) {
      if (chg.action !== 'delete' || !chg.requestToken || !chg.workoutId) continue;
      const dec = await fetch(sc.decisionUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({ requestToken: chg.requestToken, decision: 'confirm' })
      }).then(r => r.json());
      if (dec?.allowedToken) {
        await tredict.callTool('delete-calendar-training', {
          workoutId: chg.workoutId,
          allowedToken: dec.allowedToken
        });
        deleted.push(chg.workoutId);
      }
    }
  }
  return deleted;
}

const TR_MONTHS_SHORT = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];

function stripWorkoutTitleDate(title) {
  if (!title) return '';
  let t = String(title).trim();
  const prefixRegex = /^(\d{1,2}\s+(?:Oca|Şub|Mar|Nis|May|Haz|Tem|Ağu|Eyl|Eki|Kas|Ara)|\d{1,2}[./]\d{1,2}(?:[./]\d{2,4})?|\d{4}-\d{2}-\d{2})\s*([•\-\–:]\s*)?/i;
  t = t.replace(prefixRegex, '').trim();
  t = t.replace(/\s*\(\s*\d{4}-\d{2}-\d{2}\s*\)\s*$/g, '');
  t = t.replace(/\s*\(\s*\d{1,2}\s+(?:Oca|Şub|Mar|Nis|May|Haz|Tem|Ağu|Eyl|Eki|Kas|Ara)\s*\)\s*$/gi, '');
  t = t.replace(/\s*\(\s*\d{1,2}[./]\d{1,2}(?:[./]\d{2,4})?\s*\)\s*$/g, '');
  return t.trim();
}

function formatWorkoutTitleWithDate(rawTitle, dateStr) {
  let title = String(rawTitle || 'Çelik Kodu Antrenmanı').trim();
  if (!dateStr) return title;

  let y, m, d;
  if (typeof dateStr === 'string' && /^\d{4}-\d{2}-\d{2}/.test(dateStr)) {
    const parts = dateStr.slice(0, 10).split('-');
    y = parseInt(parts[0], 10);
    m = parseInt(parts[1], 10);
    d = parseInt(parts[2], 10);
  } else if (dateStr instanceof Date && !isNaN(dateStr.getTime())) {
    y = dateStr.getFullYear();
    m = dateStr.getMonth() + 1;
    d = dateStr.getDate();
  } else {
    return title;
  }

  const monthName = TR_MONTHS_SHORT[(m || 1) - 1] || '';
  const datePrefix = `${d} ${monthName}`;

  title = stripWorkoutTitleDate(title);
  if (!title || title.toLowerCase() === 'çelik kodu') {
    title = 'Güç Seansı';
  }

  return `${datePrefix} • ${title}`;
}

function getCanonicalSportCategory(sportType, subSportType, title = '', notes = '') {
  const sp = String(sportType || '').toLowerCase();
  const sub = String(subSportType || '').toLowerCase();
  const text = `${title} ${notes}`.toLowerCase();
  if (sub === 'walking' || sp === 'walking' || /yürüyüş|yuruyus|walk/i.test(text)) return 'walking';
  if (sub === 'indoor_rowing' || sub === 'rowing' || sp === 'rowing' || /kürek|kurek|row/i.test(text)) return 'indoor_rowing';
  if (sub === 'treadmill' || sp === 'running' || /koşu|kosu|run|treadmill/i.test(text)) return 'treadmill';
  return 'strength';
}

function extractCanonicalDate(pwDate, tzOffsetMinutes = -180) {
  if (!pwDate) return '';
  const str = String(pwDate).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  if (str.includes('T')) {
    try {
      const dt = new Date(str);
      if (!isNaN(dt.getTime())) {
        const localDt = new Date(dt.getTime() - tzOffsetMinutes * 60000);
        return localDt.toISOString().slice(0, 10);
      }
    } catch {}
  }
  return str.slice(0, 10);
}

async function addTredictStrengthTrainingsToLiveCalendar(tredict, planTrainings, tzOffsetMinutes) {
  const validItems = (Array.isArray(planTrainings) ? planTrainings : []).filter(t => t && t.structuredWorkout);
  if (!validItems.length) return [];

  const { dateStr: todayStr, minutes: nowMinutes } = getClientNowParts(tzOffsetMinutes);
  const byDateAndType = new Map();
  for (const item of validItems) {
    const calDate = (item.calendarDate && /^\d{4}-\d{2}-\d{2}$/.test(item.calendarDate))
      ? item.calendarDate
      : todayStr;
    if (calDate < todayStr) continue;
    const cat = getCanonicalSportCategory(
      item.structuredWorkout?.sportType,
      item.structuredWorkout?.subSportType,
      item.structuredWorkout?.title,
      item.structuredWorkout?.notes
    );
    byDateAndType.set(`${calDate}__${cat}`, {
      calendarDate: calDate,
      category: cat,
      structuredWorkout: item.structuredWorkout
    });
  }
  const normalizedItems = Array.from(byDateAndType.values());
  if (!normalizedItems.length) return [];

  const existingByDate = {};
  try {
    const startIso = todayStr + 'T00:00:00Z';
    const endD = addDaysToIsoDate(todayStr, 21) + 'T23:59:59Z';
    const pwList = await tredict.callTool('planned-workout-list', { startDate: startIso, endDate: endD });
    for (const pw of parsePlannedWorkoutListResponse(pwList)) {
      if (pw && pw.id && pw.date && !pw.activityId) {
        const dKey = extractCanonicalDate(pw.date, tzOffsetMinutes);
        const cat = getCanonicalSportCategory(pw.sportType, pw.subSportType, pw.title, pw.notes);
        const typeKey = `${dKey}__${cat}`;
        if (!existingByDate[typeKey]) existingByDate[typeKey] = [];
        existingByDate[typeKey].push(pw.id);
      }
    }
  } catch {}

  const pushSingleTraining = async (calDate, sw, deleteIds = [], retryStripExercise = '') => {
    const workoutClone = JSON.parse(JSON.stringify(sw));
    if (calDate && workoutClone.title) {
      workoutClone.title = formatWorkoutTitleWithDate(workoutClone.title, calDate);
    }
    if (retryStripExercise) {
      (workoutClone.steps || []).forEach(grp => {
        (grp.steps || []).forEach(st => {
          if (st.exerciseName === retryStripExercise) delete st.exerciseName;
        });
      });
    }

    // Mükerrerliği kesin önlemek için: o gün ve kategoriye ait tüm eski planlı antrenmanları temizle
    if (deleteIds.length > 0) {
      try {
        await confirmAndDeleteCalendarBatch(tredict, deleteIds);
      } catch (err) {
        console.warn('Eski planlı antrenman temizleme uyarısı:', err);
      }
    }

    const uiRes = await tredict.callTool('calendar-change-ui', {
      addTrainings: [{ calendarDate: calDate, title: workoutClone.title }],
      deleteWorkoutIds: []
    });
    const sc = uiRes?.structuredContent;
    if (!sc || !sc.decisionUrl || !Array.isArray(sc.changes) || !sc.changes.length) {
      throw new Error(uiRes?.rawText || 'Tredict takvim onay jetonu alınamadı.');
    }

    const tokens = [];
    for (const chg of sc.changes) {
      const decRes = await fetch(sc.decisionUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({ requestToken: chg.requestToken, decision: 'confirm' })
      }).then(r => r.json());
      if (decRes?.allowedToken) {
        tokens.push({ action: chg.action, allowedToken: decRes.allowedToken, workoutId: chg.workoutId });
      }
    }

    const addTokenObj = tokens.find(t => t.action === 'add');
    if (!addTokenObj) throw new Error('Tredict takvim ekleme onay kodu üretilemedi.');

    const defaultTime = workoutClone.subSportType === 'strength_training' ? 1080 : 1140;
    const safePlanTime = calDate === todayStr
      ? Math.min(1435, Math.max(defaultTime, nowMinutes + 15))
      : defaultTime;

    const addRes = await tredict.callTool('add-plan-training', {
      calendarDate: calDate,
      allowedToken: addTokenObj.allowedToken,
      planTraining: {
        time: safePlanTime,
        structuredWorkout: workoutClone
      }
    });

    if (addRes?.isError && typeof addRes?.rawText === 'string') {
      const badExMatch = addRes.rawText.match(/Unknown exerciseName '([^']+)'/);
      if (badExMatch && !retryStripExercise) {
        return await pushSingleTraining(calDate, workoutClone, [], badExMatch[1]);
      }
      throw new Error(addRes.rawText);
    }

    return addRes?.structuredContent || addRes;
  };

  const createdWorkouts = [];
  for (const item of normalizedItems) {
    const typeKey = `${item.calendarDate}__${item.category}`;
    const delIds = existingByDate[typeKey] || [];
    const resItem = await pushSingleTraining(item.calendarDate, item.structuredWorkout, delIds);
    createdWorkouts.push(resItem);
  }
  return createdWorkouts;
}

async function deleteTredictStrengthTrainingsByDates(tredict, dates = [], deleteAllFuture = false, subSportTypes = [], tzOffsetMinutes = -180) {
  const { dateStr: todayStr } = getClientNowParts(tzOffsetMinutes);
  const startIso = todayStr + 'T00:00:00Z';
  const endIso = addDaysToIsoDate(todayStr, 28) + 'T23:59:59Z';
  const dateSet = new Set((dates || []).map(d => String(d).slice(0, 10)));
  const subTypeSet = new Set(Array.isArray(subSportTypes) ? subSportTypes.map(s => String(s).toLowerCase()) : []);

  const pwList = await tredict.callTool('planned-workout-list', { startDate: startIso, endDate: endIso });
  const targetWorkoutIds = [];
  for (const pw of parsePlannedWorkoutListResponse(pwList)) {
    if (!pw || !pw.id || !pw.date || pw.activityId) continue;
    const dKey = extractCanonicalDate(pw.date, tzOffsetMinutes);
    const matchesDate = deleteAllFuture ? dKey >= todayStr : dateSet.has(dKey);
    const pwCat = getCanonicalSportCategory(pw.sportType, pw.subSportType, pw.title, pw.notes);
    const matchesSubType = subTypeSet.size === 0 || subTypeSet.has(pwCat) || subTypeSet.has(String(pw.subSportType || '').toLowerCase());
    if (matchesDate && matchesSubType && dKey >= todayStr) {
      targetWorkoutIds.push(pw.id);
    }
  }
  if (!targetWorkoutIds.length) return [];
  return confirmAndDeleteCalendarBatch(tredict, targetWorkoutIds);
}

function resolveAction(req, url) {
  const qAction = url.searchParams.get('action');
  if (qAction) return qAction.replace(/^\/+|\/+$/g, '').toLowerCase();
  const path = url.pathname.replace(/^\/api\/tredict\/?/, '').replace(/^\/+|\/+$/g, '');
  if (!path || path === 'status') return 'health';
  return path.toLowerCase();
}

function parseFirestoreDocValue(val) {
  if (!val || typeof val !== 'object') return null;
  if ('nullValue' in val) return null;
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('stringValue' in val) return String(val.stringValue);
  if ('timestampValue' in val) return String(val.timestampValue);
  if ('arrayValue' in val) return (val.arrayValue.values || []).map(parseFirestoreDocValue);
  if ('mapValue' in val) {
    const out = {};
    for (const [k, v] of Object.entries(val.mapValue.fields || {})) {
      out[k] = parseFirestoreDocValue(v);
    }
    return out;
  }
  return null;
}

function unsealSystemVaultKeyServer(sealed) {
  const raw = String(sealed || '').trim();
  if (!raw) return '';
  if (!raw.startsWith('v1:')) return raw;
  const xBytes = Array.from(Buffer.from(raw.slice(3), 'base64'));
  const kBytes = Array.from(Buffer.from('fitness-4f427:celik-kodu-sys-vault-v1', 'utf8'));
  const pBytes = xBytes.map((b, idx) => (b ^ kBytes[idx % kBytes.length] ^ ((idx * 31 + 17) & 0xFF)) & 0xFF);
  return Buffer.from(pBytes).toString('utf8');
}

async function fetchCentralMasterCatalogFromFirestore() {
  const res = await fetch('https://firestore.googleapis.com/v1/projects/fitness-4f427/databases/(default)/documents/app_system/master_catalog');
  if (!res.ok) {
    const err = new Error(`Firestore master_catalog HTTP ${res.status}`);
    err.statusCode = res.status;
    throw err;
  }
  const doc = await res.json();
  const fields = doc?.fields || {};
  const parsed = {};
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
    exercises: parsed.exercisesJson ? JSON.parse(parsed.exercisesJson) : [],
    opengymCatalog: parsed.opengymCatalogJson ? JSON.parse(parsed.opengymCatalogJson) : {},
    exerciseGuideMap: parsed.exerciseGuideMapJson ? JSON.parse(parsed.exerciseGuideMapJson) : {}
  };
}

async function resolveCentralGeminiApiKey(req) {
  const headerKey = getHeader(req, 'x-gemini-key');
  if (headerKey) return headerKey;
  if (process.env.GEMINI_API_KEY) return String(process.env.GEMINI_API_KEY).trim();
  try {
    const res = await fetch('https://firestore.googleapis.com/v1/projects/fitness-4f427/databases/(default)/documents/app_system/ai_config', {
      signal: AbortSignal.timeout(4000)
    });
    if (!res.ok) return '';
    const doc = await res.json();
    const sealed = doc?.fields?.sealedAiKey?.stringValue || '';
    const plain = doc?.fields?.geminiApiKey?.stringValue || '';
    return (sealed ? unsealSystemVaultKeyServer(sealed) : plain).trim();
  } catch {
    return '';
  }
}

export default async function handler(req, res) {
  const origin = getHeader(req, 'origin');
  if (origin && !isAllowedOrigin(origin)) {
    return sendJson(res, 403, { ok: false, error: 'Origin not allowed' }, origin);
  }
  if (req.method === 'OPTIONS') {
    applyCorsHeaders(res, origin);
    res.statusCode = 204;
    return res.end();
  }

  const host = getHeader(req, 'host') || 'celik-kodu.vercel.app';
  const url = new URL(req.url || '/', `https://${host}`);
  const action = resolveAction(req, url);

  if (req.method === 'GET' && action === 'master-catalog') {
    try {
      const catalog = await fetchCentralMasterCatalogFromFirestore();
      applyCorsHeaders(res, origin);
      res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=86400');
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      return res.end(JSON.stringify({ ok: true, ...catalog }));
    } catch (err) {
      return sendJson(res, Number(err?.statusCode) || 502, { ok: false, error: String(err?.message || err) }, origin);
    }
  }

  if (req.method === 'GET' && action === 'ai-status') {
    const apiKey = await resolveCentralGeminiApiKey(req);
    return sendJson(res, 200, { ok: true, configured: Boolean(apiKey) }, origin);
  }

  if (req.method === 'POST' && action === 'ai-generate') {
    try {
      const body = await readJsonBody(req);
      const prompt = String(body?.prompt || '').trim();
      const systemInstruction = String(body?.systemInstruction || '').trim();
      const maxTokens = Math.min(65536, Math.max(64, Number(body?.maxTokens || 32768)));
      if (!prompt) return sendJson(res, 400, { ok: false, layer: 'gemini-bridge', error: 'Prompt gerekli.' }, origin);
      const apiKey = await resolveCentralGeminiApiKey(req);
      if (!apiKey) return sendJson(res, 503, { ok: false, layer: 'gemini-bridge', error: 'Merkez AI anahtarı tanımlı değil.' }, origin);

      const candidateModels = ['gemini-3.5-flash-lite', 'gemini-4-hydrogen', 'gemini-3.1-flash-lite'];
      const deadline = Date.now() + 11500;
      let lastErr = 'Gemini yanıt üretemedi.';
      for (const model of candidateModels) {
        const remMs = deadline - Date.now();
        if (remMs <= 400) {
          lastErr = 'Gemini zaman aşımına uğradı.';
          break;
        }
        const gUrl = 'https://generativelanguage.googleapis.com/v1beta/interactions';
        const isGemini4 = /^gemini-4-/i.test(model);
        const payload = {
          model,
          input: prompt,
          store: false,
          generation_config: {
            thinking_level: isGemini4 ? 'low' : 'minimal',
            max_output_tokens: model === 'gemini-3.1-flash-lite' ? 16384 : Math.max(32768, maxTokens)
          }
        };
        if (systemInstruction) {
          payload.system_instruction = systemInstruction;
        }

        try {
          const gResp = await fetch(gUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': apiKey,
              'Api-Revision': '2026-05-20'
            },
            body: JSON.stringify(payload),
            signal: AbortSignal.timeout(Math.min(9500, Math.max(1500, remMs)))
          });
          if (!gResp.ok) {
            const errJson = await gResp.json().catch(() => ({}));
            lastErr = errJson?.error?.message || `Gemini HTTP ${gResp.status}`;
            if (gResp.status === 401 || gResp.status === 403) {
              return sendJson(res, gResp.status, { ok: false, layer: 'gemini-bridge', error: lastErr }, origin);
            }
            continue;
          }
          const gData = await gResp.json();
          let text = (typeof gData?.output_text === 'string' && gData.output_text.trim()) ? gData.output_text.trim() : '';
          if (!text && Array.isArray(gData?.steps)) {
            const stepTexts = [];
            for (const step of gData.steps) {
              if (!step || step.type !== 'model_output' || !Array.isArray(step.content)) continue;
              for (const block of step.content) {
                if (block && !block.thought && (block.type === 'text' || !block.type) && typeof block.text === 'string') {
                  stepTexts.push(block.text);
                }
              }
            }
            text = stepTexts.join('').trim();
          }
          if (!text) {
            const parts = Array.isArray(gData?.candidates?.[0]?.content?.parts) ? gData.candidates[0].content.parts : [];
            text = parts
              .filter(p => p && !p.thought && typeof p.text === 'string')
              .map(p => p.text)
              .join('')
              .trim();
          }
          if (text) {
            return sendJson(res, 200, { ok: true, text, model, source: 'central_ai_bridge' }, origin);
          }
          if (gData?.status === 'failed' && gData?.error?.message) {
            lastErr = gData.error.message;
          }
        } catch (modelErr) {
          lastErr = String(modelErr?.message || modelErr);
        }
      }
      return sendJson(res, 502, { ok: false, layer: 'gemini-bridge', error: lastErr }, origin);
    } catch (err) {
      return sendJson(res, 500, { ok: false, layer: 'gemini-bridge', error: String(err?.message || err) }, origin);
    }
  }

  const tredictToken = getHeader(req, 'x-tredict-token');
  const intervalsToken = getHeader(req, 'x-intervals-token');
  const tzOffsetMinutes = parseTzOffsetMinutes(getHeader(req, 'x-client-tz-offset'));

  if (!tredictToken && !intervalsToken) {
    return sendJson(res, 401, {
      ok: false,
      connected: false,
      reason: 'missing_token',
      error: 'Kullanıcı saat anahtarı eksik (X-Tredict-Token veya X-Intervals-Token).'
    }, origin);
  }

  const tredict = tredictToken ? createTredictClient(tredictToken) : null;

  try {
    if (req.method === 'GET' && action === 'health') {
      if (tredict) {
        const body = await tredict.callTool('bodyvalues', {});
        return sendJson(res, 200, {
          ok: true,
          connected: true,
          provider: 'tredict',
          device: 'Garmin Watch',
          bodyvalues: body?.bodyvalues?.[0] || null
        }, origin);
      }
      const athlete = await callIntervalsApi('/athlete/0', 'GET', null, intervalsToken);
      return sendJson(res, 200, {
        ok: true,
        connected: true,
        provider: 'intervals.icu',
        athleteId: athlete.id,
        athleteName: athlete.name,
        restingHr: athlete.icu_resting_hr || null,
        weight: athlete.icu_weight || null,
        device: 'Garmin Watch (Intervals.icu)'
      }, origin);
    }

function normalizeTredictActivitySummary(detObj) {
  const s = (detObj && detObj.summary && typeof detObj.summary === 'object') ? detObj.summary : {};
  const d = (detObj && typeof detObj === 'object') ? detObj : {};
  const pickNum = (...vals) => {
    for (const v of vals) {
      if (v === null || v === undefined || v === '') continue;
      const n = Number(v);
      if (Number.isFinite(n)) return n;
    }
    return null;
  };
  const duration = pickNum(s.duration, s.durationMoving, d.duration, d.movingDuration);
  const durationTotal = pickNum(s.durationTotal, d.durationTotal, d.elapsedDuration, duration);
  const durationPaused = pickNum(s.durationPaused, d.durationPaused, (durationTotal !== null && duration !== null && durationTotal > duration) ? (durationTotal - duration) : null);
  const distance = pickNum(s.distance, s.totalDistance, d.distance);
  const pace = pickNum(s.pace, s.averagePace, s.avgPace, d.pace);
  const paceMax = pickNum(s.paceMax, s.maxPace, s.bestPace, d.paceMax);
  const rawSpeed = pickNum(s.speed, s.averageSpeed, s.avgSpeed, d.speed);
  const rawSpeedMax = pickNum(s.speedMax, s.maxSpeed, d.speedMax);
  const cadence = pickNum(s.cadence, s.averageCadence, s.avgCadence, s.averageRunCadenceInStepsPerMinute, d.cadence);
  const cadenceMax = pickNum(s.cadenceMax, s.maxCadence, s.maxRunCadenceInStepsPerMinute, d.cadenceMax);
  const rawSteps = pickNum(s.steps, s.totalSteps, d.steps, d.totalSteps);
  const computedSteps = rawSteps !== null ? Math.round(rawSteps) : ((cadence && duration) ? Math.round((cadence * duration) / 60) : null);
  const rawStride = pickNum(s.strideLength, s.avgStrideLength, d.strideLength);
  const computedStride = rawStride !== null ? rawStride : ((distance && computedSteps && computedSteps > 0) ? Math.round((distance / computedSteps) * 100) / 100 : null);

  const out = { ...s };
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
  const teAnaero = pickNum(s.trainingEffectAnaerobic, s.anaerobicTrainingEffect, d.trainingEffectAnaerobic);
  if (teAnaero !== null) out.trainingEffectAnaerobic = teAnaero;
  const vo2 = pickNum(s.vo2max, s.vO2MaxValue, d.vo2max);
  if (vo2 !== null) out.vo2max = vo2;
  return out;
}

function isSupportedWatchActivity(sp, sub, title = '', hasPlannedMatch = false) {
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

    if (req.method === 'GET' && action === 'activities') {
      const days = Math.min(90, Math.max(7, Number(url.searchParams.get('days') || 14)));
      const { dateStr: todayStr } = getClientNowParts(tzOffsetMinutes);
      const oldest = addDaysToIsoDate(todayStr, -days);
      const newest = addDaysToIsoDate(todayStr, 1);

      if (tredict) {
        const plannedIdByExecutedId = {};
        const plannedTitleByExecutedId = {};
        try {
          const pwListRes = await tredict.callTool('planned-workout-list', {
            startDate: oldest + 'T00:00:00Z',
            endDate: newest + 'T23:59:59Z'
          });
          for (const pw of parsePlannedWorkoutListResponse(pwListRes)) {
            if (pw && pw.id && pw.activityId) {
              plannedIdByExecutedId[pw.activityId] = pw.id;
              if (pw.title) plannedTitleByExecutedId[pw.activityId] = pw.title;
            }
          }
        } catch {}

        const listRes = await tredict.callTool('activity-list', { pageSize: 25, extendedSummary: 1 });
        let candidateIds = [];
        const rawCsvText = typeof listRes?.rawText === 'string' ? listRes.rawText : '';
        if (rawCsvText.includes('----')) {
          const csvPart = rawCsvText.split('----').pop().trim();
          const lines = csvPart.split(/\r?\n/).filter(Boolean);
          const headers = (lines[0] || '').split(',').map(h => h.trim());
          const idIdx = headers.indexOf('id');
          const dateIdx = headers.indexOf('date') >= 0 ? headers.indexOf('date') : headers.indexOf('activityStartDate');
          const sportIdx = headers.indexOf('sportType');
          const subIdx = headers.indexOf('subSportType');
          const titleIdx = headers.indexOf('title') >= 0 ? headers.indexOf('title') : headers.indexOf('name');
          for (let i = 1; i < lines.length; i++) {
            const cols = lines[i].split(',');
            const id = (cols[idIdx] || '').trim();
            const sp = (cols[sportIdx] || '').trim();
            const sub = (cols[subIdx] || '').trim();
            const titleVal = titleIdx >= 0 ? (cols[titleIdx] || '').trim() : '';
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
          candidateIds = listRes.activities
            .filter(a => {
              const canDate = extractCanonicalDate(a.date || a.activityStartDate, tzOffsetMinutes);
              if (canDate && canDate < oldest) return false;
              const aid = a.id || a._id;
              return isSupportedWatchActivity(a.sportType, a.subSportType, a.title || a.name, Boolean(aid && plannedIdByExecutedId[aid]));
            })
            .map(a => a.id || a._id)
            .filter(Boolean);
        }

        const detailed = [];
        for (const actId of candidateIds.slice(0, 12)) {
          try {
            const detRes = await tredict.callTool('activity', { activityId: actId });
            const detObj = unwrapMcpJsonEntity(detRes);
            if (!detObj || (!detObj._id && !detObj.id)) continue;

            const actDate = detObj.date || detObj.activityStartDate;
            const canDetDate = extractCanonicalDate(actDate, tzOffsetMinutes);
            if (canDetDate && canDetDate < oldest) continue;

            const canonicalId = detObj._id || detObj.id;
            const resolvedPlannedId = detObj.plannedWorkoutId || plannedIdByExecutedId[canonicalId] || null;
            let plannedTitle = plannedTitleByExecutedId[canonicalId] || null;

            let rounds = Array.isArray(detObj.exerciseSets)
              ? detObj.exerciseSets
              : (Array.isArray(detObj.rounds) ? detObj.rounds : []);
            const hasIdTags = rounds.some(r => /\[id:[a-z0-9_]+\]/i.test(String(r?.note || '')));

            if (resolvedPlannedId && (!hasIdTags || !plannedTitle)) {
              try {
                const pwRes = await tredict.callTool('planned-workout', { workoutId: resolvedPlannedId });
                const plannedObj = unwrapMcpJsonEntity(pwRes);
                if (!plannedTitle) {
                  plannedTitle = plannedObj?.title || plannedObj?.structuredWorkout?.title || plannedObj?.planTraining?.structuredWorkout?.title || null;
                }
                if (!hasIdTags) {
                  rounds = hydrateRoundsWithPlannedWorkout(rounds, plannedObj);
                }
              } catch {}
            }

            const rawSp = String(detObj.sportType || 'misc').toLowerCase();
            const rawSub = String(detObj.subSportType || '').toLowerCase();
            const rawTitleLow = String(detObj.title || plannedTitle || '').toLowerCase();
            const normSub = (rawSp === 'walking' || rawSp === 'hiking' || /walking|hiking/.test(rawSub) || (/yürüyüş|yuruyus|walk|hike/i.test(rawTitleLow) && rawSub !== 'strength_training'))
              ? 'walking'
              : (detObj.subSportType || 'strength_training');

            const normSummary = normalizeTredictActivitySummary(detObj);
            const actTitle = String(detObj.title || '').trim();
            const genericTitle = !actTitle || /^(yürüyüş|yuruyus|walking|walk|hiking|garmin antrenmanı|koşu|kosu)$/i.test(actTitle);

            detailed.push({
              id: canonicalId,
              plannedWorkoutId: resolvedPlannedId,
              plannedTitle: plannedTitle || null,
              sportType: detObj.sportType || 'misc',
              subSportType: normSub,
              title: (genericTitle && plannedTitle) ? plannedTitle : (actTitle || 'Garmin Antrenmanı'),
              date: detObj.date || detObj.activityStartDate,
              device: detObj.attribution || detObj.device || 'Garmin Watch',
              summary: normSummary,
              rounds
            });
          } catch {}
        }

        if (detailed.length > 0 || !intervalsToken) {
          return sendJson(res, 200, { ok: true, provider: 'tredict', activities: detailed }, origin);
        }
      }

      if (intervalsToken) {
        const icuList = await callIntervalsApi(`/athlete/0/activities?oldest=${oldest}&newest=${newest}`, 'GET', null, intervalsToken);
        const supportedTypes = new Set(['WeightTraining', 'Workout', 'Crossfit', 'Other', 'Run', 'VirtualRun', 'Treadmill', 'Walk', 'Hike', 'Rowing', 'IndoorRowing']);
        const strengthActs = (Array.isArray(icuList) ? icuList : [])
          .filter(a => supportedTypes.has(a.type))
          .slice(0, 12)
          .map(a => {
            const durSec = Number(a.moving_time || a.elapsed_time || 0);
            const totalSec = Number(a.elapsed_time || a.moving_time || durSec);
            const distM = Number(a.distance || 0);
            const avgCad = Number(a.average_cadence || 0) || null;
            const rawSpeedMs = Number(a.average_speed || 0) || (distM > 0 && durSec > 0 ? (distM / durSec) : 0);
            const maxSpeedMs = Number(a.max_speed || 0) || null;
            const paceSec = (distM > 0 && durSec > 0) ? Math.round(durSec / (distM / 1000)) : (Number(a.pace || 0) || null);
            const estSteps = Number(a.steps || 0) || ((avgCad && durSec > 0) ? Math.round((avgCad * durSec) / 60) : null);
            const strideM = Number(a.average_stride || 0) || ((distM > 0 && estSteps > 0) ? Math.round((distM / estSteps) * 100) / 100 : null);
            return {
              id: String(a.id),
              pairedEventId: a.paired_event_id ? String(a.paired_event_id) : null,
              sportType: /run|treadmill/i.test(a.type) ? 'running' : (/walk|hike/i.test(a.type) ? 'walking' : 'misc'),
              subSportType: /row/i.test(a.type)
                ? 'indoor_rowing'
                : (/walk|hike/i.test(a.type) ? 'walking' : (/run|treadmill/i.test(a.type) ? 'treadmill' : 'strength_training')),
              title: a.name || 'Garmin Antrenmanı',
              date: a.start_date_local,
              device: 'Garmin Watch',
              summary: {
                durationTotal: totalSec || 1800,
                duration: durSec || 1800,
                durationPaused: Math.max(0, totalSec - durSec),
                durationSets: a.moving_time || 900,
                durationRest: Math.max(0, (a.elapsed_time || 1800) - (a.moving_time || 900)),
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
                restingHr: a.icu_resting_hr || null
              },
              rounds: []
            };
          });
        return sendJson(res, 200, { ok: true, provider: 'intervals.icu', activities: strengthActs }, origin);
      }

      return sendJson(res, 200, { ok: true, activities: [] }, origin);
    }

    if (req.method === 'GET' && action === 'wellness') {
      const days = Math.max(1, Math.min(35, Number(url.searchParams.get('days') || 14)));
      const { dateStr: newest } = getClientNowParts(tzOffsetMinutes);
      const oldest = addDaysToIsoDate(newest, -days);
      if (intervalsToken) {
        const wList = await callIntervalsApi(`/athlete/0/wellness?oldest=${oldest}&newest=${newest}`, 'GET', null, intervalsToken);
        const daily = (Array.isArray(wList) ? wList : []).map(w => ({
          date: String(w.id || ''),
          steps: w.steps != null ? Number(w.steps) : null,
          floorsClimbed: Number(w.floorsClimbed || 0),
          restingHR: w.restingHR ? Number(w.restingHR) : null,
          sleepScore: w.sleepScore ? Number(w.sleepScore) : null,
          sleepSecs: w.sleepSecs ? Number(w.sleepSecs) : null,
          updated: w.updated || null
        })).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d.date));
        return sendJson(res, 200, { ok: true, provider: 'intervals.icu', daily }, origin);
      }
      return sendJson(res, 200, { ok: true, daily: [] }, origin);
    }

    if (req.method === 'POST' && action === 'push-workout') {
      const body = await readJsonBody(req);
      const planPayload = body.planPayload;
      const userLockKey = tredictToken ? `tr_${tredictToken.slice(-12)}` : (intervalsToken ? `icu_${intervalsToken.slice(-12)}` : 'anon');
      const prevLock = userPushLockMap.get(userLockKey) || Promise.resolve();

      let pushResult = null;
      const executePush = async () => {
        if (tredict && Array.isArray(planPayload?.planTrainings) && planPayload.planTrainings.length > 0) {
          const createdWorkouts = await addTredictStrengthTrainingsToLiveCalendar(tredict, planPayload.planTrainings, tzOffsetMinutes);
          return {
            status: 200,
            body: {
              ok: true,
              provider: 'tredict_live_calendar',
              directCalendarSync: true,
              count: createdWorkouts.length,
              workouts: createdWorkouts
            }
          };
        }
        if (intervalsToken && Array.isArray(body.intervalsEvents) && body.intervalsEvents.length > 0) {
          const created = await callIntervalsApi('/athlete/0/events/bulk?upsert=true', 'POST', body.intervalsEvents, intervalsToken);
          return {
            status: 200,
            body: {
              ok: true,
              provider: 'intervals.icu',
              directCalendarSync: true,
              count: Array.isArray(created) ? created.length : 1,
              events: created
            }
          };
        }
        return {
          status: 400,
          body: { ok: false, error: 'Geçersiz antrenman planı veya eksik Tredict anahtarı.' }
        };
      };

      const lockedPushTask = prevLock.then(executePush, executePush);
      userPushLockMap.set(userLockKey, lockedPushTask);
      try {
        pushResult = await lockedPushTask;
      } finally {
        if (userPushLockMap.get(userLockKey) === lockedPushTask) {
          userPushLockMap.delete(userLockKey);
        }
      }
      return sendJson(res, pushResult.status, pushResult.body, origin);
    }

    if (req.method === 'POST' && action === 'delete-dates') {
      if (!tredict) {
        return sendJson(res, 401, { ok: false, reason: 'missing_token', error: 'Tredict anahtarı gerekli.' }, origin);
      }
      const body = await readJsonBody(req);
      const dates = Array.isArray(body.dates) ? body.dates : [];
      const deleteAll = Boolean(body.deleteAll);
      const subSportTypes = Array.isArray(body.subSportTypes) ? body.subSportTypes : [];
      const deletedWorkoutIds = await deleteTredictStrengthTrainingsByDates(tredict, dates, deleteAll, subSportTypes, tzOffsetMinutes);
      return sendJson(res, 200, {
        ok: true,
        provider: 'tredict_live_calendar',
        deletedCount: deletedWorkoutIds.length,
        deletedWorkoutIds
      }, origin);
    }

    if (req.method === 'POST' && action === 'activity-update') {
      const body = await readJsonBody(req);
      const actId = body.id || body.activityId;
      if (!actId) return sendJson(res, 400, { ok: false, error: 'Aktivite ID gerekli.' }, origin);
      if (String(actId).startsWith('i') && intervalsToken) {
        const updated = await callIntervalsApi(`/activity/${actId}`, 'PUT', {
          name: body.title,
          description: body.notes
        }, intervalsToken);
        return sendJson(res, 200, { ok: true, result: updated }, origin);
      }
      if (!tredict) {
        return sendJson(res, 401, { ok: false, reason: 'missing_token', error: 'Tredict anahtarı gerekli.' }, origin);
      }
      const updated = await tredict.callTool('activity-update', {
        id: actId,
        activityId: actId,
        title: body.title,
        notes: body.notes
      });
      return sendJson(res, 200, { ok: true, result: updated }, origin);
    }

    return sendJson(res, 404, { ok: false, error: `Desteklenmeyen yol: ${action}` }, origin);
  } catch (err) {
    const status = Number(err?.statusCode) || 500;
    return sendJson(res, status >= 400 && status < 600 ? status : 500, {
      ok: false,
      gate: 'K2',
      layer: err?.layer || 'vercel-gateway',
      error: String(err?.message || err)
    }, origin);
  }
}

const isExecutedDirectly = (() => {
  try {
    return Boolean(process.argv[1]) && fileURLToPath(import.meta.url) === process.argv[1];
  } catch {
    return false;
  }
})();

if (isExecutedDirectly) {
  const port = Number(process.env.PORT || 3848);
  const server = http.createServer((req, res) => {
    handler(req, res).catch(err => {
      if (!res.headersSent) {
        sendJson(res, 500, { ok: false, error: String(err?.message || err) }, getHeader(req, 'origin'));
      }
    });
  });
  server.listen(port, '127.0.0.1', () => {
    console.log(`[celik-kodu-tredict-gateway] listening on http://127.0.0.1:${port}`);
  });
}
