// ═══════════════════════════════════════════════════════════════════════════════
// ÇELİK KODU — SAAT VE TAKVİM KÖPRÜSÜ
// Mimari Kurallar:
// 1) Garmin Kullanmayan Kullanıcı Koruması: Garmin özelliği yalnızca aktif kullanıcıda
//    açıksa (veya Profil'den açıldıysa) çalışır. Garmin kullanmayan kullanıcıda 0 istek,
//    0 hata, 0 ek panel ve 0 bildirim üretir.
// 2) Yalnızca Antrenman Sekmesinden Manuel Gönderim: Program Oluştur veya takvime atama
//    sırasında arka planda otomatik Garmin gönderimi yapılmaz. Gönderim yalnızca
//    Antrenman sekmesindeki "Garmin — Saate Gönder" butonu ile manuel tetiklenir.
// 3) Kütüphane Kas Doğrulaması & İsimsiz+Notlu Gönderim: Yeni hareketlerin kaslarını
//    library-guard ile kıyaslar; Garmin'de karşılığı olmayan hareketleri zorlama isimle
//    değil, isimsiz (exerciseName: undefined) ama orijinal adımız notlu (note) gönderir.
// 4) Orijinal Ad Koruma & Yalnızca Sağlık Verisi Alma: Saatten dönen antrenmanda saatin
//    ham hareket adı asla alınmaz; bizdeki orijinal hareket adı ve kasları korunur, içine
//    yalnızca saatin sağlık verileri (Nabız, Max Nabız, HRR, TUT, Kalori) işlenir.
// ═══════════════════════════════════════════════════════════════════════════════
(function () {
  'use strict';

  const TELEMETRY_STORAGE_KEY = 'celik_garmin_telemetry_v2';
  const WELLNESS_STEPS_KEY = 'celik_garmin_wellness_steps_v1';
  const RESOLVED_SETS_KEY = 'celik_garmin_resolved_sets_v1';
  const APPROVED_ACTIVITIES_KEY = 'celik_garmin_approved_activities_v1';
  const DISMISSED_ACTIVITIES_KEY = 'celik_garmin_dismissed_activities_v1';
  const OUTBOX_PLANS_KEY = 'celik_garmin_outbox_plans_v1';
  const SENT_MANIFESTS_KEY = 'celik_garmin_sent_manifests_v1';
  const LAST_PUSHED_SIG_KEY = 'celik_garmin_last_pushed_sig_v281';
  const GARMIN_ENABLED_PREFIX = 'celik_garmin_enabled_';
  const TREDICT_TOKEN_KEY = 'celik_garmin_tredict_token';
  const INTERVALS_TOKEN_KEY = 'celik_garmin_intervals_token';
  const GATEWAY_URL_KEY = 'celik_garmin_gateway_url';
  const WATCH_VAULT_KEY_PREFIX = 'celik_garmin_watch_vault_v1_';
  const DEFAULT_CLOUD_GATEWAY_BASE = 'https://celik-kodu.vercel.app';
  const BRIDGE_B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz01234' + '56789+/';

  function bridgeUtf8ToBytes(str) {
    const s = String(str || '');
    const bytes = [];
    for (let i = 0; i < s.length; i++) {
      let code = s.charCodeAt(i);
      if (code >= 0xD800 && code <= 0xDBFF && i + 1 < s.length) {
        const next = s.charCodeAt(i + 1);
        if (next >= 0xDC00 && next <= 0xDFFF) {
          code = 0x10000 + ((code - 0xD800) << 10) + (next - 0xDC00);
          i++;
        }
      }
      if (code < 0x80) bytes.push(code);
      else if (code < 0x800) bytes.push(0xC0 | (code >> 6), 0x80 | (code & 0x3F));
      else if (code < 0x10000) bytes.push(0xE0 | (code >> 12), 0x80 | ((code >> 6) & 0x3F), 0x80 | (code & 0x3F));
      else bytes.push(0xF0 | (code >> 18), 0x80 | ((code >> 12) & 0x3F), 0x80 | ((code >> 6) & 0x3F), 0x80 | (code & 0x3F));
    }
    return bytes;
  }

  function bridgeBytesToUtf8(bytes) {
    let out = '';
    for (let i = 0; i < bytes.length;) {
      const b0 = bytes[i++];
      if (b0 < 0x80) out += String.fromCharCode(b0);
      else if ((b0 & 0xE0) === 0xC0 && i < bytes.length) {
        out += String.fromCharCode(((b0 & 0x1F) << 6) | (bytes[i++] & 0x3F));
      } else if ((b0 & 0xF0) === 0xE0 && i + 1 < bytes.length) {
        const b1 = bytes[i++] & 0x3F;
        const b2 = bytes[i++] & 0x3F;
        out += String.fromCharCode(((b0 & 0x0F) << 12) | (b1 << 6) | b2);
      } else if ((b0 & 0xF8) === 0xF0 && i + 2 < bytes.length) {
        const b1 = bytes[i++] & 0x3F;
        const b2 = bytes[i++] & 0x3F;
        const b3 = bytes[i++] & 0x3F;
        const cp = ((b0 & 0x07) << 18) | (b1 << 12) | (b2 << 6) | b3;
        const adj = cp - 0x10000;
        out += String.fromCharCode(0xD800 + (adj >> 10), 0xDC00 + (adj & 0x3FF));
      }
    }
    return out;
  }

  function bridgeEncodeBase64(bytes) {
    let out = '';
    for (let i = 0; i < bytes.length; i += 3) {
      const b0 = bytes[i];
      const has1 = i + 1 < bytes.length;
      const has2 = i + 2 < bytes.length;
      const b1 = has1 ? bytes[i + 1] : 0;
      const b2 = has2 ? bytes[i + 2] : 0;
      const trip = (b0 << 16) | (b1 << 8) | b2;
      out += BRIDGE_B64_CHARS[(trip >> 18) & 0x3F];
      out += BRIDGE_B64_CHARS[(trip >> 12) & 0x3F];
      out += has1 ? BRIDGE_B64_CHARS[(trip >> 6) & 0x3F] : '=';
      out += has2 ? BRIDGE_B64_CHARS[trip & 0x3F] : '=';
    }
    return out;
  }

  function bridgeDecodeBase64(b64) {
    const clean = String(b64 || '').replace(/[^A-Za-z0-9+/=]/g, '');
    const bytes = [];
    for (let i = 0; i < clean.length; i += 4) {
      const c0 = BRIDGE_B64_CHARS.indexOf(clean[i]);
      const c1 = BRIDGE_B64_CHARS.indexOf(clean[i + 1]);
      const ch2 = clean[i + 2];
      const ch3 = clean[i + 3];
      if (c0 < 0 || c1 < 0) break;
      const c2 = ch2 && ch2 !== '=' ? BRIDGE_B64_CHARS.indexOf(ch2) : -1;
      const c3 = ch3 && ch3 !== '=' ? BRIDGE_B64_CHARS.indexOf(ch3) : -1;
      const trip = (c0 << 18) | (c1 << 12) | ((c2 >= 0 ? c2 : 0) << 6) | (c3 >= 0 ? c3 : 0);
      bytes.push((trip >> 16) & 0xFF);
      if (c2 >= 0) bytes.push((trip >> 8) & 0xFF);
      if (c3 >= 0) bytes.push(trip & 0xFF);
    }
    return bytes;
  }

  function bridgeSealWithKey(plaintext, secretKey) {
    const clean = String(plaintext || '');
    if (!clean) return '';
    if (typeof window !== 'undefined' && window.CelikVaultCodec && typeof window.CelikVaultCodec.sealWithKey === 'function') {
      return window.CelikVaultCodec.sealWithKey(clean, secretKey);
    }
    const pBytes = bridgeUtf8ToBytes(clean);
    const rawKey = bridgeUtf8ToBytes(String(secretKey || 'celik-kodu-default-seal'));
    const kBytes = rawKey.length ? rawKey : [99, 101, 108, 105, 107];
    const xBytes = pBytes.map((b, idx) => (b ^ kBytes[idx % kBytes.length] ^ ((idx * 31 + 17) & 0xFF)) & 0xFF);
    return 'v1:' + bridgeEncodeBase64(xBytes);
  }

  function bridgeUnsealWithKey(sealed, secretKey) {
    const raw = String(sealed || '').trim();
    if (!raw || !raw.startsWith('v1:')) return '';
    if (typeof window !== 'undefined' && window.CelikVaultCodec && typeof window.CelikVaultCodec.unsealWithKey === 'function') {
      return window.CelikVaultCodec.unsealWithKey(raw, secretKey);
    }
    const xBytes = bridgeDecodeBase64(raw.slice(3));
    const rawKey = bridgeUtf8ToBytes(String(secretKey || 'celik-kodu-default-seal'));
    const kBytes = rawKey.length ? rawKey : [99, 101, 108, 105, 107];
    const pBytes = xBytes.map((b, idx) => (b ^ kBytes[idx % kBytes.length] ^ ((idx * 31 + 17) & 0xFF)) & 0xFF);
    return bridgeBytesToUtf8(pBytes);
  }

  function getWatchVaultSecret(uid, sealRef = '') {
    try {
      const ref = String(sealRef || '').trim();
      if (ref.length >= 10) return ref;
      const stateSeal = localStorage.getItem(`celik_kodu_cloud_seal_user_state_${uid}`);
      if (stateSeal && stateSeal.length >= 10) return stateSeal;
      const userSeal = localStorage.getItem(`celik_kodu_cloud_seal_${uid}`);
      if (userSeal && userSeal.length >= 10) return userSeal;
    } catch {}
    return `celik-watch-vault:${uid || 'anon'}`;
  }

  function sealWatchSecret(plainVal, uid, sealRef = '') {
    const clean = String(plainVal || '').trim();
    if (!clean) return '';
    return bridgeSealWithKey(clean, getWatchVaultSecret(uid, sealRef));
  }

  function unsealWatchSecret(sealedVal, uid, sealRef = '') {
    const raw = String(sealedVal || '').trim();
    if (!raw) return '';
    if (!raw.startsWith('v1:')) return raw;
    const candidates = [
      sealRef,
      (() => { try { return localStorage.getItem(`celik_kodu_cloud_seal_user_state_${uid}`); } catch { return ''; } })(),
      (() => { try { return localStorage.getItem(`celik_kodu_cloud_seal_${uid}`); } catch { return ''; } })(),
      `celik-watch-vault:${uid || 'anon'}`
    ].filter(Boolean);
    for (const keyCandidate of candidates) {
      const out = bridgeUnsealWithKey(raw, keyCandidate);
      if (out) return out;
    }
    return '';
  }

  function readWatchVault(uid) {
    if (!uid) return null;
    try {
      const raw = localStorage.getItem(`${WATCH_VAULT_KEY_PREFIX}${uid}`);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : null;
    } catch {
      return null;
    }
  }

  function writeWatchVault(uid, updates = {}, scheduleSync = true) {
    if (!uid) return null;
    const seal = getWatchVaultSecret(uid);
    const prev = readWatchVault(uid) || {};
    const nextVault = {
      enabled: updates.enabled !== undefined ? Boolean(updates.enabled) : (prev.enabled !== false),
      sealedTredict: updates.tredictToken !== undefined
        ? sealWatchSecret(updates.tredictToken, uid, seal)
        : (prev.sealedTredict || ''),
      sealedIntervals: updates.intervalsToken !== undefined
        ? sealWatchSecret(updates.intervalsToken, uid, seal)
        : (prev.sealedIntervals || ''),
      sealedGateway: updates.gatewayBase !== undefined
        ? sealWatchSecret(normalizeGatewayBase(updates.gatewayBase), uid, seal)
        : (prev.sealedGateway || ''),
      sealRef: seal,
      updatedAt: Date.now()
    };
    try {
      localStorage.setItem(`${WATCH_VAULT_KEY_PREFIX}${uid}`, JSON.stringify(nextVault));
      localStorage.setItem(`${GARMIN_ENABLED_PREFIX}${uid}`, nextVault.enabled ? 'true' : 'false');
      localStorage.removeItem(`${TREDICT_TOKEN_KEY}_${uid}`);
      localStorage.removeItem(`${INTERVALS_TOKEN_KEY}_${uid}`);
      localStorage.removeItem(`${GATEWAY_URL_KEY}_${uid}`);
    } catch {}
    if (scheduleSync && typeof window !== 'undefined' && typeof window.scheduleUserStateCloudSync === 'function') {
      try { window.scheduleUserStateCloudSync(uid); } catch {}
    }
    return nextVault;
  }

  function migrateLegacyWatchSecretsToVault(uid) {
    if (!uid) return null;
    try {
      const legT = String(localStorage.getItem(`${TREDICT_TOKEN_KEY}_${uid}`) || '').trim();
      const legI = String(localStorage.getItem(`${INTERVALS_TOKEN_KEY}_${uid}`) || '').trim();
      const legG = normalizeGatewayBase(localStorage.getItem(`${GATEWAY_URL_KEY}_${uid}`) || '');
      if (!legT && !legI && !legG) return null;
      const exp = localStorage.getItem(`${GARMIN_ENABLED_PREFIX}${uid}`);
      return writeWatchVault(uid, {
        enabled: exp === 'false' ? false : true,
        tredictToken: legT,
        intervalsToken: legI,
        gatewayBase: legG
      }, false);
    } catch {
      return null;
    }
  }

  function normalizeGatewayBase(rawUrl) {
    const trimmed = String(rawUrl || '').trim().replace(/\/+$/, '');
    if (!trimmed || !/^https:\/\//i.test(trimmed)) return '';
    return trimmed.replace(/\/api\/tredict(?:\/.*)?$/i, '');
  }

  function getUserTredictToken(uidOverride) {
    const uid = uidOverride || getActiveUidSafe();
    if (!uid) return '';
    try {
      const vault = readWatchVault(uid);
      if (vault && vault.sealedTredict) {
        const unsealed = unsealWatchSecret(vault.sealedTredict, uid, vault.sealRef || '');
        if (unsealed) return unsealed.trim();
      }
      const leg = String(localStorage.getItem(`${TREDICT_TOKEN_KEY}_${uid}`) || '').trim();
      if (leg) {
        migrateLegacyWatchSecretsToVault(uid);
        return leg;
      }
      return '';
    } catch { return ''; }
  }

  function getUserIntervalsToken(uidOverride) {
    const uid = uidOverride || getActiveUidSafe();
    if (!uid) return '';
    try {
      const vault = readWatchVault(uid);
      if (vault && vault.sealedIntervals) {
        const unsealed = unsealWatchSecret(vault.sealedIntervals, uid, vault.sealRef || '');
        if (unsealed) return unsealed.trim();
      }
      const leg = String(localStorage.getItem(`${INTERVALS_TOKEN_KEY}_${uid}`) || '').trim();
      if (leg) {
        migrateLegacyWatchSecretsToVault(uid);
        return leg;
      }
      return '';
    } catch { return ''; }
  }

  function getUserGatewayBase(uidOverride) {
    const uid = uidOverride || getActiveUidSafe();
    if (!uid) return '';
    try {
      const vault = readWatchVault(uid);
      if (vault && vault.sealedGateway) {
        const unsealed = unsealWatchSecret(vault.sealedGateway, uid, vault.sealRef || '');
        if (unsealed) return normalizeGatewayBase(unsealed);
      }
      return normalizeGatewayBase(localStorage.getItem(`${GATEWAY_URL_KEY}_${uid}`) || '');
    } catch { return ''; }
  }

  function hasGarminCredentialsConfigured(uidOverride) {
    return Boolean(getUserTredictToken(uidOverride) || getUserIntervalsToken(uidOverride));
  }
  window.hasGarminCredentialsConfigured = hasGarminCredentialsConfigured;

  function makeSyntheticJsonResponse(payload, status = 200) {
    return {
      ok: status >= 200 && status < 300,
      status,
      headers: {
        get: (name) => (String(name || '').toLowerCase() === 'content-type' ? 'application/json' : '')
      },
      json: async () => payload
    };
  }

  function mapIntervalsTypeToSport(rawType) {
    const t = String(rawType || '').toLowerCase().trim();
    if (t.includes('walk') || t.includes('hike')) {
      return { sportType: 'walking', subSportType: 'walking' };
    }
    if (t.includes('run')) {
      return { sportType: 'running', subSportType: t.includes('treadmill') ? 'treadmill' : 'generic' };
    }
    if (t.includes('row')) {
      return { sportType: 'fitness_equipment', subSportType: 'indoor_rowing' };
    }
    if (t.includes('weight') || t.includes('strength')) {
      return { sportType: 'training', subSportType: 'strength_training' };
    }
    if (t.includes('ride') || t.includes('cycl') || t.includes('bike')) {
      return { sportType: 'cycling', subSportType: t.includes('indoor') ? 'virtual_activity' : 'generic' };
    }
    return { sportType: t || 'other', subSportType: 'generic' };
  }

  function shiftDateIsoDays(daysOffset) {
    const d = new Date();
    d.setDate(d.getDate() + Number(daysOffset || 0));
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  async function executeDirectIntervalsBrowserFallback(apiPath, options, intervalsToken) {
    const cleanToken = String(intervalsToken || '').trim();
    if (!cleanToken) return null;
    const authHeader = 'Basic ' + bridgeEncodeBase64(bridgeUtf8ToBytes(`API_KEY:${cleanToken}`));
    const base = 'https://intervals.icu/api/v1/athlete/0';
    const qIdx = apiPath.indexOf('?');
    const route = qIdx >= 0 ? apiPath.slice(0, qIdx) : apiPath;
    const qs = qIdx >= 0 ? apiPath.slice(qIdx + 1) : '';
    const daysMatch = qs.match(/(?:^|&)days=(\d+)/);
    const daysNum = daysMatch ? Math.min(90, Math.max(1, Number(daysMatch[1]))) : 21;

    const icuFetch = async (url, reqOpts = {}) => {
      const res = await fetch(url, {
        ...reqOpts,
        headers: {
          Authorization: authHeader,
          ...(reqOpts.headers || {})
        }
      });
      if (res.status === 401 || res.status === 403) {
        const err = new Error('WATCH_AUTH_FAILED');
        err.code = 'WATCH_AUTH_FAILED';
        throw err;
      }
      return res;
    };

    if (route.endsWith('/health')) {
      const res = await icuFetch(base);
      if (!res.ok) return null;
      const athlete = await res.json();
      return makeSyntheticJsonResponse({
        ok: true,
        connected: true,
        tredict: false,
        intervals: {
          ok: true,
          connected: true,
          athlete: athlete?.name || athlete?.id || '0'
        },
        source: 'intervals_direct_browser'
      });
    }

    if (route.endsWith('/activities')) {
      const oldest = shiftDateIsoDays(-daysNum);
      const newest = shiftDateIsoDays(1);
      const res = await icuFetch(`${base}/activities?oldest=${oldest}&newest=${newest}`);
      if (!res.ok) return null;
      const rawList = await res.json();
      const activities = Array.isArray(rawList)
        ? rawList.filter(a => a && a.id).map(a => {
            const { sportType, subSportType } = mapIntervalsTypeToSport(a.type);
            const durSec = Number(a.moving_time || a.elapsed_time || 0);
            const totalSec = Number(a.elapsed_time || a.moving_time || durSec);
            const distM = Number(a.distance || 0);
            const avgCad = Number(a.average_cadence || 0) || null;
            const avgSpeedMs = Number(a.average_speed || 0) || (distM > 0 && durSec > 0 ? (distM / durSec) : 0);
            const estPace = (distM > 0 && durSec > 0) ? Math.round(durSec / (distM / 1000)) : (Number(a.pace || 0) || null);
            const estSteps = Number(a.steps || 0) || ((avgCad && durSec > 0) ? Math.round((avgCad * durSec) / 60) : null);
            const estStride = Number(a.average_stride || 0) || ((distM > 0 && estSteps > 0) ? Math.round((distM / estSteps) * 100) / 100 : null);
            return {
              id: String(a.id),
              date: a.start_date || a.start_date_local || '',
              title: a.name || '',
              sportType,
              subSportType,
              summary: {
                duration: durSec,
                durationTotal: totalSec,
                durationPaused: Math.max(0, totalSec - durSec),
                distance: distM,
                calories: Number(a.calories || 0),
                heartrate: Number(a.average_hr || a.average_heartrate || 0) || null,
                heartrateMax: Number(a.max_hr || a.max_heartrate || 0) || null,
                heartrateMin: Number(a.min_hr || a.min_heartrate || 0) || null,
                pace: estPace,
                speed: avgSpeedMs || null,
                speedMax: Number(a.max_speed || 0) || null,
                cadence: avgCad,
                cadenceMax: Number(a.max_cadence || 0) || null,
                steps: estSteps,
                strideLength: estStride,
                ascent: a.total_elevation_gain != null ? Number(a.total_elevation_gain) : null,
                descent: a.total_elevation_loss != null ? Number(a.total_elevation_loss) : null,
                power: Number(a.average_watts || 0) || null,
                powerMax: Number(a.max_watts || 0) || null,
                respirationRate: Number(a.average_respiration_rate || 0) || null,
                temperature: a.average_temp != null ? Number(a.average_temp) : null,
                trainingLoad: Number(a.icu_training_load || 0) || null
              },
              rounds: [],
              sourceProvider: 'intervals'
            };
          })
        : [];
      return makeSyntheticJsonResponse({
        ok: true,
        activities,
        source: 'intervals_direct_browser'
      });
    }

    if (route.endsWith('/wellness')) {
      const oldest = shiftDateIsoDays(-daysNum);
      const newest = shiftDateIsoDays(0);
      const res = await icuFetch(`${base}/wellness?oldest=${oldest}&newest=${newest}`);
      if (!res.ok) return null;
      const rawList = await res.json();
      const daily = Array.isArray(rawList)
        ? rawList.filter(w => w && w.id).map(w => ({
            date: String(w.id).slice(0, 10),
            steps: Number(w.steps || 0),
            floorsClimbed: Number(w.floorsClimbed || 0),
            restingHR: w.restingHR ? Number(w.restingHR) : null,
            sleepScore: w.sleepScore ? Number(w.sleepScore) : null
          }))
        : [];
      return makeSyntheticJsonResponse({
        ok: true,
        daily,
        source: 'intervals_direct_browser'
      });
    }

    if (route.endsWith('/push-workout')) {
      let bodyObj = {};
      try { bodyObj = options.body ? JSON.parse(options.body) : {}; } catch {}
      const events = Array.isArray(bodyObj.intervalsEvents) ? bodyObj.intervalsEvents : [];
      if (events.length === 0) return null;
      const res = await icuFetch(`${base}/events/bulk`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(events)
      });
      if (!res.ok) return null;
      const created = await res.json();
      return makeSyntheticJsonResponse({
        ok: true,
        directCalendarSync: true,
        count: Array.isArray(created) ? created.length : events.length,
        workouts: Array.isArray(created) ? created : events,
        source: 'intervals_direct_browser'
      });
    }

    if (route.endsWith('/activity-update')) {
      let bodyObj = {};
      try { bodyObj = options.body ? JSON.parse(options.body) : {}; } catch {}
      const actId = String(bodyObj.activityId || '').trim();
      const title = String(bodyObj.title || '').trim();
      if (actId.startsWith('i') && title) {
        await icuFetch(`https://intervals.icu/api/v1/activity/${encodeURIComponent(actId)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: title })
        });
      }
      return makeSyntheticJsonResponse({ ok: true, source: 'intervals_direct_browser' });
    }

    if (route.endsWith('/delete-dates')) {
      let bodyObj = {};
      try { bodyObj = options.body ? JSON.parse(options.body) : {}; } catch {}
      const dates = Array.isArray(bodyObj.dates) ? bodyObj.dates : [];
      let deletedCount = 0;
      if (dates.length > 0) {
        const sorted = [...dates].sort();
        const evRes = await icuFetch(`${base}/events?oldest=${sorted[0]}&newest=${sorted[sorted.length - 1]}`);
        if (evRes.ok) {
          const evList = await evRes.json();
          const dateSet = new Set(sorted);
          const toDel = Array.isArray(evList) ? evList.filter(e => e && e.id && dateSet.has(String(e.start_date_local || '').slice(0, 10)) && String(e.description || '').includes('Çelik Kodu')) : [];
          for (const ev of toDel) {
            const delRes = await icuFetch(`${base}/events/${encodeURIComponent(ev.id)}`, { method: 'DELETE' });
            if (delRes.ok) deletedCount++;
          }
        }
      }
      return makeSyntheticJsonResponse({ ok: true, deletedCount, source: 'intervals_direct_browser' });
    }

    return null;
  }

  function buildGatewayTargetUrls(apiPath, uidOverride) {
    const cleanPath = apiPath.startsWith('/api/tredict')
      ? apiPath
      : `/api/tredict/${apiPath.replace(/^\/+/, '')}`;
    const isLocalHost = typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
    const currentOrigin = typeof window !== 'undefined' ? String(window.location.origin || '') : '';
    const customBase = getUserGatewayBase(uidOverride);
    let centralBridgeBase = '';
    try {
      centralBridgeBase = normalizeGatewayBase(localStorage.getItem('celik_kodu_central_bridge_url') || '');
    } catch {}

    const urls = [];
    const pushUnique = u => {
      if (u && !urls.includes(u)) urls.push(u);
    };

    if (customBase) pushUnique(`${customBase}${cleanPath}`);
    if (centralBridgeBase) pushUnique(`${centralBridgeBase}${cleanPath}`);
    if (isLocalHost || (typeof window !== 'undefined' && (window.location.protocol === 'https:' || window.location.protocol === 'http:'))) {
      pushUnique(cleanPath);
    }
    if (currentOrigin !== DEFAULT_CLOUD_GATEWAY_BASE) {
      pushUnique(`${DEFAULT_CLOUD_GATEWAY_BASE}${cleanPath}`);
    }
    return urls;
  }

  function recordWatchBridgeTelemetry(action, inputSummary, outcome, severity = 'error') {
    try {
      if (typeof window !== 'undefined' && window.CelikKaraKutu && typeof window.CelikKaraKutu.record === 'function') {
        window.CelikKaraKutu.record({
          gate: 'K2',
          severity: severity === 'warn' ? 'warn' : 'error',
          module: 'Saat Köprüsü',
          action: String(action || 'Saat İletişimi'),
          inputSummary: String(inputSummary || ''),
          outcome: String(outcome || 'Saat servisine ulaşılamadı')
        });
      }
    } catch {}
  }

  async function fetchGarminBridge(apiPath, options = {}) {
    const uid = options.uid || getActiveUidSafe();
    const cleanRoute = String(apiPath || '').split('?')[0] || '/api/tredict';
    const tredictToken = options.tredictToken !== undefined
      ? String(options.tredictToken || '').trim()
      : getUserTredictToken(uid);
    const intervalsToken = options.intervalsToken !== undefined
      ? String(options.intervalsToken || '').trim()
      : getUserIntervalsToken(uid);
    const customGatewayOverride = options.gatewayBase !== undefined
      ? normalizeGatewayBase(options.gatewayBase)
      : '';

    if (!tredictToken && !intervalsToken) {
      const err = new Error('MISSING_USER_WATCH_TOKEN');
      err.code = 'MISSING_USER_WATCH_TOKEN';
      recordWatchBridgeTelemetry('Saat Anahtarı Eksik', cleanRoute, 'Kullanıcı saat bağlantı anahtarı tanımlı değil', 'warn');
      throw err;
    }

    const headers = { ...(options.headers || {}) };
    if (tredictToken) headers['X-Tredict-Token'] = tredictToken;
    if (intervalsToken) headers['X-Intervals-Token'] = intervalsToken;
    headers['X-Client-Tz-Offset'] = String(new Date().getTimezoneOffset());

    const fetchOpts = { ...options, headers };
    delete fetchOpts.uid;
    delete fetchOpts.tredictToken;
    delete fetchOpts.intervalsToken;
    delete fetchOpts.gatewayBase;
    delete fetchOpts.silentBackground;

    let targets = buildGatewayTargetUrls(apiPath, uid);
    if (customGatewayOverride) {
      const cleanPath = apiPath.startsWith('/api/tredict')
        ? apiPath
        : `/api/tredict/${apiPath.replace(/^\/+/, '')}`;
      targets = [`${customGatewayOverride}${cleanPath}`, ...targets.filter(u => !u.startsWith(customGatewayOverride))];
    }

    let authError = null;
    let lastHttpDetail = '';
    for (const targetUrl of targets) {
      try {
        const res = await fetch(targetUrl, fetchOpts);
        const ct = String(res.headers.get('content-type') || '').toLowerCase();
        if (res.status === 401 || res.status === 403) {
          authError = new Error('WATCH_AUTH_FAILED');
          authError.code = 'WATCH_AUTH_FAILED';
          lastHttpDetail = `HTTP ${res.status}`;
          continue;
        }
        if ((res.ok || res.status === 400) && ct.includes('application/json')) {
          if (res.ok) {
            try {
              if (typeof window !== 'undefined' && window.CelikKaraKutu && typeof window.CelikKaraKutu.resolveAction === 'function') {
                window.CelikKaraKutu.resolveAction({ uid, gate: 'K2', inputMatch: cleanRoute });
              }
            } catch {}
          } else {
            try {
              const errJson = await res.clone().json();
              const layerTag = errJson && errJson.layer ? `[${errJson.layer}] ` : '';
              recordWatchBridgeTelemetry('Saat Köprüsü İsteği', cleanRoute, `${layerTag}${(errJson && errJson.error) || 'HTTP 400 Geçersiz istek'}`);
            } catch {}
          }
          return res;
        }
        lastHttpDetail = `HTTP ${res.status}`;
      } catch (fetchErr) {
        lastHttpDetail = String((fetchErr && fetchErr.message) || fetchErr || 'Ağ hatası');
      }
    }

    if (intervalsToken) {
      try {
        const directRes = await executeDirectIntervalsBrowserFallback(apiPath, options, intervalsToken);
        if (directRes) {
          if (directRes.ok) {
            try {
              if (typeof window !== 'undefined' && window.CelikKaraKutu && typeof window.CelikKaraKutu.resolveAction === 'function') {
                window.CelikKaraKutu.resolveAction({ uid, gate: 'K2', inputMatch: cleanRoute });
              }
            } catch {}
          }
          return directRes;
        }
      } catch (directErr) {
        if (directErr && (directErr.code === 'WATCH_AUTH_FAILED' || directErr.message === 'WATCH_AUTH_FAILED')) {
          authError = directErr;
        } else {
          lastHttpDetail = String((directErr && directErr.message) || directErr || lastHttpDetail);
        }
      }
    }

    if (authError) {
      recordWatchBridgeTelemetry('Saat Yetkilendirme', cleanRoute, 'Saat bağlantı anahtarı reddedildi (401/403)');
      throw authError;
    }
    const gwErr = new Error('CLOUD_GATEWAY_UNREACHABLE');
    gwErr.code = 'CLOUD_GATEWAY_UNREACHABLE';
    const isSilentTransientNet = Boolean(options.silentBackground) && /load failed|failed to fetch|networkerror|aborterror|aborted/i.test(lastHttpDetail);
    if (!isSilentTransientNet) {
      recordWatchBridgeTelemetry('Vercel Saat Köprüsü', cleanRoute, lastHttpDetail || 'Bulut saat geçidine ulaşılamadı');
    }
    throw gwErr;
  }

  // Kişisel sağlık verileri kaynak kodda sabit tutulmaz; yalnızca kullanıcının kendi yerel önbelleğinden okunur
  const DEFAULT_GARMIN_WELLNESS_STEPS = {};

  const MUSCLE_TO_GARMIN_MAP = {
    chest: ['CHEST'],
    back: ['LATS', 'TRAPS', 'LOWER_BACK'],
    shoulders: ['SHOULDERS', 'TRAPS'],
    biceps: ['BICEPS', 'FOREARM'],
    triceps: ['TRICEPS'],
    quads: ['QUADS', 'ADDUCTORS', 'HIPS'],
    hamstrings: ['HAMSTRINGS'],
    glutes: ['GLUTES', 'HIPS', 'ABDUCTORS'],
    calves: ['CALVES'],
    calves_grip: ['CALVES', 'FOREARM'],
    forearms: ['FOREARM'],
    core: ['ABS', 'OBLIQUES', 'HIPS', 'LOWER_BACK']
  };

  // Kullanıcıya özel manifestolar yalnızca kendi yerel depolamasında tutulur
  const DEFAULT_SENT_MANIFESTS = {};

  // Sabit test seansları kaldırıldı; yalnızca gerçek senkronize edilen seanslar tutulur
  const LEGACY_TEST_ACTIVITY_IDS = new Set([
    'o5bRRWBN3piMYWtXuUm4sM',
    'utretVdwLMwDYvpHw4S1wR',
    'sYv3SjBS7jACqo9gTtwAMi',
    '54kfVj63bYftp4tVPJTs46',
    'cH1DvAZDqdk9LG9ftFa7RG',
    '2gzbkdRoYTPQCHsswdMP2d'
  ]);
  const FALLBACK_GARMIN_ACTIVITIES = [];

  function escHtml(str) {
    if (typeof window.escapeHTML === 'function') return window.escapeHTML(String(str ?? ''));
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  // ─── KULLANICI BAZLI GARMIN AKTİVASYON KONTROLÜ (GARMIN KULLANMAYAN KULLANICI KORUMASI) ───
  function getCurrentUserObj() {
    try {
      if (typeof window.getActiveUser === 'function') {
        const u = window.getActiveUser();
        if (u) return u;
      }
      const rawSession = localStorage.getItem('celik_kodu_session');
      if (rawSession) {
        const sess = JSON.parse(rawSession);
        if (sess && sess.userId) {
          return {
            id: sess.userId,
            name: sess.name || sess.username || '',
            role: sess.role || (sess.userId === 'usr_admin' ? 'admin' : 'user')
          };
        }
      }
      const activeUid = localStorage.getItem('celik_kodu_active_user_id');
      if (activeUid) {
        return {
          id: activeUid,
          name: '',
          role: activeUid === 'usr_admin' ? 'admin' : 'user'
        };
      }
    } catch {}
    return null;
  }

  function getActiveUidSafe() {
    const u = getCurrentUserObj();
    return (u && u.id) ? u.id : '';
  }

  function getScopedGarminKey(baseKey, uidOverride) {
    return `${baseKey}_${uidOverride || getActiveUidSafe()}`;
  }

  function migrateLegacyGarminStorageToOwner() {
    try {
      const legacyKeys = [
        TELEMETRY_STORAGE_KEY,
        WELLNESS_STEPS_KEY,
        RESOLVED_SETS_KEY,
        OUTBOX_PLANS_KEY,
        SENT_MANIFESTS_KEY
      ];
      legacyKeys.forEach(baseKey => {
        const legacyVal = localStorage.getItem(baseKey);
        if (legacyVal !== null) {
          const ownerKey = `${baseKey}_usr_admin`;
          if (!localStorage.getItem(ownerKey)) {
            localStorage.setItem(ownerKey, legacyVal);
          }
          localStorage.removeItem(baseKey);
        }
      });
      localStorage.removeItem('celik_workout_logs');
    } catch {}
  }

  function isGarminEnabledForCurrentUser(uidOverride) {
    const uid = uidOverride || getActiveUidSafe();
    if (!uid) return false;
    try {
      const vault = readWatchVault(uid);
      if (vault && typeof vault.enabled === 'boolean') {
        if (!vault.enabled) return false;
        if (vault.sealedTredict || vault.sealedIntervals) return true;
      }
      const explicit = localStorage.getItem(GARMIN_ENABLED_PREFIX + uid);
      if (explicit === 'true') return true;
      if (explicit === 'false') return false;
      if (hasGarminCredentialsConfigured(uid)) return true;
      return Boolean(localStorage.getItem(`${TELEMETRY_STORAGE_KEY}_${uid}`));
    } catch {}
    return false;
  }
  window.isGarminEnabledForCurrentUser = isGarminEnabledForCurrentUser;

  window.toggleGarminIntegrationForUser = function (enableFlag) {
    const u = getCurrentUserObj();
    if (!u || !u.id) return;
    const uid = u.id;
    const nextVal = typeof enableFlag === 'boolean' ? enableFlag : !isGarminEnabledForCurrentUser();
    if (nextVal && !hasGarminCredentialsConfigured(uid)) {
      if (typeof window.openGarminSetupModal === 'function') {
        window.openGarminSetupModal();
      }
      return;
    }
    try {
      const prevVault = readWatchVault(uid);
      if (prevVault) {
        writeWatchVault(uid, { enabled: nextVal }, true);
      } else {
        localStorage.setItem(GARMIN_ENABLED_PREFIX + uid, nextVal ? 'true' : 'false');
      }
    } catch {}
    refreshGarminPanelsForUserState();
    if (nextVal) {
      setTimeout(syncActiveSchedulesOnBoot, 200);
      setTimeout(syncGarminActivitiesSilent, 400);
    }
    if (typeof showToast === 'function') {
      showToast(nextVal
        ? 'Saat bağlantısı aktif edildi.'
        : 'Saat bağlantısı bu hesap için kapatıldı.');
    }
  };

  function toGarminMuscleTags(ourMuscles) {
    return [...new Set((ourMuscles || []).flatMap(m => MUSCLE_TO_GARMIN_MAP[m] || [String(m).toUpperCase()]))];
  }

  function inferCategoryFromPrimaryMuscle(primaryMuscles) {
    const p = (primaryMuscles || [])[0] || '';
    if (p === 'chest') return 'bench_press';
    if (p === 'back') return 'row';
    if (p === 'shoulders') return 'shoulder_press';
    if (p === 'biceps') return 'curl';
    if (p === 'triceps') return 'triceps_extension';
    if (p === 'quads') return 'squat';
    if (p === 'hamstrings') return 'deadlift';
    if (p === 'glutes') return 'hip_raise';
    if (p === 'calves' || p === 'calves_grip') return 'calf_raise';
    if (p === 'core') return 'core';
    return 'total_body';
  }

  // ─── GÖREV 1: LIBRARY-GUARD İLE KAS KIYASLAMASI VE GARMIN DOĞRULUK ANALİZİ ───
  function auditExerciseWithLibraryGuard(exOrId) {
    const exObj = typeof exOrId === 'object' && exOrId !== null
      ? exOrId
      : (typeof EXERCISES_DB !== 'undefined'
        ? EXERCISES_DB.find(x => x.id === exOrId || x.name === exOrId)
        : null);

    if (!exObj) {
      const fallbackLabel = typeof exOrId === 'string' ? exOrId : 'Özel Hareket';
      return {
        originalId: 'custom_unmapped',
        originalName: fallbackLabel,
        primaryMuscles: [],
        secondaryMuscles: [],
        fitCategory: 'total_body',
        fitName: '',
        fitNote: `${fallbackLabel} [id:custom_unmapped]`,
        matchType: 'unmapped_noted',
        muscleAccuracyPct: 100
      };
    }

    const libPrimary = Array.isArray(exObj.primaryMuscles) ? exObj.primaryMuscles : [];
    const libSecondary = Array.isArray(exObj.secondaryMuscles) ? exObj.secondaryMuscles : [];
    const expectedGarminTags = new Set(toGarminMuscleTags([...libPrimary, ...libSecondary]));
    const garminTags = new Set([...(exObj.garminPrimaryMuscles || []), ...(exObj.garminSecondaryMuscles || [])]);

    const hasExactGarminCounterpart = Boolean(exObj.fitName && exObj.garminMatchType !== 'unmapped_noted');
    let matchedCount = 0;
    expectedGarminTags.forEach(tag => {
      if (garminTags.has(tag)) matchedCount++;
    });
    const muscleAccuracyPct = expectedGarminTags.size > 0
      ? Math.round((matchedCount / expectedGarminTags.size) * 100)
      : 100;

    if (!hasExactGarminCounterpart) {
      return {
        originalId: exObj.id,
        originalName: exObj.name,
        primaryMuscles: libPrimary,
        secondaryMuscles: libSecondary,
        fitCategory: exObj.fitCategory || inferCategoryFromPrimaryMuscle(libPrimary),
        fitName: '',
        fitNote: exObj.fitNote || `${exObj.name} [id:${exObj.id}]`,
        matchType: 'unmapped_noted',
        muscleAccuracyPct: 100
      };
    }

    return {
      originalId: exObj.id,
      originalName: exObj.name,
      primaryMuscles: libPrimary,
      secondaryMuscles: libSecondary,
      fitCategory: exObj.fitCategory || inferCategoryFromPrimaryMuscle(libPrimary),
      fitName: exObj.fitName,
      fitNote: exObj.fitNote ? `${exObj.name} (${exObj.fitNote}) [id:${exObj.id}]` : `${exObj.name} [id:${exObj.id}]`,
      matchType: 'exact_verified',
      muscleAccuracyPct
    };
  }

  function auditAllLibraryExercises() {
    if (typeof EXERCISES_DB === 'undefined') return { total: 0, exactCount: 0, unmappedNotedCount: 0, items: [] };
    const items = EXERCISES_DB.map(ex => auditExerciseWithLibraryGuard(ex));
    const exactCount = items.filter(i => i.matchType === 'exact_verified').length;
    const unmappedNotedCount = items.filter(i => i.matchType === 'unmapped_noted').length;
    return {
      total: items.length,
      exactCount,
      unmappedNotedCount,
      items
    };
  }

  function getSentManifestsMap() {
    if (!isGarminEnabledForCurrentUser()) return {};
    try {
      const raw = localStorage.getItem(getScopedGarminKey(SENT_MANIFESTS_KEY));
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return { ...DEFAULT_SENT_MANIFESTS, ...parsed };
        }
      }
    } catch {}
    return { ...DEFAULT_SENT_MANIFESTS };
  }

  function parseSingleRepCount(rawReps, fallback = 10) {
    const s = String(rawReps ?? '').trim();
    const rangeMatch = s.match(/(\d+)\s*[-–]\s*(\d+)/);
    if (rangeMatch) {
      const a = parseInt(rangeMatch[1], 10);
      const b = parseInt(rangeMatch[2], 10);
      if (a > 0 && b > 0) return Math.round((a + b) / 2);
    }
    const firstMatch = s.match(/\d+/);
    if (firstMatch) {
      const val = parseInt(firstMatch[0], 10);
      if (val > 0 && val <= 200) return val;
    }
    return fallback;
  }

  function hydrateExercisesWithWorkoutScheme(workoutObj, rawList) {
    const list = Array.isArray(rawList) ? rawList : [];
    const scheme = (workoutObj && workoutObj.scheme)
      || (workoutObj && workoutObj.customWorkout && workoutObj.customWorkout.scheme)
      || {};
    const baseSets = Number(scheme.sets || 3) || 3;
    const baseReps = scheme.reps || '10';
    const baseRest = Number(scheme.rest || 60) || 60;
    return list.map(item => {
      if (!item || typeof item !== 'object') return item;
      const exObj = typeof EXERCISES_DB !== 'undefined'
        ? EXERCISES_DB.find(x => x.id === (item.id || item.exerciseId) || x.name === item.name)
        : null;
      const rememberedWeight = (typeof window.getExerciseRememberedWeight === 'function' && (exObj || item))
        ? Number(window.getExerciseRememberedWeight(exObj || item) || 0)
        : 0;
      return Object.assign({}, item, {
        sets: item.sets || item.targetSets || baseSets,
        reps: item.reps || item.targetReps || baseReps,
        rest: item.rest || item.restSec || item.customRest || baseRest,
        weight: item.weight || item.targetWeight || rememberedWeight || 0
      });
    });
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
  window.stripWorkoutTitleDate = stripWorkoutTitleDate;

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
  window.formatWorkoutTitleWithDate = formatWorkoutTitleWithDate;

  function saveSentWorkoutManifest(workoutTitle, exercisesList, activityOrDateKey) {
    if (!isGarminEnabledForCurrentUser()) return null;
    const manifests = getSentManifestsMap();
    const key = activityOrDateKey || ('latest_' + String(workoutTitle || 'seans').toLowerCase().replace(/\s+/g, '_'));
    const plannedExercises = (exercisesList || []).map((item, idx) => {
      const audited = auditExerciseWithLibraryGuard(item.id || item.exerciseId || item.name || item);
      return {
        stepOrder: idx,
        originalId: audited.originalId,
        originalName: audited.originalName,
        primaryMuscles: audited.primaryMuscles,
        secondaryMuscles: audited.secondaryMuscles,
        plannedSets: Math.max(1, Number(item.sets || 3)),
        plannedReps: parseSingleRepCount(item.reps, 10),
        plannedWeight: Number(item.weight || item.targetWeight || 12),
        fitCategory: audited.fitCategory,
        fitName: audited.fitName,
        fitNote: audited.fitNote,
        matchType: audited.matchType
      };
    });

    const manifestObj = {
      manifestId: 'manifest_' + Date.now(),
      activityId: activityOrDateKey || null,
      title: workoutTitle || 'Çelik Kodu Güç Seansı',
      sentAt: new Date().toISOString(),
      plannedExercises
    };
    manifests[key] = manifestObj;
    manifests.__lastSent = manifestObj;
    try {
      localStorage.setItem(getScopedGarminKey(SENT_MANIFESTS_KEY), JSON.stringify(manifests));
      if (typeof window.scheduleUserStateCloudSync === 'function') window.scheduleUserStateCloudSync(getActiveUidSafe());
    } catch {}
    return manifestObj;
  }

  function buildManifestFromAppHistoryLog(appLog, localDatePrefix) {
    if (!appLog || !Array.isArray(appLog.exercises) || appLog.exercises.length === 0) return null;
    const plannedExercises = appLog.exercises.map((item, idx) => {
      const audited = auditExerciseWithLibraryGuard(item.id || item.exerciseId || item.name || item);
      const setsArr = Array.isArray(item.sets) ? item.sets.filter(s => s && s.completed !== false) : [];
      const plannedSets = setsArr.length > 0
        ? setsArr.length
        : Math.max(1, Number(item.completedSetsCount || item.completedSets || item.sets || 3));
      const plannedReps = setsArr.length > 0
        ? Math.max(1, Math.round(setsArr.reduce((sum, s) => sum + parseSingleRepCount(s.reps, 10), 0) / setsArr.length))
        : parseSingleRepCount(item.reps, 10);
      const plannedWeight = setsArr.length > 0
        ? Math.max(0, ...setsArr.map(s => Number(s.weight || 0)))
        : Number(item.maxWeight || item.weight || item.targetWeight || 0);
      return {
        stepOrder: idx,
        originalId: audited.originalId,
        originalName: item.name || audited.originalName,
        primaryMuscles: audited.primaryMuscles,
        secondaryMuscles: audited.secondaryMuscles,
        plannedSets,
        plannedReps,
        plannedWeight,
        loggedSetsArray: setsArr,
        isInterSetExtra: Boolean(item.isInterSetExtra),
        fitCategory: audited.fitCategory,
        fitName: audited.fitName,
        fitNote: audited.fitNote,
        matchType: audited.matchType
      };
    });
    const locSuffix = appLog.locationName ? ` (${appLog.locationName})` : '';
    const baseTitle = appLog.program || appLog.title || 'Çelik Kodu Güç Seansı';
    return {
      manifestId: 'manifest_applog_' + (appLog.id || localDatePrefix),
      activityId: appLog.garminActivityId || ('date_' + localDatePrefix),
      fromAppHistoryLogId: appLog.id,
      title: baseTitle.includes(locSuffix) ? baseTitle : (baseTitle + locSuffix),
      sentAt: appLog.date || localDatePrefix,
      plannedExercises
    };
  }

  function resolveStandaloneCardioSpec(activity) {
    if (!activity || typeof activity !== 'object') return null;
    const sub = String(activity.subSportType || '').toLowerCase().trim();
    const sp = String(activity.sportType || '').toLowerCase().trim();
    const titleLow = String(activity.title || '').toLowerCase().trim();
    if (sp === 'strength_training' || sp === 'training' || sub === 'strength_training' || sub === 'strength') {
      return null;
    }
    const rounds = Array.isArray(activity.rounds) ? activity.rounds : [];
    const hasStrengthRound = rounds.some(r =>
      r && (
        Number(r.weight || 0) > 0 ||
        /\[id:(?!cond_)[a-z0-9_]+\]/i.test(String(r.note || '')) ||
        (r.exerciseCategory && !['cardio', 'run', 'row'].includes(String(r.exerciseCategory).toLowerCase()))
      )
    );
    if (hasStrengthRound) return null;

    if (sp === 'rowing' || sub === 'indoor_rowing' || sub === 'rowing' || titleLow.includes('kürek') || titleLow.includes('row')) {
      return { cardioExId: 'cond_indoor_row', fitCat: 'row', fitNm: 'indoor_row' };
    }
    if (
      sp === 'walking' || sp === 'hiking' ||
      sub === 'walking' || sub === 'hiking' || sub === 'casual_walking' || sub === 'speed_walking' ||
      titleLow.includes('yürüyüş') || titleLow.includes('yuruyus') || titleLow.includes('walk') || titleLow.includes('hike')
    ) {
      return { cardioExId: 'cond_walking', fitCat: 'run', fitNm: 'walk' };
    }
    if (
      sp === 'running' || sub === 'treadmill' || sub === 'running' ||
      titleLow.includes('koşu') || titleLow.includes('kosu') || titleLow.includes('run')
    ) {
      return { cardioExId: 'cond_running', fitCat: 'run', fitNm: 'run' };
    }
    return null;
  }

  function isStandaloneCardioActivity(activity) {
    return Boolean(resolveStandaloneCardioSpec(activity));
  }

  function isCardioLogRecord(log) {
    if (!log || typeof log !== 'object') return false;
    if (log.isCardioActivity === true) return true;
    const exs = Array.isArray(log.exercises) ? log.exercises : [];
    if (exs.length === 0) return false;
    return exs.every(ex => ex && (ex.id === 'cond_walking' || ex.id === 'cond_running' || ex.id === 'cond_indoor_row'));
  }

  function extractWatchActivityId(item) {
    if (!item || typeof item !== 'object') return '';
    if (item.garminActivityId) return String(item.garminActivityId).trim();
    const lid = String(item.id || '').trim();
    if (lid.startsWith('garmin_')) return lid.slice('garmin_'.length);
    if (item.sportType || item.subSportType || item.summary || Array.isArray(item.rounds)) return lid;
    return '';
  }

  function getWatchOrLogTimeWindowMs(item) {
    if (!item || typeof item !== 'object') return null;
    const dateStr = toLocalIsoDateString(item.date);
    const lid = String(item.id || '').trim();
    const isAppLog = !lid.startsWith('garmin_') &&
      item.sourceChief !== 'garmin-tredict-guard' &&
      !item.sportType &&
      !item.subSportType &&
      !item.summary &&
      !Array.isArray(item.rounds);

    const durSec = Number(
      item.summary?.durationTotal ||
      item.summary?.duration ||
      item.durationSecs ||
      (Number(item.duration || 0) * 60) ||
      2700
    );
    const durMs = Math.max(600, Number.isFinite(durSec) && durSec > 0 ? durSec : 2700) * 1000;

    if (isAppLog) {
      let endMs = Number(item.timestamp || 0);
      if (!(Number.isFinite(endMs) && endMs > 1e11)) {
        const idMatch = lid.match(/^log_(\d{10,})$/);
        if (idMatch) endMs = Number(idMatch[1]);
      }
      if (!(Number.isFinite(endMs) && endMs > 1e11) && typeof item.date === 'string' && item.date.includes('T')) {
        const dtMs = new Date(item.date).getTime();
        if (Number.isFinite(dtMs)) endMs = dtMs;
      }
      const startMs = (Number.isFinite(endMs) && endMs > 1e11) ? (endMs - durMs) : NaN;
      return {
        dateStr,
        startMs,
        endMs: (Number.isFinite(endMs) && endMs > 1e11) ? endMs : NaN
      };
    }

    const roundStartMs = (Array.isArray(item.rounds) && item.rounds[0]?.startTime)
      ? new Date(item.rounds[0].startTime).getTime()
      : NaN;
    const exWatchStartMs = (Array.isArray(item.exercises) && item.exercises[0]?.sets?.[0]?.watchStartTime)
      ? new Date(item.exercises[0].sets[0].watchStartTime).getTime()
      : NaN;
    const isoDateMs = (typeof item.date === 'string' && item.date.includes('T'))
      ? new Date(item.date).getTime()
      : NaN;
    const tsMs = Number(item.timestamp || 0);
    const startMs = Number.isFinite(roundStartMs)
      ? roundStartMs
      : (Number.isFinite(isoDateMs)
          ? isoDateMs
          : (Number.isFinite(exWatchStartMs)
              ? exWatchStartMs
              : ((Number.isFinite(tsMs) && tsMs > 1e11) ? tsMs : NaN)));
    const endMs = Number.isFinite(startMs) ? (startMs + durMs) : NaN;
    return { dateStr, startMs, endMs };
  }

  function areSameDaySessionTimeWindow(itemA, itemB) {
    if (!itemA || !itemB) return false;
    const isCardioA = isStandaloneCardioActivity(itemA) || isCardioLogRecord(itemA);
    const isCardioB = isStandaloneCardioActivity(itemB) || isCardioLogRecord(itemB);
    if (isCardioA || isCardioB) return false;

    const dA = toLocalIsoDateString(itemA.date);
    const dB = toLocalIsoDateString(itemB.date);
    if (!dA || !dB || dA !== dB) return false;

    const aidA = extractWatchActivityId(itemA);
    const aidB = extractWatchActivityId(itemB);
    if (aidA && aidB) {
      return aidA === aidB;
    }

    const wA = getWatchOrLogTimeWindowMs(itemA);
    const wB = getWatchOrLogTimeWindowMs(itemB);
    if (
      wA && wB &&
      Number.isFinite(wA.startMs) && Number.isFinite(wA.endMs) &&
      Number.isFinite(wB.startMs) && Number.isFinite(wB.endMs)
    ) {
      const gapOrOverlapMs = Math.max(wA.startMs, wB.startMs) - Math.min(wA.endMs, wB.endMs);
      return gapOrOverlapMs <= 45 * 60 * 1000;
    }
    return false;
  }

  function findMatchingAppLogForWatchActivity(act, logs) {
    if (!act || !Array.isArray(logs)) return null;
    if (isStandaloneCardioActivity(act)) {
      return logs.find(l =>
        l &&
        !String(l.id || '').startsWith('garmin_') &&
        l.sourceChief !== 'garmin-tredict-guard' &&
        l.garminActivityId === act.id
      ) || null;
    }
    const candidates = logs.filter(l =>
      l &&
      !String(l.id || '').startsWith('garmin_') &&
      l.sourceChief !== 'garmin-tredict-guard' &&
      !isCardioLogRecord(l) &&
      areSameDaySessionTimeWindow(act, l)
    );
    if (candidates.length <= 1) return candidates[0] || null;
    const wAct = getWatchOrLogTimeWindowMs(act);
    candidates.sort((a, b) => {
      const exactA = extractWatchActivityId(a) === String(act.id || '') ? -1 : 0;
      const exactB = extractWatchActivityId(b) === String(act.id || '') ? -1 : 0;
      if (exactA !== exactB) return exactA - exactB;
      const wA = getWatchOrLogTimeWindowMs(a);
      const wB = getWatchOrLogTimeWindowMs(b);
      const gapA = (wAct && wA && Number.isFinite(wA.startMs)) ? (Math.max(wAct.startMs, wA.startMs) - Math.min(wAct.endMs, wA.endMs)) : Infinity;
      const gapB = (wAct && wB && Number.isFinite(wB.startMs)) ? (Math.max(wAct.startMs, wB.startMs) - Math.min(wAct.endMs, wB.endMs)) : Infinity;
      return gapA - gapB;
    });
    return candidates[0] || null;
  }

  function parseIsoDayMidMs(dateVal) {
    if (!dateVal) return NaN;
    const dStr = toLocalIsoDateString(dateVal);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dStr)) return NaN;
    return Date.parse(dStr + 'T12:00:00Z');
  }

  function getReferenceActivityMs(allActivities = null) {
    const uid = getActiveUidSafe();
    let maxKnownMs = NaN;
    const considerDate = (dVal) => {
      const ms = parseIsoDayMidMs(dVal);
      if (Number.isFinite(ms) && (!Number.isFinite(maxKnownMs) || ms > maxKnownMs)) {
        maxKnownMs = ms;
      }
    };
    const actList = Array.isArray(allActivities) ? allActivities : getStoredActivities();
    actList.forEach(a => { if (a && a.date) considerDate(a.date); });
    if (uid) {
      try {
        const logs = JSON.parse(localStorage.getItem(`celik_kodu_history_${uid}`) || '[]');
        if (Array.isArray(logs)) {
          logs.forEach(l => { if (l && l.date) considerDate(l.date); });
        }
      } catch {}
    }
    return Number.isFinite(maxKnownMs) ? maxKnownMs : Date.now();
  }

  function isWatchActivityStaleForApproval(act, allActivities = null, maxDays = 7) {
    if (!act) return true;
    const actMs = parseIsoDayMidMs(act.date);
    if (!Number.isFinite(actMs)) return false;
    const refMs = getReferenceActivityMs(allActivities);
    return (refMs - actMs) > (Math.max(1, Number(maxDays) || 7) * 86400000);
  }

  function areSameWatchSession(actA, actB) {
    if (!actA || !actB) return false;
    if (String(actA.id || '') === String(actB.id || '')) return true;
    const dA = toLocalIsoDateString(actA.date);
    const dB = toLocalIsoDateString(actB.date);
    if (!dA || dA !== dB) return false;
    const tA = actA.date ? new Date(actA.date).getTime() : NaN;
    const tB = actB.date ? new Date(actB.date).getTime() : NaN;
    const timeClose = Number.isFinite(tA) && Number.isFinite(tB) && Math.abs(tA - tB) <= 180 * 1000;
    const titleA = String(actA.title || '').toLowerCase().trim();
    const titleB = String(actB.title || '').toLowerCase().trim();
    const specA = resolveStandaloneCardioSpec(actA);
    const specB = resolveStandaloneCardioSpec(actB);
    const durA = Number(actA.summary?.duration || 0);
    const durB = Number(actB.summary?.duration || 0);
    const durClose = durA > 0 && durB > 0 && Math.abs(durA - durB) <= 45;
    if (timeClose && ((titleA && titleA === titleB) || (specA && specB && specA.cardioExId === specB.cardioExId) || durClose)) {
      return true;
    }
    if (specA && specB && specA.cardioExId === specB.cardioExId && durClose && titleA && titleA === titleB) {
      return true;
    }
    return false;
  }

  function findManifestForActivity(activity) {
    if (isStandaloneCardioActivity(activity)) return null;
    const localDatePrefix = toLocalIsoDateString(activity.date);
    const rounds = Array.isArray(activity.rounds) ? activity.rounds : [];
    const hasStructuredNoteTags = rounds.some(r => /\[id:[a-z0-9_]+\]/i.test(String(r?.note || '')));

    // YEDEK AKIŞ (Yalnızca program Garmin'e aktarılmadıysa ve saatte bağımsız/serbest kayıt açıldıysa):
    // Yalnızca aynı garminActivityId ile eşleşmiş VEYA aynı gün aynı saat penceresindeki uygulama kaydı baz alınır.
    // Farklı saatteki bağımsız 2./3./4. antrenman veya eski şablon diğerini ezmez!
    if (!hasStructuredNoteTags && localDatePrefix) {
      try {
        const uid = getActiveUidSafe();
        const historyRaw = localStorage.getItem(`celik_kodu_history_${uid}`);
        if (historyRaw) {
          const logs = JSON.parse(historyRaw);
          if (Array.isArray(logs)) {
            const targetActId = activity.garminActivityId || activity.id;
            const appLog = (targetActId && logs.find(l =>
              l &&
              !String(l.id || '').startsWith('garmin_') &&
              l.sourceChief !== 'garmin-tredict-guard' &&
              l.garminActivityId === targetActId &&
              Array.isArray(l.exercises) &&
              l.exercises.length > 0
            )) || findMatchingAppLogForWatchActivity(activity, logs);
            if (appLog && Array.isArray(appLog.exercises) && appLog.exercises.length > 0) {
              const appManifest = buildManifestFromAppHistoryLog(appLog, localDatePrefix);
              if (appManifest) return appManifest;
            }
          }
        }
      } catch {}
    }

    // ANA AKIŞ (Program Garmin'e aktarıldıysa): Veriler doğrudan Garmin'e gönderilen programdan ve saatten akar!
    const manifests = getSentManifestsMap();
    if (activity.id && manifests[activity.id]) return manifests[activity.id];
    if (localDatePrefix && manifests['date_' + localDatePrefix]) return manifests['date_' + localDatePrefix];
    const rawDatePrefix = String(activity.date || '').slice(0, 10);
    if (rawDatePrefix && manifests['date_' + rawDatePrefix]) return manifests['date_' + rawDatePrefix];
    const normTitle = String(activity.title || '').toLowerCase().trim();
    const cleanActTitle = stripWorkoutTitleDate(normTitle);
    for (const m of Object.values(manifests)) {
      if (m && m.title) {
        const mNorm = String(m.title).toLowerCase().trim();
        if (mNorm === normTitle) return m;
        const cleanM = stripWorkoutTitleDate(mNorm);
        if (cleanActTitle && cleanM && cleanActTitle === cleanM) return m;
      }
    }
    // Takvimde o güne atanmış güncel plan varsa yalnızca bellekte manifesto üret (depolamaya yazma, eski güne uydurma)
    if (localDatePrefix && !isWatchActivityStaleForApproval(activity, null, 7)) {
      try {
        const uid = getActiveUidSafe();
        const buildInMemoryManifest = (title, exList) => ({
          manifestId: 'manifest_sched_' + localDatePrefix,
          activityId: 'date_' + localDatePrefix,
          title: title || activity.title || 'Çelik Kodu Güç Seansı',
          sentAt: activity.date || localDatePrefix,
          plannedExercises: (exList || []).map((item, idx) => {
            const audited = auditExerciseWithLibraryGuard(item.id || item.exerciseId || item.name || item);
            return {
              stepOrder: idx,
              originalId: audited.originalId,
              originalName: audited.originalName,
              primaryMuscles: audited.primaryMuscles,
              secondaryMuscles: audited.secondaryMuscles,
              plannedSets: Math.max(1, Number(item.sets || 3)),
              plannedReps: parseSingleRepCount(item.reps, 10),
              plannedWeight: Number(item.weight || item.targetWeight || 12),
              fitCategory: audited.fitCategory,
              fitName: audited.fitName,
              fitNote: audited.fitNote,
              matchType: audited.matchType
            };
          })
        });
        const dateSchedRaw = localStorage.getItem(`celik_kodu_date_schedule_${uid}`);
        if (dateSchedRaw) {
          const dateSched = JSON.parse(dateSchedRaw);
          if (dateSched && dateSched[localDatePrefix]) {
            const exList = extractExercisesFromPlanEntry(dateSched[localDatePrefix]);
            if (exList.length > 0) {
              return buildInMemoryManifest(dateSched[localDatePrefix].title || activity.title, exList);
            }
          }
        }
        const dObj = new Date(localDatePrefix + 'T12:00:00');
        if (!isNaN(dObj.getTime())) {
          const dayIdx = String(dObj.getDay());
          const weekRaw = localStorage.getItem(`celik_kodu_weekly_schedule_${uid}`);
          if (weekRaw) {
            const weekSched = JSON.parse(weekRaw);
            if (weekSched && weekSched[dayIdx]) {
              const exList = extractExercisesFromPlanEntry(weekSched[dayIdx]);
              if (exList.length > 0) {
                return buildInMemoryManifest(weekSched[dayIdx].title || activity.title, exList);
              }
            }
          }
        }
      } catch {}
    }
    return null;
  }

  function getStoredActivities() {
    if (!isGarminEnabledForCurrentUser()) return [];
    try {
      const key = getScopedGarminKey(TELEMETRY_STORAGE_KEY);
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const filtered = parsed.filter(a => a && !LEGACY_TEST_ACTIVITY_IDS.has(a.id));
          if (filtered.length !== parsed.length) {
            localStorage.setItem(key, JSON.stringify(filtered));
          }
          return filtered;
        }
      }
    } catch {}
    return [];
  }

  function getResolvedSetsMap(uidOverride) {
    const uid = uidOverride || getActiveUidSafe();
    if (!uid) return {};
    try {
      return JSON.parse(localStorage.getItem(getScopedGarminKey(RESOLVED_SETS_KEY, uid)) || '{}') || {};
    } catch {
      return {};
    }
  }

  function saveResolvedSetsMap(map, uidOverride) {
    const uid = uidOverride || getActiveUidSafe();
    if (!uid) return;
    try {
      localStorage.setItem(getScopedGarminKey(RESOLVED_SETS_KEY, uid), JSON.stringify(map));
    } catch {}
  }

  function getApprovedActivitiesSet(uidOverride) {
    const uid = uidOverride || getActiveUidSafe();
    if (!uid) return new Set();
    try {
      const raw = localStorage.getItem(getScopedGarminKey(APPROVED_ACTIVITIES_KEY, uid));
      const parsed = JSON.parse(raw || '[]');
      return new Set(Array.isArray(parsed) ? parsed.map(String) : []);
    } catch {
      return new Set();
    }
  }

  function saveApprovedActivitiesSet(setObj, uidOverride) {
    const uid = uidOverride || getActiveUidSafe();
    if (!uid) return;
    try {
      const arr = Array.from(setObj || []).map(String).slice(-100);
      localStorage.setItem(getScopedGarminKey(APPROVED_ACTIVITIES_KEY, uid), JSON.stringify(arr));
    } catch {}
  }

  function markGarminActivityApproved(activityId, uidOverride) {
    if (!activityId) return;
    const uid = uidOverride || getActiveUidSafe();
    const set = getApprovedActivitiesSet(uid);
    const idStr = String(activityId);
    if (set.has(idStr)) return;
    set.add(idStr);
    saveApprovedActivitiesSet(set, uid);
    if (typeof window !== 'undefined' && typeof window.scheduleUserStateCloudSync === 'function') {
      try { window.scheduleUserStateCloudSync(uid); } catch {}
    }
  }

  function isGarminActivityApproved(activityId, uidOverride) {
    if (!activityId) return false;
    const set = getApprovedActivitiesSet(uidOverride);
    return set.has(String(activityId));
  }

  function getDismissedActivitiesSet(uidOverride) {
    const uid = uidOverride || getActiveUidSafe();
    if (!uid) return new Set();
    try {
      const raw = localStorage.getItem(getScopedGarminKey(DISMISSED_ACTIVITIES_KEY, uid));
      const parsed = JSON.parse(raw || '[]');
      return new Set(Array.isArray(parsed) ? parsed.map(String) : []);
    } catch {
      return new Set();
    }
  }

  function saveDismissedActivitiesSet(setObj, uidOverride) {
    const uid = uidOverride || getActiveUidSafe();
    if (!uid) return;
    try {
      const arr = Array.from(setObj || []).map(String).slice(-100);
      localStorage.setItem(getScopedGarminKey(DISMISSED_ACTIVITIES_KEY, uid), JSON.stringify(arr));
    } catch {}
  }

  function markGarminActivityDismissed(activityId, uidOverride) {
    if (!activityId) return;
    const uid = uidOverride || getActiveUidSafe();
    const set = getDismissedActivitiesSet(uid);
    const idStr = String(activityId);
    if (set.has(idStr)) return;
    set.add(idStr);
    saveDismissedActivitiesSet(set, uid);
    if (typeof window !== 'undefined' && typeof window.scheduleUserStateCloudSync === 'function') {
      try { window.scheduleUserStateCloudSync(uid); } catch {}
    }
  }

  function isGarminActivityDismissed(activityId, uidOverride) {
    if (!activityId) return false;
    const set = getDismissedActivitiesSet(uidOverride);
    return set.has(String(activityId));
  }

  function pruneStaleGarminStorage(uidOverride) {
    const uid = uidOverride || getActiveUidSafe();
    if (!uid) return;
    try {
      const telemetryKey = getScopedGarminKey(TELEMETRY_STORAGE_KEY, uid);
      const rawActs = localStorage.getItem(telemetryKey);
      if (rawActs) {
        const parsedActs = JSON.parse(rawActs);
        if (Array.isArray(parsedActs)) {
          const prunedActs = parsedActs
            .filter(a => {
              if (!a || !a.id) return false;
              if (LEGACY_TEST_ACTIVITY_IDS.has(a.id)) return false;
              if (isGarminActivityDismissed(a.id, uid)) return false;
              if (isWatchActivityStaleForApproval(a, parsedActs, 14)) return false;
              return true;
            })
            .sort((a, b) => String(b?.date || '').localeCompare(String(a?.date || '')))
            .slice(0, 12);
          if (prunedActs.length !== parsedActs.length) {
            localStorage.setItem(telemetryKey, JSON.stringify(prunedActs));
          }
        }
      }
    } catch {}

    try {
      const mKey = getScopedGarminKey(SENT_MANIFESTS_KEY, uid);
      const rawM = localStorage.getItem(mKey);
      if (rawM) {
        const parsedM = JSON.parse(rawM);
        if (parsedM && typeof parsedM === 'object' && !Array.isArray(parsedM)) {
          const refMs = getReferenceActivityMs();
          const entries = Object.entries(parsedM).filter(([k, v]) => {
            if (!v || typeof v !== 'object') return false;
            if (k === '__lastSent') return true;
            const dateMatch = String(k).match(/^(?:(?:cardio|walk)_)?date_(\d{4}-\d{2}-\d{2})/);
            const dMs = parseIsoDayMidMs(dateMatch ? dateMatch[1] : v.sentAt);
            if (Number.isFinite(dMs) && (refMs - dMs) > 10 * 86400000) return false;
            return true;
          });
          entries.sort((a, b) => {
            if (a[0] === '__lastSent') return -1;
            if (b[0] === '__lastSent') return 1;
            return String(b[1]?.sentAt || b[0]).localeCompare(String(a[1]?.sentAt || a[0]));
          });
          const nextM = Object.fromEntries(entries.slice(0, 12));
          if (Object.keys(nextM).length !== Object.keys(parsedM).length) {
            localStorage.setItem(mKey, JSON.stringify(nextM));
          }
        }
      }
    } catch {}
  }

  // ─── GÖREV 3: SAATTEN GELEN VERİYİ OLDUĞU GİBİ ALMA! ───
  function analyzeActivityGroups(activity) {
    const resolvedMap = getResolvedSetsMap()[activity.id] || {};
    const manifest = findManifestForActivity(activity);
    const plannedQueue = manifest && Array.isArray(manifest.plannedExercises)
      ? manifest.plannedExercises.map(p => ({ ...p }))
      : [];

    const rounds = Array.isArray(activity.rounds) ? activity.rounds : [];
    const activeSets = [];
    let lastRest = null;

    rounds.forEach((r, idx) => {
      if (r.setType === 'rest') {
        lastRest = r;
      } else if (r.setType === 'active' || r.exerciseCategory || r.repetitions || r.weight) {
        const durSec = Number(r.duration || 30);
        const startMs = r.startTime ? new Date(r.startTime).getTime() : NaN;
        activeSets.push({
          roundIndex: idx,
          startTime: r.startTime || null,
          startTimeMs: Number.isFinite(startMs) ? startMs : null,
          endTimeMs: Number.isFinite(startMs) ? (startMs + Math.round(durSec * 1000)) : null,
          exerciseCategory: r.exerciseCategory || 'total_body',
          exerciseName: r.exerciseName || undefined,
          note: r.note || '',
          repetitions: Number(r.repetitions || 10),
          weight: Number(r.weight || 0),
          duration: durSec,
          heartrate: Number(r.heartrate || activity.summary?.heartrate || 120),
          heartrateMax: Number(r.heartrateMax || activity.summary?.heartrateMax || 145),
          restDuration: lastRest ? Number(lastRest.duration || 60) : 60,
          hrRecovery: lastRest && lastRest.heartrateRecovery !== undefined ? Number(lastRest.heartrateRecovery) : null
        });
      }
    });

    // Bağımsız Garmin Kürek / Yürüyüş / Koşu aktivitesi ise doğrudan kütüphanemizdeki orijinal hareketle eşleştir
    const cardioSpec = resolveStandaloneCardioSpec(activity);
    if (cardioSpec && (activeSets.length === 0 || !activeSets.some(s => Number(s.weight || 0) > 0 || /\[id:(?!cond_)[a-z0-9_]+\]/i.test(String(s.note || ''))))) {
      activeSets.length = 0;
      const durSec = Number(activity.summary?.duration || activity.summary?.durationSets || activity.summary?.durationTotal || 600);
      const totalDurSec = Number(activity.summary?.durationTotal || durSec);
      activeSets.push({
        roundIndex: 0,
        exerciseCategory: cardioSpec.fitCat,
        exerciseName: cardioSpec.fitNm,
        note: `[id:${cardioSpec.cardioExId}]`,
        repetitions: Math.max(1, Math.round(durSec / 60)), // gerçek dakika karşılığı
        weight: 0,
        duration: durSec,
        durationTotal: totalDurSec,
        heartrate: Number(activity.summary?.heartrate || 120),
        heartrateMax: Number(activity.summary?.heartrateMax || 145),
        restDuration: Math.max(0, totalDurSec - durSec),
        hrRecovery: null,
        isCardioSession: true
      });
    } else if (activeSets.length === 0) {
      if (plannedQueue.length > 0 && manifest && manifest.fromAppHistoryLogId) {
        // Yalnızca aynı seans uygulama kaydı eşleştiyse saatin özet nabız/kalorisini eşle;
        // rounds dizisi boş olan eski/bağımsız saat özetlerine şablondan sahte set üretme!
        let rIdx = 0;
        plannedQueue.forEach(pStep => {
          const sCount = Math.max(1, Number(pStep.plannedSets || 3));
          for (let i = 0; i < sCount; i++) {
            activeSets.push({
              roundIndex: rIdx++,
              exerciseCategory: pStep.fitCategory || 'total_body',
              exerciseName: pStep.fitName || undefined,
              note: pStep.fitNote || `[id:${pStep.originalId}]`,
              repetitions: Number(pStep.plannedReps || 10),
              weight: Number(pStep.plannedWeight || 0),
              duration: Math.max(20, Number(pStep.plannedReps || 10) * 3),
              heartrate: Number(activity.summary?.heartrate || 122),
              heartrateMax: Number(activity.summary?.heartrateMax || 148),
              restDuration: 60,
              hrRecovery: null
            });
          }
        });
      } else {
        return [];
      }
    }

    const rawGroups = [];
    const hasExplicitNoteTags = activeSets.some(s => /\[id:[a-z0-9_]+\]/i.test(String(s.note || '')));
    const isCardioOnly = activeSets.length === 1 && Boolean(activeSets[0]?.isCardioSession);

    if (plannedQueue.length > 0 && activeSets.length > 0 && !isCardioOnly && !hasExplicitNoteTags) {
      // Kullanıcı aynı gün uygulamada antrenmanı adım adım kaydettiyse (veya saatten serbest modda nabız kaydı geldiyse),
      // saatin bilek ivmeölçeriyle rastgele uydurduğu (curl, row, bench_press) bölünmeleri yok say ve setleri doğrudan
      // bizim gerçek hareket sıramıza göre grupla!
      const isFromAppLog = Boolean(manifest && manifest.fromAppHistoryLogId);
      const totalPlannedSets = Math.max(1, plannedQueue.reduce((sum, p) => sum + Math.max(1, Number(p.plannedSets || 3)), 0));
      let cursor = 0;
      const usedWatchRoundIndices = new Set();
      let lastMatchedWatchRoundIndex = -1;

      plannedQueue.forEach((pStep, pIdx) => {
        const targetCount = Math.max(1, Number(pStep.plannedSets || 3));
        let sliceCount = targetCount;
        if (isFromAppLog) {
          if (pIdx === plannedQueue.length - 1) {
            sliceCount = Math.max(1, activeSets.length - cursor);
          } else {
            sliceCount = Math.max(1, Math.round((targetCount / totalPlannedSets) * activeSets.length));
          }
        }
        let watchSlice = activeSets.slice(cursor, cursor + sliceCount);
        cursor += sliceCount;
        if (watchSlice.length === 0) {
          watchSlice = [activeSets[activeSets.length - 1]];
        }

        const loggedSets = Array.isArray(pStep.loggedSetsArray) && pStep.loggedSetsArray.length > 0
          ? pStep.loggedSetsArray
          : null;

        // Hibrit Saat/Dakika + Toplu İşaretleme Korumalı (Bulk-Tap Guard) Eşleştirme:
        // 1) Setin completedAt zaman damgası varsa ve komşu setle arasında >=15 sn fark varsa (toplu tık-tık-tık değilse),
        //    saatteki ±35 sn penceresine düşen ve kronolojik sırayı bozmayan en yakın aktif seti bul.
        // 2) Toplu işaretlendiyse (<15 sn) veya saat damgası yoksa doğrudan sıradaki watchSlice setini kullan.
        const mergedSets = loggedSets
          ? loggedSets.map((ls, sIdx) => {
              let ws = watchSlice[Math.min(sIdx, watchSlice.length - 1)] || watchSlice[0];
              let matchedBy = 'sequence';
              const tapMs = Number(ls && ls.completedAt ? ls.completedAt : 0);
              if (tapMs > 0) {
                const prevTapMs = sIdx > 0 ? Number(loggedSets[sIdx - 1]?.completedAt || 0) : 0;
                const nextTapMs = sIdx < loggedSets.length - 1 ? Number(loggedSets[sIdx + 1]?.completedAt || 0) : 0;
                const isBulkTapped = (prevTapMs > 0 && Math.abs(tapMs - prevTapMs) < 15000) ||
                                     (nextTapMs > 0 && Math.abs(nextTapMs - tapMs) < 15000);
                if (!isBulkTapped) {
                  let bestCandidate = null;
                  let bestDeltaMs = Infinity;
                  for (const cand of activeSets) {
                    if (!cand.startTimeMs || usedWatchRoundIndices.has(cand.roundIndex) || cand.roundIndex <= lastMatchedWatchRoundIndex) continue;
                    const refEndMs = cand.endTimeMs || (cand.startTimeMs + 30000);
                    const delta = tapMs >= cand.startTimeMs && tapMs <= refEndMs
                      ? 0
                      : Math.min(Math.abs(tapMs - refEndMs), Math.abs(tapMs - cand.startTimeMs));
                    if (delta <= 35000 && delta < bestDeltaMs) {
                      bestDeltaMs = delta;
                      bestCandidate = cand;
                    }
                  }
                  if (bestCandidate) {
                    ws = bestCandidate;
                    usedWatchRoundIndices.add(bestCandidate.roundIndex);
                    lastMatchedWatchRoundIndex = bestCandidate.roundIndex;
                    matchedBy = 'timestamp';
                  }
                }
              }
              return {
                roundIndex: ws.roundIndex,
                startTime: ws.startTime || null,
                completedAt: tapMs > 0 ? tapMs : null,
                matchedBy,
                exerciseCategory: pStep.fitCategory || ws.exerciseCategory,
                exerciseName: pStep.fitName || ws.exerciseName,
                note: pStep.fitNote || `[id:${pStep.originalId}]`,
                repetitions: parseSingleRepCount(ls.reps, pStep.plannedReps || 10),
                weight: Number(ls.weight ?? pStep.plannedWeight ?? 0),
                duration: Number(ws.duration || 30),
                heartrate: Number(ws.heartrate || activity.summary?.heartrate || 120),
                heartrateMax: Number(ws.heartrateMax || activity.summary?.heartrateMax || 145),
                restDuration: Number(ws.restDuration || 60),
                hrRecovery: ws.hrRecovery !== undefined ? ws.hrRecovery : null
              };
            })
          : watchSlice.map(ws => ({
              ...ws,
              repetitions: Number(ws.repetitions || pStep.plannedReps || 10),
              weight: Number(ws.weight || pStep.plannedWeight || 0)
            }));

        rawGroups.push({
          groupKey: `planned:${pIdx}:${pStep.originalId}`,
          isKnown: true,
          forcedPlannedStep: pStep,
          rawCategory: pStep.fitCategory || 'total_body',
          rawName: pStep.fitName || undefined,
          rawNote: pStep.fitNote || `[id:${pStep.originalId}]`,
          weight: Number(pStep.plannedWeight || mergedSets[0]?.weight || 0),
          sets: mergedSets
        });
      });

      // Uygulama kaydı değilse ve planlanan setlerden sonra saatte fazladan set açıldıysa onları plan dışı olarak ekle
      if (!isFromAppLog && cursor < activeSets.length) {
        const extraSets = activeSets.slice(cursor);
        for (const s of extraSets) {
          const isKnown = Boolean(s.exerciseName);
          const groupKey = isKnown
            ? `known:${s.exerciseCategory}:${s.exerciseName}`
            : `undef:${s.exerciseCategory}:${s.note || ''}`;
          const prev = rawGroups[rawGroups.length - 1];
          if (prev && !prev.forcedPlannedStep && prev.groupKey === groupKey) {
            prev.sets.push(s);
          } else {
            rawGroups.push({
              groupKey,
              isKnown,
              rawCategory: s.exerciseCategory,
              rawName: s.exerciseName,
              rawNote: s.note || '',
              weight: s.weight,
              sets: [s]
            });
          }
        }
      }
    } else {
      for (const s of activeSets) {
        const isKnown = Boolean(s.exerciseName);
        const groupKey = isKnown
          ? `known:${s.exerciseCategory}:${s.exerciseName}`
          : `undef:${s.exerciseCategory}:${s.note || ''}`;
        const prev = rawGroups[rawGroups.length - 1];
        if (prev && prev.groupKey === groupKey) {
          prev.sets.push(s);
        } else {
          rawGroups.push({
            groupKey,
            isKnown,
            rawCategory: s.exerciseCategory,
            rawName: s.exerciseName,
            rawNote: s.note || '',
            weight: s.weight,
            sets: [s]
          });
        }
      }
    }

    return rawGroups.map((rg, idx) => {
      const groupId = `${activity.id}_g${idx}`;
      const resolvedExId = resolvedMap[groupId] || null;
      const plannedStep = rg.forcedPlannedStep || (idx < plannedQueue.length ? plannedQueue[idx] : null);

      const noteIdMatch = String(rg.rawNote || '').match(/\[id:([a-z0-9_]+)\]/i);
      const noteExId = noteIdMatch ? noteIdMatch[1] : null;

      let matchedEx = null;
      let identitySource = 'unplanned_extra';

      if (resolvedExId && typeof EXERCISES_DB !== 'undefined') {
        matchedEx = EXERCISES_DB.find(x => x.id === resolvedExId) || null;
        identitySource = 'user_resolved';
      } else if (noteExId && typeof EXERCISES_DB !== 'undefined') {
        matchedEx = EXERCISES_DB.find(x => x.id === noteExId) || null;
        identitySource = 'original_note_tag';
      } else if (plannedStep && typeof EXERCISES_DB !== 'undefined') {
        matchedEx = EXERCISES_DB.find(x => x.id === plannedStep.originalId || x.name === plannedStep.originalName) || null;
        identitySource = manifest && manifest.fromAppHistoryLogId ? 'app_logged_workout' : 'original_manifest';
      } else if (rg.isKnown && typeof window.findExercisesByGarminFit === 'function') {
        const matches = window.findExercisesByGarminFit(rg.rawCategory, rg.rawName);
        matchedEx = matches[0] || null;
        if (matchedEx) identitySource = 'library_fit_catalog';
      }

      const setsCount = rg.sets.length;
      const avgHr = Math.round(rg.sets.reduce((sum, x) => sum + (x.heartrate || 120), 0) / setsCount);
      const maxHr = Math.max(...rg.sets.map(x => x.heartrateMax || x.heartrate || 135));
      const hrrValues = rg.sets.map(x => x.hrRecovery).filter(v => v !== null && v > 0);
      const avgHrr = hrrValues.length ? Math.round(hrrValues.reduce((a, b) => a + b, 0) / hrrValues.length) : null;
      const totalTutSec = Math.round(rg.sets.reduce((sum, x) => sum + (x.duration || 0), 0));
      const fullHealth = buildWatchHealthSummary(activity, rg.sets.some(s => s && s.isCardioSession));

      return {
        groupId,
        groupKey: rg.groupKey,
        isKnown: rg.isKnown,
        isResolved: Boolean(matchedEx || plannedStep),
        identitySource,
        matchedEx,
        originalId: matchedEx ? matchedEx.id : (plannedStep ? plannedStep.originalId : null),
        originalName: (plannedStep && plannedStep.originalName) || (matchedEx ? matchedEx.name : null),
        primaryMuscles: matchedEx ? matchedEx.primaryMuscles : (plannedStep ? plannedStep.primaryMuscles : []),
        secondaryMuscles: matchedEx ? matchedEx.secondaryMuscles : (plannedStep ? plannedStep.secondaryMuscles : []),
        rawCategory: rg.rawCategory,
        rawName: rg.rawName,
        weight: rg.weight,
        sets: rg.sets,
        healthTelemetry: {
          avgHeartrate: fullHealth.heartrateAvg || avgHr,
          maxHeartrate: fullHealth.heartrateMax || maxHr,
          minHeartrate: fullHealth.heartrateMin || null,
          heartrateRecovery: avgHrr,
          timeUnderTensionSec: totalTutSec,
          durationSec: fullHealth.durationSec,
          durationTotalSec: fullHealth.durationTotalSec,
          distanceMeters: fullHealth.distanceMeters,
          distanceKm: fullHealth.distanceKm,
          paceSecPerKm: fullHealth.paceSecPerKm,
          paceMaxSecPerKm: fullHealth.paceMaxSecPerKm,
          speedKmh: fullHealth.speedKmh,
          speedMaxKmh: fullHealth.speedMaxKmh,
          cadenceSpm: fullHealth.cadence,
          cadenceMaxSpm: fullHealth.cadenceMax,
          steps: fullHealth.steps,
          strideLengthMeters: fullHealth.strideLengthMeters,
          powerWatts: fullHealth.powerWatts,
          powerMaxWatts: fullHealth.powerMaxWatts,
          respirationRate: fullHealth.respirationRate,
          ascentMeters: fullHealth.ascentMeters,
          descentMeters: fullHealth.descentMeters,
          temperatureC: fullHealth.temperatureC,
          trainingLoad: fullHealth.trainingLoad,
          trainingEffectAerobic: fullHealth.trainingEffectAerobic,
          trainingEffectAnaerobic: fullHealth.trainingEffectAnaerobic,
          caloriesShare: activity.summary?.calories
            ? Math.max(1, Math.round((activity.summary.calories * setsCount) / Math.max(1, activity.summary.exerciseSetCount || setsCount)))
            : null
        }
      };
    });
  }

  function toLocalIsoDateString(isoStr) {
    if (!isoStr) return formatLocalIsoDate(new Date());
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(isoStr).trim())) return String(isoStr).trim();
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return String(isoStr).slice(0, 10);
    return formatLocalIsoDate(d);
  }

  const syncedActivityTitleUpdates = new Set();

  function resolveWatchActivityIdFromLog(logObj) {
    if (!logObj || typeof logObj !== 'object') return '';
    if (logObj.garminActivityId) return String(logObj.garminActivityId).trim();
    const lid = String(logObj.id || '').trim();
    return lid.startsWith('garmin_') ? lid.slice('garmin_'.length) : '';
  }

  function buildEditedWatchTitleIndex(logsArg, uidOverride) {
    const map = new Map();
    const uid = uidOverride || getActiveUidSafe();
    let sourceLogs = Array.isArray(logsArg) ? logsArg : null;
    if (!sourceLogs && uid) {
      try {
        const raw = localStorage.getItem(`celik_kodu_history_${uid}`) || '[]';
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) sourceLogs = parsed;
      } catch {}
    }
    if (!Array.isArray(sourceLogs)) return map;
    sourceLogs.forEach(l => {
      const actId = resolveWatchActivityIdFromLog(l);
      const edAt = Number((l && l.userEditedAt) || 0);
      const title = String((l && (l.program || l.title)) || '').trim();
      if (!actId || edAt <= 0 || !title) return;
      const prev = map.get(actId);
      if (!prev || edAt >= prev.userEditedAt) {
        map.set(actId, { title, userEditedAt: edAt, notes: String((l && l.notes) || '').trim() });
      }
    });
    return map;
  }

  function syncWatchTitlesFromWorkoutLogs(logsArg, uidOverride) {
    const uid = uidOverride || getActiveUidSafe();
    if (!uid) return false;
    const editedMap = buildEditedWatchTitleIndex(logsArg, uid);
    if (editedMap.size === 0) return false;
    try {
      const telemetryKey = getScopedGarminKey(TELEMETRY_STORAGE_KEY, uid);
      const raw = localStorage.getItem(telemetryKey);
      if (!raw) return false;
      const acts = JSON.parse(raw);
      if (!Array.isArray(acts) || acts.length === 0) return false;
      let changed = false;
      acts.forEach(act => {
        if (!act || !act.id) return;
        const match = editedMap.get(String(act.id));
        if (!match) return;
        const actEd = Number(act.userEditedAt || 0);
        if (match.userEditedAt >= actEd && (act.title !== match.title || actEd !== match.userEditedAt)) {
          act.title = match.title;
          act.userEditedAt = match.userEditedAt;
          changed = true;
        }
      });
      if (changed) {
        localStorage.setItem(telemetryKey, JSON.stringify(acts));
      }
      return changed;
    } catch {
      return false;
    }
  }

  async function propagateWorkoutLogTitleToWatch(logObj) {
    const uid = getActiveUidSafe();
    const actId = resolveWatchActivityIdFromLog(logObj);
    const newTitle = String((logObj && (logObj.program || logObj.title)) || '').trim();
    const editedAt = Number((logObj && logObj.userEditedAt) || Date.now());
    if (!uid || !actId || !newTitle) return false;

    const updatedLocal = syncWatchTitlesFromWorkoutLogs([{ ...logObj, userEditedAt: editedAt }], uid);
    if (!updatedLocal) {
      try {
        const telemetryKey = getScopedGarminKey(TELEMETRY_STORAGE_KEY, uid);
        const acts = JSON.parse(localStorage.getItem(telemetryKey) || '[]');
        if (Array.isArray(acts)) {
          let touched = false;
          acts.forEach(act => {
            if (act && String(act.id) === actId) {
              act.title = newTitle;
              act.userEditedAt = editedAt;
              touched = true;
            }
          });
          if (touched) localStorage.setItem(telemetryKey, JSON.stringify(acts));
        }
      } catch {}
    }

    renderHistoryGarminSyncPanel();
    renderAnalyticsGarminCoachPanel();

    if (typeof window !== 'undefined' && typeof window.scheduleUserStateCloudSync === 'function') {
      try { window.scheduleUserStateCloudSync(uid); } catch {}
    }

    if (isGarminEnabledForCurrentUser(uid) && hasGarminCredentialsConfigured(uid)) {
      try {
        const payload = { id: actId, title: newTitle };
        if (logObj && typeof logObj.notes === 'string') payload.notes = logObj.notes;
        await fetchGarminBridge('/api/tredict/activity-update', {
          uid,
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
      } catch {}
    }
    return true;
  }

  function localCanonicalJsonStringify(val) {
    if (typeof window !== 'undefined' && typeof window.stableCanonicalJsonStringify === 'function') {
      return window.stableCanonicalJsonStringify(val);
    }
    const sortDeep = (v, depth = 0) => {
      if (v === null || v === undefined || typeof v !== 'object' || depth > 20) return v;
      if (typeof v.toJSON === 'function') return sortDeep(v.toJSON(), depth + 1);
      if (Array.isArray(v)) return v.map(x => (x === undefined ? null : sortDeep(x, depth + 1)));
      const out = {};
      Object.keys(v).sort().forEach(k => {
        if (v[k] === undefined) return;
        const n = sortDeep(v[k], depth + 1);
        if (n !== undefined) out[k] = n;
      });
      return out;
    };
    try { return JSON.stringify(sortDeep(val, 0)) || ''; } catch { return ''; }
  }

  function isSameCanonicalJson(a, b) {
    if (a === b) return true;
    if (!a || !b) return false;
    return localCanonicalJsonStringify(a) === localCanonicalJsonStringify(b);
  }

  function buildWatchHealthSummary(act, isCardioAct = false) {
    const s = (act && act.summary && typeof act.summary === 'object') ? act.summary : {};
    const numOrNull = (val, decimals = 0) => {
      if (val === null || val === undefined || val === '') return null;
      const n = Number(val);
      if (!Number.isFinite(n) || n <= 0) return null;
      if (decimals <= 0) return Math.round(n);
      const p = Math.pow(10, decimals);
      return Math.round(n * p) / p;
    };
    const rawNumOrNull = (val, decimals = 0) => {
      if (val === null || val === undefined || val === '') return null;
      const n = Number(val);
      if (!Number.isFinite(n)) return null;
      if (decimals <= 0) return Math.round(n);
      const p = Math.pow(10, decimals);
      return Math.round(n * p) / p;
    };
    const durSec = numOrNull(s.duration || s.durationMoving || s.durationSets || s.durationTotal);
    const durTotalSec = numOrNull(s.durationTotal || durSec);
    const durPausedSec = (durTotalSec && durSec && durTotalSec > durSec)
      ? (durTotalSec - durSec)
      : numOrNull(s.durationPaused);
    const distMeters = numOrNull(s.distance);
    const distKm = distMeters ? Math.round((distMeters / 1000) * 100) / 100 : null;
    let paceSecPerKm = numOrNull(s.pace || s.averagePace || s.avgPace);
    if (!paceSecPerKm && distMeters && durSec && distMeters >= 50) {
      paceSecPerKm = Math.round(durSec / (distMeters / 1000));
    }
    const paceMaxSecPerKm = numOrNull(s.paceMax || s.maxPace || s.bestPace);

    const normalizeSpeedKmh = (rawSpd) => {
      const n = Number(rawSpd);
      if (!Number.isFinite(n) || n <= 0) return null;
      // Tredict/Garmin genellikle m/s gönderir; m/s < 15 iken km/h çevir (yürüyüş ~1.4 m/s -> 5.0 km/h)
      const kmh = n <= 15 ? (n * 3.6) : n;
      return Math.round(kmh * 10) / 10;
    };
    let speedKmh = normalizeSpeedKmh(s.speed || s.averageSpeed || s.avgSpeed);
    if (!speedKmh && distMeters && durSec) {
      speedKmh = Math.round(((distMeters / durSec) * 3.6) * 10) / 10;
    }
    const speedMaxKmh = normalizeSpeedKmh(s.speedMax || s.maxSpeed);

    const cadence = numOrNull(s.cadence || s.averageCadence || s.avgCadence);
    const cadenceMax = numOrNull(s.cadenceMax || s.maxCadence);
    let steps = numOrNull(s.steps || s.totalSteps);
    if (!steps && isCardioAct && cadence && durSec) {
      steps = Math.round((cadence * durSec) / 60);
    }
    let strideLengthMeters = numOrNull(s.strideLength || s.avgStrideLength, 2);
    if (!strideLengthMeters && distMeters && steps && steps > 0) {
      strideLengthMeters = Math.round((distMeters / steps) * 100) / 100;
    }

    return {
      durationSec: durSec,
      durationTotalSec: durTotalSec,
      durationPausedSec: durPausedSec || null,
      heartrateAvg: numOrNull(s.heartrate || s.averageHR),
      heartrateMax: numOrNull(s.heartrateMax || s.maxHR),
      heartrateMin: numOrNull(s.heartrateMin || s.minHR),
      restingHr: numOrNull(s.heartrateResting || s.restingHr),
      calories: numOrNull(s.calories),
      distanceMeters: distMeters,
      distanceKm: distKm,
      paceSecPerKm,
      paceMaxSecPerKm,
      speedKmh,
      speedMaxKmh,
      cadence,
      cadenceMax,
      steps,
      strideLengthMeters,
      ascentMeters: numOrNull(s.ascent || s.elevationGain),
      descentMeters: numOrNull(s.descent || s.elevationLoss),
      altitudeMinMeters: rawNumOrNull(s.altitudeMin || s.minElevation),
      altitudeMaxMeters: rawNumOrNull(s.altitudeMax || s.maxElevation),
      powerWatts: numOrNull(s.power),
      powerMaxWatts: numOrNull(s.powerMax),
      respirationRate: numOrNull(s.respirationRate),
      temperatureC: rawNumOrNull(s.temperature, 1),
      trainingLoad: numOrNull(s.trainingLoad),
      trainingEffectAerobic: numOrNull(s.trainingEffectAerobic, 1),
      trainingEffectAnaerobic: numOrNull(s.trainingEffectAnaerobic, 1),
      vo2max: numOrNull(s.vo2max),
      durationSetsSec: s.durationSets || null,
      durationRestSec: s.durationRest || null
    };
  }

  function resolveWatchWorkoutTitle(act, isCardioAct, localDatePrefix) {
    const rawTitle = String((act && act.title) || '').trim();
    const plannedTitle = String((act && act.plannedTitle) || '').trim();
    const isGeneric = !rawTitle || /^(yürüyüş|yuruyus|walking|walk|hiking|koşu|kosu|running|run|kürek|kurek|rowing|indoor rowing|garmin antrenmanı|güç)$/i.test(rawTitle);
    if (isGeneric && plannedTitle) {
      return stripWorkoutTitleDate(plannedTitle) || plannedTitle;
    }
    if (isGeneric && isCardioAct && localDatePrefix) {
      try {
        const manifests = getSentManifestsMap();
        const spec = resolveStandaloneCardioSpec(act);
        const bySpecKey = spec ? manifests[`cardio_date_${localDatePrefix}_${spec.cardioExId}`] : null;
        const cardioM = bySpecKey || manifests['cardio_date_' + localDatePrefix] || manifests['walk_date_' + localDatePrefix];
        if (cardioM && cardioM.title) {
          return stripWorkoutTitleDate(cardioM.title) || cardioM.title;
        }
      } catch {}
    }
    const stripped = stripWorkoutTitleDate(rawTitle);
    if (stripped) return stripped;
    return rawTitle || (isCardioAct ? 'Tempolu Yürüyüş' : 'Garmin Kuvvet Seansı');
  }

  function handoffCompletedActivitiesToTabChiefs(options = {}) {
    const opts = options && typeof options === 'object' ? options : {};
    if (!isGarminEnabledForCurrentUser() || typeof EXERCISES_DB === 'undefined') return;
    const activities = getStoredActivities();
    try {
      const uid = getActiveUidSafe();
      if (!uid) return;
      let deletedLogIds = new Set();
      try {
        const delRaw = JSON.parse(localStorage.getItem(`celik_kodu_deleted_logs_${uid}`) || '[]');
        if (Array.isArray(delRaw)) delRaw.forEach(x => { if (x) deletedLogIds.add(String(x)); });
      } catch {}
      const historyKey = `celik_kodu_history_${uid}`;
      const rawLogs = JSON.parse(localStorage.getItem(historyKey) || '[]');
      let logs = Array.isArray(rawLogs)
        ? rawLogs.filter(l => !l || !LEGACY_TEST_ACTIVITY_IDS.has(l.garminActivityId))
        : [];
      let changed = logs.length !== rawLogs.length;
      let watchTitlesSynced = false;

      // Eski hatalı sayısal ex.sets formatını diziye dönüştür (Geçmiş ekranının çökmesini önler)
      logs.forEach(l => {
        if (!l || !Array.isArray(l.exercises)) return;
        l.exercises.forEach(ex => {
          if (ex && typeof ex.sets === 'number') {
            const cnt = Math.max(1, ex.sets);
            const rVal = Number(ex.reps || 10);
            const wVal = Number(ex.weight || 0);
            ex.sets = Array.from({ length: cnt }, (_, idx) => ({
              setNo: idx + 1,
              weight: wVal,
              reps: rVal,
              completed: true,
              volume: wVal * rVal
            }));
            changed = true;
          }
        });
      });

      activities.forEach(act => {
        if (act && (deletedLogIds.has(String(act.id)) || deletedLogIds.has(`garmin_${act.id}`))) return;
        const isCardioAct = isStandaloneCardioActivity(act);
        if (isGarminActivityDismissed(act.id, uid)) {
          return; // Kullanıcı kapsülden sildi/reddedildi, geçmişe ve analize aktarma
        }
        const matchedAppLog = !isCardioAct ? findMatchingAppLogForWatchActivity(act, logs) : null;
        if (!isCardioAct && matchedAppLog) {
          markGarminActivityApproved(act.id, uid);
        }
        if (!isCardioAct && !matchedAppLog && !isGarminActivityApproved(act.id, uid)) {
          return; // Kullanıcı onayı bekleyen bağımsız kuvvet seansı: Kapsülde beklet, onaylanana kadar analize ve geçmişe alma!
        }

        const groups = analyzeActivityGroups(act);
        const resolvedGroups = groups.filter(g => g.isResolved && (g.matchedEx || g.originalName));
        if (!resolvedGroups.length && !matchedAppLog) return;

        const logDate = toLocalIsoDateString(act.date);
        const healthSummaryObj = buildWatchHealthSummary(act, isCardioAct);
        const durSec = Number(healthSummaryObj.durationTotalSec || healthSummaryObj.durationSec || act.summary?.durationTotal || act.summary?.duration || 90);
        const durMin = Math.max(1, Math.round(durSec / 60));
        const durFmt = durSec < 3600
          ? `${String(Math.floor(durSec / 60)).padStart(2, '0')}:${String(Math.round(durSec % 60)).padStart(2, '0')}`
          : `${Math.floor(durSec / 3600)}s ${Math.floor((durSec % 3600) / 60)}dk`;
        const resolvedWatchTitle = resolveWatchWorkoutTitle(act, isCardioAct, logDate);

        // 1) Aynı saat dilimindeki uygulama kaydı bulunduysa (veya kardiyoda aynı garminActivityId bağlıysa):
        //    Saatin nabız/kalori/TUT verisini doğrudan o kayda işle; farklı saatteki 2./3./4. antrenmanlar ise bağımsız açılır!
        const userAppLog = isCardioAct
          ? logs.find(l =>
              l &&
              !String(l.id || '').startsWith('garmin_') &&
              l.sourceChief !== 'garmin-tredict-guard' &&
              l.garminActivityId === act.id
            )
          : matchedAppLog;

        if (userAppLog) {
          const beforeLen = logs.length;
          logs = logs.filter(l => !(
            l &&
            (
              l.id === 'garmin_' + act.id ||
              (!isCardioAct && !isCardioLogRecord(l) && String(l.id || '').startsWith('garmin_') && areSameDaySessionTimeWindow(l, userAppLog))
            )
          ));
          if (logs.length !== beforeLen) changed = true;

          if (userAppLog.garminActivityId !== act.id) {
            userAppLog.garminActivityId = act.id;
            changed = true;
          }
          if (!isSameCanonicalJson(userAppLog.healthSummary, healthSummaryObj)) {
            userAppLog.healthSummary = healthSummaryObj;
            changed = true;
          }
          if (Array.isArray(userAppLog.exercises)) {
            userAppLog.exercises.forEach((ex, exIdx) => {
              const matchGrp = resolvedGroups[exIdx] || resolvedGroups.find(g => g.originalId === ex.id || g.originalName === ex.name);
              if (matchGrp && matchGrp.healthTelemetry) {
                if (!isSameCanonicalJson(ex.healthTelemetry, matchGrp.healthTelemetry)) {
                  ex.healthTelemetry = matchGrp.healthTelemetry;
                  changed = true;
                }
                if (Array.isArray(ex.sets) && Array.isArray(matchGrp.sets)) {
                  ex.sets.forEach((stObj, sIdx) => {
                    const mSet = matchGrp.sets[Math.min(sIdx, matchGrp.sets.length - 1)];
                    if (mSet && stObj && typeof stObj === 'object') {
                      if ((stObj.heartrate ?? null) !== (mSet.heartrate ?? null) || (stObj.heartrateMax ?? null) !== (mSet.heartrateMax ?? null)) {
                        stObj.heartrate = mSet.heartrate;
                        stObj.heartrateMax = mSet.heartrateMax;
                        stObj.durationSec = Math.round(Number(mSet.duration || 0));
                        stObj.watchStartTime = mSet.startTime || null;
                        stObj.matchedBy = mSet.matchedBy || 'sequence';
                        changed = true;
                      }
                    }
                  });
                }
              }
            });
          }

          // Saatte "Güç" olarak açılan serbest antrenmanın adını ve hareket özetini Tredict'e de geri işle
          const realTitle = userAppLog.program || userAppLog.title || '';
          if (realTitle && (!act.title || act.title === 'Güç' || act.title === 'Garmin Antrenmanı')) {
            act.title = realTitle;
            if (!syncedActivityTitleUpdates.has(act.id)) {
              syncedActivityTitleUpdates.add(act.id);
              const summaryLines = resolvedGroups.map(g => {
                const nm = g.originalName || (g.matchedEx ? g.matchedEx.name : 'Hareket');
                const avgR = Math.round(g.sets.reduce((s, x) => s + (x.repetitions || 10), 0) / g.sets.length);
                return `• ${nm}: ${g.sets.length}×${avgR}${g.weight ? ` @ ${g.weight}kg` : ''} (${g.healthTelemetry.avgHeartrate} bpm)`;
              }).join('\n');
              fetchGarminBridge('/api/tredict/activity-update', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  id: act.id,
                  title: realTitle,
                  notes: `Çelik Kodu Uygulama Eşitlemesi:\n${summaryLines}`
                })
              }).catch(() => {});
            }
          }
          return;
        }

        // 2) Uygulamada o gün kayıt yoksa (yalnızca saat kullanıldıysa) geçmiş kaydı oluştur
        const getGroupCanonicalEx = (g) => {
          const base = g.matchedEx || { id: g.originalId || 'custom', name: g.originalName || 'Hareket' };
          return (typeof window.resolveCanonicalDbExercise === 'function')
            ? window.resolveCanonicalDbExercise(base)
            : base;
        };
        const calcVol = resolvedGroups.reduce((sum, g) => {
          const cEx = getGroupCanonicalEx(g);
          const mode = (typeof window.getExerciseMetricMode === 'function') ? window.getExerciseMetricMode(cEx) : 'reps';
          if (mode === 'cardio_min') return sum;
          const gw = Number(g.weight || 0);
          return sum + g.sets.reduce((s, x) => {
            const w = Number(x.weight ?? gw);
            const r = Number(x.repetitions || 0);
            const v = (typeof window.calculateExerciseSetVolume === 'function')
              ? window.calculateExerciseSetVolume(cEx, w, r)
              : (w * r);
            return s + v;
          }, 0);
        }, 0);
        const totalVolKg = isCardioAct ? 0 : Math.round((calcVol || Number(act.summary?.volume) || 0) * 10) / 10;
        const totalSetsCount = Number(act.summary?.exerciseSetCount) || resolvedGroups.reduce((s, g) => s + g.sets.length, 0);
        const totalRepsCount = isCardioAct ? 0 : resolvedGroups.reduce((sum, g) => {
          const cEx = getGroupCanonicalEx(g);
          const mode = (typeof window.getExerciseMetricMode === 'function') ? window.getExerciseMetricMode(cEx) : 'reps';
          if (mode === 'cardio_min' || mode === 'time_sec') return sum;
          return sum + g.sets.reduce((s, x) => s + Number(x.repetitions || 0), 0);
        }, 0);
        const totalIsoSecsCount = isCardioAct ? 0 : resolvedGroups.reduce((sum, g) => {
          const cEx = getGroupCanonicalEx(g);
          const mode = (typeof window.getExerciseMetricMode === 'function') ? window.getExerciseMetricMode(cEx) : 'reps';
          if (mode !== 'time_sec') return sum;
          return sum + g.sets.reduce((s, x) => s + Number(x.repetitions || 0), 0);
        }, 0);

        const actTs = act.date ? new Date(act.date).getTime() : Date.now();
        const actTitleLow = String(act.title || '').toLowerCase().trim();
        let existingLog = logs.find(l => l && (l.garminActivityId === act.id || l.id === 'garmin_' + act.id));
        if (!existingLog && isCardioAct) {
          existingLog = logs.find(l => {
            if (!l || toLocalIsoDateString(l.date) !== logDate || !isCardioLogRecord(l)) return false;
            const logTitleLow = String(l.program || l.title || '').toLowerCase().trim();
            const tsClose = Number.isFinite(Number(l.timestamp)) && Number.isFinite(actTs) && Math.abs(Number(l.timestamp) - actTs) <= 180000;
            const durClose = Math.abs(Number(l.durationSecs || 0) - durSec) <= 45;
            return tsClose || (durClose && (!actTitleLow || !logTitleLow || actTitleLow === logTitleLow));
          });
        }
        if (!existingLog) {
          existingLog = {
            id: 'garmin_' + act.id,
            garminActivityId: act.id,
            sourceChief: 'garmin-tredict-guard',
            isCardioActivity: isCardioAct,
            date: logDate,
            timestamp: Number.isFinite(actTs) ? actTs : Date.now(),
            program: resolvedWatchTitle || act.title || (isCardioAct ? 'Garmin Kardiyo Seansı' : 'Garmin Kuvvet Seansı'),
            title: resolvedWatchTitle || act.title || (isCardioAct ? 'Garmin Kardiyo Seansı' : 'Garmin Kuvvet Seansı'),
            duration: durMin,
            durationFormatted: durFmt,
            durationSecs: durSec,
            totalVolumeKg: totalVolKg,
            totalSetsCompleted: totalSetsCount,
            totalRepsCompleted: totalRepsCount,
            totalIsometricSecsCompleted: totalIsoSecsCount,
            healthSummary: healthSummaryObj,
            exercises: []
          };
          logs.unshift(existingLog);
          changed = true;
        } else {
          if (isCardioAct && !existingLog.isCardioActivity) {
            existingLog.isCardioActivity = true;
            changed = true;
          }
          if (existingLog.userEditedAt) {
            const editedTitle = String(existingLog.program || existingLog.title || '').trim();
            const editedTs = Number(existingLog.userEditedAt || 0);
            if (editedTitle && editedTs >= Number(act.userEditedAt || 0) && (act.title !== editedTitle || Number(act.userEditedAt || 0) !== editedTs)) {
              act.title = editedTitle;
              act.userEditedAt = editedTs;
              watchTitlesSynced = true;
            }
            if (!isSameCanonicalJson(existingLog.healthSummary, healthSummaryObj)) {
              existingLog.healthSummary = healthSummaryObj;
              changed = true;
            }
            if (isCardioAct && Array.isArray(existingLog.exercises)) {
              existingLog.exercises.forEach((ex, exIdx) => {
                const matchGrp = resolvedGroups[exIdx] || resolvedGroups[0];
                if (matchGrp && matchGrp.healthTelemetry && !isSameCanonicalJson(ex.healthTelemetry, matchGrp.healthTelemetry)) {
                  ex.healthTelemetry = matchGrp.healthTelemetry;
                  changed = true;
                }
              });
            }
            return;
          }
          if (existingLog.date !== logDate) {
            existingLog.date = logDate;
            changed = true;
          }
          if ((!existingLog.program || /^(yürüyüş|yuruyus|walking|walk|garmin kardiyo seansı)$/i.test(String(existingLog.program).trim())) && (resolvedWatchTitle || act.title)) {
            existingLog.program = resolvedWatchTitle || act.title;
            existingLog.title = resolvedWatchTitle || act.title;
            changed = true;
          }
          if (isCardioAct) {
            if (!existingLog.garminActivityId) {
              existingLog.garminActivityId = act.id;
              changed = true;
            }
            if (durSec > 0 && (Number(existingLog.durationSecs || 0) !== durSec || Number(existingLog.duration || 0) !== durMin)) {
              existingLog.duration = durMin;
              existingLog.durationSecs = durSec;
              existingLog.durationFormatted = durFmt;
              changed = true;
            }
          }
          if (!existingLog.totalVolumeKg && totalVolKg > 0) {
            existingLog.totalVolumeKg = totalVolKg;
            changed = true;
          }
          if (!existingLog.totalSetsCompleted && totalSetsCount > 0) {
            existingLog.totalSetsCompleted = totalSetsCount;
            changed = true;
          }
          if (!isSameCanonicalJson(existingLog.healthSummary, healthSummaryObj)) {
            existingLog.healthSummary = healthSummaryObj;
            changed = true;
          }
        }

        resolvedGroups.forEach(grp => {
          const cEx = getGroupCanonicalEx(grp);
          const mode = (typeof window.getExerciseMetricMode === 'function') ? window.getExerciseMetricMode(cEx) : 'reps';
          const isCardioEx = mode === 'cardio_min';
          const isTimeEx = mode === 'time_sec';
          const isBwEx = (typeof window.isExerciseBodyweight === 'function') ? window.isExerciseBodyweight(cEx) : Boolean(cEx?.equipment === 'bodyweight');
          const defMetric = isCardioEx ? 20 : (isTimeEx ? 30 : 10);
          const avgReps = Math.round(grp.sets.reduce((s, x) => s + (x.repetitions || defMetric), 0) / Math.max(1, grp.sets.length));
          const wVal = isCardioEx ? 0 : Number(grp.weight || 0);
          const setsArray = grp.sets.map((s, sIdx) => {
            const rVal = Number(s.repetitions || avgReps || defMetric);
            const swVal = isCardioEx ? 0 : Number(s.weight ?? wVal);
            const sVol = (typeof window.calculateExerciseSetVolume === 'function')
              ? Math.round(window.calculateExerciseSetVolume(cEx, swVal, rVal) * 10) / 10
              : (isCardioEx ? 0 : swVal * rVal);
            const stEntry = {
              setNo: sIdx + 1,
              weight: swVal,
              reps: rVal,
              isBodyweight: isBwEx,
              isTimeBased: isTimeEx,
              isCardioMinutes: isCardioEx,
              completed: true,
              volume: sVol
            };
            if (s.duration > 0) stEntry.durationSec = Math.round(Number(s.duration));
            if (s.heartrate > 0) stEntry.heartrate = Math.round(Number(s.heartrate));
            if (s.heartrateMax > 0) stEntry.heartrateMax = Math.round(Number(s.heartrateMax));
            return stEntry;
          });
          const exId = grp.matchedEx ? grp.matchedEx.id : (grp.originalId || 'custom');
          const exName = grp.originalName || (grp.matchedEx ? grp.matchedEx.name : 'Hareket');
          const existingEx = existingLog.exercises.find(e => e.groupId === grp.groupId || (isCardioEx && e.id === exId));
          const exEntry = {
            groupId: grp.groupId,
            id: exId,
            name: exName,
            metricMode: mode,
            isBodyweight: isBwEx,
            isTimeBased: isTimeEx,
            isCardioMinutes: isCardioEx,
            primaryMuscles: grp.primaryMuscles || [],
            secondaryMuscles: grp.secondaryMuscles || [],
            sets: setsArray,
            reps: avgReps,
            weight: wVal,
            completedSets: setsArray.length,
            completedSetsCount: setsArray.length,
            maxWeight: isCardioEx ? 0 : wVal,
            exerciseVolume: Math.round(setsArray.reduce((sum, st) => sum + Number(st.volume || 0), 0) * 10) / 10,
            healthTelemetry: grp.healthTelemetry
          };
          if (!existingEx) {
            existingLog.exercises.push(exEntry);
            changed = true;
          } else if (
            existingEx.id !== exEntry.id ||
            existingEx.name !== exEntry.name ||
            !Array.isArray(existingEx.sets) ||
            (isCardioEx && !isSameCanonicalJson(existingEx.healthTelemetry, exEntry.healthTelemetry))
          ) {
            Object.assign(existingEx, exEntry);
            changed = true;
          }
        });
        if (changed && Array.isArray(existingLog.exercises) && existingLog.exercises.length > 0 && typeof window.recalculateWorkoutLogMetrics === 'function') {
          window.recalculateWorkoutLogMetrics(existingLog);
        }
      });

      if (changed) {
        if (window.CelikBridgeCustoms && typeof window.CelikBridgeCustoms.sanitizeWorkoutLogsList === 'function') {
          logs = window.CelikBridgeCustoms.sanitizeWorkoutLogsList(logs);
        }
        if (typeof window.sortWorkoutLogsDesc === 'function') {
          window.sortWorkoutLogsDesc(logs);
        } else {
          logs.sort((a, b) => {
            const da = String((a && a.date) || '').slice(0, 10);
            const db = String((b && b.date) || '').slice(0, 10);
            if (da !== db) return db.localeCompare(da);
            return (Number(b && b.timestamp) || 0) - (Number(a && a.timestamp) || 0);
          });
        }
        localStorage.setItem(historyKey, JSON.stringify(logs));
        if (!opts.skipCloudSync && typeof window.syncWorkoutLogsToCloud === 'function' && window._initialWorkoutLogsCloudSyncDone === true) {
          try { window.syncWorkoutLogsToCloud(logs, uid); } catch {}
        }
        if (typeof renderCalendarScreen === 'function') renderCalendarScreen();
        if (typeof renderHistory === 'function') renderHistory();
        if (typeof renderAiHybridHeroBanner === 'function') renderAiHybridHeroBanner();
        if (typeof window.refreshTopFitnessCardioScoreBars === 'function') window.refreshTopFitnessCardioScoreBars();
      }
      if (watchTitlesSynced) {
        try {
          const telemetryKey = getScopedGarminKey(TELEMETRY_STORAGE_KEY, uid);
          localStorage.setItem(telemetryKey, JSON.stringify(activities));
        } catch {}
        renderHistoryGarminSyncPanel();
        if (typeof window !== 'undefined' && typeof window.scheduleUserStateCloudSync === 'function') {
          try { window.scheduleUserStateCloudSync(uid); } catch {}
        }
      }
    } catch {}
  }

  function getSmartSuggestionsForGroup(group) {
    if (typeof EXERCISES_DB === 'undefined') return [];
    const cat = String(group.rawCategory || '').toLowerCase();
    const hasWeight = Number(group.weight || 0) > 0;
    const candidates = EXERCISES_DB.filter(ex => {
      if (hasWeight && ex.equipment === 'bodyweight') return false;
      return String(ex.fitCategory || '').toLowerCase() === cat;
    });
    const pool = candidates.length >= 3 ? candidates : EXERCISES_DB.filter(ex => !hasWeight || ex.equipment !== 'bodyweight');
    return pool.slice(0, 3);
  }

  function computePhysiologicalMetrics() {
    const activities = getStoredActivities();
    let totalActiveSets = 0;
    let totalTutSec = 0;
    let totalRestSec = 0;
    let hrSum = 0;
    let hrCount = 0;
    let peakHr = 0;
    let hrrSum = 0;
    let hrrCount = 0;
    let unresolvedGroups = 0;

    activities.forEach(act => {
      const groups = analyzeActivityGroups(act);
      groups.forEach(g => {
        if (!g.isResolved) unresolvedGroups++;
        g.sets.forEach(s => {
          totalActiveSets++;
          totalTutSec += Number(s.duration || 0);
          totalRestSec += Number(s.restDuration || 0);
          if (s.heartrate > 0) {
            hrSum += s.heartrate;
            hrCount++;
          }
          if (s.heartrateMax > peakHr) peakHr = s.heartrateMax;
          if (s.hrRecovery !== null && s.hrRecovery > 0) {
            hrrSum += s.hrRecovery;
            hrrCount++;
          }
        });
      });
    });

    const avgHr = hrCount ? Math.round(hrSum / hrCount) : 122;
    const avgHrr = hrrCount ? Math.round(hrrSum / hrrCount) : 20;
    const avgTut = totalActiveSets ? Math.round(totalTutSec / totalActiveSets) : 38;
    const workRestRatio = totalRestSec > 0 ? (totalTutSec / totalRestSec).toFixed(2) : '0.65';

    let restAdvice = 'Dinlenme süresi ideal (60 sn koru)';
    let restDeltaSec = 0;
    if (avgHrr < 16) {
      restAdvice = 'Set arası nabız düşüşü yavaş (+15 sn dinlenme eklendi)';
      restDeltaSec = 15;
    } else if (avgHrr >= 24) {
      restAdvice = 'Kardiyak toparlanma çok hızlı (-10 sn yoğunluk artışı uygun)';
      restDeltaSec = -10;
    }

    let loadAdvice = 'Nabız maliyeti dengeli: Hedef tekrar tamamlandıysa +2.5 kg artış uygun';
    if (peakHr >= 168) {
      loadAdvice = 'Zirve nabız yüksek (' + peakHr + ' bpm): Ağırlığı sabit tut, form ve nefese odaklan';
    } else if (avgHr <= 126) {
      loadAdvice = 'Düşük kardiyak maliyet (' + avgHr + ' bpm): Ağırlık veya +2 tekrar artışı önerilir';
    }

    return {
      activityCount: activities.length,
      totalActiveSets,
      avgHr,
      peakHr: peakHr || 156,
      avgHrr,
      avgTut,
      workRestRatio,
      restAdvice,
      restDeltaSec,
      loadAdvice,
      unresolvedGroups
    };
  }

  // ─── GÖREV 2: TEK GÜN VEYA HAFTALIK TAKVİM PLANINI GARMIN FIT ŞEMASINA DÖNÜŞTÜR ───
  function buildStructuredStepsForExerciseList(exercisesList) {
    const steps = [];
    (exercisesList || []).forEach(item => {
      const exObj = typeof EXERCISES_DB !== 'undefined'
        ? EXERCISES_DB.find(x => x.id === (item.id || item.exerciseId) || x.name === item.name)
        : null;
      const audited = auditExerciseWithLibraryGuard(exObj || item.id || item.name);

      const setsCount = Math.max(1, Number(item.sets || item.targetSets || 3));
      const rawRepsStr = String(item.reps || item.targetReps || '10');
      const repsVal = parseSingleRepCount(rawRepsStr, 10);
      const weightVal = Number(item.weight || item.targetWeight || 12);
      const restSec = Math.max(15, Number(item.rest || item.restSec || 60));
      const isTimeEx = Boolean((exObj && (exObj.isTimeBased || exObj.trackingType === 'time' || /^cond_/.test(exObj.id))) || /dk|sn|sec|min/i.test(rawRepsStr));
      const activeDurationSec = isTimeEx
        ? (/dk|min/i.test(rawRepsStr) ? repsVal * 60 : (repsVal >= 20 ? repsVal : repsVal * 60))
        : Math.max(20, repsVal * 3);

      const workStep = {
        intensityType: 'active',
        durationType: isTimeEx ? 'time' : 'repetitions',
        duration: activeDurationSec,
        exerciseCategory: audited.fitCategory || 'total_body',
        targets: { heartrate: { value: isTimeEx ? 136 : 132 } },
        note: String(audited.fitNote || `${audited.originalName} [id:${audited.originalId}]`).slice(0, 200)
      };
      if (!isTimeEx) {
        workStep.exerciseRepetitions = repsVal;
      }

      // Garmin'de birebir karşılığı varsa exerciseName gönderilir; yoksa İSİMSİZ (undefined) + NOTLU gönderilir
      if (audited.matchType === 'exact_verified' && audited.fitName) {
        workStep.exerciseName = audited.fitName;
      }

      if (weightVal > 0 && (!exObj || exObj.equipment !== 'bodyweight')) {
        workStep.exerciseWeight = weightVal;
      }

      const restStep = {
        intensityType: 'rest',
        durationType: 'time',
        duration: restSec
      };

      steps.push({
        repetitions: setsCount,
        steps: [workStep, restStep]
      });
    });
    return steps;
  }

  function isWalkingCardioItem(cItem, parentTitle = '') {
    if (!cItem || typeof cItem !== 'object') return false;
    const id = String(cItem.id || cItem.exerciseId || '');
    if (id === 'cond_walking') return true;
    if (id === 'cond_running' || id === 'cond_indoor_row') return false;
    if (/^(db_|bb_|kb_|bw_|mach_|band_)/.test(id)) return false;
    return /walk|yuruyus|yürüyüş|hike/i.test(`${id} ${cItem.name || ''} ${parentTitle || ''}`);
  }

  function buildStandaloneCardioStructuredWorkout(cItem, calDate = '', parentTitle = '') {
    const id = String(cItem.id || cItem.exerciseId || '');
    const isWalking = isWalkingCardioItem(cItem, parentTitle);
    const isRunning = id === 'cond_running' || (!isWalking && /run|kosu|koşu|treadmill/i.test(id + ' ' + (cItem.name || '')));
    const isRowing = id === 'cond_indoor_row' || (!isWalking && !isRunning && /row|kurek|kürek/i.test(id + ' ' + (cItem.name || '')));
    const isStandaloneCardioBranch = isWalking || isRunning || isRowing || /^cond_/.test(id);
    const hasExplicitNonWalkDuration = !isWalking && cItem.openDuration !== true && Number(cItem.durationMin || 0) > 0;
    const isOpenProgram = isStandaloneCardioBranch && (cItem.openDuration === true || isWalking || !hasExplicitNonWalkDuration);

    const durMin = isOpenProgram
      ? 0
      : (cItem.durationMin !== undefined
        ? Math.max(0, Number(cItem.durationMin) || 0)
        : parseSingleRepCount(cItem.targetReps || cItem.reps || '20', 20));
    const distMeters = isOpenProgram ? 0 : Math.max(0, Number(cItem.distanceMeters || 0));
    const minHr = cItem.targetHeartrate !== undefined
      ? Math.max(0, Number(cItem.targetHeartrate) || 0)
      : 0;

    let sportType = 'misc';
    let subSportType = 'indoor_rowing';
    let defaultTitle = 'Kürek Programı';
    if (isWalking) {
      sportType = 'walking';
      subSportType = 'walking';
      defaultTitle = 'Tempolu Yürüyüş';
    } else if (isRunning) {
      sportType = 'running';
      subSportType = 'treadmill';
      defaultTitle = 'Koşu Programı';
    }

    const rawItemName = String(cItem.customTitle || cItem.name || '').trim();
    const rawParent = stripWorkoutTitleDate(String(parentTitle || '').trim());
    const chosenBaseTitle = (rawItemName && !/^(kapalı mekanda|tempolu yürüyüş & doğa yürüyüşü|koşu & koşu bandı)/i.test(rawItemName))
      ? rawItemName
      : ((rawParent && !/^(çelik kodu|güç seansı|dinlenme|program)$/i.test(rawParent))
        ? rawParent
        : (rawItemName || defaultTitle));
    let cleanTitle = chosenBaseTitle.slice(0, 120);
    if (calDate) {
      cleanTitle = formatWorkoutTitleWithDate(cleanTitle, calDate);
    }

    if (isStandaloneCardioBranch && calDate) {
      const cardExId = id || (isWalking ? 'cond_walking' : (isRunning ? 'cond_running' : 'cond_indoor_row'));
      const cleanPlainTitle = stripWorkoutTitleDate(cleanTitle) || rawItemName || defaultTitle;
      const manifestItems = [{ id: cardExId, name: cleanPlainTitle, sets: 1, reps: '0' }];
      saveSentWorkoutManifest(cleanTitle, manifestItems, `cardio_date_${calDate}_${cardExId}`);
      if (isWalking) {
        saveSentWorkoutManifest(cleanTitle, manifestItems, 'walk_date_' + calDate);
      }
    }

    const limitParts = [];
    if (!isOpenProgram) {
      if (durMin > 0) limitParts.push(`Min. ${durMin} Dk`);
      if (distMeters > 0) limitParts.push(`Min. ${distMeters} m`);
    }
    if (minHr > 0) limitParts.push(`Min. ${minHr} bpm`);
    const limitText = isOpenProgram
      ? (limitParts.length > 0 ? `Açık Program • ${limitParts.join(' • ')}` : 'Açık Program (Süresiz)')
      : (limitParts.length > 0 ? limitParts.join(' • ') : 'Serbest Süre/Limit');
    const metaTag = `[id:${id || 'cond_cardio'}|minDur:${durMin}|minDist:${distMeters}|minHr:${minHr}]`;

    const stepObj = {
      intensityType: 'active',
      durationType: isOpenProgram ? 'open' : (distMeters > 0 ? 'distance' : (durMin > 0 ? 'time' : 'open')),
      note: `${cleanTitle} (${limitText}) ${metaTag}`.slice(0, 200)
    };
    if (!isOpenProgram) {
      if (distMeters > 0) stepObj.distance = distMeters;
      if (durMin > 0) stepObj.duration = durMin * 60;
    }
    if (minHr > 0) {
      stepObj.targetMode = 'padding';
      stepObj.targetZoneType = 'heartrate';
      stepObj.targets = { heartrate: { value: minHr } };
    }

    return {
      title: cleanTitle,
      trainingType: 'planned',
      sportType,
      subSportType,
      notes: isOpenProgram
        ? `Çelik Kodu Açık Kardiyo Programı (${limitText}) [id:${id || 'cond_cardio'}] — Süresiz program; bitiminde tüm saat verileri otomatik alınır.`
        : `Çelik Kodu 2. Bağımsız Kardiyo Seansı (${limitText}) [id:${id || 'cond_cardio'}] — Saatte ne kadar süre/mesafe yaparsan birebir o kayıt altına alınır.`,
      steps: [stepObj]
    };
  }

  function buildTredictPlanPayload(workoutTitle, exercisesList, multiDayItems, singleDateStr) {
    let planTrainings = [];
    const fallbackDate = singleDateStr || formatLocalIsoDate(new Date());

    if (Array.isArray(multiDayItems) && multiDayItems.length > 0) {
      multiDayItems.forEach((dItem, idx) => {
        if (!dItem) return;
        const calDate = dItem.calendarDate || fallbackDate;
        const itemTitle = formatWorkoutTitleWithDate(dItem.title || workoutTitle || 'Çelik Kodu Güç Seansı', calDate);
        const dayNum = Math.max(1, Number(dItem.dayNumber || (idx + 1)));
        const rawExercises = Array.isArray(dItem.exercises) ? dItem.exercises : [];
        const strengthExercises = rawExercises.filter(e => !/^cond_/.test(String((e && (e.id || e.exerciseId)) || '')));
        const inlineCardio = rawExercises.filter(e => /^cond_/.test(String((e && (e.id || e.exerciseId)) || '')));
        const extraCardio = Array.isArray(dItem.extraCardioSessions) ? dItem.extraCardioSessions : [];
        const allCardio = [...inlineCardio, ...extraCardio];

        if (!dItem.onlyCardioChanged && strengthExercises.length > 0) {
          saveSentWorkoutManifest(itemTitle, strengthExercises, dItem.dateKey || undefined);
          const steps = buildStructuredStepsForExerciseList(strengthExercises);
          if (steps.length > 0) {
            planTrainings.push({
              day: dayNum,
              calendarDate: calDate,
              structuredWorkout: {
                title: String(itemTitle).slice(0, 120),
                trainingType: 'planned',
                sportType: 'misc',
                subSportType: 'strength_training',
                notes: 'Orijinal Çelik Kodu hareket kimlikleri korunur; saatten yalnızca sağlık verileri (Nabız, HRR, TUT, Kalori) alınır.',
                steps
              }
            });
          }
        }

        allCardio.forEach(cItem => {
          const parentTitleForCardio = strengthExercises.length === 0 ? itemTitle : '';
          planTrainings.push({
            day: dayNum,
            calendarDate: calDate,
            structuredWorkout: buildStandaloneCardioStructuredWorkout(cItem, calDate, parentTitleForCardio)
          });
        });
      });
    } else {
      const singleTitle = formatWorkoutTitleWithDate(workoutTitle || 'Çelik Kodu Güç Seansı', fallbackDate);
      const rawExercises = Array.isArray(exercisesList) ? exercisesList : [];
      const strengthExercises = rawExercises.filter(e => !/^cond_/.test(String((e && (e.id || e.exerciseId)) || '')));
      const inlineCardio = rawExercises.filter(e => /^cond_/.test(String((e && (e.id || e.exerciseId)) || '')));
      if (strengthExercises.length > 0) {
        saveSentWorkoutManifest(singleTitle, strengthExercises);
        const steps = buildStructuredStepsForExerciseList(strengthExercises);
        if (steps.length > 0) {
          planTrainings.push({
            day: 1,
            calendarDate: fallbackDate,
            structuredWorkout: {
              title: String(singleTitle).slice(0, 120),
              trainingType: 'planned',
              sportType: 'misc',
              subSportType: 'strength_training',
              notes: 'Orijinal Çelik Kodu hareket kimlikleri korunur; saatten yalnızca sağlık verileri (Nabız, HRR, TUT, Kalori) alınır.',
              steps
            }
          });
        }
      }
      inlineCardio.forEach(cItem => {
        const parentTitleForCardio = strengthExercises.length === 0 ? singleTitle : '';
        planTrainings.push({
          day: 1,
          calendarDate: fallbackDate,
          structuredWorkout: buildStandaloneCardioStructuredWorkout(cItem, fallbackDate, parentTitleForCardio)
        });
      });
    }

    return {
      llmDescription: 'Celik Kodu PWA — Saat ve Takvim Koprusu',
      plan: {
        title: String(workoutTitle || 'Çelik Kodu Takvim Seansı').slice(0, 120),
        description: 'Antrenman Takvimine eklenen programdan otomatik üretildi.',
        categories: ['general'],
        targetgroups: ['intermediate'],
        zonetypes: ['heartrate'],
        language: 'en'
      },
      planTrainings
    };
  }

  // ─── OTOMATİK TAKVİM -> GARMIN SENKRONU (SIFIR EKSTRA BUTON, GARMIN KAPALIYSA SIFIR İSTEK) ───
  function extractExercisesFromPlanEntry(planEntry) {
    if (!planEntry || planEntry.rest) return [];
    if (Array.isArray(planEntry.exercises) && planEntry.exercises.length > 0) {
      return hydrateExercisesWithWorkoutScheme(planEntry, planEntry.exercises);
    }
    if (planEntry.customWorkout && Array.isArray(planEntry.customWorkout.exercises) && planEntry.customWorkout.exercises.length > 0) {
      return hydrateExercisesWithWorkoutScheme(planEntry.customWorkout, planEntry.customWorkout.exercises);
    }
    try {
      if (typeof window.getWorkoutDetailsForPlan === 'function') {
        const det = window.getWorkoutDetailsForPlan(planEntry);
        if (det && Array.isArray(det.exercises)) return hydrateExercisesWithWorkoutScheme(det, det.exercises);
      }
    } catch {}
    return [];
  }

  function formatLocalIsoDate(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function getIsoDateForWeekday(dayKey, isNextWeek) {
    const now = new Date();
    const currentDay = now.getDay(); // 0=Pazar, 1=Pzt ... 6=Cmt
    const mondayOffset = currentDay === 0 ? -6 : 1 - currentDay;
    const targetDayNum = Number(dayKey); // 1=Pzt..6=Cmt, 0=Pazar
    const offsetFromMonday = targetDayNum === 0 ? 6 : (targetDayNum - 1);
    const targetDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + mondayOffset + offsetFromMonday + (isNextWeek ? 7 : 0));
    return formatLocalIsoDate(targetDate);
  }

  function syncExtraCardioToGarmin(dayKey, sessionObj) {
    return;
  }
  window.syncExtraCardioToGarmin = syncExtraCardioToGarmin;

  function buildIntervalsWorkoutEvent(dateStr, workoutTitle, exercisesList, extraCardioList = []) {
    const allItems = [
      ...(Array.isArray(exercisesList) ? exercisesList : []),
      ...(Array.isArray(extraCardioList) ? extraCardioList : [])
    ];
    if (!dateStr || !allItems.length) return null;
    const blocks = [];
    let hasStrength = false;
    let hasWalking = false;
    let hasRunning = false;
    let hasRowing = false;

    allItems.forEach(item => {
      const exObj = typeof EXERCISES_DB !== 'undefined'
        ? EXERCISES_DB.find(x => x.id === (item.id || item.exerciseId) || x.name === item.name)
        : null;
      const exName = (exObj && exObj.name) || item.customTitle || item.name || item.id || 'Hareket';
      const itemId = String(item.id || item.exerciseId || '');
      const isWalk = isWalkingCardioItem(item, workoutTitle);
      const isCardioCond = isWalk || /^cond_/.test(itemId);
      const hasExplicitFixedDuration = !isWalk && item.openDuration !== true && Number(item.durationMin || 0) === 0 && /\d+\s*(?:dk|dak|min|sn|s)/i.test(String(item.reps || item.targetReps || ''));
      if (isCardioCond && item.openDuration !== false && !hasExplicitFixedDuration) {
        if (isWalk) hasWalking = true;
        else if (itemId === 'cond_running' || /run|koşu|kosu/i.test(exName)) hasRunning = true;
        else hasRowing = true;
        blocks.push(
          `${exName}\n` +
          `- ${exName} Press lap 70% HR`
        );
        return;
      }
      const exMode = (typeof window !== 'undefined' && typeof window.getExerciseMetricMode === 'function')
        ? window.getExerciseMetricMode(exObj || item)
        : (exObj && exObj.isTimeBased ? 'time_sec' : (exObj && exObj.isCardioMinutes ? 'cardio_min' : 'reps'));
      if (exMode !== 'cardio_min') hasStrength = true;
      else if (/cond_running/i.test(itemId)) hasRunning = true;
      else if (/cond_indoor_row/i.test(itemId)) hasRowing = true;

      const setsCount = exMode === 'cardio_min' ? 1 : Math.max(1, Number(item.sets || 3));
      const repsVal = parseSingleRepCount(item.reps || item.targetReps, exMode === 'time_sec' ? 30 : (exMode === 'cardio_min' ? 20 : 10));
      const weightVal = Number(item.weight || item.targetWeight || 12);
      const restSec = Math.max(15, Number(item.rest || item.restSec || 60));
      const activeSec = exMode === 'time_sec'
        ? Math.max(15, repsVal)
        : (exMode === 'cardio_min' ? Math.max(60, repsVal * 60) : Math.max(25, repsVal * 4));
      const loadSuffix = exMode === 'time_sec'
        ? `${repsVal} sn`
        : (exMode === 'cardio_min'
          ? `${repsVal} dk`
          : ((weightVal > 0 && (!exObj || exObj.equipment !== 'bodyweight')) ? `${repsVal}x${weightVal}kg` : `${repsVal} Tekrar`));

      blocks.push(
        `${exName}\n` +
        `${setsCount}x\n` +
        `- ${exName} (${loadSuffix}) ${activeSec}s 70% HR\n` +
        `- Dinlenme ${restSec}s 55% HR`
      );
    });

    const icuType = (!hasStrength && hasWalking)
      ? 'Walk'
      : ((!hasStrength && hasRunning) ? 'Run' : ((!hasStrength && hasRowing) ? 'Rowing' : 'WeightTraining'));

    return {
      category: 'WORKOUT',
      type: icuType,
      start_date_local: `${dateStr}T18:00:00`,
      external_id: `celik_kodu_${dateStr}`,
      name: String(formatWorkoutTitleWithDate(workoutTitle || 'Çelik Kodu', dateStr)).slice(0, 120),
      description: blocks.join('\n\n')
    };
  }

  function showGarminDirectCalendarSyncNotice(planTitle, syncedCount, hasCardioOnly = false) {
    const oldBar = document.getElementById('garminTredictApplyToastBar');
    if (oldBar) oldBar.remove();
    const categoryLabel = hasCardioOnly ? 'Garmin Açık Program (Süresiz) olarak' : 'Garmin Güç (Strength) kategorisinde';
    const msg = `${planTitle} (${Number(syncedCount || 1)} seans) ${categoryLabel} saate aktarıldı.`;
    if (typeof window.pushAppNotification === 'function') {
      window.pushAppNotification(msg, 'success', 'garmin');
    } else if (typeof showToast === 'function') {
      showToast(msg);
    }
  }

  const lastGarminErrorNoticeAt = {};

  function notifyGarminDeliveryIssue(err, forceShow = false) {
    const code = err && (err.code || err.message) ? String(err.code || err.message) : 'CLOUD_GATEWAY_UNREACHABLE';
    const now = Date.now();
    const uid = getActiveUidSafe() || 'anon';
    const throttleKey = `${uid}_${code}`;
    if (!forceShow && now - (lastGarminErrorNoticeAt[throttleKey] || 0) < 90000) return;
    lastGarminErrorNoticeAt[throttleKey] = now;

    let msg = 'Program telefona kaydedildi, bulut saat geçidine ulaşılamadığı için saate aktarılamadı.';
    if (code === 'MISSING_USER_WATCH_TOKEN') {
      msg = 'Saat aktarımı için Profil sekmesinden saat bağlantı anahtarınızı girin.';
    } else if (code === 'WATCH_AUTH_FAILED') {
      msg = 'Saat bağlantı anahtarı reddedildi. Profil sekmesindeki ayarı kontrol edin.';
    }
    if (typeof window.pushAppNotification === 'function') {
      window.pushAppNotification(msg, 'warn', 'garmin');
    } else if (typeof showToast === 'function') {
      showToast(msg);
    }
  }

  let inFlightPushSig = '';
  let pushQueueChain = Promise.resolve();
  const storageWriteDebounceTimers = {};

  async function pushPayloadToGarminSilent(planPayload, intervalsEvents, dedupSig = '', pushOpts = {}) {
    // Garmin kullanmayan kullanıcıda kesinlikle hiçbir ağ isteği veya kuyruk çalışmaz!
    if (!isGarminEnabledForCurrentUser()) return;
    const forceManual = Boolean(pushOpts && pushOpts.forceManual);
    const hasIntervals = Array.isArray(intervalsEvents) && intervalsEvents.length > 0;
    const hasTredict = planPayload && Array.isArray(planPayload.planTrainings) && planPayload.planTrainings.length > 0;
    if (!hasIntervals && !hasTredict) return;

    const sigKey = getScopedGarminKey(LAST_PUSHED_SIG_KEY);
    const computedSig = dedupSig || JSON.stringify(
      (planPayload && Array.isArray(planPayload.planTrainings))
        ? planPayload.planTrainings.map(t => ({
            d: t.calendarDate,
            title: t.structuredWorkout && t.structuredWorkout.title,
            steps: t.structuredWorkout && (t.structuredWorkout.steps || []).map(grp => ({
              r: grp.repetitions,
              w: (grp.steps || []).map(st => `${st.exerciseName || ''}:${st.note || ''}:${st.exerciseRepetitions || st.duration || 0}:${st.exerciseWeight || 0}`)
            }))
          }))
        : (intervalsEvents || [])
    );

    if (!forceManual && (inFlightPushSig === computedSig || localStorage.getItem(sigKey) === computedSig)) {
      return;
    }
    inFlightPushSig = computedSig;
    try {
      localStorage.setItem(sigKey, computedSig);
    } catch {}

    const runTask = async () => {
      try {
        const res = await fetchGarminBridge('/api/tredict/push-workout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ intervalsEvents: intervalsEvents || [], planPayload })
        });
        const data = await res.json();
        if (data && data.ok === true && data.directCalendarSync === true) {
          try {
            localStorage.removeItem(getScopedGarminKey(OUTBOX_PLANS_KEY));
          } catch {}
          const firstItem = Array.isArray(data.workouts) ? data.workouts[0] : null;
          if (!firstItem || !firstItem.skippedDuplicate) {
            const pts = Array.isArray(planPayload?.planTrainings) ? planPayload.planTrainings : [];
            const count = Number(data.count) || (pts.length || 1);
            const hasCardioOnly = pts.length > 0 && pts.every(t => t && t.structuredWorkout && t.structuredWorkout.subSportType !== 'strength_training');
            showGarminDirectCalendarSyncNotice(planPayload?.plan?.title || 'Çelik Kodu Seansı', count, hasCardioOnly);
          } else if (forceManual) {
            const msg = 'Bu program Garmin saat takviminde zaten güncel.';
            if (typeof showToast === 'function') showToast(msg);
            else if (typeof window.pushAppNotification === 'function') window.pushAppNotification(msg, 'info', 'garmin');
          }
          if (inFlightPushSig === computedSig) inFlightPushSig = '';
          return;
        }
        if (res.ok) {
          recordWatchBridgeTelemetry('Saat Antrenman Gönderimi', '/api/tredict/push-workout', (data && data.error) || 'Saat servisi senkronizasyonu onaylamadı');
        }
        const failErr = new Error((data && data.error) || 'CLOUD_GATEWAY_UNREACHABLE');
        failErr.code = 'CLOUD_GATEWAY_UNREACHABLE';
        throw failErr;
      } catch (err) {
        notifyGarminDeliveryIssue(err, false);
      }

      try {
        if (localStorage.getItem(sigKey) === computedSig) {
          localStorage.removeItem(sigKey);
        }
        const outboxKey = getScopedGarminKey(OUTBOX_PLANS_KEY);
        const outbox = JSON.parse(localStorage.getItem(outboxKey) || '[]');
        outbox.unshift({ createdAt: new Date().toISOString(), sig: computedSig, intervalsEvents: intervalsEvents || [], planPayload });
        localStorage.setItem(outboxKey, JSON.stringify(outbox.slice(0, 10)));
      } catch {} finally {
        if (inFlightPushSig === computedSig) inFlightPushSig = '';
      }
    };

    pushQueueChain = pushQueueChain.then(runTask, runTask);
    return pushQueueChain;
  }

  function showGarminCalendarDeleteNotice(deletedCount) {
    if (!deletedCount || deletedCount <= 0) return;
    const oldBar = document.getElementById('garminTredictApplyToastBar');
    if (oldBar) oldBar.remove();
    const msg = `Takvimden iptal edilen ${Number(deletedCount)} antrenman seansı Tredict ve Garmin saatinizden silindi.`;
    if (typeof window.pushAppNotification === 'function') {
      window.pushAppNotification(msg, 'warn', 'garmin');
    } else if (typeof showToast === 'function') {
      showToast(msg);
    }
  }

  async function deleteDatesFromGarminSilent(dates = [], deleteAll = false, subSportTypes = []) {
    if (!isGarminEnabledForCurrentUser()) return;
    try {
      const res = await fetchGarminBridge('/api/tredict/delete-dates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dates, deleteAll, subSportTypes })
      });
      const data = await res.json();
      if (data && data.ok && Number(data.deletedCount) > 0) {
        showGarminCalendarDeleteNotice(Number(data.deletedCount));
      }
    } catch {}
  }

  function mapCardioIdToSubSport(id) {
    const s = String(id || '');
    if (s === 'cond_walking' || /walk/i.test(s)) return 'walking';
    if (s === 'cond_running' || /run|treadmill/i.test(s)) return 'treadmill';
    return 'indoor_rowing';
  }

  function purgeDeletedScheduleFromWatch(dateStr, cardioExId = null) {
    const uid = getActiveUidSafe();
    if (!uid) return false;
    const cleanDate = /^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || '').trim())
      ? String(dateStr).trim()
      : '';
    let changed = false;

    const manifestKeys = [
      getScopedGarminKey(SENT_MANIFESTS_KEY, uid),
      `celik_kodu_garmin_sent_manifests_v1__${uid}`
    ];

    manifestKeys.forEach(mKey => {
      try {
        const raw = localStorage.getItem(mKey);
        if (!raw) return;
        const manifests = JSON.parse(raw);
        if (!manifests || typeof manifests !== 'object' || Array.isArray(manifests)) return;

        let localChanged = false;
        const removedKeys = new Set();
        if (cleanDate) {
          if (cardioExId) {
            const cKey = `cardio_date_${cleanDate}_${cardioExId}`;
            if (cKey in manifests) {
              removedKeys.add(cKey);
              delete manifests[cKey];
              localChanged = true;
            }
            if (cardioExId === 'cond_walking') {
              const wKey = `walk_date_${cleanDate}`;
              if (wKey in manifests) {
                removedKeys.add(wKey);
                delete manifests[wKey];
                localChanged = true;
              }
            }
          } else {
            const exactDateKey = `date_${cleanDate}`;
            const walkKey = `walk_date_${cleanDate}`;
            const cardioPrefix = `cardio_date_${cleanDate}_`;
            Object.keys(manifests).forEach(k => {
              if (k === exactDateKey || k === walkKey || k.startsWith(cardioPrefix)) {
                removedKeys.add(k);
                delete manifests[k];
                localChanged = true;
              }
            });
          }
        }

        if (manifests.__lastSent && typeof manifests.__lastSent === 'object') {
          const lastActId = String(manifests.__lastSent.activityId || '');
          const shouldClearLast =
            removedKeys.has(lastActId) ||
            (cleanDate && cardioExId && (lastActId === `cardio_date_${cleanDate}_${cardioExId}` || (cardioExId === 'cond_walking' && lastActId === `walk_date_${cleanDate}`))) ||
            (cleanDate && !cardioExId && (lastActId === `date_${cleanDate}` || lastActId === `walk_date_${cleanDate}` || lastActId.startsWith(`cardio_date_${cleanDate}_`)));
          if (shouldClearLast) {
            delete manifests.__lastSent;
            localChanged = true;
          }
        }

        if (localChanged) {
          localStorage.setItem(mKey, JSON.stringify(manifests));
          changed = true;
        }
      } catch {}
    });

    try {
      const sigKey = getScopedGarminKey(LAST_PUSHED_SIG_KEY, uid);
      if (localStorage.getItem(sigKey) !== null) {
        localStorage.removeItem(sigKey);
        changed = true;
      }
      inFlightPushSig = '';
    } catch {}

    if (cleanDate) {
      try {
        const outboxKey = getScopedGarminKey(OUTBOX_PLANS_KEY, uid);
        const rawOutbox = localStorage.getItem(outboxKey);
        if (rawOutbox) {
          const outbox = JSON.parse(rawOutbox);
          if (Array.isArray(outbox) && outbox.length > 0) {
            const subSport = cardioExId ? mapCardioIdToSubSport(cardioExId) : '';
            const nextOutbox = outbox.map(entry => {
              if (!entry || typeof entry !== 'object') return entry;
              const nextEntry = { ...entry };
              if (nextEntry.planPayload && Array.isArray(nextEntry.planPayload.planTrainings)) {
                nextEntry.planPayload = {
                  ...nextEntry.planPayload,
                  planTrainings: nextEntry.planPayload.planTrainings.filter(pt => {
                    if (!pt || pt.calendarDate !== cleanDate) return true;
                    if (!cardioExId) return false;
                    const sw = pt.structuredWorkout || {};
                    const noteMatch = String(sw.notes || '').includes(`[id:${cardioExId}]`);
                    const subMatch = subSport && String(sw.subSportType || '').toLowerCase() === subSport;
                    return !(noteMatch || subMatch);
                  })
                };
              }
              if (Array.isArray(nextEntry.intervalsEvents)) {
                nextEntry.intervalsEvents = nextEntry.intervalsEvents.filter(ev => {
                  if (!ev || !String(ev.start_date_local || '').startsWith(cleanDate)) return true;
                  if (!cardioExId) return false;
                  const evType = String(ev.type || '').toLowerCase();
                  if (subSport === 'walking' && evType === 'walk') return false;
                  if (subSport === 'treadmill' && evType === 'run') return false;
                  if (subSport === 'indoor_rowing' && evType === 'rowing') return false;
                  return true;
                });
              }
              const hasTrainings = Boolean(nextEntry.planPayload && Array.isArray(nextEntry.planPayload.planTrainings) && nextEntry.planPayload.planTrainings.length > 0);
              const hasIntervals = Boolean(Array.isArray(nextEntry.intervalsEvents) && nextEntry.intervalsEvents.length > 0);
              return (hasTrainings || hasIntervals) ? nextEntry : null;
            }).filter(Boolean);
            if (JSON.stringify(nextOutbox) !== rawOutbox) {
              if (nextOutbox.length > 0) localStorage.setItem(outboxKey, JSON.stringify(nextOutbox));
              else localStorage.removeItem(outboxKey);
              changed = true;
            }
          }
        }
      } catch {}

      if (isGarminEnabledForCurrentUser(uid) && hasGarminCredentialsConfigured(uid)) {
        const subSports = cardioExId ? [mapCardioIdToSubSport(cardioExId)] : [];
        deleteDatesFromGarminSilent([cleanDate], false, subSports);
      }
    }

    if (changed && typeof window !== 'undefined' && typeof window.scheduleUserStateCloudSync === 'function') {
      try { window.scheduleUserStateCloudSync(uid); } catch {}
    }
    return true;
  }
  if (typeof window !== 'undefined') {
    window.purgeDeletedScheduleFromWatch = purgeDeletedScheduleFromWatch;
  }

  // ─── KANONİK TAKVİM ÇÖZÜMLEME (TEK DOĞRULUK KAYNAĞI / SIFIR MÜKERRERLİK) ───
  function resolveUnifiedScheduleForNextDays(daysAhead = 7) {
    const uid = getActiveUidSafe();
    const now = new Date();
    const todayStr = formatLocalIsoDate(now);

    let dateSched = {};
    let weekSched = {};
    let nextWeekSched = {};
    try { dateSched = JSON.parse(localStorage.getItem(`celik_kodu_date_schedule_${uid}`) || '{}') || {}; } catch {}
    try { weekSched = JSON.parse(localStorage.getItem(`celik_kodu_weekly_schedule_${uid}`) || '{}') || {}; } catch {}
    try { nextWeekSched = JSON.parse(localStorage.getItem(`celik_kodu_next_weekly_schedule_${uid}`) || '{}') || {}; } catch {}

    const multiDays = [];
    const intervalsEvents = [];
    const cancelledDates = [];

    const currentDayIso = now.getDay() === 0 ? 7 : now.getDay();

    for (let offset = 0; offset < daysAhead; offset++) {
      const dObj = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, 12, 0, 0);
      const dStr = formatLocalIsoDate(dObj);
      const dayKey = String(dObj.getDay());
      const dNum = dObj.getDay() === 0 ? 7 : dObj.getDay();

      const isNextWeek = (currentDayIso + offset) > 7;
      const targetWeeklyTable = isNextWeek ? nextWeekSched : weekSched;

      const ovEntry = dateSched[dStr] || null;
      const rawWkEntry = targetWeeklyTable[dayKey] || null;
      let wkEntry = rawWkEntry;
      if (wkEntry && !wkEntry.rest && typeof window.resolvePlanAssignedDateYMD === 'function') {
        const assignedDate = window.resolvePlanAssignedDateYMD(wkEntry, Number(dayKey));
        if (assignedDate && assignedDate !== dStr) {
          wkEntry = null;
        }
      }

      const ovEx = ovEntry ? extractExercisesFromPlanEntry(ovEntry) : [];
      const wkEx = wkEntry ? extractExercisesFromPlanEntry(wkEntry) : [];
      const ovCardio = (ovEntry && Array.isArray(ovEntry.extraCardioSessions)) ? ovEntry.extraCardioSessions : [];
      const wkCardio = (wkEntry && Array.isArray(wkEntry.extraCardioSessions)) ? wkEntry.extraCardioSessions : [];

      let chosenTitle = '';
      let chosenEx = [];
      let chosenCardio = [];

      // 1. Öncelik: Belirli tarihe özel atanmış gün (date_schedule override)
      if (ovEntry) {
        if (ovEntry.rest === true || (ovEx.length === 0 && ovCardio.length === 0)) {
          cancelledDates.push(dStr);
        } else {
          chosenEx = ovEx;
          chosenCardio = ovCardio;
          const rawTitle = ovEntry.title || (ovEntry.customWorkout && ovEntry.customWorkout.title) || 'Çelik Kodu';
          chosenTitle = formatWorkoutTitleWithDate(rawTitle, dStr);
        }
      } else if (wkEntry) {
        // 2. Öncelik: Haftalık genel şablon
        if (wkEntry.rest === true || (wkEx.length === 0 && wkCardio.length === 0)) {
          // Dinlenme günü
        } else {
          chosenEx = wkEx;
          chosenCardio = wkCardio;
          const rawTitle = wkEntry.title || (wkEntry.customWorkout && wkEntry.customWorkout.title) || `Çelik Kodu Gün ${dNum}`;
          chosenTitle = formatWorkoutTitleWithDate(rawTitle, dStr);
        }
      }

      if (chosenEx.length > 0 || chosenCardio.length > 0) {
        if (chosenEx.length > 0) {
          saveSentWorkoutManifest(chosenTitle, chosenEx, 'date_' + dStr);
        }
        const ev = buildIntervalsWorkoutEvent(dStr, chosenTitle, chosenEx, chosenCardio);
        if (ev) intervalsEvents.push(ev);
        multiDays.push({
          dayNumber: multiDays.length + 1,
          calendarDate: dStr,
          dateKey: 'date_' + dStr,
          title: chosenTitle || formatWorkoutTitleWithDate('Çelik Kodu', dStr),
          exercises: chosenEx,
          extraCardioSessions: chosenCardio,
          onlyCardioChanged: false
        });
      }
    }

    return { multiDays, intervalsEvents, cancelledDates };
  }
  window.resolveUnifiedScheduleForNextDays = resolveUnifiedScheduleForNextDays;

  let unifiedCalendarSyncTimer = null;

  async function syncCanonicalCalendarToGarmin(triggerSource = 'storage_hook') {
    if (!isGarminEnabledForCurrentUser() || !hasGarminCredentialsConfigured()) return;
    try {
      const { multiDays, intervalsEvents, cancelledDates } = resolveUnifiedScheduleForNextDays(7);

      if (cancelledDates.length > 0) {
        deleteDatesFromGarminSilent(cancelledDates, false);
      }

      if (!multiDays.length) return;

      const sigKey = getScopedGarminKey(LAST_PUSHED_SIG_KEY);
      const computedSig = 'v2_unified_' + multiDays.map(d => `${d.calendarDate}|${d.title}|` + (d.exercises || []).map(e => `${e.id || e.name}:${e.sets}:${parseSingleRepCount(e.reps, 10)}:${e.weight || 0}`).join(',')).join('__');

      if (localStorage.getItem(sigKey) === computedSig) {
        return;
      }

      const planTitle = multiDays.length === 1 ? multiDays[0].title : 'Çelik Kodu — Haftalık Antrenman Takvimi';
      const payload = buildTredictPlanPayload(planTitle, [], multiDays);
      await pushPayloadToGarminSilent(payload, intervalsEvents, computedSig);
    } catch {}
  }
  window.syncCanonicalCalendarToGarmin = syncCanonicalCalendarToGarmin;

  function installCalendarAutoSyncHook() {
    if (window.__garminCalendarStorageHooked) return;
    window.__garminCalendarStorageHooked = true;
    const origSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      origSetItem.call(this, key, value);
      if (key === 'celik_kodu_active_user_id' || key === 'celik_kodu_session') {
        setTimeout(() => refreshGarminPanelsForUserState(), 0);
      }
    };
  }

  // Geriye dönük uyumluluk için manuel tetikleyici (yalnızca Garmin açıksa çalışır)
  window.sendWorkoutToGarminWatch = async function () {
    return;
  };

  window.sendScheduledWorkoutToGarminWatch = async function (dateStr, btnEl) {
    if (!isGarminEnabledForCurrentUser() || !hasGarminCredentialsConfigured()) return;
    const calendarDate = /^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || ''))
      ? String(dateStr)
      : formatLocalIsoDate(new Date());
    let matched = null;
    try {
      const resolved = resolveUnifiedScheduleForNextDays(21);
      const items = Array.isArray(resolved && resolved.multiDays) ? resolved.multiDays : [];
      matched = items.find(item => item.calendarDate === calendarDate) || null;
    } catch {}
    const hasExercises = Boolean(matched && Array.isArray(matched.exercises) && matched.exercises.length > 0);
    const hasExtraCardio = Boolean(matched && Array.isArray(matched.extraCardioSessions) && matched.extraCardioSessions.length > 0);
    if (!matched || (!hasExercises && !hasExtraCardio)) {
      const msg = 'Bu gün için saate gönderilecek antrenman bulunamadı.';
      if (typeof showToast === 'function') showToast(msg);
      return;
    }

    const actionSpan = btnEl ? btnEl.querySelector('.wk-garmin-send-action') : null;
    const prevActionText = actionSpan ? actionSpan.textContent : '';
    if (btnEl) {
      btnEl.disabled = true;
      if (actionSpan) actionSpan.textContent = 'Gönderiliyor...';
    }
    try {
      const title = String(matched.title || (hasExtraCardio && !hasExercises ? 'Yürüyüş Programı' : 'Çelik Kodu Güç Seansı'));
      const payload = buildTredictPlanPayload(title, matched.exercises || [], [matched], calendarDate);
      const event = buildIntervalsWorkoutEvent(calendarDate, formatWorkoutTitleWithDate(title, calendarDate), matched.exercises || [], matched.extraCardioSessions || []);
      await pushPayloadToGarminSilent(payload, event ? [event] : [], '', { forceManual: true });
    } finally {
      if (btnEl) {
        btnEl.disabled = false;
        if (actionSpan) actionSpan.textContent = prevActionText || 'Saate Gönder';
      }
    }
  };

  window.syncGarminActivitiesFromTredict = async function () {
    if (!isGarminEnabledForCurrentUser()) return;
    const savedY = window.scrollY;
    let syncedLive = false;
    try {
      const res = await fetchGarminBridge('/api/tredict/activities?days=14');
      const data = await res.json();
      if (data && data.ok && Array.isArray(data.activities) && data.activities.length > 0) {
        mergeFetchedWatchActivities(data.activities);
        syncedLive = true;
        const uid = getActiveUidSafe();
        if (uid) _silentSyncLastAt['activities:' + uid] = Date.now();
      }
    } catch (err) {
      notifyGarminDeliveryIssue(err, true);
    }

    await syncGarminWellnessStepsSilent();

    pruneStaleGarminStorage();
    handoffCompletedActivitiesToTabChiefs();
    renderHistoryGarminSyncPanel();
    renderAnalyticsGarminCoachPanel();
    renderProfileGarminBridgeCard();
    if (typeof window.refreshTopFitnessCardioScoreBars === 'function') {
      window.refreshTopFitnessCardioScoreBars();
    }
    window.scrollTo({ top: savedY, behavior: 'instant' });

    if (typeof showToast === 'function') {
      showToast(syncedLive
        ? 'Saatten sağlık verileri çekildi ve hareket adları güncellendi.'
        : 'Hareket kimlikleri ve saat sağlık verileri yüklendi.');
    }
  };

  window.resolveGarminUndefinedGroup = async function (activityId, groupId, exerciseId) {
    if (!activityId || !groupId || !exerciseId) return;
    const uid = getActiveUidSafe();
    if (!uid || !isGarminEnabledForCurrentUser(uid)) return;
    const savedY = typeof window !== 'undefined' ? window.scrollY : 0;
    const resolved = getResolvedSetsMap(uid);
    if (!resolved[activityId]) resolved[activityId] = {};
    resolved[activityId][groupId] = exerciseId;
    saveResolvedSetsMap(resolved, uid);

    const exObj = typeof EXERCISES_DB !== 'undefined' ? EXERCISES_DB.find(x => x.id === exerciseId) : null;
    const activities = getStoredActivities();
    const act = activities.find(a => a.id === activityId);

    handoffCompletedActivitiesToTabChiefs();

    if (act && exObj) {
      const groups = analyzeActivityGroups(act);
      const grp = groups.find(g => g.groupId === groupId);
      if (grp) {
        try {
          await fetchGarminBridge('/api/tredict/activity-update', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              id: activityId,
              title: act.title,
              notes: `Çelik Kodu Orijinal Hareket: ${exObj.name} (${grp.sets.length} Set @ ${grp.weight || 0} kg | Nabız: ${grp.healthTelemetry.avgHeartrate} bpm)`
            })
          });
        } catch {}
      }
    }

    renderHistoryGarminSyncPanel();
    renderAnalyticsGarminCoachPanel();
    if (typeof renderHistory === 'function') renderHistory();
    if (typeof window !== 'undefined' && window.scrollTo) {
      window.scrollTo({ top: savedY, behavior: 'instant' });
    }

    if (typeof showToast === 'function' && exObj) {
      showToast(`Hareket ("${exObj.name}") olarak eşlendi, set ve ağırlıklar bağlandı.`);
    }
  };

  window.updateGarminGroupWeightAndReps = function (activityId, groupId, newWeight, newReps) {
    if (!activityId || !groupId) return;
    const uid = getActiveUidSafe();
    if (!uid) return;
    const key = getScopedGarminKey(TELEMETRY_STORAGE_KEY, uid);
    const savedY = typeof window !== 'undefined' ? window.scrollY : 0;
    try {
      const activities = JSON.parse(localStorage.getItem(key) || '[]');
      const act = activities.find(a => a && a.id === activityId);
      if (!act) return;

      const groups = analyzeActivityGroups(act);
      const grp = groups.find(g => g.groupId === groupId);
      if (!grp || !Array.isArray(grp.sets)) return;

      if (!Array.isArray(act.rounds) || act.rounds.length === 0) {
        act.rounds = grp.sets.map(s => ({ ...s, setType: 'active' }));
      }

      const wVal = (newWeight !== null && newWeight !== undefined && newWeight !== '')
        ? Math.max(0, parseFloat(newWeight) || 0)
        : null;
      const rVal = (newReps !== null && newReps !== undefined && newReps !== '')
        ? Math.max(1, parseInt(newReps, 10) || 1)
        : null;

      grp.sets.forEach(s => {
        const rIdx = s.roundIndex;
        if (rIdx !== undefined && act.rounds[rIdx]) {
          if (wVal !== null) act.rounds[rIdx].weight = wVal;
          if (rVal !== null) act.rounds[rIdx].repetitions = rVal;
        }
      });

      localStorage.setItem(key, JSON.stringify(activities));
      handoffCompletedActivitiesToTabChiefs();
      renderHistoryGarminSyncPanel();
      renderAnalyticsGarminCoachPanel();
      if (typeof renderHistory === 'function') renderHistory();
      if (typeof renderAnalytics === 'function') renderAnalytics();
      if (typeof window !== 'undefined' && window.scrollTo) {
        window.scrollTo({ top: savedY, behavior: 'instant' });
      }
      if (typeof showToast === 'function') {
        showToast('Ağırlık ve tekrar güncellendi.');
      }
    } catch (e) {
      console.error(e);
    }
  };

  window.updateGarminSingleSet = function (activityId, roundIndex, newWeight, newReps) {
    if (!activityId || roundIndex === undefined) return;
    const uid = getActiveUidSafe();
    if (!uid) return;
    const key = getScopedGarminKey(TELEMETRY_STORAGE_KEY, uid);
    const savedY = typeof window !== 'undefined' ? window.scrollY : 0;
    try {
      const activities = JSON.parse(localStorage.getItem(key) || '[]');
      const act = activities.find(a => a && a.id === activityId);
      if (!act) return;

      if (!Array.isArray(act.rounds)) act.rounds = [];
      const r = act.rounds[roundIndex];
      if (r) {
        if (newWeight !== null && newWeight !== undefined && newWeight !== '') {
          r.weight = Math.max(0, parseFloat(newWeight) || 0);
        }
        if (newReps !== null && newReps !== undefined && newReps !== '') {
          r.repetitions = Math.max(1, parseInt(newReps, 10) || 1);
        }
      }
      localStorage.setItem(key, JSON.stringify(activities));
      handoffCompletedActivitiesToTabChiefs();
      renderHistoryGarminSyncPanel();
      renderAnalyticsGarminCoachPanel();
      if (typeof renderHistory === 'function') renderHistory();
      if (typeof renderAnalytics === 'function') renderAnalytics();
      if (typeof window !== 'undefined' && window.scrollTo) {
        window.scrollTo({ top: savedY, behavior: 'instant' });
      }
    } catch (e) {
      console.error(e);
    }
  };

  // ─── AYRI EKRANDA / MODALDA TEKİL HAREKET DÜZENLEME ───
  window.openGarminExerciseEditModal = function (activityId, groupId) {
    if (!activityId || !groupId) return;
    const act = getStoredActivities().find(a => String(a.id) === String(activityId));
    if (!act) return;
    const groups = analyzeActivityGroups(act);
    const g = groups.find(x => String(x.groupId) === String(groupId));
    if (!g) return;

    let modal = document.getElementById('garminExerciseEditModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'garminExerciseEditModal';
      document.body.appendChild(modal);
    }

    const originalLabel = g.originalName || (g.matchedEx ? g.matchedEx.name : (g.rawCategory || 'Orijinal Hareket'));
    const avgReps = Math.round(g.sets.reduce((s, x) => s + x.repetitions, 0) / g.sets.length);
    const encAct = encodeURIComponent(act.id);
    const encGrp = encodeURIComponent(g.groupId);

    const allOptions = (typeof EXERCISES_DB !== 'undefined' ? EXERCISES_DB : []).map(ex => {
      const isSelected = (g.matchedEx && g.matchedEx.id === ex.id) || (g.originalId === ex.id);
      return `<option value="${escHtml(ex.id)}" ${isSelected ? 'selected' : ''}>${escHtml(ex.name)}</option>`;
    }).join('');

    const modalSetRows = g.sets.map((s, sIdx) => {
      const curW = Number(s.weight ?? g.weight ?? 0);
      const curR = Number(s.repetitions || avgReps || 10);
      const rIdx = s.roundIndex !== undefined ? s.roundIndex : sIdx;
      return `
        <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 12px;background:#121024;border:1px solid rgba(167, 139, 250, 0.25);border-radius:8px;">
          <span style="font-weight:700;font-size:13px;color:#FFFFFF;">Set ${sIdx + 1}</span>
          <div style="display:flex;align-items:center;gap:6px;">
            <input type="number" step="0.5" min="0" value="${curW}" onchange="window.updateGarminSingleSet(decodeURIComponent('${encAct}'), ${rIdx}, this.value, null)" style="width:55px;padding:5px;border:1px solid rgba(167, 139, 250, 0.35);border-radius:6px;font-size:13px;font-weight:700;text-align:center;color:#FFFFFF;background:#181530;" title="Kilo (kg)" /> <span style="font-size:12px;color:#E2E8F0;">kg</span>
            <span style="color:#E2E8F0;font-weight:700;">×</span>
            <input type="number" step="1" min="1" value="${curR}" onchange="window.updateGarminSingleSet(decodeURIComponent('${encAct}'), ${rIdx}, null, this.value)" style="width:48px;padding:5px;border:1px solid rgba(167, 139, 250, 0.35);border-radius:6px;font-size:13px;font-weight:700;text-align:center;color:#FFFFFF;background:#181530;" title="Tekrar" /> <span style="font-size:12px;color:#E2E8F0;">tkr</span>
          </div>
        </div>
      `;
    }).join('');

    modal.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(6,5,12,0.8);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;backdrop-filter:blur(8px);';
    modal.innerHTML = `
      <div style="background:#181530;border:1.5px solid rgba(167, 139, 250, 0.28);border-radius:16px;max-width:440px;width:100%;max-height:88vh;display:flex;flex-direction:column;box-shadow:0 20px 25px -5px rgba(0,0,0,0.6);color:#FFFFFF;overflow:hidden;">
        <div style="display:flex;align-items:center;justify-content:space-between;padding:14px 18px;border-bottom:1px solid rgba(167, 139, 250, 0.22);background:#121024;">
          <div>
            <div style="font-size:11px;font-weight:800;color:#7DD3FC;text-transform:uppercase;letter-spacing:0.5px;">Hareketi Düzenle</div>
            <div style="font-size:15px;font-weight:800;color:#FFFFFF;margin-top:2px;">${escHtml(originalLabel)}</div>
          </div>
          <button type="button" onclick="window.closeGarminExerciseEditModal()" style="background:#2C2550;border:1px solid rgba(167, 139, 250, 0.35);border-radius:50%;width:32px;height:32px;font-size:14px;font-weight:700;color:#F3E8FF;cursor:pointer;display:flex;align-items:center;justify-content:center;">✕</button>
        </div>

        <div style="padding:16px 18px;overflow-y:auto;flex:1;">
          <!-- 1. Hareketi Eşle / Değiştir -->
          <div style="margin-bottom:16px;">
            <label style="display:block;font-size:12px;font-weight:700;color:#E2E8F0;margin-bottom:6px;">⇄ Kütüphanedeki Hareketi Seç / Eşle:</label>
            <select onchange="window.resolveGarminUndefinedGroup(decodeURIComponent('${encAct}'), decodeURIComponent('${encGrp}'), this.value); window.openGarminExerciseEditModal(decodeURIComponent('${encAct}'), decodeURIComponent('${encGrp}'));" style="width:100%;padding:9px 12px;border:1px solid rgba(167, 139, 250, 0.35);border-radius:8px;font-size:13px;color:#FFFFFF;background:#121024;font-weight:600;cursor:pointer;">
              <option value="">(Mevcut Eşleşme): ${escHtml(originalLabel)}</option>
              ${allOptions}
            </select>
          </div>

          <!-- 2. Tüm Setleri Hızlı Ayarla -->
          <div style="background:#121024;border:1px solid rgba(167, 139, 250, 0.25);border-radius:10px;padding:12px;margin-bottom:16px;">
            <div style="font-size:12px;font-weight:700;color:#FFFFFF;margin-bottom:8px;">Tüm Setleri Tek Seferde Güncelle:</div>
            <div style="display:flex;align-items:center;gap:6px;">
              <input type="number" step="0.5" min="0" id="modalBulkWeight" value="${g.weight || 0}" style="width:65px;padding:7px;border:1px solid rgba(167, 139, 250, 0.35);border-radius:6px;font-size:13px;font-weight:700;text-align:center;color:#FFFFFF;background:#181530;" /> <span style="font-size:12px;color:#E2E8F0;">kg</span>
              <span style="color:#E2E8F0;font-weight:700;">×</span>
              <input type="number" step="1" min="1" id="modalBulkReps" value="${avgReps}" style="width:55px;padding:7px;border:1px solid rgba(167, 139, 250, 0.35);border-radius:6px;font-size:13px;font-weight:700;text-align:center;color:#FFFFFF;background:#181530;" /> <span style="font-size:12px;color:#E2E8F0;">tkr</span>
              <button type="button" onclick="window.updateGarminGroupWeightAndReps(decodeURIComponent('${encAct}'), decodeURIComponent('${encGrp}'), document.getElementById('modalBulkWeight').value, document.getElementById('modalBulkReps').value); window.openGarminExerciseEditModal(decodeURIComponent('${encAct}'), decodeURIComponent('${encGrp}'));" style="background:#6D28D9;color:#FFFFFF;border:none;border-radius:6px;padding:8px 14px;font-size:12px;font-weight:700;cursor:pointer;flex:1;">Uygula</button>
            </div>
          </div>

          <!-- 3. Tekil Setler -->
          <div>
            <div style="font-size:12px;font-weight:700;color:#E2E8F0;margin-bottom:8px;">Tekil Set Ağırlık ve Tekrarları:</div>
            <div style="display:flex;flex-direction:column;gap:6px;">
              ${modalSetRows}
            </div>
          </div>
        </div>

        <div style="padding:12px 18px;border-top:1px solid rgba(167, 139, 250, 0.22);background:#121024;">
          <button type="button" onclick="window.closeGarminExerciseEditModal()" style="width:100%;background:#15803D;color:#FFFFFF;border:1px solid #22C55E;border-radius:8px;padding:10px;font-size:13px;font-weight:800;cursor:pointer;">
            ✓ Tamamla ve Kapat
          </button>
        </div>
      </div>
    `;
  };

  window.closeGarminExerciseEditModal = function () {
    const modal = document.getElementById('garminExerciseEditModal');
    if (modal) modal.remove();
    renderHistoryGarminSyncPanel();
  };

  window.approveGarminStrengthActivity = function (activityId) {
    if (!activityId) return;
    const uid = getActiveUidSafe();
    if (!uid || !isGarminEnabledForCurrentUser(uid)) return;
    markGarminActivityApproved(activityId, uid);
    handoffCompletedActivitiesToTabChiefs();
    renderHistoryGarminSyncPanel();
    renderAnalyticsGarminCoachPanel();
    if (typeof renderHistory === 'function') renderHistory();
    if (typeof renderAnalytics === 'function') renderAnalytics();
    if (typeof showToast === 'function') {
      showToast('Seans onaylandı ve bağımsız antrenman olarak geçmişe eklendi.');
    }
  };

  window.dismissGarminStrengthActivity = function (activityId) {
    if (!activityId) return;
    const uid = getActiveUidSafe();
    if (!uid || !isGarminEnabledForCurrentUser(uid)) return;
    const activities = getStoredActivities();
    const targetAct = activities.find(a => a && String(a.id) === String(activityId));
    const isCardioAct = Boolean(targetAct && isStandaloneCardioActivity(targetAct));

    if (!isCardioAct && typeof confirm === 'function' && !confirm('Bu saat antrenmanını silmek istediğinize emin misiniz?')) return;
    markGarminActivityDismissed(activityId, uid);

    if (!isCardioAct) {
      try {
        const tKey = getScopedGarminKey(TELEMETRY_STORAGE_KEY, uid);
        const nextActs = activities.filter(a => a && String(a.id) !== String(activityId));
        if (nextActs.length !== activities.length) {
          localStorage.setItem(tKey, JSON.stringify(nextActs));
        }
      } catch {}

      // Yalnızca saatten üretilmiş (garmin_*) kaydı geçmişten temizle; telefondaki gerçek kullanıcı kaydına dokunma
      const historyKey = `celik_kodu_history_${uid}`;
      try {
        const raw = localStorage.getItem(historyKey) || '[]';
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const filtered = parsed.filter(l => !(
            l &&
            (l.id === `garmin_${activityId}` || (String(l.id || '').startsWith('garmin_') && l.garminActivityId === activityId))
          ));
          if (filtered.length !== parsed.length) {
            localStorage.setItem(historyKey, JSON.stringify(filtered));
            if (typeof window.syncWorkoutLogsToCloud === 'function' && window._initialWorkoutLogsCloudSyncDone === true) {
              try { window.syncWorkoutLogsToCloud(filtered, uid); } catch {}
            }
          }
        }
      } catch {}
    }

    handoffCompletedActivitiesToTabChiefs();
    renderHistoryGarminSyncPanel();
    renderAnalyticsGarminCoachPanel();
    if (typeof renderHistory === 'function') renderHistory();
    if (typeof renderAnalytics === 'function') renderAnalytics();
    if (typeof showToast === 'function') {
      showToast(isCardioAct
        ? 'Kardiyo bildirimi kapatıldı (geçmiş kaydınız korundu).'
        : 'Saat antrenmanı silindi.');
    }
  };

  window.injectMockGarminStrengthActivity = function () {
    const uid = getActiveUidSafe() || 'usr_admin';
    try {
      localStorage.setItem(GARMIN_ENABLED_PREFIX + uid, 'true');
      const nowIso = new Date().toISOString();
      const mockAct = {
        id: 'mock_watch_' + Date.now(),
        date: nowIso,
        title: 'Garmin Kuvvet Seansı',
        sportType: 'training',
        subSportType: 'strength_training',
        summary: {
          duration: 2700,
          durationTotal: 2750,
          exerciseSetCount: 3,
          calories: 245,
          heartrate: 136,
          heartrateMax: 164
        },
        rounds: [
          { setType: 'active', exerciseCategory: 'chest', exerciseName: 'dumbbell_chest_press', repetitions: 8, weight: 24, duration: 40, heartrate: 134, heartrateMax: 154 },
          { setType: 'rest', duration: 60, heartrateRecovery: 24 },
          { setType: 'active', exerciseCategory: 'chest', exerciseName: 'dumbbell_chest_press', repetitions: 8, weight: 24, duration: 42, heartrate: 138, heartrateMax: 160 },
          { setType: 'rest', duration: 60, heartrateRecovery: 28 },
          { setType: 'active', exerciseCategory: 'chest', exerciseName: 'dumbbell_chest_press', repetitions: 8, weight: 24, duration: 45, heartrate: 142, heartrateMax: 164 }
        ]
      };
      const key = getScopedGarminKey(TELEMETRY_STORAGE_KEY, uid);
      const prev = JSON.parse(localStorage.getItem(key) || '[]');
      const filtered = prev.filter(a => a && !String(a.id || '').startsWith('mock_watch_') && !String(a.id || '').startsWith('mock_fr' + '945_'));
      filtered.unshift(mockAct);
      localStorage.setItem(key, JSON.stringify(filtered));
      renderHistoryGarminSyncPanel();
      if (typeof renderHistory === 'function') renderHistory();
      if (typeof showToast === 'function') {
        showToast('Test seansı (24 kg Dambıl Press) saate eklendi.');
      }
      return mockAct;
    } catch (e) {
      console.error(e);
      return null;
    }
  };

  // ─── 4. SEKME (HISTORY-GUARD): YALNIZCA GARMIN AÇIK KULLANICIDA GÖSTERİLİR ───
  function isActivityAlreadyInHistory(act, uidOverride) {
    if (!act || !act.id) return false;
    const uid = uidOverride || getActiveUidSafe();
    if (!uid) return false;
    try {
      const logs = JSON.parse(localStorage.getItem(`celik_kodu_history_${uid}`) || '[]');
      if (!Array.isArray(logs)) return false;
      const aid = String(act.id);
      if (logs.some(l => l && (String(l.garminActivityId || '') === aid || String(l.id || '') === 'garmin_' + aid))) {
        return true;
      }
      if (!isStandaloneCardioActivity(act) && findMatchingAppLogForWatchActivity(act, logs)) {
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  function renderHistoryGarminSyncPanel() {
    const existing = document.getElementById('garminHistorySyncContainer');
    const isLocal = typeof window !== 'undefined' && window.location && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
    if (!isGarminEnabledForCurrentUser() && !isLocal) {
      if (existing) existing.remove();
      return;
    }

    const historyTab = document.getElementById('historyTab');
    if (!historyTab) return;

    let container = existing;
    if (!container) {
      container = document.createElement('div');
      container.id = 'garminHistorySyncContainer';
      container.style.marginBottom = '12px';
      const firstChild = historyTab.firstElementChild;
      if (firstChild && firstChild.nextSibling) {
        historyTab.insertBefore(container, firstChild.nextSibling);
      } else {
        historyTab.prepend(container);
      }
    }

    const activities = getStoredActivities();
    const metrics = computePhysiologicalMetrics();
    const editedTitleMap = buildEditedWatchTitleIndex(null, getActiveUidSafe());

    const pendingActivities = activities.filter(act => {
      if (!act || !act.id) return false;
      if (isGarminActivityDismissed(act.id)) return false;
      const isCardio = isStandaloneCardioActivity(act);
      if (isCardio) return false;
      if (isGarminActivityApproved(act.id)) return false;
      // T25 + T40: Geçmişte kaydı olan veya aynı saat diliminde uygulamada tamamlanmış seans onaya düşmez
      if (isActivityAlreadyInHistory(act)) return false;
      // T40: 7 günden eski saat aktiviteleri onay kapsülüne düşmez
      if (isWatchActivityStaleForApproval(act, activities, 7)) return false;
      // T25: Bulut kopyasında set verisi yoktur; onaylanacak hareket yoksa kapsül gösterilmez
      if (!Array.isArray(act.rounds) || act.rounds.length === 0) return false;
      let groupCount = 0;
      try { groupCount = analyzeActivityGroups(act).length; } catch {}
      return groupCount > 0;
    });

    if (pendingActivities.length === 0) {
      container.innerHTML = '';
      container.style.display = 'none';
      return;
    }

    container.style.display = 'block';
    const trashSvg = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6"></path><path d="M14 11v6"></path><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path></svg>';
    const cleanText = (v) => (typeof window !== 'undefined' && typeof window.cleanHistorySessionTitle === 'function')
      ? window.cleanHistorySessionTitle(v)
      : String(v || '').replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '').replace(/\s+/g, ' ').trim();

    const cardsHtml = pendingActivities.map(act => {
      const manifest = findManifestForActivity(act);
      const editedEntry = editedTitleMap.get(String(act.id || ''));
      const rawDisplayTitle = (editedEntry && editedEntry.title)
        ? editedEntry.title
        : ((manifest && manifest.title && (!act.title || act.title === 'Güç' || act.title === 'Garmin Antrenmanı'))
          ? manifest.title
          : act.title);
      const displayTitle = cleanText(rawDisplayTitle) || 'Antrenman Seansı';
      const groups = analyzeActivityGroups(act);
      const dateStr = (typeof window !== 'undefined' && typeof window.formatHistoryDateShortTR === 'function')
        ? window.formatHistoryDateShortTR(act.date)
        : toLocalIsoDateString(act.date);
      const avgHr = act.summary?.heartrate || 120;
      const maxHr = act.summary?.heartrateMax || 148;
      const cal = act.summary?.calories || 0;
      const encAct = encodeURIComponent(act.id);

      const renderGroup = (g) => {
        const originalLabel = cleanText(g.originalName || (g.matchedEx ? g.matchedEx.name : (g.rawCategory || 'Orijinal Hareket')));
        const avgReps = Math.round(g.sets.reduce((s, x) => s + x.repetitions, 0) / g.sets.length);
        const encGrp = encodeURIComponent(g.groupId);

        const weights = g.sets.map(s => Number(s.weight ?? g.weight ?? 0));
        const allSameW = weights.length > 0 && weights.every(w => w === weights[0]);
        const weightSummary = allSameW
          ? (weights[0] > 0 ? `${weights[0]} kg` : 'Vücut Ağırlığı')
          : `${Math.min(...weights)}-${Math.max(...weights)} kg`;
        const summaryText = `${weightSummary} × ~${avgReps} tkr`;

        return `
          <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 0;border-top:1px solid rgba(255, 255, 255, 0.06);gap:8px;">
            <div style="min-width:0;flex:1;">
              <div style="font-size:13px;font-weight:700;color:#FFFFFF;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                ${escHtml(originalLabel)}
              </div>
              <div style="font-size:11.5px;color:#94A3B8;margin-top:2px;">
                ${g.sets.length} Set • ${summaryText}
              </div>
            </div>
            <button type="button" onclick="window.openGarminExerciseEditModal(decodeURIComponent('${encAct}'), decodeURIComponent('${encGrp}'))" title="Bu Hareketi Düzenle" style="background:transparent;border:none;padding:4px 6px;font-size:12px;font-weight:700;color:#C4B5FD;cursor:pointer;flex-shrink:0;">
              Düzenle
            </button>
          </div>
        `;
      };

      const groupBlocks = groups.map(g => renderGroup(g)).join('');
      const totalSets = groups.reduce((n, g) => n + g.sets.length, 0);
      const safeActKey = String(act.id || '').replace(/[^a-zA-Z0-9_]/g, '_');

      return `
        <div style="padding:12px 0;border-top:1px solid rgba(255, 255, 255, 0.06);">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
            <div style="min-width:0;flex:1;">
              <div style="font-size:13.5px;font-weight:800;color:#FFFFFF;line-height:1.3;">${escHtml(displayTitle)}</div>
              <div style="font-size:11.5px;color:#94A3B8;margin-top:3px;">
                ${escHtml(dateStr)} • Ort. ${avgHr} / Zirve ${maxHr} bpm • ${cal} kcal • ${totalSets} Set (${groups.length} Hareket)
              </div>
            </div>
            <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
              <button type="button" onclick="window.approveGarminStrengthActivity(decodeURIComponent('${encAct}'))" style="background:linear-gradient(135deg, #8B5CF6 0%, #6D28D9 100%);background-color:#6D28D9;color:#FFFFFF;border:1px solid rgba(167, 139, 250, 0.4);border-radius:8px;padding:6px 12px;font-size:12px;font-weight:800;cursor:pointer;">
                Onayla
              </button>
              <button type="button" onclick="window.dismissGarminStrengthActivity(decodeURIComponent('${encAct}'))" title="Saat Kaydını Sil" aria-label="Saat Kaydını Sil" style="background:transparent;color:#94A3B8;border:none;padding:6px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;">
                ${trashSvg}
              </button>
            </div>
          </div>

          <!-- Talep Halinde Açılır Detay & Düzenleme Çekmecesi (Varsayılan Kapalı) -->
          <div style="margin-top:8px;">
            <button type="button" onclick="const d = document.getElementById('details_${safeActKey}'); const isHid = d.style.display==='none'; d.style.display = isHid ? 'block' : 'none'; this.textContent = isHid ? 'Gizle' : 'Hareket Detayları (${groups.length})';" style="background:none;border:none;color:#C4B5FD;font-size:12px;font-weight:700;cursor:pointer;padding:0;">
              Hareket Detayları (${groups.length})
            </button>
          </div>

          <div id="details_${safeActKey}" style="display:none;margin-top:6px;">
            ${groupBlocks}
          </div>
        </div>
      `;
    }).join('');

    container.innerHTML = `
      <div style="background:#121024;border:1px solid rgba(255, 255, 255, 0.07);border-radius:14px;padding:12px 14px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div style="display:flex;align-items:baseline;gap:8px;">
            <span style="font-size:13.5px;font-weight:800;color:#FFFFFF;">Saat Senkronizasyonu</span>
            <span style="font-size:11.5px;font-weight:700;color:#94A3B8;">${pendingActivities.length} Bildirim</span>
          </div>
          <button type="button" onclick="window.syncGarminActivitiesFromTredict()" style="background:#181530;border:1px solid rgba(167, 139, 250, 0.28);border-radius:8px;padding:4px 10px;font-size:11.5px;font-weight:700;color:#CBD5E1;cursor:pointer;">
            Eşitle (${metrics.activityCount})
          </button>
        </div>
        <div style="margin-top:10px;">${cardsHtml}</div>
      </div>
    `;
  }

  // ─── 5. SEKME (ANALYTICS-GUARD): YALNIZCA GARMIN AÇIK KULLANICIDA GÖSTERİLİR ───
  function renderAnalyticsGarminCoachPanel() {
    const existing = document.getElementById('garminAnalyticsCoachContainer');
    if (!isGarminEnabledForCurrentUser()) {
      if (existing) existing.remove();
      return;
    }

    const analyticsTab = document.getElementById('analyticsTab');
    if (!analyticsTab) return;

    let container = existing;
    if (!container) {
      container = document.createElement('div');
      container.id = 'garminAnalyticsCoachContainer';
      const firstChild = analyticsTab.firstElementChild;
      if (firstChild && firstChild.nextSibling) {
        analyticsTab.insertBefore(container, firstChild.nextSibling);
      } else {
        analyticsTab.prepend(container);
      }
    }
    container.style.marginTop = '12px';
    container.style.marginBottom = '12px';

    const m = computePhysiologicalMetrics();
    const auditSummary = auditAllLibraryExercises();
    const isExpanded = container.dataset.expanded === 'true';

    container.innerHTML = `
      <div style="background:#181530;border:1px solid rgba(167, 139, 250, 0.18);border-radius:14px;padding:14px;color:#F8FAFC;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;">
          <div style="min-width:0;flex:1;">
            <h3 style="font-size:15px;font-weight:800;color:#FFFFFF;margin:0;">Kardiyak Efor</h3>
            <div class="tabular-nums" style="font-size:12px;color:#94A3B8;font-weight:600;margin-top:4px;line-height:1.4;">Ort. ${m.avgHr} bpm · Toparlanma ${m.avgHrr} bpm/dk · Kürek, Koşu, Yürüyüş</div>
          </div>
          <button type="button" onclick="window.toggleGarminAnalyticsDrawer(this)" style="background:transparent;color:#A78BFA;border:none;padding:2px 0;font-size:12.5px;font-weight:700;cursor:pointer;white-space:nowrap;flex-shrink:0;">
            ${isExpanded ? 'Gizle' : 'Göster'}
          </button>
        </div>
        <div id="garminAnalyticsDrawer" style="display:${isExpanded ? 'block' : 'none'};margin-top:12px;border-top:1px solid rgba(255,255,255,0.08);">
          <div style="padding:9px 2px;border-bottom:1px solid rgba(255,255,255,0.06);">
            <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap;">
              <span style="font-size:12.5px;font-weight:700;color:#F8FAFC;">Kardiyak Yük &amp; Zirve Nabız</span>
              <span class="tabular-nums" style="font-size:12.5px;font-weight:800;color:#FFFFFF;">${m.avgHr} / ${m.peakHr} bpm</span>
            </div>
            <div style="font-size:11.5px;color:#94A3B8;margin-top:3px;">${escHtml(m.loadAdvice)}</div>
          </div>
          <div style="padding:9px 2px;border-bottom:1px solid rgba(255,255,255,0.06);">
            <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap;">
              <span style="font-size:12.5px;font-weight:700;color:#F8FAFC;">Set Arası Toparlanma</span>
              <span class="tabular-nums" style="font-size:12.5px;font-weight:800;color:#4ADE80;">-${m.avgHrr} bpm / dk</span>
            </div>
            <div style="font-size:11.5px;color:#94A3B8;margin-top:3px;">${escHtml(m.restAdvice)}</div>
          </div>
          <div style="padding:9px 2px;border-bottom:1px solid rgba(255,255,255,0.06);">
            <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap;">
              <span style="font-size:12.5px;font-weight:700;color:#F8FAFC;">Kürek, Koşu &amp; Yürüyüş Eforu</span>
              <span class="tabular-nums" style="font-size:12px;font-weight:700;color:#CBD5E1;">38 spm · 136W · 2.3 km</span>
            </div>
            <div style="font-size:11.5px;color:#94A3B8;margin-top:3px;">Kondisyon kategorisinde hipertrofi setini şişirmeden doğrudan kardiyak efor ve nabız zonu olarak analiz edilir.</div>
          </div>
          <div style="padding:9px 2px;">
            <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap;">
              <span style="font-size:12.5px;font-weight:700;color:#F8FAFC;">Kütüphane Eşleşmesi</span>
              <span class="tabular-nums" style="font-size:12px;font-weight:700;color:#CBD5E1;">${auditSummary.exactCount} Tam · ${auditSummary.unmappedNotedCount} Notlu</span>
            </div>
            <div style="font-size:11.5px;color:#94A3B8;margin-top:3px;">Kürek, Yürüyüş ve Koşu resmi saat kategorileriyle tam uyumludur.</div>
          </div>
        </div>
      </div>
    `;
  }

  window.toggleGarminAnalyticsDrawer = function (btn) {
    const container = document.getElementById('garminAnalyticsCoachContainer');
    if (!container) return;
    const row = container.firstElementChild || (btn && btn.closest('div'));
    const anchorTop = row ? row.getBoundingClientRect().top : 0;
    container.dataset.expanded = container.dataset.expanded === 'true' ? 'false' : 'true';
    renderAnalyticsGarminCoachPanel();
    const newRow = container.firstElementChild;
    if (newRow && anchorTop) {
      window.scrollBy({ top: newRow.getBoundingClientRect().top - anchorTop, behavior: 'instant' });
    }
  };

  // Eski ekstra butonları temizle (Program ve Antrenman sekmelerinde hiçbir ekstra buton çıkmaz)
  function cleanupLegacyWatchButtons() {
    ['garminGeneratorActionBanner', 'garminActiveWorkoutBanner'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.remove();
    });
    document.querySelectorAll('.btn-garmin-send-generated, .btn-garmin-send-weekly-day, .btn-garmin-send-today').forEach(el => el.remove());
  }

  // ─── 6. SEKME (PROFILE-GUARD): KULLANICI BAZLI GARMIN AÇ/KAPAT KARTI ───
  function ensureGarminSetupModalEl() {
    let modal = document.getElementById('garminSetupModal');
    if (modal) return modal;
    modal = document.createElement('div');
    modal.id = 'garminSetupModal';
    modal.className = 'modal-overlay';
    modal.style.background = 'rgba(6, 5, 12, 0.8)';
    modal.onclick = function (e) {
      if (e.target === modal) window.closeGarminSetupModal();
    };
    modal.innerHTML = `
      <div class="modal-box" style="background:#181530;color:#FFFFFF;border:1.5px solid rgba(167, 139, 250, 0.28);border-radius:14px;max-width:420px;width:94%;padding:16px;box-shadow:0 20px 45px rgba(0,0,0,0.6);">
        <div class="modal-header" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <span class="modal-title" style="font-size:15px;font-weight:800;color:#FFFFFF;">Saat Bağlantı Ayarları</span>
          <button type="button" class="modal-close" aria-label="Kapat" onclick="window.closeGarminSetupModal()" style="background:#2C2550;color:#F3E8FF;border:1px solid rgba(167, 139, 250, 0.35);border-radius:8px;width:30px;height:30px;font-weight:800;cursor:pointer;">✕</button>
        </div>
        <div style="display:flex;flex-direction:column;gap:10px;">
          <div>
            <label for="garminModalTredictInput" style="display:block;font-size:12px;font-weight:800;color:#FFFFFF;margin-bottom:4px;">Tredict Bağlantı Anahtarı</label>
            <input id="garminModalTredictInput" type="password" autocomplete="off" placeholder="Tredict anahtarını girin" style="width:100%;box-sizing:border-box;background:#121024;color:#FFFFFF;border:1px solid rgba(167, 139, 250, 0.35);border-radius:8px;padding:8px 10px;font-size:13px;">
            <div style="font-size:11px;color:#E2E8F0;margin-top:2px;">Kuvvet antrenmanı takvim aktarımı</div>
          </div>
          <div>
            <label for="garminModalIntervalsInput" style="display:block;font-size:12px;font-weight:800;color:#FFFFFF;margin-bottom:4px;">Intervals.icu Anahtarı (Opsiyonel)</label>
            <input id="garminModalIntervalsInput" type="password" autocomplete="off" placeholder="İsteğe bağlı" style="width:100%;box-sizing:border-box;background:#121024;color:#FFFFFF;border:1px solid rgba(167, 139, 250, 0.35);border-radius:8px;padding:8px 10px;font-size:13px;">
            <div style="font-size:11px;color:#E2E8F0;margin-top:2px;">Günlük adım ve nabız</div>
          </div>
          <div>
            <label for="garminModalGatewayInput" style="display:block;font-size:12px;font-weight:800;color:#FFFFFF;margin-bottom:4px;">Özel Bulut Adresi (Opsiyonel)</label>
            <input id="garminModalGatewayInput" type="url" autocomplete="off" placeholder="https://celik-kodu.vercel.app" style="width:100%;box-sizing:border-box;background:#121024;color:#FFFFFF;border:1px solid rgba(167, 139, 250, 0.35);border-radius:8px;padding:8px 10px;font-size:13px;">
            <div style="font-size:11px;color:#E2E8F0;margin-top:2px;">Varsayılan boş bırakılabilir</div>
          </div>
          <div id="garminSetupStatusMsg" style="display:none;border-radius:8px;padding:8px 10px;font-size:12px;font-weight:700;"></div>
          <div style="display:flex;gap:8px;margin-top:4px;flex-wrap:wrap;">
            <button id="garminSetupSaveBtn" type="button" onclick="window.saveAndTestGarminSetupFromModal()" style="flex:1;min-width:150px;background:#6D28D9;color:#FFFFFF;border:none;border-radius:8px;padding:9px 12px;font-size:13px;font-weight:800;cursor:pointer;">Test Et ve Kaydet</button>
            <button id="garminSetupClearBtn" type="button" onclick="window.disconnectGarminForUser()" style="background:#7F1D1D;color:#FECACA;border:1px solid #EF4444;border-radius:8px;padding:9px 12px;font-size:12px;font-weight:700;cursor:pointer;">Kaldır</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    return modal;
  }

  function setGarminSetupStatus(text, tone = 'info') {
    const el = document.getElementById('garminSetupStatusMsg');
    if (!el) return;
    if (!text) {
      el.style.display = 'none';
      el.textContent = '';
      return;
    }
    const palette = {
      ok: { bg: '#14532D', color: '#BBF7D0', border: '#22C55E' },
      warn: { bg: '#451A03', color: '#FDE68A', border: '#D97706' },
      err: { bg: '#7F1D1D', color: '#FECACA', border: '#EF4444' },
      info: { bg: '#2C2550', color: '#F3E8FF', border: '#8B5CF6' }
    }[tone] || { bg: '#2C2550', color: '#F3E8FF', border: '#8B5CF6' };
    el.style.display = 'block';
    el.style.background = palette.bg;
    el.style.color = palette.color;
    el.style.border = `1px solid ${palette.border}`;
    el.textContent = text;
  }

  window.openGarminSetupModal = function () {
    const uid = getActiveUidSafe();
    if (!uid) return;
    const modal = ensureGarminSetupModalEl();
    const trInput = document.getElementById('garminModalTredictInput');
    const icuInput = document.getElementById('garminModalIntervalsInput');
    const gwInput = document.getElementById('garminModalGatewayInput');
    const clearBtn = document.getElementById('garminSetupClearBtn');
    const hasTr = Boolean(getUserTredictToken(uid));
    const hasIcu = Boolean(getUserIntervalsToken(uid));
    if (trInput) {
      trInput.value = '';
      trInput.placeholder = hasTr ? '•••••••• (Merkez Kasada Kilitli)' : 'Tredict anahtarını girin';
    }
    if (icuInput) {
      icuInput.value = '';
      icuInput.placeholder = hasIcu ? '•••••••• (Merkez Kasada Kilitli)' : 'İsteğe bağlı';
    }
    if (gwInput) gwInput.value = getUserGatewayBase(uid);
    if (clearBtn) clearBtn.style.display = hasGarminCredentialsConfigured(uid) ? 'inline-block' : 'none';
    setGarminSetupStatus('', 'info');
    modal.classList.add('active');
    const box = modal.querySelector('.modal-box');
    if (box) box.scrollTop = 0;
  };

  window.closeGarminSetupModal = function () {
    const modal = document.getElementById('garminSetupModal');
    if (modal) modal.classList.remove('active');
  };

  window.disconnectGarminForUser = function () {
    const uid = getActiveUidSafe();
    if (!uid) return;
    writeWatchVault(uid, {
      enabled: false,
      tredictToken: '',
      intervalsToken: '',
      gatewayBase: ''
    }, true);
    refreshGarminPanelsForUserState();
    window.closeGarminSetupModal();
    if (typeof showToast === 'function') {
      showToast('Saat bağlantısı bu hesaptan kaldırıldı.');
    }
  };

  window.saveAndTestGarminSetupFromModal = async function () {
    const uid = getActiveUidSafe();
    if (!uid) return;
    const trInput = document.getElementById('garminModalTredictInput');
    const icuInput = document.getElementById('garminModalIntervalsInput');
    const gwInput = document.getElementById('garminModalGatewayInput');
    const saveBtn = document.getElementById('garminSetupSaveBtn');

    const enteredTr = String(trInput?.value || '').trim();
    const enteredIcu = String(icuInput?.value || '').trim();
    const tredictToken = enteredTr || getUserTredictToken(uid);
    const intervalsToken = enteredIcu || getUserIntervalsToken(uid);
    const rawGw = String(gwInput?.value || '').trim();

    if (!tredictToken && !intervalsToken) {
      setGarminSetupStatus('Lütfen en az bir saat bağlantı anahtarı girin.', 'err');
      return;
    }
    if (rawGw && !/^https:\/\//i.test(rawGw)) {
      setGarminSetupStatus('Özel bulut adresi https:// ile başlamalıdır.', 'err');
      return;
    }
    const gatewayBase = normalizeGatewayBase(rawGw);

    if (saveBtn) saveBtn.disabled = true;
    setGarminSetupStatus('Bağlantı test ediliyor...', 'info');

    try {
      const res = await fetchGarminBridge('/api/tredict/health', {
        uid,
        tredictToken,
        intervalsToken,
        gatewayBase
      });
      const data = await res.json();
      if (!data || !data.ok) {
        setGarminSetupStatus('Saat anahtarı doğrulanamadı.', 'err');
        return;
      }
      writeWatchVault(uid, {
        enabled: true,
        tredictToken,
        intervalsToken,
        gatewayBase
      }, true);
      if (trInput) trInput.value = '';
      if (icuInput) icuInput.value = '';

      setGarminSetupStatus('Saat bağlantısı doğrulandı ve merkez kasaya kilitlendi.', 'ok');
      refreshGarminPanelsForUserState();
      setTimeout(syncActiveSchedulesOnBoot, 200);
      setTimeout(syncGarminActivitiesSilent, 400);
      setTimeout(() => window.closeGarminSetupModal(), 800);
    } catch (err) {
      const code = err && (err.code || err.message);
      if (code === 'WATCH_AUTH_FAILED') {
        setGarminSetupStatus('Anahtar reddedildi. Lütfen saat anahtarınızı kontrol edin.', 'err');
      } else {
        writeWatchVault(uid, {
          enabled: true,
          tredictToken,
          intervalsToken,
          gatewayBase
        }, true);
        if (trInput) trInput.value = '';
        if (icuInput) icuInput.value = '';
        refreshGarminPanelsForUserState();
        setGarminSetupStatus('Anahtar merkez kasaya kaydedildi, ancak saat geçidine şu an ulaşılamıyor.', 'warn');
      }
    } finally {
      if (saveBtn) saveBtn.disabled = false;
    }
  };

  function renderProfileGarminBridgeCard() {
    const profileTab = document.getElementById('profileTab');
    if (!profileTab) return;

    let card = document.getElementById('garminProfileBridgeCard');
    const u = getCurrentUserObj();
    if (!u || !u.id) {
      if (card) card.remove();
      return;
    }

    if (!card) {
      card = document.createElement('div');
      card.id = 'garminProfileBridgeCard';
      card.style.marginTop = '14px';
      profileTab.appendChild(card);
    }

    const enabled = isGarminEnabledForCurrentUser();
    const hasCreds = hasGarminCredentialsConfigured(u.id);
    const badgeBg = enabled && hasCreds ? '#14532D' : (hasCreds ? '#2C2550' : '#451A03');
    const badgeColor = enabled && hasCreds ? '#BBF7D0' : (hasCreds ? '#F3E8FF' : '#FDE68A');
    const badgeBorder = enabled && hasCreds ? '#22C55E' : (hasCreds ? 'rgba(167, 139, 250, 0.4)' : '#D97706');
    const badgeText = enabled && hasCreds ? 'Açık' : (hasCreds ? 'Kapalı' : 'Kurulum Gerekli');

    card.innerHTML = `
      <div style="background:#121024;border:1px solid rgba(167, 139, 250, 0.25);border-radius:10px;padding:10px 14px;color:#FFFFFF;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
        <div style="display:flex;align-items:center;gap:8px;min-width:0;">
          <strong style="font-size:13.5px;color:#FFFFFF;">Saat Bağlantısı:</strong>
          <span style="background:${badgeBg};color:${badgeColor};border:1px solid ${badgeBorder};border-radius:999px;padding:2px 8px;font-size:11.5px;font-weight:800;">${badgeText}</span>
        </div>
        <div style="display:flex;align-items:center;gap:6px;">
          <button type="button" onclick="window.openGarminSetupModal()" style="background:#6D28D9;color:#FFFFFF;border:none;border-radius:6px;padding:6px 11px;font-size:12px;font-weight:700;cursor:pointer;">
            ${hasCreds ? 'Ayarlar' : 'Saat Bağla'}
          </button>
          ${hasCreds ? `
            <button type="button" onclick="window.toggleGarminIntegrationForUser(${!enabled})" style="background:#2C2550;color:#F3E8FF;border:1px solid rgba(167, 139, 250, 0.35);border-radius:6px;padding:5px 11px;font-size:12px;font-weight:700;cursor:pointer;">
              ${enabled ? 'Kapat' : 'Aç'}
            </button>
          ` : ''}
        </div>
      </div>
    `;
  }

  function syncActiveSchedulesOnBoot() {
    // Otomatik Garmin takvim gönderimi kullanıcı talebiyle devre dışı bırakıldı; yalnızca Antrenman sekmesindeki butonla manuel gönderilir.
    return;
  }

  function getStoredWellnessStepsMap() {
    if (!isGarminEnabledForCurrentUser()) return {};
    const map = { ...DEFAULT_GARMIN_WELLNESS_STEPS };
    try {
      const raw = localStorage.getItem(getScopedGarminKey(WELLNESS_STEPS_KEY));
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          Object.entries(parsed).forEach(([dt, val]) => {
            if (val && typeof val === 'object') {
              if (Number(val.steps) > 0 || !map[dt] || !map[dt].steps) {
                map[dt] = { ...(map[dt] || {}), ...val };
              }
            }
          });
        }
      }
    } catch {}
    return map;
  }

  const _silentSyncInFlight = {};
  const _silentSyncLastAt = {};
  const SILENT_SYNC_COOLDOWN_MS = 15000;

  /**
   * Aynı kullanıcı için arka plan saat eşitleme isteklerini tekilleştirir
   * ve kısa süreli soğuma (15 sn) uygulayarak mükerrer ağ çağrılarını engeller.
   */
  function runDedupedSilentSync(syncType, taskFn, force = false) {
    const uid = getActiveUidSafe();
    if (!uid) return Promise.resolve(false);
    const key = `${syncType}:${uid}`;
    if (_silentSyncInFlight[key]) return _silentSyncInFlight[key];
    if (!force && (Date.now() - (_silentSyncLastAt[key] || 0) < SILENT_SYNC_COOLDOWN_MS)) {
      return Promise.resolve(false);
    }
    const promise = (async () => {
      try {
        const ok = await taskFn(uid);
        if (ok) _silentSyncLastAt[key] = Date.now();
        return ok;
      } finally {
        delete _silentSyncInFlight[key];
      }
    })();
    _silentSyncInFlight[key] = promise;
    return promise;
  }

  async function syncGarminWellnessStepsSilent() {
    if (!isGarminEnabledForCurrentUser() || !hasGarminCredentialsConfigured()) return false;
    return runDedupedSilentSync('wellness', async () => {
      try {
        const res = await fetchGarminBridge('/api/tredict/wellness?days=21', { silentBackground: true });
        const data = await res.json();
        if (data && data.ok && Array.isArray(data.daily) && data.daily.length > 0) {
          const current = getStoredWellnessStepsMap();
          data.daily.forEach(d => {
            if (d && d.date) {
              current[d.date] = {
                date: d.date,
                steps: Number(d.steps || 0),
                floorsClimbed: Number(d.floorsClimbed || 0),
                restingHR: d.restingHR ? Number(d.restingHR) : (current[d.date]?.restingHR || null),
                sleepScore: d.sleepScore ? Number(d.sleepScore) : (current[d.date]?.sleepScore || null),
                syncedAt: '00:01_auto'
              };
            }
          });
          localStorage.setItem(getScopedGarminKey(WELLNESS_STEPS_KEY), JSON.stringify(current));
          const uid = getActiveUidSafe();
          if (uid && typeof window !== 'undefined' && typeof window.scheduleUserStateCloudSync === 'function') {
            try { window.scheduleUserStateCloudSync(uid); } catch {}
          }
          if (typeof window.refreshTopFitnessCardioScoreBars === 'function') {
            window.refreshTopFitnessCardioScoreBars();
          }
          if (typeof window.renderAnalytics === 'function') {
            const tab = document.getElementById('analyticsTab');
            if (tab && tab.classList.contains('active')) {
              window.renderAnalytics();
            }
          }
          return true;
        }
      } catch {}
      return false;
    });
  }

  let midnightStepTimerId = null;
  function scheduleMidnight0001StepSync() {
    if (midnightStepTimerId) clearTimeout(midnightStepTimerId);
    const now = new Date();
    const next0001 = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 1, 5, 0);
    const delayMs = Math.max(15000, next0001.getTime() - now.getTime());
    midnightStepTimerId = setTimeout(async () => {
      await syncGarminWellnessStepsSilent();
      scheduleMidnight0001StepSync();
    }, delayMs);
  }

  function refreshGarminPanelsForUserState() {
    migrateLegacyGarminStorageToOwner();
    pruneStaleGarminStorage();
    cleanupLegacyWatchButtons();
    handoffCompletedActivitiesToTabChiefs();
    renderHistoryGarminSyncPanel();
    renderAnalyticsGarminCoachPanel();
    renderProfileGarminBridgeCard();
    if (typeof window.refreshTopFitnessCardioScoreBars === 'function') {
      window.refreshTopFitnessCardioScoreBars();
    }
  }

  function refreshFromCentralVault(uidOverride) {
    const uid = uidOverride || getActiveUidSafe();
    if (!uid) return;
    const vault = readWatchVault(uid);
    if (vault && typeof vault.enabled === 'boolean') {
      try {
        localStorage.setItem(GARMIN_ENABLED_PREFIX + uid, vault.enabled ? 'true' : 'false');
      } catch {}
    }
    pruneStaleGarminStorage(uid);
    refreshGarminPanelsForUserState();
    if (isGarminEnabledForCurrentUser() && hasGarminCredentialsConfigured(uid)) {
      setTimeout(syncGarminWellnessStepsSilent, 50);
      setTimeout(syncGarminActivitiesSilent, 150);
    }
  }

  function mergeFetchedWatchActivities(fetchedActivities) {
    const uid = getActiveUidSafe();
    if (!uid || !Array.isArray(fetchedActivities)) return false;
    const telemetryKey = getScopedGarminKey(TELEMETRY_STORAGE_KEY, uid);
    const prevRaw = localStorage.getItem(telemetryKey) || '[]';
    let existingList = [];
    try {
      const parsed = JSON.parse(prevRaw);
      if (Array.isArray(parsed)) existingList = parsed;
    } catch {}

    const editedTitleMap = buildEditedWatchTitleIndex(null, uid);
    const combined = [];
    const addMergedActivity = (rawAct) => {
      if (!rawAct || !rawAct.id) return;
      if (LEGACY_TEST_ACTIVITY_IDS.has(rawAct.id) || isGarminActivityDismissed(rawAct.id, uid)) return;
      const act = Object.assign({}, rawAct);
      const editedEntry = editedTitleMap.get(String(act.id));
      if (editedEntry && editedEntry.userEditedAt >= Number(act.userEditedAt || 0)) {
        act.title = editedEntry.title;
        act.userEditedAt = editedEntry.userEditedAt;
      }
      const dupIdx = combined.findIndex(item => areSameWatchSession(item, act));
      if (dupIdx === -1) {
        combined.push(act);
        return;
      }
      const prevItem = combined[dupIdx];
      const prevEd = Number(prevItem.userEditedAt || 0);
      const nextEd = Number(act.userEditedAt || 0);
      const prevRounds = Array.isArray(prevItem.rounds) ? prevItem.rounds.length : 0;
      const nextRounds = Array.isArray(act.rounds) ? act.rounds.length : 0;
      const prevSummary = (prevItem.summary && typeof prevItem.summary === 'object') ? prevItem.summary : {};
      const nextSummary = (act.summary && typeof act.summary === 'object') ? act.summary : {};
      const pickMetric = (key, maxMode = false) => {
        const pv = Number(prevSummary[key] || 0);
        const nv = Number(nextSummary[key] || 0);
        if (maxMode) return Math.max(pv, nv) || null;
        return (nv > 0 ? nv : (pv > 0 ? pv : null));
      };
      const mergedSummary = {
        ...prevSummary,
        ...nextSummary,
        duration: pickMetric('duration') || 0,
        durationTotal: pickMetric('durationTotal', true) || 0,
        durationPaused: pickMetric('durationPaused') || 0,
        distance: pickMetric('distance') || 0,
        calories: pickMetric('calories', true) || 0,
        heartrate: pickMetric('heartrate'),
        heartrateMax: pickMetric('heartrateMax', true),
        heartrateMin: pickMetric('heartrateMin'),
        heartrateResting: pickMetric('heartrateResting'),
        pace: pickMetric('pace'),
        paceMax: pickMetric('paceMax'),
        speed: pickMetric('speed'),
        speedMax: pickMetric('speedMax', true),
        cadence: pickMetric('cadence'),
        cadenceMax: pickMetric('cadenceMax', true),
        steps: pickMetric('steps', true),
        strideLength: pickMetric('strideLength'),
        ascent: pickMetric('ascent', true),
        descent: pickMetric('descent', true),
        power: pickMetric('power'),
        powerMax: pickMetric('powerMax', true),
        respirationRate: pickMetric('respirationRate'),
        temperature: nextSummary.temperature ?? prevSummary.temperature ?? null,
        trainingLoad: pickMetric('trainingLoad', true),
        trainingEffectAerobic: pickMetric('trainingEffectAerobic', true),
        trainingEffectAnaerobic: pickMetric('trainingEffectAnaerobic', true)
      };
      const mergedObj = nextRounds > prevRounds
        ? { ...act, summary: mergedSummary }
        : { ...prevItem, summary: mergedSummary };
      if (editedEntry && editedEntry.userEditedAt >= Math.max(prevEd, nextEd)) {
        mergedObj.title = editedEntry.title;
        mergedObj.userEditedAt = editedEntry.userEditedAt;
      } else if (prevEd > nextEd) {
        mergedObj.title = prevItem.title || mergedObj.title;
        mergedObj.userEditedAt = prevEd;
      } else if (nextEd > prevEd) {
        mergedObj.title = act.title || mergedObj.title;
        mergedObj.userEditedAt = nextEd;
      } else if (act.title && !prevEd && !nextEd) {
        mergedObj.title = act.title;
      }
      combined[dupIdx] = mergedObj;
    };

    existingList.forEach(addMergedActivity);
    fetchedActivities.forEach(addMergedActivity);
    combined.sort((a, b) => String(b?.date || '').localeCompare(String(a?.date || '')));
    const nextList = combined
      .filter(a => !isWatchActivityStaleForApproval(a, combined, 14))
      .slice(0, 12);
    const nextRaw = JSON.stringify(nextList);
    localStorage.setItem(telemetryKey, nextRaw);
    return nextRaw !== prevRaw;
  }

  window.GarminTredictChief = {
    agent: 'garmin-tredict-guard',
    isGarminEnabledForCurrentUser,
    auditExerciseWithLibraryGuard,
    auditAllLibraryExercises,
    saveSentWorkoutManifest,
    getStoredActivities,
    analyzeActivityGroups,
    handoffCompletedActivitiesToTabChiefs,
    syncWatchTitlesFromWorkoutLogs,
    propagateWorkoutLogTitleToWatch,
    renderHistoryGarminSyncPanel,
    renderAnalyticsGarminCoachPanel,
    approveGarminStrengthActivity: (id) => window.approveGarminStrengthActivity(id),
    dismissGarminStrengthActivity: (id) => window.dismissGarminStrengthActivity(id),
    isGarminActivityApproved,
    isGarminActivityDismissed,
    areSameDaySessionTimeWindow,
    findMatchingAppLogForWatchActivity,
    isWatchActivityStaleForApproval,
    pruneStaleGarminStorage,
    getResolvedSetsMap,
    saveResolvedSetsMap,
    resolveGarminUndefinedGroup: (aid, gid, exid) => window.resolveGarminUndefinedGroup(aid, gid, exid),
    updateGarminGroupWeightAndReps: (aid, gid, w, r) => window.updateGarminGroupWeightAndReps(aid, gid, w, r),
    updateGarminSingleSet: (aid, sidx, w, r) => window.updateGarminSingleSet(aid, sidx, w, r),
    openGarminExerciseEditModal: (aid, gid) => window.openGarminExerciseEditModal(aid, gid),
    closeGarminExerciseEditModal: () => window.closeGarminExerciseEditModal(),
    computePhysiologicalMetrics,
    getStoredWellnessStepsMap,
    syncGarminWellnessStepsSilent,
    syncGarminActivitiesSilent,
    refreshFromCentralVault,
    purgeDeletedScheduleFromWatch,
    buildTredictPlanPayload,
    buildStandaloneCardioStructuredWorkout,
    buildWatchHealthSummary,
    buildIntervalsWorkoutEvent,
    formatWorkoutTitleWithDate,
    stripWorkoutTitleDate
  };

  async function syncGarminActivitiesSilent(opts = {}) {
    if (!isGarminEnabledForCurrentUser() || !hasGarminCredentialsConfigured()) return false;
    const force = Boolean(opts && opts.force);
    return runDedupedSilentSync('activities', async (uid) => {
      try {
        const res = await fetchGarminBridge('/api/tredict/activities?days=14', { silentBackground: true });
        const data = await res.json();
        if (data && data.ok && Array.isArray(data.activities) && data.activities.length > 0) {
          const telemetryChanged = mergeFetchedWatchActivities(data.activities);
          pruneStaleGarminStorage(uid);
          handoffCompletedActivitiesToTabChiefs();
          renderHistoryGarminSyncPanel();
          renderAnalyticsGarminCoachPanel();
          if (uid && telemetryChanged && typeof window !== 'undefined' && typeof window.scheduleUserStateCloudSync === 'function') {
            try { window.scheduleUserStateCloudSync(uid); } catch {}
          }
          return true;
        }
      } catch {}
      return false;
    }, force);
  }

  function initGarminTredictBridge() {
    migrateLegacyGarminStorageToOwner();
    installCalendarAutoSyncHook();
    refreshGarminPanelsForUserState();
    const isLocal = typeof window !== 'undefined' && window.location && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
    const isBrowser = typeof window !== 'undefined' && window.navigator && window.navigator.userAgent !== 'node';
    if (isLocal && isBrowser) {
      const uid = getActiveUidSafe() || 'usr_admin';
      const key = getScopedGarminKey(TELEMETRY_STORAGE_KEY, uid);
      let acts = [];
      try { acts = JSON.parse(localStorage.getItem(key) || '[]'); } catch {}
      if (!acts || acts.length === 0 || (window.location.search && window.location.search.includes('mock=1'))) {
        setTimeout(() => { if (typeof window.injectMockGarminStrengthActivity === 'function') window.injectMockGarminStrengthActivity(); }, 150);
      }
    } else if (typeof window !== 'undefined' && window.location && window.location.search && window.location.search.includes('mock=1')) {
      setTimeout(() => { if (typeof window.injectMockGarminStrengthActivity === 'function') window.injectMockGarminStrengthActivity(); }, 150);
    }
    setTimeout(syncActiveSchedulesOnBoot, 600);
    setTimeout(syncGarminWellnessStepsSilent, 900);
    setTimeout(syncGarminActivitiesSilent, 1200);
    scheduleMidnight0001StepSync();
    window.addEventListener('focus', () => {
      if (isGarminEnabledForCurrentUser()) {
        syncActiveSchedulesOnBoot();
        syncGarminActivitiesSilent();
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && isGarminEnabledForCurrentUser()) {
        syncActiveSchedulesOnBoot();
        syncGarminActivitiesSilent();
      }
    });
    setInterval(() => {
      if (!isGarminEnabledForCurrentUser() || !hasGarminCredentialsConfigured()) return;
      try {
        const outbox = JSON.parse(localStorage.getItem(getScopedGarminKey(OUTBOX_PLANS_KEY)) || '[]');
        if (Array.isArray(outbox) && outbox.length > 0) {
          syncActiveSchedulesOnBoot();
        }
      } catch {}
    }, 15000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initGarminTredictBridge);
  } else {
    initGarminTredictBridge();
  }
})();
