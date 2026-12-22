import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { segmentSkinnedMesh } from './parts/segmentSkinnedMesh'

/** Appearance/profile contract for a reusable externally rigged humanoid GLB. */
export interface RiggedHumanoidProfile {
  name: string
  assetId: string
  url: string
  skinColor: number
  hairColor: number
  shirtColor: number
  shirtStripeColor: number
  pantsColor: number
  pantsSeamColor: number
  bootsColor: number
  walkClipName?: string
  runClipName?: string
  animationClips?: THREE.AnimationClip[]
}

/** Load a skinned humanoid GLB, recolor its untextured mesh, and expose a locomotion update hook. */
export async function loadRiggedHumanoid(profile: RiggedHumanoidProfile): Promise<THREE.Group> {
  const gltf = await new GLTFLoader().loadAsync(profile.url)
  const bounds = new THREE.Box3().setFromObject(gltf.scene)
  const center = bounds.getCenter(new THREE.Vector3())
  const height = Math.max(0.001, bounds.max.y - bounds.min.y)
  gltf.scene.position.set(-center.x, -bounds.min.y, -center.z)
  gltf.scene.name = `${profile.name}SkinnedModel`
  gltf.scene.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return
    object.castShadow = true
    object.receiveShadow = true
    colorHumanoidGeometry(object.geometry, profile, height, bounds.getSize(new THREE.Vector3()).x)
    object.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84 })
  })
  const skinnedMeshes: THREE.SkinnedMesh[] = []
  gltf.scene.traverse((object) => { if (object instanceof THREE.SkinnedMesh) skinnedMeshes.push(object) })
  for (const source of skinnedMeshes) {
    const parts = segmentSkinnedMesh(source, profile.name)
    if (parts.length === 1 && parts[0]?.mesh === source) continue
    const parent = source.parent
    if (!parent) continue
    for (const part of parts) parent.add(part.mesh)
    parent.remove(source)
    source.geometry.dispose()
  }

  const group = new THREE.Group()
  group.name = profile.name
  group.userData.assetId = profile.assetId
  group.userData.source = 'rigged humanoid GLB'
  group.userData.approximateHeight = height
  const clips = profile.animationClips ?? gltf.animations
  group.userData.animations = clips
  group.add(gltf.scene)

  const mixer = new THREE.AnimationMixer(gltf.scene)
  const preferred = profile.walkClipName?.toLowerCase()
  const walkClip = clips.find((clip) => clip.name.toLowerCase() === preferred)
    ?? clips.find((clip) => /walk/i.test(clip.name))
    ?? clips[0]
  const walkAction = walkClip ? mixer.clipAction(walkClip) : undefined
  const runClip = clips.find((clip) => clip.name.toLowerCase() === profile.runClipName?.toLowerCase())
    ?? clips.find((clip) => /run/i.test(clip.name))
  const runAction = runClip ? mixer.clipAction(runClip) : undefined
  let activeAction: THREE.AnimationAction | undefined
  group.userData.animation = {
    update: (delta: number, isMoving = false, isRunning = false) => {
      const nextAction = isMoving ? (isRunning && runAction ? runAction : walkAction) : undefined
      if (nextAction !== activeAction) {
        activeAction?.fadeOut(0.16)
        activeAction = nextAction
        if (activeAction) activeAction.reset().fadeIn(0.16).play()
      }
      mixer.update(delta)
    },
  }
  group.userData.dispose = () => { mixer.stopAllAction(); mixer.uncacheRoot(gltf.scene) }
  return group
}

function colorHumanoidGeometry(geometry: THREE.BufferGeometry, profile: RiggedHumanoidProfile, height: number, width: number): void {
  const positions = geometry.getAttribute('position') as THREE.BufferAttribute
  const colors = new Float32Array(positions.count * 3)
  const color = new THREE.Color()
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i)
    const h = y / height
    if (h < 0.055) color.setHex(profile.bootsColor)
    else if (h > 0.94) color.setHex(profile.hairColor)
    else if ((h > 0.80 && h < 0.94) || (h < 0.62 && Math.abs(x) > width * 0.36)) color.setHex(profile.skinColor)
    else if (h < 0.48) {
      color.setHex(profile.pantsColor)
      if (Math.abs(Math.sin((x + z) * 82)) > 0.985) color.lerp(new THREE.Color(profile.pantsSeamColor), 0.32)
    } else {
      color.setHex(profile.shirtColor)
      const stripeX = Math.abs(Math.sin(x * 58)) > 0.94
      const stripeZ = Math.abs(Math.sin(z * 58)) > 0.94
      if (stripeX || stripeZ) color.lerp(new THREE.Color(profile.shirtStripeColor), stripeX && stripeZ ? 0.48 : 0.27)
    }
    colors[i * 3] = color.r
    colors[i * 3 + 1] = color.g
    colors[i * 3 + 2] = color.b
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
}
