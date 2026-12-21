import * as THREE from 'three'
import * as geometry from '../utils/geometry'
import type { FarmerMaterials } from '../types'

/** Parametric sculpted head surface point so facial hair conforms with sub-millimeter precision. */
export function sculptHeadPoint(nx: number, ny: number, nz: number, out = new THREE.Vector3()): THREE.Vector3 {
  let x = nx * 0.086
  let y = ny * 0.114
  let z = nz * 0.098

  // Slightly fuller back of cranium (occiput).
  if (nz < 0 && ny > -0.25) {
    z -= 0.008 * (-nz) * Math.max(0, 1 - Math.abs(ny - 0.18) * 1.4)
  }

  // Smooth jawline taper, defined forward chin, and clean throat undercut.
  if (ny < 0.05) {
    const t = Math.min(1, (0.05 - ny) / 1.05)
    const jawTaper = 1 - 0.31 * t * t
    x *= jawTaper
    if (nz > 0) {
      // Refined rounded chin projecting cleanly forward/down below lower lip
      const chin = Math.exp(-Math.pow((ny + 0.78) / 0.22, 2)) * Math.exp(-Math.pow(nx / 0.42, 2))
      z += 0.015 * chin
      y -= 0.005 * chin
      // Subtle lower-lip / mentolabial groove right above chin
      const groove = Math.exp(-Math.pow((ny + 0.60) / 0.09, 2)) * Math.exp(-Math.pow(nx / 0.40, 2))
      z -= 0.003 * groove
      // Flatten cheeks slightly toward jaw
      z -= 0.006 * t * (1 - nz * nz * 0.5)
    } else if (ny < -0.50) {
      // Gentle upward undercut behind jaw so neck reads slender in profile
      const undercut = Math.min(1, (-0.50 - ny) / 0.50)
      y += 0.010 * undercut * (-nz)
    }
    // Subtle jaw corner width around mid-lower face
    const jawCorner = Math.exp(-Math.pow((ny + 0.46) / 0.24, 2)) * Math.exp(-Math.pow((Math.abs(nx) - 0.72) / 0.28, 2))
    x += Math.sign(nx) * 0.0045 * jawCorner
  }

  // Subtle brow ridge and zygomatic cheekbones.
  if (nz > 0.25) {
    const brow = Math.exp(-Math.pow((ny - 0.34) / 0.13, 2)) * Math.exp(-Math.pow(nx / 0.68, 2))
    z += 0.0055 * brow

    const cheek = Math.exp(-Math.pow((ny + 0.08) / 0.16, 2)) * Math.exp(-Math.pow((Math.abs(nx) - 0.52) / 0.26, 2))
    z += 0.004 * cheek
    x += Math.sign(nx) * 0.002 * cheek

    // Gentle eye socket recesses so eyes sit naturally inside the skull.
    const eyeSocket =
      Math.exp(-Math.pow((ny - 0.19) / 0.12, 2)) *
      Math.exp(-Math.pow((Math.abs(nx) - 0.38) / 0.16, 2))
    z -= 0.0065 * eyeSocket
  }

  // Gently flatten forehead slope slightly for realistic profile.
  if (ny > 0.45 && nz > 0.1) {
    z -= 0.004 * (ny - 0.45) * nz
  }

  return out.set(x, y, z)
}

/** Build a single continuous sculpted head (zero sphere-intersection creases) plus neck, ears, nose, and lips. */
function createSculptedHeadGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 44, 34)
  const pos = geo.attributes.position as THREE.BufferAttribute
  const v = new THREE.Vector3()
  const out = new THREE.Vector3()

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    sculptHeadPoint(v.x, v.y, v.z, out)
    pos.setXYZ(i, out.x, out.y, out.z)
  }

  geo.computeVertexNormals()
  return geo
}

/** Build a smooth layered ear (outer helix rim + recessed inner bowl + earlobe). */
function buildEar(head: THREE.Group, side: number, skin: THREE.Material, skinInner: THREE.Material): void {
  const ear = new THREE.Group()
  ear.position.set(side * 0.083, 0.002, -0.006)
  ear.rotation.y = side * 0.18
  ear.rotation.z = side * -0.08
  head.add(ear)

  geometry.addSphere(ear, skin, [0, 0, 0], [0.011, 0.030, 0.019], 16, 12)
  const rim = geometry.addMesh(
    ear,
    new THREE.TorusGeometry(0.020, 0.0055, 8, 20, Math.PI * 1.4),
    skin,
    new THREE.Vector3(side * 0.002, 0.003, -0.002),
    new THREE.Vector3(0.6, 1.2, 0.8),
  )
  rim.rotation.y = Math.PI / 2
  rim.rotation.z = -0.3
  geometry.addSphere(ear, skinInner, [side * 0.004, -0.002, 0.004], [0.006, 0.015, 0.010], 10, 8)
  geometry.addSphere(ear, skin, [side * 0.001, -0.024, 0.004], [0.008, 0.009, 0.010], 10, 8)
}

/** Skull, neck, jaw, sculpted nose, subtle lips, and layered ears. */
export function buildHead(parent: THREE.Group, mats: FarmerMaterials): THREE.Group {
  // Slender proportional neck tucked slightly behind the chin for a crisp jawline undercut.
  const neckRings: geometry.LoftRing[] = [
    { y: 1.505, rx: 0.054, rzFront: 0.050, rzBack: 0.054, zc: -0.008 },
    { y: 1.540, rx: 0.047, rzFront: 0.045, rzBack: 0.049, zc: -0.009 },
    { y: 1.585, rx: 0.044, rzFront: 0.044, rzBack: 0.046, zc: -0.007 },
    { y: 1.628, rx: 0.046, rzFront: 0.045, rzBack: 0.048, zc: -0.005 },
  ]
  geometry.addMesh(parent, geometry.createLoftGeometry(neckRings, 26, true, true, 1), mats.skin, new THREE.Vector3())

  const head = new THREE.Group()
  head.name = 'FarmerHead'
  head.position.set(0, 1.695, 0.004)
  parent.add(head)

  // Single smooth sculpted cranium + face + jaw + chin.
  geometry.addMesh(head, createSculptedHeadGeometry(), mats.skin, new THREE.Vector3())

  // Integrated sculpted nose bridge and soft rounded tip (seated cleanly into the face surface).
  const noseRings: geometry.LoftRing[] = [
    { y: -0.020, rx: 0.014, rzFront: 0.023, rzBack: 0.018, zc: 0.092 },
    { y: -0.006, rx: 0.011, rzFront: 0.020, rzBack: 0.018, zc: 0.089 },
    { y: 0.012, rx: 0.009, rzFront: 0.014, rzBack: 0.016, zc: 0.086 },
    { y: 0.028, rx: 0.009, rzFront: 0.010, rzBack: 0.014, zc: 0.083 },
  ]
  geometry.addMesh(head, geometry.createLoftGeometry(noseRings, 16, true, true, 1), mats.skin, new THREE.Vector3())
  geometry.addSphere(head, mats.skinLight, [0, -0.017, 0.109], [0.012, 0.009, 0.011], 14, 10)
  for (const side of [-1, 1]) {
    geometry.addSphere(head, mats.skin, [side * 0.011, -0.020, 0.100], [0.008, 0.006, 0.008], 10, 8)
  }

  // Subtle sculpted lips flush on the lower face.
  const mouth = geometry.addSphere(head, mats.mouth, [0, -0.055, 0.086], [0.020, 0.005, 0.008], 14, 8)
  mouth.rotation.x = 0.08

  for (const side of [-1, 1]) {
    buildEar(head, side, mats.skin, mats.skinLight)
  }

  return head
}
