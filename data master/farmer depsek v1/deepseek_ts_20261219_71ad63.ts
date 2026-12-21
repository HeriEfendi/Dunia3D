import * as THREE from 'three'
import { seededNoise } from '../utils/noise'
import { makeLinearCanvasTexture } from '../utils/canvas'

let skinBumpCache: THREE.CanvasTexture | null = null

function makeSkinBumpTexture(): THREE.CanvasTexture {
  if (skinBumpCache) return skinBumpCache
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#808080'
  ctx.fillRect(0, 0, 256, 256)
  const random = seededNoise(83)
  for (let i = 0; i < 9500; i++) {
    const shade = Math.round(112 + random() * 36)
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`
    ctx.fillRect(random() * 256, random() * 256, 1, 1)
  }
  skinBumpCache = makeLinearCanvasTexture(canvas, 2, 2)
  return skinBumpCache
}

/** Inject wrap-diffuse rim term for a cheap SSS approximation. */
function injectSSS(material: THREE.MeshPhysicalMaterial, intensity = 0.22) {
  material.onBeforeCompile = (shader) => {
    const hook = '#include <lights_fragment_end>'
    if (!shader.fragmentShader.includes(hook)) {
      console.warn('[farmer] SSS shader hook not found, skipping SSS injection')
      return
    }
    shader.fragmentShader = shader.fragmentShader.replace(
      hook,
      `${hook}
      float sssRim = pow(1.0 - saturate(dot(normalize(normal), normalize(vViewPosition))), 2.5);
      reflectedLight.directDiffuse += vec3(1.0, 0.42, 0.16) * diffuseColor.rgb * sssRim * ${intensity.toFixed(2)};
      `,
    )
  }
  material.customProgramCacheKey = () => `skin-sss-${intensity}`
}

export function createSkinMaterial(color: number, lightVariant = false): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    color,
    roughness: lightVariant ? 0.68 : 0.62,
    metalness: 0,
    bumpMap: makeSkinBumpTexture(),
    bumpScale: 0.010,
    sheen: 1.0,
    sheenColor: new THREE.Color(0xff7a4d),
    sheenRoughness: 0.55,
    clearcoat: 0.04,
    clearcoatRoughness: 0.9,
    reflectivity: 0.35,
  })
  injectSSS(mat, lightVariant ? 0.18 : 0.22)
  return mat
}

export function createEyelidMaterial(color: number): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.7,
    metalness: 0,
    side: THREE.DoubleSide,
    sheen: 0.5,
    sheenColor: new THREE.Color(0xff8a5c),
    sheenRoughness: 0.6,
  })
  injectSSS(mat, 0.14)
  return mat
}