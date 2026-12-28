/**
 * Reusable declarative cartoon face expression dataset.
 * Shared across all characters, worlds, UI pickers, and future AI CLI scripts.
 *
 * Includes:
 * - Gender-aware visual presets (`male`, `female`, `neutral`)
 * - 40 expressions across `positive`, `neutral`, `negative`, and `talking` categories
 * - Lip-sync viseme templates (`talking_m`, `talking_a`, `talking_i`, `talking_u`, `talking_e`, `talking_o`, `talking_f`)
 * - Talking sequence presets for dialogue animation
 */

export type FaceGender = 'male' | 'female' | 'neutral'

export type ExpressionCategory = 'positive' | 'neutral' | 'negative' | 'talking'

export type EyeStyle =
  | 'normal'
  | 'happy_arc'
  | 'wink_left'
  | 'wink_right'
  | 'wide'
  | 'narrow'
  | 'closed'
  | 'angry'
  | 'sad'
  | 'sparkle'
  | 'dizzy'
  | 'heart'
  | 'side_left'
  | 'side_right'

export type BrowStyle =
  | 'neutral'
  | 'happy'
  | 'raised'
  | 'angry'
  | 'sad'
  | 'worried'
  | 'confused'
  | 'smirk'
  | 'focused'
  | 'surprised'

export type MouthStyle =
  | 'smile'
  | 'grin'
  | 'laugh'
  | 'neutral'
  | 'serious'
  | 'sad'
  | 'cry'
  | 'angry'
  | 'furious'
  | 'surprised'
  | 'shocked'
  | 'shy'
  | 'smirk'
  | 'worried'
  | 'confused'
  | 'sleepy'
  | 'thinking'
  | 'proud'
  | 'determined'
  | 'cheeky'
  | 'love'
  // Talking / lip-sync viseme mouth templates
  | 'talk_m' // M, B, P (closed lips)
  | 'talk_a' // A (wide open)
  | 'talk_i' // I, E (wide smile-like)
  | 'talk_u' // U, W (small rounded)
  | 'talk_e' // E, AE (medium open)
  | 'talk_o' // O (round open)
  | 'talk_f' // F, V (upper teeth on lower lip)
  | 'talk_happy'
  | 'talk_angry'
  | 'talk_sad'

export type FaceExpressionId =
  // Positive (10)
  | 'happy'
  | 'smile'
  | 'grin'
  | 'laughing'
  | 'excited'
  | 'proud'
  | 'wink'
  | 'shy'
  | 'love'
  | 'cheeky'
  // Neutral / activity (8)
  | 'neutral'
  | 'calm'
  | 'thinking'
  | 'working'
  | 'explaining'
  | 'confused'
  | 'sleepy'
  | 'curious'
  // Negative / dramatic (12)
  | 'sad'
  | 'crying'
  | 'angry'
  | 'furious'
  | 'worried'
  | 'scared'
  | 'surprised'
  | 'shocked'
  | 'serious'
  | 'smirk'
  | 'tired'
  | 'nervous'
  // Talking / lip-sync templates (10)
  | 'talking_m'
  | 'talking_a'
  | 'talking_i'
  | 'talking_u'
  | 'talking_e'
  | 'talking_o'
  | 'talking_f'
  | 'talking_happy'
  | 'talking_angry'
  | 'talking_sad'

export interface GenderFaceStyle {
  id: FaceGender
  label: string
  /** Relative eyebrow stroke thickness in px (on 256×256 canvas) */
  browWidth: number
  /** Extra upward arch factor for eyebrows */
  browArch: number
  /** Horizontal & vertical eye radius multipliers */
  eyeScaleX: number
  eyeScaleY: number
  /** Default eyelashes enabled */
  lashes: boolean
  /** Eyelash arc thickness */
  lashWidth: number
  /** Default rosy cheek blush */
  defaultBlush: boolean
  /** Base blush alpha when enabled */
  blushAlpha: number
  /** Default subtle chin stubble */
  defaultStubble: boolean
  /** Default mouth outline thickness */
  mouthLineWidth: number
  /** Subtle lip tint (used on female or custom profiles) */
  defaultLipColor?: string
  /** Slight nose softness */
  noseAlpha: number
  /** Larger specular catchlights for softer/cuter look */
  catchlightScale: number
}

export interface FaceExpressionSpec {
  id: FaceExpressionId
  label: string
  category: ExpressionCategory
  eyes: EyeStyle
  brows: BrowStyle
  mouth: MouthStyle
  /** Additional blush intensity (0–1) */
  blushLevel: number
  /** Show tear drop(s) */
  tear?: boolean
  /** Show comic sweat drop */
  sweat?: boolean
  /** Show tiny sparkle highlight near cheeks/eyes */
  sparkle?: boolean
  /** Viseme phonetic hint for talking templates */
  phonemeHint?: string
  /** Optional description for UI tooltips or CLI docs */
  description: string
}

export const GENDER_FACE_STYLES: Record<FaceGender, GenderFaceStyle> = {
  male: {
    id: 'male',
    label: 'Cowok',
    browWidth: 11.5,
    browArch: 0.72,
    eyeScaleX: 0.94,
    eyeScaleY: 0.92,
    lashes: false,
    lashWidth: 0,
    defaultBlush: false,
    blushAlpha: 0.22,
    defaultStubble: false,
    mouthLineWidth: 7.5,
    noseAlpha: 0.26,
    catchlightScale: 0.92,
  },
  female: {
    id: 'female',
    label: 'Cewek',
    browWidth: 7.5,
    browArch: 1.32,
    eyeScaleX: 1.08,
    eyeScaleY: 1.12,
    lashes: true,
    lashWidth: 6.5,
    defaultBlush: true,
    blushAlpha: 0.36,
    defaultStubble: false,
    mouthLineWidth: 6.0,
    defaultLipColor: '#d97a76',
    noseAlpha: 0.16,
    catchlightScale: 1.14,
  },
  neutral: {
    id: 'neutral',
    label: 'Netral',
    browWidth: 9.5,
    browArch: 1.0,
    eyeScaleX: 1.0,
    eyeScaleY: 1.0,
    lashes: false,
    lashWidth: 5.5,
    defaultBlush: false,
    blushAlpha: 0.28,
    defaultStubble: false,
    mouthLineWidth: 6.8,
    noseAlpha: 0.22,
    catchlightScale: 1.0,
  },
}

export const FACE_EXPRESSION_DATASET: Record<FaceExpressionId, FaceExpressionSpec> = {
  // --- POSITIVE ---
  happy: {
    id: 'happy',
    label: 'Senang',
    category: 'positive',
    eyes: 'normal',
    brows: 'happy',
    mouth: 'smile',
    blushLevel: 0.2,
    description: 'Senyum ceria standar yang ramah.',
  },
  smile: {
    id: 'smile',
    label: 'Senyum Lembut',
    category: 'positive',
    eyes: 'normal',
    brows: 'neutral',
    mouth: 'smile',
    blushLevel: 0.15,
    description: 'Senyum tipis santai.',
  },
  grin: {
    id: 'grin',
    label: 'Nyengir',
    category: 'positive',
    eyes: 'normal',
    brows: 'happy',
    mouth: 'grin',
    blushLevel: 0.25,
    description: 'Senyum lebar dengan gigi terlihat.',
  },
  laughing: {
    id: 'laughing',
    label: 'Ketawa',
    category: 'positive',
    eyes: 'happy_arc',
    brows: 'happy',
    mouth: 'laugh',
    blushLevel: 0.65,
    description: 'Tertawa lepas dengan mata melengkung.',
  },
  excited: {
    id: 'excited',
    label: 'Antusias',
    category: 'positive',
    eyes: 'sparkle',
    brows: 'raised',
    mouth: 'laugh',
    blushLevel: 0.45,
    sparkle: true,
    description: 'Sangat bersemangat dengan mata berbinar.',
  },
  proud: {
    id: 'proud',
    label: 'Bangga',
    category: 'positive',
    eyes: 'closed',
    brows: 'happy',
    mouth: 'proud',
    blushLevel: 0.25,
    description: 'Puas dan bangga dengan mata terpejam.',
  },
  wink: {
    id: 'wink',
    label: 'Kedip',
    category: 'positive',
    eyes: 'wink_right',
    brows: 'happy',
    mouth: 'smile',
    blushLevel: 0.35,
    description: 'Mengedipkan satu mata sambil tersenyum.',
  },
  shy: {
    id: 'shy',
    label: 'Malu-malu',
    category: 'positive',
    eyes: 'side_left',
    brows: 'worried',
    mouth: 'shy',
    blushLevel: 0.85,
    sweat: true,
    description: 'Tersipu malu dengan pipi merona.',
  },
  love: {
    id: 'love',
    label: 'Jatuh Hati',
    category: 'positive',
    eyes: 'heart',
    brows: 'happy',
    mouth: 'love',
    blushLevel: 0.8,
    sparkle: true,
    description: 'Mata berbentuk hati penuh rasa suka.',
  },
  cheeky: {
    id: 'cheeky',
    label: 'Jahil',
    category: 'positive',
    eyes: 'wink_left',
    brows: 'smirk',
    mouth: 'cheeky',
    blushLevel: 0.35,
    description: 'Ekspresi jahil menjulurkan lidah.',
  },

  // --- NEUTRAL / ACTIVITY ---
  neutral: {
    id: 'neutral',
    label: 'Netral',
    category: 'neutral',
    eyes: 'normal',
    brows: 'neutral',
    mouth: 'neutral',
    blushLevel: 0,
    description: 'Ekspresi datar biasa tanpa emosi kuat.',
  },
  calm: {
    id: 'calm',
    label: 'Tenang',
    category: 'neutral',
    eyes: 'closed',
    brows: 'neutral',
    mouth: 'smile',
    blushLevel: 0.1,
    description: 'Rileks dan tenang dengan mata terpejam.',
  },
  thinking: {
    id: 'thinking',
    label: 'Berpikir',
    category: 'neutral',
    eyes: 'side_right',
    brows: 'confused',
    mouth: 'thinking',
    blushLevel: 0,
    description: 'Melirik ke samping sambil berpikir.',
  },
  working: {
    id: 'working',
    label: 'Fokus Kerja',
    category: 'neutral',
    eyes: 'narrow',
    brows: 'focused',
    mouth: 'determined',
    blushLevel: 0,
    description: 'Fokus bekerja dengan alis sedikit mengkerut.',
  },
  explaining: {
    id: 'explaining',
    label: 'Menjelaskan',
    category: 'neutral',
    eyes: 'normal',
    brows: 'raised',
    mouth: 'talk_e',
    blushLevel: 0.1,
    description: 'Sedang menjelaskan sesuatu kepada lawan bicara.',
  },
  confused: {
    id: 'confused',
    label: 'Bingung',
    category: 'neutral',
    eyes: 'normal',
    brows: 'confused',
    mouth: 'confused',
    blushLevel: 0,
    sweat: true,
    description: 'Alis tidak simetris dan mulut bergelombang.',
  },
  sleepy: {
    id: 'sleepy',
    label: 'Ngantuk',
    category: 'neutral',
    eyes: 'narrow',
    brows: 'sad',
    mouth: 'sleepy',
    blushLevel: 0,
    description: 'Mata sayu dan mulut menguap kecil.',
  },
  curious: {
    id: 'curious',
    label: 'Penasaran',
    category: 'neutral',
    eyes: 'wide',
    brows: 'raised',
    mouth: 'talk_u',
    blushLevel: 0.1,
    description: 'Mata membulat ingin tahu.',
  },

  // --- NEGATIVE / DRAMATIC ---
  sad: {
    id: 'sad',
    label: 'Sedih',
    category: 'negative',
    eyes: 'sad',
    brows: 'sad',
    mouth: 'sad',
    blushLevel: 0,
    description: 'Ekspresi murung dan sedih.',
  },
  crying: {
    id: 'crying',
    label: 'Menangis',
    category: 'negative',
    eyes: 'closed',
    brows: 'worried',
    mouth: 'cry',
    blushLevel: 0.35,
    tear: true,
    description: 'Menangis dengan air mata mengalir.',
  },
  angry: {
    id: 'angry',
    label: 'Marah',
    category: 'negative',
    eyes: 'angry',
    brows: 'angry',
    mouth: 'angry',
    blushLevel: 0.25,
    description: 'Alis menukik marah dan mulut cemberut tegas.',
  },
  furious: {
    id: 'furious',
    label: 'Geram',
    category: 'negative',
    eyes: 'angry',
    brows: 'angry',
    mouth: 'furious',
    blushLevel: 0.45,
    description: 'Sangat marah dengan gigi menggertak.',
  },
  worried: {
    id: 'worried',
    label: 'Khawatir',
    category: 'negative',
    eyes: 'sad',
    brows: 'worried',
    mouth: 'worried',
    blushLevel: 0,
    sweat: true,
    description: 'Cemas dan khawatir dengan keringat dingin.',
  },
  scared: {
    id: 'scared',
    label: 'Takut',
    category: 'negative',
    eyes: 'wide',
    brows: 'worried',
    mouth: 'shocked',
    blushLevel: 0,
    sweat: true,
    description: 'Terkejut ketakutan.',
  },
  surprised: {
    id: 'surprised',
    label: 'Kaget',
    category: 'negative',
    eyes: 'wide',
    brows: 'surprised',
    mouth: 'surprised',
    blushLevel: 0.1,
    description: 'Terkejut ringan dengan mulut huruf O.',
  },
  shocked: {
    id: 'shocked',
    label: 'Syok',
    category: 'negative',
    eyes: 'dizzy',
    brows: 'surprised',
    mouth: 'shocked',
    blushLevel: 0,
    sweat: true,
    description: 'Syok berat dengan mata berputar/pusing.',
  },
  serious: {
    id: 'serious',
    label: 'Serius',
    category: 'negative',
    eyes: 'narrow',
    brows: 'focused',
    mouth: 'serious',
    blushLevel: 0,
    description: 'Tatapan tegas dan mulut lurus serius.',
  },
  smirk: {
    id: 'smirk',
    label: 'Menyeringai',
    category: 'negative',
    eyes: 'narrow',
    brows: 'smirk',
    mouth: 'smirk',
    blushLevel: 0,
    description: 'Senyum miring percaya diri.',
  },
  tired: {
    id: 'tired',
    label: 'Lelah',
    category: 'negative',
    eyes: 'closed',
    brows: 'sad',
    mouth: 'neutral',
    blushLevel: 0,
    sweat: true,
    description: 'Kelelahan setelah bekerja.',
  },
  nervous: {
    id: 'nervous',
    label: 'Gugup',
    category: 'negative',
    eyes: 'side_left',
    brows: 'worried',
    mouth: 'talk_f',
    blushLevel: 0.2,
    sweat: true,
    description: 'Gugup sambil menggigit bibir.',
  },

  // --- TALKING / LIP-SYNC TEMPLATES ---
  talking_m: {
    id: 'talking_m',
    label: 'Ngomong M/B/P',
    category: 'talking',
    eyes: 'normal',
    brows: 'neutral',
    mouth: 'talk_m',
    blushLevel: 0.05,
    phonemeHint: 'M, B, P',
    description: 'Template bibir tertutup saat jeda atau huruf M/B/P.',
  },
  talking_a: {
    id: 'talking_a',
    label: 'Ngomong A',
    category: 'talking',
    eyes: 'normal',
    brows: 'raised',
    mouth: 'talk_a',
    blushLevel: 0.08,
    phonemeHint: 'A',
    description: 'Template mulut terbuka lebar untuk vokal A.',
  },
  talking_i: {
    id: 'talking_i',
    label: 'Ngomong I',
    category: 'talking',
    eyes: 'normal',
    brows: 'happy',
    mouth: 'talk_i',
    blushLevel: 0.08,
    phonemeHint: 'I, Y',
    description: 'Template mulut melebar tipis untuk vokal I.',
  },
  talking_u: {
    id: 'talking_u',
    label: 'Ngomong U',
    category: 'talking',
    eyes: 'normal',
    brows: 'neutral',
    mouth: 'talk_u',
    blushLevel: 0.08,
    phonemeHint: 'U, W',
    description: 'Template mulut bulat kecil untuk vokal U/W.',
  },
  talking_e: {
    id: 'talking_e',
    label: 'Ngomong E',
    category: 'talking',
    eyes: 'normal',
    brows: 'raised',
    mouth: 'talk_e',
    blushLevel: 0.08,
    phonemeHint: 'E, AE',
    description: 'Template mulut terbuka sedang untuk vokal E.',
  },
  talking_o: {
    id: 'talking_o',
    label: 'Ngomong O',
    category: 'talking',
    eyes: 'normal',
    brows: 'raised',
    mouth: 'talk_o',
    blushLevel: 0.08,
    phonemeHint: 'O',
    description: 'Template mulut bulat terbuka untuk vokal O.',
  },
  talking_f: {
    id: 'talking_f',
    label: 'Ngomong F/V',
    category: 'talking',
    eyes: 'normal',
    brows: 'neutral',
    mouth: 'talk_f',
    blushLevel: 0.05,
    phonemeHint: 'F, V',
    description: 'Template gigi atas menyentuh bibir bawah untuk F/V.',
  },
  talking_happy: {
    id: 'talking_happy',
    label: 'Ngomong Ceria',
    category: 'talking',
    eyes: 'happy_arc',
    brows: 'happy',
    mouth: 'talk_happy',
    blushLevel: 0.35,
    phonemeHint: 'Dialog senang',
    description: 'Template berbicara dengan nada gembira.',
  },
  talking_angry: {
    id: 'talking_angry',
    label: 'Ngomong Marah',
    category: 'talking',
    eyes: 'angry',
    brows: 'angry',
    mouth: 'talk_angry',
    blushLevel: 0.2,
    phonemeHint: 'Dialog marah',
    description: 'Template berbicara tegas/membentak.',
  },
  talking_sad: {
    id: 'talking_sad',
    label: 'Ngomong Sedih',
    category: 'talking',
    eyes: 'sad',
    brows: 'sad',
    mouth: 'talk_sad',
    blushLevel: 0,
    phonemeHint: 'Dialog sedih',
    description: 'Template berbicara dengan nada pelan/sedih.',
  },
}

export type TalkSequenceStyle = 'normal' | 'happy' | 'angry' | 'sad'

/** Ready-to-use lip-sync cycles for animating talking characters. */
export const TALK_SEQUENCES: Record<TalkSequenceStyle, FaceExpressionId[]> = {
  normal: ['talking_m', 'talking_a', 'talking_e', 'talking_i', 'talking_o', 'talking_u', 'talking_f', 'talking_e'],
  happy: ['talking_happy', 'talking_a', 'talking_i', 'talking_e', 'talking_happy', 'talking_o'],
  angry: ['talking_angry', 'talking_a', 'talking_o', 'talking_e', 'talking_angry'],
  sad: ['talking_sad', 'talking_u', 'talking_e', 'talking_m', 'talking_sad'],
}

export const ALL_FACE_EXPRESSION_IDS = Object.keys(FACE_EXPRESSION_DATASET) as FaceExpressionId[]

export function getGenderFaceStyle(gender: FaceGender = 'neutral'): GenderFaceStyle {
  return GENDER_FACE_STYLES[gender]
}

export function getExpressionSpec(id: FaceExpressionId): FaceExpressionSpec {
  return FACE_EXPRESSION_DATASET[id]
}

export function listExpressionsByCategory(category?: ExpressionCategory): FaceExpressionSpec[] {
  const all = Object.values(FACE_EXPRESSION_DATASET)
  return category ? all.filter((item) => item.category === category) : all
}
