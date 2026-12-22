import * as THREE from 'three'

export interface AnimationPack {
  url: string
  scene: THREE.Group
  clips: Map<string, THREE.AnimationClip>
  restWorldQ: Map<string, THREE.Quaternion>
}

export interface RetargetBinding {
  /** Source bone name in the GLB skeleton (sanitized without dots). */
  sourceBone: string
  /** Optional parent source bone; when set, only the relative delta from parent is applied. */
  parentSourceBone?: string
  /** Target pivot object on the procedural rig. */
  target: THREE.Object3D
  /** Optional blend weight in [0, 1] relative to the target's rest local quaternion. */
  weight?: number
  /** Optional Euler scale per axis (in YXZ order) to damp or mask specific axes. */
  axisScale?: readonly [number, number, number]
  /** Optional override clip name used to capture this bone's neutral rest pose (e.g. Idle_Loop for T-pose arms). */
  restClipName?: string
  /** Optional rest offset quaternion multiplied into the delta after computing world delta. */
  postOffsetQ?: THREE.Quaternion
}

export interface RetargetDriverOptions {
  /** Default clip name used to capture neutral world rotations (defaults to node rest pose). */
  restClipName?: string
  /** Optional per-bone extra rest clip cache (e.g. 'Idle_Loop' for upperarm when base rest is 'A_TPose'). */
  extraRestClips?: string[]
}

const packCache = new Map<string, Promise<AnimationPack>>()

/** Matches Three.js PropertyBinding.sanitizeNodeName for dotted Blender bone names (e.g. FrontUpperLeg.L). */
export function sanitizeBoneName(name: string): string {
  return name.replace(/\./g, '')
}

/** Lazily loads and caches an animation-only GLB pack via dynamic GLTFLoader import. */
export function loadAnimationPack(url: string): Promise<AnimationPack> {
  const existing = packCache.get(url)
  if (existing) return existing
  const promise = (async () => {
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js')
    const gltf = await new GLTFLoader().loadAsync(url)
    const clips = new Map<string, THREE.AnimationClip>()
    for (const clip of gltf.animations) clips.set(clip.name, clip)
    const scene = gltf.scene
    scene.updateMatrixWorld(true)
    const restWorldQ = captureWorldQuaternions(scene)
    return { url, scene, clips, restWorldQ }
  })().catch((err) => {
    packCache.delete(url)
    throw err
  })
  packCache.set(url, promise)
  return promise
}

function captureWorldQuaternions(root: THREE.Object3D): Map<string, THREE.Quaternion> {
  const map = new Map<string, THREE.Quaternion>()
  root.traverse((obj) => {
    if (!obj.name) return
    const q = new THREE.Quaternion()
    obj.getWorldQuaternion(q)
    map.set(sanitizeBoneName(obj.name), q)
  })
  return map
}

function captureClipFrame0(pack: AnimationPack, clipName: string): Map<string, THREE.Quaternion> {
  const clip = pack.clips.get(clipName)
  if (!clip) return pack.restWorldQ
  const clone = pack.scene.clone(true)
  const mixer = new THREE.AnimationMixer(clone)
  const action = mixer.clipAction(clip)
  action.play()
  mixer.setTime(0)
  clone.updateMatrixWorld(true)
  const map = captureWorldQuaternions(clone)
  mixer.stopAllAction()
  return map
}

/**
 * Reusable delta-quaternion retarget driver.
 * Applies world-frame rotation deltas from any GLB skeleton onto procedural pivot rigs
 * without assuming matching Blender/Unreal bone roll conventions.
 */
export class RetargetDriver {
  private readonly srcRoot: THREE.Group
  private readonly mixer: THREE.AnimationMixer
  private readonly actions = new Map<string, THREE.AnimationAction>()
  private readonly srcBones = new Map<string, THREE.Object3D>()
  private readonly restMaps = new Map<string, Map<string, THREE.Quaternion>>()
  private readonly baseRest: Map<string, THREE.Quaternion>
  private readonly targetRestLocal: THREE.Quaternion[]
  private currentAction: THREE.AnimationAction | null = null
  private currentClipName: string | null = null

  private readonly qNow = new THREE.Quaternion()
  private readonly qParentNow = new THREE.Quaternion()
  private readonly qDelta = new THREE.Quaternion()
  private readonly qParentDelta = new THREE.Quaternion()
  private readonly qInv = new THREE.Quaternion()
  private readonly qOut = new THREE.Quaternion()
  private readonly euler = new THREE.Euler(0, 0, 0, 'YXZ')
  private readonly qIdentity = new THREE.Quaternion()

  constructor(
    private readonly pack: AnimationPack,
    private readonly bindings: RetargetBinding[],
    options: RetargetDriverOptions = {},
  ) {
    this.srcRoot = pack.scene.clone(true)
    this.srcRoot.updateMatrixWorld(true)
    this.mixer = new THREE.AnimationMixer(this.srcRoot)

    this.srcRoot.traverse((obj) => {
      if (obj.name) this.srcBones.set(sanitizeBoneName(obj.name), obj)
    })

    this.baseRest = options.restClipName ? captureClipFrame0(pack, options.restClipName) : pack.restWorldQ
    if (options.restClipName) this.restMaps.set(options.restClipName, this.baseRest)
    for (const extra of options.extraRestClips ?? []) {
      if (!this.restMaps.has(extra)) this.restMaps.set(extra, captureClipFrame0(pack, extra))
    }
    this.targetRestLocal = bindings.map((b) => b.target.quaternion.clone())
  }

  get activeClip(): string | null {
    return this.currentClipName
  }

  hasClip(name: string): boolean {
    return this.pack.clips.has(name)
  }

  /** Registers clips from another compatible GLB pack (e.g. UAL2 sharing the UAL1 skeleton). */
  registerExtraPack(pack: AnimationPack): void {
    for (const [name, clip] of pack.clips) {
      if (!this.pack.clips.has(name)) this.pack.clips.set(name, clip)
    }
  }

  play(
    clipName: string,
    options: { loop?: boolean; fade?: number; timeScale?: number; clampWhenFinished?: boolean } = {},
  ): boolean {
    const clip = this.pack.clips.get(clipName)
    if (!clip) return false
    const loop = options.loop ?? true
    const fade = options.fade ?? 0.22
    let action = this.actions.get(clipName)
    if (!action) {
      action = this.mixer.clipAction(clip)
      this.actions.set(clipName, action)
    }
    action.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1)
    action.clampWhenFinished = options.clampWhenFinished ?? !loop
    action.timeScale = options.timeScale ?? 1
    if (this.currentAction === action) return true

    action.reset().play()
    if (this.currentAction) {
      this.currentAction.crossFadeTo(action, fade, false)
    } else if (fade > 0) {
      action.fadeIn(fade)
    }
    this.currentAction = action
    this.currentClipName = clipName
    return true
  }

  update(dt: number): void {
    if (!this.currentAction) return
    this.mixer.update(dt)
    this.srcRoot.updateMatrixWorld(true)

    for (let i = 0; i < this.bindings.length; i++) {
      const b = this.bindings[i]!
      const src = this.srcBones.get(sanitizeBoneName(b.sourceBone))
      const restMap = (b.restClipName && this.restMaps.get(b.restClipName)) || this.baseRest
      const srcRest = restMap.get(sanitizeBoneName(b.sourceBone))
      if (!src || !srcRest) continue

      src.getWorldQuaternion(this.qNow)
      this.qInv.copy(srcRest).invert()
      this.qDelta.copy(this.qNow).multiply(this.qInv)

      if (b.parentSourceBone) {
        const pName = sanitizeBoneName(b.parentSourceBone)
        const pSrc = this.srcBones.get(pName)
        const pRest = restMap.get(pName)
        if (pSrc && pRest) {
          pSrc.getWorldQuaternion(this.qParentNow)
          this.qInv.copy(pRest).invert()
          this.qParentDelta.copy(this.qParentNow).multiply(this.qInv).invert()
          this.qDelta.premultiply(this.qParentDelta)
        }
      }

      if (b.axisScale) {
        this.euler.setFromQuaternion(this.qDelta, 'YXZ')
        this.euler.x *= b.axisScale[0]
        this.euler.y *= b.axisScale[1]
        this.euler.z *= b.axisScale[2]
        this.qDelta.setFromEuler(this.euler)
      }

      if (b.postOffsetQ) this.qDelta.multiply(b.postOffsetQ)

      const weight = b.weight ?? 1
      this.qOut.copy(this.targetRestLocal[i]!).premultiply(this.qDelta)
      if (weight < 1) {
        b.target.quaternion.copy(this.targetRestLocal[i]!).slerp(this.qOut, weight)
      } else {
        b.target.quaternion.copy(this.qOut)
      }
    }
  }

  /** Resets all bound target pivots back to their captured rest quaternions. */
  reset(): void {
    for (let i = 0; i < this.bindings.length; i++) {
      this.bindings[i]!.target.quaternion.copy(this.targetRestLocal[i]!)
    }
  }

  /** Helper returning delta angle against identity for debugging/tests. */
  isActive(): boolean {
    return this.currentAction !== null && !this.qIdentity.equals(this.qDelta)
  }

  dispose(): void {
    this.mixer.stopAllAction()
    this.mixer.uncacheRoot(this.srcRoot)
    this.actions.clear()
  }
}
