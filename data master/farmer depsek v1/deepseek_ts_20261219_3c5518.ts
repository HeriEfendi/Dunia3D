import * as THREE from 'three'
import { createAnimatedFarmer } from '@/character/farmer'

// Renderer setup
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.0
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFSoftShadowMap

// Environment (HDRI) — critical for realism
const pmrem = new THREE.PMREMGenerator(renderer)
const envMap = await new THREE.RGBELoader().loadAsync('/env/studio.hdr')
scene.environment = pmrem.fromEquirectangular(envMap).texture

// Three-point lighting
const key = new THREE.DirectionalLight(0xfff3e0, 2.5)
key.position.set(3, 4, 5)
key.castShadow = true
key.shadow.mapSize.set(2048, 2048)
scene.add(key)

const fill = new THREE.DirectionalLight(0xc8d8ff, 0.6)
fill.position.set(-4, 2, 3)
scene.add(fill)

const rim = new THREE.DirectionalLight(0xffaa66, 1.6) // warm rim → SSS glow
rim.position.set(-2, 3, -4)
scene.add(rim)

// Farmer
const { farmer, animator, update } = createAnimatedFarmer({
  blinkIntervalMin: 2.5,
  blinkIntervalMax: 5.5,
})
scene.add(farmer)

// Gaze at camera
const cameraPos = new THREE.Vector3(0, 1.7, 3)
animator.setGazeTarget(cameraPos)

// Loop
const clock = new THREE.Clock()
function tick() {
  const dt = clock.getDelta()
  update(dt)
  renderer.render(scene, camera)
  requestAnimationFrame(tick)
}
tick()