import {
  ALL_EQUIPMENT_KEYS,
  LIB_MAIN_MUSCLE_LABELS,
  getBaseExercises,
  getExerciseRequiredEquipments,
  normalizeMainMuscleKey,
  normalizeMainMuscleList,
  type CatalogExercise,
  type MainMuscleKey,
} from '@/domain/catalog/catalog';
import {
  getExerciseMetricMode,
  isExerciseBodyweight,
  isFunctionalFitnessExercise,
  normSearchText,
  type MetricMode,
} from '@/domain/catalog/unit-classifier';
import {
  ACADEMIC_EXERCISE_SPEC,
  ACADEMIC_MUSCLE_TO_ID,
  ACADEMIC_SPECS_BY_ID,
  EXERCISE_ANATOMY_MAP,
  ID_TO_ACADEMIC_NAME,
  type AcademicBiomechSpec,
  type ExerciseAnatomyEntry,
} from '@/domain/analytics/anatomy-data';

export type WorkoutStyle =
  | 'superset'
  | 'superset_light'
  | 'superset_intense'
  | 'straight'
  | 'complex'
  | 'flow'
  | 'paced'
  | 'paced_strength'
  | 'paced_hypertrophy'
  | 'paced_conditioning';

export type BiomechPosture =
  | 'standing'
  | 'floor_supine'
  | 'floor_prone'
  | 'kneeling'
  | 'seated_or_supported';

export type BiomechStationGroup =
  | 'free_db_kb'
  | 'machine'
  | 'barbell'
  | 'rack_bar'
  | 'band'
  | 'floor_bw';

export interface ResolvedExerciseAnatomy {
  primary: string;
  secondary: string;
  subKey: string;
  primarySubKeys?: string[];
  secondarySubKeys?: string[];
  allSubKeys?: string[];
  isComplex?: boolean;
  isLowerUpperComplex?: boolean;
  isFullBodyMetcon?: boolean;
  proof?: string;
}

export interface BiomechOrderProfile {
  tier: number;
  subPriority: number;
  majorGroup: string;
  axialLoad: number;
  gripLoad: number;
  posture: BiomechPosture;
  stationGroup: BiomechStationGroup;
  metricMode: MetricMode;
  isCardioLike: boolean;
  isBurnout: boolean;
  isUnilateral: boolean;
  isPower: boolean;
}

export interface RepAndRestScheme {
  sets: number;
  reps: string;
  rest: number;
  straightRest: number;
  supersetRest: number;
}

export interface NormalizedTargetSpec {
  sets: number;
  reps: string;
  metricMode: MetricMode;
  isCardioMinutes: boolean;
  isTimeBased: boolean;
  isBodyweight: boolean;
  repsCorrected: boolean;
  setsCorrected: boolean;
}

export interface ExerciseDisplayTarget {
  sets: number;
  reps: string;
  repsLabel: string;
  rest: number;
  metricMode: MetricMode;
  isTimeBased: boolean;
  isCardioMinutes: boolean;
  isBodyweight: boolean;
}

export interface ExerciseTimingSpec {
  id: string;
  group: string;
  mode: MetricMode;
  repSec: number;
  sideMultiplier: number;
  defaultReps: number;
  setupSec: number;
  excludedFromDurationCalc: boolean;
}

export interface ExerciseTimingOverride {
  repSec?: number;
  defaultReps?: number;
  sideMultiplier?: number;
  setupSec?: number;
}

export interface ExerciseTimingProfile extends ExerciseTimingSpec {
  isModified: boolean;
  oneSetActiveSec: number;
  oneSetTotalSec: number;
}

export interface WorkoutDurationEstimate {
  totalSec: number;
  totalMinutes: number;
  totalSets: number;
  perExerciseSec: Array<{
    id: string;
    sets: number;
    setWorkSec: number;
    blockSec: number;
  }>;
}

export interface BiomechExerciseLike extends Partial<CatalogExercise> {
  id: string;
  exId?: string;
  name: string;
  category: string;
  equipment: string;
  mechanic?: string;
  muscle?: string;
  cue?: string;
  isComplex?: boolean;
  isBurnout?: boolean;
  metricMode?: MetricMode;
  isTimeBased?: boolean;
  isCardioMinutes?: boolean;
  isBodyweight?: boolean;
  difficulty?: string;
  level?: string;
  targetSets?: number;
  sets?: number;
  targetReps?: string | number;
  reps?: string | number;
  targetDurationMin?: number;
  targetMinutes?: number;
  targetDurationSec?: number;
  defaultVal?: number;
  customRest?: number;
  restSec?: number;
  blockType?: 'straight' | 'superset' | 'paced' | 'complex';
  blockLabel?: string;
  blockHeader?: string | null;
  supersetGroupId?: string;
  supersetRole?: 1 | 2;
  supersetPartnerIdx?: number;
  supersetPartnerName?: string;
  transitionRest?: number;
  roundRest?: number;
  pacedInfoStyle?: string | null;
  isWishFocus?: boolean;
  _wishBucket?: string;
  synergyBadge?: string;
  priorityNote?: string;
  aiCoachReason?: string;
  logs?: unknown[];
}

export interface WorkoutOrderMetrics {
  tierInversions: number;
  b2Violations: number;
  coreCardioBeforeLift: number;
  calfBeforeOther: number;
  invalidPairs: number;
  consecutiveAxial: number;
  consecutiveHeavyGrip: number;
  postureSwitches: number;
  pairScoreTotal: number;
  totalPairs: number;
}

export interface AiOrderingValidationResult {
  ok: boolean;
  reason: string;
  exercises?: BiomechExerciseLike[];
  explicitPairs?: Array<[string, string]> | null;
  scoreDelta?: number;
}

export const DURATION_EXCLUDED_CARDIO_IDS: ReadonlySet<string> = new Set([
  'cond_indoor_row',
  'cond_walking',
  'cond_running',
]);

export const SUB31_BROAD_LOOKUP: Readonly<Record<string, string>> = Object.freeze({
  chest_upper: 'chest_upper',
  chest_mid: 'chest_mid',
  chest_lower: 'chest_lower',
  shoulders_front: 'shoulders_front',
  shoulders_side: 'shoulders_side',
  shoulders_rear: 'shoulders_rear',
  back_lats: 'back_lats',
  back_mid: 'back_mid',
  traps: 'traps',
  back_lower: 'back_lower',
  legs_quad_outer: 'legs_quad',
  legs_quad_inner: 'legs_quad',
  legs_quad_mid: 'legs_quad',
  legs_ham_curl: 'legs_hamstrings',
  legs_ham_hinge: 'legs_hamstrings',
  legs_ham_chain: 'legs_hamstrings',
  legs_glutes_max: 'legs_glutes',
  legs_glutes_med: 'legs_glutes',
  legs_glutes_min: 'legs_glutes',
  biceps_long: 'biceps',
  biceps_short: 'biceps',
  brachialis: 'biceps',
  triceps_long: 'triceps_long',
  triceps_lateral: 'triceps_lateral',
  triceps_medial: 'triceps_lateral',
  core_front: 'core_front',
  core_obliques: 'core_obliques',
  core_deep: 'core_front',
  calves_gastroc: 'legs_calves',
  calves_soleus: 'legs_calves',
  calves_tibialis: 'legs_calves',
});

export const OPENGYM_MEDIA_ID_MAP: Readonly<Record<string, string>> = Object.freeze({
  db_bench_press: '0289',
  db_incline_press: '0314',
  db_floor_press: '3668',
  db_overhead_press: '0405',
  db_standing_overhead_press: '0426',
  db_arnold_press: '2137',
  db_lateral_raise: '0334',
  db_triceps_overhead: '2188',
  db_skullcrusher: '2589',
  db_goblet_squat: '4816',
  db_front_squat: '1760',
  db_bulgarian_squat: '7590',
  db_walking_lunge: '4295',
  db_reverse_lunge: '0381',
  db_rdl: '1459',
  db_single_leg_rdl: '1757',
  db_saw_row: '0292',
  db_chest_supported_row: '0293',
  db_renegade_row: '2980',
  db_pullover: '0375',
  db_hammer_curl: '0313',
  db_incline_curl: '0317',
  db_farmers_walk: '2917',
  db_russian_twist: '3449',
  db_snatch: '3888',
  db_swing: '3368',
  db_alt_dumbbell_swing: 'db_alt_dumbbell_swing',
  db_front_squat_knee_drive: 'db_front_squat_knee_drive',
  db_reverse_lunge_overhead_arc: 'db_reverse_lunge_overhead_arc',
  db_hang_clean_to_squat: 'db_hang_clean_to_squat',
  db_reverse_lunge_bicep_curl: 'db_reverse_lunge_bicep_curl',
  db_split_clean_push_press: 'db_split_clean_push_press',
  kb_swing: '0549',
  kb_clean: '4543',
  kb_press: '0538',
  kb_half_snatch: '0529',
  kb_goblet_squat: '2993',
  kb_gorilla_row: '0522',
  kb_windmill: '0554',
  kb_turkish_getup: 'kb_turkish_getup',
  kb_halo: '6077',
  kb_thruster: '0538',
  bb_bench_press: '0025',
  bb_incline_bench: '0047',
  bb_overhead_press: '0091',
  bb_back_squat: 'bb_back_squat',
  bb_front_squat: '0042',
  bb_deadlift: '1543',
  bb_rdl: '0085',
  bb_bent_over_row: '0027',
  bb_pendlay_row: '3017',
  bb_biceps_curl: '0031',
  bb_close_grip_bench: '0030',
  mach_lat_pulldown: '0150',
  mach_cable_row: '0861',
  mach_face_pull: '5656',
  mach_cable_crossover: '8141',
  mach_pec_deck: '1030',
  mach_triceps_pushdown: '0241',
  mach_cable_biceps: '1607',
  mach_cable_lateral: '0178',
  mach_leg_extension: '0585',
  mach_leg_curl: '3195',
  mach_calf_raise: '3018',
  mach_cable_woodchopper: '11251',
  bw_pushup: '0662',
  bw_decline_pushup: '0279',
  bw_diamond_pushup: '0283',
  bw_dips: '0251',
  bw_bench_dips: '1399',
  bw_pullup: '0652',
  bw_chinup: '0670',
  bw_inverted_row: '0498',
  bw_air_squat: '3948',
  bw_jump_squat: '3222',
  bw_glute_bridge: '3013',
  bw_hanging_knee_raise: '9819',
  bw_hollow_body: '1246',
  bw_burpee: '1160',
  bw_mountain_climber: '0630',
  kneeling_plate_front_raise: '0310',
  half_kneeling_plate_chop: '4572',
  db_thruster: '2968',
  db_push_press: '0426',
  db_renegade_pushup: '4736',
  bear_crawl_pull_through: '3360',
  db_clean_and_press: '3400',
  db_manmaker: '3886',
  waiters_carry: '9697',
  cross_body_carry: '2911',
  lunge_with_twist: '5069',
  step_up_press: '4185',
  bb_thruster: '1540',
  bb_hang_power_clean: '5704',
  bb_push_press: '1540',
  bb_zercher_squat: '5670',
  bb_landmine_squat_press: '2976',
  db_standing_calf_raise: '0417',
  db_lying_leg_curl: '6161',
  bw_plank: '0463',
  bw_sissy_squat: '4723',
  db_clean_squat_press: 'db_clean_squat_press',
  db_swing_to_goblet_squat: 'db_swing_to_goblet_squat',
  db_rdl_to_high_pull: 'db_rdl_to_high_pull',
  db_lunge_to_curl_press: 'db_lunge_to_curl_press',
  bw_inchworm_to_pushup: 'bw_inchworm_to_pushup',
  db_gorilla_row_to_clean: 'db_gorilla_row_to_clean',
  db_floor_press_to_bridge: 'db_floor_press_to_bridge',
  db_step_back_lunge_to_knee_drive: 'db_step_back_lunge_to_knee_drive',
  db_pullover_to_halo: 'db_pullover_to_halo',
  db_seesaw_lunge: 'db_seesaw_lunge',
  db_rotational_lunge_chop: 'db_rotational_lunge_chop',
  db_rotational_gorilla_row: 'db_rotational_gorilla_row',
  db_single_arm_rear_delt_row: 'db_single_arm_rear_delt_row',
  db_rear_delt_fly: 'db_rear_delt_fly',
  db_high_pull_cuban_rotation: 'db_high_pull_cuban_rotation',
  db_dumbbell_shrug_burnout: 'db_dumbbell_shrug_burnout',
  db_quadruped_external_rotation: 'db_quadruped_external_rotation',
  bw_jumping_jack: 'bw_jumping_jack',
  bw_high_knees: '3556',
  bw_jump_rope: '3676',
  bw_skater_jumps: '3361',
  bw_plank_jacks: '1478',
  bw_squat_thrust: '3705',
  bw_lateral_shuffle: '4241',
  bw_dead_bug: '0276',
  bw_bicycle_crunch: '0443',
  bw_reverse_crunch: '0872',
  bw_crunch: '0274',
  bw_heel_touches: '0006',
  bw_side_plank: '0705',
  bw_v_up: '0507',
  bw_knee_touch_crunch: '3640',
  bw_tuck_crunch: '0871',
  bw_cross_body_crunch: '0262',
  bw_seated_leg_overs: 'bw_seated_leg_overs',
  bw_seated_oblique_knee_tucks: 'bw_seated_oblique_knee_tucks',
  db_dead_bug: 'db_dead_bug',
  db_alternating_twist_situp: '4251',
  db_bear_plank_pull_walkout: 'db_bear_plank_pull_walkout',
  db_single_arm_straight_leg_toe_touch: 'db_single_arm_straight_leg_toe_touch',
  db_cross_toe_touch: 'db_cross_toe_touch',
  db_toe_touch_crunch: 'db_toe_touch_crunch',
  db_plank_pass_through: '5497',
  db_jackknife_toe_reach: 'db_jackknife_toe_reach',
  half_kneeling_plate_press: 'half_kneeling_plate_press',
  kneeling_plate_twist: 'kneeling_plate_twist',
  bw_classic_pushup: '0662',
  bw_hip_bridge: '3013',
  db_plate_squat_halo: 'db_plate_squat_halo',
  cond_indoor_row: '1161',
  cond_walking: '2258',
  cond_running: '0685',
  mb_monster_walk: 'mb_monster_walk',
  mb_banded_squat: '1004',
  mb_external_rotation: '2151',
  mb_clamshell: '2150',
  rb_seated_row: '3896',
  db_glute_bridge_chest_press: '7994',
  mach_decline_chest_press: '1300',
  bw_incline_pushup: '5637',
  bw_superman_pull: '4939',
  bw_prone_y_raise: '8546',
  rb_face_pull: '5607',
  rb_biceps_curl: '4063',
  db_biceps_curl: '0294',
  db_triceps_kickback: '0333',
});

export const EXERCISE_MOVEMENT_FAMILY_MAP: Readonly<Record<string, string>> = Object.freeze({
  db_bench_press: 'horiz_chest_press',
  bb_bench_press: 'horiz_chest_press',
  db_floor_press: 'horiz_chest_press',
  bw_pushup: 'horiz_chest_press',
  db_incline_press: 'incline_chest_press',
  bb_incline_bench: 'incline_chest_press',
  bw_decline_pushup: 'incline_chest_press',
  bw_dips: 'lower_chest_dips',
  mach_cable_crossover: 'chest_fly_iso',
  mach_pec_deck: 'pec_deck_iso',
  db_overhead_press: 'vertical_shoulder_press',
  db_standing_overhead_press: 'vertical_shoulder_press',
  db_arnold_press: 'vertical_shoulder_press',
  bb_overhead_press: 'vertical_shoulder_press',
  kb_press: 'vertical_shoulder_press',
  db_push_press: 'vertical_shoulder_press',
  bb_push_press: 'vertical_shoulder_press',
  kneeling_plate_front_raise: 'front_raise_iso',
  db_thruster: 'squat_or_clean_press_complex',
  kb_thruster: 'squat_or_clean_press_complex',
  bb_thruster: 'squat_or_clean_press_complex',
  bb_landmine_squat_press: 'squat_or_clean_press_complex',
  step_up_press: 'squat_or_clean_press_complex',
  db_clean_and_press: 'squat_or_clean_press_complex',
  db_clean_squat_press: 'squat_or_clean_press_complex',
  kb_turkish_getup: 'squat_or_clean_press_complex',
  db_lateral_raise: 'lateral_raise_iso',
  mach_cable_lateral: 'lateral_raise_iso',
  mach_face_pull: 'rear_delt_pull',
  kb_halo: 'shoulder_halo_mobility',
  db_pullover_to_halo: 'shoulder_halo_mobility',
  db_triceps_overhead: 'triceps_long_overhead',
  db_skullcrusher: 'triceps_skullcrusher_iso',
  mach_triceps_pushdown: 'triceps_lateral_push',
  bb_close_grip_bench: 'triceps_close_grip_press',
  bw_diamond_pushup: 'triceps_close_grip_press',
  bw_bench_dips: 'triceps_lateral_push',
  rb_triceps_pushdown: 'triceps_lateral_push',
  rb_bicep_curl: 'biceps_straight_curl',
  rb_chest_press: 'horiz_chest_press',
  rb_lat_pulldown: 'vertical_lat_pull',
  rb_seated_row: 'supported_midback_row',
  rb_pull_apart: 'rear_delt_pull',
  rb_good_morning: 'hip_hinge_rdl_deadlift',
  mb_banded_squat: 'bilateral_squat',
  mb_glute_bridge_abduction: 'glute_bridge_thrust',
  mb_monster_walk: 'glute_abduction_walk',
  mb_clamshell: 'glute_abduction_clamshell',
  mb_external_rotation: 'rotator_cuff_external_rotation',
  bw_pullup: 'vertical_lat_pull',
  bw_chinup: 'vertical_chinup_pull',
  mach_lat_pulldown: 'vertical_lat_pull',
  db_saw_row: 'unilateral_lat_row',
  db_pullover: 'lat_pullover',
  mach_straight_arm_pulldown: 'lat_pullover',
  db_chest_supported_row: 'supported_midback_row',
  mach_cable_row: 'supported_midback_row',
  bw_inverted_row: 'inverted_body_row',
  bb_bent_over_row: 'barbell_hinge_row',
  bb_pendlay_row: 'barbell_hinge_row',
  kb_gorilla_row: 'plank_or_hinge_renegade_row',
  db_renegade_row: 'plank_or_hinge_renegade_row',
  db_renegade_pushup: 'plank_or_hinge_renegade_row',
  db_biceps_curl: 'biceps_supinated_curl',
  bb_biceps_curl: 'biceps_supinated_curl',
  mach_cable_biceps: 'biceps_supinated_curl',
  db_incline_curl: 'biceps_long_incline_curl',
  db_hammer_curl: 'biceps_hammer_brachialis',
  db_goblet_squat: 'bilateral_squat',
  kb_goblet_squat: 'bilateral_squat',
  db_front_squat: 'bilateral_squat',
  bb_back_squat: 'bilateral_squat',
  bb_front_squat: 'bilateral_squat',
  bb_zercher_squat: 'bilateral_squat',
  mach_leg_press: 'bilateral_squat',
  bw_air_squat: 'bilateral_squat',
  bw_jump_squat: 'bilateral_squat',
  db_bulgarian_squat: 'unilateral_lunge_split',
  db_walking_lunge: 'unilateral_lunge_split',
  db_reverse_lunge: 'unilateral_lunge_split',
  lunge_with_twist: 'unilateral_lunge_split',
  db_seesaw_lunge: 'unilateral_lunge_split',
  mach_leg_extension: 'quad_extension_iso',
  bw_sissy_squat: 'quad_extension_iso',
  db_rdl: 'hip_hinge_rdl_deadlift',
  bb_rdl: 'hip_hinge_rdl_deadlift',
  db_single_leg_rdl: 'hip_hinge_rdl_deadlift',
  bb_deadlift: 'hip_hinge_rdl_deadlift',
  bw_hyperextension: 'posterior_hyperextension',
  mach_leg_curl: 'hamstring_curl_iso',
  db_lying_leg_curl: 'hamstring_curl_iso',
  bb_hip_thrust: 'glute_bridge_thrust',
  bw_glute_bridge: 'glute_bridge_thrust',
  mach_calf_raise: 'calf_raise_iso',
  db_standing_calf_raise: 'calf_raise_iso',
  db_swing: 'ballistic_hip_hinge',
  kb_swing: 'ballistic_hip_hinge',
  kb_clean: 'ballistic_hip_hinge',
  bb_hang_power_clean: 'ballistic_hip_hinge',
  db_snatch: 'ballistic_hip_hinge',
  kb_half_snatch: 'ballistic_hip_hinge',
  db_farmers_walk: 'loaded_carry',
  db_suitcase_carry: 'loaded_carry',
  waiters_carry: 'loaded_carry',
  cross_body_carry: 'loaded_carry',
  db_russian_twist: 'core_rotation',
  mach_cable_woodchopper: 'core_rotation',
  half_kneeling_plate_chop: 'core_rotation',
  kb_windmill: 'core_rotation',
  bw_plank: 'core_anterior_plank',
  bw_hollow_body: 'core_anterior_hollow',
  bw_hanging_knee_raise: 'core_hanging_raise',
  bw_mountain_climber: 'core_dynamic_climber',
  bear_crawl_pull_through: 'core_bear_crawl',
  db_rdl_to_high_pull: 'rdl_high_pull_complex',
  db_swing_to_goblet_squat: 'swing_goblet_complex',
  db_lunge_to_curl_press: 'lunge_curl_press_complex',
  db_gorilla_row_to_clean: 'gorilla_clean_complex',
  db_floor_press_to_bridge: 'bridge_press_complex',
  db_step_back_lunge_to_knee_drive: 'lunge_knee_drive_complex',
  bw_inchworm_to_pushup: 'inchworm_pushup_complex',
  db_rotational_lunge_chop: 'lunge_chop_rotational',
  db_rotational_gorilla_row: 'gorilla_row_rotational',
  db_single_arm_rear_delt_row: 'rear_delt_sweep_parabolic',
  db_rear_delt_fly: 'rear_delt_reverse_fly',
  db_high_pull_cuban_rotation: 'row_high_pull_cuban',
  db_dumbbell_shrug_burnout: 'shrug_burnout',
  db_quadruped_external_rotation: 'quadruped_horizontal_fly',
  db_manmaker: 'fullbody_metcon_burpee',
  bw_burpee: 'fullbody_metcon_burpee',
  bw_squat_thrust: 'fullbody_metcon_burpee',
  bw_jumping_jack: 'cardio_plyo_rebound',
  bw_jump_rope: 'cardio_plyo_rebound',
  bw_high_knees: 'cardio_running_drill',
  bw_skater_jumps: 'cardio_lateral_agility',
  bw_lateral_shuffle: 'cardio_lateral_agility',
  bw_plank_jacks: 'core_dynamic_climber',
});

export const EXERCISE_ANGLE_VECTOR_MAP: Readonly<Record<string, string>> = Object.freeze({
  bb_bent_over_row: 'pull_hinge_unsupported_back',
  bb_pendlay_row: 'pull_hinge_unsupported_back',
  kb_gorilla_row: 'pull_hinge_unsupported_back',
  db_rotational_gorilla_row: 'pull_hinge_unsupported_back',
  db_gorilla_row_to_clean: 'pull_hinge_unsupported_back',
  db_renegade_row: 'pull_hinge_unsupported_back',
  db_chest_supported_row: 'pull_horiz_supported_back',
  mach_cable_row: 'pull_horiz_supported_back',
  bw_inverted_row: 'pull_horiz_supported_back',
  db_saw_row: 'pull_horiz_supported_back',
  bw_pullup: 'pull_vertical_back',
  bw_chinup: 'pull_vertical_back',
  mach_lat_pulldown: 'pull_vertical_back',
  db_pullover: 'pull_overhead_lat_extension',
  db_pullover_to_halo: 'pull_overhead_lat_extension',
  mach_straight_arm_pulldown: 'pull_overhead_lat_extension',
  mach_face_pull: 'pull_high_face_cuban',
  db_single_arm_rear_delt_row: 'pull_rear_delt_external',
  db_rear_delt_fly: 'pull_rear_delt_external',
  db_high_pull_cuban_rotation: 'pull_high_face_cuban',
  db_quadruped_external_rotation: 'pull_quadruped_rear_fly',
  kb_halo: 'shoulder_halo_mobility',
  db_bench_press: 'push_horiz_flat_chest',
  bb_bench_press: 'push_horiz_flat_chest',
  db_floor_press: 'push_horiz_flat_chest',
  bw_pushup: 'push_horiz_flat_chest',
  db_floor_press_to_bridge: 'push_horiz_flat_chest',
  db_incline_press: 'push_incline_upper_chest',
  bb_incline_bench: 'push_incline_upper_chest',
  bw_decline_pushup: 'push_incline_upper_chest',
  mach_cable_crossover: 'push_chest_fly_adduction',
  mach_pec_deck: 'push_pec_deck_iso',
  bw_dips: 'push_dip_lower_chest',
  db_overhead_press: 'push_vertical_shoulder',
  db_standing_overhead_press: 'push_vertical_shoulder',
  db_arnold_press: 'push_vertical_shoulder',
  bb_overhead_press: 'push_vertical_shoulder',
  kb_press: 'push_vertical_shoulder',
  db_push_press: 'push_vertical_shoulder',
  bb_push_press: 'push_vertical_shoulder',
  kneeling_plate_front_raise: 'push_front_raise_shoulder',
  db_lateral_raise: 'push_lateral_shoulder',
  mach_cable_lateral: 'push_lateral_shoulder',
  db_step_back_lunge_to_knee_drive: 'lunge_overhead_press_complex',
  db_lunge_to_curl_press: 'lunge_overhead_press_complex',
  db_swing: 'ballistic_swing_hinge',
  kb_swing: 'ballistic_swing_hinge',
  db_swing_to_goblet_squat: 'ballistic_swing_hinge',
});

const SINGLE_PER_SESSION_ANGLES = new Set([
  'pull_hinge_unsupported_back',
  'pull_horiz_supported_back',
  'pull_vertical_back',
  'pull_overhead_lat_extension',
  'lunge_overhead_press_complex',
  'ballistic_swing_hinge',
  'push_horiz_flat_chest',
  'push_incline_upper_chest',
  'push_vertical_shoulder',
  'push_lateral_shoulder',
]);

interface TimingGroupSpec {
  ids: readonly string[];
  group: string;
  mode: MetricMode;
  repSec: number;
  sideMultiplier: number;
  defaultReps: number;
  setupSec: number;
}

export const EXERCISE_TIMING_GROUP_SPECS: readonly TimingGroupSpec[] = [
  { ids: ['kb_turkish_getup'], group: 'Çok Aşamalı Kalkış', mode: 'reps', repSec: 15, sideMultiplier: 2, defaultReps: 12, setupSec: 10 },
  { ids: ['db_manmaker', 'bw_inchworm_to_pushup', 'db_renegade_pushup', 'db_bear_plank_pull_walkout'], group: '4 Fazlı Kompleks', mode: 'reps', repSec: 7.5, sideMultiplier: 1, defaultReps: 12, setupSec: 8 },
  { ids: ['db_clean_squat_press'], group: '3 Fazlı Kompleks', mode: 'reps', repSec: 6.5, sideMultiplier: 1, defaultReps: 12, setupSec: 8 },
  { ids: ['db_gorilla_row_to_clean', 'db_high_pull_cuban_rotation', 'db_pullover_to_halo', 'bear_crawl_pull_through'], group: '3 Fazlı Kompleks', mode: 'reps', repSec: 6.0, sideMultiplier: 1, defaultReps: 12, setupSec: 8 },
  { ids: ['db_lunge_to_curl_press', 'db_step_back_lunge_to_knee_drive', 'db_seesaw_lunge', 'db_rotational_lunge_chop'], group: '3 Fazlı Tek Taraflı Kompleks', mode: 'reps', repSec: 5.5, sideMultiplier: 2, defaultReps: 12, setupSec: 8 },
  { ids: ['bw_burpee'], group: '2 Fazlı Akış Kompleksi', mode: 'reps', repSec: 4.5, sideMultiplier: 1, defaultReps: 12, setupSec: 7 },
  { ids: ['db_floor_press_to_bridge', 'db_rdl_to_high_pull', 'db_swing_to_goblet_squat', 'db_clean_and_press', 'db_plate_squat_halo'], group: '2 Fazlı Akış Kompleksi', mode: 'reps', repSec: 5.0, sideMultiplier: 1, defaultReps: 12, setupSec: 7 },
  { ids: ['db_thruster', 'kb_thruster', 'bb_thruster', 'bb_landmine_squat_press'], group: 'Patlayıcı Hibrit İtiş', mode: 'reps', repSec: 4.2, sideMultiplier: 1, defaultReps: 12, setupSec: 10 },
  { ids: ['step_up_press', 'lunge_with_twist', 'half_kneeling_plate_chop'], group: 'Tek Taraflı Hibrit', mode: 'reps', repSec: 3.8, sideMultiplier: 2, defaultReps: 12, setupSec: 8 },
  { ids: ['bb_back_squat', 'bb_front_squat', 'bb_zercher_squat', 'bb_deadlift', 'bb_rdl'], group: 'Barbell Ağır Bileşik', mode: 'reps', repSec: 4.0, sideMultiplier: 1, defaultReps: 12, setupSec: 12 },
  { ids: ['bb_push_press', 'bb_hang_power_clean'], group: 'Barbell Ağır Bileşik', mode: 'reps', repSec: 3.5, sideMultiplier: 1, defaultReps: 12, setupSec: 12 },
  { ids: ['bb_hip_thrust', 'bb_bench_press', 'bb_incline_bench', 'bb_close_grip_bench', 'bb_overhead_press', 'bb_bent_over_row', 'bb_pendlay_row'], group: 'Barbell Ağır Bileşik', mode: 'reps', repSec: 3.8, sideMultiplier: 1, defaultReps: 12, setupSec: 12 },
  { ids: ['db_bench_press', 'db_incline_press', 'db_floor_press', 'db_overhead_press', 'db_standing_overhead_press'], group: 'Dambıl/KB Bileşik', mode: 'reps', repSec: 3.5, sideMultiplier: 1, defaultReps: 12, setupSec: 10 },
  { ids: ['db_arnold_press', 'db_front_squat', 'db_rdl'], group: 'Dambıl/KB Bileşik', mode: 'reps', repSec: 3.8, sideMultiplier: 1, defaultReps: 12, setupSec: 9 },
  { ids: ['db_glute_bridge_chest_press', 'db_push_press', 'db_goblet_squat', 'kb_goblet_squat', 'db_chest_supported_row', 'db_pullover'], group: 'Dambıl/KB Bileşik', mode: 'reps', repSec: 3.5, sideMultiplier: 1, defaultReps: 12, setupSec: 9 },
  { ids: ['mach_lat_pulldown', 'mach_cable_row', 'mach_leg_press', 'mach_decline_cable_press', 'mach_decline_chest_press'], group: 'Makine/Kablo Bileşik', mode: 'reps', repSec: 3.5, sideMultiplier: 1, defaultReps: 12, setupSec: 8 },
  { ids: ['bw_pullup', 'bw_chinup', 'bw_dips', 'bw_hyperextension'], group: 'Vücut Ağırlığı Bileşik', mode: 'reps', repSec: 3.5, sideMultiplier: 1, defaultReps: 12, setupSec: 6 },
  { ids: ['bw_pushup', 'bw_decline_pushup', 'bw_air_squat'], group: 'Vücut Ağırlığı Bileşik', mode: 'reps', repSec: 2.8, sideMultiplier: 1, defaultReps: 12, setupSec: 6 },
  { ids: ['bw_inverted_row', 'bw_diamond_pushup', 'bw_bench_dips', 'bw_glute_bridge'], group: 'Vücut Ağırlığı Bileşik', mode: 'reps', repSec: 3.2, sideMultiplier: 1, defaultReps: 12, setupSec: 6 },
  { ids: ['rb_lat_pulldown', 'rb_seated_row', 'rb_chest_press', 'rb_good_morning', 'mb_banded_squat', 'mb_glute_bridge_abduction'], group: 'Bant Bileşik', mode: 'reps', repSec: 3.2, sideMultiplier: 1, defaultReps: 12, setupSec: 7 },
  { ids: ['db_bulgarian_squat', 'db_single_leg_rdl'], group: 'Tek Taraflı Bacak', mode: 'reps', repSec: 3.8, sideMultiplier: 2, defaultReps: 12, setupSec: 12 },
  { ids: ['db_reverse_lunge', 'db_walking_lunge'], group: 'Tek Taraflı Bacak', mode: 'reps', repSec: 3.5, sideMultiplier: 2, defaultReps: 12, setupSec: 12 },
  { ids: ['kb_windmill'], group: 'Tek Taraflı Üst/KB', mode: 'reps', repSec: 4.5, sideMultiplier: 2, defaultReps: 12, setupSec: 10 },
  { ids: ['db_saw_row'], group: 'Tek Taraflı Üst/KB', mode: 'reps', repSec: 3.0, sideMultiplier: 2, defaultReps: 12, setupSec: 10 },
  { ids: ['db_snatch'], group: 'Tek Taraflı Üst/KB', mode: 'reps', repSec: 2.8, sideMultiplier: 2, defaultReps: 12, setupSec: 13 },
  { ids: ['kb_clean'], group: 'Tek Taraflı Üst/KB', mode: 'reps', repSec: 2.8, sideMultiplier: 2, defaultReps: 12, setupSec: 12 },
  { ids: ['kb_half_snatch'], group: 'Tek Taraflı Üst/KB', mode: 'reps', repSec: 3.5, sideMultiplier: 2, defaultReps: 12, setupSec: 10 },
  { ids: ['kb_press', 'mach_cable_woodchopper'], group: 'Tek Taraflı Üst/KB', mode: 'reps', repSec: 3.2, sideMultiplier: 2, defaultReps: 12, setupSec: 10 },
  { ids: ['db_single_arm_rear_delt_row', 'db_quadruped_external_rotation', 'mach_single_arm_decline_cable_fly', 'mb_clamshell', 'mb_external_rotation', 'bw_cross_body_crunch', 'db_single_arm_straight_leg_toe_touch', 'db_cross_toe_touch'], group: 'Tek Taraflı İzolasyon/Core', mode: 'reps', repSec: 2.6, sideMultiplier: 2, defaultReps: 12, setupSec: 8 },
  { ids: ['kb_gorilla_row'], group: 'Sıralı Sağ-Sol Çekiş', mode: 'reps', repSec: 2.5, sideMultiplier: 1.5, defaultReps: 12, setupSec: 8 },
  { ids: ['db_renegade_row', 'db_rotational_gorilla_row', 'db_plank_pass_through'], group: 'Sıralı Sağ-Sol Çekiş', mode: 'reps', repSec: 3.5, sideMultiplier: 1.5, defaultReps: 12, setupSec: 8 },
  { ids: ['kb_halo'], group: 'Üst Vücut İzolasyon', mode: 'reps', repSec: 3.0, sideMultiplier: 2, defaultReps: 12, setupSec: 6 },
  { ids: ['db_incline_curl'], group: 'Üst Vücut İzolasyon', mode: 'reps', repSec: 3.0, sideMultiplier: 1, defaultReps: 12, setupSec: 6 },
  { ids: ['db_dumbbell_shrug_burnout'], group: 'Üst Vücut İzolasyon', mode: 'reps', repSec: 2.0, sideMultiplier: 1, defaultReps: 12, setupSec: 6 },
  { ids: ['db_lateral_raise', 'db_triceps_overhead', 'db_skullcrusher', 'db_hammer_curl', 'bb_biceps_curl', 'mach_face_pull', 'mach_cable_crossover', 'mach_pec_deck', 'mach_triceps_pushdown', 'mach_cable_biceps', 'mach_cable_lateral', 'mach_straight_arm_pulldown', 'kneeling_plate_front_raise', 'db_rear_delt_fly', 'rb_pull_apart', 'rb_bicep_curl', 'rb_triceps_pushdown'], group: 'Üst Vücut İzolasyon', mode: 'reps', repSec: 2.7, sideMultiplier: 1, defaultReps: 12, setupSec: 6 },
  { ids: ['bw_sissy_squat', 'db_lying_leg_curl'], group: 'Alt Vücut İzolasyon', mode: 'reps', repSec: 3.2, sideMultiplier: 1, defaultReps: 12, setupSec: 6 },
  { ids: ['mach_calf_raise', 'db_standing_calf_raise'], group: 'Alt Vücut İzolasyon', mode: 'reps', repSec: 2.4, sideMultiplier: 1, defaultReps: 12, setupSec: 6 },
  { ids: ['mach_leg_extension', 'mach_leg_curl', 'mb_monster_walk'], group: 'Alt Vücut İzolasyon', mode: 'reps', repSec: 2.8, sideMultiplier: 1, defaultReps: 12, setupSec: 6 },
  { ids: ['db_russian_twist'], group: 'Dinamik Core', mode: 'reps', repSec: 2.5, sideMultiplier: 1, defaultReps: 12, setupSec: 10 },
  { ids: ['bw_dead_bug', 'db_dead_bug', 'db_alternating_twist_situp', 'bw_hanging_knee_raise'], group: 'Dinamik Core', mode: 'reps', repSec: 3.0, sideMultiplier: 1, defaultReps: 12, setupSec: 5 },
  { ids: ['bw_bicycle_crunch', 'bw_heel_touches'], group: 'Dinamik Core', mode: 'reps', repSec: 2.0, sideMultiplier: 1, defaultReps: 12, setupSec: 5 },
  { ids: ['bw_reverse_crunch', 'bw_crunch', 'bw_v_up', 'bw_knee_touch_crunch', 'bw_tuck_crunch', 'bw_seated_leg_overs', 'bw_seated_oblique_knee_tucks', 'db_toe_touch_crunch', 'db_jackknife_toe_reach'], group: 'Dinamik Core', mode: 'reps', repSec: 2.5, sideMultiplier: 1, defaultReps: 12, setupSec: 5 },
  { ids: ['db_swing'], group: 'Balistik / Patlayıcı', mode: 'reps', repSec: 2.0, sideMultiplier: 1, defaultReps: 12, setupSec: 6 },
  { ids: ['kb_swing'], group: 'Balistik / Patlayıcı', mode: 'reps', repSec: 3.0, sideMultiplier: 1, defaultReps: 12, setupSec: 6 },
  { ids: ['bw_jump_squat'], group: 'Balistik / Patlayıcı', mode: 'reps', repSec: 2.2, sideMultiplier: 1, defaultReps: 12, setupSec: 6 },
  { ids: ['bw_squat_thrust'], group: 'Balistik / Patlayıcı', mode: 'reps', repSec: 2.8, sideMultiplier: 1, defaultReps: 12, setupSec: 6 },
  { ids: ['bw_skater_jumps', 'bw_lateral_shuffle'], group: 'Hızlı Kondisyon', mode: 'reps', repSec: 2.0, sideMultiplier: 1, defaultReps: 12, setupSec: 4 },
  { ids: ['bw_high_knees', 'bw_jump_rope'], group: 'Hızlı Kondisyon', mode: 'reps', repSec: 1.2, sideMultiplier: 1, defaultReps: 12, setupSec: 4 },
  { ids: ['bw_mountain_climber', 'bw_jumping_jack', 'bw_plank_jacks'], group: 'Hızlı Kondisyon', mode: 'reps', repSec: 1.5, sideMultiplier: 1, defaultReps: 12, setupSec: 4 },
  { ids: ['bw_plank'], group: 'Süreli / Taşıma', mode: 'time_sec', repSec: 1, sideMultiplier: 1, defaultReps: 45, setupSec: 5 },
  { ids: ['bw_hollow_body'], group: 'Süreli / Taşıma', mode: 'time_sec', repSec: 1, sideMultiplier: 1, defaultReps: 30, setupSec: 5 },
  { ids: ['db_farmers_walk'], group: 'Süreli / Taşıma', mode: 'time_sec', repSec: 1, sideMultiplier: 1, defaultReps: 40, setupSec: 8 },
  { ids: ['bw_side_plank', 'db_suitcase_carry', 'waiters_carry'], group: 'Süreli / Taşıma', mode: 'time_sec', repSec: 1, sideMultiplier: 2, defaultReps: 30, setupSec: 8 },
  { ids: ['cross_body_carry'], group: 'Süreli / Taşıma', mode: 'time_sec', repSec: 1, sideMultiplier: 2, defaultReps: 30, setupSec: 10 },
];

const EXERCISE_TIMING_LOOKUP_MAP: Record<string, ExerciseTimingSpec> = (() => {
  const map: Record<string, ExerciseTimingSpec> = {};
  for (const spec of EXERCISE_TIMING_GROUP_SPECS) {
    for (const id of spec.ids) {
      map[id] = {
        id,
        group: spec.group,
        mode: spec.mode,
        repSec: spec.repSec,
        sideMultiplier: spec.sideMultiplier,
        defaultReps: spec.defaultReps,
        setupSec: spec.setupSec,
        excludedFromDurationCalc: false,
      };
    }
  }
  return map;
})();

function formatMainMusclesTextLocal(arr: unknown): string {
  const keys = normalizeMainMuscleList(arr);
  return keys.map((k) => LIB_MAIN_MUSCLE_LABELS[k] || k).join(', ');
}

function getSubKeyMainMuscle(subKey: unknown): MainMuscleKey | null {
  const sk = String(subKey || '').trim().toLowerCase();
  if (!sk) return null;
  if (sk.startsWith('chest')) return 'chest';
  if (sk.startsWith('back') || sk === 'traps') return 'back';
  if (sk.startsWith('shoulders')) return 'shoulders';
  if (sk.startsWith('biceps') || sk === 'brachialis') return 'biceps';
  if (sk.startsWith('triceps')) return 'triceps';
  if (sk.startsWith('legs_quad')) return 'quads';
  if (sk.startsWith('legs_ham')) return 'hamstrings';
  if (sk.startsWith('legs_glutes')) return 'glutes';
  if (sk.startsWith('core')) return 'core';
  if (sk.startsWith('calves') || sk === 'legs_calves') return 'calves';
  return null;
}

function findDbByIdOrName(
  ex: BiomechExerciseLike | string | null | undefined,
  catalog: readonly CatalogExercise[]
): CatalogExercise | null {
  if (!ex) return null;
  if (typeof ex === 'string') {
    const clean = ex.trim();
    return catalog.find((e) => e.id === clean || normSearchText(e.name) === normSearchText(clean)) ?? null;
  }
  const id = ex.id || ex.exId || '';
  if (id) {
    const byId = catalog.find((e) => e && e.id === id);
    if (byId) return byId;
  }
  if (ex.name) {
    const nq = normSearchText(ex.name);
    return catalog.find((e) => e && normSearchText(e.name) === nq) ?? null;
  }
  return null;
}

export function normalizeLegacyWorkoutStyle(rawStyle: unknown): WorkoutStyle {
  const s = String(rawStyle || '').trim();
  if (!s) return 'superset';
  const pacedMatch = s.match(/^[a-z]+_(strength|hypertrophy|conditioning)$/i);
  if (pacedMatch) {
    return (`paced_${pacedMatch[1]!.toLowerCase()}`) as WorkoutStyle;
  }
  if (s === 'paced' || (/^em/i.test(s) && /om$/i.test(s) && s.length === 4)) {
    return 'paced';
  }
  return s as WorkoutStyle;
}

export function getRepAndRestScheme(goal: string, rawStyle: unknown): RepAndRestScheme {
  const style = normalizeLegacyWorkoutStyle(rawStyle);
  if (style === 'paced_strength') {
    return { sets: 4, reps: '1 - 3', rest: 45, straightRest: 45, supersetRest: 45 };
  }
  if (style === 'paced_hypertrophy') {
    return { sets: 4, reps: '6 - 10', rest: 30, straightRest: 30, supersetRest: 30 };
  }
  if (style === 'paced_conditioning' || style === 'paced') {
    return { sets: 4, reps: '10 - 12', rest: 25, straightRest: 25, supersetRest: 25 };
  }
  if (goal === 'strength') {
    return { sets: 4, reps: '4 - 6', rest: 90, straightRest: 90, supersetRest: 60 };
  }
  if (goal === 'endurance') {
    return { sets: 3, reps: '12 - 15', rest: 30, straightRest: 45, supersetRest: 30 };
  }
  if (style === 'superset') {
    return { sets: 3, reps: '12', rest: 60, straightRest: 90, supersetRest: 45 };
  }
  if (style === 'superset_light') {
    return { sets: 3, reps: '12', rest: 75, straightRest: 90, supersetRest: 45 };
  }
  if (style === 'superset_intense') {
    return { sets: 3, reps: '12', rest: 45, straightRest: 60, supersetRest: 45 };
  }
  if (style === 'complex' || style === 'flow') {
    return { sets: 4, reps: '6 - 8', rest: 90, straightRest: 90, supersetRest: 0 };
  }
  return { sets: 3, reps: '12', rest: 75, straightRest: 75, supersetRest: 60 };
}

export function getExerciseAnatomy(
  ex: BiomechExerciseLike | null | undefined,
  catalog: readonly CatalogExercise[] = getBaseExercises()
): ResolvedExerciseAnatomy {
  if (!ex) return { primary: 'Kas Grubu', secondary: '', subKey: '' };
  const id = ex.id || ex.exId || '';
  const dbEx = id ? (catalog.find((e) => e && e.id === id) ?? null) : null;
  const src = Number(ex.adminEditedAt) > 0 ? ex : (dbEx ?? ex);
  const baseAnat: ExerciseAnatomyEntry | null = id ? (EXERCISE_ANATOMY_MAP[id] ?? null) : null;

  if (src && Number(src.adminEditedAt) > 0) {
    const pMain = normalizeMainMuscleList(src.primaryMuscles);
    const pSet = new Set<string>(pMain);
    const sMain = normalizeMainMuscleList(src.secondaryMuscles).filter((k) => !pSet.has(k));
    const sSet = new Set<string>(sMain);
    const allExistingSubKeys: string[] = [];
    if (baseAnat) {
      for (const sk of baseAnat.primarySubKeys ?? []) {
        if (sk && !allExistingSubKeys.includes(sk)) allExistingSubKeys.push(sk);
      }
      for (const sk of baseAnat.secondarySubKeys ?? []) {
        if (sk && !allExistingSubKeys.includes(sk)) allExistingSubKeys.push(sk);
      }
    }
    const keptPrimarySubKeys = allExistingSubKeys.filter((sk) => {
      const m = getSubKeyMainMuscle(sk);
      return m ? pSet.has(m) : false;
    });
    const keptPriSet = new Set(keptPrimarySubKeys);
    const keptSecondarySubKeys = allExistingSubKeys.filter((sk) => {
      const m = getSubKeyMainMuscle(sk);
      return !keptPriSet.has(sk) && Boolean(m && sSet.has(m));
    });
    return {
      ...(baseAnat ?? {}),
      primary: formatMainMusclesTextLocal(pMain) || 'Kas Grubu',
      secondary: formatMainMusclesTextLocal(sMain),
      subKey: keptPrimarySubKeys[0] || pMain[0] || 'general',
      primarySubKeys: keptPrimarySubKeys,
      secondarySubKeys: keptSecondarySubKeys,
      allSubKeys: keptPrimarySubKeys.slice(),
    };
  }

  if (baseAnat) {
    return {
      ...baseAnat,
      primarySubKeys: baseAnat.primarySubKeys ? [...baseAnat.primarySubKeys] : undefined,
      secondarySubKeys: baseAnat.secondarySubKeys ? [...baseAnat.secondarySubKeys] : undefined,
      allSubKeys: baseAnat.allSubKeys ? [...baseAnat.allSubKeys] : undefined,
    };
  }

  const pNames = (ex.primaryMuscles || [])
    .map((m) => LIB_MAIN_MUSCLE_LABELS[normalizeMainMuscleKey(m) || ''] || m)
    .join(', ');
  const sNames = (ex.secondaryMuscles || [])
    .map((m) => LIB_MAIN_MUSCLE_LABELS[normalizeMainMuscleKey(m) || ''] || m)
    .join(', ');
  return {
    primary: pNames || ex.muscle || 'Kas Grubu',
    secondary: sNames || '',
    subKey: (ex.primaryMuscles && ex.primaryMuscles[0]) || 'general',
  };
}

export function getExerciseMovementFamily(ex: BiomechExerciseLike | null | undefined): string {
  if (!ex) return '';
  const id = ex.id || ex.exId || '';
  return EXERCISE_MOVEMENT_FAMILY_MAP[id] ?? id;
}

export function getExerciseMediaId(ex: BiomechExerciseLike | null | undefined): string {
  if (!ex) return '';
  const id = ex.id || ex.exId || '';
  return OPENGYM_MEDIA_ID_MAP[id] ?? '';
}

export function getExerciseCoveredSubKeys(
  ex: BiomechExerciseLike | null | undefined,
  catalog: readonly CatalogExercise[] = getBaseExercises()
): string[] {
  const anat = getExerciseAnatomy(ex, catalog);
  if (Array.isArray(anat.allSubKeys) && anat.allSubKeys.length > 0) {
    return anat.allSubKeys;
  }
  return anat.subKey ? [anat.subKey] : [];
}

export function getExerciseAngleVector(ex: BiomechExerciseLike | null | undefined): string {
  if (!ex) return '';
  const id = ex.id || ex.exId || '';
  return EXERCISE_ANGLE_VECTOR_MAP[id] ?? (getExerciseMovementFamily(ex) || id);
}

export function getExercisePrimaryMuscleKeys(
  ex: BiomechExerciseLike | null | undefined,
  catalog: readonly CatalogExercise[] = getBaseExercises()
): string[] {
  if (!ex) return [];
  const anat = getExerciseAnatomy(ex, catalog);
  if (Array.isArray(anat.primarySubKeys) && anat.primarySubKeys.length > 0) {
    const mapped = new Set<string>();
    for (const k of anat.primarySubKeys) {
      if (k === 'traps') mapped.add('traps');
      mapped.add(SUB31_BROAD_LOOKUP[k] ?? k);
    }
    return Array.from(mapped);
  }
  const rawPrimaryText =
    Number(ex.adminEditedAt) > 0
      ? anat.primary || ex.muscle || ''
      : `${ex.muscle || ''} ${anat.primary || ''}`;
  const pText = rawPrimaryText.toLocaleLowerCase('tr-TR');
  const keys = new Set<string>();

  if (/kanat|latissimus|sırt geniş/.test(pText)) keys.add('back_lats');
  if (/orta sırt|kürek|rhomboid|sırt kalın/.test(pText)) keys.add('back_mid');
  if (/trapez|üst sırt|boyun kökü/.test(pText)) keys.add('traps');
  if (/arka omuz|posterior deltoid/.test(pText)) keys.add('shoulders_rear');
  if (/yan omuz|lateral deltoid/.test(pText)) keys.add('shoulders_side');
  if (/ön omuz|anterior deltoid/.test(pText)) keys.add('shoulders_front');
  if (/orta göğüs|iç göğüs/.test(pText)) keys.add('chest_mid');
  if (/üst göğüs/.test(pText)) keys.add('chest_upper');
  if (/alt göğüs/.test(pText)) keys.add('chest_lower');
  if (/biceps|pazı|dış kol/.test(pText)) keys.add('biceps');
  if (/(?:triceps|arka kol)[^,.;]*(?:iç|uzun)|(?:iç|uzun)[^,.;]*(?:triceps|arka kol)/.test(pText)) {
    keys.add('triceps_long');
  }
  if (/triceps dış|triceps alt|yan baş/.test(pText) || (/triceps|arka kol/.test(pText) && !/iç|uzun/.test(pText))) {
    keys.add('triceps_lateral');
  }
  if (/ön bacak|quad/.test(pText)) keys.add('legs_quad');
  if (/arka bacak|hamstring/.test(pText)) keys.add('legs_hamstrings');
  if (/kalça|glute/.test(pText)) keys.add('legs_glutes');
  if (/kalf|baldır/.test(pText)) keys.add('legs_calves');
  if (/ön karın|alt karın|derin iç karın|korse/.test(pText)) keys.add('core_front');
  if (/yan karın|oblik|simit|dönüş/.test(pText)) keys.add('core_obliques');

  if (!Array.from(keys).some((k) => k.startsWith('chest_')) && /\bgöğüs\b|chest|pectoral/.test(pText)) {
    keys.add('chest_mid');
  }
  if (!Array.from(keys).some((k) => k.startsWith('shoulders_')) && /\bomuz\b|deltoid/.test(pText)) {
    keys.add('shoulders_front');
  }
  if (!Array.from(keys).some((k) => k.startsWith('back_')) && /\bsırt\b/.test(pText)) {
    keys.add('back_mid');
  }
  if (!Array.from(keys).some((k) => k.startsWith('core_')) && /\bkarın\b|\bcore\b|merkez/.test(pText)) {
    keys.add('core_front');
  }
  if (keys.size === 0 && anat.subKey) {
    keys.add(anat.subKey);
  }
  return Array.from(keys);
}

export function calculateExerciseMuscleOverlap(
  exA: BiomechExerciseLike | null | undefined,
  exB: BiomechExerciseLike | null | undefined,
  catalog: readonly CatalogExercise[] = getBaseExercises()
) {
  if (!exA || !exB) {
    return {
      primaryOverlap: 0,
      totalOverlap: 0,
      sameAngle: false,
      angleVector: '',
      bothUnsupportedBackRow: false,
    };
  }
  const primA = getExercisePrimaryMuscleKeys(exA, catalog);
  const primB = getExercisePrimaryMuscleKeys(exB, catalog);
  let primInter = 0;
  for (const k of primA) {
    if (primB.includes(k)) primInter++;
  }
  const minPrimLen = Math.min(primA.length, primB.length);
  const maxPrimLen = Math.max(primA.length, primB.length);
  const containment = minPrimLen > 0 ? primInter / minPrimLen : 0;
  const jaccard =
    primA.length + primB.length - primInter > 0
      ? primInter / (primA.length + primB.length - primInter)
      : 0;
  const primaryOverlap = maxPrimLen > 0 ? containment * 0.6 + jaccard * 0.4 : 0;

  const allA = getExerciseCoveredSubKeys(exA, catalog);
  const allB = getExerciseCoveredSubKeys(exB, catalog);
  let allInter = 0;
  for (const k of allA) {
    if (allB.includes(k)) allInter++;
  }
  const totalUnion = new Set([...allA, ...allB]).size;
  const totalOverlap = totalUnion > 0 ? allInter / totalUnion : 0;

  const vecA = getExerciseAngleVector(exA);
  const vecB = getExerciseAngleVector(exB);
  const sameAngle = Boolean(vecA && vecB && vecA === vecB);
  const bothUnsupportedBackRow =
    vecA === 'pull_hinge_unsupported_back' && vecB === 'pull_hinge_unsupported_back';

  return {
    primaryOverlap,
    totalOverlap,
    sameAngle,
    angleVector: sameAngle ? vecA : '',
    bothUnsupportedBackRow,
  };
}

export function hasBiomechAngleAndMuscleConflict(
  candidateEx: BiomechExerciseLike | null | undefined,
  existingList: readonly BiomechExerciseLike[],
  catalog: readonly CatalogExercise[] = getBaseExercises()
): boolean {
  if (!candidateEx || !Array.isArray(existingList) || existingList.length === 0) return false;
  for (const other of existingList) {
    if (!other || other.id === candidateEx.id) continue;
    const ov = calculateExerciseMuscleOverlap(candidateEx, other, catalog);
    if (ov.bothUnsupportedBackRow) return true;
    if (ov.sameAngle && SINGLE_PER_SESSION_ANGLES.has(ov.angleVector)) return true;
    if (ov.sameAngle && ov.primaryOverlap >= 0.7) return true;
  }
  return false;
}

export function getEffectiveExerciseCategory(ex: BiomechExerciseLike | null | undefined): string {
  if (!ex) return '';
  if (ex.id === 'db_lying_leg_curl') return 'legs_hinge';
  if (ex.id === 'db_standing_calf_raise' || ex.id === 'bw_sissy_squat') return 'legs_quad';
  return ex.category || '';
}

export function isExerciseEquipmentAvailable(
  ex: BiomechExerciseLike | null | undefined,
  allowedList: readonly string[] = ALL_EQUIPMENT_KEYS
): boolean {
  if (!ex) return false;
  const reqs = getExerciseRequiredEquipments(ex);
  if (reqs.length === 0) return true;
  return reqs.every((r) => allowedList.includes(r));
}

export function isExerciseFunctionalCategory(
  ex: BiomechExerciseLike | null | undefined,
  catalog: readonly CatalogExercise[] = getBaseExercises()
): boolean {
  if (!ex) return false;
  if (isFunctionalFitnessExercise(ex, catalog)) return true;
  const eq = String(ex.equipment || '').toLowerCase();
  const cat = String(ex.category || '').toLowerCase();
  const name = String(ex.name || '').toLowerCase();
  const tags = Array.isArray(ex.tags) ? ex.tags.map((t) => String(t).toLowerCase()) : [];

  if (eq === 'kettlebell') return true;
  if (cat === 'conditioning') return true;
  if (tags.includes('conditioning') || tags.includes('power') || tags.includes('mobility')) return true;
  if (
    name.includes('swing') ||
    name.includes('snatch') ||
    name.includes('clean') ||
    name.includes('turkish') ||
    name.includes('carry') ||
    name.includes('crawl') ||
    name.includes('manmaker') ||
    name.includes('burpee') ||
    name.includes('thruster') ||
    name.includes('woodchopper') ||
    name.includes('renegade') ||
    name.includes('twist')
  ) {
    return true;
  }
  return false;
}

export function getExerciseDifficultyLevel(
  exOrId: BiomechExerciseLike | string | null | undefined,
  catalog: readonly CatalogExercise[] = getBaseExercises()
): 'beginner' | 'intermediate' | 'advanced' {
  const ex: Partial<BiomechExerciseLike> =
    typeof exOrId === 'string'
      ? (catalog.find((e) => e.id === exOrId) ?? { id: exOrId })
      : (exOrId ?? {});
  const explicit = String((ex as BiomechExerciseLike).difficulty || (ex as BiomechExerciseLike).level || '')
    .toLowerCase()
    .trim();
  if (explicit === 'beginner' || explicit === 'intermediate' || explicit === 'advanced') {
    return explicit;
  }
  const id = String(ex.id || '').toLowerCase();
  if (
    ex.isComplex === true ||
    /(snatch|clean|turkish_getup|pistol|burpee|windmill|gorilla_row|single_leg_rdl|bulgarian|dragon|handstand|thruster|bb_deadlift|bb_back_squat|bw_dips|bw_pullup|bw_diamond_pushup)/.test(
      id
    )
  ) {
    return 'advanced';
  }
  if (
    ex.equipment === 'machine' ||
    ex.equipment === 'resistance_band' ||
    ex.equipment === 'mini_band' ||
    /^(bw_air_squat|bw_classic_pushup|bw_incline_pushup|bw_hip_bridge|bw_plank|bw_superman_pull|bw_prone_y_raise|db_goblet_squat|db_biceps_curl|db_hammer_curl|db_lateral_raise|db_bench_press|db_chest_supported_row|db_triceps_kickback|db_calf_raise|cond_walking|cond_indoor_row)$/.test(
      id
    )
  ) {
    return 'beginner';
  }
  return 'intermediate';
}

export function getExerciseFatigueLoad(
  exOrId: BiomechExerciseLike | string | null | undefined,
  catalog: readonly CatalogExercise[] = getBaseExercises()
): 'high' | 'medium' | 'low' {
  const ex: Partial<BiomechExerciseLike> =
    typeof exOrId === 'string'
      ? (catalog.find((e) => e.id === exOrId) ?? { id: exOrId })
      : (exOrId ?? {});
  const id = String(ex.id || (ex as BiomechExerciseLike).exId || '').toLowerCase();
  if (
    ex.isComplex === true ||
    /(bb_deadlift|bb_back_squat|bb_bench_press|bb_incline_bench|bb_overhead|bb_bent_over_row|bb_pendlay_row|snatch|clean|thruster|turkish_getup|pistol|burpee|windmill|gorilla_row|single_leg_rdl|bulgarian|handstand|bw_dips|bw_pullup|bw_diamond_pushup|db_overhead_press|db_standing_overhead_press|db_arnold_press|kb_press|kb_swing|db_swing|db_manmaker|db_rdl)/.test(
      id
    )
  ) {
    return 'high';
  }
  if (
    ex.mechanic === 'isolation' ||
    ex.equipment === 'resistance_band' ||
    ex.equipment === 'mini_band' ||
    /^(bw_plank|bw_side_plank|bw_hollow_body|bw_hip_bridge|bw_incline_pushup|bw_prone_y_raise|mach_face_pull|db_lateral_raise|db_rear_delt_fly|db_biceps_curl|db_hammer_curl|db_triceps_kickback|db_calf_raise|mach_pec_deck|mach_cable_crossover|mach_leg_extension|mach_leg_curl)$/.test(
      id
    )
  ) {
    return 'low';
  }
  return 'medium';
}

export function getExerciseBiomechOrderProfile(
  ex: BiomechExerciseLike | null | undefined,
  catalog: readonly CatalogExercise[] = getBaseExercises()
): BiomechOrderProfile {
  if (!ex) {
    return {
      tier: 3,
      subPriority: 40,
      majorGroup: 'other',
      axialLoad: 0,
      gripLoad: 0,
      posture: 'standing',
      stationGroup: 'free_db_kb',
      metricMode: 'reps',
      isCardioLike: false,
      isBurnout: false,
      isUnilateral: false,
      isPower: false,
    };
  }

  const idLow = String(ex.id || ex.exId || '').toLowerCase();
  const nameLow = String(ex.name || '').toLowerCase();
  const eq = String(ex.equipment || 'bodyweight').toLowerCase();
  const fam = getExerciseMovementFamily(ex);
  const effCat = getEffectiveExerciseCategory(ex);
  const pk = getExercisePrimaryMuscleKeys(ex, catalog);
  const metricMode = getExerciseMetricMode(ex, catalog);

  const isBurnout = Boolean(
    ex.isBurnout || /burnout|t[üu]keni[şs]|shrug_burnout/i.test(`${idLow} ${nameLow}`)
  );
  const isStrengthMovementName =
    /lunge|squat|press|row|deadlift|rdl|curl|raise|fly|bridge|thrust|extension|pullup|chinup|pulldown|dips|pushup/.test(
      idLow
    );
  const isCardioLike =
    effCat === 'conditioning' ||
    effCat === 'cardio' ||
    ex.category === 'conditioning' ||
    ex.category === 'cardio' ||
    /^cond_|jumping_jack|high_knees|mountain_climber|skater_hops|skater_jumps|lateral_shuffle|squat_thrust|burpee|jump_rope|plank_jacks/.test(
      idLow
    ) ||
    (!isStrengthMovementName && /\b(walking|running)\b/.test(idLow.replace(/_/g, ' ')));

  const isCore =
    !isCardioLike &&
    (effCat === 'core' ||
      ex.category === 'core' ||
      fam === 'loaded_carry' ||
      /plank|hollow_body|dead_bug|crunch|leg_overs|knee_tucks|heel_touches|russian_twist|woodchopper|plate_chop|plate_twist|toe_touch|toe_reach|twist_situp|bear_plank|windmill|turkish_getup|hanging_knee|hanging_leg/.test(
        idLow
      ) ||
      (pk.length > 0 && pk.every((k) => k.startsWith('core_'))));

  const isUnilateral =
    /single_arm|single_leg|one_arm|unilateral|bulgarian|lunge|split_squat|saw_row|suitcase|step_up|windmill|turkish|seesaw/.test(
      idLow
    );
  const isPower =
    /hang_power_clean|power_clean|clean_and_press|split_clean_push_press|hang_clean_to_squat|snatch|push_press|bb_thruster|kb_thruster|db_thruster/.test(
      idLow
    );
  const isChestBridgePress = idLow === 'db_glute_bridge_chest_press';
  const isPulloverIso = idLow === 'db_pullover';
  const isFacePull = idLow === 'mach_face_pull' || idLow === 'rb_face_pull';

  let majorGroup = 'other';
  if (isCardioLike) majorGroup = 'cardio';
  else if (isChestBridgePress) majorGroup = 'chest';
  else if (isCore && fam !== 'loaded_carry') majorGroup = 'core';
  else if (fam === 'loaded_carry') majorGroup = 'carry';
  else if (pk.some((k) => k.startsWith('chest_'))) majorGroup = 'chest';
  else if (pk.some((k) => k === 'back_lats' || k === 'back_mid')) majorGroup = 'back';
  else if (pk.some((k) => k.startsWith('legs_quad'))) majorGroup = 'legs_quad';
  else if (pk.some((k) => k.startsWith('legs_ham'))) majorGroup = 'legs_hinge';
  else if (pk.some((k) => k.startsWith('legs_glute'))) majorGroup = 'legs_glute';
  else if (pk.some((k) => k.startsWith('calves') || k.startsWith('legs_calv'))) majorGroup = 'calves';
  else if (pk.some((k) => k.startsWith('shoulders_'))) majorGroup = 'shoulders';
  else if (pk.some((k) => k === 'biceps' || k.startsWith('biceps') || k === 'brachialis')) majorGroup = 'biceps';
  else if (pk.some((k) => k.startsWith('triceps_'))) majorGroup = 'triceps';
  else if (pk.some((k) => k === 'traps')) majorGroup = 'traps';
  else if (effCat === 'push') majorGroup = 'chest';
  else if (effCat === 'pull') majorGroup = 'back';
  else if (effCat === 'legs_quad') majorGroup = 'legs_quad';
  else if (effCat === 'legs_hinge') majorGroup = 'legs_hinge';
  else if (effCat === 'core') majorGroup = 'core';

  let axialLoad = 0;
  if (
    idLow === 'db_chest_supported_row' ||
    idLow === 'mach_cable_row' ||
    idLow === 'rb_seated_row' ||
    idLow === 'bw_hip_bridge' ||
    idLow === 'bw_glute_bridge' ||
    idLow === 'bb_hip_thrust' ||
    isChestBridgePress ||
    isPulloverIso
  ) {
    axialLoad = 0;
  } else if (
    /deadlift|rdl|bent_over_row|pendlay_row|gorilla_row|zercher_squat|back_squat|good_morning|bb_overhead_press|bb_push_press|bb_thruster|kb_turkish_getup|kb_windmill|swing|snatch|hang_power_clean/.test(
      idLow
    ) ||
    fam === 'barbell_hinge_row' ||
    fam === 'hip_hinge_rdl_deadlift' ||
    fam === 'ballistic_hip_hinge'
  ) {
    axialLoad = idLow === 'db_single_leg_rdl' ? 1 : 2;
  } else if (
    /front_squat|goblet_squat|bulgarian_squat|db_overhead_press|db_standing_overhead_press|db_push_press|db_thruster|kb_thruster|db_clean_and_press|db_split_clean_push_press|db_hang_clean_to_squat|db_arnold_press|kb_press|bb_landmine_squat_press|mb_banded_squat|db_plate_squat_halo|kb_clean/.test(
      idLow
    ) ||
    fam === 'loaded_carry'
  ) {
    axialLoad = 1;
  }

  let gripLoad = 0;
  if (eq === 'bodyweight' && !/pullup|chinup|hanging|inverted_row/.test(idLow)) {
    gripLoad = 0;
  } else if (
    eq === 'machine' &&
    /leg_press|leg_extension|leg_curl|pec_deck|calf|abductor|adductor|decline_chest_press/.test(idLow)
  ) {
    gripLoad = 0;
  } else if (
    /farmers_walk|suitcase_carry|waiters_carry|cross_body_carry|deadlift|rdl|pullup|chinup|hanging_knee|hanging_leg|bent_over_row|pendlay_row|gorilla_row|saw_row|shrug|clean|snatch|swing|manmaker|renegade/.test(
      idLow
    )
  ) {
    gripLoad = 2;
  } else if (
    /row|lat_pulldown|pulldown|lunge|bulgarian|split_squat|curl|carry|face_pull/.test(idLow) &&
    eq !== 'bodyweight'
  ) {
    gripLoad = 1;
  }

  let posture: BiomechPosture = 'standing';
  if (
    /bench_press|incline_bench|incline_press|close_grip_bench|skullcrusher|pec_deck|pullover|floor_press|glute_bridge|hip_bridge|hip_thrust|dead_bug|hollow_body|crunch|leg_raise|toe_touch|russian_twist|heel_touches|leg_overs|knee_tucks|twist_situp|toe_reach|incline_curl/.test(
      idLow
    ) ||
    isChestBridgePress
  ) {
    posture = 'floor_supine';
  } else if (
    /pushup|plank|mountain_climber|renegade|bear_plank|bear_crawl|inchworm|burpee|hyperextension|superman|quadruped|bird_dog|prone_y/.test(
      idLow
    )
  ) {
    posture = 'floor_prone';
  } else if (/half_kneeling|kneeling|clamshell/.test(idLow)) {
    posture = 'kneeling';
  } else if (
    /chest_supported|cable_row|seated_row|lat_pulldown|leg_extension|leg_curl|leg_press|bench_dips/.test(
      idLow
    )
  ) {
    posture = 'seated_or_supported';
  }

  let stationGroup: BiomechStationGroup = 'free_db_kb';
  if (eq === 'machine') stationGroup = 'machine';
  else if (eq === 'barbell' || getExerciseRequiredEquipments(ex).includes('barbell')) stationGroup = 'barbell';
  else if (/pullup|chinup|hanging_knee|hanging_leg|bw_dips/.test(idLow)) stationGroup = 'rack_bar';
  else if (eq === 'resistance_band' || eq === 'mini_band') stationGroup = 'band';
  else if (eq === 'bodyweight') stationGroup = 'floor_bw';

  let tier = 3;
  if (isBurnout) {
    tier = 5;
  } else if (isCardioLike || isCore || fam === 'loaded_carry') {
    tier = 4;
  } else if (isPower) {
    tier = 1;
  } else if (isChestBridgePress) {
    tier = 2;
  } else if (isFacePull || isPulloverIso || idLow === 'bw_prone_y_raise' || idLow === 'bw_superman_pull') {
    tier = 3;
  } else if (ex.isComplex) {
    tier = 2;
  } else if (
    ex.mechanic === 'isolation' ||
    /curl|extension|skullcrusher|kickback|pushdown|crossover|pec_deck|lateral_raise|front_raise|rear_delt_fly|external_rotation|shrug|clamshell|monster_walk|calf|tibialis|sissy_squat|halo|heel_touches/.test(
      idLow
    )
  ) {
    tier = 3;
  } else if (
    ex.mechanic === 'compound' &&
    !isUnilateral &&
    (eq === 'barbell' ||
      axialLoad >= 2 ||
      /bench_press|incline_bench|overhead_press|back_squat|front_squat|deadlift|rdl|hip_thrust|pullup|chinup|lat_pulldown|bent_over_row|pendlay_row|t_bar_row|leg_press/.test(
        idLow
      ))
  ) {
    tier = 1;
  } else if (ex.mechanic === 'compound' && isUnilateral && /rdl|deadlift/.test(idLow) && axialLoad >= 1) {
    tier = 2;
  } else if (ex.mechanic === 'compound') {
    tier = 2;
  } else {
    tier = 3;
  }

  let subPriority = 50;
  if (tier === 1) {
    if (isPower) subPriority = 190;
    else if (/back_squat|front_squat|zercher_squat|deadlift/.test(idLow)) subPriority = 175;
    else if (/bb_bench_press|bb_incline_bench|bb_overhead_press|bw_pullup|bw_chinup/.test(idLow)) subPriority = 160;
    else if (/rdl|bent_over_row|pendlay_row|swing/.test(idLow)) subPriority = 150;
    else if (eq === 'barbell') subPriority = 145;
    else subPriority = 135;
  } else if (tier === 2) {
    if (
      /goblet_squat|banded_squat|bench_press|incline_press|close_grip_bench|decline_chest_press|glute_bridge_chest_press|saw_row|chest_supported_row|cable_row|seated_row|dips|classic_pushup/.test(
        idLow
      ) &&
      !isUnilateral
    ) {
      subPriority = 115;
    } else if (ex.isComplex) {
      subPriority = 105;
    } else if (isUnilateral) {
      subPriority = 95;
    } else {
      subPriority = 100;
    }
  } else if (tier === 3) {
    if (majorGroup === 'traps') subPriority = 10;
    else if (majorGroup === 'calves') subPriority = 20;
    else if (idLow === 'mb_external_rotation' || idLow === 'kb_halo' || idLow === 'bw_prone_y_raise') subPriority = 32;
    else if (isFacePull || idLow === 'db_rear_delt_fly') subPriority = 38;
    else if (majorGroup === 'biceps' || majorGroup === 'triceps') subPriority = 48;
    else if (idLow === 'db_lateral_raise' || idLow === 'kneeling_plate_front_raise' || idLow === 'mach_cable_lateral') subPriority = 55;
    else subPriority = 65;
  } else if (tier === 4) {
    if (idLow === 'kb_turkish_getup' || idLow === 'kb_windmill') subPriority = 35;
    else if (fam === 'loaded_carry') subPriority = 30;
    else if (isCore && !isCardioLike && metricMode !== 'time_sec') subPriority = 22;
    else if (isCore && !isCardioLike && metricMode === 'time_sec') subPriority = 16;
    else subPriority = 8;
  } else {
    subPriority = 1;
  }

  return {
    tier,
    subPriority,
    majorGroup,
    axialLoad,
    gripLoad,
    posture,
    stationGroup,
    metricMode,
    isCardioLike,
    isBurnout,
    isUnilateral,
    isPower,
  };
}

export function isSpinalAxialLoadedExercise(
  ex: BiomechExerciseLike | null | undefined,
  catalog: readonly CatalogExercise[] = getBaseExercises()
): boolean {
  return getExerciseBiomechOrderProfile(ex, catalog).axialLoad >= 2;
}

export function isBurnoutOrFinisherExercise(ex: BiomechExerciseLike | null | undefined): boolean {
  if (!ex) return false;
  const idName = `${ex.id || ''} ${ex.name || ''}`;
  return Boolean(ex.isBurnout || /burnout|t[üu]keni[şs]|shrug_burnout/i.test(idName));
}

export function isRealBackPullExercise(
  ex: BiomechExerciseLike | null | undefined,
  catalog: readonly CatalogExercise[] = getBaseExercises()
): boolean {
  if (!ex) return false;
  if (ex.id === 'db_dumbbell_shrug_burnout' || ex.id === 'db_farmers_walk') return false;
  if (isBurnoutOrFinisherExercise(ex)) return false;
  const effCat = getEffectiveExerciseCategory(ex);
  if (effCat !== 'pull' && ex.category !== 'pull') return false;
  const anat = getExerciseAnatomy(ex, catalog);
  const p31 =
    Array.isArray(anat.primarySubKeys) && anat.primarySubKeys.length > 0
      ? anat.primarySubKeys
      : getExercisePrimaryMuscleKeys(ex, catalog);
  if (!Array.isArray(p31) || p31.length === 0) return false;
  return p31.some((k) => k === 'back_lats' || k === 'back_mid');
}

export function getExerciseOrderTier(
  ex: BiomechExerciseLike | null | undefined,
  rawStyle: unknown = 'superset',
  catalog: readonly CatalogExercise[] = getBaseExercises()
): number {
  const style = normalizeLegacyWorkoutStyle(rawStyle);
  const prof = getExerciseBiomechOrderProfile(ex, catalog);
  if (!ex) return 3;
  if (prof.isBurnout) return 5;
  const isFlowOrCondMode = style === 'complex' || style === 'flow';
  if (isFlowOrCondMode && prof.isCardioLike) return 2;
  return prof.tier;
}

export function hasSynergistPreExhaustionViolation(
  earlierEx: BiomechExerciseLike | null | undefined,
  laterEx: BiomechExerciseLike | null | undefined,
  style: unknown = 'superset',
  catalog: readonly CatalogExercise[] = getBaseExercises()
): boolean {
  if (!earlierEx || !laterEx) return false;
  const normStyle = normalizeLegacyWorkoutStyle(style);
  const t1 = getExerciseOrderTier(earlierEx, normStyle, catalog);
  const t2 = getExerciseOrderTier(laterEx, normStyle, catalog);
  if (t1 >= 3 && t2 <= 2) return true;
  if (isBurnoutOrFinisherExercise(earlierEx) && t2 <= 4) return true;
  if (t1 > t2 && t1 >= 4) return true;

  const getPk = (e: BiomechExerciseLike): string[] => {
    const anat = getExerciseAnatomy(e, catalog);
    const a = Array.isArray(anat.primarySubKeys) ? anat.primarySubKeys : [];
    const b = getExercisePrimaryMuscleKeys(e, catalog);
    return Array.from(new Set([...a, ...b]));
  };
  const pk1 = getPk(earlierEx);
  const pk2 = getPk(laterEx);
  const fam1 = getExerciseMovementFamily(earlierEx);
  const prof1 = getExerciseBiomechOrderProfile(earlierEx, catalog);
  const prof2 = getExerciseBiomechOrderProfile(laterEx, catalog);

  if (t1 >= 3 && pk1.includes('traps') && t2 <= 3 && !pk2.includes('traps')) return true;
  if (prof1.majorGroup === 'calves' && t2 <= 3 && prof2.majorGroup !== 'calves' && prof2.majorGroup !== 'traps') {
    return true;
  }
  if (t1 >= 3 && pk1.some((k) => k.startsWith('triceps_'))) {
    if (t2 <= 2 && pk2.some((k) => k.startsWith('chest_') || k === 'shoulders_front')) return true;
  }
  if (t1 >= 3 && pk1.some((k) => k === 'shoulders_front' || k === 'shoulders_side')) {
    if (t2 <= 2 && pk2.some((k) => k.startsWith('chest_') || k === 'shoulders_front')) return true;
  }
  if (t1 >= 3 && pk1.some((k) => k.startsWith('chest_'))) {
    if (t2 <= 2 && pk2.some((k) => k.startsWith('chest_') || k === 'shoulders_front')) return true;
  }
  if (t1 >= 3 && pk1.includes('shoulders_rear')) {
    if (t2 <= 2) return true;
  }
  if ((t1 >= 3 && pk1.some((k) => k === 'biceps' || k.startsWith('biceps') || k === 'brachialis')) || fam1 === 'loaded_carry') {
    if (t2 <= 2 && pk2.some((k) => k === 'back_lats' || k === 'back_mid' || k.startsWith('legs_ham'))) return true;
  }
  if (pk1.some((k) => k.startsWith('core_') || k === 'back_lower')) {
    if (
      (prof2.tier <= 2 && prof2.axialLoad >= 2) ||
      ((t1 >= 3 || pk1.some((k) => k.startsWith('core_'))) && t2 <= 2 && pk2.includes('shoulders_front'))
    ) {
      return true;
    }
  }
  if (t1 >= 3 && pk1.some((k) => k.startsWith('legs_quad') || k.startsWith('legs_glute') || k.startsWith('legs_ham') || k.startsWith('calves'))) {
    if (t2 <= 2 && pk2.some((k) => k.startsWith('legs_'))) return true;
  }
  return false;
}

function isFloorPosture(posture: BiomechPosture): boolean {
  return posture === 'floor_supine' || posture === 'floor_prone';
}

function sequencePhaseWithSpacing<T extends BiomechExerciseLike>(
  phaseItems: readonly T[],
  catalog: readonly CatalogExercise[]
): T[] {
  if (!Array.isArray(phaseItems) || phaseItems.length <= 1) {
    return Array.isArray(phaseItems) ? [...phaseItems] : [];
  }
  const sorted = [...phaseItems].sort((a, b) => {
    const pa = getExerciseBiomechOrderProfile(a, catalog);
    const pb = getExerciseBiomechOrderProfile(b, catalog);
    if (pa.tier !== pb.tier) return pa.tier - pb.tier;
    if (pa.tier === 2 && pa.isUnilateral !== pb.isUnilateral) return pa.isUnilateral ? 1 : -1;
    return pb.subPriority - pa.subPriority;
  });

  const remaining = sorted;
  const out: T[] = [];
  while (remaining.length > 0) {
    if (out.length === 0) {
      out.push(remaining.shift()!);
      continue;
    }
    const prev = out[out.length - 1]!;
    const prevProf = getExerciseBiomechOrderProfile(prev, catalog);
    const firstRemProf = getExerciseBiomechOrderProfile(remaining[0]!, catalog);
    const curTier = firstRemProf.tier;
    const sameTierLimit = remaining.findIndex((x) => {
      const xp = getExerciseBiomechOrderProfile(x, catalog);
      if (xp.tier !== curTier) return true;
      if (curTier === 2 && xp.isUnilateral !== firstRemProf.isUnilateral) return true;
      return false;
    });
    const candidateEnd = sameTierLimit === -1 ? remaining.length : sameTierLimit;
    if (candidateEnd <= 1) {
      out.push(remaining.shift()!);
      continue;
    }
    let bestIdx = 0;
    let bestPen = Infinity;
    for (let i = 0; i < candidateEnd; i++) {
      const cand = remaining[i]!;
      const cp = getExerciseBiomechOrderProfile(cand, catalog);
      let pen = i * 3;
      if (prevProf.axialLoad >= 2 && cp.axialLoad >= 2) pen += 60;
      if (prevProf.gripLoad >= 2 && cp.gripLoad >= 2) pen += 45;
      if (isFloorPosture(prevProf.posture) !== isFloorPosture(cp.posture)) pen += 12;
      if (prevProf.majorGroup === cp.majorGroup && prevProf.majorGroup !== 'core') pen += 20;
      if (curTier === 3 && (cp.majorGroup === 'calves' || cp.majorGroup === 'traps') && i > 0) pen += 80;
      if (
        remaining
          .slice(0, candidateEnd)
          .some((o, oi) => oi !== i && hasSynergistPreExhaustionViolation(cand, o, 'superset', catalog))
      ) {
        pen += 500;
      }
      if (pen < bestPen) {
        bestPen = pen;
        bestIdx = i;
      }
    }
    out.push(remaining.splice(bestIdx, 1)[0]!);
  }
  return out;
}

export function enforceUniversalBiomechanicalOrder<T extends BiomechExerciseLike>(
  exercises: readonly T[],
  rawStyle: unknown = 'superset',
  catalog: readonly CatalogExercise[] = getBaseExercises()
): T[] {
  const style = normalizeLegacyWorkoutStyle(rawStyle);
  if (!Array.isArray(exercises) || exercises.length <= 1) {
    return Array.isArray(exercises) ? [...exercises] : [];
  }
  if (style === 'complex' || style === 'flow') {
    const nonBurnout = exercises.filter((e) => !isBurnoutOrFinisherExercise(e));
    const burnouts = exercises.filter((e) => isBurnoutOrFinisherExercise(e));
    return [...nonBurnout, ...burnouts];
  }

  const phase1: T[] = [];
  const phase2: T[] = [];
  const phase3: T[] = [];
  const phase4: T[] = [];
  for (const ex of exercises) {
    if (!ex) continue;
    const tier = getExerciseOrderTier(ex, style, catalog);
    if (tier <= 2) phase1.push(ex);
    else if (tier === 3) phase2.push(ex);
    else if (tier === 4) phase3.push(ex);
    else phase4.push(ex);
  }

  const orderedP1 = sequencePhaseWithSpacing(phase1, catalog);
  const orderedP2 = [...phase2].sort(
    (a, b) =>
      getExerciseBiomechOrderProfile(b, catalog).subPriority -
      getExerciseBiomechOrderProfile(a, catalog).subPriority
  );
  const orderedP3 = [...phase3].sort(
    (a, b) =>
      getExerciseBiomechOrderProfile(b, catalog).subPriority -
      getExerciseBiomechOrderProfile(a, catalog).subPriority
  );

  for (let pass = 0; pass < orderedP1.length; pass++) {
    let changed = false;
    for (let i = 0; i < orderedP1.length; i++) {
      for (let j = i + 1; j < orderedP1.length; j++) {
        if (
          hasSynergistPreExhaustionViolation(orderedP1[i], orderedP1[j], style, catalog) &&
          !hasSynergistPreExhaustionViolation(orderedP1[j], orderedP1[i], style, catalog)
        ) {
          const [moved] = orderedP1.splice(j, 1);
          orderedP1.splice(i, 0, moved!);
          changed = true;
          break;
        }
      }
      if (changed) break;
    }
    if (!changed) break;
  }

  return [...orderedP1, ...orderedP2, ...orderedP3, ...phase4];
}

export function isSupersetPairValid(
  exA: BiomechExerciseLike | null | undefined,
  exB: BiomechExerciseLike | null | undefined,
  catalog: readonly CatalogExercise[] = getBaseExercises()
): boolean {
  if (!exA || !exB) return false;
  if (exA.id && exB.id && exA.id === exB.id) return false;
  if (isBurnoutOrFinisherExercise(exA) || isBurnoutOrFinisherExercise(exB)) return false;

  const famA = getExerciseMovementFamily(exA);
  const famB = getExerciseMovementFamily(exB);
  if (famA && famB && famA === famB) return false;

  const pA = getExerciseBiomechOrderProfile(exA, catalog);
  const pB = getExerciseBiomechOrderProfile(exB, catalog);

  if (pA.axialLoad >= 2 && pB.axialLoad >= 2) return false;
  if (pA.gripLoad >= 2 && pB.gripLoad >= 2) return false;
  if (pA.stationGroup === 'barbell' && pB.stationGroup === 'barbell') return false;

  const conflictsMachine = (m: BiomechStationGroup, other: BiomechStationGroup) =>
    m === 'machine' && (other === 'barbell' || other === 'free_db_kb' || other === 'band');
  if (conflictsMachine(pA.stationGroup, pB.stationGroup) || conflictsMachine(pB.stationGroup, pA.stationGroup)) {
    return false;
  }
  if (pA.metricMode !== pB.metricMode) return false;
  if (pA.isCardioLike !== pB.isCardioLike) return false;

  const anatA = getExerciseAnatomy(exA, catalog);
  const anatB = getExerciseAnatomy(exB, catalog);
  const subA31 =
    Array.isArray(anatA.primarySubKeys) && anatA.primarySubKeys.length > 0
      ? anatA.primarySubKeys
      : getExercisePrimaryMuscleKeys(exA, catalog);
  const subB31 =
    Array.isArray(anatB.primarySubKeys) && anatB.primarySubKeys.length > 0
      ? anatB.primarySubKeys
      : getExercisePrimaryMuscleKeys(exB, catalog);

  if (subA31.length > 0 && subB31.length > 0 && subA31.some((k) => subB31.includes(k))) {
    return false;
  }
  if (
    pA.majorGroup === pB.majorGroup &&
    pA.majorGroup !== 'core' &&
    pA.majorGroup !== 'other' &&
    pA.majorGroup !== 'cardio'
  ) {
    return false;
  }

  const isLegGroup = (g: string) => g === 'legs_quad' || g === 'legs_hinge' || g === 'legs_glute';
  if (isLegGroup(pA.majorGroup) && isLegGroup(pB.majorGroup) && pA.tier <= 2 && pB.tier <= 2) {
    return false;
  }

  const catA = getEffectiveExerciseCategory(exA);
  const catB = getEffectiveExerciseCategory(exB);
  const isHeavyCompoundPull = (e: BiomechExerciseLike, c: string) =>
    (c === 'pull' || /back|lat|row|pull/.test(e.category || '')) &&
    e.mechanic === 'compound' &&
    getExerciseBiomechOrderProfile(e, catalog).tier <= 2;
  const isHeavyCompoundPush = (e: BiomechExerciseLike, c: string) =>
    (c === 'push' || /push|press|chest/.test(e.category || '')) &&
    e.mechanic === 'compound' &&
    getExerciseBiomechOrderProfile(e, catalog).tier <= 2;

  if (isHeavyCompoundPull(exA, catA) && isHeavyCompoundPull(exB, catB)) return false;
  if (isHeavyCompoundPush(exA, catA) && isHeavyCompoundPush(exB, catB)) return false;

  if ((pA.majorGroup === 'core' || pA.majorGroup === 'carry') && pB.tier <= 2) return false;
  if ((pB.majorGroup === 'core' || pB.majorGroup === 'carry') && pA.tier <= 2) return false;
  if (Math.abs(pA.tier - pB.tier) >= 2 && (pA.tier <= 2 || pB.tier <= 2)) return false;
  if (
    (pA.tier <= 2 && pB.tier >= 3 && hasSynergistPreExhaustionViolation(exB, exA, 'superset', catalog)) ||
    (pB.tier <= 2 && pA.tier >= 3 && hasSynergistPreExhaustionViolation(exA, exB, 'superset', catalog))
  ) {
    return false;
  }
  if (
    (pA.posture === 'floor_supine' && pB.posture === 'standing' && pB.axialLoad >= 1) ||
    (pB.posture === 'floor_supine' && pA.posture === 'standing' && pA.axialLoad >= 1)
  ) {
    return false;
  }

  return true;
}

export function getSupersetCompatibilityScore(
  exA: BiomechExerciseLike | null | undefined,
  exB: BiomechExerciseLike | null | undefined,
  catalog: readonly CatalogExercise[] = getBaseExercises()
): number {
  if (!isSupersetPairValid(exA, exB, catalog) || !exA || !exB) return -1000;

  let score = 10;
  const catA = getEffectiveExerciseCategory(exA);
  const catB = getEffectiveExerciseCategory(exB);
  const pA = getExerciseBiomechOrderProfile(exA, catalog);
  const pB = getExerciseBiomechOrderProfile(exB, catalog);
  const anatA = getExerciseAnatomy(exA, catalog);
  const anatB = getExerciseAnatomy(exB, catalog);
  const subA = anatA.subKey || '';
  const subB = anatB.subKey || '';

  const isPushPull = (catA === 'push' && catB === 'pull') || (catA === 'pull' && catB === 'push');
  if (isPushPull) {
    score += 65;
    if (
      (pA.majorGroup === 'biceps' && pB.majorGroup === 'triceps') ||
      (pB.majorGroup === 'biceps' && pA.majorGroup === 'triceps')
    ) {
      score += 25;
    }
  }

  const isLegGroup = (g: string) => g === 'legs_quad' || g === 'legs_hinge' || g === 'legs_glute';
  if (
    (isLegGroup(pA.majorGroup) && (catB === 'push' || catB === 'pull')) ||
    (isLegGroup(pB.majorGroup) && (catA === 'push' || catA === 'pull'))
  ) {
    score += 45;
  }

  if (
    (pA.majorGroup === 'legs_quad' && pB.majorGroup === 'legs_hinge') ||
    (pA.majorGroup === 'legs_hinge' && pB.majorGroup === 'legs_quad')
  ) {
    if (pA.tier >= 3 && pB.tier >= 3) score += 45;
  }

  if ((catA === 'push' && subB === 'shoulders_rear') || (catB === 'push' && subA === 'shoulders_rear')) {
    score += 30;
  }
  if (pA.majorGroup === 'core' && pB.majorGroup === 'core') {
    score += 28;
  }
  if (pA.stationGroup === pB.stationGroup) score += 12;
  if (pA.posture === pB.posture) score += 10;
  if (isFloorPosture(pA.posture) !== isFloorPosture(pB.posture)) score -= 18;
  if (pA.axialLoad >= 1 && pB.axialLoad >= 1) score -= 12;
  if (pA.tier === pB.tier) score += 8;

  return score;
}

function orientSupersetPair<T extends BiomechExerciseLike>(
  exA: T,
  exB: T,
  catalog: readonly CatalogExercise[]
): [T, T] {
  const pA = getExerciseBiomechOrderProfile(exA, catalog);
  const pB = getExerciseBiomechOrderProfile(exB, catalog);
  if (pA.tier !== pB.tier) return pA.tier < pB.tier ? [exA, exB] : [exB, exA];
  if (pA.subPriority !== pB.subPriority) return pA.subPriority >= pB.subPriority ? [exA, exB] : [exB, exA];
  return [exA, exB];
}

function findOptimalDisjointPairs<T extends BiomechExerciseLike>(
  poolArr: readonly T[],
  catalog: readonly CatalogExercise[]
): { pairs: Array<[T, T]>; singles: T[]; totalScore: number } {
  const n = poolArr.length;
  if (n < 2) return { pairs: [], singles: [...poolArr], totalScore: 0 };
  const scoreMat = Array.from({ length: n }, () => new Array<number>(n).fill(-1));
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (isSupersetPairValid(poolArr[i], poolArr[j], catalog)) {
        const s = getSupersetCompatibilityScore(poolArr[i], poolArr[j], catalog);
        scoreMat[i]![j] = s;
        scoreMat[j]![i] = s;
      }
    }
  }

  if (n > 14) {
    const used = new Set<number>();
    const pairs: Array<[T, T]> = [];
    let totalScore = 0;
    while (true) {
      let bi = -1;
      let bj = -1;
      let bs = -1;
      for (let i = 0; i < n; i++) {
        if (used.has(i)) continue;
        for (let j = i + 1; j < n; j++) {
          if (used.has(j) || scoreMat[i]![j]! < 0) continue;
          if (scoreMat[i]![j]! > bs) {
            bs = scoreMat[i]![j]!;
            bi = i;
            bj = j;
          }
        }
      }
      if (bi === -1) break;
      used.add(bi);
      used.add(bj);
      pairs.push(orientSupersetPair(poolArr[bi]!, poolArr[bj]!, catalog));
      totalScore += bs;
    }
    const singles = poolArr.filter((_, i) => !used.has(i));
    return { pairs, singles, totalScore };
  }

  const memo = new Map<number, { count: number; score: number; pairs: Array<[number, number]> }>();
  const solve = (mask: number): { count: number; score: number; pairs: Array<[number, number]> } => {
    const cached = memo.get(mask);
    if (cached) return cached;
    let first = -1;
    for (let i = 0; i < n; i++) {
      if ((mask & (1 << i)) === 0) {
        first = i;
        break;
      }
    }
    if (first === -1) return { count: 0, score: 0, pairs: [] };

    let best = solve(mask | (1 << first));
    for (let j = first + 1; j < n; j++) {
      if ((mask & (1 << j)) !== 0 || scoreMat[first]![j]! < 0) continue;
      const sub = solve(mask | (1 << first) | (1 << j));
      const candCount = sub.count + 1;
      const candScore = sub.score + scoreMat[first]![j]!;
      if (candCount > best.count || (candCount === best.count && candScore > best.score)) {
        best = { count: candCount, score: candScore, pairs: [[first, j], ...sub.pairs] };
      }
    }
    memo.set(mask, best);
    return best;
  };

  const best = solve(0);
  const used = new Set<number>();
  const pairs: Array<[T, T]> = best.pairs.map(([i, j]) => {
    used.add(i);
    used.add(j);
    return orientSupersetPair(poolArr[i]!, poolArr[j]!, catalog);
  });
  pairs.sort((pa, pb) => {
    const ta = getExerciseBiomechOrderProfile(pa[0], catalog);
    const tb = getExerciseBiomechOrderProfile(pb[0], catalog);
    if (ta.tier !== tb.tier) return ta.tier - tb.tier;
    return tb.subPriority - ta.subPriority;
  });
  const singles = poolArr.filter((_, i) => !used.has(i));
  return { pairs, singles, totalScore: best.score };
}

interface OrderUnit<T extends BiomechExerciseLike> {
  items: T[];
  isPair: boolean;
  subPriority: number;
}

function spaceAndOrientUnits<T extends BiomechExerciseLike>(
  units: readonly OrderUnit<T>[],
  prevTailEx: T | null,
  catalog: readonly CatalogExercise[]
): OrderUnit<T>[] {
  if (!Array.isArray(units) || units.length === 0) return [];
  const remaining = [...units].sort((a, b) => {
    if (a.subPriority !== b.subPriority) return b.subPriority - a.subPriority;
    if (a.isPair !== b.isPair) return a.isPair ? -1 : 1;
    return 0;
  });
  const out: OrderUnit<T>[] = [];
  let lastEx = prevTailEx;

  const orientPairForPrev = (items: T[], prevEx: T | null): T[] => {
    if (!prevEx || items.length !== 2) return items;
    const pA = getExerciseBiomechOrderProfile(items[0]!, catalog);
    const pB = getExerciseBiomechOrderProfile(items[1]!, catalog);
    if (pA.tier !== pB.tier) return pA.tier < pB.tier ? items : [items[1]!, items[0]!];
    const pp = getExerciseBiomechOrderProfile(prevEx, catalog);
    const cost = (first: T) => {
      const pf = getExerciseBiomechOrderProfile(first, catalog);
      let c = 0;
      if (pp.axialLoad >= 2 && pf.axialLoad >= 2) c += 60;
      if (pp.gripLoad >= 2 && pf.gripLoad >= 2) c += 45;
      if (isFloorPosture(pp.posture) !== isFloorPosture(pf.posture)) c += 12;
      if (pp.majorGroup === pf.majorGroup && pp.majorGroup !== 'core') c += 18;
      return c;
    };
    return cost(items[1]!) + 1 < cost(items[0]!) ? [items[1]!, items[0]!] : items;
  };

  while (remaining.length > 0) {
    if (!lastEx) {
      const picked = remaining.shift()!;
      out.push(picked);
      lastEx = picked.items[picked.items.length - 1] ?? null;
      continue;
    }
    const pp = getExerciseBiomechOrderProfile(lastEx, catalog);
    let bestIdx = 0;
    let bestPen = Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const u = remaining[i]!;
      const oriented = u.isPair ? orientPairForPrev(u.items, lastEx) : u.items;
      const fp = getExerciseBiomechOrderProfile(oriented[0]!, catalog);
      let pen = i * 4;
      if (pp.axialLoad >= 2 && fp.axialLoad >= 2) pen += 60;
      if (pp.gripLoad >= 2 && fp.gripLoad >= 2) pen += 45;
      if (isFloorPosture(pp.posture) !== isFloorPosture(fp.posture)) pen += 14;
      if (pp.majorGroup === fp.majorGroup && pp.majorGroup !== 'core') pen += 20;
      if (pen < bestPen) {
        bestPen = pen;
        bestIdx = i;
      }
    }
    const chosen = remaining.splice(bestIdx, 1)[0]!;
    if (chosen.isPair) chosen.items = orientPairForPrev(chosen.items, lastEx);
    out.push(chosen);
    lastEx = chosen.items[chosen.items.length - 1] ?? null;
  }
  return out;
}

function buildSubTierSupersetSequence<T extends BiomechExerciseLike>(
  subArr: readonly T[],
  maxPairs: number,
  prevTailEx: T | null,
  plannedKeys: Set<string>,
  catalog: readonly CatalogExercise[],
  allowAnchorFirst = false
): T[] {
  if (!Array.isArray(subArr) || subArr.length === 0) return [];
  let anchorFirst: T | null = null;
  let workArr: readonly T[] = subArr;
  if (allowAnchorFirst && subArr.length >= 3) {
    const tailCheck = findOptimalDisjointPairs(subArr.slice(1), catalog);
    if (tailCheck.pairs.length >= 1) {
      anchorFirst = subArr[0]!;
      workArr = subArr.slice(1);
    }
  }
  const match = findOptimalDisjointPairs(workArr, catalog);
  const chosenPairs = match.pairs.slice(0, Math.max(0, maxPairs));
  const leftoverSingles = match.pairs.slice(chosenPairs.length).flat().concat(match.singles);
  const units: OrderUnit<T>[] = [
    ...chosenPairs.map((pair) => ({
      items: pair,
      isPair: true,
      subPriority: Math.max(
        getExerciseBiomechOrderProfile(pair[0], catalog).subPriority,
        getExerciseBiomechOrderProfile(pair[1], catalog).subPriority
      ),
    })),
    ...leftoverSingles.map((ex) => ({
      items: [ex],
      isPair: false,
      subPriority: getExerciseBiomechOrderProfile(ex, catalog).subPriority,
    })),
  ];
  const head = anchorFirst ? [anchorFirst] : [];
  const spaced = spaceAndOrientUnits(units, anchorFirst || prevTailEx, catalog);
  for (const u of spaced) {
    if (u.isPair) {
      plannedKeys.add(`${u.items[0]!.id}__${u.items[1]!.id}`);
    }
  }
  return [...head, ...spaced.flatMap((u) => u.items)];
}

export function optimizeWorkoutOrderWithPairs<T extends BiomechExerciseLike>(
  exercises: readonly T[],
  style: unknown,
  catalog: readonly CatalogExercise[] = getBaseExercises()
): { ordered: T[]; plannedPairKeys: Set<string> } {
  const normStyle = normalizeLegacyWorkoutStyle(style);
  if (!Array.isArray(exercises) || exercises.length <= 1) {
    return {
      ordered: Array.isArray(exercises) ? [...exercises] : [],
      plannedPairKeys: new Set<string>(),
    };
  }
  if (normStyle !== 'superset' && normStyle !== 'superset_light' && normStyle !== 'superset_intense') {
    return {
      ordered: enforceUniversalBiomechanicalOrder(exercises, normStyle, catalog),
      plannedPairKeys: new Set<string>(),
    };
  }

  const baseOrdered = enforceUniversalBiomechanicalOrder(exercises, normStyle, catalog);
  const t1: T[] = [];
  const t2Bi: T[] = [];
  const t2Uni: T[] = [];
  const p2Main: T[] = [];
  const p2Tail: T[] = [];
  const phase3: T[] = [];
  const phase4: T[] = [];

  for (const ex of baseOrdered) {
    const p = getExerciseBiomechOrderProfile(ex, catalog);
    const t = getExerciseOrderTier(ex, normStyle, catalog);
    if (t === 1) t1.push(ex);
    else if (t === 2) {
      if (p.isUnilateral) t2Uni.push(ex);
      else t2Bi.push(ex);
    } else if (t === 3) {
      if (p.majorGroup === 'calves' || p.majorGroup === 'traps') p2Tail.push(ex);
      else p2Main.push(ex);
    } else if (t === 4) {
      phase3.push(ex);
    } else {
      phase4.push(ex);
    }
  }
  const phase1All = [...t1, ...t2Bi, ...t2Uni];

  if (normStyle === 'superset_intense') {
    const plannedKeys = new Set<string>();
    const seqT1 = buildSubTierSupersetSequence(t1, 99, null, plannedKeys, catalog, false);
    const seqT2Bi = buildSubTierSupersetSequence(t2Bi, 99, seqT1[seqT1.length - 1] ?? null, plannedKeys, catalog, false);
    const seqT2Uni = buildSubTierSupersetSequence(
      t2Uni,
      99,
      seqT2Bi[seqT2Bi.length - 1] ?? seqT1[seqT1.length - 1] ?? null,
      plannedKeys,
      catalog,
      false
    );
    const seqP2Main = buildSubTierSupersetSequence(
      p2Main,
      99,
      seqT2Uni[seqT2Uni.length - 1] ?? seqT2Bi[seqT2Bi.length - 1] ?? seqT1[seqT1.length - 1] ?? null,
      plannedKeys,
      catalog,
      false
    );
    const seqP2Tail = buildSubTierSupersetSequence(p2Tail, 99, seqP2Main[seqP2Main.length - 1] ?? null, plannedKeys, catalog, false);
    const seqP3 = buildSubTierSupersetSequence(
      phase3,
      99,
      seqP2Tail[seqP2Tail.length - 1] ?? seqP2Main[seqP2Main.length - 1] ?? null,
      plannedKeys,
      catalog,
      false
    );
    return {
      ordered: [...seqT1, ...seqT2Bi, ...seqT2Uni, ...seqP2Main, ...seqP2Tail, ...seqP3, ...phase4],
      plannedPairKeys: plannedKeys,
    };
  }

  if (normStyle === 'superset') {
    const plannedKeys = new Set<string>();
    const t1Match = findOptimalDisjointPairs(t1, catalog);
    const t2BiMatch = findOptimalDisjointPairs(t2Bi, catalog);
    const t2UniMatch = findOptimalDisjointPairs(t2Uni, catalog);
    const p2Match = findOptimalDisjointPairs(p2Main, catalog);
    const p3Match = findOptimalDisjointPairs(phase3, catalog);
    const totalSubPairs =
      t1Match.pairs.length +
      t2BiMatch.pairs.length +
      t2UniMatch.pairs.length +
      p2Match.pairs.length +
      p3Match.pairs.length;

    const seqT1 = buildSubTierSupersetSequence(
      t1,
      t1.length >= 4 ? 2 : 1,
      null,
      plannedKeys,
      catalog,
      totalSubPairs >= 1 && t1.length >= 3
    );
    const maxP1PairsLeft = Math.max(0, 2 - plannedKeys.size);
    const seqT2Bi = buildSubTierSupersetSequence(
      t2Bi,
      maxP1PairsLeft,
      seqT1[seqT1.length - 1] ?? null,
      plannedKeys,
      catalog,
      false
    );
    const maxP1UniLeft = Math.max(0, 2 - plannedKeys.size);
    const seqT2Uni = buildSubTierSupersetSequence(
      t2Uni,
      maxP1UniLeft,
      seqT2Bi[seqT2Bi.length - 1] ?? seqT1[seqT1.length - 1] ?? null,
      plannedKeys,
      catalog,
      false
    );

    let phase1Out = [...seqT1, ...seqT2Bi, ...seqT2Uni];
    if (plannedKeys.size === 0 && t1.length <= 1 && t1.length + t2Bi.length >= 2) {
      const merged = [...t1, ...t2Bi];
      const mm = findOptimalDisjointPairs(merged, catalog);
      if (mm.pairs.length >= 1) {
        phase1Out = [
          ...buildSubTierSupersetSequence(merged, 1, null, plannedKeys, catalog, false),
          ...seqT2Uni,
        ];
      }
    }
    if (plannedKeys.size === 0 && t2Bi.length <= 1 && t2Uni.length >= 1 && t2Bi.length + t2Uni.length >= 2) {
      const merged2 = [...t2Bi, ...t2Uni];
      const mm2 = findOptimalDisjointPairs(merged2, catalog);
      if (mm2.pairs.length >= 1) {
        phase1Out = [
          ...seqT1,
          ...buildSubTierSupersetSequence(merged2, 1, seqT1[seqT1.length - 1] ?? null, plannedKeys, catalog, false),
        ];
      }
    }
    if (
      plannedKeys.size === 0 &&
      p2Match.pairs.length === 0 &&
      p3Match.pairs.length === 0 &&
      t1.length <= 1 &&
      phase1All.length >= 2
    ) {
      const mmAll = findOptimalDisjointPairs(phase1All, catalog);
      if (mmAll.pairs.length >= 1) {
        phase1Out = buildSubTierSupersetSequence(phase1All, 1, null, plannedKeys, catalog, false);
      }
    }

    const maxP2Pairs = plannedKeys.size < 2 ? 1 : 0;
    const seqP2Main = buildSubTierSupersetSequence(
      p2Main,
      maxP2Pairs,
      phase1Out[phase1Out.length - 1] ?? null,
      plannedKeys,
      catalog,
      false
    );
    const maxP2Tail = plannedKeys.size < 2 ? 1 : 0;
    const seqP2Tail = buildSubTierSupersetSequence(
      p2Tail,
      maxP2Tail,
      seqP2Main[seqP2Main.length - 1] ?? phase1Out[phase1Out.length - 1] ?? null,
      plannedKeys,
      catalog,
      false
    );
    const maxP3Pairs = plannedKeys.size < 2 ? 1 : 0;
    const seqP3 = buildSubTierSupersetSequence(
      phase3,
      maxP3Pairs,
      seqP2Tail[seqP2Tail.length - 1] ?? seqP2Main[seqP2Main.length - 1] ?? phase1Out[phase1Out.length - 1] ?? null,
      plannedKeys,
      catalog,
      false
    );

    return {
      ordered: [...phase1Out, ...seqP2Main, ...seqP2Tail, ...seqP3, ...phase4],
      plannedPairKeys: plannedKeys,
    };
  }

  if (normStyle === 'superset_light') {
    const pickClosing = (arr: readonly T[]) => {
      const m = findOptimalDisjointPairs(arr, catalog);
      if (m.pairs.length === 0) return null;
      const pair = m.pairs[m.pairs.length - 1]!;
      const rest = arr.filter((x) => x !== pair[0] && x !== pair[1]);
      return { pair, rest };
    };
    const plannedKeys = new Set<string>();
    let res = [...phase1All, ...p2Main, ...p2Tail, ...phase3, ...phase4];
    const tryStages: Array<{
      list: readonly T[];
      build: (c: { pair: [T, T]; rest: T[] }) => T[];
    }> = [
      { list: phase3, build: (c) => [...phase1All, ...p2Main, ...p2Tail, ...c.rest, c.pair[0], c.pair[1], ...phase4] },
      { list: p2Tail, build: (c) => [...phase1All, ...p2Main, ...c.rest, c.pair[0], c.pair[1], ...phase3, ...phase4] },
      { list: p2Main, build: (c) => [...phase1All, ...c.rest, c.pair[0], c.pair[1], ...p2Tail, ...phase3, ...phase4] },
      { list: t2Uni, build: (c) => [...t1, ...t2Bi, ...c.rest, c.pair[0], c.pair[1], ...p2Main, ...p2Tail, ...phase3, ...phase4] },
      { list: t2Bi, build: (c) => [...t1, ...c.rest, c.pair[0], c.pair[1], ...t2Uni, ...p2Main, ...p2Tail, ...phase3, ...phase4] },
      {
        list: t1.length >= 3 ? t1.slice(1) : t1,
        build: (c) => [
          ...(t1.length >= 3 ? [t1[0]!] : []),
          ...c.rest,
          c.pair[0],
          c.pair[1],
          ...t2Bi,
          ...t2Uni,
          ...p2Main,
          ...p2Tail,
          ...phase3,
          ...phase4,
        ],
      },
    ];
    let found = false;
    for (const st of tryStages) {
      const c = pickClosing(st.list);
      if (c) {
        plannedKeys.add(`${c.pair[0].id}__${c.pair[1].id}`);
        res = st.build(c);
        found = true;
        break;
      }
    }
    if (!found && t1.length <= 1 && t1.length + t2Bi.length >= 2) {
      const c = pickClosing([...t1, ...t2Bi]);
      if (c) {
        plannedKeys.add(`${c.pair[0].id}__${c.pair[1].id}`);
        res = [...c.rest, c.pair[0], c.pair[1], ...t2Uni, ...p2Main, ...p2Tail, ...phase3, ...phase4];
      }
    }
    return { ordered: res, plannedPairKeys: plannedKeys };
  }

  return { ordered: baseOrdered, plannedPairKeys: new Set<string>() };
}

export function optimizeWorkoutExerciseOrderForSupersets<T extends BiomechExerciseLike>(
  exercises: readonly T[],
  style: unknown,
  catalog: readonly CatalogExercise[] = getBaseExercises()
): T[] {
  return optimizeWorkoutOrderWithPairs(exercises, style, catalog).ordered;
}

export function resolveDefaultExerciseSetTarget(
  ex: BiomechExerciseLike | null | undefined,
  fallbackRepsSpec = '',
  catalog: readonly CatalogExercise[] = getBaseExercises()
): number {
  const mode = getExerciseMetricMode(ex, catalog);
  const dbEx = findDbByIdOrName(ex, catalog);
  const specStr = String(ex?.targetReps ?? fallbackRepsSpec ?? '').trim();

  if (mode === 'cardio_min') {
    const rawMin = Number(ex?.targetDurationMin ?? ex?.targetMinutes ?? 0);
    if (rawMin > 0) return rawMin;
    if (specStr && !specStr.includes('-') && /^\d+\s*(dk|dak|min)?$/i.test(specStr)) {
      const parsedMin = Number.parseInt(specStr, 10);
      if (parsedMin >= 3) return parsedMin;
    }
    return 20;
  }

  if (mode === 'time_sec') {
    const rawSec = Number(ex?.targetDurationSec ?? ex?.defaultVal ?? 0);
    if (rawSec >= 10) return rawSec;
    if (specStr && /(\bsn\b|\bs\b|saniye|sec)/i.test(specStr)) {
      const parsedSec = Number.parseInt(specStr, 10);
      if (parsedSec >= 10) return parsedSec;
    }
    return 30;
  }

  void dbEx;
  if (specStr) {
    const firstPart = specStr.split('-')[0]!.trim();
    const parsed = Number.parseInt(firstPart, 10);
    if (!Number.isNaN(parsed) && parsed > 0) return parsed;
  }
  return 10;
}

export function normalizeExerciseTargetSpec(
  ex: BiomechExerciseLike | null | undefined,
  fallbackSets = 3,
  fallbackReps = '8-12',
  catalog: readonly CatalogExercise[] = getBaseExercises()
): NormalizedTargetSpec {
  if (!ex) {
    return {
      sets: Number(fallbackSets) || 3,
      reps: String(fallbackReps || '8-12'),
      metricMode: 'reps',
      isCardioMinutes: false,
      isTimeBased: false,
      isBodyweight: false,
      repsCorrected: false,
      setsCorrected: false,
    };
  }

  const exMode = getExerciseMetricMode(ex, catalog);
  const isCardio = exMode === 'cardio_min';
  const isTime = exMode === 'time_sec';
  const isBw = isExerciseBodyweight(ex, catalog);
  const rawSets = Number(ex.targetSets || ex.sets || fallbackSets) || 3;
  let sets = rawSets;
  let setsCorrected = false;
  const hasRawReps = ex.targetReps !== undefined && ex.targetReps !== null && String(ex.targetReps).trim() !== '';
  let reps = String(hasRawReps ? ex.targetReps : ex.reps || fallbackReps || '8-12').trim();
  let repsCorrected = false;

  if (isCardio) {
    const defMin = resolveDefaultExerciseSetTarget(ex, '', catalog) || 20;
    if (ex.targetSets !== undefined && Number(ex.targetSets) !== 1) {
      setsCorrected = true;
    }
    sets = 1;
    const numM = Number.parseFloat(reps);
    const hasMinUnit = /\b(dk|dak|min)\b/i.test(reps);
    const hasInvalidForCardio =
      /^\d+\s*[-–—]\s*\d+$/.test(reps) || /\b(sn|saniye|sec|tk|tekrar|rep)\b/i.test(reps);
    if (!reps || hasInvalidForCardio || !hasMinUnit || Number.isNaN(numM) || numM < 3) {
      reps = `${defMin} dk`;
      repsCorrected = true;
    }
  } else if (isTime) {
    const defSec = resolveDefaultExerciseSetTarget(ex, '', catalog) || 30;
    const numS = Number.parseFloat(reps);
    const hasSecUnit = /\b(sn|saniye|sec)\b/i.test(reps);
    const hasInvalidForTime =
      /\b(dk|dak|min|maks|max|tk|tekrar|rep)\b/i.test(reps) || /^\d+\s*[-–—]\s*\d+$/.test(reps);
    if (!reps || hasInvalidForTime) {
      reps = `${defSec} sn`;
      repsCorrected = true;
    } else if (!hasSecUnit) {
      if (/^\d+(?:\.\d+)?$/.test(reps) && !Number.isNaN(numS) && numS >= 15) {
        reps = `${Math.round(numS)} sn`;
      } else {
        reps = `${defSec} sn`;
      }
      repsCorrected = true;
    }
  } else if (/\b(sn|saniye|sec|dk|dak|min)\b/i.test(reps)) {
    reps =
      fallbackReps && !/\b(sn|saniye|sec|dk|dak|min)\b/i.test(String(fallbackReps))
        ? String(fallbackReps)
        : '8-12';
    repsCorrected = true;
  }

  return {
    sets,
    reps,
    metricMode: exMode,
    isCardioMinutes: isCardio,
    isTimeBased: isTime,
    isBodyweight: isBw,
    repsCorrected,
    setsCorrected,
  };
}

export function resolveExerciseDisplayTarget(
  ex: BiomechExerciseLike | null | undefined,
  fallbackScheme: Partial<RepAndRestScheme> | null = null,
  catalog: readonly CatalogExercise[] = getBaseExercises()
): ExerciseDisplayTarget {
  const fbSets = (fallbackScheme && Number(fallbackScheme.sets)) || 3;
  const fbReps = (fallbackScheme && fallbackScheme.reps) || '8-12';
  const fbRest = (fallbackScheme && Number(fallbackScheme.rest)) || 60;
  const norm = normalizeExerciseTargetSpec(ex, fbSets, fbReps, catalog);
  const repsStr = String(norm.reps || fbReps || '8-12');
  const repsSuffix = /sn|dk|metre|tur|ad[ıi]m|tekrar/i.test(repsStr) ? '' : ' Tekrar';
  const rest =
    ex && ex.customRest !== undefined && ex.customRest !== null ? Number(ex.customRest) : fbRest;

  return {
    sets: norm.sets,
    reps: repsStr,
    repsLabel: `${repsStr}${repsSuffix}`,
    rest,
    metricMode: norm.metricMode,
    isTimeBased: norm.isTimeBased,
    isCardioMinutes: norm.isCardioMinutes,
    isBodyweight: norm.isBodyweight,
  };
}

export function assignAcademicBlockStructure<T extends BiomechExerciseLike>(
  exercises: readonly T[],
  rawStyle: unknown,
  baseScheme: Partial<RepAndRestScheme> | null = null,
  opts: { preserveOrder?: boolean; explicitPairs?: Array<[string, string]> | null } = {},
  catalog: readonly CatalogExercise[] = getBaseExercises()
): Array<T & BiomechExerciseLike> {
  if (!Array.isArray(exercises)) return [];
  const style = normalizeLegacyWorkoutStyle(rawStyle);
  const preserveOrder = Boolean(opts.preserveOrder);
  const explicitPairs = Array.isArray(opts.explicitPairs) ? opts.explicitPairs : null;
  const straightRest = (baseScheme && baseScheme.straightRest) || 90;
  const supersetRest = (baseScheme && baseScheme.supersetRest) || 45;
  const midRest = 60;

  const { ordered: optimized, plannedPairKeys } = preserveOrder
    ? {
        ordered: exercises.filter(Boolean).map((e) => ({ ...e })),
        plannedPairKeys: new Set<string>(),
      }
    : optimizeWorkoutOrderWithPairs(exercises, style, catalog);
  const total = optimized.length;

  const pairSlots: Array<[number, number]> = [];
  const pairedIndices = new Set<number>();
  const tryClaimPair = (i: number, j: number) => {
    if (i < 0 || j !== i + 1 || j >= total) return false;
    if (pairedIndices.has(i) || pairedIndices.has(j)) return false;
    if (!isSupersetPairValid(optimized[i], optimized[j], catalog)) return false;
    pairedIndices.add(i);
    pairedIndices.add(j);
    pairSlots.push([i, j]);
    return true;
  };

  if (explicitPairs !== null) {
    for (const pair of explicitPairs) {
      if (!Array.isArray(pair) || pair.length !== 2) continue;
      const aId = String(pair[0] || '');
      const bId = String(pair[1] || '');
      for (let i = 0; i < total - 1; i++) {
        if (
          (optimized[i]!.id === aId && optimized[i + 1]!.id === bId) ||
          (optimized[i]!.id === bId && optimized[i + 1]!.id === aId)
        ) {
          tryClaimPair(i, i + 1);
          break;
        }
      }
    }
  } else if (preserveOrder) {
    if (style === 'superset' || style === 'superset_light' || style === 'superset_intense') {
      for (let i = 0; i < total - 1; i++) {
        if (pairedIndices.has(i)) continue;
        const cur = optimized[i]!;
        const nxt = optimized[i + 1]!;
        const wasSamePair =
          cur.blockType === 'superset' &&
          nxt.blockType === 'superset' &&
          (!cur.supersetGroupId || !nxt.supersetGroupId || cur.supersetGroupId === nxt.supersetGroupId);
        if (wasSamePair) tryClaimPair(i, i + 1);
      }
    }
  } else if (plannedPairKeys.size > 0) {
    for (let i = 0; i < total - 1; i++) {
      if (pairedIndices.has(i)) continue;
      const key = `${optimized[i]!.id}__${optimized[i + 1]!.id}`;
      const rev = `${optimized[i + 1]!.id}__${optimized[i]!.id}`;
      if (plannedPairKeys.has(key) || plannedPairKeys.has(rev)) {
        tryClaimPair(i, i + 1);
      }
    }
  }

  interface PairInfo {
    fi: number;
    si: number;
    letter: string;
    roundRest: number;
  }
  const pairByFirstIdx = new Map<number, PairInfo>();
  const pairBySecondIdx = new Map<number, PairInfo>();
  pairSlots
    .sort((a, b) => a[0] - b[0])
    .forEach(([fi, si], pNo) => {
      const letter = String.fromCharCode(65 + pNo);
      const roundRest = pNo === 0 && style === 'superset' ? midRest : supersetRest;
      const info = { fi, si, letter, roundRest };
      pairByFirstIdx.set(fi, info);
      pairBySecondIdx.set(si, info);
    });

  let straightSeq = 0;
  const structured = optimized.map((rawEx, idx) => {
    const ex = { ...rawEx };
    delete ex.supersetGroupId;
    delete ex.supersetRole;
    delete ex.supersetPartnerIdx;
    delete ex.supersetPartnerName;
    delete ex.transitionRest;
    delete ex.roundRest;
    delete ex.pacedInfoStyle;

    const normTarget = normalizeExerciseTargetSpec(
      ex,
      (baseScheme && baseScheme.sets) || 3,
      (baseScheme && baseScheme.reps) || '8-12',
      catalog
    );
    ex.metricMode = normTarget.metricMode;
    ex.isCardioMinutes = Boolean(normTarget.isCardioMinutes);
    ex.isTimeBased = Boolean(normTarget.isTimeBased);
    ex.isBodyweight = Boolean(normTarget.isBodyweight);
    ex.targetSets = normTarget.sets;
    if (normTarget.metricMode === 'cardio_min') ex.sets = 1;
    ex.targetReps = normTarget.reps;

    if (pairByFirstIdx.has(idx)) {
      const info = pairByFirstIdx.get(idx)!;
      ex.blockType = 'superset';
      ex.blockLabel = `${info.letter}1`;
      ex.blockHeader =
        style === 'superset_light'
          ? `KAPANIŞ SÜPERSETİ BLOK ${info.letter} (${info.letter}1 + ${info.letter}2 Peş Peşe • Tur Sonu ${info.roundRest} sn Dinlenme)`
          : `SÜPERSET BLOK ${info.letter} (${info.letter}1 + ${info.letter}2 Dinlenmeden Peş Peşe • Tur Sonu ${info.roundRest} sn Dinlenme)`;
      ex.customRest = 0;
    } else if (pairBySecondIdx.has(idx)) {
      const info = pairBySecondIdx.get(idx)!;
      ex.blockType = 'superset';
      ex.blockLabel = `${info.letter}2`;
      ex.blockHeader = null;
      ex.customRest = info.roundRest;
    } else if (
      style === 'paced_strength' ||
      style === 'paced_hypertrophy' ||
      style === 'paced_conditioning' ||
      style === 'paced'
    ) {
      ex.blockType = 'paced';
      ex.blockLabel = `DK ${idx + 1}`;
      const pacedTitleMap: Record<string, string> = {
        paced_strength: 'SÜRELİ TUR: GÜÇ',
        paced_hypertrophy: 'SÜRELİ TUR: KAS GELİŞİMİ',
        paced_conditioning: 'SÜRELİ TUR: KONDİSYON',
        paced: 'SÜRELİ TUR',
      };
      ex.blockHeader = idx === 0 ? (pacedTitleMap[style] || 'SÜRELİ TUR') : null;
      ex.pacedInfoStyle = idx === 0 ? style : null;
      ex.customRest = (baseScheme && baseScheme.rest) || 30;
    } else if (style === 'complex' || style === 'flow') {
      ex.blockType = 'complex';
      ex.blockLabel = `İstasyon ${idx + 1}`;
      ex.blockHeader =
        idx === 0
          ? `ÇELİK AKIŞI • KESİNTİSİZ KOMPLEKS (4 Tur • Tur Sonu ${(baseScheme && baseScheme.rest) || 90} sn Dinlenme)`
          : null;
      ex.customRest = idx === total - 1 ? ((baseScheme && baseScheme.rest) || 90) : 0;
    } else {
      straightSeq++;
      ex.blockType = 'straight';
      ex.blockLabel = String(straightSeq);
      if (style === 'superset') {
        const rSec = straightSeq === 1 ? straightRest : straightSeq <= 2 ? 75 : supersetRest;
        ex.blockHeader =
          straightSeq === 1
            ? `BLOK 1: ANA BİLEŞİK DÜZ SET (${rSec} sn Tam Dinlenme)`
            : `BLOK ${straightSeq}: TAMAMLAYICI DÜZ SET (${rSec} sn Dinlenme)`;
        ex.customRest = rSec;
      } else if (style === 'superset_intense') {
        ex.blockHeader = `GÜVENLİ DÜZ SET ${straightSeq} (${straightRest} sn Dinlenme)`;
        ex.customRest = straightRest;
      } else if (style === 'superset_light') {
        ex.blockHeader =
          straightSeq === 1 ? `DÜZ SET BLOKLARI (75-${straightRest} sn Tam Toparlanma)` : null;
        ex.customRest = idx === 0 ? straightRest : 75;
      } else {
        ex.blockHeader =
          idx === 0
            ? `KLASİK DÜZ SET BLOKLARI (Set Arası ${(baseScheme && baseScheme.rest) || 75} sn Dinlenme)`
            : null;
        ex.customRest = (baseScheme && baseScheme.rest) || 75;
      }
    }
    return ex;
  });

  pairSlots.forEach(([fi, si], pNo) => {
    const exA = structured[fi];
    const exB = structured[si];
    if (!exA || !exB) return;
    const letter = String.fromCharCode(65 + pNo);
    const roundRest = pNo === 0 && style === 'superset' ? midRest : supersetRest;
    const eqSets = Math.max(Number(exA.targetSets || 3), Number(exB.targetSets || 3));
    exA.targetSets = eqSets;
    exB.targetSets = eqSets;
    if (exA.metricMode !== 'cardio_min') exA.sets = eqSets;
    if (exB.metricMode !== 'cardio_min') exB.sets = eqSets;
    exA.supersetGroupId = letter;
    exB.supersetGroupId = letter;
    exA.supersetRole = 1;
    exB.supersetRole = 2;
    exA.supersetPartnerIdx = si;
    exB.supersetPartnerIdx = fi;
    exA.supersetPartnerName = exB.name;
    exB.supersetPartnerName = exA.name;
    exA.transitionRest = 0;
    exB.transitionRest = 0;
    exA.roundRest = roundRest;
    exB.roundRest = roundRest;
    exA.customRest = 0;
    exB.customRest = roundRest;
  });

  return structured;
}

export function evaluateWorkoutOrderMetrics(
  exercises: readonly BiomechExerciseLike[],
  rawStyle: unknown = 'superset',
  catalog: readonly CatalogExercise[] = getBaseExercises()
): WorkoutOrderMetrics {
  const list = Array.isArray(exercises) ? exercises.filter(Boolean) : [];
  const style = normalizeLegacyWorkoutStyle(rawStyle);
  const metrics: WorkoutOrderMetrics = {
    tierInversions: 0,
    b2Violations: 0,
    coreCardioBeforeLift: 0,
    calfBeforeOther: 0,
    invalidPairs: 0,
    consecutiveAxial: 0,
    consecutiveHeavyGrip: 0,
    postureSwitches: 0,
    pairScoreTotal: 0,
    totalPairs: 0,
  };
  const isFlow = style === 'complex' || style === 'flow';
  let seenCoreCardio = false;

  for (let i = 0; i < list.length; i++) {
    const pi = getExerciseBiomechOrderProfile(list[i]!, catalog);
    if (!isFlow && (pi.majorGroup === 'core' || pi.isCardioLike)) seenCoreCardio = true;
    if (
      !isFlow &&
      seenCoreCardio &&
      pi.majorGroup !== 'core' &&
      !pi.isCardioLike &&
      pi.majorGroup !== 'carry' &&
      !pi.isBurnout
    ) {
      metrics.coreCardioBeforeLift++;
    }
    if (i < list.length - 1) {
      const pj = getExerciseBiomechOrderProfile(list[i + 1]!, catalog);
      if (!isFlow && getExerciseOrderTier(list[i]!, style, catalog) > getExerciseOrderTier(list[i + 1]!, style, catalog)) {
        metrics.tierInversions++;
      }
      if (!isFlow && pi.majorGroup === 'calves' && pj.tier <= 3 && pj.majorGroup !== 'calves' && pj.majorGroup !== 'traps') {
        metrics.calfBeforeOther++;
      }
      if (pi.axialLoad >= 2 && pj.axialLoad >= 2) metrics.consecutiveAxial++;
      if (pi.gripLoad >= 2 && pj.gripLoad >= 2) metrics.consecutiveHeavyGrip++;
      if (isFloorPosture(pi.posture) !== isFloorPosture(pj.posture)) metrics.postureSwitches++;
    }
    if (!isFlow) {
      for (let j = i + 1; j < list.length; j++) {
        if (hasSynergistPreExhaustionViolation(list[i]!, list[j]!, style, catalog)) {
          metrics.b2Violations++;
        }
      }
    }
    if (list[i]!.blockType === 'superset' && list[i]!.supersetRole === 1 && list[i + 1]) {
      metrics.totalPairs++;
      if (!isSupersetPairValid(list[i]!, list[i + 1]!, catalog)) metrics.invalidPairs++;
      else metrics.pairScoreTotal += getSupersetCompatibilityScore(list[i]!, list[i + 1]!, catalog);
    }
  }
  return metrics;
}

export function validateAiOrderingProposal<T extends BiomechExerciseLike>(
  baseExercises: readonly T[],
  rawStyle: unknown,
  proposedOrderIds: readonly string[] | null,
  proposedPairs: ReadonlyArray<readonly [string, string]> | null = null,
  catalog: readonly CatalogExercise[] = getBaseExercises()
): AiOrderingValidationResult {
  const base = Array.isArray(baseExercises) ? baseExercises.filter(Boolean) : [];
  const style = normalizeLegacyWorkoutStyle(rawStyle || 'superset');
  if (base.length < 2) return { ok: false, reason: 'insufficient_exercises' };

  const byId = new Map<string, T>();
  for (const ex of base) {
    if (ex?.id) byId.set(String(ex.id), ex);
  }

  let candidateList: T[] = [...base];
  if (Array.isArray(proposedOrderIds) && proposedOrderIds.length > 0) {
    if (proposedOrderIds.length !== base.length) return { ok: false, reason: 'id_count_mismatch' };
    const seen = new Set<string>();
    const built: T[] = [];
    for (const rawId of proposedOrderIds) {
      const key = String(rawId || '').trim();
      const found = byId.get(key);
      if (!found || seen.has(key)) return { ok: false, reason: 'invalid_or_duplicate_id' };
      seen.add(key);
      built.push(found);
    }
    candidateList = built;
  }

  let explicitPairs: Array<[string, string]> | null = null;
  if (Array.isArray(proposedPairs)) {
    explicitPairs = [];
    const idxById = new Map<string, number>();
    candidateList.forEach((ex, i) => idxById.set(String(ex.id), i));
    const usedInPair = new Set<string>();
    for (const pair of proposedPairs) {
      if (!Array.isArray(pair) || pair.length !== 2) return { ok: false, reason: 'malformed_pair' };
      const aId = String(pair[0] || '').trim();
      const bId = String(pair[1] || '').trim();
      const ia = idxById.get(aId);
      const ib = idxById.get(bId);
      if (ia === undefined || ib === undefined || usedInPair.has(aId) || usedInPair.has(bId)) {
        return { ok: false, reason: 'invalid_pair_ids' };
      }
      if (Math.abs(ia - ib) !== 1) return { ok: false, reason: 'non_adjacent_pair' };
      const first = ia < ib ? candidateList[ia]! : candidateList[ib]!;
      const second = ia < ib ? candidateList[ib]! : candidateList[ia]!;
      if (!isSupersetPairValid(first, second, catalog)) {
        return { ok: false, reason: 'biomech_invalid_pair' };
      }
      usedInPair.add(aId);
      usedInPair.add(bId);
      explicitPairs.push([first.id, second.id]);
    }
  }

  const baseStructured = assignAcademicBlockStructure(base, style, null, { preserveOrder: true }, catalog);
  const candStructured = assignAcademicBlockStructure(
    candidateList,
    style,
    null,
    {
      preserveOrder: true,
      explicitPairs: explicitPairs !== null ? explicitPairs : undefined,
    },
    catalog
  );
  const bm = evaluateWorkoutOrderMetrics(baseStructured, style, catalog);
  const cm = evaluateWorkoutOrderMetrics(candStructured, style, catalog);

  if (cm.tierInversions > bm.tierInversions) return { ok: false, reason: 'new_tier_inversion' };
  if (cm.b2Violations > bm.b2Violations) return { ok: false, reason: 'new_b2_violation' };
  if (cm.coreCardioBeforeLift > bm.coreCardioBeforeLift) return { ok: false, reason: 'new_core_cardio_before_lift' };
  if (cm.calfBeforeOther > bm.calfBeforeOther) return { ok: false, reason: 'new_calf_before_other' };
  if (cm.invalidPairs > 0) return { ok: false, reason: 'invalid_pair_remaining' };
  if (cm.consecutiveAxial > bm.consecutiveAxial) return { ok: false, reason: 'more_consecutive_axial' };
  if (cm.consecutiveHeavyGrip > bm.consecutiveHeavyGrip) return { ok: false, reason: 'more_consecutive_grip' };

  const baseScore = bm.pairScoreTotal - bm.postureSwitches * 14 - bm.consecutiveAxial * 40 - bm.consecutiveHeavyGrip * 30;
  const candScore = cm.pairScoreTotal - cm.postureSwitches * 14 - cm.consecutiveAxial * 40 - cm.consecutiveHeavyGrip * 30;
  if (candScore < baseScore) return { ok: false, reason: 'worse_total_score' };

  return {
    ok: true,
    exercises: candidateList,
    explicitPairs,
    reason: 'accepted',
    scoreDelta: candScore - baseScore,
  };
}

export function getDefaultExerciseTimingSpec(
  exOrId: BiomechExerciseLike | string | null | undefined,
  catalog: readonly CatalogExercise[] = getBaseExercises()
): ExerciseTimingSpec {
  const exObj = findDbByIdOrName(exOrId, catalog);
  const exId = exObj ? exObj.id : typeof exOrId === 'string' ? exOrId : exOrId?.id || '';

  if (DURATION_EXCLUDED_CARDIO_IDS.has(exId)) {
    return {
      id: exId,
      group: 'Açık Kardiyo (Süre Dışı)',
      mode: 'cardio_min',
      repSec: 60,
      sideMultiplier: 1,
      defaultReps: 20,
      setupSec: 0,
      excludedFromDurationCalc: true,
    };
  }
  if (exId && EXERCISE_TIMING_LOOKUP_MAP[exId]) {
    return { ...EXERCISE_TIMING_LOOKUP_MAP[exId]! };
  }

  const metricMode = getExerciseMetricMode(exObj ?? { id: exId }, catalog);
  if (metricMode === 'cardio_min') {
    return {
      id: exId,
      group: 'Açık Kardiyo (Süre Dışı)',
      mode: 'cardio_min',
      repSec: 60,
      sideMultiplier: 1,
      defaultReps: 20,
      setupSec: 0,
      excludedFromDurationCalc: true,
    };
  }
  if (metricMode === 'time_sec') {
    const isUni = /side|suitcase|waiter|cross_body|tek/i.test(`${exId} ${exObj?.name || ''}`);
    return {
      id: exId,
      group: 'Süreli / Taşıma',
      mode: 'time_sec',
      repSec: 1,
      sideMultiplier: isUni ? 2 : 1,
      defaultReps: 30,
      setupSec: 8,
      excludedFromDurationCalc: false,
    };
  }

  const eq = exObj?.equipment || '';
  const isComp = Boolean(exObj?.isComplex);
  const isCompound = exObj?.mechanic === 'compound';
  return {
    id: exId,
    group: isComp ? 'Kompleks' : isCompound ? 'Bileşik' : 'İzolasyon',
    mode: 'reps',
    repSec: isComp ? 5.0 : isCompound ? 3.5 : 2.7,
    sideMultiplier: 1,
    defaultReps: 12,
    setupSec: eq === 'barbell' ? 12 : isCompound ? 9 : 6,
    excludedFromDurationCalc: false,
  };
}

export function getExerciseBiomechTimingProfile(
  exOrId: BiomechExerciseLike | string | null | undefined,
  overrides: Readonly<Record<string, ExerciseTimingOverride>> = {},
  catalog: readonly CatalogExercise[] = getBaseExercises()
): ExerciseTimingProfile {
  const base = getDefaultExerciseTimingSpec(exOrId, catalog);
  const ed = base.id && overrides[base.id] ? overrides[base.id]! : {};
  const repSec = ed.repSec !== undefined && Number(ed.repSec) > 0 ? Number(ed.repSec) : base.repSec;
  const defaultReps =
    ed.defaultReps !== undefined && Number(ed.defaultReps) >= 1 ? Number(ed.defaultReps) : base.defaultReps;
  const sideMultiplier =
    ed.sideMultiplier !== undefined && Number(ed.sideMultiplier) >= 1
      ? Number(ed.sideMultiplier)
      : base.sideMultiplier;
  const setupSec = ed.setupSec !== undefined && Number(ed.setupSec) >= 0 ? Number(ed.setupSec) : base.setupSec;

  const isModified = Boolean(
    (ed.repSec !== undefined && Number(ed.repSec) !== base.repSec) ||
      (ed.defaultReps !== undefined && Number(ed.defaultReps) !== base.defaultReps) ||
      (ed.sideMultiplier !== undefined && Number(ed.sideMultiplier) !== base.sideMultiplier) ||
      (ed.setupSec !== undefined && Number(ed.setupSec) !== base.setupSec)
  );
  const oneSetActiveSec = base.excludedFromDurationCalc ? 0 : Math.round(repSec * defaultReps * sideMultiplier);
  const oneSetTotalSec = base.excludedFromDurationCalc ? 0 : oneSetActiveSec + Math.round(setupSec);

  return {
    ...base,
    repSec,
    defaultReps,
    sideMultiplier,
    setupSec,
    isModified,
    oneSetActiveSec,
    oneSetTotalSec,
  };
}

export function parseTargetRepsCount(repsSpec: unknown, fallbackDefaultReps = 12): number {
  if (typeof repsSpec === 'number' && Number.isFinite(repsSpec) && repsSpec > 0) {
    return repsSpec;
  }
  const str = String(repsSpec || '').trim();
  if (!str) return Number(fallbackDefaultReps) || 12;
  const rangeMatch = str.match(/(\d+(?:\.\d+)?)\s*[-–—]\s*(\d+(?:\.\d+)?)/);
  if (rangeMatch) {
    const lo = Number.parseFloat(rangeMatch[1]!);
    const hi = Number.parseFloat(rangeMatch[2]!);
    const fb = Number(fallbackDefaultReps) || 12;
    if (fb >= lo && fb <= hi) return fb;
    return Math.round(((lo + hi) / 2) * 10) / 10;
  }
  const singleMatch = str.match(/(\d+(?:\.\d+)?)/);
  if (singleMatch) return Number.parseFloat(singleMatch[1]!);
  return Number(fallbackDefaultReps) || 12;
}

export function estimateSingleExerciseSetWorkSec(
  ex: BiomechExerciseLike | null | undefined,
  repsSpec: unknown = null,
  overrides: Readonly<Record<string, ExerciseTimingOverride>> = {},
  catalog: readonly CatalogExercise[] = getBaseExercises()
): number {
  if (!ex) return 0;
  const profile = getExerciseBiomechTimingProfile(ex, overrides, catalog);
  if (profile.excludedFromDurationCalc || profile.mode === 'cardio_min') return 0;
  const rawReps = repsSpec !== null && repsSpec !== undefined ? repsSpec : (ex.targetReps ?? ex.reps);
  const effectiveTarget = parseTargetRepsCount(rawReps, profile.defaultReps);
  if (profile.mode === 'time_sec') {
    return Math.round(effectiveTarget * profile.sideMultiplier) + Math.round(profile.setupSec);
  }
  return Math.round(profile.repSec * effectiveTarget * profile.sideMultiplier) + Math.round(profile.setupSec);
}

export function estimateWorkoutMainDurationSec(
  exercises: readonly BiomechExerciseLike[],
  rawStyle: unknown = 'superset',
  scheme: Partial<RepAndRestScheme> | null = null,
  overrides: Readonly<Record<string, ExerciseTimingOverride>> = {},
  catalog: readonly CatalogExercise[] = getBaseExercises()
): WorkoutDurationEstimate {
  const list = Array.isArray(exercises) ? exercises.filter(Boolean) : [];
  if (list.length === 0) {
    return { totalSec: 0, totalMinutes: 0, totalSets: 0, perExerciseSec: [] };
  }
  const style = String(rawStyle || 'superset').trim().toLowerCase();
  const defaultSets = (scheme && Number(scheme.sets)) || 3;
  const defaultRest = (scheme && Number(scheme.rest)) || 60;
  const straightRest = (scheme && Number(scheme.straightRest)) || defaultRest || 75;
  const supersetRest = (scheme && Number(scheme.supersetRest)) || defaultRest || 45;

  let totalSec = 0;
  let totalSets = 0;
  const perExerciseSec: WorkoutDurationEstimate['perExerciseSec'] = [];

  const getSetsCount = (ex: BiomechExerciseLike) =>
    Math.max(1, Number(ex.targetSets || ex.sets || defaultSets) || 3);
  const getWorkSec = (ex: BiomechExerciseLike) =>
    estimateSingleExerciseSetWorkSec(ex, ex.targetReps || ex.reps || scheme?.reps, overrides, catalog);

  if (style === 'complex' || style === 'flow') {
    const rounds = getSetsCount(list[0]!);
    let roundWork = 0;
    list.forEach((ex, idx) => {
      const ws = getWorkSec(ex);
      roundWork += ws;
      totalSets += getSetsCount(ex);
      perExerciseSec.push({ id: ex.id, sets: getSetsCount(ex), setWorkSec: ws, blockSec: ws * rounds });
      if (idx < list.length - 1) roundWork += 4;
    });
    const lastEx = list[list.length - 1]!;
    const restBetweenRounds = Math.max(45, Number(lastEx.customRest) || 90);
    totalSec = rounds * roundWork + Math.max(0, rounds - 1) * restBetweenRounds;
    return {
      totalSec: Math.round(totalSec),
      totalMinutes: Math.max(1, Math.round(totalSec / 60)),
      totalSets,
      perExerciseSec,
    };
  }

  if (style.startsWith('paced')) {
    for (const ex of list) {
      const sets = getSetsCount(ex);
      const ws = getWorkSec(ex);
      const rest = ex.customRest !== undefined && ex.customRest !== null ? Number(ex.customRest) : defaultRest;
      const blockSec = sets * Math.max(60, ws + rest) + 15;
      totalSec += blockSec;
      totalSets += sets;
      perExerciseSec.push({ id: ex.id, sets, setWorkSec: ws, blockSec });
    }
    return {
      totalSec: Math.round(totalSec),
      totalMinutes: Math.max(1, Math.round(totalSec / 60)),
      totalSets,
      perExerciseSec,
    };
  }

  const hasPreAssignedSupersets = list.some((ex) => ex.blockType === 'superset');
  let i = 0;
  while (i < list.length) {
    const cur = list[i]!;
    const next = i + 1 < list.length ? list[i + 1]! : null;
    let isPairedSuperset = false;

    if (hasPreAssignedSupersets) {
      if (cur.blockType === 'superset' && next && next.blockType === 'superset') {
        const cLbl = String(cur.blockLabel || '');
        const nLbl = String(next.blockLabel || '');
        if (!cLbl || !nLbl || cLbl[0] === nLbl[0]) {
          isPairedSuperset = true;
        }
      }
    } else if (next) {
      if (style === 'superset_intense') {
        isPairedSuperset = i % 2 === 0;
      } else if (style === 'superset') {
        isPairedSuperset = (i === 1 && list.length >= 3) || (i === 4 && list.length >= 6);
      } else if (style === 'superset_light') {
        isPairedSuperset = list.length >= 3 && i === list.length - 2;
      }
    }

    if (isPairedSuperset && next) {
      const sets1 = getSetsCount(cur);
      const sets2 = getSetsCount(next);
      const rounds = Math.max(sets1, sets2);
      const ws1 = getWorkSec(cur);
      const ws2 = getWorkSec(next);
      const roundRest =
        Number(next.customRest !== undefined ? next.customRest : cur.customRest || supersetRest) ||
        supersetRest;
      const blockTransition = i + 2 < list.length ? 25 : 0;
      const roundActive = ws1 + 10 + ws2;
      const blockSec = rounds * roundActive + Math.max(0, rounds - 1) * roundRest + blockTransition;
      totalSec += blockSec;
      totalSets += sets1 + sets2;
      perExerciseSec.push({ id: cur.id, sets: sets1, setWorkSec: ws1, blockSec: Math.round(blockSec / 2) });
      perExerciseSec.push({ id: next.id, sets: sets2, setWorkSec: ws2, blockSec: Math.round(blockSec / 2) });
      i += 2;
    } else {
      const sets = getSetsCount(cur);
      const ws = getWorkSec(cur);
      const rest = cur.customRest !== undefined && cur.customRest !== null ? Number(cur.customRest) : straightRest;
      const blockTransition = i + 1 < list.length ? 25 : 0;
      const blockSec = sets * ws + Math.max(0, sets - 1) * rest + blockTransition;
      totalSec += blockSec;
      totalSets += sets;
      perExerciseSec.push({ id: cur.id, sets, setWorkSec: ws, blockSec });
      i += 1;
    }
  }

  return {
    totalSec: Math.round(totalSec),
    totalMinutes: Math.max(1, Math.round(totalSec / 60)),
    totalSets,
    perExerciseSec,
  };
}
