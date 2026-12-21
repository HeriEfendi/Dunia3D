import * as THREE from 'three'
import * as geometry from '../utils/geometry'
import type { FarmerMaterials, FarmerLimb } from '../types'

/** Build articulated arms with seamless deltoid/sleeve transition, tapered forearms, and natural hands. */
export function buildArms(parent: THREE.Group, mats: FarmerMaterials): FarmerLimb[] {
  const { shirt, skin } = mats
  const arms: FarmerLimb[] = []

  for (const side of [-1, 1]) {
    const shoulder = new THREE.Group()
    shoulder.name = side < 0 ? 'LeftShoulder' : 'RightShoulder'
    shoulder.position.set(side * 0.214, 1.412, -0.002)
    parent.add(shoulder)

    // Single continuous upper sleeve loft: rounded deltoid cap -> slight bicep fullness -> rolled cuff.
    const sleeveRings: geometry.LoftRing[] = [
      { y: -0.295, rx: 0.056, rzFront: 0.055, rzBack: 0.055 },
      { y: -0.278, rx: 0.062, rzFront: 0.061, rzBack: 0.061 }, // rolled cuff lip
      { y: -0.258, rx: 0.061, rzFront: 0.060, rzBack: 0.060 },
      { y: -0.246, rx: 0.056, rzFront: 0.056, rzBack: 0.056 },
      { y: -0.17, rx: 0.062, rzFront: 0.065, rzBack: 0.062 }, // bicep / tricep
      { y: -0.07, rx: 0.068, rzFront: 0.072, rzBack: 0.068 }, // upper arm
      { y: -0.005, rx: 0.071, rzFront: 0.074, rzBack: 0.071 }, // deltoid fullness
      { y: 0.036, rx: 0.061, rzFront: 0.063, rzBack: 0.061 },
      { y: 0.062, rx: 0.042, rzFront: 0.045, rzBack: 0.044 },
      { y: 0.074, rx: 0.018, rzFront: 0.020, rzBack: 0.020 },
    ]
    const sleeve = geometry.addMesh(
      shoulder,
      geometry.createLoftGeometry(sleeveRings, 28, true, true, 0.9),
      shirt,
      new THREE.Vector3(-side * 0.008, 0, 0),
    )
    sleeve.rotation.z = side * 0.05

    const elbow = new THREE.Group()
    elbow.name = side < 0 ? 'LeftElbow' : 'RightElbow'
    elbow.position.set(side * 0.004, -0.285, 0)
    shoulder.add(elbow)

    // Continuous anatomical forearm: fuller below elbow, gently flattening into an oval wrist.
    const forearmRings: geometry.LoftRing[] = [
      { y: -0.275, rx: 0.025, rzFront: 0.032, rzBack: 0.031 }, // oval wrist
      { y: -0.225, rx: 0.028, rzFront: 0.035, rzBack: 0.034 },
      { y: -0.145, rx: 0.038, rzFront: 0.043, rzBack: 0.042 },
      { y: -0.065, rx: 0.045, rzFront: 0.049, rzBack: 0.048 }, // upper forearm muscle
      { y: 0.0, rx: 0.046, rzFront: 0.049, rzBack: 0.048 },
      { y: 0.035, rx: 0.042, rzFront: 0.044, rzBack: 0.044 }, // tucks smoothly inside sleeve cuff
    ]
    geometry.addMesh(
      elbow,
      geometry.createLoftGeometry(forearmRings, 24, true, true, 1),
      skin,
      new THREE.Vector3(0, 0, 0.002),
    )

    const wrist = new THREE.Group()
    wrist.name = side < 0 ? 'LeftWrist' : 'RightWrist'
    wrist.position.set(0, -0.272, 0.003)
    elbow.add(wrist)

    // Rounded slightly flattened palm with subtle taper.
    const hand = new THREE.Group()
    hand.position.set(0, -0.008, 0)
    wrist.add(hand)
    const palmRings: geometry.LoftRing[] = [
      { y: -0.072, rx: 0.015, rzFront: 0.037, rzBack: 0.034 }, // knuckles
      { y: -0.042, rx: 0.018, rzFront: 0.039, rzBack: 0.035 }, // mid palm
      { y: -0.012, rx: 0.020, rzFront: 0.033, rzBack: 0.031 }, // heel of hand
      { y: 0.012, rx: 0.021, rzFront: 0.029, rzBack: 0.028 },
    ]
    geometry.addMesh(
      hand,
      geometry.createLoftGeometry(palmRings, 20, true, true, 1),
      skin,
      new THREE.Vector3(0, 0, 0.002),
    )

    // Gently curled relaxed fingers oriented naturally along palm width (Z).
    const fingerSpecs = [
      { z: 0.027, len: 0.056, r: 0.0072 },
      { z: 0.009, len: 0.064, r: 0.0076 },
      { z: -0.009, len: 0.060, r: 0.0073 },
      { z: -0.026, len: 0.049, r: 0.0064 },
    ]
    for (const f of fingerSpecs) {
      const mid = new THREE.Vector3(-side * 0.006, -0.070 - f.len * 0.52, f.z)
      const tip = new THREE.Vector3(-side * 0.018, -0.070 - f.len, f.z * 0.96)
      geometry.addSegment(hand, new THREE.Vector3(0, -0.068, f.z), mid, f.r, f.r * 0.88, skin, 10)
      geometry.addSegment(hand, mid, tip, f.r * 0.88, f.r * 0.72, skin, 10)
      geometry.addSphere(hand, skin, [tip.x, tip.y, tip.z], [f.r * 0.72, f.r * 0.72, f.r * 0.72], 8, 6)
    }

    // Thumb seated on the front (+Z) inner edge of the palm.
    const thumbBase = new THREE.Vector3(-side * 0.008, -0.022, 0.032)
    const thumbMid = new THREE.Vector3(-side * 0.018, -0.050, 0.044)
    const thumbTip = new THREE.Vector3(-side * 0.022, -0.074, 0.040)
    geometry.addSegment(hand, thumbBase, thumbMid, 0.010, 0.0085, skin, 10)
    geometry.addSegment(hand, thumbMid, thumbTip, 0.0085, 0.007, skin, 10)
    geometry.addSphere(hand, skin, [thumbTip.x, thumbTip.y, thumbTip.z], [0.007, 0.007, 0.007], 8, 6)

    arms.push({ pivot: shoulder, elbow, wrist, side })
  }

  return arms
}
