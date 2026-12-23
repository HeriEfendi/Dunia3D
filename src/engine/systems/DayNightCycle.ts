import * as THREE from 'three'

export interface DayNightState { sun: THREE.DirectionalLight; hemisphere: THREE.HemisphereLight; lamp: THREE.PointLight; cloudMaterial: THREE.MeshBasicMaterial }
const nightColor = new THREE.Color(0x0a0f26), dayColor = new THREE.Color(0x7ec8f8), warmColor = new THREE.Color(0xf5a26b)

export function updateDayNight(scene: THREE.Scene, renderer: THREE.WebGLRenderer, state: DayNightState, hour: number): void {
  const angle = (hour - 6) / 12 * Math.PI, elevation = Math.sin(angle)
  const day = THREE.MathUtils.clamp(elevation * 3, 0, 1), warm = Math.max(0, 1 - Math.abs(elevation) * 4)
  state.sun.position.set(Math.cos(angle) * 70, Math.max(elevation, 0.02) * 70 + 2, 30)
  state.sun.intensity = 2.3 * day; state.sun.color.set(0xfffaf0).lerp(warmColor, warm * 0.65)
  state.hemisphere.intensity = 0.2 + 0.85 * day; state.lamp.intensity = (1 - day) * 1.6
  renderer.toneMappingExposure = 0.85 + 0.32 * day
  const color = new THREE.Color().copy(nightColor).lerp(dayColor, day).lerp(warmColor, warm * 0.55)
  scene.background = color
  if (scene.fog) scene.fog.color.copy(color)
  state.cloudMaterial.color.setScalar(0.2 + 0.8 * day)
}
