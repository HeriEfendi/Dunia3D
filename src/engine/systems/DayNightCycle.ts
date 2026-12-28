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

const dayTop = new THREE.Color(0x69b6ec)
const dayMid = new THREE.Color(0x9ed5f7)
const dayHorizon = new THREE.Color(0xdff2fc)

const nightTop = new THREE.Color(0x0d1b38)
const nightMid = new THREE.Color(0x162a4f)
const nightHorizon = new THREE.Color(0x223b66)

/**
 * Clean 2-mode lighting: maximized crisp natural Day (balanced so faces under
 * hats/shadows stay bright and clear) and cozy readable twilight Night.
 */
export function updateDayNight(scene: THREE.Scene, renderer: THREE.WebGLRenderer, state: DayNightState, hour: number): void {
  const isNight = hour < 6 || hour >= 18.5

  if (isNight) {
    state.sun.position.set(-28, 46, 36)
    state.sun.intensity = 0.28
    state.sun.color.set(0x9ec5ff)
    state.hemisphere.intensity = 0.56
    if (state.fill) {
      state.fill.intensity = 0.3
      state.fill.color.set(0x7aa6e0)
    }
    state.lamp.intensity = 2.4
    renderer.toneMappingExposure = 0.94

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

  // Mode Siang (maximized): soft directional sun + generous cool fill & bounce
  // so faces never look harsh, washed out, or dark beneath shadows/hats.
  state.sun.position.set(32, 52, 46)
  state.sun.intensity = 1.65
  state.sun.color.set(0xfffaf2)
  state.hemisphere.intensity = 1.75
  if (state.fill) {
    state.fill.intensity = 0.95
    state.fill.color.set(0xe8f4ff)
  }
  state.lamp.intensity = 0
  renderer.toneMappingExposure = 1.06

  scene.background = dayHorizon.clone()
  if (scene.fog) scene.fog.color.copy(dayHorizon)
  if (state.skyUniforms) {
    state.skyUniforms.uTop.value.copy(dayTop)
    state.skyUniforms.uMid.value.copy(dayMid)
    state.skyUniforms.uHorizon.value.copy(dayHorizon)
  }
  state.cloudMaterial.color.set(0xffffff)
}
