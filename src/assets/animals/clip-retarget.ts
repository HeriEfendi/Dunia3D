import type * as THREE from 'three'
import {
  loadAnimationPack,
  RetargetDriver,
  type RetargetBinding,
} from '../core/animation-retarget'

export interface AnimalLegLike {
  pivot: THREE.Group
  side: number
  knee?: THREE.Group
  ankle?: THREE.Group
}

export interface AnimalWingLike {
  pivot: THREE.Group
  side: number
}

export interface AnimalRigLike {
  legs?: AnimalLegLike[]
  wings?: AnimalWingLike[]
  head?: THREE.Group
  tail?: THREE.Group
}

export interface AnimalClipPreset {
  url: string
  restClipName?: string
  idleClip: string
  walkClip: string
  runClip?: string
  eatClip?: string
  /** Optional one-shot action clips (e.g. 'peck', 'Attack_Headbutt'). */
  actionClips?: string[]
  buildBindings(rig: AnimalRigLike): RetargetBinding[]
}

export interface AnimalClipController {
  readonly ready: boolean
  readonly activeClip: string | null
  update(dt: number, moving: boolean, eating?: boolean, running?: boolean): boolean
  playClip(name: string, options?: { loop?: boolean; fade?: number; timeScale?: number }): boolean
  resumeAutomatic(): void
  dispose(): void
}

function quadrupedBindings(rig: AnimalRigLike, opts: {
  headWeight?: number
  legWeight?: number
  kneeWeight?: number
  tailWeight?: number
} = {}): RetargetBinding[] {
  const bindings: RetargetBinding[] = []
  if (rig.head) {
    bindings.push({
      sourceBone: 'Head',
      parentSourceBone: 'Body',
      target: rig.head,
      weight: opts.headWeight ?? 0.72,
    })
  }
  if (rig.tail) {
    bindings.push({
      sourceBone: 'Tail1',
      parentSourceBone: 'Body',
      target: rig.tail,
      weight: opts.tailWeight ?? 0.85,
    })
  }
  for (const leg of rig.legs ?? []) {
    const isFront = leg.pivot.position.z > 0
    const isLeft = leg.pivot.position.x > 0
    const upper = `${isFront ? 'Front' : 'Back'}UpperLeg${isLeft ? 'L' : 'R'}`
    const lower = `${isFront ? 'Front' : 'Back'}LowerLeg${isLeft ? 'L' : 'R'}`
    bindings.push({
      sourceBone: upper,
      parentSourceBone: 'Body',
      target: leg.pivot,
      weight: opts.legWeight ?? 0.85,
    })
    if (leg.knee) {
      bindings.push({
        sourceBone: lower,
        parentSourceBone: upper,
        target: leg.knee,
        weight: opts.kneeWeight ?? 0.7,
      })
    }
  }
  return bindings
}

function avianBindings(rig: AnimalRigLike): RetargetBinding[] {
  const bindings: RetargetBinding[] = []
  for (const wing of rig.wings ?? []) {
    bindings.push({
      sourceBone: wing.side > 0 ? 'LeftWing1' : 'RightWing1',
      parentSourceBone: 'Chest',
      target: wing.pivot,
      weight: 0.9,
    })
  }
  if (rig.head) {
    bindings.push({
      sourceBone: 'Head',
      parentSourceBone: 'Hips',
      target: rig.head,
      weight: 0.75,
    })
  }
  if (rig.tail) {
    bindings.push({
      sourceBone: 'Tail1',
      parentSourceBone: 'Hips',
      target: rig.tail,
      weight: 0.85,
    })
  }
  for (const leg of rig.legs ?? []) {
    const prefix = leg.pivot.position.x > 0 ? 'Left' : 'Right'
    bindings.push({
      sourceBone: `${prefix}UpperLeg`,
      parentSourceBone: 'Hips',
      target: leg.pivot,
      weight: 0.9,
    })
    if (leg.knee) {
      bindings.push({
        sourceBone: `${prefix}LowerLeg`,
        parentSourceBone: `${prefix}UpperLeg`,
        target: leg.knee,
        weight: 0.75,
      })
    }
  }
  return bindings
}

/** Shared presets pointing at lightweight animation-only GLBs under `/animations/animals/`. */
export const ANIMAL_CLIP_PRESETS: Record<string, AnimalClipPreset> = {
  cow: {
    url: '/animations/animals/cow.glb',
    restClipName: 'Idle',
    idleClip: 'Idle',
    walkClip: 'Walk',
    runClip: 'Gallop',
    eatClip: 'Eating',
    actionClips: ['Idle_2', 'Idle_Headlow', 'Attack_Headbutt', 'Attack_Kick', 'Death'],
    buildBindings: (rig) => quadrupedBindings(rig, { headWeight: 0.65, legWeight: 0.88, kneeWeight: 0.65 }),
  },
  sheep: {
    url: '/animations/animals/cow.glb',
    restClipName: 'Idle',
    idleClip: 'Idle',
    walkClip: 'Walk',
    runClip: 'Gallop',
    eatClip: 'Eating',
    actionClips: ['Idle_2', 'Idle_Headlow', 'Idle_HitReact_Left', 'Gallop_Jump', 'Jump_toIdle', 'Attack_Headbutt', 'Attack_Kick', 'Death'],
    buildBindings: (rig) => quadrupedBindings(rig, { headWeight: 0.7, legWeight: 0.82, kneeWeight: 0.6 }),
  },
  chicken: {
    url: '/animations/animals/bird.glb',
    restClipName: 'idle-loop',
    idleClip: 'idle-loop',
    walkClip: 'walk-loop',
    eatClip: 'peck',
    actionClips: ['flap-loop', 'fly-loop', 'look-loop', 'peck'],
    buildBindings: avianBindings,
  },
  duck: {
    url: '/animations/animals/bird.glb',
    restClipName: 'idle-loop',
    idleClip: 'idle-loop',
    walkClip: 'walk-loop',
    eatClip: 'peck',
    actionClips: ['flap-loop', 'fly-loop', 'look-loop', 'peck'],
    buildBindings: avianBindings,
  },
  goose: {
    url: '/animations/animals/bird.glb',
    restClipName: 'idle-loop',
    idleClip: 'idle-loop',
    walkClip: 'walk-loop',
    eatClip: 'peck',
    actionClips: ['flap-loop', 'fly-loop', 'look-loop', 'peck'],
    buildBindings: avianBindings,
  },
  horse: {
    url: '/animations/animals/horse.glb',
    restClipName: 'Idle',
    idleClip: 'Idle',
    walkClip: 'Walk',
    runClip: 'Gallop',
    eatClip: 'Eating',
    buildBindings: quadrupedBindings,
  },
  deer: {
    url: '/animations/animals/deer.glb',
    restClipName: 'Idle',
    idleClip: 'Idle',
    walkClip: 'Walk',
    runClip: 'Gallop',
    eatClip: 'Eating',
    buildBindings: quadrupedBindings,
  },
  alpaca: {
    url: '/animations/animals/alpaca.glb',
    restClipName: 'Idle',
    idleClip: 'Idle',
    walkClip: 'Walk',
    runClip: 'Gallop',
    eatClip: 'Eating',
    buildBindings: quadrupedBindings,
  },
  wolf: {
    url: '/animations/animals/wolf.glb',
    restClipName: 'Idle',
    idleClip: 'Idle',
    walkClip: 'Walk',
    runClip: 'Gallop',
    eatClip: 'Eating',
    buildBindings: quadrupedBindings,
  },
}

/**
 * Attaches lazy-loaded CC0 animation-only GLB retargeting to any procedural animal rig.
 * Falls back cleanly to procedural sine gait until the GLB pack finishes loading.
 */
export function createAnimalClipController(
  rig: AnimalRigLike,
  presetOrSpecies: AnimalClipPreset | string,
): AnimalClipController {
  const preset = typeof presetOrSpecies === 'string' ? ANIMAL_CLIP_PRESETS[presetOrSpecies] : presetOrSpecies
  let driver: RetargetDriver | null = null
  let loading = false
  let disposed = false
  let customTimer = 0
  let customLooping = false

  function ensureLoaded(): void {
    if (!preset || driver || loading || disposed) return
    if (typeof window === 'undefined' || typeof fetch === 'undefined') return
    loading = true
    loadAnimationPack(preset.url)
      .then((pack) => {
        if (disposed) return
        driver = new RetargetDriver(pack, preset.buildBindings(rig), {
          restClipName: preset.restClipName ?? preset.idleClip,
        })
        driver.play(preset.idleClip, { loop: true, fade: 0.15 })
      })
      .catch(() => {
        // Keep procedural fallback silently when pack is unreachable.
      })
      .finally(() => {
        loading = false
      })
  }

  return {
    get ready() {
      return driver !== null
    },
    get activeClip() {
      return driver?.activeClip ?? null
    },
    update(dt: number, moving: boolean, eating = false, running = false): boolean {
      if (disposed || !preset) return false
      if (!driver) {
        ensureLoaded()
        return false
      }
      if (customTimer > 0) customTimer = Math.max(0, customTimer - dt)
      if (!customLooping && customTimer <= 0) {
        const desired = moving
          ? (running && preset.runClip ? preset.runClip : preset.walkClip)
          : (eating && preset.eatClip ? preset.eatClip : preset.idleClip)
        if (driver.activeClip !== desired) {
          driver.play(desired, { loop: true, fade: 0.25 })
        }
      }
      driver.update(dt)
      return true
    },
    playClip(name: string, options = {}): boolean {
      if (!driver) {
        ensureLoaded()
        return false
      }
      const loop = options.loop ?? /(-loop$|_loop$|^idle|^walk|^run|^gallop)/i.test(name)
      const ok = driver.play(name, { loop, fade: options.fade ?? 0.22, timeScale: options.timeScale ?? 1 })
      if (ok) {
        customLooping = loop
        customTimer = loop ? 0 : 2.0
      }
      return ok
    },
    resumeAutomatic(): void {
      customLooping = false
      customTimer = 0
    },
    dispose(): void {
      disposed = true
      driver?.dispose()
      driver = null
    },
  }
}
