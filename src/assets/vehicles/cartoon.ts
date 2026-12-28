import * as THREE from 'three'
import { addCartoonBox, solidMat } from '../animals/cartoon'

export type VehicleKind = 'tractor' | 'car' | 'pickup' | 'scooter' | 'atv'

export interface VehicleSpec {
  kind: VehicleKind
  label: string
  seatHeight: number
  seatOffsetZ: number
  speedMult: number
  colliderRadius: number
}

export const VEHICLE_SPECS: Record<VehicleKind, VehicleSpec> = {
  // seatHeight is offset for a cartoon human whose hips sit ~0.68 m above root y=0
  tractor: { kind: 'tractor', label: 'Traktor', seatHeight: 0.88, seatOffsetZ: -0.45, speedMult: 2.9, colliderRadius: 1.25 },
  car: { kind: 'car', label: 'Mobil', seatHeight: 0.48, seatOffsetZ: -0.1, speedMult: 5.2, colliderRadius: 1.35 },
  pickup: { kind: 'pickup', label: 'Pickup', seatHeight: 0.62, seatOffsetZ: 0.25, speedMult: 4.0, colliderRadius: 1.4 },
  scooter: { kind: 'scooter', label: 'Skuter', seatHeight: 0.34, seatOffsetZ: -0.18, speedMult: 4.3, colliderRadius: 0.72 },
  atv: { kind: 'atv', label: 'ATV', seatHeight: 0.42, seatOffsetZ: -0.12, speedMult: 4.6, colliderRadius: 0.95 },
}

function addWheel(
  parent: THREE.Object3D,
  wheels: THREE.Object3D[],
  radius: number,
  width: number,
  x: number,
  y: number,
  z: number,
  rimColor = '#cbd5e1',
): void {
  const pivot = new THREE.Group()
  pivot.position.set(x, y, z)
  const tire = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, width, 16),
    solidMat('#1f2937', 0.85),
  )
  tire.rotation.z = Math.PI * 0.5
  tire.castShadow = true
  pivot.add(tire)
  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width + 0.04, 12),
    solidMat(rimColor, 0.35, 0.45),
  )
  rim.rotation.z = Math.PI * 0.5
  pivot.add(rim)
  parent.add(pivot)
  wheels.push(pivot)
}

function addLights(parent: THREE.Object3D, widthHalf: number, y: number, frontZ: number, backZ: number): void {
  const headMat = new THREE.MeshStandardMaterial({
    color: '#fef9c3',
    emissive: '#fde047',
    emissiveIntensity: 0.55,
    roughness: 0.2,
  })
  const tailMat = new THREE.MeshStandardMaterial({
    color: '#ef4444',
    emissive: '#dc2626',
    emissiveIntensity: 0.45,
    roughness: 0.25,
  })
  for (const side of [-1, 1] as const) {
    addCartoonBox(parent, 0.28, 0.2, 0.1, 1, 0.03, headMat, side * widthHalf, y, frontZ, false, false)
    addCartoonBox(parent, 0.28, 0.18, 0.1, 1, 0.03, tailMat, side * widthHalf, y, backZ, false, false)
  }
}

export function createCartoonVehicle(kind: VehicleKind, colorOverride?: string): THREE.Group {
  const spec = VEHICLE_SPECS[kind]
  const g = new THREE.Group()
  g.name = `Vehicle_${kind}`
  const wheels: THREE.Object3D[] = []
  const darkMetal = solidMat('#334155', 0.48, 0.5)
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#bae6fd',
    roughness: 0.12,
    metalness: 0.18,
    transparent: true,
    opacity: 0.72,
  })

  switch (kind) {
    case 'tractor': {
      const body = solidMat(colorOverride ?? '#16a34a', 0.45, 0.15)
      const trim = solidMat('#facc15', 0.42, 0.18)
      // Chassis & engine hood
      addCartoonBox(g, 1.35, 0.52, 2.7, 1, 0.08, darkMetal, 0, 0.68, 0)
      addCartoonBox(g, 1.24, 0.85, 1.65, 1, 0.1, body, 0, 1.22, 0.52)
      addCartoonBox(g, 1.18, 0.16, 1.68, 1, 0.04, trim, 0, 1.56, 0.52)
      // Seat & steering column
      addCartoonBox(g, 0.78, 0.2, 0.62, 1, 0.06, solidMat('#1e293b', 0.8), 0, 1.32, -0.58)
      addCartoonBox(g, 0.78, 0.58, 0.16, 1, 0.05, solidMat('#1e293b', 0.8), 0, 1.62, -0.84)
      addCartoonBox(g, 0.12, 0.72, 0.12, 1, 0.02, darkMetal, 0, 1.58, 0.05)
      // Exhaust stack
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.95, 10), darkMetal)
      pipe.position.set(0.52, 1.98, 0.95)
      pipe.castShadow = true
      g.add(pipe)
      // Rear fenders
      for (const side of [-1, 1] as const) {
        addCartoonBox(g, 0.48, 0.18, 1.35, 1, 0.05, body, side * 0.92, 1.55, -0.62)
      }
      // Big rear wheels & smaller front wheels
      addWheel(g, wheels, 0.74, 0.46, -0.96, 0.74, -0.65, '#facc15')
      addWheel(g, wheels, 0.74, 0.46, 0.96, 0.74, -0.65, '#facc15')
      addWheel(g, wheels, 0.44, 0.3, -0.78, 0.44, 0.98, '#facc15')
      addWheel(g, wheels, 0.44, 0.3, 0.78, 0.44, 0.98, '#facc15')
      addLights(g, 0.42, 1.24, 1.36, -1.36)
      break
    }
    case 'car': {
      const body = solidMat(colorOverride ?? '#2563eb', 0.34, 0.25)
      const roof = solidMat('#f8fafc', 0.3, 0.15)
      addCartoonBox(g, 1.92, 0.62, 3.85, 2, 0.14, body, 0, 0.66, 0)
      addCartoonBox(g, 1.72, 0.56, 2.0, 2, 0.12, glassMat, 0, 1.22, -0.15)
      addCartoonBox(g, 1.68, 0.14, 1.85, 2, 0.06, roof, 0, 1.52, -0.18)
      // Bumpers
      addCartoonBox(g, 1.96, 0.18, 0.22, 1, 0.05, darkMetal, 0, 0.42, 1.92)
      addCartoonBox(g, 1.96, 0.18, 0.22, 1, 0.05, darkMetal, 0, 0.42, -1.92)
      // Wheels
      for (const sx of [-0.94, 0.94] as const) {
        addWheel(g, wheels, 0.4, 0.28, sx, 0.4, 1.15)
        addWheel(g, wheels, 0.4, 0.28, sx, 0.4, -1.15)
      }
      addLights(g, 0.64, 0.72, 1.92, -1.92)
      break
    }
    case 'pickup': {
      const body = solidMat(colorOverride ?? '#dc2626', 0.4, 0.2)
      const bed = solidMat('#92400e', 0.75)
      addCartoonBox(g, 1.98, 0.62, 4.15, 2, 0.1, body, 0, 0.74, 0)
      // Cab
      addCartoonBox(g, 1.84, 0.68, 1.65, 2, 0.1, glassMat, 0, 1.32, 0.45)
      addCartoonBox(g, 1.82, 0.16, 1.55, 2, 0.06, body, 0, 1.68, 0.45)
      // Open cargo bed + hay cargo
      addCartoonBox(g, 1.82, 0.42, 1.95, 1, 0.05, body, 0, 1.08, -1.05)
      addCartoonBox(g, 1.52, 0.48, 1.62, 1, 0.08, solidMat('#eab308', 0.82), 0, 1.32, -1.05)
      addCartoonBox(g, 1.68, 0.08, 1.8, 1, 0.02, bed, 0, 1.02, -1.05, false, false)
      for (const sx of [-0.98, 0.98] as const) {
        addWheel(g, wheels, 0.46, 0.32, sx, 0.46, 1.28)
        addWheel(g, wheels, 0.46, 0.32, sx, 0.46, -1.22)
      }
      addLights(g, 0.66, 0.82, 2.08, -2.08)
      break
    }
    case 'scooter': {
      const body = solidMat(colorOverride ?? '#f59e0b', 0.32, 0.2)
      // Deck & rear body
      addCartoonBox(g, 0.56, 0.18, 1.45, 2, 0.06, darkMetal, 0, 0.38, 0)
      addCartoonBox(g, 0.58, 0.44, 0.82, 2, 0.1, body, 0, 0.68, -0.34)
      // Seat
      addCartoonBox(g, 0.48, 0.16, 0.66, 2, 0.06, solidMat('#1f2937', 0.78), 0, 0.94, -0.26)
      // Front shield & handlebars
      addCartoonBox(g, 0.54, 0.72, 0.28, 2, 0.08, body, 0, 0.82, 0.58)
      addCartoonBox(g, 0.88, 0.09, 0.09, 1, 0.03, darkMetal, 0, 1.24, 0.54)
      addWheel(g, wheels, 0.28, 0.16, 0, 0.28, 0.68)
      addWheel(g, wheels, 0.28, 0.16, 0, 0.28, -0.66)
      addLights(g, 0, 0.96, 0.74, -0.76)
      break
    }
    case 'atv': {
      const body = solidMat(colorOverride ?? '#0284c7', 0.4, 0.22)
      addCartoonBox(g, 1.08, 0.44, 1.98, 2, 0.1, body, 0, 0.68, 0)
      addCartoonBox(g, 0.64, 0.22, 0.88, 2, 0.07, solidMat('#1e293b', 0.8), 0, 0.96, -0.18)
      addCartoonBox(g, 1.02, 0.1, 0.1, 1, 0.03, darkMetal, 0, 1.22, 0.46)
      for (const sx of [-0.66, 0.66] as const) {
        addWheel(g, wheels, 0.36, 0.3, sx, 0.36, 0.68, '#f8fafc')
        addWheel(g, wheels, 0.36, 0.3, sx, 0.36, -0.68, '#f8fafc')
      }
      addLights(g, 0.34, 0.78, 1.0, -1.0)
      break
    }
  }

  g.userData.isVehicle = true
  g.userData.vehicleKind = kind
  g.userData.vehicleLabel = spec.label
  g.userData.seatHeight = spec.seatHeight
  g.userData.seatOffsetZ = spec.seatOffsetZ
  g.userData.speedMult = spec.speedMult
  g.userData.colliderRadius = spec.colliderRadius
  g.userData.wheels = wheels
  return g
}

export interface SpawnedVehicleSpec {
  kind: VehicleKind
  x: number
  z: number
  rotY: number
  color?: string
}

/**
 * Starter fleet parked naturally across Dunia3D zones so players can immediately
 * hop into a tractor, car, pickup, scooter, or ATV and drive across the map.
 */
export const STARTER_VEHICLES: SpawnedVehicleSpec[] = [
  // Peternakan Utama (farmstead center [0, 0])
  { kind: 'tractor', x: -6.5, z: 12.5, rotY: 0.4, color: '#16a34a' },
  { kind: 'scooter', x: 7.5, z: 12.0, rotY: -0.5, color: '#f59e0b' },
  // Sawah Terasering (terraces center [-72, -52])
  { kind: 'atv', x: -66.0, z: -48.0, rotY: 0.9, color: '#0284c7' },
  // Kebun Sayur & Buah (orchard center [72, 0])
  { kind: 'pickup', x: 66.0, z: 8.5, rotY: -0.4, color: '#dc2626' },
  // Gudang & Penggilingan (mill center [0, -76])
  { kind: 'tractor', x: 6.5, z: -70.0, rotY: -0.9, color: '#ea580c' },
  // Pasar Tani (market center [72, 62])
  { kind: 'car', x: 66.0, z: 68.0, rotY: 0.5, color: '#2563eb' },
  // Irigasi & Sungai (irrigation center [-72, 48])
  { kind: 'atv', x: -64.0, z: 44.0, rotY: -0.7, color: '#10b981' },
  // Kota Dunia3D (city center [180, 0])
  { kind: 'car', x: 170.0, z: 12.0, rotY: Math.PI * 0.5, color: '#e11d48' },
  { kind: 'scooter', x: 186.0, z: 12.0, rotY: -Math.PI * 0.4, color: '#8b5cf6' },
  { kind: 'pickup', x: 192.0, z: -10.0, rotY: Math.PI, color: '#0ea5e9' },
]
