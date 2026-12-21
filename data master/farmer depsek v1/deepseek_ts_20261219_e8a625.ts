import * as THREE from 'three'
import type { FarmerRig } from './types'

export interface FarmerAnimatorOptions {
  blinkIntervalMin?: number
  blinkIntervalMax?: number
  blinkDuration?: number
  breathingRate?: number    // Hz
  weightShiftRate?: number  // Hz
  headSwayAmount?: number   // radians
}

const DEFAULTS: Required<FarmerAnimatorOptions> = {
  blinkIntervalMin: 2.5,
  blinkIntervalMax: 5.5,
  blinkDuration: 0.14,
  breathingRate: 0.25,
  weightShiftRate: 0.08,
  headSwayAmount: 0.02,
}

/** Deterministic animated values driven from a single update(dt). */
export class FarmerAnimator {
  private rig: FarmerRig
  private opts: Required<FarmerAnimatorOptions>
  private elapsed = 0
  private blinkTimer: number
  private blinkPhase = -1 // -1 = idle, 0..1 = in-flight
  private gaze = new THREE.Vector3(0, 1.6, 10)
  private _v0 = new THREE.Vector3()
  private _v1 = new THREE.Vector3()

  constructor(rig: FarmerRig, options: FarmerAnimatorOptions = {}) {
    this.rig = rig
    this.opts = { ...DEFAULTS, ...options }
    this.blinkTimer = this.randomBlink()
  }

  private randomBlink(): number {
    return this.opts.blinkIntervalMin + Math.random() * (this.opts.blinkIntervalMax - this.opts.blinkIntervalMin)
  }

  /** Force a blink now (e.g. on dialogue). */
  blink(): void {
    if (this.blinkPhase < 0) {
      this.blinkPhase = 0
      this.blinkTimer = this.randomBlink()
    }
  }

  /** Point the eyes at a world-space target. */
  setGazeTarget(target: THREE.Vector3): void {
    this.gaze.copy(target)
  }

  update(dt: number): void {
    this.elapsed += dt

    // ---- Blink ----
    if (this.blinkPhase < 0) {
      this.blinkTimer -= dt
      if (this.blinkTimer <= 0) {
        this.blinkPhase = 0
        this.blinkTimer = this.randomBlink()
      }
    }

    let blink = 0
    if (this.blinkPhase >= 0) {
      this.blinkPhase += dt / this.opts.blinkDuration
      if (this.blinkPhase >= 1) {
        this.blinkPhase = -1
      } else {
        blink = this.blinkPhase < 0.5
          ? this.blinkPhase * 2
          : (1 - this.blinkPhase) * 2
      }
    }

    // Upper eyelid: rotation.x from 0 (open) to +PI * 0.55 (closed).
    // Lower eyelid: rotation.x from 0 (open) to -PI * 0.40 (closed).
    const upperAngle = blink * Math.PI * 0.55
    const lowerAngle = -blink * Math.PI * 0.40
    for (const lid of this.rig.eyelids.upper) lid.pivot.rotation.x = upperAngle
    for (const lid of this.rig.eyelids.lower) lid.pivot.rotation.x = lowerAngle

    // ---- Breathing (chest Y translation) ----
    const breath = Math.sin(this.elapsed * this.opts.breathingRate * Math.PI * 2) * 0.5 + 0.5
    this.rig.chest.position.y = 0.05 + breath * 0.008

    // Subtle shoulder sway.
    for (let i = 0; i < this.rig.arms.length; i++) {
      const arm = this.rig.arms[i]
      const side = arm.side
      arm.pivot.rotation.z = side * (breath * 0.018)
    }

    // ---- Weight shift ----
    const shift = Math.sin(this.elapsed * this.opts.weightShiftRate * Math.PI * 2) * 0.5
    this.rig.root.position.x = shift * 0.008

    // ---- Head micro-motion ----
    const sway = this.opts.headSwayAmount
    this.rig.head.rotation.y = Math.sin(this.elapsed * 0.7) * sway
    this.rig.head.rotation.x = Math.sin(this.elapsed * 0.5) * sway * 0.7
    this.rig.head.rotation.z = Math.sin(this.elapsed * 0.35) * sway * 0.3

    // ---- Eye gaze ----
    for (const eye of this.rig.eyes) {
      eye.group.getWorldPosition(this._v0)
      eye.group.worldToLocal(this.gaze.clone().applyMatrix4(eye.group.matrixWorld.invert()))
      // Above is wrong; we want target in eye-local space properly:
      this._v1.copy(this.gaze)
      eye.group.parent!.worldToLocal(this._v1)
      this._v1.sub(eye.group.position)
      const len = this._v1.length() || 1
      const dx = this._v1.x / len
      const dy = this._v1.y / len
      const dz = this._v1.z / len
      const yaw = Math.atan2(dx, dz)
      const pitch = -Math.asin(Math.max(-1, Math.min(1, dy)))
      eye.group.rotation.y = THREE.MathUtils.clamp(yaw, -0.6, 0.6)
      eye.group.rotation.x = THREE.MathUtils.clamp(pitch, -0.35, 0.35)
    }
  }
}

export function createFarmerAnimator(
  rig: FarmerRig,
  options?: FarmerAnimatorOptions,
): FarmerAnimator {
  return new FarmerAnimator(rig, options)
}