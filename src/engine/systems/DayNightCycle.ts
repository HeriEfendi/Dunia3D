import * as THREE from 'three'

export interface DayNightState {
  sun: THREE.DirectionalLight
  hemisphere: THREE.HemisphereLight
  lamp: THREE.PointLight
  cloudMaterial: THREE.MeshBasicMaterial
  fill?: THREE.DirectionalLight
  skyUniforms?: {
    uTop: { value: THREE.Color }
    uMid: { value: THREE.Color }
    uHorizon: { value: THREE.Color }
  }
}

const dayTop = new THREE.Color(0x6baee0)
const dayMid = new THREE.Color(0xa2d0ee)
const dayHorizon = new THREE.Color(0xd6eaf5)

const nightTop = new THREE.Color(0x0d1b38)
const nightMid = new THREE.Color(0x162a4f)
const nightHorizon = new THREE.Color(0x223b66)

/**
 * Clean 2-mode lighting: comfortable soft Day (not overly harsh/bright)
 * and cozy readable twilight Night.
 */
export function updateDayNight(scene: THREE.Scene, renderer: THREE.WebGLRenderer, state: DayNightState, hour: number): void {
  const isNight = hour < 6 || hour >= 18.5
  const outdoorLights = scene.userData.outdoorLights as THREE.PointLight[] | undefined

  if (isNight) {
    state.sun.position.set(-28, 46, 36)
    state.sun.intensity = 0.36
    state.sun.color.set(0x9ec5ff)
    state.hemisphere.intensity = 0.72
    if (state.fill) {
      state.fill.intensity = 0.38
      state.fill.color.set(0x8bb4eb)
    }
    // Keep the legacy single farm lamp off when managed outdoorLights exist (avoids duplicate PointLight shader cost).
    const useLegacyLamp = !outdoorLights?.length
    state.lamp.intensity = useLegacyLamp ? 4.2 : 0
    state.lamp.visible = useLegacyLamp
    renderer.toneMappingExposure = 1.0

    scene.background = nightHorizon.clone()
    if (scene.fog) scene.fog.color.copy(nightHorizon)
    if (state.skyUniforms) {
      state.skyUniforms.uTop.value.copy(nightTop)
      state.skyUniforms.uMid.value.copy(nightMid)
      state.skyUniforms.uHorizon.value.copy(nightHorizon)
    }
    state.cloudMaterial.color.set(0x3a527a)
    return
  }

  // Mode Siang (nyaman / tidak terlalu terik): cahaya lembut agar warna dan wajah tetap jelas.
  state.sun.position.set(32, 52, 46)
  state.sun.intensity = 1.15
  state.sun.color.set(0xfff5e8)
  state.hemisphere.intensity = 1.35
  if (state.fill) {
    state.fill.intensity = 0.72
    state.fill.color.set(0xe2f0ff)
  }
  state.lamp.intensity = 0
  state.lamp.visible = false
  renderer.toneMappingExposure = 0.96

  scene.background = dayHorizon.clone()
  if (scene.fog) scene.fog.color.copy(dayHorizon)
  if (state.skyUniforms) {
    state.skyUniforms.uTop.value.copy(dayTop)
    state.skyUniforms.uMid.value.copy(dayMid)
    state.skyUniforms.uHorizon.value.copy(dayHorizon)
  }
  state.cloudMaterial.color.set(0xf5f9fc)
  outdoorLights?.forEach((l) => {
    l.intensity = 0
    l.visible = false
  })
}

/**
 * Automatically brightens street lamps, porch lanterns, vehicle headlights/taillights,
 * toggles fake lamp glows (halo + ground pool), and warms building windows when night mode is active.
 */
export function applyNightEmissives(root: THREE.Object3D, isNight: boolean): void {
  const warmWindow = 0xffd27d
  const coolWindowBuilding = 0x1e4e70
  const coolWindowEnv = 0x2980b9
  const visited = new Set<THREE.Material>()

  root.traverse((obj) => {
    if (obj.userData?.nightGlow) {
      obj.visible = isNight
      return
    }
    if (!(obj instanceof THREE.Mesh)) return
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
    for (const mat of mats) {
      if (!(mat instanceof THREE.MeshStandardMaterial) || visited.has(mat)) continue
      visited.add(mat)
      const hex = mat.emissive.getHex()
      if (hex === 0xf5b041 || hex === 0xffaa44) {
        // Street lamps, interior lamps, porch lanterns
        mat.emissiveIntensity = isNight ? 2.6 : 0.45
      } else if (hex === 0xfde047) {
        // Vehicle headlights
        mat.emissiveIntensity = isNight ? 2.4 : 0.4
      } else if (hex === 0xdc2626) {
        // Vehicle taillights
        mat.emissiveIntensity = isNight ? 1.9 : 0.35
      } else if (hex === coolWindowBuilding || hex === coolWindowEnv || mat.userData?.nightWindow) {
        if (!mat.userData?.origEmissiveHex) {
          mat.userData = {
            ...mat.userData,
            nightWindow: true,
            origEmissiveHex: hex,
            origEmissiveIntensity: mat.emissiveIntensity,
          }
        }
        if (isNight) {
          mat.emissive.setHex(warmWindow)
          mat.emissiveIntensity = 0.85
        } else {
          mat.emissive.setHex(mat.userData.origEmissiveHex as number)
          mat.emissiveIntensity = (mat.userData.origEmissiveIntensity as number) ?? 0.25
        }
      }
    }
  })
}
