import { loadFarmer } from '@/character/farmer/loader'

const { group, animations, source } = await loadFarmer({
  glbUrl: '/assets/farmer.glb',
  fallbackToProcedural: true,
})
scene.add(group)

// Mainkan animasi bawaan GLB
if (animations.length) {
  const mixer = new THREE.AnimationMixer(group)
  mixer.clipAction(animations[0]).play()
}