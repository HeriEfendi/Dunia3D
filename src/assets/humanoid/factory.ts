import * as THREE from 'three'
import { createHumanoidMaterials } from './materials'
import { createHumanoidAnimator } from './animation'
import { buildLegs } from './parts/legs'
import { buildTorso } from './parts/torso'
import { buildArms } from './parts/arms'
import { buildHead } from './parts/head'
import { buildEyes } from './parts/eyes'
import { buildHair } from './parts/hair'
import { buildHat } from './parts/hat'
import type { HumanoidAnimationRig, HumanoidProfile } from './types'

/**
 * Reusable humanoid factory: compose any human character from a declarative profile
 * without rewriting anatomy, UVs, rig pivots, or idle animation. Forward is +Z.
 */
export function createHumanoid(profile: HumanoidProfile): THREE.Group {
  const root = new THREE.Group()
  root.name = profile.name
  const materials = createHumanoidMaterials(profile)
  const legs = buildLegs(root, materials)
  const waistY = 0.98
  const torso = buildTorso(root, materials, profile)
  const arms = buildArms(torso, materials)
  const head = buildHead(torso, materials, profile)
  const { eyes, eyelids } = buildEyes(head, materials.skinLight, materials.hair, profile.irisColor)
  buildHair(head, materials, profile)
  buildHat(head, materials, profile)

  // Re-center torso at the waist after ALL torso/neck/head/arm parts are added,
  // so spine rotation never pulls the chest off the pelvis or detaches the neck/arms.
  torso.position.y = waistY
  for (const child of torso.children) child.position.y -= waistY

  if (profile.scale && profile.scale !== 1) root.scale.setScalar(profile.scale)

  const rig: HumanoidAnimationRig = { root, legs, arms, head, torso, eyes, eyelids, materials }
  const animator = createHumanoidAnimator(rig)
  root.userData.animation = {
    ...rig,
    rig,
    animator,
    update: (dt: number, moving = false, running = false) => animator.update(dt, moving, running),
    playAction: (clipName: string, options?: { loop?: boolean; fade?: number; timeScale?: number }) => animator.playAction(clipName, options),
    stopAction: () => animator.stopAction(),
  }
  root.userData.dispose = () => animator.dispose()
  root.userData.assetId = profile.assetId
  root.userData.forward = '+Z'
  root.userData.approximateHeight = profile.approximateHeight ?? 1.88
  root.userData.footOffset = 0
  return root
}
