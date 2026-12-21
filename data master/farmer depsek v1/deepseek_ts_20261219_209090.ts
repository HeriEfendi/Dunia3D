import * as THREE from 'three'

export function addMesh<T extends THREE.BufferGeometry>(
  parent: THREE.Object3D,
  geometry: T,
  material: THREE.Material,
  position: THREE.Vector3,
  scale?: THREE.Vector3,
): THREE.Mesh<T, THREE.Material> {
  const object = new THREE.Mesh(geometry, material)
  object.position.copy(position)
  if (scale) object.scale.copy(scale)
  object.castShadow = true
  object.receiveShadow = true
  parent.add(object)
  return object
}

export function addSphere(
  parent: THREE.Object3D,
  material: THREE.Material,
  position: [number, number, number],
  scale: [number, number, number],
  widthSegments = 24,
  heightSegments = 16,
) {
  return addMesh(
    parent,
    new THREE.SphereGeometry(1, widthSegments, heightSegments),
    material,
    new THREE.Vector3(...position),
    new THREE.Vector3(...scale),
  )
}

export function addLathe(
  parent: THREE.Object3D,
  profile: Array<[number, number]>,
  material: THREE.Material,
  position: [number, number, number],
  segments = 32,
) {
  const points = profile.map(([radius, y]) => new THREE.Vector2(radius, y))
  const geometry = new THREE.LatheGeometry(points, segments)
  geometry.computeVertexNormals()
  return addMesh(parent, geometry, material, new THREE.Vector3(...position))
}

export function addSegment(
  parent: THREE.Object3D,
  start: THREE.Vector3,
  end: THREE.Vector3,
  radiusAtStart: number,
  radiusAtEnd: number,
  material: THREE.Material,
  radialSegments = 18,
) {
  const direction = new THREE.Vector3().subVectors(end, start)
  const length = direction.length()
  const geometry = new THREE.CylinderGeometry(radiusAtEnd, radiusAtStart, length, radialSegments, 1, false)
  const object = addMesh(
    parent,
    geometry,
    material,
    new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5),
  )
  object.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize())
  return object
}

export function addTube(
  parent: THREE.Object3D,
  points: Array<[number, number, number]>,
  radius: number,
  material: THREE.Material,
  tubularSegments = 24,
) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)))
  return addMesh(
    parent,
    new THREE.TubeGeometry(curve, tubularSegments, radius, 6, false),
    material,
    new THREE.Vector3(),
  )
}

export function makeRoundedPanel(width: number, height: number, radius: number): THREE.Shape {
  const halfW = width / 2
  const halfH = height / 2
  const r = Math.min(radius, halfW, halfH)
  const shape = new THREE.Shape()
  shape.moveTo(-halfW + r, -halfH)
  shape.lineTo(halfW - r, -halfH)
  shape.quadraticCurveTo(halfW, -halfH, halfW, -halfH + r)
  shape.lineTo(halfW, halfH - r)
  shape.quadraticCurveTo(halfW, halfH, halfW - r, halfH)
  shape.lineTo(-halfW + r, halfH)
  shape.quadraticCurveTo(-halfW, halfH, -halfW, halfH - r)
  shape.lineTo(-halfW, -halfH + r)
  shape.quadraticCurveTo(-halfW, -halfH, -halfW + r, -halfH)
  return shape
}

export function addPanel(
  parent: THREE.Object3D,
  shape: THREE.Shape,
  material: THREE.Material,
  position: [number, number, number],
  depth = 0.014,
  bevelSize = 0.004,
) {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    steps: 1,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize,
    bevelThickness: bevelSize,
    curveSegments: 8,
  })
  geometry.computeVertexNormals()
  return addMesh(parent, geometry, material, new THREE.Vector3(...position))
}