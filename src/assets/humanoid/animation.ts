import * as THREE from 'three'
import { createHumanoidClipController, type HumanoidClipController } from './clip-retarget'
import type { HumanoidAnimationRig, HumanoidAnimatorOptions } from './types'

const defaults: Required<HumanoidAnimatorOptions> = {
  breathingRate: 0.25,
  headSwayAmount: 0.02,
  blinkIntervalMin: 2.5,
  blinkIntervalMax: 5.5,
  blinkDuration: 0.14,
}

/**
 * Reusable animator for any humanoid character.
 * Uses lazy-loaded CC0 GLB clips (`ual1-animations.glb` / `ual2-animations.glb`) via delta-quaternion retargeting,
 * layered with procedural blink, eye gaze, and subtle breathing. Falls back cleanly while clips load.
 */
export class HumanoidAnimator {
  private elapsed = 0
  private blinkTimer: number
  private blinkPhase = -1
  private readonly settings: Required<HumanoidAnimatorOptions>
  private readonly gaze = new THREE.Vector3()
  private gazeOverride = false
  private gazeDrift = 0
  private readonly clips: HumanoidClipController

  constructor(private readonly rig: HumanoidAnimationRig, options: HumanoidAnimatorOptions = {}) {
    this.settings = { ...defaults, ...options }
    this.blinkTimer = this.nextBlink()
    this.clips = createHumanoidClipController(rig)
  }

  get hasClipDriver(): boolean {
    return this.clips.ready
  }

  get activeClip(): string | null {
    return this.clips.activeClip
  }

  playAction(clipName: string, options?: { loop?: boolean; fade?: number; timeScale?: number }): Promise<boolean> {
    return this.clips.playAction(clipName, options)
  }

  stopAction(): void {
    this.clips.stopAction()
  }

  dispose(): void {
    this.clips.dispose()
  }

  private nextBlink(): number {
    return this.settings.blinkIntervalMin + Math.random() * (this.settings.blinkIntervalMax - this.settings.blinkIntervalMin)
  }

  blink(): void {
    if (this.blinkPhase < 0) {
      this.blinkPhase = 0
      this.blinkTimer = this.nextBlink()
    }
  }

  setGazeTarget(target: THREE.Vector3): void {
    this.gaze.copy(target)
    this.gazeOverride = true
  }

  clearGazeTarget(): void {
    this.gazeOverride = false
  }

  update(dt: number, isMoving = false, isRunning = false): void {
    this.elapsed += dt
    const idle = isMoving ? 0 : 1
    const clipActive = this.clips.update(dt, isMoving, isRunning)

    this.blinkTimer -= dt
    if (this.blinkTimer <= 0 && this.blinkPhase < 0) this.blink()
    let blink = 0
    if (this.blinkPhase >= 0) {
      this.blinkPhase += dt / this.settings.blinkDuration
      if (this.blinkPhase >= 1) this.blinkPhase = -1
      else blink = this.blinkPhase < 0.5 ? this.blinkPhase * 2 : (1 - this.blinkPhase) * 2
    }
    for (const lid of this.rig.eyelids?.upper ?? []) lid.pivot.rotation.x = blink * Math.PI * 0.45
    for (const lid of this.rig.eyelids?.lower ?? []) lid.pivot.rotation.x = -blink * Math.PI * 0.30

    const breath = Math.sin(this.elapsed * this.settings.breathingRate * Math.PI * 2)
    if (this.rig.torso) {
      this.rig.torso.scale.y = 1 + breath * 0.006 * idle
      if (!clipActive) this.rig.torso.rotation.z = Math.sin(this.elapsed * 0.19) * 0.008 * idle
    }

    if (!clipActive) {
      const sway = this.settings.headSwayAmount * idle
      this.rig.head.rotation.y = Math.sin(this.elapsed * 0.7) * sway
      this.rig.head.rotation.x = Math.sin(this.elapsed * 0.5) * sway * 0.7
      this.rig.head.rotation.z = Math.sin(this.elapsed * 0.35) * sway * 0.3
      for (const arm of this.rig.arms) arm.pivot.rotation.z = arm.side * breath * 0.012 * idle
      for (const leg of this.rig.legs) leg.pivot.rotation.z = leg.side * Math.sin(this.elapsed * 0.55) * 0.004 * idle
    }

    if (!this.gazeOverride) this.gaze.copy(this.rig.root.localToWorld(new THREE.Vector3(0, 1.6, 10)))
    this.gazeDrift += dt
    if (this.gazeDrift > 4) this.gazeDrift = 0
    const gazeOffset = this.gazeDrift > 3.7 ? Math.sin(((this.gazeDrift - 3.7) / 0.3) * Math.PI) * 0.025 : 0
    for (const eye of this.rig.eyes ?? []) {
      const local = eye.group.parent!.worldToLocal(this.gaze.clone()).sub(eye.group.position).normalize()
      eye.group.rotation.y = THREE.MathUtils.clamp(Math.atan2(local.x, local.z) + gazeOffset, -0.18, 0.18)
      eye.group.rotation.x = THREE.MathUtils.clamp(-Math.asin(THREE.MathUtils.clamp(local.y, -1, 1)), -0.12, 0.12)
    }
  }
}

export function createHumanoidAnimator(rig: HumanoidAnimationRig, options?: HumanoidAnimatorOptions): HumanoidAnimator {
  return new HumanoidAnimator(rig, options)
}
