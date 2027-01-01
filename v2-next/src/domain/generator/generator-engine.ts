import {
  ALL_EQUIPMENT_KEYS,
  getBaseExercises,
  type CatalogExercise,
} from '@/domain/catalog/catalog';
import {
  getExerciseMetricMode,
  isFunctionalFitnessExercise,
  normSearchText,
} from '@/domain/catalog/unit-classifier';
import {
  resolveExerciseBiomechanics,
} from '@/domain/analytics/analytics-engine';
import {
  assignAcademicBlockStructure,
  DURATION_EXCLUDED_CARDIO_IDS,
  enforceUniversalBiomechanicalOrder,
  estimateWorkoutMainDurationSec,
  getEffectiveExerciseCategory,
  getExerciseAnatomy,
  getExerciseAngleVector,
  getExerciseDifficultyLevel,
  getExerciseFatigueLoad,
  getExerciseMediaId,
  getExerciseMovementFamily,
  getExerciseOrderTier,
  getExercisePrimaryMuscleKeys,
  getExerciseCoveredSubKeys,
  getRepAndRestScheme,
  hasBiomechAngleAndMuscleConflict,
  isBurnoutOrFinisherExercise,
  isExerciseEquipmentAvailable,
  isExerciseFunctionalCategory,
  isRealBackPullExercise,
  isSpinalAxialLoadedExercise,
  normalizeLegacyWorkoutStyle,
  SUB31_BROAD_LOOKUP,
  type BiomechExerciseLike,
  type RepAndRestScheme,
  type WorkoutStyle,
} from '@/domain/biomechanics/biomechanics-engine';
import type { WorkoutLogRecord } from '@/domain/history/history-engine';

export type AiDoctrineKey =
  | 'bb_pure'
  | 'bb_hybrid'
  | 'balanced_hybrid'
  | 'func_hybrid'
  | 'func_pure';

export type WorkoutGoal = 'hypertrophy' | 'strength' | 'endurance' | 'conditioning';

export type WeeklyTemplateKey =
  | 'upper_lower_full'
  | 'fullbody_3day'
  | 'upper_lower_4day'
  | 'flow_complex_3day';

export interface AiDoctrineMeta {
  id: AiDoctrineKey;
  name: string;
  shortTag: string;
  badgeColor: string;
  summary: string;
  academicRatio: { bb: number; func: number };
}

export const AI_DOCTRINES: Readonly<Record<AiDoctrineKey, AiDoctrineMeta>> = Object.freeze({
  bb_pure: {
    id: 'bb_pure',
    name: 'Saf Kas',
    shortTag: '%90 Kas / %10 Kond.',
    badgeColor: '#B45309',
    summary: 'Maksimum mekanik gerilim, bölgesel kas gelişimi ve simetri odaklı çalışma.',
    academicRatio: { bb: 0.9, func: 0.1 },
  },
  bb_hybrid: {
    id: 'bb_hybrid',
    name: 'Kas Odaklı',
    shortTag: '%70 Kas / %30 Kond.',
    badgeColor: '#7E22CE',
    summary: 'Ana bölümde kas geliştirme hareketleri; eklemleri destekleyen dengeli kondisyon ekleri.',
    academicRatio: { bb: 0.7, func: 0.3 },
  },
  balanced_hybrid: {
    id: 'balanced_hybrid',
    name: 'Dengeli',
    shortTag: '%50 / %50 Eşit',
    badgeColor: '#0369A1',
    summary: 'Kuvvet ve kas gelişimi ile atletik kondisyon hareketlerinin eşit dağılımı.',
    academicRatio: { bb: 0.5, func: 0.5 },
  },
  func_hybrid: {
    id: 'func_hybrid',
    name: 'Kondisyon Odaklı',
    shortTag: '%70 Kond. / %30 Kas',
    badgeColor: '#B45309',
    summary: 'Atletik güç ve dayanıklılık ağırlıklı akış; eksik bölgelere destekleyici kas hareketleri.',
    academicRatio: { bb: 0.3, func: 0.7 },
  },
  func_pure: {
    id: 'func_pure',
    name: 'Saf Kondisyon',
    shortTag: '%90 Kondisyon',
    badgeColor: '#15803D',
    summary: 'Çok yönlü hareket kalıpları, dinamik setler ve yüksek kardiyovasküler dayanıklılık.',
    academicRatio: { bb: 0.1, func: 0.9 },
  },
});

export const AI_WEEKLY_TEMPLATES: Readonly<
  Record<
    WeeklyTemplateKey,
    { name: string; days: ReadonlyArray<{ dayIdx: number; split: string; label: string }> }
  >
> = Object.freeze({
  upper_lower_full: {
    name: 'Üst • Alt • Tüm Vücut (3 Gün)',
    days: [
      { dayIdx: 1, split: 'upper', label: 'Pzt: Üst Vücut' },
      { dayIdx: 3, split: 'lower', label: 'Çar: Alt Vücut & Core' },
      { dayIdx: 5, split: 'full_body', label: 'Cum: Tüm Vücut' },
    ],
  },
  fullbody_3day: {
    name: '3 Gün Tüm Vücut',
    days: [
      { dayIdx: 1, split: 'full_body', label: 'Pzt: Tüm Vücut (1. Seans)' },
      { dayIdx: 3, split: 'full_body', label: 'Çar: Tüm Vücut (2. Seans)' },
      { dayIdx: 5, split: 'full_body', label: 'Cum: Tüm Vücut (3. Seans)' },
    ],
  },
  upper_lower_4day: {
    name: '4 Gün Üst / Alt',
    days: [
      { dayIdx: 1, split: 'upper', label: 'Pzt: Üst Vücut (1. Seans)' },
      { dayIdx: 2, split: 'lower', label: 'Sal: Alt Vücut (1. Seans)' },
      { dayIdx: 4, split: 'upper', label: 'Per: Üst Vücut (2. Seans)' },
      { dayIdx: 5, split: 'lower', label: 'Cum: Alt Vücut (2. Seans)' },
    ],
  },
  flow_complex_3day: {
    name: '3 Gün Çelik Akışı',
    days: [
      { dayIdx: 1, split: 'flow_complex', label: 'Pzt: Çelik Akışı (Kuvvet)' },
      { dayIdx: 3, split: 'flow_complex', label: 'Çar: Çelik Akışı (Arka Zincir)' },
      { dayIdx: 5, split: 'flow_complex', label: 'Cum: Çelik Akışı (Metabolik)' },
    ],
  },
});

const DAY_NAMES_TR = [
  'Pazar',
  'Pazartesi',
  'Salı',
  'Çarşamba',
  'Perşembe',
  'Cuma',
  'Cumartesi',
] as const;

const UI_DAILY_ALLOWED_SPLITS = new Set([
  'full_body',
  'iso_chest',
  'iso_back',
  'iso_shoulders',
  'iso_arms',
  'iso_legs',
  'iso_core',
]);

// Preserves exact v1 js/exercises-db.js insertion order so deterministic PRNG indexing matches v1 100%.
const V1_CATALOG_EXERCISE_ORDER: readonly string[] = [
  'db_bench_press', 'db_incline_press', 'db_overhead_press', 'db_arnold_press', 'db_lateral_raise',
  'db_triceps_overhead', 'db_goblet_squat', 'db_bulgarian_squat', 'db_walking_lunge', 'db_reverse_lunge',
  'db_rdl', 'db_single_leg_rdl', 'db_saw_row', 'db_chest_supported_row', 'db_pullover',
  'db_hammer_curl', 'db_incline_curl', 'db_farmers_walk', 'db_russian_twist', 'db_snatch',
  'db_swing', 'kb_swing', 'kb_clean', 'kb_press', 'kb_half_snatch',
  'kb_windmill', 'kb_turkish_getup', 'kb_halo', 'db_plate_squat_halo', 'kb_thruster',
  'bb_bench_press', 'bb_incline_bench', 'bb_overhead_press', 'bb_rdl', 'bb_bent_over_row',
  'bb_biceps_curl', 'bb_close_grip_bench', 'mach_lat_pulldown', 'mach_cable_row', 'mach_face_pull',
  'mach_cable_crossover', 'mach_pec_deck', 'mach_triceps_pushdown', 'mach_cable_biceps', 'mach_leg_extension',
  'mach_leg_curl', 'mach_cable_woodchopper', 'bw_decline_pushup', 'bw_diamond_pushup', 'bw_dips',
  'bw_bench_dips', 'bw_pullup', 'bw_air_squat', 'bw_hanging_knee_raise', 'bw_hollow_body',
  'bw_plank', 'bw_burpee', 'bw_mountain_climber', 'kneeling_plate_front_raise', 'half_kneeling_plate_chop',
  'db_thruster', 'db_push_press', 'db_renegade_pushup', 'db_clean_and_press', 'lunge_with_twist',
  'step_up_press', 'bb_thruster', 'bb_hang_power_clean', 'bb_push_press', 'bb_landmine_squat_press',
  'db_standing_calf_raise', 'db_pullover_to_halo', 'db_rotational_gorilla_row', 'db_rear_delt_fly', 'bw_jumping_jack',
  'bw_high_knees', 'bw_jump_rope', 'bw_lateral_shuffle', 'cond_indoor_row', 'cond_walking',
  'cond_running', 'mb_monster_walk', 'mb_banded_squat', 'mb_external_rotation', 'mb_clamshell',
  'rb_seated_row', 'db_glute_bridge_chest_press', 'mach_decline_chest_press', 'bw_dead_bug', 'bw_bicycle_crunch',
  'bw_heel_touches', 'bw_side_plank', 'bw_knee_touch_crunch', 'bw_seated_leg_overs', 'bw_seated_oblique_knee_tucks',
  'db_dead_bug', 'db_alternating_twist_situp', 'db_bear_plank_pull_walkout', 'db_single_arm_straight_leg_toe_touch', 'db_jackknife_toe_reach',
  'db_alt_dumbbell_swing', 'db_front_squat_knee_drive', 'db_reverse_lunge_overhead_arc', 'db_hang_clean_to_squat', 'db_reverse_lunge_bicep_curl',
  'db_split_clean_push_press', 'half_kneeling_plate_press', 'kneeling_plate_twist', 'bw_classic_pushup', 'bw_incline_pushup',
  'bw_hip_bridge', 'bw_superman_pull', 'bw_prone_y_raise', 'rb_face_pull', 'rb_biceps_curl',
  'db_biceps_curl', 'db_triceps_kickback',
];

const V1_ORDER_RANK = new Map<string, number>(V1_CATALOG_EXERCISE_ORDER.map((id, i) => [id, i]));

export function getV1OrderedCatalog(catalog?: readonly CatalogExercise[]): CatalogExercise[] {
  const base = catalog ? [...catalog] : [...getBaseExercises()];
  if (catalog) return base;
  return base.sort((a, b) => {
    const ra = V1_ORDER_RANK.get(a.id) ?? 99999;
    const rb = V1_ORDER_RANK.get(b.id) ?? 99999;
    return ra - rb;
  });
}

export function createMulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function selectAiWeeklyTemplate(rawKey: string | null | undefined): WeeklyTemplateKey {
  if (rawKey === 'full_body_abc' || rawKey === 'fullbody_3day') return 'fullbody_3day';
  if (rawKey === 'ppl_3day' || rawKey === 'upper_lower_full') return 'upper_lower_full';
  if (rawKey === 'upper_lower_4day') return 'upper_lower_4day';
  if (rawKey === 'flow_complex_3day') return 'flow_complex_3day';
  return 'upper_lower_full';
}

export function normalizeDailyUiSplits(rawSplits: unknown): string[] {
  const arr = Array.isArray(rawSplits) ? rawSplits : rawSplits ? [rawSplits] : [];
  const out: string[] = [];
  const add = (k: string) => {
    if (UI_DAILY_ALLOWED_SPLITS.has(k) && !out.includes(k)) out.push(k);
  };
  for (const s of arr) {
    if (typeof s !== 'string') continue;
    if (UI_DAILY_ALLOWED_SPLITS.has(s)) {
      add(s);
    } else if (s === 'upper_push') {
      ['iso_chest', 'iso_shoulders', 'iso_arms'].forEach(add);
    } else if (s === 'upper_pull') {
      ['iso_back', 'iso_arms'].forEach(add);
    } else if (s === 'lower') {
      ['iso_legs', 'iso_core'].forEach(add);
    } else if (s === 'upper') {
      ['iso_chest', 'iso_back', 'iso_shoulders', 'iso_arms'].forEach(add);
    } else if (s === 'core') {
      add('iso_core');
    }
  }
  return out.length > 0 ? out : ['full_body'];
}

export function toLocalYmdString(dateInput: Date | number | string = new Date()): string {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseWorkoutLogDateLocal(
  lg: Partial<WorkoutLogRecord> | null | undefined,
  nowMs = Date.now()
): Date | null {
  if (!lg) return null;
  const rawD = String(lg.date || '').trim();
  const isoDayMatch = rawD.match(/^(\d{4})-(\d{2})-(\d{2})$/);

  let candidateTs: Date | null = null;
  if (lg.timestamp && !Number.isNaN(Number(lg.timestamp)) && Number(lg.timestamp) > 0) {
    const tsDate = new Date(Number(lg.timestamp));
    if (!Number.isNaN(tsDate.getTime())) candidateTs = tsDate;
  }
  if (!candidateTs && lg.completedAt && !Number.isNaN(new Date(lg.completedAt).getTime())) {
    candidateTs = new Date(lg.completedAt);
  }
  if (!candidateTs && Array.isArray(lg.exercises)) {
    let latestSetMs = 0;
    for (const ex of lg.exercises) {
      if (!ex || !Array.isArray(ex.sets)) continue;
      for (const st of ex.sets) {
        const rawSt = st && (st.completedAt || st.watchStartTime);
        if (!rawSt) continue;
        const d = new Date(rawSt);
        if (!Number.isNaN(d.getTime()) && d.getTime() > latestSetMs) {
          latestSetMs = d.getTime();
        }
      }
    }
    if (latestSetMs > 0) candidateTs = new Date(latestSetMs);
  }

  if (isoDayMatch) {
    const y = Number.parseInt(isoDayMatch[1]!, 10);
    const m = Number.parseInt(isoDayMatch[2]!, 10) - 1;
    const d = Number.parseInt(isoDayMatch[3]!, 10);
    const dayNoon = new Date(y, m, d, 12, 0, 0, 0);
    if (candidateTs && Math.abs(candidateTs.getTime() - dayNoon.getTime()) <= 36 * 60 * 60 * 1000) {
      return candidateTs;
    }
    const fmtMatch = String(lg.dateFormatted || '').match(/(\d{1,2}):(\d{2})/);
    if (fmtMatch) {
      const hh = Math.min(23, Number.parseInt(fmtMatch[1]!, 10));
      const mm = Math.min(59, Number.parseInt(fmtMatch[2]!, 10));
      return new Date(y, m, d, hh, mm, 0, 0);
    }
    const now = new Date(nowMs);
    if (now.getFullYear() === y && now.getMonth() === m && now.getDate() === d) {
      return new Date(now.getTime() - 60 * 60 * 1000);
    }
    return new Date(y, m, d, 18, 0, 0, 0);
  }

  if (candidateTs) return candidateTs;
  if (!rawD) return null;
  const parsed = new Date(rawD);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export interface WishExerciseMixItem {
  bucket: string;
  count: number;
  label: string;
}

export interface ParsedWishConstraints {
  excludedIds: Set<string>;
  excludedKeywords: string[];
  focusMuscles: string[];
  appliedFilters: string[];
  preferredDoctrine: AiDoctrineKey | null;
  preferredLevel: 'beginner' | 'intermediate' | 'advanced' | null;
  preferredGoal: WorkoutGoal | null;
  exerciseMix: WishExerciseMixItem[];
  referencesPrevWorkout: boolean;
  wantsMissingMuscles: boolean;
  explicitFocusMuscles: string[];
  mandatoryFocus: boolean;
  isOffTopicQuery: boolean;
  wantsMobilityOnly: boolean;
  wantsWeeklyPlan: boolean;
  requestedWeeklyDays: number;
  requestedWeeklyTemplateKey: WeeklyTemplateKey | null;
  requestedWeeklyDayIndices: number[];
  wantsExplicitCardio: boolean;
  wantsRepeatPrevWorkout: boolean;
  missingCatalogRequests: string[];
}

export interface AiWishAnalysisInput {
  excludedKeywords?: readonly string[];
  excludedExerciseNames?: readonly string[];
  focusMuscles?: readonly string[];
  preferredDoctrine?: string | null;
  exerciseMix?: ReadonlyArray<{ bucket?: string; count?: number }>;
  summary?: string;
}

export function parseUserWishConstraints(
  wishText: string | null | undefined,
  catalog?: readonly CatalogExercise[] | null,
  aiAnalysis?: AiWishAnalysisInput | null
): ParsedWishConstraints {
  if (!wishText || !wishText.trim()) {
    return {
      excludedIds: new Set(),
      excludedKeywords: [],
      focusMuscles: [],
      appliedFilters: [],
      preferredDoctrine: null,
      preferredLevel: null,
      preferredGoal: null,
      exerciseMix: [],
      referencesPrevWorkout: false,
      wantsMissingMuscles: false,
      explicitFocusMuscles: [],
      mandatoryFocus: false,
      isOffTopicQuery: false,
      wantsMobilityOnly: false,
      wantsWeeklyPlan: false,
      requestedWeeklyDays: 0,
      requestedWeeklyTemplateKey: null,
      requestedWeeklyDayIndices: [],
      wantsExplicitCardio: false,
      wantsRepeatPrevWorkout: false,
      missingCatalogRequests: [],
    };
  }

  const trimmed = wishText.trim();
  const activeAi = aiAnalysis ?? null;

  const foldTrAscii = (s: unknown) =>
    normSearchText(s)
      .replace(/ğ/g, 'g')
      .replace(/ş/g, 's')
      .replace(/ç/g, 'c')
      .replace(/ü/g, 'u')
      .replace(/ö/g, 'o');

  const raw = trimmed.toLocaleLowerCase('tr-TR');
  const normRaw = foldTrAscii(trimmed);

  const wantsRepeatPrevWorkout =
    /(dunku|onceki|son)\s+(?:antrenman\w*|antreman\w*|seans\w*|program\w*).*(ayni|tekrar|birebir|yeniden)|(ayni|birebir)\s+(?:hareket\w*|program\w*).*tekrar/.test(
      normRaw
    );
  const referencesPrevWorkout =
    !wantsRepeatPrevWorkout &&
    /(onceki|dunku|gecen|son|evvelki)\s+(?:yaptigim\s+)?(?:antrenman\w*|antreman\w*|idman\w*|seans\w*|program\w*)/.test(
      normRaw
    );
  const wantsMissingMuscles =
    /(eksik\s*(?:kalan\s*)?(?:kas\w*|bolge\w*)|calismayan\s*(?:kas\w*|bolge\w*)|kalan\s*(?:kas\w*|bolge\w*)|tamamlayici)/.test(
      normRaw
    ) ||
    (referencesPrevWorkout && /(baz\s+alarak|dikkate\s+alarak|gore|farkli|diger)/.test(normRaw));

  const hasProgramActionVerb =
    /(hazirla|kur|olustur|ekle|cikar|degistir|guncelle|superset|devre|haftalik\s*(?:program|plan)|(?:program|antrenman|antreman|seans)\s*(?:yap|yaz|ver|oner))/.test(
      normRaw
    );
  const isNutritionOrChatTopic =
    /(ne\s*yemeliyim|beslen|yemek|kalori|protein|kreatin|takviye|supplement|uyku|kac\s*kilo\s*(dambil|agirlik).*basla|normal\s*mi|merhaba|nasilsin|selam)/.test(
      normRaw
    );
  const isOffTopicQuery = Boolean(isNutritionOrChatTopic && !hasProgramActionVerb);
  const hasStrengthMuscleWord =
    /(gogus|sirt|kanat|omuz|kol|biceps|triceps|bacak|kalca|karin|tum\s*vucut)/.test(normRaw);
  const wantsMobilityOnly = Boolean(
    /(sadece|yalnizca).*(mobilite|esneme|germe|yoga|pilates|stretching)|\b(mobilite|esneme|yoga)\s*(programi|antrenmani|seansi)\b/.test(
      normRaw
    ) && !hasStrengthMuscleWord
  );

  const dayNameToIdx: Record<string, number> = {
    pazartesi: 1,
    sali: 2,
    carsamba: 3,
    persembe: 4,
    cuma: 5,
    cumartesi: 6,
    pazar: 0,
  };
  const requestedWeeklyDayIndices: number[] = [];
  const dayMatches = normRaw.match(/\b(pazartesi|sali|carsamba|persembe|cuma|cumartesi|pazar)\b/g) || [];
  for (const dn of dayMatches) {
    const idx = dayNameToIdx[dn];
    if (idx !== undefined && !requestedWeeklyDayIndices.includes(idx)) {
      requestedWeeklyDayIndices.push(idx);
    }
  }
  const weeklyDayNumMatch = normRaw.match(/(\d)\s*gunluk/);
  const requestedWeeklyDays =
    requestedWeeklyDayIndices.length >= 2
      ? requestedWeeklyDayIndices.length
      : weeklyDayNumMatch
        ? Number.parseInt(weeklyDayNumMatch[1]!, 10)
        : /\bhaftalik\b/.test(normRaw)
          ? 3
          : 0;
  const wantsWeeklyPlan = Boolean(
    /(haftalik\s*(program|plan|antrenman|antreman)|(\d)\s*gunluk\s*(haftalik\s*)?(program|plan|antrenman|antreman))/.test(
      normRaw
    ) || requestedWeeklyDayIndices.length >= 2
  );
  let requestedWeeklyTemplateKey: WeeklyTemplateKey | null = null;
  if (wantsWeeklyPlan) {
    if (requestedWeeklyDays >= 4) requestedWeeklyTemplateKey = 'upper_lower_4day';
    else if (/tum\s*vucut/.test(normRaw)) requestedWeeklyTemplateKey = 'fullbody_3day';
    else if (/akis|kompleks/.test(normRaw)) requestedWeeklyTemplateKey = 'flow_complex_3day';
    else requestedWeeklyTemplateKey = 'upper_lower_full';
  }
  const wantsExplicitCardio = Boolean(
    /\b(kosu|yuruyus|kurek|kardiyo|cardio)\b/.test(normRaw) &&
      !/(kosu|yuruyus|kurek|kardiyo|cardio).*(istemiyorum|olmasin|haric)/.test(normRaw)
  );

  const currentIntentRaw =
    raw
      .replace(
        /[^.,;\n]*?(?:^|\s)(?:önceki|onceki|dünkü|dunku|geçen|gecen|son|evvelki)\s+(?:yapt[ıi][ğg][ıi]m\s+)?(?:antrenman|antreman|idman|seans|program)[^\s.,;\n]*(?:\s+[^.,;\n]*?)?(?:baz\s+alarak|dikkate\s+alarak|göre|gore|sonra|ardından|ardindan|üstüne|ustune)\s*/gi,
        ' '
      )
      .trim() || raw;
  const normIntentRaw = foldTrAscii(currentIntentRaw);
  const mandatoryFocus = /mutlaka|kesinlikle|sart|ozellikle|en\s+az\s+iki/i.test(normIntentRaw);

  const excludedIds = new Set<string>();
  const excludedKeywords: string[] = [];
  const focusMuscles: string[] = [];
  const appliedFilters: string[] = [];
  let preferredLevel: 'beginner' | 'intermediate' | 'advanced' | null = null;
  let preferredGoal: WorkoutGoal | null = null;
  let preferredDoctrine: AiDoctrineKey | null =
    activeAi &&
    typeof activeAi.preferredDoctrine === 'string' &&
    activeAi.preferredDoctrine in AI_DOCTRINES
      ? (activeAi.preferredDoctrine as AiDoctrineKey)
      : null;

  const validMixBuckets = new Set([
    'functional',
    'isolation',
    'compound',
    'conditioning',
    'chest',
    'back',
    'shoulders',
    'arms',
    'biceps',
    'triceps',
    'legs',
    'core',
  ]);
  const mixBucketLabels: Record<string, string> = {
    functional: 'Fonksiyonel',
    isolation: 'İzole',
    compound: 'Bileşik',
    conditioning: 'Kondisyon',
    chest: 'Göğüs',
    back: 'Sırt',
    shoulders: 'Omuz',
    arms: 'Kol',
    biceps: 'Biceps',
    triceps: 'Triceps',
    legs: 'Bacak',
    core: 'Karın',
  };

  let exerciseMix: WishExerciseMixItem[] =
    activeAi && Array.isArray(activeAi.exerciseMix)
      ? activeAi.exerciseMix
          .filter((m) => {
            const b = String(m?.bucket || '').trim();
            const cnt = Number.parseInt(String(m?.count ?? ''), 10);
            return validMixBuckets.has(b) && cnt >= 1 && cnt <= 12;
          })
          .map((m) => {
            const b = String(m.bucket).trim();
            return {
              bucket: b,
              count: Number.parseInt(String(m.count), 10),
              label: mixBucketLabels[b] || b,
            };
          })
      : [];

  const db = getV1OrderedCatalog(catalog ?? undefined);

  if (activeAi) {
    if (Array.isArray(activeAi.excludedKeywords)) {
      for (const kw of activeAi.excludedKeywords) {
        const cleanKw = String(kw).toLocaleLowerCase('tr-TR').trim();
        if (cleanKw && cleanKw.length >= 2) excludedKeywords.push(cleanKw);
      }
    }
    if (Array.isArray(activeAi.focusMuscles)) {
      for (const m of activeAi.focusMuscles) {
        const cleanM = String(m).toLocaleLowerCase('tr-TR').trim();
        if (cleanM && !excludedKeywords.includes(cleanM)) focusMuscles.push(cleanM);
      }
    }
    if (activeAi.summary) {
      appliedFilters.push(`AI: ${activeAi.summary}`);
    }
    if (Array.isArray(activeAi.excludedExerciseNames)) {
      for (const exName of activeAi.excludedExerciseNames) {
        const targetNameLow = String(exName).toLocaleLowerCase('tr-TR').trim();
        if (!targetNameLow || targetNameLow.length < 3) continue;
        for (const ex of db) {
          const exNameLow = (ex.name || '').toLocaleLowerCase('tr-TR');
          const exIdLow = (ex.id || '').toLocaleLowerCase('tr-TR');
          if (
            exNameLow.includes(targetNameLow) ||
            targetNameLow.includes(exNameLow) ||
            exIdLow.includes(targetNameLow.replace(/\s+/g, '_'))
          ) {
            excludedIds.add(ex.id);
            appliedFilters.push(`"${ex.name}" elendi (AI)`);
          }
        }
      }
    }
  }

  const negationRegex =
    /(istemiyorum|yapamiyorum|yapamam|olmasin|onerme|koyma|cikar|kaldir|sevmiyorum|uygun\s*degil|yasak|agritiyor|zorluyor|cekemiyorum|yapmiyorum|haric|disinda|yok)/i;
  const painRegex =
    /(agri|agriy|agrit|sakat|fiti[gk]|hassas|incin|problem|meniskus|zorla|dostu|yormadan|yorma|koru|koruyucu|baski\s*olmadan|yuk\s*bindirmeden|zarar\s*vermeden|hamile|gebe|tansiyon|hipertansiyon|skolyoz|asimetrik|denge)/i;
  const spatialRegex =
    /(dar|alan\s*yok|yer\s*yok|salon\s*uygun\s*degil|kucuk\s*salon|yuruyus|yurume|yurumeli|yer\s*dar|yurumeye\s*yer\s*yok|koridor\s*yok)/i;

  const sentences = normRaw
    .split(/[,.;\n]|\s+ama\s+|\s+fakat\s+|\s+ayrica\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const clauseEntries: Array<{
    clause: string;
    isNegated: boolean;
    hasPain: boolean;
    hasSpatial: boolean;
  }> = [];

  for (const sent of sentences) {
    const sentNegated = negationRegex.test(sent);
    const sentPain = painRegex.test(sent);
    const parts = sent
      .split(/\s+ve\s+|\s+veya\s+/)
      .map((p) => p.trim())
      .filter(Boolean);
    for (const p of parts) {
      clauseEntries.push({
        clause: p,
        isNegated: negationRegex.test(p) || sentNegated,
        hasPain: painRegex.test(p) || sentPain,
        hasSpatial: spatialRegex.test(p),
      });
    }
  }

  for (const { clause, isNegated, hasPain, hasSpatial } of clauseEntries) {
    if (/(yeni\s*basla|baslangic|acemi|kolay\s*hareket|hafif\s*hareket|ilk\s*kez)/.test(clause)) {
      preferredLevel = 'beginner';
      appliedFilters.push('Başlangıç seviyesine uygun hareketler seçildi');
    } else if (/(ileri\s*seviye|zorlayici|profesyonel)/.test(clause)) {
      preferredLevel = 'advanced';
    }
    if (/(yag\s*yak|kilo\s*ver|kondisyon|dayaniklilik)/.test(clause)) {
      preferredGoal = 'endurance';
    } else if (/(saf\s*kuvvet|maksimal\s*guc|agir\s*kaldir)/.test(clause)) {
      preferredGoal = 'strength';
    }

    if (hasSpatial || (isNegated && /farmer|yuruyus|yurume|carry|tasima/.test(clause))) {
      excludedKeywords.push(
        'farmer',
        'farmers_walk',
        'walking_lunge',
        'carry',
        'suitcase_carry',
        'yuruyus',
        'yurume'
      );
      excludedIds.add('db_farmers_walk');
      excludedIds.add('db_walking_lunge');
      excludedIds.add('db_suitcase_carry');
      appliedFilters.push("Yürüyüş/mesafe hareketleri (Farmer's Walk vb.) elendi");
    }

    if (isNegated || hasPain) {
      if (/deadlift|rdl|romanian/.test(clause)) {
        excludedKeywords.push('deadlift', 'rdl');
        excludedIds.add('bb_deadlift');
        excludedIds.add('db_rdl');
        excludedIds.add('db_romanian_deadlift');
        appliedFilters.push('Deadlift varyasyonları elendi');
      }
      if (/farmer|ciftci/.test(clause)) {
        excludedKeywords.push('farmer', 'carry');
        excludedIds.add('db_farmers_walk');
        appliedFilters.push("Farmer's Walk elendi");
      }
      if (/burpee/.test(clause)) {
        excludedKeywords.push('burpee');
        excludedIds.add('bw_burpee');
        appliedFilters.push('Burpee elendi');
      }
      if (/sinav|pushup|push up|push-up/.test(clause)) {
        excludedKeywords.push('pushup', 'push_up', 'sinav');
        excludedIds.add('bw_pushup');
        excludedIds.add('bw_classic_pushup');
        excludedIds.add('bw_incline_pushup');
        excludedIds.add('bw_diamond_pushup');
        appliedFilters.push('Şınav varyasyonları elendi');
      }
      if (/barfiks|pullup|pull up|chinup|chin up/.test(clause)) {
        excludedKeywords.push('pullup', 'chinup', 'barfiks');
        excludedIds.add('bw_pullup');
        excludedIds.add('bw_chinup');
        excludedIds.add('bw_inverted_row');
        appliedFilters.push('Barfiks varyasyonları elendi');
      }
      if (/overhead|omuz pres|ohp|askeri pres/.test(clause)) {
        excludedKeywords.push('overhead', 'standing_overhead', 'push_press');
        excludedIds.add('db_overhead_press');
        excludedIds.add('db_standing_overhead_press');
        appliedFilters.push('Baş üstü omuz presleri elendi');
      }
      if (/lunge|adim/.test(clause)) {
        excludedKeywords.push('lunge');
        excludedIds.add('db_walking_lunge');
        appliedFilters.push('Lunge varyasyonları elendi');
      }
      if (/squat|cokme|comelme/.test(clause)) {
        excludedKeywords.push('squat');
        appliedFilters.push('Squat varyasyonları elendi');
      }
      if (/dips|dip\b/.test(clause)) {
        excludedKeywords.push('dips');
        excludedIds.add('bw_dips');
        appliedFilters.push('Dips elendi');
      }
      if (/swing/.test(clause)) {
        excludedKeywords.push('swing');
        excludedIds.add('db_swing');
        excludedIds.add('kb_swing');
        appliedFilters.push('Swing elendi');
      }
      if (/row|kurek/.test(clause) && /barbell/.test(clause)) {
        excludedKeywords.push('bb_bent_over_row', 'bb_pendlay_row');
        excludedIds.add('bb_bent_over_row');
        excludedIds.add('bb_pendlay_row');
        appliedFilters.push('Barbell Bent-Over Row elendi');
      }

      if (/bel|omurga|fiti[gk]/.test(clause)) {
        excludedKeywords.push(
          'deadlift',
          'rdl',
          'romanian',
          'swing',
          'snatch',
          'good morning',
          'bent over',
          'bent_over',
          'pendlay',
          'clean',
          't-bar',
          'hyperextension',
          'mountain_climber',
          'burpee',
          'thruster'
        );
        appliedFilters.push('Omurga makaslama yükü olan hareketler elendi');
      }
      if (/diz|meniskus/.test(clause)) {
        excludedKeywords.push(
          'jump',
          'sicra',
          'pistol',
          'thruster',
          'burpee',
          'high knees',
          'high_knees',
          'skater',
          'squat thrust',
          'squat_thrust',
          'lunge'
        );
        appliedFilters.push('Dize patlayıcı yük bindiren hareketler elendi');
      }
      if (/(omuz|omz)/.test(clause) && hasPain) {
        excludedKeywords.push(
          'overhead',
          'arnold',
          'snatch',
          'push press',
          'push_press',
          'thruster',
          'upright row',
          'upright_row',
          'omuz pres',
          'handstand',
          'dips'
        );
        appliedFilters.push('Omuz sıkışması yaratabilecek dikey presler elendi');
      }
      if (/(?:^|\s)(sirt\w*|kanat\w*|kurek\w*)/.test(clause) && (hasPain || isNegated)) {
        excludedKeywords.push(
          'sirt',
          'row',
          'pullup',
          'chinup',
          'pulldown',
          'inverted_row',
          'shrug',
          'superman',
          'back_extension'
        );
        for (const ex of db) {
          const an = getExerciseAnatomy(ex, db);
          const pk =
            Array.isArray(an.primarySubKeys) && an.primarySubKeys.length > 0
              ? an.primarySubKeys
              : getExercisePrimaryMuscleKeys(ex, db);
          if (
            pk.some((k) => k === 'back_lats' || k === 'back_mid' || k === 'back_lower') ||
            isRealBackPullExercise(ex, db)
          ) {
            excludedIds.add(ex.id);
          }
        }
        appliedFilters.push('Sırt ve çekiş hareketleri elendi');
      }
      if (/bilek|bileg/.test(clause)) {
        excludedKeywords.push(
          'pushup',
          'push_up',
          'sinav',
          'plank',
          'mountain_climber',
          'burpee',
          'handstand',
          'front_squat',
          'clean',
          'snatch',
          'curl',
          'dips'
        );
        appliedFilters.push('Bileğe aşırı baskı bindiren hareketler elendi');
      }
      if (/dirsek|dirseg|tenisci/.test(clause)) {
        excludedKeywords.push(
          'skullcrusher',
          'triceps',
          'curl',
          'pullup',
          'chinup',
          'dips',
          'pushup',
          'push_up',
          'sinav'
        );
        appliedFilters.push('Dirseğe yüksek yük bindiren hareketler elendi');
      }
      if (/boyun|boyn|servikal/.test(clause)) {
        excludedKeywords.push('shrug', 'overhead', 'arnold', 'crunch', 'situp', 'upright_row', 'handstand');
        appliedFilters.push('Boyun ve üst trapezi zorlayan hareketler elendi');
      }
      if (/ayak\s*bileg|topuk|asil/.test(clause)) {
        excludedKeywords.push('jump', 'sicra', 'burpee', 'high_knees', 'lunge', 'squat', 'calf', 'running', 'rope');
        appliedFilters.push('Ayak bileğine darbe bindiren hareketler elendi');
      }
      if (/kalca|kasik/.test(clause)) {
        excludedKeywords.push('squat', 'lunge', 'bulgarian', 'deadlift', 'rdl', 'swing', 'thruster', 'pistol');
        appliedFilters.push('Kalça ve kasığa derin yük bindiren hareketler elendi');
      }
      if (/hamile|gebe/.test(clause)) {
        preferredLevel = 'beginner';
        excludedKeywords.push(
          'burpee',
          'jump',
          'sicra',
          'crunch',
          'situp',
          'plank',
          'mountain_climber',
          'hollow',
          'snatch',
          'clean',
          'deadlift',
          'thruster',
          'running'
        );
        appliedFilters.push('Hamilelik güvenliği için yüksek darbeli ve yüzüstü/mekik hareketler elendi');
      }
      if (/zipla|sicra/.test(clause) || /sessiz|otel|komsu|apartman/.test(normRaw)) {
        excludedKeywords.push(
          'jump',
          'sicra',
          'zipla',
          'burpee',
          'high_knees',
          'jumping_jack',
          'rope',
          'skater',
          'squat_thrust',
          'mountain_climber',
          'running'
        );
        appliedFilters.push('Sessiz ve zıplamasız hareketler seçildi');
      }
      if (/denge|tek\s*bacak|yasli|65\s*yas|dusme/.test(clause)) {
        preferredLevel = 'beginner';
        excludedKeywords.push('single_leg', 'tek bacak', 'bulgarian', 'pistol', 'lunge', 'windmill', 'turkish_getup', 'skater');
        appliedFilters.push('Denge güvenliği için tek bacaklı hareketler elendi');
      }
      if (/tansiyon|hipertansiyon|bas\s*don|ikinma/.test(clause)) {
        preferredLevel = 'beginner';
        excludedKeywords.push(
          'bb_deadlift',
          'bb_back_squat',
          'snatch',
          'clean',
          'burpee',
          'thruster',
          'handstand',
          'decline',
          'overhead'
        );
        appliedFilters.push('Tansiyon güvenliği için aşırı ıkınma/baş üstü hareketler elendi');
      }
      if (/skolyoz|asimetrik/.test(clause)) {
        excludedKeywords.push(
          'single_arm',
          'tek kol',
          'suitcase',
          'windmill',
          'side_plank',
          'renegade',
          'gorilla',
          'bb_deadlift',
          'bb_back_squat',
          'overhead'
        );
        appliedFilters.push('Skolyoz güvenliği için asimetrik omurga yükleri elendi');
      }

      for (const ex of db) {
        const nameNorm = foldTrAscii(ex.name || '');
        const idClean = (ex.id || '').replace(/^(db|bb|bw|kb|mach|rb)_/, '').replace(/_/g, ' ');
        if (nameNorm.length > 5 && clause.includes(nameNorm)) {
          excludedIds.add(ex.id);
          excludedKeywords.push(ex.id);
          appliedFilters.push(`"${ex.name}" elendi`);
        } else if (idClean.length > 5 && clause.includes(idClean)) {
          excludedIds.add(ex.id);
          excludedKeywords.push(idClean);
          appliedFilters.push(`"${ex.name}" elendi`);
        }
      }
    }
  }

  if (excludedKeywords.length > 0) {
    for (const ex of db) {
      const nameNorm = foldTrAscii(ex.name || '');
      const idNorm = foldTrAscii(ex.id || '');
      const famNorm = foldTrAscii(getExerciseMovementFamily(ex));
      if (
        excludedKeywords.some((kw) => {
          const nkw = foldTrAscii(kw);
          return nkw.length >= 3 && (nameNorm.includes(nkw) || idNorm.includes(nkw) || famNorm.includes(nkw));
        })
      ) {
        excludedIds.add(ex.id);
      }
    }
  }

  const isExcludedOrNegated = (term: string) => {
    const nTerm = foldTrAscii(term);
    if (excludedKeywords.includes(nTerm) || excludedKeywords.includes(term)) return true;
    const guardPat = new RegExp(
      `${nTerm}\\w*(?:\\s+\\w+){0,3}\\s*(?:istemiyorum|agri|yapamiyorum|olmasin|onerme|dostu|yormadan|yorma|koru|hassas|fiti[gk]|sakat)`
    );
    return guardPat.test(normRaw);
  };
  if (!focusMuscles.includes('sırt') && /sirt|kanat|cekis/.test(normIntentRaw) && !isExcludedOrNegated('sirt')) {
    focusMuscles.push('sırt');
  }
  if (!focusMuscles.includes('kol') && /\bkol\b|biceps|triceps|pazu/.test(normIntentRaw) && !isExcludedOrNegated('kol')) {
    focusMuscles.push('kol');
  }
  if (!focusMuscles.includes('göğüs') && /gogus|chest/.test(normIntentRaw) && !isExcludedOrNegated('gogus')) {
    focusMuscles.push('göğüs');
  }
  if (!focusMuscles.includes('omuz') && /omuz|deltoid/.test(normIntentRaw) && !isExcludedOrNegated('omuz')) {
    focusMuscles.push('omuz');
  }
  if (!focusMuscles.includes('bacak') && /bacak|kalca|quad|glute/.test(normIntentRaw) && !isExcludedOrNegated('bacak')) {
    focusMuscles.push('bacak');
  }
  if (!focusMuscles.includes('core') && /karin|core|abs/.test(normIntentRaw) && !isExcludedOrNegated('karin')) {
    focusMuscles.push('core');
  }

  const funcWishNegated = /(fonksiyonel|functional|atletik|crossfit).*(istemiyorum|olmasın|önerme)/.test(raw);
  if (!funcWishNegated && /fonksiyonel|functional|atletik|crossfit|metcon|kettlebell\s+a[ğg][ıi]rl[ıi]kl[ıi]/i.test(currentIntentRaw)) {
    preferredDoctrine = /(sadece|tamamen|saf)\s+(fonksiyonel|functional)/i.test(currentIntentRaw)
      ? 'func_pure'
      : 'func_hybrid';
    appliedFilters.push('Fonksiyonel fitness ağırlıklı hareket seçimi uygulandı');
  } else if (
    !preferredDoctrine &&
    /kondisyon\s*(a[ğg][ıi]rl[ıi]kl[ıi]|odakl[ıi])|hiit|nab[ıi]z\s*y[üu]ksek|metabolik/i.test(currentIntentRaw) &&
    !/(kondisyon|hiit).*(istemiyorum|olmasın|önerme)/.test(raw)
  ) {
    preferredDoctrine = 'func_hybrid';
    appliedFilters.push('Kondisyon ağırlıklı hareket seçimi uygulandı');
  } else if (
    !preferredDoctrine &&
    /dengeli|yar[ıi]\s*yar[ıi]ya|hem\s*kas\s*hem\s*(kondisyon|fonksiyonel)/i.test(currentIntentRaw)
  ) {
    preferredDoctrine = 'balanced_hybrid';
    appliedFilters.push('Dengeli kas ve fonksiyonel dağılım uygulandı');
  } else if (
    !preferredDoctrine &&
    /saf\s*kas|bodybuilding|v[üu]cut\s*geli[şs]tirme|hipertrofi\s*odakl[ıi]/i.test(currentIntentRaw)
  ) {
    preferredDoctrine = 'bb_pure';
    appliedFilters.push('Saf kas geliştirme hareket seçimi uygulandı');
  }

  if (
    wantsMissingMuscles &&
    preferredDoctrine &&
    !/fonksiyonel|functional|atletik|crossfit|metcon|hiit|saf\s*kas/i.test(currentIntentRaw)
  ) {
    preferredDoctrine = null;
  }

  const wordNumMap: Record<string, string> = {
    bir: '1',
    iki: '2',
    üç: '3',
    uc: '3',
    dört: '4',
    dort: '4',
    beş: '5',
    bes: '5',
    altı: '6',
    alti: '6',
  };
  const mixBucketSpecs = [
    { bucket: 'functional', label: 'Fonksiyonel', pat: 'fonksiyonel(?:\\s+fitness)?|functional(?:\\s+fitness)?|atletik|crossfit|metcon' },
    { bucket: 'isolation', label: 'İzole', pat: 'izole|izolasyon|isolation' },
    { bucket: 'compound', label: 'Bileşik', pat: 'bileşik|bilesik|compound|temel\\s+hareket|ana\\s+hareket' },
    { bucket: 'conditioning', label: 'Kondisyon', pat: 'kondisyon|kardiyo|hiit|metabolik' },
    { bucket: 'chest', label: 'Göğüs', pat: 'göğüs|gogus|chest' },
    { bucket: 'back', label: 'Sırt', pat: 'sırt|sirt|kanat|back' },
    { bucket: 'shoulders', label: 'Omuz', pat: 'omuz|deltoid|shoulder' },
    { bucket: 'biceps', label: 'Biceps', pat: 'biceps|pazu|ön\\s*kol' },
    { bucket: 'triceps', label: 'Triceps', pat: 'triceps|arka\\s*kol' },
    { bucket: 'arms', label: 'Kol', pat: 'kol|arms?' },
    { bucket: 'legs', label: 'Bacak', pat: 'bacak|kalça|kalca|quad|hamstring|glute|legs?' },
    { bucket: 'core', label: 'Karın', pat: 'karın|karin|core|abs' },
  ];
  const allMixPat = mixBucketSpecs.map((s) => s.pat).join('|');
  const normMixText = currentIntentRaw.replace(
    new RegExp(`\\b(bir|iki|üç|uc|dört|dort|beş|bes|altı|alti)\\b(?=\\s+(?:tane\\s+|adet\\s+)?(?:${allMixPat})\\b)`, 'gi'),
    (m) => wordNumMap[m.toLowerCase()] || m
  );
  const localMixMap = new Map<string, WishExerciseMixItem>();
  const mixRegex = new RegExp(
    `(\\d+)\\s*(?:tane|adet)?\\s+(${allMixPat})(?:\\s+hareket(?:i|leri)?)?(?=\\s|$|[,.;+])`,
    'gi'
  );
  let mixMatch: RegExpExecArray | null;
  while ((mixMatch = mixRegex.exec(normMixText)) !== null) {
    const cnt = Number.parseInt(mixMatch[1]!, 10);
    if (!Number.isFinite(cnt) || cnt < 1 || cnt > 12) continue;
    const token = String(mixMatch[2] || '').trim();
    const afterSnippet = normMixText.slice(
      mixMatch.index,
      Math.min(normMixText.length, mixMatch.index + mixMatch[0].length + 24)
    );
    if (/(olmasın|istemiyorum|hariç|çıkar|kaldır)/.test(afterSnippet)) continue;
    const matchedSpec = mixBucketSpecs.find((sp) => new RegExp(`^(?:${sp.pat})$`, 'i').test(token));
    if (matchedSpec) {
      const prev = localMixMap.get(matchedSpec.bucket);
      if (prev) prev.count = Math.min(12, prev.count + cnt);
      else localMixMap.set(matchedSpec.bucket, { bucket: matchedSpec.bucket, count: cnt, label: matchedSpec.label });
    }
  }
  if (localMixMap.size > 0) {
    exerciseMix = Array.from(localMixMap.values());
  }
  if (exerciseMix.length > 0) {
    appliedFilters.push(`Özel oran: ${exerciseMix.map((m) => `${m.count} ${m.label}`).join(' + ')}`);
  }

  const missingCatalogRequests: string[] = [];
  const popularMissingSpecs = [
    { pat: /\bhip\s*thrust\b/, label: 'Hip Thrust' },
    { pat: /\bleg\s*press\b/, label: 'Leg Press' },
    { pat: /\bcable\s*fly\b/, label: 'Cable Fly' },
    { pat: /\bhack\s*squat\b/, label: 'Hack Squat' },
    { pat: /\bpreacher\s*curl\b/, label: 'Preacher Curl' },
    { pat: /\bsmith\s*machine\b/, label: 'Smith Machine' },
    { pat: /\bt-?bar\s*row\b/, label: 'T-Bar Row' },
  ];
  for (const sp of popularMissingSpecs) {
    if (sp.pat.test(normRaw)) {
      const existsInDb = db.some(
        (ex) =>
          foldTrAscii(ex.name || '').includes(sp.label.toLowerCase()) ||
          foldTrAscii(ex.id || '').includes(sp.label.toLowerCase().replace(/[\s-]+/g, '_'))
      );
      if (!existsInDb) {
        missingCatalogRequests.push(sp.label);
        appliedFilters.push(`${sp.label} havuzda bulunmadığı için aynı kas grubundan alternatif seçildi`);
      }
    }
  }

  return {
    excludedIds,
    excludedKeywords: [...new Set(excludedKeywords)],
    focusMuscles,
    appliedFilters: Array.from(new Set(appliedFilters)),
    preferredDoctrine,
    preferredLevel,
    preferredGoal,
    exerciseMix,
    referencesPrevWorkout,
    wantsMissingMuscles,
    explicitFocusMuscles: [...new Set(focusMuscles)],
    mandatoryFocus,
    isOffTopicQuery,
    wantsMobilityOnly,
    wantsWeeklyPlan,
    requestedWeeklyDays,
    requestedWeeklyTemplateKey,
    requestedWeeklyDayIndices,
    wantsExplicitCardio,
    wantsRepeatPrevWorkout,
    missingCatalogRequests,
  };
}

export interface MuscleContextInput {
  history?: readonly WorkoutLogRecord[];
  virtualLogs?: readonly WorkoutLogRecord[];
  referenceTimeMs?: number;
  includePrecheck?: boolean;
  precheckFatigue?: 'none' | 'legs' | 'upper' | 'back';
  weeklySchedule?: Readonly<Record<string, { rest?: boolean; primarySubKeys?: string[]; exercises?: unknown[]; customWorkout?: { exercises?: unknown[] } } | null | undefined>>;
  dateSchedule?: Readonly<Record<string, { rest?: boolean; primarySubKeys?: string[]; exercises?: unknown[]; customWorkout?: { exercises?: unknown[] } } | null | undefined>>;
  catalog?: readonly CatalogExercise[];
}

export interface MuscleRecoveryContext {
  referenceTimeMs: number;
  usedExerciseIds: Set<string>;
  cooldown3dIds: Set<string>;
  thisWeekExerciseIds: Set<string>;
  recent14dExerciseIds: Set<string>;
  lastSessionExerciseIds: Set<string>;
  lastSessionFamilies: Set<string>;
  lastSessionSubKeys: Set<string>;
  lastSessionSubKeys31: Set<string>;
  adjacentPrevDaySubKeys31: Set<string>;
  prev48hPrimarySubKeys31: Set<string>;
  lastSessionMuscleSets: Record<string, number>;
  thisWeekMuscleSets: Record<string, number>;
  thisWeekSubKey31Sets: Record<string, number>;
  granularSets7d: Record<string, number>;
  directPrimaryMuscleSets7d: Record<string, number>;
  lastSessionHadSpinalHinge: boolean;
  overusedExerciseIds30d: Set<string>;
  subKeyVolume: Record<string, number>;
  subKey31Sets7d: Record<string, number>;
  subKey31Sets30d: Record<string, number>;
  subKey31Fatigue: Record<string, number>;
  deficitSubKeys31: Set<string>;
  saturatedSubKeys31: Set<string>;
  usedFinishers: Set<string>;
  fatiguedSubKeys48h: Set<string>;
  fatiguedMuscles48h: string[];
  hadSpinalHinge48h: boolean;
  lastSessionTitle: string;
  lastSessionHoursAgo: number | null;
  neglectedMuscles7d: string[];
  neglectedMuscles30d: string[];
  saturatedMuscles7d: string[];
  saturatedFocusKeys: string[];
  deficitFocusKeys: string[];
  deficitSubKeys: Set<string>;
  totalSessionsLastWeek: number;
  totalStrengthSessionsLastWeek: number;
  totalSessionsMonth: number;
  // Weekly chaining metadata
  hasTimeTravelContext?: boolean;
  dayOrderIndex?: number;
  isConsecutiveWithPrevDay?: boolean;
  prevGeneratedDayMuscles?: string[];
  prevGeneratedDaySubKeys?: Set<string>;
  prevGeneratedDaySubKeys31?: Set<string>;
  prevGeneratedDayFamilies?: Set<string>;
  prevGeneratedDayHadSpinalHinge?: boolean;
}

export function getRecentAndScheduledMuscleContext(
  options: MuscleContextInput = {}
): MuscleRecoveryContext {
  const defaultNowMs = options.referenceTimeMs ?? Date.now();
  const refMs =
    options.referenceTimeMs !== undefined && Number.isFinite(Number(options.referenceTimeMs))
      ? Number(options.referenceTimeMs)
      : defaultNowMs;
  const nowObj = new Date(refMs);
  const nowMs = nowObj.getTime();
  const virtualLogs = Array.isArray(options.virtualLogs) ? options.virtualLogs : [];
  const includePrecheck =
    options.includePrecheck !== undefined ? Boolean(options.includePrecheck) : true;
  const db = getV1OrderedCatalog(options.catalog);

  const usedExerciseIds = new Set<string>();
  const cooldown3dIds = new Set<string>();
  const thisWeekExerciseIds = new Set<string>();
  const recent14dExerciseIds = new Set<string>();
  const lastSessionExerciseIds = new Set<string>();
  const lastSessionFamilies = new Set<string>();
  const overusedExerciseIds30d = new Set<string>();
  const subKeyVolume: Record<string, number> = {};
  const usedFinishers = new Set<string>();
  const fatiguedSubKeys48h = new Set<string>();
  const lastSessionSubKeys = new Set<string>();
  const deficitSubKeys = new Set<string>();
  const exFreq30d: Record<string, number> = {};

  const subKey31Sets7d: Record<string, number> = {};
  const subKey31Sets30d: Record<string, number> = {};
  const subKey31Fatigue: Record<string, number> = {};
  const thisWeekSubKey31Sets: Record<string, number> = {};
  const lastSessionSubKey31Sets: Record<string, number> = {};
  const lastSessionSubKeys31 = new Set<string>();
  const adjacentPrevDaySubKeys31 = new Set<string>();
  const prev48hPrimarySubKeys31 = new Set<string>();
  const deficitSubKeys31 = new Set<string>();
  const saturatedSubKeys31 = new Set<string>();

  const refYmd = toLocalYmdString(nowObj);
  const yesterdayRefObj = new Date(
    nowObj.getFullYear(),
    nowObj.getMonth(),
    nowObj.getDate() - 1,
    12,
    0,
    0,
    0
  );
  const yesterdayYmd = toLocalYmdString(yesterdayRefObj);

  const muscleSets48h: Record<string, number> = {};
  const muscleSets7d: Record<string, number> = {};
  const muscleSets14d: Record<string, number> = {};
  const muscleSets30d: Record<string, number> = {};
  const lastSessionMuscleSets: Record<string, number> = {};
  const thisWeekMuscleSets: Record<string, number> = {};
  const granularSets48h: Record<string, number> = {};
  const granularSets7d: Record<string, number> = {};
  const granularSets30d: Record<string, number> = {};
  const granularLastSessionSets: Record<string, number> = {};
  const directPrimaryMuscleSets7d: Record<string, number> = {};

  let calvesSets48h = 0;
  let calvesSets7d = 0;
  let calvesSets30d = 0;

  let hadSpinalHinge48h = false;
  let lastSessionHadSpinalHinge = false;
  let lastSessionTitle = '';
  let lastSessionHoursAgo: number | null = null;
  let totalSessionsLastWeek = 0;
  let totalStrengthSessionsLastWeek = 0;
  let totalSessionsMonth = 0;

  const mapAcademicToContextMuscle = (mName: string) => {
    if (!mName) return 'Genel';
    const s = String(mName).trim();
    if (['Ön Bacak', 'Arka Bacak', 'Glute', 'Kalf', 'Bacak', 'Kalça'].includes(s)) return 'Bacak';
    if (['Biceps', 'Ön Kol/Biceps', 'Ön Kol'].includes(s)) return 'Ön Kol/Biceps';
    if (['Triceps', 'Arka Kol/Triceps', 'Arka Kol'].includes(s)) return 'Arka Kol/Triceps';
    if (['Karın', 'Core', 'Karın/Core'].includes(s)) return 'Karın/Core';
    if (['Göğüs', 'Sırt', 'Omuz'].includes(s)) return s;
    const low = normSearchText(s);
    if (low.includes('bacak') || low.includes('quad') || low.includes('hamstring') || low.includes('glute') || low.includes('kalca') || low.includes('kalf')) return 'Bacak';
    if (low.includes('biceps') || low.includes('on kol') || low.includes('pazu')) return 'Ön Kol/Biceps';
    if (low.includes('triceps') || low.includes('arka kol')) return 'Arka Kol/Triceps';
    if (low.includes('gogus') || low.includes('chest') || low.includes('pectoral')) return 'Göğüs';
    if (low.includes('sirt') || low.includes('kanat') || low.includes('lat') || low.includes('trapez') || low.includes('rhomboid')) return 'Sırt';
    if (low.includes('omuz') || low.includes('deltoid')) return 'Omuz';
    if (low.includes('karin') || low.includes('core') || low.includes('oblik') || low.includes('abs')) return 'Karın/Core';
    return s;
  };

  const mapAcademicToGranularMuscle = (mName: string) => {
    if (!mName) return 'Genel';
    const s = String(mName).trim();
    if (s === 'Ön Bacak') return 'Ön Bacak';
    if (s === 'Arka Bacak') return 'Arka Bacak';
    if (s === 'Glute' || s === 'Kalça') return 'Kalça';
    if (s === 'Kalf') return 'Kalf';
    if (s === 'Biceps' || s === 'Ön Kol/Biceps' || s === 'Ön Kol') return 'Ön Kol/Biceps';
    if (s === 'Triceps' || s === 'Arka Kol/Triceps' || s === 'Arka Kol') return 'Arka Kol/Triceps';
    if (s === 'Karın' || s === 'Core' || s === 'Karın/Core') return 'Karın/Core';
    if (s === 'Göğüs' || s === 'Sırt' || s === 'Omuz') return s;
    const low = normSearchText(s);
    if (low.includes('on bacak') || low.includes('quad')) return 'Ön Bacak';
    if (low.includes('arka bacak') || low.includes('hamstring')) return 'Arka Bacak';
    if (low.includes('glute') || low.includes('kalca')) return 'Kalça';
    if (low.includes('kalf') || low.includes('calves') || low.includes('baldir')) return 'Kalf';
    if (low.includes('biceps') || low.includes('on kol') || low.includes('pazu')) return 'Ön Kol/Biceps';
    if (low.includes('triceps') || low.includes('arka kol')) return 'Arka Kol/Triceps';
    if (low.includes('gogus') || low.includes('chest') || low.includes('pectoral')) return 'Göğüs';
    if (low.includes('sirt') || low.includes('kanat') || low.includes('lat') || low.includes('trapez') || low.includes('rhomboid')) return 'Sırt';
    if (low.includes('omuz') || low.includes('deltoid')) return 'Omuz';
    if (low.includes('karin') || low.includes('core') || low.includes('oblik') || low.includes('abs')) return 'Karın/Core';
    return s;
  };

  const resolveDbExercise = (exItem: Record<string, unknown>): BiomechExerciseLike => {
    const rawId = String(exItem.id || exItem.exId || '').trim();
    if (rawId) {
      const byId = db.find((e) => e.id === rawId);
      if (byId) return byId;
    }
    const cleanName = normSearchText(exItem.name || rawId);
    if (!cleanName) return exItem as unknown as BiomechExerciseLike;
    const cleanBase = cleanName.split('(')[0]!.trim();
    return (
      db.find((e) => normSearchText(e.id) === cleanName || normSearchText(e.name) === cleanName) ??
      db.find((e) => {
        const en = normSearchText(e.name);
        const eb = en.split('(')[0]!.trim();
        return cleanBase.length >= 4 && (en.includes(cleanBase) || (eb.length >= 4 && cleanName.includes(eb)));
      }) ??
      (exItem as unknown as BiomechExerciseLike)
    );
  };

  const recordExObj = (
    exItem: Record<string, unknown>,
    weightFactor = 1,
    is48h = false,
    isThisWeek = false,
    isLatest = false
  ) => {
    const dbEx = resolveDbExercise(exItem);
    const canonicalId = dbEx.id || String(exItem.id || exItem.exId || '');
    if (canonicalId && !exItem.isInterSetExtra) {
      if (isThisWeek || is48h || weightFactor >= 2) {
        usedExerciseIds.add(canonicalId);
      } else {
        recent14dExerciseIds.add(canonicalId);
      }
      if (isThisWeek) thisWeekExerciseIds.add(canonicalId);
      if (isLatest) lastSessionExerciseIds.add(canonicalId);
    }
    if (typeof exItem.id === 'string' && !exItem.isInterSetExtra && (isThisWeek || is48h || weightFactor >= 2)) {
      usedExerciseIds.add(exItem.id);
    }
    const fam = getExerciseMovementFamily(dbEx);
    if (fam && isLatest && !exItem.isInterSetExtra) {
      lastSessionFamilies.add(fam);
    }
    const primaryBroad = new Set(getExercisePrimaryMuscleKeys(dbEx, db));
    const covered = getExerciseCoveredSubKeys(dbEx, db);
    for (const sk of covered) {
      const isPrim = primaryBroad.size === 0 || primaryBroad.has(sk);
      const effW = isPrim ? weightFactor : Math.round(weightFactor * 0.35 * 10) / 10;
      subKeyVolume[sk] = (subKeyVolume[sk] || 0) + effW;
      if (is48h && isPrim) fatiguedSubKeys48h.add(sk);
      if (isLatest && isPrim) lastSessionSubKeys.add(sk);
    }
    if (isSpinalAxialLoadedExercise(dbEx, db)) {
      if (is48h) hadSpinalHinge48h = true;
      if (isLatest) lastSessionHadSpinalHinge = true;
    }
  };

  const realLogs = Array.isArray(options.history) ? options.history : [];
  const combinedLogs = virtualLogs.length > 0 ? [...realLogs, ...virtualLogs] : [...realLogs];

  const todayDayIdx = nowObj.getDay();
  const diffToMonday = todayDayIdx === 0 ? -6 : 1 - todayDayIdx;
  const mondayOfThisWeek = new Date(nowObj);
  mondayOfThisWeek.setHours(0, 0, 0, 0);
  mondayOfThisWeek.setDate(nowObj.getDate() + diffToMonday);

  const ms7d = 7 * 24 * 60 * 60 * 1000;
  const ms14d = 14 * 24 * 60 * 60 * 1000;
  const ms30d = 30 * 24 * 60 * 60 * 1000;

  const parsedLogs = combinedLogs
    .map((lg) => ({ log: lg, dateObj: parseWorkoutLogDateLocal(lg, nowMs) }))
    .filter(
      (item): item is { log: WorkoutLogRecord & { isVirtualPlanned?: boolean }; dateObj: Date } =>
        Boolean(item.log && item.log.deleted !== true && item.dateObj && !Number.isNaN(item.dateObj.getTime()) && item.dateObj.getTime() <= nowMs + 60_000)
    )
    .sort((a, b) => b.dateObj.getTime() - a.dateObj.getTime());

  if (parsedLogs.length > 0) {
    const latestItem = parsedLogs[0]!;
    const diffH = Math.max(0, (nowMs - latestItem.dateObj.getTime()) / (1000 * 60 * 60));
    lastSessionHoursAgo = Math.round(diffH);
    lastSessionTitle =
      latestItem.log.program || latestItem.log.title || latestItem.log.workoutName || 'Son Antrenman';
  }

  parsedLogs.forEach((item, logIdx) => {
    const log = item.log as WorkoutLogRecord & {
      isVirtualPlanned?: boolean;
      estimatedDurationMin?: number;
      isHighIntensityOverload?: boolean;
    };
    const dObj = item.dateObj;
    const logTs = dObj.getTime();
    const ageMs = Math.max(0, nowMs - logTs);
    if (ageMs > ms30d) return;

    const isLatestLog = logIdx === 0;
    const isThisCalendarWeek = dObj >= mondayOfThisWeek;
    const isWithin14d = ageMs <= ms14d;
    const isWithin7d = ageMs <= ms7d || isThisCalendarWeek;
    if (!log.isVirtualPlanned) {
      totalSessionsMonth++;
      if (isWithin7d) totalSessionsLastWeek++;
    }
    if (!Array.isArray(log.exercises)) return;

    const rpeMatch = log.rpe !== undefined && log.rpe !== null ? String(log.rpe).match(/(\d+(?:\.\d+)?)/) : null;
    const sessionRpe = rpeMatch ? Number.parseFloat(rpeMatch[1]!) : null;
    const logDurMin =
      Number(log.estimatedDurationMin || log.duration) ||
      (Number(log.durationSecs) ? Math.round(Number(log.durationSecs) / 60) : 0);
    const totalLogSets =
      Number(log.totalSetsCompleted) ||
      log.exercises.reduce(
        (sum, exItem) =>
          sum +
          (Number(exItem?.completedSetsCount) || (Array.isArray(exItem?.sets) ? exItem.sets.length : 0)),
        0
      );
    const isLogHighIntensityOverload = Boolean(
      !log.isCardioActivity && (log.isHighIntensityOverload || logDurMin >= 65 || totalLogSets >= 24)
    );
    const sessionPrimarySetsByPk: Record<string, number> = {};
    let logHasStrengthExercise = false;

    const hasAnyExplicitCompleted = log.exercises.some(
      (e) =>
        (e && e.completedSetsCount !== undefined && Number(e.completedSetsCount) > 0) ||
        (e && Array.isArray(e.sets) && e.sets.some((s) => s && s.completed))
    );

    for (const ex of log.exercises) {
      if (!ex) continue;
      if (hasAnyExplicitCompleted) {
        const explicitZero =
          (ex.completedSetsCount !== undefined &&
            ex.completedSetsCount !== null &&
            Number(ex.completedSetsCount) === 0) ||
          (Array.isArray(ex.sets) && ex.sets.length > 0 && ex.sets.every((s) => s && s.completed === false));
        if (explicitZero) continue;
      }

      const dbEx = resolveDbExercise(ex as unknown as Record<string, unknown>);
      const exId = dbEx.id || ex.id || ex.exId || ex.name || '';
      const ageHours = ageMs / (1000 * 60 * 60);
      if (exId && !ex.isInterSetExtra && (logIdx < 3 || ageHours <= 72)) {
        cooldown3dIds.add(exId);
      }
      if (exId && !log.isVirtualPlanned && !ex.isInterSetExtra) {
        exFreq30d[exId] = (exFreq30d[exId] || 0) + 1;
        if (exFreq30d[exId]! >= 3) overusedExerciseIds30d.add(exId);
      }

      const exMode = getExerciseMetricMode(dbEx, db);
      const isCardioOnlyEx =
        dbEx.category === 'cardio' || dbEx.id === 'bw_jump_rope' || exMode === 'cardio_min';
      if (!isCardioOnlyEx) logHasStrengthExercise = true;

      const spec = resolveExerciseBiomechanics(
        ex.name || dbEx.name || '',
        ex.muscle || dbEx.muscle || '',
        ex.category || dbEx.category || '',
        dbEx.id || ex.id || '',
        db
      );
      const rawPrimName = spec.primary || ex.muscle || dbEx.muscle || 'Genel';
      const primName = mapAcademicToContextMuscle(rawPrimName);
      const granPrimName = mapAcademicToGranularMuscle(rawPrimName);

      const cSets =
        ex.completedSetsCount !== undefined && ex.completedSetsCount !== null
          ? Number(ex.completedSetsCount)
          : Array.isArray(ex.sets)
            ? ex.sets.filter((s) => s && s.completed).length
            : Number(ex.sets) || 3;
      const setsCount = cSets > 0 ? cSets : 3;

      const isSpinalEx = isSpinalAxialLoadedExercise(dbEx, db);
      if (isSpinalEx && ageHours <= 60 && !ex.isInterSetExtra) {
        hadSpinalHinge48h = true;
      }

      let hadSetDropOff = false;
      if (Array.isArray(ex.sets) && ex.sets.length >= 2) {
        const compSets = ex.sets.filter(
          (st) =>
            st &&
            st.completed !== false &&
            (Number(st.reps) > 0 || Number(st.weight) > 0 || Number(st.durationSec) > 0)
        );
        if (compSets.length >= 2) {
          if (exMode === 'time_sec') {
            const firstSec = Number(compSets[0]!.durationSec || compSets[0]!.reps) || 0;
            const lastSec =
              Number(compSets[compSets.length - 1]!.durationSec || compSets[compSets.length - 1]!.reps) || 0;
            if (firstSec > 0 && lastSec > 0 && firstSec - lastSec >= 10 && lastSec <= firstSec * 0.75) {
              hadSetDropOff = true;
            }
          } else {
            const firstW = Number(compSets[0]!.weight) || 0;
            const lastW = Number(compSets[compSets.length - 1]!.weight) || 0;
            const firstR = Number(compSets[0]!.reps) || 0;
            const lastR = Number(compSets[compSets.length - 1]!.reps) || 0;
            if ((firstW > 0 && lastW > 0 && lastW < firstW) || (lastW <= firstW && firstR > 0 && lastR > 0 && lastR <= firstR - 2)) {
              hadSetDropOff = true;
            }
          }
        }
      }

      let baseRecoveryHours = 42;
      if (primName === 'Karın/Core' || primName === 'Ön Kol/Biceps' || rawPrimName === 'Kalf') {
        baseRecoveryHours = 34;
      } else if (primName === 'Bacak') {
        baseRecoveryHours = 44;
      }
      if (isSpinalEx) baseRecoveryHours += 4;
      if (spec.lengthened) baseRecoveryHours += 4;
      if (hadSetDropOff) baseRecoveryHours += 6;

      let setTutSec = 0;
      if (Array.isArray(ex.sets) && ex.sets.some((st) => st && (st.durationSec || (exMode === 'time_sec' && st.reps)))) {
        setTutSec = ex.sets.reduce(
          (s, st) => s + Math.min(90, Number(st && (st.durationSec || (exMode === 'time_sec' ? st.reps : 0))) || 0),
          0
        );
      }
      let telemetryTutSec = 0;
      if (ex.healthTelemetry) {
        const rawTut = Number(ex.healthTelemetry.totalTimeUnderTensionSec || ex.healthTelemetry.timeUnderTensionSec || 0);
        telemetryTutSec = Math.min(setsCount * 75, rawTut);
      }
      const tutSec = Math.max(setTutSec, telemetryTutSec);
      if (!ex.isInterSetExtra) {
        if (tutSec >= 200) baseRecoveryHours += 4;
        else if (tutSec >= 120) baseRecoveryHours += 2;
      }

      const exPeakHr = Number(
        ex.healthTelemetry?.maxHeartrate || log.healthSummary?.heartrateMax || 0
      );
      const exAvgHr = Number(
        ex.healthTelemetry?.avgHeartrate || log.healthSummary?.heartrateAvg || 0
      );
      if (exPeakHr >= 165 || exAvgHr >= 145) baseRecoveryHours += 4;
      else if (exPeakHr >= 150 || exAvgHr >= 135) baseRecoveryHours += 2;

      if (sessionRpe !== null) {
        if (sessionRpe >= 9.5) baseRecoveryHours += 6;
        else if (sessionRpe >= 8.5) baseRecoveryHours += 4;
        else if (sessionRpe <= 6.5) baseRecoveryHours -= 4;
      }
      if (setsCount >= 5) baseRecoveryHours += 4;
      else if (setsCount === 4) baseRecoveryHours += 2;
      if (isLogHighIntensityOverload) baseRecoveryHours += 8;

      if (ex.isInterSetExtra || setsCount <= 1) {
        baseRecoveryHours = Math.round(baseRecoveryHours * 0.55);
      }
      baseRecoveryHours = Math.max(24, Math.min(isLogHighIntensityOverload ? 68 : 62, baseRecoveryHours));

      const fatigueDecay =
        ageHours < baseRecoveryHours ? Math.max(0, 1 - Math.pow(ageHours / baseRecoveryHours, 1.35)) : 0;
      const isCurrentlyFatiguedByEx = fatigueDecay >= 0.25 || (isLatestLog && ageHours <= 60 && hadSetDropOff);

      const subKeyWeight = isCurrentlyFatiguedByEx
        ? Math.round((8 + fatigueDecay * 8) * 10) / 10
        : isWithin7d
          ? isThisCalendarWeek
            ? 5
            : 2.5
          : isWithin14d
            ? 0.6
            : 0;

      if (subKeyWeight > 0) {
        recordExObj(ex as unknown as Record<string, unknown>, subKeyWeight, isCurrentlyFatiguedByEx, isThisCalendarWeek, isLatestLog);
      }

      const anat = getExerciseAnatomy(dbEx, db);
      const p31 =
        Array.isArray(anat.primarySubKeys) && anat.primarySubKeys.length > 0
          ? anat.primarySubKeys
          : getExercisePrimaryMuscleKeys(dbEx, db);
      const s31 = Array.isArray(anat.secondarySubKeys) ? anat.secondarySubKeys : [];
      const p31Set = new Set(p31);
      const isExTrueOverload =
        (sessionRpe !== null && sessionRpe >= 9) ||
        setsCount >= 5 ||
        hadSetDropOff ||
        isLogHighIntensityOverload;

      for (const pk of p31) {
        subKey31Sets30d[pk] = (subKey31Sets30d[pk] || 0) + setsCount;
        if (isWithin7d) subKey31Sets7d[pk] = (subKey31Sets7d[pk] || 0) + setsCount;
        if (isThisCalendarWeek) thisWeekSubKey31Sets[pk] = (thisWeekSubKey31Sets[pk] || 0) + setsCount;
        if (fatigueDecay > 0) subKey31Fatigue[pk] = (subKey31Fatigue[pk] || 0) + setsCount * fatigueDecay;
        if (isLatestLog && ageHours <= 60 && hadSetDropOff) {
          subKey31Fatigue[pk] = (subKey31Fatigue[pk] || 0) + 1.4;
          fatiguedSubKeys48h.add(SUB31_BROAD_LOOKUP[pk] || pk);
        }
        if (!ex.isInterSetExtra) {
          sessionPrimarySetsByPk[pk] = (sessionPrimarySetsByPk[pk] || 0) + setsCount;
          const dYmd = toLocalYmdString(dObj);
          const isAdjacentDay = dYmd === yesterdayYmd || dYmd === refYmd || (ageHours >= 0 && ageHours <= 34);
          if (isAdjacentDay) {
            adjacentPrevDaySubKeys31.add(pk);
          } else if (ageHours > 34 && ageHours < 46) {
            if (isExTrueOverload || sessionPrimarySetsByPk[pk]! >= 5) {
              adjacentPrevDaySubKeys31.add(pk);
            }
            prev48hPrimarySubKeys31.add(pk);
          } else if (ageHours >= 46 && ageHours <= 60) {
            prev48hPrimarySubKeys31.add(pk);
          }
        }
        if (isLatestLog && !ex.isInterSetExtra) {
          lastSessionSubKeys31.add(pk);
          lastSessionSubKey31Sets[pk] = (lastSessionSubKey31Sets[pk] || 0) + setsCount;
        }
      }
      for (const sk of s31) {
        if (p31Set.has(sk)) continue;
        const secVal = Math.round(setsCount * 0.35 * 100) / 100;
        subKey31Sets30d[sk] = (subKey31Sets30d[sk] || 0) + secVal;
        if (isWithin7d) subKey31Sets7d[sk] = (subKey31Sets7d[sk] || 0) + secVal;
        if (isThisCalendarWeek) thisWeekSubKey31Sets[sk] = (thisWeekSubKey31Sets[sk] || 0) + secVal;
        if (fatigueDecay > 0) subKey31Fatigue[sk] = (subKey31Fatigue[sk] || 0) + secVal * fatigueDecay * 0.65;
        if (isLatestLog && !ex.isInterSetExtra) {
          lastSessionSubKey31Sets[sk] = (lastSessionSubKey31Sets[sk] || 0) + secVal;
        }
      }

      const hitsCalvesPrimary =
        !isCardioOnlyEx &&
        (rawPrimName === 'Kalf' || p31.some((k) => k === 'calves_gastroc' || k === 'calves_soleus'));
      const hitsCalvesSecondary =
        !isCardioOnlyEx &&
        !hitsCalvesPrimary &&
        s31.some((k) => k === 'calves_gastroc' || k === 'calves_soleus');
      if (hitsCalvesPrimary || hitsCalvesSecondary) {
        const cVal = hitsCalvesPrimary ? setsCount : Math.round(setsCount * 0.35 * 10) / 10;
        calvesSets30d += cVal;
        if (isWithin7d) calvesSets7d += cVal;
        if (fatigueDecay > 0) calvesSets48h += cVal * (hitsCalvesPrimary ? fatigueDecay : fatigueDecay * 0.6);
      }

      const addMuscleVolume = (
        mKey: string | null,
        val: number,
        mFatigueDecay: number,
        gKey: string | null = null,
        isDirectPrimary = false
      ) => {
        if (mKey && val > 0) {
          muscleSets30d[mKey] = (muscleSets30d[mKey] || 0) + val;
          if (isWithin14d) muscleSets14d[mKey] = (muscleSets14d[mKey] || 0) + val;
          if (isWithin7d) muscleSets7d[mKey] = (muscleSets7d[mKey] || 0) + val;
          if (mFatigueDecay > 0) {
            muscleSets48h[mKey] = (muscleSets48h[mKey] || 0) + val * mFatigueDecay;
          }
          if (isLatestLog) lastSessionMuscleSets[mKey] = (lastSessionMuscleSets[mKey] || 0) + val;
          if (isThisCalendarWeek) thisWeekMuscleSets[mKey] = (thisWeekMuscleSets[mKey] || 0) + val;
        }
        if (gKey && val > 0 && !(gKey === 'Kalf' && isCardioOnlyEx)) {
          granularSets30d[gKey] = (granularSets30d[gKey] || 0) + val;
          if (isWithin7d) {
            granularSets7d[gKey] = (granularSets7d[gKey] || 0) + val;
            if (isDirectPrimary) {
              directPrimaryMuscleSets7d[gKey] = (directPrimaryMuscleSets7d[gKey] || 0) + val;
            }
          }
          if (mFatigueDecay > 0) granularSets48h[gKey] = (granularSets48h[gKey] || 0) + val * mFatigueDecay;
          if (isLatestLog) granularLastSessionSets[gKey] = (granularLastSessionSets[gKey] || 0) + val;
        }
      };

      addMuscleVolume(primName, setsCount, fatigueDecay, granPrimName, true);

      const countedContextPrimaries = new Set([primName]);
      const countedGranularPrimaries = new Set([granPrimName]);
      if (Array.isArray(spec.extraPrimaries)) {
        for (const extraRaw of spec.extraPrimaries) {
          const extraMapped = mapAcademicToContextMuscle(extraRaw);
          const extraGran = mapAcademicToGranularMuscle(extraRaw);
          const mTarget = extraMapped && !countedContextPrimaries.has(extraMapped) ? extraMapped : null;
          const gTarget = extraGran && !countedGranularPrimaries.has(extraGran) ? extraGran : null;
          if (mTarget) countedContextPrimaries.add(mTarget);
          if (gTarget) countedGranularPrimaries.add(gTarget);
          if (mTarget || gTarget) {
            addMuscleVolume(mTarget, setsCount, fatigueDecay, gTarget, true);
          }
        }
      }

      if (spec.sec && typeof spec.sec === 'object') {
        for (const [secRaw, factor] of Object.entries(spec.sec)) {
          const secMapped = mapAcademicToContextMuscle(secRaw);
          const secGranMapped = mapAcademicToGranularMuscle(secRaw);
          const secSets = Math.round(setsCount * (Number(factor) || 0.35) * 10) / 10;
          const mTarget = secMapped && !countedContextPrimaries.has(secMapped) ? secMapped : null;
          const gTarget = secGranMapped && !countedGranularPrimaries.has(secGranMapped) ? secGranMapped : null;
          if (mTarget || gTarget) {
            addMuscleVolume(mTarget, secSets, fatigueDecay * 0.65, gTarget, false);
          }
        }
      }
    }
    if (!log.isVirtualPlanned && isWithin7d && logHasStrengthExercise) {
      totalStrengthSessionsLastWeek++;
    }
  });

  if (includePrecheck) {
    const preF = options.precheckFatigue || 'none';
    if (preF === 'legs') {
      muscleSets48h['Bacak'] = Math.max(muscleSets48h['Bacak'] || 0, 6);
      ['legs_quad', 'legs_hamstrings', 'legs_glutes', 'legs_calves'].forEach((sk) =>
        fatiguedSubKeys48h.add(sk)
      );
      [
        'legs_quad_outer',
        'legs_quad_inner',
        'legs_quad_mid',
        'legs_ham_curl',
        'legs_ham_hinge',
        'legs_ham_chain',
        'legs_glutes_max',
        'legs_glutes_med',
        'legs_glutes_min',
      ].forEach((k31) => {
        subKey31Fatigue[k31] = Math.max(subKey31Fatigue[k31] || 0, 3);
      });
      hadSpinalHinge48h = true;
    } else if (preF === 'upper') {
      muscleSets48h['Göğüs'] = Math.max(muscleSets48h['Göğüs'] || 0, 6);
      muscleSets48h['Sırt'] = Math.max(muscleSets48h['Sırt'] || 0, 6);
      muscleSets48h['Omuz'] = Math.max(muscleSets48h['Omuz'] || 0, 6);
      ['chest_mid', 'chest_upper', 'back_lats', 'back_mid', 'shoulders_side', 'shoulders_rear', 'shoulders_front'].forEach((sk) =>
        fatiguedSubKeys48h.add(sk)
      );
      [
        'chest_upper',
        'chest_mid',
        'chest_lower',
        'back_lats',
        'back_mid',
        'traps',
        'shoulders_front',
        'shoulders_side',
        'shoulders_rear',
      ].forEach((k31) => {
        subKey31Fatigue[k31] = Math.max(subKey31Fatigue[k31] || 0, 3);
      });
    } else if (preF === 'back') {
      muscleSets48h['Sırt'] = Math.max(muscleSets48h['Sırt'] || 0, 6);
      ['back_lats', 'back_mid'].forEach((sk) => fatiguedSubKeys48h.add(sk));
      ['back_lats', 'back_mid', 'back_lower'].forEach((k31) => {
        subKey31Fatigue[k31] = Math.max(subKey31Fatigue[k31] || 0, 3);
      });
      hadSpinalHinge48h = true;
    }
  }

  for (const k31 of Object.keys(SUB31_BROAD_LOOKUP)) {
    const lastSubSets = lastSessionSubKey31Sets[k31] || 0;
    if (lastSessionHoursAgo !== null && lastSessionHoursAgo <= 60 && lastSubSets >= 3.3) {
      subKey31Fatigue[k31] = Math.max(subKey31Fatigue[k31] || 0, 2.2);
      fatiguedSubKeys48h.add(SUB31_BROAD_LOOKUP[k31] || k31);
    }
    const v7 = subKey31Sets7d[k31] || 0;
    const f48 = subKey31Fatigue[k31] || 0;
    if (v7 >= 6.5) saturatedSubKeys31.add(k31);
    if (f48 >= 1.8) {
      fatiguedSubKeys48h.add(SUB31_BROAD_LOOKUP[k31] || k31);
    } else if (f48 < 1.2 && v7 < 1.5 && k31 !== 'calves_tibialis') {
      deficitSubKeys31.add(k31);
    }
  }

  const standardMuscleDefs = [
    { name: 'Sırt', aggName: 'Sırt', focusKey: 'back', subKeys: ['back_lats', 'back_mid'], min7d: 8, max7d: 16, min30d: 20, isAccessory: false },
    { name: 'Ön Bacak', aggName: 'Bacak', focusKey: 'quads', subKeys: ['legs_quad'], min7d: 5, max7d: 11, min30d: 14, isAccessory: false },
    { name: 'Arka Bacak', aggName: 'Bacak', focusKey: 'hamstrings', subKeys: ['legs_hamstrings'], min7d: 4, max7d: 10, min30d: 12, isAccessory: false },
    { name: 'Kalça', aggName: 'Bacak', focusKey: 'glutes', subKeys: ['legs_glutes'], min7d: 4, max7d: 10, min30d: 12, isAccessory: false },
    { name: 'Omuz', aggName: 'Omuz', focusKey: 'shoulders', subKeys: ['shoulders_side', 'shoulders_rear', 'shoulders_front'], min7d: 6, max7d: 13, min30d: 16, isAccessory: false },
    { name: 'Göğüs', aggName: 'Göğüs', focusKey: 'chest', subKeys: ['chest_mid', 'chest_upper'], min7d: 8, max7d: 15, min30d: 20, isAccessory: false },
    { name: 'Ön Kol/Biceps', aggName: 'Ön Kol/Biceps', focusKey: 'biceps', subKeys: ['biceps'], min7d: 4, max7d: 11, min30d: 12, isAccessory: false },
    { name: 'Arka Kol/Triceps', aggName: 'Arka Kol/Triceps', focusKey: 'triceps', subKeys: ['triceps_long', 'triceps_lateral'], min7d: 4, max7d: 11, min30d: 12, isAccessory: false },
    { name: 'Karın/Core', aggName: 'Karın/Core', focusKey: 'core', subKeys: ['core_front', 'core_obliques'], min7d: 4, max7d: 12, min30d: 12, isAccessory: false },
    { name: 'Kalf', aggName: 'Kalf', focusKey: 'calves', subKeys: ['calves_gastroc', 'calves_soleus'], min7d: 2, max7d: 8, min30d: 6, isAccessory: true },
  ];

  const fatiguedMuscles48h: string[] = [];
  const neglectedMuscles7d: string[] = [];
  const neglectedMuscles30d: string[] = [];
  const saturatedMuscles7d: string[] = [];
  const saturatedFocusKeys: string[] = [];
  const deficitFocusKeys: string[] = [];

  const aggLeg48 = Math.round((muscleSets48h['Bacak'] || 0) * 10) / 10;
  const aggLeg7 = Math.round((muscleSets7d['Bacak'] || 0) * 10) / 10;
  const aggLegTaxed =
    lastSessionHoursAgo !== null &&
    lastSessionHoursAgo <= 60 &&
    (Number(lastSessionMuscleSets['Bacak']) || 0) >= 7;
  if ((aggLeg48 >= 3.0 && (lastSessionHoursAgo === null || lastSessionHoursAgo < 40 || aggLeg48 >= 5.2)) || aggLegTaxed) {
    fatiguedMuscles48h.push('Bacak');
  }
  if (aggLeg7 >= 15 && !saturatedFocusKeys.includes('legs')) {
    saturatedFocusKeys.push('legs');
  }

  const scoredDefs = standardMuscleDefs
    .map((def) => {
      const s48 = Math.round((granularSets48h[def.name] || 0) * 10) / 10;
      const s7 = Math.round((granularSets7d[def.name] || 0) * 10) / 10;
      const direct7 = Math.round((directPrimaryMuscleSets7d[def.name] || 0) * 10) / 10;
      const s30 = Math.round((granularSets30d[def.name] || 0) * 10) / 10;
      const singleSessionOverloadCap = Math.max(4.5, Math.round(def.min7d * 0.9));
      const taxedInLastSession =
        lastSessionHoursAgo !== null &&
        lastSessionHoursAgo <= 60 &&
        (Number(granularLastSessionSets[def.name]) || 0) >= singleSessionOverloadCap;
      const isFatigued =
        (s48 >= 3.0 && (lastSessionHoursAgo === null || lastSessionHoursAgo < 40 || s48 >= 5.2)) ||
        taxedInLastSession;
      const isSaturated = s7 >= def.max7d;

      if (isFatigued) {
        if (!fatiguedMuscles48h.includes(def.name)) fatiguedMuscles48h.push(def.name);
        if (def.aggName && !fatiguedMuscles48h.includes(def.aggName)) fatiguedMuscles48h.push(def.aggName);
      }
      if (isSaturated) {
        saturatedMuscles7d.push(`${def.name} (${Math.round(s7)} set)`);
        if (!saturatedFocusKeys.includes(def.focusKey)) saturatedFocusKeys.push(def.focusKey);
        if (['quads', 'hamstrings', 'glutes'].includes(def.focusKey) && !saturatedFocusKeys.includes('legs')) {
          saturatedFocusKeys.push('legs');
        }
        if (['biceps', 'triceps'].includes(def.focusKey) && !saturatedFocusKeys.includes('arms')) {
          saturatedFocusKeys.push('arms');
        }
      }
      if (!isFatigued && (!def.isAccessory || totalStrengthSessionsLastWeek >= 1)) {
        if (direct7 === 0 && s7 === 0) {
          neglectedMuscles7d.push(`${def.name} (0 set)`);
        } else if (direct7 === 0) {
          neglectedMuscles7d.push(`${def.name} (0 doğrudan set)`);
        } else if (s7 < def.min7d) {
          const dispS7 = Math.round(s7) >= def.min7d ? Math.floor(s7) : Math.round(s7);
          neglectedMuscles7d.push(`${def.name} (${dispS7} set)`);
        }
      }
      if (s30 < def.min30d && s7 < def.min7d * 1.15 && (!def.isAccessory || totalStrengthSessionsLastWeek >= 1)) {
        neglectedMuscles30d.push(`${def.name} (${Math.round(s30)} set/ay)`);
      }
      const ratio7d = s7 / def.min7d;
      const ratio30d = s30 / def.min30d;
      const directPenalty = direct7 === 0 && !def.isAccessory ? -2 : def.isAccessory ? 1.5 : 0;
      return {
        ...def,
        s48,
        s7,
        direct7,
        s30,
        isFatigued,
        isSaturated,
        deficitScore: directPenalty + ratio7d * 0.65 + ratio30d * 0.35,
      };
    })
    .sort((a, b) => a.deficitScore - b.deficitScore);

  for (const item of scoredDefs) {
    if (item.isAccessory && totalStrengthSessionsLastWeek === 0) continue;
    if (item.isAccessory && totalStrengthSessionsLastWeek >= 1 && saturatedMuscles7d.length === 0 && item.s30 >= 6) {
      continue;
    }
    const needsVolume =
      item.direct7 === 0 ||
      item.s7 < item.min7d ||
      (item.s7 < item.min7d * 1.15 && item.s30 < item.min30d);
    if (!item.isFatigued && !item.isSaturated && needsVolume) {
      if (!deficitFocusKeys.includes(item.focusKey)) deficitFocusKeys.push(item.focusKey);
      for (const sk of item.subKeys) {
        if (!fatiguedSubKeys48h.has(sk)) deficitSubKeys.add(sk);
      }
    }
  }

  const rearDelt7d = subKey31Sets7d['shoulders_rear'] || 0;
  const frontSideDelt7d = (subKey31Sets7d['shoulders_front'] || 0) + (subKey31Sets7d['shoulders_side'] || 0);
  if (rearDelt7d < 1.5 && (subKey31Fatigue['shoulders_rear'] || 0) < 1.2) {
    deficitSubKeys.add('shoulders_rear');
    if (frontSideDelt7d >= 3 || totalStrengthSessionsLastWeek >= 1) {
      if (!neglectedMuscles7d.some((x) => x.startsWith('Arka Omuz'))) {
        neglectedMuscles7d.push(`Arka Omuz (${Math.round(rearDelt7d)} set)`);
      }
      if (!deficitFocusKeys.includes('rear_delt')) deficitFocusKeys.push('rear_delt');
    }
  }

  const upperChest7d = subKey31Sets7d['chest_upper'] || 0;
  const midChest7d = subKey31Sets7d['chest_mid'] || 0;
  if (upperChest7d < 1.5 && (subKey31Fatigue['chest_upper'] || 0) < 1.2) {
    deficitSubKeys.add('chest_upper');
    if (midChest7d >= 3 && !deficitFocusKeys.includes('upper_chest')) {
      if (!neglectedMuscles7d.some((x) => x.startsWith('Üst Göğüs'))) {
        neglectedMuscles7d.push(`Üst Göğüs (${Math.round(upperChest7d)} set)`);
      }
      deficitFocusKeys.push('upper_chest');
    }
  }

  if (calvesSets7d < 2 && calvesSets48h < 1.5 && totalStrengthSessionsLastWeek >= 1) {
    deficitSubKeys.add('legs_calves');
    if (calvesSets7d === 0 && !neglectedMuscles7d.some((x) => x.startsWith('Kalf') || x.startsWith('Baldır'))) {
      neglectedMuscles7d.push('Baldır (0 set)');
    }
    if ((saturatedMuscles7d.length > 0 || calvesSets30d < 6) && !deficitFocusKeys.includes('calves')) {
      deficitFocusKeys.push('calves');
    }
  }

  if (yesterdayYmd) {
    const addEntrySubKeys = (entry: {
      rest?: boolean;
      primarySubKeys?: string[];
      exercises?: unknown[];
      customWorkout?: { exercises?: unknown[] };
    } | null | undefined) => {
      if (!entry || entry.rest) return;
      if (Array.isArray(entry.primarySubKeys)) {
        entry.primarySubKeys.forEach((pk) => {
          if (pk) adjacentPrevDaySubKeys31.add(String(pk));
        });
      }
      const exList = Array.isArray(entry.exercises)
        ? entry.exercises
        : entry.customWorkout && Array.isArray(entry.customWorkout.exercises)
          ? entry.customWorkout.exercises
          : [];
      for (const rawEx of exList) {
        if (!rawEx || typeof rawEx !== 'object') continue;
        const dbEx = resolveDbExercise(rawEx as Record<string, unknown>);
        const anat = getExerciseAnatomy(dbEx, db);
        if (Array.isArray(anat.primarySubKeys) && anat.primarySubKeys.length > 0) {
          anat.primarySubKeys.forEach((pk) => adjacentPrevDaySubKeys31.add(pk));
        } else {
          getExercisePrimaryMuscleKeys(dbEx, db).forEach((pk) => adjacentPrevDaySubKeys31.add(pk));
        }
      }
    };

    const yEntry = options.dateSchedule?.[yesterdayYmd];
    if (yEntry) {
      addEntrySubKeys(yEntry);
    } else if (options.weeklySchedule) {
      const yDayIdx = String(yesterdayRefObj.getDay());
      addEntrySubKeys(options.weeklySchedule[yDayIdx]);
    }
  }

  return {
    referenceTimeMs: nowMs,
    usedExerciseIds,
    cooldown3dIds,
    thisWeekExerciseIds,
    recent14dExerciseIds,
    lastSessionExerciseIds,
    lastSessionFamilies,
    lastSessionSubKeys,
    lastSessionSubKeys31,
    adjacentPrevDaySubKeys31,
    prev48hPrimarySubKeys31,
    lastSessionMuscleSets,
    thisWeekMuscleSets,
    thisWeekSubKey31Sets,
    granularSets7d,
    directPrimaryMuscleSets7d,
    lastSessionHadSpinalHinge,
    overusedExerciseIds30d,
    subKeyVolume,
    subKey31Sets7d,
    subKey31Sets30d,
    subKey31Fatigue,
    deficitSubKeys31,
    saturatedSubKeys31,
    usedFinishers,
    fatiguedSubKeys48h,
    fatiguedMuscles48h,
    hadSpinalHinge48h,
    lastSessionTitle,
    lastSessionHoursAgo,
    neglectedMuscles7d,
    neglectedMuscles30d,
    saturatedMuscles7d,
    saturatedFocusKeys,
    deficitFocusKeys,
    deficitSubKeys,
    totalSessionsLastWeek,
    totalStrengthSessionsLastWeek,
    totalSessionsMonth,
  };
}

export interface LatestCompletedSessionContext {
  title: string;
  hoursAgo: number;
  exerciseIds: Set<string>;
  exerciseNames: string[];
  workedBroadSubKeys: Set<string>;
  workedMuscleLabels: string[];
  unworkedMuscleLabels: string[];
  unworkedBroadSubKeys: string[];
}

export function getLatestCompletedStrengthSessionContext(
  logs: readonly WorkoutLogRecord[],
  nowMs = Date.now(),
  catalog?: readonly CatalogExercise[]
): LatestCompletedSessionContext | null {
  if (!Array.isArray(logs) || logs.length === 0) return null;
  const db = getV1OrderedCatalog(catalog);

  const resolveEx = (exItem: Record<string, unknown>): BiomechExerciseLike => {
    const rawId = String(exItem.id || exItem.exId || '').trim();
    if (rawId) {
      const byId = db.find((e) => e.id === rawId);
      if (byId) return byId;
    }
    const cleanName = normSearchText(exItem.name || rawId);
    if (!cleanName) return exItem as unknown as BiomechExerciseLike;
    return db.find((e) => normSearchText(e.name) === cleanName) ?? (exItem as unknown as BiomechExerciseLike);
  };

  const parsed = logs
    .filter(
      (lg) =>
        lg &&
        lg.deleted !== true &&
        !(lg as { isVirtualPlanned?: boolean }).isVirtualPlanned &&
        !lg.isCardioActivity &&
        Array.isArray(lg.exercises) &&
        lg.exercises.length > 0
    )
    .map((lg) => ({ log: lg, dateObj: parseWorkoutLogDateLocal(lg, nowMs) }))
    .filter(
      (item): item is { log: WorkoutLogRecord; dateObj: Date } =>
        Boolean(item.dateObj && !Number.isNaN(item.dateObj.getTime()) && item.dateObj.getTime() <= nowMs + 60_000)
    )
    .sort((a, b) => b.dateObj.getTime() - a.dateObj.getTime());

  for (const item of parsed) {
    const lg = item.log;
    const exArr = lg.exercises || [];
    const hasAnyExplicitCompleted = exArr.some(
      (e) =>
        (e && e.completedSetsCount !== undefined && Number(e.completedSetsCount) > 0) ||
        (e && Array.isArray(e.sets) && e.sets.some((s) => s && s.completed))
    );
    const exerciseIds = new Set<string>();
    const exerciseNames: string[] = [];
    const workedBroadSubKeys = new Set<string>();
    let strengthCount = 0;

    for (const ex of exArr) {
      if (!ex || ex.isInterSetExtra) continue;
      if (hasAnyExplicitCompleted) {
        const explicitZero =
          (ex.completedSetsCount !== undefined &&
            ex.completedSetsCount !== null &&
            Number(ex.completedSetsCount) === 0) ||
          (Array.isArray(ex.sets) && ex.sets.length > 0 && ex.sets.every((s) => s && s.completed === false));
        if (explicitZero) continue;
      }
      const dbEx = resolveEx(ex as unknown as Record<string, unknown>);
      const exMode = getExerciseMetricMode(dbEx, db);
      const isCardioOnly = dbEx.category === 'cardio' || dbEx.id === 'bw_jump_rope' || exMode === 'cardio_min';
      if (isCardioOnly) continue;

      strengthCount++;
      const cid = dbEx.id ? String(dbEx.id) : '';
      const rid = String(ex.id || ex.exId || '').trim();
      if (cid) exerciseIds.add(cid);
      if (rid) exerciseIds.add(rid);
      const nm = dbEx.name || ex.name || cid || rid;
      if (nm && !exerciseNames.includes(nm)) exerciseNames.push(nm);

      for (const pk of getExercisePrimaryMuscleKeys(dbEx, db)) {
        if (pk) workedBroadSubKeys.add(pk);
      }
    }

    if (strengthCount === 0 || exerciseIds.size === 0) continue;

    const MAIN_GROUPS = [
      { key: 'chest_mid', label: 'Orta Göğüs', subKeys: ['chest_mid', 'chest_lower'] },
      { key: 'chest_upper', label: 'Üst Göğüs', subKeys: ['chest_upper'] },
      { key: 'back', label: 'Sırt & Kanat', subKeys: ['back_lats', 'back_mid'] },
      { key: 'shoulders', label: 'Omuz', subKeys: ['shoulders_front', 'shoulders_side', 'shoulders_rear'] },
      { key: 'quads', label: 'Ön Bacak', subKeys: ['legs_quad'] },
      { key: 'posterior_legs', label: 'Arka Bacak & Kalça', subKeys: ['legs_hamstrings', 'legs_glutes'] },
      { key: 'biceps', label: 'Ön Kol (Biceps)', subKeys: ['biceps'] },
      { key: 'triceps', label: 'Arka Kol (Triceps)', subKeys: ['triceps_long', 'triceps_lateral'] },
      { key: 'core', label: 'Karın / Core', subKeys: ['core_front', 'core_obliques'] },
    ];

    const workedMuscleLabels: string[] = [];
    const unworkedMuscleLabels: string[] = [];
    const unworkedBroadSubKeys: string[] = [];
    for (const g of MAIN_GROUPS) {
      const isWorked = g.subKeys.some((sk) => workedBroadSubKeys.has(sk));
      if (isWorked) {
        workedMuscleLabels.push(g.label);
      } else {
        unworkedMuscleLabels.push(g.label);
        for (const sk of g.subKeys) {
          if (!unworkedBroadSubKeys.includes(sk)) unworkedBroadSubKeys.push(sk);
        }
      }
    }

    return {
      title: lg.program || lg.title || lg.workoutName || 'Son Antrenman',
      hoursAgo: Math.max(0, Math.round((nowMs - item.dateObj.getTime()) / 3_600_000)),
      exerciseIds,
      exerciseNames,
      workedBroadSubKeys,
      workedMuscleLabels,
      unworkedMuscleLabels,
      unworkedBroadSubKeys,
    };
  }
  return null;
}

export function getRecentLoadRecoveryProfile(
  logs: readonly WorkoutLogRecord[],
  nowMs = Date.now(),
  catalog?: readonly CatalogExercise[]
) {
  const SEVEN_DAYS_MS = 7 * 24 * 3600 * 1000;
  const WINDOW_72H_MS = 72 * 3600 * 1000;
  const db = getV1OrderedCatalog(catalog);

  const strengthLogs = logs
    .filter((l) => l && l.deleted !== true && Array.isArray(l.exercises) && l.exercises.length > 0 && !l.isCardioOnly)
    .map((l) => {
      let ts = Number(l.timestamp);
      if (!Number.isFinite(ts) || ts <= 0) {
        ts = l.date ? new Date(`${String(l.date).slice(0, 10)}T12:00:00`).getTime() : 0;
      }
      return { log: l, ts };
    })
    .filter((item) => Number.isFinite(item.ts) && item.ts > 0 && item.ts <= nowMs + 3_600_000)
    .sort((a, b) => b.ts - a.ts);

  if (strengthLogs.length === 0) {
    return {
      isFreshStart: true,
      hoursSinceLast: Infinity,
      softenMuscleGroups: new Set<string>(),
      recentHighLoadIds: new Set<string>(),
      reason: 'fresh_or_over_7d',
    };
  }

  const lastTs = strengthLogs[0]!.ts;
  const diffMs = Math.max(0, nowMs - lastTs);
  const hoursSinceLast = Math.round((diffMs / 3_600_000) * 10) / 10;
  if (diffMs >= SEVEN_DAYS_MS) {
    return {
      isFreshStart: true,
      hoursSinceLast,
      softenMuscleGroups: new Set<string>(),
      recentHighLoadIds: new Set<string>(),
      reason: 'fresh_or_over_7d',
    };
  }

  const softenMuscleGroups = new Set<string>();
  const recentHighLoadIds = new Set<string>();
  const mapKeyToGroup = (k: string) => {
    const s = String(k || '').toLowerCase();
    if (s.startsWith('chest')) return 'chest';
    if (s.startsWith('back') || s === 'traps') return 'back';
    if (s.startsWith('shoulder')) return 'shoulders';
    if (s === 'biceps' || s.startsWith('triceps') || s === 'forearms' || s === 'brachialis') return 'arms';
    if (s.startsWith('legs') || ['quads', 'hamstrings', 'glutes', 'calves'].includes(s)) return 'legs';
    if (s.startsWith('core') || s === 'abs' || s === 'obliques') return 'core';
    return '';
  };

  for (const { log, ts } of strengthLogs.slice(0, 2)) {
    if (nowMs - ts > WINDOW_72H_MS) continue;
    for (const exEntry of log.exercises || []) {
      const dbEx =
        db.find(
          (e) =>
            (exEntry.id && e.id === exEntry.id) || (exEntry.name && e.name === exEntry.name)
        ) ?? (exEntry as unknown as BiomechExerciseLike);
      if (getExerciseFatigueLoad(dbEx, db) === 'high') {
        if (dbEx.id) recentHighLoadIds.add(dbEx.id);
        const pMuscles =
          Array.isArray(dbEx.primaryMuscles) && dbEx.primaryMuscles.length > 0
            ? dbEx.primaryMuscles
            : getExercisePrimaryMuscleKeys(dbEx, db);
        for (const pm of pMuscles) {
          const grp = mapKeyToGroup(pm);
          if (grp) softenMuscleGroups.add(grp);
        }
      }
    }
  }

  return {
    isFreshStart: false,
    hoursSinceLast,
    softenMuscleGroups,
    recentHighLoadIds,
    reason: softenMuscleGroups.size > 0 ? 'recent_high_load_soften' : 'recent_moderate',
  };
}

export function doesExerciseHitSoftenGroup(
  ex: BiomechExerciseLike | null | undefined,
  softenGroups: ReadonlySet<string>,
  catalog?: readonly CatalogExercise[]
): boolean {
  if (!ex || softenGroups.size === 0) return false;
  const db = getV1OrderedCatalog(catalog);
  const pMuscles =
    Array.isArray(ex.primaryMuscles) && ex.primaryMuscles.length > 0
      ? ex.primaryMuscles
      : getExercisePrimaryMuscleKeys(ex, db);
  return pMuscles.some((pm) => {
    const s = String(pm || '').toLowerCase();
    if (s.startsWith('chest')) return softenGroups.has('chest');
    if (s.startsWith('back') || s === 'traps') return softenGroups.has('back');
    if (s.startsWith('shoulder')) return softenGroups.has('shoulders');
    if (s === 'biceps' || s.startsWith('triceps') || s === 'forearms' || s === 'brachialis') {
      return softenGroups.has('arms');
    }
    if (s.startsWith('legs') || ['quads', 'hamstrings', 'glutes', 'calves'].includes(s)) {
      return softenGroups.has('legs');
    }
    if (s.startsWith('core') || s === 'abs' || s === 'obliques') return softenGroups.has('core');
    return false;
  });
}

export interface WorkoutFinisher {
  exId: string | null;
  family: string;
  name: string;
  desc: string;
}

export function resolveSafeWorkoutFinisher(options: {
  usedIds?: readonly string[];
  usedFamilies?: ReadonlySet<string>;
  wishParsed?: Pick<ParsedWishConstraints, 'excludedIds' | 'excludedKeywords'> | null;
  weeklyUsedFinishers?: Set<string>;
  userLevel?: 'beginner' | 'intermediate' | 'advanced';
  equipments?: readonly string[];
  excludedIds?: ReadonlySet<string> | readonly string[];
  catalog?: readonly CatalogExercise[];
  random?: () => number;
}): WorkoutFinisher {
  const uSet = new Set(options.usedIds ?? []);
  const fSet = options.usedFamilies ?? new Set<string>();
  const wkFinSet = options.weeklyUsedFinishers ?? new Set<string>();
  const wp = options.wishParsed ?? { excludedIds: new Set<string>(), excludedKeywords: [] };
  const userExcludedSet =
    options.excludedIds instanceof Set
      ? options.excludedIds
      : new Set(Array.isArray(options.excludedIds) ? options.excludedIds : []);
  const equipments = options.equipments ?? ALL_EQUIPMENT_KEYS;
  const db = getV1OrderedCatalog(options.catalog);
  const rand = options.random ?? Math.random;
  const userLevel = options.userLevel ?? 'intermediate';

  const fold = (s: unknown) =>
    normSearchText(s)
      .replace(/ğ/g, 'g')
      .replace(/ş/g, 's')
      .replace(/ç/g, 'c')
      .replace(/ü/g, 'u')
      .replace(/ö/g, 'o');

  const finisherCandidates: Array<{ exId: string; family: string; name: string; desc: string }> = [
    { exId: 'db_swing', family: 'ballistic_hip_hinge', name: '3 Dk Tabata Balistik Bitiş', desc: '20 sn Maksimum Tempolu Swing / Snatch + 10 sn Dinlenme (4 Tur)' },
    { exId: 'db_farmers_walk', family: 'loaded_carry', name: "Çiftçi Yürüyüşü (Farmer's Walk / Carry Burnout)", desc: 'Mümkün olan en ağır dambıllarla 3 tur 40 metre kesintisiz yürüyüş.' },
    { exId: 'bw_burpee', family: 'fullbody_metcon_burpee', name: '3 Dk Süreli Tur Kondisyon Zırhı (Burpee / Mountain Climber)', desc: 'Her dakika başında 10 Burpee veya 30 sn Mountain Climber, kalan sürede aktif dinlenme.' },
    { exId: 'bw_plank', family: 'core_anterior_plank', name: '2 Dk İzometrik Core & Hollow Hold Burnout', desc: '40 sn RKC Plank + 20 sn Dinlenme × 2 Tur maksimum karın duvarı sıkışı.' },
    { exId: 'bw_mountain_climber', family: 'core_dynamic_climber', name: '2 Dk Dağ Tırmanışı (Mountain Climber Burnout)', desc: '30 sn maksimum tempo + 15 sn dinlenme × 3 tur.' },
    { exId: 'bw_hollow_body', family: 'core_isometric_hollow', name: '2 Dk Hollow Body Zırh Tutuşu', desc: '30 sn Hollow Body Hold + 15 sn dinlenme × 3 tur.' },
    { exId: 'bw_hip_bridge', family: 'glute_bridge_thrust', name: '2 Dk İzometrik Kalça & Arka Zincir Bitişi', desc: '40 sn Glute Bridge Hold + 20 sn dinlenme × 2 tur.' },
    { exId: 'kb_swing', family: 'ballistic_hip_hinge', name: '3 Dk Kettlebell Balistik Bitiş', desc: '20 sn Kettlebell Swing + 10 sn dinlenme (6 Tur).' },
    { exId: 'mach_face_pull', family: 'rear_delt_face_pull', name: '2 Dk Postür & Arka Omuz Yanma Bitişi', desc: '2×20 yüksek tekrar kontrollü sıkış.' },
  ];

  const pureBreathingFallback: WorkoutFinisher = {
    exId: null,
    family: 'recovery',
    name: '2 Dk Diyafram Nefesi & Eklem Soğuma',
    desc: 'Sırtüstü uzanıp 4 sn nefes al, 4 sn tut, 6 sn ver; parasempatik toparlanmayı tetikle.',
  };

  const validCandidates = finisherCandidates.filter((f) => {
    if (userLevel === 'beginner' && ['db_swing', 'kb_swing', 'bw_burpee'].includes(f.exId)) {
      return false;
    }
    if (userExcludedSet.has(f.exId)) return false;
    const dbEx = db.find((e) => e.id === f.exId);
    if (!dbEx) return false;
    if (!isExerciseEquipmentAvailable(dbEx, equipments)) return false;
    if (uSet.has(f.exId) || fSet.has(f.family)) return false;
    const dbFam = getExerciseMovementFamily(dbEx);
    if (dbFam && fSet.has(dbFam)) return false;
    if (wp.excludedIds.has(f.exId)) return false;
    const fNameLow = fold(f.name);
    const fIdLow = fold(f.exId);
    if (
      wp.excludedKeywords.some((kw) => {
        const nkw = fold(kw);
        return nkw.length >= 2 && (fNameLow.includes(nkw) || fIdLow.includes(nkw));
      })
    ) {
      return false;
    }
    return true;
  });

  const weeklyFresh = validCandidates.filter((f) => !wkFinSet.has(f.exId));
  const pool = weeklyFresh.length > 0 ? weeklyFresh : validCandidates;
  if (pool.length === 0) return pureBreathingFallback;
  const idx = Math.min(pool.length - 1, Math.max(0, Math.floor(rand() * pool.length)));
  const picked = pool[idx]!;
  if (picked.exId) wkFinSet.add(picked.exId);
  return { ...picked };
}

export interface GeneratedWorkout {
  id: string;
  title: string;
  equipmentWarning: string;
  fatigueWarning: string;
  durationCalibrationNote: string;
  isHighIntensityOverload: boolean;
  highIntensityWarning: string;
  userConfirmedFatiguedSplit: boolean;
  split: string;
  splits: string[];
  splitName: string;
  doctrine: AiDoctrineKey;
  doctrineName: string;
  doctrineShort: string;
  doctrineBadgeColor: string;
  customWish: string;
  wishAppliedFilters: string[];
  style: WorkoutStyle;
  goal: WorkoutGoal;
  duration: number;
  requestedDuration: number | 'unlimited';
  estimatedDurationMin: number;
  estimatedDurationSec: number;
  estimatedTotalSets: number;
  scheme: RepAndRestScheme;
  warmups: Array<{ name: string; dur: string; cue: string }>;
  exercises: BiomechExerciseLike[];
  isBlockedEmpty: boolean;
  finisher: WorkoutFinisher | null;
  generationSource?: 'local_engine' | 'gemini_ai';
  aiCoachNote?: string;
  aiUnavailableNotice?: string;
  historyContext: {
    fatiguedMuscles48h: string[];
    hadSpinalHinge48h: boolean;
    prevDayMuscles: string[];
    adjacentBlockedSubKeys31: string[];
    isConsecutiveDay: boolean;
    neglectedMuscles7d: string[];
    neglectedMuscles30d: string[];
    saturatedMuscles7d: string[];
  };
  createdAt: number;
  usedCooldownRepeat?: boolean;
}

export interface GenerateWorkoutInput {
  doctrine?: AiDoctrineKey;
  customWish?: string;
  aiAnalysis?: AiWishAnalysisInput | null;
  splits?: readonly string[];
  equipments?: readonly string[];
  style?: WorkoutStyle | string;
  goal?: WorkoutGoal;
  duration?: string | number;
  excludedIds?: ReadonlySet<string> | readonly string[];
  recentGeneratedIds?: readonly string[];
  history?: readonly WorkoutLogRecord[];
  weeklySchedule?: MuscleContextInput['weeklySchedule'];
  dateSchedule?: MuscleContextInput['dateSchedule'];
  precheckFatigue?: 'none' | 'legs' | 'upper' | 'back';
  functionalOnly?: boolean;
  interactiveFatigueOverrideConfirmed?: boolean;
  weeklyContext?: MuscleRecoveryContext | null;
  catalog?: readonly CatalogExercise[];
  nowMs?: number;
  random?: () => number;
}

export function generateWorkout(input: GenerateWorkoutInput = {}): GeneratedWorkout {
  const nowMs = input.nowMs ?? Date.now();
  const rand = input.random ?? Math.random;
  const db = getV1OrderedCatalog(input.catalog);

  const pickRandom = <T>(arr: readonly T[]): T | null => {
    if (!arr || arr.length === 0) return null;
    const idx = Math.min(arr.length - 1, Math.max(0, Math.floor(rand() * arr.length)));
    return arr[idx] ?? null;
  };

  const selectedSplits =
    Array.isArray(input.splits) && input.splits.length > 0 ? [...input.splits] : ['full_body'];
  const selectedSplit = selectedSplits[0] || 'full_body';
  const selectedEquipments =
    Array.isArray(input.equipments) && input.equipments.length > 0
      ? [...input.equipments]
      : [...ALL_EQUIPMENT_KEYS];
  const userExcludedSet =
    input.excludedIds instanceof Set
      ? new Set(input.excludedIds)
      : new Set(Array.isArray(input.excludedIds) ? input.excludedIds : []);

  const customWish = input.customWish || '';
  const wishParsed = parseUserWishConstraints(customWish, db, input.aiAnalysis ?? null);
  const userLevel =
    wishParsed.preferredLevel === 'beginner' ||
    wishParsed.preferredLevel === 'intermediate' ||
    wishParsed.preferredLevel === 'advanced'
      ? wishParsed.preferredLevel
      : 'intermediate';
  const userExplicitExcludedIds = new Set(wishParsed.excludedIds);
  const prevSessionBannedIds = new Set<string>();
  let ignorePrevSessionBanInSlot = false;
  const isNarrowEquipFullBody = Boolean(
    selectedSplits.includes('full_body') && selectedEquipments.length <= 2
  );

  const history = Array.isArray(input.history) ? input.history : [];
  const lastCompletedForSingle =
    !input.weeklyContext && !wishParsed.wantsRepeatPrevWorkout
      ? getLatestCompletedStrengthSessionContext(history, nowMs, db)
      : null;

  if (lastCompletedForSingle && lastCompletedForSingle.exerciseIds.size > 0) {
    const normWishFull = normSearchText(customWish);
    for (const prevId of lastCompletedForSingle.exerciseIds) {
      const dbMatch = db.find((e) => e.id === prevId);
      const prevNameNorm = dbMatch?.name ? normSearchText(dbMatch.name) : '';
      const explicitlyRequestedByName = Boolean(
        prevNameNorm && prevNameNorm.length >= 4 && normWishFull.includes(prevNameNorm)
      );
      if (!explicitlyRequestedByName) {
        wishParsed.excludedIds.add(prevId);
        prevSessionBannedIds.add(prevId);
      }
    }
  }

  const isFunctionalOnlyActive = Boolean(input.functionalOnly);
  const loadRecovery = getRecentLoadRecoveryProfile(history, nowMs, db);
  const activeDoctrineKey: AiDoctrineKey = isFunctionalOnlyActive
    ? 'func_pure'
    : wishParsed.preferredDoctrine && wishParsed.preferredDoctrine in AI_DOCTRINES
      ? wishParsed.preferredDoctrine
      : input.doctrine && input.doctrine in AI_DOCTRINES
        ? input.doctrine
        : 'bb_hybrid';
  const activeDoc = AI_DOCTRINES[activeDoctrineKey];

  const style = normalizeLegacyWorkoutStyle(input.style ?? 'superset');
  const goal: WorkoutGoal = wishParsed.preferredGoal ?? input.goal ?? 'hypertrophy';
  const rawDurVal = String(input.duration ?? '45').trim();
  const isUnlimitedDuration = rawDurVal === 'unlimited' || rawDurVal === '0';
  const parsedDur = Number.parseInt(rawDurVal, 10);
  const requestedDurationMin = isUnlimitedDuration ? 0 : parsedDur > 0 ? parsedDur : 45;
  const duration = isUnlimitedDuration ? 90 : requestedDurationMin;
  const targetDurationSec = isUnlimitedDuration ? 0 : requestedDurationMin * 60;
  const scheme = { ...getRepAndRestScheme(goal, style) };

  const chosenExercises: BiomechExerciseLike[] = [];
  const usedIds: string[] = [];
  const usedFamilies = new Set<string>();
  const usedMediaIds = new Set<string>();
  const subKeyCounts: Record<string, number> = {};
  const sessionSubKey31Counts: Record<string, number> = {};
  let usedCooldownRepeat = false;
  let failedPullSlotsCount = 0;

  const activeWeeklyCtx =
    input.weeklyContext ??
    getRecentAndScheduledMuscleContext({
      history,
      referenceTimeMs: nowMs,
      includePrecheck: true,
      precheckFatigue: input.precheckFatigue,
      weeklySchedule: input.weeklySchedule,
      dateSchedule: input.dateSchedule,
      catalog: db,
    });
  const hasTimeTravel = Boolean(input.weeklyContext?.hasTimeTravelContext);
  const isFirstOrSingleDay = !input.weeklyContext || input.weeklyContext.dayOrderIndex === 0;
  const isConsecutiveDay = Boolean(input.weeklyContext?.isConsecutiveWithPrevDay);

  if (isConsecutiveDay) {
    scheme.rest = (Number(scheme.rest) || 60) + 15;
    if (scheme.straightRest) scheme.straightRest = Number(scheme.straightRest) + 15;
    if (scheme.supersetRest) scheme.supersetRest = Number(scheme.supersetRest) + 15;
  }

  const weeklyUsedIds = activeWeeklyCtx.usedExerciseIds;
  const cooldown3dIds = activeWeeklyCtx.cooldown3dIds;
  const thisWeekUsedIds = activeWeeklyCtx.thisWeekExerciseIds;
  const recent14dIds = activeWeeklyCtx.recent14dExerciseIds;
  const overusedIds30d = activeWeeklyCtx.overusedExerciseIds30d;
  const prev48hPrimarySubKeys31 = activeWeeklyCtx.prev48hPrimarySubKeys31;
  const granularSets7d = activeWeeklyCtx.granularSets7d;

  const prevSessionFamilies = hasTimeTravel
    ? new Set([
        ...activeWeeklyCtx.lastSessionFamilies,
        ...(input.weeklyContext?.prevGeneratedDayFamilies ?? []),
      ])
    : isFirstOrSingleDay
      ? activeWeeklyCtx.lastSessionFamilies
      : (input.weeklyContext?.prevGeneratedDayFamilies ?? new Set<string>());

  const fatiguedSubKeys48h = hasTimeTravel
    ? new Set([
        ...activeWeeklyCtx.fatiguedSubKeys48h,
        ...(isConsecutiveDay && input.weeklyContext?.prevGeneratedDaySubKeys
          ? input.weeklyContext.prevGeneratedDaySubKeys
          : []),
      ])
    : isFirstOrSingleDay
      ? activeWeeklyCtx.fatiguedSubKeys48h.size > 0
        ? activeWeeklyCtx.fatiguedSubKeys48h
        : activeWeeklyCtx.lastSessionSubKeys
      : isConsecutiveDay && input.weeklyContext?.prevGeneratedDaySubKeys
        ? input.weeklyContext.prevGeneratedDaySubKeys
        : new Set<string>();

  const deficitSubKeys = activeWeeklyCtx.deficitSubKeys;
  const adjacentDayWorkedSubKeys31 = new Set([
    ...activeWeeklyCtx.adjacentPrevDaySubKeys31,
    ...(isConsecutiveDay && input.weeklyContext?.prevGeneratedDaySubKeys31
      ? input.weeklyContext.prevGeneratedDaySubKeys31
      : []),
  ]);
  const hasAdjacentDaySubMuscleRule = adjacentDayWorkedSubKeys31.size > 0;
  const weeklySubKeyVolume = { ...activeWeeklyCtx.subKeyVolume };
  const weeklySubKey31Sets7d = { ...activeWeeklyCtx.subKey31Sets7d };
  const activeSubKey31Fatigue = activeWeeklyCtx.subKey31Fatigue;
  const deficitSubKeys31 = activeWeeklyCtx.deficitSubKeys31;
  const saturatedSubKeys31 = activeWeeklyCtx.saturatedSubKeys31;
  const saturatedFocusKeys = activeWeeklyCtx.saturatedFocusKeys;
  const weeklyUsedFinishers = activeWeeklyCtx.usedFinishers;
  const avoidSpinalHingeToday = hasTimeTravel
    ? Boolean(
        activeWeeklyCtx.hadSpinalHinge48h ||
          (isConsecutiveDay && input.weeklyContext?.prevGeneratedDayHadSpinalHinge)
      )
    : Boolean(
        (isFirstOrSingleDay &&
          (activeWeeklyCtx.hadSpinalHinge48h || activeWeeklyCtx.lastSessionHadSpinalHinge)) ||
          input.weeklyContext?.prevGeneratedDayHadSpinalHinge
      );

  const hasComplexWish = Boolean(
    customWish && /birleşik|kompleks|akış|flow|chain|zincir|hibrit|kombinasyon/i.test(customWish)
  );
  const isFlowSplit = selectedSplits.includes('flow_complex') || selectedSplit === 'flow_complex';
  const isComplexFlow = style === 'complex' || style === 'flow' || isFlowSplit || hasComplexWish;
  const hasLowerOrFullOrFuncSplit =
    isComplexFlow ||
    selectedSplits.some((s) => ['full_body', 'lower', 'iso_legs', 'functional'].includes(s));
  const isSingleIsoSplit =
    selectedSplits.length === 1 && String(selectedSplits[0] || '').startsWith('iso_');
  const maxCandidateCap = isComplexFlow
    ? isUnlimitedDuration
      ? 7
      : requestedDurationMin >= 45
        ? 6
        : requestedDurationMin >= 25
          ? 5
          : 4
    : isUnlimitedDuration
      ? 13
      : requestedDurationMin >= 60
        ? 11
        : requestedDurationMin >= 45
          ? 9
          : requestedDurationMin >= 30
            ? 7
            : 5;
  const rawMinTarget = isComplexFlow
    ? 4
    : isUnlimitedDuration
      ? 8
      : requestedDurationMin >= 60
        ? 6
        : requestedDurationMin >= 45
          ? 5
          : requestedDurationMin >= 30
            ? 4
            : 3;
  const minTargetCount = isSingleIsoSplit ? Math.min(rawMinTarget, 4) : rawMinTarget;
  const targetCount = maxCandidateCap;

  const getLiveEstSec = (list: readonly BiomechExerciseLike[] = chosenExercises) => {
    if (!Array.isArray(list) || list.length === 0) return 0;
    return estimateWorkoutMainDurationSec(list, style, scheme, {}, db).totalSec;
  };

  const shouldAddMoreExercises = () => {
    if (chosenExercises.length >= maxCandidateCap) return false;
    if (isUnlimitedDuration) return true;
    const curSec = getLiveEstSec();
    if (chosenExercises.length < minTargetCount && curSec < targetDurationSec * 1.12) return true;
    return curSec < targetDurationSec * 0.9;
  };

  const filterCatalog = (category: string | readonly string[], excludeIds: readonly string[]) =>
    db.filter((ex) => {
      if (userExcludedSet.has(ex.id)) return false;
      if (excludeIds.includes(ex.id)) return false;
      if (!isExerciseEquipmentAvailable(ex, selectedEquipments)) return false;
      if (category === 'any') return true;
      const effCat = getEffectiveExerciseCategory(ex);
      if (Array.isArray(category)) return category.includes(effCat);
      return effCat === category;
    });

  const getSessionPushPullCounts = (list: readonly BiomechExerciseLike[] = chosenExercises) => {
    let pushC = 0;
    let pullC = 0;
    let realBackC = 0;
    for (const item of list) {
      if (!item) continue;
      const pk = getExercisePrimaryMuscleKeys(item, db);
      const ec = getEffectiveExerciseCategory(item);
      if (isRealBackPullExercise(item, db)) realBackC++;
      const isTrapsOnly = pk.length > 0 && pk.every((k) => k === 'traps');
      if (
        ec === 'push' ||
        pk.some(
          (k) =>
            k.startsWith('chest_') ||
            k === 'shoulders_front' ||
            k === 'shoulders_side' ||
            k.startsWith('triceps_')
        )
      ) {
        pushC++;
      } else if (
        !isTrapsOnly &&
        (ec === 'pull' || pk.some((k) => k.startsWith('back_') || k === 'shoulders_rear' || k === 'biceps'))
      ) {
        pullC++;
      }
    }
    return { pushC, pullC, realBackC };
  };

  const isCandidatePushEx = (ex: BiomechExerciseLike) => {
    const pk = getExercisePrimaryMuscleKeys(ex, db);
    const ec = getEffectiveExerciseCategory(ex);
    return (
      ec === 'push' ||
      pk.some(
        (k) =>
          k.startsWith('chest_') ||
          k === 'shoulders_front' ||
          k === 'shoulders_side' ||
          k.startsWith('triceps_')
      )
    );
  };

  const isAllowedBySelectedSplits = (ex: BiomechExerciseLike) => {
    if (DURATION_EXCLUDED_CARDIO_IDS.has(ex.id)) return false;
    if (isComplexFlow) return true;
    if (selectedSplits.length === 0) return true;
    if (selectedSplits.some((s) => ['full_body', 'flow_complex', 'functional'].includes(s))) return true;

    const pk = getExercisePrimaryMuscleKeys(ex, db);
    const effCat = getEffectiveExerciseCategory(ex);
    const isCondAllowed =
      style === 'paced_conditioning' &&
      (effCat === 'cardio' ||
        ex.isComplex ||
        /burpee|swing|thruster|mountain|jack|rope|skater|thrust|high_knees|shuffle/i.test(ex.id || ''));
    if (isCondAllowed) return true;

    const isCardioJunk =
      effCat === 'cardio' ||
      /jumping_jack|high_knees|running|walking|jump_rope|skater|shuffle|squat_thrust/i.test(ex.id || '');
    if (isCardioJunk) return false;

    const chosenCoreCount = chosenExercises.filter((c) => {
      const ck = getExercisePrimaryMuscleKeys(c, db);
      return c.category === 'core' || ck.some((k) => k.startsWith('core_'));
    }).length;

    const hasIsoChest = selectedSplits.includes('iso_chest');
    const hasIsoBack = selectedSplits.includes('iso_back');
    const hasIsoShoulders = selectedSplits.includes('iso_shoulders');
    const hasIsoArms = selectedSplits.includes('iso_arms');
    const hasIsoLegs = selectedSplits.includes('iso_legs');
    const hasIsoCore = selectedSplits.includes('iso_core');

    return selectedSplits.some((sp) => {
      if (sp === 'iso_chest') {
        return (
          pk.some((k) => k.startsWith('chest_')) &&
          (hasIsoLegs || !pk.some((k) => k.startsWith('legs_'))) &&
          (hasIsoBack || !pk.some((k) => k.startsWith('back_')))
        );
      }
      if (sp === 'iso_back') {
        return (
          pk.some((k) => k.startsWith('back_')) &&
          (hasIsoLegs || !pk.some((k) => k.startsWith('legs_'))) &&
          (hasIsoChest || !pk.some((k) => k.startsWith('chest_')))
        );
      }
      if (sp === 'iso_shoulders') {
        return (
          pk.some((k) => k.startsWith('shoulders_')) &&
          (hasIsoLegs || !pk.some((k) => k.startsWith('legs_'))) &&
          (hasIsoChest || !pk.some((k) => k.startsWith('chest_')))
        );
      }
      if (sp === 'iso_arms') {
        return (
          pk.some((k) => k === 'biceps' || k.startsWith('triceps_') || k === 'brachialis') &&
          (hasIsoChest || !pk.some((k) => k.startsWith('chest_'))) &&
          (hasIsoBack || !pk.some((k) => k.startsWith('back_') || k === 'traps')) &&
          (hasIsoLegs || !pk.some((k) => k.startsWith('legs_'))) &&
          (hasIsoCore || !pk.some((k) => k.startsWith('core_')))
        );
      }
      if (sp === 'iso_legs') {
        return (
          (pk.some((k) => k.startsWith('legs_')) || effCat === 'legs_quad' || effCat === 'legs_hinge') &&
          (hasIsoShoulders || !pk.some((k) => k.startsWith('shoulders_'))) &&
          (hasIsoArms || !pk.includes('biceps')) &&
          (hasIsoChest || !pk.some((k) => k.startsWith('chest_')))
        );
      }
      if (sp === 'lower') {
        if (effCat === 'core' && !pk.some((k) => k.startsWith('legs_'))) {
          return chosenCoreCount < 1 && style !== 'paced_conditioning';
        }
        return pk.some((k) => k.startsWith('legs_')) || effCat === 'legs_quad' || effCat === 'legs_hinge';
      }
      if (sp === 'iso_core') {
        return (
          (pk.some((k) => k.startsWith('core_')) || effCat === 'core') &&
          (hasIsoLegs || !pk.some((k) => k.startsWith('legs_'))) &&
          (hasIsoChest || !pk.some((k) => k.startsWith('chest_'))) &&
          (hasIsoArms || !pk.includes('biceps')) &&
          (hasIsoBack || !pk.includes('traps'))
        );
      }
      if (sp === 'core' || sp === 'core_functional') {
        return pk.some((k) => k.startsWith('core_')) || effCat === 'core';
      }
      if (sp === 'upper_push') {
        if (effCat === 'core' && !pk.some((k) => k.startsWith('chest_') || k.startsWith('shoulders_') || k.startsWith('triceps_'))) {
          return chosenCoreCount < 1 && style !== 'paced_conditioning';
        }
        return (
          effCat === 'push' ||
          pk.some((k) => k.startsWith('chest_') || k === 'shoulders_front' || k === 'shoulders_side' || k.startsWith('triceps_'))
        );
      }
      if (sp === 'upper_pull') {
        if (effCat === 'core' && !pk.some((k) => k.startsWith('back_') || k === 'biceps' || k === 'shoulders_rear')) {
          return chosenCoreCount < 1 && style !== 'paced_conditioning';
        }
        return effCat === 'pull' || pk.some((k) => k.startsWith('back_') || k === 'shoulders_rear' || k === 'biceps' || k === 'traps');
      }
      if (sp === 'upper') {
        return effCat === 'push' || effCat === 'pull' || (effCat === 'core' && chosenCoreCount < 1);
      }
      return true;
    });
  };

  const getCandidatePrimary31SubKeys = (ex: BiomechExerciseLike): string[] => {
    const anat = getExerciseAnatomy(ex, db);
    if (Array.isArray(anat.primarySubKeys) && anat.primarySubKeys.length > 0) {
      return anat.primarySubKeys;
    }
    return getExercisePrimaryMuscleKeys(ex, db);
  };

  const hasAdjacentDayPrimarySubMuscleOverlap = (ex: BiomechExerciseLike): boolean => {
    if (!hasAdjacentDaySubMuscleRule) return false;
    return getCandidatePrimary31SubKeys(ex).some((pk) => adjacentDayWorkedSubKeys31.has(pk));
  };

  const filterToUnworkedAdjacentSubMuscles = <T extends BiomechExerciseLike>(
    pool: readonly T[],
    strictEmptyIfBlocked = false
  ): T[] => {
    if (!Array.isArray(pool) || pool.length === 0 || !hasAdjacentDaySubMuscleRule) return [...pool];
    const zeroOverlap = pool.filter((ex) => !hasAdjacentDayPrimarySubMuscleOverlap(ex));
    if (zeroOverlap.length > 0) {
      const strictlyZero7d = zeroOverlap.filter((ex) => {
        const p31 = getCandidatePrimary31SubKeys(ex);
        return p31.length > 0 && p31.some((pk) => (weeklySubKey31Sets7d[pk] || 0) === 0 && !sessionSubKey31Counts[pk]);
      });
      return strictlyZero7d.length > 0 ? strictlyZero7d : zeroOverlap;
    }
    return strictEmptyIfBlocked ? [] : [...pool];
  };

  const isCandidateBiochemicallyCompatible = (
    ex: BiomechExerciseLike,
    allowLowerUpperComplexInSlot = false
  ) => {
    if (!ex || userExcludedSet.has(ex.id)) return false;
    if (!isExerciseEquipmentAvailable(ex, selectedEquipments)) return false;
    if (ex.id === 'db_floor_press' && selectedEquipments.includes('bench')) return false;
    if (usedIds.includes(ex.id)) return false;
    if (!isAllowedBySelectedSplits(ex)) return false;

    const isArmsOrShouldersDay =
      selectedSplits.length === 1 &&
      (selectedSplits[0] === 'iso_arms' || selectedSplits[0] === 'iso_shoulders');
    if (!isArmsOrShouldersDay) {
      const exPKeys = getExercisePrimaryMuscleKeys(ex, db);
      const isTri = exPKeys.some((k) => k.includes('triceps')) || ex.id === 'bw_diamond_pushup';
      const isBic = exPKeys.some((k) => k.includes('biceps'));
      const isCalf = exPKeys.some((k) => k.includes('calves'));

      const chosenTriCount = chosenExercises.filter(
        (c) => getExercisePrimaryMuscleKeys(c, db).some((k) => k.includes('triceps')) || c.id === 'bw_diamond_pushup'
      ).length;
      const chosenBicCount = chosenExercises.filter((c) =>
        getExercisePrimaryMuscleKeys(c, db).some((k) => k.includes('biceps'))
      ).length;
      const chosenCalfCount = chosenExercises.filter((c) =>
        getExercisePrimaryMuscleKeys(c, db).some((k) => k.includes('calves'))
      ).length;
      const chosenChestCount = chosenExercises.filter((c) =>
        getExercisePrimaryMuscleKeys(c, db).some((k) => k.startsWith('chest_'))
      ).length;
      const chosenBackCount = chosenExercises.filter((c) =>
        getExercisePrimaryMuscleKeys(c, db).some((k) => k.startsWith('back_'))
      ).length;

      if (isTri) {
        if (chosenTriCount >= 2) return false;
        if (selectedSplits.includes('upper_push') && chosenTriCount >= Math.max(1, chosenChestCount)) return false;
        const hasLongHeadIso = chosenExercises.some(
          (c) => c.id === 'db_skullcrusher' || c.id === 'db_triceps_overhead'
        );
        if (hasLongHeadIso && (ex.id === 'db_skullcrusher' || ex.id === 'db_triceps_overhead')) return false;
      }
      if (isBic) {
        if (chosenBicCount >= 2) return false;
        if (selectedSplits.includes('upper_pull') && chosenBicCount >= Math.max(1, chosenBackCount)) return false;
      }
      if (isCalf && chosenCalfCount >= 1) return false;
    }

    if (
      selectedSplits.length === 1 &&
      (selectedSplits[0] === 'upper' || selectedSplits[0] === 'full_body') &&
      isCandidatePushEx(ex)
    ) {
      const { pushC, pullC } = getSessionPushPullCounts();
      const isUpperMode = selectedSplits[0] === 'upper';
      const maxPushAllowed = isUpperMode
        ? targetCount >= 8
          ? 4
          : targetCount >= 6
            ? 3
            : 2
        : targetCount >= 8
          ? 3
          : 2;
      if (pushC >= maxPushAllowed) return false;
      if (failedPullSlotsCount > 0 && pullC === 0 && pushC >= 2) return false;
    }

    if (isFunctionalOnlyActive && !isFunctionalFitnessExercise(ex, db)) return false;
    if (ignorePrevSessionBanInSlot ? userExplicitExcludedIds.has(ex.id) : wishParsed.excludedIds.has(ex.id)) {
      return false;
    }
    if (
      !ignorePrevSessionBanInSlot &&
      !loadRecovery.isFreshStart &&
      loadRecovery.softenMuscleGroups.size > 0 &&
      getExerciseFatigueLoad(ex, db) === 'high' &&
      doesExerciseHitSoftenGroup(ex, loadRecovery.softenMuscleGroups, db)
    ) {
      return false;
    }
    if (userLevel === 'beginner' && getExerciseDifficultyLevel(ex, db) === 'advanced') return false;

    const exNameNorm = normSearchText(ex.name || '');
    const exIdNorm = normSearchText(ex.id || '');
    const famNorm = normSearchText(getExerciseMovementFamily(ex));
    if (
      wishParsed.excludedKeywords.some((kw) => {
        const nkw = normSearchText(kw);
        return nkw.length >= 2 && (exNameNorm.includes(nkw) || exIdNorm.includes(nkw) || famNorm.includes(nkw));
      })
    ) {
      return false;
    }

    const fam = getExerciseMovementFamily(ex);
    if (fam && usedFamilies.has(fam)) return false;

    if (fam === 'squat_or_clean_press_complex' && (usedFamilies.has('vertical_shoulder_press') || usedFamilies.has('bilateral_squat'))) return false;
    if ((fam === 'vertical_shoulder_press' || fam === 'bilateral_squat') && usedFamilies.has('squat_or_clean_press_complex')) return false;
    if (fam === 'swing_goblet_complex' && (usedFamilies.has('bilateral_squat') || usedFamilies.has('ballistic_hip_hinge') || usedFamilies.has('hip_hinge_rdl_deadlift'))) return false;
    if ((fam === 'bilateral_squat' || fam === 'ballistic_hip_hinge' || fam === 'hip_hinge_rdl_deadlift') && usedFamilies.has('swing_goblet_complex')) return false;
    if (fam === 'rdl_high_pull_complex' && (usedFamilies.has('hip_hinge_rdl_deadlift') || usedFamilies.has('row_high_pull_cuban'))) return false;
    if ((fam === 'hip_hinge_rdl_deadlift' || fam === 'row_high_pull_cuban') && usedFamilies.has('rdl_high_pull_complex')) return false;
    if ((fam === 'lunge_curl_press_complex' || fam === 'lunge_knee_drive_complex' || fam === 'lunge_chop_rotational') && usedFamilies.has('unilateral_lunge_split')) return false;
    if (fam === 'unilateral_lunge_split' && (usedFamilies.has('lunge_curl_press_complex') || usedFamilies.has('lunge_knee_drive_complex') || usedFamilies.has('lunge_chop_rotational'))) return false;

    const mediaId = getExerciseMediaId(ex);
    if (mediaId && usedMediaIds.has(mediaId)) return false;

    if (hasBiomechAngleAndMuscleConflict(ex, chosenExercises, db)) return false;

    const anat = getExerciseAnatomy(ex, db);
    if (!isComplexFlow && !isFunctionalOnlyActive && (!hasLowerOrFullOrFuncSplit || !allowLowerUpperComplexInSlot)) {
      if (ex.isComplex || anat.isComplex || anat.isLowerUpperComplex || anat.isFullBodyMetcon) {
        return false;
      }
    }

    const isOnlyUpperSplit = !hasLowerOrFullOrFuncSplit;
    const isOnlyLowerSplit = !isComplexFlow && selectedSplits.every((s) => s === 'lower' || s === 'iso_legs');
    const effCat = getEffectiveExerciseCategory(ex);
    if (isOnlyUpperSplit && ['legs_quad', 'legs_hinge', 'legs_calves'].includes(effCat) && ex.id !== 'bw_hyperextension') {
      return false;
    }
    if (isOnlyLowerSplit && (effCat === 'push' || effCat === 'pull')) {
      return false;
    }

    if (hasAdjacentDaySubMuscleRule && hasAdjacentDayPrimarySubMuscleOverlap(ex)) {
      return false;
    }

    return true;
  };

  const scoreCandidateBy31SubMuscles = (ex: BiomechExerciseLike): number => {
    const anat = getExerciseAnatomy(ex, db);
    const p31 =
      Array.isArray(anat.primarySubKeys) && anat.primarySubKeys.length > 0
        ? anat.primarySubKeys
        : getExercisePrimaryMuscleKeys(ex, db);
    const s31 = Array.isArray(anat.secondarySubKeys) ? anat.secondarySubKeys : [];
    const candSpec = resolveExerciseBiomechanics(ex.name, ex.muscle || '', ex.category, ex.id, db);
    const isCandLengthened = Boolean(candSpec.lengthened);
    let totalScore = 0;

    const evalSubKey31 = (k31: string, roleWeight: number, denom: number) => {
      const sessCnt = sessionSubKey31Counts[k31] || 0;
      const wkSets = weeklySubKey31Sets7d[k31] || 0;
      const fatSets = activeSubKey31Fatigue[k31] || 0;
      const broad = SUB31_BROAD_LOOKUP[k31] || k31;
      const isBroadFatigued = fatiguedSubKeys48h.has(broad);
      const isAdjacentWorked = hasAdjacentDaySubMuscleRule && adjacentDayWorkedSubKeys31.has(k31);
      const is31Fatigued = isAdjacentWorked || fatSets >= 1.2 || isBroadFatigued;
      const is31Saturated = saturatedSubKeys31.has(k31) || wkSets >= 6.5;
      const is31Deficit = (deficitSubKeys31.has(k31) || deficitSubKeys.has(broad) || wkSets === 0) && !is31Fatigued;

      let kScore = sessCnt * 10 + wkSets * 1.6 + (subKeyCounts[broad] || 0) * 5;
      if (isAdjacentWorked && roleWeight >= 1.0) kScore += 120;
      if (fatSets > 0) {
        kScore += Math.min(34, fatSets * 10);
        if (isCandLengthened && roleWeight >= 1.0 && fatSets >= 0.85) kScore += 8;
      } else if (isBroadFatigued) {
        kScore += 18;
      }
      if (is31Saturated) kScore += 12;
      if (is31Deficit) kScore -= wkSets === 0 && sessCnt === 0 ? 18 : wkSets === 0 ? 12 : 7;

      totalScore += (kScore * roleWeight) / Math.max(1, denom);
    };

    p31.forEach((k) => evalSubKey31(k, 1.0, p31.length));
    s31.forEach((k) => evalSubKey31(k, 0.3, s31.length));
    if (loadRecovery.isFreshStart && getExerciseFatigueLoad(ex, db) === 'high') {
      totalScore -= 6;
    }
    return Math.round(totalScore * 100) / 100;
  };

  const recordChosenExercise = (chosen: BiomechExerciseLike): boolean => {
    const clone: BiomechExerciseLike = { ...chosen };
    if (cooldown3dIds.has(clone.id)) usedCooldownRepeat = true;
    usedIds.push(clone.id);
    weeklyUsedIds.add(clone.id);
    thisWeekUsedIds.add(clone.id);
    const fam = getExerciseMovementFamily(clone);
    if (fam) usedFamilies.add(fam);
    const mediaId = getExerciseMediaId(clone);
    if (mediaId) usedMediaIds.add(mediaId);
    const pBroad = new Set(getExercisePrimaryMuscleKeys(clone, db));
    for (const sk of getExerciseCoveredSubKeys(clone, db)) {
      const isPrim = pBroad.size === 0 || pBroad.has(sk);
      const delta = isPrim ? 1 : 0.35;
      subKeyCounts[sk] = (subKeyCounts[sk] || 0) + delta;
      weeklySubKeyVolume[sk] = (weeklySubKeyVolume[sk] || 0) + delta;
    }
    const anat = getExerciseAnatomy(clone, db);
    const estSets = Number(scheme.sets) || 3;
    for (const pk of anat.primarySubKeys ?? []) {
      sessionSubKey31Counts[pk] = (sessionSubKey31Counts[pk] || 0) + 1;
      weeklySubKey31Sets7d[pk] = (weeklySubKey31Sets7d[pk] || 0) + estSets;
    }
    for (const sk of anat.secondarySubKeys ?? []) {
      sessionSubKey31Counts[sk] = (sessionSubKey31Counts[sk] || 0) + 0.35;
      weeklySubKey31Sets7d[sk] = (weeklySubKey31Sets7d[sk] || 0) + Math.round(estSets * 0.35 * 10) / 10;
    }
    chosenExercises.push(clone);
    return true;
  };

  const applyDoctrineModeFilter = <T extends BiomechExerciseLike>(
    pool: readonly T[],
    filterMode: string,
    strictCompoundOnly = false
  ): T[] => {
    if (!Array.isArray(pool) || pool.length === 0) return [];
    let base = [...pool];
    if (avoidSpinalHingeToday && base.length > 1) {
      const spineSafe = base.filter((e) => !isSpinalAxialLoadedExercise(e, db));
      if (spineSafe.length > 0) base = spineSafe;
    }
    if (filterMode === 'functional') {
      const funcPool = base.filter((e) => isExerciseFunctionalCategory(e, db));
      if (funcPool.length > 0) return funcPool;
    } else if (filterMode === 'bb_isolation') {
      const isoPool = base.filter((e) => !isExerciseFunctionalCategory(e, db) && (e.mechanic === 'isolation' || e.category === 'core'));
      if (isoPool.length > 0) return isoPool;
    } else if (filterMode === 'bb_compound') {
      const compPool = base.filter((e) => !isExerciseFunctionalCategory(e, db) && e.mechanic === 'compound');
      if (compPool.length > 0) {
        const loadedComp = compPool.filter(
          (e) =>
            e.equipment !== 'bodyweight' ||
            e.id === 'bw_pullup' ||
            e.id === 'bw_chinup' ||
            e.id === 'bw_dips' ||
            (avoidSpinalHingeToday && e.id === 'bw_glute_bridge')
        );
        return loadedComp.length > 0 ? loadedComp : compPool;
      }
      if (strictCompoundOnly) {
        return base.filter((e) => e.mechanic === 'compound' || e.isComplex);
      }
    } else if (filterMode === 'bb_only') {
      const bbPool = base.filter((e) => !isExerciseFunctionalCategory(e, db));
      if (bbPool.length > 0) return bbPool;
    }
    return strictCompoundOnly ? base.filter((e) => e.mechanic === 'compound' || e.isComplex) : base;
  };

  const preferWeeklyFreshExercises = <T extends BiomechExerciseLike>(pool: readonly T[]): T[] => {
    if (!Array.isArray(pool) || pool.length === 0) return [...pool];
    let working = [...pool];

    const strictlyFreshAll = working.filter(
      (e) => !cooldown3dIds.has(e.id) && !thisWeekUsedIds.has(e.id) && !weeklyUsedIds.has(e.id)
    );
    if (strictlyFreshAll.length > 0) {
      working = strictlyFreshAll;
    } else {
      const notInCooldown = working.filter((e) => !cooldown3dIds.has(e.id));
      if (notInCooldown.length > 0) {
        working = notInCooldown;
      } else {
        const notInStrictThisWeek = working.filter((e) => !thisWeekUsedIds.has(e.id));
        if (notInStrictThisWeek.length > 0) working = notInStrictThisWeek;
      }
    }

    if (prev48hPrimarySubKeys31.size > 0 && working.length > 1) {
      const notHit48h = working.filter((e) => {
        const p31 = getCandidatePrimary31SubKeys(e);
        return !p31.some((pk) => prev48hPrimarySubKeys31.has(pk));
      });
      if (notHit48h.length > 0) working = notHit48h;
    }

    if (prevSessionFamilies.size > 0 && working.length > 1) {
      const diffFamilyPool = working.filter((e) => !prevSessionFamilies.has(getExerciseMovementFamily(e)));
      if (diffFamilyPool.length > 0) working = diffFamilyPool;
    }

    if (avoidSpinalHingeToday && working.length > 1) {
      const spineSafe = working.filter((e) => !isSpinalAxialLoadedExercise(e, db));
      if (spineSafe.length > 0) working = spineSafe;
    }

    if (working.length > 1) {
      const fresh14d = working.filter((e) => !recent14dIds.has(e.id));
      const baseFresh = fresh14d.length > 0 ? fresh14d : working;
      const notOverusedInMonth = baseFresh.filter(
        (e) => !overusedIds30d.has(e.id) && !overusedIds30d.has(e.name)
      );
      return notOverusedInMonth.length > 0 ? notOverusedInMonth : baseFresh;
    }
    return working;
  };

  const recentGenIds = Array.isArray(input.recentGeneratedIds) ? input.recentGeneratedIds : [];
  const lastDoneMap: Record<string, number> = {};
  for (const h of history) {
    const ts = new Date(h.date || h.timestamp || 0).getTime() || 0;
    for (const ex of h.exercises || []) {
      const id = ex.id || ex.exId;
      if (id && (!lastDoneMap[id] || ts > lastDoneMap[id]!)) lastDoneMap[id] = ts;
    }
  }

  interface SlotSpec {
    subKeys: string[];
    cat: string | string[];
    mode: string;
    allowComplex?: boolean;
    strictIso?: boolean;
    requireRealBack?: boolean;
    requireCompound?: boolean;
  }

  const addSlotEx = (slotSpec: SlotSpec) => {
    const cat = slotSpec.cat || 'push';
    const filterMode = slotSpec.mode || 'any';
    const allowComplex = Boolean(slotSpec.allowComplex);
    const strictIso = Boolean(slotSpec.strictIso);
    const requireRealBack = Boolean(slotSpec.requireRealBack);
    const requireCompound = Boolean(slotSpec.requireCompound);
    const preferredSubKeys = Array.isArray(slotSpec.subKeys) ? slotSpec.subKeys : [];

    const isPureTrapOrCarryOnBackSlot = (ex: BiomechExerciseLike) => {
      const anat = getExerciseAnatomy(ex, db);
      if (Array.isArray(anat.primarySubKeys) && anat.primarySubKeys.length > 1) {
        const hitsUnrequestedFatiguedMuscle = anat.primarySubKeys.some((pk) => {
          const broad = SUB31_BROAD_LOOKUP[pk] || pk;
          return !preferredSubKeys.includes(broad) && !preferredSubKeys.includes(pk) && fatiguedSubKeys48h.has(broad);
        });
        if (hitsUnrequestedFatiguedMuscle) return true;
      }
      if (requireRealBack) return !isRealBackPullExercise(ex, db);
      if (preferredSubKeys.includes('traps')) return false;
      const wantsLatOrMidBack =
        preferredSubKeys.includes('back_lats') || preferredSubKeys.includes('back_mid') || cat === 'pull';
      if (!wantsLatOrMidBack) return false;
      if (ex.id === 'db_dumbbell_shrug_burnout' || ex.id === 'db_farmers_walk') return true;
      if (anat.subKey === 'traps') return true;
      if (Array.isArray(anat.primarySubKeys) && anat.primarySubKeys.length > 0 && anat.primarySubKeys.every((k) => k === 'traps')) {
        return true;
      }
      return false;
    };

    const slotPoolGuard = (ex: BiomechExerciseLike) => {
      if (isPureTrapOrCarryOnBackSlot(ex)) return false;
      if (requireCompound && getExerciseOrderTier(ex, style, db) > 2) return false;
      if (isBurnoutOrFinisherExercise(ex) && chosenExercises.length < Math.max(3, targetCount - 1)) return false;
      return true;
    };

    if (isComplexFlow) {
      let complexPool = db.filter(
        (ex) =>
          (ex.isComplex || (ex.tags && (ex.tags.includes('complex') || ex.tags.includes('flow')))) &&
          isCandidateBiochemicallyCompatible(ex, true)
      );
      const catFiltered = complexPool.filter((ex) => {
        const effCat = getEffectiveExerciseCategory(ex);
        return Array.isArray(cat) ? cat.includes(effCat) : cat === 'any' || effCat === cat;
      });
      if (catFiltered.length > 0) complexPool = catFiltered;
      if (preferredSubKeys.length > 0) {
        const subMatches = complexPool.filter((ex) =>
          getExerciseCoveredSubKeys(ex, db).some((k) => preferredSubKeys.includes(k))
        );
        if (subMatches.length > 0) complexPool = subMatches;
      }
      const freshPool = preferWeeklyFreshExercises(
        filterToUnworkedAdjacentSubMuscles(complexPool, hasAdjacentDaySubMuscleRule)
      );
      let chosen = pickRandom(freshPool);
      if (!chosen) {
        const anyFreshComplex = preferWeeklyFreshExercises(
          filterToUnworkedAdjacentSubMuscles(
            db.filter(
              (ex) =>
                (ex.isComplex || (ex.tags && (ex.tags.includes('complex') || ex.tags.includes('flow')))) &&
                isCandidateBiochemicallyCompatible(ex, true)
            ),
            hasAdjacentDaySubMuscleRule
          )
        );
        chosen = pickRandom(anyFreshComplex);
      }
      if (chosen) {
        recordChosenExercise(chosen);
        return;
      }
    }

    let basePool = filterCatalog(cat, usedIds).filter(
      (e) => isCandidateBiochemicallyCompatible(e, allowComplex) && slotPoolGuard(e)
    );
    if (basePool.length === 0 && (isNarrowEquipFullBody || userLevel === 'beginner')) {
      ignorePrevSessionBanInSlot = true;
      basePool = filterCatalog(cat, usedIds).filter(
        (e) => isCandidateBiochemicallyCompatible(e, allowComplex) && slotPoolGuard(e)
      );
      ignorePrevSessionBanInSlot = false;
    }

    let finalPool: CatalogExercise[] = [];
    if (preferredSubKeys.length > 0) {
      const untouchedToday = preferredSubKeys.filter((sk) => !subKeyCounts[sk]);
      const rawCandidateSubKeys = untouchedToday.length > 0 ? untouchedToday : preferredSubKeys;
      const nonFatiguedCandidates = rawCandidateSubKeys.filter((sk) => !fatiguedSubKeys48h.has(sk));
      const candidateSubKeys = nonFatiguedCandidates.length > 0 ? nonFatiguedCandidates : rawCandidateSubKeys;

      let minWeeklyVol = Infinity;
      for (const sk of candidateSubKeys) {
        const wVol = weeklySubKeyVolume[sk] || 0;
        if (wVol < minWeeklyVol) minWeeklyVol = wVol;
      }
      const lowestWeeklySubKeys = candidateSubKeys.filter((sk) => (weeklySubKeyVolume[sk] || 0) === minWeeklyVol);
      const targetKeys = lowestWeeklySubKeys.length > 0 ? lowestWeeklySubKeys : candidateSubKeys;

      const matchesPrimaryFor = (keys: readonly string[]) => (ex: BiomechExerciseLike) => {
        if (!slotPoolGuard(ex)) return false;
        if (strictIso) {
          const fam = getExerciseMovementFamily(ex);
          if (fam === 'plank_or_hinge_renegade_row' || fam === 'ballistic_hip_hinge') return false;
          if (selectedSplit === 'iso_shoulders' && getExerciseAngleVector(ex) === 'pull_hinge_unsupported_back') return false;
        }
        const anat = getExerciseAnatomy(ex, db);
        if (keys.includes(anat.subKey)) return true;
        if (Array.isArray(anat.primarySubKeys)) {
          return anat.primarySubKeys.some(
            (pk) => keys.includes(pk) || Boolean(SUB31_BROAD_LOOKUP[pk] && keys.includes(SUB31_BROAD_LOOKUP[pk]!))
          );
        }
        return false;
      };

      const matchesPrimaryMuscleKeysFor = (keys: readonly string[]) => (ex: BiomechExerciseLike) => {
        if (!slotPoolGuard(ex)) return false;
        if (strictIso) {
          if (getEffectiveExerciseCategory(ex) === 'conditioning') return false;
          const fam = getExerciseMovementFamily(ex);
          if (['ballistic_hip_hinge', 'plank_or_hinge_renegade_row', 'gorilla_clean_complex', 'rdl_high_pull_complex'].includes(fam)) {
            return false;
          }
          if (selectedSplit === 'iso_shoulders' && getExerciseAngleVector(ex) === 'pull_hinge_unsupported_back') return false;
        }
        const pList = getExercisePrimaryMuscleKeys(ex, db);
        return keys.some((k) => pList.includes(k));
      };

      const matchesAnyCoveredFor = (keys: readonly string[]) => (ex: BiomechExerciseLike) => {
        if (!slotPoolGuard(ex)) return false;
        if (strictIso && getEffectiveExerciseCategory(ex) === 'conditioning') return false;
        return getExerciseCoveredSubKeys(ex, db).some((k) => keys.includes(k));
      };

      const freshBasePool = basePool.filter(
        (e) => !cooldown3dIds.has(e.id) && !thisWeekUsedIds.has(e.id) && !weeklyUsedIds.has(e.id)
      );
      const findSubMatchesIn = (poolToSearch: readonly CatalogExercise[]) => {
        let m = poolToSearch.filter(matchesPrimaryFor(targetKeys));
        if (m.length === 0) m = poolToSearch.filter(matchesPrimaryFor(candidateSubKeys));
        if (m.length === 0) m = poolToSearch.filter(matchesPrimaryMuscleKeysFor(targetKeys));
        if (m.length === 0) m = poolToSearch.filter(matchesPrimaryMuscleKeysFor(candidateSubKeys));
        if (m.length === 0 && !strictIso) m = poolToSearch.filter(matchesAnyCoveredFor(targetKeys));
        if (m.length === 0 && !strictIso) m = poolToSearch.filter(matchesAnyCoveredFor(candidateSubKeys));
        return m;
      };

      let subKeyMatches = freshBasePool.length > 0 ? findSubMatchesIn(freshBasePool) : [];
      if (subKeyMatches.length === 0) subKeyMatches = findSubMatchesIn(basePool);
      if (subKeyMatches.length === 0) {
        subKeyMatches = db.filter(
          (ex) =>
            isCandidateBiochemicallyCompatible(ex, allowComplex) &&
            slotPoolGuard(ex) &&
            (Array.isArray(cat) ? cat.includes(getEffectiveExerciseCategory(ex)) : cat === 'any' || getEffectiveExerciseCategory(ex) === cat) &&
            (matchesPrimaryFor(candidateSubKeys)(ex) ||
              matchesPrimaryMuscleKeysFor(candidateSubKeys)(ex) ||
              (!strictIso && matchesAnyCoveredFor(candidateSubKeys)(ex)))
        );
      }
      if (subKeyMatches.length === 0 && strictIso) {
        subKeyMatches = db.filter(
          (ex) =>
            isCandidateBiochemicallyCompatible(ex, allowComplex) &&
            slotPoolGuard(ex) &&
            (Array.isArray(cat) ? cat.includes(getEffectiveExerciseCategory(ex)) : getEffectiveExerciseCategory(ex) === cat) &&
            (matchesPrimaryFor(preferredSubKeys)(ex) || matchesPrimaryMuscleKeysFor(preferredSubKeys)(ex))
        );
      }

      subKeyMatches = applyDoctrineModeFilter(subKeyMatches, filterMode, requireCompound);
      subKeyMatches = preferWeeklyFreshExercises(subKeyMatches);

      if (hasAdjacentDaySubMuscleRule) {
        subKeyMatches = filterToUnworkedAdjacentSubMuscles(subKeyMatches, true);
        if (subKeyMatches.length === 0 && !strictIso) {
          subKeyMatches = filterToUnworkedAdjacentSubMuscles(
            preferWeeklyFreshExercises(applyDoctrineModeFilter(basePool, filterMode, requireCompound)),
            true
          );
        }
      }

      if (customWish && customWish.trim() && subKeyMatches.length > 1) {
        const wLow = customWish.toLocaleLowerCase('tr-TR');
        const getSynergyTags = (ex: CatalogExercise) => {
          const anat = getExerciseAnatomy(ex, db);
          const secText = `${anat.secondary || ''} ${(ex.secondaryMuscles || []).join(' ')} ${ex.cue || ''} ${ex.name || ''}`.toLocaleLowerCase('tr-TR');
          const idStr = String(ex.id || '');
          const tags: string[] = [];
          if (/sırt|kanat|row|çekiş|lat|trapez/.test(wLow)) {
            if (
              /sırt|kanat|trapez|rhomboid|arka omuz|alt bel|torasik/.test(secText) ||
              /front_squat|goblet_squat|zercher_squat|deadlift|rdl|swing|clean|snatch|farmers_walk|suitcase_carry|renegade|pull_through/.test(idStr)
            ) {
              tags.push('Sırt');
            }
          }
          if (/kol|biceps|triceps|pazu|arka kol|ön kol/.test(wLow)) {
            if (
              /triceps|biceps|ön kol|kavrama|kol/.test(secText) ||
              /pushup|bench|incline_press|floor_press|dips|overhead_press|arnold_press|push_press|thruster|clean|row|pullup|chinup|pulldown|farmers_walk|suitcase_carry|deadlift|rdl|swing|goblet_squat|front_squat|hanging/.test(idStr)
            ) {
              tags.push('Kol');
            }
          }
          if (/omuz|deltoid/.test(wLow) && /omuz|deltoid|trapez/.test(secText)) tags.push('Omuz');
          if (/göğüs|chest|şınav|bench/.test(wLow) && /göğüs|pectoral/.test(secText)) tags.push('Göğüs');
          if (/karın|core|abs|plank/.test(wLow) && /core|karın|oblik/.test(secText)) tags.push('Core');
          return tags;
        };
        const withSynergy = subKeyMatches.filter((ex) => getSynergyTags(ex).length > 0);
        if (withSynergy.length > 0) subKeyMatches = withSynergy;
      }

      if (subKeyMatches.length > 1) {
        let minOverlapScore = Infinity;
        const scored = subKeyMatches.map((ex) => {
          const overlapScore = scoreCandidateBy31SubMuscles(ex);
          if (overlapScore < minOverlapScore) minOverlapScore = overlapScore;
          return { ex, overlapScore };
        });
        const freshest = scored.filter((item) => item.overlapScore <= minOverlapScore + 2.5).map((item) => item.ex);
        if (freshest.length > 0) subKeyMatches = freshest;
      }

      finalPool = subKeyMatches;
    } else {
      finalPool = filterToUnworkedAdjacentSubMuscles(
        preferWeeklyFreshExercises(applyDoctrineModeFilter(basePool, filterMode, requireCompound)),
        hasAdjacentDaySubMuscleRule
      );
    }

    if (isComplexFlow && finalPool.length > 0) {
      const complexPreferred = finalPool.filter(
        (e) => e.isComplex || (e.tags && (e.tags.includes('complex') || e.tags.includes('flow')))
      );
      if (complexPreferred.length > 0) finalPool = complexPreferred;
    }

    const isConditioningMovementExercise = (ex: BiomechExerciseLike) => {
      const effCat = getEffectiveExerciseCategory(ex);
      return (
        effCat === 'conditioning' ||
        ex.category === 'conditioning' ||
        effCat === 'cardio' ||
        ex.category === 'cardio'
      );
    };
    const hasConditioningNeed =
      style === 'paced_conditioning' ||
      goal === 'endurance' ||
      /kondisyon|kardiyo|cardio|hiit|yağ yak|nabız|metabolik|dayanıklılık/.test(
        customWish.toLocaleLowerCase('tr-TR')
      );

    if (hasConditioningNeed) {
      const isoExcludeRegex = /curl|extension|fly|raise|kickback|shrug|calf|wrist|face_pull|pullover|concentration|preacher|hammer/i;
      const isCondCandidate = (e: CatalogExercise) =>
        isConditioningMovementExercise(e) ||
        (!isoExcludeRegex.test(e.id || '') &&
          !isoExcludeRegex.test(e.name || '') &&
          (e.equipment === 'bodyweight' ||
            e.isComplex ||
            /burpee|swing|thruster|snatch|clean|man_maker|manmaker|jump|mountain|jack|rope|row|carry|walk|skater|thrust|lunge|squat|pushup|push_up|plank|twist|bear|step|cardio|conditioning|high_knee/i.test(
              `${e.id || ''} ${e.name || ''}`
            )));
      let pureCond = finalPool.filter(isConditioningMovementExercise);
      if (pureCond.length === 0) {
        pureCond = db.filter(
          (e) => isCandidateBiochemicallyCompatible(e, true) && slotPoolGuard(e) && isConditioningMovementExercise(e)
        );
      }
      if (pureCond.length > 0) {
        finalPool = pureCond;
      } else {
        let condPreferred = finalPool.filter(isCondCandidate);
        if (condPreferred.length === 0) {
          condPreferred = db.filter(
            (e) => isCandidateBiochemicallyCompatible(e, true) && slotPoolGuard(e) && isCondCandidate(e)
          );
        }
        if (condPreferred.length > 0) finalPool = condPreferred;
      }
    } else {
      if (finalPool.length > 0) {
        const nonCondPool = finalPool.filter((e) => !isConditioningMovementExercise(e));
        if (nonCondPool.length > 0) finalPool = nonCondPool;
      }
      if (style === 'paced_strength' || goal === 'strength') {
        const compOnly = finalPool.filter((e) => e.mechanic === 'compound' || e.isComplex);
        if (compOnly.length > 0) finalPool = compOnly;
        if (style === 'paced_strength') {
          const strRegex = /squat|deadlift|rdl|bench|press|row|pullup|chinup|pulldown|clean|thruster/i;
          const strPreferred = finalPool.filter((e) => strRegex.test(e.id || '') || strRegex.test(e.name || ''));
          if (strPreferred.length > 0) finalPool = strPreferred;
        }
      }
    }

    if (finalPool.length > 1) {
      if (!input.weeklyContext && recentGenIds.length > 0) {
        const recentGenSet = new Set(recentGenIds);
        const notJustGen = finalPool.filter((e) => !recentGenSet.has(e.id));
        if (notJustGen.length > 0) finalPool = notJustGen;
      }
      if (finalPool.length > 2) {
        const sortedByStale = [...finalPool].sort(
          (a, b) => (lastDoneMap[a.id] || 0) - (lastDoneMap[b.id] || 0)
        );
        const topCount = Math.max(2, Math.ceil(sortedByStale.length * 0.6));
        finalPool = sortedByStale.slice(0, topCount);
      }
    }

    const isFuncDoctrine = activeDoctrineKey === 'func_hybrid' || activeDoctrineKey === 'func_pure';
    if (isFuncDoctrine && finalPool.length > 1) {
      const funcPreferred = finalPool.filter((e) => isExerciseFunctionalCategory(e, db));
      if (funcPreferred.length > 0) finalPool = funcPreferred;
    }

    if (!isUnlimitedDuration && chosenExercises.length >= 2 && finalPool.length > 1) {
      const withinBudget = finalPool.filter(
        (cand) => getLiveEstSec([...chosenExercises, cand]) <= targetDurationSec * 1.18
      );
      if (withinBudget.length > 0) finalPool = withinBudget;
    }

    let chosen: CatalogExercise | null = pickRandom(finalPool);
    if (!chosen && !strictIso) {
      let modeBase = filterToUnworkedAdjacentSubMuscles(
        preferWeeklyFreshExercises(applyDoctrineModeFilter(basePool, filterMode, requireCompound)),
        hasAdjacentDaySubMuscleRule
      );
      if (isFuncDoctrine) {
        const funcModeBase = modeBase.filter((e) => isExerciseFunctionalCategory(e, db));
        if (funcModeBase.length > 0) modeBase = funcModeBase;
      }
      if (!hasConditioningNeed) {
        const nonCondMode = modeBase.filter((e) => !isConditioningMovementExercise(e));
        if (nonCondMode.length > 0) modeBase = nonCondMode;
      }
      if (goal === 'strength' || style === 'paced_strength') {
        const modeComp = modeBase.filter((e) => e.mechanic === 'compound' || e.isComplex);
        if (modeComp.length > 0) modeBase = modeComp;
      }
      chosen = pickRandom(modeBase);
    }
    if (!chosen && !strictIso && !requireRealBack) {
      const relatedCat =
        cat === 'legs_quad' || cat === 'legs_hinge' ? ['legs_quad', 'legs_hinge'] : cat;
      let fallbackPool = filterToUnworkedAdjacentSubMuscles(
        preferWeeklyFreshExercises(
          db.filter((ex) => {
            if (!isCandidateBiochemicallyCompatible(ex, allowComplex) || !slotPoolGuard(ex)) return false;
            const effCat = getEffectiveExerciseCategory(ex);
            return Array.isArray(relatedCat) ? relatedCat.includes(effCat) : effCat === relatedCat;
          })
        ),
        hasAdjacentDaySubMuscleRule
      );
      if (!hasConditioningNeed) {
        const nonCondFb = fallbackPool.filter((e) => !isConditioningMovementExercise(e));
        if (nonCondFb.length > 0) fallbackPool = nonCondFb;
      }
      if (goal === 'strength' || style === 'paced_strength') {
        const fbComp = fallbackPool.filter((e) => e.mechanic === 'compound' || e.isComplex);
        if (fbComp.length > 0) fallbackPool = fbComp;
      }
      chosen = pickRandom(fallbackPool);
    }
    if (!chosen && (isComplexFlow || style === 'paced_conditioning')) {
      const nonTwinAnyCatPool = filterToUnworkedAdjacentSubMuscles(
        preferWeeklyFreshExercises(
          db.filter((ex) => isCandidateBiochemicallyCompatible(ex, hasLowerOrFullOrFuncSplit) && slotPoolGuard(ex))
        ),
        hasAdjacentDaySubMuscleRule
      );
      chosen = pickRandom(nonTwinAnyCatPool);
    }
    if (chosen) {
      recordChosenExercise(chosen);
    } else {
      const isPullSlot = cat === 'pull' || (Array.isArray(cat) && cat.includes('pull')) || requireRealBack;
      if (isPullSlot) failedPullSlotsCount++;
    }
  };

  const getAnatomicalSlotsForSplit = (splitKey: string, doctrineKey: AiDoctrineKey): SlotSpec[] => {
    const isPureBb = doctrineKey === 'bb_pure';
    const isFuncDom = doctrineKey === 'func_hybrid' || doctrineKey === 'func_pure';
    const isBalanced = doctrineKey === 'balanced_hybrid';

    if (isComplexFlow) {
      return [
        { subKeys: ['shoulders_front', 'legs_quad'], cat: ['push', 'legs_quad', 'conditioning'], mode: 'any', allowComplex: true },
        { subKeys: ['legs_quad', 'legs_glutes'], cat: 'legs_quad', mode: 'any', allowComplex: true },
        { subKeys: ['legs_hamstrings', 'back_mid'], cat: ['pull', 'legs_hinge'], mode: 'any', allowComplex: true },
        { subKeys: ['back_lats', 'shoulders_rear', 'core_front'], cat: ['pull', 'core'], mode: 'any', allowComplex: true },
        { subKeys: ['legs_quad', 'legs_hamstrings'], cat: ['legs_quad', 'legs_hinge', 'conditioning'], mode: 'any', allowComplex: true },
      ];
    }

    if (splitKey === 'iso_chest') {
      return [
        { subKeys: ['chest_mid'], cat: 'push', mode: 'bb_compound', strictIso: true, requireCompound: true },
        { subKeys: ['chest_upper'], cat: 'push', mode: 'bb_compound', strictIso: true, requireCompound: true },
        { subKeys: ['chest_lower', 'chest_mid'], cat: 'push', mode: 'bb_compound', strictIso: true, requireCompound: true },
        { subKeys: ['chest_mid', 'chest_upper'], cat: 'push', mode: 'bb_compound', strictIso: true },
        { subKeys: ['chest_mid', 'chest_upper'], cat: 'push', mode: 'bb_isolation', strictIso: true },
        { subKeys: ['chest_upper', 'chest_mid'], cat: 'push', mode: 'bb_isolation', strictIso: true },
        { subKeys: ['chest_lower', 'chest_mid'], cat: 'push', mode: 'bb_isolation', strictIso: true },
        { subKeys: ['chest_mid', 'chest_lower'], cat: 'push', mode: 'any', strictIso: true },
      ];
    }
    if (splitKey === 'iso_back') {
      return [
        { subKeys: ['back_lats'], cat: 'pull', mode: 'bb_compound', strictIso: true, requireRealBack: true, requireCompound: true },
        { subKeys: ['back_mid'], cat: 'pull', mode: isFuncDom ? 'functional' : 'bb_compound', strictIso: true, requireRealBack: true, requireCompound: true },
        { subKeys: ['back_lats', 'back_mid'], cat: 'pull', mode: 'bb_compound', strictIso: true, requireRealBack: true },
        { subKeys: ['back_mid', 'back_lats'], cat: 'pull', mode: 'any', strictIso: true, requireRealBack: true },
        { subKeys: ['back_mid', 'back_lats'], cat: 'pull', mode: 'bb_isolation', strictIso: true, requireRealBack: true },
        { subKeys: ['back_lats', 'back_mid'], cat: 'pull', mode: 'any', strictIso: true },
        { subKeys: ['back_mid'], cat: 'pull', mode: 'any', strictIso: true },
        { subKeys: ['back_lats'], cat: 'pull', mode: 'any', strictIso: true },
      ];
    }
    if (splitKey === 'iso_shoulders') {
      return [
        { subKeys: ['shoulders_front'], cat: 'push', mode: 'bb_compound', strictIso: true, requireCompound: true },
        { subKeys: ['shoulders_front', 'shoulders_side'], cat: 'push', mode: 'bb_compound', strictIso: true },
        { subKeys: ['shoulders_side'], cat: 'push', mode: 'bb_isolation', strictIso: true },
        { subKeys: ['shoulders_rear'], cat: 'pull', mode: 'bb_isolation', strictIso: true },
        { subKeys: ['shoulders_front', 'shoulders_side'], cat: 'push', mode: 'bb_isolation', strictIso: true },
        { subKeys: ['shoulders_rear'], cat: 'pull', mode: 'any', strictIso: true },
        { subKeys: ['shoulders_side', 'shoulders_rear'], cat: ['push', 'pull'], mode: 'bb_isolation', strictIso: true },
        { subKeys: ['shoulders_side', 'shoulders_rear'], cat: ['push', 'pull'], mode: 'any', strictIso: true },
      ];
    }
    if (splitKey === 'iso_arms') {
      return [
        { subKeys: ['biceps'], cat: 'pull', mode: 'bb_isolation', strictIso: true },
        { subKeys: ['triceps_long'], cat: 'push', mode: 'bb_isolation', strictIso: true },
        { subKeys: ['biceps'], cat: 'pull', mode: 'any', strictIso: true },
        { subKeys: ['triceps_lateral'], cat: 'push', mode: 'any', strictIso: true },
        { subKeys: ['biceps'], cat: 'pull', mode: 'any', strictIso: true },
        { subKeys: ['triceps_long', 'triceps_lateral'], cat: 'push', mode: 'any', strictIso: true },
        { subKeys: ['biceps'], cat: 'pull', mode: 'any', strictIso: true },
        { subKeys: ['triceps_lateral', 'triceps_long'], cat: 'push', mode: 'any', strictIso: true },
      ];
    }
    if (splitKey === 'iso_legs' || splitKey === 'lower') {
      const isPureIsoLegs = splitKey === 'iso_legs';
      return [
        { subKeys: ['legs_quad'], cat: 'legs_quad', mode: 'bb_compound', strictIso: isPureIsoLegs, requireCompound: true },
        { subKeys: ['legs_hamstrings', 'legs_glutes'], cat: 'legs_hinge', mode: isFuncDom ? 'functional' : 'bb_compound', strictIso: isPureIsoLegs, requireCompound: true },
        { subKeys: ['legs_quad'], cat: 'legs_quad', mode: isFuncDom ? 'functional' : 'bb_compound', strictIso: isPureIsoLegs },
        { subKeys: ['legs_glutes', 'legs_hamstrings'], cat: 'legs_hinge', mode: 'bb_compound', strictIso: isPureIsoLegs },
        { subKeys: ['legs_hamstrings'], cat: 'legs_hinge', mode: 'bb_isolation', strictIso: isPureIsoLegs },
        { subKeys: ['legs_quad', 'legs_glutes'], cat: ['legs_quad', 'legs_hinge'], mode: 'bb_isolation', strictIso: isPureIsoLegs },
        { subKeys: ['legs_calves', 'legs_glutes'], cat: ['legs_quad', 'legs_hinge'], mode: 'bb_isolation', strictIso: isPureIsoLegs },
        isPureIsoLegs
          ? { subKeys: ['legs_glutes', 'legs_calves'], cat: ['legs_hinge', 'legs_quad'], mode: 'bb_isolation', strictIso: true }
          : { subKeys: ['core_front', 'core_obliques'], cat: 'core', mode: isPureBb ? 'any' : 'functional' },
      ];
    }
    if (splitKey === 'iso_core' || splitKey === 'core') {
      return [
        { subKeys: ['core_front'], cat: 'core', mode: 'any', strictIso: true },
        { subKeys: ['core_obliques'], cat: 'core', mode: isPureBb ? 'any' : 'functional', strictIso: true },
        { subKeys: ['core_front'], cat: 'core', mode: 'any', strictIso: true },
        { subKeys: ['core_obliques'], cat: 'core', mode: 'functional', strictIso: true },
        { subKeys: ['core_front'], cat: 'core', mode: 'any', strictIso: true },
        { subKeys: ['core_obliques'], cat: 'core', mode: 'any', strictIso: true },
        { subKeys: ['core_front'], cat: 'core', mode: 'any', strictIso: true },
        { subKeys: ['core_obliques'], cat: 'core', mode: 'any', strictIso: true },
      ];
    }
    if (splitKey === 'upper_push') {
      return [
        { subKeys: ['chest_mid'], cat: 'push', mode: isFuncDom ? 'functional' : 'bb_compound', requireCompound: true },
        { subKeys: ['chest_upper'], cat: 'push', mode: 'bb_compound', requireCompound: true },
        { subKeys: ['shoulders_front'], cat: 'push', mode: isPureBb ? 'bb_compound' : isFuncDom || isBalanced ? 'functional' : 'bb_compound', requireCompound: true },
        { subKeys: ['chest_lower', 'chest_mid'], cat: 'push', mode: 'bb_compound' },
        { subKeys: ['shoulders_side'], cat: 'push', mode: 'bb_isolation' },
        { subKeys: ['triceps_long'], cat: 'push', mode: 'bb_isolation' },
        { subKeys: ['triceps_lateral'], cat: 'push', mode: 'bb_isolation' },
        { subKeys: ['core_front', 'core_obliques'], cat: 'core', mode: isPureBb ? 'any' : 'functional' },
      ];
    }
    if (splitKey === 'upper_pull') {
      return [
        { subKeys: ['back_lats'], cat: 'pull', mode: 'bb_compound', requireRealBack: true, requireCompound: true },
        { subKeys: ['back_mid'], cat: 'pull', mode: isFuncDom ? 'functional' : 'bb_compound', requireRealBack: true, requireCompound: true },
        { subKeys: ['back_lats', 'back_mid'], cat: 'pull', mode: 'bb_compound', requireRealBack: true },
        { subKeys: ['shoulders_rear'], cat: 'pull', mode: 'bb_isolation' },
        { subKeys: ['biceps'], cat: 'pull', mode: 'bb_isolation' },
        { subKeys: ['biceps'], cat: 'pull', mode: 'bb_isolation' },
        { subKeys: ['core_obliques', 'core_front'], cat: 'core', mode: isPureBb ? 'any' : 'functional' },
        { subKeys: ['core_front', 'core_obliques'], cat: 'core', mode: isPureBb ? 'any' : 'functional' },
      ];
    }
    if (splitKey === 'upper') {
      const shouldersTaxedInUpper =
        fatiguedSubKeys48h.has('shoulders_front') ||
        fatiguedSubKeys48h.has('shoulders_side') ||
        Boolean(
          Number(activeWeeklyCtx.lastSessionMuscleSets['Omuz']) >= 6 &&
            (activeWeeklyCtx.lastSessionHoursAgo === null || activeWeeklyCtx.lastSessionHoursAgo <= 60)
        );
      return [
        { subKeys: ['chest_upper', 'chest_mid'], cat: 'push', mode: 'bb_compound', requireCompound: true },
        { subKeys: ['back_lats'], cat: 'pull', mode: 'bb_compound', requireRealBack: true, requireCompound: true },
        shouldersTaxedInUpper
          ? { subKeys: ['chest_mid', 'chest_lower'], cat: 'push', mode: 'bb_compound', requireCompound: true }
          : { subKeys: ['shoulders_front', 'shoulders_side'], cat: 'push', mode: 'bb_compound', requireCompound: true },
        { subKeys: ['back_mid'], cat: 'pull', mode: isFuncDom && !avoidSpinalHingeToday ? 'functional' : 'bb_compound', requireRealBack: true, requireCompound: true },
        { subKeys: ['chest_mid', 'chest_upper', 'chest_lower'], cat: 'push', mode: 'bb_compound', requireCompound: true },
        { subKeys: ['shoulders_rear'], cat: 'pull', mode: 'bb_isolation' },
        { subKeys: ['biceps'], cat: 'pull', mode: 'bb_isolation' },
        { subKeys: ['triceps_long', 'triceps_lateral'], cat: 'push', mode: 'bb_isolation' },
      ];
    }
    if (splitKey === 'functional') {
      return [
        { subKeys: ['shoulders_front', 'legs_quad'], cat: ['push', 'legs_quad', 'conditioning'], mode: 'functional', allowComplex: true, requireCompound: true },
        { subKeys: ['legs_hamstrings', 'legs_glutes'], cat: ['legs_hinge'], mode: 'functional', allowComplex: true, requireCompound: true },
        { subKeys: ['back_mid', 'back_lats'], cat: 'pull', mode: 'functional', allowComplex: true, requireRealBack: true, requireCompound: true },
        { subKeys: ['legs_quad'], cat: 'legs_quad', mode: 'functional', allowComplex: true, requireCompound: true },
        { subKeys: ['chest_mid', 'triceps_lateral'], cat: ['push'], mode: 'functional', allowComplex: true },
        { subKeys: ['shoulders_rear'], cat: 'pull', mode: 'functional', allowComplex: true },
        { subKeys: ['core_obliques'], cat: 'core', mode: 'functional', allowComplex: true },
        { subKeys: ['core_front'], cat: ['core', 'conditioning'], mode: 'functional', allowComplex: true },
      ];
    }

    if (isFuncDom) {
      return getAnatomicalSlotsForSplit('functional', doctrineKey);
    }
    const shouldersTaxedInFull =
      fatiguedSubKeys48h.has('shoulders_front') ||
      fatiguedSubKeys48h.has('shoulders_side') ||
      Boolean(
        Number(activeWeeklyCtx.lastSessionMuscleSets['Omuz']) >= 6 &&
          (activeWeeklyCtx.lastSessionHoursAgo === null || activeWeeklyCtx.lastSessionHoursAgo <= 60)
      );
    const bicepsWeeklyDirect = Number(granularSets7d['Ön Kol/Biceps'] || 0);
    const tricepsWeeklyDirect = Number(granularSets7d['Arka Kol/Triceps'] || 0);
    const preferBicepsArmSlot = bicepsWeeklyDirect <= tricepsWeeklyDirect;
    return [
      { subKeys: ['legs_quad'], cat: 'legs_quad', mode: isFuncDom ? 'functional' : 'bb_compound', allowComplex: false, requireCompound: true },
      { subKeys: ['chest_upper', 'chest_mid'], cat: 'push', mode: isFuncDom ? 'functional' : 'bb_compound', allowComplex: false, requireCompound: true },
      { subKeys: ['back_lats', 'back_mid'], cat: 'pull', mode: isFuncDom && !avoidSpinalHingeToday ? 'functional' : 'bb_compound', allowComplex: false, requireRealBack: true, requireCompound: true },
      { subKeys: ['legs_glutes', 'legs_hamstrings'], cat: 'legs_hinge', mode: avoidSpinalHingeToday ? 'any' : isPureBb ? 'bb_compound' : isFuncDom || isBalanced ? 'functional' : 'bb_compound', allowComplex: false, requireCompound: true },
      shouldersTaxedInFull
        ? { subKeys: ['back_mid', 'shoulders_rear'], cat: 'pull', mode: 'any', allowComplex: false }
        : { subKeys: ['shoulders_rear', 'back_mid'], cat: 'pull', mode: isPureBb ? 'bb_isolation' : isFuncDom ? 'functional' : 'any', allowComplex: false },
      { subKeys: ['core_front', 'core_obliques'], cat: 'core', mode: isPureBb ? 'any' : 'functional', allowComplex: false },
      shouldersTaxedInFull
        ? { subKeys: ['biceps', 'triceps_long'], cat: preferBicepsArmSlot ? 'pull' : 'push', mode: 'bb_isolation', allowComplex: false }
        : { subKeys: ['shoulders_side', 'shoulders_front'], cat: 'push', mode: isPureBb ? 'bb_isolation' : 'any', allowComplex: false },
      preferBicepsArmSlot
        ? { subKeys: ['biceps'], cat: 'pull', mode: 'bb_isolation', allowComplex: false }
        : { subKeys: ['triceps_long', 'triceps_lateral'], cat: 'push', mode: 'bb_isolation', allowComplex: false },
    ];
  };

  const wishMix = wishParsed.exerciseMix;
  const hasExplicitWishMix = wishMix.length > 0;

  const matchesWishBucket = (ex: BiomechExerciseLike, bucket: string): boolean => {
    const pk = getExercisePrimaryMuscleKeys(ex, db);
    const effCat = getEffectiveExerciseCategory(ex);
    switch (bucket) {
      case 'functional':
        return isExerciseFunctionalCategory(ex, db);
      case 'isolation':
        return ex.mechanic === 'isolation' && !isExerciseFunctionalCategory(ex, db);
      case 'compound':
        return ex.mechanic === 'compound' && !isExerciseFunctionalCategory(ex, db);
      case 'conditioning':
        return effCat === 'conditioning' || ex.category === 'conditioning';
      case 'chest':
        return pk.some((k) => k.startsWith('chest_'));
      case 'back':
        return pk.some((k) => k.startsWith('back_')) && !(pk.length > 0 && pk.every((k) => k === 'traps'));
      case 'shoulders':
        return pk.some((k) => k.startsWith('shoulders_'));
      case 'biceps':
        return pk.includes('biceps');
      case 'triceps':
        return pk.some((k) => k.startsWith('triceps_'));
      case 'arms':
        return pk.some((k) => k === 'biceps' || k.startsWith('triceps_'));
      case 'legs':
        return pk.some((k) => k.startsWith('legs_'));
      case 'core':
        return pk.some((k) => k.startsWith('core_'));
      default:
        return false;
    }
  };

  const isBucketCandidateSafe = (ex: CatalogExercise, bucket: string, strictMode = true) => {
    if (!matchesWishBucket(ex, bucket)) return false;
    if (userExcludedSet.has(ex.id) || !isExerciseEquipmentAvailable(ex, selectedEquipments)) return false;
    if (ex.id === 'db_floor_press' && selectedEquipments.includes('bench')) return false;
    if (usedIds.includes(ex.id)) return false;
    if (wishParsed.excludedIds.has(ex.id)) return false;
    const exNameNorm = normSearchText(ex.name || '');
    const exIdNorm = normSearchText(ex.id || '');
    const famNorm = normSearchText(getExerciseMovementFamily(ex));
    if (
      wishParsed.excludedKeywords.some((kw) => {
        const nkw = normSearchText(kw);
        return nkw.length >= 2 && (exNameNorm.includes(nkw) || exIdNorm.includes(nkw) || famNorm.includes(nkw));
      })
    ) {
      return false;
    }
    const fam = getExerciseMovementFamily(ex);
    if (fam && usedFamilies.has(fam)) return false;
    const mediaId = getExerciseMediaId(ex);
    if (mediaId && usedMediaIds.has(mediaId)) return false;
    if (hasBiomechAngleAndMuscleConflict(ex, chosenExercises, db)) return false;
    if (hasAdjacentDaySubMuscleRule && hasAdjacentDayPrimarySubMuscleOverlap(ex)) return false;
    if (strictMode) {
      const allowComplex = bucket === 'functional' || bucket === 'conditioning' || hasLowerOrFullOrFuncSplit;
      if (!isCandidateBiochemicallyCompatible(ex, allowComplex)) return false;
    }
    return true;
  };

  const pickForWishBucket = (bucket: string) => {
    let pool = preferWeeklyFreshExercises(db.filter((ex) => isBucketCandidateSafe(ex, bucket, true)));
    if (pool.length === 0) {
      pool = preferWeeklyFreshExercises(db.filter((ex) => isBucketCandidateSafe(ex, bucket, false)));
    }
    if (pool.length === 0) return null;
    const usedMusclesInSess = new Set(
      chosenExercises.map((ce) => String(ce.muscle || '').toLowerCase().split(',')[0]!.trim()).filter(Boolean)
    );
    pool.sort((a, b) => {
      const aMusc = String(a.muscle || '').toLowerCase().split(',')[0]!.trim();
      const bMusc = String(b.muscle || '').toLowerCase().split(',')[0]!.trim();
      const aNovel = usedMusclesInSess.has(aMusc) ? 1 : 0;
      const bNovel = usedMusclesInSess.has(bMusc) ? 1 : 0;
      if (aNovel !== bNovel) return aNovel - bNovel;
      return scoreCandidateBy31SubMuscles(a) - scoreCandidateBy31SubMuscles(b);
    });
    const topSlice = pool.slice(0, Math.min(2, pool.length));
    const picked = pickRandom(topSlice) || pool[0]!;
    const clone: BiomechExerciseLike = {
      ...picked,
      isWishFocus: true,
      _wishBucket: bucket,
    };
    const alreadyInWeekly = weeklyUsedIds.has(clone.id);
    const alreadyInThisWeek = thisWeekUsedIds.has(clone.id);
    recordChosenExercise(clone);
    return { id: clone.id, alreadyInWeekly, alreadyInThisWeek };
  };

  if (hasExplicitWishMix) {
    const baseUnitCount = wishMix.reduce((acc, item) => acc + item.count, 0);
    const maxMixCap = Math.max(maxCandidateCap, baseUnitCount);
    for (let round = 1; round <= 4; round++) {
      if (round > 1) {
        if (!isUnlimitedDuration && getLiveEstSec() >= targetDurationSec * 0.85) break;
        if (chosenExercises.length + baseUnitCount > maxMixCap) break;
      }
      const prevEstSec = getLiveEstSec();
      const snap = {
        chosenLen: chosenExercises.length,
        usedIdsLen: usedIds.length,
        usedCooldownRepeat,
        usedFamilies: new Set(usedFamilies),
        usedMediaIds: new Set(usedMediaIds),
        subKeyCounts: { ...subKeyCounts },
        sessionSubKey31Counts: { ...sessionSubKey31Counts },
        addedMeta: [] as Array<{ id: string; alreadyInWeekly: boolean; alreadyInThisWeek: boolean }>,
      };
      let roundComplete = true;
      for (const item of wishMix) {
        for (let c = 0; c < item.count; c++) {
          const res = pickForWishBucket(item.bucket);
          if (!res) {
            roundComplete = false;
            break;
          }
          snap.addedMeta.push(res);
        }
        if (!roundComplete) break;
      }
      if (round === 1) continue;
      const newEstSec = getLiveEstSec();
      const closerToTarget =
        !isUnlimitedDuration &&
        targetDurationSec > 0 &&
        (newEstSec <= targetDurationSec * 1.25 ||
          Math.abs(newEstSec - targetDurationSec) < Math.abs(prevEstSec - targetDurationSec));
      const keepRound = roundComplete && (isUnlimitedDuration || closerToTarget);
      if (!keepRound) {
        chosenExercises.length = snap.chosenLen;
        usedIds.length = snap.usedIdsLen;
        usedCooldownRepeat = snap.usedCooldownRepeat;
        usedFamilies.clear();
        snap.usedFamilies.forEach((x) => usedFamilies.add(x));
        usedMediaIds.clear();
        snap.usedMediaIds.forEach((x) => usedMediaIds.add(x));
        Object.keys(subKeyCounts).forEach((k) => delete subKeyCounts[k]);
        Object.assign(subKeyCounts, snap.subKeyCounts);
        Object.keys(sessionSubKey31Counts).forEach((k) => delete sessionSubKey31Counts[k]);
        Object.assign(sessionSubKey31Counts, snap.sessionSubKey31Counts);
        snap.addedMeta.forEach((m) => {
          if (!m.alreadyInWeekly) weeklyUsedIds.delete(m.id);
          if (!m.alreadyInThisWeek) thisWeekUsedIds.delete(m.id);
        });
        break;
      }
    }
  } else if (selectedSplits.length > 1) {
    const splitBlueprints = selectedSplits.map((sk) => getAnatomicalSlotsForSplit(sk, activeDoctrineKey));
    let roundIndex = 0;
    while (shouldAddMoreExercises() && roundIndex < 8) {
      const beforeLen = chosenExercises.length;
      for (let sIdx = 0; sIdx < splitBlueprints.length && shouldAddMoreExercises(); sIdx++) {
        const bp = splitBlueprints[sIdx]!;
        const slotSpec = bp[roundIndex % bp.length]!;
        addSlotEx(slotSpec);
      }
      roundIndex++;
      if (chosenExercises.length === beforeLen && roundIndex >= 2) break;
    }
  } else {
    const effectiveSplit = selectedSplits[0] || 'full_body';
    let blueprint = getAnatomicalSlotsForSplit(effectiveSplit, activeDoctrineKey).map((s) => ({ ...s }));
    const preFatigue = input.precheckFatigue || 'none';
    const legsAcute38h =
      activeWeeklyCtx.fatiguedMuscles48h.includes('Bacak') &&
      activeWeeklyCtx.lastSessionHoursAgo !== null &&
      activeWeeklyCtx.lastSessionHoursAgo < 38;
    const legsFatiguedToday = hasTimeTravel
      ? legsAcute38h
      : isFirstOrSingleDay && (preFatigue === 'legs' || legsAcute38h);
    const upperFatiguedToday = hasTimeTravel
      ? activeWeeklyCtx.fatiguedMuscles48h.includes('Göğüs') &&
        activeWeeklyCtx.fatiguedMuscles48h.includes('Sırt') &&
        !legsFatiguedToday
      : isFirstOrSingleDay && preFatigue === 'upper';

    if (legsFatiguedToday && (effectiveSplit === 'full_body' || effectiveSplit === 'functional')) {
      blueprint = blueprint.map((slot) => {
        const isLegSlot =
          slot.cat === 'legs_quad' ||
          slot.cat === 'legs_hinge' ||
          (Array.isArray(slot.subKeys) && slot.subKeys.some((sk) => sk.startsWith('legs_')));
        if (isLegSlot) {
          return { subKeys: ['chest_upper', 'chest_mid', 'back_lats', 'biceps'], cat: ['push', 'pull'], mode: 'any', allowComplex: false };
        }
        return slot;
      });
    } else if (upperFatiguedToday && (effectiveSplit === 'full_body' || effectiveSplit === 'functional')) {
      blueprint = blueprint.map((slot) => {
        const isUpperSlot = slot.cat === 'push' || slot.cat === 'pull';
        if (isUpperSlot) {
          return { subKeys: ['legs_quad', 'legs_hamstrings', 'legs_glutes', 'core_front'], cat: ['legs_quad', 'legs_hinge', 'core'], mode: 'any', allowComplex: false };
        }
        return slot;
      });
    }

    if (
      !input.weeklyContext &&
      wishParsed.wantsMissingMuscles &&
      lastCompletedForSingle &&
      lastCompletedForSingle.unworkedBroadSubKeys.length > 0
    ) {
      const workedPrevSet = lastCompletedForSingle.workedBroadSubKeys;
      blueprint = blueprint.map((slot) => {
        const sKeys = slot.subKeys;
        if (sKeys.length > 0 && sKeys.every((sk) => workedPrevSet.has(sk))) {
          return {
            subKeys: [...lastCompletedForSingle.unworkedBroadSubKeys],
            cat: ['push', 'pull', 'legs_quad', 'legs_hinge', 'core'],
            mode: wishParsed.preferredDoctrine ? 'any' : 'bb_compound',
            allowComplex: false,
          };
        }
        return slot;
      });
    }

    for (let i = 0; i < blueprint.length && shouldAddMoreExercises(); i++) {
      addSlotEx(blueprint[i]!);
    }
  }

  let userConfirmedFatiguedSplit = false;
  let fatigueWarning = '';

  const isStrictCandidateValid = (
    cand: CatalogExercise,
    allowAdjacentFatigued = false,
    allowComplexFallback = false,
    allowSameFamilyVariation = false,
    allowPrevSessionRepeat = false
  ) => {
    if (!cand || userExcludedSet.has(cand.id)) return false;
    if (!isExerciseEquipmentAvailable(cand, selectedEquipments)) return false;
    if (cand.id === 'db_floor_press' && selectedEquipments.includes('bench')) return false;
    if (usedIds.includes(cand.id)) return false;
    if (!isAllowedBySelectedSplits(cand)) return false;
    if (isFunctionalOnlyActive && !isFunctionalFitnessExercise(cand, db)) return false;
    if (allowPrevSessionRepeat ? userExplicitExcludedIds.has(cand.id) : wishParsed.excludedIds.has(cand.id)) {
      return false;
    }
    if (
      !allowPrevSessionRepeat &&
      !loadRecovery.isFreshStart &&
      loadRecovery.softenMuscleGroups.size > 0 &&
      getExerciseFatigueLoad(cand, db) === 'high' &&
      doesExerciseHitSoftenGroup(cand, loadRecovery.softenMuscleGroups, db)
    ) {
      return false;
    }
    if (!allowPrevSessionRepeat && userLevel === 'beginner' && getExerciseDifficultyLevel(cand, db) === 'advanced') {
      return false;
    }
    const cNameNorm = normSearchText(cand.name || '');
    const cIdNorm = normSearchText(cand.id || '');
    const cFamNorm = normSearchText(getExerciseMovementFamily(cand));
    if (
      wishParsed.excludedKeywords.some((kw) => {
        const nkw = normSearchText(kw);
        return nkw.length >= 2 && (cNameNorm.includes(nkw) || cIdNorm.includes(nkw) || cFamNorm.includes(nkw));
      })
    ) {
      return false;
    }
    const fam = getExerciseMovementFamily(cand);
    if (!allowSameFamilyVariation && fam && usedFamilies.has(fam)) return false;
    if (!allowSameFamilyVariation) {
      if (fam === 'squat_or_clean_press_complex' && (usedFamilies.has('vertical_shoulder_press') || usedFamilies.has('bilateral_squat'))) return false;
      if ((fam === 'vertical_shoulder_press' || fam === 'bilateral_squat') && usedFamilies.has('squat_or_clean_press_complex')) return false;
      if (fam === 'swing_goblet_complex' && (usedFamilies.has('bilateral_squat') || usedFamilies.has('ballistic_hip_hinge') || usedFamilies.has('hip_hinge_rdl_deadlift'))) return false;
      if ((fam === 'bilateral_squat' || fam === 'ballistic_hip_hinge' || fam === 'hip_hinge_rdl_deadlift') && usedFamilies.has('swing_goblet_complex')) return false;
      if (fam === 'rdl_high_pull_complex' && (usedFamilies.has('hip_hinge_rdl_deadlift') || usedFamilies.has('row_high_pull_cuban'))) return false;
      if ((fam === 'hip_hinge_rdl_deadlift' || fam === 'row_high_pull_cuban') && usedFamilies.has('rdl_high_pull_complex')) return false;
      if ((fam === 'lunge_curl_press_complex' || fam === 'lunge_knee_drive_complex' || fam === 'lunge_chop_rotational') && usedFamilies.has('unilateral_lunge_split')) return false;
      if (fam === 'unilateral_lunge_split' && (usedFamilies.has('lunge_curl_press_complex') || usedFamilies.has('lunge_knee_drive_complex') || usedFamilies.has('lunge_chop_rotational'))) return false;
    }
    const mediaId = getExerciseMediaId(cand);
    if (mediaId && usedMediaIds.has(mediaId)) return false;
    if (!allowSameFamilyVariation && hasBiomechAngleAndMuscleConflict(cand, chosenExercises, db)) return false;

    const anat = getExerciseAnatomy(cand, db);
    if (
      !isComplexFlow &&
      !isFunctionalOnlyActive &&
      !allowComplexFallback &&
      (cand.isComplex || anat.isComplex || anat.isLowerUpperComplex || anat.isFullBodyMetcon)
    ) {
      return false;
    }
    const isOnlyUpperSplit = !hasLowerOrFullOrFuncSplit && !allowComplexFallback;
    const isOnlyLowerSplit = !isComplexFlow && !allowComplexFallback && selectedSplits.every((s) => s === 'lower' || s === 'iso_legs');
    const effCat = getEffectiveExerciseCategory(cand);
    if (isOnlyUpperSplit && ['legs_quad', 'legs_hinge', 'legs_calves'].includes(effCat) && cand.id !== 'bw_hyperextension') {
      return false;
    }
    if (isOnlyLowerSplit && (effCat === 'push' || effCat === 'pull')) return false;
    if (!allowAdjacentFatigued && hasAdjacentDaySubMuscleRule && hasAdjacentDayPrimarySubMuscleOverlap(cand)) return false;

    const candPKeys = getExercisePrimaryMuscleKeys(cand, db);
    const isArmsOrShouldersOnly = selectedSplits.some((s) => s === 'iso_arms' || s === 'iso_shoulders');
    if (!isArmsOrShouldersOnly) {
      const chosenTriCount = chosenExercises.filter(
        (c) => getExercisePrimaryMuscleKeys(c, db).some((k) => k.includes('triceps')) || c.id === 'bw_diamond_pushup'
      ).length;
      const chosenBicCount = chosenExercises.filter((c) =>
        getExercisePrimaryMuscleKeys(c, db).some((k) => k.includes('biceps'))
      ).length;
      const chosenCalfCount = chosenExercises.filter((c) =>
        getExercisePrimaryMuscleKeys(c, db).some((k) => k.includes('calves'))
      ).length;
      if ((candPKeys.some((k) => k.includes('triceps')) || cand.id === 'bw_diamond_pushup') && chosenTriCount >= 2) {
        return false;
      }
      if (candPKeys.some((k) => k.includes('biceps')) && chosenBicCount >= 2) return false;
      if (candPKeys.some((k) => k.includes('calves')) && chosenCalfCount >= 1) return false;
    }
    if (isBurnoutOrFinisherExercise(cand) && chosenExercises.length < Math.max(3, minTargetCount - 1)) return false;
    if (
      (selectedSplits.includes('upper') || selectedSplits.includes('upper_pull') || selectedSplits.includes('iso_back')) &&
      !selectedSplits.includes('iso_shoulders')
    ) {
      if (
        cand.id === 'db_dumbbell_shrug_burnout' ||
        cand.id === 'db_farmers_walk' ||
        (candPKeys.length > 0 && candPKeys.every((k) => k === 'traps'))
      ) {
        if (selectedSplits.includes('upper')) return false;
      }
    }
    if (
      selectedSplits.length === 1 &&
      (selectedSplits[0] === 'upper' || selectedSplits[0] === 'full_body') &&
      isCandidatePushEx(cand)
    ) {
      const { pushC, pullC } = getSessionPushPullCounts();
      const isUpperMode = selectedSplits[0] === 'upper';
      const maxPushCap = isUpperMode ? (maxCandidateCap >= 8 ? 4 : maxCandidateCap >= 6 ? 3 : 2) : maxCandidateCap >= 8 ? 3 : 2;
      const ratioLimit = isUpperMode ? 1.34 : 1.5;
      if (pushC >= maxPushCap) return false;
      if (pullC === 0 && pushC >= 2) return false;
      if (pullC > 0 && pushC + 1 > Math.floor(pullC * ratioLimit + 0.001) && pushC >= 1) return false;
    }
    if (selectedSplits.includes('upper') && effCat === 'core') return false;
    return true;
  };

  const runTopUpAndFatigueRelaxation = () => {
    if (!shouldAddMoreExercises()) return true;
    const canUseComplexFallback = hasLowerOrFullOrFuncSplit || style === 'paced_conditioning';
    const isPureIsoSelectionNow =
      selectedSplits.length > 0 && selectedSplits.every((s) => String(s).startsWith('iso_'));

    while (shouldAddMoreExercises()) {
      let strictPool = preferWeeklyFreshExercises(
        db.filter((c) => isStrictCandidateValid(c, false, false, false))
      );
      if (strictPool.length === 0 && canUseComplexFallback) {
        strictPool = preferWeeklyFreshExercises(
          db.filter((c) => isStrictCandidateValid(c, false, true, false))
        );
      }
      if (strictPool.length === 0 && isPureIsoSelectionNow && chosenExercises.length < minTargetCount) {
        strictPool = preferWeeklyFreshExercises(
          db.filter((c) => isStrictCandidateValid(c, false, false, true))
        );
      }
      if (strictPool.length === 0) break;
      if (!isUnlimitedDuration && chosenExercises.length >= 2 && strictPool.length > 1) {
        const underCeiling = strictPool.filter(
          (c) => getLiveEstSec([...chosenExercises, c]) <= targetDurationSec * 1.18
        );
        if (underCeiling.length > 0) strictPool = underCeiling;
      }
      strictPool.sort((a, b) => scoreCandidateBy31SubMuscles(a) - scoreCandidateBy31SubMuscles(b));
      recordChosenExercise(strictPool[0]!);
    }

    const isPureInteractiveIso =
      !input.weeklyContext &&
      !isConsecutiveDay &&
      selectedSplits.length > 0 &&
      selectedSplits.every((s) => String(s).startsWith('iso_'));
    if (shouldAddMoreExercises() && hasAdjacentDaySubMuscleRule && isPureInteractiveIso) {
      let relaxedCheckPool = db.filter(
        (c) =>
          isStrictCandidateValid(c, true, false, false, false) ||
          (canUseComplexFallback && isStrictCandidateValid(c, true, true, false, false))
      );
      if (relaxedCheckPool.length === 0) {
        relaxedCheckPool = db.filter((c) => isStrictCandidateValid(c, true, false, true, true));
      }
      if (relaxedCheckPool.length > 0) {
        if (!userConfirmedFatiguedSplit) {
          const confirmedFatigue = Boolean(input.interactiveFatigueOverrideConfirmed);
          if (confirmedFatigue) {
            userConfirmedFatiguedSplit = true;
            fatigueWarning = 'Seçilen bölge dün çalıştığı için onayınızla en az yorulan alt başlardan tamamlandı.';
          } else {
            fatigueWarning = 'Dinlenme kilidi: yorgun kaslar korundu';
          }
        }
        if (userConfirmedFatiguedSplit) {
          while (shouldAddMoreExercises()) {
            let relPool = preferWeeklyFreshExercises(
              db.filter((c) => isStrictCandidateValid(c, true, false, false, false))
            );
            if (relPool.length === 0 && canUseComplexFallback) {
              relPool = preferWeeklyFreshExercises(
                db.filter((c) => isStrictCandidateValid(c, true, true, false, false))
              );
            }
            if (relPool.length === 0) {
              relPool = preferWeeklyFreshExercises(
                db.filter((c) => isStrictCandidateValid(c, true, false, true, true))
              );
            }
            if (relPool.length === 0) break;
            relPool.sort((a, b) => scoreCandidateBy31SubMuscles(a) - scoreCandidateBy31SubMuscles(b));
            recordChosenExercise(relPool[0]!);
          }
        }
      }
    }
    return true;
  };

  if (!hasExplicitWishMix) {
    runTopUpAndFatigueRelaxation();
    if (isNarrowEquipFullBody && shouldAddMoreExercises()) {
      while (shouldAddMoreExercises()) {
        const narrowPool = preferWeeklyFreshExercises(
          db.filter((c) => isStrictCandidateValid(c, false, false, false, true))
        );
        if (narrowPool.length === 0) break;
        narrowPool.sort((a, b) => scoreCandidateBy31SubMuscles(a) - scoreCandidateBy31SubMuscles(b));
        recordChosenExercise(narrowPool[0]!);
      }
    }
  }

  const wishLower = customWish.toLocaleLowerCase('tr-TR');
  const hasWorkoutHistory = history.length > 0;
  const autoDeficitKeys =
    hasWorkoutHistory && activeWeeklyCtx.deficitFocusKeys.length > 0
      ? activeWeeklyCtx.deficitFocusKeys.slice(0, 6)
      : [];

  if ((customWish && customWish.trim()) || autoDeficitKeys.length > 0) {
    const hasPainWord = /ağrı|ağrıy|ağrıt|hassas|sakat|zorla|incin|problem|fıtık/.test(wishLower);
    if (hasPainWord) {
      for (let idx = chosenExercises.length - 1; idx >= 0; idx--) {
        const ex = chosenExercises[idx]!;
        const nameCue = `${ex.name || ''} ${ex.muscle || ''} ${ex.cue || ''}`.toLocaleLowerCase('tr-TR');
        const kneeStress =
          /diz/.test(wishLower) && /jump|sıçra|pistol|snatch|thruster|derin squat|burpee|high knees|skater|lunge/.test(nameCue);
        const backStress =
          /bel|fıtık|omurga/.test(wishLower) && /deadlift|rdl|swing|snatch|clean|good morning|bent over|pendlay/.test(nameCue);
        const shoulderStress =
          /(omuz|omz)/.test(wishLower) && /overhead|arnold|snatch|strict press|push press|thruster|handstand|dips/.test(nameCue);
        if (kneeStress || backStress || shoulderStress) {
          const safeReplacement = filterToUnworkedAdjacentSubMuscles(
            db.filter(
              (c) =>
                isCandidateBiochemicallyCompatible(c, hasLowerOrFullOrFuncSplit) &&
                getEffectiveExerciseCategory(c) === getEffectiveExerciseCategory(ex) &&
                !/jump|snatch|thruster|burpee|deadlift/.test((c.name || '').toLocaleLowerCase('tr-TR'))
            ),
            false
          )[0];
          if (safeReplacement) {
            const repClone = { ...safeReplacement };
            usedIds.push(repClone.id);
            usedFamilies.add(getExerciseMovementFamily(repClone));
            const mId = getExerciseMediaId(repClone);
            if (mId) usedMediaIds.add(mId);
            chosenExercises[idx] = repClone;
          }
        }
      }
    }

    if (!hasExplicitWishMix) {
      const currentSplitPrimary = selectedSplits[0] || 'full_body';
      const isPureIsoSelection =
        selectedSplits.length > 0 && selectedSplits.every((s) => String(s).startsWith('iso_'));
      const isUpperCompatibleSplit = selectedSplits.some((sp) =>
        ['full_body', 'upper', 'upper_push', 'upper_pull', 'functional', 'iso_back', 'iso_chest', 'iso_shoulders', 'iso_arms'].includes(sp)
      );
      const isLowerCompatibleSplit = selectedSplits.some((sp) =>
        ['full_body', 'lower', 'functional', 'iso_legs'].includes(sp)
      );
      const shouldersTaxedForFocus =
        fatiguedSubKeys48h.has('shoulders_front') ||
        fatiguedSubKeys48h.has('shoulders_side') ||
        Boolean(
          Number(activeWeeklyCtx.lastSessionMuscleSets['Omuz']) >= 6 &&
            (activeWeeklyCtx.lastSessionHoursAgo === null || activeWeeklyCtx.lastSessionHoursAgo <= 60)
        );

      const focusMatchers = [
        {
          key: 'back',
          label: 'Sırt',
          isGranular: false,
          allow: isPureIsoSelection
            ? selectedSplits.includes('iso_back')
            : isUpperCompatibleSplit && !selectedSplits.every((s) => ['upper_push', 'iso_chest', 'iso_shoulders', 'iso_arms'].includes(s)),
          targetMin: selectedSplits.includes('upper') ? 2 : 1,
          regex: /(?:^|\s)(?:sırt|kanat|kürek|çekiş|lat|latissimus)(?:$|\s|[.,])/i,
          testEx: (e: BiomechExerciseLike) => {
            const pk = getExercisePrimaryMuscleKeys(e, db);
            if (avoidSpinalHingeToday && isSpinalAxialLoadedExercise(e, db)) return false;
            return (
              (pk.includes('back_lats') || pk.includes('back_mid')) &&
              !pk.includes('traps') &&
              e.id !== 'db_dumbbell_shrug_burnout' &&
              e.id !== 'db_farmers_walk' &&
              !e.isComplex
            );
          },
        },
        {
          key: 'quads',
          label: 'Ön Bacak',
          isGranular: false,
          allow: isPureIsoSelection ? selectedSplits.includes('iso_legs') : isLowerCompatibleSplit,
          targetMin: 1,
          regex: /ön bacak|quad/i,
          testEx: (e: BiomechExerciseLike) => getExercisePrimaryMuscleKeys(e, db).includes('legs_quad'),
        },
        {
          key: 'hamstrings',
          label: 'Arka Bacak',
          isGranular: false,
          allow: isPureIsoSelection ? selectedSplits.includes('iso_legs') : isLowerCompatibleSplit,
          targetMin: 1,
          regex: /arka bacak|hamstring/i,
          testEx: (e: BiomechExerciseLike) => getExercisePrimaryMuscleKeys(e, db).includes('legs_hamstrings'),
        },
        {
          key: 'glutes',
          label: 'Kalça',
          isGranular: false,
          allow: isPureIsoSelection ? selectedSplits.includes('iso_legs') : isLowerCompatibleSplit,
          targetMin: 1,
          regex: /kalça|glute/i,
          testEx: (e: BiomechExerciseLike) => getExercisePrimaryMuscleKeys(e, db).includes('legs_glutes'),
        },
        {
          key: 'biceps',
          label: 'Biceps',
          isGranular: false,
          allow: isPureIsoSelection
            ? selectedSplits.includes('iso_arms')
            : isUpperCompatibleSplit && !selectedSplits.every((s) => ['upper_push', 'iso_chest', 'iso_shoulders'].includes(s)),
          targetMin: 1,
          regex: /biceps|pazu|ön kol/i,
          testEx: (e: BiomechExerciseLike) => getExercisePrimaryMuscleKeys(e, db).includes('biceps'),
        },
        {
          key: 'triceps',
          label: 'Triceps',
          isGranular: false,
          allow: isPureIsoSelection
            ? selectedSplits.includes('iso_arms')
            : isUpperCompatibleSplit && !selectedSplits.every((s) => ['upper_pull', 'iso_back'].includes(s)),
          targetMin: 1,
          regex: /triceps|arka kol/i,
          testEx: (e: BiomechExerciseLike) => {
            const pk = getExercisePrimaryMuscleKeys(e, db);
            return pk.includes('triceps_long') || pk.includes('triceps_lateral');
          },
        },
        {
          key: 'arms',
          label: 'Kol',
          isGranular: true,
          allow: isPureIsoSelection ? selectedSplits.includes('iso_arms') : isUpperCompatibleSplit,
          targetMin: currentSplitPrimary === 'upper' ? 2 : 1,
          regex: /(?:^|\s)(?:kol|biceps|triceps|pazu|arka kol)(?:$|\s|[.,])/i,
          testEx: (e: BiomechExerciseLike) => {
            const pk = getExercisePrimaryMuscleKeys(e, db);
            return (pk.includes('biceps') || pk.includes('triceps_long') || pk.includes('triceps_lateral')) && e.mechanic === 'isolation';
          },
        },
        {
          key: 'rear_delt',
          label: 'Arka Omuz',
          isGranular: true,
          allow: isPureIsoSelection
            ? selectedSplits.includes('iso_shoulders')
            : isUpperCompatibleSplit && !selectedSplits.every((s) => ['upper_push', 'iso_chest'].includes(s)),
          targetMin: 1,
          regex: /arka omuz|rear delt|face pull/i,
          testEx: (e: BiomechExerciseLike) => getExercisePrimaryMuscleKeys(e, db).includes('shoulders_rear'),
        },
        {
          key: 'upper_chest',
          label: 'Üst Göğüs',
          isGranular: true,
          allow: isPureIsoSelection
            ? selectedSplits.includes('iso_chest')
            : isUpperCompatibleSplit && !selectedSplits.every((s) => ['upper_pull', 'iso_back'].includes(s)),
          targetMin: 1,
          regex: /üst göğüs|incline/i,
          testEx: (e: BiomechExerciseLike) => getExercisePrimaryMuscleKeys(e, db).includes('chest_upper'),
        },
        {
          key: 'calves',
          label: 'Baldır',
          isGranular: true,
          allow: isPureIsoSelection ? selectedSplits.includes('iso_legs') : isLowerCompatibleSplit,
          targetMin: 1,
          regex: /kalf|baldır|calf/i,
          testEx: (e: BiomechExerciseLike) =>
            getExercisePrimaryMuscleKeys(e, db).includes('legs_calves') &&
            e.id !== 'bw_jump_rope' &&
            e.category !== 'cardio',
        },
        {
          key: 'shoulders',
          label: 'Omuz',
          isGranular: false,
          allow:
            (isPureIsoSelection
              ? selectedSplits.includes('iso_shoulders')
              : isUpperCompatibleSplit && !selectedSplits.every((s) => ['upper_pull', 'iso_back'].includes(s))) &&
            (!shouldersTaxedForFocus || Boolean(wishLower)),
          targetMin: 1,
          regex: /(?:^|\s)(?:omuz|deltoid|trapez)(?:$|\s|[.,])/i,
          testEx: (e: BiomechExerciseLike) => {
            const pk = getExercisePrimaryMuscleKeys(e, db);
            return pk.includes('shoulders_front') || pk.includes('shoulders_side') || pk.includes('shoulders_rear');
          },
        },
        {
          key: 'chest',
          label: 'Göğüs',
          isGranular: false,
          allow: isPureIsoSelection
            ? selectedSplits.includes('iso_chest')
            : isUpperCompatibleSplit && !selectedSplits.every((s) => ['upper_pull', 'iso_back'].includes(s)),
          targetMin: 1,
          regex: /(?:^|\s)(?:göğüs|chest|pectoral)(?:$|\s|[.,])/i,
          testEx: (e: BiomechExerciseLike) => {
            const pk = getExercisePrimaryMuscleKeys(e, db);
            return pk.includes('chest_mid') || pk.includes('chest_upper') || pk.includes('chest_lower');
          },
        },
        {
          key: 'legs',
          label: 'Bacak',
          isGranular: false,
          allow: isPureIsoSelection ? selectedSplits.includes('iso_legs') : isLowerCompatibleSplit,
          targetMin: currentSplitPrimary === 'lower' ? 3 : 2,
          regex: /(?:^|\s)(?:bacak|kalça|glute|hamstring|quad)(?:$|\s|[.,])/i,
          testEx: (e: BiomechExerciseLike) => {
            const pk = getExercisePrimaryMuscleKeys(e, db);
            return pk.includes('legs_quad') || pk.includes('legs_hamstrings') || pk.includes('legs_glutes');
          },
        },
        {
          key: 'core',
          label: 'Core',
          isGranular: false,
          allow: isPureIsoSelection
            ? selectedSplits.includes('iso_core')
            : !selectedSplits.every((s) => String(s).startsWith('iso_') && s !== 'iso_core'),
          targetMin: 1,
          regex: /(?:^|\s)(?:karın|core|abs)(?:$|\s|[.,])/i,
          testEx: (e: BiomechExerciseLike) => {
            const pk = getExercisePrimaryMuscleKeys(e, db);
            return pk.includes('core_front') || pk.includes('core_obliques');
          },
        },
      ];

      const activeFocusMatchers = focusMatchers.filter((fm) => {
        if (!fm.allow) return false;
        if (wishParsed.excludedKeywords.some((kw) => kw.length >= 3 && (fm.key.includes(kw) || kw.includes(fm.key)))) {
          return false;
        }
        const isAiFocus = wishParsed.focusMuscles.some((m) => fm.key.includes(m) || m.includes(fm.key));
        const isRegexFocus = Boolean(wishLower) && fm.regex.test(wishLower);
        const isAutoDeficit = !wishLower && autoDeficitKeys.includes(fm.key);
        if (isAiFocus || isRegexFocus) {
          fm.targetMin = Math.max(fm.targetMin, 2);
        } else if (isAutoDeficit && !fm.isGranular) {
          const isTopDeficit = autoDeficitKeys[0] === fm.key;
          if (currentSplitPrimary !== 'full_body' && (saturatedFocusKeys.length > 0 || duration >= 60)) {
            fm.targetMin = isTopDeficit ? Math.max(fm.targetMin, 2) : Math.max(fm.targetMin, 1);
          }
        }
        return isAiFocus || isRegexFocus || isAutoDeficit;
      });
      const isAnyFocusMatch = (ex: BiomechExerciseLike) => activeFocusMatchers.some((fm) => fm.testEx(ex));

      const mapExToFocusDomain = (ex: BiomechExerciseLike) => {
        const pk = getExercisePrimaryMuscleKeys(ex, db);
        if (pk.includes('legs_quad')) return 'quads';
        if (pk.includes('legs_hamstrings')) return 'hamstrings';
        if (pk.includes('legs_glutes')) return 'glutes';
        if (pk.some((k) => k.startsWith('chest_'))) return 'chest';
        if (pk.some((k) => k.startsWith('back_'))) return 'back';
        if (pk.some((k) => k.startsWith('shoulders_'))) return 'shoulders';
        if (pk.includes('biceps')) return 'biceps';
        if (pk.some((k) => k.startsWith('triceps_'))) return 'triceps';
        if (pk.some((k) => k.startsWith('core_'))) return 'core';
        if (pk.includes('legs_calves')) return 'calves';
        return 'other';
      };

      for (const fm of activeFocusMatchers) {
        let existingMatches = chosenExercises.filter(fm.testEx);
        if (!wishLower && autoDeficitKeys.includes(fm.key)) {
          existingMatches.forEach((em) => {
            if (!em.synergyBadge) em.synergyBadge = 'Eksik Telafisi';
          });
        }
        while (existingMatches.length < fm.targetMin) {
          const rawCandidates = filterToUnworkedAdjacentSubMuscles(
            preferWeeklyFreshExercises(
              db.filter((e) => isCandidateBiochemicallyCompatible(e, hasLowerOrFullOrFuncSplit) && fm.testEx(e))
            ),
            Boolean(hasAdjacentDaySubMuscleRule)
          );
          let bestCandidates = rawCandidates;
          if (rawCandidates.length > 1) {
            let minCScore = Infinity;
            const cScored = rawCandidates.map((e) => {
              const sc = scoreCandidateBy31SubMuscles(e);
              if (sc < minCScore) minCScore = sc;
              return { e, sc };
            });
            const topTier = cScored.filter((x) => x.sc <= minCScore + 2.5).map((x) => x.e);
            if (topTier.length > 0) bestCandidates = topTier;
          }
          const picked = pickRandom(bestCandidates);
          if (!picked) break;

          const pickedClone: BiomechExerciseLike = {
            ...picked,
            isWishFocus: Boolean(wishLower),
            synergyBadge: !wishLower ? 'Eksik Telafisi' : undefined,
          };
          usedIds.push(pickedClone.id);
          weeklyUsedIds.add(pickedClone.id);
          thisWeekUsedIds.add(pickedClone.id);
          const fam = getExerciseMovementFamily(pickedClone);
          if (fam) usedFamilies.add(fam);
          const mId = getExerciseMediaId(pickedClone);
          if (mId) usedMediaIds.add(mId);

          const domainCounts: Record<string, number> = {};
          for (const ce of chosenExercises) {
            const dom = mapExToFocusDomain(ce);
            domainCounts[dom] = (domainCounts[dom] || 0) + 1;
          }

          let replaceIdx = -1;
          for (let r = chosenExercises.length - 1; r >= 0; r--) {
            const dom = mapExToFocusDomain(chosenExercises[r]!);
            const satDomKey = ['quads', 'hamstrings', 'glutes'].includes(dom)
              ? 'legs'
              : ['biceps', 'triceps'].includes(dom)
                ? 'arms'
                : dom;
            if (
              !isAnyFocusMatch(chosenExercises[r]!) &&
              (saturatedFocusKeys.includes(satDomKey) || saturatedFocusKeys.includes(dom)) &&
              ((domainCounts[dom] ?? 0) >= 2 || currentSplitPrimary !== 'full_body')
            ) {
              replaceIdx = r;
              break;
            }
          }
          if (replaceIdx === -1) {
            for (let r = chosenExercises.length - 1; r >= 0; r--) {
              const dom = mapExToFocusDomain(chosenExercises[r]!);
              if (!isAnyFocusMatch(chosenExercises[r]!) && ((domainCounts[dom] ?? 0) >= 2 || dom === 'core')) {
                replaceIdx = r;
                break;
              }
            }
          }
          if (replaceIdx === -1) {
            for (let r = chosenExercises.length - 1; r >= 0; r--) {
              const dom = mapExToFocusDomain(chosenExercises[r]!);
              if (
                ['full_body', 'upper'].includes(currentSplitPrimary) &&
                ['quads', 'hamstrings', 'glutes', 'chest', 'back'].includes(dom) &&
                (domainCounts[dom] || 0) <= 1
              ) {
                continue;
              }
              if (!isAnyFocusMatch(chosenExercises[r]!)) {
                replaceIdx = r;
                break;
              }
            }
          }
          if (replaceIdx > -1 && chosenExercises.length >= targetCount) {
            chosenExercises[replaceIdx] = pickedClone;
          } else if (chosenExercises.length < targetCount) {
            chosenExercises.push(pickedClone);
          } else {
            break;
          }
          existingMatches = chosenExercises.filter(fm.testEx);
        }
      }

      if (activeFocusMatchers.length > 0) {
        for (const ex of chosenExercises) {
          if (isAnyFocusMatch(ex)) {
            if (wishLower) ex.isWishFocus = true;
            else if (!ex.synergyBadge) ex.synergyBadge = 'Eksik Telafisi';
          }
        }
      }

      if (wishLower) {
        const computeExSynergyLabel = (ex: BiomechExerciseLike) => {
          if (ex.isWishFocus) return '';
          const anat = getExerciseAnatomy(ex, db);
          const secText = `${anat.secondary || ''} ${(ex.secondaryMuscles || []).join(' ')} ${ex.cue || ''} ${ex.name || ''}`.toLocaleLowerCase('tr-TR');
          const idStr = String(ex.id || '');
          const matchedSec: string[] = [];
          if (/sırt|kanat|row|çekiş|lat|trapez/.test(wishLower)) {
            if (
              /sırt|kanat|trapez|rhomboid|arka omuz|alt bel|torasik/.test(secText) ||
              /front_squat|goblet_squat|zercher_squat|deadlift|rdl|swing|clean|snatch|farmers_walk|suitcase_carry|renegade|pull_through/.test(idStr)
            ) {
              matchedSec.push('Sırt');
            }
          }
          if (/kol|biceps|triceps|pazu|arka kol|ön kol/.test(wishLower)) {
            if (
              /triceps|biceps|ön kol|kavrama|kol/.test(secText) ||
              /pushup|bench|incline_press|floor_press|dips|overhead_press|arnold_press|push_press|thruster|clean|row|pullup|chinup|pulldown|farmers_walk|suitcase_carry|deadlift|rdl|swing|goblet_squat|front_squat|hanging/.test(idStr)
            ) {
              matchedSec.push('Kol');
            }
          }
          if (/omuz|deltoid/.test(wishLower) && /omuz|deltoid|trapez/.test(secText)) matchedSec.push('Omuz');
          if (/göğüs|chest|şınav|bench/.test(wishLower) && /göğüs|pectoral/.test(secText)) matchedSec.push('Göğüs');
          if (/karın|core|abs|plank/.test(wishLower) && /core|karın|oblik/.test(secText)) matchedSec.push('Core');
          return matchedSec.length > 0 ? `+${matchedSec.join('/')}` : '';
        };
        for (const ex of chosenExercises) {
          const synLbl = computeExSynergyLabel(ex);
          if (synLbl) ex.synergyBadge = synLbl;
        }
      }
    }
  }

  if (!hasExplicitWishMix && shouldAddMoreExercises()) {
    runTopUpAndFatigueRelaxation();
  }

  let durationCalibrationNote = '';
  if (chosenExercises.length > 0) {
    const allowRelaxedFamilyPool =
      !hasExplicitWishMix &&
      chosenExercises.length < maxCandidateCap &&
      (isUnlimitedDuration || getLiveEstSec() < targetDurationSec * 0.85);
    if (allowRelaxedFamilyPool) {
      const allowAdj = userConfirmedFatiguedSplit;
      while (
        chosenExercises.length < maxCandidateCap &&
        (isUnlimitedDuration || getLiveEstSec() < targetDurationSec * 0.88)
      ) {
        const varPool = preferWeeklyFreshExercises(
          db.filter((c) => isStrictCandidateValid(c, allowAdj, hasLowerOrFullOrFuncSplit, true))
        );
        if (varPool.length === 0) break;
        varPool.sort((a, b) => scoreCandidateBy31SubMuscles(a) - scoreCandidateBy31SubMuscles(b));
        recordChosenExercise(varPool[0]!);
      }
    }

    if (!isUnlimitedDuration && targetDurationSec > 0) {
      const maxSetsPerEx = requestedDurationMin >= 45 ? 5 : 4;
      let curEstSec = getLiveEstSec();
      if (curEstSec < targetDurationSec * 0.86) {
        let scaledAny = false;
        for (let pass = 0; pass < 2 && curEstSec < targetDurationSec * 0.88; pass++) {
          for (let idx = 0; idx < chosenExercises.length && curEstSec < targetDurationSec * 0.88; idx++) {
            const ex = chosenExercises[idx]!;
            const curSets = Number(ex.targetSets || scheme.sets || 3);
            const exMode = getExerciseMetricMode(ex, db);
            if (exMode !== 'cardio_min' && curSets < maxSetsPerEx) {
              ex.targetSets = curSets + 1;
              scaledAny = true;
              curEstSec = getLiveEstSec();
            }
          }
        }
        if (scaledAny) {
          durationCalibrationNote = 'Süre hedefine ulaşmak için ana hareketlerin set sayısı artırıldı.';
        }
      } else if (curEstSec > targetDurationSec * 1.22) {
        for (let idx = chosenExercises.length - 1; idx >= 0 && curEstSec > targetDurationSec * 1.18; idx--) {
          const ex = chosenExercises[idx]!;
          const curSets = Number(ex.targetSets || scheme.sets || 3);
          const minSets = requestedDurationMin <= 20 ? 2 : 3;
          if (curSets > minSets) {
            ex.targetSets = curSets - 1;
            curEstSec = getLiveEstSec();
          }
        }
        while (!hasExplicitWishMix && chosenExercises.length > minTargetCount && curEstSec > targetDurationSec * 1.22) {
          const lastEx = chosenExercises[chosenExercises.length - 1];
          if (lastEx && lastEx.isWishFocus) break;
          chosenExercises.pop();
          curEstSec = getLiveEstSec();
        }
      }
    }
  }

  for (let i = 1; i < chosenExercises.length; i++) {
    const curEx = chosenExercises[i]!;
    const priorList = chosenExercises.slice(0, i);
    if (hasBiomechAngleAndMuscleConflict(curEx, priorList, db)) {
      const otherList = chosenExercises.filter((_, idx) => idx !== i);
      const curCat = getEffectiveExerciseCategory(curEx);
      const altPool = filterToUnworkedAdjacentSubMuscles(
        preferWeeklyFreshExercises(
          db.filter(
            (cand) =>
              !userExcludedSet.has(cand.id) &&
              isExerciseEquipmentAvailable(cand, selectedEquipments) &&
              isAllowedBySelectedSplits(cand) &&
              (isComplexFlow || hasLowerOrFullOrFuncSplit || !cand.isComplex) &&
              !usedIds.includes(cand.id) &&
              !wishParsed.excludedIds.has(cand.id) &&
              (!curEx._wishBucket || matchesWishBucket(cand, curEx._wishBucket)) &&
              getEffectiveExerciseCategory(cand) === curCat &&
              !otherList.some((o) => getExerciseMovementFamily(o) === getExerciseMovementFamily(cand)) &&
              !hasBiomechAngleAndMuscleConflict(cand, otherList, db)
          )
        ),
        hasAdjacentDaySubMuscleRule
      );
      const altPick = pickRandom(altPool);
      if (altPick) {
        const altClone: BiomechExerciseLike = {
          ...altPick,
          isWishFocus: curEx.isWishFocus,
          _wishBucket: curEx._wishBucket,
          synergyBadge: curEx.synergyBadge,
        };
        usedIds.push(altClone.id);
        weeklyUsedIds.add(altClone.id);
        usedFamilies.add(getExerciseMovementFamily(altClone));
        chosenExercises[i] = altClone;
      }
    }
  }

  const getLateSessionPrioritySubKeys14d = () => {
    const lateStats: Record<string, { late: number; early: number }> = {};
    const cutoff = nowMs - 14 * 24 * 60 * 60 * 1000;
    for (const h of history) {
      const ts = new Date(h.date || h.timestamp || 0).getTime() || 0;
      if (ts < cutoff) continue;
      const exs = Array.isArray(h.exercises) ? h.exercises : [];
      if (exs.length < 3) continue;
      const midIdx = Math.ceil(exs.length / 2);
      exs.forEach((item: { id?: string; exId?: string; name?: string }, idx: number) => {
        const itemId = item.id || item.exId;
        const dbEx = db.find((e) => itemId && e.id === itemId) ?? db.find((e) => item.name && e.name === item.name);
        if (!dbEx) return;
        for (const k of getExercisePrimaryMuscleKeys(dbEx, db)) {
          if (!lateStats[k]) lateStats[k] = { late: 0, early: 0 };
          if (idx >= midIdx) lateStats[k]!.late += 1;
          else lateStats[k]!.early += 1;
        }
      });
    }
    return Object.keys(lateStats)
      .filter((k) => lateStats[k]!.late > lateStats[k]!.early)
      .sort((a, b) => lateStats[b]!.late - lateStats[b]!.early - (lateStats[a]!.late - lateStats[a]!.early));
  };

  const applySafePriorityOrder = (exercises: BiomechExerciseLike[], fatiguedSet: ReadonlySet<string>) => {
    if (exercises.length < 2) return exercises;
    const priorityKeys = getLateSessionPrioritySubKeys14d();
    if (priorityKeys.length === 0) return exercises;

    const isConflictInSafeMode = (candEx: BiomechExerciseLike, otherExs: BiomechExerciseLike[]) => {
      if (getExerciseOrderTier(candEx, style, db) > 2) return true;
      const candKeys = getExercisePrimaryMuscleKeys(candEx, db);
      if (candKeys.some((k) => fatiguedSet.has(k))) return true;
      return otherExs.some((o) => {
        const t1 = getExerciseOrderTier(candEx, style, db);
        const t2 = getExerciseOrderTier(o, style, db);
        return t1 > t2;
      });
    };

    for (const pKey of priorityKeys) {
      const matchIdx = exercises.findIndex((ex, idx) => {
        if (idx === 0) return false;
        if (getExerciseOrderTier(ex, style, db) > 2) return false;
        if (!getExercisePrimaryMuscleKeys(ex, db).includes(pKey)) return false;
        const others = exercises.filter((_, i) => i !== idx);
        return !isConflictInSafeMode(ex, others);
      });
      if (matchIdx > 0) {
        const [picked] = exercises.splice(matchIdx, 1);
        if (picked) {
          picked.priorityNote = 'Önceki seanslarda sonda kaldığı için 1. sıraya alındı';
          if (!picked.synergyBadge) picked.synergyBadge = 'Öncelik Rotasyonu';
          exercises.unshift(picked);
        }
        break;
      }
    }
    return exercises;
  };

  if (
    !input.weeklyContext &&
    !hasExplicitWishMix &&
    wishParsed.explicitFocusMuscles.length > 0
  ) {
    const focusToBucket: Record<string, string> = {
      core: 'core',
      göğüs: 'chest',
      sırt: 'back',
      omuz: 'shoulders',
      kol: 'arms',
      bacak: 'legs',
    };
    for (const fm of wishParsed.explicitFocusMuscles) {
      const bucket = focusToBucket[fm];
      if (!bucket) continue;
      const needed = fm === 'core' && (wishParsed.mandatoryFocus || wishParsed.wantsMissingMuscles) && maxCandidateCap >= 5 ? 2 : 1;
      let cur = chosenExercises.filter((e) => matchesWishBucket(e, bucket)).length;
      while (cur < needed) {
        if (chosenExercises.length >= maxCandidateCap) {
          let dropIdx = -1;
          for (let j = chosenExercises.length - 1; j >= 0; j--) {
            const matchesAny = wishParsed.explicitFocusMuscles.some((t) => {
              const b = focusToBucket[t];
              return Boolean(b && matchesWishBucket(chosenExercises[j]!, b));
            });
            if (!matchesAny) {
              dropIdx = j;
              break;
            }
          }
          if (dropIdx === -1) break;
          const removed = chosenExercises.splice(dropIdx, 1)[0];
          if (removed?.id) {
            const uIdx = usedIds.indexOf(removed.id);
            if (uIdx > -1) usedIds.splice(uIdx, 1);
          }
        }
        const added = pickForWishBucket(bucket);
        if (!added) {
          let fbPool = db.filter(
            (c) =>
              c?.id &&
              matchesWishBucket(c, bucket) &&
              !usedIds.includes(c.id) &&
              !wishParsed.excludedIds.has(c.id) &&
              !userExcludedSet.has(c.id) &&
              isExerciseEquipmentAvailable(c, selectedEquipments)
          );
          if (fm === 'core') {
            const hasFront = chosenExercises.some((e) => getExercisePrimaryMuscleKeys(e, db).includes('core_front'));
            const hasObl = chosenExercises.some((e) => getExercisePrimaryMuscleKeys(e, db).includes('core_obliques'));
            const desiredKey = !hasFront ? 'core_front' : !hasObl ? 'core_obliques' : '';
            if (desiredKey) {
              const sub = fbPool.filter((c) => getExercisePrimaryMuscleKeys(c, db).includes(desiredKey));
              if (sub.length > 0) fbPool = sub;
            }
          }
          if (fbPool.length === 0) break;
          recordChosenExercise({ ...fbPool[0]!, isWishFocus: true, _wishBucket: bucket });
        }
        cur++;
      }
    }
  }

  if (!selectedSplits.includes('full_body')) {
    applySafePriorityOrder(chosenExercises, fatiguedSubKeys48h);
  }
  const orderedExercises = enforceUniversalBiomechanicalOrder(chosenExercises, style, db);
  const firstPassStructured = assignAcademicBlockStructure(orderedExercises, style, scheme, {}, db);
  const structuredExercises = assignAcademicBlockStructure(firstPassStructured, style, scheme, {}, db);
  const estDurationResult = estimateWorkoutMainDurationSec(structuredExercises, style, scheme, {}, db);
  const finalWorkoutDurationMin = isUnlimitedDuration ? estDurationResult.totalMinutes : requestedDurationMin;
  const isHighIntensityOverload = Boolean(
    structuredExercises.length > 0 &&
      (estDurationResult.totalMinutes >= 65 || (isUnlimitedDuration && estDurationResult.totalSets >= 32))
  );
  const highIntensityWarning = isHighIntensityOverload
    ? `Yoğunluk Uyarısı: Bu program yaklaşık ${estDurationResult.totalMinutes} dk (${estDurationResult.totalSets} set) sürüyor. Kabul ederseniz sonraki antrenmanda bu bölgenin dinlenmesi otomatik uzatılır.`
    : '';

  const warmups = [
    { name: 'Eklemsel CARs (Omuz & Kalça Dairesi)', dur: '90 sn', cue: 'Tüm eklemleri kontrollü ve geniş dairelerle ısıt.' },
    { name: "World's Greatest Stretch (Kalça & Torasik Açış)", dur: '60 sn', cue: 'Derin lunge pozisyonunda göğsü tavana doğru çevir.' },
    { name: 'Kedi - Deve & Kuş Köpeği (Omurga Aktivasyonu)', dur: '60 sn', cue: 'Nefes alarak beli çukurlaştır, nefes vererek sırtı kabart.' },
  ];

  const selectedFinisher =
    structuredExercises.length === 0
      ? null
      : resolveSafeWorkoutFinisher({
          usedIds,
          usedFamilies,
          wishParsed,
          weeklyUsedFinishers,
          userLevel,
          equipments: selectedEquipments,
          excludedIds: userExcludedSet,
          catalog: db,
          random: rand,
        });

  const splitNames: Record<string, string> = {
    full_body: 'Tüm Vücut Antrenmanı',
    upper_push: 'Üst Vücut İtiş',
    upper_pull: 'Üst Vücut Çekiş',
    lower: 'Alt Vücut & Bacak',
    iso_chest: 'Göğüs Antrenmanı',
    iso_back: 'Sırt & Kanat',
    iso_shoulders: 'Omuz Antrenmanı',
    iso_arms: 'Kol Antrenmanı',
    iso_legs: 'Bacak & Kalça',
    iso_core: 'Karın & Core',
    upper: 'Üst Vücut Antrenmanı',
    core: 'Karın & Core',
    functional: 'Fonksiyonel Güç',
  };
  const splitShortNames: Record<string, string> = {
    full_body: 'Tüm Vücut',
    upper_push: 'Üst İtiş',
    upper_pull: 'Üst Çekiş',
    lower: 'Alt Vücut',
    iso_chest: 'Göğüs',
    iso_back: 'Sırt',
    iso_shoulders: 'Omuz',
    iso_arms: 'Kol',
    iso_legs: 'Bacak',
    iso_core: 'Karın',
    upper: 'Üst Vücut',
    core: 'Core',
    functional: 'Fonksiyonel',
  };

  const generatedSplitTitle =
    selectedSplits.length === 1
      ? splitNames[selectedSplits[0]!] || selectedSplits[0]!
      : selectedSplits.map((s) => splitShortNames[s] || s).join(' + ');

  const { realBackC: finalRealBackCount } = getSessionPushPullCounts(structuredExercises);
  let equipmentWarning = '';
  if (structuredExercises.length === 0) {
    equipmentWarning = selectedSplits.includes('iso_shoulders')
      ? 'Omuz ekipmanı eksik'
      : 'Ekipman/dinlenme sınırı: uygun hareket yok';
  } else if ((selectedSplits.includes('upper') || selectedSplits.includes('upper_pull')) && finalRealBackCount === 0) {
    equipmentWarning =
      hasAdjacentDaySubMuscleRule &&
      (adjacentDayWorkedSubKeys31.has('back_lats') || adjacentDayWorkedSubKeys31.has('back_mid'))
        ? 'Dün sırt çalıştı: çekiş atlandı'
        : 'Sırt ekipmanı yok: çekiş atlandı';
  } else if (structuredExercises.length < minTargetCount) {
    equipmentWarning = fatigueWarning || `Dinlenme/ekipman sınırı: ${structuredExercises.length}/${minTargetCount} hareket`;
  } else if (style === 'paced_strength' && structuredExercises.every((e) => e.equipment === 'bodyweight')) {
    equipmentWarning = 'Güç Odaklı tur ağır yük gerektirir; yalnızca vücut ağırlığı sınırlıdır.';
  } else if (usedCooldownRepeat) {
    equipmentWarning = 'Dar ekipman: hareket tekrarlandı';
  } else if (fatigueWarning) {
    equipmentWarning = fatigueWarning;
  }

  return {
    id: `gen_${nowMs}`,
    title: generatedSplitTitle,
    equipmentWarning,
    fatigueWarning,
    durationCalibrationNote,
    isHighIntensityOverload,
    highIntensityWarning,
    userConfirmedFatiguedSplit,
    split: selectedSplits.length === 1 ? selectedSplits[0]! : 'custom',
    splits: [...selectedSplits],
    splitName: generatedSplitTitle,
    doctrine: activeDoctrineKey,
    doctrineName: activeDoc.name,
    doctrineShort: activeDoc.shortTag,
    doctrineBadgeColor: activeDoc.badgeColor,
    customWish,
    wishAppliedFilters: wishParsed.appliedFilters,
    style,
    goal,
    duration: finalWorkoutDurationMin,
    requestedDuration: isUnlimitedDuration ? 'unlimited' : requestedDurationMin,
    estimatedDurationMin: estDurationResult.totalMinutes,
    estimatedDurationSec: estDurationResult.totalSec,
    estimatedTotalSets: estDurationResult.totalSets,
    scheme,
    warmups,
    exercises: structuredExercises,
    isBlockedEmpty: structuredExercises.length === 0,
    finisher: selectedFinisher,
    generationSource: 'local_engine',
    historyContext: {
      fatiguedMuscles48h: hasTimeTravel
        ? [...activeWeeklyCtx.fatiguedMuscles48h]
        : isFirstOrSingleDay
          ? [...activeWeeklyCtx.fatiguedMuscles48h]
          : [],
      hadSpinalHinge48h: hasTimeTravel
        ? Boolean(activeWeeklyCtx.hadSpinalHinge48h || (isConsecutiveDay && activeWeeklyCtx.prevGeneratedDayHadSpinalHinge))
        : Boolean((isFirstOrSingleDay && activeWeeklyCtx.hadSpinalHinge48h) || activeWeeklyCtx.prevGeneratedDayHadSpinalHinge),
      prevDayMuscles:
        !isFirstOrSingleDay && activeWeeklyCtx.prevGeneratedDayMuscles
          ? [...activeWeeklyCtx.prevGeneratedDayMuscles]
          : [],
      adjacentBlockedSubKeys31: Array.from(adjacentDayWorkedSubKeys31),
      isConsecutiveDay,
      neglectedMuscles7d: [...activeWeeklyCtx.neglectedMuscles7d],
      neglectedMuscles30d: [...activeWeeklyCtx.neglectedMuscles30d],
      saturatedMuscles7d: [...activeWeeklyCtx.saturatedMuscles7d],
    },
    createdAt: nowMs,
    usedCooldownRepeat,
  };
}

function doesExerciseMatchFocusToken(
  ex: BiomechExerciseLike,
  focusToken: string,
  catalog: readonly CatalogExercise[]
): boolean {
  const pk = getExercisePrimaryMuscleKeys(ex, catalog);
  const effCat = getEffectiveExerciseCategory(ex);
  switch (focusToken) {
    case 'core':
      return effCat === 'core' || ex.category === 'core' || pk.some((k) => k.startsWith('core_'));
    case 'göğüs':
      return pk.some((k) => k.startsWith('chest_'));
    case 'sırt':
      return pk.some((k) => k.startsWith('back_')) && !(pk.length > 0 && pk.every((k) => k === 'traps'));
    case 'omuz':
      return pk.some((k) => k.startsWith('shoulders_'));
    case 'kol':
      return pk.some((k) => k === 'biceps' || k.startsWith('triceps_'));
    case 'bacak':
      return pk.some((k) => k.startsWith('legs_'));
    default:
      return false;
  }
}

export interface AiSelectionValidationContext {
  style?: WorkoutStyle | string;
  goal?: WorkoutGoal;
  requestedDurationMin?: number;
  isUnlimitedDuration?: boolean;
  splits?: readonly string[];
  equipments?: readonly string[];
  excludedIds?: ReadonlySet<string> | readonly string[];
  wishParsed?: ParsedWishConstraints;
  catalog?: readonly CatalogExercise[];
  history?: readonly WorkoutLogRecord[];
  activeWeeklyCtx?: MuscleRecoveryContext;
  activeDoctrineKey?: AiDoctrineKey;
  userWish?: string;
  defaultTitle?: string;
  functionalOnly?: boolean;
  isRevision?: boolean;
  nowMs?: number;
}

export interface AiRawSelectionResult {
  title?: string;
  coachNote?: string;
  summary?: string;
  exercises?: ReadonlyArray<string | { id?: string; exerciseId?: string; targetSets?: number; sets?: number; targetReps?: string | number; reps?: string | number; restSec?: number; rest?: number; note?: string }>;
  exerciseIds?: readonly string[];
}

export function buildValidatedAiWorkoutFromSelection(
  aiResult: AiRawSelectionResult | null | undefined,
  context: AiSelectionValidationContext = {}
): GeneratedWorkout | null {
  if (!aiResult || typeof aiResult !== 'object') return null;
  const db = getV1OrderedCatalog(context.catalog);
  if (db.length === 0) return null;

  const byId = new Map<string, CatalogExercise>();
  for (const ex of db) {
    if (ex.id) byId.set(String(ex.id), ex);
  }

  const rawList = Array.isArray(aiResult.exercises)
    ? aiResult.exercises
    : Array.isArray(aiResult.exerciseIds)
      ? aiResult.exerciseIds.map((id) => ({ id }))
      : [];
  if (rawList.length === 0) return null;

  const nowMs = context.nowMs ?? Date.now();
  const isRevision = Boolean(context.isRevision);
  const wishParsed = context.wishParsed ?? parseUserWishConstraints('', db);
  const allowRepeatPrev = Boolean(wishParsed.wantsRepeatPrevWorkout);
  const history = Array.isArray(context.history) ? context.history : [];
  const equipments = context.equipments ?? ALL_EQUIPMENT_KEYS;
  const userExcludedSet =
    context.excludedIds instanceof Set
      ? context.excludedIds
      : new Set(Array.isArray(context.excludedIds) ? context.excludedIds : []);

  const lastCompleted =
    !isRevision && !allowRepeatPrev
      ? getLatestCompletedStrengthSessionContext(history, nowMs, db)
      : null;
  const bannedPrevIds =
    !isRevision && !allowRepeatPrev && lastCompleted ? lastCompleted.exerciseIds : new Set<string>();

  const recentHistCtx =
    !isRevision && !allowRepeatPrev
      ? context.activeWeeklyCtx?.adjacentPrevDaySubKeys31 instanceof Set
        ? context.activeWeeklyCtx
        : getRecentAndScheduledMuscleContext({ history, referenceTimeMs: nowMs, catalog: db })
      : context.activeWeeklyCtx;
  const recentBlocked31 =
    !isRevision && !allowRepeatPrev && recentHistCtx?.adjacentPrevDaySubKeys31 instanceof Set
      ? new Set(recentHistCtx.adjacentPrevDaySubKeys31)
      : new Set<string>();

  let autoAvoidedFatiguedCount = 0;
  const style = normalizeLegacyWorkoutStyle(context.style || 'superset');
  const goal = context.goal || 'hypertrophy';
  const scheme = getRepAndRestScheme(goal, style);
  const usedIds = new Set<string>();
  const chosenExercises: BiomechExerciseLike[] = [];

  for (const item of rawList) {
    const rawId = typeof item === 'string' ? item : item?.id || item?.exerciseId;
    if (!rawId) continue;
    const origEx = byId.get(String(rawId).trim());
    if (!origEx) continue;
    if (context.functionalOnly && !isFunctionalFitnessExercise(origEx, db)) continue;
    if (!wishParsed.wantsExplicitCardio && DURATION_EXCLUDED_CARDIO_IDS.has(origEx.id)) continue;
    if (bannedPrevIds.has(origEx.id)) continue;
    if (usedIds.has(origEx.id)) continue;
    if (userExcludedSet.has(origEx.id)) continue;
    if (!isExerciseEquipmentAvailable(origEx, equipments)) continue;
    if (wishParsed.excludedIds.has(origEx.id)) continue;
    if (wishParsed.excludedKeywords.length > 0) {
      const exNameNorm = normSearchText(origEx.name || '');
      const exIdNorm = normSearchText(origEx.id || '');
      const famNorm = normSearchText(getExerciseMovementFamily(origEx));
      const hitsExcluded = wishParsed.excludedKeywords.some((kw) => {
        const nkw = normSearchText(kw);
        return nkw.length >= 2 && (exNameNorm.includes(nkw) || exIdNorm.includes(nkw) || famNorm.includes(nkw));
      });
      if (hitsExcluded) continue;
    }

    usedIds.add(origEx.id);
    const clone: BiomechExerciseLike = { ...origEx };
    const reqSets = typeof item === 'object' && item ? Number(item.targetSets ?? item.sets) : Number.NaN;
    clone.targetSets =
      Number.isFinite(reqSets) && reqSets >= 1 && reqSets <= 6 ? Math.round(reqSets) : Number(scheme.sets || 3);
    const reqReps = typeof item === 'object' && item ? item.targetReps ?? item.reps : undefined;
    clone.targetReps =
      reqReps !== undefined && reqReps !== null && String(reqReps).trim() !== ''
        ? String(reqReps).trim().slice(0, 24)
        : String(scheme.reps || '10');
    const reqRest = typeof item === 'object' && item ? Number(item.restSec ?? item.rest) : Number.NaN;
    clone.restSec =
      Number.isFinite(reqRest) && reqRest >= 15 && reqRest <= 240
        ? Math.round(reqRest)
        : Number(scheme.rest || 60);
    if (typeof item === 'object' && item && item.note) {
      clone.aiCoachReason = String(item.note).trim().slice(0, 120);
    }
    chosenExercises.push(clone);
  }

  if (!isRevision) {
    const isUnlimitedDur = Boolean(context.isUnlimitedDuration);
    const reqDur = Number(context.requestedDurationMin || 45);
    const minCount = isUnlimitedDur ? 7 : reqDur >= 60 ? 6 : reqDur >= 45 ? 5 : reqDur >= 30 ? 4 : 3;
    const maxCount = isUnlimitedDur ? 12 : reqDur >= 60 ? 10 : reqDur >= 45 ? 8 : reqDur >= 30 ? 7 : 5;
    const preferNonFunc = Boolean(
      wishParsed.wantsMissingMuscles &&
        wishParsed.preferredDoctrine !== 'func_pure' &&
        wishParsed.preferredDoctrine !== 'func_hybrid'
    );

    const isEligibleReplacement = (cand: CatalogExercise) => {
      if (!cand.id) return false;
      if (usedIds.has(cand.id) || bannedPrevIds.has(cand.id)) return false;
      if (context.functionalOnly && !isFunctionalFitnessExercise(cand, db)) return false;
      if (!wishParsed.wantsExplicitCardio && DURATION_EXCLUDED_CARDIO_IDS.has(cand.id)) return false;
      if (
        !wishParsed.wantsExplicitCardio &&
        /jumping_jack|high_knees|running|walking|jump_rope|skater|shuffle|squat_thrust/i.test(cand.id)
      ) {
        return false;
      }
      if (userExcludedSet.has(cand.id)) return false;
      if (!isExerciseEquipmentAvailable(cand, equipments)) return false;
      if (cand.id === 'db_floor_press' && equipments.includes('bench')) return false;
      if (wishParsed.excludedIds.has(cand.id)) return false;
      if (wishParsed.excludedKeywords.length > 0) {
        const cName = normSearchText(cand.name || '');
        const cId = normSearchText(cand.id || '');
        const cFam = normSearchText(getExerciseMovementFamily(cand));
        if (
          wishParsed.excludedKeywords.some((kw) => {
            const nkw = normSearchText(kw);
            return nkw.length >= 2 && (cName.includes(nkw) || cId.includes(nkw) || cFam.includes(nkw));
          })
        ) {
          return false;
        }
      }
      return true;
    };

    const stampClone = (cand: CatalogExercise): BiomechExerciseLike => ({
      ...cand,
      targetSets: Number(scheme.sets || 3),
      targetReps: String(scheme.reps || '10-12'),
      restSec: Number(scheme.rest || 60),
    });

    const explicitTokens = wishParsed.explicitFocusMuscles;
    const matchesAnyExplicit = (ex: BiomechExerciseLike) =>
      explicitTokens.some((t) => doesExerciseMatchFocusToken(ex, t, db));
    const hitsRecentBlocked31 = (ex: BiomechExerciseLike) => {
      if (recentBlocked31.size === 0) return false;
      const anat = getExerciseAnatomy(ex, db);
      const p31 =
        Array.isArray(anat.primarySubKeys) && anat.primarySubKeys.length > 0
          ? anat.primarySubKeys
          : getExercisePrimaryMuscleKeys(ex, db);
      return p31.some((pk) => recentBlocked31.has(pk));
    };

    if (recentBlocked31.size > 0) {
      const freshCovered31 = new Set<string>();
      for (const ex of chosenExercises) {
        if (!hitsRecentBlocked31(ex)) {
          (getExerciseAnatomy(ex, db).primarySubKeys ?? []).forEach((k) => freshCovered31.add(k));
        }
      }
      const pickFreshNonBlockedCandidate = () => {
        let pool = db.filter((c) => isEligibleReplacement(c) && !hitsRecentBlocked31(c));
        if (preferNonFunc) {
          const nonFunc = pool.filter((c) => !isExerciseFunctionalCategory(c, db) && !c.isComplex);
          if (nonFunc.length > 0) pool = nonFunc;
        }
        if (pool.length === 0) return null;
        pool.sort((a, b) => {
          const aP = getExerciseAnatomy(a, db).primarySubKeys ?? [];
          const bP = getExerciseAnatomy(b, db).primarySubKeys ?? [];
          const aNov = aP.filter((k) => !freshCovered31.has(k)).length;
          const bNov = bP.filter((k) => !freshCovered31.has(k)).length;
          if (bNov !== aNov) return bNov - aNov;
          return (a.mechanic === 'compound' ? 0 : 1) - (b.mechanic === 'compound' ? 0 : 1);
        });
        const picked = pool[0]!;
        usedIds.add(picked.id);
        (getExerciseAnatomy(picked, db).primarySubKeys ?? []).forEach((k) => freshCovered31.add(k));
        return stampClone(picked);
      };

      const nextChosen: BiomechExerciseLike[] = [];
      for (const ex of chosenExercises) {
        if (!matchesAnyExplicit(ex) && hitsRecentBlocked31(ex)) {
          const rep = pickFreshNonBlockedCandidate();
          usedIds.delete(ex.id);
          autoAvoidedFatiguedCount++;
          if (rep) nextChosen.push(rep);
        } else {
          nextChosen.push(ex);
        }
      }
      chosenExercises.length = 0;
      nextChosen.forEach((x) => chosenExercises.push(x));
      while (chosenExercises.length < minCount) {
        const extraFresh = pickFreshNonBlockedCandidate();
        if (!extraFresh) break;
        chosenExercises.push(extraFresh);
      }
    }

    if (wishParsed.wantsMissingMuscles && lastCompleted && lastCompleted.unworkedBroadSubKeys.length > 0) {
      const unworkedSet = new Set(lastCompleted.unworkedBroadSubKeys);
      const hitsUnworkedPrimary = (ex: BiomechExerciseLike) =>
        getExercisePrimaryMuscleKeys(ex, db).some((k) => unworkedSet.has(k));
      const coveredUnworkedSubKeys = new Set<string>();
      for (const ex of chosenExercises) {
        getExercisePrimaryMuscleKeys(ex, db).forEach((k) => {
          if (unworkedSet.has(k)) coveredUnworkedSubKeys.add(k);
        });
      }

      const pickBestUnworkedCandidate = () => {
        let pool = db.filter((c) => isEligibleReplacement(c) && !hitsRecentBlocked31(c) && hitsUnworkedPrimary(c));
        if (pool.length === 0) pool = db.filter((c) => isEligibleReplacement(c) && hitsUnworkedPrimary(c));
        if (preferNonFunc) {
          const nonFunc = pool.filter((c) => !isExerciseFunctionalCategory(c, db) && !c.isComplex);
          if (nonFunc.length > 0) pool = nonFunc;
        }
        if (pool.length === 0) return null;
        pool.sort((a, b) => {
          const aPk = getExercisePrimaryMuscleKeys(a, db);
          const bPk = getExercisePrimaryMuscleKeys(b, db);
          const aNovel = aPk.filter((k) => unworkedSet.has(k) && !coveredUnworkedSubKeys.has(k)).length;
          const bNovel = bPk.filter((k) => unworkedSet.has(k) && !coveredUnworkedSubKeys.has(k)).length;
          if (bNovel !== aNovel) return bNovel - aNovel;
          return (a.mechanic === 'compound' ? 0 : 1) - (b.mechanic === 'compound' ? 0 : 1);
        });
        const chosen = pool[0]!;
        usedIds.add(chosen.id);
        getExercisePrimaryMuscleKeys(chosen, db).forEach((k) => {
          if (unworkedSet.has(k)) coveredUnworkedSubKeys.add(k);
        });
        return stampClone(chosen);
      };

      for (let i = 0; i < chosenExercises.length; i++) {
        if (!matchesAnyExplicit(chosenExercises[i]!) && !hitsUnworkedPrimary(chosenExercises[i]!)) {
          const rep = pickBestUnworkedCandidate();
          if (rep) {
            usedIds.delete(chosenExercises[i]!.id);
            chosenExercises[i] = rep;
          }
        }
      }
      while (chosenExercises.length < minCount) {
        const extra = pickBestUnworkedCandidate();
        if (!extra) break;
        chosenExercises.push(extra);
      }
    }

    if (explicitTokens.length > 0) {
      for (const fm of explicitTokens) {
        const needed = fm === 'core' && (wishParsed.mandatoryFocus || wishParsed.wantsMissingMuscles) && maxCount >= 5 ? 2 : 1;
        let curCount = chosenExercises.filter((e) => doesExerciseMatchFocusToken(e, fm, db)).length;
        while (curCount < needed) {
          let pool = db.filter((c) => isEligibleReplacement(c) && doesExerciseMatchFocusToken(c, fm, db));
          if (pool.length === 0) break;
          if (fm === 'core') {
            const hasFront = chosenExercises.some((e) => getExercisePrimaryMuscleKeys(e, db).includes('core_front'));
            const hasObl = chosenExercises.some((e) => getExercisePrimaryMuscleKeys(e, db).includes('core_obliques'));
            const desiredKey = !hasFront ? 'core_front' : !hasObl ? 'core_obliques' : '';
            if (desiredKey) {
              const subPool = pool.filter((c) => getExercisePrimaryMuscleKeys(c, db).includes(desiredKey));
              if (subPool.length > 0) pool = subPool;
            }
          }
          const cand = pool[0]!;
          usedIds.add(cand.id);
          const cloned = stampClone(cand);
          if (chosenExercises.length < maxCount) {
            chosenExercises.push(cloned);
          } else {
            let repIdx = -1;
            for (let j = chosenExercises.length - 1; j >= 0; j--) {
              if (!matchesAnyExplicit(chosenExercises[j]!)) {
                repIdx = j;
                break;
              }
            }
            if (repIdx === -1) break;
            usedIds.delete(chosenExercises[repIdx]!.id);
            chosenExercises[repIdx] = cloned;
          }
          curCount++;
        }
      }
    }
  }

  if (chosenExercises.length < 2) return null;

  const dedupedFamilies = new Set<string>();
  const dedupedAiExercises: BiomechExerciseLike[] = [];
  for (const ex of chosenExercises) {
    const fam = getExerciseMovementFamily(ex);
    if (fam && dedupedFamilies.has(fam) && dedupedAiExercises.length >= 2) {
      continue;
    }
    if (fam) dedupedFamilies.add(fam);
    dedupedAiExercises.push(ex);
  }
  const orderedAiExercises = enforceUniversalBiomechanicalOrder(dedupedAiExercises, style, db);
  let structuredExercises = assignAcademicBlockStructure(orderedAiExercises, style, scheme, {}, db);
  let estDurationResult = estimateWorkoutMainDurationSec(structuredExercises, style, scheme, {}, db);

  const isUnlimitedDuration = Boolean(context.isUnlimitedDuration);
  const requestedDurationMin = Number(context.requestedDurationMin || 45);
  if (!isUnlimitedDuration && requestedDurationMin > 0 && estDurationResult.totalMinutes > Math.round(requestedDurationMin * 1.35)) {
    while (structuredExercises.length > 3 && estDurationResult.totalMinutes > Math.round(requestedDurationMin * 1.35)) {
      structuredExercises.pop();
      estDurationResult = estimateWorkoutMainDurationSec(structuredExercises, style, scheme, {}, db);
    }
    if (estDurationResult.totalMinutes > Math.round(requestedDurationMin * 1.35)) {
      structuredExercises = structuredExercises.map((ex) => ({
        ...ex,
        sets: Math.max(2, (Number(ex.sets) || 3) - 1),
      }));
      estDurationResult = estimateWorkoutMainDurationSec(structuredExercises, style, scheme, {}, db);
    }
  }
  const finalWorkoutDurationMin = isUnlimitedDuration ? estDurationResult.totalMinutes : requestedDurationMin;

  const usedFamilies = new Set<string>();
  for (const ex of structuredExercises) {
    const fam = getExerciseMovementFamily(ex);
    if (fam) usedFamilies.add(fam);
  }

  const aiUserLevel =
    wishParsed.preferredLevel === 'beginner' ||
    wishParsed.preferredLevel === 'intermediate' ||
    wishParsed.preferredLevel === 'advanced'
      ? wishParsed.preferredLevel
      : 'intermediate';
  const selectedFinisher = resolveSafeWorkoutFinisher({
    usedIds: Array.from(usedIds),
    usedFamilies,
    wishParsed,
    weeklyUsedFinishers: new Set(),
    userLevel: aiUserLevel,
    equipments,
    excludedIds: userExcludedSet,
    catalog: db,
  });

  const activeDocKey = context.activeDoctrineKey || 'bb_hybrid';
  const activeDoc = AI_DOCTRINES[activeDocKey] || AI_DOCTRINES.bb_hybrid;
  const activeSplits = Array.isArray(context.splits) && context.splits.length > 0 ? [...context.splits] : ['full_body'];
  const aiTitle = String(aiResult.title || '').trim().slice(0, 60);
  const ctxHist = recentHistCtx ?? context.activeWeeklyCtx;

  return {
    id: `gen_${nowMs}`,
    title: aiTitle || context.defaultTitle || 'Kişisel Yapay Zekâ Antrenmanı',
    equipmentWarning: '',
    fatigueWarning: autoAvoidedFatiguedCount > 0 ? 'Yakın zamanda çalışan kaslar otomatik korundu' : '',
    durationCalibrationNote: '',
    isHighIntensityOverload: false,
    highIntensityWarning: '',
    userConfirmedFatiguedSplit: false,
    split: activeSplits.length === 1 ? activeSplits[0]! : 'custom',
    splits: activeSplits,
    splitName: aiTitle || context.defaultTitle || 'Kişisel Antrenman',
    doctrine: activeDocKey,
    doctrineName: activeDoc.name,
    doctrineShort: activeDoc.shortTag,
    doctrineBadgeColor: activeDoc.badgeColor,
    customWish: context.userWish || '',
    wishAppliedFilters: [...wishParsed.appliedFilters],
    style,
    goal,
    duration: finalWorkoutDurationMin,
    requestedDuration: isUnlimitedDuration ? 'unlimited' : requestedDurationMin,
    estimatedDurationMin: estDurationResult.totalMinutes,
    estimatedDurationSec: estDurationResult.totalSec,
    estimatedTotalSets: estDurationResult.totalSets,
    scheme,
    warmups: [
      { name: 'Eklemsel CARs (Omuz & Kalça Dairesi)', dur: '90 sn', cue: 'Tüm eklemleri kontrollü ve geniş dairelerle ısıt.' },
      { name: "World's Greatest Stretch (Kalça & Torasik Açış)", dur: '60 sn', cue: 'Derin lunge pozisyonunda göğsü tavana doğru çevir.' },
      { name: 'Kedi - Deve & Kuş Köpeği (Omurga Aktivasyonu)', dur: '60 sn', cue: 'Nefes alarak beli çukurlaştır, nefes vererek sırtı kabart.' },
    ],
    exercises: structuredExercises,
    isBlockedEmpty: false,
    finisher: selectedFinisher,
    generationSource: 'gemini_ai',
    aiCoachNote: String(aiResult.coachNote || aiResult.summary || '').trim().slice(0, 260),
    aiUnavailableNotice: '',
    historyContext: {
      fatiguedMuscles48h: ctxHist ? [...ctxHist.fatiguedMuscles48h] : [],
      hadSpinalHinge48h: Boolean(ctxHist?.hadSpinalHinge48h),
      prevDayMuscles: [],
      adjacentBlockedSubKeys31: Array.from(recentBlocked31),
      isConsecutiveDay: recentBlocked31.size > 0,
      neglectedMuscles7d: ctxHist ? [...ctxHist.neglectedMuscles7d] : [],
      neglectedMuscles30d: ctxHist ? [...ctxHist.neglectedMuscles30d] : [],
      saturatedMuscles7d: ctxHist ? [...ctxHist.saturatedMuscles7d] : [],
    },
    createdAt: nowMs,
  };
}

export interface SwapExerciseInput {
  workout: GeneratedWorkout;
  currentExId: string;
  equipments?: readonly string[];
  excludedIds?: ReadonlySet<string> | readonly string[];
  swappedOutIds?: ReadonlySet<string>;
  recentGeneratedIds?: readonly string[];
  aiAnalysis?: AiWishAnalysisInput | null;
  catalog?: readonly CatalogExercise[];
  random?: () => number;
}

export interface SwapExerciseResult {
  replaced: boolean;
  workout: GeneratedWorkout;
  replacement: BiomechExerciseLike | null;
}

export function swapSingleExercise(input: SwapExerciseInput): SwapExerciseResult {
  const workout = input.workout;
  if (!workout || !Array.isArray(workout.exercises)) {
    return { replaced: false, workout, replacement: null };
  }
  const exIndex = workout.exercises.findIndex((e) => e.id === input.currentExId);
  if (exIndex === -1) {
    return { replaced: false, workout, replacement: null };
  }

  const db = getV1OrderedCatalog(input.catalog);
  const rand = input.random ?? Math.random;
  const equipments = input.equipments ?? ALL_EQUIPMENT_KEYS;
  const userExcludedSet =
    input.excludedIds instanceof Set
      ? input.excludedIds
      : new Set(Array.isArray(input.excludedIds) ? input.excludedIds : []);
  const swappedOutSet = new Set(input.swappedOutIds ?? []);
  swappedOutSet.add(input.currentExId);

  const currentEx = workout.exercises[exIndex]!;
  const usedIds = workout.exercises.map((e) => e.id);
  const otherExercises = workout.exercises.filter((_, i) => i !== exIndex);
  const otherFamilies = new Set(otherExercises.map((e) => getExerciseMovementFamily(e)).filter(Boolean));
  const currentSubKey = getExerciseAnatomy(currentEx, db).subKey;
  const recentGenSet = new Set(input.recentGeneratedIds ?? []);
  const style = normalizeLegacyWorkoutStyle(workout.style || 'superset');
  const wishParsed = workout.customWish
    ? parseUserWishConstraints(workout.customWish, db, input.aiAnalysis ?? null)
    : { excludedIds: new Set<string>(), excludedKeywords: [] as string[] };
  const blocked31 = new Set(workout.historyContext?.adjacentBlockedSubKeys31 ?? []);

  const isSwapCandidateAllowed = (e: CatalogExercise, enforceAdjacent31 = true) => {
    if (userExcludedSet.has(e.id)) return false;
    if (!isExerciseEquipmentAvailable(e, equipments)) return false;
    if (usedIds.includes(e.id)) return false;
    if (otherFamilies.has(getExerciseMovementFamily(e))) return false;
    if (hasBiomechAngleAndMuscleConflict(e, otherExercises, db)) return false;
    if (wishParsed.excludedIds.has(e.id)) return false;
    const eNameLow = (e.name || '').toLocaleLowerCase('tr-TR');
    const eIdLow = (e.id || '').toLocaleLowerCase('tr-TR');
    const eFamLow = getExerciseMovementFamily(e).toLocaleLowerCase('tr-TR');
    if (
      wishParsed.excludedKeywords.some(
        (kw) => kw.length >= 2 && (eNameLow.includes(kw) || eIdLow.includes(kw) || eFamLow.includes(kw))
      )
    ) {
      return false;
    }
    if (enforceAdjacent31 && blocked31.size > 0 && !workout.userConfirmedFatiguedSplit) {
      const p31 = getExerciseAnatomy(e, db).primarySubKeys ?? [];
      if (p31.some((pk) => blocked31.has(pk))) return false;
    }
    return true;
  };

  const filterSwapPool = (basePool: readonly CatalogExercise[]) => {
    let candidates = [...basePool];
    if (style === 'paced_conditioning') {
      const isoEx = /curl|extension|fly|raise|kickback|shrug|calf|wrist|face_pull|pullover|concentration|preacher|hammer/i;
      const condOnly = candidates.filter((e) => !isoEx.test(e.id || '') && !isoEx.test(e.name || ''));
      if (condOnly.length > 0) candidates = condOnly;
    } else if (style === 'paced_strength') {
      const strRe = /squat|deadlift|rdl|bench|press|row|pullup|chinup|pulldown|clean|thruster/i;
      const strOnly = candidates.filter((e) => strRe.test(e.id || '') || strRe.test(e.name || ''));
      if (strOnly.length > 0) candidates = strOnly;
    }
    const notSwappedOut = candidates.filter((e) => !swappedOutSet.has(e.id));
    if (notSwappedOut.length > 0) candidates = notSwappedOut;
    const notRecent = candidates.filter((e) => !recentGenSet.has(e.id));
    if (notRecent.length > 0) candidates = notRecent;
    return candidates;
  };

  const pickRandom = <T>(arr: readonly T[]): T | null => {
    if (arr.length === 0) return null;
    const idx = Math.min(arr.length - 1, Math.max(0, Math.floor(rand() * arr.length)));
    return arr[idx] ?? null;
  };

  let pool = db.filter(
    (e) =>
      !usedIds.includes(e.id) &&
      getEffectiveExerciseCategory(e) === currentEx.category &&
      isSwapCandidateAllowed(e, true)
  );
  if (currentSubKey) {
    const sameSubPool = pool.filter((e) => getExerciseAnatomy(e, db).subKey === currentSubKey);
    if (sameSubPool.length > 0) pool = sameSubPool;
  }

  let replacement = pickRandom(filterSwapPool(pool));
  if (!replacement) {
    let relatedCat: string | string[] = currentEx.category;
    if (currentEx.category === 'push') relatedCat = ['push', 'core'];
    else if (currentEx.category === 'pull') relatedCat = ['pull', 'core'];
    else if (currentEx.category === 'legs_quad' || currentEx.category === 'legs_hinge') {
      relatedCat = ['legs_quad', 'legs_hinge', 'core'];
    }
    const fallback = db.filter(
      (e) =>
        isSwapCandidateAllowed(e, true) &&
        (Array.isArray(relatedCat) ? relatedCat.includes(e.category) : e.category === relatedCat)
    );
    replacement = pickRandom(filterSwapPool(fallback));
  }
  if (!replacement && workout.userConfirmedFatiguedSplit) {
    const relaxedFallback = db.filter(
      (e) => isSwapCandidateAllowed(e, false) && e.category === currentEx.category
    );
    replacement = pickRandom(filterSwapPool(relaxedFallback));
  }

  if (!replacement) {
    return { replaced: false, workout, replacement: null };
  }

  const stamped = assignAcademicBlockStructure(
    [
      {
        ...replacement,
        targetSets: currentEx.targetSets || 3,
        targetReps: currentEx.targetReps || '8-12',
      },
    ],
    style,
    workout.scheme,
    { preserveOrder: true },
    db
  )[0]!;

  const newExObj: BiomechExerciseLike = {
    ...stamped,
    logs: currentEx.logs || [],
    blockType: currentEx.blockType,
    blockLabel: currentEx.blockLabel,
    blockHeader: currentEx.blockHeader,
    pacedInfoStyle: currentEx.pacedInfoStyle ?? null,
    customRest: currentEx.customRest,
    supersetGroupId: currentEx.supersetGroupId,
    supersetRole: currentEx.supersetRole,
    supersetPartnerIdx: currentEx.supersetPartnerIdx,
    supersetPartnerName: currentEx.supersetPartnerName,
    transitionRest: currentEx.transitionRest,
    roundRest: currentEx.roundRest,
  };

  const nextExercises = [...workout.exercises];
  nextExercises[exIndex] = newExObj;
  return {
    replaced: true,
    workout: {
      ...workout,
      exercises: nextExercises,
    },
    replacement: newExObj,
  };
}

export interface GenerateWeeklyPlanInput {
  templateKey?: string | null;
  doctrine?: AiDoctrineKey;
  customWish?: string;
  equipments?: readonly string[];
  excludedIds?: ReadonlySet<string> | readonly string[];
  style?: WorkoutStyle | string;
  goal?: WorkoutGoal;
  duration?: string | number;
  history?: readonly WorkoutLogRecord[];
  precheckFatigue?: 'none' | 'legs' | 'upper' | 'back';
  customDayIndices?: readonly number[];
  catalog?: readonly CatalogExercise[];
  nowMs?: number;
  random?: () => number;
}

export interface GeneratedWeeklyPlanDay {
  dayIdx: number;
  dayName: string;
  label: string;
  split: string;
  isConsecutive: boolean;
  workout: GeneratedWorkout;
}

export interface GeneratedWeeklyPlan {
  templateKey: WeeklyTemplateKey;
  templateName: string;
  targetWeek: 'current' | 'next';
  days: GeneratedWeeklyPlanDay[];
}

export function generateWeeklyPlan(input: GenerateWeeklyPlanInput = {}): GeneratedWeeklyPlan {
  const nowMs = input.nowMs ?? Date.now();
  const nowObj = new Date(nowMs);
  const rand = input.random ?? Math.random;
  const db = getV1OrderedCatalog(input.catalog);
  const history = Array.isArray(input.history) ? input.history : [];
  const equipments = input.equipments ?? ALL_EQUIPMENT_KEYS;
  const chosenTplKey = selectAiWeeklyTemplate(input.templateKey);
  const tpl = AI_WEEKLY_TEMPLATES[chosenTplKey];

  const todayIdx = nowObj.getDay();
  const diffToMonday = todayIdx === 0 ? -6 : 1 - todayIdx;
  const monday = new Date(nowObj);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(nowObj.getDate() + diffToMonday);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);

  const completedDays = new Set<number>();
  let completedThisWeekCount = 0;
  let lastCompletedDayIdx: number | null = null;
  let latestThisWeekTs = -1;

  for (const lg of history) {
    const dObj = parseWorkoutLogDateLocal(lg, nowMs);
    if (!dObj || dObj < monday || dObj > sunday) continue;
    completedThisWeekCount++;
    completedDays.add(dObj.getDay());
    if (dObj.getTime() > latestThisWeekTs) {
      latestThisWeekTs = dObj.getTime();
      lastCompletedDayIdx = dObj.getDay();
    }
  }

  const completedToday = completedDays.has(todayIdx);
  const isThisWeekComplete =
    completedThisWeekCount >= 3 || (todayIdx === 5 && completedToday) || todayIdx === 6 || todayIdx === 0;
  const targetWeek: 'current' | 'next' = isThisWeekComplete ? 'next' : 'current';

  const isoMap = (d: number) => (d === 0 ? 7 : d);
  let weeklyDays = tpl.days.map((d) => ({ ...d, isConsecutive: false }));
  const hasThisWeekCompleted = completedThisWeekCount > 0 && !isThisWeekComplete;
  if (hasThisWeekCompleted && weeklyDays.length > 1) {
    const remCount = Math.max(1, weeklyDays.length - Math.min(completedThisWeekCount, weeklyDays.length - 1));
    weeklyDays = weeklyDays.slice(weeklyDays.length - remCount);
  }

  if (!isThisWeekComplete) {
    const todayIso = isoMap(todayIdx);
    const lastDoneIso = lastCompletedDayIdx !== null ? isoMap(lastCompletedDayIdx) : 0;
    const allRemainingDays: number[] = [];
    for (let iso = todayIso; iso <= 7; iso++) {
      const realDay = iso === 7 ? 0 : iso;
      if (!completedDays.has(realDay)) allRemainingDays.push(realDay);
    }
    const minRestStartIso = lastDoneIso > 0 ? Math.max(todayIso, lastDoneIso + 2) : todayIso;
    const restedAvailableDays = allRemainingDays.filter((d) => isoMap(d) >= minRestStartIso);
    const wCountTarget = Math.min(weeklyDays.length, Math.max(1, allRemainingDays.length));
    const availableDays = restedAvailableDays.length >= wCountTarget ? restedAvailableDays : allRemainingDays;

    if (availableDays.length > 0) {
      if (Array.isArray(input.customDayIndices) && input.customDayIndices.length >= 2) {
        while (weeklyDays.length < input.customDayIndices.length) {
          const baseSlot = tpl.days[weeklyDays.length % tpl.days.length]!;
          weeklyDays.push({ ...baseSlot, isConsecutive: false });
        }
        weeklyDays = weeklyDays.slice(0, input.customDayIndices.length);
        weeklyDays.forEach((slot, i) => {
          slot.dayIdx = input.customDayIndices![i]!;
        });
      } else {
        if (weeklyDays.length > availableDays.length) {
          weeklyDays = weeklyDays.slice(0, availableDays.length);
        }
        const wCount = weeklyDays.length;
        const assignedDays: number[] = [];
        if (wCount === 1) {
          assignedDays.push(availableDays[0]!);
        } else if (wCount === 2) {
          const firstDay = availableDays[0]!;
          const firstIso = isoMap(firstDay);
          const idealSecond =
            availableDays.find((d) => isoMap(d) === firstIso + 2) ??
            availableDays.find((d) => isoMap(d) > firstIso + 1) ??
            availableDays[availableDays.length - 1]!;
          assignedDays.push(firstDay);
          if (idealSecond !== firstDay) assignedDays.push(idealSecond);
        } else if (wCount === 3 && availableDays.length >= 5) {
          assignedDays.push(availableDays[0]!, availableDays[2]!, availableDays[4]!);
        } else if (wCount === 3 && availableDays.length === 4) {
          assignedDays.push(availableDays[0]!, availableDays[2]!, availableDays[3]!);
        } else {
          const step = (availableDays.length - 1) / Math.max(1, wCount - 1);
          for (let i = 0; i < wCount; i++) {
            const idx = Math.min(Math.round(i * step), availableDays.length - 1);
            if (!assignedDays.includes(availableDays[idx]!)) assignedDays.push(availableDays[idx]!);
            else {
              const fb = availableDays.find((d) => !assignedDays.includes(d));
              if (fb !== undefined) assignedDays.push(fb);
            }
          }
        }
        weeklyDays.forEach((slot, i) => {
          if (assignedDays[i] !== undefined) slot.dayIdx = assignedDays[i]!;
        });
      }
    }
  }

  for (let i = 1; i < weeklyDays.length; i++) {
    const prevSlot = weeklyDays[i - 1]!;
    const curSlot = weeklyDays[i]!;
    const isConsecutive = isoMap(curSlot.dayIdx) - isoMap(prevSlot.dayIdx) === 1;
    curSlot.isConsecutive = isConsecutive;
    if (isConsecutive) {
      if (prevSlot.split === 'full_body' && curSlot.split === 'full_body') {
        prevSlot.split = 'upper';
        curSlot.split = 'lower';
      } else if (prevSlot.split === curSlot.split || curSlot.split === 'full_body') {
        if (prevSlot.split === 'lower') curSlot.split = 'upper';
        else if (['upper', 'upper_push', 'upper_pull'].includes(prevSlot.split)) curSlot.split = 'lower';
      }
    }
  }

  const splitTitleForLabel: Record<string, string> = {
    upper: 'Üst Vücut',
    lower: 'Alt Vücut',
    full_body: 'Tüm Vücut',
    upper_push: 'Üst İtiş',
    upper_pull: 'Üst Çekiş',
    flow_complex: 'Çelik Akışı',
  };
  weeklyDays.forEach((slot) => {
    const dName = DAY_NAMES_TR[slot.dayIdx] || 'Gün';
    const sTitle = splitTitleForLabel[slot.split] || 'Antrenman';
    slot.label = `${dName}: ${sTitle}`;
  });

  const getSlotDate = (dayIdx: number, isNextWeek: boolean) => {
    const d = new Date(nowObj);
    const curDay = d.getDay();
    const curIso = curDay === 0 ? 7 : curDay;
    const tgtIso = dayIdx === 0 ? 7 : dayIdx;
    const diff = tgtIso - curIso + (isNextWeek ? 7 : 0);
    d.setDate(d.getDate() + diff);
    d.setHours(19, 30, 0, 0);
    return d;
  };

  const baseCtx = getRecentAndScheduledMuscleContext({
    history,
    referenceTimeMs: nowMs,
    includePrecheck: true,
    precheckFatigue: input.precheckFatigue,
    catalog: db,
  });

  const priorDraftVirtualLogs: WorkoutLogRecord[] = [];
  const cumulativeUsedIds = new Set<string>(baseCtx.usedExerciseIds);
  const cumulativeThisWeekIds = new Set<string>(baseCtx.thisWeekExerciseIds);
  const cumulativeUsedFinishers = new Set<string>(baseCtx.usedFinishers);
  let prevGeneratedDayMuscles: string[] = [];
  let prevGeneratedDaySubKeys = new Set<string>();
  let prevGeneratedDaySubKeys31 = new Set<string>();
  let prevGeneratedDayFamilies = new Set<string>();
  let prevGeneratedDayHadSpinalHinge = false;

  const days: GeneratedWeeklyPlanDay[] = [];
  weeklyDays.forEach((slot, idx) => {
    const slotRefDate = getSlotDate(slot.dayIdx, targetWeek === 'next');
    const includeSlotPrecheck = idx === 0 && slotRefDate.getTime() - nowMs <= 36 * 60 * 60 * 1000;
    const slotCtx = getRecentAndScheduledMuscleContext({
      history,
      virtualLogs: priorDraftVirtualLogs,
      referenceTimeMs: slotRefDate.getTime(),
      includePrecheck: includeSlotPrecheck,
      precheckFatigue: input.precheckFatigue,
      catalog: db,
    });
    cumulativeUsedIds.forEach((id) => slotCtx.usedExerciseIds.add(id));
    cumulativeThisWeekIds.forEach((id) => slotCtx.thisWeekExerciseIds.add(id));
    cumulativeUsedFinishers.forEach((fid) => slotCtx.usedFinishers.add(fid));

    const dayContext: MuscleRecoveryContext = {
      ...slotCtx,
      hasTimeTravelContext: true,
      dayOrderIndex: idx,
      isConsecutiveWithPrevDay: slot.isConsecutive,
      prevGeneratedDayMuscles: [...prevGeneratedDayMuscles],
      prevGeneratedDaySubKeys: new Set(prevGeneratedDaySubKeys),
      prevGeneratedDaySubKeys31: new Set(prevGeneratedDaySubKeys31),
      prevGeneratedDayFamilies: new Set(prevGeneratedDayFamilies),
      prevGeneratedDayHadSpinalHinge,
    };

    const dayDoctrine: AiDoctrineKey =
      chosenTplKey === 'flow_complex_3day' || slot.split === 'flow_complex'
        ? 'func_pure'
        : input.doctrine ?? 'bb_hybrid';
    const dayStyle = chosenTplKey === 'flow_complex_3day' ? 'complex' : input.style ?? 'superset';

    const workout = generateWorkout({
      doctrine: dayDoctrine,
      customWish: input.customWish,
      splits: [slot.split],
      equipments,
      excludedIds: input.excludedIds,
      style: dayStyle,
      goal: input.goal,
      duration: input.duration ?? '45',
      history,
      weeklyContext: dayContext,
      catalog: db,
      nowMs: slotRefDate.getTime(),
      random: rand,
    });
    workout.id = `ai_wk_${slot.dayIdx}_${nowMs + idx}`;
    workout.title = slot.label;

    const dayMuscles = new Set<string>();
    const daySubKeys = new Set<string>();
    const daySubKeys31 = new Set<string>();
    const dayFamilies = new Set<string>();
    let dayHasSpinal = false;

    for (const ex of workout.exercises) {
      if (ex.id) {
        cumulativeUsedIds.add(ex.id);
        cumulativeThisWeekIds.add(ex.id);
      }
      const anat = getExerciseAnatomy(ex, db);
      const pName = anat.primary ? anat.primary.split('(')[0]!.trim() : ex.muscle || '';
      if (pName) dayMuscles.add(pName);
      const fam = getExerciseMovementFamily(ex);
      if (fam) dayFamilies.add(fam);
      if (Array.isArray(anat.primarySubKeys) && anat.primarySubKeys.length > 0) {
        anat.primarySubKeys.forEach((pk) => daySubKeys31.add(pk));
      } else {
        getExercisePrimaryMuscleKeys(ex, db).forEach((pk) => daySubKeys31.add(pk));
      }
      getExercisePrimaryMuscleKeys(ex, db).forEach((sk) => daySubKeys.add(sk));
      if (isSpinalAxialLoadedExercise(ex, db)) dayHasSpinal = true;
    }
    if (workout.finisher?.exId) cumulativeUsedFinishers.add(workout.finisher.exId);

    prevGeneratedDayMuscles = Array.from(dayMuscles);
    prevGeneratedDaySubKeys = daySubKeys;
    prevGeneratedDaySubKeys31 = daySubKeys31;
    prevGeneratedDayFamilies = dayFamilies;
    prevGeneratedDayHadSpinalHinge = dayHasSpinal;

    const defaultSets = Number(workout.scheme.sets) || 3;
    priorDraftVirtualLogs.push({
      id: workout.id,
      date: toLocalYmdString(slotRefDate),
      timestamp: slotRefDate.getTime(),
      title: workout.title,
      program: workout.title,
      isVirtualPlanned: true,
      rpe: '8',
      exercises: workout.exercises.map((ex) => ({
        id: ex.id,
        name: ex.name,
        muscle: ex.muscle,
        category: ex.category,
        completedSetsCount: Number(ex.sets ?? ex.targetSets) || defaultSets,
      })),
    } as WorkoutLogRecord & { isVirtualPlanned?: boolean });

    days.push({
      dayIdx: slot.dayIdx,
      dayName: DAY_NAMES_TR[slot.dayIdx] || '',
      label: slot.label,
      split: slot.split,
      isConsecutive: slot.isConsecutive,
      workout,
    });
  });

  return {
    templateKey: chosenTplKey,
    templateName: tpl.name,
    targetWeek,
    days,
  };
}
