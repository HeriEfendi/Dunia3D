import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createHumanoidMaterials } from './materials'
import { buildHat } from './parts/hat'
import type { HumanoidProfile } from './types'

export interface LoadCharacterGLBOptions {
  url: string
  name: string
  assetId: string
  castShadow?: boolean
  receiveShadow?: boolean
  strawHat?: boolean
  hatProfile?: Partial<HumanoidProfile>
  hatOffset?: [number, number, number]
  hatScale?: number
  hatRotationX?: number
  onProgress?: (label: string, fraction: number) => void
}

function findHeadBone(root: THREE.Object3D): THREE.Object3D | null {
  let match: THREE.Object3D | null = null
  root.traverse((obj) => {
    if (match) return
    if ((obj as THREE.Bone).isBone && /^head$/i.test(obj.name.replace(/^.*:/, ''))) {
      match = obj
    }
  })
  if (match) return match
  root.traverse((obj) => {
    if (match) return
    const cleaned = obj.name.replace(/^.*:/, '')
    if (/head/i.test(cleaned) && !/top|end|hair|eye|jaw|hat/i.test(cleaned)) {
      match = obj
    }
  })
  return match
}

function findClip(clips: THREE.AnimationClip[], ...names: string[]): THREE.AnimationClip | undefined {
  for (const name of names) {
    const exact = clips.find((c) => c.name.toLowerCase() === name.toLowerCase())
    if (exact) return exact
    const partial = clips.find((c) => c.name.toLowerCase().includes(name.toLowerCase()))
    if (partial) return partial
  }
  return undefined
}

/** Loads a pre-baked rigged GLB character with idle/walk/run cross-fading and optional reusable straw hat. */
export async function loadAraCharacterGLB(options: LoadCharacterGLBOptions): Promise<THREE.Group> {
  const loader = new GLTFLoader()
  options.onProgress?.(`Memuat GLB ${options.name}`, 0.2)
  const gltf = await loader.loadAsync(options.url)
  const root = gltf.scene
  root.name = options.name
  root.userData.assetId = options.assetId

  const castShadow = options.castShadow ?? true
  const receiveShadow = options.receiveShadow ?? true
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = castShadow
      obj.receiveShadow = receiveShadow
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
      for (const mat of mats) {
        if (mat instanceof THREE.MeshStandardMaterial) {
          if (mat.alphaTest > 0 || /hair|eyebrow|eyelash/i.test(obj.name + mat.name)) {
            mat.alphaTest = Math.max(mat.alphaTest, 0.35)
            mat.side = THREE.DoubleSide
          }
        }
      }
    }
  })

  if (options.strawHat) {
    const headBone = findHeadBone(root)
    if (headBone) {
      const mount = new THREE.Group()
      mount.name = 'StrawHatMount'
      const [ox, oy, oz] = options.hatOffset ?? [0, 0.08, 0.01]
      const scale = options.hatScale ?? 1.05
      mount.position.set(ox, oy, oz)
      mount.rotation.x = options.hatRotationX ?? 0
      mount.scale.setScalar(scale)
      const mats = createHumanoidMaterials(options.hatProfile)
      buildHat(mount, mats, { hat: 'straw', ...options.hatProfile })
      mount.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.castShadow = castShadow
          obj.receiveShadow = false
        }
      })
      headBone.add(mount)
    }
  }

  const mixer = new THREE.AnimationMixer(root)
  const idleClip = findClip(gltf.animations, 'idle')
  const walkClip = findClip(gltf.animations, 'walk')
  const runClip = findClip(gltf.animations, 'run')

  const idleAction = idleClip ? mixer.clipAction(idleClip) : null
  const walkAction = walkClip ? mixer.clipAction(walkClip) : null
  const runAction = runClip ? mixer.clipAction(runClip) : null

  let currentAction: THREE.AnimationAction | null = idleAction
  if (idleAction) {
    idleAction.play()
  }

  const switchTo = (next: THREE.AnimationAction | null, fade = 0.2) => {
    if (!next || next === currentAction) return
    next.reset().setEffectiveWeight(1).fadeIn(fade).play()
    currentAction?.fadeOut(fade)
    currentAction = next
  }

  root.userData.animation = {
    animator: { hasClipDriver: true },
    update: (delta: number, moving = false, running = false) => {
      if (moving) switchTo(running && runAction ? runAction : (walkAction ?? idleAction))
      else switchTo(idleAction)
      mixer.update(delta)
    },
    playAction: (clipName: string, loop = false): boolean => {
      const clip = findClip(gltf.animations, clipName)
      if (!clip) return false
      const action = mixer.clipAction(clip)
      action.reset()
      action.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1)
      action.clampWhenFinished = !loop
      action.fadeIn(0.2).play()
      currentAction?.fadeOut(0.2)
      currentAction = action
      return true
    },
  }
  root.userData.playAction = (clipName: string, loop = false) =>
    (root.userData.animation as { playAction: (name: string, loop?: boolean) => boolean }).playAction(clipName, loop)
  root.userData.dispose = () => {
    mixer.stopAllAction()
    mixer.uncacheRoot(root)
  }

  options.onProgress?.(`Selesai memuat ${options.name}`, 1)
  return root
}
