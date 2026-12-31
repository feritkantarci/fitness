'use client';

import { useRouter } from 'next/navigation';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ExerciseMediaFrame } from '@/components/ExerciseMediaFrame';
import { InfoModal } from '@/components/shell/InfoModal';
import { excludedExercisesRepository } from '@/data/catalog/excluded-exercises-repository';
import { masterCatalogRepository } from '@/data/catalog/master-catalog-repository';
import { getFirebaseServices } from '@/data/firebase/client';
import {
  scheduleRepository,
  type DateScheduleMap,
  type ScheduleSlot,
  type WeeklyScheduleMap,
} from '@/data/generator/schedule-repository';
import { historyRepository } from '@/data/history/history-repository';
import {
  assignAcademicBlockStructure,
  DURATION_EXCLUDED_CARDIO_IDS,
  estimateWorkoutMainDurationSec,
  getExerciseAnatomy,
  getExerciseMovementFamily,
  isExerciseEquipmentAvailable,
  isExerciseFunctionalCategory,
  normalizeLegacyWorkoutStyle,
  resolveExerciseDisplayTarget,
  type BiomechExerciseLike,
  type WorkoutStyle,
} from '@/domain/biomechanics/biomechanics-engine';
import {
  ALL_EQUIPMENT_KEYS,
  applyExerciseOverrides,
  EQUIPMENT_DISPLAY_NAMES,
  formatExerciseEquipmentText,
  formatMainMusclesText,
  getBaseExercises,
  type CatalogExercise,
  type EquipmentKey,
} from '@/domain/catalog/catalog';
import { normSearchText } from '@/domain/catalog/unit-classifier';
import {
  AI_DOCTRINES,
  AI_WEEKLY_TEMPLATES,
  buildValidatedAiWorkoutFromSelection,
  generateWeeklyPlan,
  generateWorkout,
  getLatestCompletedStrengthSessionContext,
  getRecentAndScheduledMuscleContext,
  parseUserWishConstraints,
  toLocalYmdString,
  type AiDoctrineKey,
  type AiRawSelectionResult,
  type GeneratedWeeklyPlan,
  type GeneratedWorkout,
  type GenerateWeeklyPlanInput,
  type LatestCompletedSessionContext,
  type ParsedWishConstraints,
  type WeeklyTemplateKey,
  type WorkoutGoal,
} from '@/domain/generator/generator-engine';
import type { WorkoutLogRecord } from '@/domain/history/history-engine';
import { useOptionalAuth } from '@/features/auth/AuthContext';
import {
  ExercisePickerModal,
  formatCleanPickerExerciseName,
} from './ExercisePickerModal';

type GeneratorUiMode = 'classic' | 'ai';
type ClassicScope = 'single' | 'weekly';

interface TargetMuscleOption {
  key: string;
  label: string;
}

const T82_TARGET_MUSCLES: readonly TargetMuscleOption[] = [
  { key: 'iso_chest', label: 'Göğüs' },
  { key: 'iso_back', label: 'Sırt' },
  { key: 'iso_shoulders', label: 'Omuz' },
  { key: 'iso_arms', label: 'Kol' },
  { key: 'iso_legs', label: 'Bacak' },
  { key: 'iso_core', label: 'Karın' },
];

const DURATION_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: '20', label: '20 dk' },
  { value: '30', label: '30 dk' },
  { value: '45', label: '45 dk' },
  { value: '60', label: '60 dk' },
  { value: 'unlimited', label: 'Süresiz' },
];

const DEFAULT_EQUIPMENTS: readonly EquipmentKey[] = [
  'dumbbell',
  'bench',
  'kettlebell',
  'bodyweight',
];

const STYLE_OPTIONS: ReadonlyArray<{ value: WorkoutStyle; label: string }> = [
  { value: 'superset', label: 'Orta Süperset' },
  { value: 'superset_light', label: 'Az Süperset' },
  { value: 'superset_intense', label: 'Yoğun Süperset' },
  { value: 'straight', label: 'Klasik Düz Set' },
  { value: 'complex', label: 'Birleşik Akış' },
  { value: 'paced_strength', label: 'Süreli Tur: Güç' },
  { value: 'paced_hypertrophy', label: 'Süreli Tur: Kas' },
  { value: 'paced_conditioning', label: 'Süreli Tur: Kondisyon' },
];

const GOAL_OPTIONS: ReadonlyArray<{ value: WorkoutGoal; label: string }> = [
  { value: 'hypertrophy', label: 'Kas Gelişimi' },
  { value: 'strength', label: 'Kuvvet' },
  { value: 'endurance', label: 'Kondisyon' },
];

const DOCTRINE_OPTIONS: ReadonlyArray<{ value: AiDoctrineKey; label: string }> = (
  Object.keys(AI_DOCTRINES) as AiDoctrineKey[]
).map((key) => ({ value: key, label: AI_DOCTRINES[key].name }));

type PrecheckFatigueOption = 'none' | 'legs' | 'upper' | 'back';

const PRECHECK_FATIGUE_OPTIONS: ReadonlyArray<{ value: PrecheckFatigueOption; label: string }> = [
  { value: 'none', label: 'Dinlenmiş' },
  { value: 'legs', label: 'Bacak Yorgun' },
  { value: 'upper', label: 'Üst Yorgun' },
  { value: 'back', label: 'Sırt Yorgun' },
];

const WEEKLY_TEMPLATE_OPTIONS: ReadonlyArray<{ key: WeeklyTemplateKey; label: string }> = [
  { key: 'upper_lower_full', label: AI_WEEKLY_TEMPLATES.upper_lower_full.name },
  { key: 'fullbody_3day', label: AI_WEEKLY_TEMPLATES.fullbody_3day.name },
  { key: 'upper_lower_4day', label: AI_WEEKLY_TEMPLATES.upper_lower_4day.name },
  { key: 'flow_complex_3day', label: AI_WEEKLY_TEMPLATES.flow_complex_3day.name },
];

const WEEK_DAY_ORDER: ReadonlyArray<{ dayIdx: number; dayName: string }> = [
  { dayIdx: 1, dayName: 'Pazartesi' },
  { dayIdx: 2, dayName: 'Salı' },
  { dayIdx: 3, dayName: 'Çarşamba' },
  { dayIdx: 4, dayName: 'Perşembe' },
  { dayIdx: 5, dayName: 'Cuma' },
  { dayIdx: 6, dayName: 'Cumartesi' },
  { dayIdx: 0, dayName: 'Pazar' },
];

const AI_QUICK_SCENARIOS: readonly string[] = [
  'Eksik kaslarım',
  'Bel dostu 30 dk',
  'Evde dambıl',
];

const PICTOGRAPHIC_GLOBAL_RE = /\p{Extended_Pictographic}/gu;
const GUEST_UID = 'guest';

function stripEmojis(str: unknown): string {
  return String(str ?? '')
    .replace(PICTOGRAPHIC_GLOBAL_RE, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function generateWeeklyWorkoutPlan(
  input: GenerateWeeklyPlanInput = {}
): GeneratedWeeklyPlan {
  return generateWeeklyPlan(input);
}

interface AiMessageItem {
  id: string;
  role: 'user' | 'coach';
  kind?: 'question' | 'generated' | 'decline' | 'error';
  text: string;
  quickOptions?: string[];
}

type ParsedAiTurn =
  | { action: 'decline'; message: string }
  | { action: 'ask'; question: string; quickOptions: string[] }
  | ({ action: 'generate' } & AiRawSelectionResult);

function parseAiCoachTurnResponse(
  rawText: string,
  opts: { forceGenerate?: boolean; questionCount?: number; maxQuestions?: number } = {}
): ParsedAiTurn | null {
  if (!rawText || typeof rawText !== 'string') return null;
  let parsed: Record<string, unknown> | null = null;
  try {
    const fenced = rawText.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
    if (fenced?.[1]) {
      parsed = JSON.parse(fenced[1]) as Record<string, unknown>;
    } else {
      const rawObj = rawText.match(/\{[\s\S]*\}/);
      if (rawObj?.[0]) {
        parsed = JSON.parse(rawObj[0]) as Record<string, unknown>;
      }
    }
  } catch {
    return null;
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;

  const action = String(parsed.action || '').trim().toLowerCase();
  if (action === 'decline') {
    return {
      action: 'decline',
      message:
        stripEmojis(parsed.message) ||
        'Ben sadece program hareketleri konusunda destek verebiliyorum.',
    };
  }

  const questionCount = Number(opts.questionCount || 0);
  const maxQuestions = Number(opts.maxQuestions || 5);
  const cleanQ = stripEmojis(parsed.question);
  if (action === 'ask' && !opts.forceGenerate && questionCount < maxQuestions && cleanQ) {
    const rawOpts = Array.isArray(parsed.quickOptions)
      ? parsed.quickOptions
      : Array.isArray(parsed.options)
        ? parsed.options
        : [];
    const quickOptions = rawOpts
      .map((o) => stripEmojis(o).slice(0, 44))
      .filter(Boolean)
      .slice(0, 4);
    return {
      action: 'ask',
      question: cleanQ.slice(0, 240),
      quickOptions,
    };
  }

  return {
    action: 'generate',
    title: stripEmojis(parsed.title).slice(0, 60),
    coachNote: stripEmojis(parsed.coachNote || parsed.summary).slice(0, 260),
    exercises: Array.isArray(parsed.exercises)
      ? (parsed.exercises as AiRawSelectionResult['exercises'])
      : [],
    exerciseIds: Array.isArray(parsed.exerciseIds)
      ? (parsed.exerciseIds as string[])
      : [],
  };
}

function buildCompactCatalogLines(
  catalog: readonly CatalogExercise[],
  equipments: readonly string[],
  excludedSet: ReadonlySet<string>,
  opts: {
    wishParsed?: ParsedWishConstraints | null;
    bannedExerciseIds?: ReadonlySet<string> | null;
    blockedSubKeys31?: ReadonlySet<string> | null;
    cooldown3dIds?: ReadonlySet<string> | null;
    functionalOnly?: boolean;
  } = {}
): string {
  const wishParsed = opts.wishParsed ?? null;
  const bannedIds = opts.bannedExerciseIds ?? null;
  const blockedSub31 = opts.blockedSubKeys31 ?? null;
  const cooldown3d = opts.cooldown3dIds ?? null;
  const functionalOnly = Boolean(opts.functionalOnly);
  const allowCardio = Boolean(wishParsed?.wantsExplicitCardio);
  const excludedKeywords = (wishParsed?.excludedKeywords ?? [])
    .map((kw) => normSearchText(kw))
    .filter((kw) => kw.length >= 2);
  const wishExcludedIds = wishParsed?.excludedIds ?? null;

  const baseCandidates: CatalogExercise[] = [];
  for (const ex of catalog) {
    if (!ex?.id) continue;
    if (excludedSet.has(ex.id)) continue;
    if (bannedIds?.has(ex.id)) continue;
    if (wishExcludedIds?.has(ex.id)) continue;
    if (functionalOnly && !isExerciseFunctionalCategory(ex, catalog)) continue;
    if (!allowCardio && DURATION_EXCLUDED_CARDIO_IDS.has(ex.id)) continue;
    if (!isExerciseEquipmentAvailable(ex, equipments)) continue;
    if (excludedKeywords.length > 0) {
      const nameNorm = normSearchText(ex.name || '');
      const idNorm = normSearchText(ex.id || '');
      const famNorm = normSearchText(getExerciseMovementFamily(ex));
      if (
        excludedKeywords.some(
          (kw) => nameNorm.includes(kw) || idNorm.includes(kw) || famNorm.includes(kw)
        )
      ) {
        continue;
      }
    }
    baseCandidates.push(ex);
  }

  let filtered = baseCandidates;
  if (blockedSub31 && blockedSub31.size > 0) {
    const freshBySub31 = baseCandidates.filter((ex) => {
      const anat = getExerciseAnatomy(ex, catalog);
      const pKeys = Array.isArray(anat.primarySubKeys) ? anat.primarySubKeys : [];
      return !pKeys.some((pk) => blockedSub31.has(pk));
    });
    if (freshBySub31.length >= 6) {
      filtered = freshBySub31;
    }
  }

  // Push 72h cooldown exercises to the end so fresh exercises are prioritized first.
  const ordered = cooldown3d && cooldown3d.size > 0
    ? [
        ...filtered.filter((ex) => !cooldown3d.has(ex.id)),
        ...filtered.filter((ex) => cooldown3d.has(ex.id)),
      ]
    : filtered;

  const lines: string[] = [];
  for (const ex of ordered) {
    const kind = isExerciseFunctionalCategory(ex, catalog)
      ? 'fonksiyonel'
      : ex.mechanic === 'isolation'
        ? 'izole'
        : 'bileşik';
    lines.push(`${ex.id}|${ex.name}|${ex.muscle || ex.category}|${kind}|${ex.equipment || 'bodyweight'}`);
    if (lines.length >= 180) break;
  }
  return lines.join('\n');
}

function buildAiCoachPrompt(params: {
  messages: readonly AiMessageItem[];
  splits: readonly string[];
  style: WorkoutStyle;
  duration: string;
  equipments: readonly string[];
  fatiguedMuscles48h: readonly string[];
  lastCompleted: LatestCompletedSessionContext | null;
  catalogLines: string;
  forceGenerate: boolean;
  questionCount: number;
  maxQuestions: number;
}): string {
  const durLabel = params.duration === 'unlimited' ? 'Sınırsız (~50-65 dk ideal)' : `${params.duration} dakika`;
  const eqLabels = params.equipments.map((k) => EQUIPMENT_DISPLAY_NAMES[k] || k).join(', ');
  const fatiguedLabel =
    params.fatiguedMuscles48h.length > 0 ? params.fatiguedMuscles48h.join(', ') : 'Yok';
  const transcript = params.messages
    .map((m) => `${m.role === 'user' ? 'Kullanıcı' : 'Koç'}: ${m.text}`)
    .join('\n');

  const prevSessionBlock = params.lastCompleted
    ? `\nÖNCEKİ TAMAMLANAN ANTRENMAN (${params.lastCompleted.title}, ${params.lastCompleted.hoursAgo} saat önce):
- Çalışan Kaslar: ${params.lastCompleted.workedMuscleLabels.join(', ') || 'Yok'}
- ÇALIŞMAYAN / EKSİK KALAN KASLAR: ${params.lastCompleted.unworkedMuscleLabels.join(', ') || 'Yok'}
- YASAKLI HAREKETLER (Kesinlikle tekrar seçme): ${params.lastCompleted.exerciseNames.slice(0, 12).join(', ')}\n`
    : '';

  const rule =
    params.forceGenerate || params.questionCount >= params.maxQuestions
      ? 'KESİNLİKLE soru sorma; "action":"generate" döndür.'
      : 'İstek netse doğrudan "action":"generate" döndür; kritik belirsizlik varsa tek kısa Türkçe soru ("action":"ask") sor.';

  return `${rule}
HEDEF BÖLGE: ${params.splits.join(', ')}
SET DÜZENİ: ${params.style}
HEDEF SÜRE: ${durLabel}
EKİPMAN: ${eqLabels}
SON 48 SAATTE YORGUN KASLAR: ${fatiguedLabel}${prevSessionBlock}
KONUŞMA:
${transcript}

KATALOG (id|ad|kas|tür|ekipman):
${params.catalogLines}

KURALLAR:
1. YALNIZCA yukarıdaki katalogda yer alan gerçek "id" değerlerini seç.
2. Kullanıcı aksini veya tekrarı açıkça istemediği sürece bugün/dün çalışan kasları ve önceki tamamlanan antrenmandaki hareketleri KESİNLİKLE seçme; ana gövdeyi dinlenmiş kaslardan kur.
3. Kullanıcının belirttiği sayı, oran, kas odağı, ekipman, sakatlık veya hareket türü kısıtlarına birebir uy; açıkça istenen bölgeye en az 2 hareket ayır.
4. Sadece JSON döndür: {"action":"generate","title":"Kısa Başlık","coachNote":"Kısa not","exercises":[{"id":"katalog_id","targetSets":3,"targetReps":"10-12","restSec":60}]}`;
}

async function defaultGetAiIdToken(): Promise<string | null> {
  try {
    const services = getFirebaseServices();
    const currentUser = services?.auth.currentUser;
    if (!currentUser) return null;
    return await currentUser.getIdToken();
  } catch {
    return null;
  }
}

function buildScheduleSlotFromWorkout(workout: GeneratedWorkout): ScheduleSlot {
  return {
    type: 'custom_generated',
    title: workout.title,
    rest: false,
    desc: `${workout.exercises.length} hareket • ${workout.estimatedDurationMin || workout.duration} dk`,
    updatedAt: Date.now(),
    customWorkout: {
      id: workout.id,
      title: workout.title,
      duration: workout.estimatedDurationMin || workout.duration,
      style: workout.style,
      exercises: workout.exercises.map((ex) => ({
        id: ex.id,
        name: ex.name,
        targetSets: ex.targetSets ?? ex.sets ?? 3,
        sets: ex.sets ?? ex.targetSets ?? 3,
        targetReps: ex.targetReps ?? ex.reps ?? '10',
        reps: ex.reps ?? ex.targetReps ?? '10',
      })),
    },
  };
}

export interface GeneratorViewProps {
  catalogRepo?: Pick<typeof masterCatalogRepository, 'loadHydratedCatalog'>;
  excludedRepo?: Pick<
    typeof excludedExercisesRepository,
    'readExcludedIds' | 'hydrateExcludedIdsFromCloud'
  >;
  historyRepo?: Pick<typeof historyRepository, 'listWorkoutLogs'>;
  scheduleRepo?: Pick<
    typeof scheduleRepository,
    | 'readLocalScheduleState'
    | 'loadScheduleState'
    | 'saveWeeklySchedule'
    | 'saveNextWeeklySchedule'
    | 'saveDateScheduleEntry'
    | 'saveLastGeneratedWorkoutLocal'
    | 'fetchAiStatus'
    | 'requestAiGenerate'
  >;
  getAiIdToken?: () => Promise<string | null>;
  nowMs?: number;
  random?: () => number;
}

export function GeneratorView({
  catalogRepo = masterCatalogRepository,
  excludedRepo = excludedExercisesRepository,
  historyRepo = historyRepository,
  scheduleRepo = scheduleRepository,
  getAiIdToken = defaultGetAiIdToken,
  nowMs,
  random,
}: GeneratorViewProps): React.ReactElement {
  const router = useRouter();
  const auth = useOptionalAuth();
  const isAuthLoading = auth?.status === 'loading';
  const isAuthenticated = auth?.status === 'authenticated' && Boolean(auth.user);
  const appUid = isAuthenticated ? (auth?.user?.appUid ?? '') : '';
  const effectiveUid = appUid || GUEST_UID;
  const isShadowMode = auth?.isShadowMode ?? true;
  const canWriteCloud = isAuthenticated && !isShadowMode;
  const userGeminiKey = (auth?.deviceKeys?.geminiApiKey || '').trim();

  // Mode & parameters (with pre-selected defaults)
  const [uiMode, setUiMode] = useState<GeneratorUiMode>('classic');
  const [classicScope, setClassicScope] = useState<ClassicScope>('single');
  const [selectedSplits, setSelectedSplits] = useState<string[]>(['full_body']);
  const [selectedDuration, setSelectedDuration] = useState<string>('45');
  const [selectedEquipments, setSelectedEquipments] = useState<EquipmentKey[]>([
    ...DEFAULT_EQUIPMENTS,
  ]);
  const [selectedStyle, setSelectedStyle] = useState<WorkoutStyle>('superset');
  const [selectedGoal, setSelectedGoal] = useState<WorkoutGoal>('hypertrophy');
  const [selectedDoctrine, setSelectedDoctrine] = useState<AiDoctrineKey>('bb_hybrid');
  const [functionalOnly, setFunctionalOnly] = useState(false);
  const [precheckFatigue, setPrecheckFatigue] = useState<PrecheckFatigueOption>('none');
  const [weeklyTemplateKey, setWeeklyTemplateKey] =
    useState<WeeklyTemplateKey>('upper_lower_full');

  // Hydrated repositories state
  const [catalog, setCatalog] = useState<CatalogExercise[]>(() =>
    applyExerciseOverrides(getBaseExercises(), null)
  );
  const [excludedIds, setExcludedIds] = useState<string[]>([]);
  const [historyLogs, setHistoryLogs] = useState<WorkoutLogRecord[]>([]);
  const [weeklySchedule, setWeeklySchedule] = useState<WeeklyScheduleMap>({});
  const [dateSchedule, setDateSchedule] = useState<DateScheduleMap>({});

  // Output & inline drawer / modal state
  const [generatedWorkout, setGeneratedWorkout] = useState<GeneratedWorkout | null>(null);
  const [weeklyPlan, setWeeklyPlan] = useState<GeneratedWeeklyPlan | null>(null);
  const [expandedExerciseIndex, setExpandedExerciseIndex] = useState<number | null>(null);
  const [swappedOutIds, setSwappedOutIds] = useState<string[]>([]);
  const [recentGeneratedIds, setRecentGeneratedIds] = useState<string[]>([]);
  const [pickerState, setPickerState] = useState<{
    open: boolean;
    mode: 'replace' | 'add';
    targetIndex: number | null;
  }>({ open: false, mode: 'replace', targetIndex: null });

  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const [savingSchedule, setSavingSchedule] = useState(false);

  // AI Coach state
  const [bridgeConfigured, setBridgeConfigured] = useState<boolean | null>(null);
  const [aiPromptInput, setAiPromptInput] = useState('');
  const [aiMessages, setAiMessages] = useState<AiMessageItem[]>([]);
  const [aiStatus, setAiStatus] = useState<'idle' | 'asking' | 'generated' | 'error'>('idle');
  const [aiQuestionCount, setAiQuestionCount] = useState(0);
  const [aiBusy, setAiBusy] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  const excludedSet = useMemo(() => new Set(excludedIds), [excludedIds]);
  const hasAiConnection = Boolean(userGeminiKey || bridgeConfigured === true);

  // Hydrate catalog when authenticated (keeps signed-out shell free of idle Firestore channels)
  useEffect(() => {
    if (isAuthLoading || !isAuthenticated) {
      return;
    }
    let active = true;
    void catalogRepo
      .loadHydratedCatalog()
      .then((res) => {
        if (active && Array.isArray(res.exercises) && res.exercises.length > 0) {
          setCatalog(res.exercises);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [catalogRepo, isAuthLoading, isAuthenticated]);

  // Hydrate user exclusions, history & schedule state (isolated per appUid)
  useEffect(() => {
    let active = true;
    setStatusNotice(null);
    setErrorNotice(null);
    setAiMessages([]);
    setAiStatus('idle');
    setAiQuestionCount(0);
    setRecentGeneratedIds([]);

    const localExcl = excludedRepo.readExcludedIds(effectiveUid);
    setExcludedIds(localExcl);

    const localSched = scheduleRepo.readLocalScheduleState(effectiveUid);
    setWeeklySchedule(localSched.weeklySchedule);
    setDateSchedule(localSched.dateSchedule);

    if (!appUid) {
      setHistoryLogs([]);
      return () => {
        active = false;
      };
    }

    void excludedRepo
      .hydrateExcludedIdsFromCloud(appUid)
      .then((ids) => {
        if (active) setExcludedIds(ids);
      })
      .catch(() => {});

    void historyRepo
      .listWorkoutLogs(appUid)
      .then((logs) => {
        if (active) setHistoryLogs(logs);
      })
      .catch(() => {
        if (active) setHistoryLogs([]);
      });

    void scheduleRepo
      .loadScheduleState(appUid)
      .then((snap) => {
        if (!active) return;
        setWeeklySchedule(snap.weeklySchedule);
        setDateSchedule(snap.dateSchedule);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [appUid, effectiveUid, excludedRepo, historyRepo, scheduleRepo]);

  // Check AI bridge availability when entering AI mode without a personal BYOK key
  useEffect(() => {
    if (userGeminiKey) {
      setBridgeConfigured(true);
      return;
    }
    if (uiMode !== 'ai') {
      return;
    }
    let active = true;
    void scheduleRepo
      .fetchAiStatus()
      .then((res) => {
        if (active) {
          setBridgeConfigured(Boolean(res.ok && res.configured));
        }
      })
      .catch(() => {
        if (active) setBridgeConfigured(false);
      });
    return () => {
      active = false;
    };
  }, [scheduleRepo, uiMode, userGeminiKey]);

  // Cleanup pending AI request on unmount
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const handleSelectFullBody = (): void => {
    setSelectedSplits(['full_body']);
  };

  const handleToggleMuscleSplit = (splitKey: string): void => {
    setSelectedSplits((prev) => {
      const onlyIso = prev.filter((s) => s !== 'full_body');
      const next = onlyIso.includes(splitKey)
        ? onlyIso.filter((s) => s !== splitKey)
        : [...onlyIso, splitKey];
      return next.length > 0 ? next : ['full_body'];
    });
  };

  const handleToggleEquipment = (eqKey: EquipmentKey): void => {
    setSelectedEquipments((prev) => {
      if (prev.includes(eqKey)) {
        if (prev.length === 1) return prev;
        return prev.filter((k) => k !== eqKey);
      }
      return [...prev, eqKey];
    });
  };

  const handleGenerateWorkout = useCallback((): void => {
    setStatusNotice(null);
    setErrorNotice(null);
    setWeeklyPlan(null);
    setSwappedOutIds([]);
    setExpandedExerciseIndex(null);

    const workout = generateWorkout({
      splits: selectedSplits,
      equipments: selectedEquipments,
      style: selectedStyle,
      goal: selectedGoal,
      doctrine: selectedDoctrine,
      functionalOnly,
      precheckFatigue,
      duration: selectedDuration,
      excludedIds: excludedSet,
      recentGeneratedIds,
      history: historyLogs,
      weeklySchedule,
      dateSchedule,
      catalog,
      nowMs,
      random,
    });

    const newlyGeneratedIds = workout.exercises
      .map((ex) => ex.id)
      .filter((id): id is string => Boolean(id));
    if (newlyGeneratedIds.length > 0) {
      setRecentGeneratedIds((prev) =>
        Array.from(new Set([...newlyGeneratedIds, ...prev])).slice(0, 24)
      );
    }

    setGeneratedWorkout(workout);
    scheduleRepo.saveLastGeneratedWorkoutLocal(
      effectiveUid,
      workout as unknown as Record<string, unknown>
    );
  }, [
    catalog,
    dateSchedule,
    effectiveUid,
    excludedSet,
    functionalOnly,
    historyLogs,
    nowMs,
    precheckFatigue,
    random,
    recentGeneratedIds,
    scheduleRepo,
    selectedDoctrine,
    selectedDuration,
    selectedEquipments,
    selectedGoal,
    selectedSplits,
    selectedStyle,
    weeklySchedule,
  ]);

  const handleGenerateWeeklyPlan = useCallback((): void => {
    setStatusNotice(null);
    setErrorNotice(null);
    setGeneratedWorkout(null);
    setExpandedExerciseIndex(null);

    const plan = generateWeeklyWorkoutPlan({
      templateKey: weeklyTemplateKey,
      doctrine: selectedDoctrine,
      precheckFatigue,
      equipments: selectedEquipments,
      excludedIds: excludedSet,
      style: selectedStyle,
      goal: selectedGoal,
      duration: selectedDuration,
      history: historyLogs,
      catalog,
      nowMs,
      random,
    });

    setWeeklyPlan(plan);
  }, [
    catalog,
    excludedSet,
    historyLogs,
    nowMs,
    precheckFatigue,
    random,
    selectedDoctrine,
    selectedDuration,
    selectedEquipments,
    selectedGoal,
    selectedStyle,
    weeklyTemplateKey,
  ]);

  const handleOpenReplacePicker = (index: number): void => {
    setPickerState({ open: true, mode: 'replace', targetIndex: index });
  };

  const handleOpenAddPicker = (): void => {
    setPickerState({ open: true, mode: 'add', targetIndex: null });
  };

  const handleSelectFromPicker = useCallback(
    (pickedExercise: CatalogExercise): void => {
      if (!generatedWorkout) return;
      const style = normalizeLegacyWorkoutStyle(generatedWorkout.style);

      if (pickerState.mode === 'replace' && pickerState.targetIndex !== null) {
        const idx = pickerState.targetIndex;
        const currentEx = generatedWorkout.exercises[idx];
        if (!currentEx) return;

        const stamped = assignAcademicBlockStructure(
          [
            {
              ...pickedExercise,
              targetSets: currentEx.targetSets || currentEx.sets || generatedWorkout.scheme.sets,
              targetReps:
                currentEx.targetReps || currentEx.reps || generatedWorkout.scheme.reps,
            },
          ],
          style,
          generatedWorkout.scheme,
          { preserveOrder: true },
          catalog
        )[0]!;

        const replacement: BiomechExerciseLike = {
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

        const nextExercises = [...generatedWorkout.exercises];
        nextExercises[idx] = replacement;
        const est = estimateWorkoutMainDurationSec(
          nextExercises,
          style,
          generatedWorkout.scheme,
          {},
          catalog
        );

        const nextWorkout: GeneratedWorkout = {
          ...generatedWorkout,
          exercises: nextExercises,
          estimatedDurationMin: est.totalMinutes,
          estimatedDurationSec: est.totalSec,
          estimatedTotalSets: est.totalSets,
        };

        // Keep expandedExerciseIndex intact (zero scroll-jump & preserve drawer state)
        setSwappedOutIds((prev) =>
          currentEx.id ? Array.from(new Set([...prev, currentEx.id])) : prev
        );
        setGeneratedWorkout(nextWorkout);
        scheduleRepo.saveLastGeneratedWorkoutLocal(
          effectiveUid,
          nextWorkout as unknown as Record<string, unknown>
        );
        setPickerState({ open: false, mode: 'replace', targetIndex: null });
        return;
      }

      // Add mode
      const stamped = assignAcademicBlockStructure(
        [
          {
            ...pickedExercise,
            targetSets: generatedWorkout.scheme.sets || 3,
            targetReps: generatedWorkout.scheme.reps || '10-12',
          },
        ],
        style,
        generatedWorkout.scheme,
        { preserveOrder: true },
        catalog
      )[0]!;
      const nextExercises = [...generatedWorkout.exercises, stamped];
      const est = estimateWorkoutMainDurationSec(
        nextExercises,
        style,
        generatedWorkout.scheme,
        {},
        catalog
      );
      const nextWorkout: GeneratedWorkout = {
        ...generatedWorkout,
        exercises: nextExercises,
        estimatedDurationMin: est.totalMinutes,
        estimatedDurationSec: est.totalSec,
        estimatedTotalSets: est.totalSets,
      };
      setGeneratedWorkout(nextWorkout);
      scheduleRepo.saveLastGeneratedWorkoutLocal(
        effectiveUid,
        nextWorkout as unknown as Record<string, unknown>
      );
      setPickerState({ open: false, mode: 'replace', targetIndex: null });
    },
    [catalog, effectiveUid, generatedWorkout, pickerState.mode, pickerState.targetIndex, scheduleRepo]
  );

  const handleAssignDailyToCalendar = async (): Promise<void> => {
    if (!generatedWorkout || !canWriteCloud || !appUid) return;
    setSavingSchedule(true);
    setStatusNotice(null);
    setErrorNotice(null);
    try {
      const todayYmd = toLocalYmdString(nowMs ?? Date.now());
      const slot = buildScheduleSlotFromWorkout(generatedWorkout);
      const nextDateMap = await scheduleRepo.saveDateScheduleEntry(appUid, todayYmd, slot);
      setDateSchedule(nextDateMap);
      setStatusNotice('Antrenman bugünün takvimine atandı.');
    } catch (err) {
      setErrorNotice(
        err instanceof Error ? err.message : 'Takvime atama sırasında hata oluştu.'
      );
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleAssignWeeklyToCalendar = async (): Promise<void> => {
    if (!weeklyPlan || !canWriteCloud || !appUid) return;
    setSavingSchedule(true);
    setStatusNotice(null);
    setErrorNotice(null);
    try {
      const map: WeeklyScheduleMap = {};
      for (const { dayIdx, dayName } of WEEK_DAY_ORDER) {
        const planned = weeklyPlan.days.find((d) => d.dayIdx === dayIdx);
        if (planned) {
          map[String(dayIdx)] = buildScheduleSlotFromWorkout(planned.workout);
        } else {
          map[String(dayIdx)] = {
            type: 'rest',
            title: `${dayName}: Dinlenme`,
            rest: true,
            desc: 'Aktif dinlenme',
            updatedAt: Date.now(),
          };
        }
      }
      if (weeklyPlan.targetWeek === 'next') {
        await scheduleRepo.saveNextWeeklySchedule(appUid, map);
      } else {
        const saved = await scheduleRepo.saveWeeklySchedule(appUid, map);
        setWeeklySchedule(saved);
      }
      setStatusNotice('Haftalık plan takvime kaydedildi.');
    } catch (err) {
      setErrorNotice(
        err instanceof Error ? err.message : 'Haftalık plan kaydedilemedi.'
      );
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleStartWorkout = (workoutToStart: GeneratedWorkout | null): void => {
    if (!workoutToStart) return;
    scheduleRepo.saveLastGeneratedWorkoutLocal(
      effectiveUid,
      workoutToStart as unknown as Record<string, unknown>
    );
    router.push('/workout');
  };

  const handleCancelAiRequest = (): void => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setAiBusy(false);
  };

  const handleSendAiMessage = async (
    overrideText?: string,
    opts: { forceGenerate?: boolean } = {}
  ): Promise<void> => {
    if (aiBusy) return;
    const raw = (overrideText !== undefined ? overrideText : aiPromptInput).trim();
    const forceGenerate = Boolean(opts.forceGenerate);
    if (!raw && !forceGenerate) return;

    const turnText = raw || 'Yeterli, mevcut bilgilerle programı oluştur.';
    const nextUserMsg: AiMessageItem = {
      id: `u_${Date.now()}_${aiMessages.length}`,
      role: 'user',
      text: turnText,
    };
    const nextMessages = [...aiMessages, nextUserMsg];
    setAiMessages(nextMessages);
    if (overrideText === undefined) {
      setAiPromptInput('');
    }
    setErrorNotice(null);
    setStatusNotice(null);

    const wishCheck = parseUserWishConstraints(turnText, catalog, null);
    if (wishCheck.isOffTopicQuery) {
      setAiStatus('idle');
      setAiMessages([
        ...nextMessages,
        {
          id: `c_${Date.now()}`,
          role: 'coach',
          kind: 'decline',
          text: 'Ben sadece program hareketleri konusunda destek verebiliyorum.',
        },
      ]);
      return;
    }

    if (!hasAiConnection) {
      setAiStatus('error');
      setAiMessages([
        ...nextMessages,
        {
          id: `c_${Date.now()}`,
          role: 'coach',
          kind: 'error',
          text: 'Yapay zekâ bağlantısı şu anda kapalı. Klasik Seçim ile devam edebilirsiniz.',
        },
      ]);
      return;
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;
    setAiBusy(true);

    try {
      const combinedWish = nextMessages
        .filter((m) => m.role === 'user')
        .map((m) => m.text)
        .join(' | ');
      const refNow = nowMs ?? Date.now();
      const wishParsed = parseUserWishConstraints(combinedWish, catalog, null);
      const activeWeeklyCtx = getRecentAndScheduledMuscleContext({
        history: historyLogs,
        referenceTimeMs: refNow,
        weeklySchedule,
        dateSchedule,
        catalog,
      });
      const lastCompleted = !wishParsed.wantsRepeatPrevWorkout
        ? getLatestCompletedStrengthSessionContext(historyLogs, refNow, catalog)
        : null;
      const blockedSubKeys31 =
        !wishParsed.wantsRepeatPrevWorkout &&
        activeWeeklyCtx.adjacentPrevDaySubKeys31 instanceof Set
          ? activeWeeklyCtx.adjacentPrevDaySubKeys31
          : new Set<string>();
      const catalogLines = buildCompactCatalogLines(
        catalog,
        selectedEquipments,
        excludedSet,
        {
          wishParsed,
          bannedExerciseIds: lastCompleted ? lastCompleted.exerciseIds : null,
          blockedSubKeys31,
          cooldown3dIds: activeWeeklyCtx.cooldown3dIds,
          functionalOnly,
        }
      );
      const prompt = buildAiCoachPrompt({
        messages: nextMessages,
        splits: selectedSplits,
        style: selectedStyle,
        duration: selectedDuration,
        equipments: selectedEquipments,
        fatiguedMuscles48h: activeWeeklyCtx.fatiguedMuscles48h,
        lastCompleted,
        catalogLines,
        forceGenerate,
        questionCount: aiQuestionCount,
        maxQuestions: 5,
      });

      const idToken = await getAiIdToken().catch(() => null);
      const res = await scheduleRepo.requestAiGenerate({
        prompt,
        systemInstruction:
          'Sen Çelik Kodu spor koçusun. Sadece katalogdaki gerçek id değerleriyle güvenli JSON antrenman üretirsin.',
        maxTokens: 2400,
        idToken,
        geminiApiKey: userGeminiKey || null,
        signal: controller.signal,
      });

      if (controller.signal.aborted) {
        return;
      }

      if (!res.ok) {
        setAiStatus('error');
        setAiMessages([
          ...nextMessages,
          {
            id: `c_${Date.now()}`,
            role: 'coach',
            kind: 'error',
            text:
              stripEmojis(res.error) ||
              'Yanıt alınamadı. Tekrar deneyebilir veya Klasik Seçim kullanabilirsiniz.',
          },
        ]);
        return;
      }

      const parsedTurn = parseAiCoachTurnResponse(res.text, {
        forceGenerate,
        questionCount: aiQuestionCount,
        maxQuestions: 5,
      });
      if (!parsedTurn) {
        setAiStatus('error');
        setAiMessages([
          ...nextMessages,
          {
            id: `c_${Date.now()}`,
            role: 'coach',
            kind: 'error',
            text: 'Koç yanıtı işlenemedi. Tekrar deneyin veya Klasik Seçime geçin.',
          },
        ]);
        return;
      }

      if (parsedTurn.action === 'decline') {
        setAiStatus('idle');
        setAiMessages([
          ...nextMessages,
          {
            id: `c_${Date.now()}`,
            role: 'coach',
            kind: 'decline',
            text: parsedTurn.message,
          },
        ]);
        return;
      }

      if (parsedTurn.action === 'ask') {
        setAiQuestionCount((c) => Math.min(5, c + 1));
        setAiStatus('asking');
        setAiMessages([
          ...nextMessages,
          {
            id: `c_${Date.now()}`,
            role: 'coach',
            kind: 'question',
            text: parsedTurn.question,
            quickOptions: parsedTurn.quickOptions,
          },
        ]);
        return;
      }

      const isUnlimited = selectedDuration === 'unlimited';
      const reqDur = isUnlimited ? 0 : Number.parseInt(selectedDuration, 10) || 45;

      const validated = buildValidatedAiWorkoutFromSelection(parsedTurn, {
        style: selectedStyle,
        goal: selectedGoal,
        requestedDurationMin: reqDur,
        isUnlimitedDuration: isUnlimited,
        splits: selectedSplits,
        equipments: selectedEquipments,
        excludedIds: excludedSet,
        functionalOnly,
        wishParsed,
        catalog,
        history: historyLogs,
        activeWeeklyCtx,
        userWish: combinedWish,
        nowMs: refNow,
      });

      if (!validated) {
        setAiStatus('error');
        setAiMessages([
          ...nextMessages,
          {
            id: `c_${Date.now()}`,
            role: 'coach',
            kind: 'error',
            text: 'Seçilen ekipmanlarla uygun program kurulamadı.',
          },
        ]);
        return;
      }

      setAiStatus('generated');
      setWeeklyPlan(null);
      setExpandedExerciseIndex(null);
      setGeneratedWorkout(validated);
      scheduleRepo.saveLastGeneratedWorkoutLocal(
        effectiveUid,
        validated as unknown as Record<string, unknown>
      );
      setAiMessages([
        ...nextMessages,
        {
          id: `c_${Date.now()}`,
          role: 'coach',
          kind: 'generated',
          text: validated.aiCoachNote || `${validated.title} hazırlandı.`,
        },
      ]);
    } catch (err) {
      if (controller.signal.aborted || (err instanceof Error && err.name === 'AbortError')) {
        return;
      }
      setAiStatus('error');
      setAiMessages([
        ...nextMessages,
        {
          id: `c_${Date.now()}`,
          role: 'coach',
          kind: 'error',
          text: 'Bağlantı sırasında sorun oluştu. Tekrar deneyebilirsiniz.',
        },
      ]);
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setAiBusy(false);
    }
  };

  const isFullBodySelected = selectedSplits.includes('full_body');
  const activeStyleLabel =
    STYLE_OPTIONS.find((opt) => opt.value === generatedWorkout?.style)?.label ?? 'Süperset';

  const pickerCurrentExercise =
    pickerState.mode === 'replace' &&
    pickerState.targetIndex !== null &&
    generatedWorkout
      ? generatedWorkout.exercises[pickerState.targetIndex] ?? null
      : null;

  const pickerOtherExercises = useMemo(() => {
    if (!generatedWorkout) return [];
    if (pickerState.mode === 'replace' && pickerState.targetIndex !== null) {
      return generatedWorkout.exercises.filter((_, i) => i !== pickerState.targetIndex);
    }
    return generatedWorkout.exercises;
  }, [generatedWorkout, pickerState.mode, pickerState.targetIndex]);

  const pickerExistingIds = useMemo(() => {
    if (!generatedWorkout) return [];
    return generatedWorkout.exercises.map((e) => e.id).filter(Boolean);
  }, [generatedWorkout]);

  const assignBlockedReason = !isAuthenticated
    ? 'Takvime kaydetmek için giriş yapmalısınız.'
    : isShadowMode
      ? 'Salt-Okunur Doğrulama Modu aktif: Takvime eklenemez.'
      : null;

  return (
    <div className="flex flex-col gap-3.5">
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            aria-hidden="true"
            className="inline-block h-[7px] w-[7px] shrink-0 rounded-full bg-[#8B5CF6]"
          />
          <h1 className="m-0 truncate whitespace-nowrap text-[15px] font-semibold text-[#F8FAFC]">
            Program Üretici
          </h1>
        </div>

        <InfoModal title="Program Üretici" label="Üretici bilgisi">
          <div className="flex flex-col">
            <div className="border-b border-[rgba(255,255,255,0.06)] py-2">
              <strong className="text-[#F8FAFC]">Klasik Seçim:</strong> Hedef bölge, süre ve
              ekipmana göre tek seans veya 7 günlük haftalık plan oluşturur.
            </div>
            <div className="border-b border-[rgba(255,255,255,0.06)] py-2">
              <strong className="text-[#F8FAFC]">Yapay Zekâ Koçu:</strong> Doğal Türkçe mesajla
              ağrı veya ekipman kısıtlarınıza göre kişisel program kurar.
            </div>
            <div className="pt-2">
              <strong className="text-[#F8FAFC]">Akıllı Değişim:</strong> Üretilen listede
              herhangi bir hareketi aynı bölge alternatifiyle tek tıkla değiştirebilirsiniz.
            </div>
          </div>
        </InfoModal>
      </div>

      {/* Two Segmented Modes */}
      <div
        role="tablist"
        aria-label="Üretici Modu"
        className="grid grid-cols-2 gap-1 rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={uiMode === 'classic'}
          onClick={() => setUiMode('classic')}
          className={`h-[36px] rounded-lg px-2 text-[13px] font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6] ${
            uiMode === 'classic'
              ? 'bg-[#6D28D9] text-[#FFFFFF]'
              : 'bg-transparent text-[#CBD5E1] hover:text-[#F8FAFC]'
          }`}
        >
          Klasik Seçim
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={uiMode === 'ai'}
          onClick={() => setUiMode('ai')}
          className={`h-[36px] rounded-lg px-2 text-[13px] font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6] ${
            uiMode === 'ai'
              ? 'bg-[#6D28D9] text-[#FFFFFF]'
              : 'bg-transparent text-[#CBD5E1] hover:text-[#F8FAFC]'
          }`}
        >
          Yapay Zekâ Koçu
        </button>
      </div>

      {/* CLASSIC MODE */}
      {uiMode === 'classic' ? (
        <section className="flex flex-col gap-3 rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] px-4 py-3.5">
          {/* Scope sub-toggle */}
          <div className="flex items-center justify-between gap-2 border-b border-[rgba(255,255,255,0.06)] pb-3">
            <span className="text-[12px] font-semibold text-[#CBD5E1]">Kapsam</span>
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#121024] p-1">
              <button
                type="button"
                aria-pressed={classicScope === 'single'}
                onClick={() => setClassicScope('single')}
                className={`h-[30px] rounded-md px-3 text-[12px] font-semibold whitespace-nowrap transition-colors ${
                  classicScope === 'single'
                    ? 'bg-[#6D28D9] text-[#FFFFFF]'
                    : 'bg-transparent text-[#CBD5E1] hover:text-[#F8FAFC]'
                }`}
              >
                Tek Seans
              </button>
              <button
                type="button"
                aria-pressed={classicScope === 'weekly'}
                onClick={() => setClassicScope('weekly')}
                className={`h-[30px] rounded-md px-3 text-[12px] font-semibold whitespace-nowrap transition-colors ${
                  classicScope === 'weekly'
                    ? 'bg-[#6D28D9] text-[#FFFFFF]'
                    : 'bg-transparent text-[#CBD5E1] hover:text-[#F8FAFC]'
                }`}
              >
                Haftalık Plan
              </button>
            </div>
          </div>

          {classicScope === 'single' ? (
            /* 1. T82 Simplified Target Muscles */
            <div className="flex flex-col gap-2 border-b border-[rgba(255,255,255,0.06)] pb-3">
              <span className="text-[12px] font-semibold text-[#CBD5E1]">Hedef Bölge</span>
              <button
                type="button"
                aria-pressed={isFullBodySelected}
                onClick={handleSelectFullBody}
                className={`h-[36px] w-full rounded-lg border px-3 text-[13px] font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6] ${
                  isFullBodySelected
                    ? 'border-[#8B5CF6] bg-[#6D28D9] text-[#FFFFFF]'
                    : 'border-[rgba(167,139,250,0.18)] bg-[#121024] text-[#CBD5E1] hover:border-[rgba(167,139,250,0.38)]'
                }`}
              >
                Tüm Vücut
              </button>
              <div className="grid grid-cols-3 gap-1.5">
                {T82_TARGET_MUSCLES.map((m) => {
                  const active = selectedSplits.includes(m.key);
                  return (
                    <button
                      key={m.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleToggleMuscleSplit(m.key)}
                      className={`h-[34px] rounded-lg border px-2 text-[12px] font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6] ${
                        active
                          ? 'border-[#8B5CF6] bg-[#6D28D9] text-[#FFFFFF]'
                          : 'border-[rgba(167,139,250,0.18)] bg-[#121024] text-[#CBD5E1] hover:border-[rgba(167,139,250,0.38)]'
                      }`}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            /* Weekly Template Picker */
            <div className="flex flex-col gap-2 border-b border-[rgba(255,255,255,0.06)] pb-3">
              <label
                htmlFor="weekly-template-select"
                className="text-[12px] font-semibold text-[#CBD5E1]"
              >
                Haftalık Şablon
              </label>
              <select
                id="weekly-template-select"
                value={weeklyTemplateKey}
                onChange={(e) => setWeeklyTemplateKey(e.target.value as WeeklyTemplateKey)}
                className="h-[38px] w-full rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#121024] px-3 text-[13px] text-[#F8FAFC] focus:border-[#8B5CF6] focus:outline-none"
              >
                {WEEKLY_TEMPLATE_OPTIONS.map((tpl) => (
                  <option key={tpl.key} value={tpl.key}>
                    {tpl.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* 2. Duration Pills */}
          <div className="flex flex-col gap-2 border-b border-[rgba(255,255,255,0.06)] pb-3">
            <span className="text-[12px] font-semibold text-[#CBD5E1]">Süre</span>
            <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Süre">
              {DURATION_OPTIONS.map((dur) => {
                const active = selectedDuration === dur.value;
                return (
                  <button
                    key={dur.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedDuration(dur.value)}
                    className={`h-[34px] rounded-lg border px-1 text-[12px] font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6] ${
                      active
                        ? 'border-[#8B5CF6] bg-[#6D28D9] text-[#FFFFFF]'
                        : 'border-[rgba(167,139,250,0.18)] bg-[#121024] text-[#CBD5E1] hover:border-[rgba(167,139,250,0.38)]'
                    }`}
                  >
                    {dur.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Equipment Chips */}
          <div className="flex flex-col gap-2 border-b border-[rgba(255,255,255,0.06)] pb-3">
            <span className="text-[12px] font-semibold text-[#CBD5E1]">Ekipmanlar</span>
            <div
              role="group"
              aria-label="Ekipmanlar"
              className="flex flex-wrap gap-1.5"
            >
              {ALL_EQUIPMENT_KEYS.map((eqKey) => {
                const active = selectedEquipments.includes(eqKey);
                const label = EQUIPMENT_DISPLAY_NAMES[eqKey] || eqKey;
                return (
                  <button
                    key={eqKey}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleToggleEquipment(eqKey)}
                    className={`h-[32px] rounded-full border px-3 text-[12px] font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6] ${
                      active
                        ? 'border-[#8B5CF6] bg-[#6D28D9] text-[#FFFFFF]'
                        : 'border-[rgba(167,139,250,0.18)] bg-[#121024] text-[#CBD5E1] hover:border-[rgba(167,139,250,0.38)]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Style & Goal */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="flex flex-col gap-1">
              <label
                htmlFor="gen-style-select"
                className="text-[12px] font-medium text-[#CBD5E1]"
              >
                Set Düzeni
              </label>
              <select
                id="gen-style-select"
                value={selectedStyle}
                onChange={(e) => setSelectedStyle(e.target.value as WorkoutStyle)}
                className="h-[38px] w-full rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#121024] px-2.5 text-[12px] text-[#F8FAFC] focus:border-[#8B5CF6] focus:outline-none"
              >
                {STYLE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="gen-goal-select"
                className="text-[12px] font-medium text-[#CBD5E1]"
              >
                Hedef
              </label>
              <select
                id="gen-goal-select"
                value={selectedGoal}
                onChange={(e) => setSelectedGoal(e.target.value as WorkoutGoal)}
                className="h-[38px] w-full rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#121024] px-2.5 text-[12px] text-[#F8FAFC] focus:border-[#8B5CF6] focus:outline-none"
              >
                {GOAL_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 5. Doctrine & Functional Priority */}
          <div className="grid grid-cols-2 items-end gap-2.5">
            <div className="flex flex-col gap-1">
              <label
                htmlFor="gen-doctrine-select"
                className="text-[12px] font-medium text-[#CBD5E1]"
              >
                Yaklaşım
              </label>
              <select
                id="gen-doctrine-select"
                value={selectedDoctrine}
                onChange={(e) => setSelectedDoctrine(e.target.value as AiDoctrineKey)}
                disabled={functionalOnly}
                className="h-[38px] w-full rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#121024] px-2.5 text-[12px] text-[#F8FAFC] focus:border-[#8B5CF6] focus:outline-none disabled:opacity-50"
              >
                {DOCTRINE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              aria-pressed={functionalOnly}
              onClick={() => setFunctionalOnly((v) => !v)}
              className={`h-[38px] w-full rounded-lg border px-2 text-[12px] font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6] ${
                functionalOnly
                  ? 'border-[#8B5CF6] bg-[#6D28D9] text-[#FFFFFF]'
                  : 'border-[rgba(167,139,250,0.18)] bg-[#121024] text-[#CBD5E1] hover:border-[rgba(167,139,250,0.38)]'
              }`}
            >
              %100 Fonksiyonel
            </button>
          </div>

          {/* 6. Daily Fatigue Pre-check */}
          {classicScope === 'single' ? (
            <div className="flex flex-col gap-2 border-t border-[rgba(255,255,255,0.06)] pt-3">
              <span className="text-[12px] font-semibold text-[#CBD5E1]">Yorgunluk Ön Kontrolü</span>
              <div
                role="group"
                aria-label="Yorgunluk Ön Kontrolü"
                className="grid grid-cols-4 gap-1.5"
              >
                {PRECHECK_FATIGUE_OPTIONS.map((opt) => {
                  const active = precheckFatigue === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setPrecheckFatigue(opt.value)}
                      className={`h-[32px] rounded-lg border px-1 text-[11px] font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6] ${
                        active
                          ? 'border-[#8B5CF6] bg-[#6D28D9] text-[#FFFFFF]'
                          : 'border-[rgba(167,139,250,0.18)] bg-[#121024] text-[#CBD5E1] hover:border-[rgba(167,139,250,0.38)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          <button
            type="button"
            onClick={
              classicScope === 'weekly' ? handleGenerateWeeklyPlan : handleGenerateWorkout
            }
            className="mt-1 inline-flex h-[42px] w-full items-center justify-center rounded-lg border-0 bg-[#6D28D9] px-4 text-[13px] font-semibold text-[#FFFFFF] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6]"
          >
            {classicScope === 'weekly' ? 'Haftalık Plan Oluştur' : 'Program Oluştur'}
          </button>
        </section>
      ) : (
        /* AI COACH MODE */
        <section className="flex flex-col gap-3 rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] px-4 py-3.5">
          {/* Status Row */}
          <div className="flex items-center justify-between gap-2 border-b border-[rgba(255,255,255,0.06)] pb-2.5">
            <div className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className={`inline-block h-[7px] w-[7px] shrink-0 rounded-full ${
                  hasAiConnection ? 'bg-[#34D399]' : 'bg-[#F87171]'
                }`}
              />
              <span className="text-[12px] font-semibold text-[#F8FAFC]">
                {hasAiConnection ? 'Yapay Zekâ Aktif' : 'Bağlantı Kapalı'}
              </span>
            </div>
            <span className="text-[11px] text-[#94A3B8]">
              {selectedDuration === 'unlimited' ? 'Süresiz' : `${selectedDuration} dk`} •{' '}
              {selectedEquipments.length} ekipman
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-[#94A3B8]">Hareket Önceliği</span>
            <button
              type="button"
              aria-pressed={functionalOnly}
              onClick={() => setFunctionalOnly((v) => !v)}
              className={`h-[30px] rounded-full border px-3 text-[11px] font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6] ${
                functionalOnly
                  ? 'border-[#8B5CF6] bg-[#6D28D9] text-[#FFFFFF]'
                  : 'border-[rgba(167,139,250,0.18)] bg-[#121024] text-[#CBD5E1] hover:border-[rgba(167,139,250,0.38)]'
              }`}
            >
              %100 Fonksiyonel
            </button>
          </div>

          {!hasAiConnection ? (
            <div className="flex flex-col gap-2 border-b border-[rgba(255,255,255,0.06)] pb-3 text-[12px] text-[#CBD5E1]">
              <p className="m-0 leading-relaxed">
                Yapay zekâ bağlantısı şu anda kapalı. Profil sekmesinden anahtar tanımlayabilir
                veya Klasik Seçim ile program oluşturabilirsiniz.
              </p>
              <button
                type="button"
                onClick={() => setUiMode('classic')}
                className="inline-flex h-[34px] w-fit items-center justify-center rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#121024] px-3 text-[12px] font-medium text-[#F8FAFC] hover:border-[rgba(167,139,250,0.38)]"
              >
                Klasik Seçime Geç
              </button>
            </div>
          ) : null}

          {/* Conversation messages */}
          {aiMessages.length > 0 || aiBusy ? (
            <div className="flex flex-col gap-2 border-b border-[rgba(255,255,255,0.06)] pb-3">
              {aiMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col gap-1.5 border-t border-[rgba(255,255,255,0.06)] pt-2 first:border-t-0 first:pt-0 text-[12.5px] leading-relaxed ${
                    msg.role === 'user' ? 'text-[#F8FAFC]' : 'text-[#CBD5E1]'
                  }`}
                >
                  <span className="text-[11px] font-semibold text-[#94A3B8]">
                    {msg.role === 'user' ? 'Siz' : 'Koç'}
                  </span>
                  <p className="m-0">{msg.text}</p>
                  {msg.kind === 'question' && aiStatus === 'asking' && !aiBusy ? (
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {(msg.quickOptions ?? []).map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => void handleSendAiMessage(opt)}
                          className="h-[30px] rounded-full border border-[rgba(167,139,250,0.18)] bg-[#121024] px-3 text-[11px] font-medium text-[#F8FAFC] hover:border-[#8B5CF6]"
                        >
                          {opt}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => void handleSendAiMessage('', { forceGenerate: true })}
                        className="h-[30px] rounded-full border-0 bg-[#6D28D9] px-3 text-[11px] font-semibold text-[#FFFFFF]"
                      >
                        Yeterli, Şimdi Oluştur
                      </button>
                    </div>
                  ) : null}
                </div>
              ))}

              {aiBusy ? (
                <div className="flex items-center justify-between gap-2 border-t border-[rgba(255,255,255,0.06)] pt-2 text-[12.5px] text-[#CBD5E1]">
                  <span>İsteğiniz değerlendiriliyor...</span>
                  <button
                    type="button"
                    onClick={handleCancelAiRequest}
                    className="inline-flex h-[32px] items-center justify-center rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#121024] px-3 text-[12px] font-semibold text-[#F8FAFC] hover:border-[#8B5CF6]"
                  >
                    Vazgeç
                  </button>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {AI_QUICK_SCENARIOS.map((sc) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => setAiPromptInput(sc)}
                  className="h-[30px] rounded-full border border-[rgba(167,139,250,0.18)] bg-[#121024] px-3 text-[11px] font-medium text-[#CBD5E1] hover:border-[rgba(167,139,250,0.38)] hover:text-[#F8FAFC]"
                >
                  {sc}
                </button>
              ))}
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label htmlFor="ai-coach-prompt" className="text-[12px] font-medium text-[#CBD5E1]">
              Koça mesajın
            </label>
            <textarea
              id="ai-coach-prompt"
              rows={2}
              value={aiPromptInput}
              onChange={(e) => setAiPromptInput(e.target.value)}
              placeholder="Örn: Belimi yormayan 45 dk program kur..."
              className="w-full resize-none rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#121024] px-3 py-2 text-[13px] text-[#F8FAFC] placeholder:text-[#94A3B8] focus:border-[#8B5CF6] focus:outline-none"
            />
          </div>

          <button
            type="button"
            disabled={aiBusy || !aiPromptInput.trim()}
            onClick={() => void handleSendAiMessage()}
            className="inline-flex h-[42px] w-full items-center justify-center rounded-lg border-0 bg-[#6D28D9] px-4 text-[13px] font-semibold text-[#FFFFFF] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6]"
          >
            Koçla Program Oluştur
          </button>
        </section>
      )}

      {/* Status & Error feedback */}
      {statusNotice ? (
        <div
          role="status"
          className="rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#181530] px-3.5 py-2.5 text-[12px] font-medium text-[#F8FAFC]"
        >
          {statusNotice}
        </div>
      ) : null}
      {errorNotice ? (
        <div
          role="alert"
          className="rounded-lg border border-[rgba(248,113,113,0.35)] bg-[#181530] px-3.5 py-2.5 text-[12px] font-medium text-[#FCA5A5]"
        >
          {errorNotice}
        </div>
      ) : null}

      {/* GENERATED DAILY WORKOUT */}
      {generatedWorkout ? (
        <section
          data-testid="generated-workout-output"
          className="flex flex-col rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] px-4 py-3.5"
        >
          <div className="flex items-center justify-between gap-2 pb-2">
            <div className="flex min-w-0 items-center gap-2">
              <span
                aria-hidden="true"
                className="inline-block h-[7px] w-[7px] shrink-0 rounded-full bg-[#8B5CF6]"
              />
              <h2 className="m-0 truncate whitespace-nowrap text-[14px] font-semibold text-[#F8FAFC]">
                {generatedWorkout.title}
              </h2>
            </div>

            <InfoModal title="Koç Özeti ve Isınma" label="Antrenman özeti">
              <div className="flex flex-col">
                {generatedWorkout.aiCoachNote ? (
                  <div className="border-b border-[rgba(255,255,255,0.06)] pb-2.5">
                    <div className="mb-1 text-[11px] font-semibold text-[#94A3B8]">KOÇ NOTU</div>
                    <p className="m-0 text-[#F8FAFC]">{generatedWorkout.aiCoachNote}</p>
                  </div>
                ) : null}
                {generatedWorkout.fatigueWarning ? (
                  <div className="border-b border-[rgba(255,255,255,0.06)] py-2.5">
                    <div className="mb-1 text-[11px] font-semibold text-[#94A3B8]">
                      TOPARLANMA
                    </div>
                    <p className="m-0 text-[#CBD5E1]">{generatedWorkout.fatigueWarning}</p>
                  </div>
                ) : null}
                <div className="pt-2.5">
                  <div className="mb-1.5 text-[11px] font-semibold text-[#94A3B8]">
                    DİNAMİK ISINMA
                  </div>
                  <div className="flex flex-col">
                    {generatedWorkout.warmups.map((w, i) => (
                      <div
                        key={`${w.name}_${i}`}
                        className="border-t border-[rgba(255,255,255,0.06)] py-1.5 first:border-t-0"
                      >
                        <div className="flex items-center justify-between gap-2 text-[12px] font-semibold text-[#F8FAFC]">
                          <span>{w.name}</span>
                          <span className="shrink-0 text-[#94A3B8]">{w.dur}</span>
                        </div>
                        <p className="mt-0.5 mb-0 text-[11.5px] text-[#CBD5E1]">{w.cue}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </InfoModal>
          </div>

          <div className="pb-2.5 text-[12px] text-[#94A3B8]">
            {generatedWorkout.estimatedDurationMin || generatedWorkout.duration} dk •{' '}
            {generatedWorkout.exercises.length} Hareket •{' '}
            {generatedWorkout.estimatedTotalSets} Set • {activeStyleLabel}
          </div>

          {generatedWorkout.isBlockedEmpty || generatedWorkout.exercises.length === 0 ? (
            <div className="border-t border-[rgba(255,255,255,0.06)] py-4 text-center text-[13px] text-[#CBD5E1]">
              {generatedWorkout.equipmentWarning ||
                'Seçilen kısıtlarla uygun hareket bulunamadı.'}
            </div>
          ) : (
            <div className="flex flex-col">
              {generatedWorkout.exercises.map((ex, idx) => {
                const isExpanded = expandedExerciseIndex === idx;
                const displayTarget = resolveExerciseDisplayTarget(
                  ex,
                  generatedWorkout.scheme,
                  catalog
                );
                const cleanName = formatCleanPickerExerciseName(ex) || ex.name;
                const primaryMuscle =
                  formatMainMusclesText(ex.primaryMuscles) || ex.muscle || 'Genel';
                const equipText = formatExerciseEquipmentText(ex) || 'Vücut Ağırlığı';

                return (
                  <div
                    key={`${ex.id}_${idx}`}
                    data-testid="generated-exercise-row"
                    data-exercise-id={ex.id}
                    className="border-t border-[rgba(255,255,255,0.06)] py-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <ExerciseMediaFrame exercise={ex} catalog={catalog} alt={cleanName} variant="thumb" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] font-semibold text-[#94A3B8]">
                              {idx + 1}.
                            </span>
                            <span className="truncate whitespace-nowrap text-[13px] font-semibold text-[#F8FAFC]">
                              {cleanName}
                            </span>
                          </div>
                          <div className="mt-0.5 flex items-center gap-2 text-[11.5px] text-[#94A3B8]">
                            <span>
                              {displayTarget.sets} × {displayTarget.repsLabel}
                            </span>
                            {ex.blockLabel ? (
                              <span className="truncate text-[#CBD5E1]">• {ex.blockLabel}</span>
                            ) : null}
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          aria-expanded={isExpanded}
                          onClick={() =>
                            setExpandedExerciseIndex(isExpanded ? null : idx)
                          }
                          className="inline-flex h-[30px] items-center justify-center rounded-md border border-[rgba(167,139,250,0.18)] bg-[#121024] px-2.5 text-[11.5px] font-medium text-[#CBD5E1] hover:border-[rgba(167,139,250,0.38)] hover:text-[#F8FAFC]"
                        >
                          Detay
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenReplacePicker(idx)}
                          className="inline-flex h-[30px] items-center justify-center rounded-md border border-[rgba(167,139,250,0.18)] bg-[#121024] px-2.5 text-[11.5px] font-semibold text-[#F8FAFC] hover:border-[#8B5CF6]"
                        >
                          Değiştir
                        </button>
                      </div>
                    </div>

                    {isExpanded ? (
                      <div
                        data-testid="exercise-inline-drawer"
                        className="mt-2 border-t border-[rgba(255,255,255,0.06)] pt-2 text-[12px] text-[#CBD5E1]"
                      >
                        <ExerciseMediaFrame exercise={ex} catalog={catalog} alt={cleanName} variant="preview" />
                        <div className="flex items-center justify-between gap-3 py-0.5">
                          <span className="text-[#94A3B8]">Kas</span>
                          <span className="text-right font-medium text-[#F8FAFC]">
                            {primaryMuscle}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-3 py-0.5">
                          <span className="text-[#94A3B8]">Ekipman</span>
                          <span className="text-right font-medium text-[#CBD5E1]">
                            {equipText}
                          </span>
                        </div>
                        {ex.cue ? (
                          <p className="mt-1.5 mb-0 text-[11.5px] leading-relaxed text-[#CBD5E1]">
                            {ex.cue}
                          </p>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                );
              })}

              <div className="border-t border-[rgba(255,255,255,0.06)] pt-2.5">
                <button
                  type="button"
                  onClick={handleOpenAddPicker}
                  className="inline-flex h-[34px] w-full items-center justify-center rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#121024] px-3 text-[12px] font-medium text-[#CBD5E1] hover:border-[rgba(167,139,250,0.38)] hover:text-[#F8FAFC]"
                >
                  + Hareket Ekle
                </button>
              </div>
            </div>
          )}

          {/* Action Bar */}
          {generatedWorkout.exercises.length > 0 ? (
            <div className="mt-3 flex flex-col gap-2 border-t border-[rgba(255,255,255,0.06)] pt-3">
              {assignBlockedReason ? (
                <p className="m-0 text-[11.5px] text-[#94A3B8]">{assignBlockedReason}</p>
              ) : null}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={!canWriteCloud || savingSchedule}
                  onClick={() => void handleAssignDailyToCalendar()}
                  className="inline-flex h-[40px] items-center justify-center rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#121024] px-3 text-[12.5px] font-semibold text-[#F8FAFC] transition-colors hover:border-[rgba(167,139,250,0.38)] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  Takvime Ata
                </button>
                <button
                  type="button"
                  onClick={() => handleStartWorkout(generatedWorkout)}
                  className="inline-flex h-[40px] items-center justify-center rounded-lg border-0 bg-[#6D28D9] px-3 text-[12.5px] font-semibold text-[#FFFFFF] transition-opacity hover:opacity-90"
                >
                  Antrenmanı Başlat
                </button>
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      {/* GENERATED 7-DAY WEEKLY PLAN */}
      {weeklyPlan ? (
        <section
          data-testid="generated-weekly-plan"
          className="flex flex-col rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] px-4 py-3.5"
        >
          <div className="flex items-center justify-between gap-2 pb-2">
            <div className="flex min-w-0 items-center gap-2">
              <span
                aria-hidden="true"
                className="inline-block h-[7px] w-[7px] shrink-0 rounded-full bg-[#8B5CF6]"
              />
              <h2 className="m-0 truncate whitespace-nowrap text-[14px] font-semibold text-[#F8FAFC]">
                {weeklyPlan.templateName}
              </h2>
            </div>
            <span className="shrink-0 text-[11px] font-medium text-[#94A3B8]">
              {weeklyPlan.targetWeek === 'next' ? 'Gelecek Hafta' : 'Bu Hafta'}
            </span>
          </div>

          <div className="flex flex-col">
            {WEEK_DAY_ORDER.map(({ dayIdx, dayName }) => {
              const planned = weeklyPlan.days.find((d) => d.dayIdx === dayIdx) ?? null;
              return (
                <div
                  key={dayIdx}
                  data-testid="weekly-day-row"
                  className="flex items-center justify-between gap-2 border-t border-[rgba(255,255,255,0.06)] py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className={`inline-block h-[6px] w-[6px] shrink-0 rounded-full ${
                          planned ? 'bg-[#8B5CF6]' : 'bg-[#475569]'
                        }`}
                      />
                      <span className="text-[13px] font-semibold text-[#F8FAFC]">
                        {dayName}
                      </span>
                    </div>
                    <div className="mt-0.5 truncate text-[11.5px] text-[#94A3B8]">
                      {planned
                        ? `${planned.workout.title} • ${planned.workout.exercises.length} Hareket`
                        : 'Dinlenme'}
                    </div>
                  </div>

                  {planned ? (
                    <button
                      type="button"
                      onClick={() => {
                        setGeneratedWorkout(planned.workout);
                        setExpandedExerciseIndex(null);
                      }}
                      className="inline-flex h-[30px] shrink-0 items-center justify-center rounded-md border border-[rgba(167,139,250,0.18)] bg-[#121024] px-2.5 text-[11.5px] font-medium text-[#CBD5E1] hover:border-[rgba(167,139,250,0.38)] hover:text-[#F8FAFC]"
                    >
                      İncele
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>

          <div className="mt-3 flex flex-col gap-2 border-t border-[rgba(255,255,255,0.06)] pt-3">
            {assignBlockedReason ? (
              <p className="m-0 text-[11.5px] text-[#94A3B8]">{assignBlockedReason}</p>
            ) : null}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!canWriteCloud || savingSchedule}
                onClick={() => void handleAssignWeeklyToCalendar()}
                className="inline-flex h-[40px] items-center justify-center rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#121024] px-3 text-[12.5px] font-semibold text-[#F8FAFC] transition-colors hover:border-[rgba(167,139,250,0.38)] disabled:cursor-not-allowed disabled:opacity-45"
              >
                Takvime Ata
              </button>
              <button
                type="button"
                disabled={weeklyPlan.days.length === 0}
                onClick={() =>
                  handleStartWorkout(weeklyPlan.days[0]?.workout ?? null)
                }
                className="inline-flex h-[40px] items-center justify-center rounded-lg border-0 bg-[#6D28D9] px-3 text-[12.5px] font-semibold text-[#FFFFFF] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
              >
                Antrenmanı Başlat
              </button>
            </div>
          </div>
        </section>
      ) : null}

      {/* Inline Exercise Swap / Add Picker Modal */}
      <ExercisePickerModal
        open={pickerState.open}
        mode={pickerState.mode}
        currentExercise={pickerCurrentExercise}
        catalog={catalog}
        excludedIds={excludedSet}
        existingWorkoutExerciseIds={[...pickerExistingIds, ...swappedOutIds]}
        otherExercisesInWorkout={pickerOtherExercises}
        preferredEquipments={selectedEquipments}
        onSelect={handleSelectFromPicker}
        onClose={() => setPickerState({ open: false, mode: 'replace', targetIndex: null })}
      />
    </div>
  );
}
