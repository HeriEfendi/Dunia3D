import * as THREE from 'three'
import { createCartoonHuman, type CartoonHumanProfile, type CartoonPose } from '../../assets/humanoid'

export interface CharacterRosterEntry {
  id: string
  label: string
  role: string
  profile: CartoonHumanProfile
  defaultPose?: CartoonPose
}

/**
 * 10 distinct Roblox-LEGO cartoon human presets shared across player switching
 * and zone NPC roles. Thin declarative profiles over `createCartoonHuman(profile)`.
 */
export const CHARACTER_ROSTER: CharacterRosterEntry[] = [
  {
    id: 'farmer',
    label: 'Pak Tani',
    role: 'Petani Utama',
    profile: {
      name: 'Pak Tani',
      assetId: 'character.cartoon.farmer.v1',
      scale: 1.06,
      gender: 'male',
      skinColor: '#e8b588',
      hairColor: '#432f24',
      hairStyle: 'side_part',
      eyeColor: '#3a2417',
      browColor: '#3a281e',
      stubble: true,
      expression: 'happy',
      shirtColor: '#c0392b',
      shirtKind: 'plaid',
      pantsColor: '#2d76b8',
      pantsKind: 'denim',
      overalls: true,
      overallsColor: '#2d76b8',
      pocket: true,
      scarf: true,
      scarfColor: '#d35400',
      gloveColor: '#f1c40f',
      handStyle: 'lego-c',
      shoesColor: '#5c3a21',
      hat: 'caping',
      hatColor: '#dcb96c',
      hatBandColor: '#8d5e31',
      build: 'broad',
    },
  },
  {
    id: 'villager',
    label: 'Bu Ani',
    role: 'Petani Wanita',
    profile: {
      name: 'Bu Ani',
      assetId: 'character.cartoon.female-villager.v1',
      scale: 0.98,
      gender: 'female',
      skinColor: '#f0c098',
      hairColor: '#523426',
      hairStyle: 'long',
      eyeColor: '#3a2417',
      browColor: '#462c20',
      blush: true,
      lashes: true,
      expression: 'happy',
      shirtColor: '#d14338',
      shirtKind: 'plaid',
      pantsColor: '#3498db',
      pantsKind: 'denim',
      overalls: true,
      overallsColor: '#2e7bb8',
      pocket: true,
      gloveColor: '#f1c40f',
      handStyle: 'lego-c',
      shoesColor: '#694026',
      hat: 'caping',
      hatColor: '#e2c278',
      hatBandColor: '#916336',
      build: 'regular',
    },
  },
  {
    id: 'rice_farmer',
    label: 'Kang Asep',
    role: 'Petani Sawah',
    defaultPose: 'working',
    profile: {
      name: 'Kang Asep',
      assetId: 'character.cartoon.rice-farmer.v1',
      scale: 1.02,
      gender: 'male',
      skinColor: '#d9a074',
      hairColor: '#2a221e',
      hairStyle: 'buzz',
      stubble: true,
      expression: 'working',
      shirtColor: '#27ae60',
      shirtKind: 'plain',
      pantsColor: '#5d4732',
      pantsKind: 'denim',
      scarf: true,
      scarfColor: '#f1c40f',
      handStyle: 'lego-c',
      shoesColor: '#4a3525',
      hat: 'caping',
      hatColor: '#d9b56c',
      hatBandColor: '#7a5228',
      build: 'regular',
    },
  },
  {
    id: 'gardener',
    label: 'Mbak Sari',
    role: 'Penjaga Kebun',
    defaultPose: 'working',
    profile: {
      name: 'Mbak Sari',
      assetId: 'character.cartoon.gardener.v1',
      scale: 0.96,
      gender: 'female',
      skinColor: '#f1c29b',
      hairColor: '#3b251c',
      hairStyle: 'twin_tails',
      blush: true,
      lashes: true,
      expression: 'happy',
      shirtColor: '#f1c40f',
      shirtKind: 'plain',
      pantsColor: '#2ecc71',
      pantsKind: 'denim',
      overalls: true,
      overallsColor: '#249455',
      pocket: true,
      gloveColor: '#e67e22',
      handStyle: 'lego-c',
      shoesColor: '#6b4228',
      hat: 'straw',
      hatColor: '#e5c675',
      hatBandColor: '#27ae60',
      build: 'slim',
    },
  },
  {
    id: 'beekeeper',
    label: 'Pak Eko',
    role: 'Peternak Lebah',
    defaultPose: 'greet',
    profile: {
      name: 'Pak Eko',
      assetId: 'character.cartoon.beekeeper.v1',
      scale: 1.04,
      gender: 'male',
      skinColor: '#e6b48c',
      hairColor: '#54463c',
      hairStyle: 'curly',
      expression: 'happy',
      shirtColor: '#f5f2ea',
      shirtKind: 'plain',
      pantsColor: '#e8e2d3',
      pantsKind: 'plain',
      pocket: true,
      gloveColor: '#f39c12',
      handStyle: 'lego-c',
      shoesColor: '#6e5034',
      hat: 'straw',
      hatColor: '#efe2ba',
      hatBandColor: '#f39c12',
      build: 'regular',
    },
  },
  {
    id: 'miller',
    label: 'Pak Budi',
    role: 'Operator Penggilingan',
    defaultPose: 'working',
    profile: {
      name: 'Pak Budi',
      assetId: 'character.cartoon.miller.v1',
      scale: 1.08,
      gender: 'male',
      skinColor: '#dfaa7e',
      hairColor: '#362d28',
      hairStyle: 'short',
      stubble: true,
      expression: 'working',
      shirtColor: '#3498db',
      shirtKind: 'plain',
      pantsColor: '#7a5a3c',
      pantsKind: 'denim',
      overalls: true,
      overallsColor: '#6b4c32',
      pocket: true,
      gloveColor: '#d9b382',
      handStyle: 'lego-c',
      shoesColor: '#3b2e26',
      hat: 'none',
      build: 'broad',
    },
  },
  {
    id: 'driver',
    label: 'Bang Riko',
    role: 'Sopir Distribusi',
    defaultPose: 'greet',
    profile: {
      name: 'Bang Riko',
      assetId: 'character.cartoon.driver.v1',
      scale: 1.03,
      gender: 'male',
      skinColor: '#d89b6e',
      hairColor: '#1f1b18',
      hairStyle: 'spiky',
      expression: 'laughing',
      shirtColor: '#e67e22',
      shirtKind: 'plaid',
      pantsColor: '#2c3e50',
      pantsKind: 'denim',
      beltColor: '#1e272e',
      pocket: true,
      handStyle: 'lego-c',
      shoesColor: '#2c2928',
      hat: 'none',
      build: 'broad',
    },
  },
  {
    id: 'vendor',
    label: 'Bu Rina',
    role: 'Pedagang Pasar',
    defaultPose: 'greet',
    profile: {
      name: 'Bu Rina',
      assetId: 'character.cartoon.vendor.v1',
      scale: 0.96,
      gender: 'female',
      skinColor: '#efc098',
      hairColor: '#3b261d',
      hairStyle: 'bun',
      blush: true,
      lashes: true,
      expression: 'happy',
      shirtColor: '#9b59b6',
      shirtKind: 'plain',
      pantsColor: '#dfd3bd',
      pantsKind: 'plain',
      scarf: true,
      scarfColor: '#f1c40f',
      handStyle: 'lego-c',
      shoesColor: '#6e4532',
      hat: 'none',
      build: 'regular',
    },
  },
  {
    id: 'buyer',
    label: 'Mas Dani',
    role: 'Pembeli Pasar',
    defaultPose: 'explain',
    profile: {
      name: 'Mas Dani',
      assetId: 'character.cartoon.buyer.v1',
      scale: 1.0,
      gender: 'male',
      skinColor: '#e5b186',
      hairColor: '#2b2019',
      hairStyle: 'pompadour',
      expression: 'explaining',
      shirtColor: '#2980b9',
      shirtKind: 'plain',
      pantsColor: '#5c6b78',
      pantsKind: 'denim',
      beltColor: '#4e342e',
      handStyle: 'lego-c',
      shoesColor: '#4e382b',
      hat: 'none',
      build: 'slim',
    },
  },
  {
    id: 'engineer',
    label: 'Bu Maya',
    role: 'Teknisi Irigasi',
    defaultPose: 'explain',
    profile: {
      name: 'Bu Maya',
      assetId: 'character.cartoon.engineer.v1',
      scale: 0.99,
      gender: 'female',
      skinColor: '#ecc09a',
      hairColor: '#2f1f18',
      hairStyle: 'bob',
      blush: true,
      lashes: true,
      expression: 'explaining',
      shirtColor: '#16a085',
      shirtKind: 'plain',
      pantsColor: '#244666',
      pantsKind: 'denim',
      overalls: true,
      overallsColor: '#1e3c59',
      pocket: true,
      gloveColor: '#f1c40f',
      handStyle: 'lego-c',
      shoesColor: '#473326',
      hat: 'straw',
      hatColor: '#f1c40f',
      hatBandColor: '#16a085',
      build: 'regular',
    },
  },
]

const ROSTER_MAP = new Map(CHARACTER_ROSTER.map((entry) => [entry.id, entry]))
const STORAGE_KEY = 'dunia3d.characters.v1'

interface StoredCharacterState {
  overrides: Record<string, CharacterRosterEntry>
  custom: CharacterRosterEntry[]
}

function loadStoredState(): StoredCharacterState {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { overrides: {}, custom: [] }
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return { overrides: {}, custom: [] }
    const parsed = JSON.parse(raw) as Partial<StoredCharacterState>
    return {
      overrides: parsed.overrides && typeof parsed.overrides === 'object' ? parsed.overrides : {},
      custom: Array.isArray(parsed.custom) ? parsed.custom : [],
    }
  } catch {
    return { overrides: {}, custom: [] }
  }
}

const storedState: StoredCharacterState = loadStoredState()

function persistState(): void {
  if (typeof window === 'undefined' || !window.localStorage) return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(storedState))
  } catch {
    // Ignore storage quota errors in restricted webviews.
  }
}

function cloneEntry(entry: CharacterRosterEntry): CharacterRosterEntry {
  return {
    ...entry,
    profile: { ...entry.profile },
  }
}

export function exportCharacterState(): StoredCharacterState {
  const overrides: Record<string, CharacterRosterEntry> = {}
  for (const [id, entry] of Object.entries(storedState.overrides)) {
    overrides[id] = cloneEntry(entry)
  }
  return {
    overrides,
    custom: storedState.custom.map((entry) => cloneEntry(entry)),
  }
}

export function importCharacterState(state?: Partial<StoredCharacterState> | null): void {
  if (!state) return
  storedState.overrides = {}
  if (state.overrides && typeof state.overrides === 'object') {
    for (const [id, entry] of Object.entries(state.overrides)) {
      if (entry && typeof entry === 'object' && 'profile' in entry) {
        storedState.overrides[id] = cloneEntry(entry as CharacterRosterEntry)
      }
    }
  }
  storedState.custom = Array.isArray(state.custom)
    ? state.custom
        .filter((entry): entry is CharacterRosterEntry => Boolean(entry && typeof entry === 'object' && 'profile' in entry && 'id' in entry))
        .map((entry) => cloneEntry(entry))
    : []
  persistState()
}

export function getAllCharacters(): CharacterRosterEntry[] {
  const builtins = CHARACTER_ROSTER.map((base) => cloneEntry(storedState.overrides[base.id] ?? base))
  const customs = storedState.custom.map((entry) => cloneEntry(entry))
  return [...builtins, ...customs]
}

export function getCharacterEntry(id: string): CharacterRosterEntry {
  const override = storedState.overrides[id]
  if (override) return cloneEntry(override)
  const custom = storedState.custom.find((item) => item.id === id)
  if (custom) return cloneEntry(custom)
  return cloneEntry(ROSTER_MAP.get(id) ?? CHARACTER_ROSTER[0]!)
}

export function isCustomCharacter(id: string): boolean {
  return !ROSTER_MAP.has(id)
}

export function hasCharacterOverride(id: string): boolean {
  return Boolean(storedState.overrides[id])
}

export function saveCharacterEntry(entry: CharacterRosterEntry): CharacterRosterEntry {
  const clean = cloneEntry(entry)
  clean.profile.name = clean.label
  if (ROSTER_MAP.has(clean.id)) {
    storedState.overrides[clean.id] = clean
  } else {
    const idx = storedState.custom.findIndex((item) => item.id === clean.id)
    if (idx >= 0) storedState.custom[idx] = clean
    else storedState.custom.push(clean)
  }
  persistState()
  return cloneEntry(clean)
}

export function deleteCustomCharacter(id: string): boolean {
  if (!isCustomCharacter(id)) return false
  const idx = storedState.custom.findIndex((item) => item.id === id)
  if (idx < 0) return false
  storedState.custom.splice(idx, 1)
  persistState()
  return true
}

export function resetCharacterOverride(id: string): CharacterRosterEntry | null {
  if (!ROSTER_MAP.has(id)) return null
  delete storedState.overrides[id]
  persistState()
  return cloneEntry(ROSTER_MAP.get(id)!)
}

export function createCharacterId(label: string): string {
  const slug = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 20) || 'karakter'
  let candidate = `custom_${slug}`
  let counter = 2
  const used = new Set(getAllCharacters().map((c) => c.id))
  while (used.has(candidate)) {
    candidate = `custom_${slug}_${counter++}`
  }
  return candidate
}

export function createRosterCharacter(id: string): THREE.Group {
  const entry = getCharacterEntry(id)
  const character = createCartoonHuman(entry.profile)
  character.userData.role = entry.role
  if (entry.defaultPose) {
    (character.userData.playAction as ((pose: string) => boolean) | undefined)?.(entry.defaultPose)
  }
  return character
}

export function buildCharacterFactories(): Record<string, () => THREE.Group> {
  return Object.fromEntries(
    getAllCharacters().map((entry) => [entry.id, () => createRosterCharacter(entry.id)]),
  )
}
