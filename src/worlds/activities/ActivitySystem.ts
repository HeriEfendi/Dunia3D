export type ActivityId =
  | 'pet_animal'
  | 'greet_npc'
  | 'visit_interior'
  | 'drive_vehicle'
  | 'take_photo'

export interface ActivityDef {
  id: ActivityId
  label: string
  target: number
  hint: string
}

export interface ActivityItemState extends ActivityDef {
  progress: number
  done: boolean
}

export const ACTIVITY_DEFS: ActivityDef[] = [
  { id: 'pet_animal', label: 'Elus 3 Hewan', target: 3, hint: 'Dekati hewan lalu tekan F / Elus' },
  { id: 'greet_npc', label: 'Sapa 2 Warga', target: 2, hint: 'Dekati warga lalu tekan F / Sapa' },
  { id: 'visit_interior', label: 'Masuk 2 Bangunan', target: 2, hint: 'Dekati pintu lalu tekan E / Masuk' },
  { id: 'drive_vehicle', label: 'Kendarai Kendaraan', target: 1, hint: 'Dekati traktor/mobil lalu tekan G' },
  { id: 'take_photo', label: 'Ambil Foto / Video', target: 1, hint: 'Buka Mode Foto lalu simpan PNG/WebM' },
]

const STORAGE_KEY = 'dunia3d.activities.v1'

export function loadActivityProgress(): Record<ActivityId, number> {
  const base: Record<ActivityId, number> = {
    pet_animal: 0,
    greet_npc: 0,
    visit_interior: 0,
    drive_vehicle: 0,
    take_photo: 0,
  }
  if (typeof window === 'undefined' || !window.localStorage) return base
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return base
    const parsed = JSON.parse(raw) as Partial<Record<ActivityId, number>>
    for (const def of ACTIVITY_DEFS) {
      const val = Number(parsed[def.id] ?? 0)
      if (Number.isFinite(val) && val >= 0) base[def.id] = Math.min(def.target, val)
    }
  } catch { /* ignore */ }
  return base
}

export function saveActivityProgress(progress: Record<ActivityId, number>): void {
  if (typeof window === 'undefined' || !window.localStorage) return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress))
  } catch { /* ignore */ }
}

export function buildActivityItems(progress: Record<ActivityId, number>): ActivityItemState[] {
  return ACTIVITY_DEFS.map((def) => {
    const val = Math.min(def.target, progress[def.id] ?? 0)
    return { ...def, progress: val, done: val >= def.target }
  })
}
