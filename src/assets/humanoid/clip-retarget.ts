import {
  loadAnimationPack,
  RetargetDriver,
  type AnimationPack,
  type RetargetBinding,
} from '../core/animation-retarget'
import type { HumanoidAnimationRig } from './types'

export const HUMANOID_UAL1_URL = '/animations/humanoid/ual1-animations.glb'
export const HUMANOID_UAL2_URL = '/animations/humanoid/ual2-animations.glb'

export interface HumanoidClipController {
  readonly ready: boolean
  readonly activeClip: string | null
  update(dt: number, moving: boolean, running?: boolean): boolean
  playAction(clipName: string, options?: { loop?: boolean; fade?: number; timeScale?: number }): Promise<boolean>
  stopAction(): void
  dispose(): void
}

/**
 * Attaches lazy-loaded UAL1/UAL2 animation-only GLB retargeting to any procedural `HumanoidAnimationRig`.
 * Maps limbs by spatial side (+X = anatomical left `_l`, -X = anatomical right `_r`).
 * Uses `Idle_Loop` frame 0 as neutral rest pose for arms so T-pose clips hang naturally at the sides.
 */
export function createHumanoidClipController(rig: HumanoidAnimationRig): HumanoidClipController {
  let driver: RetargetDriver | null = null
  let extraLoaded = false
  let loading = false
  let disposed = false
  let actionLockTimer = 0
  let actionLooping = false
  let pendingAction: { name: string; options?: { loop?: boolean; fade?: number; timeScale?: number } } | null = null

  function buildBindings(): RetargetBinding[] {
    const bindings: RetargetBinding[] = []
    if (rig.torso) {
      bindings.push({
        sourceBone: 'spine_02',
        target: rig.torso,
        weight: 0.55,
        axisScale: [0.45, 0.5, 0.35],
      })
    }
    bindings.push({
      sourceBone: 'Head',
      parentSourceBone: rig.torso ? 'spine_02' : undefined,
      target: rig.head,
      weight: 0.65,
      axisScale: [0.65, 0.75, 0.55],
    })
    for (const arm of rig.arms) {
      // Anatomical left is +X when character faces +Z.
      const suffix = arm.side > 0 ? 'l' : 'r'
      bindings.push({
        sourceBone: `upperarm_${suffix}`,
        parentSourceBone: rig.torso ? 'spine_02' : undefined,
        target: arm.pivot,
        restClipName: 'Idle_Loop',
        weight: 0.92,
      })
      if (arm.elbow) {
        bindings.push({
          sourceBone: `lowerarm_${suffix}`,
          parentSourceBone: `upperarm_${suffix}`,
          target: arm.elbow,
          restClipName: 'Idle_Loop',
          weight: 0.92,
        })
      }
      if (arm.wrist) {
        bindings.push({
          sourceBone: `hand_${suffix}`,
          parentSourceBone: `lowerarm_${suffix}`,
          target: arm.wrist,
          restClipName: 'Idle_Loop',
          weight: 0.75,
        })
      }
    }
    for (const leg of rig.legs) {
      const suffix = leg.side > 0 ? 'l' : 'r'
      bindings.push({
        sourceBone: `thigh_${suffix}`,
        target: leg.pivot,
        weight: 0.95,
      })
      if (leg.knee) {
        bindings.push({
          sourceBone: `calf_${suffix}`,
          parentSourceBone: `thigh_${suffix}`,
          target: leg.knee,
          weight: 0.95,
          axisScale: [1, 0.35, 0.2],
        })
      }
      if (leg.ankle) {
        bindings.push({
          sourceBone: `foot_${suffix}`,
          parentSourceBone: `calf_${suffix}`,
          target: leg.ankle,
          weight: 0.75,
        })
      }
    }
    return bindings
  }

  function ensurePrimaryLoaded(): void {
    if (driver || loading || disposed) return
    if (typeof window === 'undefined' || typeof fetch === 'undefined') return
    loading = true
    loadAnimationPack(HUMANOID_UAL1_URL)
      .then((pack: AnimationPack) => {
        if (disposed) return
        driver = new RetargetDriver(pack, buildBindings(), {
          restClipName: 'A_TPose',
          extraRestClips: ['Idle_Loop'],
        })
        driver.play('Idle_Loop', { loop: true, fade: 0.15 })
        if (pendingAction) {
          const req = pendingAction
          pendingAction = null
          void controller.playAction(req.name, req.options)
        }
      })
      .catch(() => {
        // Stay on procedural fallback when GLB pack is unavailable.
      })
      .finally(() => {
        loading = false
      })
  }

  const controller: HumanoidClipController = {
    get ready() {
      return driver !== null
    },
    get activeClip() {
      return driver?.activeClip ?? null
    },
    update(dt: number, moving: boolean, running = false): boolean {
      if (disposed) return false
      if (!driver) {
        ensurePrimaryLoaded()
        return false
      }
      if (actionLockTimer > 0) {
        actionLockTimer = Math.max(0, actionLockTimer - dt)
      }
      const inCustomAction = actionLooping || actionLockTimer > 0
      if (!inCustomAction) {
        const desired = moving ? (running ? 'Sprint_Loop' : 'Walk_Loop') : 'Idle_Loop'
        if (driver.activeClip !== desired) {
          driver.play(desired, { loop: true, fade: 0.2, timeScale: running ? 1.15 : 1 })
        }
      }
      driver.update(dt)
      return true
    },
    async playAction(clipName: string, options = {}): Promise<boolean> {
      if (disposed) return false
      if (!driver) {
        pendingAction = { name: clipName, options }
        ensurePrimaryLoaded()
        return false
      }
      if (!driver.hasClip(clipName) && !extraLoaded) {
        try {
          const ual2 = await loadAnimationPack(HUMANOID_UAL2_URL)
          if (disposed || !driver) return false
          driver.registerExtraPack(ual2)
          extraLoaded = true
        } catch {
          return false
        }
      }
      const loop = options.loop ?? /_Loop$/i.test(clipName)
      const ok = driver.play(clipName, { loop, fade: options.fade ?? 0.22, timeScale: options.timeScale ?? 1 })
      if (ok) {
        actionLooping = loop
        actionLockTimer = loop ? 0 : 2.5
      }
      return ok
    },
    stopAction(): void {
      actionLooping = false
      actionLockTimer = 0
    },
    dispose(): void {
      disposed = true
      driver?.dispose()
      driver = null
    },
  }

  return controller
}
