import * as THREE from 'three'

export type CameraPreset =
  | 'first_person'
  | 'follow'
  | 'near'
  | 'medium'
  | 'far'
  | 'top'
  | 'selfie'

/** Presets locked behind/on the character facing direction (no manual orbit). */
export function isLockedCameraPreset(preset: CameraPreset): boolean {
  return preset === 'first_person' || preset === 'follow' || preset === 'selfie'
}

export function getCameraDistanceLimits(preset: CameraPreset): { min: number; max: number } {
  if (preset === 'first_person') return { min: 0.5, max: 4 }
  if (preset === 'follow' || preset === 'selfie') return { min: 2.0, max: 20 }
  return { min: 3.5, max: 85 }
}

export interface CameraPresetContext {
  preset: CameraPreset
  playerPos: THREE.Vector3
  playerYaw: number
  currentCamPos: THREE.Vector3
  currentTarget: THREE.Vector3
  isIndoor: boolean
  isMounted: boolean
  mountSeatHeight: number
}

/** Computes desired camera position and look-at target for a given preset. */
export function computeCameraPresetPose(
  ctx: CameraPresetContext,
  outPos: THREE.Vector3,
  outTarget: THREE.Vector3,
): void {
  const px = ctx.playerPos.x
  const pz = ctx.playerPos.z
  const fx = Math.sin(ctx.playerYaw)
  const fz = Math.cos(ctx.playerYaw)
  const indoorScale = ctx.isIndoor ? 0.65 : 1
  const mountBoostY = ctx.isMounted ? ctx.mountSeatHeight * 0.72 : 0

  switch (ctx.preset) {
    case 'first_person':
      outPos.set(px + fx * 0.16, 1.62 + mountBoostY, pz + fz * 0.16)
      outTarget.set(px + fx * 3.2, 1.5 + mountBoostY, pz + fz * 3.2)
      return
    case 'follow': {
      const dist = (ctx.isMounted ? 6.6 : 5.2) * indoorScale
      const height = (ctx.isMounted ? 3.9 : 2.8) * indoorScale + 0.3
      outPos.set(px - fx * dist, height, pz - fz * dist)
      outTarget.set(px + fx * 1.4, 1.35 + mountBoostY * 0.5, pz + fz * 1.4)
      return
    }
    case 'selfie': {
      const dist = 3.2
      outPos.set(px + fx * dist, 1.68, pz + fz * dist)
      outTarget.set(px, 1.32, pz)
      return
    }
    case 'near': {
      const off = ctx.currentCamPos.clone().sub(ctx.currentTarget)
      off.y = 0
      if (off.lengthSq() < 0.01) off.set(1, 0, 1)
      off.normalize().multiplyScalar(5.8 * indoorScale)
      outTarget.set(px, 1.35, pz)
      outPos.set(px + off.x, 3.8 * indoorScale + 0.4, pz + off.z)
      return
    }
    case 'medium': {
      const off = ctx.currentCamPos.clone().sub(ctx.currentTarget)
      off.y = 0
      if (off.lengthSq() < 0.01) off.set(10, 0, 13)
      off.normalize().multiplyScalar(14.5 * indoorScale)
      outTarget.set(px, 1.45, pz)
      outPos.set(px + off.x, 10.0 * indoorScale + 0.8, pz + off.z)
      return
    }
    case 'far': {
      const off = ctx.currentCamPos.clone().sub(ctx.currentTarget)
      off.y = 0
      if (off.lengthSq() < 0.01) off.set(18, 0, 22)
      off.normalize().multiplyScalar(32.0 * indoorScale)
      outTarget.set(px, 1.2, pz)
      outPos.set(px + off.x, 22.0 * indoorScale + 2.0, pz + off.z)
      return
    }
    case 'top': {
      const off = ctx.currentCamPos.clone().sub(ctx.currentTarget)
      off.y = 0
      if (off.lengthSq() < 0.01) off.set(0.1, 0, 1)
      off.normalize().multiplyScalar(16.0 * indoorScale)
      outTarget.set(px, 0.8, pz)
      outPos.set(px + off.x, 38.0 * indoorScale + 3.0, pz + off.z)
      return
    }
  }
}
